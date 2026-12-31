/* 모험가 이동 (M2-5) + 규칙 연결 (M2-7)
   - 매주 규칙(stepWeek)을 돌리기 전·후 상태를 비교해 '무슨 일이 있었는지'를 알아내고, 화면 속 행동 대본으로 바꾼다.
       귀환 → 입구로 들어와 소재 매입 창구(성공) 또는 접수 창구(실패)에서 보고
       출발 → (식사한 경우 식당 창구) → 접수 창구에서 리나가 의뢰서를 떼어 건넴 → 입구로 나감
       방문 → 들어와 빈자리에 앉거나 서성임 / 첫 방문은 접수 창구에서 인사
       떠남 → 자리에서 일어나 나감
   - 규칙 파일(game_core.js)은 건드리지 않는다. 화면은 규칙의 결과를 '보여 주기만' 한다.
   - 걷기 그림이 아직 없어 정지 SD를 통통 튀게 움직인다(위로 갈 때 뒷모습, 아래로 갈 때 앞모습). */
(function (root) {
  'use strict';
  const A = root.Assets, CLS = root.ASSET_MANIFEST.CLS, Lina = root.Lina, Speech = root.Speech, I = root.Iso, P = I.P;
  const pt = p => ({ x: p[0], y: p[1] });
  // 아이소메트릭 로비 (2026.11): 위치는 모두 바닥 칸 좌표(iso.js)에서 환산. 걷기는 대각선으로 바로 가고, 그림은 한 방향뿐이라 가는 쪽이 왼쪽이면 좌우반전.
  const EXIT = pt(I.DOOR_OUT), INSIDE = pt(P(12.4, 9.8));
  const LOITER = [P(3, 5.5), P(5.5, 7), P(8.5, 5.5), P(11, 5.2), P(12.5, 7.5), P(7.5, 6.8)].map(pt);
  const CLASS_KEY = { 광전사: 'berserker', 사냥꾼: 'hunter', 괴도: 'phantom', 마도사: 'sorcerer', 신관: 'priest', 레인저: 'ranger', 마검사: 'spellblade', 기사: 'knight', 쌍검사: 'dualblade',
    마궁사: 'arcanearcher', 수도사: 'monk', 추적자: 'tracker', 점성술사: 'astrologer', 연금술사: 'alchemist', 광대: 'jester' };
  const WALK_SPEED = 150;          // 화면 px/초 (걷기 시트 24프레임 = 30fps 로 재생하면 발이 미끄러지지 않는 속도)
  const WALK_FPS = 30, WALK_FRAMES = 24, IDLE_FRAMES = 36, IDLE_FPS = 12, STAND_H = 150;
  const EAT_N = 24, EAT_FPS = 12;   // 먹기 · 맥주 시트 (lobby_eat/)
  const faceLeft = (dx, prev) => Math.abs(dx) < 1 ? prev : dx < 0;
  const D = { actors: new Map(), seats: [], winUse: { meal: [], quest: [], sale: [] }, speed: 1, t: 0, it: 0, itAt: 0 };
  const sexOf = a => (a.id % 2 ? 'm' : 'f');
  const isoKey = a => I.charKey(CLS[a.core], sexOf(a));
  const sheet = (ac, v) => { const it = A.items[`iso_${ac.ik}_${v}`]; return it && it.ok ? it.img : null; };
  const standPos = (ac, seat) => { const s = I.seatStand(seat, ac.ik); return { x: s[0], y: s[1] }; };

  // ---------- 좌석 ----------
  D.layout = function (nTables) { // Lobby가 놓인 테이블 목록(또는 개수)을 알려 준다 (탁자 하나에 2석). 2026-11-12: 자유 배치라 목록
    const old = D.seats; D.seats = [];
    const same = (a, b) => a && b && a.cell[0] === b.cell[0] && a.cell[1] === b.cell[1] && a.side === b.side;
    const map = new Map();   // 예전 자리 → 그대로 남은 새 자리
    for (const se of I.seatsFor(nTables)) {
      const inf = I.seatInfo(se), prev = old.find(o => same(o, se));
      se.z = inf.ay + 1; se.ap = pt(P(Math.min(13.2, Math.max(.8, se.cell[0] + .5)), Math.min(13.2, se.cell[1] + 3.2)));   /* 2026-11-23 3차 15: 바닥 가장자리 테이블은 다가가는 점이 바닥(14×14) 밖이라 벽 · 돌 턱을 넘어 걸었음 → 바닥 안으로 */ se.by = prev ? prev.by : null; D.seats.push(se);
      if (prev) map.set(prev, se);
    }
    // 2026-11-12 배치 모드: 테이블을 옮기거나 치우면 그 자리에 앉아 있던(가던) 모험가는 일어나 다른 자리를 찾음
    for (const ac of D.actors.values()) {
      if (ac.rd) { if (ac.seat) ac.seat = map.get(ac.seat) || null; if (ac.sp && ac.sp.seat && !map.has(ac.sp.seat)) ac.sp = null; continue; }   // 5-78: 규칙이 자리를 다시 고름
      const used = [ac.seat, ...ac.tasks.map(k => k.seat), ac.sp && ac.sp.seat].filter(Boolean);
      if (!used.some(x => old.includes(x))) continue;
      if (used.every(x => !old.includes(x) || map.has(x))) {   // 자리가 그대로면 새 자리 객체로만 바꿔 끼움
        if (ac.seat) ac.seat = map.get(ac.seat) || ac.seat;
        if (ac.sp && ac.sp.seat) ac.sp.seat = map.get(ac.sp.seat) || ac.sp.seat;
        ac.tasks.forEach(k => { if (k.seat) k.seat = map.get(k.seat) || k.seat; });
        continue;
      }
      if (ac.seat && map.has(ac.seat)) map.get(ac.seat).by = null;
      const back = ac.seat && ac.pose === 'sit' ? ac.seat.ap : null;
      ac.seat = null; ac.sp = null; ac.pose = 'stand'; ac.zMin = null; ac.tasks = [];
      if (back) { ac.x = back.x; ac.y = back.y; }
      settle(ac);
    }
  };
  function freeSeat(ac) { const fr = D.seats.filter(s => !s.by); if (!fr.length) return null; const s = fr[(ac.id * 7) % fr.length]; s.by = ac.id; return s; }
  function release(ac) { if (ac.seat) { ac.seat.by = null; ac.seat = null; } if (ac.loiter != null) { LOITER[ac.loiter].by = null; ac.loiter = null; } }
  // 앉기 상태: sp = { seat, ax, ay, flip, mode: 'down'|'idle'|'up', t }
  function startSit(ac, seat, mode) {
    if (!sheet(ac, 'sit')) { ac.sp = null; return false; }
    const inf = I.seatInfo(seat);
    ac.sp = { seat, ax: inf.ax, ay: inf.ay, flip: inf.flip, mode, t: 0, z: inf.ay + 1 };
    return true;
  }
  D.standUp = standUp;
  D.cellChairs = () => false;
  D.chairDrawables = () => [];
  const sitN = ac => I.SITI[ac.ik].n;
  // 접수 줄: 리나(접수대) 앞 손님 자리에서 왼쪽 아래(왼쪽 벽 쪽)로 한 줄
  function claimWin(win, ac) { const u = D.winUse.quest; let i = u.indexOf(null); if (i < 0) { i = u.length; u.push(null); } u[i] = ac.id; const q = P(5.4 + Math.min(i, 8) * 0.8, 2.6); return { x: q[0], y: q[1], i }; }   // 2026-11-12: 줄은 접수대 앞 붉은 띠(놓기 불가 칸) 안에서 오른쪽 벽을 따라 옆으로
  function freeWin(win, ac) { const u = D.winUse.quest; const i = u.indexOf(ac.id); if (i >= 0) u[i] = null; while (u.length && u[u.length - 1] === null) u.pop(); }

  // ---------- 배우 ----------
  function actor(a, at) {
    let ac = D.actors.get(a.id);
    if (ac) ac.a = a;
    if (!ac) { ac = { a, id: a.id, key: `chr_${CLS[a.core]}_${sexOf(a)}`, ik: isoKey(a), face: false, wf: 0, x: at.x, y: at.y, dir: 'back', pose: 'stand', tasks: [], ph: Math.random() * 6, bubble: null, chatAt: D.t + 6 + Math.random() * 10, seat: null, loiter: null }; D.actors.set(a.id, ac); }
    return ac;
  }
  const T = (ac, k, o) => ac.tasks.push(Object.assign({ k }, o || {}));
  // 2026-11-12 상태 문구 (명찰 위 작은 글씨) · 파티 발밑 원 (의뢰 수락 ~ 귀환 보고까지, 6색을 돌려 씀)
  const LAB = (ac, text) => T(ac, 'do', { fn: () => { ac.lab = text; } });
  const PARTY_COL = ['#1D9E75', '#EF9F27', '#378ADD', '#7F77DD', '#D4537E', '#639922'];   // 청록·호박·파랑·보라·분홍·초록 (2026-11-12: 주황은 부상 줄과, 초록은 청록과 헷갈려 순서 조정)
  D.pcol = new Map();   // 의뢰 id → 색 번호
  function partyColor(qid) {
    if (D.pcol.has(qid)) return D.pcol.get(qid);
    const used = new Set(D.pcol.values()); let c = PARTY_COL.findIndex((_, i) => !used.has(i)); if (c < 0) c = qid % PARTY_COL.length;
    D.pcol.set(qid, c); return c;
  }
  D.partyColor = qid => PARTY_COL[partyColor(qid)];   // 모험가 팝업 목록 카드도 같은 색을 씀 (2026-11-12)
  const setParty = (ac, qid) => { ac.pq = qid; ac.pc = partyColor(qid); };
  const clearParty = (ac, qid) => { if (ac.pq !== qid) return; ac.pq = null; ac.pc = null; if (![...D.actors.values()].some(o => o.pq === qid)) D.pcol.delete(qid); };
  function standUp(ac) {
    if (ac.pose === 'sit' || ac.loiter != null) {
      const ap = ac.seat ? ac.seat.ap : null, sp = ac.sp; release(ac); ac.pose = 'stand'; ac.sp = null;
      if (sp) { // 일어서는 모션을 먼저 하고, 자리 앞 통로로 걸어 나온 뒤 다음 행동
        const u = { k: 'unsit', sp: Object.assign({}, sp, { mode: 'up', t: 0 }), pos: { x: ac.x, y: ac.y } };
        ac.tasks.unshift(...(ap ? [u, { k: 'walk', to: ap }] : [u]));
      } else if (ap) ac.tasks.unshift({ k: 'walk', to: ap });
    }
  }
  // 2026-11-23 쉬는 까닭 표시 (규칙 game_core departures 가 a.idle 에 적음 · 그 주에만)
  const REST_LAB = { mates: '동료 기다림', noq: '맞는 의뢰 없음', fee: '수수료 고민', sleep: '늦잠 · 눌러서 깨우기', rain: '비 와서 쉼', req: '리퀘스트 대기', rest: '휴식 중' };
  const restLab = a => (a && D.s && a.idleW >= D.s.week - 1 && REST_LAB[a.idle]) || '휴식 중';
  function settle(ac) { // 앉을 자리 → 서성일 자리 → 없으면 나감
    T(ac, 'do', { fn: () => {
      const s = freeSeat(ac);
      if (s) { ac.lab = restLab(ac.a); ac.tasks.unshift({ k: 'walk', to: s.ap }, ...(sheet(ac, 'sit') ? [{ k: 'walk', to: standPos(ac, s), zMin: s.z }] : []), { k: 'sit', seat: s }); return; }
      const li = LOITER.findIndex(l => !l.by);
      if (li >= 0) { ac.lab = '구경 중'; LOITER[li].by = ac.id; ac.loiter = li; ac.tasks.unshift({ k: 'walk', to: LOITER[li] }); return; }
      ac.lab = '떠나는 중'; ac.tasks.unshift({ k: 'walk', to: EXIT }, { k: 'remove' });
    } });
  }
  // P-8 · D-16: 나가는 일을 걸어 둔 사람(그 일이 아직 차례를 기다려도) — 박자마다 오는 onWeek가 같은 사람에게 leave를 거듭 걸지 않게(전에는 D.flush가 대본을 비워 가려졌음)
  const goingOut = ac => !!ac.out || ac.tasks.some(t => t.k === 'remove');
  function leave(ac, lab) { ac.out = true; T(ac, 'do', { fn: () => { ac.lab = lab || (ac.lab === '출발' ? '출발' : '떠나는 중'); standUp(ac); const w = doorGap(ac); /* 215절 라 */ ac.tasks.push(...(w > 0 ? [{ k: 'wait', t: w }] : []), { k: 'walk', to: INSIDE }, { k: 'walk', to: EXIT }, { k: 'remove' }); } }); }
  // 2026-12-07 5-61 (P-4 다시): 돌아온 사람은 미니뷰(expedition.js X.retBusy)가 그 원정을 「…중」으로 보이는 동안 문 밖에서 기다렸다가(ac.off: 그리지 않음 · 누를 수 없음 · 말 걸지 않음) 들어옴.
  //   대본의 맨 앞에 두므로 같은 박자에 이어 붙는 일(보고 · 다시 떠남 · 자리 찾기)은 그 뒤에 차례대로. 미니뷰가 없으면(봇 등) 기다리지 않음
  function atGate(ac, qid) { ac.off = true; T(ac, 'hold', { fn: () => !(root.Expedition && root.Expedition.retBusy && root.Expedition.retBusy(qid)), max: 1e9 }); T(ac, 'do', { fn: () => { ac.off = false; } }); }
  function enter(ac) { T(ac, 'walk', { to: INSIDE }); }
  function visitWindow(ac, win, job, line) { // 창구로 가서 리나에게 응대를 받음
    let spot;
    // 일어서기(일어서는 모션 → 자리 앞 통로)가 먼저, 창구로 가는 걸음은 그 뒤에 둔다. (예전에는 걸음이 앞에 놓여 창구까지 간 뒤 의자로 되돌아가 일어서는 순간이동이 생겼음)
    T(ac, 'do', { fn: () => { const n0 = ac.tasks.length; standUp(ac); const added = ac.tasks.length - n0; spot = claimWin(win, ac); ac.tasks.splice(added, 0, { k: 'walk', to: spot }, { k: 'face', dir: 'back' }); } });
    if (job) T(ac, 'lina', { job: Object.assign({ win }, job), line });
    else if (line) T(ac, 'say', { text: line });
    T(ac, 'do', { fn: () => freeWin(win, ac) });
  }

  // 리나 응대 시간 (2026-11-12): 출발·귀환·식사·술 주문 모두 1.5초 (첫 방문 인사는 1.6초 그대로). 접수대 업그레이드 −0.5초는 구현 예정
  const SERVE = 1.5;
  // ---------- 주간 변화 → 대본 (M2-7) ----------
  D.snap = function (s) { D.s = s;
    return { active: new Map(s.active.map(x => [x.q.id, x])), board: new Set(s.board.map(q => q.id)),
      adv: new Map(s.advs.map(a => [a.id, { state: a.state, alive: a.alive, done: a.done, grade: a.grade }])), log: s.log[0] };
  };
  // 이전 주 대본이 남아 있으면 결과 상태로 바로 건너뜀 (작업이 끝없이 쌓이지 않게) — 2026-12-07 D-16부터 부르는 곳 없음(남겨 둠: 따라잡는 법을 정할 때 다시 볼 것)
  D.flush = function () {
    Lina.flush();
    for (const [id, ac] of [...D.actors]) {
      if (id < 0) continue;
      let guard = 0, gone = false; const x0 = ac.x, y0 = ac.y, p0 = ac.pose;   // 서 있다가 서서 끝나는 사람은 순간이동 대신 빠르게 걸어가게 한다
      while (ac.tasks.length && guard++ < 500) {
        const k = ac.tasks.shift();
        if (k.k === 'walk') { ac.x = k.to.x; ac.y = k.to.y; ac.pose = 'stand'; ac.zMin = null; }
        else if (k.k === 'sit') { const sp0 = standPos(ac, k.seat); ac.seat = k.seat; ac.x = sp0.x; ac.y = sp0.y; ac.pose = 'sit'; startSit(ac, k.seat, 'idle'); }
        else if (k.k === 'unsit') { ac.sp = null; ac.pose = 'stand'; if (k.pos) { ac.x = k.pos.x; ac.y = k.pos.y; } }
        else if (k.k === 'face') ac.dir = k.dir;
        else if (k.k === 'do') k.fn();
        else if (k.k === 'lina' && !k.sent && k.job.onStart) k.job.onStart();
        else if (k.k === 'remove') { release(ac); D.actors.delete(id); gone = true; break; }
      }
      if (!gone && (ac.pose === 'stand' || ac.pose === 'sit')) { const gx = x0 - ac.x, gy = y0 - ac.y; if (Math.hypot(gx, gy) > 12 && Math.hypot(gx, gy) < 3000) { ac.gl = { x: gx, y: gy, face: ac.face }; if (ac.a && root.Speech && Math.hypot(gx, gy) > 120 && !ac.bubble) say(ac, Speech.line(ac.a, 'hurry'), 1.6); } }   // 2026-11-19: 멀리 서둘러 갈 때는 "늦었다!" 한마디   // 주가 넘어갈 때 순간이동 대신, 옛 자리에서 걸어오는 모습을 그림으로만 보여 준다 (논리 위치는 이미 도착)
    }
    for (const w in D.winUse) D.winUse[w] = [];
  };
  // 2026-12-01 화-6: 좋아하는 선물을 비치는 한마디 (게임_글_규칙 10절 「나」) — likeHint가 물건을 돌려주는 사람만 · [임시] 한 주에 한 사람 반쯤 · 한 주에 둘까지 · 말풍선이 있으면 건너뜀
  const LIKE_SAY = { gift_honey: '의뢰 끝나면 단것부터 찾게 돼.', gift_flower: '창가에 꽃이라도 있으면 좋을 텐데.', gift_tea: '따뜻한 차 한 잔이면 하루가 풀리는데.', gift_flute: '조용하면 뭐라도 불고 싶어져.', gift_book: '긴 밤엔 읽을거리가 아쉬워.' };
  D.likeHints = function (s) {
    const G = root.GuildGame; if (!G || !G.likeHint) return; let n = 0;
    for (const a of s.advs) { const id = a.alive && G.likeHint(s, a); if (!LIKE_SAY[id] || n >= 2 || Math.random() > 0.5) continue; const ac = D.actors.get(a.id); if (ac && !ac.bubble) { say(ac, LIKE_SAY[id], 2.6); n++; } }
  };
  // 2026-12-01 화-22: 몸에 남는 몫이 오르면 그 사람 머리 위에 「힘 +1」 (s.keepUp) — 말풍선이 있으면 2.5초 뒤에 다시
  const KEEP_NM = ['힘', '민첩', '지력', '정신', '기교'], keepSeen = new WeakSet();
  const keepTxt = k => typeof k.what === 'number' ? `${KEEP_NM[k.what]} +${Math.round(k.v * 10) / 10}` : k.what === 'hp' ? `최대 체력 +${k.v}` : k.what === 'mp' ? `최대 마력 +${k.v}` : k.what === 'attach' ? '애착 +1' : '';
  D.keepUps = function (s, again) {
    let wait = false;
    for (const k of (s.keepUp || [])) { if (keepSeen.has(k)) continue; const ac = D.actors.get(k.id); if (!ac || !(k.v > 0)) { keepSeen.add(k); continue; } if (ac.bubble) { wait = true; continue; } keepSeen.add(k); say(ac, keepTxt(k), 2.2); }
    if (wait && !again) D.timers.push({ t: D.t + 2.5, fn: () => D.keepUps(s, true) });
  };
  D.keepSeenAll = s => { for (const k of (s.keepUp || [])) keepSeen.add(k); };   // 불러온 판의 지난 것은 띄우지 않음
  D.onWeek = function (before, s, Board) {
    const SV = Math.max(0.5, SERVE - (root.GuildGame && root.GuildGame.upg && root.GuildGame.upg(s, '접수대') ? 0.5 : 0));   // 접수대 업그레이드: 응대 −0.5초
    // 2026-12-07 P-8 · P-4: 규칙이 박자마다 나아가게 된 뒤(바닥 ①) main.js는 새 기록이 있는 박자마다(1 ~ 4초) 이 함수를 부름. 예전처럼 부를 때마다 D.flush()로 남은 대본을
    //   한꺼번에 끝내면, 문으로 걷던 사람이 홀 안에서 사라지고(대본 끝의 remove) · 돌아와 입구에 선 사람이 다음 박자에 자리로 건너뜀(P-4) → 한꺼번에 끝내는 것(지금 있는 법)은
    //   주가 넘어갔을 때만 하고, 그 밖에는 걷던 일을 끊지 않고 새 일을 뒤에 이음. 주마다 한 번인 일(졸음 · 술 주문 · 선물 한마디)도 주가 넘어갔을 때만
    const newWk = D.wk !== s.week; D.wk = s.week;
    // 2026-12-07 D-16 · 결정 42-92: 주가 넘어갈 때도 남은 걸음을 한꺼번에 끝내지 않음(D.flush를 부르지 않음) — 걷던 사람은 걷던 대로 · 새 일은 뒤에 이음.
    //   한 주치를 한꺼번에 셈하던 때의 안전장치였고, 주가 넘어갈 때 잘리던 사람은 밀린 사람이 아니라 마침 그때 걷던 사람이었음. 밀림을 따라잡는 법은 재어 본 뒤 정함(나-2 걸음 2)
    townVisit(s);   // 화-32 (앞 · 뒤를 견주는 식이라 몇 번 불려도 같음)
    if (newWk) { for (const ac of D.actors.values()) ac.doze = false; D.timers.push({ t: D.t + 6 + Math.random() * 8, fn: dozeTick }); }   // 2026-11-23 로비 누르기: 주 중간에 졸음
    for (const q of [...D.pcol.keys()]) if (!before.active.has(q) && !s.active.some(x => x.q.id === q) && ![...D.actors.values()].some(o => o.pq === q)) D.pcol.delete(q);   // 끝난 파티 색 반납 (이번 주에 돌아오는 파티는 같은 색 유지)
    const after = D.snap(s), busy = new Set(), find = id => s.advs.find(a => a.id === id);
    const td = tdOn(s);   // 5-78 원정의 시계(trip,door 1): 떠남 · 돌아옴 · 등록 · 술 주문 · 자리는 규칙(lobbyOf)이 쥠 — 아래의 대본(1 · 2 · 3 · 4 · 4-1 · 5)은 쓰지 않고 ruleSync가 그림
    // 1) 귀환
    if (!td) for (const [qid, x] of before.active) {
      if (after.active.has(qid)) continue;
      const party = x.party.map(find).filter(Boolean);
      const ok = party.some(a => (before.adv.get(a.id) || {}).done < a.done);
      party.forEach((a, i) => {
        busy.add(a.id); const had = D.actors.has(a.id), ac = actor(a, EXIT);
        if (!had) atGate(ac, qid);   // 5-61: 미니뷰가 그 원정을 「…중」으로 보이는 동안은 문 밖에서 기다림(그동안 그리지 않음)
        setParty(ac, qid); ac.lab = '귀환 중';
        T(ac, 'wait', { t: i * 0.5 }); enter(ac); LAB(ac, '보고 중');
        if (i === 0) visitWindow(ac, ok ? 'sale' : 'quest', { mode: ok ? 'happy' : 'talk', text: Speech.lina(ok ? 'lina_success' : 'lina_fail'), dur: SV }, Speech.line(a, ok ? 'success' : 'fail'));
        else visitWindow(ac, ok ? 'sale' : 'quest', null, i === 1 ? Speech.line(a, ok ? 'success' : 'fail') : null);
        if (i === 0 && party.length > 1) { T(ac, 'wait', { t: 0.6 }); T(ac, 'do', { fn: () => partyTalk(ac, D.actors.get(party[1].id), ok ? 'return_ok' : 'return_fail', null, party.slice(2).map(b => D.actors.get(b.id))) }); }   // ③ 보고 뒤 동료와 한마디
        T(ac, 'do', { fn: () => clearParty(ac, qid) });   // 보고가 끝나면 파티 원을 지움
      });
    }
    // 2) 출발 (새로 생긴 진행 의뢰)
    for (const [qid, x] of after.active) {
      if (before.active.has(qid)) continue;
      if (td) { Board.hold(qid); tdTrip(s, x); continue; }   // 5-78: 리나가 의뢰서를 건넬 때까지 게시판에 남겨 둠 · 파티 색 · 떠날 때의 해낸 수(돌아와 보고할 때 리나의 말)
      Board.hold(qid); // 리나가 떼어 낼 때까지 게시판에 남겨 둠
      const party = x.party.map(find).filter(Boolean), grp = { goAt: null }, qn = x.q && x.q.name;   // grp: 대표가 출발 대화를 마치면 동료도 함께 나감
      party.forEach((a, i) => {
        const had = D.actors.has(a.id), ac = actor(a, EXIT);
        setParty(ac, qid); if (!had) ac.lab = '도착';
        if (!had) { T(ac, 'wait', { t: i * 0.5 }); enter(ac); } // 이번 주에 마을에 와서 바로 떠나는 경우: 입구에서 들어옴
        if (!before.adv.has(a.id)) { LAB(ac, '등록 중'); visitWindow(ac, 'quest', { mode: 'wave', text: Speech.lina('lina_first'), dur: 1.6 }, Speech.line(a, 'first')); }   // 2026-11-23 4차 4 (ⓑ): 처음 온 주에 바로 떠나도 먼저 등록 인사 → 그 뒤 의뢰 수주 · 출발
        busy.add(a.id);
        if (x.ate && i < x.ate) { LAB(ac, '식사 중'); }
        if (x.ate && i < x.ate) visitWindow(ac, 'meal', i === 0 ? { mode: 'talk', text: Speech.linaMeal ? Speech.linaMeal(x.dish) : Speech.lina('lina_meal'), dur: SV } : null, Speech.mealLine ? Speech.mealLine(a, x.dish) : Speech.line(a, 'meal'));   // 2026-11-23 3차 8번: 먹는 요리 이름 대사 (주문 · 리나 대답)
        LAB(ac, i === 0 ? '의뢰 수주 중' : '출발 준비');
        if (i === 0) visitWindow(ac, 'quest', { mode: 'paper', text: Speech.lina('lina_depart'), dur: SV, onStart: () => Board.take(qid) }, Speech.line(a, 'accept'));
        else if (party.length > 1) T(ac, 'hold', { fn: () => grp.goAt != null && D.t >= grp.goAt, max: 25 });   // ③ 대표의 출발 대화(대답 포함)를 기다림
        else T(ac, 'wait', { t: 1.2 });
        if (i === 0 && party.length > 1) { T(ac, 'do', { fn: () => { const d = partyTalk(ac, D.actors.get(party[1].id), 'depart', qn, party.slice(2).map(b => D.actors.get(b.id))); grp.goAt = D.t + Math.max(0, d); if (d < 0) say(ac, Speech.line(a, 'depart'), 1.8); else if (d > 2.6) ac.tasks.unshift({ k: 'wait', t: d - 2.6 });   /* 앞 대화를 기다린 만큼 대표도 늦게 나감 */  } }); T(ac, 'wait', { t: 1.4 }); }
        else T(ac, 'say', { text: i === 0 ? Speech.line(a, 'depart') : '' });
        leave(ac, '출발');
      });
    }
    // 3) 귀환한 사람의 마무리 (다시 떠나지 않은 경우)
    for (const id of busy) {
      const a = find(id); if (!a) continue; const ac = D.actors.get(id); if (!ac) continue;
      const leaving = goingOut(ac);
      if (leaving) continue;
      if (a.alive && a.state === 'town') settle(ac); else leave(ac);
    }
    // 4) 방문·첫 방문
    if (!td) for (const a of s.advs) {
      if (busy.has(a.id) || !a.alive || a.state !== 'town' || D.actors.has(a.id) || a.tutIn) continue;   // 5-83 나: 「아직 문 밖」은 튜토리얼 장면이 들임(D.tutWalk)
      const ac = actor(a, EXIT); ac.lab = '도착'; T(ac, 'wait', { t: Math.random() * 2 }); enter(ac);
      if (!before.adv.has(a.id)) LAB(ac, '등록 중');
      if (!before.adv.has(a.id)) visitWindow(ac, 'quest', { mode: 'wave', text: Speech.lina('lina_first'), dur: 1.6 }, Speech.line(a, 'first'));
      settle(ac);
    }
    // 4-1) 술 주문 (2026-11-12): 규칙(game_core.js)이 이번 주에 술을 산 모험가(s.drinks)만 식당 창구에서 주문 → 화면과 주점 수입이 일치
    if (newWk) for (const ac of D.actors.values()) ac.food = null;   // 2026-11-16: 지난주 술 주문 표시는 새 주에 지움 (맥주 75% / 먹기 75% 고를 때 씀)
    for (const id of newWk && !td ? (s.drinks || []) : []) {   // P-8: 이번 주에 술을 산 사람(s.drinks)의 주문은 주가 넘어갈 때 한 번만 (박자마다 다시 주문하러 가지 않게)
      const a = find(id), ac = D.actors.get(id); if (!a || !ac || busy.has(id) || goingOut(ac)) continue;
      ac.food = 'beer'; T(ac, 'wait', { t: 1 + Math.random() * 6 }); LAB(ac, '주문 중'); visitWindow(ac, 'meal', { mode: 'talk', text: Speech.lina('lina_drink'), dur: SV }, Speech.line(a, 'drink')); settle(ac);
    }
    // 5) 떠남 (마을 밖으로)
    if (!td) for (const [id, ac] of D.actors) {
      if (id < 0) continue; // 시연용 배우
      const a = find(id); if (busy.has(id) || goingOut(ac)) continue;
      if (!a || !a.alive || a.state !== 'town') leave(ac);
    }
    // 6) 기록에서 한마디 (승급·결산)
    for (const L of s.log) {
      if (L === before.log) break;
      if (L.kind === 'grow' && L.text.includes('급 모험가가 되었습니다')) { const a = s.advs.find(b => L.text.startsWith(b.name)); const ac = a && D.actors.get(a.id); if (ac) say(ac, Speech.line(a, 'gradeup'), 2.4); }
      if (L.kind === 'grow' && L.text.includes('의 레벨이')) { const a = s.advs.find(b => L.text.startsWith(b.name + '의')); const ac = a && D.actors.get(a.id); if (ac && !ac.bubble) say(ac, Speech.line(a, 'levelup'), 2.2); }
      if (L.kind === 'grow' && L.lvAdv != null && handOn(s)) D.flt(L.lvAdv, 'Lv UP', 'lv');
      if (L.kind === 'grow' && L.grewAdv != null) D.flt(L.grewAdv, L.grewTxt, 'st');   /* 108절 4: 능력이 +1 이상 오른 박자에 머리 위 한 줄(규칙의 grewTxt) — 로비에 없는 사람은 기록 한 줄만 */   // 살리기 화-1 7: hand,on 1일 때만 — 레벨이 오른 순간 머리 위 「Lv UP」
      if (L.kind === 'ledger' && root.UI && !root.UI.autoReport) Lina.say(Speech.lina('lina_ledger'), 2.4);
      if (L.kind === 'unlock') Lina.say(Speech.lina('lina_unlock'), 2.4);
      if (L.kind === 'quirk' && L.qev && L.who) { const a = s.advs.find(b => b.name === L.who[0]); const ac = a && D.actors.get(a.id); if (ac && !ac.bubble) say(ac, Speech.line(a, 'qk_' + L.qev), 2.6); }   // 2026-11-20 버릇이 터질 때 한마디 (사용자 결정: 말풍선 + 기록)
    }
    if (newWk) D.likeHints(s);
    D.keepUps(s);
    if (s.funSay && s.funSay.length) { for (const e of s.funSay) { const ac = D.actors.get(e.id); if (ac && !ac.bubble) say(ac, e.text, 2.4); } s.funSay.length = 0; }   // 2026-11-30 재미의 말 (글 규칙 9절) — 겹치면 건너뜀
  };
  // 처음 화면: 마을에 있는 모험가를 바로 앉혀 둔다
  D.init = function (s) { D.s = s; D.wk = s.week;   // P-8: 불러온 주를 기억 (첫 기록에서 한꺼번에 끝내지 않게)
    D.custK = ((((s.stats || {}).cust || {}).by || {}).kitchen) || 0; D.keepSeenAll(s);
    if (tdOn(s)) { D.tdk = new Map(); D.uidQ = new Map(); D.desk = new Set(); D.quest = new Map(); D.pty = new Map(); D.scs = new Set(); for (const x of s.active) tdTrip(s, x); if (s.advs.some(a => a.lob)) { ruleSync(s, true); return; } }   // 규칙이 아직 아무도 쥐지 않았으면(막 켠 판) 아래처럼 앉혀 두고, 규칙이 쥐면 ruleSync가 넘겨받음   // 5-78: 규칙의 자리 · 단계를 그대로(불러온 판도 같은 박자부터)
    for (const a of s.advs) if (a.alive && a.state === 'town' && !a.tutIn) {   // 5-83 나: 「아직 문 밖」(a.tutIn)은 튜토리얼 장면이 들임
      const ac = actor(a, INSIDE); const st = freeSeat(ac);
      if (st) { const sp0 = standPos(ac, st); ac.seat = st; ac.x = sp0.x; ac.y = sp0.y; ac.pose = 'sit'; ac.lab = restLab(ac.a); startSit(ac, st, 'idle'); } else settle(ac);
    }
  };

  // 화-32 마을 손님 [임시]: 이번 주에 식당에서 받은 마을 손님(s.stats.cust.by.kitchen이 는 만큼 · 넷까지)이 들어와 빈 자리에 앉아 먹고 돌아감 — 규칙과 상관없는 그림만
  let vid = 0;
  function townVisit(s) {
    const k = ((((s.stats || {}).cust || {}).by || {}).kitchen) || 0, n = D.custK == null ? 0 : Math.min(4, k - D.custK); D.custK = k; if (!(n > 0)) return;
    for (let i = 0; i < n; i++) {
      const id = 9000 + (vid++ % 40); if (D.actors.has(id)) continue;
      const ik = I.SITI[(id % 2) ? 'villager_m' : 'villager_f'] ? ((id % 2) ? 'villager_m' : 'villager_f') : 'cleric_f';
      const ac = { a: null, id, key: 'chr_' + ik, ik, face: false, wf: 0, x: EXIT.x, y: EXIT.y, dir: 'back', pose: 'stand', tasks: [], ph: Math.random() * 6, bubble: null, chatAt: 1e12, idleAt: 1e12, seat: null, loiter: null, lab: '마을 손님', town: true };
      D.actors.set(id, ac);
      T(ac, 'wait', { t: 1.5 + i * 1.4 }); enter(ac);
      T(ac, 'do', { fn: () => { const st = freeSeat(ac); if (!st) { ac.tasks.unshift({ k: 'walk', to: EXIT }, { k: 'remove' }); return; } ac.lab = '마을 손님 · 식사'; ac.tasks.unshift({ k: 'walk', to: st.ap }, ...(sheet(ac, 'sit') ? [{ k: 'walk', to: standPos(ac, st), zMin: st.z }] : []), { k: 'sit', seat: st }); } });
      T(ac, 'wait', { t: 14 + i * 2 }); leave(ac, '돌아가는 중');
    }
  }
  // [개발] 걷기 시트 시연: 남녀 전사가 로비를 네모로 돌며 4방향을 모두 보여 줌 (한 번 더 누르면 사라짐)
  D.demoWalk = function () {
    if (D.actors.has(-1)) { D.actors.delete(-1); D.actors.delete(-2); return false; }
    const loop = o => [P(12, 4 + o), P(12, 8 + o), P(8, 8 + o), P(8, 4 + o)].map(p => ({ k: 'walk', to: pt(p) }));
    [[-1, 'warrior_f', 0, P(8, 4)], [-2, 'cleric_m', 0.8, P(12, 8)]].forEach(([id, ik, o, at]) => {
      const ac = { a: null, id, key: 'chr_' + ik, ik, face: false, wf: 0, x: at[0], y: at[1], dir: 'front', pose: 'stand', tasks: [], ph: 0, bubble: null, chatAt: 1e12, idleAt: 1e12, seat: null, loiter: null };
      const again = () => { ac.tasks.push(...loop(o), { k: 'do', fn: again }); };
      again(); D.actors.set(id, ac);
    });
    return true;
  };
  // 살리기 화-1 7 (docs/design/살리기_실험_2026-12-08.md 6-3): 머리 위에 떠오르는 글 — 「Lv UP」(레벨이 오름) · 「민첩 +3」(점수를 정함). 책이 열려 있으면 닫힌 뒤에 띄움
  const handOn = s => !!Object.assign({}, ((root.GAME_DATA || {}).balance || {}).hand || {}, (s && s.cfg && s.cfg.hand) || {}).on;
  D.fltQ = [];
  D.flt = function (id, text, k) { D.fltQ.push({ id, text, k: k || 'st', t: D.t }); };
  function fltTick() { if (!D.fltQ.length || (root.UI && root.UI.popupName && root.UI.popupName()) || (root.UI && root.UI.winUp ? root.UI.winUp() : document.querySelector('#nmPop.on'))) return;   /* 104절 (P-36) · 103절 ③: 화면을 가로막는 창(이름 짓기 · 승급 카드 · 리퀘스트 완료 카드 … — ui.js의 winUp)이 떠 있으면 닫힌 뒤에 띄움(책과 같은 법) */ const q = D.fltQ; D.fltQ = [];
    for (const f of q) { const ac = D.actors.get(f.id); if (!ac || ac.off || ac.tw) { if (D.t - (f.t == null ? D.t : f.t) < 20) D.fltQ.push(f); continue; }   /* 5-83 라: 돌아오는 사람이 아직 로비에 없으면(문 밖 · 들어오는 중) 20초까지 기다렸다가 띄움 */ const L = (ac.flts = (ac.flts || []).filter(x => D.t < x.until)), t0 = Math.max(D.t, ...L.map(x => x.t0 + 1.2)); L.push({ text: f.text, k: f.k, t0, until: t0 + 2.4 }); } }   // 겹치지 않게 앞의 것보다 1.2초 뒤에
  // ---------- 5-78 원정의 시계의 화면 (명세 「원정의 시계」 6장 · 개발 저녁 편 49절 · 결정 42-168 ~ 42-175 · 42-178) — 스위치 trip,door 1일 때만 ----------
  //   규칙이 내주는 것만 그림: lobbyOf(단계 · 칸에서 칸으로 · 시작 · 끝 박자) · lobbyDesk(리나의 줄) · x.goT. 화면은 떠남 · 돌아옴의 시간을 만들지 않음
  //   지금 박자 = s.tick + Director.bf(박자 사이의 몫) → 걷는 사람은 칸을 박자로 이어 그림(배속 그대로). 말풍선 · 대화 · 앉는 움직임만 화면의 것
  const GMx = () => root.GuildGame;
  const tdOn = s => !!(s && GMx() && GMx().TD && GMx().TD(s));
  D.tdk = new Map(); D.uidQ = new Map(); D.desk = new Set(); D.done0 = new Map(); D.pty = new Map(); D.scs = new Set();   // 사람마다 지난 단계 · 원정 uid → 의뢰 id · 시작한 응대 · 떠날 때 해낸 수
  const cellPt = c => { const p = P(c[0], c[1]); return { x: p[0], y: p[1] }; };
  const seatOf = sp => sp && sp.k === 'seat' ? D.seats.find(z => z.cell[0] + ',' + z.cell[1] + z.side === sp.key) || null : null;
  const qOfUid = (s, uid) => { const x = uid != null && s.active.find(y => y.uid === uid); return x ? x.q.id : D.uidQ.get(uid); };
  function tdTrip(s, x) { if (!x || x.uid == null) return; D.uidQ.set(x.uid, x.q.id); D.pty.set(x.uid, x.party.slice()); if (!D.done0.has(x.uid)) D.done0.set(x.uid, Object.fromEntries(x.party.map(id => [id, ((s.advs.find(a => a.id === id) || {}).done) || 0]))); }
  const TD_LAB = { go: '의뢰 수주 중', back: '보고 중', greet: '등록 중', drink: '주문 중' };
  /* 208절 가 (V-46 · 42-650): 규칙은 수행을 누른 때 바로 보내 그 사람을 로비에서 뺌(a.lob = null) — 화면은 하던 「돌아와 보고」를 끝까지 마친 뒤 문으로 내보냄(규칙 · 값은 그대로 · 그림만).
     b = { uid, lead 보고하는 사람인가, line 이미 접수대 앞인가, slot 줄의 칸, inn 문 안까지 왔는가 } — 규칙이 그 응대를 이미 줄에 세웠으면(bk + uid) 그 끝을 기다리고, 아니면 화면이 리나의 응대를 부름 */
  const isSc = a => !!(a.alive && (a.state === 'town' || a.state === 'away') && a.train && a.train.k === 'scout'), scLab = a => { const o = a.train && a.train.op, G = GMx(); return o ? (G.OPS && G.OPS[o] ? root.UI.opName(G.OPS[o].name) : '작전') : '정찰'; };
  D.quest = new Map();   // 사람 → 마지막으로 본 원정의 uid(예약한 수행이 돌아온 그 박자에 시작되어 로비에 한 번도 서지 않은 사람을 앎)
  const deskE = uid => { const Dk = D.s && GMx().lobbyDesk(D.s); return Dk ? Dk.q.find(e => e.id === 'bk' + uid) || null : null; };
  function tdReport(ac, a, b, lab) {
    const now = () => D.s.tick - 1 + (D.bf || 0), LM = root.GAME_DATA.lobbyMap, at = i => { const k = Math.min(i, LM.lineMax); return cellPt([LM.line0[0] + LM.lineStep[0] * k, LM.line0[1] + LM.lineStep[1] * k]); };
    ac.rd = false; ac.tasks = []; ac.out = true; ac.bk = null; ac.rep = b.uid; { const r = ((D.s.lob || {}).rep || []).find(z => z.aid === a.id && z.uid === b.uid); ac.repS = r ? r.i : null; } ac.repLead = !!b.lead; ac.lab = b.line ? '보고 중' : '귀환 중';
    { const q = D.uidQ.get(b.uid); if (q != null) setParty(ac, q); }
    if (!b.line) {
      if (!b.inn) { const w = D.dq && far(ac, EXIT) < 5 ? doorAt('in', tnNow()) * 30 / 70 : 0; if (w > 0) { ac.off = true; T(ac, 'wait', { t: w }); T(ac, 'do', { fn: () => { ac.off = false; } }); } /* 215절 라: 문 밖에서 제 차례를 기다림 */ enter(ac); }
      T(ac, 'do', { fn: () => { let i = b.slot; if (i == null) i = ac.repS; if (i == null) { const S = (D.s.lob || {}).slots || []; i = 0; while (S[i] != null) i++; }   /* 211절: 칸은 규칙이 보고가 끝날 때까지 잡아 둔 것(s.lob.rep) — 화면이 어림하지 않음 */ ac.repI = i; ac.tasks.unshift({ k: 'walk', to: at(i) }, { k: 'face', dir: 'back' }); } });
      LAB(ac, '보고 중');
    }
    T(ac, 'do', { fn: () => {
      const e = deskE(b.uid);
      if (e && (!b.lead || e.aid === a.id)) { ac.tasks.unshift({ k: 'hold', fn: () => { const z = deskE(b.uid); return !z || (z.t1 != null && z.t1 <= now()); }, max: 60 }); return; }
      if (!b.lead) { ac.tasks.unshift({ k: 'hold', fn: () => { const z = deskE(b.uid); return z ? z.t1 != null && z.t1 <= now() : ![...D.actors.values()].some(o => o !== ac && o.rep === b.uid && o.repLead); }, max: 60 }); return; }
      const d0 = D.done0.get(b.uid), ok = !!(d0 && (a.done || 0) > (d0[a.id] || 0)), G = GMx();
      ac.tasks.unshift({ k: 'lina', job: { win: 'quest', mode: ok ? 'happy' : 'talk', text: Speech.lina(ok ? 'lina_success' : 'lina_fail'), dur: Math.max(0.3, (G.upg(D.s, '접수대') ? LM.serveUp : LM.serve) * 30 / 70 / (D.kr || 1)) }, line: Speech.line(a, ok ? 'success' : 'fail') });
    } });
    T(ac, 'do', { fn: () => { if (ac.pq != null) clearParty(ac, ac.pq); ac.rep = null; ac.repI = null; ac.repLead = false; } });
    leave(ac, lab || '수행');
  }
  function tdDesk(s, Tn) {   // 리나의 응대가 시작되는 박자: 리나의 동작 · 말 · 그 사람의 한마디 · 게시판의 종이를 뗌 / 끝나는 박자: 파티의 대화
    const Dk = GMx().lobbyDesk(s); if (!Dk) return;
    for (const e of Dk.q) {
      if (e.t0 == null || e.t0 > Tn) continue;
      const a = s.advs.find(b => b.id === e.aid), ac = D.actors.get(e.aid);
      if (!D.desk.has(e.id + ':s')) { D.desk.add(e.id + ':s'); if (e.t1 != null && e.t1 < Tn - 2) continue;   // 불러온 판의 지난 응대는 다시 보이지 않음
        const dur = Math.max(0.3, (e.t1 - e.t0) * 30 / 70 / (D.kr || 1));   // 리나의 동작은 글 시계로 돎 — 규칙의 응대 박자와 같은 길이가 되게
        if (a && isSc(a) && (e.kind === 'drink' || e.kind === 'greet')) continue;   /* 209절 바-3: 화면에서는 나가 있는 사람 — 리나가 빈 자리에 응대하지 않게 */
        if (e.kind === 'go') { const uid = +String(e.id).slice(2), qid = qOfUid(s, uid); Lina.request({ mode: 'paper', text: Speech.lina('lina_depart'), dur, onStart: () => { if (qid != null && root.Lobby && root.Lobby.Board) root.Lobby.Board.take(qid); } }); if (ac && a) say(ac, Speech.line(a, 'accept'), 1.6); }
        else if (e.kind === 'back') { const uid = +String(e.id).slice(2), d0 = D.done0.get(uid), ok = !!(a && d0 && (a.done || 0) > (d0[a.id] || 0)); Lina.request({ mode: ok ? 'happy' : 'talk', text: Speech.lina(ok ? 'lina_success' : 'lina_fail'), dur }); if (ac && a) say(ac, Speech.line(a, ok ? 'success' : 'fail'), 1.6); if (ac) ac.bkOk = ok; }
        else if (e.kind === 'greet') { Lina.request({ mode: 'wave', text: Speech.lina('lina_first'), dur }); if (ac && a) say(ac, Speech.line(a, 'first'), 1.6); }
        else if (e.kind === 'drink') { Lina.request({ mode: 'talk', text: Speech.lina('lina_drink'), dur }); if (ac && a) { say(ac, Speech.line(a, 'drink'), 1.6); ac.food = 'beer'; } }
      }
      if (e.t1 != null && e.t1 <= Tn && !D.desk.has(e.id + ':e')) { D.desk.add(e.id + ':e'); if (e.t1 < Tn - 2) continue;
        if (e.kind === 'go' || e.kind === 'back') {   // 42-173: 출발 대화는 걸어가면서(기다리지 않음) · 돌아와서는 보고 뒤 동료와 한마디
          const uid = +String(e.id).slice(2), x = s.active.find(y => y.uid === uid), mates = s.advs.filter(b => b.id !== e.aid && b.alive && D.actors.get(b.id) && D.actors.get(b.id).pq != null && D.actors.get(b.id).pq === (ac && ac.pq)).map(b => D.actors.get(b.id));
          if (ac && a) { const d = mates.length ? partyTalk(ac, mates[0], e.kind === 'go' ? 'depart' : (ac.bkOk ? 'return_ok' : 'return_fail'), x && x.q && x.q.name, mates.slice(1)) : -1; if (d < 0 && e.kind === 'go') say(ac, Speech.line(a, 'depart'), 1.8); }
        }
      }
    }
    if (D.desk.size > 400) D.desk = new Set([...D.desk].slice(-200));
  }
  /* 213절 (V-57 · 42-668 · 42-673): 로비에 보이는 사람은 자리를 옮길 때 늘 걸어서 — 화면의 사람은 규칙의 자리를 걸어서 따라감. 규칙과 같은 자리면 그대로(전과 같음) · 떨어져 있으면(의자 앞의 마지막 길 · 메뉴로 세운 사람 등) 들를 곳(ac.tr)을 지나 FOLLOW배 걸음으로 따라잡음 */
  const FOLLOW = 1.5, WALK_PX = () => (root.GAME_DATA.lobbyMap || {}).walkPx || 64.29, far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);   // [출발값]
  function follow(ac, to, dT, snap) {   // 다 왔으면 true
    if (snap) { ac.tr = null; ac.zMin = null; ac.x = to.x; ac.y = to.y; return true; }
    let b = dT > 0 ? dT * WALK_PX() * FOLLOW + 0.5 : 0, x = ac.x, y = ac.y; const way = (ac.tr || []).concat([to]); let k = 0;
    for (; k < way.length; k++) { const w = way[k], d = Math.hypot(w.x - x, w.y - y); if (b < d) { x += (w.x - x) * b / d; y += (w.y - y) * b / d; break; } b -= d; x = w.x; y = w.y; }
    const mv = Math.hypot(x - ac.x, y - ac.y); if (mv > 0.01) { ac.face = faceLeft(x - ac.x, ac.face); ac.wf = (ac.wf || 0) + mv / WALK_SPEED * WALK_FPS; }
    ac.x = x; ac.y = y; ac.tr = k < way.length ? way.slice(k, way.length - 1) : null; if (ac.tr && !ac.tr.length) ac.tr = null; ac.zMin = k < way.length && way[k].z ? way[k].z : null;
    return k >= way.length;
  }
  /* ===== 215절 라 (V-63 · 42-681) — 화면만: 규칙이 준 단계(lobbyOf)를 그리기 전에 한 번 거름 ===== */
  const LMx = () => root.GAME_DATA.lobbyMap, eqC = (p, q) => !!p && !!q && Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6, legB = (p, q) => far(cellPt(p), cellPt(q)) / WALK_PX();   // 걷는 박자(규칙의 lobWalk와 같은 셈)
  const DOOR_GAP = 0.5, DOOR_MIN = 0.25;   // [출발값] 박자: 문을 함께 드나드는 사람의 사이 — 215절 다의 「나가지 않는 나들이」는 220절 나로 없앰(규칙이 문을 나간 때부터 세므로 모두 나갔다 옴)
  /* 라: 문의 차례표 — 같은 때에 문을 지나는 사람이 여럿이면 DOOR_GAP박자씩 사이를 둠. 돌려주는 값 = 늦출 박자 */
  function doorAt(k, t, g) { const Q = D.dq[k], G = g || DOOR_GAP; let x = t; Q.sort((p, q) => p - q); for (const q of Q) if (Math.abs(q - x) < G - 1e-6) x = q + G; Q.push(x); if (Q.length > 40) Q.splice(0, 20); return x - t; }
  const tnNow = () => D.s.tick - 1 + (D.bf || 0);
  function doorGap(ac) { if (!D.dq || !D.s || !tdOn(D.s)) return 0; return doorAt('out', tnNow() + far(ac, INSIDE) / WALK_PX()) * 30 / 70; }   // 화면의 걸음으로 나가는 사람(수행 · 부상 · 정찰) — 초
  /* 라: 늦춘 사람은 규칙의 다리를 그만큼 늦은 시각으로 차례대로 그림(다리마다 그대로 걸음). 문 안쪽의 다리 하나까지 늦추고, 그 다음 일이 시작되면 규칙의 자리로 따라잡음(FOLLOW배) */
  const deskB = () => legB(LMx().doorIn, LMx().line0);   // 문 안에서 접수대까지(박자)
  function doorShift(a, L, Tn) {
    const S = D.sh.get(a.id); if (!S) return L; const z = S.legs[S.legs.length - 1];
    if (!S.end) { if (L && L.ph === 'walk') { const k = L.t0 + '|' + L.from; if (!z || k !== z.k) { if (z && !eqC(z.L.to, L.from)) { D.sh.delete(a.id); return L; /* 220절: 가던 길이 끊기고 다른 데로 감(자리로 가다 새 의뢰) — 옛 자리까지 갔다 오지 않고 바로 따라감 */ } else { const d = L.t1 - L.t0, r = S.lag - (S.got || 0), q = S.in && S.lead ? Math.min(S.legs.length ? r : r * d / (d + deskB()), d * (1 - 1 / FOLLOW)) : 0;   /* 응대를 받을 사람은 접수대까지 가며 늦은 몫을 고르게 따라잡음(FOLLOW배까지) */ S.legs.push({ k, q, d, g0: S.got || 0, L: Object.assign({}, L, { t0: L.t0 + r, t1: L.t1 + r - q }) }); S.got = (S.got || 0) + q; if (!S.in && eqC(L.to, LMx().doorOut)) S.end = true; } } else if (!eqC(z.L.to, L.to)) z.L = Object.assign({}, L, { t0: z.L.t0, t1: L.t1 + S.lag - z.g0 - z.q }); /* 줄의 칸이 다음 박자에 갈림 */ } else S.end = true; }
    const g = S.legs.find(x => x.L.t1 > Tn); if (g && a.alive) return g.L; if (S.end) D.sh.delete(a.id); return L; }
  function doorSync(s, Tn, snap) {   // 이 장면의 모든 사람의 단계 → id마다 그릴 단계
    const G = GMx(), M = LMx(), O = new Map(), news = []; if (!D.dq || snap) { D.dq = { in: [], out: [] }; D.sh = new Map(); D.dk = new Map(); }
    for (const a of s.advs) { let L = a.alive ? G.lobbyOf(s, a.id, Tn) : null; if (!snap) { if (L && L.ph === 'walk' && !isSc(a)) { const inn = eqC(L.from, M.doorOut), out = eqC(L.to, M.doorIn) && !inn || eqC(L.from, M.doorIn) && eqC(L.to, M.doorOut) && !eqC(D.dk.get(a.id + ':to'), M.doorIn), k = L.t0 + '|' + L.from; if ((inn && !(D.actors.get(a.id) && far(D.actors.get(a.id), EXIT) > 100) || out) && D.dk.get(a.id) !== k && !D.sh.has(a.id)) { D.dk.set(a.id, k); news.push({ a, L, inn, t: inn || eqC(L.to, M.doorOut) ? L.t0 : L.t1, lead: (a.lob && [a.lob.cur].concat(a.lob.run || []).some(z => z && z.k === 'serve')) ? 0 : 1 }); } D.dk.set(a.id + ':to', L.to); } }
      O.set(a.id, L); }
    news.sort((x, y) => x.t - y.t || x.lead - y.lead || x.a.id - y.a.id);
    { const H = news.filter(n => n.inn && !n.lead); if (H.length > 1) { const c = (deskB() + legB(M.doorOut, M.doorIn)) * (1 - 1 / FOLLOW), b = Math.max(0, ...D.dq.in.map(q => q + DOOR_GAP - H[0].t)); if (b + (H.length - 1) * DOOR_GAP > c) for (const n of H) n.g = Math.max(DOOR_MIN, Math.min(DOOR_GAP, (c - b) / (H.length - 1))); } }   /* 닿자마자 응대가 시작되는 사람(술 주문 등)이 많이 몰리면 모두 제때 닿을 만큼만 사이를 좁힘 */
    for (const n of news) { const lag = doorAt(n.inn ? 'in' : 'out', n.t, n.g); if (lag > 1e-6) D.sh.set(n.a.id, { lag, in: n.inn, lead: !n.lead, legs: [] }); }
    if (!snap) for (const a of s.advs) if (D.sh.has(a.id)) { if (!a.alive || isSc(a)) D.sh.delete(a.id); else O.set(a.id, doorShift(a, O.get(a.id), Tn)); }
    return O; }
  function ruleSync(s, first) {   // 매 프레임: 규칙의 단계를 그대로 그림
    const G = GMx(), Tn = s.tick - 1 + (D.bf || 0), held = new Map(), dT = D.tnL != null ? Math.max(0, Tn - D.tnL) : 0, snap = !!first || dT > 35; D.tnL = Tn; const LO = doorSync(s, Tn, snap); /* 215절 */   /* 213절: dT = 앞 장면부터 흐른 박자 · 반 주 넘게 건너뛰면 그 자리로 */   /* 105절 답 2 (P-38): 화면의 지금 = 규칙이 마지막으로 셈한 박자 + 박자 사이의 몫 — stepBeat는 박자 k를 s.tick = k로 셈하고 끝에 k + 1로 올리므로, 그 결과(떠남 · 끊음 · 돌아옴이 k에 시작)는 화면의 k부터 그려야 맞음(전: k + 1부터 그려 1박자 늦게 알고 뜀) */
    for (const a of s.advs) {
      const L = LO.get(a.id) || null; let ac = D.actors.get(a.id);   /* 105절 답 2 (P-38): 화면의 지금(Tn)을 주어 규칙이 아직 넘기지 않은 다리도 그 다리가 시작하는 때에 앎 */
      if (a.state === 'quest') { const x = s.active.find(y => (y.party || []).includes(a.id)); if (x && x.uid != null) D.quest.set(a.id, x.uid); }
      else if (D.quest.has(a.id)) { const uid = D.quest.get(a.id); D.quest.delete(a.id); if ((isSc(a) || !L && a.state === 'train') && !ac && !first && a.alive && D.uidQ.has(uid)) { const x0 = (D.pty.get(uid) || []).map(id => s.advs.find(z => z.id === id)).find(z => z && z.alive && z.state !== 'injured'); ac = actor(a, EXIT); tdReport(ac, a, { uid, lead: x0 === a, line: false, slot: null, inn: false }, isSc(a) ? scLab(a) : null); if (isSc(a)) { ac.sw = true; D.scs.add(a.id); } continue; } }   /* 208절 가: 예약한 수행이 돌아온 그 박자에 시작된 사람 — 들어와 보고하고 나감 */
      /* 209절 바-3 (V-52): 정찰 · 대비 의뢰(작전)에 나간 사람 — 규칙에서는 길드에 있는 사람(state 'town')이라 로비의 자리를 그대로 쥐고 있어, 예약한 일이 시작되면 다른 자리로 뛰거나 한 주 내내 앉아 있었음 → 화면은 하던 것을 마치고 문으로 걸어 나간 뒤 돌아올 때까지 그리지 않음(규칙 · 값은 그대로) */
      if (isSc(a)) {
        if (ac && first) { release(ac); D.actors.delete(a.id); }
        else if (ac && !ac.sw && !ac.tw) { ac.sw = true; ac.hold = false; if (ac.rd && ac.bk) tdReport(ac, a, ac.bk, scLab(a)); else { ac.rd = false; ac.tasks = []; if (ac.sp && ac.sp.mode === 'up') ac.sp = null; leave(ac, scLab(a)); } }
        D.scs.add(a.id); D.tdk.delete(a.id); continue; }
      if (D.scs.has(a.id)) {   // 돌아온 때: 문으로 들어와 규칙이 쥔 자리까지 걸어감
        D.scs.delete(a.id); if (!first && a.alive && a.state === 'town' && L && L.ph !== 'out') { if (!ac) ac = actor(a, EXIT); else release(ac); ac.sp = null; ac.pose = 'stand'; ac.sw = false; ac.out = false; ac.rd = false; ac.tasks = []; ac.lab = '귀환 중'; ac.tr = [INSIDE]; } }   /* 213절: 규칙의 자리까지는 아래의 따라가기가 걸음 */
      if (ac && ac.xo) { if (L && L.ph !== 'out' && a.alive) { ac.xo = false; ac.out = false; ac.rd = false; ac.tasks = []; ac.sp = null; } else continue; }   /* 213절: 걸어 나가는 중 — 그사이 규칙이 다시 들이면 그 자리에서 이어 걸음 */
      if (!L && ac && ac.rd && ac.bk && a.alive && a.state === 'train' && !ac.out) { tdReport(ac, a, ac.bk); continue; }   /* 208절 가 */
      if (!L) { if (ac && ac.rd && !a.alive && a.gone && !snap) { ac.xo = true; ac.rd = false; ac.hold = false; ac.tasks = []; leave(ac, '떠나는 중'); } /* 213절: 길드를 떠나는 사람도 걸어 나감 */ else if (ac && ac.rd && !a.alive) { release(ac); D.actors.delete(a.id); } else if (ac && ac.rd && a.alive && a.state === 'train' && !ac.out) { ac.rd = false; ac.hold = false; ac.tasks = []; leave(ac, '수행'); } continue; }   /* 114-8 (113절 가-6): 수행에 나간 사람(규칙의 로비에서 빠짐)은 문으로 걸어 나감 — 전에는 그 자리에 남아 보였음 */   // 규칙이 아직 쥐지 않음(켠 첫 박자) — 화면의 사람은 그대로
      if (L.ph === 'out') { if (L.tutIn && ac && (ac.tw || ac.twEnd)) continue;   /* 130절 나 (V-2): 다 걸어 들어온 뒤 「다 들어옴」(0.4초 뒤)까지 규칙은 아직 문 밖이라 사람을 지웠다가 다시 그렸음(깜빡임) — 들어온 사람은 그대로 둠 */ if (ac) { if (!snap && ac.rd && far(ac, EXIT) > 40) { ac.xo = true; ac.rd = false; ac.hold = false; ac.tasks = []; leave(ac, a.state === 'away' ? '마을 나들이' : a.state === 'injured' ? '부상' : ac.lab); } else { release(ac); D.actors.delete(a.id); } } D.tdk.delete(a.id); continue; }   /* 213절: 문 앞이 아니면 걸어 나간 뒤에 사라짐 */
      if (!ac && L.ph === 'walk' && Tn < L.t0) continue;   /* 215절 라: 제 차례가 될 때까지 문 밖에서 기다림(그리지 않음) */
      if (!ac) { const p0 = cellPt(L.ph === 'walk' ? L.from : L.pos), door = snap || far(p0, EXIT) < 60; ac = actor(a, door ? p0 : EXIT); if (!door) ac.tr = [INSIDE]; }   /* 213절: 로비 한가운데에 나타나지 않고 문으로 */
      ac.bk = L.busy === 'back' && L.uid != null ? { uid: L.uid, lead: !!(a.lob && [a.lob.cur].concat(a.lob.run || []).some(z => z && z.k === 'serve' && z.kind === 'back')), line: (L.sv || L.ph) === 'serve' || (L.sv || L.ph) === 'waitFor' /* 220절: sv = 줄에서 당겨 서는 동안 하던 일 */, slot: L.slot != null ? L.slot : null, inn: L.slot != null || !(L.ph === 'walk' && L.to && L.to[0] === root.GAME_DATA.lobbyMap.doorIn[0] && L.to[1] === root.GAME_DATA.lobbyMap.doorIn[1]) } : null;   /* 208절 가: 지금 하는 「돌아와 보고」의 자리 — 수행을 보내면 여기서 이어 마침 */
      ac.twEnd = null;
      if (!ac.rd) { ac.rd = true; ac.tasks = []; ac.off = false; ac.out = false; if (ac.loiter != null) { LOITER[ac.loiter].by = null; ac.loiter = null; } }
      if (ac.hold) continue;   /* 114-8: 메뉴가 떠 있는 동안 화면의 그 사람만 그 자리에 — 규칙의 로비의 일은 그대로 흐르고, 닫으면 규칙의 자리로 이어 그림 */
      const prev = D.tdk.get(a.id), key = L.ph + ':' + L.t0; D.tdk.set(a.id, { ph: L.ph, key, t: prev && prev.key === key ? prev.t : D.t });
      // 파티 색: 떠나는 중 · 보고 중인 원정의 uid
      const x = L.uid != null ? s.active.find(y => y.uid === L.uid) : null;
      if (x && G.tripLeaving(s, x, Tn)) setParty(ac, x.q.id); else if (L.busy === 'back' && L.uid != null) { const q = D.uidQ.get(L.uid); if (q != null) setParty(ac, q); } else if (ac.pq != null && !L.busy) clearParty(ac, ac.pq);
      ac.lab = (L.sv || L.ph) === 'serve' ? (TD_LAB[L.kind] || '응대 중') : (L.sv || L.ph) === 'waitFor' ? '출발 준비' : L.meal === 'eat' && ac.sp ? '식사 중' /* 225절 라 [임시 글] */ : L.meal || x && x.eat && L.ph === 'walk' && L.spot ? '출발 준비' : L.busy === 'back' ? '귀환 중' : L.busy === 'greet' ? '도착' : L.busy === 'drink' ? '주문 중' : L.kind === 'arrive' ? '도착' : (x && G.tripLeaving(s, x)) ? '출발' : a.state === 'away' && L.ph === 'walk' && (eqC(L.to, LMx().doorIn) || eqC(L.to, LMx().doorOut)) ? '마을 나들이' /* 213절 나 [임시 글] */ : L.ph === 'walk' && !L.spot ? ac.lab : restLab(a);
      if (L.meal === 'eat') ac.mw = true; else if (ac.mw && G.mealBuffOf(s, a)) { ac.mw = false; if (!snap) ac.bfx = D.t; } else if (ac.mw && !(x && x.eat)) ac.mw = false;   /* 225절 라: 다 먹어 버프가 붙은 때 — 반짝임 한 번 */
      const seat = seatOf(L.spot); if (seat) held.set(seat, a.id); else if (L.ph === 'up' && ac.seat) held.set(ac.seat, a.id);
      if (L.ph === 'walk') {
        const span = Math.max(1e-6, (L.t1 != null ? L.t1 : Tn) - L.t0), f = Math.max(0, Math.min(1, (Tn - L.t0) / span));
        const c = [L.from[0] + (L.to[0] - L.from[0]) * f, L.from[1] + (L.to[1] - L.from[1]) * f], p = cellPt(c), sat = ac.sp && ac.seat;
        /* 213절 다: 갈 곳이 의자 쪽이면 테이블 앞까지 갔다가 되돌아오지 않게 — 규칙의 사람이 의자만큼 온 때에 의자 곁에서 바로 떠남 */
        const to = cellPt(L.to), near = sat && !snap && far(ac, to) < far(ac.seat.ap, to) - 8; if (near && ac.sp.mode === 'up' && f < 1 && far(p, to) > far(ac, to) && !held.has(ac.seat)) { held.set(ac.seat, a.id); ac.pose = 'sit'; continue; }
        if (ac.sp && ac.sp.mode !== 'up') { ac.sp = null; }
        if (sat && !snap && !near) ac.tr = [Object.assign({ z: ac.seat.z }, ac.seat.ap)];   /* 213절 다: 의자 곁에서 걷기 시작해 테이블 앞을 지나감 */
        if (ac.sp && ac.sp.mode === 'up') { ac.xfOut = { t0: D.t, ax: ac.sp.ax, ay: ac.sp.ay, flip: ac.sp.flip }; ac.sp = null; }
        ac.seat = null; ac.trS = null;
        const sq = seat && !snap && !ac.tr && far(to, seat.ap) < 60 ? standPos(ac, seat) : null; if (sq && far(ac, sq) < 45) { ac.pose = follow(ac, Object.assign({ z: seat.z }, sq), dT) ? 'stand' : 'walk'; ac.zMin = seat.z; }   /* 제 의자를 지나가는 길이면 의자 곁에서 멈춰 앉음 */
        else { const at = follow(ac, p, dT, snap); ac.pose = !at || (f < 1 && Tn >= L.t0) ? 'walk' : 'stand'; }
      } else if (L.ph === 'up') {
        const st = ac.seat || seat; if (st && sheet(ac, 'sit') && (ac.sp || snap)) { if (!ac.sp) startSit(ac, st, 'up'); ac.sp.mode = 'up'; const span = Math.max(1e-6, (L.t1 || Tn) - L.t0); ac.sp.t = Math.max(0, Math.min(1, (Tn - L.t0) / span)) * (sitN(ac) / I.SIT.fps); ac.pose = 'sit'; }
        else { ac.trS = null; ac.sp = null; ac.pose = follow(ac, cellPt(L.pos), dT, snap) ? 'stand' : 'walk'; }
      } else if (L.ph === 'sit' && seat && sheet(ac, 'sit')) {
        if (!ac.sp || ac.sp.seat !== seat) { const sp0 = standPos(ac, seat);
          if (!snap) { if (ac.sp) { ac.xfOut = { t0: D.t, ax: ac.sp.ax, ay: ac.sp.ay, flip: ac.sp.flip }; ac.sp = null; } if (ac.trS !== seat) { ac.trS = seat; ac.tr = far(ac, seat.ap) > 2 && far(ac, sp0) > 4 ? [seat.ap] : null; } if (!follow(ac, Object.assign({ z: seat.z }, sp0), dT)) { ac.pose = 'walk'; continue; } }   /* 213절 다: 테이블 앞 → 의자 곁까지 걸은 뒤에 앉음 */
          ac.trS = null; ac.tr = null; ac.zMin = null; ac.x = sp0.x; ac.y = sp0.y; ac.seat = seat; startSit(ac, seat, first || (prev && prev.ph === 'sit') ? 'idle' : 'down'); ac.xfIn = first ? null : D.t; ac.sp.tb = Tn; }
        /* 225절 라: 먹으러 앉은 사람 — 규칙의 먹는 박자(meal,eatBeats) 안에 앉기와 먹기가 다 보이게 앉는 그림을 그 3분의 1(많아야 1박자)로 · 남은 동안 먹기 그림(sp.ml = 먹은 몫 0 ~ 1) */
        const eatG = L.meal === 'eat' && L.t1 != null; if (eatG && ac.sp.mode === 'down' && !ac.sp.rt) ac.sp.rt = sitN(ac) / I.SIT.fps / Math.max(.2, Math.min(1, (L.t1 - ac.sp.tb) / 3));
        if (ac.sp.mode === 'down') { const need = sitN(ac) / I.SIT.fps; ac.sp.t = Math.max(0, (Tn - ac.sp.tb) * (ac.sp.rt || 30 / 70)); if (ac.sp.t >= need) { ac.sp.mode = 'idle'; ac.sp.t = 0; } }
        if (eatG && ac.sp.mode === 'idle') { if (ac.sp.m0 == null) ac.sp.m0 = Tn; ac.sp.ml = Math.max(0, Math.min(1, (Tn - ac.sp.m0) / Math.max(.2, L.t1 - ac.sp.m0))); ac.sp.ea = null; } else ac.sp.ml = null;
        if (L.meal) ac.sp.nx = D.t + 8;   /* 다 먹고 일행을 기다리는 동안에는 저절로 먹지 않음 */
        ac.pose = 'sit';
      } else {   // stand · idle · serve · waitFor · (앉을 그림이 없는 sit)
        const p = cellPt(L.pos); if (ac.sp) { ac.xfOut = ac.sp.mode !== 'up' ? null : ac.xfOut; ac.sp = null; } ac.seat = null; ac.trS = null; const at = follow(ac, p, dT, snap); ac.pose = at ? 'stand' : 'walk';
        if (at && (L.ph === 'serve' || L.ph === 'waitFor' || L.slot != null)) ac.dir = 'back';
      }
    }
    // 앉는 자리: 규칙의 사람이 쥔 자리는 by를 그 사람으로 · 마을 손님은 남은 자리만(규칙이 자리를 주면 손님은 일어나 돌아감)
    for (const st of D.seats) { const own = held.get(st); if (own != null) { if (st.by != null && st.by !== own) { const c = D.actors.get(st.by); if (c && c.town) { c.seat = null; c.sp = null; c.pose = 'stand'; c.tasks = [{ k: 'walk', to: EXIT }, { k: 'remove' }]; } } st.by = own; } else if (st.by != null && !(D.actors.get(st.by) || {}).town) st.by = null; }
    tdDesk(s, Tn);
  }
  D.ruleSync = ruleSync;
  // ---------- 5-83 나 (개발 101절 · 결정 42-194 ~ 42-197): 튜토리얼 모험가가 문 밖에서 접수대 앞까지 걸어 들어옴 — 길은 규칙(Gm.tutEnter)이 · 걸음은 화면이 벽시계로 ----------
  //   끈 판 · 켠 판 모두. 다 오면 done() — 부르는 쪽(tutorial.js)이 Gm.tutEnter(s, id, true)로 「다 들어옴」을 알림
  function twStep(ac) {
    const W = ac.tw, e = (performance.now() - W.t0) / 1000; let k = 0, acc = 0;
    while (k < W.legs.length - 1 && e > acc + W.legs[k].sec) { acc += W.legs[k].sec; k++; }
    const L = W.legs[k], f = Math.max(0, Math.min(1, (e - acc) / Math.max(1e-6, L.sec))), p = cellPt([L.from[0] + (L.to[0] - L.from[0]) * f, L.from[1] + (L.to[1] - L.from[1]) * f]), dx = p.x - ac.x, mv = Math.hypot(dx, p.y - ac.y);
    if (mv > 0.01 && mv < 400) { ac.face = faceLeft(dx, ac.face); ac.wf = (ac.wf || 0) + mv / WALK_SPEED * WALK_FPS; }
    ac.x = p.x; ac.y = p.y; ac.pose = 'walk'; ac.seat = null; ac.sp = null; ac.zMin = null;
    if (e >= W.sec) { ac.pose = 'stand'; ac.dir = 'back'; const fn = W.done; ac.tw = null; ac.twEnd = performance.now(); if (fn) fn(ac); }
  }
  D.tutWalk = function (s, aid, path, done) {   // path = Gm.tutEnter(s, aid) — { from, at, legs: [{ from, to, sec }], sec }
    const a = s.advs.find(x => x.id === aid); if (!a || !path || !path.legs || !path.legs.length) { if (done) done(null); return null; }
    let ac = D.actors.get(aid); if (ac) { release(ac); D.actors.delete(aid); }
    ac = actor(a, cellPt(path.from)); ac.tasks = []; ac.off = false; ac.out = false; ac.rd = tdOn(s); ac.lab = '도착';
    ac.tw = { legs: path.legs, sec: path.sec, t0: performance.now(), done };
    return ac;
  };
  D.tutWalking = () => [...D.actors.values()].some(ac => ac.tw);
  D.tutSettle = function (aid) {   // 끈 판: 다 들어온 뒤 잠시 서 있다가 자리로(옛 「첫 방문」의 settle) — 켠 판은 규칙이 자리를 고름
    const ac = D.actors.get(aid); if (!ac || ac.rd) return; ac.tasks = []; T(ac, 'wait', { t: 2 }); settle(ac);
  };
  D.celebrate = function (id) { const ac = D.actors.get(id); if (ac) { ac.fx = D.t + 2.4; say(ac, '힘이 넘친다…!', 2.4); } };
  D.reset = function (s) { D.actors.clear(); D.tdk = new Map(); D.desk = new Set(); D.custK = s ? ((((s.stats || {}).cust || {}).by || {}).kitchen) || 0 : null; D.timers = []; D.talk.next = 0; D.pcol.clear(); for (const st of D.seats) st.by = null; for (const l of LOITER) l.by = null; for (const w in D.winUse) D.winUse[w] = []; D.init(s); };
  // ---------- 모험가끼리 대화 (2026-11-13 ② 로비 잡담, docs/design/character_talk_v1.md) ----------
  // 같은 테이블에 앉은 두 사람(식탁, 자리마다 1번) · 서성이는 두 사람(게시판·구경 25%) · 가까이 선 두 사람(잡담 30%).
  // 로비 전체에서 동시에 대화 1개, 끝난 뒤 20~40초 쉼, 한 사람은 60초 안에 다시 대화하지 않음. 줄 간격 1.2초, 말풍선 1.8초
  const TALK_P = { table: 1, board: 0.25, idle: 0.3 }, TALK_R = { board: 300, idle: 260 };
  D.talk = { next: 0 }; D.timers = [];
  function talkPartner(ac) {
    let best = null;
    for (const o of D.actors.values()) {
      if (o === ac || o.off || !o.a || o.tasks.length || o.bubble || (o.talkCool || 0) > D.t) continue;
      const d = Math.hypot(o.x - ac.x, o.y - ac.y); let sit = null;
      if (ac.pose === 'sit' && o.pose === 'sit' && ac.seat && o.seat && ac.seat.tab === o.seat.tab) sit = 'table';
      else if (ac.loiter != null && o.loiter != null && d < TALK_R.board) sit = 'board';
      else if (ac.pose === 'stand' && o.pose === 'stand' && d < TALK_R.idle) sit = 'idle';
      if (sit && (!best || sit === 'table')) best = { o, sit };
    }
    return best;
  }
  function tryTalk(ac) {
    if (!ac.a || !root.Speech || !Speech.talk || D.t < D.talk.next || ac.bubble || (ac.talkCool || 0) > D.t) return false;
    const p = talkPartner(ac); if (!p) return false;
    if (p.sit === 'table' && ac.tableTalk === ac.seat) return false;   // 같은 자리에서는 한 번만
    if (Math.random() > TALK_P[p.sit]) return false;
    const o = p.o, near = thirdNear(ac, o, p.sit);   // 2026-11-19: 근처 세 번째 사람 (세 사람 농담 세트용)
    const L = Speech.talk(ac.a, o.a, p.sit, null, null, near.map(x => x.a)); if (!L) return false;
    const c = L.c ? near.find(x => x.a === L.c) : null;
    if (ac.pose === 'stand') ac.face = o.x < ac.x; if (o.pose === 'stand') o.face = ac.x < o.x;   // 서 있으면 서로 마주 봄
    const end = playTalk([ac, o, c], L, 0);   // 2026-11-18 감정 아이콘 (이름표 레벨 뒤) · 11-19 4~6줄 세트 · 세 사람
    D.talk.busy = D.t + end;   // 대화 중에는 다른 사람 혼잣말을 미룸 (기록이 섞이지 않게)
    D.talk.next = D.t + end + 20 + Math.random() * 20; ac.talkCool = o.talkCool = D.t + 60; if (c) c.talkCool = D.t + 60;
    if (p.sit === 'table') { ac.tableTalk = ac.seat; o.tableTalk = o.seat; }
    return true;
  }
  // ③ 파티 대화 (출발 · 귀환): 판정 없이 파티마다 1번. 대답할 동료가 아직 로비에 있을 때만. 로비 잡담 쉼도 함께 늘림
  // ③ 파티 대화 (출발 · 귀환): 판정 없이 파티마다 1번. 대답할 동료가 아직 로비에 있을 때만.
  //   다른 대화가 진행 중이면 끝난 뒤(0.3초)로 미룸 → 돌려주는 값 = 대화가 끝나는 데까지 남은 초 (못 하면 -1)
  // 대사 줄을 차례로 띄움 (2026-11-19): L.who = 줄마다 말하는 사람 (0 = A, 1 = B, 2 = C), 없으면 A · B · A. 줄 간격 1.2초 → 끝나는 데까지 남은 초를 돌려줌
  function playTalk(ppl, L, d0) {
    const who = L.who || L.map((_, i) => i === 1 ? 1 : 0), E = L.emo || [], n = L.length;
    L.forEach((txt, i) => { const ac = ppl[who[i]], t = d0 + i * 1.2, f = () => { if (ac && D.actors.get(ac.id) === ac) say(ac, txt, i === n - 1 ? 1.6 : 1.8, 'talk', E[i]); };
      if (t > 0) D.timers.push({ t: D.t + t, fn: f }); else f(); });
    return d0 + (n - 1) * 1.2 + 1.6;
  }
  function thirdNear(ac, o, sit) {   // 세 번째 사람 후보: 같은 식탁이거나 둘 중 한 사람 가까이에 서 있고, 말풍선 · 대화 쉼이 없는 모험가
    const out = [];
    for (const x of D.actors.values()) {
      if (x === ac || x === o || x.off || !x.a || x.bubble || (x.talkCool || 0) > D.t) continue;
      const tab = sit === 'table' && x.pose === 'sit' && x.seat && ac.seat && x.seat.tab === ac.seat.tab;
      const close = Math.min(Math.hypot(x.x - ac.x, x.y - ac.y), Math.hypot(x.x - o.x, x.y - o.y)) < (TALK_R[sit] || TALK_R.idle);
      if (tab || (sit !== 'table' && close)) out.push(x);
    }
    return out;
  }
  function partyTalk(ac, o, sit, q, rest) {   // rest: 같은 파티의 세 번째 이후 사람 (세 사람 농담용)
    if (!o || !o.a || !ac.a || D.actors.get(o.id) !== o || !Speech.talk) return -1;
    const near = (rest || []).filter(x => x && x.a && D.actors.get(x.id) === x);
    const L = Speech.talk(ac.a, o.a, sit, null, q, near.map(x => x.a)); if (!L) return -1;
    const d = Math.max(0, (D.talk.busy || 0) + 0.3 - D.t), c = L.c ? near.find(x => x.a === L.c) : null;
    const end = playTalk([ac, o, c], L, d);   // 2026-11-19: 맺음 줄 · 농담 세트(4~6줄)까지 모두
    D.talk.busy = D.t + end; D.talk.next = Math.max(D.talk.next, D.talk.busy + 20 + Math.random() * 20); ac.talkCool = o.talkCool = D.talk.busy + 57; if (c) c.talkCool = ac.talkCool;
    return end - 0.4;
  }
  function say(ac, text, dur, grp, emo) { if (text) { ac.bubble = { text, until: D.t + (dur || 1.8), t0: D.t }; if (emo === undefined && root.Speech && Speech.emoOf) emo = Speech.emoOf(text);   // 대사표(감정 열)에 적힌 감정
    if (emo) ac.emo = { k: emo, t0: D.t, until: D.t + (dur || 1.8) + 0.7 }; if (root.UI && root.UI.chat && ac.a) root.UI.chat(ac.a.name, text, null, ac.a, grp); } }   // 얼굴·직업 표시용으로 모험가를 함께 넘김

  // ---------- 매 프레임 ----------
  // ---------- 2026-11-23 로비 모험가 누르기 (사용자 22:18 「진행해줄래?」 · 시안 mockups/idea_1123/로비누르기_시안) ----------
  // 쉬는 모험가를 누르면: 한마디(쉬는 까닭 × 성격) · 기억 · 가끔 소문 · 한 주 처음이면 애착 +1 ♥ · 졸고 있으면 깨움. 규칙 · 관문에는 영향 없음(누를 때만, 애착 +1 은 한 모험가당 주 1회)
  const TAP_IDLE = {   // [사교 0 독불장군, 1 보통, 2 사교적]
    mates: [['혼자 가면 그만이지… 근데 이번 건 좀 세네.', '같이 갈 사람을 기다리는 중이에요.', '같이 갈 사람 없나요? 혼자는 좀…'], ['혼자 가기엔 위험해 보여서요.', '파티가 모이면 바로 나갈게요!', '누구 저랑 한 팀 할 사람~?']],
    noq: [['게시판에 쓸 만한 게 없군.', '제게 맞는 의뢰가 안 보이네요.', '마스터, 재밌는 의뢰 좀 붙여 주세요!'], ['너무 쉽거나 너무 어렵거나…', '다음 주엔 좋은 게 붙겠죠?', '게시판 칸을 조금 바꿔 주시면 안 돼요?']],
    fee: [['수수료가 좀 세군.', '수수료가 조금만 낮으면 갈 텐데…', '이번 달은 지갑이 얇아서요, 헤헤.']],
    sleep: [['…시끄럽군.', '어제 좀 많이 마셨나 봐요…', '머리가 지끈지끈해요~']],
    rain: [['비 오는 날은 안 나가.', '비 오는 날엔 불길한 일이 생긴대요.', '비 그치면 바로 나갈게요!']],
    req: [['지명받은 일이 있어서 대기 중이다.', '리퀘스트 출발을 기다리고 있어요.', '마스터가 맡긴 일, 준비 끝이에요!']],
    rest: [['…쉬는 중이다.', '잠깐 숨 좀 돌리고 있어요.', '여기 의자 편하네요~'], ['방해하지 마.', '오늘은 조용하네요.', '마스터도 좀 쉬세요!']]
  };
  const TAP_MEM = { win_big: '지난번 「{q}」, 제법 잘했죠?', qlv: '「{q}」 점점 어려워지는 거 알아요?', hurt: '「{q}」에서 다친 데가 아직 욱신거려요…', fail: '「{q}」… 다음엔 꼭 해낼 거예요.', grow: '요즘 몸이 가벼워요!', gift: '마스터가 준 장비, 아주 좋아요!', saved: '{with} 덕분에 살았어요.' };
  const TAP_HI = ['헤헤, 불러 주셨어요?', '네, 마스터!', '앗, 마스터다!', '무슨 일 있어요?'];
  const TAP_WAKE = ['으앗! 안 잤어요, 안 잤어요!', '…으음? 아, 마스터…', '정신 번쩍! 일하러 가야죠!'];
  const pick = L => L[Math.floor(Math.random() * L.length)];
  function tapLine(a, s) {
    const G = root.GuildGame, r = Math.random();
    if (r < 0.15 && G && G.DISH) {   // 가끔 소문: 아직 모르는 요리의 재료
      const d = pick(G.DISH.filter(x => !x.dungeon && !(s.dishes || {})[x.name]) || []); const MT = {}; for (const m of (((root.GAME_DATA || {}).content || {}).materials || [])) MT[m.id] = m.name;
      if (d && d.mats) return [`어디서 들었는데… ${d.mats.map(m => MT[m] || '무언가').join('이랑 ')}로 맛있는 걸 만든대요.`, 'spark'];
    }
    if (r < 0.4 && G && G.memOf) { const m = G.memOf(s, a).slice().reverse().find(x => TAP_MEM[x.k]); if (m) { const wn = (m.with || []).map(id => (s.advs.find(x => x.id === id) || {}).name).filter(Boolean)[0] || '동료'; return [TAP_MEM[m.k].replace('{q}', m.q || '그 의뢰').replace('{with}', wn), m.k === 'hurt' || m.k === 'fail' ? 'sweat' : 'note']; } }
    const key = a.idleW >= (s.week - 1) && TAP_IDLE[a.idle] ? a.idle : 'rest', rows = TAP_IDLE[key]; return [pick(rows)[a.social != null ? a.social : 1], 'note'];
  }
  const ptHit = (ac, p) => { const R = ac.ptR; return !!(R && !ac.off && ac.a && ac.a.alive && Math.floor(ac.a.pts || 0) > 0 && p.x >= R.x - 8 && p.x <= R.x + R.w + 8 && p.y >= R.y - 8 && p.y <= R.y + R.h + 8); };   // 살리기 화-2 ①: 명찰 곁 「★+N」(누르는 넓이는 글자보다 8점씩 넉넉히)
  D.hitAt = function (p, town) { let best = null, bd = 1e9; if (!p) return null;
    for (const ac of D.actors.values()) if (ptHit(ac, p)) return ac;
    const any = !town && !!(root.UI && root.UI.advAny && root.UI.advAny());   /* 208절 나 (VN-57 · 42-651): 머리 위 메뉴가 있는 판은 로비에 보이는 사람이면 누구나 — 접수대 앞에서 떠나려는 사람 · 문으로 나가는 사람도 */
    for (const ac of D.actors.values()) { const a = ac.a; if (ac.off || !a || !a.alive || (!any && a.state !== 'town') || ac.tasks.some(k => k.k === 'leave')) continue;
      if (Math.abs(p.x - ac.x) > 40 || p.y < headY(ac) - 14 || p.y > ac.y + 8) continue; const d = Math.abs(p.x - ac.x) + Math.abs(p.y - (ac.y - 70)) * 0.5; if (d < bd) { bd = d; best = ac; } }
    return best; };
  D.tap = function (p) {   // p: 게임 좌표
    const s = D.s; if (!s || !p) return false;
    if (root.UI && ((root.UI.popupName && root.UI.popupName()) || (root.UI.dlgBusy && root.UI.dlgBusy()) || (root.UI.nameBusy && root.UI.nameBusy()))) return false;
    if (root.Town && root.Town.active) return false;
    for (const ac of D.actors.values()) { const R = ac.gbR; if (R && ac.gb > D.t && !ac.off && p.x >= R.x - 4 && p.x <= R.x + R.w + 4 && p.y >= R.y - 4 && p.y <= R.y + R.h + 4) { ac.gb = 0; if (root.UI.openGift) root.UI.openGift(ac.id); return true; } }   // 5-59: 머리 위 「선물」 단추 → 선물하기 창(그 사람이 맨 위)
    for (const ac of D.actors.values()) if (ptHit(ac, p)) { if (root.UI && root.UI.openPts) root.UI.openPts(ac.id); return true; }   // 살리기 화-2 ①: 「★+N」을 누르면 그 사람의 「점수 나누기」 쪽이 바로
    { const m = D.hitAt(p); if (m && m.a.state !== 'town' && root.UI && root.UI.advMenu && root.UI.advMenu(m)) return true; }   /* 208절 나: 떠나려는 · 나가는 사람도 같은 메뉴 — 메뉴를 띄울 수 없는 때(길잡이 등)는 아래의 한 줄 그대로 */
    const best = D.hitAt(p, true);
    if (!best) {   /* 139절 7 (VN-30): 리나에게 응대받는 중 · 나가는 중인 사람을 누르면 메뉴가 뜨지 않는 까닭을 머리 위에 한 줄(1초) [임시 글 · 출발값] */
      let nb = null, bd2 = 1e9; for (const ac of D.actors.values()) { const a = ac.a; if (ac.off || !a || !a.alive) continue; if (Math.abs(p.x - ac.x) > 40 || p.y < headY(ac) - 14 || p.y > ac.y + 8) continue; const d = Math.abs(p.x - ac.x) + Math.abs(p.y - (ac.y - 70)) * 0.5; if (d < bd2) { bd2 = d; nb = ac; } }
      if (!nb) return false; const lina = (nb.tasks || []).some(k => k.k === 'lina'), out = (nb.tasks || []).some(k => k.k === 'leave') || nb.a.state !== 'town';
      if (!lina && !out) return false; say(nb, lina ? '리나와 이야기하는 중이에요' : '나가는 길이에요', 1.0, null, null); return true; }
    if (root.UI && root.UI.advMenu && root.UI.advMenu(best)) return true;   /* 114-8: fac2 판은 머리 위의 아이콘 */
    const a = best.a; let text, emo;
    const G = root.GuildGame;
    if (G && G.wakeGo && a.idle === 'sleep' && a.idleW >= s.week - 1 && a.wokeW !== s.week) {   // 2026-11-24 늦잠 깨우기 → 바로 출발 (idea_notes 11-23 ⑤)
      const before = D.snap(s), top = s.log[0], r = G.wakeGo(s, a.id);
      if (r.ok) {
        best.doze = false; if (a.tapW !== s.week) { a.tapW = s.week; a.attach = Math.min(100, (a.attach || 0) + 1); }
        best.hop = D.t; say(best, r.went ? pick(['으앗, 늦잠! 지금 바로 다녀올게요!', '깨워 주셔서 다행이에요, 다녀오겠습니다!', '…으음, 정신 차렸어요. 의뢰 받고 올게요!']) : '일어나긴 했는데… 갈 만한 의뢰가 없네요.', 2.6, null, r.went ? 'qex' : 'sweat');
        const fresh = []; for (const L of s.log) { if (L === top) break; fresh.push(L); }
        if (root.UI && root.UI.onLogs) root.UI.onLogs(fresh.reverse());
        if (r.went && root.Lobby && root.Lobby.Board) D.onWeek(before, s, root.Lobby.Board);
        if (root.UI && root.UI.hud) root.UI.hud(); return true;
      }
    }
    if (best.doze) { best.doze = false; best.lab = restLab(a); [text, emo] = [pick(TAP_WAKE), 'qex']; }
    else if (a.tapW !== s.week) [text, emo] = [Math.random() < 0.5 ? pick(TAP_HI) : tapLine(a, s)[0], 'heart'];
    else [text, emo] = tapLine(a, s);
    if (a.tapW !== s.week) { a.tapW = s.week; a.attach = Math.min(100, (a.attach || 0) + 1); best.lab = '♥ 애착 +1'; const w = s.week; D.timers.push({ t: D.t + 2.2, fn: () => { if (best.lab === '♥ 애착 +1') best.lab = best.doze ? '💤 졸고 있음' : restLab(a); } }); if (!emo || emo === 'note') emo = 'heart'; }
    if (a.state === 'town' && root.UI && root.UI.giftAny && root.UI.giftAny()) best.gb = D.t + GB_T;   // 5-59 (42-120): 한마디와 함께 「선물」 단추 — 가진 선물이 없으면 띄우지 않음 [임시]
    best.hop = D.t; say(best, text, 2.6, null, emo); return true;
  };
  function dozeTick() {   // 한 주에 한 번, 앉아서 쉬는 모험가 중 하나가 꾸벅꾸벅 (50%, [임시])
    const s = D.s; if (!s || Math.random() > 0.5) return;
    const L = [...D.actors.values()].filter(ac => ac.a && ac.a.alive && ac.a.state === 'town' && ac.pose === 'sit' && !ac.doze); if (!L.length) return;
    const ac = pick(L); ac.doze = true; ac.lab = '💤 졸고 있음'; (ac.bubble = { text: 'Zzz…', until: D.t + 2.2, t0: D.t });
  }
  D.update = function (dt, mdt) {   // dt: 글의 시계(말풍선 · 대화 — 지금 그대로) · mdt: 움직임의 시계(5-78 원정의 시계 판: 배속 그대로 · 없으면 dt)
    D.t += dt; { const nw = performance.now(), rdt = D.itAt ? Math.min(0.1, (nw - D.itAt) / 1000) : 0; D.itAt = nw; D.it += dt > 0 ? dt : rdt; }   /* 131절 가 (42-380): 서 있는 사람의 대기 동작의 시계 — 움직이는 동안은 D.t와 같이, 일시정지 · 메뉴 · 튜토리얼로 화면의 시계가 선 동안에도 실제 시간으로 감(시계 · 규칙 · 자리 · 걸음은 그대로) */ fltTick(); if (mdt == null) mdt = dt; if (dt > 0) D.kr = mdt / dt;   // 5-78: 움직임 시계 ÷ 글 시계 (리나의 응대 길이를 글 시계로 옮길 때)
    if (D.s && tdOn(D.s)) ruleSync(D.s);
    for (const ac of D.actors.values()) if (ac.doze) { if (ac.a && ac.a.state !== 'town') ac.doze = false; else { ac.lab = '💤 졸고 있음'; if (!ac.bubble || D.t > ac.bubble.until + 2.5) (ac.bubble = { text: 'Zzz…', until: D.t + 1.6, t0: D.t }); } }   // 졸음 유지 (깨우거나 떠나면 끝)
    for (let i = D.timers.length - 1; i >= 0; i--) if (D.timers[i].t <= D.t) { const f = D.timers[i].fn; D.timers.splice(i, 1); f(); }   // 대화 다음 줄
    for (const [id, ac] of D.actors) {
      if (ac.gl) { const G = ac.gl, len = Math.hypot(G.x, G.y), st = 420 * dt; ac.wf = (ac.wf || 0) + st / 150 * 30; if (len <= st) ac.gl = null; else { G.x -= G.x / len * st; G.y -= G.y / len * st; G.face = faceLeft(-G.x, G.face); } }
      if (ac.tw) { twStep(ac); continue; }   // 5-83 나: 튜토리얼에서 들어오는 사람 — 벽시계로 걸음(배속 · 멈춤과 상관없음)
      let budget = ac.rd || ac.hold ? 0 : mdt;   /* 114-8: 메뉴가 떠 있는 동안 그 사람의 걸음만 세움 */
      while (budget > 0 && ac.tasks.length) {
        const k = ac.tasks[0];
        if (k.k === 'walk') {
          const dx = k.to.x - ac.x, dy = k.to.y - ac.y, dist = Math.hypot(dx, dy), sp = k.fast ? WALK_SPEED * 3 : WALK_SPEED;
          ac.face = faceLeft(dx, ac.face); ac.pose = 'walk';
          ac.zMin = k.zMin || (ac.zMin && ac.y < ac.zMin ? ac.zMin : null);   // 의자 곁에서는 의자 앞에 그려 겹침 순서가 튀지 않게 함
          const mv = Math.min(dist, sp * budget);
          ac.wf = (ac.wf || 0) + mv / sp * WALK_FPS;
          if (dist <= sp * budget) { ac.x = k.to.x; ac.y = k.to.y; budget -= dist / sp; ac.tasks.shift(); ac.pose = 'stand'; }
          else { ac.x += dx / dist * sp * budget; ac.y += dy / dist * sp * budget; ac.ph += budget * 9; budget = 0; }
        } else if (k.k === 'wait') { if (k.t <= budget) { budget -= k.t; ac.tasks.shift(); } else { k.t -= budget; budget = 0; } }
        else if (k.k === 'say') { say(ac, k.text, 1.8); ac.tasks.shift(); }
        else if (k.k === 'hold') { k.max -= budget; budget = 0; if (k.fn() || k.max <= 0) ac.tasks.shift(); }   // 동료(파티 대표)를 기다림 (최대 k.max초)
        else if (k.k === 'face') { ac.dir = k.dir; ac.tasks.shift(); }
        else if (k.k === 'sit') {
          if (!k.began) { k.began = true; ac.seat = k.seat; ac.pose = 'sit'; ac.xfIn = D.t; if (!startSit(ac, k.seat, 'down')) { ac.tasks.shift(); continue; } }
          const sp = ac.sp, need = sitN(ac) / I.SIT.fps - sp.t;
          if (budget >= need) { budget -= need; sp.mode = 'idle'; sp.t = 0; ac.tasks.shift(); } else { sp.t += budget; budget = 0; }
        }
        else if (k.k === 'unsit') {
          const sp = k.sp; if (!k.began) { k.began = true; ac.sp = sp; ac.pose = 'sit'; }
          const need = sitN(ac) / I.SIT.fps - sp.t;
          if (budget >= need) { budget -= need; ac.zMin = sp.z; ac.xfOut = { t0: D.t, ax: sp.ax, ay: sp.ay, flip: sp.flip }; ac.sp = null; ac.pose = 'stand'; ac.tasks.shift(); } else { sp.t += budget; budget = 0; }
        }
        else if (k.k === 'do') { ac.tasks.shift(); k.fn(); }
        else if (k.k === 'lina') {
          if (!k.sent) { k.sent = true; say(ac, k.line, 1.6); Lina.request(Object.assign({}, k.job, { who: ac.id, done: () => { k.ok = true; } })); }
          if (k.ok) ac.tasks.shift(); else budget = 0;
        } else if (k.k === 'remove') {   // P-8: 문으로 나간 사람에게 뒤에 이은 일(돌아옴 · 다시 떠남)이 남아 있으면 지우지 않고 문 안쪽으로 다시 걸어 들어와 잇는다
          ac.tasks.shift(); release(ac);
          if (ac.tasks.length && ac.a) { ac.out = false; ac.tasks.unshift({ k: 'walk', to: INSIDE }); } else { D.actors.delete(id); budget = 0; }
        }
      }
      if (ac.bubble && D.t > ac.bubble.until) ac.bubble = null;
      if (!ac.tasks.length && D.t > ac.chatAt) { ac.chatAt = D.t + 10 + Math.random() * 14; if (!tryTalk(ac) && D.t > (D.talk.busy || 0) && Math.random() < 0.45) say(ac, Speech.line(ac.a, 'chat'), 2.2); }   // 옆에 말 걸 사람이 있으면 대화, 없으면 혼잣말
      // 한가할 때의 행동: 가끔 자리를 옮김. 술 주문은 2026-11-12부터 규칙이 정한 사람만 (위 4-1)
      if (!ac.tasks.length && D.t > (ac.idleAt || (ac.idleAt = D.t + 14 + Math.random() * 20))) {
        ac.idleAt = D.t + 22 + Math.random() * 26;
        if (ac.loiter != null && Math.random() < 0.6) { release(ac); settle(ac); }
      }
    }
  };

  // ---------- 그리기 (Lobby의 앞뒤 정렬 묶음에 끼워 넣음) ----------
  D.drawables = function (g, t) {
    const out = [];
    for (const ac of D.actors.values()) {
      if (ac.off) continue;   // 5-61: 문 밖에서 기다리는 사람
      const z = ac.sp ? ac.sp.z : Math.max(ac.y, ac.zMin || 0);
      out.push({ z, ac, f: () => {
        const a = ac.a, emblem = !!(a && a.stage >= 2); // 전직 외형 그림이 들어오기 전까지는 직업 표식으로 표시
        const walkImg = sheet(ac, 'walk'), idleImg = sheet(ac, 'idle'), sitImg = sheet(ac, 'sit');
        // 서 있는 모습 (걷는 중이면 걷기, 아니면 서 있기 시트; 시트가 없으면 걷기 첫 칸)
        if (ac.x !== ac.mvX || ac.y !== ac.mvY) { ac.mvX = ac.x; ac.mvY = ac.y; ac.mvT = D.it; }   /* 130절 다 (V-3): 움직임의 시계(규칙의 박자 · mdt)가 서 있는 동안 걷던 사람은 「걷는 중」으로 남아 걷기 그림의 한 칸에 멈춰 보였음 — 0.2초 넘게 제자리면 서 있기(대기 시트)로 그림 (화면만 · 걸음과 자리는 그대로) */
        const walking = ac.pose === 'walk' && D.it - (ac.mvT || 0) < 0.2;   /* 131절 가: 실제 시간으로 잼(멈춘 동안에도 0.2초 뒤 대기 그림) */
        const standDraw = al => {
          if (walking && walkImg) { const f = Math.floor(ac.wf || 0) % WALK_FRAMES; I.frame(g, walkImg, I.SH.walk, f % 12, Math.floor(f / 12), ac.x, ac.y, ac.face, al); }
          else if (idleImg) { const f = Math.floor(D.it * IDLE_FPS + ac.id * 5) % IDLE_FRAMES; I.frame(g, idleImg, I.SH.idle, f % 12, Math.floor(f / 12), ac.x, ac.y, false, al); }
          else if (walkImg) I.frame(g, walkImg, I.SH.walk, 0, 0, ac.x, ac.y, false, al);   // 서 있기 시트가 없는 캐릭터(남 전사)
        };
        if (ac.pc != null) {   // 파티 발밑 원 (C안): 같은 의뢰를 가는 모험가끼리 같은 색
          const fx = ac.sp ? ac.sp.ax : ac.x, fy = ac.sp ? ac.sp.ay : ac.y, col = PARTY_COL[ac.pc];
          g.save(); g.beginPath(); g.ellipse(fx, fy - 2, 36, 14, 0, 0, 6.283); g.globalAlpha = .38; g.fillStyle = col; g.fill(); g.globalAlpha = .95; g.lineWidth = 3; g.strokeStyle = col; g.stroke(); g.restore();
        }
        const XF = 0.16;   // 앉기 그림 ↔ 서기 그림이 바뀔 때 겹쳐 보여 주는 시간(초): 모션이 툭 튀지 않게
        if (ac.sp && sitImg) { // 앉기·대기·일어서기
          const sp = ac.sp, n = sitN(ac); let fi;
          if (sp.mode === 'down') fi = Math.min(n - 1, Math.floor(sp.t * I.SIT.fps));
          else if (sp.mode === 'up') fi = Math.max(0, n - 1 - Math.floor(sp.t * I.SIT.fps));
          else fi = n - 1;
          // 앉아 쉬는 동안 가끔 먹기 · 맥주 (2026-11-16): 몇 초마다 무작위로 한 번 재생. 접시 · 잔이 툭 나타나지 않게 앞뒤 0.2초 겹쳐 보여 줌
          //   이번 주에 술을 산 모험가(ac.food = 'beer')는 맥주 75%, 나머지는 식사 75%
          let eatImg = null, efi = 0, ek = 0;
          if (sp.mode === 'idle') {
            if (sp.nx == null) sp.nx = D.t + 2 + Math.random() * 6;
            if (!sp.ea && D.t >= sp.nx) { const v = Math.random() < (ac.food === 'beer' ? 0.75 : 0.25) ? 'beer' : 'eat'; if (sheet(ac, v)) sp.ea = { v, t0: D.t }; else sp.nx = D.t + 10; }
            if (sp.ml != null && sheet(ac, 'eat')) { eatImg = sheet(ac, 'eat'); efi = 1 + Math.min(14, Math.floor(sp.ml * 15)); ek = 1; ac.eatN = (ac.eatN || 0) + 1; }   /* 225절 라: 한 입(1 ~ 15째 칸)을 먹는 박자에 맞춰 */
            else if (sp.ea) { const et = D.t - sp.ea.t0, f = Math.floor(et * EAT_FPS);
              if (f >= EAT_N) { sp.ea = null; sp.nx = D.t + 5 + Math.random() * 9; }
              else { eatImg = sheet(ac, sp.ea.v); efi = f; ek = Math.min(1, et / 0.2, (EAT_N / EAT_FPS - et) / 0.2); } }
          }
          const bob = sp.mode === 'idle' ? Math.sin(D.it * 2.2 + ac.id) * 2 : 0;   /* 134절 라-2 (K-33): 0.7 → 2(눈에 보이게 · 약 ±2px) · 133절 사-2: 앉은 사람의 숨(작은 오르내림)도 멈춘 동안 실제 시간으로 · 먹기 · 맥주는 D.t 그대로(멈춤) */
          const k = sp.mode === 'down' && ac.xfIn != null ? Math.min(1, (D.t - ac.xfIn) / XF) : 1;   // 앉기 시작: 서 있는 모습이 사라지며 앉기 그림이 나타남
          if (k < 1) standDraw(1);   // 아래층은 그대로, 위층만 서서히 나타남(둘 다 반투명이 되어 흐려지는 현상 방지)
          if (eatImg && ek >= 1) I.sitFrame(g, eatImg, efi, sp.ax, sp.ay + bob, sp.flip, k);
          else { I.sitFrame(g, sitImg, fi, sp.ax, sp.ay + bob, sp.flip, k); if (eatImg) I.sitFrame(g, eatImg, efi, sp.ax, sp.ay + bob, sp.flip, ek); }
        } else {
          const xo = ac.xfOut;
          const k = xo ? Math.min(1, (D.t - xo.t0) / XF) : 1;   // 일어서기 끝: 앉기 첫 그림이 사라지며 서 있는 모습이 나타남
          standDraw(1);
          if (xo && k < 1 && sitImg) I.sitFrame(g, sitImg, 0, xo.ax, xo.ay, xo.flip, 1 - k);
          if (xo && k >= 1) ac.xfOut = null;
        }
        const yy = ac.y, H = STAND_H;
        if (emblem) { g.save(); g.fillStyle = a.stage >= 3 ? '#b03a8a' : '#d89a1e'; g.strokeStyle = '#fff8e8'; g.lineWidth = 3; g.beginPath(); g.arc(ac.x + 30, yy - H + 22, 13, 0, 7); g.fill(); g.stroke();
          g.fillStyle = '#fff8e8'; g.font = '700 15px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.cls[0], ac.x + 30, yy - H + 23); g.restore(); }
        if (ac.fx && D.t < ac.fx) { const k = 1 - (ac.fx - D.t) / 2.4; g.save(); g.globalAlpha = Math.min(1, (ac.fx - D.t) * 1.5);
          for (let i = 0; i < 10; i++) { const an = i / 10 * 6.283 + D.t * 2.5, r = 55 + Math.sin(D.t * 6 + i) * 10; const x = ac.x + Math.cos(an) * r, y = yy - H * 0.5 + Math.sin(an) * r * 0.9 - k * 30;
            g.fillStyle = i % 2 ? '#ffe28a' : '#fff8e8'; g.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? 4 : 11, aa = j / 8 * 6.283; g.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } g.fill(); } g.restore(); }
      } });
    }
    for (const it of out) { const ac = it.ac; if (!ac) continue; const f0 = it.f; it.f = () => { const G = ac.gl; if (!G) { f0(); return; } const sp = ac.sp, po = ac.pose, fc = ac.face; ac.x += G.x; ac.y += G.y; ac.sp = null; ac.pose = 'walk'; ac.face = G.face; try { f0(); } finally { ac.x -= G.x; ac.y -= G.y; ac.sp = sp; ac.pose = po; ac.face = fc; } }; it.z += ac.gl ? ac.gl.y : 0; }
    return out;
  };
  // ---------- 명찰 (2026.11): 길드의 모험가 머리 위에 [등급 배지] 이름 Lv.N 을 항상 표시 ----------
  const BADGE = {}; // 등급 배지 그림 (처음 쓸 때 불러옴)
  const badgeImg = L => { if (!BADGE[L]) { const im = new Image(); im.src = `assets/ui/hud/badge_${L}.png`; BADGE[L] = im; } return BADGE[L]; };
  // 명찰 설정값 — docs/tools/nameplate_tuner.html 에서 조절한 숫자를 그대로 붙여 넣는 자리
  const NP = {
    lift: -4,        // 머리 위 높이: 클수록 위로 (음수 = 머리 쪽으로 내려감)
    dx: 0,           // 좌우 이동 (px)
    sitDy: 0,        // 앉은 캐릭터만 추가로 위(+)/아래(−) 이동
    h: 30,           // 명찰 높이
    fs: 17,          // 이름 글자 크기
    lfs: 17,         // 레벨 글자 크기
    bs: 24,          // 등급 배지 크기
    bdx: -2, bdy: -2,  // 배지만 따로 이동 (px, +는 오른쪽·아래)
    ndx: -3, ndy: 0,  // 이름만 따로 이동
    ldx: 3, ldy: 0,  // 레벨만 따로 이동
    pad: 10,         // 양 끝 여백
    gap: 6,          // 배지·이름·레벨 사이 간격
    ow: 4,           // 글자 외곽선 굵기
    nameColor: '#fff8e8', lvColor: '#ffd98a', outline: 'rgba(46,32,18,.92)',
    pill: false,     // 알약 배경 사용 여부
    bubbleGap: 16    // 말풍선과 명찰 사이 추가 간격 (명찰이 말풍선을 가리지 않도록 위로)
  };
  D.nameplate = NP;
  const headY = ac => ac.y - (ac.pose === 'sit' ? 135 : 141);   // 서 있을 때 명찰이 머리에 더 붙도록 150 → 141
  const BUFFI = {}; const buffImg = src => { if (!BUFFI[src]) { const im = new Image(); im.src = 'assets/' + src; BUFFI[src] = im; } return BUFFI[src]; };
  // 이름표 아래 체력(빨강) · 마력(파랑) 막대 (7-3 · 6-나 ④-C): 둘 다 가득이면 숨김. 길드 안에서 차오르는 사람은 박자 사이도 부드럽게 채우고(실시간),
  //   옅은 초록 = 다음 2박자 동안 찰 만큼 [조정] · 초록 「+」 = 회복 중. 원정 중 · 부상 중은 차지 않음
  function hpBars(a) {
    const s = D.s, G = root.GuildGame; if (!s || !G || !G.hpFrac || a.hpMax == null) return null;
    let h = G.hpFrac(a), m = a.mpMax > 0 ? G.mpFrac(a) : null;
    if (h >= 0.999 && (m == null || m >= 0.999)) return null;
    const r = a.state === 'town' && a.alive ? (s.cfg.adv.regenPerBeat || 0) * (G.hasDeco && G.hasDeco(s, 'fireplace') ? (s.cfg.deco.hearthRegen || 1) : 1) : 0, bf = D.bf || 0;
    if (r > 0) { h = Math.min(1, h + r * bf); if (m != null) m = Math.min(1, m + r * bf); }
    return { hp: h, mp: m, up: r > 0 ? r * 2 : 0 };
  }
  function drawBars(g, b, cx, y) {
    const W = 60, x = cx - W / 2, one = (v, c, yy, hh) => {
      g.fillStyle = 'rgba(46,32,18,.88)'; g.beginPath(); g.roundRect(x - 1.5, yy - 1.5, W + 3, hh + 3, 3); g.fill();
      g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, yy, W, hh);
      if (b.up && v < 1) { g.fillStyle = 'rgba(225,255,205,.6)'; g.fillRect(x + W * v, yy, W * Math.min(1 - v, b.up), hh); }
      g.fillStyle = c; g.fillRect(x, yy, W * v, hh);
    };
    g.save(); one(b.hp, '#5fd16b', y, 5);   /* 2026-12-03 사용자: 모험가의 체력은 녹색 (미니뷰와 같은 색) */ if (b.mp != null) one(b.mp, '#3f8be0', y + 7, 4);
    if (b.up) { g.font = '700 14px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 3; g.strokeStyle = 'rgba(46,32,18,.9)'; g.strokeText('+', x + W + 4, y + 4); g.fillStyle = '#7be07a'; g.fillText('+', x + W + 4, y + 4); }
    g.restore();
  }
  function plate(g, ac) {
    if (document.body.classList.contains('bookOn')) return 0;   /* 114-5 */
    const a = ac.a; if (!a || a.alive === false) return 0;
    const GRs = (root.GuildGame && root.GuildGame.GR) || ['F', 'E', 'D', 'C', 'B', 'A', 'S'], L = GRs[a.grade] || 'F', im = badgeImg(L);
    const nm = String(a.name), lv = 'Lv.' + (a.lv || 1), bs = NP.bs, pad = NP.pad, gap = NP.gap, H = NP.h;
    const FF = '"MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    g.save(); g.font = `700 ${NP.fs}px ${FF}`;
    const nw = Math.ceil(g.measureText(nm).width); g.font = `700 ${NP.lfs}px ${FF}`; const lw = Math.ceil(g.measureText(lv).width);
    const hb = hpBars(a), bh = hb ? (hb.mp != null ? 13 : 8) : 0;   // 2026-11-27 6-나 ④-C: 체력 · 마력 막대가 있으면 그만큼 명찰을 올림
    const w = pad + bs + gap + nw + gap + lw + pad, x0 = ac.x - w / 2 + NP.dx, yb = headY(ac) - NP.lift - (ac.pose === 'sit' ? NP.sitDy : 0) - bh, y0 = yb - H;
    if (hb) drawBars(g, hb, ac.x + NP.dx, yb + 1);
    ac.plR = { x: x0, y: y0, w, h: H };   // 5-59: 「선물」 단추를 명찰 옆에 붙임
    if (NP.pill) {
      g.shadowColor = 'rgba(40,25,12,.35)'; g.shadowBlur = 5; g.shadowOffsetY = 2;
      g.beginPath(); g.roundRect(x0, y0, w, H, H / 2); g.fillStyle = 'rgba(255,249,232,.94)'; g.fill();
      g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; g.lineWidth = 2; g.strokeStyle = '#6b4527'; g.stroke();
    }
    if (im.complete && im.naturalWidth) { const bw = bs * im.naturalWidth / im.naturalHeight; g.drawImage(im, x0 + pad - 2 + (bs - bw) / 2 + NP.bdx, y0 + (H - bs) / 2 + NP.bdy, bw, bs); }
    g.textBaseline = 'middle'; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = NP.ow; g.strokeStyle = NP.outline;
    const ty = y0 + H / 2 + 1, tx1 = x0 + pad + bs + gap + NP.ndx, tx2 = x0 + pad + bs + gap + nw + gap + NP.ldx;
    const dark = NP.pill;   // 알약 배경을 쓰면 글자는 어두운 색
    g.font = `700 ${NP.fs}px ${FF}`;
    const hv = D.hover === ac.id;   // 2026-11-23 로비 누르기 A안 (사용자 22:30): 마우스를 올린 모험가 이름표를 밝게
    if (hv) { g.shadowColor = 'rgba(255,214,90,.95)'; g.shadowBlur = 10; }
    if (!dark) g.strokeText(nm, tx1, ty + NP.ndy); g.fillStyle = dark ? '#3a2616' : hv ? '#ffe66b' : NP.nameColor; g.fillText(nm, tx1, ty + NP.ndy);
    g.font = `700 ${NP.lfs}px ${FF}`;
    if (!dark) g.strokeText(lv, tx2, ty + NP.ldy); g.fillStyle = dark ? '#9a6228' : hv ? '#ffe66b' : NP.lvColor; g.fillText(lv, tx2, ty + NP.ldy);
    if (hv) { g.shadowColor = 'transparent'; g.shadowBlur = 0; }
    { const B = root.GuildGame && GuildGame.mealBuffOf && root.Director && D.s ? GuildGame.mealBuffOf(D.s, a) : null;   // 2026-11-19 요리 버프 (이번 원정 동안): 명찰 왼쪽 바깥 동그란 요리 그림
      if (B && B.icon) { const im = buffImg(B.icon); if (im.complete && im.naturalWidth) { const r = 13, cx = x0 - r - 3, cy = y0 + H / 2; g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = '#fff3cf'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#d9a64a'; g.stroke(); g.clip(); g.drawImage(im, cx - r + 2, cy - r + 2, r * 2 - 4, r * 2 - 4); g.restore();
          if (ac.bfx != null) { const u = (D.t - ac.bfx) / .9; if (u < 0 || u >= 1) ac.bfx = null; else { const al = u < .15 ? u / .15 : 1 - (u - .15) / .85, R = r + 3 + u * 15; g.save(); g.globalAlpha = al;   /* 225절 라: 버프가 붙는 순간의 작은 반짝임(0.9초 · 한 번) */
            g.lineWidth = 3 * (1 - u) + .5; g.strokeStyle = '#ffe28a'; g.beginPath(); g.arc(cx, cy, R, 0, 6.283); g.stroke();
            for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283 + .5 + u * .6, px = cx + Math.cos(an) * R, py = cy + Math.sin(an) * R; g.fillStyle = i % 2 ? '#ffd75e' : '#fff8e8'; g.beginPath(); for (let j = 0; j < 8; j++) { const rr = (j % 2 ? 2 : 6.5) * (1 - u * .4), aa = j / 8 * 6.283; g.lineTo(px + Math.cos(aa) * rr, py + Math.sin(aa) * rr); } g.fill(); } g.restore(); } } } } }
    let extra = 0;
    const lab = a.sub === 'prep' && a.state === 'town' ? '준비 중' : ac.lab;   // 2026-11-27 6-나 ④-C: 종이를 잡아 두고 떠날 채비를 하는 사람 (5-4 · 7-3 ③)
    if (lab) {   // 상태 문구 (2026-11-12): 명찰 바로 위 작은 글씨
      g.font = `700 14px ${FF}`; g.textAlign = 'center'; g.lineWidth = 3.5; g.strokeStyle = NP.outline;
      const sy = y0 - 9; g.strokeText(lab, ac.x + NP.dx, sy); g.fillStyle = '#f1dfb8'; g.fillText(lab, ac.x + NP.dx, sy); extra = 18;
    }
    { const P = Math.floor(a.pts || 0); if (P > 0) {   // 2026-12-01 화-28: 나눌 점수가 있으면 명찰 오른쪽 위에 금빛 「+4」 [임시]
      const tx = `★+${P}`; g.save(); g.font = `800 14px ${FF}`; const w = g.measureText(tx).width + 12, bx = ac.x + NP.dx + 34, by = y0 - 28 - (lab ? 0 : -14);
      g.fillStyle = '#f2c94c'; g.strokeStyle = '#6b4a10'; g.lineWidth = 2; g.beginPath(); g.roundRect(bx, by, w, 20, 10); g.fill(); g.stroke(); g.fillStyle = '#3a2616'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(tx, bx + 6, by + 10.5); g.restore(); ac.ptR = { x: bx, y: by, w, h: 20 }; } else ac.ptR = null; }
    if (ac.flts && ac.flts.length) {   // 살리기 화-1 7: 떠오르는 글 (2.4초 · 30점 위로 · 끝에 흐려짐)
      ac.flts = ac.flts.filter(f => D.t < f.until);
      for (const f of ac.flts) { if (D.t < f.t0) continue; const u = (D.t - f.t0) / (f.until - f.t0), al = u < 0.15 ? u / 0.15 : u > 0.75 ? (1 - u) / 0.25 : 1;
        g.save(); g.globalAlpha = Math.max(0, Math.min(1, al)); g.font = `900 ${f.k === 'lv' ? 22 : 18}px ${FF}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineWidth = 5; g.lineJoin = 'round';
        const fx = ac.x + NP.dx, fy = y0 - 40 - (lab ? 0 : -14) - u * 30; g.strokeStyle = f.k === 'lv' ? '#5a3a08' : '#1e4a14'; g.strokeText(f.text, fx, fy); g.fillStyle = f.k === 'lv' ? '#ffd75e' : '#b8f08a'; g.fillText(f.text, fx, fy); g.restore(); } }
    g.restore(); return (headY(ac) - y0) + 8 + NP.bubbleGap + extra;   // 말풍선 꼬리 끝이 명찰 위 8px 에 오도록
  }
  // 감정 아이콘 (2026-11-18 확정, js/emote.js): 모험가 중심(발과 머리의 가운데) 기준 Emote.POS 자리에 얼굴 말풍선. 명찰과 따로 그림
  function emote(g, ac) {
    const e = ac.emo; if (!e || D.t > e.until) { ac.emo = null; return; }
    if (!root.Emote || !Emote.draw) return;
    const P = Emote.POS, cy = (ac.y + headY(ac)) / 2;
    Emote.draw(g, e.k, ac.x + P.dx, cy + P.dy, D.t - e.t0, e.until - D.t);
  }
  // 리나 응대 진행 막대 (2026-11-12): 응대받는 모험가 머리(명찰) 위에 노란 막대가 0 → 가득 차면 응대 끝. 모험가 막대(게이지 노랑)와 같은 색
  function serveBar(g, ac, up) {
    const j = Lina.job; if (!j || j.who !== ac.id || !j.started) return 0;
    const p = Math.max(0, Math.min(1, (j.t || 0) / (j.dur || 1.5))), W = 64, H = 7, x = ac.x - W / 2, y = headY(ac) - up - H + 4;
    g.save(); g.fillStyle = 'rgba(46,32,18,.85)'; g.beginPath(); g.roundRect(x - 2, y - 2, W + 4, H + 4, 4); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, W, H);
    g.fillStyle = '#f2c94c'; g.fillRect(x, y, W * p, H); g.restore();
    return H + 8;
  }
  // 2026-12-07 5-59 (결정 42-120): 로비의 모험가를 누르면 명찰 오른쪽에 작은 「선물」 단추가 GB_T초 떠 있음 [임시 — 길이 · 모양] — 누르면 선물하기 창(그 사람이 골라진 채)
  const GB_T = 6, GB_IM = (() => { const im = new Image(); im.src = 'assets/icons/item_gift_basket.png'; return im; })();
  function giftBtn(g, ac) {
    if (!(ac.gb > D.t) || !ac.plR || !ac.a || ac.a.state !== 'town') { ac.gbR = null; return; }
    const P = ac.plR, h = Math.max(26, P.h), FF = '"MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    g.save(); g.font = `700 15px ${FF}`; const tw = Math.ceil(g.measureText('선물').width), w = 6 + 20 + 4 + tw + 10, x = P.x + P.w + 6, y = P.y + (P.h - h) / 2;
    const left = ac.gb - D.t, al = left < 0.4 ? left / 0.4 : 1; g.globalAlpha = al;
    g.shadowColor = 'rgba(40,25,12,.4)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.beginPath(); g.roundRect(x, y, w, h, h / 2);
    g.fillStyle = D.hoverGb === ac.id ? '#ffe08a' : '#ffd25e'; g.fill(); g.shadowColor = 'transparent'; g.lineWidth = 2; g.strokeStyle = '#8a4f1c'; g.stroke();
    if (GB_IM.complete && GB_IM.naturalWidth) g.drawImage(GB_IM, x + 6, y + (h - 20) / 2, 20, 20);
    g.fillStyle = '#4a2a10'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('선물', x + 30, y + h / 2 + 1);
    g.restore(); ac.gbR = { x, y, w, h };
  }
  D.bubbles = function (g) {
    const bk = document.body.classList.contains('bookOn');   /* 153절 (42-479 · K-51 · 개발 2호 10-48): 책이 열린 동안은 머리 위 말풍선을 그리지 않음 — 책의 왼쪽 밖으로 비쳤음. 닫으면 남은 말풍선부터 이어 보임(시간은 그대로 흐름) · 명찰 · 감정 아이콘은 그대로 */
    const pend = [];
    for (const ac of D.actors.values()) {
      if (ac.off) continue;
      const G = ac.gl; if (G) { ac.x += G.x; ac.y += G.y; }
      if (ac.emo) emote(g, ac);   // 감정 아이콘 (2026-11-18): 명찰(이름 · 레벨) 뒤에 깔리게 먼저 그림
      let up = plate(g, ac);   // 명찰이 있으면 말풍선은 그 위로
      giftBtn(g, ac);   // 5-59
      up += serveBar(g, ac, up);   // 리나에게 응대받는 중이면 명찰 위에 노란 진행 막대
      if (ac.bubble && !bk) pend.push({ x: ac.x, y: headY(ac) - up, text: ac.bubble.text, age: D.t - (ac.bubble.t0 == null ? D.t - 1 : ac.bubble.t0), rem: ac.bubble.until - D.t });
      if (G) { ac.x -= G.x; ac.y -= G.y; }
    }
    // 2026-11-20 말풍선 겹침 (저녁 인수인계 2장 2번): 리나 말풍선을 먼저 자리 잡고, 모험가 말풍선은 아래(화면 앞)에 있는 것부터 겹치면 위로 올림 (최대 3칸)
    const placed = [];
    if (Lina.bubble && !bk) { const r = bubbleRect(g, Lina.x, Lina.feet - 150, Lina.bubble.text); placed.push(r); }
    pend.sort((p, q) => q.y - p.y);
    for (const b of pend) {
      let lift = 0;
      for (let k = 0; k < 3; k++) { const r = bubbleRect(g, b.x, b.y - lift, b.text), hit = placed.find(o => r.bx < o.bx + o.w + 4 && o.bx < r.bx + r.w + 4 && r.by < o.by + o.h + 4 && o.by < r.by + r.h + 4); if (!hit) break; lift += (r.by + r.h + 6) - hit.by; }
      placed.push(bubbleRect(g, b.x, b.y - lift, b.text)); bubble(g, b.x, b.y - lift, b.text, false, b.age, b.rem);
    }
    if (Lina.bubble && !bk) bubble(g, Lina.x, Lina.feet - 150, Lina.bubble.text, true, Lina.t - (Lina.bubble.t0 == null ? Lina.t - 1 : Lina.bubble.t0), Lina.bubble.until - Lina.t);
  };
  function bubbleRect(g, x, y, text) { g.save(); g.font = `700 26px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`; const w = Math.max(72, Math.ceil(g.measureText(text).width) + 48), h = 54; g.restore(); return { bx: Math.max(12, Math.min(1908 - w, x - 34)), by: y - 22 - h, w, h }; }   // bubble()와 같은 크기 (S.fs 26 · px 24 · h 54 · tx 34 · th 22)
  // 말풍선 (2026.11 개편 · B안): 왼쪽 아래 꼬리가 달린 사각 말풍선. 갈색 테두리 + 밝은 종이색 바탕 + 굵은 글씨.
  // (x, y) = 꼬리 끝(캐릭터 머리 위). age: 뜬 지 몇 초(커지며 등장), remain: 사라질 때까지 남은 초(끝 0.25초는 투명해짐), left: 사용 안 함
  // 예전 모양(꼬리 없는 둥근 상자 + 금색 안쪽 선)은 bubbleOld 로 보관
  function bubble(g, x, y, text, left, age, remain) {
    const S = { fs: 26, px: 24, h: 54, r: 12, lw: 3, tw: 26, th: 22, tx: 34, line: '#6b4527', fill: '#fffaf0', ink: '#3a2616' };
    g.save();
    g.font = `700 ${S.fs}px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`;
    const w = Math.max(72, Math.ceil(g.measureText(text).width) + S.px * 2), h = S.h;
    const bx = Math.max(12, Math.min(1908 - w, x - S.tx)), by = y - S.th - h;
    const tx = Math.max(S.r + 4, Math.min(w - S.r - S.tw - 4, x - bx));   // 화면 가장자리에서도 꼬리가 상자 안쪽에 붙음
    // 등장: 꼬리 끝을 기준으로 0.6→1배 (살짝 튕김), 퇴장: 투명
    const a = Math.min(1, Math.max(0, age) / 0.18), k = a >= 1 ? 1 : 1 + 1.7 * Math.pow(a - 1, 3) + 0.7 * Math.pow(a - 1, 2), sc = 0.6 + 0.4 * Math.max(0, Math.min(1.08, k));
    g.globalAlpha *= Math.min(1, a * 1.4, Math.max(0, remain) / 0.25);
    g.translate(x, y); g.scale(sc, sc); g.translate(-x, -y);
    const body = new Path2D(); body.roundRect(bx, by, w, h, S.r);
    const tail = new Path2D(); tail.moveTo(bx + tx - S.tw * 0.2, by + h - 1); tail.lineTo(x, y); tail.lineTo(bx + tx + S.tw, by + h - 1); tail.closePath();
    g.lineJoin = 'round'; g.lineWidth = S.lw * 2; g.strokeStyle = S.line;
    g.shadowColor = 'rgba(40,25,12,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 3;
    g.stroke(body); g.stroke(tail);
    g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
    g.fillStyle = S.fill; g.fill(body); g.fill(tail);
    g.beginPath(); g.moveTo(bx + tx - S.tw * 0.2 + 1, by + h - S.lw - 1); g.lineTo(bx + tx + S.tw - 1, by + h - S.lw - 1); g.lineTo(bx + tx + S.tw - 1, by + h + 2); g.lineTo(bx + tx - S.tw * 0.2 + 1, by + h + 2); g.fill(); // 꼬리 이음매
    g.fillStyle = S.ink; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, bx + w / 2, by + h / 2 + 1);
    g.restore();
  }
  D.drawBubble = bubble;   // 마을(town.js)에서도 같은 말풍선을 쓴다
  // [보관] 예전 말풍선 (되돌릴 때 주석 해제)
  // function bubbleOld(g, x, y, text, left, age, remain) {
  //   g.save();
  //   g.font = '600 24px "MaruBuri", "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
  //   const padX = 22, w = Math.max(64, Math.ceil(g.measureText(text).width) + padX * 2), h = 50, r = 20;
  //   const bx = Math.max(12, Math.min(1908 - w, x - w / 2)), by = y - h - 6;
  //   const tipx = bx + w / 2, tipy = by + h; // 등장할 때 크기 변화의 기준점(상자 아래 가운데)
  //   // 등장: 꼬리 끝을 기준으로 0.6→1배 (살짝 튕김), 퇴장: 투명
  //   const a = Math.min(1, Math.max(0, age) / 0.18), k = a >= 1 ? 1 : 1 + 1.7 * Math.pow(a - 1, 3) + 0.7 * Math.pow(a - 1, 2), sc = 0.6 + 0.4 * Math.max(0, Math.min(1.08, k));
  //   g.globalAlpha *= Math.min(1, a * 1.4, Math.max(0, remain) / 0.25);
  //   g.translate(tipx, tipy); g.scale(sc, sc); g.translate(-tipx, -tipy);
  //   const body = (ins) => { const p = new Path2D(); p.roundRect(bx + ins, by + ins, w - ins * 2, h - ins * 2, Math.max(2, r - ins)); return p; };
  //   const outer = body(0);
  //   g.shadowColor = 'rgba(58,38,24,.30)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
  //   const gr = g.createLinearGradient(0, by, 0, by + h); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(1, '#f3e2bf');
  //   g.fillStyle = gr; g.fill(outer);
  //   g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0;
  //   g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#7a5434'; g.stroke(outer);
  //   g.save(); g.clip(outer); g.lineWidth = 1.5; g.strokeStyle = 'rgba(224,168,66,.9)'; g.stroke(body(5)); g.restore(); // 안쪽 금색 선
  //   g.fillStyle = '#3b2a1e'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, bx + w / 2, by + h / 2 + 1);
  //   g.restore();
  // }
  root.Director = D;
})(this);
