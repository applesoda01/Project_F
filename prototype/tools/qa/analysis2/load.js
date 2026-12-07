'use strict';
// 게임 규칙을 그대로 읽어 들임 (정밀 분석 2차 · 2026-12-07 아키) — 게임 파일은 고치지 않음. patch = [[찾을 글, 바꿀 글], …] (정확히 한 번 나오지 않으면 멈춤)
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', '..', 'js');
module.exports = function load(patch, cpatch) {   // cpatch = combat.js에 바꿔 끼울 글 (12-07 몬스터를 세게 한 시험)
  const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
  for (const f of ['data_gen.js', 'combat.js', 'sim_engine.js', 'game_core.js']) { let t = fs.readFileSync(path.join(JS, f), 'utf8');
    for (const [x, y] of (f === 'game_core.js' ? patch || [] : f === 'combat.js' ? cpatch || [] : [])) { const n = t.split(x).length - 1; if (n !== 1) throw new Error('patch miss (' + n + '): ' + x.slice(0, 60)); t = t.replace(x, y); }
    vm.runInContext(t, ctx, { filename: f }); }
  return { Gm: ctx.GuildGame, Sim: ctx.GuildSim, GD: ctx.GAME_DATA, ctx };
};
