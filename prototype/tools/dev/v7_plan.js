'use strict';
// V7 의뢰 편성(106절 · plan,on)을 규칙만 돌려서 잼 (2026-12-10 개발 2호 · 넘김 글 10-24 · 결정 42-243 · 42-250) — 재기만 · 게임 파일은 고치지 않음
//   node prototype/tools/dev/v7_plan.js hash [--js <다른 판의 prototype/js>] [--seeds 8101,8102,8103] [--weeks 25]
//       ?ten=1의 설정(trip,door 1 · hand,on 1 · plan은 끔)으로 봇이 돌린 판의 상태 해시 — 106절 앞의 커밋과 견줄 때 --js로 그 판의 js 폴더를 줌
//   node prototype/tools/dev/v7_plan.js fill [--seeds …] [--weeks 25]
//       ?v7=1의 설정(+ plan,on 1)에서 편성을 몇 번 바꾸며, 주가 바뀐 바로 그 박자에 유형마다 (게시판 + 잡힘 + 가는 중)의 편성 종이 수가 칸 수와 같은가
//   node prototype/tools/dev/v7_plan.js cmp [--seeds 8101,…] [--weeks 25] [--only 이름,이름]
//       견줌: 편성의 방향(base · front · back) · 한도 5(cap5a · cap5b) · 수수료(feeLo0 · feeHi0) — 편성마다 25주 끝의 능력 합 · 「3번마다 +1」 · 해낸 의뢰 · 수수료 수입 · 금고
// 판을 돌리는 손: 사람의 새 게임과 같은 설정(튜토리얼은 규칙이 봇의 손으로 · req,nw 1)에 봇(경영)이 주마다 한 번. hand,on 1이라 레벨업의 나눌 점수가 쌓이는데,
//   cmp · fill에서는 주마다 그 사람의 주 능력에 몰아 줌(모든 편성에서 같은 손 — 편성 말고는 같게). hash는 봇만(점수를 나누지 않음).
// 재는 고리: 규칙 글을 읽어 들일 때 정산의 두 줄 뒤에 세는 줄을 끼움(기억 속에서만 · 파일은 그대로) — 유형별로 끝난 의뢰 · 수수료를 받아 적으려고. hash는 끼우지 않음.
// 수수료 견줌(feeLo0 · feeHi0)은 요율의 잠금(15% = 집무실 · 20% = 게시판 업그레이드)을 재는 판에서만 풀어 s.plan.fee에 곧바로 적음.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const A = process.argv.slice(2), MODE = A[0] || 'cmp', opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const JS = path.resolve(opt('js', path.join(__dirname, '..', '..', 'js'))), SEEDS = String(opt('seeds', MODE === 'hash' ? '8101,8102,8103' : '8101,8102,8103,8104,8105')).split(',').map(Number), WEEKS = +opt('weeks', 25), ONLY = opt('only', '') ? opt('only', '').split(',') : null, BW = 70;
const HOOKS = [
  ["s.month.quests++; if (q.nodes.some(c => c.k === 'M')) { s.stats.combat++;", "__H && __H('end', s, q, x, ok); "],
  ['s.gold += fee + resale; s.month.fee += fee; s.month.resale += resale;', null, " __H && __H('fee', s, q, x, fee, RW);"]];
