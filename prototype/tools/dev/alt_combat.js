'use strict';
// 「기본 스탯이 한 번 때리는 데 1초」를 규칙에서 풀면 어떻게 되나 — 방법 ㉯를 재 보는 도구 (2026-12-03 아키 · 재료 22-3) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/alt_combat.js prototype/tools/dev/beat_hits.js 10 72
//   node prototype/tools/dev/alt_combat.js prototype/tools/seed_check.js            (기준과 견줌 · --update를 넘기지 않음)
//   node prototype/tools/dev/alt_combat.js prototype/tools/economy_contract_check.js (G1 줄이 「실패」로 나오는 것이 재는 값)
//   combat.js의 step()을 읽을 때 아홉 줄을 바꿔 끼움. 줄이 달라지면 'patch miss'로 멈춤 — ㉯가 지어지거나 버려지면 이 도구는 지움
// 바꾸는 것: 때리는 걸음 × KF(30 / 70) · 한 번의 피해 ÷ KF · 스킬 · 치유의 마력 값 ÷ KF · 치유량 ÷ KF · 첫 박자에 한 번 때리도록 게이지를 채워 시작 · 어림셈은 그대로
const fs = require('fs'), rf = fs.readFileSync; const KF = '(30 / 70)';
const REP = [
  ["x.gauge += 100 * (x.speed || 1);", `x.gauge += 100 * (x.speed || 1) * ${KF};`],
  ["{ gauge: 0, ally: true,", `{ gauge: 100 * (1 - ${KF}), ally: true,`],
  ["boss: !!e.boss, gauge: 0, speed: e.speed || 1,", `boss: !!e.boss, gauge: 100 * (1 - ${KF}), speed: e.speed || 1,`],
  ["const dealt = Math.max(0, d - (u.core === 2 || k === 'pierce' ? 0 : tgt.def)); tgt.hp -= dealt;", `const dealt = Math.max(0, d - (u.core === 2 || k === 'pierce' ? 0 : tgt.def)) / ${KF}; tgt.hp -= dealt;`],
  ["- tgt.def) * (tgt.dmgTaken || 1); tgt.hp -= dealt;", `- tgt.def) * (tgt.dmgTaken || 1) / ${KF}; tgt.hp -= dealt;`],
  ["{ const need = x.core === 3 ? C_.healMp : skillMp(x.core);", `{ const need = (x.core === 3 ? C_.healMp : skillMp(x.core)) / ${KF};`],
  ["if (x.heal && hurt && x.mp >= C_.healMp) { x.mp -= C_.healMp; const before = hurt.hp; hurt.hp = Math.min(hurt.maxHp, hurt.hp + x.heal);", `if (x.heal && hurt && x.mp >= C_.healMp / ${KF}) { x.mp -= C_.healMp / ${KF}; const before = hurt.hp; hurt.hp = Math.min(hurt.maxHp, hurt.hp + x.heal / ${KF});`],
  ["              const cost = skillMp(x.core);", `              const cost = skillMp(x.core) / ${KF};`],
  ["else if (x.pierce && x.mp >= PIERCE.mp && rnd() < extraRate()) { x.mp -= PIERCE.mp;", `else if (x.pierce && x.mp >= PIERCE.mp / ${KF} && rnd() < extraRate()) { x.mp -= PIERCE.mp / ${KF};`],
];
// MON=0 이면 몬스터 쪽 두 줄(몬스터의 첫 게이지 · 몬스터가 주는 피해)은 바꾸지 않음 — 「모험가만 1초에 한 번」. 몬스터의 걸음도 그대로 두려고 게이지 줄을 아군에게만 걺
if (process.env.MON === '0') { REP.splice(4, 1); REP.splice(2, 1); REP[0] = ["x.gauge += 100 * (x.speed || 1);", `x.gauge += 100 * (x.speed || 1) * (x.ally ? ${KF} : 1);`]; }
// MON=hp 이면 「모험가만 1초에 한 번 · 한 번의 피해는 그대로 · 몬스터의 체력을 30 / 70으로」 — 숫자를 키우지 않는 풀이 (사용자 12-03 11:25)
if (process.env.MON === 'hp') { REP.splice(4, 1); REP.splice(3, 1); REP[2] = ["({ i, name: e.name, mon: e.mon, hp: e.hp, maxHp: e.hp,", `({ i, name: e.name, mon: e.mon, hp: e.hp * ${KF}, maxHp: e.hp * ${KF},`]; REP[0] = ["x.gauge += 100 * (x.speed || 1);", `x.gauge += 100 * (x.speed || 1) * (x.ally ? ${KF} : 1);`]; }
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a);
  if (typeof t === 'string' && /[\\/]js[\\/]combat\.js$/.test(String(p))) { for (const [x, y] of REP) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 50)); t = t.replace(x, y); } }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
