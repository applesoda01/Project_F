// 7번 봇 셋의 표 (2026-11-30 넘김 글 31절 지시 2 · 3 · 32절 지시 10-4 · 35절 · 명세 ⑤-A · ⑤-D)
//   node prototype/tools/dev/bot_table.js [판 수=100] [주=72] [첫 씨앗=7000]
//   새 눈금(36절~) · 43절 재기 묶음(장비 · 리퀘스트 · 보물상자 · 숫돌 · 애착 · 금고)을 함께 잼
//   44절 애착 시험: ATT=ga (attachSuccess 1) · ATT=na (두 장마다 +1) — 도구 안에서만 바꿈 (예: ATT=ga node … bot_table.js 100 72)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;
const N = +(process.argv[2] || 100), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70, YW = 48;
const BOTS = [['idle', '가만히'], ['manage', '경영'], ['heart', '마음']];
// ---------- 43절 재기 묶음 (재기만 — 게임의 규칙 · 값 · 봇이 하는 일은 그대로) ----------
//   금고 · 소재 · 애착에 「쓰는 순간」을 엿보는 고리를 이 도구 안에서만 붙임. 게임 파일은 고치지 않음 · 난수를 쓰지 않음.
const WHET = 'mat_x001';   // 수선 숫돌
const whereOf = () => { const st = new Error().stack.split('\n'); for (const l of st) { const m = l.match(/at (?:Object\.)?([\w$.]+)? ?\(?game_core\.js:(\d+)/); if (m) return (m[1] || '?') + '@' + m[2]; } return '?'; };
function hookGame(g, M) {
  let gold = g.gold; Object.defineProperty(g, 'gold', { configurable: true, enumerable: true, get: () => gold, set: v => { const d = v - gold; if (d > 0) M.earn[M.b] += d; else if (d < 0) M.spend[M.b] -= d; gold = v; } });
  const mats = g.mats; g.mats = new Proxy(mats, { set(o, k, v) { const d = v - (o[k] || 0); if (k === WHET && d > 0) { const w = whereOf().split('@')[0]; M.whet[w] = (M.whet[w] || 0) + d; M.whetW.push([M.w, d]); } o[k] = v; return true; } });
}
// 44절 애착 시험 (도구 안에서만): ATT=ga → adv.attachSuccess 1 · ATT=na → attachSuccess 0 + 의뢰서 두 장을 해낼 때마다 +1 (사람마다 센 짝수 번째)
const ATT = process.env.ATT || '', SUCC_LINES = new Set(fs.readFileSync(path.join(JS, 'game_core.js'), 'utf8').split('\n').map((l, i) => /a\.attach = Math\.min\(100, a\.attach \+ A\.attachSuccess/.test(l) ? i + 1 : 0).filter(Boolean));
const ATT_T = [20, 40, 60];
function hookAdv(a, M) {
  if (a.__h) return; a.__h = 1; let v = a.attach || 0; const r = M.adv[a.id] = { joined: a.joined || 0, buys: [], maxAtt: v, succ: 0, reach: {} };
  const mark = () => { for (const T of ATT_T) if (r.reach[T] == null && v >= T) r.reach[T] = (M.g ? M.g.week : 0) - r.joined; };
  mark();
  Object.defineProperty(a, 'attach', { configurable: true, enumerable: true, get: () => v, set: x => {
    const where = whereOf(), ln = +where.split('@')[1];
    if (SUCC_LINES.has(ln)) { r.succ++; M.succN++; M.succWant += M.succAdd; if (ATT === 'na' && r.succ % 2 === 0) x = Math.min(100, x + 1); }
    const d = x - v; if (d > 0) { const w = where.split('@')[0]; M.att[w] = (M.att[w] || 0) + d; } v = x; if (v > r.maxAtt) r.maxAtt = v; mark(); } });
}
function run(seed, kind) {
  const D = Sim.defaults(); if (ATT === 'ga') D.adv.attachSuccess = 1; else if (ATT === 'na') D.adv.attachSuccess = 0;
  const g = Gm.newGame(D, seed);
  const M = { b: 0, w: 0, earn: Array(Math.ceil(WEEKS / 12)).fill(0), spend: Array(Math.ceil(WEEKS / 12)).fill(0), goldAt: [], whet: {}, whetW: [], att: {}, adv: {}, att36: null, att72: null, g: null, succN: 0, succWant: 0, succAdd: D.adv.attachSuccess, attAt: {}, plantW: null, papers: Array(Math.ceil(WEEKS / 12)).fill(0), advPapers: Array(Math.ceil(WEEKS / 12)).fill(0), aliveW: Array(Math.ceil(WEEKS / 12)).fill(0), buyByG: {}, gradeW: null, reqW5: null, reqN: 0, mainN: 0 };
  M.g = g; hookGame(g, M); g.advs.forEach(a => hookAdv(a, M));
  Gm.autoPlace(g, true);
  const Y = [0, 1].map(() => ({ fee: 0, meal: 0, play: 0, sell: 0, goldSum: 0, weeks: 0, advW: 0, trips: 0, outs: 0 }));
  const POPT = [180, 300, 500, 750, 1000], popW = POPT.map(() => null); let smithW = null; const seenL = new Set(), inv0 = {}; let buyN = 0, buyG = 0, giftN = 0, craftN = 0, craftG = 0;   // 41절: 만들어 건넨 장비 · 공임   // 넘김 글 40절: 인구가 문턱을 처음 넘는 주 · 대장간이 선 주
  let gold12 = 0, goldMin = Infinity, emptyBeats = 0, leftSum = 0, firstBoss = null, allBoss = null, lvAtAll = null;
  for (let w = 0; w < WEEKS; w++) {
    M.w = w; M.b = Math.floor(w / 12); const dn0 = g.stats.done, ad0 = g.advs.reduce((t, a) => t + (a.done || 0), 0);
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
    for (const x of g.smithLog || []) if (!seenL.has(x)) { seenL.add(x); if (x.t === 'buy') { buyN++; buyG += x.price || 0; const r = M.adv[x.id]; if (r) r.buys.push(g.week); M.buyByG[x.g] = (M.buyByG[x.g] || 0) + 1; } else if (x.t === 'gift') giftN++; }
    g.advs.forEach(a => hookAdv(a, M));
    { const D = (g.req && g.req.done) || {}; const n = Object.values(D).reduce((t, d) => t + (d.n || 1), 0); M.reqN = n; if (M.reqW5 == null && n >= 5) M.reqW5 = g.week; }
    if ((w + 1) % 12 === 0) M.goldAt.push(g.gold);
    M.papers[M.b] += g.stats.done - dn0; M.advPapers[M.b] += g.advs.reduce((t, a) => t + (a.done || 0), 0) - ad0; M.aliveW[M.b] += g.advs.filter(a => a.alive).length;
    if ([12, 24, 36, 72].includes(w + 1)) { const L = g.advs.filter(a => a.alive).map(a => a.attach); M.attAt[w + 1] = L.length ? L.reduce((x, y) => x + y, 0) / L.length : NaN; }
    if (M.plantW == null && (g.place.items || []).some(it => it.id === 'plant')) M.plantW = g.week;
    if (M.gradeW == null && g.grade >= 1) M.gradeW = g.week;
    if (w + 1 === 36) M.att36 = g.advs.filter(a => a.alive).map(a => a.attach);
    for (const id in g.gearInv || {}) { const n = g.gearInv[id], d = n - (inv0[id] || 0); if (d > 0) { craftN += d; craftG += d * ((Gm.craftInfo(g, id) || {}).fee || 0); } inv0[id] = n; }   // 창고가 는 만큼 = 만든 수 (건네면 줄어듦 — 같은 주에 만들고 건넨 것은 smithLog의 gift로 셈)
    if (firstBoss == null && dn.length) firstBoss = g.week;
    if (allBoss == null && B.length >= 5 && dn.length === B.length) { allBoss = g.week; const L = alive.map(a => a.lv).sort((a, b) => b - a).slice(0, 3); lvAtAll = L.reduce((t, v) => t + v, 0) / (L.length || 1); }
  }
  const fr = g.cfg.econ.feeBase != null ? g.cfg.econ.feeBase : 0.2;
  M.att72 = g.advs.filter(a => a.alive).map(a => a.attach); M.eqEnd = [0, 0, 0, 0]; g.advs.filter(a => a.alive).forEach(a => { M.eqEnd[Gm.eqOf(a).filter(e => e >= 0).length]++; });
  M.bossN = Object.values(g.boss || {}).filter(b => b.state === 'done').length; M.mainN = g.main && g.main.state === 'done' ? 1 : 0; M.advN = Object.keys(M.adv).length; M.aliveN = g.advs.filter(a => a.alive).length;
  return { M, buyN, buyG, giftN, craftN, craftG, popW, smithW, popEnd: g.pop || 0, firstBoss, allBoss, lvAtAll, gold12, goldMin, emptyDays: emptyBeats / 10, left: leftSum / WEEKS, inj: g.stats.injuries, deaths: g.stats.deaths, wallet: g.advs.filter(a => a.alive).reduce((t, a) => t + (a.wallet || 0), 0) / Math.max(1, g.advs.filter(a => a.alive).length), Y, fr };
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
{ // 43절 표
  const A = (R, f) => avg(R, f), r0 = x => Math.round(x), fx = (x, d = 1) => x == null || isNaN(x) ? '—' : (Math.round(x * 10 ** d) / 10 ** d);
  out.push('', '#### 43절 ① 장비를 갖추는 때 (모험가마다 · 산 칸의 차례 · 평균은 그 칸을 산 사람만)', '', '| 봇 | 첫 칸 (게임의 주 · 온 뒤 몇 주) | 둘째 칸 | 셋째 칸 | 넷째 칸 이상을 산 사람 | 72주 끝 0 · 1 · 2 · 3칸 (남은 사람) | 한 판에 온 사람 · 남은 사람 | 산 칸: F급 · E급 (길드가 E급이 된 주) |', '| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], advs = R.flatMap(r => Object.values(r.M.adv)), cell = i => { const L = advs.filter(a => a.buys.length > i); return L.length ? `${fx(L.reduce((t, a) => t + a.buys[i], 0) / L.length)} · ${fx(L.reduce((t, a) => t + a.buys[i] - a.joined, 0) / L.length)}주 (${fx(L.length / R.length)}명)` : '—'; };
    out.push(`| ${nm} | ${cell(0)} | ${cell(1)} | ${cell(2)} | ${fx(advs.filter(a => a.buys.length > 3).length / R.length)}명 | ${[0, 1, 2, 3].map(i => fx(A(R, r => r.M.eqEnd[i]))).join(' · ')} | ${fx(A(R, r => r.M.advN))} · ${fx(A(R, r => r.M.aliveN))} | ${fx(A(R, r => r.M.buyByG[0] || 0))} · ${fx(A(R, r => r.M.buyByG[1] || 0))} (${R.some(r => r.M.gradeW != null) ? fx(A(R, r => r.M.gradeW)) + '주' : '—'} · E급이 된 판 ${R.filter(r => r.M.gradeW != null).length}) |`); }
  out.push('', '#### 43절 ② 리퀘스트 (72주 · 한 판)', '', '| 봇 | 보통 리퀘스트를 끝낸 수 (되풀이 포함) | 보스 | 메인 리퀘스트 | 처음 다섯을 끝낸 주 |', '| --- | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${fx(A(R, r => r.M.reqN))} | ${fx(A(R, r => r.M.bossN))} | ${fx(A(R, r => r.M.mainN))} | ${R.some(r => r.M.reqW5 != null) ? fx(A(R, r => r.M.reqW5)) + '주' : '—'} (못 끝냄 ${R.filter(r => r.M.reqW5 == null).length}) |`); }
  out.push('', '#### 43절 ③ 보물상자', '', '- 게임에 보물상자가 없습니다(새 의뢰의 칸은 몬스터 · 일 · 함정뿐 · 함정은 막는 칸이고 얻는 것이 없음). 만난 수 · 연 수 · 나온 것 모두 0.');
  const whetAt = (R, wk) => A(R, r => r.M.whetW.filter(([w]) => w < wk).reduce((t, [, d]) => t + d, 0));
  out.push('', '#### 43절 ④ 숫돌 (수선 숫돌 · 길드 창고에 들어온 수의 합 · 한 판)', '', '| 봇 | 24주까지 | 48주까지 | 72주까지 | 어디서 (72주 · 한 판) |', '| --- | ---: | ---: | ---: | --- |');
  for (const [k, nm] of BOTS) { const R = ALL[k], src = {}; R.forEach(r => { for (const s in r.M.whet) src[s] = (src[s] || 0) + r.M.whet[s] / R.length; });
    out.push(`| ${nm} | ${fx(whetAt(R, 24))} | ${fx(whetAt(R, 48))} | ${fx(whetAt(R, 72))} | ${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, v]) => `${s} ${fx(v)}`).join(' · ') || '—'} |`); }
  out.push('', '#### 43절 ⑤ 애착 (선물 없이)', '', '| 봇 | 36주 평균 (남은 사람) | 72주 평균 | 72주 가장 높은 사람 | 20 · 40 · 60에 닿은 사람 (72주 안 · 온 사람 모두) | 오른 곳 (72주 · 한 판의 합) |', '| --- | ---: | ---: | ---: | --- | --- |');
  for (const [k, nm] of BOTS) { const R = ALL[k], src = {}, mean = L => L && L.length ? L.reduce((t, x) => t + x, 0) / L.length : NaN; R.forEach(r => { for (const s in r.M.att) src[s] = (src[s] || 0) + r.M.att[s] / R.length; });
    const reach = v => fx(A(R, r => Object.values(r.M.adv).filter(a => a.maxAtt >= v).length));
    out.push(`| ${nm} | ${fx(A(R, r => mean(r.M.att36)))} | ${fx(A(R, r => mean(r.M.att72)))} | ${fx(A(R, r => Math.max(...r.M.att72)))} | ${reach(20)} · ${reach(40)} · ${reach(60)}명 | ${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, v]) => `${s} ${fx(v)}`).join(' · ')} |`); }
  out.push('', '#### 43절 ⑥ 금고 — 12주마다 (한 판 평균 · 번 돈 = 금고가 는 모든 순간의 합 · 쓴 돈 = 준 모든 순간의 합)', '', '| 봇 | ' + [1, 2, 3, 4, 5, 6].map(i => `${(i - 1) * 12 + 1}~${i * 12}주 번 · 쓴 · 끝`).join(' | ') + ' |', '| --- |' + ' ---: |'.repeat(6));
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${[0, 1, 2, 3, 4, 5].map(i => `${r0(A(R, r => r.M.earn[i]))} · ${r0(A(R, r => r.M.spend[i]))} · ${r0(A(R, r => r.M.goldAt[i]))}`).join(' | ')} |`); }
  out.push('', '- 「어디서」는 그 값을 바꾼 게임 함수의 이름(game_core.js) — 도구가 그 순간의 호출 자리를 읽어 셈.');
  out.push('', `#### 44절 — 애착 시험: ${ATT === 'ga' ? '「가」 attachSuccess 1' : ATT === 'na' ? '「나」 두 장마다 +1' : '지금 (attachSuccess 2)'}`, '', '| 봇 | 12 · 24 · 36 · 72주 평균 애착 | 20에 닿은 주 (온 뒤) · 사람 | 40 | 60 | 72주에 100인 사람 | 해낸 의뢰서로 오른 몫: 실제 · 잘리기 전 (한 판) | 화분을 놓은 판 |', '| --- | --- | --- | --- | --- | ---: | --- | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k], advs = R.flatMap(r => Object.values(r.M.adv)), rc = T => { const L = advs.filter(a => a.reach[T] != null); return L.length ? `${fx(L.reduce((t, a) => t + a.reach[T], 0) / L.length)}주 · ${fx(L.length / R.length)}명` : '— · 0명'; };
    out.push(`| ${nm} | ${[12, 24, 36, 72].map(w => fx(A(R, r => r.M.attAt[w]))).join(' · ')} | ${rc(20)} | ${rc(40)} | ${rc(60)} | ${fx(A(R, r => r.M.att72.filter(v => v >= 100).length))}명 | ${fx(A(R, r => r.M.att.nqEnd || 0))} · ${fx(A(R, r => r.M.succWant))} (${ATT === 'na' ? '두 장마다 +1 → ' + fx(A(R, r => r.M.succN / 2)) : '해낸 사람 · 장 ' + fx(A(R, r => r.M.succN)) + ' × ' + (ATT === 'ga' ? 1 : 2)}) | ${R.filter(r => r.M.plantW != null).length} |`); }
  out.push('', '#### 44절 ① 해낸 의뢰서 (12주마다 · 한 판 평균 · 「한 사람」= 남은 사람 한 명이 한 주에 해낸 장 · 함께 간 사람마다 셈)', '', '| 봇 | ' + [1, 2, 3, 4, 5, 6].map(i => `${(i - 1) * 12 + 1}~${i * 12}주 길드 · 한 사람`).join(' | ') + ' | 72주 합 |', '| --- |' + ' ---: |'.repeat(7));
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${[0, 1, 2, 3, 4, 5].map(i => `${fx(A(R, r => r.M.papers[i]))} · ${fx(A(R, r => r.M.advPapers[i] / Math.max(1, r.M.aliveW[i])), 2)}`).join(' | ')} | ${fx(A(R, r => r.M.papers.reduce((t, x) => t + x, 0)))} |`); }
}
{ const T = [180, 300, 500, 750, 1000], cell = (R, f) => { const v = R.map(f), ok = v.filter(x => x != null); return ok.length ? `${r1(ok.reduce((s, x) => s + x, 0) / ok.length)}주${ok.length < R.length ? ` (못 넘음 ${R.length - ok.length})` : ''}` : `— (못 넘음 ${R.length})`; };
  out.push('', '| 봇 | ' + T.map(v => `인구 ${v.toLocaleString()} 처음 넘은 주`).join(' | ') + ' | 「떠돌이 대장장이」를 끝낸 주 | 72주 끝의 인구 |', '| --- |' + T.map(() => ' ---: |').join('') + ' ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${T.map((_, i) => cell(R, r => r.popW[i])).join(' | ')} | ${cell(R, r => r.smithW)} | ${Math.round(avg(R, r => r.popEnd))} (${Math.round(Math.min(...R.map(r => r.popEnd)))} ~ ${Math.round(Math.max(...R.map(r => r.popEnd)))}) |`); }
  out.push('', '| 봇 | 만든 장비 (72주 · 한 판) | 공임에 쓴 돈 | 만들어 건넨 장비 | 모험가가 산 칸 · 쓴 돈 |', '| --- | ---: | ---: | ---: | ---: |');
  for (const [k, nm] of BOTS) { const R = ALL[k]; out.push(`| ${nm} | ${r1(avg(R, r => r.craftN))}개 | ${Math.round(avg(R, r => r.craftG))}G | ${r1(avg(R, r => r.giftN))}칸 | ${r1(avg(R, r => r.buyN))}칸 · ${Math.round(avg(R, r => r.buyG))}G |`); }
  out.push('', '- 넘김 글 40절: 평균은 넘은 판만으로 셈 · (못 넘음 n) = 72주 안에 못 넘은 판의 수. 「주」는 게임의 주(0부터 센 g.week).'); }
console.log(out.join('\n'));
