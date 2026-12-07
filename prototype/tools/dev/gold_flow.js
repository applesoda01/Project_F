'use strict';
// M-17 (2026-12-07 계산기): 첫 달(1 ~ 4주 끝 · 첫 월말 결산까지)의 금고에 들고 나는 것을 일마다 — 이어서 여는 튜토리얼(tut,seq)의 금고가 어디서 줄어드는가 · 재기만
//   TUT=1 REQ=1 SEQ=0|1 node prototype/tools/dev/gold_flow.js [판 30] [첫 씨앗 7000] [봇 manage]   → 표 + JSON 한 줄
//   법: 박자마다(그리고 봇의 주 손 — botStep · autoCook · autoPlace — 마다) 금고의 차이와 달의 장부(s.month)의 칸마다의 차이를 적고, 금고의 차이를 바뀐 칸에 나눔.
//       장부에 적히지 않은 차이는 그 박자에 튜토리얼에서 일어난 일(걸음이 열림 · 끝남)의 이름으로, 그것도 없으면 「장부 밖」으로.
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70;
const N = +(process.argv[2] || 30), SEED0 = +(process.argv[3] || 7000), BOT = process.argv[4] || 'manage';
const num = M => { const o = {}; for (const k in M) { const v = M[k]; if (typeof v === 'number') o[k] = v; else if (v && typeof v === 'object' && !Array.isArray(v) && k !== 'dishes') for (const j in v) if (typeof v[j] === 'number') o[k + '.' + j] = v[j]; } return o; };
const GOLDK = new Set(['train', 'wage', 'fac', 'fee', 'resale', 'meal', 'tavern', 'subsidy', 'upkeep', 'other', 'reqIn', 'scout', 'prep', 'cpay', 'csup', 'matBuy', 'consign', 'order', 'gq', 'car', 'carBuy', 'gift', 'shop', 'royal', 'build']);   // 장부의 금화 칸 = 운영 순이익(net)의 칸 + 건설비
const SKIP = { has: k => !GOLDK.has(k) };
const look = g => ({ fac: Object.keys(g.fac || {}).filter(k => g.fac[k] && g.fac[k].placed).sort().join(','), built: Object.keys(g.built || {}).filter(k => g.built[k]).sort().join(','), deco: JSON.stringify(g.deco || g.decos || []).length, ord: (g.gq || []).length, train: (g.advs || []).filter(a => a.train).length, items: ((g.place || {}).items || []).map(it => it.id) });
const lookDiff = (a, b) => { const o = []; if (a.fac !== b.fac) o.push('시설을 놓음(' + b.fac.split(',').filter(x => !a.fac.split(',').includes(x)).join(',') + ')'); if (a.built !== b.built) o.push('건물을 지음(' + b.built.split(',').filter(x => !a.built.split(',').includes(x)).join(',') + ')'); if (a.deco !== b.deco) o.push('장식'); if (b.ord > a.ord) o.push('의뢰를 주문함(nqOrder — 보상을 미리 냄)'); if (b.ord < a.ord) o.push('주문한 의뢰가 끝남'); if (b.train > a.train) o.push('수행을 보냄'); if (b.items.length > a.items.length) { const c = {}; for (const x of a.items) c[x] = (c[x] || 0) + 1; const nw = []; for (const x of b.items) { if (c[x]) c[x]--; else nw.push(x); } o.push('자리에 놓음(' + nw.join(',') + ')'); } return o; };
const SUM = {}, PASS = {}, LED = [], MINS = [], add = (T, k, v) => { T[k] = (T[k] || 0) + v; };
for (let i = 0; i < N; i++) {
  const D = Sim.defaults(); D.growth.mileAuto = 1;
  D.tut = Object.assign({}, D.tut, { on: process.env.TUT === '0' ? 0 : 1, seq: process.env.SEQ === '1' ? 1 : 0 }); if (process.env.REQ === '1') D.req = Object.assign({}, D.req, { nw: 1 });
  const g = Gm.newGame(D, SEED0 + i); let mn = { gold: g.gold, at: 'start' }; const g0 = g.gold;
  const run = (fn, label) => {
    const L0 = look(g), t = g.tutR || {}, cur0 = t.cur, done0 = Object.assign({}, t.done || {}), M = g.month, m0 = num(M), gold0 = g.gold, pass0 = !!(t.passing && !t.pass);
    fn();
    const dG = g.gold - gold0; if (Math.abs(dG) < 1e-9) return;
    const mEnd = g.month !== M ? num(g.lastMonth) : num(g.month), d = {}; let got = 0;
    for (const k in mEnd) { if (SKIP.has(k.split('.')[0])) continue; const v = mEnd[k] - (m0[k] || 0); if (Math.abs(v) > 1e-9) { d[k] = v; got += v; } }
    if (g.month !== M) for (const [k, v] of Object.entries(num(g.month))) { if (SKIP.has(k.split('.')[0]) || !v) continue; d[k] = (d[k] || 0) + v; got += v; }
    // 건설비(build)는 금고에서 나가지만 장부의 build 칸은 양수로 적힘 → 부호를 뒤집음
    
    const T2 = g.tutR || {}, ev = [];
    if (T2.cur && T2.cur !== cur0) ev.push(T2.cur + ' 열림'); for (const k in (T2.done || {})) if (done0[k] == null) ev.push(k + ' 끝');
    const ld = lookDiff(L0, look(g)); if (ld.length) ev.push(...ld);
    const rest = dG - got, P = pass0 || !!(T2.passing && !T2.pass);
    for (const k0 in d) { const k = k0 + ' — ' + label + (ev.length ? ' · ' + ev.join(' · ') : ''); add(SUM, k, d[k0]); if (P) add(PASS, k, d[k0]); }
    if (Math.abs(rest) > 1e-6) { const k = (ev.length ? label + ' — ' + ev.join(' · ') : '장부 밖: ' + label); add(SUM, k, rest); if (P) add(PASS, k, rest); }
    if (g.gold < mn.gold) mn = { gold: g.gold, at: `${g.week + 1}주 · 박자 ${g.tick % BW} — ${[...Object.entries(d).filter(([, v]) => v < 0).map(([k]) => k), ...(rest < -1e-6 ? [ev.length ? ev.join(' · ') : label] : [])].join(' · ') || '?'}` };
  };
  Gm.autoPlace(g, true);
  while (g.week < 4) {
    run(() => Gm.botStep(g, BOT), 'botStep'); const end = g.tick + BW;
    while (g.tick < end && g.week < 4) { if (g.main && g.main.state === 'live') break; run(() => Gm.stepBeat(g), 'stepBeat'); }
    if (g.week >= 4) break;
    run(() => Gm.autoCook(g), 'autoCook'); if (g.week % Gm.WPM === 0) run(() => Gm.autoPlace(g, false), 'autoPlace');
  }
  const H = g.history[0] || {}, o5 = { gold: g.gold };
  if (g.tutR && g.tutR.seq) { const gb = g.gold; Gm.botStep(g, BOT); o5.bot5 = g.gold - gb; const g2 = g.gold; Gm.stepBeat(g); o5.beat5 = g.gold - g2; o5.pass = g.tutR.pass ? g.tutR.pass.gold : null; }   // 5주의 첫 botStep · 첫 박자 — tut_seq.js의 「넘김 −43G」는 넘김이 끝났다고 보는 5주 첫 박자까지 셈
  LED.push({ net: H.net, h: num(H), gold: g.gold, g0, o5 }); MINS.push(mn);
}
const r1 = x => Math.round(x * 10) / 10, rows = Object.entries(SUM).sort((a, b) => a[1] - b[1]);
console.log(`봇 ${BOT} · ${N}판 · 1 ~ 4주 끝(첫 월말 결산까지) · TUT=${process.env.TUT === '0' ? 0 : 1} REQ=${process.env.REQ === '1' ? 1 : 0} SEQ=${process.env.SEQ === '1' ? 1 : 0}`);
console.log(`시작 ${r1(LED.reduce((a, o) => a + o.g0, 0) / N)}G → 4주 끝 ${r1(LED.reduce((a, o) => a + o.gold, 0) / N)}G`);
for (const [k, v] of rows) console.log(`  ${k}: ${r1(v / N)}G${PASS[k] != null ? ` (넘기는 동안 ${r1(PASS[k] / N)})` : ''}`);
if (LED[0].o5 && LED[0].o5.bot5 != null) { const a = k => r1(LED.reduce((x, o) => x + (o.o5[k] || 0), 0) / N); console.log(`5주의 첫 botStep ${a('bot5')}G · 첫 박자 ${a('beat5')}G · tutR.pass.gold(넘김의 금화) ${a('pass')}G`); }
const P = Object.entries(PASS).sort((a, b) => a[1] - b[1]); if (P.length) console.log(`넘기는 동안의 합: ${r1(P.reduce((a, [, v]) => a + v, 0) / N)}G`);
const keys = [...new Set(LED.flatMap(o => Object.keys(o.h)))].filter(k => !['quests', 'success', 'inTown', 'grade', 'feeRate', 'subsidyBase', 'week'].includes(k));
console.log('첫 월말 장부(30판의 평균): ' + keys.map(k => `${k} ${r1(LED.reduce((a, o) => a + (o.h[k] || 0), 0) / N)}`).filter(x => !/ 0$/.test(x)).join(' · '));
const at = {}; for (const m of MINS) { const k = m.at.replace(/^\d+주 · 박자 \d+ — /, ''); at[k] = (at[k] || 0) + 1; }
console.log(`금고가 가장 낮은 때: 평균 ${r1(MINS.reduce((a, m) => a + m.gold, 0) / N)}G · 그 바로 앞의 일 ${JSON.stringify(at)}`);
console.log('  보기: ' + MINS.slice(0, 6).map(m => `${Math.round(m.gold)}G (${m.at})`).join(' / '));
console.log('JSON ' + JSON.stringify({ SUM, PASS, LED: LED.map(o => ({ net: o.net, h: o.h, gold: o.gold })), MINS }));
