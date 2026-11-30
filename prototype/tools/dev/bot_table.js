// 7번 봇 셋의 표 (2026-11-30 넘김 글 31절 지시 2 · 3 · 32절 지시 10-4 · 35절 · 명세 ⑤-A · ⑤-D)
//   node prototype/tools/dev/bot_table.js [판 수=100] [주=72] [첫 씨앗=7000]
//   옛 눈금(한 사람 몫 100G)의 값 그대로 잼 — 35절 지시 3
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;
const N = +(process.argv[2] || 100), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70, YW = 48;
const BOTS = [['idle', '가만히'], ['manage', '경영'], ['heart', '마음']];
function run(seed, kind) {
  const g = Gm.newGame(Sim.defaults(), seed); Gm.autoPlace(g, true);
  const Y = [0, 1].map(() => ({ fee: 0, meal: 0, play: 0, sell: 0, goldSum: 0, weeks: 0, advW: 0, trips: 0, outs: 0 }));
  const POPT = [180, 300, 500, 750, 1000], popW = POPT.map(() => null); let smithW = null; const seenL = new Set(), inv0 = {}; let buyN = 0, buyG = 0, giftN = 0, craftN = 0, craftG = 0;   // 41절: 만들어 건넨 장비 · 공임   // 넘김 글 40절: 인구가 문턱을 처음 넘는 주 · 대장간이 선 주
  let gold12 = 0, goldMin = Infinity, emptyBeats = 0, leftSum = 0, firstBoss = null, allBoss = null, lvAtAll = null;
  for (let w = 0; w < WEEKS; w++) {
    const y = Y[w < YW ? 0 : 1], done0 = g.stats.done + g.stats.fail, out0 = g.stats.funOut || 0, m0 = { fee: g.month.fee, meal: g.month.meal, play: g.month.tavern, sell: g.month.sell || 0 }, mo0 = g.week;
    Gm.botStep(g, kind);
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); if (!g.board.some(q => q.nw)) emptyBeats++; }
    if (kind !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    // 장부: 달이 바뀌면 s.month가 새로 시작함 → 이번 주에 늘어난 몫만 셈
    const nm = g.week !== mo0 && g.week % Gm.WPM === 0, h = nm ? (g.history[g.history.length - 1] || {}) : null;
    const d = k => nm ? ((h[k] || 0) - m0[k === 'tavern' ? 'play' : k] + (g.month[k] || 0)) : (g.month[k] || 0) - m0[k === 'tavern' ? 'play' : k];
    y.fee += d('fee'); y.meal += d('meal'); y.play += d('tavern'); y.sell += d('sell');
    y.goldSum += g.gold; y.weeks++; const alive = g.advs.filter(a => a.alive); y.advW += alive.length;
    y.trips += g.stats.done + g.stats.fail - done0; y.outs += (g.stats.funOut || 0) - out0;
    if (w < 12) gold12 += g.gold / 12; goldMin = Math.min(goldMin, g.gold); leftSum += g.board.filter(q => q.nw).length;
    const B = Object.values(g.boss || {}), dn = B.filter(b => b.state === 'done');
    POPT.forEach((v, i) => { if (popW[i] == null && (g.pop || 0) >= v) popW[i] = g.week; }); if (smithW == null && (g.townUnlock || {}).smith) smithW = g.week;
    for (const x of g.smithLog || []) if (!seenL.has(x)) { seenL.add(x); if (x.t === 'buy') { buyN++; buyG += x.price || 0; } else if (x.t === 'gift') giftN++; }
    for (const id in g.gearInv || {}) { const n = g.gearInv[id], d = n - (inv0[id] || 0); if (d > 0) { craftN += d; craftG += d * ((Gm.craftInfo(g, id) || {}).fee || 0); } inv0[id] = n; }   // 창고가 는 만큼 = 만든 수 (건네면 줄어듦 — 같은 주에 만들고 건넨 것은 smithLog의 gift로 셈)
    if (firstBoss == null && dn.length) firstBoss = g.week;
    if (allBoss == null && B.length >= 5 && dn.length === B.length) { allBoss = g.week; const L = alive.map(a => a.lv).sort((a, b) => b - a).slice(0, 3); lvAtAll = L.reduce((t, v) => t + v, 0) / (L.length || 1); }
  }
  const fr = g.cfg.econ.feeBase != null ? g.cfg.econ.feeBase : 0.2;
  return { buyN, buyG, giftN, craftN, craftG, popW, smithW, popEnd: g.pop || 0, firstBoss, allBoss, lvAtAll, gold12, goldMin, emptyDays: emptyBeats / 10, left: leftSum / WEEKS, inj: g.stats.injuries, deaths: g.stats.deaths, wallet: g.advs.filter(a => a.alive).reduce((t, a) => t + (a.wallet || 0), 0) / Math.max(1, g.advs.filter(a => a.alive).length), Y, fr };
}
const r1 = x => x == null || isNaN(x) ? '—' : Math.round(x * 10) / 10, avg = (R, f) => { const v = R.map(f).filter(x => x != null && !isNaN(x)); return v.length ? v.reduce((t, x) => t + x, 0) / v.length : null; };
const out = [`### 7번 봇 셋의 표 — **새 눈금(한 사람 몫 10G)** · 씨앗 ${SEED0}~${SEED0 + N - 1} · ${N}판 · ${WEEKS}주`, ''];
const t0 = Date.now(), ALL = {};
for (const [k] of BOTS) { ALL[k] = []; for (let i = 0; i < N; i++) ALL[k].push(run(SEED0 + i, k)); }
const sec = ((Date.now() - t0) / 1000).toFixed(1);
out.push('| 봇 | 첫 보스의 주 | 첫 묶음을 마친 주 (다섯 모두 · 마친 판) | 그때 주력 Lv (위 셋) | 금고: 첫 석 달 평균 · 가장 낮은 값 | 남은 종이 · 게시판이 빈 날 (판 합) | 쓰러짐 · 죽음 | 주머니 (끝) |', '| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |');
for (const [k, nm] of BOTS) { const R = ALL[k];
  out.push(`| ${nm} | ${r1(avg(R, r => r.firstBoss))}주 | ${r1(avg(R, r => r.allBoss))}주 · ${R.filter(r => r.allBoss != null).length}/${N} | ${r1(avg(R, r => r.lvAtAll))} | ${Math.round(avg(R, r => r.gold12))} · ${Math.round(avg(R, r => r.goldMin))}G | ${r1(avg(R, r => r.left))}장 · ${r1(avg(R, r => r.emptyDays))}일 | ${r1(avg(R, r => r.inj))} · ${r1(avg(R, r => r.deaths))} | ${Math.round(avg(R, r => r.wallet))}G |`); }
