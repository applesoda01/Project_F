// P-16 · P-17 (2026-12-08 아키): 이어서 여는 튜토리얼(tut,seq 1)의 「첫 요리 만들기」(T3)를 사람의 손으로 — ① early: 「음식」을 열자마자(리나가 향신료 이야기를 하는 중 · 받는 창이 뜨기 전) 고기 + 향신료를 올려 만들어 봄 ② late: 안내가 「조리대」를 가리킬 때(ph cook) 만들어 봄
//   볼 것: 요리가 만들어진 뒤 메뉴판에 뜨는가(찍은 그림 02 · 03의 「F급 요리 n / 6 발견」) · 걸음이 닫힌 뒤에도 조리 안내(① ② ③)가 나오는가 · 「향신료를 받았습니다」 창이 요리 뒤에 뜨는가 · T5가 열리는가
//   준비: 시험 사본 — tut_hand.js와 같음(prototype을 복사하고 그 사본의 js/main.js `Lobby.update(s, 0); Director.init(s); UI.hud();` 앞에 `window.__s = () => s; window.__sp = v => setSpeed(v);`)
//   node prototype/tools/dev/tut_cook_check.js <사본의 index.html> <찍을 폴더> [late]
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw; const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3] + '/', EARLY = process.argv[4] !== 'late'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--autoplay-policy=no-user-gesture-required'] });
  const W = 1280, H = 720, p = await b.newPage({ viewport: { width: W, height: H } }); const errs = [], ev = [], t0 = Date.now(), T = () => +((Date.now() - t0) / 1000).toFixed(1);
  p.on('pageerror', e => errs.push('PAGE ' + e.message));
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(2000);
  await p.evaluate(() => window.postMessage({ collegium: 'title', act: 'new' }, '*')); await p.waitForSelector('[data-sp="new"]', { timeout: 15000 }); await p.waitForTimeout(600); await p.click('[data-sp="new"]');
  await p.waitForTimeout(3500); await p.keyboard.press('Escape'); await p.waitForTimeout(2500);
  let last = '', tried = false, triedAt = null, shots = 0; const tEnd = Date.now() + 240e3;
  const shot = async nm => { shots++; await p.screenshot({ path: OUT + String(shots).padStart(2, '0') + '_' + nm + '.png' }); };
  const get = () => p.evaluate(() => { const s = __s(), R = s.tutR || {}, t = s.tut || {};
    const g = [...document.querySelectorAll('.tutGlow')].filter(e => e.getBoundingClientRect().width > 0)[0]; let c = null; if (g) { const r = g.getBoundingClientRect(); c = [r.left + r.width / 2, r.top + r.height / 2, g.outerHTML.slice(0, 60)]; }
    const h = document.querySelector('.tutHint.on'), win = document.querySelector('#tutWin.on');
    return { cur: R.cur || null, d3: R.done && R.done.T3 != null, ph: t.ph, busy: UI.dlgBusy(), txt: ((document.getElementById('dlgText') || {}).textContent || '').slice(0, 24), win: win ? win.innerText.replace(/\s+/g, ' ').slice(0, 50) : null,
      pop: UI.popupName && UI.popupName(), hint: h ? h.textContent : null, goal: ((document.getElementById('goalBox') || {}).innerText || '').replace(/\s+/g, ' ').slice(0, 60), dishes: Object.keys(s.dishes || {}).join(','), m3: (s.mats || {}).mat_x003 || 0, m19: (s.mats || {}).mat_x019 || 0,
      place: !!document.querySelector('#placeLay.on'), items: s.place.items.length, glow: c, nm: !!document.querySelector('#nmPop.on') }; });
  const at = sel => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y); return { x, y, hit: !!(top && (top === e || e.contains(top))), top: top ? (top.id || top.className || top.tagName).toString().slice(0, 40) : null, dis: e.disabled }; }, sel);
  while (Date.now() < tEnd) {
    const st = await get();
    const key = [st.cur, st.d3, st.ph, st.busy, st.win, st.pop, st.hint, st.dishes, st.txt.slice(0, 8)].join('|');
    if (key !== last) { last = key; ev.push(Object.assign({ t: T() }, st, { glow: st.glow ? st.glow[2] : null })); }
    if (triedAt && Date.now() - triedAt > 45000) break;
    if (st.cur === 'T5') { await shot('T5open'); break; }
    if (st.cur === 'T3' && st.pop === 'meals' && !tried && (EARLY || st.ph === 'cook')) { tried = true; triedAt = Date.now(); await shot('meals_open');
      for (const sel of ['[data-kmat="mat_x003"]', '[data-kmat="mat_x019"]', '[data-kcook]']) { const a = await at(sel); ev.push({ t: T(), k: 'try', sel, a, st: await get() }); if (a) { await p.mouse.click(a.x, a.y); await p.waitForTimeout(700); } }
      await p.waitForTimeout(3000); await shot('after_cook'); ev.push({ t: T(), k: 'afterCook', st: await get() }); continue; }
    if (st.win) { await p.click('#tutWin.on [data-tw="ok"]').catch(() => {}); await p.waitForTimeout(400); continue; }
    if (st.nm) { const nb = await at('#nmPop.on .nm-ok'); if (nb) await p.mouse.click(nb.x, nb.y); await p.waitForTimeout(600); continue; }
    if (st.busy) { await p.click('#dlg', { timeout: 2000 }).catch(() => {}); await p.waitForTimeout(150); continue; }
    if (st.place) { const n0 = st.items; for (const [fx, fy] of [[.45, .62], [.55, .6], [.4, .55], [.6, .7], [.5, .5], [.35, .65], [.65, .55], [.5, .72]]) { await p.mouse.move(W * fx, H * fy); await p.waitForTimeout(150); await p.mouse.click(W * fx, H * fy); await p.waitForTimeout(500); const n = await p.evaluate(() => __s().place.items.length); if (n > n0) break; } await p.waitForTimeout(800); continue; }
    if (st.pop && /책을 닫으면/.test((st.goal || '') + (st.hint || ''))) { if (tried) await shot('before_close'); await p.keyboard.press('Escape'); ev.push({ t: T(), k: 'closeBook' }); await p.waitForTimeout(600); continue; }
    if (st.glow) { await p.mouse.click(st.glow[0], st.glow[1]); await p.waitForTimeout(600); continue; }
    await p.waitForTimeout(250);
  }
  await shot('last'); fs.writeFileSync(OUT + 'log.json', JSON.stringify({ ev, errs }, null, 1)); await b.close();
  let on = false; for (const e of ev) { if (e.cur === 'T3' || e.k) on = true; if (on) console.log(JSON.stringify(e).slice(0, 560)); } console.log('errs', errs.length, errs.slice(0, 5));
})();
