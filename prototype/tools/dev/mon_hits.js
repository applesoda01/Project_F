'use strict';
// 몬스터마다 「몇 번에 잡히나」 · 한 대의 흔들림 · 무리 하나의 박자 · 싸움 끝의 남은 체력 (2026-12-03 재는 세션 · 맡긴 것 M-5 · M-3) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/mon_hits.js [판 수=30] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · JSON=1 이면 끝에 한 줄 JSON)
//   무엇을 재나 (새 의뢰서의 싸움만):
//     가. 몬스터마다 — 한 무리의 마릿수 · 한 칸의 무리 수 · 처음 만난 주 · 처음 만난 주에 직업마다 「기본 한 대(공격 − 방어)로 몇 번 · 한 대 뒤 남는 몫」 · 한 방이 되는 때
//     나. 한 대의 흔들림 — 실제 타격 ÷ 기본 한 대의 나뉨 · 치명타 · 스킬의 몫 · 「기본으로 두 번」인 적이 실제로 몇 번에 잡혔나
//     다. 1 ~ 12주(와 뒤의 묶음) — 한 마리에 든 타수의 나뉨 · 무리 하나의 박자 · 싸움이 끝났을 때 맨 앞 사람의 남은 체력
//   재는 법: 게임이 박자마다 부르는 GuildCombat.step을 감쌈(beat_hits.js와 같은 길). 싸움이 시작될 때의 전투 단위(밥 · 날 세우기 · 점이 얹힌 실제 값)와 그 박자의 기록(st.log)을 읽기만 함
//   걸리는 시간: 한 봇 30판 72주에 1분 30초쯤
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
let wrapStep = null;
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  if (f === 'combat.js') { const make0 = ctx.GuildCombat.make; ctx.GuildCombat.make = function () { const C = make0.apply(this, arguments); if (C && C.step) { const s0 = C.step; C.step = function (st, R) { return wrapStep ? wrapStep(s0, this, st, R) : s0.call(this, st, R); }; } return C; }; } }
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA, MONS = GD.frames.monsters, CC = GD.balance.combat;
const FSET = Object.fromEntries(GD.frames.frames.map(f => [f.id, f.set || 1])), TIERS = ['묶음 1 · Lv 1', '묶음 1 · Lv 2', '묶음 1 · Lv 3', '묶음 2 · Lv 1', '묶음 2 · Lv 2', '묶음 2 · Lv 3'];
let curG = null;   // 지금 도는 판 — 싸움이 어느 종이의 것인지 찾을 때만 읽음 (2026-12-03 M-8: 계단마다의 표)
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const CLS = ['전사', '궁수', '마법사', '성직자', '도적'], NB = Math.ceil(WEEKS / 12), bk = w => Math.min(NB - 1, Math.floor((w - 1) / 12)), bkName = b => `${b * 12 + 1} ~ ${Math.min(WEEKS, b * 12 + 12)}주`;
const Q4 = Math.ceil(WEEKS / 4), q4 = w => Math.floor((w - 1) / 4);   // 「한 방이 되는 때」는 넉 주 묶음으로 봄
const f0 = v => v == null || !isFinite(v) ? '—' : v.toFixed(0), f1 = v => v == null || !isFinite(v) ? '—' : v.toFixed(1), f2 = v => v == null || !isFinite(v) ? '—' : v.toFixed(2), pc = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(0) + '%';
const pct = (L, p) => L.length ? L[Math.min(L.length - 1, Math.floor(L.length * p))] : null;
const OUT = { n: N, weeks: WEEKS, seed0: SEED0, sps: CC.speedPerSkill, bots: {} };
for (const [kind, name] of BOTS) {
  let gi = 0, wk = 1;                       // 지금 도는 판 · 주
  const TR = {}, trOf = (t, c, first) => { const o = TR[t] = TR[t] || { first: {}, all: [0, 1, 2, 3, 4].map(() => ({ n: 0, hist: {}, rem: 0, hit: 0, hp: 0 })), f: [0, 1, 2, 3, 4].map(() => ({ n: 0, hist: {}, rem: 0, hit: 0, hp: 0 })) }; return first ? o.f[c] : o.all[c]; };   // 계단(묶음 × Lv)마다 · 직업마다 — 보통의 적(보스 · 우두머리 아님)에게 기본 한 대로 몇 번
  const S = {};                             // S[몬스터] = 모은 것
  const monOf = k => S[k] = S[k] || { first: {}, pack: {}, wavesN: {}, hp: 0, def: 0, hpN: 0,
    pairF: CLS.map(() => ({ n: 0, hit: 0, cnt: 0, rem: 0, hist: {} })),                     // 처음 만난 주의 (사람 · 몬스터) 짝
    pairQ: CLS.map(() => Array.from({ length: Q4 }, () => ({ n: 0, one: 0, sure: 0 }))),    // 넉 주 묶음마다: 짝 · 기본 한 대로 한 방 · 가장 작은 한 대로도 한 방
    kill: Array.from({ length: NB }, () => ({ n: 0, hist: {}, hits: 0, rem1: 0, rem1N: 0 })),   // 실제로 든 타수
    wave: Array.from({ length: NB }, () => ({ n: 0, beats: 0 })),
    end: Array.from({ length: NB }, () => ({ n: 0, front: 0, low: 0, down: 0, party: 0, beats: 0, lens: [] })) };
  const VAR = CLS.map(() => Array.from({ length: NB }, () => ({ hits: 0, plain: [], hard: [], crit: 0, skill: {}, critP: 0, critN: 0 })));   // 흔들림
  const TWO = Array.from({ length: NB }, () => ({ n: 0, hist: {}, rem: [], }));   // 「기본으로 두 번」인 적 — 첫 타격을 준 사람의 기본 한 대로 봄
  const live = new Map();
  wrapStep = function (step0, self, st, R) {
    let L0 = live.get(st);
    if (!L0) {   // 싸움의 첫 박자 — 시작할 때의 값을 적음
      const key = st.E.length ? st.E[0].mon : null; L0 = { key, w: wk, beats: 0, wi: st.wi, wBeats: 0, en: st.E.map(() => ({ n: 0, first: null, by: null })) }; live.set(st, L0);
      if (key && MONS[key]) { const M = monOf(key), first = M.first[gi] == null || M.first[gi] === wk; if (M.first[gi] == null) M.first[gi] = wk;
        M.wavesN[st.waves.length] = (M.wavesN[st.waves.length] || 0) + 1;
        const types = {}; for (const e of st.E) if (!types[e.mon]) types[e.mon] = e;
        for (const wv of st.waves) { const e0 = st.E[wv[0]]; if (e0 && !e0.boss) { const Mk = monOf(e0.mon); Mk.pack[wv.length] = (Mk.pack[wv.length] || 0) + 1; } }
        for (const mk in types) { const e = types[mk], Mk = monOf(mk); Mk.hp += e.maxHp; Mk.def += e.def; Mk.hpN++; if (mk !== key && Mk.first[gi] == null) Mk.first[gi] = wk;
          const firstK = mk === key ? first : Mk.first[gi] === wk; if (firstK) { Mk.hpF = (Mk.hpF || 0) + e.maxHp; Mk.hpFN = (Mk.hpFN || 0) + 1; }
          for (const u of st.P) { const hit = Math.max(0, u.atk - (u.core === 2 ? 0 : e.def)), cnt = hit > 0 ? Math.ceil(e.maxHp / hit - 1e-9) : Infinity, rem = Math.max(0, 1 - hit / e.maxHp);
            const q = Mk.pairQ[u.core][q4(wk)]; q.n++; if (hit >= e.maxHp) q.one++; if (hit * (1 - CC.dmgVar) >= e.maxHp) q.sure++;
            if (firstK) { const p = Mk.pairF[u.core]; p.n++; p.hit += hit; p.cnt += Math.min(cnt, 99); p.rem += rem; const h = Math.min(cnt, 5); p.hist[h] = (p.hist[h] || 0) + 1; } } }
        for (const u of st.P) { const v = VAR[u.core][bk(wk)]; v.critP += u.crit; v.critN++; }
        const x = curG && curG.active.find(z => z.nw && z.cs && z.cs.st === st);   // 계단마다: 그 싸움의 종이를 찾아 (보스 종이는 뺌)
        if (x && x.q.boss == null) { const t = `묶음 ${FSET[x.q.tid] || 1} · Lv ${x.q.lv || 1}`; trOf(t, 0, false); const T0 = TR[t], firstT = T0.first[gi] == null || T0.first[gi] === wk; if (T0.first[gi] == null) T0.first[gi] = wk;
          for (const mk in types) { const e = types[mk]; if (e.boss) continue; for (const u of st.P) { const hit = Math.max(0, u.atk - (u.core === 2 ? 0 : e.def)), cnt = hit > 0 ? Math.min(4, Math.ceil(e.maxHp / hit - 1e-9)) : 4;
            for (const o of firstT ? [trOf(t, u.core, false), trOf(t, u.core, true)] : [trOf(t, u.core, false)]) { o.n++; o.hist[cnt] = (o.hist[cnt] || 0) + 1; o.rem += Math.max(0, 1 - hit / e.maxHp); o.hit += hit; o.hp += e.maxHp; } } } } } }
    const had = !!st.log; if (!had) st.log = []; const n0 = st.log.length, wi0 = st.wi;
    const r = step0.call(self, st, R), L = st.log.slice(n0); if (!had) st.log = null;
    L0.beats++; L0.wBeats++;
    for (const l of L) { if (l.t !== 'hit') continue; const e = st.E[l.to], u = st.P.find(p => p.id === l.by), z = L0.en[l.to]; if (!e || !u || !z) continue;
      const nom = Math.max(0, u.atk - (u.core === 2 || l.k === 'pierce' ? 0 : e.def)), b = bk(L0.w), v = VAR[u.core][b];
      v.hits++; if (l.k) v.skill[l.k] = (v.skill[l.k] || 0) + 1; if (l.c) v.crit++; if (!l.k && !l.c && nom > 0) (u.core !== 2 && e.def >= 20 ? v.hard : v.plain).push(l.d / nom);   // 기록의 d는 넘친 몫까지 적힌 값(정수로 반올림됨)
      z.n++; if (z.first == null) { z.first = l.hp / e.maxHp; z.by = u.core; z.two = nom > 0 && Math.ceil(e.maxHp / nom - 1e-9) === 2 && !e.boss; }
      if (l.hp <= 0 && !z.dead) { z.dead = 1; if (MONS[e.mon]) { const K = monOf(e.mon).kill[b]; K.n++; K.hits += z.n; const h = Math.min(z.n, 4); K.hist[h] = (K.hist[h] || 0) + 1; if (z.n > 1) { K.rem1 += z.first; K.rem1N++; } }
        if (z.two) { const T = TWO[b]; T.n++; const h = Math.min(z.n, 4); T.hist[h] = (T.hist[h] || 0) + 1; if (z.n > 1) T.rem.push(z.first); } } }
    if (st.wi !== wi0 || st.done) { const e0 = st.E[(st.waves[wi0] || [])[0]]; if (e0 && MONS[e0.mon] && st.waves[wi0].every(i => st.E[i].hp <= 0)) { const Wv = monOf(e0.mon).wave[bk(L0.w)]; Wv.n++; Wv.beats += L0.wBeats; } L0.wBeats = 0; }
    if (st.done) { if (L0.key && MONS[L0.key]) { const E = monOf(L0.key).end[bk(L0.w)], fr = st.P[0]; E.n++; E.party += st.P.length; E.beats += L0.beats; E.lens.push(L0.beats); const fv = fr.down ? 0 : fr.hp / fr.maxHp; E.front += fv; if (fv < 0.5) E.low++; if (st.P.some(p => p.down)) E.down++; } live.delete(st); }
    return r; };
  for (let i = 0; i < N; i++) { gi = i; const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, SEED0 + i); curG = g; Gm.autoPlace(g, true);
    for (let w = 0; w < WEEKS; w++) { wk = w + 1; Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); } live.clear(); }
  wrapStep = null;
  // ---------- 표 ----------
  const keys = Object.keys(MONS).filter(k => S[k]), normal = keys.filter(k => !MONS[k].boss), heads = keys.filter(k => MONS[k].boss && /Boss$/.test(k));
  console.log(`\n# ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1} · combat,speedPerSkill ${CC.speedPerSkill}`);
  console.log(`\n### 가. 몬스터마다 — 처음 만난 주에 기본 한 대(공격 − 방어 · 마법사는 방어를 무시)로 몇 번 · 한 대 뒤 남는 몫 (${name})\n`);
  console.log('| 몬스터 | 체력 (처음 만난 주 · 모든 싸움의 평균) · 방어 | 한 무리의 마릿수 · 한 칸의 무리 수 | 처음 만난 주 (평균 · 가장 이른 · 만난 판) | ' + CLS.map(c => c + ' (짝 수)').join(' | ') + ' |');
  console.log('| --- | ---: | --- | ---: | ' + CLS.map(() => '---').join(' | ') + ' |');
  const O = OUT.bots[kind] = { mon: {}, vary: {}, two: [] };
  for (const k of [...normal, ...heads]) { const M = S[k], fw = Object.values(M.first), pk = Object.entries(M.pack).sort((a, b) => b[1] - a[1]).map(([n]) => n).join(' · ') || '1', wn = Object.entries(M.wavesN).map(([n, c]) => `${n}무리 ${c}`).join(' · ');
    const cells = M.pairF.map(p => p.n ? `${f1(p.hit / p.n)} · ${f1(p.cnt / p.n)}번 · ${pc(p.rem / p.n)} (${p.n})` : '—');
    O.mon[k] = { name: MONS[k].name, hpFirst: M.hpFN ? M.hpF / M.hpFN : null, hp: M.hp / M.hpN, def: M.def / M.hpN, pack: M.pack, wavesN: M.wavesN, firstAvg: fw.reduce((a, b) => a + b, 0) / fw.length, firstMin: Math.min(...fw), games: fw.length, pairF: M.pairF.map(p => p.n ? { n: p.n, hit: p.hit / p.n, cnt: p.cnt / p.n, rem: p.rem / p.n, hist: p.hist } : null) };
    console.log(`| ${MONS[k].name}${MONS[k].boss ? ' (우두머리)' : ''} | ${f0(M.hpFN ? M.hpF / M.hpFN : null)} · ${f0(M.hp / M.hpN)} · ${f0(M.def / M.hpN)} | ${pk}마리 · ${MONS[k].boss ? '맨 끝 무리' : wn} | ${f1(O.mon[k].firstAvg)}주 · ${O.mon[k].firstMin}주 · ${fw.length}판 | ${cells.join(' | ')} |`); }
  console.log(`\n### 가-2. 한 방이 되는 때 — 넉 주 묶음에서 그 몬스터를 만난 짝 가운데 「기본 한 대 ≥ 체력」이 절반을 넘는 첫 묶음 (짝이 10보다 적은 묶음은 건너뜀) · 괄호는 마지막 열두 주에 한 방인 몫 (${name})\n`);
  console.log('| 몬스터 | ' + CLS.join(' | ') + ' |'); console.log('| --- | ' + CLS.map(() => '---').join(' | ') + ' |');
  for (const k of [...normal, ...heads]) { const M = S[k]; O.mon[k].one = [];
    const cells = M.pairQ.map(Q => { const b = Q.findIndex(q => q.n >= 10 && q.one / q.n > 0.5), last = Q.slice(-3).reduce((t, q) => ({ n: t.n + q.n, one: t.one + q.one, sure: t.sure + q.sure }), { n: 0, one: 0, sure: 0 });
      O.mon[k].one.push({ first: b < 0 ? null : b * 4 + 1, lastN: last.n, lastOne: last.n ? last.one / last.n : null, lastSure: last.n ? last.sure / last.n : null });
      return (b < 0 ? '없음' : `${b * 4 + 1} ~ ${b * 4 + 4}주`) + (last.n ? ` (${pc(last.one / last.n)})` : ' (—)'); });
    console.log(`| ${MONS[k].name}${MONS[k].boss ? ' (우두머리)' : ''} | ${cells.join(' | ')} |`); }
  console.log(`\n### 가-3. 계단마다 — 보통의 적(보스 · 우두머리 빼고)에게 기본 한 대로 몇 번 · 직업마다 (${name} · 「처음」 = 판마다 그 계단의 싸움을 처음 치른 주 · 「모든 주」 = 72주 모두)\n`);
  console.log('| 계단 | 때 | 처음 들어선 주 (평균) | ' + CLS.map(c => c + ': 한 번 · 두 번 · 세 번 · 네 번 넘게 (짝 · 한 대 뒤 남는 몫)').join(' | ') + ' |'); console.log('| --- | --- | ---: | ' + CLS.map(() => '---').join(' | ') + ' |');
  O.tier = {};
  for (const t of TIERS) { const o = TR[t]; if (!o) continue; const fw = Object.values(o.first); O.tier[t] = { first: fw.reduce((a, b) => a + b, 0) / fw.length, games: fw.length, f: null, all: null };
    for (const [lab, A, key] of [['처음', o.f, 'f'], ['모든 주', o.all, 'all']]) { O.tier[t][key] = A.map(c => c.n ? { n: c.n, hist: [1, 2, 3, 4].map(h => (c.hist[h] || 0) / c.n), rem: c.rem / c.n, hit: c.hit / c.n, hp: c.hp / c.n } : null);
      console.log(`| ${t} | ${lab} | ${f1(O.tier[t].first)}주 | ${A.map(c => c.n ? `${[1, 2, 3, 4].map(h => pc((c.hist[h] || 0) / c.n)).join(' · ')} (${c.n} · ${pc(c.rem / c.n)})` : '—').join(' | ')} |`); } }
  console.log(`\n### 나. 한 대의 흔들림 — 실제 타격 ÷ 기본 한 대 (스킬도 치명타도 아닌 타격 · 마법사는 방어를 무시하므로 모두 앞 칸) · 치명타 · 스킬의 몫 (${name})\n`);
  console.log('| 직업 | 주 | 타격 수 | 방어 20 아래인 적: 가장 작은 · 5% · 가운데 · 95% · 가장 큰 | 방어 30인 적(돌슬라임 · 성난 멧돼지 · 수정 거북): 가장 작은 · 가운데 · 가장 큰 | 치명타 확률(능력치) · 실제 치명타의 몫 | 스킬의 몫 (종류마다) |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | --- |');
  for (let c = 0; c < 5; c++) { O.vary[CLS[c]] = []; for (const b of [0, NB - 1]) { const v = VAR[c][b]; v.plain.sort((x, y) => x - y); v.hard.sort((x, y) => x - y); const sk = Object.entries(v.skill).map(([k, n]) => `${k} ${pc(n / v.hits)}`).join(' · ') || '없음';
    O.vary[CLS[c]].push({ b, hits: v.hits, min: v.plain[0], p5: pct(v.plain, 0.05), mid: pct(v.plain, 0.5), p95: pct(v.plain, 0.95), max: v.plain[v.plain.length - 1], hardMin: v.hard[0], hardMid: pct(v.hard, 0.5), hardMax: v.hard[v.hard.length - 1], critP: v.critN ? v.critP / v.critN : null, crit: v.hits ? v.crit / v.hits : null, skill: v.skill });
    console.log(`| ${CLS[c]} | ${bkName(b)} | ${v.hits} | ${f2(v.plain[0])} · ${f2(pct(v.plain, 0.05))} · ${f2(pct(v.plain, 0.5))} · ${f2(pct(v.plain, 0.95))} · ${f2(v.plain[v.plain.length - 1])} | ${v.hard.length ? f2(v.hard[0]) + ' · ' + f2(pct(v.hard, 0.5)) + ' · ' + f2(v.hard[v.hard.length - 1]) : '—'} | ${pc(v.critN ? v.critP / v.critN : null)} · ${pc(v.hits ? v.crit / v.hits : null)} | ${sk} |`); } }
  console.log(`\n### 나-2. 「기본 한 대로 두 번」인 적(보스 · 우두머리 빼고 · 첫 타격을 준 사람의 기본 한 대로 봄)이 실제로 몇 번에 잡혔나 (${name})\n`);
  console.log('| 주 | 잡은 수 | 한 번 | 두 번 | 세 번 | 네 번 넘게 | 첫 타격 뒤 남은 몫 (한 번에 안 잡힌 것 · 가장 작은 · 가운데 · 가장 큰) |'); console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (let b = 0; b < NB; b++) { const T = TWO[b]; if (!T.n) continue; T.rem.sort((x, y) => x - y); O.two.push({ b, n: T.n, hist: T.hist, remMin: T.rem[0], remMid: pct(T.rem, 0.5), remMax: T.rem[T.rem.length - 1] });
    console.log(`| ${bkName(b)} | ${T.n} | ${[1, 2, 3, 4].map(h => pc((T.hist[h] || 0) / T.n)).join(' | ')} | ${pc(T.rem[0])} · ${pc(pct(T.rem, 0.5))} · ${pc(T.rem[T.rem.length - 1])} |`); }
  console.log(`\n### 다. 한 마리에 실제로 든 타수(누가 때렸든 · 스킬 · 치명타 포함) · 무리 하나를 잡는 박자 · 싸움이 끝났을 때 맨 앞 사람의 남은 체력 (${name})\n`);
  console.log('| 몬스터 | 주 | 잡은 마리 | 한 번 · 두 번 · 세 번 · 네 번 넘게 | 평균 타수 | 무리 하나 (박자 · 무리 수) | 싸움 한 번 (박자 · 가운데 · 싸움 수 · 간 사람) | 맨 앞의 남은 체력 (평균 · 절반 아래인 싸움 · 누가 쓰러진 싸움) |'); console.log('| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  for (const k of [...normal, ...heads]) { const M = S[k]; O.mon[k].by = [];
    for (let b = 0; b < NB; b++) { const K = M.kill[b], Wv = M.wave[b], E = M.end[b]; if (!K.n && !E.n) continue; E.lens.sort((x, y) => x - y);
      O.mon[k].by.push({ b, kills: K.n, hist: K.hist, hits: K.n ? K.hits / K.n : null, waveBeats: Wv.n ? Wv.beats / Wv.n : null, waves: Wv.n, fights: E.n, fightBeats: E.n ? E.beats / E.n : null, party: E.n ? E.party / E.n : null, front: E.n ? E.front / E.n : null, low: E.n ? E.low / E.n : null, down: E.n ? E.down / E.n : null });
      console.log(`| ${MONS[k].name}${MONS[k].boss ? ' (우두머리)' : ''} | ${bkName(b)} | ${K.n} | ${K.n ? [1, 2, 3, 4].map(h => pc((K.hist[h] || 0) / K.n)).join(' · ') : '—'} | ${f2(K.n ? K.hits / K.n : null)} | ${Wv.n ? f1(Wv.beats / Wv.n) + ' · ' + Wv.n : '—'} | ${E.n ? `${f1(E.beats / E.n)} · ${pct(E.lens, 0.5)} · ${E.n} · ${f1(E.party / E.n)}명` : '—'} | ${E.n ? `${pc(E.front / E.n)} · ${pc(E.low / E.n)} · ${pc(E.down / E.n)}` : '—'} |`); } }
}
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT));
