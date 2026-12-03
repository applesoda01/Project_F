'use strict';
// 원정 한 번이 몇 박자이고 그 가운데 싸움이 몇 박자인가 · 한 주에 떠난 원정 수 · 모험가가 밖에 있는 몫 (2026-12-03 아키 · 재료 22-4) — 재기만
//   node prototype/tools/dev/trip_share.js      (경영 봇 10판 · 72주 · 씨앗 7000)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, N = 10, WEEKS = 72, BW = 70;
let trips = 0, tb = 0, fb = 0, wb = 0, ob = 0, advBeats = 0, awayBeats = 0; const seen = new Map(), byLv = {}, NB = 6, T12 = Array(NB).fill(0), F12 = Array(NB).fill(0), N12 = Array(NB).fill(0), AW = Array(NB).fill(0), AL = Array(NB).fill(0);
for (let i = 0; i < N; i++) { const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, 7000 + i); Gm.autoPlace(g, true);
  for (let w = 0; w < WEEKS; w++) { const b = Math.floor(w / 12); Gm.botStep(g, 'manage'); const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break;
      for (const x of g.active) { if (!x.nw || x.end) continue; const k = i + ':' + x.uid; let r = seen.get(k); if (!r) { r = { t: 0, f: 0, w: 0, b, lv: x.q.lv || 1, boss: !!x.q.boss }; seen.set(k, r); trips++; N12[b]++; }
        r.t++; T12[r.b]++; const kk = x.cs && x.cs.k; if (kk === 'M') { r.f++; F12[r.b]++; } else if (kk) r.w++; }
      const L = g.advs.filter(a => a.alive && !a.left); AL[b] += L.length; AW[b] += L.filter(a => a.state !== 'town').length;
      Gm.stepBeat(g); }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); } }
for (const r of seen.values()) { tb += r.t; fb += r.f; wb += r.w; const k = r.boss ? '보스' : 'Lv ' + r.lv; const o = byLv[k] = byLv[k] || { n: 0, t: 0, f: 0 }; o.n++; o.t += r.t; o.f += r.f; }
const r1 = v => v.toFixed(1);
console.log(`경영 봇 ${N}판 · ${WEEKS}주 — 새 의뢰서의 원정 ${trips}번 (한 판 ${r1(trips / N)} · 한 주 ${r1(trips / N / WEEKS)}번)`);
console.log(`원정 한 번: ${r1(tb / trips)}박자 · 그 가운데 싸움 ${r1(fb / trips)}박자 (${r1(fb / tb * 100)}%) · 싸움 아닌 칸 ${r1(wb / trips)}박자`);
for (const k of Object.keys(byLv).sort()) console.log(`  ${k}: ${byLv[k].n}번 · 평균 ${r1(byLv[k].t / byLv[k].n)}박자 · 싸움 ${r1(byLv[k].f / byLv[k].n)}박자 (${r1(byLv[k].f / byLv[k].t * 100)}%)`);
console.log('12주 묶음 — 원정 수/주:', N12.map(v => r1(v / N / 12)).join(' · '), '| 원정 한 번의 박자:', T12.map((v, k) => r1(v / (N12[k] || 1))).join(' · '), '| 싸움의 몫 %:', T12.map((v, k) => r1(F12[k] / (v || 1) * 100)).join(' · '));
console.log('모험가가 길드 밖에 있는 몫 % (12주 묶음):', AL.map((v, k) => r1(AW[k] / (v || 1) * 100)).join(' · '));
