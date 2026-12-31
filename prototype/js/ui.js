/* 화면 틀과 대화 (2-B)
   M2-9  겹침 UI: 네 모서리(상태 · 배속/메뉴 · 개발 · 기능 버튼) + 알림 + 공통 팝업 틀
   M2-10 팝업: 게시판(칸 배분 · 의뢰 · 나가 있는 파티) · 장부 · 모험가 · 시설 · 식당 · 기록 — 1차 기능을 옮김
   M2-11 리나 대화: 표정 6종 전환, 글자 타이핑, 월간 보고·등급 승급·첫 인사 */
(function (root) {
  'use strict';
  const Gm = root.GuildGame, GR = Gm.GR;
  const fmt = n => Math.round(n).toLocaleString();
  // 2026-11-16 상단 HUD 오버 설명: 브라우저 기본 풍선(title) 대신 모험가 성향 쪽지와 같은 크림색 카드
  // 길드 승급 조건 (design_v0.1.md 승급 표). F → E만 게임에 있음(리퀘스트 10번 + 침공, 2026-11-16 결정 · 11-19 8 → 10번) — 나머지는 아직이라 문구 끝에 밝힘 (working_rules 7: 구현 전 효과는 표시)
  const GUILD_UP = ['리퀘스트를 10번 들어주면 메인 퀘스트(침공)가 와요.\n침공을 막으면 E급으로 올라가요.', '보스급 의뢰 3건을 해내고 모험가 관리소를 지은 뒤,\n침공을 막으면 D급으로 올라가요.', '보스급 의뢰 3건을 해내고 훈련장을 지은 뒤,\n침공을 막으면 C급으로 올라가요.', '보스급 의뢰 4건을 해내고 의무실을 지은 뒤,\n침공을 막으면 B급으로 올라가요.',
    '보스급 의뢰 4건을 해내고 해체장을 지은 뒤,\n침공을 막으면 A급으로 올라가요.', '보스급 의뢰 5건, 명예의 전당, S급 후보 2명을 갖추고\n침공을 막으면 S급으로 올라가요.'].map((t, i) => i === 0 ? t : t + '\n(이 승급은 아직 게임에 적용되지 않았어요)').concat(['가장 높은 등급이에요.']);
  const TRUST_TXT = ['들어오는 의뢰가 크게 줄고, 보상과 경험치도 줄어요.', '들어오는 의뢰가 줄고, 보상과 경험치가 조금 줄어요.', '들어오는 의뢰와 보상·경험치 모두 평소와 같아요.', '들어오는 의뢰가 늘고, 보상과 경험치가 조금 늘어요.', '들어오는 의뢰가 크게 늘고, 보상과 경험치도 늘어요.'];   // 2026-11-16 14:06 존댓말로
  function hudTip(el, txt) { if (!el) return; el.removeAttribute('title'); el.classList.add('has-htip'); let t = el.querySelector(':scope > .htip'); if (!t) { t = document.createElement('i'); t.className = 'htip'; el.appendChild(t); } if (t.textContent !== txt) t.textContent = txt; }
  const badge = g => `<i class="ux-grade" style="background-image:url(assets/ui/hud/badge_${GR[g]}.png)" title="${GR[g]}급"></i>`;   // HUD 등급 배지 (시설·음식·전직 제안 공통)
  const UI = {};
  let s, stage, q, popup = null, openAdv = null, hooks = {};

  UI.init = function (st, state, h) {
    stage = st; s = state; hooks = h || {};
    stage.ui.innerHTML = document.getElementById('uiTpl').innerHTML;
    q = sel => stage.ui.querySelector(sel);
    // 배속
    const uSp = v => (hooks.userSpeed || hooks.setSpeed)(v);   // 5-65 (P-18): 사람이 누른 배속은 main.js의 userSpeed로(튜토리얼이 시간을 세운 동안은 기억만)
    stage.ui.querySelectorAll('[data-speed]').forEach(b => b.onclick = () => uSp(+b.dataset.speed));
    q('#ppBtn').onclick = () => uSp(hooks.userSpeed ? 'tg' : curSp > 0 ? 0 : lastSp);
    // 기능 버튼 → 팝업
    stage.ui.querySelectorAll('[data-pop]').forEach(b => b.onclick = () => b.dataset.pop === 'gift' ? UI.openGift(null) : UI.open(b.dataset.pop));   // 5-59: 아래 메뉴의 「선물하기」는 골라 둔 사람 없이
    { const gb = q('#goalBox'); if (gb) gb.onclick = e => { { const w = e && e.target.closest && e.target.closest('.goal-w'); if (w) { UI.goalWarnGo(w); return; } }   // 5-64 ②: 경고 줄은 그곳을 엶 · 나머지는 지금처럼 리퀘스트 장
      if (root.Tutorial && root.Tutorial.active && root.Tutorial.active()) return; if (s.tut && s.tut.v2 && !s.tut.base) return; UI.open('req'); }; }   // 5-58: 두 묶음 판의 두 달 동안은 목표 칸이 튜토리얼의 것   // 목표 안내판 → 리퀘스트 장
    lbInit(); lkInit();
    q('#popClose').onclick = UI.close;
    q('#popBack').onclick = e => { if (e.target.id === 'popBack') UI.closeFx(); };
    // 메뉴
    // 하단 HUD 묶음(경영·옵션)은 마우스를 올리면 열림. 준비 중인 항목은 안내만
    stage.ui.querySelectorAll('[data-act]').forEach(b => b.onclick = () => (b.dataset.act === 'town' && lkSeen('town'), b.dataset.act === 'town' && hooks.town) ? (root.Town && root.Town.active ? root.Town.close() : hooks.town()) : toast(b.dataset.act === 'town' ? '마을 화면은 준비 중입니다.' : '요리하기는 준비 중입니다.', 'info'));
    const shut = () => q('#menu').classList.remove('open');
    q('#mSave').onclick = () => { shut(); hooks.save(); toast('게임을 저장했습니다.', 'info'); };
    q('#mLoad').onclick = () => { shut(); hooks.load(); };
    q('#mReport').onclick = e => { UI.autoReport = !UI.autoReport; if (root.Snd) root.Snd.set('report', UI.autoReport); e.currentTarget.querySelector('i').textContent = UI.autoReport ? '켬' : '끔'; e.currentTarget.classList.toggle('off', !UI.autoReport); }; // 끔이면 아이콘에 붉은 X
    // 개발
    q('#bPromo').onclick = () => UI.open('promo');
    q('#devToggle').onclick = () => q('#dev').classList.toggle('open');
    q('#dVerify').onclick = () => UI.open('verify');
    // 대화창
    q('#dlg').onclick = UI.advance;
    root.addEventListener('keydown', e => {
      if (e.key === 'Escape') { if (popup) UI.closeFx(); }
      if ((e.key === ' ' || e.key === 'Enter') && Dlg.open && !popup) { e.preventDefault(); if (!e.repeat) UI.advance(); }   // 꾹 누르고 있어도 한 줄씩
    });
    UI.autoReport = root.Snd ? !!root.Snd.opt.report : true;
    pmEls();   // 로비 롤오버·물건 메뉴·배치 모드 요소를 처음부터 붙임 (2026-11-12)
  };
  UI.setState = st => { rqHide.clear(); if (advAc) pmMenuClose();   /* 118-4: 메뉴를 띄운 채 불러오면 — 멈춘 사람과 선 시간을 남기지 않음 */
    s = st; talkEndQ.length = 0; UI.trSeenAll && UI.trSeenAll(st); for (const e of ((st || {}).attachUp || [])) attSeen.add(e); openAdv = null; rareSaid = st && st.rare ? st.rare.n : null; };
  const PAUSE_SVG = '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor"/></svg>', PLAY_SVG = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z" fill="currentColor"/></svg>';
  let curSp = 1, lastSp = 1; // 일시정지 버튼: 멈추면 직전 배속을 기억했다가 재생 때 되돌림
  UI.setSpeed = v => {
    curSp = v; if (v > 0) lastSp = v;
    stage.ui.querySelectorAll('[data-speed]').forEach(x => x.classList.toggle('on', +x.dataset.speed === v));
    const pp = q('#ppBtn'); if (pp) { pp.innerHTML = v === 0 ? PLAY_SVG : PAUSE_SVG; pp.classList.toggle('paused', v === 0); pp.title = v === 0 ? '재생 (스페이스)' : '일시정지 (스페이스)'; }
  };
  /* 139절 6 (VN-29): 배속을 알림 — ① 사람이 바꾼 순간 화면 가운데에 잠깐 ② 배속 단추 밑의 띠에 지금의 상태를 늘 [출발값] */
  const spdName = v => v > 0 ? `${v}배속` : '일시정지';
  UI.speedNote = v => { let el = q('#spdNote'); if (!el) { el = document.createElement('div'); el.id = 'spdNote'; stage.ui.appendChild(el); } el.textContent = spdName(v); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 800); spdState(); };
  function spdState() { let el = q('#spdState'); if (!el) { el = document.createElement('div'); el.id = 'spdState'; stage.ui.appendChild(el); } const t = spdName(curSp); if (el.textContent !== t) el.textContent = t; }
  { const f = UI.setSpeed; UI.setSpeed = v => { f(v); spdState(); }; }
  /* 216절 가 (V-64): 시계를 세우는 창 · 메뉴(책 · 이름 창 · 머리 위 메뉴 · 놓기 · 던전 대화 · 계약 결산 · 승급)의 한 묶음 — 맨 먼저 세울 때의 배속을 한 번만 기억하고, 모두 닫히면 그 배속으로.
     전에는 저마다 「띄우기 전의 배속」을 적어, 겹쳐 뜨면 뒤의 것이 0을 적고 닫힐 때 0으로 되돌렸음 · 세운 동안 사람이 배속을 바꿨으면 그 배속을 씀 */
  const clkBy = new Set(); let clkSp = 0;
  const clkStop = k => { if (!clkBy.size || curSp > 0) clkSp = curSp; clkBy.add(k); if (curSp) hooks.setSpeed && hooks.setSpeed(0); };
  const clkGo = k => { if (!clkBy.delete(k) || clkBy.size) return; if (!curSp && clkSp) hooks.setSpeed && hooks.setSpeed(clkSp); };
  /* 221절 마 (V-65): 세워 둔 동안 사람이 누른 배속(v) · 일시정지 뒤집기('tg')를 기억만 함 — 닫힌 뒤의 배속을 돌려줌. 안내가 시간을 세운 동안(t.pause)은 안내의 기억(t.sp)에, 안내가 풀리기를 기다리는 중(t.resume)이면 그 약속을 갈음 */
  UI.clkWant = v => { const t = s && s.tut; if (t && t.pause) { if (v > 0) { t.sp = v; if (clkSp) clkSp = v; } return v > 0 ? v : null; }
    const now = t && t.resume ? (t.sp > 0 ? t.sp : 1) : clkSp; clkSp = v === 'tg' ? (now > 0 ? 0 : lastSp) : v; if (clkSp > 0) lastSp = clkSp; if (t) t.resume = false; return clkSp; };
  UI.advMenuOff = () => { if (advAc) pmMenuClose(); };
  UI.clkHeld = () => clkBy.size > 0; UI.clkSp = () => clkBy.size ? clkSp : 0;   // 튜토리얼 · 침공이 읽음: 창이 시계를 세워 둔 동안의 「세우기 전의 배속」

  // ---------- 상태 표시 ----------
  let rareSaid = null; const attSeen = new WeakSet();   // 화-26: 이미 알린 칸
  const rareHere = () => !!(s && s.rare && s.rare.here);   // 2026-12-01 화-5
  function carBadge() {   // 하단 경영 메뉴: 상단이 머무는 동안 '상단' 항목, 아직 안 열어 봤으면 빨간 점
    const b = document.getElementById('mCarBtn'), mg = document.getElementById('mgBtn'); if (!b || !s) return; const here = Gm.carOn(s) ? Gm.carHere(s) : [], rh = rareHere(), key = here.map(c => c.id + ':' + s.car[c.id].until).concat(rh ? ['rare:' + s.rare.until] : []).join(',');   // 화-5: 희귀 상단도 같은 길
    b.hidden = !here.length && !rh; const red = !!key && key !== carSeen; b.classList.toggle('rdot', red); if (mg) mg.classList.toggle('rdot', red); }
  // ---------- 메뉴 잠금 (2026-11-23 설계 docs/design/메뉴_잠금_설계.md · 사용자 확정: 안 열린 칸은 모두 회색 + 자물쇠) ----------
  // 처음부터 열림: 의뢰 · 모험가 · 설정. 나머지는 튜토리얼 단계 대화가 끝날 때(시설 FT0004 · 음식 FT0008 · 리퀘스트 FT0006 집무실 뒤) · 첫 달 장부(경영) · 튜토리얼 뒤 첫 장부(마을)에 열림
  // 튜토리얼 없는 판(예전 저장 · 자동 플레이 · 관문 1)은 처음부터 모두 열림. 저장: s.menuOpen{칸: 연 주} · s.menuSeen{칸: 1}(NEW를 뗀 칸)
  const MLK = {
    fac: { ch: 'fac', sel: '[data-pop="fac"]', tip: '테이블 세트를 놓을 차례가 되면 열려요', hi: '마스터, 시설 장이 열렸어요! 테이블을 놓아 볼까요?' },
    meals: { ch: 'food', sel: '[data-pop="meals"]', tip: '첫 손님을 맞을 준비가 되면 열려요', hi: '음식 장이 열렸어요! 요리를 만들어 메뉴판에 올려 봐요.' },
    req: { ch: 'req', sel: '[data-pop="req"]', tip: '마을 사람들이 길드를 찾아오면 열려요', hi: '리퀘스트 장이 열렸어요! 마을 사람들의 부탁이 여기로 모여요.' },
    mgmt: { ch: 'mgmt', sel: '#mgBtn', tip: '첫 달이 지나면 장부가 열려요', hi: '경영 장이 열렸어요! 이번 달 장부를 같이 볼까요?' },
    town: { ch: null, sel: '[data-act="town"]', tip: '길드가 자리를 잡으면 마을을 둘러볼 수 있어요', hi: '이제 마을을 둘러볼 수 있어요! 아래 「마을」을 눌러 보세요.' }
  };
  const MLK_STEP = ['FT0001', 'FT0002', 'FT0003', 'FT0004', 'FT0005', 'FT0008', 'FT0009', 'FT0006'];
  const lkOn = () => !!(s && s.tut && s.tut.on);
  const lkOpen = k => !lkOn() || !!(s.menuOpen && s.menuOpen[k] != null);
  const lkOfCh = ch => Object.keys(MLK).find(k => MLK[k].ch === ch) || null;
  const lkOfPop = name => { const c = chapterOf(name); return c ? lkOfCh(c.id) : null; };
  const lkQ = []; let lkBusy = 0;
  function lkSync() {   // 불러오기 · 예전 저장: 이미 지난 단계의 칸은 연출 없이 엶 + 모양 반영
    if (!s || !stage) return;
    if (lkOn()) {
      const M = s.menuOpen = s.menuOpen || {}, t = s.tut, i = t.base ? 99 : MLK_STEP.indexOf(t.step), quiet = k => { if (M[k] == null) M[k] = s.week; };
      if (t.base || i > 3 || (i === 3 && t.ph !== 'talk')) quiet('fac');
      if (t.base || i > 5 || (i === 5 && t.ph !== 'talk')) quiet('meals');
      if (t.base || (t.step === 'FT0006' && (t.ph === 'nom' || t.nomGo))) quiet('req');
      if (t.base && s.week >= 5) { quiet('mgmt'); quiet('town'); }
    }
    const seen = s.menuSeen = s.menuSeen || {};
    for (const k in MLK) { const el = q(MLK[k].sel); if (!el) continue; el.classList.toggle('lk', !lkOpen(k)); if (!lkOn() || seen[k]) el.classList.remove('nw');
      const bm = MLK[k].ch && q(`#bookMarks [data-ch="${MLK[k].ch}"]`); if (bm) bm.classList.toggle('lk', !lkOpen(k)); }
  }
  UI.menuOpen = k => lkOpen(k);
  UI.menuUnlock = function (k) {   // tutorial.js · 장부에서 부름: 바로 열고(누를 수 있게), 연출은 대화 · 책이 끝난 뒤
    if (!MLK[k] || lkOpen(k)) return; (s.menuOpen = s.menuOpen || {})[k] = s.week; lkSync(); if (lkTipEl) lkTipEl.classList.remove('on');
    const el = q(MLK[k].sel); if (el) el.classList.add('nw'); lkQ.push(k);
  };
  function lkFx() {   // UI.update 에서: 열리는 연출 하나씩 (빛 번짐 4장 0.25초씩 · 리나 말풍선 4초)
    if (!lkQ.length || lkBusy > performance.now() || popup || UI.dlgBusy()) return;
    const k = lkQ.shift(), el = q(MLK[k].sel); lkBusy = performance.now() + 1600; if (!el) return;
    const fx = document.createElement('img'); fx.className = 'lkfx'; fx.alt = ''; el.appendChild(fx); el.classList.add('lkin');
    [0, 1, 2, 3].forEach(i => setTimeout(() => { fx.src = `assets/ui/hud/unlock_burst_${i}.png`; }, i * 250)); setTimeout(() => { fx.remove(); el.classList.remove('lkin'); }, 1000);
    if (root.Lina && root.Lina.say) root.Lina.say(MLK[k].hi, 4);
  }
  function lkSeen(k) { if (!k || !s) return; (s.menuSeen = s.menuSeen || {})[k] = 1; const el = q(MLK[k].sel); if (el) el.classList.remove('nw'); }
  let lkTipEl = null, lkTipT = 0;
  function lkTip(el, k) {   // 잠긴 칸을 누르면: 0.3초 흔들림 + 조건 말풍선 2.5초 (게임은 멈추지 않음)
    el.classList.remove('lkshake'); void el.offsetWidth; el.classList.add('lkshake');
    if (!lkTipEl) { lkTipEl = document.createElement('div'); lkTipEl.id = 'lkTip'; }
    if (!lkTipEl.isConnected) stage.ui.appendChild(lkTipEl);
    lkTipEl.innerHTML = `<b><img src="assets/ui/hud/lock_badge.png" alt="">${esc((el.textContent || '').replace(/\d+/g, '').trim())} · 잠김</b><span>${esc(MLK[k].tip)}</span>`;
    const u = stage.ui.getBoundingClientRect(), r = el.getBoundingClientRect(), sc = u.width / 1920 || 1, inBook = !!el.closest('#bookMarks');
    lkTipEl.classList.toggle('side', inBook); lkTipEl.classList.add('on');
    const w = lkTipEl.offsetWidth, h = lkTipEl.offsetHeight;
    let x = inBook ? (r.right - u.left) / sc + 14 : (r.left + r.width / 2 - u.left) / sc - w / 2, y = inBook ? (r.top + r.height / 2 - u.top) / sc - h / 2 : (r.top - u.top) / sc - h - 16;
    x = Math.max(12, Math.min(1920 - w - 12, x)); lkTipEl.style.left = x + 'px'; lkTipEl.style.top = y + 'px';
    if (!inBook) lkTipEl.style.setProperty('--ax', ((r.left + r.width / 2 - u.left) / sc - x) + 'px');
    clearTimeout(lkTipT); lkTipT = setTimeout(() => lkTipEl.classList.remove('on'), 2500);
  }
  function lkInit() {
    stage.ui.addEventListener('click', e => {
      const el = e.target.closest && e.target.closest('.lk'); if (!el) return;
      const k = Object.keys(MLK).find(x => el.matches(MLK[x].sel) || (MLK[x].ch && el.matches(`[data-ch="${MLK[x].ch}"]`))); if (!k) return;
      e.stopPropagation(); e.preventDefault(); lkTip(el, k);
    }, true);
    lkSync();
  }
  // ---------- 리나 옆 남은 음식 (2026-11-23 3차 13번 B안, 사용자 확정): 접수대 위 작은 칩 = 요리 아이콘 × 남은 그릇. 0이면 「음식 없음」, 누르면 음식 장 ----------
  // ---------- 마을 인구 팻말 (2026-11-24 사용자 「좋아」 · 시안 docs/design/mockups/pop_1124 시안 6): 마을 화면 오른쪽 위 · 인구 · 다음 단계 막대 · 집 부족 · 늘면 +N ----------
  let popEl = null, popKey = '', popLast = null;
  const POP_STAGE = ['개척촌', '마을', '읍', '도시', '성채 도시'];
  function popPlq() {
    if (!s || !stage) return;
    const on = !!(root.Town && root.Town.active);
    if (!popEl) { popEl = document.createElement('div'); popEl.id = 'hudPop'; stage.ui.appendChild(popEl); }
    if (!popEl.isConnected) stage.ui.appendChild(popEl);
    popEl.hidden = !on; if (!on) { popLast = null; return; }
    const pop = Math.round(s.pop || 0), ST = (s.cfg.town && s.cfg.town.stages) || [300, 1000, 2000, 3500];
    let k = 0; while (k < ST.length && pop >= ST[k]) k++;
    const lo = k ? ST[k - 1] : 0, hi = ST[k], pc = hi ? Math.max(0, Math.min(100, (pop - lo) / (hi - lo) * 100)) : 100, full = !!s.housingFull;
    const NI = Gm.newcomerInfo && (s.cfg.adv || {}).byPop ? Gm.newcomerInfo(s) : null;   // 화-31
    const key = pop + '|' + k + '|' + full + '|' + (NI ? NI.need + '|' + pctOf(NI.expRate) : ''); if (key === popKey) return; popKey = key;
    popEl.classList.toggle('full', full);
    popEl.innerHTML = `<i class="pm"></i><i class="pl"></i><i class="pr"></i><div class="in"><div class="r1"><img src="assets/ui/hud/icon_pop.png" alt=""><span><span class="lb">마을 인구</span><b>${fmt(pop)}</b><small> 명</small></span></div><i class="sep"></i><div class="c2"><div class="r3"><span class="st0">${POP_STAGE[k] || POP_STAGE[0]}</span>${full ? '<span class="ng">집이 부족해요</span>' : hi ? ` <b>${POP_STAGE[k + 1]}</b>까지 ${fmt(hi - pop)}명` : ' 가장 큰 마을'}</div><div class="pb"><i style="width:${pc.toFixed(1)}%"></i></div></div></div>`;
    /* 152절 (42-478 · 시안 v7_1218/V7_1221_hudpop_1_4.png ④): 판은 한 줄(인구 · 가름 줄 · 「[단계] → 다음까지 n명」 위 · 막대 아래) — 「다음 신입까지 n명 · 경험자 n% [임시]」(전의 넷째 줄 .r4)는 판에서 빼고 판에 올리면 게임의 풍선(#gTip)에. 집이 부족할 때의 설명(전의 title)도 같은 풍선의 첫 줄로 */
    const tt = [full ? `인구 ${fmt(pop)}명에서 멈춤 · 민가가 고쳐 지어지거나 마을 단계가 오르면 다시 늘어요` : '', NI ? `${NI.need ? `다음 신입까지 ${fmt(NI.need)}명` : '다음 주에 신입이 와요'} · 경험자 ${pctOf(NI.expRate)}% [임시]` : ''].filter(Boolean).join('\n');
    popEl.removeAttribute('title'); if (tt) popEl.setAttribute('data-tt', tt); else popEl.removeAttribute('data-tt');
    popEl.dataset.ttAt = 'below'; popEl.dataset.ttR = '18';   /* 154절 가 (42-482 ③): 글은 「→」를 빼고(「[마을] 읍까지 n명」 · 「[성채 도시] 가장 큰 마을」) · 둘째 덩어리 폭 200 · 풍선은 판 아래 6 · 오른쪽 끝은 판의 종이 끝(판 오른쪽에서 18 안 · 시안에서 잼) */
    if (popLast != null && pop > popLast) { const f = document.createElement('i'), b = popEl.querySelector('.r1 b'); f.className = 'gfx up'; f.textContent = '+' + fmt(pop - popLast);
      if (b) { f.style.left = (b.offsetLeft + b.offsetWidth / 2 + 30) + 'px'; f.style.top = (b.offsetTop + 10) + 'px'; } popEl.appendChild(f); setTimeout(() => f.remove(), 1300); }
    popLast = pop;
  }
  let foodEl = null, foodKey = '';
  const FOOD_EMPTY = '<svg class="fe" viewBox="0 0 32 32" aria-hidden="true"><ellipse cx="16" cy="18" rx="14" ry="8" fill="#e9dcc3" stroke="#8a6a46" stroke-width="2"/><ellipse cx="16" cy="17" rx="8" ry="4" fill="none" stroke="#b49b78" stroke-width="1.5"/></svg>';   // 빈 접시 (11-24 시안 A, 사용자 「그릇은 지금도 이미지 좋으니까 좋다」)
  function foodChip() {
    if (!s || !stage || !root.Lina || !root.Lina.headPos) return;
    if (!foodEl) { foodEl = document.createElement('button'); foodEl.id = 'foodChip'; foodEl.title = '남은 음식 (누르면 음식 장)'; foodEl.onclick = () => UI.open('meals'); }
    if (!foodEl.isConnected) stage.ui.appendChild(foodEl);
    const known = s.dishes && Object.keys(s.dishes).length, off = !known || (root.Town && root.Town.active) || (UI.menuOpen && !UI.menuOpen('meals'));
    const B = s.bowls || {}, list = off ? [] : Gm.DISH.filter(d => s.dishes[d.name]).map(d => [d, (B[d.name] || []).reduce((t, b) => t + (b.n > 0 ? b.n : 0), 0)]).filter(x => x[1] > 0);
    const key = off ? 'off' : list.map(([d, n]) => d.name + n).join('|') || 'none'; if (key === foodKey) return; foodKey = key;
    foodEl.hidden = off || !list.length; if (off || !list.length) return;   // 5-64 ⑥: 남은 음식이 0이면 배지를 감춤
    const hp = root.Lina.headPos(); foodEl.style.left = (hp.x + 69) + 'px'; foodEl.style.top = (hp.y + 97) + 'px';
    foodEl.classList.toggle('none', false);   // 2026-11-24 사용자 A안: 0일 때도 같은 모양(빈 접시 ×0), 빨간 칩 없앰
    foodEl.innerHTML = list.length ? list.slice(0, 4).map(([d, n]) => `<span title="${esc(d.name)} ${n}그릇"><img src="assets/${esc(d.icon || '')}" alt="">×${n}</span>`).join('') + (list.length > 4 ? `<em>+${list.length - 4}</em>` : '') : `<span title="남은 음식 없음 (누르면 음식 장)">${FOOD_EMPTY}×0</span>`;
  }
  UI.hud = function () {
    carBadge(); lkSync();
    { const sb = q('#mSellBtn'); if (sb) sb.classList.toggle('lock', !s.built['판매창구']); }   // 판매창구를 짓기 전에는 회색
    q('#hDate').textContent = Gm.dateLabel(s.week);
    q('#hGrade').style.backgroundImage = 'url(assets/ui/hud/badge_' + GR[s.grade] + '.png)'; hudTip(q('#hGrade'), '지금 길드는 ' + GR[s.grade] + '급이에요.\n' + (s.grade < 6 ? '길드의 등급이 상승하면, 최대로 활동할 수 있는 모험가가 늘어나요.\n' : '') + GUILD_UP[s.grade]);
    goldShow(); UI.reqBadge();
    q('#hTrust').textContent = Math.round(s.trust);
    { const t = Math.max(0, Math.min(100, s.trust)), st = Math.min(4, Math.floor(t / 20)), bar = q('#hTrustBar'), face = q('#hTrustFace'), box = q('#hTrustBox');   // 신뢰도: 리나 표정(5단계) + 50 기준 양쪽 막대(붉은색 → 초록)
      const NAME = ['화남', '불만', '보통', '만족', '아주 만족'], QN = ['30~50', '45~65', '65~85', '80~100', '100~120'], QR = ['80~90', '85~95', '95~105', '105~115', '110~120'];
      if (face && face.dataset.st !== String(st)) { face.dataset.st = st; face.src = 'assets/ui/hud/trust/trust_' + st + '.png'; }
      if (bar) { const d = (t - 50) / 50; bar.style.left = d >= 0 ? '50%' : (50 + d * 50) + '%'; bar.style.width = Math.abs(d) * 50 + '%'; bar.style.background = `hsl(${Math.round(t * 1.2)},62%,42%)`; }
      if (box) hudTip(box, `${NAME[st]}\n${TRUST_TXT[st]}`); }   // 2026-11-16: 숫자 대신 말로
    { const step = Gm.fameStepOf(s) || 10, f = s.fame || 0, n = s.advs.filter(a => a.alive).length, nx = Gm.fameNextOf(s);   // 명성: 다음 모험가까지 막대 · 모험가: 인원 / 등급 상한 (2026-11-18 결정 32: 등급별 간격, 다음 칸 = s.fameNext)
      const cap = Gm.advCap(s), GL = 'FEDCBAS'[s.grade] || 'F', full = n >= cap;
      const left = Math.max(0, Math.ceil((nx - f) * 10) / 10), into = Math.max(0, Math.min(step, step - left));
      q('#hFame').textContent = Math.floor(f);
      const fb = q('#hFameBar'), fw = q('#hFameBarW'), fx = q('#hFameBox');
      if (fb) fb.style.width = (full ? 100 : into / step * 100) + '%';
      if (fw) fw.classList.toggle('cap', full);
      if (fx) hudTip(fx, full ? `모험가가 상한(${cap}명)이라 새 모험가가 오지 않아요.\n이때 쌓인 명성 칸은 넘어가고, 길드 등급이 오르면 다음 칸부터 다시 찾아와요.` : `명성이 ${left} 더 쌓이면 새 모험가가 찾아와요.\n(${GL}급: 명성 ${step}마다 1명)`);
      q('#hAdv').textContent = n;
      if (Gm.newcomerInfo && (s.cfg.adv || {}).byPop) {   // 화-31: 인구로 옴 — 명성 막대 = 경험자가 올 확률 · 모험가 막대 = 다음 신입까지 [임시]
        const I = Gm.newcomerInfo(s), ax0 = q('#hAdvBox'); let aw = q('#hAdvBarW');
        if (ax0 && !aw) { const sp = ax0.querySelector('.val'); if (sp) sp.insertAdjacentHTML('afterend', '<span class="fbar" id="hAdvBarW"><i id="hAdvBar"></i></span>'); aw = q('#hAdvBarW'); }
        if (fb) fb.style.width = (I.expRate * 100) + '%'; if (fw) fw.classList.remove('cap');
        if (fx) hudTip(fx, `경험자가 올 확률 ${pctOf(I.expRate)}%\n명성이 높을수록 레벨이 높은 모험가가 찾아와요. (가장 높으면 80%)`);
        const ab = q('#hAdvBar'); if (ab) ab.style.width = Math.max(0, Math.min(100, (1 - I.need / Math.max(1, I.step)) * 100)) + '%'; if (aw) aw.classList.toggle('cap', full);
      }
      const ac = q('#hAdvCap'), ax = q('#hAdvBox');
      if (ac) { ac.textContent = ' / ' + cap; ac.classList.toggle('full', full); }
      if (ax) { const I = Gm.newcomerInfo && (s.cfg.adv || {}).byPop ? Gm.newcomerInfo(s) : null; hudTip(ax, `모험가는 ${cap}명까지 받을 수 있어요.` + (I ? `\n다음 신입까지 마을 인구 ${I.need}명 (${I.stair === 1 ? `처음 여섯 사람은 인구 ${Math.round(I.step)}명마다` : `인구가 ${Math.round(((s.cfg.adv || {}).popRate || 0.2) * 100)}% 늘 때마다`} 한 사람)` + (full ? '\n자리가 차 있으면 찾아온 사람은 손님으로 한 주 머물러요.' : '') : '')); } }
    q('#bBoard').textContent = s.board.length; q('#bBoard').hidden = !s.board.length;
    const np = (s.proposals || []).length, ptN = ptsNeedN(); q('#bParty').textContent = ptN ? String(ptN) : np ? '★' + np : ''; q('#bParty').hidden = !ptN && !np;   // 5-83 가 (결정 42-196): 나눌 점수가 있는 사람 수(없으면 전처럼 전직 제안 ★N)
    { const u = q('#bAdvsUp'); if (u) { u.textContent = ptN || ''; u.hidden = !ptN; } } q('#bPromo').hidden = !np; q('#bPromo').textContent = `전직 제안 ${np}건`;
    if (popup) renderPopup();
  };
  // 주 게이지 끝에 시간대 아이콘이 붙어 함께 움직임: 1·2주(아침·낮)·3주(노을)는 태양, 4주(저녁)는 달. 배경 시간대(lobby_sky.js)와 같은 4주 주기
  UI.weekBar = p => {
    q('#hWeekBar').style.width = (p * 100).toFixed(1) + '%';
    wkFrac = p;
    if (popup === 'board') { for (const el of document.querySelectorAll('#popBody [data-ap]')) el.style.width = apW(+el.dataset.ap) + '%'; for (const el of document.querySelectorAll('#popBody [data-apt]')) el.textContent = apW(+el.dataset.apt, 0) + '%'; }   // 2026-11-24 개선 2: 진행 중인 의뢰 막대도 시계와 함께
    if (popup === 'board') for (const el of document.querySelectorAll('#popBody .qdl i[data-dl]')) { const bq = s.board.find(x => x.id === +el.dataset.dl); if (bq) { const v = dlLeft(bq, p); el.style.width = (v * 100).toFixed(1) + '%'; el.classList.toggle('low', v <= 0.25); } }
    const ic = q('#hTime'); if (!ic) return;
    const ph = ((s && s.week) || 0) % 4, key = ph === 3 ? 'moon' : 'sun';
    if (ic.dataset.k !== key) { ic.dataset.k = key; ic.src = `assets/ui/hud/time_${key}.png`; }
    ic.classList.toggle('dusk', ph === 2); ic.style.left = (p * 100).toFixed(1) + '%';
  };


  // ---------- 로그박스 (채팅처럼 흐르는 기록 + 캐릭터 대화) ----------
  const LOGMAX = 200, FADE_MS = 8000, POS_KEY = 'guildLogBoxPos';
  let lb = null;
  function lbInit() {
    const box = q('#logBox'), ll = box.querySelector('.ll'), grip = box.querySelector('.lg');
    lb = { box, ll, grip, hov: 0, off: null };
    let tm = 0;
    const on = () => { clearTimeout(tm); if (!box.classList.contains('show')) { box.classList.add('show'); ll.scrollTop = ll.scrollHeight; } };   // 마우스를 올려 펼칠 때는 가장 최근 대사가 보이는 맨 아래부터 (예전에는 맨 위 = 가장 오래된 줄이 보였음)
    const offS = () => { clearTimeout(tm); tm = setTimeout(() => { if (!box.classList.contains('drag') && !box.classList.contains('size')) { box.classList.remove('show'); ll.scrollTop = ll.scrollHeight; } }, 350); };
    box.addEventListener('mouseover', e => { if (e.target.closest('.ln, .lg, .ll, .lr')) on(); });
    box.addEventListener('mouseout', e => { if (!e.relatedTarget || !box.contains(e.relatedTarget) || !e.relatedTarget.closest('.ln, .lg, .ll, .lr')) offS(); });
    // 높이 조절 (2026-11-16 동료 피드백 "채팅창 길이 조절"): 펼치면 위에 손잡이, 3~14줄(줄 44px = 132~616px), 저장 guildLogBoxH, 더블클릭 = 기본 6줄
    const LH = 44, ROWS = [3, 14], DEF_ROWS = 6, H_KEY = 'guildLogBoxH', rsz = box.querySelector('.lr');
    const setRows = n => { n = Math.max(ROWS[0], Math.min(ROWS[1], Math.round(n))); box.style.setProperty('--rows', n); lb.rows = n; return n; };
    try { const h = parseFloat(localStorage.getItem(H_KEY)); setRows(isFinite(h) ? h / LH : DEF_ROWS); } catch (e) { setRows(DEF_ROWS); }
    if (rsz) {
      let rs = null;
      rsz.addEventListener('pointerdown', e => { e.preventDefault(); rsz.setPointerCapture(e.pointerId); box.classList.add('size'); rs = { py: e.clientY, n: lb.rows }; });
      rsz.addEventListener('pointermove', e => { if (!rs) return; const k = stage.scale || 1; setRows(rs.n - (e.clientY - rs.py) / k / LH); ll.scrollTop = ll.scrollHeight; });
      const rEnd = () => { if (!rs) return; rs = null; box.classList.remove('size'); try { localStorage.setItem(H_KEY, String(lb.rows * LH)); } catch (er) {} if (!box.matches(':hover')) offS(); };
      rsz.addEventListener('pointerup', rEnd); rsz.addEventListener('pointercancel', rEnd);
      rsz.addEventListener('dblclick', () => { setRows(DEF_ROWS); try { localStorage.removeItem(H_KEY); } catch (er) {} ll.scrollTop = ll.scrollHeight; });
    }
    // 위치: 왼쪽 아래 기본, 끌어서 이동 (왼쪽·아래 여백을 저장)
    // 2026-11-23 버그 4: 일시정지 · 배속 버튼(#hudTR, 왼쪽 아래 높이 64 + 배속 칩 펼침 약 300px)과 겹치지 않게 — 그 가로 범위에서는 버튼 위(아래 여백 96px)까지만 내려감. 예전에 저장한 위치도 같은 규칙으로 고침
    const clampPos = (x, b) => { x = Math.max(0, Math.min(1920 - 440, x)); return { x, b: Math.max(x < 330 ? 96 : 0, Math.min(1080 - 60, b)) }; };
    const apply = p => { const c = clampPos(p.x, p.b); box.style.left = c.x + 'px'; box.style.bottom = c.b + 'px'; return c; };
    try { const sv = JSON.parse(localStorage.getItem(POS_KEY) || 'null'); if (sv && isFinite(sv.x) && isFinite(sv.b)) apply(sv); } catch (e) {}
    let drag = null;
    grip.addEventListener('pointerdown', e => {
      e.preventDefault(); grip.setPointerCapture(e.pointerId); box.classList.add('drag');
      drag = { px: e.clientX, py: e.clientY, x: parseFloat(box.style.left) || 18, b: parseFloat(box.style.bottom) || 96 };
    });
    grip.addEventListener('pointermove', e => {
      if (!drag) return; const k = stage.scale || 1;
      apply({ x: drag.x + (e.clientX - drag.px) / k, b: drag.b - (e.clientY - drag.py) / k });
    });
    const end = e => {
      if (!drag) return; drag = null; box.classList.remove('drag');
      try { localStorage.setItem(POS_KEY, JSON.stringify({ x: parseFloat(box.style.left), b: parseFloat(box.style.bottom) })); } catch (er) {}
      if (!box.matches(':hover')) offS();
    };
    grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end);
    grip.addEventListener('dblclick', () => { box.style.left = '18px'; box.style.bottom = '96px'; try { localStorage.removeItem(POS_KEY); } catch (e) {} });
    setInterval(() => { // 오래된 줄은 서서히 사라짐
      const now = performance.now();
      for (const el of ll.children) if (!el.classList.contains('dim') && now - el._t > FADE_MS) el.classList.add('dim');
    }, 500);
  }
  // 2026-11-22 야간 작업 8 (최적화): 줄마다 scrollHeight를 읽고 scrollTop을 쓰면 줄 수만큼 레이아웃을 다시 계산함(주 넘김 끊김의 가장 큰 원인).
  //   한 프레임에 들어온 줄은 맨 처음에만 "아래에 있었나"를 보고, 스크롤은 다음 프레임에 한 번만 → 화면 동작은 같음
  let lbPend = false, lbStick = true;
  function lbAdd(el) {
    if (!lb) return;
    const ll = lb.ll;
    if (!lbPend) {
      lbStick = !lb.box.classList.contains('show') || ll.scrollHeight - ll.scrollTop - ll.clientHeight < 12;   // 펼쳐서 위로 올려 읽는 중이면 그 자리를 지켜 줌
      lbPend = true; requestAnimationFrame(() => { lbPend = false; if (lbStick) ll.scrollTop = ll.scrollHeight; });   // 아래에 있었다면 새 대사가 들어올 때마다 따라 올라감
    }
    el._t = performance.now(); ll.appendChild(el);
    while (ll.children.length > LOGMAX) ll.firstChild.remove();
  }
  // 2026-11-12 채팅 로그 개선: 시스템 기록 앞에 종류 꼬리표, 대화 줄에 얼굴 · 이름 · 직업 Lv (이름·얼굴을 누르면 모험가 정보)
  const LOG_TAG = { dungeon: ['던전', 't-gold'], depart: ['출발', 't-go'], success: ['성공', 't-ok'], fail: ['실패', 't-bad'], injury: ['부상', 't-bad'], death: ['사망', 't-bad'], arrive: ['도착', 't-new'], leave: ['떠남', 't-gray'],
    req: ['리퀘스트', 't-new'], main: ['메인', 't-gold'], ledger: ['결산', 't-gold'], build: ['건설', 't-gray'], unlock: ['발견', 't-gold'], grow: ['성장', 't-ok'], promo: ['전직', 't-new'], expire: ['기한', 't-gray'], withdraw: ['취소', 't-gray'], quirk: ['버릇', 't-new'] };
  UI.logLine = function (text, kind) { // 시스템 기록
    const el = document.createElement('div'); el.className = 'ln k-' + (kind || 'info');
    const tg = LOG_TAG[kind]; if (tg) { const i = document.createElement('i'); i.className = 'tag ' + tg[1]; i.textContent = tg[0]; el.append(i); }
    const sp = document.createElement('span'); sp.textContent = opNameFix(text); el.append(sp); lbAdd(el);
  };
  UI.chat = function (name, text, who, a, grp) { // 캐릭터 대화 (말풍선·리나 대사). a: 말한 모험가 (얼굴·직업 표시)
    if (!text) return;
    const el = document.createElement('div'); el.className = 'ln chat' + (who === 'lina' ? ' lina' : '') + (grp === 'talk' ? ' talk' : '');   // talk: 두 사람 대화 줄 (왼쪽 옅은 세로줄로 묶음)
    const hd = document.createElement('div'); hd.className = 'hd';
    const fc = document.createElement('span'); fc.className = 'cf';
    if (a) fc.setAttribute('style', faceStyle(a, 30, 156, 15));
    else if (who === 'lina') fc.setAttribute('style', 'background-image:url(assets/npc/lina_face_smile.png);background-size:auto 200px;background-position:-36px -35px');
    else fc.classList.add('none');
    const b = document.createElement('b'); b.textContent = name || '손님';
    const sub = document.createElement('em'); sub.textContent = a ? `${a.cls} Lv${a.lv}` : who === 'lina' ? '접수원' : '';
    hd.append(fc, b); if (sub.textContent) hd.append(sub);
    if (a) { hd.classList.add('link'); hd.title = `${name} 정보 보기`; hd.addEventListener('click', () => { if (!s.advs.some(x => x.id === a.id && x.alive)) return; openAdv = a.id; UI.open('advs'); }); }
    const bt = document.createElement('span'); bt.className = 'bt'; bt.textContent = text;   // 따옴표 없음 (말풍선 모양이 대사임을 보여 줌)
    el.append(hd, bt); lbAdd(el);
  };
  UI.logClear = function () { logStag = []; clearTimeout(logT); if (lb) lb.ll.innerHTML = ''; };

  // ---------- 알림 (전직 제안 등 꼭 알려야 할 것만) ----------
  const TOAST_KIND = { promo: 1, depart: 1, success: 1, fail: 1, unlock: 1, build: 1, warn: 1, arrive: 1 };
  // 2026-11-23 모험가 개선작업 ② (사용자 20:31 「진행하자」 · 시안 mockups/idea_1123/성장카드_시안_1920.png): 원정에서 돌아온 모험가 성장 카드 — 화면 정수가 실제로 오른 능력치만
  /* 179절 (42-531 · 42-535 · 42-536) [임시 글] — 한도와 배율의 숫자는 적지 않음 */
  const APT_TIP = { A: '적성 A(뛰어남) — 같은 일을 해도 이 능력이 빨리 큽니다', B: '적성 B(좋음) — 같은 일을 해도 이 능력이 조금 빨리 큽니다', C: '적성 C(보통) — 이 능력이 보통으로 큽니다', D: '적성 D(낮음) — 같은 일을 해도 이 능력이 더디게 큽니다', '?': '아직 모릅니다 — 애착이 깊어지거나, 이 능력을 쓰는 의뢰와 수행을 해 보면 알게 됩니다' };
  const GT_TIP = ['Lv 1 ~ 3에서 가장 빨리 큽니다', 'Lv 4 ~ 6에서 가장 빨리 큽니다', '늘 같은 속도로 큽니다', 'Lv 10 ~ 12에서 가장 빨리 큽니다', 'Lv 41부터 가장 빨리 큽니다'];
  const starTag = a => a && a.star ? `<i class="astar s${a.star}" title="${Gm.potOn && Gm.potOn(s) ? `별 ${a.star}개 — 오래 키웠을 때 다섯 능력을 합쳐 얼마나 클 수 있는지를 나타냅니다` : `별 ${a.star}개 — 레벨이 오를 때 능력치가 ×${(s.cfg.adv.starMul || [1, 1.25, 1.5])[a.star - 1]}만큼 오릅니다`}">${[0, 1, 2].map(i => `<img class="${i < a.star ? 'on' : 'off'}" src="assets/ui/hud/star_${i < a.star ? 'on' : 'off'}.png" alt="">`).join('')}</i>` : '';   // 2026-11-23 모험가 개선작업 ③ 별 · 2026-11-24 사용자 B안: 제미나이 별 그림, 늘 3칸(못 가진 칸은 빈 별)
  const starCls = a => a && a.star >= 2 ? ' star' + a.star : '';   // 2026-11-23 별 테두리 (사용자 21:05): ★2 은 · ★3 금 + 빛
  const statInt = (a, i) => Math.round(Math.min(s.cfg.growth.statCap, a.stats[i]));
  UI.growSnap = function () {
    if (!s) return null; const A = new Map(), Q = new Map();
    for (const a of s.advs) if (a.alive) A.set(a.id, { lv: a.lv, xp: a.xp, st: [0, 1, 2, 3, 4].map(i => statInt(a, i)), state: a.state });
    for (const x of s.active || []) for (const id of x.party || []) Q.set(id, { q: x.q, ok: x.endWait ? x.endWait.ok : x.ok });   /* 105절 답 3: 끝 박자 동안의 결과 */
    return { A, Q };
  };
  let gcQ = [], gcOn = 0;
  UI.growShow = function (B) {
    if (!B || !s || (root.Tutorial && root.Tutorial.active && root.Tutorial.active())) return;   // 기본 튜토리얼 동안은 띄우지 않음 · 5-58: 두 묶음 판은 걸음이 열린 동안만
    const G = s.cfg.growth;
    for (const a of s.advs) {
      const b = B.A.get(a.id); if (!b || !a.alive || b.state !== 'quest' || a.state === 'quest') continue;
      const up = a.lv > b.lv, ds = [0, 1, 2, 3, 4].map(i => [Gm.STATS[i], statInt(a, i) - b.st[i]]).filter(x => x[1] > 0);
      const need = G.lvA * Math.pow(a.lv, G.lvB), cap = Gm.lvCapOf(s, a), pc = a.lv >= cap ? 100 : Math.min(100, a.xp / need * 100);
      const gain = up ? 0 : Math.max(0, a.xp - b.xp), pc0 = up ? 0 : Math.max(0, Math.min(100, b.xp / need * 100));
      const qi = B.Q.get(a.id), sub = `${qi && qi.q ? esc(cleanName(qi.q)) + (qi.ok ? ' 성공' : ' 실패') : '원정'} · ${a.state === 'injured' ? '부상 귀환' : '귀환'}`;
      gcQ.push(`<div class="gcard${up ? ' up' : ''}"><div class="gh"><span class="gf${starCls(a)}" style="${faceStyle(a, 40, 208, 20)}"></span><span class="gn"><b>${esc(a.name)}</b>${starTag(a)}${up ? '<span class="tag">레벨 업!</span>' : ''}<small>${sub}${a.cuW === s.week ? ' · <em class="gcu">따라잡기 경험치 +' + Math.round((s.cfg.adv.catchUp != null ? s.cfg.adv.catchUp : 0.5) * 100) + '%</em>' : ''}</small></span><span class="lv">${up ? `Lv ${b.lv} → <b>${a.lv}</b>` : `Lv ${a.lv}`}</span></div>`
        + (ds.length ? `<div class="gs">${ds.map(([k, v]) => `<span>${k} <b>+${v}</b></span>`).join('')}</div>` : '')
        + `<div class="gb"><i style="width:${up ? pc : pc0}%"></i>${up ? '' : `<i class="n" style="left:${pc0}%;width:${Math.max(0, pc - pc0)}%"></i>`}</div><div class="gx"><span>${gain ? `경험치 +${fmt(Math.round(gain))}` : up ? '새 레벨' : ''}</span><span>${a.lv >= cap ? '레벨 상한' : `Lv ${a.lv + 1}까지 ${Math.round(pc)}%`}</span></div></div>`);
    }
    gcPump();
  };
  function gcPump() {
    const box = q('#growStack'); if (!box) return;
    while (gcQ.length && gcOn < 3) {
      gcOn++; box.insertAdjacentHTML('afterbegin', gcQ.shift()); const el = box.firstElementChild;
      setTimeout(() => { el.classList.add('out'); setTimeout(() => { el.remove(); gcOn--; gcPump(); }, 400); }, 3200);
    }
  }
  function toast(text, kind) {
    const box = q('#toasts'), el = document.createElement('div');
    el.className = 'toast k-' + (kind || 'info'); el.textContent = opNameFix(text); box.prepend(el);
    while (box.children.length > 3) box.lastChild.remove();
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, 3800);
  }
  UI.toast = toast;
  UI.faceStyle = (...a) => faceStyle(...a);   // 대장간 창 등 다른 창에서 얼굴 그림을 씀
  // 2026-11-23 빈 시간 개선 3 (사용자 21:35 「그렇게 하자」): 주가 바뀌는 순간 기록이 한꺼번에 쏟아지지 않게, 주 앞부분(1배속 약 9초)에 나눠 흘림. 규칙 · 수치는 그대로(화면만)
  let logStag = [], logT = 0;
  function logPump() { clearTimeout(logT); const n = logStag.length; if (!n) return; const [tx, k] = logStag.shift(); UI.logLine(tx, k);
    if (logStag.length) logT = setTimeout(logPump, Math.max(250, Math.min(1500, 9000 / (n + 1) / Math.max(1, curSp || 1)))); }
  UI.logFlush = () => { clearTimeout(logT); while (logStag.length) { const [tx, k] = logStag.shift(); UI.logLine(tx, k); } };
  UI.onLogs = function (logs) { // 새 기록들 (오래된 것부터)
    UI.logFlush();   // 지난주 남은 줄은 바로 다 보여 주고 시작
    ctWatch();   // 2026-11-19 계약 갱신 알림 · 결산 카드 (테스트 의견 10 ⑤ ⑥)
    const gups = logs.filter(L => L.gup).map(L => L.gup); if (gups.length) gupShow(gups);   // 2026-11-12 모험가 승급 축하 카드
    for (const L of logs) { if (L.dgOpen) dgOpenScene(); if (L.dgRoyal) dgRoyalScene(); }   // 2026-11-21 던전 열림 대화 · 정복 왕국 포상 (시안 확정)
    for (const L of logs) if (L.kind === 'arrive' && L.who && L.who[0]) { const a = s.advs.find(b => b.name === L.who[0] && b.alive); if (a) arrShow(a); }   // 2026-11-20 새 모험가 소개 카드 (버릇은 영입할 때 공개, 사용자 결정)
    if (s.rare && s.rare.here && s.rare.n !== rareSaid) { rareSaid = s.rare.n; carOpenQ = true; UI.say([{ name: '리나', face: 'smile', text: '마스터, 먼 나라 상단이 왔어요! 경영 → 상단에서 살 수 있어요.' }]); }   // 2026-12-01 화-5: 먼 나라 상단(희귀 상단)도 떠돌이 상단과 같은 길 (기록 줄에 표가 없어 상태로 봄 · 규칙 줄에 부탁함)
    trNotes();   // 화-27
    for (const L of logs) if (L.f2warn) UI.say([{ name: '리나', face: 'worried', text: L.text }]);   /* 113절 가-5: 다음 달 유지비가 모자라요 [임시 글] — 방어전 동안이면 112-4가 미룸 */
    for (const L of logs) if (/새 일을 맡깁니다/.test(L.text || '')) toast(L.text, 'unlock');   // 화-25: 둘째 묶음의 틀이 열림
    for (const L of logs) if (/^바르톨 촌장: 이제 마을 사람들도|마을의 부탁을 맡겼습니다|^마르타: 이 집 요리|^마르타: 그 재료/.test(L.text || '')) toast(L.text, 'unlock');   // 화-32 · 화-33: 마르타의 2 · 3단계
    for (const L of logs) if (/한 주 동안 머뭅니다|찾아왔던 .+ 길드를 떠났습니다/.test(L.text || '')) toast(L.text, /머뭅니다/.test(L.text) ? 'unlock' : 'warn');   // 화-31: 손님이 옴 · 떠남 [임시 글]
    for (const e of (s.attachUp || [])) { if (attSeen.has(e)) continue; attSeen.add(e); const a = s.advs.find(x => x.id === e.id), nm = (Gm.attachInfo && a) ? Gm.attachInfo(a).name : ''; if (a) toast(`${a.name} — 길드의 ${(['', '새내기', '단골', '바람', '정착'])[e.step] || nm}이(가) 되었습니다. (애착 ${(Gm.ASTEP ? Gm.ASTEP() : [20, 40, 60, 80])[e.step - 1]})`, 'grow'); }   // 화-26 [임시 글]
    if (logs.some(L => L.pick != null)) { toast('보스가 보상을 고르라고 합니다. 「보상 고르기」 창에서 고르세요.', 'unlock'); if (!popup) setTimeout(() => afterTalk(() => { if ((s.picks || []).length) UI.open('picks'); }), 1200); }   // P-24: 1.2초 뒤 · 대화가 모두 끝난 뒤에 엶(전: 대화 중에도 엶)   // 화-30 [임시 글]
    for (const L of logs) if (/승급 시험에 떨어졌습니다/.test(L.text || '')) toast(L.text, 'warn');   // 화-29 ③: 떨어지면 「한 주 뒤에 다시」 (붙으면 지금의 축하 창 — L.gup)
    for (const L of logs) if (L.kind === 'unlock' && (/ Lv \d.*받아도 됩니다/.test(L.text) || /되었습니다!$/.test(L.text) || /^한스가/.test(L.text))) toast(L.text, 'unlock');   // 화-20 시설이 오름(s.facUp) · 화-23 짝 · 한스
    for (const L of logs) {
      if (L.car && L.car.ev === 'notice') { const c = Gm.CARS.find(x => x.id === L.car.id); if (c) UI.say([{ name: '리나', face: 'smile', text: `마스터, ${c.name}이 ${L.car.n || 2}주 뒤에 들른대요! 좋아하는 물건(${CAR_LIKE[c.id] || '여러 가지'})을 창고에 모아 두면 비싸게 팔 수 있어요.` }]); }
      else if (L.car) { const c = Gm.CARS.find(x => x.id === L.car.id); if (c && L.car.ev === 'hi') carOpenQ = true; if (c) UI.say(L.car.ev === 'hi' ? [{ name: '리나', face: 'smile', text: `마스터, ${c.name}이 왔어요! 경영 → 상단에서 사고팔 수 있어요.` }, { name: `${c.boss} (${c.name})`, face: 'smile', text: Gm.carTalk(c, 'hi', L.car.lv) }].concat(L.car.esc ? [{ name: `${c.boss} (${c.name})`, face: 'smile', text: Gm.carTalk(c, 'esc') }] : []) : L.car.ev === 'escOk' || L.car.ev === 'escNg' ? [] : [{ name: `${c.boss} (${c.name})`, face: 'smile', text: Gm.carTalk(c, 'bye') }]); }   // 2026-11-20 사용자: 상단 방문 대화
      if (L.rq) {   // 리퀘스트: 의뢰 · 완료 · 실패 · 거절 대사 (data/quest_lines.csv). 외지인이 처음 오면 리나 한마디가 앞에 붙음
        const R0 = Gm.reqOf(s), fr = (Gm.QLINES[L.rq.key] || {}).first; let ls = [];
        if (L.rq.ev === 'req' && fr && !(R0.first = R0.first || {})[L.rq.key]) { R0.first[L.rq.key] = 1; ls = ls.concat(rqLinesOf(L.rq.key, 'first', L.rq.who)); }
        ls = ls.concat(rqLinesOf(L.rq.key, L.rq.ev, L.rq.who));
        if (L.rq.ev === 'ok' && Gm.NQ_BY[L.rq.key].type === 'town') ls = ls.concat(rqLinesOf(L.rq.key, 'req2', L.rq.who));
        if (ls.length && (L.rq.ev === 'req' || L.rq.ev === 'req2')) { const o = (R0.open || []).find(r => r.key === L.rq.key), oid = o ? o.id : null, ost = o ? o.stage : null, stale = () => { const n = (Gm.reqOf(s).open || []).find(r => r.id === oid); return oid == null || !n || n.stage !== ost || /done|ok/.test(n.state || ''); }; ls = ls.map(x => Object.assign({}, x, { stale })); }   /* 139절 5 (V-22): 부탁의 대사가 다른 대화에 밀려 그 사이 해낸 뒤라면 내지 않음 [출발값] */
        if (ls.length && L.rq.ev === 'req') { const o = (R0.open || []).find(r => r.key === L.rq.key), oid = o ? o.id : null; if (oid != null && !rqHide.has(oid)) { rqHide.add(oid); ls = ls.concat([{ fn: () => { rqHide.delete(oid); if (popup === 'req') renderPopup(); else UI.reqBadge(); } }]); } }   /* 141절 마 (V-22 · 42-424): 부탁의 대사가 끝난 뒤에 목록 · 건수 · 붉은 점에 올림(규칙의 열림 · 기한은 그대로) · 마-2 (42-425): 그동안 시계는 섬(UI.rqWait) */
        const card = L.rq.ev === 'ok2' || L.rq.ev === 'ok_y2' || (L.rq.ev === 'ok' && Gm.NQ_BY[L.rq.key] && Gm.NQ_BY[L.rq.key].type !== 'town');   // 완료 카드가 뜨는 일
        /* 210절 가 (V-54): 부탁마다 한 덩어리 — 그 의뢰인의 대사 → 그 부탁의 완료 카드 → (닫힘) → 다음 대사. 카드를 대사 줄의 끝에 달아(fn) 차례가 섞이지 않음 · 뒤의 대사는 카드가 닫힐 때까지 기다림(dlgHold의 winUp)
           책에서 바로 끝낸 것(납품 · 돈 내기)도 같은 차례가 되도록 그 대사를 책 위에 바로 냄 */
        if (ls.length && card) UI.say(ls.concat([{ fn: () => rqdShow(L) }]), popup ? { urgent: true } : null); else if (ls.length) UI.say(ls);
        if (card && !ls.length) rqdShow(L);   // 대사가 없는 부탁은 카드만
        if (popup === 'req') renderPopup(); else UI.reqBadge();
      }
      logStag.push([L.text, L.kind]); // 로그박스로 흘려보냄 (알림은 전직 제안만 따로 띄움) — 2026-11-23 빈 시간 3: 한꺼번에 말고 주 앞부분에 나눠서
      if (L.kind === 'promo' && L.text.includes('제안합니다')) toast(L.text, L.kind);
      if (L.kind === 'ledger' && lkOn()) { UI.menuUnlock('mgmt'); if (s.tut.base) UI.menuUnlock('town'); }   // 2026-11-23 메뉴 잠금: 첫 장부 = 경영, 튜토리얼 뒤 첫 장부 = 마을
      if (L.kind === 'ledger' && UI.autoReport && !(root.Tutorial && root.Tutorial.active())) afterTalk(() => { if (root.Tutorial && root.Tutorial.active()) return; lgSel = '@adv'; UI.autoPop = 'ledger'; UI.open('ledger'); });   // P-24: 같은 주의 대화가 모두 끝난 뒤에 엶(전: 이 자리에서 바로 열어, 먼저 시작된 대화가 책 뒤에서 기다림)   // 2026-11-24 개선 1: 월말에 저절로 열릴 때는 오른쪽에 모험가 성장 (왼쪽은 돈)   // 2026-11-18: 기본 튜토리얼 중에는 열지 않음 (FT0010에서 장부 안내)   // 월말: 리나 브리핑 대신 장부 창을 보여 준다
      if (L.kind === 'promo' && L.text.includes('제안합니다')) { const nm = L.text.split(/[이가] \d차/)[0]; UI.say(UI.lines('promo_ready', { name: nm })); }
    }
    logPump();
  };

  // ---------- 모험가 승급 축하 카드 (2026-11-12) ----------
  // 같은 주에 승급한 모험가를 카드 하나에 모음. 게임은 멈추지 않고, 확인을 누르거나 바깥을 누르면 닫힘. 여러 주가 쌓이면 차례로 보여 줌
  const gupQ = []; let gupEl = null, gupTimer = 0;
  const GUP_MS = 3500;   // 2026-11-16: 승급 카드는 [확인] 없이 3.5초 뒤 저절로 닫힘 (누르면 바로 다음으로)
  const STAT_NM = ['힘', '민첩', '지력', '정신', '기교'];
  // 새 모험가 소개 카드 (2026-11-20 사용자 시안 확정 mk_quirk_arrive): 위쪽 가운데, 6초 뒤 또는 누르면 닫힘 · 시계는 멈추지 않음 · 여럿이면 차례로
  let arrEl = null, arrTimer = 0; const arrQ = [], ARR_MS = 6000;
  // 2026-11-23 모험가 개선작업 ① 이름 짓기 (사용자 17:23 결정 · 21:14 「진행하자」): 새 모험가가 오면 이름 짓기 팝업 — 추천 이름이 채워져 있고 「이대로」 한 번이면 끝, 최대 6글자 [임시], 같은 이름이면 흔들림. 튜토리얼 모험가 · 창립 모험가는 없음
  const NM_MAX = 6; let nmQ = [], nmEl = null, nmIdle = 1; const nmCb = new Map();   // 2026-11-24 버그 6 A안: 튜토리얼이 이름 짓기를 끝낸 뒤 이어 가도록 콜백
  const nmOn = a => a && !a.home && !a.named && !(root.Tutorial && root.Tutorial.active && root.Tutorial.active()) && s.cfg.adv.nameOn !== 0;   // 5-58: 두 묶음 판은 걸음이 열린 동안만 막음
  const fixJosa = (w, j) => { const P = { 이: '가', 가: '이', 은: '는', 는: '은', 을: '를', 를: '을', 과: '와', 와: '과' }; if (!j || !P[j]) return w + (j || ''); const c = w.charCodeAt(w.length - 1), bat = c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; const A = ['이', '은', '을', '과'].includes(j) ? j : P[j], B = P[A]; return w + (bat ? A : B); };
  const swapName = (txt, o, n) => String(txt).replace(new RegExp(o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(이|가|은|는|을|를|과|와)?', 'g'), (m, j) => fixJosa(n, j));
  function nmRename(a, n) {
    const o = a.name; if (o === n) return; a.name = n;
    for (const L of s.log) if (L.who && L.who.includes(o)) { L.who = L.who.map(x => x === o ? n : x); L.text = swapName(L.text, o, n); }
    document.querySelectorAll('#logBox .ln').forEach(el => { if (el.textContent.includes(o)) el.querySelectorAll('*').forEach(c => { if (!c.children.length && c.textContent.includes(o)) c.textContent = swapName(c.textContent, o, n); }); });
    if (a.career && a.career[0]) a.career[0].text = '길드에 처음 옴';
  }
  function nmShow(a) { nmQ.push(a); if ((!nmEl || !nmEl.classList.contains('on')) && !UI.dlgBusy() && nmIdle > 0.6) nmNext(); }   // 5-62 0번 나-0 (P-15 · 결정 42-96): 대화가 떠 있으면 이름 창은 대화가 끝난 뒤로 (UI.update가 띄움)
  function nmNext() {
    const a = nmQ.shift(); if (!a) { if (nmEl) nmEl.classList.remove('on'); clkGo('name'); return; }
    clkStop('name');
    if (!nmEl) { nmEl = document.createElement('div'); nmEl.id = 'nmPop'; stage.ui.appendChild(nmEl); }
    const q = qkOf(a), RS = Gm.RISK || ['신중', '보통', '무모'], SP = Gm.SPEND || ['절약', '보통', '낭비'], SO = Gm.SOCIAL || ['독불장군', '보통', '사교적'];
    nmEl.innerHTML = `<div class="nm-box"><span class="nm-face${starCls(a)}" style="${faceStyle(a, 88, 314, 44)}"></span><h3>새 모험가가 찾아왔어요</h3><div class="nm-sub">${esc(a.cls)} · Lv ${a.lv}${starTag(a)}</div><div class="nm-tr"><span>모험심 <b>${RS[a.risk]}</b></span><span>소비 <b>${SP[a.spend]}</b></span><span>사교 <b>${SO[a.social]}</b></span></div><div class="nm-qk${q ? '' : ' none'}"${q ? ` data-tt="${esc(q.name + (q.good ? '\n' + q.good : ''))}"` : ''}>${q ? `버릇 <b>${esc(q.name)}</b>` : '버릇'}</div>${SK2ON_() && a.sk2 && a.sk2[0] ? (D => `<div class="nm-sk"><span class="ux-slot skslot">${sk2Img(a.sk2[0].id)}</span><div class="t"><b>${esc(D.n)}</b><i>${Gm.SK2_TN[D.t]}</i><br>${esc(D.e)}</div></div>`)(Gm.SK2D[a.sk2[0].id]) : ''}`   /* 115절 나-1: 올 때의 스킬 · 145절 나 (42-450 · 42-451): 성향은 꼬리표 셋 · 스킬은 그림 칸 44 + 글을 한 묶음으로(글은 그대로) */   /* 146절 다 (42-462): 버릇 줄은 늘 한 줄 자리 — 버릇이 없으면 자리만 둠(.none) · 147절 다 (42-466 · 안 2): 「버릇 <이름>」만 · 올리면 게임의 풍선(data-tt → #gTip)에 이름과 장점 전체 */
      + `<div class="nm-in"><input maxlength="${NM_MAX}" value="${esc(a.name)}" aria-label="모험가 이름"><button class="nm-re pk-btn" title="다른 이름 추천">🎲</button></div><div class="nm-lim">이름을 지어 주세요 · 최대 ${NM_MAX}글자</div><div class="nm-err"></div><button class="nm-ok pk-btn big go">이대로</button></div>`;   /* 145절 나: 🎲은 보통 단추 · 「이대로」는 금빛 큰 단추(부품표) */
    nmEl.classList.add('on'); const box = nmEl.querySelector('.nm-box'), inp = nmEl.querySelector('input'), err = nmEl.querySelector('.nm-err');
    const shake = m => { err.textContent = m; box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); };
    nmEl.querySelector('.nm-re').onclick = () => { const used = new Set(s.advs.map(x => x.name)), L = ((root.GAME_DATA || {}).names || []).filter(x => !used.has(x)); if (L.length) inp.value = L[Math.floor(Math.random() * L.length)]; err.textContent = ''; box.classList.remove('dup'); };
    const ok = () => { const n = inp.value.trim().replace(/\s+/g, ' ');
      if (!n) return shake('이름을 적어 주세요');
      if ([...n].length > NM_MAX) return shake(`최대 ${NM_MAX}글자예요`);
      if (n !== a.name && s.advs.some(x => x !== a && x.name === n)) { box.classList.add('dup'); return shake('중복된 이름입니다'); }
      nmRename(a, n); a.named = true; hooks.changed && hooks.changed(); const cb = nmCb.get(a); nmCb.delete(a); nmNext(); if (cb) cb(); };   // 팝업에 성향 · 버릇을 다 보여 주므로 소개 카드는 따로 안 띄움
    nmEl.querySelector('.nm-ok').onclick = ok; inp.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') ok(); }; inp.oninput = () => { box.classList.remove('dup'); err.textContent = ''; };
    setTimeout(() => { inp.focus(); inp.select(); }, 50);
  }
  UI.nameBusy = () => !!(nmEl && nmEl.classList.contains('on'));
  UI.nameAsk = function (a, cb) { if (!a || a.named || s.cfg.adv.nameOn === 0) { if (cb) cb(); return; } if (cb) nmCb.set(a, cb); nmShow(a); };   // 2026-11-24 버그 6 A안 (사용자 12:00): 튜토리얼 두 번째 모험가(FT0005)는 창립 멤버처럼 만들어도 이름을 지어 줌
  function arrShow(a, named) { if (!named && nmOn(a)) return nmShow(a); if (arrQ.includes(a)) return; arrQ.push(a); if (!arrEl || !arrEl.classList.contains('on')) arrNext(); }
  function arrNext() {
    clearTimeout(arrTimer); const a = arrQ.shift(); if (!a) { if (arrEl) arrEl.classList.remove('on'); return; }
    if (!arrEl) { arrEl = document.createElement('div'); arrEl.id = 'arrCard'; stage.ui.appendChild(arrEl); arrEl.addEventListener('pointerdown', () => arrNext()); }
    const q = qkOf(a), RS = Gm.RISK || ['신중', '보통', '무모'], SP = Gm.SPEND || ['절약', '보통', '낭비'], SO = Gm.SOCIAL || ['독불장군', '보통', '사교적'];
    arrEl.innerHTML = `<span class="arr-face" style="${faceStyle(a, 80, 300, 40)}"></span><h4>새 모험가가 찾아왔어요 <small>${esc(a.cls)} ${esc(a.name)} · Lv ${a.lv}</small></h4>`
      + `<div class="arr-tr">모험심 ${RS[a.risk]} · 소비 ${SP[a.spend]} · 사교 ${SO[a.social]}</div>`
      + (q ? `<div class="arr-qk"><em>버릇 「${esc(q.name)}」</em>${esc(q.desc || '')}</div>` : '') + (SK2ON_() && a.sk2 && a.sk2[0] ? `<div class="arr-qk">${sk2One(a.sk2[0].id, true)} <small>${esc(Gm.SK2D[a.sk2[0].id].e)}</small></div>` : '') + `<i class="arr-bar" style="animation-duration:${ARR_MS}ms"></i>`;
    arrEl.classList.remove('on'); void arrEl.offsetWidth; arrEl.classList.add('on'); arrTimer = setTimeout(arrNext, ARR_MS);
  }
  function gupShow(list) { for (const x of list) gupQ.push([x]); if (!gupEl || !gupEl.classList.contains('on')) gupNext(); }   // 2026-11-24 사용자 23:58: 여러 명이 한꺼번에 승급해도 한 사람씩 차례로 보여 주고 닫음
  function gupNext() {
    clearTimeout(gupTimer); const list = gupQ.shift(); if (!list) { if (gupEl) gupEl.classList.remove('on'); return; }
    if (!gupEl) { gupEl = document.createElement('div'); gupEl.id = 'gupLay'; stage.ui.appendChild(gupEl); gupEl.addEventListener('pointerdown', () => gupNext()); }
    const advs = list.map(x => Object.assign({ a: s.advs.find(b => b.id === x.id) }, x)).filter(x => x.a);
    if (!advs.length) { gupNext(); return; }
    const g = Math.max(...advs.map(x => x.g)), L = GR[g], bonus = advs[0].bonus, one = advs.length === 1 ? advs[0].a : null;
    // 2026-11-24 사용자 23:55: 리퀘스트 완료 카드와 같은 모양 — 양피지 · 도장 「승급」 · 후광 · 칩 차례로 (#rqdLay 꾸밈을 함께 씀, ui_kit.css)
    const fxRing = '<i class="rs-ring"></i>' + RQD_DOTS, fxBg = `<div class="rqd-fx"><i class="ray"></i>${RQD_SPARK}</div>`;
    const face = one ? `<span class="rqd-face" style="${faceStyle(one, 104, 260, 60)}"></span>` : `<img class="rqd-badge" src="assets/ui/hud/badge_${L}.png" alt="${L}">`;
    const chips = one ? STAT_NM.map((n, i) => `<span class="rq-chip gup-c">${n} <i>${Math.round(one.stats[i] - bonus)}</i>→<b>${Math.round(one.stats[i])}</b><u>+${bonus}</u></span>`).join('') : advs.map(x => `<span class="rq-chip gup-c"><span class="gup-mf" style="${faceStyle(x.a, 26, 136, 13)}"></span>${esc(x.a.name)}</span>`).join('');
    const was = one && one.st0 ? `<div class="rqd-sec"><i>처음 왔을 때와 지금</i><div class="rqd-town"><div class="rqd-pop"><span>${Gm.STATS[one.core]}</span><small>처음</small><em>${one.st0[one.core]}</em><span>→</span><b>${Math.round(one.stats[one.core])}</b></div><div class="rqd-li">길드에 온 지 <b>${Math.max(1, s.week - (one.joined || 0))}주</b> · 원정 <b>${one.done || 0}건</b></div></div></div>` : '';   // 2026-11-24 개선 26
    gupEl.innerHTML = fxBg + `<div class="rqd-box"><i class="rqd-stamp">승급${fxRing}</i>${face}<div class="rqd-k">${L}급 모험가</div><h2>${one ? `${esc(one.name)}, ${L}급 승급!` : `${advs.length}명 ${L}급 승급!`}</h2><div class="rqd-g">${one ? `${esc(one.cls)} Lv ${one.lv} · 축하해요, ${esc(one.name)} 씨!` : `축하해요, 여러분!`}</div>
      ${was}<div class="rqd-sec"><i>${one ? `능력치 5개에 각각 +${bonus}` : '승급한 모험가'}</i><div class="bk-rq rqd-got">${chips}</div></div>
      <i class="gup-bar" style="animation-duration:${RQD_MS}ms"></i></div>`;
    gupEl.classList.remove('on'); void gupEl.offsetWidth; gupEl.classList.add('on'); gupTimer = setTimeout(gupNext, RQD_MS);
  }
  UI.gupShow = gupShow;   // 시험용


  // ---------- 리퀘스트 수락 도장 · 완료 카드 (2026-11-16 todo "리퀘스트 수락 · 완료 연출") ----------
  // 도장: 들어주기 · 보내기를 누르면 책 오른쪽 쪽에 붉은 도장(부탁 이름 함께). 완료 카드: 부탁을 끝내면 의뢰인 초상 · 마을의 변화 · 받은 보상 · 승급까지 N/8
  //   대사(리나 · 의뢰인)가 끝난 뒤에 뜨고 4.5초 뒤 저절로 닫힘(누르면 바로 닫힘). 게임은 멈추지 않음
  function rqStamp(word, name) {
    const pop = q('#pop'); if (!pop) return;
    const el = document.createElement('div'); el.className = 'rq-stamp';
    el.innerHTML = `<div class="rs-in"><b>${esc(word)}</b><span>${esc(name || '')}</span></div>`;
    pop.appendChild(el); setTimeout(() => el.classList.add('out'), 1250); setTimeout(() => el.remove(), 1700);
  }
  UI.rqStamp = rqStamp;   // 시험용
  UI.fxBusy = () => !!(kAnim || kSeq.length || document.querySelector('#pop .rq-stamp') || document.querySelector('.ktoast.on'));   // 2026-11-23 3차 1 · 2: 요리 완성 연출(솥 → 카드 → 리나 토스트) · 수락 도장이 끝날 때까지 튜토리얼 다음 안내(암전)를 미룸
  // 2026-12-08 P-24(결정 42-164 · 넘김 글 10-10): 대화가 모두 끝난 뒤에 할 일(책 · 창을 여는 것)의 줄. 대화의 마지막 걸음이나 월말이 책을 그 자리에서 열면, 뒤에 줄 서 있던 장면이
  //   책 뒤에서 기다려(dlgHold) 대화 창은 안 보이는데 UI.dlgBusy()가 책을 닫을 때까지 남았음. 이제는 상단 도착(carOpenQ)과 같은 법 — 대화 · 장면 사이 쉼 · 이름 창 · 완료 카드가 모두 끝나고 책이 닫혀 있을 때 하나씩 엶
  //   front = 방금 끝난 대화에 딸린 것(던전 칸 · 왕국의 편지)은 먼저, 월말 장부 · 보상 고르기는 그 뒤
  const talkEndQ = []; const afterTalk = (fn, front) => { if (front) talkEndQ.unshift(fn); else talkEndQ.push(fn); };
  let carOpenQ = false, carSeen = '';   // 2026-11-20 사용자: 상단 도착 대화가 끝나면 상단 화면을 한 번 열고, 하단 경영 메뉴에 '상단' + 빨간 점
  const rqHide = new Set();   /* 141절 마: 부탁의 대사를 기다리는 리퀘스트(id) — 화면에만 있는 표(저장하지 않음 · 불러온 판은 바로 보임) */
  UI.rqWait = () => rqHide.size > 0 && !raidHold();   /* 141절 마-2: 부탁의 대사가 기다리는 동안 시계를 세움 — 침공의 세우기 · 싸움 동안은 쓰지 않음 */
  const RQD_MS = 4500, RQD_OUT = 300, rqdQ = []; let rqdEl = null, rqdTimer = 0, rqdOn = false, rqdOff = -1e9;   /* RQD_OUT: 210절 가 — 카드가 사라지는 0.2초가 다 지난 뒤에 다음 것(대사 · 완료 창) */
  function rqdFace(key, who) {   // 의뢰인 얼굴: NPC 초상(눈 위치 기준으로 잘라 냄) 또는 모험가 SD 얼굴
    const d = Gm.NQ_BY[key]; if (!d) return '';
    const a = who != null ? s.advs.find(x => x.id === who) : null;
    if (d.npc === '{이름}') return a ? `<span class="rqd-face" style="${faceStyle(a, 104, 260, 60)}"></span>` : '';
    const P = root.NPC_PORTRAITS && root.NPC_PORTRAITS[d.npc]; if (!P) return '';   // 5-17: 미라도 초상이 생김
    const [x, y, w, h] = P.eye, k = 104 / (w * 1.9), cx = (x + w / 2) * k, cy = (y + h / 2) * k;
    return `<span class="rqd-face" style="background-image:url(assets/npc/${P.key}_stand.webp);background-size:${Math.round(P.w * k)}px auto;background-position:${Math.round(52 - cx)}px ${Math.round(56 - cy)}px"></span>`;
  }
  const RQD_DOTS = Array.from({ length: 8 }, (_, i) => { const r = i / 8 * Math.PI * 2; return `<i class="rs-dot" style="--dx:${Math.round(Math.cos(r) * 90)}px;--dy:${Math.round(Math.sin(r) * 90)}px"></i>`; }).join('');
  const RQD_SPARK = Array.from({ length: 16 }, (_, i) => { const r = i / 16 * Math.PI * 2, d = 380 + (i % 3) * 70; return `<i class="sp" style="--dx:${Math.round(Math.cos(r) * d)}px;--dy:${Math.round(Math.sin(r) * d * .7)}px;animation-delay:${(.15 + (i % 4) * .06).toFixed(2)}s"></i>`; }).join('');
  function rqdShow(L) { rqdQ.push(L); }
  function rqdNext() {
    clearTimeout(rqdTimer); const L = rqdQ.shift();
    if (!L) { if (rqdOn) rqdOff = performance.now(); rqdOn = false; if (rqdEl) rqdEl.classList.remove('on'); return; }
    const d = Gm.NQ_BY[L.rq.key]; if (!d) { rqdNext(); return; }
    if (!rqdEl) { rqdEl = document.createElement('div'); rqdEl.id = 'rqdLay'; stage.ui.appendChild(rqdEl); rqdEl.addEventListener('pointerdown', () => rqdNext()); }
    rqdOn = true;
    const rw = d.rw, ex = rw.extra || {}, a = L.rq.who != null ? s.advs.find(x => x.id === L.rq.who) : null, giver = d.npc === '{이름}' ? (a ? a.name : '모험가') : d.npc;
    const town = [];   // 마을의 변화
    if (rw.pop) town.push(`<div class="rqd-pop"><span>마을 인구</span><b data-from="${Math.round(s.pop)}" data-to="${Math.round(s.pop + rw.pop)}">${Math.round(s.pop)}</b><i>+${rw.pop}</i><small>이번 달 말에 반영</small></div>`);
    if (rw.unlock) town.push(`<div class="rqd-li">${rw.unlock === 'table' ? '테이블을 1세트 더 놓을 수 있어요' : (() => { const nm = (Gm.DECO_BY[rw.unlock] || {}).name || rw.unlock, w = josa(nm, '을', '를'); return `새 장식 <b>${esc(nm)}</b>${w.slice(nm.length)} 얻었어요`; })()} <small>시설 장 → 설비</small></div>`);
    if (rw.town) { const nm = { smith: '대장간', potion: '물약 상점' }[rw.town] || rw.town; town.push(`<div class="rqd-li">마을에 <b>${nm}</b>${josa(nm, '이', '가').slice(nm.length)} 생겼어요</div>`); }
    if (ex.popMonthly) town.push(`<div class="rqd-li">앞으로 마을 인구가 <b>매달 +${ex.popMonthly}</b>명씩 더 늘어요</div>`);
    if (ex.recipe) town.push('<div class="rqd-li">새 요리 레시피를 배웠어요 <small>음식 장</small></div>');
    if (ex.ownerStat && a) town.push(`<div class="rqd-li">${esc(a.name)}의 ${josa(STAT_NM[a.core], '이', '가')} <b>+${ex.ownerStat}</b> 올랐어요</div>`);
    if (ex.ownerXp && a) town.push(`<div class="rqd-li">${esc(josa(a.name, '이', '가'))} 경험치 <b>+${ex.ownerXp}</b>를 얻었어요</div>`);
    const got = [];   // 받은 보상
    const ci = f => `<img src="assets/ui/hud/${f}.png" alt="">`;   // 2026-11-24 사용자 B안: 받은 보상 칩에 HUD 아이콘
    if (rw.gold) got.push(`<span class="rq-chip gold">${ci('icon_coin')}${fmt(rw.gold)}G</span>`);
    if (rw.fame) got.push(`<span class="rq-chip">${ci('icon_star')}명성 +${rw.fame}</span>`); if (rw.trust) got.push(`<span class="rq-chip">${ci('trust/trust_3')}신뢰도 +${rw.trust}</span>`);
    if (rw.attach) got.push(`<span class="rq-chip">${ci('icon_adventurer')}${rw.attach[0] === 'all' ? '모든 모험가' : rw.attach[0] === 'party' ? '참가자' : esc(giver)} 애착 +${rw.attach[1]}</span>`);
    for (const [m, k] of Object.entries(rw.mats || {})) got.push(rqMat(m, k));
    for (const g of (Gm.GIFTS || [])) if ((L.text || '').includes(g.name + ' 1')) got.push(`<span class="rq-chip"><img src="assets/${g.icon}" alt="">${esc(g.name)}</span>`);   // 2026-12-01 화-6: 보상으로 받은 선물 (규칙이 고른 것을 기록 줄의 글에서 찾음 — 표가 생기면 그쪽으로)
    const m = Gm.mainView ? Gm.mainView(s) : null, prog = m && m.state === 'none' && s.grade === 0 ? `<div class="rqd-prog"><span>메인 퀘스트까지 리퀘스트 <b>${m.doneN} / ${m.need}</b></span><i><u style="width:${Math.round(Math.min(1, m.doneN / m.need) * 100)}%"></u></i></div>` : m && m.state === 'offer' ? '<div class="rqd-prog"><span><b>메인 퀘스트가 도착했어요!</b> 리퀘스트 장 맨 위를 보세요</span></div>' : '';
    // 2026-11-23 3차 14번: 이 리퀘스트를 마쳐야 오는 다음 리퀘스트를 소문(hint)으로 알려 줌 (조건이 다 차면 「곧 찾아와요」, 아니면 남은 조건 수)
    const RQ0 = Gm.reqOf(s), nxt = (Gm.NQ || []).filter(x => (x.cond || []).some(c => c[0] === 'done' && c[2] === L.rq.key) && !RQ0.done[x.id] && !RQ0.open.some(r => r.key === x.id)).slice(0, 2)
      .map(x => { const [mt, tt] = Gm.reqProgress(s, x); return `<div class="rqd-li">${esc(x.hint || x.name.replace('{이름}', '모험가'))}<small>${mt >= tt ? '곧 찾아와요' : `조건 ${mt} / ${tt}`}</small></div>`; });
    const fxRing = '<i class="rs-ring"></i>' + RQD_DOTS, fxBg = `<div class="rqd-fx"><i class="ray"></i>${RQD_SPARK}</div>`;   // 2026-11-24 사용자: 완료 연출 A(도장 쾅 · 고리) + B(후광 1초 뒤 사라짐) + C(보상 칩 차례로)
    rqdEl.innerHTML = fxBg + `<div class="rqd-box"><i class="rqd-stamp">완료${fxRing}</i>${rqdFace(L.rq.key, L.rq.who)}<div class="rqd-k">리퀘스트 완료</div><h2>「${esc(L.rq.name || d.name)}」</h2><div class="rqd-g">${esc(giver)}의 부탁을 들어주었어요</div>
      ${town.length ? `<div class="rqd-sec"><i>마을의 변화</i><div class="rqd-town">${town.join('')}</div></div>` : ''}
      ${got.length ? `<div class="rqd-sec"><i>받은 보상</i><div class="bk-rq rqd-got">${got.join('')}</div></div>` : ''}
      ${nxt.length ? `<div class="rqd-sec"><i>다음 리퀘스트 소문</i>${nxt.join('')}</div>` : ''}
      ${prog}<i class="gup-bar" style="animation-duration:${RQD_MS}ms"></i></div>`;
    rqdEl.classList.remove('on'); void rqdEl.offsetWidth; rqdEl.classList.add('on');
    const pb = rqdEl.querySelector('.rqd-pop b');   // 인구 숫자가 올라감
    if (pb) { const f = +pb.dataset.from, t = +pb.dataset.to, t0 = performance.now() + 450; const tick = now => { const k = Math.max(0, Math.min(1, (now - t0) / 1100)); pb.textContent = fmt(Math.round(f + (t - f) * (1 - Math.pow(1 - k, 3)))); if (k < 1 && rqdEl.classList.contains('on')) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
    rqdTimer = setTimeout(rqdNext, RQD_MS);
  }
  UI.rqdShow = L => { rqdShow(L); };   // 시험용

  // ---------- 팝업 틀 ----------
  // ---------- 길드 업무 일지 (책 팝업, 2026-11-13 단계 ①) ----------
  // 왼쪽 큰 책갈피 6장 = 장, 쪽 위 작은 탭 = 장 안의 팝업. 허브 버튼은 그대로 UI.open(이름) → 해당 장이 펼쳐진 채 열림
  const BOOK = [
    { id: 'quest', name: '의뢰', col: '#8e2f3a', pops: ['board'] },
    { id: 'req', name: '리퀘스트', col: '#2f7f7a', pops: ['req', 'order', 'raid'] },   // raid: 138절 가-0 — 침공 예고부터 끝날 때까지만 갈피   // order: 길드 발주 (2026-11-18 V2 6단계, 시안 사용자 확인)
    { id: 'adv', name: '모험가', col: '#b38a26', pops: ['advs', 'gift', 'promo'] },   // gift: 5-59 선물하기
    { id: 'fac', name: '시설', col: '#566d84', pops: ['fac'] },
    { id: 'food', name: '음식', col: '#b0612e', pops: ['meals'] },   // 2026-11-13: 경영 장에서 분리 (사용자 결정)
    { id: 'mgmt', name: '경영', col: '#66763a', pops: ['ledger', 'sell', 'trade', 'car', 'tent', 'codex', 'log'] },   // tent: 화-18 미라의 천막 (마을 지도의 그림이 없어 경영 장 책갈피로 [임시])   // car: 떠돌이 상단 (2026-11-20 결정 57~62, carOn일 때만 책갈피)   // trade: 매입 · 위탁 (2026-11-18 V2 E4-4)
    // 2026-11-23 책 단순화 3: 설정 장은 책갈피에서 뺌 (아래 메뉴 톱니 → 설정으로만). UI.open('opts')는 그대로 열림
  ];
  const SUB_NAME = { raid: '침공', board: '게시판', req: '리퀘스트', advs: '명부', gift: '선물하기', 'advs:career': '경력', 'advs:contract': '계약 제안', promo: '전직 제안', fac: '시설', ledger: '장부', meals: '음식 설정', sell: '소재 판매', trade: '매입 위탁', car: '상단', order: '길드 의뢰', codex: '도감', log: '기록', opts: '설정' };
  const GQ_NAME = { order: '길드 의뢰', trade: '소재 관리' };   // 2026-11-20: 소재 판매 + 매입 = 소재 관리   // 2026-11-20 길드 의뢰 · 매입 개편이 켜지면 책갈피 이름
  const subName = p => (Gm.gqOn(s) && GQ_NAME[p]) || SUB_NAME[p] || TITLES[p];
  const popTitle = p => (Gm.gqOn(s) && GQ_NAME[p]) || TITLES[p] || '';
  const chapterOf = name => name === 'train' && trV7() ? BOOK.find(c => c.id === 'adv') : BOOK.find(c => c.pops.includes(name)) || null;   /* 162절 나: V7은 「수행」이 모험가 장의 셋째 갈피 */
  function bookInit() {
    const mk = q('#bookMarks'); if (!mk || mk.childElementCount) return;
    mk.innerHTML = BOOK.map(c => `<button data-ch="${c.id}" style="--bm:${c.col}"><i>${c.name}</i></button>`).join('');
    mk.onclick = e => { const b = e.target.closest('[data-ch]'); if (!b) return; earFrom = null; earSync(); const c = BOOK.find(x => x.id === b.dataset.ch); if (c && !c.pops.includes(popup)) UI.open(c.pops.find(p => p !== 'sell' || s.built['판매창구']) || c.pops[0]); };
    const subGo = sub => {
      if (sub === 'advs:gift') { earFrom = { pop: 'gift', to: '명부로', act: 'sub:advs' }; UI.openGift(openAdv); return; }   /* 135절 마 (K-46): 명부의 「🎁 선물」 단추는 「선물하기」 장으로 넘어감 → 「뒤로 가기 · 명부로」 (갈피 「선물하기」로 열면 없음) */
      if (sub === 'gift') { if (popup === 'gift') return; UI.openGift(popup === 'advs' ? openAdv : null); return; }   /* 139절 4 (V-21): 선물 쪽에서 갈피 「선물하기」를 다시 눌러도 보던 사람의 표시가 풀리지 않음 */   // 명부에서 보던 사람을 맨 위로   // 5-59: 명부의 「🎁 선물」 → 선물하기 창(그 사람이 맨 위)
      if (sub === 'advs' || sub === 'advs:career' || sub === 'advs:contract' || sub === 'advs:gift' || sub === 'advs:pts' || sub === 'advs:dismiss' || sub === 'advs:guest') { advView = sub === 'advs:career' ? 'career' : sub === 'advs:contract' ? 'contract' : sub === 'advs:gift' ? 'gift' : sub === 'advs:pts' ? 'pts' : sub === 'advs:dismiss' ? 'dismiss' : sub === 'advs:guest' ? 'guest' : 'detail'; nwDraft = null; if (sub === 'advs:pts') ptDraft = null; if (sub === 'advs:gift') gfLast = null; if (popup === 'advs') { renderPopup(); bookSync('advs'); } else UI.open('advs'); return; }   // 모험가 장: 명부 ↔ 경력 (같은 팝업, 오른쪽 쪽만 바뀜)
      if (sub !== popup) UI.open(sub); };
    q('#bookSub').onclick = e => { const b = e.target.closest('[data-sub]'); if (b) subGo(b.dataset.sub); };
    q('#popBody').addEventListener('click', e => { const b = e.target.closest('.av-acts [data-sub], .acd-ac [data-sub], .mg-more [data-sub], .bk-back [data-sub], .nw-go [data-sub]'); if (b) { e.stopPropagation(); subGo(b.dataset.sub); } });   // 2026-11-23 책 단순화: 상세 안 단추(경력 · 계약 제안) · 장부 아래 「길드 기록」
    q('#bookRibbon').onclick = () => UI.closeFx();
    { const E = document.createElement('div'); E.id = 'bookEar'; E.innerHTML = EAR_SVG + '<span><b>뒤로 가기</b><small></small></span>'; q('#pop').appendChild(E);   /* 134절 다-2 */
      E.onclick = e => { e.stopPropagation(); const a = E.dataset.act || ''; gTipHide();
        if (a.startsWith('sub:')) { subGo(a.slice(4)); return; }
        if (a === 'rdplace') { rdPlace = false; renderPopup(); return; }
        if (a === 'raid') { earFrom = null; rdPlace = false; UI.open('raid'); return; } }; }   /* 138절: 침공 갈피로 */
  }
  function bookSync(name) {
    bookInit(); lkSync(); const c = chapterOf(name);
    q('#bookMarks').querySelectorAll('[data-ch]').forEach(b => b.classList.toggle('on', !!c && b.dataset.ch === c.id));
    q('#bookTitle').textContent = name === 'raid' ? '침공' : c ? c.name : popTitle(name);   /* 138절: 침공 장의 제목 */
    { const on = q('#bookMarks [data-ch].on'); q('#bookSub').style.setProperty('--bm', on ? getComputedStyle(on).getPropertyValue('--bm') : '#8a6a46'); }   // 오른쪽 책갈피 색 = 지금 장 색
    // 2026-11-23 책 단순화 1 · 2 (사용자 확정): 모험가 = 명부 + (보는 중인) 경력 · 계약 제안 + 전직 제안(제안이 있을 때만) / 경영 = 장부 · 소재 관리 · 도감 + 상단(와 있을 때만), 기록은 장부 아래 단추
    const hasPromo = (s.proposals || []).length > 0 || name === 'promo', carNow = p => (Gm.carOn(s) && (Gm.carHere(s).length > 0 || name === 'car')) || rareHere();
    const subs = c ? (c.id === 'adv' ? [['advs', name === 'advs']].concat(Gm.giftGive ? [['gift', name === 'gift']] : []).concat(trV7() ? [['train', name === 'train']] : []).concat(hasPromo ? [['promo', name === 'promo']] : []) : c.pops.filter(p => (p !== 'car' || carNow(p)) && (p !== 'tent' || (s.townUnlock || {}).tent) && (p !== 'sell' || !Gm.gqOn(s)) && p !== 'log' && (p !== 'raid' || raidTabOn())).map(p => [p, p === name || (p === 'ledger' && name === 'log')])) : [];   // 모험가 장: 명부 · 경력 · 전직 제안
    q('#bookSub').innerHTML = subs.length > 1 ? subs.map(([p, on]) => `<button data-sub="${p}" class="${on ? 'on' : ''}${p === 'raid' ? ' rt-tab' : ''}">${subName(p).replace(/ /g, '')}${p === 'raid' && raidDot() ? '<i class="rt-dot"></i>' : ''}</button>`).join('') : '';   /* 138절 가-0: 「침공」 갈피 — 같은 그림 · 붉은 갈색 · 봐야 할 것이 있으면 붉은 점 */
  }
  // ---------- 책: 경영 장 정렬 (2026-11-13) — 기존 화면을 그대로 그린 뒤 왼쪽 / 오른쪽 쪽으로 나눠 담음 (쪽마다 원래 바깥 상자 class를 붙여 스타일 유지) ----------
  function mgBook(b, kind) {
    if (!document.getElementById('pop').classList.contains('book')) return;
    const $ = sel => b.querySelector(sel), mk = (tag, cls, html) => { const e = document.createElement(tag); e.className = cls; if (html) e.innerHTML = html; return e; };
    let inner = '', L = [], Rn = [];
    if (kind === 'ledger') { const lg = $('.lg-book'); if (!lg) return; inner = 'lg-book'; Rn = [lg.querySelector('.lg-chart')]; L = [...lg.children].filter(x => x !== Rn[0]); }
    else if (kind === 'meals') { const k = $('.kitchen'); if (!k) return; inner = 'kitchen'; const p = [...k.children]; if (k.querySelector(':scope>.pk-L')) { L = [k.querySelector(':scope>.pk-L')]; Rn = [k.querySelector(':scope>.pk-R')]; } else { L = p.slice(2); Rn = p.slice(0, 2); } }   // 2026-11-16 동료 피드백 '레시피(메뉴판)가 메인': 왼쪽 쪽 전체 = 메뉴판 / 오른쪽 = 소재 보관함 + 조리대 (예전 11-13: 왼쪽 보관함 · 오른쪽 조리대 + 메뉴판)
    else if (kind === 'sell') { const k = $('.sell'); if (!k) return; inner = 'sell'; L = [$('.sl-left'), $('.sl-bar')]; Rn = [$('.sl-right')]; }
    else if (kind === 'codex') { const k = $('.cdx'); if (!k) return; inner = 'cdx'; L = [...k.children];
      const t0 = codexTab, rows = CODEX_TABS.map((t, i) => { codexTab = i; const m = codexHtml().match(/(\d+) \/ (\d+) 발견/); return [i, t, m ? +m[1] : 0, m ? +m[2] : 0]; }); codexTab = t0;   // 도감별 발견 수 (각 도감 화면의 "n / N 발견"과 같은 값)
      const tot = rows.reduce((a, r) => [a[0] + r[2], a[1] + r[3]], [0, 0]);
      Rn = [mk('div', 'cdx-sum', `<div class="ux-h">도감 진행 <small>전체 ${tot[0]} / ${tot[1]}</small></div>` + rows.map(([i, t, g, n]) => `<button class="cs-row ${i === codexTab ? 'on' : ''}" data-ctab="${i}"><b>${t}</b><span class="ibar"><i class="f" style="width:${n ? g / n * 100 : 0}%;--w:${Math.max(1, n ? g / n * 100 : 0)}"></i></span><em>${g} / ${n}</em></button>`).join('') + '<p class="cs-note">의뢰에서 만난 몬스터 · 얻은 소재 · 찾은 직업 · 만든 요리 · 산 장비가 채워집니다.</p>')]; }
    else if (kind === 'log' && $('.glog>.pk-L')) { inner = 'glog'; L = [$('.glog>.pk-L')]; Rn = [$('.glog>.pk-R')]; }   /* 140절 마: 두 장을 logHtml이 바로 지음 */
    else if (kind === 'log') { const g = $('.glog'); if (!g) return; inner = 'glog'; const list = $('.gl-list'), ms = [...list.children];
      const l1 = mk('div', 'gl-list'), l2 = mk('div', 'gl-list'); if (ms[0]) l1.appendChild(ms[0]); ms.slice(1).forEach(x => l2.appendChild(x));
      L = [mk('div', 'bk-ear-wrap', '<i class="bk-earmk" hidden data-ear="sub:ledger" data-to="장부로"></i>'), $('.gl-top'), l1]; Rn = [mk('div', 'ux-h gl-rh', '지난 기록'), l2]; }   // 2026-11-23 사용자 A안: 기록 탭 대신 「← 장부로」 → 134절 다-2: 접힌 모서리 「뒤로 가기 · 장부로」
    const w = mk('div', `bk2 bk-mg mg-${kind}`), l = mk('section', `bk-l ${inner}`), r = mk('section', `bk-r ${inner}`);
    L.forEach(x => x && l.appendChild(x)); Rn.forEach(x => x && r.appendChild(x)); w.append(l, r);
    const rest = [...b.children]; b.innerHTML = ''; b.appendChild(w); rest.forEach(x => { if (x.id || x.className.includes('tip')) w.appendChild(x); });   // 툴팁 등은 함께 옮김
  }
  // ---------- 책: 리퀘스트 장 (2026-11-16, docs/design/sub_quest_F_v1.md · nomination_v1.md) ----------
  // 왼쪽 = 받은 리퀘스트 목록 + 소문(힌트) / 오른쪽 = 고른 리퀘스트: 사연 · 요구 · 보상 · 돈 내기/납품 또는 지명 창
  let rqSel = null, rqMsg = '', rqNomMore = false;   // rqNomMore: 2026-11-24 개선 4 — 1명짜리 리퀘스트에서 조건에 못 미치는 모험가 펼침
  const RQ_TYPE = { hunt: '전투', search: '탐색', deliver: '납품', donate: '돈 내기', install: '설치 요청', town: '마을 건물', wish: '부탁' }, RQ_GIVER = { adventurer: '모험가', resident: '마을 사람', outsider: '외지인' };
  const RQ_STATE = { queued: '다음 주 출발', active: '원정 중' };
  // 5-60 (조사 표 3의 1 · 5 ~ 9 · 결정 42-111 ~ 42-114): 리퀘스트를 원정의 시계로 옮긴 판(Gm.RQN)의 글 [임시 글] — 모이는 대로 떠남 · 어림은 원정 목록과 같은 말(● 순조 · ◆ 빠듯 · ◆ 고전 · ▲ 늦음 · ▲ 위급)
  const RQN = () => !!(Gm.RQN && Gm.RQN(s));
  const RQ_NW_ST = { ok: ['ok', '● 순조'], tight: ['mid', '◆ 빠듯'], hard: ['mid', '◆ 고전'], late: ['bad', '▲ 늦음'], crit: ['bad', '▲ 위급'] };
  function rqEstTag(r, party) {   // 떠나기 전의 어림 — 원정 중의 칩(expedition.js NW_ST · 규칙 nqStatus)과 같은 가름: 기한(80% · 넘음) · 가장 지친 사람의 체력(50% · 30% · 쓰러짐)
    if (!party.length || !Gm.reqQuestNw || !Gm.nqEstWith) return '';
    let st = 'ok';
    if (!(r.sure || r.tut)) { const q = Gm.reqQuestNw(s, r, true);
      if (Gm.nqUnk && Gm.nqUnk(s, q)) return '<span class="rq-p unk">어림 <b>? 처음 보는 몬스터</b></span>';   // 5-77 (P-27 · 결정 42-177): 길드가 만난 적 없는 몬스터가 남은 칸에 있으면 어림은 기준 몬스터로 셈한 것 — 규칙의 가름(nqUnk) 그대로 · 화-1과 같은 글 [임시 글]
      const e = Gm.nqEstWith(s, q, Gm.reqSorted(party)), est = Gm.stepsToBeats(s, e.beats), dead = e.dead || 70, eN = e.eN || {};
      const hp = eN.down ? 2 : eN.low != null && eN.low < 0.3 ? 2 : eN.low != null && eN.low < 0.5 ? 1 : 0, tm = est > dead ? 2 : est >= dead * 0.8 ? 1 : 0;
      st = Math.max(hp, tm) === 0 ? 'ok' : hp >= tm ? (hp === 2 ? 'crit' : 'hard') : (tm === 2 ? 'late' : 'tight'); }
    const [cl, tx] = RQ_NW_ST[st]; return `<span class="rq-p ${cl}">어림 <b>${tx}</b></span>`;   // [임시 글] 「어림」
  }
  const rqHold = r => r.holdW != null && r.holdW === s.week;   // 겁쟁이 · 미신가가 이번 주에 미룸   // queued인데 예약자가 아직 밖이면 '모이면 출발' (stTxt)
  const rqMat = (id, n, have) => { const m = MATS[id] || { name: id }; return `<span class="rq-chip ${have != null ? (have < n ? 'need no' : 'need ok') : ''}">${m.icon ? `<img src="assets/${m.icon}" alt="">` : ''}${esc(m.name)} ${have != null ? `<b>${Math.min(have, 999)}</b>/` : '×'}${n}</span>`; };
  function rqRewards(v) {
    const d = v.d, rw = d.rw, o = [];
    if (rw.gold) o.push(`<span class="rq-chip gold">${v.nominated ? '보수 ' : ''}${fmt(rw.gold)}G</span>`);
    if (rw.fame) o.push(`<span class="rq-chip">명성 +${rw.fame}</span>`); if (rw.trust) o.push(`<span class="rq-chip">신뢰도 +${rw.trust}</span>`); if (rw.pop) o.push(`<span class="rq-chip">인구 +${rw.pop}</span>`);
    if (rw.attach) o.push(`<span class="rq-chip">${rw.attach[0] === 'all' ? '모든 모험가' : rw.attach[0] === 'party' ? '참가자' : esc(v.giver)} 애착 +${rw.attach[1]}</span>`);
    for (const [m, k] of Object.entries(rw.mats)) o.push(rqMat(m, k));
    if (rw.unlock) o.push(`<span class="rq-chip key">${rw.unlock === 'table' ? '테이블 1세트 더 놓기' : '새 장식: ' + esc((Gm.DECO_BY[rw.unlock] || {}).name || rw.unlock)}</span>`);
    if (rw.town) o.push(`<span class="rq-chip key">마을 건물: ${{ smith: '대장간', potion: '물약 상점' }[rw.town] || rw.town}</span>`);
    const ex = rw.extra || {}; if (ex.popMonthly) o.push(`<span class="rq-chip key">매달 인구 +${ex.popMonthly}</span>`); if (ex.recipe) o.push('<span class="rq-chip key">새 요리 1개</span>'); if (ex.ownerStat) o.push(`<span class="rq-chip">${esc(v.giver)} 주 능력치 +${ex.ownerStat}</span>`); if (ex.ownerXp) o.push(`<span class="rq-chip">${esc(v.giver)} 경험치 +${ex.ownerXp}</span>`);
    return o.join('');
  }
  function rqLinesOf(key, ev, who) {   // 대사 묶음 → [{name, face, text, adv}] ({이름} = 의뢰한 모험가)
    const Lq = (Gm.QLINES[key] || {})[ev] || [], a = who != null ? s.advs.find(x => x.id === who) : null, nm = a ? a.name : '모험가';
    return Lq.map(([sp, face, text]) => ({ name: sp === '{이름}' ? nm : sp, face: sp === '리나' ? (face === 'default' ? 'smile' : face) : 'smile', text: text.replace(/\{이름\}/g, nm), adv: sp === '{이름}' ? a : null }));
  }
  // 금고 증감 연출 (2026-11-16): 숫자가 굴러서 바뀌고, 옆에 +N / −N이 잠깐 떠오름. 새 게임 · 불러오기 직후에는 연출 없이 바로 표시
  let goldOf = null, goldTo = 0, goldNow = 0, goldRaf = 0, goldFx = 0;
  // 2026-11-27 바닥 6 (19-1 · ④-E): 「지금 막힌 곳」 카드 — 지금은 「아무도 못 가는 의뢰서」 줄만. 세 줄까지 · 넘으면 「+숫자」 · 누르면 게시판의 그 의뢰서
  //   글: 일이 늦어서(time) = 게임 글 규칙 6절 「…할 줄 아는 분이 아직 안 오셨어요.」(부르는 이름 · 7절) · 위험해서(risk) = 11-25 목록의 「위험해서 아무도 안 가요」
  const WORK_CALL = { '닭장 다시 세우기': '닭장', '달아난 돼지 끌어오기': '달아난 돼지', '발자국 쫓기': '발자국', '장작 줍기': '장작', '꺼낸 핵 감정하기': '핵 감정', '버섯 조사': '버섯', '다친 상인 돌보기': '상인 치료', '순례자 돌보기': '순례자 간호', '둥지 털기': '둥지', '슬라임 소매치기': '생선 빼내기' };   // 게임 글 규칙 7절의 부르는 이름 — 「닭장할 줄」처럼 어색한 것이 있어 글이 필요한 자리로 보고함 [임시]
  function blockShow() {
    const box = q('#blockBox'), gb = q('#goalBox'); if (!box) return;
    const W = (s.warn || []).filter(w => s.board.some(x => x.id === w.qid)), PM = Gm.prepMiss ? Gm.prepMiss(s) : [];   // 2026-12-01 화-12: 밥을 못 먹고 떠난 모험가 (prepMiss)
    const CM = ((s.month || {}).cust || {}).miss || {}, CW = [['full', '자리가 없어'], ['soldout', '재료가 없어']].filter(([k]) => CM[k] > 0).map(([k, w]) => [`${w} 돌아간 마을 손님 ${CM[k]}명 (이번 달)`, null]);   // 화-32 [임시 글]
    { const KL = (s.month || {}).kLack, sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0); if (KL && Gm.mealOrderOn && Gm.mealOrderOn(s)) { if (sum(KL.spice)) CW.unshift([`양념이 없어 못 판 그릇 ${sum(KL.spice)}`, null]); if (sum(KL.main)) CW.unshift([`재료가 없어 못 판 그릇 ${sum(KL.main)}`, null]); } }   // 화-33 [임시 글] · 누르면 메뉴판(양념 사기)
    if ((s.month || {}).upNomat) CW.unshift([`소재가 없어 못 판 윗급 ${s.month.upNomat}`, 'fac']);   // 화-34 [임시 글] · 누르면 시설
    if ((!W.length && !PM.length && !CW.length) || (root.Tutorial && root.Tutorial.active && root.Tutorial.active())) { box.hidden = true; return; }
    const F = (GD_.frames || {}).frames || [], line = w => { const f = F.find(z => z.id === w.tid) || {}; return w.why === 'time' && f.workName ? `${WORK_CALL[f.workName] || f.workName}할 줄 아는 분이 아직 안 오셨어요.` : '위험해서 아무도 안 가요'; };
    const G = {}; for (const w of W) { const t = line(w); (G[t] = G[t] || []).push(w); }
    const PMW = { pricey: '여관보다 비싸서', nodish: '맞는 요리가 없어서', soldout: '그릇이 떨어져서', full: '앉을 자리가 없어서' };
    const NMW = PM.filter(p => p.why === 'nomat' && p.n > 0).map(p => [`재료가 없어 마을로 간 모험가 ${p.n}명 — ${((Gm.FAC || []).find(f => f.id === p.fac) || {}).name || '시설'} · ${(MATS[p.mat] || {}).name || ''}`, null]);   // 화-19 [임시 글]
    const rows = NMW.concat(PM.filter(p => PMW[p.why] && p.n > 0).map(p => [`밥을 못 먹고 떠난 모험가 ${p.n}명 — ${PMW[p.why]}`, null])).concat(Object.entries(G)).concat(CW);   // [임시 글] · 화-32: 마을 손님은 맨 뒤
    // 2026-12-08 5-64 ② (결정 42-142 · 42-147): 「경고」 칸을 없애고 목표 칸의 아랫줄로 — 빨간 점 + 가장 급한 하나(맨 윗줄) + 둘 이상이면 「외 n」 [임시 글] · 그 줄을 누르면 지금 경고 줄을 눌렀을 때와 같은 곳 · 오른쪽에 그곳의 낱말 [임시]
    //   튜토리얼이 목표 칸을 쓰는 동안(.tut)에는 얹지 않음 · 경고가 없으면 아랫줄은 목표의 글 그대로(goalShow가 다시 그림)
    box.hidden = true; if (!gb || gb.hidden || gb.classList.contains('tut')) return;
    const [t0, L0] = rows[0], go = L0 === 'fac' ? ['f', '', '시설'] : L0 ? ['q', L0[0].qid, `의뢰서 ${L0.length}`] : ['m', '', '메뉴판'];
    const html = `<div class="goal-d warn goal-w" data-gw="${go[0]}" data-gwq="${go[1]}" title="눌러서 ${go[2]} 열기"><i></i><span>${esc(t0)}${rows.length > 1 ? `<small> 외 ${rows.length - 1}</small>` : ''}</span><em>${go[2]}</em></div>`;
    const gd = gb.querySelector('.goal-d'); if (gd) gd.outerHTML = html; else gb.insertAdjacentHTML('beforeend', html);
  }
  UI.goalWarnGo = el => { const k = el.dataset.gw; if (k === 'raid') { UI.open('raid'); return; } if (k === 'm') UI.open('meals'); else if (k === 'f') UI.open('fac'); else { if (el.dataset.gwq) qSel = +el.dataset.gwq; UI.open('board'); } };   // 5-64 ② · 42-147: 목표 칸의 경고 줄 → 그곳
  // 목표 안내판 (2026-11-16 동료 피드백 "초반에 뭘 해야 할지 모르겠음" → 가안: 늘 보이는 작은 판). 누르면 리퀘스트 장
  function goalShow() {
    setTimeout(blockShow, 0);   // 2026-11-27 바닥 6: 목표 판 아래 「지금 막힌 곳」
    const box = q('#goalBox'); if (!box || !Gm.mainView) return;
    if (root.Tutorial && (root.Tutorial.goalOwn ? root.Tutorial.goalOwn() : root.Tutorial.active && root.Tutorial.active())) { if (root.Tutorial.goalPaint) root.Tutorial.goalPaint(); return; }   // 2026-11-23 버그 8: 첫 리퀘스트가 돌아올 때까지 포함 · 기본 튜토리얼 동안은 튜토리얼 목표 (tutorial.js goalPaint)
    const m = Gm.mainView(s), R = s.req ? s.req.open : [], cnt = st => R.filter(r => r.state === st).length;
    const nOpen = cnt('open'), nGo = R.length - nOpen;
    let k = '다음 목표', t = '', bar = null, d = '', dc = '', main = false;
    if (m.state === 'done' || s.grade > 0) { k = '목표 달성'; t = `길드가 <b>${GR[s.grade]}급</b>이 되었어요`; d = '모험가 관리소를 지으면 2차 전직을 제안할 수 있어요.'; }
    else if (m.state === 'none') {
      { const N = Gm.mainNeed ? Gm.mainNeed(s) : { need: m.need, done: m.doneN, by: 'req' }; t = N.by === 'boss' ? `보스 해내기 <b>${N.done} / ${N.need}</b>` : `리퀘스트 들어주기 <b>${N.done} / ${N.need}</b>`; bar = N.done / N.need; }   // 화-25: mainNeed
      if (nOpen) d = `고를 수 있는 리퀘스트 ${nOpen}건${nGo ? ` · 진행 중 ${nGo}건` : ''}`;   // 5-64 ③: 「새 리퀘스트 n건이 왔어요…」 줄을 뺌 — 아래 메뉴 「리퀘스트」의 빨간 숫자는 그대로
      else if (nGo) d = `리퀘스트 ${nGo}건을 들어주는 중이에요.`;
      else d = '새 리퀘스트를 기다리는 중이에요. 마을이 커지면 찾아와요.';
    } else {
      main = true; k = '메인 퀘스트'; t = '「다리를 지켜라」';
      if (m.state === 'offer') { d = '메인 퀘스트가 왔어요. 받으면 2주 뒤 침공이 시작돼요.'; dc = 'new'; }
      else if (m.state === 'set') { t = `「다리를 지켜라」 침공까지 <b>${m.left}주</b>`; if (m.blocked) { d = '침공 대비: 모든 의뢰 출발 금지'; dc = 'warn'; } else d = '식사와 물약을 준비하고 모험가를 마을에 남겨 두세요.'; }
      else if (m.state === 'live') { t = '「다리를 지켜라」 침공 중'; d = '마을 다리를 지키는 중이에요.'; dc = 'warn'; }
      else if (m.state === 'cool') { d = `재도전까지 ${m.cool}주 · 리퀘스트 장에서 다시 받을 수 있어요.`; }
    }
    box.classList.toggle('main', main);
    box.innerHTML = `<div class="goal-k">${k}</div><div class="goal-t">${t}</div>${bar != null ? `<div class="goal-b"><i style="width:${Math.round(Math.min(1, bar) * 100)}%"></i></div>` : ''}${d ? `<div class="goal-d ${dc}">${d}</div>` : ''}${raidGoalHtml()}`;
  }
  UI.goalShow = goalShow;
  function raidGoalHtml() {   /* 107절 5 · 시안 03-1: 예고가 있는 동안 「다음 목표」 카드에 붉은 점 줄 + [준비] → 리퀘스트 장의 침공 카드 [임시 글] */
    const v = Gm.raidView ? Gm.raidView(s) : null; if (!v || v.st !== 'notice') return '';
    const t = v.blocked ? `다음 주 침공 — 모든 출발이 막혔습니다` : `${v.left}주 뒤 침공 — ${v.name ? (v.rt ? esc(josa(v.name, '이', '가')) : esc(v.name) + '가') + ' 옵니다' : v.rt ? '막을 방향을 고르지 않았습니다' : '무엇이 오는지 모릅니다'}`;
    return `<div class="goal-w goal-r" data-gw="raid" style="display:flex;align-items:center;gap:8px;margin-top:7px;padding:5px 8px;border:1px dashed #c9a46a;border-radius:6px;color:#9a3b26;font:700 14px/1.3 'MaruBuri','Malgun Gothic','Apple SD Gothic Neo',system-ui,sans-serif;cursor:pointer"><i style="width:8px;height:8px;border-radius:4px;background:#c0453a;flex:none"></i><span style="flex:1">${t}</span><em style="font-style:normal;font-size:12px;padding:1px 7px;border:1px solid #9a6a3a;border-radius:5px;color:#6b4a2e">준비</em></div>`;
  }
  function goldShow() {
    const el = q('#hGold'), to = Math.round(s.gold); el.classList.toggle('neg', s.gold < 0); { const lb = el.closest('.stat') && el.closest('.stat').querySelector('.lb'); if (lb) { lb.textContent = s.gold < 0 ? '금고 적자' : '금고'; lb.classList.toggle('neg', s.gold < 0); } }   // 2026-11-17 경제 개편 V2 결정 7: 마이너스인 동안 지출 행동이 막혔음을 알림
    if (goldOf !== s) { goldOf = s; goldTo = goldNow = to; cancelAnimationFrame(goldRaf); el.textContent = fmt(to); return; }
    if (to === goldTo) return;
    const d = to - goldTo, box = el.closest('.stat') || el.parentNode, f = document.createElement('i');
    f.className = 'gfx ' + (d > 0 ? 'up' : 'down'); f.textContent = (d > 0 ? '+' : '−') + fmt(Math.abs(d)) + 'G'; goldFx++;
    { const br = box.getBoundingClientRect(), er = el.getBoundingClientRect(), k = box.offsetWidth ? br.width / box.offsetWidth : 1; f.style.left = ((er.left + er.width / 2 - br.left) / k) + 'px'; f.style.top = ((er.top + er.height / 2 - br.top) / k) + 'px'; }   // 2026-11-24 사용자: 숫자 자리에서 시작 · +는 초록으로 위로, −는 빨강으로 아래로 사라짐 (시안 fix_1124/2b)
    box.appendChild(f); setTimeout(() => f.remove(), 1300);
    // 로비의 접수대 위에도 같은 숫자를 띄움 (2026-11-16 15:28 사용자: "상단 HUD와 함께 보여지게"). 마을 화면 · 책이 펼쳐진 동안에는 띄우지 않음
    if (root.Iso && !(root.Town && root.Town.active) && !popup) { const c = document.createElement('i'), at = root.Iso.COUNTER_AT; c.className = 'gfx-desk ' + (d > 0 ? 'up' : 'down'); c.textContent = f.textContent; c.style.left = (at[0] + 105 + ((goldFx % 3) - 1) * 26) + 'px'; c.style.top = (at[1] - 8) + 'px'; stage.ui.appendChild(c); setTimeout(() => c.remove(), 1500); }
    el.classList.remove('gup', 'gdown'); void el.offsetWidth; el.classList.add(d > 0 ? 'gup' : 'gdown');
    goldTo = to; const from = goldNow, t0 = performance.now(), dur = 450;
    cancelAnimationFrame(goldRaf);
    const tick = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3); goldNow = Math.round(from + (to - from) * e); el.textContent = fmt(goldNow); if (k < 1) goldRaf = requestAnimationFrame(tick); else { goldNow = to; el.textContent = fmt(to); } };
    goldRaf = requestAnimationFrame(tick);
  }
  function raidCardHtml(v) {   /* 107절 5 · 시안 03-2: 리퀘스트 장의 침공 카드 (던전 카드의 꼴) [임시 글] */
    const odd = v.odds != null ? v.odds : null;
    return `<button class="rq-dg ${rqSel === 'raid' ? 'on' : ''}" data-rq="raid" style="border:2px dashed #c9a46a"><span class="tx"><span class="t1"><i class="gv" style="background:#9a3b26">침공</i>${v.name ? esc(v.name) : '무언가 몰려옵니다'}<small>${v.left}주 뒤${v.blocked ? ' · 출발 금지' : ''} · ${v.rt ? (v.rt.dir != null ? v.rt.diffName : '방향을 고르지 않음') : v.big ? '규모가 크다' : '규모가 작다'}</small></span>
      <span class="pb"><u style="width:${odd != null ? odd : 0}%${v.rt && odd != null ? `;background:${rtOddC(odd)}` : ''}"></u></span><small>${odd != null ? `대비도 ${v.rt ? rtOddTx(odd) : odd}` : '정찰하면 대비도가 보입니다'}</small></span></button>`;
  }
  /* 134절 가 (VN-28 · VN-24 · K-17 · 결정 42-389 · 42-394): 리퀘스트의 침공 쪽을 한 장으로 — 머리 · 때의 띠 · 차례와 대비도 · 대비 의뢰 여섯 줄(늘 같은 자리) · 아래 단추 셋.
     규칙은 지금의 함수(raidScout · raidOp · raidOpWhy · raidOpView · raidView)를 그대로 부름 — 화면만. 이름 여섯은 화면에서만 바꿈(기록 · 상태의 글은 OPNM으로 바꾸어 보임 — 해시가 그대로이게) [임시 글] */
  const OPNM = { scout: '정찰하기', opVan: '선발대 보내기', opNest: '둥지 불태우기', opWeak: '약점 캐기', opTrap: '함정 설치', opBar: '방책 보강하기' };
  const OPK6 = ['scout', 'opVan', 'opNest', 'opWeak', 'opTrap', 'opBar'], OPNUM = ['①', '②', '③', '④', '⑤', '⑥'], SZN = ['작게', '보통', '크게'];
  const OPNM_OLD = { '선발대 치기': '선발대 보내기', '함정 깔기': '함정 설치', '방책 세우기': '방책 보강하기' }, OPJ = { 을: '를', 이: '가', 은: '는', 과: '와' };
  const opNameFix = x => String(x).replace(/(선발대 치기|함정 깔기|방책 세우기)(을|은|과)?/g, (m, n, j) => OPNM_OLD[n] + (j ? OPJ[j] || j : '')).replace(/다리에 방책을 세웠습니다/g, `${Gm.RTON && s && Gm.RTON(s) ? '길목' : '다리'}의 방책을 보강했습니다`);   /* 135절 나 (K-43): 방책 보강의 기록 글 · 방어 건물 「돌 방책」의 「다리 앞에 … 세웠습니다」는 그대로 */   /* 134절 가: 기록 · 알림에 나오는 옛 이름 → 새 이름(화면에서만 · 규칙의 글은 그대로) — 새 이름은 모두 모음으로 끝나 조사도 맞춤 */
  UI.opName = opNameFix;
  const opFxTxt = f => String(f).replace('1차에 닿은', '1차 방어선에 닿은').replace(/물결/g, '무리');   /* 138절 마-3 (VN-41): 이 화면의 글은 「무리」 */
  let rxSz = {}, rxWho = {}, rxMan = {}, rxDD = null;   /* 167절 나 (V-35): rxMan = 목록에서 직접 고른 줄 — 책을 닫거나 다른 쪽으로 가면 비움 */   /* 고른 규모 · 사람(줄마다) · 열린 드롭다운 {k, t: 'sz' | 'who'} */
  const rcfg = k => { const B = (root.GAME_DATA && root.GAME_DATA.balance && root.GAME_DATA.balance.raid) || {}, C = (s.cfg && s.cfg.raid) || {}; return C[k] != null ? C[k] : B[k]; };
  const rxNo = id => { const a = s.advs.find(x => x.id === id); if (!a || !a.alive) return '없음'; if (a.state === 'injured') return '부상'; if (a.train && a.train.k === 'scout') return a.train.op ? '작전 중' : '정찰 중'; if (a.train || a.state !== 'town' || a.sub === 'prep') return '의뢰 중'; return null; };   /* 134절 가: 사람 자체의 까닭(의뢰 중 · 부상 · 작전 중) */
  /* 163절 나 (42-499 ~ 42-501): V7은 나가 있는 사람도 목록에 — 「지금 바로」 → 「예약」 → 「예약됨 · 못 감」의 차례 · 묶음 안은 가망 · 그다음 명부의 차례 */
  const rsvP = () => !!(s && Gm.rsvPrepOn && Gm.rsvPrepOn(s));
  function rx7List(base) {
    const ix = new Map(s.advs.map((a, i) => [a.id, i])), G = { now: 0, rsv: 1, chg: 2, taken: 3, no: 3 };   /* 170절 나: 예약됨(바꿀 수 있음)은 예약 다음 */
    const L = base.map(x => { const a = s.advs.find(y => y.id === x.id); return { x, a, c: a ? Gm.prepCand(s, a) : { mode: 'no', txt: '없음' } }; }).filter(o => o.a && o.a.alive);
    return L.sort((m, n) => (G[m.c.mode] - G[n.c.mode]) || (n.x.p - m.x.p) || (ix.get(m.x.id) - ix.get(n.x.id))); }
  function rx7Items(k, L, cur) {
    return L.map(({ x, a, c }) => { const ok = c.mode === 'now' || c.mode === 'rsv' || c.mode === 'chg', txt = c.mode === 'now' ? `${x.p}% · 지금 바로` : c.mode === 'chg' ? `${x.p}% · ${c.txt}` : c.mode === 'rsv' ? `${x.p}% · 예약 — ${c.hurt ? '나으면' : '돌아오면'} 출발` : c.txt;
      return `<button class="rx-mi${ok ? '' : ' no'}${cur && x.id === cur.x.id ? ' on' : ''}" data-rx="who:${k}:${x.id}" ${ok ? '' : 'disabled'}${c.tip ? ` title="${esc(c.tip)}"` : ''}><span><b>${esc(x.name)}</b><small>${esc(x.cls)} Lv ${x.lv}</small></span><em class="${c.w ? 'w' : ''}">${esc(txt)}</em></button>`; }).join(''); }
  const rx7Pick = (k, L) => { const ok = o => o.c.mode === 'now' || o.c.mode === 'rsv' || o.c.mode === 'chg'; return (rxMan[k] && L.find(o => o.x.id === rxWho[k] && ok(o))) || ((rxMan[k] = false), L.find(o => o.c.mode === 'now')) || L.find(o => o.c.mode === 'rsv') || null; };   /* 고른 사람이 없으면 가장 높은 「지금 바로」 · 없으면 예약의 맨 위 [출발값] */
  /* 170절 나 (42-518) · 174절 다 (42-527 · K-70): 「켄트는 보스에 예약되어 있습니다 — 누르면 보스에서 빠지고 정찰을 예약합니다」 — 늘 종류만 · 일의 이름은 마우스를 올리면 */
  const swLine = (a, L, to) => `<span title="${esc(opNameFix(L.nm))}">${esc(`${josa(a.name, '은', '는')} ${L.k}에 예약되어 있습니다 — 누르면 ${L.k}에서 빠지고 ${josa(to, '을', '를')} 예약합니다`)}</span>`;
  function swToast(o) { for (const x of o.notes || []) toast(opNameFix(x), 'warn'); if (o.swap) toast(opNameFix(o.swap), 'grow'); }   /* 빠진 파티의 알림 → 바꾼 알림 */
  const isPrep = a => a.state === 'town' && !a.train && a.sub === 'prep';
  const rsvLateTx = a => a && Gm.rsvEstT && Gm.rsvEstT(s, a) != null ? ' · 늦으면 예약이 취소되고 돈을 돌려받습니다' : '';   /* 190절 가: 돌아오는 때를 어림으로 센 사람(준비 중 · 원정 중)의 예약 줄 [임시 글] — 대비 의뢰는 「예약됨」 줄에만(예약 앞의 줄은 글이 목록의 폭을 넘음) */
  const rx7Away = (a, c, what) => { const pre = isPrep(a); return `${esc(josa(a.name, '은', '는'))} ${pre ? '원정을 떠날 준비 중' : Gm.rsvAwayTxt(s, a)}입니다 — ${c.hurt ? '나으면' : pre ? '다녀오면' : '돌아오면'} ${what}`; };   /* 167절 라 (V-37): 의뢰를 받고 떠날 준비 중인 사람은 [출발값] */
  function raidPageHtml(v) {
    const R = s.raid || {}, BPW = Gm.BPW(s), lead = rcfg('opLead') != null ? rcfg('opLead') : 4, pLead = rcfg('placeLead') != null ? rcfg('placeLead') : 30;
    const O = Gm.raidOpView ? Gm.raidOpView(s, null, 1) : null, SDK = [['wolf', 'wolf_alpha'], ['bat', 'batboss'], ['wraith', 'wraithboss']][v.k] || ['wolf', 'wolf_alpha'];
    /* 1. 머리 */
    let h = `<div class="rx-pg"><div class="rx-hd"><i class="rx-tag">침공</i><b>${v.name ? esc(v.name) : '정체 모를 적'}</b><span class="rx-hr"><span>${v.left}주 뒤 · ${v.k + 1}번째 침공 · ${v.big ? '규모가 크다' : '규모가 작다'}</span><span>정찰 <i class="rx-dots">${[0, 1, 2].map(i => i < v.scout ? '●' : '○').join('')}</i> ${v.scout} / 3</span></span></div>`;
    /* 2. 때의 띠 — 왼쪽 끝 = 예고가 온 때 · 점 = 대비 의뢰가 열림(opLead주 전) · 모험가를 세움(placeLead 박자 전) · 침공 */
    { const t0 = (R.nw != null ? R.nw : s.week) * BPW, t1 = (R.at != null ? R.at : s.week + 1) * BPW, span = Math.max(1, t1 - t0), f = x => Math.max(0, Math.min(1, (x - t0) / span)) * 100, now = f(s.tick), pOp = f(t1 - lead * BPW), pPl = f(t1 - pLead);
      const left = Math.max(0, Math.ceil((t1 - s.tick) / BPW)), dl = Math.max(1, Math.ceil(pLead / BPW)) + '주';   /* 141절 바-7 (K-52): 한 주로 나뉘지 않으면 올려서 「n주 전」 */   /* 138절 (V-20): 「1주 전」 — 보이는 글에 「일」을 쓰지 않음(42-401) */
      const pPlD = Math.min(pPl, 88);   /* 136절: 「모험가를 세움」 점은 시안처럼 88%를 넘지 않게(침공의 글과 겹치지 않게 — 3일 전은 띠의 95%쯤) */
      h += '<!--§B-->';
      h += `<div class="rx-band"><i class="rx-line"></i><i class="rx-fill" style="width:${now.toFixed(1)}%"></i><span class="rx-tk" style="left:${pOp.toFixed(1)}%"><b>대비 의뢰가 열림</b>${lead}주 전</span><span class="rx-tk" style="left:${pPlD.toFixed(1)}%"><b>모험가를 세움</b>${dl} 전</span><span class="rx-tk" style="left:100%"><b>침공</b></span><i class="rx-nd" style="left:${now.toFixed(1)}%"></i><span class="rx-nl${now < 12 ? ' l' : now > 88 ? ' r' : ''}" style="left:${now.toFixed(1)}%">지금 · ${left}주 전</span></div>`; }   /* 136절 (42-397): 시안 V7_1216_raid_onepage.html의 .tlw · .tk 그대로 · 135절 다: 끝에 가까우면 「지금」 글을 안쪽으로 */
    /* 3. 차례 셋 + 대비도(지금 화면이 보이던 것 그대로) */
    const sil = w => `<i class="rq-sil"><i style="background-image:url(assets/expedition_sd/mon_${SDK[w.boss ? 1 : 0]}_idle.webp)"></i><b>?</b></i>`, col = w => `<i class="rx-mon" style="background-image:url(assets/expedition_sd/mon_${SDK[w.boss ? 1 : 0]}_idle.webp)"></i>`;
    h += '<!--§M-->';
    h += `<div class="rx-mid"><div class="rx-wvs">${v.waves.map((w, i) => `<div class="rx-wv"><em>${['①', '②', '③'][i]}</em>${w.name ? col(w) : sil(w)}<small>${w.name ? `${esc(w.name)}${w.n != null && !w.boss ? ' ×' + w.n : ''}` : '&nbsp;'}</small></div>`).join('')}</div>
      <div class="rx-odds"><b>대비도${v.odds != null ? ` <small>${v.odds}</small>` : ''}</b><i class="rx-bar"><u style="width:${v.odds != null ? v.odds : 0}%;background:${v.odds == null ? 'transparent' : v.odds >= 60 ? '#7aa35a' : v.odds >= 40 ? '#d9a441' : '#c0453a'}"></u></i><small>${v.favCls ? `유리한 직업: ${esc(v.favCls.join(' · '))}${v.lack ? ` · <span class="rx-why">${esc(v.lack)}</span>` : ''}` : '정찰하면 보입니다'}${v.scout >= 1 && v.scout < 3 ? '<br>우두머리는 정찰 3단계에서 알아냅니다.' : ''}</small></div></div>`;
    /* 4. 침공 대비 의뢰 여섯 줄 */
    const nOut = (v.prep || []).length;
    h += '<!--§R-->';
    h += `<div class="rx-h"><b>침공 대비 의뢰</b> <small>${nOut} / ${v.slots}건 · 보상은 금고에서 냅니다 · 못 해내도 돌려받지 못합니다</small></div><div class="rx-list${rsvP() ? ' rx7' : ''}">`;   /* 163절 다: rx7 = 한 칸 72 */
    const dd = (k, kind, label, items, dim) => { const on = rxDD && rxDD.k === k && rxDD.t === kind; return `<span class="rx-dd${on ? ' on' : ''}"><button class="bx-b" data-rx="dd:${k}:${kind}" ${dim ? 'disabled' : ''}>${label} ▾</button>${on ? `<span class="rx-menu${OPK6.indexOf(k) >= 4 ? ' up' : ''}">${items}</span>` : ''}</span>`; };   /* 아래 두 줄은 위로 펼침(장 밖으로 잘리지 않게) */
    const row = (k, i, st, right, sub) => `<div class="rx-row ${st}" data-rxrow="${k}"><div class="rx-r1"><b>${OPNUM[i]} ${OPNM[k]}</b><span class="rx-ctl">${right}</span></div><div class="rx-r2">${sub}</div></div>`;
    const NEXT = v.rt ? ['', '첫째 · 둘째 무리와 대비도', '무리마다의 수와 특성', '셋째 무리와 우두머리'] /* 198절 바 [임시 글] */ : ['', '상대와 유리한 직업', '차례마다의 수', '우두머리'];
    OPK6.forEach((k, i) => {
      if (k === 'scout') {
        const out = (R.prep || []).find(p => p.kind === 'scout');
        if (out && out.rsv) { const a = s.advs.find(x => x.id === out.aid); h += row(k, i, 'out rsv', `<em class="rx-out">예약됨</em><button class="bx-b" data-rx="cx:${out.id}">예약 취소</button>`, `${esc(josa(a ? a.name : '', '이', '가'))} 돌아오면 출발 · 가망 ${Math.round(out.p * 100)}% · ${out.cost}G 냄${rsvLateTx(a)}`); return; }   /* 163절 다 ④ */
        if (out) { const a = s.advs.find(x => x.id === out.aid), back = Math.max(0, Math.ceil((out.until - s.tick) / BPW)); h += row(k, i, 'out', '<em class="rx-out">나가 있음</em>', `${esc(josa(a ? a.name : '', '이', '가'))} 가는 중 · ${back ? back + '주 뒤' : '곧'} 돌아옴 · 가망 ${Math.round(out.p * 100)}%`); return; }
        if (v.scout >= 3) { h += row(k, i, 'done', '<em class="rx-ok">✓ 해냄</em>', '3 / 3 · 다 알아냈습니다'); return; }
        const rw = v.scoutWhy; if (rw && !/모자랍니다|2건까지/.test(rw)) { h += row(k, i, 'no', `<em class="rx-why">${esc(rw)}</em>`, `${v.scout} / 3 · 다음에 알아낼 것: ${NEXT[v.scout + 1]}`); return; }
        if (rsvP()) { const L7 = rx7List(v.roster || []), c7 = rx7Pick('scout', L7); rxWho.scout = c7 ? c7.x.id : null; const isR = c7 && c7.c.mode === 'rsv', isC = c7 && c7.c.mode === 'chg';   /* 163절 나 · 다 ③ */
          const why7 = isR || isC ? Gm.raidRsvWhy(s, 'scout', null, null, c7.x.id, isC) : (Gm.raidScoutWhy(s, rxWho.scout) || (c7 ? null : '갈 사람이 없습니다'));
          h += row(k, i, 'can', dd('scout', 'who', c7 ? `${esc(c7.x.name)} · ${c7.x.p}%` : '갈 사람 없음', rx7Items('scout', L7, c7), !L7.length) + `<button class="bx-b go" data-rx="go:scout" ${why7 ? `disabled title="${esc(why7)}"` : ''}>${isC ? '바꾸기' : isR ? '예약' : '보내기'} ${fmt(v.cost)}G</button>`, isC ? swLine(c7.a, c7.c.L, '정찰') : isR ? rx7Away(c7.a, c7.c, '정찰을 떠납니다') : `${v.scout} / 3 · 다음에 알아낼 것: ${NEXT[v.scout + 1]}`); return; }
        const L = (v.roster || []).slice().sort((x, y) => (!!rxNo(x.id) - !!rxNo(y.id)) || (y.p - x.p)), cur = L.find(a => a.id === rxWho.scout && !rxNo(a.id)) || L.find(a => !rxNo(a.id)) || null; rxWho.scout = cur ? cur.id : null;
        const why = Gm.raidScoutWhy(s, rxWho.scout) || (cur ? null : '갈 사람이 없습니다');
        const items = L.map(a => { const no = rxNo(a.id); return `<button class="rx-mi${no ? ' no' : ''}${cur && a.id === cur.id ? ' on' : ''}" data-rx="who:scout:${a.id}" ${no ? 'disabled' : ''}><b>${esc(a.name)}</b><small>${esc(a.cls)} Lv ${a.lv}</small><em>${no ? esc(no) : a.p + '%'}</em></button>`; }).join('');
        h += row(k, i, 'can', dd('scout', 'who', cur ? `${esc(cur.name)} · ${cur.p}%` : '갈 사람 없음', items, !L.length) + `<button class="bx-b go" data-rx="go:scout" ${why ? `disabled title="${esc(why)}"` : ''}>보내기 ${fmt(v.cost)}G</button>`, `${v.scout} / 3 · 다음에 알아낼 것: ${NEXT[v.scout + 1]}`); return;
      }
      const K = O && O.list.find(x => x.key === k); if (!K) { h += row(k, i, 'no', '<em class="rx-why">사전 작전이 꺼져 있습니다</em>', ''); return; }
      const fxs = z => `${opFxTxt(K.fx)} ${K.unit === '+' ? '+' + K.sizes[z].fx : '−' + K.sizes[z].fx + '%'}`;
      const out = (O.prep || []).find(p => p.key === k);
      if (out && out.rsv) { h += row(k, i, 'out rsv', `<em class="rx-out">예약됨</em><button class="bx-b" data-rx="cx:${out.rsv}">예약 취소</button>`, `${esc(josa(out.who || '', '이', '가'))} 돌아오면 출발 · ${SZN[out.size]} · 가망 ${out.p}% · ${out.cost}G 냄${rsvLateTx(s.advs.find(x => x.id === out.aid))}`); return; }   /* 163절 다 ④ */
      if (out) { h += row(k, i, 'out', '<em class="rx-out">나가 있음</em>', `${esc(josa(out.who || '', '이', '가'))} 가는 중 · ${SZN[out.size]} · ${out.back ? out.back + '주 뒤' : '곧'} 돌아옴 · 가망 ${out.p}%`); return; }
      if (K.done) { const z = ((R.ops || {})[k] || {}).size || 0; h += row(k, i, 'done', '<em class="rx-ok">✓ 해냄</em>', `${fxs(z)} (${SZN[z]})`); return; }
      const failed = (R.olog || []).filter(o => o.key === k && !o.ok).pop(), fa = failed ? s.advs.find(x => x.id === failed.aid) : null;
      const soft = w => !w || /모자랍니다|2건까지|있어야 합니다|규모를|갈 사람/.test(w);
      const hard = [0, 1, 2].map(z => K.sizes[z].why).every(w => w && !soft(w)) ? K.sizes[0].why : null, barNo = k === 'opBar' && K.sizes.every(z => z.why && /있어야 합니다/.test(z.why)) ? K.sizes[0].why : null;
      if (hard || barNo) { h += row(k, i, 'no', `<em class="rx-why">${esc(hard || barNo)}</em>`, k === 'opBar' ? `방책의 처음 내구 +${K.sizes[1].fx} · 창고의 참나무 가지 ${O.mats}개 · 사람과 돈은 들지 않습니다` : esc(opFxTxt(K.fx)) + (k === 'opWeak' ? '을 깎습니다' : '')); return; }
      let z = rxSz[k] != null ? rxSz[k] : 1; rxSz[k] = z;
      const zItems = K.sizes.map(x => `<button class="rx-mi${x.z === z ? ' on' : ''}${x.why && /모자랍니다|있어야 합니다/.test(x.why) ? ' no' : ''}" data-rx="sz:${k}:${x.z}"><b>${SZN[x.z]} ${k === 'opBar' ? `가지 ${x.mat}개` : x.cost + 'G'}</b><small>${esc(k === 'opBar' ? '방책 +' + x.fx : fxs(x.z).split(/\s+/).slice(-2).join(' '))}${x.z === 2 && k !== 'opBar' ? ` · 못 해내면 ${O.hurt}주 다침` : ''}</small></button>`).join('');
      const zLab = `${SZN[z]} ${k === 'opBar' ? `· 가지 ${K.sizes[z].mat}개` : K.sizes[z].cost + 'G'}`;
      if (k === 'opBar') { const w = Gm.raidOpWhy(s, 'opBar', z, null); h += row(k, i, 'can', dd(k, 'sz', zLab, zItems) + `<button class="bx-b go" data-rx="go:opBar" ${w ? `disabled title="${esc(w)}"` : ''}>보강하기</button>`, `방책의 처음 내구 +${K.sizes[z].fx} · 창고의 참나무 가지 ${O.mats}개 · 사람과 돈은 들지 않습니다`); return; }
      if (rsvP()) { const L7 = rx7List((Gm.raidOpView(s, k, z) || {}).roster || []), c7 = rx7Pick(k, L7); rxWho[k] = c7 ? c7.x.id : null; const isR = c7 && c7.c.mode === 'rsv', isC = c7 && c7.c.mode === 'chg';   /* 163절 나 · 다 ③ */
        const why7 = isR || isC ? Gm.raidRsvWhy(s, 'op', k, z, c7.x.id, isC) : (Gm.raidOpWhy(s, k, z, rxWho[k]) || (c7 ? null : '갈 사람이 없습니다'));
        h += row(k, i, 'can', dd(k, 'sz', zLab, zItems) + dd(k, 'who', c7 ? `${esc(c7.x.name)} · ${c7.x.p}%` : '갈 사람 없음', rx7Items(k, L7, c7), !L7.length) + `<button class="bx-b go" data-rx="go:${k}" ${why7 ? `disabled title="${esc(why7)}"` : ''}>${isC ? '바꾸기' : isR ? '예약' : '보내기'} ${K.sizes[z].cost}G</button>`, isC ? swLine(c7.a, c7.c.L, OPNM[k]) : isR ? rx7Away(c7.a, c7.c, `${OPNM[k]}${josa(OPNM[k], '을', '를').slice(OPNM[k].length)} 떠납니다`) : `${esc(fxs(z))}${failed ? ` · <span class="rx-why">앞에는 못 해냄${failed.size === 2 && fa ? ` (${esc(josa(fa.name, '이', '가'))} ${O.hurt}주 다침)` : ''}</span>` : ''}`); return; }
      const RO = (Gm.raidOpView(s, k, z) || {}).roster || [], L = RO.slice().sort((x, y) => (!!rxNo(x.id) - !!rxNo(y.id)) || (y.p - x.p)), cur = L.find(a => a.id === rxWho[k] && !rxNo(a.id)) || L.find(a => !rxNo(a.id)) || null; rxWho[k] = cur ? cur.id : null;
      const why = Gm.raidOpWhy(s, k, z, rxWho[k]) || (cur ? null : '갈 사람이 없습니다');
      const items = L.map(a => { const no = rxNo(a.id); return `<button class="rx-mi${no ? ' no' : ''}${cur && a.id === cur.id ? ' on' : ''}" data-rx="who:${k}:${a.id}" ${no ? 'disabled' : ''}><b>${esc(a.name)}</b><small>${esc(a.cls)} Lv ${a.lv}</small><em>${no ? esc(no) : a.p + '%'}</em></button>`; }).join('');
      h += row(k, i, 'can', dd(k, 'sz', zLab, zItems) + dd(k, 'who', cur ? `${esc(cur.name)} · ${cur.p}%` : '갈 사람 없음', items, !L.length) + `<button class="bx-b go" data-rx="go:${k}" ${why ? `disabled title="${esc(why)}"` : ''}>보내기 ${K.sizes[z].cost}G</button>`, `${esc(fxs(z))}${failed ? ` · <span class="rx-why">앞에는 못 해냄${failed.size === 2 && fa ? ` (${esc(josa(fa.name, '이', '가'))} ${O.hurt}주 다침)` : ''}</span>` : ''}`);
    });
    h += '</div>';
    /* 5. 아래 단추 셋 */
    const fortOn = Gm.FTON && Gm.FTON(s), plOn = !!v.lines, plOk = plOn && v.lines.open;
    h += '<!--§F-->';
    h += `<div class="rx-foot">${v.rt ? `<span><button class="bx-b${v.rt.gift ? ' rt-giftb' : ''}" data-rdgo="fort">건물 짓기</button><small${v.rt.gift ? ` class="rt-gift">영주의 일꾼 ${v.rt.gift}번 남음 · 무료로 1채` : '>방어 건물을 짓습니다'}</small></span>` /* 198절 라-5 */ : fortOn ? '<span><button class="bx-b" data-rdgo="fort">방어선 보기</button><small>방어 건물을 짓습니다</small></span>' : ''}${plOn ? `<span><button class="bx-b" data-rdgo="place" ${plOk ? '' : 'disabled title="침공 1주 전부터 세울 수 있습니다"'}>모험가 세우기</button><small class="${plOk ? '' : 'rx-why'}">침공 1주 전부터</small></span>` : ''}</div><!--§E--></div>`;   /* 138절 마-1: 1주 전부터 */
    return h;
  }
  function rxClick(el) {   /* 134절 가: 한 장의 누름 — 드롭다운 · 고르기 · 보내기 */
    const [a, k, x] = el.dataset.rx.split(':');
    if (a === 'dd') rxDD = rxDD && rxDD.k === k && rxDD.t === x ? null : { k, t: x };
    else if (a === 'sz') { rxSz[k] = +x; rxDD = null; }
    else if (a === 'who') { rxWho[k] = +x; rxMan[k] = true; rxDD = null; }
    else if (a === 'cx') { rxDD = null; const o = Gm.raidRsvCancel(s, +k); toast(o.ok ? `예약을 취소했습니다 · ${o.cost}G를 돌려받았습니다.` : o.why, o.ok ? 'info' : 'warn'); if (o.ok) hooks.changed(); }   /* 163절: 예약 취소 */
    else if (a === 'go' && rsvP() && rxWho[k] != null && (() => { const p = s.advs.find(y => y.id === rxWho[k]); return p && Gm.prepCand(s, p).mode === 'chg'; })()) { rxDD = null; const o = Gm.raidSwap(s, k === 'scout' ? 'scout' : 'op', k, rxSz[k] != null ? rxSz[k] : 1, rxWho[k]);   /* 170절 나: 바꾸기 */
      if (o.ok) { swToast(o); rxWho[k] = null; hooks.changed(); } else toast(o.why, 'warn'); }
    else if (a === 'go' && rsvP() && rxWho[k] != null && (() => { const p = s.advs.find(y => y.id === rxWho[k]); return p && Gm.prepCand(s, p).mode === 'rsv'; })()) { rxDD = null; const p = s.advs.find(y => y.id === rxWho[k]), o = Gm.raidReserve(s, k === 'scout' ? 'scout' : 'op', k, rxSz[k] != null ? rxSz[k] : 1, p.id);
      const nm = k === 'scout' ? '정찰' : OPNM[k], hurt0 = p.state === 'injured', prep0 = isPrep(p);   /* 167절 마: 아랫줄과 같은 말 */
      toast(o.ok ? `${josa(p.name, '이', '가')} ${prep0 ? '다녀오면' : hurt0 ? '나으면' : '돌아오면'} ${nm}${josa(nm, '을', '를').slice(nm.length)} 떠납니다. (예약)` : o.why, o.ok ? 'grow' : 'warn'); if (o.ok) { rxWho[k] = null; hooks.changed(); } }   /* 163절: 예약 — 값은 지금 냄 */
    else if (a === 'go') { rxDD = null; const o = k === 'scout' ? Gm.raidScout(s, rxWho.scout) : Gm.raidOp(s, k, rxSz[k] != null ? rxSz[k] : 1, k === 'opBar' ? null : rxWho[k]);
      toast(o.ok ? (k === 'opBar' ? '방책을 보강했습니다.' : `${OPNM[k]}에 보냈습니다. 한 주 뒤 돌아옵니다.`) : o.why, o.ok ? 'grow' : 'warn'); if (o.ok) { rxWho[k] = null; hooks.changed(); } }
    renderPopup();
  }
  let rdPlace = false;   /* 109절 6: 리퀘스트 장의 침공 쪽이 배치 화면인가 */
  function rpSk2(id) {   /* 115절 나-1: 배치 화면의 모험가 표 — 스킬 칸 둘(마우스를 올리면 효과) [임시] */
    const a = s.advs.find(x => x.id === id); if (!a) return ''; Gm.sk2Ensure(s, a); const N = Gm.SK2C(s).slots || 2, K = a.sk2 || [];
    return ' ' + Array.from({ length: N }, (_, i) => { const k = K[i]; if (!k) return '<span class="ux-slot skslot empty" style="display:inline-block;width:18px;height:18px;vertical-align:middle;opacity:.5" title="빈 칸"></span>'; const D = Gm.SK2D[k.id]; return `<span class="ux-slot skslot" style="display:inline-block;width:18px;height:18px;vertical-align:middle" title="${esc(D.n)} — ${Gm.SK2_TN[D.t]} · ${esc(D.e)}">${sk2Img(k.id)}</span>`; }).join(''); }
  function rpSky(id) {   /* 119절 나: 배치 화면의 3차 — 하늘 적에게 닿는지 [임시 글] */
    const a = s.advs.find(x => x.id === id); if (!a) return ''; const k = Gm.sky2Reach(s, a), T = { ok: ['닿음', '#3d6b2c'], skill: ['스킬로만', '#9a6a1c'], half: ['일반은 일부', '#9a6a1c'], none: ['닿지 않음', '#9a3b26'] }[k];
    return ` <em style="font-style:normal;font-size:12px;color:${T[1]}">· 하늘: ${T[0]}</em>`; }
  function raidPlaceHtml(v) {   /* 109절 6 · 시안 03-4: 방어선 셋(선마다 4칸 · 지형의 한 줄 풀이) · 모험가 표 · 선마다 뚫릴 확률 · 「시작」 [임시 글] */
    const skyOn = !!(Gm.SKY2ON && Gm.SKY2ON(s)), skyW = skyOn && (v.waves || []).some(w => w.sky);   /* 119절 */
    const X = v.lines, desc = ['무리마다 각자의 첫 공격 ×2', '방책이 서 있는 동안 적이 한 번에 3마리만', '마지막 선 — 넘은 적은 마을을 칩니다' + (skyW ? ' · 비행 — 전사 · 도적은 스킬로만 닿습니다' : '')], byL = [0, 1, 2].map(L => v.roster.filter(r => r.line === L)), n = v.roster.filter(r => r.line != null).length, none = !v.roster.some(r => r.ready);   /* 112-1 (M-16): 세울 수 있는 사람이 0명 [임시 글] */
    const box = L => `<div style="margin:6px 0;padding:6px 8px;border:1px solid rgba(110,72,36,.3);border-radius:8px;background:rgba(255,250,240,.7)"><b>${esc(X.names[L])}</b> <small>${desc[L]}</small>${X.brk ? ` <small style="color:${X.brk[L] >= 60 ? '#9a3b26' : '#6b4a2e'}">· 뚫릴 확률 ${X.brk[L]}%</small>` : ''}<div style="display:flex;gap:4px;margin-top:4px">${Array.from({ length: X.max }, (_, k) => { const r = byL[L][k]; return `<span style="flex:1;padding:3px 4px;border:1px dashed #c9a46a;border-radius:6px;font-size:13px;min-height:20px">${r ? `${esc(r.name)}${r.fav ? ' <em style="font-style:normal;color:#3d6b2c">유리</em>' : ''}` : ''}</span>`; }).join('')}</div></div>`;
    const row = r => `<div style="display:grid;grid-template-columns:1fr auto;gap:6px;padding:3px 0;border-bottom:1px solid rgba(110,72,36,.15)"><span><b>${esc(r.name)}</b> <small>${esc(r.cls)} Lv ${r.lv}${r.fav ? ' · <em style="font-style:normal;color:#3d6b2c">유리</em>' : ''}${!r.ready ? ' · 그날 없음' : ''}</small>${SK2ON_() ? rpSk2(r.id) : ''}${skyOn && r.line === 2 ? rpSky(r.id) : ''}</span><span>${[0, 1, 2].map(L => `<button class="ux-btn sm${r.line === L ? ' primary' : ''}" data-rpl="${r.id}:${L}" ${X.open && r.ready ? '' : 'disabled'}>${L + 1}차</button>`).join('')}<button class="ux-btn sm" data-rpl="${r.id}:x" ${X.open && r.line != null ? '' : 'disabled'}>빼기</button></span></div>`;
    return `<div class="rq-head"><div><b>방어선에 세우기</b><span>${X.wait ? `<b style="color:#9a3b26">${none ? '몬스터가 코앞입니다 — 그날 설 수 있는 모험가가 없습니다' : '몬스터가 코앞입니다 — 한 명 이상 세우고 「시작」'}</b>` : `${v.left}주 뒤 · 선마다 ${X.max}명까지 · 한 사람은 한 선에만`}</span></div></div>
      ${[0, 1, 2].map(box).join('')}${X.dist ? `<p style="margin:4px 0">대비도 <b>완승 ${X.dist.full}% · 신승 ${X.dist.narrow}% · 피해 ${X.dist.lose}%</b> <small>(지금 세운 대로 · 안 세운 선은 그냥 지나감)</small></p>` : '<p style="margin:4px 0;color:#7a5c3c"><small>정찰하면 선마다 뚫릴 확률이 보입니다</small></p>'}
      <div style="display:flex;gap:8px;margin:6px 0">${X.wait ? (none ? '<button class="ux-btn primary" data-rpbegin="1">막을 사람이 없습니다 — 그대로 맞음</button>' : `<button class="ux-btn primary" data-rpbegin="1" ${n ? '' : 'disabled title="한 명 이상 세워야 시작할 수 있습니다"'}>시작</button>`) : '<i class="bk-earmk" hidden data-ear="rdplace" data-to="침공 준비로"></i>'}</div>
      <div class="ux-h">모험가 <small>유리한 사람부터 · 세운 ${n}명${v.roster.length > 4 ? ` · 모두 ${v.roster.length}명 — 굴려서 봅니다` : ''}</small></div><div class="rp-roster" style="max-height:150px;overflow-y:auto;position:relative">${v.roster.map(row).join('')}${v.roster.length > 4 ? '<div style="position:sticky;bottom:0;height:22px;margin-top:-22px;pointer-events:none;background:linear-gradient(rgba(243,232,210,0),rgba(243,232,210,.95))"></div>' : ''}</div>`;   /* 112-3: 표가 굴러감 · 아래에 더 있으면 옅은 띠 [임시] */
  }
  UI.raidPlaceOpen = () => { rdPlace = true; UI.open('raid'); };   /* 138절 가-0: 코앞이면 「침공」 갈피의 세우기 */   /* 109절 1: 안 세운 채 침공의 박자 — 배치 화면을 엶 (defense.js가 부름) */
  /* ===== 138절 (결정 42-403 ~ 42-406 · 시안 v7_1217 raidtab_prep · raidtab_place): 「침공」 갈피 — 예고가 뜬 때부터 그 침공이 끝날 때까지 =====
     가 준비(예고 ~ 세우기 전) · 나 세우기(1주 전 ~ 코앞). 줄 · 단추의 모양은 136 · 137절 그대로, 자리와 간격만 시안대로 */
  const raidTabOn = () => { const v = Gm.raidView ? Gm.raidView(s) : null; return !!(v && (v.st === 'notice' || v.st === 'place' || v.st === 'live')); };
  let rtSeen = null, rtSel = null;   /* rtSeen: 붉은 점을 지운 때의 꼴 · rtSel: 세우기에서 고른 사람 */
  const rtKey = () => { const v = Gm.raidView(s); return v ? `${v.k}:${v.st === 'place' ? 'w' : v.lines && v.lines.open ? 'o' : 'n'}` : ''; };
  const raidDot = () => raidTabOn() && popup !== 'raid' && rtKey() !== rtSeen;   /* 예고가 처음 뜬 때 · 세울 수 있게 된 때 · 코앞 */
  const RT_ORD = ['첫째', '둘째', '셋째'];
  const RT_SD = { '들개': 'dog', '늑대': 'wolf', '멧돼지': 'boar', '까치': 'magpie', '돌슬라임': 'rock', '박쥐': 'bat', '슬라임': 'slime', '망령': 'wraith', '도적': 'thief', '고블린': 'goblin', '산적': 'bandit' }, rtPip = d => `<span class="rt-pip">${'●'.repeat(d + 1)}<i>${'●'.repeat(3 - d)}</i></span>`;   /* 198절 라 */
  let rtOddT = null; const rtOddLater = () => { clearTimeout(rtOddT); const s0 = s, t0 = performance.now(), J1 = Gm.rtPredJob(s);   /* 198절 바 · 203절 마 (K-105): 누른 뒤 0.3초에 막대가 바뀜 — 그동안 한 판씩 나눠서 셈 · 그 사이 또 옮기면 처음부터 [출발값] */
    const go = () => { if (s !== s0 || !s.raid || (s.raid.st !== 'notice' && s.raid.st !== 'place')) { rtOddT = null; return; } for (const t1 = performance.now(); J1 && J1.win == null;) if (!J1.step() && performance.now() - t1 > 60) { rtOddT = setTimeout(go, 0); return; } rtOddT = setTimeout(() => { rtOddT = null; if (s !== s0) return; if (s.raid && (s.raid.st === 'notice' || s.raid.st === 'place')) s.raid.odds = J1 ? J1.win : null; if (popup === 'raid') renderPopup(); }, Math.max(0, 300 - (performance.now() - t0))); };
    rtOddT = setTimeout(go, 0); };
  function rtParts(v) { const h = raidPageHtml(v), cut = (a, b) => h.slice(h.indexOf(a) + a.length, h.indexOf(b)); return { band: cut('<!--§B-->', '<!--§M-->'), rows: cut('<!--§R-->', '<!--§F-->'), foot: cut('<!--§F-->', '<!--§E-->') }; }
  function rtHead(v, meta) { return `<div class="rx-hd rt-hd"><b>${v.name ? esc(v.name) : '정체 모를 적'}</b><span class="rx-hr">${meta.map(x => `<span>${x}</span>`).join('')}</span></div>`; }
  function rtPrep(v) {
    const P = rtParts(v), SDK = [['wolf', 'wolf_alpha'], ['bat', 'batboss'], ['wraith', 'wraithboss']][v.k] || ['wolf', 'wolf_alpha'];
    const rt = v.rt, rwd = rt ? `완승 ${fmt(rt.gold)}G · 명성 +${rt.fame}` : '', rtLong = !!rt && rt.herd.length > 7;   /* 동쪽은 제목이 길어 보상을 둘째 줄로(글자는 줄이지 않음) */
    const img = w => rt ? `url(assets/expedition_sd/mon_${RT_SD[w.foe] || 'wolf_alpha'}_idle.webp)` : `url(assets/expedition_sd/mon_${SDK[w.boss ? 1 : 0]}_idle.webp)`;
    const wv = (w, i) => rt ? (w.name ? `<div class="rt-w rm"><b>${RT_ORD[i]} 무리</b>${w.tr.length > 1 ? `<em class="tr t2">${w.tr.join(' · ')}</em>` /* 특성이 둘이면 한 줄에 들지 않아 오른쪽 위로 */ : ''}<i class="rt-mon" style="background-image:${img(w)}"></i><span class="nm">${esc(w.name)}${w.n != null ? ' ×' + w.n : ''}${w.tr.length === 1 ? ` <em class="tr">${w.tr[0]}</em>` : ''}</span></div>` : `<div class="rt-w rm"><b>${RT_ORD[i]} 무리</b><i class="rt-sil"><i style="background-image:${img(w)}"></i></i><em>?</em><span class="nm un">정찰 ${i < 2 ? 1 : 3}단계에서</span></div>`)   /* 198절 라-3 */
      : w.name ? `<div class="rt-w"><b>${RT_ORD[i]} 무리</b><i class="rt-mon" style="background-image:${img(w)}"></i><span class="nm">${esc(w.name)}${w.n != null && !w.boss ? ' ×' + w.n : ''}</span></div>`
      : `<div class="rt-w"><b>${RT_ORD[i]} 무리</b><i class="rt-sil"><i style="background-image:${img(w)}"></i></i><em>?</em><span class="nm un">정찰 ${w.boss ? 3 : 1}단계에서</span></div>`;
    const favx = rcfg('favor') != null ? rcfg('favor') : 1.5, oc = v.odds == null ? 'transparent' : rt ? rtOddC(v.odds) : v.odds >= 60 ? '#7d9a4e' : v.odds >= 40 ? '#d8b04a' : '#9a3b26';
    const L = `<div class="rx-pg rt-L">${rtHead(v, [`${v.left}주 뒤 · ${v.k + 1}번째 침공 · ${rt ? `어려움 ${rtPip(rt.diff)}${rtLong ? '' : ` · ${rwd}`}` : v.big ? '규모가 크다' : '규모가 작다'}`, `${rtLong ? rwd + ' · ' : ''}정찰 <i class="rx-dots">${[0, 1, 2].map(i => i < v.scout ? '●' : '○').join('')}</i> ${v.scout} / 3`])}${P.band}
      <div class="rt-sec"><b>몰려오는 무리</b><small>${rt && v.boss ? `우두머리: <em class="tr">${esc(v.boss.name)}</em> · 체력 ${fmt(v.boss.hp)}` : '정찰하면 하나씩 알아냅니다'}</small></div><div class="rt-wvs">${(rt ? v.waves.filter(w => !w.boss) : v.waves).map(wv).join('')}</div>
      <div class="rt-od"><div class="rt-sec"><b>대비도</b><small>${v.odds != null ? `${rt ? rtOddTx(v.odds) : v.odds} · 지금의 길드로 맞았을 때` : '정찰하면 보입니다'}</small></div><i class="rt-bar"><u style="width:${v.odds != null ? v.odds : 0}%;background:${oc}"></u></i><div class="rt-mut">${rt ? (rt.traits.length ? `알아낸 특성: ${rt.traits.map(t => `<b class="tr">${t.name}</b> — ${t.txt}`).join(' · ')}` : '정찰 2단계에서 특성을 알아냅니다') /* 198절 라-4 */ : v.favCls ? `유리한 직업: ${esc(v.favCls.join(' · '))} — 이 침공에서 주는 피해가 ${favx}배입니다${v.lack ? ` · <span class="rx-why">${esc(v.lack)}</span>` : ''}` : '정찰하면 유리한 직업이 보입니다'}</div></div>
      ${(v.absent || []).length ? `<div class="rt-aw"><div class="rt-sec"><b>침공의 날에 못 오는 사람</b><small>${v.roster.length}명 가운데 ${v.absent.length}명</small></div><div class="rt-mut">${v.absent.map(x => `<span>${esc(x.name)} <em class="rx-why">— ${esc(x.why)}</em></span>`).join(' · ')}</div></div>` : ''}
      <span class="rt-sp"></span>${P.foot}</div>`;   /* [임시 글] 정찰 전의 두 줄 · 180절 (42-526 · 시안 V7_1222_raid_absent_line): 못 오는 사람은 있을 때만 한 칸(44) */
    const R = `<div class="rx-pg rt-R">${P.rows}</div>`;
    return { L, R };
  }
  function rtPlace(v) {
    const rt = v.rt, X = v.lines, wait = !!X.wait, skyOn = !!(Gm.SKY2ON && Gm.SKY2ON(s)), skyW = skyOn && (v.waves || []).some(w => w.sky);
    const desc = rt ? ['길에 들어선 적을 가장 먼저 받습니다' /* 204절 나 ① */, '돌 방책이 서 있는 동안 적이 지나가지 못합니다', '마지막 선 · 나는 적은 여기로 바로 옵니다'] /* 198절 마-3 */ : ['무리마다 각자의 첫 공격 ×2', '방책이 서 있는 동안 적이 한 번에 3마리만', '마지막 선 — 넘은 적은 마을을 칩니다' + (skyW ? ' · 비행 — 전사 · 도적은 스킬로만 닿습니다' : '')];
    const ro = v.roster, nP = ro.filter(r => r.line != null && r.ready).length, nX = ro.filter(r => r.line != null && !r.ready).length, naT = nX ? ` · 못 옴 ${nX}명` : '', nOk = ro.filter(r => r.ready).length, none = !nOk;
    if (rtSel != null && !ro.some(r => r.id === rtSel && r.ready)) rtSel = null;
    const why = id => { const x = rt && (s.advs.find(a => a.id === id) || {}).state === 'injured' && (v.absent || []).find(q => q.id === id); return x ? x.why /* 205절 다 ① (K-109): 다친 사람은 이 판에 이미 있는 글 「부상 N주」 */ : Gm.raidPlaceWhy ? Gm.raidPlaceWhy(s, id, null) : '그날 없음'; };
    const sk = r => { if (!SK2ON_()) return ''; const a = s.advs.find(x => x.id === r.id); if (!a) return ''; Gm.sk2Ensure(s, a); const N = Gm.SK2C(s).slots || 2, K = a.sk2 || [];
      return Array.from({ length: N }, (_, i) => { const k = K[i]; if (!k) return '<i class="rt-ske"></i>'; const D = Gm.SK2D[k.id]; return `<span class="rt-sk" title="${esc(D.n)} — ${Gm.SK2_TN[D.t]} · ${esc(D.e)}">${sk2Img(k.id)}</span>`; }).join(''); };
    const fv = r => r.fav ? '<span class="fv">유리</span>' : '', ml = r => rt ? ` · ${r.melee ? '근접' : '원거리'}` : '';   /* 198절 마-2 */
    const row = r => { const no = !r.ready, put = r.line != null; return `<button class="rt-pp${put ? ' put' : ''}${rtSel === r.id ? ' on' : ''}${no ? ' no' : ''}" data-rtp="${r.id}" ${no ? 'disabled' : ''}><b>${esc(r.name)}</b><small>${esc(r.cls)} Lv ${r.lv}${ml(r)}</small>${fv(r)}<span class="sp"></span>${no ? `<small class="rt-why">${esc(why(r.id) || '그날 없음')}</small>` : sk(r) + (put ? `<span class="at">${r.line + 1}차</span>` : '')}</button>`; };
    const L = `<div class="rx-pg rt-L rt-pl">${rtHead(v, [`${wait ? '지금 옵니다' : v.left + '주 뒤'} · ${v.k + 1}번째 침공 · ${rt ? `어려움 ${rtPip(rt.diff)}` : v.big ? '규모가 크다' : '규모가 작다'}`, rt ? (rt.traits.length ? `알아낸 특성: ${rt.traits.map(t => t.name).join(' · ')}` : '정찰 2단계에서 특성을 알아냅니다') /* 198절 마-1 */ : v.favCls ? `유리한 직업: ${esc(v.favCls.join(' · '))}` : '정찰하면 유리한 직업이 보입니다'])}
      <div class="rt-sec"><b>모험가</b><small>${rt ? '근접 먼저' : '유리한 사람부터'} · 세운 ${nP}명${naT} · 모두 ${ro.length}명</small></div><div class="rt-ros">${ro.map(row).join('')}</div><span class="rt-sp"></span>
      <div class="rt-mut">${none ? '그날 설 수 있는 모험가가 없습니다' : '사람을 누르고 → 세울 칸을 누릅니다 · 선에 선 사람을 누르면 빠집니다'}</div>${wait ? '' : '<i class="bk-earmk" hidden data-ear="rdplace" data-to="침공 준비로"></i>'}</div>`;
    const showN = !!X.brk && nP > 0, sel = rtSel != null ? ro.find(r => r.id === rtSel) : null;
    const reach = r => { if (!skyOn || r.line !== 2 || !Gm.sky2Reach) return ''; const a = s.advs.find(x => x.id === r.id), k = a ? Gm.sky2Reach(s, a) : null, T = { ok: ['닿음', '#3d6b2c'], skill: ['스킬로만', '#9a6a1c'], half: ['일반은 일부', '#9a6a1c'], none: ['닿지 않음', '#9a3b26'] }[k]; return T ? ` <span style="color:${T[1]}">· ${T[0]}</span>` : ''; };
    const ln = L2 => { const on = ro.filter(r => r.line === L2); let tg = !!(sel && sel.line !== L2 && on.length < X.max);
      const slots = Array.from({ length: X.max }, (_, k) => { const r = on[k]; if (r && !r.ready) return `<button class="sl in na" data-rtx="${r.id}" title="${esc(((v.absent || []).find(x => x.id === r.id) || {}).why || '그날 없음')} · 누르면 이 선에서 빠집니다"><b>${esc(r.name)}</b><small>못 옴</small></button>`;   /* 184절 가 (V-42): 자리는 그대로 · 나으면 다시 섬 [임시 글] */
        if (r) return `<button class="sl in" data-rtx="${r.id}" title="누르면 이 선에서 빠집니다"><b>${esc(r.name)}</b><small>${esc(r.cls)} Lv ${r.lv}${ml(r)} ${fv(r)}${reach(r)}</small></button>`; if (tg) { tg = false; return `<button class="sl tg" data-rtl="${L2}">여기에 세움</button>`; } return '<span class="sl em">빈 칸</span>'; }).join('');
      const b = showN ? X.brk[L2] : null, pc = rt ? `<span class="pc hd">붙잡는 수 ${X.hold[L2]}</span>` /* 198절 마-4 */ : b == null ? '' : `<span class="pc ${b >= 60 ? 'hi' : b >= 30 ? 'mid' : 'lo'}">뚫릴 확률 ${b}%</span>`;
      return `<div class="rt-ln"><div class="t"><b>${esc(X.names[L2])}</b><small>${desc[L2]}</small>${pc}</div>${rt && L2 === 2 && rt.sky && !on.some(r => r.ready && !r.melee) ? '<div class="rt-sky0">나는 적을 맞힐 사람이 없습니다</div>' : '' /* 199절 가 */}<div class="slots">${slots}</div></div>`; };
    const D = X.dist, od = showN && D ? `<div class="rt-od2${rt && rtOddT ? ' wt' : ''}"><div class="od"><b>대비도</b><span class="bar3"><u style="width:${D.full}%;background:#7d9a4e"></u><u style="width:${D.narrow}%;background:#d8b04a"></u><u style="width:${D.lose}%;background:#9a3b26"></u></span></div><div class="lg"><span><i style="background:#7d9a4e"></i>마을이 안 다치고 이김 ${D.full}%</span><span><i style="background:#d8b04a"></i>마을이 다치고 이김 ${D.narrow}%</span><span><i style="background:#9a3b26"></i>짐 ${D.lose}%</span></div></div>`
      : `<div class="rt-od2"><div class="od"><b>대비도</b><span class="bar3"></span></div><div class="lg rt-mut">${!X.brk ? (rt ? '정찰하면 대비도가 보입니다' : '정찰하면 선마다 뚫릴 확률이 보입니다') : '아직 아무도 세우지 않았습니다'}</div></div>`;   /* 138절 나-3 (V-23): 0명이면 숫자를 감춤 [임시 글] */
    const bw = wait && !none && !nP ? '한 명 이상 세워야 시작할 수 있습니다' : null;
    const R = `<div class="rx-pg rt-R rt-pl"><div class="rt-sec rt-h17"><b>방어선에 세우기</b><small>선마다 ${X.max}명까지 · 한 사람은 한 선에만</small><span class="rt-sp"></span>${wait ? '<span class="rt-note">몬스터가 코앞입니다</span>' : ''}</div>
      <div class="rt-lns">${[0, 1, 2].map(ln).join('')}</div>${od}${rt ? root.RaidField.mini(s) : ''}<span class="rt-sp"></span>
      <div class="rt-bt"><button class="bx-b" data-rtauto="1" ${none || !X.open ? 'disabled' : ''}>알아서 세우기</button><span class="rt-mut">세운 ${nP}명${naT} · 남은 ${Math.max(0, nOk - nP)}명</span>${wait ? `${bw ? `<span class="rx-why">${bw}</span>` : ''}<button class="bx-b go rt-go" data-rpbegin="1" ${bw ? `disabled title="${bw}"` : ''}>${none ? '그대로 맞음' : '시작'}</button>` : ''}</div></div>`;
    return { L, R };
  }
  function raidTabHtml() {
    const v = Gm.raidView ? Gm.raidView(s) : null; if (!raidTabOn()) return '<div class="bk2"><section class="bk-l"></section><section class="bk-r"><div class="rq-none big">지금은 다가오는 침공이 없습니다.</div></section></div>';
    if (v.rt && v.rt.dir == null) return '<div class="bk2"><section class="bk-l"></section><section class="bk-r"><div class="rq-none big">영주의 사자가 로비에서 기다립니다.<br>책을 닫으면 어느 쪽을 막을지 고릅니다.</div></section></div>';   /* 198절 나 [임시 글] */
    rtSeen = rtKey(); const pl = !!(v.lines && (v.lines.wait || (rdPlace && v.lines.open))); if (!pl) rdPlace = false;
    if (pl && v.rt && root.RaidField) setTimeout(() => { if (popup === 'raid') root.RaidField.placeSay(s); }, 0);   /* 198절 사-라: 처음 열 때 */
    const P = pl ? rtPlace(v) : rtPrep(v);
    return `<div class="bk2 bk-rt"><section class="bk-l">${P.L}</section><section class="bk-r">${P.R}</section></div>`;
  }
  function rtClick(e) {
    const b = e.target.closest('[data-rtp], [data-rtl], [data-rtx], [data-rtauto]'); if (!b || b.disabled) return false; const d = b.dataset, q8 = !!(Gm.RTON && Gm.RTON(s));   /* 198절 바: 새 침공은 옮길 때 셈하지 않음 */
    if (d.rtp) { const id = +d.rtp; rtSel = rtSel === id ? null : id; }
    else if (d.rtl != null && rtSel != null) { const r = Gm.raidPlace(s, rtSel, +d.rtl, q8); if (r.ok) { rtSel = null; if (q8) rtOddLater(); } else toast(r.why, 'warn'); }
    else if (d.rtx) { const r = Gm.raidPlace(s, +d.rtx, null, q8); if (!r.ok) toast(r.why, 'warn'); else if (q8) rtOddLater(); }
    else if (d.rtauto) { const P0 = (s.raid && s.raid.place) || {}; for (const id of Object.keys(P0)) Gm.raidPlace(s, +id, null, q8);
      const P = Gm.raidAutoPlace(s, Gm.raidDefsT(s, true), Gm.raidCfg(s)); let bad = null; for (const id in P) { const r = Gm.raidPlace(s, +id, P[id], q8); if (!r.ok) bad = r.why; } if (bad) toast(bad, 'warn'); rtSel = null; if (q8) rtOddLater(); }   /* 138절 나-2: 화면이 없는 판의 꼴을 실제로 세움 */
    renderPopup(); return true;
  }
  function mainCardHtml() {   // 메인 퀘스트(침공) 카드: 리퀘스트 장 맨 위 (2026-11-16)
    if (!Gm.mainView) return ''; const m = Gm.mainView(s); if (m.state === 'none' || m.state === 'done') return '';
    const waves = m.waves.map(w => `${esc(w.name)} ${w.boss ? '(보스)' : '×' + w.n}`).join(' → ');
    let body = '';
    const rB = m.acceptWhy ? `<p class="ms" style="color:#9a3b26"><b>${esc(m.acceptWhy)}</b></p>` : '';   /* 107절 덧붙임(42-252): 끝 침공을 못 받는 까닭 — 규칙(mainView.acceptWhy)이 준 한 줄 */
    if (m.state === 'offer') { const p = Math.round(Gm.mainPredict(s, 20) * 100);
      body = `<p>몬스터가 마을 왼쪽 다리로 쳐들어옵니다. 모두 막아 내면 <b>E급으로 승급</b>합니다.</p><p class="mw">${waves}</p><p>받으면 <b>${m.lead}주 뒤</b> 침공 · 침공 ${m.block}주 전부터 의뢰 출발 금지 · 지금 전력 <b>${m.defenders}명</b> · ${powTag(p / 100)}</p><p class="ms">성공: ${fmt(m.gold)}G · 명성 +${m.fame} · 별의 조각 · 모험가 관리소 해금 / 실패: 인구 −${m.popLoss}%, ${m.retry}주 뒤 재도전</p><button class="ux-btn ux-btn-primary" data-rqact="main">받기</button>${m.last && !m.last.win ? `<span class="ms">지난 도전: ${m.last.wave + 1 > m.waves.length - 1 ? '보스' : (m.last.wave + 1) + '차'}에서 패배 (${m.tries}번째)</span>` : ''}`; }
    else if (m.state === 'set') body = `<p><b>침공까지 ${m.left}주</b>${m.blocked ? ' · <b class="bad">의뢰 출발 금지</b> (모험가가 마을에서 대비합니다)' : ` · 침공 ${m.block}주 전부터 의뢰 출발이 막힙니다`}</p><p class="mw">${waves}</p>`;
    else body = `<p>영주의 성이 무너졌습니다. <b>${m.cool}주 뒤</b> 다시 도전할 수 있습니다.</p>`;
    return `<div class="rq-main"><i class="gv">메인</i><b>다리를 지켜라</b>${body}${rB}</div>`;
  }
  const isTrial = v => !!(v && v.d && /^f_req_trial_/.test(v.d.id));   // 화-29: 승급 시험 리퀘스트 (열쇠는 명세 8장)
  const trialWho = v => isTrial(v) ? s.advs.find(a => a.id === v.r.who) : null;
  function reqHtml() {
    const V = Gm.reqView(s).filter(v => !rqHide.has(v.r.id)), R = Gm.reqOf(s), hints = Gm.reqHints(s, 2);   /* 141절 마 */
    if (rqSel === 'dg' && !dgShown()) rqSel = null;
    const isBoss = () => typeof rqSel === 'string' && rqSel[0] === 'b' && (s.boss || {})[rqSel.slice(1)] && s.boss[rqSel.slice(1)].state !== 'done';   // 2026-11-30 보스 자리 (넘김 글 30절 지시 1)
    const RV = Gm.raidView ? Gm.raidView(s) : null, rvOn = !!(RV && (RV.st === 'notice' || RV.st === 'place'));   /* 109절: 배치를 기다리는 동안도 · 107절 5 · 시안 03-2: 예고가 있는 동안 침공 카드가 「큰일」로 */
    if (rqSel === 'raid' && !rvOn) rqSel = null;
    if (rqSel === 'raid') rqSel = null;   /* 138절 가-0: 침공은 갈피로 옮김 — 리퀘스트 쪽은 카드만 */
    if (!isBoss() && rqSel !== 'dg' && !V.some(v => v.r.id === rqSel)) { rqSel = bossFirst() || (V[0] ? V[0].r.id : dgShown() ? 'dg' : null); rqMsg = ''; }
    const bossOk = isBoss();   // 화-25: 처음 열 때 고른 보스의 쪽이 바로 보이게
    for (const v of V) if (v.r.id === rqSel) v.r.isNew = false;
    const stTxt = v => v.lock ? `<i class="st lock">${v.d.season.length && !v.d.season.includes(Gm.seasonOf(s.week)) ? v.d.season.map(x => Gm.SEASON_NAME[x]).join(' · ') + '에 진행' : '집무실 필요'}</i>` : RQ_STATE[v.r.state] ? `<i class="st go">${v.r.state === 'queued' && RQN() && rqHold(v.r) ? '다음 주에 출발' : v.r.state === 'queued' && Gm.reqWaitOf(s, v.r).length ? '모이면 출발' : v.r.state === 'queued' && RQN() ? '출발 준비 중' : RQ_STATE[v.r.state]}</i>` : v.r.isNew ? '<i class="st new">새 부탁</i>' : (v.nominated ? `<i class="st">${v.r.party.length ? '지명 중' : '지명 기다림'}</i>` : v.d.type === 'install' ? '<i class="st">설치 기다림</i>' : `<i class="st ${v.canPay ? 'ok' : ''}">${v.canPay ? '낼 수 있음' : '준비 부족'}</i>`);
    let L = (rvOn ? raidCardHtml(RV) : '') + mainCardHtml() + dgCardHtml() + bossListHtml() + `<div class="ux-h">받은 리퀘스트 <small>${V.length}건 · 들어준 리퀘스트 ${Object.values(R.done).reduce((t, x) => t + x.n, 0)}건</small></div><div class="rq-list">`;
    for (const v of V) L += `<button class="rq-card ${v.r.id === rqSel ? 'on' : ''} ${v.lock ? 'lock' : ''} gv-${v.d.giver}" data-rq="${v.r.id}"><i class="gv">${RQ_GIVER[v.d.giver]}</i><span class="tx"><b>${trialWho(v) ? `<span class="ux-face rq-tf" style="${faceStyle(trialWho(v), 26, 140, 13)}"></span>` : ''}${isTrial(v) ? '<i class="rq-trial">승급 시험</i>' : ''}${esc(v.name)}</b><em>${esc(v.giver)} · ${RQ_TYPE[v.d.type]}${v.d.type === 'town' ? ` ${v.r.stage}/2` : ''}</em></span>${stTxt(v)}</button>`;
    if (!V.length) L += '<div class="rq-none">지금은 받은 리퀘스트가 없습니다.<br>마을과 길드가 자라면 사람들이 찾아옵니다.</div>';
    L += `</div><div class="ux-h rq-hh">소문 <small>아직 오지 않은 리퀘스트</small></div><div class="rq-hints">${hints.length ? hints.map(h => `<div class="rq-hint"><b>???</b>${esc(h.hint)}</div>`).join('') : '<div class="rq-hint">들려오는 소문이 없습니다.</div>'}</div>`;
    if (rqSel === 'raid' && rvOn) return `<div class="bk2 bk-rq"><section class="bk-l">${L}</section><section class="bk-r">${RV.lines && (rdPlace || RV.lines.wait) ? raidPlaceHtml(RV) : raidPageHtml(RV)}</section></div>`;   /* 109절 6: 배치 화면 */
    if (rqSel === 'dg') return `<div class="bk2 bk-rq"><section class="bk-l">${L}</section><section class="bk-r">${dgPageHtml()}</section></div>`;
    if (bossOk) return `<div class="bk2 bk-rq"><section class="bk-l">${L}</section><section class="bk-r rq-r">${bossPageHtml(+rqSel.slice(1))}</section></div>`;   /* 146절 나: .rq-r = 모험가 목록만 굴리는 오른쪽 장 */
    const v = V.find(x => x.r.id === rqSel);
    if (!v) return `<div class="bk2 bk-rq"><section class="bk-l">${L}</section><section class="bk-r"><div class="rq-none big">리퀘스트를 고르면 여기에 사연과 보상이 보입니다.</div></section></div>`;
    const d = v.d, r = v.r, ev = d.type === 'town' && r.stage === 2 ? 'req2' : 'req', lines = rqLinesOf(d.id, ev, r.who);
    let Rr = `<div class="rq-head gv-${d.giver}"><i class="gv">${RQ_GIVER[d.giver]}</i><div><b>${esc(v.name)}</b><span>${esc(v.giver)} · ${RQ_TYPE[d.type]}${d.type === 'town' ? ` (${r.stage} / 2단계)` : ''}${d.season.length ? ' · ' + d.season.map(x => Gm.SEASON_NAME[x]).join(' · ') + '에만' : ''}${d.repeat === 'yearly' ? ' · 매년' : ''}</span></div></div>`;
    Rr += `<div class="rq-say">${lines.map(l => `<p><b>${esc(l.name)}</b>${esc(l.text)}</p>`).join('')}</div>`;
    if (r.wish && d.type === 'wish' && ['firstLv3', 'solo2', 'withBest', 'party3'].includes(d.goal)) { const ow = s.advs.find(x => x.id === r.who), mate = r.mate != null ? s.advs.find(x => x.id === r.mate) : null, tf = r.tid ? ((FRM().frames || []).find(f => f.id === r.tid) || {}).name : null;   // 화-26: 의뢰서로 이루는 부탁
      const cond = { firstLv3: `${tf ? `「${tf}」` : '처음 해낸 일'}의 Lv 3 의뢰서를 ${ow ? ow.name : '그 사람'}이(가) 낀 파티가 해냄`, solo2: `${ow ? ow.name : '그 사람'} 혼자 Lv 2 이상의 의뢰서를 해냄`, withBest: `${ow ? ow.name : '그 사람'}과(와) ${mate ? mate.name : '가장 친한 동료'}가 함께 낀 의뢰서를 해냄`, party3: `${ow ? ow.name : '그 사람'}이(가) 낀 셋 이상의 파티가 의뢰서를 해냄` }[d.goal];
      Rr += `<div class="rq-trialbox wish"><i class="rq-wish">바람</i> 조건에 맞는 의뢰서를 해내면 이루어집니다. <br><b>${esc(cond)}</b> <em class="tmp">[임시 글]</em></div>`; }
    if (isTrial(v)) { const a = trialWho(v), g = a && a.trial ? a.trial.g : a ? a.grade + 1 : 1; Rr += `<div class="rq-trialbox"><i class="rq-trial">승급 시험</i> ${a ? `<b>${esc(josa(a.name, '이', '가'))}</b> 혼자 갑니다. ` : ''}붙으면 <b>${GR[g] || ''}급</b>이 됩니다. 떨어져도 벌은 없고, 한 주 뒤에 다시 볼 수 있습니다. <em class="tmp">[임시 글]</em></div>`; }   // 화-29 ②: 예상은 아래의 보통 리퀘스트 것
    if (v.lock) Rr += `<div class="rq-lock">${esc(v.lock)}${/집무실/.test(v.lock) ? ` <button class="ux-btn sm" data-rqact="office" ${s.gold < Gm.facCost(s, '집무실') ? 'disabled' : ''}>집무실 짓기 <b>${fmt(Gm.facCost(s, '집무실'))}G</b></button>` : ''}</div>`;
    // 요구
    let need = '';
    // 2026-11-19 사용자: 요구 칩은 처음부터 붉은 글씨(need) → 채우면 파란 글씨(ok) · 못 채운 채 보내기 · 내기를 누르면 못 채운 칩이 좌우로 흔들림
    const nq = ok => `need ${ok ? 'ok' : 'no'}`;
    if (v.need.gold) need += `<span class="rq-chip gold ${nq(s.gold >= v.need.gold)}">${fmt(v.need.gold)}G <small>(금고 ${fmt(s.gold)}G)</small></span>`;
    for (const [m, k] of Object.entries(v.need.mats)) need += rqMat(m, k, s.mats[m] || 0);
    if (d.type === 'install') need += `<span class="rq-chip ${nq(v.goalOk)}">테이블 1세트 놓기 (시설 장 → 설비)</span>`;
    const wishK = r.wish && d.type === 'wish' ? d.goal : null;   // 화-26: 바람의 요구 · 보상 · 하는 법 [임시 글]
    if (wishK === 'treat5') { const nb = Object.values(s.bowls || {}).reduce((t2, L) => t2 + L.reduce((u, b) => u + (b.n || 0), 0), 0); need += `<span class="rq-chip ${nq(nb >= 5)}">창고의 요리 5그릇 <small>(지금 ${nb}그릇)</small></span>`; }
    else if (wishK === 'gift') need += `<span class="rq-chip need no">그 사람에게 선물 하나 건네기</span>`;
    else if (wishK === 'wishBuy') need += `<span class="rq-chip need no">그 사람이 바라는 물건을 사서 건네기</span>`;
    else if (wishK) need += `<span class="rq-chip need no">위의 조건에 맞는 의뢰서 해내기</span>`;
    if (v.nominated) { const PR = Gm.reqPartyRange(s, r.id) || d.party, pt = PR[0] === PR[1] ? PR[0] + '명' : PR[0] + '~' + PR[1] + '명';
      const pp = Gm.reqPartyOf(s, r);
      need += `<span class="rq-chip ${nq(pp.length >= PR[0])}">지명 ${pt} · ${d.weeks}주</span>` + (d.req ? `<span class="rq-chip star ${nq(pp.some(a => Gm.reqMeets(s, r, a)))}">★ ${d.req[0] === -1 ? esc(v.giver) + ' 본인' : (d.req[0] === -2 ? '주력 능력치' : Gm.STATS[d.req[0]]) + ' ' + d.req[1] + ' 이상'} 1명</span>` : '') + d.foes.map(f => `<span class="rq-chip enemy">${esc(f.name)}${f.count > 1 ? ' ×' + f.count : ''}${f.boss ? ' (우두머리)' : ''}</span>`).join(''); }
    const wishRw = wishK ? `<span class="rq-chip">능력치 선물 하나</span><span class="rq-chip">애착 +${((s.cfg && s.cfg.attach) || {}).wishAttach || 0}</span> <em class="tmp">[임시 글]</em>` : '';
    Rr += `<div class="rq-sec"><i>요구</i><div>${need}</div></div><div class="rq-sec"><i>보상</i><div>${rqRewards(v)}${wishRw}</div></div>`;
    // 행동
    if (wishK && wishK !== 'treat5') Rr += `<div class="rq-act"><span class="rq-note">${wishK === 'gift' || wishK === 'wishBuy' ? (wishK === 'gift' ? '선물을 그 사람에게 건네면' : '바라는 물건을 사서 그 사람에게 건네면') + ' 바로 이루어집니다.' : '의뢰 장에서 조건에 맞게 보내면 됩니다.'} <em class="tmp">[임시 글]</em></span></div>`;
    else if (!v.nominated) {
      const lab = d.type === 'install' ? '' : wishK ? '요리 5그릇 내기' : v.need.gold ? `돈 내기 <b>${fmt(v.need.gold)}G</b>` : '납품하기';
      Rr += `<div class="rq-act">${lab ? `<button class="ux-btn primary ${v.lock || !v.canPay ? 'soft-off' : ''}" data-rqact="give" ${v.lock ? 'disabled' : ''}>${lab}</button>` : '<span class="rq-note">설비를 놓으면 바로 완료됩니다.</span>'}<span class="rq-msg">${esc(rqMsg)}</span></div>`;
    } else {
      const party = Gm.reqPartyOf(s, r), P = Gm.reqPredict(s, r.id), why = r.state === 'open' ? Gm.reqSendWhy(s, r) : null, rows = Gm.reqNomList(s, r.id);
      if (trV7()) for (const x of rows) { const a = s.advs.find(z => z.id === x.id); if (!x.busy && isPrep(a)) x.busy = '준비 중'; else if (!x.busy && a.state === 'injured') x.busy = '부상'; }   /* 174절 나 (V-39) · 182절 가 (V-41): 낫는 주에도 낫기 전이면 아직 부상 */
      const wt7 = rqWait(r);
      const pTxt = P == null ? '' : RQN() ? rqEstTag(r, party) : Gm.reqIsCombat(s, r.id) ? powTag(P) : `<span class="rq-p ${P >= 0.7 ? 'ok' : P >= 0.4 ? 'mid' : 'bad'}">예상 성공률 <b>${Math.round(P * 100)}%</b></span>`;   // 전투 = 승산 칩, 비전투 = 확률
      /* 148절 가 (42-467 · ㉢): 파티 줄의 얼굴 34 → 21 + 옆에 이름(13 굵게) — 사람을 골라도 줄은 늘 21 */
      Rr += `<div class="rq-party"><span class="pl">파티 ${party.length} / ${(Gm.reqPartyRange(s, r.id) || d.party)[1]}</span>${party.map(a => `<span class="pmw" title="${esc(a.name)}"><span class="pm" style="${faceStyle(a, 21, 110, 10.5)}"></span><b>${esc(a.name)}</b></span>`).join('') || '<em>아래에서 모험가를 눌러 부탁하세요 (부탁할 때마다 섭외비가 나갑니다)</em>'}${pTxt}</div>`;
      const swQ = x => rqSwL(r, x), two = r.state === 'open' ? nom2(a => { const x = rows.find(z => z.id === a.id); return x && swQ(x); }, '이 리퀘스트에') || (why ? '' : lvNote(party.filter(a => rqOwnL(r, a)), a => rqOwnL(r, a))) : '';   /* 170절 다 · 175절: 의뢰한 본인의 앞 예약은 「보내기」 때 빠짐 */
      if (trV7()) {
        const late = (r.state === 'open' || r.state === 'queued') && party.length && !why && Gm.raidLate ? Gm.raidLate(s, party.map(a => a.id), (Gm.reqWeeks ? Gm.reqWeeks(r) : r.weeks) || 1, null, true) : null, pick = two && nomPk, inj = wt7.length && wt7.every(a => a.state === 'injured');
        const btn = r.state === 'open' ? `<button class="ux-btn primary ${why ? 'no-go' : ''}" data-rqact="send">보내기 <small>(${wt7.length ? (inj ? '나으면 출발' : '모두 돌아오면 출발') : RQN() ? '바로 출발' : '다음 주 출발'})</small></button>` : r.state === 'queued' ? '<button class="ux-btn" data-rqact="unsend">출발 취소</button>' : '<span class="rq-note">원정 중입니다. 돌아오면 결과가 나옵니다.</span>';
        const rest = r.state === 'queued' && wt7.length ? `<span class="rq-note rq-sw2">예약: ${esc(josa(wt7.map(a => a.name).join(' · '), '이', '가'))} ${goWhen(wt7, '출발합니다')}</span>` : two, m = two ? '' : rqMsg || (r.state === 'open' && party.length ? why || '' : '');
        Rr += `<div class="rq-act">${btn}${pick ? two : act2(late, rest)}<span class="rq-msg" title="${esc(m)}">${esc(m)}</span></div>`;   /* 182절 가 · 나 · 다 */
      } else
      Rr += `<div class="rq-act">${r.state === 'open' ? `<button class="ux-btn primary ${why ? 'no-go' : ''}" data-rqact="send">보내기 <small>(${wt7.length ? '모두 돌아오면 출발' : RQN() ? '바로 출발' : '다음 주 출발'})</small></button>` : r.state === 'queued' ? `<button class="ux-btn" data-rqact="unsend">출발 취소</button>${wt7.length ? `<span class="rq-note">예약: ${esc(josa(wt7.map(a => a.name).join(' · '), '이', '가'))} ${RQN() ? '돌아오는 대로' : '돌아오는 주에'} 바로 출발해요. 그동안 파티원은 게시판 의뢰를 받지 않아요.</span>` : ''}` : '<span class="rq-note">원정 중입니다. 돌아오면 결과가 나옵니다.</span>'}${two || (L => L ? `<span class="rq-note rq-late">${esc(L)}</span>` : '')((r.state === 'open' || r.state === 'queued') && party.length && !why && Gm.raidLate ? Gm.raidLate(s, party.map(a => a.id), (Gm.reqWeeks ? Gm.reqWeeks(r) : r.weeks) || 1, null, trV7()) : null)}${(m => `<span class="rq-msg" title="${esc(m)}">${esc(m)}</span>`)(two && nomPk ? '' : rqMsg || (r.state === 'open' && party.length ? why || '' : ''))}</div>`;   /* 111-2 ①: 리퀘스트도 같은 규칙 · 149절 라 (42-472): 알림 글은 단추 오른쪽 같은 줄 */
      if (r.state !== 'active') {
        Rr += `<div class="rq-nom ${r.state !== 'open' ? 'off' : ''} ${v.lock ? 'lk' : ''}"><div class="nh"><span>모험가</span><span>${d.req && d.req[0] >= 0 ? Gm.STATS[d.req[0]] : rows[0] && rows[0].stat != null ? '주력' : ''}</span><span>애착</span><span>수락</span><span>섭외비</span><span>상태</span></div>`;
        // 2026-11-24 개선 4 (사용자 18:12 「1명 퀘스트인데 조건에 맞는 모험가만 보여 주는 게 맞는 것 같아」 · 안 A): 남은 자리가 하나이고 파티에 조건을 채운 사람이 없으면(1명짜리 · 2명 이상에서 앞사람이 조건 미달 — 사용자 23:25) 맞는 사람만 보이고 나머지는 접어 둠
        const one = d.req && d.req[0] !== -1 && !rows.some(x => x.inParty && x.meets) && (Gm.reqPartyRange(s, r.id) || d.party)[1] - party.length === 1, hid = one ? rows.filter(x => !x.meets && !x.inParty) : [], shown0 = one && !rqNomMore ? rows.filter(x => x.meets || x.inParty) : rows;
        const unsel = x => !x.inParty && !x.owner && ((!!x.other && !swQ(x)) || !!x.refused), shown = trV7() ? shown0.filter(x => !unsel(x)).concat(shown0.filter(unsel)) : shown0;   /* 164절 나 (42-510): V7은 못 고르는 줄(예약됨 · 거절)만 맨 아래 — 화면에서만(reqNomList의 차례는 봇이 씀) */
        Rr += '<div class="rq-nl pk-scroll">';   /* 146절 나 (42-460): 모험가 줄만 굴림(머리줄은 서 있음 · 부품 12) */
        if (one && !rows.some(x => x.meets || x.inParty)) Rr += `<div class="nom-note">조건(${esc(d.req[0] >= 0 ? Gm.STATS[d.req[0]] : '주력 능력치')} ${d.req[1]} 이상)에 맞는 모험가가 아직 없어요.</div>`;   // 목록이 비었을 때만 (거절 · 다른 일은 줄의 상태 칸에 이미 보임 — 사용자 23:23)
        for (const x of shown) { const a = s.advs.find(z => z.id === x.id);
          const st = trV7() ? (x.inParty ? (x.busy ? '<b class="ok">✔ 예약</b>' : '<b class="ok">✔ 함께 감</b>') : swQ(x) ? swSt(swQ(x), nomOn(x.id)) : r.state === 'queued' && Gm.rsvLabel(s, a, r.id) ? swSt(Gm.rsvLabel(s, a, r.id), false)   /* 177절 나 (K-75): 보낸 뒤의 목록도 같은 글 */ : x.other ? `<span class="rq7n" title="${esc(x.other)}">예약됨: 리퀘스트</span>` : x.refused ? '<span class="rq7r">이번 주는 거절</span>' /* 209절 나 [임시 글] */ : x.busy ? (x.busy === '부상' ? '예약 · 나으면 출발' : '예약 · 돌아오면 출발') : x.back ? '이번 주 귀환' : x.away ? '마을 밖' : '지금 바로')   /* 164절 가 (42-509) [「나으면」은 출발값] */
            : x.inParty ? (x.busy ? `<b class="ok">✔ 예약 (${x.busy})</b>` : '<b class="ok">✔ 함께 감</b>') : x.other ? `<b class="ng" title="「${esc(x.other)}」에 가기로 함">다른 리퀘스트</b>` : x.busy ? `${x.busy} · 예약 가능` : x.refused ? '<b class="ng">✖ 이번 주 거절</b>' : x.back ? '이번 주 귀환' : x.away ? '마을 밖' : '길드에 있음';
          Rr += `<button class="nr ${x.inParty ? 'in' : ''} ${x.refused || (x.other && !x.inParty && !swQ(x)) ? 'no' : ''} ${swQ(x) && nomOn(x.id) ? 'swp' : ''}" data-rqnom="${x.id}"><span class="who"><span class="ux-face" style="${faceStyle(a, 34, 178, 17)}"></span><span><b>${esc(x.name)}</b><em>${esc(x.cls)} Lv ${x.lv}${ctTag(a)}</em></span></span><span class="sv">${d.req ? (x.meets ? '<i class="star">★</i>' : '') : ''}${x.stat != null ? x.stat : ''}</span><span>${x.attach}</span><span class="ch ${trV7() && x.refused && !x.inParty ? 'rf' : ''} ${!x.owner && Gm.cActive(s, a) && Gm.cCallsLeft(s, a) > 0 ? 'ct' : ''}">${x.owner ? '본인' : x.chance + '%'}</span><span class="fee ${!x.inParty && x.fee > s.gold ? 'lack' : ''}">${x.inParty || !x.fee ? '—' : x.fee + 'G'}</span><span class="stx">${st}</span></button>`; }
        if (hid.length) Rr += `<button class="nr-more" data-rqmore="1">조건에 못 미치는 모험가 ${hid.length}명 ${rqNomMore ? '접기 ▴' : '보기 ▸'}</button>`;
        Rr += '</div></div>';   /* .rq-nl · .rq-nom 끝 */
      }
    }
    return `<div class="bk2 bk-rq"><section class="bk-l">${L}</section><section class="bk-r rq-r">${Rr}</section></div>`;   /* 146절 나 */
  }
  // ---------- 던전 장면 (2026-11-21 · 대사 확정 docs/design/proposal_dungeon_v1.md 11장) ----------
  //   열림: 바르톨(하오체) 3줄 → 장면 나눔 → 리나 6줄 → 책 리퀘스트 장 · 던전 칸 반짝임. 대화 동안 시계 멈춤
  //   정복: 왕국 사자 3줄 → 리나 2줄 → 왕국의 치하 편지 카드(포상 + 정복 보상). A+B (사용자 2026-11-20 21:53)
  const dgPause = () => clkStop('dg');
  const dgResume = () => clkGo('dg');   // 멈추기 전 배속으로 (원래 멈춰 있었으면 그대로)
  UI.dgHold = on => on ? dgPause() : dgResume();   // 미니 뷰 갈림길을 묻는 동안 게임 시계 멈춤 (6초는 실제 시간)
  function dgOpenScene() {
    UI.say([{ fn: dgPause }, { name: '바르톨', text: '마스터, 큰일이오! 북쪽 언덕에 굴이 생겼소.' }, { name: '바르톨', text: '밤마다 고블린이 내려와 닭을 물어 간다오.' }, { name: '바르톨', text: '길드에서 그 굴을 좀 맡아 주겠소?' }]);
    UI.say([{ face: 'surprised', text: '고블린 굴… 그거 던전이에요!' }, { face: 'serious', text: '던전은 게시판 의뢰와 달라요.' }, { face: 'smile', text: '우리가 직접 파티를 골라 보내요.' },
      { face: 'smile', text: '갈 때마다 모험가들이 던전을 탐색해 줄 거예요.' }, { face: 'laugh', text: '끝까지 탐색하면 마을도 안심할 거예요!' }, { face: 'worried', text: '다치면 오래 쉬니까 무리는 말아요.' },
      { fn: () => { dgResume(); afterTalk(() => { rqSel = 'dg'; UI.open('req'); setTimeout(() => { const c = document.querySelector('.bk-rq .rq-dg'); if (c) c.classList.add('flash'); }, 900); }, true); } }]);   // P-24: 책은 뒤에 줄 선 장면까지 끝난 뒤에 엶(전: 이 자리에서 바로 엶 → 뒤 장면이 책 뒤에서 기다림)
  }
  function dgRoyalScene() {
    const C = s.cfg.dungeon, d = DGI_() || { name: '던전' };
    UI.say([{ fn: dgPause }, { name: '왕국 사자', text: `「${d.name}」을 정복한 길드가 여기요?` }, { name: '왕국 사자', text: '국왕 폐하께서 노고를 치하하셨소.' }, { name: '왕국 사자', text: `포상금 ${fmt(C.clearGold)}G를 받으시오.` },
      { face: 'surprised', text: '왕국에서 직접요?! 마스터, 들었어요?' }, { face: 'laugh', text: '이제 왕국도 우리 길드를 알아요!' }, { fn: () => afterTalk(dgRoyalCard, true) }]);   // P-24: 편지 카드도 대화가 모두 끝난 뒤(전: 뒤 장면의 대화가 카드 위로 이어졌음)
  }
  function dgRoyalCard() {
    const C = s.cfg.dungeon, d = DGI_() || { name: '던전', items: [] }, D = s.dg || {}, rare = (d.items || []).find(i => i.rare), dish = d.dish, nT = s.advs.filter(a => a.alive && (a.dgTitles || []).includes(d.key)).length;
    const m = document.createElement('div'); m.id = 'royLay';
    m.innerHTML = `<div class="rb"><div class="seal"><svg viewBox="0 0 64 64"><path d="M10 46 L14 20 L24 32 L32 14 L40 32 L50 20 L54 46 Z" fill="#f3d27a" stroke="#6a3a0a" stroke-width="3" stroke-linejoin="round"/><rect x="10" y="46" width="44" height="7" rx="2" fill="#f3d27a" stroke="#6a3a0a" stroke-width="3"/></svg></div>
      <div class="k">왕국의 치하</div><h2>「${esc(d.name)}」 정복</h2><div class="lt">마을을 괴롭히던 ${esc(d.name)}을 정복한 길드의 노고를 치하하며, 그 공을 왕국 곳곳에 알리노라.</div><div class="sig">— 국왕의 이름으로</div>
      <div class="sec"><i>왕국 포상</i><div class="chips"><span class="gold">포상금 +${fmt(C.clearGold)}G</span><span class="fame">명성 +${C.clearFame}</span></div></div>
      <div class="sec"><i>정복 보상</i><div class="chips">${rare && C.rare ? `<span class="it"><img src="assets/icons/gear_rare_goblin.png" alt="">${esc(rare.name)}</span>` : ''}${dish && C.recipe ? `<span class="it"><img src="assets/${esc(dish.icon || 'icons/food_02.png')}" alt="">요리 「${esc(dish.name)}」</span>` : ''}${C.title && nT ? `<span>칭호 「고블린 소탕꾼」 ${nT}명</span>` : ''}</div></div>
      <span class="btn" data-roy="ok">받기</span></div>`;
    stage.ui.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    m.querySelector('[data-roy]').onclick = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); dgResume(); UI.hud && UI.hud(); };
  }
  UI.dgOpenScene = dgOpenScene; UI.dgRoyalScene = dgRoyalScene;   // 시험용
  // ---------- 던전 (2026-11-21 3단계 · 시안 docs/design/mockups/dungeon_1120/dg_req · dg_req_party) ----------
  //   리퀘스트 장 맨 위 던전 칸 → 오른쪽: 방 지도 · 정복 · 보상 · 파티 고르기(리퀘스트 표 모양) · 보내기(모두 돌아오면 출발, 게시판보다 먼저)
  let dgSel = [], dgMsg = '', dgMore = false;   // dgMore: 2026-11-23 3차 12번 B안 — 정복 · 보상 줄 펼침
  const dgShown = () => !!(Gm.dgOn && Gm.dgOn(s) && s.dg);
  const DGI_ = () => ((GD_.dungeons || {})[s.dg && s.dg.key] || null);
  // ---------- 리퀘스트 장의 보스 자리 (2026-11-30 넘김 글 29 · 30절 지시 1 — 시안) ----------
  //   목록 위 「큰일」 묶음에 얇은 줄 하나씩 · 오른쪽은 게시판 의뢰서 상세(nqDetailHtml)와 같은 것 + 보낼 사람(1 ~ 3명)
  let bossSel = [], bossMsg = '';
  /* 170절 다 (42-521): 큰일 · 리퀘스트의 목록 — 예약이 있는 사람은 첫 누름 = 고르기만(nomPk) · 둘째 누름 = 바꿈 */
  const swSt = (L, pk) => pk ? '<b class="rq7p">다시 누르면 바꿈</b>' : `<span class="rq7s" title="${esc(opNameFix(L.nm))}">예약됨: ${L.k}</span>`;
  const lvNote = (P, L) => !P.length ? '' : `<span class="rq-note rq-sw2" title="${esc(P.map(a => (P.length > 1 ? a.name + ' — ' : '') + opNameFix(L(a).nm)).join(' · '))}">${P.length > 1 ? `보내면 ${P.length > 2 ? '세' : '두'} 사람이 앞 예약에서 빠집니다` : `보내면 ${esc(josa(P[0].name, '은', '는'))} ${L(P[0]).k}에서 빠집니다`}</span>`;   /* 183절 가 (K-80): 두 사람부터 한 줄 · 누가 어디에서 빠지는지는 title */   /* 172절 가 · 175절 */
  /* 182절 나 · 다 (K-77 · K-78): 단추 오른쪽의 글은 두 줄(17 × 2 = 34)까지 — 침공 알림이 먼저, 다른 글은 그 아래 */
  const act2 = (late, rest) => !late ? rest : !rest ? `<span class="rq-note rq-late">${esc(late)}</span>` : `<span class="rq-a2"><span class="rq-note rq-late">${esc(late)}</span>${rest}</span>`;
  const goWhen = (P, end) => P.length && P.every(a => a.state === 'injured') ? `나으면 ${end}` : `돌아오면 ${end}`;   /* 182절 가: 다친 사람만 기다리면 「나으면」 [출발값 · 임시 글] */
  let nomPk = null; const nomOn = id => !!(nomPk && nomPk.k === rqSel && nomPk.id === id);
  const nom2 = (L, to) => { const a = nomPk && nomPk.k === rqSel && s.advs.find(x => x.id === nomPk.id); return a && L(a) ? `<span class="rq-note rq-sw2" title="${esc(opNameFix(L(a).nm))}">${esc(josa(a.name, '은', '는'))} ${L(a).k}에 예약되어 있습니다<br>다시 누르면 ${L(a).k}에서 빠지고 ${to} 갑니다</span>` : ''; };
  const BOSS_ST = { open: ['보낼 수 있음', 'go'], wait: ['모이는 중', 'wait'], prep: ['모이는 중', 'wait'], away: ['원정 중', 'away'], done: ['해냄 ✓', 'ok'] };   // [임시 글] 33절 지시 1: 모이는 중
  const BORD = { open: 0, wait: 1, prep: 1, away: 2, done: 3 };
  const bossList = () => Object.entries(s.boss || {}).map(([g, B]) => ({ g: +g, B })).sort((x, y) => ((BORD[x.B.state] || 0) - (BORD[y.B.state] || 0)) || (x.g % 5 - y.g % 5) || x.g - y.g);   // 화-25: 의뢰인마다 첫 보스 다음에 둘째 보스
  const bossFirst = () => { const L = bossList().filter(x => x.B.state !== 'done'); return L.length ? 'b' + L[0].g : null; };
  function bossThumb(q) {
    const c = q.nodes[q.nodes.length - 1] || {}, M = (FRM().monsters || {})[c.boss || c.mon] || {};
    return seenMon(c.boss || c.mon) ? `assets/expedition/mon/${M.img || 'mon_unknown'}.png` : 'assets/expedition/mon/mon_unknown.png';
  }
  function bossListHtml() {
    const A = bossList(); if (!A.length) return '';
    const L = A.filter(x => x.B.state !== 'done'), nd = A.length - L.length;   // 33절 지시 2 (사용자 15:39): 해낸 보스의 줄은 접고 머리줄에만 남김
    let h = `<div class="ux-h rq-bh">큰일 <small>${L.length ? `${L.length}건 남음${nd ? ` · ${nd}건 해냄` : ''}` : '모두 해냄'}</small></div>`;   // [임시 글]
    if (!L.length) return h;
    h += '<div class="rq-bl">';
    for (const { g, B } of L) { const q = B.q, st = BOSS_ST[B.state] || ['', ''];
      h += `<button class="rq-bs ${rqSel === 'b' + g ? 'on' : ''} s-${B.state}" data-rq="b${g}"><img src="${bossThumb(q)}" alt=""><b>${g >= 5 ? '<i class="bs2">둘째</i>' : ''}${esc(q.name)}</b><span class="bs-mt">${q.nodes.length}곳 · ${q.lv}명</span><span class="bs-gold"><i></i>${fmt(q.reward)}G</span><i class="bs-st ${st[1]}">${st[0]}</i></button>`; }
    return h + '</div>';
  }
  function bossPageHtml(g) {
    const B = s.boss[g], q = B.q;
    let R = nqDetailHtml(q, { boss: true });
    { const PZ = { 5: '레어 무기 하나 (다섯 직업 가운데 고름)', 6: '화해의 술 · 소개장 가운데 하나', 7: '비전서 「꿰뚫기」', 8: '어울림 술 · 담력의 술 · 버릇 고침약 가운데 하나', 9: '레어 장신구 하나 (다섯 능력치 가운데 고름)' }[g];   // 화-30 [임시 글]
      if (PZ) R += `<div class="rq-prize"><i>받을 것</i><b>${esc(PZ)}</b>${(s.prizeGot || {})[g] != null ? ' <small>(받음)</small>' : ''}</div>`; }
    const act = B.state === 'away', plan = B.state === 'wait' || B.state === 'prep';
    if (plan) bossSel = (B.plan || []).slice();
    bossSel = bossSel.filter(id => s.advs.some(a => a.id === id && a.alive));
    const swL = a => { const L = trV7() && !act && !plan && !bossSel.includes(a.id) ? Gm.rsvLabel(s, a) : null; return L && !L.own ? L : null; };   /* 170절 다: 바꿀 수 있는 예약 */
    if (trV7() && !act && !plan) bossSel = bossSel.filter(id => !(Gm.rsvLabel(s, s.advs.find(a => a.id === id)) || {}).own);   /* 고른 뒤 제 리퀘스트를 보냈으면 고름에서 뺌 */
    const lvA = trV7() && !act && !plan ? bossSel.map(id => s.advs.find(a => a.id === id)).filter(a => Gm.rsvLabel(s, a)) : [];   /* 172절 가: 파티에 들었지만 앞 예약이 남은 사람 — 「보내기」 때 빠짐 */
    const lv2 = lvNote(lvA, a => Gm.rsvLabel(s, a));
    const party = bossSel.map(id => s.advs.find(a => a.id === id)), mx = 3, pre7 = a => trV7() && isPrep(a) && B.state !== 'prep' && !act,   /* 174절 나 (V-39): 의뢰를 받고 떠날 준비 중인 사람은 다녀온 뒤에 옴 → 「예약 · 돌아오면 출발」 */
      away = party.some(a => a.state !== 'town' || (trV7() && a.train) || pre7(a)),   /* 166절: 정찰 · 작전 중도 「돌아오면」 */
      hurt7 = trV7() && away && party.every(a => a.state === 'injured' || (a.state === 'town' && !a.train && !pre7(a)));   /* 183절 나: 다친 사람만 기다림 → 「나으면」 */
    R += `<div class="rq-party"><span class="pl">파티 ${party.length} / ${mx}</span>${party.map(a => `<span class="pmw" title="${esc(a.name)}"><span class="pm" style="${faceStyle(a, 21, 110, 10.5)}"></span><b>${esc(a.name)}</b></span>`).join('') || `<em>아래에서 1~${mx}명을 고르세요 (섭외비 없음 · 길드가 보냄)</em>`}</div>`;   // [임시 글]
    let btn;
    if (act) btn = '<span class="rq-note">원정 중 — 원정 목록에서 볼 수 있어요.</span>';   // [임시 글]
    else if (plan) btn = `<button class="ux-btn" data-bact="cancel">출발 취소</button><span class="rq-note">${B.state === 'prep' ? '모두 모여 떠날 준비를 하고 있어요.' : away ? '모두 돌아오면 준비를 마치고 출발해요.' : '곧 준비를 마치고 출발해요.'}</span>`;   // [임시 글] 33절 지시 1 — 던전과 같은 모양
    else btn = `<button class="ux-btn primary ${party.length ? '' : 'soft-off'}" data-bact="send">보내기 <small>(${hurt7 ? '나으면 출발' : away ? '모두 돌아오면 출발' : '준비를 마치면 출발'})</small></button>`;   // [임시 글]
    { const late = !act && party.length && Gm.raidLate ? Gm.raidLate(s, bossSel, 1, null, trV7() && B.state !== 'prep') : null;   /* 182절: 준비 중(prep)은 바로 이 큰일의 준비 — 앞 일로 한 번 더 세지 않음 */   /* 111-2 ①: 막지 않고 알림 [임시 글 · 규칙이 줌] */
      const pick = nom2(swL, '이 일에');
      if (trV7() && !act) { const bt = plan ? '<button class="ux-btn" data-bact="cancel">출발 취소</button>' : btn, rest = plan ? `<span class="rq-note rq-sw2">${B.state === 'prep' ? '모두 모여 떠날 준비를 하고 있어요.' : hurt7 ? '나으면 준비를 마치고 출발해요.' : away ? '모두 돌아오면 준비를 마치고 출발해요.' : '곧 준비를 마치고 출발해요.'}</span>` : lv2;
        R += `<div class="rq-act">${bt}${pick || act2(late, rest)}<span class="rq-msg">${esc(bossMsg)}</span></div>`; }   /* 182절 나 · 다 */
      else R += `<div class="rq-act">${btn}${pick || lv2 || (late ? `<span class="rq-note rq-late">${esc(late)}</span>` : '')}<span class="rq-msg">${esc(bossMsg)}</span></div>`; }   /* 149절 라 (42-472): 「침공의 날까지 돌아오지 못합니다」는 단추 오른쪽 같은 줄(아래 줄이면 목록이 27 내려갔음) */
    if (!act) {
      R += `<div class="rq-nom ${plan ? 'off' : ''}"><div class="nh"><span>모험가</span><span>주력</span><span>애착</span><span></span><span></span><span>상태</span></div><div class="rq-nl pk-scroll">`;   /* 146절 나: 모험가 줄만 굴림 */
      const bTk = a => !bossSel.includes(a.id) && !swL(a) && !!(trV7() ? Gm.rsvLabel(s, a) || Gm.bossTaken(s, a) : Gm.bossTaken(s, a));
      const rows = s.advs.filter(a => a.alive).sort((x, y) => (bossSel.includes(y.id) - bossSel.includes(x.id)) || (trV7() ? bTk(x) - bTk(y) : 0) || (y.lv - x.lv) || (x.id - y.id));   /* 164절 나: V7은 못 고르는 줄만 맨 아래 */
      for (const a of rows) {
        const inP = bossSel.includes(a.id), rq = bTk(a), sw = swL(a), pk = sw && nomOn(a.id);
        const L7 = trV7() && rq ? (Gm.rsvLabel(s, a) || { k: '리퀘스트', nm: '리퀘스트' }) : null;   /* 164절 가: 「다른 일」 → 「예약됨: …」 · 166절: 수행 · 정찰 · 작전 중은 고를 수 있음(「예약 · 돌아오면 출발」) */
        const stx = trV7() ? (inP ? (a.state === 'town' && !a.train && !pre7(a) ? '<b class="ok">✔ 함께 감</b>' : '<b class="ok">✔ 예약</b>') : sw ? swSt(sw, pk) : L7 ? `<span class="rq7n" title="${esc(L7.nm)}">예약됨: ${L7.k}</span>` : a.state === 'quest' || a.train || pre7(a) ? '예약 · 돌아오면 출발' : a.state === 'injured' ? '예약 · 나으면 출발' : a.state === 'away' ? '마을 밖' : '지금 바로')
          : inP ? (a.state === 'town' ? '<b class="ok">✔ 함께 감</b>' : `<b class="ok">✔ 예약 (${a.state === 'injured' ? '부상' : '원정 중'})</b>`) : rq ? '<b class="ng">다른 일</b>' : a.state === 'quest' ? '원정 중 · 예약 가능' : a.state === 'injured' ? '부상 · 예약 가능' : a.state === 'away' ? '마을 밖' : '길드에 있음';   // 던전과 같은 글 (사용자 13:57)
        R += `<button class="nr ${inP ? 'in' : ''} ${rq ? 'no' : ''} ${pk ? 'swp' : ''}" data-bnom="${a.id}"><span class="who"><span class="ux-face" style="${faceStyle(a, 34, 178, 17)}"></span><span><b>${esc(a.name)}</b><em>${esc(a.cls)} Lv ${a.lv}${ctTag(a)}</em></span></span><span class="sv">${Math.round(Gm.finalStat(s, a, a.core))}</span><span>${Math.round(a.attach)}</span><span></span><span></span><span class="stx">${stx}</span></button>`;
      }
      R += '</div></div>';   /* .rq-nl · .rq-nom 끝 */
    }
    return R;
  }
  function bossNom(aid) {
    { const B = (s.boss || {})[String(rqSel).slice(1)]; if (B && B.state !== 'open') return; }
    const i = bossSel.indexOf(aid), a = s.advs.find(x => x.id === aid), pk = nomOn(aid); bossMsg = ''; nomPk = null;
    if (i < 0 && a && trV7()) { const L = Gm.rsvLabel(s, a);   /* 170절 다 */
      if (L) { if (L.own) bossMsg = `${a.name}: 「${L.nm}」에 가기로 했습니다.`; else if (bossSel.length >= 3) bossMsg = '셋까지 보낼 수 있습니다.';
        else if (!pk) nomPk = { k: rqSel, id: aid }; else bossSel.push(aid);   /* 172절 가: 파티에 넣기만 함 — 앞 예약은 「보내기」 때 빠짐 */
        renderPopup(); return; } }
    if (i >= 0) bossSel.splice(i, 1); else if (!a) return; else if (Gm.bossTaken(s, a)) bossMsg = `${a.name}: 다른 리퀘스트에 가기로 했습니다.`; else if (bossSel.length >= 3) bossMsg = '셋까지 보낼 수 있습니다.'; else bossSel.push(aid);   // [임시 글]
    renderPopup();
  }
  function bossAct(k) {
    const g = +String(rqSel).slice(1);
    if (k === 'send') { if (!bossSel.length) { bossMsg = '한 명 이상 골라 주세요'; renderPopup(); return; } const r = trV7() ? Gm.bossSwapSend(s, g, bossSel) : Gm.bossSend(s, g, bossSel); (r.outs || []).forEach(swToast); if (!r.ok) { bossMsg = r.why; } else { bossMsg = ''; hooks.changed(); } renderPopup(); }   // [임시 글]
    if (k === 'cancel') { Gm.bossCancel(s, g); bossSel = []; bossMsg = ''; hooks.changed(); renderPopup(); }
  }
  function dgCardHtml() {
    if (!dgShown()) return ''; const D = s.dg, d = DGI_(); if (!d) return ''; const C = s.cfg.dungeon, setAt = C.setAt;
    const act = s.active.find(x => x.dgRun || x.dgP), st = D.clear ? `정복 완료${C.keep ? ' · 계속 탐색 가능' : ''}` : act ? '원정 중' : D.plan ? '모이면 출발' : `다음 보상까지 ${Math.max(0, (D.prog < setAt && C.set ? setAt : 100) - D.prog)}%`;
    return `<button class="rq-dg ${rqSel === 'dg' ? 'on' : ''} ${D.seen ? '' : 'new'}" data-rq="dg"><img src="assets/icons/dungeon_goblin.png" alt=""><span class="tx"><span class="t1"><i class="gv">던전</i>${esc(d.name)}<small>${GR[d.g]}급 · 원정 ${D.runs.length}번</small></span>
      <span class="pb"><u style="width:${D.prog}%"></u>${C.set ? `<b style="left:${setAt}%"><i>세트 ${setAt}%</i></b>` : ''}<b style="left:99.6%"><i>정복</i></b></span>
      <span class="t2">정복 <b>${D.prog}%</b> · ${st} · 파티 ${C.party[0]}~${C.party[1]}명 · ${C.weeks}주</span></span></button>`;
  }
  function dgPageHtml() {   /* 140절 다 (42-415 · VN-42 · VN-53): 던전 쪽 = 시안 V7_1217_dungeon_after (오른쪽 장) — 방 넷은 그림 · 갈래 「파티 고르기 · 정복 · 보상」 · 표만 굴러감 · 마지막 단추는 큰 단추 */
    const D = s.dg, d = DGI_(), C = s.cfg.dungeon; D.seen = true;
    const rooms = d.rooms, fk = r => rooms[r] && (rooms[r].risky || rooms[r].safe) ? '<i class="lnk"></i><span class="fk">위험 / 안전</span><i class="lnk"></i>' : '<i class="lnk"></i>';
    const RM = (k, nm, boss) => `<div class="nd ${boss ? 'boss' : ''}"><img src="assets/icons/dungeon_goblin_${k}.png" alt="">${nm}</div>`;
    let R = `<div class="dg-hd"><img src="assets/icons/dungeon_goblin.png" alt=""><h1><span class="pk-tag">던전</span>${esc(d.name)}</h1><div class="meta">${GR[d.g]}급 · ${D.open}주에 발견${D.clear ? ` · ${D.clear}주에 정복` : ''}<br>정복 ${D.prog}% · 원정 ${D.runs.length}번</div></div>`;
    R += `<div class="pk-box dg-say">방 3개를 지나며 갈림길을 두 번 만납니다. 방 3 뒤에 <b>계속</b>을 고르면 고블린 대장이 기다립니다. 지면 그 자리에서 돌아옵니다. 갈림길은 원정 중 미니 뷰에서 고르고, 안 고르면 대장 성향대로 갑니다.</div>`;
    R += `<div class="dg-map">${RM('entrance', '입구')}${fk('2')}${RM('tunnel', '통로')}${fk('3')}${RM('den', '소굴')}${C.cont ? `<i class="lnk"></i><span class="fk">계속 / 귀환</span><i class="lnk"></i>${RM('chief', '대장', 1)}` : ''}</div>`;
    R += `<div class="pk-seg dg-seg"><button class="${dgMore ? '' : 'on'}" data-dgact="tab:party">파티 고르기</button><button class="${dgMore ? 'on' : ''}" data-dgact="tab:info">정복 · 보상</button></div>`;
    const act = s.active.find(x => x.dgRun || x.dgP), plan = D.plan, done = D.clear && !C.keep;
    if (plan) dgSel = plan.party.slice();
    dgSel = dgSel.filter(id => s.advs.some(a => a.id === id && a.alive));
    const party = dgSel.map(id => s.advs.find(a => a.id === id)), [mn, mx] = C.party;
    if (dgMore) {   /* 「정복 · 보상」 — 표의 자리에 책의 칸으로 (예전 알약 「정복 · 보상 보기 ▾」의 글 그대로) */
      const ok = C.progOk, nextSet = C.set && !D.setRecipe, gotSet = C.set && D.setRecipe, mk = (on, nx, tx) => `<li class="${on ? 'pk-ok' : nx ? 'pk-doing' : 'pk-no'}">${tx}${on ? ' ✔' : nx ? ' · 다음' : ''}</li>`;
      R += `<div class="pk-box dg-info pk-scroll"><div class="pk-gh">정복</div><ul><li>승산 여유 +${ok[0]}% · 팽팽 +${ok[1]}% · 위험 +${ok[2]}%</li><li>위험한 길 +${C.progRisky}%${C.cont ? ` · 보스 +${C.progBoss}%` : ''} · 실패 +${C.progFail}%</li></ul><div class="pk-gh">보상</div><ul><li>매번: ${esc((MATS.mat_mine_E || {}).name || '광석')} · ${esc((MATS.mat_study_E || {}).name || '마석')}(가끔)</li>`
        + `${C.set ? mk(gotSet, nextSet, `${C.setAt}% 고블린 사냥꾼 세트 조합법`) : ''}${C.rare ? mk(D.clear, !nextSet && !D.clear, '100% 왕초의 금이빨 목걸이 (하나뿐)') : ''}${C.recipe ? mk(D.clear, 0, '요리 조합법') : ''}${C.title ? mk(D.clear, 0, '칭호 「고블린 소탕꾼」') : ''}${C.royal ? mk(D.clear, 0, `왕국 포상 ${fmt(C.clearGold)}G · 명성 +${C.clearFame}`) : ''}</ul></div>`;
    } else {
      const P = party.length >= mn ? Gm.dgOdds(s, party) : null, lead = party.length ? Gm.reqSorted(party)[0] : null;
      R += `<div class="dg-pt"><b>파티 ${party.length} / ${mx}</b>${party.map(a => `<span class="pm" style="${faceStyle(a, 26, 136, 13)}" title="${esc(a.name)}"></span>`).join('')}<span class="pk-mut">${lead ? `대장: ${esc(lead.name)} (${Gm.RISK[lead.risk]}) — 갈림길을 안 고르면 대장 성향대로` : `아래에서 ${mn} ~ ${mx}명을 고르세요 · 섭외비 없음(길드가 보냄)`}</span>${P != null ? powTag(P).replace('승산 <b>', '승산 <b>') : ''}</div>`;
      if (!act && !done) {
        R += `<div class="dg-tw pk-scroll ${plan ? 'off' : ''}"><div class="dg-th"><span>모험가</span><span class="n">주력</span><span class="n">애착</span><span class="r">상태</span></div>`;
        const rows = s.advs.filter(a => a.alive).sort((x, y) => (dgSel.includes(y.id) - dgSel.includes(x.id)) || (y.lv - x.lv) || (x.id - y.id));
        for (const a of rows) {
          const inP = dgSel.includes(a.id), rq = !inP && Gm.reqReserved(s, a);
          const stx = inP ? `<span class="pk-doing">${a.state === 'town' ? '✔ 함께 감' : `✔ 예약 (${a.state === 'injured' ? '부상' : '원정 중'})`}</span>` : rq ? '<span class="pk-why">다른 리퀘스트</span>' : a.state === 'quest' ? '<span class="pk-doing">원정 중 · 예약 가능</span>' : a.state === 'injured' ? '<span class="pk-doing">부상 · 예약 가능</span>' : a.state === 'away' ? '<span class="pk-mut">마을 밖</span>' : '<span>길드에 있음</span>';
          R += `<button class="dg-tr ${inP ? 'on' : ''} ${rq ? 'no' : ''}" data-dgnom="${a.id}"><span class="who"><span class="face" style="${faceStyle(a, 36, 188, 18)}"></span><span><b>${esc(a.name)}</b><small>${esc(a.cls)} Lv ${a.lv}${ctTag(a)}</small></span></span><span class="n">${Math.round(Gm.finalStat(s, a, a.core))}</span><span class="n">${Math.round(a.attach)}</span><span class="r">${stx}</span></button>`;
        }
        R += '</div>';
      } else R += '<div class="dg-tw"></div>';
    }
    const why = !plan && !act && !done ? (party.length < mn ? `${mn}명 이상 골라 주세요` : Gm.dgWhy(s, party)) : null, away = party.some(a => a.state !== 'town');
    let end;
    if (done) end = '<span class="pk-mut">이미 정복한 던전입니다.</span>';
    else if (act) end = '<span class="pk-mut">원정 중 — 미니 뷰에서 갈림길을 고를 수 있습니다.</span>';
    else if (plan) end = `<button class="pk-btn big" data-dgact="cancel">출발 취소</button><span class="pk-mut">${plan.party.some(id => (s.advs.find(a => a.id === id) || {}).state !== 'town') ? '모두 돌아오면' : '다음 주에'} 게시판보다 먼저 출발합니다.</span>`;
    else end = `${why || dgMsg ? `<span class="pk-why">${esc(dgMsg || why)}</span>` : ''}<button class="pk-btn go big ${why ? 'off' : ''}" data-dgact="send">보내기</button><span class="pk-mut">${party.length && !away ? '다음 주에 게시판보다 먼저 떠납니다' : '원정 중인 사람이 있으면 모두 돌아온 뒤에 떠납니다'}</span>`;   /* 「(모두 돌아오면 출발)」을 단추 밖으로 [임시 글] */
    if ((done || act) && dgMsg) end = `<span class="pk-why">${esc(dgMsg)}</span>` + end;
    R += `<div class="dg-end">${end}</div>`;
    return `<div class="pk pk-R dg-R">${R}</div>`;
  }
  function dgNom(aid) {
    if (s.dg && s.dg.plan) return; const i = dgSel.indexOf(aid), mx = s.cfg.dungeon.party[1], a = s.advs.find(x => x.id === aid); dgMsg = '';
    if (i >= 0) dgSel.splice(i, 1); else if (a && Gm.reqReserved(s, a)) dgMsg = `${a.name}: 다른 리퀘스트에 가기로 했습니다.`; else if (dgSel.length >= mx) dgMsg = `${mx}명까지 보낼 수 있습니다.`; else dgSel.push(aid);
    renderPopup();
  }
  function dgAct(act) {
    if (act === 'more') { dgMore = !dgMore; renderPopup(); return; }
    if (act === 'tab:info' || act === 'tab:party') { dgMore = act === 'tab:info'; renderPopup(); return; }   /* 140절 다: 갈래 둘 */
    dgMsg = '';
    if (act === 'send') { const party = dgSel.map(id => s.advs.find(a => a.id === id)), r = party.length < s.cfg.dungeon.party[0] ? { ok: false, why: `${s.cfg.dungeon.party[0]}명 이상 골라 주세요` } : Gm.dgPlan(s, dgSel, false);
      if (!r.ok) { rqShake(r.why); dgMsg = r.why; } else rqStamp('출발', `「${(DGI_() || {}).name || '던전'}」 · 모이면 출발`); }
    else if (act === 'cancel') { Gm.dgCancel(s); dgSel = []; }
    hooks.changed && hooks.changed(); renderPopup();
  }
  // 2026-11-19 계약 표시 (사용자: 디자인은 Claude 에게 · 칸 크기가 바뀌지 않게) — 직업 · Lv 줄 끝에 작은 남색 꼬리표, 점 = 남은 '거절 없는 지명' (4주 2번)
  const ODDS = { cut: [0.7, 0.4], nm: ['여유', '팽팽', '위험'] }, oddsK = P => P >= ODDS.cut[0] ? 0 : P >= ODDS.cut[1] ? 1 : 2;   /* 204절 가 (42-642): 승산 칩과 새 침공의 대비도가 함께 쓰는 낱말과 경계 [임시] */
  const rtOddTx = n => `${ODDS.nm[oddsK(n / 100)]} ${n}%`;   /* 「위험 0%」 */
  const rtOddC = n => ['#7d9a4e', '#d8b04a', '#9a3b26'][oddsK(n / 100)];   /* 205절 다 (K-105): 대비도 막대의 색 — 낱말과 같은 경계(70 · 40) · 준비 쪽과 리퀘스트 책의 침공 카드 · 새 침공만 */
  function powTag(P) {   // 2026-11-19 사용자 확정: 전투는 확률이 아니라 실제 전투로 결과가 남 → % 대신 승산 칩 (모의 전투 30번 이긴 비율, 경계 70 · 40% [임시])
    const k = oddsK(P), nm = ODDS.nm[k], cl = ['ok', 'mid', 'bad'][k], d = ['●●●', '●●○', '●○○'][k];
    return `<span class="rq-pow ${cl}" title="모의 전투 30번 중 약 ${Math.round(P * 30)}번 이김">승산 <b>${nm}</b><i>${d}</i></span>`;
  }
  function buffIco(a, pt) {   // 2026-11-19 요리 버프 아이콘 (이번 원정 동안)
    const b = Gm.mealBuffOf && Gm.mealBuffOf(s, a); if (!b) return '';
    return `<img class="buff-ico${pt === 2 ? ' ptd' : pt ? ' pt' : ''}" src="assets/${b.icon}" alt="" title="${esc(b.name)} — ${esc(b.effect)} (이번 의뢰 동안)">`;
  }
  function ctTag(a) {
    if (!Gm.cActive(s, a)) return ''; const left = Math.max(0, Gm.cCallsLeft(s, a)), max = (s.cfg.contract && s.cfg.contract.callMax) || 2;
    return `<span class="ct-tag ${left ? '' : 'used'}" title="계약 모험가 · 거절 없는 지명 ${left}/${max}번 남음 (4주마다 다시 참)">계약${Array.from({ length: max }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('')}</span>`;
  }
  function rqShake(why) {   // 못 채운 요구 칩이 좌우로 흔들림 + 이유 (2026-11-19)
    const box = document.querySelector('.bk-rq .bk-r'); if (!box) return;
    const m = box.querySelector('.rq-msg'); if (m) { m.textContent = why; m.classList.remove('warn'); void m.offsetWidth; m.classList.add('warn'); }
    box.querySelectorAll('.rq-chip.need.no').forEach(c => { c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); });
    if (root.Audio && root.Audio.sfx) try { root.Audio.sfx('warn'); } catch (e) {}
  }
  function rqAct(act) {
    if (act === 'main') { { const w = Gm.mainView(s).acceptWhy; if (!Gm.mainAccept(s) && w) toast(w, 'warn'); } hooks.changed && hooks.changed(); renderPopup(); return; }
    const v = Gm.reqView(s).find(x => x.r.id === rqSel); if (!v) return;
    const top = s.log[0]; rqMsg = '';
    if (act === 'give' && !v.canPay) { rqShake('아직 준비가 부족합니다.'); return; }
    if (act === 'send' && v.r.state === 'open' && Gm.reqSendWhy(s, v.r)) { rqShake(Gm.reqSendWhy(s, v.r)); return; }
    if (act === 'give') { if (!Gm.reqGive(s, v.r.id)) rqMsg = '아직 준비가 부족합니다.'; else rqStamp('수락', `「${v.name}」`); }   // 2026-11-17 사용자: 도장은 밤 원본(초록 '수락' + 「이름」)으로
    else if (act === 'refuse') Gm.reqRefuse(s, v.r.id);
    else if (act === 'send') { const ow = trV7() ? Gm.reqSwapSend(s, v.r.id) : { ok: Gm.reqSend(s, v.r.id) }; if (ow.out) swToast(ow.out);   /* 175절 */
      if (ow.ok) { if ((v.r.tut || (v.r.sure && s.tutR && !s.tutR.end)) && Gm.reqLaunchTut && root.Tutorial && root.Tutorial.act && root.Tutorial.act(() => Gm.reqLaunchTut(s, v.r.id, true))) { rqMsg = '지금 바로 떠나요'; rqStamp('수락', `「${v.name}」 · 바로 출발`); } else if (RQN()) { const w = rqWait(v.r).length; rqMsg = w ? '' : '모이는 대로 떠나요'; rqStamp('수락', `「${v.name}」 · ${w ? '모이면 출발' : '바로 출발'}`); } else { rqMsg = Gm.reqWaitOf(s, v.r).length ? '' : '다음 주에 게시판 의뢰보다 먼저 떠나요'; rqStamp('수락', `「${v.name}」 · ${Gm.reqWaitOf(s, v.r).length ? '모이면 출발' : '다음 주 출발'}`); } } }   // 2026-11-23 버그 9: 튜토리얼 리퀘스트는 보내기 즉시 출발
    else if (act === 'unsend') Gm.reqUnsend(s, v.r.id);
    else if (act === 'office') Gm.build(s, '집무실');
    rqFlush(top); hooks.changed(); renderPopup();
  }
  const rqWait = r => Gm.reqWaitOf(s, r).concat(trV7() ? Gm.reqPartyOf(s, r).filter(a => !Gm.reqWaitOf(s, r).includes(a) && (isPrep(a) || a.state === 'injured')) : []);   /* 174절 나: 아직 모이지 않은 사람 — 떠날 준비 중도(화면에서만) */
  const rqOwnL = (r, a) => { const L = trV7() && r.state === 'open' && a.id === r.who ? Gm.rsvLabel(s, a, r.id) : null; return L && !L.own ? L : null; };   /* 175절 */
  function rqSwL(r, x) {   /* 170절 다: 이 리퀘스트로 바꿀 수 있는 예약 — 본인 · 거절은 아님(172절 다: 다른 리퀘스트로 나가 있는 것은 예약이 아님) */
    if (!trV7() || r.state !== 'open' || x.inParty || x.owner || x.refused) return null;
    const a = s.advs.find(z => z.id === x.id), L = a && Gm.rsvLabel(s, a, r.id); if (!L || L.own) return null;
    return L; }
  function rqNom(aid) {
    { const r = s.req.open.find(z => z.id === rqSel), pk = nomOn(aid), x = r && Gm.reqNomList(s, r.id).find(z => z.id === aid); nomPk = null;
      if (x && rqSwL(r, x)) { const full = r.party.length >= (Gm.reqPartyRange(s, r.id) || [0, 9])[1];
        if (!pk && !full) { nomPk = { k: rqSel, id: aid }; rqMsg = ''; renderPopup(); return; }
        const a = s.advs.find(z => z.id === aid), res = Gm.reqNominate(s, r.id, aid, true); if (res.left) swToast(res.left);
        rqMsg = res.why ? (res.why.startsWith(a.name + ':') ? res.why : `${a.name}: ${res.why}`) : `${a.name}: ${res.ok ? '✔' : '✖'} "${res.line}"${res.fee ? ` (섭외비 −${res.fee}G)` : ''}`;
        hooks.changed(); renderPopup(); return; } }
    const a = s.advs.find(x => x.id === aid), res = Gm.reqNominate(s, rqSel, aid, trV7()); if (!a) return;   /* 172절 다: V7은 이미 떠난 다른 리퀘스트의 사람도 예약으로 받음 */
    rqMsg = res.removed ? `${a.name}: 파티에서 뺐습니다.` : res.why ? (res.why.startsWith(a.name + ':') ? res.why : `${a.name}: ${res.why}`) : `${a.name}: ${res.ok ? '✔' : '✖'} "${res.line}"${res.fee ? ` (섭외비 −${res.fee}G)` : ''}`;
    hooks.changed(); renderPopup();
  }
  // 화면에서 바로 일어난 리퀘스트 기록(완료 · 거절 등)을 로그 · 대사로 흘려보냄 (주 진행 때는 main.js 가 UI.onLogs 로 보냄)
  function rqFlush(top) { const f = []; for (const L of s.log) { if (L === top) break; f.push(L); } if (f.length && f.length < 20) UI.onLogs(f.reverse()); }
  UI.reqBadge = function () { goalShow(); const n = (s.req ? s.req.open : []).filter(r => r.isNew && !rqHide.has(r.id)).length + (s.main && s.main.state === 'offer' ? 1 : 0) + (dgShown() && !s.dg.seen ? 1 : 0), b = q('#bookMarks [data-ch="req"]'); if (b) b.classList.toggle('alert', n > 0); const c = q('#bReq'); if (c) { c.textContent = n; c.hidden = !n; } return n; };
  const TITLES = { gift: '선물하기', facw: '시설', tent: '천막', train: '수행', picks: '보상 고르기', req: '리퀘스트', order: '길드 의뢰', trade: '매입 · 위탁', car: '떠돌이 상단', sell: '소재 판매 창구', promo: '전직 제안', board: '의뢰 게시판', ledger: '장부', advs: '모험가', fac: '건설', meals: '식당', log: '길드 기록', codex: '도감', verify: '관문 1 검증', opts: '설정' };
  UI.open = function (name) { closingBk = false;
    if (name === 'raid' && !raidTabOn()) name = 'req';   /* 138절 가-0 */
    if (advAc) pmMenuClose();   /* 114-8: 창이 열리면 닫힘 → 그 사람은 하던 일로 */
    if (name === 'sell' && Gm.gqOn(s)) name = 'trade';
    { const k = lkOfPop(name); if (k && !lkOpen(k)) return; if (k) lkSeen(k); }   // 2026-11-23 메뉴 잠금: 잠긴 장은 열지 않음 · 처음 열면 NEW 뗌   // 2026-11-20: 소재 판매는 소재 관리에 합침
    if (name === 'sell' && !s.built['판매창구']) { toast('판매 창구를 먼저 지어야 합니다. (로비의 판매 창구를 눌러 설치)', 'info'); return; }
    if (name === 'car' && s && (Gm.carOn(s) || rareHere())) { carSeen = (Gm.carOn(s) ? Gm.carHere(s) : []).map(c => c.id + ':' + s.car[c.id].until).concat(rareHere() ? ['rare:' + s.rare.until] : []).join(','); setTimeout(carBadge, 0); }
    const wasOpen = q('#popBack').classList.contains('open'), prev = popup; if (name !== prev) { rxMan = {}; nomPk = null; msgClear(); }   /* 167절 나 */
    if (!bookHold) { bookHold = true; clkStop('book'); document.body.classList.add('bookOn'); }   // 책을 펼치면 일시정지 + HUD 숨김 (2026-11-16)
    if (earFrom && name !== earFrom.pop) earFrom = null;   /* 134절 다-2 */
    gTipHide();   /* 134절 라-1 (K-29) */
    const go = () => {
      popup = name; q('#popTitle').textContent = popTitle(name);
      q('#popBack').classList.add('open'); stage.ui.querySelectorAll('[data-pop]').forEach(b => b.classList.toggle('on', b.dataset.pop === name));
      if (name === 'train' && prev !== 'train' && trV7()) rosView = 'stat';   /* 162절 다: 왼쪽 명부는 「능력치」로 골라 둔 채 */
      q('#popBody').innerHTML = ''; q('#popBody').dataset.g = ''; q('#popBody').dataset.p = name; renderPopup(); q('#popBody').scrollTop = 0;
      bookSync(name);
      if (name === 'verify') verify();
    };
    // 책 연출 (2026-11-14, js/book_fx.js): 다른 장으로 가면 쪽 넘기기(여러 장이면 촤르륵), 처음 열면 표지 펼치기
    const ci = n => BOOK.findIndex(c => c.pops.includes(n));
    if (root.BookFX && wasOpen && prev && ci(prev) >= 0 && ci(name) >= 0 && ci(prev) !== ci(name)) { root.BookFX.flip(ci(prev), ci(name), go); return; }
    go();
    if (root.BookFX && !wasOpen) root.BookFX.openCover();
  };
  UI.chapterOf = name => (chapterOf(name) || {}).id || null;   // 2026-11-19 튜토리얼: 책이 열려 있을 때 메뉴 단추 대신 밝힐 책갈피
  UI.popupName = () => popup;   // 2026-11-18 튜토리얼: 지금 펼친 장
  UI.repop = () => { if (popup) renderPopup(); };   // 지금 장을 다시 그림 (튜토리얼이 재료를 준 뒤 등)
  UI.dlgBusy = () => !!(Dlg.cur || Dlg.lines.length || Dlg.gap > 0);
  UI.dlgWait = () => dlgLater.length > 0 || talkEndQ.length > 0 || rqdQ.length > 0 || UI.dlgBusy();   // 221절 다: 책이 닫히기를 기다리는 대사 · 부탁이 있는가
  UI.dlgOwn = () => dlgPass();   // 210절 마: 다음 말이 안내 자신의 말인가
  UI.dlgUp = () => !!(Dlg.cur && Dlg.wait <= 0 && q('#dlg').classList.contains('open'));   /* 210절 마: 대화 창이 실제로 보임(줄만 서 있는 것은 아님) */
  UI.dlgSince = () => (performance.now() - (Dlg.closedAt || 0)) / 1000;   /* 149절 다: 대화 창이 닫힌 뒤 지난 초 — 아래 HUD가 제자리로 돌아오는 데 1.2초(index.html #hudBR · #hudTR transition .3s + .9s) */
  let closingBk = false;   /* 158절 나 (10-59): 표지를 덮는 연출(약 0.7초 · 느린 PC는 더) 동안에도 책(popup)은 열려 있는 것으로 셈 → 그동안 「책을 닫아 주세요」 · 반짝임이 남아 「첫 누름이 먹지 않음」처럼 보였음 — 닫기를 누른 때부터 「닫히는 중」 */
  UI.bookClosing = () => !!(popup && closingBk);
  UI.closeFx = function () { if (root.BookFX && popup) { closingBk = true; root.BookFX.closeCover(() => UI.close()); } else UI.close(); };   // 책끈 · Esc · 바깥 누르기 = 표지 덮으며 닫기
  let bookHold = false;   // 책이 펼쳐진 동안 시간 정지: 닫으면 펼치기 전 속도로
  UI.autoPop = null;   /* 105절 덧붙임 (P-40): 게임이 저절로 연 책(월말 결산 · 상단) — 열린 동안 튜토리얼의 어두운 덮개를 띄우지 않음 · 닫으면 지움 */
  UI.close = function () { closingBk = false; rxMan = {}; nomPk = null; msgClear(); UI.autoPop = null; earFrom = null; gTipHide();   /* 134절 다-2 · 라-1 (K-29) */ if (advView === 'guest' || advView === 'dismiss') { advView = 'detail'; nwDraft = null; }   // 화-31: 손님 · 방출 쪽은 닫으면 명부로
    setTimeout(() => { if (!popup && dlgLater.length) { const L = dlgLater.splice(0); for (const x of L) UI.say(x); } }, 350); if (bookHold) { bookHold = false; document.body.classList.remove('bookOn'); clkGo('book'); } mTipHide(); const kt = document.getElementById('kToast'); if (kt) kt.classList.remove('on'); popup = null; q('#popBack').classList.remove('open'); stage.ui.querySelectorAll('[data-pop]').forEach(b => b.classList.remove('on')); };
  // 2026-12-07 P-9 가(책 부록 H · S-7): 책을 다시 그리면 쪽의 스크롤이 맨 위로 돌아감 — 「소재 건네기」처럼 쪽 아래에서 누르는 것은 누를 때마다 바뀐 수가 화면 밖으로 밀렸음
  //   → 다시 그리기 전의 스크롤(두 쪽 · 설비 격자)을 적어 두었다가 그린 뒤 되돌림. 같은 장을 다시 그릴 때만 씀(대장간 · 물약 상점의 창에는 해당하는 칸이 없어 아무 일도 하지 않음)
  function keepScroll(draw) { const SEL = '#popBody .bk2 > section, #popBody .fgrid', at = [...document.querySelectorAll(SEL)].map(e => e.scrollTop); draw(); [...document.querySelectorAll(SEL)].forEach((e, i) => { if (at[i]) e.scrollTop = at[i]; }); }
  let msgW = null;   /* 209절 나 (V-48): 리퀘스트 · 보스 · 던전 쪽의 단추 옆 알림 글 — 그 주에 누른 것의 대답이므로 주가 바뀌거나 책을 닫거나 다른 쪽으로 가면 지움 */
  const msgClear = () => { rqMsg = ''; bossMsg = ''; dgMsg = ''; if (!kAnim) kMsg = null; };
  function renderPopup() { if (s && msgW !== s.week) { msgW = s.week; msgClear(); } renderPopup0(); earSync(); gTipHide(); pkMore(); }
  function pkMore() { document.querySelectorAll('#popBody .pk-scroll').forEach(el => { const f = () => el.classList.toggle('more', el.scrollTop + el.clientHeight < el.scrollHeight - 2); f(); el.onscroll = f; }); }   /* 140절 부품 12: 아래에 더 있으면 옅은 그림자 */   /* 134절 다-2 접힌 모서리 · 라-1 (K-29): 쪽을 다시 그리면 설명 팝업을 지움 */
  /* 134절 다-2 (VN-21 · 25 · 결정 42-390): 뒤로 가기 = 왼쪽 장 왼쪽 위의 접힌 모서리 — 단추로 넘어온 때에만 보임 · 누르면 바로 앞의 쪽(그때의 고른 것)으로
     쪽 안의 표시(.bk-earmk: data-ear · data-to) 또는 다른 장에서 넘어온 기록(earFrom)으로 정함 [출발값 — 그림 파일 없이 그림] */
  let earFrom = null;   /* { pop, to, act } */
  const EAR_SVG = '<svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true"><defs><linearGradient id="earA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9b48f"/><stop offset="1" stop-color="#dccaa8"/></linearGradient><linearGradient id="earB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6d2c2b"/><stop offset="1" stop-color="#a04b48"/></linearGradient><filter id="earS" x="-20%" y="-20%" width="150%" height="150%"><feDropShadow dx="3" dy="4" stdDeviation="3" flood-color="#2a140a" flood-opacity=".45"/></filter></defs><polygon points="0,0 100,0 0,100" fill="url(#earA)"/><polygon points="100,0 0,100 92,92" fill="url(#earB)" stroke="#582222" stroke-width="1.5" filter="url(#earS)"/><path d="M78 78 L54 54 M54 54 l17 2 M54 54 l2 17" stroke="#fff3dc" stroke-width="5" stroke-linecap="round" fill="none"/></svg>';
  function earSync() {
    const E = document.getElementById('bookEar'); if (!E) return;
    const mk = q('#popBody .bk-earmk'), book = q('#pop').classList.contains('book');
    let to = null, act = null; if (mk) { to = mk.dataset.to; act = mk.dataset.ear; } else if (earFrom && earFrom.pop === popup) { to = earFrom.to; act = earFrom.act; }
    E.classList.toggle('on', !!(to && book && popup)); E.dataset.act = act || ''; E.querySelector('small').textContent = to ? '· ' + to : '';
  }
  UI.earFrom = (pop, to, act) => { earFrom = { pop, to, act }; };
  function renderPopup0() {
    const b = q('#popBody');
    if (popup === 'board') renderBoard(b);
    else if (popup === 'ledger') { b.innerHTML = ledgerHtml(); mgBook(b, 'ledger'); ledgerTipBind(b); b.querySelectorAll('[data-lgadv]').forEach(e => { e.onclick = () => { const a = s.advs.find(x => String(x.id) === e.dataset.lgadv); if (!a) return; openAdv = a.id; UI.open('advs'); }; });   /* 159절: 보고의 이름 → 「모험가」 장의 명부를 그 사람을 고른 채로 */ { const r = b.querySelector('.bk-r') || b; r.insertAdjacentHTML('beforeend', '<div class="mg-more"><button data-sub="log">🗒 길드 기록</button></div>'); } }   // 2026-11-23 책 단순화 2: 기록은 탭 대신 장부 아래 단추
    else if (popup === 'advs') { const keep = sel => { const el = b.querySelector(sel); return el ? el.scrollTop : 0; }, t1 = keep('.av-list, .rs-list'), t2 = keep('.av-main'); b.innerHTML = document.getElementById('pop').classList.contains('book') ? advsBookHtml() : advsHtml(); const d1 = b.querySelector('.av-list, .rs-list'), d2 = b.querySelector('.av-main'); if (d1) d1.scrollTop = t1; if (d2) d2.scrollTop = t2; advTipBind(b); }
    else if (popup === 'promo') { const l0 = b.querySelector('.pm-list'), m0 = b.querySelector('.pm-main'), y = l0 ? l0.scrollTop : 0, sel0 = b.dataset.psel, my = m0 ? m0.scrollTop : 0; b.innerHTML = document.getElementById('pop').classList.contains('book') ? promoBookHtml() : promoHtml(); const l1 = b.querySelector('.pm-list'), m1 = b.querySelector('.pm-main'); if (l1) l1.scrollTop = y; if (m1 && sel0 === String(promoSel)) m1.scrollTop = my; b.dataset.psel = promoSel; const on = l1 && l1.querySelector('.ux-row.on'); if (on && (on.offsetTop < l1.scrollTop || on.offsetTop + on.offsetHeight > l1.scrollTop + l1.clientHeight)) on.scrollIntoView({ block: 'nearest' }); }   // 목록이 길어도 스크롤 위치 유지, 고른 모험가는 보이게
    else if (popup === 'facw') b.innerHTML = facWinHtml();   // 화-17
    else if (popup === 'tent') b.innerHTML = tentHtml();
    else if (popup === 'train') { if (trV7()) { const k = el => el ? el.scrollTop : 0, t1 = k(b.querySelector('.rs-list')); b.innerHTML = train7Html(); const l = b.querySelector('.rs-list'); if (l) l.scrollTop = t1; advTipBind(b); } else b.innerHTML = trainHtml(); }   // 화-27 · 162절: V7은 명부 + 수행 쪽
    else if (popup === 'gift') { const k = sel => { const el = b.querySelector(sel); return el ? el.scrollTop : 0; }, t1 = k('.bk-l'), t2 = k('.gw-pl'); b.innerHTML = giftHtml(); const l = b.querySelector('.bk-l'), r = b.querySelector('.gw-pl'); if (l) l.scrollTop = t1; if (r) r.scrollTop = t2; }   // 5-59
    else if (popup === 'picks') b.innerHTML = picksHtml();   // 화-30   // 화-15 · 화-18
    else if (popup === 'fac') b.innerHTML = document.getElementById('pop').classList.contains('book') ? facBookHtml() : facHtml();
    else if (popup === 'meals') { const m0 = b.querySelector('.kmenuwrap'), y = m0 ? m0.scrollTop : 0; b.innerHTML = mealsHtml(); mgBook(b, 'meals'); const m1 = b.querySelector('.kmenuwrap'); if (m1) m1.scrollTop = y; }   // 메뉴판만 스크롤 (위쪽 보관함·조리대는 고정)
    else if (popup === 'log') { const l0 = b.querySelector('.gl-past, .gl-list'), y = l0 ? l0.scrollTop : 0; b.innerHTML = logHtml(); mgBook(b, 'log'); const l1 = b.querySelector('.gl-past, .gl-list'); if (l1) l1.scrollTop = y; }   // 필터 줄은 고정, 목록만 스크롤 (다시 그려도 위치 유지)
    else if (popup === 'codex') { b.innerHTML = codexHtml(); mgBook(b, 'codex'); }
    else if (popup === 'sell') { b.innerHTML = sellHtml(); mgBook(b, 'sell'); }
    else if (popup === 'trade') { const k = b.querySelector('.gq-mp'), y = k ? k.scrollTop : 0; b.innerHTML = Gm.gqOn(s) ? matHtml() : tradeHtml(); const k1 = b.querySelector('.gq-mp'); if (k1) k1.scrollTop = y; }   // 2026-11-20 매입 개편: 목록 스크롤 유지
    else if (popup === 'car') { const keep = sel => { const el = b.querySelector(sel); return el ? el.scrollTop : 0; }, y1 = keep('.bk-car .bk-l'), y2 = keep('.bk-car .bk-r'); b.innerHTML = carHtml(); const l1 = b.querySelector('.bk-car .bk-l'), r1 = b.querySelector('.bk-car .bk-r'); if (l1) l1.scrollTop = y1; if (r1) r1.scrollTop = y2; }   // 2026-11-20 떠돌이 상단
    else if (popup === 'order') { const keep = sel => { const el = b.querySelector(sel); return el ? el.scrollTop : 0; }, y1 = keep('.bk-gq .bk-l'), y2 = keep('.bk-gq .no-list') || keep('.bk-gq .bk-r'); b.innerHTML = Gm.gqOn(s) ? gqHtml() : orderHtml(); const l1 = b.querySelector('.bk-gq .bk-l'), r1 = b.querySelector('.bk-gq .no-list') || b.querySelector('.bk-gq .bk-r'); if (l1) l1.scrollTop = y1; if (r1) r1.scrollTop = y2; }   // 2026-11-20 길드 의뢰
    else if (popup === 'opts') b.innerHTML = optsHtml();
    else if (popup === 'raid') { const k0 = b.querySelector('.rt-ros'), y = k0 ? k0.scrollTop : 0; b.innerHTML = raidTabHtml(); const k1 = b.querySelector('.rt-ros'); if (k1) k1.scrollTop = y; }   /* 138절 */
    else if (popup === 'req') { const keep = sel => { const el = b.querySelector(sel); return el ? el.scrollTop : 0; }, y1 = keep('.bk-rq .bk-r'), y2 = keep('.rq-list'), y3 = keep('.bk-rq .rq-nl'), sel0 = b.dataset.rsel; b.innerHTML = reqHtml(); const r1 = b.querySelector('.bk-rq .bk-r'), l1 = b.querySelector('.rq-list'), n1 = b.querySelector('.bk-rq .rq-nl'); if (r1 && sel0 === String(rqSel)) r1.scrollTop = y1; if (n1 && sel0 === String(rqSel)) n1.scrollTop = y3;   /* 146절 나: 모험가 목록의 굴린 자리도 지킴 */ if (l1) l1.scrollTop = y2; b.dataset.rsel = rqSel; UI.reqBadge(); }
  }

  // 소재 판매 창구 (docs/balance/economy_v1.md 6절, 시설 팝업 '판매하기'로 열기): 보관 소재를 직접 팖. 음식이 아닌 소재 먼저, 음식 소재는 "요리 재료"
  const SELL_P = [1, 1, 1, 3, 4, 5, 9];
  let sellSel = null;
  const sellPrice = m => Gm.matSellPrice(s, m.id);   // 판매 창구 업그레이드 +3G (2026-11-12) · 2026-11-17 규칙은 game_core.matSellPrice · 2026-11-19 시세
  const trendTag = id => { const t = Gm.mktTrend(s, id), x = Gm.mktMult(s, id); return `<span class="mk-tr ${t > 0 ? 'up' : t < 0 ? 'dn' : ''}" title="시세 · 기준가의 ${Math.round(x * 100)}% (4주 전과 비교)">${t > 0 ? '▲ ' : t < 0 ? '▼ ' : ''}기준 ${Math.round(x * 100)}%</span>`; };   // V4 2단계
  function sellDo(ids, all) { const { n, g } = Gm.sellMats(s, ids.map(id => [id, all ? (s.mats[id] || 0) : 1]));
    if (!n) return;   // 장부: '소재 판매' 줄 (game_core.sellMats)
    Gm.log(s, `소재 ${n}개를 팔아 ${g}G를 받았습니다.`, 'guild'); UI.hud && UI.hud(); }
  // 2026-11-19 시세 그래프 (V4 2단계): 한 소재의 최근 시세(G) 선 하나 + 기준가 점선. 주마다 마우스를 올리면 값. 색은 선 #00897b (검사 통과: 채도 · 대비), 글자는 잉크색
  function priceChart(id, W, H, weeks, noBase) {   // noBase: 기준가 선 · 글자 없이 (2026-11-20 사용자: 기준가는 기획서에만)
    const L = weeks ? Gm.mktLogOf(s, id).slice(-weeks) : Gm.mktLogOf(s, id), base = Gm.matBase(id), wk = w => { const d = s.week - w; return d <= 1 ? '이번 주' : (d - 1) + '주 전'; };
    if (L.length < 2) return '<div class="pc-none">시세 기록이 2주 이상 쌓이면 그래프가 보입니다.</div>';
    const ps = L.map(x => x[1]), lo = Math.min(base, ...ps), hi = Math.max(base, ...ps), y0 = Math.max(0, Math.floor(lo - Math.max(0.5, (hi - lo) * 0.15))), y1 = Math.ceil(hi + Math.max(0.5, (hi - lo) * 0.15));
    const ml = 34, mr = 46, mt = 10, mb = 22, iw = W - ml - mr, ih = H - mt - mb;
    const X = i => ml + (L.length === 1 ? iw : iw * i / (L.length - 1)), Y = v => mt + ih * (1 - (v - y0) / (y1 - y0 || 1));
    const line = L.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join(''), last = L[L.length - 1], lx = X(L.length - 1), ly = Y(last[1]);
    const step = iw / Math.max(1, L.length - 1);
    const hits = L.map((x, i) => `<rect class="pc-hit" x="${(X(i) - step / 2).toFixed(1)}" y="${mt}" width="${step.toFixed(1)}" height="${ih}"><title>${wk(x[0])} · ${Math.round(x[1])}G${noBase ? '' : ` (기준의 ${Math.round(x[1] / base * 100)}%)`}</title></rect><circle class="pc-dot" cx="${X(i).toFixed(1)}" cy="${Y(x[1]).toFixed(1)}" r="4"></circle>`).join('');
    return `<svg class="pc" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc((MATS[id] || {}).name || id)} 시세 기록: ${L.length}주, 지금 ${Math.round(last[1])}G, 기준 ${base}G">`
      + `<line class="pc-ax" x1="${ml}" y1="${mt + ih}" x2="${ml + iw}" y2="${mt + ih}"/>`
      + (noBase ? '' : `<line class="pc-base" x1="${ml}" y1="${Y(base).toFixed(1)}" x2="${ml + iw}" y2="${Y(base).toFixed(1)}"/><text class="pc-t" x="${ml + iw + 4}" y="${(Y(base) + 4).toFixed(1)}">기준 ${base}G</text>`)
      + `<text class="pc-t" x="${ml - 4}" y="${mt + 4}" text-anchor="end">${y1}G</text><text class="pc-t" x="${ml - 4}" y="${mt + ih}" text-anchor="end">${y0}G</text>`
      + `<text class="pc-t" x="${ml}" y="${H - 4}">${wk(L[0][0])}</text><text class="pc-t" x="${ml + iw}" y="${H - 4}" text-anchor="end">이번 주</text>`
      + `<path class="pc-line" d="${line}"/><circle class="pc-end" cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="4"/><text class="pc-v" x="${(lx + 7).toFixed(1)}" y="${(ly - 6).toFixed(1)}">${Math.round(last[1])}G</text>${hits}</svg>`;
  }
  function priceSpark(id) {   // 매입 · 위탁 줄에 붙는 작은 선 (최근 12주)
    const L = Gm.mktLogOf(s, id).slice(-12); if (L.length < 2) return '';
    const ps = L.map(x => x[1]), lo = Math.min(...ps), hi = Math.max(...ps), W = 56, H = 18, X = i => 1 + (W - 2) * i / (L.length - 1), Y = v => H - 2 - (H - 4) * (hi === lo ? 0.5 : (v - lo) / (hi - lo));
    return `<svg class="pc-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path d="${L.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x[1]).toFixed(1)}`).join('')}"/></svg>`;
  }
  function sellHtml() {
    const mats = s.mats || {}, known = s.knownMats || {};
    const have = Object.values(MATS).filter(m => known[m.id] && (mats[m.id] || 0) > 0).sort((a, b) => GR.indexOf(a.grade) - GR.indexOf(b.grade));
    const nf = have.filter(m => m.line !== 'food'), fd = have.filter(m => m.line === 'food');
    if (sellSel && !(mats[sellSel] > 0)) sellSel = null; if (!sellSel && have.length) sellSel = (nf[0] || fd[0]).id;
    const cell = m => `<button class="kmat ${sellSel === m.id ? 'sel' : ''}" data-ssel="${m.id}" data-mt="${m.id}"><span class="ux-slot" data-g="${GR.indexOf(m.grade)}">${matImg(m)}${cntBadge(mats[m.id])}</span><em>${esc(m.name)}</em></button>`;
    const sum = ms => ms.reduce((t, m) => t + Gm.sellPreview(s, m.id, mats[m.id]), 0);   // 2026-11-19: 한 개 팔 때마다 시세가 내려감
    const m = sellSel && MATS[sellSel];
    const detail = m ? `<div class="sl-d"><div class="sl-top"><span class="ux-slot" data-g="${GR.indexOf(m.grade)}" style="width:96px;height:96px">${matImg(m)}</span><div><div class="sl-nm">${badge(GR.indexOf(m.grade))}<b>${esc(m.name)}</b></div>${m.line === 'food' ? '<span class="ux-tag sl-food">요리 재료</span>' : ''}<div class="ux-muted sl-ds">${esc(m.desc || '')}</div></div></div>
      <div class="sl-kv"><span>보유</span><b>${mats[m.id]}개</b><span>1개 가격</span><b>${sellPrice(m)} G ${trendTag(m.id)}</b><span>전부 팔면</span><b>${Gm.sellPreview(s, m.id, mats[m.id])} G</b><span>팔면</span><b class="sl-hint">많이 팔수록 마을에 흔해져 값이 내려갑니다</b></div>
      <div class="sl-chart"><div class="sl-ch">시세 기록 <small>최근 ${Gm.mktLogOf(s, m.id).length}주 · 마우스를 올리면 그 주 값</small></div>${priceChart(m.id, 420, 140)}</div>
      <div class="sl-btns"><button class="ux-btn" data-sone="${m.id}">1개 팔기</button><button class="ux-btn primary" data-sall="${m.id}">전부 팔기</button></div></div>` : '<div class="ux-muted">팔 소재가 없습니다.</div>';
    return `<div class="sell"><div class="kpan sl-left"><div class="ux-h">음식이 아닌 소재 <small>${nf.length}종 · ${sum(nf)} G</small></div><div class="kpantry">${nf.map(cell).join('') || '<span class="ux-muted">없음</span>'}</div>
      <div class="ux-h" style="margin-top:16px">음식 소재 <small>팔면 요리를 못 만들 수 있음</small></div><div class="kpantry">${fd.map(cell).join('') || '<span class="ux-muted">없음</span>'}</div></div>
      <div class="kpan sl-right">${detail}</div>
      <div class="sl-bar"><span>이번 달 판매액 <b>${Math.round(s.month.sell || 0)} G</b></span><button class="ux-btn primary" data-snf="1" ${nf.length ? '' : 'disabled'}>음식이 아닌 소재 모두 팔기 (${sum(nf)} G)</button></div></div>`;
  }

  // 도감: 탭만 먼저 만든 빈 틀 (내용은 이후에 채움)
  const CODEX_TABS = ['몬스터', '소재·아이템', '직업', '요리', '장비'];
  let codexTab = 0;
  // 도감 (docs/design/popup_codex.md): 모든 항목을 등급 줄마다 아이콘 칸으로. 모르는 것은 실루엣 + ?, 아는 것은 마우스를 올리면 오버 창
  function codexHtml() {
    const C = GD_.content || {}, top = s.grade, known = s.knownMats || {}, seen = s.seenMons || {}, disc = s.discovered || {};
    const maxGear = Math.max(-1, ...s.advs.map(a => Math.max(...Gm.eqOf(a))));
    const img = src => src ? `<img src="assets/${src}" alt="">` : '';
    let rows = [];   // [등급, [칸 html]]
    const tabs = '<div class="cdx-tabs">' + CODEX_TABS.map((t, i) => `<button data-ctab="${i}"${i === codexTab ? ' class="on"' : ''}>${t}</button>`).join('') + '</div>';
    const cell = (g, on, inner, attr, name) => `<div class="cdx-c ${on ? '' : 'off'}"><span class="ux-slot ${on ? '' : 'unk'}" data-g="${g}" ${on ? attr : ''}>${on || /<img|cdx-mon/.test(inner) ? inner : ''}</span><em>${on ? esc(name) : '???'}</em></div>`;
    let n = 0, got = 0;
    const byGrade = (list, fn) => { for (let g = 0; g < 7; g++) { const xs = list.filter(x => GR.indexOf(x.grade) === g); if (!xs.length) continue; rows.push([g, xs.map(x => { const r = fn(x, g); n++; if (r.on) got++; return cell(g, r.on, r.inner, r.attr, x.name); })]); } };
    if (codexTab === 0) byGrade(C.monsters || [], m => ({ on: !!seen[m.id], inner: `<i class="cdx-mon" style="background-image:url(assets/expedition/${m.img || 'mon/' + m.id + '.png'})"></i>`, attr: `data-nt="${m.id}"` }));
    else if (codexTab === 1) {
      byGrade((C.materials || []).slice().sort((a, b) => (a.line === 'food') - (b.line === 'food')), m => ({ on: !!known[m.id], inner: matImg(m), attr: `data-mt="${m.id}"` }));
      const mats = rows; rows = []; const pots = (C.items || []).filter(i => i.kind === 'potion');
      byGrade(pots, p => ({ on: GR.indexOf(p.grade) <= top, inner: img(p.icon), attr: `data-pt="${p.id}"` }));
      const potRows = rows; rows = mats;
      var extra = potRows.length ? `<div class="cdx-sub">물약</div>` + potRows.map(([g, cs]) => `<div class="cdx-row">${badge(g)}<div class="cdx-grid">${cs.join('')}</div></div>`).join('') : '';
      var subTitle = '<div class="cdx-sub">소재</div>';
    }
    else if (codexTab === 2) {   // 직업: 1차는 처음부터, 2·3차는 길을 찾으면(discovered) 공개
      const C1 = Gm.CLASS1.map((name, i) => ({ name, st: 1, icon: `chr/chr_${['warrior', 'archer', 'mage', 'cleric', 'rogue'][i]}_m_front.png`, line: [i] }));
      const groups = [['1차 직업', C1], ['2차 직업', Gm.CLASS2.map(c => ({ name: c.name, st: 2, line: c.line, req: c.req }))], ['3차 직업', Gm.CLASS3.map(c => ({ name: c.name, st: 3, line: c.line, req: c.req, from: c.from, town: c.town }))]];
      var jobHtml = groups.map(([t, list]) => { const cs = list.map(c => { const on = c.st === 1 || !!disc[c.name] || s.advs.some(a => a.cls === c.name); n++; if (on) got++;
        return `<div class="cdx-c ${on ? '' : 'off'}"><span class="ux-slot ${on ? '' : 'unk'} job" data-g="${c.st - 1}" ${on ? `data-jt="${esc(c.name)}"` : ''}>${c.icon ? `<i class="jface" style="${faceStyle({ core: c.line[0], id: 1 }, 70, 320, 36)}"></i>` : `<b class="jl">${on ? esc(c.name.slice(0, 1)) : ''}</b>`}</span><em>${on ? esc(c.name) : '???'}</em></div>`; }).join('');
        return `<div class="cdx-sub">${t}</div><div class="cdx-grid">${cs}</div>`; }).join('');
    }
    else if (codexTab === 3) byGrade(Gm.DISH.filter(d => !d.dungeon || s.dishes[d.name]).map(d => ({ name: d.name, grade: GR[d.g], icon: d.icon })), d => ({ on: !!s.dishes[d.name], inner: img(d.icon), attr: `data-dt="${esc(d.name)}"` }));
    else byGrade((C.items || []).filter(i => i.kind === 'gear'), it => ({ on: GR.indexOf(it.grade) <= maxGear, inner: img(it.icon), attr: `data-gt="${it.id}"` }));
    const body = codexTab === 2 ? jobHtml : (subTitle || '') + rows.map(([g, cs]) => `<div class="cdx-row">${badge(g)}<div class="cdx-grid">${cs.join('')}</div></div>`).join('') + (extra || '');
    return `<div class="cdx">${tabs}<div class="cdx-head"><b>${CODEX_TABS[codexTab]} 도감</b><span class="ux-muted">${got} / ${n} 발견</span><span class="ux-bar"><i style="width:${n ? got / n * 100 : 0}%"></i></span></div><div class="cdx-list">${body}</div></div>`;
  }

  // ---------- 의뢰 게시판 (docs/design/popup_board.md) ----------
  // 위: 의뢰 배분 버튼(없음·적게·보통·우선) / 아래: 작은 의뢰 카드 격자 + 마우스 오버 창
  const GD_ = root.GAME_DATA || {}, QT = {}, MATS = {}, MONS = {};
  for (const t of ((GD_.content || {}).quests || [])) QT[t.id] = t;
  for (const m of ((GD_.content || {}).materials || [])) MATS[m.id] = m;
  // 아이템 칸 숫자: 개수 = 오른쪽 아래, 강화 = 오른쪽 위 (+n, 단계별 색)
  const cntBadge = n => n > 0 ? `<b class="ux-cnt">${n}</b>` : '';
  const enhBadge = n => n > 0 ? `<b class="ux-enh t${n >= 10 ? 3 : n >= 5 ? 2 : 1}">+${n}</b>` : '';
  const matImg = m => m.icon ? `<img src="assets/${m.icon}" alt="">` : `<b class="noimg">${esc(m.name).slice(0, 2)}</b>`;   // 아이콘이 아직 없는 소재는 이름 앞 두 글자
  for (const m of ((GD_.content || {}).monsters || [])) MONS[m.id] = m;
  const CBq = root.GuildCombat ? root.GuildCombat.make(GD_) : null;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const SKULL = on => `<svg class="sk${on ? '' : ' off'}" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.5c-4.4 0-7.5 3-7.5 7 0 2.3 1 3.9 2.4 4.9v2.4c0 .7.6 1.2 1.2 1.2h1.3v1.5h1.6V17h2v1.5h1.6V17h1.3c.7 0 1.2-.5 1.2-1.2v-2.4c1.4-1 2.4-2.6 2.4-4.9 0-4-3.1-7-7.5-7z"/><circle cx="6.9" cy="9.3" r="2" fill="#fff6e4"/><circle cx="13.1" cy="9.3" r="2" fill="#fff6e4"/><path d="M10 11.6l-1.2 2h2.4z" fill="#fff6e4"/></svg>`;
  // 위험도: 그 등급 표준 모험가(장비 없음) 몇 명이면 예측 승률 70% 이상인가 (1~3, 비전투 0). 의뢰 종류마다 한 번만 계산
  const dangerCache = {};
  function stdUnit(core, g) {
    const lv = [2, 6, 10, 18, 26, 35, 45][g], A = s.cfg.adv;
    const st = [0, 1, 2, 3, 4].map(i => (i === core ? A.startCore + 2 + (lv - 1) * 1.2 : A.startOther + 1.5 + (lv - 1) * 0.5));
    return CBq.unit({ id: 900 + core, core, lv, risk: 1, spend: 1, pots: 1 }, i => st[i], -1, 0);
  }
  function danger(T, g) {
    if (!T || !T.enemies || !T.enemies.length || !CBq || !CBq.ok) return { n: 0 };
    if (dangerCache[T.id]) return dangerCache[T.id];
    const en = []; for (const e of T.enemies) for (let k = 0; k < e.count; k++) en.push({ hp: e.hp, atk: e.atk, def: e.def || 0, name: e.name, boss: !!e.boss });
    let need = 3, rate = 0;
    for (let n = 1; n <= 3; n++) {
      let sum = 0; for (let c = 0; c < 5; c++) { const party = []; for (let k = 0; k < n; k++) party.push(stdUnit((c + k) % 5, g)); sum += CBq.predict(party, en, g, 1); }
      rate = sum / 5; if (rate >= 0.7) { need = n; break; }
    }
    return (dangerCache[T.id] = { n: need, rate, more: rate < 0.7 });
  }
  // 의뢰 레벨 배지 (2026-11-18 결정 35, 시안 quest_level 확인): Lv1 · Lv2(구리) · Lv3(은), 막 오른 의뢰는 보라 '?'(정보 흐림)
  const qlvBadge = (q, big) => q.lv ? `<span class="ql-b l${q.lv}" title="의뢰 레벨">Lv${q.lv}</span>${q.fz ? `<span class="ql-fog" title="레벨이 막 올라 적 정보가 부정확">${big ? '정보 흐림' : '?'}</span>` : ''}` : '';
  const foeBand = q => q.foe == null ? null : q.foe < 0.95 ? 'down' : q.foe > 1.05 ? 'up' : 'mid';
  // 의뢰 기한 막대 (2026-11-12): 남은 비율 = (기한 − 게시 후 지난 주 − 이번 주 진행률) ÷ 기한. 주 게이지와 같은 진행률로 매 프레임 줄어듦
  let wkFrac = 0;
  const gqOf = q => q && q.gq != null ? (s.gq || []).find(o => o.id === q.gq) || null : null;   // 2026-11-20 게시판 카드 → 길드 의뢰
  const qWkLeft = q => { const G = gqOf(q); return G ? G.end - s.week : Gm.expireWeeks(s) - (s.week - q.posted); };   // 길드 의뢰 카드는 길드 의뢰 기한
  const dlLeft = (q, f) => { const G = gqOf(q), W = G ? Math.max(1, G.end - (G.w != null ? G.w : q.posted)) : Gm.expireWeeks(s); return Math.max(0, Math.min(1, (qWkLeft(q) - (f || 0)) / W)); };
  const ageOf = q => { const w = s.week - q.posted; return w >= 4 ? 2 : w >= 2 ? 1 : 0; };
  const cleanName = q => q.name || `${GR[q.g]}급 ${Gm.QTYPE[q.type]} 의뢰`;
  const gradeImg = (g, cls) => `<i class="ux-grade ${cls || ''}" style="background-image:url(assets/ui/hud/badge_${GR[g]}.png)" title="${GR[g]}급"></i>`;
  let qHover = null, qTimer = 0;
  let qSel = null, feeOpen = false;   // feeOpen: 오른쪽 쪽 '이 의뢰 수수료' 칸 펼침 (2026-11-18: 평소 접어 둠 — 전투 의뢰 상세가 쪽을 넘쳐 의뢰 취소 버튼과 겹치던 문제)
  function renderBoard(b) {
    if (document.getElementById('pop').classList.contains('book')) return renderBoardBook(b);
    const cap = Gm.boardCap(s);
    // 의뢰 배분: 제목 + 아랫줄에 등급별 버튼 (한 줄 3등급, 등급이 늘면 아래 게시판이 밀림)
    let top = '<div class="ux-h">의뢰 배분 <small>등급별로 받을 의뢰의 비율을 정합니다</small></div><div class="qb-alloc">';
    for (let g = 0; g <= s.grade; g++) {
      const lv = Gm.filterLevel(s.filter[g]);
      top += `<div class="qb-g">${gradeImg(g, 'sm')}<div class="seg">${Gm.FILTER_NAME.map((n, k) => `<button data-flv="${g}:${k}" class="${lv === k ? 'on' : ''}${k === 0 ? ' none' : ''}">${n}</button>`).join('')}</div></div>`;
    }
    top += '</div>';
    let cards = '';
    for (const q of s.board) {
      const T = QT[q.tid], d = danger(T, q.g), fb = foeBand(q), intel = !!s.built['정보실'];
      const sk = d.n ? `<span class="skulls" title="위험도">${[1, 2, 3].map(k => SKULL(k <= d.n)).join('')}</span>` : '';
      const foe = d.n ? (intel ? (fb === 'up' ? '<i class="foe up" title="강한 무리">▲</i>' : fb === 'down' ? '<i class="foe down" title="약한 무리">▼</i>' : '') : '') : '';   // 2026-11-23 책 정리: 카드의 「?」(정보 없음) 칩은 뺌 — 상세에 설명 있음
      cards += `<div class="qcard age${ageOf(q)}${q.x2 ? ' x2' : ''}" data-q="${q.id}"><div class="r1">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b>${qlvBadge(q)}${q.x2 ? '<em class="qx2" title="골드 보상 2배">×2</em>' : ''}${q.gq != null ? '<span class="gq-tag">길드 의뢰</span>' : ''}</div>
        <div class="r2">${sk}${foe}${q.party ? `<em class="qparty" title="파티 의뢰 — 적이 많아 ${q.party}명 이상이 함께 가야 이길 만해요">파티 ${q.party}+</em>` : ''}<span class="gold"><i></i>${fmt(q.reward * (q.x2 ? 2 : 1))}G</span><button class="ux-btn danger sm" data-wd="${q.id}">${q.gq != null ? '거두기' : '떼기'}</button></div>
        <div class="qdl" title="남은 기한"><i data-dl="${q.id}" style="width:${(dlLeft(q, wkFrac) * 100).toFixed(1)}%"></i></div></div>`;
    }
    if (!s.board.length) cards = '<div class="ux-empty qb-none">게시된 의뢰가 없습니다. 의뢰는 매주 들어옵니다.</div>';
    b.innerHTML = top + `<div class="ux-h qb-h">게시된 의뢰 <small>${s.board.length} / ${cap}칸 · 카드에 마우스를 올리면 자세히 보입니다</small></div><div class="qb-grid">${cards}</div><div class="qtip" id="qTip"></div>`;
    b.onclick = e => {
      const wd = e.target.closest('[data-wd]'); if (wd) { Gm.withdrawQuest(s, +wd.dataset.wd); qHover = null; hooks.changed(); return; }
      const fl = e.target.closest('[data-flv]'); if (fl) {
        const [g, k] = fl.dataset.flv.split(':').map(Number), w = s.filter.slice(); w[g] = Gm.FILTER_W[k];
        if (!Gm.setFilter(s, w)) { toast('적어도 한 등급은 의뢰를 받아야 합니다.', 'warn'); return; }
        hooks.changed();
      }
    };
    b.onmouseover = e => { const c = e.target.closest('.qcard'); if (!c) return; const id = +c.dataset.q; if (id === qHover) return; clearTimeout(qTimer); qTimer = setTimeout(() => { qHover = id; showTip(b); }, 200); };
    b.onmouseout = e => { const c = e.target.closest('.qcard'); if (!c || c.contains(e.relatedTarget)) return; clearTimeout(qTimer); qHover = null; b.querySelector('#qTip').classList.remove('on'); };
    if (qHover != null) showTip(b);   // 다시 그린 뒤에도 보고 있던 카드면 유지
  }
  // 책 펼침 (2026-11-13 단계 ③): 왼쪽 쪽 = 의뢰 배분 + 게시된 의뢰 목록 / 오른쪽 쪽 = 고른 의뢰 상세 (마우스 오버 창 대신)
  const apW = (uid, dp = 1) => { const v = root.Expedition && root.Expedition.prog ? root.Expedition.prog(uid) : null; return v == null ? 0 : (v * 100).toFixed(dp); };   // 2026-11-24 개선 2: 원정 진행 % (미니 뷰 값)
  // ---------- 2026-11-27 바닥 공사 6 (④-D · 15-1 시안 확정): 새 의뢰서 — 목록 한 줄 = 이어진 점 + 인원 + 꼬리표 + 금액 · 상세 = 차례 · 함정 줄 · 레벨 세 조각 · 알맞은 인원 · 보상 ----------
  //   화면에는 「칸 · 틀 · 종이 · 박자 · 묶음」을 쓰지 않음(15-1). 글은 게임_글_규칙 6절의 것 · 없는 자리는 시안의 글을 임시로 [임시 글]
  const NQ_ST = ['힘', '민첩', '지력', '정신', '기교'];
  const FRM = () => (GD_.frames || {});
  const frOf = q => (FRM().frames || []).find(f => f.id === q.tid) || {};
  const seenMon = k => !!((s.seen || {}).mon || {})[k], seenTrap = q => !!((s.seen || {}).trap || {})[q.tid];
  const nqPend = () => (s.pend || []).filter(p => p.q && p.q.nw && p.boss == null);   // 보스의 준비는 리퀘스트 장에서 (2026-11-30)
  function nqTagOf(q) {
    if (nqPend().some(p => p.q === q)) return ['준비 중', 'prep'];
    if ((s.warn || []).some(w => w.qid === q.id)) return ['아무도 못 감', 'no'];
    const real = q.nodes.filter(c => c.k !== 'T'), left = real.filter(c => !c.done).length;
    if (left === 1 && real.length > 1) return ['마무리만 남음', 'fin'];
    return null;
  }
  function nqDots(q) {
    return `<span class="nq-dots">${q.nodes.map(c => c.k === 'T' ? (seenTrap(q) ? `<i class="t${c.done ? ' ok' : ''}"></i>` : '') : `<i class="${c.done ? 'ok' : ''}"></i>`).join('')}</span>`;
  }
  function nqCard(q, sel) {
    const t = nqTagOf(q), G = gqOf(q), gold = q.reward * (q.x2 ? 2 : 1);
    return `<div class="qcard bk nq${sel ? ' sel' : ''}${q.x2 ? ' x2' : ''}${G ? ' gqb' : ''}" data-q="${q.id}"><div class="r1">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b>${qlvBadge(q)}${q.x2 ? '<em class="qx2" title="골드 보상 2배">×2</em>' : ''}</div>
      <div class="r2">${nqDots(q)}<span class="nq-n">${q.lv}명</span>${t ? `<span class="nq-tag ${t[1]}">${t[0]}</span>` : '<span class="nq-fill"></span>'}<span class="gold"><i></i>${fmt(gold)}G</span></div></div>`;
  }
  function nqCellHtml(q, c, i) {
    const F = frOf(q), M = FRM().monsters || {}, n = ['①', '②', '③', '④', '⑤'][i] || (i + 1);
    if (c.k === 'W') return `<div class="nq-cell${c.done ? ' done' : ''}"><img src="assets/expedition/${F.workImg || 'o_barrels'}.png" alt=""><div><b>${n} ${esc(F.workName || '일')}</b><small>${NQ_ST[c.stat]} · 소재 1개</small></div></div>`;   // [임시 글] 「힘 · 소재 1개」
    const unknown = !seenMon(c.mon) || (c.boss && !seenMon(c.boss));
    if (unknown && !c.done) return `<div class="nq-cell unk"><img src="assets/expedition/mon/mon_unknown.png" alt=""><div><b>${n} ?</b><small>가 봐야 알아요</small></div></div>`;
    const m = M[c.mon] || {}, per = c.n != null ? c.n : (m.pack || 1), cnt = c.waves * per - (c.boss ? per : 0), B = c.boss ? M[c.boss] || {} : null;   // 2026-12-03 화-37: 한 무리의 마릿수는 칸의 n (없으면 몬스터의 pack — CB.wavesOf와 같은 법)
    const nm = B ? `${esc(m.name)}${cnt > 1 ? ' ×' + cnt : ''} · ${esc(B.name)}` : `${esc(m.name)}${cnt > 1 ? ' ×' + cnt : ''}`;
    return `<div class="nq-cell${c.done ? ' done' : ''}"><img src="assets/expedition/mon/${(B || m).img || 'mon_unknown'}.png" alt=""><div><b>${n} ${nm}</b><small>싸움 · 소재 1개</small></div></div>`;   // [임시 글] 「싸움 · 소재 1개」 (시안)
  }
  /* 145절 라 (42-449 · 144절 사): 리퀘스트 상세의 기한 — 기한이 있는 것은 길드 의뢰 카드뿐(gqWeekly: 주가 바뀔 때 s.week ≥ end면 내림 → 남은 주 end − week가 1이면 이번 주가 마지막) · 새 종이 · 보스는 기한이 없어 적지 않음 · 꼴은 141절 바 ⑤ */
  /* 145절 마 (42-455): 선물이 없을 때의 글 — V7 판(plan,on 1 · ?v7=1의 새 게임만 켬)은 상단을 끄므로 리퀘스트만 말함 · 그 밖의 판은 지금 글 그대로 */
  const gfNoneTxt = () => s.cfg.plan && s.cfg.plan.on ? '건넬 선물이 없습니다. 선물은 리퀘스트의 보상으로 받습니다.' : '건넬 선물이 없습니다. 선물은 떠돌이 상단에서 사거나 리퀘스트의 보상으로 받습니다.';
  const nqDlTxt = (q, opt) => { const G = (opt || {}).boss ? null : gqOf(q); if (!G) return ''; const k = G.end - s.week - 1; return `<span>기한: ${k <= 0 ? '이번 주' : k === 1 ? '다음 주' : k + '주 뒤'}</span>`; };
  function nqDetailHtml(q, opt) {
    const T = QT[q.tid] || {}, F = frOf(q), V = Gm.qlvOf(s, q.tid), open = V.lv || 1, BO = opt && opt.boss;   // BO: 보스 의뢰 — 틀의 사연 · 레벨 줄을 뺌 (2026-11-30)
    let h = `<div class="nq-det"><div class="nq-title">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b><span class="nq-meta">${qlvBadge(q)}${nqDlTxt(q, opt)}</span></div>`;   // 145절 라 (42-449): 「기한 이레」(모든 리퀘스트가 같은 글) → 그 리퀘스트의 실제 기한
    if (BO) h += `<div class="nq-tip">이번 일은 한 번뿐이에요. 해내면 다시는 오지 않아요.</div>`;   // [임시 글]
    else if (T.tip) h += `<div class="nq-tip">${esc(T.tip)}</div>`;
    if (!BO) h += `<div class="nq-lvs">${[1, 2, 3].map(l => l <= open ? `<span class="l${l}${l === q.lv ? ' on' : ''}">Lv${l}${l < open ? ' ✓' : ''}</span>` : `<span class="lk">Lv${l} 🔒</span>`).join('')}${q.lv === open && open < 3 ? '<small>해내면 더 큰 일도 맡겨 주실 거예요.</small>' : ''}</div>`;
    const cells = q.nodes.filter(c => c.k !== 'T');
    h += `<div class="ux-h nq-h">차례</div><div class="nq-cells">${cells.map((c, i) => nqCellHtml(q, c, i)).join('')}</div>`;
    if (seenTrap(q)) { const tr = q.nodes.find(c => c.k === 'T'); h += `<div class="nq-trap${tr && tr.done ? ' done' : ''}"><i></i><b>함정</b><span>어디 있는지 모름 · 못 풀면 체력 −30%</span></div>`; }   // [임시 글] 시안의 글
    const st = NQ_ST[F.work != null ? F.work : q.req[0]];
    h += `<div class="nq-row"><b>알맞은 인원</b><span>Lv 1쯤의 모험가 ${q.lv}명 · ${st}${['힘', '민첩', '정신'].includes(st) ? '이' : '가'} 높으면 수월합니다</span></div>`;   // [임시 글] 시안의 글
    const mat = (T.rewards || []).reduce((b, r) => (!b || r.p > b.p ? r : b), null), mi = mat && MATS[mat.m];
    h += `<div class="ux-h nq-h">보상</div><div class="nq-rw"><span class="gold"><i></i>${fmt(q.reward * (q.x2 ? 2 : 1))}G</span>${cells.map((c, i) => `<span class="nq-mat${c.done ? ' done' : ''}">${mi ? matImg(mi) : ''}<small>${i + 1}번</small></span>`).join('')}</div>`;   // [임시 글] 「1번 · 2번」 (시안)
    h += `<div class="nq-note">도중에 돌아와도 모은 건 챙겨 와요.</div></div>`;
    return h;
  }
  function renderBoardBook(b) {
    const cap = Gm.boardCap(s);
    const ACT = s.active.filter(x => x.q && x.q.tid != null && !x.q.dg);   // 2026-11-24 개선 2 (사용자 18:10 「진행 중인 퀘스트가 여기에서 사라져서 모험가가 어떤 퀘스트를 하는지 이해가 안 돼」 · 안 A): 게시판 의뢰로 떠난 원정
    const PV = Gm.planView ? Gm.planView(s) : null;   /* 106절 4 (plan,on 1): 의뢰 편성 — 숫자는 모두 규칙(planView)이 셈함 */
    if (!s.board.some(x => x.id === qSel) && !(s.pend || []).some(p => p.q.id === qSel) && !ACT.some(x => 'a' + x.uid === qSel)) qSel = PV ? null : s.board.length ? s.board[0].id : ACT.length ? 'a' + ACT[0].uid : null;   /* 106절 4: 편성 판은 저절로 고르지 않음 — 비어 있을 때의 오른쪽 자리에 편성의 어림 */
    // 의뢰 배분 = 등급마다 막대 3개 (없음 0 · 적게 1 · 보통 2 · 우선 3), 7등급 한 줄. 아직 안 열린 등급은 자물쇠 (2026-11-13 결정)
    const NWB = !!GD_.frames;   // 2026-11-27 바닥 6 (8-1): 의뢰 배분 막대를 없앰 — 주문이 그 자리를 맡음
    let L = NWB ? '' : '<div class="ux-h">의뢰 배분 <small>막대가 많을수록 그 등급 의뢰를 많이 받습니다</small></div><div class="qb-bars">';
    for (let g = 0; g < GR.length && !NWB; g++) {
      if (g > s.grade) { L += `<div class="qbb lock" title="${GR[g]}급 · 아직 열리지 않음">${gradeImg(g, 'sm')}<span class="bars"><i></i><i></i><i></i></span></div>`; continue; }
      const lv = Gm.filterLevel(s.filter[g]);
      L += `<div class="qbb${lv ? '' : ' off'}" title="${GR[g]}급 · ${Gm.FILTER_NAME[lv]}">${gradeImg(g, 'sm')}<span class="bars">${[1, 2, 3].map(k => `<button data-fb="${g}:${k}" class="${k <= lv ? 'on' : ''}" title="${GR[g]}급 · ${Gm.FILTER_NAME[k]}"></button>`).join('')}</span></div>`;
    }
    if (!NWB) L += '</div>';
    { // 2026-11-17 V2 E5-4 (결정 11 · 22, 시안 사용자 확인): 등급 기본 수수료 — 따로 정하지 않은 그 등급 의뢰에 붙음, 출발한 의뢰는 출발 때 수수료 그대로
      const O = s.cfg.econ.feeOpt || [0.1, 0.15, 0.2], open = Gm.feeOptions(s), fb0 = s.cfg.econ.feeBase != null ? s.cfg.econ.feeBase : 0.1, FEE1 = Gm.feeOn(s) ? '' : `${Math.round(Gm.questFee(s, { g: 0 }) * 100)}%`;   // 2026-11-19 결정 42: 5% 추가 (잠금 사유는 Gm.feeLock)
      if (PV) {   /* 106절 4 · 시안 01-1: 「F급 기본 수수료」 줄의 자리에 유형마다 한 줄 — 칸 수(− 숫자 +) · 한도 · 수수료 단추 넷 [임시 글] */
        L += `<div class="ux-h" data-plhome style="cursor:pointer">게시판 편성 <small>${PV.sum} / ${PV.slots}칸 · 다음 주부터 붙습니다</small></div><div class="bx-box pl-box${FEE1 ? ' one' : ''}"><div class="pl-hd"><small>유형</small><small>성장하는 능력</small><small>칸 수</small>${FEE1 ? '' : '<small>수수료 (길드의 몫)</small>'}</div>${FEE1 ? `<div class="pl-one"><small>길드 수수료</small><b>${FEE1}</b></div>` : ''}`;   /* 219절 다 (42-686): 수수료 고르기를 끈 판은 요율 단추 · 머리글의 자리에 지금의 요율만 [임시 글] */   /* 206절 다 (VN-55 · 42-648): 표의 머리글 넷 [임시 글] */   /* 134절 다-1: 칸 = bx-box · 단추 = bx-b(보통) · 고른 수수료 = pick(고른 값) · 잠김 = 못 누름(흐림 + 까닭) */
        for (const r of PV.rows) L += `<div class="pl-row"><b>${r.name}</b><small>${r.stat}</small><span class="pl-n"><button class="bx-b${r.dnWhy ? ' is-no' : ''}" data-pln="${r.t}:-1" title="${r.dnWhy || '한 칸 줄이기'}">−</button><b>${r.n}</b><button class="bx-b${r.upWhy ? ' is-no' : ''}" data-pln="${r.t}:1" title="${r.upWhy || '한 칸 늘리기'}">+</button></span><small class="pl-cap">${r.cap}칸까지</small>${FEE1 ? '' : `<span class="pl-fee">${O.map(x => { const ok = open.some(y => Math.abs(y - x) < 1e-9); return `<button data-plf="${r.t}:${x}" class="bx-b${Math.abs(r.fee - x) < 1e-9 ? ' pick' : ''}" ${ok ? '' : `disabled title="${Gm.feeLock(s, x)}"`}>${Math.round(x * 100)}%</button>`; }).join('')}</span>`}</div>`;
        L += '</div>';
      } else if (FEE1) L += `<div class="mk5-fee"><b>길드 수수료 ${FEE1}</b></div>`;   /* 219절 다 */
      else
      for (let g = 0; g <= s.grade && g < GR.length; g++) { const cur = Gm.questFee(s, { g });
        L += `<div class="mk5-fee"><b title="따로 정한 의뢰는 빼고 그 등급 의뢰에 붙습니다">${GR[g]}급 기본 수수료</b><span class="ct-seg">${O.map((r, i) => { const ok = open.some(x => Math.abs(x - r) < 1e-9); return `<button data-gfee="${g}:${r}" class="${Math.abs(cur - r) < 1e-9 ? 'on' : ''} ${Math.abs(r - fb0) < 1e-9 ? 'df' : ''} ${r < fb0 - 1e-9 ? 'fast' : ''} ${ok ? '' : 'lk'}" ${ok ? '' : `disabled title="${Gm.feeLock(s, r)}"`} title="${r < fb0 - 1e-9 ? '모험가가 먼저 맡아 빨리 처리됩니다 · 길드 몫이 줄어듭니다' : ''}">${ok ? '' : '🔒'}${Math.round(r * 100)}%</button>`; }).join('')}</span></div>`; } }
    const PND = nqPend().map(p => p.q), NB = s.board.length + PND.length, EMPTY = PV ? Math.max(0, PV.sum - s.board.filter(q => q.nw && q.gq == null && q.rq == null && q.boss == null).length - PND.filter(q => q.gq == null && q.boss == null).length - s.active.filter(x => x.nw && x.q.gq == null && x.q.rq == null && x.q.boss == null).length) : NWB ? Math.max(0, (FRM().frames || []).length - s.board.filter(q => q.nw).length - PND.length - s.active.filter(x => x.nw && x.q.boss == null).length) : 0;   /* 106절 4: 편성 판의 빈 자리 = 칸의 합 − 편성 종이 */
    L += NWB ? `<div class="ux-h qb-h">게시된 의뢰 ${NB}건 <small>${EMPTY ? `빈 자리 ${EMPTY} · ` : ''}다음 주에 의뢰인들이 채워 주실 거예요.</small></div>` : `<div class="ux-h qb-h">게시된 의뢰 <small>${s.board.length} / ${cap}칸</small></div>`;
    if (false && (s.gq || []).length) L += `<div class="od-strip gq-strip"><b>길드 의뢰</b>${s.gq.map(o => `<span>${o.kind === 'mat' ? `${esc((MATS[o.m] || { name: o.m }).name)} ${o.got}/${o.n}` : `${GQ_NUM[o.kind] || ''} ${esc(((Gm.GQ_KIND || {})[o.kind] || { name: '' }).name)}`}</span>`).join('')}<small>리퀘스트 장에서 관리</small></div>`;   // 2026-11-20 길드 의뢰: 모은 수 / 약속한 수
    if ((s.orders || []).length) L += `<div class="od-strip"><b>길드 의뢰 소재</b>${s.orders.map(o => `<span class="${Gm.orderLive(s, o) ? '' : 'off'}">${esc((MATS[o.m] || { name: o.m }).name)} ${(s.mats || {})[o.m] || 0}/${o.target}</span>`).join('')}<small>리퀘스트 장에서 관리</small></div>`;   // 2026-11-19 결정 41: 창고 / 목표 (흐린 것 = 멈춤)
    L += `<div class="bd-scr pk-scroll"><div class="bkq-list ${root.BOOK_CARD_STYLE || 'st-d'}">`;   /* 144절 나 (42-438): 「게시된 의뢰」의 목록과 「진행 중인 의뢰」만 굴러감(부품 12) — 편성 칸과 「게시된 의뢰 n건」 제목은 서 있음 */
    for (const q of PND) L += nqCard(q, q.id === qSel);   // 준비 중인 의뢰서도 목록에
    for (const q of s.board) {
      if (q.nw) { L += nqCard(q, q.id === qSel); continue; }
      const T = QT[q.tid], d = danger(T, q.g), fb = foeBand(q), intel = !!s.built['정보실'];
      const sk = d.n ? `<span class="skulls" title="위험도">${[1, 2, 3].map(k => SKULL(k <= d.n)).join('')}</span>` : '<span class="bkq-nc">비전투</span>';
      const foe = d.n ? (intel ? (fb === 'up' ? '<i class="foe up" title="강한 무리">▲</i>' : fb === 'down' ? '<i class="foe down" title="약한 무리">▼</i>' : '') : '') : '';   // 2026-11-23 책 정리: 카드의 「?」(정보 없음) 칩은 뺌 — 상세에 설명 있음
      const om = T && (s.orders || []).length ? (T.rewards || []).find(r => r.p >= 30 && s.orders.some(o => o.m === r.m && Gm.orderLive(s, o))) : null;   // 2026-11-18 V2 6단계: 발주 소재가 나오는 의뢰 (2026-11-19: 켜진 상시 발주만)
      const G = gqOf(q);   // 2026-11-20 길드 의뢰 카드: 수수료 대신 '길드 의뢰' 띠, 기한 = 길드 의뢰 기한
      L += `<div class="qcard bk age${ageOf(q)}${q.x2 ? ' x2' : ''}${q.id === qSel ? ' sel' : ''}${om ? ' od-hit' : ''}${G ? ' gqb' : ''}" data-q="${q.id}"><div class="r1">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b>${qlvBadge(q)}${q.x2 ? '<em class="qx2" title="골드 보상 2배">×2</em>' : ''}${q.esc ? '<span class="gq-tag es" title="떠돌이 상단이 낸 호위 의뢰 · 보상은 상단이 냄">상단 호위</span>' : ''}${G ? `<span class="gq-tag" title="길드가 낸 의뢰 · ${esc(Gm.gqLabel(G))}${G.kind === 'mat' ? ` ${G.got}/${G.n}개` : ''}${G.hot ? ' · 바로 맡겨짐' : ''}">길드 의뢰</span>` : (() => { const f = Math.round(Gm.questFee(s, q) * 100); return `<span class="mk5-chip ${f >= 20 ? 'hi' : f >= 15 ? 'mid' : f < 10 ? 'lo' : ''}" title="길드가 떼는 수수료${q.fee != null ? ' (이 의뢰만 따로 정함)' : ''}">수수료 ${f}%</span>`; })()}${om ? `<span class="od-chip" title="길드 의뢰 소재 · ${esc((MATS[om.m] || { name: '' }).name)}">소재 구함</span>` : ''}</div>
        <div class="r2">${sk}${foe}${q.party ? `<em class="qparty" title="파티 의뢰 — 적이 많아 ${q.party}명 이상이 함께 가야 이길 만해요">파티 ${q.party}+</em>` : ''}<span class="gold"><i></i>${fmt(q.reward * (q.x2 ? 2 : 1))}G</span>${(() => { const n = Gm.questEta(s, q); return `<span class="mk5-eta" title="지금 게시판 · 마을 모험가 수로 본 예상 처리 (어림)">예상 ${n >= 4 ? '4주+' : n + '주'}</span>`; })()}<span class="dlw${qWkLeft(q) <= 1 ? ' low' : ''}">${qWkLeft(q) > 0 ? '기한 ' + qWkLeft(q) + '주' : '이번 주까지'}</span></div>
        <div class="qdl" title="남은 기한"><i data-dl="${q.id}" style="width:${(dlLeft(q, wkFrac) * 100).toFixed(1)}%"></i></div></div>`;
    }
    if (!ACT.length && !NWB) for (let k = s.board.length; k < Math.min(cap, 14); k++) L += '<div class="bkq-slot"></div>';   // 빈 칸 = 점선 자리 (한 쪽에 보이는 14칸까지) · 진행 중인 의뢰가 있으면 그 칸을 보여 줌
    L += '</div>';
    if (ACT.length) {   // 2026-11-24 개선 2: 진행 중인 의뢰 — 파티 얼굴 · 돌아오는 주 · 승산
      L += `<div class="ux-h qb-h">진행 중인 의뢰 <small>${ACT.length}건 · 모험가가 맡아 떠난 의뢰</small></div><div class="bkq-list ${root.BOOK_CARD_STYLE || 'st-d'}">`;
      for (const x of ACT) { const q = x.q, left = Math.max(0, x.back - s.week), P = s.advs.filter(a => x.party.includes(a.id));
        L += `<div class="qcard bk act${'a' + x.uid === qSel ? ' sel' : ''}" data-q="a${x.uid}"><div class="r1">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b><span class="act-tag">진행 중</span></div>
        <div class="r2"><span class="act-p">${P.map(a => `<span class="ux-face" style="${faceStyle(a, 26, 178, 13)}" title="${esc(a.name)}"></span>`).join('')}</span><span class="act-w">${left ? left + '주 뒤 귀환' : '이번 주 귀환'}</span></div><div class="qdl ap"><i data-ap="${x.uid}" style="width:${apW(x.uid)}%"></i></div><span class="ap-tip">원정 진행 <b data-apt="${x.uid}">${apW(x.uid, 0)}%</b></span></div>`; }
      L += '</div>';
    }
    L += '</div>';   /* 144절 나: .bd-scr 끝 */
    let R;
    const q = s.board.find(x => x.id === qSel) || PND.find(x => x.id === qSel), xa = ACT.find(x => 'a' + x.uid === qSel);
    let A = '';   // 의뢰 취소 버튼: 오른쪽 쪽 안이 아니라 책 그림 좌표에 고정 (--bkc-x, --bkc-y)
    if (q) { const G = gqOf(q); R = `<div class="bkq-det">${q.nw ? nqDetailHtml(q) : qDetailHtml(q, !G)}</div>`; A = G ? `<div class="bkq-act"><button class="ux-btn danger" data-wd="${q.id}">길드 의뢰 거두기</button><small>위약금 없음 · 남은 ${fmt(G.hold)}G는 금고로</small></div>` : `${feeOpen && Gm.feeOn(s) ? qFeeHtml(q) : ''}<div class="bkq-act"><button class="ux-btn danger" data-wd="${q.id}">의뢰서 떼기</button><small>의뢰인께는 제가 잘 말씀드릴게요.</small></div>`; }   // 2026-11-27 V6 6-4 · 7-4: 「의뢰 취소」 → 「의뢰서 떼기」, 옆 글 두 줄(기한 · 위약금) → 사용자가 정한 한 줄   // 2026-11-23 4차 2 B안: 기한도 단추 옆으로 (상세 맨 아래 줄 없앰)   // 2026-11-20 길드 의뢰 카드: 수수료 칸 없음 · 거두면 남은 돈을 돌려받음
    else if (xa) { const P = s.advs.filter(a => xa.party.includes(a.id)), left = Math.max(0, xa.back - s.week);   // 2026-11-24 개선 2: 진행 중인 의뢰 상세 — 누가 언제 떠나 언제 돌아오나 (결과는 돌아와야 보임)
      R = `<div class="bkq-det"><div class="act-box"><div class="ah"><b>원정 중</b><span>${xa.start}주에 떠남 · ${left ? `<b>${left}주 뒤</b> 귀환 (${xa.back}주)` : '<b>이번 주</b> 귀환'}</span><span class="apct" data-apt="${xa.uid}">${apW(xa.uid, 0)}%</span></div><div class="apbar"><i data-ap="${xa.uid}" style="width:${apW(xa.uid)}%"></i></div>${P.map(a => `<div class="am"><span class="ux-face" style="${faceStyle(a, 34, 178, 17)}"></span><b>${esc(a.name)}</b><em>${esc(a.cls)} Lv ${a.lv}</em></div>`).join('')}<div class="an">결과는 돌아오면 귀환 보고로 알려 드려요.</div></div>${xa.q.nw ? nqDetailHtml(xa.q) : qDetailHtml(xa.q, false)}</div>`; }
    else if (PV) { const mx = Math.max(...PV.grow, 0.01);   /* 106절 4 · 시안 01-1 오른쪽: 예상 수수료 · 자라는 쪽(칸 수의 비율) — 규칙이 준 숫자 [임시 글] */
      R = `<div class="bkq-none" style="justify-content:flex-start;padding-top:40px"><b>이대로 한 주</b><span class="gold" style="font-size:26px"><i></i>${fmt(PV.est)}G</span><small style="font-size:14px">이 편성대로 한 주에 다 해냈을 때 길드의 몫 (어림)</small><b style="margin-top:18px">자라는 쪽</b><div style="width:78%">${PV.rows.map((r, i) => `<div style="display:flex;align-items:center;gap:8px;margin:5px 0;font-size:15px"><span style="min-width:40px">${r.stat}</span><span style="flex:1;height:10px;background:#e8dcc4;border-radius:5px;overflow:hidden"><i style="display:block;height:100%;width:${(PV.grow[i] / mx * 100).toFixed(0)}%;background:#7aa35a"></i></span><span style="min-width:44px;text-align:right">${Math.round(PV.grow[i] * 100)}%</span></div>`).join('')}</div><small style="font-size:14px">같은 유형을 3번 해낼 때마다 그 능력 +1</small></div>`; }
    else R = '<div class="bkq-none"><b>게시된 의뢰가 없습니다</b>의뢰는 매주 게시판에 들어옵니다.</div>';
    const y0 = (b.querySelector('.bd-scr') || {}).scrollTop || 0;   /* 144절 나: 다시 그려도 목록의 굴린 자리를 지킴 */
    b.innerHTML = `<div class="bk2 bk-bd"><section class="bk-l">${L}</section><section class="bk-r">${R}</section>${A}</div>`;   /* 144절 가: .bk-bd = 의뢰 게시판의 쪽(글자 단계의 범위) */
    { const sc = b.querySelector('.bd-scr'); if (sc && y0) sc.scrollTop = y0; } pkMore();
    b.onclick = e => {
      const wd = e.target.closest('[data-wd]'); if (wd) { const G = gqOf(s.board.find(x => x.id === +wd.dataset.wd)), back = G ? G.hold : 0; if (Gm.withdrawQuest(s, +wd.dataset.wd) && G) toast(`길드 의뢰를 거뒀습니다. ${fmt(back)}G를 돌려받았습니다.`, 'grow'); hooks.changed(); return; }
      const pn = e.target.closest('[data-pln]'); if (pn) { const [t, d] = pn.dataset.pln.split(':').map(Number), v = Gm.planView(s), r = Gm.planSet(s, t, v.rows[t].n + d); if (r.ok) hooks.changed(); else toast(r.why, 'warn'); return; }   /* 106절 4: 막힌 − + 는 규칙이 준 까닭 */
      const pf = e.target.closest('[data-plf]'); if (pf) { if (pf.disabled) return; const [t, r] = pf.dataset.plf.split(':').map(Number), o = Gm.planFee(s, t, r); if (o.ok) hooks.changed(); else toast(o.why, 'warn'); return; }
      if (e.target.closest('[data-plhome]')) { qSel = null; renderBoardBook(b); return; }
      const gf = e.target.closest('[data-gfee]'); if (gf) { if (gf.disabled) return; const [g, r] = gf.dataset.gfee.split(':').map(Number); if (Gm.setGradeFee(s, g, r)) hooks.changed(); return; }   // E5-4 등급 기본 수수료
      const fo = e.target.closest('[data-qfeeopen]'); if (fo && !e.target.closest('[data-qfee]')) { feeOpen = !feeOpen; renderBoardBook(b); return; }
      const qf = e.target.closest('[data-qfee]'); if (qf) { if (qf.disabled) return; const [id, r] = qf.dataset.qfee.split(':'), q = s.board.find(x => x.id === +id); if (q) { if (r === 'base') { delete q.fee; hooks.changed(); } else if (Gm.setQuestFee(s, +id, +r)) hooks.changed(); } return; }   // E5-4 이 의뢰 수수료
      const fb = e.target.closest('[data-fb]'); if (fb) {   // 이미 칠해진 맨 위 막대를 다시 누르면 없음
        const [g, k] = fb.dataset.fb.split(':').map(Number), lv = Gm.filterLevel(s.filter[g]), w = s.filter.slice(); w[g] = Gm.FILTER_W[lv === k ? 0 : k];
        if (!Gm.setFilter(s, w)) { toast('적어도 한 등급은 의뢰를 받아야 합니다.', 'warn'); return; }
        hooks.changed(); return;
      }
      const c = e.target.closest('.qcard'); if (c) { const v = c.dataset.q[0] === 'a' ? c.dataset.q : +c.dataset.q; if (v !== qSel) feeOpen = false; qSel = v; renderBoardBook(b); }
    };
    b.onmouseover = b.onmouseout = null;
  }
  // 길드 발주 (2026-11-19 결정 41 · V4 1단계): 상시 발주 — 왼쪽 = 걸어 둔 발주 · 들어온 소재 / 오른쪽 = 새 상시 발주 (목표 재고 · 1개 값 배수)
  let odSel = null, odN = 6, odM = null, odAsk = null;
  function orderHtml() {
    const E = s.cfg.econ, O = s.orders || [], max = E.orderMax != null ? E.orderMax : 3, MO = Gm.orderMultOpts(s);
    if (odM == null || !MO.some(x => Math.abs(x - odM) < 1e-9)) odM = E.orderMult != null ? E.orderMult : MO[1];
    const who = ids => ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean);
    let L = `<div class="od-h">상시 발주 <small>${O.length} / ${max}건</small></div>`;
    for (const o of O) { const m = MATS[o.m] || { name: o.m }, have = (s.mats || {})[o.m] || 0, live = Gm.orderLive(s, o), p = Gm.orderPriceOf(s, o);
      const st = live ? '<em class="od-on">켜짐 · 모으는 중</em>' : have >= o.target ? '<em class="od-off">쉬는 중 · 창고 가득</em>' : '<em class="od-off">멈춤 · 금고 부족</em>';
      L += `<div class="od-card"><span class="ic">${matImg(m)}</span><div class="n"><b>${esc(m.name)} <em>창고 ${have} / ${o.target}</em></b><div class="od-bar"><i style="width:${Math.min(100, have / o.target * 100).toFixed(1)}%"></i></div><div class="sub">1개 ${fmt(p)}G (×${o.mult}) · 게시판 쏠림 ${Math.round(Gm.orderBiasOf(s, o) * 100)}% · 지금까지 ${o.got || 0}개 · ${st}</div>`
        + `<div class="od-ed"><span class="od-step"><button data-oet="${o.id}:-1" ${o.target <= 1 ? 'disabled' : ''}>−</button><b>${o.target}</b><button data-oet="${o.id}:1" ${o.target >= 30 ? 'disabled' : ''}>+</button></span>${MO.map(x => `<button class="od-mx${Math.abs(x - o.mult) < 1e-9 ? ' on' : ''}" data-oem="${o.id}:${x}">×${x}</button>`).join('')}</div></div>`
        + (odAsk === o.id ? `<div class="od-ask"><small>이 상시 발주를 내릴까요?</small><span><button class="ux-btn sm danger" data-oyes="${o.id}">내리기</button><button class="ux-btn sm" data-ono="1">아니요</button></span></div>` : `<button class="od-btn" data-ocancel="${o.id}">내리기</button>`) + '</div>'; }
    for (let k = O.length; k < max; k++) L += '<div class="od-empty">빈 자리 · 오른쪽에서 소재를 골라 상시 발주를 거세요</div>';
    L += '<div class="od-note">창고가 목표 아래로 떨어지면 저절로 켜져, 그 소재가 나오는 의뢰가 게시판에 자주 올라옵니다. 소재가 들어올 때마다 금고에서 1개 값을 가져온 모험가에게 줍니다(미리 내는 돈 없음). 창고가 목표만큼 차거나 금고가 1개 값보다 적으면 쉽니다.</div>';
    const logs = (s.buyLog || []).filter(x => x.ord).slice(0, 6);
    L += '<div class="od-h od-h2">들어온 소재 <small>최근 순</small></div>';
    L += logs.length ? logs.map(x => { const m = MATS[x.m] || { name: x.m }, ps = who(x.ids), ago = s.week - x.w; return `<div class="od-log">${ago ? ago + '주 전' : '이번 주'} · <b>${ps.map(a => esc(a.name)).join(' · ') || '떠난 모험가'}</b> ${esc(m.name)} ${x.n}개 <em>(${fmt(x.g)}G 지급)</em></div>`; }).join('') : '<div class="od-log none">아직 발주로 들어온 소재가 없습니다.</div>';
    const ing = new Set(O.map(o => o.m)), known = Object.keys(s.knownMats || {}).filter(id => MATS[id] && GR.indexOf(MATS[id].grade) <= s.grade);
    const can = id => !ing.has(id) && Gm.orderSources(s, id).length > 0;
    if (!odSel || !known.includes(odSel) || !can(odSel)) odSel = known.find(can) || null;
    let R = '<div class="od-h">새 상시 발주 <small>아는 소재 중 길드 등급까지</small></div>';
    if (!known.length) R += '<div class="od-empty">아직 아는 소재가 없습니다. 의뢰에서 소재를 주워 오면 발주할 수 있습니다.</div>';
    else R += `<div class="od-pick">${known.map(id => { const m = MATS[id], ok = can(id); return `<button class="od-m${id === odSel ? ' on' : ''}${ing.has(id) ? ' ing' : ''}" data-om="${id}" ${ok ? '' : 'disabled'} title="${ing.has(id) ? '발주 중' : ok ? esc(m.name) : '지금 길드 등급 의뢰에서는 나오지 않습니다'}">${matImg(m)}<span>${esc(m.name)}</span></button>`; }).join('')}</div>`;
    if (odSel) {
      const m = MATS[odSel], p = Gm.orderPrice(s, odSel, odM), why = Gm.orderWhy(s, odSel, odN, odM), src = Gm.orderSources(s, odSel), bi = MO.findIndex(x => Math.abs(x - odM) < 1e-9);
      R += `<div class="od-row"><b>소재</b><span class="ic sm">${matImg(m)}</span>${esc(m.name)} <small>· 지금 창고 ${(s.mats || {})[odSel] || 0}개</small></div>`;
      R += `<div class="od-row"><b>목표 재고</b><span class="od-step"><button data-on="-1" ${odN <= 1 ? 'disabled' : ''}>−</button><b>${odN}</b><button data-on="1" ${odN >= 30 ? 'disabled' : ''}>+</button></span><small>창고에 이만큼 유지 · 1~30개</small></div>`;
      R += `<div class="od-row"><b>1개 값</b><span>${MO.map(x => `<button class="od-mx${Math.abs(x - odM) < 1e-9 ? ' on' : ''}" data-omx="${x}">×${x}</button>`).join('')}</span><small>비쌀수록 게시판 쏠림이 셉니다</small></div>`;
      R += `<div class="od-row"><b>나오는 의뢰</b><span class="od-q">${src.slice(0, 6).map(t => `<span>${t.grade} · ${esc(t.name)}</span>`).join('')}${src.length > 6 ? `<span>외 ${src.length - 6}개</span>` : ''}</span></div>`;
      R += `<div class="od-tot">1개 값 <b>${fmt(p)}G</b> <small>(판매가 ${fmt(Gm.matSellPrice(s, odSel))}G × ${odM})</small> · 게시판 쏠림 <b>${Math.round(((E.orderBiasOpt || [])[bi] != null ? E.orderBiasOpt[bi] : (E.orderBias || 0)) * 100)}%</b><br><small>미리 내는 돈 없음 · 들어올 때마다 금고에서 지급 · 금고 ${fmt(Math.floor(s.gold))}G</small></div>`;
      R += `<div class="od-go"><button class="od-btn go" data-oplace="1" ${why ? 'disabled' : ''}>상시 발주 걸기</button>${why ? `<small class="od-why">${esc(why)}</small>` : ''}</div>`;
    }
    R += `<div class="od-note">식당이 요리를 만들 때 재료를 쓰므로, 메뉴에 올린 요리의 재료를 걸어 두면 의뢰가 끊이지 않고 올라옵니다.${s.cfg.econ.shopRate ? ' 양념(소금 · 향신료 · 신선한 물 · 밀가루)은 모자라면 잡화 상인에게서 삽니다.' : ' 양념(소금 · 향신료 · 신선한 물 · 밀가루)은 의뢰에서 드물게(15%) 나오지만, 발주를 걸면 의뢰마다 양념이 나올 확률이 쏠림 비율(30 · 50 · 70%)까지 오릅니다.'}</div>`;
    return `<div class="bk2 bk-od"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  function orderClick(e) {
    const t = e.target.closest('[data-om], [data-on], [data-omx], [data-oplace], [data-ocancel], [data-oyes], [data-ono], [data-oet], [data-oem]'); if (!t || t.disabled) return false;
    const d = t.dataset;
    if (d.om) { odSel = d.om; odAsk = null; }
    else if (d.on) odN = Math.max(1, Math.min(30, odN + +d.on));
    else if (d.omx) odM = +d.omx;
    else if (d.oplace) { const m = MATS[odSel], r = Gm.orderPlace(s, odSel, odN, odM); toast(r.ok ? `${m.name} 상시 발주를 걸었습니다. (창고 ${odN}개 유지 · 1개 ${fmt(r.price)}G)` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); }
    else if (d.oet) { const [id, k] = d.oet.split(':').map(Number), o = (s.orders || []).find(x => x.id === id); if (o) { const r = Gm.orderEdit(s, id, o.target + k, o.mult); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); } }
    else if (d.oem) { const [id, x] = d.oem.split(':').map(Number), o = (s.orders || []).find(y => y.id === id); if (o) { const r = Gm.orderEdit(s, id, o.target, x); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); } }
    else if (d.ocancel) odAsk = +d.ocancel;
    else if (d.oyes) { const r = Gm.orderCancel(s, +d.oyes); odAsk = null; toast(r.ok ? '상시 발주를 내렸습니다.' : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); }
    else if (d.ono) odAsk = null;
    renderPopup(); return true;
  }
  // 2026-11-20 길드 의뢰 (V4 결정 49~56): 길드가 금고로 게시판에 의뢰를 냄 — 왼쪽 = 걸어 둔 의뢰 · 끝난 의뢰 · 들어온 소재 / 오른쪽 = 새 길드 의뢰
  // 2026-11-20 (결정 57~62 라운드): 여섯 종류 모두 — ① 납품 ② 토벌 ③ 정찰 ④ 순찰 · 경비 ⑤ 마을 일손 ⑥ 훈련 원정
  const GQ_EMPTY = { hunt: '길드 등급이 오르면 갈 곳이 열립니다', scout: '길드 등급이 오르면 갈 곳이 열립니다', train: '마을에 모험가가 있으면 낼 수 있습니다' }, GQ_KIND_LOCK = {};   /* 133절 마: 보낼 곳이 없을 때의 한 줄 [임시 글] */
  const GQ_ORDER = ['hunt', 'scout', 'patrol', 'help', 'train'], GQ_NUM = { mat: '·', hunt: '①', scout: '②', patrol: '③', help: '④', train: '⑤' };   // 2026-11-20 결정 63: 소재 납품은 매입가로 합침
  const GQ_SUB = { mat: '소재를 모아 오게 합니다', hunt: '사냥터 짐승을 줄입니다', scout: '자원지를 살펴봅니다', patrol: '침공에 대비합니다', help: '마을 일을 돕습니다', train: '신입을 키웁니다' };
  const GQ_FX = {   // 효과 설명 (오른쪽 미리 보기 · 게시판 상세)
    mat: '가져온 만큼 나눠 지급하고, 덜 채우면 남은 개수로 다시 게시합니다.',
    hunt: '사냥터에서 싸웁니다. 이기면 개체수가 처치 수 × 5만큼 줄고, 보상은 성공하면 한 번에 줍니다.',
    scout: '1주 비전투 의뢰(민첩 · 지력)입니다. 성공하면 4주 동안 그 자원지 개체수를 숫자로 보고, 그곳 의뢰의 적 정보 오차가 없어집니다.',
    patrol: '1주 비전투 의뢰(힘 · 민첩)입니다. 성공하면 8주 안에 침공이 올 때 첫 차례 적이 10% 약해집니다.',
    help: '1주 비전투 의뢰(힘 · 기교)입니다. 성공하면 마을 인구 +5.',
    train: '지명한 모험가만 맡을 수 있습니다. 성공하면 그 모험가가 경험치를 더 얻고 애착 +3.',
  };
  const GQ_WHY = { done: '완료', end: '기한 끝', cancel: '거둠' };
  let gqKind = 'hunt', gqSel = {}, gqN = 6, gqPct = 1, gqWk = null, gqAsk = null;
  const gqNOf = k => k === 'mat' ? gqN : 1;
  const gqReward = (k, t, n) => { const R = Gm.gqRangeK(s, k, t, n), b = Gm.gqBaseK(s, k, t, n); return Math.min(R[1], Math.max(R[0], Math.round(b * gqPct))); };   // 기준 × 고른 % (1G 단위 · 36절, 범위 안)
  const resTxt = m => { if (Gm.scoutOn(s, m)) { const v = Gm.resOf(s, m); if (v != null) return `<b class="res-b r${Gm.resBand(s, m)} sc" title="정찰한 곳 · 개체수">${Math.round(v)}</b>`; } const b = Gm.resBand(s, m); return b == null ? '' : `<b class="res-b r${b}">${['적음', '보통', '많음'][b]}</b>`; };   // 정찰하면 숫자
  const gqIcon = o => (o.kind === 'mat' || o.kind === 'hunt' || o.kind === 'scout') && MATS[o.m] ? matImg(MATS[o.m]) : `<b class="gq-ki">${GQ_NUM[o.kind] || ''}</b>`;
  const gqMonImg = (k, id) => { const S = Gm.gqSrcK(s, k, id), e = S && ((QT[S.T.id] || S.T).enemies || [])[0], m = e && MONS[e.mon]; return m && m.img ? `<i class="gq-mpic" style="background-image:url(assets/expedition/${m.img})" title="${esc(e.name)}"></i>` : ''; };   // 2026-11-20 사용자: 사냥터 버튼은 대표 출몰 몬스터
  function gqTargets(k) {   // 종류마다 고를 대상: [{id, name, img, ok, why, extra}]
    const live = id => (s.gq || []).some(o => o.kind === k && o.m === id);
    const mats = Object.keys(MATS).filter(id => GR.indexOf(MATS[id].grade) <= s.grade).sort((a, b) => GR.indexOf(MATS[a].grade) - GR.indexOf(MATS[b].grade));
    if (k === 'mat') return mats.filter(id => (s.knownMats || {})[id]).map(id => { const ok = !live(id) && !!Gm.gqSrc(s, id); return { id, name: MATS[id].name, img: matImg(MATS[id]), ok, ing: live(id), why: live(id) ? '이미 의뢰 중' : ok ? '' : '지금 길드 등급 의뢰에서는 나오지 않습니다' }; });
    if (k === 'hunt' || k === 'scout') return mats.filter(id => Gm.resOf(s, id) != null && Gm.resBand(s, id) != null && Gm.gqSrcK(s, k, id)).map(id => ({ id, name: Gm.gqPlaceName(s, k, id), img: gqMonImg(k, id) || matImg(MATS[id]), ok: !live(id), ing: live(id), why: live(id) ? '이미 의뢰 중' : '', extra: `<small>${esc(MATS[id].name)} 나옴</small> ${resTxt(id)}` }));   // 2026-11-20: 자원지 이름으로
    if (k === 'train') return s.advs.filter(a => a.alive).map(a => ({ id: a.id, name: a.name, img: `<span class="tr-f gq-face" style="${faceStyle(a, 38, 180, 19)}"></span>`, ok: !live(a.id), ing: live(a.id), why: live(a.id) ? '이미 의뢰 중' : '', extra: `<small>${GR[a.grade]}급 Lv${a.lv || 1}</small>` }));
    return null;   // 순찰 · 일손: 대상 없음
  }
  // 2026-11-20 사용자: 토벌 · 정찰 화면에도 일반 의뢰처럼 사냥터 정보 — 출현 몬스터 · 위험도 · 얻는 소재(확률)
  function gqSiteHtml(S, t) {
    const T = QT[S.T.id] || S.T, d = danger(T, S.g), sc = Gm.scoutOn(s, t), E = T.enemies || [];
    let h = `<div class="gq-site"><div class="gs-r"><b>개체수</b>${resTxt(t)}${sc ? '<small class="sc">정찰함</small>' : ''}</div>`;
    if (E.length) {
      h += `<div class="gs-r"><b>몬스터</b><span class="gs-mons">${E.map(e => { const m = MONS[e.mon] || {}; return `<span class="gs-mon" title="${esc(e.name)}${sc ? ` · 체력 ${e.hp} · 공격 ${e.atk}` : ''}"><i class="pic"${m.img ? ` style="background-image:url(assets/expedition/${m.img})"` : ''}></i>${esc(e.name)} ×${e.count}${e.boss ? ' <em class="ux-tag injured">보스</em>' : ''}${sc ? `<small>체력 ${e.hp} · 공격 ${e.atk}</small>` : ''}</span>`; }).join('')}</span>${d.n ? `<span class="gs-sk" title="위험도 · ${GR[S.g]}급 모험가 ${d.n}명${d.more ? ' 이상' : ''} 권장">${[1, 2, 3].map(k => SKULL(k <= d.n)).join('')}<small>${d.n}명${d.more ? '+' : ''} 권장</small></span>` : ''}</div>`;
    }
    const rw = (T.rewards || []).filter(r => MATS[r.m]).sort((a, b) => b.p - a.p), n = E.reduce((a, e) => a + (e.count || 1), 0);
    h += `<div class="gs-r"><b title="${n ? `성공하면 몬스터 1마리마다 주 소재(진한 %) 1개 — 이 사냥터 약 ${n}마리. ` : ''}드문 소재(옅은 %)는 의뢰마다 한 번 굴림. 실패하면 소재 없음 · 개체수가 적으면 절반">소재 <i class="gs-q">?</i></b><span class="gs-mats">${rw.map(r => { const m = MATS[r.m], kn = !!(s.knownMats || {})[r.m]; return `<span class="gs-mat${r.p >= 30 ? ' main' : ''}" title="${kn ? esc(m.name) : '???'} · ${r.p >= 30 ? '몬스터마다 뽑는 주 소재' : '의뢰마다 한 번 굴리는 드문 소재'}"><span class="ux-slot${kn ? '' : ' unk'}" data-g="${GR.indexOf(m.grade)}">${kn || m.icon ? matImg(m) : ''}</span><em>${r.p}%</em></span>`; }).join('')}</span></div>`;
    return h + '</div>';
  }
  /* 134절 나 (결정 42-393 · K-27 · K-35 · VN-13 · 15 · 26): 「길드 의뢰」 쪽 = 「주문」 하나 — 왼쪽 주문한 의뢰 · 오른쪽 새 주문(유형마다 틀 한 줄 · 레벨 단추) · 옛 다섯 갈래는 화면에서 내림 (규칙 코드는 둠) [임시 글] */
  const NO_STAT = ['힘', '민첩', '지력', '정신', '기교'];
  let noSel = null;   /* { tid, lv } */
  const noFrames = () => ((GD_.frames || {}).frames || []).filter(f => !(f.set === 2 && !(s.set2 && s.set2[f.giver] != null)));
  const noFr = tid => ((GD_.frames || {}).frames || []).find(f => f.id === tid) || null;
  const noLv = tid => { const V = (s.qlv || {})[tid]; return (V && V.lv) || 1; };   /* qlvOf를 부르지 않음(상태를 만들지 않음) */
  const noPrice = lv => Gm.nqPrice ? Gm.nqPrice(s, lv) : 10 * lv;
  function gqHtml() {
    const O = s.gq || [], max = Gm.gqMax(s);
    const who = ids => ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean), mn = id => (MATS[id] || { name: id }).name;
    let L = `<div class="od-h">주문한 의뢰 <small>${O.length} / ${max}건 · 길드의 돈으로 게시판에 더 붙인 의뢰</small></div>`;
    for (const o of O) { const left = o.end - s.week, onB = s.board.some(q => q.gq === o.id), mat = o.kind === 'mat', F = o.kind === 'order' ? noFr(o.tid) : null;
      const st = onB ? '<em class="od-on">게시 중</em>' : '<em class="od-off">모험가가 맡아 떠남</em>', dl = left > 999 ? '기한 없음' : left > 0 ? left + '주 남음' : '이번 주 끝';
      const nm = F ? `${esc(F.name)} <em class="no-lvb">Lv${o.lv}</em>` : `${esc(Gm.gqLabel(o))}${mat ? ` <em>${o.got} / ${o.n}개</em>` : ''}`;
      const sub = F ? `${esc(Gm.QTYPE[F.giver] || '')} · ${fmt(o.hold)}G를 맡아 둠 · ${st} · ${dl}` : `보상 ${fmt(o.reward)}G${mat ? ` · 맡아 둔 돈 ${fmt(o.hold)}G 남음` : ''}${o.hot ? ' · <em class="gq-hot">바로 맡겨짐</em>' : ''} · ${dl} · ${st}`;
      L += `<div class="od-card bx-box"><span class="ic">${F ? '<i class="no-ic"></i>' : gqIcon(o)}</span><div class="n"><b>${nm}</b>${mat ? `<div class="od-bar"><i style="width:${Math.min(100, o.got / o.n * 100).toFixed(1)}%"></i></div>` : ''}<div class="sub">${sub}</div></div>`
        + (gqAsk === o.id ? `<div class="od-ask"><small>남은 ${fmt(o.hold)}G를 돌려받습니다</small><span><button class="bx-b" data-gqyes="${o.id}">거두기</button><button class="bx-b" data-gqno="1">아니요</button></span></div>` : `<button class="bx-b" data-gqcancel="${o.id}" ${onB ? '' : 'disabled title="모험가가 돌아오면 거둘 수 있습니다"'}>거두기</button>`) + '</div>'; }
    for (let k = O.length; k < max; k++) L += '<div class="od-empty bx-empty">빈 자리 · 오른쪽에서 주문하세요</div>';
    const D = (s.gqDone || []).slice(0, 5);
    L += '<div class="od-h od-h2">끝난 주문 <small>최근 순</small></div>';
    const NO_WHY = { done: '해냄', end: '기한 끝', cancel: '거둠' };   /* 136절: 시안 .l2 — 왼쪽 이름 · 오른쪽 「n주 전 · 해냄 · ○G를 모험가에게」 */
    L += D.length ? D.map(x => { const ago = s.week - x.w, m = x.kind === 'order' && /^(.*) Lv(\d+) 주문$/.exec(x.label || ''); return `<div class="od-log"><b>${m ? `${esc(m[1])} <em class="no-lvb">Lv${m[2]}</em>` : esc(x.label || `${mn(x.m)} ${x.n}개 납품`)}${!x.kind || x.kind === 'mat' ? ` ${x.got} / ${x.n}개` : ''}</b><span>${ago ? ago + '주 전' : '이번 주'} · ${NO_WHY[x.why] || x.why}${x.paid ? ` · ${fmt(x.paid)}G를 모험가에게` : ''}${x.back ? ` · ${fmt(x.back)}G를 돌려받음` : ''}</span></div>`; }).join('') : '<div class="od-log none">아직 끝난 주문이 없습니다.</div>';
    const logs = (s.buyLog || []).filter(x => x.ord).slice(0, 6);
    L += '<div class="od-h od-h2">들어온 소재 <small>주문으로 길드에 들어온 것</small></div>';
    L += logs.length ? logs.map(x => { const ps = who(x.ids), ago = s.week - x.w; return `<div class="od-log"><b>${esc(mn(x.m))} ×${x.n}</b><span>${ago ? ago + '주 전' : '이번 주'} · ${ps.map(a => esc(a.name)).join(' · ') || '떠난 모험가'} · ${fmt(x.g)}G 지급</span></div>`; }).join('') : '<div class="od-log none">아직 주문으로 들어온 소재가 없습니다.</div>';
    // 오른쪽: 새 주문
    const QM = Math.max(1, ((s.cfg && s.cfg.qlv) || {}).max || 3), FS = noFrames(), ing = tid => O.some(o => o.kind === 'order' && o.tid === tid);
    if (noSel && !(FS.some(f => f.id === noSel.tid) && noSel.lv <= noLv(noSel.tid))) noSel = null;
    let R = `<div class="no-pg"><div class="no-hd"><b>새 주문</b><small>금고 <b>${fmt(Math.floor(s.gold))}G</b> · 주문 ${O.length} / ${max}건</small></div>`
      + '<div class="no-sub">금고의 돈으로 의뢰 한 장을 게시판에 더 붙입니다.<br>보상은 미리 맡아 두고, 수수료는 받지 않습니다.</div>'
      + `<div class="no-h"><b>의뢰와 레벨을 고릅니다</b> <small>열린 레벨까지 · ${Array.from({ length: QM }, (_, i) => `Lv${i + 1} ${fmt(noPrice(i + 1))}G`).join(' · ')}</small></div><div class="no-list bx-box">`;
    for (let g = 0; g < Gm.QTYPE.length; g++) { const fs = FS.filter(f => f.giver === g); if (!fs.length) continue;
      R += `<div class="no-g"><div class="no-gt"><b>${esc(Gm.QTYPE[g])}</b><small>${NO_STAT[g] || ''}</small></div><div class="no-rows">` + fs.map(f => { const on = noSel && noSel.tid === f.id, V = noLv(f.id);
        return `<div class="no-row${on ? ' bx-sel' : ''}"><span class="no-n">${esc(f.name)} <em class="no-tag">${f.side === 'fight' ? '싸움' : '일'}</em>${ing(f.id) ? '<em class="no-ing">주문 중</em>' : ''}</span><span class="no-lvs">${Array.from({ length: QM }, (_, i) => i + 1).map(lv => lv <= V ? `<button class="bx-b${on && noSel.lv === lv ? ' pick' : ''}" data-nopick="${f.id}:${lv}">Lv${lv}</button>` : `<button class="bx-b" disabled title="Lv ${lv}을 해내면 열립니다">Lv${lv}</button>`).join('')}</span></div>`; }).join('') + '</div></div>'; }
    R += '</div>';
    if (noSel) { const F = noFr(noSel.tid), rw = noPrice(noSel.lv), why = Gm.nqOrderWhy(s, noSel.tid, noSel.lv);
      R += `<div class="no-sum bx-box"><div><b>${esc(F.name)} Lv${noSel.lv}</b><small>${fmt(rw)}G를 금고에서 맡아 둡니다 · 해내면 모험가에게 · 거두면 돌려받습니다</small></div><button class="bx-b go" data-noorder="1" ${why ? `disabled title="${esc(why)}"` : ''}>주문하기 ${fmt(rw)}G</button></div>`; }
    else R += '<div class="no-sum bx-box"><div><b>의뢰와 레벨을 골라 주세요</b><small>고르면 맡아 둘 돈이 여기에 나옵니다</small></div><button class="bx-b go" disabled title="의뢰와 레벨을 골라 주세요">주문하기</button></div>';
    return `<div class="bk2 bk-od bk-gq"><section class="bk-l"><div class="no-lp">${L}</div></section><section class="bk-r">${R}</div></section></div>`;
  }
  function gqClick(e) {
    { const n = e.target.closest('[data-nopick], [data-noorder]'); if (n && !n.disabled) { const d = n.dataset;   /* 134절 나 */
      if (d.nopick) { const [tid, lv] = d.nopick.split(':'); noSel = noSel && noSel.tid === tid && noSel.lv === +lv ? null : { tid, lv: +lv }; gqAsk = null; }
      else if (d.noorder && noSel) { const F = noFr(noSel.tid), r = Gm.nqOrder(s, noSel.tid, noSel.lv); toast(r.ok ? `주문했습니다: ${F ? F.name : ''} Lv${noSel.lv} · ${fmt(noPrice(noSel.lv))}G를 맡아 둠` : r.why, r.ok ? 'grow' : 'warn'); if (r.ok) { noSel = null; hooks.changed(); } }
      renderPopup(); return true; } }
    const el = e.target.closest('[data-gqm], [data-gqn], [data-gqr], [data-gqw], [data-gqplace], [data-gqcancel], [data-gqyes], [data-gqno], [data-gqk]'); if (!el || el.disabled) return false;
    const d = el.dataset, k = gqKind, t = gqSel[k] != null ? gqSel[k] : null;
    if (d.gqk) { gqKind = d.gqk; gqAsk = null; }
    else if (d.gqm) { gqSel[k] = k === 'train' ? +d.gqm : d.gqm; gqAsk = null; }
    else if (d.gqn) gqN = Math.max(1, Math.min(20, gqN + +d.gqn));   // 보상은 기준 대비 % 유지
    else if (d.gqr) { const n = gqNOf(k), R = Gm.gqRangeK(s, k, t, n), b = Gm.gqBaseK(s, k, t, n), rw = Math.max(R[0], Math.min(R[1], gqReward(k, t, n) + +d.gqr)); if (b) gqPct = rw / b; }
    else if (d.gqw) gqWk = +d.gqw;
    else if (d.gqplace) { const n = gqNOf(k), rw = gqReward(k, t, n), r = Gm.gqPlace(s, k, t, n, rw, gqWk); toast(r.ok ? `길드 의뢰를 냈습니다: ${Gm.gqLabel(r.o)} · ${fmt(rw)}G · ${gqWk}주` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); }
    else if (d.gqcancel) gqAsk = +d.gqcancel;
    else if (d.gqyes) { const r = Gm.gqCancel(s, +d.gqyes); gqAsk = null; toast(r.ok ? `길드 의뢰를 거뒀습니다. ${fmt(r.back)}G를 돌려받았습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); }
    else if (d.gqno) gqAsk = null;
    renderPopup(); return true;
  }
  // 2026-11-20 떠돌이 상단 (결정 57~62): 왼쪽 = 상단 목록 (관계 · 오는 시기 · 지난 주문) / 오른쪽 = 머무는 상단 주문서 · 위탁 보관함
  const CAR_LIKE = { farm: '음식 소재', smith: '광석 · 짐승 · 쇠붙이', herb: '약초 · 약재' };
  function carHtml() {
    const E = s.cfg.econ, T = E.carRel || [200, 600], cf = E.consignFee != null ? E.consignFee : 0.1, keepW = E.consWeeks || 8, nt = E.carNotice != null ? E.carNotice : 2;
    const open = Gm.carOpenList(s), here = [];
    let L = `<div class="od-h">떠돌이 상단 <details class="tr-help mt-q"><summary aria-label="도움말">?</summary><div class="tr-help-b">상단에 판 소재는 마을 밖으로 나가 우리 시세를 내리지 않습니다. 오는 시기는 ${nt}주 전에만 알 수 있고, 주문서는 와서 공개합니다. 관계 단계(거래 ${fmt(T[0])} · ${fmt(T[1])}G)마다 주문 종류 +1 · 개수 +5.</div></details> <small>${open.length} / ${Gm.CARS.length}곳</small></div>`;
    for (const c of Gm.CARS) {
      if (c.g > s.grade) { L += `<div class="od-card car-card lk"><span class="ic"><b class="gq-ki">🔒</b></span><div class="n"><b>${esc(c.name)}</b><div class="sub">${GR[c.g]}급 길드가 되면 들르기 시작합니다 · ${CAR_LIKE[c.id] || ''}</div></div></div>`; continue; }
      const st = Gm.carState(s, c), lv = Gm.carRelLv(s, st), lo = lv === 1 ? 0 : T[lv - 2], hi = T[lv - 1], left = st.next - s.week, MT = c.id === 'farm' && Gm.mealOrderOn && Gm.mealOrderOn(s);   // 화-33: 마르타의 단계
      if (st.here) here.push([c, st]);
      const stt = st.here ? `<em class="od-on">마을에 머무는 중${st.until != null ? ` · ${st.until - s.week > 0 ? (st.until - s.week) + '주 뒤 떠남' : '이번 주에 떠남'}` : ''}</em>` : left <= nt ? `<em class="gq-hot">곧 옴 (${nt}주 안)</em>` : '<em class="od-off">언제 올지 모름</em>';
      const last = Object.keys(st.last || {}).filter(m => MATS[m]);
      if (MT) { const M = Gm.martaOf(s), N = (s.cfg.agroup || {}).need || 12, cur = lv === 1 ? M.n1 : lv === 2 ? M.n2 : N;
        L += `<div class="od-card car-card${st.here ? ' here' : ''}"><span class="ic"><b class="gq-ki">${esc(c.name.slice(0, 1))}</b></span><div class="n"><b>${esc(c.name)} <em class="mt-dots" title="마르타의 단계 — 주재료 ${N}개를 건네면 2단계(간판 메뉴) · 둘째 묶음 식재료 ${N}개를 더 건네면 3단계(고급 요리)">${'●'.repeat(lv)}${'○'.repeat(3 - lv)}</em></b><div class="sub">${stt}</div><div class="od-bar" title="${lv < 3 ? `건넨 재료 ${cur} / ${N}` : '3단계'}"><i style="width:${Math.min(100, cur / N * 100).toFixed(1)}%"></i></div></div></div>`; continue; }
      L += `<div class="od-card car-card${st.here ? ' here' : ''}"><span class="ic"><b class="gq-ki">${esc(c.name.slice(0, 1))}</b></span><div class="n"><b>${esc(c.name)} <em>관계 ${lv}단계</em></b><div class="sub">좋아하는 물건 · ${CAR_LIKE[c.id] || '여러 가지'} · ${stt}</div>`
        + `<div class="od-bar"><i style="width:${hi != null ? Math.min(100, (st.rel - lo) / (hi - lo) * 100).toFixed(1) : 100}%"></i></div><div class="sub">거래 ${fmt(st.rel)}G${hi != null ? ` · 다음 단계까지 ${fmt(hi - st.rel)}G` : ' · 최고 단계'}</div>`
        + (last.length ? `<div class="car-last">지난 주문 ${last.map(m => `<span>${esc(MATS[m].name)} ×${st.last[m]}</span>`).join('')}</div>` : '') + '</div></div>';
    }
    const RA = s.rare, rnt = s.cfg.gift && s.cfg.gift.rareNotice != null ? s.cfg.gift.rareNotice : 2;   // 2026-12-01 화-5: 희귀 상단 — 예고(곧 옴) · 머무는 동안만 목록에 (주인의 이름 · 그림 · 말은 아직 없음)
    if (RA && (RA.here || RA.next - s.week <= rnt)) L += `<div class="od-card car-card${RA.here ? ' here' : ''}"><span class="ic"><b class="gq-ki">먼</b></span><div class="n"><b>먼 나라 상단</b><div class="sub">${RA.here ? `<em class="od-on">마을에 머무는 중 · ${RA.until - s.week > 0 ? (RA.until - s.week) + '주 뒤 떠남' : '이번 주에 떠남'}</em>` : `<em class="gq-hot">곧 옴 (${rnt}주 안)</em>`}</div></div></div>`;
    // 2026-11-23 책 정리: 상단 설명 문단 → 제목 옆 ? 도움말
    let R = '';
    if (!here.length && !(RA && RA.here)) R += '<div class="od-h">주문서</div><div class="od-empty">지금 마을에 머무는 상단이 없습니다.</div>';
    for (const [c, st] of here) {
      R += `<div class="car-say"><b>${esc(c.boss)}</b> “${esc(Gm.carTalk(c, 'hi', Gm.carRelLv(s, st)))}”</div>`;   // 2026-11-20 사용자: 상단 주인 대화
      { const o = st.escort; if (o) { const fee = Math.round(Gm.questFee(s, { g: o.g }) * 100), onB = o.qid != null && s.board.some(q => q.id === o.qid);   // 2026-11-20 상단 호위 의뢰
        R += o.state === 'offer' ? `<div class="es-box"><div class="es-h">🛡 ${esc(c.boss)}의 부탁 — 상단 호위<span class="lv">떠나기 전까지</span></div><div class="es-kv"><span>보상</span><b>${fmt(o.reward)}G (상단이 냄)</b><span>수수료</span><b>${fee}% · 길드 몫 ${fmt(Math.round(o.reward * fee / 100))}G</b><span>기간</span><b>${s.cfg.econ.escWeeks || 2}주 · 전투</b><span>인원</span><b>2~3명 권장</b></div><div class="es-two"><div class="ok"><b>성공</b> · 관계 +${s.cfg.econ.escRel || 100} · 다음 방문 1~2주 빨라짐 · 다음 주문서 값 +${s.cfg.econ.escBonus || 0.1}배</div><div class="ng"><b>실패</b> · 관계 −${s.cfg.econ.escRelFail || 50} · 다음 방문 늦어짐<br><b>거절</b> · 변화 없음</div></div><div class="es-btns"><button class="ux-btn primary" data-ces="${c.id}:post">게시판에 올리기</button><button class="ux-btn" data-ces="${c.id}:no">이번엔 거절</button></div></div>`
          : o.state === 'posted' ? `<div class="es-box st">🛡 ${esc(c.name)} 호위 — ${onB ? '게시판에서 맡을 모험가를 기다리는 중 (상단은 떠난 뒤에도 1주 더 기다려 줌, 그래도 없으면 거둠)' : '모험가가 호위하며 떠났습니다'}</div>` : o.state === 'refused' ? `<div class="es-box st off">이번 호위 부탁은 거절했습니다.</div>` : ''; } }
      if (c.id === 'farm' && Gm.mealOrderOn && Gm.mealOrderOn(s)) {   // 화-33: 마르타에게 건네기 (온 주에만 · 「n / 12」)
        const M = Gm.martaOf(s), N = (s.cfg.agroup || {}).need || 12, lv = Gm.martaLv(s), G = lv === 1 ? Gm.MARTA_G1 : lv === 2 ? Gm.MARTA_G2 : [], cur = lv === 1 ? M.n1 : M.n2;
        if (G.length) { R += `<div class="od-h" title="값을 받지 않습니다 · ${N}개가 모이면 ${lv === 1 ? '간판 메뉴를 걸 수 있습니다' : '고급 요리의 조리법을 알려 줍니다'}">마르타에게 건네기 <small>${cur} / ${N}</small></div>`;
          for (const m of G) { const have = (s.mats || {})[m] || 0, can = Math.min(have, N - cur), mm = MATS[m] || { name: m };
            R += `<div class="car-row"><span class="ic sm">${matImg(mm)}</span><span class="mp-n"><b>${esc(mm.name)}</b><small>창고 ${have}</small></span><span class="car-btn"><button class="ux-btn sm" data-mg="${m}:1" ${can > 0 ? '' : 'disabled'}>1개</button><button class="ux-btn sm" data-mg="${m}:${Math.max(1, can)}" ${can > 0 ? '' : 'disabled'}>건네기${can > 0 ? ` ${can}` : ''}</button></span></div>`; } }
      }
      R += `<div class="od-h">${esc(c.name)}에게서 사기 <small>우리 마을 시장에 없는 물건 · 한정</small></div>`;
      for (const w of (st.wares || [])) { const m = MATS[w.m] || { name: w.m }, p = Gm.carWarePrice(s, w), rest = w.max - w.sold, can = Math.min(rest, Math.floor(s.gold / p), (s.cfg.econ.storeCap || 30) - ((s.mats || {})[w.m] || 0));
        R += `<div class="car-row buy${w.rare ? ' rare' : ''}"><span class="ic sm">${matImg(m)}</span><span class="mp-n"><b>${esc(m.name)}${w.rare ? ' <em class="car-rare">희귀</em>' : ''} <em class="car-x">${GR[GR.indexOf(m.grade)] || ''}급</em></b><small>1개 <b>${fmt(p)}G</b> · 시세 ${fmt(Gm.matPrice(s, w.m))}G · 남은 수 ${rest} / ${w.max} · 창고 ${(s.mats || {})[w.m] || 0}</small></span><span class="car-btn"><button class="ux-btn sm" data-cb="${c.id}:${w.m}:1" ${can > 0 ? '' : 'disabled'}>1개</button><button class="ux-btn sm" data-cb="${c.id}:${w.m}:${Math.max(1, can)}" ${can > 0 ? '' : 'disabled'} title="${fmt(p * Math.max(0, can))}G">다 사기${can > 0 ? ` ${can}` : ''}</button></span></div>`; }
      if (!(st.wares || []).length) R += '<div class="od-empty">이번에는 팔 물건이 없답니다.</div>';
      R += giftRows(c.id, st.gifts);   // 화-5: 「파는 물건」 아래 선물 줄 (진열이 비면 두지 않음)
      R += `<div class="od-h">${esc(c.name)}에게 팔기 <small>주문서 · 머무는 동안만</small></div>`;
      for (const o of st.order) { const m = MATS[o.m] || { name: o.m }, p = Gm.carPrice(s, o), have = (s.mats || {})[o.m] || 0, rest = o.max - o.sold, can = Math.min(rest, have);
        R += `<div class="car-row"><span class="ic sm">${matImg(m)}</span><span class="mp-n"><b>${esc(m.name)} <em class="car-x">×${o.mult}</em></b><small>1개 <b>${fmt(p)}G</b> · 시세 ${fmt(Gm.matPrice(s, o.m))}G · 산 수 ${o.sold} / ${o.max} · 창고 ${have}</small></span><span class="car-btn"><button class="ux-btn sm" data-cs="${c.id}:${o.m}:1" ${can ? '' : 'disabled'}>1개</button><button class="ux-btn sm" data-cs="${c.id}:${o.m}:${can}" ${can ? '' : 'disabled'} title="주문 수량까지 · ${fmt(p * can)}G">다 팔기${can ? ` ${can}` : ''}</button></span></div>`; }
      if (!st.order.length) R += '<div class="od-empty">이번에는 살 물건이 없답니다.</div>';
    }
    if (RA && RA.here) {    // 16:27 정해짐: 먼 나라 상단 · 주인 오르한 (5-17: 초상)
      R += `<div class="car-say car-orhan"><span class="car-of"></span><b>오르한</b> “먼 길을 온 물건입니다. 값은 깎지 않습니다.”</div><div class="od-h">오르한에게서 사기 <small>머무는 동안만</small></div>` + (giftRows('rare', RA.wares) || '<div class="od-empty">이번에는 팔 물건이 없답니다.</div>') + (RA.wares.some(w => w.swap) ? '<div class="tr-note">바꾸는 물건은 한 번에 하나만 들여오고, 올 때마다 다른 것을 가져옵니다(여섯 가지를 차례로). 산 물건은 선물 창고에 들어가며, 쓰는 창에서 씁니다. <em class="tmp">[임시 글]</em></div>' : ''); }   // 65절 다
    const cons = s.cons || [], who = ids => ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean), face = a => `<span class="tr-f" style="${faceStyle(a, 34, 180, 17)}"></span>`;
    L += `<div class="od-h od-h2">위탁 보관함 <small>모험가가 맡긴 소재 · 수수료 ${Math.round(cf * 100)}%</small></div>`;
    if (!cons.length) L += '<div class="od-log none">맡아 둔 소재가 없습니다. 지난 상단 값이 길드 매입 · 시장보다 훨씬 높으면 모험가가 소재를 맡깁니다.</div>';
    for (const e of cons) { const m = MATS[e.m]; if (!m) continue; const ps = who(e.ids), wl = keepW - (s.week - e.w), lm = Gm.carLastMult(s, e.m), sale = lm ? Math.max(1, Math.round(Gm.matPrice(s, e.m) * lm)) * e.n : 0, fee = sale ? Gm.consignFeeOf(s, sale) : 0;
      L += `<div class="tr-row c car-cons"><span class="ic">${matImg(m)}</span><span class="fs">${ps.slice(0, 2).map(face).join('')}</span><span><b>${esc(m.name)}</b> ×${e.n}<br><small>${ps.map(a => esc(a.name)).join(' · ') || '떠난 모험가'} 것 · ${wl > 0 ? `${wl}주 뒤 찾아감` : '곧 찾아감'}</small></span><span class="g car-pay">${sale ? `모험가 ${fmt(sale - fee)}G<br><small>길드 ${fmt(fee)}G</small>` : '<small>값 모름</small>'}</span></div>`; }
    if (false) L += `<div class="tr-note">상단이 오면 주문서대로 위탁 소재를 먼저 팝니다. 값은 지난 상단 값으로 어림한 것입니다. ${keepW}주 안에 팔리지 않으면 모험가가 찾아가 시장에 팝니다.</div>`;
    return `<div class="bk2 bk-od bk-gq bk-car"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  function giftRows(cid, list) {   // 2026-12-01 화-5: 선물 진열 한 줄 — 그림 · 이름 · 값 · 남은 수 · 창고 · 「사기」(giftBuy)
    if (!(list || []).length) return '';
    let h = cid === 'rare' ? '' : '<div class="od-h">선물</div>';
    for (const w of list) { const g = (Gm.GIFTS || []).find(x => x.id === w.id); if (!g) continue; const p = Gm.giftPrice(s, w.id), rest = w.max - w.sold, poor = s.gold < p;
      h += `<div class="car-row buy"><span class="ic sm"><img src="assets/${g.icon}" alt=""></span><span class="mp-n"><b>${esc(g.name)} <em class="car-x">${g.kind === 'attach' ? '애착 선물' : g.kind === 'item' ? '바꾸는 물건' : '능력치 선물'}</em></b><small>1개 <b${poor && rest ? ' class="gf-poor"' : ''}>${fmt(p)}G</b> · 남은 수 ${rest} / ${w.max} · 창고 ${(s.gifts || {})[w.id] || 0}</small></span><span class="car-btn"><button class="ux-btn sm" data-gb="${cid}:${w.id}" ${rest && !poor ? '' : 'disabled'} title="${rest ? (poor ? `금고가 모자랍니다 (${fmt(p)}G)` : '') : '다 팔렸습니다'}">${rest ? '사기' : '다 팔림'}</button></span></div>`; }
    return h;
  }
  function carClick(e) {
    { const b = e.target.closest('[data-mg]'); if (b) { if (b.disabled) return true; const [m, n] = b.dataset.mg.split(':'), r = Gm.martaGive(s, m, +n); toast(r.ok ? `마르타에게 ${(MATS[m] || { name: m }).name} ${r.n}개를 건넸습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return true; } }   // 화-33
    { const b = e.target.closest('[data-gb]'); if (b) { if (b.disabled) return true; const [cid, id] = b.dataset.gb.split(':'), g = (Gm.GIFTS || []).find(x => x.id === id), r = Gm.giftBuy(s, cid, id, 1); toast(r.ok ? `${josa(g ? g.name : id, '을', '를')} ${fmt(r.cost)}G에 샀습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return true; } }   // 화-5
    { const b = e.target.closest('[data-ces]'); if (b) { const [cid, act] = b.dataset.ces.split(':'), r = Gm.carEscort(s, cid, act); toast(r.ok ? (act === 'no' ? '호위 부탁을 거절했습니다.' : '호위 의뢰를 게시판에 올렸습니다.') : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return true; } }   // 2026-11-20 상단 호위
    { const b = e.target.closest('[data-cb]'); if (b) { if (b.disabled) return true; const [cid, m, n] = b.dataset.cb.split(':'), r = Gm.carBuy(s, cid, m, +n); toast(r.ok ? `${(MATS[m] || { name: m }).name} ${r.n}개를 ${fmt(r.g)}G에 샀습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return true; } }   // 2026-11-20 상단에게서 사기
    const el = e.target.closest('[data-cs]'); if (!el || el.disabled) return false;
    const [cid, m, n] = el.dataset.cs.split(':'), r = Gm.carSell(s, cid, m, +n);
    toast(r.ok ? `${(MATS[m] || { name: m }).name} ${r.n}개를 ${fmt(r.g)}G에 팔았습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return true;
  }
  // 2026-11-20 매입 개편 (결정 52 · 53): 소재마다 매입가 하나 — 모험가가 매입가와 시장을 비교해 고름 (위탁은 나중에 떠돌이 상단으로)
  // 2026-11-20 사용자: 소재 판매 + 매입을 한 화면 '소재 관리'로 (시안 docs/design/mockups/market_trade). 마을 시장 재고도 함께
  let mtSel = null, mtFlt = 'all';
  function matHtml() {
    const E = s.cfg.econ, cap = E.storeCap || 30, TH = E.sellTh || [0.9, 0.85, 0.75], mats = s.mats || {}, shop = !!s.built['판매창구'];
    const known = Object.keys(s.knownMats || {}).filter(id => MATS[id] && GR.indexOf(MATS[id].grade) <= s.grade).sort((a, b) => GR.indexOf(MATS[a].grade) - GR.indexOf(MATS[b].grade) || (MATS[b].line === 'food') - (MATS[a].line === 'food'));
    const list = known.filter(id => mtFlt === 'all' || (mtFlt === 'food') === (MATS[id].line === 'food'));
    if (!mtSel || !list.includes(mtSel)) mtSel = list[0] || null;
    const h4 = (id, k) => ((s.sellHist || {})[id] || []).filter(x => x.w > s.week - 4).reduce((t, x) => t + (x[k] || 0), 0);
    const mT = id => Gm.SPICE.has(id) ? (E.mktTargetSpice || 15) : (E.mktTarget || 20), mM = id => Math.max(0, Math.round(((s.mkt || {})[id] != null ? s.mkt[id] : mT(id))));
    const help = `<b>소재 매입:</b> 모험가가 주워 온 소재는 모험가 것입니다. 매입가가 시세의 기준 이상이면 길드에, 아니면 시장에 직접 팝니다 (기준 절약 ${Math.round(TH[0] * 100)} · 보통 ${Math.round(TH[1] * 100)} · 낭비 ${Math.round(TH[2] * 100)}%, 애착이 높으면 조금 싸게도 넘김). 금고가 모자라거나 창고가 가득(${cap}개)이면 시장으로 갑니다.${Gm.carOn(s) ? ' 지난 떠돌이 상단 값이 훨씬 높으면 길드에 맡겨(위탁) 상단에 팝니다.' : ''}<br><b>마을 시장 재고:</b> 마을 상점들이 가진 양입니다. 의뢰에서 나온 소재 · 길드가 판 소재가 들어오고, 마을 사람들이 매주 사 가며(인구가 많을수록 많이), 식당이 모자란 흔한 음식 소재를 사 가도 줄어듭니다. 재고가 적으면 시세가 오르고 많으면 내립니다.`;
    let L = `<div class="mt"><div class="ux-h">소재 관리 <small>판매 · 매입 · 시세</small><details class="tr-help"><summary title="도움말" aria-label="도움말">?</summary><div class="tr-help-b">${help}</div></details></div>
      <div class="mt-flt">${[['all', `전체 ${known.length}`], ['food', '음식 소재'], ['etc', '그 밖의 소재']].map(([k, t]) => `<button class="${mtFlt === k ? 'on' : ''}" data-mtf="${k}">${t}</button>`).join('')}</div><div class="mt-list gq-mp">`;
    for (const id of list) { const m = MATS[id], n = mats[id] || 0, fixed = Gm.buyGoldOf(s, id) != null, bp = Gm.matBuyPrice(s, id), t = Gm.mktTrend(s, id);
      L += `<button class="mt-row${id === mtSel ? ' on' : ''}" data-mtsel="${id}"><span class="mt-ic${n ? '' : ' zero'}" title="창고 ${n}/${cap}개">${matImg(m)}<b>${n}</b></span><span class="mt-nm"><b>${esc(m.name)}</b><small>시세 ${Gm.matPrice(s, id)}G ${t > 0 ? '<i class="up">▲</i>' : t < 0 ? '<i class="dn">▼</i>' : ''}</small></span><span class="mt-bp${fixed ? '' : ' auto'}">매입가<b>${bp}G</b></span></button>`; }   // 2026-11-20 사용자: '자동' · 지난 4주 길드 / 시장 문구 없앰
    if (!list.length) L += '<div class="tr-none">아직 아는 소재가 없습니다.</div>';
    const nf = known.filter(id => MATS[id].line !== 'food' && mats[id] > 0), sum = nf.reduce((t, id) => t + Gm.sellPreview(s, id, mats[id]), 0), M = s.month || {};
    L += `</div><div class="mt-bar"><span>이번 달 판매 <b>${fmt(Math.round(M.sell || 0))}G</b> · 매입 <b>${M.matBuyN || 0}개 ${fmt(Math.round(-(M.matBuy || 0)))}G</b></span><button class="ux-btn primary" data-snf="1" ${nf.length && shop ? '' : 'disabled'}>음식이 아닌 소재 모두 팔기 (${fmt(sum)}G)</button></div></div>`;
    let R = '<div class="mt-r">';
    if (mtSel) { const id = mtSel, m = MATS[id], n = mats[id] || 0, mp = Gm.matPrice(s, id), bp = Gm.matBuyPrice(s, id), mx = Gm.buyGoldMax(s, id), fixed = Gm.buyGoldOf(s, id) != null, food = m.line === 'food', st = Gm.isStaple(s, id), mm = mM(id), tg = mT(id);
      const nm = ids => ids.map(x => (s.advs.find(a => a.id === x) || {}).name).filter(Boolean), CN = k => (Gm.CARS.find(c => 'car:' + c.id === k) || {}).name || '떠돌이 상단';   // 2026-11-23 사용자: 누구에게서 · 개당 얼마에 샀는지
      const logs = (s.buyLog || []).filter(b => b.m === id).map(b => ({ w: b.w, n: b.n, g: b.g, who: b.ord ? '길드 의뢰' : '모험가', sub: nm(b.ids || []).join(' · ') }))
        .concat((s.mkBuyLog || []).filter(b => b.m === id).map(b => ({ w: b.w, n: b.n, g: b.g, who: b.src === 'mk' ? '시장' : '상단', sub: b.src === 'mk' ? '음식 소재' : CN(b.src) }))).sort((a, b) => b.w - a.w).slice(0, 5);
      R += `<div class="mt-top"><span class="big ux-slot" data-g="${GR.indexOf(m.grade)}">${matImg(m)}</span><div><div class="mt-tn">${badge(GR.indexOf(m.grade))}<b>${esc(m.name)}</b>${food ? `<span class="tg ${st ? 'st' : 'rare'}" title="${st ? '창고에 없으면 식당이 시장에서 삼' : '시장에 없음 — 모험가 매입으로만'}">${st ? '흔한 음식 소재' : '귀한 음식 소재'}</span>` : ''}</div><p title="${esc(m.desc || '')}">${esc(m.desc || '')}</p></div></div>
        <div class="mt-ch"><div class="mt-per"><span class="mt-pl">최근 12주</span><em>지금 ${mp}G ${(t => t > 0 ? '<i class="mk-tr up">▲</i>' : t < 0 ? '<i class="mk-tr dn">▼</i>' : '')(Gm.mktTrend(s, id))}</em></div>${priceChart(id, 480, 128, 12, true)}
          <div class="mt-stock" title="마을 상점들이 가진 양 — 적으면 시세가 오름">마을 시장 재고 <span class="bar"><i style="width:${Math.min(100, Math.round(mm / (tg * 1.5) * 100))}%"></i><u style="left:${Math.round(100 / 1.5)}%"></u></span><b>${mm}개</b><small>보통 ${tg}개${mm < tg * 0.5 ? ' · 모자람' : mm > tg * 1.2 ? ' · 넉넉함' : ''}</small></div></div>
        <div class="mt-two">
          <div class="mt-box"><h4>소재 판매 <details class="tr-help mt-q"><summary aria-label="도움말">?</summary><div class="tr-help-b">${shop ? `판매 창구에서 길드 창고의 소재를 마을 시장에 팝니다. 많이 팔수록 마을 재고가 늘어 값이 내려갑니다.${food ? ' 음식 소재는 팔면 요리를 못 만들 수 있습니다.' : ''}` : '판매 창구를 지으면 팔 수 있습니다.'}</div></details><small>창고 ${n} / ${cap}개</small></h4><div class="mt-kv"><span>1개 값</span><b>${Gm.matSellPrice(s, id)}G</b><span>전부 팔면</span><b>${n ? Gm.sellPreview(s, id, n) : 0}G</b></div><div class="mt-btns"><button class="ux-btn" data-sone="${id}" ${n && shop ? '' : 'disabled'}>1개 팔기</button><button class="ux-btn primary" data-sall="${id}" ${n && shop ? '' : 'disabled'}>전부 팔기</button></div></div>
          <div class="mt-box"><h4>소재 매입 <details class="tr-help mt-q"><summary aria-label="도움말">?</summary><div class="tr-help-b">모험가가 주워 온 소재를 이 값에 사들입니다. 모험가는 이 매입가가 시세의 성향 기준(절약 ${Math.round(TH[0] * 100)} · 보통 ${Math.round(TH[1] * 100)} · 낭비 ${Math.round(TH[2] * 100)}%) 이상이면 길드에, 아니면 시장에 팝니다. 애착이 높으면 조금 더 싸게도 넘깁니다. 정하지 않으면 시세를 따라갑니다.</div></details><small>모험가에게서</small></h4><div class="mt-step"><button data-bgold="${id}:-1" title="누르고 있으면 빨리 바뀝니다" ${bp <= 1 ? 'disabled' : ''}>−</button><b>${bp}G</b><button data-bgold="${id}:1" title="누르고 있으면 빨리 바뀝니다" ${bp >= mx ? 'disabled' : ''}>+</button></div>${fixed ? `<div class="mt-auto"><button class="gq-auto" data-bgold="${id}:auto" title="정한 값을 지우고 시세를 따라가게">자동으로</button></div>` : ''}</div>
        </div>
        ${logs.length ? `<button class="mt-logf" data-mtlog="1">최근 매입 ${logs.length}건 · ${mtLog ? '접기 ▾' : '자세히 ▸'}</button>` : ''}<div class="mt-log"${mtLog ? '' : ' hidden'}><b>최근 매입</b>${logs.length ? logs.map(b => `<div><span><em class="mt-src ${b.who === '시장' ? 'mk' : b.who === '상단' ? 'car' : 'adv'}">${b.who}</em>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</span><span class="mt-lq">${b.n}개 · ${Number.isInteger(b.g / b.n) ? `개당 ${b.g / b.n}G` : `모두 ${Math.round(b.g)}G`}</span><span class="mt-lw">${b.w === s.week ? '이번 주' : (s.week - b.w) + '주 전'}</span><span>${fmt(b.g)}G</span></div>`).join('') : '<div><span>아직 없음</span></div>'}</div>`; }
    else R += '<div class="tr-none">소재를 고르세요.</div>';
    return `<div class="bk2 bk-tr bk-mt"><section class="bk-l">${L}</section><section class="bk-r">${R}</div></section></div>`;
  }
  let buyChart = null, buyChartW = 12, mtLog = false;   // mtLog: 2026-11-23 소재 관리 정리안 — 최근 매입 펼침
  function buyHtml() {
    const E = s.cfg.econ, cap = E.storeCap || 30, lo = E.buyRateMin != null ? E.buyRateMin : 0.5, hi = E.buyRateMax != null ? E.buyRateMax : 1.2, TH = E.sellTh || [0.9, 0.85, 0.75];
    const who = ids => ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean), face = a => `<span class="tr-f" style="${faceStyle(a, 34, 180, 17)}"></span>`;
    const known = Object.keys(s.knownMats || {}).filter(id => MATS[id] && GR.indexOf(MATS[id].grade) <= s.grade).sort((a, b) => GR.indexOf(MATS[a].grade) - GR.indexOf(MATS[b].grade));
    const sumH = (id, k) => ((s.sellHist || {})[id] || []).filter(x => x.w > s.week - 4).reduce((t, x) => t + (x[k] || 0), 0);
    const help = `모험가가 매입가와 시장을 비교해 고릅니다. 매입가가 시세의 기준 이상이면 길드에, 아니면 시장에 직접 팝니다 (기준 절약 ${Math.round(TH[0] * 100)} · 보통 ${Math.round(TH[1] * 100)} · 낭비 ${Math.round(TH[2] * 100)}%, 애착이 높으면 조금 싸게도 넘김). 금고가 모자라거나 창고가 가득(${cap}개)이면 시장으로 갑니다.${Gm.carOn(s) ? ' 지난 떠돌이 상단 값이 훨씬 높으면 길드에 맡겨(위탁) 상단에 팝니다.' : ''}`;
    let L = `<div class="tr"><div class="ux-h">소재 매입가 <small>골드로 정함</small><details class="tr-help"><summary title="모험가는 어디에 파나" aria-label="도움말">?</summary><div class="tr-help-b">${help}</div></details></div><div class="mp-list gq-mp">`;   // 2026-11-20 사용자: 설명은 물음표를 누르면
    for (const id of known) { const m = MATS[id], r = Gm.polRate(s, id), g = sumH(id, 'g'), k = sumH(id, 'm');
      L += `<div class="mp-row"><span class="mp-ic" title="창고 ${(s.mats || {})[id] || 0}/${cap}개"><span class="ic sm">${matImg(m)}</span><b>${(s.mats || {})[id] || 0}</b></span><span class="mp-n"><b>${esc(m.name)}</b><small>시세 ${Gm.matPrice(s, id)}G ${trendTag(id)} ${Gm.mktLogOf(s, id).length >= 2 ? `<button class="mp-spk${buyChart === id ? ' on' : ''}" data-bchart="${id}" title="시세 그래프 보기">${priceSpark(id)}</button>` : ''}</small><small class="gq-h">지난 4주 · <b>길드 ${g}</b> · 시장 ${k}${sumH(id, 'c') ? ` · <em class="gq-c">위탁 ${sumH(id, 'c')}</em>` : ''}</small></span><span class="gq-rate">${(() => { const bp = Gm.matBuyPrice(s, id), mx = Gm.buyGoldMax(s, id); return `<button data-bgold="${id}:-5" ${bp <= 1 ? 'disabled' : ''}>−5</button><button data-bgold="${id}:-1" ${bp <= 1 ? 'disabled' : ''}>−</button><b>${fmt(bp)}G</b><button data-bgold="${id}:1" ${bp >= mx ? 'disabled' : ''}>+</button><button data-bgold="${id}:5" ${bp >= mx ? 'disabled' : ''}>+5</button>`; })()}</span><span class="gq-bp">${Gm.buyGoldOf(s, id) != null ? `<button class="gq-auto" data-bgold="${id}:auto" title="정한 값을 지우고 시세를 따라가게">자동으로</button>` : '<small class="gq-am">자동</small>'}</span></div>`;
      if (buyChart === id) L += `<div class="mp-chart"><div class="mp-per">${[4, 12, 24, 48].map(w => `<button class="${buyChartW === w ? 'on' : ''}" data-bper="${w}">${w}주</button>`).join('')}<small>마우스를 올리면 그 주 값</small></div>${priceChart(id, 460, 150, buyChartW)}</div>`; }   // 2026-11-20 사용자: 그래프를 누르면 기간별 시세   /* 2026-11-20 사용자: 매입가를 골드로 */
    if (!known.length) L += '<div class="tr-none">아직 아는 소재가 없습니다.</div>';
    L += `</div></div>`;
    const logs = (s.buyLog || []).slice(0, 8), M = s.month;
    let R = `<div class="tr"><h3>이번 달 매입</h3><div class="sub">모험가가 주워 온 소재는 모험가 것입니다 · 길드는 매입가로 삽니다</div>
      <div class="tr-sum"><div>길드 매입<b class="m">${M.matBuyN || 0}개 · ${fmt(-(M.matBuy || 0))}G</b>돈은 주워 온 모험가에게</div><div>시장으로<b>${M.mktSellN || 0}개</b>모험가가 직접 팖 · 길드 몫 없음</div></div>
      <div class="ux-h">매입 기록 <small>최근 순</small></div>`;
    if (!logs.length) R += '<div class="tr-none">아직 매입한 소재가 없습니다.</div>';
    for (const b of logs) { const m = MATS[b.m], ps = who(b.ids); if (!m) continue;
      R += `<div class="tr-row"><span class="ic">${matImg(m)}</span><span class="fs">${ps.slice(0, 2).map(face).join('')}</span><span><b>${esc(m.name)}</b> ×${b.n}${b.ord ? ' <em class="gq-tag sm">길드 의뢰</em>' : ''}<br><small>${ps.length ? esc(ps[0].name) + (ps.length > 1 ? ' 파티' : '') + '가 주워 옴' : '떠난 모험가'}</small></span><span class="g">${fmt(b.g)}G</span><span class="wk">${b.w === s.week ? '이번 주' : (s.week - b.w) + '주 전'}</span></div>`; }
    R += '<div class="tr-note">산 소재는 길드 창고로 들어가 요리 · 리퀘스트 납품에 쓰고, <b>소재 판매</b> 책갈피에서 팔 수도 있습니다.</div></div>';
    return `<div class="bk2 bk-tr bk-buy"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  function tradeHtml() {   // 2026-11-18 V2 E4-4 (시안 사용자 확인): 매입 기록 + 위탁 보관함 · 위탁품 지금 사들이기
    const E = s.cfg.econ, br = Math.round((E.matBuyRate != null ? E.matBuyRate : 0.7) * 100), cf = E.consignFee != null ? E.consignFee : 0.1;
    const who = ids => ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean), face = a => `<span class="tr-f" style="${faceStyle(a, 34, 180, 17)}"></span>`;
    const cons = s.consign || [], logs = (s.buyLog || []).slice(0, 7), cn = cons.reduce((t, c) => t + c.n, 0), left = (Gm.WPM - s.week % Gm.WPM) % Gm.WPM || Gm.WPM;
    const feeOf = c => Gm.consignFeeOf(s, Gm.matSellPrice(s, c.m) * c.n);   // 2026-11-19: 반올림 · 최소 1G
    // 2026-11-19 V4 2단계 (결정 43): 소재마다 매입(시세 × 50 · 70 · 90%) / 위탁 / 안 받음
    const RO = E.buyRateOpt || [0.5, 0.7, 0.9], cap = E.storeCap || 30, known = Object.keys(s.knownMats || {}).filter(id => MATS[id] && GR.indexOf(MATS[id].grade) <= s.grade).sort((a, b) => GR.indexOf(MATS[a].grade) - GR.indexOf(MATS[b].grade));
    let P = '<div class="tr"><div class="ux-h">소재 처리 <small>귀환 때 소재마다 · 시세는 마을 시장 재고에 따라 움직입니다</small></div><div class="mp-list">';
    for (const id of known) { const m = MATS[id], p = Gm.matPol(s, id), r = Gm.polRate(s, id);
      P += `<div class="mp-row"><span class="ic sm">${matImg(m)}</span><span class="mp-n"><b>${esc(m.name)}</b><small>시세 ${Gm.matPrice(s, id)}G ${trendTag(id)} ${priceSpark(id)} · 창고 ${(s.mats || {})[id] || 0}/${cap}</small></span><span class="mp-seg">${[['buy', '매입'], ['consign', '위탁'], ['none', '안 받음']].map(([k, t]) => `<button class="${p.mode === k ? 'on' : ''}" data-mpol="${id}:${k}">${t}</button>`).join('')}</span><span class="mp-seg r">${p.mode === 'buy' ? RO.map(x => `<button class="${Math.abs(x - r) < 1e-9 ? 'on' : ''}" data-mrate="${id}:${x}" title="매입가 ${Math.floor(Gm.matPrice(s, id) * x + 1e-9)}G">${Math.round(x * 100)}%</button>`).join('') : '<small>' + (p.mode === 'consign' ? `팔리면 수수료 ${Math.round(cf * 100)}%` : '모험가가 직접 팖 · 길드 몫 없음') + '</small>'}</span></div>`; }
    if (!known.length) P += '<div class="tr-none">아직 아는 소재가 없습니다.</div>';
    P += `</div><div class="tr-note"><b>매입</b> = 길드 창고로(요리 · 리퀘스트 납품) · 매입가를 낮추면 돈이 필요한 모험가가 그 의뢰를 덜 맡습니다(50%면 25% 거름). <b>위탁</b> = 길드가 월말에 시세로 대신 팔고 수수료. <b>안 받음</b> = 모험가가 직접 팔아 길드 몫이 없습니다. 창고가 ${cap}개 차면 위탁으로 돌립니다.</div></div>`;
    let L = P + `<div class="tr"><div class="sub">모험가가 주워 온 소재는 모험가 것입니다 · 매입은 소재마다 정한 비율(기본 ${br}%)로 삽니다</div>
      <div class="tr-sum"><div>이번 달 매입<b class="m">${s.month.matBuyN || 0}개 · ${fmt(-(s.month.matBuy || 0))}G</b>돈은 주워 온 모험가에게</div><div>위탁 보관 중<b>${cn}개</b>${cn ? `월말에 팔리면 수수료 +${fmt(cons.reduce((t, c) => t + feeOf(c), 0))}G` : '위탁을 고른 소재 · 창고가 찼거나 금고가 모자랄 때 생깁니다'}</div></div>
      <div class="ux-h">매입 기록 <small>최근 순</small></div>`;
    if (!logs.length) L += '<div class="tr-none">아직 매입한 소재가 없습니다.</div>';
    for (const b of logs) { const m = MATS[b.m], ps = who(b.ids); if (!m) continue;
      L += `<div class="tr-row"><span class="ic">${matImg(m)}</span><span class="fs">${ps.slice(0, 2).map(face).join('')}</span><span><b>${esc(m.name)}</b> ×${b.n}<br><small>${ps.length ? esc(ps[0].name) + (ps.length > 1 ? ' 파티' : '') + '가 주워 옴' : '떠난 모험가'}</small></span><span class="g">${fmt(b.g)}G</span><span class="wk">${b.w === s.week ? '이번 주' : (s.week - b.w) + '주 전'}</span></div>`; }
    L += `<div class="tr-note">산 소재는 길드 창고로 들어가 요리 · 리퀘스트 납품에 쓰고, <b>소재 판매</b> 책갈피에서 판매가 그대로 팔 수 있습니다.</div></div>`;
    let R = `<div class="tr"><h3>위탁 보관함</h3><div class="sub">위탁을 고른 소재 · 창고가 찼거나 금고가 모자라 사지 못한 소재 · 모험가 것으로 맡아 둡니다</div>`;
    if (!cons.length) R += '<div class="tr-none">맡아 둔 소재가 없습니다.<br><small>귀환 때 금고가 매입가보다 적으면 여기에 쌓입니다.</small></div>';
    cons.forEach((c, i) => { const m = MATS[c.m], ps = who(c.ids); if (!m) return; const sale = Gm.matSellPrice(s, c.m) * c.n, fee = feeOf(c), cost = Gm.matBuyPrice(s, c.m) * c.n;
      R += `<div class="tr-row c"><span class="ic">${matImg(m)}</span><span class="fs">${ps.slice(0, 2).map(face).join('')}</span><span><b>${esc(m.name)}</b> ×${c.n}<br><small>${ps.map(a => esc(a.name)).join(' · ') || '떠난 모험가'} 것 · 월말(${left}주 뒤) 판매 시 모험가 ${fmt(sale - fee)}G · 길드 ${fmt(fee)}G</small></span><button class="ux-btn sm" data-cbuy="${i}" ${s.gold < cost ? 'disabled title="금고가 모자랍니다"' : ''}>${fmt(cost)}G에 사들이기</button></div>`; });
    R += `<div class="tr-warn">위탁 소재는 길드 것이 아니라서 요리 · 리퀘스트 납품에 쓸 수 없습니다. 사들이면 창고로 들어옵니다.</div><div class="tr-note">위탁 수수료는 시세의 <b>${Math.round(cf * 100)}%</b>입니다. 매입으로 둔 소재는 금고가 넉넉하면 다음 귀환부터 다시 자동으로 매입합니다.</div></div>`;
    return `<div class="bk2 bk-tr"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  function qFeeHtml(q) {   // 2026-11-17 V2 E5-4: 이 의뢰 수수료 + 실수령 미리 보기 (책 오른쪽 쪽)
    const O = s.cfg.econ.feeOpt || [0.1, 0.15, 0.2], open = Gm.feeOptions(s), base = Gm.questFee(s, { g: q.g }), cur = Gm.questFee(s, q), R = q.reward * (q.x2 ? 2 : 1);
    const one = Gm.econSplit(R, [cur]), three = Gm.econSplit(R, [cur, cur, cur]), K = s.cfg.econ.restK || 0;
    const fb0 = s.cfg.econ.feeBase != null ? s.cfg.econ.feeBase : 0.1, skip = r => Math.min(100, Math.round(Math.max(0, r - fb0) / fb0 * K * 100));   // 2026-11-19: 기본 = feeBase (5%가 첫 칸)
    return `<div class="mk5-q pop"><h4 data-qfeeopen="1" class="fd-h">이 의뢰 수수료<i class="fd-ar">접기 ▾</i></h4><span class="ct-seg"><button data-qfee="${q.id}:base" class="${q.fee == null ? 'on' : ''} df">${GR[q.g]}급 기본 ${Math.round(base * 100)}%</button>${O.map(r => { const ok = open.some(x => Math.abs(x - r) < 1e-9); return `<button data-qfee="${q.id}:${r}" class="${q.fee != null && Math.abs(q.fee - r) < 1e-9 ? 'on' : ''} ${ok ? '' : 'lk'}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒'}${Math.round(r * 100)}%</button>`; }).join('')}</span>
      <div class="pv">혼자 가면 <b>모험가 실수령 ${fmt(one.net[0])}G</b> · 길드 <em>${fmt(one.guild)}G</em> &nbsp;|&nbsp; 3명이면 1인 실수령 ${three.net[2] === three.net[0] ? fmt(three.net[0]) : fmt(three.net[2]) + '~' + fmt(three.net[0])}G</div>
      <div class="nt">${cur > fb0 + 1e-9 ? `돈이 필요한 모험가는 이 의뢰를 ${skip(cur)}% 확률로 거릅니다. 남아서 기한이 지나면 사라집니다.` : cur < fb0 - 1e-9 ? '기본보다 싼 수수료라 모든 모험가가 이 의뢰를 먼저 맡습니다 — 빨리 처리되는 대신 길드 몫이 줄어듭니다.' : `수수료를 낮추면 빨리 처리되고, 올리면 돈이 필요한 모험가가 덜 고릅니다${(t => t ? ` (${t})` : '')(O.filter(r => r > fb0 + 1e-9).map(r => `${Math.round(r * 100)}% → ${skip(r)}% 거름`).join(' · '))}.`} 이미 출발한 의뢰는 출발 때 수수료 그대로입니다.</div></div>`;
  }
  function qDetailHtml(q, fee) {   // fee: 게시판 책 오른쪽 쪽이면 성공 · 실패 줄 끝에 '수수료 ○% 바꾸기' (누르면 수수료 칸이 의뢰 취소 위에 펼쳐짐)
    const T = QT[q.tid] || {}, d = danger(T, q.g), fb = foeBand(q), intel = !!s.built['정보실'], wk = T.weeks || 1;
    let h = `<div class="t1">${gradeImg(q.g, 'sm')}<b>${esc(cleanName(q))}</b>${qlvBadge(q, true)}<span class="ux-tag">${Gm.QTYPE[q.type]}</span><span class="ux-tag">${wk}주</span></div>`;
    if (T.client || T.notice || T.tip) h += `<div class="note">${T.client ? `<b>${esc(T.client)}</b> ` : ''}${esc(T.notice || '')}${T.notice && T.tip ? '<br>' : ''}${esc(T.tip || '')}</div>`;   // 오버 메모(편집기)
    const QL = s.cfg.qlv, LV = q.lv && QL && QL.on && s.qlv ? s.qlv[q.tid] : null, lvM = q.lv && QL ? 1 + QL.foe * (q.lv - 1) : 1;
    if (LV) h += `<div class="ql-box">의뢰 레벨 <b>Lv${q.lv}</b> · ${LV.lv < QL.max ? `성공 <b>${LV.wins} / ${QL.need}</b> → Lv${LV.lv + 1}` : '<b>최고 레벨</b>'}${q.lv > 1 ? ` <small>· Lv1보다 적 +${Math.round(QL.foe * (q.lv - 1) * 100)}% · 보상 +${Math.round(QL.pay * (q.lv - 1) * 100)}% [임시]</small>` : ''}</div>`;
    if (d.n) {
      h += '<div class="sec">출현 몬스터</div><div class="mons">' + (T.enemies || []).map(e => { const m = MONS[e.mon] || {}; return `<div class="mon"><span class="pic"${m.img ? ` style="background-image:url(assets/expedition/${m.img})"` : ''}></span><b>${esc(e.name)}</b> ×${e.count}${e.boss ? ' <span class="ux-tag injured">보스</span>' : ''}<small>${q.fz ? '약 ' : ''}체력 ${Math.round(e.hp * lvM)} · 공격 ${Math.round(e.atk * lvM)}${q.fz ? ' ?' : ''}</small></div>`; }).join('') + '</div>';
      h += `<div class="sec">위험도</div><div class="row">${[1, 2, 3].map(k => SKULL(k <= d.n)).join('')}<span>${GR[q.g]}급 모험가 <b>${d.n}명${d.more ? ' 이상' : ''}</b> 권장${d.more ? ' (장비가 필요할 수 있음)' : ''}</span></div>`;
      h += q.fz && LV ? `<div class="ql-warn">레벨이 막 올라 <b>적 정보가 부정확</b>해요 — 실제는 훨씬 강하거나 약할 수 있음 <small>(앞으로 ${LV.fresh}번)</small></div>` : `<div class="row">${intel ? (fb === 'up' ? '<i class="foe up">▲</i> 이번 무리는 평소보다 <b>강합니다</b>' : fb === 'down' ? '<i class="foe down">▼</i> 이번 무리는 평소보다 <b>약합니다</b>' : '이번 무리는 평소 수준입니다') : '<i class="foe unk">?</i> 정보실이 있으면 이번 무리의 강약을 알 수 있습니다'}</div>`;
    } else h += `<div class="sec">요구 능력치 <small>비전투 의뢰</small></div><div class="row">${q.req.map(k => `<span class="ux-tag">${Gm.STATS[k]} ${Math.round(q.r)}</span>`).join(' ')}</div>`;
    { const bm = Gm.baseMatOf(T), b = bm ? Gm.resBand(s, bm) : null; if (b != null) h += `<div class="row res-row">사냥터 · 채집지 ${resTxt(bm)}${Gm.scoutOn(s, bm) ? '<small class="sc">정찰함</small>' : ''}<small>${b === 0 ? '흔적을 찾기 어렵고 얻는 소재가 절반 · 의뢰 레벨이 오르지 않음' : b === 2 ? (QT[q.tid] && (QT[q.tid].enemies || []).length ? '너무 많아 마을에 피해 · 잡을수록 좋음' : '넉넉함') : '알맞음'}</small></div>`; }   // 2026-11-19 V4 3단계 (결정 44, 숫자 숨김)
    const rw = (T.rewards || []).filter(r => MATS[r.m]);
    h += `<div class="sec">보상</div><div class="rw"><span class="gold big"><i></i>${fmt(q.reward * (q.x2 ? 2 : 1))}G${q.x2 ? ' <em class="qx2">×2</em>' : ''}</span>${rw.map(r => { const m = MATS[r.m], known = !!(s.knownMats || {})[r.m];   // 모르는 소재: 실루엣 + ? (이름은 ???)
      return `<span class="mat ${r.role === '주' ? 'main' : ''}" title="${known ? esc(m.name) : '???'}"><span class="ux-slot${known ? '' : ' unk'}" data-g="${GR.indexOf(m.grade)}">${known || m.icon ? matImg(m) : ''}</span><em>${r.p}%</em></span>`; }).join('')}</div>`;
    const fs = q.fameS != null ? q.fameS : s.cfg.fame.succ[q.g], ff = q.fameF != null ? q.fameF : s.cfg.fame.fail[q.g];   /* 195절 나 (8-4): 신뢰도의 몫을 뺌 */
    { const G = gqOf(q); if (G) { const left = G.end - s.week;   // 2026-11-20 길드 의뢰 카드: 명성 · 신뢰 · 수수료 · 위약금 없음
      h += `<div class="gq-det"><span class="gq-tag">길드 의뢰 ${GQ_NUM[G.kind] || ''}</span> <b>${esc(Gm.gqLabel(G))}</b>${G.kind === 'mat' ? ` · <b>${G.got} / ${G.n}개</b> 모음` : ''}${G.hot ? ' · <em class="gq-hot">바로 맡겨짐</em>' : ''} · 기한 ${left > 0 ? left + '주 남음' : '이번 주 끝'}<br>${esc(GQ_FX[G.kind] || '')} 수수료 · 명성 변화 없이 보상을 그대로 받습니다.</div>`; return h; } }   // 거두기 안내는 아래 버튼 줄에
    h += `<div class="foot"><span>성공 명성 <b class="ux-plus">+${fs}</b></span><span>실패 명성 <b class="ux-minus">−${ff}</b></span>${fee && !Gm.feeOn(s) ? `<span>수수료 <b>${Math.round(Gm.questFee(s, q) * 100)}%</b></span>` : fee ? `<span class="fd-chip${feeOpen ? ' on' : ''}" data-qfeeopen="1" title="이 의뢰만 수수료 바꾸기">수수료 <b>${Math.round(Gm.questFee(s, q) * 100)}%</b>${q.fee == null ? ' 기본' : ''} ${feeOpen ? '▾' : '▸'}</span>` : ''}</div>`;
    return h;
  }
  function showTip(b) {
    const q = s.board.find(x => x.id === qHover), c = b.querySelector(`.qcard[data-q="${qHover}"]`), tip = b.querySelector('#qTip');
    if (!q || !c) { tip.classList.remove('on'); return; }
    const h = qDetailHtml(q);
    tip.innerHTML = h; tip.classList.add('on');
    // 카드 오른쪽, 공간이 없으면 왼쪽
    const bw = b.clientWidth, x = c.offsetLeft + c.offsetWidth + 10, tw = tip.offsetWidth;
    tip.style.left = (x + tw > bw ? c.offsetLeft - tw - 10 : x) + 'px';
    tip.style.top = Math.max(b.scrollTop, Math.min(c.offsetTop - 6, b.scrollTop + b.clientHeight - tip.offsetHeight - 6)) + 'px';   // 보이는 영역 안에 (창이 길어도 아래가 잘리지 않게)
  }
  // ---------- 장부: 수입 · 지출 (지난달 | 이번 달) + 12개월 순이익 그래프 (docs/design/popup_ledger.md) ----------
  // 순이익 = 수입 − 지출(시설 건설비·기타). 관문 1의 "운영 순이익(m.net)"은 건설비를 빼고 계산하므로 따로 둠
  const LG_IN = [['fee', '의뢰 수수료'], ['resale', '소재 판매'], ['consign', '위탁 수수료'], ['car', '상단 판매'], ['meal', '식사 판매'], ['tavern', '놀 거리'], ['reqIn', '리퀘스트 보상'], ['subsidy', '왕국 보조금'], ['royal', '왕국 포상금']];
  const LG_OUT = [['build', '시설 건설비'], ['wage', '품삯'], ['train', '수행'], ['enh', '강화'], ['giftBuy', '선물'], ['matBuy', '소재 매입 (모험가)'], ['scout', '지명 섭외비'], ['cpay', '계약 보수'], ['csup', '계약 지원'], ['order', '길드 의뢰 소재'], ['gq', '길드 의뢰'], ['carBuy', '상단 매입'], ['shop', '음식 소재 (시장 매입)'], ['gift', '장비 선물'], ['prep', '침공 대비 물약'], ['other', '기타']];   // 2026-11-17 V2: 계약 보수 · 지원
  const LG_OPT = { enh: 1, giftBuy: 1, royal: 1, carBuy: 1, car: 1, consign: 1, cpay: 1, csup: 1, order: 1, gq: 1, gift: 1, prep: 1 };   // shop: 식당이 잡화 상인에게서 산 양념 (2026-11-19 결정 38)   // order: 길드 발주 선지급 − 거둔 돈 (2026-11-18 E8-4)
  const LG_EOM = { subsidy: 1 };   // 월말 결산 때 한꺼번에 들어오는 항목 (주점 매출은 2026-11-12부터 매주 술 1잔 단위라 제외)
  const lgIn = m => LG_IN.reduce((t, [k]) => t + (m[k] || 0), 0) + Object.values(m.fac || {}).reduce((t, v) => t + v, 0), lgOut = m => LG_OUT.reduce((t, [k]) => t + (m[k] || 0), 0), lgNet = m => lgIn(m) + lgOut(m);   // 화-19: 시설의 수입도 합계에 (game_core의 net과 같게)
  const gG = v => `${v < 0 ? '−' : ''}${fmt(Math.abs(Math.round(v)))}G`;
  function lgTip(k, m, cur) {   // 줄 오버 내역
    const E = s.cfg.econ, fr = m.feeRate != null ? m.feeRate : Gm.feeRate(s);
    if (k === 'fee') return `성공한 의뢰 <b>${m.success || 0}건</b> · 보상의 ${Math.round(fr * 100)}%`;
    if (k === 'resale') return (E.resaleRate ? `성공한 의뢰 <b>${m.success || 0}건</b> · 보상의 ${Math.round(E.resaleRate * 100)}% · ` : '') + (m.sell ? `판매 창구 <b>${fmt(m.sell)}G</b>` : '판매 없음');
    if (k === 'matBuy' && Gm.gqOn(s)) return m.matBuyN ? `모험가가 주워 온 소재 <b>${m.matBuyN}개</b>를 소재마다 정한 매입가로 매입${m.mktSellN ? ` · 시장으로 ${m.mktSellN}개` : ''}` : '없음';   // 2026-11-20 매입 개편
    if (k === 'matBuy') return m.matBuyN ? `모험가가 주워 온 소재 <b>${m.matBuyN}개</b>를 판매가의 ${Math.round((E.matBuyRate || 0.7) * 100)}%로 매입` : '없음';
    if (k === 'consign') return m.consignN ? `위탁 소재 <b>${m.consignN}개</b> 판매 · 수수료 ${Math.round((E.consignFee || 0.1) * 100)}%` : '없음';
    if (k === 'meal' && m.kTier) { const d = m.dishes || {}, T = m.kTier, ks = Object.keys(d); return (ks.length ? ks.map(n => `${esc(n)} 판매 <b>${d[n]}그릇</b>`).join('<br>') + '<br>' : '') + `<small>기본 ${T[1] || 0} · 간판 ${T[2] || 0} · 고급 ${T[3] || 0}그릇</small>`; }   // 화-33: 계단마다 팔린 그릇 (마감 할인 · 무료 식사 · 버림은 없음)
    if (k === 'meal') { const d = m.dishes || {}, sa = m.dishSale || {}, fr = m.dishFree || {}, wa = m.dishWaste || {}, ks = [...new Set([...Object.keys(d), ...Object.keys(fr), ...Object.keys(wa)])];   // 2026-11-20 사용자: 마감 할인 · 무료 식사 · 버린 그릇도
      if (!ks.length) return m.dishes ? '판매 없음' : '내역 없음 (예전 기록)';
      const one = n => `${esc(n)} 판매 <b>${d[n] || 0}그릇</b>${sa[n] ? ` (마감 할인 ${sa[n]})` : ''}${fr[n] ? ` · 무료 식사 ${fr[n]}` : ''}${wa[n] ? ` · 버림 ${wa[n]}` : ''}`;
      return ks.map(one).join('<br>') + `<br><small>합계 판매 ${Object.values(d).reduce((a, b) => a + b, 0)}그릇 · 마감 할인 ${m.saleN || 0} · 무료 식사 ${m.freeMeal || 0} · 버림 ${m.waste || 0}</small>`; }
    if (k === 'tavern') return `술 <b>${m.drinks || 0}잔</b> · 다트판 <b>${m.darts || 0}판</b>`;   // 2026-11-30 넘김 글 32절: 주점 매출 → 놀 거리 (술 포함) [임시 글]
    if (k === 'subsidy' && E.subsidyMode === 1) { const pc = Math.round((E.subsidyRate != null ? E.subsidyRate : 0.5) * 100), ev = E.subsidyEvery || 6, base = cur ? (s.subHalf || 0) : (m.subsidyBase || 0);   // 2026-11-18 결정 23: 성과 보조금 (4주마다 [임시])
      return cur ? `${ev === 1 ? '월말 결산' : '6 · 12월 말'} 때 들어옵니다 · 지금까지 성공한 의뢰 보상 <b>${fmt(base)}G</b>의 ${pc}%` : (m.subsidy ? `성공한 의뢰 보상 <b>${fmt(base)}G</b>의 ${pc}%` : '지급 달이 아님'); }
    if (k === 'subsidy') { const g = cur ? s.grade : (m.grade != null ? m.grade : s.grade); return `${cur ? '월말 결산 때 들어옵니다 · ' : ''}${GR[g]}급 길드 월 <b>${fmt(E.subsidy[g])}G</b>`; }
    if (k === 'reqIn') { const b = m.reqs || []; return b.length ? b.map(x => `${esc(x.n)} <b>${gG(x.g)}</b>`).join('<br>') : '없음'; }
    if (k === 'enh') return m.enh ? '대장간에서 물건을 강화하는 데 쓴 돈입니다. 붙지 않은 것도 들어갑니다.' : '없음';   // 2026-12-01 화-2 · 강-D (글은 14:38 정해짐)
    if (k === 'giftBuy') return m.giftBuy ? '떠돌이 상단과 먼 나라 상단에서 선물을 사는 데 쓴 돈입니다.' : '없음';   // 2026-12-01 화-6 (글은 16:37 정해짐)
    if (k === 'gift') return m.gift ? '대장간에서 모험가에게 장비를 선물한 값' : '없음';
    if (k === 'order') return m.order ? '길드 의뢰로 들어온 소재 값 (가져온 모험가에게 지급 · 리퀘스트 장 → 길드 의뢰)' : '없음';
    if (k === 'carBuy') return m.carBuy ? `떠돌이 상단에게서 <b>${m.carBuyN || 0}개</b> 삼 (경영 장 → 상단)` : '없음';   // 2026-11-20
    if (k === 'car') return m.car ? `창고 소재 <b>${m.carN || 0}개</b>를 떠돌이 상단에 판매 (경영 장 → 상단)` : '없음';   // 2026-11-20
    if (k === 'gq') return m.gq ? `길드 의뢰로 들어온 소재 <b>${m.gqN || 0}개</b> 값 (맡아 둔 돈에서 가져온 모험가에게 지급 · 리퀘스트 장 → 길드 의뢰)` : '없음';   // 2026-11-20
    if (k === 'shop') return m.shop ? (m.spiceN != null || (Gm.mealOrderOn && Gm.mealOrderOn(s)) ? `식당에 쓸 양념 <b>${m.spiceN || 0}개</b>를 산 값` : '식당이 요리를 만들 때 창고에 없는 흔한 음식 소재를 시장에서 산 값') : '없음';   // 화-33
    if (k === 'cpay') return m.cpay ? '계약 모험가 월 보수 (근무한 주만큼, 월말 지급)' : '없음';
    if (k === 'csup') return m.csup ? '계약 모험가 식사 · 물약 지원 (약정 한도 안 실제 사용액)' : '없음';
    if (k === 'prep') return m.prepN ? `정비 때 물약 <b>${m.prepN}개</b>` : '없음';
    if (k === 'scout') return m.scoutN ? `모험가 <b>${m.scoutN}번</b> 부탁 (거절당해도 나갑니다)` : '없음';
    if (k === 'build') { const b = m.builds || []; return b.length ? b.map(x => `${esc(FAC_LABEL[x.f] || x.f)} <b>${gG(-x.c)}</b>`).join('<br>') : '없음'; }
    if (k === 'other') { const w = m.wd || []; return w.length ? w.map(x => `${x.name ? esc(x.name) : `${GR[x.g]}급 ${QTYPE_[x.type]} 의뢰`} 취소 <b>${gG(-x.cost)}</b>`).join('<br>') : '없음'; }
    return '';
  }
  const QTYPE_ = Gm.QTYPE;
  let lgTips = [];
  function gradeBoxHtml() {   // 경영 장 오른쪽 아래: 길드 승급 조건 (2026-11-16)
    if (!Gm.mainView) return ''; const m = Gm.mainView(s);
    if (m.grade > 0) return `<div class="lg-grade"><div class="ux-h">길드 승급 <small>${GR[m.grade]}급</small></div><p class="gd-none">다음 승급 조건은 준비 중입니다.</p></div>`;
    const N = Gm.mainNeed ? Gm.mainNeed(s) : { need: m.need, done: m.doneN, by: 'req' }, ok1 = N.done >= N.need, ok2 = m.state === 'done';   // 화-25
    const st2 = m.state === 'none' ? '리퀘스트를 다 들어주면 메인 퀘스트가 옵니다' : m.state === 'offer' ? '<b class="go">리퀘스트 장에서 받을 수 있습니다</b>' : m.state === 'set' ? `<b class="go">침공까지 ${m.left}주</b>` : m.state === 'cool' ? `${m.cool}주 뒤 다시 도전` : '달성';
    return `<div class="lg-grade"><div class="ux-h">길드 승급 <small>${GR[m.grade]}급 → ${GR[m.grade + 1]}급</small></div>
      <div class="gd-row ${ok1 ? 'ok' : ''}"><i>${ok1 ? '✔' : '1'}</i><span>${N.by === 'boss' ? `보스 ${N.need}을 해내기` : `리퀘스트 ${N.need}번 들어주기`}</span><b>${Math.min(N.done, N.need)} / ${N.need}</b><em class="gd-bar"><u style="width:${Math.min(100, Math.round(N.done / N.need * 100))}%"></u></em></div>
      <div class="gd-row ${ok2 ? 'ok' : ''} ${ok1 ? '' : 'wait'}"><i>${ok2 ? '✔' : '2'}</i><span>메인 퀘스트 「다리를 지켜라」 달성</span><b></b><em class="gd-st">${st2}</em></div>
      <p class="gd-rw">승급하면: ${fmt(m.gold)}G · 명성 +${m.fame} · 모험가 관리소 해금 · ${GR[m.grade + 1]}급 의뢰</p></div>`;
  }
  let lgSel = null;   // 2026-11-20 사용자: 왼쪽 항목을 누르면 오른쪽에 상세, 요약(12개월 그래프 · 승급)은 버튼으로
  function lgAdvHtml(m) {   // 2026-11-24 개선 1 (사용자 18:09 「리포트에 모험가의 성장 요소를 보여 주기」): 지난달 결산 때 적은 모험가 성장
    const R = m && m.advs ? m.advs.map(x => Object.assign({ a: s.advs.find(b => b.id === x.id) }, x)).filter(x => x.a) : null;
    if (R && R.length && Gm.GON && Gm.GON(s)) return la7Html(m, R);   // 159절 (42-494 ~ 42-496): ?v7=1의 판(성장 켜짐)은 길드 오각형 그래프 + 리나의 보고 세 줄 · 지난달 기록이 없으면 아래(예전 글) 그대로
    let h = `<section class="lg-chart lg-adv"><div class="ux-h">${m ? Gm.dateLabel(m.week != null ? m.week - 1 : s.week - 1).replace(/ \d+주$/, '').replace(/^\d+년차 /, '') + ' ' : ''}모험가 <small>지난 결산 때의 한 달</small></div>`;
    if (!R || !R.length) return h + '<p class="muted">첫 결산 뒤에 보입니다.</p></section>';
    const lvN = R.filter(x => x.lv > x.lv0).length, gN = R.filter(x => x.g > x.g0).length, nN = R.filter(x => x.nw).length, dN = R.reduce((t, x) => t + Math.max(0, x.done), 0);
    h += `<div class="la-sum"><span>레벨 업 <b>${lvN}</b>명</span><span>승급 <b>${gN}</b>명</span><span>새 얼굴 <b>${nN}</b>명</span><span>성공한 원정 <b>${dN}</b>건</span></div><div class="la-list">`;
    R.sort((x, y) => (y.g - y.g0) - (x.g - x.g0) || (y.lv - y.lv0) - (x.lv - x.lv0) || y.done - x.done);
    for (const x of R) { const a = x.a, up = x.st.map((v, i) => [v, i]).filter(t => t[0] > 0).sort((p, q) => q[0] - p[0]).slice(0, 2);
      h += `<div class="la-r"><span class="ux-face" style="${faceStyle(a, 34, 178, 17)}"></span><span class="nm"><b>${esc(a.name)}</b><em>${esc(a.cls)}${x.nw ? ' · <i class="nw">새 얼굴</i>' : ''}</em></span>`
        + `<span class="lv ${x.lv > x.lv0 ? 'up' : ''}">${x.lv > x.lv0 ? `Lv ${x.lv0} → <b>${x.lv}</b>` : `Lv ${x.lv}`}</span>${x.g > x.g0 ? `<span class="gu">${GR[x.g]}급 승급</span>` : '<span class="gu off"></span>'}`
        + `<span class="la-dn">원정 <b>${Math.max(0, x.done)}</b>건</span><span class="st">${up.map(([v, i]) => `${STAT_NM[i]} <b>+${v}</b>`).join(' · ') || '—'}</span></div>`; }
    return h + '</div></section>';
  }
  /* ===== 159절 (결정 42-494 ~ 42-496 · 묶음 02 · 시안 v7_1218/src/V7_1221_ledger_adv_v2.html): 장부 「모험가 보기」의 오른쪽 장 =====
     값은 시안과 같은 1920 화면 px — .la7은 쪽(.bk-r · 책 px 856, 116 = 화면 1050.72, 177.72)의 왼쪽 위를 화면의 (0, 0)으로 옮기고 zoom 1/1.12(136절과 같은 셈) */
  const LA7_C = ['#c0453a', '#3d8b4a', '#3a6fb0', '#8a5ab0', '#c98a2e'];   // 명부 「길드의 발달 방향」과 같은 빛
  function la7Pick(R) {   // 보고 세 줄에 누구를 [출발값 · 묶음 02 5절의 가정]
    const ord = x => s.advs.indexOf(x.a), up = x => x.st.reduce((t, v) => t + Math.max(0, v), 0), alive = R.filter(x => x.a.alive).sort((x, y) => ord(x) - ord(y)), used = new Set(), out = [];
    const best = alive.filter(x => up(x) > 0).sort((x, y) => up(y) - up(x) || ord(x) - ord(y))[0];
    if (best) { used.add(best.a.id); const t2 = best.st.map((v, i) => [v, i]).filter(t => t[0] > 0).sort((p, q) => q[0] - p[0] || p[1] - q[1]).slice(0, 2); out.push({ k: 'k', tag: '최고 성장', x: best, why: t2.map(([v, i]) => `${STAT_NM[i]} +${v}`).join(' · ') }); }
    const prN = a => { const L = a.stage === 1 ? Gm.CLASS2 : a.stage === 2 && !a.fin ? Gm.CLASS3.filter(c => c.from === a.cls) : []; let n = null; for (const c of L) { const d = Object.keys(c.req).reduce((t, k) => t + Math.max(0, c.req[k] - Math.round(a.stats[k])), 0); if (n == null || d < n) n = d; } return n; };
    const nt = [x => ptsOf(x.a) > 0 ? `나눌 점수 ${ptsOf(x.a)}` : null, x => { const n = prN(x.a); return n != null && n > 0 && n <= 5 ? `전직까지 ${n}` : null; }, x => x.nw ? '새 얼굴' : null, x => { const V = Gm.potView ? Gm.potView(s, x.a) : null; if (!V) return null; const J = x.a.joined || 0, L = V.at.map((w, i) => [w, i]).filter(p => p[0] != null && p[0] > J && s.week - p[0] <= 4).sort((p, q) => q[0] - p[0] || p[1] - q[1])[0];   /* 179절 라: 지난 4주 안에 새로 열린 적성 · 성장형(더 새것) [임시 글] */
      const ty = V.tw != null && s.week - V.tw <= 4 ? V.tw : null; return L && (ty == null || L[0] >= ty) ? `${STAT_NM[L[1]]} ${V.apt[L[1]]}를 알게 됨` : ty != null ? `${V.type}으로 드러남` : null; }];
    for (const f of nt) { const x = alive.find(y => !used.has(y.a.id) && f(y)); if (x) { used.add(x.a.id); out.push({ k: 't', tag: '주목', x, why: f(x) }); break; } }
    const zero = x => !(Gm.growOf && Gm.growOf(s, x.a, 4).sum.some(v => v > 0));
    const st = alive.find(y => !used.has(y.a.id) && zero(y));
    if (st) { const a = st.a, why = (a.state === 'injured' || (a.injuredAt != null && a.injuredAt > s.week - 4)) ? '부상' : (a.idle === 'noq' && a.idleW != null && a.idleW > s.week - 4) ? '맞는 의뢰 없음' : Math.max(0, st.done) === 0 ? '원정 0건' : '';
      out.push({ k: 'r', tag: '성장 정체', x: st, why, red: true }); }
    return out.map(o => Object.assign(o, { g: up(o.x) }));
  }
  function la7Html(m, R) {
    const mon = Gm.dateLabel(m.week != null ? m.week - 1 : s.week - 1).replace(/ \d+주$/, '').replace(/^\d+년차 /, '');
    const lvN = R.filter(x => x.lv > x.lv0).length, gN = R.filter(x => x.g > x.g0).length, nN = R.filter(x => x.nw).length, dN = R.reduce((t, x) => t + Math.max(0, x.done), 0);
    const sv = x => (x.a.m0 && x.a.m0.st ? x.a.m0.st : x.a.stats.map(v => Math.round(v)));   // 결산 때의 능력치 = 결산이 적는 a.m0.st(달 초 값 · game_core 3724) · 없으면 지금 값[출발값]
    const tot = [0, 0, 0, 0, 0], up = [0, 0, 0, 0, 0]; for (const x of R) for (let i = 0; i < 5; i++) { tot[i] += sv(x)[i] || 0; up[i] += x.st[i] || 0; }
    const prev = tot.map((v, i) => Math.max(0, v - up[i])), M = Math.max(10, Math.ceil(Math.max(...tot) * 1.15 / 10) * 10);   // 지난달 = 합계 − 이달 오른 값(음수면 0) · 축 끝 = 가장 큰 합계 × 1.15를 10 단위로 올림[출발값]
    const CX = 1365, CY = 478, RAD = 118, P = (i, f) => { const t = (-90 + 72 * i) * Math.PI / 180; return [CX + RAD * f * Math.cos(t), CY + RAD * f * Math.sin(t)]; }, pts = F => [0, 1, 2, 3, 4].map(i => P(i, F(i)).map(v => v.toFixed(1)).join(',')).join(' ');
    const ring = (f, w, fill) => `<polygon points="${pts(() => f)}" fill="${fill || 'none'}" stroke="#cdb994" stroke-width="${w}"/>`;
    let g = ring(1, 1.3, 'rgba(255,250,240,.75)') + ring(.75, .8) + ring(.5, .8) + ring(.25, .8) + [0, 1, 2, 3, 4].map(i => { const [x, y] = P(i, 1); return `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#cdb994" stroke-width=".8"/>`; }).join('');
    g += `<polygon points="${pts(i => tot[i] / M)}" fill="#c8553a" stroke="#9a3b26" stroke-width="2" stroke-linejoin="round"/><polygon points="${pts(i => prev[i] / M)}" fill="#ecdcbc" stroke="#8a6f4f" stroke-width="1.4" stroke-linejoin="round"/>`;
    g += ring(.75, .8) + ring(.5, .8) + ring(.25, .8) + [0, 1, 2, 3, 4].map(i => { const [x, y] = P(i, prev[i] / M); return `<line x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#cdb994" stroke-width=".8"/>`; }).join('');   // 눈금 선은 덮은 도형 위에 다시
    g += [0, 1, 2, 3, 4].map(i => { const [x, y] = P(i, tot[i] / M); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${LA7_C[i]}" stroke="#fffaf0" stroke-width="1.2"/>`; }).join('');
    const upT = i => up[i] > 0 ? `<i class="u">+${up[i]}</i>` : `<i class="z">±0</i>`, nmT = i => `<span><b style="color:${LA7_C[i]}">${STAT_NM[i]}</b> <em>${tot[i]}</em>`;
    const VL = [`<div class="vl" style="top:334px;left:1365px;transform:translateX(-50%);text-align:center">${nmT(0)}${upT(0).replace('<i class="', '<i class="in ')}</span></div>`,
      `<div class="vl" style="top:422px;left:1493px">${nmT(1)}</span>${upT(1)}</div>`, `<div class="vl" style="top:569px;left:1448px">${nmT(2)}</span>${upT(2)}</div>`,
      `<div class="vl r" style="top:569px;right:638px">${nmT(3)}</span>${upT(3)}</div>`, `<div class="vl r" style="top:422px;right:683px">${nmT(4)}</span>${upT(4)}</div>`].join('');
    const rows = la7Pick(R).map(o => `<div class="rw"><span class="tag ${o.k}">${o.tag}</span><span class="ux-face" style="${faceStyle(o.x.a, 40, 208, 20)}"></span><div class="nm"><b class="lk" data-lgadv="${o.x.a.id}">${esc(o.x.a.name)}</b><i${o.red ? ' class="why"' : ''}>${esc(o.why || '')}</i></div><em class="${o.g > 0 ? 'u' : 'z'}">${o.g > 0 ? '+' + o.g : '0'}</em></div>`).join('');
    return `<section class="lg-chart lg-adv la7-host"><div class="la7"><div class="la7-hd"><b>${mon} 모험가</b><span>지난 결산 때의 한 달</span></div>`
      + `<div class="la7-sm"><span>레벨 업 <b>${lvN}</b>명</span><span>승급 <b>${gN}</b>명</span><span>새 얼굴 <b>${nN}</b>명</span><span>성공한 원정 <b>${dN}</b>건</span></div>`
      + `<svg class="la7-g" width="1920" height="1080" viewBox="0 0 1920 1080">${g}</svg>${VL}${rows ? `<div class="la7-rp">${rows}</div>` : ''}</div></section>`;
  }
  function ledgerHtml() {
    const cur = s.month, prev = s.lastMonth; lgTips = [];
    const tipId = html => { lgTips.push(html); return lgTips.length - 1; };
    const cell = (k, m, isCur) => {
      if (!m) return '<td class="n muted">—</td>';
      const v = m[k] || 0, eom = isCur && LG_EOM[k] && !v;
      return `<td class="n ${eom ? 'eom' : v < 0 ? 'neg' : ''}" data-lt="${tipId(lgTip(k, m, isCur))}">${eom ? '월말' : v ? gG(v) : '0G'}</td>`;
    };
    let h = `<div class="lg-book"><table class="lg"><colgroup><col><col class="c"><col class="c"></colgroup>
      <tr class="hd"><th><button class="lg-sum-btn${lgSel ? '' : ' on'}" data-lgk="">요약 보기</button><button class="lg-sum-btn${lgSel === '@adv' ? ' on' : ''}" data-lgk="@adv">모험가 보기</button></th><th class="n">지난달</th><th class="n">이번 달</th></tr>
      <tr class="sec in"><th colspan="3">수입</th></tr>`;
    const subOn = s.cfg.econ.subsidyMode !== 1 || (s.cfg.econ.subsidyRate || 0) > 0;   // 2026-11-27 V6 1단위: 보조금 비율이 0이면 늘 보이는 줄에서 뺌 (받은 달이 있을 때만 보임)
    const lgShow = k => ['fee', 'meal'].includes(k) || (k === 'subsidy' && subOn) || (prev && prev[k]) || cur[k];   // 2026-11-23 책 정리: 두 달 모두 0G인 줄은 숨김 (핵심 수입 3줄은 늘 보임)   // 2026-11-17: 쓸 때만 보이는 줄 (위탁 · 계약 · 침공 물약) — 장부가 책 한 쪽을 넘지 않게
    for (const [k, n] of LG_IN) if (lgShow(k)) { h += `<tr class="lg-k${lgSel === k ? ' on' : ''}" data-lgk="${k}"><td>${n}</td>${cell(k, prev, false)}${cell(k, cur, true)}</tr>`;
      if (k === 'meal') for (const F of (Gm.FAC || [])) { const v = m => ((m && m.fac) || {})[F.id] || 0; if (v(prev) || v(cur)) h += `<tr class="lg-k"><td>${esc(F.name)}</td><td class="n">${prev ? gG(v(prev)) : '—'}</td><td class="n">${gG(v(cur))}</td></tr>`; }   // 화-19: 시설마다 한 줄 (s.month.fac)
      { const tn = m => m ? (m.townN || 0) - (m.innN || 0) : 0, tg = m => m ? (m.townGold || 0) - (m.innGold || 0) : 0;   // 5-5: 여관을 뺀 마을 가게 (townGold는 여관을 넣은 합)
        if (k === 'meal' && (tn(prev) > 0 || tn(cur) > 0)) { const tw = m => tn(m) > 0 ? `${tn(m)}번 · ${fmt(tg(m))}G` : '—'; h += `<tr class="lg-inn"><td>마을 가게에 놓친 돈</td><td class="n">${tw(prev)}</td><td class="n">${tw(cur)}</td></tr>`; } }   // 합계에 넣지 않음
      if (k === 'meal' && ((prev && prev.innN) || cur.innN)) { const inn = m => m && m.innN ? `${m.innN}명 · ${fmt(m.innGold || 0)}G` : '—'; h += `<tr class="lg-inn"><td>여관에 놓친 돈</td><td class="n">${inn(prev)}</td><td class="n">${inn(cur)}</td></tr>`; } }   // 2026-12-01 화-13: 길드의 수입이 아니므로 합계에 넣지 않음
    if ((prev && prev.cust) || cur.cust) { const cu = m => m && m.cust && m.cust.came ? `${m.cust.came} · ${m.cust.served} · ${fmt(Math.round(m.cust.gold))}G` : '—'; h += `<tr class="lg-inn"><td>마을 손님 (온 명 · 받은 명 · 낸 돈) <em class="tmp">[임시 글]</em></td><td class="n">${cu(prev)}</td><td class="n">${cu(cur)}</td></tr>`; }   // 화-32: 낸 돈은 식당 · 시설의 줄에 이미 들어 있어 합계에 넣지 않음
    h += `<tr class="sum in"><td>수입 합계</td><td class="n">${prev ? gG(lgIn(prev)) : '—'}</td><td class="n">${gG(lgIn(cur))}</td></tr>
      <tr class="sec out"><th colspan="3">지출</th></tr>`;
    for (const [k, n0] of LG_OUT) { const n = k === 'shop' && Gm.mealOrderOn && Gm.mealOrderOn(s) ? '양념' : n0; if (lgShow(k)) h += `<tr class="lg-k${lgSel === k ? ' on' : ''}" data-lgk="${k}"><td>${n}</td>${cell(k, prev, false)}${cell(k, cur, true)}</tr>`; }   // 화-33: 식당 개편에서는 「양념」
    h += `<tr class="sum out"><td>지출 합계</td><td class="n neg">${prev ? gG(lgOut(prev)) : '—'}</td><td class="n neg">${gG(lgOut(cur))}</td></tr>
      <tr class="tot"><td>순이익</td><td class="n ${prev && lgNet(prev) < 0 ? 'neg' : 'pos'}">${prev ? gG(lgNet(prev)) : '—'}</td><td class="n ${lgNet(cur) < 0 ? 'neg' : 'pos'}">${gG(lgNet(cur))}</td></tr></table>`;
    if (prev && Gm.FAC) {   // 화-21: 지난달 시설마다 한 줄 (손님 수는 m.facN이 오면)
      const W = prev.wages || [], rows = [];
      for (const F of Gm.FAC) { const S0 = (s.fac || {})[F.id], w = W.find(x => x.fac === F.id), g = (prev.fac || {})[F.id] || 0, n = (prev.facN || {})[F.id];
        if (w || g) rows.push(`<b>${esc(F.name)}</b>: ${n != null ? `손님 ${n}명 · ` : ''}+${fmt(g)}G · 품삯 −${w ? w.g : 0}G`); else if (S0 && S0.own) rows.push(`<b>${esc(F.name)}</b>: 창고 — 품삯 없음`); }
      { const cb = (prev.cust || {}).by || {}; if (Object.keys(cb).length) rows.push(`<b>마을 손님</b>: ${[['kitchen', '식당']].concat(Gm.FAC.map(F => [F.id, F.name])).filter(([id]) => cb[id]).map(([id, nm]) => `${esc(nm)} ${cb[id]}명`).join(' · ')} <em class="tmp">[임시 글]</em>`); }   // 화-32: 시설마다 마을 손님 수
      if (rows.length) h += `<div class="lg-fac"><div class="lg-fh">지난달 시설의 결산</div>${rows.map(r => `<div>${r}</div>`).join('')}</div>`;
    }
    // 그래프: 최근 12개월 순이익 (건설비 포함). 0 기준선 위 = 이익, 아래 = 손해
    const hist = s.history.slice(-12);
    if (lgSel === '@adv') h += lgAdvHtml(prev);   // 2026-11-24 개선 1: 지난달 모험가의 성장
    else if (lgSel) {   // 항목 상세 (오른쪽 쪽)
      const nm = ([...LG_IN, ...LG_OUT].find(x => x[0] === lgSel) || [, lgSel])[1], isIn = LG_IN.some(x => x[0] === lgSel), rows = hist.map(m => [m, m[lgSel] || 0]), mx = Math.max(1, ...rows.map(r => Math.abs(r[1])), Math.abs(cur[lgSel] || 0));
      h += `<section class="lg-chart lg-det"><div class="ux-h">${esc(nm)} <small>${isIn ? '수입' : '지출'}</small></div>`
        + `<div class="ld-two"><div class="ld-box"><b>이번 달</b><em class="${(cur[lgSel] || 0) < 0 ? 'neg' : ''}">${gG(cur[lgSel] || 0)}</em><div class="ld-tx">${lgTip(lgSel, cur, true)}</div></div>`
        + `<div class="ld-box"><b>지난달</b><em class="${prev && (prev[lgSel] || 0) < 0 ? 'neg' : ''}">${prev ? gG(prev[lgSel] || 0) : '—'}</em><div class="ld-tx">${prev ? lgTip(lgSel, prev, false) : '아직 지난달 기록이 없습니다'}</div></div></div>`
        + (rows.length ? `<div class="ux-h" style="margin-top:10px">최근 ${rows.length}개월</div><div class="ld-hist">${rows.map(([m, v]) => `<div class="ld-r"><span>${Gm.dateLabel(m.week - 1).replace(/ \d+주$/, '').replace(/^\d+년차 /, '')}</span><i><u class="${v < 0 ? 'neg' : ''}" style="width:${Math.round(Math.abs(v) / mx * 100)}%"></u></i><b>${gG(v)}</b></div>`).join('')}</div>` : '')
        + '</section>';
    } else if (hist.length) {
      const nets = hist.map(lgNet), avg = nets.reduce((a, b) => a + b, 0) / nets.length, succ = hist.reduce((t, m) => t + m.success, 0), qn = hist.reduce((t, m) => t + m.quests, 0);
      const up = Math.max(0, ...nets), dn = Math.max(0, ...nets.map(v => -v)), pad = 18, span = Math.max(1, up + dn), zero = pad + up / span * (100 - pad * 2);   // 위아래 18%는 금액 글자 자리
      h += `<section class="lg-chart"><div class="ux-h">최근 ${hist.length}개월 순이익 <small>평균 ${gG(avg)} · 의뢰 성공률 ${qn ? Math.round(succ / qn * 100) : 0}%</small></div><div class="lg-bars" style="--z:${zero}%">`;
      hist.forEach((m, i) => {
        const v = nets[i], hgt = Math.abs(v) / span * (100 - pad * 2), lbl = Gm.dateLabel(m.week - 1).replace(/ \d+주$/, '').replace(/^\d+년차 /, ''), bld = (m.build || 0) < 0;
        const tip = `<b>${Gm.dateLabel(m.week - 1).replace(/ \d+주$/, '')}</b><br>수입 ${gG(lgIn(m))} · 지출 ${gG(lgOut(m))}<br>순이익 <b>${gG(v)}</b>${bld ? `<br>⚒ ${(m.builds || []).map(x => FAC_LABEL[x.f] || x.f).join(', ')} 건설` : ''}`;
        h += `<div class="lb" data-lt="${tipId(tip)}"><span class="col"><b class="zl" style="top:${zero}%"></b><i class="${v < 0 ? 'neg' : ''}" style="${v < 0 ? `top:${zero}%` : `bottom:${100 - zero}%`};height:${hgt}%"></i><em class="${v < 0 ? 'neg' : ''}" style="${v < 0 ? `top:calc(${zero + hgt}% + 3px)` : `bottom:calc(${100 - zero + hgt}% + 3px)`}">${fmt(Math.round(v))}</em>${bld ? `<b class="bd" style="top:${v < 0 ? zero : zero - hgt}%" title="건설">⚒</b>` : ''}</span><span class="mo">${lbl}</span></div>`;
      });
      h += '</div>' + gradeBoxHtml() + '</section>';
    } else h += '<section class="lg-chart"><p class="muted">첫 결산은 다음 달 초에 나옵니다.</p>' + gradeBoxHtml() + '</section>';
    return h + '</div><div class="qtip lgtip" id="lgTip"></div>';
  }
  function ledgerTipBind(b) {
    b.onmouseover = e => { const c = e.target.closest('[data-lt]'), tip = b.querySelector('#lgTip'); if (!c || !tip) return; const html = lgTips[+c.dataset.lt]; if (!html) return;
      tip.innerHTML = html; tip.classList.add('on'); const br = b.getBoundingClientRect(), r = c.getBoundingClientRect(), k = br.width / b.offsetWidth || 1;
      let x = (r.left - br.left) / k + b.scrollLeft, y = (r.bottom - br.top) / k + b.scrollTop + 6; if (x + tip.offsetWidth > b.clientWidth - 8) x = b.clientWidth - tip.offsetWidth - 8;
      if (y + tip.offsetHeight > b.scrollTop + b.clientHeight - 8) y = (r.top - br.top) / k + b.scrollTop - tip.offsetHeight - 6; tip.style.left = x + 'px'; tip.style.top = y + 'px'; };
    b.onmouseout = e => { const c = e.target.closest('[data-lt]'); if (!c || c.contains(e.relatedTarget)) return; const t = b.querySelector('#lgTip'); if (t) t.classList.remove('on'); };
  }
  // ---------- 모험가 목록·상세창 (M3-4) ----------
  const STAGE = ['', '1차', '2차', '3차'];
  function radar(a, size) { // 능력치 오각형: 바탕(진한 색)과 장비 포함 최종치(옅은 테두리)
    const S = size || 260, c = S / 2, R = S * 0.38, ang = i => -Math.PI / 2 + i * 2 * Math.PI / 5;
    const pt = (i, v) => `${(c + Math.cos(ang(i)) * R * Math.min(1, v / 100)).toFixed(1)},${(c + Math.sin(ang(i)) * R * Math.min(1, v / 100)).toFixed(1)}`;
    let g = '';
    for (const lv of [25, 50, 75, 100]) g += `<polygon points="${[0, 1, 2, 3, 4].map(i => pt(i, lv)).join(' ')}" fill="none" stroke="rgba(90,58,34,${lv === 100 ? .45 : .15})"/>`;
    for (let i = 0; i < 5; i++) g += `<line x1="${c}" y1="${c}" x2="${pt(i, 100).split(',')[0]}" y2="${pt(i, 100).split(',')[1]}" stroke="rgba(90,58,34,.15)"/>`;
    g += `<polygon points="${[0, 1, 2, 3, 4].map(i => pt(i, Gm.finalStat(s, a, i))).join(' ')}" fill="rgba(232,180,74,.18)" stroke="#e8b44a" stroke-width="2" stroke-dasharray="5 4"/>`;
    g += `<polygon points="${[0, 1, 2, 3, 4].map(i => pt(i, a.stats[i])).join(' ')}" fill="rgba(90,120,184,.35)" stroke="#3f5f9a" stroke-width="2.5"/>`;
    for (let i = 0; i < 5; i++) { const [x, y] = pt(i, 122).split(','); g += `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="17" font-weight="700" fill="${(a.line || [a.core]).includes(i) ? '#8a4b10' : '#3b2a1e'}">${Gm.STATS[i]} ${Math.round(a.stats[i])}</text>`; }
    return `<svg viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" role="img" aria-label="능력치 오각형">${g}</svg>`;
  }
  function skillName(k) {
    if (k && k.extra) return { name: k.name || '꿰뚫기', eff: '방어를 무시하는 일격 · 칠 차례마다 20% · 마력 20 [임시 글]', form: '더한 스킬' };   // 화-30: 비전서로 얻은 스킬
    const sk = root.GAME_DATA.skills || [];
    const hit = sk.find(x => x.line === Gm.STATS[k.line] && x.class.replace(/ \(.*\)$/, '') === k.form);
    return hit ? { name: hit.name, eff: hit.effect, form: k.form } : { name: '?', eff: '', form: k.form };
  }
  // 스킬 아이콘: 1차·2차 30종은 계열별 순서대로 skill_<계열>_<n>.png. 3차는 아직 없어 그 계열 1차 아이콘을 씀
  const SK_LINE = ['str', 'agi', 'int', 'spi', 'dex'], SK_ICON = {};
  (function () { const sk = (root.GAME_DATA || {}).skills || [], cnt = [0, 0, 0, 0, 0];
    for (const x of sk) { const li = Gm.STATS.indexOf(x.line); if (li < 0 || !/^[12]차/.test(x.stage)) continue; SK_ICON[x.name] = `skill_${SK_LINE[li]}_${cnt[li]++}.png`; } })();
  function skillIcon(k) { if (k && k.extra) return 'skill_dex_1.png'; return SK_ICON[skillName(k).name] || `skill_${SK_LINE[k.line]}_0.png`; }   // 화-30: 더한 스킬의 그림 [임시]

  // 115절 나-1 (skill2,on 1): 스킬 스물 · 칸 둘의 그림 — 새 그림이 없어 있는 것을 빌림 · sk_<id>.png가 들어오면 그것을 먼저 씀 [글 모두 임시]
  const SK2ON_ = () => !!(Gm.SK2ON && s && Gm.SK2ON(s));
  const sk2Img = id => `<img src="assets/icons/sk_${id}.png" onerror="this.onerror=null;this.src='assets/icons/${Gm.sk2Icon(id)}.png'" alt="">`;
  const sk2Src = k => k === 'born' ? '올 때부터' : k === 'env' ? '길드에서' : (Gm.SK2_SRC || {})[k] || '';
  const SK2_CNT = { S: '토벌 · 탐사', A: '사냥·채집 · 조사', U: '호위·구호', P: '훈련 시설 5번 · 수행' };
  function sk2One(id, small) { const D = Gm.SK2D[id]; return `<span style="display:inline-flex;align-items:center;gap:5px"><span class="ux-slot skslot" style="width:${small ? 22 : 30}px;height:${small ? 22 : 30}px">${sk2Img(id)}</span><span><b>${esc(D.n)}</b> <small style="color:#7a5c3c">${Gm.SK2_TN[D.t]}</small>${small ? '' : `<br><small>${esc(D.e)}</small>`}</span></span>`; }
  function sk2Card(a) {   // 모험가 카드(명부 · 책): 칸 둘 + 아래 짧은 줄 — 찬 칸은 갈래 · 효과 · 어디서 · 빈 칸은 「이대로면」과 붙는 길의 네 셈(가장 많은 것이 밝음)
    Gm.sk2Ensure(s, a); const K = a.sk2 || [], C = Gm.SK2C(s), N = C.slots || 2, LV = C.envLv || 3;
    let row = '', info = '';
    for (let i = 0; i < N; i++) { const k = K[i];
      if (!k) { row += `<span class="sk empty"><span class="ux-slot skslot empty" data-ph=""></span><em>${a.lv >= LV ? '다음 레벨에' : `Lv ${LV}에 익힘`}</em></span>`; continue; }
      const D = Gm.SK2D[k.id]; row += `<span class="sk" title="${esc(D.n)} — ${Gm.SK2_TN[D.t]} · ${esc(D.e)} · ${sk2Src(k.src)}"><span class="ux-slot skslot" data-line="${a.core}">${sk2Img(k.id)}</span><em>${esc(D.n)}</em></span>`;
      info += `<div><b>${esc(D.n)}</b> <span style="color:#7a5c3c">${Gm.SK2_TN[D.t]} · ${sk2Src(k.src)}</span> — ${esc(D.e)}</div>`; }
    if (K.length < N) { const nx = Gm.skillNext(s, a); if (nx) { const own = new Set(K.map(k => Gm.SK2D[k.id].t));
      info += `<div style="margin-top:2px">${a.lv >= LV ? '다음 레벨에' : `Lv ${LV}에`} 익힘 · 이대로면: <b>${nx.zero ? '남은 것 가운데 하나' : esc(Gm.SK2D[nx.id].n)}</b></div><div style="color:#7a5c3c">${['S', 'A', 'U', 'P'].map(t => own.has(t) ? `<span style="opacity:.45">${Gm.SK2_TN[t]} — 가짐</span>` : `<span style="${!nx.zero && t === nx.t ? 'color:#3d6b2c;font-weight:bold' : ''}">${Gm.SK2_TN[t]} ${SK2_CNT[t]} ${nx.cnt[t]}</span>`).join(' · ')}</div>`; } }
    row += `<div class="sk2-info" style="flex:1;min-width:0;align-self:center;font-size:11px;line-height:1.35;color:#5a3c22;text-align:left">${info}</div>`;   /* 책의 자리는 그대로 — 칸 다섯이던 줄의 남는 오른쪽에 */
    return { row, info: '', n: K.length, N };
  }
  function skillTipHtml(a, k) {
    if (k && k.extra) { const n = skillName(k); return `<div class="sk-tip"><b>${esc(n.name)}</b> <small>더한 스킬 · 비전서로 익힘</small><p>${esc(n.eff)}</p></div>`; }   // 화-30   // 장착 스킬 오버 창: 이름 · 계열·직업 · 효과 · 전직하면 바뀌는 모습
    const n = skillName(k), evo = [];
    const list = a.stage === 1 ? Gm.CLASS2 : a.stage === 2 && !a.fin ? Gm.CLASS3.filter(c => c.from === a.cls) : [];
    const disc = s.discovered || {}; let hid = 0;   // 아직 모르는 직업은 이름을 숨김 (전직 탭과 같은 규칙)
    for (const c of list) if (c.line.includes(k.line)) { if (!disc[c.name]) { hid++; continue; } const m = skillName({ line: k.line, form: c.name }); if (m.name !== '?') evo.push(`<span class="ev"><img src="assets/icons/${skillIcon({ line: k.line, form: c.name })}" alt="">${c.name} → <b>${m.name}</b></span>`); }
    if (hid) evo.push(`<span class="ev unk"><i>?</i>아직 모르는 직업</span>`);
    return `<div class="t1"><span class="ux-slot skslot" data-line="${k.line}" style="width:44px;height:44px"><img src="assets/icons/${skillIcon(k)}" alt=""></span><div><b>${n.name}</b><div class="ux-muted" style="font-size:13px">${Gm.STATS[k.line]} 계열 · ${n.form}</div></div></div>
      <div class="row" style="margin-top:8px">${n.eff}</div>
      <div class="row ux-muted">${Gm.STATS[k.line]} ${Math.round(Gm.finalStat(s, a, k.line))}</div>
      ${evo.length ? `<div class="sec">진화</div><div class="evs">${evo.join('')}</div>` : a.stage >= 3 || a.fin ? '<div class="row ux-muted">최종 형태</div>' : ''}`;
  }
  function advStateHtml(a) { return a.state === 'quest' ? `<span class="st quest">의뢰 중 ${a.until - s.week > 0 ? (a.until - s.week) + "주" : "· 이번 주 귀환"}</span>` : a.state === 'town' ? '<span class="st town">길드에 있음</span>' : a.state === 'injured' ? `<span class="st away">${a.until - s.week > 0 ? `부상 회복 ${a.until - s.week}주` : '부상 · 이번 주 회복'}</span>` : '<span class="st away">마을 밖</span>'; }
  // ---------- 모험가 팝업 (시안: 머리 / 장비 · 능력치 · 전투 수치 / 아래 탭) ----------
  const CLS_KEY = ['warrior', 'archer', 'mage', 'cleric', 'rogue'];
  const FACE_AT = { warrior_m: [132, 118], warrior_f: [161, 121], archer_m: [148, 110], archer_f: [152, 119], mage_m: [145, 137], mage_f: [158, 142], cleric_m: [128, 116], cleric_f: [143, 125], rogue_m: [132, 122], rogue_f: [147, 128] };   // 상세 창(104×120) 얼굴 위치 [x, y, 확대]
  const FACE_LIST = { warrior_m: [141, 132, 0.5], warrior_f: [166, 128, 0.5], archer_m: [148, 102, 0.5], archer_f: [155, 129, 0.5], mage_m: [147, 152, 0.5], mage_f: [158, 140, 0.5], cleric_m: [128, 116, 0.5], cleric_f: [145, 115, 0.5], rogue_m: [132, 130, 0.5], rogue_f: [147, 125, 0.5] };   // 목록 원형(44px)
  const FACE_SMALL = { warrior_m: [138, 129, 0.5], warrior_f: [164, 130, 0.5], archer_m: [150, 104, 0.5], archer_f: [152, 119, 0.5], mage_m: [147, 144, 0.5], mage_f: [158, 141, 0.5], cleric_m: [124, 119, 0.5], cleric_f: [144, 121, 0.5], rogue_m: [136, 128, 0.5], rogue_f: [147, 127, 0.5] };   // 작은 목록 원형(40px)
  function faceStyle(a, box, h, cy) {   // 로비 SD 정면 그림(높이 470)에서 얼굴 부분을 잘라 보여 줌
    const k = CLS_KEY[a.core] + '_' + (a.id % 2 ? 'm' : 'f'), TB = box >= 100 ? FACE_AT : box >= 40 ? FACE_LIST : FACE_SMALL, f = TB[k] || FACE_AT[k] || [128, 150], z = h / 470 * (f[2] || 1);   // f = [얼굴 x, 얼굴 y, 확대(생략하면 1)]
    return `background-image:url(assets/chr/chr_${k}_front.png);background-size:auto ${Math.round(h * (f[2] || 1))}px;background-position:${Math.round(box / 2 - f[0] * z)}px ${Math.round(cy - f[1] * z)}px`;
  }
  // ---------- 설정 창: 소리 · 월말 장부 · 화면 효과 · 저장 ----------
  let optArm = null;   // 책 설정 장: 덮어쓰기 확인 중인 칸 ('s2' 등)
  function optsHtml() {
    const o = root.Snd ? root.Snd.opt : { bgm: .6, mute: false, fx: true }, sw = (k, on, tx) => `<button class="ux-btn op-sw ${on ? 'on' : ''}" data-ocmd="${k}">${tx[on ? 0 : 1]}</button>`;
    if (document.getElementById('pop').classList.contains('book')) {   // 책: 왼쪽 = 소리 · 화면 / 오른쪽 = 게임(지금 슬롯 · 저장 · 불러오기) (2026-11-13)
      const SL = hooks.slots ? hooks.slots() : { cur: 1, list: [] }, stamp = ts => { const d = new Date(ts); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
      const L = `<div class="ux-h">소리</div><div class="op-sec">
          ${[['master', '전체 음량', ''], ['bgm', '배경음악', ''], ['sfx', '효과음', '효과음은 준비 중']].map(([k, n, sm]) => { const v = Math.round((o[k] == null ? (k === 'sfx' ? 0.8 : 1) : o[k]) * 100); return `<div class="op-row"><span class="op-nm">${n}${sm ? ` <small>${sm}</small>` : ''}</span><input type="range" class="op-rg" data-ovol="${k}" min="0" max="100" value="${v}" style="--v:${v}%"><b data-ovv="${k}">${v}%</b></div>`; }).join('')}
          <div class="op-row"><span class="op-nm">음소거</span>${sw('mute', o.mute, ['켜짐', '꺼짐'])}</div></div>
        <div class="ux-h">화면</div><div class="op-sec">
          <div class="op-row"><span class="op-nm">화면 효과 <small>별가루 · 낙엽 · 쪽지 흔들림</small></span>${sw('fx', o.fx, ['켜짐', '꺼짐'])}</div>
          <div class="op-row"><span class="op-nm">월말 장부 자동 표시</span>${sw('report', UI.autoReport, ['켜짐', '꺼짐'])}</div></div>`;
      const card = (i, k) => { const n = k + 1, cur = n === SL.cur, arm = optArm === 's' + n;
        const info = !i ? '<div class="op-empty">빈 칸</div>' : i.bad ? '<div class="op-empty">읽을 수 없는 저장</div>'
          : `<div class="op-i1"><b>${i.date}</b><span>${i.grade}급 · ${fmt(i.gold)}G · 모험가 ${i.advs}명</span></div><div class="op-i2">저장 ${i.ts ? stamp(i.ts) : '—'}</div>`;
        return `<div class="op-slot ${cur ? 'cur' : ''} ${i ? '' : 'empty'}"><div class="op-sh"><b>${n}번 슬롯</b>${cur ? '<em>지금 쓰는 칸</em>' : ''}</div>${info}
          <div class="op-sb"><button class="ux-btn sm ${cur ? 'primary' : ''} ${arm ? 'danger' : ''}" data-ocmd="saveto" data-n="${n}">${arm ? '한 번 더 누르면 덮어씀' : '여기에 저장'}</button>${i && !i.bad ? `<button class="ux-btn sm" data-ocmd="loadn" data-n="${n}">불러오기</button>` : ''}</div></div>`; };
      const R = `<div class="ux-h">저장 슬롯 <small>${SL.list.filter(Boolean).length} / ${SL.list.length}칸</small></div><div class="op-slots">${SL.list.map(card).join('')}</div>
        <p class="op-note">게임은 매달 초에 "지금 쓰는 칸"에 자동 저장됩니다. 다른 칸에 저장하거나 불러오면 그 칸이 지금 쓰는 칸이 됩니다.</p>`;
      return `<div class="bk2 bk-opt"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
    }
    return `<div class="op-wrap">
      <div class="op-sec"><h3>소리</h3>
        <div class="op-row"><span class="op-nm">배경음악 음량</span><input type="range" class="op-rg" id="opBgm" min="0" max="100" value="${Math.round(o.bgm * 100)}"><b id="opBgmV">${Math.round(o.bgm * 100)}%</b></div>
        <div class="op-row"><span class="op-nm">음소거</span>${sw('mute', o.mute, ['켜짐', '꺼짐'])}</div>
      </div>
      <div class="op-sec"><h3>화면</h3>
        <div class="op-row"><span class="op-nm">화면 효과 (별가루 · 낙엽 · 쪽지 흔들림)</span>${sw('fx', o.fx, ['켜짐', '꺼짐'])}</div>
        <div class="op-row"><span class="op-nm">월말 장부 자동 표시</span>${sw('report', UI.autoReport, ['켜짐', '꺼짐'])}</div>
      </div>
      <div class="op-sec"><h3>게임</h3>
        <div class="op-row op-btns"><button class="ux-btn" data-ocmd="save">저장하기</button><button class="ux-btn" data-ocmd="load">불러오기</button></div>
      </div></div>`;
  }
  document.addEventListener('input', e => { const k = popup === 'opts' && e.target.dataset && e.target.dataset.ovol; if (k) { const v = +e.target.value; if (root.Snd) root.Snd.set(k, v / 100); e.target.style.setProperty('--v', v + '%'); const o = q(`[data-ovv="${k}"]`); if (o) o.textContent = v + '%'; return; }   // 책: 전체 · 배경음악 · 효과음
    if (popup !== 'opts' || e.target.id !== 'opBgm') return; const v = +e.target.value; if (root.Snd) root.Snd.set('bgm', v / 100); q('#opBgmV').textContent = v + '%'; e.target.style.setProperty('--v', v + '%'); });
  document.addEventListener('click', e => {
    if (popup !== 'opts') return; const t = e.target.closest('[data-ocmd]'); if (!t) return; const c = t.dataset.ocmd, S = root.Snd;
    if (c === 'mute' || c === 'fx') S.set(c, !S.opt[c]);
    else if (c === 'report') { UI.autoReport = !UI.autoReport; S.set('report', UI.autoReport); const r = q('#mReport'); if (r) { r.querySelector('i').textContent = UI.autoReport ? '켬' : '끔'; r.classList.toggle('off', !UI.autoReport); } }
    else if (c === 'save') { hooks.save(); toast('게임을 저장했습니다.', 'info'); }
    else if (c === 'saveto') { const n = +t.dataset.n, SL = hooks.slots(), i = SL.list[n - 1];
      if (i && n !== SL.cur && optArm !== 's' + n) { optArm = 's' + n; renderPopup(); return; }   // 다른 칸 덮어쓰기는 두 번 눌러 확인
      optArm = null; hooks.saveTo(n); toast(`${n}번 슬롯에 저장했습니다.`, 'info'); }
    else if (c === 'loadn') { optArm = null; UI.close(); hooks.loadSlot(+t.dataset.n); return; }
    else if (c === 'load') { UI.close(); hooks.load(); }
    renderPopup();
  });
  const stOf = a => a.state === 'quest' || a.state === 'train' ? 'quest' : a.state === 'town' ? 'town' : a.state === 'injured' ? 'injured' : 'away';   /* 113절: 수행에 나간 사람(train)은 원정과 같은 자리에 */
  const ST_SHORT = { quest: '의뢰 중', town: '길드', injured: '부상', away: '마을 밖' };   // 2026-11-16 명부 줄은 짧게 (한 줄에 들어가게)
  const ST_TXT = { quest: '의뢰 중', town: '길드에 있음', injured: '부상 회복', away: '마을 밖' };
  const stTag = a => { if (trV7() && a.train) return `<span class="ux-tag quest">● ${trDo(a)} · ${trWk(a).replace('에 끝남', '')} 귀환</span>`;   /* 209절 바-5 */ const k = stOf(a), w = Math.max(0, a.until - s.week); return `<span class="ux-tag ${k}">● ${k === 'injured' && !w ? '부상' : ST_TXT[k]}${k === 'quest' ? (w ? ' ' + w + '주' : ' · 이번 주 귀환') : k === 'injured' ? (w ? ' ' + w + '주' : ' · 이번 주 회복') : ''}</span>`; };   // 2026-11-12: 남은 0주 → "이번 주 귀환"
  const ITEMS_ = ((root.GAME_DATA || {}).content || {}).items || [];
  const gearItem = (type, g) => ITEMS_.find(i => i.kind === 'gear' && i.gtype === type && i.grade === GR[g]) || null;
  const bkBack = (sub, t) => `<i class="bk-earmk" hidden data-ear="sub:${sub}" data-to="${t}"></i>`;   /* 134절 다-2: 「← 명부로」 단추 → 접힌 모서리 「뒤로 가기 · 명부로」 */   // 2026-11-23 책: 들어간 화면에서 되돌아가는 단추 (탭 대신)
  let advView = 'detail';   // 책 모험가 장 오른쪽 쪽: 'detail'(명부) | 'career'(경력 책갈피) | 'contract'(계약 제안 책갈피, 2026-11-17 V2)
  let ctDraft = null;   // 계약 제안 양식 { aid, weeks, rate, pay, sup } — 다른 모험가를 고르면 기본값으로
  let advTab = 'skill';   // 아래 탭: 'skill'(기본) | 'path' | 'trait' | 'career' — 항상 하나가 펼쳐져 있음
  let advAnimFor = null;   // 능력치 칸이 차오르는 움직임: 다른 모험가를 고르거나 팝업을 처음 열 때만
  let advFlip = false;     // 책: 붙인 쪽지를 바꾸면 새 쪽지가 위에서 넘어오는 움직임 (0.25초)
  // 책 펼침 (2026-11-13 시안): 왼쪽 쪽 = 모험가 명부 / 오른쪽 쪽 = 고른 모험가 상세 (아래 스킬·전직·성향·경력 = 붙인 쪽지 묶음)
  // ---- 칭호 · 배고픔 · 피로 (2026-11-13 화면 반영): 규칙은 아직 없음 (docs/design/titles_v1.md, adv_condition_v1.md 결정 대기)
  //      → 지금은 모두 기본값: 칭호 = 기본 칭호 "신입" · 배고픔 = 배부름 · 피로 = 활기. 규칙이 들어오면 a.titles / a.title / a.hunger / a.fatigue 를 채우면 됨 ----
  const TITLE_CAT = [   // [이름(4자 이하), 얻는 조건, 효과 문구] — docs/design/titles_v1.md 4장 견본
    ['첫걸음', '첫 의뢰 성공', '주 능력치 +1'], ['괴력', '토벌 의뢰 5회 성공', '힘 +3'], ['신속', '사냥·채집 의뢰 5회 성공', '민첩 +3'],
    ['박식', '조사 의뢰 5회 성공', '지력 +3'], ['수호', '호위·구호 의뢰 5회 성공', '정신 +3'], ['손재주', '탐사 의뢰 5회 성공', '기교 +3'],
    ['불굴', '부상에서 1번 회복', '정신 +2 · 힘 +1'], ['개근', '의뢰 성공 30회', '모든 능력치 +1'], ['단골', '애착 "동반자"', '주 능력치 +2'],
    ['터줏대감', '애착 "마을의 수호자"', '모든 능력치 +2'], ['각성', '2차 전직', '주 능력치 +2'], ['우승자', '대회 우승', '주 능력치 +2 · 모두 +1']];
  const sampleTitles = a => (a.titles || []).slice();   // 달성한 칭호 번호 목록 (규칙 구현 전에는 비어 있음)
  const sampleOn = a => (a.title != null ? a.title : -1);   // 붙인 칭호 (-1 = 안 붙임 → 기본 칭호 "신입")
  const ttlName = on => on >= 0 ? TITLE_CAT[on][0] : '신입';
  const ATT_NAME = ['방랑자', '새내기', '동반자', '토박이'];   // 2026-11-13 결정: 화면(ui.js)은 새 이름. game_core ATTACH_TITLE(기록 문장 등)은 칭호 구현 때 변경
  const TRAIT_TXT = {   // 성향 행동 문장 (책: 머리 성향 칸에 마우스를 올리면 보임 / 기존 팝업: 성향 쪽지)
    risk: ['승산이 확실한 의뢰만 고르고, 조금만 다쳐도 물약을 꺼냅니다.', '자기 실력에 맞는 의뢰를 고르고, 위험하면 물러설 줄 압니다.', '실력보다 높은 의뢰에도 겁 없이 뛰어들고, 쓰러지기 직전까지 버팁니다.'],
    spend: ['돈을 아껴 식사는 자주 거르고, 장비는 넉넉히 모인 뒤에야 삽니다.', '먹을 땐 먹고, 필요한 만큼만 씁니다.', '번 돈은 바로 쓰는 편이라 식당 단골이고, 물약도 가득 챙깁니다.'],
    social: ['웬만해선 혼자 떠나고, 정말 어려운 의뢰에만 동료를 찾습니다.', '버거운 의뢰라 싶으면 동료를 모읍니다.', '쉬운 의뢰에도 함께 갈 동료부터 찾습니다.']
  };
  const condLv = v => (v >= 70 ? 2 : v >= 40 ? 1 : 0);
  const sampleCond = a => ({ food: condLv(a.hunger || 0), tired: condLv(a.fatigue || 0) });   // 배고픔 0 배부름 · 1 출출 · 2 굶주림 / 피로 0 활기 · 1 피곤 · 2 지침 (0~100, 규칙 구현 전에는 0)
  const ICON = {
    ok: '<svg viewBox="0 0 20 20"><path d="M4 16 C4 8 9 3 17 3 C17 11 12 16 4 16 Z" fill="#6e9f44" stroke="#4a6f2a" stroke-width="1.2"/><path d="M5 15 L13 7" stroke="#4a6f2a" stroke-width="1.2"/></svg>',
    hurt: '<svg viewBox="0 0 20 20"><g transform="rotate(-35 10 10)"><rect x="2" y="6.5" width="16" height="7" rx="3" fill="#e9b9a4" stroke="#a8321f" stroke-width="1.2"/><rect x="7.5" y="7.5" width="5" height="5" fill="#fff4ea" stroke="#a8321f" stroke-width=".8"/></g></svg>',
    food: ['<svg viewBox="0 0 20 20"><path d="M3 12 C3 7 7 5 10 5 C13 5 17 7 17 12 L17 14 L3 14 Z" fill="#d9a35a" stroke="#7a4a1e" stroke-width="1.2"/><path d="M7 8 L8 11 M10 7.5 L10.5 11 M13 8 L12.5 11" stroke="#7a4a1e" stroke-width="1"/></svg>',
      '<svg viewBox="0 0 20 20"><path d="M3 12 C3 7 7 5 10 5 L10 14 L3 14 Z" fill="#d9a35a" stroke="#7a4a1e" stroke-width="1.2"/><path d="M10 5 L9 7 L10.5 9 L9 11 L10.5 13 L10 14" fill="none" stroke="#7a4a1e" stroke-width="1"/></svg>',
      '<svg viewBox="0 0 20 20"><circle cx="6" cy="13" r="1.8" fill="#c48a44"/><circle cx="10.5" cy="14" r="1.3" fill="#c48a44"/><circle cx="14" cy="12.5" r="1.6" fill="#c48a44"/><circle cx="9" cy="10.5" r="1" fill="#c48a44"/></svg>'],
    tired: ['<svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="4" fill="#f0b43a" stroke="#a8721a" stroke-width="1"/><g stroke="#a8721a" stroke-width="1.4" stroke-linecap="round"><path d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"/></g></svg>',
      '<svg viewBox="0 0 20 20"><path d="M13 3.5 A7 7 0 1 0 16.5 13 A5.5 5.5 0 0 1 13 3.5 Z" fill="#c9b37a" stroke="#7a6a3a" stroke-width="1.1"/></svg>',
      '<svg viewBox="0 0 20 20"><path d="M11 4.5 A6.5 6.5 0 1 0 14.5 13.5 A5 5 0 0 1 11 4.5 Z" fill="#8a7aa8" stroke="#4e4270" stroke-width="1.1"/><text x="13" y="8" font-size="7" font-weight="700" fill="#4e4270">z</text><text x="16" y="5" font-size="5" font-weight="700" fill="#4e4270">z</text></svg>'] };
  const FOOD_N = ['배부름', '출출함', '굶주림'], TIRED_N = ['활기', '피곤함', '지침'];
  ICON.meat = '<svg viewBox="0 0 20 20"><path d="M12.5 3.5 C16.5 3.5 17.5 8 15 10.5 L10 15.5 C8 17.5 4.5 15.5 5.5 12.5 L9 6.5 C10 4.5 11 3.5 12.5 3.5 Z" fill="#c0603a" stroke="#6e2e16" stroke-width="1.2"/><path d="M6 14 L3 17 M3 15.5 a1.3 1.3 0 1 0 1.5 1.5" stroke="#eadfc8" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  ICON.moon = ICON.tired[2];
  // 2026-11-13: Gemini로 만든 상태 아이콘 4개 (assets/ui/status/, 게임 아이콘 화풍)
  const stImg = (f, t) => `<img src="assets/ui/status/st_${f}.png" alt="${t}">`;
  ICON.ok = stImg('health_ok', '건강'); ICON.hurt = stImg('health_hurt', '부상'); ICON.meat = stImg('hunger', '배고픔'); ICON.moon = stImg('fatigue', '피로');
  // 2026-11-23 책 정보 줄이기 (사용자 A안): 건강 · 배고픔 · 피로 = 아이콘 3개 묶음, 글자는 마우스를 올리면 말풍선(#condTip). 나쁜 상태만 붉은 테
  const condIcons = a => { const c = sampleCond(a), hurt = stOf(a) === 'injured';
    const tip = `<b>건강</b> : ${hurt ? '<em>부상</em>' : '좋음'} · <b>허기</b> : ${c.food ? `<em>${FOOD_N[c.food]}</em>` : FOOD_N[0]} · <b>피로</b> : ${c.tired ? `<em>${TIRED_N[c.tired]}</em>` : TIRED_N[0]}`;   // 사용자 18:2x: 「배고픔 배고픔」 대신 「허기 : 배고픔」 꼴
    return `<span class="cond" data-ctip="${esc(tip)}"><i class="ci${hurt ? ' bad' : ''}">${hurt ? ICON.hurt : ICON.ok}</i><i class="ci lv${c.food}${c.food ? ' bad' : ''}">${ICON.meat}</i><i class="ci lv${c.tired}${c.tired ? ' bad' : ''}">${ICON.moon}</i></span>`; };
  { let tipEl = null;   // 컨디션 말풍선: 책 목록이 스크롤 영역이라 잘리지 않게 stage.ui 위에 하나만 띄움
    document.addEventListener('mouseover', e => { const c = e.target.closest && e.target.closest('.bk-av .cond[data-ctip]');
      if (!c) { if (tipEl) tipEl.hidden = true; return; }
      if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'condTip'; stage.ui.appendChild(tipEl); }
      tipEl.innerHTML = c.dataset.ctip; tipEl.hidden = false;
      const k = stage.ui.getBoundingClientRect().width / 1920 || 1, u = stage.ui.getBoundingClientRect(), r = c.getBoundingClientRect();
      tipEl.style.left = ((r.left + r.width / 2 - u.left) / k - tipEl.offsetWidth / 2) + 'px'; tipEl.style.top = ((r.bottom - u.top) / k + 8) + 'px'; }); }
  const ATT_NEXT = ['', '경험치 +10%', '길드의 값을 1G 싸게 느낍니다', '부탁 하나를 꺼냅니다', '매주 소재 1개 · 후배를 따라갑니다'];   // 화-26 [임시 글]
  const attNextTxt = a => { if (!Gm.attachInfo) return ''; const I = Gm.attachInfo(a); return I.next && I.nextAt != null ? `다음 칸: ${I.next}(${I.nextAt}) — ${ATT_NEXT[I.step + 1] || ''}` : '모든 칸을 넘었습니다'; };
  const attMini = a => { if (!Gm.attachInfo) return '';   // 화-26: 다섯 칸의 눈금(20 · 40 · 60 · 80 · 100) · 넘은 칸의 이름
    const I = Gm.attachInfo(a), T = Gm.ASTEP ? Gm.ASTEP() : [20, 40, 60, 80, 100], v = Math.max(0, Math.min(100, a.attach || 0));
    return `<span class="attm a5" title="애착 ${Math.round(v)}${I.name ? ' · ' + I.name : ''}
${attNextTxt(a)} [임시 글]"><em>${I.name || '방랑자'}</em><i class="trk"><i style="width:${v}%"></i>${T.slice(0, 4).map(x => `<b style="left:${x}%"></b>`).join('')}</i></span>`; };
  // 책 펼침 (2026-11-13 시안): 왼쪽 쪽 = 모험가 명부 / 오른쪽 쪽 = 고른 모험가 상세 (아래 스킬·전직·성향·경력·칭호 = 붙인 쪽지 묶음)

  // ---------- 계약 모험가 화면 (경제 개편 V2 E2-3 · E2-5, 시안 docs/design/mockups/economy_v2/ · 결정 14 · 16 · 17) ----------
  const relIcons = a => (a.attach >= 65 ? '<i class="ri ct" title="지역 기여 (애착 65 이상 · 마을 인구 +2)">기</i>' : '') + (a.home || a.attach >= 100 ? '<i class="ri hm" title="상주 (애착 100 또는 창립 멤버 · 늘 마을에 있음)">⌂</i>' : '');   // 이름 옆 작은 표 (쓸 때만)
  function contractBox(a) {
    const c = a.contract; if (!c) return '';
    const left = Math.max(0, c.end - s.week + 1), used = Gm.cCallsLeft ? (s.cfg.contract.callMax - Gm.cCallsLeft(s, a)) : 0;
    return `<div class="ct-box"><b>계약 모험가</b> · ${c.start + 1}주 ~ ${c.end + 1}주 (남은 ${left}주) · 계약 수수료 ${Math.round(c.rate * 100)}% · 월 보수 ${c.pay}G · 지원 한도 ${c.sup}G · 지명 4주에 ${s.cfg.contract.callMax}번 중 ${used}번 사용${c.next ? ` · <b>다음 계약 ${c.next.weeks}주 정해짐</b>` : ''}</div>`;
  }
  // ---------- 2026-12-01 화-4: 선물을 건네는 창 (넘김 글 「유키 · 화면」 5장 · 「선물」 명세 6장) ----------
  //   미리 보이는 값은 giftShown(좋아하는 선물이 알려지기 전에는 두 배를 감춤) — giftAmount는 부르지 않음
  let gfSel = null, gfLast = null;
  // ---------- 2026-12-01 화-27 ~ 화-29: 수행 · 고비의 점수 · 승급 시험 — 규칙(61절)이 오기 전에는 가짜 값 [임시] (명세 2-1 · 2-2 · 8장의 이름) ----------
  const ptsOf = a => Math.max(0, Math.floor((a && a.pts) || 0));
  const ptsNeedN = () => s ? s.advs.filter(a => a.alive && ptsOf(a) > 0).length : 0;   // 5-83 가 · 라(결정 42-198): 「모험가」의 빨간 숫자를 세는 곳(한 줄) — 아직 정하지 않은 점수가 있는 사람(원정 중 포함) · 정해 둔 몫(a.ptsHeld)은 규칙이 a.pts에서 곧 빼므로 셈에서 빠짐
  const heldOf = a => (a && a.ptsHeld) || null;   // 5-83 라 (개발 102절): 원정 · 수행 · 부상 중에 정해 둔 몫 [5] — 돌아오는 박자에 규칙이 능력치에 더함
  const heldTxt = a => { const H = heldOf(a); return H ? H.map((n, i) => n ? `${STAT_NM[i]} +${n}` : '').filter(Boolean).join(' · ') : ''; };
  const mPend = () => Gm.milePending(s);   // 61절
  UI.mPend = mPend;
  const STAT_USE = ['체력 · 치우기', '치명타 · 채집', '마력 · 조사', '회복 · 구호', '공격 속도 · 함정과 상자'];   // 5-9의 [임시 글]
  let ptDraft = null; const PT_WHY = { nopts: '나눌 점수가 없습니다', over: '남은 점수보다 많습니다', cap: '능력치의 끝을 넘습니다', away: '길드에 있을 때만 나눌 수 있습니다', bad: '나누지 못했습니다' };   // [임시 글]   // { aid, v: [5], sure }
  function ptsPage(a) {   // 화-28: 고비의 점수 나누기
    if (!ptDraft || ptDraft.aid !== a.id) ptDraft = { aid: a.id, v: [0, 0, 0, 0, 0], sure: false };
    const P = ptsOf(a), used = ptDraft.v.reduce((x, y) => x + y, 0), left = P - used, capS = (s.cfg.growth || {}).statCap || 100, away = a.state !== 'town', HD = heldOf(a) || [0, 0, 0, 0, 0];   // 5-83 라: 길드 밖이어도 정할 수 있음(정해 둠) · 한도는 지금 값 + 정해 둔 몫
    const HO = hgOn();   // 살리기 화-1 (6-3): hand,on 1일 때만 오른쪽 칸 「이 사람이 가면」 · 글 — 0이면 지금 그대로
    let h = `<div class="gf-pg pt-pg${HO ? ' hg-on' : ''}"><div class="gf-who"><span class="face" style="${faceStyle(a, 64, 335, 32)}"></span><span><b>${esc(a.name)}</b> Lv ${a.lv} ${STAGE[a.stage]} ${esc(a.cls)}<br>${HO ? '레벨이 오를 때마다 받은 점수를 능력치에 나눕니다.' : '고비에서 받은 점수를 능력치에 나눕니다.'} <em class="tmp">[임시 글]</em></span></div>`;
    h += `<div class="pt-left"><span>나눌 점수 <b>${P}</b></span><span>남은 점수 <b class="${left ? '' : 'z'}">${left}</b></span>${P ? `<button class="ux-btn sm pt-all" data-ptall="1" ${left > 0 ? '' : 'disabled'}>주 능력에 모두</button>` : ''}</div>`;
    if (heldOf(a)) h += `<div class="pt-held"><b>정해 둠</b> · ${heldTxt(a)} — 돌아오면 오릅니다 <em class="tmp">[임시 글]</em></div>`;   // 5-83 라 2: 정해 둔 값(남은 점수와 가름)   // 살리기 화-2 ②: 남은 점수를 모두 주 능력에 (− / + 로 하나씩은 그대로)
    if (!P) return h + `<p class="muted gf-none">지금 나눌 점수가 없습니다. ${HO ? `레벨이 오르면 ${hgCfg().lvPts || 3}점을 받습니다.` : '레벨이 고비(3 · 6 · 9 …)에 닿으면 점수를 받습니다.'} <em class="tmp">[임시 글]</em></p></div>`;
    h += '<div class="pt-rows">';
    for (let i = 0; i < 5; i++) { const cur = Math.round(a.stats[i] || 0), n = ptDraft.v[i], hd = HD[i] || 0, mx = Math.floor(capS - (a.stats[i] || 0) - hd);
      h += `<div class="pt-row ${i === a.core ? 'core' : ''}"><span class="nm"><b>${STAT_NM[i]}</b>${i === a.core ? '<em class="pt-core">주력</em>' : ''}<small>${STAT_USE[i]} <em class="tmp">[임시 글]</em></small></span>
        <span class="v">${cur}${hd ? `<i class="pt-hd" title="정해 둠 — 돌아오면 오릅니다 [임시 글]">+${hd}</i>` : ''}${n ? ` → <b>${cur + hd + n}</b>` : ''}</span><span class="bt"><button data-ptv="${i}:-1" ${n <= 0 ? 'disabled' : ''}>−</button><b>${n ? '+' + n : '0'}</b><button data-ptv="${i}:1" ${left <= 0 || n >= mx ? 'disabled' : ''}>+</button></span></div>`; }
    h += '</div>';
    if (HO) h += hgEst(a);
    h += `<div class="pt-go"><button class="ux-btn" data-ptx="1">남겨 두고 닫기</button><span class="pt-sure">되돌릴 수 없습니다${away ? ' · <b>돌아오면 오릅니다</b>' : ''} <em class="tmp">[임시 글]</em></span><button class="ux-btn primary" data-ptok="1" ${used ? '' : 'disabled'}>정하기 (${used}점)</button></div>`;   // 살리기 화-2 ③: 「한 번 더」를 없앰 — 「정하기」 한 번에 들어감 · 작은 글은 남김   // 5-83 라 1: 원정 중이면 누르기 전에 「돌아오면 오릅니다」
    return h + '</div>';
  }
  // ---------- 살리기 화-1 (docs/design/살리기_실험_2026-12-08.md 6-3 · 시안 6-2의 (가) + 고침 셋): 「이 사람이 가면」 — 얹어 보는 점수(ptDraft.v)로 handEst를 다시 불러 그림 ----------
  //   줄: 이름 · 싸움 / 일(초) · 열 칸 막대(win) · 말(왜 못 해내는가) · 얹은 점수로 바뀐 줄은 연두 바탕 + ▲n / ▼n(숨기지 않음) · 위로. 처음 보는 몬스터가 있는 줄은 막대를 비우고 「? 처음 보는 몬스터」
  //   규-3-1(개발 1호)의 why · unk가 오면 그것을 씀 — 오기 전에는 화면이 어림(why: 걸린 박자가 기한의 80%를 넘으면 'late' · 아니면 'hp' / unk: s.seen.mon에 없는 몬스터)
  const hgCfg = () => Object.assign({}, ((root.GAME_DATA || {}).balance || {}).hand || {}, s.cfg.hand || {});
  const hgOn = () => !!(Gm.handEst && hgCfg().on);
  let hgBase = null;   // 얹기 전의 값(사람 · 박자마다 한 번)
  const HG_WHY = { late: ['mid', '늦을 수 있음'], hp: ['bad', '체력이 모자람'] };   // [임시 글]
  function hgUnk(e) { if (e.unk != null) return !!e.unk; if (e.kind !== 'fight') return false;
    const sm = (s.seen && s.seen.mon) || {}, bq = s.board.find(q => q.id === e.id), rq = !bq && s.req && (s.req.open || []).find(r => r.id === e.id);
    let q = bq; if (!q && rq && Gm.reqQuestNw) { try { q = Gm.reqQuestNw(s, rq, true); } catch (x) { q = null; } }
    return !!q && (q.nodes || []).some(c => c.k === 'M' && c.mon && !c.done && !sm[c.mon]); }
  const hgWhy = e => e.why !== undefined ? e.why : e.win >= 1 ? null : e.beats >= (e.dead || 70) * 0.8 ? 'late' : 'hp';
  function hgEst(a) {
    let L = [];
    try { L = Gm.handEst(s, a.id, ptDraft.v) || []; const k = a.id + '|' + s.tick; if (!hgBase || hgBase.k !== k) hgBase = { k, L: Gm.handEst(s, a.id, null) || [] }; } catch (x) { L = []; }
    let h = '<div class="hg-est"><div class="hg-h">이 사람이 가면 <small>열 판을 돌려 본 어림 <em class="tmp">[임시 글]</em></small></div>';
    if (!L.length) return h + '<p class="hg-none">지금 이 사람이 갈 수 있는 의뢰서 · 리퀘스트가 없습니다. <em class="tmp">[임시 글]</em></p></div>';
    const N = 10, rows = L.map(e => { const b = hgBase.L.find(x => x.id === e.id), w = Math.round(e.win * N), unk = hgUnk(e); return { e, w, unk, d: unk || !b ? 0 : w - Math.round(b.win * N) }; });
    rows.sort((x, y) => (y.d !== 0) - (x.d !== 0) || x.unk - y.unk || x.w - y.w);
    h += '<div class="hg-rows">';
    for (const { e, w, d, unk } of rows) {
      const why = hgWhy(e), [cl, tx] = why ? HG_WHY[why] || HG_WHY.hp : ['ok', '● 순조'];
      const bar = `<span class="hg-bar">${Array.from({ length: N }, (_, i) => `<i class="${!unk && i < w ? 'on' : ''}"></i>`).join('')}</span>`;
      const word = unk ? '<span class="hg-unk">? 처음 보는 몬스터 <em class="tmp">[임시 글]</em></span>' : `<span class="rq-p ${cl}">${tx}</span>`;
      h += `<div class="hg-row${d ? ' chg' : ''}${unk ? ' unk' : ''}"><span class="hg-nm"><b title="${esc(e.name)}">${esc(e.name)}</b><small>${e.kind === 'fight' ? '싸움' : `일 · ${Math.round(e.beats * 30 / 70)}초`}</small></span><span class="hg-v">${bar}${word}${d ? `<em class="hg-d ${d < 0 ? 'dn' : ''}">${d > 0 ? '▲' : '▼'}${Math.abs(d)}</em>` : ''}</span></div>`;
    }
    return h + '</div></div>';
  }
  function ptsClick(e) {   // 참이면 처리함
    const a = s.advs.find(x => x.id === (ptDraft && ptDraft.aid)); if (!a) return false;
    const v = e.target.closest('[data-ptv]'); if (v) { if (v.disabled) return true; const [i, d] = v.dataset.ptv.split(':').map(Number); ptDraft.v[i] = Math.max(0, ptDraft.v[i] + d); ptDraft.sure = false; renderPopup(); return true; }
    if (e.target.closest('[data-ptx]')) { ptDraft = null; advView = 'detail'; renderPopup(); return true; }
    const all = e.target.closest('[data-ptall]'); if (all) { if (all.disabled) return true; const capS = (s.cfg.growth || {}).statCap || 100, used = ptDraft.v.reduce((x, y) => x + y, 0), room = Math.floor(capS - (a.stats[a.core] || 0) - ((heldOf(a) || [])[a.core] || 0)) - ptDraft.v[a.core]; ptDraft.v[a.core] += Math.max(0, Math.min(ptsOf(a) - used, room)); renderPopup(); return true; }   // 살리기 화-2 ②
    const ok = e.target.closest('[data-ptok]'); if (!ok) return false; if (ok.disabled) return true;
    const arr = ptDraft.v.slice(), txt = arr.map((n, i) => n ? `${STAT_NM[i]} +${n}` : '').filter(Boolean).join(' · ');
    { const r = Gm.mileGive(s, a.id, arr); if (r && r.ok === false) { toast(PT_WHY[r.why] || '나누지 못했습니다.', 'warn'); ptDraft.sure = false; renderPopup(); return true; } if (r && r.held) { toast(`${a.name}의 점수를 정해 두었습니다 — 돌아오면 오릅니다. (${txt}) [임시 글]`, 'grow'); hooks.changed(); ptDraft = null; advView = 'pts'; renderPopup(); return true; }   // 5-83 라: 길드 밖 — 정해 둔 쪽을 그대로 보임(오를 때 머리 위 글은 heldWatch)
      toast(`${a.name}의 점수를 나눴습니다. (${txt})`, 'grow'); if (hgOn() && root.Director && root.Director.flt) arr.forEach((n, i) => { if (n) root.Director.flt(a.id, `${STAT_NM[i]} +${n}`); }); hooks.changed(); }   // 살리기 화-1 7: 책을 닫으면 머리 위에 「민첩 +3」   // 61절 mileGive
    ptDraft = null; advView = ptsOf(a) ? 'pts' : 'detail'; renderPopup(); return true;
  }
  // 화-27: 수행 — TRAIN · trainSeats · trainWhy · trainSend · s.trainLv · s.trainN · a.train (없으면 명세 2-1 · 2-2의 가짜 값)
  const trList = () => Gm.TRAIN, trC = () => s.cfg.train || {};   // 61절 — 가짜 값을 지우고 규칙을 부름
  const trV7 = () => !!(s && Gm.trainV7 && Gm.trainV7(s));   /* 162절 */
  const trLv = k => Gm.trainLvOf ? Gm.trainLvOf(s, k) : ((s.trainLv || {})[k]) || 1, trN = k => ((s.trainN || {})[k]) || 0;
  const trSeats = () => Gm.trainSeats(s);
  const trBusy = () => s.advs.filter(a => a.alive && a.train).length;
  const TR_WHY = { nodummy: '허수아비가 없습니다', full: '빈 자리가 없습니다', away: '길드에 없습니다', hurt: '부상 중입니다', busy: '이미 수행 중입니다', cap: '높이에 닿았습니다', gold: '금고가 모자랍니다', off: '수행이 꺼져 있습니다', raid: '침공의 날까지 돌아오지 못합니다' };   // [임시 글]
  const trWhy = (a, k) => Gm.trainWhy(s, a.id, k);
  const DAYS = ['', '하루', '이틀', '사흘', '나흘', '닷새', '엿새', '이레'];
  const trNm = (T, lv) => Gm.trainNm ? Gm.trainNm(s, T, lv) : T.names[0];   /* 210절 자 (K-116): 어느 자리나 그 단계의 이름 */
  const trDo = a => a.train && a.train.k === 'scout' ? (a.train.op ? '작전 중' : '정찰 중') : '수행 중';   /* 209절 바-5 (V-53): 정찰 · 대비 의뢰에 나간 사람도 규칙에서는 수행과 같은 칸(a.train)을 씀 — 보이는 글은 여기 한곳에서 [임시 글] */
  function trLeft(a) { const T = trList().find(x => x.k === a.train.k), d = Math.max(1, Math.ceil((a.train.until - (s.tick || 0)) / Math.max(1, trC().beats / 7))); return `${T ? trNm(T, a.train.lv) : trDo(a).slice(0, 2)} · ${trWk(a)}`; }
  const trWk = a => { const W = Gm.BPW ? Gm.BPW(s) : 70, k = Math.floor(Math.max(0, (a.train.until || 0) - 1) / W) - s.week; return k <= 0 ? '이번 주에 끝남' : k === 1 ? '다음 주에 끝남' : `${k}주 뒤에 끝남`; };   /* 141절 바-4 (K-52): 「하루 · 이틀 … 남음」 → 끝나는 주 [임시 글] */
  UI.trLeft = a => a && a.train ? trLeft(a) : '';
  let trAid = null;
  function trainHtml() {   // 수행 창 [임시] — 왼쪽: 자리 · 수행 중 · 마친 횟수 / 오른쪽: 보낼 사람 · 수행 다섯
    const C = trC(), town = s.advs.filter(a => a.alive && (a.state === 'town' || a.train));
    if (!town.some(a => a.id === trAid)) trAid = (town.find(a => !a.train) || town[0] || {}).id;
    const F2 = Gm.F2ON && Gm.F2ON(s);   /* 113절 가-6: 수행은 마스터가 지명 · 문으로 나가 이레 뒤 돌아옴 · 허수아비와 상관없음 */
    let L = `<div class="fw-who"><div class="fw-tmp">${F2 ? '수행' : '허수아비'}<br><small>그림 [임시]</small></div><div><b>${F2 ? '수행' : '훈련 허수아비'}</b><small>${F2 ? '모험가를 지명해 한 주 동안 내보내 원하는 능력치 하나를 올립니다. 문으로 나가 다음 주에 돌아옵니다.' : '모험가를 한 주 동안 보내 능력치 하나를 올립니다.'} <em class="tmp">[임시 글]</em></small><div class="fw-mon">자리 <b>${trBusy()} / ${trSeats()}</b></div></div></div>`;
    const on = s.advs.filter(a => a.alive && a.train);
    L += `<div class="tr-h">수행 중</div>` + (on.length ? on.map(a => `<div class="tr-on"><span class="face" style="${faceStyle(a, 36, 200, 18)}"></span><b>${esc(a.name)}</b><span>${esc(trLeft(a))}</span></div>`).join('') : '<p class="muted small">아무도 없습니다.</p>');
    L += `<div class="tr-h">마친 횟수</div>` + trList().map(T => { const n = trN(T.k), lv = trLv(T.k), full = n >= C.upN && lv < C.maxLv;
      return `<div class="tr-cnt"><span>${esc(T.names[lv - 1])}</span><span class="fl-bar"><i style="width:${Math.min(100, n / C.upN * 100)}%"></i><em>${n} / ${C.upN}</em></span>${full ? '<small>리퀘스트를 기다립니다</small>' : ''}</div>`; }).join('');
    const a = s.advs.find(x => x.id === trAid);
    let R = `<div class="ux-h">보낼 사람 <small>길드에 있는 사람</small></div><div class="tr-who">${town.map(x => `<button class="tr-p ${x.id === trAid ? 'on' : ''} ${x.train ? 'busy' : ''}" data-trp="${x.id}"><span class="face" style="${faceStyle(x, 36, 200, 18)}"></span>${esc(x.name)}</button>`).join('') || '<p class="muted small">길드에 있는 사람이 없습니다.</p>'}</div>`;
    if (a) { R += `<div class="ux-h">수행 <small>${esc(a.name)}</small></div>`;
      for (const T of trList()) { const lv = trLv(T.k), cap = C.cap[lv - 1], v = Math.floor(a.stats[T.stat] || 0), why = trWhy(a, T.k);
        R += `<div class="tr-row ${T.stat === a.core ? 'core' : ''}"><div class="tr-n"><b>${esc(T.names[lv - 1])} <em class="tmp">[임시]</em></b><small>${lv}단계 · ${STAT_NM[T.stat]} +${C.gain[lv - 1]} · ${C.price[lv - 1]}G · 한 주</small></div>
          <span class="fl-bar"><i style="width:${Math.min(100, v / cap * 100)}%"></i><em>${STAT_NM[T.stat]} ${v} / ${cap}</em></span>
          ${why ? `<span class="tr-why">${esc(TR_WHY[why] || why)}</span>` : `<button class="ux-btn sm primary" data-trs="${a.id}:${T.k}">보내기</button>`}</div>`; }
      { const late = !trV7() && Gm.F2ON && Gm.F2ON(s) && Gm.raidLate ? Gm.raidLate(s, [a.id], 1, (s.cfg.train && s.cfg.train.beats) || 70) : null; if (late) R += `<p class="rq-note" style="color:#9a3b26">${esc(late)}</p>`; } }   /* 113절 가-6: 111-2의 한 줄 [임시 글 · 규칙이 줌] */
    return `<div class="bk2 bk-fw"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  UI.openTrain = function (aid) { if (aid != null && trV7()) openAdv = aid; UI.open('train'); };   /* 162절 나: 머리 위 「수행」은 그 사람을 골라 둔 채 */
  const TR7_WHY = (a, T, C, lv) => ({ cap: `${STAT_NM[T.stat]}${josa(STAT_NM[T.stat], '이', '가').slice(STAT_NM[T.stat].length)} ${C.cap[lv - 1]}에 닿았습니다`, gold: '금고가 모자랍니다', hurt: '부상 중입니다', away: '길드에 없습니다' });   // 162절 다 [임시 글]
  function train7Who(a) {   /* 162절 다: 제목 옆 — 「테오 · 전사 Lv 3 · 길드에 있음」 (원정 · 수행 중은 청록 굵게) */
    const k = stOf(a); let n = 0; const pq = new Map(); (s.active || []).forEach(x => { if (x.party && x.party.length) { n++; x.party.forEach(id => pq.set(id, n)); } });
    const st = a.train ? `<b class="t7o">${trDo(a)}</b>` : k === 'quest' ? `<b class="t7o">원정 중${pq.has(a.id) ? ` · ${pq.get(a.id)}조` : ''}</b>` : k === 'injured' ? `부상 회복${a.until > s.week ? ' ' + (a.until - s.week) + '주' : ''}` : esc(ST_TXT[k] || '');
    return `${esc(a.name)} · ${esc(a.cls)} Lv ${a.lv} · ${st}`; }
  function train7Right(a) {   /* 162절 다 (시안 ①) · 163절 라 (시안 ② ③): 오른쪽 쪽 — 화면 px 그대로(.tp7 · zoom 1/1.12) */
    const C = trC(); if (!a) return '<div class="tp7"><div class="t7pg"><div class="t7h">수행</div><div class="t7mut">모험가가 없습니다.</div></div></div>';
    const RS = !!(Gm.rsvOn && Gm.rsvOn(s)), lab = RS && !a.trsv ? Gm.rsvLabel(s, a) : null, wk = Gm.trainRsvWhy ? k => Gm.trainRsvWhy(s, a.id, k) : () => 'off';
    const away = RS && !lab && a.state !== 'injured' && a.alive && wk(TRAIN_KS[0]) !== 'free';   // 나가 있음 → 예약
    let line = '';
    const sk = lab && !lab.own ? k => Gm.trainRsvWhy(s, a.id, k, true) : null, canS = sk && !['hurt', 'away', 'off', 'taken'].includes(sk(TRAIN_KS[0]));   /* 170절 나: 바꾸기 */
    if (canS) line = swLine(a, lab, '수행');
    else if (lab) line = `${esc(josa(a.name, '은', '는'))} ${esc(lab.k)}에 예약되어 있습니다`;   /* 163절 라 [출발값] */
    else if (away) line = rx7Away(a, {}, '수행을 시작합니다') + (isPrep(a) ? '' : rsvLateTx(a));   /* 190절 가: 준비 중(1박자)일 때는 줄이 606을 넘어 붙이지 않음 — 곧 「원정 중」이 되며 붙음 */
    const rb = a.alive && !a.trsv && !(lab && lab.own) && a.state !== 'injured' && TRAIN_KS.some(k => (lab ? sk(k) : away ? wk(k) : trWhy(a, k)) === 'raid');   /* 181절 나: 침공과 겹치는 수행은 막음 — 한 줄 + 단추 다섯 흐림 */
    if (rb) line = `${esc(josa(a.name, '은', '는'))} 지금 수행을 떠나면 침공의 날까지 돌아오지 못합니다 — 침공이 끝난 뒤에 보낼 수 있습니다`;   // [임시 글]
    let R = `<div class="tp7"><div class="t7pg"><div class="t7h">수행 <small>${train7Who(a)}</small></div>${line ? `<div class="t7ln${rb ? ' no' : ''}">${line}</div>` : ''}<div class="t7card">`;
    for (const T of trList()) { const lv = trLv(T.k), n = trN(T.k), top = lv >= (C.v7Lv || 3), cur = Math.floor(a.stats[T.stat] || 0), nm = STAT_NM[T.stat];
      let why = trWhy(a, T.k), act, l2 = `${nm} +${C.gain[lv - 1]} · 한 주 · ${nm} ${C.cap[lv - 1]} 아래일 때<i>지금 ${cur}</i>`;
      const pr = C.price[lv - 1], off = (tip, word) => `<button class="t7b off" title="${esc(tip)}" data-t7off="1">${word || '보내기'} ${pr}G</button>`;
      if (a.train && a.train.k === T.k && a.train.k !== 'scout') act = `<span class="t7on"><b>수행 중</b> · ${esc(trWk(a))}</span>`;
      else if (a.trsv && a.trsv.k === T.k) { act = `<span class="t7on"><b>예약됨</b></span><button class="t7b t7x" data-t7cx="${a.id}">예약 취소</button>`; l2 = `${esc(josa(a.name, '이', '가'))} 돌아오면 시작 · ${nm} +${C.gain[lv - 1]} · ${a.trsv.cost}G 냄`; }
      else if (a.trsv) act = off('이미 예약한 수행이 있습니다', '예약');   /* 163절 라 ③: 나머지 넷은 흐림 */
      else if (rb) act = off('침공이 끝난 뒤에 보낼 수 있습니다', away || a.state !== 'town' ? '예약' : '보내기');   /* 181절 나 */
      else if (canS) { const w = sk(T.k); act = !w ? `<button class="t7b" data-t7sw="${a.id}:${T.k}">바꾸기 ${pr}G</button>` : `<span class="t7why">${esc(TR7_WHY(a, T, C, lv)[w] || w)}</span>`; }
      else if (lab) act = off(`${lab.k}에 예약되어 있습니다 — ${lab.nm}`, away || a.state !== 'town' ? '예약' : '보내기');
      else if (away) { const w = wk(T.k); act = !w ? `<button class="t7b" data-t7rv="${a.id}:${T.k}">예약 ${pr}G</button>` : w === 'cap' || w === 'gold' ? `<span class="t7why">${esc(TR7_WHY(a, T, C, lv)[w])}</span>` : off('지금은 예약할 수 없습니다', '예약'); }
      else if (why === 'busy') act = off(a.train && a.train.k === 'scout' ? `${trDo(a)}입니다` : '이미 수행 중입니다');
      else if (why) act = `<span class="t7why">${esc(TR7_WHY(a, T, C, lv)[why] || TR_WHY[why] || why)}</span>`;
      else act = `<button class="t7b" data-trs="${a.id}:${T.k}">보내기 ${pr}G</button>`;
      R += `<div class="t7w"><div class="t7l1"><b>${esc(trNm(T, lv))}</b><em class="t7lv">${lv}단계</em><span class="t7sp"></span>${act}</div>`
        + `<div class="t7l2"><span>${l2}</span><span class="t7nx">${top ? '가장 높은 단계' : `다음 단계까지 ${Math.max(0, Math.min((C.upN || 10) - 1, n - (lv - 1) * (C.upN || 10)))} / ${C.upN || 10}`}</span></div></div>`; }
    return R + `</div><div class="t7mut">누가 다녀오든 같은 수행을 ${C.upN || 10}번 마치면 단계가 오릅니다 · ${C.v7Lv || 3}단계까지 · 한 사람은 한 번에 하나</div></div></div>`; }   // [임시 글]
  function train7Html() { return advsBookHtml(a => train7Right(a)).replace('class="bk2 bk-av ros-b', 'class="bk2 bk-av ros-b tp7-b'); }   /* 162절 다: 왼쪽 = 명부 그대로(누르면 고름) */
  function trainClick(e) {
    if (e.target.closest('[data-t7off]')) return true;   /* 162절 다: 흐린 단추 */
    { const sw = e.target.closest('[data-t7sw]'); if (sw) { const [aid, k] = sw.dataset.t7sw.split(':'), o = Gm.trainSwap(s, +aid, k); if (o.ok) { swToast(o); hooks.changed(); } else toast(TR_WHY[o.why] || o.why, 'warn'); renderPopup(); return true; } }   /* 170절 나 */
    { const rv = e.target.closest('[data-t7rv]'); if (rv) { const [aid, k] = rv.dataset.t7rv.split(':'), p = s.advs.find(x => x.id === +aid), T = trList().find(x => x.k === k), o = Gm.trainReserve(s, +aid, k); toast(o.ok ? `${josa(p.name, '이', '가')} ${isPrep(p) ? '다녀오면' : '돌아오면'} ${josa(trNm(T, trLv(k)), '을', '를')} 시작합니다. (예약)` : (TR_WHY[o.why] || o.why), o.ok ? 'info' : 'warn'); if (o.ok) hooks.changed(); renderPopup(); return true; } }   /* 163절 라: 예약 */
    { const cx = e.target.closest('[data-t7cx]'); if (cx) { const o = Gm.trainRsvCancel(s, +cx.dataset.t7cx); toast(o.ok ? `예약을 취소했습니다 · ${o.cost}G를 돌려받았습니다.` : o.why, o.ok ? 'info' : 'warn'); if (o.ok) hooks.changed(); renderPopup(); return true; } }
    const pb = e.target.closest('[data-trp]'); if (pb) { trAid = +pb.dataset.trp; renderPopup(); return true; }
    const sb = e.target.closest('[data-trs]'); if (!sb) return false;
    const [aid, k] = sb.dataset.trs.split(':'), a = s.advs.find(x => x.id === +aid), T = trList().find(x => x.k === k);
    { const nm = trNm(T, trLv(k)), r = Gm.trainSend(s, +aid, k); if (r && r.ok === false) toast(TR_WHY[r.why] || r.why || '보내지 못했습니다.', 'warn'); else { toast(`${josa(a.name, '을', '를')} ${nm}에 보냈습니다.`, 'info'); hooks.changed(); } }   // 61절 trainSend
    renderPopup(); return true;
  }
  const trSeen = new WeakSet();
  function trNotes() {   // 화-27 ④ ⑤: s.trainEnd · s.trainUp → 알림
    for (const e of (s.trainEnd || [])) { if (trSeen.has(e)) continue; trSeen.add(e); const a = s.advs.find(x => x.id === e.id), T = trList().find(x => x.k === e.k); if (a && T) toast(`${a.name} — ${STAT_NM[T.stat]} ${Gm.trainGainTxt ? Gm.trainGainTxt(e.gain, e.full != null ? e.full : e.gain) : '+' + Math.round(e.gain)} (수행을 마침)`, 'grow'); }   // 65절 나: 정수로
    for (const e of (s.rsvNote || [])) { if (trSeen.has(e)) continue; trSeen.add(e); toast(e.t, 'warn'); }   /* 163절: 예약이 저절로 취소됨 */
    for (const e of (s.trainUp || [])) { if (trSeen.has(e)) continue; trSeen.add(e); const T = trList().find(x => x.k === e.k); if (T) toast(trV7() ? `${josa(trNm(T, (e.lv || 2) - 1), '이', '가')} ${e.lv || 2}단계${trNm(T, e.lv || 2) !== trNm(T, (e.lv || 2) - 1) ? ` 「${trNm(T, e.lv || 2)}」` : ''}로 자랐습니다.` : `${STAT_NM[T.stat]}의 수행이 「${T.names[(e.lv || 2) - 1]}」로 자랐습니다.`, 'unlock'); }   /* 162절 가: V7은 이름 그대로 · 단계만 */
  }
  UI.trSeenAll = st => { for (const e of [...((st || {}).trainEnd || []), ...((st || {}).trainUp || []), ...((st || {}).rsvNote || [])]) trSeen.add(e); };
  function giftPage(a) {
    const G = Gm.GIFTS || [], have = s.gifts || {}, own = G.filter(g => (have[g.id] || 0) > 0), att = Gm.attachTier(a);
    if (!own.some(g => g.id === gfSel)) gfSel = own.length ? own[0].id : null;
    let h = `<div class="gf-pg"><div class="gf-who"><span class="face" style="${faceStyle(a, 64, 335, 32)}"></span><span><b>${esc(a.name)}</b> ${STAGE[a.stage]} ${esc(a.cls)}<br>애착 <b>${Math.round(a.attach)}</b> <em class="st">${ATT_NAME[att]}</em>${a.likeKnown && a.like ? ` · 좋아하는 선물: <b>${esc((G.find(g => g.id === a.like) || {}).name || '')}</b>` : ''}</span></div>`;
    if (gfLast && gfLast.aid === a.id) h += `<div class="gf-res"><span class="say">“${esc(gfLast.say)}”</span><span>${esc(gfLast.name)} — ${gfLast.kind === 'attach' ? '애착' : STAT_NM[gfLast.stat]} <b>+${gfLast.amt}</b>${gfLast.liked ? ` <em class="lk">좋아하는 선물: ${esc(gfLast.name)}</em>` : ''}</span></div>`;   // 건넨 뒤 한 줄과 반응
    if ((s.picks || []).length) h += `<div class="pk-note">고를 보상이 ${s.picks.length}개 있습니다 <button class="ux-btn sm primary" data-pkopen="1">고르기</button></div>`;   // 화-30
    h += '<div class="gf-two"><div class="gf-list">';
    if (!own.length) h += '<p class="muted gf-none">' + gfNoneTxt() + '</p>';   // 14:57 정해진 글
    for (const [k, nm] of [['attach', '애착 선물'], ['stat', '능력치 선물'], ['item', '바꾸는 물건']]) { const L = own.filter(g => g.kind === k); if (!L.length) continue;   // 화-30: 물건 여덟
      h += `<div class="gf-h">${nm}</div>` + L.map(g => `<button class="gf-it ${g.id === gfSel ? 'on' : ''}" data-gsel="${g.id}"><img src="assets/${g.icon}" alt=""><span>${esc(g.name)}</span><em>${have[g.id]}</em></button>`).join(''); }
    h += '</div>';
    const g = G.find(x => x.id === gfSel);
    if (g && g.kind === 'item') h += itemPanel(a, g, have[g.id]);
    else if (g) {
      const v = Gm.giftShown(s, a, g.id), n = ((a.gifted || {})[g.id]) || 0, why = Gm.giftWhy(s, a, g.id);
      const big = g.kind === 'attach' ? `<div class="gf-big"><em>애착</em><b>+${v}</b></div>` : `<div class="gf-big"><em>${STAT_NM[g.stat]}</em><b>${Math.round(a.stats[g.stat] || 0)} → ${Math.round(Math.min(s.cfg.growth.statCap || 100, (a.stats[g.stat] || 0) + v))}</b></div>`;
      const nth = n > 0 ? `같은 선물은 줄 때마다 절반이 됩니다 (이번이 ${n + 1}번째)` : '';   // 14:57 정해진 글 (바닥이 있어 값은 giftShown 그대로)
      h += `<div class="gf-det"><div class="gf-dh"><img src="assets/${g.icon}" alt=""><b>${esc(g.name)}</b><small>${g.kind === 'attach' ? '애착 선물' : '능력치 선물'} · 창고 ${have[g.id]}개</small></div>${big}${nth ? `<div class="gf-nth">${nth}</div>` : ''}
        <button class="ux-btn primary gf-go" data-gg="${a.id}:${g.id}" ${why ? 'disabled' : ''}>건네기</button><div class="gf-why">${why ? esc(why) : ''}</div></div>`;
    }
    return h + '</div></div>';
  }
  // ---------- 2026-12-01 화-30: 바꾸는 물건을 쓰는 창 · 고를 것 · 레어 장비 (62절 itemUse · s.picks · pickTake) ----------
  const ITEM_WHY = { max: '이미 끝입니다', none: '버릇이 없습니다', fine: '사이가 이미 보통 이상입니다', has: '이미 익혔습니다', set: '이미 소개장이 걸려 있습니다', noitem: '창고에 없습니다', away: '길드에 있을 때만 쓸 수 있습니다', bad: '대상을 고르세요' };   // [임시 글]
  const ITEM_FX = { x_star: '성급이 하나 오릅니다 (성장 배수 1 → 1.25 → 1.5)', x_brave: '성향을 한 칸 옮깁니다', x_social: '사교를 한 칸 옮깁니다', x_purse: '씀씀이를 한 칸 옮깁니다', x_quirk: '버릇을 지웁니다', x_peace: '사이가 나쁜 두 사람을 보통으로 되돌립니다', x_letter: '다음에 오는 신입의 직업을 정합니다', x_book_pierce: '더한 스킬 「꿰뚫기」를 익힙니다 (방어를 무시하는 일격)' };   // [임시 글]
  const TRAIT = { risk: ['성향', Gm.RISK], social: ['사교', Gm.SOCIAL], spend: ['씀씀이', Gm.SPEND] };
  let itDraft = { id: null, aid: null, dir: 0, bid: null, core: null, sure: false };
  let itLast = null;   // 5-59: 방금 쓴 물건의 결과 글 (선물하기 창의 줄 안 반응)
  function itemPanel(a, g, n) {
    if (itDraft.id !== g.id || itDraft.aid !== a.id) itDraft = { id: g.id, aid: a.id, dir: 0, bid: null, core: null, sure: false };
    const D = itDraft; let pick = '', prev = '';
    if (g.to === 'dir') { const T = TRAIT[g.key], v = a[g.key] || 0;
      pick = `<div class="it-dir">${[-1, 1].map(d => { const nv = v + d, ok = nv >= 0 && nv <= 2; return `<button class="ux-btn sm ${D.dir === d ? 'primary' : ''}" data-itdir="${d}" ${ok ? '' : 'disabled'}>${esc(T[1][v])} → ${ok ? esc(T[1][nv]) : '끝'}</button>`; }).join('')}</div>`;
      prev = D.dir ? `${T[0]}: ${T[1][v]} → ${T[1][v + D.dir]}` : `지금 ${T[0]}: ${T[1][v]} — 방향을 고르세요`; }
    else if (g.to === 'two') { const L = s.advs.filter(b => b.alive && b.id !== a.id);
      pick = `<div class="it-two">${L.map(b => { const r = Gm.relOf(s, a.id, b.id), tr = Gm.relTier(r); return `<button class="ux-btn sm ${D.bid === b.id ? 'primary' : ''}" data-itbid="${b.id}">${esc(b.name)} <small>${tr === 'bad' ? '사이 나쁨' : tr === 'good' ? '사이 좋음' : '보통'}</small></button>`; }).join('')}</div>`;
      prev = D.bid != null ? `${a.name}와(과) ${(s.advs.find(b => b.id === D.bid) || {}).name}의 사이를 보통으로` : '같이 화해할 사람을 고르세요'; }
    else if (g.to === 'core') { pick = `<div class="it-two">${Gm.CLASS1.map((c, i) => `<button class="ux-btn sm ${D.core === i ? 'primary' : ''}" data-itcore="${i}">${esc(c)}</button>`).join('')}</div>`; prev = D.core != null ? `다음 신입: ${Gm.CLASS1[D.core]}` : (s.nextCore != null ? `이미 걸려 있음: ${Gm.CLASS1[s.nextCore]}` : '직업을 고르세요'); }
    else prev = g.id === 'x_star' ? `성급 ${a.star || 1} → ${(a.star || 1) + 1}` : g.id === 'x_quirk' ? (a.quirk ? '버릇을 지웁니다' : '버릇이 없습니다') : g.id === 'x_book_pierce' ? '꿰뚫기를 익힙니다' : '';
    const tg = g.to === 'core' ? { core: D.core } : g.to === 'dir' ? { aid: a.id, dir: D.dir } : g.to === 'two' ? { aid: a.id, bid: D.bid } : { aid: a.id };
    const ready = g.to === 'dir' ? !!D.dir : g.to === 'two' ? D.bid != null : g.to === 'core' ? D.core != null : true;
    return `<div class="gf-det it-det"><div class="gf-dh"><img src="assets/${g.icon}" alt=""><b>${esc(g.name)}</b><small>바꾸는 물건 · 창고 ${n}개</small></div><div class="it-fx">${esc(ITEM_FX[g.id] || '')} <em class="tmp">[임시 글]</em></div>${pick}<div class="it-prev">${esc(prev)}</div>
      <button class="ux-btn primary gf-go ${D.sure ? 'warn' : ''}" data-ituse="1" ${ready ? '' : 'disabled'}>${D.sure ? '되돌릴 수 없습니다 — 한 번 더 누르면 씁니다' : (g.to === 'core' ? '쓰기' : '건네기')}</button><div class="gf-why">${a.state !== 'town' && g.to !== 'core' ? esc(ITEM_WHY.away) : ''}</div></div>`;
  }
  function itemClick(e, a) {   // 참이면 처리함
    const D = itDraft, dd = e.target.closest('[data-itdir]'), bb = e.target.closest('[data-itbid]'), cc = e.target.closest('[data-itcore]'), go = e.target.closest('[data-ituse]');
    if (dd) { if (dd.disabled) return true; D.dir = +dd.dataset.itdir; D.sure = false; renderPopup(); return true; }
    if (bb) { D.bid = +bb.dataset.itbid; D.sure = false; renderPopup(); return true; }
    if (cc) { D.core = +cc.dataset.itcore; D.sure = false; renderPopup(); return true; }
    if (!go || go.disabled) return !!go;
    if (!D.sure) { D.sure = true; renderPopup(); return true; }
    const g = (Gm.GIFTS || []).find(x => x.id === D.id), tg = g.to === 'core' ? { core: D.core } : g.to === 'dir' ? { aid: a.id, dir: D.dir } : g.to === 'two' ? { aid: a.id, bid: D.bid } : { aid: a.id };
    const r = Gm.itemUse(s, D.id, tg); if (!r.ok) { toast(ITEM_WHY[r.why] || r.why, 'warn'); D.sure = false; renderPopup(); return true; }
    itLast = { id: g.id, txt: r.txt }; if (popup !== 'gift' || g.to === 'core') toast(g.to === 'core' ? `${g.name}: ${r.txt}` : `${a.name}에게 ${josa(g.name, '을', '를')} 건넸습니다. (${r.txt})`, 'grow');   // 42-140 ④: 선물하기 창에서는 맨 위의 띠 없이 줄 안의 반응으로
    hooks.changed(); itDraft = { id: null }; renderPopup(); return true;
  }
  // 고를 것 (s.picks)
  const PICK_FROM = { 5: '굼바의 둘째 보스', 6: '사냥꾼의 둘째 보스', 7: '헤르만의 둘째 보스', 8: '세실리아의 둘째 보스', 9: '탐험가의 둘째 보스' };   // [임시 글]
  const WPN_NM = { sword: '레어 검 (전사)', bow: '레어 활 (궁수)', staff: '레어 지팡이 (마법사)', mace: '레어 철퇴 (성직자)', dagger: '레어 단검 (도적)' };   // [임시 이름]
  const pickName = (p, v) => p.kind === 'rareW' ? WPN_NM[v] || v : p.kind === 'rareA' ? `레어 장신구 (${STAT_NM[v]})` : ((Gm.GIFTS || []).find(g => g.id === v) || {}).name || v;
  const pickDesc = (p, v) => p.kind === 'rareW' ? 'F급 무기 · 공격력 +3의 덤' : p.kind === 'rareA' ? `${STAT_NM[v]} +5 (F급 +3 · 덤 +2)` : ITEM_FX[v] || '';
  function picksHtml() {
    const P = s.picks || [];
    let L = `<div class="pk-box"><div class="ux-h">고를 보상 <small>${P.length}개</small></div>`;
    if (!P.length) L += '<p class="muted">고를 보상이 없습니다.</p>';
    P.forEach((p, i) => { L += `<div class="pk-row"><b>${esc(PICK_FROM[p.from] || '보스')}</b><div class="pk-opts">${p.opts.map(v => `<button class="pk-opt" data-pk="${i}:${v}"><b>${esc(pickName(p, v))}</b><small>${esc(pickDesc(p, v))}</small></button>`).join('')}</div></div>`; });
    const R = `<div class="pk-side"><p>보스를 물리쳐 준 답례로, 의뢰인이 보상을 하나 고르라고 합니다.</p><p class="muted">고른 물건은 창고에 들어옵니다. 레어 장비는 대장간의 「선물」에서, 바꾸는 물건은 명부의 「선물」에서 건넵니다. 고르지 않고 두어도 사라지지 않습니다.</p><div class="pk-go"><button class="ux-btn" data-pklater="1">나중에</button></div></div>`;
    return `<div class="bk2 bk-pk"><section class="bk-l">${L}</div></section><section class="bk-r">${R}</section></div>`;
  }
  UI.openPicks = () => UI.open('picks');
  function giftClick(v) {
    const [aid, id] = v.split(':'), a = s.advs.find(x => x.id === +aid), g = (Gm.GIFTS || []).find(x => x.id === id); if (!a || !g) return;
    const r = Gm.giftGive(s, a.id, id); if (!r.ok) { toast(r.why, 'warn'); return; }
    const say = root.Smithy && root.Smithy.react ? root.Smithy.react(Gm.attachTier(a)) : '';
    gfLast = { aid: a.id, gid: g.id, name: g.name, kind: r.kind, stat: g.stat, amt: r.amt, liked: r.liked, say };
    if (popup === 'gift') gwPop = true;
    if (popup !== 'gift') toast(`${a.name}에게 ${g.name} — ${r.kind === 'attach' ? '애착' : STAT_NM[g.stat]} +${r.amt}${r.liked ? ' · 좋아하는 선물이었습니다!' : ''}`, 'success');   // 14:57 정해진 글
    hooks.changed(); renderPopup();
  }
  // ---------- 2026-12-07 5-59 (결정 42-115 · 42-116 · 42-120 ~ 42-123): 「선물하기」 창 — 물건을 먼저 고르고 줄 사람을 고름 [시안] ----------
  //   왼쪽 = 가진 것(애착 선물 · 능력치 선물 · 바꾸는 물건 — 가진 것만) · 오른쪽 = ① 건넨 뒤의 반응 ② 고른 것의 한 줄 풀이 ③ 줄 사람의 줄(이번에 오를 값을 크게 · 못 주는 사람은 아래에 흐리게)
  //   사람의 차례 = 데려온 사람(로비 · 명부)이 맨 위 → 줄 수 있는 사람 → 못 주는 사람, 그 안에서는 명부의 차례 그대로 [임시] · 건네도 창은 닫히지 않음 · 규칙은 giftGive · giftWhy · giftShown · itemUse 그대로
  let gwSel = null, gwPin = null, gwPick = null;
  const GW_KIND = { attach: '애착 선물', stat: '능력치 선물', item: '바꾸는 물건' };
  const gwDesc = g => g.kind === 'attach' ? `애착을 올립니다 — ${['작은', '좋은', '귀한'][g.tier] || ''} 선물 · 좋아하는 사람에게는 더 많이` : g.kind === 'stat' ? `${STAT_NM[g.stat]}을(를) 올립니다 — 받을 때마다 절반` : (ITEM_FX[g.id] || '');   // [임시 글]
  const gwPeople = () => s.advs.filter(a => a.alive && !a.left);
  UI.openPts = function (aid) { openAdv = aid; advView = 'pts'; ptDraft = null; if (popup === 'advs') { renderPopup(); bookSync('advs'); } else UI.open('advs'); };   // 살리기 화-2 ①: 로비의 「★+N」 → 그 사람의 「점수 나누기」 쪽
  UI.openGift = function (aid) { gwPin = aid != null ? aid : null; gwPick = gwPin; gfLast = null; gwPop = false; gwFlash = null; UI.open('gift'); };
  UI.giftAny = () => !!s && (Gm.GIFTS || []).some(g => g.kind !== 'item' && ((s.gifts || {})[g.id] || 0) > 0);   // 로비의 「선물」 단추를 띄울지 (가진 선물이 하나도 없으면 띄우지 않음 [임시])
  // 42-141(사용자 23:20 「이건 선물을 준 뒤에 팝업으로 나왔으면 좋겠어」): 건넨 뒤의 반응 = 팝업 — 얼굴 · 한마디 · 「이름 · 선물 · ♥ 좋아하는 선물이었습니다!」 · 오른 값을 크게. 「확인」이나 창 밖을 누르면 닫힘(저절로 닫히지 않음 [임시])
  let gwPop = false, gwFlash = null;
  function gwPopHtml() {
    const la = gwPop && gfLast && s.advs.find(x => x.id === gfLast.aid); if (!la) return '';
    const amt = gfLast.kind === 'item' ? esc(gfLast.txt || '') : `${gfLast.kind === 'attach' ? '애착' : STAT_NM[gfLast.stat]} +${gfLast.amt}`;
    return `<div class="gw-pop" data-gwpopx="1"><div class="gw-pc"><div class="gw-res"><span class="face" style="${faceStyle(la, 72, 370, 36)}"></span><div><span class="say">“${esc(gfLast.say || '고마워요!')}”</span><small>${esc(la.name)} · ${esc(gfLast.name)}${gfLast.liked ? ' · <em class="lk">♥ 좋아하는 선물이었습니다!</em>' : ''}</small></div><b class="amt">${amt}</b></div><button class="ux-btn primary gw-ok" data-gwok="1">확인</button></div></div>`;
  }
  function giftHtml() {   // 42-140(사용자 22:56): 시안 가 · 나를 섞음 — 왼쪽 = 나(큰 그림의 격자 · ×n · 아래의 풀이 상자) · 사람 줄 = 가(칸을 맞춘 줄) · 반응 = 나(받은 사람의 줄이 초록 · 말풍선) + 오른 값은 가처럼 크게
    const G = Gm.GIFTS || [], have = s.gifts || {}, own = G.filter(g => (have[g.id] || 0) > 0);
    if (!own.some(g => g.id === gwSel)) gwSel = own.length ? own[0].id : null;
    const g = G.find(x => x.id === gwSel);
    let L = `<div class="pk-h">선물 <small>${own.length}종 · ${own.reduce((t, x) => t + have[x.id], 0)}개 · 선물을 고르고 → 줄 사람의 「건네기」</small></div>`;   /* 140절 나 (42-413 · VN-40): 시안 V7_1217_gift_after의 값 */
    if ((s.picks || []).length) L += `<div class="pk-box gw-note">고를 보상이 ${s.picks.length}개 있습니다 <button class="pk-btn go" data-pkopen="1">고르기</button></div>`;
    if (!own.length) L += '<p class="pk-mut gf-none">' + gfNoneTxt() + '</p>';
    for (const k of ['attach', 'stat', 'item']) { const I = own.filter(x => x.kind === k); if (!I.length) continue;
      L += `<div class="pk-gh gw-gh">${GW_KIND[k]}</div><div class="gw-gt">` + I.map(x => `<button class="pk-box gw-gf ${x.id === gwSel ? 'on' : ''}" data-gwsel="${x.id}"><img src="assets/${x.icon}" alt=""><b>${esc(x.name)}</b><span>×${have[x.id]}</span></button>`).join('') + '</div>'; }
    if (g) L += `<div class="pk-box gw-gd"><img src="assets/${g.icon}" alt=""><div><b>${esc(g.name)}</b> <span class="pk-mut">창고 ${have[g.id]}개</span><div class="l">${esc(gwDesc(g))} <span class="tmp">[임시 글]</span></div><div class="m">${GW_KIND[g.kind]}${g.kind !== 'item' ? ' · 같은 선물은 줄 때마다 절반 · 좋아하는 선물은 한 번 건네면 알게 됩니다' : ''}</div></div></div>`;
    const wrap = R => `<div class="bk2 bk-fac bk-gw"><section class="bk-l"><div class="pk pk-L gw-L">${L}</div></section><section class="bk-r"><div class="pk pk-R gw-R">${R}</div></section>${gwPopHtml()}</div>`;
    if (!g) return wrap('<div class="pk-h">줄 사람</div>');
    if (g.kind === 'item' && g.to === 'core') return wrap('<div class="pk-h">길드에 씀</div>' + itemPanel(gwPeople()[0] || { state: 'town' }, g, have[g.id]));   // 소개장: 사람을 고르지 않음
    const P = gwPeople(), whyOf = a => g.kind === 'item' ? (a.state !== 'town' ? ITEM_WHY.away : '') : (Gm.giftWhy(s, a, g.id) || '');
    const rows = P.map((a, i) => ({ a, i, why: whyOf(a) })).sort((x, y) => (y.a.id === gwPin) - (x.a.id === gwPin) || (!!x.why - !!y.why) || x.i - y.i);
    let R = `<div class="pk-h">줄 사람 <small>받을 수 있음 ${rows.filter(r => !r.why).length} · 지금 못 받음 ${rows.filter(r => r.why).length}</small></div><div class="gw-pl pk-scroll">`;
    for (const { a, why } of rows) {
      const att = Gm.attachTier(a), n = ((a.gifted || {})[g.id]) || 0, like = (G.find(x => x.id === a.like) || {}).name;
      const cur = g.kind === 'stat' ? `${STAT_NM[g.stat]} <b>${Math.round(a.stats[g.stat] || 0)}</b>` : `애착 <b>${Math.round(a.attach || 0)}</b> · ${ATT_NAME[att]}`;   /* 「방랑자」의 알약 딱지는 글로 */
      const lk = g.kind !== 'attach' ? '' : a.likeKnown && like ? (a.like === g.id ? '<small class="pk-ok">좋아하는 선물</small>' : `<small>좋아하는 것: ${esc(like)}</small>`) : '<small>좋아하는지 모름</small>';
      const got = !gwPop && gwFlash && gwFlash.aid === a.id && performance.now() < gwFlash.until;   // 42-141: 팝업을 닫은 뒤 그 줄의 테두리가 잠깐 초록 [임시]
      let val = '', act;
      if (g.kind === 'item') act = why ? '' : `<span class="ac"><button class="pk-btn ${gwPick === a.id ? 'val' : ''}" data-gwpick="${a.id}">${gwPick === a.id ? '고름' : '고르기'}</button></span>`;
      else { const v = Gm.giftShown(s, a, g.id), gain = g.kind === 'attach' ? v : Math.round(Math.min(s.cfg.growth.statCap || 100, (a.stats[g.stat] || 0) + v) - Math.round(a.stats[g.stat] || 0)); val = `<span class="gn">+${gain}</span>`; act = why ? '' : `<span class="ac"><button class="pk-btn go" data-gg="${a.id}:${g.id}">건네기</button></span>`; }
      R += `<div class="pk-box gw-pr ${why ? 'no' : ''} ${a.id === gwPin ? 'on' : ''} ${got ? 'got' : ''}"><span class="face" style="${faceStyle(a, 42, 220, 21)}"></span><div><b class="nm">${esc(a.name)}</b>${a.id === gwPin ? '<span class="see">보던 사람</span>' : ''}<small>${STAGE[a.stage]} ${esc(a.cls)} · Lv ${a.lv}</small></div><div class="a"><span>${cur}</span>${lk}</div>${why ? `<span class="pk-why why">${esc(why)}</span>` : `<span class="pk-mut">${n ? `받은 ${n}번` : '처음'}</span>${val || '<span></span>'}${act}`}</div>`;   /* 줄 606 × 58 — 받을 수 있는 줄 · 못 받는 줄 모두 같은 높이 · 열 42 · 150 · 150 · 44 · 40 · 나머지 */
      if (g.kind === 'item' && gwPick === a.id && !why) R += `<div class="gw-itp">${itemPanel(a, g, have[g.id])}</div>`;
    }
    return wrap(R + '</div>');
  }
  function giftWinClick(e) {   // 참이면 처리함
    if (gwPop) { if (e.target.closest('[data-gwok]') || !e.target.closest('.gw-pc')) { gwPop = false; gwFlash = gfLast ? { aid: gfLast.aid, until: performance.now() + 1500 } : null; renderPopup(); setTimeout(() => { if (popup === 'gift') renderPopup(); }, 1600); } return true; }   // 팝업이 떠 있으면 다른 것은 누르지 않음
    const gs = e.target.closest('[data-gwsel]'); if (gs) { gwSel = gs.dataset.gwsel; gwPick = gwPin; gfLast = null; renderPopup(); return true; }
    const pk = e.target.closest('[data-gwpick]'); if (pk) { gwPick = +pk.dataset.gwpick; renderPopup(); return true; }
    if (e.target.closest('[data-pkopen]')) { UI.open('picks'); return true; }
    const gg = e.target.closest('[data-gg]'); if (gg) { if (!gg.disabled) giftClick(gg.dataset.gg); return true; }
    const g = (Gm.GIFTS || []).find(x => x.id === gwSel);
    if (g && g.kind === 'item') { const a = g.to === 'core' ? (gwPeople()[0] || null) : s.advs.find(x => x.id === gwPick); if (a && e.target.closest('[data-itdir], [data-itbid], [data-itcore], [data-ituse]')) { const go = e.target.closest('[data-ituse]'), was = itDraft.sure; const r = itemClick(e, a); if (go && was && g.to !== 'core' && itLast && itLast.id === g.id) gwPop = true, gfLast = { aid: a.id, gid: g.id, name: g.name, kind: 'item', txt: itLast.txt, say: root.Smithy && root.Smithy.react ? root.Smithy.react(Gm.attachTier(a)) : '' }; if (go && was) renderPopup(); return r; } }
    return false;
  }
  // ---------- 2026-12-01 화-15: 「소재 건네기」 (대장간 · 물약 상점 · 천막 공용) — agInfo · agGiveWhy · agGive ----------
  const AG_NAME = { smith: '대장장이', greta: '그레타', mira: '미라', hans: '한스' };
  const agDots = I => { const mx = I.max || 2; return `<em class="mt-dots" title="${I.stage}단계 · 가장 높은 단계 ${mx}">${'●'.repeat(Math.min(mx, I.stage))}${'○'.repeat(Math.max(0, mx - I.stage))}</em>`; };   // 화-34: 단계는 점으로 (한스는 둘까지)
  const upIc = (p, cls) => { const ic = p && (p.icon || (p.id === 'potion_up' ? 'icons/pot_01.png' : null)); return ic ? `<span class="upic${p.up ? ' up' : ''}"><img class="${cls}" src="assets/${ic}" alt="">${p.up ? '<i title="윗급">+</i>' : ''}</span>` : ''; };   // 화-34: 윗급은 기본 아이콘에 작은 표시 [임시]
  function agRows(st, who, I) {   // 막대 + 소재마다 건네기 줄 (화-15 · 화-23 한스)
    let h = '';
    h += `<div class="ag-bar"><i style="width:${Math.min(100, I.n / Math.max(1, I.need) * 100)}%"></i><b>${I.n} / ${I.need}</b></div>`;
    for (const m of I.mats) { const M = MATS[m.id] || { name: m.id }, why1 = Gm.agGiveWhy(st, who, m.id, 1), left = I.need - I.n, all = Math.min(m.have, left);
      h += `<div class="ag-row"><span class="ic">${matImg(M)}</span><span class="nm"><b>${esc(M.name)}</b><small>창고 ${m.have}개</small></span><span class="bt"><button class="ux-btn sm" data-ag="${who}:${m.id}:1" ${why1 ? 'disabled' : ''}>1개</button>${all > 5 ? `<button class="ux-btn sm" data-ag="${who}:${m.id}:5">5개</button>` : ''}<button class="ux-btn sm primary" data-ag="${who}:${m.id}:${Math.max(1, all)}" ${why1 ? 'disabled' : ''}>건네기 ${Math.max(0, all)}개</button></span>${why1 ? `<small class="ag-why">${esc(why1)}</small>` : ''}</div>`; }
    return h;
  }
  UI.agHtml = function (st, who) {
    const I = Gm.agInfo && Gm.agInfo(st, who); if (!I) return '';
    const F = (Gm.FAC || []).find(f => f.id === I.fac) || { name: '시설' };
    if (who === 'hans') { let h = `<div class="ag-box"><div class="ag-h">한스에게 소재 건네기 ${agDots(I)} <small>소재 ${I.need}개를 건네면 장식을 종류마다 하나씩 더 만들어 줍니다. <em class="tmp">[임시 글]</em></small></div>`;   // 화-23
      if (I.stage >= 2) return h + `<div class="ag-done">장식을 종류마다 둘까지 놓을 수 있습니다. <em class="tmp">[임시 글]</em></div></div>`;
      return h + agRows(st, who, I) + '</div>'; }
    let h = `<div class="ag-box"><div class="ag-h">소재 건네기 ${agDots(I)} <small>소재 ${I.need}개를 건네면 길드에 ${esc(josa(F.name, '을', '를'))} ${who === 'mira' ? '잡아 줍니다' : '놓아 줍니다'}.</small></div>`;   // 5-5의 글
    if (I.stage >= 2) { h += `<div class="ag-done">길드에 ${esc(josa(F.name, '을', '를'))} 놓을 수 있습니다.<button class="ux-btn sm primary" data-agfac="1">배치하러 가기</button></div>`;
      if (I.group === 2 && I.stage < 3) h += `<div class="ag-h ag-h2" title="소재 ${I.need}개를 더 건네면 ${esc(F.name)}에서 윗급 품목을 팝니다">더 건네기 <small>윗급 품목 <em class="tmp">[임시 글]</em></small></div>` + agRows(st, who, I);   // 화-34: 둘째 묶음
      else if (I.stage >= 3) h += `<div class="ag-done">${esc(F.name)}에서 윗급 품목을 팝니다. <em class="tmp">[임시 글]</em></div>`;
      return h + '</div>'; }
    h += agRows(st, who, I);
    return h + '</div>';
  };
  UI.agAct = function (e, st, done) {   // 눌린 곳이 「소재 건네기」면 처리하고 참
    const b = e.target.closest('[data-ag]'), f = e.target.closest('[data-agfac]');
    if (f) { if (root.Smithy && root.Smithy.isOpen && root.Smithy.isOpen()) root.Smithy.close(); if (root.PotShop && root.PotShop.isOpen && root.PotShop.isOpen()) root.PotShop.close(); UI.open('fac'); return true; }
    if (!b) return false; if (b.disabled) return true;
    const [who, m, n] = b.dataset.ag.split(':'), M = MATS[m] || { name: m }, r = Gm.agGive(st, who, m, +n);
    const I2 = r.ok ? Gm.agInfo(st, who) : null, G3 = r.ok && r.up && I2.stage === 3 && Gm.AG && Gm.AG[who];
    toast(G3 ? `${G3.name}: ${G3.up3}` : r.ok && r.up && who === 'hans' ? '한스가 장식을 하나씩 더 만들어 줍니다 — 이제 종류마다 둘까지 놓을 수 있어요.' : r.ok ? `${AG_NAME[who] || ''}에게 ${M.name} ${r.n}개를 건넸습니다. (${I2.n} / ${I2.need})` : r.why, r.ok ? (r.up ? 'unlock' : 'grow') : 'warn');   // 5-5의 글 · 화-34: 3단계가 되면 단-F의 글 · 2026-12-07 P-9 다(S-7): 한스에게 12개를 채운 순간은 「받은 것」을 말함 [임시 글] — 다른 세 사람의 2단계 글은 그대로(목록으로 보고)
    keepScroll(() => { hooks.changed(); if (done) done(); }); return true;   // P-9 가: 건넨 뒤에도 책의 쪽 스크롤을 제자리에(금고 · 책을 다시 그리기 전에 적어 둠)
  };
  // ---------- 화-17: 시설의 창 (로비의 시설을 누르면) ----------
  let facWin = null, fwSure = false;
  const FACI_FX = { sharpen: '공격력 +20%', pad: '받는 피해 −20%', seer1: '일과 함정을 푸는 빠르기 +20%', seer2: '일과 함정을 푸는 빠르기 +20%', kit: '이번 원정에서 쓰러져도 부상 없이 돌아옵니다.', potion: '싸우다 체력이 낮아지면 마십니다.', mpotion: '싸우다 마력이 모자라면 마십니다.' };   // 5-5의 글
  const upFx = id => { const P = s.cfg.prep || {}, k = v => Math.round((v || 0) * 100);   // 화-34: 윗급의 효과는 마우스를 올렸을 때만
    return { sharpen_up: `공격력 +${k(P.sharpenUp)}% · 날 세우기와 겹치지 않음`, pad_up: `받는 피해 −${k(P.padUp)}% · 덧대기와 겹치지 않음`, seer_up: `일과 함정을 푸는 빠르기 +${k(P.seerUp)}% · 점과 겹치지 않음`, potion_up: `한 병에 회복 물약의 ${P.potionUp || 2}배 · 먼저 마심 · 물약과 같은 칸` }[id] || ''; };
  // 화-20: 시설의 레벨 막대 (facLv · cfg.fac.lvNeed · 식당은 'kitchen' = s.kitUsed)
  function lvBar(fid) {
    if (!Gm.facLv) return ''; const lv = Gm.facLv(s, fid), u = fid === 'kitchen' ? (s.kitUsed || 0) : (((s.fac || {})[fid] || {}).used || 0), N = (s.cfg.fac || {}).lvNeed || [30, 60], nx = N[lv - 1];
    return `<div class="fl-lv"><b>Lv ${lv}</b>${nx != null ? `<span class="fl-bar"><i style="width:${Math.min(100, u / nx * 100)}%"></i><em>손님 ${u} / ${nx}</em></span>` : `<span class="fl-max">손님 ${u} · 가장 높은 레벨 <em class="tmp">[임시 글]</em></span>`}${lv >= 2 ? `<small>${lv - 1}G 더 받아도 됩니다 <em class="tmp">[임시 글]</em></small>` : ''}</div>`;
  }
  const nearNm = id => id === 'table' ? '테이블' : ((Gm.DECO_BY || {})[id] || {}).name || id;   // 화-23
  const formNm = it => { const f = it && Gm.decoForm ? Gm.decoForm(s, it) : null; return f && (s.pairs || {})[f] != null ? Gm.FORM[f].name : ((Gm.DECO_BY || {})[it && it.id] || {}).name || ''; };   // 찾은 짝만 이름이 바뀜
  const FAC_WHO_IMG = { smith: 'assets/npc/npc_smith_stand.webp', greta: 'assets/npc/npc_granny_stand.webp', mira: 'assets/npc/npc_seer_stand.webp' };   // 5-17: 미라의 초상
  function facWinHtml() {
    const F = (Gm.FAC || []).find(f => f.id === facWin); if (!F) return '';
    const S0 = (s.fac || {})[F.id] || { items: {} }, P = (Gm.PREP_ALL || Gm.PREP || []).filter(p => p.fac === F.id && (!p.up || S0.items[p.id])), mon = (s.month.fac || {})[F.id] || 0;
    let L = `<div class="fw-who">${FAC_WHO_IMG[F.who] ? `<img src="${FAC_WHO_IMG[F.who]}" alt="">` : ''}<div><b>${esc(F.name)}</b><small>맡은 사람 · ${esc(AG_NAME[F.who] || '')}</small><div class="fw-mon">이번 달 손님 <b>${S0.monthN || 0}명</b> · 번 돈 <b>${fmt(mon)}G</b>${Gm.facLv ? ` · 달 끝 품삯 <b>${(((s.cfg.fac || {}).wage || [10, 15, 20])[Gm.facLv(s, F.id) - 1]) || 0}G</b>` : ''}</div></div></div>`;   // 화-21: 놓여 있으면 그 달 끝에 냄
    { const H = Gm.facHelp ? Gm.facHelp(s, F.id) : []; if (H.length) L += `<div class="fw-help"><b>돕는 장식</b>${H.map(x => `<div>${esc(nearNm(x.id))} — ${esc(x.fx)}</div>`).join('')}</div>`; }   // 화-23
    const pit = s.place.items.find(o => o.id === F.id);
    let R = `<div class="fw-top"><div class="ux-h">${esc(F.name)} <small>모험가가 떠날 때 들러서 삽니다.</small></div>${pit ? `<span class="fw-bt"><button class="ux-btn sm" data-fwmv="${pit.uid}">옮기기</button><button class="ux-btn sm ${fwSure ? 'warn' : ''}" data-fwst="${pit.uid}" title="다시 놓는 데는 돈이 들지 않습니다.">${fwSure ? '한 번 더 누르면 창고에' : '창고에 두기'}</button></span>` : ''}</div>${lvBar(F.id)}`;   // 5-5: 옮기기 · 창고에 두기는 머리 오른쪽
    for (const p of P) { const it = S0.items[p.id] || { price: 2, on: true }, have = (s.mats || {})[p.mat] || 0, M = MATS[p.mat] || { name: p.mat }, f = Gm.priceFeel ? Gm.priceFeel(s, it.price, F.id) : 'fair';   // 화-20: 느끼는 값으로
      R += `<div class="fw-row${it.on ? '' : ' off'}"><div class="fw-n"><b>${upIc(p, 'fw-ic')}${esc(p.name)}</b>${p.up ? `<small title="${esc(upFx(p.id))}">기본 대신 고르는 윗급 <em class="tmp">[임시 글]</em></small>` : `<small>${FACI_FX[p.id] || ''}</small>`}${s.townOpen ? `<button class="fw-twn${it.town === false ? '' : ' on'}" data-fwt="${p.id}" title="바르톨 촌장이 연 뒤 마을 사람도 길드의 시설을 씁니다. 모험가가 먼저 쓰고 남은 것만 삽니다.">마을 사람에게 ${it.town === false ? '팔지 않음' : '팖'} <em class="tmp">[임시 글]</em></button>` : ''}</div>
        <div class="fw-p"><button data-fwp="${p.id}:-1" ${it.price <= 1 ? 'disabled' : ''}>◀</button><b>${it.price}G</b><button data-fwp="${p.id}:1" ${it.price >= 9 ? 'disabled' : ''}>▶</button><span class="kfeel ${p.up ? 'fair' : f}">${p.up ? '' : `${{ cheap: '싸다', fair: '적당', pricey: '비싸다' }[f] || ''} · `}${p.up ? '길드에서만 <em class="tmp">[임시 글]</em>' : `${p.town === 'smith' ? '대장간' : p.town === 'potion' ? '물약 상점' : p.town === 'tent' ? '천막' : '마을'}에서는 ${Gm.innPrice(s)}G`}</span></div>
        <div class="fw-m"><span class="ic sm">${matImg(M)}</span>${esc(M.name)} ${have ? `<b>${have}개</b>` : '<b class="no">재료 없음</b>'}</div>
        <button class="ux-btn sm ${it.on ? '' : 'primary'}" data-fwo="${p.id}">${it.on ? '팔기 멈춤' : '다시 팔기'}</button></div>`; }   // 5-5의 글
    return `<div class="bk2 bk-fw"><section class="bk-l">${L}</section><section class="bk-r">${R}</section></div>`;
  }
  UI.openFac = function (fid) { facWin = fid; fwSure = false; UI.open('facw'); };
  // ---------- 화-15 · 화-18: 천막 창 (미라) ----------
  function tentHtml() {
    const L = `<div class="fw-who"><img src="assets/npc/npc_seer_stand.webp" alt=""><div><b>미라의 천막</b><small>눈을 가린 점술가</small></div></div><div class="car-say"><b>미라</b> “점은 떠나는 이에게만 봅니다. 여기서는 받기만 합니다.”</div>`;
    return `<div class="bk2 bk-fw bk-tent"><section class="bk-l">${L}</section><section class="bk-r">${UI.agHtml(s, 'mira')}</section></div>`;   /* 144절 가: .bk-tent = 천막의 쪽(수행 · 시설 창도 .bk-fw라 따로 이름) */
  }
  function contractPage(a) {
    const C = s.cfg.contract, D = Gm.contractDefault(s);
    if (!ctDraft || ctDraft.aid !== a.id) ctDraft = Object.assign({ aid: a.id }, D, { pay: Math.max(D.pay, Gm.contractMinPay(s, a)) });   // 결정 48: 기본 보수가 최소 보수보다 적으면 최소 보수로
    const T = ctDraft, why = Gm.contractWhy(s, a), tw = Gm.contractTermsWhy(s, T), e = Gm.contractEval(s, a, T), r = { no: 0, maybe: 1, yes: 2 }[e.mood];
    const names = ['거절할 것 같다', '고민 중', '받아들일 것 같다'], say = [e.lowPay ? `"계약에 묶이는 만큼 월 보수는 적어도 ${e.minPay}G는 받아야겠어요."` : '"이 조건이면 혼자 일하는 게 낫겠어요."', '"음… 조금만 더 생각해 볼게요. 조건이 살짝 아쉬워요."', '"좋아요, 마스터. 잘 부탁드려요."'][r];
    const seg = (k, vals, unit, show) => `<span class="ct-seg">${vals.map(v => `<button data-ct="${k}:${v}" class="${Math.abs(v - T[k]) < 1e-9 ? 'on' : ''} ${Math.abs(v - D[k]) < 1e-9 ? 'df' : ''}">${show ? show(v) : v}${unit}</button>`).join('')}</span>`;
    const step = (k, max, unit) => `<span class="ct-step"><button data-ct="${k}:-" ${T[k] <= 0 ? 'disabled' : ''}>−</button><b>${T[k]}${unit}</b><button data-ct="${k}:+" ${T[k] >= max ? 'disabled' : ''}>+</button>${T[k] !== D[k] ? `<span class="chg">기본 ${D[k]}${unit}</span>` : ''}</span>`;
    const changed = ['weeks', 'rate', 'pay', 'sup'].some(k => Math.abs(T[k] - D[k]) > 1e-9);
    const att = Gm.attachTier(a);
    let h = `<div class="ct-of"><h3>계약 제안</h3><div class="sub">${GR[s.grade]}급 기본값 양식 · 바꾼 칸만 표시됩니다</div>
      <div class="ct-who"><span class="face" style="${faceStyle(a, 64, 335, 32)}"></span><span><b>${a.name}</b> ${STAGE[a.stage]} ${a.cls} · ${GR[a.grade]}급<br>애착 ${Math.round(a.attach)} <b class="st">${ATT_NAME[att]}</b> · 의뢰 성공 ${a.done || 0}회</span></div>
      <div class="ct-row"><span class="lb">기간</span>${seg('weeks', C.weeksOpt, '주')}<span class="rg">${C.weeksOpt.join(' · ')}주<br>기본 ${D.weeks}주</span></div>
      <div class="ct-row"><span class="lb">계약 수수료</span>${seg('rate', C.rateOpt, '%', v => Math.round(v * 100))}<span class="rg">${Math.round(C.rateOpt[0] * 100)}~${Math.round(C.rateOpt[C.rateOpt.length - 1] * 100)}% (5%)<br>기본 ${Math.round(D.rate * 100)}%</span></div>
      <div class="ct-row"><span class="lb">월 보수</span>${step('pay', C.payMax, 'G')}<span class="rg">0~${C.payMax}G (${C.step}G)<br>기본 ${D.pay}G · <b>최소 ${Gm.contractMinPay(s, a)}G</b></span></div>
      <div class="ct-row"><span class="lb">지원 한도</span>${step('sup', C.supMax, 'G')}<span class="rg">월 0~${C.supMax}G (${C.step}G)<br>기본 ${D.sup}G</span></div>
      <div class="ct-fix">고정: <em>지명 4주에 ${C.callMax}번까지 · 섭외비 0 · 범위 안 거절 없음 · 리퀘스트 우선</em></div>`;
    if (why) h += `<div class="ct-why">${why}</div>`;
    else h += `<div class="ct-react">${a.name}의 반응</div><div class="ct-meter">${names.map((n, i) => `<span class="r${i} ${i === r ? 'on' : ''}">${n}</span>`).join('')}</div><div class="ct-say">${say}</div>`;
    h += `<div class="ct-btns"><button class="rs ${changed ? '' : 'dim'}" data-ct="reset">기본값 복원</button><button class="go" data-ct="go" ${why || tw ? 'disabled' : ''}>${a.contract ? '갱신 제안하기' : '제안하기'}</button></div></div>`;
    return h;
  }
  function contractClick(cmd) {
    const a = s.advs.find(x => x.id === openAdv); if (!a || !ctDraft) return;
    const C = s.cfg.contract, D = Gm.contractDefault(s);
    if (cmd === 'reset') { ctDraft = Object.assign({ aid: a.id }, D); renderPopup(); return; }
    if (cmd === 'go') { const r = Gm.contractPropose(s, a.id, { weeks: ctDraft.weeks, rate: ctDraft.rate, pay: ctDraft.pay, sup: ctDraft.sup });
      if (r.ok) { UI.say([{ name: a.name, face: 'smile', text: r.line, adv: a }, { name: '리나', face: 'smile', text: `${a.name} 씨와 ${a.contract && a.contract.next ? '계약을 갱신했어요' : '계약을 맺었어요'}!` }], { urgent: true }); advView = 'detail'; hooks.changed(); bookSync('advs'); }   // 2026-11-20 사용자: 알림 대신 대화
      else if (r.line) { if (!UI.dlgUp()) UI.say([{ name: a.name, face: 'smile', text: r.line, adv: a }], { urgent: true }); } else toast(r.why, 'warn');   /* 133절 나-4 (V-9): 거절의 대사가 떠 있는 동안 다시 눌러도 같은 대사를 쌓지 않음(그래서 계약 뒤에 쌓인 거절이 나오지 않음) */   // 2026-11-23 버그 12: 버튼에 대한 바로 반응이라 책이 열려 있어도 바로 보여 줌
      renderPopup(); return; }
    const [k, v] = cmd.split(':'), max = { pay: C.payMax, sup: C.supMax }[k];
    if (v === '+' || v === '-') ctDraft[k] = Math.max(0, Math.min(max, ctDraft[k] + (v === '+' ? C.step : -C.step)));
    else ctDraft[k] = +v;
    renderPopup();
  }
  // 2026-11-25 개선 27: 명부 보기 책갈피 탭 (00:21 B안 결정) — 기본 · 능력치 · 애착 · 일정. 마지막 고른 보기를 기억
  let rosView = (() => { try { return localStorage.getItem('pf.rosView') || 'base'; } catch (e) { return 'base'; } })(), rosStat = -1;   // rosStat: 능력치 보기 정렬 기준 (-1 = 주력 능력치)
  const ROS_V = [['base', '기본'], ['stat', '능력치'], ['att', '애착'], ['sched', '일정']];
  const ROS_IDLE = { mates: '동료 기다림', noq: '맞는 의뢰 없음', fee: '수수료 고민', sleep: '늦잠', rain: '비 와서 쉼', req: '리퀘스트 대기', rest: '쉬는 중' };
  const rosFS = (a, i) => Math.round(Gm.finalStat(s, a, i));
  const rosVisit = a => { if (a.home || a.attach >= 100) return 1; const iv = s.cfg.adv.visitBaseWeeks * (1 + (100 - a.attach) / 50); return Math.min(1, 2 / iv); };
  const rosVisitTxt = a => { const p = rosVisit(a); return p >= 1 ? '<b class="ok">늘 길드에 옴</b>' : p >= 0.6 ? '<b>자주</b> 들름' : p >= 0.4 ? '<b>가끔</b> 들름' : '<b>드물게</b> 들름'; };   // 확률 숫자 대신 말 세 단계 (00:21 결정 · 애착 50↑ 자주 · 25↑ 가끔)
  const rosAvail = a => { const k = stOf(a), w = Math.max(0, a.until - s.week); return k === 'town' ? 0 : k === 'quest' ? 1 + w : k === 'injured' ? 20 + w : 40 + (1 - rosVisit(a)) * 10; };
  function rosSortList(list) {
    const by = rosView === 'stat' ? (a => rosStat < 0 ? rosFS(a, a.core) : rosFS(a, rosStat)) : rosView === 'att' ? (a => a.attach) : (a => -rosAvail(a));
    list.sort((x, y) => by(y) - by(x) || y.lv - x.lv || x.id - y.id); }
  const rosBar = () => `<div class="pk-seg rs-seg">${ROS_V.map(([k, n]) => `<button class="${rosView === k ? 'on' : ''}" data-rview="${k}">${n}</button>`).join('')}</div>`;   /* 140절 라: 폴더 모양의 탭 → 부품 4 갈래(네 갈래 모두) */
  function rosCols() {   /* 140절 라 (42-417 · VN-43): 표의 머리 — 13 굵게 · 아래 줄 1.5px (넷 모두 같은 머리) */
    if (rosView === 'stat') return `<div class="rs-h rc-stat"><span></span><span>이름</span><button class="${rosStat < 0 ? 'on' : ''}" data-rsort="-1" title="각자 주력 능력치로 정렬">주력${rosStat < 0 ? ' ▾' : ''}</button>${['힘', '민첩', '지력', '정신', '기교'].map((n, i) => `<button class="${rosStat === i ? 'on' : ''}" data-rsort="${i}">${n}${rosStat === i ? ' ▾' : ''}</button>`).join('')}${Gm.GON && Gm.GON(s) ? '<span class="gsh">종합</span>' : ''}</div>`;
    if (rosView === 'att') return `<div class="rs-h rc-att"><span></span><span>이름</span><span>애착 단계</span><span>애착</span><span>관계</span></div>`;
    if (rosView === 'sched') return `<div class="rs-h rc-sched"><span></span><span>이름</span><span>지금</span><span>언제 쓸 수 있나</span></div>`;
    return `<div class="rs-h rc-base"><span></span><span>이름</span><span></span><span>레벨</span></div>`; }
  /* ===== 160절 (결정 42-497 · 42-498 · 묶음 05 5절): 능력별 성장세 다섯 단계 — 지난 4주에 오른 양(a.grew · Gm.growOf의 4주) =====
     문턱[가정값]: 능력 하나 급성장 +3 · 빠름 +2 · 성장 +1 · 더딤 0 초과 · 정체 0 / 종합(다섯의 합) 급성장 +6 · 빠름 +4 · 성장 +2
     아이콘 = docs/design/improve_1218/mock.js의 GI(16 × 16 선 그림) 그대로 — 빛만이 아니라 모양으로 갈림 */
  const GS_T = { one: [3, 2, 1], all: [6, 4, 2] }, GS_NM = { 5: '급성장', 4: '빠름', 3: '성장', 2: '더딤', 1: '정체' }, GS_C = { 5: '#2a6420', 4: '#3f7a2c', 3: '#6b8a3c', 2: '#b07a1e', 1: '#9a8f80' };
  const GS_SVG = { 5: '<g fill="none" stroke="#2a6420" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5L8 2L13 5.5"/><path d="M3 10L8 6.5L13 10"/><path d="M3 14.5L8 11L13 14.5"/></g>',
    4: '<g fill="none" stroke="#3f7a2c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5L8 4L13 7.5"/><path d="M3 12.5L8 9L13 12.5"/></g>',
    3: '<g fill="none" stroke="#6b8a3c" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10L8 6L13 10"/></g>',
    2: '<g fill="none" stroke="#b07a1e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2.2 2.2"><path d="M3 10L8 6L13 10"/></g>',
    1: '<path d="M3.5 8H12.5" fill="none" stroke="#9a8f80" stroke-width="2.5" stroke-linecap="round"/>' };
  const gsLv = (v, T) => v >= T[0] ? 5 : v >= T[1] ? 4 : v >= T[2] ? 3 : v > 0 ? 2 : 1;
  const gsIco = (g, px, cls) => `<svg class="${cls || 'gi'}" width="${px}" height="${px}" viewBox="0 0 16 16" aria-hidden="true">${GS_SVG[g]}</svg>`;
  function gsWhy0(a, i) {   /* 160절 다: 정체의 까닭[출발값 · 먼저 맞는 것 하나] — 159절 보고와 같은 낱말 */
    if (stOf(a) === 'injured' || a.state === 'injured') return '부상';
    if (a.stats[i] >= (s.cfg.growth.statCap || 100)) return '상한';
    const QT = Gm.QTYPE || ['토벌', '사냥·채집', '조사', '호위·구호', '탐사'], W = (a.grew || []).filter(g => g.w > s.week - 4);
    if (!W.some(g => QT.includes(g.why))) return '원정 0건';   // 지난 4주의 성장 기록에 의뢰 유형(토벌 · 사냥·채집 · 조사 · 호위·구호 · 탐사)이 하나도 없음
    if (!W.some(g => g.why === QT[i])) return '맞는 의뢰 없음';   // 그 능력과 짝인 유형(같은 차례)의 기록이 없음
    return '';
  }
  function growDirHtml() {   /* 108절 4 · 시안 05-1 → 140절 라: 묶음 63 · 막대 12 · 풀이(빛의 점 10 × 10 + 글)를 막대의 아래에 [임시 글] */
    if (!(Gm.GON && Gm.GON(s))) return ''; const p = Gm.growGuild(s), C = ['#c0453a', '#3d8b4a', '#3a6fb0', '#8a5ab0', '#c98a2e'];
    if (!p) return `<div class="rs-gd"><div class="pk-sec">길드의 발달 방향 <small>지난 4주에 자란 능력의 비율 · 아직 없음</small></div></div>`;
    return `<div class="rs-gd"><div class="pk-sec">길드의 발달 방향 <small>지난 4주에 자란 능력의 비율</small></div><div class="b5">${p.map((v, i) => v ? `<span style="width:${v}%;background:${C[i]}"></span>` : '').join('')}</div><div class="lg5">${p.map((v, i) => `<span><i style="background:${C[i]}"></i>${Gm.STATS[i]} ${v}</span>`).join('')}</div></div><div class="pk-mut rs-note lgd">굵은 숫자는 주력 능력 · 지난 4주: ${[5, 4, 3, 2, 1].map(g => `<span>${gsIco(g, 13)}${GS_NM[g]}</span>`).join(' ')}</div>`;   /* 160절 나: 풀이 줄 */
  }
  function rosSub(a, pq) {   /* 140절 라: 이름 아래 「직업 · Lv · 상태」 — 상태의 점 · 파티의 빛 띠를 글로(「원정 중 · n조」 · 같은 파티는 같은 번호) */
    const k = stOf(a), st = a.train ? (trV7() ? `<span class="pk-doing" title="${esc(trLeft(a))}">${trDo(a)}</span>` : `<span class="pk-doing">${esc(trLeft(a))}</span>`) : k === 'quest' ? `<span class="pk-doing">원정 중${pq != null ? ` · ${pq}조` : ''}</span>` : k === 'injured' ? `부상 회복${a.until > s.week ? ' ' + (a.until - s.week) + '주' : ''}` : ST_TXT[k];
    return `${esc(a.cls)} · Lv ${a.lv} · ${st}`; }
  function rosRow(a, pq, ttl, promo) {
    const k = stOf(a), w = Math.max(0, a.until - s.week), cap = s.cfg.growth.statCap || 100;
    const head = `<span class="ux-face rs-f${starCls(a)}" style="${faceStyle(a, 44, 230, 22)}">${promo ? '<i class="star" title="전직 제안">★</i>' : ''}${ptsOf(a) ? `<i class="ptb" title="나눌 점수 [임시]">+${ptsOf(a)}</i>` : ''}${buffIco(a, 1)}</span><span class="who"><b>${ttl ? `<em class="ttl">${ttl}</em>` : ''}${a.name}</b>${starTag(a)}${qkOf(a) ? `<i class="qk1">${esc(qkOf(a).name[0])}</i>` : ''}${a.contract ? `<em class="ct-tag" title="계약 모험가 · ${a.contract.end + 1}주까지 (체결 주 ~ 체결 주 + 기간 − 1)">계약</em>` : ''}<small>${rosSub(a, pq)}</small></span>`;
    let body = '';
    if (rosView === 'stat') { const core = [0, 1, 2, 3, 4].map(i => rosFS(a, i)), GW = Gm.GON && Gm.GON(s) ? Gm.growOf(s, a) : null;   /* 160절 나: 능력마다 숫자 오른쪽에 성장세 아이콘(13) · 끝 열 종합(15) — 「▲ = 가장 많이 자란 하나」는 없앰 */
      body = `<span class="core"><b>${core[a.core]}</b><small>${['힘', '민첩', '지력', '정신', '기교'][a.core]}</small></span>` + core.map((v, i) => `<span class="sv ${i === a.core ? 'm' : ''}">${v}${GW ? gsIco(gsLv(GW.sum[i], GS_T.one), 13) : ''}<i><u style="width:${Math.min(100, v / cap * 100)}%"></u></i></span>`).join('')
        + (GW ? `<span class="gs" title="지난 4주 종합 ${GS_NM[gsLv(GW.sum.reduce((t, x) => t + x, 0), GS_T.all)]}">${gsIco(gsLv(GW.sum.reduce((t, x) => t + x, 0), GS_T.all), 15)}</span>` : ''); }
    else if (rosView === 'att') body = `<span class="am">${attMini(a)}</span><span class="rn"><b>${Math.round(a.attach)}</b><small>/100</small></span><span class="rl">${a.contract ? '<em class="ct-tag">계약</em>' : ''}${relIcons(a) || (a.contract ? '' : '<small class="mu">—</small>')}</span>`;
    else if (rosView === 'sched') { const lab = trV7() && a.train ? trDo(a) : k === 'town' ? (a.idleW >= s.week - 1 && ROS_IDLE[a.idle]) || '쉬는 중' : a.state === 'train' ? '수행 중' : k === 'quest' ? '원정 중' : k === 'injured' ? '부상 회복' : '마을 밖';
      const when = trV7() && a.train ? `<b>${trWk(a).replace('에 끝남', '')}</b> 귀환` : k === 'town' ? '<b class="pk-ok">지금 바로</b>' : k === 'quest' ? (w ? `<b>${w}주 뒤</b> 귀환` : '<b>이번 주</b> 귀환') : k === 'injured' ? (w ? `<b>${w}주 뒤</b> 회복` : '<b>이번 주</b> 회복') : rosVisitTxt(a);
      body = `<span class="tx">${lab}</span><span class="tx">${when}</span>`; }
    else body = `<span class="ic"><i class="ux-grade av-gr" style="background-image:url(assets/ui/hud/badge_${GR[a.grade]}.png)" title="${GR[a.grade]}급"></i>${condIcons(a)}${attMini(a)}${ptsOf(a) > 0 ? `<em class="pt-tag" title="나눌 점수 [임시 글]">★ 점수 ${ptsOf(a)}</em>` : ''}</span><span class="lv">Lv ${a.lv}</span>`;
    return `<button class="ux-row rs-r rv-${rosView} ${openAdv === a.id ? 'on' : ''} ${promo ? 'promo' : ''}" data-adv="${a.id}">${head}${body}</button>`; }
  function advsBookHtml(right) {
    const pty = new Map(); (s.active || []).forEach((x, qi) => x.party.forEach((id, pi) => pty.set(id, { qi, pi, col: root.Director && root.Director.partyColor ? root.Director.partyColor(x.q.id) : null })));
    const list = s.advs.filter(a => a.alive).sort((x, y) => { const px = pty.get(x.id), py = pty.get(y.id);
      if (px && py) return px.qi - py.qi || px.pi - py.pi; if (px || py) return px ? -1 : 1;
      return y.stage - x.stage || y.lv - x.lv || x.id - y.id; });
    if (openAdv == null || !list.some(a => a.id === openAdv)) openAdv = list[0] && list[0].id;
    const promo = new Set((s.proposals || []).map(p => p.id));
    if (rosView !== 'base') rosSortList(list);
    const pq = new Map(); { let n = 0; (s.active || []).forEach(x => { if (x.party && x.party.length) { n++; x.party.forEach(id => pq.set(id, n)); } }); }   /* 140절 라: 「n조」 = 원정 목록의 차례 [설계 1호의 말] */
    let h = `<div class="bk2 bk-av ros-b ${root.BOOK_ATT || 'att-b'}"><section class="bk-l"><div class="pk pk-L rs-L"><div class="pk-h">모험가 명부 <small>${list.length} / ${Gm.advCap(s)}명</small></div>${rosBar()}${rosView === 'stat' ? growDirHtml() : ''}<div class="rs-t">${rosCols()}<div class="rs-list pk-scroll rv-${rosView}">`;
    for (const a of list) h += rosRow(a, pq.get(a.id), ttlName(sampleOn(a)), promo.has(a.id));
    h += '</div></div></div>';
    const a = s.advs.find(x => x.id === openAdv);
    if (right) return h + `</section><section class="bk-r t7-r">${right(a)}</section><div class="qtip avtip" id="avTip"></div></div>`;   /* 162절: 수행 쪽 */
    return h + `</section><section class="bk-r av-main">${a ? advDetail(a) : '<div class="ux-empty">모험가가 없습니다.</div>'}</section><div class="qtip avtip" id="avTip"></div></div>`;
  }
  function advsHtml() {
    // 2026-11-12 파티 색: 의뢰 중인 파티를 의뢰 순서대로 위에 묶고, 로비 발밑 원과 같은 색으로 카드를 물들임 (1인 의뢰 포함)
    const pty = new Map(); (s.active || []).forEach((x, qi) => x.party.forEach((id, pi) => pty.set(id, { qi, pi, col: root.Director && root.Director.partyColor ? root.Director.partyColor(x.q.id) : null })));
    const list = s.advs.filter(a => a.alive).sort((x, y) => { const px = pty.get(x.id), py = pty.get(y.id);
      if (px && py) return px.qi - py.qi || px.pi - py.pi; if (px || py) return px ? -1 : 1;
      return y.stage - x.stage || y.lv - x.lv || x.id - y.id; });
    if (openAdv == null || !list.some(a => a.id === openAdv)) openAdv = list[0] && list[0].id;
    const promo = new Set((s.proposals || []).map(p => p.id));
    let h = '<div class="av"><div class="av-list">';
    for (const a of list) { const pc = pty.get(a.id) && pty.get(a.id).col; h += `<button class="ux-row ${openAdv === a.id ? 'on' : ''} ${stOf(a) === 'injured' || stOf(a) === 'quest' ? stOf(a) : ''} ${pc ? 'pty' : ''} ${promo.has(a.id) ? 'promo' : ''}" data-adv="${a.id}"${pc ? ` style="--pc:${pc}"` : ''}><span class="ux-face${starCls(a)}" style="${faceStyle(a, 44, 230, 22)}"><i class="dot ${stOf(a)}"></i>${promo.has(a.id) ? '<i class="star" title="전직 제안">★</i>' : ''}${buffIco(a, 1)}</span>
      <span><span class="nm">${a.name}</span><span class="sub">${a.cls} · ${trV7() && a.train ? trDo(a) : ST_TXT[stOf(a)]}</span></span><span class="rt"><b>Lv ${a.lv}</b></span></button>`; }
    const a = s.advs.find(x => x.id === openAdv);
    return h + '</div><div class="av-main">' + (a ? advDetail(a) : '<div class="ux-empty">모험가가 없습니다.</div>') + '</div><div class="qtip avtip" id="avTip"></div></div>';
  }
  // 목록 줄 마우스 오버: 지금 이 모험가의 상황 (상태별) + 공통 한 줄
  let avHover = null, avTimer = 0;
  // 2026-11-20 버릇 화면 (사용자 확정: 명부 줄 = 이름 옆 한 글자 · 상세 = 칭호 옆 배지 · 마우스 설명 = 뭉뚱그린 한 줄 · data/quirks.csv 설명 칸)
  const qkOf = a => { const q = a && a.quirk ? ((window.GAME_DATA && window.GAME_DATA.quirks) || []).find(q => q.key === a.quirk) || null : null; return q && s && !Gm.feeOn(s) && /수수료/.test(q.good || '') ? Object.assign({}, q, { good: q.good.split(' · ').filter(x => !/수수료/.test(x)).join(' · ') }) : q; };   /* 219절 다: 수수료 고르기를 끈 판은 버릇(이기적)의 수수료 글을 뺌 */
  const qkTip = q => `<b class="qk-h">버릇 · ${esc(q.name)}</b>${esc(q.desc || '')}`;
  function advTipHtml(a) {
    const k = stOf(a), w = Math.max(0, a.until - s.week), promo = (s.proposals || []).find(p => p.id === a.id);
    let h = `<div class="t1"><span class="ux-face" style="${faceStyle(a, 36, 190, 18)};width:40px;height:40px"></span><b>${a.name}</b><span class="ux-muted">${a.cls} Lv ${a.lv}</span></div>`;
    const tr = trV7() && a.train;   /* 210절 카 (V-58): 카드의 표(stTag)와 같은 글 — 정찰 · 작전 · 수행 */
    h += `<div class="st ${tr ? 'quest' : k}">● ${tr ? (a.train.k === 'scout' ? `${trDo(a)} · ${trWk(a).replace('에 끝남', '')} 귀환` : `${trDo(a)} · ${trWk(a)}`) : ST_TXT[k]}</div>`;
    { const q = qkOf(a); if (q) h += `<div class="row qk-row">${qkTip(q)}</div>`; }
    if (tr) { const T = trList().find(x => x.k === a.train.k); if (T) h += `<div class="row"><b>${esc(trNm(T, a.train.lv))}</b> <span class="ux-muted">${a.train.lv || 1}단계</span></div>`; else if (a.train.op && OPNM[a.train.op]) h += `<div class="row"><b>${esc(OPNM[a.train.op])}</b></div>`; }
    else if (k === 'quest') {
      const x = s.active.find(e => e.party.includes(a.id));
      if (x) {
        const T = QT[x.q.tid], d = danger(T, x.q.g), mates = x.party.filter(id => id !== a.id).map(id => (s.advs.find(b => b.id === id) || {}).name).filter(Boolean);
        h += `<div class="row"><b>${esc(cleanName(x.q))}</b>${d.n ? `<span class="skulls">${[1, 2, 3].map(n => SKULL(n <= d.n)).join('')}</span>` : ''}</div>`;
        h += `<div class="row ux-muted">${mates.length ? '동료: ' + mates.join(', ') : '혼자 떠남'} · 귀환까지 ${Math.max(1, x.back - s.week)}주</div>`;
      }
    } else if (k === 'injured') h += `<div class="row">회복까지 <b>${w}주</b>${a.injuredFrom ? ` · <span class="ux-muted">${esc(a.injuredFrom)}에서 다침</span>` : ''}</div>`;
    else if (k === 'town') {
      const GW = (s.cfg && s.cfg.growth) || {}, lvReq = GW.gradeLv || [0, 4, 10, 18, 26, 35, 45], achReq = GW.gradeAch || [0, 4, 5, 7, 7, 10, 10], n = a.grade + 1;   // 2026-11-20 balance.csv 승급 조건 (게임 규칙과 같은 값)
      h += `<div class="row">의뢰를 고르는 중</div>`;
      if (n <= 5) h += `<div class="row ux-muted">${GR[n]}급 승급까지: Lv ${Math.min(a.lv, lvReq[n])}/${lvReq[n]} · 업적 ${Math.min(a.ach, achReq[n])}/${achReq[n]}</div>`;
    } else {
      const ago = a.lastSeen != null ? s.week - a.lastSeen : null;
      h += `<div class="row">애착 <b>${ATT_NAME[Gm.attachTier(a)]}</b> <span class="ux-muted">(${Math.round(a.attach)})</span></div>`;
      h += `<div class="row ux-muted">${ago == null ? '아직 길드에 온 기록이 없음' : ago === 0 ? '이번 주에 다녀감' : '마지막 방문 ' + ago + '주 전'}</div>`;
    }
    if (promo) h += `<div class="promo">★ 전직 제안: <b>${promo.opts.join(' / ')}</b></div>`;
    const CB_ = root.GuildCombat ? root.GuildCombat.make(root.GAME_DATA) : null;
    if (CB_ && CB_.ok) { const u = CB_.unit(a, i => Gm.finalStat(s, a, i), Gm.eqOf(a), 0); h += `<div class="foot">${Gm.STATS[a.core]} ${Math.round(Gm.finalStat(s, a, a.core))} · 공격 ${Math.round(u.atk)} · 체력 ${Math.round(u.maxHp)}<span class="gold"><i></i>${fmt(Math.round(a.wallet || 0))}G</span></div>`; }
    return h;
  }
  function advTipBind(b) {
    const show = () => {
      const r = b.querySelector(`.ux-row[data-adv="${avHover}"]`), tip = b.querySelector('#avTip'), a = s.advs.find(x => x.id === avHover);
      if (!r || !tip || !a) { if (tip) tip.classList.remove('on'); return; }
      tip.innerHTML = advTipHtml(a); tip.classList.remove('sktip'); tip.classList.add('on');
      const list = b.querySelector('.av-list, .rs-list'), top = r.offsetTop - list.scrollTop + list.offsetTop;
      tip.style.left = (list.offsetLeft + list.offsetWidth + 4) + 'px';
      tip.style.top = Math.max(0, Math.min(top - 4, b.clientHeight - tip.offsetHeight - 8)) + 'px';
    };
    b.onmouseover = e => {
      const sk = e.target.closest('.sk[data-sk]');   // 장착 스킬 오버: 칸 바로 아래(공간 없으면 위)에 뜸
      if (sk) { clearTimeout(avTimer); avTimer = setTimeout(() => { const a = s.advs.find(x => x.id === openAdv), k = a && a.skills[+sk.dataset.sk], tip = b.querySelector('#avTip'); if (!k || !tip) return;
        avHover = null; tip.innerHTML = skillTipHtml(a, k); tip.classList.add('on', 'sktip'); const br = b.getBoundingClientRect(), r = sk.getBoundingClientRect();
        let top = r.bottom - br.top + 6; if (top + tip.offsetHeight > b.clientHeight - 8) top = r.top - br.top - tip.offsetHeight - 6;
        tip.style.left = Math.min(r.left - br.left, b.clientWidth - tip.offsetWidth - 8) + 'px'; tip.style.top = top + 'px'; }, 200); return; }
      const r = e.target.closest('.ux-row[data-adv]'); if (!r) return; const id = +r.dataset.adv; if (id === avHover) return; clearTimeout(avTimer); avTimer = setTimeout(() => { avHover = id; show(); }, 200); };
    b.onmouseout = e => {
      const sk = e.target.closest('.sk[data-sk]'); if (sk) { if (sk.contains(e.relatedTarget)) return; clearTimeout(avTimer); const t = b.querySelector('#avTip'); if (t) t.classList.remove('on', 'sktip'); return; }
      const r = e.target.closest('.ux-row[data-adv]'); if (!r || r.contains(e.relatedTarget)) return; clearTimeout(avTimer); avHover = null; const t = b.querySelector('#avTip'); if (t) t.classList.remove('on'); };
    if (avHover != null) show();
  }
  // 책: 칭호 버튼 → 누르면 드롭다운 (신입 + 달성한 칭호는 고를 수 있음 · 못 얻은 칭호는 흐리게 조건 표시). 고르면 a.title 저장 (2026-11-13)
  function titleDD(a) {
    const got = sampleTitles(a), on = sampleOn(a);
    const opt = (k, nm, fx) => `<button class="tdo${k === on ? ' on' : ''}" data-tpick="${k}"><b>${nm}</b><em>${fx}</em></button>`;
    const q = qkOf(a);
    return `<div class="av-ttl"><button class="av-tbtn" data-tsel="1" title="칭호 바꾸기"><span>${ttlName(on)}</span><i>▾</i></button>${q ? `<span class="qkb">${esc(q.name)}<i class="tip">${qkTip(q)}</i></span>` : ''}<div class="av-tdd">`
      + opt(-1, '신입', '기본 칭호 · 효과 없음') + got.map(k => opt(k, TITLE_CAT[k][0], TITLE_CAT[k][2])).join('')
      + `<div class="tdh">아직 못 얻은 칭호</div>` + TITLE_CAT.map((_, k) => k).filter(k => !got.includes(k)).map(k => `<div class="tdo lock"><b>${TITLE_CAT[k][0]}</b><em>${TITLE_CAT[k][1]}</em></div>`).join('') + '</div></div>';
  }
  // 화-31: 신입 2 — 로비의 손님 · 견주어 받는 창 · 방출 · 「다음 신입까지」 (63절: newcomerInfo · s.guest · guestTake · guestPass · dismiss · dismissWhy · dismissCost)
  let nwDraft = null;   // { aid, sure }
  const NW_WHY = { away: '길드에 있을 때만 내보낼 수 있습니다 (원정 · 수행 · 준비 중이 아닐 때)', last: '마지막 한 사람은 내보낼 수 없습니다', owner: '그 사람의 부탁이나 승급 시험이 열려 있습니다', none: '손님이 없습니다', tut: '튜토리얼이 끝난 뒤에 내보낼 수 있습니다' };   // [임시 글] · tut: 5-65 (P-19 · 85절 dismissWhy) [임시 글 — 아키]
  const nwWhy = w => NW_WHY[w] || '지금은 내보낼 수 없습니다';   // 5-65: 모르는 까닭이 와도 낱말이나 undefined가 보이지 않게 [임시 글]
  const pctOf = x => Math.round((x || 0) * 100);
  const nwCostTxt = () => { const C = Gm.dismissCost(s); return `명성 <b>${fmt(Math.floor(C.fame[0]))} → ${fmt(Math.floor(C.fame[1]))}</b> · 경험자가 올 확률 <b>${pctOf(C.expRate[0])}% → ${pctOf(C.expRate[1])}%</b>`; };
  function nwCard(a, guest) {   // 견주는 칸 하나
    const I = Gm.attachInfo ? Gm.attachInfo(a) : { name: '' }, RS = Gm.RISK || [], SP = Gm.SPEND || [], SO = Gm.SOCIAL || [];
    const st = a.stats.map((v, i) => `<span class="${i === a.core ? 'core' : ''}"><em>${STAT_NM[i]}</em><b>${Math.round(v)}</b></span>`).join('');
    return `<div class="nw-card ${guest ? 'g' : ''}"><div class="nw-top"><span class="face" style="${faceStyle(a, 64, 335, 32)}"></span><span><i class="nw-tag">${guest ? '손님' : '내보낼 사람'}</i><b>${esc(a.name)}</b>${starTag(a)}<br>Lv ${a.lv} · ${STAGE[a.stage]} ${esc(a.cls)}</span></div>
      <div class="nw-st">${st}</div>
      <div class="nw-row"><em>성향</em>${RS[a.risk] || ''} · ${SP[a.spend] || ''} · ${SO[a.social] || ''}</div>
      <div class="nw-row"><em>버릇</em>${a.quirk ? esc(qkOf(a) ? qkOf(a).name : a.quirk) : '없음'}</div>${SK2ON_() && a.sk2 ? `<div class="nw-row"><em>스킬</em>${a.sk2.map(k => sk2One(k.id, true)).join(' ')}</div>` : ''}
      <div class="nw-row"><em>애착</em>${guest ? '처음 옴 (0)' : `${Math.round(a.attach)} · ${esc(I.name || '방랑자')}`}${!guest && I.step >= 4 ? ' <i class="nw-set">정착</i>' : ''}</div>
      ${guest ? '' : `<div class="nw-row"><em>해낸 의뢰</em>${a.done || 0}장 · 길드에 온 지 ${Math.max(0, s.week - (a.joined || 0))}주</div>`}</div>`;
  }
  function guestPage(a) {   // 손님과 내보낼 사람을 나란히 (왼쪽 명부에서 고름)
    const g = s.guest.adv, why = Gm.dismissWhy(s, a.id), sure = nwDraft && nwDraft.aid === a.id && nwDraft.sure;
    let h = `<div class="nw-pg"><div class="nw-head"><b>찾아온 손님</b> — 길드에 자리가 없어 이번 주까지 머뭅니다. 받으려면 한 사람을 내보냅니다. <em class="tmp">[임시 글]</em><br><small>왼쪽 명부에서 내보낼 사람을 고르면 나란히 봅니다.</small></div>`;
    h += `<div class="nw-two">${nwCard(g, true)}${nwCard(a, false)}</div>`;
    h += `<div class="nw-cost">${esc(josa(a.name, '을', '를'))} 내보내면: ${nwCostTxt()} <em class="tmp">[임시 글]</em></div>`;
    h += `<div class="nw-go"><button class="ux-btn" data-gst="pass">보내기</button><button class="ux-btn primary ${sure ? 'warn' : ''}" data-gst="take" ${why ? 'disabled' : ''}>${sure ? '되돌릴 수 없습니다 — 한 번 더 누르면 받습니다' : `받기 (${esc(a.name)} 내보냄)`}</button></div>`;
    if (why) h += `<div class="gf-why">${esc(nwWhy(why))}</div>`;
    return h + '</div>';
  }
  function dismissPage(a) {
    const why = Gm.dismissWhy(s, a.id), sure = nwDraft && nwDraft.aid === a.id && nwDraft.sure, rare = [a.rareW && '레어 무기', a.rareA && '레어 장신구'].filter(Boolean);
    let h = `<div class="nw-pg"><div class="gf-who"><span class="face" style="${faceStyle(a, 64, 335, 32)}"></span><span><b>${esc(a.name)}</b> Lv ${a.lv} ${STAGE[a.stage]} ${esc(a.cls)}<br>길드에서 내보냅니다. <em class="tmp">[임시 글]</em></span></div>`;
    h += `<div class="nw-cost big">${nwCostTxt()}</div>`;
    h += `<ul class="nw-lose"><li>그 사람과 쌓은 것(레벨 · 애착 ${Math.round(a.attach)} · 동료와의 사이)은 사라집니다.</li><li>장비는 그 사람이 가져갑니다.${rare.length ? ` <b>${rare.join(' · ')}</b>는 창고로 돌아옵니다.` : ''}</li><li>이미 끝낸 리퀘스트와 받은 보상은 그대로입니다.</li><li>빈 자리는 다음 신입이 올 때 채워집니다.</li></ul><em class="tmp">[임시 글]</em>`;
    h += `<div class="nw-go"><button class="ux-btn" data-sub="advs">그만두기</button><button class="ux-btn primary ${sure ? 'warn' : ''}" data-dsm="1" ${why ? 'disabled' : ''}>${sure ? '되돌릴 수 없습니다 — 한 번 더 누르면 내보냅니다' : '방출'}</button></div>`;
    if (why) h += `<div class="gf-why">${esc(nwWhy(why))}</div>`;
    return h + '</div>';
  }
  function nwClick(e) {   // 참이면 처리함
    const a = s.advs.find(x => x.id === openAdv); if (!a) return false;
    const d = e.target.closest('[data-dsm]'), g = e.target.closest('[data-gst]'); if (!d && !g) return false;
    const b = d || g; if (b.disabled) return true;
    if (g && g.dataset.gst === 'pass') { const nm = s.guest ? s.guest.adv.name : ''; Gm.guestPass(s); toast(`${josa(nm, '을', '를')} 돌려보냈습니다.`, 'warn'); nwDraft = null; advView = 'detail'; hooks.changed(); renderPopup(); return true; }
    if (!(nwDraft && nwDraft.aid === a.id && nwDraft.sure)) { nwDraft = { aid: a.id, sure: true }; renderPopup(); return true; }
    const r = d ? Gm.dismiss(s, a.id) : Gm.guestTake(s, a.id);
    if (!r.ok) { toast(r.why ? nwWhy(r.why) : '하지 못했습니다.', 'warn'); nwDraft = null; renderPopup(); return true; }
    if (g) { toast(`${josa(r.adv.name, '이', '가')} 길드에 들어왔습니다. ${josa(a.name, '은', '는')} 길드를 떠났습니다.`, 'grow'); openAdv = r.adv.id; } else { toast(`${josa(a.name, '이', '가')} 길드를 떠났습니다. (명성 ${fmt(Math.floor(r.fame[0]))} → ${fmt(Math.floor(r.fame[1]))})`, 'warn'); openAdv = null; }
    nwDraft = null; advView = 'detail'; hooks.changed(); UI.hud(); renderPopup(); return true;
  }
  let gstEl = null, gstKey = '';
  function guestChip() {   // 로비: 손님이 한 주 동안 서 있음 [임시 표시]
    if (!s || !stage) return;
    if (!gstEl) { gstEl = document.createElement('button'); gstEl.id = 'guestChip'; gstEl.onclick = () => { if (!s.guest) return; advView = 'guest'; nwDraft = null; const L = s.advs.filter(a => a.alive && !Gm.dismissWhy(s, a.id)).sort((x, y) => x.lv - y.lv || x.attach - y.attach); if (L[0]) openAdv = L[0].id; UI.open('advs'); } }   // 내보낼 사람의 첫 자리: 내보낼 수 있는 사람 가운데 레벨 · 애착이 가장 낮은 사람
    if (!gstEl.isConnected) stage.ui.appendChild(gstEl);
    const g = s.guest && s.guest.adv, off = !g || (root.Town && root.Town.active) || !root.Lina || !root.Lina.headPos;
    const key = off ? 'off' : g.id + '|' + g.lv; if (key === gstKey) return; gstKey = key;
    gstEl.hidden = off; if (off) return;
    gstEl.style.left = 'auto'; gstEl.style.right = '16px'; gstEl.style.top = '40px';   /* 139절 11 (VN-44): 화면 가운데 → 오른쪽 「원정 중」 판(오른쪽 16 · 위 96)의 위 [출발값] */
    gstEl.title = '찾아온 손님 — 눌러서 보기'; gstEl.innerHTML = `<span class="face" style="${faceStyle(g, 40, 210, 20)}"></span><span><i>손님</i><b>${esc(g.name)}</b> Lv ${g.lv} ${esc(g.cls)}</span><em class="tmp">[임시]</em>`;
  }
  function advCareerPage(a) {   // 책: 오른쪽 책갈피 "경력" — 선택한 모험가의 경력 전체
    return `<div class="av-career"><div class="av-ch"><div class="ux-portrait xs"><i style="${faceStyle(a, 56, 140, 32)}"></i></div><div><b>${a.name}</b><span>${STAGE[a.stage]} ${a.cls}</span></div><em>의뢰 성공 <b>${a.done}</b>회</em></div><ul class="career">${a.career.slice().reverse().map(c => `<li${c.pal ? ' class="pal"' : ''}><span class="w">${Gm.dateLabel(c.week)}</span>${c.pal ? '<span>' + c.text.replace('♥', '<b class="ht">♥</b>') + '</span>' : c.text}</li>`).join('') || '<li class="none">아직 기록이 없습니다.</li>'}</ul></div>`;
  }
  /* ===== 142절 (결정 42-428 · V-17 · K-53): 책의 모험가 카드 — 칸마다 높이를 못박음(머리 0 · 까닭과 단추 140 · 세 줄 212 · 두 단 302 · 스킬 532 · 계약 658 / 716) =====
     시안 docs/design/mockups/v7_1217/src/V7_1217_advcard_after · full (1920 px — .pk의 zoom 1/1.12로 그대로) · 든 것이 적어도 아래 칸이 올라오지 않음 · 글은 코드의 것 그대로 */
  function advCardBK(a, xp, need, cap, path) {
    let h = `<div class="av-sealw" aria-hidden="true"><div class="av-seal"><b>${GR[a.grade]}</b></div></div><div class="pk pk-R acd">`;
    /* 나. 머리 — 열 96 · 나머지 · 232 / 줄 20 · 32 · 26 · 20 · 초상은 네 줄에 걸침 */
    const CB = root.GuildCombat ? root.GuildCombat.make(root.GAME_DATA) : null, U = CB && CB.ok ? CB.unit(a, i => Gm.finalStat(s, a, i), Gm.eqOf(a), 0) : null;
    const vb = (k, nm, w, tx) => `<div class="acd-vb ${k}"><span class="k">${nm}</span><i class="trk"><u style="width:${w}%"></u><em>${tx}</em></i></div>`;
    let bars = '';
    if (U) { const hp = Math.round(U.maxHp), mp = Math.round(U.maxMp), iw = a.state === 'injured' ? Math.max(0, a.until - s.week) : 0, itot = Math.max(iw, a.injuredAt != null ? a.until - a.injuredAt : iw + 1), ipc = iw ? Math.max(8, Math.round((itot - iw) / Math.max(1, itot) * 100)) : 100;   /* 부상이면 회복한 만큼만 · 「부상 n주」(지금 그대로) */
      bars = vb('hp' + (iw ? ' inj' : ''), '체력', ipc, iw ? `부상 ${iw}주` : `${fmt(hp)}/${fmt(hp)}`) + vb('mp', '마력', 100, `${fmt(mp)}/${fmt(mp)}`); }
    bars += vb('ex', '경험치', xp, a.lv >= cap ? '상한' : fmt(Math.floor(a.xp)) + '/' + fmt(Math.round(need)));
    const tr = (k, v, tip) => `<span><em>${k}</em><b>${v}</b><i class="tip">${tip}</i></span>`;
    h += `<div class="acd-h"><div class="acd-pc"><div class="ux-portrait sm${starCls(a)}"><i style="${faceStyle(a, 104, 250, 56)}"></i>${buffIco(a, 2)}</div><b>Lv ${a.lv}</b></div>`
      + `<div class="acd-c r1">${titleDD(a)}</div><div class="acd-wal r1" title="모험가 소지금 (식사·물약·장비 구매에 씀)">소지금<i></i><b>${fmt(Math.round(a.wallet || 0))}G</b></div>`
      + `<div class="acd-c acd-nm r2"><b class="anm">${a.name}</b>${starTag(a)}<span class="cl">${STAGE[a.stage]} ${path}</span></div>`
      + `<div class="acd-c r3">${stTag(a)}</div><div class="acd-c acd-trs av-trt r4${(Gm.RISK[a.risk] + Gm.SPEND[a.spend] + Gm.SOCIAL[a.social]).length > 6 ? ' tt' : ''}">${tr('모험심', Gm.RISK[a.risk], TRAIT_TXT.risk[a.risk])}${tr('소비', Gm.SPEND[a.spend], TRAIT_TXT.spend[a.spend])}${tr('사교', Gm.SOCIAL[a.social], TRAIT_TXT.social[a.social])}</div>`
      + `<div class="acd-bars">${bars}</div></div>`;
    /* 다. 까닭 + 단추 — 까닭(또는 좋아하는 선물)은 「선물」 단추의 위 · 사이 18 */
    const gfOff = Gm.giftGive && a.state !== 'town', gfId = gfOff ? ((Gm.GIFTS || []).find(g => ((s.gifts || {})[g.id] || 0) > 0) || (Gm.GIFTS || [])[0] || {}).id : null;
    const why = gfOff ? Gm.giftWhy(s, a, gfId) || '' : '', like = a.likeKnown && a.like ? ((Gm.GIFTS || []).find(g => g.id === a.like) || {}).name || '' : '';
    const nt = why ? `<span class="acd-nt">${esc(why)}</span>` : like ? `<span class="acd-nt like">좋아하는 선물: <b>${esc(like)}</b></span>` : '';   /* 둘이 함께면 까닭만 [출발값] */
    const PV = Gm.potView ? Gm.potView(s, a) : null;   /* 179절: 켠 판에서만 — 열린 것만 */
    const gt = PV ? `<div class="acd-gt acd-trs av-trt">${tr('성장형', PV.type || '?', PV.type ? `${PV.type} — ${GT_TIP[PV.tk]}` : '8주를 지켜보면 알게 됩니다')}</div>` : '';   /* 179절 나 (42-535): 왼쪽은 얼굴 · 단추 줄의 왼쪽 끝 · 높이는 「좋아하는 선물」과 가운데 */
    h += `<div class="acd-ac">${gt}${Gm.giftGive ? '' : nt}<div class="acd-bs"><button class="pk-btn" data-sub="advs:career">📜 경력 보기</button>${Gm.dismiss ? '<button class="pk-btn red" data-sub="advs:dismiss">방출</button>' : ''}`
      + `${ptsOf(a) ? `<button class="pk-btn pt" data-sub="advs:pts">★ 점수 나누기 <b>${ptsOf(a)}</b></button>` : ''}${Gm.giftGive ? `<span class="acd-bw">${nt}<button class="pk-btn${gfOff ? ' off' : ''}" data-sub="advs:gift">🎁 선물</button></span>` : ''}`
      + `${Gm.contractOpen(s) ? `<button class="pk-btn go" data-sub="advs:contract">✍ ${a.contract ? '계약 갱신 · 조건' : '계약 제안'}</button>` : ''}</div></div>`;
    /* 라. 세 줄 묶음 — 애착 · 받은 것 · 길드에서 쓴 것(두 줄까지) */
    let inf = '';
    if (Gm.attachInfo) { const I = Gm.attachInfo(a); inf += `<p><em class="lb">애착 ${Math.round(a.attach)}</em>${attMini(a)}<span class="nx">${esc(attNextTxt(a))} <span class="tmp">[임시 글]</span></span></p><p><em class="lb">받은 것</em><span class="g">${I.got.map(esc).join(' · ')}</span></p>`; }
    { const N = (s.cfg.fac || {}).keepN || 20, nm = k => ((Gm.PREP || []).find(p => p.id === k) || {}).name || k, L = a.useN && Gm.PREP ? (Gm.PREP || []).map(p => p.id).filter(k => a.useN[k] > 0).map(k => `<span class="u1">${esc(nm(k))} <b>${a.useN[k] % N}</b> / ${N}</span>`) : [];
      inf += `<p class="w2"><em class="lb">길드에서 쓴 것</em><span class="us">${L.join(' · ')}</span></p>`; }
    h += `<div class="acd-inf">${inf}</div>`;
    /* 마. 장비 · 물약 / 능력치 — 두 단(190 · 394 · 틈 22) */
    const slots = CB ? [['무기', CB.WEAPON[a.core]], ['방어구', CB.ARMOR[a.core]], ['장신구', Gm.gearType ? Gm.gearType(a.core, 2, a.accStat) : CB.ACC[(a.core + 2) % 5]]] : [];
    const EQ = Gm.eqOf(a), EI = Gm.eqItems ? Gm.eqItems(s, a) : [], wq = Gm.wishOf ? Gm.wishOf(s, a) : null;
    let wish = '<div class="acd-wish"><div>모으는 것 없음</div></div>';   // [임시 글]
    if (wq) { const wit = (((root.GAME_DATA || {}).content || {}).items || []).find(i => i.id === wq.id), wnm = wit ? wit.name : '장비';
      wish = `<div class="acd-wish" title="${GR[wq.g]}급 ${esc(wnm)} ${fmt(wq.price)}G · ${Gm.SPEND[a.spend]} 성향이라 ${fmt(wq.need)}G가 모이면 삼"><div>모으는 중: <b>${esc(wnm)}</b></div><div class="wb"><i><u style="width:${Math.min(100, wq.have / Math.max(1, wq.need) * 100)}%"></u></i><b>${fmt(Math.min(wq.have, wq.need))}/${fmt(wq.need)}G</b></div></div>`; }
    let eq = '<div class="av-eq acd-eq"><div class="pk-sec">장비</div><div class="acd-sl3">';
    for (const [si, [nm, type]] of slots.entries()) {
      const gg = EQ[si], it = EI.length ? EI[si] : gg >= 0 ? gearItem(type, gg) : null;
      const rr = si === 0 && a.rareW ? `공격력 +${a.rareW.atk}` : si === 2 && a.rareA ? `${STAT_NM[a.rareA.stat]} +${a.rareA.v}` : '';
      eq += it ? `<span class="ux-slot ${rr ? 'rare' : ''}" data-g="${gg}" data-gt="${it.id}"${rr ? ` data-rare="${rr}"` : ''}><img src="assets/${it.icon}" alt="">${enhBadge(Gm.enhLv ? Gm.enhLv(s, it.id) : ((a.enh || {})[type]) || 0)}${rr ? '<i class="rarebx">레어</i>' : ''}</span>` : `<span class="ux-slot empty" data-ph="${nm}" title="${nm}: 없음"></span>`; }
    const carry = (CB && CB.C.potionCarry[a.spend]) || 3, pg = Math.min(1, s.grade), pot = ITEMS_.find(i => i.id === (pg ? 'pot_03' : 'pot_01')), p2 = a.pots2 || 0;
    eq += `</div>${wish}<div class="pk-sec">물약${p2 ? ` <small>물약 ${a.pots || 0} · 윗급 ${p2}</small>` : ''}</div><div class="acd-sl3 p">`;
    for (let k = 0; k < 3; k++) eq += k >= (a.pots || 0) && k < (a.pots || 0) + p2 ? `<span class="ux-slot pot upic up" data-g="${pg}" title="윗급 물약"><img src="assets/${pot ? pot.icon : ''}" alt=""><i>+</i></span>` : k < (a.pots || 0) ? `<span class="ux-slot pot" data-g="${pg}"${pot ? ` data-pt="${pot.id}"` : ''}><img src="assets/${pot ? pot.icon : ''}" alt=""></span>` : k < carry ? '<span class="ux-slot pot empty" data-ph=""></span>' : '<span class="ux-slot pot locked" title="소비 성향 때문에 들고 다니지 않음"></span>';
    eq += '</div></div>';
    const anim = advAnimFor !== a.id; advAnimFor = a.id;
    const GW = Gm.GON && Gm.GON(s) ? Gm.growOf(s, a) : null;
    let st = `<div class="av-st acd-st${anim ? ' anim' : ''}${PV ? ' ap' : ''}"><div class="pk-sec">능력치${a.st0 ? ` <small class="acd-s0">처음 왔을 때 (${Math.max(0, s.week - (a.joined || 0))}주 전)</small>` : ''}</div>`;
    for (let i = 0; i < 5; i++) {
      const base = Math.min(s.cfg.growth.statCap, a.stats[i]), fin = Math.min(100, Gm.finalStat(s, a, i)), plus = fin - base, core = (a.line || [a.core]).includes(i);
      const bar = `<span class="ibar"><i class="f" style="width:${base}%;--w:${Math.max(1, base)}"></i>${plus > 0 ? `<i class="p" style="left:${base}%;width:${plus}%"></i>` : ''}${a.st0 && a.st0[i] < base - 0.5 ? `<i class="s0" style="left:${a.st0[i]}%"></i>` : ''}</span>`;
      const gv = GW ? GW.sum[i] : 0, gl = GW ? gsLv(gv, GS_T.one) : 0, w0 = gl === 1 ? gsWhy0(a, i) : '';
      const gwT = !GW ? '' : gl >= 3 ? `${gsIco(gl, 13, 'gi2')}<b style="color:${GS_C[gl]}"> +${gv}</b> ${GW.by[i].map(x => `${esc(x.why)} +${x.d}`).join(' · ')}` : gl === 2 ? `${gsIco(2, 13, 'gi2')}<b style="color:${GS_C[2]}"> +${(Math.round(gv * 10) / 10).toFixed(1)}</b> · 곧 +1` : `${gsIco(1, 13, 'gi2')}<b style="color:${GS_C[1]}"> 0</b>${w0 ? ` · <span class="w0">${w0}</span>` : ''}`;   /* 160절 다: [아이콘] + 오른 양(그 단계의 빛) + 까닭 · 더딤 「+0.4 · 곧 +1」 · 정체 「0 · 까닭」 · 다섯 줄 모두 */
      const gw = [plus > 0 ? `<b class="eq">장비 +${Math.round(plus)}</b>` : '', gwT].filter(Boolean).join(' · ');   /* 145절 다 (42-448): 장비의 덤은 아랫줄 맨 앞 「장비 +n」 · 「 · 」 뒤에 자란 표시 · 108절 4: ▲ = +1 이상 · ▲▲ = +3 이상 · 자라지 않으면 아랫줄이 빈 채로(줄 높이는 같음) */
      st += `<div class="acd-sr${core ? ' c' : ''}"><span class="k">${Gm.STATS[i]}</span>${bar}${PV ? `<span class="apt ap${PV.apt[i] || 'q'}" title="${APT_TIP[PV.apt[i] || '?']}">${PV.apt[i] || '?'}</span>` : ''}<span class="v">${Math.round(base)}</span><span class="gw">${gw}</span></div>`;
    }
    if (U) { const more = `치명타 ${Math.round(U.crit * 1000) / 10}% · 공격 속도 +${Math.round((U.speed - 1) * 1000) / 10}% · 방어 ${Math.round(U.def)} · ${['앞줄', '가운데', '뒷줄'][U.row]}`;
      st += `<div class="acd-cb" title="${more}"><span>공격<b>${Math.round(U.atk)}</b></span><span>방어<b>${Math.round(U.def)}</b></span></div>`; }
    st += '</div>';
    h += `<div class="acd-bd">${eq}${st}</div>`;
    /* 바. 스킬 — 칸 58 · 이름 13 · 설명 13 / 18 */
    let sk;
    if (SK2ON_()) { const S2 = sk2Card(a); sk = `<div class="pk-sec">스킬 <small>${S2.n} / ${S2.N}</small></div><div class="acd-skr">${S2.row}</div>`; }
    else { let sl = ''; for (let i = 0; i < 5; i++) { const k = a.skills[i];
        sl += k ? `<span class="sk" data-sk="${i}"><span class="ux-slot skslot" data-line="${k.line}"><img src="assets/icons/${skillIcon(k)}" alt=""></span><em>${skillName(k).name}</em></span>` : '<span class="sk empty"><span class="ux-slot skslot empty" data-ph=""></span><em>빈 칸</em></span>'; }
      sk = `<div class="pk-sec">스킬 <small>${a.skills.length} / 5</small></div><div class="acd-skr k5">${sl}</div>`; }   /* 스킬 스물이 꺼진 판: 칸 다섯을 같은 칸에(70 × 5 + 틈 10 × 4 = 390) */
    h += `<div class="av-sk acd-sk">${sk}</div>`;
    /* 사. 계약 상자 — 맨 아래 46 · 계약 모험가가 아니면 빈 채로 */
    h += contractBox(a);
    advFlip = false;
    return h + '</div>';
  }
  function advDetail(a) {
    // 2026-11-23 사용자 A안: 경력 · 계약은 탭을 만들지 않고 맨 위 「← 명부로」 단추로 되돌아감
    if (document.getElementById('pop').classList.contains('book') && advView === 'career') return bkBack('advs', '명부로') + advCareerPage(a);
    if (document.getElementById('pop').classList.contains('book') && advView === 'contract') return bkBack('advs', '명부로') + contractPage(a);
    if (document.getElementById('pop').classList.contains('book') && advView === 'gift') return bkBack('advs', '명부로') + giftPage(a);   // 2026-12-01 화-4
    if (document.getElementById('pop').classList.contains('book') && advView === 'pts') return bkBack('advs', '명부로') + ptsPage(a);   // 화-28
    if (document.getElementById('pop').classList.contains('book') && advView === 'dismiss') return bkBack('advs', '명부로') + dismissPage(a);   // 화-31
    if (document.getElementById('pop').classList.contains('book') && advView === 'guest') { if (s.guest) return bkBack('advs', '명부로') + guestPage(a); advView = 'detail'; }   // 화-31
    const G = s.cfg.growth, cap = Gm.lvCapOf(s, a), need = G.lvA * Math.pow(a.lv, G.lvB), xp = a.lv >= cap ? 100 : Math.min(100, a.xp / need * 100);
    const path = a.cls1 === a.cls ? a.cls : `${a.cls1} → ${a.cls}`;
    const BK = document.getElementById('pop').classList.contains('book');   // 책 펼침판: 애착·다음 장비 빼고 막대 안에 수치
    if (BK) return advCardBK(a, xp, need, cap, path);   /* 142절: 책의 카드는 칸을 못박은 advCardBK로 (아래의 BK 갈래는 쓰지 않음 · 책이 아닌 갈래는 그대로) */
    // 머리
    let h = `${BK ? `<div class="av-sealw" aria-hidden="true"><div class="av-seal"><b>${GR[a.grade]}</b></div></div>` : ''}<div class="av-head">${BK ? '<div class="pcol">' : ''}<div class="ux-portrait sm${starCls(a)}"><i style="${faceStyle(a, 104, 260, 60)}"></i>${buffIco(a, 2)}</div>${BK ? `<b class="plv">Lv ${a.lv}</b></div>` : ''}<div class="who">${document.getElementById('pop').classList.contains('book') ? titleDD(a) : ''}
      <div class="nm"><span class="anm">${a.name}</span>${starTag(a)} <i class="ux-grade" style="background-image:url(assets/ui/hud/badge_${GR[a.grade]}.png)"></i><span class="cls">${STAGE[a.stage]} ${path}</span><i class="br"></i>${stTag(a)}${BK ? `<i class="br br2"></i><span class="av-trt"><span><em>모험심</em>${Gm.RISK[a.risk]}<i class="tip">${TRAIT_TXT.risk[a.risk]}</i></span><span><em>소비</em>${Gm.SPEND[a.spend]}<i class="tip">${TRAIT_TXT.spend[a.spend]}</i></span><span><em>사교</em>${Gm.SOCIAL[a.social]}<i class="tip">${TRAIT_TXT.social[a.social]}</i></span></span>` : ''}${(() => { const AT = [0, 30, 60, 90, 100], t = Gm.attachTier(a), lo = AT[t], hi = AT[t + 1] || 100, pct = t >= 3 ? 100 : Math.min(100, (a.attach - lo) / (hi - lo) * 100); return `<span class="av-att" title="애착 ${ATT_NAME[t]} (${Math.round(a.attach)})"><span class="att-a">♥ ${Math.round(a.attach)}</span><span class="att-b"><em>${['방랑자', '새내기', '동반자', '토박이'][t]}</em><i class="trk"><i style="width:${pct}%"></i></i></span></span>`; })()}<span class="gold av-wal" title="모험가 소지금 (식사·물약·장비 구매에 씀)"><em class="wl">소지금</em><i></i>${fmt(Math.round(a.wallet || 0))}G</span></div>
      ${(() => { const CBH = root.GuildCombat ? root.GuildCombat.make(root.GAME_DATA) : null; if (!(CBH && CBH.ok)) return ''; const u = CBH.unit(a, i => Gm.finalStat(s, a, i), Gm.eqOf(a), 0); const hp = Math.round(u.maxHp), mp = Math.round(u.maxMp); const iw = a.state === 'injured' ? Math.max(0, a.until - s.week) : 0, itot = Math.max(iw, a.injuredAt != null ? a.until - a.injuredAt : iw + 1), ipc = iw ? Math.max(8, Math.round((itot - iw) / Math.max(1, itot) * 100)) : 100;   // 부상 표시 (2026-11-16 결정 · 11-17 구현): 부상이면 체력 막대를 회복한 만큼만 채우고 '부상 N주'
      if (BK) return `<div class="hm"><div class="vb hp${iw ? ' inj' : ''}"><span class="k">체력</span><i class="trk"><i${iw ? ` style="width:${ipc}%"` : ''}></i><em class="bv">${iw ? `부상 ${iw}주` : `${fmt(hp)}/${fmt(hp)}`}</em></i></div><div class="vb mp"><span class="k">마력</span><i class="trk"><i></i><em class="bv">${fmt(mp)}/${fmt(mp)}</em></i></div><div class="vb ex"><span class="k">경험치</span><i class="trk"><i style="width:${xp}%"></i><em class="bv">${a.lv >= cap ? '상한' : fmt(Math.floor(a.xp)) + '/' + fmt(Math.round(need))}</em></i></div></div>`; return `<div class="hm"><div class="vb hp"><span class="k">체력</span><i class="trk"><i></i></i><b>${hp}</b></div><div class="vb mp"><span class="k">마력</span><i class="trk"><i></i></i><b>${mp}</b></div></div>`; })()}
      ${BK ? '' : `<div class="lv"><b>Lv ${a.lv}</b><div class="ux-bar blue"><i style="width:${xp}%"></i></div><span>${a.lv >= cap ? '레벨 상한' : '다음 레벨까지 ' + fmt(need - a.xp)}</span></div>`}</div></div>`;
    const gfOff = Gm.giftGive && a.state !== 'town', gfId = gfOff ? ((Gm.GIFTS || []).find(g => ((s.gifts || {})[g.id] || 0) > 0) || (Gm.GIFTS || [])[0] || {}).id : null;   // 화-4: 길드에 없으면 선물 단추를 끄고 giftWhy의 글을 그대로
    if (BK) h += `<div class="av-acts"><button data-sub="advs:career">📜 경력 보기</button>${Gm.dismiss ? `<button class="dm-btn" data-sub="advs:dismiss">방출</button>` : ''}${ptsOf(a) ? `<button class="pt-btn" data-sub="advs:pts">★ 점수 나누기 <b>${ptsOf(a)}</b></button>` : ''}${Gm.giftGive ? `<button data-sub="advs:gift">🎁 선물</button>${gfOff ? `<small class="gf-off">${esc(Gm.giftWhy(s, a, gfId) || '')}</small>` : ''}` : ''}${a.likeKnown && a.like ? `<small class="av-like">좋아하는 선물: <b>${esc(((Gm.GIFTS || []).find(g => g.id === a.like) || {}).name || '')}</b></small>` : ''}${Gm.contractOpen(s) ? `<button class="p" data-sub="advs:contract">✍ ${a.contract ? '계약 갱신 · 조건' : '계약 제안'}</button>` : ''}</div>`;   // 2026-11-23 책 단순화 1: 경력 · 계약 제안은 탭 대신 상세 안 단추
    h += contractBox(a);   // 2026-11-17 V2: 계약 모험가면 조건 상자
    if (BK && a.useN && Gm.PREP) { const N = (s.cfg.fac || {}).keepN || 20, nm = k => ((Gm.PREP || []).find(p => p.id === k) || {}).name || k, L = (Gm.PREP || []).map(p => p.id).filter(k => a.useN[k] > 0).map(k => `${esc(nm(k))} <b>${a.useN[k] % N}</b> / ${N}`);
      if (L.length) h += `<div class="av-use"><em>길드에서 쓴 것</em>${L.join(' · ')}</div>`; }
    if (BK && Gm.attachInfo) { const I = Gm.attachInfo(a); h += `<div class="av-att5"><em>애착 ${Math.round(a.attach)}</em>${attMini(a)}<small>${esc(attNextTxt(a))} <em class="tmp">[임시 글]</em></small>${I.got.length ? `<small class="got">받은 것: ${I.got.map(esc).join(' · ')}</small>` : ''}</div>`; }   // 화-26   // 화-22: 쓴 적이 있는 갈래만 · 다음에 몸에 남을 때까지
    // 장비
    const CB_ = root.GuildCombat ? root.GuildCombat.make(root.GAME_DATA) : null, GE = s.cfg.gear;
    const slots = CB_ ? [['무기', CB_.WEAPON[a.core]], ['방어구', CB_.ARMOR[a.core]], ['장신구', Gm.gearType ? Gm.gearType(a.core, 2, a.accStat) : CB_.ACC[(a.core + 2) % 5]]] : [];   // 화-10: 장신구의 종류는 규칙(gearType)이 정함
    // 다음 장비까지: 구매 조건 = 세트 가격 × (1 + 소비 성향 여유분 × 0.5) 이상 모이면 삼 (game_core 장비 구매와 같은 식)
    const EQ = Gm.eqOf(a), EI = Gm.eqItems ? Gm.eqItems(s, a) : [], wq = Gm.wishOf ? Gm.wishOf(s, a) : null;   // 2026-12-01 화-10: 세 칸은 eqItems · 머리의 막대는 위시리스트(wishOf)
    let nx;
    if (!wq) nx = `<span class="av-next max">모으는 것 없음</span>`;   // [임시 글]
    else { const wit = (((root.GAME_DATA || {}).content || {}).items || []).find(i => i.id === wq.id), wnm = wit ? wit.name : '장비';
      nx = `<span class="av-next" title="${GR[wq.g]}급 ${esc(wnm)} ${fmt(wq.price)}G · ${Gm.SPEND[a.spend]} 성향이라 ${fmt(wq.need)}G가 모이면 삼"><em>모으는 중: ${esc(wnm)}</em><span class="ux-bar"><i style="width:${Math.min(100, wq.have / Math.max(1, wq.need) * 100)}%"></i></span><b>${fmt(Math.min(wq.have, wq.need))}/${fmt(wq.need)}G</b></span>`; }
    let eq = '<div class="av-eq"><div class="ux-h">장비' + (BK ? '' : nx) + '</div><div class="eqgrid">';
    for (const [si, [nm, type]] of slots.entries()) {
      const gg = EQ[si], it = EI.length ? EI[si] : gg >= 0 ? gearItem(type, gg) : null;   // 화-10: 장신구는 accStat의 것 (전사에게 목걸이 → 반지)
      const tip = it ? `${nm} · ${Gm.gearName ? Gm.gearName(s, it.id) || it.name : it.name}\n${[it.atk && '공격 ' + it.atk, it.def && '방어 ' + it.def, it.mdef && '마방 ' + it.mdef, it.hp && '체력 ' + it.hp, it.mp && '마력 ' + it.mp].filter(Boolean).join(' · ')}` : nm + ': 없음';
      const rr = si === 0 && a.rareW ? `공격력 +${a.rareW.atk}` : si === 2 && a.rareA ? `${STAT_NM[a.rareA.stat]} +${a.rareA.v}` : '';   // 화-30: 레어의 덤
      eq += it ? `<span class="ux-slot ${rr ? 'rare' : ''}" data-g="${gg}" data-gt="${it.id}"${rr ? ` data-rare="${rr}"` : ''}><img src="assets/${it.icon}" alt="">${enhBadge(Gm.enhLv ? Gm.enhLv(s, it.id) : ((a.enh || {})[type]) || 0)}${rr ? '<i class="rarebx">레어</i>' : ''}</span>` : `<span class="ux-slot empty" data-ph="${nm}" title="${tip}"></span>`;
    }
    // 물약 3칸: 가진 수만큼 채움, 소비 성향으로 못 드는 칸은 잠금 (절약 1 · 보통 2 · 낭비 3)
    const carry = (CB_ && CB_.C.potionCarry[a.spend]) || 3, pg = Math.min(1, s.grade), pot = ITEMS_.find(i => i.id === (pg ? 'pot_03' : 'pot_01'));
    const p2 = a.pots2 || 0, upP = ((Gm.PREP_ALL || []).find(p => p.id === 'potion_up')) || {};   // 화-34: 윗급 물약은 따로 세고 칸에 작은 표시
    eq += '</div>' + (BK ? `<div class="av-wish">${nx}</div>` : '') + '<div class="ux-h" style="margin-top:12px">물약' + (BK ? '' : ' <small>최대 ' + carry + '개 (' + Gm.SPEND[a.spend] + ')</small>') + (p2 ? ` <small class="pot-up">물약 ${a.pots || 0} · 윗급 ${p2}</small>` : '') + '</div><div class="potgrid">';
    for (let k = 0; k < 3; k++) eq += k >= (a.pots || 0) && k < (a.pots || 0) + p2 ? `<span class="ux-slot pot upic up" data-g="${pg}" title="윗급 물약"><img src="assets/${pot ? pot.icon : ''}" alt=""><i>+</i></span>` : k < (a.pots || 0) ? `<span class="ux-slot pot" data-g="${pg}"${pot ? ` data-pt="${pot.id}"` : ''}><img src="assets/${pot ? pot.icon : ''}" alt=""></span>` : k < carry ? '<span class="ux-slot pot empty" data-ph=""></span>' : '<span class="ux-slot pot locked" title="소비 성향 때문에 들고 다니지 않음"></span>';
    eq += '</div></div>';
    // 능력치: 10칸 × 10점 (상한 100). 칸 안은 아래에서부터 차오름. 주 능력치 = 주황, 장비 보너스 = 초록
    const anim = advAnimFor !== a.id; advAnimFor = a.id;
    let st = `<div class="av-st${anim ? ' anim' : ''}"><div class="ux-h">능력치${a.st0 ? `<small class="s0-key"><i></i>처음 왔을 때 (${Math.max(0, s.week - (a.joined || 0))}주 전)</small>` : ''}</div>`;   // 2026-11-24 개선 26
    const GW = Gm.GON && Gm.GON(s) ? Gm.growOf(s, a) : null;   /* 108절 4 · 시안 05-1: 지난 4주에 오른 능력 — ▲ +숫자와 꼬리표(규칙의 기록 그대로) */
    for (let i = 0; i < 5; i++) {
      const base = Math.min(s.cfg.growth.statCap, a.stats[i]), fin = Math.min(100, Gm.finalStat(s, a, i)), plus = fin - base, core = (a.line || [a.core]).includes(i);
      let cells = '';
      for (let c = 0; c < 10; c++) {
        const lo = c * 10, fb = Math.max(0, Math.min(10, base - lo)) * 10, ft = Math.max(0, Math.min(10, fin - lo)) * 10;   // 이 칸의 바탕·장비 포함 채움(%)
        cells += `<span class="cell" style="--i:${c};--r:${i}">${ft > fb ? `<i class="bn" style="--t:${100 - ft}%;--b:${fb}%"></i>` : ''}${fb > 0 ? `<i class="${core ? 'cr' : 'gd'}" style="--t:${100 - fb}%"></i>` : ''}</span>`;
      }
      if (BK) cells = `<span class="ibar"><i class="f" style="width:${base}%;--w:${Math.max(1, base)}"></i>${plus > 0 ? `<i class="p" style="left:${base}%;width:${plus}%"></i>` : ''}${a.st0 && a.st0[i] < base - 0.5 ? `<i class="s0" style="left:${a.st0[i]}%"></i>` : ''}</span>`;   // 2026-11-24 개선 26: 처음 왔을 때 눈금   // 책: 물감 번짐 막대 (색은 능력치 100 기준으로 진해짐)
      st += `<div class="srow ${core ? 'core' : ''}"><span class="k">${Gm.STATS[i]}</span><span class="cells">${cells}</span><span class="v">${Math.round(base)}${plus > 0 ? `<span class="ux-plus"> +${Math.round(plus)}</span>` : ''}</span></div>`;
      if (GW && GW.sum[i] > 0) st += `<div class="gw-tag" style="margin:-2px 0 4px 44px;font-size:12px;color:#3d6b2c">${GW.sum[i] >= 3 ? '▲▲' : GW.sum[i] >= 1 ? '▲' : ''} <b>+${GW.sum[i]}</b> <span style="color:#7a5c3c">${GW.by[i].map(x => `${esc(x.why)} +${x.d}`).join(' · ')}</span></div>`;   /* 108절 4 [임시]: ▲ = +1 이상 · ▲▲ = +3 이상 */
    }
    // 전투 수치 4개 (세부는 마우스 오버)
    if (CB_ && CB_.ok) {
      const u = CB_.unit(a, i => Gm.finalStat(s, a, i), Gm.eqOf(a), 0);
      const more = `치명타 ${Math.round(u.crit * 1000) / 10}% · 공격 속도 +${Math.round((u.speed - 1) * 1000) / 10}% · 방어 ${Math.round(u.def)} · ${['앞줄', '가운데', '뒷줄'][u.row]}`;
      st += `<div class="cbs" title="${more}"><span>공격 <b>${Math.round(u.atk)}</b></span><span>방어 <b>${Math.round(u.def)}</b></span></div>`;
    }
    st += '</div>';
    h += `<div class="av-body">${eq}${st}</div>`;
    if (BK) {   // 책: 탭·쪽지 없이 장비처럼 "스킬" 칸 한 줄 (성향 = 머리 칸, 전직·경력 = 오른쪽 책갈피, 칭호 = 머리 버튼)
      let sl = '';
      for (let i = 0; i < 5; i++) { const k = a.skills[i];
        if (!k) { sl += '<span class="sk empty"><span class="ux-slot skslot empty" data-ph=""></span><em>빈 칸</em></span>'; continue; }
        sl += `<span class="sk" data-sk="${i}"><span class="ux-slot skslot" data-line="${k.line}"><img src="assets/icons/${skillIcon(k)}" alt=""></span><em>${skillName(k).name}</em></span>`; }
      advFlip = false;
      if (SK2ON_()) { const S2 = sk2Card(a); return h + `<div class="av-sk"><div class="ux-h">스킬 <small>${S2.n} / ${S2.N}</small></div><div class="skrow">${S2.row}</div>${S2.info}</div>`; }   /* 115절 나-1 */
      return h + `<div class="av-sk"><div class="ux-h">스킬 <small>${a.skills.length} / 5</small></div><div class="skrow">${sl}</div></div>`;
    }
    // 아래 탭: 스킬(기본) · 전직 · 성향 · 경력. 항상 하나가 펼쳐져 있음
    const BOOKP = document.getElementById('pop').classList.contains('book');
    const TABS = BOOKP ? [['skill', '스킬'], ['career', '경력']] : [['skill', '스킬'], ['path', '전직'], ['trait', '성향'], ['career', '경력']];   // 책: 성향은 머리 성향 칸(마우스 올리면 설명)으로 옮겨 쪽지에서 뺌
    if ((advTab === 'title' && !BOOKP) || (BOOKP && ['trait', 'path', 'title'].includes(advTab))) advTab = 'skill';   // 책: 성향 = 머리 칸, 전직 = 오른쪽 책갈피, 칭호 = 머리 버튼
    h += `<div class="av-tabs"><div class="ux-tabs">${TABS.map(([k, n]) => `<button data-atab="${k}" class="${advTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (advTab === 'skill') {
      let sl = '';
      for (let i = 0; i < 5; i++) {
        const k = a.skills[i];
        if (!k) { sl += '<span class="sk empty"><span class="ux-slot skslot empty" data-ph=""></span><em>빈 칸</em></span>'; continue; }
        const n = skillName(k);
        sl += `<span class="sk" data-sk="${i}"><span class="ux-slot skslot" data-line="${k.line}"><img src="assets/icons/${skillIcon(k)}" alt=""></span><em>${n.name}</em></span>`;
      }
      if (SK2ON_()) { const S2 = sk2Card(a); h += `<div class="av-tb${advFlip ? ' flip' : ''}"><div class="ux-h">스킬 <small>${S2.n} / ${S2.N}</small></div><div class="skrow">${S2.row}</div>${S2.info}</div>`; }   /* 115절 나-1 */
      else h += `<div class="av-tb${advFlip ? ' flip' : ''}"><div class="ux-h">장착 스킬 <small>${a.skills.length} / 5</small></div><div class="skrow">${sl}</div></div>`;
    }
    else if (advTab === 'path') h += `<div class="av-tb${advFlip ? ' flip' : ''}"><div class="ux-h">전직의 길</div>${pathHtml(a)}</div>`;
    else if (advTab === 'trait') {
      const C = (CB_ && CB_.C) || {}, AT = [0, 30, 60, 90, 100], tier = Gm.attachTier(a), lo = AT[tier], hi = AT[tier + 1];
      // 수치는 내부 규칙에만 두고 화면에는 행동 문장으로 보여 줌 (위험 → '모험심'으로 표시). 말투는 모험심·사교에서 정해지므로 뺌
      const TXT = TRAIT_TXT;
      const ATT_TXT = ['아직 길드에 마음을 두지 않았습니다. 언제든 떠날 수 있습니다.', '길드에 정이 들기 시작했습니다.', '길드를 믿고 오래 머무르려 합니다.', '이 마을과 길드를 자기 집처럼 여깁니다.'];
      const row = (k, v, txt) => `<div class="trow"><span class="tk">${k}</span><span class="ux-tag">${v}</span><span class="fx">${txt}</span></div>`;
      h += `<div class="av-tb av-trait${advFlip ? ' flip' : ''}">
        <div class="tatt"><span class="tk">애착</span><span class="ux-tag gold">${ATT_NAME[tier]}</span>${tier < 3 ? `<span class="ux-bar att"><i style="width:${Math.min(100, (a.attach - lo) / (hi - lo) * 100)}%"></i></span><span class="num">${Math.round(a.attach)} / ${hi}</span><span class="ux-muted">다음 단계 ${ATT_NAME[tier + 1]}</span>` : `<span class="num">${Math.round(a.attach)}</span>`}</div>
        <div class="tatt-txt">${ATT_TXT[tier]}</div>
        ${BOOKP ? (() => { const c = sampleCond(a), FP = [a.hunger || 0, a.hunger || 0, a.hunger || 0], TP = [a.fatigue || 0, a.fatigue || 0, a.fatigue || 0]; return `<div class="tcond"><span class="tk">배고픔</span><i class="ci">${ICON.meat}</i><span class="ux-tag">${FOOD_N[c.food]}</span><span class="ux-bar food"><i style="width:${FP[c.food]}%"></i></span><span class="tk">피로</span><i class="ci">${ICON.moon}</i><span class="ux-tag">${TIRED_N[c.tired]}</span><span class="ux-bar tired"><i style="width:${TP[c.tired]}%"></i></span></div>`; })() : ''}
        ${row('모험심', Gm.RISK[a.risk], TXT.risk[a.risk])}${row('소비', Gm.SPEND[a.spend], TXT.spend[a.spend])}${row('사교', Gm.SOCIAL[a.social], TXT.social[a.social])}</div>`;
    }
    else if (advTab === 'title') {
      const got = sampleTitles(a), on = sampleOn(a);
      const chip = (k, have) => `<span class="tchip${k === on ? ' on' : ''}${have ? '' : ' lock'}" title="${TITLE_CAT[k][1]}"><b>${TITLE_CAT[k][0]}</b><em>${TITLE_CAT[k][2]}</em></span>`;
      h += `<div class="av-tb av-title${advFlip ? ' flip' : ''}"><div class="tnow"><span class="tk">지금 칭호</span>${on >= 0 ? `<b>「${TITLE_CAT[on][0]}」</b><span class="ux-plus">${TITLE_CAT[on][2]}</span><span class="ux-muted">${TITLE_CAT[on][1]}</span>` : '<b>「신입」</b><span class="ux-muted">기본 칭호 · 효과 없음</span>'}</div>
        <div class="ux-h">달성한 칭호 <small>칭호 규칙은 준비 중</small></div><div class="tchips"><span class="tchip${on < 0 ? ' on' : ''}" title="처음부터 (기본 칭호)"><b>신입</b><em>효과 없음</em></span>${got.map(k => chip(k, true)).join('')}</div>
        <div class="ux-h">아직 못 얻은 칭호</div><div class="tchips">${TITLE_CAT.map((_, k) => k).filter(k => !got.includes(k)).map(k => chip(k, false)).join('')}</div></div>`;
    }
    else if (advTab === 'career') h += `<div class="av-tb${advFlip ? ' flip' : ''}"><div class="ux-h">경력 <small>의뢰 성공 ${a.done}회</small></div><ul class="career">${a.career.slice().reverse().map(c => `<li${c.pal ? ' class="pal"' : ''}><span class="w">${Gm.dateLabel(c.week)}</span>${c.pal ? '<span>' + c.text.replace('♥', '<b class="ht">♥</b>') + '</span>' : c.text}</li>`).join('')}</ul></div>`;
    advFlip = false;
    return h + '</div>';
  }
  function pathHtml(a) { // 발견한 직업에 대해 이 모험가의 조건 달성도 (능력치 막대와 같은 10칸 칸으로)
    const disc = s.discovered || {}, rows = [];
    const list = a.stage === 1 ? Gm.CLASS2 : a.stage === 2 && !a.fin ? Gm.CLASS3.filter(c => c.from === a.cls) : [];
    for (const c of list) {
      if (!disc[c.name]) continue;
      const ks = Object.keys(c.req), ok = ks.every(k => a.stats[k] >= c.req[k]);
      const bars = ks.map(k => {
        const v = Math.min(100, a.stats[k]), r = c.req[k]; let cells = '';
        for (let i = 0; i < 10; i++) { const f = Math.max(0, Math.min(10, v - i * 10)) * 10; cells += `<span class="cell">${f > 0 ? `<i class="${+k === a.core ? 'cr' : 'gd'}" style="--t:${100 - f}%"></i>` : ''}</span>`; }
        return `<div class="srow"><span class="k">${Gm.STATS[k]}</span><span class="cells">${cells}<i class="goal" style="left:${r / 10 * 13 - 1}px" title="필요 ${r}"></i></span><span class="v ${v >= r ? 'ok' : ''}">${Math.floor(a.stats[k])} / ${r}</span></div>`;
      }).join('');
      rows.push(`<div class="pcls"><div class="pn"><b>${c.name}</b>${ok ? '<span class="ux-tag town">조건 충족</span>' : ''}${c.town ? `<span class="ux-muted">${c.town}</span>` : ''}</div>${bars}</div>`);
    }
    return `<div class="av-path">${rows.join('') || '<p class="muted">아직 발견한 직업이 없습니다. 모험가가 조건을 채우면 길이 드러납니다.</p>'}</div>` + (a.stage === 1 && !s.built['관리소'] ? '<p class="muted small">2차 전직을 하려면 모험가 관리소(E급 시설)가 필요합니다.</p>' : '');
  }

  // ---------- 전직 제안 (M3-3) ----------
  // 전직 제안 (docs/design/popup_promo.md): 왼쪽 = 제안 받은 모험가 목록 / 오른쪽 = 머리(초상화·애착·수락 확률) · 능력치 10칸 · 선택지 카드 · 보류
  let promoSel = null;
  const ro = n => { const c = n.charCodeAt(n.length - 1) - 0xAC00, j = c % 28; return n + (c >= 0 && c <= 11171 && j && j !== 8 ? '으로' : '로'); };   // ㄹ 받침·받침 없음 → 로
  const cells10 = (v, cls, extra) => { let h = ''; for (let i = 0; i < 10; i++) { const f = Math.max(0, Math.min(10, v - i * 10)) * 10; h += `<span class="cell">${f > 0 ? `<i class="${cls}" style="--t:${100 - f}%"></i>` : ''}</span>`; } return `<span class="cells">${h}${extra || ''}</span>`; };
  function promoHtml() {
    const ps = (s.proposals || []).filter(p => s.advs.some(a => a.id === p.id));
    if (!ps.length) return '<div class="ux-empty pm-none">지금은 전직 제안이 없습니다. 모험가가 조건을 채우면 리나가 매달 초에 알려 드려요.</div>';
    if (!ps.some(p => p.id === promoSel)) promoSel = ps[0].id;
    const list = ps.map(p => { const a = s.advs.find(x => x.id === p.id);
      return `<button class="ux-row promo ${p.id === promoSel ? 'on' : ''}" data-psel="${a.id}"><span class="ux-face${starCls(a)}" style="${faceStyle(a, 44, 230, 22)}"><i class="star">★</i></span><span><span class="nm">${a.name}</span><span class="sub">${a.cls} · ${p.to}차 제안</span></span><span class="rt"><b>Lv ${a.lv}</b></span></button>`; }).join('');
    const p = ps.find(x => x.id === promoSel), a = s.advs.find(x => x.id === p.id);
    const tier = Gm.attachTier(a), chance = Math.min(1, [0.40, 0.65, 0.90, 1.00][tier] * (p.to === 2 ? 1.2 : 0.9) + (Gm.upg(s, '관리소') ? (s.cfg.promo.upAccept || 0.1) : 0));   // game_core decidePromotion 과 같은 식
    // 머리
    let h = `<div class="pm-top"><div class="pm-head"><div class="ux-portrait sm${starCls(a)}"><i style="${faceStyle(a, 104, 260, 60)}"></i>${buffIco(a, 2)}</div><div class="who">
      <div class="nm">${a.name} ${badge(a.grade)}<span class="cls">${STAGE[a.stage]} ${a.cls} · Lv ${a.lv}</span><span class="ux-tag town">${p.to}차 전직 제안</span></div>
      <div class="pm-bar"><em>애착</em><div class="ux-bar"><i style="width:${Math.min(100, a.attach)}%"></i></div><span><b>${Math.round(a.attach)}</b> ${ATT_NAME[tier]}</span></div>
      <div class="pm-bar"><em>수락 확률</em><div class="ux-bar blue"><i style="width:${chance * 100}%"></i></div><span><b>약 ${Math.round(chance * 100)}%</b></span></div></div></div>`;
    // 능력치 10칸 (모험가 팝업과 같은 칸)
    h += `<div class="pm-st"><div class="ux-h">능력치</div>` + [0, 1, 2, 3, 4].map(i => { const core = (a.line || [a.core]).includes(i), v = Math.min(100, a.stats[i]);
      return `<div class="srow ${core ? 'core' : ''}"><span class="k">${Gm.STATS[i]}</span>${cells10(v, core ? 'cr' : 'gd')}<span class="v">${Math.floor(a.stats[i])}</span></div>`; }).join('') + '</div></div>';
    // 선택지 카드
    const g0 = Gm.growthOf(a);
    const cards = p.opts.map(n => {
      const c = Gm.CLASS2.find(x => x.name === n) || Gm.CLASS3.find(x => x.name === n); if (!c) return '';
      const g1 = Gm.growthOf(Object.assign({}, a, { stage: p.to, line: c.line, fin: !!c.fin })), can = Object.keys(c.req).every(k => a.stats[k] >= c.req[k]);   // 정상 제안은 늘 조건 충족. 예전 저장·디버그 대비
      const req = Object.keys(c.req).map(k => { const r = c.req[k], v = a.stats[k], ok = v >= r;
        return `<div class="srow"><span class="k">${Gm.STATS[k]}</span>${cells10(Math.min(100, v), +k === a.core ? 'cr' : 'gd', `<i class="goal" style="left:${r / 10 * 12 - 1}px" title="필요 ${r}"></i>`)}<span class="v ${ok ? 'ok' : 'no'}">${ok ? '✓' : '✕'} ${Math.floor(v)}/${r}</span></div>`; }).join('');
      const grow = [0, 1, 2, 3, 4].map(i => { const d = g1[i] - g0[i], cl = d > 0.001 ? 'up' : d < -0.001 ? 'dn' : '';
        return `<div class="gr ${cl}"><span class="k">${Gm.STATS[i]}</span><span class="b0">${g0[i].toFixed(1)}</span><span class="ar">${cl === 'up' ? '▲' : cl === 'dn' ? '▼' : '→'}</span><b>${g1[i].toFixed(1)}</b></div>`; }).join('');
      const evo = a.skills.filter(k => c.line.includes(k.line)).map(k => { const k1 = { line: k.line, form: n };
        return `<div class="evo"><img src="assets/icons/${skillIcon(k)}" alt=""><span>${skillName(k).name}</span><i>→</i><img src="assets/icons/${skillIcon(k1)}" alt=""><b>${skillName(k1).name}</b></div>`; }).join('') || '<div class="ux-muted evo none">없음 (바탕 능력치가 이 직업 조건에 없음)</div>';
      return `<div class="pm-card ${can ? '' : 'off'}"><div class="ct"><b>${n}</b><span class="ux-tag">${c.fin ? '2차 종결 · Lv 상한 50' : p.to === 2 ? '3차로 이어짐 · Lv 상한 40' : '3차'}</span></div>
        <div class="sec">조건</div><div class="reqs">${req}</div>
        <div class="sec">레벨업 성장 <small>(레벨마다 오르는 양)</small></div><div class="grs">${grow}</div>
        <div class="sec">스킬 진화</div>${evo}
        ${can ? `<button class="ux-btn primary pm-go" data-promo="${a.id}" data-cls="${n}">${ro(n)} 전직 승인</button>` : '<button class="ux-btn pm-go off" disabled>조건 부족 · 전직 불가</button>'}</div>`; }).join('');
    h += `<div class="pm-cards">${cards}</div><div class="pm-foot"><button class="ux-btn" data-hold="${a.id}">보류</button><span class="ux-muted">보류하거나 모험가가 거절해도 벌칙은 없고, 3개월 뒤 다시 제안합니다.</span></div>`;
    return `<div class="pm"><div class="pm-side"><div class="ux-h">제안 <small>${ps.length}명</small></div><div class="pm-list">${list}</div></div><div class="pm-main">${h}</div></div>`;
  }
  // ---------- 책: 전직 제안 장 (2026-11-13) ----------
  // 제안이 있으면 왼쪽 위 = 제안 목록, 오른쪽 = 직업 선택 카드 / 고른 모험가에게 제안이 없으면 오른쪽 = 전직의 길 (직업별 조건 달성도)
  // 달성도 = 직업 조건 능력치마다 min(1, 지금 / 필요)의 평균. 아직 발견하지 못한 직업은 이름을 ??? 로 가림 (조건 막대는 보임)
  const bpCands = a => a.stage === 1 ? Gm.CLASS2 : a.stage === 2 && !a.fin ? Gm.CLASS3.filter(c => c.from === a.cls) : [];
  const bpProg = (a, c) => { const ks = Object.keys(c.req); return ks.reduce((t, k) => t + Math.min(1, a.stats[k] / c.req[k]), 0) / ks.length; };
  const bpBar = (a, k, r) => { const v = Math.min(100, a.stats[k]), ok = a.stats[k] >= r;
    return `<div class="pq"><span class="k">${Gm.STATS[k]}</span><span class="ibar"><i class="f${+k === a.core ? ' cr' : ''}" style="width:${v}%;--w:${Math.max(1, v)}"></i><i class="goal" style="left:${r}%"></i></span><span class="v ${ok ? 'ok' : ''}">${Math.floor(a.stats[k])}<small>/${r}</small></span></div>`; };
  function promoBookHtml() {
    const disc = s.discovered || {}, ps = (s.proposals || []).filter(p => s.advs.some(a => a.id === p.id && a.alive));
    const alive = s.advs.filter(a => a.alive);
    if (promoSel == null || !alive.some(a => a.id === promoSel)) promoSel = ps.length ? ps[0].id : (alive[0] && alive[0].id);
    const best = a => { let b = null; for (const c of bpCands(a)) { const g = bpProg(a, c); if (!b || g > b.g) b = { c, g }; } return b; };
    const row = (a, sub, extra, cls) => `<button class="ux-row ${cls || ''} ${a.id === promoSel ? 'on' : ''}" data-psel="${a.id}"><span class="ux-face${starCls(a)}" style="${faceStyle(a, 44, 230, 22)}">${cls === 'promo' ? '<i class="star">★</i>' : ''}</span><span><span class="nm">${a.name}</span><span class="sub">${sub}</span></span>${extra || ''}<span class="rt"><b>Lv ${a.lv}</b></span></button>`;
    let L = '';
    if (ps.length) L += `<div class="ux-h">전직 제안 <small>${ps.length}명</small></div><div class="av-list st-d pm-l">` + ps.map(p => { const a = s.advs.find(x => x.id === p.id); return row(a, `${a.cls} · ${p.to}차 제안 (${p.opts.join(' · ')})`, '', 'promo'); }).join('') + '</div>';
    const rest = alive.filter(a => !ps.some(p => p.id === a.id)).map(a => ({ a, b: best(a) })).sort((x, y) => (y.b ? y.b.g : -1) - (x.b ? x.b.g : -1));
    L += `<div class="ux-h">전직의 길 <small>가장 가까운 직업</small></div><div class="av-list st-d pm-l">` + rest.map(({ a, b }) => {
      if (!b) return row(a, `${a.cls} · 전직 완료`, '<span class="pg done">완료</span>');
      const nm = disc[b.c.name] ? b.c.name : '???', pc = Math.round(b.g * 100);
      return row(a, `${a.cls} → ${nm}`, `<span class="pg"><span class="ibar"><i class="f" style="width:${pc}%;--w:${Math.max(1, pc)}"></i></span><b>${pc}%</b></span>`); }).join('') + '</div>';
    const a = s.advs.find(x => x.id === promoSel); if (!a) return `<div class="bk2 bk-av bk-pm"><section class="bk-l">${L}</section><section class="bk-r"></section></div>`;
    const p = ps.find(x => x.id === a.id), tier = Gm.attachTier(a);
    let Rr = `<div class="pm-hd"><div class="ux-portrait xs"><i style="${faceStyle(a, 56, 140, 32)}"></i></div><div><b>${a.name}</b><span>${STAGE[a.stage]} ${a.cls} · Lv ${a.lv}</span></div>`;
    if (p) {
      const chance = Math.min(1, [0.40, 0.65, 0.90, 1.00][tier] * (p.to === 2 ? 1.2 : 0.9) + (Gm.upg(s, '관리소') ? (s.cfg.promo.upAccept || 0.1) : 0));   // game_core decidePromotion 과 같은 식
      Rr += `<div class="pm-ch"><em>수락 확률</em><b>${Math.round(chance * 100)}%</b><small>애착 ${ATT_NAME[tier]}</small></div></div><div class="ux-h">${p.to}차 전직 · 직업 고르기</div><div class="pm-cards">`;
      const g0 = Gm.growthOf(a);
      for (const n of p.opts) { const c = Gm.CLASS2.find(x => x.name === n) || Gm.CLASS3.find(x => x.name === n); if (!c) continue;
        const g1 = Gm.growthOf(Object.assign({}, a, { stage: p.to, line: c.line, fin: !!c.fin }));
        const grow = [0, 1, 2, 3, 4].filter(i => Math.abs(g1[i] - g0[i]) > 0.001).map(i => `<span class="${g1[i] > g0[i] ? 'up' : 'dn'}">${Gm.STATS[i]} ${g1[i] > g0[i] ? '▲' : '▼'}${g1[i].toFixed(1)}</span>`).join('');
        const evo = a.skills.filter(k => c.line.includes(k.line)).map(k => `<span class="ev"><img src="assets/icons/${skillIcon(k)}" alt=""><i>→</i><img src="assets/icons/${skillIcon({ line: k.line, form: n })}" alt="">${skillName({ line: k.line, form: n }).name}</span>`).join('') || '<span class="ux-muted">진화하는 스킬 없음</span>';
        Rr += `<div class="pm-cd"><div class="ct"><b>${n}</b><small>${c.fin ? '2차 종결 · Lv 상한 50' : p.to === 2 ? '3차로 이어짐 · Lv 상한 40' : '3차'}</small></div>
          <div class="rq">${Object.keys(c.req).map(k => bpBar(a, k, c.req[k])).join('')}</div>
          <div class="gw"><em>레벨업 성장</em>${grow || '<span class="ux-muted">변화 없음</span>'}</div><div class="sv"><em>스킬 진화</em>${evo}</div>
          <button class="ux-btn primary pm-go" data-promo="${a.id}" data-cls="${n}">${ro(n)} 전직 승인</button></div>`; }
      Rr += `</div><div class="pm-ft"><button class="ux-btn" data-hold="${a.id}">보류</button><span>보류하거나 거절해도 벌칙은 없고, 3개월 뒤 다시 제안합니다.</span></div>`;
    } else {
      const cs = bpCands(a).map(c => ({ c, g: bpProg(a, c) })).sort((x, y) => y.g - x.g);
      Rr += `<div class="pm-ch"><em>${cs.length ? '가장 가까운 직업' : ''}</em><b>${cs.length ? (disc[cs[0].c.name] ? cs[0].c.name : '???') : '전직 완료'}</b>${cs.length ? `<small>${Math.round(cs[0].g * 100)}%</small>` : ''}</div></div>`;
      Rr += `<div class="ux-h">전직의 길 <small>${a.stage === 1 ? '2차 직업 ' + cs.length + '가지' : a.stage === 2 && !a.fin ? '3차 심화' : ''}</small></div>`;
      Rr += cs.length ? '<div class="pm-path">' + cs.map(({ c, g }) => { const ok = g >= 0.999, kn = disc[c.name];
        return `<div class="pp ${ok ? 'ok' : ''} ${kn ? '' : 'unk'}"><div class="pn"><b>${kn ? c.name : '???'}</b>${ok ? '<span class="ux-tag town">조건 충족</span>' : `<small>${Math.round(g * 100)}%</small>`}${c.town ? `<small class="tw">${c.town}</small>` : c.fin ? '<small class="tw">2차 종결</small>' : ''}</div>${Object.keys(c.req).map(k => bpBar(a, k, c.req[k])).join('')}</div>`; }).join('') + '</div>'
        : '<div class="ux-empty">더 이상 오를 전직이 없습니다.</div>';
    }
    return `<div class="bk2 bk-av bk-pm"><section class="bk-l">${L}</section><section class="bk-r pm-r">${Rr}</section></div>`;
  }
  function decide(id, cls) {
    const a = s.advs.find(x => x.id === id), r = Gm.decidePromotion(s, id, cls);
    if (!r || !a) return;
    if (r.held) UI.say(UI.lines('promo_held', { name: a.name }));
    else if (r.accepted) { UI.say(UI.lines('promo_accepted', { name: a.name, cls: a.cls })); hooks.promoted && hooks.promoted(a); }
    else UI.say(UI.lines('promo_declined', { name: a.name }));
    hooks.changed();
  }

  const FACS = ['관리소', '집무실', '훈련장', '창고', '추모실', '정보실', '의무실', '도서관', '해체장', '휴게실', '명예의 전당'];
  const FACNAME = { 관리소: '모험가 관리소', 집무실: '길드 마스터 집무실' };
  // 시설 팝업: [등급] | [이름] | [효과] | [운영 또는 금액]. 유지비 없음(2026-11-05). 효과가 아직 없는 시설은 예정 효과를 흐리게 + "준비 중"(짓기 막음)
  const FAC_FX = {
    게시판: '의뢰가 붙는 곳. 18칸, 붙은 의뢰는 4주가 지나면 사라집니다.',   // 2026-11-12: 칸 고정 18·기한 4주로 문구 수정 접수대: '모험가가 의뢰를 받아 가고 결과를 보고합니다.',
    주점: '출발 전 식사로 능력치가 오르고, 식사 수입이 들어옵니다.', 판매창구: '의뢰에서 얻은 소재를 되팔아 수입을 얻습니다.',
    관리소: '2차 전직을 할 수 있게 됩니다.', 의무실: '부상 회복이 빨라지고, 사망 확률이 줄어듭니다.',
    집무실: '리퀘스트에 모험가를 지명해 보내고, 계약 모험가와 계약합니다.',   // 2026-11-19 옛 문구("메인·서브 퀘스트는 아직 게임에 없음") 바로잡음 훈련장: '힘·민첩·기교를 훈련합니다. D → C 승급 조건.', 창고: '소재를 보관합니다.',
    추모실: '떠난 모험가와 가문의 기록을 남깁니다.', 정보실: '예상 성공률 · 승산이 정확해집니다.', 도서관: '지력·정신을 훈련합니다.',
    해체장: '원재료를 가공해 상위 레시피를 엽니다. B → A 승급 조건.', 휴게실: '모험가의 애착이 더 빨리 오릅니다.', '명예의 전당': '명성이 오르고 3차 직업 모험가를 기록합니다. A → S 승급 조건.'
  };
  const FAC_READY = { 게시판: 1, 접수대: 1, 주점: 1, 판매창구: 1, 관리소: 1, 의무실: 1, 집무실: 1 };   // 집무실: 2026-11-12 F급으로 지을 수 있게 (지명 기능은 퀘스트 구현 때)
  // 업그레이드 1단계 효과 (2026-11-12, docs/design/popup_fac.md 6장)
  const FAC_UP = { 게시판: '의뢰 기한 +1주', 접수대: '리나 응대 −0.5초', 주점: '음식·술 1개당 +1G', 판매창구: '소재 1개당 +1G', 관리소: '전직 수락 확률 +10%p' };   // 지금 게임에 실제 효과가 있는 시설
  Object.defineProperty(FAC_UP, '게시판', { enumerable: true, get() {   /* 139절 15 (VN-32 · 42-400): 게시판 업그레이드의 효과 넷을 모두 — 값은 규칙에서 */
    const B = (root.GAME_DATA || {}).balance || {}, C = (s && s.cfg) || {}, v = (sec, k, d) => { const x = (C[sec] || {})[k] != null ? C[sec][k] : (B[sec] || {})[k]; return x != null ? x : d; };
    const plOn = !!v('plan', 'on', 0), up = v('plan', 'upSlots', 0), gq = v('econ', 'gqUpBoard', 1), wk = v('quest', 'upBoardWeeks', 1);
    return [plOn && up ? `게시판 편성의 전체 칸 +${up}` : null, s && !Gm.feeOn(s) ? null /* 219절 다 */ : '수수료 20%가 열림', gq ? `주문 +${gq}건` : null, `의뢰 기한 +${wk}주`].filter(Boolean).join(' · '); } });
  const FAC_LABEL = { 게시판: '의뢰 게시판', 주점: '주점·식당', 판매창구: '소재 판매 창구', 관리소: '모험가 관리소', 집무실: '길드 마스터 집무실' };
  // 건설 메뉴 (2026-11-12 C단계, docs/design/guild_interior.md 10-4): 시설 / 장식 / 테이블 탭. 장식·테이블은 고르면 로비 배치 모드
  let facTab = 'deco';   // 2026-11-12: 시설 탭 없앰 → 시설 짓기·업그레이드는 로비의 시설 카드에서 (guild_interior.md 10-10)
  const decoL = () => { const on = Gm.F2ON && Gm.F2ON(s); return Gm.DECO.filter(d => !d.f2 || on).map(d => on && d.id === 'dummy' ? Object.assign({}, d, { fx: '모험가가 쉴 때 와서 씁니다 · 쓰는 사람의 주력 능력이 오릅니다' }) : d); };   // [임시 글]   /* 113절: 훈련 시설 다섯은 fac2,on 1에서만 목록에 */
  function facHtml() {
    const DE = decoL(), nT = Gm.placedN(s, 'table'), tT = (DE.find(d => d.id === 'table') || {}).max || 4;
    const nD = DE.filter(d => d.id !== 'table' && Gm.placedN(s, d.id)).length, tD = DE.filter(d => d.id !== 'table').length;
    const tabs = [['deco', '장식', `${nD}/${tD}`], ['table', '테이블', `${nT}/${tT}`]];
    return `<div class="ux-tabs bm-tabs">${tabs.map(([k, n, c]) => `<button data-ftab="${k}" class="${facTab === k ? 'on' : ''}">${n}${c ? `<span class="cnt">${c}</span>` : ''}</button>`).join('')}</div>` + decoListHtml(facTab === 'table' ? 'table' : 'deco');
  }
  const DECO_ICON = id => id === 'table' ? 'assets/lobby_iso/table.png' : (Gm.DECO_BY[id] || {}).kind === 'fac' || id === 'dummy' ? 'assets/ui/hud/mi/sell.png' : `assets/deco/${(Gm.DECO_BY[id] || {}).img}.png`;   // 화-16: 시설은 그림이 없어 시설 장의 아이콘 [임시]
  const DECO_WHERE = { floor: '바닥', wall: '벽', fire: '벽 (벽난로 자리만)', table: '바닥 3칸' };
  function decoListHtml(tab) {
    const rows = decoL().filter(d => (tab === 'table') === (d.id === 'table')).map(d => {
      const n = Gm.placedN(s, d.id), cap = Gm.capOf(s, d.id), full = n >= cap, poor = s.gold < Gm.decoPrice(s, d.id);
      if (!cap) return `<div class="fx-row bm-row off"><i class="bm-ic" style="background-image:url(${DECO_ICON(d.id)})"></i><b class="nm">${d.name}</b><span class="fx">${d.fx || d.desc || ''}</span><span class="st"><span class="fx-lock">리퀘스트 보상</span></span></div>`;
      const placed = s.place.items.filter(it => it.id === d.id);
      const st = full ? (d.max === 1 ? `<button class="ux-btn sm" data-pmove="${placed[0].uid}">옮기기</button>` : `<span class="ux-tag town">${n}/${cap} 모두 놓음</span>`)
        : `<button class="ux-btn sm" data-place="${d.id}" ${poor ? `disabled title="금고가 모자랍니다 · ${fmt(Math.ceil(Gm.decoPrice(s, d.id) - s.gold))}G 더 있어야 합니다"` : ''}>놓기 <b>${fmt(Gm.decoPrice(s, d.id))}G</b></button>`;
      return `<div class="fx-row bm-row ${n ? 'on' : ''} ${!full && !poor ? 'glow' : ''}"><i class="bm-ic" style="background-image:url(${DECO_ICON(d.id)})"></i><b class="nm">${d.name}${d.max > 1 ? ` <small>${n}/${cap}</small>` : ''}</b><span class="fx">${d.fx || d.desc || ''} <em class="fx-up${n && d.id !== 'table' ? ' on' : ''}">${n && d.id !== 'table' ? '적용 중 · ' : ''}${DECO_WHERE[d.kind] || ''}</em></span><span class="st">${st}</span></div>`;
    });
    const note = tab === 'table' ? `테이블 1세트에 2명이 앉고, 앉은 모험가만 출발 전 식사를 주문합니다 (지금 ${Gm.seatsOf(s)}석 · 한 주에 ${Gm.seatsOf(s)}명까지). 놓은 테이블을 로비에서 누르면 옮기거나 치울 수 있습니다.` : '종류마다 1개씩 놓을 수 있고, 놓아 두는 동안 효과가 적용됩니다. 놓은 장식은 로비에서 눌러 옮기거나 치울 수 있습니다.';
    return `<div class="fx-list"><p class="muted small bm-note">${note} 옮기기는 무료, 치우면 돈은 돌려받지 못합니다.</p>${rows.join('')}</div>`;
  }
  // ---------- 책: 시설 장 (2026-11-13) — 왼쪽 = 설비: 카이로소프트식 아이콘 카드 격자 + 아래 정보 상자(놓기 · 옮기기) / 오른쪽 = 시설: 장부 줄 목록(짓기 · 업그레이드) ----------
  let fbSel = 'table', fbLock = false;   // fbLock: 2026-11-23 책 정리 — 시설 「잠김 · 준비 중」 펼침
  const FAC_IMG = { 게시판: 'assets/lobby_iso/hot/fac_board.png', 주점: 'assets/lobby_iso/hot/fac_bar.png', 판매창구: 'assets/lobby_iso/hot/fac_sale.png' };   // 시설 아이콘이 있는 것만 (나머지는 등급 배지로 대신, Gemini 생성 예정)
  function facBookHtml() {
    const DE = decoL(), items = [DE.find(d => d.id === 'table')].concat(DE.filter(d => d.id !== 'table')).filter(Boolean);
    if (!items.some(d => d.id === fbSel)) fbSel = items[0].id;
    const lockWhy = d => d.kind === 'fac' ? (Gm.facWhy(s, d.id) || '') : '리퀘스트 보상', LC = {}; for (const w of items.filter(d => !Gm.capOf(s, d.id)).map(lockWhy)) LC[w] = (LC[w] || 0) + 1;
    const LW0 = Object.keys(LC).sort((x, y) => LC[y] - LC[x])[0];   // 5-68 ① (42-148): 잠긴 칸에서 가장 많은 얻는 법 — 설비 머리 아래에 한 번
    const dcard = d => { const n = Gm.placedN(s, d.id), cap = Gm.capOf(s, d.id), poor = s.gold < Gm.decoPrice(s, d.id), full = cap > 0 && n >= cap;
      if (!cap) { const why = lockWhy(d); return `<button class="fc lockd ${d.id === fbSel ? 'sel' : ''}" data-fbs="${d.id}" title="${esc(why)}"><span class="ux-slot fb-ic empty"><img src="${DECO_ICON(d.id)}" alt=""><i class="lk"></i></span><b>${d.name}</b>${why && why !== LW0 ? `<small>${esc(why)}</small>` : ''}</button>`; }   // 5-68 ①: 「잠김」 딱지 · 얻는 법을 빼고 흐린 그림 + 자물쇠 — 얻는 법이 다른 칸만 글을 남김
      if (d.kind === 'fac' && !n) { const F = (s.fac || {})[d.id] || {}, why = Gm.facWhy(s, d.id); return `<button class="fc ${d.id === fbSel ? 'sel' : ''} ${why ? 'poorc' : 'can'}" data-fbs="${d.id}"><span class="ux-slot fb-ic empty"><img src="${DECO_ICON(d.id)}" alt=""></span><b>${d.name}</b><small>${F.own ? '창고에 있음 — 값 없음' : fmt(Gm.facPrice(s, d.id)) + 'G'}</small></button>`; }   // 화-16 [임시 글]   // 서브 퀘스트 보상으로 열림
      return `<button class="fc ${n ? 'on' : ''} ${d.id === fbSel ? 'sel' : ''} ${!full ? (poor ? 'poorc' : 'can') : ''}" data-fbs="${d.id}"><span class="ux-slot fb-ic ${n ? '' : 'empty'}"><img src="${DECO_ICON(d.id)}" alt=""></span><b>${d.id === 'table' ? '테이블' : d.name}</b><small class="${poor && !full ? 'poor' : ''}">${full ? '모두 놓음' : fmt(Gm.decoPrice(s, d.id)) + 'G'}</small><i class="mk ${n ? 'on' : ''} ${full ? 'full' : ''}">${n}/${cap}</i></button>`; };   // 위 = 놓은 수 / 놓을 수 있는 수
    const d = items.find(x => x.id === fbSel), dn = Gm.placedN(s, d.id), dcap = Gm.capOf(s, d.id), dfull = dcap > 0 && dn >= dcap, placed = s.place.items.filter(it => it.id === d.id);
    const dbtn = !dcap ? '<span class="fb-soon">리퀘스트 보상으로 열림</span>' : dfull ? (dcap === 1 && placed[0] ? `<button class="ux-btn" data-pmove="${placed[0].uid}">옮기기</button>` : '<span class="fb-done">모두 놓음</span>') : `<button class="ux-btn primary" data-place="${d.id}" ${s.gold < Gm.decoPrice(s, d.id) ? `disabled title="금고가 모자랍니다 · ${fmt(Math.ceil(Gm.decoPrice(s, d.id) - s.gold))}G 더 있어야 합니다"` : ''}>놓기 <b>${fmt(Gm.decoPrice(s, d.id))}G</b></button>`;
    const dinfo = `<div class="fi"><span class="ux-slot fb-ic big"><img src="${DECO_ICON(d.id)}" alt=""></span><div class="tx"><b>${d.name}${dcap ? ` <small>${dn}/${dcap}</small>` : ''}</b><em>${d.id === 'table' ? `1세트 = 2석 · 지금 ${Gm.seatsOf(s)}석 (한 주 식사 ${Gm.seatsOf(s)}명까지)` : (d.fx || d.desc || '')}</em><i>${DECO_WHERE[d.kind] || ''}${dn && d.id !== 'table' ? ' · 적용 중' : ''}${d.id === 'table' && dcap < d.max ? ` · ${dcap + 1}~${d.max}세트는 리퀘스트 보상` : ''}${!dcap ? ' · 리퀘스트 보상' : ''}</i></div><div class="bt">${dbtn}</div></div>`;
    const PR = Object.keys(s.pairs || {}).filter(f => (Gm.FORM || {})[f]), HI = Gm.agInfo ? Gm.agInfo(s, 'hans') : null;   // 화-23: 찾은 짝만 · 한스
    const L2 = (PR.length ? `<div class="fb-pairs"><b>찾은 짝</b>${PR.map(f => `<span>${esc(Gm.FORM[f].name)}</span>`).join('')}</div>` : '') + (HI && HI.stage > 0 ? UI.agHtml(s, 'hans') : '');
    const L = `<div class="ux-h">설비 <small>테이블 ${Gm.placedN(s, 'table')}/${Gm.capOf(s, 'table')}세트 · 장식 얻음 ${items.slice(1).filter(x => Gm.capOf(s, x.id)).length}/${items.length - 1}종</small></div>${LW0 ? `<div class="fb-lkh">잠긴 것은 ${LW0 === '리퀘스트 보상' ? '리퀘스트 보상으로 얻습니다' : esc(LW0)}</div>` : ''}<div class="fgrid">${items.map(dcard).join('')}</div>${dinfo}`;
    // 오른쪽 = 시설 장부 줄 목록 (2026-11-13 사용자 선택): 지을 수 있음 → 운영 중 → 잠김 · 준비 중(한 줄)
    const G = { run: [], can: [], lock: [] };
    for (const f of ['게시판', '접수대', '주점', '판매창구'].concat(FACS)) {
      const g = Gm.FAC_COST[f] == null ? 0 : Gm.FAC_COST[f], cost = Gm.facCost(s, f), ready = !!FAC_READY[f];
      let st, k, up = '';
      if (s.built[f]) { k = 'run'; st = '<span class="fb-done">● 운영 중</span>';
        if (FAC_UP[f]) { const uc = Gm.upgCost(s, f); st = Gm.upg(s, f) ? '<span class="fb-done gold">★ 업그레이드 완료</span>' : `<button class="ux-btn sm" data-upg="${f}" ${s.gold < uc ? 'disabled' : ''}>업그레이드 <b>${fmt(uc)}G</b></button>`; up = `<i class="up ${Gm.upg(s, f) ? 'on' : ''}">${Gm.upg(s, f) ? '적용 중' : '업그레이드'}: ${FAC_UP[f]}</i>`; } }
      else if (!ready) { k = 'lock'; st = '<span class="fb-soon">준비 중</span>'; }
      else if (g > s.grade) { k = 'lock'; st = `<span class="fb-soon">${GR[g]}급부터</span>`; }
      else { k = 'can'; st = `<button class="ux-btn sm primary" data-build="${f}" ${s.gold < cost ? 'disabled' : ''}>짓기 <b>${fmt(cost)}G</b></button>`; }
      G[k].push(k === 'lock' ? `<div class="fb-row lock" title="${FAC_FX[f] || ''}">${badge(g)}<span class="tx"><b>${FAC_LABEL[f] || f}</b></span><span class="st">${st}</span></div>`   // 잠김 = 한 줄 (효과는 마우스 오버)
        : k === 'run' ? `<div class="fb-row run">${badge(g)}<span class="tx"><b>${FAC_LABEL[f] || f}</b>${up}</span><span class="st">${st}</span>${FAC_FX[f] ? `<span class="fb-tipf">${FAC_FX[f]}</span>` : ''}</div>`   // 5-68 ② (42-152): 운영 중 줄은 설명을 빼고 「업그레이드: …」만 — 설명은 줄에 마우스를 올리면 줄 위의 작은 창(줄 높이는 그대로)
        : `<div class="fb-row ${k}">${badge(g)}<span class="tx"><b>${FAC_LABEL[f] || f}</b><em>${FAC_FX[f] || ''}</em>${up}</span><span class="st">${st}</span></div>`);
    }
    const sec = (t, a) => a.length ? `<div class="ux-h">${t} <small>${a.length}</small></div><div class="fb-list">${a.join('')}</div>` : '';
    const R_ = `<div class="ux-h fb-top">시설</div>`   // 5-68 ③: 머리 줄의 수를 뺌 — 소제목의 수는 그대로
      + sec('지을 수 있음', G.can) + sec('운영 중', G.run) + f2SecHtml() + (G.lock.length ? `<button class="ux-h fb-fold" data-fblock="1">잠김 · 준비 중 <small>${G.lock.length}</small> <i>${fbLock ? '접기 ▾' : '펼치기 ▸'}</i></button>${fbLock ? `<div class="fb-list fb-lock2">${G.lock.join('')}</div>` : ''}` : '');   // 지을 수 있는 시설을 맨 위에, 잠김은 한 줄짜리 2열
    return `<div class="bk2 bk-fac"><section class="bk-l">${L}</section><section class="bk-r">${R_}${L2 ? `<div class="fb-deco2">${L2}</div>` : ''}</section></div>`;   // 화-23: 찾은 짝 · 한스는 오른쪽 아래
  }
  function f2SecHtml() {   /* 113절 나-1 (시안 02-1): 훈련 시설 — 갈래마다 한 줄(키우는 능력 · 레벨 · 유지비 · 상태 · 레벨 올리기) · 아래에 다음 유지비 [임시 글] */
    const V = Gm.f2View ? Gm.f2View(s) : null; if (!V || !V.rows.length) return '';
    const stc = ['#dcebd0;color:#3d6b2c', '#f4e3a8;color:#7a5a10', '#f4d0c8;color:#9a3b26'];
    const rows = V.rows.map(r => { const up = r.why === null ? `<button class="ux-btn sm primary" data-f2up="${r.id}">Lv ${r.lv + 1}로 올리기 <b>${fmt(r.cost)}G</b></button>` : r.why === 'gold' ? `<button class="ux-btn sm" disabled title="금고가 모자랍니다">Lv ${r.lv + 1}로 올리기 <b>${fmt(r.cost)}G</b></button>` : r.why === 'use' ? `<small class="muted">쓴 횟수 ${r.use} / ${r.need}</small>` : '';
      return `<div class="fb-row run"><span class="tx"><b>${esc(r.name)}${r.n > 1 ? ` ×${r.n}` : ''}</b><i class="up">${r.stat == null ? '쓰는 사람의 주력 능력' : STAT_NM[r.stat]} · Lv ${r.lv} · 넉 주마다 ${fmt(r.upkeep)}G</i></span><span class="st"><span style="padding:1px 8px;border-radius:8px;background:${stc[r.st]}">${r.stName}</span> ${up}</span></div>`; }).join('');
    const nx = V.gold <= 0 ? '금고가 마이너스라 내지 못합니다 — 시설이 낡습니다' : `다음 유지비 ${fmt(V.next)}G · ${V.left}주 뒤${V.after < 0 ? ` · 내면 금고가 −${fmt(-V.after)}G` : ''}`;
    return `<div class="ux-h">훈련 시설 <small>${V.rows.length}</small></div><div class="fb-list">${rows}</div><p class="muted small" style="margin:4px 2px">${nx}${V.owe ? ` · 밀린 몫 ${fmt(V.owe)}G` : ''}</p>`;
  }
  function facListHtml() {
    const all = ['게시판', '접수대', '주점', '판매창구'].concat(FACS), run = [], can = [], lock = [];
    for (const f of all) {
      const g = Gm.FAC_COST[f] == null ? 0 : Gm.FAC_COST[f], cost = Gm.facCost(s, f), ready = !!FAC_READY[f];
      let st, grp;
      if (s.built[f]) {
        grp = run; st = '<span class="ux-tag town">● 운영 중</span>';
        if (FAC_UP[f]) { const uc = Gm.upgCost(s, f); st = Gm.upg(s, f) ? `<span class="ux-tag town" title="${FAC_UP[f]}">★ 업그레이드 완료</span>` : `<button class="ux-btn sm" data-upg="${f}" title="${FAC_UP[f]}" ${s.gold < uc ? 'disabled' : ''}>업그레이드 <b>${fmt(uc)}G</b></button>`; }
      }
      else if (!ready) { st = '<span class="ux-tag fx-soon">준비 중</span>'; grp = lock; }
      else if (g > s.grade) { st = `<span class="fx-lock">${GR[g]}급부터</span>`; grp = lock; }
      else { st = `<button class="ux-btn sm" data-build="${f}" ${s.gold < cost ? 'disabled' : ''}>짓기 <b>${fmt(cost)}G</b></button>`; grp = can; }
      grp.push(`<div class="fx-row ${s.built[f] ? 'on' : ''} ${grp === lock ? 'off' : ''} ${grp === can && s.gold >= cost ? 'glow' : ''}">${badge(g)}<b class="nm">${FAC_LABEL[f] || f}</b><span class="fx ${ready ? '' : 'soon'}">${FAC_FX[f] || ''}${FAC_UP[f] && s.built[f] ? ` <em class="fx-up${Gm.upg(s, f) ? ' on' : ''}">${Gm.upg(s, f) ? '적용 중' : '업그레이드'}: ${FAC_UP[f]}</em>` : ''}</span><span class="st">${st}</span></div>`);
    }
    const sec = (t, rows) => rows.length ? `<div class="ux-h">${t} <small>${rows.length}</small></div>${rows.join('')}` : '';
    return `<div class="fx-list">${sec('운영 중', run)}${sec('지을 수 있음', can)}${sec('잠김 · 준비 중', lock)}</div>`;
  }
  // ---------- 식당: 소재 보관함 · 조리대(3칸) · 리나 힌트 · 메뉴판 (docs/design/cooking.md) ----------
  let kDet = null;   // 2026-11-23 메뉴판 정리안: 「자세히」를 펼친 요리
  { let hT = 0, hI = 0; const stop = () => { clearTimeout(hT); clearInterval(hI); };   // 가격 ±1 누르고 있으면 빨리 (±5 버튼 대신)
    document.addEventListener('pointerdown', e => { const kb = e.target.closest && e.target.closest('[data-kpr], [data-bgold]'); if (!kb || !(popup === 'meals' || popup === 'trade')) return; const at = kb.dataset.kpr ? 'data-kpr' : 'data-bgold', v = kb.getAttribute(at); if (/:(base|auto)$/.test(v)) return; stop(); hT = setTimeout(() => { hI = setInterval(() => { const el = document.querySelector(`[${at}="${CSS.escape(v)}"]`); if (el && !el.disabled) el.click(); else stop(); }, 90); }, 400); });
    ['pointerup', 'pointercancel', 'blur'].forEach(k => (k === 'blur' ? window : document).addEventListener(k, stop)); }
  let kSel = [], kMsg = null, kAnim = null, kFx = '', kFxAt = 0, kTimer = 0, kDish = null, kHide = null, kFlip = null, kSeq = [];   // kHide: 아직 메뉴판에 숨길 새 요리, kFlip: 지금 뒤집히는 카드   // kAnim: 조리 연출 중 {sel, r} (끝나면 결과 표시), kFx: 결과 효과 'ok'|'bad'
  const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b); };
  function cookMsg(r) {
    const nm = id => (MATS[id] || {}).name || '?';
    if (r.kind === 'ok') return { ok: true, text: `새 요리를 발견했어요! <b>${r.dish.name}</b>, 바로 메뉴에 올릴게요.` };
    if (r.kind === 'unready') return { bad: true, text: '아직 다룰 줄 모르는 재료예요. <small>[임시 글]</small>' };   // 화-33 · 5-25 마-H
    if (r.kind === 'known') return { text: `<b>${r.dish.name}</b>${josa(r.dish.name, '은', '는').slice(r.dish.name.length)} 이미 메뉴에 있어요. 그릇 수는 메뉴판에서 정해요.` };   // 2026-11-24 제보(순서를 바꾸니 안 만들어짐 = 이미 아는 요리): 요리 이름 + 할 일
    if (r.kind === 'none') return { bad: true, text: '이건… 아무도 먹지 않을 거예요.' };
    if (r.kind === 'extra') return { bad: true, text: `${josa(nm(r.mat), '은', '는')} 빼 보면 어떨까요?` };
    if (r.kind === 'missing') return { bad: true, text: '뭔가 하나 더 넣으면 좋겠는데요…' };
    if (r.kind === 'wrong') return { bad: true, text: `${nm(r.mat)} 대신에 다른 걸 넣어 보면 어떨까요?` };
    return null;
  }
  // 소재 오버 창: data-mt="소재 id"인 칸에 마우스를 올리면 이름·등급·설명(소재 편집기 '설명')을 보여 줌. 팝업(#pop) 위에 떠서 다시 그려도 유지
  // 장비 오버 창: 이름·종류·등급 / 공격력(무기) 또는 방어(방어구) / 능력치 / 전투 수치 / 고유 효과 / 오버 메모(편집기, 비면 '설명')
  const GT_NAME = { sword: '검', bow: '활', staff: '지팡이', mace: '성구', dagger: '단검', heavy: '중갑', light: '경갑', robe: '로브', ring: '반지', anklet: '발찌', necklace: '목걸이', rosary: '묵주', gloves: '장갑' };
  const SLOT_NAME = { weapon: '무기', armor: '방어구', acc: '장신구' }, ST5 = ['힘', '민첩', '지력', '정신', '기교'];
  function gTipHtml(id) {
    const it = ITEMS_.find(i => i.id === id); if (!it) return '';
    const g = GR.indexOf(it.grade), kind = [SLOT_NAME[it.slot], GT_NAME[it.gtype]].filter(Boolean).join(' · ');
    const big = it.slot === 'weapon' ? [['공격력', it.atk]] : it.slot === 'armor' ? [['방어', it.def]] : [];
    const elv = Gm.enhLv ? Gm.enhLv(s, id) : 0, eb = Gm.enhBonusOf ? Gm.enhBonusOf(s, it, elv) : { atk: 0, hp: 0 };   // 2026-12-01 화-2 · 강-J: 큰 숫자는 강화가 들어간 값 · 둘째 줄 「강화 +4 포함」 (화-7: 규칙의 enhBonusOf)
    const eA = eb.atk, eH = eb.hp, eAdd = eA || eH;
    if (eA) big[0][1] = (it.atk || 0) + eA;
    if (eH) big.push(['최대 체력', '+' + ((it.hp || 0) + eH)]);
    const stats = Object.entries(it.stats || {}).filter(([, v]) => v).map(([k, v]) => `<span class="ux-tag">${ST5[+k]} +${v}</span>`).join('');
    const cb = [['공격력', 'atk'], ['방어', 'def'], ['마법 방어', 'mdef'], ['체력', 'hp'], ['마력', 'mp'], ['행운', 'luck']].filter(([n, k]) => it[k] && !big.some(b => b[0] === n) && !(eH && k === 'hp')).map(([n, k]) => `<span>${n} <b>+${it[k]}</b></span>`).join('');
    const txt = it.tip || it.desc || '';   // 오버 메모가 원본, 비면 '설명'
    return `<div class="t1"><span class="ux-slot" data-g="${g}">${it.icon ? `<img src="assets/${it.icon}" alt="">` : ''}</span><div class="nm"><b>${esc(elv > 0 ? Gm.gearName(s, id) : it.name)}</b><small>${kind}${eAdd ? ` · 강화 +${eAdd} 포함` : ''}</small></div>${badge(g)}</div>
      ${big.filter(b => b[1]).map(b => `<div class="big"><em>${b[0]}</em><b>${b[1]}</b></div>`).join('')}
      ${stats ? `<div class="sec">능력치</div><div class="tags">${stats}</div>` : ''}${cb ? `<div class="cb">${cb}</div>` : ''}
      ${it.effect ? `<div class="fx">✦ ${esc(it.effect)}</div>` : ''}${txt ? `<p>${esc(txt)}</p>` : ''}`;
  }
  // 물약 오버 창: 이름·등급 / 효과(편집기 '효과') / 오버 메모
  function pTipHtml(id) {
    const it = ITEMS_.find(i => i.id === id); if (!it) return ''; const g = GR.indexOf(it.grade);
    return `<div class="t1"><span class="ux-slot" data-g="${g}">${it.icon ? `<img src="assets/${it.icon}" alt="">` : ''}</span><div class="nm"><b>${esc(it.name)}</b><small>물약</small></div>${badge(g)}</div>${it.desc ? `<div class="fx">✦ ${esc(it.desc)}</div>` : ''}${it.tip ? `<p>${esc(it.tip)}</p>` : ''}`;
  }
  // 요리 오버 창 (메뉴판의 발견한 요리): 이름·등급 / 식사 효과 / 오버 메모
  function dTipHtml(name) {
    const d = Gm.DISH.find(x => x.name === name), it = ITEMS_.find(i => i.kind === 'food' && i.name === name); if (!d) return '';
    return `<div class="t1"><span class="ux-slot" data-g="${d.g}">${d.icon ? `<img src="assets/${d.icon}" alt="">` : ''}</span><div class="nm"><b>${esc(name)}</b><small>${GR[d.g]}급 요리</small></div>${badge(d.g)}</div>${d.effect ? `<div class="fx">✦ 먹은 모험가 ${esc(d.effect)}</div>` : ''}${it && it.tip ? `<p>${esc(it.tip)}</p>` : ''}`;
  }
  // 몬스터 오버 창 (도감): 그림·이름·등급·종류 / 체력·공격력 / 처음 만난 날 / 오버 메모
  function nTipHtml(id) {
    const m = MONS[id]; if (!m) return ''; const g = GR.indexOf(m.grade), w = (s.seenMons || {})[id];
    return `<div class="t1"><span class="ux-slot" data-g="${g}"><i class="cdx-mon" style="background-image:url(assets/expedition/${m.img || 'mon/' + id + '.png'})"></i></span><div class="nm"><b>${esc(m.name)}</b><small>${esc(m.kind || '')}</small></div>${badge(g)}</div>
      <div class="cb"><span>체력 <b>${m.hp}</b></span><span>공격력 <b>${m.atk}</b></span></div>${m.tip ? `<p>${esc(m.tip)}</p>` : ''}${w != null ? `<div class="ft">처음 만난 날 ${Gm.dateLabel(w)}</div>` : ''}`;
  }
  // 직업 오버 창 (도감): 이름·차수 / 조건 능력치 / (3차) 이전 직업·필요한 마을 건물 / 지금 이 직업인 모험가
  function jTipHtml(name) {
    const c1 = Gm.CLASS1.indexOf(name), c2 = Gm.CLASS2.find(c => c.name === name), c3 = Gm.CLASS3.find(c => c.name === name), c = c2 || c3, st = c1 >= 0 ? 1 : c2 ? 2 : 3;
    const req = c ? Object.entries(c.req).map(([k, v]) => `<span class="ux-tag">${Gm.STATS[+k]} ${v} 이상</span>`).join('') : `<span class="ux-tag">주 능력치 ${Gm.STATS[c1]}</span>`;
    const who = s.advs.filter(a => a.alive && a.cls === name).map(a => a.name);
    return `<div class="t1"><div class="nm"><b>${esc(name)}</b><small>${st}차 직업${c2 && c2.fin ? ' · 종결' : ''}</small></div></div><div class="sec">${c ? '전직 조건' : '바탕'}</div><div class="tags">${req}</div>
      ${c3 ? `<div class="cb"><span>이전 직업 <b>${esc(c3.from)}</b></span><span>마을 건물 <b>${esc(c3.town)}</b></span></div>` : ''}<div class="ft">${who.length ? '지금 ' + who.map(esc).join('·') : '지금 이 직업인 모험가 없음'}</div>`;
  }
  function mTipHtml(id) {
    const m = MATS[id] || {}, k = !!(s.knownMats || {})[id], n = (s.mats || {})[id] || 0, g = GR.indexOf(m.grade);
    if (!k) return `<div class="t1"><span class="ux-slot unk" data-g="${g}">${m.icon ? matImg(m) : ''}</span><b>???</b></div><p class="ux-muted">아직 얻지 못한 소재입니다. 의뢰를 다녀오면 알 수 있어요.</p>`;
    return `<div class="t1"><span class="ux-slot" data-g="${g}">${matImg(m)}</span><b>${esc(m.name)}</b>${badge(g)}</div>${m.desc ? `<p>${esc(m.desc)}</p>` : ''}<div class="ft">보유 ${n}개</div>`;
  }
  let mTipEl = null, mTipFor = null;
  function mTipHide() { if (mTipEl) mTipEl.classList.remove('on'); mTipFor = null; }
  document.addEventListener('mouseover', e => {
    const c = e.target.closest && e.target.closest('#popBody [data-mt], #popBody [data-gt], #popBody [data-pt], #popBody [data-dt], #popBody [data-nt], #popBody [data-jt]');
    if (!c) { if (mTipFor && !(e.target.closest && e.target.closest('#mTip'))) mTipHide(); return; }
    if (mTipFor === c) return; mTipFor = c;
    const pop = q('#pop'); if (!mTipEl || !pop.contains(mTipEl)) { mTipEl = document.createElement('div'); mTipEl.id = 'mTip'; pop.appendChild(mTipEl); }
    const D = c.dataset; mTipEl.innerHTML = D.gt ? gTipHtml(D.gt) + (D.rare ? `<div class="rare-tip">레어 — 덤 <b>${esc(D.rare)}</b> (강화와 따로) <em class="tmp">[임시 글]</em></div>` : '') : D.pt ? pTipHtml(D.pt) : D.dt ? dTipHtml(D.dt) : D.nt ? nTipHtml(D.nt) : D.jt ? jTipHtml(D.jt) : mTipHtml(D.mt); mTipEl.classList.add('on');
    const pr = pop.getBoundingClientRect(), k = pr.width / pop.offsetWidth, r = c.getBoundingClientRect();   // 화면 배율·팝업 테두리 보정
    const x0 = (r.left - pr.left) / k - pop.clientLeft, y0 = (r.top - pr.top) / k - pop.clientTop, w = r.width / k, h = r.height / k;
    const tw = mTipEl.offsetWidth, th = mTipEl.offsetHeight, W = pop.clientWidth, H = pop.clientHeight;
    let top = y0 + h + 8; if (top + th > H - 4) top = y0 - th - 8;
    mTipEl.style.left = Math.max(4, Math.min(x0 + w / 2 - tw / 2, W - tw - 4)) + 'px'; mTipEl.style.top = Math.max(4, top) + 'px';
  });
  document.addEventListener('pointerdown', mTipHide, true);
  function kToast(m) {   // 리나의 결과·힌트: 팝업 위 토스트 (식당 화면 공간 절약)
    if (!m) return; const pop = q('#pop'); let el = pop.querySelector('#kToast');
    if (!el) { el = document.createElement('div'); el.id = 'kToast'; pop.appendChild(el); }
    el.className = 'ktoast ' + (m.ok ? 'ok' : m.bad ? 'bad' : ''); el.innerHTML = `<b class="who">리나</b> ${m.text}`;
    void el.offsetWidth; el.classList.add('on'); clearTimeout(kToast.t); kToast.t = setTimeout(() => el.classList.remove('on'), 3200);
  }
  // 성공 연출 순서: 솥 결과(요리 떠오름 0.7초) → 메뉴판 카드 플립 + 파티클 + 등급 태그 반짝임(0.65초) → 리나 토스트. 누르면 바로 끝
  function kitchenDone() {
    if (!kAnim) return; clearTimeout(kTimer);
    const r = kAnim.r; kAnim = null; kMsg = cookMsg(r); kFx = r.kind === 'ok' ? 'ok' : 'bad'; kFxAt = Date.now(); kDish = r.dish || null;
    kTimer = setTimeout(() => { kFx = ''; const p = document.querySelector('#popBody .kpot'); if (p) { p.classList.remove('ok', 'bad'); const d = p.querySelector('.dishup'); if (d) d.remove(); } }, 1600);
    if (r.kind !== 'ok') { if (popup === 'meals') { renderPopup(); kToast(kMsg); } return; }
    kHide = r.dish.name; if (popup === 'meals') renderPopup();
    kSeq.push(setTimeout(() => {
      kHide = null; kFlip = r.dish.name; if (popup !== 'meals') return; renderPopup();
      const card = document.querySelector('#popBody .kflip'); if (card) { card.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); kBurst(card); }
      kSeq.push(setTimeout(kitchenFinish, 650));
    }, 700));
  }
  function kitchenFinish() { kSeq.forEach(clearTimeout); kSeq = []; const was = kHide || kFlip; kHide = null; kFlip = null; if (popup === 'meals') { renderPopup(); if (was) kToast(kMsg); } }
  function kBurst(card) {   // 금빛 점·별 파티클: 카드 중심에서 사방으로 퍼짐
    // 화면이 창 크기에 맞춰 축소·확대돼 있어도 카드 중심에서 나오도록: 화면 좌표 → 팝업 안 좌표(배율·테두리 보정)
    const pop = q('#pop'), box = pop.getBoundingClientRect(), r = card.getBoundingClientRect(), k = box.width / pop.offsetWidth || 1;
    const cx = (r.left + r.width / 2 - box.left) / k - pop.clientLeft, cy = (r.top + r.height / 2 - box.top) / k - pop.clientTop;
    for (let i = 0; i < 26; i++) {
      const p = document.createElement('i'), a = Math.random() * Math.PI * 2, d = 90 + Math.random() * 120, star = i % 3 === 0;
      p.className = 'kpart' + (star ? ' star' : ''); if (star) p.textContent = '★';
      p.style.cssText = `left:${cx}px;top:${cy}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * 0.7}px;--s:${0.6 + Math.random() * 0.8};animation-delay:${Math.random() * 120}ms`;
      q('#pop').appendChild(p); setTimeout(() => p.remove(), 1100);
    }
  }
  document.addEventListener('pointerdown', e => {
    const kt = document.getElementById('kToast'); if (kt && kt.classList.contains('on')) { kt.classList.remove('on'); clearTimeout(kToast.t); }   // 토스트: 화면 아무 곳이나 누르면 바로 닫힘
    if (popup === 'meals' && e.target.closest('#popBody .kitchen')) { if (kAnim) { kitchenDone(); kitchenFinish(); } else if (kHide || kFlip) kitchenFinish(); }   // 연출 중 누르면 바로 결과
  });
  function mealsHtml() {
    const top = Math.max(1, s.grade), mats = s.mats || {}, known = s.knownMats || {};
    kSel = kSel.filter(m => mats[m] > 0 || Gm.canMarket(s, m));
    // 소재 보관함: 음식 소재만
    const food = Object.values(MATS).filter(m => m.line === 'food' && GR.indexOf(m.grade) <= top).sort((a, b) => GR.indexOf(a.grade) - GR.indexOf(b.grade));
    const MOn = !!(Gm.mealOrderOn && Gm.mealOrderOn(s)), unr = id => MOn && Gm.MARTA_G2.includes(id) && Gm.martaLv(s) < 3;   // 화-33: 3단계 전 둘째 묶음 식재료는 흐림
    const pTile = m => { const k = !!known[m.id], n = mats[m.id] || 0, used = kSel.filter(x => x === m.id).length, mk = k && n <= 0 && Gm.canMarket(s, m.id), ok = k && !unr(m.id) && (n - used > 0 || (mk && !used)), z = k && ((!ok && n - used <= 0) || unr(m.id));   // 2026-11-20 결정 65: 창고에 없는 상시 재료는 시장에서 삼 · 140절 가: 소재의 칸 54 · 이름 12 · 없는 것은 흐리게 + 「없음」
      return `<button class="fd-ti ${!k ? 'unk u' : z ? 'zero z' : ''}" ${ok ? `data-kmat="${m.id}"` : 'aria-disabled="true"'} data-mt="${m.id}"${unr(m.id) && k ? ' title="아직 다룰 줄 모르는 재료 [임시 글]"' : ''}${mk ? ` title="창고에 없음 — 요리하면 시장에서 ${Gm.shopPrice(s, m.id)}G에 삼"` : ''}><i>${k || m.icon ? matImg(m) : ''}${k && !mk ? cntBadge(n - used) : ''}</i>${k ? esc(m.name) : '???'}${mk ? `<small class="mk">시장 ${Gm.shopPrice(s, m.id)}G</small>` : z ? '<small>없음</small>' : ''}</button>`; };
    const pantry = GR.map((g, gi) => { const L = food.filter(m => GR.indexOf(m.grade) === gi); return L.length ? `<div class="pk-gh">${g}급</div><div class="fd-tiles">${L.map(pTile).join('')}</div>` : ''; }).join('');   /* 140절 가 (42-412): 등급은 테두리의 빛 대신 묶음 제목으로 */
    // 조리대
    let slots = '';
    const shown = kAnim ? kAnim.sel : kSel;
    for (let i = 0; i < 3; i++) { const m = MATS[shown[i]]; slots += (i ? `<span class="plus ${kAnim ? 'gone' : ''}">+</span>` : '') + (m ? `<button class="kslot pk-box ${kAnim ? 'drop' : ''}" style="--d:${i * 90}ms" ${kAnim ? '' : `data-kslot="${i}"`} data-mt="${m.id}">${matImg(m)}<em>${esc(m.name)}</em></button>` : `<span class="kslot pk-emp ${kAnim ? 'drop' : ''}" style="--d:${i * 90}ms">빈 자리</span>`); }   // 조리 중에는 빈 칸까지 3칸 모두 사라짐
    const pot = `<div class="kpot ${kAnim ? 'stir' : kFx} ${kFx && Date.now() - kFxAt > 100 ? 'held' : ''}"><i class="steam s1"></i><i class="steam s2"></i><i class="steam s3"></i><img class="cauldron" src="assets/ui/kitchen/cauldron.png" alt=""><span class="ladlewrap"><img class="ladle" src="assets/ui/kitchen/ladle.png" alt=""></span><i class="burst"></i><i class="puff p1"></i><i class="puff p2"></i><i class="puff p3"></i>${kFx === 'ok' && kDish && kDish.icon ? `<img class="dishup" src="assets/${kDish.icon}" alt="">` : ''}</div>`;
    const msg = '';   // 결과·힌트는 팝업 가운데 토스트로 (kToast)
    // 메뉴판: 등급 줄 태그 = 그 등급에서 발견한 요리 × 2% (식사 효과, 모든 등급 합이 실제 효과). 카드 = 요리별 능력치 효과
    const perDish = Math.round(s.cfg.econ.mealPerDish * 1000) / 10;   // 등급 줄 태그 = 그 등급에서 발견한 수 × 2% (모든 등급 합이 실제 식사 효과)
    let menu = '';
    for (let g = 0; g <= top; g++) {
      const hid = d => (kAnim && kAnim.r.dish && kAnim.r.dish.name === d.name) || kHide === d.name;   // 연출 중에는 새 요리를 아직 숨김
      const ds = Gm.DISH.filter(d => d.g === g && (!d.dungeon || s.dishes[d.name]) && ((d.tier || 1) < 3 || MOn)), got = ds.filter(d => s.dishes[d.name] && !hid(d)).length; if (!ds.length) continue;
      const bump = kFlip && ds.some(d => d.name === kFlip);
      menu += `<div class="pk-sec fd-gr"><span class="pk-tag">${GR[g]}급</span>요리 <small>${got} / ${ds.length} 발견${got && !s.cfg.econ.mealMode ? ` · <span class="${bump ? 'bump' : ''}">식사 효과 +${Math.round(perDish * got * 10) / 10}%</span>` : ''}</small></div>`;   /* 140절 가: 등급의 딱지(갈색) + 15 굵게 + 옆 13 */
      for (const d of ds) {
        const on = !!s.dishes[d.name] && !hid(d);
        const hs = (s.hints || {})[d.name] || 0, hl = hs ? (s.hintLog || []).find(h => h.dish === d.name && h.stage === hs) : null;   // 2026-11-20 식당 A안: 들은 소문 + 단계 점
        const t3 = (d.tier || 1) === 3, hint = t3 && (s.dishHint || {})[d.name];   // 화-33: 고급 요리는 마르타의 귀띔
        const back = `<div class="pk-emp fd-uk"><img class="${hint ? '' : 'unk'}" src="assets/${d.icon}" alt=""><div><b>${t3 && hint ? esc(d.name) : '???'}</b>${t3 ? '<span class="pk-tag">고급</span>' : hl ? '<span class="pk-tag">소문</span>' : ''}<div class="fd-u2">${t3 ? (hint ? `<span class="fd-rc" title="마르타의 귀띔 — 조리대에서 그대로 만들어 보면 메뉴에 오릅니다">${d.mats.map(m => matImg(MATS[m] || {})).join(' + ')}</span>` : '마르타가 알려 줄 요리') : hl ? `${esc(hl.text)} · 소문 ${hs} / 3` : '아직 소문이 없습니다'}</div></div></div>`;   /* 140절 가: 모르는 요리 = 같은 높이의 점선 칸 · 소문의 점 셋을 「소문 n / 3」으로 */
        if (on && kFlip === d.name) menu += `<div class="kflip"><div class="kin"><div class="kface">${dishFront(d)}</div><div class="kface bk">${back}</div></div></div>`;   // 뒤집히며 공개
        else menu += on ? dishFront(d) : back;
      }
    }
    function dishFront(d) { const fx = String(d.effect || '').replace(/^\(|\)$/g, '').replace(/\s*·\s*/g, ' · ');   /* 140절 가: 요리의 칸 592 × 68 — 그림 52 × 46 · 이름 16 · 조합의 그림 22 · 효과 13 초록 · 오른쪽 값과 까닭 */
      return `<div class="pk-box fd-dc kdish" data-dt="${esc(d.name)}"><img src="assets/${d.icon}" alt=""><div><b class="nm">${d.name}${(d.tier || 1) === 3 ? ' <span class="pk-tag" title="고급 요리">고급</span>' : ''}${s.sign && s.sign.dish === d.name && MOn ? ' <span class="pk-tag" title="간판 메뉴">간판</span>' : ''}</b><div class="fd-rc">${d.mats.map(m => `<span data-mt="${m}">${matImg(MATS[m] || {})}</span>`).join(' + ')}<span class="pk-ok">${esc(fx)}</span></div></div>${s.cfg.econ.mealCook && s.dishes[d.name] ? `<div class="fd-rt">${MOn ? kMenuRowMO(d) : kMenuRow(d)}</div>` : ''}</div>`; }
    function kMenuRowMO(d) {   // 화-33: 이름 · ◀ 값 ▶ · 「n그릇분」 · 품절이면 까닭 한 낱말 (숫자 · 까닭은 마우스를 올렸을 때) [임시 글]
      const mu = Gm.menuOf(s, d), st = Gm.stockOf(s, d), nm = esc(d.name), lk = st ? null : Gm.lackOf(s, d), SP = Gm.SPICE_IDS || [], sps = d.mats.filter(m => SP.includes(m)), mains = d.mats.filter(m => !SP.includes(m)), sg = s.sign && s.sign.dish === d.name, tier = (d.tier || 1);
      const need = sps.filter(m => !((s.mats || {})[m] > 0)), src = mains.map(m => { const L = Gm.orderSources ? Gm.orderSources(s, m) : []; return `${(MATS[m] || {}).name || m}: ${L.length ? L.slice(0, 2).map(x => x.name).join(' · ') + '의 일에서 나와요' : '모험가가 잡아 오는 재료'}`; }).join(' / ');
      const out = st ? `<span class="pk-mut" title="재료 한 벌 = ${d.serv}그릇 · 양념은 한 그릇에 하나">${st}그릇분</span>` : lk === 'spice' ? `<span class="pk-why" title="${esc(need.map(m => (MATS[m] || {}).name).join(' · '))}이(가) 떨어졌습니다 · 위의 「양념 사기」에서 삽니다">${need.length ? esc(need.map(m => (MATS[m] || {}).name).join(' · ')) : '양념'} 없음</span>`   /* 139절 9 (VN-39): 카드의 「사기」를 뺌 · 「소금 없음」처럼 이름으로 */ : `<span class="pk-why" title="${esc(src)}">재료 없음</span>`;
      const lv = Gm.martaLv(s), sgWhy = tier === 1 && !d.dungeon && lv >= 2 && !sg ? Gm.signWhy(s, d.name) : null, sgBtn = tier === 1 && !d.dungeon && lv >= 2 && !sg ? `<button class="pk-sq ks-sgn" data-ksign="${nm}" ${sgWhy ? `disabled title="${esc(sgWhy)}"` : 'title="이 요리를 간판 메뉴로 겁니다 · 걸거나 바꾸는 것은 한 달에 한 번"'}>간판 걸기</button>` : '';
      const tw = s.townOpen && Gm.dishTownSet ? (on => `<button class="pk-sq ks-twn${on ? ' on' : ''}" data-ktown="${nm}" title="바르톨 촌장이 연 뒤 마을 사람도 식당에서 먹습니다. 모험가가 먼저 먹고 남은 자리 · 그릇만 씁니다.">마을 사람 ${on ? '○' : '✕'}</button>`)(Gm.dishTownOn(s, d)) : '';
      const sgP = sg ? (p2 => ` <span class="fd-sg" title="간판 메뉴 · 효과 +${d.val + ((s.cfg.meal || {}).signAdd != null ? s.cfg.meal.signAdd : 3)} · 그릇분은 기본 줄과 같이 씁니다">간판 <button class="pk-sq q" data-kps="${nm}:-1">−</button><b class="pk-cnt">${p2}G</b><button class="pk-sq q" data-kps="${nm}:1">+</button></span>`)(Gm.candPrice(s, { d, sign: true })) : '';
      const h = `<span class="fd-pr">값 <button class="pk-sq q" data-kpr="${nm}:-1" title="누르고 있으면 빨리 바뀝니다">−</button><b class="pk-cnt" title="여관에서는 ${Gm.innPrice(s)}G">${mu.price}G</b><button class="pk-sq q" data-kpr="${nm}:1" title="누르고 있으면 빨리 바뀝니다">+</button>${sgP}</span><span class="fd-r2">${tw}${sgBtn}${out}</span>`;   /* 140절 가: 오른쪽 = 「값 − nG +」(세는 단추 20) · 그 아래 까닭 13 · 간판은 값의 옆에 */

      return h;
    }
    // 2026-11-19 V4 1단계 (결정 37 · 39): 재고 그릇 · 1그릇 원가 · 가격(1G 단위) · 마진 · 한 주 준비량
    function kMenuRow(d) { const mu = Gm.menuOf(s, d), b = Gm.dishBase(s, d), cost = Gm.dishCost(s, d), st = Gm.stockOf(s, d), k = Gm.priceK(s, d, mu.price), costV = Math.max(1, Math.round(cost)), mg = mu.price - costV;   // 2026-12-01 넘김 글 42절: 보이는 원가는 반올림한 정수(최소 1G) · 이익 = 값 − 그 원가 (셈에 쓰는 원가는 소수 그대로)
      const shop = !!s.cfg.econ.shopRate, RS = Gm.reqReserve(s), kp = m => (RS[m] || 0) + (s.cfg.econ.mealKeep || 0), free = m => ((s.mats || {})[m] || 0) - kp(m), spice = shop ? d.mats.filter(m => Gm.isStaple(s, m) && free(m) < 1) : [], lack = d.mats.filter(m => (!shop || !Gm.isStaple(s, m)) && free(m) < 1), none = lack.filter(m => !((s.mats || {})[m] > 0)), held = lack.filter(m => (s.mats || {})[m] > 0);   // 2026-11-19: 정말 없음 / 납품용으로 남겨 둠 구분   // 결정 46: 잡화 상인이 없으면 양념도 '재료 없음' (상시 발주로)
      const KL = s.kLast || {}, sold = (KL.sold || {})[d.name] || 0, left = (KL.left || {})[d.name] || 0, open = kDet === d.name, nm = esc(d.name);   // 2026-11-23 메뉴판 정리안 (사용자 19:59 「이렇게 진행해줘」): 카드 2줄 + 「자세히」
      const why = lack.length ? `${none.length ? `<span class="kwarn">재료 없음: ${none.map(m => esc((MATS[m] || {}).name || m)).join(' · ')} <small>(희귀 재료 — 매입가를 올리거나 토벌 의뢰로 모으기)</small></span>` : ''}${held.length ? `<span class="kwarn">${held.map(m => `${esc((MATS[m] || {}).name || m)} ${(s.mats || {})[m]}개 있지만 리퀘스트 납품용으로 남겨 둠`).join(' · ')}</span>` : ''}` : spice.length ? `<span class="kshop">창고에 없어 시장에서 삼: ${spice.map(m => `${esc((MATS[m] || {}).name || m)} ${Gm.shopPrice(s, m)}G`).join(' · ')}</span>` : '';
      return `<div class="ks-r"><span class="lb">가격</span><button data-kpr="${nm}:-1" title="누르고 있으면 빨리 바뀝니다">−</button><b class="v">${mu.price}G</b><button data-kpr="${nm}:1" title="누르고 있으면 빨리 바뀝니다">+</button>${Gm.priceFeel ? (() => { const f = Gm.priceFeel(s, mu.price, 'kitchen'); return `<span class="kfeel ${f}" title="길드의 값으로 못 사는 모험가는 여관에서 먹고 떠납니다. 여관의 밥은 모든 능력치 +1입니다.">${{ cheap: '싸다', fair: '적당', pricey: '비싸다' }[f] || ''} · 여관에서는 ${Gm.innPrice(s)}G</span>`; })() : ''}<span>한 그릇 이익 <b class="${mg < 0 ? 'ux-minus' : 'ux-plus'}">${mg}G</b></span><span class="ks-st${st ? '' : ' out'}">${st ? `재고 <b>${st}</b>그릇` : '품절'}</span></div>`
        + `<div class="ks-r"><span class="lb">준비</span><button data-kpp="${nm}:-1" ${mu.prep <= 0 ? 'disabled' : ''} title="남은 그릇이 이만큼 되도록 매주 출발 전에 만듭니다">−</button><b class="v">${mu.prep}</b><button data-kpp="${nm}:1" ${mu.prep >= 10 ? 'disabled' : ''} title="남은 그릇이 이만큼 되도록 매주 출발 전에 만듭니다">+</button><span class="mut">${KL.sold ? `지난주 팔림 <b class="ux-plus">${sold}</b>${left ? ` · 남음 <b class="ux-minus">${left}</b>` : ''}` : '첫 주'}</span><span class="ks-end">${s.townOpen && Gm.dishTownSet ? `<button class="ks-twn${(s.dishTown || {})[nm] === false ? '' : ' on'}" data-ktown="${nm}" title="바르톨 촌장이 연 뒤 마을 사람도 식당에서 먹습니다. 모험가가 먼저 먹고 남은 자리 · 그릇만 씁니다.">마을 사람 ${(s.dishTown || {})[nm] === false ? '✕' : '○'}</button>` : ''}<button class="ks-more" data-kdet="${nm}">${open ? '접기 ▾' : '자세히 ▸'}</button></span></div>`
        + (open ? `<div class="ks-det"><div><span>재료 1세트 = <b>${d.serv}</b>그릇 · 1그릇 원가 <b>${costV}G</b></span> · <span>손님 ×${(Math.round(k * 100) / 100)}</span>${mu.price !== b ? ` <button class="rs" data-kpr="${nm}:base" title="기준가로">기준가 ${b}G로</button>` : ''}</div>${why ? `<div>${why}</div>` : ''}<div class="kleft">남은 그릇 <button class="${mu.left === 'sale' ? 'on' : ''}" data-kleft="${nm}:sale" title="지난주에 만든 그릇이 남았으면 반값으로 팝니다">마감 할인</button><button class="${mu.left === 'free' ? 'on' : ''}" data-kleft="${nm}:free" title="버릴 그릇을 마을에 남은 모험가에게 무료로 대접합니다 (애착 +${s.cfg.econ.freeAttach != null ? s.cfg.econ.freeAttach : 1})">무료 식사</button>${Gm.oldBowl(s, d) && mu.left === 'sale' ? ` <span class="ksale">지금 마감 할인 ${Gm.salePrice(s, d)}G</span>` : ''}</div></div>` : (!st && none.length ? `<div class="ks-det"><div>${why}</div></div>` : ''));
    }
    const lvH = (() => { if (!Gm.facLv) return ''; const lv = Gm.facLv(s, 'kitchen'), u = s.kitUsed || 0, N = (s.cfg.fac || {}).lvNeed || [30, 60], nx = N[lv - 1];   /* 140절 가: 「Lv n」 딱지 · 「손님」 · 막대 12 · 숫자를 막대의 옆에 */
      return `<div class="fd-lv"><span class="pk-tag">Lv ${lv}</span><span class="fd-lvl">손님</span>${nx != null ? `<span class="pk-bar"><u style="width:${Math.min(100, u / nx * 100)}%"></u></span><span class="fd-lvn">${u} / ${nx}</span>` : `<span class="fd-lvn">${u} · 가장 높은 레벨 <small class="tmp">[임시 글]</small></span>`}${lv >= 2 ? `<small class="pk-mut">${lv - 1}G 더 받아도 됩니다 <em class="tmp">[임시 글]</em></small>` : ''}</div>`; })();
    const ckWhy = kAnim ? '만드는 중입니다' : kSel.length ? '' : '소재를 하나 이상 올려야 합니다';
    return `<div class="kitchen"><div class="pk pk-L fd-L"><div class="pk-h">메뉴판</div>${lvH}${MOn ? spiceBar() : ''}<div class="fd-list kmenuwrap pk-scroll">${menu}</div></div>
      <div class="pk pk-R fd-R"><div class="pk-h">소재 보관함 <small>음식 소재 · 눌러서 조리대에 올립니다</small></div>${pantry}
      <div class="pk-h fd-kh">조리대 <small>소재 셋까지</small></div><div class="kslots fd-ks">${slots}</div><div class="fd-pot">${pot}${ckWhy ? `<span class="pk-why">${ckWhy}</span>` : ''}<button class="pk-btn go big kcook" data-kcook="1" ${ckWhy ? 'disabled' : ''}>만들어 보기</button>${msg}</div></div></div>`;   /* 140절 가 (42-412): 왼쪽 = 메뉴판 / 오른쪽 = 소재 보관함 · 조리대 — 시안 V7_1217_food_after의 값 · 못 누르는 까닭은 단추의 위 */
    function spiceBar() {   // 화-33: 양념 셋의 지금 수와 1 · 5 · 10개 단추
      const p = (s.cfg.meal || {}).spicePrice != null ? s.cfg.meal.spicePrice : 1, ids = (Gm.SPICE_IDS || []).filter(id => MATS[id] && GR.indexOf(MATS[id].grade) <= s.grade);
      return `<div class="pk-sec fd-sph">양념 사기 <small>1개 ${p}G · 값은 단추에 올리면 보입니다</small></div><div class="pk-box fd-sp">${ids.map(id => `<span class="fd-sg1"><span data-mt="${id}">${matImg(MATS[id])}</span><span class="n">${esc(MATS[id].name)} <b>×${(s.mats || {})[id] || 0}</b></span>${[1, 5, 10].map(k => `<button class="pk-sq" data-ksp="${id}:${k}" title="${esc(MATS[id].name)} ${k}개 사기 · ${k * p}G">+${k}</button>`).join('')}</span>`).join('')}</div>`;   /* 140절 가: 제목 줄 + 칸 606 × 44 · 가진 개수 「×n」을 이름 옆에 · 값은 풍선 */
    }
  }
  // 길드 기록: 월 단위 카드(머리 = 그 달 결산) · 종류 아이콘 · 필터. 'sys'(버튼 반응)·'debug'는 기록에서 숨김
  const LK = {   // 종류 → [아이콘 글자, 이름, 필터 묶음]
    success: ['✓', '의뢰 성공', 'q'], fail: ['✕', '의뢰 실패', 'q'], withdraw: ['⊘', '의뢰 철회', 'q'], expire: ['⌛', '의뢰 만료', 'q'], depart: ['➜', '출발', 'q'],
    death: ['☠', '사망', 'a'], injury: ['✚', '부상', 'a'], leave: ['↩', '떠남', 'a'], arrive: ['☺', '새 모험가', 'a'], grow: ['▲', '성장', 'a'], promo: ['★', '전직', 'a'], quirk: ['♣', '버릇', 'a'],
    unlock: ['◆', '발견', 'g'], build: ['⌂', '건설', 'g'], guild: ['⚑', '길드', 'g'], info: ['•', '기록', 'g'], warn: ['!', '알림', 'g']
  };
  const LF = [['all', '전체'], ['q', '의뢰'], ['a', '모험가'], ['g', '길드'], ['imp', '중요']], LIMP = { death: 1, injury: 1, leave: 1 }, isImp = e => LIMP[e.kind] || (e.kind === 'promo' && (e.done || /전직했습니다/.test(e.text)));   // 중요 = 사망·부상·떠남·실제 전직 (제안·거절·보류 제외)
  let logFilter = 'all';
  // 기록 글 꾸미기: 모험가 이름(e.who) 굵게, 퀘스트 이름(「」) 색
  function logText(e) {
    let t = esc(opNameFix(e.text)).replace(/「(.+?)」/g, '<span class="gl-q">$1</span>');
    for (const n of [...new Set(e.who || [])].sort((a, b) => b.length - a.length)) { const N = esc(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      t = t.replace(new RegExp(`(^|[\\s·(])${N}(?=[이가은는의을를과와·\\s)]|$)`, 'g'), `$1<b class="gl-n">${esc(n)}</b>`); }
    return t;
  }
  function logHtml() {
    const W = Gm.WPM, mk = w => Math.floor(w / W), show = e => !(e.kind === 'sys' || e.kind === 'debug' || e.kind === 'ledger');
    const pass = e => logFilter === 'all' || (logFilter === 'imp' ? isImp(e) : (LK[e.kind] || LK.info)[2] === logFilter);
    const sum = {}, months = [], by = {};
    for (const e of s.log) {
      if (e.kind === 'ledger') { sum[mk(e.week - 1)] = e; continue; }   // 결산은 지난달 것 → 그 달 머리로
      if (!show(e)) continue; const k = mk(e.week); if (!by[k]) { by[k] = []; months.push(k); } by[k].push(e);
    }
    for (const k in sum) if (!by[k]) { by[k] = []; months.push(+k); }
    months.sort((a, b) => b - a);
    const cnt = f => s.log.filter(e => show(e) && (f === 'all' || (f === 'imp' ? isImp(e) : (LK[e.kind] || LK.info)[2] === f))).length;
    const seg = `<div class="pk-seg gl-seg">${LF.map(([k, n]) => `<button class="${logFilter === k ? 'on' : ''}" data-lf="${k}">${n} <small>${cnt(k)}</small></button>`).join('')}</div>`;   /* 140절 마 (42-418 · VN-45): 갈래 다섯 · 개수는 12 옅게 */
    const secs = [];
    for (const k of months) {
      const rows = by[k].filter(pass), S = sum[k]; if (!rows.length && logFilter !== 'all') continue;
      const ml = Gm.dateLabel(k * W).replace(/ \d+주$/, '');
      const head = S ? `<span class="net ${S.net < 0 ? 'neg' : ''}">순이익 ${S.net >= 0 ? '+' : '−'}${fmt(Math.abs(S.net))}G</span><span class="pk-mut">의뢰 ${S.nq}건 · 성공 ${S.nok}건</span>` : '<span class="pk-tag teal">진행 중</span>';
      secs.push(`<section class="gl-mo"><header><b>${ml}</b>${head}</header><div class="rows">${rows.length ? rows.map(e => { const L = LK[e.kind] || LK.info, wk = (e.week % W) + 1;
        return `<div class="lr2 k-${e.kind}"><span class="w">${wk}주</span><span class="k ${LIMP[e.kind] ? 'imp' : ''}">${L[1]}</span><span class="t">${logText(e)}</span></div>`; }).join('') : '<div class="lr2 none"><span></span><span></span><span class="pk-mut">기록 없음</span></div>'}</div></section>`);   /* 줄 앞의 동그란 표를 종류의 글로 · 사망 · 부상 · 떠남만 까닭의 빛 */
    }
    const none = '<p class="pk-mut gl-none">해당하는 기록이 없습니다.</p>';
    return `<div class="glog"><div class="pk pk-L gl-L"><div class="bk-ear-wrap"><i class="bk-earmk" hidden data-ear="sub:ledger" data-to="장부로"></i></div><div class="pk-h">길드 기록 <small>종류를 골라 봅니다</small></div>${seg}${secs[0] ? `<div class="pk-box gl-box gl-cur">${secs[0]}</div>` : none}</div>`
      + `<div class="pk pk-R gl-R"><div class="pk-h">지난 기록</div><div class="pk-box gl-box gl-past pk-scroll">${secs.slice(1).join('') || none}</div></div></div>`;   /* 오른쪽 칸은 장의 아래까지 · 그 안에서만 굴러감 */
  }
  // ---------- 로비 배치 모드 (2026-11-12 C단계) ----------
  // 고르면 게임을 멈추고 로비에 칸 표시(초록 = 놓을 수 있음, 빨강 = 막힘). 클릭 = 놓기, 우클릭·Esc·취소 = 그만두기
  // 배치 모드가 아닐 때 놓인 물건을 누르면 작은 메뉴(옮기기 · 치우기)
  let PM = null, pmLay = null, pmBar = null, pmMenu = null, pmTip = null;
  const pmPt = e => { const p = stage.toGame(e.clientX, e.clientY); return [p.x, p.y]; };
  function pmEls() {
    if (pmLay) return;
    pmLay = document.createElement('div'); pmLay.id = 'placeLay'; stage.ui.appendChild(pmLay);
    pmBar = document.createElement('div'); pmBar.id = 'placeBar'; stage.ui.appendChild(pmBar);
    pmMenu = document.createElement('div'); pmMenu.id = 'placeMenu'; stage.ui.appendChild(pmMenu);
    pmLay.addEventListener('pointermove', e => pmHover(pmPt(e)));
    pmLay.addEventListener('click', e => { pmHover(pmPt(e)); pmDrop(); });
    pmLay.addEventListener('contextmenu', e => { e.preventDefault(); UI.placeEnd(true); });
    pmBar.addEventListener('click', e => { if (e.target.closest('[data-pmx]')) UI.placeEnd(true); });
    root.addEventListener('keydown', e => { if (e.key === 'Escape') { if (PM) { e.stopPropagation(); UI.placeEnd(true); } else if (pmMenu.classList.contains('on')) pmMenuClose(); } }, true);
    stage.canvas.addEventListener('click', e => pmItemClick(pmPt(e)));
    pmTip = document.createElement('div'); pmTip.id = 'hoverTip'; stage.ui.appendChild(pmTip);
    gTipInit();   /* 133절 가 (V-10 · VN-22): 올렸을 때의 설명을 게임의 팝업 하나로 */
    stage.canvas.addEventListener('mousemove', e => hoverAt(pmPt(e)));
    stage.canvas.addEventListener('mouseleave', () => hoverAt(null));
    pmMenu.addEventListener('click', e => {
      const b = e.target.closest('[data-pm]'); if (!b || b.classList.contains('lock')) return;
      if (pmMenu.dataset.fac) { facCardAct(pmMenu.dataset.fac, b.dataset.pm); return; }   // 시설 카드
      if (pmMenu.dataset.adv) { const a = s.advs.find(x => x.id === +pmMenu.dataset.adv), I = ADV_ICONS.find(x => x.id === b.dataset.pm); if (!a || !I) { pmMenuClose(); return; } const why = I.why(a); if (why) { pmMenuClose(); toast(`${a.name} — ${why}`, 'info'); return; } pmMenuClose(); I.open(a); return; }   /* 118-1: 열 수 없으면 메뉴를 닫고 까닭을 한 줄로(메뉴 안의 글은 곧 닫혀 보이지 않던 때가 있음) */   /* 114-8 */
      const it = s.place.items.find(x => x.uid === +pmMenu.dataset.uid); if (!it) { pmMenuClose(); return; }
      if (b.dataset.pm === 'open') { pmMenuClose(); UI.openFac(it.id); return; }   // 화-17
      if (b.dataset.pm === 'move') { pmMenuClose(); UI.placeStart(it.id, it.uid); }
      else if (b.dataset.pm === 'del') {
        const isF = (Gm.DECO_BY[it.id] || {}).kind === 'fac';
        if (!b.classList.contains('sure')) { b.classList.add('sure'); pmMenu.querySelector('.pm-tip').textContent = isF ? '한 번 더 누르면 창고에 둡니다. 다시 놓는 데는 돈이 들지 않습니다.' : '한 번 더 누르면 치웁니다 (환불 없음)'; pmMenu.classList.add('warn'); return; }
        Gm.placeDestroy(s, it.uid); pmMenuClose(); hooks.changed(); toast(isF ? `${josa((Gm.DECO_BY[it.id] || {}).name, '을', '를')} 창고에 두었습니다. 다시 놓는 데는 돈이 들지 않습니다.` : `${josa((Gm.DECO_BY[it.id] || {}).name || '장식', '을', '를')} 치웠습니다. 다시 놓으려면 새로 사야 합니다.`, 'info');   // [임시 글]
      }
    });
    pmMenu.addEventListener('mouseover', e => { const b = e.target.closest('[data-pm]'); if (b && !pmMenu.classList.contains('warn')) pmMenu.querySelector('.pm-tip').textContent = b.dataset.tip; });
    pmMenu.addEventListener('mouseleave', () => { if (pmMenu.dataset.fac && !pmMenu.classList.contains('warn')) pmMenu.querySelector('.pm-tip').textContent = ''; });
    pmMenu.addEventListener('mouseleave', () => { if (!pmMenu.classList.contains('warn')) pmMenu.querySelector('.pm-tip').textContent = ''; });
    document.addEventListener('pointerdown', e => { if (pmMenu.dataset.adv && pmMenu.classList.contains('on') && !pmMenu.contains(e.target) && e.target !== stage.canvas) pmMenuClose(); }, true);   /* 130절 바-5: 아이콘 밖의 아무 곳(화면의 단추 · 창 따위)을 누르면 닫힘 — 로비 바닥은 pmItemClick이 닫음 */
    document.addEventListener('click', e => { const G = pmGone; if (!G || e.target !== stage.canvas) return; if (performance.now() > G.until) { pmGone = null; return; } if (e.clientX < G.l || e.clientX > G.r || e.clientY < G.t || e.clientY > G.b) return; pmGone = null; e.stopImmediatePropagation(); e.preventDefault(); toast(G.why, 'info'); }, true);   /* 118-1: 닫힌 메뉴 자리를 누른 손 — 밑으로 새지 않음 */
    document.addEventListener('pointerdown', e => { if (pmMenu.classList.contains('on') && !e.target.closest('#placeMenu') && e.target !== stage.canvas) pmMenuClose(); }, true);   // 닫기 버튼 대신 다른 곳을 누르면 닫힘
    // A작업 (2026-11-12): 놓인 물건을 0.4초 누르고 있으면 옮기기 모드. 누르는 동안 금빛 원이 차오름. 누른 채 끌어서 놓기
    stage.canvas.addEventListener('pointerdown', e => { if (e.button === 0) pressStart(pmPt(e)); });
    stage.canvas.addEventListener('pointermove', e => { if (PRESS) { const h = root.Lobby.hitAt(s, ...pmPt(e)); if (!h || h.kind !== 'item' || h.uid !== PRESS.uid) pressCancel(); } });
    stage.canvas.addEventListener('pointerup', () => pressCancel());
    stage.canvas.addEventListener('pointerleave', () => pressCancel());
    pmLay.addEventListener('pointerup', e => { if (PM && PM.drag) { pmHover(pmPt(e)); if (PM.ok) pmDrop(); else UI.placeEnd(true); } });
  }
  const pmCanBuy = d => Gm.placedN(s, d.id) < Gm.capOf(s, d.id) && s.gold >= Gm.decoPrice(s, d.id);   // 2026-12-07 P-10(책 부록 H): 놓을 수 있는 수는 규칙의 capOf(한스가 2단계면 바닥 · 벽 장식이 둘까지 — 57절 한-B) — 전에는 설비의 본디 수(d.max = 1)로 재서, 책에는 「1/2 · 놓기」로 보이는데 누르면 「1개까지」라며 막았음
  UI.placeStart = function (id, uid, drag) {
    const d = Gm.DECO_BY[id]; if (!d) return;
    pmEls(); pmMenuClose();
    if (uid == null && !pmCanBuy(d)) { toast(Gm.placedN(s, id) >= Gm.capOf(s, id) ? `${d.name}은(는) ${Gm.capOf(s, id)}개까지 놓을 수 있습니다.` : `금고가 부족합니다. (${fmt(Gm.decoPrice(s, d.id))}G)`, 'warn'); return; }
    if (popup) UI.close();
    clkStop('place');
    PM = { id, uid: uid == null ? null : uid, at: null, ok: false, drag: !!drag };   // drag: 길게 눌러 들어와 아직 버튼을 누르고 있음 → 손을 떼면 놓기
    root.Lobby.ghostUid = PM.uid; root.Lobby.overlay = (g, list) => { if (PM) root.Lobby.drawPlace(g, s, list, PM); };
    pmLay.classList.add('on'); pmBar.classList.add('on');
    pmBar.innerHTML = `<b>${d.name}</b> ${PM.uid != null ? '옮기기 · 무료' : `놓기 · ${fmt(Gm.decoPrice(s, d.id))}G`}<span class="pb-near"></span><span class="pb-hint">${PM.drag ? '끌어서 초록 칸에 놓으세요 · 빨간 칸이면 제자리로' : '초록 칸을 누르세요 · 우클릭/Esc 취소'}</span><button class="ux-btn sm" data-pmx>취소</button>`;
  };
  UI.placeEnd = function (cancel) {
    if (!PM) return;
    PM = null; root.Lobby.ghostUid = null; root.Lobby.overlay = null; root.Lobby.nearHi = null;
    pmLay.classList.remove('on'); pmBar.classList.remove('on');
    clkGo('place');
  };
  function poofAt(uid) {   // 놓은 자리에 작은 먼지 "뿅" (2026-11-12)
    const it = s.place.items.find(x => x.uid === uid), L = root.Lobby; if (!it || !L.fxPoof) return;
    const bs = L.placedDrawables(null, it).map(o => o.box).filter(Boolean); if (!bs.length) return;
    const x0 = Math.min(...bs.map(b => b[0])), x1 = Math.max(...bs.map(b => b[0] + b[2])), y1 = Math.max(...bs.map(b => b[1] + b[3]));
    L.fxPoof((x0 + x1) / 2, y1 - 6);
  }
  function pmHover(pt) {
    if (!PM) return;
    const at = root.Lobby.pick(PM.id, pt[0], pt[1]);
    PM.at = at; PM.ok = !!at && Gm.placeOk(s, PM.id, at, PM.uid == null ? undefined : PM.uid);
    pmLay.style.cursor = at ? (PM.ok ? 'pointer' : 'not-allowed') : 'default';
    pmNear();
  }
  function pmNear() {   // 화-23: 놓으려는 칸에서 닿는 시설 · 테이블 — 테두리와 효과의 글 (규칙의 decoNear · facHelp를 그 자리에 잠깐 놓고 부름)
    const Lb = root.Lobby, el = pmBar && pmBar.querySelector('.pb-near'); Lb.nearHi = null; if (el) el.innerHTML = '';
    if (!PM || !PM.at || !PM.ok || !Gm.decoNear || PM.at.gx == null) return;
    const d = Gm.DECO_BY[PM.id], items = s.place.items; let it, tmp = null, keep = null, near = [], help = [], form = null;
    if (PM.uid != null) { it = items.find(x => x.uid === PM.uid); if (!it) return; keep = { gx: it.gx, gy: it.gy }; it.gx = PM.at.gx; it.gy = PM.at.gy; }
    else { tmp = { uid: -9, id: PM.id, gx: PM.at.gx, gy: PM.at.gy }; items.push(tmp); it = tmp; }
    try { near = Gm.decoNear(s, it.uid); form = Gm.decoForm(s, it); if (d.kind === 'fac' || d.id === 'table') help = Gm.facHelp(s, d.kind === 'fac' ? PM.id : it.uid); }
    finally { if (tmp) items.splice(items.indexOf(tmp), 1); else Object.assign(it, keep); }
    const L = near.map(x => [x.uid, `${nearNm(x.id)} — ${x.fx}`]).concat(help.map(x => [x.uid, `${nearNm(x.id)}이(가) 도움 — ${x.fx}`]));
    if (L.length) Lb.nearHi = new Set(L.map(x => x[0]));
    if (el) el.innerHTML = (form && (s.pairs || {})[form] != null ? `<b class="pb-pair">${esc(Gm.FORM[form].name)}</b> ` : '') + L.map(x => `<i>${esc(x[1])}</i>`).join('');   // 찾지 않은 짝은 미리 알리지 않음
  }
  function pmDrop() {
    if (!PM || !PM.at) return;
    const d = Gm.DECO_BY[PM.id];
    if (!PM.ok) { toast('여기에는 놓을 수 없습니다.', 'warn'); return; }
    if (PM.uid != null) { const uid = PM.uid; Gm.placeMove(s, uid, PM.at); UI.placeEnd(false); hooks.changed(); poofAt(uid); return; }
    const it = Gm.placeBuy(s, PM.id, PM.at); if (!it) { toast('놓지 못했습니다.', 'warn'); return; }
    hooks.changed(); poofAt(it.uid);
    if (d.max > 1 && pmCanBuy(d) && !(root.Tutorial && root.Tutorial.active && root.Tutorial.active())) { PM.at = null; PM.ok = false; UI.placeStart(PM.id, null); return; }   // 테이블은 이어서 더 놓을 수 있게
    UI.placeEnd(false);
  }
  // 롤오버 (2026-11-12): 놓인 물건·시설 위에서 금빛 테두리 + 손가락 커서, 시설은 이름 툴팁 (짓지 않은 시설은 짓기 비용)
  const FAC_NAME = { 게시판: '의뢰 게시판', 접수대: '접수대', 주점: '주점', 판매창구: '판매 창구', 집무실: '집무실', 관리소: '모험가 관리소' };
  const lobbyIdle = () => !(PM || popup || (root.Town && root.Town.active) || Dlg.open);   // 2026-11-17 리나 메뉴(lina_menu.js) 걷어냄
  function hoverAt(pt) {
    const L = root.Lobby; if (!L) return;
    let h = pt && lobbyIdle() ? L.hitAt(s, pt[0], pt[1]) : null;
    if (pmMenu && pmMenu.classList.contains('on')) h = pmMenu.dataset.fac ? { kind: 'fac', id: pmMenu.dataset.fac } : { kind: 'item', uid: +pmMenu.dataset.uid };   // 메뉴·카드가 떠 있는 동안은 그 물건·시설만
    L.hover = h; stage.canvas.style.cursor = h && pt ? 'pointer' : '';
    if (!pmTip) return;
    if (h && h.kind === 'fac' && pt) {
      const f = h.id, built = !!s.built[f];
      pmTip.innerHTML = `<b>${FAC_NAME[f] || f}</b>${built ? '' : ` · 짓기 ${fmt(Gm.facCost(s, f))}G`}`;
      pmTip.style.left = Math.round(pt[0] + 18) + 'px'; pmTip.style.top = Math.round(pt[1] + 22) + 'px'; pmTip.classList.add('on');
    } else if (h && h.kind === 'item' && pt && Gm.decoNear && !(pmMenu && pmMenu.classList.contains('on'))) {   // 화-23: 옆을 돕는 장식의 오버 창
      const it = s.place.items.find(x => x.uid === h.uid), helps = it && Object.values(Gm.FORM || {}).some(F => F.from === it.id);
      if (!helps) { pmTip.classList.remove('on'); return; }
      const N = Gm.decoNear(s, it.uid);
      pmTip.innerHTML = `<b>${esc(formNm(it))}</b><br>${N.length ? N.map(x => `돕는 것: ${esc(nearNm(x.id))} — ${esc(x.fx)}`).join('<br>') : '옆에 시설이 없습니다 <em class="tmp">[임시 글]</em>'}`;
      pmTip.style.left = Math.round(pt[0] + 18) + 'px'; pmTip.style.top = Math.round(pt[1] + 22) + 'px'; pmTip.classList.add('on');
    } else pmTip.classList.remove('on');
  }
  // ---------- 시설 정보 카드 (2026-11-12, guild_interior.md 10-10) ----------
  // 클릭 = 카드. 왼쪽 = 업그레이드(짓지 않았으면 그 자리에 설치), 가운데 = 열기(느낌표). 장식 팝업과 같은 틀(#placeMenu)
  const FAC_OPEN = { 게시판: ['board', '의뢰 게시판 열기'], 접수대: ['advs', '모험가 목록 열기'], 주점: ['meals', '식당 열기'], 판매창구: ['sell', '판매 창구 열기'], 관리소: ['promo', '전직 제안 열기'] };   // 접수대 → 모험가 목록 (사용자 요청)
  function facInfo(f) {   // [지금 효과 한 줄, 운영 숫자]
    const up = Gm.upg(s, f);
    if (f === '게시판') { const W = Gm.expireWeeks(s), soon = s.board.filter(q => W - (s.week - q.posted) <= 1).length; return [`의뢰가 붙는 곳 · 붙은 의뢰는 ${W}주 뒤 사라집니다`, `붙은 의뢰 ${s.board.length}/${Gm.boardCap(s)} · 기한 1주 남은 의뢰 ${soon}`]; }
    if (f === '접수대') { const W = root.Director ? root.Director.winUse : null, n = W ? [W.meal, W.quest, W.sale].reduce((a, u) => a + u.filter(x => x != null).length, 0) : 0; return [`리나가 접수·보고를 받습니다 · 응대 ${up ? '1.0' : '1.5'}초`, `지금 줄 선 모험가 ${n}명`]; }
    if (f === '주점') { const M = s.month || {}, meals = Object.values(M.dishes || {}).reduce((a, b) => a + b, 0); return ['출발 전 식사와 술을 팝니다' + (up ? ' · 1개당 +1G 적용 중' : ''), `이번 달 식사 ${meals} · 술 ${M.drinks || 0} · 수입 ${fmt(Math.round((M.meal || 0) + (M.tavern || 0)))}G · 좌석 ${Gm.seatsOf(s)}석`]; }
    if (f === '판매창구') { const n = Object.values(s.mats || {}).reduce((a, b) => a + (b || 0), 0); return ['소재를 팔아 수입을 얻습니다' + (up ? ' · 1개당 +1G 적용 중' : ''), `보관 중인 소재 ${n}개`]; }
    if (f === '관리소') return ['2차 전직을 할 수 있게 됩니다' + (up ? ' · 수락 확률 +10% 적용 중' : ''), `전직 제안 ${(s.proposals || []).length}건`];
    if (f === '집무실') return ['리퀘스트 · 메인 퀘스트에 모험가를 지명해 보냅니다', `받은 리퀘스트 ${((s.req && s.req.open) || []).filter(r => !rqHide.has(r.id)).length}건`];   // 2026-11-22 야간 작업 3: 옛 문구(준비 중) · 용어 정리
    return ['', ''];
  }
  function facCard(f, pt) {
    const L = root.Lobby, F = (L.FAC_HOT || []).find(x => x.id === f), built = !!s.built[f], g = Gm.FAC_COST[f] == null ? 0 : Gm.FAC_COST[f];
    let bx;
    if (f === '접수대') { const it = root.Assets.items.iso_counter; bx = [1020, 410, (it && it.w) || 320, (it && it.h) || 220]; }
    else if (F) { const P = F.open && built ? F.open.poly : F.poly, xs = P.map(p => p[0]), ys = P.map(p => p[1]); bx = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }
    else bx = [pt[0], pt[1], 0, 0];
    const IC = n => `<i style="background-image:url(assets/ui/deco_menu/${n}.png)"></i>`;
    const [fx, stat] = built ? facInfo(f) : [FAC_UP[f] ? '' : '', ''];
    let left, state;
    if (!built) {
      const cost = Gm.facCost(s, f), lockG = g > s.grade, poor = s.gold < cost;
      state = '<span class="fc-st off">미설치</span>';
      left = `<button class="pm-ic${lockG || poor ? ' lock' : ''}" data-pm="install" data-tip="${lockG ? `${GR[g]}급부터 지을 수 있습니다` : poor ? `설치 ${fmt(cost)}G · ${fmt(cost - s.gold)}G 부족` : `설치 ${fmt(cost)}G`}">${IC('deco_install')}<b class="pm-cost">${fmt(cost)}G</b></button>`;
    } else if (FAC_UP[f] && !Gm.upg(s, f)) {
      const cost = Gm.upgCost(s, f), poor = s.gold < cost;
      state = '<span class="fc-st on">운영 중</span>';
      left = `<button class="pm-ic${poor ? ' lock' : ''}" data-pm="upgrade" data-tip="업그레이드 ${fmt(cost)}G · ${FAC_UP[f]}${poor ? ` · ${fmt(cost - s.gold)}G 부족` : ''}">${IC('deco_up')}<b class="pm-cost">${fmt(cost)}G</b></button>`;
    } else if (FAC_UP[f]) {
      state = '<span class="fc-st done">★ 업그레이드 완료</span>';
      left = `<button class="pm-ic lock done" data-pm="upgrade" data-tip="업그레이드 완료 · ${FAC_UP[f]} 적용 중">${IC('deco_up')}<b class="pm-cost">★</b></button>`;
    } else {
      state = '<span class="fc-st on">운영 중</span>';
      left = `<button class="pm-ic lock" data-pm="upgrade" data-tip="업그레이드 · 준비 중">${IC('deco_up')}</button>`;
    }
    const op = FAC_OPEN[f];
    const mid = !built ? '' : op ? `<button class="pm-ic" data-pm="open" data-tip="${op[1]}">${IC('fac_open')}</button>` : `<button class="pm-ic lock" data-pm="open" data-tip="준비 중">${IC('fac_open')}</button>`;
    const pre = !built ? (f === '집무실' ? '지으면: 리퀘스트 · 메인 퀘스트에 모험가를 지명해 보낼 수 있습니다 · 왼쪽 문이 열립니다' : f === '관리소' ? '지으면: 2차 전직을 할 수 있게 됩니다 · 오른쪽 문이 열립니다' : '') : '';
    pmMenu.dataset.uid = ''; pmMenu.dataset.fac = f; pmMenu.classList.remove('warn'); pmMenu.classList.add('fac');
    pmMenu.innerHTML = `<div class="fc-hd">${badge(g)}<b class="pm-nm">${FAC_NAME[f] || f}</b>${state}</div>`
      + (built ? `<div class="fc-fx">${fx}</div><div class="fc-stat">${stat}</div>` : `<div class="fc-fx">${pre}</div>`)
      + `<div class="pm-ics">${left}${mid}</div><div class="pm-tip"></div>`;
    const above = bx[1] - 8 >= 300;
    pmMenu.style.left = Math.round(Math.max(260, Math.min(1660, bx[0] + bx[2] / 2))) + 'px';
    pmMenu.style.top = Math.round(above ? bx[1] - 8 : bx[1] + bx[3] + 8) + 'px'; pmMenu.classList.toggle('below', !above);
    pmMenu.classList.add('on');
  }
  function facCardAct(f, act) {
    if (act === 'install') { if (Gm.build(s, f)) { hooks.changed(); root.Lobby.fxBuild && root.Lobby.fxBuild(f); toast(`${josa(FAC_NAME[f] || f, '을', '를')} 지었습니다.`, 'info'); facCard(f, [0, 0]); } return; }
    if (act === 'upgrade') { if (Gm.upgrade(s, f)) { hooks.changed(); root.Lobby.fxUpgrade && root.Lobby.fxUpgrade(f); toast(`${FAC_NAME[f] || f} 업그레이드: ${FAC_UP[f]}`, 'info'); facCard(f, [0, 0]); } return; }
    if (act === 'open') { const op = FAC_OPEN[f]; if (!op) return; pmMenuClose(); UI.open(op[0]); }
  }
  function facClick(f, pt) { facCard(f, pt || [960, 540]); }
  const PRESS_MS = 400; let PRESS = null;
  function pressStart(pt) {
    pressCancel(); if (!lobbyIdle()) return;
    const h = root.Lobby.hitAt(s, pt[0], pt[1]); if (!h || h.kind !== 'item') return;
    const o = root.Lobby.placedDrawables(null, h.it).reduce((a, b) => (b.box && (!a || b.box[1] < a.box[1]) ? b : a), null), bx = o ? o.box : [pt[0], pt[1], 0, 0];
    PRESS = { uid: h.uid, id: h.it.id, t0: performance.now() };
    root.Lobby.press = { x: bx[0] + bx[2] / 2, y: bx[1] + bx[3] / 2, p: 0 };
    const tick = () => {
      if (!PRESS) return;
      const p = (performance.now() - PRESS.t0) / PRESS_MS; root.Lobby.press.p = Math.min(1, p);
      if (p >= 1) { const P0 = PRESS; pressCancel(); pmMenuClose(); UI.placeStart(P0.id, P0.uid, true); return; }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  function pressCancel() { PRESS = null; if (root.Lobby) root.Lobby.press = null; }
  // 114-8 (결정 42-278): 로비의 모험가를 누르면 머리 위에 아이콘 — 가구의 아이콘 메뉴(#placeMenu)와 같은 꼴 · fac2,on 판만 · 아이콘은 목록 하나(뒤에 더 붙임) [임시 — 그림이 없어 글자]
  let advAc = null, pmGone = null;   /* 118-1 */
  const advMenuOk = () => !!(Gm.F2ON && s && Gm.F2ON(s));
  const ADV_ICONS = [
    { id: 'gift', txt: '선물', nm: '선물하기', tip: '선물하기', why: a => { if (a.state === 'town') return null; const w = Gm.giftWhy && Gm.giftWhy(s, a, ((Gm.GIFTS || []).find(g => g.kind !== 'item') || {}).id); return w && w !== '없는 선물입니다' ? w : '길드를 떠나는 길이에요'; } /* 208절 나 (VN-57): 떠나려는 · 나가는 사람은 흐리게 + 규칙의 까닭 [임시 글] */, open: a => UI.openGift(a.id) },   /* 130절 바: nm = 올렸을 때의 이름(42-377) */
    { id: 'train', txt: '수행', nm: '수행', tip: '수행 보내기', why: a => { if (trV7()) return null; const W = TRAIN_KS.map(k => Gm.trainWhy(s, a.id, k)); if (W.some(w => !w)) return null; const w = W[a.core] || W[0]; return TR_WHY[w] || '지금은 보낼 수 없습니다'; }, open: a => { trAid = a.id; UI.openTrain(a.id); } },   /* 162절 나: V7은 그 사람을 고른 채 수행 쪽 · 까닭은 쪽에서 보여 줌 */
    { id: 'info', txt: '정보', nm: '정보', tip: '모험가 카드', why: () => null, open: a => { openAdv = a.id; advView = 'detail'; if (popup === 'advs') { renderPopup(); bookSync('advs'); } else UI.open('advs'); } } ];
  const TRAIN_KS = ['str', 'dex', 'int', 'wis', 'tec'];
  const ADV_FAN = { d: 56, r: 88, deg: 44, pop: 0.16, gap: 0.06 };   /* 133절 사-1 (VN-8 · 사용자 「2」) [출발값] */   /* 130절 바 [출발값]: 지름 · 머리에서 아이콘 가운데까지 · 좌우 벌림(°) · 튀어나옴(초) · 차례의 틈(초) */
  UI.advMenu = function (ac) {   // Director.tap이 부름 — true면 메뉴를 띄움(이 판에서는 누름의 한마디 대신)
    if (!advMenuOk() || !ac || !ac.a || PM || popup || (root.Town && root.Town.active) || Dlg.open || (root.Defense && root.Defense.on) || (root.Tutorial && root.Tutorial.sitHold && root.Tutorial.sitHold())) return false;
    const a = ac.a; if (!a.alive || (a.state !== 'town' && (ac.off || (root.Tutorial && root.Tutorial.active && root.Tutorial.active())))) return false;   /* 208절 나 (VN-57 · 42-651): 로비에 보이는 동안은 떠나려는 · 나가는 사람도 — 기본 튜토리얼 동안은 지금 그대로 막음 */
    if (advAc === ac) { pmMenuClose(); return true; }   /* 130절 바-5: 같은 모험가를 다시 누르면 닫음 */
    pmMenuClose(); advAc = ac; ac.hold = true; clkStop('menu');   /* 118-4: 메뉴가 뜨면 시간이 섬 — 닫으면 띄우기 전의 빠르기(0이었으면 0) */   // 그 자리에 멈춰 섬(화면만 — 규칙의 박자 · 로비의 일은 그대로 흐름)
    pmMenu.dataset.uid = ''; pmMenu.dataset.fac = ''; pmMenu.dataset.adv = a.id; pmMenu.classList.remove('fac', 'warn'); pmMenu.classList.add('adv');
    /* 130절 바 (42-376 · 42-377): 네모 창 대신 머리 둘레의 동그란 아이콘 셋 — 머리 위 부채꼴(가운데는 머리 바로 위 · 좌우 ±50°) · 차례로 튀어나옴 · 올리면 이름 [출발값] */
    const R = ADV_FAN.r, D0 = ADV_FAN.d, hy = ac.y - (ac.pose === 'sit' ? 135 : 141), up = hy - R - D0 / 2 >= 8, py = up ? hy : ac.y + 10, px = Math.max(R * 0.77 + D0 / 2 + 8, Math.min(1920 - R * 0.77 - D0 / 2 - 8, ac.x)), sg = up ? -1 : 1;
    pmMenu.innerHTML = ADV_ICONS.map((I, k) => { const w = I.why(a), an = (k - 1) * ADV_FAN.deg * Math.PI / 180, dx = Math.round(Math.sin(an) * R), dy = Math.round(sg * Math.cos(an) * R), dl = (k * (ADV_FAN.pop + ADV_FAN.gap)).toFixed(2);
      return `<button class="pm-ic pm-adv${w ? ' dim' : ''}" data-pm="${I.id}" data-tip="${esc(w || I.tip)}" style="left:${dx - D0 / 2}px;top:${dy - D0 / 2}px;width:${D0}px;height:${D0}px;--fx:${-dx}px;--fy:${-dy}px;animation-duration:${ADV_FAN.pop}s;animation-delay:${dl}s"><img src="assets/icons/menu_${I.id}.png" alt="${esc(I.nm)}"><span class="pm-lb">${esc(I.nm)}${w ? `<small>${esc(w)}</small>` : ''}</span></button>`; }).join('') + '<div class="pm-tip" style="display:none"></div>';
    pmMenu.style.left = Math.round(px) + 'px'; pmMenu.style.top = Math.round(py) + 'px'; pmMenu.classList.remove('below');
    pmMenu.classList.add('on'); return true;
  };
  UI.advAny = advMenuOk;   /* 208절 나: 이 판에 머리 위 메뉴가 있는가 — Director.hitAt이 읽음 */
  UI.advMenuOn = () => advAc ? advAc.id : null;
  function pmItemClick(pt) {
    if (PM || popup || (root.Town && root.Town.active) || Dlg.open) return;
    if (advMenuOk() && root.Director && root.Director.hitAt && root.Director.hitAt({ x: pt[0], y: pt[1] })) return;   /* 114-8: 사람이 먼저 — 그 사람의 메뉴는 Director.tap → UI.advMenu */
    const h = root.Lobby.hitAt(s, pt[0], pt[1]);
    if (h && h.kind === 'fac') { pmMenuClose(); facClick(h.id, pt); return; }
    const it = h && h.it; if (!it) { pmMenuClose(); return; }
    if ((Gm.DECO_BY[it.id] || {}).kind === 'fac') { pmMenuClose(); UI.openFac(it.id); return; }
    if (it.id === 'dummy') { pmMenuClose(); UI.openTrain(); return; }   // 화-27: 허수아비를 누르면 수행 창 (DECO의 dummy는 61절)   // 5-5: 시설은 누르면 바로 시설의 창
    const d = Gm.DECO_BY[it.id], o = root.Lobby.placedDrawables(null, it).reduce((a, b) => (b.box && (!a || b.box[1] < a.box[1]) ? b : a), null);
    const bx = o ? o.box : [pt[0], pt[1], 0, 0];
    pmMenu.dataset.uid = it.uid; pmMenu.dataset.fac = ''; pmMenu.classList.remove('fac');
    // B작업 (2026-11-12): 장식 이름 + 아이콘 3개(업그레이드 잠김 · 옮기기 · 치우기). 테이블은 업그레이드 없음. 닫기 버튼 없음
    const IC = n => `<i style="background-image:url(assets/ui/deco_menu/deco_${n}.png)"></i>`;
    pmMenu.classList.remove('warn');
    pmMenu.innerHTML = `<b class="pm-nm">${esc(formNm(it))}</b><div class="pm-ics">`
      + (d.kind === 'fac' ? `<button class="pm-ic" data-pm="open" data-tip="시설 창 열기">${IC('up')}</button>` : d.kind !== 'table' ? `<button class="pm-ic lock" data-pm="up" data-tip="업그레이드 · 준비 중">${IC('up')}</button>` : '')
      + `<button class="pm-ic" data-pm="move" data-tip="옮기기 · 무료 (길게 눌러도 됩니다)">${IC('move')}</button><button class="pm-ic del" data-pm="del" data-tip="${d.kind === 'fac' ? '창고에 두기 · 다시 놓는 데는 돈이 들지 않습니다.' : '치우기 · 돈은 돌려받지 못합니다'}">${IC('del')}</button></div><div class="pm-tip"></div>`;   // 화-16 · 화-17: 시설은 「창고에 두기」와 시설 창
    const above = bx[1] - 8 >= 260;   // 위쪽 HUD와 겹치면 물건 아래에 띄움
    pmMenu.style.left = Math.round(Math.max(230, Math.min(1690, bx[0] + bx[2] / 2))) + 'px';
    pmMenu.style.top = Math.round(above ? bx[1] - 8 : bx[1] + bx[3] + 8) + 'px'; pmMenu.classList.toggle('below', !above);
    pmMenu.classList.add('on');
  }
  const gwOk = id => !root.Tutorial || !root.Tutorial.gwGo || root.Tutorial.gwGo(id);   /* 171절 (42-523): V7 판은 한 주에 새 안내 둘까지 — 찼으면 다음 주로 */
  function advTipOk() {   /* 130절 가 (V-1): 「모험가를 눌러 보세요」의 때 — ① 첫 만남(첫 모험가의 인사 → 첫 의뢰를 보냄)이 끝남 ② 로비 안에 서 있거나 앉은 모험가(걷는 중 · 들어오는 중이 아님) ③ 튜토리얼의 안내 · 덮개 · 창 · 이름 창이 없음 */
    const T = root.Tutorial, t = s.tut, R = s.tutR, D = root.Director;
    if (T && T.active && T.active()) return false; if (t && (t.guide || t.sitSel || t.pause)) return false;
    if (t && t.on && !t.base && R && !R.went1 && !((R.done || {}).T1 != null)) return false;
    if (document.querySelector('.tutHint.on, #tutWin.on, #nmPop.on, #placeLay.on') || (document.getElementById('tutDim') || {}).style && document.getElementById('tutDim').style.display === 'block') return false;
    const LJ = root.Lina && root.Lina.job; return !!(D && D.actors && [...D.actors.values()].some(ac => ac.a && ac.a.alive && ac.a.state === 'town' && !ac.off && !ac.tw && !ac.gl && ac.pose !== 'walk' && !(ac.tasks && ac.tasks.length && ac.tasks[0].k === 'walk') && !(LJ && LJ.who === ac.id) && !(ac.tasks && ac.tasks.some(k => k.k === 'leave')) && D.hitAt && D.hitAt({ x: ac.x, y: ac.y - 60 }) === ac));   /* 133절 나-6 (10-43 덧 7): 눌러서 메뉴가 뜰 수 있는 사람만 — 리나에게 응대받는 중 · 나가는 중이면 세지 않음 · 그 자리를 누르면 그 사람이 잡혀야 함 */
  }
  function pmRect() { const bs = [...pmMenu.querySelectorAll('.pm-adv')].map(b => b.getBoundingClientRect()).filter(r => r.width); if (!bs.length) return pmMenu.getBoundingClientRect(); return { left: Math.min(...bs.map(r => r.left)), top: Math.min(...bs.map(r => r.top)), right: Math.max(...bs.map(r => r.right)), bottom: Math.max(...bs.map(r => r.bottom)) }; }   /* 130절 바: 아이콘 셋이 차지한 자리 */
  /* 133절 가 (V-10 · VN-22 · 결정 42-382): 브라우저의 기본 풍선말(title) 대신 게임의 팝업 — 올리자마자 뜨고 떠나면 사라짐 · 가장자리에서 안으로 밀림.
     title이 달린 요소는 처음 올릴 때 data-tt로 옮김(그래서 브라우저의 풍선말은 뜨지 않음) · 흐린 단추도 같은 팝업(elementFromPoint로 찾음) */
  let gTip = null, gTipEl = null;
  function gTipFind(t) { for (let e = t; e && e.nodeType === 1; e = e.parentElement) { const tt = e.getAttribute('title'); if (tt) { e.setAttribute('data-tt', tt); e.removeAttribute('title'); } if (e.getAttribute('data-tt')) return e; if (e === document.body) break; } return null; }
  function gTipHide() { if (gTip) gTip.classList.remove('on'); gTipEl = null; }
  function gTipSet(raw) {   /* 138절 다 (VN-51): 「첫 줄|첫 줄의 보통 글\n둘째 줄」 꼴이면 첫 줄을 굵게 · 둘째 줄을 작게(물약의 설명) — 그 밖의 설명은 지금 그대로 */
    const e = x => String(x).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    if (raw.indexOf('\n') < 0) { gTip.classList.remove('ml'); gTip.textContent = raw; return; }
    const [l1, ...rest] = raw.split('\n'), [bb, nn] = l1.split('|'); gTip.classList.add('ml'); gTip.innerHTML = `<b>${e(bb)}</b>${nn ? `<span>${e(nn)}</span>` : ''}${rest.map(x => `<small>${e(x)}</small>`).join('')}`; }
  function gTipInit() {
    gTip = document.createElement('div'); gTip.id = 'gTip'; stage.ui.appendChild(gTip);
    const move = e => { const t = document.elementFromPoint(e.clientX, e.clientY), h = t ? gTipFind(t) : null; if (!h) { gTipHide(); return; }
      const ur = stage.ui.getBoundingClientRect(), k = ur.width / 1920 || 1; if (h !== gTipEl || gTip.dataset.raw !== h.getAttribute('data-tt')) { gTipEl = h; const raw = h.getAttribute('data-tt'); gTip.dataset.raw = raw; gTipSet(raw); gTip.classList.add('on'); }
      const x = (e.clientX - ur.left) / k, y = (e.clientY - ur.top) / k, w = gTip.offsetWidth, hh = gTip.offsetHeight; let L = x + 16, T = y + 22; if (L + w > 1912) L = Math.max(8, x - w - 12); if (T + hh > 1072) T = Math.max(8, y - hh - 12);
      if (h.dataset.ttAt === 'below') { const r = h.getBoundingClientRect(); T = (r.bottom - ur.top) / k + 6; L = Math.max(8, (r.right - ur.left) / k - (+h.dataset.ttR || 0) - w); }   /* 154절 가 (42-482 · 시안 V7_1221_hudpop_long_1_3.png ③): data-tt-at="below"이면 마우스 자리가 아니라 그 판의 아래(6)에 · 오른쪽 끝을 판 오른쪽에서 data-tt-r만큼 안쪽(판의 종이 끝)에 맞춤 [출발값] */ gTip.style.left = Math.round(L) + 'px'; gTip.style.top = Math.round(T) + 'px'; };
    root.addEventListener('mousemove', move, true); document.addEventListener('mouseleave', gTipHide); root.addEventListener('mousedown', gTipHide, true);   /* 누르면 닫음(누른 뒤 화면이 바뀌어도 옛 설명이 남지 않게) — 다시 움직이면 뜸 */ root.addEventListener('wheel', gTipHide, true);
  }
  function pmMenuClose() { if (advAc) { advAc.hold = false; advAc = null; clkGo('menu'); } if (pmMenu) { pmMenu.classList.remove('on', 'fac', 'adv'); pmMenu.dataset.uid = ''; pmMenu.dataset.fac = ''; pmMenu.dataset.adv = ''; } if (root.Lobby && root.Lobby.hover) root.Lobby.hover = null; }

  stagePopClicks();
  function stagePopClicks() {
    // 2026-11-23 버그 6 (사용자 의견): 요리 재료를 조리대로 끌어다 놓아도 올라감 (누르기와 같은 결과). 8px 넘게 움직이면 끌기로 보고, 놓은 뒤 눌림은 무시
    { let kd = null; const kPan = () => { const k = q('.kslots'); return k && k.closest('.kpan'); };   // 조리대 칸 (메뉴판에도 kpan이 있어 조리대 칸으로 찾음)
      document.addEventListener('pointerdown', e => { if (popup !== 'meals' || e.button) return; const b = e.target.closest && e.target.closest('[data-kmat]'); if (!b || kAnim) return; kd = { id: b.dataset.kmat, src: b, x: e.clientX, y: e.clientY, ghost: null }; });
      document.addEventListener('pointermove', e => { if (!kd) return;
        if (!kd.ghost) { if (Math.hypot(e.clientX - kd.x, e.clientY - kd.y) < 8) return; const im = kd.src.querySelector('.ux-slot') || kd.src; kd.ghost = im.cloneNode(true); const r = im.getBoundingClientRect();
          kd.k = stage.ui.getBoundingClientRect().width / 1920 || 1; Object.assign(kd.ghost.style, { position: 'absolute', left: 0, top: 0, margin: 0, width: r.width / kd.k + 'px', height: r.height / kd.k + 'px', pointerEvents: 'none', zIndex: 9999, opacity: .9, filter: 'drop-shadow(0 6px 8px rgba(0,0,0,.35))' }); stage.ui.appendChild(kd.ghost); kd.w = r.width / kd.k; kd.h = r.height / kd.k; }
        { const u = stage.ui.getBoundingClientRect(); kd.ghost.style.transform = `translate(${(e.clientX - u.left) / kd.k - kd.w / 2}px,${(e.clientY - u.top) / kd.k - kd.h / 2}px) scale(1.08)`; }
        const pan = kPan(), r = pan && pan.getBoundingClientRect(), on = !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; if (pan) pan.classList.toggle('kdrop', on); });
      const kEnd = e => { if (!kd) return; const d = kd; kd = null; const pan = kPan(); if (pan) pan.classList.remove('kdrop'); if (!d.ghost) return; d.ghost.remove();
        const r = pan && pan.getBoundingClientRect(), on = e && !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
        const eat = ev => { ev.stopPropagation(); ev.preventDefault(); }; document.addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => document.removeEventListener('click', eat, true), 0);
        if (on && popup === 'meals' && !kAnim && kSel.length < 3 && !kSel.includes(d.id)) { kSel.push(d.id); kMsg = null; renderPopup(); } };
      document.addEventListener('pointerup', kEnd); document.addEventListener('pointercancel', () => kEnd(null)); }
    document.addEventListener('click', e => {
      if (!popup) return;
      { const u = popup === 'meals' && !kAnim && e.target.closest('#popBody .kmat.unk, #popBody .fd-ti.unk'); if (u) { kToast({ text: '아직 모르는 재료예요. 의뢰에서 처음 얻으면 쓸 수 있어요.' }); return; } }   // 2026-11-24 제보: 「???」 재료는 눌러도 반응이 없어 조합이 안 되는 것처럼 보였음
      { const mt = e.target.closest('[data-mtsel], [data-mtf]'); if (mt && popup === 'trade') { if (mt.dataset.mtsel) mtSel = mt.dataset.mtsel; else mtFlt = mt.dataset.mtf; renderPopup(); return; } }
      { const bc = e.target.closest('[data-bchart], [data-bper]'); if (bc && popup === 'trade') { if (bc.dataset.bchart) buyChart = buyChart === bc.dataset.bchart ? null : bc.dataset.bchart; else buyChartW = +bc.dataset.bper; renderPopup(); return; } }
      { const lk = e.target.closest('[data-lgk]'); if (lk && popup === 'ledger') { lgSel = lk.dataset.lgk || null; renderPopup(); return; } }   // 2026-11-20 장부 항목 → 오른쪽 상세
      { const fl = e.target.closest('[data-fblock]'); if (fl && popup === 'fac') { fbLock = !fbLock; renderPopup(); return; } }
      { const fu = e.target.closest('[data-f2up]'); if (fu && popup === 'fac') { const r = Gm.f2LvUp(s, fu.dataset.f2up); if (!r.ok) toast(r.why === 'gold' ? '금고가 모자랍니다' : '아직 올릴 수 없습니다', 'warn'); else { hooks.changed(); toast(`Lv ${r.lv}이 되었습니다 (${fmt(r.cost)}G)`, 'info'); } renderPopup(); return; } }   /* 113절 가-3 [임시 글] */
      { const ml = e.target.closest('[data-mtlog]'); if (ml && popup === 'trade') { mtLog = !mtLog; renderPopup(); return; } }
      { const bg = e.target.closest('[data-bgold]'); if (bg && popup === 'trade' && Gm.gqOn(s)) { if (bg.disabled) return; const [id, k] = bg.dataset.bgold.split(':'), r = Gm.setBuyGold(s, id, k === 'auto' ? null : Math.max(1, Math.min(Gm.buyGoldMax(s, id), Gm.matBuyPrice(s, id) + +k))); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); return; } }
      { const br = e.target.closest('[data-brate]'); if (br && popup === 'trade' && Gm.gqOn(s)) { if (br.disabled) return; const [id, k] = br.dataset.brate.split(':'), st = s.cfg.econ.buyRateStep || 0.05, r = Gm.setBuyRate(s, id, Gm.polRate(s, id) + +k * st); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); return; } }   // 2026-11-20 결정 52: 소재별 매입가 ±5%
      { const mp = !Gm.gqOn(s) && e.target.closest('[data-mpol], [data-mrate]'); if (mp && popup === 'trade') { const [id, v] = (mp.dataset.mpol || mp.dataset.mrate).split(':'), p = Gm.matPol(s, id), r = mp.dataset.mpol ? Gm.setMatPol(s, id, v, null) : Gm.setMatPol(s, id, 'buy', +v); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); return; } }   // 2026-11-19 결정 43
      { const cb = e.target.closest('[data-cbuy]'); if (cb && popup === 'trade') { if (cb.disabled) return; const r = Gm.consignBuy(s, +cb.dataset.cbuy); toast(r.ok ? `위탁 소재 ${r.n}개를 ${fmt(r.cost)}G에 사들였습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return; } }
      if (popup === 'order' && (Gm.gqOn(s) ? gqClick(e) : orderClick(e))) return;
      if (popup === 'car' && carClick(e)) return;
      if (popup === 'train' && trainClick(e)) return;   // 화-27
      if (popup === 'gift' && giftWinClick(e)) return;   // 5-59
      if ((popup === 'tent' || popup === 'facw' || popup === 'fac') && UI.agAct(e, s, () => renderPopup())) return;   // 화-15
      if (popup === 'facw') { const fp = e.target.closest('[data-fwp]'), fo = e.target.closest('[data-fwo]');   // 화-17
        if (fp && !fp.disabled) { const [pid, d] = fp.dataset.fwp.split(':'), it = ((s.fac || {})[facWin] || { items: {} }).items[pid]; if (it) Gm.facSet(s, facWin, pid, { price: it.price + +d }); renderPopup(); return; }
        if (fo) { const it = ((s.fac || {})[facWin] || { items: {} }).items[fo.dataset.fwo]; if (it) Gm.facSet(s, facWin, fo.dataset.fwo, { on: !it.on }); renderPopup(); return; }
        { const ft = e.target.closest('[data-fwt]'); if (ft) { const it = ((s.fac || {})[facWin] || { items: {} }).items[ft.dataset.fwt]; if (it) Gm.facSet(s, facWin, ft.dataset.fwt, { town: it.town === false }); renderPopup(); return; } }   // 화-32
        const mv = e.target.closest('[data-fwmv]'); if (mv) { const it = s.place.items.find(o => o.uid === +mv.dataset.fwmv); if (it) { UI.close(); setTimeout(() => UI.placeStart(it.id, it.uid), 250); } return; }
        const sv = e.target.closest('[data-fwst]'); if (sv) { if (!fwSure) { fwSure = true; renderPopup(); return; } const nm = ((Gm.FAC || []).find(f => f.id === facWin) || {}).name || '시설'; Gm.placeDestroy(s, +sv.dataset.fwst); fwSure = false; hooks.changed(); toast(`${josa(nm, '을', '를')} 창고에 두었습니다. 다시 놓는 데는 돈이 들지 않습니다.`, 'info'); renderPopup(); return; } }   // 2026-11-20 떠돌이 상단
      if (popup === 'meals') { const kl = e.target.closest('[data-kleft]'); if (kl) { const [n, v] = kl.dataset.kleft.split(':'), r = Gm.setMenuLeft(s, n, v); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); return; }   // 결정 47
      { const kd = e.target.closest('[data-kdet]'); if (kd) { kDet = kDet === kd.dataset.kdet ? null : kd.dataset.kdet; renderPopup(); return; } }
      { const ks = e.target.closest('[data-ksp]'); if (ks) { const [id, n] = ks.dataset.ksp.split(':'), r = Gm.spiceBuy(s, id, +n); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); return; } }   // 화-33
      { const kg = e.target.closest('[data-ksign]'); if (kg) { if (kg.disabled) return; const r = Gm.signSet(s, kg.dataset.ksign); toast(r.ok ? `${josa(kg.dataset.ksign, '을', '를')} 간판 메뉴로 걸었습니다.` : r.why, r.ok ? 'grow' : 'warn'); hooks.changed(); renderPopup(); return; } }
      { const kp = e.target.closest('[data-kps]'); if (kp) { const [n, v] = kp.dataset.kps.split(':'), d = Gm.DISH.find(x => x.name === n); if (d) { const r = Gm.setMenu(s, n, Math.max(1, Math.min(Gm.dishBase(s, d) * 3, Gm.candPrice(s, { d, sign: true }) + +v)), null, true); if (!r.ok) toast(r.why, 'warn'); } hooks.changed(); renderPopup(); return; } }
      { const kt = e.target.closest('[data-ktown]'); if (kt && Gm.dishTownSet) { const nm = kt.dataset.ktown, d = Gm.DISH.find(x => x.name === nm); Gm.dishTownSet(s, nm, d && Gm.dishTownOn ? !Gm.dishTownOn(s, d) : (s.dishTown || {})[nm] === false); renderPopup(); return; } }   // 화-32
      const kb = e.target.closest('[data-kpr], [data-kpp]'); if (kb) { if (kb.disabled) return; const [n, v] = (kb.dataset.kpr || kb.dataset.kpp).split(':'), d = Gm.DISH.find(x => x.name === n); if (d) { const mu = Gm.menuOf(s, d), r = kb.dataset.kpr ? Gm.setMenu(s, n, v === 'base' ? Gm.dishBase(s, d) : Math.max(1, Math.min(Gm.dishBase(s, d) * 3, mu.price + +v)), null) : Gm.setMenu(s, n, null, mu.prep + +v); if (!r.ok) toast(r.why, 'warn'); hooks.changed(); renderPopup(); } return; } }   // 2026-11-19 결정 37 · 39: 메뉴 가격 · 준비량
      { const c = e.target.closest('[data-ct]'); if (c && popup === 'advs') { if (!c.disabled) contractClick(c.dataset.ct); return; } }
      if (popup === 'advs' && advView === 'pts' && ptsClick(e)) return;   // 화-28
      if (popup === 'advs' && (advView === 'dismiss' || advView === 'guest') && nwClick(e)) return;   // 화-31
      if (popup === 'advs' && advView === 'gift') { const a = s.advs.find(x => x.id === openAdv); if (a && itemClick(e, a)) return; if (e.target.closest('[data-pkopen]')) { UI.open('picks'); return; } }   // 화-30
      if (popup === 'picks') { const k = e.target.closest('[data-pk]'); if (k) { const [i, v] = k.dataset.pk.split(':'), p = (s.picks || [])[+i], val = p && (p.kind === 'rareA' ? +v : v), r = Gm.pickTake(s, +i, val); toast(r.ok ? `${pickName(p, val)}을(를) 받았습니다.${p.kind !== 'item' ? ' 대장간의 선물에서 건넬 수 있습니다.' : ' 명부의 선물에서 쓸 수 있습니다.'}` : '고르지 못했습니다.', r.ok ? 'unlock' : 'warn'); hooks.changed(); if (!(s.picks || []).length) UI.close(); else renderPopup(); return; } if (e.target.closest('[data-pklater]')) { UI.close(); return; } }   // 화-30
      if (popup === 'raid' && rtClick(e)) return;   /* 138절 */
      if (popup === 'req' || popup === 'raid') { const rx = e.target.closest('[data-rx]'); if (rx) { if (!rx.disabled) rxClick(rx); return; } if (rxDD && !e.target.closest('.rx-menu')) { rxDD = null; renderPopup(); } }   /* 134절 가: 한 장의 누름 · 드롭다운 밖을 누르면 닫음 */
      if (popup === 'advs') { const gs = e.target.closest('[data-gsel]'); if (gs) { gfSel = gs.dataset.gsel; renderPopup(); return; } const gg = e.target.closest('[data-gg]'); if (gg) { if (!gg.disabled) giftClick(gg.dataset.gg); return; } }   // 화-4
      const t = e.target.closest('[data-rview], [data-rsort], [data-dgnom], [data-dgact], [data-psel], [data-lf], [data-build], [data-upg], [data-adv], [data-promo], [data-hold], [data-ctab], [data-atab], [data-kmat], [data-kslot], [data-kcook], [data-opensell], [data-ssel], [data-sone], [data-sall], [data-snf], [data-ftab], [data-place], [data-pmove], [data-tsel], [data-tpick], [data-fbs], [data-rdgo], [data-rpl], [data-rpbegin], [data-rq], [data-rqact], [data-rqnom], [data-rqmore], [data-bnom], [data-bact]'); if (!t) { const o = document.querySelector('.av-ttl.open'); if (o && !e.target.closest('.av-ttl')) o.classList.remove('open'); return; }
      if (t.dataset.rdgo) { const k = t.dataset.rdgo; if (k === 'fort') { UI.close(); UI.afterFort = () => { rdPlace = false; UI.open('raid'); }; if (!(root.Defense && root.Defense.openView && root.Defense.openView(s))) UI.afterFort = null;   /* 140절 바: 「← 침공 준비로」를 그리기 전에 돌아갈 곳을 둠 */; }   /* 133절 라-6 ㉰ (V-14): 「방어선 보기」를 닫으면 책이 리퀘스트의 침공 쪽으로 펼쳐진 채 */ else if (k === 'place') { rdPlace = true; renderPopup(); } else if (k === 'back') { rdPlace = false; renderPopup(); } return; }   /* 141절 나 (VN-36 · 42-422): 「게시판 편성」 단추와 그 길(접힌 모서리 「침공 준비로」)을 없앰 */
      if (t.dataset.rpl) { const [id, L] = t.dataset.rpl.split(':'), r = Gm.raidPlace(s, +id, L === 'x' ? null : +L); if (!r.ok) toast(r.why, 'warn'); renderPopup(); return; }   /* 109절 6: 사람을 눌러 선에 넣고 뺌 */
      if (t.dataset.rpbegin) { const r = Gm.raidBegin(s); if (!r.ok) { toast(r.why, 'warn'); return; } rdPlace = false; UI.close(); return; }   /* 109절 1: 「시작」 */
      if (t.dataset.rq === 'raid') { UI.open('raid'); return; }   /* 138절 가-0: 침공 카드 → 「침공」 갈피 */
      if (t.dataset.rq) { if (rqSel !== t.dataset.rq) { bossSel = []; bossMsg = ''; } nomPk = null; rqSel = t.dataset.rq; rqMsg = ''; rqNomMore = false; renderPopup(); return; }
      if (t.dataset.rqmore) { rqNomMore = !rqNomMore; renderPopup(); return; }
      if (t.dataset.rqact) { rqAct(t.dataset.rqact); return; }
      if (t.dataset.rqnom) { rqNom(+t.dataset.rqnom); return; }
      if (t.dataset.bnom) { bossNom(+t.dataset.bnom); return; }   // 2026-11-30 보스 자리
      if (t.dataset.bact) { bossAct(t.dataset.bact); return; }
      if (t.dataset.dgnom) { dgNom(+t.dataset.dgnom); return; }   // 2026-11-21 던전 파티 고르기
      if (t.dataset.dgact) { dgAct(t.dataset.dgact); return; }
      if (t.dataset.fbs) { const fg = q('#popBody .fgrid'), fy = fg ? fg.scrollTop : 0; fbSel = t.dataset.fbs; renderPopup(); const fg2 = q('#popBody .fgrid'); if (fg2) fg2.scrollTop = fy; return; }   /* 133절 다 (V-6): 칸을 눌러도 목록의 자리 그대로 */
      if (t.dataset.tsel) { t.closest('.av-ttl').classList.toggle('open'); return; }
      if (t.dataset.tpick != null) { const a = s.advs.find(x => x.id === openAdv); if (a) { const k = +t.dataset.tpick; if (k < 0) delete a.title; else a.title = k; } renderPopup(); return; }
      if (t.dataset.ftab) { facTab = t.dataset.ftab; renderPopup(); return; }
      if (t.dataset.place) { UI.placeStart(t.dataset.place, null); return; }
      if (t.dataset.pmove) { const it = s.place.items.find(x => x.uid === +t.dataset.pmove); if (it) UI.placeStart(it.id, it.uid); return; }
      if (t.dataset.opensell) { UI.open('sell'); return; }
      if (t.dataset.ssel) { sellSel = t.dataset.ssel; renderPopup(); return; }
      if (t.dataset.sone) { sellDo([t.dataset.sone], false); renderPopup(); return; }
      if (t.dataset.sall) { sellDo([t.dataset.sall], true); renderPopup(); return; }
      if (t.dataset.snf) { sellDo(Object.values(MATS).filter(m => m.line !== 'food').map(m => m.id), true); renderPopup(); return; }
      if (t.dataset.psel) { promoSel = +t.dataset.psel; renderPopup(); return; }
      if (t.dataset.lf) { logFilter = t.dataset.lf; renderPopup(); const l = q('#popBody .gl-past, #popBody .gl-list'); if (l) l.scrollTop = 0; return; }
      if (t.dataset.kmat) { if (kSel.length < 3 && !kSel.includes(t.dataset.kmat)) kSel.push(t.dataset.kmat); kMsg = null; renderPopup(); return; }
      if (t.dataset.kslot) { kSel.splice(+t.dataset.kslot, 1); kMsg = null; renderPopup(); return; }
      if (t.dataset.kcook) {   // 큰 솥 연출(약 1.6초) 뒤 결과. 연출 중 식당 아무 곳이나 누르면 바로 결과
        if (kAnim) return;
        const r = Gm.cook(s, kSel);
        if (r.kind === 'known' || r.kind === 'invalid' || r.kind === 'unready') { kMsg = cookMsg(r); renderPopup(); kToast(kMsg);
          if (r.kind === 'known') { const c = [...document.querySelectorAll('#popBody .kdish[data-dt]')].find(x => x.dataset.dt === r.dish.name); if (c) { c.scrollIntoView({ block: 'nearest' }); c.classList.remove('kflash'); void c.offsetWidth; c.classList.add('kflash'); setTimeout(() => c.classList.remove('kflash'), 1900); } }   // 메뉴판의 그 요리 카드 반짝임
          return; }
        kAnim = { sel: kSel.slice(), r }; kSel = []; kMsg = null; kFx = ''; hooks.changed(); renderPopup();
        kTimer = setTimeout(kitchenDone, 1600); return;
      }
      if (t.dataset.atab) { if (advTab !== t.dataset.atab) advFlip = true; advTab = t.dataset.atab; renderPopup(); return; }
      if (t.dataset.ctab) { codexTab = +t.dataset.ctab; renderPopup(); return; }
      if (t.dataset.build) { Gm.build(s, t.dataset.build); hooks.changed(); }
      if (t.dataset.upg) { Gm.upgrade(s, t.dataset.upg); hooks.changed(); }
      else if (t.dataset.promo) decide(+t.dataset.promo, t.dataset.cls);
      else if (t.dataset.hold) decide(+t.dataset.hold, null);
      else if (t.dataset.rview) { rosView = t.dataset.rview; try { localStorage.setItem('pf.rosView', rosView); } catch (e) {} renderPopup(); }
      else if (t.dataset.rsort) { rosStat = +t.dataset.rsort; renderPopup(); }
      else if (t.dataset.adv) { openAdv = +t.dataset.adv; renderPopup(); }
    });
  }

  // 관문 1 검증 (1차와 같은 기준)
  function verify() {
    const b = q('#popBody'); b.innerHTML = '<p class="muted">100판을 돌려 계산하는 중…</p>';
    setTimeout(() => {
      const Sim = root.GuildSim, N = 100; let op = 0, d = 0, f = 0;
      for (let i = 0; i < N; i++) { const g = Gm.newGame(Sim.defaults(), 7000 + i); Gm.autoPlace(g, true); for (let w = 0; w < 48; w++) { Gm.autoRequests(g); /* 리퀘스트 자동 처리 (2026-11-16, 시뮬레이터 reqStep과 같은 규칙) */ Gm.stepWeek(g); Gm.autoCook(g); /* 요리: 재료가 모이면 바로 만든다고 가정 (시뮬레이터와 같음) */ if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); /* 테이블 자동 배치 (tools/gate1_check.js와 같음) */ } op += g.history.reduce((t, m) => t + m.net, 0) / g.history.length; d += g.stats.done; f += g.stats.fail; }
      const cfg = Sim.defaults(); cfg.run.maxYears = 1; let o2 = 0, d2 = 0, f2 = 0;
      for (let i = 0; i < N; i++) { const r = Sim.simulate(cfg, 'balanced', 7000 + i); o2 += r.firstNetF.reduce((a, c) => a + c, 0) / r.firstNetF.length; d2 += r.qDone; f2 += r.qFail; }
      const gOp = op / N, sOp = o2 / N, gS = d / (d + f), sS = d2 / (d2 + f2);
      const okOp = gOp >= 300 && gOp <= 600 && Math.abs(gOp - sOp) / sOp < 0.1, okS = gS >= 0.65 && gS <= 0.85 && Math.abs(gS - sS) < 0.05;
      const pill = (ok, t) => `<span class="pill2 ${ok ? 'ok' : 'bad'}">${t}</span>`;
      b.innerHTML = `<table><tr><th>지표</th><th class="n">게임</th><th class="n">시뮬레이터</th><th>판정</th></tr>
        <tr><td>첫해 월 운영 순이익</td><td class="n">${fmt(gOp)}G</td><td class="n">${fmt(sOp)}G</td><td>${pill(okOp, okOp ? '통과' : '확인 필요')}</td></tr>
        <tr><td>의뢰 성공률</td><td class="n">${(gS * 100).toFixed(1)}%</td><td class="n">${(sS * 100).toFixed(1)}%</td><td>${pill(okS, okS ? '통과' : '확인 필요')}</td></tr></table>
        <p class="muted">전직 규칙(3-A)과 명성이 더해졌지만 첫해에는 영향이 작아 1차와 비슷한 결과가 나와야 합니다. 시뮬레이터에도 같은 명성 규칙을 넣었습니다.</p>`;
    }, 30);
  }

  // ---------- 리나 대화 (M2-11) ----------
  const DLG_WAIT = 1.0; // 하단 HUD가 다 내려간 뒤(초) 대사창이 나타난다
  const Dlg = { open: false, lines: [], cur: null, shown: 0, t: 0, hold: 0, wait: 0, gap: 0 };
  // 2026-11-19 사용자: 리퀘스트 대사가 이어서 오면 한 대화처럼 보임 → UI.say 한 번 = 한 장면. 앞 장면이 끝나면 대화창을 닫고 HUD가 돌아온 뒤(DLG_GAP초)
  //   다음 장면을 다시 「HUD 빠짐 → 대화 → 대화 끝 → HUD 원위치」 순서로 시작. 장면 사이는 {brk} 줄로 표시
  const DLG_GAP = 2.2;   // HUD가 원위치로 돌아오는 시간(지연 0.3 + 0.9초) + 약 1초 쉼
  // 대화 장면 (data/dialog.csv): 장면 이름과 {변수} 값으로 [{face, text}] 를 만든다
  UI.lines = function (id, vars) {
    const D = (root.GAME_DATA && root.GAME_DATA.dialog) || {};
    const josaFill = (k, sfx, v) => { if (!sfx) return v; const [a, b] = sfx.split('/'); const c = String(v).charCodeAt(String(v).length - 1); const bat = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0; return v + (bat ? a : b); };   // {cls:이에요/예요} → 받침이면 앞, 없으면 뒤 (2026-11-16 대사 검수 D12 · T175)
    return (D[id] || []).map(l => ({ face: l.face, text: l.text.replace(/\{(\w+)(?::([^}]+))?\}/g, (m0, k, sfx) => vars && vars[k] != null ? josaFill(k, sfx, vars[k]) : m0) }));
  };
  // ---------- 계약 흐름 (2026-11-19 사용자 결정 10 ② ⑤ ⑥ · 시안 docs/design/mockups/test_1119/4 · 5) ----------
  //   ⑤ 끝나기 2주 전(갱신할 수 있게 되는 주) 리나가 기록창에 알림 · ⑥ 계약이 끝나거나 갱신되면 결산 카드 (게임 game_core.js 의 s.ctDone)
  function ctWatch() {
    if (!s) return;
    for (const a of s.advs) { const c = a.contract; if (!a.alive || !c || c.next || s.week !== c.end - 1 || c.warned === c.end) continue;
      c.warned = c.end; UI.chat('리나', `마스터, ${a.name} 씨 계약이 2주 뒤에 끝나요. 갱신하시려면 모험가 장 「계약 제안」에서 조건을 정해 주세요.`, 'lina'); }
    const q_ = s.ctDone || []; if (!q_.length || document.querySelector('.ctEnd, .gupG') || UI.dlgBusy() || popup) return;   // 대화 · 창이 끝난 뒤 다음 주에 띄움
    const r = q_.shift(), guild = r.fee - r.pay - r.sup, rec = r.done + r.fail;
    clkStop('ct');
    const m = document.createElement('div'); m.className = 'ctEnd gupG';
    m.innerHTML = `<div class="gupG-card"><div class="sub">${r.weeks}주 계약이 ${r.how === 'renew' ? '끝나고 새 계약으로 이어져요' : '끝났어요'} (${r.start}주 ~ ${r.end}주)</div><h2 style="font-size:30px">${esc(r.name)} · 계약 결산</h2>
      <div class="ctR"><span>함께 한 의뢰</span><span>성공 ${r.done} · 실패 ${r.fail} · 지명 ${r.nom}번</span><b>${rec}건</b></div>
      <div class="ctR"><span>${esc(r.name)} 수입</span><span>의뢰 실수령 ${fmt(r.net)}G + 월 보수 ${fmt(r.pay)}G + 지원 ${fmt(r.sup)}G</span><b>${fmt(r.net + r.pay + r.sup)}G</b></div>
      <div class="ctR"><span>길드 몫</span><span>계약 수수료 ${fmt(r.fee)}G − 보수 ${fmt(r.pay)}G − 지원 ${fmt(r.sup)}G</span><b class="${guild < 0 ? 'neg' : ''}">${guild >= 0 ? '+' : ''}${fmt(guild)}G</b></div>
      ${r.att0 != null ? `<div class="ctR"><span>애착</span><span>${attStage(r.att0)} → ${attStage(r.att1)}</span><b>${r.att0} → ${r.att1}</b></div>` : ''}
      <div class="lina"><i class="f"></i><span><b>리나</b> “${r.how === 'renew' ? `${esc(r.name)} 씨, 다음 계약도 잘 부탁해요!` : guild >= 0 ? `${esc(r.name)} 씨, 이번 계약 동안 정말 든든했어요.` : `${esc(r.name)} 씨 덕분에 의뢰는 잘 됐지만, 보수가 수수료보다 많았어요.`}”</span></div>
      <button class="ux-btn primary" data-ct="ok">확인</button>${r.how === 'end' && s.advs.some(a => a.id === r.id && a.alive) ? ' <button class="ux-btn" data-ct="re">다시 계약 제안</button>' : ''}</div>`;
    stage.ui.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    const close = () => { m.classList.remove('on'); setTimeout(() => m.remove(), 300); clkGo('ct'); };
    m.querySelector('[data-ct="ok"]').onclick = close;
    const re = m.querySelector('[data-ct="re"]'); if (re) re.onclick = () => { close(); openAdv = r.id; UI.open('advs'); setTimeout(() => { openAdv = r.id; const t = document.querySelector('[data-sub="advs:contract"]'); if (t) t.click(); }, 50); };
  }
  const attStage = v => v >= 90 ? '토박이' : v >= 60 ? '동반자' : v >= 30 ? '새내기' : '방랑자';
  { const st_ = document.createElement('style'); st_.textContent = `.ctEnd .ctR{display:grid;grid-template-columns:120px 1fr 92px;gap:8px;text-align:left;font-size:16px;padding:6px 4px;border-bottom:1px dashed rgba(122,74,40,.25)}.ctEnd .ctR b{text-align:right}.ctEnd .ctR b.neg{color:#b5302a}.ctEnd .ctR span:nth-child(2){color:#6b4a2e;font-size:14.5px}
.bk-av .ct-bar{display:block;width:120px;height:5px;margin-top:3px;border-radius:3px;background:rgba(110,72,36,.2);overflow:hidden}.bk-av .ct-bar i{display:block;height:100%;background:#2f6a52}.bk-av .ct-bar.end i{background:#c9963e}`; document.head.appendChild(st_); }
  // ---------- 길드 승급 카드 (2026-11-19 사용자 결정 17 · 시안 docs/design/mockups/test_1119/6_grade.png) ----------
  //   침공 결과 창 「확인」 뒤 invasion.js가 부름. 배지 바뀜 · 리나 한마디 · 새로 열린 것 · 보상 → 「확인」을 누르면 배지가 왼쪽 위 등급 자리로 날아감. 그동안 시간 멈춤
  //   팡파르: 게임에 효과음 파일이 아직 없어 넣지 않음 (효과음이 생기면 여기서 재생)
  const PROTO_END = [   // 2026-11-24 사용자: 길드 승급(E급)하면 프로토타입이 끝났다는 리나 대사 (A안: 대사 뒤 계속 플레이)
    { name: '리나', face: 'laugh', text: '마스터, 정말 해냈어요! 우리 길드가 E급이 됐어요!' },
    { name: '리나', face: 'serious', text: '…그리고 하나 말씀드릴 게 있어요. 지금 보고 계신 프로토타입은 여기까지예요.' },
    { name: '리나', face: 'smile', text: '여기까지 길드를 키워 주셔서 정말 고마워요. 느낀 점을 들려주시면 다음 이야기에 꼭 담을게요!' },
    { name: '리나', face: 'smile', text: '원하시면 지금 길드에서 계속 놀아 보셔도 괜찮아요. 새로운 일은 더 생기지 않지만요, 헤헤.' }
  ];
  const GUP_LINA = ['', '해냈어요, 마스터! 이제 우리 길드도 어엿한 E급이에요!', '마스터, D급이래요! 마을 사람들이 우리 얘기만 해요!', 'C급… 이제 왕국에서도 우리 길드를 알아요!', 'B급이에요! 꿈만 같아요, 마스터.', 'A급… 마스터, 우리 정말 대단해요!', 'S급! 세상에서 제일 이름난 길드가 됐어요!'];
  UI.gradeUp = function (g) {
    if (!s || g < 1 || (s.gupShown || 0) >= g) return; s.gupShown = g; const old = g - 1, cap0 = Gm.advCap(Object.assign({}, s, { grade: old })), cap1 = Gm.advCap(s), R = (s.main && s.main.result) || {};
    const facs = Object.keys(Gm.FAC_COST).filter(f => Gm.FAC_COST[f] === g).map(f => FAC_LABEL[f] || FACNAME[f] || f);
    const list = [...facs.map(f => `<li><b>새로 열림</b> · ${esc(f)} 건설</li>`), cap1 > cap0 ? `<li><b>늘어남</b> · 모험가 정원 ${cap0} → ${cap1}명</li>` : '', `<li><b>새로 열림</b> · ${GR[g]}급 의뢰 · ${GR[g]}급 장비</li>`,
      R.gold || R.fame ? `<li><b>보상</b> · ${R.gold ? fmt(R.gold) + 'G' : ''}${R.gold && R.fame ? ' · ' : ''}${R.fame ? '명성 +' + R.fame : ''}</li>` : ''].join('');
    clkStop('gup');
    const m = document.createElement('div'); m.className = 'gupG';
    m.innerHTML = `<div class="gupG-card"><div class="sub">영주님이 길드를 인정했습니다</div><h2>${GR[g]}급 길드 승급!</h2>
      <div class="bds"><i class="bd old" style="background-image:url(assets/ui/hud/badge_${GR[old]}.png)"></i><span class="ar">➜</span><i class="bd new" style="background-image:url(assets/ui/hud/badge_${GR[g]}.png)"></i></div>
      <div class="lina"><i class="f"></i><span><b>리나</b> “${esc(GUP_LINA[g] || GUP_LINA[1])}”</span></div><ul>${list}</ul><button class="ux-btn primary" data-gup="ok">확인</button></div>`;
    stage.ui.appendChild(m); requestAnimationFrame(() => m.classList.add('on'));
    m.querySelector('[data-gup]').onclick = () => {
      const bd = m.querySelector('.bd.new'), to = q('#hGrade'), ur = stage.ui.getBoundingClientRect(), k = ur.width / 1920 || 1;
      if (bd && to) { const a = bd.getBoundingClientRect(), b = to.getBoundingClientRect(), fly = bd.cloneNode(); fly.className = 'gupG-fly'; fly.style.cssText += `;left:${(a.left - ur.left) / k}px;top:${(a.top - ur.top) / k}px;width:${a.width / k}px;height:${a.height / k}px`;
        stage.ui.appendChild(fly); requestAnimationFrame(() => { fly.style.left = (b.left - ur.left) / k + 'px'; fly.style.top = (b.top - ur.top) / k + 'px'; fly.style.width = b.width / k + 'px'; fly.style.height = b.height / k + 'px'; });
        setTimeout(() => { fly.remove(); to.classList.add('gupG-pop'); setTimeout(() => to.classList.remove('gupG-pop'), 700); UI.hud(); }, 750); }
      m.classList.remove('on'); setTimeout(() => m.remove(), 300); clkGo('gup');
      if (g === 1 && !s.protoEnd) { s.protoEnd = s.week; setTimeout(() => UI.say(PROTO_END), 1100); }   // 2026-11-24 사용자 12:06 「A로 진행해줘」: E급 승급 = 프로토타입 끝 → 리나가 알리고 그대로 계속 플레이
    };
  };
  { const st_ = document.createElement('style'); st_.textContent = `.gupG{position:absolute;inset:0;z-index:45;background:rgba(18,10,4,.6);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .3s}.gupG.on{opacity:1}
.gupG-card{width:640px;background:#fbf3e2;border:3px solid #b8862e;border-radius:18px;padding:26px 34px;color:#3b2a1e;box-shadow:0 12px 40px rgba(0,0,0,.4);text-align:center;transform:scale(.9);transition:transform .35s cubic-bezier(.3,1.6,.5,1)}.gupG.on .gupG-card{transform:none}
.gupG-card h2{margin:6px 0 4px;font-size:36px;letter-spacing:2px}.gupG-card .sub{color:#8a6a4a;font-size:15px}
.gupG-card .bds{display:flex;align-items:center;justify-content:center;gap:24px;margin:14px 0 6px}.gupG-card .bd{width:100px;height:100px;background:center/contain no-repeat}.gupG-card .bd.old{opacity:.4;transform:scale(.8)}
.gupG-card .bd.new{filter:drop-shadow(0 0 14px #ffd75e);animation:gupGin .9s .3s both}.gupG-card .ar{font-size:30px;color:#b8862e}
@keyframes gupGin{0%{transform:scale(0) rotate(-180deg);opacity:0}70%{transform:scale(1.2)}100%{transform:none;opacity:1}}
.gupG-card .lina{display:flex;gap:12px;align-items:center;text-align:left;background:#fff;border-radius:12px;padding:10px 14px;margin:12px 0;font-size:16px}
.gupG-card .lina .f{width:60px;height:60px;border-radius:50%;flex:none;border:2px solid #d9a066;background:url(assets/npc/lina_face_smile.png) -38px -34px/auto 256px no-repeat #f1d9c0}
.gupG-card ul{text-align:left;margin:10px 0 14px;padding:0;list-style:none}.gupG-card li{padding:6px 10px;border-bottom:1px dashed rgba(122,74,40,.3);font-size:17px}.gupG-card li b{color:#2f6a52}
.gupG-fly{position:absolute;z-index:46;background:center/contain no-repeat;transition:all .7s cubic-bezier(.5,0,.3,1)}.gupG-pop{animation:gupGpop .7s}@keyframes gupGpop{40%{transform:scale(1.5);filter:drop-shadow(0 0 10px #ffd75e)}}`; document.head.appendChild(st_); }
  // 2026-11-22 시안 6 반영: 책이 열려 있으면 대화를 미뤘다가 책을 닫을 때 보여 줌 (급한 것: 기본 튜토리얼 · 침공 중 · urgent 표시는 바로)
  const dlgLater = [], dlgOnce = new Set();
  const dlgUrgent = () => (root.Tutorial && root.Tutorial.active && root.Tutorial.active() && s.tut && !s.tut.base) || (root.Invasion && root.Invasion.on);
  const dlgNextUrgent = () => { const L = Dlg.cur || Dlg.lines.find(x => !x.brk && !x.fn); return !!(L && L.urgent); };
  const dlgRt = () => { const L = Dlg.cur || Dlg.lines.find(x => !x.brk && !x.fn); return !!(L && L.rt); };   /* 141절 가: 침공의 튜토리얼의 말은 세우기 · 싸움 위에서도 바로 */   // 지금 줄(없으면 다음 줄)이 urgent 인가
  // 2026-12-08 P-28 · P-26 (결정 42-184 · 넘김 글 10-12 나): 화면을 가로막는 창이 떠 있는가 — 책(popup) 말고 화면 위에 따로 뜨는 창을 한 곳에 모음.
  //   이름 짓기(#nmPop) · 왕국의 편지(#royLay) · 계약 결산과 길드 승급 카드(.gupG) · 모험가 승급 카드(#gupLay) · 리퀘스트 완료 카드(#rqdLay). 새 창을 지으면 여기에 더함
  //   대화의 장면이 시작될 때(첫 줄 대기)와 장면 사이 쉼에서 이것이 참이면 책이 열려 있을 때와 같이 미룸 → 창이 닫힌 뒤에 대화가 뜸(전: 계약 결산 카드 · 이름 창 뒤에서 대화가 함께 떴음)
  const WIN_UP = '#nmPop.on, #royLay, .gupG, #gupLay.on, #rqdLay.on, #rtOf.on';   /* #rtOf: 198절 영주의 제안 */
  const winUp = () => performance.now() - rqdOff < RQD_OUT || !!document.querySelector(WIN_UP); UI.winUp = winUp;   // 103절 ③: 떠오르는 글(actors.js)도 이것을 읽음
  // 112-4 (111-3 · 결정 42-267): 방어선의 작은 침공 — 배치 화면부터 결과 창을 닫을 때까지 대화창을 띄우지 않고 줄을 세워 둠(raid,lines 판만 · 끝 침공 · 107절의 한 곳 싸움은 그대로)
  const raidHold = () => !!(s && s.raid && (s.raid.st === 'place' || (s.raid.st === 'live' && s.raid.run && s.raid.run.lines) || (root.Defense && root.Defense.on)));
  UI.raidHold = raidHold;
  /* 149절 가 (42-469 · 개발 2호 10-55): 전에는 첫 줄 대기(Dlg.wait) · 장면 사이 쉼에서 책(popup)이 열려 있으면 urgent가 아닌 줄을 미뤘음(2026-11-22 시안 6) — 그동안 지금 줄(Dlg.cur)이 있어 dlgBusy가 참이라
       시계가 대화를 기다리며 멈추고(42-425) 대화 창은 닫혀 있어 「멈춘 것처럼」 보였음(판마다 7 ~ 8번). urgent 줄(침공 튜토리얼의 rt 줄 · 기본 튜토리얼 동안)만 책 위에 바로 떴음(p3의 「왔어요!」).
       → 책은 더 막지 않음: 대기열에 든 대사는 책이 열려 있어도 책 위에 뜸(책은 닫지 않음). 책이 열린 동안 새로 시작되는 대화(UI.say → dlgLater)는 그대로 닫을 때 보임.
     149절 다 (42-471): 가로막는 창(이름 창 · 편지 · 승급 · 완료 카드 — WIN_UP)은 urgent 줄도 기다림 → 그 창을 닫은 뒤에 대사가 뜸 */
  const dlgPass = () => { const L = Dlg.cur || Dlg.lines.find(x => !x.brk && !x.fn); return !!(L && (L.rt || L.pass)); };   /* 210절 마: 안내 자신의 말(rt · 맺음말 · 바로 답하는 말)은 기다리지 않음 */
  const dlgHold = () => (raidHold() && !dlgRt()) || winUp() || rqdQ.length > 0 || !!stage.ui.querySelector('.rq-stamp') || (!!(root.RaidField && root.RaidField.busy()) && !dlgRt()) /* 210절 마: 영주의 제안 · 건설 화면 동안 */ || (!!(root.Tutorial && root.Tutorial.holdDlg && root.Tutorial.holdDlg()) && !dlgPass());   /* 154절 나 (42-483): 접수대 안내가 「시설」을 연 동안은 대사가 기다림 */
  UI.dlgFlush = function () { if (popup || raidHold() || !dlgLater.length) return; const L = dlgLater.splice(0); for (const x of L) UI.say(x); };   /* 112-4: 결과 창을 닫으면(defense.js finish) 미뤄 둔 대사를 뜬 순서대로 */
  UI.say = function (lines, opt) { // [{face:'smile', text:'…'}, …]
    if (lines && lines.length) lines = lines.filter(L => !(L.stale && L.stale()));   /* 139절 5 */
    if (!lines || !lines.length) return;
    if (opt && opt.urgent) lines = lines.map(L => Object.assign({}, L, { urgent: true }));   // 줄마다 표시해 둬야 첫 줄 대기(Dlg.wait)에서 dlgHold 가 알아봄
    if (raidHold() && !Dlg.open && !(opt && opt.rt)) { dlgLater.push(lines); return; }   /* 112-4: 방어전 동안은 줄에 (글은 그때의 것 그대로) */
    if (popup && !(opt && opt.urgent) && !dlgUrgent() && !Dlg.open) { dlgLater.push(lines); UI.reqBadge && UI.reqBadge(); return; }
    if (opt && (opt.front || opt.rt || opt.urgent) && root.Tutorial && root.Tutorial.holdDlg && root.Tutorial.holdDlg()) { opt = Object.assign({}, opt, { front: true }); lines = lines.map(L => L.fn || L.brk ? L : Object.assign({}, L, { pass: true })); if (!Dlg.cur) Dlg.gap = 0; /* 보이지 않는 줄의 쉼을 기다리지 않고 바로 */ }   /* 210절 마: 안내가 다른 대사를 붙잡아 둔 동안의 제 말은 줄 선 것보다 먼저 */
    if (opt && (opt.front || opt.rt) && Dlg.cur && Dlg.wait > 0 && !q('#dlg').classList.contains('open')) { const L = Dlg.cur; if (L.once) dlgOnce.delete(L.once + '|' + L.text); L.said = 1; Dlg.lines.unshift(L); Dlg.cur = null; Dlg.open = false; Dlg.wait = 0; }   /* 209절 라: 아직 보이지 않은 첫 줄(기다리는 중)은 줄로 되돌림 */
    if (opt && (opt.rt || opt.front /* 209절 라 (V-50): 한 가지 일의 맺음말은 줄 선 다른 대사보다 먼저 */) && Dlg.lines.length) {   /* 141절 가: 침공의 튜토리얼의 말은 줄을 선 다른 대화(책 뒤에서 기다리는 것 포함)보다 먼저 — 지금 장면이 끝난 뒤에 */
      if (Dlg.cur) { let i = Dlg.lines.findIndex(x => x.brk); if (i < 0) i = Dlg.lines.length; Dlg.lines.splice(i, 0, { brk: true }, ...lines); } else Dlg.lines.unshift(...lines, { brk: true });
    } else {
    if (Dlg.cur || Dlg.lines.length || Dlg.gap > 0) Dlg.lines.push({ brk: true });   // 앞 장면이 아직 있으면 장면 나눔
    Dlg.lines.push(...lines); }
    if (!Dlg.open && !(Dlg.gap > 0)) next();
  };
  // 리나 초상: 눈 뜬 상반신 + 얼굴 조각(뜸·반쯤·감김)을 캔버스에 겹쳐 그린다. 그림이 없으면 예전 lina_face_* 한 장으로 대신한다.
  const BLINK = { rows: ['smile', 'serious', 'laugh', 'worried', 'awkward', 'surprised'], x: 117, y: 116, w: 97, h: 93 };
  const BLINK_SEQ = [[1, 0.05], [2, 0.07], [1, 0.05]]; // [칸, 지속초] : 뜸 → 반쯤 → 감김 → 반쯤 → 뜸
  Dlg.expr = 'smile'; Dlg.bs = 0; Dlg.bt = 0; Dlg.bi = -1; Dlg.bnext = 2.5;
  // 2026-11-16: 의뢰인 NPC 8명도 같은 방식 (root.NPC_PORTRAITS). Dlg.who = 'lina' 또는 NPC 이름
  const okImg = k => { const a = root.Assets.items; return !!(a[k] && a[k].ok); };
  const npcOf = name => { const P = root.NPC_PORTRAITS && root.NPC_PORTRAITS[name]; return P && okImg(P.key + '_stand') && okImg(P.key + '_blink') ? P : null; };
  const standOK = () => Dlg.who && String(Dlg.who).startsWith('adv:') ? false : Dlg.who && Dlg.who !== 'lina' ? !!npcOf(Dlg.who) : okImg('lina_stand') && okImg('lina_blink');
  function drawStand() {
    const a = root.Assets.items, c = q('#dlgStand'), g = c.getContext('2d');
    if (Dlg.who && String(Dlg.who).startsWith('adv:')) return;   // 모험가 상반신은 setAdv 가 그림
    if (Dlg.who && Dlg.who !== 'lina') {   // 의뢰인: 표정 1가지(눈 조각 1줄)
      const P = npcOf(Dlg.who); if (!P) return; const [x, y, w, h] = P.eye;
      if (c.width !== P.w || c.height !== P.h) { c.width = P.w; c.height = P.h; }
      g.clearRect(0, 0, c.width, c.height); g.drawImage(a[P.key + '_stand'].img, 0, 0);
      g.drawImage(a[P.key + '_blink'].img, Dlg.bs * w, 0, w, h, x, y, w, h); return;
    }
    if (c.width !== 341 || c.height !== 640) { c.width = 341; c.height = 640; }
    const r = Math.max(0, BLINK.rows.indexOf(Dlg.expr));
    g.clearRect(0, 0, c.width, c.height); g.drawImage(a.lina_stand.img, 0, 0);
    g.drawImage(a.lina_blink.img, Dlg.bs * BLINK.w, r * BLINK.h, BLINK.w, BLINK.h, BLINK.x, BLINK.y, BLINK.w, BLINK.h);
  }
  // 2026-11-19 모험가 대사 일러스트 (사용자: C 상반신) — assets/chr/bust/{직업}_{f|m}.webp (높이 640, 원본 archive/art_source/illustrations, 배경 지움). 눈 깜빡임 없음
  const BUST = {}, bustKey = a => ['warrior', 'archer', 'mage', 'cleric', 'rogue'][a.core] + '_' + (a.id % 2 ? 'm' : 'f');   // 성별 = 얼굴 그림(faceStyle)과 같은 규칙
  const bustImg = a => { const k = bustKey(a); if (!BUST[k]) { const im = new Image(); im.src = 'assets/chr/bust/' + k + '.webp'; BUST[k] = im; } return BUST[k]; };
  function setAdv(a) {
    if (!a || a.core == null) return false; const im = bustImg(a);
    const draw = () => { if (Dlg.who !== 'adv:' + a.id) return; const c = q('#dlgStand'), g = c.getContext('2d'); if (c.width !== im.naturalWidth || c.height !== im.naturalHeight) { c.width = im.naturalWidth; c.height = im.naturalHeight; } g.clearRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); };
    Dlg.who = 'adv:' + a.id; Dlg.expr = 'adv'; q('#dlgStand').hidden = false; q('#dlgFace').hidden = true;
    if (im.complete && im.naturalWidth) draw(); else { q('#dlgStand').getContext('2d').clearRect(0, 0, 9999, 9999); im.onload = draw; }
    return true;
  }
  function setNpc(name) {   // 의뢰인 초상으로 바꿈 (그림이 없으면 false)
    if (!npcOf(name)) return false;
    Dlg.who = name; Dlg.expr = 'npc'; Dlg.bs = 0; Dlg.bi = -1; Dlg.bnext = 1.5 + Math.random() * 2;
    q('#dlgStand').hidden = false; q('#dlgFace').hidden = true; drawStand(); return true;
  }
  function setFace(face) {
    const a = root.Assets.items, old = a['lina_face_' + face];
    Dlg.who = 'lina';
    if (standOK()) {
      Dlg.expr = face; Dlg.bs = 0; Dlg.bi = -1; Dlg.bnext = 2 + Math.random() * 2;
      q('#dlgStand').hidden = false; q('#dlgFace').hidden = true; drawStand(); return;
    }
    q('#dlgStand').hidden = true; q('#dlgFace').hidden = false;
    old && (q('#dlgFace').src = old.img.src || old.img.toDataURL());
  }
  function blinkTick(dt) { // 2.5~5.5초마다 한 번, 가끔(15%) 연달아 두 번. 웃는 눈(laugh)은 깜빡이지 않는다
    if (!standOK() || Dlg.expr === 'laugh') return;
    if (Dlg.bi < 0) { if ((Dlg.bnext -= dt) > 0) return; Dlg.bi = 0; Dlg.bt = 0; }
    Dlg.bt += dt; const st = BLINK_SEQ[Dlg.bi];
    if (Dlg.bt >= st[1]) { Dlg.bt -= st[1]; Dlg.bi++; }
    const bs = Dlg.bi >= BLINK_SEQ.length ? 0 : BLINK_SEQ[Dlg.bi][0];
    if (Dlg.bi >= BLINK_SEQ.length) { Dlg.bi = -1; Dlg.bnext = Math.random() < 0.15 ? 0.15 : 2.5 + Math.random() * 3; }
    if (bs !== Dlg.bs) { Dlg.bs = bs; drawStand(); }
  }
  function next() {
    let L = Dlg.lines.shift();
    while (L && (L.fn || (L.brk && !Dlg.cur) || (L.stale && L.stale()) || (L.once && dlgOnce.has(L.once + '|' + L.text)))) { if (L.fn) { try { L.fn(); } catch (e) { console.error(e); } } L = Dlg.lines.shift(); }   // 2026-11-18 튜토리얼: {fn} 줄 = 대사 사이에서 실행할 일 (대사창에는 안 나옴) · 장면 첫머리의 {brk}는 건너뜀
    if (L && L.brk) { Dlg.gap = DLG_GAP; L = null; }   // 장면 끝: 대화창을 닫고 HUD가 돌아올 때까지 쉼 (남은 줄은 그대로)
    if (!L) { Dlg.open = false; Dlg.cur = null; Dlg.wait = 0; Dlg.closedAt = performance.now(); q('#dlg').classList.remove('open'); q('#logBox').classList.remove('hide'); stage.ui.classList.remove('dlgOn'); root.Lina.chatting = false; return; }
    if (L.once) dlgOnce.add(L.once + '|' + L.text);   /* 139절 3 (V-18): 「한 번만」 표시가 붙은 대사는 이 판에서 한 번만 보임(밀렸다가 다시 들어와도) */
    Dlg.open = true; Dlg.cur = L; Dlg.shown = 0; Dlg.t = 0; Dlg.hold = 0;
    const first = !stage.ui.classList.contains('dlgOn');
    if (first) { Dlg.wait = DLG_WAIT; Dlg.t = 0; } else q('#dlg').classList.add('open');
    q('#logBox').classList.add('hide'); stage.ui.classList.add('dlgOn');
    const spk = L.name || '리나'; q('#dlgName').textContent = spk; if (L.said) L.said = 0; else UI.chat(spk, L.text, spk === '리나' ? 'lina' : null, L.adv || null);   // 2026-11-16: 리나가 아닌 화자(의뢰인 · 모험가)는 이름표만 (NPC 초상은 그림이 들어오면 연결)
    const npc = spk !== '리나' && (setNpc(L.npc || spk) /* 198절: 이름표와 다른 그림(영주의 사자 = 왕국 사자) */ || setAdv(L.adv));   // 의뢰인 8명은 초상 + 눈 깜빡임 (2026-11-16) · 모험가는 상반신 일러스트 (2026-11-19)
    if (spk === '리나') setFace(L.face); else if (!npc) { Dlg.who = null; q('#dlgStand').hidden = true; q('#dlgFace').hidden = true; }
    q('#dlg').classList.toggle('noface', spk !== '리나' && !npc);
    q('#dlgText').textContent = ''; q('#dlgNext').hidden = true;
  }
  UI.advance = function () {
    if (!Dlg.cur || Dlg.wait > 0) return;
    if (Dlg.shown < Dlg.cur.text.length) { Dlg.shown = Dlg.cur.text.length; q('#dlgText').textContent = Dlg.cur.text; q('#dlgNext').hidden = false; }
    else next();
  };
  // 5-83 라 (결정 42-198): 정해 둔 몫(a.ptsHeld)이 규칙에서 사라지는 박자(돌아옴) — 로비 머리 위에 「힘 +3」(화-1의 떠오르는 글 · hand,on일 때만 · 화면이 셈하지 않음: 오른 값은 직전 프레임의 정해 둔 몫)
  const HW = { s: null, m: new Map() };
  function heldWatch() { if (!s) return; if (HW.s !== s) { HW.s = s; HW.m = new Map(); }
    for (const a of s.advs) { const h = a.ptsHeld, p = HW.m.get(a.id);
      if (p && !h && a.alive && a.state === 'town' && hgOn() && root.Director && root.Director.flt) p.forEach((n, i) => { if (n) root.Director.flt(a.id, `${STAT_NM[i]} +${n}`); });
      if (h) HW.m.set(a.id, h.slice()); else HW.m.delete(a.id); } }
  UI.update = function (dt) { // 글자 타이핑: 초당 약 28자. 다 나오면 8초 뒤 자동으로 넘어감 (게임은 멈추지 않음)
    heldWatch();
    const rH = raidHold(), rF = !!(root.RaidField && root.RaidField.busy());   /* rF: 198절 — 영주의 제안 · 건설 화면 동안은 이름 창 · 카드 · 저절로 여는 책도 기다림 */
    const advGone = advAc && (advAc.off || !advAc.a || !advAc.a.alive || (root.Director && root.Director.actors.get(advAc.id) !== advAc));   /* 208절 나: 길드에 있는가가 아니라 로비에 보이는가로 */
    if (advAc && (advGone || Dlg.open || rH)) {   /* 118-1: 저절로 닫힌 자리를 1.5초 기억 — 그 사이 그 자리를 누르면 밑의 물건 · 시설로 새지 않고 까닭을 한 줄로 */
      const a = advAc.a, nm = a ? a.name : '', r = pmRect(), why = advGone ? `${josa(nm, '이', '가')} 로비를 떠나 메뉴를 닫았습니다` : rH ? '방어전이 시작되어 메뉴를 닫았습니다' : `대화가 떠서 ${nm}의 메뉴를 닫았습니다 — 대화가 끝난 뒤 다시 눌러 주세요`;   // [임시 글]
      pmGone = { l: r.left - 10, t: r.top - 10, r: r.right + 10, b: r.bottom + 10, until: performance.now() + 1500, why }; pmMenuClose(); }   /* 114-8: 그 사람이 로비를 떠나거나 대화 · 방어전이 시작되면 닫힘 */
    if (Gm.FTON && Gm.FTON(s) && !(Gm.RTON && Gm.RTON(s)) /* 198절: 새 침공은 영주의 일꾼의 말이 대신함 */ && !Dlg.cur && !Dlg.lines.length && !popup && !rH && s.tut && !(s.tut.seen || {}).fortTip && s.raid && (s.raid.st === 'notice' || s.raid.k > 0) && !(root.Defense && root.Defense.on) && !(s.tut.guide && s.tut.guide.k === 'upgDesk') && gwOk('fortTip')) { (s.tut.seen = s.tut.seen || {}).fortTip = 1; UI.say([{ name: '리나', face: 'smile', text: '마을에서 방어선을 둘러볼 수 있어요. 건물을 세우면 침공을 막기 쉬워져요.' }]); }   /* 117절 나-3: 첫 예고 뒤 한 번 [임시 글] */
    if (advMenuOk() && !Dlg.cur && !Dlg.lines.length && !popup && !rH && !rF && s.tut && !(s.tut.seen || {}).advMenu && advTipOk() && gwOk('advMenu')) {   /* 130절 가 (V-1): 첫 만남 뒤 · 누를 수 있는 사람이 서거나 앉아 있음 · 튜토리얼이 가리키지 않음 */ (s.tut.seen = s.tut.seen || {}).advMenu = 1; UI.say([{ name: '리나', face: 'smile', text: '모험가를 눌러 보세요. 선물을 주거나 수행을 보낼 수 있어요.' }]); }   /* 114-8: 처음 한 번의 안내 [임시 글] */   /* 112-4: 방어전 동안은 이름 창 · 완료 카드 · 대화 뒤의 일 · 상단의 책도 기다림 */
    nmIdle = UI.dlgBusy() || rH || rF ? 0 : nmIdle + dt; if (nmQ.length && !(nmEl && nmEl.classList.contains('on')) && nmIdle > 0.6) nmNext();   // 5-62 나-0: 미뤄 둔 이름 창 — 대화가 닫히고 0.6초 뒤(대화가 이어 붙는 틈에 끼지 않게) [임시]
    popPlq();   // 2026-11-24 마을 인구 팻말
    if (rqdQ.length && !rH && !rF && !rqdOn && (!Dlg.cur || Dlg.wait > 0) && !stage.ui.querySelector('.rq-stamp')) rqdNext();   // 2026-11-23 3차 14번: 「수락」 도장이 끝난 뒤에 · 210절 가: 그 의뢰인의 대사가 끝난 바로 뒤(뒤의 대사가 줄 서 있어도)
    if (!Dlg.cur && Dlg.gap > 0) { if (dlgHold()) { stage.ui.classList.remove('dlgOn'); return; } if ((Dlg.gap -= dt) <= 0) { Dlg.gap = 0; if (Dlg.lines.length) next(); } return; }   // 장면 사이 쉼
    lkFx();   // 2026-11-23 메뉴 잠금: 열리는 연출
    foodChip();   // 2026-11-23 3차 13번: 리나 옆 남은 음식
    guestChip();   // 화-31
    if (talkEndQ.length && !rH && !rF && !Dlg.cur && !Dlg.lines.length && !(Dlg.gap > 0) && !popup && !rqdOn && !nmQ.length && !(nmEl && nmEl.classList.contains('on')) && !(root.Tutorial && root.Tutorial.sitHold && root.Tutorial.sitHold())) {   /* 105절 덧붙임 (P-40 · 42-104): 어두운 덮개의 안내가 떠 있는 동안은 대화 뒤에 여는 책(월말 결산 등)도 기다림 — 안내가 끝난 뒤에 */ const f = talkEndQ.shift(); try { f(); } catch (e) { console.error(e); } }   // P-24: 대화가 모두 끝난 뒤에 여는 책 · 창 (한 번에 하나 — 책이 열리면 다음 것은 닫힌 뒤)
    if (carOpenQ && !rH && !rF && !Dlg.cur && !Dlg.lines.length && !(Dlg.gap > 0) && !popup && !rqdOn && !(root.Tutorial && root.Tutorial.sitHold && root.Tutorial.sitHold())) {   /* 105절 덧붙임 (P-40): 상단의 책도 덮개의 안내가 끝난 뒤에 */ carOpenQ = false; if (Gm.carHere(s).length || rareHere()) { UI.autoPop = 'car'; UI.open('car'); } }   // 상단 도착 대화 뒤 상단 화면
    if (!Dlg.cur) return;
    if (raidHold() && !dlgRt()) { if (Dlg.wait <= 0) { Dlg.wait = DLG_WAIT; q('#dlg').classList.remove('open'); } stage.ui.classList.remove('dlgOn'); root.Lina.chatting = false; return; }   /* 112-4: 이미 떠 있던 대사도 방어전 동안 접어 둠 → 끝나면 첫 줄 대기부터 다시 */
    blinkTick(dt);
    if (Dlg.wait > 0) { if (dlgHold()) { stage.ui.classList.remove('dlgOn'); return; } stage.ui.classList.add('dlgOn'); Dlg.wait -= dt; if (Dlg.wait <= 0) q('#dlg').classList.add('open'); root.Lina.chatting = true; return; }
    root.Lina.chatting = Dlg.shown < Dlg.cur.text.length;
    if (Dlg.shown < Dlg.cur.text.length) {
      Dlg.t += dt; const n = Math.min(Dlg.cur.text.length, Math.floor(Dlg.t * 28));
      if (n !== Dlg.shown) { Dlg.shown = n; q('#dlgText').textContent = Dlg.cur.text.slice(0, n); if (n >= Dlg.cur.text.length) q('#dlgNext').hidden = false; }
    }   // 2026-11-23 3차 4번: 글이 다 나와도 저절로 넘기지 않음 (전에는 8초 뒤 다음 줄) — 클릭 · 스페이스로만 넘김
  };
  UI.monthlyReport = function () { // 1차의 월간 보고 문장을 표정과 함께
    const m = s.lastMonth; if (!m) return;
    const succ = m.quests ? Math.round(m.success / m.quests * 100) : 0, out = [];
    const v = { net: fmt(m.net), loss: fmt(-m.net), quests: m.quests, success: m.success, rate: succ, meal: fmt(m.meal), advs: s.advs.filter(a => a.alive).length };
    if (m.net < 0) out.push(...UI.lines('monthly_deficit', v));
    else if (m.net >= 50 && succ >= 60) out.push(...UI.lines('monthly_good', v), ...(m.meal > 0 ? UI.lines('monthly_meal', v) : []));
    else if (succ < 60 && m.quests > 0) out.push(...UI.lines('monthly_low', v));
    else out.push(...UI.lines('monthly_normal', v));
    { const top = LG_OUT.map(([k, nm]) => [nm.replace(/ \(.*\)$/, ''), -(m[k] || 0)]).filter(x => x[1] >= 50).sort((a, b) => b[1] - a[1]).slice(0, 2);   // 2026-11-23 개선 분석 1: 무엇에 돈이 나갔는지 (건설비 포함)
      if (top.length) out.push({ face: 'serious', text: `지난달엔 ${top.map(x => `${x[0]}(${fmt(Math.round(x[1]))}G)`).join(', ')}에 돈이 가장 많이 나갔어요. 자세한 건 장부에서 볼 수 있어요.` }); }
    UI.say(out);
  };
  // 2026-11-19: 길드 승급은 위의 승급 카드(UI.gradeUp)로 바뀜. 예전 리나 대화(dialog.csv gradeup)는 카드 안 리나 한마디로 대신함
  // UI.gradeUp = g => UI.say(UI.lines('gradeup', { grade: GR[g] }));

  root.UI = UI;
})(this);
