// 경제 개편 V2 계약 · 정산 검사 도구 (E1-1, 2026-11-17 B 세션)
// 결정표(docs/design/economy_v2_decisions.md) 3장 · 7장의 실패 사례를 게임 코드(vm으로 불러온 game_core.js)에 직접 돌려 본다.
// 아직 게임에 없는 함수가 필요한 사례는 "미구현(건너뜀)"으로 표시하고 실패로 치지 않는다.
//   node prototype/tools/economy_contract_check.js          → 표 출력, 실패가 1건이라도 있으면 종료 코드 1
//   node prototype/tools/economy_contract_check.js --md out → 결과를 마크다운 파일로도 저장
//
// 쓰는 게임 함수 (72998d8 기준, A 1~5 · 7단계): econSplit · rateOf · contractWhy · contractTermsWhy · contractEval · contractPropose
//   · build · upgrade · reqNominate · reqOf · serialize/deserialize. 월 보수 · 출발 막기는 stepWeek를 돌려 결과로 본다.
// 게임에 없는 함수가 필요해지면 그 사례의 need에 이름을 넣으면 "미구현(건너뜀)"으로 표시된다.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;

// 기대값은 정수로만 계산한다 (요율은 % 정수로 바꿔 계산 → 부동소수 내림 오차를 잡기 위함)
function expectSplit(R, rates) {
  const n = rates.length, b = Math.floor(R / n), r = R - b * n;
  const base = rates.map((_, i) => b + (i < r ? 1 : 0));
  const fee = base.map((x, i) => Math.floor(x * Math.round(rates[i] * 100) / 100));
  const net = base.map((x, i) => x - fee[i]);
  return { base, fee, net, guild: fee.reduce((t, x) => t + x, 0) };
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const pick = o => ({ base: Array.from(o.base), fee: Array.from(o.fee), net: Array.from(o.net), guild: o.guild });
const sum = a => a.reduce((t, x) => t + x, 0);
const wallets = s => s.advs.map(a => a.wallet || 0);
const step = g => { Gm.autoRequests(g); Gm.stepWeek(g); Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); };
function newRun(seed, weeks) {   // 관문 1과 같은 진행으로 몇 주 돌린 판
  const g = Gm.newGame((c => { c.train = Object.assign({}, c.train, { on: 0 }); c.trial = Object.assign({}, c.trial, { on: 0 }); c.growth.mileAuto = 1; c.town = Object.assign({}, c.town, { custOn: 0 }); c.meal = Object.assign({}, c.meal, { order: 0 }); c.agroup = Object.assign({}, c.agroup, { stage3: 0 }); c.adv.byPop = 0; return c; })(Sim.defaults()), seed); Gm.autoPlace(g, true);
  for (let w = 0; w < weeks; w++) { Gm.autoRequests(g); Gm.stepWeek(g); Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
  return g;
}
const reload = s => { const t = Gm.deserialize(Gm.serialize(s)); t.cfg = Object.assign((c => { c.train = Object.assign({}, c.train, { on: 0 }); c.trial = Object.assign({}, c.trial, { on: 0 }); c.growth.mileAuto = 1; c.town = Object.assign({}, c.town, { custOn: 0 }); c.meal = Object.assign({}, c.meal, { order: 0 }); c.agroup = Object.assign({}, c.agroup, { stage3: 0 }); c.adv.byPop = 0; return c; })(Sim.defaults()), t.cfg); return t; };
function returning(seed) {   // 다음 주에 성공해서 돌아오는 원정(번호 있음)이 있는 판과 그 원정
  const g = newRun(seed, 2);
  for (let w = 0; w < 40; w++) { const x = g.active.find(e => e.uid != null && e.back <= g.week + 1 && e.ok); if (x) return { pre: g, dup: JSON.parse(JSON.stringify(x)) }; step(g); }
  throw new Error('돌아오는 원정을 찾지 못함');
}

const cpay = g => g.history.reduce((t, m) => t + (m.cpay || 0), 0) + (g.month.cpay || 0);   // 계약 보수 누계 (음수 = 지급)
function cand(g, not) {   // 계약 후보로 만든 모험가 (애착 60 · 성공 5회로 맞춤 — 후보 조건 자체는 K1에서 봄)
  const a = g.advs.find(x => x.alive && x !== not && !x.contract); a.attach = Math.max(a.attach, 60); a.done = Math.max(a.done || 0, 5); return a;
}
function sign(g, a, terms) {   // 집무실을 짓고(검사용) 기본값 또는 terms로 계약 → 그 모험가
  g.built['집무실'] = true; a = a || cand(g); const keep = g.gold; if (g.gold < 0) g.gold = 0;
  if (Gm.contractMinPay) terms = Object.assign({ pay: Math.max(Gm.contractDefault(g).pay, Gm.contractMinPay(g, a)) }, terms || {});   // 2026-11-19 결정 48: 화면 기본값처럼 최소 보수 이상으로
  const r = Gm.contractPropose(g, a.id, terms || {}); g.gold = keep;
  if (!r.ok) { a.earn = []; const r2 = Gm.contractPropose(g, a.id, terms || {}); if (!r2.ok) throw new Error('계약 체결 실패: ' + (r2.why || r2.mood)); }
  return a;
}
function gate(tweak) {
  let op = 0, d = 0, f = 0;
  for (let i = 0; i < 100; i++) {
    const cfg = (c => { c.train = Object.assign({}, c.train, { on: 0 }); c.trial = Object.assign({}, c.trial, { on: 0 }); c.growth.mileAuto = 1; c.town = Object.assign({}, c.town, { custOn: 0 }); c.meal = Object.assign({}, c.meal, { order: 0 }); c.agroup = Object.assign({}, c.agroup, { stage3: 0 }); c.adv.byPop = 0; return c; })(Sim.defaults()); tweak(cfg); const g = Gm.newGame(cfg, 7000 + i); Gm.autoPlace(g, true);
    for (let w = 0; w < 48; w++) step(g);
    op += g.history.reduce((t, m) => t + m.net, 0) / g.history.length; d += g.stats.done; f += g.stats.fail;
  }
  return { G: Math.round(op / 100), S: (d / (d + f) * 100).toFixed(1) };
}

const CASES = [
  { id: 'S1', name: '정수 배분: 101G · 3명 · 10%', need: ['econSplit'], src: '결정 8 · 3-1', run() {
    const got = pick(Gm.econSplit(101, [0.1, 0.1, 0.1])), want = { base: [34, 34, 33], fee: [3, 3, 3], net: [31, 31, 30], guild: 9 };
    return { ok: same(got, want) && sum(got.net) + got.guild === 101, detail: `실수령 ${got.net.join(' · ')} + 길드 ${got.guild} = ${sum(got.net) + got.guild}G (기대 31 · 31 · 30 + 9 = 101G)` };
  } },
  { id: 'S2', name: '정수 배분: 1,000G 혼성 10 · 10 · 20 · 20%', need: ['econSplit'], src: '결정 8 · 3-1', run() {
    const got = pick(Gm.econSplit(1000, [0.1, 0.1, 0.2, 0.2])), want = expectSplit(1000, [0.1, 0.1, 0.2, 0.2]);
    return { ok: same(got, want) && sum(got.net) + got.guild === 1000, detail: `실수령 ${got.net.join(' · ')} + 길드 ${got.guild} = ${sum(got.net) + got.guild}G (기대 ${want.net.join(' · ')} + ${want.guild})` };
  } },
  { id: 'S3', name: '정수 배분: 무작위 2,000건 총액 보존 · 길드 몫 내림', need: ['econSplit'], src: '결정 8 · 3-1', run() {
    const RATES = [0.1, 0.15, 0.2, 0.25, 0.3]; let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let k = 0; k < 2000; k++) {
      const n = 1 + rnd(4), R = rnd(3000), rates = Array.from({ length: n }, () => RATES[rnd(RATES.length)]);
      const got = pick(Gm.econSplit(R, rates)), want = expectSplit(R, rates);
      if (!same(got, want) || sum(got.net) + got.guild !== R) return { ok: false, detail: `${R}G · 수수료 ${rates.join(', ')} → ${JSON.stringify(got)} (기대 ${JSON.stringify(want)})` };
    }
    return { ok: true, detail: '1~4명 · 0~2,999G · 수수료 10~30% 2,000건 모두 일치' };
  } },
  { id: 'D1', name: '같은 원정이 같은 주에 두 번 돌아와도 한 번만 정산', need: ['econSplit'], src: '결정 9 · 3-3 · E1-6', run() {
    const { pre, dup } = returning(7000);
    const c1 = reload(pre), c2 = reload(pre); c2.active.push(JSON.parse(JSON.stringify(dup)));
    step(c1); step(c2);
    return { ok: c1.gold === c2.gold && c1.stats.done === c2.stats.done && sum(wallets(c1)) === sum(wallets(c2)) && c2.settled[dup.uid] != null,
      detail: `원정 #${dup.uid} 복제 → 금고 차이 ${Math.round(c2.gold - c1.gold)}G · 성공 수 차이 ${c2.stats.done - c1.stats.done} · 지갑 합 차이 ${Math.round(sum(wallets(c2)) - sum(wallets(c1)))}G` };
  } },
  { id: 'D2', name: '정산한 원정: 저장 → 불러오기 뒤 다시 들어와도 정산 안 함', need: ['econSplit'], src: '결정 9 · 3-3 · E1-6', run() {
    const { pre, dup } = returning(7000), done = reload(pre); step(done);   // 정산까지 끝난 판
    const c1 = reload(done), c2 = reload(done); const d = JSON.parse(JSON.stringify(dup)); d.back = c2.week; c2.active.push(d);
    step(c1); step(c2);
    return { ok: c2.settled[dup.uid] != null && c1.gold === c2.gold && c1.stats.done === c2.stats.done && sum(wallets(c1)) === sum(wallets(c2)),
      detail: `불러온 뒤 원정 #${dup.uid} 다시 넣음 → 금고 차이 ${Math.round(c2.gold - c1.gold)}G · 성공 수 차이 ${c2.stats.done - c1.stats.done}` };
  } },
  { id: 'D3', name: '계약 보수: 매주 저장 → 불러오기를 해도 총액 · 금고 같음, 12주 계약 보수는 월 보수 × 3을 넘지 않음 (예전 75G = 25G × 3)', need: ['contractPropose'], src: '결정 9 · 3-3 · E1-6', run() {
    const g0 = newRun(7000, 6), a = sign(g0), pay = a.contract.pay, c1 = reload(g0); let c2 = reload(g0);   // 2026-11-24: 최소 보수가 모험가 벌이에 따라 바뀌므로 기대값을 실제 월 보수로 계산 (예전 25G 고정)
    for (let w = 0; w < 14; w++) { step(c1); step(c2); c2 = reload(c2); }
    const p1 = cpay(c1), p2 = cpay(c2);
    return { ok: Math.round(c1.gold) === Math.round(c2.gold) && p1 === p2 && p1 <= 0 && p1 >= -pay * 3 && p1 <= -(pay * 3 - Math.ceil(pay / 5)),
      detail: `${a.name} 12주 · 월 ${pay}G → 그대로 ${-p1}G / 매주 다시 불러옴 ${-p2}G · 금고 차이 ${Math.round(c2.gold - c1.gold)}G (기대 ${pay * 3 - Math.ceil(pay / 5)}~${pay * 3}G, 근무 주만큼 버림)` };
  } },
  { id: 'N1', name: '금고 마이너스: 계약 보수(자동 지급)는 마이너스여도 나감', need: ['contractPropose'], src: '결정 7 · 2-9', run() {
    const g = newRun(7000, 6); sign(g); g.gold = -100000; const p0 = cpay(g);
    for (let w = 0; w < 5; w++) step(g);
    return { ok: cpay(g) < p0 && g.gold < 0, detail: `금고 −100,000G에서 5주 → 보수 ${p0 - cpay(g)}G 지급, 금고 ${Math.round(g.gold)}G` };
  } },
  { id: 'N2', name: '금고 마이너스 동안 건설 · 업그레이드 · 지명 막힘', need: ['build', 'upgrade', 'reqNominate', 'reqOf'], src: '결정 7 · 2-9', run() {
    const g = newRun(7000, 4), R = Gm.reqOf(g), a = g.advs.find(x => x.alive && !R.open.some(r => r.who === x.id || (r.party || []).includes(x.id))) || g.advs.find(x => x.alive);   /* 74절: 다른 리퀘스트에 가기로 한 사람은 그 까닭이 먼저 나오므로 빈 사람을 고름 */
    R.open.push({ id: 'chkN2', key: 'f_req_bat01', state: 'open', stage: 1, who: null, party: [], refused: {}, at: g.week, isNew: true, fails: 0 });
    // 지명은 다른 조건(★ 능력 등)으로도 막힐 수 있어, "금고 적자" 이유로 막혔는지를 본다. 지명은 집무실이 있어야 열림
    const try3 = gold => { const h = reload(g); h.gold = gold; delete h.built['집무실']; const b = Gm.build(h, '집무실');   /* 2026-11-19 측정 판은 집무실이 있는 채로 시작 → 건설 시험을 위해 지움 */ h.built['집무실'] = true; const r = Gm.reqNominate(h, 'chkN2', a.id) || {};
      return [b, Gm.upgrade(h, '게시판'), !/적자|^돈이 모자라요$/.test(r.why || '')]; };   // 2026-11-23 사용자: 지명 적자 문구 → 「돈이 모자라요」
    const neg = try3(-1), rich = try3(100000);
    return { ok: neg.every(x => x === false) && rich.every(x => x === true), detail: `-1G: ${neg.join(' · ')} / 100,000G: ${rich.join(' · ')} (집무실 건설 · 게시판 업그레이드 · 지명이 적자 이유로 안 막힘)` };
  } },
  { id: 'N3', name: '금고 마이너스 동안 새 계약 막힘', need: ['contractWhy'], src: '결정 7 · 2-9', run() {
    const g = newRun(7000, 6); g.built['집무실'] = true; const a = cand(g);
    g.gold = -1; const neg = Gm.contractWhy(g, a) || ''; g.gold = 0; const zero = Gm.contractWhy(g, a) || '';
    return { ok: /적자/.test(neg) && !/적자/.test(zero), detail: `-1G: "${neg}" / 0G: "${zero || '제안 가능'}"` };
  } },
  { id: 'K1', name: '계약 제안 실패 사례: 집무실 없음 · 범위 밖 · 정원 초과 · 중복 체결 · 같은 조건 같은 답', need: ['contractWhy', 'contractTermsWhy', 'contractEval', 'contractPropose'], src: 'E2-1 · 결정 2 · 4 · 5', run() {
    const g = newRun(7000, 6), a = cand(g); delete g.built['집무실']; const why0 = Gm.contractWhy(g, a) || ''; g.built['집무실'] = true;   /* 측정 판은 집무실이 있는 채로 시작 → '집무실 없음'만 잠깐 지워서 봄 */
    const bad = [{ weeks: 10 }, { rate: 0.35 }, { pay: 7 }, { pay: 65 }, { sup: 35 }].map(t => Gm.contractTermsWhy(g, Object.assign(Gm.contractDefault(g), t)));
    const okT = Gm.contractTermsWhy(g, Gm.contractDefault(g));
    sign(g, a); const b = cand(g, a), whyFull = Gm.contractWhy(g, b) || '', whyDup = Gm.contractWhy(g, a) || '';
    const e1 = Gm.contractEval(g, b, Gm.contractDefault(g)), e2 = Gm.contractEval(g, b, Gm.contractDefault(g));
    const ok = /집무실/.test(why0) && bad.every(Boolean) && okT === null && /정원/.test(whyFull) && /계약 중/.test(whyDup) && same(e1, e2);
    return { ok, detail: `집무실 전: "${why0}" · 범위 밖 5가지 모두 막힘 ${bad.every(Boolean)} · 정원: "${whyFull}" · 중복: "${whyDup}" · 같은 조건 두 번 ${e1.mood}/${e2.mood}` };
  } },
  { id: 'C1', name: '계약 끝 주 계산: 체결 주 w ~ w + 기간 − 1', need: ['contractPropose'], src: '결정 9 · 3-2', run() {
    const g = newRun(7000, 6), w = g.week, a = sign(g, null, { weeks: 8 }), c = a.contract;
    return { ok: c.start === w && c.end === w + 7, detail: `체결 ${w}주 · 8주 계약 → ${c.start}~${c.end}주 (기대 ${w}~${w + 7}주)` };
  } },
  { id: 'C2', name: '계약 끝을 넘는 의뢰 · 지명은 출발 불가 (20판 × 40주)', need: ['contractPropose', 'reqNominate', 'reqOf'], src: '결정 9 · 3-2', run() {
    let over = 0, trips = 0;
    for (let i = 0; i < 20; i++) {
      const g = newRun(7000 + i, 6); sign(g, null, { weeks: 8 });
      for (let w = 0; w < 40; w++) { step(g);
        for (const x of g.active) for (const id of x.party) { const m = g.advs.find(b => b.id === id), c = m && m.contract;
          if (c && !c.next && x.start >= c.start && x.start <= c.end) { trips++; if (x.back > c.end + 1) over++; } } }
    }
    const g = newRun(7000, 6), a = sign(g, null, { weeks: 8 }), R = Gm.reqOf(g);
    for (const o of R.open) o.party = (o.party || []).filter(x => x !== a.id);   // 2026-11-27 바닥 5: 다른 리퀘스트에 먼저 들어가 있으면 「가기로 했어요」로 막히므로 비움 (검사의 준비)
    R.open.push({ id: 'chkC2', key: 'f_req_bat01', state: 'open', stage: 1, who: null, party: [], refused: {}, at: g.week, isNew: true, fails: 0 });
    a.contract.end = g.week; const last = Gm.reqNominate(reload(g), 'chkC2', a.id) || {};
    a.contract.end = g.week + 1; const before = Gm.reqNominate(reload(g), 'chkC2', a.id) || {};
    const ok = over === 0 && trips > 0 && /계약/.test(last.why || '') && !/계약이 곧/.test(before.why || '');
    return { ok, detail: `계약 중 출발 ${trips}건 중 끝을 넘음 ${over}건 · 끝 주 지명: "${last.why || '통과'}" · 끝 1주 전 지명: "${before.why || '통과'}"` };
  } },
  { id: 'X1', name: '계약 모험가가 죽거나 떠나면 근무 주만큼 정산하고 계약 해제 (위로금 없음)', need: ['contractPropose'], src: 'E3-6 · 결정 20', run() {
    const g = newRun(7000, 6), a = sign(g); step(g); step(g); step(g); const wk = a.contract.wk, pay = a.contract.pay, p0 = cpay(g); a.alive = false; step(g);   // 6주 체결 · 8주 월말 지급 뒤 1주 더 근무
    return { ok: a.contract === null && p0 - cpay(g) === Math.floor(pay * wk / 4), detail: `월말 지급 뒤 ${wk}주 더 근무하고 사망 → 계약 ${a.contract === null ? '해제' : '남음'} · 지급 ${p0 - cpay(g)}G (기대 ⌊${pay} × ${wk} ÷ 4⌋ = ${Math.floor(pay * wk / 4)}G)` };
  } },
  { id: 'M1', name: '혼성 파티 수수료: 계약 모험가 = 계약 수수료, 자유 = 의뢰 수수료', need: ['rateOf', 'contractPropose'], src: 'E3-5 · 결정 4 · 11', run() {
    const g = newRun(7000, 6), a = sign(g, null, { rate: 0.25 }), b = cand(g, a), q = g.board[0] || {};
    const ra = Gm.rateOf(g, a, q), rb = Gm.rateOf(g, b, q), sp = Gm.econSplit(101, [ra, rb]);
    return { ok: ra === 0.25 && rb === Gm.questFee(g, q) && sum(Array.from(sp.net)) + sp.guild === 101,
      detail: `계약 ${Math.round(ra * 100)}% · 자유 ${Math.round(rb * 100)}% → 101G = 실수령 ${Array.from(sp.net).join(' · ')} + 길드 ${sp.guild}` };
  } },
  { id: 'G1', name: 'V2 설정을 모두 예전 값으로 돌리면 관문 1 = 576G · 96.8% [임시 · 사용자 승인 2026-12-03 22:07 · 결정 42-40] (2026-12-03 유키 5-37 몬스터의 공격 타이머는 내려앉은 뒤부터 → 571 → 576G · 96.4 → 96.8% [임시 · 결정 42-36 · 42-40] · 2026-12-03 개발 1호 78절 두 보스를 성직자 없이 다시 풂 → 526 → 571G · 94.5 → 96.4% [임시 · 결정 41-29] · 2026-12-03 개발 1호 75절 [조정] 1차 — 이동에 걸음 · 한 대를 덜 아프게 → 672 → 526G · 94.1 → 94.5% [임시 · 결정 41-28] · 2026-12-03 개발 1호 70 ~ 74절 1부 — 원정의 걸음과 몬스터 다시 짜기 → 528 → 672G · 91.8 → 94.1% [임시 · 결정 41-27] · 2026-12-03 5-24 봇이 보스를 예약함 · 둘째 묶음의 양 1.25 → 549 → 528G · 94.2 → 91.8% [임시 · 결정 38-4] · 2026-12-02 B-10(한 모험가가 원정 둘에 동시에)을 고침 → 570 → 549G · 94.3 → 94.2% [임시 · 사용자 승인 18:02] · 2026-12-02 65절 마 어림셈 뒤 · 레벨의 걸음(lvA 160 → 90) 뒤 · 2026-12-01 애착 뒤 · 둘째 묶음 뒤 · 스무 번 · 리퀘스트의 구급 주머니 뒤 · 쓰면 조금씩 오름 뒤 · 그레타의 리퀘스트 조건 뒤 · 시설 셋 뒤 · 사는 판단과 여관 뒤 · 인구의 걸음 뒤 · 선물 뒤 · 보물상자 · 강화 뒤 · 목수 조합 리퀘스트의 금고 조건 1/10 뒤 · 애착 두 장마다 +1 뒤 · 2026-11-30 F급 갑옷 체력 뒤 · 술 +10 뒤 · 돈의 눈금 1/10 뒤 · 재미 뒤 · 보스의 예약 · 준비 중 뒤 · 2026-11-27 바닥 5-다 보스 · 신뢰도 · 명성 뒤 · 바닥 5-나 뒤 1905G · 바닥 5-가 뒤 698G · 바닥 4 뒤 688G · 바닥 ② 뒤 696G · 바닥 ① 뒤 687G · 그 전 550G)', need: [], src: 'E1-7 · 결정표 7장', run() {
    const r = gate(c => { c.econ.feePerInfo = 0.02; c.econ.subsidyMode = 0; c.econ.resaleRate = 0.08; c.econ.matBuyRate = 0; c.econ.restK = 0; c.contract.slots = 0; c.adv.zeroFameVisit = 0; c.adv.starOn = 0; c.adv.newXp = 0; c.quest.ncBase = 0.55; c.quest.ncIntF = 1; c.adv.ncDrop = [0, 0, 0]; c.adv.founderMix = 0; c.econ.drawMode = 0; c.late.on = 0; if (c.qlv) c.qlv.on = 0; c.adv.fameStep = 5; c.adv.fameSkip = 0; c.adv.founderWarrior = 0; c.gear.pieceBuy = 0; c.gear.needSmith = 0; c.econ.mealMode = 0; c.adv.relParty = 0; if (c.quirk) c.quirk.rate = 0; if (c.dungeon) c.dungeon.on = 0; Object.assign(c.econ, { feeBase: 0.1, feeOpt: [0.1, 0.15, 0.2], orderMax: 2, mealCook: 0, mktOn: 0, popOn: 0, gqOn: 0, carOn: 0, matBaseOn: 0, stapleGrade: -1, autoRareRate: 0 }); c.contract.minPay = [0, 0, 0, 0, 0, 0, 0]; c.contract.ratioMin = 0; /* 2026-11-20 main 병합: V4 시장 · 식당 · 길드 의뢰 · 상단도 끔 */ c.growth.gradeLv = [0, 5, 10, 18, 26, 35, 45]; c.growth.gradeAch = [0, 5, 5, 7, 7, 10, 10]; });   // 2026-11-20 버릇 · 던전도 끔 · 승급 조건도 예전 값(E급 Lv5 · 실적 5)   // 2026-11-19 대장간 전 구매 없음도 끔   // 2026-11-17 cd248c4: 의뢰 0건 판 대책 두 가지도 끔
    return { ok: r.G === 576 && r.S === '96.8', detail: `게임 ${r.G}G · ${r.S}% (2026-12-03 유키 5-37 몬스터의 공격 타이머는 내려앉은 뒤부터(결정 42-36 · 42-40) → 571 → 576G · 96.4 → 96.8% [임시 · 사용자 승인 22:07]. 2026-12-03 개발 1호 78절 두 보스(그림자 도적 · 산적 두목)를 성직자 없이 다시 풂 → 526 → 571G · 94.5 → 96.4% [임시 · 사용자 승인 19:31 · 결정 41-29]. 2026-12-03 개발 1호 [조정] 1차(이동에 걸음 · 한 대를 덜 아프게) → 672 → 526G · 94.1 → 94.5% [임시 · 사용자 승인 15:32 · 결정 41-28]. 2026-12-03 개발 1호 1부(원정의 걸음과 몬스터) → 528 → 672G · 91.8 → 94.1% [임시 · 사용자 승인 14:55 · 결정 41-27]. 2026-12-03 5-24 봇이 보스를 예약함 · 둘째 묶음의 양 1.25(결정 38) → 549 → 528G · 94.2 → 91.8% [임시 · 사용자 미리 받음 01:06 · 결정 38-4]. 2026-12-02 B-10(한 모험가가 원정 둘에 동시에)을 고침 → 570 → 549G · 94.3 → 94.2% [임시 · 사용자 승인 18:02]. 2026-12-02 65절 마(무리로 오는 몬스터의 어림) → 572 → 570G · 95.1 → 94.3% [임시 · 사용자 조건부 승인 — 앞으로 바뀌면 고치지 않고 여쭘]. 2026-12-02 레벨의 걸음(넘김 글 64절 · growth,lvA 160 → 90) → 556 → 572G · 93.7 → 95.1%. 2026-12-01 애착(넘김 글 60절 · 다섯 칸 · 바람 · 동행 · 정착의 문턱 80) → 555 → 556G · 93.8 → 93.7%. 2026-12-01 둘째 묶음과 끝 보스(넘김 글 59절 · 둘째 틀 열 개 · 둘째 보스 다섯 · 「다리를 지켜라」는 보스 열을 해낸 뒤) → 573 → 555G · 95.5 → 93.8%. 2026-12-01 몸에 남는 몫은 스무 번마다 · 리퀘스트를 떠날 때도 구급 주머니(넘김 글 58절) → 575 → 573G. 2026-12-01 쓰면 조금씩 오름(넘김 글 57절 · 시설의 레벨과 느끼는 값 · 몸에 남는 몫 · 두 번에 소재 하나 · 구급 주머니는 떠날 때마다) → 569 → 575G · 95.3 → 95.5%. 2026-12-01 그레타의 리퀘스트 조건을 pop>=200;fame>=35;mat.mat_x016>=5로(넘김 글 57절 0번) → 573 → 569G. 2026-12-01 시설 셋(넘김 글 56절 · 준비물 여섯 · 마을 가게 · 보물상자의 옛 동전 · 구급 주머니 · 마력 물약) → 562 → 573G · 94.5 → 95.3%. 2026-12-01 사는 판단과 여관(넘김 글 55절 · 밥과 물약을 주사위 없이 쓸 돈 · 필요로 삼 · 길드에서 못 먹으면 여관) → 558 → 562G · 93.5 → 94.5%. 2026-12-01 인구의 걸음(넘김 글 51절 · 주민의 리퀘스트 열 개에 인구 +10 · 저절로 오르는 인구 8 × 등급) → 556 → 558G · 93.1 → 93.5%. 2026-12-01 선물(넘김 글 50절 · 리퀘스트 보상의 선물을 s.R로 고름) → 550 → 556G · 93.1%. 2026-12-01 보물상자(넘김 글 48절 · 의뢰서의 30% · 숫돌은 상자에서만) → 556 → 550G · 93.5 → 93.1%. 2026-12-01 목수 조합 리퀘스트 둘의 금고 조건 gold>=1000 · 3000 → 100 · 300(넘김 글 47절) → 552 → 556G · 93.3 → 93.5%. 2026-12-01 의뢰서로 오르는 애착 = 두 장마다 +1(넘김 글 46절) → 555 → 552G · 93.2 → 93.3%. 2026-11-30 F급 갑옷에 체력 +12 · +8 · +4(넘김 글 39절) → 552 → 555G · 93.4 → 93.2%. 2026-11-30 술의 재미 +20 → +10(넘김 글 38절) → 588 → 552G · 93.4%. 2026-11-30 돈의 눈금(넘김 글 36절): 돈 값을 모두 10분의 1로 · 재미는 27-10 값 → 2429 → 588G · 94.5 → 93.4%. 2026-11-30 재미(넘김 글 32절): 술이 놀 거리로 — 모험가 주머니에서 빠지고 모두 길드로 · 마을 나들이 → 2242 → 2429G · 94.4 → 94.5%. 2026-11-30 보스: 보내기가 예약 → 모두 모이면 「준비 중」을 거쳐 떠남(넘김 글 30 · 33절) → 2247 → 2242G · 94.9 → 94.4%. 2026-11-27 바닥 5-다: 보스 종이(300G) · 신뢰도를 올리고 내리는 줄을 지움 · 명성의 한도를 없앰 · 저녁은 내가 살게 → 1905 → 2247G. 2026-11-27 바닥 5-나: F급 게시판이 새 의뢰(틀 10개 · 보상 100 × 레벨 · 한 주에 여러 번 떠남)로 → 698 → 1905G. 2026-11-27 바닥 5: 마법사의 공격은 방어를 무시 · 파이어볼은 무리 전체(16-5 · 16-11) → 688 → 698G. 2026-11-27 바닥 4: F급 장비를 새 몬스터에 맞춤(무기 10 → 8 · 갑옷 방어 10 · 8 · 6 → 1 · 체력 보탬 없앰 · 16-18) → 696 → 688G. 2026-11-27 바닥 ②: 전투값의 식 · 주력 +1 · 고비 보너스 · 신입 배수 끔 → 687 → 696G. 바닥 ①: 박자 · 늘 길드에 있음 · 체력이 이어짐 → 550 → 687G. eb10e81 559G에서 −1G는 정수 배분 버림. 2026-11-18 대장간 리퀘스트 조건 완화(데이터)로 558 → 560G. 2026-11-19 한 모험가가 두 리퀘스트에 들어가지 않게 막아 560 → 557G. 2026-11-19 게시판에 같은 의뢰가 두 장 붙지 않게 막아 557 → 562G. 2026-11-19 리퀘스트 「들개 떼 우두머리」(2명 필수) 추가로 562 → 560G, 초반 보호 구간에 맞춰 들개 4 → 2로 560 → 553G. 레벨 곡선 160 × Lv · 침공 적 × 0.6으로 553 → 567G · 94.6%. 보호 구간 혼자 판 · 파티 판으로 567 → 619G · 95.2%. 측정 판 시작에 집무실(튜토리얼 상태)로 619 → 630G · 95.1%. 리퀘스트 10번 · 침공 적 × 0.8로 630 → 551G · 95.2%. 2026-11-24 계절이 지난 리퀘스트의 지명 파티를 풀어 551 → 550G. 끈 것: 정보실 +2%p 복원 · 매달 보조금 · 자동 차익 8% · 매입 0 · 거름 0 · 계약 정원 0 · 의뢰 0건 대책 2가지)` };
  } },
  { id: 'G2', name: '지금 설정 관문 1 (기록용 · 참고 — 2026-11-27부터 판정하지 않음, 300~600G는 옛 경제 기준)', need: [], src: '관문 1 · 시간과 미니뷰 9-1', run() {
    const r = gate(() => {});
    return { ok: true, detail: `게임 ${r.G}G · ${r.S}% (참고. 11-19 묶음 가 반영 뒤 460G · 91.7%. 2026-11-27 V6 1단위 보조금 0 · 수수료 20% 뒤 125G · 89.7%. 새 기준은 바닥 공사 뒤)` };
  } }
];

