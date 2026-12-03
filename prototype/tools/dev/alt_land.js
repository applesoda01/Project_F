'use strict';
// 몬스터의 공격 타이머를 「내려앉은 뒤부터」로 바꿔서 다른 도구 · 검사를 돌림 (2026-12-03 계산기 · 맡긴 것 M-12 · 결정 42-36) — 재기만 · 게임 파일과 검사 파일은 그대로
//   LAND=first1 node prototype/tools/dev/alt_land.js prototype/tools/dev/trip_after.js 30 72 7000     (첫 무리는 걷는 걸음에 이미 나왔으므로 늦음 − 1걸음 · 0보다 작으면 0)
//   LAND=all    node prototype/tools/dev/alt_land.js prototype/tools/dev/trip_after.js 30 72 7000     (첫 무리에도 늦음을 그대로 줌 — 견줌)
//   LAND=first1 node prototype/tools/dev/alt_land.js prototype/tools/seed_check.js                    (기준과 견줌 · --update를 넘기지 않음)
//   LAND=first1 node prototype/tools/dev/alt_land.js prototype/tools/economy_contract_check.js        (G1 줄이 재는 값)
//   무엇을 하나: combat.js를 읽을 때 글 두 곳을 바꿔 끼움 (정확히 한 번 나오지 않으면 'patch miss'로 멈춤)
//     ① 무리가 열리는 걸음(st.open — wave 줄이 찍히는 곳): 그 무리의 k째 몬스터(0부터)의 gauge = −100 × speed × d_k · d_k = STEP × (k+1) + JUMP 걸음 (STEP 0.12 · JUMP 0.42 — 환경 변수로 바꿀 수 있음)
//     ② 게이지를 올리는 줄: 게이지가 아직 0 아래일 때 행동 수가 −1로 셈되지 않게 0에서 막음 (지금 코드는 게이지가 0 아래인 일이 없어 막지 않아도 됐음)
//   일행의 게이지는 손대지 않음. 이 식을 쓰는 싸움(새 의뢰서 · 침공 · 던전 · 옛 게시판 · 어림셈)에 모두 듣음
const fs = require('fs'), rf = fs.readFileSync; const MODE = process.env.LAND;
if (MODE !== 'first1' && MODE !== 'all') { console.error('LAND=first1 또는 LAND=all 을 주어야 합니다'); process.exit(2); }
const STEP = +(process.env.STEP || 0.12), JUMP = +(process.env.JUMP || 0.42), OFF = MODE === 'first1' ? 1 : 0;
const REP = [
  ["if (!st.open) { st.open = true; push({ t: 'wave', n: st.wi + 1 }); }",
   `if (!st.open) { st.open = true; push({ t: 'wave', n: st.wi + 1 }); W.forEach((e, k) => { const d = Math.max(0, ${STEP} * (k + 1) + ${JUMP} - (st.wi === 0 ? ${OFF} : 0)); e.gauge = -100 * (e.speed || 1) * d; }); }`],
  ['const n = Math.floor(x.gauge / 100); x.gauge -= n * 100;', 'const n = Math.max(0, Math.floor(x.gauge / 100)); x.gauge -= n * 100;']];
fs.readFileSync = function (p, ...a) { let t = rf.call(fs, p, ...a);
  if (typeof t === 'string' && /[\\/]js[\\/]combat\.js$/.test(String(p))) for (const [x, y] of REP) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 50)); t = t.replace(x, y); }
  return t; };
process.argv.splice(1, 1); require(require('path').resolve(process.argv[1]));
