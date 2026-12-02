'use strict';
// 계단을 고르는 법의 다른 안을 재 보는 도구 (2026-12-03 아키 · 재료 글 20장) — 재기만 · 게임 파일은 그대로
//   다른 안: 「윗 계단은, 아랫것을 얹어도 그 사람의 기준(prepGood — 위험 · 기한)에 아직 못 미치고, 윗 계단이 더 낫다일 때만」
//   지금 게임(결정 40-5): 「윗 계단이 아랫것보다 낫다일 때만」
//   쓰는 법: node prototype/tools/dev/alt_pick.js prototype/tools/dev/kitchen_ab.js 30 72 7000   (STAGE3=0 ONLY=manage,heart 를 앞에)
//            node prototype/tools/dev/alt_pick.js prototype/tools/dev/stage3_ab.js 30 72 7000
//   game_core.js를 읽을 때 글 두 줄을 바꿔 끼움. 그 두 줄이 달라지면 'patch miss'로 멈춤 — 안이 게임에 지어지면 이 도구는 지움.
const fs = require('fs'), rf = fs.readFileSync; let hit = 0;
fs.readFileSync = function (p, ...a) {
  let t = rf.call(fs, p, ...a);
  if (typeof t === 'string' && /game_core\.js$/.test(String(p))) {
    const a1 = "if (c.tier > cur.tier && prepBetter(s, nqEstWith(s, q, party, withEff(m, { dish: { st: cur.st, val: cur.val }, inn: false })), nqEstWith(s, q, party, withEff(m, { dish: { st: c.st, val: c.val }, inn: false })))) cur = c;";
    const b1 = "if (c.tier > cur.tier) { const eA = nqEstWith(s, q, party, withEff(m, { dish: { st: cur.st, val: cur.val }, inn: false })); if (!prepGood(s, m, eA) && prepBetter(s, eA, nqEstWith(s, q, party, withEff(m, { dish: { st: c.st, val: c.val }, inn: false })))) cur = c; }";
    const a2 = "if (!prepBetter(s, nqEstWith(s, q, party, withEff(m, effOf(m, id))), nqEstWith(s, q, party, withEff(m, effOf(m, U))))) return null;";
    const b2 = "{ const eA = nqEstWith(s, q, party, withEff(m, effOf(m, id))); if (prepGood(s, m, eA) || !prepBetter(s, eA, nqEstWith(s, q, party, withEff(m, effOf(m, U))))) return null; }";
    if (t.includes(a1)) { t = t.replace(a1, b1); hit++; } if (t.includes(a2)) { t = t.replace(a2, b2); hit++; }
    if (hit !== 2) throw new Error('patch miss ' + hit);
  }
  return t;
};
process.argv.splice(1, 1);   // node alt.js tool.js args → tool.js args
require(require('path').resolve(process.argv[1]));
