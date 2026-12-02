// 화면마다 글의 양 세기 (2026-12-02 · 아키 · 퀄업 준비): 항목 보기 툴로 36주 경영 · 72주 마음 판을 열고 창 안의 보이는 글자 · 줄 · 숫자를 셈
//   NODE_PATH=$(npm root -g) node prototype/tools/viewer/text_count.js > out.json   (Playwright 필요)
const { chromium } = require('playwright'); const path = require('path');
const ROOT = { 책: '#pop', 마을: null, 미니뷰: '#expView', 로비: 'BODY' };
(async () => {
  const b = await chromium.launch(); const res = {};
  for (const [w, bot] of [[36, 'manage'], [72, 'heart']]) {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    await p.goto('file://' + path.resolve(__dirname, '..', '..', 'viewer.html') + `?w=${w}&bot=${bot}`); await p.waitForTimeout(7000);
    const items = await p.evaluate(() => [...document.querySelectorAll('.vwIt')].map((b, i) => ({ i, name: b.firstChild.textContent.trim(), g: (() => { let e = b; while (e && !e.classList.contains('vwG')) e = e.previousElementSibling; return e ? e.textContent : ''; })() })));
    for (const it of items) {
      if (it.g === '그림') continue;
      await p.evaluate(i => document.querySelectorAll('.vwIt')[i].click(), it.i); await p.waitForTimeout(1500);
      const sel = it.g === '책' ? '#pop' : it.g === '미니뷰' ? '#expView' : it.name.startsWith('대장간') ? '#smBack' : it.name.startsWith('물약') ? '#psBack' : it.g === '마을' ? '#townUi' : 'BODY';
      const m = await p.evaluate(sel => {
        const root = sel === 'BODY' ? document.body : document.querySelector(sel); if (!root) return null;
        const W = innerWidth, H = innerHeight; let chars = 0, frags = 0, nums = 0; const lines = new Set();
        const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n; (n = tw.nextNode());) {
          const t = n.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
          const el = n.parentElement; if (!el || el.closest('.vwSide,.vwNote,.vwGal,script,style,#loading')) continue;
          const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0) continue;
          let o = el, hid = false; while (o && o !== document.body) { const c = getComputedStyle(o); if (c.display === 'none' || +c.opacity === 0) { hid = true; break; } o = o.parentElement; } if (hid) continue;
          const r = document.createRange(); r.selectNodeContents(n); const rs = [...r.getClientRects()].filter(q => q.width > 1 && q.height > 1 && q.right > 0 && q.bottom > 0 && q.left < W && q.top < H);
          if (!rs.length) continue;
          frags += rs.length; chars += t.replace(/\s/g, '').length; nums += (t.match(/\d+(?:[.,]\d+)*/g) || []).length;
          for (const q of rs) lines.add(Math.round(q.top / 6) + ':' + Math.round(q.left / 160));
        }
        return { chars, frags, lines: lines.size, nums };
      }, sel);
      (res[it.g + ' · ' + it.name] = res[it.g + ' · ' + it.name] || {})[w + bot] = m;
    }
    await p.close();
  }
  console.log(JSON.stringify(res)); await b.close();
})();