const res = CASES.map(c => {
  const miss = c.need.filter(n => typeof Gm[n] !== 'function');
  if (miss.length) return { c, st: 'skip', detail: `미구현: ${miss.join(', ')}` };
  try { const r = c.run(); return { c, st: r.ok ? 'pass' : 'fail', detail: r.detail }; }
  catch (e) { return { c, st: 'fail', detail: '오류: ' + (e && e.message) }; }
});
const LABEL = { pass: '✅ 통과', fail: '❌ 실패', skip: '⏸ 미구현(건너뜀)' }, cnt = k => res.filter(r => r.st === k).length;
const md = [
  '### 경제 V2 계약 · 정산 검사 (E1-1)', '',
  '| ID | 사례 | 근거 | 결과 | 내용 |', '| --- | --- | --- | --- | --- |',
  ...res.map(r => `| ${r.c.id} | ${r.c.name} | ${r.c.src} | ${LABEL[r.st]} | ${r.detail} |`), '',
  `통과 ${cnt('pass')} · 실패 ${cnt('fail')} · 미구현 ${cnt('skip')} (모두 ${res.length}건)`
].join('\n');
console.log(md);
const i = process.argv.indexOf('--md'); if (i > 0 && process.argv[i + 1]) fs.writeFileSync(process.argv[i + 1], md + '\n');
process.exit(cnt('fail') ? 1 : 0);
