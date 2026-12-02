// 항목 보기 툴을 짓는다 (2026-12-02 · 아키)
//   node prototype/tools/viewer/build.js
// index.html을 그대로 복사해 prototype/viewer.html을 만들고, main.js 앞에 pre.js · 뒤에 viewer.js를 끼운다.
// 게임 파일은 고치지 않는다. index.html이나 그림 폴더가 바뀌면 이 스크립트를 다시 돌린다.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');   // prototype/
const SRC = path.join(ROOT, 'index.html'), OUT = path.join(ROOT, 'viewer.html'), LIST = path.join(__dirname, 'gen_list.js');

let html = fs.readFileSync(SRC, 'utf8');
const MAIN = '<script src="js/main.js"></script>';
if (!html.includes(MAIN)) { console.error('index.html에서 main.js를 부르는 줄을 찾지 못했습니다: ' + MAIN); process.exit(1); }
if (!html.includes('</head>')) { console.error('index.html에 </head>가 없습니다'); process.exit(1); }
html = html.replace(MAIN, '<script src="tools/viewer/gen_list.js"></script><script src="tools/viewer/pre.js"></script>\n' + MAIN + '\n<script src="tools/viewer/viewer.js"></script>');
html = html.replace('</head>', '<link rel="stylesheet" href="tools/viewer/viewer.css"></head>');
html = html.replace(/<title>[^<]*<\/title>/, '<title>항목 보기 — Project F</title>');
html = '<!-- 이 파일은 tools/viewer/build.js가 index.html에서 만든 것입니다. 손으로 고치지 말고 build.js를 다시 돌리십시오. -->\n' + html;
fs.writeFileSync(OUT, html);

// 그림 목록: 폴더에 실제로 있는 파일만 (로컬 파일로 열면 브라우저가 폴더를 읽지 못하므로 여기서 적어 둠)
const ls = d => { try { return fs.readdirSync(path.join(ROOT, d)); } catch (e) { return []; } };
const sd = ls('assets/expedition_sd');
const mons = [...new Set(sd.map(f => (f.match(/^mon_(.+)_(idle|attack|fall)\.webp$/) || [])[1]).filter(Boolean))].sort()
  .map(k => ({ k, acts: ['idle', 'attack', 'fall'].filter(a => sd.includes(`mon_${k}_${a}.webp`)) }));
const chr = ls('assets/lobby_iso/chr');
const villagers = [...new Set(chr.map(f => (f.match(/^(villager_[mf])_(idle|walk|sit)\.webp$/) || [])[1]).filter(Boolean))].sort()
  .map(k => ({ k, acts: ['idle', 'walk', 'sit'].filter(a => chr.includes(`${k}_${a}.webp`)) }));
fs.writeFileSync(LIST, '// tools/viewer/build.js가 만든 그림 목록 — 손으로 고치지 않음\nwindow.VIEWER_LIST = ' + JSON.stringify({ built: new Date().toISOString(), mons, villagers }) + ';\n');
console.log(`viewer.html을 만들었습니다 · 몬스터 시트 ${mons.length} · 마을 주민 ${villagers.length}`);
