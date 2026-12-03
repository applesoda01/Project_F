'use strict';
// 자리의 손을 바꿔 보면 「자리가 없어 못 먹은 수」가 어떻게 되는가 (2026-12-03 아키 · 재료 21-2) — 재기만 · 게임 파일은 그대로
//   node prototype/tools/dev/seat_alt.js      (20판 · 72주 · 씨앗 7000 · 2분쯤)
//   「마음 봇도 벤치를 놓음」은 game_core.js를 읽을 때 한 줄을 바꿔 끼움 — 그 줄이 달라지면 'patch miss'로 멈춤(봇이 고쳐지면 이 도구에서 그 줄을 뺌)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js'), N = 20, WEEKS = 72, BW = 70;
function load(patchHeart) { const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let t = fs.readFileSync(path.join(JS, f), 'utf8');
    if (f === 'game_core.js' && patchHeart) { const a = "if (kind === 'manage') botDeco(s);"; if (!t.includes(a)) throw new Error('patch miss'); t = t.replace(a, "if (kind === 'manage' || kind === 'heart') botDeco(s);"); }
    vm.runInContext(t, ctx, { filename: f }); } return ctx; }
const r1 = v => v.toFixed(1);
function run(label, KIND, patchHeart, tweak) { const ctx = load(patchHeart), Gm = ctx.GuildGame, Sim = ctx.GuildSim; let full = 0, used = 0, gold = 0, seats = 0, fail = 0, att = 0, gw = [];
  for (let i = 0; i < N; i++) { const D = Sim.defaults(); D.growth.mileAuto = 1; if (tweak) tweak(D); const g = Gm.newGame(D, 7000 + i); Gm.autoPlace(g, true); let gwk = null;
    for (let w = 0; w < WEEKS; w++) { Gm.botStep(g, KIND); const end = (Math.floor(g.tick / BW) + 1) * BW; while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); }
      used += g.seatUsed || 0; seats += Gm.seatsOf(g); if (gwk == null && g.grade >= 1) gwk = w + 1;
      Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); }
    const P = g.stats.prep || {}; full += (P.why || {}).full || 0; gold += g.gold; fail += g.stats.fail; const L = g.advs.filter(a => a.alive && !a.left); att += L.reduce((t, a) => t + a.attach, 0) / L.length; if (gwk != null) gw.push(gwk); }
  console.log(`${label.padEnd(34)} ${KIND.padEnd(7)} | 자리 ${r1(seats / N / WEEKS)}/주 · 쓴 자리 ${r1(used / N / WEEKS)}/주 · 자리가 없어 못 먹음 ${r1(full / N)} · 72주 금고 ${r1(gold / N)}G · 실패 ${r1(fail / N)} · 애착 ${r1(att / N)} · E급 ${gw.length ? r1(gw.reduce((a, c) => a + c, 0) / gw.length) : '—'}주(${gw.length}판)`); }
run('지금', 'manage', false); run('지금', 'heart', false);
run('마음 봇도 벤치를 놓음', 'heart', true);
run('벤치의 자리 +2 (nearSeat 2)', 'manage', false, D => { D.deco = Object.assign({}, D.deco, { nearSeat: 2 }); });
run('벤치를 놓음 + 자리 +2', 'heart', true, D => { D.deco = Object.assign({}, D.deco, { nearSeat: 2 }); });
