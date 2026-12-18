// 149절 바 (개발 1호 · 2026-12-19): 사람처럼 누르는 손 — 새 게임부터 첫 침공 결과 창까지 (개발 2호 10-55의 손을 따라 씀)
//   준비: 시험 사본 — prototype/tools/dev/probe/mk_test_copy.sh <prototype> <사본> 뒤 index.html을 사본에 복사.
//         시드를 고정하려면 사본의 js/main.js freshGame의 `Gm.newGame(c, (Date.now() % 1e9) >>> 0)`을
//         `Gm.newGame(c, (+(new URLSearchParams(location.search).get('seed')) || Date.now() % 1e9) >>> 0)`로 (원본은 고치지 않음)
//   node prototype/tools/dev/probe/human_raid_hand.js '<사본>/index.html?v7=1&town2=1' <OUT> [시드] [가로 1280]  → <OUT>/h.json · 그림
//   셈: dlgBehind(대화가 책 뒤에 4.5초 넘게 남음) · oldGuide(침공 동안 상황 안내) · w9(「침공」 갈피 안내의 누름이 먹었는가) · 결과 창
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = (process.argv[3] || '/tmp/h149') + '/', SEED = process.argv[4] || '', W = +process.argv[5] || 1280, H = W === 1920 ? 1080 : 720; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [], ev = [], t0 = Date.now(), T = () => +((Date.now() - t0) / 1000).toFixed(1);
  p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND|Failed to load resource/.test(m.text())) errs.push('console ' + m.text().slice(0, 200)); });
  const M = { dlgBehind: 0, dlgBehindTxt: [], oldGuide: 0, oldGuideTxt: [], esc: 0, clicks: 0, dlg: 0, glow: 0, name: 0, w9: [] };
  const save = () => { try { fs.writeFileSync(OUT + 'h.json', JSON.stringify({ M, ev, errs }, null, 1)); } catch (e) {} };
  const log = (k, o) => { ev.push(Object.assign({ t: T(), k }, o || {})); save(); };
  let shots = 0; const shot = async nm => { shots++; await p.screenshot({ path: OUT + String(shots).padStart(2, '0') + '_' + nm + '.png' }); };
  await p.goto('file://' + URL + (SEED ? '&seed=' + SEED : '')); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'new' }, '*')); await p.waitForSelector('[data-sp="new"]', { timeout: 15000 }); await p.waitForTimeout(600); await p.click('[data-sp="new"]');
  await p.waitForTimeout(3500); await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  log('seed', { seed: await p.evaluate(() => __s().seed) });
  let lastSig = '', sigAt = Date.now(), behindAt = 0, idleBookAt = 0, prevObs = '';
  const tEnd = Date.now() + 30 * 60e3;
  while (Date.now() < tEnd) {
    const o = await p.evaluate(() => {
      const s = __s(), t = s.tut || {}, R = s.raid || {}, vis = e => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 ? r : null; };
      const dlgEl = document.getElementById('dlg'), dlgOpen = !!(dlgEl && dlgEl.classList.contains('open'));
      const g = [...document.querySelectorAll('[data-rtpt="1"].tutGlow, .tutGlow')].find(e => vis(e)); const h = document.querySelector('.tutHint.on');
      let gc = null; if (g) { const r = (g.matches('[data-rdgo="fort"]') && h ? h : g).getBoundingClientRect(); gc = { x: r.left + r.width / 2, y: r.top + Math.min(r.height / 2, 14), el: g.outerHTML.slice(0, 70) }; }
      const nm = vis(document.querySelector('#nmPop.on .nm-ok')), tw = vis(document.querySelector('#tutWin.on [data-tw="ok"]'));
      const go = vis(document.querySelector('[data-df="go"]')), end = vis(document.querySelector('[data-df="end"]')), res = vis(document.querySelector('#defUi .dp-res'));
      const sp4 = document.querySelector('[data-speed="4"]'), sp4v = vis(sp4);
      return { week: s.week, busy: UI.dlgBusy(), cur: !!(window.__dlgCur && window.__dlgCur()), dlgOpen, dlgTxt: (document.getElementById('dlgText') || {}).textContent || '', pop: UI.popupName && UI.popupName(), hint: h ? h.textContent : null, glow: gc,
        nm: nm ? { x: nm.left + nm.width / 2, y: nm.top + nm.height / 2 } : null, tw: tw ? { x: tw.left + tw.width / 2, y: tw.top + tw.height / 2 } : null,
        rst: R.st || null, rk: R.k, placed: Object.keys(R.place || {}).length, auto: !!vis(document.querySelector('[data-rtauto]:not([disabled])')), begin: !!vis(document.querySelector('[data-rpbegin]:not([disabled])')),
        go: !!go, end: !!end, res: !!res, df: !!(window.Defense && Defense.on), guide: t.guide ? t.guide.k : null, sitSel: t.sitSel || null, rtOn: !!(Tutorial.rtOn && Tutorial.rtOn()),
        rtSeen: Object.keys(t.seen || {}).filter(k => /^rt/.test(k)).map(k => k + ':' + t.seen[k]).join(' '), spd: __spd(), sp4: sp4v ? { x: sp4v.left + sp4v.width / 2, y: sp4v.top + sp4v.height / 2, on: sp4.classList.contains('on') || sp4.classList.contains('active') } : null,
        place: !!document.querySelector('#placeLay.on'), items: (s.place && s.place.items || []).length, winUp: !!(UI.winUp && UI.winUp()), base: !!t.base, tutR: s.tutR ? (s.tutR.cur || (s.tutR.end ? 'end' : '')) : null };
    });
    const obs = JSON.stringify([o.week, o.hint, o.glow && o.glow.el, o.guide, o.rtSeen, o.rst, o.pop, !!o.nm, o.dlgOpen, o.busy, o.tutR]);
    if (obs !== prevObs) { prevObs = obs; log('o', { w: o.week, hint: o.hint, glow: o.glow && o.glow.el, guide: o.guide, rt: o.rtSeen, rst: o.rst, pop: o.pop, nm: !!o.nm, dlg: o.dlgOpen, busy: o.busy, txt: o.dlgTxt.slice(0, 30), tutR: o.tutR, win: o.winUp }); }
    // 옛 안내가 침공(코앞 · 싸움) 동안 걸리면 셈
    if ((o.rst === 'place' || o.rst === 'live' || o.df) && o.guide && !o.rtOn) { if (!M._og) { M._og = 1; M.oldGuide++; M.oldGuideTxt.push({ w: o.week, guide: o.guide, hint: o.hint, rst: o.rst }); log('oldGuide', { guide: o.guide, hint: o.hint, rst: o.rst }); await shot('oldGuide'); } } else M._og = 0;
    // 대화가 책 뒤에 남음: 바쁨 · 대화 창 닫힘 · 책 열림이 4.5초(장면 사이 쉼 2.2초 + 첫 줄 대기 1.0초보다 길게 — 그 사이는 정상)
    if (o.busy && !o.dlgOpen && o.pop && !o.nm && !o.tw) { if (!behindAt) behindAt = Date.now(); else if (Date.now() - behindAt > 4500) { M.dlgBehind++; M.dlgBehindTxt.push({ w: o.week, pop: o.pop }); log('dlgBehind', { pop: o.pop, w: o.week }); await shot('dlgBehind'); await p.keyboard.press('Escape'); M.esc++; behindAt = 0; await p.waitForTimeout(500); continue; } } else behindAt = 0;
    if (o.end) { log('result', { w: o.week, res: await p.evaluate(() => JSON.stringify((__s().raid.res || []).slice(-1))) }); await p.waitForTimeout(800); await shot('result'); break; }
    if (o.nm) { M.name++; log('name', { w: o.week, hint: o.hint }); await p.mouse.click(o.nm.x, o.nm.y); await p.waitForTimeout(600); continue; }
    if (o.tw) { log('tutWin', { w: o.week }); await p.mouse.click(o.tw.x, o.tw.y); await p.waitForTimeout(500); continue; }
    if (o.dlgOpen) { M.dlg++; await p.click('#dlg', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(330); continue; }
    if (o.go) { log('go', { w: o.week }); await p.click('[data-df="go"]'); await p.waitForTimeout(600); continue; }
    if (o.glow) {
      const w9 = /「침공」 갈피|침공」 갈피/.test(o.hint || '') || /data-pop="req"/.test(o.glow.el) && o.rst === 'notice';
      const before = JSON.stringify([o.hint, o.glow.el, o.pop, o.rtSeen]);
      M.glow++; await p.mouse.click(o.glow.x, o.glow.y); await p.waitForTimeout(700);
      const af = await p.evaluate(() => { const h = document.querySelector('.tutHint.on'), g = document.querySelector('.tutGlow'); const t = __s().tut || {}; return JSON.stringify([h ? h.textContent : null, g ? g.outerHTML.slice(0, 70) : null, UI.popupName && UI.popupName(), Object.keys(t.seen || {}).filter(k => /^rt/.test(k)).map(k => k + ':' + t.seen[k]).join(' ')]); });
      if (w9 || /침공/.test(o.hint || '')) { M.w9.push({ w: o.week, hint: o.hint, el: o.glow.el, nm: !!o.nm, moved: af !== before }); }
      log('click', { hint: o.hint, el: o.glow.el, moved: af !== before }); continue;
    }
    if (o.rst === 'place' && o.pop === 'raid' && !o.rtOn) { if (!o.placed && o.auto) { await p.click('[data-rtauto]'); log('auto', { w: o.week }); await p.waitForTimeout(600); continue; } if (o.begin) { log('begin', { w: o.week }); await shot('begin'); await p.click('[data-rpbegin]'); await p.waitForTimeout(1500); continue; } }
    if (o.place) { const n0 = o.items; for (const [fx, fy] of [[.45, .62], [.55, .6], [.4, .55], [.6, .7], [.5, .5], [.35, .65], [.65, .55], [.5, .72]]) { await p.mouse.move(W * fx, H * fy); await p.waitForTimeout(150); await p.mouse.click(W * fx, H * fy); await p.waitForTimeout(500); const n = await p.evaluate(() => (__s().place.items || []).length); if (n > n0) break; } await p.waitForTimeout(800); continue; }
    if (o.pop && /책을 닫으면/.test(o.hint || '')) { await p.keyboard.press('Escape'); M.esc++; log('closeBook', { w: o.week }); await p.waitForTimeout(600); continue; }
    if (o.pop && !o.busy && !o.glow && !(o.rst === 'place' && o.pop === 'raid')) { if (!idleBookAt) idleBookAt = Date.now(); else if (Date.now() - idleBookAt > 1500) { await p.keyboard.press('Escape'); M.esc++; log('escIdle', { pop: o.pop, w: o.week }); idleBookAt = 0; await p.waitForTimeout(500); continue; } } else idleBookAt = 0;
    if (o.sp4 && o.spd > 0 && o.spd < 4 && !o.busy && !o.pop) { await p.mouse.click(o.sp4.x, o.sp4.y); await p.waitForTimeout(200); }
    const sig = JSON.stringify([o.week, o.hint, o.glow && o.glow.el, o.pop, o.busy, o.dlgOpen, o.rst, o.df, o.placed]);
    if (sig !== lastSig) { lastSig = sig; sigAt = Date.now(); }
    if (!o.df && Date.now() - sigAt > 45000) { log('stall', o); await shot('stall'); sigAt = Date.now(); }
    await p.waitForTimeout(250);
  }
  delete M._og; save(); console.log(JSON.stringify(M)); console.log('errs', errs.length, errs.slice(0, 5)); await b.close();
})();
