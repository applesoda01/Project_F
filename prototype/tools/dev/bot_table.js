// 7번 봇 셋의 표 (2026-11-30 넘김 글 31절 지시 2 · 3 · 32절 지시 10-4 · 35절 · 명세 ⑤-A · ⑤-D)
//   node prototype/tools/dev/bot_table.js [판 수=100] [주=72] [첫 씨앗=7000]   (DUMP=1 이면 판마다 한 줄 JSON · 견줌 스위치: BOSSRES · BOSSX · MAINX — 재료 13 ~ 16장)
//   새 눈금(36절~) · 43절 재기 묶음(장비 · 리퀘스트 · 보물상자 · 숫돌 · 애착 · 금고)을 함께 잼
//   44절 애착 시험: ATT=ga (attachSuccess 1) · ATT=na (두 장마다 +1) — 도구 안에서만 바꿈 (예: ATT=ga node … bot_table.js 100 72)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
{ const BX = +(process.env.BOSSX || 1), MX = +(process.env.MAINX || 1), mk = ctx.GuildCombat.make;   // 12-02 재료 15장 견줌(도구 안에서만): 보스 몬스터(첫 · 둘째) · 끝 보스의 적의 체력 · 공격을 BOSSX · MAINX배로 — 게임 파일은 그대로
  if (BX !== 1 || MX !== 1) ctx.GuildCombat.make = function () { const o = mk.apply(this, arguments); if (!o) return o; const mu = o.monUnit, fi = o.fight;
    o.monUnit = (m, k) => { const u = mu(m, k); if (u.boss && BX !== 1) { u.hp *= BX; u.atk *= BX; } return u; };
    o.fight = function (U, foes, ...r) { if (MX !== 1 && /mainWaveFight/.test(new Error().stack)) for (const e of foes) if (!e.__mx) { e.hp *= MX; e.atk *= MX; if (e.maxHp) e.maxHp *= MX; e.__mx = 1; } return fi.call(this, U, foes, ...r); };
    return o; }; }
