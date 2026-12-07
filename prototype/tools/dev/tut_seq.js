'use strict';
// 82절 (2026-12-07 계산기): 튜토리얼을 이어서 여는 판(tut,seq)의 표 — 걸음마다 끝난 주 · 박자 · 넘김 · 「끝」 · 튜토리얼 동안의 이벤트 · 4 · 8 · 72주 끝의 금고 · E급의 주 · 재기만
//   TUT=1 REQ=1 SEQ=1 node prototype/tools/dev/tut_seq.js [판 30] [주 72] [첫 씨앗 7000] [봇 manage]   → 표 + JSON 한 줄(맨 끝) · 스위치는 이 도구 안에서만 켬
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70;
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BOT = process.argv[5] || 'manage';
const K = ['T1', 'T2', 'T3', 'T5', 'T6', 'T7', 'T4'], rows = [];
for (let i = 0; i < N; i++) {
  const seed = SEED0 + i, D = Sim.defaults(); D.growth.mileAuto = 1;
  D.tut = Object.assign({}, D.tut, { on: process.env.TUT === '0' ? 0 : 1, seq: process.env.SEQ === '1' ? 1 : 0 }); if (process.env.REQ === '1') D.req = Object.assign({}, D.req, { nw: 1 });
  const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
  const o = { seed, ev: { req: 0, adv: 0, cust: 0, car: 0 }, first: {}, gold: {}, gradeW: null, passMin: null, stuck: null };
  const scan = () => {
    const t = g.tutR, R = g.req || { open: [] }, on = t && !t.end;
    const reqN = R.open.filter(r => !t || (r.id !== t.r6 && r.id !== t.r7)).length + Object.keys(R.done || {}).filter(k => k !== 'f_req_bat01' && k !== 'f_req_bat07').length;
    const advN = Math.max(0, g.advs.length - 2), custN = ((g.stats.cust || {}).came) || 0, carN = Object.values(g.car || {}).filter(c => c.here || c.tseqNote).length + g.log.filter(l => l.car && l.car.ev === 'notice').length;
    const cur = { req: reqN, adv: advN, cust: custN, car: carN };
    for (const k in cur) { if (on) o.ev[k] = Math.max(o.ev[k], cur[k]); else if (cur[k] > (o.base && o.base[k] || 0) && o.first[k] == null) o.first[k] = g.week; }
    if (on) o.base = cur;
    if (t && t.passing && !t.pass) o.passMin = o.passMin == null ? g.gold : Math.min(o.passMin, g.gold);
    if (o.gradeW == null && (g.grade || 0) >= 1) o.gradeW = g.week + 1;
    if (g.week < 5) o.min5 = o.min5 == null ? g.gold : Math.min(o.min5, g.gold);   // 1 ~ 5주의 금고의 바닥 (seq 0과 견줌)
  };
  for (let w = 0; w < WEEKS; w++) {
    Gm.botStep(g, BOT); scan(); const end = g.tick + BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); scan(); }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
    if (w === 3) o.gold[4] = g.gold; if (w === 7) o.gold[8] = g.gold;
  }
  o.gold[72] = g.gold; const t = g.tutR || {};
  o.done = t.done || {}; o.doneT = t.doneT || {}; o.pass = t.pass || null; o.end = t.end ? t.end.week : null; o.endT = t.end ? t.end.tick : null; o.rew = t.rew || {};
  o.giftHoney = (((g.stats.gift || {}).in) || {})['튜토리얼'] || 0;
  rows.push(o);
}
const avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null, rng = a => a.length ? `${Math.min(...a)} ~ ${Math.max(...a)}` : '—', r1 = x => x == null ? '—' : Math.round(x * 10) / 10;
const lines = [`봇 ${BOT} · ${N}판 · ${WEEKS}주 · TUT=${process.env.TUT === '0' ? 0 : 1} REQ=${process.env.REQ === '1' ? 1 : 0} SEQ=${process.env.SEQ === '1' ? 1 : 0}`, '', '| 걸음 | 끝난 판 | 끝난 주 (s.week+1) 평균 · 범위 | 끝난 박자(첫 박자부터) 평균 · 범위 |', '| --- | ---: | --- | --- |'];
for (const k of K) { const w = rows.filter(o => o.done[k] != null).map(o => o.done[k] + 1), tk = rows.filter(o => o.doneT[k] != null).map(o => o.doneT[k]); lines.push(`| ${k} | ${w.length} / ${N} | ${r1(avg(w))} · ${rng(w)} | ${tk.length ? r1(avg(tk)) + ' · ' + rng(tk) : '—'} |`); }
const t7in1 = rows.filter(o => o.done.T7 === 0).length, pw = rows.filter(o => o.pass).map(o => o.pass.week + 1), ew = rows.filter(o => o.end != null).map(o => o.end + 1);
lines.push('', `- T7까지 첫 주 안에 끝난 판: ${t7in1} / ${N} · 넘김이 끝난 주(s.week+1): ${r1(avg(pw))} · ${rng(pw)} · 넘어간 주 수 ${rng(rows.filter(o => o.pass).map(o => o.pass.weeks))} · 그동안 번 금화 평균 ${r1(avg(rows.filter(o => o.pass).map(o => o.pass.gold)))}G · 해낸 의뢰 평균 ${r1(avg(rows.filter(o => o.pass).map(o => o.pass.done)))}`);
lines.push(`- 「끝」의 주: ${r1(avg(ew))} · ${rng(ew)} (${ew.length} / ${N}판) · 넘기는 동안 금고의 바닥(가장 낮은 값): ${rng(rows.filter(o => o.passMin != null).map(o => Math.round(o.passMin)))}G`);
lines.push(`- 1 ~ 5주의 금고의 바닥: 평균 ${r1(avg(rows.map(o => o.min5)))}G · ${rng(rows.map(o => Math.round(o.min5)))}G · 10G 아래로 내려간 판 ${rows.filter(o => o.min5 < 10).length} / ${N}`);
lines.push(`- 튜토리얼 동안의 이벤트(판마다의 가장 큰 수 · 모두 더함): 리퀘스트 ${rows.reduce((x, o) => x + o.ev.req, 0)} · 신입 ${rows.reduce((x, o) => x + o.ev.adv, 0)} · 손님 ${rows.reduce((x, o) => x + o.ev.cust, 0)} · 상단 ${rows.reduce((x, o) => x + o.ev.car, 0)}`);
for (const k of ['req', 'adv', 'car', 'cust']) { const d = rows.filter(o => o.first[k] != null && o.end != null).map(o => o.first[k] - o.end); lines.push(`- 「끝」 뒤 처음 ${{ req: '리퀘스트', adv: '신입', car: '상단(예고 · 도착)', cust: '손님' }[k]}: 끝 + ${r1(avg(d))}주 · ${rng(d)} (${d.length}판)`); }
const gw = rows.filter(o => o.gradeW != null).map(o => o.gradeW);
lines.push(`- 금고: 4주 끝 ${r1(avg(rows.map(o => o.gold[4])))}G · 8주 끝 ${r1(avg(rows.map(o => o.gold[8])))}G · 72주 끝 ${r1(avg(rows.map(o => o.gold[72])))}G · E급의 주 ${r1(avg(gw))} (${gw.length}판) · 튜토리얼 보상의 꿀 과자 ${rows.reduce((x, o) => x + o.giftHoney, 0)}개`);
console.log(lines.join('\n'));
console.log('JSON ' + JSON.stringify({ n: N, rows: rows.map(o => ({ seed: o.seed, done: o.done, doneT: o.doneT, pass: o.pass, end: o.end, ev: o.ev, first: o.first, gold: o.gold, gradeW: o.gradeW, passMin: o.passMin, min5: o.min5, honey: o.giftHoney })) }));
