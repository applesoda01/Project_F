'use strict';
// 씨앗 검사를 새 설정(마을 손님 · 식당 · 윗급)을 켠 채로 돌려 기준과 견줌 (2026-12-03 아키 · 재료 21장) — 재기만 · 기준은 고쳐 쓰지 않음
//   node prototype/tools/dev/seed_on.js prototype/tools/seed_check.js          (MODE=all 이면 수행 · 시험도 켬)
//   seed_check.js의 「끄는 줄」을 읽을 때 지움. 그 줄이 달라지면 'patch miss'로 멈춤
const fs = require('fs'), path = require('path'), Module = require('module');
const p = path.resolve(process.argv[2]), MODE = process.env.MODE || 'new3';
let src = fs.readFileSync(p, 'utf8');
const cut = (a) => { if (!src.includes(a)) throw new Error('patch miss: ' + a); src = src.replace(a, ''); };
cut("D.town.custOn = 0;"); cut("D.meal = Object.assign({}, D.meal, { order: 0 });"); cut("D.agroup = Object.assign({}, D.agroup, { stage3: 0 });");
if (MODE === 'all') { cut("D.train = Object.assign({}, D.train, { on: 0 });"); cut("D.trial = Object.assign({}, D.trial, { on: 0 });"); }
process.argv.splice(1, 2, p);
const m = new Module(p); m.filename = p; m.paths = Module._nodeModulePaths(path.dirname(p)); m._compile(src, p);
