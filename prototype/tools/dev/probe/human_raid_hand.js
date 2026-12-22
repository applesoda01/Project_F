// 149절 바 (개발 1호 · 2026-12-19): 사람처럼 누르는 손 — 새 게임부터 첫 침공 결과 창까지 (개발 2호 10-55의 손을 따라 씀)
//   준비: 시험 사본 — prototype/tools/dev/probe/mk_test_copy.sh <prototype> <사본> 뒤 index.html을 사본에 복사.
//         시드를 고정하려면 사본의 js/main.js freshGame의 `Gm.newGame(c, (Date.now() % 1e9) >>> 0)`을
//         `Gm.newGame(c, (+(new URLSearchParams(location.search).get('seed')) || Date.now() % 1e9) >>> 0)`로 (원본은 고치지 않음)
//   node prototype/tools/dev/probe/human_raid_hand.js '<사본>/index.html?v7=1&town2=1' <OUT> [시드] [가로 1280]  → <OUT>/h.json · 그림
//   150절 (2026-12-19): 주마다 셈 — <OUT>/week.json { seed, W: {주(0부터): 새로 열린 것 · 안내 · 대사 줄 · 대사 초 · 창 · 실제 초}, clicks: {주: 대화 · 반짝임 · 그 밖} } (게임은 건드리지 않고 읽기만)
//   161절 (2026-12-21): 관찰에 fv(방어선 보기 판) · td(Tutorial.dbg — 안내의 속 상태) · 「방어 건물」(㉯) 반짝임은 이제 단추를 누름(예전에는 안내 글을 눌러 판에 들어가지 않았음 — HINTFORT=1이면 예전대로)
//         보기 판에서 누를 반짝임이 없으면 1.5초(NOCLOSE면 30초) 뒤 Esc로 나옴
//   158절 (2026-12-21): M.rib — 빛나는 「닫기」 리본을 누른 수
//   156절 (2026-12-21): NOCLOSE=1 — 책을 스스로 닫지 않는 손(누르라는 것이 없으면 기다림 · 누를 반짝임이 없는 채 30초가 지나면 그때 닫음(반짝임 없는 안내 글만 떠 있어도) · 10-58의 손). 없으면 129절의 손(할 일 없는 책은 1.5초 뒤 닫음)
//         셈 noTarget: 책이 열린 채 안내 글은 있는데 반짝임이 없는 때가 1초 넘음(「책을 닫으면」 안내는 뺌) · hold: 접수대 안내가 대사를 붙잡아 둔 때(책 뒤에 남은 대화로 세지 않음) · h.json에 Tutorial.missLog(미룬 때)
//   171절 (2026-12-22): week.json의 W[주].gw(그 주에 뜬 안내 — 규칙이 센 것) · gwLog(안내마다 조건이 된 주 from → 뜬 주 w) · UNTIL=19이면 결과 창을 닫고 그 주(n주)가 끝날 때까지 더 감
//   셈: dlgBehind(대화가 책 뒤에 4.5초 넘게 남음) · oldGuide(침공 동안 상황 안내) · w9(「침공」 갈피 안내의 누름이 먹었는가) · 결과 창
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = (process.argv[3] || '/tmp/h149') + '/', SEED = process.argv[4] || '', W = +process.argv[5] || 1280, H = W === 1920 ? 1080 : 720; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [], ev = [], t0 = Date.now(), T = () => +((Date.now() - t0) / 1000).toFixed(1);
  if (process.env.HINTFORT) await p.addInitScript(() => { window.__HINTFORT = 1; });   /* 161절: 예전 손(「방어 건물」은 안내 글을 누름) */
  p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errs.push('console ' + m.text().slice(0, 200)); });
  const NOCLOSE = !!process.env.NOCLOSE; const M = { mode: NOCLOSE ? 'noclose' : 'close1.5', noTarget: 0, noTargetTxt: [], holdMs: 0, dlgBehind: 0, dlgBehindTxt: [], oldGuide: 0, oldGuideTxt: [], esc: 0, clicks: 0, dlg: 0, glow: 0, name: 0, w9: [] };
  const save = () => { try { fs.writeFileSync(OUT + 'h.json', JSON.stringify({ M, ev, errs }, null, 1)); } catch (e) {} };
  const log = (k, o) => { ev.push(Object.assign({ t: T(), k }, o || {})); save(); };
  let shots = 0; const shot = async nm => { shots++; await p.screenshot({ path: OUT + String(shots).padStart(2, '0') + '_' + nm + '.png' }); };
  await p.goto('file://' + URL + (SEED ? '&seed=' + SEED : '')); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'new' }, '*')); await p.waitForSelector('[data-sp="new"]', { timeout: 15000 }); await p.waitForTimeout(600); await p.click('[data-sp="new"]');
  await p.waitForTimeout(3500); await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  log('seed', { seed: await p.evaluate(() => __s().seed) });
  /* 150절: 주마다 셈 — 누름은 손 쪽(KIND), 나머지는 쪽 안에서 0.1초마다 읽음(읽기만) */
  const WK = {}; let curW = 0, KIND = 'other', counting = true; const ck = k => { if (!counting) return; const r = WK[curW] || (WK[curW] = { dlg: 0, glow: 0, other: 0 }); r[k]++; };
  { const mc = p.mouse.click.bind(p.mouse), pc = p.click.bind(p), kp = p.keyboard.press.bind(p.keyboard);
    p.mouse.click = (...a) => { ck(KIND); KIND = 'other'; return mc(...a); }; p.click = (...a) => { ck(KIND); KIND = 'other'; return pc(...a); }; p.keyboard.press = (...a) => { ck(KIND); KIND = 'other'; return kp(...a); }; }
  await p.evaluate(() => {
    const WINS = [['이름 창', '#nmPop.on'], ['편지', '#royLay'], ['계약 결산 · 길드 승급', '.gupG'], ['모험가 승급', '#gupLay.on'], ['리퀘스트 완료', '#rqdLay.on'], ['튜토리얼 창', '#tutWin.on']];
    const L = window.__wl = { W: {}, seen: new Set(), gs: new Set(), win: {}, lastTx: '', dlgOpen: false, prevT: null, tutCur: null, guide: null };
    const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
    const lab = e => { const a = ['data-pop', 'data-sub', 'data-town', 'data-speed'].find(x => e.hasAttribute(x)); return a.replace('data-', '') + ':' + e.getAttribute(a) + ' ' + (e.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 12); };
    setInterval(() => { const s = window.__s && __s(); if (!s) return; const w = s.week, now = performance.now();
      const R = L.W[w] || (L.W[w] = { ms: 0, dlgMs: 0, lines: 0, open: [], guide: [], win: {} });
      if (L.prevT != null) { const d = now - L.prevT; R.ms += d; if (L.dlgOpen) R.dlgMs += d; } L.prevT = now;
      const dEl = document.getElementById('dlg'), open = !!(dEl && dEl.classList.contains('open')), tx = (document.getElementById('dlgText') || {}).textContent || '';
      if (open && tx && (!L.lastTx || !tx.startsWith(L.lastTx))) R.lines++; if (open || !tx) L.lastTx = tx; L.dlgOpen = open;
      for (const [k, sel] of WINS) { const on = !!document.querySelector(sel); if (on && !L.win[k]) R.win[k] = (R.win[k] || 0) + 1; L.win[k] = on; }
      for (const e of document.querySelectorAll('[data-pop], [data-sub], [data-town], [data-speed]')) { if (e.classList.contains('lk') || e.disabled || !vis(e)) continue; const k = lab(e), id = k.split(' ')[0]; if (L.seen.has(id)) continue; L.seen.add(id); R.open.push(k); }
      const pg = UI.popupName && UI.popupName(); if (pg && !L.seen.has('쪽:' + pg)) { L.seen.add('쪽:' + pg); R.open.push('쪽:' + pg); }
      if (s.tut && s.tut.gw && s.tut.gw.w === w) R.gw = s.tut.gw.k.slice();
      const t = s.tut || {}; for (const k of Object.keys(t.seen || {})) if (!L.gs.has(k)) { L.gs.add(k); R.guide.push(k); }
      const tc = s.tutR && s.tutR.cur; if (tc && tc !== L.tutCur) R.guide.push('걸음 ' + tc); L.tutCur = tc || L.tutCur;
      const gk = t.guide ? t.guide.k : null; if (gk && gk !== L.guide) R.guide.push('안내 ' + gk); L.guide = gk;
    }, 100);
  });
  const UNTIL = +process.env.UNTIL || 0; let done = false;
  let lastSig = '', sigAt = Date.now(), behindAt = 0, idleBookAt = 0, prevObs = '', ntAt = 0, holdAt = 0, fvAt = 0;
  const tEnd = Date.now() + 30 * 60e3;
  while (Date.now() < tEnd) {
    const o = await p.evaluate(() => {
      const s = __s(), t = s.tut || {}, R = s.raid || {}, vis = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
      const dlgEl = document.getElementById('dlg'), dlgOpen = !!(dlgEl && dlgEl.classList.contains('open'));
      const g = [...document.querySelectorAll('[data-rtpt="1"].tutGlow, .tutGlow')].find(e => vis(e)); const h = document.querySelector('.tutHint.on');
      let gc = null; if (g) { const r = (window.__HINTFORT && g.matches('[data-rdgo="fort"]') && h ? h : g).getBoundingClientRect(); gc = { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 14), el: g.outerHTML.slice(0, 70) }; }
      const nm = vis(document.querySelector('#nmPop.on .nm-ok')), tw = vis(document.querySelector('#tutWin.on [data-tw="ok"]'));
      const go = vis(document.querySelector('[data-df="go"]')), end = vis(document.querySelector('[data-df="end"]')), res = vis(document.querySelector('#defUi .dp-res'));
      const sp4 = document.querySelector('[data-speed="4"]'), sp4v = vis(sp4);
      return { week: s.week, busy: UI.dlgBusy(), cur: !!(window.__dlgCur && window.__dlgCur()), dlgOpen, dlgTxt: (document.getElementById('dlgText') || {}).textContent || '', pop: UI.popupName && UI.popupName(), hint: h ? h.textContent : null, glow: gc,
        nm: nm ? { x: nm.left + nm.width / 2, y: nm.top + nm.height / 2 } : null, tw: tw ? { x: tw.left + tw.width / 2, y: tw.top + tw.height / 2 } : null,
        rst: R.st || null, rk: R.k, placed: Object.keys(R.place || {}).length, auto: !!vis(document.querySelector('[data-rtauto]:not([disabled])')), begin: !!vis(document.querySelector('[data-rpbegin]:not([disabled])')),
        go: !!go, end: !!end, res: !!res, df: !!(window.Defense && Defense.on), guide: t.guide ? t.guide.k : null, sitSel: t.sitSel || null, rtOn: !!(Tutorial.rtOn && Tutorial.rtOn()),
        rtSeen: Object.keys(t.seen || {}).filter(k => /^rt/.test(k)).map(k => k + ':' + t.seen[k]).join(' '), spd: __spd(), sp4: sp4v ? { x: sp4v.left + sp4v.width / 2, y: sp4v.top + sp4v.height / 2, on: sp4.classList.contains('on') || sp4.classList.contains('active') } : null,
        hold: !!(Tutorial.holdDlg && Tutorial.holdDlg()), fv: !!(window.Defense && Defense.viewOn && Defense.viewOn()), td: Tutorial.dbg ? Tutorial.dbg() : null, place: !!document.querySelector('#placeLay.on'), items: (s.place && s.place.items || []).length, winUp: !!(UI.winUp && UI.winUp()), base: !!t.base, tutR: s.tutR ? (s.tutR.cur || (s.tutR.end ? 'end' : '')) : null };
    });
    curW = o.week;
    const obs = JSON.stringify([o.week, o.hint, o.glow && o.glow.el, o.guide, o.rtSeen, o.rst, o.pop, !!o.nm, o.dlgOpen, o.busy, o.tutR, o.fv]);
    if (obs !== prevObs && process.env.SHOTW && o.week + 1 === +process.env.SHOTW && (M._sw = (M._sw || 0) + 1) <= 16) await shot('w' + process.env.SHOTW + '_' + M._sw);   /* 154절: SHOTW=9이면 그 주에 보이는 것이 바뀔 때마다 한 장(16장까지) */
    if (obs !== prevObs) { prevObs = obs; log('o', { w: o.week, hint: o.hint, glow: o.glow && o.glow.el, guide: o.guide, rt: o.rtSeen, rst: o.rst, pop: o.pop, nm: !!o.nm, dlg: o.dlgOpen, busy: o.busy, txt: o.dlgTxt.slice(0, 30), tutR: o.tutR, win: o.winUp, fv: o.fv, td: o.td }); }
    // 옛 안내가 침공(코앞 · 싸움) 동안 걸리면 셈
    if ((o.rst === 'place' || o.rst === 'live' || o.df) && o.guide && !o.rtOn) { if (!M._og) { M._og = 1; M.oldGuide++; M.oldGuideTxt.push({ w: o.week, guide: o.guide, hint: o.hint, rst: o.rst }); log('oldGuide', { guide: o.guide, hint: o.hint, rst: o.rst }); await shot('oldGuide'); } } else M._og = 0;
    /* 156절: 책 위에 가리킬 것 없는 안내 · 접수대 안내가 붙잡은 때 */
    if (o.pop && o.hint && !o.glow && !o.busy && !/책을 닫으면/.test(o.hint)) { if (!ntAt) ntAt = Date.now(); else if (ntAt > 0 && Date.now() - ntAt > 1000) { ntAt = -1; M.noTarget++; M.noTargetTxt.push({ w: o.week, pop: o.pop, hint: o.hint }); log('noTarget', { w: o.week, pop: o.pop, hint: o.hint }); await shot('noTarget'); } } else ntAt = 0;
    if (o.hold && o.busy) { if (!holdAt) { holdAt = Date.now(); log('holdOn', { w: o.week, pop: o.pop }); } } else if (holdAt) { M.holdMs += Date.now() - holdAt; log('holdOff', { w: o.week, ms: Date.now() - holdAt }); holdAt = 0; }
    // 대화가 책 뒤에 남음: 바쁨 · 대화 창 닫힘 · 책 열림이 4.5초(장면 사이 쉼 2.2초 + 첫 줄 대기 1.0초보다 길게 — 그 사이는 정상)
    if (o.busy && !o.dlgOpen && o.pop && !o.nm && !o.tw && !o.hold) { if (!behindAt) behindAt = Date.now(); else if (Date.now() - behindAt > 4500) { M.dlgBehind++; M.dlgBehindTxt.push({ w: o.week, pop: o.pop }); log('dlgBehind', { pop: o.pop, w: o.week }); await shot('dlgBehind'); await p.keyboard.press('Escape'); M.esc++; behindAt = 0; await p.waitForTimeout(500); continue; } } else behindAt = 0;
    if (UNTIL && done && o.week >= UNTIL) break;
    if (o.end && done) { await p.click('[data-df="end"]').catch(() => {}); await p.waitForTimeout(800); continue; }
    if (o.end) { log('result', { w: o.week, res: await p.evaluate(() => JSON.stringify((__s().raid.res || []).slice(-1))) }); await p.waitForTimeout(800); await shot('result'); if (UNTIL) { done = true; continue; } break; }
    if (o.nm) { M.name++; log('name', { w: o.week, hint: o.hint }); await p.mouse.click(o.nm.x, o.nm.y); await p.waitForTimeout(600); continue; }
    if (o.tw) { log('tutWin', { w: o.week }); await p.mouse.click(o.tw.x, o.tw.y); await p.waitForTimeout(500); continue; }
    if (o.dlgOpen) { M.dlg++; KIND = 'dlg'; await p.click('#dlg', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(330); continue; }
    if (o.go) { log('go', { w: o.week }); await p.click('[data-df="go"]'); await p.waitForTimeout(600); continue; }
    if (o.glow) {
      const w9 = /「침공」 갈피|침공」 갈피/.test(o.hint || '') || /data-pop="req"/.test(o.glow.el) && o.rst === 'notice';
      const before = JSON.stringify([o.hint, o.glow.el, o.pop, o.rtSeen]);
      M.glow++; if (/id="bookRibbon"/.test(o.glow.el || '')) M.rib = (M.rib || 0) + 1;   /* 158절: 「닫기」 리본을 누른 수 */ KIND = 'glow'; await p.mouse.click(o.glow.x, o.glow.y); await p.waitForTimeout(700);
      const af = await p.evaluate(() => { const h = document.querySelector('.tutHint.on'), g = document.querySelector('.tutGlow'); const t = __s().tut || {}; return JSON.stringify([h ? h.textContent : null, g ? g.outerHTML.slice(0, 70) : null, UI.popupName && UI.popupName(), Object.keys(t.seen || {}).filter(k => /^rt/.test(k)).map(k => k + ':' + t.seen[k]).join(' ')]); });
      if (w9 || /침공/.test(o.hint || '')) { M.w9.push({ w: o.week, hint: o.hint, el: o.glow.el, nm: !!o.nm, moved: af !== before }); }
      log('click', { hint: o.hint, el: o.glow.el, moved: af !== before }); continue;
    }
    if (o.rst === 'place' && o.pop === 'raid' && !o.rtOn) { if (!o.placed && o.auto) { await p.click('[data-rtauto]'); log('auto', { w: o.week }); await p.waitForTimeout(600); continue; } if (o.begin) { log('begin', { w: o.week }); await shot('begin'); await p.click('[data-rpbegin]'); await p.waitForTimeout(1500); continue; } }
    if (o.place) { const n0 = o.items; for (const [fx, fy] of [[.45, .62], [.55, .6], [.4, .55], [.6, .7], [.5, .5], [.35, .65], [.65, .55], [.5, .72]]) { await p.mouse.move(W * fx, H * fy); await p.waitForTimeout(150); await p.mouse.click(W * fx, H * fy); await p.waitForTimeout(500); const n = await p.evaluate(() => (__s().place.items || []).length); if (n > n0) break; } await p.waitForTimeout(800); continue; }
    if (o.pop && /책을 닫으면/.test(o.hint || '')) { await p.keyboard.press('Escape'); M.esc++; log('closeBook', { w: o.week }); await p.waitForTimeout(600); continue; }
    if (o.fv) { if (!fvAt) { fvAt = Date.now(); log('fvOn', { w: o.week }); } } else if (fvAt) { const ms = Date.now() - fvAt; M.fv = (M.fv || []).concat([{ w: o.week, ms }]); log('fvOff', { w: o.week, ms }); fvAt = 0; }   /* 161절: 방어선 보기 판에 머문 때 */
    if ((o.pop || o.fv) && (NOCLOSE ? !o.glow && !o.dlgOpen : !o.busy && !o.glow) && !(o.rst === 'place' && o.pop === 'raid')) { if (!idleBookAt) idleBookAt = Date.now(); else if (Date.now() - idleBookAt > (NOCLOSE ? 30000 : 1500)) { await p.keyboard.press('Escape'); M.esc++; log('escIdle', { pop: o.pop, w: o.week }); idleBookAt = 0; await p.waitForTimeout(500); continue; } } else idleBookAt = 0;
    if (o.sp4 && o.spd > 0 && o.spd < 4 && !o.busy && !o.pop) { await p.mouse.click(o.sp4.x, o.sp4.y); await p.waitForTimeout(200); }
    const sig = JSON.stringify([o.week, o.hint, o.glow && o.glow.el, o.pop, o.busy, o.dlgOpen, o.rst, o.df, o.placed]);
    if (sig !== lastSig) { lastSig = sig; sigAt = Date.now(); }
    if (!o.df && Date.now() - sigAt > 45000) { log('stall', o); await shot('stall'); sigAt = Date.now(); }
    await p.waitForTimeout(250);
  }
  counting = false; { const wl = await p.evaluate(() => { const L = window.__wl; return L ? L.W : null; }).catch(() => null), gwl = await p.evaluate(() => Tutorial.gwLog || null).catch(() => null); fs.writeFileSync(OUT + 'week.json', JSON.stringify({ seed: (ev.find(e => e.k === 'seed') || {}).seed, W: wl, gwLog: gwl, clicks: WK, result: ev.find(e => e.k === 'result') || null }, null, 1)); }
  try { M.missLog = await p.evaluate(() => Tutorial.missLog || []); } catch (e) {}
  delete M._og; delete M._sw; save(); console.log(JSON.stringify(M)); console.log('errs', errs.length, errs.slice(0, 5)); await b.close();
})();
