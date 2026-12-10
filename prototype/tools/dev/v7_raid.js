'use strict';
// V7 작은 침공(107절 · raid,on)을 규칙만 돌려서 잼 (2026-12-10 개발 2호 · 넘김 글 10-25 · 결정 42-247 · 42-252) — 재기만 · 게임 파일은 고치지 않음
//   node prototype/tools/dev/v7_raid.js hash  [--js <다른 판의 prototype/js>] [--seeds …] [--weeks 25]
//       끈 판 둘의 상태 해시: ten(= ?ten=1의 설정 · trip,door 1 · hand,on 1) · v7off(= 거기에 plan,on 1 · raid는 끔). 107절 앞의 규칙과 견줄 때 --js
//   node prototype/tools/dev/v7_raid.js main  [--js …] [--seeds 8101,8102] [--weeks 40] [--offer 20]
//       끈 판(ten)에서 끝 침공 「다리를 지켜라」까지 가는 판: --offer 주에 전갈이 온 것으로 두고(시험으로 · 저절로는 그 안에 오지 않아서) 받아 봇이 끝까지 → 결과와 해시
//   node prototype/tools/dev/v7_raid.js clash [--seeds 8101,8102,8103]
//       ?v7=1의 설정에서 끝 침공과 작은 침공이 겹치는 판 넷: ㉮ 끝 침공의 날 = 작은 침공의 날(봇의 길 · 한 번에 끝냄) ㉯ 같은 판을 화면의 길(Gm.live · 차례를 하나씩)로
//       ㉰ 작은 침공의 출발 금지 동안 끝 침공을 받아 봄 → 거절되는가 → 작은 침공 뒤에 받아 끝까지 ㉱ 끝 침공이 잡힌 주에 작은 침공의 예고가 뜨는 판
//   node prototype/tools/dev/v7_raid.js power [--seeds 9001..9020] [--weeks 49]
//       견줌 ① 세기: 봇(정찰 없음 · 편성 처음 그대로)으로 침공 셋 — 침공마다 완승 · 신승 · 피해 · 예고 때의 raidPredict · 그날의 사람 수 · 평균 레벨 · 유리한 직업의 수
//   node prototype/tools/dev/v7_raid.js dir   [--seeds …]
//       견줌 ② 방향: 첫 침공까지 — base(편성 그대로) · front([3 3 3 1 0] 예고 주부터) · back([0 1 3 3 3]) · nofav(유리한 직업의 덤을 끔 · 사람은 그대로) · nowar(전사를 그날 빼고 맞음)
//   node prototype/tools/dev/v7_raid.js scout [--seeds …]
//       견줌 ③ 정찰: 첫 예고 때 (지력 + 민첩)이 가장 높은 · 낮은 사람의 성공 확률(올리려는 단계 1 · 2 · 3) · 그 사람만 보내 단계 3까지 가는 데 든 돈과 주
//   node prototype/tools/dev/v7_raid.js share [--seeds 9101..9110] [--weeks 25]
//       (12-10 저녁 · 넘김 글 10-26 다) 108절 grow,on 판의 몫의 표: 편성 셋(㉠ ㉡ ㉢)마다 25주 동안 길드가 얻은 능력을 까닭으로 나눔 — 레벨업 · 직접(손) · 의뢰(처음 해냄 · 3번마다 · 그 밖의 의뢰) · 시설 · 수행 · 별 · 선물 · 보상 · 기록 밖
//       (기록은 a.grew — 재는 판에서만 grow,keepWeeks를 999로 둠 · 의뢰의 셋은 규칙 글을 읽어 들일 때 까닭 글에 표지를 붙여 가름(기억 속에서만 · 파일은 그대로))
//   node prototype/tools/dev/v7_raid.js odds [--seeds 9001..9020] [--grow]
//       (10-26 바) 대비도의 꼴: 예고 주부터 침공 주까지 주마다의 raidPredict(R.odds) — 0% · 100%에 몰리는 판의 수 · 20 ~ 80%의 주
//   --grow: power · dir · scout · odds를 grow,on 1(?v7=1의 108절 판)로 돌림. hash의 v7nogrow = plan · raid 1 · grow 0(108절 앞과 견줌)
// 판을 돌리는 손은 v7_plan.js와 같음: 사람의 새 게임과 같은 설정(튜토리얼은 규칙이 봇의 손으로 · req,nw 1) · 봇(경영)이 주마다 한 번 · 나눌 점수는 주마다 주 능력에(hash · main은 봇만).
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const GROW = process.argv.includes('--grow') ? 1 : 0, A = process.argv.slice(2), MODE = A[0] || 'power', opt = (k, d) => { const i = A.indexOf('--' + k); return i >= 0 ? A[i + 1] : d; };
const JS = path.resolve(opt('js', path.join(__dirname, '..', '..', 'js'))), BW = 70;
const seedsOf = d => { const v = String(opt('seeds', d)); if (v.includes('..')) { const [a, b] = v.split('..').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); } return v.split(',').map(Number); };
function load(patch) { const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx); for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let t = fs.readFileSync(path.join(JS, f), 'utf8'); if (f === 'game_core.js') for (const [x, y] of patch || []) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('끼울 줄을 찾지 못함(' + n + '): ' + x.slice(0, 60)); t = t.replace(x, y); } vm.runInContext(t, ctx, { filename: f }); } return { Gm: ctx.GuildGame, Sim: ctx.GuildSim, ctx }; }
function fresh(G, seed, o) { o = o || {}; const { Gm, Sim } = G, c = Sim.defaults(); c.trip = Object.assign({}, c.trip, { door: 1 }); c.hand = Object.assign({}, c.hand, { on: 1 });
  if (o.plan) c.plan = Object.assign({}, c.plan, { on: 1 }); if (o.grow) c.grow = Object.assign({}, c.grow, { on: 1 }, o.growCfg || {}); if (o.raid) c.raid = Object.assign({}, c.raid, { on: 1 }, o.raidCfg || {});
  c.adv.startCount = 0; c.tut = Object.assign({}, c.tut, { on: 1, auto: 1, seq: 1 }); c.req = Object.assign({}, c.req, { nw: 1 }); const s = Gm.newGame(c, seed); Gm.autoPlace(s, true); return s; }
