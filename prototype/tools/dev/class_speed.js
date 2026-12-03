'use strict';
// 직업마다의 빠르기 · 기교 · 한 대 · 체력을 주마다 잼 (2026-12-03 재는 세션 · 맡긴 것 M-1 · M-2) — 재기만 · 게임 파일은 그대로
//   무엇을 재나: 봇 판(봇 표와 같은 길)을 돌며 1 · 24 · 48 · 72주가 끝난 때, 살아 있고 떠나지 않은 모험가의
//               빠르기(unit.speed) · 기교(장비를 얹은 값) · 한 대(unit.atk — 방어를 빼기 전) · 체력(unit.maxHp) · 레벨을 직업마다 모음
//   쓰는 법:   node prototype/tools/dev/class_speed.js [판 수=60] [주=72] [첫 씨앗=7000]      (ONLY=manage,heart · SPS=0.01 이면 이 도구 안에서 combat,speedPerSkill을 바꿔 봄 · JSON=1 이면 끝에 한 줄 JSON)
//   걸리는 시간: 두 봇 60판 72주에 3분쯤
//   재는 법: 전투 단위는 게임과 같은 식(GuildCombat.unit)에 게임의 능력치(Gm.finalStat) · 장비(Gm.eqOf)를 넣어 만듦 — 밥 · 날 세우기 · 점은 얹지 않은 맨몸의 값. 게임의 상태는 읽기만 함
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'); const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Gm = ctx.GuildGame, Sim = ctx.GuildSim, GD = ctx.GAME_DATA;
const N = +(process.argv[2] || 60), WEEKS = +(process.argv[3] || 72), SEED0 = +(process.argv[4] || 7000), BW = 70;
const SPS = process.env.SPS ? +process.env.SPS : null;
// 전투 틀(combat.js)은 판의 설정(D.combat)이 아니라 읽을 때의 자료(GAME_DATA.balance.combat)를 봄 → 바꿔 볼 때는 이 도구 안의 자료를 고침 (D.combat을 바꾸는 것으로는 싸움에 닿지 않음)
if (SPS != null) GD.balance.combat.speedPerSkill = SPS;
const CB = ctx.GuildCombat.make(GD);   // unit()만 씀 — 게임이 쓰는 것과 같은 자료 · 같은 식
const BOTS = [['manage', '경영'], ['heart', '마음']].filter(([k]) => !process.env.ONLY || process.env.ONLY.split(',').includes(k));
const CLS = ['전사', '궁수', '마법사', '성직자', '도적'], AT = [1, 24, 48, 72].filter(w => w <= WEEKS), KEYS = ['speed', 'skill', 'atk', 'hp', 'lv'];
const OUT = {};
for (const [kind, name] of BOTS) {
  // R[주][직업] = { n: 사람 수, games: 그 직업이 있던 판, sum · max · list: 값마다 }
  const R = {}; for (const w of AT) R[w] = CLS.map(() => ({ n: 0, games: 0, sum: {}, max: {}, list: { speed: [] } }));
  let spsSeen = null;
  for (let i = 0; i < N; i++) {
    const D = Sim.defaults(); D.growth.mileAuto = 1;
    const g = Gm.newGame(D, SEED0 + i); Gm.autoPlace(g, true); spsSeen = GD.balance.combat.speedPerSkill;
    for (let w = 0; w < WEEKS; w++) {
      Gm.botStep(g, kind); const end = (Math.floor(g.tick / BW) + 1) * BW;
      while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false);
      if (!AT.includes(w + 1)) continue;
      const seen = new Set();
      for (const a of g.advs) { if (!a.alive || a.left) continue;
        const u = CB.unit(a, k => Gm.finalStat(g, a, k), Gm.eqOf(a), 0), r = R[w + 1][a.core], v = { speed: u.speed, skill: u.skill, atk: u.atk, hp: u.maxHp, lv: a.lv };
        r.n++; if (!seen.has(a.core)) { seen.add(a.core); r.games++; }
        for (const k of KEYS) { r.sum[k] = (r.sum[k] || 0) + v[k]; r.max[k] = Math.max(r.max[k] == null ? -Infinity : r.max[k], v[k]); } r.list.speed.push(u.speed); }
    }
  }
  const f = (v, d) => v == null || !isFinite(v) ? '—' : v.toFixed(d);
  console.log(`\n## ${name} 봇 · ${N}판 · ${WEEKS}주 · 씨앗 ${SEED0} ~ ${SEED0 + N - 1} · combat,speedPerSkill ${spsSeen}`);
  console.log('| 주 | 직업 | 사람 수 (있던 판) | 빠르기 평균 · 가장 높은 | 기교 평균 · 가장 높은 | 한 대 평균 · 가장 높은 | 체력 평균 · 가장 높은 | 레벨 평균 · 가장 높은 |');
  console.log('| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |');
  OUT[kind] = {};
  for (const w of AT) { OUT[kind][w] = {};
    for (let c = 0; c < 5; c++) { const r = R[w][c], a = k => r.n ? r.sum[k] / r.n : null;
      OUT[kind][w][CLS[c]] = { n: r.n, games: r.games, speed: a('speed'), speedMax: r.max.speed, skill: a('skill'), skillMax: r.max.skill, atk: a('atk'), atkMax: r.max.atk, hp: a('hp'), hpMax: r.max.hp, lv: a('lv'), lvMax: r.max.lv };
      console.log(`| ${w} | ${CLS[c]} | ${r.n} (${r.games}판) | ${f(a('speed'), 3)} · ${f(r.max.speed, 3)} | ${f(a('skill'), 1)} · ${f(r.max.skill, 1)} | ${f(a('atk'), 1)} · ${f(r.max.atk, 1)} | ${f(a('hp'), 0)} · ${f(r.max.hp, 0)} | ${f(a('lv'), 1)} · ${f(r.max.lv, 0)} |`); } }
  // 도적과 전사의 빠르기를 견줌 (평균끼리 · 가장 높은 값끼리)
  console.log('\n도적 ÷ 전사 (빠르기): ' + AT.map(w => { const t = OUT[kind][w]['도적'], s = OUT[kind][w]['전사']; return `${w}주 평균 ${t.n && s.n ? '+' + ((t.speed / s.speed - 1) * 100).toFixed(1) + '%' : '—'} · 가장 높은 ${t.n && s.n ? '+' + ((t.speedMax / s.speedMax - 1) * 100).toFixed(1) + '%' : '—'}`; }).join(' | '));
}
if (process.env.JSON) console.log('JSON ' + JSON.stringify(OUT));
