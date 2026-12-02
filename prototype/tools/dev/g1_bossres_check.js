// G1 견줌 (2026-12-02 재료 14장 · 아키): economy_contract_check.js의 G1과 같은 길을 돌리되, RESERVE=1이면 autoRequests 뒤에 보스를 예약(원정 중인 사람도). 게임 파일은 그대로
//   G1=1 node prototype/tools/dev/g1_bossres_check.js   → 549G · 94.2% (지금 G1과 같아야 함)
//   G1=1 RESERVE=1 node prototype/tools/dev/g1_bossres_check.js
//   G1 설정(tweak)은 2026-12-02 22시의 economy_contract_check.js G1 줄을 그대로 옮긴 것 — 그 줄이 바뀌면 이 파일도 맞춰야 함
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame;
const RES = !!process.env.RESERVE;
function reserve(g) { for (const k in g.boss || {}) { const B = g.boss[k]; if (B.state !== 'open') continue;
  const RS = a => !!a.train || ((g.req && g.req.open) || []).some(r => r.state === 'queued' && r.party.includes(a.id)) || !!(g.dg && g.dg.plan && g.dg.plan.party.includes(a.id)) || Object.values(g.boss || {}).some(X => (X.state === 'wait' || X.state === 'prep') && (X.plan || []).includes(a.id));
  const C = g.advs.filter(a => a.alive && !a.left && a.state !== 'injured' && !RS(a)).sort((x, y) => y.lv - x.lv).slice(0, 3);
  if (C.length >= 3) Gm.bossSend(g, +k, C.map(a => a.id)); } }
const step = g => { Gm.autoRequests(g); if (RES) reserve(g); Gm.stepWeek(g); Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); };
let op = 0, d = 0, f = 0, b1 = 0;
for (let i = 0; i < 100; i++) {
  const cfg0 = (c => { c.train = Object.assign({}, c.train, { on: 0 }); c.trial = Object.assign({}, c.trial, { on: 0 }); c.growth.mileAuto = 1; c.town = Object.assign({}, c.town, { custOn: 0 }); c.adv.byPop = 0; return c; })(Sim.defaults()); const TW = c => { c.econ.feePerInfo = 0.02; c.econ.subsidyMode = 0; c.econ.resaleRate = 0.08; c.econ.matBuyRate = 0; c.econ.restK = 0; c.contract.slots = 0; c.adv.zeroFameVisit = 0; c.adv.starOn = 0; c.adv.newXp = 0; c.quest.ncBase = 0.55; c.quest.ncIntF = 1; c.adv.ncDrop = [0, 0, 0]; c.adv.founderMix = 0; c.econ.drawMode = 0; c.late.on = 0; if (c.qlv) c.qlv.on = 0; c.adv.fameStep = 5; c.adv.fameSkip = 0; c.adv.founderWarrior = 0; c.gear.pieceBuy = 0; c.gear.needSmith = 0; c.econ.mealMode = 0; c.adv.relParty = 0; if (c.quirk) c.quirk.rate = 0; if (c.dungeon) c.dungeon.on = 0; Object.assign(c.econ, { feeBase: 0.1, feeOpt: [0.1, 0.15, 0.2], orderMax: 2, mealCook: 0, mktOn: 0, popOn: 0, gqOn: 0, carOn: 0, matBaseOn: 0, stapleGrade: -1, autoRareRate: 0 }); c.contract.minPay = [0, 0, 0, 0, 0, 0, 0]; c.contract.ratioMin = 0; /* 2026-11-20 main 병합: V4 시장 · 식당 · 길드 의뢰 · 상단도 끔 */ c.growth.gradeLv = [0, 5, 10, 18, 26, 35, 45]; c.growth.gradeAch = [0, 5, 5, 7, 7, 10, 10]; }; if (process.env.G1) TW(cfg0); if (process.env.SET2) cfg0.quest.set2Amt = +process.env.SET2;   /* 12-03 재료 17장: 둘째 묶음의 양 견줌 */ const cfg = cfg0;
  const g = Gm.newGame(cfg, 7000 + i); Gm.autoPlace(g, true);
  for (let w = 0; w < 48; w++) step(g);
  op += g.history.reduce((t, m) => t + m.net, 0) / g.history.length; d += g.stats.done; f += g.stats.fail;
  b1 += Object.values(g.boss || {}).filter(b => b.state === 'done').length;
}
console.log(JSON.stringify({ RES, G: Math.round(op / 100), S: (d / (d + f) * 100).toFixed(1), bossDone48: (b1 / 100).toFixed(2) }));