function load(hook) {
  const ctx = { console, Math, JSON, Date, __H: null }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let t = fs.readFileSync(path.join(JS, f), 'utf8');
    if (hook && f === 'game_core.js') for (const [x, pre, post] of HOOKS) { const n = t.split(x).length - 1; if (n < 1) throw new Error('끼울 줄을 찾지 못함: ' + x.slice(0, 50)); t = t.split(x).join((pre || '') + x + (post || '')); }
    vm.runInContext(t, ctx, { filename: f }); }
  return { Gm: ctx.GuildGame, Sim: ctx.GuildSim, ctx };
}
const plQ = q => !!(q && q.nw && q.gq == null && q.rq == null && q.boss == null && q.giver >= 0 && q.giver < 5);
const cnt = (s, t) => ({ board: s.board.filter(q => plQ(q) && q.giver === t).length, pend: (s.pend || []).filter(p => p.boss == null && plQ(p.q) && p.q.giver === t).length, act: s.active.filter(x => x.nw && plQ(x.q) && x.q.giver === t).length });
function fresh(G, seed, plan, capV) {
  const { Gm, Sim } = G, c = Sim.defaults(); c.trip = Object.assign({}, c.trip, { door: 1 }); c.hand = Object.assign({}, c.hand, { on: 1 });
  if (plan) c.plan = Object.assign({}, c.plan, { on: 1 }, capV != null ? { cap: capV } : {});
  c.adv.startCount = 0; c.tut = Object.assign({}, c.tut, { on: 1, auto: 1, seq: 1 }); c.req = Object.assign({}, c.req, { nw: 1 });
  const s = Gm.newGame(c, seed); Gm.autoPlace(s, true); return s;
}
const setPlan = (Gm, s, n) => { const P = Gm.planOf(s), out = []; for (let t = 0; t < 5; t++) if (n[t] < P.n[t]) out.push(Gm.planSet(s, t, n[t])); for (let t = 0; t < 5; t++) if (n[t] > P.n[t]) out.push(Gm.planSet(s, t, n[t])); return out.filter(r => !r.ok).map(r => r.why); };
const givePts = (Gm, s) => { for (const p of (Gm.milePending ? Gm.milePending(s) : [])) { const a = s.advs.find(x => x.id === p.id); if (!a || !a.alive) continue; const arr = [0, 0, 0, 0, 0]; arr[a.core] = Math.floor(a.pts || 0); if (arr[a.core] > 0) Gm.mileGive(s, a.id, arr); } };
function run(G, s, weeks, each) {   // 봇(경영)이 주마다 한 번 → 박자 70 → 밥 · 자리 (first10_rule.js와 같은 고리)
  const { Gm } = G; let guard = 0;
  while (s.week < weeks && guard++ < weeks * 3) { const w = s.week; if (each && each.week) each.week(s, w); Gm.botStep(s, 'manage'); const end = s.tick + BW;
    while (s.tick < end && s.week === w) { if (each && each.pre) each.pre(s, w); Gm.stepBeat(s); if (each && each.beat) each.beat(s, w); }
    Gm.autoCook(s); if (s.week % Gm.WPM === 0) Gm.autoPlace(s, false); }
}
const mean = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, r1 = x => Math.round(x * 10) / 10, rng = v => `${r1(mean(v))} (${r1(Math.min(...v))} ~ ${r1(Math.max(...v))})`;

