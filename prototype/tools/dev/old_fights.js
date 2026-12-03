'use strict';
// 옛 길의 싸움(침공 · 던전 · 리퀘스트 · 승급 시험 · 옛 게시판)이 얼마나 자주 · 얼마나 길게 나오나 (2026-12-03 재는 세션 · 맡긴 것 M-7) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/old_fights.js [판 수=30] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · DG=0 이면 던전을 억지로 보내는 재기를 건너뜀 · JSON=1)
//   무엇을 재나:
//     가. 봇 판에서 — 옛 길로 떠난 것(리퀘스트 · 승급 시험 · 옛 게시판 · 던전)과 침공: 한 판에 몇 번 · 처음 나온 주 · 싸움 한 번의 라운드 · 기본 한 대로 몇 번 · 실제로 든 타수
//     나. 던전은 봇이 보내지 않으므로 따로: 경영 봇 판을 24 · 48 · 72주까지 돌린 뒤, 그때 길드에 있는 레벨 높은 셋을 도구가 한 번 보내 보고(Gm.dgLaunch) 그 판은 버림
//   재는 법: 옛 길로 떠나는 순간(s.active에 넣는 순간)의 미리 셈해 둔 싸움(x.fight — 라운드 · 기록)을 읽음 · 침공은 게임이 부르는 GuildCombat.fight를 감싸 부른 곳이 mainRun일 때만 셈(예상 승률의 모의는 뺌)
//           던전은 GuildCombat.DG.run · DG.foes를 감싸 기록을 켠(진짜) 판만 읽음. 「기본 한 대」 = 공격 − 방어(마법사는 방어를 무시) · R-3과 같은 식
//   걸리는 시간: 두 봇 30판 72주 2분 + 던전 2분
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
let onFight = null, onDg = null, dgBuf = null;
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
  if (f === 'combat.js') { const mk = ctx.GuildCombat.make; ctx.GuildCombat.make = function () { const o = mk.apply(this, arguments); if (!o) return o;
    const fi = o.fight; o.fight = function (U, foes, ...r) { const snap = onFight ? { U: U.filter(u => !u.down && u.hp > 0).map(u => ({ core: u.core, atk: u.atk })), foes: foes.map(e => ({ name: e.name, hp: e.hp, def: e.def || 0, boss: !!e.boss })) } : null; const res = fi.apply(this, [U, foes, ...r]); if (onFight) onFight(snap, res, new Error().stack); return res; };
    if (o.DG && o.DG.run) { const run = o.DG.run, foes0 = o.DG.foes;
      o.DG.foes = function () { const F = foes0.apply(this, arguments); if (dgBuf) dgBuf.push(F.map(e => ({ name: e.name, hp: e.hp, def: e.def || 0, boss: !!e.boss }))); return F; };
      o.DG.run = function (d, units, lead, risk, R, Dc, opt) { const real = !!(opt && opt.log && onDg); if (real) dgBuf = []; const U0 = real ? units.map(u => ({ core: u.core, atk: u.atk })) : null; const res = run.apply(this, arguments); if (real) { const B = dgBuf; dgBuf = null; onDg(U0, B, res); } return res; }; }
    return o; }; } }
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA, CB = ctx.GuildCombat.make(GD);
const N = +(process.argv[2] || 30), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const f1 = v => v == null || !isFinite(v) ? '—' : v.toFixed(1), pc = v => v == null || !isFinite(v) ? '—' : (v * 100).toFixed(0) + '%';
const hitOf = (u, e) => Math.max(0, u.atk - (u.core === 2 ? 0 : e.def)), cntOf = (u, e) => { const h = hitOf(u, e); return h > 0 ? Math.ceil(e.hp / h - 1e-9) : 99; };
const mkRow = () => ({ n: 0, games: new Set(), first: {}, fights: 0, win: 0, rounds: 0, rMin: Infinity, rMax: 0, foes: 0, party: 0, pair: 0, cnt: 0, kills: 0, hits: 0, hist: {}, names: {} });
function addFight(R, gi, U, foes, rounds, win, log) {   // U: [{core, atk}] · foes: [{name, hp, def}] · log: 기록(없으면 타수는 세지 않음)
  R.fights++; if (win) R.win++; R.rounds += rounds; R.rMin = Math.min(R.rMin, rounds); R.rMax = Math.max(R.rMax, rounds); R.foes += foes.length; R.party += U.length;
  const types = {}; for (const e of foes) { types[e.name] = types[e.name] || e; R.names[e.name] = (R.names[e.name] || 0) + 1; }
  for (const k in types) for (const u of U) { R.pair++; R.cnt += Math.min(99, cntOf(u, types[k])); }
  if (log) { const z = {}; for (const l of log) if (l.t === 'hit') { z[l.to] = (z[l.to] || 0) + 1; if (l.hp <= 0 && z[l.to] > 0) { R.kills++; R.hits += z[l.to]; const h = Math.min(4, z[l.to]); R.hist[h] = (R.hist[h] || 0) + 1; z[l.to] = -1e9; } } } }
