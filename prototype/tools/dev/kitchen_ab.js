// 식당 개편 앞 · 뒤 (2026-12-03 · 유키 · 넘김 글 5-25 확-3 · 확-4): meal,order 0과 1을 나란히. 게임 파일은 고치지 않음
//   ONLY=manage,heart node prototype/tools/dev/kitchen_ab.js 30 72 7000   (STAGE3=0 = 가게의 3단계를 끄고 · 5-25 덧붙임의 견줌)
const fs = require('fs'), vm = require('vm'), JS = require('path').join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(JS + '/' + f, 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim;
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED = +(process.argv[4] || 7000), BOTS = (process.env.ONLY || 'manage,heart').split(',');
const B = Math.ceil(WEEKS / 12), avg = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : NaN, r1 = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : '—';
function run(bot, order) {
  const R = { sold: Array(B).fill(0), t1: Array(B).fill(0), t2: Array(B).fill(0), t3: Array(B).fill(0), guild: 0, inn: 0, none: 0, lackMain: 0, lackSpice: 0, full: 0, pricey: 0, soldout: 0, meal: 0, spice: 0, shop: 0, gold: [], gradeW: [], fail: 0, att: [], res: [], m2: [], m3: [], sign: [], top: [], go: 0, prep: 0, topBig: 0, topPlain: 0, runs: N };
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.meal = Object.assign({}, D.meal, { order }); if (process.env.STAGE3 != null) D.agroup = Object.assign({}, D.agroup, { stage3: +process.env.STAGE3 }); const g = Gm.newGame(D, SEED + i); Gm.autoPlace(g, true); const BW = Gm.BPW(g), seen = new Set();
    let sold0 = 0, t0 = { 1: 0, 2: 0, 3: 0 }, gw = null;
    for (let w = 0; w < WEEKS; w++) {
      Gm.botStep(g, bot); const end = (Math.floor(g.tick / BW) + 1) * BW; let k = 0; while (g.tick < end && k++ < BW * 3) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      for (const x of g.active || []) if (x.nw && !seen.has(x.uid)) { seen.add(x.uid); R.go++; if (x.prepGo) R.prep++; }
      const P = (g.stats.prep || {}).meal || {}, C = ((g.stats.cust || {}).by || {}).kitchen || 0, sold = (P.guild || 0) + C, b = Math.floor(w / 12);
      R.sold[b] += sold - sold0; sold0 = sold; const T = g.stats.kTier || { 1: 0, 2: 0, 3: 0 };
      if (order) { R.t1[b] += T[1] - t0[1]; R.t2[b] += T[2] - t0[2]; R.t3[b] += T[3] - t0[3]; t0 = Object.assign({}, T); } else R.t1[b] += 0;
      if (gw == null && g.grade >= 1) gw = g.week;
    }
    const P = g.stats.prep || { meal: {}, why: {} }; R.guild += P.meal.guild || 0; R.inn += P.meal.inn || 0; R.none += P.meal.none || 0;
    const W = P.why || {}; R.full += W.full || 0; R.pricey += W.pricey || 0; R.soldout += W.soldout || 0;
    const L = g.stats.kLack || {}; R.lackMain += L.main || 0; R.lackSpice += L.spice || 0;
    const H = (g.history || []).concat([g.month]); R.meal += H.reduce((t, m) => t + (m.meal || 0), 0); R.shop += H.reduce((t, m) => t - (m.shop || 0), 0); R.spice += g.stats.spiceG || 0;
    R.gold.push(g.gold); if (gw != null) R.gradeW.push(gw); R.fail += g.stats.fail || 0;
    const A = g.advs.filter(a => a.alive); R.att.push(avg(A.map(a => a.attach))); R.res.push(A.filter(a => a.attach >= g.cfg.town.residentAttach).length);
    const M = g.stats.marta || {}; if (M[2] != null) R.m2.push(M[2]); if (M[3] != null) R.m3.push(M[3]); const S = g.stats.sign || {}; if (S.first != null) R.sign.push(S.first); if (g.stats.topFirst != null) R.top.push(g.stats.topFirst);
    const TU = g.stats.topUse || {}; R.topBig += TU.big || 0; R.topPlain += TU.plain || 0;
  }
  return R;
}
const per = (v, R) => r1(v / R.runs), wk = L => L.length ? `${r1(avg(L))}주 (${L.length}판)` : '—';
for (const bot of BOTS) {
  const t0 = Date.now(), A = run(bot, 0), Z = run(bot, 1);
  console.log(`\n### ${bot === 'manage' ? '경영' : bot === 'heart' ? '마음' : bot} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED} — meal,order 0 (앞) · 1 (뒤) · 한 판 평균\n`);
  console.log('| 항목 | 앞 (0) | 뒤 (1) |\n| --- | ---: | ---: |');
  for (let b = 0; b < B; b++) console.log(`| 팔린 그릇 ${b * 12 + 1} ~ ${Math.min(WEEKS, b * 12 + 12)}주 (모험가 + 마을 손님 · 뒤는 기본 · 간판 · 고급) | ${per(A.sold[b], A)} | ${per(Z.sold[b], Z)} (${per(Z.t1[b], Z)} · ${per(Z.t2[b], Z)} · ${per(Z.t3[b], Z)}) |`);
  const sh = R => { const t = R.guild + R.inn + R.none; return t ? `${r1(R.guild / t * 100)}% · 여관 ${r1(R.inn / t * 100)}%` : '—'; };
  console.log(`| 길드에서 먹은 몫 (원정에 나간 사람 가운데) | ${sh(A)} | ${sh(Z)} |`);
  console.log(`| 못 판 까닭: 주재료 · 양념 (식당 쪽 · 뒤만) | — | ${per(Z.lackMain, Z)} · ${per(Z.lackSpice, Z)} |`);
  console.log(`| 모험가의 까닭: 품절 · 자리 · 값 (모든 품목의 pricey 포함) | ${per(A.soldout, A)} · ${per(A.full, A)} · ${per(A.pricey, A)} | ${per(Z.soldout, Z)} · ${per(Z.full, Z)} · ${per(Z.pricey, Z)} |`);
  console.log(`| 식당 수입 (72주) | ${per(A.meal, A)}G | ${per(Z.meal, Z)}G |`);
  console.log(`| 식당이 산 재료 (앞: 시장의 양념 · F급 재료 / 뒤: 플레이어가 산 양념) | ${per(A.shop, A)}G | ${per(Z.spice, Z)}G |`);
  console.log(`| 72주 끝 금고 | ${r1(avg(A.gold))}G | ${r1(avg(Z.gold))}G |`);
  console.log(`| 길드가 E급이 된 주 | ${wk(A.gradeW)} | ${wk(Z.gradeW)} |`);
  console.log(`| 실패 수 | ${per(A.fail, A)} | ${per(Z.fail, Z)} |`);
  console.log(`| 72주 애착 평균 · 정착 수 | ${r1(avg(A.att))} · ${r1(avg(A.res))} | ${r1(avg(Z.att))} · ${r1(avg(Z.res))} |`);
  console.log(`| 마르타 2단계 · 3단계 | — | ${wk(Z.m2)} · ${wk(Z.m3)} |`);
  console.log(`| 간판을 건 주 · 고급이 처음 팔린 주 | — | ${wk(Z.sign)} · ${wk(Z.top)} |`);
  console.log(`| 준비해서 떠난 몫 (새 의뢰서) | ${r1(A.prep / Math.max(1, A.go) * 100)}% | ${r1(Z.prep / Math.max(1, Z.go) * 100)}% |`);
  const soldZ = Z.sold.reduce((a, b) => a + b, 0), lines = [];
  if (Z.spice > Z.meal / 2) lines.push(`① 양념에 쓴 돈 ${per(Z.spice, Z)}G > 식당 수입의 절반 ${per(Z.meal / 2, Z)}G`);
  if (Z.lackMain > soldZ * 0.2) lines.push(`② 주재료가 없어 못 판 것 ${per(Z.lackMain, Z)} > 팔린 그릇의 20% ${per(soldZ * 0.2, Z)}`);
  { const a = avg(A.gold), z = avg(Z.gold); if (Math.abs(z - a) > Math.abs(a) * 0.1) lines.push(`③ 72주 끝 금고 ${r1(a)} → ${r1(z)}G (${r1((z - a) / a * 100)}%)`); }
  { const a = avg(A.gradeW), z = avg(Z.gradeW); if (Math.abs(z - a) > 4) lines.push(`④ E급이 된 주 ${r1(a)} → ${r1(z)}주`); }
  if (Z.topPlain > (Z.topBig + Z.topPlain) / 2) lines.push(`⑤ 고급이 팔린 원정 가운데 평소의 종이 ${Z.topPlain} / ${Z.topBig + Z.topPlain}번`);
  { const a = avg(A.att), z = avg(Z.att); if (a - z > 3) lines.push(`⑥ 72주 애착 평균 ${r1(a)} → ${r1(z)}`); }
  console.log(`\n- 확-4 알릴 선: ${lines.length ? lines.join(' · ') : '넘은 것 없음'} (고급이 팔린 원정: 보스 · 준비해서 가는 종이 ${Z.topBig}번 · 평소 ${Z.topPlain}번 — ${N}판 합)`);
  console.log(`- ${r1((Date.now() - t0) / 1000)}초`);
}
