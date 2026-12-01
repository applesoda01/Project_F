// (65절 라 · 2026-12-02) 꿰뚫기의 어림을 실제와 견줌 — estimate_check.js의 사람 · 전투 셈을 그대로 씀
// 원래: 어림셈(estimate · 명세 ③-E)과 도구의 표(전투 규칙을 고정 씨앗 40번)를 틀마다 견줌 (2026-11-27 · 바닥 공사 5의 ① · 명세 덧붙임 「셈하는 법」)
//   게임 코드를 건드리지 않음. 틀과 몬스터는 data/quest_frames_F.json(GAME_DATA.frames)에서 읽음.
//   node prototype/tools/estimate_check.js [--md 파일]
// 「명세의 어림셈」은 명세 ③-E 그대로 + 16장으로 생긴 것 둘(몬스터의 빠르기 · 마법은 방어 무시) — 견줌용. 「고친 어림셈」은 게임의 CB.estimate(combat.js)를 그대로 부름.
//   --guard: 고친 어림셈의 15% 넘는 줄이 GUARD_MAX를 넘으면 실패(종료 코드 1) — 늘 돌리는 검사(.github/workflows)에서 씀
//   몬스터 칸은 무리마다 셈(무리는 차례로 나옴 · 16-1). 성직자: 맨 앞이 50% 아래로 내려간 만큼을 마력이 닿는 만큼 치유로 뺌. 물약: 무릅쓰기의 선 아래로 내려가면 한 병만큼 뺌.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS, 'data_gen.js'), 'utf8'), ctx, { filename: 'data_gen.js' });
// 16장의 전투 규칙(몬스터의 빠르기 · 치명타 · 마법은 방어 무시 · 파이어볼은 무리 전체 · 덧대기)은 2026-11-27 바닥 5에서 combat.js에 들어감 — 흉내 내지 않고 그대로 씀
const csrc = fs.readFileSync(path.join(JS, 'combat.js'), 'utf8');
vm.runInContext(csrc, ctx, { filename: 'combat.js' });
const GD = ctx.GAME_DATA, B = GD.balance, CB = ctx.GuildCombat.make(GD), C = B.combat, G = B.growth, FD = GD.frames;
const CL = ['전사', '궁수', '마법사', '성직자', '도적'];
const r0 = Math.round, r1 = x => Math.round(x * 10) / 10, pct = x => r0(x * 100) + '%';
const RISK = 1, SEEDS = 40, GUARD_MAX = 1;   // 지킴이 (A세션 2026-11-27 17:55): 고친 어림셈이 15% 넘게 어긋나는 줄이 이보다 늘면 알림 (지금 1줄 · 올림 셈을 넣기 전 3줄)
function mulberry(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// 기준 사람 (node_amounts.js와 같음 · F 첫 묶음 = Lv 1 · 59절: 둘째 묶음(set 2)의 틀은 node_amounts.js의 refStats 그대로 Lv 5 · 장비 없음)
function person(core, set) {
  const b = set === 2 ? 1 : 0, lv = b ? 5 : 1, st = [0, 1, 2, 3, 4].map(i => i === core ? 17 : 7.5);
  for (let l = 2; l <= lv; l++) for (let i = 0; i < 5; i++) st[i] += i === core ? G.core1 : 0.4;
  G.mileLv.forEach((L, k) => { if (L <= lv) st[core] += G.milePts[k]; }); st[core] += 6 * b;
  const a = { core, lv: 1, risk: RISK, spend: 1, social: 1, stage: 1, line: [core], stats: st, sp: null, quirk: null, pots: 0 };
  const u = CB.unit(a, i => st[i], -1, 0); delete u.a; return Object.assign(u, { stats: st, core, name: CL[core] });
}
const MON = FD.monsters;
const mv = k => { const m = MON[k]; return { hp: m.hpBase + m.st[0] * C.hpPerStr, atk: m.atkBase + m.st[m.core] * C.atkPerCore[m.core], crit: m.st[1] * C.critPerDex, speed: m.spdBase + m.st[4] * C.speedPerSkill, def: m.def, flee: m.flee, dex: m.st[1] }; };
const wavesOf = c => { const out = []; for (let w = 0; w < c.waves; w++) out.push(c.boss && w === c.waves - 1 ? [c.boss] : Array(MON[c.mon].pack).fill(c.mon)); return out; };

// ---------- 도구의 셈 (전투 규칙 · 고정 씨앗) ----------
function fightCell(party, hp, mp, c, R) {
  const enemies = [], waves = [];
  for (const wv of wavesOf(c)) { const ids = []; for (const k of wv) { const v = mv(k); ids.push(enemies.length); enemies.push({ name: MON[k].name, mon: k, hp: v.hp, atk: v.atk, def: v.def, speed: v.speed, crit: v.crit, boss: !!MON[k].boss }); } waves.push(ids); }
  const st = CB.begin(party.map((u, k) => Object.assign({}, u, { hp: hp[k], mp: mp[k], id: k })), enemies, 0, RISK, {}); st.waves = waves; st.done = !waves.length;
  const m = mv(c.mon), win = m.flee ? FD.fleeBase * Math.max(...party.map(u => Math.max(u.stats[1], u.stats[4]))) / m.dex : 0;
  let wi = -1, w0 = 0;
  while (!st.done) { if (st.wi !== wi) { wi = st.wi; w0 = st.round; } if (win && st.round - w0 >= win) for (const i of st.waves[st.wi]) st.E[i].hp = 0; CB.step(st, R); }
  for (const u of st.P) { hp[u.k] = u.down ? 0 : u.hp; mp[u.k] = u.mp; }
  return { beats: st.round, ok: st.result === 'win' };
}
function simOnce(party, cells, seed) {
  const R = mulberry(seed), hp = party.map(u => u.maxHp), mp = party.map(u => u.maxMp); let b = 0, ok = true;
  for (const c of cells) {
    if (c.k === 'M') { const r = fightCell(party, hp, mp, c, R); b += r.beats; if (!r.ok) { ok = false; break; } }
    else if (c.k === 'W') b += c.amt / party.reduce((t, u, k) => t + (hp[k] > 0 ? u.stats[c.stat] : 0), 0);
    else { const t = c.amt / party.reduce((t, u) => t + u.stats[4], 0); if (t > 5) { b += 5; party.forEach((u, k) => { hp[k] = Math.max(0, hp[k] - u.maxHp * 0.3); }); } else b += t; }
  }
  return { beats: b, front: 1 - hp[0] / party[0].maxHp, ok };
}
function sim(party, cells, n, base) { let b = 0, f = 0, fail = 0; const each = []; for (let s = 0; s < n; s++) { const r = simOnce(party, cells, (base || 4400) + s * 977); b += r.beats; f += r.front; if (!r.ok) fail++; each.push(r); } return { beats: b / n, front: f / n, fail: fail / n, each }; }


const estimate2 = (P, cells) => CB.estimate(P.map(u => Object.assign({}, u, { hp: u.maxHp, mp: u.maxMp })), cells, { MON, fleeBase: FD.fleeBase });
const duoOf = fr => [0, fr.work === 0 ? 4 : fr.work], thirdOf = d => [4, 1, 2].find(c => !d.includes(c));
const partyOf = (fr, lv, pierce) => { const d = duoOf(fr); const P = (lv === 1 ? [fr.side === 'fight' ? 0 : fr.work] : lv === 2 ? d : d.concat(thirdOf(d))).map(c => person(c, fr.set)); if (pierce) P[0].pierce = true; return P; };
const SET = +(process.env.SET || 2), F2 = FD.frames.filter(f => f.set === SET);
let n = 0; const T = { est: [0, 0], act: [0, 0], win: [0, 0], ewin: [0, 0] }, rows = [];
for (const fr of F2) for (let lv = 1; lv <= 3; lv++) for (let k = 0; k < 4 && n < 100; k++) {   // 틀 × 레벨 × 네 번(씨앗을 달리 · 처음 n장만) = 100장
  n++; const cells = fr.lv[lv - 1];
  for (const pi of [0, 1]) { const P = partyOf(fr, lv, pi), s = sim(P, cells, 10, 4400 + k * 7919), e = estimate2(P, cells); T.est[pi] += e.beats; T.act[pi] += s.beats; T.win[pi] += 1 - s.fail; T.ewin[pi] += e.down ? 0 : 1; if (k === 0) rows.push({ fr: fr.name, lv, pi, eb: e.beats, sb: s.beats, sf: s.fail, ed: e.down }); }
}
const r = x => Math.round(x), p = x => Math.round(x * 100) + '%';
console.log(`꿰뚫기 — 둘째 묶음(set ${SET}) 종이 ${n}장 · 맨 앞 사람이 꿰뚫기를 가짐 · 사람은 estimate_check와 같은 「알맞은 인원」(Lv 5 · 장비 없음) · 실제 = 전투 규칙 씨앗 10번 평균`);
console.log(`박자 합: 꿰뚫기 없음 어림 ${r(T.est[0])} · 실제 ${r(T.act[0])} (비 ${(T.act[0] / T.est[0]).toFixed(2)}) / 있음 어림 ${r(T.est[1])} · 실제 ${r(T.act[1])} (비 ${(T.act[1] / T.est[1]).toFixed(2)})`);
console.log(`꿰뚫기가 줄인 박자: 어림 ${r(T.est[0] - T.est[1])} · 실제 ${r(T.act[0] - T.act[1])} → 어림이 본 몫 ${p((T.est[0] - T.est[1]) / Math.max(1e-9, T.act[0] - T.act[1]))}`);
console.log(`이긴 비율: 없음 어림 ${p(T.ewin[0] / n)} · 실제 ${p(T.win[0] / n)} / 있음 어림 ${p(T.ewin[1] / n)} · 실제 ${p(T.win[1] / n)}`);
if (process.env.ROWS) for (const x of rows) console.log(x.fr, x.lv, x.pi ? '꿰뚫기' : '없음', r(x.eb), r(x.sb), x.sf, x.ed);
