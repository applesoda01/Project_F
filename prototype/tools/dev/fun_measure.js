// 「재미」 재기 (2026-11-30 넘김 글 32절 지시 10): 씨앗 20판 · 48주 · 시설은 값 없이 놓음(28절의 방식)
//   node prototype/tools/dev/fun_measure.js
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) vm.runInContext(fs.readFileSync(path.join(JS, f), 'utf8'), ctx, { filename: f });
const Sim = ctx.GuildSim, Gm = ctx.GuildGame, SEED0 = 7000, N = 20, WEEKS = 48;
const CASES = [['술뿐', []], ['술 + 낡은 지도 · 트로피 장식장', ['map', 'trophy']], ['술 + 다트판', ['darts']], ['모두 (장식 아홉 + 다트판)', ['map', 'trophy', 'darts', 'plant', 'bench', 'locker', 'boardDeco', 'banner', 'fireplace']]];
function put(g, ids) { g.place.items = g.place.items.filter(it => it.id === 'table'); let k = 0; for (const id of ids) g.place.items.push({ uid: g.place.next++, id, wall: 'L', i: 13 - (k++) }); }
function run(seed, ids) {
  const g = Gm.newGame(Sim.defaults(), seed); Gm.autoPlace(g, true); put(g, ids);
  const W = 70; let advW = 0, inGuild = 0, onQuest = 0, out = 0;
  for (let w = 0; w < WEEKS; w++) {
    Gm.autoRequests(g);
    const end = (Math.floor(g.tick / W) + 1) * W;
    while (g.tick < end) { if (g.main && g.main.state === 'live') break; Gm.stepBeat(g); for (const a of g.advs) if (a.alive) { if (a.state === 'quest') onQuest++; else if (a.state === 'away') out++; else inGuild++; } }
    Gm.autoCook(g); if (g.week % Gm.WPM === 0) { Gm.autoPlace(g, false); put(g, ids); }
    advW += g.advs.filter(a => a.alive).length;
  }
  const S = g.stats, spent = g.advs.reduce((t, a) => t + (a.funSpent || 0), 0);
  return { spentPerAdvWeek: spent / advW, outPer6w: (S.funOut || 0) / advW * 6, funIn: S.funIn || 0, outG: S.funOutG || 0, guild: inGuild / (inGuild + onQuest + out), quest: onQuest / (inGuild + onQuest + out), awayR: out / (inGuild + onQuest + out), oversleep: (g.quirkN || {}).oversleep || 0, drunkN: g.advs.filter(a => a.quirk === 'drunk').length, done: S.done, gold: g.gold };
}
const r1 = x => Math.round(x * 10) / 10, avg = (R, k) => R.reduce((t, r) => t + r[k], 0) / R.length;
console.log('| 판 | 한 사람이 한 주에 재미에 쓴 돈 | 마을 나들이 (한 사람 · 6주에) | 길드에 들어온 놀 거리 돈 (한 판 · 48주) | 마을로 나간 돈 | 길드 · 원정 · 마을 (시간) | 술꾼 늦잠 (한 판) | 성공 | 금고 |');
console.log('| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: |');
for (const [nm, ids] of CASES) { const R = []; for (let i = 0; i < N; i++) R.push(run(SEED0 + i, ids));
  console.log(`| ${nm} | ${r1(avg(R, 'spentPerAdvWeek'))}G | ${avg(R, 'outPer6w').toFixed(2)}번 | ${Math.round(avg(R, 'funIn'))}G | ${Math.round(avg(R, 'outG'))}G | ${Math.round(avg(R, 'guild') * 100)} · ${Math.round(avg(R, 'quest') * 100)} · ${r1(avg(R, 'awayR') * 100)}% | ${r1(avg(R, 'oversleep'))}번 (술꾼 ${r1(avg(R, 'drunkN'))}명) | ${r1(avg(R, 'done'))} | ${Math.round(avg(R, 'gold'))}G |`); }
