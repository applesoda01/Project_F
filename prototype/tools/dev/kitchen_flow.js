'use strict';
// 식당의 흐름 재기 (2026-12-03 명세 「묶음 라」 0장 · 확-3의 앞 값) — 재기만 · 게임 파일은 그대로 · 난수를 쓰지 않음
//   node prototype/tools/dev/kitchen_flow.js [판 수=12] [주=72] [봇=manage]
//   12주 묶음마다의 한 주 평균: 식재료 · 양념이 창고에 들고 난 곳(함수 이름) · 자리를 쓴 곳(= 팔린 그릇) · 처음 들어온 주 · 끝의 창고
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim;
const N = +(process.argv[2] || 12), WEEKS = +(process.argv[3] || 72), SEED0 = 7000, BW = 70, KIND = process.argv[4] || 'manage';
const SRC = fs.readFileSync(path.join(JS, 'game_core.js'), 'utf8').split('\n'), FN_AT = []; { let cur = '?'; SRC.forEach((l, i) => { const m = l.match(/^\s*function (\w+)/); if (m) cur = m[1]; FN_AT[i + 1] = cur; }); }
const whereOf = () => { const st = new Error().stack.split('\n'); for (const l of st) { const m = l.match(/game_core\.js:(\d+)/); if (m) return FN_AT[+m[1]] || '?'; } return '?'; };
const WATCH = { mat_x003: '멧돼지 고기', mat_x004: '들버섯', mat_x017: '민물고기', mat_x018: '소금', mat_x019: '향신료', mat_x020: '신선한 물', mat_x024: '멧돼지 등심', mat_x028: '향버섯', mat_x032: '큰 잉어' };
const NB = Math.ceil(WEEKS / 12), AGG = {}, SEAT = {}, DISHN = {}, FREE = [], firstW = {}, stockEnd = {};
const add = (O, k, b, v) => { (O[k] = O[k] || Array(NB).fill(0))[b] += v; };
for (let i = 0; i < N; i++) {
  const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, SEED0 + i); let b = 0, wk = 0;
  const wrap = m => new Proxy(m, { set(o, k, v) { if (WATCH[k]) { const d = v - (o[k] || 0); if (d) { const f = whereOf(); add(AGG, WATCH[k] + (d > 0 ? ' +' : ' −') + f, b, d); if (d > 0 && !/kitchenWeekly|buyStaples|cook|orderArrive|carBuy/.test(f) && firstW[k + i] == null) { firstW[k + i] = wk; } } } o[k] = v; return true; } });
  let mats = wrap(g.mats); Object.defineProperty(g, 'mats', { configurable: true, enumerable: true, get: () => mats, set: v => { mats = wrap(v); } });
  let su = g.seatUsed || 0; Object.defineProperty(g, 'seatUsed', { configurable: true, enumerable: true, get: () => su, set: v => { if (v > su) add(SEAT, whereOf(), b, v - su); su = v; } });
  Gm.autoPlace(g, true); let fm0 = 0;
  for (let w = 0; w < WEEKS; w++) {
    wk = w; b = Math.floor(w / 12);
    Gm.botStep(g, KIND);
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
    if (KIND !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
  }
  for (const k in WATCH) add(stockEnd, WATCH[k], 0, (g.mats[k] || 0));
}
const fmt = a => a.map(v => (v / N / 12).toFixed(2).padStart(7)).join('');
console.log('판 ' + N + ' · ' + WEEKS + '주 · 봇 ' + KIND + ' — 값은 한 주 평균(12주 묶음마다)');
console.log('[소재가 움직인 곳]'); for (const k of Object.keys(AGG).sort()) console.log(k.padEnd(34), fmt(AGG[k]));
console.log('[자리를 쓴 곳 = 팔린 그릇]'); for (const k of Object.keys(SEAT).sort()) console.log(k.padEnd(34), fmt(SEAT[k]));
const fw = {}; for (const k in firstW) { const m = k.slice(0, 8); (fw[m] = fw[m] || []).push(firstW[k]); }
console.log('[처음 들어온 주(잡아 온 것)]'); for (const m in fw) console.log(WATCH[m], '판', fw[m].length + '/' + N, '평균', (fw[m].reduce((a, c) => a + c, 0) / fw[m].length).toFixed(1), '가장 늦음', Math.max(...fw[m]));
console.log('[끝의 창고]'); for (const k in stockEnd) console.log(k, (stockEnd[k][0] / N).toFixed(1));
