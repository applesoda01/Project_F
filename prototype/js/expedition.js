/* 원정 현황 패널(hudExp) + 원정 미니 뷰(expView) — docs/design/expedition_panel.md 11·15장
   - 패널: 오른쪽에 원정 중인 파티 목록. 평소 반투명, 마우스를 올리면 선명. 귀환하면 잠시 "귀환" 표시 후 사라짐
   - 미니 뷰: 줄을 누르면 열림. 이동 0~30% / 조우 30~50% / 교전·수행 50~85% / 결과 85~100%
     전투 의뢰는 출발 때 계산해 둔 전투 기록(s.active[].fight.log)을 교전 구간에 그대로 재생
   - 미니 뷰 위치는 저장 데이터 s.ui.expView ({x, y} 또는 null=기본 자리). 끌어서 옮기고, 한 번 누르면 닫힘 */
(function (root) {
  'use strict';
  const Gm = root.GuildGame, GR = Gm.GR, QTYPE = Gm.QTYPE;
  const CLS = ['warrior', 'archer', 'mage', 'cleric', 'rogue'], ROW = [0, 1, 2, 2, 0];
  const WORK = ['수색', '채집', '조사', '호위', '탐사'];          // 비전투 의뢰의 "수행" 문구 (유형별)
  const sexOf = a => (a.id % 2 ? 'm' : 'f');                       // 로비(actors.js)와 같은 규칙
  const EVW = 480, EVH = 203, PANEL = { x: 1920 - 16 - 360, y: 96, w: 360, h: 704 };
  const IM = {};
  function img(k) { if (!IM[k]) { IM[k] = new Image(); IM[k].src = 'assets/expedition/' + k + '.png'; } return IM[k]; }
  // 몬스터 그림: 소재 편집기 몬스터 탭의 img (assets/expedition/ 기준 경로, 예: mon/mon_01.png). 없으면 네모 상자
  const MON = {}; for (const m of ((root.GAME_DATA || {}).content || {}).monsters || []) MON[m.id] = m;
  function monImg(id) { const m = MON[id]; if (!m || !m.img) return null; const k = 'm:' + m.img; if (!IM[k]) { IM[k] = new Image(); IM[k].src = 'assets/expedition/' + m.img; } return IM[k]; }
  const ready = im => im && im.complete && im.naturalWidth > 0;
  ['forest_a', 'forest_b', 'fdirt_a', 'fdirt_b', 'o_pine', 'o_oak'].forEach(img);
  // 의뢰 종류별 배경 (2026-11-16): 토벌 = 숲 · 사냥·채집 = 풀밭 · 조사 = 마을 · 호위·구호 = 마을 → 풀밭 길 · 탐사 = 사막. 블록은 타이틀 화면 도트 그대로
  const DIRT = ['dirt_a', 'dirt_a', 'dirt_b', 'dirt_c', 'dirt_c', 'dirt_c', 'dirt_d', 'dirt_d', 'dirt_e', 'dirt_e', 'dirt_e'];
  const BG = {
    forest: { top: ['forest_a', 'forest_a', 'forest_b'], low: ['fdirt_a', 'fdirt_b'], props: [['o_pine', 20], ['o_oak', 150], ['o_pine', 260], ['o_pine', 330], ['o_oak', 420], ['o_pine', 500]] },
    grass: { top: ['grass_a', 'grass_b', 'grass_c'], low: DIRT, props: [['o_oak', 40], ['o_bush', 150], ['o_flowers', 230], ['o_rock', 320], ['o_oak', 400], ['o_bush', 500]] },
    town: { top: ['town_a', 'town_b', 'town_c'], low: DIRT, props: [['o_house', 10], ['o_lamp', 170], ['o_fence', 230], ['o_barrels', 300], ['o_house', 360], ['o_lamp', 520]] },
    road: { top: ['grass_a', 'grass_b', 'grass_c'], low: DIRT, from: 'town', props: [['o_fence', 20], ['o_lamp', 120], ['o_oak', 200], ['o_fence', 300], ['o_bush', 380], ['o_lamp', 480]] },
    desert: { top: ['sand_a', 'sand_b'], low: ['sand_c'], props: [['o_cactus', 30], ['o_drock', 150], ['o_cactus_s', 250], ['o_bones', 330], ['o_cactus', 420], ['o_drock', 510]] }
  };
  const BGQ = ['forest', 'grass', 'town', 'road', 'desert'];   // 의뢰 종류 번호(data/quest_types.csv) 순서
  // 2026-12-03 화-39 (5-35 · 결정 42-1 · 42-2): 새 의뢰서의 미니뷰는 틀마다 장소를 고름 [임시 — 아키가 의뢰의 이름으로 나눔] · 의뢰 자료는 그대로
  BG.ruins = { top: ['ruins_a', 'ruins_b', 'ruins_c'], low: ['rdirt_a', 'rdirt_b'], props: [['o_r_pillar', 20], ['o_r_arch', 110], ['o_r_column', 230], ['o_r_head', 310], ['o_r_urn', 390], ['o_r_wall', 470]] };   // 유적 (12-03 14:18 그림)
  BG.outskirts = Object.assign({}, BG.grass, { from: 'town' });   // 마을 변두리 · 풀밭 (앞쪽은 마을)
  BG.trail = Object.assign({}, BG.road, { from: null });   // 길 — 새 의뢰서에는 「떠나는 장면」이 없으므로 마을 바닥 없이
  // 2026-12-03 10-1: 물가(15:38 그림) · 동굴(16:17 그림) — 유적과 같은 모양. PLACE · BOSS_PLACE에는 이미 이름이 있어 묶음이 생기면 그대로 깔림(PLACE_FB는 그림이 없을 때만 듣는 길이라 그대로 둠)
  BG.water = { top: ['water_a', 'water_b', 'water_c', 'water_d'], low: ['wdirt_a', 'wdirt_b'], props: [['o_w_birch', 20], ['o_w_willow', 110], ['o_w_post', 230], ['o_w_boulder', 310], ['o_w_reeds', 390], ['o_w_boat', 470]] };
  BG.cave = { top: ['cave_a', 'cave_b', 'cave_c'], low: ['cdirt_a', 'cdirt_b'], props: [['o_c_stalag', 20], ['o_c_mouth', 100], ['o_c_crystal', 230], ['o_c_boulder', 310], ['o_c_lantern', 400], ['o_c_rubble', 450]] };
  const PLACE = { q_slay_F_2: 'forest', q_hunt_F: 'forest', q_study_F_2: 'forest', q_mine_F: 'forest', q2_slay_F_2: 'forest', q2_hunt_F: 'forest', q2_study_F_2: 'forest',
    q_guard_F: 'trail', q_guard_F_2: 'trail', q2_slay_F: 'trail', q2_guard_F: 'trail', q2_guard_F_2: 'trail',
    q_slay_F: 'outskirts', q_hunt_F_2: 'outskirts', q2_hunt_F_2: 'outskirts',
    q_mine_F_2: 'water', q2_mine_F_2: 'water', q2_study_F: 'cave', q_study_F: 'ruins', q2_mine_F: 'ruins' };
  const BOSS_PLACE = { gboss2: 'ruins', boss2_4: 'ruins', boss2_2: 'cave' };   // 보스 칸은 「깊은 곳」 (마석 슬라임 · 고블린 대장은 유적 · 천 년 거북은 동굴) [임시]
  const PLACE_FB = { water: 'grass' };   // 그림이 올 때까지 [임시] · 5-46: 동굴은 동굴 그림이 생겨 대신(cave → forest)을 뺌
  const PROP_POOL = { forest: ['o_pine', 'o_oak', 'o_pine', 'o_log', 'o_fern', 'o_mushrooms', 'o_pine', 'o_oak'], grass: ['o_oak', 'o_bush', 'o_flowers', 'o_rock', 'o_log', 'o_bush'], outskirts: ['o_oak', 'o_bush', 'o_flowers', 'o_rock', 'o_fence', 'o_bush'] };   // 지금 쓰지 않던 그림도 넣음
  const hashS = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  function placeBG(key, seed) {   // 틀마다 늘 같은 차림: 자리는 그대로 · 지형지물의 차례만 틀의 번호로 섞음 (주사위 없음)
    const B = BG[key], pool = (PROP_POOL[key] || B.props.map(p => p[0])).slice(); let h = hashS(seed) || 1;
    for (let i = pool.length - 1; i > 0; i--) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; const j = h % (i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return Object.assign({}, B, { props: B.props.map((p, i) => [pool[i % pool.length], p[1]]) });
  }
  // 5-60 (조사 표 3의 12 · 결정 42-111 ~ 42-114): 리퀘스트의 원정(틀이 없음 · q.rqKey)은 옛 길과 같은 곳 — 싸움 = 숲 · 찾기 = 마을 변두리 · 아래 다섯은 길 · 풀밭 [임시]
  const RQ_PLACE = { f_req_bat05: 'trail', f_req_srch01: 'trail', f_req_srch05: 'trail', f_req_srch06: 'trail', f_req_srch04: 'grass' };
  const nwSeed = q => q.tid != null ? q.tid : 'rq:' + q.rqKey;   // 5-60 (표 3의 13): 첫 자리 · 지형지물의 씨 — 리퀘스트는 rqKey
  function nwPlace(x, ci) {   // 5-52 걷-화-G: ci = 화면이 보는 칸(마무리 장면 동안은 앞 칸 · 걷기 시작할 때 다음 칸으로)
    const c = x.q.nodes && x.q.nodes[ci != null ? ci : x.i]; let k = (c && BOSS_PLACE[c.mon]) || PLACE[x.q.tid] || (x.q.tid == null && x.q.rqKey != null ? RQ_PLACE[x.q.rqKey] || ((x.q.nodes || []).some(n => n.k === 'M') ? 'forest' : 'outskirts') : null) || (x.q.side === 'fight' ? 'forest' : 'outskirts');
    for (let n = 0; n < 3 && !BG[k]; n++) k = PLACE_FB[k] || 'forest'; return k; }
  for (const k in BG) { BG[k].top.concat(BG[k].low, BG[k].props.map(p => p[0])).forEach(img); } img('town_to_grass'); for (const k in PROP_POOL) PROP_POOL[k].forEach(img);
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  function groupName(list) { const m = new Map(); for (const e of list) m.set(e.name, (m.get(e.name) || 0) + 1); return [...m].map(([n, c]) => c > 1 ? `${n} ${c}마리` : n).join(', '); }
  const risk = r => r >= 70 ? ['r-safe', '● 안전'] : r >= 40 ? ['r-warn', '◆ 주의'] : ['r-risk', '▲ 위험'];

  const X = {};
  let stage, getS, ui, list, tip, ev, cv, g, view = null, sel = null, frac = 0, speed = 1, evPos = null;
  const ghosts = new Map();   // 방금 귀환한 원정: 잠시 "귀환" 상태로 남김 (q.id → {x, doneAt})
  let clock = 0;
  // 2026-12-07 5-61 (P-4 다시): 돌아온 사람이 로비의 문에 나타나는 때 — 미니뷰가 그 원정을 「…중」(교전 중 · 일 중 · 함정을 푸는 중)으로 보이는 동안은 로비에 들이지 않음.
  //   미니뷰의 시계(걸음 = 실제 초 × 빠르기 ÷ 한 걸음의 초 · 대화 · 일시정지로 멈추면 멈춤)로 RET_STEPS 걸음을 기다림 — 미니뷰를 보든 안 보든 같은 길이. 잰 「…중」의 길이: 상자 칸 0.4 ~ 0.8걸음 · 일 칸(튜토리얼 첫 의뢰) 2.45걸음 → 3걸음 [임시 · 조정]
  //   그 원정을 보고 있고 그 걸음이 지나도 아직 「…중」이면(끝 장면이 길어진 판) 그 글이 바뀔 때까지 더 기다림 — 끝 장면의 상한(12 ÷ 배속 = 12걸음)을 넘기지는 않음
  const RET_STEPS = 3, RET_MAX = 12, rets = new Map();   // q.id → 규칙이 그 원정을 끝낸 때의 걸음 시계
  let stepClock = 0;

  X.init = function (st, get) {
    stage = st; getS = get; ui = stage.ui;
    const box = document.createElement('div');
    box.innerHTML = '<div id="hudExp"><div class="head"><span id="expHd">원정 중 (0)</span></div><div class="list" id="expList"></div></div>' +
      '<div class="exTip" id="expTip"></div><div id="expView"><div class="nwStrip"></div><button class="hb1s" type="button" title="리퀘스트 · 던전 · 침공의 싸움을 한 라운드에 1초로 보입니다 (느낌을 보는 임시 단추 · 의뢰서의 원정은 이미 1초에 한 번 · 규칙은 그대로)">옛 싸움 1초</button><canvas width="480" height="203"></canvas><div class="msg" id="expMsg"></div></div>';
    while (box.firstChild) ui.appendChild(box.firstChild);
    list = ui.querySelector('#expList'); tip = ui.querySelector('#expTip'); ev = ui.querySelector('#expView');
    cv = ev.querySelector('canvas'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    { const hb = ev.querySelector('.hb1s'); hb.addEventListener('pointerdown', e => e.stopPropagation()); hb.addEventListener('pointerup', e => e.stopPropagation()); hb.addEventListener('click', e => { e.stopPropagation(); hbSet(!HIT1S); }); hbBtn(); }   // 화-36 · 화-37 [임시 글] 「옛 싸움 1초」 (옛 글 「1초 묶음」 — 새 의뢰서 쪽의 묶음을 거둬 뜻이 달라짐)
    // 미니 뷰 끌어서 옮기기: 5px 이상 움직이면 이동, 아니면 클릭(닫기)
    let drag = null;
    ev.addEventListener('pointerdown', e => { if (e.button !== 0) return; drag = { sx: e.clientX, sy: e.clientY, x0: ev.offsetLeft, y0: ev.offsetTop, moved: false }; ev.setPointerCapture(e.pointerId); });
    ev.addEventListener('pointermove', e => {
      if (!drag) return; const k = stage.scale, dx = (e.clientX - drag.sx) / k, dy = (e.clientY - drag.sy) / k;
      if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return; drag.moved = true; ev.classList.add('drag');
      evPos = { x: Math.round(Math.max(0, Math.min(1920 - EVW, drag.x0 + dx))), y: Math.round(Math.max(0, Math.min(1080 - EVH, drag.y0 + dy))) }; place(); updSmall();
    });
    ev.addEventListener('pointerup', () => { if (!drag) return; const m = drag.moved; drag = null; ev.classList.remove('drag'); if (m) { const s = getS(); s.ui = s.ui || {}; s.ui.expView = evPos; } else close(); });
    ev.addEventListener('pointercancel', () => { drag = null; ev.classList.remove('drag'); });
    X.reset();
  };
  // 새 게임·불러오기
  X.reset = function () { const s = getS(); evPos = (s.ui && s.ui.expView) || null; ghosts.clear(); rets.clear(); known.clear(); seen0.clear(); close(); place(); render(); };
  function place() { if (evPos) { ev.style.left = evPos.x + 'px'; ev.style.top = evPos.y + 'px'; ev.style.right = 'auto'; } else { ev.style.left = ''; ev.style.top = ''; ev.style.right = ''; } }
  function updSmall() { let o = !!view; if (o && evPos) { const a = evPos; o = a.x < PANEL.x + PANEL.w && a.x + EVW > PANEL.x && a.y < PANEL.y + PANEL.h && a.y + EVH > PANEL.y; } ui.querySelector('#hudExp').classList.toggle('small', o); }

  // ---------- 목록 ----------
  // C작업 (2026-11-12): 의뢰를 수락해도 파티원이 아직 로비에 있으면(리나에게 접수 → 문으로 걸어 나가는 중) 목록에 올리지 않음. 모두 건물을 나간 뒤에 표시
  const seen0 = new Map();   // 원정별 처음 목록에 보인 순간의 실제 진행률 (8 ⓐ, 2026-11-19)
  const outside = x => { const G = root.GuildGame, s0 = getS && getS(); if (G && G.TD && s0 && G.TD(s0)) return !G.tripLeaving(s0, x, s0.tick - 1 + ((root.Director && root.Director.bf) || 0));   // 5-78: 원정의 시계 판은 규칙의 goT(파티의 마지막 사람이 문을 나간 박자)에 줄을 올림
    return !(root.Director && root.Director.actors && x.party.some(id => root.Director.actors.has(id))); };
  const shown = s => s.active.filter(x => !x.endWait && outside(x));   /* 105절 답 (P-4): 켠 판의 「돌아오는 중」(규칙의 끝 장면 박자 x.endWait)은 끝난 줄(done)로 — 아래 entries */
  const xOk = x => x.endWait ? x.endWait.ok : x.ok, xWhy = x => x.endWait ? x.endWait.why : x.why;   /* 105절 답 3 (P-41 · 결정 42-208): 끝 박자 동안 결과는 규칙의 x.endWait에만 있음(x.ok · x.why는 정산 뒤에 섬) — 끝난 줄을 그리는 곳은 모두 이 둘로 읽음 */
  const tdS = s => { const G = root.GuildGame; return !!(G && G.TD && s && G.TD(s)); };
  function entries() {
    const s = getS(), out = [];
    for (const x of shown(s)) out.push(entry(s, x, false));
    for (const gh of ghosts.values()) out.push(entry(s, gh.x, true));
    for (const x of s.active) if (x.endWait && !ghosts.has(x.q.id)) out.push(entry(s, x, true));   /* 105절 답: 끝 장면은 규칙이 쥔 4박자 안에서만 — 규칙이 원정을 닫으면 줄 · 장면이 함께 닫힘(drawScene이 줄을 못 찾으면 close) */
    if (seen0.size > 40) { const live = new Set(s.active.map(x => x.uid != null ? 'u' + x.uid : 'q' + x.q.id)); for (const k of [...seen0.keys()]) if (!live.has(k)) seen0.delete(k); }
    return out;
  }
  function entry(s, x, done) {
    const weeks = x.weeks || x.q.weeks || 1, start = x.start != null ? x.start : x.back - weeks;
    const W = root.GuildGame && root.GuildGame.BPW ? root.GuildGame.BPW(s) : 70, nowT = s.week * W + frac * W;   // 2026-11-27 바닥 ①: 박자로 도는 원정(startT · backT)은 박자로 진행을 셈
    const raw = x.backT != null ? Math.max(0, Math.min(1, (nowT - x.startT) / Math.max(1, x.backT - x.startT))) : Math.max(0, Math.min(1, (s.week - 1 - start + frac) / weeks));
    // 2026-11-19 사용자 결정 8 ⓐ: 목록에는 파티가 로비를 걸어 나간 뒤에야 올라오므로, 처음 보인 순간을 0%로 다시 잡아 귀환(주 끝)까지 늘여 보여 줌. 정산 시점은 그대로
    const k = x.uid != null ? 'u' + x.uid : 'q' + x.q.id; if (!done && !seen0.has(k)) seen0.set(k, raw);
    const r0 = seen0.has(k) ? seen0.get(k) : 0, p = done ? 1 : r0 >= 0.98 ? raw : Math.max(0, Math.min(1, (raw - r0) / (1 - r0)));
    return { x, id: x.q.id, p, done, weeks, left: x.backT != null ? Math.max(0, Math.ceil((x.backT - nowT) / W)) : Math.max(0, x.back - s.week) + (done ? 0 : 1) };
  }
  const advOf = (s, id) => s.advs.find(a => a.id === id);
  let tipId = null, mX = -1, mY = -1;   // 5-67 P-20: 풍선을 띄운 줄의 원정(q.id) · 마지막 마우스 자리(새로 그린 줄 위에 마우스가 있는지 — :hover는 마우스가 움직여야 바뀜)
  document.addEventListener('mousemove', ev => { mX = ev.clientX; mY = ev.clientY; }, { passive: true });
  function render() {
    const s = getS(), E = entries(), panel = ui.querySelector('#hudExp'), TRs = trainees(s), SCs = scouts(s);
    ui.querySelector('#expHd').textContent = `원정 중 (${E.length + TRs.length + SCs.length})`   /* 210절 타 (K-118): 보이는 줄의 수 — 막 돌아온 사람의 「귀환」 줄도 셈 */;
    panel.style.display = E.length || TRs.length || SCs.length ? '' : 'none';
    const tipWas = tipId; tipId = null; list.innerHTML = '';   // 5-67 P-20: 줄을 통째로 새로 만들므로, 풍선을 띄운 줄(tipId)이 다시 그려지면 그 줄에 붙여 그대로 두고 · 없으면(원정이 끝나 사라짐 · 목록이 빔) 아래에서 끔
    E.sort((a, b) => (a.done ? -1 : 0) - (b.done ? -1 : 0) || backTk(a) - backTk(b) || a.x.back - b.x.back).forEach(e => {   /* 139절 12: 먼저 돌아오는 사람이 위 */
      const x = e.x, q = x.q, party = x.party.map(id => advOf(s, id)).filter(Boolean), lead = party[0];
      const nm = (lead ? lead.name : '?') + (party.length > 1 ? ` 외 ${party.length - 1}` : '');
      const rate = x.rate != null ? x.rate : Math.round((x.p || 0) * 100), [rc, rt] = x.q && x.q.tutorial ? ['r-safe', '✎ 연습'] : risk(rate);   // 2026-11-22 시안 5 반영: 튜토리얼 첫 의뢰는 「연습」
      const r = document.createElement('div'); r.className = 'row' + (sel === e.id ? ' sel' : ''); r.dataset.id = e.id;
      const pc = root.Director && root.Director.partyColor ? root.Director.partyColor(e.id) : null;   // 2026-11-12 파티 색 띠: 로비 발밑 원·모험가 목록과 같은 색
      if (pc) { r.classList.add('pty'); r.style.setProperty('--pc', pc); }
      let ticks = ''; for (let w = 1; w < e.weeks; w++) ticks += `<b style="left:${w / e.weeks * 100}%"></b>`;
      if (x.nw) {   // 2026-11-27 6-나 ④-B: 새 의뢰 — 레벨 · 칸 진행 점 · 「N일 남음」 · 상태(7-2)
        const [sc, stx] = nwSt(s, e);
        r.innerHTML = `<div class="badge">${GR[q.g]}</div><div class="l1"><span class="nm">${nm}</span><span class="qn">${q.name || '의뢰'}</span><span class="qlv">Lv${q.lv || 1}</span>${x.escort != null ? '<span class="esc" title="애착 80인 선배가 함께 감">동행</span>' : ''}${prepIcons(x)}</div>
          <div class="l2"><div class="nwd">${nwDots(x, e.done)}</div><span class="left">${leftText(e)}</span><span class="risk ${sc}">${stx}</span></div>`;
      } else
      r.innerHTML = `<div class="badge">${GR[q.g]}</div><div class="l1"><span class="nm">${nm}</span><span class="qn">${q.name || GR[q.g] + '급 ' + QTYPE[q.type] + ' 의뢰'}</span></div>
        <div class="l2"><div class="pb"><i style="width:${e.p * 100}%"></i>${ticks}</div><span class="left">${leftText(e)}</span><span class="risk ${rc}">${rt}</span></div>`;
      r.onclick = () => open(e.id);
      r.onmouseenter = () => {
        tipId = e.id; tip.style.display = 'block'; tip.style.top = (PANEL.y + r.offsetTop - list.scrollTop) + 'px';
        const en = x.fight ? groupName(x.fight.enemies) : null;
        if (x.nw) { const z = e.done ? null : Gm.nqStatus(getS(), x), dd = b => Math.ceil(b / DAYB(getS()));
          tip.innerHTML = `<b>${q.name || '의뢰'}</b> (${GR[q.g]}급 · Lv${q.lv || 1} · ${(q.nodes || []).filter(c => c.done).length}/${(q.nodes || []).length}곳)<br>파티: ${party.map(a => a.name + (x.escort === a.id ? ' <em class="esc">동행</em>' : '')).join(' · ')}<br>${z ? `가장 지친 사람의 체력 ${Math.round(z.lo * 100)}%<br>${backWord(z)}` : '귀환'}<br>파티: ${party.map(a => `<span style="white-space:nowrap">${a.name}(${a.cls} Lv${a.lv})</span>`).join(', ')}${prepTip(x, party)}`;   // [임시 글]
          return; }
        tip.innerHTML = `<b>${q.name || QTYPE[q.type] + ' 의뢰'}</b> (${GR[q.g]}급 ${QTYPE[q.type]})<br>${q.tutorial ? '첫 의뢰 연습 · 무사히 돌아와요' : `예상 성공률 ${Math.min(100, rate)}%`}<br>${en ? '적: ' + en : '비전투 의뢰'}<br>파티: ${party.map(a => `<span style="white-space:nowrap">${a.name}(${a.cls} Lv${a.lv})</span>`).join(', ')}`;
      };
      r.onmouseleave = () => { tipId = null; tip.style.display = 'none'; };
      list.appendChild(r);
      if (tipWas === e.id && r.contains(document.elementFromPoint(mX, mY))) r.onmouseenter();   // 같은 원정의 줄이 다시 그려짐 + 마우스가 그 위 → 글만 새로 · 깜빡이지 않음
    });
    for (const a of TRs) { const T = trTk(a), r = document.createElement('div'), d = trDays(s, a);   /* 113절 나-3: 수행 중인 사람도 같은 목록에 한 줄 — 누르면 수행의 미니뷰 */
      r.className = 'row nwr trr' + (sel === 'tr' + a.id ? ' sel' : ''); r.dataset.id = 'tr' + a.id;
      r.innerHTML = `<div class="badge">수</div><div class="l1"><span class="nm">${esc(a.name)}</span><span class="qn">수행 · ${esc(T ? Gm.trainNm(s, T, a.train.lv) : '')}</span></div><div class="l2"><div class="pb"><i style="width:${Math.round(d / 7 * 100)}%"></i></div><span class="left">${trEnd(getS(), a)}</span><span class="risk r-safe">수행 중</span></div>`;   // [임시 글]
      r.onclick = () => openTrain(a.id); list.appendChild(r); }
    for (const a of SCs) { const op = a.train.op, r = document.createElement('div');   /* 209절 바-4 (VN-63 · 42-658): 정찰 · 대비 의뢰에 나간 사람도 한 줄 — 누르면 리퀘스트 책의 「침공」 쪽 (미니뷰 없음) */
      r.className = 'row nwr trr'; r.dataset.id = 'sc' + a.id;
      r.innerHTML = `<div class="badge">${op ? '작' : '정'}</div><div class="l1"><span class="nm">${esc(a.name)}</span><span class="qn">${esc(op ? (Gm.OPS && Gm.OPS[op] ? root.UI.opName(Gm.OPS[op].name) : '작전') : '정찰')}</span></div><div class="l2"><span class="left">${scBack(s, a)}</span><span class="risk r-safe">${op ? '작전 중' : '정찰 중'}</span></div>`;   // [임시 글]
      r.onclick = () => { root.UI.open('raid'); setTimeout(() => { const el = document.querySelector(`[data-rxrow="${op || 'scout'}"]`); if (el) el.scrollIntoView({ block: 'nearest' }); }, 0); }; list.appendChild(r); }
    if (tipId == null) tip.style.display = 'none';   // 5-67 P-20: 올려 둔 줄이 사라졌거나 목록이 비면 풍선도 끔
  }
  const DAYB = s => (Gm.BPW ? Gm.BPW(s) : 70) / 7;   // 하루 = 한 주의 7분의 1
  const wkN = (s, tk) => Math.floor(Math.max(0, tk - 1) / (Gm.BPW ? Gm.BPW(s) : 70)) - s.week, wkIn = k => k <= 0 ? '이번 주' : k === 1 ? '다음 주' : `${k}주 뒤`;   /* 141절 바 (K-52): 보이는 글의 「일」 → 「주」 [임시 글 · 세 낱말은 설계 1호] */
  const backWord = z => { const s = getS(); if (!isFinite(z.est)) return '언제 돌아올지 모름'; const k = wkN(s, s.tick + z.est); return `${wkIn(k)}에 돌아올 듯 · ${z.est < z.left * 0.7 ? '기한에 넉넉함' : z.est <= z.left ? '기한에 빠듯함' : '기한을 넘길 듯'}`; };
  const trEnd = (s, a) => { const k = wkN(s, a.train.until || 0); return `${wkIn(k)}에 끝남`; };
  const backTk = e => { const s = getS(), W = Gm.BPW ? Gm.BPW(s) : 70; return e.x.nw && e.x.deadT != null ? e.x.deadT : e.x.backT != null ? e.x.backT : (e.x.back || 0) * W; };
  const wkWord = n => n <= 0 ? '이번 주 귀환' : n === 1 ? '다음 주 귀환' : `${n}주 뒤 귀환`;
  const leftText = e => { if (e.done) return '귀환'; const s = getS(), W = Gm.BPW ? Gm.BPW(s) : 70; return e.x.nw ? wkWord(Math.floor(backTk(e) / W) - s.week) : e.left <= 1 ? '곧 귀환' : e.left + '주 남음'; };   /* 139절 12 (VN-46): 「n일 남음」 → 「이번 주 귀환 · 다음 주 귀환 · n주 뒤 귀환」(기한의 주로 셈) */
  // 칸 진행 점: 지난 곳 ● · 지금 곳 ◐(밝게) · 남은 곳 ○
  // 2026-12-01 화-14: 떠날 때 준비한 것 (x.prep · 55 · 56절) — 줄에는 작은 그림, 오버 창에는 사람마다 한 줄
  const PREP_WHY = { pricey: '여관보다 비싸서', nodish: '맞는 요리가 없어서', soldout: '그릇이 떨어져서', full: '앉을 자리가 없어서', nomat: '재료가 없어서', lowpay: '벌이가 적어서', thrift: '아끼느라', nomoney: '돈이 없어서', easy: '없어도 되는 일이라', kitno: '필요 없다고 여겨서' };   // kitno [임시 글] (57절 0-3 · 5-5의 표에 없음)   // 5-5의 글 (saving은 아래 whyOf가 물건 이름을 넣음)
  const whyOf = (w, aid) => { if (w !== 'saving') return PREP_WHY[w] || w; const s = getS(), a = s.advs.find(o => o.id === aid), q = a && Gm.wishOf ? Gm.wishOf(s, a) : null, it = q && (((root.GAME_DATA || {}).content || {}).items || []).find(i => i.id === q.id), nm = it ? it.name : '장비'; const c = nm.charCodeAt(nm.length - 1); return `${nm}${c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '을' : '를'} 모으는 중이라`; };
  const dishIc = x => { const d = x.dish && (Gm.DISH || []).find(o => o.name === x.dish); return d && d.icon ? `<img src="assets/${d.icon}" alt="">` : '🍽'; };
  function prepIcons(x) {
    if (!x.prep) return ''; const L = x.prep.filter(l => l.n > 0); if (!L.length) return '';
    const g = L.some(l => l.item === 'meal' && l.where === 'guild'), inn = L.some(l => l.item === 'meal' && l.where === 'town'), pot = L.filter(l => l.item === 'potion' || l.item === 'potion_up').reduce((t, l) => t + l.n, 0), oth = L.filter(l => !['meal', 'potion', 'potion_up'].includes(l.item)).length;   // 화-34: 윗급 물약도 물약 수에
    return `<span class="pp">${g ? `<i class="d" title="길드의 밥">${dishIc(x)}</i>` : ''}${inn ? '<i title="여관의 밥">🍲</i>' : ''}${pot ? `<i title="물약">🧪${pot}</i>` : ''}${oth ? `<i title="그 밖의 준비물">＋${oth}</i>` : ''}</span>`;   // 여관의 밥 · 물약 그림 [임시]
  }
  function prepTip(x, party) {
    if (!x.prep || !x.prep.length) return ''; const PN = Object.fromEntries((Gm.PREP_ALL || Gm.PREP || []).map(p => [p.id, (p.icon ? `<span class="upic${p.up ? ' up' : ''}"><img class="ppi" src="assets/${p.icon}" alt="">${p.up ? '<i>+</i>' : ''}</span>` : '') + p.name]));   // 화-34: 윗급은 기본 아이콘에 작은 표시   // 5-14: 준비물 그림
    return '<br>' + party.map(a => { const mine = x.prep.filter(l => l.id === a.id); if (!mine.length) return ''; const out = [];
      for (const l of mine) {
        if (l.item === 'meal') out.push(l.n > 0 ? (l.where === 'guild' ? `밥: 길드 · ${x.dish || (x.eat && x.eat[l.id] || {}).name || '요리'} ${l.price}G` : `밥: 여관 ${l.price}G${l.why ? ` (${whyOf(l.why, l.id)})` : ''}`) : `밥: 안 먹음${l.why ? ` (${whyOf(l.why, l.id)})` : ''}`);
        else if (l.item === 'potion') { if (l.n > 0) out.push(`물약 ${l.n}병 ${l.price}G`); }
        else if (l.item === 'potion_up') { if (l.n > 0) out.push(`윗급 물약 ${l.n}병 ${l.price}G`); }
        else if (l.n > 0) out.push(`${PN[l.item] || l.item} ${l.price}G`);
      }
      return `<span class="ppL"><b>${a.name}</b> ${out.join(' · ')}</span>`; }).filter(Boolean).join('<br>');
  }
  const nwDots = (x, done) => (x.q.nodes || []).map((c, i) => `<i class="${c.done || done ? 'd' : i === x.i ? 'c' : ''}"></i>`).join('');
  const NW_ST = { ok: ['r-safe', '● 순조'], hard: ['r-warn', '◆ 고전'], tight: ['r-warn', '◆ 빠듯'], crit: ['r-risk', '▲ 위급'], late: ['r-risk', '▲ 늦음'] };
  const nwSt = (s, e) => e.done ? ['r-safe', ''] : e.x.q.tutorial ? ['r-safe', '✎ 연습'] : NW_ST[Gm.nqStatus(s, e.x).st] || NW_ST.ok;
  function soft() { // 진행 바·남은 기간만 갱신
    const E = entries();
    const s = getS();
    list.querySelectorAll('.row').forEach(r => { const e = E.find(o => o.id == r.dataset.id); if (!e) return; r.querySelector('.left').textContent = leftText(e);
      if (e.x.nw) { const d = r.querySelector('.nwd'), h = nwDots(e.x, e.done); if (d && d.innerHTML !== h) d.innerHTML = h; const k = r.querySelector('.risk'), [sc, stx] = nwSt(s, e); if (k && k.textContent !== stx) { k.className = 'risk ' + sc; k.textContent = stx; } return; }
      r.querySelector('.pb i').style.width = e.p * 100 + '%'; });
  }

  // ---------- 미니 뷰 ----------
  const ATK_T = 0.85;   // 공격 모션 한 번 길이(초): 16칸 16fps에서 앞 0.15초를 뺀 만큼
  const NUM_T = 1.4;   // 피해 숫자 보이는 시간(초)
  const numK = (v, who) => v.nums.filter(o => o.who === who && o.t < 1.0).length % 3;   // 같은 대상에 1초 안에 또 뜨면 한 줄 위로 (최대 3줄)
  function timeline(F) {
    if (!F || !F.log) return []; const R = F.rounds || 1, by = {};
    for (const x of F.log) (by[x.r] = by[x.r] || []).push(x);
    const out = []; for (const r in by) { const a = by[r]; a.forEach((x, k) => out.push(Object.assign({ at: (r - 1 + (k + 1) / a.length) / R }, x))); } return out;
  }
  // 아군 한 명의 행동 시각(기록상 진행도) 목록. 스킬의 연속 타격(k 있음)은 한 번의 행동으로 묶음
  function actTimes(F, id) {
    const out = []; let last = null;
    for (const x of timeline(F)) {
      if (x.by !== id || (x.t !== 'hit' && x.t !== 'heal')) { last = null; continue; }
      if (last && x.k && last.k === x.k) continue;
      out.push(x.at); last = x;
    }
    return out;
  }
  const BUFFI = {}; const buffImg = src => { if (!BUFFI[src]) { const im = new Image(); im.src = 'assets/' + src; BUFFI[src] = im; } return BUFFI[src]; };
  function open(id) {
    if (sel === id) { close(); return; }
    const s = getS(), e = entries().find(o => o.id === id); if (!e) return;
    fxLoad();   // 타격 연출 2차의 그림을 미리 읽어 둠
    const x = e.x, F = x.fight, party = x.party.map(pid => advOf(s, pid)).filter(Boolean).sort((a, b) => ROW[a.core] - ROW[b.core]);
    sel = id;
    const unitOf = a => (F && F.units.find(u => u.id === a.id)) || null;
    const mpLog = !!(F && F.log && F.log.some(z => z.mp != null));   // 2026-11-18: 마력 기록이 없는 예전 원정(마력 기록 도입 전 저장)은 마력 막대를 숨김 — 가득 찬 채 고정되던 문제
    view = { id, cam: 0, t: 0, phaseT: 0, phase: null, ev: timeline(F), applied: 0, fresh: true, sparks: [], nums: [], combat: !!F, say: [],
      actors: party.map((a, i) => { const u = unitOf(a), k = CLS[a.core] + '_' + sexOf(a); ['walk', 'run', 'attack', 'fall'].forEach(n => img(k + '_' + n));
        return { id: a.id, name: a.name, adv: a, k, i, x: 0, anim: 'walk', t: Math.random(), flash: 0, glow: 0, dodge: 0, dir: 1, hp: u ? u.maxHp : 1, maxHp: u ? u.maxHp : 1, mp: u ? u.maxMp : 0, maxMp: u && mpLog ? u.maxMp : 0, acts: actTimes(F, a.id), down: false, show: 0 }; }),
      enemies: (F ? F.enemies : []).map((m, i) => ({ n: m.name, boss: m.boss, scale: m.boss ? 140 : 100, im: monImg(m.mon), sd: sdOn() ? MONSD[m.mon] : null, mt: 0, act: 'idle', x: 540 + i * 56, flash: 0, crit: 0, alpha: 1, hp: m.maxHp, maxHp: m.maxHp, shown: 1 })) };
    if (sdOn()) { view.actors.forEach(a => ['walk', 'run', 'attack', 'fall', 'search', 'idle'].forEach(n => sdSheet(a.k, n))); view.enemies.forEach(m => m.sd && ['idle', 'attack', 'fall'].forEach(n => monSheet(m.sd[0], n))); }   // 2026-11-16: 쓸 SD 시트를 열 때 미리 읽음 (처음 쓰는 순간 예전 도트가 잠깐 보이던 문제)
    if (x.nw) { view.nw = true; view.combat = false; view.nwKey = null; view.strip = ''; view.actors.forEach(a => { a.show = 1; a.anim = 'idle'; }); }
    ev.classList.toggle('nw', !!x.nw); const sb = ev.querySelector('.nwStrip'); if (sb) sb.innerHTML = '';
    ev.classList.add('on'); requestAnimationFrame(() => ev.classList.add('vis')); updSmall(); render();
  }
  // ---------- 113절 나-3 (결정 42-272): 수행의 미니뷰 — 새 의뢰의 「일 칸」의 꼴을 빌림 ----------
  //   위 띠: 이름 · 레벨 · 「수행 · 그 수행의 이름」 · 남은 날 네모 일곱(하루가 지나면 하나씩 참) · 오를 능력과 양 / 무대: 장소(원정의 배경을 빌림) · 대상(일 칸의 그림을 빌림) · 되풀이 동작 · 줄지 않고 하루마다 차는 막대 · 7일째에 「힘 +2」
  const trainees = s => (Gm.F2ON && s && Gm.F2ON(s)) ? s.advs.filter(a => a.alive && a.state === 'train' && a.train && a.train.k !== 'scout') : [];
  const scouts = s => s ? s.advs.filter(a => a.alive && a.state !== 'injured' && a.train && a.train.k === 'scout') : [];
  const scBack = (s, a) => wkWord(wkN(s, a.train.until || 0));
  const trTk = a => (Gm.TRAIN || []).find(t => t.k === a.train.k);
  const trDays = (s, a) => { const W = Gm.BPW ? Gm.BPW(s) : 70, n = Math.max(1, (s.cfg.train && s.cfg.train.beats) || W), t0 = a.train.until - n; return Math.max(0, Math.min(7, Math.floor((s.tick - t0) / (n / 7)))); };
  const TR_PLACE = ['forest', 'trail', 'ruins', 'outskirts', 'ruins'], TR_TGT = ['n_biglog', 'o_rock', 'o_r_column', 'o_r_urn', 'n_chest'];   // 갈래마다 [임시] — 그림이 나오기 전에는 원정의 배경 · 일 칸의 대상을 빌림
  const STATS_ = ['힘', '민첩', '지력', '정신', '기교'];
  function openTrain(aid) {
    const id = 'tr' + aid; if (sel === id) { close(); return; }
    const s = getS(), a = s.advs.find(o => o.id === aid); if (!a || !a.train) return;
    const k = CLS[a.core] + '_' + sexOf(a); ['attack', 'idle', 'walk'].forEach(n => sdSheet(k, n)); const T = trTk(a), st = T ? T.stat : a.core;
    sel = id; view = { id, train: aid, cam: (aid * 977) % 14400, t: 0, nums: [], sparks: [], say: [], strip: '', d0: trDays(s, a),
      actors: [{ id: a.id, name: a.name, adv: a, k, i: 0, x: 0, anim: 'attack', t: 0, flash: 0, glow: 0, dodge: 0, dir: 1, show: 1 }], tgt: img(TR_TGT[st] || 'o_barrels'), pl: TR_PLACE[st] || 'forest' };
    ev.classList.add('nw'); const sb = ev.querySelector('.nwStrip'); if (sb) sb.innerHTML = '';
    ev.classList.add('on'); requestAnimationFrame(() => ev.classList.add('vis')); updSmall(); render();
  }
  X.openTrain = openTrain;
  function drawTrain(dt) {
    const v = view, s = getS(), a = s.advs.find(o => o.id === v.train);
    if (!a) { close(); return; }
    if (!a || !a.alive || a.state !== 'train' || !a.train) { if (!v.doneAt) { v.doneAt = clock; } if (clock - v.doneAt > 1.6) { close(); return; } }   // 7일째: 「힘 +2」를 잠깐 보이고 닫음 → 문으로 돌아옴(actors.js)
    const T = a && a.train ? trTk(a) : v.T, lv = a && a.train ? a.train.lv || 1 : v.lv || 1, C = s.cfg.train || {}; if (T) { v.T = T; v.lv = lv; }
    const st = T ? T.stat : a.core, cap = (C.cap || [])[lv - 1], full = (C.gain || [])[lv - 1] || 0, can = a ? Math.max(0, Math.min(full, cap - a.stats[st])) : 0;
    const d = a && a.train ? trDays(s, a) : 7; v.t += dt; const A = v.actors[0]; A.t += dt;
    // ① ~ ③ 위 띠
    const box = ev.querySelector('.nwStrip'); if (box) { let sq = ''; for (let i = 0; i < 7; i++) sq += `<b class="${i < d ? 'on' : ''}"></b>`;
      const gl = can >= 1 ? `${STATS_[st]} +${Math.round(can)} 예정` : '높이에 닿음';   // [임시 글]
      const h = `<div class="r1"><span class="t">${esc(A.name)}</span><span class="lv">Lv ${a ? a.lv : ''}</span><span class="dl">수행 · ${esc(T ? Gm.trainNm(getS(), T, lv) : '')} ${sq}</span></div><div class="r2"><div class="chs"><span class="ch c"><i></i>${a && a.train ? trEnd(s, a) : '이번 주에 끝남'}</span></div><span class="nmat">${gl}</span></div>`;
      if (h !== v.strip) { v.strip = h; box.innerHTML = h; } }
    // ④ 바탕
    g.clearRect(0, 0, EVW, EVH); const PS = PAS[v.pl] || PAS.forest; pasBack(v, PS); pasGround(v, PS, -1e9, 0);
    // ⑤ 대상 · 되풀이 동작
    const tg = v.tgt, tx = 330; if (ready(tg)) { const sc = Math.min(1, 96 / tg.naturalHeight), w = tg.naturalWidth * sc, h = tg.naturalHeight * sc; pasShadow(tx, w, 1); g.drawImage(tg, Math.round(tx - w / 2), Math.round(SURF - h), w, h); }
    drawActor(A, 230);
    // ⑥ 막대: 줄지 않고 하루마다 참
    { const bw = 96, bx = tx - bw / 2, by = SURF - 118; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(bx - 1, by - 1, bw + 2, 9); g.fillStyle = '#2a2010'; g.fillRect(bx, by, bw, 7); g.fillStyle = '#e8b44a'; g.fillRect(bx, by, bw * d / 7, 7);
      g.font = '700 12px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff3dc'; /* 141절 바-3: 막대 위의 「d / 7일」을 뺌 */ }
    if (v.doneAt || d >= 7) { const k = Math.min(1, (clock - (v.doneAt || clock)) / 1.2); g.save(); g.globalAlpha = 1 - k * 0.6; g.font = '800 22px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(40,24,10,.9)'; const t = `${STATS_[st]} +${Math.max(1, Math.round(v.got != null ? v.got : full))}`; g.strokeText(t, 230, SURF - 100 - k * 24); g.fillStyle = '#ffe38a'; g.fillText(t, 230, SURF - 100 - k * 24); g.restore(); }   // [임시 글]
    if (a && a.train) v.got = can;
    { const m = v.doneAt || d >= 7 ? '수행 끝! 길드로 돌아갑니다' : `${T ? Gm.trainNm(getS(), T, lv) : '수행'} 중${'.'.repeat(1 + Math.floor(v.t * 2) % 3)}`, el = ui.querySelector('#expMsg'); if (el && el.textContent !== m) el.textContent = m; }   /* 209절 가 (V-47): 수행의 미니뷰도 아래 글을 스스로 씀 — 전에는 앞서 보던 의뢰의 마지막 글이 남았음 [임시 글] */
  }
  function close() { sel = null; view = null; if (!ev) return; ev.classList.remove('vis'); setTimeout(() => { if (!view) ev.classList.remove('nw'); }, 200); setTimeout(() => { if (!view) ev.classList.remove('on'); }, 200); ui.querySelector('#hudExp').classList.remove('small'); render(); }
  X.close = close;

  const MEET_END = 0.34; // 전투 의뢰는 조우 직후 곧바로 교전 (조우 구간 30~34%)
  const phaseOf = (p, c) => p < 0.3 ? 'move' : p < (c ? MEET_END : 0.5) ? 'meet' : p < 0.85 ? 'fight' : 'result';
  const SURF = 150, GAP = 54, LEAD_X = 270;
  const SHEET = { walk: [128, 96, 64, 8, 100, true], run: [128, 96, 64, 8, 75, true], attack: [128, 96, 64, 8, 90, true], fall: [160, 104, 104, 10, 110, false], stand: [128, 96, 64, 8, 100, false] };
  const tmp = document.createElement('canvas'), tg = tmp.getContext('2d');
  // SD 그림 (2026-11-15): 달리기 · 공격(10직업) · 걷기 · 서 있기(로비 걷기 · 대기 시트). 쓰러짐(10직업)은 한 번 재생 후 누운 채 유지. 주소 끝에 ?px=1을 붙이면 예전 도트
  const SDH = 84;   // 미니 뷰 키(예전 도트와 같음)
  const SDRUN = { archer_f: 24, archer_m: 18, cleric_f: 19, cleric_m: 20, mage_f: 26, mage_m: 17, rogue_f: 20, rogue_m: 20, warrior_f: 16, warrior_m: 41 };
  const SDATK = { warrior_m: 'attack_horiz', warrior_f: 'attack_slash', archer_m: 'attack_shoot', archer_f: 'attack_shoot', rogue_m: 'attack_stab', rogue_f: 'attack_stab', mage_m: 'attack_strike', mage_f: 'attack_strike', cleric_m: 'attack_bless', cleric_f: 'attack_bless' };
  const SDIM = {}; const sdi = src => { if (!SDIM[src]) { const i = new Image(); i.src = src; SDIM[src] = i; } return SDIM[src]; };
  const SDSEARCH = { warrior_m: 1, warrior_f: 1, archer_m: 1, archer_f: 1, rogue_m: 1, rogue_f: 1, mage_m: 1, mage_f: 1, cleric_m: 1, cleric_f: 1 };
  const WORK_ICON = ['', '🌿', '🔍', '🛡️', '📜'];   // 비전투 수행 중 머리 위 아이콘: 사냥·채집 = 약초 · 조사 = 돋보기 · 호위·구호 = 방패 · 탐사 = 두루마리 (2026-11-16)
  // 몬스터 SD (2026-11-16): 서 있기 · 공격 반복 / 쓰러짐 한 번. TH = 미니 뷰에서의 키(px), 예전 도트 키의 약 1.2배
  // boss_goblin: 고블린 대장(던전 보스) — 움직임 시트가 생기기 전까지 고블린 시트를 1.3배로 [임시] (그림 expedition_sd/mon_goblin_boss_still.png는 정지 1장)
  // 셋째 값 1 = 그림이 오른쪽을 봄 → 좌우 뒤집어 그림 (2026-11-23 4차 6번: 도적 시트만 반대 방향)
  const MONSD = { boss_goblin: ['goblin', 74], mon_01: ['dog', 46], mon_02: ['thief', 64, 1], mon_03: ['slime', 40], mon_04: ['wolf', 52], mon_05: ['wolf_alpha', 64], mon_06: ['goblin', 56], mon_07: ['boar', 54], mon_08: ['bandit', 70], magpie: ['magpie', 37], rock: ['rock', 42], dogboss: ['dogboss', 45], boarboss: ['boarboss', 53], oneeye: ['oneeye', 42], bear: ['bear', 64], stoneslime: ['stoneslime', 63], shadowthief: ['shadowthief', 64], crow: ['crow', 59], tuskchief: ['tuskchief', 60], oldturtle: ['oldturtle', 65], banditboss: ['banditboss', 56], goblinboss: ['goblinboss', 54] };   // 5-22 (2026-12-02) [임시]: 보스 아홉 — 보이는 키 = 정지 그림 키(44 · 67 · 66 · 67 · 61 · 62 · 68 · 58 · 56)의 1.2배, 그릴 때 보스 1.25배가 붙으므로 TH = 1.2 ÷ 1.25배   // 5-21 (2026-12-02) [임시]: 까치 · 돌슬라임 · 우두머리 들개 · 순돌이 — 보이는 키 = 정지 그림 키(31 · 35 · 47 · 55)의 1.2배. 둘은 보스라 그릴 때 1.25배가 더 붙으므로 TH = 1.2 ÷ 1.25배(45 · 53)
  const monSheet = (k, act) => ({ im: sdi('assets/expedition_sd/mon_' + k + '_' + act + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: act === 'idle' ? 10 : act === 'fall' ? 24 : 16 });   // 2026-11-23 버그 12: 쓰러짐 16 → 24fps (1초 → 0.67초)
  function sdSheet(k, anim) {
    if (anim === 'fall') return { im: sdi('assets/expedition_sd/' + k + '_fall.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16, once: true };   // 쓰러짐: 한 번 재생 후 누운 채 유지
    if (anim === 'walk') return { im: sdi('assets/lobby_iso/chr/' + k + '_walk.webp'), fw: 160, fh: 200, cols: 12, n: 24, ax: 80, ay: 197, st: 129, fps: 24 };   // 로비 걷기 시트(오른쪽 3/4)
    if (anim === 'run') return SDRUN[k] ? { im: sdi('assets/expedition_sd/run_' + k + '.webp'), fw: 258, fh: 322, cols: 10, n: SDRUN[k], ax: 129, ay: 317, st: 208, fps: 24 } : null;
    if (anim === 'search' && SDSEARCH[k]) return { im: sdi('assets/expedition_sd/' + k + '_search.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 12 };   // 탐색(비전투 수행, 반복) 2026-11-16
    if (anim === 'attack' && SDATK[k]) return { im: sdi('assets/expedition_sd/' + k + '_' + SDATK[k] + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16 };
    return { im: sdi('assets/lobby_iso/chr/' + k + '_idle.webp'), fw: 160, fh: 200, cols: 12, n: 36, ax: 80, ay: 197, st: 129, fps: 12 };
  }
  const sdOn = () => !/[?&]px=1/.test(location.search);
  function drawActorSD(a, x) {
    const sh = sdSheet(a.k, a.anim); if (!sh || !ready(sh.im)) return false;
    const s = SDH / sh.st; const f = sh.once ? Math.min(sh.n - 1, Math.floor(a.t * sh.fps)) : Math.floor(a.t * sh.fps) % sh.n;
    const w = Math.ceil(sh.fw * s), h = Math.ceil(sh.fh * s);
    tmp.width = w; tmp.height = h; tg.clearRect(0, 0, w, h); tg.imageSmoothingQuality = 'high';
    tg.drawImage(sh.im, (f % sh.cols) * sh.fw, Math.floor(f / sh.cols) * sh.fh, sh.fw, sh.fh, 0, 0, w, h);
    const tint = (c, k) => { tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = c.replace('A', k); tg.fillRect(0, 0, w, h); tg.globalCompositeOperation = 'source-over'; };
    { const fl = Math.max(a.flash > 0 ? Math.min(1, a.flash * 4) : 0, a.rcA || 0); if (fl > 0) tint('rgba(255,40,30,A)', 0.65 * fl); }   // 타2-화-B: 맞은 번쩍임(a.rcA)도 같은 붉은색
    if (a.glow > 0) tint('rgba(120,255,140,A)', 0.55 * Math.min(1, a.glow * 3));
    if (a.g4 > 0) tint('rgba(120,255,140,A)', FX4.P.GLOW_A * a.g4);   // 4차 D: 물약이 들어간 몸의 초록 번쩍임
    if (a.anim === 'fall') tint('rgba(40,30,50,A)', 0.35);
    const ox = a.dodge > 0 ? -Math.sin((1 - a.dodge / 0.3) * Math.PI) * 10 * a.dir : 0, ax = sh.ax * s, ay = sh.ay * s;
    g.save(); g.translate(Math.round(x + ox), SURF - 1 - Math.round(a.hy || 0)); if (a.dir < 0) g.scale(-1, 1);   // 4차 G: 깡충(a.hy)
    g.drawImage(tmp, -ax, -ay); g.restore(); return true;
  }
  function drawActor(a, x) {
    if (sdOn()) { if (drawActorSD(a, x)) return;
      if (sdSheet(a.k, a.anim)) { const an = a.anim; for (const alt of ['idle', 'walk']) { a.anim = alt; if (drawActorSD(a, x)) break; } a.anim = an; return; } }   // 시트를 읽는 중이면 예전 도트 대신 서 있기 · 걷기 시트로 (둘 다 없으면 그 프레임은 건너뜀)
    const an = a.anim === 'search' ? 'stand' : a.anim, [cw, ch, px, n, ms, loop] = SHEET[an], im = IM[a.k + '_' + (an === 'stand' ? 'walk' : an)]; if (!im || !im.complete || !im.naturalWidth) return;
    let f = a.anim === 'stand' ? 0 : Math.floor(a.t * 1000 / ms); f = loop ? f % n : Math.min(f, n - 1);
    tmp.width = cw; tmp.height = ch; tg.clearRect(0, 0, cw, ch); tg.drawImage(im, f * cw, 0, cw, ch, 0, 0, cw, ch);
    const tint = (c, k) => { tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = c.replace('A', k); tg.fillRect(0, 0, cw, ch); tg.globalCompositeOperation = 'source-over'; };
    { const fl = Math.max(a.flash > 0 ? Math.min(1, a.flash * 4) : 0, a.rcA || 0); if (fl > 0) tint('rgba(255,40,30,A)', 0.65 * fl); }      // 피격: 붉게
    if (a.glow > 0) tint('rgba(120,255,140,A)', 0.55 * Math.min(1, a.glow * 3));      // 물약·회복: 초록
    if (a.g4 > 0) tint('rgba(120,255,140,A)', FX4.P.GLOW_A * a.g4);
    const ox = a.dodge > 0 ? -Math.sin((1 - a.dodge / 0.3) * Math.PI) * 10 * a.dir : 0; // 회피: 살짝 뒤로 비킴
    g.save(); if (a.dir < 0) { g.translate(Math.round(x + ox), 0); g.scale(-1, 1); g.drawImage(tmp, -px, SURF - 92 - Math.round(a.hy || 0)); } else g.drawImage(tmp, Math.round(x + ox) - px, SURF - 92 - Math.round(a.hy || 0)); g.restore();
  }
  // ③ 전투 대사 (2026-11-13, docs/design/character_talk_v1.md): 미니 뷰를 보고 있을 때만, 파티 2명 이상. 짧은 말풍선 1줄 + 1초 뒤 대답 1줄
  //   교전 시작 70% · 동료 피격 30% · 치유 35% · 승리/후퇴 80%. 대사 하나가 끝나기 전에는 다음 대사 없음
  const TALK_P = { battle_start: 0.7, battle_hit: 0.3, battle_heal: 0.35, battle_win: 0.8, battle_lose: 0.8 };
  function vTalk(v, sit, a, b) {
    if (!a || !b || a === b || !root.Speech || !root.Speech.talk || v.say.length || Math.random() > TALK_P[sit]) return;
    const L = root.Speech.talk(a.adv, b.adv, sit); if (!L) return;
    v.say.push({ who: a, txt: L[0], t: 0, dur: 1.4 }, { who: b, txt: L[1], t: -1.0, dur: 1.4 });
  }
  const upOf = v => v.actors.filter(a => !a.down), other = (v, a) => { const o = upOf(v).filter(x => x !== a); return o[Math.floor(Math.random() * o.length)]; };
  function drawSay(v, dt) {
    const rdt = dt / Math.max(1, Math.min(3, speed));   // 배속과 상관없이 실제 시간으로 보여 줌
    v.say.forEach(s => { const was = s.t; s.t += rdt; if (was < 0 && s.t >= 0) v.say.forEach(o => { if (o !== s && o.t >= 0) o.dur = Math.min(o.dur, o.t); }); });   // 대답이 뜨면 앞 말풍선은 닫음
    v.say = v.say.filter(s => s.t < s.dur);
    g.font = 'bold 11px "MaruBuri",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const s of v.say) { if (s.t < 0) continue;
      const w = Math.ceil(g.measureText(s.txt).width) + 12, h = 18, cx = Math.max(w / 2 + 2, Math.min(EVW - w / 2 - 2, Math.round(s.who.x))), y = SURF - 136 - (s.who.adv && root.GuildGame && GuildGame.mealBuffOf && GuildGame.mealBuffOf(getS(), s.who.adv) ? 12 : 0);   // 요리 버프 아이콘이 있으면 말풍선을 12px 위로
      g.globalAlpha = Math.min(1, s.t * 8, (s.dur - s.t) * 6);
      g.fillStyle = 'rgba(255,250,238,.96)'; g.strokeStyle = '#3a2614'; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect ? g.roundRect(cx - w / 2, y, w, h, 6) : g.rect(cx - w / 2, y, w, h); g.fill(); g.stroke();
      const tx = Math.round(s.who.x); g.beginPath(); g.moveTo(tx - 4, y + h - 0.5); g.lineTo(tx, y + h + 5); g.lineTo(tx + 4, y + h - 0.5); g.fill();
      g.beginPath(); g.moveTo(tx - 4, y + h); g.lineTo(tx, y + h + 5); g.lineTo(tx + 4, y + h); g.stroke();
      g.fillStyle = '#2e2012'; g.fillText(s.txt, cx, y + h / 2 + 1); }
    g.globalAlpha = 1; g.textBaseline = 'alphabetic';
  }
  function bar(x, y, w, h, v, col) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(x - 1, y - 1, w + 2, h + 2); g.fillStyle = '#2a1010'; g.fillRect(x, y, w, h); const hw = Math.round(w * Math.max(0, Math.min(1, v))); g.fillStyle = col(v); g.fillRect(x, y, hw, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y, hw, 1); }
  const hpCol = v => v > FX4.E.MID ? '#5fd16b' : v > FX4.E.LOW ? '#e8c13a' : '#e8443a', enCol = v => v > 0.5 ? '#e8443a' : v > 0.25 ? '#e8913a' : '#e8d23a';
  // 기록 1건 반영. fx=false 면 효과 없이 상태만 (미니 뷰를 교전 도중에 열었을 때)
  // 2026-11-19 스킬 아이콘 (사용자 시안 확정): 스킬을 쓴 모험가 머리 위에 둥근 스킬 그림 약 1초 (명부 스킬 칸과 같은 그림). 한 사람에 하나만, 테두리 · 피해 숫자 = 스킬 색
  const SK_FILE = ['skill_str_0', 'skill_agi_0', 'skill_int_0', 'skill_spi_0', 'skill_dex_0'], SK_COL = { double0: '#e8443a', double1: '#4caf50', fire: '#ff8a2a', stab: '#a05ad8', heal: '#5ab8f0' };
  const SKI = {}; const skImg = f => { if (!SKI[f]) { const im = new Image(); im.onerror = () => { im.dead = 1; }; im.src = 'assets/icons/' + f + '.png'; SKI[f] = im; } return SKI[f]; };
  const SK2_COL = { S: '#e8443a', A: '#ff8a2a', U: '#5ab8f0', P: '#8bc34a' };   /* 115절 나-1 [임시]: 스킬 스물의 테두리 색은 갈래마다 */
  function skPop(v, a, k) { const D = Gm.SK2D && Gm.SK2D[k]; if (D) { const had = (v.sks || []).some(o => o.who === a && o.f === 'sk_' + k && o.t < 0.5); v.sks = (v.sks || []).filter(o => o.who !== a); v.sks.push({ who: a, f: 'sk_' + k, f2: Gm.sk2Icon(k), col: SK2_COL[D.t], t: had ? 0.25 : 0 }); if (!had) v.nums.push({ who: a, txt: D.n, flat: true, t: 0, k: numK(v, a), ox: 0 }); return SK2_COL[D.t]; }   /* 115절: 쓴 사람의 머리 위에 그림 + 이름 */
    const core = a.adv ? a.adv.core : 0, key = k === 'double' ? 'double' + (core === 1 ? 1 : 0) : k; v.sks = (v.sks || []).filter(o => o.who !== a); v.sks.push({ who: a, f: SK_FILE[core], col: SK_COL[key] || '#fff', t: 0 }); return SK_COL[key] || null; }
  function sk2Fx(v, x) {   /* 115절 나-1: 보조 · 수호의 기도가 걸린 쪽에 작은 글 하나씩 [임시 — 글자] · 발 걸기로 쉰 적 */
    const A = id => v.actors.find(a => a.id === id), tag = (who, e, txt) => v.nums.push({ who, e: e ? 1 : 0, txt, flat: true, t: 0, k: numK(v, who), ox: 0 });
    if (x.t === 'skip') { const m = fxE(v, x.by); if (m) tag(m, 1, '쉼'); return; }
    const by = A(x.by); if (by && !by.down) skPop(v, by, x.k); const L = (Gm.SK2_TAG || {})[x.k]; if (!L) return;
    if (x.k === 'c_a') { for (const a of v.actors) if (!a.down && a !== by) tag(a, 0, L); return; }
    if (x.to != null) { const m = fxE(v, x.to); if (m) tag(m, 1, L); } else for (const m of v.enemies) if (m.hp > 0 && m.sd !== false) tag(m, 1, L); }
  function apply(v, x, fx, late) {   // late(타-화-B): 휘두름은 걸음이 올 때 이미 시작함(fxStart) — 여기서는 닿는 때의 것(숫자 · 번쩍임 · 체력)만
    const A = id => v.actors.find(a => a.id === id), E = i => fxE(v, i);   // 게시판 원정의 무대는 지금 무리만 서므로 싸움의 순번(idx)으로 찾음
    if (x.t === 'wave' || x.t === 'cover') return;
    if (x.t === 'flee' && x.why === 'window') { const m = E(x.to); if (m) m.hp = 0; return; }   // 몬스터가 달아남 — to가 몬스터의 순번이라 모험가의 id와 헷갈리지 않게 먼저 가름
    if (x.t === 'mpotion') { const a = A(x.to); if (!a) return; if (fx) potQ(v, a, { k: 'mp', mp: x.mp }); else if (x.mp != null) a.mp = x.mp; return; }   // 4차 D: 마력 물약도 머리 위에서 몸으로
    if (x.t === 'skip') { if (fx) sk2Fx(v, x); return; }   /* 115절: 쉰 적 — by가 적의 순번이라 아래의 마력 줄보다 먼저 */
    if (x.by && x.mp != null) { const b = A(x.by); if (b) b.mp = x.mp; }
    if (x.t === 'skill') { if (fx) sk2Fx(v, x); return; }   /* 115절: 보조 · 수호의 기도 */
    if (x.t === 'hit') { const m = E(x.to); if (!m) return;
      const dk = fx && x.hp <= 0 && m.hp > 0 && !m.work && !m.dk ? (m.boss && v.nw ? 'boss' : !m.boss && m.hp >= m.maxHp - 1e-6 ? 'hr' : 'norm') : null;   // 쓰러뜨림 3차(42-26 ~ 42-28): 보스 · 한 방(이 한 대 앞에 체력이 가득 = 이 걸음에 그 적에게 간 한 대뿐) · 일반 — 옛 길의 보스는 일반으로
      m.hp = x.hp; { const by = A(x.by); if (fx && !late && by && !by.down) { by.atk = ATK_T; by.t = 0.15; } }   // 2026-11-16: 실제로 공격할 때만 공격 모션 (앞 준비 동작 0.15초 건너뜀)
      if (dk) fxDie(v, m, dk);
      if (fx) { fxRecoil(v, m, !!x.c, true, dk === 'norm' || dk === 'boss'); if ((x.c || x.hp <= 0) && dk !== 'boss') fxStop(v); const by2 = A(x.by), sc = x.k && by2 ? skPop(v, by2, x.k) : null; if (x.d != null) v.nums.push({ who: m, e: 1, txt: String(x.d), crit: !!x.c, t: 0, k: numK(v, m), ox: Math.random() * 10 - 5, col: sc, big: !!sc }); } }
    else { const a = A(x.to); if (!a) return;
      if (x.t === 'hurt') { if (fx && !late) { const live = v.enemies.filter(m => m.hp > 0 && m.sd); if (live.length) { const m = live[Math.floor(Math.random() * live.length)]; m.act = 'attack'; m.mt = 0; } } a.hp = x.hp; if (fx && a.hp > 0) vTalk(v, 'battle_hit', other(v, a), a); if (fx) { fxRecoil(v, a, !!x.c, false); if (x.c || x.hp <= 0) fxStop(v); if (x.d != null) v.nums.push({ who: a, txt: String(x.d), crit: !!x.c, t: 0, k: numK(v, a), ox: Math.random() * 6 - 3 }); } }
      else if (x.t === 'miss') { if (fx) a.dodge = 0.3; }
      else if (x.t === 'potion' && fx) potQ(v, a, { k: x.by != null ? 'give' : 'pot', by: x.by, hp: x.hp, d: x.d });   // 4차 D · F: 물약은 머리 위에서 몸으로(건넨 물약은 건넨 사람에게서 날아옴) — 숫자 · 번쩍임 · 막대는 들어간 뒤에(potPlay)
      else if (x.t === 'revive') { if (fx) potQ(v, a, { k: 'kit', hp: x.hp }); else a.hp = x.hp; }   // 4차 F (5-38의 기록): 구급 주머니 — 쓰러지는 그림 없이 주머니가 몸으로 들어가 일어섬
      else if (x.t === 'heal' || x.t === 'potion') { if (x.hp != null) a.hp = x.hp; if (fx && x.t === 'heal' && x.by) { const by = A(x.by); if (by && !by.down) { if (!late) { by.atk = ATK_T; by.t = 0.15; } skPop(v, by, 'heal'); } } if (fx && x.t === 'heal' && x.by && x.by !== x.to) vTalk(v, 'battle_heal', A(x.by), a); if (fx) { a.glow = 0.5; if (x.d != null && x.d > 0) v.nums.push({ who: a, txt: '+' + x.d, heal: true, t: 0, k: numK(v, a), ox: Math.random() * 6 - 3 }); if (!(late && x.t === 'heal' && x.by)) for (let k = 0; k < 5; k++) v.sparks.push({ x: a.x + (Math.random() * 20 - 10), y: SURF - 40 - Math.random() * 20, vy: -20 - Math.random() * 20, life: 0.6, c: '#9dffb0' }); } }
      else if (x.t === 'down') { a.hp = 0; a.down = true; a.anim = 'fall'; a.t = 0; }
      else if (x.t === 'flee') { a.down = true; a.anim = 'fall'; a.t = 0; if (fx) v.nums.push({ who: a, txt: x.why === 'selfish' ? '후퇴!' : '도망!', flat: true, t: 0, k: numK(v, a), ox: 0 }); } }   // 2026-11-20 버릇(겁쟁이 · 이기적) 혼자 물러남 — [임시 표현] 쓰러짐 모션 + 글자, 아침 확인 대기
  }
  // ---------- 2026-12-03 타격 연출 1차 (결정 42-7 ~ 42-12 · 명세 「미니뷰 타격 연출 1차」 3장 타-화-A ~ F) — 값은 모두 [임시] ----------
  //   때는 걸음에 대한 몫(걸음 = 1배속 1초 · 빠르기를 올리면 같은 비율로 줄어듦). 게시판 원정 · 리퀘스트 · 던전의 싸움이 같은 법으로 그려짐(침공 화면은 따로 — S-4)
  //   HIT 닿는 때 · SW_END 공격 동작이 끝나는 때 · HOLD 마친 칸의 장면을 붙드는 때 · NUM 숫자가 떠 있는 길이 · NUM_UP · NUM_SIDE 튀는 높이 · 옆으로 가는 폭(px) · CRIT 말풍선의 길이 · CHIP_* 게이지의 조각(초 · px)
  const FX = { HIT: 0.30, SW_END: 0.85, HOLD: 0.8, NUM: 0.9, NUM_UP: 22, NUM_SIDE: 18, CRIT: 0.7, CHIP_HOLD: 0.2, CHIP_FALL: 0.35, CHIP_DROP: 12 };
  const HITF = { warrior: 6, rogue: 4, archer: 7, mage: 8, cleric: 6 };   // 공격 동작(16칸 · 0부터)에서 무기가 닿는 칸 — 2차 명세의 표(남자 그림을 본 값 · 여자 그림은 같은 값으로 둠 [임시])
  const MON_HITF = 0.25;   // 몬스터의 공격 동작에서 닿는 자리(동작 길이의 몫 · 들개 4 / 16) [임시]
  let GDT = 0, STEP_S = 1;   // 이번 프레임의 게임 초(실제 초 × 빠르기) · 한 걸음의 게임 초 — drawScene이 프레임마다 채움
  const swPos = (e, hf, n, ht) => { ht = ht || FX.HIT; return e <= ht ? hf * e / ht : hf + (n - 1 - hf) * Math.min(1, (e - ht) / (FX.SW_END - ht)); };   // 걸음의 몫 → 동작의 칸: 닿는 칸이 걸음의 0.30에 오고 0.85에 끝남(한 걸음 안)
  function fxStart(v, z) {   // 타-화-B: 걸음이 오면 공격 동작만 시작 — 숫자 · 번쩍임 · 조각은 닿는 때(apply의 late) · 타2: 달려감 · 닿는 자리의 그림 · 날아가는 것도 여기서 걺
    const F = v.fxs || (v.fxs = []), add = (k, by, to, mon, c) => { const o = F.find(q => q.e < 0.05 && q.by === by && q.to === to && q.k === k); if (o) { if (c) o.c = true; } else F.push({ k, by, to, mon, c: !!c, e: 0 }); };   // 한 걸음에 같은 사람이 같은 상대를 두 번(두 번 치기) 때려도 그림은 하나
    if ((z.t === 'hit' || z.t === 'heal') && z.by != null) { const a = v.actors.find(o => o.id === z.by); if (a && !a.down) { a.sw = { e: 0 }; a.atk = 0;
        const cl = clsOf(a), tg = z.t === 'hit' ? fxE(v, z.to) : v.actors.find(o => o.id === z.to);
        if (tg && z.t === 'hit') { if (MELEE[cl] && !(a.dash && a.dash.e < 0.05)) a.dash = { e: 0, to: tg }; add(cl, a, tg, true, z.c); }   // 한 걸음에 둘을 때리면(두 번 치기) 먼저 때린 쪽 앞으로 달려감
        else if (tg && !tg.down) add('heal', a, tg, false, false); } }
    else if (z.t === 'hurt') { const ok = o => o.hp > 0 && o.sd && !o.work, m = (z.by != null && fxE(v, z.by)) || v.enemies.find(o => ok(o) && !o.sw) || v.enemies.find(ok); if (m) { m.act = 'attack'; m.mt = 0; m.sw = { e: 0 }; }   // 기록에 「때린 몬스터」가 없음(hurt에 by가 없음) — 살아 있는 놈을 앞에서부터 하나씩 [임시] · 개발 1호 79절이 by(st.E의 자리) · c를 남기면 그 몬스터가 휘두르고 치명타는 밀려남 · X · 말풍선
      const a = v.actors.find(o => o.id === z.to); if (a && !a.down) add('bite', m || null, a, false, z.c); }
  }
  function fxLater(v, z) { fxStart(v, z); (v.dq = v.dq || []).push({ z, t: FX.HIT * STEP_S }); }   // 옛 길(리퀘스트 · 던전): 기록의 때에 동작을 시작하고 0.30걸음 뒤에 닿음
  function fxFlush(v) { if (v.dq) { const n0 = v.nums.length; for (const q of v.dq) apply(v, q.z, true, true); v.dq.length = 0; numSpread(v, n0); } }
  const nwHold = v => !!(v.ps && v.ps.hold && v.ps.e < FX.HOLD);   // 마친 칸의 마지막 장면(닿음 · 쓰러짐)이 도는 동안 — 무대를 바꾸지 않고 「의뢰 성공」도 그 뒤에
  function nwPlay(v, L, o) {   // 타-화-A: 이번 걸음의 기록으로 장면을 시작(게시판 원정)
    if (v.ps && !v.ps.hit) nwHit(v);   // 앞 걸음의 것이 아직 닿지 않았으면 바로 냄 — 다음 걸음을 밀지 않음
    v.ps = Object.assign({ L: L || [], e: GDT / STEP_S, hit: false, hold: false, k: 'M', gh: false, syn: false }, o);   // 동작은 이 프레임부터 돌므로 걸음의 시계도 한 프레임 앞에서 시작(닿는 때가 동작의 닿는 칸과 같은 프레임에 옴)
    for (const z of v.ps.L) fxStart(v, z);
    if (v.ps.L.some(z => z.t === 'wave')) for (const m of v.enemies) if (m.ap && m.ap.e == null) { if (m.apk === 0) { m.ap.e = v.ps.e; m.ap.T = FX4.A.T1; } else m.ap.e = -FX4.A.GAP * (m.apk + 1) + v.ps.e; }   // 5-55 (42-88): 첫 놈은 걸음의 처음에 T1(0.28)에 내려앉아 0.30의 한 대가 내려앉은 몸에 닿음 · 둘째부터 그대로   // 4차 B: 다음 무리는 그 무리가 열리는 걸음의 처음부터 차례로 튀어 오름
  }
  function nwPre(v, x, c) {   // 4차 A · C: 칸에 닿기 전의 걷는 걸음에 그 칸의 무리를 미리 세움(규칙의 wavesOf와 같은 차림 — 주사위 없음) · 보스는 두 걸음 전부터 서 있는 채 땅과 함께 들어오고, 졸개는 마지막 걷는 걸음에 보스 앞으로 차례로 튀어 오름
    const mv = x.mv || 0, M = FRD_().monsters || {};
    const mkB = () => { const m = nwMon(c.boss, x.q); if (m.sd) ['idle', 'attack', 'fall'].forEach(n => monSheet(m.sd[0], n)); return { preB: true, bossW: true, mk: c.boss, idx: -1, n: m.name, boss: true, scale: 100, im: m.im, sd: m.sd, mt: 0, act: 'idle', x: 400, flash: 0, crit: 0, alpha: 1, hp: 1, maxHp: 1, shown: 1, ap: null }; };
    if (c.boss && mv === FX4.C.STEPS - 1) { nwKeep(v, true); v.enemies = [mkB()]; v.bApp = { e: 0, c: null }; return; }
    if (mv !== 0 || (c.boss && c.waves === 1)) return;
    const keepB = c.boss ? (v.enemies.find(m => m.bossW) || mkB()) : null, n = c.n != null ? c.n : ((M[c.mon] || {}).pack || 1);
    nwKeep(v, true);
    v.enemies = Array(n).fill(c.mon).map((k, j) => { const m = nwMon(k, x.q); if (m.sd) ['idle', 'attack', 'fall'].forEach(n2 => monSheet(m.sd[0], n2));
      return { preB: true, mk: k, idx: j, n: m.name, boss: false, scale: 100, im: m.im, sd: m.sd, mt: 0, act: 'idle', x: 330 + j * 40, flash: 0, crit: 0, alpha: 1, hp: 1, maxHp: 1, shown: 1, ap: { e: -FX4.A.GAP * (j + 1) + GDT / STEP_S }, apk: j }; }).concat(keepB ? [keepB] : []);
  }
  function nwHit(v) { const P = v.ps; if (!P || P.hit) return; P.hit = true; for (const m of v.enemies) m.ghost = false; const n0 = v.nums.length; for (const z of P.L) apply(v, z, true, true); numSpread(v, n0); }
  // ---------- 2026-12-04 5-47 (결정 42-74): 피해 숫자 · 치명타 말풍선을 손그림으로 — 움직임은 그대로, 그리는 것만 ----------
  //   크림 숫자 띠(num_digits · 높이 32 = 두 배)에 곱하기로 색을 입힘(곱할 색 = 원하는 색 × 255 / 띠의 바탕 BASE) · 보통 NUM px · 스킬 BIG · 치명타 CRIT(산호) · 말풍선 BW × BH(숫자 너비 + PAD보다 좁지 않게)
  const NUMG = { X: [[0, 26], [28, 22], [52, 24], [78, 22], [102, 26], [130, 23], [155, 23], [180, 24], [206, 23], [231, 23]], H: 32, BASE: [250, 238, 190], NUM: 16, BIG: 18, CRIT: 19, BW: 64, BH: 47, PAD: 24, CORAL: 'rgb(255,128,134)', MINT: 'rgb(153,255,221)' }, NUMC = {};
  function numTint(col) {   // 색마다 한 번 만들어 둠 — 작은 캔버스에 띠 → multiply로 채움 → destination-in으로 띠의 알파
    const im = pim('num_digits'); if (!ready(im)) return null; const k = col || '-'; if (NUMC[k]) return NUMC[k];
    const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const t = c.getContext('2d'); t.drawImage(im, 0, 0);
    if (col) { const m = col[0] === '#' ? [0, 1, 2].map(i => parseInt(col.length === 4 ? col[i + 1].repeat(2) : col.slice(1 + i * 2, 3 + i * 2), 16)) : col.match(/\d+/g);
      if (m) { const q = m.slice(0, 3).map((v, i) => Math.min(255, Math.round(+v * 255 / NUMG.BASE[i]))); t.globalCompositeOperation = 'multiply'; t.fillStyle = 'rgb(' + q.join(',') + ')'; t.fillRect(0, 0, c.width, c.height); t.globalCompositeOperation = 'destination-in'; t.drawImage(im, 0, 0); } }
    return (NUMC[k] = c);
  }
  function numW(txt, h) { const s = h / NUMG.H; let w = 0; for (const ch of txt) { const d = NUMG.X[+ch]; if (d) w += d[1] * s - 1; } return w + 1; }
  function numDraw(txt, cx, cy, h, col) {   // 숫자(앞의 「+」는 num_plus)를 cx · cy 가운데에 — 숫자가 아닌 글자가 있거나 그림이 아직이면 false(지금의 글꼴로)
    const plus = txt[0] === '+', ds = plus ? txt.slice(1) : txt; if (!/^\d+$/.test(ds)) return false;
    const st = numTint(col), pl = pim('num_plus'); if (!st || (plus && !ready(pl))) return false;
    const s = h / NUMG.H, pw = plus ? h * 0.8 : 0; let x = Math.round(cx - (numW(ds, h) + pw) / 2), y = Math.round(cy - h / 2);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    if (plus) { g.drawImage(pl, x - h * 0.1, y, h, h); x += pw; }
    for (const ch of ds) { const d = NUMG.X[+ch]; g.drawImage(st, d[0], 0, d[1], NUMG.H, x, y, d[1] * s, h); x += d[1] * s - 1; }
    return true;
  }
  function critBubble(cx, cy, txt, sc, al) {
    { const b = pim(Math.floor(clock * 8) % 2 ? 'num_burst_b' : 'num_burst_a');   // 5-47: 손그림 말풍선(둘을 번갈아) · 산호 숫자
      if (ready(b) && /^\d+$/.test(txt) && numTint(NUMG.CORAL)) { g.save(); g.globalAlpha = al; g.translate(Math.round(cx), Math.round(cy)); g.scale(sc, sc); const bw = Math.max(NUMG.BW, numW(txt, NUMG.CRIT) + NUMG.PAD);
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(b, -bw / 2, -NUMG.BH / 2, bw, NUMG.BH); numDraw(txt, 0, 1, NUMG.CRIT, NUMG.CORAL); g.restore(); return; } }   // 타-화-E: 치명타의 말풍선 [임시 모양 · 뾰족하게 터진 꼴 · 옅은 노랑] — 사용자의 도트 말풍선 · 도트 숫자(결정 42-12)가 오면 이 함수만 갈아 끼움
    g.save(); g.globalAlpha = al; g.translate(Math.round(cx), Math.round(cy)); g.scale(sc, sc);
    g.font = 'bold 18px "MaruBuri",sans-serif'; const tw = g.measureText(txt).width, rx = Math.max(19, tw / 2 + 10), ry = 15, N = 11;
    g.beginPath(); for (let i = 0; i < N * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / N, k = i % 2 ? 0.72 : 1.08; g.lineTo(Math.cos(a) * rx * k, Math.sin(a) * ry * k); } g.closePath();
    g.fillStyle = '#fff3b0'; g.strokeStyle = '#2e1a0c'; g.lineWidth = 2; g.lineJoin = 'miter'; g.stroke(); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#fff8dc'; g.strokeText(txt, 0, 1); g.fillStyle = '#c0281c'; g.fillText(txt, 0, 1);
    g.restore(); g.textBaseline = 'alphabetic';
  }
  function barC(o, key, x, y, w, h, val, col, cc) {   // 타-화-C: 게이지의 조각 — 줄면 잃은 몫이 그 자리에 CHIP_HOLD초 머문 뒤 CHIP_FALL초에 걸쳐 떨어지며 흐려짐(회복 · 일 칸의 막대는 그대로)
    const S = o._bs || (o._bs = {}), b = S[key] || (S[key] = { v: val, ch: [] });
    if (val < b.v - 1e-4) b.ch.push({ a: val, b: b.v, t: 0 }); b.v = val;
    bar(x, y, w, h, val, col);
    if (!b.ch.length) return; const al0 = g.globalAlpha;
    for (const c of b.ch) { c.t += GDT; const x0 = x + Math.round(w * Math.max(0, c.a)), cw = Math.max(1, Math.round(w * Math.min(1, c.b)) - Math.round(w * Math.max(0, c.a))), u = Math.max(0, (c.t - FX.CHIP_HOLD) / FX.CHIP_FALL), dy = Math.round(FX.CHIP_DROP * u * u);
      g.globalAlpha = al0 * Math.max(0, 1 - u); g.fillStyle = cc; g.fillRect(x0, y + dy, cw, h); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x0, y + dy, cw, 1); }
    g.globalAlpha = al0; b.ch = b.ch.filter(c => c.t < FX.CHIP_HOLD + FX.CHIP_FALL);
  }
  // ---------- 2026-12-03 타격 연출 2차 (결정 42-13 ~ 42-24 · 명세 「미니뷰 타격 연출 2차」 3장 타2-화-A ~ F) — 값은 모두 [임시] ----------
  //   근접(전사 · 도적)은 적 앞까지 달려가 때리고 돌아옴 · 원거리는 화살 · 파이어볼 · 내리는 빛 · 닿는 순간(걸음의 0.30) 맞은 쪽의 몸 가운데에 그림 · 맞은 쪽은 움찔 / 밀려남 · 치명타와 쓰러뜨리는 한 대는 멈칫
  //   때는 모두 걸음에 대한 몫. RUN 달려가 멈추는 때 · STAY 머무는 끝 · BACK 돌아온 때 · GAPX 적의 왼쪽 끝과 벌리는 틈(px) · ROW 근접이 여럿일 때 뒷사람이 물러서는 폭 · RC 움찔(px) · RC_T 돌아오는 때 · RCC 밀려남(px) · RCC_IN 끝까지 밀리는 때 · RCC_T 돌아오는 때 · FL 보통의 붉은 번쩍임 · STOP 멈칫 · SPREAD 숫자를 벌리는 폭(px)
  const FX2 = { RUN: 0.25, STAY: 0.42, BACK: 0.75, GAPX: 5, ROW: 28, RC: 4, RC_T: 0.15, RCC: 10, RCC_IN: 0.08, RCC_T: 0.50, FL: 0.20, STOP: 0.08, SPREAD: 10 };
  const MELEE = { warrior: 1, rogue: 1 }, clsOf = a => String(a.k).split('_')[0];
  const HIT_AT = { archer: 0.18, mage: 0.20, cleric: 0.22 };   // 원거리의 동작에서 「놓는 칸 · 내리치는 칸」이 오는 때 — 날아가는 것이 0.30에 닿음(근접은 FX.HIT)
  const HITK = { warrior_m: 6, warrior_f: 6, rogue_m: 4, rogue_f: 4, archer_m: 7, archer_f: 7, mage_m: 8, mage_f: 6, cleric_m: 6, cleric_f: 7 };   // 그림마다의 닿는 칸(0부터) — 남자 넷 · 전사(여)는 명세의 표 · 도적 · 궁수 · 마법사 · 성직자(여)는 그림을 펼쳐 보고 고름
  const MONHF = { dog: 4, bandit: 4, banditboss: 5, bear: 4, boar: 3, boarboss: 4, dogboss: 4, goblin: 2, goblinboss: 3, oldturtle: 5, shadowthief: 3, slime: 4, stoneslime: 4, tuskchief: 4, wolf_alpha: 3, wolf: 5 };   // 몬스터의 닿는 칸 — 들개는 명세 · 나머지는 「몸이 가장 앞으로 나가는 첫 칸」을 재서 [어림]. 표에 없으면(까치 · 까마귀 · 바위 · 외눈 · 도둑) 동작의 25%
  const SLASH_ANG = { warrior_m: -8, warrior_f: -62 };   // 베기 호의 각도(도) — 가로 베기 · 내려 베기
  const FXCOL = { cream: '#fff6d8', crit: '#ffd95a', fire: '#ff8c28', core: '#ffec96', gold: '#ffe28c', heal: '#9dffb0' };
  const fxE = (v, i) => v.nw ? v.enemies.find(m => m.idx === i && !m.work) : v.enemies[i];   // 게시판 원정의 무대는 지금 무리만 서므로 싸움의 순번(idx)으로 찾음
  const FXC = {};
  function fxPic(name, col) {   // 닿는 자리 · 날아가는 것의 그림(assets/expedition/fx) — 큰 그림(512px)은 긴 변 128px로 부드럽게 줄여 한 번만 만들어 둠 · 흰 그림은 빛깔을 입힘(도트로 다듬지 않음 · 타2-화-D)
    const key = name + '|' + (col || ''); if (FXC[key]) return FXC[key];
    const im = sdi('assets/expedition/fx/' + name + '.png'); if (!ready(im)) return null;
    const k = Math.min(1, 128 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k));
    const q = c.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(im, 0, 0, c.width, c.height);
    if (col) { q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(im, 0, 0, c.width, c.height); }   // 흰 그림은 가장자리가 「어두운 회색 + 옅은 알파」라, 빛깔만 입히면 가장자리가 두껍게 뜸 — 알파를 한 번 더 곱해 본디 밝기대로
    return (FXC[key] = c);
  }
  const FXNAMES = ['slash_04', 'scratch_01', 'star_07', 'star_08', 'muzzle_02', 'trace_06', 'magic_05', 'whitePuff03', 'whitePuff08', 'whitePuff14', 'explosion00', 'explosion02', 'explosion04', 'whitePuff20', 'star_06', 'sunburst_64', 'arrow_streak', 'arrow_stuck'];
  const fxLoad = () => FXNAMES.forEach(n => sdi('assets/expedition/fx/' + n + '.png'));   // 미니뷰를 열 때 미리 읽어 둠
  function fxDraw(name, col, x, y, size, al, rot, px) {   // size = 그림의 긴 변(px) · px = 도트 그림(화살)은 부드럽게 하지 않음
    const c = fxPic(name, col); if (!c || al <= 0) return; const s = size / Math.max(c.width, c.height);
    g.save(); g.globalAlpha = Math.min(1, al); g.translate(x, y); if (rot) g.rotate(rot); g.imageSmoothingEnabled = !px; g.imageSmoothingQuality = 'high';
    g.drawImage(c, -c.width * s / 2, -c.height * s / 2, c.width * s, c.height * s); g.restore();
  }
  function fxStop(v) { if (v.stopCd > 0) return; v.stop = { t: FX2.STOP, debt: FX2.STOP }; v.stopCd = 0.9; }   // 타2-화-C: 멈칫 — 한 걸음에 한 번만
  function fxRecoil(v, o, crit, mon, die) {   // 타2-화-B: 맞은 쪽의 움찔 / 밀려남을 시작 · 치명타로 밀려나면 발밑에 먼지 둘 · 3차 die: 쓰러지는 한 대는 치명타만큼 밀려나 돌아오지 않음
    const keep = o.rc && o.rc.e < 0.02 && o.rc.c; o.rc = { e: 0, c: crit || keep || !!die, die: !!die };
    if (crit && !keep) { const F = v.fxs || (v.fxs = []), x0 = mon ? (o.bx != null ? o.bx : o.x) : (o.px != null ? o.px : o.x), y0 = (mon && o.fy != null ? o.fy : SURF) - 5; F.push({ k: 'puff', e: 0, x: x0 - 9, y: y0 }, { k: 'puff', e: 0, x: x0 + 9, y: y0, d: 0.06 }); }
  }
  function rcStep(o, sgn) {   // 맞은 쪽: 보통 = 뒤로 RC px 젖혔다가 RC_T 안에 돌아옴 · 붉은 번쩍임 FL / 치명타 = RCC_IN에 RCC px까지 밀리고 RCC_T까지 제자리로 · 밀려나 있는 동안 내내 붉고 돌아오며 옅어짐
    const R = o.rc; if (!R) { o.rx = 0; o.rcA = 0; return; } R.e += GDT / STEP_S; const e = R.e;
    if (R.c) { const u = e < FX2.RCC_IN ? 1 - Math.pow(1 - e / FX2.RCC_IN, 2) : 0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (e - FX2.RCC_IN) / (FX2.RCC_T - FX2.RCC_IN))); o.rx = sgn * FX2.RCC * u; o.rcA = e < FX2.RCC_IN ? 1 : Math.max(0, 1 - (e - FX2.RCC_IN) / (FX2.RCC_T - FX2.RCC_IN)); if (R.die) o.rx = sgn * FX2.RCC * (e < FX2.RCC_IN ? u : 1); if (e >= FX2.RCC_T && !R.die) o.rc = null; }
    else { o.rx = sgn * FX2.RC * Math.max(0, 1 - e / FX2.RC_T); o.rcA = Math.max(0, Math.min(1, (FX2.FL - e) / (FX2.FL / 2))); if (e >= FX2.FL) o.rc = null; }
  }
  // ---------- 2026-12-03 쓰러뜨림 연출 3차 (결정 42-26 ~ 42-29 · 명세 「미니뷰 쓰러뜨림 연출 3차」 타3-화-A ~ F) — 값은 모두 [임시] · 때는 걸음에 대한 몫(닿은 때부터) ----------
  //   N 일반: 밀려나며 FALL에 쓰러짐 · DUST에 먼지 · SMK부터 흰 연기 SMK_T · 몸은 VAN에 걸쳐 사라짐 / H 한 방: FLY에 하늘의 한 점으로(SPIN 바퀴) · 별 STAR / B 보스: STOP 멈칫 · FALL 동안 RISE px 떴다가 바닥 뒤로 · 먼지 DUST
  //   C 상자: DROP 떨어짐 · SQ 눌림 · BOUNCE 한 번 튐 / L 소재: 마친 걸음의 AT에 POP 튀어 오름 · HOLD 떠 있음 · FLY 맨 앞사람에게
  const FX3 = { N: { FALL: 0.40, DUST: 0.30, SMK: 0.36, SMK_T: 0.28, VAN: 0.08, SMK_PX: 34 }, H: { FLY: 0.40, SPIN: 2.5, STAR: 0.20, FLASH: 40, STAR_PX: 30, TX: 170, TY: 30 }, B: { STOP: 0.16, FALL: 0.55, RISE: 26, BACK: 34, DUST: 0.60 },
    C: { DROP: 0.24, SQ: 0.06, BOUNCE: 0.14, UP: 7 }, L: { AT: 0.98, POP: 0.14, HOLD: 0.16, FLY: 0.24, UP: 18, PX: 24, SUN: 58 } };
  function fxDie(v, m, dk) {   // 닿는 순간: 쓰러지는 몸의 종류를 정함 · 보스는 멈칫을 두 배 · 한 방은 큰 十 번쩍임과 먼지 둘
    m.dk = dk; m.de = 0; m.act = 'fall'; m.mt = 0; m.sw = null; const x0 = m.bx != null ? m.bx : (m.cx != null ? m.cx : m.x + 20), fy = m.fy != null ? m.fy : SURF;
    v.lastDie = { x: x0, y: fy };   // 소재가 튀어나올 자리 = 마지막 적이 서 있던 곳
    if (dk === 'boss') { v.stop = { t: FX3.B.STOP, debt: FX3.B.STOP }; v.stopCd = 0.9; }
    else if (dk === 'hr') { const F = v.fxs || (v.fxs = []); F.push({ k: 'flash', e: 0, end: 0.22, x: x0, y: m.by != null ? m.by : fy - 22 }, { k: 'puff', e: 0, x: x0 - 9, y: fy - 5 }, { k: 'puff', e: 0, x: x0 + 9, y: fy - 5, d: 0.04 }); }
  }
  function dieStep(v, m) {   // 쓰러지는 몸: m.fu = 쓰러지는 그림의 몫 · m.T = 옮김(돌림 · 크기) · m.alpha · m.dark · m.sink(바닥 뒤) · 다 끝나면 m.dDone
    const e = (m.de += GDT / STEP_S), F = v.fxs || (v.fxs = []); m.act = 'fall'; m.sw = null; m.T = null; m.sink = false;
    if (m.dk === 'norm') { const D = FX3.N; m.fu = Math.min(1, e / D.FALL);
      if (!m.p1 && e >= D.DUST) { m.p1 = 1; F.push({ k: 'puff', e: 0, x: m.bx + 4, y: m.fy - 4 }); }
      if (!m.p2 && e >= D.SMK) { m.p2 = 1; F.push({ k: 'smoke', e: 0, end: D.SMK_T, x: m.bx + 6, y: m.fy - Math.min(16, (m.h || 40) * 0.3) }); }
      m.alpha = e < D.SMK ? 1 : Math.max(0, 1 - (e - D.SMK) / D.VAN); if (e >= D.SMK + D.SMK_T) m.dDone = true; }
    else if (m.dk === 'hr') { const D = FX3.H, u = Math.min(1, e / D.FLY);
      if (m.hx == null) { m.hx = m.bx; m.hy = m.by; m.tx = Math.min(EVW - 40, m.hx + D.TX); }
      const at = w => { const p = 1 - Math.pow(1 - Math.max(0, w), 2.4); return { ax: m.hx + (m.tx - m.hx) * p, ay: m.hy + (D.TY - m.hy) * p - 14 * Math.sin(Math.PI * p), r: -p * D.SPIN * 2 * Math.PI, s: 1 - 0.92 * Math.pow(p, 1.6) }; };   // 처음엔 빠르고 멀어질수록 느림 · 처음 몫은 덜 작아짐
      m.fu = 0.2; m.alpha = u < 1 ? 1 : 0;
      if (u < 1) { m.T = at(u); m.T.gh = [1, 2].filter(k => u - 0.045 * k > 0).map(k => Object.assign(at(u - 0.045 * k), { al: 0.3 / k })); }   // 흐린 잔상 둘
      else if (!m.p1) { m.p1 = 1; F.push({ k: 'star6', e: 0, end: D.STAR, x: m.tx, y: D.TY }); }   // 점이 된 바로 그 자리에서 별
      if (e >= D.FLY + D.STAR) m.dDone = true; }
    else { const D = FX3.B, u = Math.min(1, e / D.FALL), dy = u < 0.3 ? -D.RISE * (1 - Math.pow(1 - u / 0.3, 2)) : -D.RISE + ((m.h || 60) + 40 + D.RISE) * Math.pow((u - 0.3) / 0.7, 2);   // 뒤로 젖혀지며 떴다가 포물선으로 바닥 아래로
      m.fu = Math.min(1, u * 1.4); m.dark = 0.45 * u; m.alpha = u < 1 ? 1 : 0;
      if (u < 1) { m.T = { dx: D.BACK * u, dy, r: 1.0 * u, s: 1 }; m.sink = true; }
      else if (!m.p1) { m.p1 = 1; for (let k = 0; k < 5; k++) F.push({ k: 'puff', e: 0, x: m.bx + D.BACK - 34 + k * 17, y: SURF - 2 - (k % 2) * 6, d: k * 0.05, sz: 30, dur: D.DUST - 0.2 }); }   // 넘어간 자리에 먼지 다섯 덩이
      if (e >= D.FALL + D.DUST) m.dDone = true; }
  }
  const dieReady = m => !m.dk || m.dDone || m.de >= (m.dk === 'boss' ? FX3.B.FALL + 0.35 : m.dk === 'hr' ? FX3.H.FLY + FX3.H.STAR : FX3.N.SMK + 0.1);   // 소재가 나와도 되는 때(홈런은 별이 진 뒤 · 보스는 먼지가 인 뒤)
  function putT(m, put, px, py) {   // 3차: 몸을 옮김(m.T: ax · ay 절대 자리 또는 dx · dy · 돌림 r · 크기 s / sx · sy)으로 그림 · 잔상(gh)은 먼저 흐리게
    const T = m.T; if (!T) { put(); return; } const a0 = g.globalAlpha;
    const one = (o, al) => { g.save(); g.globalAlpha = al; g.translate(o.ax != null ? o.ax : px + (o.dx || 0), o.ay != null ? o.ay : py + (o.dy || 0)); if (o.r) g.rotate(o.r); g.scale(o.sx || o.s || 1, o.sy || o.s || 1); g.translate(-px, -py); put(); g.restore(); };
    if (T.gh) for (const o of T.gh) one(o, a0 * o.al);
    one(T, a0);
  }
  function nwMatIm(v, x) {   // 소재의 그림 = 그 종이의 주 소재(baseMatOf)
    if (v.matIm !== undefined) return v.matIm; const C = (root.GAME_DATA || {}).content || {}, T = (C.quests || []).find(t => t.id === x.q.tid), id = T && Gm.baseMatOf ? Gm.baseMatOf(T) : null, M = id && (C.materials || []).find(o => o.id === id);
    return (v.matIm = M && M.icon ? sdi('assets/' + M.icon) : null);
  }
  function lootPlay(v) {   // 타3-화-E: 소재 하나가 파란 빛살을 두르고 튀어 올랐다가(POP) 떠 있고(HOLD · 끝의 0.05에 빛이 꺼짐) 빛 없이 맨 앞사람에게 날아가 사라짐(FLY)
    const d = GDT / STEP_S, D = FX3.L, Q = v.lootQ;
    if (Q) { Q.t += d; if (Q.t >= D.AT && v.enemies.concat(v.dead || []).every(dieReady)) { const p = Q.pos || v.lastDie || { x: 380, y: SURF }; v.loot = { im: Q.im, e: 0, x: p.x, y: p.y - 12 }; v.lootQ = null; } }
    const L = v.loot; if (!L) return; L.e += d; const e = L.e;
    let x = L.x, y = L.y, s = 1.1, sun = 0;
    if (e < D.POP) { const k = 1 - Math.pow(1 - e / D.POP, 2); s = 0.5 + 0.6 * k; y = L.y - D.UP * k; sun = k; }
    else if (e < D.POP + D.HOLD) { y = L.y - D.UP; sun = Math.min(1, (D.POP + D.HOLD - e) / 0.05); }
    else { const u = Math.min(1, (e - D.POP - D.HOLD) / D.FLY), lead = v.actors.filter(a => !a.down).reduce((b, a) => !b || (a.px || a.x) > (b.px || b.x) ? a : b, null);
      if (!lead || u >= 1) { v.loot = null; return; }
      const x0 = L.x, y0 = L.y - D.UP, x1 = lead.px != null ? lead.px : lead.x, y1 = SURF - 44, cx = (x0 + x1) / 2, cy = Math.min(y0, y1) - 22, w = u * u * (3 - 2 * u);   // 살짝 휘어
      x = (1 - w) * (1 - w) * x0 + 2 * (1 - w) * w * cx + w * w * x1; y = (1 - w) * (1 - w) * y0 + 2 * (1 - w) * w * cy + w * w * y1; s = 1.1 - 0.5 * u; }
    if (sun > 0) fxDraw('sunburst_64', null, x, y, D.SUN * s, 0.95 * sun, e * 1.6);   // 파랑 = 얻음 (다른 데 쓰지 않음) · 천천히 돎
    if (ready(L.im)) { const z = D.PX * s; g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(L.im, Math.round(x - z / 2), Math.round(y - z / 2), z, z); g.restore(); }
  }
  // ---------- 2026-12-04 만남 · 위기 · 마침 연출 4차 (결정 42-34 ~ 42-44 · 명세 「미니뷰 만남 · 위기 · 마침 연출 4차」 타4-화-A ~ H) — 값은 모두 [임시] · 때는 걸음에 대한 몫 ----------
  //   A 등장: 한 놈마다 GAP씩 늦게 · T 동안 바닥 아래(발 SURF+LOW · 오른쪽 DX · ROT° · DARK)에서 포물선(꼭대기 = 제자리 위 TOP)으로 내려앉음 → SQ 동안 SQK만큼 눌렸다 폄 · 발밑 먼지 DUST
  //   C 보스: 칸 앞의 걷는 STEPS 걸음 동안 땅과 함께 DIST px 흘러 들어옴 / P 물약 · 주머니: 머리 위에 POP(UP px 위로) → HOLD → 몸으로 IN → 초록 GLOW(GLOW_A에서 꺼짐) · 건넨 물약은 POP 뒤 GFLY에 날아 들어감
  //   E 낮은 체력: MID 아래 노랑 · LOW 아래 붉음 + 1초에 BLINK/2번 깜빡 / G 이김: H1 · H2에 깡충(UP1 · UP2 px · HT 걸음 · 한 사람씩 LAG) → MSG 「의뢰 성공」 → RUN 떠남 / H 쓰러진 사람: 글 뒤 AT에 흰 연기 SMK · 몸은 VAN에 사라짐
  const FX4 = { A: { GAP: 0.12, T: 0.42, T1: 0.28, DX: 40, ROT: 40, DARK: 0.35, LOW: 70, TOP: 70, SQ: 0.12, SQK: 0.18, DUST: 0.35 }, C: { F: 95, STEPS: 2, get DIST() { return this.F * this.STEPS; } },
    P: { POP: 0.14, HOLD: 0.16, IN: 0.22, GFLY: 0.24, GLOW: 0.20, GLOW_A: 0.35, UP: 22, PX: 18, TOP: SURF - 118 }, E: { MID: 0.50, LOW: 0.30, BLINK: 4 },
    G: { H1: 0.10, H2: 0.26, HT: 0.14, UP1: 12, UP2: 8, LAG: 0.03, MSG: 0.50, RUN: 0.60 }, H: { AT: 0.25, SMK: 0.30, VAN: 0.08 } };
  // ---------- 2026-12-04 5-41 · 5-42 · 5-43 (결정 42-47 ~ 42-66): 파스텔 다섯 겹 배경 — 숲 · 오솔길 · 유적(다른 장소는 지금의 픽셀 그대로) · 그림은 두 배 크기라 화면에는 절반 ----------
  //   ① 하늘 640 × 118 · 위 0 · 초당 SKY px(걸음과 상관없이) ② 먼 산 480 × 118 · 위 0 · cam × 0.1 ③ 먼 곳 480 × farH · 아래 끝 SURF − 8 · cam × 0.3 ④ 지형지물 480 × 142 · 위 0 · cam × 0.6 ⑤ 바닥 480 × gH · 위 SURF − gTop · cam × 1
  //   잇는 차례는 타일 번호(floor(흐른 거리 / 너비))로 — 주사위 없음 · 발밑 그림자 SHADOW(사람 34 × 7 · 몬스터는 몸 너비) · 유적이 된 보스 칸은 ⑤ 뒤에 검정 25% → rgb(70,60,120) 8.75%
  const PAS = { forest: { far: 'forest_far_', farH: 88, props: 'forest_props_', ground: 'forest_ground_', gTop: 47, gH: 100.5 },
    trail: { far: 'forest_far_', farH: 88, props: 'trail_props_', ground: 'trail_ground_', gTop: 47, gH: 101 },
    ruins: { far: 'ruins_far_', farH: 114.5, props: 'ruins_props_', ground: 'ruins_ground_', gTop: 69, gH: 122 },
    outskirts: { far: 'outskirts_far_', farH: 114.5, props: 'outskirts_props_', ground: 'forest_ground_', gTop: 47, gH: 100.5 },   // 5-51 (Q-12 답 1): 새 의뢰서의 마을 변두리는 「마을에서 출발」을 다시 뺌(땅이 흐르지 않아 끝까지 마을 돌바닥이었음) · 2부 원정의 길(road)에는 둠
    water: { far: 'water_far_', farH: 125, props: 'water_props_', ground: 'water_ground_', gTop: 69, gH: 122 },
    grass: { far: 'outskirts_far_', farH: 114.5, props: 'grass_props_', ground: 'forest_ground_', gTop: 47, gH: 100.5 },   // 5-48 (42-75 · 42-76): 2부 원정(v.nw가 아닌 것)의 풀밭 · 길 · 마을
    road: { far: 'outskirts_far_', farH: 114.5, props: 'trail_props_', ground: 'trail_ground_', gTop: 47, gH: 101, from: true },
    town: { far: 'town_far_', farH: 130, props: 'town_props_', ground: 'town_ground_', gTop: 47, gH: 101 },
    desert: { mtn: 'desert_mtn_', far: 'desert_far_', farH: 130, props: 'desert_props_', ground: 'desert_ground_', gTop: 69, gH: 122 },   // 5-49 (42-77): 탐사 — 먼 바위산 · 모래 언덕 · 모래 바닥(위 끝 SURF − 69)
    cave: { wall: 'cave_wall', far: 'cave_far_', farH: 88, props: 'cave_props_', ground: 'cave_ground_', gTop: 69, gH: 122 } };   // 5-46 (42-71 · 42-72): 동굴 — 하늘 · 먼 산 대신 안벽 한 장(420 × 203 · cam × 0.05) · 처음부터 어두워 덮개 없음   // 5-45 (42-69 · 42-70): 물가 — 물낯과 건너편 기슭 · 강둑(위 끝 SURF − 69)   // 5-44 (42-67 · 42-68): 마을 변두리 — 새 그림일 때는 「마을에서 출발」(bg.from)을 쓰지 않음(「마을」 장소를 만들 때 다시)
  const PAS_C = { SKY: 6, SHADOW: 0.28, ABC: ['a', 'b', 'c'], ABCACB: ['a', 'b', 'c', 'a', 'c', 'b'], PROPS: [1, 4, 2, 5, 3, 6, 7, 2, 4, 1, 7, 3, 5, 6] };   // [임시] 하늘의 빠르기 · 그림자의 진하기
  const pim = k => sdi('assets/expedition_pastel/' + k + '.webp');
  function pasRow(keys, w, h, y, off) { const i0 = Math.floor(off / w), o = Math.round(off); for (let i = i0; i * w - o < EVW; i++) { const im = pim(keys[((i % keys.length) + keys.length) % keys.length]); if (ready(im)) g.drawImage(im, i * w - o, y, w, h); } }
  function pasBack(v, P) {   // ① ~ ④
    if (P.wall) pasRow([P.wall], 420, EVH, 0, v.cam * 0.05);
    else { pasRow(['forest_sky'], 640, 118, 0, (clock * PAS_C.SKY) % 640); pasRow(PAS_C.ABC.map(k => (P.mtn || 'forest_mtn_') + k), 480, 118, 0, v.cam * 0.1); }
    pasRow(PAS_C.ABCACB.map(k => P.far + k), 480, P.farH, SURF - 8 - P.farH, v.cam * 0.3); pasRow(PAS_C.PROPS.map(k => P.props + k), 480, 142, 0, v.cam * 0.6);
  }
  function pasGround(v, P, xa, xb) {   // ⑤ (+ 보스 칸의 덮개) — xa · xb 사이만(바닥 뒤의 몸 위에 다시 그릴 때)
    const part = xa > -1e8; if (part) { g.save(); g.beginPath(); g.rect(xa, 0, xb - xa, EVH); g.clip(); }
    if (P.from) { const o = Math.round(v.cam), y = SURF - P.gTop;   // 5-48 「마을에서 출발」: 세계 x = −32에 town_to_trail(세계 약 208px에서 흙길로) · 그 왼쪽은 town_ground_b · 448부터 바닥을 a b c a c b로
      for (let i = Math.floor((v.cam - 448) / 480); 448 + i * 480 - o < EVW; i++) { const im = pim(i >= 0 ? P.ground + PAS_C.ABCACB[i % 6] : i === -1 ? 'town_to_trail' : 'town_ground_b'); if (ready(im)) g.drawImage(im, 448 + i * 480 - o, y, 480, i >= 0 ? P.gH : 101); } }
    else pasRow(PAS_C.ABCACB.map(k => P.ground + k), 480, P.gH, SURF - P.gTop, v.cam);
    if (v.dim) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, EVW, EVH); g.fillStyle = 'rgba(70,60,120,.0875)'; g.fillRect(0, 0, EVW, EVH); }
    if (part) g.restore();
  }
  function pasShadow(cx, w, k) { const im = pim('shadow'); if (!ready(im) || k <= 0) return; const a = g.globalAlpha; g.globalAlpha = a * PAS_C.SHADOW * k; const ww = w * (0.6 + 0.4 * k), hh = 7 * (0.6 + 0.4 * k) * Math.min(1.6, Math.max(1, w / 34)); g.drawImage(im, cx - ww / 2, SURF - hh / 2, ww, hh); g.globalAlpha = a; }   // k: 1 = 땅에 붙음 · 뜰수록 작고 옅게(42-53)
  function apStep(v, m) {   // 타4-화-A · B: 바닥 뒤에서 튀어 올라 내려앉음 — m.ap.e < 0 이면 아직 보이지 않음 · 땅 아래에 있는 동안 m.sink(바닥을 몸 위에 한 번 더)
    const A = m.ap, D = FX4.A, AT = A.T || D.T; A.e += GDT / STEP_S; m.T = null; m.dark = 0; m.sink = false; if (A.e < 0) return false;   // 5-55: A.T = 이 놈의 튀어 오르는 시간(다음 무리의 첫 놈은 T1)
    if (A.e < AT) { const u = A.e / AT, dy = u < 0.6 ? D.LOW - (D.LOW + D.TOP) * (1 - Math.pow(1 - u / 0.6, 2)) : -D.TOP * (1 - Math.pow((u - 0.6) / 0.4, 2));   // 아래(+LOW)에서 꼭대기(−TOP)까지 오르며 느려지고, 떨어지며 빨라져 제자리(0)
      m.T = { dx: D.DX * (1 - u), dy, r: D.ROT * Math.PI / 180 * Math.max(0, 1 - u / 0.7), s: 1 }; m.dark = D.DARK * Math.max(0, 1 - u / 0.5); m.sink = dy > -2; }
    else { if (!A.p) { A.p = 1; (v.fxs || (v.fxs = [])).push({ k: 'puff', e: 0, x: m.bx != null ? m.bx : m.x + 20, y: SURF - 4, dur: D.DUST }); }   // 내려앉는 발밑의 흰 먼지
      const f = A.e - AT; if (f < D.SQ) { const k = Math.sin(Math.PI * f / D.SQ); m.T = { dx: 0, dy: 0, sx: 1 + D.SQK * 0.6 * k, sy: 1 - D.SQK * k, piv: 'b' }; } else { m.ap = null; } }
    return true;
  }
  function potQ(v, a, o) { (a.pq = a.pq || []).push(Object.assign({ e: 0 }, o)); if (o.hp != null && a.pqH == null) a.pqH = a.hp; if (o.k === 'mp' && a.pqM == null) a.pqM = a.mp; }   // 타4-화-D · F: 물약 · 주머니를 차례로 — 들어갈 때까지 막대는 앞 값(pqH · pqM)에
  function potPlay(v) {   // 타4-화-D · F: 머리 위(막대보다 위)에 톡 → 떠 있음 → 곧게 내려와 몸 가운데로(건넨 물약은 건넨 사람의 머리 위에서 나와 살짝 휘어 날아 들어감) → 초록 번쩍임 · 「+회복량」 · 막대가 참
    const d = GDT / STEP_S, D = FX4.P;
    for (const a of v.actors) { if (a.g4 > 0) a.g4 = Math.max(0, a.g4 - d / D.GLOW);
      const q = a.pq && a.pq[0]; if (!q) continue; q.e += d;
      const T = q.k === 'give' ? D.POP + D.GFLY : D.POP + D.HOLD + D.IN;
      if (q.e >= T) { if (q.hp != null) { a.hp = q.hp; a.pqH = q.hp; } if (q.k === 'mp' && q.mp != null) { a.mp = q.mp; a.pqM = q.mp; } a.g4 = 1;
        if (q.d != null && q.d > 0) v.nums.push({ who: a, txt: '+' + q.d, heal: true, t: 0, k: numK(v, a), ox: Math.random() * 6 - 3 });
        a.pq.shift(); if (!a.pq.length) { a.pqH = null; a.pqM = null; } continue; }
      const hx = a.px != null ? a.px : a.x, top = D.TOP, body = SURF - 40; if (hx == null) continue;
      let x = hx, y, s;
      if (q.e < D.POP) { const k = 1 - Math.pow(1 - q.e / D.POP, 2), b = q.k === 'give' ? v.actors.find(o => o.id === q.by) : null; if (b) x = b.px != null ? b.px : b.x; y = top - D.UP * k; s = 0.5 + 0.6 * k; }
      else if (q.k === 'give') { const b = v.actors.find(o => o.id === q.by), x0 = b ? (b.px != null ? b.px : b.x) : hx, y0 = top - D.UP, u = Math.min(1, (q.e - D.POP) / D.GFLY), w = u * u * (3 - 2 * u), cx = (x0 + hx) / 2, cy = Math.min(y0, body) - 18;
        x = (1 - w) * (1 - w) * x0 + 2 * (1 - w) * w * cx + w * w * hx; y = (1 - w) * (1 - w) * y0 + 2 * (1 - w) * w * cy + w * w * body; s = 1.1 - 0.6 * u; }
      else if (q.e < D.POP + D.HOLD) { y = top - D.UP; s = 1.1; }
      else { const u = (q.e - D.POP - D.HOLD) / D.IN; y = top - D.UP + (body - top + D.UP) * u * u; s = 1.1 - 0.6 * u; }
      const im = sdi('assets/icons/' + (q.k === 'mp' ? 'item_mpotion' : q.k === 'kit' ? 'item_kit' : 'pot_01') + '.png');
      if (ready(im)) { const z = D.PX * s; g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(im, Math.round(x - z / 2), Math.round(y - z / 2), z, z); g.restore(); } }
  }
  function nwEnd(v, x) {   // 타4-화-G · H: 원정이 끝난 뒤의 화면 — 전리품 · 쓰러지는 몸 · 상자가 끝나면 시작 · 떠나도 되면 true
    const E = v.end || (v.end = { e: null, ok: xOk(x) !== false, wipe: xWhy(x) === 'wipe' }), G = FX4.G, H = FX4.H;
    if (E.e == null) { const EN = v.enemies.concat(v.dead || []); if (v.lootQ || v.loot || !EN.every(dieReady) || EN.some(m => m.drop || m.ap)) return false; E.e = 0; }
    E.e += GDT / STEP_S; const dn = v.actors.filter(a => a.down);
    const dustAt = E.ok ? G.MSG + H.AT : E.wipe ? 0 : H.AT; E.msg = E.e >= (E.ok ? G.MSG : E.wipe ? H.SMK : 0);   // 이긴 판은 깡충 뒤에 글 · 모두 쓰러진 판은 모두 사라진 뒤에 글
    for (const a of dn) if (!a.van && E.e >= dustAt) { a.van = { e: 0 }; (v.fxs || (v.fxs = [])).push({ k: 'smoke', e: 0, end: H.SMK, x: (a.px != null ? a.px : a.x) + 6, y: SURF - 14 }); }
    E.leave = dn.length ? dustAt + H.SMK : E.ok ? G.RUN : 0;
    return !E.wipe && E.e >= E.leave;
  }
  function numSpread(v, n0) {   // 타2-화-F: 같은 순간에 한 몸에 숫자가 둘 이상 뜨면 나오는 자리를 처음부터 좌우로 벌림(위로 쌓지 않음) — 숫자 하나에 SPREAD × 2(스킬의 큰 숫자 + 6 · 세 자리부터 글자마다 + 8) · 치명타의 말풍선은 제 폭(44px)만큼 자리를 잡아 옆 숫자를 가리지 않음
    const G = new Map(); for (let i = n0; i < v.nums.length; i++) { const n = v.nums[i]; if (n.flat) continue; if (!G.has(n.who)) G.set(n.who, []); G.get(n.who).push(n); }
    for (const L of G.values()) { if (L.length < 2) continue; const W = L.map(n => { const t = String(n.txt), d = t.replace(/^\+/, ''), hw = /^\d+$/.test(d) ? numW(d, n.big ? NUMG.BIG : NUMG.NUM) + (t[0] === '+' ? (n.big ? NUMG.BIG : NUMG.NUM) * 0.8 : 0) + 6 : 0;   // 5-47: 손그림 숫자는 글꼴보다 넓어 그린 너비 + 6과 견줘 넓은 쪽
      return n.crit ? Math.max(44, /^\d+$/.test(t) ? Math.max(NUMG.BW, numW(t, NUMG.CRIT) + NUMG.PAD) : 0) : Math.max(2 * FX2.SPREAD + (n.big ? 6 : 0) + Math.max(0, t.length - 2) * 8, hw); }), tot = W.reduce((t, w) => t + w, 0), ci = L.findIndex(n => n.crit); let x = -tot / 2;
      L.forEach((n, i) => { const o = x + W[i] / 2; x += W[i]; n.ox = o; n.k = 0; n.dir = ci >= 0 ? (i < ci ? -1 : 1) : o < 0 ? -1 : o > 0 ? 1 : n.dir; if (n.crit) n.lift = 6; }); }   // 옆으로 떨어지는 쪽: 말풍선이 있으면 말풍선에서 멀어지는 쪽 · 없으면 가운데에서 바깥쪽
  }
  function fxPlay(v) {   // 타2-화-D · E: 닿는 자리의 그림 · 날아가는 것 · 먼지 — 모험가와 막대 위 · 숫자 아래에 그림
    const F = v.fxs || (v.fxs = []), d = GDT / STEP_S, H = FX.HIT, C = FXCOL, tail = (u) => u < 0.5 ? 1 : Math.max(0, 2 - 2 * u), lerp = (a, b, u) => a + (b - a) * Math.max(0, Math.min(1, u));
    for (const q of F) { q.e += d;
      if (q.k === 'puff') { const u = (q.e - (q.d || 0)) / (q.dur || 0.35); if (u >= 0 && u < 1) fxDraw(u < 1 / 3 ? 'whitePuff03' : u < 2 / 3 ? 'whitePuff08' : 'whitePuff14', null, q.x, q.y - 8 * u, (q.sz || 20) * (q.sz ? lerp(0.8, 1.15, u) : 1), 0.9 * (1 - u)); continue; }   // 발밑의 먼지: 석 장을 이어 0.35 · 위로 8px 오르며 흐려짐 (3차: 보스의 큰 먼지는 sz · dur)
      if (q.k === 'smoke') { const u = q.e / q.end; if (u < 1) fxDraw(['whitePuff03', 'whitePuff08', 'whitePuff14', 'whitePuff20'][Math.min(3, Math.floor(u * 4))], null, q.x, q.y - 6 * u, FX3.N.SMK_PX * lerp(0.7, 1.2, u), u < 0.6 ? 1 : (1 - u) / 0.4); continue; }   // 3차 일반: 흰 연기 넉 장 · 0.7배 → 1.2배
      if (q.k === 'flash') { const u = q.e / q.end; if (u < 1) fxDraw('star_07', C.cream, q.x, q.y, FX3.H.FLASH * lerp(0.6, 1.2, u * 2), tail(u)); continue; }   // 3차 한 방: 큰 十 번쩍임
      if (q.k === 'star6') { const u = q.e / q.end; if (u < 1) fxDraw('star_06', null, q.x, q.y, FX3.H.STAR_PX * (u < 0.3 ? lerp(0.4, 1.2, u / 0.3) : lerp(1.2, 0.7, (u - 0.3) / 0.7)), u < 0.6 ? 1 : (1 - u) / 0.4); continue; }   // 3차 한 방: 하늘의 점에서 별이 반짝
      const T = q.to, B = q.by, r = q.e - H; if (!T) continue;
      const tx = q.mon ? (T.bx != null ? T.bx : T.cx) : (T.px != null ? T.px : T.x), th = q.mon ? (T.h || 46) : SDH, ty = q.mon ? (T.by != null ? T.by : SURF - th / 2) : SURF - 42, top = q.mon ? (T.fy != null ? T.fy : SURF) - th : SURF - SDH;
      if (tx == null || isNaN(tx)) continue;
      const sz = b => q.mon ? Math.max(Math.min(b, 24), Math.min(Math.max(b, 60), b * th / 46)) : b;   // 크기: 들개(키 46px)에 맞춘 값을 맞은 쪽의 키에 비례하게(24 ~ 60px 안에서)
      const sx = B && B.px != null ? B.px : B ? B.x : tx - 100;
      if (q.k === 'warrior' || !({ rogue: 1, archer: 1, mage: 1, cleric: 1, heal: 1, bite: 1 })[q.k]) { const u = (r + 0.03) / 0.24; if (u >= 0 && u < 1) fxDraw('slash_04', C.cream, tx - 7 + 14 * u, ty, sz(58), tail(u), (SLASH_ANG[B && B.k] != null ? SLASH_ANG[B.k] : -8) * Math.PI / 180); }   // 베기: 닿기 0.03 전에 나타나 왼쪽에서 오른쪽으로 14px 스치며 0.24
      else if (q.k === 'rogue') { const u = (r + 0.04) / 0.24; if (u >= 0 && u < 1) fxDraw('scratch_01', C.cream, tx, ty, sz(38), tail(u)); }   // 찌르기: 닿기 0.04 전부터 0.24 동안 제자리
      else if (q.k === 'bite') { const u = r / 0.22; if (u >= 0 && u < 1) fxDraw('star_07', C.cream, tx, ty, 26 * lerp(0.6, 1.2, u * 2), tail(u)); }   // 몬스터의 물기 · 치기: 톡 커지며 0.22
      else if (q.k === 'archer') { const t0 = HIT_AT.archer, x0 = sx + 24, y0 = SURF - 46;   // 화살: 시위를 놓는 칸(0.18)에 활에서 나가 곧게 0.30에 닿음
        if (q.e >= t0 && r < 0) { const u = (q.e - t0) / (H - t0), ang = Math.atan2(ty - y0, tx - x0), ax = lerp(x0, tx, u), ay = lerp(y0, ty, u); fxDraw('arrow_streak', null, ax - Math.cos(ang) * 24, ay - Math.sin(ang) * 24, 49, 1, ang, true); }
        if (r >= 0) { const u = r / 0.20; if (u < 1) fxDraw('star_07', C.cream, tx, ty, sz(20) * lerp(0.6, 1.2, u * 2), tail(u)); if (r < 0.50) fxDraw('arrow_stuck', null, tx - 11, ty - 4, 28, r < 0.35 ? 1 : 1 - (r - 0.35) / 0.15, 0, true); } }   // 박힌 화살: 0.35 동안 남았다가 0.15에 걸쳐 흐려짐(밀려나는 몸을 따라감)
      else if (q.k === 'mage') { const t0 = HIT_AT.mage, x0 = sx + 34, y0 = SURF - 34;   // 파이어볼: 지팡이를 내리치는 칸(0.20)에 나가 낮게 살짝 휘어(가운데가 14px 높음) 0.30에 닿음
        if (q.e >= t0 && r < 0) { const u = (q.e - t0) / (H - t0), fx = lerp(x0, tx, u), fy = lerp(y0, ty, u) - 56 * u * (1 - u), ang = Math.atan2((ty - y0) - 56 * (1 - 2 * u), tx - x0) - Math.PI / 2; fxDraw('muzzle_02', C.fire, fx, fy, 30, 1, ang); fxDraw('muzzle_02', C.core, fx, fy, 18, 1, ang); }   // 둥근 쪽이 앞 · 안쪽에 60% 크기의 노란 심
        if (r >= 0) { const u = r / 0.30; if (u < 1) fxDraw(u < 1 / 3 ? 'explosion00' : u < 2 / 3 ? 'explosion02' : 'explosion04', null, tx, ty, sz(lerp(26, 36, u)), tail(u)); } }   // 작은 불 터짐: 석 장을 이어 0.30 · 26 → 36px
      else if (q.k === 'cleric' || q.k === 'heal') { const col = q.k === 'heal' ? C.heal : C.gold;   // 성직자: 닿기 0.08 전부터 머리 위에 줄기가 서서 0.12 뒤까지 · 몸 가운데에 빛(0.30 · 0.6배 → 1.1배) — 회복은 같은 것을 초록으로
        if (r >= -0.08 && r < 0.12) fxDraw('trace_06', col, tx, top - 12, 70, Math.min(1, (r + 0.08) / 0.04, (0.12 - r) / 0.06));
        if (r >= 0) { const u = r / 0.30; if (u < 1) fxDraw('magic_05', col, tx, ty, sz(40) * lerp(0.6, 1.1, u * 2), tail(u)); } }
      if (q.c && r >= 0) { const u = r / 0.30; if (u < 1) fxDraw('star_08', C.crit, tx, ty, sz(52) * lerp(0.6, 1.2, u * 2), tail(u)); }   // 치명타: 위의 그림에 더해 노란 X — 멈칫이 시작되는 그 장에 떠 있음
    }
    v.fxs = F.filter(q => q.e < (q.end != null ? q.end : q.k === 'puff' ? (q.dur || 0.35) + (q.d || 0) : H + 0.55));
  }
  // 2026-12-03 화-38 (5-34 · 2부 가 단계 · 결정 41-16 · 41-25): 「1초 묶음」 단추를 켜면 옛 원정(리퀘스트 · 옛 게시판 · 던전의 방)의 싸움을 한 라운드 = 한 걸음(70 ÷ 30박자 · 1배속 1초 · 배속을 따름)으로 보임 — 규칙은 그대로
  function h1Plan(v, e, seg) {
    const x = e.x, s = getS(), W = root.GuildGame && root.GuildGame.BPW ? root.GuildGame.BPW(s) : 70, R = Math.max(1, ...v.ev.map(z => z.r || 1));
    const k = x.uid != null ? 'u' + x.uid : 'q' + x.q.id, r0 = seen0.has(k) && seen0.get(k) < 0.98 ? seen0.get(k) : 0;
    const dur = (x.backT != null ? x.backT - x.startT : e.weeks * W) * (1 - r0) * (seg ? seg[1] - seg[0] : 1), stepP = (W / 30) / Math.max(1, dur);
    let pf = MEET_END; if (R * stepP > 0.85 - pf) pf = Math.max(0.06, 0.85 - R * stepP);   // 가-C ①: 만남 앞의 걷기를 줄여 싸움 구간을 늘림 (결과 구간은 그대로)
    const av = 0.85 - pf, C = av / stepP, n1 = 2 * C - R;   // 가-C ②: 그래도 넘치면 넘친 몫을 한 걸음에 두 라운드씩 · 더 넘치면 구간에 고르게
    const map = u => R <= C ? u * stepP : n1 >= 0 ? (u <= n1 ? u : n1 + (u - n1) / 2) * stepP : u * av / R;
    const pe = pf + map(R), meet = Math.min(0.3, pf - 0.04);
    return { R, pf, pe, over: R > C,
      phase: p => p < meet ? 'move' : p < pf ? 'meet' : p < pe ? 'fight' : 'result',   // 라운드를 다 보이면 결과로 (결과가 그림보다 먼저 나오지 않음)
      fp: p => { if (p >= pe) return 1.01; const d = p - pf; let u; if (R <= C) u = d / stepP; else if (n1 >= 0) u = d / stepP <= n1 ? d / stepP : n1 + 2 * (d / stepP - n1); else u = d * R / av; return Math.max(0, Math.min(1, u / R)); } };
  }
  function drawScene(dt) {
    if (view && view.train != null) { drawTrain(dt); return; }   /* 113절 나-3 */
    const v = view, e = entries().find(o => o.id === v.id); if (!e) { close(); return; }
    // 2026-11-23 3차 16: 던전은 방마다 구간을 나눠(질문 지점 DG_AT 사이) 그 방 싸움을 구간 안에서 끝까지 보여 줌 → 「방 클리어!」 뒤에 선택지
    { const w = e.x.endWait; v.endF = w ? (getS().tick - 1 + ((root.Director && root.Director.bf) || 0) - w.t0) / Math.max(1, w.t - w.t0) : null; }   /* 105절 답 3: 끝 장면의 몫(0 → 1 · 로비와 같은 시계) — 0.6부터는 마지막 칸의 장면이 남아 있어도 끝의 글(63절의 자리) */
    const x = e.x, seg = dgSeg(x); let p = seg ? Math.max(0, Math.min(1, (e.p - seg[0]) / (seg[1] - seg[0]))) : e.p;
    const h1 = HIT1S && v.combat && !v.nw ? (v.h1 = v.h1 || h1Plan(v, e, seg)) : null;   // 화-38: 켜면 옛 길의 싸움을 한 라운드 = 한 걸음으로
    if (v.replay) { const RP = h1 ? Math.max(DG_REPLAY, h1.R * 0.7 / (0.85 - MEET_END)) : DG_REPLAY; v.replay.t += realDt; p = Math.min(1, 0.3 + 0.7 * v.replay.t / RP); if (v.replay.t > RP + 0.8) v.replay.done = true; }   // 화-38 가-D: 다시 보기도 라운드마다 실제 1초   // 미니 뷰를 늦게 열었으면 그 방 싸움을 처음부터 다시 보여 준 뒤 질문
    GDT = realDt * speed; STEP_S = GH_WEEK_S / ((Gm.SPW && Gm.SPW(getS())) || 30);   // 타격 연출 1차: 연출의 시계는 게임 초(빠르기를 따름 · 멈추면 멈춤) · 한 걸음 = 1초
    if (v.nw) { nwSync(v, e); p = e.done && !nwHold(v) && nwEnd(v, x) ? 0.9 : 0.6; v.endHold = !!(v.end && (v.end.e == null || v.end.e < (v.end.leave || 0) + 1.2)); }   // 4차 G · H: 끝난 뒤의 장면을 다 본 뒤에 떠남(그동안 미니뷰를 닫지 않음)
    { const d0 = GDT / STEP_S; let k = 1;   // 타2-화-C: 멈칫 — 닿는 순간 그림만 STOP 동안 멈추고, 멈춘 몫은 남은 걸음 동안 조금 빨리(15%) 틀어 따라잡음. 규칙의 시계 · 걸음의 길이는 그대로
      if (v.stopCd > 0) v.stopCd -= d0;
      if (v.stop && d0 > 0) { const S = v.stop; if (S.t > 0) { const u = Math.min(d0, S.t); S.t -= u; k = (d0 - u) / d0; } else { const ex = Math.min(S.debt, d0 * 0.15); S.debt -= ex; k = (d0 + ex) / d0; if (S.debt <= 1e-6) v.stop = null; } }
      if (k !== 1) { dt *= k; GDT *= k; } }   // 10-2 · 타-화-B: 끝 칸의 마지막 걸음은 그 장면(닿음 · 쓰러짐)을 낸 뒤에 돌아감   // 2026-11-27 6-나 ④-A: 새 의뢰는 지금 칸을 그대로 보여 줌 (「이동」 장면 없음)
    if (v.dgLp0 == null && seg) v.dgLp0 = p;
    const ok = v.nw ? xOk(x) !== false : x.dgP && !x.dgP.done ? true : x.ok != null ? x.ok : (x.fight ? x.fight.win : true), ph = h1 && !v.replay ? h1.phase(p) : phaseOf(p, !!x.fight);
    if (ph !== v.phase && v.phaseT >= 0.5 / Math.max(speed, 1) || v.phase === null) {
      const was = v.phase; v.phase = ph; v.phaseT = 0;
      if (!v.nw && was && ph === 'meet' && v.combat) v.enemies.forEach((m, k) => { if (!m.work) { m.ap = { e: -FX4.A.GAP * (k + 1) }; m.apk = k; } });   // 4차 A(옛 길): 만나는 때에 앞의 놈부터 차례로 튀어 오름
      if (was && v.combat && !v.fresh) { const up = upOf(v), a = up[Math.floor(Math.random() * up.length)];   // ③ 교전 시작 · 결과 한마디
        if (ph === 'fight') vTalk(v, 'battle_start', a, other(v, a));
        else if (ph === 'result') vTalk(v, ok ? 'battle_win' : 'battle_lose', a, other(v, a)); }
    }
    v.phaseT += dt; v.t += dt; const P = v.phase, en = x.fight ? groupName(x.fight.enemies) : '';
    // 전투 기록 재생: 교전 구간 진행도까지의 기록을 반영
    let fp = -1;
    if (v.combat) {
      fp = P === 'move' || P === 'meet' ? -1 : P === 'result' ? 1.01 : Math.max(0, Math.min(1, (p - MEET_END) / (0.85 - MEET_END)));
      if (h1 && !v.replay && P === 'fight') fp = h1.fp(p);   // 화-38: 걸음으로 펼친 진행도
      while (v.applied < v.ev.length && v.ev[v.applied].at <= fp) { const z = v.ev[v.applied]; if (!v.fresh && P === 'fight') fxLater(v, z); else { fxFlush(v); apply(v, z, false); } v.applied++; }   // 타-화-B: 동작을 먼저 시작하고 0.30걸음 뒤에 닿음(미니뷰를 도중에 열었으면 효과 없이 상태만)
    }
    if (v.dq && v.dq.length) { if (P !== 'fight') fxFlush(v); else { for (const q of v.dq) q.t -= GDT; const n0 = v.nums.length; while (v.dq.length && v.dq[0].t <= 0) apply(v, v.dq.shift().z, true, true); numSpread(v, n0); } }
    v.fresh = false;
    g.clearRect(0, 0, EVW, EVH);
    if (!v.nw && !v.cam0set) { v.cam0set = true; const k = BG[BGQ[x.q.type]] ? BGQ[x.q.type] : 'forest'; if (!(PAS[k] && PAS[k].from)) v.cam = hashS(String(x.q.id)) % 14400; }   // 5-54 가 (42-83): 2부 원정도 열 때의 처음 자리를 원정마다 다르게 [임시] 범위 14,400 · 「마을에서 출발」이 있는 길은 0 그대로
    if (v.nw) nwCam(v, x); else v.cam += (P === 'move' ? 1 : 0) * 48 * dt;   // 5-52 걷-화-B: 새 의뢰서의 카메라는 원정의 상태(지나온 걷는 걸음)에서
    if (v.bApp) { const B = v.bApp; B.e += GDT / STEP_S; if (B.e >= FX4.C.STEPS && !(B.c > v.cam + 0.5)) v.bApp = null; }   // 4차 C: 보스는 두 걸음 동안 땅과 함께 들어옴(5-52: 흐름은 걷는 걸음의 카메라가 맡음 — 겹쳐 두 배로 흐르지 않게)
    if (!v.nw && v.combat && P === 'result') { const O = v.oe || (v.oe = { e: 0 }), H = FX4.H, dn = v.actors.filter(a => a.down); O.e += GDT / STEP_S;   // 4차 H(옛 길): 글 뒤 AT에 쓰러진 사람이 흰 연기로 사라지고 남은 사람이 떠남
      for (const a of dn) if (!a.van && O.e >= H.AT) { a.van = { e: 0 }; (v.fxs || (v.fxs = [])).push({ k: 'smoke', e: 0, end: H.SMK, x: (a.px != null ? a.px : a.x) + 6, y: SURF - 14 }); }
      v.stay = dn.length > 0 && O.e < H.AT + H.SMK; } else v.stay = false;
    let bg; if (v.nw) { const pk = nwPlace(x, v.placeI); if (v.bgK !== pk) { v.bgK = pk; v.bgO = placeBG(pk, nwSeed(x.q) + ':' + pk); } bg = v.bgO; } else bg = BG[BGQ[x.q.type]] || BG.forest;   // 화-39
    const PS = PAS[v.nw ? v.bgK : BG[BGQ[x.q.type]] ? BGQ[x.q.type] : 'forest'] || null;   // 5-41 ~ 5-46: 숲 · 오솔길 · 유적 · 마을 변두리 · 물가 · 동굴은 파스텔 겹(옛 길은 숲만)
    { const c0 = v.nw && x.q.nodes ? x.q.nodes[v.placeI != null ? v.placeI : x.i] : null; v.dim = !!(PS && c0 && BOSS_PLACE[c0.mon] === 'ruins'); }   // 5-43 · 42-66: 유적이 된 보스 칸은 어둡고 보랏빛
    if (PS) pasBack(v, PS);
    else for (const [k, x0] of bg.props) {
      const im = IM[k]; if (!im || !im.complete || !im.naturalWidth) continue; const xx = ((x0 - v.cam * 0.4) % 560 + 560) % 560 - 60;
      g.globalAlpha = .45; g.drawImage(im, xx, SURF + 2 - im.height * 0.8, im.width * 0.8, im.height * 0.8); g.globalAlpha = 1;
    }
    const c0 = Math.floor(v.cam / 32);
    const floor = PS ? (xa, xb) => pasGround(v, PS, xa, xb) : (xa, xb) => { for (let i = c0; i <= c0 + 16; i++) { const xx = i * 32 - Math.round(v.cam); if (xx + 32 <= xa || xx >= xb) continue; const h = (i * 7919) % 97, a = IM[bg.low[h % bg.low.length]];
      let b = IM[bg.top[h % bg.top.length]]; if (bg.from) { if (i < 6) b = IM[BG[bg.from].top[h % 3]]; else if (i === 6) b = IM.town_to_grass; }   // 호위: 마을에서 출발해 풀밭 길로
      if (a.naturalWidth) g.drawImage(a, xx, SURF + 4 + 24); if (b.naturalWidth) g.drawImage(b, xx, SURF + 4 - 12 - 8); } };   // 3차 · B-13: 채움을 8px 올려(SURF+36 → +28) 위 타일(SURF−16 · 44px)과의 틈을 메움
    floor(-1e9, 1e9);   // 3차: 바닥 뒤로 넘어가는 보스 위에 이 타일을 한 번 더 그림
    // 배우
    const upA = v.actors.filter(o => !o.down);   // 2026-11-16: 앞열이 쓰러지면 뒤 사람이 한 칸씩 앞으로 (살아 있는 순서대로 자리)
    v.actors.forEach(a => {
      const home = LEAD_X - a.i * GAP, rk = upA.indexOf(a), slot = LEAD_X - (rk < 0 ? a.i : rk) * GAP; a.t += dt; a.dx = 0; a.hy = 0;
      if (v.end && v.end.ok && v.end.e != null && !a.down) { const G = FX4.G, t = v.end.e - G.LAG * Math.max(0, rk); for (const [t0, h] of [[G.H1, G.UP1], [G.H2, G.UP2]]) if (t >= t0 && t < t0 + G.HT) a.hy = h * Math.sin(Math.PI * (t - t0) / G.HT); }   // 4차 G: 일행이 함께 깡충 두 번(한 사람씩 엇갈림)
      if (a.van) { a.van.e += GDT / STEP_S; a.al = Math.max(0, 1 - a.van.e / FX4.H.VAN); }   // 4차 H: 쓰러진 사람은 흰 연기와 함께 사라짐
      if (a.down) { a.dash = null; a.x = a.x || home; if (a.anim !== 'fall') { a.anim = 'fall'; a.t = 0; } }
      else if (P === 'move' || P === 'meet') { a.anim = 'walk'; a.x = home; a.dir = 1; }
      else if (P === 'fight' && v.combat && a.x && Math.abs(slot - a.x) > 1.5) { const d = slot - a.x; a.x += Math.sign(d) * Math.min(Math.abs(d), 70 * dt); a.anim = 'walk'; a.dir = 1; }   // 빈자리로 걸어감
      else if (P === 'fight') { a.x = slot; if (a.atk > 0) a.atk -= dt; a.anim = v.combat || v.end ? (a.atk > 0 ? 'attack' : 'idle') : v.nw && v.outCell ? (v.walking ? 'walk' : 'idle') : 'search';   // 5-52 걷-화-D: 칸 밖(새 의뢰서)은 걷는 걸음에 걷기 · 막 떠남 · 마무리는 서 있음 — 칸 안의 수행은 「살펴봄」 그대로   // 4차: 끝난 뒤(v.end)는 서 있음 · 보스가 들어오는 두 걸음(v.bApp)은 걸음
        if (a.sw && v.combat) { a.sw.e += GDT / STEP_S; const sh = sdSheet(a.k, 'attack'), n = sh && sh.n ? sh.n : 16, fps = sh && sh.fps ? sh.fps : 16, cl = clsOf(a), hf = Math.min(n - 1, HITK[a.k] != null ? HITK[a.k] : HITF[cl] != null ? HITF[cl] : 6);   // 타-화-B: 닿는 칸이 걸음의 0.30에 오게 동작의 빠르기를 맞춤 · 타2-화-A: 원거리는 놓는 칸 · 내리치는 칸이 0.18 ~ 0.22에
          a.anim = 'attack'; a.t = (swPos(a.sw.e, hf, n, HIT_AT[cl]) + 0.01) / fps; if (a.sw.e >= FX.SW_END) { a.sw = null; a.anim = 'idle'; } }
        else if (a.sw) a.sw = null;
        if (a.dash && v.combat) { const D = a.dash, T = D.to; D.e += GDT / STEP_S;   // 타2-화-A: 근접은 때리는 적의 바로 앞까지 달려가(0 → RUN) 머물다(STAY까지) 돌아옴(BACK까지) — 동작은 공격 동작 그대로 · 막대와 자리는 제자리에
          const ord = v.actors.filter(o => o !== a && !o.down && o.dash && o.dash.to === T && o.x > a.x).length;   // 같은 걸음에 근접이 여럿이면 줄의 차례대로 ROW씩 뒤에 멈춤
          const stop = (T.cx != null ? T.cx : T.x + 29) - (T.w || 58) / 2 - FX2.GAPX - FX2.ROW * ord, dist = Math.max(0, stop - a.x), e2 = D.e;
          const f = e2 < FX2.RUN ? 1 - Math.pow(1 - e2 / FX2.RUN, 2) : e2 < FX2.STAY ? 1 : e2 < FX2.BACK ? 0.5 + 0.5 * Math.cos(Math.PI * (e2 - FX2.STAY) / (FX2.BACK - FX2.STAY)) : 0;
          a.dx = dist * f; if (!D.puff && e2 >= FX2.RUN) { D.puff = true; (v.fxs || (v.fxs = [])).push({ k: 'puff', e: 0, x: a.x + a.dx - 6, y: SURF - 5 }); }   // 달려가 멈출 때 발밑의 먼지
          if (e2 >= FX2.BACK) a.dash = null; }
        else if (a.dash) a.dash = null;
        if (!v.combat && !v.end && !(v.nw && v.outCell) && Math.random() < dt * 7) v.sparks.push({ x: slot + 12 + Math.random() * 30, y: SURF - 4 - Math.random() * 6, vy: -24 - Math.random() * 26, life: 0.8 + Math.random() * 0.6, c: Math.random() < 0.45 ? '#ffffff' : '#fff1a8', star: Math.random() < 0.45 }); }   // 2026-11-16: 탐색지 반짝임 강화 (1.5 → 7개/초, 별 모양 섞음)
      else { const walkBack = !v.combat && !ok;   // 결과: 성공 → 오른쪽으로 떠남, 실패 → 왼쪽으로 후퇴(비전투는 걸어서 돌아감)
        if (v.stay) { a.anim = 'idle'; a.x = a.x || home; }   // 4차 H(옛 길): 쓰러진 사람이 먼지로 사라진 뒤에 떠남
        else if (ok) { a.anim = 'run'; a.dir = 1; a.x = (a.x || home) + 150 * dt; } else { a.anim = walkBack ? 'walk' : 'run'; a.dir = -1; a.x = (a.x || home) - (walkBack ? 60 : 150) * dt; } }
      a.flash = Math.max(0, a.flash - dt); a.glow = Math.max(0, a.glow - dt); a.dodge = Math.max(0, a.dodge - dt); rcStep(a, -1);
      a.px = a.x + (a.dx || 0) + (a.down ? 0 : a.rx || 0);   // 그리는 자리 = 제자리 + 달려감 + 움찔(뒤 = 왼쪽)
      a.show += (((P === 'fight' || P === 'result') ? 1 : 0) - a.show) * Math.min(1, dt * 6);   // 2026-11-17: 수행(비전투) 의뢰도 막대를 보임 — 전에는 전투에서만 보여 수행 게이지가 안 나왔음
    });
    // 적: x=316부터 오른쪽 끝(478)까지. 넘치면 겹쳐서 줄이고, 홀수 번째는 4px 뒤(위)에 서서 덜 겹쳐 보이게. 그림이 있으면 그림 크기 그대로(도트 1:1), 없으면 상자(보스 140%)
    // 2026-11-16: 쓰러진 적은 그 자리에 두고, 살아 있는 적만 왼쪽(316)부터 다시 줄 세움 → 앞 적이 쓰러지면 뒤 적이 앞으로 나옴
    if (v.dead) v.dead = v.dead.filter(m => !m.dDone);
    const EN = v.dead && v.dead.length ? v.enemies.concat(v.dead) : v.enemies;   // 3차: 무대의 상대가 바뀌어도 쓰러지는 중인 몸(nwKeep)은 끝까지 그림
    const busy = !!(v.lootQ || v.loot) || EN.some(o => o.dk === 'boss' && !dieReady(o));   // 3차 F: 상자는 소재가 날아간 뒤(보스 종이는 보스가 넘어가고 먼지가 인 뒤)에 떨어짐 [임시]
    const live = EN.map(m => m.hp > 0);
    const ws = EN.map(m => m.sd ? Math.round(m.sd[1] * 1.25 * (m.boss ? 1.25 : 1)) : ready(m.im) ? m.im.naturalWidth : Math.round(40 * m.scale / 100)), lw = ws.filter((w, i) => live[i]), tot = lw.reduce((t, w) => t + w, 0) + 4 * (lw.length - 1), shrink = lw.length > 1 ? Math.min(0, (162 - tot) / (lw.length - 1)) : 0, XS = [];
    ws.reduce((xx, w, i) => live[i] ? (XS[i] = xx, xx + w + 4 + shrink) : (XS[i] = null, xx), 316);
    const drawOrder = EN.map((m, i) => i).sort((a, b) => (b % 2) - (a % 2) || a - b);   // 뒤(홀수) 먼저
    drawOrder.forEach(i => { const m = EN[i], od = m.old ? m.par : (m.par = i % 2);   // od: 홀수 번째(4px 뒤) — 무대를 옮긴 몸은 쓰러질 때의 자리 그대로
      if (P === 'move') m.x = 540 + i * 56; else if (XS[i] != null) m.x += (XS[i] - m.x) * Math.min(1, dt * 2.5);
      if ((m.ap || m.preB) && XS[i] != null) m.x = XS[i];   // 4차: 튀어 오르는 놈 · 들어오는 보스는 제자리에서(밀려 오지 않음)
      m.flash = Math.max(0, m.flash - dt); m.crit = 0; rcStep(m, 1); m.shown += (Math.max(0, m.hp - (m.pre || 0)) / m.maxHp - m.shown) * Math.min(1, dt * 8);   // 화-37: m.pre = 일 칸 막대가 걸음 사이에 미리 줄 몫 (nwSync)
      m.mt += dt; if (m.dk) dieStep(v, m); else if (m.hp <= 0 && m.sd && m.act !== 'fall') { m.act = 'fall'; m.mt = 0; m.sw = null; } if (m.act === 'attack' && m.mt > 1 && !m.sw) { m.act = 'idle'; m.mt = 0; }
      if (m.sw && m.act === 'attack' && m.sd) { m.sw.e += GDT / STEP_S; const as = monSheet(m.sd[0], 'attack'), n = as.n || 16, fps = as.fps || 16; m.mt = (swPos(m.sw.e, MONHF[m.sd[0]] != null ? Math.min(n - 1, MONHF[m.sd[0]]) : Math.round((n - 1) * MON_HITF), n) + 0.01) / fps; if (m.sw.e >= FX.SW_END) { m.sw = null; m.act = 'idle'; m.mt = 0; } }   // 타-화-B: 몬스터의 공격 동작도 닿는 자리가 걸음의 0.30에
      else if (m.sw && m.act !== 'attack') m.sw = null;
      if (m.drop) { const c = m.drop, D = FX3.C; if (!busy) c.e += GDT / STEP_S; m.T = null;   // 타3-화-D: 상자는 하늘에서 떨어져(갈수록 빨라짐) 살짝 눌렸다가 한 번 튐 · 양옆에 먼지
        if (c.e <= 0) return; const f = c.e - D.DROP;
        if (f < 0) { const u = c.e / D.DROP; m.T = { dx: 0, dy: -(SURF + 20) * (1 - u * u), s: 1, piv: 'b' }; }
        else { if (!c.p) { c.p = 1; (v.fxs || (v.fxs = [])).push({ k: 'puff', e: 0, x: m.bx - (m.w || 40) / 2 - 2, y: SURF - 4 }, { k: 'puff', e: 0, x: m.bx + (m.w || 40) / 2 + 2, y: SURF - 4 }); }
          if (f < D.SQ) { const k = Math.sin(Math.PI * f / D.SQ); m.T = { dx: 0, dy: 0, sx: 1 + 0.14 * k, sy: 1 - 0.16 * k, piv: 'b' }; }
          else if (f < D.SQ + D.BOUNCE) { const k = (f - D.SQ) / D.BOUNCE; m.T = { dx: 0, dy: -D.UP * 4 * k * (1 - k), s: 1, piv: 'b' }; }
          else m.drop = null; } }
      if (m.ap) { if (m.ap.e == null || !apStep(v, m)) return; }   // 4차 A · B: 아직 나오지 않은 놈은 그리지 않음
      else if (m.preB && m.boss) m.T = v.bApp && v.bApp.c != null && v.bApp.c > v.cam ? { dx: v.bApp.c - v.cam, dy: 0, s: 1 } : null;   // 5-52: 남은 흐름 = 걸음 끝의 카메라 − 지금 카메라   // 4차 C: 보스는 서 있는 채 땅과 함께 들어옴
      if (!m.dk && m.hp <= 0 && !m.keep && !(m.sd && m.mt < 0.7 && ready(monSheet(m.sd[0], 'fall').im))) m.alpha = Math.max(0, m.alpha - dt * 2.5); if (m.alpha <= 0) return;   // 2026-11-23 버그 12: 체력 0 뒤 사라질 때까지 약 2.4초 → 약 1.1초 (쓰러짐 0.67초 + 흐려짐 0.4초). 쓰러짐 그림이 아직 없으면 서 있는 채로 두지 않고 바로 흐려짐
      const pic = ready(m.im), w = ws[i], rxm = Math.round(m.rx || 0), h = m.sd ? Math.round(m.sd[1] * (m.boss ? 1.25 : 1)) : pic ? m.im.naturalHeight : Math.round(54 * m.scale / 100), xx = Math.round(m.x + (m.preB && !m.boss ? v.flowE || 0 : 0)), y = (pic || m.sd ? SURF + 3 : SURF) - h - od * 4;   // 5-52 걷-화-E: 다음 칸의 무리는 땅과 함께 흘러옴(걸음 끝에 제자리)
      if (PS && !m.T && !m.preB && !(m.drop && m.drop.e < FX3.C.DROP)) { g.globalAlpha = m.alpha; pasShadow(Math.round(xx + w / 2) + rxm, Math.max(20, w * 0.8), 1); }   // 5-41: 발밑 그림자(튀어 오르는 · 날아가는 · 떨어지는 몸에는 없음)
      else if (PS && m.ap && m.T && m.T.dy < 0) { g.globalAlpha = 1; pasShadow(Math.round(xx + w / 2) + rxm, Math.max(20, w * 0.8), Math.max(0, 1 + m.T.dy / FX4.A.TOP) * 0.8); }   // 42-53: 튀어 오른 몸의 그림자는 작아지고 옅어짐
      g.globalAlpha = m.alpha; const pvx = Math.round(xx + w / 2) + rxm, pvy = m.T && m.T.piv === 'b' ? y + h : SURF + 1 - od * 4 - h / 2;   // 3차: 옮김의 중심(몸 가운데 · 상자는 바닥)
      let ms = m.sd ? monSheet(m.sd[0], m.act) : null; if (ms && !ready(ms.im) && m.act !== 'idle') { const alt = monSheet(m.sd[0], 'idle'); if (ready(alt.im)) ms = alt; }   // 읽는 중이면 서 있기 시트로
      if (ms && ready(ms.im)) {   // 몬스터 SD: 발 기준으로 그림, 맞으면 붉게 · 치명타는 밝게
        const sc = m.sd[1] * (m.boss ? 1.25 : 1) / ms.st, fw = Math.ceil(ms.fw * sc), fh = Math.ceil(ms.fh * sc), f = m.act === 'fall' ? Math.min(ms.n - 1, Math.floor(m.dk ? m.fu * ms.n : m.mt * ms.fps)) : Math.floor(m.mt * ms.fps) % ms.n;
        tmp.width = fw; tmp.height = fh; tg.clearRect(0, 0, fw, fh); tg.imageSmoothingQuality = 'high'; tg.drawImage(ms.im, (f % ms.cols) * ms.fw, Math.floor(f / ms.cols) * ms.fh, ms.fw, ms.fh, 0, 0, fw, fh);
        const fa = Math.max(m.flash > 0 ? Math.min(1, m.flash * 4) : 0, m.rcA || 0), c = fa > 0 ? 'rgba(255,40,30,' + (0.65 * fa) + ')' : null;   // 타2-화-B: 치명타의 옅은 노랑을 거둠 — 붉은색 하나
        if (c) { tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = c; tg.fillRect(0, 0, fw, fh); tg.globalCompositeOperation = 'source-over'; }
        if (m.dark > 0) { tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = 'rgba(18,12,28,' + m.dark + ')'; tg.fillRect(0, 0, fw, fh); tg.globalCompositeOperation = 'source-over'; }   // 3차 보스: 돌면서 조금 어두워짐
        const fx = Math.round(xx + w / 2) + rxm, fy = Math.round(SURF + 1 - od * 4 - ms.ay * sc);
        putT(m, () => { if (m.sd[2]) { g.save(); g.translate(fx, 0); g.scale(-1, 1); g.drawImage(tmp, -Math.round(ms.ax * sc), fy); g.restore(); }   // 발 기준 좌우 뒤집기
          else g.drawImage(tmp, fx - Math.round(ms.ax * sc), fy); }, pvx, pvy);
      } else if (pic && !m.sd) {   // 그림(예전 도트, ?px=1일 때만): 맞으면 붉게, 치명타는 밝게 (모험가와 같은 방식)
        tmp.width = w; tmp.height = h; tg.clearRect(0, 0, w, h); tg.drawImage(m.im, 0, 0);
        const fa = Math.max(m.flash > 0 ? Math.min(1, m.flash * 4) : 0, m.rcA || 0), c = fa > 0 ? 'rgba(255,40,30,' + (0.65 * fa) + ')' : null;   // 타2-화-B: 치명타의 옅은 노랑을 거둠 — 붉은색 하나
        if (c) { tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = c; tg.fillRect(0, 0, w, h); tg.globalCompositeOperation = 'source-over'; }
        putT(m, () => g.drawImage(tmp, xx + rxm, y), pvx, pvy);
      } else { g.fillStyle = m.flash > 0 || m.rcA > 0 ? '#ff3b30' : m.boss ? '#7a2f3b' : '#5a3b6b'; g.fillRect(xx + rxm, y, w, h); g.strokeStyle = '#1b0f1f'; g.lineWidth = 2; g.strokeRect(xx + rxm + 1, y + 1, w - 2, h - 2); }
      if (m.sink && m.T) floor(pvx + m.T.dx - w, pvx + m.T.dx + w);   // 3차 보스: 바닥 앞쪽의 풀과 흙을 몸 위에 한 번 더 — 몸이 바닥 뒤로 넘어감
      m.cx = xx + w / 2; m.top = y - 22; m.w = w; m.h = h; m.fy = SURF + 1 - od * 4; m.bx = m.cx + rxm; m.by = m.fy - h / 2;   // 타2: 몸의 폭 · 키 · 발밑 · 몸 가운데(밀려나는 몸을 따라감)
      const tag = !m.old && !m.ap && !m.preB && !(m.dk && m.dk !== 'norm' && m.de > 0.02) && !(m.drop && m.drop.e < FX3.C.DROP);   // 3차: 날아가는 몸 · 넘어가는 보스 · 떨어지는 상자는 막대와 이름을 떼고 그림(상자의 막대는 내려앉은 뒤에)
      if (P !== 'move' && tag) { const big = v.nw && !m.work, bw = big && lw.length === 1 ? Math.max(w, 64) : w, bh = big ? 6 : 4;   // 화-37 [임시]: 새 의뢰서의 몬스터 막대는 두께 4 → 6 · 한 마리와 마주 볼 때는 폭을 64까지 — 「한 대 뒤에 아슬아슬하게 남는다」가 보이게
        if (m.work) bar(Math.round(xx + w / 2 - bw / 2), y - 5 - bh, bw, bh, m.shown, enCol);
        else barC(m, 'hp', Math.round(xx + w / 2 - bw / 2), y - 5 - bh, bw, bh, Math.max(0, m.hp) / m.maxHp, enCol, '#ff9a8c'); }   // 타-화-C: 몬스터의 막대는 이미 붉어서 조각은 밝은 붉은색 [임시]
      if (tag && EN.findIndex(o => o.n === m.n && !o.old) === i) { g.fillStyle = '#fff'; g.font = 'bold 11px "MaruBuri",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#120a06'; g.strokeText(m.n, xx + w / 2, y - 14); g.fillText(m.n, xx + w / 2, y - 14); }
      g.globalAlpha = 1;
    });
    // 모험가 막대: 위 노랑 = 다음 행동까지 게이지 / 가운데 빨강 = 체력 / 아래 파랑 = 마력. 길이는 몬스터 막대와 같게
    const BW = GAP - 6;   // P-6 (12-07): 막대의 폭은 어느 칸에서도 같게 — 전에는 마주 선 상대의 폭을 따라(상대 없음 28 · 일 · 함정 40 · 몬스터 48) 칸마다 커졌다 작아졌음 · 48 = 여럿일 때의 윗한(사람 사이 GAP − 6) [임시]
    v.actors.slice().reverse().forEach(a => { if (a.al != null && a.al <= 0) return; if (a.al != null) g.globalAlpha = a.al;
      if (PS) pasShadow(Math.round(a.px != null ? a.px : a.x), a.down ? 46 : 34, Math.max(0, 1 - (a.hy || 0) / 24));   // 5-41: 발밑 그림자 · 깡충 뛸 때 작아지고 옅어짐(42-53)
      drawActor(a, a.px != null ? a.px : a.x); g.globalAlpha = 1;
      if (!x.nw && !v.combat && P === 'fight' && !a.down && WORK_ICON[x.q.type]) { const bob = Math.sin(v.t * 3 + a.i) * 2, ix = Math.round(a.x), iy = SURF - 128 + bob;   // 머리 위 의뢰 종류 아이콘 — 옛 종이의 원정만 (2026-11-30 넘김 글 30절 지시 2: 새 원정은 그리지 않음)
        g.fillStyle = 'rgba(255,250,240,.92)'; g.strokeStyle = '#7a5032'; g.lineWidth = 1.5; g.beginPath(); g.arc(ix, iy, 10, 0, Math.PI * 2); g.fill(); g.stroke();
        g.font = '13px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(WORK_ICON[x.q.type], ix, iy + 1); }
      if (a.show > 0.02 && !a.down) {   // 2026-11-16: 쓰러진 모험가의 막대는 숨김 (자리를 채운 동료 막대와 겹침)
        const bx = Math.round(a.x) - Math.round(BW / 2); g.globalAlpha = a.show;
        let gv = 0;
        if (v.combat && !a.down && P === 'fight') { const T = a.acts; let k = 0; while (k < T.length && T[k] <= fp) k++; const nx = T[k], pv = k ? T[k - 1] : 0; const nx2 = nx == null ? 1 : nx; gv = Math.max(0, Math.min(1, (fp - pv) / Math.max(1e-6, nx2 - pv))); }   // 2026-11-16: 마지막 행동 뒤에도 비워 두지 않고 전투 끝까지 차오름
        if (!v.combat) gv = P === 'result' ? 1 : P === 'fight' ? Math.max(0, Math.min(1, (p - 0.5) / 0.35)) : 0;
        if (v.nw) gv = a.gv || 0;   // 수행 의뢰: 수행 구간 진행도만큼 차오름
        { const Bf = root.GuildGame && GuildGame.mealBuffOf ? GuildGame.mealBuffOf(getS(), a.adv) : null;   // 2026-11-19 요리 버프: 막대 위 왼쪽 끝 작은 동그란 요리 그림 (이번 의뢰 동안)
          if (Bf && Bf.icon) { const im = buffImg(Bf.icon); if (im.complete && im.naturalWidth) { const r = 8, cx = bx + r, cy = SURF - 112 - r - 2; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#fff3cf'; g.fill(); g.lineWidth = 1.2; g.strokeStyle = '#d9a64a'; g.stroke(); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, cx - r + 1, cy - r + 1, r * 2 - 2, r * 2 - 2); g.restore(); } } }
        bar(bx, SURF - 112, BW, 4, gv, () => '#ffd23a');
        { const hr = a.hp / a.maxHp; if (hr <= FX4.E.LOW && Math.floor(clock * FX4.E.BLINK) % 2) g.globalAlpha = a.show * 0.35;   // 4차 E (42-39): 30% 아래는 1초에 두 번 깜빡임
          barC(a, 'hp', bx, SURF - 106, BW, 4, hr, hpCol, '#e8443a'); g.globalAlpha = a.show; }   // 2026-12-03 사용자: 모험가의 체력은 녹색 · 4차 E: 50% 아래 노랑 · 30% 아래 붉음 · 타-화-C: 잃은 몫은 붉은 조각
        if (a.maxMp > 0) barC(a, 'mp', bx, SURF - 100, BW, 4, a.mp / a.maxMp, () => '#3a8ee8', '#9aa0a8');   // 마나의 조각은 회색
        g.globalAlpha = 1; } });
    fxPlay(v); if (v.nw) lootPlay(v); potPlay(v);
    drawSay(v, dt);
    { const SKT = 1.0; v.sks = (v.sks || []).filter(o => (o.t += dt) < SKT);   // 스킬 아이콘: 0.15초에 1.15배로 톡 → 0.25초에 1배, 끝 0.25초에 흐려짐
      for (const o of v.sks) { const a = o.who; if (a.x == null || a.down) continue; let im = skImg(o.f); if (o.f2 && (im.dead || (im.complete && !im.naturalWidth))) im = skImg(o.f2); if (!im.complete || !im.naturalWidth) continue;   /* 115절: sk_<id>.png가 없으면 빌린 그림 */
        const p = o.t < 0.15 ? 0.6 + (o.t / 0.15) * 0.55 : o.t < 0.25 ? 1.15 - (o.t - 0.15) / 0.1 * 0.15 : 1, r = 11 * p, cx = Math.round(a.x), cy = SURF - 124 - Math.min(o.t, 0.25) * 8;
        g.save(); g.globalAlpha = Math.max(0, Math.min(1, (SKT - o.t) * 4)); g.beginPath(); g.arc(cx, cy, r + 2, 0, Math.PI * 2); g.fillStyle = o.col; g.fill(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#fff8e6'; g.fill(); g.clip(); g.imageSmoothingEnabled = true; g.drawImage(im, cx - r, cy - r, r * 2, r * 2); g.restore(); } }
    // 피해·회복 숫자: 대상 머리 위로 떠올랐다가 사라짐 (치명타는 크고 금색, 아군이 맞으면 붉게, 회복은 초록)
    // 2026-12-03 타-화-D · E (결정 42-9 · 42-12): 숫자는 0.6배에서 톡 커지며 나와 위로 튀고 옆으로 떨어지며 흐려짐(0.9걸음) · 치명타는 말풍선 안의 큰 숫자가 제자리에서(0.7걸음) · 글(「도망!」)은 예전처럼 곧게 위로
    const NL = FX.NUM * STEP_S, CL = FX.CRIT * STEP_S;
    v.nums = v.nums.filter(n => (n.t += GDT) < (n.flat ? NUM_T : n.crit ? CL : NL));
    const crits = [];
    for (const n of v.nums) { const tx0 = n.e ? n.who.cx : n.who.x + 24, ty0 = (n.e ? n.who.top - 14 : SURF - 58) - (n.k || 0) * 13; if (tx0 == null || ty0 == null || isNaN(tx0) || isNaN(ty0)) continue;
      if (n.flat) { g.globalAlpha = Math.max(0, Math.min(1, (NUM_T - n.t) * 2.5)); g.font = 'bold 14px "MaruBuri",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#120a06'; const fy = ty0 - n.t * (n.e ? 18 : 12); g.strokeText(n.txt, tx0 + n.ox, fy); g.fillStyle = n.e ? '#fff1c2' : '#ff6b5b'; g.fillText(n.txt, tx0 + n.ox, fy); continue; }
      if (n.crit) { const u = n.t / CL, sc = u < 0.15 ? 0.6 + 0.6 * (u / 0.15) : u < 0.3 ? 1.2 - 0.2 * ((u - 0.15) / 0.15) : 1; crits.push([tx0 + n.ox, ty0 - 8 - (n.lift || 0), n.txt, sc, u < 0.7 ? 1 : Math.max(0, 1 - (u - 0.7) / 0.3)]); continue; }   // 말풍선은 다른 숫자 위에 — 아래에서 한꺼번에 그림
      if (n.dir == null) n.dir = Math.random() < 0.5 ? -1 : 1;
      const u = n.t / NL, pop = u < 0.12 ? 0.6 + 0.55 * (u / 0.12) : u < 0.2 ? 1.15 - 0.15 * ((u - 0.12) / 0.08) : 1, up = u < 0.3 ? 1 - Math.pow((u - 0.3) / 0.3, 2) : 1 - 1.6 * Math.pow((u - 0.3) / 0.7, 2);   // up: 0 → 1(0.3에서 꼭대기) → −0.6(처음 자리보다 아래)
      const tx = tx0 + n.ox + n.dir * FX.NUM_SIDE * u, ty = ty0 - FX.NUM_UP * up;
      g.globalAlpha = u < 0.6 ? 1 : Math.max(0, 1 - (u - 0.6) / 0.4);
      if (numDraw(n.txt, tx, ty - 5, (n.big ? NUMG.BIG : NUMG.NUM) * pop, n.col ? n.col : n.heal ? NUMG.MINT : n.e ? null : NUMG.CORAL)) continue;   // 5-47: 손그림 숫자(적에게 준 피해 = 크림 그대로 · 아군 피해 = 산호 · 회복 = 민트 + 「+」 · 스킬 = 그 색)
      g.font = 'bold ' + Math.round((n.big ? 16 : 14) * pop) + 'px "MaruBuri",sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#120a06';
      g.strokeText(n.txt, tx, ty); g.fillStyle = n.col ? n.col : n.heal ? '#9dffb0' : n.e ? '#fff1c2' : '#ff6b5b'; g.fillText(n.txt, tx, ty); }
    for (const c of crits) critBubble(c[0], c[1], c[2], c[3], c[4]);
    g.globalAlpha = 1;
    // 2026-11-16: 탐색지 바닥 빛 — 비전투 수행 중 살펴보는 자리마다 숨 쉬듯 밝아지는 빛무리
    if (P === 'fight' && !v.combat && !v.end && !(v.nw && v.outCell)) { g.save(); g.globalCompositeOperation = 'lighter';
      for (const a of v.actors) { if (a.down || a.x == null) continue; const cx = a.x + 27, cy = SURF - 3, pu = 0.5 + 0.5 * Math.sin(v.t * 3.2 + a.i * 1.7), r = 22 + pu * 10;
        const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, `rgba(255,255,235,${0.8 + pu * 0.2})`); gr.addColorStop(0.3, `rgba(255,240,160,${0.5 + pu * 0.25})`); gr.addColorStop(0.65, `rgba(255,214,90,${0.2 + pu * 0.15})`); gr.addColorStop(1, 'rgba(255,200,60,0)');
        g.fillStyle = gr; g.beginPath(); g.ellipse(cx, cy, r, r * 0.45, 0, 0, Math.PI * 2); g.fill();
        const hh = 30 + pu * 14, lg = g.createLinearGradient(0, cy, 0, cy - hh); lg.addColorStop(0, `rgba(255,246,190,${0.45 + pu * 0.25})`); lg.addColorStop(1, 'rgba(255,240,170,0)');   // 위로 솟는 빛기둥
        g.fillStyle = lg; g.beginPath(); g.moveTo(cx - 9, cy); g.lineTo(cx + 9, cy); g.lineTo(cx + 5, cy - hh); g.lineTo(cx - 5, cy - hh); g.closePath(); g.fill(); }
      g.restore(); }
    v.sparks = v.sparks.filter(s => (s.life -= dt) > 0);
    for (const s of v.sparks) { s.y += s.vy * dt; g.globalAlpha = Math.min(1, s.life * 2); g.fillStyle = s.c; const sx = Math.round(s.x), sy = Math.round(s.y);
      if (s.star) { g.fillRect(sx - 2, sy, 5, 1); g.fillRect(sx, sy - 2, 1, 5); g.fillRect(sx - 1, sy - 1, 3, 3); } else g.fillRect(sx, sy, 2, 2); } g.globalAlpha = 1;
    // 문구
    const downN = x.fight ? x.fight.units.filter(u => u.down).map(u => (v.actors.find(a => a.id === u.id) || {}).name).filter(Boolean) : [];
    let msg;
    if (!v.combat) { const dots = '.'.repeat(1 + Math.floor(v.t * 2) % 3);
      msg = P === 'move' ? '길을 따라 이동 중' : P === 'meet' ? '목적지에 도착했다' : P === 'fight' ? `${WORK[x.q.type]} 중${dots}` : ok ? '의뢰 완료! 길드로 돌아갑니다' : '성과 없이 돌아갑니다…'; }
    else if (P === 'move') msg = seg && x.dgP.ch.length ? '다음 방으로 이동 중' : '길을 따라 이동 중';
    else if (P === 'meet') msg = `${josa(en, '과', '와')} 조우!`;
    else if (P === 'fight') { const dn = v.actors.filter(a => a.down).map(a => a.name); msg = dn.length ? `${josa(dn.join(', '), '이', '가')} 쓰러졌다!` : `${josa(en, '과', '와')} 교전 중`; }
    else if (seg && seg[1] < 1) msg = '방 클리어!';
    else if (ok) msg = downN.length ? `의뢰 성공! (${josa(downN.join(', '), '은', '는')} 부상)` : '의뢰 성공! 길드로 돌아갑니다';
    else if (x.fight && x.fight.result === 'wipe') msg = '전원 쓰러졌다…';
    else msg = downN.length ? `${josa(downN.join(', '), '이', '가')} 쓰러졌다… 후퇴!` : '더 버티기 어렵다… 후퇴!';
    if (v.nw) { if (!e.done) v.msgPrev = v.nwMsg; msg = v.end && !v.end.msg && !(v.endF >= 0.6) ? (v.msgPrev || '') : v.nwMsg || ''; }   // 4차 G · H: 끝의 글은 깡충 뒤(모두 쓰러진 판은 모두 사라진 뒤)에
    ui.querySelector('#expMsg').textContent = msg;
  }
  // ---------- 새 의뢰의 미니뷰 (2026-11-27 6-나 ④-A · 7-1) ----------
  //   위 칸 띠(480 × 68: 이름 · 레벨 · 칸의 차례 · 남은 기한 네모 일곱 · 가져온 소재), 아래 무대 = 지금 칸. 몬스터 칸은 그 칸의 싸움(x.cs.st)을,
  //   일 · 함정 칸은 몬스터 자리에 대상 그림과 줄어드는 막대. 싸움 기록(log)을 두지 않으므로 박자마다 체력 · 게이지가 바뀐 것을 보고 효과를 냄
  const FRD_ = () => ((root.GAME_DATA || {}).frames || {});
  const NW_SD = { dog: 'mon_01', thief: 'mon_02', slime: 'mon_03', boar: 'mon_07', wolf: 'mon_04', goblin: 'mon_06', bandit: 'mon_08', magpie: 'magpie', rock: 'rock', dogBoss: 'dogboss', boarBoss: 'boarboss', gboss0: 'oneeye', gboss1: 'bear', gboss2: 'stoneslime', gboss3: 'shadowthief', gboss4: 'crow', boss2_0: 'tuskchief', boss2_2: 'oldturtle', boss2_3: 'banditboss', boss2_4: 'goblinboss', boss2_1: 'mon_05' };   // 5-22 바로잡음: 우두머리 늑대도 wolf_alpha 시트로(MONSD mon_05 · TH 64 그대로)   // 화-25: 둘째 묶음의 늑대 · 고블린 · 산적은 있는 움직이는 시트를 이음   // 움직이는 SD 시트가 맞는 몬스터만 (나머지는 정지 그림)
  const nwFrame = q => { const F = FRD_().frames || []; if (q.tid == null && q.rqKey != null) { const w = (q.nodes || []).find(c => c.k === 'W'), st = w ? w.stat : null; return (st != null && (F.find(f => f.side === 'work' && (f.set || 1) === 1 && f.work === st) || F.find(f => f.work === st))) || {}; } return F.find(f => f.id === q.tid) || {}; };   // 5-60 (표 3의 14): 리퀘스트의 일 칸 — 그 능력치의 게시판 일 칸(첫 묶음의 일 틀)의 이름 · 그림을 빌림 [임시 — 퀄업]
  function nwMon(key, q) { const X = q && q.mx && q.mx[key], FM = FRD_().monsters || {}, kk = !FM[key] && X && X.b ? X.b : key, M = FM[kk] || {}, k = M.img || 'mon_unknown'; return { name: (X && X.name) || M.name || '?', im: img('mon/' + k), sd: sdOn() && NW_SD[kk] ? MONSD[NW_SD[kk]] : null }; }   // 5-60: 리퀘스트에만 있는 몬스터(센 놈 · 튜토리얼의 쉽게 — q.mx)는 바탕 몬스터의 그림 · 그 종이의 이름
  // 2026-12-03 화-35 (5-30 · 결정 41-2 · 41-3): 주소에 hit1s=1이면 싸움의 때리는 그림 · 피해 숫자를 실제 시간 1초마다 한 번으로 묶음 [임시 · 조정] — 규칙은 그대로, 보여 주는 법만
  const HB_KEY = 'pf_hit1s';   // 화-36: 브라우저에만 기억 (저장 파일에는 넣지 않음)
  let HIT1S = (() => { try { return /[?&]hit1s=1(&|$)/.test(root.location.search) || localStorage.getItem(HB_KEY) === '1'; } catch (e) { return false; } })();
  //   2026-12-03 화-37 (명세 1부 9장): 새 의뢰서의 원정이 걸음(1배속 1초)으로 돌아 때리는 그림 · 숫자가 저절로 1초에 한 번 → 새 의뢰서 쪽의 묶음(hbOf · hbFlush · HB_MS)을 거둠.
  //   단추와 기억값은 그대로 — 이제 옛 길의 싸움(화-38: h1Plan · 던전의 다시 보기 · 침공의 RD)만 바꿈
  function hbSet(on) {   // 화-36 (5-31): 화면의 단추로 바로 켜고 끔
    HIT1S = !!on; try { localStorage.setItem(HB_KEY, on ? '1' : '0'); } catch (e) { /* 저장소 없음 */ }
    hbBtn();
  }
  function hbBtn() { const b = ev && ev.querySelector('.hb1s'); if (b) { b.classList.toggle('on', HIT1S); b.setAttribute('aria-pressed', HIT1S ? 'true' : 'false'); } }
  // 2026-12-03 10-2 (결정 42-6): 한 걸음에 끝난 칸을 지어 세움 — 싸움 칸은 그 칸의 몬스터 모두(칸의 n · waves · 종이 Lv의 체력 MONfor), 일 · 함정은 가득 찬 막대. 숫자는 「깎인 체력」만(실제 피해 · 치명타는 규칙이 남기지 않음)
  const GH_WEEK_S = 30;   // 한 주의 실제 초(1배속 · main.js WEEK_MS) — 한 걸음 = 이것 ÷ 한 주의 걸음
  const CBx = () => (CBx.c = CBx.c || (root.GuildCombat && root.GAME_DATA ? root.GuildCombat.make(root.GAME_DATA) : null));
  function nwCam(v, x) {   // 5-52 걷-화-A · B · C · F: 카메라 = 처음 자리(틀 이름의 해시) + F × (지나온 걷는 걸음 W + 지금 걷는 걸음의 몫) — 닫았다 열어도 · 도중에 열어도 같은 자리 · 걸음 끝에는 F의 배수
    const s = getS(), Q = (s && s.cfg && s.cfg.quest) || {}, mF = Q.moveFirst || 0, mN = Q.moveNext || 0, n = (x.q.nodes || []).length, F = FX4.C.F;
    if (v.cam0 == null) v.cam0 = hashS(nwSeed(x.q)) % 14400;   // [임시] 범위 14,400
    const W = mF + Math.max(0, Math.min(x.i, n - 1)) * mN - (x.cs ? 0 : (x.mv || 0));   // 옛 저장은 x.mv 없음 = 0
    let fr = 1; const k = v.walk; if (k) { k.e += GDT / STEP_S; if (v.walking) { if (k.s == null && !nwHold(v)) k.s = Math.min(k.e, 0.95); fr = k.s == null ? 0 : Math.min(1, (k.e - k.s) / (1 - k.s)); } }   // 마무리 장면이 넘치면 끝난 뒤부터 걷고 걸음 끝에 맞게 따라잡음
    const t = v.cam0 + F * (v.walking ? W - 1 + fr : W), dc = v.cam == null ? 0 : t - v.cam; v.cam = t; v.flowE = v.walking && x.mv === 0 ? F * (1 - fr) : 0;
    if (v.bApp && v.bApp.c == null) v.bApp.c = v.cam0 + F * (W + 1);   // 보스가 제자리에 서는 카메라 = 둘째 걷는 걸음의 끝
    if (dc > 0 && dc < F) { for (const m of v.enemies.concat(v.dead || [])) if (!m.preB && m.x != null) { m.x -= dc; if (m.old && m.x < -160) m.dDone = true; }   // 걷-화-F: 땅에 놓인 것은 땅과 함께 왼쪽으로 · 화면 밖이면 지움
      for (const q of v.fxs || []) if (q.k === 'puff' || q.k === 'smoke') q.x -= dc; if (v.lastDie) v.lastDie.x -= dc; }
  }
  function nwKeep(v, all) { const L = v.enemies.filter(m => !m.preB && (m.dk ? !m.dDone : all && m.alpha > 0.02 && m.x != null)); if (L.length) v.dead = (v.dead || []).concat(L.map(m => (m.old = true, m))); }   // 5-52 걷-화-F: 걷기 시작해 무대를 바꿀 때는 땅에 놓인 것(쓰러진 몸 · 수행의 물건)도 옮겨 두어 땅과 함께 흘러 나가게
  function nwGhost(v, x, j, s, F) {
    const c = x.q.nodes[j]; let en = null;
    if (c.k === 'M') { const CB = CBx(), MON = Gm.MONq ? Gm.MONq(s, x.q) : Gm.MONfor ? Gm.MONfor(s, x.q.lv) : null; if (!CB || !MON) return;
      const PB = v.enemies.filter(m => m.preB);   // 4차: 미리 세운 무리를 이어 받음
      en = [].concat(...CB.wavesOf(c, MON)).filter(k => MON[k]).map((k, i) => { const U = CB.monUnit(MON[k], k), m = nwMon(k, x.q), o = PB[i] && PB[i].mk === k ? PB[i] : null; if (m.sd) ['idle', 'attack', 'fall'].forEach(n => monSheet(m.sd[0], n));
        return { ap: o ? o.ap : null, apk: i, idx: i, n: U.name || m.name, boss: U.boss, scale: 100, im: m.im, sd: m.sd, mt: 0, act: 'idle', x: o ? o.x : 330 + i * 40, flash: 0, crit: 0, alpha: 1, hp: U.hp, maxHp: U.hp, shown: 1, ghost: true }; });
    } else if (c.k === 'W' || c.k === 'T') { const W = c.k === 'W', amt = c.amt || 1;
      en = [{ work: true, n: W ? (F.workName || '일') : '함정', im: img(W ? (F.workImg || 'o_barrels') : 'n_trap'), sd: null, scale: 100, mt: 0, act: 'idle', x: 360, flash: 0, crit: 0, alpha: 1, hp: amt, maxHp: amt, shown: 1, ghost: true }]; }
    if (!en || !en.length) return;
    nwKeep(v); v.enemies = en; v.nwKey = 'g' + j; v.nwRound = null; return true;
  }
  function nwSync(v, e) {
    const x = e.x, s = getS(), cs = x.cs, c = x.q.nodes[x.i], F = nwFrame(x.q), bf = (root.Director && root.Director.bf) || 0;
    const st = cs && cs.k === 'M' ? cs.st : null, key = x.i + ':' + (cs ? cs.k : '-') + ':' + (st ? st.wi : '');
    // 화-37 (명세 1부 시-H): 걸음 사이의 몫 = (x.acc + 한 주의 걸음 × 박자 사이의 몫) ÷ 한 주의 박자 — 막대가 박자가 아니라 걸음을 따라 차오름 (옛 저장 · 옛 규칙이면 박자 사이의 몫 그대로)
    const BP = Gm.BPW ? Gm.BPW(s) : 70, SP = Gm.SPW ? Gm.SPW(s) : BP, sf = x.acc != null ? Math.max(0, Math.min(1, (x.acc + SP * bf) / BP)) : bf;
    // 2026-12-03 타격 연출 1차 타-화-A · F (결정 42-6 · 42-7): 걸음의 기록을 읽어 그림 — 싸움 중이면 x.cs.st.log(지난 한 걸음) · 칸을 마친 걸음이면 x.last (개발 1호 77절)
    //   걸음이 오면 공격 동작만 시작(nwPlay) → 걸음의 0.30에 닿음(nwHit → apply): 때린 사람 · 숫자 · 번쩍임 · 조각 · 치명타 · 스킬 · 회복 · 쓰러짐이 기록대로. 한 걸음에 여럿이 움직여도 모두 같은 순간(결정 42-23)
    //   미니뷰를 도중에 열면 그 앞의 걸음은 효과 없이 상태만. 기록이 없는 싸움(옛 저장)은 예전처럼 체력의 차이로 짐작함
    const LAST = x.last && (x.last.k !== 'M' || Array.isArray(x.last.log)) ? x.last : null;   // 기록을 끈 판(봇) · 옛 저장의 싸움 칸은 없는 것으로 봄
    const LG = st ? (Array.isArray(st.log) ? st.log : null) : LAST && LAST.k === 'M' ? LAST.log : null;
    const lk = st ? (LG ? 'r' + x.i + ':' + st.round : null) : LAST ? 'L' + LAST.i + ':' + LAST.k : null;   // 그 걸음의 이름 — 한 걸음은 한 번만 틂
    const dnN = Object.keys(x.down || {}).length;
    if (v.nwI == null) { v.nwI = x.i; v.nwI0 = x.i; v.nwSaw = new Set(); v.nwDn = dnN; v.nwLk = lk; v.mats0 = x.mats || 0; v.mv0 = x.mv; }   // 미니뷰를 연 때
    if (cs) v.nwSaw.add(x.i);
    const QM = ((getS() || {}).cfg || {}).quest || {}, seg = (x.i === 0 ? QM.moveFirst : QM.moveNext) || 0, inWalk = !cs && !e.done && x.mv != null && x.mv < seg;   // 5-53: 걷는 구간 = 칸 밖이고 x.mv < 그 구간의 걸음 수(첫 칸 앞 moveFirst · 그 뒤 moveNext — balance.csv의 [조정] 값)
    if (x.mv !== v.mv0) { v.mv0 = x.mv; v.walk = inWalk ? { e: GDT / STEP_S, s: null } : null; if (!cs && !e.done && c && c.k === 'M' && !nwHold(v)) nwPre(v, x, c); }   // 4차 A · C: 걷는 걸음이 바뀐 때(걸음의 처음) · 5-52: 그 걸음의 시계(v.walk)
    v.outCell = !cs && !e.done && x.q.nodes && x.i < x.q.nodes.length; v.walking = !!(v.outCell && v.walk && inWalk);   // 5-52 걷-화-D: 칸 밖 · 걷는 중(도중에 연 걸음은 서 있다가 다음 걸음부터)
    if (v.placeI == null || cs || v.walking || e.done) v.placeI = Math.min(x.i, (x.q.nodes || []).length - 1);   // 5-52 걷-화-G: 장소(배경 · 보스 칸의 덮개)는 마무리 장면 동안 앞 칸 그대로 · 걷기 시작할 때 다음 칸으로
    if (v.ps) { v.ps.e += GDT / STEP_S; if (!v.ps.hit && v.ps.e >= FX.HIT) nwHit(v); }
    let playAfter = null, lootNew = false;
    if (lk != null && lk !== v.nwLk) { v.nwLk = lk;
      if (!st) { lootNew = true;   // 칸을 마친 걸음(x.last) — 무대를 그대로 두고 그 걸음을 틂. 한 번도 보이지 않은 칸(한 걸음에 끝남 · 10-2)은 지나간 칸의 자료로 무대를 세운 뒤에 기록대로(타-화-F)
        const j = LAST.i, seen = v.nwSaw.has(j);
        if (!seen && j >= v.nwI0) { if (nwGhost(v, x, j, s, F)) nwPlay(v, LAST.k === 'M' ? LG : [], { hold: true, k: LAST.k, gh: true }); }
        else if (seen && LG) nwPlay(v, LG, { hold: true, k: 'M' });
      } else if (key !== v.nwKey && String(v.nwKey || '').indexOf(x.i + ':M:') === 0 && LG.some(z => z.t === 'hit' && v.enemies.some(m => !m.work && m.idx === z.to && m.hp > 0))) nwPlay(v, LG, { hold: true, k: 'M' });   // 무리가 바뀐 걸음: 앞 무리를 쓰러뜨린 한 대를 앞 무대에서 먼저 냄
      else playAfter = LG;
    }
    if ((x.mats || 0) > v.mats0) { if (lootNew) { const wk = v.enemies.find(m => m.work && !m.chest);   // 타3-화-E: 칸을 마친 걸음에 소재가 늘었으면 그 걸음의 끝에 소재 하나(상자에서 얻은 것은 이번에는 뺌 — 칸을 마친 걸음이 아님)
        v.lootQ = { t: v.ps ? v.ps.e : 0, im: nwMatIm(v, x), pos: LAST.k !== 'M' && wk ? { x: wk.cx != null ? wk.cx : wk.x + 24, y: wk.fy != null ? wk.fy : SURF } : null }; if (LAST.k === 'M') v.lastDie = null; }
      v.mats0 = x.mats; }
    if (x.i > v.nwI) { const j = x.i - 1, cj = x.q.nodes[j];   // 옛 저장 · 기록을 끈 판(x.last가 없음): 기록이 없으니 깎인 체력으로 지어냄(10-2의 처음 모습)
      if (!LAST && cj && cj.done && !v.nwSaw.has(j) && dnN === v.nwDn && !(e.done && xOk(x) === false) && nwGhost(v, x, j, s, F)) { const up = v.actors.filter(a => !a.down), many = up.length > 1 && v.enemies.length > 1;
        nwPlay(v, cj.k === 'M' && up.length ? v.enemies.map((m, i) => ({ t: 'hit', by: up[many ? i % up.length : 0].id, to: m.idx, hp: 0, d: Math.round(m.maxHp) })) : [], { hold: true, k: cj.k, gh: true }); }
      v.nwI = x.i; }
    v.nwDn = dnN;
    if (v.ps && v.ps.hold && cs && !st && !(cs.k === 'C' && x.chest && cs.left >= x.chest.amt - 1e-6)) { nwHit(v); v.ps.hold = false; }   // 다음 칸의 일이 이미 벌어졌으면 붙들지 않음 — 다음 걸음의 장면을 밀지 않음
    v.combat = !!st || !!(v.ps && v.ps.hold && v.ps.k === 'M' && v.ps.e < FX.HOLD);
    if (!e.done && cs && key !== v.nwKey && !nwHold(v)) {   // 칸 · 물결이 바뀌면 무대의 상대를 새로 (마친 칸의 마지막 장면이 도는 동안에는 그 장면 뒤에)
      // 화-37: 칸에 들어선 걸음에 이미 한 번 싸우고(일하고) 온 상태가 보임 — 막 만난 무리 · 일이면(f1) 가득 찬 막대에서 시작해 그 첫 한 대가 보이게 함 (늦게 연 미니뷰는 지금 값 그대로)
      const f1 = st ? st.round - (cs.w0 || 0) === 1 : cs.k === 'C' ? !!x.chest && Math.abs(x.chest.amt - cs.left - (cs.sum || 0)) < 1e-6 : !!c && Math.abs(c.amt - cs.left - (cs.sum || 0)) < 1e-6;
      v.nwKey = key; v.nwRound = st ? (f1 ? null : st.round) : null; nwKeep(v); const PB = v.enemies.filter(m => m.preB);   // 4차: 걷는 걸음에 미리 세운 무리(튀어 오르는 중 · 들어오는 보스)를 그대로 이어 받음
      const nxt = !!st && st.wi > 0 && Array.isArray(st.log) && (!st.open || !!(LG && LG.some(z => z.t === 'wave')));   // 4차 B: 아직 열리지 않은(또는 이 걸음에 열린) 다음 무리 — 'wave' 줄이 오는 걸음에 튀어 오름
      if (st) v.enemies = (st.waves[st.wi] || []).map((i, k) => { const E = st.E[i], m = nwMon(E.mon, x.q), o = PB[k] && PB[k].mk === E.mon ? PB[k] : null; if (m.sd) { ['idle', 'attack', 'fall'].forEach(n => monSheet(m.sd[0], n)); }
        return { ap: o ? o.ap : nxt && !E.boss ? { e: null } : null, apk: k, idx: i, n: E.name || m.name, boss: E.boss, scale: 100, im: m.im, sd: m.sd, mt: 0, act: 'idle', x: o ? o.x : 330 + i * 40, flash: 0, crit: 0, alpha: 1, hp: f1 ? E.maxHp : Math.max(0, E.hp), maxHp: E.maxHp, shown: f1 ? 1 : Math.max(0, E.hp) / E.maxHp }; });
      { const bw = PB.find(m => m.bossW); if (st && bw && !v.enemies.some(m => m.boss)) v.enemies.push(bw); }   // 4차 C: 보스와 졸개가 같은 칸이면 졸개와 싸우는 동안 보스는 뒤에 서서 기다림(싸움에는 끼지 않음)
      if (st) {} else if (cs.k === 'C') { const amt = (x.chest && x.chest.amt) || 1;   // 2026-12-01 화-3 · 상-K: 마지막 칸 뒤의 보물상자 — 여는 중 n_chest · 열리면 n_chest_open
        v.enemies = [{ drop: f1 || cs.left >= amt - 1e-6 ? { e: 0 } : null, work: true, chest: true, keep: true, n: '보물상자', im: img('n_chest'), sd: null, scale: 100, mt: 0, act: 'idle', x: 360, flash: 0, crit: 0, alpha: 1, hp: f1 ? amt : Math.max(0, cs.left), maxHp: amt, shown: f1 ? 1 : Math.max(0, cs.left) / amt }]; }   // [임시 글] 「보물상자」
      else { const W = cs.k === 'W', amt = c ? c.amt : 1;
        v.enemies = [{ work: true, n: W ? (F.workName || '일') : '함정', im: img(W ? (F.workImg || 'o_barrels') : 'n_trap'), sd: null, scale: 100, mt: 0, act: 'idle', x: 360, flash: 0, crit: 0, alpha: 1, hp: f1 ? amt : Math.max(0, cs.left), maxHp: amt, shown: f1 ? 1 : Math.max(0, cs.left) / amt }]; }   // [임시 글] 「함정」
    }
    if (playAfter) nwPlay(v, playAfter, { k: 'M' });
    const pend = !!(v.ps && !v.ps.hit), logM = !!(st && LG) || pend || !!(v.ps && v.ps.hit && !v.ps.syn);   // logM: 싸움의 숫자 · 번쩍임을 기록이 내는 때 — 아래의 「차이로 짐작」을 끄고, 닿은 뒤에 규칙의 값에 조용히 맞춤
    // 상대의 체력: 줄면 붉게 · 숫자 (일 · 함정 · 상자 · 기록이 없는 싸움)
    for (const m of v.enemies) { if (m.preB) continue;   // 4차: 미리 세운 무리는 칸에 들어설 때까지 막대 · 숫자 없이
      const h = m.ghost ? m.hp : m.work ? (cs && !st && key === v.nwKey ? Math.max(0, cs.left) : 0) : st && key === v.nwKey ? Math.max(0, st.E[m.idx].hp) : 0;   // 10-2: 지어 세운 상대는 닿는 때(nwHit)까지 가득 찬 채
      if (!m.work && logM) { if (!pend && !m.ghost) m.hp = h; }
      else { if (h < m.hp - 1e-6 && !(m.drop && m.drop.e < FX3.C.DROP)) { m.flash = 0.25; v.nums.push({ who: m, e: 1, txt: String(Math.round(m.hp - h)), t: 0, k: numK(v, m), ox: Math.random() * 10 - 5 }); }
        m.hp = h; }
      m.pre = m.work && cs && !st && key === v.nwKey ? Math.min(h, (cs.sum || 0) * sf) : 0;   // 화-37: 일 · 함정 · 상자의 막대는 다음 걸음에 줄 몫을 걸음 사이에 미리 부드럽게 줄임 (숫자는 걸음이 온 때 그대로)
      if (m.chest && x.chest && x.chest.open && !m.opened) { m.opened = true; m.im = img('n_chest_open'); m.flash = 0; }   // 열린 상자는 사라지지 않고 열린 그림으로
    }
    // 모험가: 싸움 중이면 그 싸움의 몸, 아니면 모험가의 몸
    for (const a of v.actors) {
      const u = st && st.P.find(z => z.id === a.id), ad = a.adv, hp = u ? u.hp : ad.hp != null ? ad.hp : 1, mh = u ? u.maxHp : ad.hpMax || 1;
      if (!logM && a.hp0 != null && hp < a.hp0 - 1e-6) { a.flash = 0.25; v.nums.push({ who: a, txt: String(Math.round(a.hp0 - hp)), t: 0, k: numK(v, a), ox: 0 }); const live = v.enemies.filter(m => m.hp > 0 && m.sd); if (live.length) { const m = live[Math.floor(Math.random() * live.length)]; m.act = 'attack'; m.mt = 0; } }
      else if (!logM && a.hp0 != null && hp > a.hp0 + 0.5) { a.glow = 0.4; v.nums.push({ who: a, txt: '+' + Math.round(hp - a.hp0), heal: true, t: 0, k: numK(v, a), ox: 0 }); }
      if (!pend) { a.hp0 = hp; a.hp = Math.max(0, a.pqH != null ? Math.min(hp, a.pqH) : hp); a.maxHp = mh;   // 닿기 전에는 막대 · 쓰러짐을 앞 걸음의 값에 둠(닿는 때에 기록이 바꿈) · 4차: 물약 · 주머니가 몸에 들어갈 때까지는 그 앞 값(pqH)
        if (u && u.maxMp > 0) { a.mp = a.pqM != null ? Math.min(u.mp, a.pqM) : u.mp; a.maxMp = u.maxMp; } else if (ad.mpMax > 0) { a.mp = ad.mp; a.maxMp = ad.mpMax; }
        if ((x.down || {})[a.id] || (u && u.down)) a.down = true; }
      else if (!a.maxHp) a.maxHp = mh;
      a.gv = v.ps && v.ps.gh && v.ps.e < FX.HOLD ? Math.min(1, v.ps.e / FX.HIT) : u ? Math.min(1, ((u.gauge || 0) + 100 * (u.speed || 1) * sf) / 100) : cs && !st ? sf : 0;   // 화-37: 다음 행동까지의 게이지는 걸음 사이의 몫으로 · 10-2: 지어 세운 장면에서는 닿는 때까지 차오름
    }
    if (v.ps && v.ps.hit) v.ps.syn = true;
    if (st && !LG && st.round !== v.nwRound) { v.nwRound = st.round; for (const u of st.P) if (u.n > 0 && !u.down) { const a = v.actors.find(z => z.id === u.id); if (a && !a.down) { a.atk = ATK_T; a.t = 0.15; } } }   // 기록이 없는 싸움: 이번 걸음에 움직인 사람은 공격 모션
    // 문구 [임시 글]
    const dots = '.'.repeat(1 + Math.floor(v.t * 2) % 3), dn = v.actors.filter(a => a.down).map(a => a.name);
    const ghMsg = nwHold(v) ? (v.ps.k === 'M' ? `${josa(groupName(v.enemies.filter(m => !m.work && !m.preB).map(m => ({ name: m.n }))) || '?', '과', '와')} 교전 중` : v.ps.k === 'W' ? `${F.workName || '일'} 중${dots}` : `함정을 푸는 중${dots}`) : null;   // 10-2: 새 글 없음 — 그 칸이 보였다면 떴을 글 그대로
    v.nwMsg = ghMsg && !(v.endF >= 0.6) ? ghMsg : e.done ? (xOk(x) ? (dn.length ? `의뢰 성공! (${josa(dn.join(', '), '은', '는')} 부상)` : '의뢰 성공! 길드로 돌아갑니다') : xWhy(x) === 'time' ? '기한이 지나 돌아갑니다…' : xWhy(x) === 'wipe' ? '전원 쓰러졌다…' : '더 버티기 어렵다… 후퇴!')
      : !cs ? `다음 곳으로 가는 중${dots}` : st ? (dn.length ? `${josa(dn.join(', '), '이', '가')} 쓰러졌다!` : `${josa(groupName(v.enemies.filter(m => m.hp > 0 && !m.preB).map(m => ({ name: m.n }))) || v.enemies[0].n, '과', '와')} 교전 중`)
      : cs.k === 'W' ? `${F.workName || '일'} 중${dots}` : cs.k === 'C' ? `보물상자를 여는 중${dots}` : `함정을 푸는 중${dots}`;   // 상자의 글은 4-1에서 정해짐
    nwStrip(v, e, F);
  }
  function nwStrip(v, e, F) {
    const x = e.x, s = getS(), sn = s.seen || {}, M = FRD_().monsters || {}, box = ev.querySelector('.nwStrip'); if (!box) return;
    const days = e.done ? 0 : Math.max(0, Math.min(7, Math.ceil((x.deadT - s.tick) / DAYB(s)))), all = x.q.nodes.filter(c => c.k !== 'T').length;
    const chips = x.q.nodes.map((c, i) => {
      const here = !e.done && i === x.i, done = c.done;
      if (c.k === 'T' && !done && !here) return '';   // 모르는 함정은 띠에 없음 (만나야 보임)
      const nm = c.k === 'W' ? (F.workName || '일') : c.k === 'T' ? '함정' : (done || here || (sn.mon || {})[c.mon]) ? ((M[c.mon] || {}).name || nwMon(c.mon, x.q).name || '?') + (c.waves > 1 ? ' 무리' : '') : '?';   // [임시 글] 「무리」
      return `<span class="ch ${done ? 'd' : here ? 'c' : ''}"><i></i>${esc(nm)}</span>`;
    }).filter(Boolean);
    const ch = x.chest;   // 상자 칸은 나타난 뒤부터 띠의 맨 끝에 (안 열고 돌아가면 없음 — 상-K)
    if (ch && ch.state && ch.state !== 'skip') chips.push(`<span class="ch ${ch.open ? 'd' : !e.done ? 'c' : ''}"><i></i>보물상자</span>`);   // 4-1
    const chipH = chips.join('<u></u>');
    let sq = ''; for (let k = 0; k < 7; k++) sq += `<b class="${k >= 7 - days ? 'on' : ''}"></b>`;
    const h = `<div class="r1"><span class="t">${esc(x.q.name || '의뢰')}</span><span class="lv">Lv ${x.q.lv || 1}</span><span class="dl">기한: <em>${wkIn(wkN(s, x.deadT))}</em> ${sq}</span></div><div class="r2"><div class="chs">${chipH}</div><span class="nmat">소재 <em>${x.mats || 0}</em> / ${all}</span></div>`;
    if (h !== v.strip) { v.strip = h; box.innerHTML = h; }
  }

  // ---------- 매 프레임 ----------
  // dt: 실제 초, weekFrac: 이번 주 진행(0~1), sp: 배속(0 = 일시정지)
  const known = new Map();   // 지난 프레임의 원정 (귀환 감지용)
  // ---------- 던전 갈림길 · 계속/귀환 (2026-11-21 3단계 · 시안 dg_branch · dg_cont) ----------
  //   플레이어가 보낸 던전 원정은 방마다 이어서 판정(game_core dgChoose). 질문 k번째는 진행도 DG_AT[k]에 미니 뷰를 열고 묻는다.
  //   실제 시간 6초 안에 고르지 않으면 대장 성향대로 (사용자 결정 2026-11-21: 배속과 상관없이 6초) · 빛나는 쪽 = 대장이 고를 길
  const DG_AT = [0.22, 0.44, 0.66], DG_MS = 6000, DG_REPLAY = 4.5;   // DG_REPLAY: 방 싸움 다시 보기(실제 초)
  function dgSeg(x) { if (!x || !x.dgP || x.dgP.done) return null; const k = x.dgP.ch.length; return [k ? DG_AT[k - 1] : 0, x.dgP.pend && DG_AT[k] != null ? DG_AT[k] : 1]; }   // 지금 방의 진행도 구간
  let dgQ = null, dgHoldR = false, realDt = 0;   // { uid, k, kind, t0, lean }
  function dgAsk(s) {
    if (!Gm.dgPending) return; const P = Gm.dgPending(s);
    if (dgHoldR && !dgQ && (!P.length || !view || !view.replay)) { dgHoldR = false; if (root.UI && root.UI.dgHold) root.UI.dgHold(false); }   // 다시 보기 중 귀환 · 미니 뷰 닫힘
    if (dgQ && !P.some(p => p.uid === dgQ.uid && p.k === dgQ.k)) dgClear();   // 귀환 등으로 사라짐
    if (dgQ) { const left = DG_MS - (performance.now() - dgQ.t0), bar = ev.querySelector('.dgAsk .tm u'); if (bar) bar.style.width = Math.max(0, left / DG_MS * 100) + '%'; const sm = ev.querySelector('.dgAsk .q small i'); if (sm) sm.textContent = Math.max(0, Math.ceil(left / 1000)); if (left <= 0) dgPick(dgQ.lean); return; }
    const p = P[0]; if (!p) return; const x = s.active.find(z => z.uid === p.uid); if (!x) return;
    const e = entries().find(o => o.x === x); if (!e || e.p < (DG_AT[p.k] != null ? DG_AT[p.k] : 0.7)) return;
    if (sel !== x.q.id) { if (sel != null) close(); open(x.q.id); }
    // 2026-11-23 3차 16: 방 싸움을 못 본 채(미니 뷰를 늦게 열었거나 닫혀 있었음) 질문 시점이 되면 → 시계를 멈추고 그 방 싸움을 처음부터 보여 준 뒤 「방 클리어!」 → 질문
    if (view && (view.dgLp0 == null || view.dgLp0 > 0.3) && !view.replay) { close(); open(x.q.id); if (view) { view.replay = { t: 0 }; view.dgLp0 = 0; } if (root.UI && root.UI.dgHold) root.UI.dgHold(true); dgHoldR = true; return; }
    if (view && view.replay && !view.replay.done) return;
    dgQ = { uid: p.uid, k: p.k, kind: p.kind, t0: performance.now(), lean: !!p.lean }; dgHoldR = false;
    if (root.UI && root.UI.dgHold) root.UI.dgHold(true);   // 묻는 동안 시계 멈춤 — 1주 원정 안에 질문 3개가 다 나오도록
    const lead = s.advs.find(a => a.id === x.party[0]), hp = p.hp;
    const box = document.createElement('div'); box.className = 'dgAsk';
    box.innerHTML = p.kind === 'path'
      ? `<div class="tm"><u></u></div><div class="q">갈림길 — 어느 길로?<small><i>6</i>초</small></div><div class="bt"><span class="rk ${p.lean ? 'lean' : ''}" data-v="1">좁은 통로 (위험)<em>적 강함 · 보상 +</em></span><span class="sf ${p.lean ? '' : 'lean'}" data-v="0">넓은 길 (안전)<em>적 약함</em></span></div>`
      : `<div class="tm"><u></u></div><div class="q">대장이 있습니다 · 체력 ${hp}%<small><i>6</i>초</small></div><div class="bt"><span class="go ${p.lean ? 'lean' : ''}" data-v="1">계속<em>보스 · 보상 +</em></span><span class="bk ${p.lean ? '' : 'lean'}" data-v="0">귀환<em>얻은 것만 챙김</em></span></div>`;
    box.addEventListener('pointerdown', ev_ => ev_.stopPropagation()); box.addEventListener('pointerup', ev_ => ev_.stopPropagation());
    box.querySelectorAll('[data-v]').forEach(b => b.addEventListener('click', ev_ => { ev_.stopPropagation(); dgPick(b.dataset.v === '1'); }));
    ev.appendChild(box);
  }
  function dgClear() { if (dgQ && root.UI && root.UI.dgHold) root.UI.dgHold(false); dgQ = null; ev.querySelectorAll('.dgAsk').forEach(b => b.remove()); }
  function dgPick(v) {
    const s = getS(), q_ = dgQ; dgClear(); if (!q_) return; Gm.dgChoose(s, q_.uid, v);
    const x = s.active.find(z => z.uid === q_.uid); if (x && sel === x.q.id) { const id = sel; close(); setTimeout(() => open(id), 220); }   // 새 방 싸움으로 미니 뷰를 다시 그림
  }
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  X.update = function (dt, weekFrac, sp) {
    // 5-62 0번 가-0 (P-14): 대화 · 튜토리얼 걸음으로 시간이 멈춘 동안(sp 0)에도 방금 끝난 원정의 마침 장면과 문 밖의 기다림은 1배속으로 흐름 — 전에는 걸음 시계가 멈춰 돌아온 사람이 문 밖에서 15초 한도까지 기다렸음(튜토리얼 T1 뒤 완료 창까지 20초).
    //   마침 장면의 길이 · 글은 그대로(흐르는 시계만). 사람이 직접 멈춘 때(일시정지)는 로비도 멈추므로 함께 멈춤
    const held = sp <= 0 && !!((root.UI && root.UI.dlgBusy && root.UI.dlgBusy()) || (root.Tutorial && root.Tutorial.active && root.Tutorial.active()));
    const pend = held && [...rets.values()].some(c => stepClock - c < RET_MAX), gsp = held && view && ghosts.has(view.id) ? 1 : sp;
    const s = getS(); frac = weekFrac; speed = gsp; clock += dt; realDt = dt; stepClock += dt * (pend ? 1 : sp) / (GH_WEEK_S / ((s && Gm.SPW && Gm.SPW(s)) || 30));
    const hide = !!(root.Town && root.Town.active);   // 마을 화면에서는 숨김
    if (hide !== X.hidden) { X.hidden = hide; for (const id of ['#hudExp', '#expView', '#expTip']) ui.querySelector(id).style.visibility = hide ? 'hidden' : ''; }
    // 귀환 감지: 지난 프레임에 있던 원정이 사라지면 2.2초(배속 반영) 동안 "귀환"으로 남김
    const now = new Map(shown(s).map(x => [x.q.id, x])); let changed = false;
    const all = new Set(s.active.map(x => x.q.id));
    for (const [id, x] of known) if (!now.has(id)) { if (!all.has(id) && !tdS(s)) { ghosts.set(id, { x, doneAt: clock }); rets.set(id, stepClock); } changed = true; }   /* 귀환했을 때만 '귀환' 표시 · 105절 답: 켠 판은 화면이 따로 남기는 「귀환」(2.2초 · 12초)을 두지 않음 — 끝 장면은 규칙의 x.endWait 동안만 */
    if (tdS(s)) { const ew = s.active.filter(x => x.endWait).map(x => x.q.id).join(','); if (ew !== X.ew0) { X.ew0 = ew; changed = true; } }
    { const tk = trainees(s).map(a => a.id + ':' + trDays(s, a)).join(',') + '|' + scouts(s).map(a => a.id + ':' + (a.train.op || '') + scBack(s, a)).join(','); if (tk !== X.tk0) { X.tk0 = tk; changed = true; } }   /* 113절 나-3: 수행 중인 줄 · 하루마다 */
    for (const [id, c] of rets) if (stepClock - c > RET_MAX + 1) rets.delete(id);
    for (const id of now.keys()) if (!known.has(id)) changed = true;
    known.clear(); for (const [id, x] of now) known.set(id, x);
    for (const [id, gh] of ghosts) if (clock - gh.doneAt > 2.2 / Math.max(1, sp) && !(view && sel === id && view.endHold && clock - gh.doneAt < 12 / Math.max(1, sp))) { ghosts.delete(id); changed = true; if (sel === id) close(); }   // 4차: 끝난 뒤의 장면(전리품 · 깡충 · 먼지)이 도는 동안은 남김
    if (changed) render(); else if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) soft();
    if (view) drawScene(gsp > 0 ? dt * Math.min(3, gsp) : view.replay && !view.replay.done ? dt : 0);   // 다시 보기는 시계가 멈춰 있어도 움직임
    dgAsk(s);   // 2026-11-21 던전 갈림길 · 계속/귀환
  };
  X.retBusy = qid => {   // 5-61: 로비(actors.js)가 돌아온 사람을 문에 들이기 전에 물음 — true면 아직 기다림
    const c = rets.get(qid); if (c == null) return false;
    const t = stepClock - c; if (t >= RET_MAX) return false; if (t < RET_STEPS) return true;
    return !!(view && view.id === qid && view.nw && !(view.end && view.end.msg));   // 보고 있는 원정이 아직 「…중」
  };
  X.prog = uid => { const s = getS(), x = s && s.active.find(e => e.uid === uid); return x ? entry(s, x, false).p : null; };   // 2026-11-24 개선 2: 책 의뢰 장의 진행 중인 의뢰 막대가 미니 뷰와 같은 값을 쓰게
  X.hit1s = () => HIT1S; X.setHit1s = on => hbSet(on);   // 화-38: 침공 화면도 같은 단추 · 같은 기억값
  root.Expedition = X;
})(this);