for (const f of ['sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, GD = ctx.GAME_DATA;
const N = +(process.argv[2] || 100), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70, YW = 48;
const BOTS = [['idle', '가만히'], ['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));   // 59절: ONLY=manage (도구 안에서만)
// ---------- 43절 재기 묶음 (재기만 — 게임의 규칙 · 값 · 봇이 하는 일은 그대로) ----------
//   금고 · 소재 · 애착에 「쓰는 순간」을 엿보는 고리를 이 도구 안에서만 붙임. 게임 파일은 고치지 않음 · 난수를 쓰지 않음.
const WHET = 'mat_x001';   // 수선 숫돌
const SRC = fs.readFileSync(path.join(JS, 'game_core.js'), 'utf8').split('\n'), FN_AT = []; { let cur = '?'; SRC.forEach((l, i) => { const m = l.match(/^\s*function (\w+)/); if (m) cur = m[1]; FN_AT[i + 1] = cur; }); }   // 이름 없는 함수(화살표)는 감싼 함수의 이름으로
const whereOf = () => { const st = new Error().stack.split('\n'); for (const l of st) { const m = l.match(/at (?:Object\.)?([\w$.]+)? ?\(?game_core\.js:(\d+)/); if (m) { const ln = +m[2], nm = m[1] && !/\./.test(m[1]) ? m[1] : FN_AT[ln] || '?'; return nm + '@' + ln; } } return '?'; };
function hookPop(g, M) {   // 47절: 인구가 오른 곳의 갈래 — 달 끝(townMonthly)에 오른 만큼을 저절로 · 의뢰 · 정착 · 리퀘스트 · 그 밖으로 가름 (집이 모자라 잘린 몫은 따로)
  const wrap = m => new Proxy(m, { set(o, k, v) { if (k === 'popAdd') { const d = v - (o.popAdd || 0), f = whereOf().split('@')[0]; M.pmon[f] = (M.pmon[f] || 0) + d; } o[k] = v; return true; } });
  let mon = wrap(g.month); M.pmon = {};
  Object.defineProperty(g, 'month', { configurable: true, enumerable: true, get: () => mon, set: m => { mon = wrap(m); M.pmon = {}; } });
  let pop = g.pop;
  Object.defineProperty(g, 'pop', { configurable: true, enumerable: true, get: () => pop, set: v => {
    const d = v - pop, f = whereOf().split('@')[0];
    if (f === 'townMonthly') { const T = g.cfg.town, res = g.advs.filter(a => a.alive && a.attach >= T.residentAttach).length, P = M.pmon;
      const parts = { '달마다 저절로': Array.isArray(T.baseAdd) ? (T.baseAdd[g.grade] != null ? T.baseAdd[g.grade] : T.baseAdd[T.baseAdd.length - 1]) : T.baseAdd, '의뢰를 해냄': (P.nqEnd || 0) + (P.returns || 0), '정착 모험가': res * T.perResident, '리퀘스트의 보상': (P.reqComplete || 0) + (P.monthly || 0) };
      parts['그 밖'] = Object.entries(P).filter(([k]) => !['nqEnd', 'returns', 'reqComplete', 'monthly'].includes(k)).reduce((s, [, x]) => s + x, 0);
      const want = Object.values(parts).reduce((a, b) => a + b, 0); for (const k in parts) M.popSrc[k] = (M.popSrc[k] || 0) + parts[k];
      if (want > d) M.popSrc['집이 모자라 잘림'] = (M.popSrc['집이 모자라 잘림'] || 0) - (want - d);
      M.resNow = res; if (res > 0 && M.resW == null) M.resW = g.week; }
    else if (d) M.popSrc['그 밖 (' + f + ')'] = (M.popSrc['그 밖 (' + f + ')'] || 0) + d;
    pop = v; } });
}
function hookGame(g, M) {
  let gold = g.gold; Object.defineProperty(g, 'gold', { configurable: true, enumerable: true, get: () => gold, set: v => { const d = v - gold; if (d) { const f = whereOf(), B = d > 0 ? M.gIn : M.gOut; (B[f] = B[f] || Array(M.earn.length).fill(0))[M.b] += Math.abs(d); } if (d > 0) M.earn[M.b] += d; else if (d < 0) M.spend[M.b] -= d; gold = v; } });   // 45절: 갈래 = 바꾼 함수
  const mats = g.mats; g.mats = new Proxy(mats, { set(o, k, v) { const d = v - (o[k] || 0); if (d > 0) { M.mIn = M.mIn || {}; M.mIn[k] = (M.mIn[k] || 0) + d; }   /* 12-02 재료 16장: 들어온 몫 */ if (k === WHET && d > 0) { const w = whereOf().split('@')[0]; M.whet[w] = (M.whet[w] || 0) + d; M.whetW.push([M.w, d]); } o[k] = v; return true; } });
}
// 44절 애착 시험 (도구 안에서만): ATT=ga → adv.attachSuccess 1 · ATT=na → attachSuccess 0 + 의뢰서 두 장을 해낼 때마다 +1 (사람마다 센 짝수 번째)
//   46절 뒤로는 게임이 「두 장마다 +1」(doneAttach)이라 이 시험은 옛 규칙(해낼 때마다 더하던 줄)이 있을 때만 뜻이 있음 — 지금 판에서는 ATT 없이 돌림
const ATT = process.env.ATT || '', SUCC_LINES = new Set(fs.readFileSync(path.join(JS, 'game_core.js'), 'utf8').split('\n').map((l, i) => /a\.attach = Math\.min\(100, a\.attach \+ A\.attachSuccess/.test(l) ? i + 1 : 0).filter(Boolean));
const ATT_T = [20, 40, 60];
function hookAdv(a, M) {
  if (a.__h) return; a.__h = 1; let v = a.attach || 0; const r = M.adv[a.id] = { joined: a.joined || 0, buys: [], maxAtt: v, succ: 0, reach: {}, inB: {}, outB: {}, inF: {}, outF: {} };
  const mark = () => { for (const T of ATT_T) if (r.reach[T] == null && v >= T) r.reach[T] = (M.g ? M.g.week : 0) - r.joined; };
  mark();
  let wv = a.wallet || 0; Object.defineProperty(a, 'wallet', { configurable: true, enumerable: true, get: () => wv, set: x => { const d = x - wv; if (d) { const f = whereOf(), full = r.buys.length >= 3, B = d > 0 ? (full ? r.inF : r.inB) : (full ? r.outF : r.outB); B[f] = (B[f] || 0) + Math.abs(d); } wv = x; } });   // 45절: 모험가 한 사람의 살림 (세 칸을 다 산 뒤는 따로)
  let pv0 = a.pots || 0; Object.defineProperty(a, 'pots', { configurable: true, enumerable: true, get: () => pv0, set: x => { const d = x - pv0; if (d > 0 && M.L && ['nqLaunch', 'prepBuy', 'prepRun'].includes(whereOf().split('@')[0])) M.L.potBuy += d; pv0 = x; } });   // 55절: 떠날 때 산 물약
  Object.defineProperty(a, 'attach', { configurable: true, enumerable: true, get: () => v, set: x => {
    const where = whereOf(), ln = +where.split('@')[1];
    if (SUCC_LINES.has(ln) && ATT) { r.succ++; M.succN++; M.succWant += M.succAdd; if (ATT === 'na' && r.succ % 2 === 0) x = Math.min(100, x + 1); }
    const d = x - v; if (d > 0) { const w = where.split('@')[0]; M.att[w] = (M.att[w] || 0) + d; } v = x; if (v > r.maxAtt) r.maxAtt = v; mark(); } });
}
// 12-02 재료 13 · 16장 (DUMP=1일 때만 · 읽기만): 보스의 상태를 박자마다 · 못 보낸 까닭을 주마다 · 둘째 묶음 소재가 들어온 수의 문턱
const BP_ST = ['open', 'wait', 'prep', 'away'], AG2 = { smith: ['mat_x025', 'mat_x031'], greta: ['mat_x023', 'mat_x030'], mira: ['mat_x027'], hans: ['mat_x026', 'mat_x029'], marta: ['mat_x024', 'mat_x028', 'mat_x032'] };
const resvOf = (g, a) => !!a.train || ((g.req && g.req.open) || []).some(r => r.state === 'queued' && r.party.includes(a.id)) || !!(g.dg && g.dg.plan && g.dg.plan.party.includes(a.id)) || Object.values(g.boss || {}).some(X => (X.state === 'wait' || X.state === 'prep') && (X.plan || []).includes(a.id));   // 게임의 reqReserved와 같은 뜻 (도구 안 사본)
function bossBeat(g, M) { const P = M.bp = M.bp || {};
  for (const k in g.boss || {}) { const B = g.boss[k], r = P[k] = P[k] || { prev: null, t: { open: 0, wait: 0, prep: 0, away: 0 }, sends: 0, fails: 0, why: { few: 0, hp: 0, ok: 0 } };
    if (BP_ST.includes(B.state)) r.t[B.state]++; if (r.prev === 'open' && B.state !== 'open') r.sends++; if (r.prev === 'away' && B.state === 'open') r.fails++; r.prev = B.state; } }
function bossWhy(g, M) { const P = M.bp = M.bp || {};
  for (const k in g.boss || {}) { const B = g.boss[k], r = P[k]; if (B.state !== 'open' || !r) continue;
    const C = g.advs.filter(a => a.alive && a.state === 'town' && ['idle', 'rest', 'wait'].includes(a.sub || 'idle') && !resvOf(g, a)).sort((x, y) => y.lv - x.lv || (y.hp / (y.hpMax || 1)) - (x.hp / (x.hpMax || 1))).slice(0, 3);
    if (C.length < 3) r.why.few++; else if (!C.every(a => a.hp >= (a.hpMax || 0) * 0.9)) r.why.hp++; else r.why.ok++; } }
function matTh(g, M) { M.mth = M.mth || {}; const I = M.mIn || {}; for (const p in AG2) { const n = AG2[p].reduce((t, id) => t + (I[id] || 0), 0), H = M.mth[p] = M.mth[p] || {}; for (const T of [12, 24, 36, 48]) if (H[T] == null && n >= T) H[T] = g.week; } }
function run(seed, kind) {
  const D = Sim.defaults(); if (process.env.BASEF) { const F = +process.env.BASEF; D.town.baseAdd = process.env.BASEFLAT ? D.town.perSuccess.map(() => F) : D.town.perSuccess.map(x => x * F); }   // 51절 시험: F급의 값 · BASEFLAT = E급 이상도 F급의 값 그대로 (도구 안에서만)
  if (process.env.PREP0) D.prep.on = 0;
  if (process.env.PRIZE0) D.run = Object.assign({}, D.run, { prize0: 1 });   // 62절 확-3 견줌: 레어 장비 · 비전서 · 별의 조각을 쓰지 않는 판 (도구 안에서만)
  D.growth.mileAuto = 1; if (process.env.TRAIN0) D.train.on = 0; if (process.env.TRIAL0) D.trial.on = 0; if (process.env.TRIALR) D.trial.r = +process.env.TRIALR;   // 61절 봇-D: 고비는 주력에 저절로 · 견줌: 수행 · 시험을 끈 판 (도구 안에서만)
  if (process.env.LVA) D.growth.lvA = +process.env.LVA;   // 64절 걸-B: 레벨에 드는 경험치를 바꿔 봄 (도구 안에서만)
  if (process.env.SET2) D.quest.set2Amt = +process.env.SET2;   // 59절 확인: 둘째 묶음의 양 0.8 · 1 · 1.25 (도구 안에서만)
  const LVUP = !!process.env.LVUP;   // 57절 확-2 견줌: 레벨이 오를 때마다 그 시설의 값을 1G 올림 (도구 안에서만)   // 55절 견줌: 옛 규칙(주사위의 밥 · 물약 1 ~ 3병)
  if (process.env.ENH0) D.gear.enhMax = 0; if (process.env.CHEST0) D.quest.chestRate = 0;   // 48절 견줌: 강화를 끈 판 · 상자를 끈 판 (도구 안에서만)
  if (process.env.RES) D.town.residentAttach = +process.env.RES;   // 47절 시험: RES=40 · RES=50 (도구 안에서만) · 60절: RES=65 = 정착의 문턱을 예전 값으로
  { const A6 = D.attach = D.attach || {}; if (process.env.XP0) A6.newXp = 0; if (process.env.REG0) A6.regularOff = 0; if (process.env.WISH0) A6.wish = 0; if (process.env.ESC0) A6.escort = 0; if (process.env.HAB0) A6.habit = 0; if (process.env.SETTLE0) A6.settle = 0;   // 60절: 새 규칙을 하나씩 끄는 스위치 (도구 안에서만)
    if (process.env.A60OFF) { Object.assign(A6, { newXp: 0, regularOff: 0, wish: 0, escort: 0, habit: 0, settle: 0 }); D.town.residentAttach = 65; } }   // 60절을 모두 끈 판 (견줌)
  if (ATT === 'ga') D.adv.attachSuccess = 1; else if (ATT === 'na') D.adv.attachSuccess = 0;
  const g = Gm.newGame(D, seed);
  const M = { b: 0, w: 0, earn: Array(Math.ceil(WEEKS / 12)).fill(0), spend: Array(Math.ceil(WEEKS / 12)).fill(0), goldAt: [], whet: {}, whetW: [], att: {}, adv: {}, att36: null, att72: null, g: null, gIn: {}, gOut: {}, popSrc: {}, resW: null, resNow: 0, popWk: Array(Math.ceil(WEEKS / 12)).fill(0), succN: 0, succWant: 0, succAdd: D.adv.attachSuccess, attAt: {}, plantW: null, papers: Array(Math.ceil(WEEKS / 12)).fill(0), advPapers: Array(Math.ceil(WEEKS / 12)).fill(0), aliveW: Array(Math.ceil(WEEKS / 12)).fill(0), buyByG: {}, gradeW: null, reqW5: null, reqN: 0, mainN: 0 };
  M.l64 = { two: g.advs.slice(0, 2).map(a => a.id), trips: 0, at: {}, set2W: null, set2Lv: null, came: [] };   // 64절 잼-1 · 잼-3 · 잼-6 · 걸-A
  M.g = g; hookPop(g, M); hookGame(g, M); g.advs.forEach(a => hookAdv(a, M));
  { M.L = { trips: 0, guild: 0, inn: 0, carry: 0, boss: 0, innG: Array(Math.ceil(WEEKS / 12)).fill(0), potBuy: 0 };   // 55절: 새 의뢰서가 떠나는 순간을 읽기만 (s.active.push)
    const S2 = new Set(((GD.frames || {}).frames || []).filter(f => f.set === 2).map(f => f.id));   // 59절
    const onL2 = x => { const s2 = x.q && (S2.has(x.q.tid) && x.q.boss == null); const Z = M.z = M.z || { go: 0, prep: 0, b2go: 0, items: [{}, {}] };
      if (s2) { Z.go++; if (x.prepGo) Z.prep++; (Z.xs = Z.xs || []).push(x); } if (x.q && x.q.boss != null && x.q.boss >= 5) Z.b2go++;
      const ph = g.set2 && Object.keys(g.set2).length ? 1 : 0; for (const l of x.prep || []) if (l.gn) Z.items[ph][l.item] = (Z.items[ph][l.item] || 0) + l.gn; };
    const ST6 = (((GD.balance || {}).attach || {}).step) || [20, 40, 60, 80, 100], stepOf = a => { let k = 0; while (k < ST6.length && (a.attach || 0) >= ST6[k]) k++; return k; };
    const onL6 = x => { const Z = M.a6 = M.a6 || { dep: [{ trips: 0, items: 0 }, { trips: 0, items: 0 }], hab: { devoted: { trips: 0, kit: 0 }, coward: { trips: 0, sharpen: 0, pad: 0 } } };   // 60절 확-3 · 확-6
      for (const id of x.party) { const a = g.advs.find(b => b.id === id); if (!a) continue; const L = (x.prep || []).filter(l => l.id === id && l.n > 0), D = Z.dep[stepOf(a) >= 2 ? 1 : 0]; D.trips++; D.items += L.reduce((t, l) => t + l.n, 0);
        const H = Z.hab[a.quirk]; if (H) { H.trips++; for (const l of L) if (H[l.item] != null) H[l.item] += l.n; } } };
    const onL = x => { onL2(x); onL6(x); if (M.w < 72 && x.q && x.q.boss == null) M.l64.trips += x.party.filter(id => M.l64.two.includes(id)).length; const L = M.L, P = x.party.map(id => g.advs.find(a => a.id === id)).filter(Boolean); L.trips += P.length; L.guild += (x.ateIds || []).length; L.inn += (x.inn || []).length; L.carry += P.reduce((t, a) => t + (a.pots || 0), 0); if (x.q && x.q.boss != null) L.boss += P.length;
      for (const l of x.prep || []) if (l.item === 'meal' && l.where === 'town') L.innG[M.b] += l.price; };
    const hk = arr => { if (arr && !arr.__lh) { const push = arr.push; Object.defineProperty(arr, 'push', { value: function (...xs) { for (const x of xs) if (x && x.nw) onL(x); return push.apply(this, xs); }, enumerable: false, configurable: true }); Object.defineProperty(arr, '__lh', { value: 1, enumerable: false }); } return arr; };
    let act = hk(g.active); Object.defineProperty(g, 'active', { configurable: true, enumerable: true, get: () => act, set: v => { act = hk(v); } }); }
  Gm.autoPlace(g, true);
  const Y = [0, 1].map(() => ({ fee: 0, meal: 0, play: 0, sell: 0, goldSum: 0, weeks: 0, advW: 0, trips: 0, outs: 0 }));
  const POPT = [180, 300, 500, 750, 1000], popW = POPT.map(() => null); let smithW = null; const seenL = new Set(), inv0 = {}; let buyN = 0, buyG = 0, giftN = 0, craftN = 0, craftG = 0;   // 41절: 만들어 건넨 장비 · 공임   // 넘김 글 40절: 인구가 문턱을 처음 넘는 주 · 대장간이 선 주
  let gold12 = 0, goldMin = Infinity, emptyBeats = 0, leftSum = 0, firstBoss = null, allBoss = null, lvAtAll = null;
  for (let w = 0; w < WEEKS; w++) {
    M.w = w; M.b = Math.floor(w / 12); const dn0 = g.stats.done, ad0 = g.advs.reduce((t, a) => t + (a.done || 0), 0);
    const y = Y[w < YW ? 0 : 1], done0 = g.stats.done + g.stats.fail, out0 = g.stats.funOut || 0, m0 = { fee: g.month.fee, meal: g.month.meal, play: g.month.tavern, sell: g.month.sell || 0 }, mo0 = g.week;
    Gm.botStep(g, kind); if (process.env.DUMP) { bossWhy(g, M); matTh(g, M); }
    if (process.env.BOSSRES && kind !== 'idle') for (const k in g.boss || {}) { const B = g.boss[k]; if (B.state !== 'open') continue;   // 12-02 재료 13장 견줌(도구 안에서만): 보스에 원정 중인 사람도 예약 — 레벨이 가장 높은 셋(다친 사람 · 다른 예약 빼고)
      const RS = a => !!a.train || ((g.req && g.req.open) || []).some(r => r.state === 'queued' && r.party.includes(a.id)) || !!(g.dg && g.dg.plan && g.dg.plan.party.includes(a.id)) || Object.values(g.boss || {}).some(X => (X.state === 'wait' || X.state === 'prep') && (X.plan || []).includes(a.id));
      const C = g.advs.filter(a => a.alive && !a.left && a.state !== 'injured' && !RS(a)).sort((x, y) => y.lv - x.lv).slice(0, 3);
      if (C.length >= 3) Gm.bossSend(g, +k, C.map(a => a.id)); }
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (process.env.DUMP) bossBeat(g, M); if (!g.board.some(q => q.nw)) emptyBeats++; }
    if (kind !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    // 장부: 달이 바뀌면 s.month가 새로 시작함 → 이번 주에 늘어난 몫만 셈
    const nm = g.week !== mo0 && g.week % Gm.WPM === 0, h = nm ? (g.history[g.history.length - 1] || {}) : null;
    const d = k => nm ? ((h[k] || 0) - m0[k === 'tavern' ? 'play' : k] + (g.month[k] || 0)) : (g.month[k] || 0) - m0[k === 'tavern' ? 'play' : k];
    y.fee += d('fee'); y.meal += d('meal'); y.play += d('tavern'); y.sell += d('sell');
    y.goldSum += g.gold; y.weeks++; const alive = g.advs.filter(a => a.alive); y.advW += alive.length;
    y.trips += g.stats.done + g.stats.fail - done0; y.outs += (g.stats.funOut || 0) - out0;
    if (w < 12) gold12 += g.gold / 12; goldMin = Math.min(goldMin, g.gold); leftSum += g.board.filter(q => q.nw).length;
    const B = Object.values(g.boss || {}), dn = B.filter(b => b.state === 'done');
    POPT.forEach((v, i) => { if (popW[i] == null && (g.pop || 0) >= v) popW[i] = g.week; }); if (smithW == null && (g.townUnlock || {}).smith) smithW = g.week;
    for (const x of g.smithLog || []) if (!seenL.has(x)) { seenL.add(x); if (x.t === 'buy') { buyN++; buyG += x.price || 0; const r = M.adv[x.id]; if (r) r.buys.push(g.week); M.buyByG[x.g] = (M.buyByG[x.g] || 0) + 1; if (x.g === 1 && M.eBuyW == null) { M.eBuyW = g.week; M.eBuyPop = g.pop || 0; } } else if (x.t === 'gift') giftN++; }
    g.advs.forEach(a => hookAdv(a, M));
    for (const a of g.advs) { if (!a.alive || a.left) continue; const r = M.adv[a.id]; if (r && !a.wish && (g.townUnlock || {}).smith) { r.wishE = (r.wishE || 0) + 1; if (Gm.eqOf(a).every(e => e >= 0)) r.wishF = (r.wishF || 0) + 1; } }   // 54절 확-3: 위시리스트가 빈 주 (게임이 정한 a.wish를 읽기만)
    { M.ag = M.ag || {}; for (const w in (Gm.AG || {})) { const st = Gm.agStage(g, w), r = M.ag[w] = M.ag[w] || {}; if (st >= 1 && r.s1 == null) r.s1 = g.week; if (st >= 2 && r.s2 == null) r.s2 = g.week; }   // 56절 확-1 · 확-3 (읽기만)
      M.facG = M.facG || {}; M.facMon = M.facMon || {}; const MF = g.month.fac || {};
      for (const f of (Gm.FAC || [])) { const F = (g.fac || {})[f.id], r = M.facG[f.id] = M.facG[f.id] || { placedW: null, paid: 0, cum: 0, by: Array(Math.ceil(WEEKS / 12)).fill(0), backW: null };
        if (F && F.placed && r.placedW == null) { r.placedW = g.week; r.paid = (g.cfg.fac.price || [250, 350, 450])[Math.min(2, Object.values(M.facG).filter(z => z.placedW != null).length - 1)]; }
        const now = MF[f.id] || 0, prev = M.facMon[f.id] != null && now >= M.facMon[f.id] ? M.facMon[f.id] : 0, d = now - prev; M.facMon[f.id] = now; if (d > 0) { r.cum += d; r.by[M.b] += d; if (r.backW == null && r.placedW != null && r.cum >= r.paid) r.backW = g.week - r.placedW; } } }
    { const FL = ['kitchen', 'fac_forge', 'fac_herb', 'fac_seer']; M.lv = M.lv || {}; for (const f of FL) { const lv = Gm.facLv(g, f), r = M.lv[f] = M.lv[f] || { at: {}, cur: 1 };   // 57절 확-1 (읽기만 · LVUP일 때만 값을 올림)
        if (lv > r.cur) { for (let L = r.cur + 1; L <= lv; L++) r.at[L] = g.week;
          if (LVUP) { const d = lv - r.cur; if (f === 'kitchen') { for (const k in g.menu || {}) g.menu[k].price += d; } else { const F = (g.fac || {})[f]; if (F) for (const id in F.items) Gm.facSet(g, f, id, { price: F.items[id].price + d }); } }
          r.cur = lv; } }
      if (M.hansW == null && Gm.agStage(g, 'hans') >= 2) M.hansW = g.week; }
    M.shopW = M.shopW || {}; for (const key in g.shopOpen || {}) if (M.shopW[key] == null) M.shopW[key] = g.shopOpen[key];
    { const D = (g.req && g.req.done) || {}; const n = Object.values(D).reduce((t, d) => t + (d.n || 1), 0); M.reqN = n; if (M.reqW5 == null && n >= 5) M.reqW5 = g.week; }
    if ((w + 1) % 12 === 0) M.goldAt.push(g.gold);
    M.popWk[M.b] += g.pop / 12;
    M.papers[M.b] += g.stats.done - dn0; M.advPapers[M.b] += g.advs.reduce((t, a) => t + (a.done || 0), 0) - ad0; M.aliveW[M.b] += g.advs.filter(a => a.alive).length;
    if ([12, 24, 36, 72].includes(w + 1)) { const L = g.advs.filter(a => a.alive).map(a => a.attach); M.attAt[w + 1] = L.length ? L.reduce((x, y) => x + y, 0) / L.length : NaN; }
    if (M.plantW == null && (g.place.items || []).some(it => it.id === 'plant')) M.plantW = g.week;
    if (M.gradeW == null && g.grade >= 1) M.gradeW = g.week;
    { const Z = M.p62 = M.p62 || { got: {}, mainW: null, mainTry: 0 };   // 62절 확-2 · 확-3
      for (const id of ['rare_w', 'rare_a', 'x_book_pierce', 'x_peace', 'x_letter', 'x_social', 'x_brave', 'x_quirk', 'x_star']) if (Z.got[id] == null) { const st = g.stats || {}, inB = ((st.gift || {}).inBy || {}), pk = st.pick || {}; if ((inB[id] || 0) > 0 || Object.keys(pk).some(k => k.startsWith(id))) Z.got[id] = g.week; }
      if (Z.mainW == null && g.main && g.main.state === 'done') Z.mainW = g.week; }
    { const S = M.t61 = M.t61 || { thr: {}, up2: null, dummyW: null };   // 61절 확-2 ~ 확-5
      if (S.dummyW == null && (g.place.items || []).some(it => it.id === 'dummy')) S.dummyW = g.week;
      for (const v of [40, 45, 50]) if (S.thr[v] == null && g.advs.some(a => a.alive && a.stats.some(x => x >= v))) S.thr[v] = g.week;
      if (S.up2 == null && Object.values(g.trainLv || {}).some(l => l >= 2)) S.up2 = g.week;
      if (w + 1 === 72) { S.n72 = Object.assign({}, g.trainN || {}); S.gold72 = ((g.stats.train || {}).gold) || 0; const A = g.advs.filter(a => a.alive); S.core72 = A.reduce((t, a) => t + a.stats[a.core], 0) / Math.max(1, A.length); S.vault72 = g.gold; } }
    { const B = g.boss || {}, d1 = [0, 1, 2, 3, 4].filter(k => B[k] && B[k].state === 'done').length, d2 = [5, 6, 7, 8, 9].filter(k => B[k] && B[k].state === 'done').length;   // 59절 확-1 ~ 확-4
      if (M.b1W == null && d1 >= 5) { M.b1W = g.week; const A = g.advs.filter(a => a.alive); M.b1Lv = A.reduce((t, a) => t + a.lv, 0) / Math.max(1, A.length); }
      if (M.b2First == null && d2 >= 1) M.b2First = g.week; if (M.b2W == null && d2 >= 5) M.b2W = g.week; M.b2N = d2;
      M.f2 = M.f2 || {}; for (const f of ((GD.frames || {}).frames || []).filter(f => f.set === 2)) { const V = (g.qlv || {})[f.id], r = M.f2[f.id] = M.f2[f.id] || {}; if (V && V.lv >= 2 && r.l2 == null) r.l2 = g.week; if (V && V.lv >= 3 && r.l3 == null) r.l3 = g.week; }
      if (M.mainW == null && g.main && g.main.offered != null) M.mainW = g.main.offered;
      if (w + 1 === 72) { const A = g.advs.filter(a => a.alive); M.lv72 = A.reduce((t, a) => t + a.lv, 0) / Math.max(1, A.length); M.xp72 = A.reduce((t, a) => t + (a.xpGot || 0), 0) / Math.max(1, A.length); M.pop72 = g.pop || 0; M.res72 = A.filter(a => a.attach >= g.cfg.town.residentAttach).length; M.wish72 = JSON.parse(JSON.stringify((g.stats.wish60) || { open: 0, done: 0, by: {} })); M.esc72 = Object.assign({ go: 0, ok: 0 }, g.stats.escort || {}); M.smat72 = g.stats.settleMat || 0; }
      { const S6 = M.s6 = M.s6 || { first: {}, n: {} }; for (const u of g.attachUp || []) if (S6.first[u.step] == null) S6.first[u.step] = u.w; }   // 60절 확-1: 칸을 넘는 순간(s.attachUp)이 처음 온 주 — 처음부터 그 칸이던 사람(창립 · 튜토리얼의 20)은 넘지 않았으므로 빠짐
      for (const x of g.warn || []) if (x.tid && /^q2_/.test(x.tid)) { M.w2 = M.w2 || new Set(); M.w2.add(x.qid); } }
    { const Z = M.l64, A = g.advs.filter(a => a.alive), av = L => L.length ? L.reduce((t, a) => t + a.lv, 0) / L.length : null;   // 64절 잼-1 · 잼-3 · 잼-6
      if (w + 1 === 36 || w + 1 === 72) Z.at[w + 1] = { two: av(g.advs.filter(a => Z.two.includes(a.id))), top: Math.max(...A.map(a => a.lv)), all: av(A), gold: g.gold };
      if (Z.set2W == null && g.set2 && Object.keys(g.set2).length) { Z.set2W = g.week; Z.set2Lv = av(A); }
      for (const a of g.advs) if (!Z.two.includes(a.id) && !Z.came.some(c => c.id === a.id) && a.joined > 0) Z.came.push({ id: a.id, lv: a.lv, exp: (a.career || []).some(c => c.text === '경험자로 옴') }); }
    if (w + 1 === 36) M.att36 = g.advs.filter(a => a.alive).map(a => a.attach);
    for (const id in g.gearInv || {}) { const n = g.gearInv[id], d = n - (inv0[id] || 0); if (d > 0) { craftN += d; craftG += d * ((Gm.craftInfo(g, id) || {}).fee || 0); } inv0[id] = n; }   // 창고가 는 만큼 = 만든 수 (건네면 줄어듦 — 같은 주에 만들고 건넨 것은 smithLog의 gift로 셈)
    if (firstBoss == null && dn.length) firstBoss = g.week;
    if (allBoss == null && B.length >= 5 && dn.length === B.length) { allBoss = g.week; const L = alive.map(a => a.lv).sort((a, b) => b - a).slice(0, 3); lvAtAll = L.reduce((t, v) => t + v, 0) / (L.length || 1); }
  }
  const fr = g.cfg.econ.feeBase != null ? g.cfg.econ.feeBase : 0.2;
  { const Dn = (g.req && g.req.done) || {}; M.tblReq = ['f_req_don02', 'f_req_don05'].map(id => Dn[id] ? Dn[id].week : null); M.tables = (g.place.items || []).filter(it => it.id === 'table').length; }
  { const Dn = (g.req && g.req.done) || {}; M.newPopReq = ['f_req_don02', 'f_req_don05', 'f_req_bat01', 'f_req_bat07', 'f_req_bat04', 'f_req_srch02', 'f_req_del02', 'f_req_town02', 'f_req_srch04', 'f_req_bat06'].filter(id => Dn[id]).length; }   // 51절: 인구 +10을 새로 붙인 열 개 가운데 끝낸 수   // 47절 4번: 테이블을 여는 리퀘스트를 끝낸 주 · 놓은 테이블
  M.gift = g.stats.gift || null; M.rareV = g.stats.rareVisit || []; M.giftRecv = g.advs.filter(a => a.alive).map(a => Object.values(a.gifted || {}).reduce((x, y) => x + y, 0)); M.likeKnown = g.advs.filter(a => a.alive && a.likeKnown).length; M.giftLeft = Object.values(g.gifts || {}).reduce((x, y) => x + y, 0);   // 50절
  M.w2n = M.w2 ? M.w2.size : 0; M.w2 = null; M.qlv2 = Object.fromEntries(Object.entries(g.qlv || {}).filter(([k]) => /^q2_/.test(k)).map(([k, v]) => [k, v]));
  M.prep = g.stats.prep || null; M.kitSaved = g.stats.kitSaved || 0;   // 55절 · 56절
  { M.used = { kitchen: g.kitUsed || 0 }; for (const f of ['fac_forge', 'fac_herb', 'fac_seer']) M.used[f] = ((g.fac || {})[f] || {}).used || 0;   // 57절
    M.wage = {}; M.loss = {}; for (const h of g.history || []) for (const w of h.wages || []) { M.wage[w.fac] = (M.wage[w.fac] || 0) + w.g; if (((h.fac || {})[w.fac] || 0) - w.g < 0) M.loss[w.fac] = (M.loss[w.fac] || 0) + 1; }
    M.keep = g.advs.filter(a => a.alive).map(a => a.keepS || { stat: [0, 0, 0, 0, 0], hp: 0, mp: 0, attach: 0 });
    M.lockerSaved = g.stats.lockerSaved || 0; M.injWeeks = g.stats.injWeeks || 0; M.injN = g.stats.injuries || 0; M.reqDone = Object.values((g.req && g.req.done) || {}).reduce((t, d) => t + (d.n || 1), 0); M.benchMeals = g.stats.benchMeals || 0; M.pairs = Object.keys(g.pairs || {}).length;
    M.deco2 = ['plant', 'boardDeco', 'locker', 'banner', 'bench', 'map', 'trophy'].filter(id => (g.place.items || []).filter(it => it.id === id).length >= 2).length; }
  M.wish = g.stats.wish || null; M.bg = g.stats.bg || null;   // 54절
  if (M.z && M.z.xs) { const X = M.z.xs.filter(x => x.end); M.z.okP = [X.filter(x => x.prepGo && x.ok).length, X.filter(x => x.prepGo).length]; M.z.okN = [X.filter(x => !x.prepGo && x.ok).length, X.filter(x => !x.prepGo).length]; delete M.z.xs; }   // 59절 확-5: 둘째 틀의 해낸 비율
  if (M.s6) for (let k = 1; k <= 4; k++) M.s6.n[k] = g.advs.filter(a => (a.stepMax || 0) >= k).length;   // 60절 확-1: 닿은 사람 (떠난 사람 포함)
  M.trial = g.stats.trial || null;   // 61절
  M.chest = g.stats.chest || null; M.enh = g.stats.enh || null; M.enhAt = Object.assign({}, g.enh || {}); M.stoneEnd = (g.mats || {}).mat_x001 || 0;   // 48절
  M.att72 = g.advs.filter(a => a.alive).map(a => a.attach); g.advs.forEach(a => { const r = M.adv[a.id]; if (r) { r.alive = a.alive; r.walletEnd = a.wallet || 0; } }); M.eqEnd = [0, 0, 0, 0]; g.advs.filter(a => a.alive).forEach(a => { M.eqEnd[Gm.eqOf(a).filter(e => e >= 0).length]++; });
  M.bossN = Object.values(g.boss || {}).filter(b => b.state === 'done').length; M.mainN = g.main && g.main.state === 'done' ? 1 : 0; M.advN = Object.keys(M.adv).length; M.aliveN = g.advs.filter(a => a.alive).length;
  if (process.env.DUMP) { M.mainEnd = g.main ? { state: g.main.state, tries: g.main.tries || 0, offered: g.main.offered, last: g.main.last || null } : null; M.cust = g.stats.cust ? JSON.parse(JSON.stringify(g.stats.cust)) : null; M.b2d = [5, 6, 7, 8, 9].map(k => { const B = (g.boss || {})[k]; return B ? [B.at, B.doneW == null ? null : B.doneW, B.state] : null; }); }   // 12-02 재료 12장: 판마다 끝 보스 · 둘째 보스 (읽기만 · 도구 안에서만)
  return { M, buyN, buyG, giftN, craftN, craftG, popW, smithW, popEnd: g.pop || 0, firstBoss, allBoss, lvAtAll, gold12, goldMin, emptyDays: emptyBeats / 10, left: leftSum / WEEKS, inj: g.stats.injuries, deaths: g.stats.deaths, wallet: g.advs.filter(a => a.alive).reduce((t, a) => t + (a.wallet || 0), 0) / Math.max(1, g.advs.filter(a => a.alive).length), Y, fr };
}
const r1 = x => x == null || isNaN(x) ? '—' : Math.round(x * 10) / 10, avg = (R, f) => { const v = R.map(f).filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
const out = [`### 7번 봇 셋의 표 — **새 눈금(한 사람 몫 10G)** · 씨앗 ${SEED0}~${SEED0 + N - 1} · ${N}판 · ${WEEKS}주`, ''];
const t0 = Date.now(), ALL = {};
for (const [k] of BOTS) { ALL[k] = []; for (let i = 0; i < N; i++) ALL[k].push(run(SEED0 + i, k)); }
const sec = ((Date.now() - t0) / 1000).toFixed(1);
if (process.env.DUMP) { for (const [k] of BOTS) ALL[k].forEach((r, i) => console.log(JSON.stringify({ bot: k, seed: SEED0 + i, gradeW: r.M.gradeW, b1W: r.M.b1W, b2First: r.M.b2First, b2W: r.M.b2W, b2N: r.M.b2N, mainOffered: r.M.mainW, main: r.M.mainEnd, lv72: r.M.lv72, b2d: r.M.b2d, bp: r.M.bp, mth: r.M.mth, cust: r.M.cust }))); process.exit(0); }   // DUMP=1: 표 대신 판마다 한 줄(JSON)
out.push('| 봇 | 첫 보스의 주 | 첫 묶음을 마친 주 (다섯 모두 · 마친 판) | 그때 주력 Lv (위 셋) | 금고: 첫 석 달 평균 · 가장 낮은 값 | 남은 종이 · 게시판이 빈 날 (판 합) | 쓰러짐 · 죽음 | 주머니 (끝) |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const [k, nm] of BOTS) { const R = ALL[k];
  out.push(`| ${nm} | ${r1(avg(R, r => r.firstBoss))}주 | ${r1(avg(R, r => r.allBoss))}주 · ${R.filter(r => r.allBoss != null).length}/${N} | ${r1(avg(R, r => r.lvAtAll))} | ${Math.round(avg(R, r => r.gold12))} · ${Math.round(avg(R, r => r.goldMin))}G | ${r1(avg(R, r => r.left))}장 · ${r1(avg(R, r => r.emptyDays))}일 | ${r1(avg(R, r => r.inj))} · ${r1(avg(R, r => r.deaths))} | ${Math.round(avg(R, r => r.wallet))}G |`); }
out.push('', '| 봇 · 해 | ① 모험가가 번 돈 가운데 길드 시설에서 쓴 몫 [어림] | ② 길드 수입: 수수료 · 시설(식사 + 놀 거리) | ③ 금고의 평균 | ④ 품삯보다 못 번 달 (시설마다) | 한 사람이 한 주에 다녀온 횟수 | 한 사람이 한 주에 재미에 쓴 돈 | 한 사람이 한 달에 마을로 나간 횟수 | ⑤ 소재 되팔기 (수수료 + 시설 + 되팔기 가운데 몫) |', '| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |');
for (const [k, nm] of BOTS) for (const yi of [0, 1]) { const R = ALL[k], Yk = R.map(r => r.Y[yi]); if (!Yk[0].weeks) continue;
  const fee = avg(Yk, y => y.fee), fac = avg(Yk, y => y.meal + y.play), fr = R[0].fr, earn = fee * (1 - fr) / fr;
  out.push(`| ${nm} · ${yi + 1}년차${yi ? ` (${WEEKS - YW}주)` : ''} | ${Math.round(fac / earn * 100)}% (시설 ${Math.round(fac)}G ÷ 번 돈 ${Math.round(earn)}G) | ${Math.round(fee)}G · ${Math.round(fac)}G (${Math.round(fac / (fee + fac) * 100)}%) | ${Math.round(avg(Yk, y => y.goldSum / y.weeks))}G | 아직 없음 | ${r1(avg(Yk, y => y.trips / y.advW))}번 | ${r1(avg(Yk, y => y.play / y.advW))}G | ${(avg(Yk, y => y.outs / y.advW) * 4).toFixed(2)}번 | ${Math.round(avg(Yk, y => y.sell))}G (${Math.round(avg(Yk, y => y.sell) / (fee + fac + avg(Yk, y => y.sell)) * 100)}%) |`); }
out.push('', `- ${sec}초. ① 번 돈은 수수료에서 거꾸로 셈(수수료 ÷ ${R0()} × (1 − ${R0()})) — 지명 · 계약 보수 · 리퀘스트 보상은 빠짐. ④는 품삯이 있는 시설이 아직 없어 「아직 없음」.`);
function R0() { return (ALL.idle || ALL[BOTS[0][0]])[0].fr; }
{ // 43절 표
  const A = (R, f) => avg(R, f), r0 = x => Math.round(x), fx = (x, d = 1) => x == null || isNaN(x) ? '—' : (Math.round(x * 10 ** d) / 10 ** d);
  out.push('', '#### 43절 ① 장비를 갖추는 때 (모험가마다 · 산 칸의 차례 · 평균은 그 칸을 산 사람만)', '', '| 봇 | 첫 칸 (게임의 주 · 온 뒤 몇 주) | 둘째 칸 | 셋째 칸 | 넷째 칸 이상을 산 사람 | 72주 끝 0 · 1 · 2 · 3칸 (남은 사람) | 한 판에 온 사람 · 남은 사람 | 산 칸: F급 · E급 (길드가 E급이 된 주) |', '| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], advs = R.flatMap(r => Object.values(r.M.adv)), cell = i => { const L = advs.filter(a => a.buys.length > i); return L.length ? `${fx(L.reduce((t, a) => t + a.buys[i], 0) / L.length)} · ${fx(L.reduce((t, a) => t + a.buys[i] - a.joined, 0) / L.length)}주 (${fx(L.length / R.length)}명)` : '—'; };
    out.push(`| ${nm} | ${cell(0)} | ${cell(1)} | ${cell(2)} | ${fx(advs.filter(a => a.buys.length > 3).length / R.length)}명 | ${[0, 1, 2, 3].map(i => fx(A(R, r => r.M.eqEnd[i]))).join(' · ')} | ${fx(A(R, r => r.M.advN))} · ${fx(A(R, r => r.M.aliveN))} | ${fx(A(R, r => r.M.buyByG[0] || 0))} · ${fx(A(R, r => r.M.buyByG[1] || 0))} (${R.some(r => r.M.gradeW != null) ? fx(A(R, r => r.M.gradeW)) + '주' : '—'} · E급이 된 판 ${R.filter(r => r.M.gradeW != null).length}) |`); }
  out.push('', '#### 43절 ② 리퀘스트 (72주 · 한 판)', '', '| 봇 | 보통 리퀘스트를 끝낸 수 (되풀이 포함) | 보스 | 메인 리퀘스트 | 처음 다섯을 끝낸 주 |', '| --- | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${fx(A(R, r => r.M.reqN))} | ${fx(A(R, r => r.M.bossN))} | ${fx(A(R, r => r.M.mainN))} | ${R.some(r => r.M.reqW5 != null) ? fx(A(R, r => r.M.reqW5)) + '주' : '—'} (못 끝냄 ${R.filter(r => r.M.reqW5 == null).length}) |`); }
  out.push('', '#### 43절 ③ 보물상자 (48절 · 한 판 72주 · s.stats.chest)', '', '| 봇 | 만난 수 | 연 수 | 안 열기로 함 | 기한으로 못 엶 | 숫돌이 나옴 | 옛 동전이 나옴 (56절) | 그 틀의 소재 | 연 비율 |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], c = f => A(R, r => (r.M.chest || {})[f] || 0); out.push(`| ${nm} | ${fx(c('met'))} | ${fx(c('open'))} | ${fx(c('skip'))} | ${fx(c('late'))} | ${fx(c('stone'))} | ${fx(c('coin'))} | ${fx(c('open') - c('stone') - c('coin'))} | ${c('met') ? Math.round(c('open') / c('met') * 100) + '%' : '—'} |`); }
  { const P0 = process.env.PREP0 ? ' — 견줌: prep,on 0 (옛 규칙)' : ' (prep,on 1)';
    out.push('', `#### 55절 사는 판단과 여관${P0} (한 판 72주 · 새 의뢰서가 떠난 사람 · 횟수)`, '', '| 봇 | 떠난 사람 · 횟수 (그 가운데 보스) | 밥: 길드 · 여관 · 안 먹음 | 한 사람이 한 번 떠날 때 산 물약 · 든 병 | 준비해서 고른 종이 · 돌아온 수 · 간 종이의 해낸 비율 | 큰일에서 한 사람이 한 번에 쓴 돈: 보스 · 준비한 종이 | 여관에 놓친 돈 (12주마다 · 72주 합) |', '| --- | ---: | --- | --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], T = A(R, r => r.M.L.trips), pc = f => T ? fx(A(R, f) / T * 100) + '%' : '—', P = r => r.M.prep || {}, pk = r => P(r).pick || {};
      const ok = R.reduce((t, r) => t + (pk(r).ok || 0), 0), fl = R.reduce((t, r) => t + (pk(r).fail || 0), 0), bg = (f, g) => { const n = R.reduce((t, r) => t + ((P(r)[f] || {}).n || 0), 0); return n ? fx(R.reduce((t, r) => t + ((P(r)[f] || {}).gold || 0), 0) / n) + 'G' : '—'; };
      out.push(`| ${nm} | ${fx(T)} (${fx(A(R, r => r.M.L.boss))}) | ${pc(r => r.M.L.guild)} · ${pc(r => r.M.L.inn)} · ${pc(r => r.M.L.trips - r.M.L.guild - r.M.L.inn)} | ${T ? fx(A(R, r => r.M.L.potBuy) / T, 2) : '—'} · ${T ? fx(A(R, r => r.M.L.carry) / T, 2) : '—'}병 | ${fx(A(R, r => pk(r).prep || 0))} · ${fx(A(R, r => pk(r).back || 0))} · ${ok + fl ? r0(ok / (ok + fl) * 100) + '%' : '—'} (${ok + fl}번) | ${bg('boss')} · ${bg('big')} | ${R[0].M.L.innG.map((_, i) => r0(A(R, r => r.M.L.innG[i]))).join(' · ')} · ${r0(A(R, r => r.M.L.innG.reduce((t, v) => t + v, 0)))}G |`); }
    out.push('', '| 봇 | 까닭 (한 판 · 사람 · 준비물마다 · 많은 차례) | 가장 많은 까닭의 몫 (말하지 않는 nofac · off는 뺌) |', '| --- | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], W = {}; R.forEach(r => { const w = (r.M.prep || {}).why || {}; for (const x in w) W[x] = (W[x] || 0) + w[x] / R.length; }); const L = Object.entries(W).sort((a, b) => b[1] - a[1]), LS = L.filter(([x]) => x !== 'nofac' && x !== 'off'), tot = LS.reduce((t, [, v]) => t + v, 0);   // 56절: 말하지 않는 까닭(nofac · off)은 몫에서 뺌
      out.push(`| ${nm} | ${L.length ? L.map(([x, v]) => `${x} ${fx(v)}`).join(' · ') : '—'} | ${tot ? r0(LS[0][1] / tot * 100) + '% (' + LS[0][0] + ')' : '—'} |`); } }
  { const FL = [['kitchen', '식당'], ['fac_forge', '정비대'], ['fac_herb', '약초 시설'], ['fac_seer', '점술가의 자리']], wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
    out.push('', `#### 57절 쓰면 조금씩 오름${process.env.LVUP ? ' — 견줌: 레벨이 오를 때마다 값 +1G (도구 안에서만)' : ' (값은 처음 값 그대로)'} (한 판 72주)`, '', '| 봇 | 시설마다 Lv 2 · Lv 3이 된 주 (된 판) · 72주 끝 쌓인 손님 — 식당 / 정비대 / 약초 시설 / 점술가의 자리 |', '| --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${FL.map(([f]) => `${wk(R, r => ((r.M.lv || {})[f] || { at: {} }).at[2])} · ${wk(R, r => ((r.M.lv || {})[f] || { at: {} }).at[3])} · ${fx(A(R, r => (r.M.used || {})[f] || 0))}명`).join(' / ')} |`); }
    out.push('', '| 봇 | 품삯 72주 · 번 돈 − 품삯이 음수였던 달 (한 판) — 정비대 / 약초 시설 / 점술가의 자리 | 한 사람이 몸에 남긴 것 (72주 끝까지 남은 사람): 능력치 힘 · 민첩 · 지력 · 정신 · 기교 (합) · 최대 체력 · 마력 · 애착 | 능력치 합의 가장 많은 사람 (판마다의 평균 · 모든 판) | 사물함이 아낀 소재 · 벤치의 자리에서 판 밥 · 찾은 짝 | 한스가 2단계가 된 주 (판) · 둘째를 놓은 장식의 가짓수 |', '| --- | --- | --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], K = R.flatMap(r => r.M.keep || []), sm = x => x.stat.reduce((t, v) => t + v, 0), av = f => K.length ? K.reduce((t, x) => t + f(x), 0) / K.length : 0, mx = R.map(r => Math.max(0, ...(r.M.keep || []).map(sm)));
      out.push(`| ${nm} | ${['fac_forge', 'fac_herb', 'fac_seer'].map(f => `${r0(A(R, r => (r.M.wage || {})[f] || 0))}G · ${fx(A(R, r => (r.M.loss || {})[f] || 0))}달`).join(' / ')} | ${[0, 1, 2, 3, 4].map(i => fx(av(x => x.stat[i]), 2)).join(' · ')} (${fx(av(sm), 2)}) · ${fx(av(x => x.hp), 1)} · ${fx(av(x => x.mp), 1)} · ${fx(av(x => x.attach), 2)} | ${fx(mx.reduce((t, v) => t + v, 0) / R.length)} · ${Math.max(...mx)} | ${fx(A(R, r => r.M.lockerSaved || 0))} · ${fx(A(R, r => r.M.benchMeals || 0))} · ${fx(A(R, r => r.M.pairs || 0))} | ${wk(R, r => r.M.hansW)} · ${fx(A(R, r => r.M.deco2 || 0))} |`); } }
  { const wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
    out.push('', `#### 59절 둘째 묶음과 끝 보스 — quest,set2Amt ${process.env.SET2 || '(설정값)'}${process.env.ENH0 ? ' · 강화를 끈 판' : ''} (한 판 ${WEEKS}주)`, '', '| 봇 | 첫 보스 다섯을 마친 주 · 그때 평균 레벨 | 둘째 틀 Lv 2 · Lv 3이 열린 주 (평균 · 가장 늦은 틀) | 둘째 보스: 첫째 · 다섯째를 해낸 주 (판) · 해낸 수 · 보낸 수 | 「다리를 지켜라」가 온 주 · 길드가 E급이 된 주 (판) | 72주 끝 평균 레벨 |', '| --- | --- | --- | --- | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], ids = Object.keys((R[0] || { M: {} }).M.f2 || {}), av = (f, id) => { const L = R.map(r => ((r.M.f2 || {})[id] || {})[f]).filter(v => v != null); return L.length ? L.reduce((t, v) => t + v, 0) / L.length : null; };
      const l2 = ids.map(id => av('l2', id)).filter(v => v != null), l3 = ids.map(id => av('l3', id)).filter(v => v != null);
      out.push(`| ${nm} | ${wk(R, r => r.M.b1W)} · ${fx(A(R, r => r.M.b1Lv || 0))} | ${l2.length ? fx(l2.reduce((t, v) => t + v, 0) / l2.length) + ' · ' + fx(Math.max(...l2)) : '—'} / ${l3.length ? fx(l3.reduce((t, v) => t + v, 0) / l3.length) + ' · ' + fx(Math.max(...l3)) : '—'}주 | ${wk(R, r => r.M.b2First)} · ${wk(R, r => r.M.b2W)} · ${fx(A(R, r => r.M.b2N || 0))} · ${fx(A(R, r => ((r.M.z || {}).b2go) || 0))} | ${wk(R, r => r.M.mainW)} · **${wk(R, r => r.M.gradeW)}** | ${fx(A(R, r => r.M.lv72 || 0))} |`); }
    out.push('', '| 봇 | 둘째 틀: 떠난 수 · 준비해서 간 수 · 「아무도 못 감」 경고 · 해낸 비율 (준비 없이 · 준비해서) | 강화: 시도 · 쓴 돈 | 품목마다 길드에서 판 수 (둘째 묶음이 열리기 전 / 뒤) |', '| --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const pc = (R, f) => { const a = R.reduce((t, r) => t + (((r.M.z || {})[f]) || [0, 0])[0], 0), b = R.reduce((t, r) => t + (((r.M.z || {})[f]) || [0, 0])[1], 0); return b ? Math.round(a / b * 100) + '%' : '—'; }; const R = ALL[k], it = ph => { const T = {}; R.forEach(r => { const z = ((r.M.z || {}).items || [{}, {}])[ph]; for (const x in z) T[x] = (T[x] || 0) + z[x] / R.length; }); return Object.entries(T).map(([x, v]) => `${x} ${fx(v)}`).join(' · ') || '—'; };
      out.push(`| ${nm} | ${fx(A(R, r => ((r.M.z || {}).go) || 0))} · ${fx(A(R, r => ((r.M.z || {}).prep) || 0))} · ${fx(A(R, r => r.M.w2n || 0))} · ${pc(R, 'okN')} · ${pc(R, 'okP')} | ${fx(A(R, r => (r.M.enh || {}).try || 0))} · ${r0(A(R, r => (r.M.enh || {}).gold || 0))}G | ${it(0)} / ${it(1)} |`); } }
  { const sw = ['XP0', 'REG0', 'WISH0', 'ESC0', 'HAB0', 'SETTLE0', 'A60OFF', 'RES'].filter(k => process.env[k]).map(k => k === 'RES' ? 'RES=' + process.env.RES : k).join(' · ');
    out.push('', `#### 60절 애착 — 다섯 칸 · 바람 · 동행 · 단골 버릇${sw ? ' — 끈 것: ' + sw : ''} (72주 끝까지 · 한 판)`, '', '| 봇 | 칸을 처음 넘은 주 (넘은 판) 20 · 40 · 60 · 80 | 그 칸에 닿은 사람 (한 판 · 떠난 사람과 처음부터 20인 사람 포함) 20 · 40 · 60 · 80 | 72주 끝 평균 레벨 · 번 경험치 (한 사람) | 한 번 떠날 때 산 준비물: 단골(40 이상) · 그 밖 | 헌신: 떠난 수 · 구급 주머니 / 겁쟁이: 떠난 수 · 날 세우기 · 덧대기 |', '| --- | --- | --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], wk6 = st => { const L = R.map(r => ((r.M.s6 || {}).first || {})[st]).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
      const dep = i => { const T = R.reduce((t, r) => t + ((((r.M.a6 || {}).dep || [])[i] || {}).trips || 0), 0), N = R.reduce((t, r) => t + ((((r.M.a6 || {}).dep || [])[i] || {}).items || 0), 0); return T ? fx(N / T, 2) + `개 (${fx(T / R.length)}번)` : '—'; };
      const hb = (q, f) => fx(A(R, r => ((((r.M.a6 || {}).hab || {})[q] || {})[f]) || 0));
      out.push(`| ${nm} | ${[1, 2, 3, 4].map(wk6).join(' · ')} | ${[1, 2, 3, 4].map(st => fx(A(R, r => ((r.M.s6 || {}).n || {})[st] || 0))).join(' · ')} | ${fx(A(R, r => r.M.lv72 || 0))} · ${r0(A(R, r => r.M.xp72 || 0))} | ${dep(1)} · ${dep(0)} | ${hb('devoted', 'trips')} · ${hb('devoted', 'kit')} / ${hb('coward', 'trips')} · ${hb('coward', 'sharpen')} · ${hb('coward', 'pad')} |`); }
    out.push('', '| 봇 | 바람: 열린 수 · 이룬 수 (한 판) | 갈래마다 열림 · 이룸 (w_r0 … w_c2) | 72주 끝: 정착한 사람 · 인구 · 정착의 소재 | 동행: 떠난 수 · 해낸 수 |', '| --- | --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], KS = ['w_r0', 'w_r1', 'w_r2', 'w_s0', 'w_s1', 'w_s2', 'w_c0', 'w_c1', 'w_c2'];
      const by = KS.map(q => { const o = fx(A(R, r => (((r.M.wish72 || {}).by || {})[q] || {}).open || 0)), d = fx(A(R, r => (((r.M.wish72 || {}).by || {})[q] || {}).done || 0)); return `${q.slice(2)} ${o}·${d}`; }).join(' / ');
      out.push(`| ${nm} | ${fx(A(R, r => (r.M.wish72 || {}).open || 0))} · ${fx(A(R, r => (r.M.wish72 || {}).done || 0))} | ${by} | ${fx(A(R, r => r.M.res72 || 0))} · ${r0(A(R, r => r.M.pop72 || 0))} · ${fx(A(R, r => r.M.smat72 || 0))} | ${fx(A(R, r => (r.M.esc72 || {}).go || 0))} · ${fx(A(R, r => (r.M.esc72 || {}).ok || 0))} |`); }
    out.push('', '- 스위치(도구 안에서만): XP0 = 새내기의 경험치 끔(확-2 견줌) · REG0 = 단골의 −1G 끔 · WISH0 = 바람 끔 · ESC0 = 동행 끔 · HAB0 = 단골 버릇 둘 끔 · SETTLE0 = 정착의 소재 끔 · RES=65 = 정착의 문턱을 예전 값으로 · A60OFF = 모두 끔(문턱 65 포함).'); }
  { const IDS = [['rare_w', '레어 무기'], ['rare_a', '레어 장신구'], ['x_book_pierce', '비전서'], ['x_peace', '화해의 술'], ['x_letter', '소개장'], ['x_social', '어울림 술'], ['x_brave', '담력의 술'], ['x_quirk', '버릇 고침약'], ['x_star', '별의 조각']], wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
    out.push('', `#### 62절 둘째 보스의 보상${process.env.PRIZE0 ? ' — PRIZE0(레어 장비 · 비전서 · 별의 조각을 쓰지 않음)' : ''} (${WEEKS}주 · 한 판)`, '', '| 봇 | 받은 주 (받은 판): ' + IDS.map(x => x[1]).join(' · ') + ' | 끝 보스를 해낸 주 (판) | 길드가 E급이 된 주 (판) |', '| --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], Z = r => r.M.p62 || { got: {} }; out.push(`| ${nm} | ${IDS.map(([id]) => wk(R, r => Z(r).got[id])).join(' · ')} | ${wk(R, r => Z(r).mainW)} | ${wk(R, r => r.M.gradeW)} |`); } }
  { const sw = ['TRAIN0', 'TRIAL0', 'TRIALR'].filter(k => process.env[k]).map(k => k === 'TRIALR' ? 'TRIALR=' + process.env.TRIALR : k).join(' · '), wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
    out.push('', `#### 61절 수행 · 고비의 점수 · 승급 시험${sw ? ' — ' + sw : ''} (${WEEKS}주 · 한 판 · 고비는 봇-D로 주력에 저절로)`, '', '| 봇 | 길드가 E급이 된 주 (된 판) | 72주 끝 주력 평균 · 금고 | 허수아비를 놓은 주 (판) · 마친 수행 힘 · 민첩 · 지력 · 정신 · 기교 · 쓴 돈 (72주) | 어느 능력치든 40 · 45 · 50인 사람이 처음 생긴 주 (판) | 2단계가 처음 열린 주 (판) | 시험: 처음 뜬 주 (판) · 본 수 · 붙은 수 (한 판) · 붙은 비율 |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], T = r => r.M.t61 || { thr: {} }, TR = r => r.M.trial || {};
      const go = R.reduce((t, r) => t + (TR(r).go || 0), 0), ok = R.reduce((t, r) => t + (TR(r).ok || 0), 0);
      out.push(`| ${nm} | ${wk(R, r => r.M.gradeW)} | ${fx(A(R, r => T(r).core72))} · ${r0(A(R, r => T(r).vault72 || 0))}G | ${wk(R, r => T(r).dummyW)} · ${['str', 'dex', 'int', 'wis', 'tec'].map(q => fx(A(R, r => (T(r).n72 || {})[q] || 0))).join(' · ')} · ${r0(A(R, r => T(r).gold72 || 0))}G | ${[40, 45, 50].map(v => wk(R, r => T(r).thr[v])).join(' · ')} | ${wk(R, r => T(r).up2)} | ${wk(R, r => TR(r).first)} · ${fx(go / R.length)} · ${fx(ok / R.length)} · ${go ? Math.round(ok / go * 100) + '%' : '—'} |`); }
    out.push('', '- 스위치(도구 안에서만): TRAIN0 = 수행을 끈 판 · TRIAL0 = 승급 시험을 끈 판(옛 규칙 — 조건이 차면 저절로) · TRIALR=값 = trial,r을 바꿔 봄.'); }
  { const wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((a, b) => a + b, 0) / L.length)}주 (${L.length})` : '— (0)'; }, av = (R, f) => { const L = R.map(f).filter(v => v != null && v === v); return L.length ? fx(L.reduce((a, b) => a + b, 0) / L.length) : '—'; };   // 64절 레벨의 걸음
    out.push('', `#### 64절 레벨의 걸음 — growth,lvA ${process.env.LVA || '(설정값)'} (${WEEKS}주 · 한 판)`, '', '| 봇 | 36주 끝 Lv: 처음 두 사람 · 맨 위 · 산 사람 | 72주 끝 Lv: 처음 두 사람 · 맨 위 · 산 사람 | 둘째 묶음이 열린 주 · 그때 평균 Lv | 처음 두 사람이 1 ~ 72주에 떠난 새 종이 (한 사람 · 한 주) | 신입: 온 레벨의 나뉨 (판 합) · 경험자 | 72주 끝 금고 |', '| --- | --- | --- | --- | ---: | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], Z = r => r.M.l64 || { at: {}, came: [] }, at = (r, w, q) => (Z(r).at[w] || {})[q];
      const C = R.flatMap(r => Z(r).came), lvN = {}; for (const c of C) lvN[c.lv] = (lvN[c.lv] || 0) + 1;
      out.push(`| ${nm} | ${['two', 'top', 'all'].map(q => av(R, r => at(r, 36, q))).join(' · ')} | ${['two', 'top', 'all'].map(q => av(R, r => at(r, 72, q))).join(' · ')} | ${wk(R, r => Z(r).set2W)} · ${av(R, r => Z(r).set2Lv)} | ${fx(R.reduce((t, r) => t + Z(r).trips, 0) / R.length / 2 / 72, 2)} | ${Object.keys(lvN).sort((a, b) => a - b).map(l => `Lv ${l} ${lvN[l]}`).join(' · ')} · ${C.length ? Math.round(C.filter(c => c.exp).length / C.length * 100) : 0}% | ${r0(R.reduce((t, r) => t + (at(r, 72, 'gold') || 0), 0) / R.length)}G |`); }
    out.push('', '- 스위치(도구 안에서만): LVA=값 = growth,lvA를 바꿔 봄. 떠난 새 종이는 s.active에 들어오는 새 의뢰서(보스 종이는 뺌) 가운데 처음 두 사람이 낀 수.'); }
  { out.push('', '#### 58절 구급 주머니 · 부상 (한 판 72주)', '', '| 봇 | 구급 주머니를 산 수: 새 길 · 옛 길 (그 가운데 사 준 수: 새 · 옛) | 막은 부상: 새 길 · 옛 길 | 부상 · 부상으로 쉰 주의 합 | 끝낸 리퀘스트 |', '| --- | --- | --- | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], kk = (r, f) => ((((r.M.prep || {}).kit) || {})[f]) || 0;
      out.push(`| ${nm} | ${fx(A(R, r => kk(r, 'n') - kk(r, 'old')))} · ${fx(A(R, r => kk(r, 'old')))} (${fx(A(R, r => kk(r, 'by') - kk(r, 'oldBy')))} · ${fx(A(R, r => kk(r, 'oldBy')))}) | ${fx(A(R, r => kk(r, 'saved') - kk(r, 'oldSaved')))} · ${fx(A(R, r => kk(r, 'oldSaved')))} | ${fx(A(R, r => r.M.injN || 0))} · ${fx(A(R, r => r.M.injWeeks || 0))}주 | ${fx(A(R, r => r.M.reqDone || 0))} |`); } }
  { out.push('', '#### 56절 시설 셋 (한 판 72주 · 세 사람 · 시설 · 품목)', '', '| 봇 | 세 사람: 1단계 · 2단계 · 시설을 놓은 주 (된 판) — 대장장이 / 그레타 / 미라 | 72주 안에 시설이 하나도 서지 않은 판 |', '| --- | --- | ---: |');
    const FN = { smith: 'fac_forge', greta: 'fac_herb', mira: 'fac_seer' }, wk = (R, f) => { const L = R.map(f).filter(v => v != null); return L.length ? `${fx(L.reduce((t, v) => t + v, 0) / L.length)}주 (${L.length})` : '— (0)'; };
    for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${Object.keys(FN).map(w => [wk(R, r => ((r.M.ag || {})[w] || {}).s1), wk(R, r => ((r.M.ag || {})[w] || {}).s2), wk(R, r => ((r.M.facG || {})[FN[w]] || {}).placedW)].join(' · ')).join(' / ')} | ${R.filter(r => !Object.values(r.M.facG || {}).some(z => z.placedW != null)).length}판 |`); }
    out.push('', '| 봇 | 품목마다 (한 판): 길드에서 판 수 · 마을에서 산 수 · 재료가 없어(nomat) 길드에서 못 산 수 | 재료가 없어 못 산 수 > 길드에서 판 수인 품목 |', '| --- | --- | --- |');
    const IT = ['potion', 'kit', 'mpotion', 'meal', 'sharpen', 'pad', 'seer1', 'seer2'];
    for (const [k, nm] of BOTS) { const R = ALL[k], v = (id, f) => A(R, r => (((r.M.prep || {}).items || {})[id] || {})[f] || 0);
      out.push(`| ${nm} | ${IT.map(id => `${id} ${fx(v(id, 'guild'))} · ${fx(v(id, 'town'))} · ${fx(v(id, 'nomat'))}`).join(' / ')} | ${IT.filter(id => v(id, 'nomat') > v(id, 'guild')).join(' · ') || '없음'} |`); }
    out.push('', '| 봇 | 시설마다 번 돈 72주 (12주마다) · 놓은 값을 되찾은 주 (되찾은 판) — 정비대 / 약초 시설 / 점술가의 자리 | 한 사람이 한 번 떠날 때 산 준비물의 가짓수 0 · 1 · 2 · 3 · 4 이상 | 구급 주머니: 산 수 · 사 준 수 (57절 0-3) · 막은 부상 · 미신가가 점을 보고 빗속에 떠난 수 (한 판) |', '| --- | --- | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], fg = (f, fn) => A(R, r => fn((r.M.facG || {})[f] || { cum: 0, by: [0, 0, 0, 0, 0, 0] })), cn = R.reduce((t, r) => { const c = ((r.M.prep || {}).cnt) || [0, 0, 0, 0, 0]; return t.map((v, i) => v + (c[i] || 0)); }, [0, 0, 0, 0, 0]), ct = cn.reduce((t, v) => t + v, 0);
      out.push(`| ${nm} | ${['fac_forge', 'fac_herb', 'fac_seer'].map(f => `${r0(fg(f, z => z.cum))}G (${[0, 1, 2, 3, 4, 5].map(i => r0(fg(f, z => z.by[i] || 0))).join(' · ')}) · ${wk(R, r => ((r.M.facG || {})[f] || {}).backW)}`).join(' / ')} | ${ct ? cn.map(v => r0(v / ct * 100) + '%').join(' · ') : '—'} | ${fx(A(R, r => (((r.M.prep || {}).kit) || {}).n || 0))} · ${fx(A(R, r => (((r.M.prep || {}).kit) || {}).by || 0))} · ${fx(A(R, r => r.M.kitSaved || 0))} · ${fx(A(R, r => (r.M.prep || {}).rainGo || 0))} |`); } }
  out.push('', '#### 54절 대장간 (한 판 72주 · 가게의 품목 · 위시리스트 · 사서 건네기)', '', '| 봇 | 품목이 들어온 주: F급 장신구 · E급 무기와 갑옷 · E급 장신구 (들어온 판) | 스스로 산 E급 칸 · 처음 산 주 (산 판) · 그때 가장 낮은 인구 | 위시리스트가 빈 사람 · 주 (한 판) / 모든 사람 · 주 | 한 사람이 비어 있던 주 — 대장간이 선 뒤 (빈 적이 있는 사람) · 그 가운데 세 칸을 갖춘 뒤 | 72주 끝 모험가의 주머니: 평균 · 판마다 가장 많은 사람의 평균 · 모든 판에서 가장 많은 사람 | 사서 건넨 수 · 쓴 돈 · 오른 애착 · 건네받은 사람이 그 뒤 스스로 산 칸 |', '| --- | --- | --- | --- | --- | --- | --- |');
  for (const [k, nm] of BOTS) { const R = ALL[k], sw = key => { const L = R.filter(r => r.M.shopW && r.M.shopW[key] != null); return L.length ? `${fx(L.reduce((t, r) => t + r.M.shopW[key], 0) / L.length)}주 (${L.length})` : '— (0)'; };
    const eb = R.filter(r => r.M.eBuyW != null), wl = R.map(r => Object.values(r.M.adv).filter(a => a.alive).map(a => a.walletEnd || 0)), em = R.flatMap(r => Object.values(r.M.adv).filter(a => a.wishE > 0).map(a => a.wishE)), ef = R.flatMap(r => Object.values(r.M.adv).filter(a => a.wishF > 0).map(a => a.wishF));
    out.push(`| ${nm} | ${['F:acc', 'E:main', 'E:acc'].map(sw).join(' · ')} | ${fx(A(R, r => r.M.buyByG[1] || 0))}칸 · ${eb.length ? fx(eb.reduce((t, r) => t + r.M.eBuyW, 0) / eb.length) + '주' : '—'} (${eb.length}) · ${eb.length ? Math.min(...eb.map(r => r.M.eBuyPop)) : '—'} | ${fx(A(R, r => (r.M.wish || {}).emptyWeeks || 0))} / ${fx(A(R, r => (r.M.wish || {}).n || 0))} | ${em.length ? fx(em.reduce((t, x) => t + x, 0) / em.length) : '—'}주 (${fx(em.length / R.length)}명) · 세 칸을 갖춘 뒤 ${ef.length ? fx(ef.reduce((t, x) => t + x, 0) / ef.length) : '—'}주 (${fx(ef.length / R.length)}명) | ${r0(wl.flat().reduce((t, x) => t + x, 0) / Math.max(1, wl.flat().length))} · ${r0(wl.reduce((t, L) => t + (L.length ? Math.max(...L) : 0), 0) / R.length)} · ${r0(Math.max(...wl.flat()))}G | ${fx(A(R, r => (r.M.bg || {}).n || 0))} · ${r0(A(R, r => (r.M.bg || {}).gold || 0))}G · ${fx(A(R, r => (r.M.bg || {}).att || 0))} · ${fx(A(R, r => (r.M.bg || {}).self || 0))} |`); }
  out.push('', '#### 48절 강화 (한 판 72주 · s.stats.enh · s.enh · 53절부터 시도 · 실패를 셈)', '', '| 봇 | 시도 | 붙은 수 | 실패한 수 | 쓴 돈 · 숫돌 | 길드의 첫 +1 · +2 · +3 (된 판) | 72주 끝 +1 · +2 · +3인 물건 (여덟 가운데) | 72주 끝 창고의 숫돌 |', '| --- | ---: | ---: | ---: | --- | --- | --- | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], fw = j => { const L = R.filter(r => r.M.enh && r.M.enh.first && r.M.enh.first[j] != null); return L.length ? `${fx(L.reduce((t, r) => t + r.M.enh.first[j], 0) / L.length)}주 (${L.length})` : '— (0)'; };
    out.push(`| ${nm} | ${fx(A(R, r => { const e = r.M.enh || {}; return e.try != null ? e.try : (e.n || 0); }))} | ${fx(A(R, r => (r.M.enh || {}).n || 0))} | ${fx(A(R, r => (r.M.enh || {}).fail || 0))} | ${r0(A(R, r => (r.M.enh || {}).gold || 0))}G · ${fx(A(R, r => (r.M.enh || {}).stone || 0))}개 | ${[0, 1, 2].map(fw).join(' · ')} | ${[1, 2, 3].map(v => fx(A(R, r => Object.values(r.M.enhAt || {}).filter(x => x === v).length))).join(' · ')} | ${fx(A(R, r => r.M.stoneEnd || 0))} |`); }
  const whetAt = (R, wk) => A(R, r => r.M.whetW.filter(([w]) => w < wk).reduce((t, [, d]) => t + d, 0));
  out.push('', '#### 43절 ④ 숫돌 (수선 숫돌 · 길드 창고에 들어온 수의 합 · 한 판)', '', '| 봇 | 24주까지 | 48주까지 | 72주까지 | 어디서 (72주 · 한 판) |', '| --- | ---: | ---: | ---: | --- |');
  for (const [k, nm] of BOTS) { const R = ALL[k], src = {}; R.forEach(r => { for (const s in r.M.whet) src[s] = (src[s] || 0) + r.M.whet[s] / R.length; });
    out.push(`| ${nm} | ${fx(whetAt(R, 24))} | ${fx(whetAt(R, 48))} | ${fx(whetAt(R, 72))} | ${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, v]) => `${s} ${fx(v)}`).join(' · ') || '—'} |`); }
  out.push('', '#### 43절 ⑤ 애착 (선물 없이)', '', '| 봇 | 36주 평균 (남은 사람) | 72주 평균 | 72주 가장 높은 사람 | 20 · 40 · 60에 닿은 사람 (72주 안 · 온 사람 모두) | 오른 곳 (72주 · 한 판의 합) |', '| --- | ---: | ---: | ---: | --- | --- |');
  for (const [k, nm] of BOTS) { const R = ALL[k], src = {}, mean = L => L && L.length ? L.reduce((t, x) => t + x, 0) / L.length : NaN; R.forEach(r => { for (const s in r.M.att) src[s] = (src[s] || 0) + r.M.att[s] / R.length; });
    const reach = v => fx(A(R, r => Object.values(r.M.adv).filter(a => a.maxAtt >= v).length));
    out.push(`| ${nm} | ${fx(A(R, r => mean(r.M.att36)))} | ${fx(A(R, r => mean(r.M.att72)))} | ${fx(A(R, r => Math.max(...r.M.att72)))} | ${reach(20)} · ${reach(40)} · ${reach(60)}명 | ${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, v]) => `${s} ${fx(v)}`).join(' · ')} |`); }
  out.push('', '#### 43절 ⑥ 금고 — 12주마다 (한 판 평균 · 번 돈 = 금고가 는 모든 순간의 합 · 쓴 돈 = 준 모든 순간의 합)', '', '| 봇 | ' + [1, 2, 3, 4, 5, 6].map(i => `${(i - 1) * 12 + 1}~${i * 12}주 번 · 쓴 · 끝`).join(' | ') + ' |', '| --- |' + ' ---: |'.repeat(6));
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${[0, 1, 2, 3, 4, 5].map(i => `${r0(A(R, r => r.M.earn[i]))} · ${r0(A(R, r => r.M.spend[i]))} · ${r0(A(R, r => r.M.goldAt[i]))}`).join(' | ')} |`); }
  out.push('', '- 「어디서」는 그 값을 바꾼 게임 함수의 이름(game_core.js) — 도구가 그 순간의 호출 자리를 읽어 셈.');
  out.push('', `#### 44절 — 애착 시험: ${ATT === 'ga' ? '「가」 attachSuccess 1' : ATT === 'na' ? '「나」 두 장마다 +1' : '지금 (게임의 규칙 그대로)'}`, '', '| 봇 | 12 · 24 · 36 · 72주 평균 애착 | 20에 닿은 주 (온 뒤) · 사람 | 40 | 60 | 72주에 100인 사람 | 해낸 의뢰서로 오른 몫 (한 판) | 화분을 놓은 판 |', '| --- | --- | --- | --- | --- | ---: | --- | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], advs = R.flatMap(r => Object.values(r.M.adv)), rc = T => { const L = advs.filter(a => a.reach[T] != null); return L.length ? `${fx(L.reduce((t, a) => t + a.reach[T], 0) / L.length)}주 · ${fx(L.length / R.length)}명` : '— · 0명'; };
    out.push(`| ${nm} | ${[12, 24, 36, 72].map(w => fx(A(R, r => r.M.attAt[w]))).join(' · ')} | ${rc(20)} | ${rc(40)} | ${rc(60)} | ${fx(A(R, r => r.M.att72.filter(v => v >= 100).length))}명 | ${fx(A(R, r => (r.M.att.doneAttach || 0) + (r.M.att.nqEnd || 0)))} | ${R.filter(r => r.M.plantW != null).length} |`); }
  // ---------- 45절: 금고 · 모험가 살림의 갈래 (바꾼 함수와 그 줄의 글로 가름) ----------
  const lineOf = k => SRC[(+String(k).split('@')[1] || 0) - 1] || '', fnOf = k => String(k).split('@')[0];
  const G_IN = [['수수료', k => ['nqEnd', 'returns'].includes(fnOf(k))], ['시설 (56절)', k => fnOf(k) === 'prepPayFac'], ['식사', k => fnOf(k) === 'prepPayMeal' || ['nqMeal', 'nqTreat'].includes(fnOf(k)) || (fnOf(k) === 'launchParty' && /seatUsed/.test(lineOf(k)))], ['놀 거리', k => fnOf(k) === 'funBeat'],
    ['소재를 팖', k => ['sellMats', 'carSell', 'carConsSell', 'consignSell'].includes(fnOf(k))], ['리퀘스트의 보상', k => ['reqComplete', 'mainFinish'].includes(fnOf(k))]];
  const G_OUT = [['시설을 놓음', k => fnOf(k) === 'build'], ['테이블과 장식', k => fnOf(k) === 'placeBuy'], ['리퀘스트에 낸 돈', k => fnOf(k) === 'reqGive'], ['식재료와 소재를 삼', k => ['buyStaples', 'kitchenWeekly', 'dropMats', 'carBuy', 'consignBuy'].includes(fnOf(k))],
    ['주문', k => fnOf(k) === 'nqOrder'], ['선물', k => fnOf(k) === 'giftBuy'], ['강화', k => fnOf(k) === 'smithEnhance'], ['품삯 · 수행', k => false], ['만드는 공임', k => ['smithCraft', 'dgCraft'].includes(fnOf(k))]];
  const W_IN = [['의뢰의 보상', k => ['nqEnd', 'returns'].includes(fnOf(k))], ['주문 · 소재 (payParty)', k => fnOf(k) === 'payParty'], ['계약 · 섭외', k => /contract|fee\) \{ s\.gold -= fee/.test(lineOf(k)) || fnOf(k) === 'contractPay']];
  const W_OUT = [['길드의 시설 (식사)', k => fnOf(k) === 'prepPayMeal' || ['nqMeal', 'nqTreat'].includes(fnOf(k)) || (fnOf(k) === 'launchParty' && /seatUsed/.test(lineOf(k)))], ['재미', k => fnOf(k) === 'funBeat' && /FUN\.toys/.test(lineOf(k))], ['장비', k => /setEq/.test(lineOf(k))],
    ['물약과 마을', k => /potionCarry|outCost/.test(lineOf(k))], ['길드의 시설 (56절)', k => fnOf(k) === 'prepPayFac'], ['마을 가게와 여관 (55 · 56절)', k => fnOf(k) === 'prepPayTown']];
  const split = (obj, C) => { const o = Object.fromEntries(C.map(([n]) => [n, 0])); o['그 밖'] = 0; const other = {}; for (const k in obj) { const c = C.find(([, f]) => f(k)); const v = obj[k]; if (c) o[c[0]] += v; else { o['그 밖'] += v; other[fnOf(k)] = (other[fnOf(k)] || 0) + v; } } return { o, other }; };
  const sumB = (B, i) => Object.fromEntries(Object.entries(B).map(([k, v]) => [k, i == null ? v.reduce((a, b) => a + b, 0) : v[i]]));
  for (const [dir, C, key] of [['나간 돈', G_OUT, 'gOut'], ['들어온 돈', G_IN, 'gIn']]) {
    const names = C.map(([n]) => n).concat('그 밖');
    out.push('', `#### 45절 ${dir === '나간 돈' ? '①' : '②'} 금고에서 ${dir}의 갈래 (한 판 평균 · G)`, '', `| 봇 · 때 | ${names.join(' | ')} | 합 |`, '| --- |' + ' ---: |'.repeat(names.length + 1));
    for (const [k, nm] of BOTS) { const R = ALL[k], oth = {};
      for (const i of [0, 1, 2, 3, 4, 5, null]) { const per = R.map(r => split(sumB(r.M[key], i), C)), row = names.map(n => r0(A(per, p => p.o[n]))), tot = r0(A(per, p => Object.values(p.o).reduce((a, b) => a + b, 0)));
        if (i == null) per.forEach(p => { for (const f in p.other) oth[f] = (oth[f] || 0) + p.other[f] / R.length; });
        out.push(`| ${nm} · ${i == null ? '**72주 합**' : `${i * 12 + 1}~${i * 12 + 12}주`} | ${row.join(' | ')} | ${tot} |`); }
      out.push(`| ${nm} · 「그 밖」의 속 | ${Object.entries(oth).sort((a, b) => b[1] - a[1]).map(([f, v]) => `${f} ${r0(v)}`).join(' · ') || '—'} |`); }
  }
  out.push('', '#### 45절 ③ 모험가 한 사람의 살림 (72주 끝까지 남은 사람의 평균 · G · 「세 칸을 다 산 뒤」는 세 번째 칸을 산 뒤의 몫)', '', '| 봇 · 때 | 번 돈 | 그 가운데: ' + W_IN.map(([n]) => n).join(' · ') + ' · 그 밖 | 쓴 돈 | ' + W_OUT.map(([n]) => n).join(' | ') + ' | 그 밖 | 72주 끝 주머니 |', '| --- | ---: | --- | ---: |' + ' ---: |'.repeat(W_OUT.length + 2));
  for (const [k, nm] of BOTS) { const R = ALL[k], live = R.flatMap(r => Object.values(r.M.adv).filter(a => a.alive));
    for (const [lab, ki, ko] of [['모두', ['inB', 'inF'], ['outB', 'outF']], ['세 칸을 다 산 뒤', ['inF'], ['outF']]]) {
      const mix = (a, keys) => { const o = {}; keys.forEach(kk => { for (const f in a[kk]) o[f] = (o[f] || 0) + a[kk][f]; }); return o; };
      const I = live.map(a => split(mix(a, ki), W_IN)), O = live.map(a => split(mix(a, ko), W_OUT)), av = (L, n) => L.length ? L.reduce((t, p) => t + p.o[n], 0) / L.length : 0, tot = L => L.length ? L.reduce((t, p) => t + Object.values(p.o).reduce((a, b) => a + b, 0), 0) / L.length : 0;
      out.push(`| ${nm} · ${lab} | ${r0(tot(I))} | ${W_IN.map(([n]) => r0(av(I, n))).concat(r0(av(I, '그 밖'))).join(' · ')} | ${r0(tot(O))} | ${W_OUT.map(([n]) => r0(av(O, n))).join(' | ')} | ${r0(av(O, '그 밖'))} | ${lab === '모두' ? r0(live.reduce((t, a) => t + a.walletEnd, 0) / Math.max(1, live.length)) : ''} |`); }
    out.push(`| ${nm} · 세 칸을 다 산 사람 | ${fx(live.filter(a => a.buys.length >= 3).length / R.length)}명 / 남은 ${fx(live.length / R.length)}명 |  |  |` + ' |'.repeat(W_OUT.length + 2)); }
  { const SRCS = ['달마다 저절로', '의뢰를 해냄', '정착 모험가', '리퀘스트의 보상', '그 밖', '집이 모자라 잘림'];
    out.push('', `#### 47절 인구의 걸음${process.env.RES ? ` — 시험: town.residentAttach ${process.env.RES}` : ' (정착 애착 65 · 게임 그대로)'}`, '', '| 봇 | 12주마다의 평균 인구 (1~12 · … · 61~72주) | 72주 끝 | 길드가 E급이 된 주 (된 판) | 정착 모험가가 처음 생긴 주 (생긴 판) · 72주 끝의 정착 수 |', '| --- | --- | ---: | ---: | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], rw = R.filter(r => r.M.resW != null); out.push(`| ${nm} | ${[0, 1, 2, 3, 4, 5].map(i => r0(A(R, r => r.M.popWk[i]))).join(' · ')} | ${r0(A(R, r => r.popEnd))} | ${R.some(r => r.M.gradeW != null) ? fx(A(R, r => r.M.gradeW)) + '주' : '—'} (${R.filter(r => r.M.gradeW != null).length}) | ${rw.length ? fx(rw.reduce((t, r) => t + r.M.resW, 0) / rw.length) + '주' : '—'} (${rw.length}) · ${fx(A(R, r => r.M.resNow))}명 |`); }
    out.push('', '| 봇 | 인구가 오른 갈래 (72주 합 · 한 판): ' + SRCS.join(' · ') + ' | 그 밖의 속 | 인구 +10을 새로 붙인 리퀘스트 열 개 가운데 끝낸 수 |', '| --- | --- | --- | ---: |');
    for (const [k, nm] of BOTS) { const R = ALL[k], oth = {}; R.forEach(r => { for (const s in r.M.popSrc) if (!SRCS.includes(s)) oth[s] = (oth[s] || 0) + r.M.popSrc[s] / R.length; });
      out.push(`| ${nm} | ${SRCS.map(s => r0(A(R, r => r.M.popSrc[s] || 0))).join(' · ')} | ${Object.entries(oth).map(([s, v]) => `${s} ${r0(v)}`).join(' · ') || '—'} | ${fx(A(R, r => r.M.newPopReq || 0))} |`); } }
  out.push('', '#### 47절 테이블을 여는 리퀘스트 (「목수 조합 후원」 · 「목수 조합 두 번째 주문」)', '', '| 봇 | 후원을 끝낸 주 (끝낸 판) | 두 번째 주문을 끝낸 주 (끝낸 판) | 72주 끝에 놓은 테이블 |', '| --- | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], c = i => { const L = R.filter(r => r.M.tblReq[i] != null); return L.length ? `${fx(L.reduce((t, r) => t + r.M.tblReq[i], 0) / L.length)}주 (${L.length})` : `— (0)`; }; out.push(`| ${nm} | ${c(0)} | ${c(1)} | ${fx(A(R, r => r.M.tables))} |`); }
  { out.push('', '#### 50절 선물 (한 판 72주 · s.stats.gift)', '', '| 봇 | 들어온 선물: 떠돌이 상단 · 희귀 상단 · 리퀘스트 · 보스 | 준 수 · 남은 수 | 선물로 오른 애착 · 능력치 (합) | 한 사람이 받은 수 (남은 사람 평균 · 가장 많이) | 좋아하는 선물이 알려진 사람 | 희귀 상단이 온 횟수 (첫 주 · 그때 금고) |', '| --- | --- | --- | --- | --- | ---: | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k], gi = s => A(R, r => ((r.M.gift || {}).in || {})[s] || 0), rv = R.filter(r => r.M.rareV.length);
      out.push(`| ${nm} | ${['떠돌이 상단', '희귀 상단', '리퀘스트', '보스'].map(s => fx(gi(s))).join(' · ')} | ${fx(A(R, r => (r.M.gift || {}).given || 0))} · ${fx(A(R, r => r.M.giftLeft))} | ${fx(A(R, r => (r.M.gift || {}).attach || 0))} · ${fx(A(R, r => (r.M.gift || {}).stat || 0))} | ${fx(A(R, r => r.M.giftRecv.length ? r.M.giftRecv.reduce((x, y) => x + y, 0) / r.M.giftRecv.length : 0))} · ${fx(A(R, r => Math.max(0, ...r.M.giftRecv)))} | ${fx(A(R, r => r.M.likeKnown))}명 | ${fx(A(R, r => r.M.rareV.length))}번 (${rv.length ? fx(rv.reduce((x, r) => x + r.M.rareV[0].w, 0) / rv.length) + '주 · ' + r0(rv.reduce((x, r) => x + r.M.rareV[0].gold, 0) / rv.length) + 'G' : '—'} · 온 판 ${rv.length}) |`); }
    const ids = ['gift_honey', 'gift_flower', 'gift_tea', 'gift_flute', 'gift_book', 'gift_basket', 'gift_str', 'gift_dex', 'gift_int', 'gift_wis', 'gift_tec'];
    out.push('', '| 봇 | 물건마다 들어온 수 (꿀 과자 · 들꽃 · 차 · 피리 · 이야기책 · 바구니 · 힘 · 민첩 · 지력 · 정신 · 기교) |', '| --- | --- |');
    for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${ids.map(id => fx(A(R, r => ((r.M.gift || {}).inBy || {})[id] || 0))).join(' · ')} |`); } }
  out.push('', '#### 44절 ① 해낸 의뢰서 (12주마다 · 한 판 평균 · 「한 사람」= 남은 사람 한 명이 한 주에 해낸 장 · 함께 간 사람마다 셈)', '', '| 봇 | ' + [1, 2, 3, 4, 5, 6].map(i => `${(i - 1) * 12 + 1}~${i * 12}주 길드 · 한 사람`).join(' | ') + ' | 72주 합 |', '| --- |' + ' ---: |'.repeat(7));
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${[0, 1, 2, 3, 4, 5].map(i => `${fx(A(R, r => r.M.papers[i]))} · ${fx(A(R, r => r.M.advPapers[i] / Math.max(1, r.M.aliveW[i])), 2)}`).join(' | ')} | ${fx(A(R, r => r.M.papers.reduce((t, x) => t + x, 0)))} |`); }
}
{ const T = [180, 300, 500, 750, 1000], cell = (R, f) => { const v = R.map(f), ok = v.filter(x => x != null); return ok.length ? `${r1(ok.reduce((s, x) => s + x, 0) / ok.length)}주${ok.length < R.length ? ` (못 넘음 ${R.length - ok.length})` : ''}` : `— (못 넘음 ${R.length})`; };
  out.push('', '| 봇 | ' + T.map(v => `인구 ${v.toLocaleString()} 처음 넘은 주`).join(' | ') + ' | 「떠돌이 대장장이」를 끝낸 주 | 72주 끝의 인구 |', '| --- |' + T.map(() => ' ---: |').join('') + ' ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${T.map((_, i) => cell(R, r => r.popW[i])).join(' | ')} | ${cell(R, r => r.smithW)} | ${Math.round(avg(R, r => r.popEnd))} (${Math.round(Math.min(...R.map(r => r.popEnd)))} ~ ${Math.round(Math.max(...R.map(r => r.popEnd)))}) |`); }
  out.push('', '| 봇 | 만든 장비 (72주 · 한 판) | 공임에 쓴 돈 | 만들어 건넨 장비 | 모험가가 산 칸 · 쓴 돈 |', '| --- | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${r1(avg(R, r => r.craftN))}개 | ${Math.round(avg(R, r => r.craftG))}G | ${r1(avg(R, r => r.giftN))}칸 | ${r1(avg(R, r => r.buyN))}칸 · ${Math.round(avg(R, r => r.buyG))}G |`); }
  out.push('', '- 넘김 글 40절: 평균은 넘은 판만으로 셈 · (못 넘음 n) = 72주 안에 못 넘은 판의 수. 「주」는 게임의 주(0부터 센 g.week).'); }
console.log(out.join('\n'));
