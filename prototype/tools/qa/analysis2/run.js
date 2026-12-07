'use strict';
// 정밀 분석 2차의 한 판 돌리기 (2026-12-07 아키) — bot_table.js의 주마다의 차례를 그대로 따름(봇의 손 → 한 주의 박자 → 요리 · 달마다 자리 놓기). 게임 파일은 고치지 않음
//   node run.js <이름> <봇=manage> [판=30] [주=72] [첫 씨앗=7000]   · TAG=_w96 이면 결과 파일 이름 끝에 붙음(주 수가 다른 판이 72주의 것을 덮어쓰지 않게)
const load = require(require('path').join(__dirname, 'load.js')), V = Object.assign({}, require(require('path').join(__dirname, 'variants.js')), require(require('path').join(__dirname, 'variants_mon.js')));
const name = process.argv[2] || 'base', kind = process.argv[3] || 'manage', N = +(process.argv[4] || 30), WEEKS = +(process.argv[5] || 72), SEED0 = +(process.argv[6] || 7000);
const v = V[name] || {}; const { Gm, Sim } = load(v.patch, v.cpatch);
const BW = 70, CAT = ['fee', 'meal', 'tavern', 'shop', 'resale', 'subsidy', 'royal', 'reqIn', 'gift', 'order', 'matBuy', 'consign', 'cpay', 'csup', 'upkeep', 'scout', 'build', 'other'];
function play(seed) {
  const D = Sim.defaults(); D.growth.mileAuto = 1; if (v.cfg) v.cfg(D);   // 재는 도구의 약속(bot_table · trip_after): 봇에는 고비의 점수를 나눌 손이 없어 저절로 주력에
  const g = Gm.newGame(D, seed); Gm.autoPlace(g, true); if (v.start) v.start(g, Gm);
  const R = { seed, gradeW: null, goldMin: Infinity, goldAt: [], led: {}, join: {}, lvAt: [], popAt: [], advAt: [], bossW: {} };
  for (let w = 0; w < WEEKS; w++) {
    if (v.week) v.week(g, Gm, kind); else Gm.botStep(g, kind);
    if (v.after) v.after(g, Gm, kind);
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
    if (kind !== 'idle' && !v.noCook) { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    if (R.gradeW == null && g.grade >= 1) R.gradeW = g.week;
    R.goldMin = Math.min(R.goldMin, g.gold);
    for (const a of g.advs) { const J = R.join[a.id] = R.join[a.id] || { w0: g.week, start: w === 0, wk: 0, town: 0, out: 0, inj: 0, done0: a.done || 0, done12: null, lv0: a.lv };
      if (J.wk < 12 && a.alive && !a.left) { J.wk++; if (a.state === 'town') J.town++; else if (a.state === 'injured') J.inj++; else J.out++; if (J.wk === 12) J.done12 = (a.done || 0) - J.done0; } }
    if ((w + 1) % 12 === 0) { const L = g.advs.filter(a => a.alive && !a.left); R.goldAt.push(g.gold); (R.doneAt = R.doneAt || []).push(g.stats.done); (R.failAt = R.failAt || []).push(g.stats.fail); (R.injAt = R.injAt || []).push(g.stats.injuries); R.popAt.push(g.pop); R.advAt.push(L.length); R.lvAt.push(L.length ? L.reduce((t, a) => t + a.lv, 0) / L.length : 0); }
  }
  for (const h of g.history.concat([g.month])) for (const k of CAT) R.led[k] = (R.led[k] || 0) + (h[k] || 0);
  for (const k in g.boss || {}) { const B = g.boss[k]; R.bossW[k] = B.doneW == null ? null : B.doneW; }
  const L = g.advs.filter(a => a.alive && !a.left);
  Object.assign(R, { gold: g.gold, done: g.stats.done, fail: g.stats.fail, inj: g.stats.injuries, deaths: g.stats.deaths, fame: g.fame, pop: g.pop, advs: L.length, lvTop2: L.map(a => a.lv).sort((x, y) => y - x).slice(0, 2), attach: L.length ? L.reduce((t, a) => t + (a.attach || 0), 0) / L.length : 0, mainTries: g.main ? g.main.tries || 0 : 0, stats: g.stats });
  if (v.end) v.end(g, Gm, R);
  return R;
}
const out = []; for (let i = 0; i < N; i++) out.push(play(SEED0 + i));
require('fs').writeFileSync(require('path').join(__dirname, 'results') + `/res_${name}_${kind}${process.env.TAG || ''}.json`, JSON.stringify(out));
const avg = f => out.reduce((t, r) => t + (f(r) || 0), 0) / out.length, gw = out.filter(r => r.gradeW != null);
console.log(name, kind, 'gold', avg(r => r.gold).toFixed(1), 'gradeW', gw.length ? (gw.reduce((t, r) => t + r.gradeW, 0) / gw.length).toFixed(1) : '-', '(' + gw.length + ')', 'done', avg(r => r.done).toFixed(1), 'fail', avg(r => r.fail).toFixed(1), 'inj', avg(r => r.inj).toFixed(1), 'deaths', avg(r => r.deaths).toFixed(2));