const NOPTS = process.argv.includes('--nopts');   /* --nopts: 나눌 점수를 나누지 않음(봇만 — 개발 1호가 배율을 맞춘 판의 꼴) */
const givePts = (Gm, s) => { if (NOPTS) return; for (const p of (Gm.milePending ? Gm.milePending(s) : [])) { const a = s.advs.find(x => x.id === p.id); if (!a || !a.alive) continue; const arr = [0, 0, 0, 0, 0]; arr[a.core] = Math.floor(a.pts || 0); if (arr[a.core] > 0) Gm.mileGive(s, a.id, arr); } };
const setPlan = (Gm, s, n) => { const P = Gm.planOf(s), out = []; for (let t = 0; t < 5; t++) if (n[t] < P.n[t]) out.push(Gm.planSet(s, t, n[t])); for (let t = 0; t < 5; t++) if (n[t] > P.n[t]) out.push(Gm.planSet(s, t, n[t])); return out.filter(r => !r.ok).map(r => r.why); };
function run(G, s, weeks, each) { const { Gm } = G; let guard = 0;   // 봇(경영)이 주마다 한 번 → 박자 70 → 밥 · 자리. 화면의 길(Gm.live)로 싸움이 열리면 each.live가 차례를 넘김
  while (s.week < weeks && guard++ < weeks * 3) { const w = s.week; if (each && each.week) each.week(s, w); Gm.botStep(s, 'manage'); if (each && each.afterBot) each.afterBot(s, w); const end = s.tick + BW; let stuck = 0;
    while (s.tick < end && s.week === w) { const t0 = s.tick; Gm.stepBeat(s); if (each && each.beat) each.beat(s, w); if (s.tick === t0) { if (each && each.live && Gm.battleLive && Gm.battleLive(s)) each.live(s); else if (++stuck > 3) break; } }
    Gm.autoCook(s); if (s.week % Gm.WPM === 0) Gm.autoPlace(s, false); } }
const hashOf = s => crypto.createHash('sha1').update(JSON.stringify(s)).digest('hex').slice(0, 16);
const mean = v => v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0, r1 = x => Math.round(x * 10) / 10, pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const alive = s => s.advs.filter(a => a.alive), dayDefs = (s, at) => alive(s).filter(a => !(a.state === 'injured' && a.until > at) && !(a.train && a.train.k === 'scout'));
const out = o => console.log(JSON.stringify(o, null, 1));

