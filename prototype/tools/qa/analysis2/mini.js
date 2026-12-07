'use strict';
// 미니뷰만 따로 찍음 (정밀 분석 2차 · 2026-12-07 아키): 항목 보기 툴에서 그 항목 하나만 열고 몇 순간을 찍음
const { chromium } = require('playwright'); const path = require('path');
const W = +(process.argv[2] || 36), NAME = process.argv[3] || '싸움이 있는 원정', TAG = process.argv[4] || 'mini';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--allow-file-access-from-files'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await p.goto('file://' + path.resolve(__dirname, '..', '..', '..', 'viewer.html') + `?w=${W}&bot=manage`); await p.waitForTimeout(9000);
  const i = await p.evaluate(n => [...document.querySelectorAll('.vwIt')].findIndex(b => b.firstChild.textContent.includes(n)), NAME);
  await p.evaluate(() => { const c = document.querySelector('.vwSide input[type=checkbox]'); if (c && c.checked) c.click(); });   // 「항목을 열 때 멈춤」을 끔 → 움직이는 채로
  await p.evaluate(i => document.querySelectorAll('.vwIt')[i].click(), i);
  for (let k = 0; k < 6; k++) { await p.waitForTimeout(k ? 1300 : 1800); await p.screenshot({ path: require('path').join(__dirname, 'results') + `/shots/${TAG}_${k}.png` }); }
  console.log('item', i, 'errs', errs.length, errs.slice(0, 2)); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
