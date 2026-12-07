'use strict';
// 「몬스터를 세게 한 판」의 시험 (2026-12-07 아키) — 읽을 때만 combat.js의 monUnit 한 줄을 바꿔 끼움(실제 싸움과 모험가의 어림셈이 같은 값을 봄). 게임 파일은 그대로
//   물음: 플레이어가 주는 힘(강화 · 시설)이 「남는 힘」이라 결정이 결과를 못 바꾸는가 → 몬스터가 세지면 봇 셋 · 「강화 없음」 · 「시설 없음」이 벌어지는가
//   결과: docs/design/시험_몬스터를_세게_한_판_2026-12-07.md · 돌리는 법: bash batch_mon.sh → python3 an_mon.py
const V = require(require('path').join(__dirname, 'variants.js'));
const LINE = 'hp: m.hpBase + m.st[0] * C.hpPerStr, atk: m.atkBase + m.st[m.core] * C.atkPerCore[m.core],';
const mon = k => [[LINE, `hp: (m.hpBase + m.st[0] * C.hpPerStr) * ${k}, atk: (m.atkBase + m.st[m.core] * C.atkPerCore[m.core]) * ${k},`]];
const out = {};
for (const [tag, k] of [['x125', 1.25], ['x150', 1.5]]) {
  out[tag] = { label: `모든 몬스터(보스 포함)의 체력 · 공격 × ${k}`, cpatch: mon(k) };
  for (const b of ['noEnh', 'noFac']) out[tag + '_' + b] = Object.assign({}, V[b], { label: `몬스터 × ${k} + ${V[b].label}`, cpatch: mon(k) });
}
module.exports = out;
