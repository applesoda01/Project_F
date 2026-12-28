/* 109절 나 (2026-12-10 · 개발 1호 · 결정 42-229 ~ 42-233 · 42-255 ~ 42-261): 작은 침공의 방어선 셋 — 「/」 판의 방어전 화면
   - raid,lines 1인 작은 침공에서만. 규칙은 game_core.js(raidLineNext · raidLineView · raidFixBar · mainBuy)가 정하고, 이 파일은 그 기록(segs)을 판 위에 보여 줌
   - 판: 임시 백보드 3840×2200 (assets/defense/backboard_1210.jpg — 없으면 길 · 강 · 다리 · 마을을 도형으로 그림)
   - 자리: 칸 → 판 x = 3273.6 + (gx − gy) × 42.48 · y = −227.6 + (gx + gy) × 24.64 (docs/design/mockups/backboard_1210/README.md)
   - 카메라: 보이는 화면의 왼쪽 위 모서리가 판의 (0, 1120) ↔ (1920, 0) 사이를 길을 따라서만 움직임 · 끌기 · 미니맵 · 싸움이 시작될 때와 선이 뚫릴 때 저절로(손으로 넘긴 지 3초 안이면 끌려가지 않음 [임시])
   - 싸우는 동안의 손은 속도와 넘겨 보기뿐(42-233) · 물결 사이에 정비 창 · 마지막에 결과 창 */
