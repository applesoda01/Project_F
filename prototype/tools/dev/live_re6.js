'use strict';
// 살리기 재-6 (2026-12-08 계산기 · 재기만): 주 능력이 아닌 능력에 준 3점 — 5주의 첫 모험가(전사)를 맨몸 / 힘 · 민첩 · 기교 +3 · +6으로 바꿔 싸움(게시판 · 리퀘스트)에 혼자 보냄 (능력의 차례: 힘 · 민첩 · 지력 · 정신 · 기교)
//   node prototype/tools/dev/live_re6.js <씨앗> → JSON 한 줄 (스무 판: seq 7000 7019 | xargs -P 2 -I{} sh -c 'node prototype/tools/dev/live_re6.js {} > r{}.json'). 사람의 새 게임과 같은 설정(tut on 1 · auto 1 · seq 1 · req.nw 1 · adv.startCount 0) · 판을 미는 손은 경영 봇
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, BW = 70, seed = +process.argv[2];
const D = Sim.defaults(); D.growth.mileAuto = 1; D.tut = Object.assign({}, D.tut, { on: 1, auto: 1, seq: 1 }); D.req = Object.assign({}, D.req, { nw: 1 }); D.adv = Object.assign({}, D.adv, { startCount: 0 });
const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
const WID = g.tutR.wid, snaps = {}, reqs = [], seen = new Set();
const idle = s => { const a = s.advs.find(x => x.id === WID); return a && a.alive && a.state === 'town' && a.sub !== 'prep' && !s.active.some(x => x.party.includes(WID)); };
const scanReq = () => { for (const r of ((g.req || {}).open || [])) if (!r.tut && !seen.has(r.id) && reqs.length < 5 && g.tutR.end) { seen.add(r.id); reqs.push(JSON.parse(JSON.stringify(r))); } };
for (let w = 0; w < 12 && !snaps[9]; w++) {
  Gm.botStep(g, 'manage'); const end = g.tick + BW;
  while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); scanReq();
    for (const W of [5, 9]) if (!snaps[W] && g.week >= W - 1 && g.tutR.end && idle(g)) snaps[W] = { s: Gm.serialize(g), week: g.week + 1, tick: g.tick, board: g.board.filter(q => q.nw && q.g === 0 && q.only == null).map(q => q.id) }; }
  Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
}
// 사람을 보내는 리퀘스트(싸움 · 찾기): 튜토리얼의 둘(r6 · r7 — 튜토리얼의 쉽게는 빼고) + 번호가 앞선 다섯. 처음 열리는 리퀘스트는 대개 기부 · 납품 · 마을(사람을 보내지 않음)이라 이렇게 고름
const REQK = ['f_req_bat01', 'f_req_bat07', 'f_req_bat02', 'f_req_bat03', 'f_req_bat04'];   // 싸움만
const VAR = ['bare', 'k0_3', 'k1_3', 'k4_3', 'k0_6', 'k1_6', 'k4_6'];
function apply(s, a, v) {
  a.eq = [-1, -1, -1]; a.hp = a.hpMax; if (a.mpMax) a.mp = a.mpMax;   // 맨몸 · 체력 가득에서 시작 (모든 꼴의 바탕)
  { const m = /^k(\d)_(\d+)$/.exec(v); if (m) Gm.statGain(s, a, +m[1], +m[2]); }
  if (v === 's4') Gm.statGain(s, a, a.core, 4); if (v === 's10') Gm.statGain(s, a, a.core, 10); if (v === 'train6') Gm.statGain(s, a, a.core, 6);
  if (v === 'wpn' || v === 'wpnArm') { s.cfg.gear = Object.assign({}, s.cfg.gear, { needSmith: 0 }); s.townUnlock = Object.assign({}, s.townUnlock, { smith: true }); }   // 대장간 없이 건넴(재기만)
}
function run(snap, target, v) {
  const s = Gm.deserialize(snap.s), a = s.advs.find(x => x.id === WID); s._noLog = false;
  apply(s, a, v);
  let gave = null;
  if (v === 'wpn' || v === 'wpnArm') { s.gearInv = s.gearInv || {}; gave = [];
    for (const k of v === 'wpn' ? [0] : [0, 1]) { const T = Gm.GEAR_ITEMS ? Gm.GEAR_ITEMS() : null; const before = JSON.stringify(a.eq); fillF(s); const r = Gm.smithGift(s, a.id, k); gave.push(r && r.ok !== false && JSON.stringify(a.eq) !== before ? 1 : 0); } }
  const st0 = a.stats[a.core], hp0 = a.hp;
  let q, x;
  if (target.t === 'b') { q = s.board.find(z => z.id === target.id); if (!q) return null; Gm.nqLaunchT(s, q, [a]); s.board = s.board.filter(z => z !== q); }
  else { const R = s.req = s.req || { open: [], done: {} }; let r = R.open.find(z => z.id === target.r.id); if (!r) { r = JSON.parse(JSON.stringify(target.r)); r.state = 'open'; delete r.party; R.open.push(r); }
    q = Gm.reqQuestNw(s, r, false); r.state = 'active'; r.qid = q.id; r.party = [a.id]; Gm.nqLaunchT(s, q, [a]); }
  x = s.active.find(z => z.q === q); if (!x) return { err: 'nolaunch' };
  const t0 = s.tick; const STS = [], HK = new Set(); let hits = 0, steps = 0, fSteps = 0, minHp = 1, cells = q.nodes.filter(c => c.k !== 'T').map(c => c.k).join(''), mCells = 0, lastI = -1;
  for (let b = 0; b < 70 * 6 && !x.end; b++) {
    const acc0 = x.acc, inM = !!(x.cs && x.cs.k === 'M'), st0 = inM ? x.cs.st : null;
    Gm.stepBeat(s);
    if (x.acc != null && acc0 != null && x.acc < acc0) { steps++; if (inM) fSteps++; }
    for (const st of new Set([st0, x.cs && x.cs.k === 'M' ? x.cs.st : null])) { if (!st) continue; if (!STS.includes(st)) STS.push(st); for (const e of (st.log || [])) { const key = STS.indexOf(st) + ':' + e.r + ':' + e.to + ':' + e.d + ':' + e.t; if (e.t === 'hit' && e.by === a.id && !HK.has(key)) { HK.add(key); hits++; } } }
    const u = x.cs && x.cs.k === 'M' && x.cs.st ? x.cs.st.P.find(z => z.id === a.id) : null, r = u ? u.hp / Math.max(1, u.maxHp) : a.hp / Math.max(1, a.hpMax); if (r < minHp) minHp = r;
  }
  return { v, t: target.t, name: q.name, cells, ok: !!x.ok, why: x.why, beats: s.tick - t0, steps, fSteps, hits, rounds: STS.reduce((t, st) => t + (st.round || 0), 0), mN: q.nodes.filter(c => c.k === 'M').length, lost: +(1 - minHp).toFixed(3), down: !!(x.down && x.down[a.id]), reward: x.ok ? q.reward : 0, rq: q.rqKey || null, paper: q.reward, mats: x.mats || 0, dead: s.tick > (x.deadT || 0) ? 1 : 0, gave, st: +st0.toFixed(1), lv: a.lv };
}
const FALL = ((ctx.GAME_DATA.content && ctx.GAME_DATA.content.items) || []).filter(i => i.kind === 'gear' && i.grade === 'F').map(i => i.id);
function fillF(s) { for (const id of FALL) s.gearInv[id] = 1; }   // F급 장비를 창고에 하나씩 — giftItems가 그 사람 · 칸에 맞는 것을 고름
const out = { seed, snaps: {}, rows: [] };
// F급 물건 id 목록: 데이터에서 (등급 F)
for (const W of [5]) { const S = snaps[W]; if (!S) continue; out.snaps[W] = { week: S.week, board: S.board.length };
  const s0 = Gm.deserialize(S.s), a0 = s0.advs.find(x => x.id === WID); out.snaps[W].lv = a0.lv; out.snaps[W].st = +a0.stats[a0.core].toFixed(1); out.snaps[W].eq = a0.eq.join(',');
  const T = S.board.filter(id => { const q = Gm.deserialize(S.s).board.find(z => z.id === id); return q && q.nodes.some(c => c.k === 'M'); }).map(id => ({ t: 'b', id })).concat(REQK.map((key, i) => ({ t: 'r', r: { id: 90000 + i, key, state: 'open', party: [] } })));
  for (const tg of T) for (const v of VAR) { const r = run(S, tg, v); if (r) { r.W = W; out.rows.push(r); } } }
out.reqs = reqs.map(r => r.key);
console.log(JSON.stringify(out));
