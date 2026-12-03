'use strict';
// 몬스터와 칸의 양을 푸는 도구(prototype/tools/node_amounts.js)를 「쓰지 않고」 돌려, 지금 풀리는 값과 지금 게임의 틀 자료를 견줌 (2026-12-03 재는 세션 · 맡긴 것 M-4) — 재기만
//   node prototype/tools/dev/na_dry.js                                                   (지금 코드 그대로 풀어 견줌 · 1분쯤)
//   MON=hp node prototype/tools/dev/alt_combat.js prototype/tools/dev/na_dry.js          (「모험가만 1초에 한 번」의 걸음을 얹어 풀어 견줌 · 2분쯤)
//   무엇을 하나: 도구에 --write를 넘기되, 틀 자료(prototype/data/quest_frames_F.json)에 쓰는 것을 가로채 임시 폴더의 파일로 돌림 → 게임의 틀 자료는 그대로
//               그 파일과 지금 틀 자료를 줄마다 견줘 다른 곳을 적음 (도구의 표는 TABLE=1일 때만 내보냄 · 풀린 파일의 자리는 맨 끝 줄)
//   BOSSLOSS=0.7 node prototype/tools/dev/na_dry.js                                      (2026-12-03 M-9: 보스의 「맨 앞이 잃는 몫」 LOSS_BOSS 0.8을 이 값으로 바꿔 끼워 풀어 봄 — 도구의 글 한 곳 · 한 번만 나오지 않으면 멈춤 · OUT=파일 로 풀린 틀 자료의 자리)
//   NOCLERIC=1 node prototype/tools/dev/na_dry.js                                       (M-10: 보스를 풀 때의 기준 셋에서 성직자 자리를 궁수로 바꿔 끼워 풀어 봄 — 「왜 세실리아의 두 보스만 공격이 큰가」를 가르는 재기)
//   가로채지 못하면(쓰는 자리가 quest_frames_F.json이 아니면) 쓰지 않고 멈춤
const fs = require('fs'), path = require('path'), os = require('os');
const REAL = path.resolve(__dirname, '..', '..', 'data', 'quest_frames_F.json'), DRY = process.env.OUT || path.join(os.tmpdir(), 'quest_frames_F.dry.json');
const w0 = fs.writeFileSync; let wrote = false;
fs.writeFileSync = function (p, data, ...a) { if (path.resolve(String(p)) === REAL) { wrote = true; return w0.call(fs, DRY, data, ...a); } throw new Error('na_dry: 뜻밖의 쓰기 — ' + p); };
const log0 = console.log, err0 = console.error; if (!process.env.TABLE) console.log = () => {}; console.error = () => {};
process.on('exit', code => { console.log = log0; console.error = err0;
  if (!wrote) { console.log(`풀린 값을 쓰지 않음 (도구가 ${code}로 끝남 — 판정이 기준 밖이면 도구는 쓰지 않습니다)`); return; }
  const A = JSON.parse(fs.readFileSync(REAL, 'utf8')), B = JSON.parse(fs.readFileSync(DRY, 'utf8')), diff = [];
  const walk = (a, b, p) => { if (a === b) return; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p ? p + '.' + k : k); return; } diff.push([p, a, b]); };
  walk(A, B, '');
  console.log(`지금 틀 자료(quest_frames_F.json)와 지금 풀린 값이 다른 곳: ${diff.length}곳`);
  for (const [p, a, b] of diff.slice(0, +(process.env.MAX || 80))) console.log(`  ${p}: ${JSON.stringify(a)} → ${JSON.stringify(b)}${typeof a === 'number' && typeof b === 'number' && a ? ` (${((b / a - 1) * 100).toFixed(1)}%)` : ''}`);
  if (diff.length > +(process.env.MAX || 80)) console.log(`  … 그 밖 ${diff.length - +(process.env.MAX || 80)}곳`);
  console.log('풀린 파일: ' + DRY); });
process.argv = [process.argv[0], path.resolve(__dirname, '..', 'node_amounts.js'), '--write'];
if (process.env.BOSSLOSS || process.env.NOCLERIC) {   // 도구의 글을 읽어 한 곳만 바꾼 뒤 같은 자리의 파일인 것처럼 돌림 (도구 파일은 그대로)
  const P = process.argv[1], Module = require('module'), A = 'LOSS_BOSS = 0.8,'; let src = fs.readFileSync(P, 'utf8');
  if (process.env.BOSSLOSS) { if (src.split(A).length - 1 !== 1) throw new Error('patch miss: ' + A); src = src.replace(A, `LOSS_BOSS = ${+process.env.BOSSLOSS},`); }
  if (process.env.NOCLERIC) { const B = 'const duoOf = fr => [0, fr.work === 0 ? 4 : fr.work],', B2 = 'const duoOf = fr => [0, fr.work === 0 ? 4 : fr.work === 3 ? 1 : fr.work],'; if (src.split(B).length - 1 !== 1) throw new Error('patch miss: duoOf'); src = src.replace(B, B2); }
  const m = new Module(P, null); m.filename = P; m.paths = Module._nodeModulePaths(path.dirname(P)); m._compile(src, P);
} else require(process.argv[1]);
