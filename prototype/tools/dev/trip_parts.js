'use strict';
// 원정 한 번의 박자가 어디에 쓰이나 · 일 칸 하나의 박자 · 간 사람 수 · 여섯 계단에 처음 들어서는 주와 전사의 한 대 (2026-12-03 재는 세션 · 맡긴 것 M-6 · M-5의 덧붙임) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/trip_parts.js [판 수=30] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · JSON=1 이면 끝에 한 줄 JSON)
//   무엇을 재나 (새 의뢰서의 원정):
//     가. 묶음(1 · 2) · 종이의 Lv(1 · 2 · 3) · 보스마다 — 원정 한 번의 박자를 싸움 · 일 칸 · 함정 · 보물상자 · 그 밖으로 가름 · 간 사람 수 · 해낸 몫 (열두 주 묶음)
//     나. 칸 하나에 드는 박자 — 일 칸(양 · 파티의 능력치 합) · 싸움 칸 · 함정 · 보물상자
//     다. 여섯 계단(묶음 × Lv)에 처음 들어서는 주 · 그 주 길드의 전사 한 대(맨몸 = 장비 없이 · 든 값 = 지금 장비와 강화 그대로)
//   재는 법: 박자마다 Gm.stepBeat의 앞 · 뒤에서 원정(s.active의 nw)의 칸 번호(x.i)와 칸의 상태(x.cs)를 읽어, 그 박자에 일한 칸의 갈래를 정함. 읽기만 함
//           원정의 길이 = 끝난 박자 − 떠난 박자(x.startT). 「그 밖」 = 길이 − (갈래마다의 합)
//   걸리는 시간: 한 봇 30판 72주에 1분쯤
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA, CB = ctx.GuildCombat.make(GD);
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const SETOF = Object.fromEntries(GD.frames.frames.map(f => [f.id, f.set || 1])), ST = ['힘', '민첩', '지력', '정신', '기교'];
const NB = Math.ceil(WEEKS / 12), bk = w => Math.min(NB - 1, Math.floor((w - 1) / 12)), bkName = b => `${b * 12 + 1} ~ ${Math.min(WEEKS, b * 12 + 12)}주`, SHOW = [...new Set([0, 1, 3, NB - 1].filter(b => b < NB))];
const f0 = v => v == null || !isFinite(v) ? '—' : v.toFixed(0), f1 = v => v == null || !isFinite(v) ? '—' : v.toFixed(1), pc = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(0) + '%';
const KINDS = ['M', 'W', 'T', 'C'], OUT = { n: N, weeks: WEEKS, seed0: SEED0, bots: {} };
const tierOf = x => x.q.boss != null ? (x.q.boss >= 5 ? '둘째 보스' : '첫 보스') : `묶음 ${SETOF[x.q.tid] || 1} · Lv ${x.q.lv || 1}`;
const TIERS = ['묶음 1 · Lv 1', '묶음 1 · Lv 2', '묶음 1 · Lv 3', '묶음 2 · Lv 1', '묶음 2 · Lv 2', '묶음 2 · Lv 3', '첫 보스', '둘째 보스'];
for (const [kind, name] of BOTS) {
  const T = {}, tOf = (t, b) => { const o = T[t] = T[t] || []; return o[b] = o[b] || { n: 0, ok: 0, beats: 0, lens: [], M: 0, W: 0, T: 0, C: 0, party: 0, pn: {}, nodes: { M: 0, W: 0, T: 0, C: 0 } }; };
  const CELL = {}, cOf = (t, k, b) => { const o = CELL[t + '|' + k] = CELL[t + '|' + k] || []; return o[b] = o[b] || { n: 0, beats: 0, min: Infinity, max: 0, amt: 0, sum: 0, sumN: 0, up: 0, five: 0, stat: {} }; };
  const FIRST = {};   // FIRST[계단] = [{ w, bare, armed, top, armedN, n, partyArmed: [] }] — 판마다 하나
  for (let i = 0; i < N; i++) { const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, SEED0 + i); Gm.autoPlace(g, true);
    const track = new Map(), firstSeen = {};
    const bareOf = a => CB.unit(Object.assign({}, a, { enhB: null, rareW: null, rareA: null, sp: null, keepHp: 0, keepMp: 0, quirk: null }), k => Math.min(g.cfg.growth.statCap, a.stats[k]), [-1, -1, -1], 0).atk;
    const armedOf = a => CB.unit(a, k => Gm.finalStat(g, a, k), Gm.eqOf(a), 0).atk;
    const onLaunch = x => { const t = tierOf(x); track.set(x, { t, b: bk(curW), k: { M: 0, W: 0, T: 0, C: 0 }, cells: {}, startT: x.startT });
      if (!firstSeen[t] && x.q.boss == null) { firstSeen[t] = 1; const Wr = g.advs.filter(a => a.alive && !a.left && a.core === 0), Pw = x.party.map(id => g.advs.find(a => a.id === id)).filter(a => a && a.core === 0);
        const bare = Wr.map(bareOf), armed = Wr.map(armedOf); (FIRST[t] = FIRST[t] || []).push({ w: curW, n: Wr.length, bare: bare.reduce((p, q) => p + q, 0) / Math.max(1, bare.length), bareMax: Math.max(...bare), armed: armed.reduce((p, q) => p + q, 0) / Math.max(1, armed.length), armedMax: Math.max(...armed),
          wpn: Wr.filter(a => Gm.eqOf(a)[0] >= 0).length, lv: Wr.reduce((p, a) => p + a.lv, 0) / Math.max(1, Wr.length), party: Pw.map(armedOf), partyN: x.party.length }); } };
    let curW = 1;
    const hk = arr => { if (arr && !arr.__th) { const push = arr.push; Object.defineProperty(arr, 'push', { value: function (...xs) { for (const x of xs) if (x && x.nw) onLaunch(x); return push.apply(this, xs); }, enumerable: false, configurable: true }); Object.defineProperty(arr, '__th', { value: 1, enumerable: false }); } return arr; };   // 떠나는 순간을 읽기만 (bot_table.js와 같은 고리)
    let act = hk(g.active); Object.defineProperty(g, 'active', { configurable: true, enumerable: true, get: () => act, set: v => { act = hk(v); } });
    const finish = (x, r) => { const o = tOf(r.t, r.b), len = g.tick - r.startT; o.n++; if (x.ok) o.ok++; o.beats += len; o.lens.push(len); for (const k of KINDS) o[k] += r.k[k]; o.party += x.party.length; o.pn[x.party.length] = (o.pn[x.party.length] || 0) + 1; for (const c of x.q.nodes) o.nodes[c.k]++; if (x.chest) o.nodes.C++; track.delete(x); };
    for (let w = 0; w < WEEKS; w++) { curW = w + 1; Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break;
        const before = new Map(); for (const [x] of track) before.set(x, { i: x.i, k: x.cs ? x.cs.k : null });
        Gm.stepBeat(g);
        for (const [x, r] of track) { const b = before.get(x) || { i: 0, k: null };
          let k = b.k, idx = b.i; if (!k) { if (x.cs && x.cs.k !== 'C') { k = x.cs.k; idx = x.i; } else if (x.i > b.i && x.q.nodes[x.i - 1]) { idx = x.i - 1; k = x.q.nodes[idx].k; } else if (x.cs && x.cs.k === 'C') k = 'C'; }   // 앞서 지난 칸(다시 가는 종이)은 건너뛰므로 칸 번호는 뒤의 값으로
          if (k) { r.k[k]++; const key = k === 'C' ? 'C' : idx, c = r.cells[key] = r.cells[key] || { k, beats: 0, node: k === 'C' ? null : x.q.nodes[idx], sum: null, up: null };
            c.beats++; if (c.sum == null && x.cs && x.cs.k === k && x.cs.sum != null) c.sum = x.cs.sum; if (c.up == null) c.up = x.party.filter(id => !x.down[id]).length;
            const doneNow = k === 'C' ? (!x.cs || x.end) : (x.i > idx || x.end);
            if (doneNow && !c.closed) { c.closed = 1; const passed = k === 'C' ? (x.chest && x.chest.state === 'open') : x.i > idx; if (passed) { const o = cOf(r.t, k, r.b); o.n++; o.beats += c.beats; o.min = Math.min(o.min, c.beats); o.max = Math.max(o.max, c.beats); o.up += c.up;
              if (k === 'W' || k === 'T') { o.amt += c.node.amt; if (c.sum != null) { o.sum += c.sum; o.sumN++; } if (k === 'W') o.stat[c.node.stat] = (o.stat[c.node.stat] || 0) + 1; if (k === 'T' && c.beats >= 5) o.five++; }
              if (k === 'C') { o.amt += x.chest.amt; } } } }
          if (x.end) finish(x, r); } }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); } }
  // ---------- 표 ----------
  const O = OUT.bots[kind] = { tier: {}, cell: {}, first: {} };
  console.log(`\n# ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1}`);
  console.log(`\n### 가. 원정 한 번의 박자가 어디에 쓰이나 (${name} · 떠난 주의 열두 주 묶음 · 해내지 못한 원정도 넣음)\n`);
  console.log('| 계단 | 주 | 원정 (한 판) | 한 번 (박자 · 가운데) | 싸움 | 일 칸 | 함정 | 보물상자 | 그 밖 | 칸의 수: 싸움 · 일 · 함정 · 상자 | 간 사람 (평균 · 1명 · 2명 · 3명) | 해낸 몫 |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const t of TIERS) { if (!T[t]) continue; O.tier[t] = [];
    const rows = [...SHOW.map(b => [bkName(b), [b]]), ['모든 주', [...Array(NB).keys()]]];
    for (const [label, bs] of rows) { const L = bs.map(b => T[t][b]).filter(Boolean); if (!L.length) continue; const S = k => L.reduce((s, o) => s + (typeof k === 'function' ? k(o) : o[k]), 0), n = S('n'); if (!n) continue;
      const lens = [].concat(...L.map(o => o.lens)).sort((a, b) => a - b), oth = S('beats') - S('M') - S('W') - S('T') - S('C'), pn = k => L.reduce((s, o) => s + (o.pn[k] || 0), 0);
      O.tier[t].push({ label, n: n / N, beats: S('beats') / n, mid: lens[Math.floor(lens.length / 2)], M: S('M') / n, W: S('W') / n, T: S('T') / n, C: S('C') / n, other: oth / n, party: S('party') / n, p1: pn(1) / n, p2: pn(2) / n, p3: pn(3) / n, ok: S('ok') / n });
      console.log(`| ${t} | ${label} | ${f1(n / N)} | ${f1(S('beats') / n)} · ${lens[Math.floor(lens.length / 2)]} | ${f1(S('M') / n)} | ${f1(S('W') / n)} | ${f1(S('T') / n)} | ${f1(S('C') / n)} | ${f1(oth / n)} | ${['M', 'W', 'T', 'C'].map(k => f1(S(o => o.nodes[k]) / n)).join(' · ')} | ${f1(S('party') / n)}명 · ${pc(pn(1) / n)} · ${pc(pn(2) / n)} · ${pc(pn(3) / n)} | ${pc(S('ok') / n)} |`); } }
  console.log(`\n### 나. 칸 하나에 드는 박자 — 다 지난 칸만 (${name} · 모든 주 · 괄호의 주 묶음은 일 칸만 따로)\n`);
  console.log('| 계단 | 칸 | 주 | 지난 칸 (한 판) | 박자 (평균 · 가장 짧은 · 가장 긴) | 양 (평균) | 파티의 능력치 합 (평균) | 그때 서 있던 사람 |'); console.log('| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |');
  const KN = { M: '싸움 칸', W: '일 칸', T: '함정', C: '보물상자' };
  for (const t of TIERS) for (const k of ['W', 'M', 'T', 'C']) { const A = CELL[t + '|' + k]; if (!A) continue; O.cell[t + '|' + k] = [];
    const rows = k === 'W' ? [...SHOW.map(b => [bkName(b), [b]]), ['모든 주', [...Array(NB).keys()]]] : [['모든 주', [...Array(NB).keys()]]];
    for (const [label, bs] of rows) { const L = bs.map(b => A[b]).filter(Boolean); if (!L.length) continue; const S = q => L.reduce((s, o) => s + o[q], 0), n = S('n'); if (!n) continue;
      const mn = Math.min(...L.map(o => o.min)), mx = Math.max(...L.map(o => o.max));
      O.cell[t + '|' + k].push({ label, n: n / N, beats: S('beats') / n, min: mn, max: mx, amt: S('amt') / n, sum: S('sumN') ? S('sum') / S('sumN') : null, up: S('up') / n, five: k === 'T' ? S('five') / n : null });
      console.log(`| ${t} | ${KN[k]}${k === 'T' ? ` (다섯 박자를 채운 몫 ${pc(S('five') / n)})` : ''} | ${label} | ${f1(n / N)} | ${f1(S('beats') / n)} · ${mn} · ${mx} | ${k === 'M' ? '—' : f0(S('amt') / n)} | ${S('sumN') ? f1(S('sum') / S('sumN')) : '—'} | ${f1(S('up') / n)}명 |`); } }
  console.log(`\n### 다. 여섯 계단에 처음 들어서는 주 · 그 주 길드의 전사 한 대 (${name} · 판마다 그 계단의 종이가 처음 떠난 때)\n`);
  console.log('| 계단 | 처음 들어서는 주 (평균 · 가장 이른 · 가장 늦은 · 들어선 판) | 그때 길드의 전사 (사람 수 · 평균 레벨) | 맨몸의 한 대 (평균 · 가장 높은) | 든 값 (평균 · 가장 높은) | 무기를 든 전사의 몫 | 그 종이에 간 전사의 든 값 (평균 · 사람 수) | 그 종이에 간 사람 수 |'); console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const t of TIERS.slice(0, 6)) { const F = FIRST[t]; if (!F) continue; const A = k => F.reduce((s, r) => s + r[k], 0) / F.length, ws = F.map(r => r.w), pw = [].concat(...F.map(r => r.party));
    O.first[t] = { games: F.length, w: A('w'), wMin: Math.min(...ws), wMax: Math.max(...ws), n: A('n'), lv: A('lv'), bare: A('bare'), bareMax: Math.max(...F.map(r => r.bareMax)), armed: A('armed'), armedMax: Math.max(...F.map(r => r.armedMax)), wpn: F.reduce((s, r) => s + r.wpn, 0) / F.reduce((s, r) => s + r.n, 0), partyW: pw.length ? pw.reduce((a, b) => a + b, 0) / pw.length : null, partyWn: pw.length, partyN: A('partyN') };
    const o = O.first[t]; console.log(`| ${t} | ${f1(o.w)}주 · ${o.wMin}주 · ${o.wMax}주 · ${o.games}판 | ${f1(o.n)}명 · Lv ${f1(o.lv)} | ${f1(o.bare)} · ${f1(o.bareMax)} | ${f1(o.armed)} · ${f1(o.armedMax)} | ${pc(o.wpn)} | ${f1(o.partyW)} · ${o.partyWn}명 | ${f1(o.partyN)}명 |`); }
}
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT));
