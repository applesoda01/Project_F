// 칸의 양 · 몬스터 · 보스를 목표에 맞춰 셈하는 도구 (2026-11-27 · 바닥 공사 4 → 2026-12-03 개발 70절 · 명세 「원정의 걸음과 몬스터 다시 짜기 · 1부」 7장 도-A ~ 도-H)
//   게임 코드를 건드리지 않음. 표를 내놓고, --write면 판정이 「기준 안」일 때만 틀 자료(prototype/data/quest_frames_F.json)에 씀.
//   node prototype/tools/node_amounts.js            → 표 출력
//   node prototype/tools/node_amounts.js --md out   → 표를 마크다운 파일로도 저장
//   node prototype/tools/node_amounts.js --write    → 틀 자료를 씀 (그 뒤 python prototype/tools/data_build.py)
// 셈하는 법: 게임의 전투 규칙(combat.js의 begin · step)을 고정 씨앗 SEEDS번 돌린 평균. 한 라운드 = 원정의 한 걸음(1배속 1초 · 결정 41-11).
//   일 칸 · 함정 · 상자는 걸음마다 그 능력치의 합만큼 깎음(게임과 같이 올림) · 함정은 quest,trapSteps 걸음 안에 못 풀면 모두 최대 체력의 30%.
//   70절에서 바뀐 것: 기준 전사가 여섯 계단(도-A) · 몬스터의 체력은 풀지 않고 식으로 놓음(도-B · 41-6) · 공격은 「기준 전사가 혼자 Lv 1을 마치면 절반을 잃음」으로 풂(도-C)
//   · 한 칸의 마릿수를 칸에 적음(도-D · 41-12) · Lv 2 · 3의 배수(3-3 · 41-9) · 일 · 함정 · 상자의 양(도-E · 41-14) · 보스(도-F · 41-17) · 걸음의 선(도-G).
//   몬스터의 모양(능력치 다섯)은 바로 앞 자료의 값 그대로 · 빠르기는 바로 앞 자료의 빠르기(옛 기교 1당 0.005)를 그대로 두고 아랫선 0.6 [임시] —
//   몬스터도 combat,speedPerSkill을 쓰므로 spdBase = 빠르기 − 기교 × speedPerSkill로 다시 고름(72절 · 41-26 · 1-2 차-E · 기-B).
//   72절: 싸움의 차례는 타이머(combat.js step) · Lv 2 · 3 공격 배수는 갈래(떼 · 보통 · 큰 놈)마다 · 작은 우두머리의 공격은 풂 · 보스가 낀 무리는 달아나지 않음 · fleeBase = 전사가 절반 놓치는 값.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'js');
const ctx = { console, Math, JSON, Date }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(JS, 'data_gen.js'), 'utf8'), ctx, { filename: 'data_gen.js' });
vm.runInContext(fs.readFileSync(path.join(JS, 'combat.js'), 'utf8'), ctx, { filename: 'combat.js' });
const GD = ctx.GAME_DATA, B = GD.balance, CB = ctx.GuildCombat.make(GD), C = B.combat, G = B.growth;
const CL = ['전사', '궁수', '마법사', '성직자', '도적'], ST = ['힘', '민첩', '지력', '정신', '기교'];
const r1 = x => Math.round(x * 10) / 10, r2 = x => Math.round(x * 100) / 100, r0 = Math.round, pct = x => r0(x * 100) + '%';
const SEEDS = 40, RISK = 1;   // 고정 씨앗 40번 · 무릅쓰기 「보통」(체력 합이 30% 아래면 물러남)
const TRAP_STEPS = (B.quest && B.quest.trapSteps) || 5, TRAP_LOSS = 0.3;
// 75절 조-A · 조-B: 이동의 걸음 (첫 칸 · 다음 칸) — 종이의 걸음에 더함. MOVE=1,1 은 도구 안에서만(「이 값이면 풀림」을 내려고)
const MOVE = process.env.MOVE ? process.env.MOVE.split(',').map(Number) : [(B.quest && B.quest.moveFirst) || 0, (B.quest && B.quest.moveNext) || 0];
// ---------- 81절 (2026-12-07 계산기 · 명세 「리퀘스트를 원정의 시계로」 3-1): 찾기 리퀘스트 · 승급 시험의 일 칸의 양 ----------
//   node prototype/tools/node_amounts.js --req          → 표만
//   node prototype/tools/node_amounts.js --req --write  → 틀 자료(quest_frames_F.json)의 req 칸만 고쳐 씀 — 다른 칸(몬스터 · 틀 · 보스)은 읽은 그대로 둠 (다시 풀지 않음)
//   찾기: 칸 = 1주짜리 둘 · 2주짜리 넷 [임시] · 「요구 능력치를 딱 채운 사람이 혼자 가면 기한의 req,findK에 끝남」 — 기한 = 원정의 한 주(time,tripStepsPerWeek) × 주
//         양(칸마다) = 요구 값 × (기한 × findK − 이동) ÷ 칸의 수 · 요구 값이 없으면 req,need0 · 요구 능력치가 없으면 힘(명세 3-1)
//   시험: 그 사람의 주력의 일 칸 하나 · 혼자 · 기한 한 주 · 「주력이 기준 사람(req,trialBase)보다 req,trialUp 높으면 기한에 딱 끝남」 → 기준 사람은 걸음 하나쯤 넘김
if (process.argv.includes('--req')) {
  const RQ = B.req || {}, SPWK = (B.time && B.time.tripStepsPerWeek) || 30, K = RQ.findK != null ? RQ.findK : 0.7, N0 = RQ.need0 || 15, TB = RQ.trialBase || 58.9, TU = RQ.trialUp != null ? RQ.trialUp : 2;
  const list = {}, rows = ['| 리퀘스트 | 주 | 능력치 | 요구 값 | 칸 | 칸마다의 양 | 딱 채운 사람 혼자: 걸음 / 기한 |', '| --- | ---: | --- | ---: | ---: | ---: | ---: |'];
  let trial = null;
  for (const d of (GD.namedQuests || [])) {
    if (d.type !== 'search') continue;
    const D = SPWK * (d.weeks || 1);
    if (/^f_req_trial_/.test(d.id)) {
      const amt = r1((D - MOVE[0]) * (TB + TU)), tk = st => MOVE[0] + Math.ceil(amt / st - 1e-9);
      trial = { amt, stat: 'core', cells: 1, base: TB, up: TU };
      rows.push(`| ${d.name} (시험) | ${d.weeks} | 주력 | 기준 ${TB} | 1 | ${amt} | 기준 사람 ${tk(TB)} / ${D} · +${TU}이면 ${tk(TB + TU)} / ${D} · +1이면 ${tk(TB + 1)} / ${D} |`);
      continue;
    }
    const own = d.req && d.req[0] === -1, stat = !d.req ? 0 : own ? 'own' : d.req[0], need = d.req && d.req[1] > 0 ? d.req[1] : N0, nC = (d.weeks || 1) >= 2 ? 4 : 2;
    const W = D * K - MOVE[0] - MOVE[1] * (nC - 1), amt = r1(need * W / nC), steps = MOVE[0] + MOVE[1] * (nC - 1) + nC * Math.ceil(amt / need - 1e-9);
    list[d.id] = { stat, need, cells: nC, amt };
    rows.push(`| ${d.name} | ${d.weeks} | ${stat === 'own' ? '의뢰한 사람의 주력' : ST[stat]} | ${need}${d.req && d.req[1] > 0 ? '' : ' (need0)'} | ${nC} | ${amt} | ${steps} / ${D} |`);
  }
  const reqOut = { note: '81절 — 찾기 리퀘스트 · 승급 시험의 일 칸의 양 (node_amounts.js --req --write)', findK: K, need0: N0, list, trial };
  console.log(['## 리퀘스트의 일 칸 (81절)', '', `- 기한 = ${SPWK}걸음 × 주 · 이동 ${MOVE.join(' · ')} · findK ${K}`, '', ...rows, ''].join('\n'));
  if (process.argv.includes('--write')) {
    const P = path.join(__dirname, '..', 'data', 'quest_frames_F.json'), raw = fs.readFileSync(P, 'utf8'), data = JSON.parse(raw); data.req = reqOut;
    fs.writeFileSync(P, JSON.stringify(data, null, 2) + '\n'); console.error('틀 자료의 req 칸을 썼습니다: prototype/data/quest_frames_F.json');
  }
  process.exit(0);
}
function mulberry(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const bisect = (f, lo, hi, n) => { for (let i = 0; i < (n || 30); i++) { const mid = (lo + hi) / 2; if (f(mid)) hi = mid; else lo = mid; } return (lo + hi) / 2; };

// ---------- 2장 · 도-A: 기준 전사와 여섯 계단 (41-7 · 41-9 · 41-15) ----------
//   계단 r = 0 ~ 5: 첫째 묶음 Lv 1 · 2 · 3 → 둘째 묶음 Lv 1 · 2 · 3. 기준 한 대 B(r) = 55.5 × 1.2^r · 체력 · 레벨은 명세 2장의 표 [임시]
//   기준 전사 = 그 레벨의 전사에 한 대와 체력을 표의 값으로 덮어쓴 사람 (방어 · 기교 · 스킬은 그 레벨의 것). 다른 직업은 그 레벨의 사람 그대로
const HIT0 = 55.5, STEP_X = 1.2, H0 = [172, 220, 283, 351, 439, 565], HREAL = 161, H_TAB = H0.map((h, r) => r === 0 ? HREAL : Math.round(h * HREAL / H0[0])), LV_TAB = [1, 2, 3, 5, 6, 8];   // 75절 조-E: 계단 0 = 맨몸 Lv 1 전사의 실제 체력 161 · 나머지는 2장의 표 × 161 ÷ 172 [임시]
const Bof = r => HIT0 * Math.pow(STEP_X, r), R0 = { 1: 0, 2: 3 }, bOf = r => r >= 3 ? 1 : 0;
const STEP_NAME = ['첫째 Lv 1', '첫째 Lv 2', '첫째 Lv 3', '둘째 Lv 1', '둘째 Lv 2', '둘째 Lv 3'];
function refStats(core, lv, grade, b) {   // 별 하나 · 처음 능력치의 가운데(주력 17 · 나머지 7.5) · 레벨업 몫 · 고비 보너스는 주력에 · 묶음마다 처음 해낸 의뢰 +6
  const st = [0, 1, 2, 3, 4].map(i => i === core ? 17 : 7.5);
  for (let l = 2; l <= lv; l++) for (let i = 0; i < 5; i++) st[i] += i === core ? G.core1 : 0.4;
  let mile = 0; G.mileLv.forEach((L, k) => { if (L <= lv) mile += G.milePts[k]; }); st[core] += mile;
  let gs = 0; for (let g = 1; g <= grade; g++) gs += G.gradeStat[g] || 0; for (let i = 0; i < 5; i++) st[i] += gs;
  st[core] += 6 * b;
  return { st };
}
function person(core, r) {
  const st = refStats(core, LV_TAB[r], 0, bOf(r)).st;
  const a = { core, lv: LV_TAB[r], risk: RISK, spend: 1, social: 1, stage: 1, line: [core], stats: st, sp: null, quirk: null, pots: 0 };
  const u = CB.unit(a, i => st[i], -1, 0);
  if (core === 0) { u.atk = Bof(r); u.maxHp = u.hp = H_TAB[r]; }
  delete u.a; return Object.assign(u, { stats: st, core, name: CL[core] });
}
const WORK_S = set => refStats(0, LV_TAB[R0[set]], 0, bOf(R0[set])).st[0];   // 그 묶음 Lv 1 계단에서 그 일에 맞는 사람의 주력 (다섯 직업이 같은 값)
const amtOf = (set, lv) => r0(1.2 * WORK_S(set) * Math.pow(STEP_X, lv - 1));   // 5장: 일 칸 · 함정 · 상자의 양 = 1.2 × S · Lv마다 1.2배 [임시]

// ---------- 3장: 몬스터 — 체력은 식으로 놓고(3-1) 공격은 풂(3-4) ----------
//   갈래 [임시 · 명세 3-1]: 보통 k 1.2 · 방어 낮게(≤ 0.05 × B) / 센 놈 k 2.2 · 방어 낮게 / 단단한 놈 k 2.3 · 방어 0.45 × B / 작은 우두머리 k 2.2
//   무리(3-2): herd = 떼(Lv 2 · 3은 두 마리가 함께) · norm = 보통 · 달아나는 놈(한 마리씩 두 번) · big = 센 놈 · 단단한 놈(늘 한 마리)
//   st · spdBase는 바로 앞 자료(2026-12-01)의 값 그대로
const SHAPE = {
  dog: { name: '들개', habit: '떼', core: 0, st: [2, 12, 2, 4, 10], spdBase: 0.65, def0: 2, cat: 'norm', kind: 'herd', set: 1, img: 'mon_01' },
  boar: { name: '멧돼지', habit: '센 놈 · 큰 한 대', core: 0, st: [4, 5, 1, 6, 4], spdBase: 0.6, def0: 8, cat: 'strong', kind: 'big', set: 1, img: 'mon_07' },
  rock: { name: '돌슬라임', habit: '단단한 놈', core: 0, st: [2, 2, 3, 10, 2], spdBase: 0.55, cat: 'hard', kind: 'big', set: 1, img: 'mon_09' },
  thief: { name: '도적', habit: '아픈 놈', core: 1, st: [6, 2, 8, 6, 16], spdBase: 0.8, def0: 5, cat: 'norm', kind: 'norm', set: 1, img: 'mon_02' },
  magpie: { name: '까치', habit: '달아나는 놈', core: 0, st: [2, 28, 6, 4, 30], spdBase: 0.35, def0: 0, cat: 'norm', kind: 'norm', set: 1, flee: true, img: 'mon_08' },
  slime: { name: '슬라임', habit: '생선의 끼어드는 칸', core: 0, st: [2, 2, 1, 4, 4], spdBase: 0.75, def0: 12, cat: 'norm', kind: 'norm', set: 1, img: 'mon_03' },
  plain: { name: '보통 몬스터', habit: '버릇 없음 (모르는 몬스터 자리)', core: 0, st: [2, 8, 4, 6, 8], spdBase: 0.8, def0: 8, cat: 'norm', kind: 'norm', set: 1, img: 'mon_unknown' },
  boar2: { name: '성난 멧돼지', habit: '단단한 놈', core: 0, st: [4, 5, 1, 6, 4], spdBase: 0.6, cat: 'hard', kind: 'big', set: 2, img: 'mon_07' },
  wolf: { name: '늑대', habit: '떼', core: 0, st: [4, 5, 1, 6, 4], spdBase: 0.6, def0: 8, cat: 'norm', kind: 'herd', set: 2, img: 'mon_04' },
  turtle: { name: '수정 거북', habit: '센 놈', core: 0, st: [2, 2, 3, 10, 2], spdBase: 0.55, def0: 30, cat: 'strong', kind: 'big', set: 2, img: 'mon_12' },
  bandit: { name: '산적', habit: '떼 · 아픈 놈', core: 1, st: [6, 2, 8, 6, 16], spdBase: 0.8, def0: 5, cat: 'norm', kind: 'herd', set: 2, img: 'mon_16' },
  goblin: { name: '고블린', habit: '달아나는 놈', core: 0, st: [2, 28, 6, 4, 30], spdBase: 0.35, def0: 0, cat: 'norm', kind: 'norm', set: 2, flee: true, img: 'mon_06' },
};
const SMALL = {   // Lv 3 싸움 틀의 끝 칸 — 마지막 무리 다음에 한 번 더 · 공격은 풂(72절 D-10 나)
  dogBoss: { name: '우두머리 들개', of: 'dog', core: 0, st: [4, 16, 3, 6, 14], spdBase: 0.65, def0: 6, img: 'mon_10' },
  boarBoss: { name: '순돌이', of: 'boar', core: 0, st: [6, 5, 2, 8, 4], spdBase: 0.6, def0: 10, img: 'mon_11' },
};
// 72절 · 41-26 · 차-E: 빠르기는 바로 앞 자료의 값(spdBase + 기교 × 0.005)을 그대로 · 아랫선 0.6 [임시] → spdBase를 지금의 speedPerSkill로 다시 고름
const OLD_SPS = 0.005, SPD_FLOOR = 0.6, reSpd = (spdBase, skill) => r2(Math.max(SPD_FLOOR, spdBase + skill * OLD_SPS) - skill * C.speedPerSkill);
for (const o of [SHAPE, SMALL]) for (const k in o) { o[k].spd0 = r2(o[k].spdBase + o[k].st[4] * OLD_SPS); o[k].spdBase = reSpd(o[k].spdBase, o[k].st[4]); }
const K = { norm: 1.2, strong: 2.2, hard: 2.3, small: 2.2 }, CAT_NAME = { norm: '보통', strong: '센 놈', hard: '단단한 놈', small: '작은 우두머리' };
const defOf = (cat, def0, Bv) => cat === 'hard' ? r0(0.45 * Bv) : Math.min(def0, r0(0.05 * Bv));
const combatVals = m => ({ hp: m.hpBase + m.st[0] * C.hpPerStr, atk: m.atkBase + m.st[m.core] * C.atkPerCore[m.core], crit: m.st[1] * C.critPerDex, speed: m.spdBase + m.st[4] * C.speedPerSkill });
const KINDS = ['herd', 'norm', 'big'], KIND_NAME = { herd: '떼', norm: '보통', big: '큰 놈' };
const lvm0 = () => ({ hp: [1, STEP_X, STEP_X * STEP_X], atk: { herd: [1, 1, 1], norm: [1, 1, 1], big: [1, 1, 1] } });
const MON = {}, LVM = { 1: lvm0(), 2: lvm0() };
function scaled(m, lv) {   // 3-3: 종이의 Lv의 배수 (게임의 MONfor와 같은 식) · 보스(lvFix)는 곱하지 않음
  if (!lv || lv <= 1 || m.lvFix) return m; const T = LVM[m.set || 1], h = T.hp[lv - 1], a = T.atk[m.kind || 'norm'][lv - 1], hp0 = m.st[0] * C.hpPerStr, a0 = m.st[m.core] * C.atkPerCore[m.core];
  return Object.assign({}, m, { hpBase: (m.hpBase + hp0) * h - hp0, atkBase: (m.atkBase + a0) * a - a0 });
}
const foe = (k, boss, lv) => { const m = scaled(MON[k], lv), v = combatVals(m); return { name: m.name, mon: k, hp: v.hp, atk: v.atk, def: m.def, speed: v.speed, crit: v.crit, boss: !!boss }; };

// ---------- 3-2 · 도-D: 칸 ----------
function mcell(mon, lv) {
  const kd = (SHAPE[mon] || {}).kind || 'norm';
  if (lv === 1 || kd === 'big') return { k: 'M', mon, n: 1, waves: 1 };
  return kd === 'herd' ? { k: 'M', mon, n: 2, waves: 1 } : { k: 'M', mon, n: 1, waves: 2 };
}
const LAYOUT = { fight: ['MM', 'MMW', 'MMWM'], work: ['WW', 'WWM', 'WWMW'] };
function cellsOf(fr, lv, noEnd) {   // 끝 칸의 작은 우두머리(첫째 묶음 싸움 틀 Lv 3)는 그 칸의 무리 다음에 한 번 더 — 무리 수 + 1의 마지막을 대신함
  const set = fr.set || 1, cells = LAYOUT[fr.side][lv - 1].split('').map((ch, i, arr) => {
    if (ch === 'W') return { k: 'W', w: fr.work, amt: amtOf(set, lv) };
    const c = mcell(fr.mon, lv); if (lv === 3 && i === arr.length - 1 && fr.end && !noEnd) { c.waves += 1; c.boss = fr.end; } return c;
  });
  if (fr.trap) cells.push({ k: 'T', lv, amt: amtOf(set, lv) });
  return cells;
}

// ---------- 전투 규칙을 돌림 ----------
let FLEE_BASE = 0;
function fightCell(party, hp, mp, cell, R, lv) {
  const m = MON[cell.mon], enemies = [], waves = [];
  for (let w = 0; w < cell.waves; w++) {
    if (cell.boss && w === cell.waves - 1) { waves.push([enemies.length]); enemies.push(foe(cell.boss, true, lv)); continue; }
    const ids = []; for (let j = 0; j < (cell.n != null ? cell.n : m.pack || 1); j++) { ids.push(enemies.length); enemies.push(foe(cell.mon, false, lv)); } waves.push(ids);
  }
  const units = party.map((u, k) => Object.assign({}, u, { hp: hp[k], mp: mp[k], id: k }));
  const st = CB.begin(units, enemies, 0, RISK, {}); st.waves = waves; st.done = !waves.length;
  const window = m.flee && FLEE_BASE ? FLEE_BASE * Math.max(...party.map(u => Math.max(u.stats[1], u.stats[4]))) / m.st[1] : 0;
  let wi = -1, w0 = 0, fled = 0;
  while (!st.done) {
    if (st.wi !== wi) { wi = st.wi; w0 = st.round; }
    if (window && st.round - w0 >= window && !st.waves[st.wi].some(i => st.E[i].boss)) { for (const i of st.waves[st.wi]) if (st.E[i].hp > 0) { st.E[i].hp = 0; fled++; } }   // 못 잡은 무리는 달아남 (칸은 지남) · 72절 D-10 가: 보스가 낀 무리는 달아나지 않음
    CB.step(st, R);
  }
  for (const u of st.P) { hp[u.k] = u.down ? 0 : u.hp; mp[u.k] = u.mp; }
  return { beats: st.round, ok: st.result === 'win', fled };
}
// 종이 하나를 SEEDS번 — 걸음 · 맨 앞(party[0])이 잃는 체력 · 실패(물러남 · 전멸)의 몫 · 달아난 몬스터 · 칸마다의 걸음
function paper(party, cells, opt) {
  opt = opt || {}; const lv = opt.lv || 1; let beats = 0, front = 0, fail = 0, fled = 0; const per = cells.map(() => 0);
  for (let s = 0; s < SEEDS; s++) {
    const R = mulberry(4400 + s * 977), hp = party.map(u => u.maxHp), mp = party.map(u => u.maxMp); let b = 0, ok = true;
    for (let i = 0; i < cells.length; i++) { const c = cells[i]; let d = 0;
      if (!opt.fightOnly) b += i === 0 ? MOVE[0] : MOVE[1];   // 75절 조-B: 칸에 들어서기 전의 이동 (칸의 걸음 per에는 넣지 않음)
      if (c.k === 'M') { const r = fightCell(party, hp, mp, c, R, lv); d = r.beats; fled += r.fled; if (!r.ok) { ok = false; b += d; per[i] += d; break; } }
      else if (c.k === 'W') { if (opt.fightOnly) continue; const sum = party.reduce((t, u, k) => t + (hp[k] > 0 ? u.stats[c.w] : 0), 0); d = Math.ceil(c.amt / sum - 1e-9); }
      else if (c.k === 'T') { if (opt.fightOnly) continue; const n = Math.ceil(c.amt / party.reduce((t, u) => t + u.stats[4], 0) - 1e-9); if (n > TRAP_STEPS) { d = TRAP_STEPS; party.forEach((u, k) => { hp[k] = Math.max(0, hp[k] - u.maxHp * TRAP_LOSS); }); } else d = n; }
      b += d; per[i] += d;
    }
    beats += b; front += 1 - hp[0] / party[0].maxHp; if (!ok) fail++;
  }
  const mv = opt.fightOnly ? 0 : cells.reduce((t, c, i) => t + (i === 0 ? MOVE[0] : MOVE[1]), 0);   // 이 종이의 이동 (다 갔을 때)
  return { beats: beats / SEEDS, front: front / SEEDS, fail: fail / SEEDS, fled: fled / SEEDS, per: per.map(v => v / SEEDS), mv };
}
const tag = e => `${r1(e.beats)}걸음 · ${pct(e.front)}${e.fail ? ` ✕${pct(e.fail)}` : ''}`;
const EXTRA = 3;   // 종이 전체의 걸음 = 칸의 걸음 + 이동(75절 · paper가 더함) + 떠남 1 + 상자 2 (명세 3-2의 셈)

// ---------- 도-B · 도-C: 몬스터를 놓고 풂 ----------
const TWO = k => [mcell(k, 1), mcell(k, 1)];   // 묶음의 Lv 1 계단 · 싸움 칸 둘 (Lv 1 싸움 틀의 모양)
const LOSS = process.env.LOSS ? +process.env.LOSS : 0.35, LOSS_BOSS = 0.8, BOSS_STEPS = 10;   // 75절 조-D: 잃는 몫 0.5 → 0.35 [조정] (「마치면 3분의 2쯤 남음」) · 보스 0.8 그대로
function atkFloor(m) {   // atkBase ≥ 0: 주력이 커서 atkBase가 음수로 풀리면 주력을 낮춤(공격은 그대로 · 주력이 힘이면 낮춘 만큼 hpBase에 더해 체력도 그대로)
  if (m.atkBase >= 0) return; const apc = C.atkPerCore[m.core], A = m.atkBase + m.st[m.core] * apc, keep = m.st[m.core];
  const v = Math.max(0, Math.floor(A / apc)); m.st = m.st.slice(); m.st[m.core] = v; m.atkBase = r1(A - v * apc);
  if (m.core === 0) m.hpBase = r0(m.hpBase + (keep - v) * C.hpPerStr);
}
function placeHp(m, k, Bv) { m.hpBase = r0(k * (Bv - m.def) - m.st[0] * C.hpPerStr); }
function solveAtk(m, W, cells, loss) {
  const aS = m.st[m.core] * C.atkPerCore[m.core];
  m.atkBase = r1(bisect(a => { m.atkBase = a; return paper([W], cells).front >= loss; }, -aS + 0.1, 400, 26));
  atkFloor(m);
}
for (const k in SHAPE) {
  const S = SHAPE[k], Bv = Bof(R0[S.set]);
  const m = MON[k] = { key: k, name: S.name, habit: S.habit, core: S.core, st: S.st.slice(), spdBase: S.spdBase, def: defOf(S.cat, S.def0, Bv), pack: S.kind === 'herd' ? 2 : 1, flee: !!S.flee, set: S.set, cat: S.cat, kind: S.kind, img: S.img, hpBase: 0, atkBase: 0 };
  placeHp(m, K[S.cat], Bv);
}
for (const k in SMALL) { const S = SMALL[k], of = SHAPE[S.of], B2 = Bof(R0[of.set] + 2); MON[k] = { key: k, name: S.name, habit: '작은 우두머리', of: S.of, core: S.core, st: S.st.slice(), spdBase: S.spdBase, def: defOf('small', S.def0, B2), pack: 1, boss: true, lvFix: true, set: of.set, cat: 'small', img: S.img, hpBase: 0, atkBase: 0 }; placeHp(MON[k], K.small, B2); }   // 72절: Lv 3 끝 칸에만 나오므로 그 계단의 B로 놓고 Lv의 배수를 곱하지 않음(lvFix)
for (const k in SHAPE) solveAtk(MON[k], person(0, R0[SHAPE[k].set]), TWO(k), LOSS);   // 달아나는 놈도 풀 때는 달아나지 않음(FLEE_BASE 0)

// ---------- 틀 스물 (바로 앞 자료 그대로 · 둘째 묶음은 set 2) ----------
const GIVER = ['굼바', '사냥꾼', '헤르만', '세실리아', '탐험가'];
const FR = [
  { id: 'q_slay_F', name: '광견병 물리치료', workName: '닭장 다시 세우기', workImg: 'n_coop', giver: '굼바', side: 'fight', mon: 'dog', work: 0, end: 'dogBoss' },
  { id: 'q_hunt_F_2', name: '오늘 저녁 삼겹살', workName: '달아난 돼지 끌어오기', workImg: 'n_pig', giver: '굼바', side: 'work', mon: 'boar', work: 0 },
  { id: 'q_slay_F_2', name: '그 멧돼지는 이름이 있다', workName: '발자국 쫓기', workImg: 'n_tracks', giver: '사냥꾼', side: 'fight', mon: 'boar', work: 1, end: 'boarBoss' },
  { id: 'q_hunt_F', name: '장작이 부족해요', workName: '장작 줍기', workImg: 'n_firewood', giver: '사냥꾼', side: 'work', mon: 'dog', work: 1 },
  { id: 'q_study_F', name: '이거 마석 맞냐', workName: '꺼낸 핵 감정하기', workImg: 'n_core', giver: '헤르만', side: 'fight', mon: 'rock', work: 2 },
  { id: 'q_study_F_2', name: '먹어도 되나요', workName: '버섯 조사', workImg: 'n_mushroom', giver: '헤르만', side: 'work', mon: 'boar', work: 2 },
  { id: 'q_guard_F', name: '무명천 사수작전', workName: '다친 상인 돌보기', workImg: 'n_merchant', giver: '세실리아', side: 'fight', mon: 'thief', work: 3 },
  { id: 'q_guard_F_2', name: '잡초 말고 약초', workName: '순례자 돌보기', workImg: 'n_pilgrim', giver: '세실리아', side: 'work', mon: 'dog', work: 3 },
  { id: 'q_mine_F', name: '반짝이면 다 내 거', workName: '둥지 털기', workImg: 'n_nest', giver: '탐험가', side: 'fight', mon: 'magpie', work: 4, trap: true },
  { id: 'q_mine_F_2', name: '펄떡이는 생선', workName: '슬라임 소매치기', workImg: 'n_fishslime', giver: '탐험가', side: 'work', mon: 'slime', work: 4, trap: true },
  { id: 'q2_slay_F', name: '엄니 조심', workName: '뒤집힌 수레 세우기', workImg: 'n_cart', giver: '굼바', side: 'fight', mon: 'boar2', work: 0, set: 2 },
  { id: 'q2_hunt_F_2', name: '등심은 양보 못 해', workName: '끌어오기', workImg: 'n_sled', giver: '굼바', side: 'work', mon: 'boar2', work: 0, set: 2 },
  { id: 'q2_slay_F_2', name: '늑대는 무리로 온다', workName: '덫 걷기', workImg: 'n_snare', giver: '사냥꾼', side: 'fight', mon: 'wolf', work: 1, set: 2 },
  { id: 'q2_hunt_F', name: '통나무 굴리기', workName: '채집', workImg: 'n_biglog', giver: '사냥꾼', side: 'work', mon: 'wolf', work: 1, set: 2 },
  { id: 'q2_study_F', name: '거북 등은 마석', workName: '수정 조각 살피기', workImg: 'n_crystal', giver: '헤르만', side: 'fight', mon: 'turtle', work: 2, set: 2 },
  { id: 'q2_study_F_2', name: '향이 나는 쪽으로', workName: '조사', workImg: 'n_truffle', giver: '헤르만', side: 'work', mon: 'turtle', work: 2, set: 2 },
  { id: 'q2_guard_F', name: '산적도 옷은 입는다', workName: '묶인 나그네 풀어 주기', workImg: 'n_captive', giver: '세실리아', side: 'fight', mon: 'bandit', work: 3, set: 2 },
  { id: 'q2_guard_F_2', name: '산 너머 약초밭', workName: '구호', workImg: 'n_herbalist', giver: '세실리아', side: 'work', mon: 'bandit', work: 3, set: 2 },
  { id: 'q2_mine_F', name: '고블린은 주워 간다', workName: '자루 털기', workImg: 'n_sack', giver: '탐험가', side: 'fight', mon: 'goblin', work: 4, trap: true, set: 2 },
  { id: 'q2_mine_F_2', name: '잉어는 미끄럽다', workName: '소매치기', workImg: 'n_carpslime', giver: '탐험가', side: 'work', mon: 'goblin', work: 4, trap: true, set: 2 },
];
const setOf = fr => fr.set || 1;
// 묶음 · 갈래마다 Lv 2 · 3의 공격 배수 (3-3 · 3-4 · 72절 D-9 나) — 그 계단의 기준 전사가 혼자 그 묶음 · 그 갈래의 싸움 틀을 마치면 평균 절반을 잃음 (끝 칸의 작은 우두머리는 빼고 풂)
const kindOf = k => (SHAPE[k] || {}).kind || 'norm';
for (const set of [1, 2]) for (const kd of KINDS) for (const lv of [2, 3]) {
  const FF = FR.filter(f => setOf(f) === set && f.side === 'fight' && kindOf(f.mon) === kd), W = person(0, R0[set] + lv - 1);
  if (!FF.length) continue;
  const avg = () => FF.reduce((t, fr) => t + paper([W], cellsOf(fr, lv, true), { lv }).front, 0) / FF.length;
  LVM[set].atk[kd][lv - 1] = r2(bisect(a => { LVM[set].atk[kd][lv - 1] = a; return avg() >= LOSS; }, 0.05, 6, 22));
}
// 작은 우두머리의 공격 (72절 D-10 나): 그 Lv 3 계단의 기준 전사가 혼자 그 틀(끝 칸까지)을 마치면 절반을 잃음
for (const k in SMALL) { const m = MON[k], fr = FR.find(f => f.end === k), W = person(0, R0[m.set] + 2), cells = cellsOf(fr, 3), aS = m.st[m.core] * C.atkPerCore[m.core];
  m.atkBase = r1(bisect(a => { m.atkBase = a; return paper([W], cells, { lv: 3 }).front >= LOSS; }, -aS + 0.1, 600, 26)); atkFloor(m); }

// ---------- 달아나는 놈의 창 (16-6 · 72절 D-10 다: 기준 전사가 혼자 가서 절반을 놓치는 값을 올림 [임시]) ----------
const MAG2 = TWO('magpie');
const fledFrac = (c, fb) => { const keep = FLEE_BASE; FLEE_BASE = fb; const f = paper([person(c, 0)], MAG2).fled / 2; FLEE_BASE = keep; return f; };
{ const catchAll = r1(bisect(fb => fledFrac(4, fb) === 0 && fledFrac(1, fb) === 0, 0.2, 80, 24)), half = r1(bisect(fb => fledFrac(0, fb) <= 0.5, 0.2, 80, 24));
  FLEE_BASE = process.env.FLEE ? +process.env.FLEE : Math.ceil(half);   // FLEE= 은 도구 안에서만(개발ask 「이 값이면 풀림」을 다시 내려고)
  MON.magpie.fleeNote = { catchAll, half, at: CL.map((_, c) => fledFrac(c, FLEE_BASE)) }; }

// ---------- 3-5 · 도-F: 보스 (41-17) — 그 묶음 Lv 3 계단의 기준 셋 · 보스 칸의 싸움 10걸음 · 맨 앞이 8할을 잃음 ----------
const duoOf = fr => [0, fr.work === 0 ? 4 : fr.work === 3 ? 1 : fr.work], thirdOf = d => [4, 1, 2].find(c => !d.includes(c));   // 78절 · 결정 41-29: 보스의 기준 셋에는 성직자를 넣지 않음 — 일이 정신(성직자)인 틀은 그 자리에 궁수 (보스가 아닌 종이의 기준은 그대로)
const BOSS_NAME = { 1: [['외눈 들개', 'mon_18'], ['숲의 흑곰', 'mon_19'], ['마석 슬라임', 'mon_20'], ['그림자 도적', 'mon_21'], ['큰부리까마귀', 'mon_22']], 2: [['엄니 대장', 'mon_13'], ['우두머리 늑대', 'mon_05'], ['천 년 거북', 'mon_14'], ['산적 두목', 'mon_15'], ['고블린 대장', 'mon_17']] };
const GBOSS = {};
for (const set of [1, 2]) for (let gv = 0; gv < 5; gv++) {
  const ff = FR.find(f => setOf(f) === set && f.side === 'fight' && GIVER.indexOf(f.giver) === gv), wf = FR.find(f => setOf(f) === set && f.side === 'work' && GIVER.indexOf(f.giver) === gv);
  const key = set === 1 ? 'gboss' + gv : 'boss2_' + gv, r = R0[set] + 2;
  const m = MON[key] = { key, name: BOSS_NAME[set][gv][0], img: BOSS_NAME[set][gv][1], habit: '보스', core: 0, st: [4, 8, 4, 6, 8], def: 10, spdBase: reSpd(0.5, 8), pack: 1, boss: true, lvFix: true, set, hpBase: 0, atkBase: 0 };   // 빠르기: 바로 앞 자료 0.54 → 아랫선 0.6
  const mc = mcell(ff.mon, 2), ww = cellsOf(wf, 3).find(c => c.k === 'W');
  const last = set === 1 ? { k: 'M', mon: key, n: 1, waves: 1, boss: key } : { k: 'M', mon: ff.mon, n: mc.n, waves: 2, boss: key };
  const nodes = [Object.assign({}, mc), ww, Object.assign({}, mc), last];
  const d = duoOf(ff), P3 = d.concat(thirdOf(d)).map(c => person(c, r));
  m.atkBase = 1;
  for (let it = 0; it < 3; it++) {
    m.hpBase = bisect(h => { m.hpBase = h; return paper(P3, nodes, { lv: 3 }).per[3] >= BOSS_STEPS; }, 1, 40000, 24);
    m.atkBase = bisect(a => { m.atkBase = a; return paper(P3, nodes, { lv: 3 }).front >= LOSS_BOSS; }, 0, 400, 24);
  }
  m.hpBase = r0(m.hpBase); m.atkBase = r1(m.atkBase);
  GBOSS[key] = { set, gv, mon: key, nodes, frames: [ff.id, wf.id], party: P3.map(u => u.name), e: paper(P3, nodes, { lv: 3 }) };
}

// ---------- 표 ----------
const out = [];
out.push('# 칸의 양 · 몬스터 · 보스 — 풀이 도구의 표 (개발 70절 · 명세 「원정의 걸음과 몬스터 다시 짜기 · 1부」)', '');
out.push(`셈하는 법: 게임의 전투 규칙(begin · step)을 고정 씨앗 ${SEEDS}번 돌린 평균 · 한 라운드 = 한 걸음(1배속 1초) · 무릅쓰기 「보통」 · 일 칸 · 함정은 걸음마다 능력치 합만큼(올림) · 함정은 ${TRAP_STEPS}걸음 안에 못 풀면 모두 ${pct(TRAP_LOSS)} · 표기: 걸음 · 맨 앞이 잃는 체력 (✕ = 물러남 · 전멸의 몫)`, '');

out.push('## 1. 기준 전사와 여섯 계단 (도-A · 명세 2장 [임시])', '', '| 계단 | 자리 | 레벨 | 기준 한 대 B | 기준 체력 | 일 · 함정 · 상자의 양 (그 계단의 Lv) |', '| :---: | --- | :---: | :---: | :---: | :---: |');
for (let r = 0; r < 6; r++) { const set = r >= 3 ? 2 : 1, lv = r - R0[set] + 1; out.push(`| ${r} | ${STEP_NAME[r]} | ${LV_TAB[r]} | ${r1(Bof(r))} | ${H_TAB[r]} | ${amtOf(set, lv)} |`); }
out.push('', `- 양 = 1.2 × 그 묶음 Lv 1 계단에서 그 일에 맞는 사람의 주력(첫째 ${r1(WORK_S(1))} · 둘째 ${r1(WORK_S(2))}) × 1.2^(Lv − 1) [임시 · 5장].`, '');

out.push('## 2. 몬스터 (도-B · 도-C · 명세 3-1 · 3-4) — 체력 = k × (B − 방어) · 공격 = 기준 전사 혼자 Lv 1(싸움 칸 둘)을 마치면 절반을 잃음', '',
  '| 몬스터 | 묶음 · 갈래 | k | 방어 | 힘 · 민첩 · 지력 · 정신 · 기교 | hpBase | atkBase | spdBase | → 체력 · 한 대 · 빠르기 | 기준 전사 몇 번 · 한 대 뒤 남음 | 혼자 Lv 1 (칸 둘) |', '| --- | --- | :---: | :---: | --- | :---: | :---: | :---: | --- | :---: | :---: |');
for (const k in MON) { const m = MON[k]; if (m.lvFix) continue; const v = combatVals(m), Bv = Bof(R0[m.set || 1]), hit = Bv - m.def, n = Math.ceil(v.hp / hit - 1e-9), left = Math.max(0, 1 - hit / v.hp);
  const e = m.cat === 'small' ? null : paper([person(0, R0[m.set || 1])], TWO(k));
  out.push(`| ${m.name} | ${m.set === 2 ? '둘째' : '첫째'} · ${CAT_NAME[m.cat]}${m.flee ? ' · 달아남' : ''} | ${K[m.cat]} | ${m.def} | ${m.st.join(' · ')} | ${m.hpBase} | ${m.atkBase} | ${m.spdBase} | ${r0(v.hp)} · ${r1(v.atk)} · ${r2(v.speed)} | ${n}번 · ${pct(left)} | ${e ? tag(e) : '(Lv 3 끝 칸)'} |`); }
out.push('', `- 작은 우두머리(Lv 3 끝 칸 · lvFix): 체력 = ${K.small} × (그 Lv 3 계단의 B − 방어) · 공격 = 그 계단의 기준 전사가 혼자 그 틀을 마치면 절반을 잃게 풂(72절 D-10 나).`, `- 몬스터의 빠르기 = spdBase + 기교 × combat,speedPerSkill(${C.speedPerSkill}) — 바로 앞 자료의 빠르기 그대로 · 아랫선 ${SPD_FLOOR}(72절 · 41-26 · 차-E). 바로 앞 → 지금: ${Object.entries(Object.assign({}, SHAPE, SMALL)).map(([k, o]) => `${o.name} ${o.spd0}→${r2(o.spdBase + o.st[4] * C.speedPerSkill)}`).join(' · ')}.`, '');

out.push('## 3. 종이의 Lv의 배수 (3-3 · 체력은 명세 [임시] · 공격은 갈래마다 풂 · 72절 D-9 나)', '', '| 묶음 | 체력 Lv 1 · 2 · 3 | 공격 떼 | 공격 보통 | 공격 큰 놈 |', '| --- | :---: | :---: | :---: | :---: |');
for (const set of [1, 2]) out.push(`| ${set === 1 ? '첫째' : '둘째'} | ${LVM[set].hp.map(r2).join(' · ')} | ${KINDS.map(kd => LVM[set].atk[kd].map(r2).join(' · ')).join(' | ')} |`);
out.push('', '- 공격의 배수: 그 계단(묶음의 Lv 1 계단 + Lv − 1)의 기준 전사가 혼자 그 묶음 · 그 갈래의 싸움 틀을 마치면(끝 칸의 작은 우두머리는 빼고) 맨 앞이 평균 절반을 잃게 풂. 1보다 작게 풀려도 그대로 둠(D-9 다 [조정]).', '');

// 확-2 · 확-3: 계단마다 보통 적
const STEPS6 = [0, 1, 2, 3, 4, 5].map(r => ({ r, set: r >= 3 ? 2 : 1, lv: r - (r >= 3 ? 3 : 0) + 1 }));
out.push('## 4. 확-2 — 계단마다 보통 적 (기준 전사의 한 대 B · 한 대 뒤 남는 몫의 괄호는 흔들림 ± 10%의 범위)', '', '| 계단 | 몬스터 | 그 Lv의 체력 | B − 방어 | 몇 번 | 한 대 뒤 남음 | 한 계단 위 전사로 몇 번 |', '| :---: | --- | :---: | :---: | :---: | :---: | :---: |');
const chk2 = [];
for (const S of STEPS6) for (const k in MON) { const m = MON[k]; if (m.set !== S.set || m.cat !== 'norm' || k === 'plain') continue;
  const hp = combatVals(scaled(m, S.lv)).hp, hit = Bof(S.r) - m.def, n = Math.ceil(hp / hit - 1e-9), lo = Math.max(0, 1 - hit * 1.1 / hp), hi = Math.max(0, 1 - hit * 0.9 / hp), up = S.r < 5 ? Math.ceil(hp / (Bof(S.r + 1) - m.def) - 1e-9) : null;
  chk2.push(n === 2 && 1 - hit / hp >= 0.08 && 1 - hit / hp <= 0.25);   // 확-2: 두 번 · 한 대 뒤 남는 몫(가운데 값)이 8 ~ 25% — 괄호의 흔들림 범위는 적어 두기만
  out.push(`| ${S.r} | ${m.name} (Lv ${S.lv}) | ${r0(hp)} | ${r1(hit)} | ${n} | ${pct(1 - hit / hp)} (${pct(lo)} ~ ${pct(hi)}) | ${up == null ? '—' : up + '번'} |`); }
out.push('', '- 한 계단 위의 전사는 한 대가 1.2배 — 보통 적(1.2)이 흔들림의 위쪽 · 치명타에서 한 방. 확-3의 「8할쯤 남음」은 5번 표의 끝 칸.', '');

// 도-G: 종이의 걸음
const BAND = { 1: [6, 9], 2: [11, 16], 3: [15, 21] }, BAND_FLEE = { 1: [6, 9], 2: [11, 18], 3: [15, 22] }, BOSS_BAND = [15, 20];   // 73절 · D-11 = 1: 달아나는 놈의 틀은 Lv 2 ≤ 18 · Lv 3 ≤ 22 [조정]
const soloOf = fr => fr.side === 'fight' ? 0 : fr.work;
out.push('## 5. 종이의 걸음 (도-G · 확-3) — 그 틀의 맞는 사람이 혼자 · 그 계단의 기준 (종이 전체 = 칸 + 떠남 1 + 상자 2)', '', `선: Lv 1 ${BAND[1].join(' ~ ')} · Lv 2 ${BAND[2].join(' ~ ')} · Lv 3 ${BAND[3].join(' ~ ')}걸음 (달아나는 놈의 틀은 Lv 2 ${BAND_FLEE[2].join(' ~ ')} · Lv 3 ${BAND_FLEE[3].join(' ~ ')} · 73절 D-11) · **75절: 표의 걸음은 이동(첫 칸 ${MOVE[0]} · 다음 칸 ${MOVE[1]})을 넣은 값 · 선은 그 종이의 이동만큼 옮겨 봄(칸 셋이면 +${MOVE[0] + 2 * MOVE[1]})** · 칸마다 「걸음 · 맨 앞이 잃음」`, '',
  '| 틀 | 묶음 · 쪽 (가는 사람) | Lv 1 | Lv 2 | Lv 3 | Lv 3을 한 계단 위의 사람으로 (확-3 · 남은 체력) |', '| --- | --- | :---: | :---: | :---: | :---: |');
const chkG = [], chkFail = [];
for (const fr of FR) { const set = setOf(fr), cells = [], banded = fr.side === 'fight' && kindOf(fr.mon) !== 'big';   // 72절 D-9 가: 선은 싸움 틀의 보통 적(떼 · 보통)에만 · 일 틀 · 큰 놈 틀은 적어 두기만
  for (let lv = 1; lv <= 3; lv++) { const e = paper([person(soloOf(fr), R0[set] + lv - 1)], cellsOf(fr, lv), { lv }), tot = e.beats + EXTRA; const BD = (MON[fr.mon] || {}).flee ? BAND_FLEE : BAND, inB = tot - e.mv >= BD[lv][0] - 1e-9 && tot - e.mv <= BD[lv][1] + 1e-9;   /* 75절: 선은 「그 종이의 선 + 그 종이의 이동」(이동 2 · 2를 그대로 두고 선을 이동만큼 옮김 — 보고 「이 값으로 했음」) */ cells.push({ e, tot, ok: !banded || inB, inB }); if (banded) chkG.push(inB); if (fr.side === 'fight') chkFail.push(e.fail <= 0.05); }
  const up = R0[set] + 3 <= 5 ? paper([person(soloOf(fr), R0[set] + 3)], cellsOf(fr, 3), { lv: 3 }) : null;
  out.push(`| ${fr.name} | ${set === 1 ? '첫째' : '둘째'} · ${fr.side === 'fight' ? '싸움 (전사)' : '일 · ' + ST[fr.work] + ' (' + CL[fr.work] + ')'} | ${cells.map(c => `${c.ok ? '' : '**'}${r1(c.tot)}${c.ok ? '' : '**'}${banded || c.inB ? '' : '′'} · ${pct(c.e.front)}${c.e.fail ? ` ✕${pct(c.e.fail)}` : ''}`).join(' | ')} | ${up ? `${r1(up.beats + EXTRA)} · ${pct(1 - up.front)}` : '—'} |`); }
out.push('', '- 굵은 수 = 선 밖(싸움 틀의 떼 · 보통 적만 판정). ′ = 선 밖이나 판정하지 않음(일 틀 · 큰 놈 틀 — 적어 두기만 · D-9 가). 일 쪽 틀의 몬스터 칸도 그 일의 직업이 혼자 싸움.', '');

out.push(`## 6. 보스 (도-F · 3-5) — 그 묶음 Lv 3 계단의 기준 셋 · 보스 칸 ${BOSS_STEPS}걸음 · 맨 앞이 ${pct(LOSS_BOSS)}를 잃음 · 종이 ${BOSS_BAND.join(' ~ ')}걸음`, '', '| 보스 | 칸 | 셋 | 체력 · 한 대 | 보스 칸의 걸음 | 종이 전체(이동을 넣음 · 선은 + 이동) · 맨 앞 |', '| --- | --- | --- | --- | :---: | :---: |');
const chkB = [];
for (const key in GBOSS) { const b = GBOSS[key], v = combatVals(MON[key]), tot = b.e.beats + EXTRA, ok = Math.abs(b.e.per[3] - BOSS_STEPS) <= 2 && tot - b.e.mv >= BOSS_BAND[0] - 1e-9 && tot - b.e.mv <= BOSS_BAND[1] + 1e-9; chkB.push(ok);
  out.push(`| ${MON[key].name} (${GIVER[b.gv]}) | ${b.nodes.map(c => c.k === 'W' ? '일 ' + c.amt : c.boss ? (c.mon === c.boss ? '보스' : MON[c.mon].name + ' ' + c.n + ' → 보스') : MON[c.mon].name + ' ' + c.n + '×' + c.waves).join(' → ')} | ${b.party.join(' + ')} | ${r0(v.hp)} · ${r1(v.atk)} | ${r1(b.e.per[3])} | ${ok ? '' : '**'}${r1(tot)}${ok ? '' : '**'} · ${pct(b.e.front)}${b.e.fail ? ` ✕${pct(b.e.fail)}` : ''} |`); }
out.push('');

{ const f = MON.magpie.fleeNote;
  out.push(`## 7. 달아나는 놈의 창 (전사가 절반 놓치는 값 · 걸음으로) — fleeBase = **${FLEE_BASE}** · 보스가 낀 무리는 달아나지 않음`, '', `- 까치 Lv 1(칸 둘 · 한 마리씩) 혼자: ${CL.map((c, i) => `${c} ${pct(f.at[i])}`).join(' · ')} 놓침 · 전사가 절반 놓치는 값 ${f.half} → 올림 ${FLEE_BASE}(72절 D-10 다) · (참고) 도적 · 궁수가 다 잡는 가장 작은 값 ${f.catchAll}.`, ''); }

// 경험치 (바뀌지 않음 · 참고)
const TRIPS = 1.59, NODES = 3, GM = G.xpGradeMult || 2, LVA = G.lvA || 160, LVB = G.lvB || 0.23, XPN = 3.2;
const xpAt = w => (Math.min(w, 72) + Math.max(0, w - 72) * GM) * TRIPS * NODES * XPN;
function lvAt(xp) { let lv = 1, x = xp; for (;;) { const need = LVA * Math.pow(lv, LVB); if (x < need || lv >= 70) return lv + x / need; x -= need; lv++; } }
out.push(`## 8. 경험치 (참고 · 바뀌지 않음 · lvA ${LVA} · lvB ${LVB})`, '', '| | 36주 | 48주 | 72주 | 144주 |', '| --- | :---: | :---: | :---: | :---: |', `| 예상 (한 주 ${TRIPS}번 · ${NODES}칸) | ${[36, 48, 72, 144].map(w => r1(lvAt(xpAt(w)))).join(' | ')} |`, '');

// 판정
const c1 = Object.values(MON).every(m => m.atkBase >= 0), c2 = chk2.every(Boolean), c3 = chkG.every(Boolean), c4 = chkB.every(Boolean), c5 = chkFail.every(Boolean);
const VERDICT = c1 && c2 && c3 && c4 && c5;
out.push('## 9. 판정', '', `- atkBase ≥ 0: ${c1 ? '○' : '✕'}`, `- 확-2 보통 적이 계단마다 두 번 · 한 대 뒤 8 ~ 25%: ${c2 ? '○' : '✕'}`, `- 도-G 종이의 걸음이 선 안(싸움 틀의 떼 · 보통 적 × Lv 셋): ${c3 ? '○' : '✕ ' + chkG.filter(x => !x).length + '곳'}`,
  `- 보스 칸 ${BOSS_STEPS} ± 2걸음 · 종이 ${BOSS_BAND.join(' ~ ')}: ${c4 ? '○' : '✕ ' + chkB.filter(x => !x).length + '곳'}`, `- 싸움 틀을 맞는 사람 혼자 갈 때 물러남 · 전멸 5% 이하: ${c5 ? '○' : '✕ ' + chkFail.filter(x => !x).length + '곳'}`, '',
  `**판정: ${VERDICT ? '기준 안 — 틀 자료에 넣을 수 있음' : '기준 밖 — 넣지 않음'}**`, '');

// ---------- 틀 자료로 씀 (--write · 판정이 ○일 때만) — prototype/data/quest_frames_F.json ----------
if (process.argv.includes('--write')) {
  if (!VERDICT) { console.error('판정이 기준 밖이라 틀 자료를 쓰지 않았습니다.'); process.exit(1); }
  const monOut = {}; for (const k in MON) { const m = MON[k]; monOut[k] = Object.assign({ name: m.name, img: m.img || 'mon_unknown', core: m.core, st: m.st, hpBase: m.hpBase, atkBase: m.atkBase, def: m.def, spdBase: m.spdBase, pack: m.pack, flee: !!m.flee, boss: !!m.boss, skill: null }, m.kind ? { kind: m.kind } : {}, m.set === 2 ? { set: 2 } : {}, m.lvFix ? { lvFix: true } : {}); }
  const cellOut = c => c.k === 'M' ? Object.assign({ k: 'M', mon: c.mon, n: c.n, waves: c.waves }, c.boss ? { boss: c.boss } : {}) : c.k === 'W' ? { k: 'W', stat: c.w, amt: c.amt } : { k: 'T', amt: c.amt };
  const data = {
    note: '새 의뢰의 틀 · 몬스터 표 (바닥 공사 4 → 개발 70절 · 명세 「원정의 걸음과 몬스터 다시 짜기 · 1부」). prototype/tools/node_amounts.js --write 로 만듦 — 직접 고치지 말고 도구를 고쳐 다시 만드세요. 옛 몬스터 표(collegium_data.json의 monsters)는 리퀘스트 · 던전 · 침공이 씀',
    made: '2026-12-03', fleeBase: FLEE_BASE, lvMul: LVM[1].hp.map(r2),
    monLv: { 1: { hp: LVM[1].hp.map(r2), atk: LVM[1].atk }, 2: { hp: LVM[2].hp.map(r2), atk: LVM[2].atk } },   // atk = { herd · norm · big: [Lv 1 · 2 · 3] } (72절)
    chest: { 1: [1, 2, 3].map(lv => amtOf(1, lv)), 2: [1, 2, 3].map(lv => amtOf(2, lv)) },
    monsters: monOut,
    frames: FR.map(fr => ({ id: fr.id, name: fr.name, workName: fr.workName, workImg: fr.workImg, giver: GIVER.indexOf(fr.giver), side: fr.side, mon: fr.mon, work: fr.work, trap: !!fr.trap, set: setOf(fr), lv: [1, 2, 3].map(lv => cellsOf(fr, lv).map(cellOut)) })),
    base: [1, 2, 3].map(lv => ({ lv, mon: 'plain', n: mcell('plain', lv).n, waves: mcell('plain', lv).waves, work: amtOf(1, lv), trap: amtOf(1, lv) })),
    bosses: Object.values(GBOSS).map(b => ({ giver: b.gv, set: b.set, mon: b.mon, frames: b.frames, nodes: b.nodes.map(cellOut) })),
    gear: { F: { weapon: 8, heavy: { def: 1, hp: 12 }, light: { def: 1, hp: 8, mp: 10 }, robe: { def: 1, hp: 4, mp: 20 } } },   // 70절: 장비는 다시 풀지 않음 (바로 앞 자료의 값)
  };
  fs.writeFileSync(path.join(__dirname, '..', 'data', 'quest_frames_F.json'), JSON.stringify(data, null, 2) + '\n');
  console.error('틀 자료를 썼습니다: prototype/data/quest_frames_F.json');
}

const md = out.join('\n'); console.log(md);
const mi = process.argv.indexOf('--md'); if (mi > 0 && process.argv[mi + 1]) fs.writeFileSync(process.argv[mi + 1], md + '\n');
