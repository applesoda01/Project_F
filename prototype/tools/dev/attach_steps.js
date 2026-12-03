'use strict';
// 애착의 칸(60 바람 · 80 정착)에 닿는 주와 사람 수를 식당(meal,order 0 · 1)마다 잼 (2026-12-03 아키 · 재료 21장) — 재기만
//   node prototype/tools/dev/attach_steps.js      (경영 · 마음 봇 · 30판 · 72주 · 씨앗 7000 · 2분쯤)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, N = 30, WEEKS = 72, BW = 70;
const avg = a => a.length ? a.reduce((t, c) => t + c, 0) / a.length : NaN, r1 = v => isNaN(v) ? '—' : v.toFixed(1);
for (const KIND of ['manage', 'heart']) for (const order of [0, 1]) {
  const f60 = [], f80 = [], n60 = { 24: [], 48: [], 72: [] }, n80 = { 24: [], 48: [], 72: [] }, att = { 24: [], 48: [], 72: [] }, left = [];
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.growth.mileAuto = 1; D.meal = Object.assign({}, D.meal, { order }); const g = Gm.newGame(D, 7000 + i); Gm.autoPlace(g, true); let a60 = null, a80 = null;
    for (let w = 0; w < WEEKS; w++) {
      Gm.botStep(g, KIND); const end = (Math.floor(g.tick / BW) + 1) * BW; while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      const L = g.advs.filter(a => a.alive && !a.left); if (a60 == null && L.some(a => a.attach >= 60)) a60 = w + 1; if (a80 == null && L.some(a => a.attach >= 80)) a80 = w + 1;
      if (n60[w + 1]) { n60[w + 1].push(L.filter(a => a.attach >= 60).length); n80[w + 1].push(L.filter(a => a.attach >= 80).length); att[w + 1].push(avg(L.map(a => a.attach))); }
    }
    if (a60 != null) f60.push(a60); if (a80 != null) f80.push(a80); left.push(g.advs.filter(a => a.left).length);
  }
  console.log(`${KIND} order ${order} | 처음 60: ${r1(avg(f60))}주 (${f60.length}판) · 처음 80: ${r1(avg(f80))}주 (${f80.length}판) | 60 이상 24·48·72주: ${[24, 48, 72].map(k => r1(avg(n60[k]))).join(' · ')} | 80 이상: ${[24, 48, 72].map(k => r1(avg(n80[k]))).join(' · ')} | 애착 평균: ${[24, 48, 72].map(k => r1(avg(att[k]))).join(' · ')} | 떠난 사람 ${r1(avg(left))}`);
}
