'use strict';
// 살리기 재-2 · 재-3 (2026-12-08 계산기 · 재기만): 레벨업으로 저절로 오른 능력 · 금고에 들어온 돈 · 모험가 수 — 지금 / [임시] 안(레벨업의 능력 × 0.5)
//   node prototype/tools/dev/live_re2.js <씨앗> <lvMul 1|0.5> → JSON 한 줄. 레벨업의 능력만 재기 안에서 곱함(game_core.js의 글을 vm 안에서만 바꿈 · 파일은 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'game_core.js') { const old = 'for (let i = 0; i < 5; i++) a.stats[i] = Math.min(G.statCap, a.stats[i] + gr[i] * sm);'; if (src.split(old).length !== 2) throw new Error('레벨업 줄을 못 찾음');
    const o2 = 'const d = a.stats[i] - b;'; if (src.split(o2).length !== 2) throw new Error('statGain 줄을 못 찾음'); src = src.replace(o2, o2 + ' (a.__sg = a.__sg || [0, 0, 0, 0, 0])[i] += d;');
    src = src.replace(old, 'for (let i = 0; i < 5; i++) { const b0 = a.stats[i]; a.stats[i] = Math.min(G.statCap, a.stats[i] + gr[i] * sm * (s.__lvMul || 1)); const L = (a.__lvg = a.__lvg || [0, 0, 0, 0, 0, 0]); L[i] += a.stats[i] - b0; L[5] += a.stats[i] - b0; }'); }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2], MUL = +(process.argv[3] || 1);
const D = Sim.defaults();   // 고비의 점수(growth,mileAuto)는 사람의 새 게임처럼 0 — 나눌 점수로 쌓임(a.pts)
 D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
const g = Gm.newGame(D, seed); g.__lvMul = MUL; Gm.autoPlace(g, true);
const o = { seed, mul: MUL, inflow: { w1_18: 0, w5_24: 0 }, gold: {}, advs: {}, lv: {}, smith: null, endW: null, dummy: null, car: 0 };
let g0 = g.gold;
const snap = W => { const A = g.advs.filter(a => a.alive); o.gold[W] = Math.round(g.gold); o.advs[W] = A.length;
  o.lv[W] = { main: +A.reduce((t, a) => t + ((a.__lvg || [])[a.core] || 0), 0).toFixed(2), sum: +A.reduce((t, a) => t + ((a.__lvg || [])[5] || 0), 0).toFixed(2), first: (() => { const a = g.advs.find(x => x.id === g.tutR.wid); return a ? { lv: a.lv, main: +(((a.__lvg || [])[a.core]) || 0).toFixed(2), sum: +(((a.__lvg || [])[5]) || 0).toFixed(2), tot: +(a.stats[a.core] - (a.st0 ? a.st0[a.core] : a.stats[a.core])).toFixed(2), sg: +(((a.__sg || [])[a.core]) || 0).toFixed(2), pts: a.pts || 0 } : null; })(), tot: +A.reduce((t, a) => t + (a.st0 ? a.stats[a.core] - a.st0[a.core] : 0), 0).toFixed(2), gifts: (g.giftLog || []).length, sg: +A.reduce((t, a) => t + (((a.__sg || [])[a.core]) || 0), 0).toFixed(2), pts: A.reduce((t, a) => t + (a.pts || 0), 0), lvs: A.map(a => a.lv) }; };
for (let w = 0; w < 24; w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); const d = g.gold - g0; if (d > 0) { if (g.week < 18) o.inflow.w1_18 += d; if (g.week >= 4) o.inflow.w5_24 += d; } g0 = g.gold; if (o.endW == null && g.tutR && g.tutR.end) o.endW = g.week + 1; }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); { const d = g.gold - g0; if (d > 0) { if (g.week <= 18) o.inflow.w1_18 += d; if (g.week >= 4) o.inflow.w5_24 += d; } g0 = g.gold; }
  if (o.smith == null && (g.townUnlock || {}).smith) o.smith = g.week;
  if (o.dummy == null && ((g.deco || {}).dummy || Object.values(g.placed || {}).some(p => p && p.id === 'dummy'))) o.dummy = g.week;
  if (w === 17) snap(18); if (w === 23) snap(24);
}
o.inflow.w1_18 = Math.round(o.inflow.w1_18); o.inflow.w5_24 = Math.round(o.inflow.w5_24);
console.log(JSON.stringify(o));
