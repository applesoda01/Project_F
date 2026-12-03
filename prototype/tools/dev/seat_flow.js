'use strict';
// 자리(테이블 세트 · 벤치)와 한 주에 쓴 자리를 12주 묶음마다 잼 (2026-12-03 아키 · 재료 21-2) — 재기만
//   node prototype/tools/dev/seat_flow.js [판 수=20]      (경영 · 마음 봇 · 72주 · 씨앗 7000 · 1분쯤)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, N = +(process.argv[2] || 20), WEEKS = 72, BW = 70, NB = 6;
const r1 = v => v.toFixed(1);
for (const KIND of ['manage', 'heart']) {
  const T = Array(NB).fill(0), S = Array(NB).fill(0), U = Array(NB).fill(0), F = Array(NB).fill(0), G = Array(NB).fill(0), CAP = Array(NB).fill(0), FA = Array(NB).fill(0), FC = Array(NB).fill(0);
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, 7000 + i); Gm.autoPlace(g, true); let fullPrev = 0;
    for (let w = 0; w < WEEKS; w++) { const b = Math.floor(w / 12);
      Gm.botStep(g, KIND); const end = (Math.floor(g.tick / BW) + 1) * BW; while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      const tb = g.place.items.filter(it => it.id === 'table').length; T[b] += tb; S[b] += Gm.seatsOf ? Gm.seatsOf(g) : tb * 2; U[b] += g.seatUsed || 0; G[b] += g.gold; CAP[b] += (g.unlock || {}).table || 2;
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
    }
    const ps = (g.stats.prep || {}), why = (ps.why || {}); FA[5] += ((why.meal || {}).full || 0); FC[5] += (g.stats.custFull || 0);
  }
  const f = A => A.map(v => r1(v / N / 12).padStart(7)).join('');
  console.log(KIND, '\n 테이블 세트', f(T), '\n 놓을 수 있는 세트', f(CAP), '\n 자리', f(S), '\n 쓴 자리/주', f(U), '\n 금고', f(G));
}
