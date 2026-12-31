/* 튜토리얼 (2026-11-18, docs/design/튜토리얼.md)
   - 대사: data/tutorial.csv → GAME_DATA.tutorial = { FT0001: [[구간1 줄들], [구간2 줄들]] }. 대사만 고칠 때는 csv만 고치고 tools/data_build.py
   - 상태: s.tut = { on, base(기본 튜토리얼 끝?), step(지금 번호), ph(그 안의 단계), seen{번호:주}, wid(첫 전사), aid(두 번째 모험가), qid, rid, noGo(게시판 출발 막음), pause }
   - 기본 튜토리얼: FT0001 → FT0002 → FT0003 → FT0004 → FT0005 → FT0008 → FT0009 → FT0006. 대화 · 안내 동안 시간 멈춤, 첫 원정 동안은 흐름
   - 상황별 안내: 기본이 끝난 뒤 매주 하나만 (조건은 SIT 표). 플레이를 막지 않고 버튼만 잠깐 빛남
   - 자동 플레이 · 시뮬레이터 · 관문 1은 s.tut이 없으므로 영향 없음 */
(function (root) {
  'use strict';
  const Gm = root.GuildGame;
  const T = { on: false };
  let getS = () => null, H = {}, timers = [], glowSel = null, glowUntil = 0, clock = 0, clickHook = null;

  // ---------- 화면: 빛나는 버튼 ----------
  const st = document.createElement('style');
  st.textContent = `@keyframes tutGlow{0%,100%{box-shadow:0 0 0 3px #ffd75e,0 0 14px 4px #ffcf3faa}50%{box-shadow:0 0 0 5px #fff1b0,0 0 26px 10px #ffcf3fdd}}
.tutGlow{animation:tutGlow 1.1s ease-in-out infinite!important;position:relative;z-index:12;border-radius:10px}
.tutHint{position:absolute;left:50%;top:138px;transform:translateX(-50%);z-index:36;background:#3b2a1ee6;color:#fff6dc;font:700 22px/1.4 inherit;font-family:inherit;padding:10px 26px;border-radius:14px;border:2px solid #ffd75e;pointer-events:none;opacity:0;transition:opacity .3s;white-space:nowrap}
.tutHint.on{opacity:1;transition:none}.tutHint.low{top:968px}.tutHint.shake{animation:tutShake .4s}@keyframes tutShake{25%{transform:translateX(-52%)}75%{transform:translateX(-48%)}}
#goalBox.tut{z-index:37;pointer-events:none;cursor:default;border:2px solid #d9a441;box-shadow:0 0 0 3px rgba(255,215,94,.35),0 3px 8px rgba(60,36,16,.22)}
.tutDimOn #goalBox.tut{z-index:4}   /* 206절 가 (V-45 · 42-648): 화면이 어두운 동안(덮개가 켜진 동안)에는 카드도 위의 띠(#hudTL)와 같은 층으로 내려 덮개 아래에 둠 */
#tutDim{position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:35;pointer-events:none;display:none}#tutDim path{pointer-events:visiblePainted;cursor:not-allowed}
#tutWin{position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(20,12,6,.45)}#tutWin.on{display:flex}   /* 5-69: 뒤 화면을 어둡게 — 다른 팝업(#popBack)과 같은 어둡기 */
#tutWin .tw-box{position:relative;min-width:560px;max-width:760px;padding:64px 56px 30px;text-align:center;color:#3b2a1e;font-family:inherit;border:46px solid transparent;border-image:url(assets/ui/pop/panel_paper.png) 60 fill/46px stretch;filter:drop-shadow(0 12px 22px rgba(40,22,8,.45));animation:twIn .42s cubic-bezier(.2,.9,.3,1.25)}
@keyframes twIn{0%{transform:scale(.6) translateY(30px);opacity:0}100%{transform:none;opacity:1}}
#tutWin .tw-burst{position:absolute;left:50%;top:-58px;width:300px;height:300px;margin-left:-150px;background:url(assets/ui/hud/unlock_burst_2.png) center/contain no-repeat;opacity:.9;pointer-events:none;animation:twSpin 6s linear infinite,twFade .6s ease-out;z-index:-1}
@keyframes twSpin{to{transform:rotate(360deg)}}@keyframes twFade{from{opacity:0;transform:scale(.4)}}
#tutWin h3{position:absolute;left:50%;top:-86px;transform:translateX(-50%);margin:0;width:520px;height:78px;box-sizing:border-box;padding:12px 0 0;white-space:nowrap;font:800 32px/40px "MaruBuri",serif;color:#fff6dc;letter-spacing:.04em;text-align:center;text-shadow:0 2px 0 #6e1f17,0 0 6px rgba(60,10,4,.5);background:url(assets/ui/pop/ribbon_red.png) center/100% 100% no-repeat;filter:drop-shadow(0 6px 8px rgba(40,10,4,.35))}   /* 5-69 (42-156): 리본은 그림 · 글자는 두 금색 줄 사이(그림 높이의 16 ~ 67%) */
#tutWin .tw-name{margin:4px 0 18px;font:800 30px/1.3 "MaruBuri",serif;color:#4a2e17}#tutWin .tw-name::before{content:"✓";display:inline-grid;place-items:center;width:38px;height:38px;margin-right:12px;border-radius:50%;background:#3f8a3a;color:#fff;font:900 24px/1 sans-serif;vertical-align:4px;box-shadow:0 2px 0 #2a5e26;animation:twChk .5s .25s both cubic-bezier(.2,.9,.3,1.6)}
@keyframes twChk{from{transform:scale(0)}to{transform:none}}
#tutWin .tw-rows{display:flex;flex-direction:column;gap:8px;align-items:stretch;margin:0 auto;max-width:520px}
#tutWin .tw-line{display:flex;align-items:center;gap:14px;padding:8px 16px;border-radius:10px;background:rgba(255,250,236,.8);border:1.5px solid #e0cfa8;font:700 22px/1.3 "MaruBuri",serif;text-align:left;animation:twRow .35s both}
#tutWin .tw-line:nth-child(2){animation-delay:.12s}#tutWin .tw-line:nth-child(3){animation-delay:.24s}#tutWin .tw-line{animation-delay:.42s}#tutWin .tw-line:nth-child(n+2){animation-delay:.54s}
@keyframes twRow{from{opacity:0;transform:translateX(-18px)}to{opacity:1;transform:none}}
#tutWin .tw-ic{flex:none;width:46px;height:46px;display:grid;place-items:center;border-radius:10px;background:#f4e6c4;box-shadow:inset 0 0 0 1.5px #d6b77c}#tutWin .tw-ic img{width:38px;height:38px;object-fit:contain}
#tutWin button{margin-top:24px;font:800 24px/1 "MaruBuri",serif;padding:14px 64px;border-radius:14px;border:2px solid #8a5a12;background:linear-gradient(#ffe48a,#f2c04a);color:#3b2a1e;cursor:pointer;box-shadow:0 4px 0 #8a5a12}#tutWin button:hover{filter:brightness(1.06)}#tutWin button:active{transform:translateY(3px);box-shadow:0 1px 0 #8a5a12}
#tutWin.got .tw-box{min-width:480px}#tutWin.got h3{background-image:url(assets/ui/pop/ribbon_green.png);text-shadow:0 2px 0 #1f4a14,0 0 6px rgba(4,30,4,.5)}`;
  document.head.appendChild(st);
  let hintEl = null;
  // 2026-11-19: 덮개 · 안내 글은 게임 화면 층(.stage-ui, 1920×1080을 창 크기에 맞춰 줄임) 안에 붙임. 전에는 #ui(없음) → body 에 붙어 창이 1920보다 작으면 구멍 자리가 어긋났음
  const layer = () => document.querySelector('.stage-ui') || document.body;
  function hint(text) {
    if (!hintEl) { hintEl = document.createElement('div'); hintEl.className = 'tutHint'; }
    if (!hintEl.isConnected) layer().appendChild(hintEl);   // 새 게임 · 불러오기로 화면이 다시 그려지면 다시 붙임
    if (text) { hintEl.textContent = text; hintEl.classList.add('on'); } else hintEl.classList.remove('on');
  }
  // 2026-11-19 사용자 결정(테스트 의견 1 · 6): 기본 튜토리얼 안내 중에는 누를 곳만 밝게, 나머지는 어둡게 덮고 눌러도 막음 (어두운 곳을 누르면 안내가 흔들림)
  //   어두운 정도 30% (11-19 시안 2: 80% → "너무 어둡다" → 30 · 45 · 60% 비교 뒤 사용자 결정 30%)
  //   화면 전체를 덮는 SVG 한 장에 빛나는 칸마다 구멍을 뚫음 (책 · 창 안의 칸도 됨). 배치 모드(테이블 놓기) · 대화 중 · 상황별 안내에서는 덮지 않음
  let dimEl = null, dimOn = false;
  // 2026-11-23 버그 2 (책을 펼칠 때 암전 깜빡임): 책이 펼쳐지는 동안 「밝힌 칸이 눌리는가」 결과가 프레임마다 바뀌며 켜짐 · 꺼짐을 오갔음
  //   → 켜고 끄는 결정은 같은 결과가 0.25초 이어질 때만 따름 (구멍 모양은 켜진 동안 매 프레임 갱신)
  let dimWant = false, dimSince = 0;
  const dimStable = (on, ms) => { const now = performance.now(); if (on !== dimWant) { dimWant = on; dimSince = now; } return now - dimSince >= (ms == null ? 250 : ms); };
  const dimOff = ms => { if (dimStable(false, ms) && dimOn) { dimEl.style.display = 'none'; dimOn = false; layer().classList.remove('tutDimOn'); } };   // 밝힐 칸이 「아직 안 눌림」(창 · 책이 막 열리는 중)이면 1초까지 기다림
  function dimPaint(els, soft, joinEls) {   // joinEls: 이 요소들을 감싸는 한 덩어리 구멍을 더 뚫음 (2026-11-24 경영 하위 메뉴: 마우스가 지나는 길이 덮이지 않게)   // soft: 이번 단계는 덮는 단계인데 밝힐 칸이 잠깐 없음(창이 다시 그려지는 중) → 1초까지 그대로 둠
    const ui = layer();
    if (!dimEl) { dimEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); dimEl.id = 'tutDim'; dimEl.setAttribute('viewBox', '0 0 1920 1080');
      const pth = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pth.setAttribute('fill', 'rgba(18,10,4,.3)'); pth.setAttribute('fill-rule', 'evenodd'); dimEl.appendChild(pth);
      pth.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (hintEl) { hintEl.classList.remove('shake'); void hintEl.offsetWidth; hintEl.classList.add('shake'); } paintGlow(); });
    }
    if (!dimEl.isConnected) ui.appendChild(dimEl);
    if (!els || !els.length) { dimOff(soft ? 1000 : 0); return; }   // 2026-11-23 2차 3 · 4 · 5 · 6: 덮을 단계가 아니면(대화 · 기다림) 바로 끔 — 0.25초 기다림은 깜빡임 방지용으로 「밝힐 칸이 잠깐 없음」(soft)에만
    const ur = ui.getBoundingClientRect(), k = ur.width / 1920 || 1;
    // 2026-11-19 안전장치: 밝힌 칸이 실제로 눌리는지(가운데를 찍어 그 요소가 맞는지) 보고, 하나도 안 눌리면 덮지 않음
    // 2026-11-23 버그 2 진짜 원인: 덮개 path는 CSS로 pointer-events가 따로 켜져 있어 svg만 끄면 검사 때 덮개 자신이 찍혔음 → 켜진 덮개의 구멍이 옛 자리면 「안 눌림」 → 꺼짐 → 다음 프레임 「눌림」 → 켜짐을 반복. path도 함께 끔
    { const pth = dimEl.firstChild, pe = dimEl.style.pointerEvents, pp = pth.style.pointerEvents; dimEl.style.pointerEvents = 'none'; pth.style.pointerEvents = 'none';
      const ok = els.some(el => { const r = el.getBoundingClientRect(); if (!r.width || !r.height) return false; const h = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!h && (h === el || el.contains(h)); });
      dimEl.style.pointerEvents = pe; pth.style.pointerEvents = pp;
      if (!ok) { dimOff(1000); return; } }
    let d = 'M0 0H1920V1080H0Z';
    for (const el of els) { const r = el.getBoundingClientRect(); if (!r.width) continue; const x = (r.left - ur.left) / k - 6, y = (r.top - ur.top) / k - 6, w = r.width / k + 12, h = r.height / k + 12;
      d += `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`; }
    if (joinEls && joinEls.length) { const rs = joinEls.map(el => el.getBoundingClientRect()).filter(r => r.width && r.height);
      if (rs.length) { const L = Math.min(...rs.map(r => r.left)), T = Math.min(...rs.map(r => r.top)), Rr = Math.max(...rs.map(r => r.right)), B = Math.max(...rs.map(r => r.bottom));
        const x = (L - ur.left) / k - 6, y = (T - ur.top) / k - 6, w = (Rr - L) / k + 12, h = (B - T) / k + 12;
        d = 'M0 0H1920V1080H0Z' + `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`; } }
    if (dimAlso) for (const el of document.querySelectorAll(dimAlso)) { const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue; const x = (r.left - ur.left) / k - 6, y = (r.top - ur.top) / k - 6, w = r.width / k + 12, h = r.height / k + 12; d += `M${x.toFixed(1)} ${y.toFixed(1)}h${w.toFixed(1)}v${h.toFixed(1)}h${(-w).toFixed(1)}Z`; }   /* 210절 아: 한 덩어리 구멍 말고도 따로 열어 둘 곳 */
    dimEl.firstChild.setAttribute('d', d); if (dimStable(true) && !dimOn) { dimEl.style.display = 'block'; dimOn = true; layer().classList.add('tutDimOn'); }
  }
  let dimAlso = null;   // 210절 아
  function glow(sel, sec) { glowSel = sel; glowUntil = sec ? clock + sec : 0; paintGlow(); }
  function unglow() { glowSel = null; paintGlow(); }
  // 2026-11-19 암전 버그: 책이 열려 있으면 아래 메뉴 단추는 책 뒤에 가려짐 → 같은 장의 책갈피를 밝힘
  function bookSel(sel) {
    if (!root.UI.popupName || !root.UI.popupName() || !root.UI.chapterOf) return sel;
    return sel.replace(/\[data-pop="([\w:-]+)"\]/g, (m, p) => { const ch = root.UI.chapterOf(p); return ch ? `#bookMarks [data-ch="${ch}"]` : m; });
  }
  /* 156절 나 (42-487): 책이 열려 있고 안내가 가리킬 것이 지금 화면에 없으면 책이 닫힐 때까지 미룸 — 0 = 보임(또는 책이 닫힘 · 가리킬 것이 없음) · 1 = 0.4초를 지켜봄(책이 넘어가는 찰나는 미루지 않음) · 2 = 미룸 */
  let missK = null, missT0 = 0; const missLog = T.missLog = [];
  function bookMiss(k, sel) {
    const no = () => { if (missK === k) { const L = missLog[missLog.length - 1]; if (L && L.k === k && L.t1 == null) L.t1 = +clock.toFixed(1); missK = null; } return 0; };
    if (!sel || !pop()) return no();
    if (root.BookFX && root.BookFX.busy) return missK === k ? 2 : 1;
    if ([...document.querySelectorAll(bookSel(sel))].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })) return no();
    if (missK !== k) { missK = k; missT0 = clock; return 1; }
    if (clock - missT0 < 0.4) return 1;
    const L = missLog[missLog.length - 1]; if (!(L && L.k === k && L.t1 == null)) { const s = getS(); missLog.push({ k, sel, pop: pop(), w: s ? s.week : null, t0: +missT0.toFixed(1), t1: null }); if (missLog.length > 50) missLog.shift(); }
    return 2;
  }
  let sitNoT = 0;   // 105절 덧붙임의 답 2: 덮개의 빛나는 곳이 없던 시간(초)
  const apOpen = () => !!(root.UI.autoPop && pop() === root.UI.autoPop);   // 105절 덧붙임: 게임이 저절로 연 책(월말 결산 · 상단)이 열려 있음 — 그 위에는 덮개를 띄우지 않음(「닫기」 · Esc)
  T.sitHold = () => { const s = getS(), t = s && s.tut; return !!(t && t.base && t.sitSel && sitNoT < 0.6 && !apOpen() && !raidNow()); };   /* 149절 나: 침공 동안은 덮개가 시간을 세우지 않음 */   /* 105절 덧붙임의 답 2 (P-40 · 결정 42-207): 어두운 덮개(한 곳만 빛남)가 떠 있으면 게임 시간이 섬 — main.js가 읽는 한 줄(상황 안내 · 여러 단계 안내 · 2명 리퀘스트 안내 모두 t.sitSel을 탐) */
  function paintGlow() {
    const want = new Set(glowSel ? document.querySelectorAll(bookSel(glowSel)) : []);
    for (const el of document.querySelectorAll('.tutGlow')) if (!want.has(el)) el.classList.remove('tutGlow');
    for (const el of want) el.classList.add('tutGlow');
    const s = getS(), t = s && s.tut, W = t && !t.base && WAIT[t.ph];
    const up = !!(t && t.base && upgShow && upgAfter && bookOpen()), rd = !!(rt && rt.pt && t && t.base && glowSel === RT_ONE && !(root.Defense && root.Defense.on));   /* 209절 다 (V-49): 접수대 업그레이드 뒤의 「닫기」도 다른 걸음과 같은 덮개 · 바 (V-51): 침공의 안내에서 가리킬 곳이 있는 걸음도(방어전 동안은 빼고) */
    const cw = up || !!((later || endBook(s)) && bookOpen() && t && !t.base), sit = !!(t && t.base && t.sitSel && glowSel === t.sitSel && sitNoT < 0.6 && !apOpen());   // sit: 2026-11-23 2차 1번 C안 — 상황별 안내도 누를 때까지 암전 + 빛남   // 2026-11-23 2차 5 · 6: 「책을 닫으면 이어서 진행돼요」 동안은 닫기만 밝힘
    const talk = rd ? talkUp() : !!(root.UI.dlgBusy && root.UI.dlgBusy()) && !(T.holdDlg() && !talkUp());   /* 209절 라: 줄만 서 있고 보이지 않는 대사(안내가 붙잡아 둔 것)는 덮개를 끄지 않음 */
    const can = (cw || sit || rd || (W && W.dim !== false)) && !glowUntil && !document.querySelector('#placeLay.on') && !talk;
    // 2026-11-23 버그 2: 책이 펼쳐지는 · 넘어가는 동안은 덮개를 새로 켜거나 구멍을 옮기지 않음. 3차 3번: 끄는 것(덮을 단계가 아님)은 책 연출 중에도 바로 — 책을 닫는 동안 옛 구멍이 남지 않게
    if (root.BookFX && root.BookFX.busy && cw) { dimPaint(null); return; }   // 3차 3번 (찰나의 흔적): 닫기를 누르면 표지가 덮이는 연출(약 0.5초) 동안 책이 아직 열린 상태라 닫기 구멍이 남았음 → 연출이 시작되면 바로 끔
    if (root.BookFX && root.BookFX.busy && want.size && can) return;
    // 2026-11-24 제보 영상: 「경영 → 장부」에서 하위 메뉴가 열리면 장부만 밝히고 경영 칸을 덮어서, 마우스 아래 덮개가 생겨 메뉴(마우스를 올린 동안만 열림)가 닫힘 → 다시 경영을 밝힘 → 무한 반복.
    //   하위 메뉴를 가리킬 때는 경영 칸 + 하위 메뉴 전체를 한 덩어리로 밝혀 둠 (빛나는 테두리는 가리킨 칸에만)
    const rs = rd && rt.steps[rt.i] || null, GA = t && t.guide && GUIDE[t.guide.k], area = rs ? rs.area || null : GA && GA.area && want.size ? GA.area(t.guide) : null;   // 5-73 (P-23 · 결정 42-163): 안내 글이 그 칸 전체를 만지라고 하면 빛나는 테두리는 누를 단추에만 두고, 덮개의 구멍은 그 칸 전체로
    const avJ = glowSel === '[data-pop="advs"]' && !pop();   // 5-84 가 (「갇히지 않게」 ②): 「모험가」도 올리면 하위 메뉴(명부 · 선물하기)가 열림 — 경영(P-33)과 같이 단추 + 하위 메뉴를 한 덩어리로 열어 둠
    const join = glowSel && (/#mgUp/.test(glowSel) || avJ) ? (avJ ? [...document.querySelectorAll('.grp > .mb[data-pop="advs"], #avUp .btn, #avUp .btn .nm')] : [document.getElementById('mgBtn'), ...document.querySelectorAll('#mgUp .btn, #mgUp .btn .nm')]).filter(el => el && el.getBoundingClientRect().width)   // 5-81 (P-33 · 결정 42-193): 칸 오른쪽의 이름표(「장부」 글자)까지 한 덩어리로 — 이름표 쪽으로 비스듬히 올라가면 마우스가 덮개 위로 나가 메뉴(올린 동안만 열림)가 닫혔음
      : area ? [...document.querySelectorAll(area)].filter(el => el.getBoundingClientRect().width) : null;
    const rl = rs && rs.lit;   /* 209절 바: 그 일을 하는 데 필요한 곳(구멍만 · 빛나는 테두리는 가리킨 칸에) */
    const lit = (W && W.lit || rl) && want.size && can ? [...document.querySelectorAll(rl || W.lit())].filter(el => el.getBoundingClientRect().width) : [];   /* 130절 라: 함께 밝힐 곳(구멍만) */
    const all = [...want, ...lit], hol = lit.length ? all.filter((e, i) => all.indexOf(e) === i && !all.some(o => o !== e && o.contains(e))) : all;   // 겹친 구멍은 도로 어두워지므로 바깥 것만
    dimAlso = rs && rs.also || null; dimPaint(want.size && can ? hol : null, can && !!glowSel, join);
    hintDodge(rl ? hol : rs && join ? join : [...want]);
  }
  // 5-75: 밝힌 칸이 안내 글(위쪽 가운데)과 겹치면 글을 아래로 내림 — 책 오른쪽 쪽의 「← 명부로」가 글 밑에 숨던 것
  let hintR = null;
  function hintDodge(els) {
    if (!hintEl || !hintEl.classList.contains('on') || !els.length) { if (hintEl) hintEl.classList.remove('low'); return; }
    if (!hintEl.classList.contains('low')) hintR = hintEl.getBoundingClientRect();
    const hit = !!hintR && els.some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.left < hintR.right && r.right > hintR.left && r.top < hintR.bottom && r.bottom > hintR.top; });
    hintEl.classList.toggle('low', hit);
  }

  // ---------- 2026-12-07 83절 (계산기 · 결정 42-135 · 42-136): 창 하나 — 머리글 · 이름 · 받은 것의 줄들 · 「확인」 ----------
  //   Tutorial.win({ head, name, lines: ['금화 5G를 받았습니다', …], ok }, then) — 「확인」을 누르면 닫고 then(). 떠 있는 동안 시간은 부른 쪽이 멈춰 둠(hold). 뒤에 「목표 달성!」에도 씀
  let winEl = null;
  T.win = function (o, then) {
    if (!winEl) { winEl = document.createElement('div'); winEl.id = 'tutWin'; }
    if (!winEl.isConnected) layer().appendChild(winEl);
    const e = x => String(x == null ? '' : x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    winEl.innerHTML = `<div class="tw-box">${o.name ? '<i class="tw-burst"></i>' : ''}${o.head ? `<h3>${e(o.head)}</h3>` : ''}${o.name ? `<div class="tw-name">${e(o.name)}</div>` : ''}<div class="tw-rows">${(o.lines || []).map(l => { const ic = twIcon(l); return `<div class="tw-line">${ic ? `<span class="tw-ic"><img src="${ic}" alt=""></span>` : ''}<span>${e(l)}</span></div>`; }).join('')}</div><button type="button" data-tw="ok">${e(o.ok || '확인')}</button></div>`;   // 5-62 다: 종이 창 · 리본 머리 · 빛 · ✓ · 받은 것의 그림 [임시]
    winEl.classList.toggle('got', !o.name); winEl.classList.add('on'); T.winOn = true;
    winEl.querySelector('[data-tw="ok"]').addEventListener('click', ev => { ev.stopPropagation(); winEl.classList.remove('on'); winEl.innerHTML = ''; T.winOn = false; if (then) then(); }, { once: true });
  };
  function twIcon(line) {   // 5-62 다: 받은 것의 그림 — 글의 앞 이름으로 찾음(금화 · 선물 · 소재 · 향신료) [임시]
    const t = String(line || ''); if (/^금화/.test(t)) return 'assets/ui/hud/icon_coin.png';
    const nm = t.replace(/\s*\d+\s*(개|G)?(을|를)?\s*받았습니다.*$/, '').trim(), G = (root.GuildGame && root.GuildGame.GIFTS) || [], g = G.find(x => x.name === nm); if (g) return 'assets/' + g.icon;
    const D = root.GAME_DATA || {}, L = [].concat((D.content && (D.content.mats || D.content.items)) || [], D.mats || []); const m = Array.isArray(L) ? L.find(x => x && x.name === nm) : null; if (m && (m.icon || m.img)) return 'assets/' + String(m.icon || m.img).replace(/^assets\//, '');
    if (/향신료/.test(nm)) return 'assets/icons/mat_x019.png';   // 5-69 ④: 튜토리얼이 주는 향신료(mat_x019)의 그림
    if (/소금|밀가루|물/.test(nm)) return 'assets/ui/hud/mi/meals.png';   // [임시]
    return 'assets/icons/item_gift_basket.png';
  }
  // 「○○을 받았습니다」의 을 / 를 — 마지막 글자의 받침으로 (숫자 · 영문은 읽는 소리로: G = 지)
  const OBJ_SOUND = { G: '지', 0: '영', 1: '일', 2: '이', 3: '삼', 4: '사', 5: '오', 6: '육', 7: '칠', 8: '팔', 9: '구' };
  const objJ = w => { const c = String(w).trim().slice(-1), h = OBJ_SOUND[c.toUpperCase()] || c, k = h.charCodeAt(0) - 0xAC00; return k >= 0 && k <= 11171 && k % 28 ? '을' : '를'; };
  const gotLine = what => `${what}${objJ(what)} 받았습니다`;   // 「금화 5G를 받았습니다」 · 「꿀 과자 1개를 받았습니다」 (42-136)
  T.gotLine = gotLine;

  // ---------- 대사 ----------
  const advOf = id => { const s = getS(); return id == null ? null : (s && s.advs.find(x => x.id === id)) || null; };
  const advName = id => { const s = getS(), a = s && s.advs.find(x => x.id === id); return a ? a.name : ''; };
  const subOff = s => { const E = Object.assign({}, ((root.GAME_DATA || {}).balance || {}).econ || {}, (s && s.cfg && s.cfg.econ) || {}); return E.subsidyMode === 1 && !(E.subsidyRate > 0); };   /* 133절 나-3: ui.js 장부의 subOn과 같은 셈 */
  const noConsign = s => !!(Gm.trainV7 && Gm.trainV7(s) && Gm.gqOn && Gm.gqOn(s)) && (Object.assign({}, ((root.GAME_DATA || {}).balance || {}).econ || {}, (s.cfg && s.cfg.econ) || {}).carOn === 0);   // 210절 라
  function lines(id, part) {
    const s = getS(), D = (root.GAME_DATA && root.GAME_DATA.tutorial) || {}, P = D[id] || [], L = PTL[id + ':' + (part || 1)] || (s.tut && s.tut.v2 && V2L[id + ':' + (part || 1)]) || P[(part || 1) - 1] || [];   // 5-84 가: 점수 나누기 안내의 줄(PTL)   // 튜-화-C: 두 묶음 판은 새로 고른 줄(V2L)
    if (id === 'FT0010' && (part || 1) === 1 && subOff(s)) return [{ name: '리나', face: 'smile', text: '한 달이 지났어요! 이번 달 장부를 정리해 두었어요.' }, { name: '리나', face: 'smile', text: '경영 장의 장부에서 이번 달에 돈이 어디서 들어오고 어디로 나갔는지 볼 수 있어요.' }];   /* 133절 나-3 (V-5): 보조금이 없는 판(비율 0)은 보조금 말을 빼고 두 줄 [임시 글] */
    /* 210절 라 (V-55 · 42-665): V7의 판(떠돌이 상단이 꺼짐)에서는 맡아 두는 일이 없음 — 금고가 모자라면 모험가가 시장에 팖(dropMats · gqOn) · 사 (42-671): 게시판 편성(plan,on)의 판은 요율을 유형마다 정하고 낮춘 유형을 먼저 고름 */
    const alt = id === 'FT0015' && (part || 1) === 1 && noConsign(s) ? [2, '금고가 모자라면 길드가 사들이지 못해서, 모험가가 마을 시장에 직접 팔아요. 필요한 소재는 금고를 남겨 두고 사들여 두세요.'] : id === 'PLN' && part === 2 && !Gm.feeOn(s) ? [0, '유형마다 칸 수를 정하면 다음 주부터 그대로 붙어요. 같은 유형을 자주 다녀온 모험가는 그 능력이 자라요.'] /* 219절 다 [임시 글] */ : id === 'FT0013' && (part || 1) === 1 && planOn(s) ? [1, '대신 수수료를 낮춘 유형은 모험가들이 먼저 골라요. 적당히 정해 주세요!'] : null;
    const t = s.tut, v = { 전사: advName(t.wid), 모험가: advName(t.cur || t.aid) };
    const sub = x => String(x).replace(/\{(전사|모험가)\}/g, (m, k) => v[k] || m);
    return L.map((l, i) => ({ name: sub(l.name), face: l.face || 'smile', text: sub(alt && alt[0] === i ? alt[1] : l.text), adv: advOf(l.name === '{전사}' ? t.wid : l.name === '{모험가}' ? (t.cur || t.aid) : null) }));   // 11-19: 기록 칸 이름표가 「undefined Lvundefined」로 나와 번호 대신 모험가를 넘김
  }
  function say(id, part, then, opt) { root.UI.say(lines(id, part).concat(then ? [{ fn: then }] : []), opt); }
  const after = (sec, fn) => timers.push({ at: clock + sec, fn });

  // ---------- 시간 ----------
  // 2026-11-19: 멈추기 전 배속(t.sp)을 기억했다가 풀 때 그 배속으로. 책 · 창이 열려 있으면 닫히는 순간 다시 흐름(t.resume) — 책이 닫히며 0배속으로 되돌리는 것까지 덮음
  const wantSp = t => t.sp > 0 ? t.sp : 1, clkHeld = () => !!(root.UI.clkHeld && root.UI.clkHeld());   // 216절 가: 이름 창 · 메뉴 등이 시계를 세워 둔 동안은 풀지 않고, 닫히면 풂
  function hold(on) { const t = getS().tut; t.pause = !!on;
    if (on) { const v = (H.getSpeed ? H.getSpeed() : 0) || (root.UI.clkSp ? root.UI.clkSp() : 0); /* 216절 가: 창 · 메뉴가 먼저 세워 둔 때는 그 앞의 배속 */ if (v > 0) t.sp = v; H.setSpeed(0); t.resume = false; }
    else { t.resume = true; if (!root.UI.popupName() && !clkHeld()) { H.setSpeed(wantSp(t)); t.resume = false; } } }

  // ---------- 로비 연출: 한 주 진행 밖에서 생긴 일도 도착 · 출발 장면으로 ----------
  function act(fn) { const s = getS(), D = root.Director, B = root.Lobby && root.Lobby.Board; const before = D && D.snap(s); const r = fn(); if (D && before && B) D.onWeek(before, s, B); root.UI.hud(); return r; }

  // ---------- 기본 튜토리얼 ----------
  // 2026-11-23 버그 7: 책이 열려 있는 동안에는 다음 튜토리얼 장면(대화)을 시작하지 않음 → 책을 닫으면 0.6초 뒤 시작 (그동안 안내: 책을 닫아 주세요)
  let later = null;
  const endBook = s => !!(isV2(s) && s.tutR && s.tutR.end && !s.tut.endSaid && !T.winOn);   // 206절 나 (VN-54 · 42-648): 「첫 장부 보기」의 완료 창을 닫은 뒤 — 책을 닫아야 맺음말로 이어지는 동안
  const bookOpen = () => !!(root.UI.popupName && root.UI.popupName());
  function whenClosed(fn) { if (bookOpen()) later = fn; else fn(); }
  const unlock = k => root.UI.menuUnlock && root.UI.menuUnlock(k);   // 2026-11-23 메뉴 잠금 (docs/design/메뉴_잠금_설계.md)
  function go(step, ph) { if (bookOpen()) { later = () => go(step, ph); return; } const t = getS().tut; t.step = step; t.ph = ph || 'talk'; t.seen[step] = getS().week; RUN[step](); }
  const RUN = {
    FT0001() { hold(true); say('FT0001', 1, () => {
      const s = getS(), t = s.tut;
      if (t.wid == null || !s.advs.some(a => a.id === t.wid)) t.wid = act(() => Gm.tutSpawn(s, { core: 0, male: true })).id;
      after(2.5, () => go('FT0002'));
    }); },
    FT0002() { hold(true); say('FT0002', 1, () => {
      const s = getS(), t = s.tut; t.noGo = true;
      if (t.qid == null || !s.board.some(q => q.id === t.qid)) t.qid = Gm.tutPost(s, 'q_hunt_F_2').id;
      t.ph = 'board';
    }); },
    FT0003() { hold(true); say('FT0003', 1, () => { getS().tut.ph = 'mini'; hold(false); awayStart(); }); },   // 2026-11-19: 대화가 끝나면 바로 시간이 흐름 (원정 목록 누르기는 안내만)
    FT0004() { hold(true); say('FT0004', 1, () => { unlock('fac'); getS().tut.ph = 'table'; }); },   // 2026-11-23 메뉴 잠금: 대화가 끝나면 시설 칸이 열림
    FT0005() {
      hold(true); const s = getS(), t = s.tut;
      if (t.aid == null || !s.advs.some(a => a.id === t.aid)) t.aid = act(() => Gm.tutSpawn(s, { core: 1 + Math.floor(s.R() * 4) })).id;
      t.cur = t.aid;
      after(2, () => say('FT0005', 1, () => { t.cur = null; t.ph = 'name';   // 2026-11-24 버그 6 A안 (사용자 12:00): 대화가 끝나면 두 번째 모험가 이름 짓기 → 지으면 요리 단계로
        const next = () => { t.ph = 'wait'; after(1, () => go('FT0008')); }, a = s.advs.find(x => x.id === t.aid);
        if (root.UI.nameAsk && a) root.UI.nameAsk(a, next); else next(); }));   // 2026-11-19 사용자: 한 주 기다림 없이 바로 요리 단계로 (전엔 다음 주까지 최대 30초 기다림)
    },
    FT0008() { hold(true); say('FT0008', 1, () => { unlock('meals'); getS().tut.ph = 'meals'; }); },   // 음식 칸이 열림
    FT0009() { hold(true); say('FT0009', 1, () => { getS().tut.ph = 'wait'; after(1, () => go('FT0006')); }); },   // 2026-11-19 사용자: 한 주 기다림 없이 바로 집무실 단계로
    FT0006() {
      hold(true); const s = getS(), t = s.tut;
      if (t.rid == null || !(s.req && s.req.open.some(r => r.id === t.rid))) { const r = Gm.tutReq(s, 'f_req_bat01'); t.rid = r ? r.id : null; root.UI.reqBadge && root.UI.reqBadge(); }
      say('FT0006', 1, () => {
        if (!t.gave1000) { t.gave1000 = true; s.gold += 100; s.month.other = (s.month.other || 0) + 100; Gm.log(s, '리나가 청소하다 찾은 금화 100G를 금고에 넣었습니다.', 'sys'); root.UI.hud(); }
        t.ph = 'office';
      });
    }
  };
  // 2026-11-22 야간 작업 1 (사용자 C안): 첫 원정을 기다리는 동안 리나 말풍선 2줄 (FT0003 구간 2). 대화창이 아니라 말풍선이라 시계는 그대로 흐름
  // 2026-11-24 사용자 A안: 첫 원정 2배속 · 리나 안내는 미니뷰를 누르지 않아도 출발 직후부터 (전에는 누를 때만 → 안 누르면 약 30초 · 안내 없음)
  function awayStart() { const t = getS().tut; awayTalk(); if (!t.awaySp && H.getSpeed && H.setSpeed && H.getSpeed() > 0 && H.getSpeed() < 2) { t.awaySp = H.getSpeed(); H.setSpeed(2); } }
  function awayTalk() {
    const L = lines('FT0003', 2); if (!L.length || !root.Lina || !root.Lina.say) return;
    const still = () => { const t = getS().tut; return t && !t.base && (t.step === 'FT0003' || t.v2) && (t.ph === 'mini' || t.ph === 'away'); };   // 5-58: 두 묶음 판은 걸음 T1의 원정 동안
    L.forEach((l, i) => after(1.5 + i * 10.5, () => { if (still()) root.Lina.say(l.text, 6); }));
  }
  // 단계별 기다림: 조건(test)을 매 프레임 확인, 그동안 빛낼 곳(glow) · 안내 문구(hint)
  const WAIT = {
    board: { glow: () => root.UI.popupName() === 'board' ? `.qcard[data-q="${getS().tut.qid}"]` : '[data-pop="board"]', hint: () => root.UI.popupName() === 'board' ? '「오늘 저녁 삼겹살」을 눌러 보내 주세요' : '아래 「의뢰」를 눌러 게시판을 여세요' },
    mini: { dim: false, glow: () => '#hudExp', hint: () => (getS().tut.awaySp ? '▶▶ 2배속 · ' : '') + '오른쪽 원정 목록의 줄을 눌러 보세요', test: () => !!document.querySelector('#expView.on') || WAIT.away.test(), done() { getS().tut.ph = 'away'; } },   // 2배속 · 안내는 awayStart(출발 직후)에서   // 2026-11-23 빈 시간 2: 첫 원정 기다림(약 29초) 동안 2배속 → 약 15초
    away: { test: () => { const s = getS(), t = s.tut, a = s.advs.find(x => x.id === t.wid); return !a || (a.state !== 'quest' && !s.active.some(x => x.party.includes(t.wid))); }, done() { const t = getS().tut; t.ph = 'wait'; if (t.awaySp && H.setSpeed) { H.setSpeed(t.awaySp); t.awaySp = null; } after(3.5, () => go('FT0004')); } },
    table: { glow: () => document.querySelector('#placeLay.on') ? null : root.UI.popupName() === 'fac' ? '[data-place="table"]' : '[data-pop="fac"]', lit: () => !document.querySelector('#placeLay.on') && root.UI.popupName() === 'fac' ? '[data-fbs="table"]' : null, /* 130절 라 (V-4): 「놓기」와 함께 왼쪽 위의 「테이블」 카드도 밝힘(덮개의 구멍만 — 빛나는 테두리 · 누를 곳은 「놓기」 그대로) */ hint: () => document.querySelector('#placeLay.on') ? '바닥의 초록 칸을 눌러 테이블 세트를 놓아 주세요' : '「시설」에서 테이블 세트를 놓아 주세요', /* 2026-11-22 시안 7 반영: 배치 중에는 「시설」을 빛내지 않고 안내를 바꿈 */ test: () => getS().place.items.some(i => i.id === 'table'), done() { getS().tut.ph = 'wait'; after(1.5, () => go('FT0005')); } },
    meals: { glow: () => '[data-pop="meals"]', hint: () => '아래 「음식」을 눌러 보세요', test: () => root.UI.popupName() === 'meals',
      done() { const s = getS(), t = s.tut; t.ph = 'wait'; say('FT0008', 2, () => { give(s); root.UI.repop(); if (t3Open(s)) t.ph = 'cook'; }); } },   // 5-63 나: 걸음이 이미 닫혔으면 조리 안내로 가지 않음
    // 테스트 의견 4 (11-19 시안 2 확인): 고기 → 향신료 → 「만들어 보기」 차례로 한 칸씩만 밝힘. 다른 재료는 어두운 덮개에 막혀 못 누르므로 멧돼지 스테이크 정식만 나옴
    cook: { glow: () => { const k = COOK_ST(); return k === -2 ? '[data-pop="meals"]' : k < 0 ? null : ['[data-kmat="mat_x003"]', '[data-kmat="mat_x019"]', '[data-kcook]:not([disabled])'][k]; },
      hint: () => ({ 0: '① 멧돼지 고기를 눌러 조리대에 올려 주세요', 1: '② 이번엔 향신료를 올려 주세요', 2: '③ 「만들어 보기」를 눌러 주세요', '-2': '아래 「음식」을 눌러 요리를 이어서 해 주세요' })[COOK_ST()] || null, test: () => Object.keys(getS().dishes || {}).length > 0, tick() { give(getS(), true); }, done() { getS().tut.ph = 'wait'; after(1, () => go('FT0009')); } },
    office: { glow: () => root.UI.popupName() === 'fac' ? '[data-build="집무실"]' : '[data-pop="fac"]', hint: () => '「시설」에서 집무실을 지어 주세요', test: () => !!getS().built['집무실'], done() { const t = getS().tut; t.ph = 'wait'; whenClosed(() => say('FT0006', 2, () => { unlock('req'); t.ph = 'nom'; })); } },
    nom: { glow: () => { if (root.UI.popupName() !== 'req') return '[data-pop="req"]';   // 리퀘스트 장 → 들개 떼 부탁 → 모험가 줄 → 보내기
        const s = getS(), r = s.req && s.req.open.find(x => x.id === s.tut.rid), card = `[data-rq="${s.tut.rid}"]`; if (!r) return null;
        if (!document.querySelector(card + '.on')) return card;
        if (r.party.length && document.querySelector('[data-rqact="send"]:not([disabled]):not(.soft-off)')) return '[data-rqact="send"]';   // 2026-11-19: 조건을 못 채운 보내기(soft-off)는 밝히지 않고 모험가 줄을 밝힘 (암전 버그)
        return '[data-rqnom]:not(.no)'; }, hint: () => '리퀘스트 장에서 모험가를 지명해 보내 주세요',
      test: () => { const s = getS(), r = s.req && s.req.open.find(x => x.id === s.tut.rid); return !r || r.state === 'queued' || r.state === 'active'; },
      done() { const t = getS().tut; t.ph = 'wait'; t.nomGo = true; whenClosed(() => say('FT0006', 3, () => { t.base = true; t.noGo = false; t.step = null; t.ph = null; hold(false); })); } }
  };
  // 테스트 의견 (11-19 시안 8 → A안): 기본 튜토리얼 동안 왼쪽 위 목표 칸 = 「튜토리얼 n / 6」 · 지금 목표 · 막대 · 지금 할 일(가운데 안내와 같은 글)
  const GOALS = ['첫 의뢰 보내기', '첫 원정 지켜보기', '테이블 놓기', '첫 요리 만들기', '집무실 짓기', '리퀘스트 보내기', '두 명 보내기'];   // 2026-11-23 사용자: 2명 리퀘스트를 7번째로
  let goalKey = '';
  function goalIdx(t) {
    const m = { FT0001: 0, FT0002: 0, FT0003: 1, FT0004: 2, FT0005: 3, FT0008: 3, FT0009: 4 };
    if (t.step === 'FT0006') return t.ph === 'nom' || (t.ph === 'wait' && t.nomGo) ? 5 : 4;
    return m[t.step] != null ? m[t.step] : 0;
  }
  // 2026-11-23 버그 8: 튜토리얼 중에는 튜토리얼 목표만. 기본 튜토리얼이 끝나도 첫 리퀘스트가 돌아올 때까지는 「리퀘스트 보내기」를 계속 보여 줌
  const firstReqWait = () => { const s = getS(), t = s && s.tut; if (!t || !t.on || !t.base || !t.nomGo || t.req1Done) return false;
    const r = s.req && s.req.open.find(x => x.id === t.rid); if (r && (r.state === 'queued' || r.state === 'active')) return true; t.req1Done = true; return false; };
  const req2Goal = () => { const s = getS(), t = s && s.tut; if (!t || !t.on || !t.base || !t.req1Done || t.req2Done) return null;
    if (s.req && s.req.open.some(r => r.sure && r.state === 'open')) return '리퀘스트 장에서 모험가 2명을 지명해 보내 주세요';
    if (s.reqNext2) return '다음 주에 새 리퀘스트가 와요'; return null; };
  function goalPaint(t, W) {
    const box = document.querySelector('#goalBox'); if (!box) return;
    if (t && firstReqWait()) {
      if (goalKey === 'req1' && box.classList.contains('tut')) return; goalKey = 'req1'; box.classList.add('tut'); const n = GOALS.length;
      box.innerHTML = `<div class="goal-k">튜토리얼 ${n - 1} / ${n}</div><div class="goal-t">${GOALS[n - 2]}</div><div class="goal-b"><i style="width:${Math.round((n - 2) / n * 100)}%"></i></div><div class="goal-d new">모험가가 돌아올 때까지 지켜봐 주세요</div>`;
      return;
    }
    { const d2 = t && req2Goal(); if (d2) {   // 7 / 7 두 명 보내기 (1명 리퀘스트가 돌아온 뒤 ~ 2명 리퀘스트를 보낼 때까지)
      const key = 'req2|' + d2; if (goalKey === key && box.classList.contains('tut')) return; goalKey = key; box.classList.add('tut'); const n = GOALS.length;
      box.innerHTML = `<div class="goal-k">튜토리얼 ${n} / ${n}</div><div class="goal-t">${GOALS[n - 1]}</div><div class="goal-b"><i style="width:${Math.round((n - 1) / n * 100)}%"></i></div><div class="goal-d new">${d2}</div>`;
      return; } }
    if (!t || !t.on || t.base) { if (box.classList.contains('tut')) { box.classList.remove('tut'); goalKey = ''; if (root.UI.goalShow) root.UI.goalShow(); } return; }
    const i = goalIdx(t), busy = root.UI.dlgBusy && root.UI.dlgBusy();
    const d = (!busy && later && bookOpen() && !(root.UI.fxBusy && root.UI.fxBusy()) ? '책을 닫으면 이어서 진행돼요' : '') || (!busy && W && W.hint && W.hint()) || (t.ph === 'week' ? '한 주가 지나면 이어서 진행돼요' : t.ph === 'away' ? (t.awaySp ? '▶▶ 2배속 · 원정에서 돌아올 때까지 지켜봐 주세요' : '원정에서 돌아올 때까지 지켜봐 주세요') : '리나의 이야기를 들어 주세요');
    const key = i + '|' + d; if (key === goalKey && box.classList.contains('tut')) return; goalKey = key;
    box.classList.add('tut');
    box.innerHTML = `<div class="goal-k">튜토리얼 ${i + 1} / ${GOALS.length}</div><div class="goal-t">${GOALS[i]}</div><div class="goal-b"><i style="width:${Math.round(i / GOALS.length * 100)}%"></i></div><div class="goal-d new">${d}</div>`;
  }
  T.goalPaint = () => { const s = getS(), t = s && s.tut; if (isV2(s) && s.tutR) { vGoal(s, t, WAIT[t.ph]); return; } goalPaint(t, t && WAIT[t.ph]); };
  function COOK_ST() {   // 요리 단계: 0 고기 · 1 향신료 · 2 만들기 · -1 조리 중 · -2 음식 장이 닫힘
    if (root.UI.popupName() !== 'meals') return -2;
    const on = id => !!document.querySelector(`.kslots [data-kslot][data-mt="${id}"]`);
    if (!on('mat_x003')) return 0; if (!on('mat_x019')) return 1; return document.querySelector('[data-kcook]:not([disabled])') ? 2 : -1;
  }
  function give(s, quiet) {   // FT0008: 리나 지원 — 향신료 1개, 창고에 멧돼지 고기가 없으면 고기도 1개 (요리를 만들 때까지 모자라면 다시 채움)
    s.mats = s.mats || {}; s.knownMats = s.knownMats || {}; s.knownMats.mat_x019 = s.knownMats.mat_x003 = true; let n = 0;
    if (!(s.mats.mat_x019 > 0)) { s.mats.mat_x019 = 1; n++; }
    if (!(s.mats.mat_x003 > 0)) { s.mats.mat_x003 = 1; n++; }
    if (n && quiet) root.UI.repop();
    if (!quiet) Gm.log(s, '리나가 비상식량 주머니에서 향신료를 꺼내 주었습니다.', 'sys');
  }

  // ---------- 상황별 안내 (기본 튜토리얼 뒤, 한 주에 하나) ----------
  const alive = s => s.advs.filter(a => a.alive);
  // 2026-12-07 튜-화-E(결정 42-100 ~ 42-103 · 명세 「튜토리얼 두 묶음」 4장): 끄는 안내 — 길드 의뢰(FT0016 · 장을 처음 열 때의 FT0035) · 준비량 줄이기(FT0036) · 빈 시간 장면 셋(FT0037 ~ 0039)
  //   줄과 대사 자료는 지우지 않고 여기서만 끔(다시 켜려면 이 목록에서 뺌). 끈 안내가 걸어 둔 여러 단계 안내(gq · prep)가 저장에 남아 있으면 그것도 거둠
  const SIT_OFF = new Set(['FT0016', 'FT0035', 'FT0036', 'FT0037', 'FT0038', 'FT0039']), GUIDE_OFF = { gq: 1, prep: 1 };
  const SIT = [
    ['FT0021', s => s.gold < 0, s => { s.gold += 50; s.month.other = (s.month.other || 0) + 50; Gm.log(s, '리나가 비상금 50G를 금고에 넣었습니다. (한 번만)', 'sys'); }, 'g:ledger'],
    ['FT0010', s => (s.history || []).length >= 1, null, 'g:ledger'],
    ['FT0013', s => !!s.built['집무실'] && Gm.feeOn(s) /* 219절 */, null, 'g:board'],   // 2026-11-23 4차 1: 게시판만 열고 끝나던 것 → 의뢰 배분 · 기본 수수료까지
    ['FT0017', s => s.advs.some(a => a.alive && a.state === 'injured'), null, 'g:injury', s => (s.advs.find(a => a.alive && a.state === 'injured') || {}).id],
    ['FT0007', s => alive(s).length >= 5 && s.active.filter(x => x.start === s.week - 1).length >= 2 && !Gm.upg(s, '접수대'), null, 'g:upgDesk'],   /* 133절 나-5 (VN-12): 「시설」 단추만 빛나고 책이 열리면 가리킴이 끝났음 → 여러 단계 안내로 「접수대 · 업그레이드」까지 */
    ['FT0015', s => Object.values(s.mats || {}).some(n => n > 10) || (s.consign || []).length > 0, null, 'g:mats'],   // 2026-12-07 튜-화-E(42-102): 셋째 조건 「상단이 와 있음」을 뺌 — 소재가 쌓였거나 맡긴 것이 있을 때만(전: 2026-11-23 3차 17 — 상단이 처음 와도 이 안내)
    ['FT0016', s => (s.req ? s.req.open : []).some(r => { const n = Gm.reqNeed(s, r); return Object.keys(n.mats || {}).length && !Gm.reqCanPay(s, r); }), null, 'g:gq'],   // 2026-11-23 4차 10: 길드 발주 → 길드 의뢰 (리퀘스트 → 길드 의뢰 책갈피까지)
    ['FT0036', s => Object.keys(s.kRun || {}).some(k => s.kRun[k] >= 2 && s.dishes[k]), null, 'g:prep', s => Object.keys(s.kRun || {}).find(k => s.kRun[k] >= 2 && s.dishes[k])],   // 2026-11-23 메뉴판 정리안: 같은 요리가 2주 연속 남으면 준비량 줄이기 안내
    ['FT0014', s => !!s.built['집무실'] && Gm.contractOpen(s) && alive(s).some(a => !a.contract && !Gm.contractWhy(s, a)), null, 'g:contract', s => (alive(s).find(a => !a.contract && !Gm.contractWhy(s, a)) || {}).id],
    ['FT0011', s => alive(s).length >= Gm.advCap(s), null, null],
    ['FT0012', s => !!(s.main && s.main.state === 'offer'), null, '[data-pop="req"]'],
    ['FT0019', s => s.grade >= 1, null, null],
    ['FT0018', s => !!(s.townUnlock && s.townUnlock.smith), null, '[data-act="town"]'],
    ['FT0020', s => (s.proposals || []).length > 0, null, '[data-pop="advs"]', s => (s.proposals[0] || {}).id],
    // 2026-11-23 빈 시간 개선 A안 (사용자 22:45): 2~10주 빈 구간에 경제와 무관한 작은 장면 3개 (한 주에 하나, 다른 안내가 먼저)
    ['FT0037', s => s.week >= 3, null, null],
    ['FT0038', s => { const t = s.tut, w = s.advs.find(a => a.id === t.wid); return s.week >= 5 && w && w.alive && w.state === 'town' && s.advs.some(a => a.alive && a.id !== t.wid && a.state === 'town'); }, null, null, s => (s.advs.find(a => a.alive && a.id !== s.tut.wid && a.state === 'town') || {}).id],
    ['FT0039', s => s.week >= 7, null, null]
  ];
  // 2026-11-23 3차 5 · 6 · 7 · 9 · 17: 여러 단계로 가리키는 안내 — 누를 곳을 차례로 밝히고(암전 + 빛남), 다 끝나면 끝. 단계는 화면 상태로 정함(눌러서 넘어감)
  const pop = () => root.UI.popupName && root.UI.popupName();
  const mgOpen = () => { const g = document.getElementById('mgBtn'); const gr = g && g.closest('.grp'); return !!(gr && (gr.matches(':focus-within') || gr.matches(':hover'))); };
  const mgStep = (p, sub) => pop() === p ? null : pop() ? (root.UI.chapterOf && root.UI.chapterOf(pop()) === 'mgmt' ? `#bookSub [data-sub="${p}"]` : `#bookSub [data-sub="${p}"], #bookMarks [data-ch="mgmt"]`) : mgOpen() ? `#mgUp [data-pop="${p}"]` : '#mgBtn';   // 경영 → 하위 메뉴 (책이 열려 있으면 책갈피 · 오른쪽 책갈피)
  const rowOn = id => !!document.querySelector(`.ux-row.on[data-adv="${id}"]`);
  // 5-75 (P-25 · 결정 42-165): 책 오른쪽 쪽이 계약 제안 · 경력 · 선물 · 점수 쪽이면 「부상」 표시가 그려지지 않아 반짝일 곳이 없었음 → 표시가 없고 「← 명부로」가 있으면 그것을 먼저 밝힘(누르면 명부 쪽 → 표시를 가리킴)
  /* 142절: 책의 모험가 카드는 .acd-h(머리) · .acd-ac(단추 줄) — 옛 .av-head · .av-acts와 함께 찾음 */
  const INJ_BACK = '#bookEar.on[data-act="sub:advs"]', injBack = () => !document.querySelector(':is(.av-head, .acd-h) .ux-tag.injured') && !!document.querySelector(INJ_BACK);
  // 2026-12-08 P-29 (결정 42-184 · 넘김 글 10-12 가): 계약 안내도 같은 길 — 명부의 오른쪽 쪽이 옆 쪽(남의 계약 제안 · 경력 · 점수 · 선물 · 방출)이면 「계약 제안」 단추도 그 사람의 계약 칸도 없어 반짝일 곳이 없었음(갇힘).
  //   「← 명부로」가 있고, ① 대상이 골라져 있지 않거나(남의 쪽) ② 대상이 골라져 있어도 계약 칸 · 「계약 제안」 단추가 둘 다 없으면 「← 명부로」를 먼저 밝힘 → 상세로 돌아오면 줄 → 「계약 제안」 → 「제안하기」의 옛 길 그대로
  const ctBack = g => !!document.querySelector(INJ_BACK) && (!rowOn(g.id) || (!document.querySelector('.ct-of') && !document.querySelector(':is(.av-acts, .acd-ac) [data-sub="advs:contract"]')));
  const req2Of = s => s.req && s.req.open.find(r => r.sure && r.state === 'open');
  const req2Can = s => { const r = req2Of(s); if (!r || !Gm.reqNomList) return true; const n = 2 - Gm.reqPartyOf(s, r).length; if (n <= 0) return true; const F = Gm.reqNomList(s, r.id).filter(x => !x.inParty && !x.refused && !x.other).map(x => x.fee).sort((p, q) => p - q).slice(0, n); return F.length === n && F.reduce((p, q) => p + q, 0) <= s.gold; };   // 216절 나: 남은 자리를 채울 지명을 할 수 있는가(섭외비의 합)
  let gNoT = 0;   // 가리킬 곳이 없던 시간(초)
  const BOOK_CLOSE = '#bookRibbon, #popClose', mtOn = () => pop() === 'sell' || pop() === 'trade';
  const MATS_ST = [   // 207절 [임시 글]
    ['.bk-mt .mt-list:has(.mt-row)', '지금까지 얻은 소재예요. 그림 아래 숫자가 창고에 있는 수예요 (눌러서 넘기기)'],
    ['.bk-mt .mt-two > .mt-box:nth-child(1)', '남는 소재는 여기서 팔 수 있어요 (눌러서 넘기기)'],
    ['.bk-mt .mt-two > .mt-box:nth-child(2)', '모험가에게서 소재를 사들이는 값을 여기서 정해요 (눌러서 끝)']
  ];
  const LEDGER_ST = [
    ['.lg-book .sec.in', '수입: 의뢰 수수료 · 판매 같은 들어온 돈이 여기 모여요 (눌러서 넘기기)'],
    ['.lg-book .sec.out', '지출: 소재 매입 · 식당 재료 · 섭외비 같은 나간 돈이에요 (눌러서 넘기기)'],
    ['.lg-book .tot', '순이익: 수입 − 지출. 마이너스면 금고가 줄어요 (눌러서 넘기기)'],
    ['.lg-grade', '길드 승급: 이 조건을 채우면 다음 등급 의뢰와 시설이 열려요 (눌러서 끝)']
  ];
  // 2026-12-07 P-7(책 부록 H): 넷째 걸음의 승급 칸(.lg-grade)은 장부 오른쪽이 「요약 보기」일 때만 그려짐 — 월말에 저절로 열린 장부는 「모험가 보기」라서, 안내 글만 뜨고 누를 칸이 없어 멈췄음
  //   → 승급 칸이 없으면 「요약 보기」 단추를 밝히고 그것을 누르라고 알림. 누르면 승급 칸이 그려져 원래 걸음으로 돌아감(멈춘 저장도 같은 길로 풀림)
  const LEDGER_SUM = '.lg-sum-btn[data-lgk=""]';
  const lgNeedSum = g => g.st === LEDGER_ST.length && !document.querySelector('.lg-grade') && !!document.querySelector(LEDGER_SUM);
  // 5-84 가: 점수 쪽의 단계 — 4 점수 칸(「정하기」가 아직 흐림) · 5 「이 사람이 가면」(한 번 눌러 넘김 · 칸이 없으면 건너뜀) · 6 「정하기」
  const PT_ADD = '.pt-rows [data-ptv$=":1"]:not([disabled]), .pt-left [data-ptall]:not([disabled])';
  const ptSt = g => !document.querySelector('[data-ptok]:not([disabled])') ? 4 : (!g.est && document.querySelector('.hg-est')) ? 5 : 6;
  const PTL = {   // [임시 글] — 사용자가 화면에서 보고 고침
    'PTS:1': [{ name: '리나', face: 'surprised', text: '{모험가} 씨가 레벨이 올랐어요! 어떤 능력을 키울지는 마스터가 정해요.' }],
    'PTS:2': [{ name: '리나', face: 'smile', text: '레벨이 오를 때마다 「모험가」에 빨간 숫자가 떠요.' }],
    'PLN:1': [{ name: '리나', face: 'smile', text: '마스터, 이제 게시판을 어떤 의뢰로 채울지 정할 수 있어요.' }, { name: '리나', face: 'smile', text: '「의뢰」를 열어 보세요.' }],   // 106절 4 (42-218) [임시 글]
    'RAID:1': [{ name: '리나', face: 'worried', text: '마스터, 마을 밖에서 몬스터가 몰려온다는 소문이 돌아요. 아직 무엇이 오는지는 몰라요.' }, { name: '리나', face: 'smile', text: '「다음 목표」의 [준비]에서 살펴볼 수 있어요. 게시판도 그쪽에 맞게 채워 두면 좋아요.' }],   // 107절 5 (42-218) [임시 글]
    'PLN:2': [{ name: '리나', face: 'smile', text: '유형마다 칸 수와 수수료를 정하면 다음 주부터 그대로 붙어요. 같은 유형을 자주 다녀온 모험가는 그 능력이 자라요.' }]
  };
  const handOn = s => !!Object.assign({}, ((root.GAME_DATA || {}).balance || {}).hand || {}, (s && s.cfg && s.cfg.hand) || {}).on;
  const raidNow = () => !!(root.UI.raidHold && root.UI.raidHold());
  /* 154절 나 (42-483 · VN-34 · 10-57 「7」): 접수대 업그레이드 안내(upgDesk)가 책 「시설」을 연 동안은 다른 대사 · 안내가 기다림(안내를 하나씩) — 책을 닫거나 업그레이드를 누르면 끝 */
  let upgAfter = false, upgT0 = -99, upgAt = 0, upgShow = false;
  let fortPtT = -99, fortGo = null, fvWas = false, fortShow = false;   /* 161절 가 (42-504 · 1호-14 ㉡): ㉯의 「방어 건물」 안내로 방어선 보기 판에 들어온 그 한 번만 「짓기」를 빛냄 */
  const FT_PT = '[data-ftpt]';   /* 156절 가 (42-487 · 10-58 ④): 「업그레이드」를 눌러 접수대 안내가 끝나도(done) 그 책이 닫힐 때까지 기다림(저장에 남지 않음 — 불러오면 책이 닫혀 있음) */
  const upgHold = () => { const s = getS(), t = s && s.tut; if (upgAfter && !pop()) upgAfter = false; return !!(t && ((t.guide && t.guide.k === 'upgDesk' && pop() === 'fac') || (upgAfter && pop()))); };
  /* 209절 라 (V-50): 뒤에 리나의 맺음말이 있는 안내(점수 나누기 · 의뢰 편성)도 접수대처럼 — 가리킬 곳이 보이는 동안은 줄 선 다른 대사가 기다리고, 맺음말을 먼저 함. 가리킬 곳이 화면에 없으면 놓아 줌(갇히지 않게) */
  /* 210절 마 (V-56): 다친 모험가 · 계약 · 소재 관리 · 장부 · 두 명 리퀘스트도 같은 법 */
  const G_HOLD = new Set(['pts', 'plan', 'injury', 'contract', 'mats', 'ledger', 'req2']); let ghG = null, ghOk = -99;   // ghOk: 가리킬 곳이 마지막으로 보인 때 — 책이 펼쳐지는 · 넘어가는 동안(1.5초)은 놓지 않음
  const gHold = () => { const s = getS(), t = s && s.tut; if (!t || !t.base || !t.guide || !G_HOLD.has(t.guide.k) || raidNow() || apOpen()) { ghG = null; return false; } const G = GUIDE[t.guide.k]; if (ghG !== t.guide) { ghG = t.guide; ghOk = clock; } try { if (G.done(t.guide)) return true; const q = G.glow(t.guide); if (q && vis(bookSel(q))) ghOk = clock; return clock - ghOk < 1.5; } catch (e) { return false; } };
  /* 210절 마: 침공의 안내(4주 전 · 1주 전 · 세우기)가 서 있는 동안 · 안내가 끝났어도 그 책이 열려 있는 동안은 부탁의 대사 · 완료 카드가 기다림 → 책을 닫은 뒤에 뜸(접수대 안내 156절 가와 같은 결) */
  let heldBook = false;
  T.holdDlg = () => { const s = getS(), t = s && s.tut; if (!t || !t.base) { heldBook = false; return upgHold() || gHold(); } if (upgHold() || gHold() || rt) { heldBook = true; return true; } if (heldBook && !pop()) heldBook = false; return heldBook; };   /* 149절 나 (42-470): 침공의 코앞(세우기) · 싸움 · 결과 창 동안 */
  const blockedNow = () => !!((root.RaidField && root.RaidField.busy()) || root.UI.dlgBusy() || pop() || T.winOn || (root.UI.winUp && root.UI.winUp()) || document.querySelector('#nmPop.on, #placeLay.on') || raidNow());   /* 149절 나: 침공 동안에는 상황 안내를 새로 걸지 않음(다음 주에 다시 봄) */   /* 105절 덧붙임 (P-40 · 결정 42-204 · 42-96 · 42-104): 가로막는 것(대화 · 책 · 월말 결산 · 창 · 이름 창 · 놓기)이 떠 있으면 새 안내를 걸지 않음 — 상황 안내 · 점수 안내 · 2명 리퀘스트 안내가 이 한 줄을 읽음 */
  const planOn = s => !!(Gm.PLON && Gm.PLON(s));   /* 106절 4 (V7 · plan,on · 결정 42-218): 리나가 「의뢰」 장을 한 번 짚음 */
  const REQ2L = [{ name: '리나', face: 'smile', text: '마스터, 새 리퀘스트가 왔어요. 이번 일은 혼자서는 버거워서, 2명이 함께 가야 해요.' }, { name: '리나', face: 'serious', text: '리퀘스트 장에서 2명을 지명해 보내 주세요.' }];   /* 133절 나-2 [임시 글] */
  const ASKED = new WeakMap(), asked = (s, k) => !!(ASKED.get(s) || {})[k], ask = (s, k) => { const o = ASKED.get(s) || {}; o[k] = 1; ASKED.set(s, o); };   /* 132절 (V-15 · 42-384): 한 판(불러온 state 하나)에서 한 번 걸었으면 다시 걸지 않음 — 저장에 남지 않으므로 대사 중에 저장 → 불러오면(새 state) 다시 걸림(P-39 그대로) */
  let planSay = false, raidSay = false;   // raidSay: 107절 5 — 첫 침공의 예고 때 리나의 대사가 떠 있음
  function raidTutWant(s, t) { const v = Gm.raidView ? Gm.raidView(s) : null; return !!(v && v.st === 'notice' && v.k === 0) && !(t.seen && t.seen.raidTut != null) && !raidSay && !asked(s, 'raid') && !t.guide && !t.sitSel && !blockedNow(); }   /* 107절 5: 첫 침공의 예고가 뜰 때 한 번 — 「의뢰」 장을 한 번 더 가리킴 */   // 리나의 편성 대사가 떠 있음(저장에 남지 않음 — 「본 것」은 안내가 서는 때에 적음 · P-39와 같은 꼴)
  function planTutWant(s, t) { return planOn(s) && !(t.seen && t.seen.planTut != null) && !planSay && !asked(s, 'plan') && !t.guide && !t.sitSel && !blockedNow(); }   // 튜토리얼이 끝난 뒤(t.base) · 다른 대화 · 책 · 창이 없을 때 · 한 번만 · 점수 안내 다음
  let ptsSay = null;   /* 105절 답 2 (P-39): 점수 안내의 첫 대사가 떠 있는 사람(저장에 남지 않음) — 「본 것」(seen.ptsTut)은 안내(guide)가 서는 때에 함께 적음 · 대사 중에 저장 → 불러오면 다시 걸림 */
  function ptsTutWant(s, t) {   // 5-84 가: 처음으로 나눌 점수가 생긴 뒤 · 튜토리얼이 끝난 뒤(t.base) · 다른 대화 · 책 · 창이 없을 때 · hand,on 판에서만 · 한 번만
    if (!handOn(s) || (t.seen && t.seen.ptsTut != null) || ptsSay != null || asked(s, 'pts') || t.guide || t.sitSel) return null;   // (t.ph는 보지 않음 — 「upg」처럼 끝난 뒤에도 남는 기다림이 있음)
    if (blockedNow()) return null;
    return s.advs.find(a => a.alive && Math.floor(a.pts || 0) > 0) || null;
  }
  const BOARD_FEE = '.mk5-fee .ct-seg button:not([disabled]), .pl-fee .bx-b:not([disabled])';   /* 135절 가 (K-42): 134절 다-1에서 게시판 편성 줄이 .pl-row · .pl-fee로 바뀜 — 옛 줄과 둘 다 받음 */
  const TAPS = {   /* 133절 나-1: 「(눌러서 …)」 걸음 — sel = 밝힌 칸(눌리면 그대로 통과) · go = 그 칸을 누른 것과 같은 넘김 */
    ledger: g => pop() === 'ledger' && !lgNeedSum(g) && LEDGER_ST[g.st - 1] && document.querySelector(LEDGER_ST[g.st - 1][0]) ? { key: 'ledger' + g.st, sel: LEDGER_ST[g.st - 1][0], go: () => { g.st++; } } : null,
    mats: g => mtOn() && MATS_ST[g.st - 1] && document.querySelector(MATS_ST[g.st - 1][0]) ? { key: 'mats' + g.st, sel: MATS_ST[g.st - 1][0], eat: 1, go: () => { g.st++; } } : null,   /* 207절: eat = 밝힌 칸 안의 단추(팔기 · − · + · 줄)도 눌리지 않고 걸음만 넘김 */
    injury: g => pop() === 'advs' && rowOn(g.id) && !injBack() && document.querySelector(':is(.av-head, .acd-h) .ux-tag.injured') ? { key: 'injury', sel: ':is(.av-head, .acd-h) .ux-tag.injured', go: () => { g.st = 1; } } : null,
    board: g => pop() !== 'board' ? null : g.st === 1 && document.querySelector('.qb-bars') ? { key: 'board1', sel: '.qb-bars', go: () => { g.st = 2; } } : g.st === 2 && document.querySelector(BOARD_FEE) ? { key: 'board2', sel: BOARD_FEE, go: () => { g.st = 3; } } : null,   /* 135절 가: 수수료 단추는 옛 줄(.mk5-fee) 또는 게시판 편성 줄(.pl-fee) */
    pts: g => pop() === 'advs' && rowOn(g.id) && document.querySelector('.pt-pg') && ptSt(g) === 5 ? { key: 'pts5', sel: '.hg-est', go: () => { g.est = 1; } } : null
  };
  const GUIDE = {
    upgDesk: { glow: () => pop() !== 'fac' ? '[data-pop="fac"]' : '[data-upg="접수대"]:not([disabled])',   /* 133절 나-5: 「시설」 → 오른쪽 장의 「접수대 · 업그레이드」 [임시 글] */
      hint: () => pop() !== 'fac' ? '「시설」을 눌러 보세요' : '접수대의 「업그레이드」를 눌러 주세요',
      done: () => { const s = getS(); return !!Gm.upg(s, '접수대') || s.gold < Gm.upgCost(s, '접수대'); } },
    // 4차 3: 장부를 연 뒤 수입 → 지출 → 순이익 → 길드 승급을 차례로 밝히고 설명 (밝힌 칸을 누르면 다음)
    ledger: { glow: g => { if (pop() !== 'ledger') { if (g.st) g.st = 0; return mgStep('ledger'); } if (!g.st) g.st = 1; if (lgNeedSum(g)) return LEDGER_SUM; while (LEDGER_ST[g.st - 1] && !document.querySelector(LEDGER_ST[g.st - 1][0]) && !(g.st === LEDGER_ST.length && document.querySelector(LEDGER_SUM))) g.st++;   /* 135절 가-2: 가리킬 칸이 장에 없으면 그 걸음을 건넘(끝 걸음이면 끝) */ return LEDGER_ST[g.st - 1] ? LEDGER_ST[g.st - 1][0] : null; },
      hint: g => pop() !== 'ledger' ? '「경영」 → 「장부」를 눌러 이번 달 장부를 보세요' : lgNeedSum(g) ? '「요약 보기」를 눌러 주세요' : (LEDGER_ST[g.st - 1] || [, ''])[1],   // [임시 글]
      click: (g, el) => { const c = LEDGER_ST[g.st - 1]; if (pop() === 'ledger' && c && el.closest(c[0])) g.st++; }, done: g => pop() === 'ledger' && g.st > LEDGER_ST.length },
    /* 207절 (VN-56 · 42-649): 소재 관리를 연 뒤 장부처럼 칸 셋을 차례로 짚고 → 붉은 「닫기」를 밝힘 — 책을 닫으면 끝. 가리킬 칸이 없으면 그 걸음을 건넘 · 짚는 도중에 책을 닫으면 장부처럼 처음부터 */
    mats: { glow: g => { if (!mtOn() && !(pop() && g.st > MATS_ST.length)) { g.st = 0; if (pop()) { const sb = ['sell', 'trade'].find(k => document.querySelector(`#bookSub [data-sub="${k}"]`)); return sb ? `#bookSub [data-sub="${sb}"]` : '#bookMarks [data-ch="mgmt"]'; } return mgStep('sell'); }   // 5-73 · 5-74 (P-12): 길드 의뢰가 켜진 판(gqOn)은 경영 장의 「소재 관리」 책갈피가 data-sub="trade"라서, sell만 찾던 mgStep이 경영 책갈피만 밝히고 넘어가지 않았음(이미 경영 장이면 누를 곳이 없음) → 있는 쪽(sell · trade)을 밝힘
        if (!g.st) g.st = 1; while (MATS_ST[g.st - 1] && !document.querySelector(MATS_ST[g.st - 1][0])) g.st++; return MATS_ST[g.st - 1] ? MATS_ST[g.st - 1][0] : BOOK_CLOSE; },
      hint: g => !g.st ? '「경영」 → 「소재 관리」에서 소재를 팔거나 사들일 수 있어요' : (MATS_ST[g.st - 1] || [, '책을 닫으면 이어서 진행돼요'])[1],
      done: g => !pop() && g.st > MATS_ST.length },
    injury: { glow: g => pop() !== 'advs' ? '[data-pop="advs"]' : !rowOn(g.id) ? `.ux-row[data-adv="${g.id}"]` : injBack() ? INJ_BACK : ':is(.av-head, .acd-h) .ux-tag.injured',   // 4차 6 (1안): 명부 → 다친 모험가 → 「부상 회복 ○주」 표시
      hint: g => pop() === 'advs' && rowOn(g.id) ? (injBack() ? '왼쪽 위의 「뒤로 가기」를 눌러 다친 모험가의 상태를 보세요' : '여기 적힌 주가 지나야 다시 의뢰를 나갈 수 있어요 (눌러서 끝)') : '「모험가」 명부에서 다친 모험가를 눌러 상태를 보세요',   // 5-75 (P-25 · 결정 42-165): 「명부로」의 글 [임시 글]
      click: (g, el) => { if (el.closest(':is(.av-head, .acd-h) .ux-tag.injured')) g.st = 1; },
      done: g => { const s = getS(), a = s.advs.find(x => x.id === g.id); return !a || !a.alive || a.state !== 'injured' || !!g.st; } },
    contract: { glow: g => { if (pop() !== 'advs') return '[data-pop="advs"]'; if (ctBack(g)) return INJ_BACK;   /* 2026-12-08 P-29: 옆 쪽이 열려 있어 가리킬 곳이 없으면 「← 명부로」부터 */ if (!rowOn(g.id)) return `.ux-row[data-adv="${g.id}"]`; if (!document.querySelector('.ct-of')) return ':is(.av-acts, .acd-ac) [data-sub="advs:contract"]';   /* 2026-11-23 책 단순화: 계약 제안은 상세 안 단추 */ return '[data-ct="go"]:not([disabled])'; },
      area: g => rowOn(g.id) && document.querySelector('.ct-of') ? '.ct-of' : null,   // 5-73 (P-23): 덮개가 「제안하기」만 열어 두어 기간 · 수수료 · 월 보수 · 지원 한도를 고칠 수 없었음 → 계약 제안 칸 전체를 열어 둠
      hint: g => pop() === 'advs' && ctBack(g) ? '왼쪽 위의 「뒤로 가기」를 눌러 계약할 모험가를 골라 주세요' : pop() !== 'advs' || !document.querySelector('.ct-of') ? '「모험가」 명부에서 모험가를 고르고 「계약 제안」 단추를 눌러 보세요' : '기간 · 보수를 정하고 「제안하기」를 눌러 보세요',   // P-29: 「명부로」의 글 [임시 글] · 책이 닫혀 있을 때(남은 계약 칸이 화면 밖에 있어도)는 첫 글
      click: (g, el) => { const b = el.closest('.ct-of [data-ct="go"]'); if (b && !b.disabled) g.st = 1; },
      done: g => { const s = getS(), a = s.advs.find(x => x.id === g.id); return !a || !a.alive || !!a.contract || !!g.st || !!Gm.contractWhy(s, a); } },   // 5-73 (P-23): 계약이 맺어질 때만 끝나 거절되면 갇혔음 → 「제안하기」를 한 번 눌러 답(대화)을 들으면 끝(받든 고민하든) · 그 사람과 계약할 수 없게 되어도 끝
    board: { glow: g => { if (!g.st) { if (pop() === 'board') g.st = 1; else return '[data-pop="board"]'; } if (pop() !== 'board') return '[data-pop="board"]';
      if (g.st === 1 && !document.querySelector('.qb-bars')) g.st = 2;   // 5-56: 새 게시판에는 의뢰 배분 막대가 없음(결정 8-1) → 수수료 걸음으로   /* 135절 가-2 (K-42): 가리킬 막대가 없으면 무엇이 있든 넘김 */
      if (g.st === 2 && !document.querySelector(BOARD_FEE)) g.st = 3;   /* 135절 가-2: 가리킬 수수료 단추도 없으면 이 안내를 끝냄(갇히지 않음) */
      return g.st === 1 ? '.qb-bars' : g.st === 2 ? BOARD_FEE : null; },   // 잠긴 20% 칸은 눌리지 않으므로 열린 칸만 밝힘
      hint: g => !g.st ? '「의뢰」를 눌러 게시판을 열어 보세요' : g.st === 1 ? '의뢰 배분: 막대가 많을수록 그 등급 의뢰가 많이 붙어요 (눌러서 넘기기)' : document.querySelector('.pl-fee') ? '수수료: 높이면 길드의 몫이 늘고, 낮추면 모험가가 그 유형을 먼저 골라요 (눌러서 끝)' : '기본 수수료: 높으면 수입이 늘지만 돈이 급한 모험가는 잘 안 맡아요 (눌러서 끝)',   /* 135절 가-1 [임시 글] */
      click: (g, el) => { if (g.st === 1 && el.closest('.qb-bars')) g.st = 2; else if (g.st === 2 && el.closest('.mk5-fee, .pl-fee')) g.st = 3; }, done: g => g.st >= 3 },
    prep: { glow: g => pop() !== 'meals' ? '[data-pop="meals"]' : `[data-kpp="${CSS.escape(String(g.id))}:-1"]:not([disabled])`,   // 메뉴판 정리안: 그 요리 「준비 −」
      hint: g => pop() !== 'meals' ? '「음식」을 열어 메뉴판을 보세요' : '「준비」를 줄이면 남는 그릇이 줄어요 (− 를 눌러 보세요)',
      click: (g, el) => { if (el.closest('[data-kpp$=":-1"]')) g.st = 1; }, done: g => !!g.st || !document.querySelector('[data-pop="meals"]') },
    gq: { glow: () => pop() === 'req' ? '#bookSub [data-sub="order"]' : pop() === 'order' ? null : '[data-pop="req"]',   // 4차 10
      hint: () => '「리퀘스트」 → 「길드 의뢰」를 열어 보세요', done: () => pop() === 'order' },
    // 5-84 가 (결정 42-200): 점수 나누기 — 「모험가」(빨간 숫자) → 그 사람 → 「★ 점수 나누기」 → 점수 칸(고르는 것은 플레이어 · 「주 능력에 모두」도 열림) → 「이 사람이 가면」(눌러서 넘기기) → 「정하기」 → 리나의 맺음(fin)
    //   단계는 화면 상태로 정함(책을 닫거나 다른 쪽을 열면 그 자리에서 다시) · 「남겨 두고 닫기」는 안내를 거둠(다시 걸지 않음) · 남은 점수가 있어도 「정하기」를 누르면 끝
    pts: { glow: g => { const p = pop(), pg = document.querySelector('.pt-pg');
        if (p !== 'advs') return p && document.querySelector('#bookSub [data-sub="advs"]') ? '#bookSub [data-sub="advs"]' : '[data-pop="advs"]';   // 같은 장(선물하기)이면 오른쪽 책갈피 「명부」 · 다른 장 · 책이 닫힘이면 「모험가」(책이 열려 있으면 bookSel이 책갈피로)
        if (rowOn(g.id) && pg) { const st = ptSt(g); return st === 4 ? PT_ADD : st === 5 ? '.hg-est' : '[data-ptok]:not([disabled])'; }
        if (!rowOn(g.id)) return document.querySelector(INJ_BACK) ? INJ_BACK : `.ux-row[data-adv="${g.id}"]`;   // 옆 쪽(남의 경력 · 선물 · 점수)이 열려 있으면 「← 명부로」부터(P-29와 같은 길)
        return document.querySelector(':is(.av-acts, .acd-ac) [data-sub="advs:pts"]') ? ':is(.av-acts, .acd-ac) [data-sub="advs:pts"]' : document.querySelector(INJ_BACK) ? INJ_BACK : `.ux-row[data-adv="${g.id}"]`; },
      area: g => { if (pop() !== 'advs' || !rowOn(g.id) || !document.querySelector('.pt-pg')) return null; const st = ptSt(g); return st === 5 ? '.hg-est, [data-ptx]' : '.pt-rows, .pt-left, .pt-go'; },   // 점수 칸 전체를 열어 둠(P-23의 area와 같은 길) · 「남겨 두고 닫기」는 늘 눌림
      hint: g => { const p = pop(), a = getS().advs.find(x => x.id === g.id), nm = a ? a.name : '';
        if (p !== 'advs') return '「모험가」를 눌러 명부를 열어 보세요';
        if (rowOn(g.id) && document.querySelector('.pt-pg')) { const st = ptSt(g); return st === 4 ? '+를 눌러 점수를 줘 보세요' : st === 5 ? '점수를 주면 해낼 수 있는 의뢰가 달라져요 (눌러서 넘기기)' : (a && a.state !== 'town' ? '「정하기」를 눌러 주세요 — 원정 중이라 돌아오면 올라요' : '「정하기」를 눌러 주세요'); }
        if (!rowOn(g.id)) return document.querySelector(INJ_BACK) ? '왼쪽 위의 「뒤로 가기」를 눌러 주세요' : `${nm} 씨를 눌러 주세요`;
        return document.querySelector(':is(.av-acts, .acd-ac) [data-sub="advs:pts"]') ? '「★ 점수 나누기」를 눌러 주세요' : '왼쪽 위의 「뒤로 가기」를 눌러 주세요'; },   // [임시 글] 전부
      click: (g, el) => { if (el.closest('[data-ptx]')) g.x = 1; else if (el.closest('[data-ptok]:not([disabled])')) g.ok = 1; else if (el.closest('.hg-est') && ptSt(g) === 5) g.est = 1; },
      done: g => { const s = getS(), a = s.advs.find(x => x.id === g.id); return !a || !a.alive || !!g.x || !!g.ok || Math.floor(a.pts || 0) < (g.p0 || 1); },
      fin: g => { if (g.x) return; const s = getS(), a = s.advs.find(x => x.id === g.id); if (!a || !a.alive) return; root.UI.say(lines('PTS', 2), { urgent: true, front: true }); } },
    raid: { glow: () => pop() !== 'board' ? '[data-pop="board"]' : null, hint: () => '「의뢰」를 눌러 보세요 — 침공에 맞게 게시판을 채울 수 있어요', done: () => pop() === 'board' },   /* 107절 5 [임시 글] */
    plan: { glow: () => pop() !== 'board' ? '[data-pop="board"]' : null, hint: () => '「의뢰」를 눌러 보세요', done: () => pop() === 'board', fin: () => root.UI.say(lines('PLN', 2), { urgent: true, front: true }) },   /* 106절 4: 「의뢰」 단추를 가리킴 — 덮개 동안 시간이 섬(42-207 · sitHold) · 누를 곳이 없으면 덮개 없음(42-209 · sitNoT) [임시 글] */
    req2: { glow: () => { const s = getS(), r = req2Of(s); if (!r) return null; if (pop() !== 'req') return '[data-pop="req"]'; const card = `[data-rq="${r.id}"]`; if (!document.querySelector(card + '.on')) return card;
        if (Gm.reqPartyOf(s, r).length >= 2) return '[data-rqact="send"]:not([disabled])';
        const nomOk = s.gold >= 0 && [...document.querySelectorAll('[data-rqnom]:not(.no):not(.in)')].some(el => { const a = s.advs.find(z => z.id === +el.dataset.rqnom); return a && s.gold >= (Gm.scoutFee ? Gm.scoutFee(s, r, a) : 0); });   // 105절 덧붙임의 답 2 (42-209): 눌러서 나아갈 곳 — 지명이 돈으로 막히면 빛낼 곳이 없음
        return nomOk ? '[data-rqnom]:not(.no):not(.in)' : null; },
      hint: () => '리퀘스트 장에서 모험가 2명을 지명해 보내 주세요', done: () => !req2Of(getS()) }
  };
  /* ===== 171절 (결정 42-523) — V7 판에서만: 한 주(게임의 주)에 새 안내는 둘까지 =====
     안내 하나 = 대사 → 가리킴까지의 한 토막(「본 것」의 열쇠와 그 안내(guide)는 하나) · 제때 뜨는 것(걸음 T1 ~ T7 · 침공의 rt…)은 미루지 않고 수에만 넣음 · 바로 답하는 것(GW_NOW)도 미루지 않음
     그 밖(SIT · ptsTut · planTut · fortTip · advMenu)은 그 주에 둘이 찼으면 다음 주로 — 조건이 먼저 된 것이 먼저(due의 차례)
     이번 주에 꼭 뜰 침공의 토막(gwPend)은 자리를 미리 비워 둠 — 상황 안내가 먼저 떠서 셋이 되지 않게
     저장: s.tut.gw = { w 셈하는 주, k 그 주에 뜬 것, due [{ id, w 조건이 된 주 }] } */
  const GW_MAX = 2, GW_NOW = new Set(['FT0021', 'FT0017']);   // [출발값] 바로 답함: 첫 적자(비상금) · 첫 부상
  const gwOn = s => !!(s && s.tut && Gm.trainV7 && Gm.trainV7(s)), GW_SIT = id => /^FT/.test(id);
  function gwOf(s) { const t = s.tut, G = t.gw || (t.gw = { w: s.week, k: [], due: [] }); if (G.w !== s.week) { G.w = s.week; G.k = []; } return G; }
  function gwAdd(s, id) { if (!gwOn(s)) return; const G = gwOf(s); if (G.k.includes(id)) return; G.k.push(id);
    const j = G.due.findIndex(d => d.id === id), d = j >= 0 ? G.due.splice(j, 1)[0] : null; (T.gwLog = T.gwLog || []).push({ id, w: s.week, from: d ? d.w : s.week }); }
  function gwPend(s) {   // 이번 주에 저절로 뜰 침공의 토막 가운데 아직 뜨지 않은 수
    const v = Gm.raidView && s.raid ? Gm.raidView(s) : null, S = s.tut.seen || {}; if (!v || v.k !== 0) return 0; let n = 0;
    if (v.st === 'place' || v.st === 'live' || (v.at != null && s.week >= v.at)) return (S.rtD2 == null && S.rtD3 == null ? 1 : 0) + (S.rtE1 == null ? 1 : 0) + (S.rtE2 == null ? 1 : 0);
    if (v.st !== 'notice') return 0;
    if (S.rtA == null) n++;
    const c = S.rtC == null && Gm.raidOpView && v.at != null && s.week >= v.at - (rtCfg(s).opLead != null ? rtCfg(s).opLead : 4); if (c) n++;
    if (S.rtB == null && (v.scout || 0) >= 1 && (c || S.rtC === s.week)) n++;   // ㉰가 「침공」 쪽을 열면 ㉯도 곧 이어짐
    if (S.rtD1 == null && v.lines && v.lines.open) n++;
    return n; }
  function gwGo(s, id) {   // 지금 떠도 되는가(되면 그 주의 수에 넣음) — 안 되면 차례(due)에 적어 둠
    if (!gwOn(s)) return true; if (GW_NOW.has(id)) { gwAdd(s, id); return true; }
    const G = gwOf(s); let i = G.due.findIndex(d => d.id === id); if (i < 0) i = G.due.push({ id, w: s.week }) - 1;
    const ahead = G.due.slice(0, i).filter(d => d.w < s.week && !(GW_SIT(d.id) && s.tut.sitW === s.week)).length;   // 앞에 밀려 온 것의 자리(상황 안내 SIT는 주가 바뀔 때만 뜨므로 그 뒤에는 자리를 잡아 두지 않음)
    if (G.k.length + gwPend(s) + ahead >= GW_MAX) return false; gwAdd(s, id); return true; }
  T.gwGo = id => gwGo(getS(), id);
  function gwDue(s) {   // 주가 바뀔 때(대화 · 침공이 가로막아도): 조건이 된 상황 안내를 차례에 적고 · 조건이 사라진 것은 뺌 → 지금 조건이 되는 것들
    const t = s.tut, G = gwOf(s), ok = SIT.filter(([id, test]) => { if (t.seen[id] != null || SIT_OFF.has(id)) return false; try { return !!test(s); } catch (e) { return false; } });
    G.due = G.due.filter(d => t.seen[d.id] == null && (GW_SIT(d.id) ? ok.some(x => x[0] === d.id) : d.id !== 'ptsTut' || s.advs.some(a => a.alive && Math.floor(a.pts || 0) > 0)));
    for (const x of ok) if (!GW_NOW.has(x[0]) && !G.due.some(d => d.id === x[0])) G.due.push({ id: x[0], w: s.week });
    return ok; }
  function gwSit(s) {   // 그 가운데 차례가 앞선 것 하나
    const G = gwOf(s), ok = gwDue(s), at = id => GW_NOW.has(id) ? -1 : G.due.findIndex(d => d.id === id);
    return ok.sort((a, b) => at(a[0]) - at(b[0])).find(x => gwGo(s, x[0])) || null; }
  function situational() {
    const s = getS(), t = s.tut;
    if (blockedNow() || t.guide || t.sitSel) return false;   // 105절 덧붙임: 가로막는 것 · 다른 안내가 있으면 「본 것」으로 적지 않고 다음 주에 다시 봄
    const one = gwOn(s) ? gwSit(s) : null; if (gwOn(s) && !one) return false;   /* 171절 */
    for (const [id, test, fx, sel, who] of one ? [one] : SIT) {
      if (t.seen[id] != null || SIT_OFF.has(id)) continue;   // 튜-화-E: 끈 안내는 건너뜀(본 것으로 적지 않음)
      let ok = false; try { ok = test(s); } catch (e) { ok = false; }
      if (!ok) continue;
      t.seen[id] = s.week; t.cur = who ? who(s) : null;
      if (fx) { fx(s); root.UI.hud(); }
      say(id, 1, () => { const who_ = t.cur; t.cur = null; if (sel && sel.startsWith('g:')) { t.guide = { k: sel.slice(2), id: who_ }; if (sel === 'g:upgDesk' && root.UI && root.UI.open) upgT0 = clock, setTimeout(() => { if (t.guide && t.guide.k === 'upgDesk' && root.UI.popupName() !== 'fac') root.UI.open('fac'); }, 0); }   /* 154절 나 (42-483): 뒤에 대사가 남아 있어도 · 다른 쪽(9주 월말의 장부 등)이 열려 있어도 바로 「시설」로(전에는 150ms 뒤 대사가 남아 있으면 열지 않았음 — 그 사이 「방어선」 한마디(fortTip)가 끼어 9주에 책이 열리지 않았음 · 10-57 「7」) — 남은 대사는 책을 닫을 때까지 기다림(T.holdDlg) */   /* 140절 (시험 손이 9주에 멈춘 까닭): 대사가 남아 있으면 책을 열지 않고 「시설」 단추의 빛으로 둠 — */ /* 139절 10 (VN-34): 대사가 끝나면 책을 바로 「시설」로 — 「업그레이드」만 가리킴(첫 걸음 「시설」을 없앰 · 말풍선이 책에 가리지 않게 대사 뒤에 엶) */ else if (sel) { t.sitSel = sel; glow(sel); } if (id === 'FT0007') t.ph = 'upg'; });   // g: = 여러 단계 안내 (GUIDE)   // 2026-11-23 2차 1번 C안: 10초 빛남 → 그 버튼을 누를 때까지 암전 + 빛남
      return true;
    }
    return false;
  }

  // ---------- 2026-12-07 튜토리얼 두 묶음의 화면 (튜-화-A ~ E · 결정 42-91 ~ 42-111 · 명세 「튜토리얼 두 묶음」 4장 · 유키 5-58) ----------
  //   차례는 규칙(s.tutR · game_core.js 80절)이 쥠: 걸음 T1 ~ T7과 「끝」을 열고 닫음 · 전사 · 첫 의뢰 · 둘째 모험가 · 향신료 · 100G · 리퀘스트 둘도 규칙이 넣음
  //   화면은 열린 걸음(s.tutR.cur)을 읽어 대사 · 누를 곳 · 안내 글을 보이고, 걸음이 열린 동안 시간을 멈춤(첫 원정 동안만 흐름 · 2배속)
  //   s.tut = { on, v2: true, base(튜토리얼이 끝나 맺음말까지 마침), seen, ph(그 걸음 안의 기다림 — WAIT의 열쇠 · 'g' = 여러 단계 안내), guide … } — 옛 저장(v2 없음)은 아래의 옛 길 그대로
  // 튜-화-C: 새로 고른 줄(튜토리얼_다시_짜기 10장 10-1 · 10-2 · 10-3 — 글자 그대로 · 표정 [임시]). data/tutorial.csv의 FT0006은 아직 옛 여덟 줄 — 자료를 가르는 일은 규칙 줄에 부탁함(5-58: data/는 고치지 않음)
  const V2L = {
    'FT0006:1': [{ name: '리나', face: 'surprised', text: '마스터! 청소하다가 선반 뒤에서 금화 주머니를 찾았어요! 100G예요.' }, { name: '리나', face: 'smile', text: '이걸로 집무실을 지어요. 집무실이 있어야 마을의 부탁을 받을 수 있거든요.' }],
    'FT0006:2': [{ name: '리나', face: 'surprised', text: '마스터, 마을에서 리퀘스트가 들어왔어요! 밤마다 들개 떼가 짖어서 잠을 못 잔대요.' }, { name: '리나', face: 'smile', text: '리퀘스트는 모험가를 직접 골라 보내요. 리퀘스트 장에서 갈 모험가를 골라 보세요.' }],
    'FT0006:3': [{ name: '리나', face: 'smile', text: '잘하셨어요, 마스터. 이제 길드가 제법 길드 같네요. 다음에 할 일은 왼쪽 위 목표 안내판에 적어 둘게요!' }],
    'T1END:1': [{ name: '{전사}', face: 'smile', text: '다녀왔습니다! 생각보다 할 만하던데요.' }, { name: '리나', face: 'laugh', text: '해냈네요! 우리 길드의 첫 수입이에요, 마스터.' }],   // 83절: 10-5 (결정 42-127)
    'PASS:1': [{ name: '리나', face: 'smile', text: '이번 달이 어떻게 굴러갔는지 볼까요? 월말까지 시간을 넘길게요.' }]   // 83절 바 [임시 글]
  };
  WAIT.g = {};   // 여러 단계 안내(GUIDE)가 도는 동안의 자리 — 어두운 덮개를 씀
  const isV2 = s => !!(s && s.tut && s.tut.v2 && !s.tut.base);
  const V = { s: null, k: null, busy: false, last: null };   // 화면에만(저장하지 않음): 지금 보이는 걸음 · 걸음을 열고 닫는 장면이 도는 중
  const V_TW = { T1: 0, T2: 1, T3: 2, T4: 4, T5: 4, T6: 5, T7: 6 }, V_K = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];   // 규칙의 TUT_W · TUT_K와 같음(목표 칸의 아랫줄을 고르는 데만 씀)
  const V_GOAL = ['첫 의뢰 보내기', '테이블 놓기', '첫 요리 만들기', '첫 장부 보기', '집무실 짓기', '리퀘스트 보내기', '두 명 보내기'];   // 튜-화-D (10-4)
  const vAway = (s, id) => { const a = s.advs.find(x => x.id === id); return !a || !a.alive || a.state !== 'town' || s.active.some(x => (x.party || []).includes(id)); };
  function vSync(s, t) { const R = s.tutR; t.wid = R.wid; t.aid = R.aid; t.qid = R.qid; t.rid = R.r6; }   // 옛 WAIT · 대사가 읽는 이름을 규칙의 것으로
  function vGate(s) {   // 5-61: 걸음을 연 모험가(전사 · 둘째)가 로비 문 밖에서 기다리는 중이면 true — 15초(실제)를 넘기면 더 기다리지 않음
    const D = root.Director, R = s.tutR; if (!D || !D.actors) return false;
    const TDs = Gm.TD && Gm.TD(s), DO = TDs && root.GAME_DATA && GAME_DATA.lobbyMap ? GAME_DATA.lobbyMap.doorOut : null;   // 5-78 원정의 시계 판: 문 밖에서 들어오는 걸음(규칙의 돌아옴 첫 단계)이 끝날 때까지
    const off = [R.wid, R.aid].some(id => { if (id == null) return false; if (TDs) { const L = Gm.lobbyOf(s, id); return !!(L && L.ph === 'walk' && DO && L.from[0] === DO[0] && L.from[1] === DO[1]); } const ac = D.actors.get(id); return !!(ac && ac.off); }); if (!off) return false;
    const now = performance.now(); if (V.gw == null) V.gw = now; return now - V.gw < 15000;
  }
  // ---------- 83절 (계산기 · 결정 42-128 ~ 42-136): 이어서 여는 판(s.tutR.seq) — 걸음이 끝나면 대사 → 완료 창 → 확인 → 1.5초 → Gm.tutAck → 다음 걸음 · T7 뒤 월말로 넘김 → T4 → 맺음말 ----------
  const isSeq = s => !!(s && s.tutR && s.tutR.seq);
  const SEQ_GOAL = { T1: [1, 1, '첫 의뢰 보내기'], T2: [1, 2, '테이블 놓기'], T3: [1, 3, '첫 요리 만들기'], T5: [2, 1, '집무실 짓기'], T6: [2, 2, '리퀘스트 보내기'], T7: [2, 3, '두 명 보내기'], T4: [0, 0, '첫 장부 보기'] };   // [임시 글] 머리 「튜토리얼 1 · n / 3」 · 「튜토리얼 2 · n / 3」 · 「튜토리얼 · 마무리」
  const SEQ_K = () => Gm.TUT_SEQ || ['T1', 'T2', 'T3', 'T5', 'T6', 'T7', 'T4'];
  const SEQ_GAP = 1.5;   // 창을 닫은 뒤 다음 걸음까지의 텀 [임시] (83절 다 ④)
  function rewLines(rw) { const L = []; if (rw && rw.gold) L.push(gotLine(`금화 ${rw.gold}G`)); if (rw && rw.gift && rw.gift.n) { const G = (root.GAME_DATA && root.GAME_DATA.content && (root.GAME_DATA.content.gifts || root.GAME_DATA.content.items || []).find(x => x.id === rw.gift.id)) || {}; L.push(gotLine(`${G.name || '꿀 과자'} ${rw.gift.n}개`)); } return L; }
  function awaySeq() {   // T6 · T7: 보낸 뒤 원정 동안만 시간이 흐름 — 2배속(T1의 법)
    const t = getS().tut; t.ph = 'away'; unglow(); hint(null);
    if (t.awaySp == null) { t.awaySp = wantSp(t); t.sp = Math.max(2, t.awaySp); }
    hold(false); if (bookOpen()) later = () => {};   // 리퀘스트 장이 열린 채면 「책을 닫으면 이어서 진행돼요」 + 닫기를 밝힘 — 닫으면 시간이 흐름
  }
  function vAck(k) {   // 규칙에 「닫았다」(T7은 그 뒤 월말로 넘김)
    const s2 = getS(); V.fin = null; Gm.tutAck(s2, k); root.UI.hud();
    if (k !== 'T4' && H.save) H.save();   // 5-66 (결정 42-149): 걸음 완료 창의 「확인」(= tutAck) 때 고른 칸에 저장 — T4(장부)는 「월말로 넘김」 뒤의 저장이 있으므로 겹치지 않음 · 불러오면 vUpdate가 다음 걸음부터(T7 뒤는 vIdleSeq가 넘김을 다시)
    if (k === 'T7') { s2.tut.req2Done = true; vPass(); return; }
    V.busy = false;
  }
  function vWin(k, then) {   // 완료 창 → 확인 → (then 또는) 1.5초 → vAck
    const s = getS(), R = s.tutR, G = SEQ_GOAL[k] || [0, 0, k];
    T.win({ head: '튜토리얼 완료!', name: G[2], lines: rewLines(R.rew && R.rew[k]) }, () => then ? then() : after(SEQ_GAP, () => vAck(k)));
  }
  // ---------- 5-83 나 (개발 101절 · 결정 42-194 ~ 42-197 · P-30 · N-15): 튜토리얼 모험가가 문을 열고 들어오는 장면 ----------
  //   규칙: 「아직 문 밖」 표(a.tutIn) · 길(Gm.tutEnter) · 「다 들어옴」(Gm.tutEnter(s, id, true)) / 화면: 벽시계로 걸음 · 걷는 동안 다른 곳을 누르지 못함
  let walkEl = null;
  function walkBlock(on) {
    if (!walkEl) { walkEl = document.createElement('div'); walkEl.id = 'tutWalk'; walkEl.style.cssText = 'position:absolute;left:0;top:0;width:1920px;height:1080px;z-index:59;cursor:wait;background:transparent';
      walkEl.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); if (hintEl) { hintEl.classList.remove('shake'); void hintEl.offsetWidth; hintEl.classList.add('shake'); } }, true); }
    if (on) { if (!walkEl.isConnected) layer().appendChild(walkEl); walkEl.style.display = 'block'; } else if (walkEl) walkEl.style.display = 'none';
  }
  const inNow = id => { const a = advOf(id); return !!(a && a.tutIn && a.alive && a.state === 'town'); };
  function enterScene(aid, then) {   // 문 밖 → 문 안 → 접수대 앞(규칙의 길 · 1배속의 초) → 「다 들어옴」 → then
    const s = getS(), D = root.Director, path = inNow(aid) && Gm.tutEnter ? Gm.tutEnter(s, aid) : null;
    const fin = () => { V.walk = null; walkBlock(false); hint(null); const s2 = getS(); if (inNow(aid)) Gm.tutEnter(s2, aid, true); root.UI.hud(); if (then) then(); };
    if (!path || !D || !D.tutWalk) { fin(); return; }
    V.walk = aid; walkBlock(true); hint(advName(aid) ? `${advName(aid)} 씨가 들어오고 있어요` : '누군가 들어오고 있어요');   // [임시 글]
    D.tutWalk(s, aid, path, () => after(0.4, fin));
  }
  function vT2Win() {   // 둘째 모험가(42-195 · 유키 19:06 ②): 완료 창 → 확인 → 문으로 들어옴 → FT0005 3 · 4줄 → 이름 짓기 → 1.5초 → tutAck(+ 저장)
    const t = getS().tut;
    vWin('T2', () => enterScene(t.aid, () => { t.cur = t.aid; root.UI.say(lines('FT0005', 1).slice(2).concat([{ fn: () => {
      t.cur = null; const a = advOf(t.aid), D = root.Director;
      const ack = () => after(SEQ_GAP, () => { if (D && D.tutSettle && !(Gm.TD && Gm.TD(getS()))) D.tutSettle(t.aid); vAck('T2'); });
      if (root.UI.nameAsk && a) root.UI.nameAsk(a, ack); else ack();
    } }])); }));
  }
  function vDoneSeq(k) {   // 규칙이 걸음을 닫음 → 닫는 대사(있으면) → 완료 창
    const s = getS(), t = s.tut; vSync(s, t); V.fin = k; V.busy = true; t.ph = 'talk'; t.guide = null; unglow(); hint(null);   // 5-83 나: 규칙이 이 프레임에 들인 둘째(R.aid)를 먼저 읽음(전에는 다음 프레임에 읽어 이름 짓기만 맞았음)
    hold(true); if (t.awaySp != null) { t.sp = t.awaySp; t.awaySp = null; }   // 원정 동안의 2배속을 거둠 (멈추기 전의 배속으로)
    const win = () => vWin(k);
    if (k === 'T1') { V.gw = null; const go = () => { if (vGate(getS())) { after(0.3, go); return; } after(SEQ_GAP, () => say('T1END', 1, win)); }; go(); }   // 10-5 — 「전사가 로비에 들어온 뒤」: 유키 5-61의 vGate(문 밖에서 기다리는 중 · 15초까지)가 풀린 뒤 + 1.5초 [임시]
    else if (k === 'T2' && inNow(t.aid)) after(SEQ_GAP, () => root.UI.say(lines('FT0005', 1).slice(0, 2).concat([{ fn: vT2Win }])));   // 5-83 나: FT0005 1 · 2줄(전사) → 완료 창 → 들어옴 → 3 · 4줄 → 이름 짓기 → tutAck
    else if (k === 'T2') after(SEQ_GAP, () => { t.cur = t.aid; say('FT0005', 1, () => { t.cur = null; const a = s.advs.find(x => x.id === t.aid); if (root.UI.nameAsk && a) root.UI.nameAsk(a, win); else win(); }); });   // 둘째 모험가 소개 → 이름 짓기 (101절 앞의 저장 — 표 없음)
    else if (k === 'T3') after(1, () => whenClosed(() => say('FT0009', 1, win)));
    else if (k === 'T6' || k === 'T7') { const go = () => { if (root.UI.dlgBusy() || bookOpen() || (root.UI.winUp && root.UI.winUp())) { after(0.1, go); return; } win(); }; after(0.5, go); }   // 리퀘스트의 완료 카드(대화)가 닫힌 뒤 [임시 — 카드가 대화가 아니면 유키가 맞춤]
    else whenClosed(win);   // T5(FT0013은 걸음 안에서) · T4 — 209절 바-7 (VN-54 · 42-660): 「닫기」를 밝힘 → 책을 닫음 → 완료 창
  }
  function vPass() {   // 83절 바: 리나 한 줄 → 규칙의 「월말로 넘김」(연출 없이 바로) → 규칙이 T4를 엶
    const s = getS(), t = s.tut; V.busy = true; t.ph = 'talk'; hold(true);
    say('PASS', 1, () => {
      const r = act(() => Gm.tutPass(getS())); V.pass = r; getS().tut.pass = r;   // 돌려받은 값 { from, week, weeks, gold, done, earn } — 넘어가는 연출(유키)이 씀
      root.UI.hud(); if (H.save) H.save(); V.busy = false;
    });
  }
  function vIdleSeq(s, t) {   // 걸음이 열려 있지 않고 장면도 없을 때: 불러온 판의 창 · 넘김을 다시 · 다음 걸음이 열릴 수 없으면(사람이 로비에 없음) 시간을 흘림
    const R = s.tutR; if (R.cur || V.busy || R.end || T.winOn) return;
    const K = SEQ_K(), k = [...K].reverse().find(x => R.done[x] != null && !(R.ack && R.ack[x]));
    if (k) { V.fin = k; V.busy = true; hold(true); if (k === 'T2' && R.aid != null) vT2Win(); else vWin(k); return; }   // 5-83 나: 둘째는 완료 창부터 — 아직 문 밖이면 들어옴 → 3 · 4줄 → 이름 짓기 → tutAck (이미 들어와 있으면 걸음만 건너뜀)
    if (R.done.T7 != null && !R.pass && !R.passing) { vPass(); return; }
    if (t.pause) hold(false);
  }
  function vGoalSeq(s, t, W) {   // 83절 마: 「튜토리얼 1 · n / 3」 · 「튜토리얼 2 · n / 3」 · 「튜토리얼 · 마무리」 — 아랫줄의 「한 주가 지나면」 · 「월말에」는 쓰지 않음
    const box = document.querySelector('#goalBox'); if (!box) return;
    const R = s.tutR, K = SEQ_K(), k0 = R.cur || V.fin || (V.busy && V.last) || K.find(x => R.done[x] == null) || 'T4', G = SEQ_GOAL[k0] || [0, 0, ''], busy = root.UI.dlgBusy && root.UI.dlgBusy();
    let d = '';
    if (R.cur && !V.fin) {
      const GG = t.guide && GUIDE[t.guide.k];
      d = (!busy && later && bookOpen() && !vFx() ? '책을 닫으면 이어서 진행돼요' : '') || (!busy && GG && GG.hint(t.guide)) || (!busy && W && W.hint && W.hint()) || '';
      if (!d && t.ph === 'away') { const who = [R.wid, R.aid].find(id => id != null && vAway(s, id)); d = `${t.awaySp != null || (k0 === 'T1' && getS().tut.awaySp) ? '▶▶ 2배속 · ' : ''}${who != null ? advName(who) + ' 씨가 돌아오면 이어서 진행돼요' : '원정에서 돌아올 때까지 지켜봐 주세요'}`; }
    } else if (R.end && bookOpen() && !busy) d = '책을 닫으면 이어서 진행돼요';
    else if (!R.cur && !V.busy && !T.winOn) { const who = (k0 === 'T2' || k0 === 'T3') ? (vAway(s, R.wid) ? R.wid : null) : (k0 === 'T6' || k0 === 'T7') ? [R.wid, R.aid].find(id => id != null && vAway(s, id)) : null; if (who != null) d = `${advName(who)} 씨가 돌아오면 이어서 진행돼요`; }
    if (!d) d = '리나의 이야기를 들어 주세요';
    const head = G[0] ? `튜토리얼 ${G[0]} · ${G[1]} / 3` : '튜토리얼 · 마무리', bar = G[0] ? (G[1] - 1) / 3 : (R.end ? 1 : 0.5);
    const key = 'seq|' + k0 + '|' + d; if (key === goalKey && box.classList.contains('tut')) return; goalKey = key;
    box.classList.add('tut');
    box.innerHTML = `<div class="goal-k">${head}</div><div class="goal-t">${G[2]}</div><div class="goal-b"><i style="width:${Math.round(bar * 100)}%"></i></div><div class="goal-d new">${d}</div>`;
  }
  function vFin() { const t = getS().tut; t.ph = null; t.guide = null; unglow(); hint(null); hold(false); V.busy = false; }
  function vOpen(k) {   // 규칙이 걸음을 엶 → 대사 → 누를 곳
    const s = getS(), t = s.tut, R = s.tutR; V.busy = true; V.last = k; t.guide = null; t.ph = 'talk'; later = null;
    if (k === 'T1') {
      if (R.went1 || vAway(s, R.wid)) { t.ph = 'away'; hold(false); awayStart(); return; }   // 불러온 판 · 이미 떠난 첫 원정: 돌아올 때까지 지켜봄
      hold(true);
      if (inNow(R.wid)) { say('FT0001', 1, () => enterScene(R.wid, () => say('FT0002', 1, () => { t.ph = 'board'; }))); return; }   // 5-83 나: FT0001 넷째 줄(「누가 문을 두드리는데요?」) 뒤 문으로 들어옴 → 「다 들어옴」 → FT0002
      { const D = root.Director, a = s.advs.find(x => x.id === R.wid); if (D && a && D.actors && D.actors.has(a.id)) { const st0 = a.state; a.state = 'away'; D.reset(s); a.state = st0; } }   // 새 게임: 규칙이 미리 들인 전사를 로비에서 빼 두었다가 FT0001 뒤에 문으로 들임 (그림만 · 규칙의 값은 그대로)
      say('FT0001', 1, () => { act(() => 0); after(2.5, () => say('FT0002', 1, () => { t.ph = 'board'; })); });
      return;
    }
    hold(true);
    const open = {
      T2: () => isSeq(s) ? root.UI.say(lines('FT0004', 1).slice(1).concat([{ fn: () => { unlock('fac'); t.ph = 'table'; } }])) : say('FT0004', 1, () => { unlock('fac'); t.ph = 'table'; }),   // 83절 사: 이어서 여는 판은 둘째 줄부터 [임시] (첫 줄 「다녀왔습니다!」가 T1의 두 줄과 겹침)
      T3: () => say('FT0008', 1, () => { unlock('meals'); t.ph = 'meals'; }),
      T4: () => say('FT0010', 1, () => { unlock('mgmt'); t.guide = { k: 'ledger' }; t.ph = 'g'; }),
      T5: () => say('FT0006', 1, () => { if (isSeq(s)) T.win({ head: '받았습니다', lines: [gotLine('금화 100G')] }, () => { t.ph = 'office'; }); else t.ph = 'office'; }),   // 83절 라: 금화 주머니의 대사 뒤 받는 창 (머리글 [임시 글])
      T6: () => say('FT0006', 2, () => { unlock('req'); t.ph = 'nom'; }),
      T7: () => root.UI.say(REQ2L.concat([{ fn: () => { unlock('req'); t.guide = { k: 'req2' }; t.ph = 'g'; } }]))   /* 133절 나-2 (VN-6): 두 명짜리의 까닭을 리나가 먼저 [임시 글] */
    }[k];
    if (open) whenClosed(open);
  }
  function vDone(k) {   // 규칙이 걸음을 닫음 → 닫는 장면(있으면) → 시간이 다시 흐름
    const s = getS(), t = s.tut; vSync(s, t);
    if (k === 'T1') { if (t.awaySp && H.setSpeed) { H.setSpeed(t.awaySp); t.awaySp = null; } vFin(); return; }
    if (k === 'T2') { t.ph = 'talk'; unglow(); hint(null); after(1.5, () => enterScene(t.aid, () => { t.cur = t.aid; say('FT0005', 1, () => { t.cur = null; const a = s.advs.find(x => x.id === t.aid); if (root.UI.nameAsk && a) root.UI.nameAsk(a, vFin); else vFin(); }); })); return; }   // 둘째 모험가는 규칙이 들임(테이블이 놓인 때) → (5-83 나: 문으로 들어옴) → 소개 → 이름 짓기
    if (k === 'T3') { t.ph = 'talk'; unglow(); hint(null); after(1, () => whenClosed(() => say('FT0009', 1, vFin))); return; }
    if (k === 'T7') t.req2Done = true;
    vFin();
  }
  function vEnd(s, t) {   // 「끝」(규칙 — 둘째 월말): 장부를 닫으면 맺음말 한 줄(10-3) → 목표 칸이 평소 목표로 · 마을이 열림
    if (t.endSaid || root.UI.dlgBusy() || bookOpen()) return;
    t.endSaid = true; hold(false);
    say('FT0006', 3, () => { t.base = true; t.ph = null; t.guide = null; t.req2Done = true; t.seen.FT0010 = t.seen.FT0010 != null ? t.seen.FT0010 : s.week; t.seen.FT0013 = t.seen.FT0013 != null ? t.seen.FT0013 : s.week; unglow(); hint(null); unlock('town'); if (root.UI.goalShow) root.UI.goalShow(); });   // 튜-화-E: 장부 · 수수료 안내는 걸음 T4 · T5가 했으므로 끝난 뒤에 다시 걸지 않음
  }
  function vWeek(s, t) {   // 튜-화-E: 두 달 동안에도 첫 적자(FT0021)는 뜸 — 걸음이 열려 있지 않을 때만 · 장부 걸음(T4) 앞이면 장부 안내는 생략(명세 6장 3)
    const R = s.tutR; if (!R || R.end || R.cur || V.busy || root.UI.dlgBusy() || t.seen.FT0021 != null || !(s.gold < 0)) return;
    gwAdd(s, 'FT0021'); t.seen.FT0021 = s.week; s.gold += 50; s.month.other = (s.month.other || 0) + 50; Gm.log(s, '리나가 비상금 50G를 금고에 넣었습니다. (한 번만)', 'sys'); root.UI.hud();   // SIT의 FT0021 줄과 같은 일
    say('FT0021', 1, () => { if (R.done.T4 != null) { t.guide = { k: 'ledger' }; t.ph = 'g'; } });
  }
  const vFx = () => !!(root.UI.fxBusy && root.UI.fxBusy() && ['meals', 'req'].includes(pop()));   // 요리 · 수락 도장의 연출은 그 장에서만 기다림 — 연출 중에 책을 닫으면 요리의 연출 값(kAnim)이 남아 다른 장의 「책을 닫으면」까지 막던 것(재는 손의 판 · 5주 집무실)
  function vGoal(s, t, W) {   // 튜-화-D (42-108 · 10-4): 「튜토리얼 · 첫 달 n / 4」 · 「튜토리얼 · 둘째 달 n / 3」
    const box = document.querySelector('#goalBox'); if (!box) return;
    const R = s.tutR, k0 = R.cur || (V.busy && V.last) || V_K.find(x => R.done[x] == null) || null, i = k0 ? V_K.indexOf(k0) : V_K.length - 1, busy = root.UI.dlgBusy && root.UI.dlgBusy();
    let d;
    if (R.cur || V.busy || R.end) {   // 걸음이 열려 있음: 지금 할 일
      const G = t.guide && GUIDE[t.guide.k];
      d = (!busy && (later || R.end) && bookOpen() && !vFx() ? '책을 닫으면 이어서 진행돼요' : '') || (!busy && G && G.hint(t.guide)) || (!busy && W && W.hint && W.hint())
        || (t.ph === 'away' ? (t.awaySp ? '▶▶ 2배속 · 원정에서 돌아올 때까지 지켜봐 주세요' : '원정에서 돌아올 때까지 지켜봐 주세요') : '리나의 이야기를 들어 주세요');
    } else if (!k0 || k0 === 'T4') d = s.week < (k0 ? 3 : 7) ? '한 주가 지나면 이어서 진행돼요' : '월말에 이어서 진행돼요';   // 걸음이 없는 주(4주 · 8주)는 월말을 기다림
    else {
      const p = V_K[V_K.indexOf(k0) - 1], w0 = p && R.done[p] != null ? Math.max(V_TW[k0], R.done[p] + (V_TW[k0] === V_TW[p] ? 0 : 1)) : V_TW[k0];
      const out = s.week < w0 ? null : (k0 === 'T2' || k0 === 'T3') ? (vAway(s, R.wid) ? R.wid : null) : (k0 === 'T6' || k0 === 'T7') ? (vAway(s, R.wid) ? R.wid : vAway(s, R.aid) ? R.aid : null) : null;
      d = s.week < w0 ? '한 주가 지나면 이어서 진행돼요' : out != null ? `${advName(out)} 씨가 돌아오면 이어서 진행돼요` : '리나의 이야기를 들어 주세요';   // 42-99: 그 모험가가 아직 원정 중
    }
    const head = i < 4 ? `튜토리얼 · 첫 달 ${i + 1} / 4` : `튜토리얼 · 둘째 달 ${i - 3} / 3`, bar = i < 4 ? i / 4 : (i - 4) / 3;
    const key = 'v2|' + i + '|' + d; if (key === goalKey && box.classList.contains('tut')) return; goalKey = key;
    box.classList.add('tut');
    box.innerHTML = `<div class="goal-k">${head}</div><div class="goal-t">${V_GOAL[i]}</div><div class="goal-b"><i style="width:${Math.round(bar * 100)}%"></i></div><div class="goal-d new">${d}</div>`;
  }
  function vUpdate(s, t) {
    const R = s.tutR;
    if (V.s !== s) { V.s = s; V.k = null; V.open = null; V.busy = false; V.walk = null; walkBlock(false); timers = []; later = null; unglow(); hint(null); if (!R.cur && t.pause) { t.pause = false; t.resume = true; } }   // 새 게임 · 불러오기: 걸음이 열려 있으면 그 걸음을 처음부터 다시 보임
    vSync(s, t); if (R.cur && gwOn(s) && gwOf(s).step !== R.cur) { t.gw.step = R.cur; gwAdd(s, R.cur); }   /* 171절: 걸음은 열린 주에만 셈(다음 주까지 이어져도 하나) */
    const W0 = WAIT[t.ph];
    if (R.end) { vEnd(s, t); (isSeq(s) ? vGoalSeq : vGoal)(s, t, W0);
      if (endBook(s) && bookOpen() && !root.UI.dlgBusy() && !(root.UI.winUp && root.UI.winUp())) { hint('책을 닫으면 이어서 진행돼요'); const cs = '#bookRibbon, #popClose'; if (glowSel !== cs) glow(cs); else paintGlow(); return; }   // 206절 나 (VN-54): 다른 걸음과 같은 「닫기를 밝힘」 — 전에는 장부가 열린 채 밝은 곳도 글도 없었음
      if (!root.UI.dlgBusy() && glowSel) unglow(); hint(null); return; }
    const D = root.Director, B = root.Lobby && root.Lobby.Board, pre = R.cur === 'T2' && D ? D.snap(s) : null;
    Gm.tutCheck(s);   // 튜-규-C: 시간이 멈춘 동안은 박자가 돌지 않으므로 화면이 프레임마다 봄
    if (pre && R.cur !== 'T2' && B) D.onWeek(pre, s, B);   // 테이블이 놓여 규칙이 둘째 모험가를 들임 → 문으로 들어오고 리나가 맞음
    if (R.cur !== V.k) { const was = V.k; V.k = R.cur; if (was) (isSeq(s) && R.done[was] != null ? vDoneSeq(was) : vDone(was)); V.open = R.cur || null; V.gw = null; }
    if (V.open && !vGate(s)) { const k = V.open; V.open = null; vOpen(k); }   // 5-61: 돌아온 모험가가 문 밖에서 기다리는 동안(미니뷰가 아직 「…중」)은 그 걸음의 대사(FT0004 「다녀왔습니다!」 등)를 미룸
    if (isSeq(s)) vIdleSeq(s, t);
    (isSeq(s) ? vGoalSeq : vGoal)(s, t, WAIT[t.ph]);
    if (t.pause && H.getSpeed && H.getSpeed() > 0 && !root.UI.popupName()) { t.sp = H.getSpeed(); H.setSpeed(0); }   // 걸음이 열린 동안 시간 멈춤 (그동안 누른 배속은 기억)
    if (!t.pause && t.resume && !root.UI.popupName() && !clkHeld() && H.getSpeed) { if (H.getSpeed() === 0) H.setSpeed(wantSp(t)); t.resume = false; }
    if (V.walk != null) { if (glowSel) unglow(); hint(advName(V.walk) ? `${advName(V.walk)} 씨가 들어오고 있어요` : '누군가 들어오고 있어요'); return; }   // 5-83 나: 걷는 몇 초 [임시 글]
    if (later && bookOpen() && !root.UI.dlgBusy() && vFx()) { hint(null); if (glowSel) unglow(); return; }   // 요리 완성 · 수락 도장 연출 뒤에 닫기 안내
    if (later && bookOpen() && !root.UI.dlgBusy()) { hint('책을 닫으면 이어서 진행돼요'); const cs = '#bookRibbon, #popClose'; if (glowSel !== cs) glow(cs); else paintGlow(); return; }
    if (root.UI.dlgBusy() || (root.UI.winUp && root.UI.winUp())) { hint(null); if (glowSel) unglow(); return; }   /* 149절 다 (42-471): 가로막는 창(WIN_UP)이 떠 있는 동안은 튜토리얼의 가리킴도 기다림 */
    if (t.guide) {   // 여러 단계 안내: 장부(T4 · 첫 적자) · 수수료(T5) · 두 명(T7)
      const G = GUIDE[t.guide.k];
      if (!G || G.done(t.guide)) { const gk = t.guide.k; t.guide = null; t.ph = null; unglow(); hint(null); if (gk === 'ledger' && R.cur === 'T4') Gm.tutDone(s, 'T4'); else if (gk === 'board' && R.cur === 'T5') Gm.tutDone(s, 'T5'); else if (gk === 'req2' && R.cur === 'T7' && isSeq(s)) awaySeq(); return; }   // 83절: 두 명을 보낸 뒤 — 원정 동안 시간이 흐름
      const sel = G.glow(t.guide); if (bookMiss('v:' + t.guide.k, sel)) { if (glowSel) unglow(); hint(null); return; }   /* 156절 나 */
      if (sel !== glowSel) glow(sel); else paintGlow(); hint(G.hint(t.guide)); return;
    }
    const W = WAIT[t.ph]; if (!W || t.ph === 'g') { hint(null); if (glowSel) unglow(); return; }
    const sel = W.glow ? W.glow() : null;
    if (bookMiss('w:' + t.ph, sel)) { if (glowSel) unglow(); hint(null); }   /* 156절 나: 튜토리얼의 걸음도 같은 법 — 가리킴 · 안내 글만 미룸(걸음의 확인은 그대로 봄: 끝난 걸음이 갇히지 않게) */
    else { if (sel !== glowSel) glow(sel); else paintGlow(); hint(W.hint ? W.hint() : null); }
    if (t.ph === 'mini' && W.test()) t.ph = 'away';
    else if (t.ph === 'nom' && isSeq(s) && W.test()) awaySeq();   // 83절 라(규칙 82절 라): T6은 해내고 돌아올 때 끝남 — 보낸 뒤 원정 동안 시간이 흐름
    else if (t.ph === 'meals' && W.test()) { t.ph = 'talk'; unglow(); hint(null); say('FT0008', 2, () => { root.UI.repop(); if (isSeq(s)) T.win({ head: '받았습니다', lines: [gotLine('향신료 1개')] }, () => { if (t3Open(getS())) t.ph = 'cook'; }); else if (t3Open(s)) t.ph = 'cook'; }); }   // 83절 라: 리나가 향신료를 주는 대사 뒤 받는 창   // 향신료는 규칙이 걸음 T3을 열 때 줌
    else if (t.ph === 'office' && W.test() && !Gm.feeOn(s)) { t.ph = null; unglow(); hint(null); Gm.tutDone(s, 'T5'); }   /* 219절 다 (42-686): 수수료 고르기를 끈 판은 리나의 수수료 두 줄(FT0013)과 요율 길잡이를 건너뜀 — 집무실을 지으면 걸음 T5가 끝나고, 책을 닫으면 완료 창 */
    else if (t.ph === 'office' && W.test()) { t.ph = 'talk'; unglow(); hint(null); whenClosed(() => say('FT0013', 1, () => { t.guide = { k: 'board' }; t.ph = 'g'; })); }   // 10-1의 3 · 4줄 = FT0013 그대로 → 게시판의 수수료 칸
  }

  // 2026-12-08 5-63 (P-17): 튜토리얼의 대화 · 받는 창이 떠 있는 동안에는 음식 장의 조리대(재료 · 조리대의 칸 · 「만들어 보기」 · 끌어다 놓기)를 누르지 못함 — 조리대만 막음(책의 다른 곳은 그대로)
  //   대화 중에 눌러 요리가 먼저 만들어지면 규칙이 T3을 닫은 뒤에 향신료 대사 · 받는 창 · 조리 안내가 뒤늦게 떴음
  const t3Open = s => !(s && s.tutR) || s.tutR.cur === 'T3';   // 5-63 나: 규칙의 걸음이 아직 T3인가(옛 판 — tutR이 없으면 예전대로)
  const COOK_SEL = '[data-kmat], [data-kslot], [data-kcook], #popBody .kpot';
  function cookLock(e) {
    const s = getS(), t = s && s.tut; if (!t || t.base || !e.target || !e.target.closest) return;
    if (!((root.UI.dlgBusy && root.UI.dlgBusy()) || T.winOn) || root.UI.popupName() !== 'meals' || !e.target.closest(COOK_SEL)) return;
    e.stopImmediatePropagation(); e.preventDefault();
  }
  // ---------- 바깥에서 부르는 것 ----------
  T.init = function (get, hooks) {
    for (const ev of ['pointerdown', 'click']) document.addEventListener(ev, cookLock, true);   // 5-63 가
    getS = get; H = hooks || {};
    // 게시판에서 튜토리얼 의뢰를 누르면 전사가 바로 출발 (FT0002 → FT0003)
    clickHook = e => {
      const s = getS(), t = s && s.tut; if (!t || t.base || t.ph !== 'board') return;
      const c = e.target.closest && e.target.closest('.qcard[data-q]'); if (!c || +c.dataset.q !== t.qid) return;
      e.stopPropagation(); e.preventDefault();
      root.UI.close(); t.ph = 'wait';
      act(() => Gm.tutLaunch(s, t.wid, t.qid));
      if (t.v2) { after(1.2, () => say('FT0003', 1, () => { t.ph = 'mini'; hold(false); awayStart(); })); return; }   // 튜-화-A: 걸음 T1 — 첫 원정 동안은 시간이 흐름(2배속)
      after(1.2, () => go('FT0003'));
    };
    document.addEventListener('click', clickHook, true);
    /* 133절 나-1 (VN-1 · 7 · 42-382): 「(눌러서 넘기기)」 · 「(눌러서 끝)」 꼴의 걸음은 화면 어디를 눌러도 넘어감 — 밝힌 칸을 누르면 그 칸이 그대로 눌리고(그 클릭이 넘김), 그 밖은 걸음만 넘기고 아래의 것은 누르지 않음 · 걸음이 뜬 뒤 0.4초는 누름을 받지 않음 [출발값] (130절 마의 수수료 걸음을 넓힘) */
    const TAP_MS = 400; let tapEat = false, tapKey = '', tapT0 = 0;
    const tapNow = () => { const s = getS(), t = s && s.tut, g = t && t.guide; if (!g || !TAPS[g.k] || (root.UI.dlgBusy() && !(T.holdDlg() && !talkUp())) || T.winOn || (root.UI.winUp && root.UI.winUp())) return null; return TAPS[g.k](g); };   /* 167절 가-1: 대화 · 창이 떠 있으면(가리킴도 거둔 때) 누름이 안내를 넘기지 않음 */
    document.addEventListener('pointerdown', e => { tapEat = false; const tp = tapNow(); if (!tp) return; const now = performance.now();
      if (now - tapT0 < TAP_MS) { e.stopPropagation(); e.preventDefault(); tapEat = true; return; }
      if (!tp.eat && e.target.closest && e.target.closest(tp.sel)) return; e.stopPropagation(); e.preventDefault(); tapEat = true; tp.go(); }, true);
    document.addEventListener('click', e => { if (!tapEat) return; tapEat = false; e.stopPropagation(); e.preventDefault(); }, true);
    T.tapTick = () => { const tp = tapNow(), k = tp ? tp.key : ''; if (k !== tapKey) { tapKey = k; tapT0 = performance.now(); } };
    // 2026-11-23 2차 1번 C안: 상황별 안내로 빛나는 버튼을 누르면 암전 · 빛남을 끔
    document.addEventListener('click', e => { const s = getS(), t = s && s.tut; if (t && t.guide && e.target.closest) { const G = GUIDE[t.guide.k]; if (G && G.click) G.click(t.guide, e.target); }   // 4차 1: 설명 단계는 밝힌 칸을 누르면 다음으로
      if (!t || !t.sitSel || !e.target.closest) return; if (e.target.closest(bookSel(t.sitSel)) || e.target.closest(t.sitSel)) { t.sitSel = null; unglow(); } }, true);
  };
  // 새 게임용 설정: 시작 인원 0명 + 튜토리얼 상태
  T.fresh = function (ns) {
    if (ns.tutR) { ns.tut = { on: true, v2: true, base: false, step: null, ph: null, seen: {}, wid: null, aid: null, noGo: false, pause: false }; return ns; }   // 튜-화-A: 규칙이 튜토리얼을 쥔 판(s.tutR — tut,on 1)
    ns.tut = { on: true, base: false, step: 'FT0001', ph: 'talk', seen: {}, wid: null, aid: null, noGo: false, pause: true }; return ns; };
  T.start = function () { const s = getS(); if (!s || !s.tut || !s.tut.on) return false; if (isV2(s)) return true;   /* 두 묶음 판: 열린 걸음은 T.update가 읽어 보임(같은 판에서 두 번 열지 않게) */ timers = []; later = null; unglow(); hint(null); if (!s.tut.base) go(s.tut.step || 'FT0001', 'talk'); return true; };
  T.resume = function () {   // 불러오기: 기본 튜토리얼 도중이면 그 단계를 처음부터 다시 (만들어 둔 모험가 · 의뢰는 다시 만들지 않음)
    const s = getS(); if (isV2(s)) return;   // 두 묶음 판: 불러온 판이 바뀌면 T.update가 처음부터 다시 읽음
    timers = []; later = null; unglow(); hint(null);
    if (!s || !s.tut || !s.tut.on || s.tut.base) return;
    const back = { board: 'FT0002', mini: 'FT0003', away: null, table: 'FT0004', week: null, meals: 'FT0008', cook: 'FT0008', office: 'FT0006', nom: 'FT0006', wait: s.tut.step, talk: s.tut.step };
    const step = back[s.tut.ph]; if (step) go(step); else hold(false);
  };
  T.active = () => { const s = getS(); if (isV2(s)) { const R = s.tutR; return !!(R && !R.end && (R.cur || V.busy)); } return !!(s && s.tut && s.tut.on && !s.tut.base); };   // 두 묶음 판: 걸음이 열린 동안만(걸음 사이에는 평소처럼)
  T.goalOwn = () => isV2(getS()) || T.active() || firstReqWait() || !!req2Goal();   // 목표 칸을 튜토리얼이 쓰는 동안 (ui.js goalShow)
  T.act = act;   // 2026-11-23 버그 9: 리퀘스트 장에서 튜토리얼 리퀘스트를 바로 출발시킬 때 출발 장면도 함께
  T.onWeek = function () {   // main.js step() 뒤
    const s = getS(), t = s && s.tut; if (!t || !t.on) return;
    if (isV2(s)) { if (s.tutR) vWeek(s, t); return; }
    if (!t.base) {
      if (t.ph === 'week' && s.week > t.at) { t.ph = 'wait'; go(t.step === 'FT0005' ? 'FT0008' : 'FT0006'); }
      return;
    }
    if (gwOn(s)) gwDue(s);   /* 171절 */
    if (root.UI.dlgBusy()) { t.sitW = s.week; return; }
    situational(); t.sitW = s.week;   /* 171절: 이 주의 상황 안내는 보았음 */
  };
  /* 142절 카 (42-432): ㉮-1 · ㉲-5의 「n주 뒤」는 정해 둔 수(lead · gap)가 아니라 그 말이 나올 때의 남은 주(raidView의 left = 침공의 주 − 지금의 주) — 값이 없으면 정해 둔 수 */
  /* ===== 141절 가 (42-423 · VN-37): 침공의 튜토리얼 — 다섯 토막(㉮ 예고 · ㉯ 첫 정찰 · ㉰ 대비 의뢰 · ㉱ 세우기 · ㉲ 싸움과 그 뒤) · 첫 침공에만 토막마다 한 번
     「말」 = 리나의 대사(책 · 방어전 위에서도 바로) · 「가리킴」 = 그곳을 밝히고 위에 한 줄 — 어디를 눌러도 다음으로(꼭 눌러야 하는 걸음 셋만 그 일이 될 때까지)
     가리킬 곳이 화면에 없으면 그 걸음을 넘김 · 꼭 눌러야 하는 걸음도 책을 닫으면 그 토막을 끝냄 · 숫자와 이름은 규칙에서 읽음 (대사의 글은 사용자가 받으신 글) */
  const jong = w => { const c = String(w || '').charCodeAt(String(w || '').length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const JO = (w, a, b) => w + (jong(w) ? a : b);
  const vis = sel => { if (!sel) return null; const el = [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }); return el || null; };
  let rt = null, rtClick = false; const RT_ONE = '[data-rtpt="1"]';
  /* 167절 가-1 (V-34): 대화 창이 떠 있으면 「어디를 눌러도 다음으로」 가는 걸음은 기다림 — 대화를 넘기는 누름이 안내를 함께 넘기지 않게.
     talkUp = 대화 창이 실제로 보임 · talkWait = 보이거나 장면 사이의 쉼(침공 동안 접어 둔 대화는 기다리지 않음 · 줄이 4초 넘게 뜨지 않으면 더 기다리지 않음 — 갇히지 않게) */
  const talkUp = () => { const d = document.getElementById('dlg'); return !!(d && d.classList.contains('open') && layer().classList.contains('dlgOn')); };
  let talkT = null;
  function talkWait() { if (talkUp()) { talkT = null; return true; } if (!root.UI.dlgBusy() || raidNow() || (T.holdDlg() && !root.UI.dlgOwn())) { talkT = null; return false; } if (talkT == null) talkT = clock; return clock - talkT < 4; }
  /* 215절 가 (V-61): 가리킨 것 자체를 누른 때는 손을 뗀 때(그 단추의 일이 일어나는 때)에 넘긴 것으로 침 — 누르는 순간에 넘기면 단추의 일(건설 화면)보다 먼저 다음 말이 시작됨 */
  let rtDown = false; document.addEventListener('pointerup', () => { if (rtDown) { rtDown = false; if (rt && rt.pt) rtClick = true; } }, true);
  const rtTake = () => { if (!rt) return; const S = rt.steps[rt.i]; if (rt.pt && rtClick && S && !S.must) { document.querySelectorAll('[data-rtpt]').forEach(x => x.removeAttribute('data-rtpt')); rt.i++; } rt.pt = null; rtClick = false; };   // 보이던 가리킴을 눌러 창 · 화면이 열린 것은 그 걸음을 넘긴 것 · 거둔 뒤의 누름은 셈하지 않음
  document.addEventListener('pointerdown', e => { rtDown = false; if (rt && rt.pt && glowSel && !talkUp()) { if (e.target && e.target.closest && e.target.closest(RT_ONE)) rtDown = true; else rtClick = true; } }, true);   // 「가리킴」은 어디를 눌러도 다음으로(누른 곳의 일은 그대로 함)
  const rtCfg = s => (Gm.RC ? Gm.RC(s) : {}) || {};
  function rtSay(face, text) { return { say: { name: '리나', face, text } }; }
  function rtSteps(s, key) {
    const C = rtCfg(s), v = Gm.raidView(s) || {}, BPW = Gm.BPW ? Gm.BPW(s) : 70, fav = (v.favCls || []).join(' · ') || '전사', nm = v.name || '정체 모를 적', RTN = !!v.rt;   /* 198절: 새 침공 — 영주의 사자가 먼저 알림 · 유리한 직업이 없음(글은 [임시 글]) */
    const tab = () => pop() === 'raid' ? null : pop() ? '#bookSub button.rt-tab' : '[data-pop="req"]';
    const B24 = RTN ? [{ pt: () => '.rt-L .rt-od', text: '대비도예요. 지금의 길드로 맞았을 때를 보여 줘요. 길수록 좋아요' }, { pt: () => '[data-rdgo="fort"]', text: '여기서 방어 건물을 지어요. 지은 건물은 패배해도 남아요' },
      Object.assign(rtSay('smile', '침공까지 남은 동안 사람을 키우고 건물을 지어 두면 좋아요. 정찰을 더 보내면 몇 마리가 오는지도 알 수 있어요.'), { skip: () => !!(Gm.raidBlocked && Gm.raidBlocked(getS())) })]
      : [{ pt: () => '.rt-L .rt-od', text: `이번에는 ${JO(fav, '이', '가')} 유리해요. 유리한 직업은 피해를 ${C.favor != null ? C.favor : 1.5}배로 줘요` },
      { pt: () => '[data-rdgo="fort"]', text: '돈이 남으면 방어 건물을 지을 수 있어요. 지은 건물은 패배해도 남아요' },
      Object.assign(rtSay('smile', `침공까지 남은 동안 ${JO(fav, '을', '를')} 키워 두면 좋아요. 정찰을 더 보내면 몇 마리가 오는지도 알 수 있어요.`), { skip: () => !!(Gm.raidBlocked && Gm.raidBlocked(getS())) })];   /* 169절 ① (42-519): 출발 금지 뒤(침공 1주 전부터)에는 마지막 말을 하지 않음 */
    const D36 = [{ pt: () => '.rt-R .rt-lns', text: '적은 1차, 2차, 3차의 차례로 와요. 3차를 넘으면 마을이 다쳐요', skip: () => RTN /* 198절: 라의 대사가 같은 말을 함 */ },
      { pt: () => '.rt-L .rt-ros', text: `사람을 누르고, 세울 칸을 눌러요. 한 선에 ${C.lineMax != null ? C.lineMax : 4}명까지예요` },
      { pt: () => '.rt-od2', text: '세울 때마다 숫자가 바뀌어요. 초록이 길수록 좋아요' },
      { pt: () => '[data-rtauto]', text: '어려우면 이 단추에 맡겨도 돼요. 나중에 손으로 바꿀 수 있어요' }];
    for (const x of D36) { x.home = RT_PLACE; if (!x.text.startsWith('적은 1차')) x.lit = '.rt-L .rt-ros, .rt-R .rt-lns'; }   /* 209절 바: 사람 목록과 세울 칸을 함께 엶 */   /* 165절 가: ㉱의 네 걸음은 세우기 쪽이 제자리 */
    if (key === 'A') { const free = (v.scout || 0) >= 1;
      return [...(RTN ? [] : [rtSay('worried', `마스터, 마을 밖에서 몬스터가 몰려온다는 소문이 돌아요. ${v.left != null && v.left > 0 ? v.left : C.lead != null ? C.lead : 8}주 뒤래요.`)]), rtSay('smile', '책에 붉은 「침공」 갈피가 생겼어요. 같이 열어 봐요.'),
        { pt: tab, must: () => pop() === 'raid', book: 'open', text: '「침공」 갈피를 눌러 주세요' },
        { pt: () => '.rt-L .rx-band', text: `지금은 여기예요. ${C.opLead != null ? C.opLead : 4}주 전부터 대비 의뢰를 내고, ${Math.max(1, Math.ceil((C.placeLead != null ? C.placeLead : BPW) / BPW))}주 전부터 모험가를 세워요` },
        { pt: () => '.rt-L .rt-wvs', text: RTN && !free ? '어느 무리에 무엇이 섞여 오는지는 아직 몰라요. 정찰하면 하나씩 알게 돼요' : free ? '무엇이 오는지는 벌써 알아요. 정찰하면 더 알게 돼요' : '아직 무엇이 오는지 몰라요. 정찰하면 하나씩 알게 돼요' },
        ...(free ? [] : [{ pt: () => { const b = document.querySelector('[data-rx="go:scout"]'); return b && !b.disabled ? '[data-rx="go:scout"]' : null; }, must: () => !!((s.raid.prep || []).some(p => p.kind === 'scout')), book: 1, area: '[data-rxrow="scout"], [data-rxrow="scout"] .rx-menu'  /* 209절 바: 정찰의 줄 전체 · 열린 사람 목록 */, also: '#bookRibbon, #popClose'  /* 210절 아 (42-671): 붉은 「닫기」도 열어 둠 — 30G를 꼭 쓰게 하지 않음. 닫으면 Esc와 같이 이 토막이 끝남 */, text: '정찰을 한 번 보내 볼까요? 갈 사람을 고르고 「보내기」를 눌러요' }]),
        ...(free ? B24 : []), rtSay('smile', RTN ? '오늘은 여기까지예요. 정찰이 돌아오면 적의 수와 특성을 더 자세히 알 수 있어요.' /* 203절 라 ⑤ */ : '오늘은 여기까지예요. 정찰이 돌아오면 무엇이 오는지 알 수 있어요.')]; }
    if (key === 'B') return [rtSay('surprised', RTN ? '정찰이 돌아왔어요! 첫째와 둘째 무리를 알아냈어요.' : `정찰이 돌아왔어요! ${nm}${jong(nm) ? '이래요' : '래요'}.`), ...B24];
    if (key === 'C') return [rtSay('smile', '마스터, 이제 침공 대비 의뢰를 낼 수 있어요.'), { open: 1 },
      { pt: () => '.rt-R .rx-list', text: `적을 줄이거나 방책을 튼튼하게 하는 일이에요. 한 번에 ${v.slots || 2}건까지 낼 수 있어요` },
      { pt: () => document.querySelector('[data-rxrow="opTrap"] .rx-dd') ? '[data-rxrow="opTrap"] .rx-dd' : '.rt-R .rx-row:not([data-rxrow="scout"]) .rx-dd', text: '크게 걸수록 효과가 크지만 돈이 더 들어요. 못 해내도 돈은 돌아오지 않아요' },
      rtSay('smile', '다 하지 않아도 괜찮아요. 금고를 보고 골라요.')];
    if (key === 'D1') return [rtSay('worried', '1주 남았어요. 이제 방어선에 모험가를 세울 수 있어요.'), { open: 1 },
      { pt: () => { const b = document.querySelector('[data-rdgo="place"]'); return document.querySelector('.rt-lns') ? null : b && !b.disabled ? '[data-rdgo="place"]' : null; }, must: () => !!document.querySelector('.rt-lns'), book: 1, text: '「모험가 세우기」를 눌러 주세요' }, ...D36];
    if (key === 'D2') return [...(t0().seen.rtD1ok != null ? [] : D36), Object.assign(rtSay('worried', '왔어요! 다 세웠으면 「시작」을 눌러요. 싸우는 동안에는 손을 쓸 수 없어요.'), RTN ? { late: 1 } : null)];
    if (key === 'D3') return [rtSay('worried', '왔어요! 싸우는 동안에는 손을 쓸 수 없어요. 무리 사이에 정비할 수 있어요.')];   /* 142절 차 (42-431): 미리 세워 바로 싸움이 된 판에서만 — ㉱-7(D2)과 한 판에 하나만 */
    if (key === 'E1') return [rtSay('smile', '첫째 무리를 막았어요! 다음 무리가 오기 전에 숨을 돌려요.'),
      { pt: () => '#defUi [data-df="pot"]', text: '다친 사람에게 물약을 쥐여 줄 수 있어요. 체력이 낮아지면 스스로 마셔요' },
      { pt: () => '#defUi .fixb', text: '방책이 상했으면 참나무 가지로 고쳐요' }];
    if (key === 'E2') { const k = ((s.raid && s.raid.result) || {}).kind, E = { full: ['smile', '해냈어요, 마스터! 마을은 멀쩡해요.'], narrow: ['awkward', '막아 냈어요. 마을이 조금 다쳤지만요…'], lose: ['worried', '…막지 못했어요. 다음에는 꼭 막아요, 마스터.'] }[k] || ['smile', '해냈어요, 마스터! 마을은 멀쩡해요.'];
      return [rtSay(E[0], E[1]), { pt: () => '#defUi .dp-res .two>div:last-child', text: `여기를 보면 다음에 무엇을 채울지 알 수 있어요. 다음 침공은 ${v.left != null && v.left > 0 ? v.left : C.gap != null ? C.gap : 16}주 뒤예요` }]; }
    return [];
  }
  const t0 = () => getS().tut;
  /* 165절 가 (V-33 · 42-487): 가리킬 것이 「침공」 책의 제 쪽에 있는데 그 쪽이 보이지 않으면(책이 닫힘 · 준비 쪽이 아니라 세우기 쪽이 열림) 지나가지 않고 그 걸음을 미뤄 둠(rtPark) — 그 쪽이 다시 보이면 그 걸음부터 이어짐.
     미뤄 둔 동안 rt는 비움(다른 안내 · 다음 토막을 막지 않음) · 코앞(place)이 되면 버림. 제 쪽이 보이는데 그 칸만 없으면(보낼 사람이 없음 등) 예전대로 건넘 */
  const RT_PREP = '.rt-L .rt-wvs', RT_PLACE = '.rt-R .rt-lns'; let rtPark = [], rtLast = null;
  const rtHome = S => vis(S.home || RT_PREP);
  function rtHold() { rtPark.push({ key: rt.key, steps: rt.steps, i: rt.i, s: getS(), w: getS().week }); (T.parkLog = T.parkLog || []).push({ k: rt.key + ':' + rt.i, w: getS().week, t0: +clock.toFixed(1), t1: null }); rtEnd(); }
  function rtResume(s) {   // 참이면 미뤄 둔 걸음을 다시 세움
    if (!rtPark.length) return false; if ((s.raid || {}).st !== 'notice' || rtPark[0].s !== s) { rtPark = []; return false; }
    const j = rtPark.findIndex(P => rtHome(P.steps[P.i])); if (j < 0) return false;
    const P = rtPark.splice(j, 1)[0], L = (T.parkLog || []).filter(x => x.t1 == null && x.k === P.key + ':' + P.i).pop(); if (L) L.t1 = +clock.toFixed(1);
    rt = { key: P.key, steps: P.steps, i: P.i, pt: null, wait: false, bookSeen: true }; return true; }
  function rtStart(s, t, key) { gwAdd(s, 'rt' + key); /* 171절 */ (t.seen = t.seen || {})['rt' + key] = s.week; rt = { key, steps: rtSteps(s, key), i: 0, pt: null, wait: false }; if (key === 'A' && (Gm.raidView(s) || {}).scout >= 1) t.seen.rtB = s.week; if (key === 'E2') t.seen.rtE1 = t.seen.rtE1 != null ? t.seen.rtE1 : s.week; if (key === 'D2') t.seen.rtD1 = t.seen.rtD1 != null ? t.seen.rtD1 : s.week; }
  function rtEnd() { document.querySelectorAll('[data-rtpt]').forEach(x => x.removeAttribute('data-rtpt')); rt = null; rtClick = false; unglow(); hint(null); const t = t0(); if (t && t.sitSel) t.sitSel = null; }
  function rtStep(s, t) {   // 한 프레임: 지금 걸음을 보이거나 넘김
    if (!rt) return;
    if (rt.key === 'D2' && !rt.wait && (Gm.raidView(s) || {}).st !== 'place') { rtEnd(); return; }   /* 174절 가 (V-38): 「시작」을 누른 뒤에는 세우기 안내의 남은 걸음과 말(「왔어요!…」)을 버림 */
    if (/^(A|B|C|D1)$/.test(rt.key)) { const v = Gm.raidView(s) || {}; if (v.st !== 'notice' || (root.Defense && root.Defense.on)) { if (!rt.wait) { if (v.st === 'notice' && root.Defense.viewOn && root.Defense.viewOn() && rt.steps.slice(rt.i).some(x => x.skip)) rtLast = { s, L: rt.steps.slice(rt.i).filter(x => x.say), key: rt.key };   /* 169절 ②: 「방어선 보기」로 판에 들어감 → 남은 말은 판에서 나온 뒤에 한 번 */ rtEnd(); } return; } }   // 코앞 · 방어전이 되면 앞의 토막은 거둠(㉱-7 · ㉲가 나오게)
    if (rt.wait) return;
    if (T.winOn || (root.UI.winUp && root.UI.winUp()) || (root.UI.dlgSince && root.UI.dlgSince() < 1.2)) { if (glowSel) unglow(); hint(null); rtTake(); /* 167절 가-1: 거둔 동안의 누름은 셈하지 않음 · 215절 가 */ if (t.sitSel) t.sitSel = null; return; }   /* 149절 다 · 대화가 막 닫혔으면 HUD가 제자리로 돌아올 때까지(1.2초 — 움직이는 단추를 밝히면 첫 누름이 빗나감: 사람처럼 두 판의 9주 「리퀘스트」) · 149절 다 (42-471 · 10-55의 9주): 이름 창 · 편지 · 승급 · 완료 카드가 떠 있으면 가리킴(반짝임 · 한 줄)을 거두고 기다림 — 닫으면 같은 걸음을 다시 밝힘(첫 누름이 먹게) */
    while (rt.steps[rt.i] && rt.steps[rt.i].skip && rt.steps[rt.i].skip()) rt.i++;   /* 169절 ① */
    const S = rt.steps[rt.i]; if (!S) { if (rt.key === 'D1') (t.seen = t.seen || {}).rtD1ok = s.week; rtEnd(); return; }
    { /* 156절 나 (42-487 · 10-57 · 10-58 ④): 다음 가리킴(대사 · 「열기」 뒤의 첫 걸음)이 열린 책에 없으면 그 앞의 대사까지 함께 책이 닫힐 때까지 미룸 — 침공 쪽(raid)이 열려 있으면 예전대로(없는 칸은 건넘) */
      let j = rt.i; while (rt.steps[j] && rt.steps[j].say) j++;
      const P = rt.steps[j], Q = P && P.open ? rt.steps[j + 1] : P, sel = pop() && pop() !== 'raid' && Q && Q.pt ? Q.pt() : null;
      const m = bookMiss('rt:' + rt.key + ':' + j, sel);
      if (m) { if (m === 2 && !rt.hold) { rt.hold = 1; let k0 = j; while (k0 > 0 && rt.steps[k0 - 1].say) k0--; if (k0 < rt.i) { rt.i = k0; rt.again = true; } }   // 닫히면 그 걸음의 대사부터 다시(처음부터)
        rt.bookSeen = false; rt.pt = null; document.querySelectorAll('[data-rtpt]').forEach(x => x.removeAttribute('data-rtpt')); if (glowSel) unglow(); hint(null); if (t.sitSel) t.sitSel = null; return; }
      rt.hold = 0; }
    const nextStep = () => { document.querySelectorAll('[data-rtpt]').forEach(x => x.removeAttribute('data-rtpt')); rt.i++; rt.pt = null; rtClick = false; unglow(); hint(null); if (t.sitSel) t.sitSel = null; };
    if (S.say) { let n = 0; while (rt.steps[rt.i + n] && rt.steps[rt.i + n].say) n++; const L = rt.steps.slice(rt.i, rt.i + n).map(x => Object.assign(rt.again ? { rt: true, urgent: true } : { once: 'RT:' + rt.key, rt: true, urgent: true }, x.say, x.late ? { stale: () => (Gm.raidView(getS()) || {}).st !== 'place' } : null)); /* 198절: 새 침공은 「시작」 뒤에 남은 말을 버림 */ rt.again = false;   /* 156절 나: 미뤘다가 다시 하는 대사는 「한 번만」 표시 없이 */ rt.wait = true; root.UI.say(L.concat([{ fn: () => { if (rt) { rt.wait = false; rt.i += n - 1; nextStep(); } } }]), { urgent: true, rt: true }); return; }   // 이어진 말은 한 장면으로(다른 대화가 사이에 끼지 않게)
    if (S.open) { if (!pop()) root.UI.open('raid'); nextStep(); return; }   // ㉰-1 · ㉱-1 뒤: 책이 닫혀 있으면 침공 갈피를 바로 엶
    if (talkWait()) { if (glowSel) unglow(); hint(null); rtTake(); if (t.sitSel) t.sitSel = null; return; }   /* 167절 가-1: 다른 대화가 책 위에 뜨면 가리킴을 거두고 기다림 → 끝나면 같은 걸음을 다시 밝힘 */
    if (S.book && rt.bookSeen && !pop()) { rtEnd(); return; }   // 꼭 눌러야 하는 걸음도 책을 닫으면 그 토막을 끝냄
    if (pop()) rt.bookSeen = true;
    if (S.must && S.must()) { nextStep(); return; }
    if (!S.must && rt.pt && rtClick) { rtClick = false; nextStep(); return; }   /* 165절 가: 보이던 가리킴을 눌러 책이 닫힌 것(「방어선 보기」 등)은 넘긴 것 — 아래의 미룸보다 먼저 */
    if (!S.must && /^(A|B|C|D1)$/.test(rt.key) && !rtHome(S)) { rtHold(); return; }   /* 165절 가 */
    const sel = S.pt(); if (!sel || !vis(sel)) { if (S.must && S.book === 'open') { if (rt.bookSeen && !pop()) { rtEnd(); return; } } else { nextStep(); return; } }
    if (!sel) return;
    { const el = vis(sel); if (el && !el.hasAttribute('data-rtpt')) { document.querySelectorAll('[data-rtpt]').forEach(x => x.removeAttribute('data-rtpt')); el.setAttribute('data-rtpt', '1'); } }   // 한 번에 한 곳만(고른 것이 여럿이면 처음 보이는 하나)
    const one = RT_ONE;
    if (sel && /data-rdgo="fort"/.test(sel)) fortPtT = clock;   /* 161절 가: 「방어 건물」을 가리키던 때 — 이 뒤 2초 안에 보기 판이 열리면 안내로 들어온 것 */
    if (rt.pt !== sel) { rt.pt = sel; rtClick = false; glow(one); if (S.book === 'open' && !pop()) t.sitSel = one; } else if (glowSel !== one) glow(one); else paintGlow(); hint(S.text);
    if (!S.must && rtClick) { rtClick = false; nextStep(); }
  }
  function rtTick(s, t) {   // 참이면 이 프레임은 침공의 튜토리얼이 씀
    if (root.RaidField && Gm.RTON && Gm.RTON(s) && !root.RaidField.busy() && root.RaidField.wait(s)) return false;   /* 198절: 방향을 고르기 전에는 시작하지 않음(다른 안내는 막지 않음) */
    if (root.RaidField && root.RaidField.busy()) { if (glowSel) unglow(); hint(null); rtTake(); /* 215절 가 */ if (t.sitSel) t.sitSel = null; return true; }   /* 198절: 영주의 제안 · 건설 화면이 끝날 때까지 기다림 */
    if (rt) { rtStep(s, t); return true; }
    if (t.guide && t.guide.k === 'upgDesk' && !t.guide.bk && clock - upgT0 < 1) return false;   /* 156절 가 (10-58 ④): 접수대 안내가 선 뒤 책 「시설」이 열리기 전의 틈(한두 프레임)에 침공 ㉮가 시작되던 것 — 안내는 하나씩 · 1초 뒤에도 책이 안 열렸으면 막지 않음(영영 기다리지 않게) */
    if (!Gm.raidView || !s.raid) return false; const v = Gm.raidView(s); if (!v) return false; const firstRes = (s.raid.res || []).length === 1;   // 첫 침공에만(둘째부터는 하나도 나오지 않음) — 결과 창은 침공의 차례(k)가 이미 넘어간 뒤라 「결과가 하나뿐」으로 가름
    if (v.k !== 0 && !(firstRes && t.seen && t.seen.rtE2 == null && vis('#defUi .dp-res'))) return false;
    const S = t.seen || {}, busy = root.UI.dlgBusy() && !(T.holdDlg() && !talkUp() && !root.UI.dlgOwn()) /* 210절 마: 붙잡아 둔 줄은 다음 토막을 막지 않음 */, win = T.winOn || (root.UI.winUp && root.UI.winUp()) || document.querySelector('#nmPop.on'), p = pop(), DF = root.Defense, df = DF && DF.on && !(DF.viewOn && DF.viewOn());   /* 158절 다 (10-59 r1): 평소의 방어선 판(보기 · 건물 짓기)도 DF.on이라 침공 4주 전에 ㉱-8(D3 「왔어요! 싸우는 동안에는…」)이 나왔음 → 싸움(방어전)일 때만 df */
    const late = v.st === 'place' || v.st === 'live' || df || (v.k !== 0 && firstRes);   // 코앞 · 방어전 · 결과 창: 그 앞에 미뤄 둔 대화가 줄을 서 있어도(방어전 동안은 접혀 있음) 기다리지 않음 — 말은 줄의 맨 앞으로 들어감
    if ((busy && !late) || win) return false;
    if (rtLast && !(DF && DF.on)) {   /* 169절 ②: 판에서 나온 뒤 대화가 뜰 수 있는 첫 때(책으로 돌아온 때 · Esc로 나온 때 모두) — 출발 금지 뒤 · 침공이 바뀌면 하지 않음 */
      const P = rtLast; rtLast = null; const L = P.s === s && v.st === 'notice' ? P.L.filter(x => !(x.skip && x.skip())) : [];
      if (L.length) { root.UI.say(L.map(x => Object.assign({ once: 'RT:' + P.key, rt: true, urgent: true }, x.say)), { urgent: true, rt: true }); return true; } }
    if (!df && rtResume(s)) { rtStep(s, t); return true; }   /* 165절 가 */
    let key = null;
    if (v.k !== 0) key = !(Gm.RTON && Gm.RTON(s)) && S.rtE2 == null && firstRes && vis('#defUi .dp-res') ? 'E2' : null;
    else if (v.st === 'notice' && S.rtA == null && !p && !df) key = 'A';
    else if (v.st === 'notice' && S.rtA != null && S.rtB == null && (v.scout || 0) >= 1 && p === 'raid' && vis(RT_PREP)) key = 'B';   /* 165절 가: 세우기 쪽이 열려 있으면 준비 쪽으로 돌아올 때까지 기다림(대사까지) */
    else if (v.st === 'notice' && S.rtA != null && S.rtC == null && Gm.raidOpView && v.at != null && s.week >= v.at - (rtCfg(s).opLead != null ? rtCfg(s).opLead : 4) && (!p || p === 'raid') && !df) key = 'C';
    else if (v.st === 'notice' && S.rtA != null && S.rtD1 == null && v.lines && v.lines.open && (!p || p === 'raid') && !df) key = 'D1';
    else if (v.st === 'place' && S.rtD2 == null && p === 'raid') key = 'D2';
    else if (v.rt || (Gm.RTON && Gm.RTON(s))) key = null;   /* 199절 마: 새 침공은 방어전 · 정비 · 결과의 말이 따로 있음(FT0044 ~ FT0046) */
    else if ((v.st === 'live' || df) && S.rtD2 == null && S.rtD3 == null && S.rtE1 == null && !vis('#defUi .dp-pn')) key = 'D3';   /* 142절 차: 싸움이 시작될 때(정비 창 · 결과 창이 뜨기 전) */
    else if ((v.st === 'live' || df) && S.rtE1 == null && vis('#defUi .dp-pn:not(.dp-res)')) key = 'E1';
    else if (S.rtE2 == null && firstRes && vis('#defUi .dp-res')) key = 'E2';
    if (!key) return false; rtStart(s, t, key); rtStep(s, t); return true;
  }
  const CLOSE_PT = '#bookRibbon, #popClose', END_BOOK = 1.5 /* 초 [출발값] */; let endBk = false, endBkT = 0, endShow = false;   /* 221절 다 */
  const PLACE0 = '[data-rtauto]:not([disabled])'; let place0 = false;   /* 167절 가-2 */
  T.rtOn = () => !!rt;
  T.dbg = () => { const s = getS(), t = s && s.tut; return { guide: t && t.guide ? t.guide.k : null, glowSel, hint: hintEl && hintEl.classList.contains('on') ? hintEl.textContent : null, rt: rt ? rt.key + ':' + rt.i : null, park: rtPark.map(P => P.key + ':' + P.i).join(' ') || null, upgAfter, upgShow, fortGo: !!fortGo, closing: !!(root.UI.bookClosing && root.UI.bookClosing()), fx: !!(root.BookFX && root.BookFX.busy), pop: pop(), win: !!(root.UI.winUp && root.UI.winUp()), busy: root.UI.dlgBusy() }; };   /* 161절 나 (ㄱ): 시험하는 손이 기록할 수 있게 — 안내의 속 상태(읽기만) */
  T.update = function (dt) {
    clock += dt;
    for (let i = timers.length - 1; i >= 0; i--) if (clock >= timers[i].at) { const f = timers[i].fn; timers.splice(i, 1); f(); }
    // 2026-11-23 2차 3 · 4 · 5 · 6 원인: 빛낼 곳이 없어지면(unglow) 덮개 끄기를 한 번만 시도했는데, 끄기는 0.25초 같은 결과가 이어져야 해서 첫 시도에서 안 꺼짐 → 그 뒤로 다시 부르지 않아
    //   덮개가 옛 구멍째로 남았음(바닥의 밝은 네모 흔적 · 대화창 · 캐릭터 암전 · 닫기 대신 옛 칸이 밝음). 덮개가 켜져 있고 빛낼 곳이 없으면 매 프레임 끄기 확인
    if (dimOn && !glowSel) dimPaint(null);
    if ((root.UI && root.UI.bookClosing && root.UI.bookClosing()) || (root.BookFX && root.BookFX.busy && bookOpen())) { if (glowSel) unglow(); hint(null); return; }   /* 161절 나 (ㄴ · 10-60 r1): 책을 펼치는(덮는 · 넘기는) 연출 동안에도 거둠 — 펼치는 0.8초 동안 빛나는 단추가 왼쪽에서 오른쪽으로 움직여(「모험가 세우기」 x 139 → 587), 그때 본 자리를 누르면 옆의 「방어선 보기」가 눌렸음 */   /* 158절 나 (10-59): 책을 닫는 연출 동안은 안내 · 반짝임을 바로 거둠(닫기를 누른 것이 곧바로 보이게) */
    if (later && !bookOpen()) { const f = later; later = null; after(0.6, f); }
    const s = getS(), t = s && s.tut;
    if (isV2(s)) { if (s.tutR) vUpdate(s, t); else { t.base = true; } return; }   // 튜-화-A: 규칙의 걸음을 읽음 (s.tutR가 없으면 끝난 판)
    goalPaint(t, t && WAIT[t.ph]); if (!t || !t.on) { if (glowSel) unglow(); return; }
    if (glowSel && glowUntil && clock > glowUntil) unglow();
    if (t.base && t.resume && !root.UI.popupName() && !clkHeld() && H.getSpeed) { if (H.getSpeed() === 0) H.setSpeed(wantSp(t)); t.resume = false; }   // 튜토리얼 끝(FT0006) 뒤 책을 닫으면 저절로 시작
    if (t.base) {
      { const on = !!(t.guide || rt || t.sitSel); if (on) { endBk = true; endBkT = 0; } else if (!pop()) { endBk = false; endBkT = 0; }   /* 221절 다 (K-135 · 42-690): 안내가 끝났는데 책이 열려 있는 동안 */
        if (endShow && (on || !pop())) { endShow = false; if (glowSel === CLOSE_PT) unglow(); hint(null); } }
      { const DF = root.Defense, vOn = !!(DF && DF.viewOn && DF.viewOn()), ftN = () => { const v = Gm.ftView && Gm.ftView(s); return v ? v.rows.reduce((n, r) => n + (r.lv || 0), 0) : 0; };   /* 161절 가 (42-504 · 1호-14 ㉡) */
        if (vOn && !fvWas) fortGo = clock - fortPtT < 2 ? { n: ftN() } : null;   // ㉯가 「방어 건물」을 가리키던 때에 열린 판만(스스로 「방어선 보기」를 누른 때는 아님)
        fvWas = vOn;
        const off = () => { document.querySelectorAll(FT_PT).forEach(x => x.removeAttribute('data-ftpt')); if (!fortShow) return; fortShow = false; if (glowSel === FT_PT) unglow(); hint(null); };
        if (fortGo && (!vOn || ftN() > fortGo.n)) { fortGo = null; off(); }   // 거두는 때: 판을 나감(「← 침공 준비로」 · Esc) · 건물 하나를 지음
        if (fortGo) { const dOpen = !!(document.getElementById('dlg') && document.getElementById('dlg').classList.contains('open')), b = [...document.querySelectorAll('#defUi [data-df="ftbuy"]:not([disabled])')].find(e => /^짓기/.test(e.textContent.trim()) && e.getBoundingClientRect().width > 0);
          if (b && !dOpen && !(DF.bannerOn && DF.bannerOn())) { if (!b.hasAttribute('data-ftpt')) { document.querySelectorAll(FT_PT).forEach(x => x.removeAttribute('data-ftpt')); b.setAttribute('data-ftpt', '1'); } fortShow = true; if (glowSel !== FT_PT) glow(FT_PT); else paintGlow(); hint('지을 건물을 골라요'); }   // 금고로 지금 지을 수 있는 「짓기」 가운데 맨 위 하나[출발값] · 띠 글 · 대화가 떠 있으면 그 뒤에
          else off();   // 지을 수 있는 칸이 없으면 빛내지도 글을 띄우지도 않음(156절 · 42-487)
          if (!rt) return; } }
      if (t.guide && t.guide.k === 'upgDesk') { if (pop() === 'fac') t.guide.bk = 1; else if (t.guide.bk) { t.guide = null; if (glowSel) unglow(); hint(null); } }   /* 154절 나: 「시설」을 연 뒤 닫으면 접수대 안내는 끝(하나씩) — 그 뒤 줄 선 대사 · 다음 안내가 이어짐 */
      if (upgShow && !(upgAfter && pop())) { upgShow = false; if (glowSel === '#bookRibbon, #popClose') unglow(); hint(null); }   /* 157절: 책이 닫히면 「닫기」 반짝임 · 글을 한 번 거둠 */
      if (upgAfter && upgHold()) {   /* 157절 (42-488): 업그레이드 뒤 책이 열린 동안 — 약 1초 뒤[출발값](「업그레이드 완료」가 보인 뒤) 「닫기」 리본을 빛내고 「책을 닫아 주세요」 · 책은 저절로 닫지 않음 · 닫으면(리본 · Esc · 그 밖) 131절대로 기다리던 것이 이어짐 */
        const dOpen = !!(document.getElementById('dlg') && document.getElementById('dlg').classList.contains('open'));
        if (clock - upgAt >= 1 && !dOpen && !(root.UI.winUp && root.UI.winUp())) { const cs = '#bookRibbon, #popClose'; upgShow = true; if (glowSel !== cs) glow(cs); else paintGlow(); hint('책을 닫으면 이어서 진행돼요'); } else { if (glowSel) unglow(); hint(null); }   // 이름 창 · 대화가 떠 있으면 그동안 거둠(149절 다와 같은 결)
        return;
      }
      if (t.ph === 'upg' && !pop() && Gm.upg(s, '접수대')) { t.ph = null; say('FT0007', 2, null, { front: true }); }   /* 209절 라 (V-50 · 42-652의 곁): 책을 닫으면 줄 선 다른 대사보다 리나의 맺음말이 먼저 — 전에는 줄이 다 빈 뒤에야 나와 그 사이에 부탁의 대사가 끼었음 */
      if (upgHold()) { /* 154절 나: 접수대 안내 동안은 침공의 튜토리얼도 기다림 */ } else if (rtTick(s, t)) return;   /* 141절 가: 침공의 튜토리얼 */
      { const on = (s.raid || {}).st === 'place' && pop() === 'raid' && !Object.values(s.raid.place || {}).some(v => v != null) && !talkUp() && !(root.UI.winUp && root.UI.winUp()) && !!vis(PLACE0);   /* 167절 가-2 (V-34): 침공 날 세우기 쪽에 세운 사람이 0명이면 「알아서 세우기」를 빛냄(㉱를 이미 보았어도) · 한 명이라도 세우면 거둠 */
        if (on) { place0 = true; if (glowSel !== PLACE0) glow(PLACE0); else paintGlow(); hint('먼저 모험가를 세워요'); return; }   // [임시 글 · 출발값]
        if (place0) { place0 = false; if (glowSel === PLACE0) unglow(); hint(null); } }
      if (t.gOff && !t.guide && !blockedNow()) { const O = t.gOff, G = GUIDE[O.g.k]; if (!G || G.done(O.g)) { if (O.g.k === 'req2') t.req2Done = true; t.gOff = null; } else if ((s.week > O.w || s.gold > O.gold) && (O.g.k !== 'req2' || req2Can(s))) { t.gOff = null; t.guide = O.g; return; } }   /* 216절 나: 내려놓은 안내를 다시 가리킴 */
      if (!t.guide && !t.gOff && !t.req2Done && req2Of(s) && req2Can(s) /* 216절 나: 지명할 돈이 모자라면 아직 걸지 않음 */ && !blockedNow() && !asked(s, 'req2')) { ask(s, 'req2'); gwAdd(s, 'req2'); root.UI.say(REQ2L.concat([{ fn: () => { if (!t.guide) t.guide = { k: 'req2' }; } }])); return; }   /* 133절 나-2: 리나의 두 줄 → 안내 */   // 3차 5: 튜토리얼 다음 2명 리퀘스트도 안내
      if (t.guide && GUIDE_OFF[t.guide.k]) { t.guide = null; t.sitSel = null; unglow(); hint(null); }   // 튜-화-E: 끈 안내의 여러 단계 안내가 저장에 남아 있으면 거둠(빛남 · 한 줄 안내도 함께)
      if (t.sitSel && !root.UI.dlgBusy()) { const live = [...document.querySelectorAll(bookSel(t.sitSel))].some(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.disabled; }); sitNoT = live ? 0 : sitNoT + dt; } else sitNoT = 0;   /* 105절 덧붙임의 답 2 (P-40 · 결정 42-207 · 42-209): 장면마다 — 눌러서 나아갈 빛나는 곳이 0.6초 넘게 없으면 덮개를 띄우지 않고 시간도 세우지 않음(책이 넘어가는 찰나는 셈하지 않음) */
      if (t.pause && !(t.guide && t.guide.k === 'pts') && !(ptsSay != null && root.UI.dlgBusy())) hold(false);   // 103절 ①: 튜토리얼이 끝난 뒤 시간을 세우는 것은 점수 안내뿐 — 안내가 없는데 세워져 있으면(끈 안내 · 불러온 판 · 거둔 안내) 풂
      else if (t.pause && H.getSpeed && H.getSpeed() > 0 && !root.UI.popupName()) { t.sp = H.getSpeed(); H.setSpeed(0); }   // 103절 ①: 점수 안내 동안 배속을 눌러도 다시 세움(기본 튜토리얼과 같은 법)
      if (!SIT_OFF.has('FT0035') && !t.guide && root.UI.popupName() === 'order' && Gm.gqOn(s) && !(t.seen && t.seen.gqHi) && !root.UI.dlgBusy()) {   // 2026-11-23 4차 10 A안: 길드 의뢰 장을 처음 열면 리나 세 줄 + 종류 목록 빛남
        (t.seen = t.seen || {}).gqHi = 1; root.UI.say(lines('FT0035', 1).concat([{ fn: () => { t.sitSel = '.no-list'; glow('.no-list'); } }]), { urgent: true }); }   // 책 위에서 바로 (urgent: 책이 열려 있어도 미루지 않음)
      if (ptsSay != null && !root.UI.dlgBusy() && !(t.guide && t.guide.k === 'pts')) { ptsSay = null; (t.seen = t.seen || {}).ptsTut = s.week; t.cur = null; }   /* 132절: 대사가 끊기면(같은 판) 「본 것」으로 적고 다시 걸지 않음 — 불러온 판은 저장에 「본 것」이 없어 다시 걸림(P-39) */   // 105절 답 2 (P-39): 대사가 사라졌는데(불러오기 · 넘김) 안내가 서지 않았으면 다시 걸 수 있게
      { const pa = ptsTutWant(s, t); if (pa && gwGo(s, 'ptsTut')) { ask(s, 'pts'); ptsSay = pa.id; t.cur = pa.id; hold(true); root.UI.say(lines('PTS', 1).concat([{ fn: () => { ptsSay = null; (t.seen = t.seen || {}).ptsTut = s.week; t.cur = null; t.guide = { k: 'pts', id: pa.id, p0: Math.floor(pa.pts || 0) }; } }])); return; } }   // 5-84 가: 점수 나누기 안내(한 번)
      if (planSay && !root.UI.dlgBusy() && !(t.guide && t.guide.k === 'plan')) { planSay = false; if (!(t.seen && t.seen.planTut != null)) { (t.seen = t.seen || {}).planTut = s.week; if (!t.guide) t.guide = { k: 'plan' }; } }   /* 132절: 끊기면 대사는 다시 걸지 않고 「의뢰」 가리킴으로 이음 */   // 대사가 사라졌는데(불러오기) 안내가 서지 않았으면 다시 걸 수 있게
      /* 141절 가: 예전 「RAID:1」 두 줄과 「의뢰」 가리킴(guide raid)은 침공의 튜토리얼 ㉮로 갈음 */
      /* (141절 가: raidTutWant는 쓰지 않음) */
      if (planTutWant(s, t) && gwGo(s, 'planTut')) { ask(s, 'plan'); planSay = true; root.UI.say(lines('PLN', 1).concat([{ fn: () => { planSay = false; (t.seen = t.seen || {}).planTut = s.week; t.guide = { k: 'plan' }; } }])); return; }   /* 106절 4: 의뢰 편성 안내(한 번) — 점수 안내가 먼저(바로 위 줄이 걸리면 여기 오지 않음) */
      if (T.tapTick) T.tapTick();
      if (root.UI.winUp && root.UI.winUp()) { if (glowSel) unglow(); hint(null); return; }   /* 149절 다 (42-471): 가로막는 창이 떠 있는 동안은 여러 단계 안내 · 덮개의 가리킴도 거두고 기다림 */
      if (raidNow()) { if (glowSel) unglow(); hint(null); return; }   /* 149절 나 (42-470 · 10-55 p3): 침공 동안은 상황 안내(계약 등 t.guide · t.sitSel)를 거두고 침공이 끝난 뒤에 이어 보임 — 전에는 침공 튜토리얼(㉱)이 끝나자 그 사이 걸린 계약 안내의 덮개가 「시작」을 막고 시간을 세웠음 */
      if (t.guide && (!root.UI.dlgBusy() || T.holdDlg())) {   /* 154절 나: 대사가 줄 서 있어도(기다리게 한 것) 접수대 안내의 가리킴은 보임 */
        const G = GUIDE[t.guide.k];
        if (!G || G.done(t.guide)) { const g0 = t.guide; if (g0.k === 'upgDesk' && pop()) { upgAfter = true; upgAt = clock; }   /* 156절 가: 업그레이드를 눌러 끝나도 그 책이 닫힐 때까지 기다림 */ if (t.guide.k === 'req2') t.req2Done = true; t.guide = null; t.sitSel = null; unglow(); hint(null); if (g0.k === 'pts' && t.pause) hold(false); if (G && G.fin) G.fin(g0); return; }   // 103절 ①: 점수 안내가 끝나면(정하기 · 남겨 두고 닫기 · 점수가 빠짐 · 그 사람이 없어짐) 시간을 다시 흘림
        const sel = G.glow(t.guide);
        /* 216절 나 (K-131): 책을 열었는데 가리킬 곳이 아예 없으면(지명할 돈이 모자람 등) 1.5초 뒤 안내를 내려놓음 — 「책을 닫으면 이어서 진행돼요」만 두고, 책을 닫으면 시계 · 붙잡힌 부탁이 이어짐. 할 수 있게 되면(gBack) 다시 가리킴 */
        if (!sel && pop() && !(root.BookFX && root.BookFX.busy)) { gNoT += dt; if (gNoT >= 1.5) { gNoT = 0; t.gOff = { g: t.guide, w: s.week, gold: s.gold }; t.guide = null; t.sitSel = null; unglow(); hint(null); upgAfter = true; upgAt = clock - 1; return; } } else gNoT = 0;
        if (bookMiss('g:' + t.guide.k, sel)) { t.sitSel = null; if (glowSel) unglow(); hint(null); return; }   /* 156절 나: 책이 열려 있고 가리킬 것이 화면에 없으면 책이 닫힐 때까지 미룸(닫히면 그 자리에서 이어짐) */
        t.sitSel = sel || null; if (sel !== glowSel) glow(sel); else paintGlow(); hint(G.hint(t.guide)); return;
      }
      if (endBk && pop() && !t.sitSel && !talkUp() && root.UI.dlgWait && root.UI.dlgWait()) { endBkT += dt; if (endBkT >= END_BOOK) { endShow = true; if (glowSel !== CLOSE_PT) glow(CLOSE_PT); else paintGlow(); hint('책을 닫으면 이어서 진행돼요'); return; } } else endBkT = 0;   /* 221절 다: 줄 선 대사 · 부탁이 있을 때만 — 216절 나와 같은 글 · 같은 자리. 책은 저절로 닫지 않음(157절) */
      if (endShow) { endShow = false; if (glowSel === CLOSE_PT) unglow(); }
      hint(null);
      if (t.sitSel && !root.UI.dlgBusy()) { if (glowSel !== t.sitSel) glow(t.sitSel); else paintGlow(); }   // 누를 버튼이 안 보이면(창이 바뀜) 덮개 안전장치가 덮지 않음
      else if (glowSel && !glowUntil) unglow(); else if (glowSel) paintGlow();
      return;
    }
    if (t.pause && H.getSpeed && H.getSpeed() > 0 && !root.UI.popupName()) { t.sp = H.getSpeed(); H.setSpeed(0); }   // 기본 튜토리얼 안내 중에는 시간 멈춤 (그동안 누른 배속은 기억)
    if (!t.pause && t.resume && !root.UI.popupName() && !clkHeld() && H.getSpeed) { if (H.getSpeed() === 0) H.setSpeed(wantSp(t)); t.resume = false; }
    const W = WAIT[t.ph];
    if (later && bookOpen() && !root.UI.dlgBusy() && root.UI.fxBusy && root.UI.fxBusy()) { hint(null); if (glowSel) unglow(); return; }   // 2026-11-23 3차 1 · 2: 요리 완성 · 수락 도장 연출이 끝난 뒤에 닫기 안내
    if (later && bookOpen() && !root.UI.dlgBusy()) { hint('책을 닫으면 이어서 진행돼요'); const cs = '#bookRibbon, #popClose'; if (glowSel !== cs) glow(cs); else paintGlow(); return; }   // 2026-11-23 2차 5 · 6: 닫기를 밝힘 (전엔 빛남만 끄고 덮개가 옛 칸에 남았음)
    if (!W || root.UI.dlgBusy()) { hint(null); if (glowSel) unglow(); return; }
    if (W.tick) W.tick();
    const sel = W.glow ? W.glow() : null; if (sel !== glowSel) glow(sel); else paintGlow();
    hint(W.hint ? W.hint() : null);
    if (W.test && W.test()) { unglow(); hint(null); W.done(); }
  };
  root.Tutorial = T;
})(this);
