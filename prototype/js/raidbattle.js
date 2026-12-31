/* 199절 (2026-12-24 · 개발 1호 · 결정 42-615): 새 침공(raid,rt 1)의 화면 ② — 방어전 · 정비 창 · 결과 창
   - 싸움의 셈은 combat.js의 CB.RT(0.1초 박자) · 문은 game_core.js의 rtLive · rtLiveStep · rtLiveGo · rtLiveEnd. 이 파일은 그 셈을 박자마다 나아가게 하고 그리기만 함(같은 판이면 한 번에 셈한 것과 결과가 같음)
   - 틀(위 띠 · 속도 단추 · 창의 꼴)은 defense.js의 것을 빌림(Defense.kit) · 싸움터의 그림과 자리는 raidfield.js · 글은 모두 [임시 글] · 값은 [출발값] */
(function (root) {
  'use strict';
  const RB = { on: false, perf: { n: 0, sum: 0, max: 0 } }; let stage = null, getS = null, hooks = {}, cv = null, g = null, ui = null, st = null, raf = 0, last = 0;
  const Gm = root.GuildGame, VW = 1920, VH = 1080, FONT = '"MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif', ORD = ['첫째', '둘째', '셋째', '넷째'];
  const esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), fmt = n => Math.round(n).toLocaleString('ko-KR');
  const jo = (w, a, b) => { const c = (w || '').charCodeAt((w || '').length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b); };
  // ---------- 그림 ----------
  const CLS = ['warrior', 'archer', 'mage', 'cleric', 'rogue'], sexOf = a => (a.id % 2 ? 'm' : 'f');
  const SDATK = { warrior_m: 'attack_horiz', warrior_f: 'attack_slash', archer_m: 'attack_shoot', archer_f: 'attack_shoot', rogue_m: 'attack_stab', rogue_f: 'attack_stab', mage_m: 'attack_strike', mage_f: 'attack_strike', cleric_m: 'attack_bless', cleric_f: 'attack_bless' };
  /* [그림, 키, 오른쪽을 봄] — 있던 것(들개 34 · 늑대 40 · 박쥐 56 …)은 defense.js의 값 그대로 · 없던 것은 원정의 키를 같은 비로 줄임 · 우두머리는 그릴 때 1.25배 */
  const MON = { '들개': ['dog', 34], '늑대': ['wolf', 40], '멧돼지': ['boar', 40], '까치': ['magpie', 28], '돌슬라임': ['rock', 31], '박쥐': ['bat', 56], '슬라임': ['slime', 30], '망령': ['wraith', 56], '도적': ['thief', 48, 1], '고블린': ['goblin', 42], '산적': ['bandit', 52],
    '우두머리 늑대': ['wolf_alpha', 57], '숲의 흑곰': ['bear', 57], '엄니 대장': ['tuskchief', 53], '외눈 들개': ['oneeye', 40], '우두머리 박쥐': ['batboss', 56], '큰부리까마귀': ['crow', 52], '우두머리 망령': ['wraithboss', 56], '마석 슬라임': ['stoneslime', 56], '천 년 거북': ['oldturtle', 58], '산적 두목': ['banditboss', 50], '고블린 대장': ['goblinboss', 48], '그림자 도적': ['shadowthief', 57] };
  const IM = {}, im = src => { if (!IM[src]) { const i = new Image(); i.src = src; IM[src] = i; } return IM[src]; }, ready = i => i && i.complete && i.naturalWidth > 0;
  const advSheet = (k, a) => a === 'fall' ? { im: im('assets/expedition_sd/' + k + '_fall.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16, once: true }
    : a === 'attack' && SDATK[k] ? { im: im('assets/expedition_sd/' + k + '_' + SDATK[k] + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16 }
    : { im: im('assets/lobby_iso/chr/' + k + '_idle.webp'), fw: 160, fh: 200, cols: 12, n: 36, ax: 80, ay: 197, st: 129, fps: 12 };
  const monSheet = (k, act) => ({ im: im('assets/expedition_sd/mon_' + k + '_' + act + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: act === 'idle' ? 10 : 16, once: act === 'fall' });
  const BLK = new Map(), blackOf = i => { let c = BLK.get(i); if (!c) { c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d'); x.drawImage(i, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); BLK.set(i, c); } return c; };
  function blit(sh, t, x, y, h, flip, alpha, black) {
    if (!sh || !ready(sh.im)) return false; const sc = h / sh.st, f = sh.once ? Math.min(sh.n - 1, Math.floor(t * sh.fps)) : Math.floor(Math.max(0, t) * sh.fps) % sh.n;
    g.save(); g.globalAlpha = (alpha == null ? 1 : alpha) * (black ? 0.3 : 1); g.translate(Math.round(x), Math.round(y)); g.scale(flip ? -1 : 1, black ? 0.35 : 1);
    g.drawImage(black ? blackOf(sh.im) : sh.im, (f % sh.cols) * sh.fw, Math.floor(f / sh.cols) * sh.fh, sh.fw, sh.fh, -sh.ax * sc, -sh.ay * sc, sh.fw * sc, sh.fh * sc); g.restore(); return true; }
  // 원정의 닿는 자리 그림(assets/expedition/fx)을 빌림
  const FXN = ['slash_04', 'star_07', 'star_08', 'magic_05', 'whitePuff03', 'whitePuff08', 'arrow_streak'], FXC = {};
  function fxPic(n, col) { const key = n + '|' + (col || ''); if (FXC[key]) return FXC[key]; const i = im('assets/expedition/fx/' + n + '.png'); if (!ready(i)) return null; const k = Math.min(1, 128 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
    const q = c.getContext('2d'); q.drawImage(i, 0, 0, c.width, c.height); if (col) { q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(i, 0, 0, c.width, c.height); } return (FXC[key] = c); }
  function fxDraw(n, col, x, y, size, al, rot) { const c = fxPic(n, col); if (!c || al <= 0) return; const s = size / Math.max(c.width, c.height); g.save(); g.globalAlpha = Math.min(1, al); g.translate(x, y); if (rot) g.rotate(rot); g.drawImage(c, -c.width * s / 2, -c.height * s / 2, c.width * s, c.height * s); g.restore(); }
  // ---------- 길 (그림의 px) ----------
  const F = () => root.RaidField, M = () => root.RaidField.MAPS[(st && st.b && st.b.mi) || 0], CM = () => M().core;   // 224절: 그 싸움의 맵
  function along(d) { const m = M(), D = m.dist, P = m.path; d = Math.max(0, Math.min(D[D.length - 1], d)); let k = 1; while (k < D.length - 1 && d > D[k]) k++; const a = P[k - 1], b = P[k], L = D[k] - D[k - 1], w = (d - D[k - 1]) / L, a2 = P[Math.max(0, k - 2)], b2 = P[Math.min(P.length - 1, k + 1)], tx = b2[0] - a2[0], ty = b2[1] - a2[1], n = Math.hypot(tx, ty) || 1; return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, tx / n, ty / n]; }
  const nearD = p => { const m = M(); let k = 0, e = 1e9; m.path.forEach((q, i) => { const h = Math.hypot(q[0] - p[0], q[1] - p[1]); if (h < e) { e = h; k = i; } }); return m.dist[k]; };
  const off = (q, lat) => [q[0] - q[3] * lat, q[1] + q[2] * lat, q[2]];   // 길을 가로질러 lat만큼
  const LAT = [-11, 11, -33, 33], LATB = [-15, 15, -45, 45], BARAX = [0.842, -0.539] /* 뒤집은 방책이 뻗은 쪽 — 뒤집지 않는 맵(224절)에서는 세로만 반대(BARAX[1] × barK) */, hash = i => { const x = Math.sin((i + 1) * 12.9898) * 43758.5453; return x - Math.floor(x); };
  // ---------- 나-3. 방어선에 서는 법: 앞줄 근접 · 뒷줄 원거리 · 가로로 셋까지 · 사람 사이 49 · 앞뒤 42 · 방어선의 좌표가 앞줄의 가운데 ----------
  const STAND = { gap: 49, row: 42, max: 3 };
  function stand(L, U, melee) {   // → Map(id → [x, y, flip])
    const F0 = U.filter(melee), B0 = U.filter(u => !melee(u)), o = new Map(), p = M().line[L], q = along(nearD(p)); while (F0.length > STAND.max) B0.unshift(F0.pop()); while (B0.length > STAND.max) F0.push(B0.pop());
    const ax = 0.874, ay = -0.486 * M().ln[L];   // 방어선을 긋는 방향(길을 가로지름 — 세 선이 그림에서 나란함)
    [F0, B0].forEach((A, r) => A.forEach((u, i) => { const c = (i - (A.length - 1) / 2) * STAND.gap; o.set(u.id, [p[0] + ax * c + q[2] * STAND.row * r, p[1] + ay * c + q[3] * STAND.row * r, q[2] > 0]); })); return o; }
  // ---------- 상태 ----------
  const now = () => st.t;
  function begin(s) {
    const b = Gm.rtLive(s), K = root.Defense && root.Defense.kit; if (!b || !K || RB.on) return false; const v = Gm.raidView(s), V = b.V;
    RB.on = true; root.Defense.on = true; F().use(b.mi); st = { b }; st = { s, b, t: 0, acc: 0, sp: 1, ph: 'play', foes: new Map(), dead: [], units: new Map(), nums: [], fx: [], ban: null, wi: -1, v, hold: 0, healT: 0, trapT: 0, lineD: M().line.map(nearD), wall: Gm.ftLv(s, 'ft_wall') > 0, prev: hooks.getSpeed ? hooks.getSpeed() : 1 }; if (hooks.setSpeed) hooks.setSpeed(0);
    if (root.UI.close) root.UI.close(); if (root.Town && root.Town.active) root.Town.close(); ui = K(); ui.querySelectorAll('.df-mini, .rb-next').forEach(e => e.remove()); { const n = document.createElement('div'); n.className = 'rb-next'; ui.appendChild(n); }
    if (!cv) { cv = document.createElement('canvas'); cv.id = 'rbCv'; cv.width = VW; cv.height = VH; cv.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:6'; stage.ui.appendChild(cv); g = cv.getContext('2d'); const sty = document.createElement('style'); sty.textContent = CSS; document.head.appendChild(sty); ui.addEventListener('click', onClick); }
    cv.style.display = 'block'; document.body.classList.add('invOn'); FXN.forEach(n => im('assets/expedition/fx/' + n + '.png'));
    const melee = u => V.reach[u.core] === 0; for (let L = 0; L < 3; L++) { const U = b.units.filter(u => u.L === L), P = stand(L, U, melee); for (const u of U) { const p = P.get(u.id); st.units.set(u.id, { u, x: p[0], y: p[1], flip: p[2], k: CLS[u.core] + '_' + sexOf(u.a || u), anim: 'idle', at0: 0, end: 0, flash: 0, glow: 0 }); } }
    for (const w of b.waves) for (const f of w.foes) { const m = MON[f.name] || ['wolf', 40]; ['idle', 'attack', 'fall'].forEach(a => monSheet(m[0], a)); }
    RB.perf = { n: 0, sum: 0, max: 0, peak: 0 }; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); F().tell(s, 'FT0044', 'rbStart'); return true;
  }
  function finish(drop) { const sp = st ? st.prev : 1; RB.on = false; root.Defense.on = false; st = null; cancelAnimationFrame(raf); document.body.classList.remove('invOn'); cv.style.display = 'none'; ui.style.display = 'none'; ui.querySelectorAll('.rb-next').forEach(e => e.remove()); if (hooks.setSpeed) hooks.setSpeed(sp || 1); if (root.UI.hud) root.UI.hud(); if (hooks.save && !drop) hooks.save(true); if (root.UI.dlgFlush) root.UI.dlgFlush(); }
  const banner = (t, sub, d) => { st.ban = { t, sub, t0: now(), t1: now() + (d || 2) }; };
  const num = (x, y, t, col, big) => { if (st.nums.length > 70) st.nums.shift(); st.nums.push({ x: x + Math.random() * 16 - 8, y, t, col, big, t0: now() }); };
  const fx = o => { if (st.fx.length < 90) st.fx.push(Object.assign({ t0: now() }, o)); };
  const waveTxt = (i, all) => { const w = (st.v.waves || [])[i] || {}, boss = !!w.boss; if (!w.name) return { nm: '정체 모를 적', tr: '' }; return { nm: w.name + (!boss && w.n != null ? ` ×${w.n}` : ''), tr: (w.tr || []).join(' · ') }; };
  const waveNm = i => i === st.b.waves.length - 1 ? '우두머리' : `${ORD[i]} 무리`;
  // ---------- 적의 자리 ----------
  function place() {   // 이 프레임의 보이는 자리(목표) — 걷는 적은 길의 폭 안에서 흩어지고, 싸우는 적은 선 앞에 네 줄로
    const b = st.b, frac = b.phase === 'hold' || b.done ? 0 : Math.min(1, st.acc / 0.1), row = CM().row;
    const X = CM(); X.seat(b);   // 203절 나: 막힌 적 · 싸우는 적의 자리는 규칙(combat.js)의 식 하나로 — 건물도 이 자리로 사거리를 잼
    for (const f of b.foes) { const o = st.foes.get(f.id); if (!o) continue; const wide = (hash(f.id) * 2 - 1) * 32; let p, lift = 0;
      if (f.fly && f.state === 'fly') { const u = Math.min(1, f.u + f.sp * 0.1 * frac / 56), A = M().sky[0], B = M().sky[1]; p = [A[0] + (B[0] - A[0]) * u + wide * 0.9, A[1] + (B[1] - A[1]) * u + wide * 0.3, 1]; lift = 46; }
      else if (f.state === 'dive') { p = off(along(st.lineD[2] + (M().dist[M().dist.length - 1] - st.lineD[2]) * Math.min(1, f.d / Math.max(1, CM().wall - CM().line[2]))), wide); lift = 46; }
      else if (f.state === 'fight') { p = off(along(X.frontS(f) - (f.fly ? 14 : 0)), f.boss ? 0 : LAT[f.vn % 4]); lift = f.fly ? 46 : 0; }
      else if (f.state === 'bar') { const q = along(X.frontS(f)), c = f.boss ? 0 /* 212절: 혼자 오는 우두머리는 방책의 가운데 앞 */ : LATB[f.vn % 4]; p = [q[0] + BARAX[0] * c, q[1] + BARAX[1] * M().barK * c, q[2]]; }   /* 203절 가: 넓어진 방책을 따라 늘어섬 */
      else { const d = f.s + f.sp * row * 0.1 * frac, left = CM().wall - d; p = off(along(d), f.boss ? 0 : wide * (st.wall ? Math.max(0.15, Math.min(1, left / 200)) : 1)); o.gate = st.wall && left < 70; }   /* 202절: 마을 방벽을 지었으면 문으로 모여 들어가고, 벽 뒤에 든 적은 벽에 가려짐(그림만) */   // 201절: 규칙의 거리 = 그림의 px
      o.tx = p[0]; o.ty = p[1]; o.dir = p[2]; o.lift = lift; o.f = f; o.mode = f.state;
      if (o.x == null) { o.x = p[0]; o.y = p[1]; } }
  }
  // ---------- 셈이 적어 준 일 → 연출 ----------
  function apply(e) {
    const fo = i => st.foes.get(i) || st.dead.find(o => o.id === i), ac = i => st.units.get(i);
    if (e.t === 'hit') { const o = fo(e.f), a = e.by != null ? ac(e.by) : null; if (!o) return; const y = o.y - o.lift - o.h * 0.5; o.flash = 0.18;
      if (a) { if (!a.u.down) { a.anim = 'attack'; a.at0 = now(); a.end = now() + 0.55; } const c = a.u.core; if (c === 1) fx({ k: 'arrow', x0: a.x, y0: a.y - 36, x1: o.x, y1: y, d: 0.16 }); else if (c === 2) fx({ k: 'pic', n: 'magic_05', col: '#c9a8ff', x: o.x, y, s: 44, d: 0.3 }); else if (c === 3) fx({ k: 'pic', n: 'star_08', col: '#ffe9a8', x: o.x, y, s: 34, d: 0.28 }); else fx({ k: 'pic', n: 'slash_04', col: '#fff6d8', x: o.x, y, s: 38, d: 0.2, r: Math.random() * 6 }); }
      if (e.src !== 'trap') num(o.x, y - 14, String(Math.max(1, Math.round(e.d))), e.c ? '#ffe36b' : typeof e.src === 'number' ? '#fff' : '#ffd9a0', e.c);
      if (e.die) { st.foes.delete(o.id); o.act = 'fall'; o.mt = 0; o.al = 1; st.dead.push(o); fx({ k: 'pic', n: 'whitePuff03', x: o.x, y: o.y - 8, s: 34, d: 0.4 }); } }
    else if (e.t === 'shot') { const o = fo(e.f), p = M().slots[e.B]; if (!o) return; if (e.id === 'tower') fx({ k: 'arrow', x0: p[0], y0: p[1] - 128, x1: o.x, y1: o.y - o.lift - o.h * 0.5, d: 0.2, big: 1 }); else { fx({ k: 'beam', x0: p[0], y0: p[1] - 104, x1: o.x, y1: o.y - o.lift - o.h * 0.5, d: 0.3 }); fx({ k: 'ring', x: o.x, y: o.y - 4, d: 0.5, r: 76 }); } }
    else if (e.t === 'hurt') { const a = ac(e.u), o = fo(e.f); if (o) { o.act = 'attack'; o.mt = 0; } if (a) { a.flash = 0.2; if (e.d >= 1) num(a.x, a.y - 66, '−' + Math.round(e.d), '#ff6b5b'); } }
    else if (e.t === 'miss') { const a = ac(e.u); if (a) num(a.x, a.y - 66, '피함', '#bfe3ff'); }
    else if (e.t === 'heal' || e.t === 'potion') { const a = ac(e.u); if (a) { a.glow = 0.5; num(a.x, a.y - 66, '+' + Math.round(e.d), '#7be08a'); } if (e.by != null && ac(e.by)) { const h = ac(e.by); h.anim = 'attack'; h.at0 = now(); h.end = now() + 0.55; } }
    else if (e.t === 'skill') { const a = ac(e.by), D = (Gm.SK2D || {})[e.k]; if (a && D) num(a.x, a.y - 84, D.n, '#bfe3ff'); }
    else if (e.t === 'down') { const a = ac(e.u); if (a) { a.anim = 'fall'; a.at0 = now(); } }
    else if (e.t === 'rise') { const a = ac(e.u); if (a) { a.anim = 'idle'; a.glow = 0.6; num(a.x, a.y - 66, '일어남!', '#9fe0a0'); } }
    else if (e.t === 'broken') banner(`${jo(Gm.RT_LINE[e.L], '이', '가')} 뚫렸습니다!`, e.L < 2 ? '남은 적이 다음 선으로 갑니다' : '남은 적이 마을로 갑니다', 2);
    else if (e.t === 'bar') banner('방책이 무너졌습니다!', '', 1.6);
    else if (e.t === 'town') { const p = M().wall; num(p[0], p[1] - 60, '마을 −' + e.d, '#ff9a8a', true); }
  }
  function sync() { const b = st.b; for (const f of b.foes) if (!st.foes.has(f.id)) { const m = MON[f.name] || ['wolf', 40]; st.foes.set(f.id, { id: f.id, f, sd: m, h: m[1] * (f.boss ? 1.25 : 1), boss: f.boss, fly: f.fly, mt: hash(f.id), act: 'idle', flash: 0, al: 0, x: null, y: null, lift: 0 }); }
    const live = new Set(b.foes.map(f => f.id)); for (const [id, o] of st.foes) if (!live.has(id)) { st.foes.delete(id); o.gone = true; o.al = 1; st.dead.push(o); } if (b.foes.length > RB.perf.peak) RB.perf.peak = b.foes.length; }
  // ---------- 고리 ----------
  function loop(ts) {
    if (!RB.on || !st) return; if (getS && getS() !== st.s) { finish(true); return; } /* 다른 저장을 불러옴 → 이 싸움을 버림(새 판은 첫 무리부터) */ const rdt = Math.min(0.1, (ts - last) / 1000), talk = document.getElementById('dlg').classList.contains('open') /* 대사가 보이는 동안만 멈춤(방어전 뒤로 미뤄 둔 대사는 기다리지 않음) */, dt = rdt * st.sp; last = ts; const b = st.b; st.rdt = rdt;
    if (st.ph === 'play' && !talk) { st.t += dt; st.acc += dt; let n = 0;
      while (st.acc >= 0.1 && n++ < 12 && !b.done && b.phase !== 'hold') { st.acc -= 0.1; Gm.rtLiveStep(st.s); sync(); place(); const L = b.log.splice(0); for (const e of L) apply(e); }
      if (b.wi !== st.wi) { st.wi = b.wi; const x = waveTxt(b.wi); banner(b.wi === b.waves.length - 1 ? '우두머리가 옵니다!' : `${ORD[b.wi]} 무리`, x.nm, 1.8); }
      if (b.done || b.phase === 'hold') { st.acc = 0; st.hold += rdt; if (st.hold > (b.done ? 1.4 : 0.9)) { st.hold = 0; if (b.done) result(); else { st.ph = 'prep'; prep(); F().tell(st.s, 'FT0045', 'rbPrep'); } } } }
    else st.t += rdt;
    place(); if (st.ph === 'play' && !talk && b.phase === 'wave') barHits(dt); const k = Math.min(1, dt * 9);
    for (const o of st.foes.values()) { if (o.x == null) continue; o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.al = Math.min(1, o.al + dt * 4); o.mt += dt; o.flash = Math.max(0, o.flash - dt); if (o.act === 'attack' && o.mt > 1) { o.act = 'idle'; o.mt = 0; } }
    for (const o of st.dead) { o.mt += dt; if (o.gone || o.mt > 0.7) o.al -= dt * 2.4; } st.dead = st.dead.filter(o => o.al > 0);
    for (const a of st.units.values()) { a.flash = Math.max(0, a.flash - dt); a.glow = Math.max(0, a.glow - dt); if (a.anim === 'attack' && now() > a.end) a.anim = a.u.down ? 'fall' : 'idle'; }
    if (st.ph === 'play' && !talk && b.phase === 'wave') bldFx(dt);
    st.nums = st.nums.filter(n => now() - n.t0 < 1.1); st.fx = st.fx.filter(o => now() - o.t0 < o.d);
    const t0 = performance.now(); draw(); const ms = performance.now() - t0; RB.perf.n++; RB.perf.sum += ms; if (ms > RB.perf.max) RB.perf.max = ms; (RB.perf.all = RB.perf.all || []).push([Math.round(ms * 100) / 100, st.foes.size]); if (RB.perf.all.length > 6000) RB.perf.all.shift();
    hud(); raf = requestAnimationFrame(loop);
  }
  /* 210절 거 (K-126 · 42-679): 방책 앞의 앞줄(rt,barFront 넷)과 우두머리가 1초에 한 번쯤 공격 동작 — 뒷줄은 서서 기다림. 치는 때에 방책이 조금 흔들리고 먼지가 남. 셈은 규칙(combat.js)이 하고 여기서는 그림만 */
  const BARHIT = { every: 1.2, at: 0.45, shake: 0.2, px: 2.4 };   // [출발값] 초 · 동작이 시작된 뒤 닿는 때 · 흔들리는 때 · 폭
  function barHits(dt) { const b = st.b, n = b.V.barFront > 0 ? b.V.barFront : 1e9, X = CM();
    for (const f of b.foes) { const o = st.foes.get(f.id); if (!o || o.x == null) continue; if (f.state !== 'bar' || !(f.boss || (f.vn || 0) < n) || b.bar <= 0) { o.bt = null; continue; }
      if (Math.hypot(o.tx - o.x, o.ty - o.y) > 14) continue;   // 아직 제자리로 걷는 중
      if (o.bt == null) o.bt = hash(f.id) * 0.8; const w = o.bt; o.bt += dt; if (w < BARHIT.every && o.bt >= BARHIT.every) { o.bt -= BARHIT.every; o.act = 'attack'; o.mt = 0; o.bh = 1; }
      if (o.bh && o.act === 'attack' && o.mt >= BARHIT.at) { o.bh = 0; st.barHit = st.t; const s0 = X.frontS(f), q = along(s0), r = along(s0 + 30), k = f.boss ? 1.3 : 0.9; fx({ k: 'pic', n: 'whitePuff08', col: '#d8c3a0', x: o.x + (r[0] - q[0]) * k, y: o.y + (r[1] - q[1]) * k - 14, s: f.boss ? 44 : 26, d: 0.35 }); } } }
  function bldFx(dt) {   // 늘 듣는 건물 둘: 치유소는 1초마다 고치는 선의 다친 사람에게 초록 빛 · 가시 함정은 밟는 적의 발밑에 먼지
    const b = st.b; st.healT += dt; st.trapT += dt;
    if (st.healT > 1) { st.healT = 0; for (const B of b.blds) if (B.id === 'heal') for (const a of st.units.values()) if (a.u.L === B.line && !a.u.down && a.u.hp < a.u.maxHp - 0.5) { a.glow = 0.5; fx({ k: 'pic', n: 'star_07', col: '#9dffb0', x: a.x, y: a.y - 40, s: 26, d: 0.5 }); } }
    if (st.trapT > 0.35) { st.trapT = 0; for (const B of b.blds) if (B.id === 'trap') { const A = b.foes.filter(f => !f.fly && CM().inB(B, f)); A.slice(0, 4).forEach(f => { const o = st.foes.get(f.id); if (o && o.x != null) { o.flash = 0.12; fx({ k: 'pic', n: 'whitePuff08', col: '#d8b98a', x: o.x, y: o.y - 3, s: 26, d: 0.35 }); } }); } }
  }
  // ---------- 그리기 ----------
  const oc = document.createElement('canvas'), og = oc.getContext('2d');
  function flipPic(i, x, y, w, h) { g.save(); g.translate(x + w, y); g.scale(-1, 1); g.drawImage(i, 0, 0, w, h); g.restore(); }   // 202절: 방책 · 방벽은 좌우로 뒤집음
  function bldPic(k, p, holes) {   // 나-6: 건물을 따로 그린 뒤 가려진 사람의 자리마다 둥글게 지움 — holes = [[x, y, 안, 밖]]
    const a = F().ART[k], i = im(F().src(a[0], st.s)); if (!ready(i)) return; const [x, y, w, h] = F().box(k, p); if (M().flip[k]) { flipPic(i, x, y, w, h); return; } if (!holes.length) { g.drawImage(i, x, y, w, h); return; }
    oc.width = Math.ceil(w); oc.height = Math.ceil(h); og.globalCompositeOperation = 'source-over'; og.drawImage(i, 0, 0, w, h); og.globalCompositeOperation = 'destination-out';
    for (const [hx, hy, r0, r1, left] of holes) { const q = og.createRadialGradient(hx - x, hy - y, r0, hx - x, hy - y, r1); q.addColorStop(0, `rgba(0,0,0,${1 - (left || PEEK.left)})`); q.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = q; og.beginPath(); og.arc(hx - x, hy - y, r1, 0, 7); og.fill(); }
    g.drawImage(oc, x, y); }
  const PEEK = { r: 40, fade: 16, left: 0.12, chest: 32 }; RB.PEEK = PEEK;
  function holesOf(k, p) { const a = F().ART[k], w = a[1] / 2, h = a[2] / 2, y0 = p[1] - h + a[3] / 2, o = [], R = PEEK.r + PEEK.fade; for (const u of st.units.values()) { const cx = u.x, cy = u.y - PEEK.chest; if (u.y < p[1] && Math.abs(cx - p[0]) < w / 2 + 20 && cy > y0 - 20 && cy < p[1]) o.push([cx, cy, PEEK.r, R]); }
    const H = F().holeOf(k, p), Z = F().HOLE; if (H) o.push([H[0], H[1], Z.r, Z.r + Z.fade, Z.left]); return o; }
  function gbar(x, y, w, k, col) { g.fillStyle = 'rgba(20,12,6,.7)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 7); g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 5); }
  const shade = (x, y, rx, ry, a) => { g.save(); g.globalAlpha = a; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fill(); g.restore(); };
  function draw() {
    const s = st.s, b = st.b, bg = im(F().src(M().img, s)); if (ready(bg)) { if (M().mir) flipPic(bg, 0, 0, VW, VH); else g.drawImage(bg, 0, 0, VW, VH); } else { g.fillStyle = '#7fa65a'; g.fillRect(0, 0, VW, VH); }
    const has = {}; for (const B of b.blds) has[B.slot] = B; const m = M();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,246,224,.6)'; m.slots.forEach((p, i) => { if (!has[i]) { g.beginPath(); g.ellipse(p[0], p[1], 34, 20, 0, 0, 7); g.stroke(); } });   // 나-4: 빈 건설 자리 = 옅은 테
    const L = []; for (const B of b.blds) { const p = m.slots[B.slot]; L.push({ y: p[1], d: () => bldPic(B.id, p, holesOf(B.id, p)) }); }
    { const lv = Gm.ftLv(s, 'ft_bar'), k = lv ? 'bar' : 'bar0', p0 = m.bar, sh = st.t - (st.barHit != null ? st.barHit : -9), p = b.bar > 0 && sh < BARHIT.shake ? [p0[0] + Math.sin(sh * 70) * BARHIT.px * (1 - sh / BARHIT.shake), p0[1]] : p0, i = im(`assets/defense/bar_broken${/winter/.test(F().src('bar_ok', s)) ? '_winter' : ''}.png`); L.push({ y: p[1], d: () => { if (b.bar > 0) bldPic(k, p, []); else if (ready(i)) { const z = F().SC.broken, q = [i, p[0] - 46 * z, p[1] - 61 * z, 92 * z, 85.5 * z]; if (m.flip.bar) flipPic(...q); else g.drawImage(...q); } } }); if (Gm.ftLv(s, 'ft_wall')) L.push({ y: m.wall[1], d: () => bldPic('wall', m.wall, []) }); }
    for (const o of [...st.dead, ...st.foes.values()]) if (o.x != null) L.push({ y: o.gate ? Math.min(o.y, m.wall[1] - 1) : o.y, d: () => drawFoe(o) }); for (const a of st.units.values()) L.push({ y: a.y, d: () => drawUnit(a) });
    L.sort((p, q) => p.y - q.y); for (const o of L) o.d();
    for (const o of st.foes.values()) if (o.x != null && !o.gate && o.f.hp < o.f.maxHp) gbar(o.x, o.y - o.lift - o.h * 1.15, o.boss ? 70 : 34, o.f.hp / o.f.maxHp, '#d0453a');
    for (const a of st.units.values()) { const u = a.u; if (u.down) { if (b.broken[u.L] == null) gbar(a.x, a.y - 46, 34, Math.min(1, u.hp / Math.max(1, u.maxHp) / b.V.rise), '#8fd0ff'); } else if (u.hp < u.maxHp) gbar(a.x, a.y - 70, 38, u.hp / u.maxHp, '#5aa34a'); }
    drawFx(); { const TS = root.TownSeason, k = root.Town && root.Town.seasonKey ? root.Town.seasonKey(s) : 'day'; if (TS && TS.fxStep && k !== 'day') { TS.fxStep(s, st.rdt || 0); TS.drawFx(g, { dt: st.rdt || 0, lum: 1, noRip: true }); } }   /* 계절의 입자: 지금의 방어전과 같음(129절) */
    for (const n of st.nums) { const k = (now() - n.t0) / 1.1; g.save(); g.globalAlpha = Math.max(0, 1 - k * k); g.font = (n.big ? '800 27px ' : '800 17px ') + FONT; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(30,18,10,.85)'; const y = n.y - (n.big ? 12 : 0) - k * 30; g.strokeText(n.t, n.x, y); g.fillStyle = n.col; g.fillText(n.t, n.x, y); g.restore(); }
    if (st.ban && now() < st.ban.t1 && st.ph === 'play') { const q = st.ban, k = Math.max(0, Math.min(1, (now() - q.t0) / 0.3, (q.t1 - now()) / 0.4)); g.save(); g.globalAlpha = k; g.fillStyle = 'rgba(34,22,13,.8)'; g.fillRect(0, 190, VW, q.sub ? 104 : 74); g.textAlign = 'center'; g.fillStyle = '#fbe3c4'; g.font = '800 35px ' + FONT; g.fillText(q.t, VW / 2, q.sub ? 236 : 240); if (q.sub) { g.font = '700 19px ' + FONT; g.fillStyle = '#e8cfa0'; g.fillText(q.sub, VW / 2, 272); } g.restore(); }
  }
  function drawFoe(o) { const dead = o.act === 'fall', al = Math.max(0, Math.min(1, o.al)); if (o.lift) { const s0 = monSheet(o.sd[0], 'idle'); blit(s0, o.mt, o.x, o.y, o.h, o.dir > 0 !== !!o.sd[2], al, true); } else shade(o.x, o.y, o.h * 0.45, o.h * 0.13, 0.35 * al);
    let sh = monSheet(o.sd[0], o.act); if (!ready(sh.im)) sh = monSheet(o.sd[0], 'idle'); const flip = o.dir > 0 !== !!o.sd[2], y = o.y - (dead ? Math.max(0, o.lift - o.mt * 90) : o.lift);
    blit(sh, o.mt, o.x, y, o.h, flip, al); if (o.flash > 0) { g.save(); g.globalCompositeOperation = 'lighter'; blit(sh, o.mt, o.x, y, o.h, flip, al * 0.6); g.restore(); } }
  function drawUnit(a) { const u = a.u, H = 62; shade(a.x, a.y, 20, 6, 0.3); let sh = advSheet(a.k, u.down ? 'fall' : a.anim); if (!ready(sh.im)) sh = advSheet(a.k, 'idle'); blit(sh, now() - a.at0, a.x, a.y, H, a.flip); if (a.flash > 0) { g.fillStyle = 'rgba(255,40,30,.25)'; g.beginPath(); g.ellipse(a.x, a.y - 30, 16, 30, 0, 0, 7); g.fill(); } if (a.glow > 0) { g.save(); g.globalAlpha = a.glow; g.strokeStyle = '#9dffb0'; g.lineWidth = 3; g.beginPath(); g.ellipse(a.x, a.y - 2, 22, 9, 0, 0, 7); g.stroke(); g.restore(); } }
  function drawFx() { for (const o of st.fx) { const u = Math.min(1, (now() - o.t0) / o.d);
    if (o.k === 'arrow') { const x = o.x0 + (o.x1 - o.x0) * u, y = o.y0 + (o.y1 - o.y0) * u - Math.sin(Math.PI * u) * 14; fxDraw('arrow_streak', null, x, y, o.big ? 40 : 30, 1, Math.atan2(o.y1 - o.y0, o.x1 - o.x0)); }
    else if (o.k === 'beam') { g.save(); g.globalAlpha = 1 - u; g.strokeStyle = '#bfa6ff'; g.lineWidth = 5; g.beginPath(); g.moveTo(o.x0, o.y0); g.lineTo(o.x1, o.y1); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 1.8; g.stroke(); g.restore(); fxDraw('magic_05', '#c9a8ff', o.x1, o.y1, 60, 1 - u); }
    else if (o.k === 'ring') { g.save(); g.globalAlpha = 0.7 * (1 - u); g.strokeStyle = '#c9b8ff'; g.lineWidth = 4; g.beginPath(); g.ellipse(o.x, o.y, o.r * (0.3 + 0.7 * u), o.r * (0.3 + 0.7 * u) / 1.72, 0, 0, 7); g.stroke(); g.restore(); }
    else fxDraw(o.n, o.col, o.x, o.y, o.s * (0.7 + 0.5 * u), 1 - u * u, o.r); } }
  // ---------- 나-1 · 나-2. 위 띠 · 다음 무리의 한 줄 ----------
  const nextHtml = i => { const x = waveTxt(i); return `다음은 <b>${waveNm(i)}</b> — ${esc(x.nm)}${x.tr ? ` · <em>${esc(x.tr)}</em>` : ''}`; };
  function hud() {
    const b = st.b, el = ui.querySelector('.df-top'), N = Gm.RT_LINE, n = b.waves.length - 1, gz = (name, h, m, em, brk) => `<div class="gz${em ? ' em' : ''}${brk ? ' brk' : ''}"><span>${name}<small>${em ? '비어 있음' : brk ? '뚫림' : `${fmt(h)} / ${fmt(m)}`}</small></span><i>${em || brk ? '' : `<u style="width:${Math.round(Math.max(0, Math.min(1, h / Math.max(1, m))) * 100)}%"></u>`}</i></div>`;
    const ln = L => { const U = b.units.filter(u => u.L === L); return gz(N[L], U.reduce((t, u) => t + (u.down ? 0 : Math.max(0, u.hp)), 0), U.reduce((t, u) => t + u.maxHp, 0), !U.length, b.broken[L] != null); }, wi = Math.max(0, b.wi);
    const h = ln(0) + ln(1) + gz('방책', Math.max(0, b.bar), b.barMax) + ln(2) + gz('마을', b.town, b.spec.town) + `<div class="wvn">${wi >= n ? '우두머리' : `무리 ${wi + 1} / ${n}`}<small>${esc(st.v.name || '')}</small></div>`;
    if (el.dataset.h !== h) { el.dataset.h = h; el.classList.add('dh'); el.innerHTML = h; }
    const nx = ui.querySelector('.rb-next'), t = st.ph === 'play' && !b.done && b.phase !== 'hold' && wi < n ? nextHtml(wi + 1) : ''; if (nx.dataset.h !== t) { nx.dataset.h = t; nx.innerHTML = t; nx.style.display = t ? '' : 'none'; }
  }
  // ---------- 다. 정비 창 (138절의 틀 그대로) ----------
  function prep() {
    const b = st.b, s = st.s, gold = s.gold, pr = Gm.rtPotPrice(), nx = b.wi + 1, need = Gm.barFixMat(s), got = s.mats.mat_hunt_F || 0, no = Gm.rtFixNo(b), heal = Math.round((b.V.potHeal || 0.3) * 100), DESC = ['길에 들어선 적을 가장 먼저 받습니다', null, '마지막 선 · 나는 적은 여기로 바로 옵니다'];
    const tip = `물약 1개 · ${pr}G|금고 ${fmt(gold)}G → ${fmt(gold - pr)}G\n체력이 낮아지면 스스로 마십니다 · 최대 체력의 ${heal}% 회복 · 한 사람 3개까지`;
    const unit = u => { const k = u.hp / Math.max(1, u.maxHp), a = u.a || {}, p = u.pots || 0, why = p >= 3 ? '한 사람 3개까지' : gold < pr ? '금고가 모자랍니다' : null, add = lab => `<button class="sb2${lab === '+' ? ' st' : ''}" data-rb="pot" data-id="${u.id}" data-n="1" ${why ? `disabled title="${why}"` : `title="${esc(tip)}"`}>${lab}</button>`;
      return `<div class="u${u.down ? ' dn' : ''}"><div class="n"><b>${esc(a.name)}</b><small>${esc(a.cls)} Lv ${a.lv}</small>${u.down ? '<span class="dnx">쓰러짐</span>' : ''}</div><div class="h"><i><u class="${k < 0.75 ? 'lo' : ''}" style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></u></i>${fmt(u.hp)} / ${fmt(u.maxHp)}</div><div class="p"><span class="mut">물약${p ? '' : ' 0'}</span><span class="pb">${p ? `<button class="sb2 st" data-rb="pot" data-id="${u.id}" data-n="-1" title="물약 1개를 되돌립니다 · ${pr}G를 돌려받습니다">−</button><b>${p}</b>${add('+')}` : add('+ 물약')}</span></div></div>`; };
    const fw = no || (b.bar >= b.barMax ? '방책이 멀쩡합니다' : got < need ? `참나무 가지가 ${need}개 있어야 합니다` : null);
    const line = L => { const U = b.units.filter(u => u.L === L), nm = Gm.RT_LINE[L], brk = b.broken[L]; if (!U.length) return `<div class="em3"><b>${nm}</b>아무도 세우지 않았습니다 — ${L < 2 ? '적은 그대로 다음 선으로 갑니다' : '여기까지 온 적은 마을을 칩니다'}</div>`;
      const right = brk != null ? '<span class="bad">뚫림</span>' : L === 1 ? `${fw ? `<span class="why">${fw}</span>` : ''}<button class="fixb" data-rb="fix" ${fw ? `disabled title="${fw}"` : ''}>방책 고치기 · 가지 ${need}개</button>` : `<span class="ok">버팀 · 잡은 수 ${b.st.kills[L]}</span>`;
      return `<div class="ln"><div class="t"><b>${nm}</b><small>${L === 1 ? `방책 ${fmt(Math.max(0, b.bar))} / ${fmt(b.barMax)}` : DESC[L]}</small>${right}</div>${brk == null ? `<div class="us">${U.map(unit).join('')}</div>` : `<div class="brk">${brk === b.waves.length - 1 ? '우두머리에게' : ORD[brk] + ' 무리에'} 뚫렸습니다 — 이번 침공에 다시 서지 않습니다</div>`}</div>`; };
    ui.querySelector('.df-slot').innerHTML = `<div class="dp-pq">정비 — ${ORD[b.wi]} 무리를 막았습니다</div><div class="dp-pn"><div class="nx rb-nx">${nextHtml(nx)}</div>${[0, 1, 2].map(line).join('')}<div class="ft"><div class="tx">물약 1개 <b>${pr}G</b> · 금고 <b>${fmt(gold)}G</b><br>싸움이 시작되면 손을 쓸 수 없습니다. 물약과 방책은 지금 챙깁니다.</div><button class="dp-go" data-rb="go">${waveNm(nx)} 맞서기</button></div></div>`;
  }
  // ---------- 라. 결과 창 ----------
  function result() {
    const s = st.s, R = Gm.rtLiveEnd(s); if (!R) return; st.ph = 'result'; const X = R.rt, LS = R.lines, N = Gm.RT_LINE, df = X.diff, mul = ((root.GAME_DATA.balance.rt || {}).reward || [0.7, 1, 1.4, 1.8])[df], bn = X.boss, BN = { tower: '망루', mage: '마법탑', trap: '가시 함정', heal: '치유소' };
    const SAY = { full: ['세 무리를 모두 막았습니다', '마을은 다치지 않았습니다'], narrow: ['막아 냈지만 마을이 다쳤습니다', `마을 ${fmt(LS.town)} / ${fmt(LS.townMax)}`], lose: ['막지 못했습니다', `마을이 피해를 입었습니다${R.pop ? ` · 인구 −${R.pop}명` : ''}`] }[R.kind], lord = '나머지 3곳은 영주의 군이 막아 냈습니다';
    const card = (k, v) => `<div class="card"><small>${k}</small><b>${v}</b></div>`, k3 = (t, n) => `<span class="k">${t} <b>${n}</b></span>`;
    const row = (l, i) => `<div class="lr"><b>${N[i]}</b>${l.who.length ? `<span>${l.who.map(esc).join(' · ')}</span>${l.broke == null ? '<span class="ok">버팀</span>' : '<span class="bad">뚫림</span>'}${k3('잡은 수', X.kills[i])}${k3('넘긴 수', X.leak[i])}` : '<span class="mut">아무도 세우지 않음</span><span class="mut">—</span><span class="k mut">—</span><span class="k mut">—</span>'}</div>`;
    const bl = X.blds.length ? `<span>${X.blds.map(x => `<span class="nb">${BN[x[1]]} Lv ${x[2]}</span>`).join(' · ')}</span><span class="mut">—</span>${k3('잡은 수', X.bldKill)}<span class="k mut">—</span>` : '<span class="mut">지은 건물 없음</span><span class="mut">—</span><span class="k mut">—</span><span class="k mut">—</span>';
    const g2 = (k, a, m) => `<div><span>${k}<small>${fmt(a)} / ${fmt(m)}</small></span><i><u style="width:${Math.round(Math.max(0, Math.min(1, a / Math.max(1, m))) * 100)}%"></u></i></div>`;
    const good = [], bad = [], boss = /^우두머리/.test(bn) ? bn : '우두머리 ' + bn, gift = X.blds.find(x => x[3]), lk = X.leak.map((n, i) => [n, i]).sort((a, b) => b[0] - a[0])[0];
    if (X.bossBy != null) good.push(typeof X.bossBy === 'number' ? `${jo(boss, '을', '를')} ${X.bossOut === 'dead' ? '돌 방책 앞' /* 215절 마 */ : N[X.bossAt != null ? X.bossAt : X.bossBy]}에서 쓰러뜨렸습니다.` /* 210절 하: 때린 사람의 선이 아니라 우두머리가 있던 선 */ : `${jo(boss, '을', '를')} ${jo(BN[X.bossBy] || '건물', '이', '가')} 쓰러뜨렸습니다.`);
    if (gift) good.push(`영주의 일꾼이 지은 ${jo(BN[gift[1]], '이', '가')} 싸움을 도왔습니다.`); if (X.bldKill > 5) good.push(`건물이 ${X.bldKill}마리를 잡았습니다.`); if (R.kind !== 'lose' /* 210절 하 */ && LS.lines.every(l => l.who.length && l.broke == null)) good.push('세 선이 모두 버텼습니다.');
    LS.lines.map((l, i) => [l.broke, i]).filter(x => x[0] != null).sort((a, b) => b[1] - a[1]) /* 210절 하: 마을에 가까운 선부터 */.forEach(([w, i]) => bad.push(`${jo(N[i], '이', '가')} ${w >= 3 ? '우두머리에게' : ORD[w] + ' 무리에서'} 뚫렸습니다.`));
    if (X.flyIn && !X.units[2].some(c => c >= 1 && c <= 3)) bad.push('나는 적을 맞힐 사람이 3차에 없었습니다.'); if (lk[0] > 5) bad.push(`${jo(N[lk[1]], '이', '가')} 붙잡지 못한 ${lk[0]}마리가 ${lk[1] < 2 ? `${lk[1] + 2}차로 넘어갔습니다` : '마을로 들어갔습니다'}.`); if (X.townHit) bad.push(`마을이 ${fmt(X.townHit)}만큼 다쳤습니다.`); if (!bad.length) bad.push('없음 — 세 선이 모두 버텼습니다.');
    const title = R.kind === 'lose' ? `${esc(R.name)}에 뚫렸습니다` : `${esc(jo(R.name, '을', '를'))} 막았습니다`;
    ui.querySelector('.df-slot').innerHTML = `<div class="dp-pq">${title}</div><div class="dp-pn dp-res rb-res"><div class="win"><div class="seal">${{ full: '완승', narrow: '신승', lose: '피해' }[R.kind]}</div><div><b>${SAY[0]}</b><span>${SAY[1]} · ${lord}</span></div></div>
      <div class="rw">${card('왕궁의 보상', R.kind !== 'lose' && R.gold ? fmt(R.gold) + 'G' : '—')}${card('명성', R.fame ? '+' + R.fame : '—')}${card(`${Gm.RT_DIR[X.dir]}쪽 · 어려움 ${F().pip(df)}`, `보상 ×${(+mul).toFixed(1)}`)}</div>
      <div class="card lrs">${LS.lines.map(row).join('')}<div class="lr"><b>건물</b>${bl}</div></div><div class="dp-g2">${g2('방책', LS.bar, st.b.barMax)}${g2('마을', LS.town, LS.townMax)}</div>
      <div class="two"><div class="card"><b>잘된 것</b>${good.length ? good.slice(0, 2).map(esc).join('<br>') : '—'}</div><div class="card"><b>모자랐던 것</b>${bad.slice(0, 2).map(esc).join('<br>')}</div></div><div class="ft c"><button class="dp-go okb" data-rb="end">확인</button></div></div>`;
    F().tell(s, 'FT0046', 'rbResult');
  }
  function onClick(e) {
    if (!RB.on || !st) return; const sp = e.target.closest('[data-df="sp"]'); if (sp) { st.sp = +sp.dataset.v; ui.querySelectorAll('[data-df="sp"]').forEach(x => x.classList.toggle('on', x === sp)); return; }
    const t = e.target.closest('[data-rb]'); if (!t || t.disabled) return; const k = t.dataset.rb;
    if (k === 'pot') { Gm.rtPot(st.s, st.b, +t.dataset.id, +t.dataset.n); if (root.UI.hud) root.UI.hud(); prep(); } else if (k === 'fix') { const r = Gm.rtFix(st.s, st.b); if (!r.ok) root.UI.toast(r.why, 'warn'); prep(); }
    else if (k === 'go') { ui.querySelector('.df-slot').innerHTML = ''; st.ph = 'play'; st.hold = 0; Gm.rtLiveGo(st.s); } else if (k === 'end') finish(); }
  const CSS = `#defUi .rb-next{position:absolute;left:50%;top:78px;transform:translateX(-50%);height:27px;padding:0 15px;border-radius:7px;background:rgba(34,22,13,.85);color:#f0e2c8;font:400 14px/27px var(--hf,"MaruBuri",serif);white-space:nowrap}#defUi .rb-next b{font-weight:400}#defUi .rb-next em{font-style:normal;font-weight:700;color:#ffc9b8}
#defUi .rb-nx em{font-style:normal;color:#9a3b26}#defUi .rb-res .rw{grid-template-columns:repeat(3,1fr)}#defUi .rb-res .lr{grid-template-columns:140px 1fr 56px 86px 86px}#defUi .rb-res .two div,#defUi .rb-res .lr span{word-break:keep-all}#defUi .rb-res .nb{white-space:nowrap}#defUi .rb-res .dp-go.okb{height:45px}#defUi .rb-res .pip{letter-spacing:2px;font-size:13px;color:#9a3b26}#defUi .rb-res .pip i{display:inline;height:auto;background:none;margin:0;font-style:normal;color:#cdbb9a}`;
  RB.init = (a, b, h) => { stage = a; getS = b; hooks = h || {}; Gm.rtScreen = true; }; RB.begin = begin; RB._st = () => st; RB._draw = () => draw();
  root.RaidBattle = RB;
})(this);
