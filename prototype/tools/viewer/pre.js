// 항목 보기 — main.js보다 먼저 돈다 (2026-12-02 · 아키)
// 1) 저장을 막는다: 이 툴에서 연 판이 사용자의 저장 칸(guildProto2…)을 덮어쓰지 않게
// 2) main.js가 처음 부르는 GuildGame.newGame을 가로채, 「경영 봇이 N주를 실제로 플레이한 길드」를 돌려준다
//    (tools/dev/bot_table.js와 같은 길: botStep → 박자 → autoCook · 달마다 autoPlace). 값은 모두 게임의 것
(function () {
  'use strict';
  const P = new URLSearchParams(location.search);
  const VW = window.VIEWER = {
    item: P.get('v') || '', weeks: Math.max(1, +(P.get('w') || 24)), seed: +(P.get('seed') || 77), bot: P.get('bot') || 'manage',
    s: null, ms: 0, err: null, hold: true
  };

  // 1) 저장 막기 — 게임의 저장 열쇠만 (그 밖의 것은 그대로)
  const SAVE = /^guildProto2/;
  const set0 = Storage.prototype.setItem, rm0 = Storage.prototype.removeItem;
  Storage.prototype.setItem = function (k, v) { if (SAVE.test(String(k))) return; return set0.call(this, k, v); };
  Storage.prototype.removeItem = function (k) { if (SAVE.test(String(k))) return; return rm0.call(this, k); };

  // 2) 상태 만들기
  const G = window.GuildGame, Sim = window.GuildSim;
  VW.build = function (weeks, seed, bot) {
    const t0 = performance.now(), D = Sim.defaults(), g = G.newGame0(D, seed), BW = G.BPW(g);
    if (bot !== 'none') G.autoPlace(g, true);
    for (let w = 0; w < weeks; w++) {
      if (bot !== 'none') G.botStep(g, bot);
      const end = (Math.floor(g.tick / BW) + 1) * BW;
      let guard = 0; while (g.tick < end && guard++ < BW * 2) { if (g.main && g.main.state === 'live') break; G.stepBeat(g); }
      if (bot !== 'none' && bot !== 'idle') { G.autoCook(g); if (g.week % G.WPM === 0) G.autoPlace(g, false); }
    }
    VW.ms = Math.round(performance.now() - t0);
    if (g._noLog) g._noLog = false;   // 2026-12-03 타격 연출 1차: 봇이 빠르기 때문에 꺼 둔 「걸음의 기록」(77절 타-규-D)을 다시 켬 — 툴의 미니뷰도 게임처럼 기록을 읽어 그림
    return g;
  };
  G.newGame0 = G.newGame;
  let used = false;
  G.newGame = function (cfg, seed) {
    if (used) return G.newGame0.apply(this, arguments);
    used = true;
    try { VW.s = VW.build(VW.weeks - 1, VW.seed, VW.bot); }   // main.js가 곧바로 stepWeek를 한 번 더 부름 → N주
    catch (e) { VW.err = e; console.error('[항목 보기] 상태를 만들지 못함', e); VW.s = G.newGame0(cfg, seed); }
    return VW.s;
  };
  // 타이틀 · 저장 칸 고르기를 건너뜀 (main.js는 주소에 nopick이 있으면 바로 시작)
  if (!/[?&]nopick/.test(location.search)) { P.set('nopick', '1'); history.replaceState(null, '', '?' + P.toString()); }
})();
