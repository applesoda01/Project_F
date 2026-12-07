'use strict';
// 81절 매듭 1 (2026-12-07 계산기): 스위치 req,nw를 켠 복사본에서 리퀘스트가 「모이는 대로 떠남 → 칸 → nqEnd → reqReturn → reqComplete」까지 도는지 따라감 — 게임 파일을 고치지 않음
//   node prototype/tools/dev/req_nw_try.js [씨앗 7000] [주 40] [봇 manage]   → 리퀘스트 원정마다 한 줄 (보내기 → 떠남 → 칸 → 끝 → 장의 상태)
//   ONLY=search (찾기만) · ONLY=hunt · TRIAL=1 (시험만)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, GD = ctx.GAME_DATA;
const seed = +(process.argv[2] || 7000), WEEKS = +(process.argv[3] || 40), BOT = process.argv[4] || 'manage', ONLY = process.env.ONLY || '';
const D = Sim.defaults(); D.growth.mileAuto = 1; D.req = Object.assign({}, D.req, { nw: 1 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
const NQ = Object.fromEntries(GD.namedQuests.map(d => [d.id, d])), BW = 70, trips = new Map(), seenQ = {};
const see = () => { for (const x of g.active) if (x && x.nw && x.q && x.q.rq != null && !trips.has(x)) { const r = g.req.open.find(y => y.id === x.q.rq); trips.set(x, { r, rid: x.q.rq, key: x.q.rqKey, t0: g.tick, w0: g.week, q: seenQ[x.q.rq], party: x.party.slice(), nodes: x.q.nodes.map(c => c.k + (c.k === 'M' ? ':' + c.mon + '×' + c.n : ':' + c.stat + '/' + c.amt)).join(' '), dead: x.deadT - x.startT, steps: 0, cells: [] }); } };
const out = [];
for (let w = 0; w < WEEKS; w++) {
  Gm.botStep(g, BOT); see(); const end = g.tick + BW;
  while (g.tick < end) {
    if (g.main && g.main.state === 'live') break;
    for (const r of g.req.open) if (r.state === 'queued' && seenQ[r.id] == null) seenQ[r.id] = g.tick;
    const before = new Map([...trips.keys()].filter(x => !x.end).map(x => [x, x.i]));
    Gm.stepBeat(g); see();
    for (const [x, i0] of before) { const T = trips.get(x); if (x.i !== i0) T.cells.push(g.tick - T.t0); if (x.end && !T.done) { T.done = g.tick; T.ok = x.ok; T.why = x.why; const r = g.req.open.find(y => y.id === T.rid); T.dodge = Object.keys(x.dodge || {}).length; T.down = Object.keys(x.down || {}).length; T.after = r ? r.state + (r.fails ? ' · fails ' + r.fails : '') : 'done(' + ((g.req.done[T.key] || {}).n || 0) + ')'; } }
  }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
}
for (const [x, T] of trips) {
  const d = NQ[T.key]; if (ONLY && d.type !== ONLY) continue; if (process.env.TRIAL && !/trial/.test(T.key)) continue;
  const names = T.party.map(id => { const a = g.advs.find(z => z.id === id); return a ? `${a.name}(Lv${a.lv} ${a.cls})` : id; }).join(', ');
  console.log(`${T.key} 「${d.name}」 ${d.type} ${d.weeks}주 | 보내기 ${T.q != null ? T.q : '?'} → 떠남 ${T.t0} (기다림 ${T.q != null ? T.t0 - T.q : '?'}박자 · ${T.w0}주) | 기한 ${T.dead}박자 | 칸 ${T.nodes} | 칸을 마친 박자 ${T.cells.join(',')} | 끝 ${T.done != null ? T.done - T.t0 + '박자 · ' + (T.ok ? '해냄' : '못 함 ' + T.why) : '아직'} | 쓰러짐 ${T.down || 0} · 피함 ${T.dodge || 0} | 장: ${T.after || '-'} | ${names}`);
}
console.log(`리퀘스트 원정 ${trips.size} · 끝남 ${[...trips.values()].filter(T => T.done).length} · 해냄 ${[...trips.values()].filter(T => T.ok).length} · 장의 상태 ${JSON.stringify(g.req.open.map(r => r.key + ':' + r.state))} · 해낸 리퀘스트 ${JSON.stringify(Object.fromEntries(Object.entries(g.req.done).map(([k, v]) => [k, v.n])))}`);
console.log('qlv의 undefined:', g.qlv && g.qlv.undefined ? 'yes' : 'no', '· first의 undefined:', g.advs.some(a => a.first && Object.keys(a.first).some(k => k.startsWith('undefined'))) ? 'yes' : 'no', '· 게시판에 붙은 리퀘스트:', g.board.filter(q => q.rq != null).length);
