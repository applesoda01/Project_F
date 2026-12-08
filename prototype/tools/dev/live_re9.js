'use strict';
// 살리기 재-9 (2026-12-08 계산기 · 재기만): 봇이 보낸 게시판의 「일 칸이 있는 의뢰」마다 일 칸의 비 = 파티의 그 능력 합 ÷ 칸의 amt (그대로 · 한 사람에게 +3 · +6)
//   node prototype/tools/dev/live_re9.js <씨앗> → JSON 한 줄. nqLaunch의 첫머리에 적는 줄을 vm 안에서만 넣음(파일은 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'game_core.js') { const old = 'function nqLaunch(s, q, party, o) {'; if (src.split(old).length !== 2) throw new Error('nqLaunch를 못 찾음');
    src = src.replace(old, old + ` if (q && q.nw && q.rq == null && q.boss == null && q.nodes.some(c => c.k === 'W')) { const W = q.nodes.filter(c => c.k === 'W').map(c => { const sm = party.reduce((t, a) => t + (a.stats[c.stat] || 0), 0); return [+(sm / c.amt).toFixed(4), +((sm + 3) / c.amt).toFixed(4), +((sm + 6) / c.amt).toFixed(4), c.amt, c.stat]; }); (s.__r9 = s.__r9 || []).push([s.week, party.length, q.reward, W]); }`); }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2];
const D = Sim.defaults(); D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
let endW = null, g0 = g.gold, inflow = 0;
for (let w = 0; w < 40 && !(endW != null && g.week >= endW + 20); w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (endW == null && g.tutR && g.tutR.end) { endW = g.week; g.__r9 = []; } const d = g.gold - g0; if (d > 0 && endW != null) inflow += d; g0 = g.gold; }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); const d = g.gold - g0; if (d > 0 && endW != null) inflow += d; g0 = g.gold;
}
console.log(JSON.stringify({ seed, endW: endW + 1, inflow: Math.round(inflow), q: (g.__r9 || []).filter(x => x[0] < endW + 20).map(x => [x[0] - endW + 1, x[1], x[2], x[3]]) }));
