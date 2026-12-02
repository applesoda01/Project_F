// 가게의 3단계와 윗급 앞 · 뒤 (2026-12-03 · 유키 · 넘김 글 5-26 확-3 · 확-4): agroup,stage3 0과 1을 나란히. 게임 파일은 고치지 않음
//   ONLY=manage,heart node prototype/tools/dev/stage3_ab.js 30 72 7000
const fs = require('fs'), vm = require('vm'), JS = require('path').join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(JS + '/' + f, 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim;
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED = +(process.argv[4] || 7000), BOTS = (process.env.ONLY || 'manage,heart').split(',');
const B = Math.ceil(WEEKS / 12), avg = L => L.length ? L.reduce((a, b) => a + b, 0) / L.length : NaN, r1 = v => Number.isFinite(v) ? Math.round(v * 10) / 10 : '—';
const WHO = ['smith', 'greta', 'mira'], UPS = ['sharpen_up', 'pad_up', 'seer_up', 'potion_up'], UPN = { sharpen_up: '날 세우기', pad_up: '덧대기', seer_up: '점', potion_up: '물약' };
function run(bot, on) {
  const R = { s3: { smith: [], greta: [], mira: [] }, up: Object.fromEntries(UPS.map(k => [k, Array(B).fill(0)])), upAll: 0, upBoss: 0, upBig: 0, nomat: 0, pots2Used: 0,
    b2First: [], b2W: [], gradeW: [], fail: 0, inj: 0, gold: [], wallet: [], resale: 0, go: 0, prep: 0, runs: N };
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.agroup = Object.assign({}, D.agroup, { stage3: on }); const g = Gm.newGame(D, SEED + i); Gm.autoPlace(g, true); const BW = Gm.BPW(g), seen = new Set();
    let gw = null, b2f = null, b2w = null; const s3 = {}, up0 = {};
    for (let w = 0; w < WEEKS; w++) {
      Gm.botStep(g, bot); const end = (Math.floor(g.tick / BW) + 1) * BW; let k = 0; while (g.tick < end && k++ < BW * 3) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      for (const x of g.active || []) if (x.nw && !seen.has(x.uid)) { seen.add(x.uid); R.go++; if (x.prepGo) R.prep++; }
      for (const who of WHO) if (s3[who] == null && Gm.agStage(g, who) >= 3) s3[who] = g.week;
      const U = ((g.stats.prep || {}).up) || {}, b = Math.floor(w / 12);
      for (const id of UPS) { const n = (U[id] || {}).n || 0; R.up[id][b] += n - (up0[id] || 0); up0[id] = n; }
      const Bo = g.boss || {}, d2 = [5, 6, 7, 8, 9].filter(k => Bo[k] && Bo[k].state === 'done').length;
      if (b2f == null && d2 >= 1) b2f = g.week; if (b2w == null && d2 >= 5) b2w = g.week;
      if (gw == null && g.grade >= 1) gw = g.week;
    }
    for (const who of WHO) if (s3[who] != null) R.s3[who].push(s3[who]);
    const P = g.stats.prep || {}, U = P.up || {};
    for (const id of UPS) { const u = U[id] || {}; R.upAll += u.n || 0; R.upBoss += u.boss || 0; R.upBig += u.big || 0; }
    R.nomat += Object.values(P.upNomat || {}).reduce((a, b) => a + b, 0); R.pots2Used += g.stats.potions2 || 0;
    if (b2f != null) R.b2First.push(b2f); if (b2w != null) R.b2W.push(b2w); if (gw != null) R.gradeW.push(gw);
    R.fail += g.stats.fail || 0; R.inj += g.stats.injuries || 0; R.gold.push(g.gold);
    const A = g.advs.filter(a => a.alive); R.wallet.push(avg(A.map(a => a.wallet || 0)));
    const H = (g.history || []).concat([g.month]); R.resale += H.reduce((t, m) => t + (m.sell || 0), 0);
  }
  return R;
}
const per = (v, R) => r1(v / R.runs), wk = L => L.length ? `${r1(avg(L))}주 (${L.length}판)` : '—';
for (const bot of BOTS) {
  const t0 = Date.now(), A = run(bot, 0), Z = run(bot, 1);
  console.log(`\n### ${bot === 'manage' ? '경영' : bot === 'heart' ? '마음' : bot} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED} — agroup,stage3 0 (앞) · 1 (뒤) · 한 판 평균\n`);
  console.log('| 항목 | 앞 (0) | 뒤 (1) |\n| --- | ---: | ---: |');
  console.log(`| 3단계가 된 주 — 대장장이 · 그레타 · 미라 | — | ${WHO.map(w => wk(Z.s3[w])).join(' · ')} |`);
  for (let b = 0; b < B; b++) console.log(`| 윗급을 판 수 ${b * 12 + 1} ~ ${Math.min(WEEKS, b * 12 + 12)}주 (날 세우기 · 덧대기 · 점 · 물약) | — | ${UPS.map(id => per(Z.up[id][b], Z)).join(' · ')} |`);
  console.log(`| 윗급을 판 수 (넷 합 · 72주) | — | ${per(Z.upAll, Z)} |`);
  console.log(`| 그 가운데 보스 · 준비해서 가는 종이 | — | ${per(Z.upBoss, Z)} · ${per(Z.upBig, Z)} (${r1((Z.upBoss + Z.upBig) / Math.max(1, Z.upAll) * 100)}%) |`);
  console.log(`| 소재가 없어 못 판 윗급 | — | ${per(Z.nomat, Z)} |`);
  console.log(`| 싸움에서 마신 윗급 물약 | — | ${per(Z.pots2Used, Z)} |`);
  console.log(`| 둘째 보스 첫째 · 다섯째를 해낸 주 | ${wk(A.b2First)} · ${wk(A.b2W)} | ${wk(Z.b2First)} · ${wk(Z.b2W)} |`);
  console.log(`| 길드가 E급이 된 주 | ${wk(A.gradeW)} | ${wk(Z.gradeW)} |`);
  console.log(`| 실패 수 · 쓰러짐(부상) | ${per(A.fail, A)} · ${per(A.inj, A)} | ${per(Z.fail, Z)} · ${per(Z.inj, Z)} |`);
  console.log(`| 72주 끝 금고 | ${r1(avg(A.gold))}G | ${r1(avg(Z.gold))}G |`);
  console.log(`| 모험가의 72주 끝 주머니 (평균) | ${r1(avg(A.wallet))}G | ${r1(avg(Z.wallet))}G |`);
  console.log(`| 소재 되팔기 (판매 창구 · 72주) | ${per(A.resale, A)}G | ${per(Z.resale, Z)}G |`);
  console.log(`| 준비해서 떠난 몫 (새 의뢰서) | ${r1(A.prep / Math.max(1, A.go) * 100)}% | ${r1(Z.prep / Math.max(1, Z.go) * 100)}% |`);
  const lines = [];
  { const a = avg(A.gradeW), z = avg(Z.gradeW); if (Math.abs(z - a) > 4) lines.push(`① E급이 된 주 ${r1(a)} → ${r1(z)}주`); }
  { const a = avg(A.b2W), z = avg(Z.b2W); if (a - z > 4) lines.push(`② 둘째 보스 다섯째 ${r1(a)} → ${r1(z)}주`); }
  if (Z.upAll && Z.upAll - Z.upBoss - Z.upBig > Z.upAll / 2) lines.push(`③ 윗급이 팔린 원정 가운데 보스 · 준비해서 가는 종이가 아닌 몫 ${r1((Z.upAll - Z.upBoss - Z.upBig) / Z.upAll * 100)}%`);
  if (Z.nomat > Z.upAll / 2) lines.push(`④ 소재가 없어 못 판 ${per(Z.nomat, Z)} > 판 수의 절반 ${per(Z.upAll / 2, Z)}`);
  { const a = avg(A.gold), z = avg(Z.gold); if (Math.abs(z - a) > Math.abs(a) * 0.1) lines.push(`⑤ 72주 끝 금고 ${r1(a)} → ${r1(z)}G (${r1((z - a) / a * 100)}%)`); }
  if (Z.upAll / Z.runs < 10) lines.push(`⑥ 윗급 넷을 합쳐 한 판에 ${per(Z.upAll, Z)}번`);
  console.log(`\n- 확-4 알릴 선: ${lines.length ? lines.join(' · ') : '넘은 것 없음'}`);
  console.log(`- ${r1((Date.now() - t0) / 1000)}초`);
}
