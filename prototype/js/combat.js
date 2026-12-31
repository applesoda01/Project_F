/* 의뢰 전투 계산 (docs/design/quest_combat.md → 2026-11 개편: docs/balance/equip_enhance_v1.md · monster_v1.md)
   전투 의뢰의 성패와 대가(체력·물약·부상)를 정한다. 시뮬레이터·게임·미니 뷰가 함께 쓴다.
   수치는 GAME_DATA.balance.combat (data/balance.csv 의 combat 구분).
   규칙: 피해 = 공격 − 방어 (0이면 0, 최소 피해 없음) · 한 줄 대열(앞에서부터 맞고 앞의 적부터 때림) ·
         웨이브(그룹 단위로 싸우고 체력·마력 이월, 보스는 마지막에 혼자) · 1차 스킬 20% 발동(성직자 제외, 마력 소모) ·
         기교 = 공격 속도(행동 게이지) · 민첩 = 치명타 확률(상한 없음) */
(function (root) {
  'use strict';
  const GRADES = 'FEDCBAS';
  // 1차 직업(능력치 index): 0 전사(힘) 1 궁수(민첩) 2 마법사(지력) 3 성직자(정신) 4 도적(기교)
  const WEAPON = ['sword', 'bow', 'staff', 'mace', 'dagger'];
  const ARMOR = ['heavy', 'light', 'robe', 'robe', 'light'];
  const ACC = ['ring', 'anklet', 'necklace', 'rosary', 'gloves'];
  const POS = [0, 1, 1, 2, 0];            // 자동 배치 묶음: 0 앞(전사·도적, 체력 높은 순) 1 가운데(궁수·마법사) 2 맨 뒤(성직자)

  // 장비 기본값 (편집기에 아이템이 없는 등급용). 방어구 방어: 중갑 10 + 15×등급, 경갑 −2, 로브 −4 / 체력 (50|40|30)×순번 / 마력 (0|10|20)×순번 / 무기 공격 10 + 15×등급
  function defaultGear(type, g) {
    const n = g + 1, o = { atk: 0, def: 0, mdef: 0, hp: 0, mp: 0 };
    if (WEAPON.includes(type)) o.atk = 10 + 15 * g;
    else if (type === 'heavy') { o.def = 10 + 15 * g; o.hp = 50 * n; }
    else if (type === 'light') { o.def = 8 + 15 * g; o.hp = 40 * n; o.mp = 10 * n; }
    else if (type === 'robe') { o.def = 6 + 15 * g; o.hp = 30 * n; o.mp = 20 * n; }
    return o;
  }

  function mulberry(seed) { let a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function make(data) {
    const C = (data && data.balance && data.balance.combat) || null;
    const QB = (data && data.balance && data.balance.quirk) || null, QD = (data && data.quirks) || [];   // 2026-11-20 버릇
    const DB = (data && data.balance && data.balance.dungeon) || null, DGS = (data && data.dungeons) || {};   // 2026-11-20 던전 (특별 장비 · 방)
    const DGI = {}; for (const k in DGS) for (const it of DGS[k].items || []) DGI[it.key] = Object.assign({ dg: k }, it);
    const DGMON = {}; for (const k in DGS) { for (const r in DGS[k].rooms) for (const p in DGS[k].rooms[r]) for (const f of DGS[k].rooms[r][p]) DGMON[f.m] = k; }
    const items = (data && data.content && data.content.items) || [];
    const gearCache = {};
    function gear(type, g) { // 편집기에서 만든 장비가 있으면 그 값, 없으면 기본값
      const key = type + g; if (gearCache[key]) return gearCache[key];
      const it = items.find(i => i.kind === 'gear' && i.gtype === type && i.grade === GRADES[g]);
      return (gearCache[key] = it ? { atk: it.atk || 0, def: it.def || 0, mdef: 0, hp: it.hp || 0, mp: it.mp || 0 } : defaultGear(type, g));
    }
    const skillMp = i => (C.skillMp || [20, 20, 30, 0, 15])[i];
    const skillRate = () => (C.skillRate != null ? C.skillRate : 0.2);
    const SK = (data && data.balance && data.balance.skill) || {}, extraRate = () => (SK.extraRate != null ? SK.extraRate : 0.2), PIERCE = { mp: 20, mult: 1.5 };   // 2026-12-01 62절 꿰-B: 더한 스킬 「꿰뚫기」 (마력 20 · 방어 0 · × 1.5 [명세의 값])
    // 115절 가-1: 스킬 스무 개의 셈 — 갈래 S 단일 · A 범위 · P 패시브 · U 보조 · 값은 balance.csv의 skill2(없으면 아래 출발값)
    const SK2 = (data && data.balance && data.balance.skill2) || {}, SK2V = (k, d) => SK2[k] != null ? SK2[k] : d;
    const SK2T = { w_s: ['S', 20], w_a: ['A', 25], w_u: ['U', 10], a_s: ['S', 20], a_a: ['A', 25], a_u: ['U', 10], m_s: ['S', 30], m_a: ['A', 30], m_u: ['U', 15], c_s: ['S', 15], r_s: ['S', 15], r_a: ['A', 20], r_u: ['U', 10] };   // 능동 스킬 · [갈래, 마력] (힐 c_u · 수호의 기도 c_a는 따로)
    const SK2_ORD = { U: 0, A: 1, S: 2 };
    const groupMax = g => (C.groupMax || [2, 3, 4, 4, 5, 6, 6])[g] || 2;

    // 모험가 → 전투 수치. a: { core, lv, risk, spend }, stat(i): 장비 판정 능력치까지 더한 최종 능력치, gearG: 장비 등급(-1 없음)
    function unit(a, stat, gearG, mealB) {
      const c = a.core, st = i => stat(i);
      const gw = Array.isArray(gearG) ? gearG[0] : gearG, ga = Array.isArray(gearG) ? gearG[1] : gearG;   // 2026-11-18: 장비 3칸 [무기, 방어구, 장신구] 또는 예전 한 벌 등급
      const W = gw >= 0 ? gear(WEAPON[c], gw) : null, Ar = ga >= 0 ? gear(ARMOR[c], ga) : null;
      const sum = k => (W ? W[k] : 0) + (Ar ? Ar[k] : 0);
      const qk = a.quirk && QB ? a.quirk : null;   // 2026-11-20 버릇 상시 장점: 다혈질 공격 + · 술꾼 체력 + · 헌신 감싸기 (수치 balance.csv quirk)
      // 2026-11-20 던전 특별 장비 (a.sp = [무기, 방어구, 장신구] 키): 장비 수치 + · 세트 2부위(체력 · 공격 +) · 3부위(그 던전 몬스터 상대 ×, 어디서나 공격 ×) · 레어(파티 전원 공격 ×, fight에서)
      const SP = DB && DB.on && Array.isArray(a.sp) ? a.sp.map(k => DGI[k]).filter(it => it && (it.rare ? DB.rare : DB.set)) : [];
      const spS = k => SP.reduce((t, it) => t + (it[k] || 0), 0), setN = {}; for (const it of SP) if (it.set) setN[it.set] = (setN[it.set] || 0) + 1;
      const set2 = Object.values(setN).some(n => n >= 2), set3 = Object.keys(setN).find(k => setN[k] >= 3);
      // 2026-11-27 바닥 ② · ②-A (2-2): 레벨이 전투값에 바로 닿지 않음 — 체력 = hpBase + 힘 × hpPerStr · 마력 = mpBase + 지력 × mpPerMind · 공격력 = atkBase + 주력 × atkPerCore. 설정이 없으면 옛 식(class*)
      const NEWF = !!(C.hpBase && C.atkBase);
      const EB = a.enhB || null;   // 2026-12-01 넘김 글 48절 강-F: 물건의 강화 몫 { atk, hp } — game_core의 enhSync가 s.enh와 장비 칸에서 셈해 둠
      const maxHp = (NEWF ? C.hpBase[c] : C.classHp[c] + a.lv * C.classHpLv[c]) + st(0) * C.hpPerStr + sum('hp') + (qk === 'drunk' ? QB.drunkHp : 0) + spS('hp') + (set2 ? DB.setHp : 0) + (EB ? EB.hp : 0) + (a.keepHp || 0);   // 57절 몸-E: 몸에 남은 최대 체력
      const maxMp = (NEWF ? C.mpBase[c] : C.classMp[c] + a.lv * C.classMpLv[c]) + st(2) * C.mpPerMind + sum('mp') + (a.keepMp || 0);
      const atk = ((NEWF ? C.atkBase[c] + st(c) * C.atkPerCore[c] : C.classAtk[c] + a.lv * C.classAtkLv[c] + st(c)) + sum('atk') + (qk === 'hot' ? QB.hotAtk : 0) + spS('atk') + (set2 ? DB.setAtk : 0) + (EB ? EB.atk : 0) + (a.rareW ? a.rareW.atk || 0 : 0)) * (1 + (mealB || 0)) * (set3 ? 1 + DB.set3Atk : 1);
      let vs = null; if (set3) { vs = {}; for (const m in DGMON) if (DGMON[m] === DGI[SP.find(it => it.set === set3).key].dg) vs[m] = 1 + DB.set3Vs; }
      const K2 = Array.isArray(a.sk2) ? a.sk2.map(k => k.id) : null, k2 = id => !!(K2 && K2.includes(id));   /* 115절 가-1 (skill2,on 판만 · a.sk2가 있을 때만): 패시브는 싸움에 들어갈 때의 값에 곱함 */
      const maxHp2 = maxHp * (k2('w_p') ? SK2V('wHp', 1.2) : 1), maxMp2 = maxMp * (k2('m_p') ? SK2V('mMp', 1.3) : 1);
      if (K2) return Object.assign(unitBase(), { hp: maxHp2, maxHp: maxHp2, mp: maxMp2, maxMp: maxMp2, sk2: K2, heal: c === 3 ? (C.healBase + st(3) * C.healPerSpirit) * (k2('c_p') ? SK2V('cHeal', 1.3) : 1) : 0 });
      return unitBase();
      function unitBase() { return { a, core: c, row: POS[c], hp: maxHp, maxHp, mp: maxMp, maxMp, atk, def: sum('def') + spS('def'), mdef: 0, vs, rare: SP.some(it => it.rare),
        evade: 0, crit: st(1) * C.critPerDex, speed: 1 + st(4) * C.speedPerSkill, agi: st(1), skill: st(4), stat: [st(0), st(1), st(2), st(3), st(4)],   // stat: 일 칸 · 함정의 셈 (2026-11-27 바닥 5)
        pierce: !!(a.skills && a.skills.some(k => k && k.id === 'pierce')), heal: c === 3 ? C.healBase + st(3) * C.healPerSpirit : 0, pots: a.pots || 0, pots2: a.pots2 || 0, mpots: a.mpots || 0, potLine: C.potionHp[a.risk], down: false, used: 0, cover: qk === 'devoted' ? QB.devotedCover : 0 }; }
    }

    // 전투. units: unit() 배열, enemies: [{hp, atk, def, boss, name}], g: 의뢰 등급, R: 0~1 난수 함수(없으면 고정 씨앗), wantLog: 미니 뷰 기록
    // 기록(log): hit{by,to(적 순번),hp,c(치명타),k(스킬)} · hurt{to,hp} · heal{by,to,hp} · potion{to,hp} · down{to} · wave{n}. r = 라운드
    // 2026-11-27 바닥 공사 「짓는 차례」 1 (명세 ②-D): 한 번에 끝까지 돌던 것을 begin(상태 만들기) · step(한 라운드) · end(결과)로 나눔.
    //   규칙은 그대로. 상태(st)에는 함수도 모험가 객체도 넣지 않음 — 난수는 step에 넘기고, 아군은 .ally · .id로 가리킴.
    //   30라운드에서 물러나는 것(maxRounds)은 begin의 opt.maxRounds로만 켬 — fight(옛 길)는 켜고, 박자로 도는 새 원정은 끔(기한이 대신함 · 3-2).
    function begin(units, enemies, g, leaderRisk, opt) {
      opt = opt || {};
      const P = units.map((u, k) => { const o = Object.assign({}, u, { gauge: 0, ally: true, id: u.id != null ? u.id : (u.a ? u.a.id : undefined), k }); delete o.a; return o; });   // 2026-11-27 바닥 ①: 상태에는 모험가 객체를 넣지 않고 아이디만 (저장할 때 모험가가 두 번 적히지 않게). k = 넘겨받은 순번
      P.sort((x, y) => POS[x.core] - POS[y.core] || y.maxHp - x.maxHp);                 // 자동 배치: 맨 앞 → 맨 뒤
      const E = enemies.map((e, i) => ({ i, name: e.name, mon: e.mon, hp: e.hp, maxHp: e.hp, atk: e.atk, def: e.def || 0, boss: !!e.boss, gauge: 0, speed: e.speed || 1, crit: e.crit || 0, ...(opt.x && opt.x.sky2 && e.sky ? { sky: true } : {}) }));   /* 119절: sky2 판만 — 하늘 적은 끝까지 떠 있음 */   // 2026-11-27 바닥 5 (16-3): 몬스터의 빠르기 · 치명타 (옛 몬스터는 1 · 0)
      if (DB && DB.on && DB.rare && P.some(u => u.rare)) for (const u of P) if (!u._rp) { u.atk *= 1 + DB.rareParty; u._rp = 1; }   // 2026-11-20 레어 장신구: 같은 파티 전원 공격 + (방을 이어 가도 한 번만)
      const X = opt.x || null, normal = E.filter(e => !e.boss), bosses = E.filter(e => e.boss), gs = X && X.bar && X.bar.hp > 0 ? X.bar.limit : groupMax(g), waves = [];   /* 109절 2: 방어선의 싸움(opt.x)만 — 방책이 서 있으면 한 번에 limit마리 */   // 물결은 적의 순번(i)으로 적음 (저장할 수 있게)
      for (let k = 0; k < normal.length; k += gs) waves.push(normal.slice(k, k + gs).map(e => e.i));
      for (const b of bosses) waves.push([b.i]);
      return { P, E, waves, g, potHeal: C.potionHeal[opt.potG != null ? opt.potG : g], retreat: C.retreatHp[leaderRisk], maxRounds: opt.maxRounds || 0,
        totalMax: P.reduce((t, u) => t + u.maxHp, 0), round: 0, wi: 0, open: false, selfChecked: false, result: null, done: waves.length === 0, log: opt.log ? [] : null, ...(X ? { x: X } : {}) };   /* 109절: opt.x를 주지 않으면 상태의 모양도 지금 그대로 */
    }

    // 한 라운드. 물결이 바뀌는 일(새 물결 알림 · 물결을 다 잡은 뒤의 판정)도 여기서 함. 끝나면 st.done
    function step(st, R) {
      if (st.done) return st;
      const rnd = R || mulberry(20261111);
      const { P, E } = st, C_ = C;
      const W = st.waves[st.wi].map(i => E[i]);
      const push = e => { if (st.log) st.log.push(Object.assign({ r: st.round }, e)); };
      const vary = () => 1 + (rnd() * 2 - 1) * C_.dmgVar;
      const strike = (u, mult, tgt, k) => {                      // 한 번의 타격: (공격 × 배율 × 흔들림 [× 치명타]) − 방어, 0 미만이면 0
        if (st.x && st.x.ambush && !u._amb) { mult *= st.x.ambush; u._amb = 1; }   /* 109절 2: 숲 어귀 — 그 싸움에서 각자의 첫 공격 × ambush */
        if (u.sk2) { if (u.sk2.includes('a_p') && u._apW !== st.wi) { mult *= SK2V('aFirst', 1.2); u._apW = st.wi; } if (tgt.mark != null && st.round <= tgt.mark) mult *= SK2V('aMark', 1.25); }   /* 115절: 매복 사격(무리마다 첫 공격) · 표적 찍기가 걸린 적 */
        let d = u.atk * mult * vary() * ((u.vs && tgt.mon && u.vs[tgt.mon]) || 1), crit = 0;   // 2026-11-20 세트 3부위: 그 던전 몬스터 상대 ×
        if (rnd() < u.crit) { d *= C_.critMult; crit = 1; }
        const dealt = Math.max(0, d - (u.core === 2 || k === 'pierce' ? 0 : tgt.def)) * (u.dmgMul || 1); tgt.hp -= dealt;   /* 107절 1: 작은 침공의 유리한 직업 — 주는 피해 × (없으면 1) */    // 2026-11-27 바닥 5 (16-5): 마법사의 공격은 방어를 무시 · 62절 꿰뚫기도
        push({ t: 'hit', by: u.id, to: tgt.i, hp: Math.max(0, tgt.hp), c: crit, k, d: Math.round(dealt), mp: Math.round(u.mp) });
      };
      const front = list => list.find(e => e.hp > 0);
      const hitN = (x, t0, W) => {   // 119절 (sky2 판 · 방어선): 근접(전사 · 도적 — 뿌리 직업)의 일반 공격은 하늘 적에게 sky2.melee의 몫만 · 땅의 적이 있으면 그 적 · 몫이 0이고 땅이 없으면 닿지 않음(기록 한 줄)
        const K = st.x && st.x.sky2; if (!K || !t0.sky || (x.core !== 0 && x.core !== 4)) return strike(x, 1, t0, null);
        const gr = W.find(e => e.hp > 0 && !e.sky); if (gr) return strike(x, 1, gr, null);
        const m = K.melee || 0; if (m > 0) return strike(x, m, t0, null);
        push({ t: 'nohit', by: x.id, to: t0.i }); };
      const behind = (list, e) => { const k = list.indexOf(e); return list.slice(k + 1).find(x => x.hp > 0); };
      const alive = () => P.reduce((t, u) => t + (u.down ? 0 : u.hp), 0);
      const sk2Act = (x, W, t0) => {   // 115절 가-1: 나가는 법 — 쓸 까닭이 없는 때에는 굴리지 않음 · 마력이 모자라면 건너뜀
        const L = W.filter(e => e.hp > 0), act = x.sk2.filter(id => SK2T[id]).sort((p, q) => SK2_ORD[SK2T[p][0]] - SK2_ORD[SK2T[q][0]]), rate = SK2V('rate', 0.2);
        for (const id of act) { const [kd, mp] = SK2T[id];
          if (kd === 'A' && L.length < 2) continue;
          if (id === 'w_u' && L.every(e => e.taunt === x.id)) continue;
          if (id === 'm_u' && L.every(e => e.frost)) continue;
          if (id === 'a_u') { const e = L.slice().sort((p, q) => q.hp - p.hp)[0]; if (e.mark != null && e.mark >= st.round) continue; }   /* 115절: 도발과 같은 꼴 — 이미 걸려 있으면 굴리지 않음(서리 안개 · 표적 찍기 · 발 걸기) */
          if (id === 'r_u' && !L.some(e => !e.boss && !e.skip)) continue;
          if (x.mp < mp || !(rnd() < rate)) continue;
          x.mp -= mp;
          if (id === 'w_s' || id === 'a_s') { strike(x, 1, t0, id); const t1 = front(W); if (t1) strike(x, 1, t1, id); }
          else if (id === 'w_a') { for (const e of L) if (e.hp > 0) strike(x, SK2V('wSweep', 0.7), e, id); }
          else if (id === 'a_a') { for (const e of L.slice(0, 3)) if (e.hp > 0) strike(x, SK2V('aPierce', 0.8), e, id); }
          else if (id === 'm_s') strike(x, SK2V('mIce', 2), t0, id);
          else if (id === 'm_a') { for (const e of L) if (e.hp > 0) strike(x, 1.5, e, id); }
          else if (id === 'c_s') strike(x, SK2V('cJudge', 1.5), t0, id);
          else if (id === 'r_s') strike(x, 1.5, t0, id);
          else if (id === 'r_a') { for (const e of L) if (e.hp > 0) strike(x, SK2V('rStar', 0.6), e, id); }
          else if (id === 'w_u') { for (const e of L) e.taunt = x.id; push({ t: 'skill', by: x.id, k: id, mp: Math.round(x.mp) }); }
          else if (id === 'a_u') { const e = L.slice().sort((p, q) => q.hp - p.hp)[0]; e.mark = st.round + 1; push({ t: 'skill', by: x.id, k: id, to: e.i, mp: Math.round(x.mp) }); }
          else if (id === 'm_u') { for (const e of L) e.frost = true; push({ t: 'skill', by: x.id, k: id, mp: Math.round(x.mp) }); }
          else if (id === 'r_u') { const e = L.filter(z => !z.boss && !z.skip).sort((p, q) => q.hp - p.hp)[0]; e.skip = true; push({ t: 'skill', by: x.id, k: id, to: e.i, mp: Math.round(x.mp) }); }
          return true; }
        return false; };
      if (!st.open) { st.open = true; push({ t: 'wave', n: st.wi + 1 });   // 결정 42-36 · 42-40 (5-37): 몬스터의 공격 타이머는 내려앉은 뒤부터 — 무리의 k째(0부터)는 d_k = 0.12 × (k+1) + 0.42걸음 늦게 시작 · 첫 무리는 걷는 걸음에 이미 나왔으므로 − 1걸음(0 아래면 0) [임시]
        W.forEach((e, k) => { const d = Math.max(0, 0.12 * (k + 1) + 0.42 - (st.wi === 0 ? 1 : 0)); e.gauge = -100 * (e.speed || 1) * d; });
        { const gc = P.find(u => u.sk2 && !u.down && u.sk2.includes('c_a') && u.mp >= SK2V('cGuardMp', 15)); if (gc) { gc.mp -= SK2V('cGuardMp', 15); st.guardW = st.wi; push({ t: 'skill', by: gc.id, k: 'c_a', mp: Math.round(gc.mp) }); } } }   /* 115절: 수호의 기도 — 무리가 시작될 때 마력이 되면 한 사람이 한 번(겹치지 않음 · 확률 아님) */
      if (W.some(e => e.hp > 0)) {
        st.round++;
        const actors = [...P.filter(u => !u.down), ...W.filter(e => e.hp > 0)];
        const evs = [];   // 72절 · 41-26 · 명세 1-2 차-A ~ 차-C: 한 걸음 안에서 게이지가 100에 닿는 때가 이른 행동부터 · 같은 때면 모험가 먼저 · 그다음은 줄 차례 [임시]
        actors.forEach((x, ix) => { const sp = x.speed || 1, g0 = x.gauge; x.gauge += 100 * sp; const n = Math.max(0, Math.floor(x.gauge / 100)); x.gauge -= n * 100; for (let k = 1; k <= n; k++) evs.push({ x, ix, t: (100 * k - g0) / (100 * sp) }); });
        evs.sort((a, b) => (a.t - b.t) || ((b.x.ally ? 1 : 0) - (a.x.ally ? 1 : 0)) || (a.ix - b.ix));
        {
          for (const { x } of evs) {
            if (st.result) break;
            if (!W.some(e => e.hp > 0)) break;
            if (x.ally) {                                        // 아군 행동
              if (x.down) continue;
              { const need = x.core === 3 ? C_.healMp : skillMp(x.core); if (x.mpots > 0 && x.maxMp > 0 && x.mp < need) { x.mpots--; x.mp = Math.min(x.maxMp, x.mp + x.maxMp * st.potHeal); push({ t: 'mpotion', to: x.id, mp: Math.round(x.mp) }); } }   // 2026-12-01 56절 마-B: 마력 물약 (스킬 한 번의 값이 모자라면 · 행동은 그대로)
              const hurt = P.filter(p => (st.x && st.x.downRegen ? !p.fled : !p.down) && p.hp < p.maxHp * 0.5).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
              if (x.heal && hurt && x.mp >= C_.healMp) { x.mp -= C_.healMp; const before = hurt.hp; hurt.hp = Math.min(hurt.maxHp, hurt.hp + x.heal); push({ t: 'heal', by: x.id, to: hurt.id, hp: hurt.hp, d: Math.round(hurt.hp - before), mp: Math.round(x.mp) }); continue; }
              const t0 = front(W); if (!t0) break;
              if (x.sk2) { if (sk2Act(x, W, t0)) continue; if (x.pierce && x.mp >= PIERCE.mp && rnd() < extraRate()) { x.mp -= PIERCE.mp; strike(x, PIERCE.mult, t0, 'pierce'); } else hitN(x, t0, W); continue; }   /* 115절: 가진 능동 스킬을 보조 → 범위 → 단일로 하나씩 굴려 먼저 나온 하나 · 꿰뚫기의 책은 그대로 */
              const cost = skillMp(x.core);
              if (x.core !== 3 && x.mp >= cost && rnd() < skillRate()) {
                x.mp -= cost;
                if (x.core === 0 || x.core === 1) { strike(x, 1, t0, 'double'); const t1 = front(W); if (t1) strike(x, 1, t1, 'double'); }        // 더블 스윙 · 연사: 1배 두 번
                else if (x.core === 2) { for (const e of W) if (e.hp > 0) strike(x, 1.5, e, 'fire'); }                // 파이어볼: 앞에 나온 무리 전체 (2026-11-27 바닥 5 · 16-11)
                else strike(x, 1.5, t0, 'stab');                                                                                                    // 급소 찌르기: 1.5배 한 번
              } else if (x.pierce && x.mp >= PIERCE.mp && rnd() < extraRate()) { x.mp -= PIERCE.mp; strike(x, PIERCE.mult, t0, 'pierce'); }   // 62절 꿰-B · 꿰-C · 꿰-E: 직업 스킬이 먼저 · 가진 사람만 난수를 굴림
              else hitN(x, t0, W);   /* 119절: 끈 판은 strike(x, 1, t0, null) 그대로 */
            } else {                                             // 적 행동: 살아 있는 맨 앞 아군부터
              if (x.hp <= 0) continue;
              const live = P.filter(q => !q.down); if (!live.length) break;
              let tgt = live[0];
              if (x.skip) { x.skip = false; push({ t: 'skip', by: x.i }); continue; }   /* 115절: 발 걸기 — 그 적의 차례 한 번을 쉼 */
              const tau = x.taunt != null ? live.find(q => q.id === x.taunt) : null; if (x.taunt != null) x.taunt = null;   /* 115절: 도발 — 다음 공격 한 번의 표적(쓰러지지 않았으면) · 헌신보다 먼저 */
              if (tau) tgt = tau;
              else if (tgt.hp < tgt.maxHp * 0.3) { const cv = live.find(q => q !== tgt && q.cover && q.hp >= q.maxHp * q.cover); if (cv) { if (!cv.covered) push({ t: 'cover', by: cv.id, to: tgt.id }); cv.covered = (cv.covered || 0) + 1; tgt = cv; } }   // 2026-11-20 헌신: 위기(체력 30% 아래)의 동료 대신 맞음
              if (tgt.sk2 && tgt.sk2.includes('r_p') && rnd() < SK2V('rDodge', 0.15)) { if (st.log) push({ t: 'miss', to: tgt.id, by: x.i, k: 'r_p' }); x.frost = false; continue; }   /* 115절: 날랜 몸 — 15% 피함 */
              const vr = vary(), cr = !!(x.crit && rnd() < x.crit);   // 79절 (2026-12-03 유키 · 결정 42-30): 굴림의 차례(빠르기 → 치명타)와 횟수는 옛 줄 그대로 — 결과만 이름에 담음
              const dealt = Math.max(0, x.atk * vr * (cr ? C_.critMult : 1) * (x.frost ? SK2V('mFrost', 0.75) : 1) - tgt.def) * (tgt.dmgTaken || 1) * (st.guardW != null && st.guardW === st.wi ? SK2V('cGuard', 0.85) : 1); if (x.frost) x.frost = false;   /* 115절: 서리 안개(다음 공격 한 번 ×0.75) · 수호의 기도(그 무리 동안 ×0.85) — 끈 판은 둘 다 없음 */
              if (st.sure && (tgt.dodge || tgt.hp - dealt <= 0)) { tgt.dodge = true; if (st.log) push({ t: 'miss', to: tgt.id, by: x.i }); continue; }   // 2026-12-07 81절 · 결정 42-114: 꼭 해내는 리퀘스트(st.sure — 튜토리얼 · 들개 떼 우두머리)에서는 이 한 대로 쓰러질 때부터 그 사람에게 오는 공격을 모두 피함 (다른 싸움은 이 줄을 지나지 않음)
              tgt.hp -= dealt;   // 2026-11-27 바닥 5: 몬스터의 치명타(16-2 · 치명타가 있는 몬스터만 굴림) · 덧대기(받는 피해 ×)
              if (tgt.hp <= 0 && tgt.kit && tgt.kit.left > 0) {   // 결정 39-2 · 42-44 (5-38): 구급 주머니 — 쓰러지는 그 순간 다시 일어남(최대 체력의 20% · 윗급 40% [임시]) · 한 원정에 한 번 · 마력은 그대로
                tgt.kit.left--; tgt.kit.used++; tgt.hp = tgt.maxHp * (tgt.kit.up ? 0.4 : 0.2);
                if (st.log) push(cr ? { t: 'hurt', to: tgt.id, by: x.i, c: 1, hp: 0, d: Math.round(dealt) } : { t: 'hurt', to: tgt.id, by: x.i, hp: 0, d: Math.round(dealt) }); push({ t: 'revive', to: tgt.id, hp: Math.round(tgt.hp) });
                let gv = null; for (const q of P) if (q !== tgt && !q.down && (q.pots > 0 || q.pots2 > 0) && (!gv || q.pots + q.pots2 > gv.pots + gv.pots2)) gv = q;   // ㉥ 함께 간 동료 가운데 회복 물약을 가진 사람(쓰러지지 않은 · 여럿이면 가장 많이 가진 사람 · 같으면 줄의 앞 [임시])이 한 병을 건넴 → 곧바로 마심
                if (gv) { const up = gv.pots2 > 0; if (up) { gv.pots2--; gv.used2 = (gv.used2 || 0) + 1; } else { gv.pots--; gv.used++; } const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + tgt.maxHp * st.potHeal * (up ? gv.potUp || 1 : 1)); push(up ? { t: 'potion', to: tgt.id, by: gv.id, hp: tgt.hp, d: Math.round(tgt.hp - before), up: true } : { t: 'potion', to: tgt.id, by: gv.id, hp: tgt.hp, d: Math.round(tgt.hp - before) }); }   // 회복량은 스스로 마실 때의 법 그대로(윗급부터 · × 건넨 사람의 potUp)
                continue; }
              if (tgt.hp <= 0) { if (tgt.kit && tgt.kit.used) tgt.kit.again++; tgt.hp = 0; tgt.down = true; if (st.log) push(cr ? { t: 'hurt', to: tgt.id, by: x.i, c: 1, hp: 0, d: Math.round(dealt) } : { t: 'hurt', to: tgt.id, by: x.i, hp: 0, d: Math.round(dealt) }); push({ t: 'down', to: tgt.id }); continue; }   // 79절: by = 때린 몬스터의 자리(st.E · hit의 to와 같은 번호) · c = 치명타면 1 · 감싸 맞음이면 tgt가 이미 감싼 사람
              if (st.log) push(cr ? { t: 'hurt', to: tgt.id, by: x.i, c: 1, hp: tgt.hp, d: Math.round(dealt) } : { t: 'hurt', to: tgt.id, by: x.i, hp: tgt.hp, d: Math.round(dealt) });
              if (tgt.hp < tgt.maxHp * tgt.potLine && (tgt.pots > 0 || tgt.pots2 > 0)) { const up = tgt.pots2 > 0; if (up) { tgt.pots2--; tgt.used2 = (tgt.used2 || 0) + 1; } else { tgt.pots--; tgt.used++; } const before = tgt.hp; tgt.hp = Math.min(tgt.maxHp, tgt.hp + tgt.maxHp * st.potHeal * (up ? tgt.potUp || 1 : 1)); push(up ? { t: 'potion', to: tgt.id, hp: tgt.hp, d: Math.round(tgt.hp - before), up: true } : { t: 'potion', to: tgt.id, hp: tgt.hp, d: Math.round(tgt.hp - before) }); }   // 2026-12-03 5-26 윗-H: 윗급 물약(pots2)부터 · 회복 × potUp [임시] — 윗급이 0병이면 옛 줄 그대로
              if (tgt.flee && tgt.hp < tgt.maxHp * tgt.flee) { tgt.down = true; tgt.fled = 'coward'; push({ t: 'flee', to: tgt.id, why: 'coward' }); }   // 2026-11-20 겁쟁이: 「위험」 전투에서 체력이 낮으면 혼자 물러남 (쓰러짐과 달리 부상 없음)
            }
          }
        }
        if (st.x) xRound(st, push);   /* 109절 2: 방어선 — 누운 사람이 차오름 · 기다리는 적이 방책을 침 */
        let left = alive();
        if (!st.selfChecked && left < st.totalMax * (P.find(u => u.selfP)?.selfAt || 0)) { st.selfChecked = true; for (const u of P) if (u.selfP && !u.down && rnd() < u.selfP) { u.down = true; u.fled = 'selfish'; push({ t: 'flee', to: u.id, why: 'selfish' }); left -= u.hp; } }   // 2026-11-20 이기적: 파티가 기울면 혼자 후퇴 (전투당 1번 판정, 이기적이 있을 때만 난수)
        if (!P.some(u => !u.down)) st.result = 'wipe';
        else if (!W.some(e => e.hp > 0)) { /* 물결 끝 — 아래에서 */ }
        else if (!st.sure && left < st.totalMax * st.retreat) st.result = 'retreat';   // 81절: 꼭 해내는 리퀘스트(st.sure)는 물러나지 않음 — 「지지 않음」(42-114)
        else if (st.maxRounds && st.round >= st.maxRounds) st.result = 'retreat';
      }
      if (!st.result && !W.some(e => e.hp > 0)) {                 // 이 물결을 다 잡음 → 다음 물결 또는 승리
        st.wi++; st.open = false;
        if (st.wi >= st.waves.length) st.result = 'win';
        else if (alive() < st.totalMax * st.retreat) st.result = 'retreat';
      }
      if (st.result) st.done = true;
      return st;
    }

    function xRound(st, push) {   // 109절 2 [임시]: 방어선의 한 바퀴 끝 — ① 선이 버티는 동안 누운 사람은 최대 체력의 downRegen씩 차올라 reviveAt에서 일어남 ② 방책이 서 있는 동안 끼지 못한 적이 한 마리마다 hit씩 침 → 0이면 제한이 풀려 모두 싸움
      const X = st.x, P = st.P;
      if (X.downRegen && P.some(u => !u.down)) for (const u of P) if (u.down && !u.fled) { u.hp = Math.min(u.maxHp, u.hp + u.maxHp * X.downRegen); if (u.hp >= u.maxHp * (X.reviveAt || 0.4)) { u.down = false; u.rose = (u.rose || 0) + 1; push({ t: 'rise', to: u.id, hp: Math.round(u.hp) }); } }
      const B = X.bar; if (!B || B.hp <= 0) return;
      const wait = []; for (let k = st.wi + 1; k < st.waves.length; k++) for (const i of st.waves[k]) if (!st.E[i].boss && st.E[i].hp > 0) wait.push(i);
      if (!wait.length) return;
      B.hp = Math.max(0, B.hp - (B.hit || 2) * wait.length); push({ t: 'bar', hp: B.hp });
      if (B.hp > 0) return;
      const cur = st.waves[st.wi] || [], keep = st.waves.slice(0, st.wi), rest = st.waves.slice(st.wi + 1), boss = rest.filter(w => w.some(i => st.E[i].boss)), norm = rest.filter(w => !w.some(i => st.E[i].boss));
      st.waves = keep.concat([cur.concat(...norm)], boss); push({ t: 'barBroken' });
    }
    function fightX(units, enemies, g, R, wantLog, X) {   // 109절 2: 방어선 하나의 싸움 — 물러남 · 30바퀴 제한 없이 「모두 쓰러지거나 다 잡을 때까지」. X = { ambush, bar: { hp, limit, hit }, downRegen, reviveAt } (바뀐 방책의 내구는 X.bar.hp에 남음)
      const rnd = R || mulberry(20261111), st = begin(units, enemies, g, 2, { log: wantLog, maxRounds: 0, x: X, potG: 0 }); st.retreat = 0;   /* 197절 가 (1호-23 ㉠): 침공의 g는 한 번에 싸우는 적의 수라 물약의 등급은 따로 — F급(30%) */
      let guard = 0; while (!st.done && guard++ < 3000) step(st, rnd); if (!st.done) { st.result = 'stall'; st.done = true; }
      const r = end(st); for (const u of r.units) if (units[u.k]) u.a = units[u.k].a; return r;
    }

    // 결과 — 옛 fight가 돌려주던 모양 그대로
    function end(st) {
      const { P, E } = st;
      const enemyLeft = E.reduce((t, e) => t + Math.max(0, e.hp), 0) / Math.max(1, E.reduce((t, e) => t + e.maxHp, 0));
      return { win: st.result === 'win', result: st.result, rounds: st.round, units: P, hpFrac: P.reduce((t, u) => t + (u.down ? 0 : u.hp), 0) / st.totalMax, enemyLeft, foesLeft: E.map(e => Math.max(0, e.hp)), log: st.log };   // foesLeft: 적마다 남은 체력 (침공 재참전용, 2026-11-16)
    }

    // 옛 길: 한 번 부르면 끝까지 (30라운드에서 물러남). 리퀘스트 · 던전 · 침공 · 상단 호위와 지금의 게시판 의뢰가 씀
    function fight(units, enemies, g, R, leaderRisk, wantLog, potG) {
      const rnd = R || mulberry(20261111);
      const st = begin(units, enemies, g, leaderRisk, { log: wantLog, maxRounds: C.maxRounds, potG });
      while (!st.done) step(st, rnd);
      const r = end(st); for (const u of r.units) if (units[u.k]) u.a = units[u.k].a;   // 옛 길을 부르는 곳은 u.a를 읽으므로 돌려줄 때 다시 붙임
      return r;
    }

    // 출발 판단용 예상 성공 확률: 같은 조건으로 고정 씨앗 전투를 여러 번 돌려 이긴 비율을 구함 (같은 입력이면 항상 같은 값)
    function predict(units, enemies, g, leaderRisk) {
      const N = 30; let win = 0;
      for (let k = 0; k < N; k++) if (fight(units, enemies, g, mulberry(9100 + k * 131), leaderRisk, false).win) win++;
      return Math.max(0.02, Math.min(0.98, (win + 0.5) / (N + 1)));
    }

    // ---------- 버릇 (2026-11-20 야간 작업, docs/design/proposal_quirks_v1.md · data/quirks.csv · balance.csv quirk) ----------
    //   게임(game_core.js)과 시뮬레이터(sim_engine.js)가 같은 규칙을 쓰도록 여기 모음. 버릇이 없는 모험가 · rate 0이면 난수를 쓰지 않음
    //   원칙: 장점은 늘, 리스크는 가끔 · 보호 구간(safeWeeks 전)에는 리스크 없음 · 토박이(애착 homeAt 이상)는 리스크 × homeMul
    const QK = {
      list: QD,
      byKey: k => QD.find(q => q.key === k) || null,
      roll(R, a, Qc) {   // 새 모험가에게 버릇 1개 또는 null. 막는 성향(허세꾼 ↛ 무모, 겁쟁이 ↛ 신중)은 고르지 않음
        if (!Qc || !(Qc.rate > 0) || !QD.length) return null;
        if (R() >= Qc.rate) return null;
        const ok = QD.filter(q => !q.block || a[q.block[0]] !== q.block[1]);
        return ok.length ? ok[Math.floor(R() * ok.length)].key : null;
      },
      risk(Qc, a, week, p) { if (!Qc || !a || week < (Qc.safeWeeks || 0)) return 0; return p * (a.attach >= Qc.homeAt ? Qc.homeMul : 1); },
      rainy(seed, week) {   // 비 오는 달 (lobby_sky.js calendar 와 같은 식 — 그림과 규칙이 같은 달에 비) · 2026-11-23: 첫 달은 비 없음
        const h = n => { n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); return (n ^ (n >>> 15)) >>> 0; };
        const w = Math.max(0, week || 0), mAbs = Math.floor(w / 4), mo = (2 + mAbs) % 12 + 1;
        return mAbs > 0 && mo >= 3 && mo <= 8 && h(mAbs * 7919 + 13 + ((seed >>> 0) % 100003) * 131) % 100 < 20;
      },
      xpMul(Qc, a, rivalHere) { if (!Qc || !a || !a.quirk) return 1; return 1 + (a.quirk === 'selfish' ? Qc.selfishXp : 0) + (a.quirk === 'rival' && rivalHere ? Qc.rivalXp : 0); },
      // 전투 직전: 상황에 따른 장점 · 리스크를 유닛에 적용하고, 터진 일(로그용)과 후퇴 기준(leaderRisk)을 돌려줌
      //   ctx: { Qc, week, R, p(출발 승산), risk(대장 성향), ate(a)→bool, dish(먹을 요리가 있었나), bad(a,b)→서먹, pal(a,b)→단짝 }
      prep(units, ctx) {
        const Qc = ctx.Qc, ev = []; let risk = ctx.risk;
        if (!Qc || !units.some(u => u.a.quirk)) return { ev, risk };
        const A = units.map(u => u.a);
        for (const u of units) {
          const a = u.a, k = a.quirk; if (!k) continue;
          if (k === 'coward' && ctx.p < 0.4) u.flee = Qc.cowardFlee;   // 장점: 「위험」 전투에서만
          if (k === 'selfish' && !A.some(b => b !== a && ctx.pal && ctx.pal(a, b))) { u.selfP = QK.risk(Qc, a, ctx.week, Qc.selfishFlee); u.selfAt = Qc.selfishAt; }
          if (k === 'glutton' && ctx.dish && !ctx.ate(a) && ctx.R() < QK.risk(Qc, a, ctx.week, Qc.glutHunger)) { u.atk *= Qc.glutHungerMul; u.hp *= Qc.glutHungerMul; u.maxHp *= Qc.glutHungerMul; ev.push({ k: 'hunger', id: a.id }); }
          if (k === 'hot' && ctx.bad) { const b = A.find(x => x !== a && ctx.bad(a, x)); if (b && ctx.R() < QK.risk(Qc, a, ctx.week, Qc.hotFight)) { const ub = units.find(z => z.a === b); u.atk = Math.max(0, u.atk - Qc.hotFightAtk); ub.atk = Math.max(0, ub.atk - Qc.hotFightAtk); ev.push({ k: 'quarrel', id: a.id, with: b.id }); } }
          if (k === 'rival' && risk < 2 && A.some(b => b !== a && b.grade === a.grade) && ctx.R() < QK.risk(Qc, a, ctx.week, Qc.rivalRush)) { risk = Math.min(2, risk + 1); ev.push({ k: 'rush', id: a.id }); }
        }
        return { ev, risk };
      },
      injAdj(Qc, a, u, week) { if (!Qc || !a || !a.quirk) return 0; if (a.quirk === 'drunk') return -Qc.drunkInj; if (a.quirk === 'devoted' && u && u.covered && week >= (Qc.safeWeeks || 0)) return Qc.devotedInj; return 0; }
    };

    // ---------- 던전 (2026-11-20, docs/design/proposal_dungeon_v1.md) — 게임 · 시뮬레이터 공용 규칙 ----------
    const MONS = ((data && data.content && data.content.monsters) || []);
    const DG = {
      list: DGS, items: DGI,
      on: Dc => !!(Dc && Dc.on && Object.keys(DGS).length),
      foes(d, room, path, mul) {   // 방의 적 목록 (몬스터 표 · 던전 보스) × 배율
        const R = d.rooms[room] || {}, L = R[path] || R.base || R.safe || []; const out = [];
        for (const f of L) { const m = d.mobs[f.m] || MONS.find(x => x.id === f.m); if (!m) continue; for (let k = 0; k < f.n; k++) out.push({ name: m.name, mon: f.m, hp: m.hp * mul, atk: m.atk * mul, def: m.def || 0, boss: !!(d.mobs[f.m]) }); }
        return out;
      },
      chip: p => p >= 0.7 ? 0 : p >= 0.4 ? 1 : 2,   // 승산 칩 여유 · 팽팽 · 위험 (화면과 같은 기준)
      // 대장의 성향 · 버릇대로 고름 (사용자 결정: 안 고르면 성향대로): 무모 · 경쟁심 · 허세꾼 = 위험 / 계속, 신중 · 겁쟁이 = 안전 / 귀환, 보통 = 반반
      lean(lead, R) { if (lead.quirk === 'coward') return -1; if (lead.quirk === 'rival' || lead.quirk === 'bluff') return 1; return lead.risk === 2 ? 1 : lead.risk === 0 ? -1 : (R() < 0.5 ? 1 : -1); },
      path(lead, R, Dc) { return Dc.branch ? (DG.lean(lead, R) > 0 ? 'risky' : 'safe') : 'safe'; },
      // 원정 한 번: units(unit() 배열)을 방마다 이어 싸움 — 후퇴선에 닿으면 귀환 (전멸까지 안 감). choose(kind, ctx) 가 있으면 플레이어 선택(화면 단계), 없으면 성향대로
      run(d, units, lead, risk, R, Dc, opt) {
        opt = opt || {}; const keep = !!opt.cleared, rooms = []; let U = units, cleared3 = false, boss = false, last = null, risky = 0, mats = 0, rare = 0;
        const foeMul = p => (keep ? Dc.foeKeep : 1) * (p === 'risky' ? Dc.foeRisky : p === 'safe' ? Dc.foeSafe : 1);
        const order = ['1', '2', '3']; let curRisk = risk;
        for (let i = 0; i < order.length + 1; i++) {
          let room = order[i], path = 'base';
          if (i >= 3) {   // 방 3 뒤 「계속 / 귀환」
            if (!Dc.cont || !d.rooms['4']) break;
            const hp = U.reduce((t, u) => t + (u.down ? 0 : u.hp), 0) / Math.max(1, U.reduce((t, u) => t + u.maxHp, 0));
            let go = false;
            if (hp >= Dc.contHp) { go = opt.choose ? opt.choose('cont', { hp }) : DG.lean(lead, R) > 0; if (go === undefined) return { rooms, units: U, cleared3, boss, risky, mats, rare, last, pending: { kind: 'cont', hp: Math.round(hp * 100) } }; }   // 2026-11-21 화면 단계: 아직 안 고름 → 여기서 멈춤
            rooms.push({ ask: 'cont', go: !!go, hp: Math.round(hp * 100) }); if (!go) break;
            room = '4'; if (Dc.push) curRisk = Math.min(2, curRisk + 1);
          } else if (i > 0 && d.rooms[room] && (d.rooms[room].risky || d.rooms[room].safe)) {
            if (opt.choose && Dc.branch) { const c = opt.choose('path', { room }); if (c === undefined) return { rooms, units: U, cleared3, boss, risky, mats, rare, last, pending: { kind: 'path', room } }; path = c ? 'risky' : 'safe'; }
            else path = DG.path(lead, R, Dc);
            rooms.push({ ask: 'path', room, path }); if (path === 'risky') risky++;
          }
          const foes = DG.foes(d, room, path, foeMul(path)), r = DB && C ? fight(U, foes, d.g, R, curRisk, !!opt.log) : null; if (!r) break;
          last = { room, path, foes, r }; rooms.push({ room, path, result: r.result, log: r.log });
          U = r.units;
          if (r.result !== 'win') break;
          mats += Dc.matRoom + (path === 'risky' ? Dc.matRisky : 0) + (room === '4' ? Dc.matBoss : 0); if (R() < Dc.rareMat) rare++;
          if (room === '3') cleared3 = true; if (room === '4') boss = true;
        }
        return { rooms, units: U, cleared3, boss, risky, mats, rare, last };
      },
      odds(d, units, lead, risk, Dc, cleared, how) {   // 출발 승산 = 방 1~3을 안전한 길로 끝까지 갈 확률 (고정 씨앗 20번, 체력이 방 사이로 이어짐 — 한 번 싸움으로 보는 predict보다 정확)
        const N = 20, D2 = Object.assign({}, Dc, { cont: 0 }); let win = 0;
        for (let k = 0; k < N; k++) if (DG.run(d, units, lead, risk, mulberry(9300 + k * 137), D2, { cleared, choose: how === 'lean' ? null : () => how === 'risky' }).cleared3) win++;
        return Math.max(0.02, Math.min(0.98, (win + 0.5) / (N + 1)));
      },
      prog(Dc, p0, res) { if (!res.cleared3) return Dc.progFail; return (Dc.progOk[DG.chip(p0)] || 0) + Dc.progRisky * res.risky + (res.boss ? Dc.progBoss : 0); }
    };


    // ---------- 새 의뢰 (2026-11-27 바닥 공사 5 · 명세 ③-E · 결정 20-1 「고친 어림셈」) ----------
    // 몬스터 표(GAME_DATA.frames.monsters)의 한 줄 → 전투값. 모험가와 같은 식 (16-2): 체력 = hpBase + 힘 × hpPerStr · 공격력 = atkBase + 주력 × atkPerCore · 치명타 = 민첩 × critPerDex · 빠르기 = spdBase + 기교 × speedPerSkill
    function monUnit(m, key) {
      return { name: m.name, mon: key, hp: m.hpBase + m.st[0] * C.hpPerStr, atk: m.atkBase + m.st[m.core] * C.atkPerCore[m.core], def: m.def || 0,
        crit: m.st[1] * C.critPerDex, speed: m.spdBase + m.st[4] * C.speedPerSkill, boss: !!m.boss, flee: !!m.flee, dex: m.st[1] };
    }
    // 칸 하나의 무리들 → [[몬스터 키…]…]. 끝 무리는 우두머리가 대신할 수 있음 (c.boss) · 2026-12-03 70절 3-2: 한 무리의 마릿수는 칸의 n (없으면 몬스터의 pack — 옛 자료)
    function wavesOf(c, MON) { const out = []; for (let w = 0; w < c.waves; w++) out.push(c.boss && w === c.waves - 1 ? [c.boss] : Array(c.n != null ? c.n : ((MON[c.mon] || {}).pack || 1)).fill(c.mon)); return out; }
    // 달아나기까지의 박자 (16-6): fleeBase × (파티에서 가장 높은 기교나 민첩 ÷ 그 몬스터의 민첩)
    const fleeWin = (P, m, fleeBase) => m.flee && fleeBase ? fleeBase * Math.max(...P.map(u => Math.max(u.agi || 0, u.skill || 0))) / Math.max(1, m.dex) : 0;
    // 어림셈 — 굴리지 않고 평균값으로 한 번. P = unit() 배열(앞에서부터 맨 앞 → 뒤 · hp는 지금 값) · cells = 남은 칸 · o: { MON, worse, fleeBase, seenMon(k), seenTrap, base(lv) }
    //   고친 것 다섯 (도구의 표와 견줌 · tools/estimate_check.js): ① 무리 안에서 앞에서부터 하나씩 쓰러지고 게이지가 0에서 차므로 처음 한 대가 늦음 ② 치명타의 기댓값 ③ 파이어볼은 무리 전체
    //   ④ 달아나는 무리는 창에서 끊김 ⑤ 성직자는 50% 아래로 내려갈 때마다 한 번씩 · 그리고 ⑥ 한 마리를 잡는 타수를 올림으로 셈(남는 피해가 버려짐)
    //   모르는 몬스터(15-3)의 칸은 그 레벨의 「보통 몬스터」로, 모르는 함정(15-2)은 셈하지 않음
    // 74절 · D-12 = 1: 어림셈 = 고정 씨앗으로 두 번 돌리기 (begin · step을 그대로 부름 · 게임의 주사위 s.R을 쓰지 않음)
    //   씨앗은 종이(남은 칸)와 사람에서 뽑음 → 같은 판 · 같은 종이 · 같은 사람이면 늘 같은 어림 (저장 → 불러오기 뒤에도 같음)
    //   칸을 차례로: 싸움 칸은 진짜 원정(nqBeat)과 같이 무리 · 달아남 창(보스가 낀 무리는 달아나지 않음)을 돌리고 체력 · 마력 · 물약을 다음 칸에 넘김
    //   일 칸 · 함정은 걸음마다 능력치의 합만큼(올림) · 함정은 trapSteps 걸음 안에 못 풀면 모두 최대 체력의 30%
    //   돌려주는 모양은 예전 그대로 { beats, left, front, low, down } — 「보통」 = 두 번의 평균(쓰러짐은 두 번 다일 때) · 「나쁜 쪽」(o.worse) = 두 번 가운데 나쁜 것
    //   싸움에 지면(물러남 · 전멸) 그 판은 「쓰러짐」으로 셈(떠날지의 판단에서 실패와 같음)
    const EST_SEEDS = 2, EST_CAP = 120;   // 한 칸의 싸움이 이 걸음을 넘으면 진 것으로 [임시]
    const hashStr = str => { let h = 2166136261 >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
    const r1e = x => Math.round((x || 0) * 10) / 10;
    function estSeed(P, cells, o) {
      const ps = P.map(u => [u.id != null ? u.id : u.aid, u.core, r1e(u.hp), r1e(u.maxHp), r1e(u.atk), r1e(u.mp), u.pots || 0, u.pots2 || 0].join(',')).join(';');
      const cs = cells.map(c => c.done ? '-' : [c.k, c.mon, c.n, c.waves, c.boss, c.amt, c.stat].join(',')).join(';');
      return hashStr(ps + '|' + cs + '|' + (o.seenTrap === false ? 0 : 1) + '|' + (o.move || []).join(','));
    }
    function estRun(P, cells, o, R) {
      const MON = o.MON, TS = o.trapSteps != null ? o.trapSteps : 5;
      const hp = P.map(u => u.hp), mp = P.map(u => u.mp || 0), pots = P.map(u => u.pots || 0), pots2 = P.map(u => u.pots2 || 0), mpots = P.map(u => u.mpots || 0), dn = P.map(u => !!u.down || u.hp <= 0);
      let beats = 0, lostFight = false, ci = 0; const MV = o.move || [0, 0];   /* 75절 조-B: 칸에 들어서기 전의 이동 [첫 칸 · 다음 칸] */
      for (const c of cells) {
        if (c.done) continue;
        beats += ci++ === 0 ? (MV[0] || 0) : (MV[1] || 0);
        const live = P.map((u, k) => k).filter(k => !dn[k] && hp[k] > 0); if (!live.length) { lostFight = true; break; }
        if (c.k === 'M') {
          const unknown = o.seenMon && !o.seenMon(c.mon) && o.plain, cc = unknown ? { mon: o.plain, waves: c.waves, n: c.n } : c;
          const enemies = [], waves = [];
          for (const wv of wavesOf(cc, MON)) { const ids = []; for (const k of wv) { ids.push(enemies.length); enemies.push(monUnit(MON[k], k)); } waves.push(ids); }
          const U = live.map(k => Object.assign({}, P[k], { hp: hp[k], mp: mp[k], pots: pots[k], pots2: pots2[k], mpots: mpots[k], down: false, used: 0, id: k }));
          const st = begin(U, enemies, 0, P[0].risk != null ? P[0].risk : 1, {}); st.waves = waves; st.done = !waves.length;
          const win = fleeWin(U, monUnit(MON[cc.mon], cc.mon), o.fleeBase); let wi = -1, w0 = 0, n = 0;
          while (!st.done && n < EST_CAP) {
            if (st.wi !== wi) { wi = st.wi; w0 = st.round; }
            if (win && st.round - w0 >= win && st.waves[st.wi] && !st.waves[st.wi].some(i => st.E[i].boss)) for (const i of st.waves[st.wi]) if (st.E[i].hp > 0) st.E[i].hp = 0;
            step(st, R); n++;
          }
          beats += st.round;
          for (const u of st.P) { const k = u.id; hp[k] = u.down ? 0 : u.hp; mp[k] = u.mp; pots[k] = u.pots; pots2[k] = u.pots2 || 0; mpots[k] = u.mpots || 0; if (u.down) dn[k] = true; }
          if (st.result !== 'win') { lostFight = true; break; }
        } else if (c.k === 'W') { const sum = live.reduce((t, k) => t + (P[k].stat ? P[k].stat[c.stat] : 0), 0); beats += sum > 0 ? Math.ceil(c.amt / sum - 1e-9) : 999; }
        else if (c.k === 'T') { if (o.seenTrap === false) continue; const sum = live.reduce((t, k) => t + (P[k].stat ? P[k].stat[4] : 0), 0), n = sum > 0 ? Math.ceil(c.amt / sum - 1e-9) : 99;
          if (n > TS) { beats += TS; for (const k of live) { hp[k] = Math.max(0, hp[k] - P[k].maxHp * 0.3); if (hp[k] <= 0) dn[k] = true; } } else beats += n; }
      }
      const left = P.map((u, k) => Math.max(0, hp[k]) / u.maxHp);
      return { beats, left, down: lostFight || left.some(x => x <= 0) };
    }
    let estMemo = null;
    function estimate(P, cells, o) {
      o = o || {};
      let runs = estMemo && estMemo.P === P && estMemo.cells === cells && estMemo.MON === o.MON && estMemo.seen === (o.seenTrap === false) && estMemo.mv === String(o.move) ? estMemo.runs : null;   // 「보통」과 「나쁜 쪽」은 같은 두 번을 씀
      if (!runs) { const sd = estSeed(P, cells, o); runs = []; for (let i = 0; i < EST_SEEDS; i++) runs.push(estRun(P, cells, o, mulberry(sd + i * 977))); estMemo = { P, cells, MON: o.MON, seen: o.seenTrap === false, mv: String(o.move), runs }; }
      let beats, left, down;
      if (o.worse) { beats = Math.max(...runs.map(r => r.beats)); left = P.map((u, k) => Math.min(...runs.map(r => r.left[k]))); down = runs.some(r => r.down); }
      else { beats = runs.reduce((t, r) => t + r.beats, 0) / runs.length; left = P.map((u, k) => runs.reduce((t, r) => t + r.left[k], 0) / runs.length); down = runs.every(r => r.down); }
      return { beats, left, front: 1 - left[0], low: Math.min(...left), down };
    }
    // 살리기 규-3: 같은 어림셈을 n번 돌린 판 하나하나 (씨앗은 estimate와 같은 estSeed + i × 977 — 처음 두 판은 estimate의 두 판과 같음 · 게임의 주사위를 쓰지 않음 · estMemo도 건드리지 않음)
    function estimateRuns(P, cells, o, n, seed) { o = o || {}; const sd = seed != null ? seed : estSeed(P, cells, o), runs = [];   /* 규-3-1: seed를 주면 그 주사위로(얹기 전의 몸으로 만든 씨앗 — 앞뒤를 같은 주사위로 견줌) */ for (let i = 0; i < (n || EST_SEEDS); i++) runs.push(estRun(P, cells, o, mulberry(sd + i * 977))); return runs; }
    // ---------- 187절 침공의 새 규칙 (raid,rt [임시 이름] · 결정 42-546 ~ 42-571): 실시간 방어전 ----------
    //   0.1초 박자의 실시간 셈. 상태(b)와 난수(R)만 받음 — 봇 · 도구 · 화면이 같은 입력이면 같은 결과. 값은 모두 balance.csv의 rt,… [출발값]
    //   값의 출처: 묶음 04 · 06 → 06_demo.js(움직이는 시안의 셈) → 187절의 표. 시안의 「줄」(gy) 하나 = 길의 길이 ÷ 66 (시안은 83에서 나와 17에서 마을)
    /* 224절 (2026-12-31 · 42-640 · 42-701 ~ 42-703): 방향마다 제 맵 — 북 = 굽이 길(battlefield_rt) · 동 = 고리 길(battlefield_rt2) · 남 = 남쪽 길(battlefield_rt3) · 서 = 동을 좌우로 뒤집음(가로는 1920 − x). 차례는 북 · 동 · 남 · 서(RT_DIR)
       길의 가운데 줄 = 그림에서 모래길만 가려 양쪽 가장자리에서 가장 먼 곳을 이은 것(172절) · 36px마다 한 점. 고리 길은 교차로를 두 번 지나는 한 줄. 자리는 시안의 값에서 가장 가까운 길 위의 점
       2차: 방책까지 땅 위 280 ~ 305(궁수 350 · 마법사 305가 방책에 막힌 앞줄에 닿게) — 북 294 · 동 297 · 남 287 */
    const RT_MAPS = (() => {
      const N = { PT: [[599,25],[623,51],[651,73],[681,93],[711,113],[741,133],[771,154],[801,173],[832,191],[865,206],[898,220],[931,235],[963,251],[994,269],[1025,289],[1055,308],[1086,326],[1118,343],[1150,360],[1181,377],[1212,396],[1241,417],[1269,439],[1299,460],[1330,478],[1362,495],[1395,509],[1427,524],[1459,540],[1491,559],[1521,578],[1550,599],[1578,622],[1599,651],[1605,686],[1592,719],[1568,745],[1538,766],[1506,782],[1472,793],[1437,800],[1401,802],[1365,797],[1331,786],[1298,772],[1266,754],[1236,734],[1206,715],[1175,697],[1143,680],[1111,665],[1078,648],[1047,630],[1018,610],[989,588],[960,567],[929,549],[897,533],[864,518],[831,503],[799,486],[769,467],[738,448],[708,429],[676,411],[645,394],[612,379],[578,367],[543,360],[507,360],[471,366],[437,378],[405,394],[376,415],[352,441],[338,474],[346,509],[368,537],[396,560],[426,580],[457,597],[489,614],[521,631],[551,650],[581,670],[612,690],[643,708],[675,724],[707,741],[737,760],[767,780],[796,801],[826,821],[858,839],[890,854],[923,870],[954,886],[986,905],[1016,924],[1046,944],[1074,967],[1093,987]], SLOT: [[797, 316], [1140, 516], [1417, 678], [568, 501], [848, 666], [1115, 819], [422, 725]], LINE: [[1238, 413], [945, 558], [804, 809]], BAR: [1143, 688], WALL: [1083, 969], SKY: [[546, 7], [740, 722]] };
      const E = { PT: [[1912,205],[1881,223],[1850,241],[1818,259],[1787,277],[1757,296],[1728,317],[1698,337],[1665,353],[1632,367],[1601,384],[1570,403],[1538,420],[1506,437],[1475,455],[1445,474],[1414,493],[1383,511],[1352,529],[1321,548],[1290,566],[1260,585],[1228,603],[1196,619],[1165,636],[1134,655],[1103,674],[1071,691],[1039,707],[1010,728],[990,757],[1002,790],[1028,815],[1058,834],[1091,849],[1123,867],[1152,887],[1183,905],[1214,925],[1245,942],[1280,951],[1315,943],[1348,928],[1379,910],[1410,892],[1440,873],[1471,854],[1502,836],[1534,819],[1564,800],[1596,783],[1626,763],[1650,737],[1652,702],[1629,675],[1600,654],[1568,638],[1536,621],[1506,601],[1474,584],[1443,565],[1412,547],[1381,529],[1350,511],[1319,493],[1287,476],[1257,456],[1227,437],[1196,419],[1164,401],[1131,387],[1095,387],[1063,402],[1031,419],[1000,437],[969,455],[938,474],[908,494],[877,511],[844,527],[813,544],[781,561],[751,582],[722,602],[689,617],[656,631],[625,650],[596,671],[565,689],[534,707],[502,725],[470,740],[438,756],[406,774],[374,791],[342,807],[310,823],[280,840]], SLOT: [[1625, 518], [1039, 566], [1368, 666], [1276, 811], [988, 938], [1621, 913], [516, 569]], LINE: [[1548, 415], [1441, 872], [781, 561]], BAR: [1145, 882], WALL: [486, 732], SKY: [[1915, 120], [800, 500]] };
      const S = { PT: [[1085,1094],[1055,1077],[1024,1059],[994,1039],[963,1021],[934,1000],[907,975],[879,953],[848,935],[815,922],[781,908],[747,897],[714,884],[688,860],[663,833],[638,808],[609,786],[577,769],[545,753],[511,741],[477,731],[446,712],[417,691],[387,671],[357,651],[333,625],[319,592],[319,556],[336,524],[359,497],[391,481],[424,466],[458,454],[493,447],[529,441],[564,447],[598,459],[630,475],[659,497],[685,522],[712,545],[744,561],[777,575],[811,588],[843,603],[873,623],[901,646],[927,671],[955,693],[986,711],[1020,725],[1053,738],[1087,751],[1119,766],[1148,788],[1173,814],[1200,837],[1234,851],[1267,865],[1300,879],[1335,885],[1370,892],[1406,895],[1441,887],[1475,875],[1508,861],[1536,838],[1560,812],[1574,779],[1564,745],[1544,715],[1518,690],[1487,672],[1453,659],[1419,648],[1386,634],[1359,610],[1335,583],[1309,559],[1277,542],[1244,528],[1209,518],[1176,505],[1146,484],[1122,459],[1095,434],[1064,416],[1030,406],[997,391],[967,370],[938,350],[909,329],[881,306],[860,285]], SLOT: [[1124, 945], [786, 743], [510, 580], [1359, 760], [1075, 594], [809, 441], [1503, 536]], LINE: [[694, 865], [830, 597], [1292, 550]], BAR: [632, 476], WALL: [924, 340], SKY: [[1200, 1078], [1300, 570]] };
      const f = p => [1920 - p[0], p[1]], W = { PT: E.PT.map(f), SLOT: E.SLOT.map(f), LINE: E.LINE.map(f), BAR: f(E.BAR), WALL: f(E.WALL), SKY: E.SKY.map(f) };
      return [N, E, S, W]; })();
    const mkRT = (DEF, ROW0) => {
      /* 200절 (42-617 · 1호-25 ㉢): 길 · 자리 · 닿는 거리 = 싸움터 그림의 px(1920 × 1080 · 42-579). 162절의 구조도(800 × 450)는 더 쓰지 않음
         길과 자리의 값은 위의 RT_MAPS(224절) */
      const { PT, SLOT, LINE, BAR, WALL, SKY } = DEF;   // 건설 자리 일곱 · 방어선 셋 · 방책 · 방벽 · 하늘길
      const QV = 1.72, gd = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * QV);   // 거리 = 쿼터뷰의 땅 위 거리(세로를 1.72배로 늘려 잼) — 닿는 범위는 화면에서 가로 : 세로 = 1.72 : 1의 타원
      const TAB = [];   // 길 위의 거리 s(1px마다) → 자리
      { const D = [0]; for (let i = 1; i < PT.length; i++) D.push(D[i - 1] + Math.hypot(PT[i][0] - PT[i - 1][0], PT[i][1] - PT[i - 1][1])); const total = D[D.length - 1]; let k = 1;
        for (let s = 0; s <= Math.ceil(total); s++) { const q = Math.min(s, total); while (k < PT.length - 1 && q > D[k]) k++; const u = (q - D[k - 1]) / (D[k] - D[k - 1]), a = PT[k - 1], b = PT[k]; TAB.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
        TAB.total = total; }
      const LEN = TAB.total, ROW = ROW0 || LEN / 66 /* 224절: 적의 걸음 · 줄의 사이는 맵이 달라도 같은 px — 북쪽 길의 값(55)을 네 맵이 함께 씀 */, near = p => { let k = 0, d = 1e9; TAB.forEach((q, i) => { const e = Math.hypot(q[0] - p[0], q[1] - p[1]); if (e < d) { d = e; k = i; } }); return k; };
      const LS = LINE.map(near), BS = near(BAR), WS = near(WALL), at = s => TAB[Math.max(0, Math.min(TAB.length - 1, Math.round(s)))];
      const skyAt = u => [SKY[0][0] + (SKY[1][0] - SKY[0][0]) * u, SKY[0][1] + (SKY[1][1] - SKY[0][1]) * u], SKYROW = 56;   // 하늘길을 나는 때는 옮기기 전과 같음(56줄 ÷ 비행의 속도)
      const SLOTLINE = SLOT.map(p => { let k = 0, d = 1e9; LINE.forEach((q, i) => { const e = gd(q, p); if (e < d) { d = e; k = i; } }); return k; });   // 치유소: 땅 위 거리로 가장 가까운 방어선
      const skySlots = r => SLOT.map((p, i) => { for (let u = 0; u <= 1; u += 0.02) if (gd(skyAt(u), p) <= r) return i; return null; }).filter(i => i != null);   // 하늘길에 닿는 건설 자리(봇이 망루를 먼저 세울 곳)
      const reach = (p, r) => { const o = new Uint8Array(TAB.length); TAB.forEach((q, i) => { if (gd(q, p) <= r) o[i] = 1; }); return o; };
      const KIND = ['blade', 'arrow', 'magic', 'holy', 'blade'];   // 전사 · 궁수 · 마법사 · 성직자 · 도적의 공격의 종류
      const SUP = ['arrow', 'holy', 'mark', 'volley', 'cheer', 'aid', 'bar', 'wall'];   // 바. 지원 여덟
      // spec: { V(rt의 값), units: [{ id, L, …unit() }], waves: [{ foes: [{ mon, name, hp, atk, tr }], iv }], blds: [{ slot, id, lv }], bar, barMax, town, trapCut, ambush, crit … , pick(k, ofs) → 고른 지원 }
      function begin(spec) {
        const V = spec.V, b = { V, t: 0, wi: -1, phase: 'pre', timer: V.pre, q: [], foes: [], fid: 0, bar: spec.bar, barMax: spec.barMax, town: spec.town, broken: [null, null, null], mods: { arrow: 1, magic: 1, boss: 1 }, volley: 0, volleyOn: false, cheerOn: false, cheerNext: false, picks: [], done: false, win: false, stall: false, townHit: 0,
          st: { peak: 0, kills: [0, 0, 0], leak: [0, 0, 0], arrive: [0, 0, 0], dmg: { line: [0, 0, 0], tower: 0, mage: 0, trap: 0, volley: 0 }, heal: 0, downN: 0, downL: [0, 0, 0], pots: 0, potHp: 0, fixN: 0, bossT: [0, 0, 0], waveT: [], bldKill: 0, barT: null, brokenT: [null, null, null] } };
        b.units = spec.units.map(u => Object.assign({}, u, { mp0: u.mp, cd: 0.3, kind: KIND[u.core], first: true, fw: true }));
        b.blds = (spec.blds || []).map((x, i) => ({ slot: x.slot, id: x.id, lv: x.lv, cd: 0.5 + i * 0.3, r: V.range, p: SLOT[x.slot], line: SLOTLINE[x.slot], v: (x.id === 'heal' ? V.heal : V[x.id])[x.lv - 1] || 0 }));
        b.wall = !!spec.wall; b.waves = spec.waves; b.trapCut = spec.trapCut || 0; b.pick = spec.pick || null; b.prep = spec.prep || null; return b;
      }
      const posOf = f => f.fly && f.state === 'fly' ? skyAt(f.u) : f.fly ? SKY[1] : at(f.s);
      /* 203절 나 (42-632 · K-99 · K-102): 방책에 막힌 적(bar)과 방어선에서 싸우는 적(fight)이 그림에 서는 자리 — 화면(raidbattle.js)과 건물의 사거리가 이 식 하나를 함께 씀
         줄마다 넷 · 줄의 가운데(흩어짐은 그림만) · 우두머리는 혼자 선 자리. 적이 멈추는 자리(f.s)와 싸움의 셈 · 모험가의 닿는 범위는 그대로 f.s를 씀 */
      const FRONT = { per: 4, fight: 50, fightRow: 34, boss: 66, bar: 52, barRow: 32 };
      const seat = b => { const n = {}; for (const f of b.foes) { if (f.hp <= 0 || (f.state !== 'bar' && f.state !== 'fight')) continue; const k = f.state === 'bar' ? 'bar' : f.L + (f.fly ? 'f' : ''); f.vn = f.boss ? 0 : (n[k] = (n[k] || 0) + 1) - 1; } };   // 그 줄의 몇째인지
      const frontS = f => { const r = Math.floor((f.vn || 0) / FRONT.per); return f.state === 'bar' ? BS - FRONT.bar - FRONT.barRow * r : f.state === 'fight' ? LS[f.L] - (f.boss ? FRONT.boss : FRONT.fight + FRONT.fightRow * r) : f.s; };   // 길 위의 거리
      /* 226절 다 (K-110 · 42-704): 적이 그림에 서는 자리(발) — 화면과 건물이 이 자리 하나를 함께 씀. 길의 폭 안에서 흩어진 자리 · 줄의 옆자리까지. f.q = [앞 박자의 끝, 이 박자의 끝] — 화면은 그 사이를 이어 그리고, 건물은 지금 그려지는 앞의 것으로 잼(타원 안에 그려진 적만)
         나는 적은 그림자의 자리(그림은 46px 위) · 자리가 바뀌면(멈춤 · 줄이 당겨짐) 0.1초마다 남은 거리의 0.41배로 따라감 */
      const DD = [0]; for (let i = 1; i < PT.length; i++) DD.push(DD[i - 1] + Math.hypot(PT[i][0] - PT[i - 1][0], PT[i][1] - PT[i - 1][1]));
      function along(d) { d = Math.max(0, Math.min(LEN, d)); let k = Math.max(1, Math.min(DD.length - 1, Math.floor(d / 40))); while (k < DD.length - 1 && d > DD[k]) k++; while (k > 1 && d <= DD[k - 1]) k--; const a = PT[k - 1], b = PT[k], w = (d - DD[k - 1]) / (DD[k] - DD[k - 1]), a2 = PT[Math.max(0, k - 2)], b2 = PT[Math.min(PT.length - 1, k + 1)], tx = b2[0] - a2[0], ty = b2[1] - a2[1], n = Math.hypot(tx, ty) || 1; return [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, tx / n, ty / n]; }
      const off = (q, lat) => [q[0] - q[3] * lat, q[1] + q[2] * lat, q[2]], LAT = [-11, 11, -33, 33], LATB = [-15, 15, -45, 45], BK = ((p, q) => (q[0] - p[0]) * (q[1] - p[1]) > 0 ? 1 : -1)(at(BS - 30), at(BS + 30)) /* 방책 자리의 길의 기울기 — raidfield.js의 barK와 같은 식 */, wideOf = f => ((((f.id + 1) * 2654435761) % 4294967296) / 2147483648 - 1) * 32;
      function goal(b, f) {   // 이 순간에 서야 할 자리 [x, y, 길의 가로 방향]
        const W = f.boss ? 0 : wideOf(f);
        if (f.fly && f.state === 'fly') { const p = skyAt(Math.min(1, f.u)); return [p[0] + wideOf(f) * 0.9, p[1] + wideOf(f) * 0.3, 1]; }
        if (f.state === 'dive') return off(along(LS[2] + (LEN - LS[2]) * Math.min(1, (f.d || 0) / Math.max(1, WS - LS[2]))), wideOf(f));
        if (f.state === 'fight') return off(along(frontS(f) - (f.fly ? 14 : 0)), f.boss ? 0 : LAT[f.vn % 4]);
        if (f.state === 'bar') { const q = along(frontS(f)), c = f.boss ? 0 : LATB[f.vn % 4]; return [q[0] + 0.842 * c, q[1] - 0.539 * BK * c, q[2]]; }
        return off(along(f.s), W * (b.wall ? Math.max(0.15, Math.min(1, (WS - f.s) / 200)) : 1)); }
      function settle(b) {   // 한 박자의 끝: 그려지는 자리를 옮김
        seat(b); for (const f of b.foes) { if (f.hp <= 0 || f.state === 'gone') continue; const g = goal(b, f), key = f.state === 'move' || f.state === 'fly' || f.state === 'dive' ? f.state : f.state + f.L + ':' + (f.vn || 0);
          if (!f.q) f.q = [g, g]; else { const p = f.q[1], ex = f.gk === key ? p[0] - f.g[0] : p[0] - g[0], ey = f.gk === key ? p[1] - f.g[1] : p[1] - g[1]; f.q = [p, [g[0] + ex * 0.41, g[1] + ey * 0.41, g[2]]]; }
          f.g = g; f.gk = key; } }
      const posB = f => f.q ? f.q[1] : f.fly ? posOf(f) : at(frontS(f)), inB = (B, f) => !!f.q && gd(f.q[1], B.p) <= (B.r || 230);   // 건물이 재는 자리 = 지금 그려지는 자리
      const up = (b, L) => b.units.some(u => u.L === L && !u.down);
      const hold = (b, L) => b.units.reduce((t, u) => t + (u.L === L && !u.down ? b.V.block[u.core] : 0), 0);   // 가. 붙잡는 수
      const held = (b, L) => b.foes.reduce((t, f) => t + (f.state === 'fight' && f.L === L && !f.fly ? 1 : 0), 0);
      function hurt(b, f, base, kind, src, o) {   // 다. 특성 — 공격의 종류에 붙음(모험가 · 건물이 같음)
        if (f.hp <= 0) return; let d = base;
        if (f.half) d *= kind === 'blade' || kind === 'arrow' ? b.V.halfMul : kind === 'magic' || kind === 'holy' ? b.V.weakMul : 1;
        if (f.fly && kind === 'arrow') d *= b.V.weakMul;
        if (f.boss) d *= b.mods.boss;
        if (f.hard && kind !== 'magic' && kind !== 'trap' && !(o && o.pierce)) d = Math.max(1, d - f.def);
        const real = Math.min(f.hp, d); f.hp -= d; if (b.log && src !== 'trap') b.log.push({ t: 'hit', f: f.id, d: real, src, by: b.by, k: b.byK, c: b.byC, die: f.hp <= 0 });   /* 199절: 화면이 읽는 일 — log가 있을 때만(셈과 난수는 그대로) */
        if (typeof src === 'number') b.st.dmg.line[src] += real; else b.st.dmg[src] += real;
        if (f.hp <= 0) { if (f.boss && f.state === 'bar') b.st.bossOut = 'dead'; f.state = 'dead'; if (typeof src === 'number') b.st.kills[src]++; else b.st.bldKill++; if (f.boss) { b.st.bossBy = src; b.st.bossAt = f.fly ? 2 : f.L >= 0 ? f.L : (k => k < 0 ? 2 : k)([0, 1, 2].findIndex(L => !(f.pass || [])[L])); /* 210절 하 (V-60): 우두머리가 있던 곳의 선 — 걷는 중 · 방책 앞이면 아직 지나지 않은 첫 선 */ }   /* 199절 라: 우두머리를 쓰러뜨린 곳 */ if (b.log && src === 'trap') b.log.push({ t: 'hit', f: f.id, d: real, src, die: true }); }
      }
      function hurtU(b, u, v) { if (u.down) return; u.hp -= v; if (u.hp <= 0) { u.hp = 0; u.down = true; u.fell = true; b.st.downN++; b.st.downL[u.L]++; if (b.log) b.log.push({ t: 'down', u: u.id }); if (!up(b, u.L) && b.broken[u.L] == null) { b.broken[u.L] = b.wi; b.st.brokenT[u.L] = b.t; if (b.log) b.log.push({ t: 'broken', L: u.L }); } } }
      const near2 = (b, list, t0, pos) => { const P = pos || posOf, p = P(t0), r = b.V.areaRow * ROW; return list.filter(f => f.hp > 0 && (f === t0 || gd(P(f), p) <= r)); };
      function strike(b, u, mult, f, k, R) {   // 한 번의 타격: 지금 게임의 셈(공격 × 배율 × 흔들림 × 치명타) — 능력 · 장비 · 스킬 · 버릇은 내가 키운 모험가 그대로
        const V = b.V; if (u.first && u.L === 0 && V.ambush > 1) mult *= V.ambush; u.first = false;   /* 1차 숲 어귀의 지금 규칙: 무리마다 각자의 첫 공격 × ambush */
        if (u.sk2) { if (u.sk2.includes('a_p') && u.fw) mult *= SK2V('aFirst', 1.2); if (f.markT != null && b.t <= f.markT) mult *= SK2V('aMark', 1.25); } u.fw = false;
        let d = u.atk * mult * (1 + (R() * 2 - 1) * C.dmgVar); const cr = R() < u.crit; if (cr) d *= C.critMult; b.by = u.id; b.byK = k; b.byC = cr;
        d *= u.kind === 'arrow' ? b.mods.arrow : u.kind === 'magic' || u.kind === 'holy' ? b.mods.magic : 1;
        hurt(b, f, d, u.kind, u.L, k === 'pierce' ? { pierce: true } : null); b.by = b.byK = null; b.byC = false;
      }
      function act(b, u, live, R) {   // 모험가 한 사람의 한 번 — 하지 못하면 false
        const V = b.V, mates = b.units.filter(x => x.L === u.L);
        if (u.heal && u.mp >= C.healMp) { const h = mates.filter(x => x.hp < x.maxHp * 0.5).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0]; if (h) { u.mp -= C.healMp; const w = h.hp; h.hp = Math.min(h.maxHp, h.hp + u.heal); b.st.heal += h.hp - w; if (b.log) b.log.push({ t: 'heal', by: u.id, u: h.id, d: h.hp - w }); return true; } }
        const rg = V.reach[u.core], me = LINE[u.L];
        const pool = V.reach[u.core] === 0 ? live.filter(f => f.hp > 0 && f.state === 'fight' && f.L === u.L && !f.fly)   // 근접: 붙잡은 땅의 적만
          : live.filter(f => f.hp > 0 && (f.fly ? (f.state === 'fight' ? u.L === 2 || gd(SKY[1], me) <= rg : f.state === 'fly' && u.kind === 'arrow' && gd(posOf(f), me) <= rg) : f.s > 3 * ROW && gd(at(f.s), me) <= rg));   // 원거리: 200절 — 땅 위의 거리(둥근 범위) · 나는 중인 적은 화살만
        if (!pool.length) return false;
        const far = f => f.fly ? (f.state === 'fly' ? f.u * SKYROW * ROW : LS[2]) : f.s;
        if (u.kind === 'arrow') pool.sort((p, q) => (q.fly ? 1 : 0) - (p.fly ? 1 : 0) || far(q) - far(p)); else if (u.kind === 'blade') pool.sort((p, q) => (q.boss ? 1 : 0) - (p.boss ? 1 : 0) || p.hp - q.hp); else pool.sort((p, q) => (q.half ? 1 : 0) - (p.half ? 1 : 0) || far(q) - far(p));
        const t0 = pool[0], rate = SK2V('rate', 0.2), area = () => (V.reach[u.core] === 0 ? pool.filter(f => f.hp > 0) : near2(b, pool, t0)).slice(0, groupMax(6));   // 범위 스킬이 닿는 적: 겨눈 적의 둘레 · 지금처럼 한 번에 여섯까지
        const next = () => pool.find(f => f.hp > 0);
        if (u.sk2) {
          const ids = u.sk2.filter(id => SK2T[id]).sort((p, q) => SK2_ORD[SK2T[p][0]] - SK2_ORD[SK2T[q][0]]);
          for (const id of ids) { const [kd, mp] = SK2T[id], A = area(); if (kd === 'A' && A.length < 2) continue;
            if (id === 'w_u' && A.every(f => f.taunt === u.id)) continue; if (id === 'm_u' && A.every(f => f.frost)) continue;
            if (id === 'a_u') { const f = A.slice().sort((p, q) => q.hp - p.hp)[0]; if (f.markT != null && f.markT >= b.t) continue; }
            if (id === 'r_u' && !A.some(f => !f.boss && !f.skip)) continue;
            if (u.mp < mp || !(R() < rate)) continue; u.mp -= mp; if (b.log) b.log.push({ t: 'skill', by: u.id, k: id });
            const one = (m, f) => { if (f) strike(b, u, m, f, id, R); }, all = (m, L) => { for (const f of L) if (f.hp > 0) strike(b, u, m, f, id, R); };
            if (id === 'w_s' || id === 'a_s') { one(1, t0); one(1, next()); } else if (id === 'w_a') all(SK2V('wSweep', 0.7), A); else if (id === 'a_a') all(SK2V('aPierce', 0.8), A.slice(0, 3)); else if (id === 'm_s') one(SK2V('mIce', 2), t0); else if (id === 'm_a') all(1.5, A);
            else if (id === 'c_s') one(SK2V('cJudge', 1.5), t0); else if (id === 'r_s') one(1.5, t0); else if (id === 'r_a') all(SK2V('rStar', 0.6), A); else if (id === 'w_u') { for (const f of A) f.taunt = u.id; } else if (id === 'a_u') A.slice().sort((p, q) => q.hp - p.hp)[0].markT = b.t + 2;   /* 표적 찍기: 지금의 「다음 바퀴까지」 = 2초 */
            else if (id === 'm_u') { for (const f of A) f.frost = true; } else if (id === 'r_u') A.filter(f => !f.boss && !f.skip).sort((p, q) => q.hp - p.hp)[0].skip = true;
            return true; }
          if (u.pierce && u.mp >= PIERCE.mp && R() < extraRate()) { u.mp -= PIERCE.mp; strike(b, u, PIERCE.mult, t0, 'pierce', R); } else strike(b, u, 1, t0, null, R); return true; }
        const cost = skillMp(u.core);
        if (u.core !== 3 && u.mp >= cost && R() < skillRate()) { u.mp -= cost; if (u.core === 0 || u.core === 1) { strike(b, u, 1, t0, 'double', R); const f = next(); if (f) strike(b, u, 1, f, 'double', R); } else if (u.core === 2) { for (const f of area()) if (f.hp > 0) strike(b, u, 1.5, f, 'fire', R); } else strike(b, u, 1.5, t0, 'stab', R); }
        else if (u.pierce && u.mp >= PIERCE.mp && R() < extraRate()) { u.mp -= PIERCE.mp; strike(b, u, PIERCE.mult, t0, 'pierce', R); } else strike(b, u, 1, t0, null, R);
        return true;
      }
      function foeHit(b, f, R) {   // 적의 한 번: 살아 있는 전사를 먼저(시안의 65%) · 그 밖은 아무나 · 도발 · 헌신 · 날랜 몸 · 서리 · 수호의 기도는 지금 게임의 셈
        if (f.skip) { f.skip = false; return; } const live = b.units.filter(u => u.L === f.L && !u.down); if (!live.length) return;
        const tau = f.taunt != null ? live.find(u => u.id === f.taunt) : null; f.taunt = null; const tank = live.find(u => u.core === 0);
        let g = tau || (tank && R() < b.V.tank ? tank : live[Math.floor(R() * live.length)]);
        if (!tau && g.hp < g.maxHp * 0.3) { const cv = live.find(q => q !== g && q.cover && q.hp >= q.maxHp * q.cover); if (cv) g = cv; }
        if (g.sk2 && g.sk2.includes('r_p') && R() < SK2V('rDodge', 0.15)) { f.frost = false; if (b.log) b.log.push({ t: 'miss', u: g.id, f: f.id }); return; }
        const v = Math.max(0, f.atk * (1 + (R() * 2 - 1) * C.dmgVar) * (f.frost ? SK2V('mFrost', 0.75) : 1) - g.def) * (b.guard && b.guard[f.L] ? SK2V('cGuard', 0.85) : 1); f.frost = false; if (b.log) b.log.push({ t: 'hurt', u: g.id, f: f.id, d: v }); hurtU(b, g, v); sip(b, g);
      }
      function support(b, id) {   // 바. 고른 지원 하나
        const V = b.V; b.picks.push(id);
        if (id === 'arrow') b.mods.arrow *= 1 + V.supArrow; else if (id === 'holy') b.mods.magic *= 1 + V.supHoly; else if (id === 'mark') b.mods.boss *= 1 + V.supMark; else if (id === 'volley') b.volley = V.supVolley; else if (id === 'cheer') b.cheerNext = true;
        else if (id === 'aid') { for (const u of b.units) if (!u.down) u.hp = Math.min(u.maxHp, u.hp + u.maxHp * V.supAid); } else if (id === 'bar') { if (b.broken[1] == null) b.bar = b.barMax; } else if (id === 'wall') b.town += V.supWall;
      }
      function sip(b, u) {   // 194절 나: 물약 — 지금의 싸움과 같은 법(맞은 뒤 체력이 그 사람의 사용선 아래면 한 병 · 최대 체력의 몫만큼 · 쓰러지면 마시지 못함)
        if (u.down || !(u.pots > 0) || !(u.hp < u.maxHp * u.potLine)) return; u.pots--; u.usedP = (u.usedP || 0) + 1; b.st.pots++; const w = u.hp; u.hp = Math.min(u.maxHp, u.hp + u.maxHp * (b.V.potHeal != null ? b.V.potHeal : C.potionHeal[0])); b.st.potHp += u.hp - w; if (b.log) b.log.push({ t: 'potion', u: u.id, d: u.hp - w }); }
      const resume = b => { if (b.phase === 'hold') { b.phase = 'rest'; b.timer = 0; } };   // 194절 나: 정비를 마치면 다음 무리
      function step(b, R) {
        const V = b.V, dt = V.step; if (b.done || b.phase === 'hold') return; b.t += dt; let i;
        if (b.phase !== 'wave') { b.timer -= dt;
          if (b.timer <= 1e-9) { b.wi++; const W = b.waves[b.wi]; W.foes.forEach((e, k) => b.q.push({ at: b.t + 0.3 + k * W.iv, e })); b.phase = 'wave'; b.w0 = b.t; b.cheerOn = b.cheerNext; b.cheerNext = false; b.volleyOn = b.volley > 0; b.guard = [false, false, false];
            for (const u of b.units) { u.first = true; u.fw = true; u.mp = u.mp0; }   /* MP는 무리마다 처음 값(지금의 셈과 같음) */
            for (let L = 0; L < 3; L++) { const c = b.units.find(u => u.L === L && !u.down && u.sk2 && u.sk2.includes('c_a') && u.mp >= SK2V('cGuardMp', 15)); if (c) { c.mp -= SK2V('cGuardMp', 15); b.guard[L] = true; } } }
        } else {
          while (b.q.length && b.q[0].at <= b.t) { const e = b.q.shift().e; b.foes.push(Object.assign({}, e, { id: b.fid++, maxHp: e.hp, s: 0, u: 0, L: -1, state: e.fly ? 'fly' : 'move', cd: e.cd0 * R(), pass: [false, false, false], fightT: 0, bar: false, trapped: false })); }
          if (b.foes.length > b.st.peak) b.st.peak = b.foes.length;   /* 196절 라: 한 화면에 함께 선 적의 가장 많은 수 */
          if (!b.q.length && !b.foes.length) { b.st.waveT.push(b.t - b.w0);
            if (b.wi === b.waves.length - 1) { b.done = true; b.win = true; return; }
            b.phase = V.prep ? 'hold' : 'rest'; b.timer = V.prep ? 0 : V.rest; b.cheerOn = false;   /* 194절 나: 정비로 멈춤(시계도 섬) — 4.4초 쉬던 것을 대신함 */
            for (const u of b.units) { if (b.broken[u.L] != null) continue; if (u.down) { u.down = false; u.hp = u.maxHp * V.rise; } else u.hp = Math.min(u.maxHp, u.hp + u.maxHp * V.restHeal); }   /* 무리 사이: 뚫리지 않은 선만 (지금의 정비와 시안이 같음) */
            if (b.pick) support(b, b.pick(b));   /* 194절 가: 지원 — rt,sup 0이면 pick이 없음 */
            if (V.prep) { if (b.prep) { b.prep(b); resume(b); } return; } } }
        seat(b); const slowOf = f => b.blds.some(B => B.id === 'trap' && !f.fly && inB(B, f));
        const FR = V.barFront > 0 ? V.barFront : Infinity;   /* 214절 가 (42-675): 방책은 앞줄(맨 앞 네 자리)만 침 — vn은 seat가 바퀴마다 다시 매기므로 앞이 쓰러지면 뒤가 올라옴 · 우두머리는 줄과 따로 맨 앞(vn 0) */
        let wait = 0; for (const f of b.foes) if (f.state === 'bar') wait++;
        if (b.bar > 0 && b.st.barT == null && b.foes.some(f => f.state === 'bar' && !f.boss && f.hp > 0)) b.st.barHitT = (b.st.barHitT || 0) + dt;   /* 재는 값: 졸개가 방책을 친 때 */
        for (i = 0; i < b.foes.length; i++) { const f = b.foes[i]; if (f.hp <= 0) continue;
          if (!f.fly && b.blds.length) { let dps = 0; for (const B of b.blds) if (B.id === 'trap' && inB(B, f)) dps += B.v; if (dps) { hurt(b, f, dps * dt, 'trap', 'trap'); if (f.hp <= 0) continue; } }
          const sp = f.sp * ROW * dt * (b.blds.length && slowOf(f) ? 1 - V.trapSlow : 1);
          if (f.state === 'fly') { f.u += sp / (SKYROW * ROW); if (f.u >= 1) { f.u = 1; b.st.arrive[2]++; b.st.flyIn = (b.st.flyIn || 0) + 1; if (up(b, 2)) { f.state = 'fight'; f.L = 2; } else { f.state = 'dive'; b.st.leak[2]++; f.d = 0; } } }
          else if (f.state === 'dive') { f.d += sp; if (f.d >= WS - LS[2]) { b.town -= V.townHit; b.townHit += V.townHit; f.state = 'gone'; if (b.log) b.log.push({ t: 'town', d: V.townHit }); } }
          else if (f.state === 'bar') { if (f.boss) b.st.bossBar = (b.st.bossBar || 0) + dt; if ((f.vn || 0) < FR) b.bar -= V.barHit * dt; if (b.bar <= 0) { b.bar = 0; if (b.log && b.st.barT == null) b.log.push({ t: 'bar' }); if (b.st.barT == null) { b.st.barT = b.t; b.st.barBy = f.boss ? 'boss' : 'mob'; } }
            if (b.bar <= 0 || !up(b, 1) || held(b, 1) + 1 <= Math.min(V.barPass, hold(b, 1))) { if (f.boss) b.st.bossOut = b.bar <= 0 ? 'break' : 'fall'; f.state = 'move'; f.bar = true; wait--; } }
          else if (f.state === 'fight') {
            if (!up(b, f.L)) { b.st.leak[f.L]++; f.pass[f.L] = true; if (f.fly) { f.state = 'dive'; f.d = 0; } else f.state = 'move'; f.L = -1; continue; }
            if (f.boss) { b.st.bossT[f.L] += dt; if (f.L < 2 && V.bossT > 0 /* 212절 (42-669 · VN-66): 0 = 밀고 지나가지 않음 — 그 선의 사람이 모두 쓰러질 때까지 싸움 */) { f.fightT += dt; if (f.fightT > V.bossT) { b.st.leak[f.L]++; f.pass[f.L] = true; f.state = 'move'; f.L = -1; f.fightT = 0; continue; } } }
            f.cd -= dt; if (f.cd <= 0) { f.cd = f.cd0; foeHit(b, f, R); } }
          else {   // move
            f.s += sp;
            if (b.trapCut && !f.trapped && f.s >= LS[0] - 2.3 * ROW) { f.trapped = true; f.hp *= 1 - b.trapCut; }   /* 대비 의뢰 「함정 깔기」의 지금 규칙: 1차에 닿은 땅의 적 */
            if (b.bar > 0 && !f.bar && f.s >= BS && up(b, 1)) {   // 마. 돌 방책: 부서지기 전에는 지나가지 못함(묶음 04 5절) · 우두머리도 방책 앞에서 방책을 침(212절 · 42-670 — rt,bossT가 0보다 크면 앞의 규칙대로 밀고 지나감) · barPass > 0이면 시안의 셈(그만큼은 지나가 2차에서 싸움)
              if ((f.boss && V.bossT > 0) || (wait === 0 && held(b, 1) + 1 <= Math.min(V.barPass, hold(b, 1)))) f.bar = true; else { f.state = 'bar'; f.s = BS - Math.floor(wait / 4) * 1.8 * ROW; wait++; continue; } }
            if (b.bar > 0 && !f.bar && f.s >= BS && !up(b, 1)) { b.bar = 0; if (b.st.barT == null) { b.st.barT = b.t; b.st.barBy = 'fall'; } }   /* 122절: 2차에 설 사람이 없으면 방책도 무너짐 */
            for (let L = 0; L < 3; L++) { if (f.pass[L]) continue; const stop = LS[L] - 2.3 * ROW, e = held(b, L);
              if (f.s >= stop - Math.floor(e / 4) * 1.5 * ROW) { if (!f['a' + L]) { f['a' + L] = true; b.st.arrive[L]++; }
                if (up(b, L) && (f.boss || e + 1 <= hold(b, L))) { f.state = 'fight'; f.L = L; f.fightT = 0; } else if (f.s >= stop) { f.pass[L] = true; b.st.leak[L]++; } }
              break; }
            if (b.volleyOn && f.s >= LS[2] - 2.3 * ROW && f.state !== 'gone') b.volleyGo = true;
            if (f.state === 'move' && f.s >= WS) { const h = f.boss ? V.townBoss : V.townHit; b.town -= h; b.townHit += h; f.state = 'gone'; if (b.log) b.log.push({ t: 'town', d: h }); } }
          if (b.volleyOn && f.fly && f.u >= 1) b.volleyGo = true; }
        if (b.volleyGo) { b.volleyGo = false; b.volleyOn = false; for (const f of b.foes) if (f.hp > 0) hurt(b, f, b.volley, 'volley', 'volley'); b.volley = 0; }   // 일제 사격: 다음 무리가 3차 앞에 닿으면 그 무리 모두에게
        for (const u of b.units) { if (!u.down) continue; if (b.broken[u.L] != null) continue; u.hp = Math.min(u.maxHp, u.hp + u.maxHp * V.downRegen * dt); if (u.hp >= u.maxHp * V.rise) { u.down = false; if (b.log) b.log.push({ t: 'rise', u: u.id }); } }   /* 지금 규칙: 선이 버티는 동안 누운 사람이 차오름 — 한 바퀴 = 1초 */
        const live = b.foes.filter(f => f.hp > 0 && f.state !== 'gone');
        for (const u of b.units) { if (u.down) continue; u.cd -= dt * u.speed * (b.cheerOn ? 1 + V.supCheer : 1); if (u.cd > 0) continue; u.cd = act(b, u, live, R) ? V.cd[u.core] : 0.15; }
        seat(b); for (const B of b.blds) {
          if (B.id === 'heal') { for (const u of b.units) if (u.L === B.line && !u.down) { const w = u.hp; u.hp = Math.min(u.maxHp, u.hp + u.maxHp * B.v * dt); b.st.heal += u.hp - w; } continue; }
          if (B.id === 'trap') continue; B.cd -= dt; if (B.cd > 0) continue;
          const pool = live.filter(f => f.hp > 0 && f.state !== 'dive' && (f.fly || f.s > 0) && inB(B, f)); if (!pool.length) { B.cd = 0.15; continue; }
          const far = f => f.fly ? (f.state === 'fly' ? f.u * SKYROW * ROW : LS[2]) : f.s;
          if (B.id === 'tower') { pool.sort((p, q) => (q.fly ? 1 : 0) - (p.fly ? 1 : 0) || far(q) - far(p)); B.cd = V.towerCd; if (b.log) b.log.push({ t: 'shot', B: B.slot, id: 'tower', f: pool[0].id }); hurt(b, pool[0], B.v * b.mods.arrow, 'arrow', 'tower'); }
          else { pool.sort((p, q) => (q.half ? 1 : 0) - (p.half ? 1 : 0) || far(q) - far(p)); B.cd = V.mageCd; if (b.log) b.log.push({ t: 'shot', B: B.slot, id: 'mage', f: pool[0].id }); for (const f of near2(b, live, pool[0], posB)) hurt(b, f, B.v * b.mods.magic, 'magic', 'mage'); } }
        b.foes = b.foes.filter(f => f.hp > 0 && f.state !== 'gone'); if (b.blds.length || b.log) settle(b);
        if (b.town <= 0) { b.town = 0; b.done = true; b.win = false; } else if (b.t > V.maxT) { b.done = true; b.win = false; b.stall = true; }
      }
      function run(spec, R) { const b = begin(spec); let n = 0; while (!b.done && n++ < 20000) step(b, R); return b; }
      return { begin, step, run, resume, support, SUP, map: { len: LEN, row: ROW, line: LS, bar: BS, wall: WS, slots: SLOT, skySlots, slotLine: SLOTLINE, at, reach, PT, SKY, linePt: LINE, barPt: BAR, wallPt: WALL, QV, gd, seat, frontS, inB, FRONT } };
    };
    const RT = (() => {   // 224절: 맵 넷의 셈 — spec.map(북 0 · 동 1 · 남 2 · 서 3)으로 고르고, 싸움(b.mi)이 끝까지 제 맵의 셈을 씀
      const A = []; RT_MAPS.forEach((D, i) => A.push(mkRT(D, i ? A[0].map.row : 0)));
      return { begin: spec => { const mi = spec.map || 0, b = A[mi].begin(spec); b.mi = mi; return b; }, step: (b, R) => A[b.mi].step(b, R), run: (spec, R) => { const mi = spec.map || 0, b = A[mi].begin(spec); b.mi = mi; let n = 0; while (!b.done && n++ < 20000) A[mi].step(b, R); return b; }, resume: A[0].resume, support: A[0].support, SUP: A[0].SUP, maps: A.map(x => x.map), map: A[0].map }; })();
    return { ok: !!C, C, unit, fight, RT, fightX, begin, step, end, predict, gear, defaultGear, WEAPON, ARMOR, ACC, QK, DG, monUnit, wavesOf, fleeWin, estimate, estimateRuns, estSeed };
  }

  const api = { make, defaultGear, WEAPON, ARMOR, ACC };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.GuildCombat = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