if (MODE === 'hash') { const G = load(), SEEDS = seedsOf('8101,8102,8103,8104,8105'), W = +opt('weeks', 25), res = [];
  for (const [name, o] of [['ten', {}], ['v7off', { plan: 1 }], ['v7nogrow', { plan: 1, raid: 1 }]]) for (const seed of SEEDS) { const s = fresh(G, seed, o); run(G, s, W); res.push({ cfg: name, seed, week: s.week, gold: Math.round(s.gold), advs: alive(s).length, done: s.stats.done, raid: s.raid ? s.raid.st : null, hash: hashOf(s) }); }
  out({ mode: 'hash', js: JS, weeks: W, res });
} else if (MODE === 'main') { const G = load(), { Gm } = G, SEEDS = seedsOf('8101,8102'), W = +opt('weeks', 40), OFF = +opt('offer', 20), res = [];
  for (const seed of SEEDS) { const s = fresh(G, seed, {}), tl = []; let last = null, forced = null;
    run(G, s, W, { week: (s, w) => { const M = s.main || {}; if (w === OFF && (M.state || 'none') === 'none') { Gm.mainOf ? Gm.mainOf(s) : null; s.main = s.main || { state: 'none', at: null, tries: 0 }; s.main.state = 'offer'; s.main.offered = s.week; forced = { week: w, accept: Gm.mainAccept(s), at: s.main.at }; } },
      beat: s => { const st = s.main ? s.main.state : 'none'; if (st !== last) { tl.push(s.week + '주 ' + st); last = st; } } });
    const M = s.main || {}; res.push({ seed, '전갈을 둔 주(시험)': forced, '끝 침공의 흐름': tl.join(' → '), '끝의 상태': M.state, tries: M.tries, last: M.last || null, grade: s.grade, gold: Math.round(s.gold), advs: alive(s).length, pop: Math.round(s.pop), hash: hashOf(s) }); }
  out({ mode: 'main', js: JS, weeks: W, offer: OFF, res });
} else if (MODE === 'clash') { const G = load(), { Gm } = G, SEEDS = seedsOf('8101,8102,8103'), res = [], MC = Gm.MAIN_CFG || {};
  const offer = s => { s.main = s.main || { state: 'none', at: null, tries: 0 }; if (s.main.state === 'none' || s.main.state === 'cool') { s.main.state = 'offer'; s.main.offered = s.week; } return Gm.mainAccept(s); };
  const live = s => { let n = 0; while (Gm.battleLive(s) && n++ < 12) Gm.mainNextWave(s); return n; };
  for (const seed of SEEDS) for (const cs of ['㉮ 같은 날 · 봇의 길', '㉯ 같은 날 · 화면의 길', '㉰ 출발 금지 동안 받아 봄', '㉱ 끝 침공이 잡힌 주에 예고']) { const s = fresh(G, seed, { plan: 1, raid: 1, grow: GROW }), tl = [], ev = {}, fights = []; let lastM = null, lastR = null, k0 = 0;
    const LIVE = cs[0] === '㉯'; Gm.live = LIVE;
    run(G, s, 30, { week: (s, w) => { givePts(Gm, s); const R = s.raid || {}, lead = MC.lead || 2;
        if ((cs[0] === '㉮' || cs[0] === '㉯') && R.st === 'notice' && ev.acc == null && w === R.at - lead) ev.acc = { week: w, ok: offer(s), mainAt: s.main.at, raidAt: R.at };
        if (cs[0] === '㉰' && R.st === 'notice' && Gm.raidBlocked(s) && ev.tryBlocked == null) ev.tryBlocked = { week: w, raidAt: R.at, '받아짐': offer(s), '끝 침공의 상태': s.main.state };
        if (cs[0] === '㉰' && ev.tryBlocked && ev.after == null && (s.raid.res || []).length >= 1) ev.after = { week: w, '받아짐': offer(s), mainAt: s.main.at };
        if (cs[0] === '㉱' && ev.acc == null && R.st === 'wait' && w === 7) ev.acc = { week: w, ok: offer(s), mainAt: s.main.at }; },
      beat: s => { const m = s.main ? s.main.state : 'none', r = s.raid ? s.raid.st + (s.raid.at != null ? '(' + s.raid.at + '주)' : '') : '-'; if (m !== lastM) { tl.push(s.week + '주 끝 침공 ' + m); if (lastM === 'set' || lastM === 'live') { if (m !== 'set' && m !== 'live') fights.push({ what: '끝 침공', week: s.week }); } lastM = m; } if (r !== lastR) { tl.push(s.week + '주 작은 침공 ' + r); lastR = r; } const n = s.raid && s.raid.res ? s.raid.res.length : 0; if (n > k0) { k0 = n; fights.push({ what: '작은 침공 ' + s.raid.res[n - 1].kind, week: s.raid.res[n - 1].week }); } },
      live: LIVE ? live : null });
    Gm.live = false; const wk = fights.map(f => f.week), same = wk.some((w, i) => wk.indexOf(w) !== i && fights[i].what.slice(0, 2) !== fights[wk.indexOf(w)].what.slice(0, 2));
    res.push({ seed, '판': cs, '시험으로 한 것': ev, '싸운 것': fights.map(f => f.week + '주 ' + f.what).join(' · '), '같은 주에 둘 다 싸움': same, '끝의 주': s.week, '끝 침공': s.main ? s.main.state : 'none', '작은 침공': s.raid.st + ' · 치른 수 ' + s.raid.res.length, '흐름': tl.join(' → ') }); }
  out({ mode: 'clash', '끝 침공의 표': { lead: MC.lead, block: MC.block }, res });
} else if (MODE === 'power' || MODE === 'dir') { const G = load(), { Gm } = G, SEEDS = seedsOf('9001..9020'), DIR = MODE === 'dir', BAN = A.includes('--banboss'),   /* --banboss: 출발 금지 주에 봇이 낸 보스 의뢰를 곧 취소함(시험 — 규칙의 출발 금지는 보스 의뢰를 막지 않음) */ W = DIR ? 22 : +opt('weeks', 49), fav0 = Gm.RAID_K.map(k => k.fav.slice());
  const CF = DIR ? { base: { lab: '㉠ 편성 처음 그대로' }, front: { lab: '㉡ 예고 주부터 [3 3 3 1 0]', n: [3, 3, 3, 1, 0] }, back: { lab: '㉢ 예고 주부터 [0 1 3 3 3]', n: [0, 1, 3, 3, 3] }, nofav: { lab: '㉣-1 유리한 직업의 덤을 끔(사람은 그대로 · 시험)', nofav: 1 }, nowar: { lab: '㉣-2 전사를 그날 빼고 맞음(사람이 줄어듦 · 시험)', nowar: 1 } } : { base: { lab: '봇 · 정찰 없음 · 편성 처음 그대로' } };
  const O = {};
  for (const [k, cf] of Object.entries(CF)) { Gm.RAID_K.forEach((K, i) => { K.fav = cf.nofav ? [] : fav0[i].slice(); }); const rows = [];
    for (const seed of SEEDS) { const s = fresh(G, seed, { plan: 1, raid: 1, grow: GROW }), mem = {}; let set = false;
      run(G, s, W, { week: (s, w) => { givePts(Gm, s); const R = s.raid; if (!R) return; if (R.st === 'notice') { const m = mem[R.k] = mem[R.k] || { k: R.k, nw: R.nw, at: R.at, n0: R.n };
            if (cf.n && !set) { const why = setPlan(Gm, s, cf.n); if (!why.length) set = true; }
            if (w === R.at) { const fv = fav0[R.k]; if (cf.nowar) for (const a of alive(s)) if (fv.includes(a.core) && a.state !== 'injured') { a.state = 'injured'; a.until = R.at + 1; a._nw = 1; }   /* 시험: 그날만 빠지게(다친 것으로 둠) */
              const d = dayDefs(s, R.at); m.day = { n: d.length, lv: r1(mean(d.map(a => a.lv))), fav: d.filter(a => fv.includes(a.core)).length, str: Math.round(d.reduce((t, a) => t + a.stats[0], 0)), st: [0, 1, 2, 3, 4].map(i => Math.round(d.reduce((t, a) => t + a.stats[i], 0))), odds: R.odds }; } } },
        afterBot: s => { const R = s.raid; if (!R || R.st !== 'notice') return; const m = mem[R.k]; if (Gm.raidBlocked(s)) for (const g in (s.boss || {})) { const B = s.boss[g]; if (B.state === 'wait' || B.state === 'prep') { if (m) m.bossGo = (m.bossGo || 0) + 1; if (BAN) Gm.bossCancel(s, +g); } } },
        beat: s => { const R = s.raid; if (R && R.st === 'notice' && mem[R.k] && mem[R.k].odds0 == null && R.odds != null) mem[R.k].odds0 = R.odds; if (R && R.st === 'notice' && mem[R.k] && R.odds != null) mem[R.k].oddsLast = R.odds; if (cf.nowar && R && R.res.length) for (const a of s.advs) if (a._nw) { delete a._nw; if (a.state === 'injured' && a.alive) { a.state = 'town'; delete a.until; } } } });
      for (const r of (s.raid ? s.raid.res : [])) { const m = mem[r.k] || {}; rows.push({ seed, k: r.k, week: r.week, nw: m.nw, kind: r.kind, bossGo: m.bossGo || 0, away: m.day ? m.day.n - r.n : null, n: r.n, down: r.down, dead: (r.dead || []).length, wave: r.wave, castle: r.castle, odds0: m.odds0, oddsLast: m.oddsLast, n0: m.n0, day: m.day || null }); }
      if (!(s.raid && s.raid.res.length)) rows.push({ seed, k: 0, kind: 'none', nw: (mem[0] || {}).nw, st: s.raid ? s.raid.st : null, advs: alive(s).length }); }
    const by = {}; for (const r of rows) (by[r.k] = by[r.k] || []).push(r);
    O[k] = { lab: cf.lab, seeds: SEEDS.length, raids: Object.keys(by).map(kk => { const v = by[kk], f = v.filter(r => r.kind !== 'none'), c = x => f.filter(r => r.kind === x).length, d = f.filter(r => r.day);
        return { '침공': ['첫째 늑대 떼', '둘째 박쥐 떼', '셋째 망령'][kk], '치른 판': f.length, '예고가 안 뜬 판': v.length - f.length, '예고 주(가운데)': r1(mean(f.map(r => r.nw))), '싸운 주': [...new Set(f.map(r => r.week))].join(' · '), '완승': c('full'), '신승': c('narrow'), '피해': c('lose'), '이긴 판 %': pct(c('full') + c('narrow'), f.length),
          '예고 때의 raidPredict(평균 %)': Math.round(mean(f.filter(r => r.odds0 != null).map(r => r.odds0)) * 100), '싸우기 한 주 전의 raidPredict(평균 %)': Math.round(mean(f.filter(r => r.oddsLast != null).map(r => r.oddsLast)) * 100), '예고 때의 사람 수': r1(mean(f.map(r => r.n0))), '그날 싸운 사람 수': r1(mean(f.map(r => r.n))), '그날의 평균 레벨': r1(mean(d.map(r => r.day.lv))), '그날의 유리한 직업 수': r1(mean(d.map(r => r.day.fav))), '그날의 힘의 합': r1(mean(d.map(r => r.day.str))), '그날의 능력 합 [힘 민첩 지력 정신 기교]': [0, 1, 2, 3, 4].map(i => r1(mean(d.map(r => r.day.st[i])))).join(' · '), '출발 금지 주에 봇이 보스 의뢰를 낸 판': f.filter(r => r.bossGo).length, '그날 있는 사람보다 적게 싸운 판': f.filter(r => r.away > 0).length, '모두 싸운 판의 완승 · 신승 · 피해': ['full', 'narrow', 'lose'].map(x => f.filter(r => !(r.away > 0) && r.kind === x).length).join(' · '), '빠진 사람이 있는 판의 완승 · 신승 · 피해': ['full', 'narrow', 'lose'].map(x => f.filter(r => r.away > 0 && r.kind === x).length).join(' · '), '쓰러진 사람(평균)': r1(mean(f.map(r => r.down))), '죽은 사람(모두)': f.reduce((t, r) => t + r.dead, 0),
          '유리한 직업 수 → 완승 · 신승 · 피해': (() => { const g = {}; for (const r of d) { const key = r.day.fav >= 3 ? '3+' : String(r.day.fav); (g[key] = g[key] || [0, 0, 0])[{ full: 0, narrow: 1, lose: 2 }[r.kind]]++; } return Object.keys(g).sort().map(x => `${x}명: ${g[x].join(' · ')}`).join(' / '); })() }; }), rows }; }
  Gm.RAID_K.forEach((K, i) => { K.fav = fav0[i].slice(); });
  const brief = {}; for (const [k, v] of Object.entries(O)) { brief[k] = Object.assign({}, v); delete brief[k].rows; } out({ mode: MODE, weeks: W, seeds: SEEDS.length, banboss: BAN, grow: GROW, nopts: NOPTS, out: brief }); if (opt('json', '')) fs.writeFileSync(opt('json', ''), JSON.stringify({ mode: MODE, seeds: SEEDS, out: O }, null, 1));
} else if (MODE === 'share') {   // 10-26 다: 몫의 표
  const TAG = [["const got = v > 0 ? growStat(s, a, T.stat, v, T.names[lv - 1], true) : 0;", "const got = v > 0 ? growStat(s, a, T.stat, v, '#수행', true) : 0;"],
    ["growStat(s, a, t, gn, QTYPE[t], true, `${QTYPE[t]} ${N[t]}번째", "growStat(s, a, t, gn, '#3번마다', true, `${QTYPE[t]} ${N[t]}번째"],
    ["growStat(s, a, q.giver != null ? q.giver : q.req[0], Q.firstGrowth != null ? Q.firstGrowth : 1, QTYPE[q.giver != null ? q.giver : q.req[0]] || '의뢰', true)", "growStat(s, a, q.giver != null ? q.giver : q.req[0], Q.firstGrowth != null ? Q.firstGrowth : 1, '#처음', true)"],
    ["growStat(s, a, q.type, Q.subGrowth, QTYPE[q.type] || '의뢰', true)", "growStat(s, a, q.type, Q.subGrowth, '#의뢰(옛 길)', true)"],
    ["growStat(s, a, k, 1, facName(KEEP_SRC[cat]), true)", "growStat(s, a, k, 1, '#시설', true)", 2]];
  // 시설의 줄은 두 번 나옴 — 둘 다 바꿈
  const patch = []; for (const [x, y, n] of TAG) { if (n === 2) { patch.push([x + ";", y + ";"]); } else patch.push([x, y]); }
  let G;
  { const src = fs.readFileSync(path.join(JS, 'game_core.js'), 'utf8'); const n = src.split("growStat(s, a, k, 1, facName(KEEP_SRC[cat]), true)").length - 1; if (n !== 2) throw new Error('시설의 줄이 둘이 아님: ' + n); }
  const ctx2 = { console, Math, JSON, Date }; ctx2.window = ctx2; vm.createContext(ctx2);
  for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let t = fs.readFileSync(path.join(JS, f), 'utf8'); if (f === 'game_core.js') { for (const [x, y] of patch.filter(p => !p[0].includes('facName'))) { if (t.split(x).length - 1 !== 1) throw new Error('끼울 줄: ' + x.slice(0, 50)); t = t.replace(x, y); } t = t.split("growStat(s, a, k, 1, facName(KEEP_SRC[cat]), true)").join("growStat(s, a, k, 1, '#시설', true)"); } vm.runInContext(t, ctx2, { filename: f }); }
  G = { Gm: ctx2.GuildGame, Sim: ctx2.GuildSim, ctx: ctx2 }; const { Gm } = G, SEEDS = seedsOf('9101..9110'), W = +opt('weeks', 25), ST = ['힘', '민첩', '지력', '정신', '기교'];
  const KIND = w => w === '레벨업' ? '레벨업' : w === '직접' ? '직접(손)' : w === '별' ? '별' : w === '#처음' ? '의뢰 · 처음 해냄' : w === '#3번마다' ? '의뢰 · 3번마다' : w === '#의뢰(옛 길)' ? '의뢰 · 옛 길(길드 의뢰 등)' : w === '#시설' ? '시설' : w === '#수행' ? '수행' : w === '선물' ? '선물' : w === '보상' ? '리퀘스트 보상' : '그 밖(' + w + ')';
  const CF = { base: { lab: '㉠ [2 2 2 2 2]', n: null }, front: { lab: '㉡ [3 3 3 1 0]', n: [3, 3, 3, 1, 0] }, back: { lab: '㉢ [0 1 3 3 3]', n: [0, 1, 3, 3, 3] } }, O = {};
  for (const [k, cf] of Object.entries(CF)) { const R = [];
    for (const seed of SEEDS) { const s = fresh(G, seed, { plan: 1, raid: 1, grow: 1, growCfg: { keepWeeks: 999 } }), st0 = {}; let set = !cf.n;
      const seen = s => { for (const a of s.advs) if (a.alive && !st0[a.id]) st0[a.id] = { st: a.stats.slice(), w: s.week, lv: a.lv }; };
      run(G, s, W, { week: (s, w) => { seen(s); givePts(Gm, s); if (!set && Gm.PLON(s)) { if (!setPlan(Gm, s, cf.n).length) set = true; } }, beat: seen });
      const by = {}, byStat = [0, 0, 0, 0, 0], tot = [0, 0, 0, 0, 0], kindStat = {}; let rec = 0, real = 0;
      for (const a of s.advs) { if (!a.alive || !st0[a.id]) continue; for (const g of a.grew || []) { const K = KIND(g.why); by[K] = (by[K] || 0) + g.d; rec += g.d; (kindStat[K] = kindStat[K] || [0, 0, 0, 0, 0])[g.i] += g.d; byStat[g.i] += g.d; }
        for (let i = 0; i < 5; i++) { const d = a.stats[i] - st0[a.id].st[i]; tot[i] += d; real += d; } }
      by['기록 밖(실제 − 기록)'] = real - rec; R.push({ seed, by, byStat, tot, real, rec, advs: alive(s).length, lv: r1(mean(alive(s).map(a => a.lv))), kindStat }); }
    const keys = [...new Set(R.flatMap(r => Object.keys(r.by)))], sumAll = mean(R.map(r => r.real)), avg = kk => mean(R.map(r => r.by[kk] || 0));
    const rows = keys.map(kk => ({ '까닭': kk, '양(판마다 평균)': r1(avg(kk)), '비율 %': Math.round(avg(kk) / sumAll * 1000) / 10 })).sort((x, y) => y['양(판마다 평균)'] - x['양(판마다 평균)']);
    const g = name => rows.filter(r => name.test(r['까닭'])).reduce((t, r) => t + r['양(판마다 평균)'], 0), oper = g(/^의뢰|^시설|^별/), hand = g(/^직접/), lvl = g(/^레벨업/), trn = g(/^수행/);
    const tst = [0, 1, 2, 3, 4].map(i => mean(R.map(r => r.tot[i]))), T = tst.reduce((a, b) => a + b, 0);
    O[k] = { lab: cf.lab, seeds: SEEDS.length, '모험가 · 평균 레벨': r1(mean(R.map(r => r.advs))) + '명 · ' + r1(mean(R.map(r => r.lv))), '25주 동안 얻은 능력(판마다 평균 · 살아 있는 사람)': r1(sumAll), '까닭별': rows, '운영(의뢰 + 시설 + 별)': r1(oper) + ' (' + Math.round(oper / sumAll * 100) + '%)', '레벨업': r1(lvl) + ' (' + Math.round(lvl / sumAll * 100) + '%)', '직접(손)': r1(hand) + ' (' + Math.round(hand / sumAll * 100) + '%)', '수행': r1(trn) + ' (' + Math.round(trn / sumAll * 100) + '%)',
      '얻은 능력의 몫 % [힘 민첩 지력 정신 기교]': tst.map(v => Math.round(v / T * 100)).join(' · '), '얻은 능력 [힘 민첩 지력 정신 기교]': tst.map(r1).join(' · '),
      '의뢰(처음 + 3번마다 + 옛 길)의 능력별 몫 %': (v => v.map(x => Math.round(x / Math.max(1e-9, v.reduce((a, b) => a + b, 0)) * 100)).join(' · '))([0, 1, 2, 3, 4].map(i => mean(R.map(r => ['의뢰 · 처음 해냄', '의뢰 · 3번마다', '의뢰 · 옛 길(길드 의뢰 등)'].reduce((t, kk) => t + ((r.kindStat[kk] || [])[i] || 0), 0))))) }; }
  out({ mode: 'share', weeks: W, seeds: SEEDS, out: O });
} else if (MODE === 'odds') {   // 10-26 바: 대비도의 꼴
  const G = load(), { Gm } = G, SEEDS = seedsOf('9001..9020'), W = +opt('weeks', 49), rows = [];
  for (const seed of SEEDS) { const s = fresh(G, seed, { plan: 1, raid: 1, grow: GROW }), wk = {};
    run(G, s, W, { week: (s, w) => { givePts(Gm, s); const R = s.raid; if (R && R.st === 'notice' && R.odds != null) (wk[R.k] = wk[R.k] || []).push({ left: R.at - w, odds: R.odds }); } });
    for (const r of (s.raid ? s.raid.res : [])) rows.push({ seed, k: r.k, kind: r.kind, ser: (wk[r.k] || []).map(x => Math.round(x.odds * 100)) }); }
  const O = [0, 1, 2].map(k => { const v = rows.filter(r => r.k === k), all = v.flatMap(r => r.ser), mid = all.filter(x => x >= 20 && x <= 80).length, hist = [0, 0, 0, 0, 0, 0]; for (const x of all) hist[x === 0 ? 0 : x === 100 ? 5 : 1 + Math.min(3, Math.floor((x - 1) / 25))]++;
    return { '침공': ['첫째', '둘째', '셋째'][k], '판': v.length, '본 주(모두)': all.length, '0%인 주': hist[0], '1 ~ 25%': hist[1], '26 ~ 50%': hist[2], '51 ~ 75%': hist[3], '76 ~ 99%': hist[4], '100%인 주': hist[5], '20 ~ 80%인 주': mid + ' (' + pct(mid, all.length) + '%)',
      '예고 때 0%인 판': v.filter(r => r.ser[0] === 0).length, '예고 때 100%인 판': v.filter(r => r.ser[0] === 100).length, '내내 0% 또는 100%만인 판': v.filter(r => r.ser.every(x => x === 0 || x === 100)).length, '한 번이라도 20 ~ 80%를 지난 판': v.filter(r => r.ser.some(x => x >= 20 && x <= 80)).length,
      '0% → 100%로 한 주에 뛴 판': v.filter(r => r.ser.some((x, i) => i && r.ser[i - 1] <= 5 && x >= 95)).length, '주마다(앞 다섯 판)': v.slice(0, 5).map(r => r.seed + ': ' + r.ser.join(' → ') + ' (' + r.kind + ')') }; });
  out({ mode: 'odds', grow: GROW, seeds: SEEDS.length, out: O });
} else if (MODE === 'scout') { const G = load(), { Gm } = G, SEEDS = seedsOf('9001..9020'), P = (C, a, st) => Math.max(0.3, Math.min(0.95, (a.stats[2] + a.stats[1]) / ((C.scoutBase != null ? C.scoutBase : 20) + (C.scoutStep != null ? C.scoutStep : 10) * (st + 1))));
  const first = [], sims = { best: [], worst: [], any: [] };
  for (const pol of ['probe', 'best', 'worst', 'any']) for (const seed of SEEDS) { const s = fresh(G, seed, { plan: 1, raid: 1, grow: GROW }); let tgt = null, rec = null;
    run(G, s, 17, { week: (s, w) => givePts(Gm, s), beat: s => { const R = s.raid; if (!R || R.k !== 0 || R.st !== 'notice') return; const C = Gm.RC(s);
        if (!rec) { const al = alive(s).slice().sort((a, b) => (b.stats[2] + b.stats[1]) - (a.stats[2] + a.stats[1])), hi = al[0], lo = al[al.length - 1]; rec = { seed, nw: R.nw, at: R.at, n: al.length, scout0: R.scout, hi: { name: hi.name, cls: hi.cls, v: r1(hi.stats[2] + hi.stats[1]), p: [0, 1, 2].map(st => Math.round(P(C, hi, st) * 100)) }, lo: { name: lo.name, cls: lo.cls, v: r1(lo.stats[2] + lo.stats[1]), p: [0, 1, 2].map(st => Math.round(P(C, lo, st) * 100)) }, sends: 0, cost: 0, okN: 0, reach: null, gold0: Math.round(s.gold) }; tgt = pol === 'best' ? hi.id : pol === 'worst' ? lo.id : null; if (pol === 'probe') first.push(rec); }
        if (pol === 'probe') return; if (R.scout >= 3) { if (rec.reach == null) rec.reach = { week: s.week, '예고 뒤 주': s.week - R.nw }; return; }
        if (R.prep.length) return; const cand = pol === 'any' ? alive(s).filter(a => !Gm.raidScoutWhy(s, a.id)).sort((a, b) => (b.stats[2] + b.stats[1]) - (a.stats[2] + a.stats[1]))[0] : s.advs.find(a => a.id === tgt);
        if (cand && !Gm.raidScoutWhy(s, cand.id)) { const g = Gm.raidScout(s, cand.id); if (g.ok) { rec.sends++; rec.cost += (C.scoutCost != null ? C.scoutCost : 30); } } } });
    if (pol !== 'probe' && rec) { const R = s.raid, L = R.slog || []; rec.okN = L.filter(x => x.ok).length; rec.back = L.length; rec.stage = R.res.length ? null : R.scout; rec.stageEnd = Math.max(0, ...L.map(x => x.to), rec.scout0 || 0); rec.res = R.res[0] ? R.res[0].kind : null; sims[pol].push(rec); } }
  const agg = v => ({ '판': v.length, '단계 3까지 간 판': v.filter(r => r.reach).length, '단계 3까지 든 주(간 판의 평균 · 예고 뒤)': r1(mean(v.filter(r => r.reach).map(r => r.reach['예고 뒤 주']))), '단계 3까지 든 돈(간 판의 평균 G)': Math.round(mean(v.filter(r => r.reach).map(r => r.cost))), '보낸 횟수(평균)': r1(mean(v.map(r => r.sends))), '돌아온 횟수 · 해낸 횟수(모두)': v.reduce((t, r) => t + (r.back || 0), 0) + ' · ' + v.reduce((t, r) => t + r.okN, 0), '쓴 돈(평균 G)': Math.round(mean(v.map(r => r.cost))), '끝의 단계 0 · 1 · 2 · 3인 판': [0, 1, 2, 3].map(x => v.filter(r => r.stageEnd === x).length).join(' · ') });
  out({ mode: 'scout', seeds: SEEDS.length, '예고 때 (지력 + 민첩)이 가장 높은 사람': { '값(평균 · 낮은 ~ 높은)': r1(mean(first.map(r => r.hi.v))) + ' (' + Math.min(...first.map(r => r.hi.v)) + ' ~ ' + Math.max(...first.map(r => r.hi.v)) + ')', '성공 확률 % (올리려는 단계 1 · 2 · 3 · 평균)': [0, 1, 2].map(i => Math.round(mean(first.map(r => r.hi.p[i])))).join(' · '), '직업': first.map(r => r.hi.cls).reduce((g, c) => (g[c] = (g[c] || 0) + 1, g), {}) },
    '가장 낮은 사람': { '값(평균 · 낮은 ~ 높은)': r1(mean(first.map(r => r.lo.v))) + ' (' + Math.min(...first.map(r => r.lo.v)) + ' ~ ' + Math.max(...first.map(r => r.lo.v)) + ')', '성공 확률 % (올리려는 단계 1 · 2 · 3 · 평균)': [0, 1, 2].map(i => Math.round(mean(first.map(r => r.lo.p[i])))).join(' · '), '직업': first.map(r => r.lo.cls).reduce((g, c) => (g[c] = (g[c] || 0) + 1, g), {}) },
    '예고 때의 사람 수 · 금고(평균)': r1(mean(first.map(r => r.n))) + '명 · ' + Math.round(mean(first.map(r => r.gold0))) + 'G', '예고 → 침공': first[0] ? first[0].nw + '주 → ' + first[0].at + '주' : null,
    '가장 높은 사람만 보냄': agg(sims.best), '가장 낮은 사람만 보냄': agg(sims.worst), '그때 길드에 있는 사람 가운데 가장 높은 사람을 보냄': agg(sims.any) });
} else { console.error('모르는 갈래: ' + MODE); process.exit(1); }
