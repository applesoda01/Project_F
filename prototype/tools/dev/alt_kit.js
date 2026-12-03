'use strict';
// 구급 주머니를 결정 39-2대로 — 「쓰러지는 그 순간 싸움 안에서 다시 일어남 · 최대 체력의 20%」 — 바꿔서 다른 도구 · 검사를 돌림 (2026-12-03 계산기 · 맡긴 것 M-13) — 재기만 · 게임 파일과 검사 파일은 그대로
//   KIT=1 node prototype/tools/dev/alt_kit.js prototype/tools/dev/trip_after.js 30 72 7000     (ONLY=manage JSON=1 · 자료의 kitRev에 쓴 수 · 이긴 몫 · 또 쓰러진 몫)
//   KIT=1 node prototype/tools/dev/alt_kit.js prototype/tools/seed_check.js                    (기준과 견줌 · --update를 넘기지 않음)
//   KIT=1 node prototype/tools/dev/alt_kit.js prototype/tools/economy_contract_check.js        (G1 줄이 재는 값)
//   KITHP=0.2 (다시 일어날 때의 체력 — 최대 체력의 몫 · 기본 0.2) · KITUP=0.4 (윗급 — 지금 게임에는 윗급 주머니가 없어 쓰이지 않음)
//   무엇을 하나: 파일을 읽을 때 글을 바꿔 끼움 (저마다 정확히 한 번 나오지 않으면 'patch miss'로 멈춤)
//     combat.js ① 몬스터의 한 대로 체력이 0이 되는 곳: 그 사람에게 주머니(u.kit.left > 0)가 있으면 쓰러지지 않고 체력 = 최대 체력 × KITHP · 주머니를 씀 (기록에 hurt · revive). 마력 · 물약은 그대로. 주머니를 쓴 뒤 또 0이 되면 지금처럼 쓰러짐
//     game_core.js ② 새 의뢰서의 싸움에 들어가는 사람(nqUnits)에게 그 원정에서 산(받은) 주머니의 표(x.kitTok — 한 원정에 한 번)를 달아 줌
//                  ③ 돌아올 때 주머니가 부상을 막는 줄을 끔 (새 의뢰서) ④ 옛 길도 같음: 막는 줄을 끄고 ⑤ 미리 셈하는 싸움에 들어가는 사람에게 주머니의 표를 달아 줌
//   사는 법(성향 — 28-12)은 그대로. 함정에서 쓰러지는 것은 싸움이 아니므로 다시 일어나지 않고, 돌아올 때 막는 것도 없으므로 부상
const fs = require('fs'), rf = fs.readFileSync;
if (process.env.KIT !== '1') { console.error('KIT=1 을 주어야 합니다'); process.exit(2); }
const HP = +(process.env.KITHP || 0.2), UP = +(process.env.KITUP || 0.4);
const REP = { 'combat.js': [
  ['if (tgt.hp <= 0) { tgt.hp = 0; tgt.down = true;',
   `if (tgt.hp <= 0 && tgt.kit && tgt.kit.left > 0) { tgt.kit.left--; tgt.kit.used++; tgt.hp = tgt.maxHp * (tgt.kit.up ? ${UP} : ${HP}); if (st.log) push({ t: 'hurt', to: tgt.id, by: x.i, hp: 0, d: Math.round(dealt) }); push({ t: 'revive', to: tgt.id, hp: Math.round(tgt.hp) }); if (typeof __KIT !== 'undefined') __KIT[tgt.kit.old ? 'oldUsed' : 'used']++; continue; }
              if (tgt.hp <= 0) { if (tgt.kit && tgt.kit.used) { tgt.kit.again++; if (typeof __KIT !== 'undefined') __KIT[tgt.kit.old ? 'oldAgain' : 'again']++; } tgt.hp = 0; tgt.down = true;`]],
  'game_core.js': [
  ['const u = Object.assign(unitOf(s, a, 0, sm), { aid: a.id }); return x && x.prep ?',
   "const u = Object.assign(unitOf(s, a, 0, sm), { aid: a.id }); if (x && x.prep) { const kk = prepGot(x, a.id, 'kit'); if (kk) { x.kitTok = x.kitTok || {}; u.kit = x.kitTok[a.id] = x.kitTok[a.id] || { left: 1, up: kk === 'up', used: 0, again: 0 }; } } return x && x.prep ?"],
  ["if (x.down[a.id] && a.alive && prepGot(x, a.id, 'kit')) {", 'if (false) {'],
  ['const kitOn = (x.kitOld || []).includes(a.id);', 'const kitOn = false;'],
  ['const U = party.map(m => unitOf(s, m, mealB, sm));', 'const U = party.map(m => Object.assign(unitOf(s, m, mealB, sm), kitOld.includes(m.id) ? { kit: { left: 1, up: false, used: 0, again: 0, old: true } } : {}));']] };
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a); const m = /[\\/]js[\\/](combat|game_core)\.js$/.exec(String(p));
  if (typeof t === 'string' && m) for (const [x, y] of REP[m[1] + '.js']) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 50)); t = t.replace(x, y); }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
