const { chromium } = require('playwright'); const fs = require('fs');
const [URL, SAVE, OUT] = process.argv.slice(2); const res = {}; const L = (k, v) => { res[k] = v; fs.writeFileSync(OUT + '/raid_tut.json', JSON.stringify(res, null, 1)); }; const W = +(process.env.W || 1920), H = +(process.env.H || 1080), TAG = process.env.TAG || 'a';
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } }); const ls = JSON.parse(fs.readFileSync(SAVE, 'utf8')); const errs = [];
  await ctx.addInitScript(ls => { try { if (!sessionStorage.getItem('__ld')) { for (const k in ls) localStorage.setItem(k, ls[k]); sessionStorage.setItem('__ld', '1'); } } catch (e) {} }, ls);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('requestfailed', r => { const u = r.url(); if (!/title\.html|fonts\.g/.test(u)) errs.push('FAIL ' + u.split('/').pop()); });
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'load' }, '*')); await p.waitForTimeout(1500); await p.click('[data-sp="load"]', { timeout: 8000 }); await p.waitForTimeout(2500);
  const seq = []; let last = '';
  for (let k = 0; k < +(process.env.N || 160); k++) {
    const st = await p.evaluate(() => { const h = document.querySelector('.tutHint.on'), g = [...document.querySelectorAll('.tutGlow')].map(e => e.getAttribute('data-rdgo') || e.getAttribute('data-pop') || e.getAttribute('data-rx') || e.className.split(' ').slice(0, 2).join('.')); return { dlg: UI.dlgBusy() ? (document.getElementById('dlgText') || {}).textContent : null, hint: h ? h.textContent : null, glow: g, pop: UI.popupName(), wk: window.__s().week, rt: Tutorial.rtOn && Tutorial.rtOn(), seen: JSON.stringify(Object.fromEntries(Object.entries(window.__s().tut.seen || {}).filter(([k]) => /^rt/.test(k)))), sp: window.__spd(), df: !!(window.Defense && Defense.on) }; });
    const key = JSON.stringify([st.dlg, st.hint, st.glow, st.pop]); if (key !== last) { last = key; seq.push(st); L('seq', seq); }
    if (st.dlg) { await p.evaluate(() => UI.advance()); await p.waitForTimeout(350); continue; }
    if (st.hint && st.glow.length) { const tgt = await p.evaluate(() => { const e = document.querySelector('.tutGlow'); if (!e) return null; const bad = e.matches('[data-rdgo="fort"]'); const r = e.getBoundingClientRect(); return bad ? { x: 960, y: 1050 } : { x: r.x + r.width / 2, y: r.y + Math.min(r.height / 2, 14) }; }); if (tgt) await p.mouse.click(tgt.x, tgt.y); await p.waitForTimeout(500); continue; }
    if (process.env.DRIVE && st.rt) { await p.waitForTimeout(400); continue; }
    if (process.env.DRIVE) { const r = await p.evaluate(k => { const s = window.__s(), R = s.raid || {}, nm = document.querySelector('#nmPop.on .nm-ok'); if (nm) { nm.click(); return 'nm'; }
        const tw = document.querySelector('#tutWin.on [data-tw="ok"]'); if (tw) { tw.click(); return 'tw'; }
        const vv = e => e && e.getBoundingClientRect().width > 0; const res = document.querySelector('#defUi .dp-res .okb, #defUi .dp-res [data-df="end"]'); if (vv(res)) { window.__w = (window.__w || 0) + 1; if (window.__w < 8) return 'waitRes'; window.__w = 0; res.click(); return 'end'; }
        const go = document.querySelector('#defUi [data-df="go"]'); if (vv(go)) { window.__w = (window.__w || 0) + 1; if (window.__w < 8) return 'waitGo'; window.__w = 0; go.click(); return 'go'; }
        if (R.st === 'place') { if (UI.popupName() !== 'raid') { UI.open('raid'); return 'openPlace'; } const au = document.querySelector('[data-rtauto]:not([disabled])'); const st = document.querySelector('.rt-go:not([disabled])'); if (au && !s.__au) { s.__au = 1; au.click(); return 'auto'; } if (st) { st.click(); return 'start'; } return 'placeWait'; }
        if (UI.popupName() && UI.popupName() !== 'raid') { UI.close(); return 'close'; }
        if (UI.popupName() === 'raid') { if (k % 6 === 5) { UI.close(); return 'closeRaid'; } return 'raidOpen'; }
        if (k % 10 === 0 && R.st === 'notice') { UI.open('raid'); return 'peek'; }
        if (!window.__spd()) window.__sp(8); return 'run'; }, k); if (r !== 'run' && r !== 'raidOpen') seq.push({ act: r, k }); }
    await p.waitForTimeout(400);
  }
  L('errs', errs.filter(e => !/sk_|fonts|FAIL/.test(e))); await p.screenshot({ path: OUT + '/rt_end.png' }); await b.close(); })();
