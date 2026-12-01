// 63절 신입 2를 재는 도구 (2026-12-01 · 명세 `docs/design/개발명세_V6_신입_2026-12-01.md` 6장 확-2 ~ 확-5)
//   node prototype/tools/dev/newcomer_check.js [판 수=40] [주=96] [첫 씨앗=7000] [봇=manage,heart]
//   설정은 도구 안에서만 바꿈: BYPOP=0|1 · POPSTEP=n · FAMEREF=n (게임의 규칙 · 값은 그대로)
//   재는 것: 길드가 8명이 되는 주 · E급이 된 주와 그때의 명성 · 72주 끝 평균 레벨 · 온 사람(주 · 레벨 · 경험자 · 그때의 길드 평균) · 손님 · 방출
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;
const N = +(process.argv[2] || 40), WEEKS = +(process.argv[3] || 96), SEED0 = +(process.argv[4] || 7000), KINDS = (process.argv[5] || 'manage,heart').split(','), BW = 70;
const E = process.env;

function run(seed, kind) {
  const D = Sim.defaults(); D.growth.mileAuto = 1;   // 봇은 고비를 주력에 저절로 (61절 봇-D)
  if (E.BYPOP != null) D.adv.byPop = +E.BYPOP; if (E.POPSTEP) D.adv.popStep = +E.POPSTEP; if (E.POPRATE) D.adv.popRate = +E.POPRATE; if (E.FAMEREF) D.adv.fameRef = +E.FAMEREF;
  const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
  const seen = new Set(g.advs.map(a => a.id)), arr = [];
  let w8 = null, gradeW = null, fameE = null, lv72 = null, fame72 = null;
  for (let w = 0; w < WEEKS; w++) {
    const before = g.advs.filter(a => a.alive && seen.has(a.id)), avg0 = before.length ? before.reduce((t, a) => t + a.lv, 0) / before.length : 1;
    Gm.botStep(g, kind);
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
    if (kind !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    for (const a of g.advs) if (!seen.has(a.id)) { seen.add(a.id); arr.push({ w: g.week, lv: a.lv, exp: (a.career || []).some(c => c.text === '경험자로 옴'), avg: avg0 }); }
    const alive = g.advs.filter(a => a.alive);
    if (w8 == null && alive.length >= 8) w8 = g.week;
    if (gradeW == null && g.grade >= 1) { gradeW = g.week; fameE = g.fame; }
    if (g.week === 72) { lv72 = alive.reduce((t, a) => t + a.lv, 0) / Math.max(1, alive.length); fame72 = g.fame; }
  }
  return { seed, kind, w8, gradeW, fameE, lv72, fame72, arr, guest: Object.assign({ n: 0, take: 0, pass: 0, left: 0 }, g.stats.guest || {}), dis: g.stats.dismiss || { n: 0, fame: 0, at: [] } };
}
const avg = L => { const v = L.filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const f1 = x => x == null ? '—' : (Math.round(x * 10) / 10).toString();
const out = [];
const t0 = Date.now();
for (const kind of KINDS) {
  const R = []; for (let i = 0; i < N; i++) R.push(run(SEED0 + i, kind));
  const A = R.flatMap(r => r.arr), lvN = {}; for (const a of A) lvN[a.lv] = (lvN[a.lv] || 0) + 1;
  const G = R.reduce((t, r) => { for (const k in r.guest) t[k] = (t[k] || 0) + r.guest[k]; return t; }, {}), DS = R.flatMap(r => r.dis.at);
  const row = { kind, N, byPop: E.BYPOP != null ? +E.BYPOP : 'csv', popStep: E.POPSTEP || "csv", popRate: E.POPRATE || "csv", fameRef: E.FAMEREF || 'csv',
    w8: avg(R.map(r => r.w8)), w8none: R.filter(r => r.w8 == null).length, gradeW: avg(R.map(r => r.gradeW)), gradeNone: R.filter(r => r.gradeW == null).length, fameE: avg(R.map(r => r.fameE)), lv72: avg(R.map(r => r.lv72)), fame72: avg(R.map(r => r.fame72)),
    came: A.length / N, expShare: A.length ? A.filter(a => a.exp).length / A.length : 0, lvN, avgAt: avg(A.map(a => a.avg)),
    byWeek: [0, 24, 48, 72].map((w0, i, W) => { const L = A.filter(a => a.w > w0 && a.w <= (W[i + 1] || WEEKS)); return { from: w0 + 1, to: W[i + 1] || WEEKS, n: L.length / N, lv: avg(L.map(a => a.lv)), avg: avg(L.map(a => a.avg)) }; }),
    guest: Object.fromEntries(Object.entries(G).map(([k, v]) => [k, v / N])), dis: { n: DS.length / N, fameLost: DS.reduce((t, d) => t + d.f0 - d.f1, 0) / N, f0: avg(DS.map(d => d.f0)), e0: avg(DS.map(d => d.e0)), e1: avg(DS.map(d => d.e1)) } };
  out.push(row);
  console.log(`[${kind}] byPop ${row.byPop} · popStep ${row.popStep} · popRate ${row.popRate} · fameRef ${row.fameRef} · ${N}판 ${WEEKS}주`);
  console.log(`  8명이 되는 주 ${f1(row.w8)} (못 닿은 판 ${row.w8none}) · E급이 된 주 ${f1(row.gradeW)} (못 된 판 ${row.gradeNone}) · 그때 명성 ${f1(row.fameE)} · 72주 끝 평균 Lv ${f1(row.lv72)} · 72주 명성 ${f1(row.fame72)}`);
  console.log(`  온 사람 ${f1(row.came)}명/판 · 경험자 ${Math.round(row.expShare * 100)}% · 레벨 ${JSON.stringify(lvN)} · 온 때의 길드 평균 Lv ${f1(row.avgAt)}`);
  console.log('  주마다: ' + row.byWeek.map(b => `${b.from}~${b.to}주 ${f1(b.n)}명 Lv ${f1(b.lv)} (평균 ${f1(b.avg)})`).join(' · '));
  console.log(`  손님 ${f1(row.guest.n)} · 받음 ${f1(row.guest.take)} · 보냄 ${f1(row.guest.pass)} · 떠남 ${f1(row.guest.left)} (판마다) · 방출 ${f1(row.dis.n)} · 잃은 명성 ${f1(row.dis.fameLost)} (그때 명성 ${f1(row.dis.f0)} · 경험자 확률 ${row.dis.e0 == null ? '—' : Math.round(row.dis.e0 * 100) + '% → ' + Math.round(row.dis.e1 * 100) + '%'})`);
}
console.log(`(${((Date.now() - t0) / 1000).toFixed(0)}초)`);
if (E.JSON) fs.writeFileSync(E.JSON, JSON.stringify(out, null, 1));
