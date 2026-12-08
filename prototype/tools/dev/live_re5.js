'use strict';
// 살리기 재-5 (2026-12-08 계산기 · 재기만): 게시판의 F급 「일 칸만 있는 의뢰」 — 칸마다 amt · 능력 합 · 걸음, 그리고 일 칸의 amt × 1 · 2 · 4에서 그 칸의 능력 +0 · 3 · 6 · 10의 시간 (5주 · 첫 모험가 혼자)
//   node prototype/tools/dev/live_re5.js <씨앗> → JSON 한 줄 (스무 판: seq 7000 7019 | xargs -P 2 -I{} sh -c 'node prototype/tools/dev/live_re5.js {} > r{}.json'). 사람의 새 게임과 같은 설정(tut on 1 · auto 1 · seq 1 · req.nw 1 · adv.startCount 0) · 판을 미는 손은 경영 봇
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2];
const D = Sim.defaults(); D.growth.mileAuto = 1; D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
const WID = g.tutR.wid, snaps = {}, reqs = [], seen = new Set();
const idle = s => { const a = s.advs.find(x => x.id === WID); return a && a.alive && a.state === 'town' && a.sub !== 'prep' && !s.active.some(x => x.party.includes(WID)); };
const scanReq = () => { for (const r of ((g.req || {}).open || [])) if (!r.tut && !seen.has(r.id) && reqs.length < 5 && g.tutR.end) { seen.add(r.id); reqs.push(JSON.parse(JSON.stringify(r))); } };
for (let w = 0; w < 6 && !snaps[5]; w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); scanReq();
    for (const W of [5, 9]) if (!snaps[W] && g.week >= W - 1 && g.tutR.end && idle(g)) snaps[W] = { s: Gm.serialize(g), week: g.week + 1, tick: g.tick, board: g.board.filter(q => q.nw && q.g === 0 && q.only == null).map(q => q.id) }; }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
}
const MULS = [1, 2, 4], ADDS = [0, 3, 6, 10];
function run(snap, qid, mul, add) {
  const s = Gm.deserialize(snap.s), a = s.advs.find(x => x.id === WID); s._noLog = true;
  a.eq = [-1, -1, -1]; a.hp = a.hpMax;
  const q = s.board.find(z => z.id === qid); if (!q) return null;
  const stats = [...new Set(q.nodes.filter(c => c.k === 'W').map(c => c.stat))]; for (const i of stats) if (add) Gm.statGain(s, a, i, add);   // 「그 능력」 = 그 의뢰의 일 칸이 쓰는 능력
  for (const c of q.nodes) if (c.k === 'W') c.amt *= mul;
  const cells = q.nodes.map(c => c.k === 'W' ? { k: 'W', stat: c.stat, amt: c.amt, sum: +a.stats[c.stat].toFixed(1), steps: Math.ceil(c.amt / a.stats[c.stat]) } : { k: c.k, amt: c.amt });
  Gm.nqLaunchT(s, q, [a]); s.board = s.board.filter(z => z !== q);
  const x = s.active.find(z => z.q === q); if (!x) return { err: 'nolaunch' };
  const t0 = s.tick; let wb = 0;
  for (let b = 0; b < 70 * 8 && !x.end; b++) { if (x.cs && x.cs.k === 'W') wb++; Gm.stepBeat(s); }
  return { qid, name: q.name, mul, add, cells, ok: !!x.ok, why: x.why, beats: s.tick - t0, work: wb, main: a.core, wstat: stats };
}
const out = { seed, rows: [] }; const S = snaps[5];
if (S) { const s0 = Gm.deserialize(S.s); const ids = S.board.filter(id => { const q = s0.board.find(z => z.id === id); return q && q.nodes.every(c => c.k !== 'M'); });
  for (const id of ids) for (const m of MULS) for (const ad of ADDS) { const r = run(S, id, m, ad); if (r) out.rows.push(r); } }
console.log(JSON.stringify(out));
