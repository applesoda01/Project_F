'use strict';
// 봇 판에서 싸움 · 원정 · 직업의 빠르기 · 판의 결과를 한 번에 잼 (2026-12-03 재는 세션 · 맡긴 것 M-2) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/bot_fight.js [판 수=30] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · JSON=1 이면 끝에 한 줄 JSON)
//   값을 바꿔 볼 때는 감싸서: SPS=0.01 node prototype/tools/dev/alt_sps.js prototype/tools/dev/bot_fight.js 30 72 7000
//   무엇을 재나 (새 의뢰서만): 싸움 한 번의 박자 · 한 박자에 모험가가 때린 수와 몬스터가 때린 수 (beat_hits.js와 같은 길 — 싸움 틀의 step을 감쌈)
//                 원정 한 번의 박자와 그 가운데 싸움 (trip_share.js와 같은 길) · 레벨마다
//                 72주 끝의 직업마다 빠르기 (class_speed.js와 같은 식) · 금고 · 성공 · 실패 · 부상 · 길드가 E급이 된 주(된 판)
//   걸리는 시간: 한 봇 30판 72주에 1분쯤
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
let wrapStep = null;
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  if (f === 'combat.js') { const make0 = ctx.GuildCombat.make; ctx.GuildCombat.make = function () { const C = make0.apply(this, arguments); if (C && C.step) { const s0 = C.step; C.step = function (st, R) { return wrapStep ? wrapStep(s0, this, st, R) : s0.call(this, st, R); }; } return C; }; } }
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA, CB = ctx.GuildCombat.make(GD);
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const CLS = ['전사', '궁수', '마법사', '성직자', '도적'], OUT = { sps: GD.balance.combat.speedPerSkill, n: N, weeks: WEEKS, seed0: SEED0, bots: {} };
const r1 = v => v == null || !isFinite(v) ? '—' : v.toFixed(1), r2 = v => v == null || !isFinite(v) ? '—' : v.toFixed(2), r3 = v => v == null || !isFinite(v) ? '—' : v.toFixed(3);
for (const [kind, name] of BOTS) {
  let beats = 0, hitA = 0, hitM = 0, fights = 0; const lens = [], cur = new Map();
  wrapStep = function (step0, self, st, R) { const had = !!st.log; if (!had) st.log = [];   // 기록은 셈에 쓰이지 않음 — 이 한 박자만 받아 세고 다시 비움 (beat_hits.js와 같음)
    const n0 = st.log.length, r = step0.call(self, st, R), L = st.log.slice(n0); if (!had) st.log = null;
    for (const l of L) { if (l.t === 'hit') hitA++; else if (l.t === 'hurt') hitM++; }
    beats++; cur.set(st, (cur.get(st) || 0) + 1); if (st.done) { fights++; lens.push(cur.get(st)); cur.delete(st); } return r; };
  const seen = new Map(), G = [], spd = CLS.map(() => ({ n: 0, s: 0, max: 0 }));
  for (let i = 0; i < N; i++) { const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, SEED0 + i); Gm.autoPlace(g, true); let gradeW = null;
    for (let w = 0; w < WEEKS; w++) { Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break;
        for (const x of g.active) { if (!x.nw || x.end) continue; const k = i + ':' + x.uid; let r = seen.get(k); if (!r) { r = { t: 0, f: 0, lv: x.q.lv || 1, boss: x.q.boss != null }; seen.set(k, r); } r.t++; if (x.cs && x.cs.k === 'M') r.f++; }
        Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      if (gradeW == null && g.grade >= 1) gradeW = g.week; }
    for (const a of g.advs) { if (!a.alive || a.left) continue; const u = CB.unit(a, k => Gm.finalStat(g, a, k), Gm.eqOf(a), 0), r = spd[a.core]; r.n++; r.s += u.speed; r.max = Math.max(r.max, u.speed); }
    G.push({ gold: g.gold, done: g.stats.done, fail: g.stats.fail, inj: g.stats.injuries || 0, pot: g.stats.potions || 0, gradeW }); }
  wrapStep = null;
  const byLv = {}; let tb = 0, fb = 0; for (const r of seen.values()) { tb += r.t; fb += r.f; const k = r.boss ? '보스' : 'Lv ' + r.lv, o = byLv[k] = byLv[k] || { n: 0, t: 0, f: 0 }; o.n++; o.t += r.t; o.f += r.f; }
  lens.sort((a, b) => a - b); const A = k => G.reduce((t, r) => t + r[k], 0) / G.length, GW = G.filter(r => r.gradeW != null);
  const o = OUT.bots[kind] = { fights: fights / N, fightBeats: beats / fights, fightMid: lens[Math.floor(lens.length / 2)], fight90: lens[Math.floor(lens.length * 0.9)], hitA: hitA / beats, hitM: hitM / beats,
    trips: seen.size / N, tripBeats: tb / seen.size, tripFight: fb / seen.size, byLv: Object.fromEntries(Object.entries(byLv).map(([k, v]) => [k, { n: v.n / N, t: v.t / v.n, f: v.f / v.n }])),
    gold: A('gold'), done: A('done'), fail: A('fail'), inj: A('inj'), pot: A('pot'), gradeW: GW.length ? GW.reduce((t, r) => t + r.gradeW, 0) / GW.length : null, gradeN: GW.length, games: G,   // games: 판마다의 값 (JSON=1일 때 흔들림을 셈하려고)
    speed: Object.fromEntries(CLS.map((c, i) => [c, { n: spd[i].n, avg: spd[i].n ? spd[i].s / spd[i].n : null, max: spd[i].max }])) };
  console.log(`\n## ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1} · combat,speedPerSkill ${OUT.sps}${process.env.MON === 'keep' ? ' (몬스터는 0.005 그대로)' : ''}`);
  console.log(`싸움: 한 판 ${r1(o.fights)}번 · 한 번 ${r2(o.fightBeats)}박자 (가운데 ${o.fightMid} · 90% ${o.fight90}) · 한 박자에 모험가가 때림 ${r2(o.hitA)}번 · 몬스터가 때림 ${r2(o.hitM)}번`);
  console.log(`원정: 한 판 ${r1(o.trips)}번 (한 주 ${r1(o.trips / WEEKS)}번) · 한 번 ${r1(o.tripBeats)}박자 · 그 가운데 싸움 ${r1(o.tripFight)}박자 | ` + Object.keys(o.byLv).sort().map(k => `${k} ${r1(o.byLv[k].t)}박자(싸움 ${r1(o.byLv[k].f)})`).join(' · '));
  console.log(`결과(${WEEKS}주 끝): 금고 ${r1(o.gold)}G · 성공 ${r1(o.done)} · 실패 ${r1(o.fail)} · 부상 ${r1(o.inj)} · 마신 물약 ${r1(o.pot)} · 길드가 E급이 된 주 ${r1(o.gradeW)}주 (${o.gradeN}판)`);
  console.log(`빠르기(${WEEKS}주 끝 · 평균 · 가장 높은): ` + CLS.map(c => `${c} ${r3(o.speed[c].avg)} · ${r3(o.speed[c].max)}`).join(' | '));
}
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT));