out.push('', '| 봇 · 해 | ① 모험가가 번 돈 가운데 길드 시설에서 쓴 몫 [어림] | ② 길드 수입: 수수료 · 시설(식사 + 놀 거리) | ③ 금고의 평균 | ④ 품삯보다 못 번 달 (시설마다) | 한 사람이 한 주에 다녀온 횟수 | 한 사람이 한 주에 재미에 쓴 돈 | 한 사람이 한 달에 마을로 나간 횟수 | ⑤ 소재 되팔기 (수수료 + 시설 + 되팔기 가운데 몫) |', '| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |');
for (const [k, nm] of BOTS) for (const yi of [0, 1]) { const R = ALL[k], Yk = R.map(r => r.Y[yi]); if (!Yk[0].weeks) continue;
  const fee = avg(Yk, y => y.fee), fac = avg(Yk, y => y.meal + y.play), fr = R[0].fr, earn = fee * (1 - fr) / fr;
  out.push(`| ${nm} · ${yi + 1}년차${yi ? ` (${WEEKS - YW}주)` : ''} | ${Math.round(fac / earn * 100)}% (시설 ${Math.round(fac)}G ÷ 번 돈 ${Math.round(earn)}G) | ${Math.round(fee)}G · ${Math.round(fac)}G (${Math.round(fac / (fee + fac) * 100)}%) | ${Math.round(avg(Yk, y => y.goldSum / y.weeks))}G | 아직 없음 | ${r1(avg(Yk, y => y.trips / y.advW))}번 | ${r1(avg(Yk, y => y.play / y.advW))}G | ${(avg(Yk, y => y.outs / y.advW) * 4).toFixed(2)}번 | ${Math.round(avg(Yk, y => y.sell))}G (${Math.round(avg(Yk, y => y.sell) / (fee + fac + avg(Yk, y => y.sell)) * 100)}%) |`); }
out.push('', `- ${sec}초. ① 번 돈은 수수료에서 거꾸로 셈(수수료 ÷ ${R0()} × (1 − ${R0()})) — 지명 · 계약 보수 · 리퀘스트 보상은 빠짐. ④는 품삯이 있는 시설이 아직 없어 「아직 없음」.`);
function R0() { return ALL.idle[0].fr; }
{ const T = [180, 300, 500, 750, 1000], cell = (R, f) => { const v = R.map(f), ok = v.filter(x => x != null); return ok.length ? `${r1(ok.reduce((s, x) => s + x, 0) / ok.length)}주${ok.length < R.length ? ` (못 넘음 ${R.length - ok.length})` : ''}` : `— (못 넘음 ${R.length})`; };
  out.push('', '| 봇 | ' + T.map(v => `인구 ${v.toLocaleString()} 처음 넘은 주`).join(' | ') + ' | 「떠돌이 대장장이」를 끝낸 주 | 72주 끝의 인구 |', '| --- |' + T.map(() => ' ---: |').join('') + ' ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${T.map((_, i) => cell(R, r => r.popW[i])).join(' | ')} | ${cell(R, r => r.smithW)} | ${Math.round(avg(R, r => r.popEnd))} (${Math.round(Math.min(...R.map(r => r.popEnd)))} ~ ${Math.round(Math.max(...R.map(r => r.popEnd)))}) |`); }
  out.push('', '| 봇 | 만든 장비 (72주 · 한 판) | 공임에 쓴 돈 | 만들어 건넨 장비 | 모험가가 산 칸 · 쓴 돈 |', '| --- | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${r1(avg(R, r => r.craftN))}개 | ${Math.round(avg(R, r => r.craftG))}G | ${r1(avg(R, r => r.giftN))}칸 | ${r1(avg(R, r => r.buyN))}칸 · ${Math.round(avg(R, r => r.buyG))}G |`); }
  out.push('', '- 넘김 글 40절: 평균은 넘은 판만으로 셈 · (못 넘음 n) = 72주 안에 못 넘은 판의 수. 「주」는 게임의 주(0부터 센 g.week).'); }
console.log(out.join('\n'));
