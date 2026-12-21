/* 06 움직이는 시안 — 침공 한 판 (예고 → 정찰 → 건설 → 배치 → 방어전 → 결과)
   기획 설명용 그림이다. 게임 코드가 아니며 숫자는 흐름을 보이기 위한 가정값이다. */
(function () {
  'use strict';
  var A = '../../../prototype/assets/';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), g = cv.getContext('2d'), W = 1920, H = 1100, K = 0.5;
  // ---------- 굽이길 맵 (구조도): 진행(gy)을 길 위의 거리로, 좌우(gx)를 길의 폭으로 옮긴다 ----------
  var PTS = [], CUM = [0];
  (function () { var a, r = Math.PI / 180, i; PTS.push([-240, 220]); PTS.push([1480, 220]);
    for (a = -80; a <= 90; a += 10) PTS.push([1480 + 170 * Math.cos(a * r), 390 + 170 * Math.sin(a * r)]);
    PTS.push([480, 560]);
    for (a = -100; a >= -270; a -= 10) PTS.push([480 + 170 * Math.cos(a * r), 730 + 170 * Math.sin(a * r)]);
    PTS.push([1960, 900]);
    for (i = 1; i < PTS.length; i++) CUM.push(CUM[i - 1] + Math.hypot(PTS[i][0] - PTS[i - 1][0], PTS[i][1] - PTS[i - 1][1])); })();
  var S0 = 300, ANC = [[83, -180], [80.5, 0], [66, 940], [49.5, 2134], [42, 2434], [20, 4388], [17, 4660], [9, 4900]];
  function SOF(gy) { if (gy >= 83) return -180 - (gy - 83) * 72; if (gy <= 9) return 4900 + (9 - gy) * 30; for (var i = 0; i < ANC.length - 1; i++) if (gy <= ANC[i][0] && gy >= ANC[i + 1][0]) return ANC[i][1] + (ANC[i + 1][1] - ANC[i][1]) * (ANC[i][0] - gy) / (ANC[i][0] - ANC[i + 1][0]); return 0; }
  function AT(q) { q += S0; if (q <= 0) return [PTS[0][0] + q, PTS[0][1], 1, 0]; var i = 1; while (i < CUM.length - 1 && CUM[i] < q) i++; var a = PTS[i - 1], c = PTS[i], L = CUM[i] - CUM[i - 1], u = Math.min(1, (q - CUM[i - 1]) / L); return [a[0] + (c[0] - a[0]) * u, a[1] + (c[1] - a[1]) * u, (c[0] - a[0]) / L, (c[1] - a[1]) / L]; }
  var B = function (gx, gy) { var p = AT(SOF(gy)), lat = (gx - 10) * 26; return [p[0] - p[3] * lat, p[1] + p[2] * lat]; };
  function HX(gy) { return AT(SOF(gy))[2]; }
  var GATE = B(10, 17), SKY0 = [40, 330];
  function FP(f) { if (f.T.fly && f.state === 'fly' && f.gy > 27) { var e = B(3, 27), u = Math.max(0, Math.min(1, (83 - f.gy) / 56)); return [SKY0[0] + (e[0] - SKY0[0]) * u + (f.gx - 3) * 26, SKY0[1] + (e[1] - SKY0[1]) * u + f.off[1] * 14]; } return B(f.gx, f.gy); }
  var IM = {}; function img(p) { if (!IM[p]) { IM[p] = new Image(); IM[p].src = A + p; } return IM[p]; }
  function ok(i) { return i.complete && i.naturalWidth > 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------- 값 (가정) ----------
  var LINE = [66, 42, 20], FOEGY = [68.3, 44.6, 22.3], LNAME = ['1차 방어선', '2차 방어선', '3차 방어선'];
  var CLS = {
    warrior: { ko: '전사', hp: 300, dmg: 10, cd: 0.9, block: 2, kind: 'weapon', range: 0, atk: { m: 'attack_horiz', f: 'attack_slash' } },
    rogue: { ko: '도적', hp: 170, dmg: 11, cd: 0.8, block: 1, kind: 'weapon', range: 0, crit: 0.3, atk: { m: 'attack_stab', f: 'attack_stab' } },
    mage: { ko: '마법사', hp: 130, dmg: 12, cd: 1.5, block: 1, kind: 'magic', range: 9, splash: 3, atk: { m: 'attack_strike', f: 'attack_strike' } },
    cleric: { ko: '성직자', hp: 150, dmg: 7, cd: 1.4, block: 1, kind: 'holy', range: 7, heal: 20, atk: { m: 'attack_bless', f: 'attack_bless' } },
    archer: { ko: '궁수', hp: 140, dmg: 11, cd: 1.0, block: 1, kind: 'arrow', range: 15, atk: { m: 'attack_shoot', f: 'attack_shoot' } }
  };
  var FACE = { warrior: 'f-wm', rogue: 'f-rm', mage: 'f-mm', cleric: 'f-cf', archer: 'f-af' };
  var ROSTER = [['실비아', 'warrior', 'f', 0], ['브루노', 'rogue', 'm', 0], ['퀸', 'mage', 'm', 0], ['아론', 'warrior', 'm', 1], ['카스', 'cleric', 'f', 1], ['마야', 'mage', 'f', 1], ['가빈', 'archer', 'f', 2], ['벤', 'archer', 'm', 2]];
  var PLACE_ORDER = [0, 3, 6, 7, 2, 5, 4, 1];
  var FOE = {
    wolf: { ko: '늑대', hp: 36, sp: 4.4, dmg: 5, cd: 1.1, k: 0.8, sd: 'wolf', cost: 1 },
    bat: { ko: '박쥐', hp: 24, sp: 10, dmg: 4, cd: 1.2, k: 0.74, sd: 'bat', fly: 1, cost: 0 },
    wraith: { ko: '망령', hp: 64, sp: 3.4, dmg: 7, cd: 1.3, k: 0.88, sd: 'wraith', ghost: 1, cost: 1 },
    boss: { ko: '우두머리 늑대', hp: 640, sp: 5, dmg: 13, cd: 1.2, k: 1.35, sd: 'wolf_alpha', boss: 1, def: 3, cost: 3 }
  };
  var WAVES = [
    { t: 'wolf', n: 32, iv: 0.2, name: '첫째 무리', sub: '늑대 ×32 · 빠르고 수가 많다' },
    { t: 'bat', n: 16, iv: 0.25, name: '둘째 무리', sub: '박쥐 ×16 · 하늘로 온다' },
    { t: 'wraith', n: 16, iv: 0.32, name: '셋째 무리', sub: '망령 ×16 · 무기는 절반만 통한다' },
    { t: 'boss', n: 1, iv: 1, name: '우두머리', sub: '우두머리 늑대 · 체력이 매우 높다' }
  ];
  var TOWERS = [
    { id: 'tw1', type: 'tower', sx: 1100, sy: 400, name: '망루', where: '굽이 사이 · 길 두 줄', cost: 150, at: 1.5, R: 250, dmg: 7, cd: 1.0, kind: 'arrow' },
    { id: 'tw2', type: 'tower', sx: 1250, sy: 740, name: '망루', where: '3차 앞 · 하늘길', cost: 150, at: 4, R: 260, dmg: 7, cd: 1.0, kind: 'arrow' },
    { id: 'mg', type: 'magic', sx: 1480, sy: 400, name: '마법탑', where: '굽이 안쪽', cost: 200, at: 6.5, R: 240, dmg: 12, cd: 1.7, kind: 'magic', splash: 2 },
    { id: 'trap', type: 'trap', gx: 10, gy: 73, name: '가시 함정', where: '첫 길 위', cost: 100, at: 9 }
  ];
  var CARDS = [
    { opts: [['화살촉 보급', '화살 피해 +40%'], ['일제 사격', '다음 무리가 마을 앞에 닿으면 화살을 퍼붓는다'], ['방책 수리', '방책 내구 +50']], pick: 0, fn: function (b) { b.mods.arrow = 1.4; } },
    { opts: [['응급 치료', '전원 체력 25% 회복'], ['성수 살포', '마법 · 신성 피해 +40%'], ['성벽 보강', '마을 내구 +40']], pick: 1, fn: function (b) { b.mods.magic = 1.4; } },
    { opts: [['급소 표식', '우두머리가 급소를 더 자주 맞는다'], ['방책 수리', '방책 내구 +50'], ['독려', '다음 무리 동안 공격 속도 ↑']], pick: 2, fn: function (b) { b.cheerNext = 1; } }
  ];
  var SLOTS = [[700, 400], [1100, 400], [1480, 400], [480, 740], [850, 740], [1250, 740], [1580, 740]];

  // ---------- 방어전 계산 ----------
  function newBattle() {
    var b = { t: 0, rnd: mulberry(11), wi: -1, phase: 'pre', timer: 1.6, foes: [], q: [], bar: { hp: 100, max: 100 }, town: { hp: 130, max: 130 }, fx: [], shots: [], broken: [0, 0, 0], mods: { arrow: 1, magic: 1, crit: 0 }, did: {}, card: null, picks: [], cheer: 0, done: false, win: false, dmgBy: [{}, {}, {}, {}], taken: {}, healed: {}, ev: [], fid: 0 };
    b.defs = ROSTER.map(function (r, i) { var C = CLS[r[1]]; var k = ROSTER.filter(function (x, j) { return x[3] === r[3] && j < i; }).length; var nL = ROSTER.filter(function (x) { return x[3] === r[3]; }).length; return { n: r[0], c: r[1], s: r[2], L: r[3], out: !!r[4], k: k, nL: nL, gx: 10 + (k - (nL - 1) / 2) * 2.6, C: C, hp: C.hp, max: C.hp, cd: 0.4 + i * 0.13, atkT: 0, down: false, first: true, healCd: 1.5 }; });
    b.tw = TOWERS.filter(function (t) { return t.type !== 'trap'; }).map(function (t, i) { return { T: t, cd: 0.5 + i * 0.3, atkT: 0 }; });
    return b;
  }
  function ev(b, k, o) { b.ev.push(Object.assign({ k: k, t: b.t }, o || {})); }
  function alive(b, L) { return b.defs.some(function (d) { return d.L === L && !d.down && !d.out; }); }
  function blockOf(b, L) { var s = 0; b.defs.forEach(function (d) { if (d.L === L && !d.down && !d.out) s += d.C.block; }); return s; }
  function engaged(b, L) { var s = 0; b.foes.forEach(function (f) { if (f.state === 'fight' && f.L === L && !f.T.fly) s += f.T.cost; }); return s; }
  function hurt(b, f, base, kind, by, opt) {
    if (f.hp <= 0) return; var m = 1, tag = '';
    if (f.T.ghost) { if (kind === 'weapon' || kind === 'arrow') { m = 0.5; tag = 'half'; } else if (kind === 'magic' || kind === 'holy') { m = 1.5; tag = 'weak'; } }
    if (f.T.fly && kind === 'arrow') { m = 1.5; tag = 'weak'; }
    var d = base * m; if (f.T.def && kind !== 'magic' && kind !== 'trap') d = Math.max(1, d - f.T.def);
    if (opt && opt.crit) tag = 'crit'; if (opt && opt.amb) tag = 'amb';
    f.hp -= d; f.hitT = 0.15; b.fx.push({ k: 'num', sp: FP(f), alt: (f.alt || 0) + 75 * f.T.k, v: Math.round(d), tag: tag, t: 0 });
    if (by && b.wi >= 0) b.dmgBy[b.wi][by] = (b.dmgBy[b.wi][by] || 0) + d;
    if (f.hp <= 0) { f.state = 'dead'; f.deadT = 0; }
  }
  function hurtDef(b, d, v) { if (d.down) return; d.hp -= v; d.hitT = 0.15; b.taken[d.n] = (b.taken[d.n] || 0) + v; if (d.hp <= 0) { d.hp = 0; d.down = true; d.downT = 0; ev(b, 'down', { n: d.n, L: d.L }); if (!alive(b, d.L) && !b.broken[d.L]) { b.broken[d.L] = 1; ev(b, 'broken', { L: d.L }); } } }
  function shot(b, from, f, kind) { b.shots.push({ a: from, f: f, kind: kind, t: 0 }); }
  function dist(f, gx, gy) { var dx = f.gx - gx, dy = f.gy - gy; return Math.sqrt(dx * dx + dy * dy); }
  function step(b, dt) {
    if (b.done) return; b.t += dt; if (b.cheer > 0) b.cheer -= dt; 
    var i, f, d;
    // 무리의 차례
    if (b.phase === 'pre' || b.phase === 'rest') {
      b.timer -= dt;
      if (b.timer <= 0) { b.wi++; var Wv = WAVES[b.wi]; for (i = 0; i < Wv.n; i++) b.q.push({ at: b.t + 0.3 + i * Wv.iv, t: Wv.t }); b.phase = 'wave'; b.defs.forEach(function (x) { x.first = true; }); b.waveT = b.t; b.card = null; ev(b, 'wave', { wi: b.wi }); if (b.cheerNext) { b.cheerNext = 0; b.cheer = 16; ev(b, 'cheer'); } }
    } else if (b.phase === 'wave') {
      while (b.q.length && b.q[0].at <= b.t) { var s = b.q.shift(), T = FOE[s.t]; b.foes.push({ id: b.fid++, type: s.t, T: T, hp: T.hp, max: T.hp, gx: T.fly ? 3 + (b.rnd() - 0.5) * 1.8 : 10 + (b.rnd() - 0.5) * 2.4, gy: T.fly ? 83 : 80.5, alt: T.fly ? 95 : 0, state: T.fly ? 'fly' : 'move', L: -1, cd: T.cd * b.rnd(), at: 0, slow: 0, pass: [0, 0, 0], off: [(b.rnd() - 0.5) * 3.2, b.rnd() * 2.2] }); }
      if (!b.q.length && !b.foes.length) {
        if (b.wi === WAVES.length - 1) { b.done = true; b.win = true; ev(b, 'end'); return; }
        b.phase = 'rest'; b.timer = 4.4; var CD = CARDS[b.wi]; b.card = { opts: CD.opts, pick: CD.pick, wi: b.wi }; b.picks.push(CD.opts[CD.pick][0]); CD.fn(b);
        b.defs.forEach(function (x) { if (b.broken[x.L]) return; if (x.down) { x.down = false; x.hp = x.max * 0.4; } else x.hp = Math.min(x.max, x.hp + x.max * 0.3); });
        ev(b, 'rest', { wi: b.wi });
      }
    }
    // 적
    var barWait = b.foes.filter(function (x) { return x.state === 'bar'; }).length;
    for (i = 0; i < b.foes.length; i++) {
      f = b.foes[i]; if (f.hitT > 0) f.hitT -= dt; if (f.at > 0) f.at -= dt; if (f.slow > 0) f.slow -= dt;
      if (f.state === 'dead') { f.deadT += dt; continue; }
      var sp = f.T.sp * (f.slow > 0 ? 0.55 : 1);
      if (f.state === 'fly') {
        if (f.gy > 27) { f.gy -= sp * dt; }
        else { var tx = 8.4 + f.off[0] * 0.9 + 1.6, ty = 22.6 + f.off[1], dx = tx - f.gx, dy = ty - f.gy, L2 = Math.sqrt(dx * dx + dy * dy); if (L2 < 0.3) { if (alive(b, 2)) { f.state = 'fight'; f.L = 2; f.alt = 45; } else f.state = 'dive'; } else { f.gx += dx / L2 * sp * dt; f.gy += dy / L2 * sp * dt; f.alt = Math.max(45, f.alt - 30 * dt); } }
        continue;
      }
      if (f.state === 'dive') { f.gy -= sp * dt; f.gx += (10 - f.gx) * dt; f.alt = Math.max(10, f.alt - 30 * dt); if (f.gy <= 17.5) { b.town.hp -= 8; ev(b, 'town'); f.state = 'gone'; } continue; }
      if (f.state === 'bar') {
        b.bar.hp -= (f.T.boss ? 8 : 2) * dt; if (f.cd <= 0) { f.at = 0.5; f.cd = f.T.cd; } else f.cd -= dt;
        if (b.bar.hp <= 0 || !alive(b, 1) || f.T.boss || engaged(b, 1) + f.T.cost <= Math.min(3, blockOf(b, 1))) { f.state = 'move'; f.passBar = 1; }
        continue;
      }
      if (f.state === 'fight') {
        if (!alive(b, f.L)) { f.pass[f.L] = 1; f.state = f.T.fly ? 'dive' : 'move'; f.L = -1; continue; }
        if (!f.T.fly) { var sl = f.slot || 0, gxT = f.T.boss ? 10 : 6.7 + (sl % 4) * 2.2, gyT = FOEGY[f.L] + Math.floor(sl / 4) * 1.9 + (f.T.boss ? 1.0 : 0); f.gx += (gxT - f.gx) * Math.min(1, dt * 5); f.gy += (gyT - f.gy) * Math.min(1, dt * 5); }
        if (f.T.boss && f.L < 2) { f.fightT += dt; if (f.fightT > 5) { f.pass[f.L] = 1; ev(b, 'rush', { L: f.L }); f.state = 'move'; f.L = -1; continue; } }
        f.cd -= dt;
        if (f.cd <= 0) { f.cd = f.T.cd; f.at = 0.5; var c = b.defs.filter(function (x) { return x.L === f.L && !x.down && !x.out; }), tank = c.filter(function (x) { return x.c === 'warrior'; }); var tg = tank.length && b.rnd() < 0.65 ? tank[0] : c[Math.floor(b.rnd() * c.length)]; if (tg) hurtDef(b, tg, f.T.dmg); }
        continue;
      }
      // move
      f.gy -= sp * dt; f.gx += ((10 + (f.off[0] * 0.35)) - f.gx) * Math.min(1, dt * 1.5);
      if (!f.trapped && f.gy <= 73) { f.trapped = 1; hurt(b, f, 6, 'trap', '가시 함정'); f.slow = 2.5; if (f.state === 'dead') continue; }
      if (b.bar.hp > 0 && !f.passBar && f.gy <= 51.4 && f.gy > 46 && alive(b, 1)) {
        if (f.T.boss || (barWait === 0 && engaged(b, 1) + f.T.cost <= Math.min(3, blockOf(b, 1)))) f.passBar = 1; else { f.state = 'bar'; f.gy = 51.6 + Math.floor(barWait / 4) * 1.8; f.gx = 7.0 + (barWait % 4) * 2.0; barWait++; continue; }
      }
      for (var L = 0; L < 3; L++) {
        if (f.pass[L]) continue; var e = engaged(b, L);
        if (f.gy <= FOEGY[L] + Math.floor(e / 4) * 1.5 + 0.2 && f.gy > FOEGY[L] - 1.5) {
          if (alive(b, L) && (f.T.boss || e + f.T.cost <= blockOf(b, L))) { f.state = 'fight'; f.L = L; f.fightT = 0; var used = {}; b.foes.forEach(function (x) { if (x.state === 'fight' && x.L === L && !x.T.fly && x !== f) used[x.slot] = 1; }); var q = 0; while (used[q]) q++; f.slot = q; }
          else if (f.gy <= FOEGY[L]) { f.pass[L] = 1; if (alive(b, L)) ev(b, 'leak', { L: L }); }
          break;
        }
      }
      if (f.gy <= 17.5) { b.town.hp -= f.T.boss ? 40 : 8; ev(b, 'town'); f.state = 'gone'; }
    }
    b.foes = b.foes.filter(function (x) { return x.state !== 'gone' && !(x.state === 'dead' && x.deadT > 0.9); });
    if (b.bar.hp < 0) b.bar.hp = 0;
    // 모험가
    var live = b.foes.filter(function (x) { return x.state !== 'dead' && x.hp > 0; });
    b.defs.forEach(function (d) {
      if (d.out) return; if (d.hitT > 0) d.hitT -= dt; if (d.atkT > 0) d.atkT -= dt; if (d.down) { d.downT += dt; return; }
      var C = d.C, rate = b.cheer > 0 ? 1.4 : 1; d.cd -= dt * rate;
      if (C.heal) { d.healCd -= dt; if (d.healCd <= 0) { var al = b.defs.filter(function (x) { return x.L === d.L && !x.down && !x.out && x.hp / x.max < 0.92; }).sort(function (p, q) { return p.hp / p.max - q.hp / q.max; })[0]; if (al) { al.hp = Math.min(al.max, al.hp + C.heal); d.healCd = 2.2; d.atkT = 0.6; b.fx.push({ k: 'heal', d: al, v: C.heal, t: 0 }); b.healed[d.n] = (b.healed[d.n] || 0) + C.heal; return; } d.healCd = 0.4; } }
      if (d.cd > 0) return;
      var pool;
      if (C.range === 0) pool = live.filter(function (x) { return x.state === 'fight' && x.L === d.L && !x.T.fly; });
      else pool = live.filter(function (x) { return Math.abs(x.gy - LINE[d.L]) <= C.range && x.gy < 80 && (C.kind === 'arrow' || !x.T.fly || (x.state === 'fight' && x.L === d.L)); });
      if (!pool.length) { d.cd = 0.15; return; }
      pool.sort(function (p, q) { if (C.kind === 'arrow') return (q.T.fly || 0) - (p.T.fly || 0) || p.gy - q.gy; if (C.kind === 'magic' || C.kind === 'holy') return (q.T.ghost || 0) - (p.T.ghost || 0) || p.gy - q.gy; return (q.T.boss || 0) - (p.T.boss || 0) || p.hp - q.hp; });
      var t0 = pool[0], base = C.dmg, opt = {};
      if (C.kind === 'arrow') base *= b.mods.arrow; if (C.kind === 'magic' || C.kind === 'holy') base *= b.mods.magic;
      if (C.crit && b.rnd() < C.crit + (t0.T.boss ? b.mods.crit : 0)) { base *= t0.T.boss ? 3 : 2; opt.crit = 1; }
      d.cd = C.cd; d.atkT = 0.66; d.face = t0;
      if (C.range) shot(b, d, t0, C.kind);
      hurt(b, t0, base, C.kind, d.n, opt);
      if (C.splash) pool.slice(1).filter(function (x) { return dist(x, t0.gx, t0.gy) <= 2.4; }).slice(0, C.splash - 1).forEach(function (x) { hurt(b, x, C.dmg * 0.9 * (C.kind === 'magic' ? b.mods.magic : 1), C.kind, d.n); });
    });
    // 방어탑
    b.tw.forEach(function (w) {
      if (w.atkT > 0) w.atkT -= dt; w.cd -= dt; if (w.cd > 0) return; var T = w.T;
      var pool = live.filter(function (x) { var q = FP(x); return Math.hypot(q[0] - T.sx, q[1] - T.sy) <= T.R && x.gy < 80.4; }); if (!pool.length) { w.cd = 0.15; return; }
      pool.sort(function (p, q) { return T.kind === 'arrow' ? (q.T.fly || 0) - (p.T.fly || 0) || p.gy - q.gy : (q.T.ghost || 0) - (p.T.ghost || 0) || p.gy - q.gy; });
      var nm = T.name + (T.id === 'tw2' ? ' (3차 앞)' : T.id === 'tw1' ? ' (굽이 사이)' : '');
      w.cd = T.cd; w.atkT = 0.3; shot(b, w, pool[0], T.kind); hurt(b, pool[0], T.dmg * (T.kind === 'arrow' ? b.mods.arrow : b.mods.magic), T.kind, nm);
      if (T.splash) pool.slice(1).filter(function (x) { return dist(x, pool[0].gx, pool[0].gy) <= 2.4; }).slice(0, T.splash - 1).forEach(function (x) { hurt(b, x, T.dmg * 0.8, T.kind, nm); });
    });
    // 전투 중 조작 (시안에서는 저절로 누른다)
    b.fx.forEach(function (x) { x.t += dt; }); b.fx = b.fx.filter(function (x) { return x.t < 0.9; });
    b.shots.forEach(function (x) { x.t += dt; }); b.shots = b.shots.filter(function (x) { return x.t < 0.22; });
    if (b.town.hp <= 0) { b.town.hp = 0; b.done = true; b.win = false; ev(b, 'end'); }
  }
  function top2(o) { var ks = Object.keys(o).sort(function (p, q) { return o[q] - o[p]; }).slice(0, 2); return ks; }
  function DP(b, d) { return B(10 + ((d.k % 2) ? 1.9 : -1.9), LINE[d.L] - (d.k - (d.nL - 1) / 2) * 1.15); }
  function topOf(o) { var best = null; for (var k in o) { if (k.indexOf('#heal') > 0) continue; if (!best || o[k] > o[best]) best = k; } return best; }
  function clsOf(n) { var r = ROSTER.filter(function (x) { return x[0] === n; })[0]; return r ? CLS[r[1]].ko : n === '성벽 일제 사격' ? '마스터의 조작' : '방어 건물'; }

  // ---------- 그리기 ----------
  function sd(name, t, fps, x, y, k, flip, once, alpha) {
    var im = img('expedition_sd/' + name + '.webp'); if (!ok(im)) return false;
    var f = Math.floor(Math.max(0, t) * fps); f = once ? Math.min(15, f) : f % 16;
    g.save(); g.globalAlpha = alpha == null ? 1 : alpha; g.translate(x, y); if (flip) g.scale(-1, 1);
    g.drawImage(im, (f % 8) * 256, (f >> 3) * 220, 256, 220, -128 * k, -197 * k, 256 * k, 220 * k); g.restore(); return true;
  }
  function pic(p, x, y, w, filter, alpha) { var im = img(p); if (!ok(im)) return; var h = w * im.naturalHeight / im.naturalWidth; g.save(); if (filter) g.filter = filter; if (alpha != null) g.globalAlpha = alpha; g.drawImage(im, x - w / 2, y - h, w, h); g.restore(); }
  function label(txt, x, y, o) { o = o || {}; g.save(); g.font = (o.b === false ? '' : '700 ') + (o.s || 17) + 'px "Malgun Gothic",sans-serif'; var w = g.measureText(txt).width + 16, h = (o.s || 17) + 10; g.fillStyle = o.bg || 'rgba(34,22,13,.82)'; rr(x - w / 2, y - h / 2, w, h, 6); g.fill(); g.fillStyle = o.fg || '#fbf1dc'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, x, y + 1); g.restore(); }
  function rr(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function hpbar(x, y, w, r, col) { g.fillStyle = 'rgba(34,22,13,.75)'; rr(x - w / 2, y, w, 6, 3); g.fill(); g.fillStyle = col || (r < 0.35 ? '#d0453a' : '#6bbf55'); rr(x - w / 2, y, Math.max(0, w * r), 6, 3); g.fill(); }
  var MAPC = null;
  function board() { if (!MAPC) MAPC = makeMap(); g.drawImage(MAPC, 0, 0); }
  function makeMap() {
    var c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d'), i, k, r = mulberry(5), SM = [];
    for (i = -300; i <= 4960; i += 50) SM.push(AT(i));
    var gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#9cc277'); gr.addColorStop(1, '#7ea65c'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    for (i = 0; i < 260; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(40,70,20,.06)'; x.beginPath(); x.ellipse(r() * W, r() * H, 20 + r() * 60, 8 + r() * 20, 0, 0, 7); x.fill(); }
    x.lineCap = 'round'; x.lineJoin = 'round';
    function creek() { x.beginPath(); x.moveTo(1290, 300); x.bezierCurveTo(1330, 470, 1260, 650, 1120, 760); x.bezierCurveTo(1040, 830, 1000, 980, 960, 1130); }
    creek(); x.strokeStyle = '#5f9cc4'; x.lineWidth = 54; x.stroke(); creek(); x.strokeStyle = '#86bfe0'; x.lineWidth = 36; x.stroke();
    x.fillStyle = '#5f9cc4'; x.beginPath(); x.ellipse(1290, 300, 74, 42, 0, 0, 7); x.fill(); x.fillStyle = '#86bfe0'; x.beginPath(); x.ellipse(1290, 300, 58, 30, 0, 0, 7); x.fill();
    function road() { x.beginPath(); PTS.forEach(function (p, n) { if (n) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); }
    road(); x.strokeStyle = '#a57c48'; x.lineWidth = 168; x.stroke(); road(); x.strokeStyle = '#dcc191'; x.lineWidth = 150; x.stroke();
    x.setLineDash([6, 12]); x.strokeStyle = 'rgba(107,74,138,.55)'; x.lineWidth = 4; var e = B(3, 27), e2 = B(8.4, 22.6); x.beginPath(); x.moveTo(SKY0[0], SKY0[1]); x.lineTo(e[0], e[1]); x.lineTo(e2[0], e2[1] - 30); x.stroke(); x.setLineDash([]);
    // 마을
    [[1790, 760, 1], [1850, 880, 1.15], [1780, 1010, 0.95], [1870, 1000, 0.8], [1880, 760, 0.8]].forEach(function (h) { var w = 78 * h[2], hh = 52 * h[2]; x.fillStyle = '#efe3c8'; x.strokeStyle = '#5a3a22'; x.lineWidth = 3; x.fillRect(h[0] - w / 2, h[1] - hh, w, hh); x.strokeRect(h[0] - w / 2, h[1] - hh, w, hh); x.fillStyle = '#a8401c'; x.beginPath(); x.moveTo(h[0] - w / 2 - 8, h[1] - hh); x.lineTo(h[0], h[1] - hh - 40 * h[2]); x.lineTo(h[0] + w / 2 + 8, h[1] - hh); x.closePath(); x.fill(); x.stroke(); });
    // 나무
    var trees = [];
    for (i = 0; i < 420 && trees.length < 150; i++) { var tx = r() * W, ty = 100 + r() * (H - 120), far = true; for (k = 0; k < SM.length; k++) if (Math.hypot(SM[k][0] - tx, SM[k][1] - ty) < 140) { far = false; break; } for (k = 0; k < SLOTS.length && far; k++) if (Math.hypot(SLOTS[k][0] - tx, SLOTS[k][1] - ty) < 95) far = false; if (tx > 1690 && ty > 640) far = false; if (Math.hypot(1290 - tx, 300 - ty) < 110) far = false; if (far) trees.push([tx, ty, 0.8 + r() * 0.5]); }
    trees.sort(function (p, q) { return p[1] - q[1]; }).forEach(function (t) { var z = 30 * t[2]; x.fillStyle = 'rgba(30,50,20,.25)'; x.beginPath(); x.ellipse(t[0], t[1] + z * 0.9, z, z * 0.35, 0, 0, 7); x.fill(); x.fillStyle = '#4f7f3a'; x.beginPath(); x.arc(t[0], t[1], z, 0, 7); x.fill(); x.fillStyle = '#6a9a4a'; x.beginPath(); x.arc(t[0] - z * 0.25, t[1] - z * 0.3, z * 0.6, 0, 7); x.fill(); });
    function tag(tt, px, py, col) { x.font = '700 24px "Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = 'rgba(244,236,216,.9)'; x.strokeText(tt, px, py); x.fillStyle = col || '#3b2a1e'; x.fillText(tt, px, py); }
    tag('숲', 70, 120); tag('마을', 1822, 700); tag('하늘길', 250, 470, '#4a2e6a');
    x.font = '15px "Malgun Gothic",sans-serif'; x.textAlign = 'left'; x.fillStyle = 'rgba(40,30,20,.6)'; x.fillText('굽이길 구조도 — 배경 그림은 새로 그려야 한다', 16, H - 14);
    return c;
  }
  function drawTower(T, t, alpha, flash) {
    var p = T.type === 'trap' ? B(T.gx, T.gy) : [T.sx, T.sy];
    if (T.type === 'tower') pic('defense/ft_tower.png', p[0], p[1], 76, null, alpha);
    else if (T.type === 'magic') { pic('defense/ft_tower.png', p[0], p[1], 76, 'hue-rotate(205deg) saturate(1.6) brightness(1.05)', alpha); g.save(); g.globalAlpha = (alpha == null ? 1 : alpha) * (0.75 + 0.25 * Math.sin(t * 4)); var gr = g.createRadialGradient(p[0], p[1] - 196, 2, p[0], p[1] - 196, 26); gr.addColorStop(0, '#f3e0ff'); gr.addColorStop(0.5, '#a070e8'); gr.addColorStop(1, 'rgba(120,70,220,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1] - 196, 26, 0, 7); g.fill(); g.restore(); }
    else if (T.type === 'trap') { g.save(); g.globalAlpha = alpha == null ? 1 : alpha; for (var i = -3; i <= 3; i++) for (var j = 0; j < 2; j++) { var q = B(T.gx + i * 0.8, T.gy + j * 0.7 - 0.3); g.fillStyle = '#5a4634'; g.beginPath(); g.moveTo(q[0] - 6, q[1] + 4); g.lineTo(q[0], q[1] - 16); g.lineTo(q[0] + 6, q[1] + 4); g.closePath(); g.fill(); g.strokeStyle = '#e9dcc0'; g.lineWidth = 1.5; g.stroke(); } g.restore(); }
  }
  function drawBattle(b, t, opt) {
    opt = opt || {}; board(); var list = [], i;
    // 방어선의 이름
    for (i = 0; i < 3; i++) { var e1 = B(7, LINE[i]), e2 = B(13, LINE[i]); g.save(); g.strokeStyle = b && b.broken[i] ? 'rgba(154,59,38,.7)' : 'rgba(47,127,118,.5)'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(e1[0], e1[1]); g.lineTo(e2[0], e2[1]); g.stroke(); g.restore(); var lp = B(10, LINE[i]); lp = [lp[0], lp[1] + 118]; label(LNAME[i] + (b && b.broken[i] ? ' — 뚫림' : ''), lp[0], lp[1], { s: 16, bg: b && b.broken[i] ? 'rgba(154,59,38,.9)' : 'rgba(255,250,240,.9)', fg: b && b.broken[i] ? '#fff' : '#3b2a1e' }); }
    // 건물
    var wl = B(10, 17), br = B(10, 49.5);
    list.push({ y: wl[1], f: function () { pic('defense/ft_wall.png', wl[0], wl[1], 134); } });
    list.push({ y: br[1], f: function () { pic(b && b.bar.hp <= 0 ? 'defense/bar_broken.png' : 'defense/ft_bar.png', br[0], br[1], 96); if (b && b.bar.hp > 0 && b.bar.hp < b.bar.max) hpbar(br[0], br[1] - 108, 70, b.bar.hp / b.bar.max, '#d9a03a'); } });
    (opt.towers || TOWERS).forEach(function (T) { var p = T.type === 'trap' ? B(T.gx, T.gy) : [T.sx, T.sy]; list.push({ y: T.type === 'trap' ? p[1] - 30 : p[1], f: function () { drawTower(T, t, opt.alpha && opt.alpha[T.id]); } }); });
    if (opt.slots) SLOTS.forEach(function (s, n) { var p = s; list.push({ y: p[1] - 400, f: function () { g.save(); g.setLineDash([7, 5]); g.lineWidth = 3; g.strokeStyle = '#fff3d6'; g.fillStyle = 'rgba(255,231,163,.25)'; g.beginPath(); g.ellipse(p[0], p[1], 40, 22, 0, 0, 7); g.fill(); g.stroke(); g.restore(); g.fillStyle = '#fff'; g.font = '700 20px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.strokeText(n + 1, p[0], p[1]); g.fillText(n + 1, p[0], p[1]); } }); });
    if (b) {
      b.defs.forEach(function (d) {
        if (d.out) return;
        var p = DP(b, d), dfl = HX(LINE[d.L]) >= -0.2;
        list.push({ y: p[1], f: function () {
          var base = d.c + '_' + d.s;
          if (d.down) { if (!sd(base + '_fall', d.downT, 16, p[0], p[1], 0.95, dfl, true)) sd(base + '_search', 0, 1, p[0], p[1], 0.95, dfl, false, 0.35); }
          else if (d.atkT > 0) sd(base + '_' + d.C.atk[d.s], 0.66 - d.atkT, 24, p[0], p[1], 0.95, dfl, true);
          else sd(base + '_search', t + d.k * 0.3, 12, p[0], p[1], 0.95, dfl);
          if (d.hitT > 0) { g.save(); g.globalAlpha = 0.35; g.fillStyle = '#ff5a4a'; g.beginPath(); g.ellipse(p[0], p[1] - 60, 30, 58, 0, 0, 7); g.fill(); g.restore(); }
          if (!d.down) hpbar(p[0], p[1] - 140, 56, d.hp / d.max);
          g.font = '700 17px "Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 3; g.strokeStyle = 'rgba(34,22,13,.85)'; g.strokeText(d.n, p[0], p[1] - 146); g.fillStyle = d.down ? '#c9b9a0' : '#fff'; g.fillText(d.n, p[0], p[1] - 146);
        } });
      });
      b.foes.forEach(function (f) {
        var p = FP(f), k = f.T.k, nm = 'mon_' + f.T.sd, fl = (f.T.fly && f.state === 'fly') ? true : HX(f.gy) >= -0.2;
        list.push({ y: p[1] + (f.T.fly ? 200 : 0), f: function () {
          if (f.alt) { g.save(); g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse(p[0], p[1], 22, 9, 0, 0, 7); g.fill(); g.restore(); }
          var y = p[1] - (f.alt || 0) + (f.T.fly ? Math.sin(t * 6 + f.id) * 5 : 0);
          if (f.state === 'dead') sd(nm + '_fall', f.deadT, 16, p[0], y, k, fl, true, Math.max(0, 1 - f.deadT / 0.9));
          else if (f.at > 0) sd(nm + '_attack', 0.5 - f.at, 16, p[0], y, k, fl);
          else sd(nm + '_idle', t + f.id * 0.17, 10, p[0], y, k, fl);
          if (f.state !== 'dead' && (f.hp < f.max || f.T.boss)) hpbar(p[0], y - 150 * k - 8, f.T.boss ? 130 : 46, f.hp / f.max, f.T.boss ? '#e0803a' : '#d0453a');
          if (f.T.boss && f.state !== 'dead') { g.font = '700 15px "Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(34,22,13,.85)'; g.strokeText('우두머리 늑대', p[0], y - 150 * k - 14); g.fillStyle = '#ffd98a'; g.fillText('우두머리 늑대', p[0], y - 150 * k - 14); }
        } });
      });
    }
    list.sort(function (a, c) { return a.y - c.y; }).forEach(function (o) { o.f(); });
    if (b) {
      b.shots.forEach(function (s) {
        var a = s.a.T ? [s.a.T.sx, s.a.T.sy] : DP(b, s.a); var ay = a[1] - (s.a.T ? 180 : 85); var q = FP(s.f), qy = q[1] - (s.f.alt || 0) - 40, r = Math.min(1, s.t / 0.2), x = a[0] + (q[0] - a[0]) * r, y = ay + (qy - ay) * r;
        g.save(); if (s.kind === 'arrow') { g.strokeStyle = '#fff6d8'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - (q[0] - a[0]) * 0.07, y - (qy - ay) * 0.07); g.stroke(); } else { g.fillStyle = s.kind === 'holy' ? 'rgba(255,236,150,.95)' : 'rgba(190,140,255,.95)'; g.shadowColor = s.kind === 'holy' ? '#ffe066' : '#a070e8'; g.shadowBlur = 16; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } g.restore();
      });
      b.fx.forEach(function (x) {
        var p, txt, col = '#fff', size = 22;
        if (x.k === 'heal') { p = DP(b, x.d); p[1] -= 160; txt = (x.pot ? '물약 +' : '+') + x.v; col = '#bff0a0'; }
        else { p = [x.sp[0], x.sp[1] - x.alt]; txt = '' + x.v; if (x.tag === 'half') { txt = x.v + ' 절반'; col = '#b9b2a6'; size = 17; } else if (x.tag === 'weak') { col = '#ffe066'; size = 25; } else if (x.tag === 'crit') { txt = x.v + '!'; col = '#ff8a5a'; size = 28; } else if (x.tag === 'amb') { txt = x.v + ' 매복'; col = '#9be7ff'; size = 24; } }
        g.save(); g.globalAlpha = Math.max(0, 1 - x.t / 0.9); g.font = '800 ' + size + 'px "Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(40,16,10,.9)'; g.strokeText(txt, p[0], p[1] - x.t * 46); g.fillStyle = col; g.fillText(txt, p[0], p[1] - x.t * 46); g.restore();
      });
      if (b.cheer > 0) { g.save(); g.globalAlpha = 0.10 + 0.05 * Math.sin(t * 8); g.fillStyle = '#ffd75e'; g.fillRect(0, 0, W, H); g.restore(); }
    }
  }

  // ---------- 장면 ----------
  var SC = [
    { key: '예고', el: 's0', dur: 7, cap: [[0, '<b>① 예고 — 8주 전.</b> 리나가 침공을 알린다. 무엇이 오는지는 아직 모른다. 다음 목표와 리퀘스트 버튼에 표시가 붙는다.']] },
    { key: '정찰', el: 's1', dur: 15, cap: [[0, '<b>② 정찰 — 4주 전부터.</b> 책의 「침공」 쪽에서 모험가를 정찰 보낸다(나가 있는 사람은 예약).'], [2, '<b>정찰 1단계</b> — 무엇이 오는지와 <b>몬스터의 특성</b>을 알게 된다. 한 침공에 여러 몬스터가 섞여 온다.'], [6, '<b>정찰 2단계</b> — 몇 마리가 오는지.'], [10, '<b>정찰 3단계</b> — 우두머리. 화면은 특성만 짧게 말하고, 누구를 세울지는 유저가 정한다.']] },
    { key: '건설', el: null, dur: 13, cap: [[0, '<b>③ 건설.</b> 새 맵은 <b>굽이길</b>이다. 긴 외길이 두 번 꺾이며 마을로 온다. 건설 슬롯 7곳 가운데 골라 방어 건물을 짓는다.'], [1.5, '<b>망루</b>를 굽이 사이에 — 위아래 <b>두 길에 모두 닿는다.</b> 굽이길에서는 어디에 짓느냐가 중요하다.'], [4, '박쥐는 비행 → 하늘길이 닿는 <b>3차 앞</b>에 망루를 하나 더.'], [6.5, '망령은 무기 반감 → <b>마법탑</b>을 굽이 안쪽에. 굽이를 도는 동안 계속 맞는다.'], [9, '늑대는 빠르고 많다 → 첫 길 위에 <b>가시 함정</b>. 금고가 허락하는 만큼만 짓는다.']] },
    { key: '배치', el: 's3', dur: 12, cap: [[0, '<b>④ 배치 — 1주 전.</b> 「모험가 세우기」에서 방어선 셋에 <b>내가 키운 모험가</b>를 세운다. 추천은 없다.'], [1.5, '붙잡아 줄 <b>전사</b>를 1차 · 2차에. 비행인 박쥐를 위해 <b>궁수 둘을 3차</b>에.'], [6, '망령을 맡을 <b>마법사 · 성직자</b>를 2차에, 우두머리를 노릴 <b>도적</b>을 1차에. 여덟 명을 모두 세운다.']] },
    { key: '방어전', el: null, dur: null, cap: [] },
    { key: '결과', el: null, dur: 10, cap: [] }
  ];
  var si = 0, st = 0, paused = false, speed = 1, T0 = 0, bt = null, lastCap = '', bannerT = 0, placed = -1;
  function cap(h) { if (h !== lastCap) { lastCap = h; $('cap').innerHTML = h; } }
  function banner(h, dur) { $('banner').innerHTML = h; $('banner').classList.remove('hide'); bannerT = dur || 2.6; }
  function show(id, on) { $(id).classList.toggle('hide', !on); }
  function enter(i) {
    si = i; st = 0; lastCap = ''; placed = -1;
    SC.forEach(function (s, k) { if (s.el) { var e = $(s.el); e.classList.toggle('on', k === i); if (k === i) { e.querySelectorAll('.rv').forEach(function (x) { x.classList.remove('show'); }); e.querySelectorAll('.hd0').forEach(function (x) { x.classList.remove('gone'); }); } } });
    show('build', i === 2); show('hud', i === 4); show('cmd', i === 4); show('banner', false); show('result', i === 5); bannerT = 0;
    if (i === 4) { bt = newBattle(); banner('방어전<small>모험가들은 스스로 싸운다. 마스터는 무리를 막을 때마다 지원을 고른다</small>', 2.4); cap('<b>⑤ 방어전.</b> 세 방어선이 <b>동시에</b> 싸운다. 싸움은 배치와 건물이 한다. 마스터가 하는 일은 무리를 막을 때마다 <b>지원</b>을 고르는 것 하나다.'); }
    if (i === 5) { if (!bt || !bt.done) { bt = newBattle(); var n = 0; while (!bt.done && n++ < 60000) step(bt, 0.05); bt.ev = []; } result(); }
    if (i === 3) { fillPlace(-1); }
    chips();
  }
  function chips() { $('chips').innerHTML = SC.map(function (s, k) { return '<button data-go="' + k + '" class="' + (k === si ? 'on' : '') + '">' + (k + 1) + ' ' + s.key + '</button>'; }).join(' '); }
  function fillPlace(n) {
    var done = PLACE_ORDER.slice(0, n + 1), h = '', ln = [[], [], []];
    ROSTER.forEach(function (r, i) { var on = done.indexOf(i) >= 0; if (on) ln[r[3]].push(r); h += '<div class="pick' + (PLACE_ORDER[n] === i ? ' on' : '') + '"><i class="fc ' + FACE[r[1]] + '"></i><span><b>' + r[0] + '</b> <span class="sub1">' + CLS[r[1]].ko + '</span></span><span>' + (on ? '<span class="tg b">' + (r[3] + 1) + '차</span>' : r[4] && n >= 5 ? '<span class="tg">예비대</span>' : '') + '</span></div>'; });
    $('plist').innerHTML = h; $('plc').textContent = '세운 ' + done.length + '명 · 모두 8명';
    for (var L = 0; L < 3; L++) { var s = ''; for (var k = 0; k < 4; k++) s += ln[L][k] ? '<div><b>' + ln[L][k][0] + '</b>' + CLS[ln[L][k][1]].ko + '</div>' : '<div class="e">빈 칸</div>'; $('ln' + L).innerHTML = s; }
  }
  function result() {
    var b = bt, names = ['첫째 무리 · 늑대', '둘째 무리 · 박쥐', '셋째 무리 · 망령', '우두머리 늑대'], rows = '';
    for (var i = 0; i < 4; i++) { var n = top2(b.dmgBy[i]); rows += '<tr><td>' + names[i] + '</td><td>' + (n.length ? n.map(function (x) { return '<b>' + x + '</b> <span style="color:#8a735a;font-weight:400">' + clsOf(x) + '</span>'; }).join(' · ') : '—') + '</td></tr>'; }
    var tk = topOf(b.taken), hl = topOf(b.healed); rows += '<tr><td>가장 많이 맞아 준 모험가</td><td><b>' + (tk || '—') + '</b>' + (tk ? ' <span style="color:#8a735a;font-weight:400">' + clsOf(tk) + '</span>' : '') + '</td></tr><tr><td>가장 많이 회복시킨 모험가</td><td><b>' + (hl || '—') + '</b>' + (hl ? ' <span style="color:#8a735a;font-weight:400">' + clsOf(hl) + '</span>' : '') + '</td></tr>';
    var downs = b.defs.filter(function (d) { return d.down; }).map(function (d) { return d.n; });
    var grade = !b.win ? '패배' : b.town.hp >= b.town.max ? '완승' : '신승';
    $('result').innerHTML = '<h4>' + grade + '</h4><div style="text-align:center;color:#6b5540;font-size:1cqw">무리마다 피해를 가장 많이 준 둘</div><div style="text-align:center">마을 내구 <b>' + Math.round(b.town.hp) + ' / ' + b.town.max + '</b> · 방책 <b>' + Math.round(b.bar.hp) + ' / ' + b.bar.max + '</b> · 쓰러진 모험가 <b>' + (downs.length ? downs.join(' · ') : '없음') + '</b></div><table>' + rows + '</table><div style="text-align:center;color:#6b5540">고른 지원: <b>' + b.picks.join(' · ') + '</b></div>';
    cap('<b>⑥ 결과.</b> 마을이 다치지 않으면 완승, 다치면 신승. 무리마다 누가 가장 활약했는지를 보여 준다. 이 표는 위 방어전을 실제로 계산한 값이다.');
  }
  function hud(b) {
    $('twv').textContent = Math.round(b.town.hp) + ' / ' + b.town.max; $('twb').style.width = (100 * b.town.hp / b.town.max) + '%';
    $('brv').textContent = Math.round(b.bar.hp) + ' / ' + b.bar.max; $('brb').style.width = (100 * b.bar.hp / b.bar.max) + '%';
    var Wv = WAVES[Math.max(0, b.wi)]; $('wvt').textContent = Wv.name + ' ' + (Math.max(0, b.wi) + 1) + ' / 4'; $('wvs').textContent = Wv.sub; $('pks').textContent = b.picks.length ? b.picks.join(' · ') : '아직 없음';
    
    var cd = b.card, on = !!cd && b.phase === 'rest'; if (on && $('cards').dataset.wi !== '' + cd.wi) { $('cards').dataset.wi = cd.wi; $('cards').innerHTML = '<h6>지원 — 셋 가운데 하나를 고른다 <small>무작위로 나온다</small></h6><div>' + cd.opts.map(function (o, i) { return '<div class="' + (i === cd.pick ? 'on' : '') + '"><b>' + o[0] + '</b>' + o[1] + (i === cd.pick ? '<em>고름</em>' : '') + '</div>'; }).join('') + '</div>'; } $('cards').classList.toggle('hide', !on || b.timer > 3.9);
  }
  var seen = {};
  function events(b) {
    while (b.ev.length) {
      var e = b.ev.shift();
      if (e.k === 'wave') {
        var Wv = WAVES[e.wi]; banner(Wv.name + '<small>' + Wv.sub + '</small>', 2.6);
        cap(['<b>첫째 무리 — 늑대.</b> 빠르고 수가 많다. 1차가 붙잡지 못한 늑대는 2차로 넘어간다. 굽이 사이의 망루가 위아래 두 길을 함께 쏜다.',
          '<b>둘째 무리 — 박쥐.</b> 굽이를 따라가지 않고 <b>하늘길로 가로질러</b> 3차로 바로 온다. 전사 · 도적은 닿지 않는다. <b>궁수</b>와 3차 앞 <b>망루</b>가 맡는다. 앞에서 고른 「화살촉 보급」이 여기서 듣는다.',
          '<b>셋째 무리 — 망령.</b> 칼과 화살은 "절반"만 통한다(회색 숫자). <b>마법사 · 성직자</b>와 <b>마법탑</b>이 맡는다. 「성수 살포」로 마법 피해가 올라 있다.',
          '<b>우두머리 늑대.</b> 한 방어선에 오래 묶이지 않고 밀고 지나간다. 가죽이 단단해 칼이 덜 통한다 — <b>도적의 급소 공격</b>과 <b>마법</b>이 깎는다.'][e.wi]);
      }
      else if (e.k === 'rest') { cap('<b>지원 선택.</b> 무리를 막아 낼 때마다 지원 셋이 <b>무작위로</b> 나오고 하나를 고른다. 다음에 무엇이 오는지 정찰로 알고 있으므로 그에 맞춰 고른다. 판마다 나오는 지원이 달라 전개가 달라진다.'); }

      else if (e.k === 'cheer') { banner('독려', 1.8); cap('<b>독려</b> — 앞에서 고른 지원이다. 이 무리 동안 모든 모험가의 공격 속도가 오른다. <b>우두머리 늑대</b>는 한 방어선에 오래 묶이지 않고 밀고 지나가므로 세 방어선이 모두 깎아야 한다.'); }

      else if (e.k === 'rush' && !seen['rush' + e.L]) { seen['rush' + e.L] = 1; banner('우두머리가 ' + LNAME[e.L] + '을 밀고 지나간다', 2.2); cap('<b>우두머리의 돌파.</b> 우두머리는 한 방어선에 오래 묶이지 않고 밀고 지나간다. 세 방어선과 방어 건물이 <b>모두</b> 우두머리를 깎아야 한다.'); }
      else if (e.k === 'broken') { banner(LNAME[e.L] + ' 뚫림<small>남은 적은 다음 방어선으로 간다</small>', 2.6); }
      else if (e.k === 'end') { banner(b.win ? '막아 냈다' : '마을이 무너졌다', 2.4); }
    }
  }
  function tick(real) {
    var s = SC[si];
    {
      if (si === 4) { for (var n = 0; n < speed; n++) step(bt, real); st += real * speed; events(bt); if (bt.done && !bt.endT) bt.endT = st; if (bt.endT && st - bt.endT > 2.6) enter(5); }
      else { st += real * speed; if (s.dur && st >= s.dur) { if (si < SC.length - 1) enter(si + 1); else { paused = true; $('bPl').textContent = '다시 보기'; } } }
      if (bannerT > 0) { bannerT -= real * speed; if (bannerT <= 0) show('banner', false); }
    }
  }
  function render(t) {
    var s = SC[si];
    if (s.el) { var e = $(s.el); e.querySelectorAll('[data-at]').forEach(function (x) { if (+x.dataset.at <= st) x.classList.add('show'); }); e.querySelectorAll('[data-until]').forEach(function (x) { if (+x.dataset.until <= st) x.classList.add('gone'); }); }
    if (s.cap.length) { var c = s.cap[0][1]; s.cap.forEach(function (x) { if (x[0] <= st) c = x[1]; }); cap(c); }
    if (si === 1) { var lv = st < 2 ? 0 : st < 6 ? 1 : st < 10 ? 2 : 3; $('pips').textContent = '●●●'.slice(0, lv) + '○○○'.slice(lv) + ' ' + lv + ' / 3'; $('sc1').textContent = lv < 3 ? '나가 있음' : '✓ 다 알아냄'; $('sc2').textContent = ['벤이 가는 중 · 가망 88%', '1 / 3 · 무엇이 오는지 알아냈습니다', '2 / 3 · 몇 마리가 어디로 오는지 알아냈습니다', '3 / 3 · 우두머리를 보고 왔습니다'][lv]; }
    if (si === 2) {
      var built = TOWERS.filter(function (x) { return x.at <= st; }), al = {}, gold = 640; TOWERS.forEach(function (x) { if (x.at <= st) { al[x.id] = Math.min(1, (st - x.at) / 0.5); gold -= x.cost; } });
      drawBattle(null, t, { towers: built, alpha: al, slots: true });
      $('blist').innerHTML = '<div class="it lk"><b>돌 방책</b> · <b>마을 방벽</b> — 이미 있음</div>' + TOWERS.map(function (x) { var on = x.at <= st; return '<div class="it' + (on ? ' on' : '') + '"><b>' + x.name + '</b> ' + x.where + '<span style="float:right">' + (on ? '✓ 지음' : x.cost + 'G') + '</span></div>'; }).join(''); $('gold').textContent = gold + 'G';
    }
    if (si === 3) { var k = Math.min(7, Math.floor((st - 1.5) / 1.1)); if (st < 1.5) k = -1; if (k !== placed) { placed = k; fillPlace(k); } }
    if (si === 4) { drawBattle(bt, t); hud(bt); }
    if (si === 5) drawBattle(bt, t);
    if (si === 0 || si === 1 || si === 3) board();
  }
  function frame(now) { var real = Math.min(0.05, (now - T0) / 1000 || 0); T0 = now; requestAnimationFrame(frame); if (!paused) tick(real); render(now / 1000); }
  $('bRe').onclick = function () { paused = false; $('bPl').textContent = '일시정지'; seen = {}; enter(0); };
  $('bPl').onclick = function () { if ($('bPl').textContent === '다시 보기') { $('bRe').onclick(); return; } paused = !paused; $('bPl').textContent = paused ? '재생' : '일시정지'; };
  $('bSp').onclick = function () { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('bSp').textContent = '속도 ×' + speed; };
  $('chips').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; paused = false; $('bPl').textContent = '일시정지'; seen = {}; enter(+b.dataset.go); };
  // 미리 읽기
  ['wolf', 'bat', 'wraith', 'wolf_alpha'].forEach(function (n) { ['idle', 'attack', 'fall'].forEach(function (a) { img('expedition_sd/mon_' + n + '_' + a + '.webp'); }); });
  ROSTER.forEach(function (r) { img('expedition_sd/' + r[1] + '_' + r[2] + '_search.webp'); img('expedition_sd/' + r[1] + '_' + r[2] + '_' + CLS[r[1]].atk[r[2]] + '.webp'); });
  ['defense/battlefield_1214.jpg', 'defense/ft_tower.png', 'defense/ft_bar.png', 'defense/ft_wall.png', 'defense/bar_broken.png'].forEach(img);
  window.DEMO = { fast: function (seed) { var b = newBattle(); if (seed != null) b.rnd = mulberry(seed); var n = 0, log = []; while (!b.done && n++ < 80000) { step(b, 0.05); b.ev.forEach(function (e) { if (e.k !== 'town' && e.k !== 'leak') log.push(e.k + '@' + e.t.toFixed(1) + (e.L != null ? ':L' + e.L : '') + (e.n ? ':' + e.n : '')); }); b.ev = []; } return { win: b.win, t: +b.t.toFixed(1), town: b.town.hp, bar: Math.round(b.bar.hp), picks: b.picks.join('/'), defs: b.defs.map(function (d) { return d.n + ':' + Math.round(d.hp) + (d.down ? 'x' : ''); }).join(' '), top: b.dmgBy.map(function (o) { return top2(o).join('+'); }), taken: topOf(b.taken), healed: topOf(b.healed), log: log.join(' ') }; }, go: function (i) { enter(i); }, run: function (sec) { var log = []; for (var i = 0; i < sec * 20 && !paused; i++) { var b4 = si; tick(0.05); if (si !== b4) log.push(SC[si].key + "@" + (i / 20).toFixed(0)); } render(performance.now() / 1000); return { si: si, st: +st.toFixed(1), paused: paused, btn: $("bPl").textContent, log: log.join(" ") }; }, snap: function (i, sec) { paused = true; enter(i); if (i === 4) { while (bt.t < sec && !bt.done) step(bt, 0.05); events(bt); } st = sec; render(sec); return { si: si, st: st, bt: bt ? +bt.t.toFixed(1) : null }; }, st: function () { return { si: si, st: st }; } };
  enter(0); requestAnimationFrame(frame);
})();
