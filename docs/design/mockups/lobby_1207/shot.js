// 로비 덜어내기 시안(M-19 · 결정 42-143) — 복사본(game/)을 띄워 같은 판 · 같은 멈춘 순간에서 「지금」과 「고친 뒤」를 찍음
// node shot.js <game/index.html> <out/>
const { chromium } = require('playwright'); const fs = require('fs');
const [URL, OUT] = [process.argv[2], process.argv[3]];
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); const log = []; const L = (...a) => { log.push(a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' ')); console.log(...a); };
  await p.goto('file://' + URL); await p.waitForTimeout(5000);
  await p.evaluate(() => { const tl = document.getElementById('titleLay'); if (tl) tl.classList.remove('on'); });
  await p.evaluate(() => { const G = GuildGame, s = G.newGame(GuildSim.defaults(), 77); for (let i = 0; i < 6; i++) { G.stepWeek(s); G.autoCook(s); } for (let i = 0; i < 20 && s.advs.filter(a => a.alive).length < 12; i++) G.spawnAdv(s, {}); __swap(s); __sp(1); });
  const info = () => p.evaluate(() => { const s = __s(); return { week: s.week, tick: s.tick, advs: s.advs.filter(a => a.alive).length, exp: +((document.getElementById('expHd') || {}).textContent || '0').replace(/\D/g, ''), newR: (s.req ? s.req.open : []).filter(r => r.isNew).length, blk: !document.getElementById('blockBox').hidden, dlg: UI.dlgBusy(), town: [...Director.actors.values()].filter(ac => ac.a && ac.a.state === 'town' && !ac.off).length }; });
  let I;
  for (let i = 0; i < 90; i++) { await p.waitForTimeout(700); await p.evaluate(() => { const d = document.getElementById('dlg'); if (UI.dlgBusy() && d) d.click(); document.querySelectorAll('#nmPop.on .nm-ok').forEach(x => x.click()); if (UI.popupName && UI.popupName()) UI.close(); document.querySelectorAll('.gupG').forEach(x => x.remove()); }); I = await info(); if (I.exp >= 3 && I.blk && I.newR >= 1 && !I.dlg && I.town >= 6) break; }
  await p.evaluate(() => __sp(0)); await p.waitForTimeout(1500);
  L('state', await info());
  // 누른 모험가: 앉아 쉬는 사람 하나를 눌러 한마디(지금은 머리 위 2.6초 + 왼쪽 아래 기록에 남음)
  const who = await p.evaluate(() => { const L = [...Director.actors.values()].filter(ac => ac.a && ac.a.state === 'town' && !ac.off && ac.a.sub !== 'prep'); L.sort((a, b) => (b.pose === 'sit') - (a.pose === 'sit') || a.x - b.x); const ac = L[Math.floor(L.length / 2)];
    for (const o of Director.actors.values()) { o.bubble = null; o.emo = null; }   // 다른 모험가의 말풍선은 걷음(누른 사람 하나만 보이게) · 리나의 말풍선은 그대로
    Director.tap({ x: ac.x, y: ac.y - 40 }); const t = [...Director.actors.values()].filter(o => o.bubble).sort((a, b) => b.bubble.t0 - a.bubble.t0)[0];
    return t ? { id: t.a.id, name: t.a.name, text: t.bubble.text, x: Math.round(t.x), y: Math.round(t.y) } : null; });
  L('tap', who);
  await p.waitForTimeout(400);
  const bub = on => p.evaluate(([id, on]) => { const ac = Director.actors.get(id); if (!ac) return; if (on) { ac.bubble = Object.assign({}, ac._bk || ac.bubble, { until: 1e9, t0: Director.t - 1 }); } else { ac._bk = ac._bk || ac.bubble; ac.bubble = null; ac.emo = null; } ac.gb = 0; return { has: !!ac.bubble, bk: !!ac._bk, t: ac.bubble && ac.bubble.text, D: Director.t, keys: [...Director.actors.keys()].slice(0, 3) }; }, [who.id, on]);
  const mode = m => p.evaluate(m => { window.__AFTER = m || null; document.body.classList.toggle('lobAfter', !!m); Director.hover = null; UI.goalShow(); UI.hud(); }, m);
  const shot = async nm => { await p.waitForTimeout(500); await p.screenshot({ path: OUT + nm + '.png' }); L('shot', nm); };
  for (const [vw, vh, sz] of [[1920, 1080, '1920'], [1280, 720, '1280']]) {
    await p.setViewportSize({ width: vw, height: vh }); await p.waitForTimeout(800);
    await mode(null); L('bubOff', await bub(false)); await shot('now_' + sz);
    for (const m of ['a', 'b', 'c']) { await mode(m); L('bub', await bub(true)); await shot('after_' + m + '_' + sz); }
    if (sz === '1920') {   // 이름표에 마우스를 올린 모습(꼴 ㉡) — 올린 사람만 지금의 명찰(상태 · 등급 · Lv)
      await mode('b'); await bub(true); await p.evaluate(id => { Director.hover = id; }, who.id); await shot('after_b_hover_1920');
      const ex = await p.$('#hudExp .row'); if (ex) { await p.evaluate(id => { Director.hover = null; }, who.id); }
    }
  }
  fs.writeFileSync(OUT + 'shot_log.json', JSON.stringify({ log, errs }, null, 1)); L('errs', errs.slice(0, 5)); await b.close();
})();
