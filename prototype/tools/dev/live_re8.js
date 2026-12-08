'use strict';
// 살리기 재-8 (2026-12-08 계산기 · 재기만): 조건을 낮춘 싸움 리퀘스트 둘(bat02: done=don01만 · bat03: done=del01만)이 열리는 주 ·
//   열린 박자에 주 능력이 높은 사람들로(bat02 1 · 2명 / bat03 2 · 3명) 몸 그대로 / 주 능력 +3 / +6 · 몬스터 × 1 · 1.25 · 1.5 — 해내는 몫 · 걸음 · 잃는 체력 · 졌을 때 · 어림(rqEstTag의 가름) · handEst의 win
//   node prototype/tools/dev/live_re8.js <씨앗> [hand 0|1] → JSON 한 줄. 조건은 data_gen.js의 글을 vm 안에서만 바꿈(파일 · 표는 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
const COND = [['"cond":[["done","=","f_req_don01",1],["trust",">=",60,1]]', '"cond":[["done","=","f_req_don01",1]]'], ['"cond":[["done","=","f_req_del01",1],["lv",">=",5,2]]', '"cond":[["done","=","f_req_del01",1]]']];
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'data_gen.js') for (const [a, b] of COND) { if (src.split(a).length !== 2) throw new Error('조건을 못 찾음 ' + a); src = src.replace(a, b); }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2], HAND = +(process.argv[3] || 0);
const D = Sim.defaults(); D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
if (HAND) D.hand = Object.assign({}, D.hand, { on: 1 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
const freeOf = s => s.advs.filter(a => a.alive && a.state === 'town' && !a.train && !s.active.some(x => x.party.includes(a.id)));
const KEYS = { f_req_bat02: [1, 2], f_req_bat03: [2, 3] }, snaps = {}; let endW = null;
for (let w = 0; w < 40 && !(endW != null && g.week >= endW + 20); w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (endW == null && g.tutR && g.tutR.end) endW = g.week;
    if (endW != null) for (const r of ((g.req || {}).open || [])) if (KEYS[r.key] && r.state === 'open') { const S = snaps[r.key] = snaps[r.key] || { rid: r.id, week: g.week - endW + 1, tick: g.tick, byN: {} }, nf = freeOf(g).length;
      for (const n of KEYS[r.key]) if (!S.byN[n] && nf >= n) S.byN[n] = { s: Gm.serialize(g), wait: +((g.tick - S.tick) * 30 / 70).toFixed(1) }; } }   // 열린 뒤 그 수만큼 길드에 있게 된 첫 박자
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
}
const ST = { ok: 0, tight: 1, hard: 2, late: 3, crit: 4 }, ST_N = ['순조', '빠듯', '고전', '늦음', '위급'];
function tagOf(s, r, q, party) {   // ui.js rqEstTag와 같은 가름 (어림의 q는 몬스터를 바꾼 그 종이)
  if (r.sure || r.tut) return 'ok';
  const e = Gm.nqEstWith(s, q, Gm.reqSorted(party)), est = Gm.stepsToBeats(s, e.beats), dead = e.dead || 70, eN = e.eN || {};
  const hp = eN.down ? 2 : eN.low != null && eN.low < 0.3 ? 2 : eN.low != null && eN.low < 0.5 ? 1 : 0, tm = est > dead ? 2 : est >= dead * 0.8 ? 1 : 0;
  return Math.max(hp, tm) === 0 ? 'ok' : hp >= tm ? (hp === 2 ? 'crit' : 'hard') : (tm === 2 ? 'late' : 'tight');
}
function run(S0, key, n, add, mul) {
  const S = { s: S0.byN[n].s, rid: S0.rid }; const s = Gm.deserialize(S.s); s._noLog = true; const r = s.req.open.find(x => x.id === S.rid); if (!r) return { err: 'nor' };
  const free = freeOf(s).sort((x, y) => y.stats[y.core] - x.stats[x.core]);
  if (free.length < n) return { key, n, add, mul, short: free.length };
  const party = free.slice(0, n); for (const a of party) if (add) Gm.statGain(s, a, a.core, add);
  let hw = null; if (mul === 1) { const H = (Gm.handEst ? Gm.handEst(s, party[0].id) : []).find(e => e.id === r.id); hw = H ? H.win : null; }
  const q = Gm.reqQuestNw(s, r, false);
  if (mul !== 1) { const mx = q.mx || {}; for (const c of q.nodes) if (c.k === 'M') { if (mx[c.mon]) { if (!mx[c.mon]._m) { mx[c.mon].h *= mul; mx[c.mon].a *= mul; mx[c.mon]._m = 1; } } else { const k = c.mon + '@x' + mul; mx[k] = mx[k] || { b: c.mon, h: mul, a: mul }; c.mon = k; } } q.mx = mx; }
  const tag = tagOf(s, r, q, party);
  const tr0 = JSON.stringify(s.trust || (s.req && s.req.trust) || null), g0 = s.gold, f0 = s.fame || 0;
  r.state = 'active'; r.qid = q.id; r.party = party.map(a => a.id); Gm.nqLaunchT(s, q, party);
  const x = s.active.find(z => z.q === q); if (!x) return { err: 'nolaunch' };
  const t0 = s.tick; let minHp = 1;
  for (let b = 0; b < 70 * 4 && !x.end; b++) { Gm.stepBeat(s); const P = x.cs && x.cs.k === 'M' && x.cs.st ? x.cs.st.P : null; for (const a of party) { const u = P && P.find(z => z.id === a.id), v = u ? u.hp / Math.max(1, u.maxHp) : a.hp / Math.max(1, a.hpMax); if (v < minHp) minHp = v; } }
  const r2 = s.req.open.find(y => y.id === S.rid);
  return { key, n, add, mul, ok: !!x.ok, why: x.why, sec: +((s.tick - t0) * 30 / 70).toFixed(1), lost: +(1 - minHp).toFixed(3), tag, hw,
    inj: party.map(a => a.state === 'injured' ? (a.until - s.week) : 0), back: r2 ? r2.state : 'gone', fails: r2 ? (r2.fails || 0) : null, trust: [tr0, JSON.stringify(s.trust || (s.req && s.req.trust) || null)], fame: +((s.fame || 0) - f0).toFixed(1) };
}
const out = { seed, hand: HAND, endW: endW + 1, open: {}, wait: {}, rows: [] };
for (const key in KEYS) { const S = snaps[key]; out.open[key] = S ? S.week : null; if (!S) continue; out.wait[key] = Object.fromEntries(Object.entries(S.byN).map(([n, v]) => [n, v.wait]));
  for (const n of KEYS[key]) if (S.byN[n]) for (const mul of [1, 1.25, 1.5]) for (const add of [0, 3, 6]) { if (HAND && mul !== 1) continue; out.rows.push(run(S, key, n, add, mul)); } }
console.log(JSON.stringify(out));
