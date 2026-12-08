// 2026-12-08 아키: 본 화면에 뜨는 것을 셈 — 튜토리얼(안내대로 누르는 손) → 끝난 뒤 1배속으로 지켜보기만. 말풍선 · 감정 표시 · 알림(toast) · 로비 효과 · 금고와 명성의 움직임 · 규칙의 기록 · 대화/책/창이 차지한 시간
//   준비: 시험 사본(tut_hand.js와 같음 + window.__swap) · node prototype/tools/dev/first10_screen.js <사본의 index.html> <폴더> [지켜볼 분 4]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw; const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3] + '/', PASSIVE = +process.argv[4] || 4; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const W = 1280, H = 720, p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'new' }, '*')); await p.waitForSelector('[data-sp="new"]', { timeout: 15000 }); await p.waitForTimeout(600); await p.click('[data-sp="new"]');
  await p.waitForTimeout(3500); await p.keyboard.press('Escape'); await p.waitForTimeout(1500);
  // 세는 것을 페이지 안에 심음
  await p.evaluate(() => { const M = window.__M = { t0: performance.now(), ev: [], share: { dlg: 0, book: 0, win: 0, held: 0, n: 0 } }; const T = () => Math.round((performance.now() - M.t0) / 100) / 10; const add = (k, o) => M.ev.push(Object.assign({ t: T(), k }, o || {}));
    const ot = UI.toast; UI.toast = function (text, kind) { add('toast', { text: String(text).slice(0, 40), kind: kind || 'info' }); return ot.apply(this, arguments); };
    for (const f of ['fxBuild', 'fxUpgrade', 'fxPoof']) if (window.Lobby && Lobby[f]) { const o = Lobby[f]; Lobby[f] = function () { add('lobbyFx', { f }); return o.apply(this, arguments); }; }
    const seenB = new Map(), seenE = new Map(); let g0 = null, f0 = null, tr0 = null, tick0 = null, log0 = null, n0 = null, it0 = null, bu0 = null;
    setInterval(() => { let s; try { s = __s(); } catch (e) { return; } const D = window.Director; M.share.n++;
      if (UI.dlgBusy()) M.share.dlg++; if (UI.popupName && UI.popupName()) M.share.book++; if (document.querySelector('#tutWin.on')) M.share.win++; if (tick0 != null && s.tick === tick0) M.share.held++; tick0 = s.tick;
      if (D && D.actors) for (const [id, ac] of D.actors) { if (ac.off) continue; if (ac.bubble && seenB.get(id) !== ac.bubble.t0) { seenB.set(id, ac.bubble.t0); add('bubble', { who: id, text: String(ac.bubble.text).slice(0, 30) }); } if (ac.emo && seenE.get(id) !== ac.emo.until) { seenE.set(id, ac.emo.until); add('emote', { who: id, e: ac.emo.k || ac.emo.name || ac.emo.id || '' }); } }
      const g = Math.round(s.gold); if (g0 != null && g !== g0) add(g > g0 ? 'gold+' : 'gold-', { d: g - g0 }); g0 = g;
      const f = Math.floor(s.fame || 0); if (f0 != null && f > f0) add('fame+', { d: f - f0 }); f0 = f;
      if (s.log[0] !== log0) { let n = 0; for (const e of s.log) { if (e === log0) break; n++; add('log', { kind: e.kind, text: String(e.text).slice(0, 34) }); if (n > 40) break; } log0 = s.log[0]; }
      const n = s.advs.filter(a => a.alive).length; if (n0 != null && n > n0) add('newAdv'); n0 = n; const it = s.place.items.length; if (it0 != null && it > it0) add('placed'); it0 = it; const bu = Object.keys(s.built).filter(k => s.built[k]).length; if (bu0 != null && bu > bu0) add('built'); bu0 = bu;
    }, 100); });
  const mark = async name => p.evaluate(n => { __M.ev.push({ t: Math.round((performance.now() - __M.t0) / 100) / 10, k: 'MARK', name: n, week: __s().week, share: Object.assign({}, __M.share) }); }, name);
  const get = () => p.evaluate(() => { const s = __s(), R = s.tutR || {}, t = s.tut || {}; const g = [...document.querySelectorAll('.tutGlow')].filter(e => e.getBoundingClientRect().width > 0)[0]; let c = null; if (g) { const r = g.getBoundingClientRect(); c = [r.left + r.width / 2, r.top + r.height / 2]; } const h = document.querySelector('.tutHint.on');
    return { cur: R.cur || null, end: R.end ? R.end.week : null, base: !!t.base, busy: UI.dlgBusy(), win: !!document.querySelector('#tutWin.on'), pop: UI.popupName && UI.popupName(), hint: h ? h.textContent : '', goal: ((document.getElementById('goalBox') || {}).innerText || ''), items: s.place.items.length, place: !!document.querySelector('#placeLay.on'), nm: !!document.querySelector('#nmPop.on'), glow: c, week: s.week, pass: !!document.querySelector('#tutPass.on, .tutPass.on') }; });
  await mark('tut_start'); const tEnd = Date.now() + 8 * 60e3; let ended = false;
  while (Date.now() < tEnd) { const st = await get(); if (st.end != null && st.base) { ended = true; break; }
    if (st.win) { await p.click('#tutWin.on [data-tw="ok"]').catch(() => {}); await p.waitForTimeout(400); continue; }
    if (st.nm) { await p.click('#nmPop.on .nm-ok').catch(() => {}); await p.waitForTimeout(600); continue; }
    if (st.busy) { await p.click('#dlg', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(150); continue; }
    if (st.place) { const n0 = st.items; for (const [fx, fy] of [[.45, .62], [.55, .6], [.4, .55], [.6, .7], [.5, .5], [.35, .65], [.65, .55], [.5, .72]]) { await p.mouse.move(W * fx, H * fy); await p.waitForTimeout(150); await p.mouse.click(W * fx, H * fy); await p.waitForTimeout(500); const n = await p.evaluate(() => __s().place.items.length); if (n > n0) break; } await p.waitForTimeout(800); continue; }
    if (st.pop && /책을 닫으면/.test(st.goal + st.hint)) { await p.keyboard.press('Escape'); await p.waitForTimeout(600); continue; }
    if (st.glow) { await p.mouse.click(st.glow[0], st.glow[1]); await p.waitForTimeout(600); continue; }
    await p.waitForTimeout(250); }
  await mark('tut_end'); await p.screenshot({ path: OUT + 'tut_end.png' });
  // 지켜보기만: 책을 닫고 1배속
  for (let i = 0; i < 5; i++) { const st = await get(); if (st.busy) { await p.click('#dlg').catch(() => {}); await p.waitForTimeout(300); } else if (st.pop) { await p.keyboard.press('Escape'); await p.waitForTimeout(400); } else break; }
  await p.evaluate(() => __sp(1)); await mark('passive_start'); const pEnd = Date.now() + PASSIVE * 60e3; let dlgClicks = 0;
  while (Date.now() < pEnd) { const st = await get(); if (st.win) { await p.click('#tutWin.on [data-tw="ok"]').catch(() => {}); } else if (st.nm) { await p.click('#nmPop.on .nm-ok').catch(() => {}); } else if (st.busy) { await p.waitForTimeout(1500); await p.click('#dlg').catch(() => {}); dlgClicks++; } await p.waitForTimeout(500); }
  await mark('passive_end'); await p.screenshot({ path: OUT + 'passive_end.png' });
  const M = await p.evaluate(() => __M); fs.writeFileSync(OUT + 'screen.json', JSON.stringify({ M, ended, errs, dlgClicks }));
  const marks = M.ev.filter(e => e.k === 'MARK'); console.log(JSON.stringify(marks)); const seg = (a, b) => { const A = marks.find(m => m.name === a), B = marks.find(m => m.name === b); const E = M.ev.filter(e => e.t >= A.t && e.t < B.t && e.k !== 'MARK'); const c = {}; for (const e of E) c[e.k] = (c[e.k] || 0) + 1; const lk = {}; for (const e of E) if (e.k === 'log') lk[e.kind] = (lk[e.kind] || 0) + 1; const sh = {}; for (const k of ['dlg', 'book', 'win', 'held', 'n']) sh[k] = B.share[k] - A.share[k]; return { sec: Math.round(B.t - A.t), weeks: [A.week, B.week], count: c, logKinds: lk, share: sh }; };
  console.log('TUT', JSON.stringify(seg('tut_start', 'tut_end'))); console.log('PASSIVE', JSON.stringify(seg('passive_start', 'passive_end'))); console.log('ended', ended, 'errs', errs.length, errs.slice(0, 3), 'dlgClicks', dlgClicks); await b.close();
})();