if (MODE === 'hash') {
  const G = load(false), out = [];
  for (const seed of SEEDS) { const s = fresh(G, seed, false); run(G, s, WEEKS); out.push({ seed, week: s.week, tick: s.tick, gold: Math.round(s.gold), advs: s.advs.filter(a => a.alive).length, done: s.stats.done, hash: crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex').slice(0, 16) }); }
  console.log(JSON.stringify({ mode: 'hash', js: JS, weeks: WEEKS, out }, null, 1));
} else if (MODE === 'fill') {
  const G = load(true), { Gm, ctx } = G, QT = ['토벌', '사냥·채집', '조사', '호위·구호', '탐사'];
  const PLANS = { 8: [3, 3, 3, 1, 0], 11: [0, 1, 3, 3, 3], 14: [3, 0, 3, 3, 1], 17: [1, 1, 1, 1, 1], 20: [2, 2, 2, 2, 2] };   // 바꾸는 주(그 주의 첫머리에 바꿈 → 다음 주 바뀜부터 붙어야 함) · 한도 3 안
  const res = [];
  for (const seed of SEEDS) { const s = fresh(G, seed, true); let tutEnd = null, endB = [0, 0, 0, 0, 0]; const rows = [], bad = [], drop = [];
    ctx.__H = (kind, s2, q) => { if (s2 === s && kind === 'end' && plQ(q)) endB[q.giver]++; };   // 그 박자 안에 끝난 편성 종이(주 바뀜의 붙임 뒤에 끝나 빠진 것)
    run(G, s, WEEKS, { week: (s, w) => { givePts(Gm, s); if (PLANS[w] && Gm.PLON(s)) { const b0 = [0, 1, 2, 3, 4].map(t => cnt(s, t)), why = setPlan(Gm, s, PLANS[w]); rows.push({ w, set: PLANS[w], why, before: b0.map(c => c.board + '+' + c.pend + '+' + c.act).join(' ') }); } },
      pre: () => { endB = [0, 0, 0, 0, 0]; },
      beat: (s, w) => { if (tutEnd == null && !(s.tutR && !s.tutR.end)) tutEnd = s.week; if (s.tick % BW === 1) { if (tutEnd == null || s.week <= tutEnd) return;   // 주가 바뀌는 박자(tick이 70의 배수인 박자 — 달력의 일이 그 박자의 첫머리에 돎)를 막 지난 때 · 튜토리얼이 끝난 다음 주부터
          const n = Gm.planOf(s).n.slice(), c = [0, 1, 2, 3, 4].map(t => cnt(s, t)), tot = c.map((x, t) => x.board + x.pend + x.act + endB[t]), ok = tot.every((v, t) => v === n[t]);
          const under = tot.filter((v, t) => v < n[t]).length, overFly = tot.filter((v, t) => v > n[t] && c[t].board === 0).length, overBoard = tot.filter((v, t) => v > n[t] && c[t].board > 0).length;
          const r = { w: s.week, tick: s.tick, under, overFly, overBoard, n: n.join(' '), have: c.map((x, t) => x.board + '+' + x.pend + '+' + x.act + (endB[t] ? '(+그 박자에 끝남 ' + endB[t] + ')' : '')).join(' '), ok }; rows.push(r); if (!ok) bad.push(r);
          n.forEach((v, t) => { if (v === 0) drop.push({ w: s.week, type: QT[t], board: c[t].board, pend: c[t].pend, act: c[t].act }); }); } } });
    ctx.__H = null; res.push({ seed, tutEnd, weeksChecked: rows.filter(r => r.ok != null).length, same: rows.filter(r => r.ok).length, bad, zero: drop, rows }); }
  const S = res.map(r => ({ seed: r.seed, '튜토리얼이 끝난 주': r.tutEnd, '본 주 바뀜': r.weeksChecked, '칸 수와 같음': r.same, '다름': r.bad.length, '모자란 유형(칸 수보다 적음)': r.bad.reduce((a, b) => a + b.under, 0), '넘는 유형 — 잡힘 · 가는 중만 남아서(게시판 0)': r.bad.reduce((a, b) => a + b.overFly, 0), '넘는데 게시판에도 남은 유형': r.bad.reduce((a, b) => a + b.overBoard, 0), '다른 주': r.bad.map(b => b.w).join(' '), '0칸인 유형의 게시판에 남은 종이(주 바뀜 뒤)': r.zero.reduce((a, z) => a + z.board, 0), '0칸인데 잡힘 · 가는 중으로 남은 것': r.zero.reduce((a, z) => a + z.pend + z.act, 0) }));
  console.log(JSON.stringify({ mode: 'fill', weeks: WEEKS, '세는 꼴': '게시판+잡힘+가는 중 (유형 다섯)', sum: S, bad: res.flatMap(r => r.bad.map(b => Object.assign({ seed: r.seed }, b))).slice(0, 20), sample: res[0].rows.slice(0, 40) }, null, 1));
} else {
  const G = load(true), { Gm, ctx } = G, QT = ['토벌', '사냥·채집', '조사', '호위·구호', '탐사'];
  const CF = {
    base: { n: [2, 2, 2, 2, 2], lab: '㉠ 처음 그대로 [2 2 2 2 2]' }, front: { n: [3, 3, 3, 1, 0], lab: '㉡ 힘 · 민첩 쪽 [3 3 3 1 0]' }, back: { n: [0, 1, 3, 3, 3], lab: '㉢ 정신 · 기교 쪽 [0 1 3 3 3]' },
    cap5a: { n: [5, 5, 0, 0, 0], cap: 5, lab: '한도 5 · [5 5 0 0 0]' }, cap5b: { n: [0, 0, 0, 5, 5], cap: 5, lab: '한도 5 · [0 0 0 5 5]' },
    feeLo0: { n: [2, 2, 2, 2, 2], fee: [0.05, 0.2, 0.2, 0.2, 0.2], lab: '㉠ + 토벌만 5% (나머지 20%)' }, feeHi0: { n: [2, 2, 2, 2, 2], fee: [0.2, 0.05, 0.05, 0.05, 0.05], lab: '㉠ + 토벌만 20% (나머지 5%)' } };
  const out = {};
  for (const [k, cf] of Object.entries(CF)) { if (ONLY && !ONLY.includes(k)) continue; const R = [];
    for (const seed of SEEDS) { const s = fresh(G, seed, true, cf.cap); let set = false, setW = null; const M = { ok: [0, 0, 0, 0, 0], fail: [0, 0, 0, 0, 0], fee: [0, 0, 0, 0, 0], rw: [0, 0, 0, 0, 0], other: { ok: 0, fail: 0, fee: 0 }, rates: {} };
      ctx.__H = (kind, s2, q, x, a, b) => { if (s2 !== s) return; const p = plQ(q), t = q.giver;
        if (kind === 'end') { if (p) M[a ? 'ok' : 'fail'][t]++; else M.other[a ? 'ok' : 'fail']++; }
        else if (kind === 'fee') { if (p) { M.fee[t] += a; M.rw[t] += b; const r = x.rates && x.rates.length ? x.rates[0] : null; if (r != null) { const key = QT[t] + ' ' + Math.round(r * 100) + '%'; M.rates[key] = (M.rates[key] || 0) + 1; } } else M.other.fee += a; } };
      run(G, s, WEEKS, { week: (s, w) => { givePts(Gm, s); if (!set && Gm.PLON(s)) { const why = setPlan(Gm, s, cf.n); if (!why.length) { set = true; setW = w; } if (cf.fee) Gm.planOf(s).fee = cf.fee.slice(); } } });
      ctx.__H = null; const al = s.advs.filter(a => a.alive), st = [0, 1, 2, 3, 4].map(i => al.reduce((a, x) => a + x.stats[i], 0)), up = [0, 0, 0, 0, 0], pn = [0, 0, 0, 0, 0];
      for (const a of s.advs) { for (const u of a.plUp || []) up[u.t]++; (a.plN || []).forEach((v, t) => pn[t] += v); }
      R.push({ seed, setW, plan: Gm.planOf(s).n.join(' '), week: s.week, gold: Math.round(s.gold), advs: al.length, lvAvg: r1(mean(al.map(a => a.lv))), st, stSum: st.reduce((a, b) => a + b, 0), up, upSum: up.reduce((a, b) => a + b, 0), pn, ok: M.ok, fail: M.fail, fee: M.fee.map(Math.round), feeSum: Math.round(M.fee.reduce((a, b) => a + b, 0)), rw: M.rw.map(Math.round), other: M.other, rates: M.rates, pts: al.reduce((a, x) => a + Math.floor(x.pts || 0), 0) }); }
    const col = f => R.map(f), per = f => [0, 1, 2, 3, 4].map(t => r1(mean(R.map(r => f(r)[t]))));
    out[k] = { lab: cf.lab, seeds: SEEDS.length, '편성이 먹은 주': col(r => r.setW).join(' '), '모험가 수': rng(col(r => r.advs)), '평균 레벨': rng(col(r => r.lvAvg)), '능력 다섯의 합(살아 있는 모험가 모두)': rng(col(r => r.stSum)), '모험가 한 사람의 능력 합': rng(col(r => r.stSum / Math.max(1, r.advs))), '능력별 합 [힘 민첩 지력 정신 기교]': per(r => r.st).join(' · '), '능력별 몫(%)': (v => v.map(x => Math.round(x / v.reduce((a, b) => a + b, 0) * 100)).join(' · '))(per(r => r.st)),
      '「3번마다 +1」이 난 횟수 [유형 다섯]': per(r => r.up).join(' · '), '「+1」의 합': rng(col(r => r.upSum)), '해낸 편성 의뢰 [유형 다섯]': per(r => r.ok).join(' · '), '해낸 편성 의뢰의 합': rng(col(r => r.ok.reduce((a, b) => a + b, 0))), '실패한 편성 의뢰 [유형 다섯]': per(r => r.fail).join(' · '), '편성 밖(리퀘스트 · 보스 · 길드 의뢰)의 해냄 · 실패': rng(col(r => r.other.ok)) + ' · ' + rng(col(r => r.other.fail)),
      '수수료 수입 [유형 다섯 · G]': per(r => r.fee).join(' · '), '수수료 수입의 합(G)': rng(col(r => r.feeSum)), '해낸 의뢰의 보상 합 [유형 다섯 · G]': per(r => r.rw).join(' · '), '25주 끝의 금고(G)': rng(col(r => r.gold)), '안 나눈 점수': rng(col(r => r.pts)), '출발 때 요율(첫 사람) × 횟수 — 씨앗 하나': JSON.stringify(R[0].rates), runs: R }; }
  const brief = {}; for (const [k, v] of Object.entries(out)) { brief[k] = Object.assign({}, v); delete brief[k].runs; }
  console.log(JSON.stringify({ mode: 'cmp', weeks: WEEKS, seeds: SEEDS, out: brief }, null, 1));
  if (opt('json', '')) fs.writeFileSync(opt('json', ''), JSON.stringify({ weeks: WEEKS, seeds: SEEDS, out }, null, 1));
}
