'use strict';
// 살리기 재-4 (2026-12-08 계산기 · 재기만): 튜토리얼 뒤 스무 주의 선물 — 리퀘스트가 준 것 · 상단에서 산 것 · 해낸 리퀘스트
//   node prototype/tools/dev/live_re4.js <씨앗> → JSON 한 줄 (giftAdd · 리퀘스트의 끝을 vm 안에서만 적음 · 파일은 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
const rep = (src, old, add) => { if (src.split(old).length !== 2) throw new Error('못 찾음: ' + old.slice(0, 40)); return src.replace(old, old + add); };
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'game_core.js') {
    src = rep(src, "function giftAdd(s, id, n, src) {", " if (giftOf(id) && n) (s.__gl = s.__gl || []).push([s.week, id, n, src]);");
    src = rep(src, "const dn = R.done[d.id]; R.done[d.id] = { week: s.week, n: (dn ? dn.n : 0) + 1 };", " (s.__rd = s.__rd || []).push([s.week, d.id, d.type, giftGot.length]);");
  }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2];
const D = Sim.defaults(); D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
let endW = null, opened = [], seen = new Set();
for (let w = 0; w < 40 && !(endW != null && g.week >= endW + 20); w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (endW == null && g.tutR && g.tutR.end) endW = g.week;
    if (endW != null) for (const r of ((g.req || {}).open || [])) if (!r.tut && !seen.has(r.key)) { seen.add(r.key); opened.push([g.week, r.key]); } }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
}
const W0 = endW, W1 = endW + 20, inW = w => w >= W0 && w < W1;
console.log(JSON.stringify({ seed, endW: endW + 1, gifts: (g.__gl || []).filter(x => inW(x[0])), reqDone: (g.__rd || []).filter(x => inW(x[0])), opened: opened.filter(x => inW(x[0])), allGifts: (g.__gl || []) }));
