'use strict';
// 살리기 재-7 (2026-12-08 계산기 · 재기만): 레벨마다 나눌 점수 3점인 판 — 레벨업의 주 능력 몫 −1 · 고비 끔 · 레벨마다 3점(봇이 곧바로 씀: main = 모두 주 능력 / even = 다섯에 고루)
//   node prototype/tools/dev/live_re7.js <씨앗> <now|main|even> <goBeats 0|14> → JSON 한 줄. now = 지금의 판(고비의 점수를 주 능력에 · mileAuto 1). 규칙은 vm 안에서만 바꿈(파일은 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) {
  let src = fs.readFileSync(path.join(JS, f), 'utf8');
  if (f === 'game_core.js') { const old = 'for (let i = 0; i < 5; i++) a.stats[i] = Math.min(G.statCap, a.stats[i] + gr[i] * sm);'; if (src.split(old).length !== 2) throw new Error('레벨업 줄을 못 찾음');
    src = src.replace(old, `for (let i = 0; i < 5; i++) { let v = gr[i] * sm; if (s.__p7 && i === a.core) v = Math.max(0, v - 1); a.stats[i] = Math.min(G.statCap, a.stats[i] + v); }
      (s.__lvT = s.__lvT || []).push(s.tick); a.__lvN = (a.__lvN || 0) + 1;
      if (s.__p7) { const b0 = a.stats[a.core]; if (s.__p7 === 'main') a.stats[a.core] = Math.min(G.statCap, a.stats[a.core] + 3); else for (let i = 0; i < 5; i++) a.stats[i] = Math.min(G.statCap, a.stats[i] + 0.6); a.__pg = (a.__pg || 0) + (a.stats[a.core] - b0); a.__pAll = (a.__pAll || 0) + 3; }`); }
  vm.runInContext(src, ctx, { filename: f });
}
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2], MODE = process.argv[3] || 'now', GO = +(process.argv[4] || 0);
const D = Sim.defaults(); D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
D.quest = Object.assign({}, D.quest, { goBeats: GO });
if (MODE === 'now') D.growth = Object.assign({}, D.growth, { mileAuto: 1 }); else D.growth = Object.assign({}, D.growth, { mileLv: [], milePts: [] });
const g = Gm.newGame(D, seed); if (MODE !== 'now') g.__p7 = MODE; Gm.autoPlace(g, true);
const o = { seed, mode: MODE, go: GO, endW: null, at: {} }; let g0 = g.gold, inflow = 0, c0 = null;
const snap = W => { const A = g.advs.filter(a => a.alive), T = (g.__lvT || []).filter(t => t >= (o.endTick || 0) && t < W * BW), gaps = []; let prev = o.endTick || 0; for (const t of T) { gaps.push(t - prev); prev = t; } gaps.push(W * BW - prev);
  const C = g.stats; o.at[W] = { advs: A.length, lvN: +(A.reduce((t, a) => t + (a.lv - 1), 0) / A.length).toFixed(2), lvEv: T.length, gapMed: gaps.length ? gaps.slice().sort((x, y) => x - y)[Math.floor(gaps.length / 2)] : null, gapMax: gaps.length ? Math.max(...gaps) : null,
    main: +A.reduce((t, a) => t + a.stats[a.core], 0).toFixed(1), five: +A.reduce((t, a) => t + a.stats.reduce((x, y) => x + y, 0), 0).toFixed(1), mainGrow: +A.reduce((t, a) => t + a.stats[a.core] - a.st0[a.core], 0).toFixed(1), pg: +A.reduce((t, a) => t + (a.__pg || 0), 0).toFixed(1),
    fightN: (C.combat || 0) - c0[0], fightOk: (C.combatWin || 0) - c0[1], inflow: Math.round(inflow), gold: Math.round(g.gold), done: (C.done || 0) - c0[2] }; };
for (let w = 0; w < 24; w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (o.endW == null && g.tutR && g.tutR.end) { o.endW = g.week + 1; o.endTick = g.tick; c0 = [g.stats.combat || 0, g.stats.combatWin || 0, g.stats.done || 0]; inflow = 0; } const d = g.gold - g0; if (d > 0 && o.endW != null) inflow += d; g0 = g.gold; }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); { const d = g.gold - g0; if (d > 0 && o.endW != null) inflow += d; g0 = g.gold; }
  if (w === 17) snap(18); if (w === 23) snap(24);
}
console.log(JSON.stringify(o));
