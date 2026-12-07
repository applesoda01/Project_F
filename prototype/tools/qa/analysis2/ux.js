'use strict';
// 정밀 분석 2차 — 화면 측정 (2026-12-07 아키): 항목 보기 툴(viewer.html)로 실제 판을 만들고 항목을 하나씩 열어 글의 양 · 글자 크기 · 오류를 셈 (text_count.js의 셈법 그대로 + 글자 크기)
//   NODE_PATH=$(npm root -g) node ux.js <너비> <높이> <주> <봇> [찍기=1]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const VW = +(process.argv[2] || 1920), VH = +(process.argv[3] || 1080), W = +(process.argv[4] || 72), BOT = process.argv[5] || 'manage', SHOT = process.argv[6] !== '0';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: VW, height: VH } }); const errs = [];
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 200))); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  const t0 = Date.now();
  await p.goto('file://' + path.resolve(__dirname, '..', '..', '..', 'viewer.html') + `?w=${W}&bot=${BOT}`); await p.waitForTimeout(9000);
  const items = await p.evaluate(() => [...document.querySelectorAll('.vwIt')].map((b, i) => ({ i, name: b.firstChild.textContent.trim(), g: (() => { let e = b; while (e && !e.classList.contains('vwG')) e = e.previousElementSibling; return e ? e.textContent : ''; })() })));
  const out = { vw: VW, vh: VH, w: W, bot: BOT, items: [], errs, ready: Date.now() - t0 };
  for (const it of items) {
    if (it.g === '그림') continue;
    const e0 = errs.length;
    await p.evaluate(i => document.querySelectorAll('.vwIt')[i].click(), it.i); await p.waitForTimeout(1500);
    const sel = it.g === '책' ? '#pop' : it.g === '미니뷰' ? '#expView' : it.name.startsWith('대장간') ? '#smBack' : it.name.startsWith('물약') ? '#psBack' : it.g === '마을' ? '#townUi' : 'BODY';
    const m = await p.evaluate(sel => {
      const root = sel === 'BODY' ? document.body : document.querySelector(sel); if (!root) return null;
      const W = innerWidth, H = innerHeight; let chars = 0, small = 0, tiny = 0, minF = 99, nums = 0, cut = 0; const lines = new Set(), sizes = {};
      const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n; (n = tw.nextNode());) {
        const t = n.textContent.replace(/\s+/g, ' ').trim(); if (!t) continue;
        const el = n.parentElement; if (!el || el.closest('.vwSide,.vwNote,.vwGal,script,style,#loading')) continue;
        const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || +cs.opacity === 0 || cs.display === 'none') continue;
        const r = document.createRange(); r.selectNodeContents(n); const R = r.getBoundingClientRect(); if (R.width < 1 || R.height < 1) continue;
        if (R.right < 0 || R.bottom < 0 || R.left > W || R.top > H) continue;
        let z = 1; for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e); if (c.zoom && +c.zoom) z *= +c.zoom; const tr = c.transform; if (tr && tr !== 'none') { const mm = tr.match(/matrix\(([^,]+)/); if (mm) z *= +mm[1]; } }
        const f = parseFloat(cs.fontSize) * z, c = t.replace(/\s/g, '').length; chars += c; if (f < 11) small += c; if (f < 9) tiny += c; minF = Math.min(minF, f); const k = Math.round(f); sizes[k] = (sizes[k] || 0) + c;
        nums += (t.match(/\d[\d,.]*/g) || []).length; lines.add(Math.round(R.top / 4) + ':' + Math.round(R.left / 160));
        if (R.bottom > H + 1 || R.right > W + 1) cut += c;
      }
      const rr = sel === 'BODY' ? null : root.getBoundingClientRect();
      return { chars, lines: lines.size, nums, small, tiny, minF: Math.round(minF * 10) / 10, sizes, cut, box: rr ? [Math.round(rr.left), Math.round(rr.top), Math.round(rr.width), Math.round(rr.height)] : null, over: rr ? (rr.right > W + 1 || rr.bottom > H + 1 || rr.left < -1 || rr.top < -1) : false };
    }, sel);
    out.items.push({ g: it.g, name: it.name, m, errs: errs.slice(e0) });
    if (SHOT) await p.screenshot({ path: require('path').join(__dirname, 'results') + `/shots/${VW}_${BOT}${W}_${String(it.i).padStart(2, '0')}.png` });
  }
  fs.writeFileSync(require('path').join(__dirname, 'results') + `/ux_${VW}_${BOT}${W}.json`, JSON.stringify(out));
  console.log(VW + 'x' + VH, BOT, W, '항목', out.items.length, '오류', errs.length, '준비', out.ready + 'ms');
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
