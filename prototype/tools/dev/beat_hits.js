'use strict';
// 싸움 한 박자에 생기는 타격과 뜨는 숫자를 셈 (2026-12-03 아키 · 꾸러미 5 · 재료 22장) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/beat_hits.js [판 수=10] [주=72]      (경영 봇 · 씨앗 7000 · 새 의뢰서의 싸움만)
//   재는 법: 게임이 박자마다 한 번 부르는 GuildCombat.step을 감싸, 그 한 번에 생긴 기록(st.log) 가운데 때린 줄 · 체력이 준 몸의 수 · 싸움의 길이를 셈
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
let wrapStep = null;
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  if (f === 'combat.js') { const make0 = ctx.GuildCombat.make; ctx.GuildCombat.make = function () { const C = make0.apply(this, arguments); if (C && C.step) { const s0 = C.step; C.step = function (st, R) { return wrapStep ? wrapStep(s0, this, st, R) : s0.call(this, st, R); }; } return C; }; } }   // 게임이 만드는 싸움 틀(make)의 step을 감쌈
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, N = +(process.argv[2] || 10), WEEKS = +(process.argv[3] || 72), BW = 70;
let beats = 0, hits = 0, nums = 0, fights = 0, lens = [], busyBeats = 0, allBeats = 0; const H = {}, NU = {}, KIND = {}; const cur = new Map();
let stepsThisBeat = 0;
wrapStep = function (step0, self, st, R) { const had = !!st.log; if (!had) st.log = [];   // 게임은 기록을 두지 않음 — 이 한 박자만 받아 세고 다시 비움 (기록은 셈에 쓰이지 않아 결과가 같음)
  const n0 = st.log.length, hp0 = [...st.P, ...st.E].map(u => u.hp); const r = step0.call(self, st, R);
  const L = st.log.slice(n0); if (!had) st.log = null; for (const l of L) KIND[l.t] = (KIND[l.t] || 0) + 1;
  const h = L.filter(l => l.t === 'hit' || l.t === 'hurt').length, n = [...st.P, ...st.E].filter((u, i) => u.hp < hp0[i]).length;
  beats++; hits += h; nums += n; H[Math.min(5, h)] = (H[Math.min(5, h)] || 0) + 1; NU[Math.min(3, n)] = (NU[Math.min(3, n)] || 0) + 1; stepsThisBeat++;
  cur.set(st, (cur.get(st) || 0) + 1); if (st.done) { fights++; lens.push(cur.get(st)); cur.delete(st); } return r; };
for (let i = 0; i < N; i++) { const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, 7000 + i); Gm.autoPlace(g, true);
  for (let w = 0; w < WEEKS; w++) { Gm.botStep(g, 'manage'); const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; stepsThisBeat = 0; Gm.stepBeat(g); allBeats++; if (stepsThisBeat > 0) busyBeats++; }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); } }
lens.sort((a, b) => a - b); const r2 = v => v.toFixed(2);
console.log(`경영 봇 ${N}판 · ${WEEKS}주 — 싸움 ${fights}번 · 싸움의 박자 ${beats}`);
console.log(`한 박자: 타격 ${r2(hits / beats)}번 · 뜨는 숫자 ${r2(nums / beats)}개 | 타격의 나뉨 ${JSON.stringify(H)} | 숫자의 나뉨 ${JSON.stringify(NU)}`);
console.log(`싸움 한 번: 평균 ${r2(beats / fights)}박자 · 가운데 ${lens[Math.floor(lens.length / 2)]} · 90% ${lens[Math.floor(lens.length * 0.9)]} · 가장 긴 ${lens[lens.length - 1]}`);
console.log(`게임의 박자 ${allBeats} 가운데 어디선가 싸움이 도는 박자 ${busyBeats} (${(busyBeats / allBeats * 100).toFixed(1)}%) · 한 박자에 도는 싸움 ${r2(beats / busyBeats)}곳`);
console.log('기록의 종류', JSON.stringify(KIND));