(function (root) {
  'use strict';
  const DF = { on: false };
  let stage = null, getS = null, hooks = {}, cv = null, g = null, ui = null, mm = null, st = null, raf = 0, last = 0;
  const BW = 3840, BH = 2200, VW = 1920, VH = 1080;
  const BOARD = { src: 'assets/defense/battlefield_1214.jpg', src2: 'assets/defense/backboard_1210.jpg',   /* 118-6 (결정 42-304): 싸움터 그림 — 없으면 앞의 백보드 */ ox: 3273.6, oy: -227.6, dx: 42.48, dy: 24.64,   // 값은 이 한곳에 (백보드의 풀이 그대로 · 모두 임시)
    spawn: [10, 79], line: [66, 42, 20], advGx: k => 8.6 + 0.95 * k, foeGy: [68.3, 44.6, 22.3], gate: 17, town: [10, 9], sky: [3, 80, 21], skyEnd: [9.2, 22.5], river: [44, 47.5], bridge: [43.6, 47.9], road: [9, 11], barGap: 1.4, ft: { ft_tower: [13.5, 66.5], ft_bar: [10, 49.5],   /* 118-7 (결정 42-309): 방책 46 → 49.5(다리를 벗어난 숲 쪽 어귀) · 방책이 선 동안 2차의 적은 방책의 숲 쪽 barGap 칸에 멈춤 */ ft_wall: [10, 17] } };   /* 117절: 방어 건물의 자리 [임시] · 118-5 (결정 42-303): 방벽 · 마을의 문 gy 15 → 17 · 3차 선 18 → 20(적이 서는 줄 20.3 → 22.3 · 하늘 끝 20.5 → 22.5) — 그림의 자리만(규칙은 이 값을 쓰지 않음) */
  const B = (gx, gy) => [BOARD.ox + (gx - gy) * BOARD.dx, BOARD.oy + (gx + gy) * BOARD.dy];
  const img = new Image(); let imgOk = false; img.onload = () => { imgOk = img.naturalWidth > 0; }; img.onerror = () => { imgOk = false; if (img.src.indexOf(BOARD.src2) < 0) img.src = BOARD.src2; };   /* 118-6: 싸움터 그림이 없으면 백보드로 */
  // ---------- 그림 (invasion.js와 같은 SD 시트) ----------
  const CLS = ['warrior', 'archer', 'mage', 'cleric', 'rogue'], sexOf = a => (a.id % 2 ? 'm' : 'f');
  const SDATK = { warrior_m: 'attack_horiz', warrior_f: 'attack_slash', archer_m: 'attack_shoot', archer_f: 'attack_shoot', rogue_m: 'attack_stab', rogue_f: 'attack_stab', mage_m: 'attack_strike', mage_f: 'attack_strike', cleric_m: 'attack_bless', cleric_f: 'attack_bless' };
  /* 126절 다: 우두머리 늑대 66 → 57(작은 침공에서만 · 이 화면은 작은 침공뿐) */ const MONSD = { mon_01: ['dog', 34], mon_02: ['thief', 48], mon_03: ['slime', 30], mon_04: ['wolf', 40], mon_05: ['wolf_alpha', 57], mon_06: ['goblin', 42], mon_07: ['boar', 40], mon_08: ['bandit', 52], bat: ['bat', 56], batboss: ['batboss', 56], wraith: ['wraith', 56], wraithboss: ['wraithboss', 56] }   /* 123절 (결정 42-343): 박쥐 · 망령과 우두머리의 그림 — 키는 늑대(40)와 같은 배율 [출발값] · 126절 다 (42-358 · 42-359): 우두머리 둘 45 → 56(졸개의 1.8배쯤) · 닿는 칸은 이 화면이 쓰지 않음 */;
  const IM = {}; const im = src => { if (!IM[src]) { const i = new Image(); i.src = src; IM[src] = i; } return IM[src]; };
  const ready = i => i && i.complete && i.naturalWidth > 0;
  const advSheet = (k, a) => a === 'fall' ? { im: im('assets/expedition_sd/' + k + '_fall.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16, once: true }
    : a === 'attack' && SDATK[k] ? { im: im('assets/expedition_sd/' + k + '_' + SDATK[k] + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: 16 }
    : { im: im('assets/lobby_iso/chr/' + k + '_idle.webp'), fw: 160, fh: 200, cols: 12, n: 36, ax: 80, ay: 197, st: 129, fps: 12 };
  const monSheet = (k, act) => ({ im: im('assets/expedition_sd/mon_' + k + '_' + act + '.webp'), fw: 256, fh: 220, cols: 8, n: 16, ax: 128, ay: 197, st: 129, fps: act === 'idle' ? 10 : 16, once: act === 'fall' });
  /* 126절 라 (42-359): 나는 적의 그림자 — 같은 칸을 검게 칠해(장마다 한 번 만들어 둠) 세로로 눌러 발밑의 땅에 · 값 [출발값] */
  const SHADOW = { squash: 0.35, alpha: 0.3 }, BLK = new Map();
  function blackOf(im) { let c = BLK.get(im); if (!c) { c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); BLK.set(im, c); } return c; }
  function shadowBlit(sh, t, x, y, h, flip, alpha) {
    if (!sh || !ready(sh.im)) return false; const sc = h / sh.st, f = sh.once ? Math.min(sh.n - 1, Math.floor(t * sh.fps)) : Math.floor(t * sh.fps) % sh.n;
    g.save(); g.globalAlpha = (alpha == null ? 1 : alpha) * SHADOW.alpha; g.translate(Math.round(x), Math.round(y)); g.scale(flip ? -1 : 1, SHADOW.squash);
    g.drawImage(blackOf(sh.im), (f % sh.cols) * sh.fw, Math.floor(f / sh.cols) * sh.fh, sh.fw, sh.fh, -sh.ax * sc, -sh.ay * sc, sh.fw * sc, sh.fh * sc); g.restore(); return true;
  }
  function blit(sh, t, x, y, h, flip, alpha) {
    if (!sh || !ready(sh.im)) return false; const sc = h / sh.st, f = sh.once ? Math.min(sh.n - 1, Math.floor(t * sh.fps)) : Math.floor(t * sh.fps) % sh.n;
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(Math.round(x), Math.round(y)); if (flip) g.scale(-1, 1);
    g.drawImage(sh.im, (f % sh.cols) * sh.fw, Math.floor(f / sh.cols) * sh.fh, sh.fw, sh.fh, -sh.ax * sc, -sh.ay * sc, sh.fw * sc, sh.fh * sc); g.restore(); return true;
  }
  // ---------- 카메라 ----------
  const cam = { t: 0, hand: -99 };
  const camXY = t => [VW * t, 1120 * (1 - t)];
  const camFor = (px, py) => Math.max(0, Math.min(1, ((px - VW / 2) / VW + (1 - (py - VH / 2) / 1120)) / 2));
  function camTo(L, force) { if (!force && st && st.t - cam.hand < 3) return; const p = B(10, BOARD.line[L]); st.camGoal = camFor(p[0], p[1]); }
  const now = () => st.t;
  // ---------- 상태 ----------
  function begin(s) {
    const G = root.GuildGame, v = G.mainLiveView(s); if (!v || !v.lines) return;
    DF.on = true; st = { s, t: 0, actors: new Map(), foes: [], q: [], ev: [], ei: 0, nums: [], banner: null, sp: 1, phase: 'play', total: v.total, title: v.title, camGoal: null, bar: v.bar, town: v.town, townMax: v.townMax, barMax: v.barMax, broken: v.byLine.map(l => l.broke), wave: v.wave, kRaid: (s.raid && s.raid.k) || 0 };   /* 123절: 이 침공의 종류(끝에서 k가 다음으로 넘어가므로 시작 때 적어 둠) */
    st.prevSpeed = hooks.getSpeed ? hooks.getSpeed() : 1; if (hooks.setSpeed) hooks.setSpeed(0);
    if (root.UI && root.UI.close) root.UI.close();
    seasonPick(s);   /* 127절 */
    build(); document.body.classList.add('invOn');
    for (const l of v.byLine) l.units.forEach((u, k) => { const adv = s.advs.find(a => a.id === u.id), key = CLS[u.core] + '_' + sexOf(adv || u); const p = B(BOARD.advGx(k), BOARD.line[l.L]);
      st.actors.set(u.id, { id: u.id, adv, name: u.name, k: key, L: l.L, x: p[0], y: p[1], hp: u.hp, maxHp: u.maxHp, down: u.down, anim: 'idle', at0: 0, flash: 0, glow: 0, downT: null }); });
    cam.t = 0; camTo(0, true); cam.t = st.camGoal;
    const mid = v.wave > 0;   /* 112-2 (M-17): 물결을 하나 이상 지난 판을 불러옴 = 정비 창에서 저장한 판 → 정비 창을 다시 띄움(「맞서기」 전에는 물결이 돌지 않음) */
    if (mid) { st.phase = 'prep'; st.wave = v.wave; for (const a of st.actors.values()) if (a.down) a.downT = null; }
    banner(mid ? `${v.title} — 정비 중` : `${v.title}!`, mid ? `${['첫째', '둘째', '셋째', '넷째'][v.wave - 1] || v.wave + '번째'} 무리를 막았습니다` : `방어선 셋에 ${v.units.length}명이 섭니다`, mid ? 1.6 : 2.4);   // [임시 글]
    setTimeout(() => { if (DF.on && st && st.s === s) { if (mid) showPrep(); else nextWave(); } }, mid ? 600 : 1400);
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
  }
  function finish() {
    const prev = st ? st.prevSpeed : 1; DF.on = false; st = null; cancelAnimationFrame(raf);
    document.body.classList.remove('invOn'); if (cv) cv.style.display = 'none'; if (ui) ui.style.display = 'none';
    if (hooks.setSpeed) hooks.setSpeed(prev || 1); if (root.UI && root.UI.hud) root.UI.hud(); if (hooks.save) hooks.save(true); if (root.UI && root.UI.dlgFlush) root.UI.dlgFlush();   /* 112-4: 미뤄 둔 대사를 뜬 순서대로 */
  }
  function nextWave() {
    const G = root.GuildGame, s = st.s, v = G.mainLiveView(s); if (!v) { st.phase = 'result'; showResult(); return; }
    st.wave = v.wave; for (const u of v.units) { const a = st.actors.get(u.id); if (a) { a.hp = u.hp; a.maxHp = u.maxHp; a.down = u.down; a.downT = null; } }
    const nx = v.next; banner(nx && nx.boss ? '우두머리가 옵니다!' : `${['첫째', '둘째', '셋째', '넷째', '다섯째'][v.wave] || v.wave + 1 + '번째'} 무리`, nx ? `${nx.name}${nx.boss ? '' : ' ×' + nx.n}${nx.sky ? ' · 하늘로' : ''}` : '', 2.0);
    const r = G.mainNextWave(s); if (!r) { st.phase = 'result'; showResult(); return; }
    st.res = r; st.q = r.segs.slice(); st.foes = []; st.phase = 'play'; setTimeout(() => { if (DF.on) seg(); }, 900);
  }
  function banner(text, sub, dur) { st.banner = { text, sub, t0: now(), t1: now() + (dur || 2.2) }; }
  function num(x, y, text, color, big) { st.nums.push({ x: x + (Math.random() * 16 - 8), y, text, color, big: !!big, t0: now() }); }   /* 149절 마: big = 치명타(27) */
  const fGy = L => L === 1 && st && st.bar > 0 ? BOARD.ft.ft_bar[1] + BOARD.barGap : BOARD.foeGy[L];   /* 118-7: 방책이 서 있으면 그 앞 · 무너지면 지금의 2차 앞(44.6) */
  const foeSpot = (L, i, n, boss, sky) => { if (boss) return B(10, fGy(L) + 0.6); const per = 3, row = Math.floor(i / per), k = i % per, m = Math.min(per, n - row * per); const p = B(10 + (k - (m - 1) / 2) * 0.95, fGy(L) + row * 0.9); return sky ? [p[0], p[1]] : p; };
  function walk(o, to, dur) { o.from = [o.x, o.y]; o.to = to; o.m0 = now(); o.m1 = now() + dur; }
  function seg() {
    const sg = st.q.shift(); st.seg = sg; st.ev = []; st.ei = 0; const RD = 0.42;
    if (!sg) { const r = st.res; if (r.done) { st.phase = 'result'; setTimeout(showResult, 600); } else { st.phase = 'prep'; showPrep(); } return; }
    if (sg.kind === 'line') {
      camTo(sg.line); const n = sg.foes.filter(e => !e.boss).length, old = st.foes.filter(f => !f.dead);
      st.foes = sg.foes.map((e, i) => { const sd = MONSD[e.sd || e.mon] || MONSD.mon_04; ['idle', 'attack', 'fall'].forEach(a => monSheet(sd[0], a));
        const f = { i, name: e.name, boss: !!e.boss, sky: !!e.sky, sd, hp: e.hp, maxHp: e.maxHp || e.hp, act: 'idle', mt: 0, flash: 0, alpha: 1, dead: false, x: 0, y: 0 };
        const o = old[i]; if (o) { f.x = o.x; f.y = o.y; f.maxHp = o.maxHp; } else if (e.sky) { const p = B(BOARD.sky[0], BOARD.sky[1]); f.x = p[0]; f.y = p[1]; } else { const p = B(BOARD.spawn[0] + ((i % 3) - 1) * 0.9, (sg.line === 0 ? BOARD.spawn[1] : BOARD.foeGy[sg.line] + 10) + Math.floor(i / 3) * 0.8); f.x = p[0]; f.y = p[1]; }
        walk(f, foeSpot(sg.line, i, n, f.boss, f.sky), e.sky && !o ? 3.2 : 2.2); return f; });
      for (const u of sg.units) { const a = st.actors.get(u.id); if (a) { a.hp = u.hp; a.maxHp = u.maxHp; } }
      const pre = 2.4, byR = new Map(); for (const e of sg.log || []) { if (e.t === 'wave') continue; if (!byR.has(e.r)) byR.set(e.r, []); byR.get(e.r).push(e); }
      for (const [r, L] of byR) L.forEach((e, j) => st.ev.push({ at: now() + pre + ((r || 1) - 1) * RD + (j / L.length) * RD * 0.9, e }));
      st.ev.sort((a, b) => a.at - b.at); st.segEnd = (st.ev.length ? st.ev[st.ev.length - 1].at : now() + pre) + 0.9;
    } else if (sg.kind === 'broken' && sg.barLeft) { st.broken[sg.line] = sg.wave; banner('2차 방어선이 뚫렸습니다!', `적이 방책을 부수고 지나갑니다 — 남은 ${sg.n}마리가 다음 선으로`, 2.4); camTo(1); crush(sg.barLeft, 0);   /* 122절 나-1 · 나-2 [임시 글]: 체력이 남은 방책 — 치고 → 부서지고 → (다음 조각에서) 건넘 */ }
    else if (sg.kind === 'broken') { st.broken[sg.line] = sg.wave; banner(`${root.GuildGame.LINE_NAME[sg.line]}가 뚫렸습니다!`, `남은 ${sg.n}마리가 다음 선으로`, 2.0); if (sg.line < 2) camTo(sg.line + 1); st.segEnd = now() + 1.6; }
    else if (sg.kind === 'pass') { camTo(sg.line); const n = st.foes.filter(f => !f.dead).length;   // 뚫린 · 빈 선을 그냥 지나감
      if (!st.foes.length) { const bw = sg.wave === st.total - 1; st.foes = Array.from({ length: sg.n }, (_, i) => ({ i, boss: bw, sd: (bw ? [MONSD.mon_05, MONSD.batboss, MONSD.wraithboss] : [MONSD.mon_04, MONSD.bat, MONSD.wraith])[st.kRaid || 0] || MONSD.mon_04,   /* 125절 가: 마지막 물결(우두머리)의 자리채움은 그 침공의 우두머리 그림 · 크기(boss → 1.25배) */   /* 123절: 빈 선을 지나는 자리채움도 그 침공의 그림으로 */ hp: 1, maxHp: 1, act: 'idle', mt: 0, flash: 0, alpha: 1, dead: false, ...(() => { const p = B(BOARD.spawn[0] + ((i % 3) - 1) * 0.9, BOARD.spawn[1] + Math.floor(i / 3) * 0.8); return { x: p[0], y: p[1] }; })() })); }
      if (sg.line === 1 && sg.barLeft) { st.foes.filter(f => !f.dead).forEach((f, k) => walk(f, foeSpot(1, k, n, f.boss, f.sky), 2.2)); banner('적이 방책을 부수고 지나갑니다', '', 4.4); crush(sg.barLeft, 2.3, n); }   /* 122절 나-3 [임시 글]: 빈 2차 — 방책 앞까지 와서 치고 → 부서지고 → 건넘 */
      else { st.foes.filter(f => !f.dead).forEach((f, k) => walk(f, foeSpot(Math.min(2, sg.line + 1), k, n, f.boss, f.sky), 2.4)); st.segEnd = now() + 2.6; } }
    else if (sg.kind === 'trap') { camTo(0); banner('함정이 터졌습니다!', `숲 어귀에 닿은 적 ${sg.n}마리의 체력 −${Math.round(sg.cut * 100)}%`, 1.8); for (const f of st.foes) f.flash = 0.4; st.segEnd = now() + 1.2; }   /* 110절: 함정 깔기 */
    else if (sg.kind === 'town') { camTo(2); banner('몬스터가 마을로 들어왔습니다!', `마을의 내구 −${sg.hit}`, 2.2);
      st.foes.filter(f => !f.dead).forEach((f, k) => { walk(f, B(10 + ((k % 3) - 1) * 0.8, BOARD.gate - 1), 2.0); f.fade = now() + 2.0; }); st.townTo = sg.town; st.segEnd = now() + 2.8; }
    else st.segEnd = now() + 0.2;
  }
  function crush(left, delay, nWalk) {   /* 122절 나: 남은 적이 방책을 침(1.2초 [출발값]) → 게이지가 0으로 → 부서진 그림 → nWalk가 있으면 다리를 건너 3차 앞으로 */
    const T = 1.2, t0 = now() + delay; st.bar = left;
    st.ev.push({ at: t0, e: { t: 'crushHit' } }, { at: t0 + T / 2, e: { t: 'crushHit' } }, { at: t0 + T, e: { t: 'crushEnd' } }, { at: t0 + T + 0.8, e: { t: 'crushGo', walk: nWalk || 0 } });   // 부서진 그림을 0.8초 보여 준 뒤 건넘
    st.ev.sort((a, b) => a.at - b.at); st.crushT = { t0, t1: t0 + T, from: left }; st.segEnd = t0 + T + (nWalk ? 3.4 : 0.9);
  }
  function apply(e) {
    if (e.t === 'crushHit') { for (const f of st.foes) if (!f.dead) { f.act = 'attack'; f.mt = 0; } return; }
    if (e.t === 'crushEnd') { st.bar = 0; st.crushT = null; for (const f of st.foes) if (!f.dead) f.act = 'idle'; return; }
    if (e.t === 'crushGo') { if (e.walk) { camTo(2); st.foes.filter(f => !f.dead).forEach((f, k) => walk(f, foeSpot(2, k, e.walk, f.boss, f.sky), 2.4)); } return; }   // 2차가 뚫린 조각은 다음 조각(3차)이 걸음을 맡음
    const fo = i => st.foes.find(f => f.i === i), ac = id => st.actors.get(id);
    const K2 = k => ((root.GuildGame || {}).SK2D || {})[k], T2 = k => ((root.GuildGame || {}).SK2_TAG || {})[k], SC = '#bfe3ff';   /* 115절 나-1: 스킬의 이름은 쓴 사람의 머리 위 · 걸린 쪽에 작은 글 [임시] */
    if (e.t === 'skill') { const a = ac(e.by), D = K2(e.k), L = T2(e.k); if (a && D) num(a.x, a.y - 84, D.n, SC); if (L) { if (e.k === 'c_a') { for (const b of st.actors.values()) if (!b.down && b !== a) num(b.x, b.y - 70, L, SC); } else if (e.to != null) { const f = fo(e.to); if (f) num(f.x, f.y - (f.boss ? 86 : 60) - (f.sky ? 40 : 0), L, SC); } else for (const f of st.foes) if (!f.dead && f.hp > 0) num(f.x, f.y - (f.boss ? 86 : 60) - (f.sky ? 40 : 0), L, SC); } return; }
    if (e.t === 'skip') { const f = fo(e.by); if (f) num(f.x, f.y - (f.boss ? 86 : 60) - (f.sky ? 40 : 0), '쉼', SC); return; }
    if (e.t === 'miss' && e.k === 'r_p') { const a = ac(e.to); if (a) num(a.x, a.y - 66, '피함', SC); return; }
    if (e.t === 'nohit') { const a = ac(e.by); if (a) { a.anim = 'attack'; a.at0 = now(); a.atkEnd = now() + 0.55; num(a.x, a.y - 84, '닿지 않음', '#c8c8c8'); } return; }   /* 119절: 근접의 일반 공격이 하늘 적에게 닿지 않음 [임시 글] */
    if (e.t === 'hit' && K2(e.k)) { const a = ac(e.by); if (a && !(a.sk2T > now())) { a.sk2T = now() + 0.4; num(a.x, a.y - 84, K2(e.k).n, SC); } }
    if (e.t === 'hit') { const a = ac(e.by), f = fo(e.to); if (a) { a.anim = 'attack'; a.at0 = now(); a.atkEnd = now() + 0.55; } if (f) { f.hp = e.hp; f.flash = 0.25; num(f.x, f.y - (f.boss ? 70 : 44) - (f.sky ? 40 : 0), String(e.d), e.c ? '#ffe36b' : '#fff', e.c); if (e.hp <= 0 && !f.dead) { f.dead = true; f.act = 'fall'; f.mt = 0; } } }
    else if (e.t === 'hurt') { const a = ac(e.to); if (a) { a.hp = e.hp; a.flash = 0.25; num(a.x, a.y - 66, '−' + e.d, '#ff6b5b'); } }
    else if (e.t === 'down') { const a = ac(e.to); if (a) { a.down = true; a.hp = 0; a.anim = 'fall'; a.at0 = now(); a.downT = now(); } }
    else if (e.t === 'rise') { const a = ac(e.to); if (a) { a.down = false; a.hp = e.hp; a.anim = 'idle'; a.glow = 0.6; a.downT = null; num(a.x, a.y - 66, '일어남!', '#9fe0a0'); } }
    else if (e.t === 'heal' || e.t === 'potion') { const a = ac(e.to); if (a) { a.hp = e.hp; a.glow = 0.5; num(a.x, a.y - 66, '+' + e.d, '#7be08a'); } }
    else if (e.t === 'bar') st.bar = e.hp;
    else if (e.t === 'barBroken') { st.bar = 0; banner('방책이 무너졌습니다!', '이제 적이 한꺼번에 덤빕니다', 1.8); if (st.seg && st.seg.line === 1) { const L = st.foes.filter(f => !f.dead), n = L.filter(f => !f.boss).length; L.forEach((f, k) => walk(f, foeSpot(1, k, n, f.boss, f.sky), 1.6)); } }   /* 118-7: 무너지면 다리를 건너 2차 앞으로 */
  }
  // ---------- 갱신 · 그리기 ----------
  function loop(ts) {
    if (!DF.on || !st) return; const rdt = Math.min(0.1, (ts - last) / 1000), dt = rdt * st.sp; last = ts; st.t += dt; st.fxDt = root.Town && root.Town.still ? 0 : rdt;   /* 129절: 입자는 배속과 상관없이 · 움직임 줄이기면 멈춤(마을과 같음) */
    if (st.camGoal != null) { const d = st.camGoal - cam.t; cam.t += Math.abs(d) < 0.002 ? d : d * Math.min(1, dt * 3 / st.sp); }
    for (const o of [...st.foes, ...st.actors.values()]) if (o.to) { const k = Math.min(1, (now() - o.m0) / Math.max(0.01, o.m1 - o.m0)); o.x = o.from[0] + (o.to[0] - o.from[0]) * k; o.y = o.from[1] + (o.to[1] - o.from[1]) * k; if (k >= 1) o.to = null; }
    for (const f of st.foes) { f.mt += dt; f.flash = Math.max(0, f.flash - dt); if (f.act === 'attack' && f.mt > 1) f.act = 'idle'; if (f.dead && f.mt > 1.2) f.alpha = Math.max(0, f.alpha - dt * 1.5); if (f.fade && now() > f.fade) f.alpha = Math.max(0, f.alpha - dt * 2); }
    for (const a of st.actors.values()) { a.flash = Math.max(0, a.flash - dt); a.glow = Math.max(0, a.glow - dt); if (a.anim === 'attack' && now() > (a.atkEnd || 0)) a.anim = 'idle'; }
    if (st.townTo != null && st.town > st.townTo) st.town = Math.max(st.townTo, st.town - dt * 20);
    if (st.crushT && now() >= st.crushT.t0) st.bar = Math.max(0, st.crushT.from * (1 - (now() - st.crushT.t0) / (st.crushT.t1 - st.crushT.t0)));   /* 122절: 치는 동안 게이지가 0으로 */
    while (st.ei < st.ev.length && st.ev[st.ei].at <= now()) apply(st.ev[st.ei++].e);
    st.nums = st.nums.filter(n => now() - n.t0 < 1.1);
    if (st.phase === 'play' && st.seg && now() >= st.segEnd) seg();
    draw(); hud(); raf = requestAnimationFrame(loop);
  }
  function drawBoard(cx, cy) {
    if (imgOk) { g.drawImage(img, cx, cy, VW, VH, 0, 0, VW, VH); return; }
    g.fillStyle = '#7fa65a'; g.fillRect(0, 0, VW, VH);   // 그림이 없을 때: 길 · 강 · 다리 · 숲 · 마을을 도형으로 (임시)
    const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => { const q = B(p[0], p[1]); i ? g.lineTo(q[0] - cx, q[1] - cy) : g.moveTo(q[0] - cx, q[1] - cy); }); g.closePath(); g.fill(); };
    poly([[-30, 72], [60, 72], [60, 90], [-30, 90]], '#4f7a3c'); poly([[-30, 44], [60, 44], [60, 47.5], [-30, 47.5]], '#5b8fc4');
    poly([[BOARD.road[0], 2], [BOARD.road[1], 2], [BOARD.road[1], 82], [BOARD.road[0], 82]], '#c9a46a'); poly([[8.6, 43.6], [11.4, 43.6], [11.4, 47.9], [8.6, 47.9]], '#8a6a44');
    poly([[-30, 2], [60, 2], [60, 14], [-30, 14]], 'rgba(150,110,80,.55)');
    g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1; for (let k = 0; k <= 90; k += 4) { const a = B(-30, k), b = B(60, k); g.beginPath(); g.moveTo(a[0] - cx, a[1] - cy); g.lineTo(b[0] - cx, b[1] - cy); g.stroke(); const c = B(k - 30, -5), d = B(k - 30, 95); g.beginPath(); g.moveTo(c[0] - cx, c[1] - cy); g.lineTo(d[0] - cx, d[1] - cy); g.stroke(); }
  }
  function draw() {
    const [cx, cy] = camXY(cam.t); g.clearRect(0, 0, VW, VH); drawBoard(cx, cy);
    const TS = root.TownSeason, fx = !!(TS && TS.fxStep && SEASON !== 'day'), later = [], gbar = fx ? (...a) => later.push(a) : bar;   /* 129절: 계절의 입자가 있으면 게이지 · 이름표는 입자 뒤에 그림 */
    const tag = (x, y, t, col) => { g.save(); g.font = '700 15px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; const w = g.measureText(t).width + 14; g.fillStyle = 'rgba(34,22,13,.82)'; g.fillRect(x - w / 2, y - 16, w, 22); g.fillStyle = col || '#fbf1dc'; g.textAlign = 'center'; g.fillText(t, x, y); g.restore(); };
    const tags = () => { if (st.view) { const D = ['무리마다 각자의 첫 공격 ×2', '방책이 서 있는 동안 적이 한 번에 3마리만', '마지막 선 — 넘은 적은 마을을 칩니다']; BOARD.line.forEach((gy, L) => { const p = B(10, gy + 1.2); paperTag(p[0] - cx, p[1] - cy + 34, root.GuildGame.LINE_NAME[L], D[L]); }); return; }   /* 117절 나-1 → 140절 바 (42-419): 선의 이름표 = 종이(이름 14 굵게 · 풀이 12.5) [임시 글] */
    BOARD.line.forEach((gy, L) => { const p = B(10, gy + 1.2); tag(p[0] - cx, p[1] - cy + 40, root.GuildGame.LINE_NAME[L] + (st.broken[L] != null ? ' · 뚫림' : ''), st.broken[L] != null ? '#ff9a8a' : '#fbe3c4'); }); };
    if (!fx) tags();
    drawForts(cx, cy, 0);   /* 118-3: 그림이 없는 건물의 도형(뒤) */
    const list = [...st.foes.filter(f => f.alpha > 0).map(f => ({ y: f.y, f })), ...[...st.actors.values()].map(a => ({ y: a.y, a })), ...dSprites(cx, cy)].sort((p, q) => p.y - q.y);   /* 118-3: 그림은 발밑의 높이로 함께 줄을 섬 */
    for (const o of list) {
      if (o.d) { o.d(); continue; }
      if (o.f) { const f = o.f, h = f.sd[1] * (f.boss ? 1.25 : 1), x = f.x - cx, y = f.y - cy, lift = f.sky ? 46 : 0; if (f.sky) { let sh0 = monSheet(f.sd[0], f.act); if (!ready(sh0.im)) sh0 = monSheet(f.sd[0], 'idle'); shadowBlit(sh0, f.mt, x, y, h, true, f.alpha); } else { g.save(); g.globalAlpha = f.alpha * 0.35; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, h * 0.45, h * 0.13, 0, 0, Math.PI * 2); g.fill(); g.restore(); }   /* 126절 라: 하늘의 적은 그 칸을 검게 눌러 그림자로 */
        let sh = monSheet(f.sd[0], f.act); if (!ready(sh.im)) sh = monSheet(f.sd[0], 'idle'); if (!blit(sh, f.mt, x, y - lift, h, true, f.alpha)) { g.fillStyle = '#c0453a'; g.fillRect(x - 10, y - lift - 20, 20, 20); }
        if (!f.dead && f.hp < f.maxHp) gbar(x, y - lift - h * 1.15, f.boss ? 70 : 40, f.hp / f.maxHp, '#d0453a'); }
      else { const a = o.a, H = 62, x = a.x - cx, y = a.y - cy; let sh = advSheet(a.k, a.down ? 'fall' : a.anim); if (!ready(sh.im)) sh = advSheet(a.k, 'idle');
        g.save(); g.globalAlpha = 0.3; g.fillStyle = '#000'; g.beginPath(); g.ellipse(x, y, 20, 6, 0, 0, Math.PI * 2); g.fill(); g.restore();
        if (!blit(sh, now() - a.at0, x, y, H, true)) { g.fillStyle = a.down ? '#556' : '#3a6fb0'; g.fillRect(x - 10, y - 40, 20, 40); }
        if (a.flash > 0) { g.fillStyle = 'rgba(255,40,30,.3)'; g.fillRect(x - 14, y - 60, 28, 60); }
        if (a.down) { const k = a.downT == null ? 0 : Math.min(1, (now() - a.downT) / (8 * 0.42)); gbar(x, y - 46, 34, k, '#8fd0ff'); }   // 누운 사람: 차오르는 작은 막대 → 40%에 일어남
        else if (a.hp < a.maxHp) gbar(x, y - H - 8, 38, a.hp / a.maxHp, '#5aa34a'); }
    }
    if (fx) { const key = TS.fxStep(st.s, st.fxDt || 0); if (key === 'rain') { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(230,230,230)'; g.fillRect(0, 0, VW, VH); g.restore(); }   /* 129절: 비 = 마을과 같은 어두운 색(×0.9) + 빗줄기 */
      TS.drawFx(g, { dt: st.fxDt || 0, lum: 1, noRip: true }); tags(); for (const a of later) bar(...a); }   /* 입자 → 선의 이름표 · 게이지 (아래의 방책 · 문 · 숫자 · 알림도 입자 위) */
    if (!dReady('bar_ok')) { const p = B(BOARD.ft.ft_bar[0], BOARD.ft.ft_bar[1]); const x = p[0] - cx, y = p[1] - cy - 30, k = st.bar / Math.max(1, st.barMax); g.fillStyle = k > 0 ? '#7a5032' : 'rgba(80,60,40,.35)'; g.fillRect(x - 60, y, 120, 22); g.fillStyle = '#2b1d12'; g.fillRect(x - 56, y + 26, 112, 7); g.fillStyle = '#e8b44a'; g.fillRect(x - 56, y + 26, 112 * k, 7); g.fillStyle = '#fbf1dc'; g.font = '700 13px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(k > 0 ? '방책' : '방책(부서짐)', x, y + 16); }   // 임시 표시: 방책
    else {  const p = B(BOARD.ft.ft_bar[0], BOARD.ft.ft_bar[1]); const x = p[0] - cx, y = p[1] - cy - 30, k = st.bar / Math.max(1, st.barMax); g.fillStyle = 'rgba(34,22,13,.75)'; g.fillRect(x - 40, y, 80, 22); g.fillStyle = '#2b1d12'; g.fillRect(x - 56, y + 26, 112, 7); g.fillStyle = '#e8b44a'; g.fillRect(x - 56, y + 26, 112 * k, 7); g.fillStyle = '#fbf1dc'; g.font = '700 13px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(k > 0 ? '방책' : '방책(부서짐)', x, y + 16);  }   /* 118-3: 그림이 있으면 이름 · 게이지만 그림 위에 */
    { const p = B(10, BOARD.gate); const x = p[0] - cx, y = p[1] - cy - 30, k = st.town / Math.max(1, st.townMax); g.fillStyle = k > 0 ? '#5a4a6a' : 'rgba(60,50,70,.35)'; g.fillRect(x - 70, y, 140, 24); g.fillStyle = '#2b1d12'; g.fillRect(x - 66, y + 28, 132, 7); g.fillStyle = k > 0.5 ? '#7aa35a' : k > 0.25 ? '#d0782e' : '#c0453a'; g.fillRect(x - 66, y + 28, 132 * k, 7); g.fillStyle = '#fbf1dc'; g.font = '700 13px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('마을의 문', x, y + 17); }   // 임시 표시: 마을의 문
    drawForts(cx, cy, 1);   /* 118-3: 이름 · 점 · 빈 터는 위에 */
    for (const n of st.nums) { const k = (now() - n.t0) / 1.1; g.save(); g.globalAlpha = Math.max(0, 1 - k * k); g.font = (n.big ? '800 27px' : '800 17px') + ' "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(30,18,10,.85)'; g.strokeText(n.text, n.x - cx, n.y - cy - (n.big ? 12 : 0) - k * 30); g.fillStyle = n.color; g.fillText(n.text, n.x - cx, n.y - cy - (n.big ? 12 : 0) - k * 30); g.restore(); }   /* 147절 가 (42-464): 튀는 숫자 · 스킬 이름 800 20 → 17 [출발값] · 149절 마 (42-473): 치명타(빛 #ffe36b인 것)는 800 27 — 침공(42-468)과 같은 꼴 · 빛 · 테두리 그대로 · 154절 마 (42-485 ㉯): 치명타(big)는 시작 자리를 12 위로(다른 숫자와 겹침 — 10-57 「14」) [출발값] */
    if (st.banner && now() < st.banner.t1) { const b = st.banner, k = Math.min(1, (now() - b.t0) / 0.3, (b.t1 - now()) / 0.4); g.save(); g.globalAlpha = Math.max(0, k); const le = st.view && ui ? ui.querySelector('.df-list') : null, x0 = le && le.offsetWidth ? le.offsetLeft + le.offsetWidth + 14 : 0, cx = (x0 + VW) / 2;   /* 134절 라-6 (K-32): 방어선 보기에서는 왼쪽 목록 오른쪽부터 띠를 그림 */ g.fillStyle = 'rgba(34,22,13,.8)'; g.fillRect(x0, 190, VW - x0, b.sub ? 104 : 74); g.textAlign = 'center'; g.fillStyle = '#fbe3c4'; g.font = '800 35px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.fillText(b.text, cx, b.sub ? 245 : 242); if (b.sub) { g.font = '600 17px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.fillStyle = '#f0d9b0'; g.fillText(b.sub, cx, 274); } g.restore(); }   /* 147절 가 (42-464 · 안 1): 띠 40 · 22 → 35 · 17(굵기 · 띠 높이 · 자리 그대로) · 줄은 시안의 잉크 자리대로(첫 줄 242 → 245 · 둘째 줄 278 → 274 · 둘째 줄 없는 띠의 첫 줄은 242 그대로) */
    drawMini(cx, cy);
  }
  // ---------- 117절 나: 방어 건물 셋 — 지은 것 = 그림(없으면 도형) + 이름 · 레벨의 점 셋 · 평소의 판에서만 빈 터(옅은 테두리 + 「+」) [임시] ----------
  /* 127절: 계절의 그림 — 가을 · 겨울이면 _autumn · _winter가 붙은 그림(들어 있는 것만 적어 둠 · 「파일 없음」이 나지 않게) · 계절은 마을과 같은 값(Town.seasonKey) */
  const SEASOND = { autumn: new Set(['battlefield']), winter: new Set(['battlefield', 'bar_ok', 'bar_broken', 'ft_bar', 'ft_tower', 'ft_wall']) };   /* 128절: 겨울 6장 */ let SEASON = 'day';
  const sfx = id => SEASOND[SEASON] && SEASOND[SEASON].has(id) ? id + '_' + SEASON : id;
  function seasonPick(s) { SEASON = root.Town && root.Town.seasonKey ? root.Town.seasonKey(s) : 'day'; const want = sfx('battlefield') === 'battlefield' ? BOARD.src : 'assets/defense/' + sfx('battlefield') + '.jpg'; if (img.getAttribute('src') !== want && !(img.src.indexOf(BOARD.src2) >= 0 && want === BOARD.src)) { imgOk = false; img.src = want; } }
  const FTIMG = {}; const ftImg = id0 => { const id = sfx(id0); if (!FTIMG[id]) { const i = new Image(); i.onerror = () => { i.dead = 1; }; i.src = 'assets/defense/' + id + '.png'; FTIMG[id] = i; } return FTIMG[id]; };
  // 118-3: 방어선 판의 그림 다섯(판과 같은 기울기 · 1 : 1) — [가로, 세로, 발밑(맨 아래에서 위로)] · 발밑이 제 칸에 오게 그림 [어림 · 설계 1호의 값]
  const DIMG = { bar_ok: [181, 164, 49], bar_broken: [184, 171, 49], ft_bar: [181, 189, 49], ft_tower: [160, 408, 37], ft_wall: [279, 304, 78] };
  const dReady = k => ready(ftImg(k));
  const dBlit = (k, x, y, glow) => { const im = ftImg(k), f = DIMG[k][2]; g.save(); if (glow) { g.shadowColor = '#ffe36b'; g.shadowBlur = 18; } g.drawImage(im, Math.round(x - im.naturalWidth / 2), Math.round(y - im.naturalHeight + f)); g.restore(); };
  function dSprites(cx, cy) {   // 그림이 있는 것만 — 2차의 방책(나무 · 돌 · 부서짐) · 지은 망루 · 지은 방벽
    const G = root.GuildGame, on = !!(G && G.FTON && G.FTON(st.s)), out = [], lv = id => on ? G.ftLv(st.s, id) : 0, glow = id => st.view && (st.hov === id || st.selFt === id);
    { const p = B(BOARD.ft.ft_bar[0], BOARD.ft.ft_bar[1]), k = st.bar <= 0 ? 'bar_broken' : lv('ft_bar') && dReady('ft_bar') ? 'ft_bar' : 'bar_ok'; if (dReady(k)) out.push({ y: p[1], d: () => dBlit(k, p[0] - cx, p[1] - cy, glow('ft_bar')) }); }
    for (const id of ['ft_tower', 'ft_wall']) if (lv(id) && dReady(id)) { const p = B(BOARD.ft[id][0], BOARD.ft[id][1]); out.push({ y: p[1], d: () => dBlit(id, p[0] - cx, p[1] - cy, glow(id)) }); }
    return out;
  }
  const ftImgOk = id => dReady(id === 'ft_bar' ? 'bar_ok' : id);   // 그 자리를 그림이 차지하는가(돌 방책의 자리 = 나무 방책의 그림)
  const ftAt = (id, cx, cy) => { const p = B(BOARD.ft[id][0], BOARD.ft[id][1]); return [p[0] - cx, p[1] - cy + (id === 'ft_tower' || ftImgOk(id) ? 0 : 52)]; };   // 그림이 없으면 방책 · 마을의 문 표시와 겹치지 않게 그 아래(84절의 도형)
  function drawForts(cx, cy, top) {   // top 0 = 그림이 없는 건물의 도형 · 1 = 빈 터 · 이름과 점
    const G = root.GuildGame; if (!G || !G.FTON || !G.FTON(st.s)) return;
    for (const id of G.FT_IDS) { const lv = G.ftLv(st.s, id), [x, y] = ftAt(id, cx, cy), hov = st.view && st.hov === id, sel = st.view && st.selFt === id, pic = dReady(id);
      if (!top) { if (lv && !pic) drawFtShape(id, x, y, hov || sel); continue; }
      const R = st.view ? ftRow(id) : null;   /* 133절 바 ㉮ (VN-27): 평소의 판에서는 자리마다 늘 보이는 표 — 빈 자리 = 윤곽 + 「짓기 ○○G」 · 지은 건물 = 「Lv n · 올리기 ○○G」 · 돈이 모자라면 흐리게 [출발값] */
      if (!lv) { if (!st.view) continue; g.save(); g.globalAlpha = hov || sel ? 0.95 : 0.75; g.setLineDash([6, 5]); g.lineWidth = sel ? 2.5 : 3; g.strokeStyle = sel ? '#2f7f76' : '#fff6e0'; g.fillStyle = sel ? 'rgba(228,243,238,.35)' : 'rgba(255,246,224,.16)'; g.beginPath(); g.ellipse(x, y, 58, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke(); g.setLineDash([]); g.fillStyle = '#fff6e0'; g.font = '800 30px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('+', x, y + 10); g.restore();
        if (id === 'ft_bar') paperTag(x, y - 16, '', '방책', { sm: 1, gau: [Math.round(st.bar), Math.round(st.barMax || st.bar)] });
        paperTag(x, y + 34, '', `${G.FT_NAME[id]}${(G.FT_NAME[id].charCodeAt(G.FT_NAME[id].length - 1) - 0xAC00) % 28 ? '을' : '를'} 지을 자리`, { sm: 1, sel }); continue; }   /* 140절 바: 흐린 글 → 작은 이름표 · 고른 자리는 청록(2px · 옅은 청록 바탕 · 점선 고리) */
      if (st.view) { if (id === 'ft_bar') paperTag(x, y - 16, '', '방책', { sm: 1, gau: [Math.round(st.bar), Math.round(st.barMax || st.bar)] }); paperTag(x, y + 34, '', `${G.FT_NAME[id]} · Lv ${lv}`, { sm: 1, sel }); continue; }
      lbl(id, lv, x, y); }
  }
  function drawFtShape(id, x, y, glow) {   // 84절의 도형(그림이 없는 판)
      g.save(); if (glow) { g.shadowColor = '#ffe36b'; g.shadowBlur = 18; }
      if (id === 'ft_tower') { g.fillStyle = '#7a5032'; g.fillRect(x - 16, y - 70, 32, 70); g.fillStyle = '#9a3b26'; g.beginPath(); g.moveTo(x - 24, y - 70); g.lineTo(x, y - 100); g.lineTo(x + 24, y - 70); g.closePath(); g.fill(); g.fillStyle = '#2b1d12'; g.fillRect(x - 6, y - 56, 12, 14); }
      else { const w = id === 'ft_bar' ? 150 : 190; g.fillStyle = '#8c8c86'; g.fillRect(x - w / 2, y - 22, w, 24); g.fillStyle = '#6b6b66'; for (let k = 0; k < w; k += 24) g.fillRect(x - w / 2 + k, y - 30, 14, 10); g.strokeStyle = '#4a4a46'; g.lineWidth = 2; g.strokeRect(x - w / 2, y - 22, w, 24); }
      g.restore(); }
  const PF = '"MaruBuri",serif';
  function paperTag(x, y, name, sub, o) {   /* 140절 바: 판 위의 종이 이름표 — 시안의 .tg(1.5px #7a5234 · 둥글기 9 · 여백 5 · 10 · 6) · 작은 것(o.sm)은 여백 3 × 9 · 고른 것(o.sel)은 청록 · o.gau = 방책 막대 64 × 7 */
    o = o || {}; g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const f1 = `700 14px ${PF}`, f2 = `${o.sel ? 600 : 400} 12.5px ${PF}`; g.font = f1; const w1 = name ? g.measureText(name).width : 0; g.font = f2; const w2 = sub ? g.measureText(sub).width : 0;
    const gw = o.gau ? 6 + 64 + 6 + g.measureText(`${o.gau[0]} / ${o.gau[1]}`).width : 0, cw = Math.max(w1, w2 + gw), px = o.sm ? 9 : 10, h = o.sm ? 23 : (name && sub ? 43 : 26), w = cw + px * 2, x0 = Math.round(x - w / 2), y0 = Math.round(y - h / 2);
    g.globalAlpha = o.dim ? 0.6 : 1; g.shadowColor = 'rgba(30,20,10,.4)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
    const gr = g.createLinearGradient(0, y0, 0, y0 + h); gr.addColorStop(0, o.sel ? '#e4f3ee' : '#fdf3dc'); gr.addColorStop(1, o.sel ? '#e4f3ee' : '#f0e0bf'); g.fillStyle = gr; g.beginPath(); g.roundRect(x0, y0, w, h, 9); g.fill();
    g.shadowColor = 'transparent'; g.lineWidth = o.sel ? 2 : 1.5; g.strokeStyle = o.sel ? '#2f7f76' : '#7a5234'; g.stroke();
    const col = o.sel ? '#2f7f76' : '#3a2a1b';
    if (name && sub) { g.font = f1; g.fillStyle = col; g.textAlign = 'center'; g.fillText(name, x0 + w / 2, y0 + 19); g.font = f2; g.fillText(sub, x0 + w / 2, y0 + 36); }
    else { g.font = name ? f1 : f2; g.fillStyle = col; let tx = x0 + px; g.fillText(name || sub, tx, y0 + h / 2 + 4.5);
      if (o.gau) { tx += w2 + 6; g.fillStyle = '#d6c6aa'; g.beginPath(); g.roundRect(tx, y0 + h / 2 - 3.5, 64, 7, 4); g.fill(); g.fillStyle = '#7d9a4e'; g.beginPath(); g.roundRect(tx, y0 + h / 2 - 3.5, 64 * Math.max(0, Math.min(1, o.gau[0] / Math.max(1, o.gau[1]))), 7, 4); g.fill(); g.fillStyle = col; g.fillText(`${o.gau[0]} / ${o.gau[1]}`, tx + 70, y0 + h / 2 + 4.5); } }
    g.restore(); }
  const ftRow = id => { const v = root.GuildGame.ftView(st.s); return v && v.rows.find(r => r.id === id); };
  function ftTag(x, y, name, act, dim) {   /* 133절 바 ㉮: 이름 · 할 일 한 줄(짙은 판 · 누를 수 있음을 보임) */
    const t = name && act ? name + ' · ' + act : name || act; if (!t) return; g.save(); g.globalAlpha = dim ? 0.55 : 1; g.font = '700 15px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; const w = g.measureText(t).width + 22;
    g.fillStyle = 'rgba(34,22,13,.88)'; g.strokeStyle = dim ? 'rgba(255,246,224,.35)' : '#e8b44a'; g.lineWidth = 2; g.beginPath(); g.roundRect(x - w / 2, y - 15, w, 26, 8); g.fill(); g.stroke(); g.fillStyle = dim ? '#cdbfa8' : '#ffe9b8'; g.fillText(t, x, y + 3); g.restore(); }
  function lbl(id, lv, x, y) {
      const G = root.GuildGame; g.save(); g.font = '700 13px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; const t = G.FT_NAME[id], w2 = g.measureText(t).width + 40; g.fillStyle = 'rgba(34,22,13,.82)'; g.fillRect(x - w2 / 2, y + 8, w2, 20); g.fillStyle = '#fbf1dc'; g.fillText(t, x - 10, y + 23);
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + w2 / 2 - 22 + k * 7, y + 18, 3, 0, Math.PI * 2); g.fillStyle = k < lv ? '#ffd45a' : 'rgba(255,255,255,.25)'; g.fill(); } g.restore();
  }
  function ftHit(px, py) { const G = root.GuildGame, [cx, cy] = camXY(cam.t); for (const id of G.FT_IDS) { const [x, y] = ftAt(id, cx, cy); if (Math.abs(px - x) < (id === 'ft_wall' && ftImgOk(id) ? 130 : 80) && py > y - (id === 'ft_tower' ? (ftImgOk(id) ? 360 : 105) : ftImgOk(id) ? 120 : 45) && py < y + 34) return id; } return null; }
  function ftCard() { ftList(); const el = ui && ui.querySelector('.df-slot'); if (el) el.innerHTML = ''; }   /* 140절 바: 건물을 눌렀을 때 뜨던 창(df-card)의 일은 왼쪽 칸이 맡음 */
  function viewTop() {   // 평소의 판의 위 띠: 지금의 값 — 140절 바: 115절의 띠와 같은 종이 · 왼쪽 아래의 검은 글(다음 침공)을 여기로 [임시 글]
    const G = root.GuildGame, v = G.ftView(st.s); if (!v) return; const N = G.LINE_NAME, nm = v.notice ? ((G.raidView && (G.raidView(st.s) || {}).name) || '정체 모를 적') : '';
    const t = `<span><b>${N[0]}</b> · 주는 피해 +${Math.round(v.tower * 100)}%</span><span><b>${N[1]}</b> · 방책 ${v.bar}</span><span><b>${N[2]}</b> · 마을의 내구 ${v.town}</span><span class="sp"></span><span>금고 <b>${fmt(v.gold)}G</b></span>${v.notice ? `<span>다음 침공 <b>${esc(nm)}</b> · ${v.notice.left}주 뒤</span>` : ''}`;
    const el = ui.querySelector('.df-top'); if (!el) return; el.classList.add('fv-top'); if (el.innerHTML !== t) el.innerHTML = t; }
  function bar(x, y, w, k, col) { g.fillStyle = 'rgba(20,12,6,.7)'; g.fillRect(x - w / 2 - 1, y - 1, w + 2, 7); g.fillStyle = col; g.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, k)), 5); }
  const MS = 288 / BW;   // 미니맵: 판을 줄인 것 (288 × 165)
  function drawMini(cx, cy) {
    const m = mm.getContext('2d'); m.clearRect(0, 0, mm.width, mm.height); m.fillStyle = '#6f9450'; m.fillRect(0, 0, mm.width, mm.height);
    if (imgOk) m.drawImage(img, 0, 0, BW * MS, BH * MS); else {   /* 118-6: 미니맵도 같은 그림을 줄여서 */
    const poly = (pts, col) => { m.fillStyle = col; m.beginPath(); pts.forEach((p, i) => { const q = B(p[0], p[1]); i ? m.lineTo(q[0] * MS, q[1] * MS) : m.moveTo(q[0] * MS, q[1] * MS); }); m.closePath(); m.fill(); };
    poly([[-30, 44], [60, 44], [60, 47.5], [-30, 47.5]], '#5b8fc4'); poly([[9, 2], [11, 2], [11, 82], [9, 82]], '#d8b67a'); poly([[-30, 2], [60, 2], [60, 14], [-30, 14]], '#9a7a5a'); }
    for (const a of st.actors.values()) { m.fillStyle = a.down ? '#8aa0c0' : '#2a6fd8'; m.fillRect(a.x * MS - 3, a.y * MS - 3, 6, 6); }   // 아군 = 파란 네모
    for (const f of st.foes) if (!f.dead && f.alpha > 0.2) { m.fillStyle = '#d8342a'; m.fillRect(f.x * MS - 3, f.y * MS - 3, 6, 6); }   // 적 = 빨간 네모
    m.strokeStyle = '#fff'; m.lineWidth = 2; m.strokeRect(cx * MS, cy * MS, VW * MS, VH * MS);
  }
  // ---------- DOM (위 띠 · 미니맵 · 속도 · 창) ----------
  const CSS = `#defCv{position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:6;cursor:grab}
#defUi{position:absolute;inset:0;z-index:7;pointer-events:none;font-family:inherit}
#defUi .df-top{position:absolute;left:50%;top:10px;transform:translateX(-50%);display:flex;gap:10px;align-items:center;padding:8px 14px;border-radius:12px;background:rgba(34,22,13,.85);color:#fbf1dc;font-size:15px;pointer-events:auto}
#defUi .df-g{min-width:150px}#defUi .df-g b{display:block;font-size:13px}#defUi .df-g i{display:block;height:8px;border-radius:4px;background:rgba(255,255,255,.15);overflow:hidden}#defUi .df-g i u{display:block;height:100%;background:#5aa34a}
#defUi .df-g.brk b{color:#ff9a8a}#defUi .df-g.emp b{color:#a99}#defUi .df-w{font-weight:700;color:#e8cfa0}
#defUi .df-mini{position:absolute;right:18px;bottom:18px;border:3px solid #7a5032;border-radius:8px;pointer-events:auto;cursor:pointer}
#defUi .df-sp{position:absolute;left:18px;bottom:18px;display:flex;gap:6px;pointer-events:auto}#defUi .df-sp button{font:inherit;padding:6px 12px;border-radius:8px;border:2px solid #7a5032;background:#fff6e6;cursor:pointer}#defUi .df-sp button.on{background:#e8b44a}
#defUi .df-panel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:720px;max-width:900px;max-height:820px;overflow:auto;padding:18px 22px;border-radius:14px;background:linear-gradient(#fff6e6,#f3e2c2);border:3px solid #7a5032;color:#3b2a1e;pointer-events:auto;font-size:16px}
#defUi .df-panel h3{margin:0 0 6px;font-size:24px}#defUi .df-ln{margin:10px 0;padding:8px 10px;border:1px solid rgba(110,72,36,.3);border-radius:8px}#defUi .df-ln h4{margin:0 0 6px;font-size:17px}
#defUi .df-row{display:grid;grid-template-columns:1.3fr 1.6fr auto;gap:10px;align-items:center;padding:3px 0}#defUi .df-hp{height:12px;border-radius:6px;background:rgba(110,72,36,.18);overflow:hidden}#defUi .df-hp u{display:block;height:100%;background:#5aa34a}
#defUi .df-card{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);width:520px;padding:14px 18px;border-radius:14px;background:linear-gradient(#fff6e6,#f3e2c2);border:3px solid #7a5032;color:#3b2a1e;pointer-events:auto;font-size:16px}#defUi .df-card h3{margin:0 0 6px;font-size:22px}#defUi .df-card p{margin:4px 0}#defUi .df-card .df-why{color:#9a3b26;font-weight:700}#defUi .df-card button{font:inherit;padding:4px 10px;border-radius:8px;border:2px solid #7a5032;background:#fffaf0;cursor:pointer}#defUi .df-card button:disabled{opacity:.4;cursor:default}#defUi .df-x{position:absolute;right:10px;top:8px}
#defUi .df-close{position:absolute;left:18px;top:12px;pointer-events:auto;font:inherit;font-size:17px;font-weight:700;padding:6px 16px;border-radius:10px;border:2px solid #7a5032;background:#fff6e6;cursor:pointer}#defUi .df-note{position:absolute;left:18px;bottom:22px;padding:6px 12px;border-radius:10px;background:rgba(34,22,13,.85);color:#fbe3c4;font-size:15px;pointer-events:none}
#defUi .df-panel button{font:inherit;padding:4px 10px;border-radius:8px;border:2px solid #7a5032;background:#fffaf0;cursor:pointer}#defUi .df-panel button:disabled{opacity:.4;cursor:default}#defUi .df-go{font-size:18px!important;font-weight:700;background:linear-gradient(#f6d27a,#e3a93c)!important;margin-top:10px}
#defUi .df-list{position:absolute;left:18px;top:64px;display:flex;flex-direction:column;gap:6px;pointer-events:auto;min-width:230px;padding:10px;border-radius:12px;background:rgba(34,22,13,.82)}#defUi .df-lh{color:#e8cfa0;font-size:15px}#defUi .df-li{display:flex;flex-direction:column;align-items:flex-start;gap:2px;font:inherit;text-align:left;padding:7px 10px;border-radius:9px;border:2px solid #7a5032;background:#fff6e6;cursor:pointer}#defUi .df-li b{font-size:16px;color:#3a2410}#defUi .df-li small{font-size:13px;color:#6b4a2e}#defUi .df-li.on{border-color:#e8b44a;box-shadow:0 0 0 2px #e8b44a}#defUi .df-li.dim{opacity:.6}   /* 133절 바 ㉯ */
/* 138절 다 · 라: 위의 띠 · 정비 창 · 결과 창 — 시안의 화면 px · 글꼴은 책과 같음(MaruBuri) */
#defUi .df-top.dh{left:470px;top:10px;transform:none;width:980px;height:62px;box-sizing:border-box;gap:18px;padding:0 20px;border-radius:12px;background:linear-gradient(#fdf3dc,#f0e0bf);border:2.5px solid #7a5234;box-shadow:0 3px 8px rgba(30,20,10,.45);color:#3a2a1b;font-family:var(--hf,"MaruBuri",serif)}
#defUi .dh .gz{flex:1;min-width:0}#defUi .dh .gz span{display:flex;justify-content:space-between;font-size:13.5px;font-weight:600;white-space:nowrap}#defUi .dh .gz span small{font-size:11px;font-weight:400;color:#6b5540}
#defUi .dh .gz i{display:block;height:8px;border-radius:4px;background:#d6c6aa;margin-top:5px;overflow:hidden}#defUi .dh .gz i u{display:block;height:100%;background:#7d9a4e}
#defUi .dh .gz.em span{color:#a08a6c;font-weight:400}#defUi .dh .gz.brk span small{color:#9a3b26;font-weight:700}
#defUi .dh .wvn{font-size:17px;font-weight:700;white-space:nowrap;padding-left:18px;border-left:1.5px solid #cdb893}#defUi .dh .wvn small{display:block;font-size:12.5px;font-weight:400;color:#6b5540}
#defUi .df-sp{left:240px;bottom:14px}#defUi .df-sp button{font:600 14px var(--hf,"MaruBuri",serif);color:#3a2a1b;padding:5px 12px;border-radius:9px;border:1.5px solid #b79a6f;background:linear-gradient(#fffaf0,#f1e3c8);box-shadow:0 2px 0 #cdb690}#defUi .df-sp button.on{background:linear-gradient(#fbe7a6,#e8bb5e);border-color:#a8782f}
#defUi .dp-pq{position:absolute;left:700px;top:92px;width:520px;height:117px;background:url(assets/ui/pop/title.png) 0 0/100% 100% no-repeat;z-index:3;display:flex;align-items:center;justify-content:center;font:700 27px var(--hf,"MaruBuri",serif);color:#3a2a1b;filter:drop-shadow(0 3px 4px rgba(20,12,6,.4));pointer-events:none}
#defUi .dp-pn,#defUi .dp-pq,#defUi .df-top.dh{line-height:normal}#defUi .dp-pn{position:absolute;left:510px;top:150px;width:900px;box-sizing:border-box;background:url(assets/ui/pop/panel_paper.png) 0 0/100% 100% no-repeat;filter:drop-shadow(0 8px 14px rgba(20,12,6,.5));display:flex;flex-direction:column;gap:13px;padding:84px 52px 46px;pointer-events:auto;font-family:var(--hf,"MaruBuri",serif);color:#3a2a1b;font-size:15px}
#defUi .dp-pn .card,#defUi .dp-pn .ln{background:rgba(255,251,242,.78);border:1px solid #d9c5a2;border-radius:10px}
#defUi .dp-pn .nx{text-align:center;font-size:15px}#defUi .dp-pn .nx b{font-weight:700}
#defUi .dp-pn .ln{padding:9px 12px 11px}#defUi .dp-pn .ln .t{display:flex;align-items:baseline;gap:8px}#defUi .dp-pn .ln .t b{font-size:16px;font-weight:700}#defUi .dp-pn .ln .t small{flex:1;font-size:13px;color:#6b5540}
#defUi .dp-pn .ok{color:#3d6b2c;font-weight:700;font-size:13px;white-space:nowrap}#defUi .dp-pn .bad{color:#9a3b26;font-weight:700;font-size:13px;white-space:nowrap}#defUi .dp-pn .why{font-size:13px;color:#9a5b3a;font-weight:400}
#defUi .dp-pn .fixb{font:400 13.5px var(--hf,"MaruBuri",serif);color:#3a2a1b;padding:4px 12px;border:1.5px solid #b79a6f;border-radius:9px;background:linear-gradient(#fffaf0,#f1e3c8);box-shadow:0 2px 0 #cdb690;cursor:pointer;align-self:center}#defUi .dp-pn .fixb:disabled{opacity:.45;cursor:default}
#defUi .dp-pn .us{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:9px}
#defUi .dp-pn .u{position:relative;background:#fffaf0;border:1.5px solid #b79a6f;border-radius:9px;padding:7px 9px 8px}#defUi .dp-pn .u.dn{opacity:.55}
#defUi .dp-pn .u .n{display:flex;align-items:baseline;gap:5px;white-space:nowrap}#defUi .dp-pn .u .n b{font-size:15px;font-weight:700}#defUi .dp-pn .u .n small{font-size:12px;color:#6b5540}
#defUi .dp-pn .fv{color:#3d6b2c;font-weight:700;font-size:12px}#defUi .dp-pn .dnx{color:#9a3b26;font-weight:700;font-size:12px}
#defUi .dp-pn .u .h{display:flex;align-items:center;gap:6px;margin-top:5px;font-size:12px;white-space:nowrap}#defUi .dp-pn .u .h i{flex:1;height:8px;border-radius:4px;background:#d6c6aa;overflow:hidden}#defUi .dp-pn .u .h i u{display:block;height:100%;background:#7d9a4e}#defUi .dp-pn .u .h i u.lo{background:#d8b04a}
#defUi .dp-pn .u .p{display:flex;align-items:center;justify-content:space-between;margin-top:6px;font-size:13px;height:22px}#defUi .dp-pn .mut{font-size:13px;color:#7a6550}
#defUi .dp-pn .pb{display:flex;gap:6px;align-items:center}
#defUi .dp-pn .sb2{font:600 13px/1.4 var(--hf,"MaruBuri",serif);color:#3a2a1b;border:1.5px solid #b79a6f;border-radius:7px;background:linear-gradient(#fffaf0,#f1e3c8);padding:1px 9px;box-shadow:0 1.5px 0 #cdb690;cursor:pointer;height:22px;box-sizing:border-box}#defUi .dp-pn .sb2:hover:not(:disabled){border-color:#2f7f76;box-shadow:0 0 0 2px rgba(47,127,118,.35)}#defUi .dp-pn .sb2:disabled{opacity:.45;cursor:default}
#defUi .dp-pn .brk{margin-top:6px;font-size:13px;color:#9a5b3a}
#defUi .dp-pn .em3{border:1.5px dashed #c9a46a;border-radius:10px;padding:10px 14px;font-size:14px;color:#8a745c}#defUi .dp-pn .em3 b{color:#5a4028;font-size:16px;margin-right:8px}
#defUi .dp-pn .ft{display:flex;align-items:center;gap:16px;margin-top:6px}#defUi .dp-pn .ft.c{justify-content:center}#defUi .dp-pn .ft .tx{flex:1;font-size:13.5px;color:#6b5540;line-height:1.5}#defUi .dp-pn .ft .tx b{color:#3a2a1b}
#defUi .dp-go{font:600 17px var(--hf,"MaruBuri",serif);color:#3a2a1b;padding:10px 30px;border-radius:9px;border:1.5px solid #a8782f;background:linear-gradient(#fbe7a6,#e8bb5e);box-shadow:0 2px 0 #b98b3c;cursor:pointer;white-space:nowrap}#defUi .dp-go.okb{padding:10px 64px}#defUi .dp-res .lrs{padding:0}#defUi .dp-pn,#defUi .df-top.dh{user-select:none}
#defUi .dp-res .win{display:flex;align-items:center;justify-content:center;gap:18px}#defUi .dp-res .seal{width:74px;height:74px;box-sizing:border-box;border-radius:50%;border:3.5px double #9a3b26;color:#9a3b26;font-size:21px;font-weight:700;display:flex;align-items:center;justify-content:center;transform:rotate(-9deg);background:rgba(154,59,38,.06)}
#defUi .dp-res .win div b{display:block;font-size:20px;font-weight:700}#defUi .dp-res .win div span{font-size:14px;color:#6b5540}
#defUi .dp-res .rw{display:grid;grid-template-columns:repeat(2,1fr);gap:10px}#defUi .dp-res .rw div{text-align:center;padding:9px 6px}#defUi .dp-res .rw small{display:block;font-size:13px;color:#6b5540}#defUi .dp-res .rw b{font-size:21px;font-weight:700}
#defUi .dp-res .lr{display:grid;grid-template-columns:140px 1fr 70px 90px;align-items:center;gap:10px;padding:9px 16px;font-size:14.5px}#defUi .dp-res .lr+.lr{border-top:1px solid #e3d3b6}#defUi .dp-res .lr b{font-size:15.5px;font-weight:700}#defUi .dp-res .lr .k{text-align:right}#defUi .dp-res .lr .mut{font-size:13px}
#defUi .dp-res .dp-g2{display:grid;grid-template-columns:1fr 1fr;gap:18px}#defUi .dp-res .dp-g2 span{display:flex;justify-content:space-between;font-size:13.5px;font-weight:600}#defUi .dp-res .dp-g2 span small{font-weight:400;font-size:12px;color:#6b5540}#defUi .dp-res .dp-g2 i{display:block;height:9px;border-radius:5px;background:#d6c6aa;margin-top:5px;overflow:hidden}#defUi .dp-res .dp-g2 i u{display:block;height:100%;background:#7d9a4e}
#defUi .dp-res .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}#defUi .dp-res .two div{padding:10px 14px;font-size:14px;line-height:1.5}
/* 139절 16 (42-408): 단추 크기 셋 — 보통(방책 고치기) 13 · 26 / 큰(맞서기 · 확인) 15 · 33 / 칸 안의 세는 단추 20 */
#defUi .dp-pn .fixb{font-size:13px;font-weight:600;height:26px;padding:0 11px;border-radius:8px;line-height:1;box-sizing:border-box}
#defUi .dp-go,#defUi .dp-go.okb{font-size:15px;height:33px;padding:0 20px;border-radius:9px;line-height:1;box-sizing:border-box}
#defUi .dp-pn .sb2{height:20px;padding:0 7px;font-size:13px;border-radius:6px;line-height:1;display:inline-flex;align-items:center;justify-content:center}
#defUi .dp-pn .sb2.st{width:20px;padding:0;font-size:14px}#defUi .dp-pn .pb>b{font-size:14px;font-weight:700;min-width:16px;text-align:center}#defUi .dp-res .two b{display:block;font-size:14px;color:#5a4028;margin-bottom:2px}
/* 140절 바 (42-419 · VN-38): 방어선 보기 — 시안 V7_1217_fortview_after (화면 px) */
#defUi .df-top.fv-top{left:400px;top:8px;transform:none;width:1120px;height:50px;box-sizing:border-box;gap:0;padding:0 20px;border-radius:12px;background:linear-gradient(#fdf3dc,#f0e0bf);border:2.5px solid #7a5234;box-shadow:0 3px 8px rgba(30,20,10,.45);color:#3a2a1b;font:400 13.5px var(--hf,"MaruBuri",serif);line-height:normal;white-space:nowrap}
#defUi .fv-top>span{padding:0 16px;border-right:1.5px solid #cdb893}#defUi .fv-top>span:first-child{padding-left:0}#defUi .fv-top>span:last-child{border:0;padding-right:0}#defUi .fv-top b{font-weight:700}#defUi .fv-top .sp{flex:1;border:0;padding:0}
#defUi .df-close.fv-back{left:20px;top:12px;height:33px;padding:0 20px;font:600 15px var(--hf,"MaruBuri",serif);line-height:1;color:#3a2a1b;border-radius:9px;border:1.5px solid #b79a6f;background:linear-gradient(#fffaf0,#f1e3c8);box-shadow:0 2px 0 #cdb690;box-sizing:border-box}
#defUi .df-list.fv-side{left:20px;top:62px;width:330px;min-width:0;box-sizing:border-box;padding:14px 14px 12px;gap:10px;border-radius:12px;background:linear-gradient(#fdf3dc,#f0e0bf);border:2.5px solid #7a5234;box-shadow:0 3px 8px rgba(30,20,10,.45);font-family:var(--hf,"MaruBuri",serif);color:#3a2a1b;line-height:normal}
#defUi .fv-side h3{margin:0;font-size:17px;font-weight:700}
#defUi .fv-side .fc{box-sizing:border-box;width:298px;min-height:100px;border-radius:9px;background:#fffaf0;border:1.5px solid #b79a6f;padding:9px 11px 10px;cursor:pointer}
#defUi .fv-side .fc.on{border:2px solid #2f7f76;background:#e4f3ee}
#defUi .fv-side .t{display:flex;align-items:baseline;gap:8px}#defUi .fv-side .t b{font-size:16px;font-weight:700}#defUi .fv-side .t small{flex:1;font-size:13px;color:#6b5540}
#defUi .fv-side .dots{display:flex;gap:4px;align-self:center}#defUi .fv-side .dots i{width:6px;height:6px;border-radius:50%;background:#cdbfa6}#defUi .fv-side .dots i.on{background:#c98a2e}
#defUi .fv-side .fx{font-size:13px;margin-top:4px;line-height:1.45}#defUi .fv-side .fx em{font-style:normal;color:#6b5540}
#defUi .fv-side .ac{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:7px}#defUi .fv-side .why{font-size:13px;color:#9a5b3a}
#defUi .fv-side .fvb{height:26px;padding:0 11px;font:600 13px var(--hf,"MaruBuri",serif);line-height:1;color:#3a2a1b;border-radius:8px;border:1.5px solid #a8782f;background:linear-gradient(#fbe7a6,#e8bb5e);box-shadow:0 2px 0 #b98b3c;cursor:pointer;white-space:nowrap}#defUi .fv-side .fvb:disabled{opacity:.45;cursor:default}
#defUi .fv-side .mut{font-size:13px;color:#7a6550;line-height:1.4}`;
  function build() {
    if (!cv) { const sty = document.createElement('style'); sty.textContent = CSS; document.head.appendChild(sty);
      cv = document.createElement('canvas'); cv.id = 'defCv'; cv.width = VW; cv.height = VH; stage.ui.appendChild(cv); g = cv.getContext('2d');
      ui = document.createElement('div'); ui.id = 'defUi'; stage.ui.appendChild(ui); ui.addEventListener('click', onClick);
      let drag = null; const toB = e => { const r = cv.getBoundingClientRect(), k = r.width / VW || 1; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; };
      cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: cam.t, moved: 0 }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (st && st.view) { const [px, py] = toB(e), h = ftHit(px, py); st.hov = h; cv.style.cursor = h ? 'pointer' : 'grab'; } if (!drag || !st) return; drag.moved = Math.max(drag.moved, Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y)); const k = cv.getBoundingClientRect().width / VW || 1, dx = (e.clientX - drag.x) / k, dy = (e.clientY - drag.y) / k; cam.t = Math.max(0, Math.min(1, drag.t - (dx / VW - dy / 1120) / 2)); st.camGoal = null; cam.hand = st.t; });   // 끌기: 길을 따라서만
      cv.addEventListener('pointerup', e => { const d = drag; drag = null; if (!st || !st.view || !d || d.moved > 8) return; const [px, py] = toB(e), id = ftHit(px, py); st.selFt = id; ftCard(); });   /* 117절: 평소의 판 — 누르면 그 자리의 카드 (끌기와 가름) */
      root.addEventListener('keydown', e => { if (e.key === 'Escape' && DF.on && st && st.view) { if (st.selFt) { st.selFt = null; ftCard(); } else closeView(); } }); }
    cv.style.display = 'block'; ui.style.display = 'block';
    ui.innerHTML = '<div class="df-top"></div><canvas class="df-mini" width="288" height="165"></canvas>' + (st && st.view ? `<button class="df-close fv-back" data-df="close">← ${root.UI && root.UI.afterFort ? '침공 준비로' : '닫기'}</button><div class="df-list fv-side"></div>` : '<div class="df-sp"><button data-df="sp" data-v="1" class="on">×1</button><button data-df="sp" data-v="2">×2</button><button data-df="sp" data-v="4">×4</button></div>') + '<div class="df-slot"></div>';
    mm = ui.querySelector('.df-mini'); mm.addEventListener('click', e => { if (!st) return; const r = mm.getBoundingClientRect(), k = r.width / 288, x = (e.clientX - r.left) / k / MS, y = (e.clientY - r.top) / k / MS; cam.t = camFor(x, y); st.camGoal = null; cam.hand = st.t; });   // 미니맵을 누르면 그곳으로
  }
  function ftList() {   /* 133절 바 ㉯ → 140절 바 (42-419 · VN-38): 왼쪽 종이 판 — 건물의 칸(298 × 100) · 짓기 단추 · 까닭은 옆에 · 칸을 누르면 그 자리로(고른 것 = 청록) */
    const el = ui && ui.querySelector('.df-list'), v = st && st.view && root.GuildGame.ftView(st.s); if (!el || !v) return;
    const whyT = r => r.lv >= 3 ? '다 올렸습니다' : r.why ? (/^\d+G 모자랍니다$/.test(r.why) ? '금고가 ' + r.why : r.why) : '';
    el.innerHTML = '<h3>방어 건물</h3>' + v.rows.map(r => `<div class="fc${st.selFt === r.id ? ' on' : ''}" data-df="ftgo" data-id="${r.id}"><div class="t"><b>${r.name}</b><small>${r.lineName} · ${r.lv ? 'Lv ' + r.lv : '아직 없음'}</small><span class="dots">${[0, 1, 2].map(k => `<i class="${k < r.lv ? 'on' : ''}"></i>`).join('')}</span></div><div class="fx">${r.lv ? `<em>지금</em> ${esc(r.now)}${r.next ? ` → <em>다음</em> ${esc(r.next)}` : ''}` : `<em>지으면</em> ${esc(r.next || '')}`}</div><div class="ac">${whyT(r) ? `<span class="why">${whyT(r)}</span>` : ''}${r.cost != null ? `<button class="fvb go" data-df="ftbuy" data-id="${r.id}" ${r.why ? 'disabled' : ''}>${r.lv ? '올리기' : '짓기'} ${r.cost}G</button>` : ''}</div></div>`).join('') + '<div class="mut">건물은 세 번까지 올릴 수 있습니다 · 지은 건물은 침공에서 패배해도 남습니다</div>'; }
  /* ===== 138절 다 · 라 (결정 42-403 ~ 42-406 · 시안 v7_1217/src/V7_1217_raid_prep_popup · raid_result_popup.html): 위의 띠 · 정비 창 · 결과 창 — 화면 px 그대로(판은 1920 × 1080) ===== */
  const ORD = ['첫째', '둘째', '셋째', '넷째', '다섯째'], esc = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rvOf = () => { const G = root.GuildGame; return (G.raidView && st && st.s && G.raidView(st.s)) || {}; };
  const potHeal = () => { const B = ((root.GAME_DATA || {}).balance || {}).combat || {}, c = ((st && st.s && st.s.cfg && st.s.cfg.combat) || {}).potionHeal || B.potionHeal; return Math.round(((Array.isArray(c) ? c[0] : c) || 0.3) * 100); };
  function hud() {
    const el = ui && ui.querySelector('.df-top'); if (!el || !st) return; if (st.view) return viewTop(); const N = root.GuildGame.LINE_NAME;
    const sum = L => { let h = 0, m = 0, n = 0; for (const a of st.actors.values()) if (a.L === L) { n++; m += a.maxHp; h += a.down ? 0 : Math.max(0, a.hp); } return { h, m, n }; };
    const gz = (name, h, m, em, brk) => `<div class="gz${em ? ' em' : ''}${brk ? ' brk' : ''}"><span>${name}<small>${em ? '비어 있음' : brk ? '뚫림' : `${fmt(h)} / ${fmt(m)}`}</small></span><i>${em || brk ? '' : `<u style="width:${Math.round(Math.max(0, Math.min(1, h / Math.max(1, m))) * 100)}%"></u>`}</i></div>`;
    const ln = L => { const o = sum(L); return gz(N[L], o.h, o.m, !o.n, st.broken[L] != null); };
    el.classList.add('dh');
    el.innerHTML = ln(0) + ln(1) + gz('방책', st.bar, st.barMax || st.bar, false, false) + ln(2) + gz('마을', st.town, st.townMax, false, false)
      + `<div class="wvn">무리 ${Math.min(st.wave + 1, st.total)} / ${st.total}<small>${esc(rvOf().name || '정체 모를 적')}</small></div>`;
    // 게이지 = 그 선에 선 사람의 체력의 합 (규칙이 준 기록을 재생한 값)
  }
  const fmt = n => Math.round(n).toLocaleString('ko-KR');
  function showPrep() {   // 정비 창 — 방어선별로 묶음 · 2차에 방책 고치기 · 다음 무리의 길
    const G = root.GuildGame, v = G.mainLiveView(st.s); if (!v) return; st.bar = v.bar; st.town = v.town; st.wave = v.wave;
    const RV = rvOf(), wk = (RV.waves || [])[v.wave] || {}, nx = v.next, gold = st.s.gold, pr = v.price;
    const way = nx ? (nx.sky == null ? '' : nx.sky ? ' · 하늘로 옵니다(1 · 2차를 건너뜀)' : ' · 땅으로 옵니다') : '';
    const nxT = nx ? `${wk.name ? esc(wk.name) : '정체 모를 적'}${nx.boss ? (wk.name ? ' (우두머리)' : '') : wk.n != null ? ' ×' + wk.n : ''}${way}` : '';
    const tipAdd = `물약 1개 · ${pr}G|금고 ${fmt(gold)}G → ${fmt(gold - pr)}G\n체력이 낮아지면 스스로 마십니다 · 최대 체력의 ${potHeal()}% 회복 · 한 사람 3개까지`;
    const unit = u => { const k = u.hp / Math.max(1, u.maxHp), poor = gold < pr, full = u.pots >= 3, addWhy = full ? '한 사람 3개까지' : poor ? '금고가 모자랍니다' : null;
      const add = (lab, cls) => `<button class="sb2${cls || ''}${lab === '+' ? ' st' : ''}" data-df="pot" data-id="${u.id}" data-n="1" ${addWhy ? `disabled title="${addWhy}"` : `title="${esc(tipAdd)}"`}>${lab}</button>`;
      return `<div class="u${u.down ? ' dn' : ''}"><div class="n"><b>${esc(u.name)}</b><small>${esc(u.cls)} Lv ${u.lv}</small>${u.fav ? '<span class="fv">유리</span>' : ''}${u.down ? '<span class="dnx">쓰러짐</span>' : ''}</div>
        <div class="h"><i><u class="${k < 0.75 ? 'lo' : ''}" style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></u></i>${fmt(u.hp)} / ${fmt(u.maxHp)}</div>
        <div class="p"><span class="mut">물약${u.pots ? '' : ' 0'}</span><span class="pb">${u.pots ? `<button class="sb2 st" data-df="pot" data-id="${u.id}" data-n="-1" title="물약 1개를 되돌립니다 · ${pr}G를 돌려받습니다">−</button><b>${u.pots}</b>${add('+')}` : add('+ 물약')}</span></div></div>`; };
    const fixWhy = v.fixNo ? v.fixNo : v.bar >= v.barMax ? '방책이 멀쩡합니다' : v.fixGot < v.fixNeed ? `참나무 가지가 ${v.fixNeed}개 있어야 합니다` : null;
    const DESC = ['무리마다 각자의 첫 공격 ×2', null, '마지막 선 — 넘은 적은 마을을 칩니다'];
    const line = l => { if (!l.units.length && l.broke == null) return `<div class="em3"><b>${esc(l.name)}</b>아무도 세우지 않았습니다 — 여기까지 온 적은 마을을 칩니다</div>`;
      const right = l.L === 1 && l.broke == null ? `${fixWhy ? `<span class="why">${fixWhy}</span>` : ''}<button class="fixb" data-df="fix" ${fixWhy ? `disabled title="${fixWhy}"` : ''}>방책 고치기 · 가지 ${v.fixNeed}개</button>` : l.broke != null ? '<span class="bad">뚫림</span>' : `<span class="ok">버팀 · 잡은 수 ${l.kills}</span>`;
      return `<div class="ln"><div class="t"><b>${esc(l.name)}</b><small>${l.L === 1 ? `방책 ${fmt(v.bar)} / ${fmt(v.barMax)}` : DESC[l.L]}</small>${right}</div>${l.broke == null ? `<div class="us">${l.units.map(unit).join('')}</div>` : `<div class="brk">${ORD[l.broke] || l.broke + 1 + '번째'} 무리에 뚫렸습니다 — 이번 침공에 다시 서지 않습니다</div>`}</div>`; };
    ui.querySelector('.df-slot').innerHTML = `<div class="dp-pq">정비 — ${ORD[v.wave - 1] || v.wave + '번째'} 무리를 막았습니다</div><div class="dp-pn">${nx ? `<div class="nx">다음은 <b>${ORD[v.wave] || v.wave + 1 + '번째'} 무리</b> — ${nxT}</div>` : ''}${v.byLine.map(line).join('')}
      <div class="ft"><div class="tx">물약 1개 <b>${pr}G</b> · 금고 <b>${fmt(gold)}G</b><br>싸움이 시작되면 손을 쓸 수 없습니다. 물약과 방책은 지금 챙깁니다.</div><button class="dp-go" data-df="go">${ORD[v.wave] || v.wave + 1 + '번째'} 무리 맞서기</button></div></div>`;   /* [임시 글] */
  }
  function showResult() {   // 결과 창 — 도장 · 받은 것 셋 · 선의 표 · 방책과 마을 · 잘된 것과 모자랐던 것
    const G = root.GuildGame, R = (st.s.raid && st.s.raid.result) || {}, L = (R.lines && R.lines.lines) || [], nm = R.name || rvOf().name || '침공';
    const SEAL = { full: '완승', narrow: '신승', lose: '피해' }[R.kind] || '';
    const SAY = { full: ['세 무리를 모두 막았습니다', '마을은 다치지 않았습니다'], narrow: ['막아 냈지만 마을이 다쳤습니다', R.lines ? `마을 ${fmt(R.lines.town)} / ${fmt(R.lines.townMax)}` : ''], lose: ['막지 못했습니다', `마을이 피해를 입었습니다${R.pop ? ` · 인구 −${R.pop}명` : ''}`] }[R.kind] || ['', ''];   /* [출발값] */
    const jo = (w, a, b) => { const c = (w || '').charCodeAt((w || '').length - 1) - 0xac00; return w + (c >= 0 && c <= 11171 && c % 28 ? a : b); };
    const title = R.kind === 'lose' ? `${esc(nm)}에 뚫렸습니다` : `${esc(jo(nm, '을', '를'))} 막았습니다`;
    const rw = (k, v) => `<div class="card"><small>${k}</small><b>${v}</b></div>`;
    const gave = R.kind !== 'lose' && R.gold;
    const row = l => `<div class="lr"><b>${esc(l.name)}</b>${l.who.length ? `<span>${l.who.map(esc).join(' · ')}</span>` : '<span class="mut">아무도 세우지 않음</span>'}${!l.who.length ? '<span class="mut">—</span><span class="k mut">—</span>' : `${l.broke == null ? '<span class="ok">버팀</span>' : '<span class="bad">뚫림</span>'}<span class="k">잡은 수 <b>${l.kills}</b></span>`}</div>`;
    const bm = G.barMaxOf ? G.barMaxOf(st.s) : 100, bar = R.lines ? R.lines.bar : 0, town = R.lines ? R.lines.town : 0, tm = R.lines ? R.lines.townMax : 100;
    const g2 = (k, a, m) => `<div><span>${k}<small>${fmt(a)} / ${fmt(m)}</small></span><i><u style="width:${Math.round(Math.max(0, Math.min(1, a / Math.max(1, m))) * 100)}%"></u></i></div>`;
    const best = L.slice().sort((a, b) => b.kills - a.kills)[0], worst = L.filter(l => l.broke != null).sort((a, b) => a.broke - b.broke)[0], held = L.filter(l => l.who.length && l.broke == null);
    const good = (R.ops || []).map(x => `${root.UI && UI.opName ? UI.opName(x) : x}${jo(root.UI && UI.opName ? UI.opName(x) : x, '을', '를').slice(-1)} 해냈습니다.`);
    if (best && best.kills) good.push(`${best.name}에서 ${best.kills}마리를 잡았습니다.`);
    const F = R.lines && R.lines.fort;   /* 117절 나-2: 건물이 한 일 — 셀 수 있는 것만 [임시 글] */
    if (F) { if (F.tower) good.push(`망루(Lv ${F.tower})가 1차 선의 피해를 +${Math.round(F.towerAdd * 100)}% 올렸습니다${F.kills0 ? ` — 1차에서 ${F.kills0}마리` : ''}.`);
      if (F.barAdd) { const used = Math.max(0, F.barStart - R.lines.bar - (R.lines.barCrush || 0)); good.push(`돌 방책이 내구 +${F.barAdd}을 더했습니다${used ? ` — 방책이 ${Math.round(used)}을 맞았습니다${used > F.barBase ? '(돌 방책이 없었다면 무너졌습니다)' : ''}` : ''}.`); }
      if (F.wallAdd) good.push(`마을 방벽이 내구 +${F.wallAdd}을 더했습니다${F.townHit ? ` — 마을이 ${F.townHit}을 맞았습니다${F.townHit >= F.townBase && R.lines.town > 0 ? '(방벽이 없었다면 졌습니다)' : ''}` : ''}.`); }
    const bad = []; if (worst) bad.push(`${worst.name}${jo(worst.name, '이', '가').slice(-1)} ${ORD[worst.broke] || worst.broke + 1 + '번째'} 무리에 뚫렸습니다${worst.who.length <= 1 ? ' — 사람이 적었습니다' : ''}.`); else if (held.length) bad.push('없음 — 세 선이 모두 버텼습니다.');
    if (R.lines && R.lines.barCrush) bad.push('2차가 뚫린 뒤 적이 방책을 부쉈습니다.'); if (R.down) bad.push(`쓰러진 모험가 ${R.down}명은 한동안 쉬어야 합니다.`);   /* [임시 글] */
    ui.querySelector('.df-slot').innerHTML = `<div class="dp-pq">${title}</div><div class="dp-pn dp-res"><div class="win"><div class="seal">${SEAL}</div><div><b>${SAY[0]}</b><span>${SAY[1]}</span></div></div>
      <div class="rw">${rw('왕궁의 보상', gave ? fmt(R.gold) + 'G' : '—')}${rw('명성', R.kind === 'full' && R.fame ? '+' + R.fame : '—')}</div>
      <div class="card lrs">${L.map(row).join('')}</div><div class="dp-g2">${g2('방책', bar, bm)}${g2('마을', town, tm)}</div>
      <div class="two"><div class="card"><b>잘된 것</b>${good.length ? good.map(esc).join('<br>') : '—'}</div><div class="card"><b>모자랐던 것</b>${bad.length ? bad.map(esc).join('<br>') : '—'}</div></div>
      <div class="ft c"><button class="dp-go okb" data-df="end">확인</button></div></div>`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-df]'); if (!b || !st || b.disabled) return; const k = b.dataset.df, G = root.GuildGame;
    if (k === 'sp') { st.sp = +b.dataset.v; ui.querySelectorAll('[data-df="sp"]').forEach(x => x.classList.toggle('on', x === b)); }
    else if (k === 'pot') { if (G.mainBuy(st.s, +b.dataset.id, +b.dataset.n) && root.UI && root.UI.hud) root.UI.hud(); showPrep(); }
    else if (k === 'fix') { const r = G.raidFixBar(st.s); if (!r.ok && root.UI && root.UI.toast) root.UI.toast(r.why, 'warn'); showPrep(); }
    else if (k === 'go') { ui.querySelector('.df-slot').innerHTML = ''; nextWave(); }
    else if (k === 'end') finish();
    else if (k === 'close') closeView();
    else if (k === 'ftx') { st.selFt = null; ftCard(); }
    else if (k === 'ftgo') { const id = b.dataset.id, p = B(BOARD.ft[id][0], BOARD.ft[id][1]); st.camGoal = camFor(p[0], p[1]); st.selFt = id; ftCard(); ftList(); }   /* 133절 바 ㉯ */
    else if (k === 'ftbuy') { const id = b.dataset.id, r = G.ftBuy(st.s, id); if (r.ok) { const [cx, cy] = camXY(cam.t), [x, y] = ftAt(id, cx, cy); num(x + cx, y + cy - 90, G.FT_NAME[id] + (r.lv > 1 ? ` Lv ${r.lv}` : ''), '#ffe36b'); st.bar = G.barMaxOf(st.s); st.barMax = st.bar; st.town = G.townMaxOf(st.s); st.townMax = st.town; if (root.UI && root.UI.hud) root.UI.hud(); } else if (root.UI && root.UI.toast) root.UI.toast(r.why, 'warn'); ftCard(); }
  }
  // ---------- 117절 나-1: 평소의 방어선 판(보기) — 싸움 없이 열어 건물을 짓는 곳 · 열린 동안 시간이 섬 ----------
  function openView(s) {
    if (root.RaidField && root.GuildGame.RTON && root.GuildGame.RTON(s)) return root.RaidField.openBuild(s);   /* 198절 다: 새 침공의 판은 건설 화면으로(침공 쪽의 「건물 짓기」 · 마을의 방어선 단추 모두) */
    const G = root.GuildGame; if (DF.on || !s || !G.FTON || !G.FTON(s)) return false; if (s.raid && (s.raid.st === 'place' || s.raid.st === 'live')) return false;
    DF.on = true; st = { s, view: true, t: 0, actors: new Map(), foes: [], q: [], ev: [], ei: 0, nums: [], banner: null, sp: 1, phase: 'view', total: 0, title: '', camGoal: null, bar: G.barMaxOf(s), barMax: G.barMaxOf(s), town: G.townMaxOf(s), townMax: G.townMaxOf(s), broken: [null, null, null], wave: 0, hov: null, selFt: null };
    st.prevSpeed = hooks.getSpeed ? hooks.getSpeed() : 1; if (hooks.setSpeed) hooks.setSpeed(0);
    if (root.UI && root.UI.close) root.UI.close(); if (root.Town && root.Town.active) root.Town.close();
    seasonPick(s); build(); document.body.classList.add('invOn'); cam.t = 0; camTo(1, true); cam.t = st.camGoal; st.camGoal = null;
    /* 140절 바: 다음 침공의 글은 위의 띠로(viewTop) */
    ftList(); { const T = s.tut || (s.tut = { seen: {} }), S = T.seen || (T.seen = {}); if (!S.dfView) { S.dfView = s.week + 1; banner('여기서 방어 건물을 짓습니다', '자리를 누르거나 왼쪽 목록에서 고르세요', 2.8); } }   /* 133절 바 ㉯ ㉰ [임시 글] — 처음 한 번 */
    last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop); return true;
  }
  function closeView() { if (!st || !st.view) return; const cb = root.UI && root.UI.afterFort; if (root.UI) root.UI.afterFort = null; finish(); if (cb) cb(); }   /* 133절 라-6 ㉰: 리퀘스트에서 열었으면 그 쪽으로 돌아감 */
  DF.openView = openView; DF.closeView = closeView; DF.viewOn = () => !!(DF.on && st && st.view);
  DF.bannerOn = () => !!(st && st.banner && now() < st.banner.t1);   /* 161절 가: 처음의 띠 글(「여기서 방어 건물을 짓습니다」)이 떠 있는가 — 튜토리얼이 그 뒤에 「짓기」를 빛냄 */
  DF.check = function (s) {   // 화면의 고리가 프레임마다: 작은 침공이 방어선 판으로 열리면 시작 · 배치를 기다리면 배치 화면을 엶
    if (!s || !s.raid) return; const G = root.GuildGame;
    if (!DF.on && s.raid.st === 'live' && root.RaidBattle && G.RTON && G.RTON(s)) root.RaidBattle.begin(s);   /* 199절: 새 침공의 방어전 */
    else if (!DF.on && s.raid.st === 'live' && s.raid.run && s.raid.run.lines) begin(s);
    else if (s.raid.st === 'place' && root.UI && root.UI.raidPlaceOpen && !(root.UI.popupName && root.UI.popupName())) root.UI.raidPlaceOpen();
  };
  DF.view = () => st ? { t: st.t, cam: cam.t, camXY: camXY(cam.t), phase: st.phase, actors: [...st.actors.values()].map(a => ({ id: a.id, L: a.L, x: a.x, y: a.y, hp: a.hp, down: a.down })), foes: st.foes.filter(f => !f.dead && f.alpha > 0.2).map(f => ({ x: f.x, y: f.y, sky: f.sky })), bar: st.bar, town: st.town, broken: st.broken.slice(), imgOk } : null;   // 시험용: 화면이 그린 것
  DF._prep = () => { if (st && st.phase === 'prep') showPrep(); };   // 시험용: 정비 창을 다시 그림
  DF.init = function (st0, getState, h) { stage = st0; getS = getState; hooks = h || {}; };
  DF.kit = () => { st = null; build(); cv.style.display = 'none'; return ui; };   // 199절: 위 띠 · 속도 단추 · 창의 틀만 빌려줌(판은 raidbattle.js가 그림)
  DF.B = B; DF.BOARD = BOARD;
  root.Defense = DF;
})(this);
