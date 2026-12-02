// 66절 마을 손님을 재는 도구 (2026-12-02 · 명세 `docs/design/개발명세_V6_마을_손님_2026-12-02.md` 7장 확-2 ~ 확-7)
//   node prototype/tools/dev/cust_check.js [판 수=100] [주=96] [첫 씨앗=7000] [봇=manage,heart,idle]
//   설정은 도구 안에서만: CUST0=1 (town,custOn 0 — 「앞」) · CUSTREQ=n (town,custReq)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, E = process.env;
const N = +(process.argv[2] || 100), WEEKS = +(process.argv[3] || 96), SEED0 = +(process.argv[4] || 7000), KINDS = (process.argv[5] || 'manage,heart,idle').split(','), BW = 70;
const FACS = ['kitchen', 'fac_forge', 'fac_herb', 'fac_seer'], CUTS = [24, 48, 72];
function run(seed, kind) {
  const D = Sim.defaults(); D.growth.mileAuto = 1; if (E.CUST0) D.town.custOn = 0; if (E.CUSTREQ) D.town.custReq = +E.CUSTREQ;
  const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
  const M = { openW: null, at: {}, lv: {}, gradeW: null, gold72: null, req72: 0, prep72: null };
  for (let w = 0; w < WEEKS; w++) {
    Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
    if (kind !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    if (M.openW == null && g.townOpen) M.openW = g.townOpenW;
    for (const f of FACS) { const lv = Gm.facLv(g, f); for (const L of [2, 3]) if (lv >= L && M.lv[f + L] == null) M.lv[f + L] = g.week; }
    if (M.gradeW == null && g.grade >= 1) M.gradeW = g.week;
    if (CUTS.includes(w + 1)) M.at[w + 1] = JSON.parse(JSON.stringify(g.stats.cust || { came: 0, served: 0, gold: 0, by: {}, miss: {} }));
    if (w + 1 === 72) { M.gold72 = g.gold; M.req72 = (g.stats.townReq || { n: 0 }).n; const P = g.stats.prep || { trips: 0, why: {} }; M.prep72 = { trips: P.trips, why: Object.assign({}, P.why) }; }
  }
  return M;
}
const av = L => { const v = L.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }, f1 = x => x == null ? '—' : (Math.round(x * 10) / 10).toLocaleString('en-US'), cnt = L => L.filter(x => x != null).length;
const t0 = Date.now();
console.log(`#### 66절 마을 손님 — custOn ${E.CUST0 ? 0 : 1} · custReq ${E.CUSTREQ || '(설정값)'} · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~`);
for (const kind of KINDS) {
  const R = []; for (let i = 0; i < N; i++) R.push(run(SEED0 + i, kind));
  const at = (w, f) => av(R.map(r => f(r.at[w] || { came: 0, served: 0, gold: 0, by: {}, miss: {} })));
  const P = R.map(r => r.prep72).filter(Boolean), trips = P.reduce((t, p) => t + p.trips, 0), why = k => P.reduce((t, p) => t + (p.why[k] || 0), 0);
  console.log(`\n[${kind}] 촌장이 연 주 ${f1(av(R.map(r => r.openW)))} (${cnt(R.map(r => r.openW))}판) · E급 ${f1(av(R.map(r => r.gradeW)))}주 (${cnt(R.map(r => r.gradeW))}판) · 72주 끝 금고 ${f1(av(R.map(r => r.gold72)))}G · 72주까지 마을의 부탁 ${f1(av(R.map(r => r.req72)))}번`);
  for (const w of CUTS) console.log(`  ${w}주까지 (쌓임 · 한 판): 온 ${f1(at(w, c => c.came))} · 받은 ${f1(at(w, c => c.served))} · 낸 돈 ${f1(at(w, c => c.gold))}G · 시설마다 받은 ${FACS.map(f => `${f.replace('fac_', '')} ${f1(at(w, c => c.by[f] || 0))}`).join(' · ')} · 돌아간 까닭 ${['full', 'soldout', 'pricey', 'off'].map(k => `${k} ${f1(at(w, c => c.miss[k] || 0))}`).join(' · ')}`);
  console.log(`  모험가의 준비(72주까지 · 떠난 ${f1(trips / Math.max(1, P.length))}번/판): ${['soldout', 'nodish', 'nomat', 'full', 'pricey'].map(k => `${k} ${f1(why(k) / Math.max(1, P.length))} (${(why(k) / Math.max(1, trips) * 100).toFixed(1)}%)`).join(' · ')}`);
  console.log(`  시설 Lv 2 · 3이 된 주: ${FACS.map(f => `${f.replace('fac_', '')} ${f1(av(R.map(r => r.lv[f + 2])))} (${cnt(R.map(r => r.lv[f + 2]))}) · ${f1(av(R.map(r => r.lv[f + 3])))} (${cnt(R.map(r => r.lv[f + 3]))})`).join(' / ')}`);
}
console.log(`\n(${((Date.now() - t0) / 1000).toFixed(0)}초)`);
