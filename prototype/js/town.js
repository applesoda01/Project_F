/* 마을 화면 (프로토타입 v0.1)
   - 쿼터뷰 16×16 격자 위에 건물 스프라이트를 슬롯 좌표로 배치한다. (data/town_slots.csv 와 같은 값)
   - 단계(0~4)는 인구로 정해지고, 특별 퀘스트 건물은 개발 패널의 해금 스위치로 켠다. (특별 퀘스트는 아직 규칙에 없음)
   - 마우스를 올리면 발자국과 이름, 클릭하면 정보 카드. 거주 모험가가 길을 오가고 소문 말풍선이 뜬다.
   - 투영: 타일 100×58 × 0.944, (0,0) 꼭짓점 = 화면 (960,185). 앵커 = 앞 꼭짓점(gx+w, gy+d), 스프라이트 하단 중앙. 깊이 = gx+w+gy+d */
(function (root) {
  'use strict';
  // 20×20 격자 · 4×4 구역 9개(길 폭 2칸) · 타일은 기존의 90% (2026-10-28 확정)
  const N = 20, S = 0.9, K = 0.944 * S, HX = 50 * K;
  let HY = 29 * K, OX = 960, OY = 70;   /* 120절: HY · OX · OY는 town2 스위치를 따라 바뀜(아래 geo) — 끈 판은 위의 값 그대로 */
  const px = (gx, gy) => OX + (gx - gy) * HX;
  const py = (gx, gy) => OY + (gx + gy) * HY;
  /* 120절 (결정 42-312 ~ 42-315): 마을의 칸을 2 : 1로 — town2,on 1 또는 주소 ?town2=1(그 판만 · 보기용). 규칙은 이 값을 쓰지 않음(그림의 자리만) [이름 임시] */
  const GEO1 = { HY: 29 * K, OX: 960, OY: 70 }, GEO2 = { HY: HX / 2, OX: 960, OY: 200 };   // 켠 판: 칸 가로 85 · 세로 42.5 · 20 × 20(높이 850) — 120-2 (결정 42-326 · 42-327): 위 꼭짓점 y 115.2(가운데) → 200(남는 자리를 모두 위에 · 출발값 — 이 한 곳에서 바꿈)
  const Q2 = typeof location !== 'undefined' && /[?&]town2=1/.test(location.search), QGRID = typeof location !== 'undefined' && /[?&]grid=1/.test(location.search);
  const T2ON = s => { if (Q2) return true; const GD = root.GAME_DATA || {}; return !!Object.assign({}, (GD.balance || {}).town2 || {}, (s && s.cfg && s.cfg.town2) || {}).on; };
  let ON2 = false;
  let LAYON = false;   // 지금 건물에 입혀 둔 자리 표(false = 끈 판의 TOWN_LAYOUT · true = 켠 판의 LAY2)
  function geo(s) { ON2 = T2ON(s); SEASON = seasonKey(s); const o = ON2 ? GEO2 : GEO1; HY = o.HY; OX = o.OX; OY = o.OY; if (LAYON !== ON2) { LAYON = ON2; for (const b of B) Object.assign(b, ON2 ? Object.assign({}, b.L1, LAY2[b.id] || {}) : b.L1); } }
  // 새 그림 묶음(town2/<id>.png · 성은 castle1 ~ 5): 켠 판에서 처음 그릴 때 읽음. 크기는 파일에서 — 칸 가로 170px로 그린 그림을 0.5배로
  const T2IMG = {};
  /* 127절 (결정 42-360 ~ 42-363): 계절의 그림 — 하늘이 가을 · 겨울이면 이름 뒤에 _autumn · _winter가 붙은 그림을, 없으면 지금 그림. 「파일 없음」이 나지 않게 들어 있는 것만 적어 둠(새 계절 그림을 넣으면 여기에 한 줄) */
  const SEASON2 = { autumn: new Set(['plate_s1.jpg', 'plate_s2.jpg', 'plate_s3.jpg', 'plate_s4.jpg', 'plate_s5.jpg']), winter: new Set([   /* 128절 (결정 42-364 ~ 42-367): 겨울 42장 — 바탕 5 · 건물 17 · 길드 회관 · 성 5 · 다리 3 · 집 11 */
    'plate_s1.jpg', 'plate_s2.jpg', 'plate_s3.jpg', 'plate_s4.jpg', 'plate_s5.jpg', 'alchemy.png', 'arena.png', 'cathedral.png', 'church.png', 'dojo.png', 'guild.png', 'hunter.png', 'inn.png', 'library.png', 'magic.png', 'observ.png', 'potion.png', 'smith.png', 'tent.png', 'theater.png', 'tower.png', 'watch.png', 'guild_hall.png', 'castle1.png', 'castle2.png', 'castle3.png', 'castle4.png', 'castle5.png', 'bridge1.png', 'bridge2.png', 'bridge3.png', 'houses/1x1_s1_f1.png', 'houses/1x1_s2_f1.png', 'houses/1x1_s3_f1.png', 'houses/1x1_s3_f2.png', 'houses/1x1_s5_f1.png', 'houses/1x1_s5_f2.png', 'houses/1x2_s2_f1.png', 'houses/1x2_s3_f1.png', 'houses/1x2_s3_f2.png', 'houses/1x2_s5_f1.png', 'houses/1x2_s5_f2.png']) };
  const seasonKey = s => { const L = root.LobbySky, c = L ? (L.forced || (s && L.calendar ? L.calendar(s) : null)) : null; return c ? c.key : 'day'; };   // 마을의 입자(잎 · 눈 · 비)를 고르는 값과 같음
  let SEASON = 'day';
  const t2File = id => SEASON2[SEASON] && SEASON2[SEASON].has(id) ? id.replace(/(\.\w+)$/, '_' + SEASON + '$1') : id;
  const t2Img = id0 => { const id = t2File(id0); let o = T2IMG[id]; if (!o) { const im = new Image(); o = T2IMG[id] = { im, ok: false }; im.onload = () => { o.ok = im.naturalWidth > 0; }; im.onerror = () => { o.ok = false; }; im.src = 'assets/town2/' + id; } return o.ok ? o.im : null; };   // id = 파일 이름(확장자 포함)
  const STAGE_NAMES = ['개척촌', '마을', '읍', '도시', '성채 도시'];

  // id, 이름, gx, gy, w, d, 등장 단계, 해금 조건, 특별(퀘스트 필요), 그림 크기(w,h), 교체 대상
  const B = [
    ['guild', '길드 본관', 9, 9, 2, 2, 0, '항상', 0, 240, 269],
    ['castle', '영주의 성', 2, 2, 4, 4, 0, '항상 (단계에 따라 성장)', 0, 360, 297],
    ['inn', '여관', 8, 14, 2, 2, 0, '개척촌', 0, 205, 181],
    ['potion', '물약 상점', 14, 14, 2, 2, 1, '마을 단계', 0, 205, 183],
    ['smith', '대장간', 16, 14, 2, 2, 1, '마을 단계 (장비 제작·판매 통합)', 0, 205, 163],
    ['church', '성당', 8, 2, 2, 2, 0, '특별 퀘스트(D) 주교 구출', 1, 205, 291],
    ['cathedral', '대성당', 8, 2, 2, 2, 3, '성당 + 도시 단계 + 2번째 특별 퀘스트(A)', 1, 215, 220, 'church'],
    ['magic', '마법 학원', 2, 8, 2, 2, 1, '특별 퀘스트(C) 폭주 실험체', 1, 205, 212],
    ['tower', '마탑', 2, 8, 2, 2, 3, '마법 학원 + 도시 단계 + 2번째 특별 퀘스트(A)', 1, 150, 373, 'magic'],
    ['observ', '천문대', 2, 10, 2, 2, 2, '특별 퀘스트(B) 별이 떨어진 자리', 1, 205, 213],
    ['theater', '극장', 10, 2, 2, 2, 2, '특별 퀘스트(B) 저주받은 가희', 1, 205, 189],
    ['library', '대도서관', 4, 8, 2, 2, 2, '탐사 특별 퀘스트로 발견 (전설)', 1, 205, 163],
    ['arena', '투기장', 2, 14, 2, 2, 1, '특별 퀘스트(C) 떠돌이 검투사단', 1, 215, 162],
    ['dojo', '수련원', 4, 14, 2, 2, 1, '특별 퀘스트(C) 산중의 노사부', 1, 205, 158],
    ['hunter', '사냥꾼 조합', 2, 16, 2, 2, 0, '특별 퀘스트(D) 거대 짐승 사냥', 1, 205, 162],
    ['alchemy', '연금 공방', 14, 14, 2, 2, 2, '특별 퀘스트(B) 연금술사의 유산 (물약 상점 교체)', 1, 205, 183, 'potion'],
    ['tent', '미라의 천막', 16, 12, 2, 2, 1, '리퀘스트로 열림 (점술가의 품목 town: tent)', 0, 160, 151],   // 5-16 (2026-12-02): 그림 · 자리 [임시]
    ['watch', '망루', 19, 9, 1, 1, 0, '특별 퀘스트(D) 산적 두목 추적', 1, 100, 249],
].map(r => ({ id: r[0], name: r[1], gx: r[2], gy: r[3], w: r[4], d: r[5], st: r[6], req: r[7], special: !!r[8], sw: r[9], sh: r[10], replaces: r[11] || null }));
  // 배치 툴(tools/town_editor.html)이 내보낸 js/town_layout.js 가 있으면 위치·크기를 덮어씀
  const LAY = root.TOWN_LAYOUT || {};
  for (const b of B) { const o = LAY[b.id]; b.sc = 1; if (o) { b.gx = o.gx; b.gy = o.gy; b.w = o.w; b.d = o.d; b.sc = o.sc || 1; } b.L1 = { gx: b.gx, gy: b.gy, w: b.w, d: b.d }; }
  /* 121절 가 (결정 42-331 · 42-337 ~ 42-339): 켠 판의 건물 자리 — 핵심 건물은 구역의 앞 모서리 · 길드 회관 4 × 4(town2/guild_hall.png). 나머지는 TOWN_LAYOUT 그대로 */
  const LAY2 = { guild: { gx: 8, gy: 8, w: 4, d: 4 }, church: { gx: 10, gy: 4 }, cathedral: { gx: 10, gy: 4 }, potion: { gx: 4, gy: 10 }, alchemy: { gx: 4, gy: 10 }, dojo: { gx: 4, gy: 16 }, tent: { gx: 16, gy: 14 } };
  const T2FILE = { guild: 'guild_hall' };   // 켠 판의 그림 이름이 id와 다른 것
  // 다리 (지면판에는 없음): 왼쪽은 1단계부터, 오른쪽은 2단계(마을)부터. 재질: 1단계 통나무 / 2~3단계 보강 목재 / 4~5단계 석조
  // gx,gy,w,d = 다리가 놓이는 칸(왼쪽은 +gy 방향, 오른쪽은 +gx 방향으로 강을 건넘). 배치 툴로 위치·크기 조정 가능
  const BR = [
    { id: 'bridgeL', name: '왼쪽 다리', gx: 9, gy: 23, w: 2, d: 4, sc: 1, st: 0, flip: false },
    { id: 'bridgeR', name: '오른쪽 다리', gx: 22, gy: 8, w: 4, d: 2, sc: 1, st: 1, flip: true },
  ];
  for (const b of BR) { const o = LAY[b.id]; if (o) { b.gx = o.gx; b.gy = o.gy; b.w = o.w; b.d = o.d; b.sc = o.sc || 1; } }
  const bridgeMat = st => st <= 0 ? 1 : st <= 2 ? 2 : 3;
  /* 120-3 (결정 42-335 · 42-336): 켠 판의 다리 — 길 띠(6 ~ 8칸째)에 맞춘 자리 · 그림 town2/bridge1 ~ 3.png(없으면 지금 그림). 값은 assets/town2/bridges.json을 옮겨 적음 */
  const BR2 = [
    { id: 'bridgeL', gx: 6, gy: 22.25, w: 2, d: 5, sc: 1, st: 0, flip: false },
    { id: 'bridgeR', gx: 22.25, gy: 6, w: 5, d: 2, sc: 1, st: 1, flip: true }];   // 오른쪽은 같은 그림을 좌우로 뒤집음(ax → w − ax)
  const BM2 = { 1: [618, 378, 179.5, 359.2], 2: [624, 372, 183.7, 352.8], 3: [627, 396, 188.8, 369.6] };   // [w, h, ax, ay] 파일 화소 · 0.5배 · (ax, ay) = 칸의 앞 꼭짓점 (gx + w, gy + d)
  const CASTLE_H = [[360, 297], [360, 308], [370, 317], [370, 317], [370, 314]];
  const RUMOR = [[7, 5], [5, 7], [7, 11], [11, 7], [13, 5], [5, 13], [13, 11], [11, 13]];
  const PATHS = [[[7, 19.9], [7, 7]], [[19.9, 7], [7, 7]], [[7, 13], [1, 13], [1, 1]]];
  /* 226절 나 (K-114): 켠 판의 길 — 문의 가운데에서 들어와 가까운 문기둥의 그림(x 441 ~ 501 · 동쪽은 뒤집은 자리)보다 위로 지나 길 가운데로. 5단계의 탑은 길보다 높아 그 앞에 다시 그림(GATE5) */
  const PATHS2 = [[[6.99, 19.89], [6.33, 18.43], [6.46, 17.17], [7.0, 16.3], [7, 7]], [[19.89, 6.99], [18.43, 6.33], [17.17, 6.46], [16.3, 7.0], [7, 7]], PATHS[2]];
  const GATE5 = [[472, 662], [501, 722], [499, 734], [494, 748], [449, 748], [446, 734], [445, 722]];   // 5단계 서쪽 문의 가까운 탑(지붕과 몸의 윗부분) — 동쪽은 1920 − x
  const LINES = ['요즘 성 쪽이 부쩍 시끄럽더군.', '길드에 새 의뢰가 붙었대.', '여관 맥주가 오늘따라 맛있어.', '저 모험가, 어제 큰 건을 해냈다지?', '대장간 불이 꺼질 날이 없네.', '마을이 점점 커지는 것 같아.', '북쪽 숲에서 이상한 소문이 돌아.', '물약값이 또 올랐다니까.'];

  // 매니페스트 등록 (assets.js 가 읽기 전에 실행됨). 파일이 없으면 조용히 건너뜀
  const M = root.ASSET_MANIFEST.items;
  // 단계별 지면판 (1~5단계: 개척촌 흙길 → 자갈 → 거친 돌길 → 정돈된 돌길·성벽 → 판석·성채)
  for (let i = 1; i <= 5; i++) M['town_plate' + i] = { src: `town/plate_s${i}.jpg`, w: 1920, h: 1080, ax: 0, ay: 0, color: '#8aa36a', optional: true };
  for (const k of ['autumn', 'winter', 'rain']) M['town_plate20_' + k] = { src: `town/plate20_${k}.jpg`, w: 1920, h: 1080, ax: 0, ay: 0, color: '#8aa36a', optional: true };   // 1단계(개척촌) 계절 판
  for (const b of B) if (b.id !== 'castle') M['town_' + b.id] = { src: `town/${b.id}.png`, w: b.sw, h: b.sh, ax: 0.5, ay: 1, color: '#c9b48a', optional: true };
  for (let i = 1; i <= 3; i++) M['town_bridge' + i] = { src: `town/bridge${i}.png`, w: 600, h: 415, ax: 0.5, ay: 0.5, color: '#8a6a45', optional: true };
  CASTLE_H.forEach((c, i) => { M['town_castle' + (i + 1)] = { src: `town/castle${i + 1}.png`, w: c[0], h: c[1], ax: 0.5, ay: 1, color: '#c9b48a', optional: true }; });
  // 하늘 연출 그림 (없으면 코드로 그린 임시 그림 사용)
  for (let i = 1; i <= 4; i++) M['town_cloud' + i] = { src: `town/sky/cloud${i}.png`, w: 640, h: 340, ax: 0, ay: 0, optional: true }; // 2배 저장, 0.5배로 그림
  M.town_bird = { src: 'town/sky/bird.png', w: 256, h: 64, ax: 0.5, ay: 0.5, optional: true };
  // 민가 (2026-11-13 docs/design/town_houses_v1.md). 세트별 [파일 w, h, 앞 모서리 ax, ay] — 2배 저장, 0.5배로 그림 (tools/town_editor.html과 같음)
  const HM = { '1x1_s1_f1': [225, 226, 112, 223], '1x1_s2_f1': [226, 220, 112, 218], '1x1_s3_f1': [226, 221, 112, 218], '1x1_s3_f2': [225, 288, 114, 285], '1x1_s5_f1': [225, 249, 112, 246], '1x1_s5_f2': [226, 312, 111, 310],
    '1x2_s2_f1': [343, 283, 112, 282], '1x2_s3_f1': [343, 284, 111, 282], '1x2_s3_f2': [343, 348, 113, 347], '1x2_s5_f1': [342, 308, 112, 307], '1x2_s5_f2': [343, 373, 110, 371] };
  for (const k in HM) for (let c = 0; c < 4; c++) M['town_house_' + k + '_c' + c] = { src: `town/houses/${k}_c${c}.png`, w: HM[k][0], h: HM[k][1], ax: HM[k][2] / HM[k][0], ay: HM[k][3] / HM[k][1], color: '#b98d5e', optional: true };
  const H_LOOK = ['s1_f1', 's2_f1', 's3_f1', 's3_f2', 's5_f2'];   // 집 레벨 1~5 → 그림 (초가 · 목조 · 회반죽 · 회반죽 2층 · 석조)
  const SLOT_BY = {}; for (const r of ((root.GAME_DATA || {}).townHouses || [])) SLOT_BY[r[0]] = { gx: r[1], gy: r[2], w: r[3], d: r[4], c: r[6] };
  /* 121절 나 (결정 42-339): 켠 판의 집 자리 57 — [차례, gx, gy, w, d, 열리는 단계]. 차례 = townHouses의 줄 순서(크기 · 단계는 같고 칸만 새로). 58번째부터는 켠 판에서 그리지 않음
     226절 가 (K-120 · 42-704): 자리의 차례를 다시 정함 — 큰 건물(여관 · 대장간 · 물약 상점 · 특별 건물) 바로 뒤의 칸(64칸 가운데 33)은 맨 나중에. 앞의 그림에 60% 넘게 가려지는 집이 1 · 2단계 0채(20채까지) · 3단계부터는 칸이 모자라 가장 덜 가려지는 차례 */
  const HOUSE2 = [[1, 2, 11, 1, 1, 1], [2, 14, 16, 1, 1, 1], [3, 14, 5, 1, 1, 1], [4, 14, 14, 1, 1, 1], [5, 14, 8, 1, 1, 1], [6, 8, 4, 1, 1, 1], [7, 11, 14, 1, 1, 1], [8, 4, 14, 1, 1, 1], [9, 17, 8, 1, 1, 2], [10, 5, 8, 1, 1, 2], [11, 2, 14, 1, 1, 2], [12, 15, 5, 1, 1, 2], [13, 3, 14, 1, 1, 2], [14, 14, 15, 1, 1, 2], [15, 5, 14, 1, 1, 2], [16, 17, 9, 1, 1, 2], [17, 11, 15, 1, 1, 2], [18, 3, 11, 1, 1, 2], [19, 5, 9, 1, 1, 2], [20, 14, 17, 1, 1, 2], [21, 8, 14, 2, 1, 2], [22, 15, 11, 1, 1, 2], [23, 14, 10, 1, 2, 2], [24, 8, 5, 1, 1, 3], [25, 9, 5, 1, 1, 3], [26, 15, 8, 1, 1, 3], [27, 4, 8, 1, 1, 3], [28, 5, 15, 1, 1, 3], [29, 2, 9, 2, 1, 3], [30, 15, 17, 1, 1, 3], [31, 14, 2, 1, 2, 3], [32, 16, 8, 1, 1, 3], [33, 10, 14, 1, 1, 3], [34, 8, 15, 1, 1, 3], [35, 2, 8, 1, 1, 3], [36, 2, 10, 1, 1, 3], [37, 8, 2, 1, 1, 3], [38, 14, 4, 1, 1, 3], [39, 15, 10, 1, 1, 3], [40, 9, 15, 2, 1, 4], [41, 3, 10, 1, 1, 4], [42, 14, 9, 1, 1, 4], [43, 15, 14, 1, 1, 4], [44, 15, 2, 1, 1, 4], [45, 15, 3, 1, 1, 4], [46, 15, 4, 1, 1, 4], [47, 8, 3, 1, 1, 4], [48, 15, 15, 1, 1, 4], [49, 4, 9, 1, 1, 4], [50, 3, 15, 2, 1, 4], [51, 15, 9, 1, 1, 4], [52, 2, 15, 1, 1, 4], [53, 15, 16, 1, 1, 4], [54, 3, 8, 1, 1, 4], [55, 16, 9, 1, 1, 4], [56, 9, 4, 1, 1, 4], [57, 9, 2, 1, 2, 5]];
  const SLOT2 = {}; HOUSE2.forEach((r, i) => { const o = ((root.GAME_DATA || {}).townHouses || [])[i]; if (o) SLOT2[o[0]] = { gx: r[1], gy: r[2], w: r[3], d: r[4], c: o[6] }; });
  function houseDraws(s) {   // 지어진 집 → 그릴 정보. 1×2 자리는 2레벨(목조)부터 1×2, 그 전에는 앞 칸에 1×1
    const out = [];
    for (const h of (s.houses || [])) {
      const sl = (ON2 ? SLOT2 : SLOT_BY)[h.slot]; if (!sl) continue;
      const big = sl.w * sl.d === 2 && h.lv >= 2, w = big ? sl.w : 1, d = big ? sl.d : 1;
      const gx = sl.gx + (sl.w - w), gy = sl.gy + (sl.d - d);   // 1×1일 때는 앞 칸
      out.push({ k: (big ? '1x2_' : '1x1_') + H_LOOK[h.lv - 1], c: sl.c, gx, gy, w, d, flip: big && sl.w === 2, depth: gx + w + gy + d });
    }
    return out;
  }
  /* 120-1 (결정 42-325): 켠 판의 새 집 — assets/town2/houses/<꼴>.png 11장(지붕색은 재료가 정함 · 색 번호 c는 쓰지 않음). 값은 houses.json의 sets를 옮겨 적음 [w, h, ax, ay](파일 화소 · 0.5배 · (ax, ay) = 차지한 칸의 앞 꼭짓점) */
  const HM2 = { '1x1_s1_f1': [190, 234, 95, 234], '1x1_s2_f1': [190, 241, 95, 241], '1x1_s3_f1': [190, 244, 95, 244], '1x1_s3_f2': [190, 372, 95, 372], '1x1_s5_f1': [190, 241, 95, 241], '1x1_s5_f2': [190, 374, 95, 374],
    '1x2_s2_f1': [275, 281, 95, 281], '1x2_s3_f1': [275, 284, 95, 284], '1x2_s3_f2': [275, 413, 95, 413], '1x2_s5_f1': [275, 282, 95, 282], '1x2_s5_f2': [275, 429, 95, 429] };
  function drawHouse(g, hd) {
    if (ON2 && HM2[hd.k]) { const im = t2Img('houses/' + hd.k + '.png'); if (im) { const m = HM2[hd.k], X = px(hd.gx + hd.w, hd.gy + hd.d), Y = py(hd.gx + hd.w, hd.gy + hd.d), W = m[0] * 0.5, H = m[1] * 0.5, ax = hd.flip ? W - m[2] * 0.5 : m[2] * 0.5, x = X - ax, y = Y - m[3] * 0.5;
      shade2(g, hd); if (hd.flip) { g.save(); g.translate(x + W, y); g.scale(-1, 1); g.drawImage(im, 0, 0, W, H); g.restore(); } else g.drawImage(im, x, y, W, H); return; } }   // 2 × 1(gx로 긴 집)은 좌우 반전 · 새 그림이 없으면 아래의 지금 그림
    const it = root.Assets.items['town_house_' + hd.k + '_c' + hd.c], m = HM[hd.k]; if (!m) return;
    const X = px(hd.gx + hd.w, hd.gy + hd.d), Y = py(hd.gx + hd.w, hd.gy + hd.d), W = m[0] * 0.5, H = m[1] * 0.5, ax = hd.flip ? W - m[2] * 0.5 : m[2] * 0.5, x = X - ax, y = Y - m[3] * 0.5;
    if (it && it.img) { if (hd.flip) { g.save(); g.translate(x + W, y); g.scale(-1, 1); g.drawImage(it.img, 0, 0, W, H); g.restore(); } else g.drawImage(it.img, x, y, W, H); }
    else { g.fillStyle = ['#c0392b', '#2f5fb3', '#3f8a3a', '#e08a2a'][hd.c] || '#b98d5e'; g.beginPath(); g.moveTo(X, Y - 10); g.lineTo(X - HX, Y - HY - 10); g.lineTo(X, Y - 2 * HY - 10); g.lineTo(X + HX, Y - HY - 10); g.closePath(); g.fill(); }
  }

  const Town = { active: false };
  let stage, getS, hooks, ui = null, cv, hover = null, sel = null, T = 0, override = -1, res = new Map(), bub = null, nextBub = 3, mouse = { x: -1, y: -1 };

  const popStage = s => { let k = 0; for (const t of s.cfg.town.stages) if (s.pop >= t) k++; return k; };
  const curStage = s => override >= 0 ? override : popStage(s);
  const unl = s => (s.townUnlock = s.townUnlock || {});
  const REQ_BUILD = { smith: 1, potion: 1, tent: 1 };   // 5-16: 미라의 천막도 townUnlock.tent로

  function status(b, s) {
    const st = curStage(s);
    if (REQ_BUILD[b.id]) return unl(s)[b.id] ? { on: true, text: '운영 중' } : { on: false, text: '리퀘스트를 들어주면 지어집니다' };   // 2026-11-16: 대장간 · 물약 상점은 서브 퀘스트(#19 · #20)로만 해금 (2026-11-13 결정)
    if (st < b.st) return { on: false, text: `${STAGE_NAMES[b.st]} 단계부터 등장합니다 (현재 ${STAGE_NAMES[st]})` };
    if (b.special && !unl(s)[b.id]) return { on: false, text: '특별 퀘스트를 완료하면 지어집니다' };
    return { on: true, text: '운영 중' };
  }
  // 이번 프레임에 그릴 건물 (교체 규칙 반영)
  function visible(s) {
    const on = B.filter(b => status(b, s).on), hide = new Set(on.map(b => b.replaces).filter(Boolean));
    return on.filter(b => !hide.has(b.id));
  }
  const keyOf = (b, s) => b.id === 'castle' ? 'town_castle' + (curStage(s) + 1) : 'town_' + b.id;
  const t2Of = (b, s) => ON2 ? t2Img((b.id === 'castle' ? 'castle' + (curStage(s) + 1) : T2FILE[b.id] || b.id) + '.png') : null;   /* 120절 나: 켠 판의 새 그림(없으면 null → 지금 그림) */
  const sizeOf = (b, s) => { const im2 = t2Of(b, s); if (im2) return [im2.naturalWidth * 0.5, im2.naturalHeight * 0.5]; const it = root.Assets.items[keyOf(b, s)], d = it ? [it.w, it.h] : [b.sw, b.sh]; return [d[0] * b.sc * S, d[1] * b.sc * S]; };
  const anchor = b => [px(b.gx + b.w, b.gy + b.d), py(b.gx + b.w, b.gy + b.d)];
  const depth = b => b.gx + b.w + b.gy + b.d;

  function inPoly(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; } return c; }
  const foot = b => [[px(b.gx, b.gy), py(b.gx, b.gy)], [px(b.gx + b.w, b.gy), py(b.gx + b.w, b.gy)], [px(b.gx + b.w, b.gy + b.d), py(b.gx + b.w, b.gy + b.d)], [px(b.gx, b.gy + b.d), py(b.gx, b.gy + b.d)]];
  function hit(b, s, x, y) {
    const [ax, ay] = anchor(b), [w, h] = sizeOf(b, s);
    if (inPoly(foot(b), x, y)) return true;
    return Math.abs(x - ax) < w * 0.4 && y > ay - h && y < ay - 8;
  }
  /* 210절 파 (V-59): 켠 판(town2)은 눌린 자리에 보이는 건물이 열리게 — 그림의 네모가 아니라 그려진 곳만 받음(전: 길드 그림의 빈 모서리가 성문을 덮어 성의 19%를 누르면 길드가 열림).
     T2HIT = 그림마다 32 × 32칸의 그려진 자리(칸마다 진하기 40%부터 · 한 줄 = 16진수 여덟 자리 · 위에서 아래로) — assets/town2의 그림에서 만든 값(브라우저가 파일로 연 그림의 화소를 읽지 못해 적어 둠). 그림을 바꾸면 다시 만듦 · 표에 없는 그림은 옛 법대로 */
  const T2HIT = {alchemy: '00003000000070000021be00003ffc00003ffc00007ffe00007ffe0001ffff8003ffffc00ffffff03ffffffc7ffffffe3ffffffc3ffffff83ffffffc3ffffffc3ffffff83ffffff83ffffff83ffffff83ffffffc3ffffffc3ffffff83ffffff83ffffff83ffffff83ffffffc3ffffffc07ffffe0007fff00000ff80000018000', arena: '0000000000ffff0003ffffc00ffffff03ffffff83ffffffc7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe3ffffffe3ffffff80ffffff807ffffc000ffffc0003bdc00000000000000000000000000', castle1: '00000000000260000003f0000003f0000007f800000ff800001ffc00003ff800001ff800001ff800001ff800003ffc00007fff0001ffff8007ffffe00ffffff03ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc1ffffff80ffffff003ffffc001ffff80007ffe00003ffc00000ff0000007e0000001800000000000', castle2: '000000000000e00000000000000180000003c0000007e000001ff800003ffc00001ff800001ff800001ff800001ff800001ff800001ff800007ffe0000ffff0003ffffc00ffffff03ffffffc7ffffffe7ffffffc3ffffffc3ffffffc3ffffffc3ffffffc0ffffff003ffffc000ffff00003ffc00000ff0000003c00000000000', castle3: '000000000000e00000000000000180000007e000003ffc00003ffc00003ffc00003ffc00003ffc00003ffc00003ffc000c3ffc0c003ffc00183ffc183c3ffc3c7effff7e7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc7ffffffe3ffffffc07ffffe001ffff80003ffc00001ff0000007e00000018000', castle4: '000080000000000000218000000180000067e600007ffe00007ffe00007ffe00003ffc00003ffc00003ffc00003ffc00003ffc00003ffc00203ffc00003ffc00203ffc0470ffff0e77ffffee7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe0ffffff007ffffc0007ffe00003ff8000003c0000001800000000000', castle5: '000000000000e0000000000000018000000180000027e300004ff200005ffe0000ffff00007ffe00007ffe00007ffe00007ffe00007ffe00007ffe00307ffe06207ffe04207ffe04707ffe8e71ffff9e7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe3ffffffc07ffffc0007ffe00001ff0000003c00000000000', cathedral: '000100000000800000018000000180000001c0000003c0000003c0000007e0000007e000000ff000001ff800001ff800003ffc00007fff00007fff0030ffffcc33ffffec3ffffffc3ffffffe3ffffffc7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe07ffffe0001ffc000003c000', church: '000000000001800000018000000180000003c0000003c0000007e000000ff000000ff000000ff700000fff80000fffc000ffffe003ffffe007fffff00ffffff83ffffffc3ffffffc3ffffffc3ffffffc7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffe7ffffffefffffffe03ffff80003ff8000007e000', dojo: '0000000000000c0000001c0000007e000003fe00000fff00003fff80007fff8001ffffc007fffff07fffffffffffffff7ffffffe3ffffffc1ffffff81ffffff81ffffff81ffffff81ffffff81ffffff81ffffff81ffffff81ffffff83ffffffc1ffffff807ffffe00fffff8007fffe0001fff800007fe0000003c00000000000', guild_hall: '000080000000800000018000000180000003c000001fd800003ff80000fffc8001ffffc007ffffc01ffffff07ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc1ffffff81ffffff81ffffff81ffffff81ffffff83ffffffc1ffffff807ffffe001ffff80007ffe00001ff8000007e0000001800000000000', hunter: '0000000000001f0000001f0000001f0000007f800003ff80000fffc0007fffe000ffffe003fffff007fffff80ffffffc3ffffffe7ffffffe7ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc0ffffff003ffffc0007fff00001ffc00000ff0000003c00000000000', inn: '000180000007e000001ff800007ffe0001ffff8007ffffe03ffffffcffffffff7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc1ffffff81ffffff83ffffff87ffffff87ffffff87ffffff83ffffff83ffffffc3ffffffc1ffffff803ffffc0007ffe00001ff8000003c00000000000', library: '000000000003c000000ff000001ff800001ff800001ff800007ffe0003ffffc00ffffff07ffffffe7ffffffe7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc7ffffffe7ffffffe7ffffffe1ffffff807ffffc0003fff00001ff8000007e00000018000', magic: '00000000000000000000060000001f80000c3fc0001c7fe0003e7fe0007f7fc000ffffc001ffffe003fffff00ffffff03ffffffc7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc07ffffe0003ffe00000ff00000018000', observ: '0001c000003ff80000ffff7001fffff803fffff807ffffe007ffffe00fffffe00ffffff03ffffffc7ffffffe7ffffffe7ffffffc3ffffffc3ffffffc3ffffffc7ffffffc7ffffffc7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc7ffffffe7ffffffe1ffffff803ffffc0003ffe00000ff00000018000', potion: '000001000000038000000780000107c00003dfe00007ffe0000fffe0003fffe0007fffe003ffffe01ffffff87ffffffe7ffffffe7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc1ffffff81ffffff81ffffff81ffffff81ffffff81ffffff81ffffff807ffffe0007ffe00000ff00000018000', smith: '00000180000003000000030000000f8000000f8000001f800003ff80000fffc0003fffe000fffff003fffff80ffffff83ffffffc7ffffffe3ffffffc3ffffffc3ffffffc1ffffffc1ffffffc1ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc0ffffff003ffffc0007fff00001ffe00000ffe000003fe0000000000', tent: '000000000000000000018000000180000007e000003ff800007ffe0000ffff0001ffff8013ffffc81ffffff81ffffff81ffffff81ffffff81ffffff83ffffffc3ffffffc3ffffffc1ffffff81ffffff85ffffff85ffffffabfffffff3ffffffc0ffffff007ffffe000ffff80003ffe00001ff8000007e0000001800000008000', theater: '000000000003c000001ff800007ffe0001ffff8007ffffe01ffffff87ffffffe7ffffffe3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc3ffffffc07ffffc0007fff00003ff8000007e00000000000', tower: '0001000000018000000180000003c000000ff000001ff800007ffe0019ffff983ffffffc3ffffffc1ffffff81ffffff81ffffff81ffffff83ffffffc1ffffff81ffffff81ffffff81ffffff83ffffff81ffffff81ffffff81ffffff81ffffff83ffffffc1ffffff83ffffff83ffffffc3ffffffc07ffffe0003ffc000003c000', watch: '000100000007c000000ff000003ff80000fffe0003ffffc03ffffff87ffffffc1ffffff01dffffb03efffefc7ffffffc7ffffffe3ffffff80fffffe00707e0e0077ffce00fffe7e007ffffe007ffffe007ffffe00fffffe01ffff3f00fffffe00ffff7f00ffffff00ffffff01ffffff83ffffff81ffffff8003fff000007e000'};
  function seen2(b, s, x, y) {   // 그려진 곳인가 — 참 · 거짓 · null(켠 판이 아님 · 표에 없음)
    const im = t2Of(b, s), M = im && T2HIT[b.id === 'castle' ? 'castle' + (curStage(s) + 1) : T2FILE[b.id] || b.id]; if (!M) return null;
    const [ax, ay] = anchor(b), [w, h] = sizeOf(b, s), i = Math.floor((x - ax + w / 2) / w * 32), j = Math.floor((y - ay + h) / h * 32); if (i < 0 || j < 0 || i > 31 || j > 31) return false;
    return !!((parseInt(M.substr(j * 8 + (i >> 2), 1), 16) >> (3 - (i & 3))) & 1); }
  function pick(s, x, y) {
    geo(s); let best = null;
    if (ON2) { const V = visible(s), D = new Map(V.map(b => [b, seen2(b, s, x, y)])); for (const b of V) if ((D.get(b) === true || (D.get(b) == null && hit(b, s, x, y))) && (!best || depth(b) > depth(best))) best = b; if (best) return best;
      for (const b of V) if (inPoly(foot(b), x, y) && (!best || depth(b) > depth(best))) best = b; return best; }   // 그려진 건물이 없는 자리는 바닥 칸만
    for (const b of visible(s)) if (hit(b, s, x, y) && (!best || depth(b) > depth(best))) best = b;
    return best;
  }

  // ---------- 거주 모험가 ----------
  const CLS = () => root.ASSET_MANIFEST.CLS;
  function syncRes(s) {
    const list = s.advs.filter(a => a.alive && a.state !== 'quest').slice(0, 6), ids = new Set(list.map(a => a.id));
    for (const id of [...res.keys()]) if (!ids.has(id)) res.delete(id);
    list.forEach((a, i) => {
      if (res.has(a.id)) return;
      const PT = ON2 ? PATHS2 : PATHS, path = PT[i % PT.length], seg = Math.floor(Math.random() * (path.length - 1));
      res.set(a.id, { a, path, seg, t: Math.random(), fwd: Math.random() < 0.5, pause: 0, dir: 'down', x: 0, y: 0, ph: Math.random() * 6 });
    });
  }
  function moveRes(r, dt) {
    if (r.pause > 0) { r.pause -= dt; r.moving = false; place(r); return; }
    const A = r.path[r.seg], Bp = r.path[r.seg + 1], len = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]) || 1;
    r.t += (r.fwd ? 1 : -1) * 0.9 * dt / len; r.moving = true;
    if (r.t >= 1 || r.t <= 0) {
      r.t = r.t >= 1 ? 1 : 0;
      const nxt = r.seg + (r.fwd ? 1 : -1);
      if (nxt < 0 || nxt >= r.path.length - 1) { r.fwd = !r.fwd; r.pause = 1.5 + Math.random() * 3; } else { r.seg = nxt; r.t = r.fwd ? 0 : 1; }
    }
    place(r);
  }
  function place(r) {
    const A = r.path[r.seg], Bp = r.path[r.seg + 1], gx = A[0] + (Bp[0] - A[0]) * r.t, gy = A[1] + (Bp[1] - A[1]) * r.t;
    const x = px(gx, gy), y = py(gx, gy);
    if (r.moving) { const dx = x - r.x, dy = y - r.y; if (r.x || r.y) r.dir = Math.abs(dx) >= Math.abs(dy) * 0.6 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    r.x = x; r.y = y; r.gd = gx + gy;
  }
  function drawRes(g, r, T) { // 마을 거주 모험가: 길드 로비와 같은 시트(걷기·서 있기)를 씀. 그림은 한 방향뿐이라 왼쪽·위로 갈 때 좌우반전
    const a = r.a, I = root.Iso, A = root.Assets;
    if (I) {
      const ik = I.charKey(CLS()[a.core] || 'warrior', a.id % 2 ? 'm' : 'f'), moving = !!r.moving;
      const it = A.items[`iso_${ik}_${moving ? 'walk' : 'idle'}`], sc = 0.56 * S;   // 키가 예전 마을 그림과 같도록(길드 안보다 작게) 줄임
      if (it && it.ok) {
        const f = moving ? Math.floor(T * 30) % 24 : Math.floor(T * 12 + r.ph * 5) % 36, sh = moving ? I.SH.walk : I.SH.idle;
        g.fillStyle = 'rgba(40,24,10,.22)'; g.beginPath(); g.ellipse(r.x, r.y - 2, 14 * S, 5 * S, 0, 0, 7); g.fill();
        I.frame(g, it.img, sh, f % 12, Math.floor(f / 12), r.x, r.y, moving && (r.dir === 'left' || r.dir === 'up'), 1, sc);
        return;
      }
    }
    const c = CLS()[a.core] || 'warrior', sex = a.id % 2 ? 'm' : 'f', k = `chr_${c}_${sex}_walk`, it = root.Assets.items[k], sc = 0.7 * S;
    if (it && it.ok) {
      const rows = it.sheet.rows, cs = it.img.height / rows.length, f = cs / it.sheet.cell, row = Math.max(0, rows.indexOf(r.dir));
      const fr = r.moving ? Math.floor((T * it.sheet.fps) % it.sheet.cols) : 0, pv = it.sheet.pivotY * f;
      const k2 = sc / f; g.drawImage(it.img, fr * cs, row * cs, cs, cs, r.x - cs * k2 / 2, r.y - pv * k2, cs * k2, cs * k2);
    } else {
      const sk = `chr_${c}_${sex}_front`, im = root.Assets.items[sk];
      if (im && im.img) g.drawImage(im.img, r.x - 40 * sc, r.y - 150 * sc + Math.sin(T * 8 + r.ph) * (r.moving ? 2 : 0), 80 * sc, 150 * sc);
      else { g.fillStyle = '#4a78b8'; g.beginPath(); g.ellipse(r.x, r.y - 24, 9, 24, 0, 0, 7); g.fill(); }
    }
  }

  // ---------- 그리기 ----------
  // 임시 지면 (20×20 지면판이 나오기 전까지): 풀밭 + 흙길 + 구역
  function ground(g) {
    const P = (x, y) => [px(x, y), py(x, y)], quad = (x, y, w, d, f, s, lw) => { g.beginPath(); [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].forEach((p, i) => { const q = P(p[0], p[1]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); }); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
    g.fillStyle = '#7d9a5c'; g.fillRect(0, 0, 1920, 1080);
    quad(0, 0, N, N, '#d3b27f', '#5a3a22', 5);
    for (const a of [2, 8, 14]) for (const b of [2, 8, 14]) quad(a, b, 4, 4, '#93ad68', 'rgba(60,40,20,.5)', 2);
  }
  /* 120절 다: 켠 판의 임시 바닥 — 풀색 마름모 + 길 띠(칸 0 ~ 1 · 6 ~ 7 · 12 ~ 13 · 18 ~ 19) + 강 · 다리(지금 자리 · 단색). 한 번 그려 두고 씀 */
  let g2Cv = null;
  function ground2(wg, st) {
    if (!g2Cv) {
      g2Cv = document.createElement('canvas'); g2Cv.width = 1920; g2Cv.height = 1080; const g = g2Cv.getContext('2d');
      const quad = (x, y, w, d, f) => { g.beginPath(); [[x, y], [x + w, y], [x + w, y + d], [x, y + d]].forEach((p, i) => i ? g.lineTo(px(p[0], p[1]), py(p[0], p[1])) : g.moveTo(px(p[0], p[1]), py(p[0], p[1]))); g.closePath(); g.fillStyle = f; g.fill(); };
      g.fillStyle = '#7d9a5c'; g.fillRect(0, 0, 1920, 1080);
      const d = root.TOWN_SKY_DATA, k = GEO2.HY / GEO1.HY;   // 강: 지금 바탕 그림의 강(8px 칸)을 같은 칸 자리로 옮김 — 두 식의 차이는 세로로 줄이는 것뿐(y2 = OY2 + (y − OY1) × 21.24 / 24.64)
      if (d && d.river) { g.fillStyle = '#5f93b0'; for (const [tx, ty, rv] of d.river) if (rv >= 25) g.fillRect(tx, GEO2.OY + (ty - GEO1.OY) * k, 8, 8 * k + 1); }
      quad(0, 0, N, N, '#93ad68');
      for (const a of [0, 6, 12, 18]) { quad(a, 0, 2, N, '#c9a674'); quad(0, a, N, 2, '#c9a674'); }
    }
    wg.drawImage(g2Cv, 0, 0);
    for (const br of BR2) if (st >= br.st && !t2Img('bridge' + bridgeMat(st) + '.png')) { wg.beginPath(); [[br.gx, br.gy], [br.gx + br.w, br.gy], [br.gx + br.w, br.gy + br.d], [br.gx, br.gy + br.d]].forEach((p, i) => i ? wg.lineTo(px(p[0], p[1]), py(p[0], p[1])) : wg.moveTo(px(p[0], p[1]), py(p[0], p[1]))); wg.closePath(); wg.fillStyle = '#8a6a45'; wg.fill(); }   // 다리: 그 단계부터
  }
  // ---------- 하늘: 반투명 구름·그림자, 비둘기 무리 (2026-10-28) ----------
  // 그림 파일(town/sky/cloud1~4.png, town/sky/bird.png 가로 4칸 날갯짓 시트)이 있으면 그것을, 없으면 코드로 그린 임시 그림을 씀
  const SKY = {
    CLOUD_ALPHA: 0.6,        // 기본 투명도
    CLOUD_NEAR_ALPHA: 0.15,   // 커서가 구름 한가운데 있을 때
    CLOUD_SPEED: [28, 40],    // px/초 → 화면 가로지르기 약 60~90초
    CLOUD_COUNT: [2, 4],      // 화면에 동시에 떠 있는 수 (2026-11-02 1~3 → 2~4)
    CLOUD_SCALE: 1.2,         // 구름 전체 크기 배율 (1 = 파일 크기의 절반으로 표시, 2026-11-02 1.2로 확정)
    CLOUD_SCALE_VAR: [0.8, 1.25], // 구름마다 크기 차이
    WIND: [1, -0.23],         // 바람 방향: 왼쪽 아래 → 오른쪽 위, 구름 기울기와 같은 약 13° (2026-11-02)
    SHADOW_OFF: [150, 280],   // 그림자 위치 (해가 왼쪽 위)
    SHADOW_ALPHA: 0.16,
    BIRD_EVERY: [20, 40],     // 초
    BIRD_COUNT: [3, 6],
    BIRD_SPEED: [190, 250],
  };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let clouds = [], birds = [], nextBird = rnd(4, 10), cloudArt = null;
  // 임시 구름 그림: 부드러운 원 여러 개를 겹친 모양 3종 (몸체·그림자 한 쌍)
  function makeCloudArt() {
    const arts = [];
    const puff = (c, x, y, r, col, core) => { const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col + '1)'); gr.addColorStop(core, col + '.9)'); gr.addColorStop(1, col + '0)'); c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, 6.283); c.fill(); };
    for (let v = 0; v < 3; v++) {
      const W = 620 + v * 90, H = 340, P = 120, body = document.createElement('canvas'), sh = document.createElement('canvas');
      body.width = sh.width = W; body.height = sh.height = H;
      const b = body.getContext('2d'), s = sh.getContext('2d'), n = 7 + v * 2, blobs = [];
      for (let i = 0; i < n; i++) { const t = i / (n - 1), hump = Math.sin(t * Math.PI); blobs.push([P + (W - 2 * P) * t + rnd(-20, 20), H * 0.62 - hump * rnd(40, 80), rnd(48, 62) + hump * rnd(30, 48)]); }
      for (let i = 0; i < 4 + v; i++) blobs.push([P + rnd(0.15, 0.85) * (W - 2 * P), H * 0.42 + rnd(-20, 25), rnd(45, 75)]); // 위쪽 덩이
      for (const [x, y, r] of blobs) puff(s, x, y, r * 1.05, 'rgba(20,30,45,', 0.55);
      for (const [x, y, r] of blobs) puff(b, x, y + r * 0.22, r, 'rgba(178,190,210,', 0.55);      // 그늘진 아랫면
      for (const [x, y, r] of blobs) puff(b, x - r * 0.12, y - r * 0.12, r * 0.86, 'rgba(255,255,255,', 0.6); // 햇빛 받는 윗면
      arts.push({ body, sh, w: W, h: H });
    }
    return arts;
  }
  const fileArt = {};
  function cloudFiles(getImg) { const r = []; for (let k = 1; k <= 4; k++) if (getImg && getImg('town_cloud' + k)) r.push(k - 1); return r; }
  function cloudImg(i, getImg) {
    const im = getImg && getImg('town_cloud' + (i + 1));
    if (im) { // 파일 그림: 그림자용 실루엣은 한 번만 만들어 둠
      if (!fileArt[i] || fileArt[i].body !== im) { const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height, sh = document.createElement('canvas'); sh.width = nw; sh.height = nh;
        const c = sh.getContext('2d'); c.drawImage(im, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = 'rgb(20,30,45)'; c.fillRect(0, 0, nw, nh);
        fileArt[i] = { body: im, sh, w: nw * 0.5, h: nh * 0.5 }; }
      return fileArt[i];
    }
    return (cloudArt = cloudArt || makeCloudArt())[i % 3];
  }
  function spawnCloud(x) {
    const fs = cloudFiles(skyUpdate.getImg), i = fs.length ? fs[Math.floor(Math.random() * fs.length)] : Math.floor(Math.random() * 3), sc = rnd(SKY.CLOUD_SCALE_VAR[0], SKY.CLOUD_SCALE_VAR[1]) * SKY.CLOUD_SCALE;
    const y = x === undefined ? rnd(200, 1150) : rnd(-100, 900); // 새 구름은 왼쪽 아래쪽에서 들어와 오른쪽 위로 빠짐
    clouds.push({ i, sc, x: x === undefined ? -cloudImg(i, skyUpdate.getImg).w * sc - 20 : x, y, sp: rnd(SKY.CLOUD_SPEED[0], SKY.CLOUD_SPEED[1]), a: SKY.CLOUD_ALPHA, flip: false }); // 좌우 반전 안 함: 구름 4종 모두 오른쪽이 약 13° 올라간 기울기로 맞춤(2026-11-02)
  }
  let cloudTarget = 2;
  function skyReset() { clouds = []; birds = []; nextBird = rnd(4, 10); cloudTarget = Math.round(rnd(SKY.CLOUD_COUNT[0], SKY.CLOUD_COUNT[1])); for (let k = 0; k < cloudTarget; k++) spawnCloud(rnd(-300, 1700)); }
  function spawnFlock() {
    const fromLeft = Math.random() < 0.5, n = Math.round(rnd(SKY.BIRD_COUNT[0], SKY.BIRD_COUNT[1])), sp = rnd(SKY.BIRD_SPEED[0], SKY.BIRD_SPEED[1]);
    const y0 = rnd(150, 850), ang = rnd(-0.35, 0.35), vx = Math.cos(ang) * sp * (fromLeft ? 1 : -1), vy = Math.sin(ang) * sp;
    const x0 = fromLeft ? -60 : 1980;
    for (let k = 0; k < n; k++) { const row = Math.ceil(k / 2), side = k % 2 ? 1 : -1; // 느슨한 V자
      birds.push({ x: x0 - Math.sign(vx) * row * rnd(30, 45), y: y0 + side * row * rnd(18, 30), vx: vx * rnd(0.95, 1.05), vy, ph: rnd(0, 6.28), fr: rnd(9, 12), sz: rnd(0.62, 0.75) }); }
  }
  function skyUpdate(dt, mouse) {
    for (const c of clouds) {
      c.x += SKY.WIND[0] * c.sp * dt; c.y += SKY.WIND[1] * c.sp * dt;
      const art = cloudImg(c.i, skyUpdate.getImg), w = art.w * c.sc, h = art.h * c.sc, cx = c.x + w / 2, cy = c.y + h / 2;
      let target = SKY.CLOUD_ALPHA;
      if (mouse && mouse.x >= 0) { const d = Math.hypot((mouse.x - cx) / (w * 0.5), (mouse.y - cy) / (h * 0.5)), f = Math.min(1, Math.max(0, (d - 0.35) / 0.9)); target = SKY.CLOUD_NEAR_ALPHA + (SKY.CLOUD_ALPHA - SKY.CLOUD_NEAR_ALPHA) * f; }
      c.a += (target - c.a) * Math.min(1, dt * 5); c.done = c.x > 1960 || c.y + h < -40;
    }
    clouds = clouds.filter(c => !c.done);
    if (clouds.length < cloudTarget) { spawnCloud(); cloudTarget = Math.round(rnd(SKY.CLOUD_COUNT[0], SKY.CLOUD_COUNT[1])); }
    nextBird -= dt; if (nextBird <= 0) { spawnFlock(); nextBird = rnd(SKY.BIRD_EVERY[0], SKY.BIRD_EVERY[1]); }
    for (const b of birds) { b.x += b.vx * dt; b.y += b.vy * dt; b.ph += b.fr * dt; }
    birds = birds.filter(b => b.x > -200 && b.x < 2120 && b.y > -200 && b.y < 1280);
  }
  function drawBird(g, b, shadow, getImg) {
    const im = getImg && getImg('town_bird');
    if (im) { // 시트: 오른쪽을 향한 위에서 본 모습, 가로 4칸
      const fw = (im.naturalWidth || im.width) / 4, fh = im.naturalHeight || im.height, f = Math.floor(b.ph / 1.57) & 3, k = 40 * b.sz / fw;
      g.save(); g.translate(b.x, b.y); g.rotate(Math.atan2(b.vy, b.vx)); g.scale(k, k); if (shadow) g.filter = 'brightness(0)'; g.drawImage(im, f * fw, 0, fw, fh, -fw / 2, -fh / 2, fw, fh); g.restore(); return; }
    // 위에서 내려다본 비둘기: 진행 방향으로 회전, 날갯짓은 날개 길이·폭 변화로 표현
    const s = b.sz, open = 0.45 + 0.55 * Math.abs(Math.cos(b.ph)), span = 17 * s * open, chord = 6 * s * (1.25 - open * 0.5);
    const dark = shadow ? 'rgba(20,30,45,1)' : '#4a4f58', mid = shadow ? 'rgba(20,30,45,1)' : '#8d939d', light = shadow ? 'rgba(20,30,45,1)' : '#b9bec6';
    g.save(); g.translate(b.x, b.y); g.rotate(Math.atan2(b.vy, b.vx));
    for (const side of [-1, 1]) { // 날개
      g.fillStyle = mid; g.beginPath(); g.moveTo(2 * s, 0); g.quadraticCurveTo(1 * s, side * span * 0.6, -chord * 0.4, side * span); g.lineTo(-chord * 1.1, side * span * 0.92); g.quadraticCurveTo(-4 * s, side * span * 0.4, -3 * s, 0); g.closePath(); g.fill();
      if (!shadow) { g.fillStyle = dark; g.beginPath(); g.moveTo(-chord * 0.4, side * span); g.lineTo(-chord * 1.1, side * span * 0.92); g.lineTo(-chord * 0.6, side * span * 0.72); g.closePath(); g.fill(); }
    }
    g.fillStyle = light; g.beginPath(); g.ellipse(0, 0, 8 * s, 3.2 * s, 0, 0, 6.283); g.fill();              // 몸통
    g.fillStyle = mid; g.beginPath(); g.moveTo(-6 * s, 0); g.lineTo(-12 * s, -3.2 * s); g.lineTo(-12 * s, 3.2 * s); g.closePath(); g.fill(); // 꼬리
    g.fillStyle = shadow ? dark : '#6f7680'; g.beginPath(); g.arc(8 * s, 0, 2.6 * s, 0, 6.283); g.fill();     // 머리
    if (!shadow) { g.strokeStyle = 'rgba(40,44,52,.55)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 0, 8 * s, 3.2 * s, 0, 0, 6.283); g.stroke(); }
    g.restore();
  }
  // 그리는 순서: (세계) → 구름 그림자 → 새 그림자·새 → 구름 → (이름표·말풍선)
  // 강 영역 마스크 (town_data.js 의 river: 8px 칸마다 강 세기). 한 번 만들어 재사용
  let waterCv = null;
  function waterMask(W, H) {
    if (waterCv && waterCv.width === W && waterCv.height === H) return waterCv;
    const d = root.TOWN_SKY_DATA; if (!d || !d.river) return null;
    const small = document.createElement('canvas'); small.width = Math.ceil(W / 8); small.height = Math.ceil(H / 8);
    const sx = small.getContext('2d');
    for (const [tx, ty, rv] of d.river) { if (rv < 25) continue; sx.fillStyle = `rgba(0,0,0,${Math.min(1, rv / 60)})`; sx.fillRect(Math.floor(tx / 8), Math.floor(ty / 8), 1, 1); }
    waterCv = document.createElement('canvas'); waterCv.width = W; waterCv.height = H;
    const wx = waterCv.getContext('2d'); wx.imageSmoothingEnabled = true; wx.drawImage(small, 0, 0, W, H); return waterCv;
  }
  function skyDraw(g, getImg) {
    g.save();
    for (const c of clouds) { const art = cloudImg(c.i, getImg); g.globalAlpha = SKY.SHADOW_ALPHA; drawCloud(g, art.sh, c, art, SKY.SHADOW_OFF); }
    if (birds.length && !ON2) {   /* 120절: 켠 판은 바탕의 강이 달라 새 그림자를 그리지 않음 */ // 새 그림자는 물 위에서만 보임: 따로 그린 뒤 강 영역 마스크로 잘라냄
      const wm = waterMask(g.canvas.width, g.canvas.height);
      if (wm) {
        if (!skyDraw.sh) { skyDraw.sh = document.createElement('canvas'); skyDraw.sc = skyDraw.sh.getContext('2d'); }
        const sh = skyDraw.sh, sc = skyDraw.sc; if (sh.width !== g.canvas.width || sh.height !== g.canvas.height) { sh.width = g.canvas.width; sh.height = g.canvas.height; }
        sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, sh.width, sh.height); sc.globalAlpha = 1; sc.globalCompositeOperation = 'source-over';
        for (const b of birds) drawBird(sc, { ...b, x: b.x + 28, y: b.y + 60 }, true, getImg);
        sc.globalCompositeOperation = 'destination-in'; sc.drawImage(wm, 0, 0);
        g.globalAlpha = 0.28; g.drawImage(sh, 0, 0);
      }
    }
    g.globalAlpha = 1; for (const b of birds) drawBird(g, b, false, getImg);
    for (const c of clouds) { const art = cloudImg(c.i, getImg); g.globalAlpha = c.a; drawCloud(g, art.body, c, art, [0, 0]); }
    g.restore();
  }
  function drawCloud(g, im, c, art, off) {
    const w = art.w * c.sc, h = art.h * c.sc, x = c.x + off[0], y = c.y + off[1];
    if (c.flip) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(im, 0, 0, w, h); g.restore(); } else g.drawImage(im, x, y, w, h);
  }
  const skyImg = k => { const it = root.Assets && root.Assets.items[k]; return it && it.img && (it.img.naturalWidth || it.img.width) ? it.img : null; };
  skyUpdate.getImg = skyImg;
  Town.update = function (s, dt) {
    if (!Town.active) return;
    geo(s); T += dt; syncRes(s); if ((T | 0) !== (Town._t | 0) && ui) { const e = ui.querySelector('#tPop'); if (e) e.textContent = `인구 ${Math.round(s.pop)} · 현재 ${STAGE_NAMES[curStage(s)]} · 거주 모험가 ${res.size}명`; } Town._t = T;
    for (const r of res.values()) moveRes(r, dt);
    nextBub -= dt;
    if (nextBub <= 0) {   // 말풍선: 거주 모험가가 있으면 그 사람을 따라다님, 없으면 예전처럼 정해진 자리
      const rs = [...res.values()], who = rs.length ? rs[Math.floor(Math.random() * rs.length)] : null, p = RUMOR[Math.floor(Math.random() * RUMOR.length)];
      bub = { who, x: px(p[0], p[1]), y: py(p[0], p[1]) - 34, t: 4, text: LINES[Math.floor(Math.random() * LINES.length)] }; nextBub = 6 + Math.random() * 5;
      if (who && who.a && root.UI && root.UI.chat) root.UI.chat(who.a.name, bub.text, null, who.a); }   // 2026-11-12: 마을 말풍선도 채팅 로그에 (얼굴·직업)
    if (bub && bub.who) { if (res.get(bub.who.a.id) === bub.who) { bub.x = bub.who.x; bub.y = bub.who.y - 96; } else bub = null; }
    if (bub) { bub.t -= dt; if (bub.t <= 0) bub = null; }
    skyUpdate(dt, mouse);
    if (root.TownSeason) root.TownSeason.update(s, dt, Town.wf, Town.still);   // 계절·시간대·입자 (길드와 같은 달력)
    if (root.Invasion) root.Invasion.update(s, dt);   // 침공 연출 (2026-11-16, invasion.js)
  };
  function diamond(g, b, fill, stroke) {
    const f = foot(b); g.beginPath(); f.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); }
  }
  function shade2(g, b) {   /* 120절 나: 새 그림의 그림자 — 발밑 마름모를 오른쪽 아래로 짧게 · 반투명 [임시] */
    const f = foot(b), dx = HX * 0.35, dy = HY * 0.35; g.save(); g.fillStyle = 'rgba(30,22,12,.22)'; g.beginPath(); f.forEach((p, i) => i ? g.lineTo(p[0] + dx, p[1] + dy) : g.moveTo(p[0] + dx, p[1] + dy)); g.closePath(); g.fill(); g.restore();
  }
  function gridOver(g, s) {
    g.save(); g.lineWidth = 2;
    for (const b of visible(s)) {
      const [, h] = sizeOf(b, s), [ax, ay] = anchor(b), xl = px(b.gx, b.gy + b.d), xr = px(b.gx + b.w, b.gy), yl = py(b.gx, b.gy + b.d), yr = py(b.gx + b.w, b.gy);
      diamond(g, b, null, null); g.strokeStyle = '#ffe14a'; g.stroke();
      g.strokeStyle = '#e8402a'; g.beginPath(); g.moveTo(xl, yl); g.lineTo(xl, ay - h - 10); g.moveTo(xr, yr); g.lineTo(xr, ay - h - 10); g.stroke();
      g.fillStyle = '#e8402a'; g.beginPath(); g.arc(ax, ay, 4, 0, 7); g.fill();
    }
    for (const br of BR2) if (curStage(s) >= br.st) {   /* 120-3: 다리의 칸 · 앞 꼭짓점 */
      diamond(g, br, null, null); g.strokeStyle = '#ffe14a'; g.stroke(); g.fillStyle = '#e8402a'; g.beginPath(); g.arc(px(br.gx + br.w, br.gy + br.d), py(br.gx + br.w, br.gy + br.d), 4, 0, 7); g.fill();
    }
    for (const hd of houseDraws(s)) {   /* 120-1: 집에도 차지한 칸 · 양 끝 · 앞 꼭짓점 */
      const m = HM2[hd.k], h = m ? m[1] * 0.5 : 40, X = px(hd.gx + hd.w, hd.gy + hd.d), Y = py(hd.gx + hd.w, hd.gy + hd.d), xl = px(hd.gx, hd.gy + hd.d), xr = px(hd.gx + hd.w, hd.gy), yl = py(hd.gx, hd.gy + hd.d), yr = py(hd.gx + hd.w, hd.gy);
      diamond(g, hd, null, null); g.strokeStyle = '#ffe14a'; g.stroke();
      g.strokeStyle = '#e8402a'; g.beginPath(); g.moveTo(xl, yl); g.lineTo(xl, Y - h - 6); g.moveTo(xr, yr); g.lineTo(xr, Y - h - 6); g.stroke();
      g.fillStyle = '#e8402a'; g.beginPath(); g.arc(X, Y, 3, 0, 7); g.fill();
    }
    g.restore();
  }
  /* 124절 (결정 42-344 · 42-345): 켠 판의 성 앞 싸움 — 싸우는 무리를 덮는 앞쪽의 건물 · 집을 그동안 비쳐 보이게. 값은 여기 한곳 [출발값] */
  const FADE = { alpha: 0.5, tin: 0.4, tout: 0.6, h: 46, w: 22 };   // 불투명도(126절 가 · 42-356: 0.3 → 0.5) · 흐려지는 데 · 돌아오는 데(초) · 사람의 키 · 걷는 무리의 한 사람 반폭(px) [출발값]
  // 126절 나: 그림마다 따로 { on, t0, lock(성 앞 싸움이 정함), done(걷는 동안 한 번 비쳤다 돌아옴) } — 걷는 무리를 따라가며 비치고, 한 그림은 걷는 동안 한 번만
  let fade = new Map();
  function fadeK(f) { return f.on ? Math.min(1, (T - f.t0) / FADE.tin) : 1 - Math.min(1, (T - f.t0) / FADE.tout); }
  function fadeA(key) { const f = key && fade.get(key); if (!f) return 1; return 1 - (1 - FADE.alpha) * Math.max(0, fadeK(f)); }
  function fadeSet(key, on, lock) {
    const f = fade.get(key);
    if (on) { if (f && f.on) { if (lock) f.lock = true; return; } const k = f ? Math.max(0, fadeK(f)) : 0; fade.set(key, { on: true, t0: T - k * FADE.tin, lock: !!lock, done: f ? f.done : false }); }   // 돌아오던 중이면 그 자리에서 다시
    else if (f && f.on) { const k = Math.max(0, fadeK(f)); fade.set(key, { on: false, t0: T - (1 - k) * FADE.tout, lock: false, done: true }); }
  }
  function fadeHits(boxes) {   // boxes = [[x0, y0, x1, y1, dMin, g]] — 상자와 겹치고 그 자리보다 앞에 그려지는 건물 · 집. g(칸 [gx, gy])가 있으면 「그 칸이 건물의 앞 두 변 안쪽(뒤)」으로, 없으면 앞 꼭짓점의 gx + gy > dMin으로 앞을 셈
    const s = getS(), keys = new Set(), front = (o, dm, b) => b[5] ? b[5][0] < o.gx + o.w && b[5][1] < o.gy + o.d : dm > b[4];
    const hit = (o, x0, y0, x1, y1, dm) => boxes.some(b => front(o, dm, b) && x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
    for (const b of visible(s)) { const [ax, ay] = anchor(b), [w, h] = sizeOf(b, s); if (hit(b, ax - w / 2, ay - h, ax + w / 2, ay, depth(b))) keys.add('b:' + b.id); }
    for (const hd of houseDraws(s)) { const m = HM2[hd.k] || HM[hd.k]; if (!m) continue; const X = px(hd.gx + hd.w, hd.gy + hd.d), Y = py(hd.gx + hd.w, hd.gy + hd.d), W = m[0] * 0.5, ax = hd.flip ? W - m[2] * 0.5 : m[2] * 0.5; if (hit(hd, X - ax, Y - m[3] * 0.5, X - ax + W, Y - m[3] * 0.5 + m[1] * 0.5, hd.depth)) keys.add('h:' + hd.gx + ',' + hd.gy); }
    return keys;
  }
  // 124절: 성 앞의 싸움 — box = [x0, y0, x1, y1] · dMin. 싸움이 시작될 때 한 번 정하고(lock) 바꾸지 않음. 걷는 동안 비치던 것은 그대로 이어짐
  Town.fadeOn = function (box, dMin) { if (!ON2) return 0; const keys = fadeHits([[box[0], box[1], box[2], box[3], dMin]]); for (const k of keys) fadeSet(k, true, true); for (const [k, f] of fade) if (f.on && !keys.has(k)) fadeSet(k, false); return keys.size; };
  Town.fadeWalk = function () { for (const f of fade.values()) f.done = false; };   // 새로 걷기 시작: 「한 번만」을 새로 셈
  // 126절 나: 걷는 무리 — pts = 화면의 발밑 [[x, y]]. 덮는 것은 비치고(한 번만), 지나간 것은 돌아옴(성 앞 싸움이 정한 것은 그대로)
  Town.fadeFollow = function (pts) {
    if (!ON2) return 0; const keys = fadeHits(pts.map(p => { const u = (p[0] - OX) / HX, v = (p[1] - OY) / HY; return [p[0] - FADE.w, p[1] - FADE.h, p[0] + FADE.w, p[1], v, [(u + v) / 2, (v - u) / 2]]; }));   // 화면의 발밑 → 칸
    for (const k of keys) { const f = fade.get(k); if (!(f && f.done)) fadeSet(k, true, false); }
    for (const [k, f] of fade) if (f.on && !f.lock && !keys.has(k)) fadeSet(k, false);
    return keys.size;
  };
  Town.fadeOff = function () { for (const k of [...fade.keys()]) fadeSet(k, false); };   // 반쯤 흐렸으면 그 자리에서 돌아옴
  Town.fadeClear = () => { fade = new Map(); };   /* 125절 나: 마을 화면이 닫히면 흐림을 버림(닫힌 동안은 시계가 서서 돌아오는 중으로 남던 것) */
  Town.fadeKeys = () => [...fade].filter(([k, f]) => f.on || T - f.t0 < FADE.tout).map(([k]) => k);
  Town.fadeLog = () => [...fade].map(([k, f]) => k + (f.on ? '+' : '-') + (f.lock ? 'L' : '') + (f.done ? 'D' : ''));
  Town.FADE = FADE;
  Town.draw = function (g, s) {
    geo(s); const A = root.Assets, TS = root.TownSeason, wg = TS ? TS.world() : g;   // 세계(판·건물·모험가)는 따로 그린 뒤 시간대 색을 곱해 올림
    wg.fillStyle = '#6f8d56'; wg.fillRect(0, 0, 1920, 1080);
    if (ON2) { const pl = t2Img('plate_s' + (curStage(s) + 1) + '.jpg'); if (pl) wg.drawImage(pl, 0, 0, 1920, 1080); else ground2(wg, curStage(s)); }   /* 120절 다: 켠 판은 30도 바탕을 쓰지 않음 · 계절은 색 입힘만 */
    else if (TS) {
      const imgOf = k => A.has(k) && A.items[k].img ? A.items[k].img : null, keyOf2 = (st, k) => TS.plateKey(st, k, x => A.has(x));
      if (imgOf(keyOf2(curStage(s), TS.state.key))) TS.drawPlate(wg, curStage(s), keyOf2, imgOf); else ground(wg);   // 1단계는 계절 판, 그 밖은 일반 판 + 흔들림
    } else { const pk = 'town_plate' + (curStage(s) + 1); if (A.has(pk)) A.draw(wg, pk, 0, 0); else ground(wg); }
    for (const br of (ON2 ? BR2 : BR)) {
      const st = curStage(s); if (st < br.st) continue;
      if (ON2) { const im2 = t2Img('bridge' + bridgeMat(st) + '.png'), m = BM2[bridgeMat(st)]; if (im2) { const X = px(br.gx + br.w, br.gy + br.d), Y = py(br.gx + br.w, br.gy + br.d), W = m[0] * 0.5, H = m[1] * 0.5, ax = br.flip ? W - m[2] * 0.5 : m[2] * 0.5, x = X - ax, y = Y - m[3] * 0.5;
        if (br.flip) { wg.save(); wg.translate(x + W, y); wg.scale(-1, 1); wg.drawImage(im2, 0, 0, W, H); wg.restore(); } else wg.drawImage(im2, x, y, W, H); continue; } }   /* 120-3: 새 다리 — 앞 꼭짓점에 (ax, ay) · 0.5배 */
      const k = 'town_bridge' + bridgeMat(st), it = A.items[k]; if (!(it && it.img)) continue;
      const cx = px(br.gx + br.w / 2, br.gy + br.d / 2), cy = py(br.gx + br.w / 2, br.gy + br.d / 2), w = (br.w + br.d) * HX * 1.1 * br.sc, h = w * 415 / 600;
      wg.save(); wg.translate(cx, cy); if (br.flip) wg.scale(-1, 1); wg.drawImage(it.img, -w / 2, -h / 2, w, h); wg.restore();
    }
    const items = visible(s).map(b => ({ t: 0, d: depth(b), b }));
    if (!(root.Invasion && root.Invasion.on)) for (const r of res.values()) items.push({ t: 1, d: r.gd + 0.05, r });   // 침공 중에는 거주 모험가를 숨김 (싸우는 모험가와 헷갈림)
    for (const hd of houseDraws(s)) items.push({ t: 2, d: hd.depth - 0.01, hd });   // 민가 (클릭 불가 장식)
    if (ON2 && curStage(s) === 4) { const pl = t2Img('plate_s5.jpg'); if (pl) items.push({ t: 3, d: 28.5, pl }); }   // 226절 나: 문을 지나는 주민보다 앞에 서는 탑(바탕 그림의 그 자리를 다시)
    items.sort((p, q) => p.d - q.d);
    for (const it of items) {
      if (it.pl) { for (const m of [0, 1]) { wg.save(); wg.beginPath(); GATE5.forEach(([x, y], i) => { const X = m ? 1920 - x : x; i ? wg.lineTo(X, y) : wg.moveTo(X, y); }); wg.closePath(); wg.clip(); wg.drawImage(it.pl, 0, 0, 1920, 1080); wg.restore(); } continue; }
      const fa = fadeA(it.b ? 'b:' + it.b.id : it.hd ? 'h:' + it.hd.gx + ',' + it.hd.gy : null); if (fa < 1) { wg.save(); wg.globalAlpha = fa; }   /* 124절: 성 앞의 싸움을 가리는 건물 · 집을 비침(그림자 · 이름표도 함께) */
      if (it.b) {
        const b = it.b, [ax, ay] = anchor(b);
        if (b === hover || b === sel) diamond(wg, b, 'rgba(255,230,140,.35)', b === sel ? '#ffd25a' : 'rgba(255,240,190,.9)');
        const k = keyOf(b, s);
        const im2 = t2Of(b, s);
        if (im2) { const dw = im2.naturalWidth * 0.5, dh = im2.naturalHeight * 0.5; shade2(wg, b); wg.drawImage(im2, ax - dw / 2, ay - dh, dw, dh); }   /* 120절 나: 새 그림 — 아래 가운데 = 앞 꼭짓점 · 0.5배 */
        else if (A.items[k] && A.items[k].img) { const [dw, dh] = sizeOf(b, s); A.draw(wg, k, ax, ay, { w: dw, h: dh }); }
        else { diamond(wg, b, 'rgba(180,150,100,.7)', '#5a3a22'); wg.fillStyle = '#3b2a1e'; wg.font = '700 18px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; wg.textAlign = 'center'; wg.fillText(b.name, ax, ay - 20); }
      } else if (it.hd) drawHouse(wg, it.hd); else drawRes(wg, it.r, T);
      if (fa < 1) wg.restore();
    }
    if (TS) { TS.tint(wg); g.drawImage(TS.worldImage(), 0, 0); TS.drawFx(g); }   // 시간대 색 → 화면 → 낙엽·눈·비
    if (TS) TS.drawSky(g, c => skyDraw(c, skyImg)); else skyDraw(g, skyImg); // 구름 그림자·새·구름 (클릭 판정과 무관). 계절 모듈이 있으면 일반 배경의 아침~노을에만 보임
    if (s.housingFull) {   // 주거지 부족 표시 (2026-11-17 사용자 '나'안: 왼쪽 위 HUD 아래 붉은 표시 + 처음 부족해질 때 기록창 한 줄 — game_core houses)
      const t1 = '집 부족', t2 = `인구 ${Math.round(s.pop).toLocaleString()}명에서 멈춤 · 집이 고쳐 지어지거나 마을 단계가 오르면 다시 늘어요`;
      g.save(); g.textBaseline = 'middle';
      g.font = '700 18px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; const w1 = g.measureText(t1).width; g.font = '500 15px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; const w2 = g.measureText(t2).width;
      const x0 = 30, y0 = 140, h = 36, w = 14 + 22 + w1 + 14 + w2 + 16;
      g.shadowColor = 'rgba(30,18,8,.3)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = 'rgba(255,248,236,.95)'; g.beginPath(); g.roundRect(x0, y0, w, h, 10); g.fill();
      g.shadowColor = 'transparent'; g.strokeStyle = '#c0392b'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#c0392b'; g.beginPath(); g.roundRect(x0 + 12, y0 + 9, 18, 18, 4); g.fill(); g.fillStyle = '#fff'; g.font = '700 14px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('!', x0 + 21, y0 + 19);
      g.textAlign = 'left'; g.font = '700 18px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.fillStyle = '#a3261b'; g.fillText(t1, x0 + 36, y0 + h / 2 + 1);
      g.font = '500 15px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.fillStyle = '#4a3322'; g.fillText(t2, x0 + 36 + w1 + 14, y0 + h / 2 + 1); g.restore();
    }
    if (ON2 && QGRID) gridOver(g, s);   /* 120절 라: &grid=1 — 차지한 칸(노랑) · 칸의 양 끝(빨강) */
    if (root.Invasion && root.Invasion.on) { root.Invasion.draw(g); return; }   // 침공 중: 모험가 · 몬스터 · 성 게이지만 (이름표 · 말풍선 생략)
    // 이름표
    const tag = hover || sel;
    if (tag) {
      const [ax, ay] = anchor(tag), [, h] = sizeOf(tag, s), st = status(tag, s), txt = tag.name;
      const LK = 17 / 22;   /* 147절 나 (42-465 · 안 1): 이름표 글 22 → 17 · 판의 여백 · 높이 · 둥글기도 같은 비율(가운데 자리 그대로) */
      g.font = '700 17px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; const w = g.measureText(txt).width + 28 * LK, y = ay - h - 14;
      g.fillStyle = 'rgba(34,22,13,.82)'; g.beginPath(); g.roundRect(ax - w / 2, y - 18 * LK, w, 36 * LK, 10 * LK); g.fill();
      g.fillStyle = st.on ? '#fbf1dc' : '#ee9a8a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, ax, y + LK); g.textBaseline = 'alphabetic';
    }
    if (bub) {
      if (root.Director && root.Director.drawBubble) root.Director.drawBubble(g, bub.x, bub.y + 36, bub.text, 4 - bub.t, bub.t);   // 길드와 같은 말풍선
      if (bub.who && bub.who.a) {   // 이름 리본 (2026-11-17 반영, 사용자 D안 11-16): 말풍선 오른쪽 위 모서리에 걸친 갈색 리본 — 이름 굵게 + 직업 작게
        const A2 = bub.who.a, x = bub.x, y = bub.y + 36, al = Math.min(1, (4 - bub.t) / .2, bub.t / .25);
        g.save(); g.globalAlpha = Math.max(0, al);
        g.font = '700 26px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';   // 말풍선 상자 크기 (actors.js bubble과 같은 계산)
        const bw = Math.max(72, Math.ceil(g.measureText(bub.text).width) + 48), bx = Math.max(12, Math.min(1908 - bw, x - 34)), by = y - 22 - 54;
        const F1 = '700 18px "MaruBuri", "Malgun Gothic", sans-serif', F2 = '600 13px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';
        g.font = F1; const w1 = g.measureText(A2.name).width; g.font = F2; const w2 = g.measureText(A2.cls).width;
        const rw = Math.ceil(w1 + w2 + 34), rh = 30, rx = Math.max(12, Math.min(1908 - rw, bx + bw - rw + 12)), ry = by - rh / 2 - 2;
        g.shadowColor = 'rgba(30,18,8,.35)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
        g.fillStyle = '#5a3820'; g.beginPath(); g.roundRect(rx, ry, rw, rh, 15); g.fill();
        g.shadowColor = 'transparent'; g.strokeStyle = 'rgba(232,196,128,.55)'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(rx + 2.5, ry + 2.5, rw - 5, rh - 5, 12.5); g.stroke();
        g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = F1; g.fillStyle = '#fbf1dc'; g.fillText(A2.name, rx + 13, ry + rh / 2 + 1);   // 2026-11-19: 앞 표시가 남긴 가운데 정렬 때문에 이름이 리본 왼쪽 밖으로 밀리던 것
        g.font = F2; g.fillStyle = '#e2c79a'; g.fillText(A2.cls, rx + 13 + w1 + 8, ry + rh / 2 + 2); g.restore();
      }
      /* [보관] 예전 마을 말풍선
      g.font = '600 20px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; const w = g.measureText(bub.text).width + 30, a = Math.min(1, bub.t * 2);
      g.globalAlpha = a; g.fillStyle = '#fff8e8'; g.strokeStyle = '#5a3a22'; g.lineWidth = 3;
      g.beginPath(); g.roundRect(bub.x - w / 2, bub.y - 22, w, 44, 14); g.fill(); g.stroke();
      g.beginPath(); g.moveTo(bub.x - 8, bub.y + 22); g.lineTo(bub.x, bub.y + 36); g.lineTo(bub.x + 8, bub.y + 22); g.fillStyle = '#fff8e8'; g.fill();
      g.fillStyle = '#3b2a1e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(bub.text, bub.x, bub.y + 1); g.textBaseline = 'alphabetic'; g.globalAlpha = 1;
    }
      */
    }
  };

  // ---------- UI ----------
  const CSS = `
#townUi{position:absolute;inset:0;display:none;pointer-events:none}
#townUi.on{display:block}
#townUi .plate{pointer-events:auto;z-index:6}
#tInfo{left:480px;bottom:26px;width:520px;padding:16px 20px 18px;font-size:21px;line-height:1.5}
#tInfo h3{margin:0 0 4px;font-size:27px}
#tInfo .tg{display:inline-block;padding:1px 10px;border-radius:9px;font-size:17px;font-weight:700;background:#6fc47a;color:#fff;margin-left:8px;vertical-align:middle}
#tInfo .tg.off{background:#c0705c}
#tInfo .gbDesc{color:#6b5440;font-size:19px}
#tInfo .gbRow{display:flex;gap:8px;margin:8px 0 12px;flex-wrap:wrap}
#tInfo .gbRow span{background:#fff6e2;border:1px solid #dcc59c;border-radius:10px;padding:2px 10px;font-size:17px;color:#5a3a22}
#tInfo .gbRow b{color:#7a4a12}
#tInfo .gbGo{display:flex;justify-content:flex-end}
#tInfo .gbGo button{font-weight:700;font-size:22px;font-family:inherit;padding:8px 26px;border-radius:12px;border:2px solid #7a4a12;background:linear-gradient(#f3c66b,#d99a32);color:#4a2a08;box-shadow:0 3px 0 #8a5a1a;cursor:pointer}
#tDev{right:26px;top:84px;width:330px;max-height:820px;overflow:auto;padding:12px 14px;font-size:17px;line-height:1.35}
#tDev h4{margin:2px 0 6px;font-size:19px}
#tDev label{display:flex;align-items:center;gap:6px;padding:1px 0;cursor:pointer}
#tDev select,#tDev button{font:inherit;font-size:17px}
`;
  function buildUi() {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    ui = document.createElement('div'); ui.id = 'townUi'; stage.ui.appendChild(ui);
    ui.innerHTML = `
<div class="plate" id="tInfo" style="display:none"></div>
<div class="plate" id="tFort" style="display:none;left:26px;top:190px;padding:10px 14px"><button data-tfort="1" style="font:inherit;font-size:20px;font-weight:700;padding:8px 20px;border-radius:12px;border:2px solid #7a4a12;background:linear-gradient(#f3c66b,#d99a32);color:#4a2a08;cursor:pointer">방어선</button><div style="font-size:15px;color:#6b5440;margin-top:4px">방어 건물 짓기</div></div>
<div class="plate" id="tDev"><h4>마을 개발 패널</h4>
<div>단계: <select id="tStage"><option value="-1">자동(인구)</option>${STAGE_NAMES.map((n, i) => `<option value="${i}">${i + 1}. ${n}</option>`).join('')}</select> <span id="tPop"></span></div>
<div style="margin:6px 0"><button class="btn" id="tAll">모두 해금</button> <button class="btn" id="tNone">모두 잠금</button></div>
<div id="tList"></div></div>`;
    ui.querySelector('[data-tfort]').onclick = () => { const s = getS(); Town.close(); if (root.Defense && root.Defense.openView) root.Defense.openView(s); };   /* 117절 나-1 ①: 마을 투자 — 마을에서 방어선 판으로 [임시] */
    ui.querySelector('#tStage').onchange = e => { override = +e.target.value; refreshUi(); };
    ui.querySelector('#tAll').onclick = () => { const u = unl(getS()); B.forEach(b => { if (b.special) u[b.id] = true; }); refreshUi(); };
    ui.querySelector('#tNone').onclick = () => { const u = unl(getS()); B.forEach(b => { if (b.special) u[b.id] = false; }); refreshUi(); };
    cv.addEventListener('mousemove', e => { if (!Town.active) return; mouse = stage.toGame(e.clientX, e.clientY); hover = pick(getS(), mouse.x, mouse.y); cv.style.cursor = hover ? 'pointer' : ''; });
    cv.addEventListener('mouseleave', () => { hover = null; mouse = { x: -1, y: -1 }; });
    cv.addEventListener('click', e => { if (!Town.active) return; const p = stage.toGame(e.clientX, e.clientY); sel = pick(getS(), p.x, p.y);
      if (sel && sel.id === 'smith' && unl(getS()).smith && root.Smithy) { root.Smithy.getS = getS; root.Smithy.open(); sel = null; }   // 2026-11-18: 대장간(해금 뒤)을 누르면 대장간 창
      if (sel && sel.id === 'tent' && unl(getS()).tent && root.UI && root.UI.open) { sel = null; Town.close(); root.UI.open('tent'); }   // 5-16: 천막을 누르면 미라의 천막 창
      if (sel && sel.id === 'potion' && unl(getS()).potion && root.PotShop) { root.PotShop.getS = getS; root.PotShop.open(); sel = null; }   // 2026-11-19: 물약 상점(해금 뒤)을 누르면 물약 상점 창
      refreshUi(); });
  }
  function refreshUi() {
    const s = getS(), q = x => ui.querySelector(x);
    { const G = root.GuildGame, on = !!(G && G.FTON && G.FTON(s)); q('#tFort').style.display = on ? '' : 'none'; }   /* 117절: fort 판만 */
    q('#tPop').textContent = `인구 ${Math.round(s.pop)} · 현재 ${STAGE_NAMES[curStage(s)]} · 거주 모험가 ${res.size}명`;
    q('#tList').innerHTML = B.filter(b => b.special).map(b => {
      const stt = status(b, s), tooEarly = curStage(s) < b.st;
      return `<label title="${b.req}"><input type="checkbox" data-id="${b.id}" ${unl(s)[b.id] ? 'checked' : ''}> ${b.name} <small style="color:#8a7258">${STAGE_NAMES[b.st]}~${tooEarly ? ' (단계 부족)' : ''}${stt.on ? ' ●' : ''}</small></label>`;
    }).join('');
    q('#tList').querySelectorAll('input').forEach(i => i.onchange = () => { unl(s)[i.dataset.id] = i.checked; refreshUi(); });
    const box = q('#tInfo');
    if (!sel) { box.style.display = 'none'; return; }
    const stt = status(sel, s), nm = sel.id === 'castle' ? `영주의 성 (${curStage(s) + 1}단계)` : sel.name;
    box.style.display = 'block';
    if (sel.id === 'guild') {   // 2026-11-18 (시안 확인): 길드 본관 = 설명 + 지금 상태 + '길드로 가기'
      const al = s.advs.filter(a => a.alive), cap = root.GuildGame && root.GuildGame.advCap ? root.GuildGame.advCap(s) : al.length;
      box.innerHTML = `<h3>길드 본관<span class="tg">${'FEDCBAS'[s.grade] || 'F'}급</span></h3>
<div class="gbDesc">마스터가 운영하는 모험가 길드. 의뢰를 받고, 먹고 쉬어 가는 곳입니다.</div>
<div class="gbRow"><span>모험가 <b>${al.length}/${cap}</b>명</span><span>길드에 <b>${al.filter(a => a.state === 'town').length}</b>명</span><span>원정 <b>${al.filter(a => a.state === 'quest').length}</b>명</span><span>금고 <b>${Math.floor(s.gold).toLocaleString()}G</b></span></div>
<div class="gbGo"><button data-goguild="1">길드로 가기 ▶</button></div>`;
      const go = box.querySelector('[data-goguild]'); if (go) go.onclick = () => Town.close();
      return;
    }
    box.innerHTML = `<h3>${nm}<span class="tg ${stt.on ? '' : 'off'}">${stt.on ? '운영 중' : '잠김'}</span></h3>
<div>등장 단계: ${STAGE_NAMES[sel.st]} 이상 · 규모 ${sel.w}×${sel.d}칸</div><div>해금 조건: ${sel.req}</div>${stt.on ? '' : `<div style="color:var(--muted)">${stt.text}</div>`}`;   // 운영 중일 때는 위 배지와 같은 말이라 생략
  }

  Town.init = function (st, getState, h) {
    stage = st; getS = getState; hooks = h || {}; cv = st.canvas; buildUi();
    cv.style.pointerEvents = 'auto';
    root.addEventListener('keydown', e => { if (e.key !== 'Escape' || !Town.active) return; if (root.Smithy && root.Smithy.isOpen()) { root.Smithy.close(); return; } Town.close(); });
  };
  // 하단 hub 의 '마을' 버튼: 마을 화면에서는 '길드'로 바뀜
  function hubLabel(inTown) {
    const b = document.querySelector('#hud [data-act="town"], [data-act="town"]'); if (!b) return;
    const n = [...b.childNodes].reverse().find(x => x.nodeType === 3 && x.textContent.trim()); if (n) n.textContent = inTown ? '길드' : '마을';
    b.title = inTown ? '길드 화면으로 이동' : '마을 화면으로 이동';
    const ic = b.querySelector('img.ic'); if (ic) ic.src = inTown ? 'assets/ui/hud/bt/guild.png' : 'assets/ui/hud/bt/town.png';   // 마을에서는 '길드로 돌아가기' 아이콘
  }
  Town.open = function () {
    if (!ui) return; Town.active = true; ui.classList.add('on'); const dg = document.getElementById('dlg'); if (dg) dg.style.visibility = 'hidden'; sel = null; hover = null; res.clear(); skyReset(); refreshUi();
    hubLabel(true); if (hooks.onOpen) hooks.onOpen();
  };
  Town.close = function () { if (root.Invasion && root.Invasion.on) return;   // 침공을 보는 동안은 닫지 않음
    if (root.Smithy) root.Smithy.close();
    Town.active = false; fade = new Map(); if (ui) ui.classList.remove('on'); const dg = document.getElementById('dlg'); if (dg) dg.style.visibility = ''; hover = null; cv.style.cursor = ''; hubLabel(false); if (hooks.onClose) hooks.onClose(); };
  Town.refresh = () => { if (Town.active) refreshUi(); };
  Town.seasonKey = seasonKey; Town._res = res; Town.px = px; Town.py = py; Town.T2ON = T2ON; Town._pick = (x, y) => pick(getS(), x, y); Town._vis = () => { const s = getS(); geo(s); return visible(s).map(b => ({ id: b.id, a: anchor(b), z: sizeOf(b, s), d: depth(b), im: (t2Of(b, s) || {}).src })); };   /* 시험용(210절 파) */ root.Town = Town;
})(this);