function runBot(kind, weeks, seed, S, gi, onEnd) {
  const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, seed); let curW = 1; const row = k => S[k] = S[k] || mkRow();
  const seen = (k, w) => { const R = row(k); R.n++; R.games.add(gi); if (R.first[gi] == null) R.first[gi] = w; return R; };
  const unitsOf = ids => ids.map(id => g.advs.find(a => a.id === id)).filter(Boolean).map(a => { const u = CB.unit(a, k => Gm.finalStat(g, a, k), Gm.eqOf(a), 0); return { core: u.core, atk: u.atk }; });
  const onPush = x => { if (x.nw) { seen('새 의뢰서의 원정 (견줌)', curW); return; }
    const q = x.q || {}, k = q.dg ? '던전' : q.rq ? (/trial/.test(q.rqKey || '') ? '승급 시험' : '리퀘스트') : '옛 게시판', R = seen(k + (x.fight ? ' — 싸움이 있는 것' : ' — 싸움이 없는 것'), curW);
    if (x.fight && q.enemies) addFight(R, gi, unitsOf(x.party), q.enemies.map(e => ({ name: e.name, hp: e.hp, def: e.def || 0 })), x.fight.rounds, x.fight.win, x.fight.log); };
  const hk = arr => { if (arr && !arr.__oh) { const push = arr.push; Object.defineProperty(arr, 'push', { value: function (...xs) { for (const x of xs) if (x) onPush(x); return push.apply(this, xs); }, enumerable: false, configurable: true }); Object.defineProperty(arr, '__oh', { value: 1, enumerable: false }); } return arr; };
  let act = hk(g.active); Object.defineProperty(g, 'active', { configurable: true, enumerable: true, get: () => act, set: v => { act = hk(v); } });
  const sig = {}; let mainW = null;
  onFight = (snap, res, stack) => { if (!/mainRun|mainStart|mainNext/.test(stack) || /mainPredict/.test(stack)) return;
    if (mainW !== curW) { mainW = curW; seen('침공 (한 번)', curW); for (const k in sig) delete sig[k]; }
    const s = snap.foes.map(e => e.name).join('+'); let first = false; if (sig[s] == null) { sig[s] = Object.keys(sig).length + 1; first = true; }
    const R = row(`침공 — 차례 ${sig[s]}`); if (first) { R.n++; R.games.add(gi); if (R.first[gi] == null) R.first[gi] = curW; addFight(R, gi, snap.U, snap.foes, res.rounds, res.win, res.log); } else { R.rounds += res.rounds; R.again = (R.again || 0) + 1; if (res.win) R.win++; } };
  Gm.autoPlace(g, true);
  for (let w = 0; w < weeks; w++) { curW = w + 1; Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
  onFight = null; if (onEnd) onEnd(g);
  return g;
}
function table(S, n, title) {
  console.log(`\n### ${title}\n`);
  console.log('| 갈래 | 한 판에 몇 번 (나온 판) | 처음 나온 주 (평균 · 가장 이른) | 싸움 한 번의 라운드 (평균 · 가장 짧은 · 가장 긴) | 적의 수 · 싸운 사람 | 이긴 몫 | 기본 한 대로 몇 번 (짝의 평균) | 실제로 든 타수 (평균 · 한 번 · 두 번 · 세 번 · 네 번 넘게) | 나온 적 |'); console.log('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |');
  const out = {};
  for (const k of Object.keys(S).sort()) { const R = S[k], fw = Object.values(R.first);
    out[k] = { perGame: R.n / n, games: R.games.size, first: fw.length ? fw.reduce((a, b) => a + b, 0) / fw.length : null, firstMin: fw.length ? Math.min(...fw) : null, fights: R.fights, rounds: R.fights ? R.rounds / R.fights : null, rMin: R.fights ? R.rMin : null, rMax: R.fights ? R.rMax : null, foes: R.fights ? R.foes / R.fights : null, party: R.fights ? R.party / R.fights : null, win: R.fights ? R.win / R.fights : null, cnt: R.pair ? R.cnt / R.pair : null, kills: R.kills, hits: R.kills ? R.hits / R.kills : null, hist: R.hist, names: R.names, again: R.again || 0 };
    const o = out[k], nm = Object.entries(R.names).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([x]) => x).join(' · ');
    console.log(`| ${k} | ${f1(o.perGame)} (${o.games}판) | ${fw.length ? f1(o.first) + '주 · ' + o.firstMin + '주' : '—'} | ${R.fights ? `${f1(o.rounds)} · ${o.rMin} · ${o.rMax}` : '—'} | ${R.fights ? f1(o.foes) + ' · ' + f1(o.party) + '명' : '—'} | ${R.fights ? pc(Math.min(1, o.win)) : '—'} | ${R.pair ? f1(o.cnt) + '번' : '—'} | ${R.kills ? `${f1(o.hits)} · ${[1, 2, 3, 4].map(h => pc((R.hist[h] || 0) / R.kills)).join(' · ')}` : '—'} | ${nm || '—'} |`); }
  return out;
}
const OUT = { n: N, weeks: WEEKS, seed0: SEED0, bots: {}, dg: null };
for (const [kind, name] of BOTS) { const S = {}, extra = { trialOpen: 0, trialGo: 0, trialFirst: [], dgOpen: [], dgRuns: 0, grade: 0, mainTries: 0, mainWin: 0 };
  for (let i = 0; i < N; i++) runBot(kind, WEEKS, SEED0 + i, S, i, g => { const T = g.stats.trial; if (T) { if (T.open) { extra.trialOpen++; extra.trialFirst.push(T.first); } extra.trialGo += T.go || 0; } if (g.dg) { extra.dgOpen.push(g.dg.open); extra.dgRuns += (g.dg.runs || []).length; } if (g.grade >= 1) extra.grade++; if (g.main) { extra.mainTries += g.main.tries || 0; if (g.main.clear != null) extra.mainWin++; } });
  const o = table(S, N, `가. ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1} — 봇 판에서 나온 것`);
  console.log(`\n- 승급 시험: 열린 판 ${extra.trialOpen} · 처음 열린 주 ${extra.trialFirst.length ? f1(extra.trialFirst.reduce((a, b) => a + b, 0) / extra.trialFirst.length) : '—'} · 봇이 보낸 수 ${extra.trialGo} / 던전: 열린 주 ${extra.dgOpen.length ? extra.dgOpen[0] : '—'} · 봇이 보낸 수 ${extra.dgRuns} / E급이 된 판 ${extra.grade} / 침공: 치른 수 ${extra.mainTries} · 막아 낸 판 ${extra.mainWin}`);
  OUT.bots[kind] = { rows: o, extra }; }
