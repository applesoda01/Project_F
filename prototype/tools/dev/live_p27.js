'use strict';
// P-27 (2026-12-08 계산기 · 재기만 · 맡긴 것 M-23): 재-8의 「우물 속 끈적한 손님」(bat02)을 혼자 보낸 판 — 보낼 때 그 몬스터가 길드가 만난 적 있는 것이었나(s.seen.mon) ·
//   「만난 것」으로 바꿔 어림(rqEstTag의 가름 · handEst의 win)을 다시 내면 · 실제와 맞는가. 그리고 튜토리얼 뒤 스무 주에 「처음 보는 몬스터가 있는 줄」이 얼마나 잦은가(봇이 보낸 의뢰 · 주마다 게시판)
//   node prototype/tools/dev/live_p27.js <씨앗> → JSON 한 줄. 재-8과 같은 판(조건은 data_gen.js의 글을 vm 안에서만 바꿈 · nqLaunch 첫머리에 적는 줄을 vm 안에서만 넣음)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
const COND = [['"cond":[["done","=","f_req_don01",1],["trust",">=",60,1]]', '"cond":[["done","=","f_req_don01",1]]'], ['"cond":[["done","=","f_req_del01",1],["lv",">=",5,2]]', '"cond":[["done","=","f_req_del01",1]]']];
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'data_gen.js') for (const [a, b] of COND) { if (src.split(a).length !== 2) throw new Error('조건을 못 찾음 ' + a); src = src.replace(a, b); }
  if (f === 'game_core.js') { const old = 'function nqLaunch(s, q, party, o) {'; if (src.split(old).length !== 2) throw new Error('nqLaunch를 못 찾음');
    src = src.replace(old, old + ` if (q && q.nw && q.nodes.some(c => c.k === 'M')) { const sn = (s.seen && s.seen.mon) || {}; (s.__p27 = s.__p27 || []).push([s.week, q.rq != null ? 'r' : 'b', q.nodes.filter(c => c.k === 'M').map(c => c.mon).filter(k => !sn[k]).length, q.nodes.filter(c => c.k === 'M').length]); }`); }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2], HAND = +(process.argv[3] || 0);
const D = Sim.defaults(); D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
if (HAND) D.hand = Object.assign({}, D.hand, { on: 1 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
const freeOf = s => s.advs.filter(a => a.alive && a.state === 'town' && !a.train && !s.active.some(x => x.party.includes(a.id)));
const KEYS = { f_req_bat02: [1] }, snaps = {}; let endW = null;
for (let w = 0; w < 40 && !(endW != null && g.week >= endW + 20); w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (endW == null && g.tutR && g.tutR.end) endW = g.week;
    if (endW != null) for (const r of ((g.req || {}).open || [])) if (KEYS[r.key] && r.state === 'open') { const S = snaps[r.key] = snaps[r.key] || { rid: r.id, week: g.week - endW + 1, tick: g.tick, byN: {} }, nf = freeOf(g).length;
      for (const n of KEYS[r.key]) if (!S.byN[n] && nf >= n) S.byN[n] = { s: Gm.serialize(g), wait: +((g.tick - S.tick) * 30 / 70).toFixed(1) }; } }   // 열린 뒤 그 수만큼 길드에 있게 된 첫 박자
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
  if (endW != null) { const sn = (g.seen && g.seen.mon) || {}, B = g.board.filter(q => q.nw && q.nodes.some(c => c.k === 'M')); (g.__bd = g.__bd || []).push([g.week - endW + 1, B.length, B.filter(q => q.nodes.some(c => c.k === 'M' && !sn[c.mon])).length]); }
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
  const MK = [...new Set(q.nodes.filter(c => c.k === 'M').map(c => c.mon))], sn0 = (s.seen && s.seen.mon) || {}, seen = MK.map(k => !!sn0[k]);
  let tagSeen = null, hwSeen = null;
  { const s2 = Gm.deserialize(S.s); s2._noLog = true; const r2 = s2.req.open.find(x => x.id === S.rid), p2 = party.map(a => s2.advs.find(b => b.id === a.id)); for (const a of p2) if (add) Gm.statGain(s2, a, a.core, add);
    s2.seen = s2.seen || { mon: {}, trap: {} }; s2.seen.mon = s2.seen.mon || {}; for (const k of MK) s2.seen.mon[k] = true; const q2 = Gm.reqQuestNw(s2, r2, true);
    tagSeen = tagOf(s2, r2, q2, p2); const H2 = (Gm.handEst ? Gm.handEst(s2, p2[0].id) : []).find(e => e.id === r2.id); hwSeen = H2 ? H2.win : null; }
  const tr0 = JSON.stringify(s.trust || (s.req && s.req.trust) || null), g0 = s.gold, f0 = s.fame || 0;
  r.state = 'active'; r.qid = q.id; r.party = party.map(a => a.id); Gm.nqLaunchT(s, q, party);
  const x = s.active.find(z => z.q === q); if (!x) return { err: 'nolaunch' };
  const t0 = s.tick; let minHp = 1;
  for (let b = 0; b < 70 * 4 && !x.end; b++) { Gm.stepBeat(s); const P = x.cs && x.cs.k === 'M' && x.cs.st ? x.cs.st.P : null; for (const a of party) { const u = P && P.find(z => z.id === a.id), v = u ? u.hp / Math.max(1, u.maxHp) : a.hp / Math.max(1, a.hpMax); if (v < minHp) minHp = v; } }
  const r2 = s.req.open.find(y => y.id === S.rid);
  return { key, n, add, mul, MK, seen, tagSeen, hwSeen, ok: !!x.ok, why: x.why, sec: +((s.tick - t0) * 30 / 70).toFixed(1), lost: +(1 - minHp).toFixed(3), tag, hw,
    inj: party.map(a => a.state === 'injured' ? (a.until - s.week) : 0), back: r2 ? r2.state : 'gone', fails: r2 ? (r2.fails || 0) : null, trust: [tr0, JSON.stringify(s.trust || (s.req && s.req.trust) || null)], fame: +((s.fame || 0) - f0).toFixed(1) };
}
const out = { seed, hand: HAND, endW: endW + 1, open: {}, wait: {}, rows: [] };
for (const key in KEYS) { const S = snaps[key]; out.open[key] = S ? S.week : null; if (!S) continue; out.wait[key] = Object.fromEntries(Object.entries(S.byN).map(([n, v]) => [n, v.wait]));
  for (const n of KEYS[key]) if (S.byN[n]) for (const add of [0, 3, 6]) out.rows.push(run(S, key, n, add, 1)); }
out.launch = (g.__p27 || []).filter(x => endW != null && x[0] >= endW && x[0] < endW + 20).map(x => [x[0] - endW + 1, x[1], x[2], x[3]]); out.board = (g.__bd || []).filter(x => x[0] <= 20);
console.log(JSON.stringify(out));
