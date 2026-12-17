const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); await p.goto('file://' + process.argv[2]); await p.waitForTimeout(500);
  const ds = JSON.parse(process.argv[3]); for (const [root, sels] of ds) console.log(root, JSON.stringify(await require('./geom_lib.js')(p, root, sels)));
  await b.close(); })();
