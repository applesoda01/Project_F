'use strict';
// 원정의 걸음 · 쓰러짐이 어디서 나는가 · 성격마다 고른 계단 · 준비해서 떠난 몫 (2026-12-03 계산기 · 맡긴 것 M-8 · 명세 1부 확-8) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/trip_after.js [판 수=30] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · JSON=1 이면 끝에 한 줄 JSON)
//   무엇을 재나 (새 의뢰서의 원정 · 봇 표와 같은 길):
//     ① 원정 한 번의 걸음 — 계단(묶음 × Lv) · 보스마다, 칸의 갈래(싸움 · 일 칸 · 함정 · 보물상자 · 이동 · 그 밖)로 · 한 주의 원정 수 · 칸 하나의 걸음
//     ② 쓰러짐이 어디서 나는가 — 계단 · 틀과 Lv · 직업 · 주 · 혼자/파티 · 쓰러진 싸움에서 맞은 대 수 · 그 싸움에 들어설 때의 체력 · 쓰러뜨린 몬스터
//     ④ 성격(신중 · 보통 · 무모)마다 — 고른 계단 · 떠날 때의 어림 위험 · 기본 한 대로 몇 번 · 해낸 몫 · 쓰러진 몫 · 돌아올 때의 체력
//     ⑤ 준비해서 떠난 몫 — 계단마다 · 산 것마다 · 그 결과
//     (③ 몬스터마다 처음 만난 주의 몇 번은 mon_hits.js)
//   재는 법: 마을의 박자마다 Gm.stepBeat의 앞 · 뒤에서 원정의 걸음 쌓임(x.acc) · 칸 번호(x.i) · 칸의 상태(x.cs) · 쓰러진 사람(x.down)을 읽음. 걸음이 난 박자만 셈
//           싸움의 한 걸음(GuildCombat.step)을 감싸 그 걸음의 기록에서 「맞은 대」를 셈(beat_hits.js와 같은 길). 읽기만 함
//   「이동」: 원정에 남은 이동 걸음(x.mv)이 줄어든 걸음 — 1부에는 없고([조정] 1차 조-A에서 생김) 그때는 이 칸에 셈
//   M-9 (같은 날): ②-4 보스 종이마다 · ③ 구급 주머니와 떠날 때의 어림 위험 · BOSSFRAMES=파일 이면 그 틀 자료(na_dry.js의 BOSSLOSS=로 푼 것)에서 보스 열의 체력 · 공격만 가져와 이 도구 안에서 바꿔 끼움 (게임 파일은 그대로)
//   M-10 (같은 날): BOSSATK=gboss3=86,boss2_3=128 이면 그 보스의 공격(바탕 + 능력치 몫)만 그 값이 되게 이 도구 안에서 바꿔 끼움 (체력 · 다른 보스는 그대로)
//                  NOBOSSPREP=1 이면 보스 종이의 사는 판단만 끔 — game_core.js를 읽을 때 nqLaunch의 한 줄을 바꿔 끼워, 보스 종이는 밥 · 준비물을 아무것도 사지 않고 떠남 (한 번만 나오지 않으면 멈춤 · 들고 있던 물약은 그대로)
//   M-13 (같은 날): alt_kit.js로 감싸면 자료의 kitRev에 — 싸움 안에서 쓴 주머니(used) · 그 싸움을 이긴 수(win / fights) · 같은 싸움에서 또 쓰러진 수(againFight) · 쓴 사람의 원정(trips) 가운데 끝내 쓰러진 수(tripAgain) · 쓰지 못하고 쓰러진 수(unusedDown — 함정 등) · 옛 길(all.oldUsed)
//   M-12 (같은 날): 자료(JSON)에 fights(싸움 칸을 무리의 수 · 보스가 낀 칸으로 갈라 이긴 몫 · 걸음 · 쓰러짐) · waveSize(무리의 마릿수)를 더함 · 몬스터의 공격 타이머를 바꿔 끼우려면 alt_land.js로 감쌈
//                  보스 표의 자료(JSON)에 healShare(성직자가 낀 원정의 몫) · healOk · noHealOk(낀 · 안 낀 원정의 해낸 몫) · pots(들고 간 물약)를 더함
//   걸리는 시간: 한 봇 30판 72주에 2분쯤
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; ctx.__KIT = { used: 0, again: 0, oldUsed: 0, oldAgain: 0 }; vm.createContext(ctx);   // __KIT: alt_kit.js로 감쌌을 때 싸움 안에서 쓴 주머니를 셈 (M-13)
let wrapStep = null;
let BOSSNOTE = '';
const NOPREP = ['const pv = prepOn(s) ? prepBuy(s, q, party, !!(o && o.big) || q.boss != null) : null;', 'const pv = prepOn(s) ? (q.boss != null ? { eaters: 0, dish: null, ate: new Set(), inn: [], lines: [], dishBy: null } : prepBuy(s, q, party, !!(o && o.big) || q.boss != null)) : null;'];
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'game_core.js' && process.env.NOBOSSPREP) { if (src.split(NOPREP[0]).length - 1 !== 1) throw new Error('patch miss: nqLaunch의 사는 판단'); src = src.replace(NOPREP[0], NOPREP[1]); BOSSNOTE += ' · 보스 종이는 아무것도 사지 않고 떠남'; }
  vm.runInContext(src, ctx, { filename: f });
  if (f === 'data_gen.js' && process.env.BOSSATK) { const M = ctx.GAME_DATA.frames.monsters, APC = ctx.GAME_DATA.balance.combat.atkPerCore, done = [];   // 그 보스의 공격만
    for (const kv of process.env.BOSSATK.split(',')) { const [k, v] = kv.split('='), m = M[k]; if (!m || !m.boss || !(+v > 0)) throw new Error('BOSSATK: ' + kv); m.atkBase = +v - m.st[m.core] * APC[m.core]; done.push(`${m.name} 공격 ${+v}`); }
    BOSSNOTE += ` · ${done.join(' · ')}`; }
  if (f === 'data_gen.js' && process.env.BOSSFRAMES) { const A = JSON.parse(fs.readFileSync(process.env.BOSSFRAMES, 'utf8')).monsters, M = ctx.GAME_DATA.frames.monsters; let n = 0;   // 보스 열의 체력 · 공격만 바꿔 끼움
    for (const k in M) if (/^(gboss|boss2_)/.test(k)) { if (!A[k]) throw new Error('BOSSFRAMES: 보스 ' + k + '가 없음'); M[k].hpBase = A[k].hpBase; M[k].atkBase = A[k].atkBase; n++; }
    if (n !== 10) throw new Error('BOSSFRAMES: 보스 열이 아님 (' + n + ')'); BOSSNOTE += ` · 보스 열을 바꿔 끼움(${path.basename(process.env.BOSSFRAMES)})`; }
  if (f === 'combat.js') { const make0 = ctx.GuildCombat.make; ctx.GuildCombat.make = function () { const C = make0.apply(this, arguments); if (C && C.step) { const s0 = C.step; C.step = function (st, R) { return wrapStep ? wrapStep(s0, this, st, R) : s0.call(this, st, R); }; } return C; }; } }
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA, MONS = GD.frames.monsters;
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const FR = Object.fromEntries(GD.frames.frames.map(f => [f.id, f])), CLS = ['전사', '궁수', '마법사', '성직자', '도적'], RISK = ['신중', '보통', '무모'], ST = ['힘', '민첩', '지력', '정신', '기교'];
const NB = Math.ceil(WEEKS / 12), bk = w => Math.min(NB - 1, Math.floor((w - 1) / 12)), bkName = b => `${b * 12 + 1} ~ ${Math.min(WEEKS, b * 12 + 12)}주`, SHOW = [...new Set([0, 1, 3, NB - 1].filter(b => b < NB))], ALL = [...Array(NB).keys()];
const f0 = v => v == null || !isFinite(v) ? '—' : v.toFixed(0), f1 = v => v == null || !isFinite(v) ? '—' : v.toFixed(1), f2 = v => v == null || !isFinite(v) ? '—' : v.toFixed(2), pc = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(0) + '%', pc1 = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(1) + '%';
const INAME = { meal: '밥', inn: '여관 밥', potion: '회복 물약', potion_up: '윗급 물약', mpotion: '마력 물약', kit: '구급 주머니', sharpen: '날 세우기', sharpen_up: '윗급 날 세우기', pad: '덧대기', pad_up: '윗급 덧대기', seer1: '마석점', seer2: '동전점', seer_up: '윗급 점' }, iname = k => INAME[k] || k;
const KINDS = ['M', 'W', 'T', 'C', 'move', 'other'], KN = { M: '싸움 칸', W: '일 칸', T: '함정', C: '보물상자' };
const tierOf = q => q.boss != null ? (q.boss >= 5 ? '둘째 보스' : '첫 보스') : `묶음 ${(FR[q.tid] || {}).set || 1} · Lv ${q.lv || 1}`;
const TIERS = ['묶음 1 · Lv 1', '묶음 1 · Lv 2', '묶음 1 · Lv 3', '묶음 2 · Lv 1', '묶음 2 · Lv 2', '묶음 2 · Lv 3', '첫 보스', '둘째 보스'];
const OUT = { n: N, weeks: WEEKS, seed0: SEED0, bossFrames: process.env.BOSSFRAMES || null, bossAtk: process.env.BOSSATK || null, noBossPrep: !!process.env.NOBOSSPREP, spw: GD.balance.time && GD.balance.time.tripStepsPerWeek, bots: {} };
const add = (o, k, v) => { o[k] = (o[k] || 0) + (v == null ? 1 : v); };
for (const [kind, name] of BOTS) {
  const T = {}, tOf = (t, b) => { const o = T[t] = T[t] || []; return o[b] = o[b] || { n: 0, ok: 0, steps: 0, beats: 0, lens: [], M: 0, W: 0, T: 0, C: 0, move: 0, other: 0, party: 0, pn: {}, nodes: { M: 0, W: 0, T: 0, C: 0 }, pt: 0, down: 0, prepGo: 0, prepGoOk: 0, bought: 0, why: {} }; };
  const CELL = {}, cOf = (t, k, b) => { const o = CELL[t + '|' + k] = CELL[t + '|' + k] || []; return o[b] = o[b] || { n: 0, steps: 0, min: Infinity, max: 0, amt: 0, sum: 0, sumN: 0 }; };
  const WK = Array.from({ length: NB }, () => ({ trips: 0, pt: 0, down: 0 }));
  const FRM = {}, CL = CLS.map(() => ({ pt: 0, down: 0 })), SOLO = { 1: { pt: 0, down: 0 }, 2: { pt: 0, down: 0 }, 3: { pt: 0, down: 0 } };
  const SP = { boss: { n: 0, one: 0, full: 0, full1: 0, hp0: 0, blow: 0, hits: 0 }, norm: { n: 0, one: 0, full: 0, full1: 0, hp0: 0, blow: 0, hits: 0 } };   // 쓰러진 싸움을 보스 종이 / 그 밖으로 가름
  const DN = { n: 0, hits: {}, hitSum: 0, hitN: 0, hp0: 0, hp0N: 0, hp0low: 0, hp0full: 0, by: {}, trap: 0, cellI: {}, round: 0, roundN: 0, foes: 0, max1: 0 };   // 쓰러짐 하나하나
  const RK = RISK.map(() => ({ advs: 0, pt: 0, tier: {}, risk: 0, ok: 0, down: 0, hpEnd: 0, hpN: 0, cnt: {}, cntN: 0, prepGo: 0, solo: 0, lv: 0, tierB: Array.from({ length: NB }, () => ({})) }));
  const BOSS = {}, bOf = k => BOSS[k] = BOSS[k] || { n: 0, ok: 0, first: {}, steps: 0, pt: 0, down: 0, blow: 0, hits: 0, one: 0, hp0d: 0, dn: 0, enter: 0, enterN: 0, lv: 0, it: {}, retry: 0, bossSteps: 0, bossN: 0, pots: 0, potN: 0, bought: 0, heal: [0, 0], healOk: [0, 0] };   // heal: 성직자가 낀 원정 / 안 낀 원정 (M-10)   // 보스 종이마다 (M-9 ②)
  const BAND = ['5% 아래', '5 ~ 10%', '10% 넘게'], bandOf = r => r < 0.05 ? 0 : r < 0.10 ? 1 : 2, KT = ['모든 종이', '보스가 아닌 종이', '보스 종이'].map(() => BAND.map(() => ({ trips: 0, pt: 0, kit: 0, down: 0, saved: 0, bare: 0 }))), RH = {};   // 구급 주머니와 떠날 때의 어림 위험 (M-9 ③)
  const KS = { n: 0, by: 0, saved: 0, kitSaved: 0, inj: 0, injW: 0 };
  const FT = {}, fOf = k => FT[k] = FT[k] || { n: 0, win: 0, steps: 0, pt: 0, down: 0, hurt: 0, res: {}, w1: {}, wn: {} }, WSZ = { first: {}, later: {} }, KR = { used: 0, usedBoss: 0, fights: 0, win: 0, res: {}, againFight: 0, trips: 0, tripAgain: 0, tripOk: 0, unusedDown: 0, carry: 0, carryDown: 0, hpAt: 0 };   // KR: 싸움 안에서 다시 일어남 (M-13)   // 싸움 칸마다: 무리의 수 · 보스가 낀 칸 (M-12)
  const ITEM = {}, G = []; let PICK = { prep: 0, back: 0, ok: 0, fail: 0 };
  let g = null, curW = 1, gi = 0; const track = new Map(), live = new Map(), lastDown = {};
  wrapStep = function (step0, self, st, R) {
    let F = live.get(st);
    if (F === undefined) { const x = g && g.active.find(z => z.nw && z.cs && z.cs.st === st); F = x && track.get(x) ? { x, r: track.get(x), hurt: {}, hp0: {}, foes: st.E.length, mon: st.E.length ? st.E[0].mon : null, dn: 0, hn: 0, pt: st.P.length } : null; live.set(st, F);
      if (F && F.r.boss && st.E.some(e => e.boss)) { const B = bOf(F.r.fk); for (const u of st.P) { B.enter += u.maxHp > 0 ? u.hp / u.maxHp : 0; B.enterN++; } F.bossFight = 1; }
      if (F) for (const u of st.P) { F.hp0[u.id] = u.maxHp > 0 ? u.hp / u.maxHp : 0;
        const e = st.E.find(z => !z.boss) || st.E[0], a = g.advs.find(z => z.id === (u.aid != null ? u.aid : u.id)); if (e && a) { const hit = Math.max(0, u.atk - (u.core === 2 ? 0 : e.def)), c = hit > 0 ? Math.min(4, Math.ceil(e.maxHp / hit - 1e-9)) : 4, K = RK[a.risk]; add(K.cnt, c); K.cntN++; } } }
    const had = !!st.log; if (!had) st.log = []; const n0 = st.log.length, r = step0.call(self, st, R), L = st.log.slice(n0); if (!had) st.log = null;
    if (F) for (const l of L) { if (l.t === 'hurt') { add(F.hurt, l.to); F.hn++; F.last = F.last || {}; F.last[l.to] = l.d; } else if (l.t === 'revive') { F.rev = F.rev || {}; F.rev[l.to] = (F.rev[l.to] || 0) + 1; KR.used++; if (F.r.boss) KR.usedBoss++; } else if (l.t === 'down') { F.dn++; if (F.rev && F.rev[l.to]) KR.againFight++; const u = st.P.find(p => p.id === l.to), aid = u ? (u.aid != null ? u.aid : u.id) : l.to; const foe = st.E.filter(e => e.hp > 0);
        lastDown[F.x.uid + ':' + aid] = { blow: u && u.maxHp > 0 ? ((F.last || {})[l.to] || 0) / u.maxHp : null, hits: F.hurt[l.to] || 0, hp0: F.hp0[l.to], round: st.round, mon: (foe[0] || st.E[st.E.length - 1] || {}).name, boss: foe.some(e => e.boss), foes: F.foes }; } }
    if (F && F.bossFight) { const B = bOf(F.r.fk); B.bossSteps++; if (st.done) B.bossN++; }
    if (st.done && F && F.rev) for (const id in F.rev) { KR.fights++; if (st.result === 'win') KR.win++; add(KR.res, st.result || '?'); }
    if (st.done && F) { const nw = st.waves.length, bossy = st.E.some(e => e.boss), o = fOf((nw >= 2 ? '무리 둘 이상' : '무리 하나') + (bossy ? ' · 보스가 낀 칸' : '')); o.n++; if (st.result === 'win') o.win++; add(o.res, st.result || '?'); o.steps += st.round; o.pt += F.pt; o.down += F.dn; o.hurt += F.hn; add(o.wn, nw);
      st.waves.forEach((w, i) => add(i === 0 ? WSZ.first : WSZ.later, w.length)); add(o.w1, st.waves[0] ? st.waves[0].length : 0); }
    if (st.done) live.delete(st); return r; };
  for (let i = 0; i < N; i++) { gi = i; const D = Sim.defaults(); D.growth.mileAuto = 1; g = Gm.newGame(D, SEED0 + i); track.clear(); live.clear();
    const BPW = BW, SPW = Gm.SPW ? Gm.SPW(g) : BPW; let gradeW = null;
    const onLaunch = x => { const t = tierOf(x.q), P = x.party.map(id => g.advs.find(a => a.id === id)).filter(Boolean);
      const fk0 = (FR[x.q.tid] ? FR[x.q.tid].name : x.q.tid) + (x.q.boss != null ? ` (보스 ${x.q.boss + 1} · ${(MONS[(GD.frames.bosses[x.q.boss] || {}).mon] || MONS[(GD.frames.bosses[x.q.boss] || {}).key] || {}).name || ''})` : ''), risk0 = 1 - (x.p != null ? x.p : 1), kitIds = new Set((x.prep || []).filter(l => l.item === 'kit' && l.n > 0).map(l => l.id));
      add(RH, Math.round(risk0 * 100));
      track.set(x, { fk: fk0, risk0, kitIds, t, tid: x.q.tid, lv: x.q.lv || 1, boss: x.q.boss != null, b: bk(curW), k: { M: 0, W: 0, T: 0, C: 0, move: 0, other: 0 }, cells: {}, P, down0: {} });
      const o = tOf(t, bk(curW)); if (x.prepGo) o.prepGo++; const lines = (x.prep || []).filter(l => l.n > 0); if (lines.length || (x.ate || 0) > 0) o.bought++;
      if (x.q.boss != null) { const B = bOf(fk0); if (B.first[gi] == null) B.first[gi] = curW; else B.retry++; if (lines.length || (x.ate || 0) > 0) B.bought++; for (const a of P) { B.lv += a.lv; B.pots += (a.pots || 0) + (a.pots2 || 0); B.potN++; const mine = new Set(lines.filter(l => l.id === a.id).map(l => l.item)); if ((x.ateIds || []).includes(a.id)) mine.add('meal'); for (const it of mine) add(B.it, it); } }
      for (const a of P) { const K = RK[a.risk]; K.pt++; add(K.tier, t); add(K.tierB[bk(curW)], t); K.risk += 1 - (x.p != null ? x.p : 1); K.lv += a.lv; if (x.prepGo) K.prepGo++; if (P.length === 1) K.solo++;
        const I = ITEM[t] = ITEM[t] || { pt: 0, it: {} }; I.pt++; const mine = new Set(lines.filter(l => l.id === a.id).map(l => l.item)); if ((x.ateIds || []).includes(a.id)) mine.add('meal'); if ((x.inn || []).includes(a.id)) mine.add('inn'); for (const it of mine) add(I.it, it); } };
    const hk = arr => { if (arr && !arr.__ta) { const push = arr.push; Object.defineProperty(arr, 'push', { value: function (...xs) { for (const x of xs) if (x && x.nw) onLaunch(x); return push.apply(this, xs); }, enumerable: false, configurable: true }); Object.defineProperty(arr, '__ta', { value: 1, enumerable: false }); } return arr; };
    let act = hk(g.active); Object.defineProperty(g, 'active', { configurable: true, enumerable: true, get: () => act, set: v => { act = hk(v); } });
    Gm.autoPlace(g, true);
    const finish = (x, r) => { KR.carry += r.kitIds.size; for (const id of r.kitIds) if (x.down[id]) KR.carryDown++; for (const id in (x.kitTok || {})) { const k = x.kitTok[id]; if (k.used) { KR.trips++; if (x.down[id]) KR.tripAgain++; if (x.ok) KR.tripOk++; } else if (x.down[id]) KR.unusedDown++; }
      const o = tOf(r.t, r.b), steps = KINDS.reduce((t, k) => t + r.k[k], 0); o.n++; if (x.ok) o.ok++; o.steps += steps; o.beats += g.tick - x.startT; o.lens.push(steps); for (const k of KINDS) o[k] += r.k[k]; o.party += x.party.length; add(o.pn, x.party.length); for (const c of x.q.nodes) o.nodes[c.k]++; if (x.chest) o.nodes.C++;
      if (x.prepGo && x.ok) o.prepGoOk++; if (!x.ok && x.why) add(o.why, x.why);
      if (r.boss) { const B = bOf(r.fk); B.n++; if (x.ok) B.ok++; B.steps += steps; const hc = r.P.some(a => a.core === 3) ? 0 : 1; B.heal[hc]++; if (x.ok) B.healOk[hc]++; }
      { const bd = bandOf(r.risk0); for (const j of [0, r.boss ? 2 : 1]) { const o2 = KT[j][bd]; o2.trips++; for (const a of r.P) { o2.pt++; const kit = r.kitIds.has(a.id), dn = !!x.down[a.id]; if (kit) o2.kit++; if (dn) { o2.down++; if (kit) o2.saved++; else o2.bare++; } } } }
      WK[r.b].trips++; const fk = (FR[r.tid] ? FR[r.tid].name : r.tid) + (r.boss ? ' (보스)' : '') + ' · Lv ' + r.lv, Fm = FRM[fk] = FRM[fk] || { t: r.t, n: 0, pt: 0, down: 0, ok: 0, solo: 0 }; Fm.n++; if (x.ok) Fm.ok++; if (r.P.length === 1) Fm.solo++;
      for (const a of r.P) { const dn = !!x.down[a.id]; o.pt++; WK[r.b].pt++; Fm.pt++; CL[a.core].pt++; SOLO[Math.min(3, r.P.length)].pt++; const K = RK[a.risk]; if (x.ok) K.ok++; K.hpEnd += dn ? 0 : (a.hpMax > 0 ? Math.min(1, a.hp / a.hpMax) : 0); K.hpN++;
        if (r.boss) { const B = bOf(r.fk); B.pt++; if (dn) B.down++; }
        if (dn) { o.down++; WK[r.b].down++; Fm.down++; CL[a.core].down++; SOLO[Math.min(3, r.P.length)].down++; K.down++; } }
      track.delete(x); };
    for (let w = 0; w < WEEKS; w++) { curW = w + 1; Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break;
        const before = new Map(); for (const [x] of track) before.set(x, { i: x.i, k: x.cs ? x.cs.k : null, acc: x.acc != null ? x.acc : BPW - SPW, mv: x.mv != null ? x.mv : null });
        Gm.stepBeat(g);
        for (const [x, r] of track) { const b = before.get(x) || { i: 0, k: null, acc: BPW - SPW, mv: x.mv != null ? (g.cfg.quest.moveFirst || 0) : null };   // 이 박자에 떠난 원정: 떠날 때의 이동 걸음에서 시작
          const stepped = x.acc != null ? Math.abs(x.acc - (b.acc + SPW - BPW)) < 1e-9 : true;
          if (stepped) { let k = b.k, idx = b.i;
            if (b.mv != null && x.mv != null && x.mv < b.mv) k = 'move';
            else if (!k) { if (x.cs && x.cs.k !== 'C') { k = x.cs.k; idx = x.i; } else if (x.i > b.i && x.q.nodes[x.i - 1]) { idx = x.i - 1; k = x.q.nodes[idx].k; } else if (x.cs && x.cs.k === 'C') k = 'C'; else k = 'other'; }
            r.k[k]++;
            if (k !== 'move' && k !== 'other') { const key = k === 'C' ? 'C' : idx, c = r.cells[key] = r.cells[key] || { k, steps: 0, node: k === 'C' ? null : x.q.nodes[idx], sum: null };
              c.steps++; if (c.sum == null && x.cs && x.cs.k === k && x.cs.sum != null) c.sum = x.cs.sum;
              const doneNow = k === 'C' ? (!x.cs || x.end) : (x.i > idx || x.end);
              if (doneNow && !c.closed) { c.closed = 1; const passed = k === 'C' ? (x.chest && x.chest.state === 'open') : x.i > idx; if (passed) { const o = cOf(r.t, k, r.b); o.n++; o.steps += c.steps; o.min = Math.min(o.min, c.steps); o.max = Math.max(o.max, c.steps);
                if (k === 'W' || k === 'T') { o.amt += c.node.amt; if (c.sum != null) { o.sum += c.sum; o.sumN++; } } if (k === 'C') o.amt += x.chest.amt; } } }
            for (const a of r.P) if (x.down[a.id] && !r.down0[a.id]) { r.down0[a.id] = 1; DN.n++; const d = lastDown[x.uid + ':' + a.id];
              if (k === 'T' || !d) { DN.trap++; add(DN.by, k === 'T' ? '함정' : '그 밖'); } else { add(DN.hits, Math.min(6, d.hits)); DN.hitSum += d.hits; DN.hitN++; if (d.hits === 1) DN.max1++; DN.hp0 += d.hp0; DN.hp0N++; if (d.hp0 < 0.5) DN.hp0low++; if (d.hp0 >= 0.999) DN.hp0full++; add(DN.by, d.mon + (d.boss ? ' (보스 · 우두머리가 낀 무리)' : '')); DN.round += d.round; DN.roundN++; DN.foes += d.foes;
                if (r.boss) { const B = bOf(r.fk); B.dn++; B.blow += d.blow || 0; B.hits += d.hits; B.hp0d += d.hp0; if (d.hits === 1) B.one++; }
                const S = SP[r.boss ? 'boss' : 'norm']; S.n++; S.hits += d.hits; S.hp0 += d.hp0; S.blow += d.blow || 0; if (d.hits === 1) S.one++; if (d.hp0 >= 0.999) { S.full++; if (d.hits === 1) S.full1++; } }
              add(DN.cellI, k === 'T' ? '함정' : `${idx + 1}번째 칸`); delete lastDown[x.uid + ':' + a.id]; } }
          if (x.end) finish(x, r); } }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); if (gradeW == null && g.grade >= 1) gradeW = g.week; }
    for (const a of g.advs) if (a.alive && !a.left) RK[a.risk].advs++;
    const P = (g.stats.prep || {}).pick || {}; for (const k in PICK) PICK[k] += P[k] || 0;
    { const K2 = (g.stats.prep || {}).kit || {}; KS.n += K2.n || 0; KS.by += K2.by || 0; KS.saved += K2.saved || 0; KS.kitSaved += g.stats.kitSaved || 0; KS.inj += g.stats.injuries || 0; KS.injW += g.stats.injWeeks || 0; }
    G.push({ gold: g.gold, done: g.stats.done, fail: g.stats.fail, inj: g.stats.injuries || 0, injW: g.stats.injWeeks || 0, kit: g.stats.kitSaved || 0, gradeW, dead: g.advs.filter(a => !a.alive).length }); }
  wrapStep = null;
  // ---------- 표 ----------
  const O = OUT.bots[kind] = {}; const A = k => G.reduce((t, r) => t + r[k], 0) / G.length, GW = G.filter(r => r.gradeW != null);
  O.result = { gold: A('gold'), done: A('done'), fail: A('fail'), inj: A('inj'), kit: A('kit'), dead: A('dead'), gradeW: GW.length ? GW.reduce((t, r) => t + r.gradeW, 0) / GW.length : null, gradeN: GW.length, golds: G.map(r => Math.round(r.gold)), injs: G.map(r => r.inj), fails: G.map(r => r.fail), dones: G.map(r => r.done), gradeWs: G.map(r => r.gradeW), injWs: G.map(r => r.injW) };   // 판마다의 값 (M-12: 흔들림을 셈하려고)
  console.log(`\n# ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1} · 원정의 한 주 ${OUT.spw || '—'}걸음 · 이동 ${(GD.balance.quest || {}).moveFirst || 0} · ${(GD.balance.quest || {}).moveNext || 0}걸음${BOSSNOTE}`);
  console.log(`\n판의 결과(${WEEKS}주 끝): 금고 ${f0(O.result.gold)}G · 성공 ${f1(O.result.done)} · 실패 ${f1(O.result.fail)} · 쓰러져 다침 ${f1(O.result.inj)} · 구급 주머니가 막음 ${f1(O.result.kit)} · 죽음 ${f1(O.result.dead)} · 길드가 E급이 된 주 ${f1(O.result.gradeW)}주 (${O.result.gradeN}판)`);
  const sumT = (t, bs, k) => bs.map(b => (T[t] || [])[b]).filter(Boolean).reduce((s, o) => s + (typeof k === 'function' ? k(o) : o[k]), 0);
  console.log(`\n### ① 원정 한 번의 걸음이 어디에 쓰이나 (${name} · 떠난 주의 열두 주 묶음 · 해내지 못한 원정도 넣음)\n`);
  console.log('| 계단 | 주 | 원정 (한 판) | 한 번 (걸음 · 가운데 · 마을의 박자로) | 싸움 | 일 칸 | 함정 | 보물상자 | 이동 | 그 밖 | 칸의 수: 싸움 · 일 · 함정 · 상자 | 간 사람 (평균 · 1명 · 2명 · 3명) | 해낸 몫 |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  O.tier = {};
  for (const t of TIERS) { if (!T[t]) continue; O.tier[t] = [];
    for (const [label, bs] of [...SHOW.map(b => [bkName(b), [b]]), ['모든 주', ALL]]) { const n = sumT(t, bs, 'n'); if (!n) continue; const S = k => sumT(t, bs, k);
      const lens = [].concat(...bs.map(b => (T[t][b] || { lens: [] }).lens)).sort((a, b) => a - b), pn = k => sumT(t, bs, o => o.pn[k] || 0);
      O.tier[t].push({ label, n: n / N, steps: S('steps') / n, mid: lens[Math.floor(lens.length / 2)], beats: S('beats') / n, M: S('M') / n, W: S('W') / n, T: S('T') / n, C: S('C') / n, move: S('move') / n, other: S('other') / n, party: S('party') / n, p1: pn(1) / n, p2: pn(2) / n, p3: pn(3) / n, ok: S('ok') / n, pt: S('pt') / N, down: S('down') / N, prepGo: S('prepGo') / n, prepGoOk: S('prepGo') ? S('prepGoOk') / S('prepGo') : null, bought: S('bought') / n });
      console.log(`| ${t} | ${label} | ${f1(n / N)} | ${f1(S('steps') / n)} · ${lens[Math.floor(lens.length / 2)]} · ${f1(S('beats') / n)}박자 | ${f1(S('M') / n)} | ${f1(S('W') / n)} | ${f1(S('T') / n)} | ${f1(S('C') / n)} | ${f1(S('move') / n)} | ${f1(S('other') / n)} | ${['M', 'W', 'T', 'C'].map(k => f1(S(o => o.nodes[k]) / n)).join(' · ')} | ${f1(S('party') / n)}명 · ${pc(pn(1) / n)} · ${pc(pn(2) / n)} · ${pc(pn(3) / n)} | ${pc(S('ok') / n)} |`); } }
  O.week = WK.map((o, b) => ({ b, trips: o.trips / N / 12, pt: o.pt / N, down: o.down / N }));
  console.log(`\n- 한 주의 원정 수 (끝난 원정 · 열두 주 묶음마다): ${WK.map((o, b) => `${bkName(b)} ${f1(o.trips / N / Math.min(12, WEEKS - b * 12))}번`).join(' · ')} · 모든 주 ${f1(WK.reduce((t, o) => t + o.trips, 0) / N / WEEKS)}번 (한 판 ${f1(WK.reduce((t, o) => t + o.trips, 0) / N)}번)`);
  console.log(`\n### ①-2. 칸 하나에 드는 걸음 — 다 지난 칸만 (${name} · 모든 주)\n`);
  console.log('| 계단 | 칸 | 지난 칸 (한 판) | 걸음 (평균 · 가장 짧은 · 가장 긴) | 양 (평균) | 파티의 능력치 합 (평균) |'); console.log('| --- | --- | ---: | ---: | ---: | ---: |');
  O.cell = {};
  for (const t of TIERS) for (const k of ['M', 'W', 'T', 'C']) { const Ar = CELL[t + '|' + k]; if (!Ar) continue; const L = Ar.filter(Boolean), S = q => L.reduce((s, o) => s + o[q], 0), n = S('n'); if (!n) continue;
    O.cell[t + '|' + k] = { n: n / N, steps: S('steps') / n, min: Math.min(...L.map(o => o.min)), max: Math.max(...L.map(o => o.max)), amt: k === 'M' ? null : S('amt') / n, sum: S('sumN') ? S('sum') / S('sumN') : null };
    const o = O.cell[t + '|' + k]; console.log(`| ${t} | ${KN[k]} | ${f1(o.n)} | ${f1(o.steps)} · ${o.min} · ${o.max} | ${k === 'M' ? '—' : f0(o.amt)} | ${f1(o.sum)} |`); }
  console.log(`\n### ② 쓰러짐이 어디서 나는가 (${name} · 「사람 · 원정」 = 원정에 간 사람 하나하나 · 쓰러진 몫 = 쓰러짐 ÷ 사람 · 원정)\n`);
  console.log('| 가름 | 무엇 | 사람 · 원정 (한 판) | 쓰러짐 (한 판) | 쓰러진 몫 |'); console.log('| --- | --- | ---: | ---: | ---: |');
  O.down = { tier: {}, week: [], cls: {}, solo: {}, frame: [] };
  for (const t of TIERS) { if (!T[t]) continue; const pt = sumT(t, ALL, 'pt'), dn = sumT(t, ALL, 'down'); O.down.tier[t] = { pt: pt / N, down: dn / N, rate: pt ? dn / pt : null }; console.log(`| 계단 | ${t} | ${f1(pt / N)} | ${f2(dn / N)} | ${pc1(pt ? dn / pt : null)} |`); }
  WK.forEach((o, b) => { O.down.week.push({ b, pt: o.pt / N, down: o.down / N, rate: o.pt ? o.down / o.pt : null }); console.log(`| 주 | ${bkName(b)} | ${f1(o.pt / N)} | ${f2(o.down / N)} | ${pc1(o.pt ? o.down / o.pt : null)} |`); });
  CL.forEach((o, c) => { O.down.cls[CLS[c]] = { pt: o.pt / N, down: o.down / N, rate: o.pt ? o.down / o.pt : null }; console.log(`| 직업 | ${CLS[c]} | ${f1(o.pt / N)} | ${f2(o.down / N)} | ${pc1(o.pt ? o.down / o.pt : null)} |`); });
  for (const k of [1, 2, 3]) { const o = SOLO[k]; O.down.solo[k] = { pt: o.pt / N, down: o.down / N, rate: o.pt ? o.down / o.pt : null }; console.log(`| 간 사람 수 | ${k === 1 ? '혼자' : k === 2 ? '둘' : '셋'} | ${f1(o.pt / N)} | ${f2(o.down / N)} | ${pc1(o.pt ? o.down / o.pt : null)} |`); }
  const totPt = CL.reduce((t, o) => t + o.pt, 0), totDn = CL.reduce((t, o) => t + o.down, 0); O.down.all = { pt: totPt / N, down: totDn / N, rate: totDn / totPt, events: DN.n / N };
  console.log(`| 모두 | — | ${f1(totPt / N)} | ${f2(totDn / N)} | ${pc1(totDn / totPt)} |`);
  console.log(`\n### ②-2. 틀과 Lv마다 — 쓰러짐이 많은 차례로 스무 줄 (${name})\n`);
  console.log('| 틀 · Lv | 계단 | 원정 (한 판) | 혼자 간 몫 | 해낸 몫 | 사람 · 원정 (한 판) | 쓰러짐 (한 판) | 쓰러진 몫 |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  const FL = Object.entries(FRM).sort((a, b) => b[1].down - a[1].down); O.down.frame = FL.map(([k, o]) => ({ k, t: o.t, n: o.n / N, solo: o.solo / o.n, ok: o.ok / o.n, pt: o.pt / N, down: o.down / N, rate: o.pt ? o.down / o.pt : null }));
  for (const [k, o] of FL.slice(0, 20)) console.log(`| ${k} | ${o.t} | ${f1(o.n / N)} | ${pc(o.solo / o.n)} | ${pc(o.ok / o.n)} | ${f1(o.pt / N)} | ${f2(o.down / N)} | ${pc1(o.pt ? o.down / o.pt : null)} |`);
  const restF = FL.slice(20); if (restF.length) console.log(`| 그 밖 ${restF.length}줄 | — | ${f1(restF.reduce((t, [, o]) => t + o.n, 0) / N)} | — | — | ${f1(restF.reduce((t, [, o]) => t + o.pt, 0) / N)} | ${f2(restF.reduce((t, [, o]) => t + o.down, 0) / N)} | ${pc1(restF.reduce((t, [, o]) => t + o.down, 0) / Math.max(1, restF.reduce((t, [, o]) => t + o.pt, 0)))} |`);
  console.log(`\n### ②-3. 쓰러진 그 싸움 (${name} · 쓰러짐 ${DN.n}번 = 한 판 ${f1(DN.n / N)}번 · 그 가운데 싸움 ${DN.hitN}번 · 함정과 그 밖 ${DN.trap}번)\n`);
  console.log('| 본 것 | 값 |'); console.log('| --- | --- |');
  O.fall = { n: DN.n / N, fight: DN.hitN / N, trap: DN.trap / N, hits: DN.hits, hitAvg: DN.hitN ? DN.hitSum / DN.hitN : null, hp0: DN.hp0N ? DN.hp0 / DN.hp0N : null, hp0low: DN.hp0N ? DN.hp0low / DN.hp0N : null, hp0full: DN.hp0N ? DN.hp0full / DN.hp0N : null, round: DN.roundN ? DN.round / DN.roundN : null, foes: DN.hitN ? DN.foes / DN.hitN : null, by: DN.by, cellI: DN.cellI };
  console.log(`| 그 싸움에서 맞은 대 수 (쓰러뜨린 대까지) | 평균 ${f2(O.fall.hitAvg)}대 — ${[1, 2, 3, 4, 5, 6].map(h => `${h}${h === 6 ? '대 넘게' : '대'} ${pc((DN.hits[h] || 0) / Math.max(1, DN.hitN))}`).join(' · ')} |`);
  console.log(`| 그 싸움에 들어설 때의 체력 | 평균 ${pc(O.fall.hp0)} — 가득 찬 채 ${pc(O.fall.hp0full)} · 절반 아래 ${pc(O.fall.hp0low)} |`);
  O.fall.split = {}; for (const [k, lab] of [['norm', '보스가 아닌 종이'], ['boss', '보스 종이']]) { const S = SP[k]; if (!S.n) continue; O.fall.split[k] = { n: S.n / N, hits: S.hits / S.n, one: S.one / S.n, hp0: S.hp0 / S.n, full: S.full / S.n, full1: S.full1 / S.n, blow: S.blow / S.n };
    console.log(`| ${lab}에서 (한 판 ${f1(S.n / N)}번) | 맞은 대 평균 ${f2(S.hits / S.n)}대 · 한 대에 쓰러짐 ${pc(S.one / S.n)} · 들어설 때의 체력 ${pc(S.hp0 / S.n)} · 가득 찬 채 들어섬 ${pc(S.full / S.n)} (그 가운데 한 대에 쓰러짐 ${pc(S.full ? S.full1 / S.full : null)}) · 쓰러뜨린 한 대 = 최대 체력의 ${pc(S.blow / S.n)} |`); }
  console.log(`| 쓰러진 때 | 그 싸움의 ${f1(O.fall.round)}걸음째 (평균) · 적은 평균 ${f1(O.fall.foes)}마리 |`);
  console.log(`| 몇 번째 칸에서 | ${Object.entries(DN.cellI).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pc(n / DN.n)}`).join(' · ')} |`);
  console.log(`| 누구에게 (앞에 서 있던 적) | ${Object.entries(DN.by).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ${pc(n / DN.n)}`).join(' · ')} |`);
  console.log(`\n### ②-4. 보스 종이마다 (${name} · 셋이 감 · 「들어설 때」 = 보스가 낀 싸움의 첫 걸음에 선 사람들의 체력)\n`);
  console.log('| 보스 종이 | 원정 (한 판) · 다시 간 것 | 처음 떠난 주 (평균) | 간 사람의 평균 레벨 | 해낸 몫 | 한 번의 걸음 · 보스가 낀 싸움의 걸음 | 보스가 낀 싸움에 들어설 때의 체력 | 간 사람의 쓰러진 몫 | 쓰러뜨린 한 대 ÷ 최대 체력 | 쓰러진 사람: 그 싸움에서 맞은 대 · 한 대에 쓰러짐 · 들어설 때의 체력 | 들고 간 물약 (사람마다) · 사서 간 것 (사람 · 원정의 몫) |'); console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
  O.boss = {}; const BT = { n: 0, ok: 0, pt: 0, down: 0, blow: 0, dn: 0, enter: 0, enterN: 0 };
  const bkeys = Object.keys(BOSS).sort((a, b2) => (+(/보스 (\d+)/.exec(a) || [0, 99])[1]) - (+(/보스 (\d+)/.exec(b2) || [0, 99])[1]));
  for (const k of bkeys) { const B = BOSS[k]; if (!B.n) continue; const fw = Object.values(B.first);
    O.boss[k] = { n: B.n / N, retry: B.retry / N, first: fw.reduce((a, b2) => a + b2, 0) / fw.length, lv: B.lv / Math.max(1, B.pt), ok: B.ok / B.n, steps: B.steps / B.n, bossSteps: B.bossN ? B.bossSteps / B.bossN : null, enter: B.enterN ? B.enter / B.enterN : null, pt: B.pt / N, down: B.pt ? B.down / B.pt : null, blow: B.dn ? B.blow / B.dn : null, hits: B.dn ? B.hits / B.dn : null, one: B.dn ? B.one / B.dn : null, hp0d: B.dn ? B.hp0d / B.dn : null, healN: B.heal[0] / N, healShare: B.n ? B.heal[0] / B.n : null, healOk: B.heal[0] ? B.healOk[0] / B.heal[0] : null, noHealOk: B.heal[1] ? B.healOk[1] / B.heal[1] : null, pots: B.potN ? B.pots / B.potN : null, bought: (B.n + 0) ? B.bought / Math.max(1, Object.keys(B.first).length + B.retry) : null, items: Object.fromEntries(Object.entries(B.it).map(([i, v]) => [i, v / Math.max(1, B.pt)])) };
    for (const q of ['n', 'ok', 'pt', 'down', 'blow', 'dn', 'enter', 'enterN', 'pots', 'potN', 'retry']) BT[q] = (BT[q] || 0) + B[q];
    const o = O.boss[k]; console.log(`| ${k} | ${f1(o.n)} · ${f1(o.retry)} | ${f1(o.first)}주 | ${f1(o.lv)} | ${pc(o.ok)} | ${f1(o.steps)} · ${f1(o.bossSteps)} | ${pc(o.enter)} | ${pc1(o.down)} | ${pc(o.blow)} | ${B.dn ? `${f2(o.hits)}대 · ${pc(o.one)} · ${pc(o.hp0d)}` : '—'} | 물약 ${f1(o.pots)}병 · ${Object.entries(B.it).sort((a, b2) => b2[1] - a[1]).slice(0, 6).map(([i, v]) => `${iname(i)} ${pc(v / Math.max(1, B.pt))}`).join(' · ') || '—'} |`); }
  O.fights = Object.fromEntries(Object.entries(FT).map(([k, o]) => [k, { n: o.n / N, win: o.win / o.n, steps: o.steps / o.n, downPer: o.down / o.pt, downN: o.down / N, hurt: o.hurt / o.pt, res: o.res, w1: o.w1, wn: o.wn }])); O.waveSize = { first: Object.fromEntries(Object.entries(WSZ.first).map(([k, v]) => [k, v / N])), later: Object.fromEntries(Object.entries(WSZ.later).map(([k, v]) => [k, v / N])) };
  O.bossAll = { n: BT.n / N, ok: BT.n ? BT.ok / BT.n : null, pt: BT.pt / N, down: BT.pt ? BT.down / BT.pt : null, downN: BT.down / N, blow: BT.dn ? BT.blow / BT.dn : null, enter: BT.enterN ? BT.enter / BT.enterN : null, pots: BT.potN ? BT.pots / BT.potN : null, retry: BT.retry / N };
  console.log(`| 보스 종이 모두 | ${f1(O.bossAll.n)} | — | — | ${pc(O.bossAll.ok)} | — | ${pc(O.bossAll.enter)} | ${pc1(O.bossAll.down)} (한 판 ${f1(O.bossAll.downN)}번) | ${pc(O.bossAll.blow)} | — | — |`);
  console.log(`\n### ③-K. 구급 주머니와 떠날 때의 어림 위험 (${name} · 「어림 위험」 = 떠나는 순간 게임이 그 원정에 적어 둔 쓰러질 위험(1 − x.p) · 「주머니를 든 몫」 = 그 원정에서 구급 주머니를 산(받은) 사람 ÷ 사람 · 원정)\n`);
  console.log(`- 게임이 센 값(한 판 · 새 의뢰서의 준비물): 구급 주머니를 스스로 산 수 ${f1(KS.n / N)} · 다른 사람이 사 준 수 ${f1(KS.by / N)} · 주머니가 막은 부상 ${f1(KS.saved / N)} (옛 길까지 ${f1(KS.kitSaved / N)}) · 쓰러져 다침 ${f1(KS.inj / N)} · 부상으로 쉰 주의 합 ${f1(KS.injW / N)}주\n`);
  console.log('| 종이 | 떠날 때의 어림 위험 | 원정 (한 판 · 몫) | 사람 · 원정 (한 판) | 주머니를 든 몫 | 쓰러진 몫 | 쓰러짐 (한 판): 주머니가 막음 · 주머니 없이 |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  O.kitRev = Object.assign(Object.fromEntries(Object.entries(KR).filter(([k]) => k !== 'res').map(([k, v]) => [k, v / N])), { res: KR.res, all: Object.fromEntries(Object.entries(ctx.__KIT).map(([k, v]) => [k, v / N])) }); for (const k in ctx.__KIT) ctx.__KIT[k] = 0;
  O.kit = { stats: Object.fromEntries(Object.entries(KS).map(([k, v]) => [k, v / N])), band: {}, riskHist: RH };
  ['모든 종이', '보스가 아닌 종이', '보스 종이'].forEach((lab, j) => { const tot = KT[j].reduce((s, o) => s + o.trips, 0); O.kit.band[lab] = [];
    KT[j].forEach((o, bd) => { O.kit.band[lab].push({ band: BAND[bd], trips: o.trips / N, share: tot ? o.trips / tot : null, pt: o.pt / N, kit: o.pt ? o.kit / o.pt : null, down: o.pt ? o.down / o.pt : null, saved: o.saved / N, bare: o.bare / N });
      console.log(`| ${lab} | ${BAND[bd]} | ${f1(o.trips / N)} · ${pc1(tot ? o.trips / tot : null)} | ${f1(o.pt / N)} | ${pc(o.pt ? o.kit / o.pt : null)} | ${pc1(o.pt ? o.down / o.pt : null)} | ${f2(o.saved / N)} · ${f2(o.bare / N)} |`); });
    const S = k => KT[j].reduce((s, o) => s + o[k], 0); console.log(`| ${lab} | 모두 | ${f1(tot / N)} · 100% | ${f1(S('pt') / N)} | ${pc(S('kit') / Math.max(1, S('pt')))} | ${pc1(S('down') / Math.max(1, S('pt')))} | ${f2(S('saved') / N)} · ${f2(S('bare') / N)} |`); });
  { const tot = Object.values(RH).reduce((a, b2) => a + b2, 0), top = Object.entries(RH).sort((a, b2) => b2[1] - a[1]).slice(0, 8).map(([k, v]) => `${k}% ${pc(v / tot)}`).join(' · '); console.log(`\n- 어림 위험의 값이 몰린 곳 (원정의 몫 · 많은 차례): ${top}`); }
  console.log(`\n### ④ 성격마다 고른 계단과 그 결과 (${name} · 원정에 간 사람 하나하나를 그 사람의 성격으로 가름)\n`);
  console.log('| 성격 | 길드의 사람 (72주 끝 · 한 판) | 사람 · 원정 (한 판) | 고른 계단: ' + TIERS.join(' / ') + ' | 평균 레벨 | 혼자 간 몫 | 떠날 때의 어림 위험 (평균) | 기본 한 대로 몇 번: 한 번 · 두 번 · 세 번 · 네 번 넘게 | 해낸 몫 | 쓰러진 몫 | 돌아올 때의 체력 (평균) | 준비해서 떠난 몫 |'); console.log('| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  O.risk = {};
  RK.forEach((K, r) => { if (!K.pt) return; O.risk[RISK[r]] = { advs: K.advs / N, pt: K.pt / N, tier: Object.fromEntries(TIERS.map(t => [t, (K.tier[t] || 0) / K.pt])), tierB: K.tierB.map(o => Object.fromEntries(TIERS.map(t => [t, o[t] || 0]))), lv: K.lv / K.pt, solo: K.solo / K.pt, risk: K.risk / K.pt, cnt: Object.fromEntries([1, 2, 3, 4].map(c => [c, (K.cnt[c] || 0) / Math.max(1, K.cntN)])), ok: K.hpN ? K.ok / K.hpN : null, down: K.hpN ? K.down / K.hpN : null, hpEnd: K.hpN ? K.hpEnd / K.hpN : null, prepGo: K.prepGo / K.pt };
    const o = O.risk[RISK[r]]; console.log(`| ${RISK[r]} | ${f1(o.advs)}명 | ${f1(o.pt)} | ${TIERS.map(t => pc(o.tier[t])).join(' / ')} | ${f1(o.lv)} | ${pc(o.solo)} | ${pc1(o.risk)} | ${[1, 2, 3, 4].map(c => pc(o.cnt[c])).join(' · ')} | ${pc(o.ok)} | ${pc1(o.down)} | ${pc(o.hpEnd)} | ${pc1(o.prepGo)} |`); });
  console.log(`\n### ④-2. 성격마다 고른 계단 — 주의 묶음마다 (${name} · 사람 · 원정의 몫 · 계단은 묶음 1의 Lv 1 · 2 · 3 / 묶음 2의 Lv 1 · 2 · 3 / 보스)\n`);
  console.log('| 주 | ' + RISK.join(' | ') + ' |'); console.log('| --- | ' + RISK.map(() => '---').join(' | ') + ' |');
  for (let b = 0; b < NB; b++) console.log(`| ${bkName(b)} | ` + RK.map(K => { const o = K.tierB[b], n = Object.values(o).reduce((t, v) => t + v, 0); if (!n) return '—'; const p = t => Math.round((o[t] || 0) / n * 100); return `${p(TIERS[0])} · ${p(TIERS[1])} · ${p(TIERS[2])} / ${p(TIERS[3])} · ${p(TIERS[4])} · ${p(TIERS[5])} / ${p(TIERS[6]) + p(TIERS[7])}`; }).join(' | ') + ' |');
  console.log(`\n### ⑤ 준비해서 떠난 몫 (${name} · 「준비해서 떠남」 = 맨몸으로는 그 사람의 기준에 못 미쳐 준비물을 사서 간 종이(x.prepGo) · 「무엇이든 삼」 = 밥이나 준비물을 하나라도 산 원정)\n`);
  console.log('| 계단 | 원정 (한 판) | 준비해서 떠난 몫 | 그 가운데 해낸 몫 | 무엇이든 산 원정 | 사람마다 산 것 (사람 · 원정의 몫) |'); console.log('| --- | ---: | ---: | ---: | ---: | --- |');
  O.prep = { tier: {}, pick: Object.fromEntries(Object.entries(PICK).map(([k, v]) => [k, v / N])) };
  let aN = 0, aG = 0, aGo = 0, aB = 0; const aIt = {}; let aPt = 0;
  for (const t of TIERS) { if (!T[t]) continue; const n = sumT(t, ALL, 'n'), go = sumT(t, ALL, 'prepGo'), gok = sumT(t, ALL, 'prepGoOk'), bt = sumT(t, ALL, 'bought'), I = ITEM[t] || { pt: 0, it: {} };
    aN += n; aG += go; aGo += gok; aB += bt; aPt += I.pt; for (const k in I.it) add(aIt, k, I.it[k]);
    O.prep.tier[t] = { n: n / N, prepGo: go / n, prepGoOk: go ? gok / go : null, bought: bt / n, items: Object.fromEntries(Object.entries(I.it).map(([k, v]) => [k, v / I.pt])) };
    console.log(`| ${t} | ${f1(n / N)} | ${pc1(go / n)} | ${go ? pc(gok / go) : '—'} | ${pc(bt / n)} | ${Object.entries(I.it).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${iname(k)} ${pc(v / I.pt)}`).join(' · ') || '—'} |`); }
  console.log(`| 모두 | ${f1(aN / N)} | ${pc1(aG / aN)} | ${aG ? pc(aGo / aG) : '—'} | ${pc(aB / aN)} | ${Object.entries(aIt).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${iname(k)} ${pc(v / aPt)}`).join(' · ')} |`);
  O.prep.all = { n: aN / N, prepGo: aG / aN, prepGoOk: aG ? aGo / aG : null, bought: aB / aN, items: Object.fromEntries(Object.entries(aIt).map(([k, v]) => [k, v / aPt])) };
  console.log(`\n- 게임이 센 값(한 판): 준비해서 가기로 한 종이 ${f1(PICK.prep / N)} · 떠나기 직전에 못 가서 돌려보낸 종이 ${f1(PICK.back / N)} · 준비해서 가서 해냄 ${f1(PICK.ok / N)} · 못 해냄 ${f1(PICK.fail / N)}`);
}
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT));