if (process.env.DG !== '0') {   // 던전 — 도구가 한 번 보내 봄 (경영 봇 판 · 보낸 뒤 그 판은 버림)
  const S = {}, skip = {}; const AT = [24, 48, 72].filter(w => w <= WEEKS);
  for (const W of AT) for (let i = 0; i < N; i++) { const g = runBot('manage', W, SEED0 + i, {}, i, null);
    let party = null;   // 그 주가 끝난 뒤, 길드에 둘 넘게 모이는 박자를 두 주(140박자)까지 기다림 — 봇의 손은 더 쓰지 않음
    for (let b = 0; b < 140 && !party; b++) { const C = g.advs.filter(a => a.alive && !a.left && a.state === 'town').sort((x, y) => y.lv - x.lv);
      for (const n of [3, 2]) { const P = C.slice(0, n); if (P.length === n && !Gm.dgWhy(g, P)) { party = P; break; } }
      if (!party) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); } }
    if (!party) { skip[W] = (skip[W] || 0) + 1; continue; }
    onDg = (U0, B, res) => { res.rooms.filter(r => r.log).forEach((r, k) => { const R = S[`던전 ${W}주 — 방 ${r.room}`] = S[`던전 ${W}주 — 방 ${r.room}`] || mkRow(); R.n++; R.games.add(i); R.first[i] = W;
        const rounds = r.log.reduce((m, l) => Math.max(m, l.r || 0), 0); addFight(R, i, U0, B[k] || [], rounds, r.result === 'win', r.log); });
      const A = S[`던전 ${W}주 — 한 번 (방을 모두 합침)`] = S[`던전 ${W}주 — 한 번 (방을 모두 합침)`] || mkRow(); A.n++; A.games.add(i); A.first[i] = W; A.fights++; if (res.cleared3) A.win++; const tot = res.rooms.filter(r => r.log).reduce((t, r) => t + r.log.reduce((m, l) => Math.max(m, l.r || 0), 0), 0); A.rounds += tot; A.rMin = Math.min(A.rMin, tot); A.rMax = Math.max(A.rMax, tot); A.party += U0.length; A.foes += B.reduce((t, b) => t + b.length, 0); };
    const r = Gm.dgLaunch(g, party); onDg = null; if (!r || r.ok === false) skip[W] = (skip[W] || 0) + 1; }
  OUT.dg = { rows: table(S, N, `나. 던전 「고블린 굴」 — 봇이 보내지 않아 도구가 한 번 보내 봄 (경영 봇 판을 그 주까지 돌린 뒤 · 길드에 있는 레벨 높은 셋 · 「이긴 몫」: 방 = 그 방을 이김 · 한 번 = 방 3까지 지남)`), skip };
  console.log(`\n- 보내지 못한 판(길드에 둘이 안 남음 · 침공을 앞둠 등): ${JSON.stringify(skip)}`); }
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT, (k, v) => v instanceof Set ? v.size : v));
