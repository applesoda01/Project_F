/* 로비 그리기 (M2-3) + 게시판 표시 (M2-4)
   그리는 순서 (기획서 '레이어 구성'):
     1 벽 → 2 바닥 → 3 게시판 (지금은 lobby_wall 한 장에 함께 있음)
     4 의뢰서 → 5 리나 → 6 접수대 → 7 소품  (2026.11 아이소메트릭 로비: 배경은 접수대를 오려 낸 그림, 접수대는 별도 그림으로 리나 앞에 그림)
     8 앞뒤 정렬 묶음: 가구·모험가를 발 위치(y)로 정렬. 좌석은 정렬 키를 따로 줘서 의자·사람·테이블 순서를 지킨다
     9 말풍선 → 10 조명 → 11 화면 UI (HTML 층) */
(function (root) {
  'use strict';
  const A = root.Assets, I = root.Iso;

  // ---------- 고정 배치 (1920×1080) ----------
  // 게시판: 왼쪽 벽의 코르크판. 벽면을 따라 기울어 있어서 쪽지를 같은 기울기로 그린다.
  // 코르크 안쪽 모서리 (왼쪽 위·오른쪽 위·왼쪽 아래), 8열 × 3행 = 24칸
  const BOARD = { tl: [541, 386], tr: [745, 308], bl: [541, 495], cols: 8, rows: 3, w: 84, h: 110, s: 0.27 };
  // 게시판 전체 조절값 (2026.11) — docs/tools/board_tuner.html 에서 조절한 숫자를 그대로 붙여 넣는 자리
  const BT = {
    dx: 2, dy: -5,     // 게시판 전체 이동 (px, +는 오른쪽·아래)
    rot: -1.5,         // 게시판 전체 회전 (도, +는 시계 방향)
    gw: 100, gh: 100,  // 쪽지가 퍼지는 범위 가로·세로 (%)
    ns: 100,           // 쪽지 크기 (%)
    tilt: 0,           // 모든 쪽지 각도에 더하는 값 (도)
    jit: 100,          // 쪽지마다 제각각인 각도 크기 (%, 0 이면 모두 똑바로)
    pj: 100,           // 쪽지마다 제각각인 위치 흔들림 (%)
    sway: 100,         // 바람에 흔들리는 크기 (%)
    wall: 100          // 벽면 기울기 (%, 0 이면 정면, 100 이면 벽을 따라 기울어짐)
  };
  const SLOTS = [];
  let UVX = 1, UVY = 0, NS = BOARD.s;
  function layout() { // BOARD 의 세 모서리를 BT 로 옮기고 돌려서 24칸 좌표와 쪽지 기울기를 다시 계산
    const ux0 = (BOARD.tr[0] - BOARD.tl[0]) * BT.gw / 100, uy0 = (BOARD.tr[1] - BOARD.tl[1]) * BT.gw / 100;
    const vx0 = (BOARD.bl[0] - BOARD.tl[0]) * BT.gh / 100, vy0 = (BOARD.bl[1] - BOARD.tl[1]) * BT.gh / 100;
    const cx0 = BOARD.tl[0] + ((BOARD.tr[0] - BOARD.tl[0]) + (BOARD.bl[0] - BOARD.tl[0])) / 2, cy0 = BOARD.tl[1] + ((BOARD.tr[1] - BOARD.tl[1]) + (BOARD.bl[1] - BOARD.tl[1])) / 2;
    const r = BT.rot * Math.PI / 180, co = Math.cos(r), si = Math.sin(r);
    const ux = ux0 * co - uy0 * si, uy = ux0 * si + uy0 * co, vx = vx0 * co - vy0 * si, vy = vx0 * si + vy0 * co;
    const cx = cx0 + BT.dx, cy = cy0 + BT.dy, UL = Math.hypot(ux, uy);
    UVX = ux / UL; UVY = uy / UL; NS = BOARD.s * BT.ns / 100;
    SLOTS.length = 0;
    for (let k = 0; k < BOARD.cols; k++) for (let q = 0; q < BOARD.rows; q++) { const fu = (k + .5) / BOARD.cols - .5, fv = (q + .5) / BOARD.rows - .5; SLOTS.push({ x: cx + ux * fu + vx * fv, y: cy + uy * fu + vy * fv }); }
  }
  layout();
  // 의뢰가 적을 때도 게시판 전체에 고루 퍼지도록 채우는 순서
  const FILL = [0, 13, 6, 19, 3, 16, 9, 22, 1, 14, 7, 20, 4, 17, 10, 23, 2, 15, 8, 21, 5, 18, 11, 12];
  const TABLES = I.TABLES;
  // 등급 인장 색 (F~S). 'color' 혼합으로 밝기는 원본 인장을 따른다
  const SEAL = ['#9a9a9a', '#3fae4a', '#2f6fd0', '#8a4fd0', '#e0782a', '#d0302c', '#e8b828'];
  const hash = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };

  const sealCache = {};
  function sealFor(g) { // 등급별 인장: 처음 쓸 때 한 번 만듦 (file:// 에서도 되도록 픽셀 읽기 없이 합성만)
    if (sealCache[g]) return sealCache[g];
    const it = A.items.quest_seal, S = 72, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.drawImage(it.img, 0, 0, S, S);
    x.globalCompositeOperation = 'color'; x.fillStyle = SEAL[g]; x.fillRect(0, 0, S, S);
    if (g === 6) { x.globalCompositeOperation = 'screen'; x.fillStyle = 'rgba(120,90,10,.9)'; x.fillRect(0, 0, S, S); }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(it.img, 0, 0, S, S);
    x.globalCompositeOperation = 'source-over';
    x.font = 'bold 38px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';   /* 146절 가 (42-458): Georgia → 마루부리(10-52가 바꾸지 않은 곳) */ x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = g === 6 ? 'rgba(70,44,10,.92)' : 'rgba(255,248,232,.92)';
    x.fillText('FEDCBAS'[g], S / 2, S / 2 + 2);
    return (sealCache[g] = c);
  }

  // ---------- 게시판 (M2-4) ----------
  // 의뢰마다 칸을 고정해 두고(다른 쪽지가 떨어져도 자리가 바뀌지 않음), 붙을 때·떼어질 때 연출을 넣는다.
  const Board = { notes: new Map(), held: new Set(), t: 0 };
  Board.hold = id => Board.held.add(id);
  Board.reset = () => { Board.notes.clear(); Board.held.clear(); };
  Board.take = id => { const n = Board.notes.get(id); Board.held.delete(id); if (n) { n.st = 'taken'; n.t0 = Board.t; } };
  Board.sync = function (s, cap) {
    const live = new Set(s.board.map(q => q.id));
    const used = new Set([...Board.notes.values()].map(n => n.slot));
    for (const q of s.board) if (!Board.notes.has(q.id)) {
      const fi = FILL.findIndex((si, i) => i < Math.max(cap, s.board.length) && !used.has(si));
      const slot = fi >= 0 ? FILL[fi] : FILL[Board.notes.size % FILL.length];
      used.add(slot); Board.notes.set(q.id, { q, slot, st: 'new', t0: Board.t });
    }
    for (const [id, n] of Board.notes) {
      if (live.has(id) || Board.held.has(id) || n.st === 'taken' || n.st === 'gone') continue;
      n.st = 'gone'; n.t0 = Board.t; // 떠나지 않고 사라진 의뢰(철회 등)는 그냥 빛이 바래며 사라짐
    }
  };
  // ---------- 2배 이벤트 의뢰: 종이가 금빛으로 빛남 (2026.11) ----------
  // 의뢰 데이터에 q.x2 = true 가 있으면 적용. 종이 모양 그대로 금빛을 덮고(source-atop), 대각선 빛줄기가 훑고 지나가며, 모서리에 별빛이 깜빡인다.
  const GL = { c: null };
  function glowPaper(g, img, W, H, t, ph) {
    if (!GL.c) { GL.c = document.createElement('canvas'); GL.c.width = 84; GL.c.height = 110; }
    const o = GL.c.getContext('2d'); o.clearRect(0, 0, 84, 110); o.globalCompositeOperation = 'source-over'; o.drawImage(img, 0, 0, W, H);
    o.globalCompositeOperation = 'source-atop';
    const pulse = .5 + .5 * Math.sin(t * 2.4 + ph);
    o.fillStyle = `rgba(255,214,96,${(.22 + .20 * pulse).toFixed(3)})`; o.fillRect(0, 0, W, H);          // 숨쉬는 금빛
    const sw = ((t * 0.55 + ph) % 1.6) - .3, x = sw * (W + H);                                               // 빛줄기: 왼쪽 위 → 오른쪽 아래
    const gr = o.createLinearGradient(x - 26, 0, x + 26, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,252,225,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    o.save(); o.translate(0, 0); o.transform(1, 0, -.35, 1, H * .17, 0); o.fillStyle = gr; o.fillRect(-60, 0, W + 160, H); o.restore();
    o.globalCompositeOperation = 'source-over';
    g.drawImage(GL.c, 0, 0);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {   // 별빛
      const a = Math.sin(t * 3 + ph * 2 + i * 1.9), k = Math.max(0, a); if (k < .05) continue;
      const sx = [6, W - 8, 10, W - 14][i], sy = [10, 22, H - 18, H - 8][i], r = 3 + 4 * k;
      g.fillStyle = `rgba(255,236,160,${(.9 * k).toFixed(3)})`; g.beginPath(); g.moveTo(sx, sy - r); g.quadraticCurveTo(sx, sy, sx + r, sy); g.quadraticCurveTo(sx, sy, sx, sy + r); g.quadraticCurveTo(sx, sy, sx - r, sy); g.quadraticCurveTo(sx, sy, sx, sy - r); g.fill();
    }
    g.restore();
  }
  // 2배 의뢰 별가루 파티클: 종이 주변에서 반짝이며 위로 떠올라 사라진다 (화면 좌표, 쪽지가 흔들려도 입자는 제자리에서 흩날림)
  const SPARK = ['255,236,150', '255,250,215', '255,214,96', '255,255,255'];
  function sparkles(g, n, cx, cy, sc) {
    const now = Board.t, dt = Math.min(.1, Math.max(0, now - (n.pt_t == null ? now : n.pt_t))); n.pt_t = now;
    const P = n.pts || (n.pts = []);
    n.pt_acc = (n.pt_acc || 0) + dt * 9;                                  // 초당 약 9개
    while (n.pt_acc >= 1) { n.pt_acc -= 1;
      const a = Math.random() * 6.283, r = 4 + Math.random() * 15 * sc;
      P.push({ x: cx + Math.cos(a) * r * .85, y: cy + Math.sin(a) * r * 1.05 - 2, vx: (Math.random() - .5) * 7, vy: -(5 + Math.random() * 11), life: 0, max: .9 + Math.random() * .9, sz: 1.6 + Math.random() * 2.8, ph: Math.random() * 6.3, c: SPARK[(Math.random() * SPARK.length) | 0] });
      if (P.length > 40) P.shift();
    }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i]; q.life += dt; if (q.life >= q.max) { P.splice(i, 1); continue; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= (1 - .6 * dt);
      const u = q.life / q.max, env = Math.sin(u * Math.PI), tw = .55 + .45 * Math.sin(q.life * 16 + q.ph), a = Math.max(0, env * tw), r = q.sz * (.6 + .6 * env);
      g.fillStyle = `rgba(${q.c},${(a * .30).toFixed(3)})`; g.beginPath(); g.arc(q.x, q.y, r * 2.2, 0, 6.283); g.fill();            // 부드러운 번짐
      g.fillStyle = `rgba(${q.c},${(a * .95).toFixed(3)})`; g.beginPath();                                                       // 네 갈래 별
      g.moveTo(q.x, q.y - r * 1.8); g.quadraticCurveTo(q.x, q.y, q.x + r * 1.8, q.y); g.quadraticCurveTo(q.x, q.y, q.x, q.y + r * 1.8); g.quadraticCurveTo(q.x, q.y, q.x - r * 1.8, q.y); g.quadraticCurveTo(q.x, q.y, q.x, q.y - r * 1.8); g.fill();
    }
    g.restore();
  }
  function drawNote(g, n, t) {
    const q = n.q, h = hash(q.id), slot = SLOTS[n.slot], paper = h % 3, age = Board.t - n.t0;
    const base = ((h >>> 3) % 50 - 25) / 10 * BT.jit / 100 + BT.tilt;
    const amp = (1.2 + ((h >>> 9) % 10) / 10) * BT.sway / 100, spd = 0.9 + ((h >>> 13) % 7) / 10, ph = ((h >>> 17) % 628) / 100;
    let sway = Math.sin(t * spd * 2.1 + ph) * amp + Math.sin(t * spd * 3.7 + ph * 1.7) * amp * 0.25;
    let x = slot.x + ((h >>> 20) % 5 - 2) * BT.pj / 100, y = slot.y + ((h >>> 24) % 5 - 2) * BT.pj / 100, sc = 1, al = 1, rot = 0, flat = 0; // flat: 0=벽면 기울기, 1=화면 정면
    if (n.st === 'new') { // 붙이기: 살짝 큰 채로 내려와 핀에 꽂히고 흔들림이 크게 시작
      const e = Math.min(1, age / 0.45); sc = 1.25 - 0.25 * e; al = e; y -= (1 - e) * 12; sway += Math.sin(age * 9) * 7 * Math.max(0, 1 - age / 1.2);
      if (age > 1.2) n.st = 'pinned';
    } else if (n.st === 'taken') { // 떼어 내기: 리나 손으로 날아가며 정면을 향하고 커졌다 사라짐
      const e = Math.min(1, age / 0.6), Lx = root.Lina.x, Ly = root.Lina.feet - 95;
      x += (Lx - x) * e * e; y += (Ly - y) * e * e - Math.sin(e * Math.PI) * 50; sc = 1 + 0.9 * e; flat = e; al = 1 - Math.max(0, e - 0.7) / 0.3; rot = e * 25;
      if (age > 0.6) { Board.notes.delete(q.id); return; }
    } else if (n.st === 'gone') {
      const e = Math.min(1, age / 0.8); al = 1 - e; y += e * 8; rot = e * 8;
      if (age > 0.8) { Board.notes.delete(q.id); return; }
    }
    const W = BOARD.w, H = BOARD.h, s = NS * sc, wl = BT.wall / 100;
    g.save(); g.globalAlpha = al;
    g.translate(x, y);
    g.transform((UVX + (1 - UVX) * flat) * s, (UVY * wl - UVY * wl * flat) * s, 0, s, 0, 0);
    g.rotate((base + sway + rot) * Math.PI / 180); g.translate(-W / 2, -H / 2);
    const x2 = !!q.x2;
    if (x2) { g.shadowColor = `rgba(255,205,70,${(.55 + .3 * Math.sin(t * 2.4 + h % 7)).toFixed(3)})`; g.shadowBlur = 12; g.shadowOffsetY = 0; g.shadowOffsetX = 0; }   // 종이 둘레의 금빛 번짐
    else { g.shadowColor = 'rgba(40,22,8,.38)'; g.shadowBlur = 3; g.shadowOffsetY = 2; g.shadowOffsetX = 0; }
    A.draw(g, 'quest_paper_' + paper, 0, 0);
    g.shadowColor = 'transparent';
    if (x2) { const it = A.items['quest_paper_' + paper]; if (it && it.img) glowPaper(g, it.img, W, H, t, (h % 100) / 40); }
    A.draw(g, 'quest_stamp_' + q.type, W / 2 - 22, H * 0.3, { rot: (((h >>> 5) % 16) - 8) * Math.PI / 180, px: 0.5, py: 0.5 });
    g.drawImage(sealFor(q.g), W * 0.58, H * 0.66, 30, 30);
    g.restore();
    if (q.x2 && t !== 0 && n.st !== 'gone') sparkles(g, n, x, y, sc);   // 별가루 (still 모드·사라지는 중에는 생략)
  }
  function drawEmptySlot(g, slot) { // 빈 칸: 핀 자국
    g.fillStyle = 'rgba(90,55,30,.5)'; g.beginPath(); g.arc(slot.x, slot.y - 12, 1.8, 0, 7); g.fill();
  }

  // ---------- 테이블 ----------
  let lastTables = '';
  // 2026-11-12 자유 배치: 테이블·장식은 저장 데이터의 s.place.items (game_core.js). 앉을 자리는 놓인 테이블 기준
  const tablesOf = s => (s.place ? s.place.items.filter(it => it.id === 'table').map(it => [it.gx, it.gy]) : []);
  function floorImg(g, key, gx, gy) { // 바닥 칸 (gx,gy) 위의 가구. 2배 크기로 저장된 그림을 0.5배로, 칸 가운데·앞 꼭짓점에 놓음
    const it = A.items[key]; if (!it || !it.img) return { z: -1e9, f: () => {} };
    const a = I.P(gx + .5, gy + .5), b = I.P(gx + 1, gy + 1), w = it.img.width / 2, h = it.img.height / 2;
    return { z: b[1], box: [a[0] - w / 2, b[1] - h, w, h], f: () => { g.drawImage(it.img, a[0] - w / 2, b[1] - h, w, h); } };
  }
  // 놓인 물건 하나를 그리는 조각들 (테이블 세트 = 의자 2 + 테이블, 바닥 장식, 벽 장식, 벽난로)
  function wallImg(g, key, wall, i, onFloor) {   // 벽 칸 i 의 가운데에 붙임. 그림은 왼쪽 벽 기준 → 오른쪽 벽이면 좌우반전
    const it = A.items[key]; if (!it || !it.img) return { z: -1e9, f: () => {} };
    const a = wall === 'L' ? I.P(0, i + .5) : I.P(i + .5, 0), w = it.img.width / 2, h = it.img.height / 2, lift = onFloor ? -6 : 70;
    return { z: a[1] - (onFloor ? 0 : 400), box: [a[0] - w / 2, a[1] - lift - h, w, h], f: () => { g.save(); g.translate(a[0], a[1] - lift); if (wall === 'R') g.scale(-1, 1); g.drawImage(it.img, -w / 2, -h, w, h); g.restore(); } };
  }
  function placedDrawables(g, it, pairImg) {
    const d = (root.GuildGame.DECO_BY || {})[it.id]; if (!d) return [];
    if (d.kind === 'table') { const tb = floorImg(g, 'iso_table', it.gx, it.gy); tb.z += 0.5; return [floorImg(g, 'iso_chair_l', it.gx - 1, it.gy), floorImg(g, 'iso_chair_r', it.gx, it.gy - 1), tb]; }
    if (d.kind === 'wall' || d.kind === 'fire') return [wallImg(g, d.img, it.wall, it.i, d.kind === 'fire')];
    if (d.kind === 'fac') return [facBlock(g, d, it.gx, it.gy)];   // 2026-12-01 화-16: 시설 셋 — 그림이 없어 색이 다른 받침과 이름표 [임시]
    if (d.f2 || (it.id === 'dummy' && f2On())) return [f2Block(g, it, d)];   /* 113절 나-2: 훈련 시설 — 그림이 나오기 전에는 허수아비 그림 + 능력의 글자 · 낡음 / 멈춤은 어둡게 · 쓰는 동안 위에 작은 막대 [임시] */
    if (it.id === 'dummy') return [dummyBlock(g, it.gx, it.gy)];   // 2026-12-01 화-27: 훈련 허수아비 — 그림이 없어 말뚝과 이름표 [임시] · 수행 중인 사람의 이름을 그 옆에
    return [floorImg(g, pairImg || d.img, it.gx, it.gy)];   // 5-15: 짝이 된 장식은 짝의 그림
  }
  function tagAt(g, txt, x, y, px) { g.font = `700 ${px}px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(txt).width + 14, h = px + 8; g.fillStyle = 'rgba(46,32,18,.88)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 6); g.fill(); g.fillStyle = '#fff3dc'; g.fillText(txt, x, y); }
  const f2On = () => { const G = root.GuildGame, S = root.Director && root.Director.s; return !!(G && G.F2ON && S && G.F2ON(S)); };
  function f2Block(g, it, d) {
    const key = A.items[it.id] && A.items[it.id].img ? it.id : 'deco_dummy', o = (A.items[key] || {}).img ? floorImg(g, key, it.gx, it.gy) : dummyBlock(g, it.gx, it.gy), f0 = o.f, bx = o.box;   // 그림을 못 읽은 판은 지금의 말뚝 그림   // assets/deco/tr_str.png 따위가 들어오면 그것을 씀(manifest에 이름이 있을 때)
    o.f = () => { if (!g) return; const G = root.GuildGame, S = root.Director && root.Director.s, F = S && G.f2Of ? G.f2Of(S) : null, st = F ? (F.st[it.id] || 0) : 0;
      g.save(); if (st) g.filter = st >= 2 ? 'brightness(0.45) saturate(0.4)' : 'brightness(0.72)'; f0(); g.restore();
      const cx = bx[0] + bx[2] / 2, lab = d.stat != null ? ['힘', '민첩', '지력', '정신', '기교'][d.stat] : '주력';
      if (key !== it.id || it.id === 'dummy') tagAt(g, lab, cx, bx[1] + bx[3] + 6, 13);   /* 118-2: 제 그림이 뜨면 능력의 글자는 뗌(그림을 못 읽은 판 · 허수아비는 그대로) */
      if (st >= 2) tagAt(g, '멈춤', cx, bx[1] + bx[3] * 0.45, 14);
      const b = F && F.busy[it.uid]; if (b && S.tick >= (b.t0 != null ? b.t0 : 0) && S.tick < b.until) { const n = (S.cfg.fac2 && S.cfg.fac2.useBeats) || 3, k = Math.max(0, Math.min(1, 1 - (b.until - S.tick - ((root.Director && root.Director.bf) || 0)) / n)), w = 54, x = cx - w / 2, y = bx[1] - 10;
        g.fillStyle = 'rgba(30,20,10,.8)'; g.fillRect(x - 1, y - 1, w + 2, 8); g.fillStyle = '#e8b44a'; g.fillRect(x, y, w * k, 6); } };
    return o;
  }
  function dummyBlock(g, gx, gy) {   // [임시] 한 칸 · 말뚝 + 가로대 + 짚 머리 · 수행 중인 사람 이름 (화-27 ③ 「허수아비 옆」)
    const im = (A.items.deco_dummy || {}).img;
    if (im) { const o = floorImg(g, 'deco_dummy', gx, gy), f0 = o.f, bx = o.box; o.f = () => { if (!g) return; f0(); const S = root.Director && root.Director.s, who = S ? S.advs.filter(a => a.alive && a.train).map(a => a.name) : []; tagAt(g, who.length ? `수행 중: ${who.join(' · ')} [임시]` : '훈련 허수아비 [임시]', bx[0] + bx[2] / 2, bx[1] - 12, 14); }; return o; }   // 5-15: 그림 · 이름표는 그대로
    const P = I.P(gx + 0.5, gy + 0.5), x = P[0], y = P[1], H = 92, box = [x - 30, y - H - 10, 60, H + 14];
    return { z: y, box, f: () => { if (!g) return; g.save();
      g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.ellipse(x, y + 2, 22, 8, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7a5230'; g.fillRect(x - 4, y - H + 18, 8, H - 18); g.fillRect(x - 28, y - H + 40, 56, 7);
      g.fillStyle = '#d9b860'; g.strokeStyle = '#7a5a20'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - H + 16, 14, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#b8483a'; g.fillRect(x - 13, y - H + 44, 26, 22);
      const S = root.Director && root.Director.s, who = S ? S.advs.filter(a => a.alive && a.train).map(a => a.name) : [], txt = who.length ? `수행 중: ${who.join(' · ')} [임시]` : '훈련 허수아비 [임시]';
      g.font = '700 14px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(txt).width + 14;
      g.fillStyle = 'rgba(46,32,18,.88)'; g.beginPath(); g.roundRect(x - w / 2, y - H - 20, w, 22, 6); g.fill(); g.fillStyle = '#fff3dc'; g.fillText(txt, x, y - H - 9);
      g.restore(); } };
  }
  const FAC_COL = { fac_forge: ['#8a5a36', '#c98a52'], fac_herb: ['#3f6a3a', '#7fb06e'], fac_seer: ['#4b3a78', '#9a86d0'] };
  function facBlock(g, d, gx, gy) {   // 2 × 2 칸의 마름모 받침 + 이름표 [임시]
    const P = [I.P(gx, gy), I.P(gx + 2, gy), I.P(gx + 2, gy + 2), I.P(gx, gy + 2)], H = 34, c = FAC_COL[d.id] || ['#6b5a44', '#b09a7a'];
    const xs = P.map(p => p[0]), ys = P.map(p => p[1]), box = [Math.min(...xs), Math.min(...ys) - H, Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys) + H];
    const fi = A.items[d.id], im = fi && fi.img;
    if (im) { const w = im.width / 2, h = im.height / 2, cx = (P[0][0] + P[2][0]) / 2, by = P[2][1] + 4, bx = [cx - w / 2, by - h, w, h];   // 5-15: 그림 — 가운데 · 앞 꼭짓점에 바닥을 맞춤 · 이름표는 그대로(그림 위)
      return { z: P[2][1], box: bx, f: () => { if (!g) return; g.drawImage(im, bx[0], bx[1], w, h); const Gm = root.GuildGame, S = root.Director && root.Director.s, lv = Gm && Gm.facLv && S ? Gm.facLv(S, d.id) : 1; tagAt(g, `${d.name} Lv ${lv} [임시]`, cx, bx[1] - 4, 16); } }; }
    return { z: P[2][1], box, f: () => { if (!g) return; g.save();
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1] + 4) : g.moveTo(p[0], p[1] + 4)); g.closePath(); g.fill();
      g.fillStyle = c[0]; g.beginPath(); g.moveTo(P[3][0], P[3][1]); g.lineTo(P[2][0], P[2][1]); g.lineTo(P[1][0], P[1][1]); g.lineTo(P[1][0], P[1][1] - H); g.lineTo(P[2][0], P[2][1] - H); g.lineTo(P[3][0], P[3][1] - H); g.closePath(); g.fill();
      g.fillStyle = c[1]; g.strokeStyle = 'rgba(40,24,10,.6)'; g.lineWidth = 2; g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1] - H) : g.moveTo(p[0], p[1] - H)); g.closePath(); g.fill(); g.stroke();
      const Gm = root.GuildGame, S = root.Director && root.Director.s, lv = Gm && Gm.facLv && S ? Gm.facLv(S, d.id) : 1, cx = (P[0][0] + P[2][0]) / 2, cy = (P[0][1] + P[2][1]) / 2 - H - 4, txt = `${d.name} Lv ${lv} [임시]`;   // 화-20: 그림은 그대로 · 이름표에 레벨
      g.font = '700 16px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(txt).width + 16;
      g.fillStyle = 'rgba(46,32,18,.88)'; g.beginPath(); g.roundRect(cx - w / 2, cy - 12, w, 24, 6); g.fill(); g.fillStyle = '#fff3dc'; g.fillText(txt, cx, cy);
      g.restore(); } };
  }
  function emptyTable(g, c) {
    g.save(); g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,243,214,.55)'; g.lineWidth = 3;
    g.beginPath(); g.ellipse(c[0], c[1] + 8, 52, 24, 0, 0, 7); g.stroke(); g.restore();
  }

  // ---------- 롤오버 빛 · 시설 클릭 영역 (2026-11-12, docs/design/guild_interior.md 10-8) ----------
  // 배경 그림에 그려진 시설은 윤곽선(화면 1920×1080 좌표)으로, 따로 그리는 접수대·놓인 물건은 그림 모양(그림자 번짐)으로 빛남
  // 시설 조각 (2026-11-12): 원본 배경(bg.jpg · 문이 열린 bg_open.jpg)에서 윤곽선대로 오려 낸 PNG(assets/lobby_iso/hot/). 빛은 조각 모양을 따라, 클릭 판정은 같은 윤곽선으로
  // 윤곽선은 4배 확대로 따라 그린 화면 좌표. 조각 위치 at = [x, y] (조각 그림 왼쪽 위)
  const FAC_HOT = [
    { id: '게시판', img: 'hot_board', at: [504, 256], poly: [[505, 363.3], [515, 359.3], [532.7, 360.5], [621, 327.5], [624, 318], [630, 311], [646, 309], [655, 310], [661, 313.5], [749.5, 279.5], [750, 262], [753, 258], [766.7, 256.7], [776.7, 262.7], [775.3, 401.7], [779, 404], [779, 425.7], [764, 430.7], [756.7, 428.3], [536.7, 522.7], [535.3, 532.7], [510, 534], [504.7, 530]] },
    { id: '주점', img: 'hot_bar', at: [245, 484], poly: [[246, 661.7], [247.3, 656], [260.7, 652.7], [260.7, 580.7], [271.7, 575.3], [284, 580], [286.7, 572], [301.7, 568], [318.7, 563.3], [328, 557.3], [329.3, 550], [341.7, 547.3], [351.3, 552.7], [353.3, 543.3], [355.3, 536.7], [366.7, 532.7], [380, 529.3], [392.7, 523.3], [400, 520], [413.3, 514.7], [423.3, 511.3], [430.7, 506.7], [443.3, 501.3], [447.3, 496.7], [453.3, 499.3], [460.7, 493.3], [470, 489.3], [477.3, 490.7], [480.7, 486.7], [488.7, 484.7], [496.7, 489.3], [497.3, 520], [494, 536.7], [510, 534.3], [526.7, 541.3], [528, 565.3], [539.3, 564], [551.7, 558.3], [568.7, 563.3], [570.3, 580], [570.7, 635], [553.3, 646], [341.7, 749.3], [323.3, 750.3], [310.7, 738.7], [250, 705], [246, 700]] },
    { id: '판매창구', img: 'hot_sale', at: [1173, 736], poly: [[1174, 818], [1268.2, 782.8], [1270, 781.5], [1276.8, 756.5], [1279, 754], [1297, 738.5], [1299, 736.5], [1302, 737.5], [1304, 740.5], [1318, 738.5], [1321, 740], [1319.5, 745], [1325, 762.5], [1329, 769.5], [1332, 753], [1340, 749.5], [1361.2, 747.5], [1365, 749], [1380, 746], [1393.8, 750.8], [1397, 755.5], [1396.5, 792], [1401.2, 795], [1407, 797.5], [1409, 801.2], [1408.5, 834.5], [1403, 839], [1391.5, 840.5], [1390.5, 848], [1257.5, 917.5], [1247.5, 920.5], [1239.5, 921.5], [1235.8, 919], [1178.8, 892], [1176, 878], [1177.5, 831.2], [1173.8, 821]] },
    { id: '집무실', img: 'hot_doorL', at: [825, 199], poly: [[826, 420], [826, 271.7], [832.3, 246], [845.7, 223.3], [864.3, 205.3], [868.3, 200], [896.7, 200], [901, 204], [916.7, 216.7], [926.7, 231.3], [932.3, 247.3], [934.3, 270], [936.7, 277.3], [936.7, 380], [915, 387.3], [850, 423.3], [827.7, 424]],
      open: { img: 'hot_doorL_open', at: [825, 199], poly: [[826, 420], [826, 271.7], [832.3, 246], [845.7, 223.3], [864.3, 205.3], [868.3, 200], [896.7, 200], [901, 204], [916.7, 216.7], [926.7, 231.3], [931.7, 246.7], [935.7, 256.7], [941, 267.3], [941, 390], [925, 403.3], [851.7, 423.3], [827.7, 424]] } },
    { id: '관리소', img: 'hot_doorR', at: [985, 199], poly: [[985.7, 386], [989, 381.7], [989, 258.3], [993.7, 240], [1003.7, 220.7], [1022.3, 204], [1026.7, 199.3], [1056.7, 199.3], [1061, 204], [1076.7, 217.3], [1087.7, 232], [1095.7, 248.7], [1099.3, 266], [1099.7, 423.3], [1075, 425.3], [1008.3, 390]],
      open: { img: 'hot_doorR_open', at: [986, 199], poly: [[988.3, 403.3], [987, 258.3], [990.7, 240], [1002.3, 220.7], [1022.3, 204], [1026.7, 199.3], [1056.7, 199.3], [1061, 204], [1076.7, 217.3], [1087.7, 232], [1095.7, 248.7], [1099.3, 266], [1099.7, 423.3], [1075, 425.3], [1020, 403.3], [1001.7, 406.7]] } }
  ];
  const hotOf = (s, F) => (F.open && s && s.built && s.built[F.id] ? F.open : F);   // 지은 문은 열린 그림
  const COUNTER_BOX = () => { const it = A.items.iso_counter; return [I.COUNTER_AT[0], I.COUNTER_AT[1], (it && it.w) || 320, (it && it.h) || 220]; };
  const glowA = t => .75 + .25 * Math.sin(t * 4);
  // 그림 모양을 따라 금빛 번짐. 강하게(기본, 2026-11-12 사용자 요청): 7겹(가는 테두리 3 → 넓은 번짐 40) + 그림 자체를 15% 밝힘. 약하게(주점): 예전 5겹
  const GLOW_STRONG = [3, 3, 6, 10, 16, 24, 40], GLOW_SOFT = [4, 4, 10, 18, 30];
  function pairOn(s, it) { const Gm = root.GuildGame; if (!Gm || !Gm.decoForm || !s.pairs) return false; const f = Gm.decoForm(s, it); return !!f && s.pairs[f] != null; }
  function pairKey(s, it) { const Gm = root.GuildGame, f = Gm.decoForm(s, it), F = f && Gm.FORM && Gm.FORM[f], k = F && F.from === it.id ? 'deco_' + F.from + '_pair' : null; return k && A.items[k] && A.items[k].img ? k : (F && F.from !== it.id ? 'skip' : null); }   // 5-15: 짝을 이룬 쪽(from)은 짝의 그림 · 짝이 되어 준 쪽은 그대로
  function tintWrap(g, f) { return () => { g.save(); g.shadowColor = 'rgba(120,230,150,.95)'; for (const bl of [3, 6]) { g.shadowBlur = bl; f(); } g.restore(); }; }   // [임시] 짝의 테두리 색
  function glowWrap(g, t, f, soft) {
    return () => {
      g.save(); g.shadowColor = `rgba(255,214,90,${soft ? glowA(t).toFixed(3) : (.85 + .15 * Math.sin(t * 4)).toFixed(3)})`;
      for (const bl of soft ? GLOW_SOFT : GLOW_STRONG) { g.shadowBlur = bl; f(); }
      g.restore();
      if (!soft) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .15; f(); g.restore(); }
    };
  }
  // ---------- 업그레이드 · 건설 · 놓기 연출 (2026-11-12, guild_interior.md 10-11) ----------
  // Lobby.fxUpgrade(시설) 약 1.2초 / Lobby.fxBuild(시설) 약 1.6초 / Lobby.fxPoof(x, y) 약 0.4초. 시간은 그리기 시간 t(초) 기준
  const FX = [];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  function facBox(s, id) {   // 시설 그림 [그림, x, y, w, h] (접수대는 별도 그림, 나머지는 조각)
    if (id === '접수대') { const it = A.items.iso_counter; return [it && it.img, I.COUNTER_AT[0], I.COUNTER_AT[1], (it && it.w) || 320, (it && it.h) || 220]; }
    const F = FAC_HOT.find(x => x.id === id); if (!F) return null;
    const H = hotOf(s, F), it = A.items[H.img]; return [it && it.img, H.at[0], H.at[1], it ? it.w : 100, it ? it.h : 100];
  }
  function fxUpgrade(id) { FX.push({ k: 'up', id, t0: null, parts: Array.from({ length: 18 }, () => ({ x: rnd(-.5, .5), vy: rnd(140, 260), d: rnd(.0, .35), r: rnd(2, 4.5) })) }); }
  function fxBuild(id) { FX.push({ k: 'build', id, t0: null, dust: Array.from({ length: 14 }, () => ({ a: rnd(0, 6.283), v: rnd(50, 130), r: rnd(14, 30) })) }); }
  function fxPoof(x, y) { FX.push({ k: 'poof', x, y, t0: null, dust: Array.from({ length: 8 }, (_, i) => ({ a: i / 8 * 6.283 + rnd(-.3, .3), v: rnd(45, 80), r: rnd(10, 17) })) }); }
  const FX_LEN = { up: 1.2, build: 1.6, poof: .45 };
  function fxShake(t) {
    for (const f of FX) if (f.k === 'build' && f.t0 != null) { const e = t - f.t0; if (e < .9) { const hit = (e % .3) / .3; if (hit > .45 && hit < .6) return [rnd(-3, 3), rnd(-2, 2)]; } }
    return null;
  }
  function floatText(g, txt, x, y, e, dur) {   // 위로 떠오르며 사라지는 한글 글자
    const p = e / dur, a = p < .15 ? p / .15 : p > .7 ? (1 - p) / .3 : 1;
    g.save(); g.globalAlpha = Math.max(0, a); g.font = '800 34px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.lineJoin = 'round';
    const yy = y - 60 * ease(p); g.lineWidth = 7; g.strokeStyle = '#4a2a10'; g.strokeText(txt, x, yy); g.fillStyle = '#ffe17a'; g.fillText(txt, x, yy);
    g.restore();
  }
  function dustPuff(g, x, y, list, e, dur, col) {
    const p = Math.min(1, e / dur);
    for (const d of list) { const rr = d.r * (.6 + .8 * ease(p)), dx = Math.cos(d.a) * d.v * ease(p), dy = Math.sin(d.a) * d.v * .45 * ease(p);
      g.beginPath(); g.arc(x + dx, y + dy - 6 * p, rr, 0, 6.283); g.fillStyle = `rgba(${col},${(.75 * (1 - p)).toFixed(3)})`; g.fill(); }
  }
  function fxDraw(g, s, t, layer) {
    Lobby.fxT = t;   // 확인용 (연출 장면을 멈춰 찍을 때)
    for (let i = FX.length - 1; i >= 0; i--) {
      const f = FX[i]; if (f.t0 == null) f.t0 = t;
      const e = t - f.t0; if (e > FX_LEN[f.k]) { if (layer === 'post') FX.splice(i, 1); continue; }
      if (f.k === 'poof') { if (layer === 'post') dustPuff(g, f.x, f.y, f.dust, e, FX_LEN.poof, '214,190,150'); continue; }
      const B = facBox(s, f.id); if (!B) continue;
      const [img, x, y, w, h] = B, cx = x + w / 2, by = y + h;
      if (f.k === 'up') {
        if (layer === 'pre' && img && e < .45) {   // 번쩍이며 1.08배로 튐
          const sc = 1 + .08 * Math.sin(Math.min(1, e / .35) * Math.PI), fl = Math.max(0, 1 - e / .45);
          g.save(); g.translate(cx, by); g.scale(sc, sc); g.drawImage(img, -w / 2, -h, w, h);
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55 * fl; g.drawImage(img, -w / 2, -h, w, h); g.restore();
        }
        if (layer === 'post') {
          const p = e / FX_LEN.up, colA = (p < .2 ? p / .2 : 1 - (p - .2) / .8) * .5;   // 빛기둥
          if (colA > 0) {   // 가장자리가 부드러운 세로 타원 빛기둥
            const R = w * .34, H2 = (h + 150) / 2, my = by - H2;
            g.save(); g.globalCompositeOperation = 'lighter'; g.translate(cx, my); g.scale(1, H2 / R);
            const gr = g.createRadialGradient(0, 0, 0, 0, 0, R); gr.addColorStop(0, `rgba(255,224,120,${colA.toFixed(3)})`); gr.addColorStop(.6, `rgba(255,214,100,${(colA * .45).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,210,100,0)');
            g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R, 0, 6.283); g.fill(); g.restore(); }
          for (const q of f.parts) { const ee = e - q.d; if (ee < 0 || ee > .9) continue; const a = 1 - ee / .9;   // 반짝이
            g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(255,236,150,${a.toFixed(3)})`; g.beginPath(); g.arc(cx + q.x * w * .8, by - 20 - q.vy * ee, q.r, 0, 6.283); g.fill(); g.restore(); }
          floatText(g, '★ 업그레이드!', cx, y - 10, e, FX_LEN.up);
        }
        continue;
      }
      if (f.k === 'build') {
        const open = f.id === '집무실' || f.id === '관리소';
        if (layer === 'pre' && open) {   // 열린 문 위에 닫힌 문 조각을 덮었다가 0.9~1.3초에 걷어 냄
          const F = FAC_HOT.find(x => x.id === f.id), it = F && A.items[F.img], a = e < .9 ? 1 : Math.max(0, 1 - (e - .9) / .4);
          if (it && it.img && a > 0) { g.save(); g.globalAlpha = a; g.drawImage(it.img, F.at[0], F.at[1]); g.restore(); }
        }
        if (layer === 'post') {
          const hm = A.items.ui_install;
          if (e < .9 && hm && hm.img) {   // 망치 3번 내려치기
            const k = (e % .3) / .3, ang = k < .5 ? -.9 + 1.2 * (k / .5) : .3 - 1.2 * ((k - .5) / .5);
            g.save(); g.translate(cx + 30, by - h * .45); g.rotate(ang); g.drawImage(hm.img, -10, -78, 84, 84); g.restore();
            if (k > .45 && k < .75) for (let j = 0; j < 6; j++) { const a2 = j / 6 * 6.283 + e * 9, rr = 10 + 22 * ((k - .45) / .3);   // 불꽃
              g.fillStyle = 'rgba(255,214,90,.9)'; g.beginPath(); g.arc(cx + 2 + Math.cos(a2) * rr, by - h * .3 + Math.sin(a2) * rr * .6, 2.5, 0, 6.283); g.fill(); }
            dustPuff(g, cx, by - 8, f.dust.slice(0, 5), (e % .3), .3, '190,160,120');
          }
          if (e > .8 && e < 1.5) dustPuff(g, cx, by - 10, f.dust, e - .8, .7, '210,185,150');   // 큰 먼지 구름
          if (e > 1.0) { const a = Math.min(1, (e - 1.0) / .2) * (1 - Math.max(0, (e - 1.3) / .3));   // 문에서 새어 나오는 빛
            const gr = g.createRadialGradient(cx, by - h * .45, 6, cx, by - h * .45, h * .6); gr.addColorStop(0, `rgba(255,220,130,${(.5 * a).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,220,130,0)');
            g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.fillRect(cx - h, by - h * 1.1, h * 2, h * 1.3); g.restore(); }
          if (e > 1.0) floatText(g, '건설 완료!', cx, y - 10, e - 1.0, .6);
        }
      }
    }
  }
  // 길게 누르기 원 게이지: 어두운 바탕 원 + 금빛 호가 0 → 360° 차오름
  function pressRing(g, P) {
    const r = 26; g.save(); g.lineCap = 'round';
    g.beginPath(); g.arc(P.x, P.y, r, 0, 6.2832); g.fillStyle = 'rgba(40,24,10,.45)'; g.fill();
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.25)'; g.stroke();
    g.beginPath(); g.arc(P.x, P.y, r, -Math.PI / 2, -Math.PI / 2 + 6.2832 * P.p); g.strokeStyle = '#ffd25a'; g.shadowColor = 'rgba(255,200,80,.9)'; g.shadowBlur = 10; g.stroke();
    g.restore();
  }
  function facGlow(g, s, id, t) {
    const F = FAC_HOT.find(x => x.id === id); if (!F) return;
    const H = hotOf(s, F), it = A.items[H.img];
    if (it && it.img) { glowWrap(g, t, () => g.drawImage(it.img, H.at[0], H.at[1]), id === '주점')(); return; }   // 주점만 약하게   // 조각 모양을 따라 빛남
    g.save(); g.lineJoin = 'round'; g.beginPath(); H.poly.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();   // 조각을 못 읽으면 윤곽선
    g.shadowColor = `rgba(255,205,90,${glowA(t).toFixed(3)})`; g.shadowBlur = 18; g.strokeStyle = 'rgba(255,226,140,.9)'; g.lineWidth = 3; g.stroke();
    g.restore();
  }
  // 화면 (x,y)에 있는 것: 놓인 물건(가장 앞) → 접수대 → 배경 시설 순
  function hitAt(s, x, y) {
    const it = hitItem(s, x, y); if (it) return { kind: 'item', uid: it.uid, it };
    const b = COUNTER_BOX(); if (x >= b[0] + 20 && x <= b[0] + b[2] - 10 && y >= b[1] + 30 && y <= b[1] + b[3]) return { kind: 'fac', id: '접수대' };
    for (const F of FAC_HOT) if (inPoly([x, y], hotOf(s, F).poly)) return { kind: 'fac', id: F.id };
    return null;
  }

  // ---------- 배치 모드 (2026-11-12 C단계, docs/design/guild_interior.md 10-1) ----------
  // 칸 모양: 바닥 칸 (x,y) 네 꼭짓점, 벽 칸 i 는 바닥 선에서 위로 WALL_H 만큼 세운 사각형
  const WALL_H = 170, WALL_UP = 55;   // 벽 장식이 붙는 높이대(바닥선 위 55~225)만 칠함
  const cellPoly = (x, y) => [I.P(x, y), I.P(x + 1, y), I.P(x + 1, y + 1), I.P(x, y + 1)];
  const wallPoly = (w, i) => { const a = w === 'L' ? I.P(0, i) : I.P(i, 0), b = w === 'L' ? I.P(0, i + 1) : I.P(i + 1, 0); return [[a[0], a[1] - WALL_UP], [b[0], b[1] - WALL_UP], [b[0], b[1] - WALL_UP - WALL_H], [a[0], a[1] - WALL_UP - WALL_H]]; };
  function inPoly(pt, poly) { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; }
  // 화면 좌표 → 놓을 자리. 바닥 물건은 바닥 칸, 벽 물건은 가까운 벽 칸
  function pick(id, x, y) {
    const d = root.GuildGame.DECO_BY[id]; if (!d) return null;
    if (d.kind === 'wall' || d.kind === 'fire') {
      for (const w of ['L', 'R']) for (let i = 0; i < 14; i++) if (inPoly([x, y], wallPoly(w, i))) return { wall: w, i };
      return null;
    }
    for (let gy = 0; gy < 14; gy++) for (let gx = 0; gx < 14; gx++) if (inPoly([x, y], cellPoly(gx, gy))) return { gx, gy };
    return null;
  }
  // 놓인 물건 중 화면 (x,y)를 덮는 가장 앞 물건
  function hitItem(s, x, y) {
    let best = null, bz = -1e9;
    for (const it of (s.place ? s.place.items : [])) for (const o of placedDrawables(null, it)) {
      const b = o.box; if (b && x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3] && o.z > bz) { bz = o.z; best = it; }
    }
    return best;
  }
  const poly = (g, P, fill, line) => { g.beginPath(); P.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1; g.stroke(); } };
  // pm: { id, uid(옮길 때), at(놓을 자리), ok }. 칸 표시는 맨 아래, 미리보기는 앞뒤 정렬 묶음에 끼움
  function drawPlace(g, s, list, pm) {
    const Gm = root.GuildGame, d = Gm.DECO_BY[pm.id], G = Gm.lobbyGrid(); if (!d) return;
    const used = new Set(); for (const it of s.place.items) if (it.uid !== pm.uid) Gm.cellsOf(it.id, it).forEach(c => used.add(c));
    g.save();
    if (d.kind === 'wall' || d.kind === 'fire') {
      for (const w of ['L', 'R']) for (let i = 0; i < 14; i++) {
        const v = (w === 'L' ? G.wallL : G.wallR)[i], free = (d.kind === 'fire' ? v === 2 : v === 0) && !used.has(w + i);
        if (v === 1 && !free) continue;   // 처음부터 막힌 벽 칸은 표시하지 않음 (창문·문 등)
        poly(g, wallPoly(w, i), free ? 'rgba(80,200,90,.28)' : 'rgba(220,60,50,.28)', free ? 'rgba(80,200,90,.7)' : 'rgba(220,60,50,.6)');
      }
    } else {
      for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) {
        const free = G.floor[y][x] === 0 && !used.has(x + ',' + y);
        poly(g, cellPoly(x, y), free ? 'rgba(80,200,90,.22)' : 'rgba(220,60,50,.22)', free ? 'rgba(80,200,90,.5)' : 'rgba(220,60,50,.35)');
      }
    }
    if (pm.at && d.kind !== 'wall' && d.kind !== 'fire') for (const c of Gm.cellsOf(pm.id, pm.at)) {   // 차지할 칸 테두리
      const [x, y] = c.split(',').map(Number); if (x < 0 || y < 0 || x > 13 || y > 13) continue;
      poly(g, cellPoly(x, y), pm.ok ? 'rgba(80,200,90,.45)' : 'rgba(220,60,50,.5)', pm.ok ? '#3fbf55' : '#d8483c');
    }
    g.restore();
    if (!pm.at) return;
    for (const o of placedDrawables(g, Object.assign({ id: pm.id }, pm.at))) {
      const f = o.f; o.f = () => { g.save(); g.globalAlpha = pm.ok ? 0.85 : 0.6; if (!pm.ok) g.filter = 'grayscale(1) sepia(1) saturate(6) hue-rotate(-50deg) brightness(.9)'; f(); g.restore(); };
      list.push(o);
    }
  }

  const Lobby = { SLOTS, FILL, TABLES, Board, BT, layout, floorImg, wallImg, placedDrawables, pick, hitItem, hitAt, FAC_HOT, drawPlace, ghostUid: null, overlay: null, hover: null, nearHi: null, press: null, fxUpgrade, fxBuild, fxPoof, fxList: FX };
  Lobby.update = function (s, dt) {
    const tl = tablesOf(s), key = JSON.stringify(tl);
    if (key !== lastTables) { lastTables = key; root.Director.layout(tl); }
    Board.t += dt;
  };
  Lobby.draw = function (g, s, t, opt) {
    opt = opt || {};
    const shk = fxShake(t); if (shk) { g.save(); g.translate(shk[0], shk[1]); }   // 건설 망치질 때 살짝 흔들림
    const cap = root.GuildGame.boardCap(s);
    Board.sync(s, cap);
    // 1~3 벽·바닥·게시판
    // 접수대를 오려 낸 배경 (E급부터 문이 열린 그림). 계절·시간대 모듈이 준비되면 바깥을 계절에 맞춰 그리고, 없으면 일반 낮 그림 한 장
    if (!(root.LobbySky && root.LobbySky.draw(g, s, t, opt))) {   // 계절 모듈이 준비 전이면 배경 한 장 + 지은 시설 쪽 문만 열림 (2026-11-12)
      A.draw(g, 'iso_bg', 0, 0);
      const op = A.items.iso_bg_open, m = (s.built['집무실'] ? 1 : 0) | (s.built['관리소'] ? 2 : 0);
      if (op && op.img && m) for (const [bit, r] of [[1, [810, 180, 155, 268]], [2, [965, 180, 152, 268]]]) if (m & bit) g.drawImage(op.img, r[0] * op.img.width / 1920, r[1] * op.img.height / 1080, r[2] * op.img.width / 1920, r[3] * op.img.height / 1080, r[0], r[1], r[2], r[3]);
    }
    fxDraw(g, s, t, 'pre');   // 연출: 시설 번쩍임 · 닫힌 문 덮개 (의뢰서·모험가보다 뒤)
    if (Lobby.hover && Lobby.hover.kind === 'fac' && Lobby.hover.id !== '접수대') facGlow(g, s, Lobby.hover.id, t);   // 롤오버 빛: 의뢰서보다 먼저 그려 게시판 위 의뢰서가 가려지지 않게 (2026-11-12 A작업)
    // 4 의뢰서
    const usedSlots = new Set([...Board.notes.values()].map(n => n.slot));
    for (let i = 0; i < Math.min(cap, SLOTS.length); i++) if (!usedSlots.has(FILL[i])) drawEmptySlot(g, SLOTS[FILL[i]]);
    for (const n of [...Board.notes.values()].sort((a, b) => (a.st === 'taken') - (b.st === 'taken'))) if (n.st !== 'taken') drawNote(g, n, opt.still ? 0 : t);
    // 5 리나
    root.Lina.draw(g);
    // 6 접수대 (리나 앞)
    if (Lobby.hover && Lobby.hover.kind === 'fac' && Lobby.hover.id === '접수대') glowWrap(g, t, () => A.draw(g, 'iso_counter', I.COUNTER_AT[0], I.COUNTER_AT[1]))();
    else A.draw(g, 'iso_counter', I.COUNTER_AT[0], I.COUNTER_AT[1]);
    // 떼어 낸 쪽지는 리나 손으로 날아가므로 카운터보다 앞에 그림
    for (const n of Board.notes.values()) if (n.st === 'taken') drawNote(g, n, t);
    // 8 앞뒤 정렬 묶음
    const list = root.Director.drawables(g, t);
    for (const it of (s.place ? s.place.items : [])) {
      if (Lobby.ghostUid === it.uid) continue;   // 옮기는 중인 물건은 배치 모드가 따로 그림
      const hv = (Lobby.hover && Lobby.hover.kind === 'item' && Lobby.hover.uid === it.uid) || (Lobby.nearHi && Lobby.nearHi.has(it.uid));   // 화-23: 놓으려는 장식이 닿는 것도 빛
      const pf = !hv && pairOn(s, it), pk = pf ? pairKey(s, it) : null;   // 화-23 · 5-15: 찾은 짝 — 짝을 이룬 장식은 짝의 그림 (그림이 없으면 테두리 색 [임시])
      for (const o of placedDrawables(g, it, pk && pk !== 'skip' ? pk : null)) { if (hv) o.f = glowWrap(g, t, o.f); else if (pf && !pk) o.f = tintWrap(g, o.f); list.push(o); }
    }
    if (Lobby.overlay) Lobby.overlay(g, list);   // 배치 모드(격자·미리보기) — ui.js
        list.sort((a, b) => a.z - b.z).forEach(o => o.f());
    // 9 말풍선
    if (!document.body.classList.contains('bookOn')) root.Director.bubbles(g);   /* 114-5: 책이 열려 있는 동안 로비의 말풍선 · 명찰은 그리지 않음(책 그림이 없는 판에서 비쳐 보이던 것) */
    if (Lobby.press) pressRing(g, Lobby.press);   // 길게 누르기 게이지 (A작업)
    fxDraw(g, s, t, 'post');   // 연출: 빛기둥 · 반짝이 · 망치 · 먼지 · 글자 (맨 앞)
    if (opt.debug) debug(g);
    if (shk) g.restore();
  };
  function debug(g) { // 슬롯·자리·좌표 확인용
    g.save(); g.fillStyle = 'rgba(255,0,120,.9)'; g.font = '11px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center';
    SLOTS.forEach((sl, i) => { g.beginPath(); g.arc(sl.x, sl.y, 2, 0, 7); g.fill(); g.fillText(FILL.indexOf(i) + 1, sl.x, sl.y - 6); });
    g.strokeStyle = 'rgba(0,160,255,.8)'; g.fillStyle = 'rgba(0,160,255,.9)'; g.font = '16px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif';
    g.fillText('리나 자리', I.LINA_AT[0], I.LINA_AT[1] + 16); g.beginPath(); g.arc(I.CUST_AT[0], I.CUST_AT[1], 6, 0, 7); g.fill(); g.fillText('손님 자리', I.CUST_AT[0], I.CUST_AT[1] + 22);
    for (const st of root.Director.seats) { g.strokeStyle = st.by ? 'rgba(255,120,0,.9)' : 'rgba(0,200,120,.9)'; g.strokeRect(st.ap.x - 8, st.ap.y - 8, 16, 16); }
    g.restore();
  }
  root.Lobby = Lobby;
})(this);
