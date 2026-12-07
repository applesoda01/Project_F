'use strict';
// 81절 (2026-12-07 계산기): 리퀘스트를 원정의 시계로 — 봇 판의 앞 · 뒤 표 (명세 3-4) · 재기만
//   REQ=1 TUT=1 node prototype/tools/dev/req_table.js [판 수 30] [주 72] [첫 씨앗 7000] [봇 manage]   → JSON 한 줄(맨 끝) + 표
//   REQ · TUT: 설정 req,nw · tut,on을 이 도구 안에서만 켬 (게임 파일은 그대로)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, GD = ctx.GAME_DATA, BW = 70;
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BOT = process.argv[5] || 'manage';
const NQ = Object.fromEntries(GD.namedQuests.map(d => [d.id, d])), med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
const T = { gold: [], gradeW: [], done: [], fail: [], inj: [], lv: [], core: [], req: {}, life: [], wait: [], trial: { open: 0, go: 0, ok: 0, firstOk: [] }, sure: { bat01: [0, 0], bat07: [0, 0] }, dodgeG: 0, dodgeN: 0, reqDown: 0, reqTrips: 0 };
for (let i = 0; i < N; i++) {
  const seed = SEED0 + i, D = Sim.defaults(); D.growth.mileAuto = 1;
  if (process.env.REQ === '1') D.req = Object.assign({}, D.req, { nw: 1 }); if (process.env.TUT === '1') D.tut = Object.assign({}, D.tut, { on: 1 });
  const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
  const seenAt = {}, qAt = {}, trips = new Map(); let gradeW = null, dodged = 0, firstOk = null, trOk0 = 0;
  const scan = () => {
    const R = g.req || { open: [] };
    for (const r of R.open) { if (seenAt[r.id] == null) seenAt[r.id] = g.tick; if (r.state === 'queued' && qAt[r.id] == null) qAt[r.id] = g.tick; }
    for (const x of g.active) if (x && x.q && x.q.rq != null && !trips.has(x)) trips.set(x, { rid: x.q.rq, key: x.q.rqKey, t0: g.tick });
    for (const [x, o] of trips) if (!o.end && !g.active.includes(x)) { o.end = g.tick; o.ok = !!x.ok; o.down = Object.keys(x.down || {}).length + (x.fight && x.fight.units ? x.fight.units.filter(u => u.down).length : 0); o.dodge = Object.keys(x.dodge || {}).length; }
    if (gradeW == null && (g.grade || 0) >= 1) gradeW = g.week + 1;
    const tr = (g.stats.trial || {}).ok || 0; if (tr > trOk0 && firstOk == null) firstOk = g.week + 1; trOk0 = tr;
  };
  for (let w = 0; w < WEEKS; w++) {
    Gm.botStep(g, BOT); scan(); const end = g.tick + BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); scan(); }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
  }
  T.gold.push(g.gold); if (gradeW != null) T.gradeW.push(gradeW); T.done.push(g.stats.done); T.fail.push(g.stats.fail); T.inj.push(g.stats.injuries || 0);
  const A = g.advs.filter(a => a.alive); T.lv.push(A.reduce((t, a) => t + a.lv, 0) / Math.max(1, A.length)); T.core.push(A.reduce((t, a) => t + Gm.finalStat(g, a, a.core), 0) / Math.max(1, A.length));
  const TR = g.stats.trial || {}; T.trial.open += TR.open || 0; T.trial.go += TR.go || 0; T.trial.ok += TR.ok || 0; if (firstOk != null) T.trial.firstOk.push(firstOk);
  let gd = 0;
  for (const [x, o] of trips) {
    if (o.end == null) continue; const R = T.req[o.key] = T.req[o.key] || { go: 0, ok: 0, down: 0 }; R.go++; if (o.ok) R.ok++; R.down += o.down || 0; T.reqTrips++; T.reqDown += o.down || 0;
    if (o.ok) T.life.push((o.end - seenAt[o.rid]) / BW); if (qAt[o.rid] != null) T.wait.push(o.t0 - qAt[o.rid]);
    if (o.dodge) { gd = 1; T.dodgeN += o.dodge; }
    const k = o.key === 'f_req_bat01' ? 'bat01' : o.key === 'f_req_bat07' ? 'bat07' : null; if (k) { T.sure[k][0]++; if (o.ok) T.sure[k][1]++; }
  }
  T.dodgeG += gd;
}
const avg = a => a.length ? a.reduce((t, x) => t + x, 0) / a.length : null, r1 = x => x == null ? '—' : Math.round(x * 10) / 10;
const O = { n: N, weeks: WEEKS, seed0: SEED0, bot: BOT, reqOn: process.env.REQ === '1' ? 1 : 0, tut: process.env.TUT === '1' ? 1 : 0, gold: avg(T.gold), gradeW: avg(T.gradeW), gradeN: T.gradeW.length, done: avg(T.done), fail: avg(T.fail), inj: avg(T.inj), lv: avg(T.lv), core: avg(T.core),
  lifeMed: med(T.life), lifeN: T.life.length, waitMed: med(T.wait), waitAvg: avg(T.wait), trial: Object.assign({}, T.trial, { firstMed: med(T.trial.firstOk), firstN: T.trial.firstOk.length }), sure: T.sure, dodgeG: T.dodgeG, dodgeN: T.dodgeN, reqTrips: T.reqTrips / N, reqDown: T.reqDown / N, req: T.req, golds: T.gold.map(Math.round), fails: T.fail, injs: T.inj };
console.log(`봇 ${BOT} · ${N}판 · ${WEEKS}주 · REQ=${O.reqOn} TUT=${O.tut}: 금고 ${r1(O.gold)}G · E급 ${r1(O.gradeW)}주 (${O.gradeN}판) · 성공 ${r1(O.done)} · 실패 ${r1(O.fail)} · 쓰러져 다침 ${r1(O.inj)} · 리퀘스트 원정 ${r1(O.reqTrips)} (쓰러짐 ${r1(O.reqDown)}) · 맡기러 와서 끝날 때까지 가운데 ${r1(O.lifeMed)}주 · 보내기 → 떠남 가운데 ${r1(O.waitMed)}박자 · 시험 본 ${O.trial.go} · 붙은 ${O.trial.ok} · 처음 붙은 주 ${r1(O.trial.firstMed)} · 레벨 ${r1(O.lv)} · 주력 ${r1(O.core)}`);
console.log('JSON ' + JSON.stringify(O));
