'use strict';
// 보스 종이에서 준비물을 한 갈래만 사지 않게 바꿔서 다른 도구를 돌림 (2026-12-04 아키 · 계산기 C-6) — 재기만 · 게임 파일은 그대로
//   PREPOFF=meal|potion|edge|kit node alt_prep.js prototype/tools/dev/trip_after.js 30 72 7000   (ONLY=manage JSON=1)
//   meal = 밥 · potion = 회복 물약(윗급) · 마력 물약 · edge = 날 세우기 · 덧대기(윗급) · kit = 구급 주머니(동료가 사 주는 것도)
//   PREPONLY=meal|potion|edge|kit 이면 거꾸로 그 갈래만 사고 나머지(점도)를 건너뜀
//   떠날지 정하는 셈(prepOk — dry)은 그대로 두고, 떠날 때 실제로 사는 판에서만 그 갈래를 건너뜀. 들고 있던 물약은 그대로. 다른 종이는 그대로
//   바꿔 끼울 줄이 정확히 한 번 나오지 않으면 'patch miss'로 멈춤
const fs = require('fs'), rf = fs.readFileSync;
const G = { meal: ['meal'], potion: ['potion', 'potion_up', 'mpotion'], edge: ['sharpen', 'sharpen_up', 'pad', 'pad_up'], kit: ['kit'], seer: ['seer1', 'seer2', 'seer_up'] };
const off = process.env.PREPONLY ? (G[process.env.PREPONLY] ? Object.keys(G).filter(k => k !== process.env.PREPONLY).flatMap(k => G[k]) : null) : G[process.env.PREPOFF];   // PREPONLY=갈래 이면 그 갈래만 사고 나머지를 모두 건너뜀
if (!off) { console.error('PREPOFF=meal|potion|edge|kit 또는 PREPONLY=meal|potion|edge|kit'); process.exit(2); }
const REP = [
  ['const tryBuy = id => {   // 사-A ~ 사-C · 품-B · 품-E: 길드 → 마을', `const tryBuy = id => { if (!dry && q.boss != null && ${JSON.stringify(off)}.includes(id)) return false;`],
  ["if (l.item !== 'kit' || !l.mate || l.n || ['nomat', 'nofac', 'off'].includes(l.why)) continue;", `if (l.item !== 'kit' || !l.mate || l.n || ['nomat', 'nofac', 'off'].includes(l.why) || (q.boss != null && ${JSON.stringify(off)}.includes('kit'))) continue;`]];
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a);
  if (typeof t === 'string' && /[\\/]js[\\/]game_core\.js$/.test(String(p))) for (const [x, y] of REP) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 50)); t = t.replace(x, y); }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
