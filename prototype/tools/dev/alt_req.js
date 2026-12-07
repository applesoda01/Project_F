'use strict';
// 81절 (2026-12-07 계산기): 스위치 req,nw(리퀘스트를 원정의 시계로) · tut,on(튜토리얼 두 묶음)을 켠 채로 다른 도구 · 검사를 돌림 — 재기만 · 게임 파일과 기준은 그대로
//   REQ=1 TUT=1 [SEQ=1] node prototype/tools/dev/alt_req.js prototype/tools/seed_check.js            (기준과 견줌 · --update를 넘기지 않음)
//   REQ=1 TUT=1 node prototype/tools/dev/alt_req.js prototype/tools/economy_contract_check.js (G1 줄이 재는 값)
//   무엇을 하나: data_gen.js를 읽을 때 설정의 글 "req":{"nw":0 · "tut":{"on":0 을 1로 바꿔 끼움 (정확히 한 번 나오지 않으면 'patch miss'로 멈춤)
const fs = require('fs'), rf = fs.readFileSync, REP = [];
if (process.env.REQ === '1') REP.push(['"req":{"nw":0', '"req":{"nw":1']);
if (process.env.TUT === '1') REP.push(['"tut":{"on":0', '"tut":{"on":1']);
if (process.env.SEQ === '1') REP.push(['"seq":0,"stepGold"', '"seq":1,"stepGold"']);   // 82절: tut,seq
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a);
  if (typeof t === 'string' && /[\\/]js[\\/]data_gen\.js$/.test(String(p))) for (const [x, y] of REP) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x); t = t.replace(x, y); }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
