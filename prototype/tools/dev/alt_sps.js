'use strict';
// 기교 한 점의 빠르기(combat,speedPerSkill)를 바꿔서 다른 도구 · 검사를 돌림 (2026-12-03 재는 세션 · 맡긴 것 M-2) — 재기만 · 게임 파일과 검사 파일은 그대로
//   SPS=0.01 node prototype/tools/dev/alt_sps.js prototype/tools/dev/bot_fight.js 30 72 7000
//   SPS=0.01 node prototype/tools/dev/alt_sps.js prototype/tools/seed_check.js                (기준과 견줌 · --update를 넘기지 않음)
//   SPS=0.01 node prototype/tools/dev/alt_sps.js prototype/tools/economy_contract_check.js    (G1 줄이 「실패」로 나오는 것이 재는 값)
//   MON=keep 을 더하면 몬스터의 빠르기는 지금 값(0.005) 그대로 두고 모험가만 바꿈 — 몬스터도 같은 식(spdBase + 기교 × speedPerSkill)이라 그냥 바꾸면 몬스터도 빨라짐
//   무엇을 하나: 파일을 읽을 때 글을 바꿔 끼움 — data_gen.js의 "speedPerSkill":0.005 한 곳 (MON=keep이면 combat.js의 monUnit 한 줄도). 정확히 한 번 나오지 않으면 'patch miss'로 멈춤
//   까닭: 싸움의 식(combat.js)은 판의 설정(Sim.defaults())이 아니라 읽을 때의 자료(GAME_DATA.balance.combat)를 봄 — 설정을 바꿔 넣는 길로는 닿지 않음
//   걸리는 시간: 감싼 도구만큼
const fs = require('fs'), rf = fs.readFileSync; const SPS = process.env.SPS;
if (!SPS || !(+SPS > 0)) { console.error('SPS=값 을 주어야 합니다 (예: SPS=0.01)'); process.exit(2); }
const REP = { 'data_gen.js': [['"speedPerSkill":0.005', `"speedPerSkill":${+SPS}`]], 'combat.js': [] };
if (process.env.MON === 'keep') REP['combat.js'].push(['speed: m.spdBase + m.st[4] * C.speedPerSkill, boss:', 'speed: m.spdBase + m.st[4] * 0.005, boss:']);
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a); const m = /[\\/]js[\\/](data_gen|combat)\.js$/.exec(String(p));
  if (typeof t === 'string' && m) for (const [x, y] of REP[m[1] + '.js']) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 50)); t = t.replace(x, y); }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
