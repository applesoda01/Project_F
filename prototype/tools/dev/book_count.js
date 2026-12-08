// 화면 덜어내기 2장 (2026-12-08 아키): 책의 쪽마다 한 번에 보이는 것(글 조각 · 글자 · 숫자 · 누를 곳 · 그림 · 글 크기와 색의 가짓수 · 스크롤)을 세고 찍음
//   준비: 시험 사본 — prototype을 복사하고 그 사본의 js/main.js `Lobby.update(s, 0); Director.init(s); UI.hud();` 앞에 `window.__s = () => s; window.__sp = v => setSpeed(v); window.__swap = st => swap(st, null);`
//   node prototype/tools/dev/book_count.js <사본의 index.html> <찍을 폴더> [주 14]   → <폴더>/count.json · 쪽마다 png (1920 × 1080 · 씨앗 77 · 봇이 돌린 판)
//   알아 둘 것: 「글 조각」 = 따로 떨어진 글 덩이(글자 노드) · 스크롤해야 보이는 것은 세지 않음 · 의뢰 · 선물하기 쪽은 이 판에서 비어 있어 값이 작게 나옴
let pw; try { pw = require('playwright'); } catch (e) { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw; const fs = require('fs');
const URL = process.argv[2], OUT = process.argv[3] + '/', WEEKS = +process.argv[4] || 14; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--allow-file-access-from-files'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + URL); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 120000 }); await p.waitForTimeout(3000);
  await p.evaluate(() => { const tl = document.getElementById('titleLay'); if (tl) tl.classList.remove('on'); });
  await p.evaluate(W => { const G = GuildGame, s = G.newGame(GuildSim.defaults(), 77); for (let i = 0; i < W; i++) { G.stepWeek(s); if (G.autoCook) G.autoCook(s); } __swap(s); __sp(0); }, WEEKS);
  await p.waitForTimeout(1500);
  for (let i = 0; i < 20; i++) { const busy = await p.evaluate(() => { const d = document.getElementById('dlg'); const bz = UI.dlgBusy(); if (bz && d) d.click(); document.querySelectorAll('#nmPop.on .nm-ok').forEach(x => x.click()); document.querySelectorAll('.gupG').forEach(x => x.remove()); return bz; }); if (!busy) break; await p.waitForTimeout(400); }
  const st = await p.evaluate(() => { const s = __s(); return { week: s.week, gold: Math.round(s.gold), advs: s.advs.filter(a => a.alive).length, dishes: Object.keys(s.dishes || {}).length, req: (s.req && s.req.open || []).length, grade: s.grade }; });
  const count = () => p.evaluate(() => {
    const pop = document.getElementById('pop'), R = pop.getBoundingClientRect(); const vis = e => { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false; if (r.bottom < R.top + 4 || r.top > R.bottom - 4 || r.right < R.left || r.left > R.right) return false; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
      for (let a = e.parentElement; a && a !== pop; a = a.parentElement) { const c = getComputedStyle(a); if (c.display === 'none' || c.visibility === 'hidden') return false; if (/(auto|scroll|hidden)/.test(c.overflowY)) { const ar = a.getBoundingClientRect(); if (r.top > ar.bottom - 4 || r.bottom < ar.top + 4) return false; } } return true; };
    let chunks = 0, chars = 0, nums = 0; const sizes = new Set(), colors = new Set(), texts = [];
    const tw = document.createTreeWalker(pop, NodeFilter.SHOW_TEXT); let n;
    while ((n = tw.nextNode())) { const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (!t) continue; const e = n.parentElement; if (!e || !vis(e)) continue; chunks++; chars += t.length; nums += (t.match(/\d+([.,]\d+)?/g) || []).length; const cs = getComputedStyle(e); sizes.add(Math.round(parseFloat(cs.fontSize))); colors.add(cs.color); if (texts.length < 400) texts.push(t); }
    const clicks = new Set(); for (const e of pop.querySelectorAll('button, [role="button"], a, input, select, [data-pop], [class*="tab"]')) if (vis(e) && !e.disabled) clicks.add(e);
    for (const e of pop.querySelectorAll('*')) { if (clicks.has(e) || !vis(e)) continue; const cs = getComputedStyle(e); if (cs.cursor === 'pointer' && ![...clicks].some(c => c.contains(e))) { if (!e.parentElement || getComputedStyle(e.parentElement).cursor !== 'pointer' || e.parentElement === pop) clicks.add(e); } }
    const imgs = [...pop.querySelectorAll('img')].filter(vis).length; const scroll = [...pop.querySelectorAll('*')].filter(e => vis(e) && e.scrollHeight > e.clientHeight + 30 && /(auto|scroll)/.test(getComputedStyle(e).overflowY)).map(e => Math.round(e.scrollHeight / e.clientHeight * 10) / 10);
    return { chunks, chars, nums, clicks: clicks.size, imgs, sizes: [...sizes].sort((a, b) => a - b), colors: colors.size, scroll, title: (document.getElementById('bookTitle') || {}).textContent, head: texts.slice(0, 14).join(' | ') }; });
  const rows = []; let k = 0;
  const shoot = async (name) => { await p.waitForTimeout(2300); const c = await count();   /* 12-08: 책장을 넘기는 동안(약 1.6초)에는 앞 · 뒤 쪽이 함께 그려져 두 배로 세짐 — 계산기가 M-21에서 찾음 */ k++; const f = String(k).padStart(2, '0') + '_' + name.replace(/[^\w가-힣]+/g, '_'); await p.screenshot({ path: OUT + f + '.png' }); rows.push(Object.assign({ page: name, file: f }, c)); console.log(name, JSON.stringify(Object.assign({}, c, { head: undefined }))); };
  for (const pg of ['board', 'req', 'advs', 'gift', 'fac', 'meals', 'ledger', 'car', 'sell', 'codex', 'log', 'opts']) {
    const ok = await p.evaluate(pg => { try { UI.close(); UI.open(pg); return UI.popupName(); } catch (e) { return 'ERR ' + e.message; } }, pg);
    if (ok !== pg) { console.log(pg, '열리지 않음', ok); continue; }
    await shoot(pg);
    const tabs = await p.evaluate(() => { const out = []; for (const a of ['ctab', 'atab', 'ftab', 'rview', 'lf']) for (const e of document.querySelectorAll('#pop [data-' + a + ']')) { const r = e.getBoundingClientRect(); if (r.width > 2) out.push([a, e.dataset[a], (e.textContent || '').trim().slice(0, 12)]); } return out; });
    for (const [a, v, tx] of tabs) { const clicked = await p.evaluate(([a, v]) => { const e = document.querySelector(`#pop [data-${a}="${v}"]`); if (!e || e.classList.contains('on') || e.classList.contains('sel') || e.getAttribute('aria-selected') === 'true') return false; e.click(); return true; }, [a, v]); if (clicked) await shoot(pg + ' · ' + tx); }
    if (pg === 'advs') { const c2 = await p.evaluate(() => { const e = document.querySelector('#pop [data-adv]'); if (e) { e.click(); return true; } return false; }); if (c2) await shoot('advs · 한 사람'); }
  }
  fs.writeFileSync(OUT + 'count.json', JSON.stringify({ st, rows, errs }, null, 1)); console.log('state', JSON.stringify(st), 'errs', errs.length, errs.slice(0, 3)); await b.close();
})();
