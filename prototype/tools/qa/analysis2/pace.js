'use strict';
// 초반의 호흡 재기 (2026-12-07 아키 · 부록 H의 N-1 · N-8) — 플레이어 앞에 일이 얼마나 자주 · 얼마나 겹쳐 오는가. 게임 파일은 고치지 않음
//   node pace.js [봇=manage] [판=30] [주=24] [첫 씨앗=7000]   → results/pace_<봇>.json · 표는 pace_an.py
//   1배속: 한 주 = 30초 = 70박자 (main.js WEEK_MS) → 한 박자 = 0.429초
//   일의 갈래는 ui.js UI.onLogs가 새 기록을 화면에 내는 법을 그대로 따름: 대화(UI.say) · 카드/창 · 알림(toast) · 기록창의 줄
const path = require('path'), load = require(path.join(__dirname, 'load.js'));
const kind = process.argv[2] || 'manage', N = +(process.argv[3] || 30), WEEKS = +(process.argv[4] || 24), SEED0 = +(process.argv[5] || 7000);
const { Gm, Sim } = load(); const BW = 70;
const TOAST = [/새 일을 맡깁니다/, /^바르톨 촌장: 이제 마을 사람들도|마을의 부탁을 맡겼습니다|^마르타: 이 집 요리|^마르타: 그 재료/, /한 주 동안 머뭅니다|찾아왔던 .+ 길드를 떠났습니다/, /승급 시험에 떨어졌습니다/];
function cls(L) {   // 한 기록이 화면에 내는 것들
  const o = [], t = L.text || '';
  if (L.rq) { o.push('say:rq_' + L.rq.ev); if (/^ok/.test(L.rq.ev)) o.push('card:rq_done'); }
  if (L.car) o.push('say:car'); if (L.kind === 'promo' && /제안합니다/.test(t)) o.push('say:promo', 'toast');
  if (L.kind === 'arrive' && L.who && L.who[0]) o.push('card:arrive'); if (L.gup) o.push('card:gup'); if (L.pick != null) o.push('card:pick', 'toast');
  if (L.kind === 'ledger') o.push('card:ledger'); if (L.dgOpen || L.dgRoyal) o.push('say:dungeon');
  if (TOAST.some(r => r.test(t))) o.push('toast');
  if (L.kind === 'unlock' && (/ Lv \d.*받아도 됩니다/.test(t) || /되었습니다!$/.test(t) || /^한스가/.test(t))) o.push('toast');
  return o;
}
function play(seed) {
  const D = Sim.defaults(); D.growth.mileAuto = 1; const g = Gm.newGame(D, seed); Gm.autoPlace(g, true);
  let top = g.log[0]; const ev = [], load_ = [];   // ev = [박자, 누가(b = 봇의 손 · w = 세상), 기록의 종류, 화면에 내는 것들, rq]
  const grab = src => { const f = []; for (const L of g.log) { if (L === top) break; f.push(L); } top = g.log[0]; for (const L of f.reverse()) ev.push([g.tick, src, L.kind || 'info', cls(L), L.rq ? [L.rq.key, L.rq.ev] : null, L.who || null]); };
  for (let w = 0; w < WEEKS; w++) {
    Gm.botStep(g, kind); grab('b');
    const end = (Math.floor(g.tick / BW) + 1) * BW;
    while (g.tick < end) { Gm.stepBeat(g); grab('w');
      if (g.tick % 7 === 0) load_.push([g.tick, g.active.length, (g.req && g.req.open ? g.req.open.length : 0), g.advs.filter(a => a.alive && !a.left).length, g.board.length]); }
    if (kind !== 'idle') { Gm.autoCook(g); if (g.week % Gm.WPM === 0) Gm.autoPlace(g, false); grab('b'); }
  }
  return { seed, ev, load: load_ };
}
const out = []; for (let i = 0; i < N; i++) out.push(play(SEED0 + i));
require('fs').writeFileSync(path.join(__dirname, 'results', `pace_${kind}.json`), JSON.stringify(out));
console.log('pace', kind, N, '판', WEEKS, '주 — 기록', (out.reduce((t, r) => t + r.ev.length, 0) / N).toFixed(0), '줄 / 판');
