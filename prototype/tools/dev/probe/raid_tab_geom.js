const { chromium } = require('playwright'); const fs = require('fs');
const [URL, SAVE, OUT] = process.argv.slice(2); const res = {}; const L = (k, v) => { res[k] = v; fs.writeFileSync(OUT + '/look78.json', JSON.stringify(res, null, 1)); }; const W = +(process.env.W || 1920), H = +(process.env.H || 1080), TAG = process.env.TAG || 'a';
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: W, height: H } }); const ls = JSON.parse(fs.readFileSync(SAVE, 'utf8')); const errs = [];
  await ctx.addInitScript(ls => { try { if (!sessionStorage.getItem('__ld')) { for (const k in ls) localStorage.setItem(k, ls[k]); sessionStorage.setItem('__ld', '1'); } } catch (e) {} }, ls);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(String(e).slice(0, 300))); p.on('requestfailed', r => { const u = r.url(); if (!/title\.html|fonts\.g/.test(u)) errs.push('FAIL ' + u.split('/').pop()); });
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(1500);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'load' }, '*')); await p.waitForTimeout(1500); await p.click('[data-sp="load"]', { timeout: 8000 }); await p.waitForTimeout(3000);
  for (let k = 0; k < 30; k++) { const busy = await p.evaluate(() => { const nb = document.querySelector('#nmPop.on .nm-ok'); if (nb) { nb.click(); return true; } if (UI.dlgBusy()) { UI.advance(); return true; } return false; }); if (!busy) break; await p.waitForTimeout(400); }
  const G = () => p.evaluate(() => { const R = e => { if (!e) return null; const r = e.getBoundingClientRect(); return [+r.left.toFixed(1), +r.top.toFixed(1), +r.width.toFixed(1), +r.height.toFixed(1)]; }; const kid = q => { const e = document.querySelector(q); return e ? [...e.children].map(R) : null; };
    return { L: R(document.querySelector('.rt-L')), Lk: kid('.rt-L'), Rr: R(document.querySelector('.rt-R')), Rk: kid('.rt-R'), rows: [...document.querySelectorAll('.rt-R .rx-row')].map(e => +e.getBoundingClientRect().height.toFixed(1)), w: R(document.querySelector('.rt-w')), pp: R(document.querySelector('.rt-pp')), ln: [...document.querySelectorAll('.rt-ln')].map(R), sl: R(document.querySelector('.rt-ln .sl')), go: R(document.querySelector('.rt-go')), auto: R(document.querySelector('[data-rtauto]')), tab: R(document.querySelector('#bookSub .rt-tab')), dot: R(document.querySelector('.rt-dot')), title: document.getElementById('bookTitle').textContent, subs: [...document.querySelectorAll('#bookSub button')].map(x => x.textContent), scr: [...document.querySelectorAll('#popBody .bk-l, #popBody .bk-r')].map(e => [e.scrollHeight, e.clientHeight]) }; });
  await p.evaluate(() => { __sp(0); const g = __s(), t = g.tut; if (t) { t.guide = null; t.sitSel = null; (t.seen = t.seen || {}).raidTut = 1; } const R = g.raid; R.scout = 2; g.week = R.at - 3; g.tick = g.week * GuildGame.BPW(g) + 5; g.mats.mat_hunt_F = 11; g.gold = 300; R.ops = Object.assign(R.ops || {}, { opNest: { done: true, size: 1 } }); UI.open('req'); });
  await p.waitForTimeout(900); L('reqDot', await p.evaluate(() => !!document.querySelector('#bookSub .rt-tab .rt-dot')));
  await p.click('#bookSub .rt-tab'); await p.waitForTimeout(1200); await p.screenshot({ path: OUT + '/' + TAG + '_prep.png' }); L('prep', await G());
  // 1주 전: 세우기 열림
  await p.evaluate(() => { const g = __s(), R = g.raid; g.week = R.at - 1; g.tick = R.at * GuildGame.BPW(g) - 60; UI.repop(); }); await p.waitForTimeout(500);
  const pb = await p.$('[data-rdgo="place"]:not([disabled])'); L('placeBtn', !!pb); if (pb) { await pb.click(); await p.waitForTimeout(800); }
  await p.screenshot({ path: OUT + '/' + TAG + '_place0.png' }); L('place0', await G());
  const a = await p.$('.rt-pp:not(.no)'); if (a) { await a.click(); await p.waitForTimeout(400); const tg = await p.$('.sl.tg'); L('tg', !!tg); if (tg) { await tg.click(); await p.waitForTimeout(500); } }
  await p.click('[data-rtauto]').catch(() => {}); await p.waitForTimeout(500); const a2 = await p.$('.rt-pp:not(.no):not(.put)') || await p.$('.rt-pp:not(.no)'); if (a2) { await a2.click(); await p.waitForTimeout(400); }
  await p.screenshot({ path: OUT + '/' + TAG + '_place1.png' }); L('place1', await G());
  // 코앞(배치를 기다림)
  await p.evaluate(() => { const g = __s(), R = g.raid; R.st = 'place'; UI.repop(); }); await p.waitForTimeout(500); await p.screenshot({ path: OUT + '/' + TAG + '_place2.png' }); L('place2', await G());
  L('errs', errs); await b.close(); })();
