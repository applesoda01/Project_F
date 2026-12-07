// 83절 (2026-12-07 계산기): 이어서 여는 튜토리얼(tut,seq 1)을 「안내대로 누르는 손」으로 처음부터 「끝」 뒤 5주까지 — 멈추는 걸음 · 끝나지 않는 안내가 없는지 · 창마다 찍음 (Playwright · qa_first10.js의 꼴)
//   준비: 시험 사본 — prototype을 통째로 복사하고 그 사본의 js/main.js `Lobby.update(s, 0); Director.init(s); UI.hud();` 앞에 `window.__s = () => s; window.__sp = v => setSpeed(v);` (원본은 고치지 않음)
//   node prototype/tools/dev/tut_hand.js <사본의 index.html> <찍을 폴더> [가로 1280]
const { chromium } = require('playwright'); const fs = require('fs');
const URL = process.argv[2], OUT = (process.argv[3] || '/tmp/tut_hand') + '/', W = +process.argv[4] || 1280, H = W === 1920 ? 1080 : 720; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [], ev = [], t0 = Date.now(), T = () => +((Date.now() - t0) / 1000).toFixed(1);
  p.on('pageerror', e => errs.push('PAGE ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push('console ' + m.text().slice(0, 200)); });
  const log = (k, o) => { ev.push(Object.assign({ t: T(), k }, o || {})); };
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'new' }, '*')); await p.waitForSelector('[data-sp="new"]', { timeout: 15000 }); await p.waitForTimeout(600); await p.click('[data-sp="new"]');
  await p.waitForTimeout(3500); await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  const hand = {}; let shots = 0, lastKey = '', stallAt = Date.now(), endW = null, lastCur = 'x', winN = 0, sped = false;
  const shot = async nm => { shots++; await p.screenshot({ path: OUT + String(shots).padStart(2, '0') + '_' + nm + '.png' }); };
  const tEnd = Date.now() + 14 * 60e3;
  for (let i = 0; i < 6000 && Date.now() < tEnd; i++) {
    const st = await p.evaluate(() => { const s = __s(), t = s.tut || {}, R = s.tutR || {};
      const g = [...document.querySelectorAll('.tutGlow')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0; })[0]; let c = null; if (g) { const r = g.getBoundingClientRect(); c = [r.left + r.width / 2, r.top + r.height / 2, g.outerHTML.slice(0, 80)]; }
      const nx = document.getElementById('dlgNext'), h = document.querySelector('.tutHint.on'), win = document.querySelector('#tutWin.on');
      return { busy: UI.dlgBusy(), txt: (document.getElementById('dlgText') || {}).textContent, win: win ? win.innerText.replace(/\s+/g, ' ') : null, cur: R.cur || null, done: R.done || {}, ack: R.ack || {}, end: R.end ? R.end.week : null, pass: R.pass || null, earn: R.pass ? R.pass.earn : null,
        ph: t.ph, base: !!t.base, hint: h ? h.textContent : null, goal: (document.getElementById('goalBox') || {}).innerText, week: s.week, tick: s.tick, gold: Math.round(s.gold), place: !!document.querySelector('#placeLay.on'), items: s.place.items.length, glow: c, pop: UI.popupName && UI.popupName(),
        board: s.active.filter(x => x.nw && x.q && x.q.rq == null && !(x.q.tutorial)).length, gifts: JSON.stringify(s.gifts || {}), mats19: (s.mats || {}).mat_x019 || 0 }; });
    const key = [st.cur, st.ph, st.busy, !!st.win, st.hint, st.pop, st.week].join('|');
    if (key !== lastKey) { lastKey = key; stallAt = Date.now(); }
    if (st.cur !== lastCur) { lastCur = st.cur; log('cur', { cur: st.cur, week: st.week + 1, tick: st.tick, gold: st.gold, goal: st.goal }); if (st.cur) { await p.waitForTimeout(400); await shot('open_' + st.cur); } }
    if (st.end != null && st.base) { if (endW == null) { endW = st.week; log('end', { week: st.week + 1, gold: st.gold, gifts: st.gifts, pass: st.pass }); await shot('end'); }
      if (!sped) { await p.evaluate(() => window.__sp(8)); sped = true; }   // 「끝」 뒤 5주는 시간만 봄 — 시험의 손에서만 8배속
      if (Date.now() - (hand.lw || 0) > 15000) { hand.lw = Date.now(); log('wk', await p.evaluate(() => { const s = __s(); return { week: s.week + 1, tick: s.tick, gold: Math.round(s.gold), busy: UI.dlgBusy(), pop: UI.popupName && UI.popupName(), town: !!(window.Town && Town.active), tut: Tutorial.active(), boardN: s.active.length, advs: s.advs.length }; })); }
      if (st.week >= endW + 5) { log('after5', { week: st.week + 1, gold: st.gold }); break; }
      if (st.pop && !st.busy && !st.win) { await p.keyboard.press('Escape'); await p.waitForTimeout(300); } }   // 「끝」 뒤에는 안내가 없음 — 책이 열려 시간이 멈추지 않게 닫고 흘려 봄(평소 목표의 반짝임은 누르지 않음 · 새 모험가의 이름 창은 확인) }
    if (st.win) { winN++; log('win', { text: st.win, cur: st.cur, gold: st.gold, gifts: st.gifts, mats19: st.mats19 }); await shot('win_' + winN); const bt = await p.$('#tutWin.on [data-tw="ok"]'); if (bt) await bt.click(); await p.waitForTimeout(400); continue; }
    { const nb = await p.evaluate(() => { const b = document.querySelector('#nmPop.on .nm-ok'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); if (nb) { log('name'); await p.mouse.click(nb.x, nb.y); await p.waitForTimeout(600); continue; } }   // 이름 창이 대화 위에 뜨면 이름 창부터(사람도 「이대로」를 먼저 누름)
    if (st.busy) { if (Date.now() - stallAt > 25000) { log('stallBusy', { txt: st.txt, week: st.week + 1, dlg: await p.evaluate(() => { const d = document.getElementById('dlg'); return d ? d.className + ' | ' + getComputedStyle(d).display + ' | ' + (document.querySelector('.gupG, .ctEnd, #nmPop.on, #tutWin.on') || {}).className : null; }) }); await shot('stallBusy'); stallAt = Date.now(); } await p.click('#dlg', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(120); continue; }
    if (st.place) { const n0 = st.items; for (const [fx, fy] of [[.45, .62], [.55, .6], [.4, .55], [.6, .7], [.5, .5], [.35, .65], [.65, .55], [.5, .72]]) { await p.mouse.move(W * fx, H * fy); await p.waitForTimeout(150); await p.mouse.click(W * fx, H * fy); await p.waitForTimeout(500); const n = await p.evaluate(() => __s().place.items.length); if (n > n0) break; } await p.waitForTimeout(800); continue; }
    if (st.pop && /책을 닫으면/.test((st.goal || '') + (st.hint || ''))) { await p.keyboard.press('Escape'); log('closeBook', { cur: st.cur, pop: st.pop, week: st.week + 1 }); await p.waitForTimeout(600); continue; }   // 안내 글 「책을 닫으면 이어서 진행돼요」대로 책을 닫음
    if (st.glow && endW == null) { await p.mouse.click(st.glow[0], st.glow[1]); log('click', { cur: st.cur, el: st.glow[2], hint: st.hint }); await p.waitForTimeout(600); continue; }
    if (st.board && st.end == null && st.done.T7 == null) log('boardGo', { week: st.week + 1, n: st.board });
    if (Date.now() - stallAt > 25000) { log('stall', { key, goal: st.goal }); await shot('stall'); stallAt = Date.now(); }
    await p.waitForTimeout(250);
  }
  fs.writeFileSync(OUT + 'tut_hand.json', JSON.stringify({ ev, errs }, null, 1));
  console.log(JSON.stringify(ev.filter(e => e.k !== 'click'), null, 0).slice(0, 9000)); console.log('errs', errs.length, errs.slice(0, 8)); await b.close();
})();
