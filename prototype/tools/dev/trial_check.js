// 65절 바 (2026-12-02 · 35-3): 승급 시험의 기준 — 봇 판에서 실제로 Lv 10이 된 사람(처음 Lv 10이 된 때의 주력)의 「준비 없이」 예상 승률로 trial,r을 고름
//   node prototype/tools/dev/trial_check.js [판 수=100] [주=96] [첫 씨앗=7000] [봇=heart,manage]
//   예상 승률 = 게임의 successP(그 사람 혼자 · 시험 종이와 같은 모양: 주력 하나 · F급 · 조사)를 r마다 — 게임의 규칙 · 값은 그대로
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;
const N = +(process.argv[2] || 100), WEEKS = +(process.argv[3] || 96), SEED0 = +(process.argv[4] || 7000), KINDS = (process.argv[5] || 'heart,manage').split(','), BW = 70;
const RS = []; for (let r = 40; r <= 90; r++) RS.push(r);
const out = [];
for (const kind of KINDS) {
  const P = [];
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, SEED0 + i); Gm.autoPlace(g, true); const seen = new Set();
    for (let w = 0; w < WEEKS; w++) {
      Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      for (const a of g.advs) if (a.alive && a.lv >= 10 && !seen.has(a.id)) { seen.add(a.id);
        P.push({ w: g.week, core: Gm.finalStat(g, a, a.core), trained: (a.trainDone || 0) > 0, p: RS.map(r => Gm.successP(g, [a], { g: 0, type: 2, req: [a.core], r })) }); }
    }
  }
  out.push({ kind, P });
}
const avg = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : NaN, pc = x => isNaN(x) ? '—' : Math.round(x * 100) + '%';
const ALL = out.flatMap(o => o.P), best = RS.map((r, k) => ({ r, p: avg(ALL.map(x => x.p[k])) })).sort((a, b) => Math.abs(a.p - 0.6) - Math.abs(b.p - 0.6))[0];
console.log(`Lv 10이 된 사람: ${out.map(o => `${o.kind} ${o.P.length}명 (${N}판 · 처음 Lv 10이 된 주 ${avg(o.P.map(x => x.w)).toFixed(1)} · 주력 ${avg(o.P.map(x => x.core)).toFixed(1)} · 수행을 받은 사람 ${o.P.filter(x => x.trained).length}명)`).join(' / ')}`);
console.log(`합쳐서 ${ALL.length}명 · 주력 평균 ${avg(ALL.map(x => x.core)).toFixed(1)} (${Math.min(...ALL.map(x => x.core)).toFixed(1)} ~ ${Math.max(...ALL.map(x => x.core)).toFixed(1)}) → 「준비 없이 60%」에 가장 가까운 r = ${best.r} (${pc(best.p)})`);
console.log('| r | ' + out.map(o => o.kind).join(' | ') + ' | 합쳐서 | 수행을 받은 사람 |');
for (const r of [best.r - 3, best.r - 2, best.r - 1, best.r, best.r + 1, best.r + 2, best.r + 3, 49]) { const k = RS.indexOf(r); if (k < 0) continue; const T = ALL.filter(x => x.trained);
  console.log(`| ${r} | ${out.map(o => pc(avg(o.P.map(x => x.p[k])))).join(' | ')} | ${pc(avg(ALL.map(x => x.p[k])))} | ${pc(avg(T.map(x => x.p[k])))} (${T.length}명) |`); }
