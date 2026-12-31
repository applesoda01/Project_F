/* 이세계 모험가 길드 — 프로토타입 게임 규칙 (M1: 코어 루프)
   화면과 분리된 순수 로직. 유니티 이식 시 이 파일을 C#으로 옮긴다.
   수치는 밸런스 시뮬레이터(GuildSim.defaults)와 같은 값을 쓴다. */
(function (root) {
  'use strict';
  const GR = ['F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const STATS = ['힘', '민첩', '지력', '정신', '기교'];
  const CLASS1 = ['전사', '궁수', '마법사', '성직자', '도적'];
  const GD = root.GAME_DATA || {};                      // data/*.csv 에서 만든 데이터 (data_gen.js)
  // 소재 편집기의 기본 의뢰 35칸 (data/collegium_data.json). 이름·소요 주·보상·기준치·명성·신뢰도·요구 능력치를 덮어씀. 없으면 balance 값
  // 칸(유형_등급)마다 후보 목록. 기본 의뢰가 맨 앞, 칸에 추가한 퀘스트가 뒤. 후보가 2개 이상일 때만 무작위로 고름(난수 1회 추가)
  const STATS_ = ['힘', '민첩', '지력', '정신', '기교'];
  const DISH_FX = (e => { const m = /\+\s*(\d+(?:\.\d+)?)%?/.exec(e || ''); if (!m) return { stats: [], pct: 0, val: 0 }; const part = (e || '').slice(0, m.index); return { stats: part.includes('모든 능력치') ? [0, 1, 2, 3, 4] : STATS_.map((n, i) => part.includes(n) ? i : -1).filter(i => i >= 0), pct: +m[1] / 100, val: +m[1] }; });   // '힘·기교 +3' → {stats:[0,4], val:3, pct:0.03} (요리별 능력치 효과 · 2026-11-19 버프: 능력치 +val, 예전 방식은 +pct)
  const QBYID = {}, MAT = {}; if (GD.content) { for (const t of GD.content.quests) QBYID[t.id] = t; for (const m of GD.content.materials) MAT[m.id] = m; }
  // 요리: meals.csv의 메뉴(등급·순서) + 편집기 요리 아이템의 레시피(이름으로 연결)
  const DISH = (GD.meals || []).map(m => { const it = GD.content && GD.content.items.find(i => i.kind === 'food' && i.name === m.name); return Object.assign({ name: m.name, serv: m.serv || 2, tier: m.tier || 1, g: GR.indexOf(m.grade), mats: it ? (it.recipe || []).map(r => r.m) : [], icon: it ? it.icon : '', effect: (it && it.desc) || m.effect || '' }, DISH_FX((it && it.desc) || m.effect)); })   // 효과 원본 = 소재 편집기 요리 '효과'(desc), 비면 meals.csv.filter(d => d.mats.length);
  if (GD.dungeons) for (const k in GD.dungeons) { const dd = GD.dungeons[k].dish; if (dd) DISH.push(Object.assign({ name: dd.name, g: dd.g, mats: dd.recipe.map(r => r.m), icon: dd.icon, effect: '모든 능력치 +3', dungeon: k }, DISH_FX('모든 능력치 +3'))); }   // 2026-11-20 던전 요리: 던전 클리어로만 배움 (조리대 · 소문 힌트 · 리퀘스트 보상에서 제외)
  const TPL = {}; if (GD.content) for (const t of GD.content.quests) if ((t.board || t.core) && t.type >= 0) { const k = t.type + '_' + GR.indexOf(t.grade); (TPL[k] = TPL[k] || [])[t.core ? 'unshift' : 'push'](t); }
  // 전투 계산 (combat.js, docs/design/quest_combat.md). 적이 있는 의뢰는 전투로 성패를 정함. combat.js 가 없으면 예전 판정
  const CL = root.GuildCombat || (typeof require === 'function' ? (() => { try { return require('./combat.js'); } catch (e) { return null; } })() : null);
  const CB = CL ? CL.make(GD) : null, COMBAT = !!(CB && CB.ok);
  const QTYPE = GD.questTypes || ['토벌', '사냥·채집', '조사', '호위·구호', '탐사'];
  const RISK = ['신중', '보통', '무모'], SPEND = ['절약', '보통', '낭비'], SOCIAL = ['독불장군', '보통', '사교적'];
  const WPM = 4, WPY = 48;
  const NAMES = GD.names || ['아론', '벨라', '카스', '다리아', '에단', '피오나', '가빈', '헤라', '이반', '줄리아', '켄트', '루나', '마커스', '니나', '오웬', '페넬로페', '퀸', '로사', '세스', '타냐',
    '울릭', '베라', '웨스', '자라', '알마', '브루노', '클라라', '데인', '엘사', '펠릭', '그레타', '호레이스', '이리스', '잭', '카야', '레오', '미라벨', '네드', '올가', '피터',
    '리타', '사일러스', '테오', '우나', '빅터', '윌라', '엘런', '노아', '아이다', '벤', '실비아', '조엘', '헬가', '라이언', '소피', '토빈', '마야', '다넬', '에이미', '고든'];

  function attachRng(s) { s.R = function () { s.rngState = (s.rngState + 0x6D2B79F5) >>> 0; let t = s.rngState; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return s; }
  const SAVE_VER = 7;   // 2026-11-27 바닥 ① (①-I): 박자로 도는 판. 옛 판(주 단위)의 저장은 불러오지 않음 · 2026-12-01 넘김 글 42절: 7 = 돈의 눈금 1/10 뒤 — 6(옛 눈금)의 저장도 불러오지 않음 (옮겨 주는 코드는 없음)
  function serialize(s) { const o = Object.assign({}, s); delete o.R; return JSON.stringify(o); }
  function deserialize(str) { const o = JSON.parse(str); if (o.saveVer !== SAVE_VER) { const e = new Error('이 판에서는 열 수 없습니다'); e.oldSave = true; e.saveVer = o.saveVer; throw e; } return migrate(attachRng(o)); }

  function newGame(cfg, seed) {
    const s = {
      cfg, seed: seed >>> 0, rngState: seed >>> 0,
      expireV: 1, up: {}, place: { items: [], next: 1 }, week: 0, tick: 0, saveVer: SAVE_VER, pend: [], grade: 0, gold: cfg.econ.startGold, trust: 50, fame: 0, pop: cfg.town.startPop,
      built: { 게시판: true, 접수대: true, 주점: true, 판매창구: true }, eff: {}, meals: [0, 0, 0, 0, 0, 0, 0],
      filter: [4, 0, 0, 0, 0, 0, 0], filterV: 2, // 게시판 칸 배분: 등급별 비중 0(없음)·1(적게)·2(보통)·4(우선) (docs/design/popup_board.md)
      advs: [], board: [], active: [], nextId: 1, log: [], uidNext: 1, settled: {}, paidMonth: {},   // uidNext · settled · paidMonth: 경제 개편 V2 정산 1회 보장 (원정 번호 → 정산한 주, 월 보수 지급한 달)
      month: blankLedger(), lastMonth: null, history: [],
      stats: { done: 0, fail: 0, combat: 0, combatWin: 0, injuries: 0, deaths: 0, potions: 0 },
      proposals: [], discovered: {}, // 전직 제안 대기열, 발견한 직업 (M3-2)
      knownMats: {}, // 알게 된 소재 id → true. 처음 얻으면 기록 (의뢰 게시판·식당의 ? 실루엣이 풀림)
      mats: {}, dishes: {}, // 가진 소재 id → 개수, 발견한 요리 이름 → 발견한 주 (docs/design/cooking.md)
      ui: { expView: null } // 화면 배치 저장. expView: 원정 미니 뷰 위치 {x, y}(1920×1080 기준 왼쪽 위), null이면 기본 자리
    };
    attachRng(s);
    const TUT = !!(cfg.tut && cfg.tut.on);   // 80절 튜-규-A: 튜토리얼을 켜면 모험가 0명으로 시작하고 걸음 T1이 첫 전사를 부름
    for (let i = 0; i < (TUT ? 0 : cfg.adv.startCount); i++) { let core; if ((cfg.adv || {}).founderWarrior) core = i === 0 ? 0 : 1 + ri(s, 4); spawnAdv(s, { attach: 20, quiet: true, home: true, core }); }   // 창립 멤버: 늘 길드에 머묾 (2026-11-16) · 2026-11-18 결정 33: 첫 모험가는 전사(튜토리얼에서 오는 첫 모험가), 나머지는 전사 외 무작위 (adv.founderWarrior 0이면 예전처럼 무작위)
    if ((s.cfg.adv || {}).founderMix !== 0) { const f = s.advs.filter(a => a.home); if (f.length >= 2 && f.every(a => a.risk === 0)) f[1].risk = 1; }   // 2026-11-17 의뢰 0건 판 대책 ① (adv.founderMix 0이면 끔): 창립 2명이 둘 다 신중이면 2번째를 보통으로 (economy_v2_zero_quest.md)
    initHouses(s);   // 2026-11-13 시작 인구만큼 초가
    log(s, '길드가 문을 열었습니다. 모험가 ' + (TUT ? 0 : cfg.adv.startCount) + '명이 첫 손님으로 찾아왔습니다.', 'guild');
    if (TUT) tutStart(s);
    return s;
  }
  function hasBatchim(w) { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 !== 0; }
  function J(w, a, b) { return w + (hasBatchim(w) ? a : b); }
  const names = party => party.map(m => m.name).join('·');
  function blankLedger() { return { shop: 0, royal: 0, gift: 0, order: 0, matBuy: 0, consign: 0, cpay: 0, csup: 0, fee: 0, resale: 0, meal: 0, tavern: 0, subsidy: 0, upkeep: 0, other: 0, reqIn: 0, scout: 0, quests: 0, success: 0, popAdd: 0, build: 0, dishes: {}, wd: [], builds: [], inTown: 0 }; }   // build·dishes·wd·builds·inTown: 장부 화면 내역용 (운영 순이익 net에는 건설비를 넣지 않음 = 관문 1 기준)
  const ri = (s, n) => Math.floor(s.R() * n);
  // 기록용 의뢰 이름: 편집기에서 지은 이름이 있으면 「이름」, 기본 이름(○○ F급 의뢰)이면 등급·유형
  function qn(q) { return q.name && !/급 의뢰/.test(q.name) ? `${GR[q.g]}급 「${q.name}」` : `${GR[q.g]}급 ${QTYPE[q.type]}`; }
  // 도감: 의뢰를 다녀오면(성공·실패 모두) 그 의뢰의 몬스터를 만난 것으로 기록
  function seeMons(s, q) {
    s.seenMons = s.seenMons || {}; const T = QBYID[q.tid] || (q.rq ? { enemies: q.enemies } : null); if (!T) return;
    for (const e of T.enemies || []) if (e.mon && !s.seenMons[e.mon]) { s.seenMons[e.mon] = s.week; log(s, `처음 보는 몬스터를 만났습니다: ${e.name || e.mon}`, 'unlock'); }
  }
  function log(s, text, kind, extra) { s.log.unshift(Object.assign({ week: s.week, text, kind: kind || 'info' }, extra || {})); if (s.log.length > 600) s.log.pop(); }   // 기록 600개 = 약 2년치 (길드 기록 팝업)
  // 2026-11-22 야간 작업 4 (사용자 A안): 실패 기록에 간단한 원인 + 손실 (기록 글만, 규칙은 그대로)
  function failWhy(F) {
    if (!F || !F.enemies || !F.enemies.length) return '일을 끝내지 못하고 돌아왔습니다.';
    if (F.units && F.units.length && F.units.every(u => u.down)) return '파티가 모두 쓰러졌습니다.';
    const n = {}; for (const e of F.enemies) n[e.name] = (n[e.name] || 0) + 1;
    const top = Object.keys(n).sort((a, b) => n[b] - n[a])[0], c = n[top];
    return `${top}${c > 1 ? ` ${c}마리` : ''}${c > 1 ? '를' : J(top, '을', '를').slice(top.length)} 감당하지 못하고 물러났습니다.`;
  }
  const lossTxt = (dt, df) => { const L = []; dt = Math.round(dt); df = Math.round(df); if (dt > 0) L.push(`신뢰도 −${dt}`); if (df > 0) L.push(`명성 −${df}`); return L.length ? ' ' + L.join(' · ') : ''; };
  const effN = (s, f) => s.eff[f] || 0;
  // ---------- 버릇 (2026-11-20 야간 작업 · 규칙은 combat.js QK, 수치 balance.csv quirk, 글 data/quirks.csv) ----------
  const QKr = () => (CB && CB.QK) || null;
  const qkName = k => { const d = QKr() && QKr().byKey(k); return d ? d.name : k; };
  const qkRisk = (s, a, p) => QKr() ? QKr().risk(s.cfg.quirk, a, s.week, p) : 0;
  const rivalHere = (s, a) => s.advs.some(b => b !== a && b.alive && b.grade === a.grade);
  function qkLog(s, a, ev, text, extra) {   // 버릇이 터진 일: 기록 한 줄 + s.quirkLog(측정 · 대사용, 최근 200개)
    (s.quirkLog = s.quirkLog || []).unshift(Object.assign({ w: s.week, id: a.id, k: a.quirk, ev }, extra || {})); if (s.quirkLog.length > 200) s.quirkLog.length = 200;
    s.quirkN = s.quirkN || {}; s.quirkN[ev] = (s.quirkN[ev] || 0) + 1;
    if (text) log(s, text, 'quirk', { who: [a.name], qk: a.quirk, qev: ev });
  }
  const popStage = s => { let k = 0; for (const t of s.cfg.town.stages) if (s.pop >= t) k++; return k; };
  // ---------- 마을 민가 · 인구 (2026-11-13 docs/design/town_houses_v1.md) ----------
  // 집 수는 인구가 정함: 인구가 지금 집들의 수용 합을 넘으면 해금된 민가 자리에 1레벨(초가) 집이 생김.
  // 집은 매달 오래된 집부터 upgradePerMonth채가 한 레벨씩 오름(지은 뒤 upgradeWait개월, 상한 = 마을 단계 1~5). 1×2 자리는 2레벨(목조)부터 2칸.
  const HOUSE_SLOTS = (GD.townHouses || []).map(r => ({ id: r[0], gx: r[1], gy: r[2], w: r[3], d: r[4], st: r[5], c: r[6] }));
  const houseMax = s => { const T2 = Object.assign({}, (GD.balance || {}).town2 || {}, (s.cfg && s.cfg.town2) || {}); return T2.on && T2.houses ? Math.min(T2.houses, HOUSE_SLOTS.length) : HOUSE_SLOTS.length; };   /* 121절 다 (결정 42-339): town2,on 1인 판은 집 자리 57(켠 판의 자리 표) · 끈 판은 표 그대로(70) */
  const houseCap = (T, h) => T.houseCap[h.lv - 1] * (h.size === 2 && h.lv >= 2 ? 2 : 1);
  const housingCap = s => (s.houses || []).reduce((t, h) => t + houseCap(s.cfg.town, h), 0);
  function addHouses(s, need) {   // need 명을 담을 때까지 해금된 자리에 초가를 지음. 지은 수를 돌려줌
    const T = s.cfg.town, st = popStage(s) + 1; let cap = housingCap(s), n = 0;
    const hMax = houseMax(s);
    while (cap < need && s.houses.length < hMax && HOUSE_SLOTS[s.houses.length].st <= st) {
      const sl = HOUSE_SLOTS[s.houses.length], h = { slot: sl.id, size: sl.w * sl.d, lv: 1, age: 0 };
      s.houses.push(h); cap += houseCap(T, h); n++;
    }
    return n;
  }
  function initHouses(s) { s.houses = []; if (HOUSE_SLOTS.length) addHouses(s, s.pop); }
  const LV_NAME = ['초가', '목조 집', '회반죽 집', '2층 회반죽 집', '석조 집'];
  function townMonthly(s) {
    const T = s.cfg.town; if (!s.houses) initHouses(s);
    const st = popStage(s) + 1; let up = 0, upCap = 0;
    for (const h of s.houses) {   // 오래된 집부터 (s.houses는 지은 순서)
      if (up >= T.upgradePerMonth) break;
      if (h.lv < st && h.age >= T.upgradeWait) { const c0 = houseCap(T, h); h.lv++; h.age = 0; up++; upCap += houseCap(T, h) - c0; }
    }
    for (const h of s.houses) h.age++;
    const residents = s.advs.filter(a => a.alive && a.attach >= T.residentAttach).length;
    const base = Array.isArray(T.baseAdd) ? (T.baseAdd[s.grade] != null ? T.baseAdd[s.grade] : T.baseAdd[T.baseAdd.length - 1]) : (T.baseAdd || 0);   // 2026-12-01 51절 · 26-40: 길드 등급의 계단
    const want = s.pop + base + (s.month.popAdd || 0) + residents * T.perResident;
    const built = HOUSE_SLOTS.length ? addHouses(s, want) : 0;
    const cap = HOUSE_SLOTS.length ? housingCap(s) : Infinity;
    const wasFull = !!s.housingFull; s.housingFull = want > cap; s.pop = Math.min(want, cap);
    if (s.housingFull && !wasFull) log(s, `마을에 집이 부족해 인구가 ${Math.round(s.pop)}명에서 더 늘지 않습니다. 집이 고쳐 지어지거나 마을 단계가 오르면 다시 늘어납니다.`, 'town');   // 2026-11-17 주거지 부족 안내 (처음 부족해질 때 한 번)
    if (up) log(s, `마을 집 ${up}채를 고쳐 지었습니다. (주거 +${upCap}명 · 지금 마을에서는 ${LV_NAME[Math.min(4, st - 1)]}까지)`, 'town');
    if (built) log(s, `마을에 새 집이 ${built}채 생겼습니다. (인구 ${Math.round(s.pop)}명 · 집 ${s.houses.length}채)`, 'town');
  }
  const feeRate = s => s.cfg.econ.feeBase + s.cfg.econ.feePerInfo * effN(s, '정보실');
  // 2026-11-17 경제 개편 V2 결정 8: 정수 배분. 1인 몫 = 총액 ÷ 인원의 몫, 나머지는 파티 슬롯 순서(대장 먼저)로 1G씩. 길드 몫 = 1인 몫 × 각자 요율, 버림. 합계는 늘 총액
  function econSplit(total, rates) {
    total = Math.max(0, Math.floor(total)); const n = rates.length; if (!n) return { base: [], fee: [], net: [], guild: 0 };
    const b0 = Math.floor(total / n), r = total - b0 * n, base = rates.map((_, i) => b0 + (i < r ? 1 : 0));
    const fee = base.map((b, i) => Math.floor(b * rates[i] + 1e-9)), net = base.map((b, i) => b - fee[i]);
    return { base, fee, net, guild: fee.reduce((x, y) => x + y, 0) };
  }
  // 2026-11-17 경제 개편 V2 결정 11 (5단계): 의뢰별 수수료. 의뢰에 붙은 수수료 → 등급 칸 수수료 → 기본 수수료 순. 선택지 10 · 15 · 20% [임시], 15% = 집무실 · 20% = 게시판 업그레이드 뒤
  const questFee = (s, q) => q && q.fee != null ? q.fee : q && s.plan && plQ(q) && PLON(s) && s.plan.fee[q.giver] != null ? s.plan.fee[q.giver] : q && s.gradeFee && s.gradeFee[q.g] != null ? s.gradeFee[q.g] : feeRate(s);
  const rateOf = (s, a, q) => a.contract ? a.contract.rate : questFee(s, q);   // 개인 수수료: 계약 모험가 = 계약 수수료, 자유 = 그 의뢰의 수수료
  const feeBase0 = s => s.cfg.econ.feeBase != null ? s.cfg.econ.feeBase : 0.1;
  function feeOptions(s) { const O = s.cfg.econ.feeOpt || [0.1, 0.15, 0.2], b = feeBase0(s); return O.filter(r => r <= b + 1e-9 || (r < 0.2 - 1e-9 ? !!s.built['집무실'] : upg(s, '게시판'))); }   // 2026-11-19 결정 42: 기본(10%) 이하(5%)는 처음부터 · 15% = 집무실 · 20% = 게시판 업그레이드
  const feeLock = (s, r) => !feeOn(s) ? '이 판의 길드 수수료는 정해져 있습니다' /* [임시 글] */ : r <= feeBase0(s) + 1e-9 ? '' : r < 0.2 - 1e-9 ? '집무실을 지으면 열립니다' : '게시판 업그레이드 뒤 열립니다';
  const feeOn = s => !(s && s.cfg && s.cfg.econ && s.cfg.econ.feeOn === 0);   // 219절 (42-686 · K-115): 수수료 고르기의 스위치(econ,feeOn) — 1 · 없음 = 지금 그대로 · 0 = 요율은 기본값(feeBase)으로 고정, 바꾸는 길 셋(planFee · setGradeFee · setQuestFee)을 막음(?v7=1의 새 게임)
  const feeOk = (s, r) => feeOn(s) && feeOptions(s).some(x => Math.abs(x - r) < 1e-9);
  function setGradeFee(s, g, r) { if (!feeOk(s, r)) return false; (s.gradeFee = s.gradeFee || [null, null, null, null, null, null, null])[g] = r; return true; }   // 새로 출발하는 의뢰부터 (출발한 의뢰는 출발 때 요율, E5-2)
  function setQuestFee(s, qid, r) { const q = s.board.find(x => x.id === qid); if (!q || !feeOk(s, r)) return false; q.fee = r; return true; }
  // 모험가가 의뢰를 고르는 순서 (결정 11): 돈이 필요한 모험가는 주당 실수령(혼자 간다고 볼 때) 높은 순, 아니면 지금처럼 등급 높은 순 + 같은 등급이면 요율 낮은 순
  function needsMoney(s, a) { const GE = s.cfg.gear; if (a.spend === 2) return true; const n = GE.pieceBuy === 0 ? eqNext(s, a) : wishOf(s, a); if (!n) return false; return a.wallet < n.price * (1 + GE.reserveMult[a.spend] * 0.5); }   // 2026-11-18: 다음 장비 1칸 값 기준
  // 2026-11-18 결정 25: 발주 소재가 나오는 의뢰는 '주우면 받는 발주 값 × 나올 확률'만큼 실수령을 더 크게 봄
  const orderBonus = (s, q) => { const O = s.orders, T = QBYID[q.tid]; if (!O || !O.length || !T) return 0; let b = 0; for (const r of T.rewards || []) { const o = r.p >= 30 && O.find(x => x.m === r.m && orderLive(s, x)); if (o) b += orderPriceOf(s, o) * r.p / 100;   /* 양념(희귀) 발주는 모든 F급 의뢰에 붙으므로 의뢰 고르기에는 넣지 않음 */ } return b; };
  const questEff = (s, q) => (Math.floor(q.reward * (q.x2 ? 2 : 1) * (1 - questFee(s, q)) + 1e-9) + orderBonus(s, q)) / (q.weeks || s.cfg.quest.weeks[q.g]);
  function lowBuySkip(s, q) { const T = QBYID[q.tid]; if (!T || s.cfg.econ.gqOn) return 0; const main = (T.rewards || []).reduce((b, r) => (!b || r.p > b.p ? r : b), null); if (!main) return 0; const p = matPol(s, main.m); if (p.mode !== 'buy') return 0; const r = polRate(s, main.m), b = s.cfg.econ.matBuyRate != null ? s.cfg.econ.matBuyRate : 0.7; return r < b - 1e-9 ? Math.min(1, (b - r) / 0.2 * (s.cfg.econ.lowBuyK != null ? s.cfg.econ.lowBuyK : 0.25)) : 0; }
  const ordHit = (s, q) => (s.cfg.econ.orderFirst || !s.cfg.econ.orderMode) && orderBonus(s, q) > 0 ? 1 : 0;   /* 2026-11-19 상시 발주는 늘 켜져 있어 '가장 먼저 맡음'을 끄고 발주 값(실수령)으로만 끌림 [임시] */   /* 2026-11-18 결정 26: 발주한 소재가 나오는 의뢰를 가장 먼저 맡음 */
  const cheapHit = (s, q) => q.esc ? 1 : q.gq != null ? (q.gqHot ? 1 : 0) : questFee(s, q) < feeBase0(s) - 1e-9 ? 1 : 0;   /* 2026-11-20 길드 의뢰: 보상이 기준 이상이면 모든 모험가가 먼저 맡음, 기준 아래면 다른 의뢰 다음 */   /* 2026-11-20 길드 의뢰 카드는 수수료 0%지만 '먼저 맡음' 없이 보상(실수령)으로만 끌림 */
  const ordFee = (s, q) => q.gq != null ? feeBase0(s) : questFee(s, q);   /* 2026-11-19 결정 42: 기본보다 싼 수수료(5%) 의뢰는 모든 모험가가 먼저 맡음 → 빨리 처리 */
  // 2026-11-19 결정 42: 의뢰 카드의 예상 처리 주 (같은 등급에서 먼저 맡힐 의뢰 수 ÷ 마을에 있는 모험가 수, 기본보다 비싸면 +1주, 최대 4)
  function questEta(s, q) { const idle = s.advs.filter(a => a.alive && a.state === 'town').length, fq = questFee(s, q), cq = cheapHit(s, q);
    const ahead = s.board.filter(x => x !== q && x.g === q.g && (cheapHit(s, x) > cq || (cheapHit(s, x) === cq && (questFee(s, x) < fq - 1e-9 || (Math.abs(questFee(s, x) - fq) < 1e-9 && x.posted < q.posted))))).length;
    return Math.min(4, 1 + Math.floor(ahead / Math.max(1, idle)) + (fq > feeBase0(s) + 1e-9 ? 1 : 0)); }
  const pickOrder = (s, a) => needsMoney(s, a) ? (x, y) => (ordHit(s, y) - ordHit(s, x)) || (cheapHit(s, y) - cheapHit(s, x)) || (questEff(s, y) - questEff(s, x)) || (y.g - x.g) : (x, y) => (ordHit(s, y) - ordHit(s, x)) || (cheapHit(s, y) - cheapHit(s, x)) || (y.g - x.g) || (ordFee(s, x) - ordFee(s, y));
  // 게시판 칸 배분: 버튼 4단계의 비중. 칸 수 = 최대 칸 × 비중 ÷ 합 (최대 나머지 방식으로 합을 정확히 맞춤)
  const FILTER_W = [0, 1, 2, 4], FILTER_NAME = ['없음', '적게', '보통', '우선'];
  const filterLevel = w => w >= 4 ? 3 : w >= 2 ? 2 : w >= 1 ? 1 : 0;
  function boardQuota(s) {
    const cap = boardCap(s), w = s.filter.map((v, g) => g <= s.grade ? v : 0), tot = w.reduce((a, b) => a + b, 0);
    if (!tot) return w.map(() => 0);
    const raw = w.map(v => cap * v / tot), q = raw.map(Math.floor);
    let left = cap - q.reduce((a, b) => a + b, 0);
    raw.map((v, g) => [v - q[g], g]).filter(x => w[x[1]] > 0).sort((a, b) => b[0] - a[0] || b[1] - a[1]).forEach(([, g]) => { if (left > 0) { q[g]++; left--; } });
    return q;
  }
  function boardCap(s) { return s.cfg.quest.boardCap[s.grade] + [0, 2, 5, 5][Math.min(3, effN(s, '게시판'))]; }

  // 길드 등급별 모험가 상한 (설정 adv.capByGrade 가 없으면 F~S 순서로 8·12·16·20·24·28·32명)
  function advCap(s) { const A = (s.cfg && s.cfg.adv) || {}, C = A.capByGrade || [8, 12, 16, 20, 24, 28, 32]; return C[s.grade] || 8; }
  function spawnAdv(s, o) {
    o = o || {};
    const A = s.cfg.adv;
    let core = o.core != null ? o.core : ri(s, 5); if (o.core == null && s.nextCore != null) { core = s.nextCore; delete s.nextCore; }   // 62절 소개장: 난수는 그대로 굴리고 직업만 바꿈
    const used = new Set(s.advs.map(a => a.name));
    let name = NAMES[ri(s, NAMES.length)]; for (let k = 0; k < 20 && used.has(name); k++) name = NAMES[ri(s, NAMES.length)];
    const a = {
      id: s.nextId++, name, core, cls: CLASS1[core], stage: 1, pair: null,
      stats: [0, 0, 0, 0, 0].map((_, i) => i === core ? A.startCore + s.R() * 4 : A.startOther + s.R() * 3),
      lv: 1, xp: 0, bank: 0, grade: 0, ach: 0, attach: o.attach || 0, kept: [0, 0, 0, 0, 0], bonus: 0,   // kept: 한 일로 얻은 능력치 · bonus: 받은 고비 보너스의 합 (2026-11-27 바닥 ②)
      risk: ri(s, 3), spend: ri(s, 3), social: ri(s, 3), wallet: 0, gear: -1, eq: [-1, -1, -1], pots: 0, home: !!o.home, contract: null,   // contract: 계약 모험가 조건 (경제 개편 V2 2단계에서 채움, null = 자유 모험가)
      state: 'town', sub: 'idle', readyT: s.tick || 0, lookT: s.tick || 0, until: 0, joined: s.week, alive: true, done: 0,   // 2026-11-27 바닥 ①: 'away'(애착이 낮으면 안 옴)를 없앰 — 원정 · 부상이 아니면 늘 길드에 (1-2) · sub = 길드 안의 걸음 (idle · rest · wait · prep)
      cls1: CLASS1[core], line: [core], fin: false, promoCool: 0, skills: [{ line: core, form: CLASS1[core] }], career: [{ week: s.week, text: '길드에 처음 옴' }]
    };
    if (A.starOn !== 0) {   // 2026-11-23 모험가 개선작업 ③ 별 (21:14 사용자 「진행하자」 → 기본 켬, 끄려면 adv.starOn = 0) (사용자 20:40 「진행해줘」, 수치 [임시] · 한석님 검토): ★1~3 = 레벨업 성장 배율, 창립 · 튜토리얼은 ★1
      const P = A.starP || [0.65, 0.28, 0.07], h = ((a.id * 2654435761) ^ (s.week * 40503) ^ 0x9e37) >>> 0, u = (h % 10007) / 10007;   // 게임 난수(s.R)를 쓰지 않음 → 다른 결과가 흔들리지 않게
      a.star = o.home ? 1 : u < P[0] ? 1 : u < P[0] + P[1] ? 2 : 3;
      potBorn(s, a, o.home);   /* 178절 나 */
      const L0 = o.lv || 1;   // 2026-12-01 63절 사-D · 사-E: 신입의 레벨(newcomerRoll) — 그 레벨까지 자란 채로 옴 · 2026-11-27 바닥 ② · ②-L: 길드 등급의 승급 레벨로 맞춰 주던 것을 끔 (신입 단위에서 「Lv 1 ~ 길드 평균 − 2」로 대신) — 예전: o.home ? 1 : gradeLv[길드 등급]
      if (GON(s)) { while (a.lv < Math.max(1, L0)) { a.lv++; growLvUp(s, a, s.cfg.growth, true); } }   /* 108절 1: 경험자로 온 신입 — 같은 규칙 · 그 사이의 고비 점수는 주 능력에 곧바로 */
      else if (HON(s)) { const G = Object.assign({}, s.cfg.growth, { mileAuto: 1 }); while (a.lv < Math.max(1, L0)) { a.lv++; handLvGrow(s, a, G); } }   // 살리기 규-2 ④: 경험자로 온 신입은 지난 레벨만큼을 같은 규칙으로 주 능력에 붙여서 옴(a.pts 0 · 고비 없음)
      else {
      while (a.lv < Math.max(1, L0)) { a.lv++; const gr = growthOf(a, s), m = starMul(s, a); for (let i = 0; i < 5; i++) a.stats[i] = Math.min(s.cfg.growth.statCap, a.stats[i] + gr[i] * m); }
      }
      if (a.lv > 1 && !HON(s)) {   // 63절 사-E: 경험자로 온 신입의 지난 고비는 주력에 붙어서 옴 (mileAuto와 상관없이 · a.pts 0)
        const G = s.cfg.growth; (G.mileLv || []).forEach((L, k) => { if (L <= a.lv && (G.milePts || [])[k]) { const p = G.milePts[k]; a.bonus = (a.bonus || 0) + p; (a.bonusAt = a.bonusAt || []).push({ lv: L, pts: p, to: a.core, week: s.week }); a.stats[a.core] = Math.min(G.statCap, a.stats[a.core] + p); } }); }   // 61절 고-G: 경험자로 온 신입은 지난 고비의 몫을 주력에 붙여서 옴 (mileAuto 1 — 옛 규칙 — 에서는 지금처럼 없음)
    }
    if (!o.home && QKr()) a.quirk = QKr().roll(s.R, a, s.cfg.quirk);   // 2026-11-20 버릇: 새로 오는 모험가의 30% [임시] (창립 · 튜토리얼 모험가는 없음). 영입할 때 공개 (사용자 결정)
    a.st0 = a.stats.map(v => Math.round(v));
    if (SK2ON(s)) sk2Born(s, a, o);   /* 115절 가-2 */
    wishOf60(s, a); a.stepMax = attachStep(a);   // 60절 바-A · 칸-B: 처음부터 넘은 칸(창립 · 튜토리얼의 20)은 알리지 않음
    likeOf(s, a);   // 2026-12-01 50절 좋-B: 좋아하는 선물 (s.R을 쓰지 않음)   // 2026-11-24 개선 26: 처음 왔을 때 능력치 (승급 팝업 · 모험가 상세에서 견줌 · 표시만, 예전 저장에는 없음)
    if (o.lv > 1 && o.exp) a.career.push({ week: s.week, text: '경험자로 옴' });   // 63절 사-E
    if (o.guest) return a;   // 63절 손-B: 손님 — 길드의 사람 수에 세지 않음 (s.guest에 둠)
    s.advs.push(a);
    if (TD(s) && !o.desk && a.state === 'town') lobGreet(s, a);   // 99절 (P-30 · 결정 42-192): 원정의 시계를 켠 판은 길드에 들어온 순간 자리를 정함 — 시간이 흐르는 중에 온 사람은 지금처럼 문 밖에서 들어와 등록
    if (!o.quiet) log(s, `${a.cls} ${J(a.name, '이', '가')} 길드를 처음 찾아왔습니다.${a.quirk ? ` (버릇: ${qkName(a.quirk)})` : ''}`, 'arrive', { who: [a.name] });
    return a;
  }

  // ---------- 장비 3칸 (2026-11-18 대장간 결정: 무기 · 방어구 · 장신구를 따로 삼) ----------
  const EQ_NAME = ['무기', '방어구', '장신구'];
  const eqOf = a => Array.isArray(a.eq) ? a.eq : (g => [g, g, g])(a.gear == null ? -1 : a.gear);
  const eqOrder = a => a.core === 0 || a.core === 3 ? [1, 0, 2] : [0, 1, 2];   // 사는 순서: 앞에 서는 전사 · 성직자는 방어구부터, 나머지는 무기부터, 장신구는 마지막
  const accOf = a => a.accStat != null ? a.accStat : a.core;   // 54절 장-A · 장-G: 찬 장신구의 능력치 (옛 저장 · 아직 안 고른 사람은 주력)
  function setEq(a, k, g, s) {   // 62절 레-C · 작은 고침: 레어를 낀 칸을 바꾸면 그 레어는 덤을 지닌 채 창고(s.gearInv)에 레어의 id로 돌아옴
    const e = eqOf(a).slice(); e[k] = g; a.eq = e; a.gear = Math.min(...e);
    const back = k === 0 && a.rareW ? (a.rareW.id || 'rare_w_' + GEAR_T[0][a.core]) : k === 2 && a.rareA ? (a.rareA.id || 'rare_a_' + a.rareA.stat) : null;
    if (k === 0) delete a.rareW; if (k === 2) delete a.rareA;
    if (back && s) { s.gearInv = s.gearInv || {}; s.gearInv[back] = (s.gearInv[back] || 0) + 1; }
  }   // a.gear = 가장 낮은 칸 (예전 코드 · 도구 호환)
  function eqNext(s, a) {   // 다음에 살 칸: 가장 낮은 칸부터, 같으면 eqOrder 순 → { k, g, price } 또는 null(길드 등급까지 다 참)
    const e = eqOf(a), GE = s.cfg.gear; let best = null;
    if (GE.pieceBuy === 0) { const lo = Math.min(...e), g = Math.min(s.grade, lo + 1); return g <= lo ? null : { k: -1, g, price: GE.weaponPrice[g] * GE.setMult }; }   // gear.pieceBuy 0 = 예전처럼 한 벌(세 칸)을 한꺼번에
    for (const k of eqOrder(a)) { const g = Math.min(s.grade, e[k] + 1); if (g <= e[k]) continue; if (!best || e[k] < e[best.k]) best = { k, g, price: GE.weaponPrice[g] }; }
    return best;
  }
  function finalStat(s, a, i) {
    const GE = s.cfg.gear; let v = Math.min(s.cfg.growth.statCap, a.stats[i]);
    { const e = eqOf(a); if (i === a.core) v += e[0] >= 0 ? GE.weaponStat[e[0]] : 0; if (i === accOf(a)) v += e[2] >= 0 ? GE.accStat[e[2]] : 0; if (a.rareA && a.rareA.stat === i && i === accOf(a)) v += a.rareA.v || 0; }   // 62절 레-B: 레어 장신구의 덤   // 54절 장-A: 장신구는 a.accStat(없으면 주력)의 능력치에   // 장신구 칸: 주력 능력치 +3 × 등급 순번   // 장신구: 주력 능력치 +3×등급 순번 (직업 제한 없는 장신구를 주력에 맞게 착용한다고 봄)
    return v;
  }
  // ---------- 모험가 기억 · 친밀도 (2026-11-18, docs/design/proposal_adv_memory_v1.md 2장) ----------
  //   대사 고르기 전용 기록. 규칙 · 난수(s.R)에 영향 없음 → 관문 1 · 시뮬레이터 그대로.
  //   a.mem = 최근 일 [{ k: 종류, w: 주, n: 말한 횟수, …빈칸 재료 }] 최대 5개 · 8주 지나면 흐려짐 · 2번 말하면 지움 [임시]
  //   종류: win_big(어려운 의뢰 성공) · fail(실패, late=늦장) · hurt(부상) · saved(구해 줌 got/gave) · gift(마스터 선물) · grow(레벨 5단위 · 승급 · 전직) · nomin(지명 수락 · 거절) · qlv(하던 의뢰가 Lv업)
  //   s.rel["작은id-큰id"] = 친밀도 0~100 (처음 40, 숨김) — 같은 파티 성공 +2~+7(성향 궁합, 기본 +5) · 실패 −3 · 로비 대화 주 1번 +1 [임시]
  const MEM = { max: 5, weeks: 8, say: 2, hard: 75, relStart: 40, relWin: 8, relFail: -3, relGood: 60, relBad: 30 };   // [임시] 친밀도: 처음 40 · 같은 파티 성공 +8(궁합 ±) · 실패 −3 · 단짝 60 이상 · 서먹 30 미만 (2026-11-19 사용자: 밤사이 측정 제안 「성공 +8 · 단짝 60」 — 전엔 +5 · 70, 단짝이 한 판 0.8쌍뿐)
  function remember(s, a, k, o) {
    if (!a || !a.alive) return;
    const m = Object.assign({ k, w: s.week, n: 0 }, o || {});
    a.mem = (a.mem || []).filter(x => s.week - x.w < MEM.weeks); a.mem.push(m); if (a.mem.length > MEM.max) a.mem.shift();
    s.memN = s.memN || {}; s.memN[k] = (s.memN[k] || 0) + 1;
  }
  const memOf = (s, a) => (a && a.mem || []).filter(x => s.week - x.w < MEM.weeks && x.n < MEM.say);   // 지금 말할 수 있는 기억
  function memSaid(a, m) { m.n++; if (m.n >= MEM.say) a.mem = (a.mem || []).filter(x => x !== m); }
  const relKey = (i, j) => i < j ? i + '-' + j : j + '-' + i;
  const relBase = (s, i, j) => { const a = s.advs.find(x => x.id === i), b = s.advs.find(x => x.id === j); if (!a || !b) return MEM.relStart; let v = MEM.relStart; if (Math.abs(a.risk - b.risk) === 2) v -= 15; if (a.social === 2 && b.social === 2) v += 10; if (a.social === 0 || b.social === 0) v -= 10; return v; };   // 처음 친밀도 = 성향 궁합 (무모 · 신중 −15 · 둘 다 사교적 +10 · 독불장군 −10) [임시]
  const relOf = (s, i, j) => { const v = s.rel && s.rel[relKey(i, j)]; return v == null ? relBase(s, i, j) : v; };
  function relAdd(s, i, j, d) { if (i === j) return; s.rel = s.rel || {}; const k = relKey(i, j), v0 = relOf(s, i, j), v = Math.max(0, Math.min(100, v0 + d)); s.rel[k] = v; if (d > 0 && v >= MEM.relGood) palMet(s, i, j, k); }   // 처음부터 친한 짝(성향 궁합)도 함께 성공하면 기록
  function palMet(s, i, j, k) {   // 2026-11-19 사용자(시안 11 B안): 처음 단짝(친밀도 MEM.relGood 이상, relTier 'good')이 되면 두 사람 경력에 한 줄씩. 같은 짝은 한 번만
    s.palMet = s.palMet || {}; if (s.palMet[k] != null) return; s.palMet[k] = s.week;
    const a = s.advs.find(x => x.id === i), b = s.advs.find(x => x.id === j); if (!a || !b) return;
    for (const [x, y] of [[a, b], [b, a]]) if (x.career) x.career.push({ week: s.week, text: `♥ ${J(y.name, '과', '와')} 단짝이 됨`, pal: 1 });
  }
  const relStep = (a, b) => { let d = MEM.relWin; if (Math.abs(a.risk - b.risk) === 2) d -= 2; if (a.social === 2 && b.social === 2) d += 1; if (a.social === 0 || b.social === 0) d -= 1; return Math.max(2, Math.min(MEM.relWin + 2, d)); };   // 성향 궁합 (제안서 3-1)
  const relTier = v => v >= MEM.relGood ? 'good' : v < MEM.relBad ? 'bad' : '';
  function memQuest(s, x, ok, party, lv0) {   // 귀환 때: 파티원마다 기억 · 친밀도
    const q = x.q, F = x.fight, qname = q.name || qn(q), mon = F && F.enemies && F.enemies[0] ? F.enemies[0].name : null;
    const ids = party.filter(Boolean).map(a => a.id), others = id => ids.filter(j => j !== id);
    for (const a of party) {
      if (!a) continue;
      if (ok && !q.rq && ((x.rate != null && x.rate < MEM.hard) || q.fz)) remember(s, a, 'win_big', { q: qname, mon, with: others(a.id), rate: x.rate, fz: !!q.fz });   // fz: 막 강해진(정보 흐린) 의뢰를 해냄
      if (!ok) remember(s, a, 'fail', { q: qname, mon, with: others(a.id), late: !!x.late });
      if (F) { const u = F.units.find(z => z.id === a.id); if (u && u.down && a.alive && a.state === 'injured') remember(s, a, 'hurt', { q: qname, mon, weeks: Math.max(1, a.until - s.week), with: others(a.id) }); }
    }
    if (F && F.log) {   // 쓰러질 뻔한 동료를 치유 (치유 전 체력 30% 미만) → 받은 사람 got · 준 사람 gave, 원정마다 한 쌍 한 번
      const seen = {};
      for (const e of F.log) {
        if (e.t !== 'heal' || e.by === e.to) continue;
        const u = F.units.find(z => z.id === e.to); if (!u || e.hp == null || e.d == null || (e.hp - e.d) >= u.maxHp * 0.3) continue;
        const key = e.by + '>' + e.to; if (seen[key]) continue; seen[key] = 1;
        const by = s.advs.find(z => z.id === e.by), to = s.advs.find(z => z.id === e.to);
        remember(s, to, 'saved', { q: qname, with: [e.by], role: 'got' }); remember(s, by, 'saved', { q: qname, with: [e.to], role: 'gave' });
      }
    }
    if (lv0 != null && s.qlv && s.qlv[q.tid] && s.qlv[q.tid].lv > lv0) for (const a of party) remember(s, a, 'qlv', { q: qname, lv: s.qlv[q.tid].lv, mon });
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const a = party[i], b = party[j]; if (a && b) relAdd(s, a.id, b.id, ok ? relStep(a, b) + ((a.quirk === 'hot' || b.quirk === 'hot') && s.cfg.quirk ? s.cfg.quirk.hotRel : 0) : MEM.relFail); }   // 2026-11-20 다혈질: 친밀도가 오를 때 + 더
  }

  // 의뢰 레벨 (2026-11-18 결정 35 D안): 같은 게시판 의뢰를 qlv.need번 성공하면 Lv+1 (상한 qlv.max). 레벨당 적 · 판정 +foe, 보상 금화 · 소재 +pay.
  //   레벨이 막 오르면 그 의뢰가 qlv.fresh번 끝날 때까지 적 정보 오차가 qlv.var로 커짐 ("들개가 늘었다는데 몇 마리인지는 몰라요")
  const QLV = s => { const L = s.cfg.qlv; return L && L.on ? L : null; };
  function qlvOf(s, id) { s.qlv = s.qlv || {}; return s.qlv[id] || (s.qlv[id] = { lv: 1, wins: 0, fresh: 0 }); }
  // ---------- V4 3단계 (결정 44): 사냥터 · 채집지 개체수 ----------
  // 자원지 = 게시판 의뢰 틀의 주 소재(가장 잘 나오는 소재). 0~100, 시작 popStart. 그 소재를 1개 가져올 때마다 −popTake, 매주 +popRegen.
  // popLow 미만: 그 의뢰가 덜 올라옴(popLowBoard 확률로 다른 의뢰로) · 뽑기 수 절반 · 비전투 판정 기준 +popLowJudge · 의뢰 레벨이 오르지 않음
  // popHigh 넘음(전투 의뢰의 자원지 = 몬스터): 매주 인구 증가 −popHighTown (밭 · 가축 피해), 달마다 한 번 알림 [모두 임시]
  const resOn = s => !!(s.cfg.econ.popOn);
  const RES_G = {};   // 자원지 → 그 소재가 나오는 가장 낮은 의뢰 등급 (길드 등급보다 높으면 아직 갈 수 없는 곳이라 개체수가 움직이지 않음)
  const baseMatOf = T => T ? ((T.rewards || []).reduce((b, r) => (!b || r.p > b.p ? r : b), null) || {}).m : null;
  const RES_IDS = (() => { const o = {}; for (const k in TPL) for (const t of TPL[k]) { const m = baseMatOf(t), g = +k.split('_')[1]; if (m) o[m] = o[m] || !!(t.enemies && t.enemies.length); if (m) RES_G[m] = Math.min(RES_G[m] != null ? RES_G[m] : 9, g); } return o; })();   // 자원지 → 몬스터(사냥형) 여부
  const resOf = (s, m) => { if (!resOn(s) || !(m in RES_IDS)) return null; const R = s.res = s.res || {}; if (R[m] == null) R[m] = s.cfg.econ.popStart != null ? s.cfg.econ.popStart : 60; return R[m]; };
  const resLow = (s, m) => { const v = resOf(s, m); return v != null && v < (s.cfg.econ.popLow || 30); };
  const resBand = (s, m) => { const v = resOf(s, m); if (v == null || RES_G[m] > s.grade) return null; return v < (s.cfg.econ.popLow || 30) ? 0 : v > (s.cfg.econ.popHigh || 80) ? 2 : 1; };   // 0 적음 · 1 보통 · 2 많음 (화면은 숫자 숨김)
  function resTake(s, m, n) { if (resOf(s, m) == null) return; s.res[m] = Math.max(0, s.res[m] - (s.cfg.econ.popTake != null ? s.cfg.econ.popTake : 3) * n); }
  function resWeekly(s) {
    if (!resOn(s)) return; const E = s.cfg.econ, hi = E.popHigh || 85, rg = E.popRegen != null ? E.popRegen : 0.12;
    let worst = null;
    for (const m in RES_IDS) { if (RES_G[m] > s.grade) continue; const v = Math.max(1, resOf(s, m)); s.res[m] = Math.min(100, v + rg * v * (1 - v / 100));   // 로지스틱 회복: 많을수록 천천히 참 (내버려 두면 100에 가까워짐) · 아직 갈 수 없는 등급의 자원지는 그대로
      if (RES_IDS[m] && s.res[m] > hi && (!worst || s.res[m] > s.res[worst])) worst = m; }
    if (worst && s.week % WPM === WPM - 1) { s.month.popAdd = (s.month.popAdd || 0) - (E.popHighTown != null ? E.popHighTown : 2); s.month.resHarm = (s.month.resHarm || 0) + 1;   // 달마다 가장 넘친 몬스터 사냥터 한 곳만 피해
      const mt = MAT[worst]; log(s, `${mt ? mt.name : '짐승'}이 나오는 사냥터에 짐승이 너무 많아졌습니다. 밭과 가축이 피해를 입어 이번 달 마을이 덜 늘어납니다.`, 'town'); }
  }
  function qlvAfter(s, q, ok) {   // 귀환 때: 정보 오차 남은 수 줄이고, 성공이면 레벨 셈
    const L = QLV(s); if (!L || !q.tid || q.rq || !s.qlv || !s.qlv[q.tid]) return;
    const V = s.qlv[q.tid]; if (q.fz && V.fresh > 0) V.fresh--;
    if (ok && resLow(s, baseMatOf(QBYID[q.tid]))) ok = false;   // 결정 44: 개체수가 적을 때는 레벨이 오르지 않음 (승수도 세지 않음)
    if (ok && V.lv < L.max && ++V.wins >= L.need) { V.lv++; V.wins = 0; V.fresh = L.fresh; { const nm = q.name || '의뢰'; log(s, `「${nm}」${J(nm, '이', '가').slice(nm.length)} Lv${V.lv}로 올랐습니다. 상대가 강해진 대신 보상이 늘었습니다. (한동안 적 정보가 부정확)`, 'unlock'); } }
  }
  function makeQuest(s, g, force) {   // force: 템플릿 id (튜토리얼에서 정해진 의뢰를 올릴 때)
    const FT = force ? (() => { for (const k in TPL) for (const t of TPL[k]) if (t.id === force) return t; return null; })() : null;
    const Q = s.cfg.quest; const type = FT ? FT.type : ri(s, 5); const n = Q.reqCount[g]; const req = [type];
    while (req.length < n) { const k = ri(s, 5); if (!req.includes(k)) req.push(k); }
    let C = FT ? [FT] : TPL[type + '_' + g];
    if (!FT) { const O = liveOrders(s).filter(o => !SPICE.has(o.m)), B = O.length ? Math.max(...O.map(o => orderBiasOf(s, o))) : 0, DUP = s.cfg.econ.orderDup || 2;   // 2026-11-19 결정 41: 켜진 상시 발주 중 가장 센 쏠림 · 양념 발주는 게시판 쏠림 없음(모든 F급 의뢰에서 나옴) · 같은 의뢰는 DUP장까지만   // 2026-11-18 결정 26: 발주 중에는 새 의뢰의 orderBias [임시] 비율이 그 소재를 얻는 의뢰로 바뀜 (발주가 없으면 난수를 쓰지 않아 예전과 같은 결과)
      if (B > 0 && O && O.length && s.R() < B) { const W = []; for (const k in TPL) if (k.endsWith('_' + g)) for (const t of TPL[k]) if ((t.rewards || []).some(r => r.p >= 30 && O.some(o => o.m === r.m)) && s.board.filter(x => x.tid === t.id).length < DUP && !(resLow(s, baseMatOf(t)) && s.R() < (s.cfg.econ.popLowBoard != null ? s.cfg.econ.popLowBoard : 0.5))) W.push(t); /* 결정 44: 개체수가 적으면 발주 쏠림도 약해짐 */ if (W.length) C = [W[Math.floor(s.R() * W.length)]]; } }
    if (!FT && C) { const F2 = C.filter(t => !s.board.some(b => b.tid === t.id)); if (!F2.length) return null; C = F2; }   // 2026-11-19 결정: 게시판에 이미 붙은 의뢰와 같은 의뢰는 새로 붙이지 않음 (튜토리얼 「오늘 저녁 삼겹살」 두 장 버그)
    let T = !C ? null : C.length > 1 ? C[Math.floor(s.R() * C.length)] : C[0];   // 후보 1개면 난수를 쓰지 않아 예전과 같은 결과
    if (!FT && T && resLow(s, baseMatOf(T)) && s.R() < (s.cfg.econ.popLowBoard != null ? s.cfg.econ.popLowBoard : 0.5)) { const W = []; for (const k in TPL) if (k.endsWith('_' + g)) for (const t of TPL[k]) if (!resLow(s, baseMatOf(t)) && !s.board.some(b => b.tid === t.id)) W.push(t); if (W.length) T = W[Math.floor(s.R() * W.length)]; }   // 결정 44: 개체수가 적은 의뢰는 다른 의뢰로
    const QL = QLV(s), LV = QL && T && T.board ? qlvOf(s, T.id) : null, lv = LV ? LV.lv : 1;   // 의뢰 레벨 (결정 35)
    const DF = ((Q.diff || [])[g] || 1) * (QL ? 1 + QL.foe * (lv - 1) : 1);   // 난이도 배수 (2026-11-16): 판정 기준치와 적 체력 · 공격력에 곱함 · 의뢰 레벨 배수
    const R0 = (T ? T.ref : Q.ref[g]) * n * (0.85 + s.R() * 0.30) * DF * (T && resLow(s, baseMatOf(T)) ? 1 + (s.cfg.econ.popLowJudge != null ? s.cfg.econ.popLowJudge : 0.15) : 1);   // 결정 44: 개체수가 적으면 흔적 찾기가 어려움(판정 기준 +15%)
    const q = { id: s.nextId++, g, type: T && T.type >= 0 ? T.type : type, req: T && T.stats && T.stats.length ? T.stats.slice() : req, r: R0 / n, reward: (T ? T.reward : Q.reward[g]) * (QL ? 1 + QL.pay * (lv - 1) : 1), posted: s.week };
    if (LV) { q.lv = lv; if (LV.fresh > 0 && !(T && scoutOn(s, baseMatOf(T)))) q.fz = true; }   // 정찰한 곳은 정보 오차 없음
    if (T) Object.assign(q, { tid: T.id, name: T.name, weeks: T.weeks, fameS: T.fameS, fameF: T.fameF, trustS: T.trustS, trustF: T.trustF, death: T.death });
    if (COMBAT && T && T.enemies && T.enemies.length) {
      // 개체 차이: 실제 적은 게시 정보보다 강하거나 약할 수 있음(±enemyVar). 모험가는 게시 정보(seen)로 판단, 정보실이 있으면 실제에 가까워짐
      const f0 = 1 + (s.R() * 2 - 1) * (q.fz ? QL.var : (CB.C.enemyVar || 0)), f = f0 * DF, look = T && scoutOn(s, baseMatOf(T)) ? 1 : Math.min(1, 0.25 * effN(s, '정보실'));
      q.enemies = []; q.seen = []; q.foe = f0 * ((Q.diff || [])[g] || 1);   // 강약 표시(▲▼)는 개체 차이만 (의뢰 레벨 배수 제외)
      const PM = force ? 1 : partyMulOf(s, g); if (PM > 1) q.party = PM;   // 2026-11-19 보호 구간 = 혼자 판(적 수 × soloMul) · 그 뒤 일부 = 파티 판(적 수 × partyMul)
      for (const e of foeList(T.enemies, PM)) {
        q.enemies.push({ hp: e.hp * f, atk: e.atk * f, def: e.def || 0, name: e.name, mon: e.mon, boss: !!e.boss });
        q.seen.push({ hp: e.hp * DF * (1 + (f0 - 1) * look), atk: e.atk * DF * (1 + (f0 - 1) * look), def: e.def || 0, name: e.name, boss: !!e.boss });
      }
    }
    return q;
  }
  // 2026-11-19 사용자: 보호 구간(약 12주)엔 한 명, 그 뒤에는 파티 사냥. F급 전투 의뢰만, 수치는 balance quest.soloMul · partyFrom · partyRate · partyMul [임시]
  function partyMulOf(s, g) {
    const Q = s.cfg.quest, F = Q.partyFrom; if (g !== 0 || !F) return 1;
    if (s.week < F[0]) return Q.soloMul || 1;
    const k = s.week < F[1] ? 0 : 1; return s.R() < Q.partyRate[k] ? Q.partyMul[k] : 1;
  }
  function foeList(E, m) {   // 적 목록을 배수만큼: 1보다 작으면 앞에서부터 줄임(최소 1), 크면 같은 목록을 되풀이 (보스는 한 번만)
    const L = []; for (const e of E) for (let k = 0; k < e.count; k++) L.push(e);
    if (m < 1) return L.slice(0, Math.max(1, Math.ceil(L.length * m)));
    const out = L.slice(); for (let r = 1; r < m; r++) for (const e of L) if (!e.boss) out.push(e); return out;
  }
  function successP(s, party, q, sm) {   // sm(a, k): 요리 능력치 배율 (없으면 1)
    const Q = s.cfg.quest; let F = 0, bottleneck = false;
    for (const k of q.req) {
      const vals = party.map(a => (finalStat(s, a, k) + (a.quirk === 'coward' && (q.type === 2 || q.type === 4) ? s.cfg.quirk.cowardStat : 0)) * (sm ? sm(a, k) : 1) * (k === a.core ? 1 + [0.03, 0.06, 0.10][a.stage - 1] : 1)).sort((x, y) => y - x);   // 2026-11-20 겁쟁이: 조사 · 탐사 판정 +
      const P0 = vals[0] + Q.partyAssist * vals.slice(1).reduce((x, y) => x + y, 0);
      const fill = Math.min(P0 / (q.r * (q.g === 0 && k === 2 && Q.ncIntF ? Q.ncIntF : 1)), 1.5); if (fill < 0.5) bottleneck = true; F += fill;
    }
    F /= q.req.length;
    let p = Math.max(0.05, Math.min(0.97, (Q.ncBase != null ? Q.ncBase : 0.55) + 1.1 * (F - 1)));   // 2026-11-24 사용자 비전투 A+B+C: 기준점 quest.ncBase(요구치를 맞추면 이 확률) · F급 지력 요구치 quest.ncIntF 배율 [임시]
    if (bottleneck) p /= 2;
    return p;
  }
  const isCombat = q => !!(q.enemies && q.enemies.length && COMBAT);
  // 2026-11-27 바닥 ① · ②-C: 체력과 마력이 이어짐. a.hp · a.mp = 지금 값, a.hpMax · a.mpMax = 그 값을 잰 최대치(밥 · 버릇 없이). 처음 올 때 가득
  //   최대치가 바뀌면(레벨 · 장비) 늘어난 만큼 지금 값도 움직임. 전투 단위는 지금 값의 몫(지금 ÷ 최대)으로 시작 — 밥으로 최대치가 잠깐 늘어도 몫은 그대로
  function hpSync(a, mh, mm) {
    if (a.hpMax == null || a.hp == null) { a.hpMax = mh; a.hp = a.hp == null ? mh : Math.min(a.hp, mh); } else if (mh !== a.hpMax) { a.hp = Math.max(0, Math.min(mh, a.hp + (mh - a.hpMax))); a.hpMax = mh; }
    if (a.mpMax == null || a.mp == null) { a.mpMax = mm; a.mp = a.mp == null ? mm : Math.min(a.mp, mm); } else if (mm !== a.mpMax) { a.mp = Math.max(0, Math.min(mm, a.mp + (mm - a.mpMax))); a.mpMax = mm; }
  }
  function maxOf(s, a) { if (!CB) return; enhSync(s, a); sk2Ensure(s, a); const u = CB.unit(a, i => finalStat(s, a, i), eqOf(a), 0); hpSync(a, u.maxHp, u.maxMp); }
  const hpFrac = a => a.hpMax > 0 ? Math.max(0, Math.min(1, a.hp / a.hpMax)) : 1, mpFrac = a => a.mpMax > 0 ? Math.max(0, Math.min(1, a.mp / a.mpMax)) : 1;
  function hpBack(s, a, hp, maxHp, mp, maxMp, down) {   // 싸움이 끝난 뒤 되적음 (몫으로)
    if (a.hpMax == null) maxOf(s, a);
    a.hp = down ? 0 : a.hpMax * (maxHp > 0 ? Math.max(0, Math.min(1, hp / maxHp)) : 1);
    if (mp != null && maxMp > 0) a.mp = a.mpMax * Math.max(0, Math.min(1, mp / maxMp));
  }
  const unitOf = (s, a, mealB, sm) => { enhSync(s, a); sk2Ensure(s, a); const u = CB.unit(a, i => finalStat(s, a, i) * (sm ? sm(a, i) : 1), eqOf(a), mealB); if (!sm && !mealB) hpSync(a, u.maxHp, u.maxMp); else if (a.hpMax == null) maxOf(s, a); u.hp = u.maxHp * hpFrac(a); u.mp = u.maxMp * mpFrac(a); if (u.pots2) u.potUp = (s.cfg.prep || {}).potionUp || 1; return u; };
  // 예상 성공 확률: 전투 의뢰는 예측 전투(게시 정보 기준), 비전투 의뢰는 능력치 판정
  function questP(s, party, q) { return isCombat(q) ? CB.predict(party.map(a => unitOf(s, a, 0)), q.seen, q.g, party[0].risk) : successP(s, party, q); }
  function perceived(s, a, p) { const err = Math.max(0, 0.10 - 0.02 * effN(s, '정보실')); return Math.min(1, p * [0.9, 1.0, 1.2][a.risk] + (s.R() * 2 - 1) * err); }

  const starMul = (s, a) => s.cfg.adv.starOn !== 0 && !POT(s) ? ((s.cfg.adv.starMul || [1, 1.25, 1.5])[(a.star || 1) - 1] || 1) : 1;
  /* ===== 178절 묶음 05 (결정 42-529 ~ 42-540) — 스위치 pot,on(V7의 새 게임에서만) =====
     별 = 다섯 능력 합계의 한도(a.pot.cap · 장비를 뺀 a.stats) · 적성 = 능력마다의 배율(a.pot.apt[i] 0 ~ 3 = A ~ D) · 성장형 = 레벨 구간의 배율(a.pot.type 0 ~ 4) · 별의 덤은 없음
     공개(화면에만): a.pot.at[i] = 그 능력의 적성이 열린 주(null이면 「?」) · a.pot.tw = 성장형이 열린 주 */
  const PC5 = s => Object.assign({}, (GD.balance || {}).pot || {}, s.cfg.pot || {}), POT = s => !!(s && s.cfg && s.cfg.pot && +s.cfg.pot.on > 0) && GON(s);
  const APT_L = ['A', 'B', 'C', 'D'], POT_TYPE = ['초조숙형', '조숙형', '보통형', '대기만성형', '초대기만성형'];
  function potBorn(s, a, home) {   // 새로 온 사람에게 붙는 셋 — 게임 난수(s.R)를 쓰지 않음(별과 같은 법 · 씨앗도 섞음)
    if (!POT(s)) return; const C = PC5(s); let h = ((s.seed >>> 0) ^ Math.imul(a.id, 2654435761) ^ Math.imul(s.week + 1, 40503) ^ 0x5a17) >>> 0;
    const R = () => { h = (h + 0x6D2B79F5) >>> 0; let x = Math.imul(h ^ h >>> 15, 1 | h); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    const pick = P => { let u = R(); for (let k = 0; k < P.length; k++) { if (u < P[k]) return k; u -= P[k]; } return P.length - 1 - P.slice().reverse().findIndex(v => v > 0); };
    const st = Math.max(0, (a.star || 1) - 1), u0 = R(), apt = [0, 1, 2, 3, 4].map(i => pick(i === a.core ? C.aptCore : C.aptEtc)), ty = pick(C.typeP);
    a.pot = home ? { cap: C.capHome, apt: [0, 1, 2, 3, 4].map(i => i === a.core ? 0 : 2), type: 2 } : { cap: C.capLo[st] + Math.floor(u0 * (C.capHi[st] - C.capLo[st] + 1)), apt, type: ty };
    a.pot.at = [0, 1, 2, 3, 4].map(i => i === a.core ? s.week : null); a.pot.tw = null; }
  const potBand = (s, lv) => { const B = PC5(s).band, k = B.findIndex(x => lv <= x); return k < 0 ? B.length - 1 : k; };
  const potMul = (s, a, i) => { const C = PC5(s); return a.pot ? C.aptMul[a.pot.apt[i]] * C['type' + a.pot.type][potBand(s, a.lv)] : 1; };   // 적성 × 성장형(지금 레벨의 구간)
  const potRoom = (s, a) => POT(s) && a.pot ? Math.max(0, a.pot.cap - (a.stats[0] + a.stats[1] + a.stats[2] + a.stats[3] + a.stats[4])) : Infinity;   // 한도까지 남은 양(끈 판은 끝없음 — 셈이 그대로)
  function potOpen(s, a, i) { if (!POT(s) || !a.pot || !(i >= 0 && i < 5) || a.pot.at[i] != null) return false; a.pot.at[i] = s.week; log(s, `${a.name}의 적성을 알게 되었습니다 — ${STATS[i]} ${APT_L[a.pot.apt[i]]}`, 'grow', { who: [a.name], potUp: a.id }); return true; }   // [임시 글]
  const potOpenTop = (s, a) => { if (!POT(s) || !a.pot) return; const L = [0, 1, 2, 3, 4].filter(i => a.pot.at[i] == null).sort((x, y) => a.stats[y] - a.stats[x] || x - y); if (L.length) potOpen(s, a, L[0]); };   // 라 ①: 애착의 단계가 하나 오를 때 — 지금 값이 높은 능력부터 [출발값]
  function potWeekly(s) { if (!POT(s)) return; const C = PC5(s); for (const a of s.advs) { if (!a.alive || !a.pot || a.pot.tw != null) continue; const w = s.week - a.joined, fast = Math.max(a.stepMax || 0, attachStep(a)) >= C.openTypeStep;
      if (w >= (fast ? C.openTypeFast : C.openType)) { a.pot.tw = s.week; log(s, `${J(a.name, '은', '는')} ${POT_TYPE[a.pot.type]}입니다.`, 'grow', { who: [a.name], potUp: a.id }); } } }   // [임시 글]
  function potView(s, a) { if (!POT(s) || !a || !a.pot) return null; const P = a.pot; return { apt: P.apt.map((v, i) => P.at[i] != null ? APT_L[v] : null), at: P.at.slice(), type: P.tw != null ? POT_TYPE[P.type] : null, tk: P.tw != null ? P.type : null, tw: P.tw }; }   // 화면이 읽는 문 — 열린 것만(한도의 숫자는 주지 않음)
  // ---------- 살리기 실험 1차 (docs/design/살리기_실험_2026-12-08.md 6-1 · 규-1 ~ 규-3) — 스위치 hand,on [임시 이름] · 0이면 아래의 어느 줄도 타지 않음 ----------
  //   값은 s.cfg.hand가 있으면 그것을, 없으면 balance.csv의 hand 줄을 그대로 읽음(sim_engine.js의 기본값에는 넣지 않음 — 이번 지시의 「하지 않는 것」). 사람의 새 게임은 c.hand = { on: 1 }만 넣어도 나머지는 표의 값
  const HC = s => Object.assign({}, (GD.balance || {}).hand || {}, s.cfg.hand || {});
  const HON = s => !!HC(s).on;
  // ---------- 108절 V7 2단계: 성장 몫 옮기기 · 별 · 오른 까닭 (docs/book-v7/src/improve/05-growth.md · 결정 42-235 · 42-236) — 스위치 grow,on [임시 이름] · 0이면 아래의 어느 줄도 타지 않음 ----------
  const GRC = s => Object.assign({}, (GD.balance || {}).grow || {}, s.cfg.grow || {});

  // 115절 가: 스킬 스물 · 두 칸 (skill2,on 1 · ?v7=1의 새 게임만) — 끈 판은 a.sk2를 만들지 않고 난수도 굴리지 않음
  const SK2C = s => Object.assign({}, (GD.balance || {}).skill2 || {}, s.cfg.skill2 || {}), SK2ON = s => !!SK2C(s).on, SK2V = (s, k, d) => { const v = SK2C(s)[k]; return v != null ? v : d; };
  const SK2D = {   // [이름 임시 · 글 임시] c 직업 · t 갈래(S 단일 · A 범위 · P 패시브 · U 보조) · e 효과의 한 줄
    w_s: { c: 0, t: 'S', n: '더블 스윙', e: '하나를 1배로 두 번 · 마력 20' }, w_a: { c: 0, t: 'A', n: '휩쓸기', e: '무리 전체를 0.7배 · 마력 25' }, w_p: { c: 0, t: 'P', n: '굳센 몸', e: '최대 체력 × 1.2' }, w_u: { c: 0, t: 'U', n: '도발', e: '적 모두의 다음 공격을 자기에게 · 마력 10' },
    a_s: { c: 1, t: 'S', n: '연사', e: '하나를 1배로 두 번 · 마력 20' }, a_a: { c: 1, t: 'A', n: '관통 화살', e: '앞에서부터 셋을 0.8배 · 마력 25' }, a_p: { c: 1, t: 'P', n: '매복 사격', e: '무리마다 자신의 첫 공격 × 1.2' }, a_u: { c: 1, t: 'U', n: '표적 찍기', e: '체력이 가장 많은 적이 받는 피해 × 1.25(다음 바퀴 끝까지) · 마력 10' },
    m_s: { c: 2, t: 'S', n: '얼음 창', e: '하나를 2배 · 마력 30' }, m_a: { c: 2, t: 'A', n: '파이어볼', e: '무리 전체를 1.5배 · 마력 30' }, m_p: { c: 2, t: 'P', n: '마력의 샘', e: '최대 마력 × 1.3' }, m_u: { c: 2, t: 'U', n: '서리 안개', e: '적 모두의 다음 공격 × 0.75 · 마력 15' },
    c_s: { c: 3, t: 'S', n: '심판의 빛', e: '하나를 1.5배 · 마력 15' }, c_a: { c: 3, t: 'A', n: '수호의 기도', e: '무리가 시작될 때 그 무리 동안 아군이 받는 피해 × 0.85 · 마력 15' }, c_p: { c: 3, t: 'P', n: '깊은 신앙', e: '힐의 회복량 × 1.3' }, c_u: { c: 3, t: 'U', n: '힐', e: '다친 동료가 있으면 늘 돌봄 · 마력 10' },
    r_s: { c: 4, t: 'S', n: '급소 찌르기', e: '하나를 1.5배 · 마력 15' }, r_a: { c: 4, t: 'A', n: '표창 뿌리기', e: '무리 전체를 0.6배 · 마력 20' }, r_p: { c: 4, t: 'P', n: '날랜 몸', e: '자신에게 오는 공격을 15% 피함' }, r_u: { c: 4, t: 'U', n: '발 걸기', e: '보스가 아닌, 체력이 가장 많은 적이 다음 차례를 쉼 · 마력 10' } };
  const SK2_CLS = ['w_s', 'a_s', 'm_a', 'c_u', 'r_s'], SK2_T = ['S', 'A', 'P', 'U'], SK2_SRC = { born: '타고남', env: '환경', shop: '상점', book: '비전서' };
  const SK2_TN = { S: '단일 공격', A: '범위', P: '패시브', U: '보조' }, SK2_TAG = { w_u: '도발', a_u: '표적', m_u: '서리', r_u: '걸림', c_a: '기도' };   // [임시 글] 화면의 갈래 이름 · 걸린 쪽의 작은 표시
  const sk2Icon = id => { const D = SK2D[id]; if (!D) return null; const L = ['str', 'agi', 'int', 'spi', 'dex'][D.c], cl = SK2_CLS[D.c]; if (cl === id) return `skill_${L}_0`; return `skill_${L}_${1 + ['S', 'A', 'P', 'U'].filter(t => t !== SK2D[cl].t).indexOf(D.t)}`; };   // 나-1: 새 그림이 없어 있는 30장에서 빌림(직업 스킬은 지금 그림) — sk_<id>.png가 들어오면 화면이 그것을 먼저 씀
  const sk2Of = (core, t) => Object.keys(SK2D).find(k => SK2D[k].c === core && SK2D[k].t === t);
  function sk2Born(s, a, o) {   // 가-2: 타고남 — 창립 · 튜토리얼(o.home)은 직업 스킬 · 성직자는 늘 힐 · 나머지는 넷 중 하나(고르게) — 별처럼 해시(s.R을 쓰지 않음)
    let id = SK2_CLS[a.core];
    if (!(o && o.home) && a.core !== 3) { let h = Math.imul(((s.seed || 0) ^ Math.imul((a.id || 0) + 7, 0x9e3779b1) ^ 0x5bd1) >>> 0, 0x85ebca6b) >>> 0; h = Math.imul((h ^ (h >>> 13)) >>> 0, 0xc2b2ae35) >>> 0; h = (h ^ (h >>> 16)) >>> 0; id = sk2Of(a.core, SK2_T[h % 4]); }
    a.sk2 = [{ id, src: 'born', w: s.week }]; a.sk2N = a.sk2N || { S: 0, A: 0, U: 0 };
  }
  function sk2Ensure(s, a) { if (!SK2ON(s) || !a || a.sk2) return; a.sk2 = [{ id: SK2_CLS[a.core], src: 'born', w: a.joined != null ? a.joined : s.week }]; a.sk2N = a.sk2N || { S: 0, A: 0, U: 0 }; }   // 옛 저장 · 켜기 전에 온 사람: 직업 스킬을 타고남으로 읽음
  const SK2_WHY = { S: `${QTYPE[0]}과 ${QTYPE[4]}를 많이 다녔습니다`, A: `${QTYPE[1]}과 ${QTYPE[2]}를 많이 다녔습니다`, U: `${QTYPE[3]}를 많이 다녔습니다`, P: '훈련 시설과 수행으로 몸을 다졌습니다' };   // [임시 글] 익힌 까닭의 한 줄
  function skillAdd(s, a, id, src, why) {   // 가-2: 칸이 남고 같은 것 · 같은 갈래가 없을 때만 — 익힌 한 줄 + 머리 위 한 줄
    sk2Ensure(s, a); const D = SK2D[id]; if (!a.sk2 || !D || D.c !== a.core) return false;
    if (a.sk2.length >= SK2V(s, 'slots', 2) || a.sk2.some(k => k.id === id || SK2D[k.id].t === D.t)) return false;
    a.sk2.push({ id, src: src || 'env', w: s.week });
    log(s, `${J(a.name, '이', '가')} 「${D.n}」${J(D.n, '을', '를').slice(D.n.length)} 익혔습니다${why ? ' — ' + why : ''}.`, 'grow', { who: [a.name], grewAdv: a.id, grewTxt: `「${D.n}」${J(D.n, '을', '를').slice(D.n.length)} 익힘` });   // [임시 글]
    return true;
  }
  function sk2Cnt(s, a) { const N = a.sk2N || {}, P = Math.floor((a.f2N || 0) / SK2V(s, 'facPer', 5)) + (a.trainDone || 0); return { S: N.S || 0, A: N.A || 0, U: N.U || 0, P }; }   // 가-3: 들어온 뒤의 셈
  function skillNext(s, a) {   // 가-3: 이대로면 익힐 것 — 가지지 않은 갈래 중 셈이 가장 많은 것(같으면 S → A → U → P · 모두 0이면 null = 무작위)
    sk2Ensure(s, a); if (!a.sk2) return null; const own = new Set(a.sk2.map(k => SK2D[k.id].t)), C = sk2Cnt(s, a);
    let best = null; for (const t of ['S', 'A', 'U', 'P']) if (!own.has(t) && (best == null || C[t] > C[best])) best = t;
    if (best == null) return null; const zero = C[best] === 0;
    return { t: best, id: zero ? null : sk2Of(a.core, best), cnt: C, zero, left: ['S', 'A', 'U', 'P'].filter(t => !own.has(t)) };
  }
  function sk2Env(s, a) {   // 가-3: envLv에 닿으면 한 번 — 셈이 모두 0이면 남은 갈래 중 무작위(켠 판만 굴림)
    if (!SK2ON(s) || a.lv < SK2V(s, 'envLv', 3)) return; sk2Ensure(s, a); if (a.sk2.some(k => k.src === 'env') || a.sk2.length >= SK2V(s, 'slots', 2)) return;
    const nx = skillNext(s, a); if (!nx) return; const id = nx.id || sk2Of(a.core, nx.left[Math.floor(s.R() * nx.left.length)]);
    skillAdd(s, a, id, 'env', nx.id ? SK2_WHY[nx.t] : '길드에서 지내며 익혔습니다');
  }
  function mealGrow(s, a, st) {   // 116절: 출발 전에 먹은 요리 — 그 요리가 올리는 능력마다 한 번 · growEvery번째마다 영구히 +growGain(까닭 「식당」) · 0이면 세지도 않음
    const M = Object.assign({}, (GD.balance || {}).meal || {}, s.cfg.meal || {}), ev = M.growEvery || 0; if (!(ev > 0) || !a || !st || !st.length) return;
    const N = a.mealN = a.mealN || [0, 0, 0, 0, 0], gn = M.growGain != null ? M.growGain : 1;
    for (const i of new Set(st.map(Number))) { if (!(i >= 0 && i < 5)) continue; N[i]++; if (N[i] % ev === 0) growStat(s, a, i, gn, '식당', true, `식당에서 ${N[i]}번째 — ${STATS[i]} +${gn}`); }
  }
  function sk2Count(s, a, q, t0) {   // 가-3: 해낸 종이의 유형 — S = 0 · 4 · A = 1 · 2 · U = 3 · 길드 의뢰는 셈 · 리퀘스트 · 보스는 세지 않음
    if (!SK2ON(s) || q.rq != null || q.boss != null) return; const t = t0 != null ? t0 : q.giver != null ? q.giver : q.req && q.req[0]; if (!(t >= 0 && t < 5)) return;
    sk2Ensure(s, a); const k = t === 0 || t === 4 ? 'S' : t === 3 ? 'U' : 'A'; a.sk2N[k] = (a.sk2N[k] || 0) + 1;
  }
  const GON = s => !!GRC(s).on;
  function grewAdd(s, a, i, d, why) { if (!d) return; (a.grew = a.grew || []).push({ w: s.week, t: s.tick, i, d, why }); }   // 108절 3: 언제 · 어느 능력 · 얼마 · 까닭
  function growStat(s, a, i, v, why, star, txt, max) {   // 108절 2 · 3: 성장의 문 — grow,on 0이면 statGain 그대로. 1이면 주 능력에만 별의 덤(따로 한 줄 「별」) · 까닭을 적음 · +1 이상이면 머리 위 한 줄
    if (!GON(s)) return statGain(s, a, i, v);
    if (star && POT(s)) { const b = v; v *= potMul(s, a, i); if (max != null) v = Math.min(v, Math.max(0, max - a.stats[i])); if (txt) txt = txt.replace(new RegExp('\\+' + String(b).replace('.', '\\.') + '$'), '+' + Math.round(v * 10) / 10); }   /* 178절 다-2: 별의 덤이 붙던 자리 — 적성 × 성장형 · max = 수행의 높이 끝 */
    let d = statGain(s, a, i, v); grewAdd(s, a, i, d, why); let e = 0;
    if (star && i === a.core) { const m = starMul(s, a); if (m > 1) { e = statGain(s, a, i, v * (m - 1)); grewAdd(s, a, i, e, '별'); } }
    if (star && d + e >= 1 - 1e-9) { const r = x => Math.round(x * 10) / 10, t = txt || `${why}에서 ${STATS[i]} +${r(d)}`; log(s, `${a.name} — ${t}${e ? ` ★+${r(e)}` : ''}`, 'grow', { who: [a.name], grewAdv: a.id, grewTxt: `${t}${e ? ' ★' : ''}` }); }   // [임시 글]
    return d + e;
  }
  function growLvUp(s, a, G, direct) {   // 108절 1: 레벨이 오를 때 — 저절로 몫 = growthOf × lvMul (별은 주 능력에만) · 손의 점수는 handMode대로 (direct = 경험자로 온 신입: 고비 점수를 주 능력에 곧바로)
    const C = GRC(s), gr = growthOf(a, s), k = C.lvMul != null ? C.lvMul : 0.5;
    for (let i = 0; i < 5; i++) { const v = POT(s) ? Math.min(gr[i] * k * potMul(s, a, i), potRoom(s, a)) : gr[i] * k; if (!v) continue; const b = a.stats[i]; a.stats[i] = Math.min(G.statCap, b + v); grewAdd(s, a, i, a.stats[i] - b, '레벨업');
      if (i === a.core) { const m = starMul(s, a); if (m > 1) { const b2 = a.stats[i]; a.stats[i] = Math.min(G.statCap, b2 + v * (m - 1)); grewAdd(s, a, i, a.stats[i] - b2, '별'); } } }
    const mode = C.handMode != null ? C.handMode : 1, L = G.mileLv || [], P = C.milePts || [3, 3, 3, 3, 3, 3], ki = L.indexOf(a.lv);
    const pts = mode === 1 ? (ki >= 0 ? P[ki] || 0 : 0) : mode === 2 ? (HC(s).lvPts != null ? HC(s).lvPts : 3) : 0; if (!pts) return;
    a.bonus = (a.bonus || 0) + pts;
    if (direct) { (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: a.core, week: s.week }); a.stats[a.core] = Math.min(G.statCap, a.stats[a.core] + Math.min(pts, potRoom(s, a))); }
    else { (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: null, week: s.week }); a.pts = (a.pts || 0) + pts; }
  }
  function growWeekly(s) { potWeekly(s); if (!GON(s)) return; const K = GRC(s).keepWeeks != null ? GRC(s).keepWeeks : 8; for (const a of s.advs) if (a.grew && a.grew.length) a.grew = a.grew.filter(g => g.w > s.week - K); }   // 8주보다 오래된 줄은 지움
  function growOf(s, a, W) {   // 108절 3 읽는 문(한 사람): 지난 W(4)주의 능력마다의 합과 까닭별 나뉨
    W = W || 4; const sum = [0, 0, 0, 0, 0], by = [{}, {}, {}, {}, {}];
    for (const g of a.grew || []) if (g.w > s.week - W) { sum[g.i] += g.d; by[g.i][g.why] = (by[g.i][g.why] || 0) + g.d; }
    const r = x => Math.round(x * 10) / 10; return { sum: sum.map(r), by: by.map(o => Object.entries(o).map(([why, d]) => ({ why, d: r(d) })).sort((x, y) => y.d - x.d)), top: sum.some(v => v > 0) ? sum.indexOf(Math.max(...sum)) : null };
  }
  function growGuild(s, W) {   // 108절 3 읽는 문(길드): 지난 W(4)주에 길드 전체가 얻은 성장을 능력 다섯으로 나눈 비율(합 100) · 없으면 null
    W = W || 4; const sum = [0, 0, 0, 0, 0]; for (const a of s.advs) if (a.alive) for (const g of a.grew || []) if (g.w > s.week - W) sum[g.i] += g.d;
    const T = sum.reduce((x, y) => x + y, 0); if (!(T > 0)) return null; const p = sum.map(v => Math.floor(v / T * 100)); let left = 100 - p.reduce((x, y) => x + y, 0);
    sum.map((v, i) => [v / T * 100 - p[i], i]).sort((x, y) => y[0] - x[0]).forEach(([, i]) => { if (left > 0) { p[i]++; left--; } }); return p;   // 합 100 (큰 나머지부터)
  }
  function handLvGrow(s, a, G) {   // 규-2: 레벨이 하나 오를 때 — ① 주 능력의 저절로 몫에서 lvCore를 뺌(0 아래로 내리지 않음) ② 고비 없음 ③ lvPts점 — mileAuto 0이면 나눌 점수로 · 1이면 주 능력에 곧바로
    const H = HC(s), gr = growthOf(a, s), sm = starMul(s, a), core = Math.max(0, gr[a.core] * sm - (H.lvCore != null ? H.lvCore : 1));
    for (let i = 0; i < 5; i++) a.stats[i] = Math.min(G.statCap, a.stats[i] + (i === a.core ? core : gr[i] * sm));
    const pts = H.lvPts != null ? H.lvPts : 3; if (!pts) return;
    a.bonus = (a.bonus || 0) + pts;
    if (G.mileAuto === 0) { (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: null, week: s.week }); a.pts = (a.pts || 0) + pts; }
    else { (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: a.core, week: s.week }); a.stats[a.core] = Math.min(G.statCap, a.stats[a.core] + pts); }
  }
  const NEWXP = [[4, 3], [8, 2], [12, 1.5]];   // 2026-11-24 낮은 레벨 몰림 대책 A안 (30판: 나중 합류 1년 평균 Lv 4.87 → 5.73, 순이익 · 성공률 변화 없음) [임시]
  const catchUp = (s, a) => { const A = s.cfg.adv; if (A.starOn === 0) return 0; const top = Math.max(...s.advs.filter(x => x.alive).map(x => x.lv)); return top - a.lv >= (A.catchGap || 3) ? (A.catchUp != null ? A.catchUp : 0.5) : 0; };   // 따라잡기: 길드 최고 레벨보다 3 이상 낮으면 경험치 +50% [임시]
  // 2026-11-27 바닥 ② · ②-B (11-5): 능력치를 두 몫으로 적음 — a.stats(지금 값) 그대로 읽고, a.kept = 「한 일로 얻은 몫」(수행 · 퀘스트 · 리퀘스트 보상 · 선물). 레벨업 · 고비 보너스는 a.stats만
  function statGain(s, a, i, v) { if (!(i >= 0 && i < 5) || !(v === v)) return 0;   /* B-6: 능력치 번호가 없으면 아무것도 적지 않음 */ const cap = s.cfg.growth.statCap, b = a.stats[i]; a.stats[i] = Math.min(cap, b + Math.min(v, potRoom(s, a))); const d = a.stats[i] - b; (a.kept = a.kept || [0, 0, 0, 0, 0])[i] += d; return d; }
  // 고비 (2-3): 고비 레벨(growth.mileLv)에 닿으면 보너스(growth.milePts)를 a.bonus에 쌓음. 나누는 화면이 생길 때까지는 주력에 저절로 [임시]
  function mileBonus(s, a) {
    const G = s.cfg.growth, L = G.mileLv || [], P = G.milePts || [], k = L.indexOf(a.lv); if (k < 0) return 0;
    const pts = P[k] || 0; if (!pts) return 0;
    if (G.mileAuto === 0) { a.bonus = (a.bonus || 0) + pts; (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: null, week: s.week }); a.pts = (a.pts || 0) + pts; return pts; }   // 2026-12-01 61절 고-A: 나눌 점수로 쌓아 둠
    a.bonus = (a.bonus || 0) + pts; (a.bonusAt = a.bonusAt || []).push({ lv: a.lv, pts, to: a.core, week: s.week });
    a.stats[a.core] = Math.min(G.statCap, a.stats[a.core] + pts); return pts;
  }
  // 61절 3장 고비의 점수 나누기 — mileGive(s, aid, [힘, 민첩, 지력, 정신, 기교]) → { ok, why: nopts | over | cap | away | bad } · milePending(s) → [{ id, pts }]
  function mileGive(s, aid, arr) {
    const a = s.advs.find(x => x.id === aid); if (!a || !a.alive) return { ok: false, why: 'bad' };
    const P = Math.floor(a.pts || 0); if (P <= 0) return { ok: false, why: 'nopts' };
    if (!Array.isArray(arr) || arr.length !== 5 || arr.some(n => !(Number.isInteger(n) && n >= 0))) return { ok: false, why: 'bad' };
    const sum = arr.reduce((x, y) => x + y, 0); if (sum < 1 || sum > P) return { ok: false, why: sum < 1 ? 'bad' : 'over' };
    const cap = s.cfg.growth.statCap, H0 = a.ptsHeld || [0, 0, 0, 0, 0]; if (arr.some((n, i) => n && a.stats[i] + H0[i] + n > cap)) return { ok: false, why: 'cap' };
    if (a.state !== 'town') {   // 102절 (P-34 · 결정 42-198): 길드 밖(원정 · 수행 · 부상)이면 정해 둠 — 점수는 곧 빠지고(a.pts) 능력치는 돌아오는 순간(ptsHeldBeat) · 가고 있는 원정의 셈은 그대로
      const Hd = a.ptsHeld = H0.slice(); for (let i = 0; i < 5; i++) Hd[i] += arr[i]; a.pts = P - sum;
      log(s, `${a.name}의 보너스 ${sum}점을 정해 두었습니다 — 돌아오면 오릅니다. (${arr.map((n, i) => n ? `${STATS[i]} +${n}` : '').filter(Boolean).join(' · ')})`, 'grow', { who: [a.name] });   // [임시 글]
      return { ok: true, n: sum, left: a.pts, held: true };
    }
    const by = a.bonusBy = a.bonusBy || [0, 0, 0, 0, 0];
    for (let i = 0; i < 5; i++) if (arr[i]) { const v = Math.min(arr[i], potRoom(s, a)); a.stats[i] += v; by[i] += v; if (GON(s)) grewAdd(s, a, i, v, '직접'); }   /* 108절 3: 손의 점수 = 「직접」 */   // 고-B: a.kept에는 넣지 않음
    a.pts = P - sum; maxOf(s, a);
    log(s, `${a.name}의 보너스 ${sum}점을 나눴습니다. (${arr.map((n, i) => n ? `${STATS[i]} +${n}` : '').filter(Boolean).join(' · ')})`, 'grow', { who: [a.name] });   // [임시 글]
    return { ok: true, n: sum, left: a.pts };
  }
  function ptsHeldBeat(s) {   // 102절: 정해 둔 점수 — 그 사람이 길드에 돌아온 박자에 능력치를 올림(넘치는 몫은 나눌 점수로 되돌림)
    for (const a of s.advs) if (a.ptsHeld) {
      if (!a.alive) { delete a.ptsHeld; continue; } if (a.state !== 'town') continue;
      const Hd = a.ptsHeld, cap = s.cfg.growth.statCap, by = a.bonusBy = a.bonusBy || [0, 0, 0, 0, 0]; let n = 0, back = 0; delete a.ptsHeld;
      for (let i = 0; i < 5; i++) if (Hd[i]) { const m = Math.max(0, Math.min(Hd[i], cap - a.stats[i])), v = Math.min(m, potRoom(s, a)); a.stats[i] += v; by[i] += v; n += v; back += Hd[i] - m; if (GON(s)) grewAdd(s, a, i, v, '직접'); }
      if (back) a.pts = (a.pts || 0) + back; maxOf(s, a);
      log(s, `${J(a.name, '이', '가')} 돌아와 정해 둔 보너스 ${n}점이 올랐습니다.${back ? ` (한도를 넘은 ${back}점은 다시 나눌 수 있습니다)` : ''}`, 'grow', { who: [a.name] });   // [임시 글]
    }
  }
  const milePending = s => s.advs.filter(a => a.alive && Math.floor(a.pts || 0) > 0).map(a => ({ id: a.id, pts: Math.floor(a.pts) }));   // 고-E
  // 61절 4장 승급 시험 — a.trial = { g, from } · 그 사람의 리퀘스트 f_req_trial_E (본인 혼자 · 기한 없음 · 떨어지면 trial,retryWeeks 뒤)
  const TRIAL_KEY = ['', 'f_req_trial_E'];
  function trialOpen(s, a, n) {
    if (!a.trial) a.trial = { g: n, from: s.week };
    const key = TRIAL_KEY[n], d = NQ_BY[key]; if (!d) return;
    const R = reqOf(s); if (R.open.some(r => r.trial && r.who === a.id)) return;
    const r = { id: 'r' + (R.next++), key, state: 'open', stage: 1, who: a.id, party: [a.id], refused: {}, at: s.week, isNew: true, fails: 0, trial: true };
    R.open.push(r); reqLog(s, r, 'req', `${J(a.name, '이', '가')} ${GR[n]}급 승급 시험을 볼 수 있게 되었습니다: 「${reqName(s, r)}」`);   // [임시 글]
    const T = s.stats.trial = s.stats.trial || { open: 0, go: 0, ok: 0, first: null }; T.open++; if (T.first == null) T.first = s.week;
  }
  function trialPass(s, r) { const a = s.advs.find(x => x.id === r.who); if (!a || !a.alive) return; const T = s.stats.trial = s.stats.trial || { open: 0, go: 0, ok: 0, first: null }; T.ok++; gradeUp(s, a, (a.trial && a.trial.g) || a.grade + 1); }
  // 61절 1 · 2장 수행 — 훈련 허수아비(DECO dummy) · TRAIN 다섯 · train,* 설정
  const TRAIN = [
    { k: 'str', stat: 0, names: ['통나무 지기', '바위 지기'], giver: '굼바' }, { k: 'dex', stat: 1, names: ['숲길 달리기', '벼랑길 달리기'], giver: '사냥꾼' },
    { k: 'int', stat: 2, names: ['옛 글 읽기', '마석 문양 풀기'], giver: '헤르만' }, { k: 'wis', stat: 3, names: ['새벽 기도', '밤샘 기도'], giver: '세실리아' },
    { k: 'tec', stat: 4, names: ['자물쇠 따기', '눈 가리고 자물쇠 따기'], giver: '탐험가' } ];   // 2-1 [임시 이름]
  const TRAIN_BY = Object.fromEntries(TRAIN.map(x => [x.k, x]));
  const TC = s => s.cfg.train || {};
  const TV7 = s => (TC(s).v7 == null ? 1 : +TC(s).v7) > 0 && GON(s) && F2ON(s);   /* 162절 (42-502 · 42-505): ?v7=1의 판(성장 · 시설2 켜짐)만 — 자리 없음 · 마친 횟수만으로 단계(10번마다 · 3단계까지) · 2단계의 리퀘스트 없음 · train,v7 0이면 예전 규칙 */
  const TV7_MAX = s => TC(s).v7Lv || 3, TV7_BOT = s => TC(s).v7Bot || 2;   /* 162절: 단계의 끝 · 봇이 한꺼번에 보내는 수 [출발값] */
  const trainLvN = (s, k) => Math.min(TV7_MAX(s), 1 + Math.floor((((s.trainN || {})[k]) || 0) / (TC(s).upN || 10)));   /* 162절 가: 그 수행을 마친 횟수(길드 전체)로 정해지는 단계 */
  const trainLvOf = (s, k) => { const L = s.trainLv = s.trainLv || {}, v = L[k] || 1; return TV7(s) ? Math.max(v, trainLvN(s, k)) : v; };   /* 162절 가 [출발값]: 예전 저장 = max(지금 단계, 1 + 횟수/10의 몫 · 3까지) */
  const trainNm = (s, T, lv) => T.names[Math.min(T.names.length, Math.max(1, lv || 1)) - 1];   /* 210절 자 (K-116 · 42-671): V7도 그 단계의 이름(2단계면 「바위 지기」 · 162절 가의 「첫 이름 그대로」를 바꿈) — 이름이 둘뿐이라 3단계는 둘째 이름 */
  const trainSeats = s => TC(s).on ? (F2ON(s) ? F2V(s, 'trainSeats', 2) : placedN(s, 'dummy')) : 0;   // 허-B · 113절 가-6: 허수아비와 상관없이 fac2,trainSeats명
  const trainBusyN = s => s.advs.filter(a => a.alive && a.train && a.train.k !== 'scout').length;   /* 107절 3: 정찰은 수행의 자리를 쓰지 않음 */
  /* 181절 가 (42-543 · K-72): 침공과 겹치는 수행은 막음 — go 박자에 떠나면 침공의 박자보다 뒤에 끝나는가(V7 판 · 침공의 날이 잡혀 있을 때만 · 끝나는 박자 = 침공의 박자면 섬) */
  const trainLate = (s, go) => TV7(s) && raidWatch(s) && go + (TC(s).beats || BPW(s)) > raidDayT(s);
  function trainWhy(s, aid, k) {   // 수-B → null이면 보낼 수 있음
    const C = TC(s), T = TRAIN_BY[k], a = s.advs.find(x => x.id === aid); if (!C.on || !T) return 'off';
    if (!a || !a.alive) return 'away'; if (!F2ON(s) && !placedN(s, 'dummy')) return 'nodummy';
    if (a.train) return 'busy'; if (a.state === 'injured') return 'hurt';
    if (a.state !== 'town' || a.sub === 'prep' || reqReserved(s, a) || reqOf(s).open.some(r => r.state === 'active' && r.party.includes(a.id))) return 'away';
    if (trainLate(s, s.tick)) return 'raid';   /* 181절 (42-543): 지금 보내면 침공의 박자 뒤에 끝남 → 막음(봇도) */
    const lv = trainLvOf(s, k), cap = (C.cap || [])[lv - 1]; if (a.stats[T.stat] >= cap) return 'cap';   // 수-C: 바탕 능력치
    if (!TV7(s) && trainBusyN(s) >= trainSeats(s)) return 'full';   /* 162절 가: V7은 자리가 없음 */
    if (s.gold < (C.price || [])[lv - 1]) return 'gold';
    return null;
  }
  function trainSend(s, aid, k) {   // 수-D
    const why = trainWhy(s, aid, k); if (why) return { ok: false, why };
    const C = TC(s), T = TRAIN_BY[k], a = s.advs.find(x => x.id === aid), lv = trainLvOf(s, k), pr = C.price[lv - 1];
    s.gold -= pr; s.month.train = (s.month.train || 0) - pr;
    a.train = { k, lv, until: s.tick + (C.beats || BPW(s)) };
    if (F2ON(s)) { a.state = 'train'; a.sub = 'idle'; a.until = s.week + 1; lobLeave(s, a); }   /* 113절 가-6: 문으로 나가 1주 뒤 문으로 돌아옴 — 로비 · 「길드에 있는 사람」에서 빠짐 */
    log(s, `${J(a.name, '을', '를')} ${trainNm(s, T, lv)}에 보냈습니다. (한 주 · ${pr}G)`, 'grow', { who: [a.name] });   // [임시 글]
    const st = s.stats.train = s.stats.train || { n: 0, gold: 0, by: {} }; st.gold += pr;
    return { ok: true, until: a.train.until, price: pr };
  }
  const trainGainTxt = (got, full) => got < 1 ? '(높이에 닿음)' : `+${Math.round(got)}${got < full - 1e-9 ? ' (높이에 닿음)' : ''}`;   // 65절 나 (작업 규칙 4절: 보이는 수는 정수) — 높이에서 잘려 1 아래면 「(높이에 닿음)」
  function trainTick(s) {   // 수-F: 박자마다 — until에 닿은 사람
    for (const a of s.advs) {
      if (!a.train || a.train.k === 'scout' || s.tick + 1 < a.train.until) continue;   /* 107절 3: 정찰은 raidBeat가 */    // 그 박자가 끝날 때 닿으면 (보낸 때부터 70박자째) if (!a.alive) { delete a.train; continue; }
      const C = TC(s), T = TRAIN_BY[a.train.k], lv = a.train.lv || 1, cap = C.cap[lv - 1], v = Math.max(0, Math.min(C.gain[lv - 1], cap - a.stats[T.stat]));
      const nm = trainNm(s, T, lv), got = v > 0 ? growStat(s, a, T.stat, v, nm, true, null, cap) : 0; potOpen(s, a, T.stat); delete a.train; maxOf(s, a);
      if (a.state === 'train') { a.state = 'town'; a.sub = 'idle'; a.until = 0; a.readyT = s.tick; a.lookT = s.tick; if (TD(s)) { a.lob = null; const L = lobInit(s, a, true); L.run = [{ k: 'walk', to: LMAP().doorIn }, { k: 'settle' }]; } }   /* 113절 가-6: 문으로 돌아옴 */   /* 108절 2: 수행 — 주 능력이면 별 [임시] */
      if (C.attach) a.attach = Math.min(100, a.attach + C.attach);
      const N = s.trainN = s.trainN || {}; N[T.k] = (N[T.k] || 0) + 1; a.trainDone = (a.trainDone || 0) + 1;
      log(s, `${J(a.name, '이', '가')} ${nm}${J(nm, '을', '를').slice(nm.length)} 마쳤습니다. (${STATS[T.stat]} ${trainGainTxt(got, C.gain[lv - 1])})`, 'grow', { who: [a.name] });   // [임시 글] · 65절 나: 수는 정수로 (셈은 그대로)
      const E = s.trainEnd = s.trainEnd || []; E.push({ id: a.id, k: T.k, gain: got, full: C.gain[lv - 1], w: s.week }); if (E.length > 20) E.shift();
      if (TV7(s)) { const L = s.trainLv = s.trainLv || {}, was = Math.max(L[T.k] || 1, Math.min(TV7_MAX(s), 1 + Math.floor((N[T.k] - 1) / (C.upN || 10)))), now = Math.max(was, trainLvN(s, T.k)); if (now > was) { L[T.k] = now;   /* 162절 가: 10번째를 마친 때 오름 · 이미 나가 있는 사람은 보낸 때의 단계 그대로 */
        const n0 = trainNm(s, T, was), n1 = trainNm(s, T, now); log(s, `${J(n0, '이', '가')} ${now}단계${n1 !== n0 ? ` 「${n1}」` : ''}로 자랐습니다. (한 번에 +${C.gain[now - 1]} · ${C.price[now - 1]}G · ${C.cap[now - 1]}까지)`, 'grow', { done: true });   // [임시 글]
        const U = s.trainUp = s.trainUp || []; U.push({ k: T.k, lv: now, w: s.week }); if (U.length > 20) U.shift(); } }
      const st = s.stats.train = s.stats.train || { n: 0, gold: 0, by: {} }; st.n++; st.by[T.k] = (st.by[T.k] || 0) + 1;
    }
  }
  function trainUpDone(s, key) {   // 올-C: 2단계의 리퀘스트를 해냄
    const k = key.replace('f_req_train_', ''), T = TRAIN_BY[k]; if (!T || TV7(s)) return; const C = TC(s), L = s.trainLv = s.trainLv || {}, lv = Math.min(C.maxLv || 2, (L[k] || 1) + 1); if (lv <= (L[k] || 1)) return;
    L[k] = lv; log(s, `${STATS[T.stat]}의 수행이 「${T.names[lv - 1]}」로 자랐습니다. (한 번에 +${C.gain[lv - 1]} · ${C.price[lv - 1]}G · ${C.cap[lv - 1]}까지)`, 'grow', { done: true });   // [임시 글]
    const U = s.trainUp = s.trainUp || []; U.push({ k, lv, w: s.week }); if (U.length > 20) U.shift();
  }
  function gainXp(s, a, xp) {
    const G = s.cfg.growth, cu = catchUp(s, a); if (cu) { xp *= 1 + cu; a.cuW = s.week; }
    { const A = s.cfg.adv, age = s.week - (a.joined || 0), T = A.newXp != null ? A.newXp : NEWXP; if (T && !a.home) { if (Array.isArray(T)) { const t = T.find(x => age < x[0]); if (t) xp *= t[1]; } else if (age < (A.newWeeks || 4)) xp *= T; } }   // 2026-11-24 신입 경험치 (사용자 약한 단계 ①): 합류 뒤 1~4주 ×3 · 5~8주 ×2 · 9~12주 ×1.5, 창립 멤버 제외. 끄려면 adv.newXp = 0
    if (AC(s).newXp && attachStep(a) >= 1) xp *= 1 + AC(s).newXp;   // 60절 칸-C: 애착 20 이상 = 새내기 (새 종이 · 옛 길 모두)
    a.xp += xp; a.xpGot = (a.xpGot || 0) + xp;   // xpGot: 확인용(번 경험치의 합)
    for (;;) {
      const need = G.lvA * Math.pow(a.lv, G.lvB);
      if (a.xp < need) break;
      if (a.lv >= lvCapOf(s, a)) { a.bank += a.xp; a.xp = 0; break; }
      a.xp -= need; a.lv++; if (a.lv % 5 === 0) remember(s, a, 'grow', { what: 'lv', lv: a.lv });
      if (GON(s)) growLvUp(s, a, G);   /* 108절 1 (grow,on 1): handLvGrow · 지금 갈래 대신 이 규칙 하나 */
      else if (HON(s)) handLvGrow(s, a, G);   // 살리기 규-2: 레벨마다 나눌 점수 · 고비 없음
      else {
      const gr = growthOf(a, s), sm = starMul(s, a);
      for (let i = 0; i < 5; i++) a.stats[i] = Math.min(G.statCap, a.stats[i] + gr[i] * sm);
      mileBonus(s, a);
      }   // 2026-11-27 바닥 ②: 고비 보너스 (최대 체력이 늘면 다음 maxOf에서 늘어난 만큼 지금 체력에도 더해짐)
      // 같은 주에 여러 번 오르면 한 줄로 합침 (Lv 1 → 3)
      const lp = s.log.slice(0, 30).find(e => e.week === s.week && e.lvAdv === a.id);
      if (lp) { lp.lvTo = a.lv; lp.text = `${a.name}의 레벨이 올랐습니다. (Lv ${lp.lvFrom} → ${a.lv})`; }
      else log(s, `${a.name}의 레벨이 올랐습니다. (Lv ${a.lv - 1} → ${a.lv})`, 'grow', { who: [a.name], lvAdv: a.id, lvFrom: a.lv - 1, lvTo: a.lv });
      sk2Env(s, a);   /* 115절 가-3: envLv에 닿으면 환경 스킬 한 번 */
    }
  }
  function tryGradeUp(s, a) {
    const lvReq = s.cfg.growth.gradeLv || [0, 4, 10, 18, 26, 35, 45], achReq = s.cfg.growth.gradeAch || [0, 4, 5, 7, 7, 10, 10]; const n = a.grade + 1;   // 2026-11-20 사용자 결정 B: balance.csv growth.gradeLv · gradeAch (E급 Lv4 · 실적 4)
    if (n > 6 || n > s.grade + 1 || n === 6) return;   // 2026-11-12: 모험가 등급 상한 = 길드 등급 + 1 (1년 차 F급 길드에서도 E급 승급)
    if (a.lv >= lvReq[n] && a.ach >= achReq[n]) {
      if (n === 1 && (s.cfg.trial || {}).on) { trialOpen(s, a, n); return; }   // 2026-12-01 61절 시-A: E급은 시험을 봄 (D급 이상은 옛 규칙 — 명세 9장)
      gradeUp(s, a, n);
    }
  }
  function gradeUp(s, a, n) {   // 시-F: 지금의 승급 처리 그대로
    {
      const gb = (s.cfg.growth.gradeStat || [])[n] || 0, cap = s.cfg.growth.statCap;   // 2026-11-12: 승급 보너스 = 능력치 5개에 각각 고정값
      for (let i = 0; i < 5; i++) a.stats[i] = Math.min(cap, a.stats[i] + Math.min(gb, potRoom(s, a)));
      a.grade = n; a.ach = 0; delete a.trial; if (a.career) a.career.push({ week: s.week, text: `${GR[n]}급 모험가로 승급` }); remember(s, a, 'grow', { what: 'grade', g: GR[n] }); log(s, `${J(a.name, '이', '가')} ${GR[n]}급 모험가가 되었습니다.`, 'grow', { who: [a.name], gup: { id: a.id, g: n, bonus: gb } }); }   // gup: 축하 팝업용
  }

  // ---------- 직업과 전직 (M3-1 성장 · M3-2 전직) ----------
  // 능력치 index: 0 힘 1 민첩 2 지력 3 정신 4 기교. 수치는 기획서 7.5의 [가안].
  const CLASS2 = [ // [이름, 조건, 종결]
    ['광전사', { 0: 50 }, true], ['사냥꾼', { 1: 50 }, true], ['괴도', { 4: 50 }, true], ['마도사', { 2: 50 }, false], ['신관', { 3: 50 }, false],
    ['레인저', { 0: 35, 1: 35 }], ['마검사', { 0: 40, 2: 30 }], ['기사', { 0: 30, 3: 40 }], ['쌍검사', { 0: 30, 4: 40 }], ['마궁사', { 1: 40, 2: 30 }],
    ['수도사', { 1: 35, 3: 35 }], ['추적자', { 1: 30, 4: 40 }], ['점성술사', { 2: 40, 3: 30 }], ['연금술사', { 2: 35, 4: 35 }], ['광대', { 3: 30, 4: 40 }]
  ].map(([name, req, fin]) => ({ name, req, fin: !!fin, line: Object.keys(req).map(Number) }));
  const CLASS3 = [ // 3차 심화: [2차, 3차, 조건, 마을 건물]
    ['레인저', '레인저 로드', { 0: 60, 1: 60 }, '사냥꾼 조합'], ['마검사', '마검성', { 0: 70, 2: 55 }, '마법 학원'], ['기사', '성기사', { 0: 55, 3: 70 }, '성당'],
    ['쌍검사', '검무사', { 0: 55, 4: 70 }, '투기장'], ['마궁사', '마궁성', { 1: 70, 2: 55 }, '마법 학원'], ['수도사', '권성', { 1: 60, 3: 60 }, '수련원'],
    ['추적자', '저격수', { 1: 70, 4: 55 }, '망루'], ['마도사', '대마도사', { 2: 80 }, '마탑'], ['점성술사', '예언자', { 2: 55, 3: 70 }, '천문대'],
    ['연금술사', '연성술사', { 2: 70, 4: 55 }, '연금 공방'], ['신관', '대신관', { 3: 80 }, '대성당'], ['광대', '바드', { 3: 70, 4: 55 }, '극장']
  ].map(([from, name, req, town]) => ({ from, name, req, town, line: Object.keys(req).map(Number) }));
  const ATTACH_TITLE = ['방랑자', '신입', '동반자', '마을의 수호자'];
  const attachTier = a => a.attach >= 90 ? 3 : a.attach >= 60 ? 2 : a.attach >= 30 ? 1 : 0;
  // ---------- 2026-12-01 넘김 글 60절 · 명세 「애착」 1 ~ 4장: 다섯 칸(attach,step) · 넘는 순간 · 20 새내기 · 40 단골 · 60 바람 · 80 정착 (100은 짓지 않음) ----------
  //   옛 attachTier(30 · 60 · 90)는 그것을 쓰는 옛 규칙(전직 수락 등)을 위해 그대로 둠 (칸-A)
  const ASTEP = () => { const v = ((GD.balance || {}).attach || {}).step; return Array.isArray(v) && v.length ? v : [20, 40, 60, 80, 100]; };
  const STEP_NAME = ['', '새내기', '단골', '바람', '정착', ''];   // 7장
  const STEP_GOT = ['', '경험치 +10%', '길드의 값을 1G 싸게 느낌', '부탁 하나', '매주 소재 1개 · 후배를 따라감', ''];   // 칸-H [임시 글]
  const AC = s => s.cfg.attach || {};   // 끄는 스위치(도구 안에서만): wish 0 · escort 0 · habit 0 · settle 0
  const attachStep = a => { const T = ASTEP(); let k = 0; while (k < T.length && (a.attach || 0) >= T[k]) k++; return k; };   // 칸-A: 0 ~ 5
  function attachInfo(a) {   // 칸-H → { step, name, next, nextAt, got: [받은 것의 글] }
    const T = ASTEP(), k = attachStep(a);
    return { step: k, name: STEP_NAME[k] || '', next: k < T.length ? (STEP_NAME[k + 1] || '') : null, nextAt: k < T.length ? T[k] : null, got: STEP_GOT.slice(1, k + 1).filter(Boolean) };
  }
  function attachScan(s) {   // 칸-B: 문턱을 처음 넘는 순간 한 번 (애착이 내려가도 넘은 칸은 다시 알리지 않음 — a.stepMax) · 바-B: 60을 넘었으면 부탁
    for (const a of s.advs) {
      if (!a.alive) continue; const k = attachStep(a); if (a.stepMax == null) a.stepMax = k;
      while (a.stepMax < k) {
        const t = ++a.stepMax; potOpenTop(s, a); /* 178절 라 ① */ if (t > 4) continue; const nm = STEP_NAME[t];
        log(s, `${J(a.name, '이', '가')} 길드의 ${J(nm, '이', '가')} 되었습니다.`, 'grow', { who: [a.name] });   // [임시 글]
        (a.career = a.career || []).push({ week: s.week, text: `애착 ${ASTEP()[t - 1]}: ${nm}` });
        const U = s.attachUp = s.attachUp || []; U.push({ id: a.id, step: t, w: s.week }); if (U.length > 20) U.shift();
      }
      if (k >= 3) wishOpen(s, a);
    }
  }
  //   바람 (3장): 올 때 a.wish60 = 성향 · 씀씀이 · 사교의 것 셋 가운데 하나 — 판의 난수(s.R)를 쓰지 않고 씨앗과 id로 (바-A)
  function wishOf60(s, a) {
    if (a.wish60) return a.wish60;
    let h = Math.imul(((s.seed || 0) ^ Math.imul((a.id || 0) + 1, 0x9e3779b1)) >>> 0, 0x85ebca6b) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
    return (a.wish60 = ['w_r' + a.risk, 'w_s' + a.spend, 'w_c' + a.social][h % 3]);
  }
  const wishSt = s => { const W = s.stats.wish60 = s.stats.wish60 || { open: 0, done: 0, by: {} }; return W; };   // 바-F
  function firstTidOf(a) {   // 바-C 「처음 그 자리」: 처음 해낸 틀 (a.firstTid — 없으면 a.first의 가장 이른 것)
    if (a.firstTid) return a.firstTid;
    const E = Object.entries(a.first || {}).sort((x, y) => x[1] - y[1]); return E.length ? E[0][0].slice(0, E[0][0].lastIndexOf(':')) : null;
  }
  function bestMate(s, a) { let b = null, v = -1; for (const m of aliveAdvs(s)) { if (m.id === a.id) continue; const r = relOf(s, a.id, m.id); if (r > v) { v = r; b = m; } } return b ? b.id : null; }   // 「같이 가고 싶은 사람」: 가장 친한 동료
  function wishOpen(s, a) {   // 바-B: 한 사람에 한 번 · 기한 없음 · 거절하면 adv와 같은 쉬는 기간(refuseCool) 뒤 다시
    if (AC(s).wish === 0 || a.wishDone != null || !a.alive || (s.tut && !s.tut.base) || tutR(s)) return;   /* 80절 튜-규-E: 두 달 동안 부탁 없음 */
    const R = reqOf(s); if (R.open.some(r => r.wish && r.who === a.id) || (a.wishCool || 0) > s.week) return;
    const d = NQ.find(x => x.owner === wishOf60(s, a)); if (!d) return;
    const r = { id: 'r' + (R.next++), key: d.id, state: 'open', stage: 1, who: a.id, party: d.party ? [a.id] : [], refused: {}, at: s.week, isNew: true, fails: 0, wish: true };
    if (d.goal === 'firstLv3') r.tid = firstTidOf(a); if (d.goal === 'withBest') r.mate = bestMate(s, a);
    R.open.push(r); reqLog(s, r, 'req', `${J(reqGiver(s, r), '이', '가')} 리퀘스트를 맡겼습니다: 「${reqName(s, r)}」`);
    const Q = s.funSay = s.funSay || []; Q.push({ id: a.id, text: '마스터, 부탁이 하나 있어요.' }); if (Q.length > 20) Q.shift();   // [임시 글]
    const W = wishSt(s), B = W.by[d.owner] = W.by[d.owner] || { open: 0, done: 0 }; W.open++; B.open++;
  }
  function wishFin(s, r) {   // 바-D: 이루면 — 능력치 선물은 리퀘스트 보상(giftStat:1)의 길 · 애착 +attach,wishAttach · 경력 · a.wishDone
    const a = s.advs.find(x => x.id === r.who); if (!a) return; const d = NQ_BY[r.key];
    a.wishDone = s.week; const n = AC(s).wishAttach || 0; if (n) a.attach = Math.min(100, a.attach + n);
    (a.career = a.career || []).push({ week: s.week, text: `바람을 이룸: ${reqName(s, r)}` });
    const W = wishSt(s), B = W.by[d.owner] = W.by[d.owner] || { open: 0, done: 0 }; W.done++; B.done++;
  }
  function wishPaper(s, q, party) {   // 바-E: 받아 둔 「의뢰서」 부탁 넷 — 조건에 맞는 종이를 해내면 그 자리에서 (받기 전에 해낸 것은 세지 않음)
    const R = reqOf(s);
    for (const r of R.open.slice()) {
      if (!r.wish || r.state !== 'open') continue; const d = NQ_BY[r.key]; if (!d || d.type !== 'wish') continue;
      const a = party.find(m => m.id === r.who); if (!a) continue; let ok = false;
      if (d.goal === 'firstLv3') ok = q.boss == null && q.lv === 3 && (r.tid == null || q.tid === r.tid);
      else if (d.goal === 'solo2') ok = party.length === 1 && q.boss == null && q.lv >= 2;
      else if (d.goal === 'withBest') { if (r.mate == null || !s.advs.some(b => b.id === r.mate && b.alive)) r.mate = bestMate(s, a); ok = r.mate != null && party.some(m => m.id === r.mate); }
      else if (d.goal === 'party3') ok = party.length >= 3;
      if (ok) reqComplete(s, r, party);
    }
  }
  function wishGive(s, a, how) {   // 바-C 「모아 둔 돈의 쓸 곳」(위시리스트를 사서 건넴 — 비어 있으면 선물로) · 「고향에 보낼 것」(선물 하나)
    const r = reqOf(s).open.find(x => x.wish && x.who === a.id && x.state === 'open'); if (!r) return; const d = NQ_BY[r.key];
    if ((d.goal === 'wishBuy' && (how === 'buy' || !wishOf(s, a))) || (d.goal === 'gift' && how === 'gift')) reqComplete(s, r, null);
  }
  const bowlsAll = s => MO(s) ? bowlsSim(s) : Object.values(s.bowls || {}).reduce((t, L) => t + L.reduce((u, b) => u + (b.n || 0), 0), 0);   // 「한턱 내고 싶어요」: 창고의 그릇
  function takeBowls(s, n) { if (MO(s)) { takeBasic(s, n, true); return; } while (n > 0) { let o = null; for (const k in s.bowls || {}) for (const b of s.bowls[k]) if (b.n > 0 && (!o || b.w < o.w)) o = b; if (!o) break; o.n--; n--; } }
  function settleWeekly(s) {   // 칸-F: 정착한 사람(town,residentAttach 이상)은 주가 바뀔 때 소재 1개 — 그 사람이 가장 최근에 해낸 틀의 소재 · 기록 없이
    if (AC(s).settle === 0 || !AC(s).step) return; const T = s.cfg.town.residentAttach;
    for (const a of s.advs) { if (!a.alive || a.attach < T || !a.lastTid) continue; const m = baseMatOf(QBYID[a.lastTid]); if (!m) continue; s.mats[m] = (s.mats[m] || 0) + 1; s.knownMats[m] = true; s.stats.settleMat = (s.stats.settleMat || 0) + 1; }
  }
  function lvCapOf(s, a) { const C = s.cfg.growth.lvCap; return a.fin || a.stage >= 3 ? C[C.length - 1] : C[a.stage - 1]; }   // 2026-11-27 바닥 ② · ②-L: 끝값을 설정표의 마지막(70)으로 — 예전 50 고정
  // 레벨업 1회 성장치: 1차 주력 2.0·나머지 0.4 / 2차 특화 2.4·0.525 / 2차 조합 1.8·1.8·0.3 / 3차 심화 2.2·2.0(특화 2.8)·나머지 합 1.3
  const CORE1 = () => { const v = GD.balance && GD.balance.growth && GD.balance.growth.core1; return v != null ? v : 2.0; };   // 2026-11-27 바닥 ② · ②-B (2-3): 1차 직업의 주력 2.0 → growth.core1 (1.0). 2 · 3차는 이번에 바꾸지 않음
  function growthOf(a, s) {
    const g = [0, 0, 0, 0, 0], L = a.line || [a.core];
    const c1 = s && s.cfg.growth.core1 != null ? s.cfg.growth.core1 : CORE1();
    if (a.stage === 1) { for (let i = 0; i < 5; i++) g[i] = i === a.core ? c1 : 0.4; return g; }
    if (a.stage === 2) { for (let i = 0; i < 5; i++) g[i] = L.length === 1 ? (L.includes(i) ? 2.4 : 0.525) : (L.includes(i) ? 1.8 : 0.3); return g; }
    if (L.length === 1) { for (let i = 0; i < 5; i++) g[i] = L.includes(i) ? 2.8 : 0.325; return g; }
    for (let i = 0; i < 5; i++) g[i] = i === L[0] ? 2.2 : i === L[1] ? 2.0 : 1.3 / 3;
    return g;
  }
  const meets = (a, req) => Object.keys(req).every(k => a.stats[k] >= req[k]);
  // 지금 제안할 수 있는 직업 (조건 충족 + 추가 조건). locked: 능력치는 됐지만 추가 조건이 없는 직업
  function promoOptions(s, a) {
    const out = [], locked = [];
    if (!a.alive) return { out, locked };
    if (a.stage === 1) {
      for (const c of CLASS2) if (meets(a, c.req)) (s.built['관리소'] ? out : locked).push({ name: c.name, need: '모험가 관리소' });
    } else if (a.stage === 2 && !a.fin) {
      const c = CLASS3.find(x => x.from === a.cls);
      if (c && meets(a, c.req)) locked.push({ name: c.name, need: c.town + ' (마을 건물, 3차 프로토타입)' });
    }
    const margin = n => { const c = CLASS2.find(x => x.name === n); return c ? Object.keys(c.req).reduce((t, k) => t + a.stats[k] - c.req[k], 0) : 0; };
    out.sort((x, y) => margin(y.name) - margin(x.name));
    return { out, locked };
  }
  // 매달: 조건을 채운 모험가를 리나가 제안 목록에 올린다
  function proposeClasses(s) {
    if (tutR(s)) return;   // 80절 튜-규-E: 두 달 동안 전직 제안 없음
    s.proposals = s.proposals || []; s.discovered = s.discovered || {}; if (s.fame == null) s.fame = 0;
    for (const a of s.advs) {
      if (!a.alive) continue;
      const { out, locked } = promoOptions(s, a);
      for (const o of out.concat(locked)) if (!s.discovered[o.name]) { s.discovered[o.name] = s.week; log(s, `새 직업의 길을 찾았습니다: ${o.name} (${a.name})`, 'unlock', { who: [a.name] }); }
      if (!out.length || s.week < (a.promoCool || 0) || s.proposals.some(p => p.id === a.id)) continue;
      s.proposals.push({ id: a.id, opts: out.map(o => o.name), week: s.week, to: a.stage + 1 });
      log(s, `${J(a.name, '이', '가')} ${a.stage + 1}차 전직 조건을 채웠습니다. 접수원이 전직을 제안합니다.`, 'promo', { who: [a.name] });
    }
  }
  // 길드 마스터의 결정: cls = 고른 직업 이름, null = 보류
  function decidePromotion(s, id, cls) {
    const pi = s.proposals.findIndex(p => p.id === id); if (pi < 0) return null;
    const p = s.proposals[pi]; s.proposals.splice(pi, 1);
    const a = s.advs.find(x => x.id === id); if (!a || !a.alive) return null;
    if (!cls) { a.promoCool = s.week + 12; log(s, `${a.name}의 전직 제안을 보류했습니다. (3개월 뒤 다시 제안)`, 'promo', { who: [a.name] }); return { held: true }; }
    const base = [0.40, 0.65, 0.90, 1.00][attachTier(a)], chance = Math.min(1, base * (p.to === 2 ? 1.2 : 0.9) + (upg(s, '관리소') ? (s.cfg.promo.upAccept || 0.1) : 0));   // 관리소 업그레이드 +10%p
    if (s.R() > chance) {
      a.promoCool = s.week + 12; a.career.push({ week: s.week, text: `${cls} 전직 제안을 거절` });
      log(s, `${J(a.name, '이', '가')} ${cls} 전직을 거절했습니다. (수락 확률 ${Math.round(chance * 100)}%, 3개월 뒤 다시 제안)`, 'promo', { who: [a.name] });
      return { accepted: false, chance };
    }
    promote(s, a, cls); return { accepted: true, chance };
  }
  function promote(s, a, name) {
    const c2 = CLASS2.find(x => x.name === name), c3 = CLASS3.find(x => x.name === name), c = c2 || c3; if (!c) return;
    const from = a.cls;
    a.stage = c2 ? 2 : 3; a.cls = name; a.line = c.line.slice(); a.fin = !!(c2 && c2.fin);
    for (const k of a.skills) if (a.line.includes(k.line)) k.form = name; // 바탕 능력치가 새 직업 조건에 있는 스킬만 진화
    a.career.push({ week: s.week, text: `${from} → ${name} 전직` }); remember(s, a, 'grow', { what: 'class', cls: name });
    const lastJ = (name.charCodeAt(name.length - 1) - 0xac00) % 28; // ㄹ 받침(8)이거나 받침이 없으면 '로'
    log(s, `${J(a.name, '이', '가')} ${name}${lastJ === 0 || lastJ === 8 ? '로' : '으로'} 전직했습니다!`, 'promo', { who: [a.name], done: true });
    const bank = a.bank; a.bank = 0; if (bank > 0) gainXp(s, a, bank); // 상한에 막혀 쌓아 둔 경험치 반영
  }
  // 예전 저장 데이터 보정
  function migrate(s) {
    s.proposals = s.proposals || []; s.discovered = s.discovered || {}; s.knownMats = s.knownMats || {}; s.seenMons = s.seenMons || {}; if (s.fame == null) s.fame = 0;
    s.mats = s.mats || {}; s.up = s.up || {};
    for (const a of s.advs || []) if (a.stats && 'undefined' in a.stats) { delete a.stats.undefined; if (a.kept) delete a.kept.undefined; }   // B-6: 물건이 선물의 길로 나가 stats에 적힌 빈 칸을 지움
    for (const a of s.advs || []) sk2Ensure(s, a);   /* 115절: 옛 저장은 직업 스킬을 타고남으로 */
    for (const a of s.advs || []) likeOf(s, a);   // 50절 좋-C: 옛 저장은 같은 식으로 채움
    for (const a of s.advs || []) { wishOf60(s, a); if (a.stepMax == null) a.stepMax = attachStep(a); }   // 60절 바-A: 옛 저장도 같은 식 · 넘은 칸은 알리지 않음 (60 이상이면 부탁은 올라옴)
    if (!s.shopOpen && (s.townUnlock || {}).smith) shopSync(s, true);
    for (const w in AG) agOf(s, w);
    if (!s.set2) { s.set2 = {}; for (let g = 0; g < 5; g++) { const B = (s.boss || {})[g]; if (B && B.state === 'done') s.set2[g] = B.doneW != null ? B.doneW : s.week; } }   // 59절 열-A: 옛 저장   // 56절 건-A: 옛 저장은 0으로   // 54절: 옛 저장은 지금 인구로 품목을 적어 둠 (기록 없이)
    if (!s.houses) initHouses(s);   // 2026-11-13 민가 도입 전 저장: 지금 인구로 초가를 지어 줌
    if (!s.unlock && s.place) {   // 2026-11-13 설비 해금 도입 전 저장: 이미 놓은 테이블 수 · 장식은 열린 것으로 둠
      const nt = s.place.items.filter(it => it.id === 'table').length; s.unlock = { table: Math.max(2, Math.min(4, nt)), deco: {} };
      for (const it of s.place.items) if (it.id !== 'table') s.unlock.deco[it.id] = true;
    }
    if (!s.place) {   // 2026-11-12 자유 배치 도입 전 저장: 그때 있던 테이블(등급별 2·3·4세트)을 예전 자리에 무료로 놓아 줌
      s.place = { items: [], next: 1 }; const n = 2 + (s.grade >= 1 ? 1 : 0) + (s.grade >= 2 ? 1 : 0);
      for (const [gx, gy] of OLD_TABLES.slice(0, n)) s.place.items.push({ uid: s.place.next++, id: 'table', gx, gy });
    }
    if (!s.expireV) { s.expireV = 1; for (const q of s.board || []) q.posted = s.week; }   // 2026-11-12 의뢰 기한 도입 전 저장: 게시판 의뢰가 한꺼번에 만료되지 않게 기한을 새로 시작
    if (!s.dishes) { s.dishes = {}; for (let g = 0; g < 7; g++) DISH.filter(d => d.g === g && (d.tier || 1) < 3).slice(0, s.meals[g] || 0).forEach(d => { s.dishes[d.name] = s.week || 1; }); }
    for (const k in s.dishes) if (s.dishes[k] === 0) s.dishes[k] = 1;   // 84절 P-16: 첫 주(0주)에 발견해 0으로 적힌 요리를 1로 — 읽는 쪽이 참 · 거짓으로 읽어 「모르는 요리」였음 (뒤의 syncMeals가 s.meals를 다시 셈)   // 예전 저장: 등급별 해금 수 → 앞에서부터 그만큼 발견한 것으로
    syncMeals(s);
    for (const o of s.orders || []) if (o.target == null && o.n != null) { const back = Math.max(0, (o.n - (o.got || 0)) * (o.price || 0)); s.gold += back; o.target = o.n; o.mult = s.cfg.econ.orderMult != null ? s.cfg.econ.orderMult : 1.5; delete o.n; delete o.price; }   // 2026-11-19 결정 41: 예전 선지급 발주 → 남은 선지급을 돌려주고 같은 개수를 목표 재고로 하는 상시 발주
    s.ui = s.ui || {}; if (s.ui.expView === undefined) s.ui.expView = null; // 예전 저장에는 화면 배치가 없음
    for (const a of s.advs) {
      if (!Array.isArray(a.eq)) { const g = a.gear == null ? -1 : a.gear; a.eq = [g, g, g]; }   // 2026-11-18 대장간: 장비 3칸 이전 저장 = 한 벌 등급을 세 칸에 그대로
      if (!a.cls1) a.cls1 = CLASS1[a.core];
      if (!a.line) a.line = [a.core];
      if (a.fin == null) a.fin = false;
      if (!a.skills) a.skills = [{ line: a.core, form: a.cls1 }];
      if (!a.career) a.career = [{ week: a.joined || 0, text: '길드에 처음 옴' }];
      if (a.promoCool == null) a.promoCool = 0;
      if (a.pots == null) a.pots = 0;   // 전투 도입 전 저장
      if (a.contract === undefined) a.contract = null; if (!a.earn) a.earn = [];   // 2026-11-17 경제 개편 V2 전 저장: 모두 자유 모험가 (강제 고용 · 소급 급여 없음)
    }
    for (const k of ['combat', 'combatWin', 'injuries', 'deaths', 'potions']) if (s.stats[k] == null) s.stats[k] = 0;
    if (s.uidNext == null) { s.uidNext = 1; s.settled = {}; s.paidMonth = {}; }   // 2026-11-17 경제 개편 V2: 정산 1회 보장 (진행 중이던 원정은 번호 없이 예전처럼 정산)
    if (s.filterV !== 2) {   // 예전 슬라이더(0~10) → 버튼 4단계: 0 없음, 1~2 적게, 3~6 보통, 7~10 우선
      s.filter = s.filter.map(v => v <= 0 ? 0 : v <= 2 ? 1 : v <= 6 ? 2 : 4);
      if (!s.filter.slice(0, s.grade + 1).some(v => v > 0)) s.filter[s.grade] = 4;
      s.filterV = 2;
    }
    if (RTON(s)) rtOldTower(s);   /* 188절 가 */
    lobMend(s);   /* 211절: 막힌 줄의 칸을 풂 */
    return s;
  }

  // ---------- 플레이어 행동 ----------
  // 칸 배분 바꾸기. 열린 등급이 모두 0(없음)이 되면 거절하고 false
  function setFilter(s, weights) {
    const next = weights.map((w, g) => g <= s.grade ? Math.max(0, w) : 0);
    if (!next.some(w => w > 0)) return false;
    s.filter = next; return true;
  }
  // 새 등급이 열리면 그 등급만 "우선"(4), 기존 등급 값은 그대로
  function openGrades(s, g0) { for (let g = g0 + 1; g <= s.grade; g++) s.filter[g] = FILTER_W[3]; }
  // 의뢰 기한 (2026-11-12, docs/design/popup_board.md 10장): 게시 후 expireWeeks 주 동안 아무도 받지 않으면 사라지고 신뢰도 하락
  const expireWeeks = s => (s.cfg.quest.expireWeeks || 4) + (upg(s, '게시판') ? (s.cfg.quest.upBoardWeeks || 1) : 0);   // 게시판 업그레이드 +1주
  function expireQuests(s) {
    const W = expireWeeks(s), dt = s.cfg.quest.trustExpire != null ? s.cfg.quest.trustExpire : 1;
    for (let i = s.board.length - 1; i >= 0; i--) {
      const q = s.board[i]; if (q.gq != null || q.nw || s.week - q.posted < W) continue;   // 새 종이는 만료 없음 (③-C)   // 길드 의뢰 카드는 gqWeekly
      s.board.splice(i, 1); s.month.expired = (s.month.expired || 0) + 1;
      log(s, `${qn(q)} 의뢰가 기한(${W}주)이 지나 게시판에서 사라졌습니다.`, 'expire');
    }
  }
  function withdrawQuest(s, qid) {
    const i = s.board.findIndex(q => q.id === qid); if (i < 0) return false;
    if (s.board[i].gq != null) return gqCancel(s, s.board[i].gq).ok;   // 길드 의뢰는 위약금 없이 거둠
    const q = s.board[i];
    s.board.splice(i, 1);   // 2026-11-27 V6 6-4 · 7-4: 「의뢰서 떼기」 — 위약금(보상의 10%) · 신뢰도 −2를 없앰. 뗀 종이가 다시 붙는 규칙은 바닥 공사에서
    log(s, `${qn(q)} 의뢰서를 게시판에서 뗐습니다.`, 'withdraw');
    return true;
  }
  function debugSetGrade(s, g) { const ng = Math.max(0, Math.min(6, g)); for (let k = s.grade + 1; k <= ng; k++) s.fame = ((s.fame || 0) + s.cfg.fame.gradeUp[k]); const g0 = s.grade; s.grade = ng; openGrades(s, g0); log(s, `[디버그] 길드 등급을 ${GR[s.grade]}로 바꿨습니다.`, 'debug'); }

  // ---------- 진행 ----------
  function generateQuests(s) {
    if (s.week % WPM === 0) s.x2Owed = hasDeco(s, 'trophy') ? (s.cfg.deco.x2PerMonth || 0) : 0;
    const Q = s.cfg.quest, T = s.cfg.town;
    const mult = T.inflowMult[popStage(s)] * (0.7 + 0.6 * s.trust / 100) * (1 + 0.1 * s.grade) * (1 + 0.1 * Math.min(1, effN(s, '접수대')));
    const n = Math.round(Q.perMonth * mult / WPM + s.R() * 0.5);
    const cap = boardCap(s);
    // 필터: 등급별 칸 배분
    const tot = s.filter.slice(0, s.grade + 1).reduce((a, b) => a + b, 0) || 1;
    const quota = boardQuota(s);
    for (let i = 0; i < n; i++) {
      let r = s.R() * tot, g = 0; for (; g <= s.grade; g++) { r -= s.filter[g]; if (r <= 0) break; } g = Math.min(g, s.grade);
      if (g === 0 && NWQ(s)) continue;   // 2026-11-27 바닥 5: F급은 새 틀이 채움 (boardFill)
      const count = s.board.filter(q => q.g === g).length;
      if (s.board.length < cap && count < Math.max(1, quota[g])) { const q = makeQuest(s, g); if (q) { markX2(s, q); s.board.push(q); } }
    }
  }
  // ×2 의뢰 (2026-11-12, guild_interior.md 2-2·10-2): 게시될 때 quest.x2Rate 확률로 골드만 2배. 트로피 장식장이 있으면 달마다 처음 게시되는 의뢰부터 deco.x2PerMonth건 보장
  function markX2(s, q) {
    const r = s.R();
    if (s.x2Owed > 0) { q.x2 = true; s.x2Owed--; } else if (r < (s.cfg.quest.x2Rate || 0)) q.x2 = true;
    if (q.x2) s.stats.x2 = (s.stats.x2 || 0) + 1;
  }
  function present(s, a) {
    if (!a.alive || a.state === 'quest') return false;
    if (a.state === 'injured' && s.week < a.until) return false;   // 부상 회복 중
    if (a.attach >= 100 || a.home) return true;   // home: 창립 멤버(시작 모험가)는 애착과 상관없이 늘 마을에 있음
    const interval = s.cfg.adv.visitBaseWeeks * (1 + (100 - a.attach) / 50);
    return s.R() < Math.min(1, 2 / interval);
  }
  // 등급별 요리 수 (meals.csv). 해금은 그 수까지, 식사 보너스는 2개 이상 열리면 100% (요리별 능력치 맞춤은 나중에)
  const MEAL_N = GR.map(g => (GD.meals || []).filter(m => m.grade === g).length || 2);
  function mealFor(s, q) { for (let g = q.g; g >= 0; g--) if (s.meals[g] > 0) return g; return -1; }
  // 출발 전 요리 고르기 (C안): 발견한 요리 중 의뢰 등급 이하에서 요구 능력치와 가장 많이 겹치는 것 → 같으면 높은 등급 → 높은 수치
  function dishFor(s, q) { let best = null, bs = -1; for (const d of DISH) { if (!s.dishes[d.name] || d.g > q.g || (mealCookOn(s) && stockOf(s, d) <= 0)) continue; const sc = d.stats.filter(k => q.req.includes(k)).length * 1000 + d.g * 10 + d.pct * 100; if (sc > bs) { bs = sc; best = d; } } return best; }

  // ---------- 소재와 요리 조합 (docs/design/cooking.md) ----------
  // 2026-11-17 경제 개편 V2 결정 12 (4단계): 소재는 주운 모험가 것 → 귀환 때 길드가 판매가의 70%(버림)로 자동 매입, 돈은 파티에게. 금고가 모자라면 위탁(팔리면 수수료 10%만 길드) [임시]
  const SELL_P = [1, 1, 1, 3, 4, 5, 9];   // 36절: 예전 6 · 9 · 12 · 30 · 36 · 48 · 90 ÷ 10 (기준가 표가 없을 때만)
  const BASEP = root.GuildSim && root.GuildSim.matBaseTable ? root.GuildSim.matBaseTable(root.GuildSim.defaults().econ) : {};   // 2026-11-20 결정 64: 위험(등급) × 수고(한 번에 가져오는 수) × 희귀 — sim_engine matBaseTable
  const matBase = id => { if (BASEP[id] != null) return BASEP[id]; const m = MAT[id]; return m ? (m.price || SELL_P[Math.max(0, GR.indexOf(m.grade))]) : 0; };
  // ---------- V4 2단계 (결정 40 · 43): 소재 시세 · 소재 처리(매입 / 위탁 / 안 받음) ----------
  // 마을 시장 재고 M: 매주 바깥 공급(목표 × 10% + 시작 인구 ÷ 100)이 들어오고 마을 소비(M × 10% + 지금 인구 ÷ 100)로 줄어듦 → 아무도 안 건드리면 목표에 머묾.
  // 의뢰에서 가져온 소재 · 길드가 판 소재는 M에 더해짐 → 많이 잡으면 값이 내려가고, 마을이 커지면 조금 오름. 시세 배수 = 1 + K × (목표 − M) ÷ 목표, 0.5 ~ 2.0 [임시]
  const mktOn = s => !!s.cfg.econ.mktOn;
  const mktTarget = (s, id) => { const E = s.cfg.econ; return SPICE.has(id) ? (E.mktTargetSpice || 15) : (E.mktTarget || 20); };
  const mktM = (s, id) => { const K = s.mkt = s.mkt || {}; if (K[id] == null) K[id] = mktTarget(s, id); return K[id]; };
  const mktMult = (s, id) => { if (!mktOn(s)) return 1; const E = s.cfg.econ, T = mktTarget(s, id); return Math.max(E.mktMin || 0.5, Math.min(E.mktMax || 2, 1 + (E.mktK != null ? E.mktK : 0.6) * (T - mktM(s, id)) / T)); };
  const matPrice = (s, id) => Math.max(1, Math.round(matBase(id) * mktMult(s, id)));   // 지금 시세 (정수)
  const mktAdd = (s, id, n) => { if (mktOn(s) && MAT[id]) { mktM(s, id); s.mkt[id] += n; } };
  function mktWeekly(s) {
    if (!mktOn(s)) return; const E = s.cfg.econ, use = E.mktUse != null ? E.mktUse : 0.1, pd = E.mktPop || 100, p0 = s.cfg.town.startPop || 150;
    const H = s.mktH = s.mktH || {};
    for (const id in MAT) { const T = mktTarget(s, id), M = mktM(s, id); s.mkt[id] = Math.max(0, M + T * use + (E.mktSupplyPop ? (s.pop || p0) : p0) / pd - M * use - (s.pop || p0) / pd);
      if (s.knownMats && s.knownMats[id]) { const h = H[id] = H[id] || []; h.push(Math.round(mktMult(s, id) * 100)); if (h.length > 5) h.shift();
        const G = (s.mktLog = s.mktLog || {})[id] = s.mktLog[id] || []; G.push([s.week, Math.round(matBase(id) * mktMult(s, id) * 10) / 10]);   /* 그래프는 반올림 전 값(0.1G)으로 — 6G 소재도 움직임이 보이게 */ if (G.length > 48) G.shift(); } }   // 화살표: 4주 전과 비교 · 2026-11-19 시세 기록(그래프용, 최근 48주 [주, 값])
  }
  const mktTrend = (s, id) => { const h = (s.mktH || {})[id] || []; if (h.length < 2) return 0; const d = h[h.length - 1] - h[0]; return d >= 5 ? 1 : d <= -5 ? -1 : 0; };
  // 소재 처리: 소재마다 매입(시세 × 50 · 70 · 90%) / 위탁(길드가 대신 팔고 수수료) / 안 받음(모험가가 직접 판매) — 결정 43
  const POL_DEF = { mode: 'buy', rate: null };
  const matPol = (s, id) => (s.matPol || {})[id] || POL_DEF;
  const polRate = (s, id) => { if (s.cfg.econ.gqOn) { const r = (s.buyRate || {})[id]; return r != null ? r : (s.cfg.econ.matBuyRate != null ? s.cfg.econ.matBuyRate : 0.85); } const p = matPol(s, id); return p.rate != null ? p.rate : (s.cfg.econ.matBuyRate != null ? s.cfg.econ.matBuyRate : 0.7); };   // 2026-11-20 결정 52: 소재별 매입가 하나
  function setMatPol(s, id, mode, rate) {
    if (!MAT[id]) return { ok: false, why: '없는 소재입니다' }; if (!['buy', 'consign', 'none'].includes(mode)) return { ok: false, why: '처리 방식이 없습니다' };
    const R = s.cfg.econ.buyRateOpt || [0.5, 0.7, 0.9]; if (rate != null && !R.some(x => Math.abs(x - rate) < 1e-9)) return { ok: false, why: '매입가 비율이 선택지에 없습니다' };
    (s.matPol = s.matPol || {})[id] = { mode, rate: mode === 'buy' ? (rate != null ? rate : polRate(s, id)) : null }; return { ok: true };
  }
  const matSellPrice = (s, id) => matPrice(s, id) + (upg(s, '판매창구') ? (s.cfg.econ.upSell || 1) : 0);   // 판매 창구 업그레이드 +1G (36절 · 예전 +3G) · 2026-11-19: 시세
  const buyGoldOf = (s, id) => s.cfg.econ.gqOn && s.buyG && s.buyG[id] != null ? s.buyG[id] : null;   // 2026-11-20 사용자: 매입가를 골드로 정함 (안 정하면 시세 × 기본 비율)
  const buyGoldMax = (s, id) => Math.max(1, Math.round(matBase(id) * (s.cfg.econ.buyGoldMax || 3)));
  const matBuyPrice = (s, id) => { const g = buyGoldOf(s, id); return g != null ? g : Math.max(1, Math.round(matPrice(s, id) * polRate(s, id))); };   // 36절 덧붙임: 내림 → 반올림 · 최소 1G   // 2026-11-19: 시세 × 소재별 매입 비율
  function payParty(s, ids, total) { const ps = ids.map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive); if (!ps.length || total <= 0) return; const sp = econSplit(total, ps.map(() => 0)); ps.forEach((a, i) => { a.wallet += sp.net[i]; }); }
  // 2026-11-18 결정 27: 몬스터 1마리 · 탐색 포인트 1곳마다 보상표의 주 소재(30% 이상)에서 확률 비율대로 1개 (발주 중인 소재가 있으면 그것), 희귀 소재(30% 미만)는 의뢰당 1번. 몬스터 없는 의뢰는 포인트 econ.drawPts [임시] 2~3곳
  function drawList(s, q, T) {
    const RW = T.rewards || [], E = s.cfg.econ; if (!E.drawMode) return RW;
    const main = RW.filter(r => r.p >= 30), rare = RW.filter(r => r.p < 30), P = E.drawPts || [2, 3];
    let k = q.enemies && q.enemies.length ? q.enemies.length : P[0] + Math.floor(s.R() * (P[1] - P[0] + 1));
    if (resLow(s, baseMatOf(T))) k = Math.max(1, Math.floor(k * (s.cfg.econ.popLowDraw != null ? s.cfg.econ.popLowDraw : 0.5)));   // 결정 44: 개체수가 적으면 뽑기 수 절반
    if ((q.lv || 1) > 1 && QLV(s)) { const kk = k * (1 + QLV(s).pay * (q.lv - 1)); k = Math.floor(kk) + (s.R() < kk - Math.floor(kk) ? 1 : 0); }   // 의뢰 레벨: 소재 개수 +pay
    { const G = q.gq != null && (s.gq || []).find(o => o.id === q.gq); if (G && G.kind === 'mat') { const out = []; for (let i = 0; i < k; i++) out.push({ m: G.m, p: 100 }); return out.concat(rare.filter(r => r.m !== G.m)); } }   // 2026-11-20 길드 의뢰 ① 소재 납품: 그 소재만 모아 옴
    const tot = main.reduce((a, r) => a + r.p, 0), om = main.find(r => liveOrders(s).some(o => o.m === r.m)), oo = om && (s.orders || []).find(o => o.m === om.m), ob = oo ? (s.cfg.econ.orderMode ? orderBiasOf(s, oo) : 1) : 0, out = [];
    for (let i = 0; i < k && main.length; i++) {
      if (om && (ob >= 1 || s.R() < ob)) { out.push({ m: om.m, p: 100 }); continue; }   // 2026-11-19 상시 발주: 뽑기마다 쏠림 비율(30 · 50 · 70%)만큼만 발주 소재 — 늘 켜져 있어 다른 소재(고철 등)가 끊기지 않게 [임시] (예전 결정 27은 전부)
      let x = s.R() * tot, pick = main[main.length - 1]; for (const r of main) { x -= r.p; if (x <= 0) { pick = r; break; } } out.push({ m: pick.m, p: 100 });
    }
    return out.concat(rare.map(r => { const so = SPICE.has(r.m) && liveOrders(s).find(o => o.m === r.m); return so ? { m: r.m, p: Math.max(r.p, orderBiasOf(s, so) * 100) } : r; }));   // 결정 46: 발주한 양념은 다른 소재 뽑기를 빼앗지 않고, 의뢰마다 한 번 굴리는 양념 확률만 쏠림 비율(30 · 50 · 70%)까지 올림 [임시]
  }
  function dropMats(s, q, party) {
    const T = QBYID[q.tid]; if (!T) return;
    if (q.gqk === 'scout' || q.gqk === 'patrol' || q.gqk === 'help') return;   // 비전투 길드 의뢰는 소재 없음
    const ids = (party || []).map(a => a.id); let paid = 0;
    const om = s.cfg.quirk && (party || []).some(a => a.quirk === 'omen') && !QKr().rainy(s.seed, s.week) ? s.cfg.quirk.omenRare : 0;   // 2026-11-20 미신가: 맑은 달 희귀 소재(30% 미만) +%p
    for (const r of drawList(s, q, T)) {
      if (r.m === ENH_STONE) continue;   // 48절 상-H: 숫돌은 보물상자에서만
      if (s.R() * 100 >= r.p + (om && r.p < 30 ? om : 0)) continue;
      { const o = (s.orders || []).find(x => x.m === r.m && orderLive(s, x));   // 2026-11-19 결정 41: 상시 발주 — 창고가 목표 아래인 소재는 그때 금고에서 1개 값을 파티에게 주고 창고로 (선지급 없음)
        if (o && ids.length) { const op = orderPriceOf(s, o); s.gold -= op; s.month.order = (s.month.order || 0) - op; o.got = (o.got || 0) + 1; s.mats[r.m] = (s.mats[r.m] || 0) + 1; payParty(s, ids, op); buyNote(s, r.m, ids, op, 1, true); if (!s.knownMats[r.m]) s.knownMats[r.m] = true;
          continue; } }
      { const G = q.gq != null && (s.gq || []).find(o => o.id === q.gq);   // 2026-11-20 길드 의뢰 ①: 약속한 소재는 매입 판단 없이 길드 창고로, 1개씩 나눠 지급(맡아 둔 돈에서)
        if (G && G.kind === 'mat' && G.m === r.m && G.got < G.n && ids.length) { const pay = gqPayFor(G, 1); G.got++; G.hold -= pay; s.month.gq = (s.month.gq || 0) - pay; s.month.gqN = (s.month.gqN || 0) + 1; s.mats[r.m] = (s.mats[r.m] || 0) + 1; payParty(s, ids, pay); buyNote(s, r.m, ids, pay, 1, true); resTake(s, r.m, 1); if (!s.knownMats[r.m]) s.knownMats[r.m] = true; continue; } }
      mktAdd(s, r.m, 1);   // 2026-11-19 V4 2단계: 의뢰에서 나온 소재는 시장 공급으로 셈
      resTake(s, r.m, 1);  // V4 3단계: 그 자원지 개체수 −3
      const pol = matPol(s, r.m), cap = s.cfg.econ.storeCap || 30;
      if (gqOn(s) && ids.length && consWant(s, party, r.m)) { consAdd(s, ids, r.m); sellNote(s, r.m, 'c'); if (!s.knownMats[r.m]) s.knownMats[r.m] = true; continue; }   // 2026-11-20 결정 62: 상단 위탁 (길드가 맡아 두었다가 상단에 팖)
      if (gqOn(s) && ids.length) { const bp = matBuyPrice(s, r.m), mp = matPrice(s, r.m), th = sellTh(s, party);   // 2026-11-20 결정 52 · 53: 모험가가 길드 매입가와 시장을 비교 — 금고 부족 · 창고 가득이면 시장
        if ((buyGoldOf(s, r.m) != null ? bp >= mp * th - 1e-9 : polRate(s, r.m) >= th - 1e-9) && s.gold >= bp && (s.mats[r.m] || 0) < cap) { s.mats[r.m] = (s.mats[r.m] || 0) + 1; if (bp) { s.gold -= bp; paid += bp; s.month.matBuy = (s.month.matBuy || 0) - bp; s.month.matBuyN = (s.month.matBuyN || 0) + 1; buyNote(s, r.m, ids, bp, 1); } sellNote(s, r.m, true); }
        else { payParty(s, ids, mp); s.month.mktSellN = (s.month.mktSellN || 0) + 1; sellNote(s, r.m, false); }
        if (!s.knownMats[r.m]) { s.knownMats[r.m] = true; const m = MAT[r.m]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); } continue; }
      if (ids.length && pol.mode === 'none') { payParty(s, ids, matPrice(s, r.m)); if (!s.knownMats[r.m]) { s.knownMats[r.m] = true; const m = MAT[r.m]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); } continue; }   // 안 받음: 모험가가 시장에 직접 팖
      const bp = matBuyPrice(s, r.m);
      if (ids.length && (pol.mode === 'consign' || (s.mats[r.m] || 0) >= cap)) { s.consign = s.consign || []; const key = ids.join(','), e = s.consign.find(x => x.m === r.m && x.ids.join(',') === key); if (e) e.n++; else s.consign.push({ m: r.m, ids: ids.slice(), n: 1 }); }   // 위탁 · 창고 상한
      else if (!ids.length || s.gold >= bp) { s.mats[r.m] = (s.mats[r.m] || 0) + 1; if (ids.length && bp) { s.gold -= bp; paid += bp; s.month.matBuy = (s.month.matBuy || 0) - bp; s.month.matBuyN = (s.month.matBuyN || 0) + 1; buyNote(s, r.m, ids, bp, 1); } }
      else { s.consign = s.consign || []; const key = ids.join(','), e = s.consign.find(x => x.m === r.m && x.ids.join(',') === key); if (e) e.n++; else s.consign.push({ m: r.m, ids: ids.slice(), n: 1 }); }   // 위탁: 길드 창고에 넣지 않음 (요리 · 납품에 못 씀)
      if (!s.knownMats[r.m]) { s.knownMats[r.m] = true; const m = MAT[r.m]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); }
    }
    if (paid) payParty(s, ids, paid);
  }
  function mkNote(s, m, g, n, src) {   // 2026-11-23 사용자: 소재 관리 '최근 매입'에 시장 · 상단에서 산 것도 (화면용, 최근 40줄, 같은 주 · 소재 · 출처는 한 줄로)
    const L = s.mkBuyLog = s.mkBuyLog || [], e = L.find(x => x.w === s.week && x.m === m && x.src === src);
    if (e) { e.n += n; e.g += g; } else { L.unshift({ w: s.week, m, n, g, src }); if (L.length > 40) L.length = 40; }
  }
  function buyNote(s, m, ids, g, n, ord) {   // 매입 기록 (E4-4 화면용, 최근 40줄) — 같은 주 · 같은 소재 · 같은 파티는 한 줄로
    const L = s.buyLog = s.buyLog || [], key = ids.join(','), e = L.find(x => x.w === s.week && x.m === m && x.ids.join(',') === key);
    if (e && !!e.ord === !!ord) { e.n += n; e.g += g; } else { L.unshift({ w: s.week, m, ids: ids.slice(), n, g, ord: !!ord }); if (L.length > 40) L.length = 40; }
  }
  // ---------- 길드 발주 (경제 개편 V2 6단계 · 결정 24 · 25): 선지급 모으기 ----------
  const orderPrice = (s, m, mult) => Math.floor(matPrice(s, m) * (mult != null ? mult : s.cfg.econ.orderMult != null ? s.cfg.econ.orderMult : 1.5) + 1e-9);   // 1개 값 = 판매가 × 배수 [임시]
  // 2026-11-19 결정 41 (V4 1단계): 상시 발주 = 소재별 목표 창고 재고. 창고가 목표 아래이고 금고가 1개 값 이상이면 켜짐(게시판 쏠림 · 모험가 우선 · 들어올 때 지급)
  const orderMultOpts = s => s.cfg.econ.orderMultOpt || [1.2, 1.5, 2];
  const orderPriceOf = (s, o) => orderPrice(s, o.m, o.mult);
  const orderBiasOf = (s, o) => { const E = s.cfg.econ, i = orderMultOpts(s).findIndex(x => Math.abs(x - o.mult) < 1e-9); return E.orderBiasOpt && i >= 0 ? E.orderBiasOpt[i] : (E.orderBias || 0); };
  const orderLive = (s, o) => o.target != null && (s.mats[o.m] || 0) < o.target && s.gold >= orderPriceOf(s, o);
  const liveOrders = s => (s.orders || []).filter(o => orderLive(s, o));
  // ---------- V4 결정 49~56 (2026-11-20): 길드 의뢰 — 길드가 금고로 게시판에 의뢰를 냄 (상시 발주 대체) ----------
  // 거는 순간 보상을 금고에서 맡아 두고(hold), 끝나면 지급, 기한이 지나면 남은 돈을 돌려받음. 수수료 · 명성 · 신뢰 · 보조금 실적 없음
  // ① 소재 납품(mat): 소재 · 개수 · 가져온 만큼 나눠 지급, 덜 채우면 남은 개수로 다시 게시 / ② 토벌(hunt): 사냥터 전투, 이기면 개체수 −처치 수 × gqHuntTake / ③ 정찰(scout): 1주 비전투(민첩 · 지력), 성공하면 4주 동안 그 자원지 개체수 숫자 공개 · 적 정보 오차 없음
  // 해금형 (결정 56): ④ 순찰 · 경비(patrol, 침공 전갈 뒤) 8주 동안 침공 첫 차례 적 −10% / ⑤ 마을 일손(help, 인구 200) 인구 +5 · 신뢰 +1 / ⑥ 훈련 원정(train, 모험가 관리소) 지명한 모험가 경험치 + 애착
  const gqOn = s => !!s.cfg.econ.gqOn;
  const gqMax = s => { const E = s.cfg.econ, M = E.gqMax || [2, 3, 4, 5, 6, 7, 8]; return (M[s.grade] != null ? M[s.grade] : M[M.length - 1]) + (upg(s, '게시판') ? (E.gqUpBoard != null ? E.gqUpBoard : 1) : 0); };
  const GQ_KIND = {
    mat: { name: '소재 납품', open: () => false, lock: '매입가로 합쳤습니다 (결정 63)', off: true },   // 2026-11-20 결정 63: 낼 수 없음 (예전 저장의 진행 중 의뢰만 처리)
    order: { name: '주문', open: s => NWQ(s) },   // 2026-11-27 바닥 5 (③-K · 8-1): 틀과 레벨을 골라 종이 한 장을 더 냄 — 다른 다섯은 고르는 화면에서 내림(코드는 둠 · 화면은 6번)
    hunt: { name: '토벌', open: () => true },
    scout: { name: '정찰', open: () => true },
    patrol: { name: '순찰 · 경비', open: s => mainOf(s).state !== 'none', lock: 'F급 메인 퀘스트(침공) 전갈이 오면 열립니다' },
    help: { name: '마을 일손', open: s => (s.pop || 0) >= (s.cfg.econ.gqHelpPop || 200), lock: '마을 인구 200이 되면 열립니다' },
    train: { name: '훈련 원정', open: s => !!s.built['관리소'], lock: '모험가 관리소를 지으면 열립니다' },
  };
  const gqKindOpen = (s, k) => !!GQ_KIND[k] && GQ_KIND[k].open(s);
  function tplLow(s, ok) { let best = null, bg = 99, bk = -1; for (const k in TPL) { const g = +k.split('_')[1]; if (g > s.grade) continue; for (const t of TPL[k]) { const v = ok(t); if (v === false || v == null) continue; if (g < bg || (g === bg && v > bk)) { best = t; bg = g; bk = v; } } } return best ? { T: best, g: bg } : null; }
  function gqSrcK(s, kind, m) {   // 그 길드 의뢰가 쓰는 의뢰 틀 (가장 낮은 등급)
    if (kind === 'mat') return tplLow(s, t => { const r = (t.rewards || []).find(x => x.m === m && (x.p >= 30 || (SPICE.has(m) && x.p > 0))); return r ? r.p : null; });
    if (kind === 'hunt') return tplLow(s, t => t.enemies && t.enemies.length && baseMatOf(t) === m ? 1 : null);
    if (kind === 'scout') return tplLow(s, t => baseMatOf(t) === m ? 1 : null);
    if (kind === 'train') return tplLow(s, t => t.enemies && t.enemies.length ? -(t.ref || 0) : null);
    return tplLow(s, t => !(t.enemies && t.enemies.length) ? 1 : null);   // 순찰 · 일손: 비전투 틀을 빌림
  }
  const gqSrc = (s, m) => gqSrcK(s, 'mat', m);
  const gqPer = T => T && T.enemies && T.enemies.length ? T.enemies.reduce((a, e) => a + (e.count || 1), 0) : 2.5;   // 한 번에 가져오는 수 (어림)
  const gqUnitBase = (s, m) => { const S = gqSrc(s, m); return S ? Math.max(1, Math.round(S.T.reward / gqPer(S.T))) : 0; };   // 1개 기준 = 그 의뢰 보상 ÷ 한 번에 가져오는 수 [임시]
  function gqBaseK(s, kind, m, n) { const S = gqSrcK(s, kind, m); if (!S) return 0; if (kind === 'mat') return gqUnitBase(s, m) * n; if (kind === 'hunt') return S.T.reward;
    const K = s.cfg.econ.gqBaseK || { scout: 0.5, patrol: 0.8, help: 0.6, train: 1 }; return Math.round(s.cfg.quest.reward[S.g] * (K[kind] != null ? K[kind] : 1)); }
  const gqBase = (s, m, n) => gqBaseK(s, 'mat', m, n);
  const gqPct = s => s.cfg.econ.gqPct || [0.5, 3];
  const gqWeekOpts = s => s.cfg.econ.gqWeeks || [2, 4, 6];
  const gqRangeK = (s, kind, m, n) => { const b = gqBaseK(s, kind, m, n), P = gqPct(s); return [Math.max(1, Math.ceil(b * P[0] - 1e-9)), Math.max(1, Math.floor(b * P[1] + 1e-9))]; };   // 2026-11-30 36절: 10G 단위 → 1G 단위
  const gqRange = (s, m, n) => gqRangeK(s, 'mat', m, n);
  const gqPayFor = (o, k) => Math.floor(o.reward * (o.got + k) / o.n + 1e-9) - Math.floor(o.reward * o.got / o.n + 1e-9);   // 정수로 나눠 지급 (합 = 보상)
  const gqOpen = s => !s.cfg.econ.gqOffice || !!s.built['집무실'];
  function gqPlaceName(s, kind, m) {   // 자원지 이름: 몬스터가 나오면 'OO · OO 사냥터', 아니면 그 의뢰 이름 (2026-11-20 사용자: 토벌 · 정찰 선택지가 소재 이름으로 보임)
    const S = gqSrcK(s, kind, m); if (!S) return ((MAT[m] || {}).name || m) + ' 나오는 곳'; const E = S.T.enemies || [];
    return E.length ? [...new Set(E.map(e => e.name))].slice(0, 2).join(' · ') + ' 사냥터' : ((MAT[m] || {}).name || m) + ' 채집지'; }
  const gqLabel = o => o.kind === 'order' ? `${(FRB[o.tid] || {}).name || o.tid} Lv${o.lv} 주문` : o.kind === 'mat' ? `${(MAT[o.m] || {}).name || o.m} ${o.n}개 납품` : o.kind === 'hunt' || o.kind === 'scout' ? `${o.place || ((MAT[o.m] || {}).name || o.m) + ' 나오는 곳'} ${GQ_KIND[o.kind].name}` : o.kind === 'train' ? `훈련 원정 (${(o.adv && o.adv.name) || '모험가'})` : GQ_KIND[o.kind].name;
  const scoutOn = (s, m) => ((s.scout || {})[m] || -1) >= s.week;
  function gqWhy(s, kind, m, n, reward, weeks) {
    if (!gqOn(s)) return '길드 의뢰가 꺼져 있습니다';
    if (!gqOpen(s)) return '집무실을 지으면 길드 의뢰를 낼 수 있습니다';
    if ((s.gq || []).length >= gqMax(s)) return `길드 의뢰는 동시에 ${gqMax(s)}건까지입니다`;
    if (!GQ_KIND[kind]) return '없는 종류입니다'; if (!gqKindOpen(s, kind)) return GQ_KIND[kind].lock || '아직 열리지 않은 종류입니다';
    if (kind === 'mat' || kind === 'hunt' || kind === 'scout') { if (!MAT[m]) return kind === 'mat' ? '소재를 고르세요' : '자원지를 고르세요'; }
    if (kind === 'hunt' && !RES_IDS[m]) return '몬스터가 나오는 사냥터가 아닙니다';
    if (kind === 'train') { const a = s.advs.find(x => x.id === m); if (!a || !a.alive) return '훈련할 모험가를 고르세요'; }
    if ((s.gq || []).some(o => o.kind === kind && (kind === 'patrol' || kind === 'help' || o.m === m))) return '이미 같은 길드 의뢰가 있습니다';
    if (!gqSrcK(s, kind, m)) return kind === 'mat' ? '지금 길드 등급 의뢰에서는 나오지 않는 소재입니다' : '지금 길드 등급으로는 갈 수 없는 곳입니다';
    if (kind === 'mat' ? !Number.isInteger(n) || n < 1 || n > 20 : n !== 1) return '개수는 1~20개입니다';
    const R = gqRangeK(s, kind, m, n); if (!(reward >= R[0] && reward <= R[1]) || !Number.isInteger(reward)) return `보상은 ${R[0]}~${R[1]}G (1G 단위)입니다`;
    if (!gqWeekOpts(s).includes(weeks)) return '기한이 선택지에 없습니다';
    if (s.gold < reward) return '금고가 모자랍니다';
    return null;
  }
  const GQ_REQ = { scout: [1, 2], patrol: [0, 1], help: [0, 4] };   // 비전투 길드 의뢰 판정 능력치: 정찰 민첩 · 지력 / 순찰 힘 · 민첩 / 일손 힘 · 기교
  function gqPost(s, o) {   // 게시판에 카드 1장 (게시판이 가득 차도 올림 — 대신 새 의뢰가 덜 들어옴)
    const q = makeQuest(s, o.g, o.tid), left = o.n - o.got, k = o.kind === 'mat' ? Math.min(left, Math.max(1, Math.round(gqPer(QBYID[o.tid])))) : 1;
    Object.assign(q, { gq: o.id, gqk: o.kind, gqHot: !!o.hot, self: true, fee: 0, x2: false, fameS: 0, fameF: 0, trustS: 0, trustF: 0, reward: o.kind === 'mat' ? gqPayFor(o, k) : o.hold });
    if (GQ_REQ[o.kind]) { q.enemies = null; q.seen = null; q.req = GQ_REQ[o.kind].slice(); q.weeks = 1; q.name = `길드 의뢰: ${GQ_KIND[o.kind].name}`; delete q.lv; delete q.fz; }
    if (o.kind === 'train') { q.only = o.m; q.name = `길드 의뢰: 훈련 원정`; }
    s.board.push(q); o.qid = q.id; return q;
  }
  function gqPlace(s, kind, m, n, reward, weeks) {
    if (kind !== 'mat') n = 1; if (kind === 'patrol' || kind === 'help') m = null;
    const why = gqWhy(s, kind, m, n, reward, weeks); if (why) return { ok: false, why };
    const S = gqSrcK(s, kind, m), o = { id: s.uidNext++, kind, m, n, got: 0, reward, hold: reward, hot: reward >= gqBaseK(s, kind, m, n), end: s.week + weeks, g: S.g, tid: S.T.id, w: s.week };
    if (kind === 'train') { const a = s.advs.find(x => x.id === m); o.adv = { id: a.id, name: a.name }; }
    if (kind === 'hunt' || kind === 'scout') o.place = gqPlaceName(s, kind, m);
    s.gold -= reward; (s.gq = s.gq || []).push(o); gqPost(s, o);
    log(s, `길드 의뢰를 냈습니다: ${gqLabel(o)} · 보상 ${reward}G · ${weeks}주 (금고에서 맡아 둠)`, 'sys');
    return { ok: true, o };
  }
  function gqClose(s, o, why) { if (o.hold > 0) s.gold += o.hold; (s.gqDone = s.gqDone || []).unshift({ m: o.m, kind: o.kind, n: o.n, got: o.got, paid: o.reward - o.hold, back: o.hold, w: s.week, why, label: gqLabel(o) }); if (s.gqDone.length > 12) s.gqDone.length = 12; o.hold = 0; s.gq = (s.gq || []).filter(x => x !== o); }
  function gqCancel(s, id) {
    const o = (s.gq || []).find(x => x.id === id); if (!o) return { ok: false, why: '길드 의뢰가 없습니다' };
    const i = s.board.findIndex(q => q.gq === id); if (i < 0) return { ok: false, why: '모험가가 맡아 떠나 있어 지금은 거둘 수 없습니다' };
    s.board.splice(i, 1); const back = o.hold; gqClose(s, o, 'cancel'); log(s, `길드 의뢰(${gqLabel(o)})를 거뒀습니다. 남은 ${back}G를 돌려받았습니다.`, 'sys'); return { ok: true, back };
  }
  function gqEnd(s, o) { const b = o.hold; gqClose(s, o, 'end'); log(s, `길드 의뢰(${gqLabel(o)})가 기한이 지나 ${o.kind === 'mat' ? `${o.got}/${o.n}개로 ` : ''}끝났습니다. 남은 ${b}G를 돌려받았습니다.`, 'expire'); }
  function gqWin(s, o, q, party) {   // 소재 납품 외: 성공하면 보상 전부 지급 + 효과
    const E = s.cfg.econ, ids = party.map(a => a.id), pay = o.hold; o.hold = 0; o.got = 1; s.month.gq = (s.month.gq || 0) - pay; s.month.gqN = (s.month.gqN || 0) + 1; payParty(s, ids, pay);
    if (o.kind === 'hunt') { const kill = (q.enemies || []).length || 1; if (resOf(s, o.m) != null) s.res[o.m] = Math.max(0, s.res[o.m] - kill * (E.gqHuntTake != null ? E.gqHuntTake : 5)); log(s, `토벌 성공: ${(MAT[o.m] || {}).name || ''} 나오는 사냥터의 짐승이 줄었습니다.`, 'success'); }
    if (o.kind === 'scout') { (s.scout = s.scout || {})[o.m] = s.week + (E.gqScoutWeeks || 4); log(s, `정찰 성공: ${(MAT[o.m] || {}).name || ''} 나오는 곳의 개체수와 적 정보를 ${E.gqScoutWeeks || 4}주 동안 정확히 압니다.`, 'success'); }
    if (o.kind === 'patrol') { s.patrolUntil = s.week + (E.gqPatrolWeeks || 8); log(s, `순찰 성공: ${E.gqPatrolWeeks || 8}주 안에 침공이 오면 첫 차례 적이 약해집니다.`, 'success'); }
    if (o.kind === 'help') { s.month.popAdd = (s.month.popAdd || 0) + (E.gqHelpPop2 || 5); log(s, `마을 일손 성공: 마을이 조금 더 늘어납니다.`, 'success'); }
    if (o.kind === 'train') { const a = s.advs.find(x => x.id === o.m); if (a && party.includes(a)) { const G = s.cfg.growth; gainXp(s, a, G.xpBase * Math.pow(G.xpGradeMult, q.g) * (E.gqTrainXp != null ? E.gqTrainXp : 1)); a.attach = Math.min(100, a.attach + (E.gqTrainAttach != null ? E.gqTrainAttach : 3)); log(s, `훈련 원정 성공: ${a.name}이(가) 선배들에게 많이 배웠습니다.`, 'success'); } }
  }
  function gqAfter(s, q, ok, party) {   // 귀환 뒤: 다 찼으면 끝, 기한 안이면 다시 게시, 기한이 지났으면 남은 돈을 돌려받음
    const o = (s.gq || []).find(x => x.id === q.gq); if (!o) return;
    if (o.kind !== 'mat' && ok) { gqWin(s, o, q, party || []); gqClose(s, o, 'done'); return; }
    if (o.kind === 'mat' && o.got >= o.n) { gqClose(s, o, 'done'); log(s, `길드 의뢰 완료: ${MAT[o.m].name} ${o.n}개가 모두 들어왔습니다.`, 'success'); }
    else if (s.week < o.end) gqPost(s, o);
    else gqEnd(s, o);
  }
  function gqWeekly(s) { for (const o of (s.gq || []).slice()) if (s.week >= o.end) { const i = s.board.findIndex(q => q.gq === o.id); if (i < 0) continue; s.board.splice(i, 1); gqEnd(s, o); } }
  // 자동 플레이(관문 1 · 측정용): 메뉴 요리 재료가 창고 gqAutoLow 아래면 소재 납품(개수 gqAutoN · 보상 기준 × gqAutoPct · gqAutoWeeks주), 금고에 gqAutoKeep은 남김 · 개체수 '많음'인 사냥터는 토벌
  function autoGq(s) {
    const E = s.cfg.econ, low = E.gqAutoLow != null ? E.gqAutoLow : 4, n = E.gqAutoN || 6, pct = E.gqAutoPct || 1.2, wk = E.gqAutoWeeks || 4, keep = E.gqAutoKeep != null ? E.gqAutoKeep : 200;
    if (!gqOpen(s)) return; const full = () => (s.gq || []).length >= gqMax(s), rw = (k, m, nn) => { const R = gqRangeK(s, k, m, nn); return Math.min(R[1], Math.max(R[0], Math.round(gqBaseK(s, k, m, nn) * pct))); };
    if (E.gqAutoHunt) for (const m in RES_IDS) { if (full()) return; if (!RES_IDS[m] || resBand(s, m) !== 2 || (s.gq || []).some(o => o.kind === 'hunt' && o.m === m) || !gqSrcK(s, 'hunt', m)) continue; const r = rw('hunt', m, 1); if (s.gold - r >= keep) gqPlace(s, 'hunt', m, 1, r, wk); }
    // 결정 63: 소재 납품 없음 — 상시 재료는 식당이 시장에서 삼 (결정 65)
  }
  // 매입 개편 (결정 52 · 53): 소재마다 매입가(시세 × 50~120%) 하나, 모험가가 '길드 매입가 ≥ 시세 × 판매 기준'이면 길드에, 아니면 시장에 직접 팖
  function sellTh(s, party) { const E = s.cfg.econ, T = E.sellTh || [0.9, 0.85, 0.75], A = E.sellAttach || [60, 90], C = E.sellAttachCut || [0.05, 0.1]; const ps = (party || []).filter(Boolean); if (!ps.length) return 0;
    return ps.reduce((t, a) => t + (T[a.spend] != null ? T[a.spend] : 0.85) - ((a.attach || 0) >= A[1] ? C[1] : (a.attach || 0) >= A[0] ? C[0] : 0), 0) / ps.length; }
  // 2026-11-20 결정 68: 자동 플레이(측정용)는 메뉴 요리의 희귀 재료가 창고에 없으면 매입가를 시세 × autoRareRate로, 있으면 기본으로 되돌림
  function autoRare(s) { const r = s.cfg.econ.autoRareRate; if (!r || !gqOn(s)) return; const B = s.buyRate = s.buyRate || {};
    for (const d of DISH) { if (!s.dishes[d.name] || d.g > s.grade) continue; for (const m of d.mats) { if (isStaple0(s, m)) continue; if ((s.mats[m] || 0) < 1) B[m] = r; else delete B[m]; } } }   // 5-25: 봇의 매입가는 옛 「상시 재료」 그대로 (식당 개편과 따로)
  function setBuyRate(s, id, rate) { const E = s.cfg.econ, lo = E.buyRateMin != null ? E.buyRateMin : 0.5, hi = E.buyRateMax != null ? E.buyRateMax : 1.2, st = E.buyRateStep || 0.05;
    if (!MAT[id]) return { ok: false, why: '없는 소재입니다' }; rate = Math.round(rate / st) * st; if (rate < lo - 1e-9 || rate > hi + 1e-9) return { ok: false, why: `매입가는 시세의 ${Math.round(lo * 100)}~${Math.round(hi * 100)}%입니다` };
    (s.buyRate = s.buyRate || {})[id] = Math.round(rate * 100) / 100; return { ok: true }; }
  function setBuyGold(s, id, g) { if (!MAT[id]) return { ok: false, why: '없는 소재입니다' }; if (g == null) { if (s.buyG) delete s.buyG[id]; return { ok: true }; }
    g = Math.round(g); const hi = buyGoldMax(s, id); if (!(g >= 1 && g <= hi)) return { ok: false, why: `매입가는 1~${hi}G입니다` }; (s.buyG = s.buyG || {})[id] = g; return { ok: true }; }
  function sellNote(s, m, toGuild) { const H = (s.sellHist = s.sellHist || {})[m] = s.sellHist[m] || []; let e = H[H.length - 1]; if (!e || e.w !== s.week) { e = { w: s.week, g: 0, m: 0 }; H.push(e); } e[toGuild === 'c' ? 'c' : toGuild ? 'g' : 'm'] = (e[toGuild === 'c' ? 'c' : toGuild ? 'g' : 'm'] || 0) + 1; while (H.length && H[0].w <= s.week - 4) H.shift(); }
  // ---------- V4 결정 57~62 (2026-11-20): 떠돌이 상단 — 위탁에 거래 상대를 세움 ----------
  // 여러 상단이 불규칙하게 들러 1주 머묾 · 오는 시기만 2주 전 예고 · 주문서 = 취향 소재 3종(관계 단계마다 +1) · 값 = 우리 시세 × 1.1~1.6 · 종류마다 5~15개(관계 단계마다 +5)
  // 상단에 판 소재는 마을 밖으로 나가 우리 시세를 내리지 않음. 길드는 창고 소재를 팔고, 모험가는 소재를 길드에 맡겨(위탁) 상단 값에 팖(수수료 10%)
  const carOn = s => !!s.cfg.econ.carOn;
  const CAR_FOOD = () => { const S = new Set(); for (const d of DISH) if (!d.dungeon && (d.tier || 1) < 3) for (const m of d.mats) S.add(m); return S; };   // 5-25: 고급 요리의 재료는 넣지 않음 (주문서 그대로)   // 던전 요리 재료(마석 조각 등)는 빼고
  const CARS = [   // 2026-11-20 사용자: 상단 주인 대화 · 상단에게서 사기 (boss · talk)
    { id: 'farm', name: '농산 상단', boss: '마르타', g: 0, gap: [5, 8], likes: m => CAR_FOOD().has(m),
      talk: { hi: ['어머, 여기가 소문난 모험가 길드구나! 마르타라고 해요. 밭에서 난 거랑 귀한 식재료 좀 가져왔어요.', '또 왔어요, 마스터! 지난번에 넘겨준 재료, 저쪽 마을에서 금방 팔렸지 뭐예요.', '마스터 보려고 일부러 길을 돌아왔다니까요. 이번엔 아껴 둔 물건도 있어요!'], bye: '그럼 또 올게요! 아마 {gap}주쯤 뒤일 거예요.', esc: '그런데 마스터, 다음 마을 가는 길이 요즘 험하대요. 모험가 몇 분이 같이 가 주시면 사례는 넉넉히 할게요!' } },
    { id: 'smith', name: '대장장이 상단', boss: '브론', g: 1, gap: [8, 12], likes: m => /^mat_(mine|hunt|slay|guard)_/.test(m) || m === 'mat_x015' || m === 'mat_x001',
      talk: { hi: ['…브론이다. 광석이나 가죽 있으면 산다. 쓸 만한 것도 좀 가져왔고.', '또 왔다. 지난번 물건, 괜찮았어.', '…자네 길드 물건이면 믿고 산다. 이번엔 좋은 걸 가져왔지.'], bye: '간다. {gap}주쯤 뒤에 보자.', esc: '…부탁이 하나 있네. 다음 마을 가는 길에 짐승 떼가 나온다더군. 모험가 몇 명 붙여 주면 값은 넉넉히 치르지.' } },
    { id: 'herb', name: '약재 상단', boss: '세라', g: 2, gap: [10, 14], likes: m => /^mat_study_/.test(m) || ['mat_x016', 'mat_x008'].includes(m),
      talk: { hi: ['처음 뵙겠습니다. 약재를 다루는 세라예요. 약초와 마석을 찾고 있어요.', '다시 뵙네요. 이 길드 약초는 질이 좋아서 늘 기다려져요.', '마스터께만 보여 드리는 귀한 약재가 있어요. 천천히 보세요.'], bye: '몸 조심하세요. {gap}주쯤 뒤에 다시 들를게요.', esc: '실은 부탁이 있어요. 귀한 약재를 싣고 가는 길이라… 다음 마을까지 호위해 주실 분이 있을까요?' } },
  ];
  const carGap = (s, c) => { const E = s.cfg.econ, G = (MO(s) && c.id === 'farm' && (s.cfg.marta || {}).gap) || (E.carGap || {})[c.id] || c.gap;   /* 5-25 마-C */ return G[0] + Math.floor(s.R() * (G[1] - G[0] + 1)); };
  const carRelLv = (s, st) => { if (MO(s) && s.car && st === s.car.farm) return martaLv(s); const T = s.cfg.econ.carRel || [200, 600]; return st.rel >= T[1] ? 3 : st.rel >= T[0] ? 2 : 1; };
  function carState(s, c) { const C = s.car = s.car || {}; if (!C[c.id]) C[c.id] = { next: MO(s) && c.id === 'farm' ? Math.max(s.week, (s.cfg.marta || {}).first != null ? s.cfg.marta.first : 6) : Math.max(s.week, s.cfg.econ.carFirstWeek || 0) + carGap(s, c), rel: 0, here: false, order: [], last: {} }; if (s.tutR && !s.tutR.seq && C[c.id].next < 11) C[c.id].next = 11; return C[c.id]; }   /* 82절: seq 판은 carWeekly에서 「끝」 + 2주에 예고 */   // 80절 튜-규-E · H: 튜토리얼 판은 첫 상단이 12주(s.week 11)보다 앞서 오지 않음 → 예고는 10주
  const carOpenList = s => CARS.filter(c => c.g <= s.grade);
  const carHere = s => carOpenList(s).filter(c => (s.car || {})[c.id] && s.car[c.id].here);
  function carMakeOrder(s, c, st) {
    const E = s.cfg.econ, lv = carRelLv(s, st), k = (E.carKinds || 3) + (lv - 1), M = E.carMult || [1.1, 1.6], Q = E.carQty || [5, 15];
    const pool = Object.keys(MAT).filter(m => GR.indexOf(MAT[m].grade) <= s.grade && c.likes(m));
    const out = []; while (out.length < k && pool.length) { const i = Math.floor(s.R() * pool.length), m = pool.splice(i, 1)[0];
      out.push({ m, mult: Math.round((M[0] + s.R() * (M[1] - M[0]) + (st.bonus || 0)) * 100) / 100, max: Q[0] + Math.floor(s.R() * (Q[1] - Q[0] + 1)) + (lv - 1) * (E.carQtyLv != null ? E.carQtyLv : 5), sold: 0 }); }
    st.bonus = 0; return out;   // 호위 성공 보너스는 다음 주문서 한 번
  }
  const carPrice = (s, o) => Math.max(1, Math.round(matPrice(s, o.m) * o.mult));
  const carLastMult = (s, m) => { let b = 0; for (const c of carOpenList(s)) { const st = (s.car || {})[c.id]; if (st && st.last[m] > b) b = st.last[m]; } return b; };   // 그 소재를 사 간 적 있는 상단 중 가장 높았던 배수
  const consN = (s, m) => (s.cons || []).filter(e => e.m === m).reduce((t, e) => t + e.n, 0);
  // 2026-11-20 사용자: 상단에게서 사기 — 우리 마을 시장에 없는 물건(상시 재료가 아닌 취향 소재, 길드 등급 ~ +1등급), 값 = 시세 × 1.2~1.5, 한정 수량. 관계 3단계면 희귀 물건(+2등급) 1개
  // 품목은 게임 난수(s.R) 대신 판 시드 · 주 · 상단으로 정함 → 관문 1 · 시뮬레이터 결과가 바뀌지 않음
  const carHR = (a, b, c) => { let h = ((a | 0) * 2654435761 ^ (b | 0) * 40503 ^ c * 97) >>> 0 || 1; return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; }; };
  function carMakeWares(s, c, st) {
    if (MO(s) && c.id === 'farm') return martaWares(s, c);   // 5-25 마-D
    const E = s.cfg.econ, lv = carRelLv(s, st), R = carHR(s.seed, s.week, CARS.indexOf(c) + 1), k = (E.carWareKinds || 2) + (lv - 1), M = E.carWareMult || [1.2, 1.5], Q = E.carWareQty || [2, 5];
    const buying = new Set((st.order || []).map(o => o.m)); for (const x of carHere(s)) for (const o of (s.car[x.id].order || [])) buying.add(o.m);   // 2026-11-23 사용자: 주문서(상단이 사는 소재)에 있는 것은 팔지 않음 — 사서 바로 되팔면 이득이던 문제
    const pool = Object.keys(MAT).filter(m => c.likes(m) && !buying.has(m) && !isStaple(s, m) && (() => { const g = GR.indexOf(MAT[m].grade); return g >= s.grade && g <= s.grade + 1; })());
    const out = []; while (out.length < k && pool.length) { const m = pool.splice(Math.floor(R() * pool.length), 1)[0]; out.push({ m, mult: Math.round((M[0] + R() * (M[1] - M[0])) * 100) / 100, max: Q[0] + Math.floor(R() * (Q[1] - Q[0] + 1)), sold: 0 }); }
    if (lv >= 3) { const rp = Object.keys(MAT).filter(m => c.likes(m) && !buying.has(m) && GR.indexOf(MAT[m].grade) === Math.min(6, s.grade + 2)); if (rp.length) out.push({ m: rp[Math.floor(R() * rp.length)], mult: E.carRareMult || 1.6, max: 1, sold: 0, rare: true }); }
    return out;
  }
  function martaWares(s, c) {   // 마-D: 양념(늘 meal,spicePrice · 넉넉히 [임시]) + 귀한 식재료(얻어 본 둘째 묶음 식재료 · 2단계 1가지 2개 · 3단계 2가지 3개씩 · marta,rarePrice) — 판 씨앗 · 주로 고름
    const lv = martaLv(s), R = carHR(s.seed, s.week, CARS.indexOf(c) + 1), sp = MLC(s).spicePrice != null ? MLC(s).spicePrice : 1, out = [];
    for (const m of SPICE) if (GR.indexOf(MAT[m].grade) <= s.grade) out.push({ m, mult: 1, price: sp, max: 30, sold: 0, spice: true });
    const pool = MARTA_G2.filter(m => (s.knownMats || {})[m]), kinds = lv >= 3 ? 2 : lv >= 2 ? 1 : 0, qty = lv >= 3 ? 3 : 2;
    for (let i = 0; i < kinds && pool.length; i++) out.push({ m: pool.splice(Math.floor(R() * pool.length), 1)[0], mult: 1, price: (s.cfg.marta || {}).rarePrice != null ? s.cfg.marta.rarePrice : 3, max: qty, sold: 0, rare: true });
    return out;
  }
  const carWarePrice = (s, w) => w.price != null ? w.price : Math.max(1, Math.round(matPrice(s, w.m) * w.mult));
  function carBuy(s, cid, m, n) {   // 길드가 머무는 상단에게서 삼 (창고로, 관계도 쌓임)
    const c = CARS.find(x => x.id === cid), st = c && (s.car || {})[cid]; if (!st || !st.here) return { ok: false, why: '상단이 마을에 없습니다' };
    const w = (st.wares || []).find(x => x.m === m); if (!w) return { ok: false, why: '이 상단은 그 물건을 팔지 않습니다' };
    const cap = s.cfg.econ.storeCap || 30; n = Math.min(n, w.max - w.sold, cap - (s.mats[m] || 0)); if (n <= 0) return { ok: false, why: w.sold >= w.max ? '다 팔렸습니다' : '창고가 가득 찼습니다' };
    const p = carWarePrice(s, w); n = Math.min(n, Math.floor(s.gold / p)); if (n <= 0) return { ok: false, why: '금고가 모자랍니다' };
    const g = p * n; s.gold -= g; w.sold += n; st.rel += g; s.mats[m] = (s.mats[m] || 0) + n; s.month.carBuy = (s.month.carBuy || 0) - g; s.month.carBuyN = (s.month.carBuyN || 0) + n; mkNote(s, m, g, n, 'car:' + cid);
    if (!s.knownMats[m]) s.knownMats[m] = true; carRelCheck(s, c, st); return { ok: true, n, g, p };
  }
  // 2026-11-20 사용자: 상단 호위 의뢰 (시안 docs/design/mockups/caravan) — 관계 2단계 이상 상단이 머무는 동안 부탁(방문마다 escChance), 플레이어가 게시판에 올리면 보통 전투 의뢰처럼 맡음
  //   보상은 상단이 냄(그 등급 의뢰 보상 × escPay) · 길드는 평소 수수료. 성공: 관계 +escRel · 다음 방문 1~2주 빨라짐 · 다음 주문서 값 +escBonus / 실패: 관계 −escRelFail · 다음 방문 +2주 / 거절 · 아무도 안 맡음: 변화 없음
  function carEscOffer(s, c, st) {
    const E = s.cfg.econ; if (st.escort && st.escort.state === 'posted') return; st.escort = null; if (!(E.escOn != null ? E.escOn : 1) || carRelLv(s, st) < 2) return;
    const R = carHR(s.seed, s.week, CARS.indexOf(c) + 11); if (R() >= (E.escChance != null ? E.escChance : 0.5)) return;
    const g = Math.min(s.grade, c.g), C = []; for (const k in TPL) if (+k.split('_')[1] === g) for (const t of TPL[k]) if (t.enemies && t.enemies.length) C.push(t); if (!C.length) return;
    const T = C[Math.floor(R() * C.length)]; st.escort = { state: 'offer', tid: T.id, g, reward: Math.round(s.cfg.quest.reward[g] * (E.escPay || 1.2)) };
  }
  function carEscort(s, cid, act) {
    const c = CARS.find(x => x.id === cid), st = c && (s.car || {})[cid], o = st && st.escort; if (!o || o.state !== 'offer' || !st.here) return { ok: false, why: '받을 수 있는 호위 부탁이 없습니다' };
    if (act === 'no') { o.state = 'refused'; log(s, `${c.boss}(${c.name})의 호위 부탁을 거절했습니다.`, 'town'); return { ok: true }; }
    const q = makeQuest(s, o.g, o.tid); if (!q) return { ok: false, why: '게시판에 올릴 수 없습니다' };
    Object.assign(q, { esc: cid, reward: o.reward, name: `상단 호위: ${c.name}`, weeks: s.cfg.econ.escWeeks || 2, x2: false }); s.board.push(q); o.state = 'posted'; o.qid = q.id;
    log(s, `${c.name} 호위 의뢰를 게시판에 올렸습니다. 보상 ${o.reward}G (상단이 냄) · ${q.weeks}주.`, 'sys'); return { ok: true, q };
  }
  function carEscLeave(s, c, st) {   // 상단이 떠날 때: 호위 카드는 이번 주 출발까지 남겨 두고(상단과 함께 떠남), 다음 주에도 남아 있으면 거둠
    const o = st.escort; if (!o) return; if (o.state === 'posted') { if (s.board.some(q => q.id === o.qid)) o.expire = s.week + (s.cfg.econ.escWait != null ? s.cfg.econ.escWait : 2); return; } st.escort = null; }
  function carEscExpire(s, c, st) { const o = st.escort; if (!o || o.state !== 'posted' || o.expire == null || s.week < o.expire) return; const i = s.board.findIndex(q => q.id === o.qid); if (i >= 0) { s.board.splice(i, 1); log(s, `${c.name}이 떠나 아무도 맡지 않은 호위 의뢰를 거뒀습니다.`, 'expire'); } st.escort = null; }
  function escAfter(s, q, ok) {
    const c = CARS.find(x => x.id === q.esc), st = c && (s.car || {})[c.id]; if (!st) return; const E = s.cfg.econ;
    if (ok) { st.rel += E.escRel != null ? E.escRel : 100; st.next = Math.max(s.week + 1, st.next - (1 + (carHR(s.seed, s.week, 7)() < 0.5 ? 1 : 0))); st.bonus = E.escBonus != null ? E.escBonus : 0.1; carRelCheck(s, c, st); log(s, `${c.name} 호위 성공! ${c.boss}: "덕분에 무사히 왔어요. 다음엔 더 일찍 들르고, 값도 더 쳐 드릴게요."`, 'success', { car: { id: c.id, ev: 'escOk' } }); }
    else { st.rel = Math.max(0, st.rel - (E.escRelFail != null ? E.escRelFail : 50)); st.next += 2; log(s, `${c.name} 호위에 실패했습니다. 짐 일부를 잃은 ${c.boss}이(가) 실망했습니다. (관계 −${E.escRelFail != null ? E.escRelFail : 50})`, 'fail', { car: { id: c.id, ev: 'escNg' } }); }
    if (st.escort && st.escort.qid === q.id) st.escort = null;
  }
  const carTalk = (c, ev, lv) => ev === 'esc' ? c.talk.esc : ev === 'bye' ? c.talk.bye.replace('{gap}', `${c.gap[0]}~${c.gap[1]}`) : c.talk.hi[Math.max(0, Math.min(2, (lv || 1) - 1))];
  function carSell(s, cid, m, n) {   // 길드가 창고 소재를 머무는 상단에 팖
    const c = CARS.find(x => x.id === cid), st = c && (s.car || {})[cid]; if (!st || !st.here) return { ok: false, why: '상단이 마을에 없습니다' };
    const o = st.order.find(x => x.m === m); if (!o) return { ok: false, why: '이 상단은 그 소재를 사지 않습니다' };
    n = Math.min(n, o.max - o.sold, s.mats[m] || 0); if (n <= 0) return { ok: false, why: o.sold >= o.max ? '주문 수량을 다 채웠습니다' : '창고에 없습니다' };
    const p = carPrice(s, o), g = p * n; s.mats[m] -= n; o.sold += n; st.rel += g; s.gold += g; s.month.car = (s.month.car || 0) + g; s.month.carN = (s.month.carN || 0) + n;
    carRelCheck(s, c, st); return { ok: true, n, g, p };
  }
  function carRelCheck(s, c, st) { if (MO(s) && c.id === 'farm') return; const lv = carRelLv(s, st); if (lv > (st.lv || 1)) { st.lv = lv; log(s, `${c.name}과 사이가 가까워졌습니다 (관계 ${lv}단계). 다음부터 주문이 늘어납니다.`, 'unlock'); } }
  function carConsSell(s, c, st) {   // 상단이 오면 맡아 둔 위탁 소재를 주문서대로 팖: 모험가에게 판매가 − 수수료, 길드는 수수료
    for (const e of (s.cons || []).slice()) { const o = st.order.find(x => x.m === e.m); if (!o || o.sold >= o.max) continue;
      const k = Math.min(e.n, o.max - o.sold), sale = carPrice(s, o) * k, fee = consignFeeOf(s, sale); o.sold += k; st.rel += sale; e.n -= k;
      payParty(s, e.ids, sale - fee); s.gold += fee; s.month.consign = (s.month.consign || 0) + fee; s.month.consignN = (s.month.consignN || 0) + k;
      if (e.n <= 0) s.cons.splice(s.cons.indexOf(e), 1); }
    carRelCheck(s, c, st);
  }
  function carWeekly(s) {
    if (!carOn(s)) return; const E = s.cfg.econ, keep = E.consWeeks || 8;
    for (const c of carOpenList(s)) { const st = carState(s, c);
      if (s.tutR && s.tutR.seq) { if (tutR(s)) continue; if (!st.tseq) { st.tseq = 1; st.next = Math.max(st.next, s.tutR.end.week + 2 + (E.carNotice != null ? E.carNotice : 2)); } }   // 82절 자: seq 판의 첫 상단 — 예고가 「끝」 + 2주보다 앞서지 않음 (그동안 상단은 쉼)
      carEscExpire(s, c, st);
      if (st.here && s.week >= st.until) { carEscLeave(s, c, st); st.here = false; for (const o of st.order) st.last[o.m] = o.mult; st.order = []; st.wares = []; st.gifts = []; st.next = s.week + carGap(s, c); log(s, `${c.name}이 떠났습니다.`, 'town', { car: { id: c.id, ev: 'bye' } }); }
      if (!st.here && s.week === st.next - (E.carNotice != null ? E.carNotice : 2)) log(s, `리나: "${c.name}이 ${E.carNotice != null ? E.carNotice : 2}주 뒤 들른답니다."`, 'town', { car: { id: c.id, ev: 'notice', n: E.carNotice != null ? E.carNotice : 2 } });   // 2026-11-20 사용자: 예고도 리나 대화로
      if (!st.here && s.week >= st.next) { st.here = true; st.until = s.week + (E.carStay || 1); st.order = carMakeOrder(s, c, st); st.wares = carMakeWares(s, c, st); st.gifts = carMakeGifts(s, c); carEscOffer(s, c, st);   // 50절 상단-A: 선물 진열
        log(s, `${c.name}이 마을에 들렀습니다. 주문서: ${st.order.map(o => `${MAT[o.m].name} ×${o.mult} (${o.max}개)`).join(' · ')}${st.wares.length ? ` · 파는 물건: ${st.wares.map(w => MAT[w.m].name).join(' · ')}` : ''}`, 'town', { car: { id: c.id, ev: 'hi', lv: carRelLv(s, st), esc: !!st.escort } }); carConsSell(s, c, st); } }
    { const B = new Set(); for (const x of carHere(s)) for (const q of s.car[x.id].order) B.add(q.m); for (const x of carHere(s)) s.car[x.id].wares = (s.car[x.id].wares || []).filter(w => !B.has(w.m) || w.sold); }   // 2026-11-23: 같은 주에 온 다른 상단이 사는 소재도 팔지 않음
    for (const e of (s.cons || []).slice()) if (s.week - e.w >= keep) { payParty(s, e.ids, matPrice(s, e.m) * e.n); mktAdd(s, e.m, e.n); s.cons.splice(s.cons.indexOf(e), 1); }   // 8주가 지나면 모험가가 찾아가 시장에 팖
  }
  function consWant(s, party, m) {   // 모험가 위탁 판단: 그 소재를 사 간 상단이 있고, 지난 상단 값 × 90%가 길드 매입 · 시장보다 10% 넘게 높고, 돈이 급하지 않을 때 [임시]
    if (!carOn(s)) return false; const lm = carLastMult(s, m); if (!lm) return false; const mp = matPrice(s, m), alt = Math.max(mp, matBuyPrice(s, m));
    if (mp * lm * 0.9 < alt * (s.cfg.econ.consEdge != null ? 1 + s.cfg.econ.consEdge : 1.1)) return false;
    return (party || []).every(a => a && !needsMoney(s, a)) && (s.mats[m] || 0) + consN(s, m) < (s.cfg.econ.storeCap || 30);
  }
  function consAdd(s, ids, m) { const L = s.cons = s.cons || [], key = ids.join(','), e = L.find(x => x.m === m && x.ids.join(',') === key && x.w === s.week); if (e) e.n++; else L.push({ m, ids: ids.slice(), n: 1, w: s.week }); }
  // 자동 플레이: 상단이 머무는 동안 메뉴 재료는 팔지 않고(식당용), 나머지 창고 소재를 리퀘스트 필요량만 남기고 주문서대로 팖
  function autoCar(s) { if (!carOn(s)) return; const RS = reqReserve(s), low = s.cfg.econ.gqAutoLow != null ? s.cfg.econ.gqAutoLow : 4, menu = new Set(); for (const d of DISH) if (s.dishes[d.name]) for (const m of d.mats) menu.add(m);
    for (const c of carHere(s)) for (const o of s.car[c.id].order) { if (menu.has(o.m)) continue; const keep = (RS[o.m] || 0) + (menu.has(o.m) ? low : 0), n = (s.mats[o.m] || 0) - keep; if (n > 0) carSell(s, c.id, o.m, n); } }
  // ---------- 튜토리얼 도우미 (2026-11-18, docs/design/튜토리얼.md) ----------
  function tutPost(s, tid) { for (let i = s.board.length - 1; i >= 0; i--) if (s.board[i].tid === tid) s.board.splice(i, 1); const q = NWQ(s) && FRB[tid] ? makePaper(s, tid, 1) : makeQuest(s, 0, tid); tutEase(q); s.board.push(q); return q; }   // 같은 의뢰가 먼저 붙어 있으면 내리고 튜토리얼 의뢰로 바꿔 붙임 (2026-11-19)   // 정해진 의뢰를 게시판에 올림
  // 2026-11-19 첫 의뢰 쉽게: 원래 멧돼지 2마리면 Lv1 전사 혼자 300판 중 300판 짐 → 1마리 · 체력 50% · 공격 70% [임시] (300판: 첫 판에 무사히 이김 275판, 다시 굴려도 못 이긴 판 0)
  function tutEase(q) { if (!q) return; q.tutorial = true; /* 2026-11-22 야간 작업 1 · 5: 첫 원정 짧게(tutLaunch) · 「연습」 표시용 */ if (!q.enemies || !q.enemies.length) return; q.enemies = [Object.assign({}, q.enemies[0], { hp: q.enemies[0].hp * 0.5, atk: q.enemies[0].atk * 0.7 })]; if (q.seen) q.seen = q.seen.slice(0, 1); }
  function tutLaunch(s, aid, qid) {   // 정해진 모험가를 정해진 의뢰로 바로 출발시킴 (강제)
    const a = s.advs.find(x => x.id === aid), q = s.board.find(x => x.id === qid); if (!a || !q || a.state !== 'town') return false;
    s.board.splice(s.board.indexOf(q), 1);
    if (q.nw) { nqLaunch(s, q, [a]); return true; }   // 2026-11-27 바닥 5: 새 종이는 박자로 진행 (첫 의뢰 「오늘 저녁 삼겹살」은 일 칸만이라 늘 해냄)
    launchSure(s, q, [a]);
    { const x = s.active[s.active.length - 1]; if (x && q.tutorial) { x.start = s.week - 1; x.back = s.week; } }   // 2026-11-22 야간 작업 1: 주 넘김 차례상 back = 지금 주여야 다음 주 넘김에서 돌아옴 (전엔 2번째 주 넘김 = 약 65초)
    return true;
  }
  // 첫 의뢰 · 튜토리얼 리퀘스트는 꼭 성공하고 다치지 않게: 결과가 나쁘면 출발을 되돌리고 다시 굴림 (40번 안에 안 되면 결과를 성공으로 고침)
  function launchSure(s, q, party) {
    const keep = party.map(a => JSON.stringify(a)), top = s.log[0], uid0 = s.uidNext, g0 = s.gold, mm = s.month.meal, su = s.seatUsed;
    for (let k = 0; k < 40; k++) {
      launchParty(s, q, party, questP(s, party, q));
      const x = s.active[s.active.length - 1], good = x.ok && !x.late && (!x.fight || x.fight.units.every(u => !u.down));
      if (good) return;
      if (k === 39) { x.ok = true; x.late = false; x.fight = null; return; }   // 그래도 안 되면 성공으로 고치되, 진 전투 기록은 버림 (미니 뷰가 쓰러지는 장면을 재생하지 않게 — 비전투 수행 장면으로)
      s.active.pop(); party.forEach((a, i) => Object.assign(a, JSON.parse(keep[i]))); while (s.log.length && s.log[0] !== top) s.log.shift(); s.uidNext = uid0; s.gold = g0; s.month.meal = mm; s.seatUsed = su;
    }
  }
  function tutSpawn(s, o) {   // 튜토리얼 모험가: 창립 멤버처럼 늘 길드에 머물고, 바로 로비에 있음. male: 남자(로비 그림은 id 홀수 = 남자, 이름은 남자 이름 중에서)
    o = o || {}; if (o.male && s.nextId % 2 === 0) s.nextId++;
    const a = spawnAdv(s, { attach: 20, home: true, core: o.core, quiet: true, desk: true }); a.state = 'town'; a.until = 0;
    a.tutIn = 1;   // 101절 (P-30 · N-15 · 결정 42-194 ~ 42-197): 「들였지만 아직 문 밖」 — 셈에서는 길드에 있음 · 화면이 장면의 차례에 tutEnter로 들임(끈 판 · 켠 판 모두) · 화면 없이 도는 판은 tutInBeat · nqLaunch가 풂
    if (o.male) { const used = new Set(s.advs.filter(x => x !== a).map(x => x.name)), MALE = '아론 카스 에단 가빈 이반 켄트 마커스 오웬 세스 울릭 웨스 브루노 데인 펠릭 호레이스 잭 레오 네드 피터 사일러스 테오 빅터 노아 벤 조엘 라이언 토빈 다넬 고든'.split(' '), M = NAMES.filter(n => MALE.includes(n) && !used.has(n)); if (M.length) a.name = M[ri(s, M.length)]; }
    log(s, `${a.cls} ${J(a.name, '이', '가')} 길드를 처음 찾아왔습니다.`, 'arrive', { who: [a.name] });
    return a;
  }
  function tutReq(s, key) {   // 정해진 리퀘스트를 바로 엶
    const R = reqOf(s), d = NQ_BY[key]; if (!d || R.open.some(r => r.key === key)) return null;
    const ow = reqOwnerFor(s, d), r = { id: 'r' + (R.next++), key, state: 'open', stage: 1, who: ow ? ow.id : null, party: ow && d.party ? [ow.id] : [], refused: {}, at: s.week, isNew: true, fails: 0, tut: true };
    R.open.push(r); reqLog(s, r, 'req', `${J(reqGiver(s, r), '이', '가')} 리퀘스트를 맡겼습니다: 「${reqName(s, r)}」`); return r;
  }
  // ---------- 2026-12-07 80절 · 튜토리얼 두 묶음 — 차례를 규칙이 쥠 (명세 「튜토리얼 두 묶음」 튜-규-A ~ J · 결정 42-91 ~ 42-111) ----------
  //   스위치: tut,on(1 = 이 튜토리얼 · 0 = 지금대로) · tut,auto(1 = 걸음이 열린 박자에 규칙이 봇의 손을 씀 · 0 = 사람이 함) [임시 이름]
  //   상태 s.tutR [임시 이름] = { auto, cur(열린 걸음), done{걸음: 끝난 주}, open{걸음: 열린 주}, mark{화면이 끝났다고 알린 걸음}, menu{메뉴: 열린 주}, wid · aid(두 모험가) · qid(첫 의뢰) · r6 · r7(리퀘스트), end{week, pop, fame} }
  //   지금 화면의 s.tut(tutorial.js)과 따로 둠 — 스위치를 켜기 전까지 서로 부딪히지 않게. 옛 저장에는 s.tutR가 없음 = 「튜토리얼이 끝난 판」
  const TUTC = s => s.cfg.tut || {};
  const tutR = s => (s.tutR && !s.tutR.end ? s.tutR : null);   // 열려 있는 튜토리얼(1주 ~ 「끝」) — 끝났거나 없으면 null
  const TUT_K = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const TUT_W = { T1: 0, T2: 1, T3: 2, T4: 4, T5: 4, T6: 5, T7: 6 };   // 걸음이 열리는 주 (s.week = n주 − 1 · 명세 2장)
  const TUT_MENU = { T2: 'fac', T3: 'meals', T4: 'mgmt', T6: 'req' };   // 걸음이 열리면 그 메뉴가 열림 (사람의 화면이 여는 때와 같음 · 마을은 「끝」에서)
  const TUT_HOLD = { T1: 1, T2: 1, T3: 1, T6: 1, T7: 1 };   // 이 걸음이 있는 주에는 걸음이 끝날 때까지 새 게시판 의뢰를 받지 않음 (T4 · T5 · 끝은 막지 않음)
  function tutMenu(s, k) { const t = s.tutR; if (!t || t.end) return true; return !!(t.menu && t.menu[k] != null); }   // 그 메뉴가 열렸는가 (튜토리얼이 아니면 늘 열림)
  const tutInLobby = (s, id) => { const a = s.advs.find(x => x.id === id); return !!(a && a.alive && a.state === 'town' && !onTrip(s, id) && !reqReserved(s, a) && !lobBusy(a)); };   /* 92절: 보고를 마친 뒤 */
  function tutOpenWeek(s, t, k) {   // 그 걸음이 열릴 수 있는 첫 주 — 앞 걸음이 늦게 끝났으면 그다음 주 (같은 주에 놓인 T4 → T5는 같은 주)
    const i = TUT_K.indexOf(k); if (i <= 0) return 0; const pk = TUT_K[i - 1], pd = t.done[pk]; if (pd == null) return Infinity;
    return Math.max(TUT_W[k], pd + (TUT_W[k] === TUT_W[pk] ? 0 : 1));
  }
  function tutNoGo(s) {   // 걸음이 있는 주가 시작되면 그 걸음이 끝날 때까지 새 게시판 의뢰를 받지 않음
    const t = tutR(s); if (!t) return false;
    if (t.seq) return t.done.T7 == null;   // 82절 마: T7이 끝날 때까지 새 게시판 의뢰를 받지 않음(걸음이 보낸 원정만) · 넘기는 동안과 그 뒤는 평소대로
    const k = TUT_K.find(x => t.done[x] == null); return !!(k && TUT_HOLD[k] && s.week >= tutOpenWeek(s, t, k));
  }
  function tutGive(s) {   // T3: 리나가 향신료 1개 · 멧돼지 고기가 없으면 고기도 1개 (지금 tutorial.js give()를 규칙으로 옮김)
    s.mats = s.mats || {}; s.knownMats = s.knownMats || {}; s.knownMats.mat_x019 = s.knownMats.mat_x003 = true;
    if (!(s.mats.mat_x019 > 0)) s.mats.mat_x019 = 1; if (!(s.mats.mat_x003 > 0)) s.mats.mat_x003 = 1;
  }
  function tutStart(s) {   // 튜-규-A: 새 게임(모험가 0명) → 걸음 T1을 엶
    s.tutR = { auto: TUTC(s).auto === 0 ? 0 : 1, cur: null, done: {}, open: {}, mark: {}, menu: {}, wid: null, aid: null, qid: null, r6: null, r7: null, end: null, pop0: s.pop || 0, fame0: s.fame || 0 };
    if (TUTC(s).seq) Object.assign(s.tutR, { seq: 1, ack: {}, doneT: {}, rew: {}, passing: null, pass: null });   // 82절: 걸음을 이어서 엶 (tut,seq — 새 게임 때 정해져 그 판 내내)
    tutOpen(s, 'T1');
  }
  function tutOpen(s, k) {   // 걸음을 엶: 「열릴 때 규칙이 하는 일」(명세 2장)
    const t = s.tutR; t.cur = k; t.open[k] = s.week; if (TUT_MENU[k] && t.menu[TUT_MENU[k]] == null) t.menu[TUT_MENU[k]] = s.week;
    if (k === 'T1') { t.wid = tutSpawn(s, { core: 0, male: true }).id; t.qid = tutPost(s, 'q_hunt_F_2').id; }
    else if (k === 'T3') { tutGive(s); }   // 그 말은 화면(tutorial.js)이 함
    else if (k === 'T5') { s.gold += 100; s.month.other = (s.month.other || 0) + 100; log(s, '리나가 청소하다 찾은 금화 100G를 금고에 넣었습니다.', 'sys'); }
    else if (k === 'T6') { const r = tutReq(s, 'f_req_bat01'); t.r6 = r ? r.id : null; }
    else if (k === 'T7') { const R = reqOf(s), d = NQ_BY['f_req_bat07']; if (d && !R.open.some(x => x.key === d.id) && !R.done[d.id]) { const ow = reqOwnerFor(s, d), r = { id: 'r' + (R.next++), key: d.id, state: 'open', stage: 1, who: ow ? ow.id : null, party: [], refused: {}, at: s.week, isNew: true, fails: 0, sure: true }; R.open.push(r); reqLog(s, r, 'req', `${J(reqGiver(s, r), '이', '가')} 리퀘스트를 맡겼습니다: 「${reqName(s, r)}」`); t.r7 = r.id; } }
    if (t.auto) tutHand(s, k);
  }
  function tutHand(s, k) {   // 튜-규-D: 봇의 손 — 사람이 화면에서 부르는 것과 같은 함수
    const t = s.tutR, R = reqOf(s);
    if (k === 'T1') tutLaunch(s, t.wid, t.qid);
    else if (k === 'T2') { const spot = OLD_TABLES.find(([gx, gy]) => placeOk(s, 'table', { gx, gy })); if (spot) placeBuy(s, 'table', { gx: spot[0], gy: spot[1] }); }
    else if (k === 'T3') { tutGive(s); cook(s, ['mat_x003', 'mat_x019']); }
    else if (k === 'T5') build(s, '집무실');
    else if (k === 'T6' || k === 'T7') {
      const rid = k === 'T6' ? t.r6 : t.r7, r = R.open.find(x => x.id === rid); if (!r) return;
      for (const id of [t.wid, t.aid]) { if (id == null || r.party.includes(id) || r.party.length >= reqPR(r, NQ_BY[r.key])[1]) continue; reqNominate(s, rid, id); }
      if (reqSend(s, rid)) reqLaunchTut(s, rid, true);
    }
  }
  function tutFinished(s, k) {   // 튜-규-C: 걸음이 끝났는가 (명세 2장 「끝나는 때」)
    const t = s.tutR, R = reqOf(s);
    if (k === 'T1') { const a = s.advs.find(x => x.id === t.wid); if (a && (a.state === 'quest' || onTrip(s, t.wid))) t.went1 = true; return !!t.went1 && tutInLobby(s, t.wid); }
    if (k === 'T2') return placedN(s, 'table') > 0;
    if (k === 'T3') return Object.keys(s.dishes || {}).length > 0;
    if (k === 'T4') return !!(t.auto || t.mark.T4);
    if (k === 'T5') return !!(s.built['집무실'] && (t.auto || t.mark.T5));
    if (k === 'T6' || k === 'T7') { const rid = k === 'T6' ? t.r6 : t.r7, r = R.open.find(x => x.id === rid);
      if (t.seq) return !r && !!R.done[k === 'T6' ? 'f_req_bat01' : 'f_req_bat07'] && tutInLobby(s, t.wid) && tutInLobby(s, t.aid);   // 82절 라: 해내고 두 사람이 로비에 돌아왔을 때
      return !r || r.state === 'queued' || r.state === 'active'; }
    return false;
  }
  function tutCheck(s) {   // 걸음이 끝났는지 보고 넘김 — 박자마다(tutTick) · 사람의 판은 시간이 멈춘 동안 화면이 프레임마다 부름
    const t = tutR(s); if (!t || !t.cur) return t ? t.cur : null;
    const k = t.cur; if (!tutFinished(s, k)) return k;
    t.done[k] = s.week; t.cur = null;
    if (t.seq) { t.doneT[k] = s.tick; tutReward(s, k); }   // 82절 아: 걸음이 끝난 박자에 보상
    if (k === 'T2' && t.aid == null) t.aid = tutSpawn(s, { core: 1 + ri(s, 4) }).id;   // 테이블이 놓이면 둘째 모험가(전사가 아닌 직업)
    return null;
  }
  function tutDone(s, k) { const t = tutR(s); if (!t || t.cur !== k) return false; t.mark[k] = true; tutCheck(s); return true; }
  // ---------- 82절 (2026-12-07 계산기 · 결정 42-128 ~ 42-133): 튜토리얼을 묶음으로 잇고, 장부를 마지막에 — 스위치 tut,seq [임시 이름] ----------
  //   차례 T1 → T2 → T3 → T5 → T6 → T7 → 「월말로 넘김」(tutPass) → T4 → 「끝」 · 다음 걸음은 앞 걸음이 끝나고 화면이 완료 창을 닫았다고 알린 뒤(tutAck) 곧바로 — 봇(auto)은 알림 없이 곧바로
  //   상태(s.tutR에 더함): seq 1 · ack{걸음: 화면이 창을 닫음} · doneT{걸음: 끝난 박자} · rew{걸음: { gold, gift }} · passing{week, due, gold, done, tick}(넘기는 중) · pass{from, week, weeks, gold, done}(넘긴 결과)
  const TUT_SEQ = ['T1', 'T2', 'T3', 'T5', 'T6', 'T7', 'T4'], TUT_GIFT = { T3: 1, T7: 1 };   // 묶음의 끝 = T3 · T7
  function tutReward(s, k) {   // 82절 아: 금화 tut,stepGold(달의 「기타」 수입) · 묶음의 끝에 꿀 과자 tut,bundleGift개(길드의 선물 창고 · 얻은 길 「튜토리얼」)
    const C = TUTC(s), t = s.tutR, g = C.stepGold != null ? C.stepGold : 5, n = TUT_GIFT[k] ? (C.bundleGift != null ? C.bundleGift : 1) : 0;
    if (g) { s.gold += g; s.month.other = (s.month.other || 0) + g; }
    if (n) giftAdd(s, 'gift_honey', n, '튜토리얼');
    t.rew[k] = { gold: g, gift: n ? { id: 'gift_honey', n } : null };
    log(s, `튜토리얼 보상: 금화 ${g}G${n ? ` · ${(giftOf('gift_honey') || {}).name || '꿀 과자'} ${n}개` : ''}`, 'sys');   // [임시 글]
  }
  function tutAck(s, k) {   // 82절 다: 화면이 「튜토리얼 완료!」 창을 닫았다고 알림 → 다음 걸음이 곧바로 열림 (T4면 「끝」) · 돌려줌: 받았으면 true
    const t = tutR(s); if (!t || !t.seq || t.done[k] == null) return false; t.ack[k] = true; tutTickSeq(s, t); return true;
  }
  const LEDGER_IN = ['train', 'wage', 'fee', 'resale', 'meal', 'tavern', 'subsidy', 'upkeep', 'other', 'reqIn', 'scout', 'prep', 'cpay', 'csup', 'matBuy', 'consign', 'order', 'gq', 'car', 'carBuy', 'gift', 'shop', 'royal'];   // 운영 순이익(monthly의 net)에 드는 칸
  const ledgerIn = M => { let n = 0; if (!M) return 0; for (const k of LEDGER_IN) if ((M[k] || 0) > 0) n += M[k]; for (const v of Object.values(M.fac || {})) if (v > 0) n += v; return n; };   // 83절 8 · 42-138: 장부의 수입(+인 칸의 합) [임시 — 화면의 장부와 같은 셈인지는 유키가 맞춤]
  function tutPassBegin(s, t) { t.ack.T7 = true; t.passing = { week: s.week, due: (Math.floor(s.week / WPM) + 1) * WPM, gold: s.gold, done: s.stats.done || 0, tick: s.tick, in0: ledgerIn(s.month) }; }   // 다음 월말(달이 바뀌는 주)까지
  function tutPass(s) {   // 82절 바: 「월말로 넘김」 — 다음 월말 결산이 끝난 바로 뒤까지 박자를 돌림(튜토리얼의 막음은 그대로 · 두 모험가는 평소처럼 의뢰를 다님). 사람의 판은 화면이 T7의 창을 닫은 뒤 부름 · 봇은 T7이 끝난 박자에 규칙이 넘김을 시작함
    //   돌려줌: { from(넘기기 시작한 주 s.week), week(넘긴 뒤의 주), weeks(넘어간 주 수), gold(그동안 금고가 늘고 준 것 — 5주 첫머리까지), done(해낸 의뢰 수), earn(그동안의 벌이 = 수입의 합 · 월말 결산까지 — 83절 8) } · 침공을 보는 중이면 멈추고 { cut: true }. 나중의 「튜토리얼 건너뛰기」가 부를 자리
    const t = tutR(s); if (!t || !t.seq || t.done.T7 == null) return null; if (t.pass) return Object.assign({}, t.pass);
    if (!t.passing) tutPassBegin(s, t);
    let guard = BPW(s) * (WPM + 2);
    while (!t.pass && guard-- > 0) { if (battleLive(s)) return { cut: true }; stepBeat(s); }
    return t.pass ? Object.assign({}, t.pass) : { cut: true };
  }
  function tutTickSeq(s, t) {   // 82절: 박자마다(그리고 tutAck 때) — 끝났는지 → 넘김이 끝났는지 → 창이 닫혔는지 → 다음 걸음 (주에 묶인 조건 TUT_W · T5의 「하루 뒤」는 쓰지 않음)
    tutCheck(s);
    if (t.cur) { if (t.auto && !tutFinished(s, t.cur)) tutHand(s, t.cur); tutCheck(s); if (t.cur) return; }
    if (t.passing && !t.pass) { if (s.week < t.passing.due) return; const P = t.passing; t.pass = { from: P.week, week: s.week, weeks: s.week - P.week, gold: Math.round(s.gold - P.gold), done: (s.stats.done || 0) - P.done, earn: Math.round(Math.max(0, ledgerIn(s.lastMonth) - (P.in0 || 0))) }; }   // 83절 8 · 42-138: earn = 그동안의 벌이(넘기기 시작한 때부터 월말 결산까지의 수입의 합 — 그 달의 장부에서)
    const i = TUT_SEQ.findIndex(x => t.done[x] == null), prev = i < 0 ? 'T4' : i > 0 ? TUT_SEQ[i - 1] : null;
    if (prev && !t.auto && !t.ack[prev]) return;   // 화면이 완료 창을 닫을 때까지
    if (i < 0) { t.end = { week: s.week, pop: (s.pop || 0) - (s.cfg.town.startPop || 0), fame: (s.fame || 0) - (t.fame0 || 0), tick: s.tick }; t.menu.town = t.menu.town != null ? t.menu.town : s.week; return; }   // 「끝」
    const k = TUT_SEQ[i];
    if (k === 'T4' && !t.pass) { if (t.auto && !t.passing) tutPassBegin(s, t); return; }   // 사람의 판은 화면이 tutPass를 부름
    if ((k === 'T2' || k === 'T3') && !tutInLobby(s, t.wid)) return;   // 전사가 로비에 있을 때 (42-99)
    if ((k === 'T6' || k === 'T7') && (!tutInLobby(s, t.wid) || !tutInLobby(s, t.aid))) return;   // 두 모험가가 모두 로비에 (42-111)
    tutOpen(s, k); tutCheck(s);
  }
  const tutEndW = (s, d) => !!(s.tutR && s.tutR.seq && (!s.tutR.end || s.week < s.tutR.end.week + d));   // 82절 자: 「끝」의 주 + d주보다 앞인가 (tut,seq 판만)   // 화면에서만 끝나는 걸음(T4 장부의 네 칸 · T5의 수수료 안내)을 화면이 알림
  function tutTick(s) {   // 박자마다: 끝났는지 → 다음 걸음을 열 때인지 → 「끝」 (stepBeat의 beatLook 앞)
    const t = tutR(s); if (!t) return;
    if (t.seq) return tutTickSeq(s, t);   // 82절: 이어서 여는 차례
    tutCheck(s);
    if (t.cur) { if (t.auto && !tutFinished(s, t.cur)) tutHand(s, t.cur); tutCheck(s); return; }
    const k = TUT_K.find(x => t.done[x] == null);
    if (!k) {   // 「끝」: T7이 끝난 뒤의 첫 월말(8주 끝보다 앞서지 않음) — 그때의 인구 · 명성을 적어 둠(42-105)
      const due = Math.max(8, Math.ceil((t.done.T7 + 1) / WPM) * WPM);
      if (s.week >= due) { t.end = { week: s.week, pop: (s.pop || 0) - (s.cfg.town.startPop || 0), fame: (s.fame || 0) - (t.fame0 || 0) }; t.menu.town = t.menu.town != null ? t.menu.town : s.week; }
      return;
    }
    const W = BPW(s), w0 = tutOpenWeek(s, t, k); if (s.week < w0) return;
    if (k === 'T2' || k === 'T3') { if (!tutInLobby(s, t.wid)) return; }   // 주가 바뀐 뒤 전사가 로비에 돌아왔을 때 (42-99)
    if (k === 'T5' && s.tick < s.week * W + 10) return;   // 주가 바뀌고 하루(10박자) 뒤 [임시 — 명세 6장 2]
    if (k === 'T6' || k === 'T7') { if (!tutInLobby(s, t.wid) || !tutInLobby(s, t.aid)) return; }   // 두 모험가가 모두 로비에 있을 때 (결정 42-111)
    tutOpen(s, k); tutCheck(s);
  }
  // 대장간 (2026-11-19 사용자: A안 · 금화로 사서 주기 없앰 · 「만들기」와 「선물하기」를 따로)
  //   만들기: 길드 창고 소재 + 공임 gear.craftFee[등급] [임시] → 길드 장비 창고 s.gearInv[아이템 id]. 조합법 = 소재 편집기 장비 조합법
  //   선물: 창고에 있는 장비 중 그 모험가 칸(직업에 맞는 종류)에 맞고 지금보다 높은 등급(길드 등급까지)을 줌 · 애착 +gear.giftAttach[등급] [임시]
  const matName = id => (MAT[id] || {}).name || id;
  const GEAR_T = [['sword', 'bow', 'staff', 'mace', 'dagger'], ['heavy', 'light', 'robe', 'robe', 'light'], ['ring', 'anklet', 'necklace', 'rosary', 'gloves']];
  const gearType = (core, k, acc) => k === 2 ? GEAR_T[2][acc != null ? acc : core] : GEAR_T[k][core];   // 54절 장-B: 장신구 = 그 사람의 accStat(없으면 주력)의 것 — 반지 = 힘 · 발찌 = 민첩 · 목걸이 = 지력 · 묵주 = 정신 · 장갑 = 기교
  const GEAR_ITEMS = () => ((GD.content && GD.content.items) || []).filter(i => i.kind === 'gear');
  const gearSlot = it => GEAR_T.findIndex(L => L.includes(it.gtype));
  // ---------- 2026-12-01 넘김 글 54절 · 명세 「대장간」 1 ~ 4장 ----------
  //   품: 가게의 품목을 인구에 — s.shopOpen['F:main' | 'F:acc' | 'E:main' …] = 들어온 주 (한번 들어오면 빠지지 않음)
  //   위: 위시리스트 a.wish = { id } — 한 번 정하면 그 칸이 채워질 때까지 · 사: 사서 건네기 · 장: a.accStat (장신구의 능력치)
  const shopKey = (g, k) => GR[g] + ':' + (k === 2 ? 'acc' : 'main');
  const shopPop = (s, g, k) => { const L = s.cfg.gear[k === 2 ? 'shopPopAcc' : 'shopPopMain'] || []; return L[g] != null ? L[g] : (L.length ? L[L.length - 1] : 0); };
  function shopHas(s, it) {   // 품-B: ① 대장간 ② 등급 ≤ 길드 등급 ③ 인구 ≥ 문턱 (한번 들어왔으면 그대로)
    if (typeof it === 'string') it = GEAR_ITEMS().find(i => i.id === it); if (!it || !(s.townUnlock || {}).smith) return false;
    const g = GR.indexOf(it.grade), k = gearSlot(it); if (g < 0 || g > s.grade) return false;
    return (s.shopOpen || {})[shopKey(g, k)] != null || (s.pop || 0) >= shopPop(s, g, k);
  }
  function shopNext(s) {   // 품-D: 아직 안 들어온 품목 가운데 가장 가까운 것 (길드 등급 안에서) → [{ g, k: 'main' | 'acc', pop }]
    if (!(s.townUnlock || {}).smith) return []; const L = [];
    for (let g = 0; g <= s.grade && g < GR.length; g++) for (const k of [0, 2]) if ((s.shopOpen || {})[shopKey(g, k)] == null && (s.pop || 0) < shopPop(s, g, k)) L.push({ g, k: k === 2 ? 'acc' : 'main', pop: shopPop(s, g, k) });
    if (!L.length) return []; const m = Math.min(...L.map(x => x.pop)); return L.filter(x => x.pop === m);
  }
  function shopSync(s, silent) {   // 품-B · 품-C: 주마다 — 새로 들어온 품목을 적고 기록 한 줄 [임시 글]
    if (!(s.townUnlock || {}).smith) return; s.shopOpen = s.shopOpen || {};
    for (let g = 0; g <= s.grade && g < GR.length; g++) for (const k of [0, 2]) { const key = shopKey(g, k); if (s.shopOpen[key] != null || (s.pop || 0) < shopPop(s, g, k)) continue;
      s.shopOpen[key] = s.week; if (!silent && shopPop(s, g, k) > 0) log(s, `대장간에 ${GR[g]}급 ${k === 2 ? '장신구가' : '무기와 갑옷이'} 들어왔습니다.`, 'town'); }
  }
  const itemAt = (a, k, g) => GEAR_ITEMS().find(i => i.gtype === gearType(a.core, k, a.accStat) && i.grade === GR[g]) || null;
  function eqItems(s, a) { const e = eqOf(a); return [0, 1, 2].map(k => e[k] >= 0 ? itemAt(a, k, e[k]) : null); }   // 장 · 6장: 세 칸의 물건 (없으면 null) — 화면이 (core + 2) % 5를 셈하지 않게
  function wishOk(s, a, it) { if (!it) return false; const k = gearSlot(it), g = GR.indexOf(it.grade); return k >= 0 && eqOf(a)[k] < g && it.gtype === gearType(a.core, k, a.accStat); }
  function wishOf(s, a) {   // 위-A · 위-B: 모으는 물건 하나 → { id, k, g, price, need, have } 또는 null
    if (!a || !a.alive) return null; const GE = s.cfg.gear, e = eqOf(a);
    let it = a.wish ? GEAR_ITEMS().find(i => i.id === a.wish.id) : null;
    if (!wishOk(s, a, it)) { it = null; let best = null;
      eqOrder(a).forEach((k, ord) => { for (let g = e[k] + 1; g <= s.grade && g < GR.length; g++) { const c = itemAt(a, k, g); if (!c || !shopHas(s, c)) continue; const price = GE.weaponPrice[g];
        if (!best || price < best.price || (price === best.price && ord < best.ord)) best = { it: c, price, ord }; break; } });
      if (best) { it = best.it; a.wish = { id: it.id }; } else { delete a.wish; return null; } }
    const g = GR.indexOf(it.grade), price = GE.weaponPrice[g];
    return { id: it.id, k: gearSlot(it), g, price, need: Math.ceil(price * (1 + GE.reserveMult[a.spend] * 0.5)), have: Math.floor(a.wallet || 0) };
  }
  function wishAfter(s, a) { if (a.wish && !wishOk(s, a, GEAR_ITEMS().find(i => i.id === a.wish.id))) delete a.wish; wishOf(s, a); }   // 위-B: 그 칸이 채워지면 비우고 그 자리에서 다음 것
  function shopWeekly(s) {   // 품 · 위-F: 주마다 — 품목을 적고, 모두의 위시리스트를 그 자리에서 정하고, 빈 사람 · 주를 셈
    shopSync(s); const W = s.stats.wish = s.stats.wish || { emptyWeeks: 0, n: 0 };
    for (const a of s.advs) { if (!a.alive || a.left) continue; W.n++; if (!wishOf(s, a)) W.emptyWeeks++; }
  }
  function accSwapOk(a, it) { const e = eqOf(a), g = GR.indexOf(it.grade), st = GEAR_T[2].indexOf(it.gtype); return g > e[2] || (g === e[2] && st !== accOf(a)); }   // 장-E: 높은 등급, 또는 같은 등급의 다른 능력치
  function accPut(s, a, it) {   // 장-D · 장-E · 장-F: 장신구를 채움 → 앞의 것은 창고로 (돌려받은 물건 이름 또는 null)
    const e = eqOf(a), old = e[2] >= 0 && !a.rareA ? itemAt(a, 2, e[2]) : null;   // 레어를 끼고 있었으면 그 레어가 setEq에서 창고로 돌아감
    if (old) { s.gearInv = s.gearInv || {}; s.gearInv[old.id] = (s.gearInv[old.id] || 0) + 1; }
    a.accStat = GEAR_T[2].indexOf(it.gtype); setEq(a, 2, GR.indexOf(it.grade), s);
    if (a.state === 'quest') enhSync(s, a); else maxOf(s, a); return old ? old.name : null;
  }
  function buyGiveWhy(s, a, id) {   // 사-B [임시 글]
    if (!(s.townUnlock || {}).smith) return '대장간이 아직 없습니다';
    const it = GEAR_ITEMS().find(i => i.id === id); if (!it) return '없는 물건입니다';
    if (!a || !a.alive || a.left) return '길드에 없는 모험가입니다';
    if (a.state !== 'town') return '길드에 있을 때만 건넬 수 있습니다';
    if (!shopHas(s, it)) return '아직 가게에 들어오지 않은 물건입니다';
    const k = gearSlot(it), g = GR.indexOf(it.grade);
    if (k === 2) { if (!accSwapOk(a, it)) return '지금 찬 것과 같거나 낮은 장신구입니다'; }
    else { if (it.gtype !== gearType(a.core, k)) return '이 모험가가 쓰지 않는 물건입니다'; if (g <= eqOf(a)[k]) return '지금 것과 같거나 낮은 등급입니다'; }
    const price = s.cfg.gear.weaponPrice[g]; if (s.gold < price) return `금고가 모자랍니다 (${price}G)`;
    return null;
  }
  function smithBuyGive(s, aid, id) {   // 사-A · 사-C ~ 사-F: 가게 값으로 사서 바로 건넴 → { ok, why, item, g, k, att, back }
    const a = s.advs.find(x => x.id === aid), why = buyGiveWhy(s, a, id); if (why) return { ok: false, why };
    const it = GEAR_ITEMS().find(i => i.id === id), GE = s.cfg.gear, k = gearSlot(it), g = GR.indexOf(it.grade), price = GE.weaponPrice[g], att = ((GE.giftAttach || [1, 2])[g]) || 1;
    s.gold -= price; s.month.gift = (s.month.gift || 0) - price;
    let back = null; if (k === 2) back = accPut(s, a, it); else setEq(a, k, g, s);
    a.attach = Math.min(100, a.attach + att); a.bgN = (a.bgN || 0) + 1; wishAfter(s, a);
    const st = s.stats.bg = s.stats.bg || { n: 0, gold: 0, att: 0, self: 0 }; st.n++; st.gold += price; st.att += att;
    (s.smithLog = s.smithLog || []).unshift({ w: s.week, id: a.id, k, g, price, t: 'buyGive', item: it.name }); if (s.smithLog.length > 30) s.smithLog.length = 30;
    (a.career = a.career || []).push({ week: s.week, text: `마스터에게 ${it.name}(${GR[g]}급 ${EQ_NAME[k]})를 선물받음` }); remember(s, a, 'gift', { part: EQ_NAME[k], g: GR[g] });
    log(s, `${J(a.name, '이', '가')} 마스터에게 ${J(it.name, '을', '를')} 선물받았습니다. (${price}G · 애착 +${att})`, 'grow', { who: [a.name] });
    wishGive(s, a, 'buy');   // 60절 바-C
    return { ok: true, item: it.name, g, k, att, back };
  }
  function botAg(s) {   // 56절 봇-A: 세 사람의 소재가 창고에 있으면 2단계가 될 때까지 바로 건넴 (되팔기보다 먼저) · 5-26 봇-A: 2단계가 된 사람에게는 둘째 묶음도 (봇-B는 autoSell이 종류마다 10개를 남기므로 따로 짓지 않음)
    for (const w in AG) for (const m of AG[w].mats.concat(AG[w].mats2 || [])) { const have = (s.mats || {})[m] || 0; if (have > 0 && !agGiveWhy(s, w, m, have)) agGive(s, w, m, have); }
  }
  function botFac(s) {   // 56절 봇-B · 봇-D: 열린 시설을 금고가 그 값 이상이면 놓음 (2 × 2 빈자리 · 품목은 처음 값 그대로 모두 켬 · 치우지 않음)
    for (const f of FAC) { if (facWhy(s, f.id)) continue;
      let spot = null; for (let gy = 0; gy < LN && !spot; gy++) for (let gx = 0; gx < LN && !spot; gx++) if (placeOk(s, f.id, { gx, gy })) spot = { gx, gy };
      if (spot) placeBuy(s, f.id, spot); }
  }
  function botDeco(s) {   // 57절 봇-B: 경영 봇 — 사물함을 정비대 옆에 · 벤치를 테이블 세트 옆에 (자리가 있을 때 · 짝은 맞추지 않음)
    const put = (id, tgts) => { if (placedN(s, id) >= capOf(s, id) || s.gold - decoPrice(s, id) < 100) return;   /* 87절 라(결정 42-154): 사고 나서 100G 남을 때 [임시] — 테이블(autoPlace)과 같게 · botFac은 그대로 */
      for (const t of tgts) for (const c of cellsOf(t.id, t)) { const [x, y] = c.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const p = { gx: x + dx, gy: y + dy }; if (placeOk(s, id, p)) { placeBuy(s, id, p); return; } } } };
    put('locker', s.place.items.filter(it => it.id === 'fac_forge')); put('bench', s.place.items.filter(it => it.id === 'table'));
  }
  function botBuyGive(s) {   // 5장 봇-A [임시]: 마음 봇만 — 금고가 값의 4배 이상이면 위시리스트가 있는 사람 가운데 애착이 가장 낮은 사람에게 한 주에 하나
    const T = s.advs.map(a => ({ a, w: wishOf(s, a) })).filter(x => x.w && s.gold >= x.w.price * 4 && !buyGiveWhy(s, x.a, x.w.id)).sort((x, y) => x.a.attach - y.a.attach);
    return T.length ? smithBuyGive(s, T[0].a.id, T[0].w.id) : null;
  }
  function craftInfo(s, id) {
    const it = GEAR_ITEMS().find(i => i.id === id); if (!it) return null; const g = GR.indexOf(it.grade);
    return { item: it, g, k: gearSlot(it), fee: ((s.cfg.gear.craftFee || [30, 45, 60, 75, 90, 105, 120])[g]) || 0, need: (it.recipe || []).map(r => ({ m: r.m, n: r.n, have: (s.mats || {})[r.m] || 0 })), own: (s.gearInv || {})[id] || 0 };
  }
  function craftWhy(s, id) {
    if (!(s.townUnlock || {}).smith) return '대장간이 아직 없습니다';
    const R = craftInfo(s, id); if (!R) return '조합법이 없습니다';
    if (R.g > s.grade) return '길드 등급까지만 만들 수 있습니다';
    if (!shopHas(s, R.item)) return '아직 가게에 들어오지 않은 물건입니다';   // 54절 품-E [임시 · 아키]
    const lack = R.need.filter(x => x.have < x.n); if (lack.length) return '소재가 모자랍니다: ' + lack.map(x => `${matName(x.m)} ${x.have}/${x.n}`).join(', ');
    if (s.gold < R.fee) return `공임이 모자랍니다 (${R.fee}G)`;
    return null;
  }
  // ---------- 2026-12-01 넘김 글 48절 · 명세 「강화와 보물상자」 1장: 강화 ----------
  //   s.enh[물건 id] = 0 ~ gear.enhMax (한 번 올리면 내려가지 않음). 그 물건을 든 모든 모험가의 전투값에 얹힘 — a.enhB = { atk, hp }를 s.enh와 a.eq에서 다시 셈(enhSync)
  //   combat.js의 unit()이 a.enhB를 더함 → 화면 · 어림셈 · 전투가 같은 값. 값은 길드가 냄(돈 + 수선 숫돌)
  const ENH_STONE = 'mat_x001';   // 수선 숫돌 (보물상자에서만 나옴 — 상-H)
  const enhLv = (s, id) => ((s.enh || {})[id]) || 0;
  const enhItem = id => GEAR_ITEMS().find(i => i.id === id);
  function enhBonusOf(s, it, lv) {   // 그 물건의 강화 수치 lv가 주는 크기 (강-E)
    const GE = s.cfg.gear, st = lv > 0 ? ((GE.enhStep || [])[lv - 1] || 0) : 0; if (!st || !it) return { atk: 0, hp: 0 };
    if (it.slot === 'weapon') return { atk: st * (GE.enhWeaponAtk || 0), hp: 0 };
    if (it.slot === 'armor') { const j = ['heavy', 'light', 'robe'].indexOf(it.gtype); return { atk: 0, hp: st * ((GE.enhArmorHp || [])[j] || 0) }; }
    return { atk: 0, hp: 0 };
  }
  function enhSync(s, a) {   // 강-F: 그 모험가가 든 무기 · 갑옷의 강화 몫
    if (!a) return null; const e = eqOf(a); let atk = 0, hp = 0;
    if (s.enh) for (const k of [0, 1]) { const g = e[k]; if (g == null || g < 0) continue; const ty = gearType(a.core, k, a.accStat), it = GEAR_ITEMS().find(i => i.gtype === ty && i.grade === GR[g]); if (!it) continue; const b = enhBonusOf(s, it, enhLv(s, it.id)); atk += b.atk; hp += b.hp; }
    a.enhB = atk || hp ? { atk, hp } : null; return a.enhB;
  }
  const gearName = (s, id) => { const it = enhItem(id); if (!it) return ''; const lv = enhLv(s, id); return lv > 0 ? `${it.name} +${lv}` : it.name; };   // 강-J: 「나무 검 +2」 · +0이면 이름만 (화면이 부름)
  const ENH_RO = ['', '로', '로', '으로', '로', '로', '으로', '로', '로', '로', '으로'];   // 55절 0-⑥: 「+1로 · +2로 · +3으로」
  const ENH_J = ['', '이', '가', '이', '가', '가', '이', '이', '이', '가', '이'];   // 53절 확-J: 「+1이 · +2가 · +3이」 (일 · 이 · 삼 …)
  function enhChance(s, id) {   // 53절 확-C: 다음 시도의 성공 확률 0 ~ 100 (처음 확률 + enhPity × 지금 단계에서 잇달아 실패한 수)
    const it = enhItem(id), GE = s.cfg.gear; if (!it) return 0;
    const g = GR.indexOf(it.grade), key = g <= 1 ? 'enhRateFE' : g <= 3 ? 'enhRateDC' : g <= 5 ? 'enhRateBA' : 'enhRateS';
    const lv = enhLv(s, id), b = (GE[key] || [])[lv]; const base = b != null ? b : 100; if (base >= 100) return 100;
    return Math.min(100, Math.round(base + (GE.enhPity || 0) * (((s.enhFail || {})[id]) || 0)));
  }
  function enhWhy(s, id) {   // 강-C · 강-B: 못 하는 까닭 (없으면 null) — 인구 · 금고 · 숫돌의 글은 53절에서 정해짐
    const it = enhItem(id), GE = s.cfg.gear; if (!it) return '없는 물건입니다';
    if (it.slot !== 'weapon' && it.slot !== 'armor') return '장신구는 강화할 수 없습니다';
    if (it.grade !== 'F') return '아직 강화할 수 없습니다';
    if (!(s.townUnlock || {}).smith) return '대장간이 아직 없습니다';
    if (!shopHas(s, it)) return '아직 가게에 들어오지 않은 물건입니다';   // 54절 품-F
    const lv = enhLv(s, id), mx = GE.enhMax != null ? GE.enhMax : 3; if (lv >= mx) return '더 강화할 수 없습니다';
    const pop = (GE.enhPop || [])[lv]; if (pop != null && (s.pop || 0) < pop) return `인구 ${pop}명이 되면 +${lv + 1}${ENH_J[lv + 1] || '이'} 열립니다`;
    const cost = (GE.enhCost || [])[lv] || 0; if (s.gold < cost) return `금고가 모자랍니다 (${cost}G)`;
    const n = GE.enhStone != null ? GE.enhStone : 1, have = (s.mats || {})[ENH_STONE] || 0; if (have < n) return `수선 숫돌이 모자랍니다 (${have}/${n})`;
    return null;
  }
  function smithEnhance(s, id) {   // 강-H · 강-D · 강-I · 53절 확-D ~ 확-G: 돈과 숫돌을 먼저 치르고 굴림 → { ok, why, hit, item, lv, cost, next }
    const why = enhWhy(s, id); if (why) return { ok: false, why };
    const it = enhItem(id), GE = s.cfg.gear, lv0 = enhLv(s, id), cost = (GE.enhCost || [])[lv0] || 0, n = GE.enhStone != null ? GE.enhStone : 1, p = enhChance(s, id);
    s.gold -= cost; s.month.enh = (s.month.enh || 0) - cost; s.mats[ENH_STONE] -= n;
    const st = s.stats.enh = s.stats.enh || { n: 0, gold: 0, stone: 0, first: [] }; st.try = (st.try || 0) + 1; st.fail = st.fail || 0; st.gold += cost; st.stone += n;
    s.enhFail = s.enhFail || {};
    if (!(p >= 100 || s.R() * 100 < p)) {   // 확-D: 안 붙음 — 수치와 물건은 그대로, 실패한 수 +1
      s.enhFail[id] = (s.enhFail[id] || 0) + 1; st.fail++; const nx = enhChance(s, id);
      log(s, `대장간에서 ${it.name}의 강화가 붙지 않았습니다. (${cost}G · 수선 숫돌 ${n}개) 다음에는 성공 ${nx}%.`, 'sys');
      return { ok: true, hit: false, item: it.name, lv: lv0, cost, next: nx };
    }
    (s.enh = s.enh || {})[id] = lv0 + 1; s.enhFail[id] = 0;   // 확-B: 붙으면 0 → 다음 단계는 그 단계의 처음 확률에서
    st.n++; if (st.first[lv0] == null) st.first[lv0] = s.week;
    const b0 = enhBonusOf(s, it, lv0), b1 = enhBonusOf(s, it, lv0 + 1);
    for (const a of s.advs) if (a.alive) { if (a.state === 'quest') enhSync(s, a); else maxOf(s, a); }   // 강-G: 최대 체력이 늘면 지금 체력도 (원정 중인 사람은 돌아와서)
    const fx = it.slot === 'weapon' ? `공격력이 ${b1.atk - b0.atk}` : `최대 체력이 ${b1.hp - b0.hp}`;
    log(s, `대장간에서 ${J(it.name, '을', '를')} +${lv0 + 1}${ENH_RO[lv0 + 1] || '로'} 강화했습니다. (${cost}G · 수선 숫돌 ${n}개) ${it.name}${J(it.name, '을', '를').slice(it.name.length)} 든 모두의 ${fx} 오릅니다.`, 'unlock');
    const mx = GE.enhMax != null ? GE.enhMax : 3;
    return { ok: true, hit: true, item: it.name, lv: lv0 + 1, cost, next: lv0 + 1 >= mx ? null : enhChance(s, id) };
  }
  function botEnhance(s) {   // 강-L [임시]: 경영 · 마음 봇 — 금고가 그 값의 2배 이상이면 하나. 든 사람이 많은 것 → 수치가 낮은 것 → 무기
    const C = GEAR_ITEMS().filter(i => (i.slot === 'weapon' || i.slot === 'armor') && !enhWhy(s, i.id)).map(i => ({ i, lv: enhLv(s, i.id), cost: (s.cfg.gear.enhCost || [])[enhLv(s, i.id)] || 0,
      n: s.advs.filter(a => a.alive && [0, 1].some(k => { const g = eqOf(a)[k]; return g >= 0 && gearType(a.core, k, a.accStat) === i.gtype && GR[g] === i.grade; })).length })).filter(c => s.gold >= c.cost * 2);
    if (!C.length) return null; C.sort((x, y) => (y.n - x.n) || (x.lv - y.lv) || ((x.i.slot === 'weapon' ? 0 : 1) - (y.i.slot === 'weapon' ? 0 : 1)));
    return smithEnhance(s, C[0].i.id);
  }
  function smithCraft(s, id) {
    const why = craftWhy(s, id); if (why) return { ok: false, why };
    const R = craftInfo(s, id); for (const x of R.need) s.mats[x.m] -= x.n;
    s.gold -= R.fee; s.month.gift = (s.month.gift || 0) - R.fee; s.gearInv = s.gearInv || {}; s.gearInv[id] = (s.gearInv[id] || 0) + 1;
    log(s, `대장간에서 ${R.item.name}을 만들었습니다. (소재 ${R.need.map(x => matName(x.m) + ' ' + x.n).join(' · ')} · 공임 ${R.fee}G)`, 'unlock');
    return { ok: true, item: R.item.name, fee: R.fee };
  }
  // ---------- 2026-12-01 넘김 글 50절 · 명세 「선물」 1 ~ 6장: 선물 (애착 여섯 · 능력치 다섯) ----------
  //   물건의 표 GIFTS (이름 · 그림) · 값은 balance.csv gift,… · 창고 s.gifts[id] · 받은 횟수 a.gifted[id] · 좋아하는 선물 a.like (알려졌는지 a.likeKnown)
  //   능력치 선물 다섯의 이름은 사용자가 정함(26-39) · 그림은 있는 아이콘으로 대신함 [임시]
  const GIFTS = [
    { id: 'gift_honey', name: '꿀 과자', kind: 'attach', tier: 0, icon: 'icons/food_01.png' },
    { id: 'gift_flower', name: '들꽃 다발', kind: 'attach', tier: 0, icon: 'icons/mat_x018.png' },
    { id: 'gift_tea', name: '향 좋은 차', kind: 'attach', tier: 0, icon: 'icons/pot_01.png' },
    { id: 'gift_flute', name: '나무 피리', kind: 'attach', tier: 1, icon: 'icons/gear_03.png' },
    { id: 'gift_book', name: '이야기책', kind: 'attach', tier: 1, icon: 'icons/skill_int_1.png' },
    { id: 'gift_basket', name: '선물 바구니', kind: 'attach', tier: 2, icon: 'icons/item_gift_basket.png' },
    { id: 'gift_str', name: '모래주머니', kind: 'stat', stat: 0, icon: 'icons/skill_str_0.png' },
    { id: 'gift_dex', name: '줄넘기', kind: 'stat', stat: 1, icon: 'icons/skill_agi_0.png' },
    { id: 'gift_int', name: '수수께끼 상자', kind: 'stat', stat: 2, icon: 'icons/skill_int_0.png' },
    { id: 'gift_wis', name: '명상 종', kind: 'stat', stat: 3, icon: 'icons/skill_spi_0.png' },
    { id: 'gift_tec', name: '자물쇠 연습판', kind: 'stat', stat: 4, icon: 'icons/skill_dex_0.png' },
    // 2026-12-01 62절 1장: 바꾸는 물건 · 비전서 (선물 창고에 id로 · itemUse로만 씀 · 그림은 화면 줄 [임시])
    { id: 'x_star', name: '별의 조각', kind: 'item', to: 'one', icon: 'icons/item_x_star.png' }, { id: 'x_brave', name: '담력의 술', kind: 'item', to: 'dir', key: 'risk', icon: 'icons/item_x_brave.png' },
    { id: 'x_social', name: '어울림 술', kind: 'item', to: 'dir', key: 'social', icon: 'icons/item_x_social.png' }, { id: 'x_purse', name: '복주머니', kind: 'item', to: 'dir', key: 'spend', icon: 'icons/item_x_purse.png' },
    { id: 'x_quirk', name: '버릇 고침약', kind: 'item', to: 'one', icon: 'icons/item_x_quirk.png' }, { id: 'x_peace', name: '화해의 술', kind: 'item', to: 'two', icon: 'icons/item_x_peace.png' },
    { id: 'x_letter', name: '소개장', kind: 'item', to: 'core', icon: 'icons/item_x_letter.png' }, { id: 'x_book_pierce', name: '비전서 「꿰뚫기」', kind: 'item', to: 'one', icon: 'icons/item_x_book_pierce.png' }
  ];
  const GIFT_BY = Object.fromEntries(GIFTS.map(g => [g.id, g]));
  const GIFT_SMALL = GIFTS.filter(g => g.kind === 'attach' && g.tier === 0).map(g => g.id), GIFT_GOOD = GIFTS.filter(g => g.kind === 'attach' && g.tier === 1).map(g => g.id), GIFT_STAT = GIFTS.filter(g => g.kind === 'stat').map(g => g.id);
  const GIFT_LIKES = GIFT_SMALL.concat(GIFT_GOOD);   // 좋-A: 작은 것 셋 · 좋은 것 둘
  const GIFT_BOSS = ['gift_str', 'gift_basket', 'gift_int', 'gift_basket', 'gift_tec', null, null, null, null, null];   // 62절 4장: 둘째 보스(5 ~ 9)의 선물 바구니를 빼고 bossPrize로   // 59절 보-D: 둘째 보스(열쇠 5 ~ 9)는 임시로 선물 바구니 하나
  const BOSS_GIVER = ['굼바', '사냥꾼', '헤르만', '세실리아', '탐험가', '굼바', '사냥꾼', '헤르만', '세실리아', '탐험가'];   // 4-4의 표에 적힌 의뢰인 이름 [임시 글]   // 4-4: 첫 보스의 보상 (의뢰인 0 ~ 4) — id의 표라 balance.csv(숫자만)가 아니라 여기에 둠
  const giftOf = id => GIFT_BY[id] || null;
  const giftBase = (s, g) => { const C = s.cfg.gift || {}; return g.kind === 'stat' ? (C.stat || 0) : ((C.attach || [])[g.tier] || 0); };
  const giftPrice = (s, id) => { const g = giftOf(id), C = s.cfg.gift || {}; return !g ? 0 : g.kind === 'item' ? (C.itemPrice || 0) : g.kind === 'stat' ? (C.statPrice || 0) : ((C.price || [])[g.tier] || 0); };
  function likeOf(s, a) {   // 좋-B: 씨앗과 id로 (s.R을 쓰지 않음) — 다섯이 고르게
    if (!a) return null; if (a.like && GIFT_BY[a.like]) return a.like;
    const h = carHR(s.seed || 0, a.id || 0, 41)(); a.like = GIFT_LIKES[Math.min(GIFT_LIKES.length - 1, Math.floor(h * GIFT_LIKES.length))]; if (a.likeKnown == null) a.likeKnown = false; return a.like;
  }
  function giftAmount(s, a, id, hide) {   // 선-B · 선-C: 첫 값(좋아하면 × likeMult) ÷ 2^받은 횟수 · 내림 · 바닥
    const g = giftOf(id); if (!g || !a) return 0; const C = s.cfg.gift || {}, n = ((a.gifted || {})[id]) || 0;
    const liked = g.kind === 'attach' && likeOf(s, a) === id && !(hide && !a.likeKnown);
    const v = Math.floor(giftBase(s, g) * (liked ? (C.likeMult || 1) : 1) / Math.pow(2, n)); return Math.max(C.floor != null ? C.floor : 1, v);
  }
  const giftShown = (s, a, id) => giftAmount(s, a, id, true);   // 화면에 미리 보일 값 — 좋아하는 선물이 알려지기 전에는 두 배를 감춤
  function giftWhy(s, a, id) {   // 선-E [임시 글]
    const g = giftOf(id); if (!g) return '없는 선물입니다';
    if (g.kind === 'item') return '선물로 건넬 수 없는 물건입니다 — 쓰는 창에서 씁니다';   // 2026-12-01 버그 B-6: 62절의 바꾸는 물건 · 비전서는 itemUse로만 (giftGive가 stat 없이 statGain을 불러 NaN이 적히던 것 · 마음 봇의 botGift가 물건을 써 버리던 것)
    if (!a || !a.alive || a.left) return '길드에 없는 모험가입니다';
    if (a.state !== 'town') return '길드에 있을 때만 건넬 수 있습니다';
    if (!((s.gifts || {})[id] > 0)) return '창고에 없습니다';   // 56절: 길드에 있는가를 먼저 봄 (원정 중인 사람에게 「창고에 없습니다」가 나오던 것)
    if (g.kind === 'attach' && a.attach >= 100) return '더 오르지 않습니다';
    if (g.kind === 'stat' && (a.stats[g.stat] || 0) >= (s.cfg.growth.statCap || 100)) return '더 오르지 않습니다';
    return null;
  }
  function giftGive(s, aid, id) {   // 선-D · 선-G · 선-H
    const a = s.advs.find(x => x.id === aid), why = giftWhy(s, a, id); if (why) return { ok: false, why };
    const g = giftOf(id), amt = giftAmount(s, a, id), liked = g.kind === 'attach' && likeOf(s, a) === id, first = !((a.gifted || {})[id]);
    s.gifts[id]--; (a.gifted = a.gifted || {})[id] = (a.gifted[id] || 0) + 1;
    let got = amt; if (g.kind === 'attach') { const b = a.attach; a.attach = Math.min(100, a.attach + amt); got = a.attach - b; } else { got = growStat(s, a, g.stat, amt, '선물', false); maxOf(s, a); }   /* 108절 2: 선물에는 별이 붙지 않음 [임시] */
    const knew = a.likeKnown; if (liked) a.likeKnown = true;
    const st = s.stats.gift = s.stats.gift || { in: {}, inBy: {}, given: 0, attach: 0, stat: 0 }; st.given++; if (g.kind === 'attach') st.attach += got; else st.stat += got;
    log(s, `${J(a.name, '이', '가')} 마스터에게 ${J(g.name, '을', '를')} 선물받았습니다. (${g.kind === 'attach' ? '애착' : STATS[g.stat]} +${got})${liked ? ' — 아주 좋아합니다!' : ''}`, 'grow', { who: [a.name] });   // [임시 글]
    if (first && (g.kind === 'stat' || g.tier >= 1 || (liked && !knew))) (a.career = a.career || []).push({ week: s.week, text: `마스터에게 ${J(g.name, '을', '를')} 선물받음${liked ? ' (좋아하는 선물)' : ''}` });   // 빈 곳 9
    remember(s, a, 'gift', { gift: id });
    wishGive(s, a, 'gift');   // 60절 바-C
    return { ok: true, amt: got, kind: g.kind, liked };
  }
  function giftAdd(s, id, n, src) {   // 창고에 넣음 · 들어온 곳을 셈
    if (!giftOf(id) || !n) return; (s.gifts = s.gifts || {})[id] = (s.gifts[id] || 0) + n;
    const st = s.stats.gift = s.stats.gift || { in: {}, inBy: {}, given: 0, attach: 0, stat: 0 }; st.in[src] = (st.in[src] || 0) + n; st.inBy[id] = (st.inBy[id] || 0) + n;
  }
  function likeHint(s, a) {   // 좋-D: 아직 알려지지 않았고 길드에서 쉬는 중이면 그 물건의 id
    if (!a || !a.alive || a.likeKnown || a.state !== 'town' || !['idle', 'rest'].includes(a.sub || 'idle')) return null; return likeOf(s, a);
  }
  // 4-1 떠돌이 상단의 선물 진열 · 4-2 희귀 상단 (품목은 s.R이 아니라 씨앗 · 주 · 상단으로)
  function carMakeGifts(s, c) {
    const C = s.cfg.gift || {}, R = carHR(s.seed, s.week, CARS.indexOf(c) + 51), pool = GIFT_SMALL.slice(), out = [];
    for (let k = 0; k < (C.carSmallKinds || 0) && pool.length; k++) out.push({ id: pool.splice(Math.floor(R() * pool.length), 1)[0], max: C.carSmallQty || 1, sold: 0 });
    if (R() < (C.carGoodRate || 0)) out.push({ id: GIFT_GOOD[Math.floor(R() * GIFT_GOOD.length)], max: 1, sold: 0 });
    return out;
  }
  const RARE_SWAP = ['x_brave', 'x_social', 'x_purse', 'x_quirk', 'x_peace', 'x_letter'];   // 35-4: 여섯(별의 조각 뺌)
  function rareWeekly(s) {   // 희-A ~ 희-C
    const C = s.cfg.gift || {}; if (!C.rarePop) return; const G = C.rareGap || [20, 28], gap = () => G[0] + Math.floor(carHR(s.seed, s.week, 61)() * (G[1] - G[0] + 1));
    const nt = C.rareNotice != null ? C.rareNotice : 2;
    if (!s.rare) { if ((s.pop || 0) < C.rarePop) return; s.rare = { next: s.week + nt, here: false, until: 0, wares: [], n: 0 }; }   // 52절: 인구 500을 넘으면 예고 뒤에 바로 한 번 · 그 뒤로 rareGap마다
    const r = s.rare;
    if (r.here && s.week >= r.until) { r.here = false; r.wares = []; r.next = s.week + gap(); log(s, '희귀 상단이 떠났습니다.', 'town', { rare: { ev: 'bye' } }); }   // [임시 글]
    if (!r.here && s.week === r.next - nt) log(s, `리나: "희귀 상단이 ${nt}주 뒤 들른답니다."`, 'town', { rare: { ev: 'notice', n: nt } });   // [임시 글]
    if (!r.here && s.week >= r.next) {
      const R = carHR(s.seed, s.week, 62), pool = GIFT_STAT.slice(), w = [{ id: 'gift_basket', max: 1, sold: 0 }];
      for (let k = 0; k < (C.rareStat || 0) && pool.length; k++) w.push({ id: pool.splice(Math.floor(R() * pool.length), 1)[0], max: 1, sold: 0 });
      if (C.rareSwap) { const id = RARE_SWAP[(r.swapN || 0) % RARE_SWAP.length]; r.swapN = (r.swapN || 0) + 1; w.push({ id, max: 1, sold: 0, swap: true }); }   // 희-D · 35-4: 바꾸는 물건 하나 — 차례로 (씨앗과 상관없음 · s.R을 쓰지 않음)
      r.here = true; r.until = s.week + 1; r.wares = w; r.n++; (s.stats.rareVisit = s.stats.rareVisit || []).push({ w: s.week, gold: Math.round(s.gold) });
      log(s, `희귀 상단이 마을에 들렀습니다. 파는 물건: ${w.map(x => giftOf(x.id).name).join(' · ')}`, 'town', { rare: { ev: 'hi' } });   // [임시 글]
    }
  }
  function giftBuy(s, cid, id, n) {   // 상단-B · 희-E: 표의 값 그대로 · 금고에서 · 상단과의 사이는 소재를 살 때처럼
    n = Math.max(1, n | 0); const isRare = cid === 'rare', c = isRare ? null : CARS.find(x => x.id === cid), st = isRare ? s.rare : c && (s.car || {})[cid];
    if (!st || !st.here) return { ok: false, why: '상단이 마을에 없습니다' };
    const w = ((isRare ? st.wares : st.gifts) || []).find(x => x.id === id); if (!w) return { ok: false, why: '진열에 없는 선물입니다' };
    const left = w.max - w.sold; if (left < n) return { ok: false, why: `남은 수가 ${left}개입니다` };
    const cost = giftPrice(s, id) * n; if (s.gold < cost) return { ok: false, why: `금고가 모자랍니다 (${cost}G)` };
    s.gold -= cost; s.month.giftBuy = (s.month.giftBuy || 0) - cost; w.sold += n; if (!isRare) st.rel += cost; giftAdd(s, id, n, isRare ? '희귀 상단' : '떠돌이 상단');
    return { ok: true, id, n, cost };
  }
  function botGift(s) {   // 봇-A ~ 봇-C [임시]: 마음 봇만
    let bought = 0;
    const shops = [].concat(carHere(s).map(c => ({ cid: c.id, list: (s.car[c.id].gifts || []) })), s.rare && s.rare.here ? [{ cid: 'rare', list: s.rare.wares }] : []);
    for (const sh of shops) { const rare = sh.cid === 'rare', k = rare ? 1 : 3;   // 52절: 희귀 상단에서는 금고가 값 이상이면 · 능력치 선물부터 [임시] (떠돌이 상단은 그대로 3배 · 작은 것부터)
      const L = sh.list.slice().sort((x, y) => rare ? ((giftOf(y.id).kind === 'stat') - (giftOf(x.id).kind === 'stat')) || (giftPrice(s, x.id) - giftPrice(s, y.id)) : giftPrice(s, x.id) - giftPrice(s, y.id));
      for (const w of L) while (giftOf(w.id).kind !== 'item' && bought < 5 && w.sold < w.max && s.gold >= giftPrice(s, w.id) * k) { if (!giftBuy(s, sh.cid, w.id, 1).ok) break; bought++; } }
    for (const id of Object.keys(s.gifts || {})) {
      while (s.gifts[id] > 0) { const g = giftOf(id), T = s.advs.filter(a => !giftWhy(s, a, id)); if (!T.length) break;
        let pick; if (g.kind === 'stat') { const M = T.filter(a => a.core === g.stat).sort((x, y) => y.lv - x.lv); pick = M[0] || T[0]; }
        else pick = T.sort((x, y) => (((x.gifted || {})[id] || 0) - ((y.gifted || {})[id] || 0)) || (x.attach - y.attach))[0];
        if (!giftGive(s, pick.id, id).ok) break; }
    }
  }
  function giftItems(s, a, k) {   // 이 모험가 · 칸에 줄 수 있는 창고 장비 (높은 등급 먼저) — 54절 장-D · 장-E: 장신구는 다섯 가운데 (같은 등급의 다른 능력치도 · 지금 능력치의 것 먼저)
    const cur = eqOf(a)[k], t = gearType(a.core, k, a.accStat), inv = s.gearInv || {};
    if (k === 2) return GEAR_ITEMS().filter(i => gearSlot(i) === 2 && (inv[i.id] || 0) > 0 && GR.indexOf(i.grade) <= s.grade && accSwapOk(a, i)).map(i => ({ item: i, g: GR.indexOf(i.grade), own: inv[i.id] }))
      .sort((x, y) => (y.g - x.g) || ((x.item.gtype === t ? 0 : 1) - (y.item.gtype === t ? 0 : 1)));
    return GEAR_ITEMS().filter(i => i.gtype === t && (inv[i.id] || 0) > 0).map(i => ({ item: i, g: GR.indexOf(i.grade), own: inv[i.id] })).filter(x => x.g > cur && x.g <= s.grade).sort((x, y) => y.g - x.g);
  }
  function smithWhy(s, a, k) {
    if (!(s.townUnlock || {}).smith) return '대장간이 아직 없습니다';
    if (!a || !a.alive) return '모험가가 없습니다';
    if (!giftItems(s, a, k).length) return '창고에 맞는 장비가 없습니다 — 「만들기」에서 먼저 만드세요';
    return null;
  }
  function smithGift(s, aid, k, id) {   // 54절 장-D: 넷째 값으로 물건 id를 주면 그것을 (장신구를 고름) · 없으면 지금처럼 맨 앞의 것
    if (id && /^rare_/.test(id)) return rareGive(s, aid, id);   // 62절 레-D
    const a = s.advs.find(x => x.id === aid), why = smithWhy(s, a, k); if (why) return { ok: false, why };
    const L = giftItems(s, a, k), x = id ? L.find(y => y.item.id === id) : L[0]; if (!x) return { ok: false, why: '창고에 맞는 장비가 없습니다' };
    const g = x.g, att = ((s.cfg.gear.giftAttach || [1, 2])[g]) || 1;
    s.gearInv[x.item.id]--; let back = null; if (k === 2) back = accPut(s, a, x.item); else setEq(a, k, g, s); a.attach = Math.min(100, a.attach + att); wishAfter(s, a);   // 사-E: 위시리스트였으면 비우고 다음 것
    (s.smithLog = s.smithLog || []).unshift({ w: s.week, id: a.id, k, g, price: 0, t: 'gift', item: x.item.name }); if (s.smithLog.length > 30) s.smithLog.length = 30;
    (a.career = a.career || []).push({ week: s.week, text: `마스터에게 ${x.item.name}(${GR[g]}급 ${EQ_NAME[k]})를 선물받음` }); remember(s, a, 'gift', { part: EQ_NAME[k], g: GR[g] });
    log(s, `${J(a.name, '이', '가')} 마스터에게 ${J(x.item.name, '을', '를')} 선물받았습니다. (애착 +${att})`, 'grow', { who: [a.name] });
    return { ok: true, g, att, item: x.item.name, back };
  }
  // 62절 2장 레어 장비 — s.gearInv의 'rare_w_<무기 종류>' · 'rare_a_<능력치 0 ~ 4>' · 끼면 a.rareW = { atk } · a.rareA = { stat, v }
  const RARE = { wAtk: 3, aV: 2 };   // 레-A · 레-B [임시 · 명세의 값]
  const rareInfo = id => { const m = /^rare_(w|a)_(\w+)$/.exec(id || ''); if (!m) return null; if (m[1] === 'w') { const c = GEAR_T[0].indexOf(m[2]); return c < 0 ? null : { k: 0, gtype: m[2], core: c, rare: true, bonus: { atk: RARE.wAtk } }; } const i = +m[2]; return i >= 0 && i < 5 ? { k: 2, gtype: GEAR_T[2][i], stat: i, rare: true, bonus: { stat: i, v: RARE.aV } } : null; };
  function rareWhy(s, a, id) {
    const R = rareInfo(id); if (!R) return 'noitem'; if (!((s.gearInv || {})[id] > 0)) return 'noitem';
    if (!a || !a.alive) return 'away'; if (a.state !== 'town') return 'away';
    if (R.k === 0 && R.core !== a.core) return 'class';   // 직업에 맞는 무기만
    return null;
  }
  function rareDrop(s, a, id) {   // 2026-12-01 B-7: 이 레어를 끼우면 지금보다 내려가는가 → { what, from, to } 또는 null (화면이 한 번 더 물음 · 읽기만)
    const R = rareInfo(id); if (!R || !a || !CB) return null;
    const b = Object.assign({}, a, { eq: eqOf(a).slice() }); delete b.rareW; delete b.rareA; delete b.enhB;
    if (R.k === 0) { b.eq[0] = 0; b.rareW = { atk: RARE.wAtk, id }; } else { b.eq[2] = 0; b.accStat = R.stat; b.rareA = { stat: R.stat, v: RARE.aV, id }; }
    b.gear = Math.min(...b.eq); const e0 = a.enhB; enhSync(s, a); enhSync(s, b); const keep = a.enhB; a.enhB = keep; void e0;
    if (R.k === 0) { const f = CB.unit(a, i => finalStat(s, a, i), eqOf(a), 0).atk, t = CB.unit(b, i => finalStat(s, b, i), b.eq, 0).atk; return t < f - 1e-9 ? { what: '공격력', from: f, to: t } : null; }
    const sum = x => [0, 1, 2, 3, 4].reduce((u, i) => u + finalStat(s, x, i), 0) - [0, 1, 2, 3, 4].reduce((u, i) => u + Math.min(s.cfg.growth.statCap, x.stats[i]), 0);
    const f = sum(a), t = sum(b); return t < f - 1e-9 ? { what: '장신구의 덤', from: f, to: t } : null;
  }
  function rareGive(s, aid, id) {
    const a = s.advs.find(x => x.id === aid), why = rareWhy(s, a, id); if (why) return { ok: false, why };
    const R = rareInfo(id), base = GEAR_ITEMS().find(i => i.gtype === R.gtype && i.grade === GR[0]);
    s.gearInv[id]--; let back = null;
    if (R.k === 0) { setEq(a, 0, 0, s); a.rareW = { atk: RARE.wAtk, id }; maxOf(s, a); }
    else { if (base) back = accPut(s, a, base); else { a.accStat = R.stat; setEq(a, 2, 0, s); } a.rareA = { stat: R.stat, v: RARE.aV, id }; maxOf(s, a); }
    const nm = R.k === 0 ? `레어 ${base ? base.name : '무기'}` : `레어 ${base ? base.name : '장신구'}`;
    (a.career = a.career || []).push({ week: s.week, text: `마스터에게 ${nm}를 선물받음` }); remember(s, a, 'gift', { part: EQ_NAME[R.k], g: GR[0] });
    log(s, `${J(a.name, '이', '가')} 마스터에게 ${J(nm, '을', '를')} 선물받았습니다. (${R.k === 0 ? `공격력 +${RARE.wAtk}` : `${STATS[R.stat]} +${GE_ACC0(s) + RARE.aV}`})`, 'grow', { who: [a.name] });   // [임시 글]
    return { ok: true, item: nm, back, rare: true };
  }
  const GE_ACC0 = s => ((s.cfg.gear || {}).accStat || [3])[0] || 0;
  // 62절 1장 물건 아홉 — itemUse(s, id, 대상) → { ok, why } · 까닭 max · none · fine · has · set · noitem · away · bad
  function itemUse(s, id, o) {
    const g = giftOf(id); o = o || {}; if (!g || g.kind !== 'item') return { ok: false, why: 'noitem' }; if (!((s.gifts || {})[id] > 0)) return { ok: false, why: 'noitem' };
    const who = x => s.advs.find(b => b.id === x), a = o.aid != null ? who(o.aid) : null;
    if (g.to !== 'core') { if (!a || !a.alive) return { ok: false, why: 'bad' }; if (a.state !== 'town') return { ok: false, why: 'away' }; }
    let txt = '';
    if (id === 'x_star' && POT(s) && a.pot) { const C = PC5(s), b = a.star || 1; if (b >= C.capLo.length) return { ok: false, why: 'max' }; a.pot.cap += C.starAdd; let n = 1; C.capLo.forEach((v, k) => { if (a.pot.cap >= v) n = k + 1; }); a.star = Math.max(b, n); txt = `성급 ${b} → ${a.star}`; }   /* 178절 마: 한도 +70 */
    else if (id === 'x_star') { const N = (s.cfg.adv.starMul || [1, 1.25, 1.5]).length; if ((a.star || 1) >= N) return { ok: false, why: 'max' }; const b = a.star || 1; a.star = b + 1; txt = `성급 ${b} → ${a.star}`; }
    else if (g.to === 'dir') { const d = o.dir === -1 ? -1 : o.dir === 1 ? 1 : 0; if (!d) return { ok: false, why: 'bad' }; const v = (a[g.key] || 0) + d; if (v < 0 || v > 2) return { ok: false, why: 'max' };
      const NM = { risk: ['성향', RISK], social: ['사교', SOCIAL], spend: ['씀씀이', SPEND] }[g.key]; txt = `${NM[0]}: ${NM[1][a[g.key]]} → ${NM[1][v]}`; a[g.key] = v; }
    else if (id === 'x_quirk') { if (!a.quirk) return { ok: false, why: 'none' }; txt = '버릇을 고침'; a.quirk = null; }
    else if (id === 'x_peace') { const b = o.bid != null ? who(o.bid) : null; if (!b || !b.alive || b === a) return { ok: false, why: 'bad' }; if (b.state !== 'town') return { ok: false, why: 'away' };
      const cur = relOf(s, a.id, b.id); if (relTier(cur) !== 'bad') return { ok: false, why: 'fine' }; const mid = (MEM.relBad + MEM.relGood) / 2; relAdd(s, a.id, b.id, mid - cur); txt = `${b.name}와(과)의 사이를 풂`; }
    else if (id === 'x_letter') { if (s.nextCore != null) return { ok: false, why: 'set' }; const c = o.core; if (!(c >= 0 && c < 5)) return { ok: false, why: 'bad' }; s.nextCore = c; txt = `다음 신입: ${CLASS1[c]}`; }
    else if (id === 'x_book_pierce') { if ((a.skills || []).some(k => k && k.id === 'pierce')) return { ok: false, why: 'has' }; (a.skills = a.skills || []).push({ extra: true, id: 'pierce', name: '꿰뚫기' }); txt = '꿰뚫기를 익힘'; }
    else return { ok: false, why: 'bad' };
    s.gifts[id]--;
    if (a) { (a.career = a.career || []).push({ week: s.week, text: `${g.name}: ${txt}` }); maxOf(s, a); }
    log(s, a ? `${a.name}에게 ${J(g.name, '을', '를')} 건넸습니다. (${txt})` : `${J(g.name, '을', '를')} 썼습니다. (${txt})`, 'grow', a ? { who: [a.name] } : {});   // [임시 글]
    const st = s.stats.item = s.stats.item || {}; st[id] = (st[id] || 0) + 1;
    return { ok: true, txt };
  }
  // 62절 4장 받는 곳과 「고를 것」 — s.picks = [{ from, kind, opts, w }] · pickTake(s, 번호, 고른 것)
  function bossPrize(s, b) {
    const G = s.prizeGot = s.prizeGot || {}; if (G[b] != null) return; G[b] = s.week;
    const P = s.picks = s.picks || [], who = BOSS_GIVER[b] || '의뢰인';
    if (b === 5) P.push({ from: b, kind: 'rareW', opts: GEAR_T[0].slice(), w: s.week });
    else if (b === 6) P.push({ from: b, kind: 'item', opts: ['x_peace', 'x_letter'], w: s.week });
    else if (b === 7) { giftAdd(s, 'x_book_pierce', 1, '보스'); log(s, `${J(who, '이', '가')} 고맙다며 ${J(giftOf('x_book_pierce').name, '을', '를')} 건넸습니다.`, 'success', { gift: { id: 'x_book_pierce', n: 1 } }); return; }
    else if (b === 8) P.push({ from: b, kind: 'item', opts: ['x_social', 'x_brave', 'x_quirk'], w: s.week });
    else if (b === 9) P.push({ from: b, kind: 'rareA', opts: [0, 1, 2, 3, 4], w: s.week });
    log(s, `${J(who, '이', '가')} 고맙다며 보상을 고르라고 합니다.`, 'success', { pick: P.length - 1 });   // [임시 글]
  }
  function pickTake(s, i, v) {
    const P = s.picks || [], p = P[i]; if (!p) return { ok: false, why: 'none' }; if (!p.opts.some(x => x === v)) return { ok: false, why: 'bad' };
    let id = v; if (p.kind === 'rareW') id = 'rare_w_' + v; else if (p.kind === 'rareA') id = 'rare_a_' + v;
    if (p.kind === 'item') giftAdd(s, v, 1, '보스'); else { s.gearInv = s.gearInv || {}; s.gearInv[id] = (s.gearInv[id] || 0) + 1; }
    P.splice(i, 1); const st = s.stats.pick = s.stats.pick || {}; st[id] = (st[id] || 0) + 1;
    log(s, `보상을 골랐습니다: ${p.kind === 'item' ? giftOf(v).name : p.kind === 'rareW' ? '레어 무기' : `레어 장신구(${STATS[v]})`}`, 'success');   // [임시 글]
    return { ok: true, id };
  }
  // 물약 상점 (2026-11-19 사용자: 대장간과 똑같은 규칙) — 달이기: 창고 소재 + 공임 gear.potionFee[등급] [임시] → 물약 창고 s.potInv
  //   나눠 주기: 창고 물약 1병을 모험가 가방에(최대 3병) · 애착 +gear.giftAttach[등급] [임시] (장비 선물과 같음) · 금화로 사서 주기는 없음
  //   2026-11-19 사용자 결정: 애착은 장비 선물과 같은 규칙 — 같은 등급 물약은 모험가마다 처음 1번만 오름(a.potAtt[등급]). 그 뒤로도 줄 수는 있음(애착 +0)
  const POT_ITEMS = () => ((GD.content && GD.content.items) || []).filter(i => i.kind === 'potion');
  const POT_BAG = 3;
  function potInfo(s, id) {
    const it = POT_ITEMS().find(i => i.id === id); if (!it) return null; const g = GR.indexOf(it.grade);
    return { item: it, g, fee: ((s.cfg.gear.potionFee || [1, 1, 2, 4, 5, 7, 13])[g]) || 0, need: (it.recipe || []).map(r => ({ m: r.m, n: r.n, have: (s.mats || {})[r.m] || 0 })), own: (s.potInv || {})[id] || 0 };
  }
  function potWhy(s, id) {
    if (!(s.townUnlock || {}).potion) return '물약 상점이 아직 없습니다';
    const R = potInfo(s, id); if (!R) return '조합법이 없습니다';
    if (R.g > s.grade) return '길드 등급까지만 달일 수 있습니다';
    const lack = R.need.filter(x => x.have < x.n); if (lack.length) return '소재가 모자랍니다: ' + lack.map(x => `${matName(x.m)} ${x.have}/${x.n}`).join(', ');
    if (s.gold < R.fee) return `공임이 모자랍니다 (${R.fee}G)`;
    return null;
  }
  function potBrew(s, id) {
    const why = potWhy(s, id); if (why) return { ok: false, why };
    const R = potInfo(s, id); for (const x of R.need) s.mats[x.m] -= x.n;
    s.gold -= R.fee; s.month.gift = (s.month.gift || 0) - R.fee; s.potInv = s.potInv || {}; s.potInv[id] = (s.potInv[id] || 0) + 1;
    log(s, `물약 상점에서 ${R.item.name}을 달였습니다. (소재 ${R.need.map(x => matName(x.m) + ' ' + x.n).join(' · ')} · 공임 ${R.fee}G)`, 'unlock');
    return { ok: true, item: R.item.name, fee: R.fee };
  }
  function potGiveWhy(s, a, id) {
    if (!(s.townUnlock || {}).potion) return '물약 상점이 아직 없습니다';
    if (!a || !a.alive) return '모험가가 없습니다';
    if (!((s.potInv || {})[id] > 0)) return '창고에 없습니다 — 「달이기」에서 먼저 달이세요';
    if ((a.pots || 0) >= POT_BAG) return `가방이 꽉 찼습니다 (${POT_BAG}병)`;
    return null;
  }
  const potAttGot = (a, g) => !!(a && a.potAtt && a.potAtt[g]);   // 이 등급 물약으로 애착을 이미 받았나
  function potGive(s, aid, id) {
    const a = s.advs.find(x => x.id === aid), why = potGiveWhy(s, a, id); if (why) return { ok: false, why };
    const R = potInfo(s, id), first = !potAttGot(a, R.g), att = first ? (((s.cfg.gear.giftAttach || [1, 2])[R.g]) || 1) : 0;
    s.potInv[id]--; a.pots = (a.pots || 0) + 1; a.attach = Math.min(100, a.attach + att); if (first) (a.potAtt = a.potAtt || {})[R.g] = 1;
    log(s, `${J(a.name, '이', '가')} 마스터에게 ${R.item.name}을 받았습니다.${att ? ` (애착 +${att})` : ''}`, 'grow', { who: [a.name] });
    return { ok: true, item: R.item.name, att };
  }
  function orderSources(s, m) { const sp = SPICE.has(m), out = []; for (const k in TPL) { const g = +k.split('_')[1]; if (g > s.grade) continue; for (const t of TPL[k]) if ((t.rewards || []).some(r => r.m === m && (r.p >= 30 || (sp && r.p > 0)))) out.push(t); } return out; }   // 2026-11-19 결정 46: 양념은 희귀(15%)로 나와도 상시 발주 가능   // 발주 소재가 주 소재로 나오는 게시판 의뢰 (결정 26 · 27)
  function orderWhy(s, m, target, mult, editId) {   // 2026-11-19 결정 41: 상시 발주 (목표 재고 1~30, 1개 값 배수는 선택지 중 하나)
    const E = s.cfg.econ, max = E.orderMax != null ? E.orderMax : 3;
    if (!MAT[m]) return '없는 소재입니다';
    if (!Number.isInteger(target) || target < 1 || target > 30) return '목표 재고는 1~30개입니다';
    if (mult != null && !orderMultOpts(s).some(x => Math.abs(x - mult) < 1e-9)) return '1개 값 배수가 선택지에 없습니다';
    if (editId == null && (s.orders || []).length >= max) return `상시 발주는 동시에 ${max}건까지입니다`;
    if ((s.orders || []).some(o => o.m === m && o.id !== editId)) return '이미 발주한 소재입니다';
    if (!orderSources(s, m).length) return '지금 길드 등급 의뢰에서는 나오지 않는 소재입니다';
    return null;
  }
  function orderPlace(s, m, target, mult) {
    if (mult == null) mult = s.cfg.econ.orderMult != null ? s.cfg.econ.orderMult : 1.5;
    const why = orderWhy(s, m, target, mult); if (why) return { ok: false, why };
    (s.orders = s.orders || []).push({ id: s.uidNext++, m, target, mult, got: 0, w: s.week });
    log(s, `${MAT[m].name} 상시 발주를 걸었습니다. (창고 ${target}개 유지 · 1개 ${orderPrice(s, m, mult)}G)`, 'sys');
    return { ok: true, price: orderPrice(s, m, mult) };
  }
  function orderEdit(s, id, target, mult) {
    const o = (s.orders || []).find(x => x.id === id); if (!o) return { ok: false, why: '발주가 없습니다' };
    if (mult == null) mult = o.mult;
    const why = orderWhy(s, o.m, target, mult, id); if (why) return { ok: false, why };
    o.target = target; o.mult = mult; return { ok: true };
  }
  function orderCancel(s, id) {   // 상시 발주는 미리 낸 돈이 없으므로 그냥 내림
    const o = (s.orders || []).find(x => x.id === id); if (!o) return { ok: false, why: '발주가 없습니다' };
    s.orders = s.orders.filter(x => x !== o); log(s, `${MAT[o.m].name} 상시 발주를 내렸습니다.`, 'sys');
    return { ok: true, back: 0 };
  }
  // 자동 플레이(관문 1 · 측정용): 메뉴에 올린 요리의 주재료(양념 제외)를 목표 재고 econ.orderTarget · 기본 배수로 상시 발주 (빈 자리만큼)
  function autoPrep(s) { const A = s.soldAvg = s.soldAvg || {}, W = s.soldW || {}; for (const d of DISH) if (s.dishes[d.name]) { A[d.name] = (A[d.name] || 0) * 0.7 + (W[d.name] || 0) * 0.3; menuOf(s, d).prep = Math.max(1, Math.min(10, Math.ceil(A[d.name]) + 1)); } s.soldW = {}; }   // 자동 플레이 준비량 (autoOrders 와 같음)
  function autoOrders(s) {
    const E = s.cfg.econ, max = E.orderMax != null ? E.orderMax : 3, t = E.orderTarget || 6;
    { const A = s.soldAvg = s.soldAvg || {}, W = s.soldW || {}; for (const d of DISH) if (s.dishes[d.name]) { A[d.name] = (A[d.name] || 0) * 0.7 + (W[d.name] || 0) * 0.3; menuOf(s, d).prep = Math.max(1, Math.min(10, Math.ceil(A[d.name]) + 1)); } s.soldW = {}; }   // 자동 플레이: 준비량 = 최근 판매(지수 평균) + 1그릇
    for (const d of DISH) { if (!s.dishes[d.name] || d.g > s.grade) continue;
      for (const m of d.mats) { if ((SPICE.has(m) && E.shopRate) || (s.orders || []).some(o => o.m === m)) continue; if ((s.orders || []).length >= max) return; orderPlace(s, m, t); } }
  }
  function consignBuy(s, i) {   // 2026-11-18 E4-4: 위탁 보관 중인 소재를 지금 매입가(판매가 × 70% [임시])로 사들여 창고로
    const e = (s.consign || [])[i]; if (!e) return { ok: false, why: '위탁품이 없습니다' };
    const cost = matBuyPrice(s, e.m) * e.n;
    if (s.gold < cost) return { ok: false, why: `금고가 모자랍니다 (${cost}G 필요)` };
    s.gold -= cost; s.month.matBuy = (s.month.matBuy || 0) - cost; s.month.matBuyN = (s.month.matBuyN || 0) + e.n;
    payParty(s, e.ids, cost); s.mats[e.m] = (s.mats[e.m] || 0) + e.n; buyNote(s, e.m, e.ids, cost, e.n); s.consign.splice(i, 1);
    return { ok: true, cost, n: e.n };
  }
  const consignFeeOf = (s, sale) => sale > 0 ? Math.min(sale, Math.max(1, Math.round(sale * (s.cfg.econ.consignFee != null ? s.cfg.econ.consignFee : 0.1)))) : 0;   // 2026-11-19: 반올림 · 최소 1G (예전 내림이라 6~12G 묶음은 0~1G)
  function consignMonthly(s) {   // 위탁품은 월말에 판매 창구에서 팔려 소유자에게 90%, 길드는 수수료만
    const L = s.consign || []; if (!L.length) return; const rate = s.cfg.econ.consignFee != null ? s.cfg.econ.consignFee : 0.1; let feeAll = 0, n = 0;
    for (const e of L) { const sale = matSellPrice(s, e.m) * e.n, fee = consignFeeOf(s, sale); feeAll += fee; n += e.n; payParty(s, e.ids, sale - fee); }
    s.consign = []; if (feeAll) { s.gold += feeAll; s.month.consign = (s.month.consign || 0) + feeAll; } s.month.consignN = (s.month.consignN || 0) + n;
  }
  function sellMats(s, list) {   // list: [[소재 id, 개수]] — 판매 창구 (화면 · 자동 플레이 공통)
    let n = 0, g = 0; for (const [id, k0] of list) { const k = Math.min(k0, s.mats[id] || 0); if (!MAT[id] || k <= 0) continue; s.mats[id] -= k; n += k; for (let i = 0; i < k; i++) { g += matSellPrice(s, id); mktAdd(s, id, 1); } }   // 2026-11-19 V4 2단계: 한 개 팔 때마다 시장 재고 +1
    if (n) { s.gold += g; s.month.sell = (s.month.sell || 0) + g; s.month.resale += g; } return { n, g };
  }
  function sellPreview(s, id, k) { const K = s.mkt = s.mkt || {}, m0 = mktM(s, id); let g = 0; for (let i = 0; i < k; i++) { g += matSellPrice(s, id); K[id] += mktOn(s) ? 1 : 0; } K[id] = m0; return g; }   // N개 팔면 받는 돈 (시장 재고는 되돌림)
  function autoSell(s) { const keep = 10, L = []; for (const id in s.mats) { const m = MAT[id]; if (m && m.line !== 'food' && id !== ENH_STONE && s.mats[id] > keep) L.push([id, s.mats[id] - keep]); } return sellMats(s, L); }   // 측정용 자동 플레이: 음식이 아닌 소재는 10개만 남기고 월말에 팖
  function syncMeals(s) { s.meals = GR.map((_, g) => DISH.filter(d => d.g === g && s.dishes[d.name]).length); }   // 식사 보너스는 등급별 발견 수로 판정 (예전 규칙 그대로)
  // 조합: 소재 각 1개씩 1~3개. 결과 kind = known(이미 아는 요리, 소재 안 씀) · ok(발견) · none(하나도 안 겹침) · extra(하나 더 들어감) · missing(모자람) · wrong(틀린 재료)
  // 2026-11-20 결정 65 확장: 창고에 없는 상시 재료는 요리 실험 때도 시장에서 시세로 사서 씀
  const canMarket = (s, m) => !MO(s) && mealCookOn(s) && !!s.cfg.econ.shopRate && isStaple(s, m) && (!mktOn(s) || mktM(s, m) >= 1);
  function buyStaples(s, ids) { const need = ids.filter(m => !(s.mats[m] > 0)), cost = need.reduce((a, m) => a + shopPrice(s, m), 0); if (cost > s.gold) return false;
    for (const m of need) { const c = shopPrice(s, m); s.gold -= c; s.month.shop = (s.month.shop || 0) - c; s.mats[m] = (s.mats[m] || 0) + 1; mktAdd(s, m, -1); mkNote(s, m, c, 1, 'mk'); } return true; }
  function cook(s, ids) {
    ids = [...new Set(ids)].filter(Boolean).slice(0, 3);
    if (!ids.length || ids.some(m => !(s.mats[m] > 0) && !canMarket(s, m))) return { kind: 'invalid' };
    if (MO(s) && ids.some(m => MARTA_G2.includes(m)) && martaLv(s) < 3) return { kind: 'unready' };   // 5-25 마-H: 3단계 전에는 둘째 묶음 식재료를 다룰 줄 모름 — 만들어지지 않고 재료도 없어지지 않음
    const same = d => d.mats.length === ids.length && d.mats.every(m => ids.includes(m));
    const hit = DISH.find(d => same(d) && !d.dungeon && dishLive(s, d));
    if (hit && s.dishes[hit.name]) return { kind: 'known', dish: hit };
    if (!buyStaples(s, ids)) return { kind: 'invalid' };
    for (const m of ids) s.mats[m]--;
    if (hit) { s.dishes[hit.name] = s.week || 1; syncMeals(s);   // 84절 P-16: 0주에 발견해도 0이 아니게 [임시 — 「0이면 1」]
      log(s, `새 요리를 발견했습니다: ${hit.name}`, 'unlock'); return { kind: 'ok', dish: hit }; }
    // 힌트: 넣은 재료와 가장 많이 겹치는 미발견 요리 (같으면 낮은 등급 → 무작위). 길드 등급 이하 요리가 남아 있으면 그 안에서만
    let pool = DISH.filter(d => !d.dungeon && dishLive(s, d) && !s.dishes[d.name] && d.g <= s.grade); if (!pool.length) pool = DISH.filter(d => !d.dungeon && dishLive(s, d) && !s.dishes[d.name]);
    const ov = d => d.mats.filter(m => ids.includes(m)).length;
    const best = pool.reduce((b, d) => Math.max(b, ov(d)), 0);
    if (!best) return { kind: 'none' };
    let c = pool.filter(d => ov(d) === best); const g0 = Math.min(...c.map(d => d.g)); c = c.filter(d => d.g === g0);
    const d = c.length > 1 ? c[Math.floor(s.R() * c.length)] : c[0];
    const extra = ids.filter(m => !d.mats.includes(m)), missing = d.mats.filter(m => !ids.includes(m));
    if (!missing.length) return { kind: 'extra', mat: extra[0] };
    if (!extra.length) return { kind: 'missing' };
    return { kind: 'wrong', mat: extra[0] };
  }
  // 시험용 자동 조합 (관문 1 검증·시뮬레이터와 같은 기준): 재료가 다 있는 미발견 요리를 바로 만듦 (실패 없음 = 가장 잘하는 플레이어)
  // [개발] 식당 시험: fill = F·E 음식 소재 각 3개(알게 됨 처리), reset = 발견한 요리 초기화
  // ---------- 소문 조합 힌트 (2026-11-20 야간, 사용자: 모험가 대사에 조합법 힌트가 나오는 게 원래 컨셉) ----------
  //   잡담 소문 중 일부가 아직 모르는 요리(길드 등급 이하)의 힌트. 같은 요리를 다시 들을수록 한 단계씩: ① 효과 ② 재료 1개 ③ 재료 2개(재료 3개 요리) · 요리 이름과 재료 수(재료 1~2개 요리)
  //   레시피 전체는 말하지 않음. 들은 힌트는 s.hints[요리] = 단계, s.hintLog(최근 30개, 「들은 소문」 화면용). 규칙 · 난수(s.R)에 영향 없음 (대사 고르기는 화면 쪽 Math.random)
  const HINT_FX = ['힘이 불끈 나는', '몸이 가벼워지는', '머리가 맑아지는', '마음이 차분해지는', '손끝이 야무져지는'];
  function hintPeek(s, rnd) {
    const r = rnd || Math.random, H = s.hints || {};
    const C = DISH.filter(d => !d.dungeon && dishLive(s, d) && (d.tier || 1) < 3 && !s.dishes[d.name] && d.g <= s.grade && (H[d.name] || 0) < 3); if (!C.length) return null;   // 5-25: 고급 요리는 소문이 아니라 마르타의 귀띔
    const lo = Math.min(...C.map(d => H[d.name] || 0)), P = C.filter(d => (H[d.name] || 0) === lo), d = P[Math.floor(r() * P.length)];
    const st = lo + 1, ms = d.mats.map(id => matName(id));
    const fx = d.stats.length === 5 ? '온몸에 기운이 도는' : d.stats.length ? HINT_FX[d.stats[0]] : '먹으면 든든하다는';
    const ev = st === 1 ? 'hint_1' : st === 2 ? 'hint_2' : ms.length >= 3 ? 'hint_3a' : 'hint_3b';
    return { dish: d.name, stage: st, ev, v: { fx, m1: ms[0] || '그 재료', m2: ms[1] || '', dish: d.name, n: ms.length } };
  }
  function hintSaid(s, h, text, a) {   // 실제로 말했을 때 단계를 올리고 기록
    if (!h) return; s.hints = s.hints || {}; if ((s.hints[h.dish] || 0) >= h.stage) return; s.hints[h.dish] = h.stage;
    (s.hintLog = s.hintLog || []).unshift({ w: s.week, dish: h.dish, stage: h.stage, text, who: a ? a.name : '' }); if (s.hintLog.length > 30) s.hintLog.length = 30;
  }
  function debugKitchen(s, mode) {
    if (mode === 'reset') { s.dishes = {}; syncMeals(s); return; }
    for (const id in MAT) { const m = MAT[id]; if (m.line === 'food' && GR.indexOf(m.grade) <= 1) { s.mats[id] = (s.mats[id] || 0) + 3; s.knownMats[id] = true; } }
  }
  function autoCook(s) { if (!tutMenu(s, 'meals')) return;   /* 80절 튜-규-D: 음식 메뉴(T3)가 열린 뒤에만 — 요리 · 발주 · 상단 · 마르타 */ for (const d of DISH) if (!d.dungeon && dishLive(s, d) && !s.dishes[d.name] && d.g <= s.grade && d.mats.every(m => s.mats[m] > 0 || canMarket(s, m)) && d.mats.some(m => s.mats[m] > 0)) cook(s, d.mats); if (s.cfg.econ.mealCook && s.cfg.econ.orderMode) autoOrders(s); else if (s.cfg.econ.mealCook && gqOn(s)) { if (!MO(s)) autoPrep(s); autoGq(s); autoRare(s); } autoCar(s); if (MO(s)) { autoMarta(s); autoSign(s); autoSpice(s); } }   // 5-25 봇-A ~ 봇-C (준비량은 쓰지 않음)   // 2026-11-19: 자동 플레이는 식당 재료도 상시 발주
  // ---------- 식당 운영 (2026-11-19 V4 1단계 · 결정 37 · 38 · 39, econ.mealCook) ----------
  // 메뉴: 요리마다 가격(1G 단위) · 한 주 준비량. 매주 출발 전에 준비량만큼 재료 1세트씩 써서 그릇을 만들고(세트당 그릇 = meals.csv), 양념이 모자라면 잡화 상인에게서 삼.
  // 그릇은 만든 주와 그다음 주까지 팔고 그 뒤 버림. 모험가는 가격 계수만큼 더 · 덜 사 먹음
  const SPICE_NAMES = ['소금', '향신료', '신선한 물', '밀가루'];
  const SPICE = new Set(Object.keys(MAT).filter(id => SPICE_NAMES.includes(MAT[id].name)));
  const mealCookOn = s => !!s.cfg.econ.mealCook;
  const DISH_MAT = new Set(DISH.filter(d => (d.tier || 1) < 3).flatMap(d => d.mats));
  const isStaple = (s, id) => MO(s) ? SPICE.has(id) : isStaple0(s, id);   // 5-25 재-F: 주문할 때 만들면 상시 재료는 양념뿐
  const isStaple0 = (s, id) => SPICE.has(id) || (DISH_MAT.has(id) && !!MAT[id] && GR.indexOf(MAT[id].grade) <= (s.cfg.econ.stapleGrade != null ? s.cfg.econ.stapleGrade : -1));   // 2026-11-20 결정 65: 상시 재료(양념 · F급 식재료)는 창고에 없으면 식당이 시장에서 시세로 삼, 희귀 재료는 모험가 매입만
  const dishBase = (s, d) => { const E = s.cfg.econ; if (E.mealPriceMode === 1 && d.mats.length) { const c = d.mats.reduce((a, m) => a + matBase(m), 0) / (d.serv || 2), A = E.mealGradeAdd || [5, 15, 25, 40, 50, 70, 100]; return Math.max(1, Math.round(c * (E.mealCostK || 2) + (A[d.g] || 0))); } return Math.round(s.cfg.quest.reward[d.g] * E.mealPriceRate); };   // 기준가: 2026-11-20 사용자 — 재료 원가(기준가 ÷ 그릇) × K + 등급 가산 (mealPriceMode 1) · 0 = 의뢰 보상 × 비율(F 25G)
  const shopPrice = (s, id) => Math.ceil(matPrice(s, id) * (s.cfg.econ.shopRate != null ? s.cfg.econ.shopRate : 1.5) - 1e-9);
  function menuOf(s, d) { const M = s.menu = s.menu || {}; if (!M[d.name]) M[d.name] = { price: (d.tier || 1) === 3 ? innPrice(s) + (MLC(s).topAdd != null ? MLC(s).topAdd : 2) : prepOn(s) ? Math.min(dishBase(s, d), innPrice(s)) : dishBase(s, d), prep: s.cfg.econ.mealPrep != null ? s.cfg.econ.mealPrep : 4 }; if (!M[d.name].left) M[d.name].left = s.cfg.econ.mealLeft === 2 ? 'free' : 'sale'; return M[d.name]; }   // left (결정 47): 남은 그릇 = sale 마감 할인 · free 모험가 무료 식사
  const oldBowl = (s, d) => ((s.bowls || {})[d.name] || []).some(b => b.n > 0 && b.w < s.week);   // 지난주에 만든 그릇이 남아 있음 (이번 주에 안 팔리면 버림)
  const salePrice = (s, d) => { const mu = menuOf(s, d); return mu.left === 'sale' && oldBowl(s, d) ? Math.max(1, Math.floor(mu.price * (s.cfg.econ.mealSale != null ? s.cfg.econ.mealSale : 0.5) + 1e-9)) : mu.price; };   // 결정 47: 마감 할인
  const priceK = (s, d, price) => { const E = s.cfg.econ, b = dishBase(s, d) || 1; return Math.max(E.mealPMin != null ? E.mealPMin : 0.1, Math.min(E.mealPMax != null ? E.mealPMax : 1.6, 1 + (E.mealPK != null ? E.mealPK : 1.5) * (1 - price / b))); };
  const stockOf = (s, d) => MO(s) ? potStock(s, d) : ((s.bowls || {})[d.name] || []).reduce((a, b) => a + b.n, 0);
  const dishCost = (s, d) => d.mats.reduce((a, m) => a + matPrice(s, m), 0) / (d.serv || 2);   // 1그릇 원가 = 재료 시세 합 ÷ 그릇 수
  function setMenu(s, name, price, prep, sign) {   // sign: 간판 줄의 값 (5-25 계-E)
    const d = DISH.find(x => x.name === name); if (!d || !s.dishes[d.name]) return { ok: false, why: '발견하지 않은 요리입니다' };
    const mu = menuOf(s, d), b = dishBase(s, d);
    if (sign && price != null) { if (!s.sign || s.sign.dish !== name) return { ok: false, why: '간판으로 건 요리가 아닙니다' }; if (!Number.isInteger(price) || price < 1 || price > b * 3) return { ok: false, why: `가격은 1 ~ ${b * 3}G입니다` }; mu.sign = price; return { ok: true }; }
    if (price != null) { if (!Number.isInteger(price) || price < 1 || price > b * 3) return { ok: false, why: `가격은 1 ~ ${b * 3}G입니다` }; mu.price = price; }
    if (prep != null) { if (!Number.isInteger(prep) || prep < 0 || prep > 10) return { ok: false, why: '준비량은 0~10그릇입니다' }; mu.prep = prep; }
    return { ok: true };
  }
  function setMenuLeft(s, name, left) { const d = DISH.find(x => x.name === name); if (!d || !s.dishes[d.name]) return { ok: false, why: '발견하지 않은 요리입니다' }; if (!['sale', 'free'].includes(left)) return { ok: false, why: '고를 수 없는 방식입니다' }; menuOf(s, d).left = left; return { ok: true };
  }
  function kitchenWeekly(s) {
    if (!mealCookOn(s)) return;
    if (MO(s)) { potMig(s); s.kLast = { sold: Object.assign({}, s.soldW || {}), left: {} }; s.soldW = {}; s.kRun = {}; s.kShort = {}; return; }   // 5-25 재-B: 미리 만들지 않음 · 준비량 · 마감 할인 · 무료 식사 없음 (거-A ~ 거-C)
    const B = s.bowls = s.bowls || {};
    const KL = s.kLast = { sold: Object.assign({}, s.soldW || {}), left: {} }, KR = s.kRun = s.kRun || {}; s.soldW = {};   // 2026-11-23 메뉴판 정리안: 지난주 팔림 · 남음 (화면 · 리나 한마디용, 규칙 · 난수와 무관 — 봇 autoPrep 은 주 끝에 soldW 를 이미 비움)
    for (const d of DISH) {
      if (!s.dishes[d.name]) continue;
      const L0 = B[d.name] || [], L = L0.filter(b => b.n > 0 && s.week - b.w <= 1);
      let waste = L0.filter(b => b.n > 0 && s.week - b.w > 1).reduce((a, b) => a + b.n, 0);
      KL.left[d.name] = waste; KR[d.name] = waste >= 2 ? (KR[d.name] || 0) + 1 : 0;
      if (waste && menuOf(s, d).left === 'free') { const T = s.advs.filter(a => a.alive && a.state === 'town').sort((x, y) => x.attach - y.attach), A = s.cfg.econ.freeAttach != null ? s.cfg.econ.freeAttach : 1; let k = 0;   // 결정 47: 무료 식사 — 마을에 남은 모험가에게 (애착 낮은 사람부터)
        while (waste > 0 && k < T.length) { const a = T[k++]; a.attach = Math.min(100, a.attach + A); waste--; s.month.freeMeal = (s.month.freeMeal || 0) + 1; { const D = s.month.dishFree = s.month.dishFree || {}; D[d.name] = (D[d.name] || 0) + 1; } }   // 2026-11-20 장부: 요리별 무료 식사
        if (k) log(s, `식당이 남은 ${J(d.name, '을', '를')} 모험가 ${k}명에게 무료로 대접했습니다. (애착 +${A})`, 'guild'); }
      if (waste) { s.month.waste = (s.month.waste || 0) + waste; const D = s.month.dishWaste = s.month.dishWaste || {}; D[d.name] = (D[d.name] || 0) + waste; }   // 2026-11-20 장부: 요리별 버린 그릇
      const mu = menuOf(s, d); let have = L.reduce((a, b) => a + b.n, 0); const KS = s.kShort = s.kShort || {}; KS[d.name] = false;   // kShort: 이번 주 재료 · 금고가 모자라 준비량을 못 채움 (품절 원인 구분용)
      while (have < mu.prep) {
        const RS = reqReserve(s), keep = m => (RS[m] || 0) + (s.cfg.econ.mealKeep || 0), need = d.mats.filter(m => !(s.mats[m] > keep(m) - 0 && s.mats[m] - keep(m) >= 1));   // 2026-11-19: 받아 둔 납품 리퀘스트에 필요한 만큼만 남겨 둠 (+ mealKeep)
        if (need.some(m => !isStaple(s, m)) || (need.length && !s.cfg.econ.shopRate) || need.some(m => mktOn(s) && mktM(s, m) < 1)) { s.month.soldOut = (s.month.soldOut || 0) + 1; KS[d.name] = true; break; }   // 결정 65: 희귀 재료가 없거나, 시장에도 없으면 품절   // 재료가 없으면 품절 (결정 46: shopRate 0 = 잡화 상인 없음, 양념도 상시 발주로)
        const cost = need.reduce((a, m) => a + shopPrice(s, m), 0); if (cost > s.gold) { KS[d.name] = true; break; }
        for (const m of need) { const c = shopPrice(s, m); s.gold -= c; s.month.shop = (s.month.shop || 0) - c; s.mats[m] = (s.mats[m] || 0) + 1; mktAdd(s, m, -1); mkNote(s, m, c, 1, 'mk'); }   // 시장에서 사면 시장 재고가 줄어 시세가 오름
        for (const m of d.mats) s.mats[m]--;
        const n = d.serv || 2; L.push({ n, w: s.week }); have += n; s.month.cooked = (s.month.cooked || 0) + n;
      }
      B[d.name] = L;
    }
  }
  function takeBowl(s, d) { if (MO(s)) { if (serveRaw(s, d)) s.month.cooked = (s.month.cooked || 0) + (d.serv || 2); return; } const L = (s.bowls || {})[d.name] || []; L.sort((a, b) => a.w - b.w); const b = L.find(x => x.n > 0); if (b) b.n--; }
  // ---------- 2026-12-03 5-25 · 결정 40 · 명세 「묶음 라 · 식당 개편」: 주문할 때 만듦 · 요리의 계단 · 마르타의 단계 (meal,order 1) ----------
  const MLC = s => s.cfg.meal || {};
  const MO = s => !!MLC(s).order && mealCookOn(s);   // 재-A: 0이면 옛 식당
  const tierOf = d => (d && d.tier) || 1;
  const dishLive = (s, d) => tierOf(d) < 3 || MO(s);   // 고급 요리는 meal,order 1에서만 있음 (0이면 옛 게임 그대로)
  const mainsOf = d => d.mats.filter(m => !SPICE.has(m)), spicesOf = d => d.mats.filter(m => SPICE.has(m));
  function potMig(s) { if (!s.bowls) return; const P = s.pot = s.pot || {}; for (const k in s.bowls) { const n = (s.bowls[k] || []).reduce((a, b) => a + (b.n || 0), 0); if (n > 0) P[k] = (P[k] || 0) + n; } delete s.bowls; }   // 재-J: 옛 저장의 남은 그릇 → 열어 둔 세트
  const potSets = (s, d, MT) => { const RS = reqReserve(s), M = mainsOf(d), X = MT || s.mats; return M.length ? Math.min(...M.map(m => Math.max(0, (X[m] || 0) - (RS[m] || 0)))) : Infinity; };   // 쓸 수 있는 주재료 세트 (재-E)
  function potStock(s, d, MT, PT) { potMig(s); const X = MT || s.mats, P = PT || s.pot || {}, sets = potSets(s, d, X); let n = (P[d.name] || 0) + (sets === Infinity ? 1e6 : sets * (d.serv || 2)); for (const m of spicesOf(d)) n = Math.min(n, X[m] || 0); return Math.max(0, n); }   // 재-E: 그릇분 (MT · PT = 산다고 칠 때의 사본)
  const lackOf = (s, d) => ((s.pot || {})[d.name] || 0) > 0 || potSets(s, d) > 0 ? 'spice' : 'main';   // 재-G
  function serveRaw(s, d, MT, PT) { potMig(s); const X = MT || s.mats, P = PT || (s.pot = s.pot || {}); let open = false; if (!(P[d.name] > 0)) { for (const m of mainsOf(d)) X[m] = (X[m] || 0) - 1; P[d.name] = d.serv || 2; open = true; } P[d.name]--; for (const m of spicesOf(d)) X[m] = (X[m] || 0) - 1; return open; }   // 재-D: 한 그릇 팔기
  const basicOn = (s, d) => !!s.dishes[d.name] && !d.dungeon && tierOf(d) === 1;
  function takeBasic(s, n, real) { let k = 0; while (k < n) { let o = null, ob = 0; for (const d of DISH) { if (!basicOn(s, d)) continue; const v = stockOf(s, d); if (v > ob) { ob = v; o = d; } } if (!o) break; if (real) takeBowl(s, o); else serveRaw(s, o); k++; } return k; }   // 식-F: 그릇분이 가장 많은 기본 요리부터 [임시]
  function bowlsSim(s) { potMig(s); const m0 = s.mats, p0 = s.pot; s.mats = Object.assign({}, m0); s.pot = Object.assign({}, p0 || {}); const n = takeBasic(s, 99, false); s.mats = m0; s.pot = p0; return n; }   // 식-F: 기본 요리로 낼 수 있는 그릇 (양념 · 주재료를 나눠 쓰는 것까지 셈)
  function kLackAdd(s, why, name) { const K = s.month.kLack = s.month.kLack || { main: {}, spice: {} }; K[why][name] = (K[why][name] || 0) + 1; const T = s.stats.kLack = s.stats.kLack || { main: 0, spice: 0 }; T[why]++; }   // 재-G
  function kTierAdd(s, tier, n) { const k = n || 1, M = s.month.kTier = s.month.kTier || { 1: 0, 2: 0, 3: 0 }; M[tier] = (M[tier] || 0) + k; const T = s.stats.kTier = s.stats.kTier || { 1: 0, 2: 0, 3: 0 }; T[tier] = (T[tier] || 0) + k; if (tier === 3 && s.stats.topFirst == null) s.stats.topFirst = s.week; }
  function spiceBuy(s, id, n) {   // 양-A ~ 양-C: 플레이어가 삼 · 늘 meal,spicePrice · 시장 재고 · 시세를 건드리지 않음
    if (!MO(s)) return { ok: false, why: '지금은 쓰지 않습니다' }; if (!SPICE.has(id)) return { ok: false, why: '양념이 아닙니다' };
    const cap = s.cfg.econ.storeCap || 30, p = MLC(s).spicePrice != null ? MLC(s).spicePrice : 1, have = s.mats[id] || 0;
    const k = Math.min(n | 0, cap - have, p > 0 ? Math.floor(s.gold / p + 1e-9) : n | 0); if (k <= 0) return { ok: false, why: have >= cap ? '창고가 가득 찼습니다' : '금고가 모자랍니다' };
    const g = p * k; s.gold -= g; s.month.shop = (s.month.shop || 0) - g; s.month.spiceN = (s.month.spiceN || 0) + k; s.stats.spiceG = (s.stats.spiceG || 0) + g; s.mats[id] = have + k; s.knownMats[id] = true;
    return { ok: true, n: k, g };
  }
  const MARTA_G1 = ['mat_x003', 'mat_x004', 'mat_x017'], MARTA_G2 = ['mat_x024', 'mat_x028', 'mat_x032'];   // 마-A: 첫 묶음 주재료 · 둘째 묶음 식재료
  const martaOf = s => s.marta = s.marta || { n1: 0, n2: 0 };   // 마-I
  const martaNeed = s => (s.cfg.agroup || {}).need || 12;
  const martaLv = s => { const M = martaOf(s), N = martaNeed(s); return M.n1 < N ? 1 : M.n2 < N ? 2 : 3; };
  function martaGiveWhy(s, mat, n) {   // [임시 글]
    if (!MO(s)) return '지금은 쓰지 않습니다';
    const st = (s.car || {}).farm; if (!st || !st.here) return '마르타가 오면 건넬 수 있습니다';   // 마-B
    const g1 = MARTA_G1.includes(mat), g2 = MARTA_G2.includes(mat), lv = martaLv(s); if (!g1 && !g2) return '마르타가 받는 재료가 아닙니다';
    if (g1 && lv >= 2) return '이 재료는 더 받지 않습니다'; if (g2 && lv < 2) return '아직 받지 않는 재료입니다'; if (g2 && lv >= 3) return '이 재료는 더 받지 않습니다';
    if (!((s.mats || {})[mat] > 0)) return '창고에 없습니다'; if (!(n > 0)) return '건넬 수를 고르세요';
    return null;
  }
  function martaGive(s, mat, n) {   // 마-A · 마-B: 값을 받지 않음 · 문턱을 넘는 몫은 받지 않음 → { ok, why, n, stage, up }
    const why = martaGiveWhy(s, mat, n); if (why) return { ok: false, why };
    const M = martaOf(s), N = martaNeed(s), lv = martaLv(s), g1 = MARTA_G1.includes(mat), k = Math.min(n | 0, s.mats[mat] || 0, N - (g1 ? M.n1 : M.n2));
    if (k <= 0) return { ok: false, why: '이 재료는 더 받지 않습니다' };
    s.mats[mat] -= k; if (g1) M.n1 += k; else M.n2 += k; const G = s.stats.martaGive = s.stats.martaGive || { n: 0, off: 0 }; G.n += k;
    const lv2 = martaLv(s); if (lv2 > lv) martaUp(s, lv2); return { ok: true, n: k, stage: lv2, up: lv2 > lv };
  }
  function martaUp(s, lv) {   // 마-F · 마-G [임시 글]
    const st = (s.car || {}).farm; if (st) st.lv = lv; (s.stats.marta = s.stats.marta || {})[lv] = s.week;
    if (lv === 2) log(s, '마르타: 이 집 요리 하나를 간판으로 걸어 봐요. 소문은 내가 낼게요.', 'unlock', { car: { id: 'farm', ev: 'stage', lv } });
    if (lv === 3) { const H = s.dishHint = s.dishHint || {}; for (const d of DISH) if (tierOf(d) === 3) H[d.name] = true; log(s, '마르타: 그 재료, 이렇게 다루는 거예요.', 'unlock', { car: { id: 'farm', ev: 'stage', lv } }); }
  }
  const monIdx = s => (s.history || []).length;
  function signWhy(s, name) {   // 계-D [임시 글]
    if (!MO(s)) return '지금은 쓰지 않습니다'; if (martaLv(s) < 2) return '마르타의 2단계가 되면 걸 수 있습니다';
    const d = DISH.find(x => x.name === name); if (!d || !basicOn(s, d)) return '걸 수 있는 요리가 아닙니다';
    if (s.sign && s.sign.dish === name) return '이미 간판으로 걸려 있습니다';
    if (s.sign && s.sign.mon === monIdx(s)) return '다음 달에 바꿀 수 있습니다';
    return null;
  }
  function signSet(s, name) {   // 계-C · 계-D: 걸거나 바꾸는 것은 한 달에 한 번 · 내리기만 하는 것은 없음
    const why = signWhy(s, name); if (why) return { ok: false, why };
    const d = DISH.find(x => x.name === name), mu = menuOf(s, d); s.sign = { dish: name, w: s.week, mon: monIdx(s) };
    if (mu.sign == null) mu.sign = mu.price + (MLC(s).signPrice != null ? MLC(s).signPrice : 1);
    const S2 = s.stats.sign = s.stats.sign || { first: null, n: 0 }; if (S2.first == null) S2.first = s.week; S2.n++;
    log(s, `${J(d.name, '을', '를')} 간판 메뉴로 걸었습니다.`, 'guild'); return { ok: true };   // [임시 글]
  }
  function mealCands(s, q, stk) {   // 식-A: 계단마다 하나 (점수는 dishFor 그대로) — 고급 → 간판 → 기본. stk = 그릇분 (prepRun은 제 셈)
    const ok = d => !!s.dishes[d.name] && d.g <= q.g && (stk ? stk(d) : stockOf(s, d)) > 0, sc = d => d.stats.filter(k => q.req.includes(k)).length * 1000 + d.g * 10 + d.pct * 100;
    const best = f => { let b = null, bs = -1; for (const d of DISH) { if (!ok(d) || !f(d)) continue; const v = sc(d); if (v > bs) { bs = v; b = d; } } return b; };
    const out = [], t3 = best(d => tierOf(d) === 3), sd = s.sign && martaLv(s) >= 2 ? DISH.find(d => d.name === s.sign.dish && ok(d)) : null, t1 = best(d => tierOf(d) === 1);
    if (t3) out.push({ d: t3, tier: 3, val: t3.val, st: t3.stats });
    if (sd) out.push({ d: sd, tier: 2, sign: true, val: sd.val + (MLC(s).signAdd != null ? MLC(s).signAdd : 3), st: sd.stats });
    if (t1) out.push({ d: t1, tier: 1, val: t1.val, st: t1.stats });
    return out;
  }
  const candPrice = (s, c) => { const mu = menuOf(s, c.d); return c.sign ? (mu.sign != null ? mu.sign : mu.price + (MLC(s).signPrice != null ? MLC(s).signPrice : 1)) : mu.price; };
  function autoSpice(s) {   // 봇-A: 메뉴 요리의 양념을 가짓수마다 8개가 되게 [임시]
    const S = new Set(); for (const d of DISH) if (s.dishes[d.name] && d.g <= s.grade) for (const m of spicesOf(d)) S.add(m);
    for (const m of S) { const k = 8 - (s.mats[m] || 0); if (k > 0) spiceBuy(s, m, k); }
  }
  function autoMarta(s) {   // 봇-B: 마르타가 온 주에 종류마다 agroup,botKeep을 남기고 건넴 [임시]
    const st = (s.car || {}).farm; if (!st || !st.here) return; const keep = (s.cfg.agroup || {}).botKeep != null ? s.cfg.agroup.botKeep : 6;
    for (const m of MARTA_G1.concat(MARTA_G2)) { const k = (s.mats[m] || 0) - keep; if (k > 0 && !martaGiveWhy(s, m, k)) martaGive(s, m, k); }
  }
  function autoSign(s) {   // 봇-C: 2단계가 되면 지난달 가장 많이 팔린 기본 요리를 걺 · 달마다 다시 봄 [임시]
    if (martaLv(s) < 2) return; const L = DISH.filter(d => basicOn(s, d)); if (!L.length) return; const md = (s.lastMonth || {}).dishes || {};
    let b = null; for (const d of L) if (md[d.name] > 0 && (!b || md[d.name] > md[b.name])) b = d; if (!b && !s.sign) b = L[0];
    if (b && (!s.sign || s.sign.dish !== b.name) && !signWhy(s, b.name)) signSet(s, b.name);
  }


  function departOne(s, a, idle, o) {   // 2026-11-24 출발 판정을 한 명 단위로 (departures 와 같은 규칙) · o.wake: 늦잠 깨우기(버릇 건너뜀 판정을 다시 하지 않음)
    o = o || {}; const QC = s.cfg.quirk; let went = false;
    if (a.state !== 'town' || (a.sub && a.sub !== 'idle') || a.train) return false;   // 61절 수-E: 수행 중이면 의뢰서를 고르지 않음
    if (a.quirk && QC && !o.wake && qkSkipW(s, a)) { a.idle = a.quirk === 'drunk' ? 'sleep' : 'rain'; return false; }   // 2026-11-20 버릇: 술꾼 늦잠 · 미신가 비 → 이번 주 게시판 의뢰를 맡지 않음
    const range = [[-1, 0], [-1, 1], [0, 2]][a.risk];
    let hi = Math.min(s.grade, a.grade + range[1]), lo = Math.min(hi, Math.max(0, a.grade + range[0]));   // 2026-11-12: 길드보다 1등급 높은 모험가도 길드 최고 등급 의뢰는 고름
    let th = s.cfg.adv.departTh[a.risk], sneak = false;
    if (a.quirk === 'bluff' && QC && s.R() < qkRisk(s, a, QC.bluffSneak)) { sneak = true; hi = Math.min(s.grade, hi + 1); th -= QC.bluffTh; }   // 허세꾼: 가끔 높은 등급 · 낮은 기준으로 몰래 고름
    if (NWQ(s) && lo <= 0) { const b = nqPick(s, a, idle.filter(m => m !== a && m.state === 'town' && !m.train)); if (b) {   // 2026-11-27 바닥 5 (③-F): 새 종이 — 갈 수 있는 가장 가벼운 길 · 값이 가장 큰 종이
      for (const m of b.party) if (m !== a && m.id !== b.escort && m.sub === 'rest' && !inviteOk(s, a, m)) { b.party = b.party.filter(z => z !== m); }   // 동-C: 선배는 주사위 없이 늘 따라감
      holdParty(s, b.q, b.party, 1 - b.e.risk, b.prep, b.escort); if (sneak) qkLog(s, a, 'sneak', `${J(a.name, '이', '가')} 몰래 ${qn(b.q)} 의뢰를 골라 떠났습니다. (허세꾼)`); return true; } }
    const cands = s.board.filter(q => !q.nw && (q.only == null || q.only === a.id) && q.g >= lo && q.g <= hi && !cPastEnd(s, a, q.weeks || s.cfg.quest.weeks[q.g])).sort(pickOrder(s, a));   // 결정 9: 계약 끝을 넘는 의뢰는 고르지 않음
    const needy = needsMoney(s, a), base0 = feeBase0(s), K = feeOn(s) ? s.cfg.econ.restK || 0 : 0;   /* 219절: 끈 판에서는 수수료 때문에 쉬지 않음 */   // 2026-11-19: 기본 = feeBase (선택지 첫 칸이 5%가 됨)
    a.idle = cands.length ? 'mates' : 'noq';
    for (const q of cands) {
      if (needy && lowBuySkip(s, q) > 0 && s.R() < lowBuySkip(s, q)) continue;   // 2026-11-19 결정 43: 매입가를 낮춘 소재가 나오는 의뢰는 돈이 필요한 모험가가 거름 (50% → 25%)
      if (needy && K > 0 && a.quirk !== 'selfish') { const f = questFee(s, q); if (f > base0 + 1e-9 && s.R() < Math.min(1, (f - base0) / base0 * K)) { a.idle = 'fee'; continue; } }   // 2026-11-17 결정 22: 돈이 필요한 모험가는 수수료가 기본보다 높으면 확률로 거름(15% → 25%, 20% → 50%), 다 거르면 이번 주는 쉼
      let party = [a];
      const thq = isCombat(q) ? th : th - ((s.cfg.adv.ncDrop || [0, 0, 0])[a.risk] || 0);   // 2026-11-24 사용자 비전투 A: 비전투 의뢰는 출발 기준을 adv.ncDrop만큼 낮춤 [임시]
      let pp = perceived(s, a, questP(s, party, q));
      if (pp < s.cfg.adv.seekTh[a.social]) {
        let mates = idle.filter(b => b !== a && b.state === 'town' && Math.abs(b.grade - q.g) <= 1 && !cPastEnd(s, b, q.weeks || s.cfg.quest.weeks[q.g]));
        // 2026-11-19 사용자: 동료를 고를 때 친밀도도 봄 — 절대적이지 않게. 점수 = 친밀도 + 흔들림(±adv.relParty/2) [임시] 이 큰 순서로 4명까지 후보
        //   예: relParty 30 → 친밀도가 30 넘게 차이 나면 늘 친한 쪽 먼저, 10 차이면 약 4번에 3번꼴. 0이면 예전처럼 명부 순서
        const RP = s.cfg.adv.relParty || 0;
        if (RP > 0 && mates.length > 1) mates = mates.map(b => ({ b, k: relOf(s, a.id, b.id) + (s.R() - 0.5) * RP })).sort((x, y) => y.k - x.k).map(x => x.b);
        mates = mates.slice(0, 4);
        for (const m of mates) { if (m.sub === 'rest' && !inviteOk(s, a, m)) continue; party.push(m); if (perceived(s, a, questP(s, party, q)) >= thq) break; }   // 2026-11-27 바닥 ① (1-3): 쉬는 사람에게도 권함
        pp = perceived(s, a, questP(s, party, q));
      }
      if (pp < thq) continue;
      { const cw = QC && pp < 0.7 ? party.find(m => m.quirk === 'coward' && s.R() < qkRisk(s, m, QC.cowardQuit)) : null;   // 겁쟁이: 「팽팽」 · 「위험」 의뢰는 출발 직전에 빠짐 → 이번 주 출발 안 함
        if (cw) { qkLog(s, cw, 'cowardQuit', `${J(cw.name, '이', '가')} 「${q.name || qn(q)}」 출발 직전에 빠졌습니다. (겁쟁이 · 이번 주는 출발하지 않음)`); break; } }
      holdParty(s, q, party, pp); went = true;   // 2026-11-27 바닥 ① (5-4): 종이를 잡아 두고 준비 → adv.prepBeats 뒤에 떠남
      if (sneak) qkLog(s, a, 'sneak', `${J(a.name, '이', '가')} 몰래 ${qn(q)} 의뢰를 골라 떠났습니다. (허세꾼)`);
      break;
    }
    return went;
  }
  function wakeGo(s, aid) {   // 2026-11-24 사용자 「4번 진행하자」(idea_notes 11-23 ⑤): 늦잠 버릇(술꾼)으로 이번 주 쉬는 모험가를 로비에서 깨우면 의뢰를 다시 골라 바로 출발 (한 주 한 번) — 누를 때만이라 관문 · 시뮬레이터 영향 없음
    const a = s.advs.find(x => x.id === aid);
    if (!a || !a.alive || a.state !== 'town' || a.idle !== 'sleep' || !(a.idleW >= s.week - 1) || a.wokeW === s.week) return { ok: false };
    if (goBlocked(s)) return { ok: false, why: '침공 대비 중' };
    a.wokeW = s.week;
    const idle = s.advs.filter(b => b.alive && b.state === 'town' && !reqReserved(s, b));
    log(s, `마스터가 깨우자 ${J(a.name, '이', '가')} 늦잠에서 일어났습니다.`, 'sys', { who: [a.name] });
    const went = departOne(s, a, idle, { wake: true });
    if (!went) log(s, `${J(a.name, '은', '는')} 이번 주에 맞는 의뢰가 없어 그대로 쉽니다.`, 'sys', { who: [a.name] });
    return { ok: true, went };
  }
  // 2026-11-27 바닥 ①: 주에 한 번 모두를 내보내던 departures를 나눔 — 주가 바뀔 때는 표시(lastSeen · 쉬는 까닭)만, 출발은 박자마다(beatLook), 술은 주의 끝(weekDrinks)
  function departures(s) {
    for (const a of s.advs) if (a.alive && a.state === 'town') { a.lastSeen = s.week; a.idleW = s.week; a.idle = reqReserved(s, a) ? 'req' : 'rest'; }   // 로비 표시용: 이번 주 출발하지 않은 까닭 (규칙 · 난수와 무관)
  }
  function weekDrinks(s) {   // 술 (2026-11-12): 이번 주 끝에 길드에 있는 모험가가 씀씀이 성향별 확률(식사와 같은 econ.mealBuyRate)로 1잔. 길드 마진 econ.drinkMargin[길드 등급]
    const E = s.cfg.econ, QC = s.cfg.quirk;
    s.drinks = s.drinks || [];   // 2026-11-30 넘김 글 32절 지시 6: 주 끝에 확률로 마시던 술을 없앰 — 술은 놀 거리(funBeat)로만 팔림. s.drinks = 이번 주에 술을 마신 사람
    if (QC) for (const id of s.drinks) { const a = s.advs.find(x => x.id === id); if (!a || a.quirk !== 'drunk' || a.qkMo === Math.floor(s.week / WPM)) continue; const b = s.advs.find(x => x.id !== id && s.drinks.includes(x.id)); if (!b) continue; a.qkMo = Math.floor(s.week / WPM); b.attach = Math.min(100, b.attach + QC.drunkAttach); relAdd(s, a.id, b.id, QC.drunkRel || 0); qkLog(s, a, 'drinkPal', `${J(a.name, '이', '가')} ${J(b.name, '과', '와')} 주점에서 한잔 기울였습니다. (술꾼)`); }
    s.drinks = [];   // 다음 주의 술은 다시 셈
  }
  const qkSkipW = (s, a) => { if (a.qkW !== s.week) { a.qkW = s.week; a.qkS = qkSkip(s, a); } return a.qkS; };   // 버릇(늦잠 · 비)은 주에 한 번만 굴림 — 걸리면 그 주는 게시판 의뢰를 맡지 않음
  // 쉬는 중에 파티 권유를 받을 마음 (1-3) [조정]: 체력을 반 넘게 잃어 쉬는 사람은 늘 거절
  function inviteOk(s, lead, m) {
    const A = s.cfg.adv; if (m.hpMax == null) maxOf(s, m);
    if (m.hp < m.hpMax * A.restHurt) return false;
    const t = relTier(relOf(s, lead.id, m.id)), ti = t === 'bad' ? 0 : t === 'good' ? 2 : 1;
    const p = Math.max(A.restMin, Math.min(A.restMax, A.inviteBase + A.inviteSocial[m.social] + A.inviteRel[ti] + A.inviteRisk[m.risk]));
    if (s.R() >= p) return false;
    m.sub = 'idle'; return true;
  }
  function holdParty(s, q, party, pp, prep, escort) {   // 종이와 사람을 잡아 둠 (5-4) — adv.prepBeats 박자 뒤 launchPend에서 떠남 · 55절 준-C: prep = 준비해서 가는 종이
    s.board.splice(s.board.indexOf(q), 1);
    (s.pend = s.pend || []).push(Object.assign({ q, ids: party.map(m => m.id), pp, t: s.tick + (s.cfg.adv.prepBeats || 0) }, prep ? { prep: true } : {}, escort != null ? { escort } : {}));
    if (prep) prepStats(s).pick.prep++;
    for (const m of party) m.sub = 'prep';
  }
  function launchPend(s) {
    if (!s.pend || !s.pend.length) return;
    const hold = p => p.boss != null && BOSS_BLK(s);   /* 111-1: 금지 앞에 준비에 든 보스 의뢰도 금지가 풀릴 때까지 떠나지 않음(끈 판은 BOSS_BLK가 늘 거짓) */
    const due = s.pend.filter(p => p.t <= s.tick && !hold(p)); if (!due.length) return;
    s.pend = s.pend.filter(p => !due.includes(p));
    for (const p of due) {
      const party = p.ids.map(id => s.advs.find(a => a.id === id));
      const blk = p.boss == null && RON(s) && goBlocked(s);   /* 114-3: 금지 앞 박자에 종이를 잡고(준비 1박자) 금지 주의 첫 박자에 떠나던 것 — raid,on 판에서만 종이를 게시판에 돌려놓음(끈 판의 끝 침공은 그대로) */
      if (blk || party.some(m => !m || !m.alive || m.state !== 'town')) { if (p.boss != null) { const B = (s.boss || {})[p.boss]; if (B) B.state = 'wait'; } else s.board.push(p.q); for (const m of party) if (m && m.sub === 'prep') m.sub = 'idle'; continue; }   // 보스는 예약으로 되돌아가 다시 모임   // 그사이 갈 수 없게 됨 → 종이를 되돌림
      for (const m of party) m.sub = 'idle';
      if (p.boss != null) { const B = (s.boss || {})[p.boss]; if (B) { B.state = 'away'; B.plan = null; } }
      if (p.prep && p.boss == null && p.q.nw && prepOn(s) && !prepOk(s, p.q, party, party[0]).ok) { s.board.push(p.q); (p.q.noPrep = p.q.noPrep || {})[party[0].id] = s.week; prepStats(s).pick.back++; continue; }   // 55절 준-D: 떠나기 직전에 다시 봄 → 못 가면 사지 않고 종이를 돌려보냄
      if (p.q.nw) nqLaunch(s, p.q, party, { big: p.boss != null || !!p.prep, prepGo: !!p.prep, escort: p.escort }); else launchParty(s, p.q, party, p.pp, { beat: true });
    }
  }
  // ---------- 2026-11-27 바닥 공사 5 · 새 의뢰 (명세 3장 · 바닥 ③): 틀 · 칸 · 어림셈 · 고르기 · 떠남 · 박자마다 칸을 지남 · 정산 · 실패한 종이 ----------
  //   틀과 몬스터 = GAME_DATA.frames (data/quest_frames_F.json · tools/node_amounts.js --write). F급의 게시판 종이만 새 길로 — E급 이상은 아직 틀이 없어 옛 종이 그대로
  const FRD = GD.frames || null, FRB = {}; if (FRD) for (const f of FRD.frames) FRB[f.id] = f;
  const NWQ = s => !!(FRD && COMBAT && CB && CB.estimate);
  // 59절 틀-B · 보-B: 둘째 묶음(set 2)의 양 — 몬스터의 체력 · 일 칸과 함정의 양에 quest,set2Amt를 곱함 (자료는 배수 1의 값 · 공격은 곱하지 않음)
  const set2Amt = s => { const v = s.cfg.quest.set2Amt; return v != null ? v : 1; };
  const MON2C = {};
  function MONof(s) {
    const f = set2Amt(s); if (!FRD || f === 1) return FRD ? FRD.monsters : null; if (MON2C[f]) return MON2C[f];
    const C = CB.C, M = {}; for (const k in FRD.monsters) { const m = FRD.monsters[k]; if (m.set !== 2) { M[k] = m; continue; } const hp0 = m.st[0] * C.hpPerStr; M[k] = Object.assign({}, m, { hpBase: (m.hpBase + hp0) * f - hp0 }); }
    return (MON2C[f] = M);
  }
  // ---------- 81절 (2026-12-07 계산기 · 명세 「리퀘스트를 원정의 시계로」 리-규-A ~ D · 결정 42-111 ~ 42-114): 원정을 떠나는 리퀘스트를 새 의뢰서의 길로 ----------
  //   스위치 req,nw [임시 이름] — 0이면 옛 길 그대로(주의 처음에 떠나 주 끝에 돌아옴). 리퀘스트의 종이는 q.rq(리퀘스트의 id) · q.rqKey로 가름 · 틀(tid)은 없음
  //   몬스터: 옛 몬스터(mon_01 …) 대신 새 몬스터(틀 자료)의 레벨 1 [임시 — 3-5의 16] · 센 놈(B:)과 튜토리얼의 쉽게는 그 종이에만 있는 몬스터(q.mx)로 얹음
  const RQN = s => !!(NWQ(s) && (s.cfg.req || {}).nw);
  // ---------- 87절 묶음 2 (결정 42-154): 버릇을 새 길(게시판 의뢰서 + 리퀘스트 · nqLaunch → nqBeat → nqEnd)에 얹음 — 스위치 quirk,nw [임시 이름] · 값은 옛 길(launchParty · QK.prep · returns)의 것 그대로 ----------
  //   0이면 아무 주사위도 더 굴리지 않음(끈 판의 씨앗 · 관문 그대로). 떠날 때 한 번 굴려 원정 x.qkm에 적고, 싸움 칸마다 몸에 얹음 · 돌아올 때 qkReturn · 부상 주(injAdj)
  const QKN = s => !!(s.cfg.quirk && s.cfg.quirk.nw && QKr());
  function nqQkLaunch(s, x, party, ml) {   // 옛 launchParty 2878(허세꾼) · QK.prep(겁쟁이 · 이기적 · 대식가 · 다혈질 · 경쟁심) · 2895(비싸움의 배고픔)을 한 번에 — 차례도 옛 길과 같게(사람마다 대식가 → 다혈질 → 경쟁심)
    const QC = s.cfg.quirk, Q = QKr(), M = {}, ev = [], fight = x.q.nodes.some(c => c.k === 'M'); let risk = party[0].risk;
    if (party.some(m => m.quirk === 'bluff')) { s.rel = s.rel || {}; for (const b of party) if (b.quirk === 'bluff') for (const m of party) if (m !== b && s.rel[relKey(b.id, m.id)] == null && m.joined >= s.week - 8) m.attach = Math.min(100, m.attach + QC.bluffNew); }   // 허세꾼: 처음 같은 파티가 된 신입(온 지 8주 안) 애착 +
    const ate = a => ml.ate.has(a.id), dish = !!(ml.dish && ml.eaters != null), bad = (a, b) => relTier(relOf(s, a.id, b.id)) === 'bad', pal = (a, b) => relTier(relOf(s, a.id, b.id)) === 'good', m = a => M[a.id] = M[a.id] || {};
    if (!fight) { if (dish) for (const a of party) if (a.quirk === 'glutton' && !ate(a) && s.R() < qkRisk(s, a, QC.glutHunger)) { m(a).hunger = true; ev.push({ k: 'hunger', id: a.id }); } }   // 비싸움: 대식가의 배고픔만 (옛 2895)
    else for (const a of party) { const k = a.quirk; if (!k) continue;   // QK.prep의 줄을 그대로 — 몸 대신 원정에 적어 둠
      if (k === 'coward' && (x.p != null ? x.p : 1) < 0.4) m(a).flee = QC.cowardFlee;
      if (k === 'selfish' && !party.some(b => b !== a && pal(a, b))) { m(a).selfP = Q.risk(QC, a, s.week, QC.selfishFlee); m(a).selfAt = QC.selfishAt; }
      if (k === 'glutton' && dish && !ate(a) && s.R() < Q.risk(QC, a, s.week, QC.glutHunger)) { m(a).hunger = true; ev.push({ k: 'hunger', id: a.id }); }
      if (k === 'hot') { const b = party.find(y => y !== a && bad(a, y)); if (b && s.R() < Q.risk(QC, a, s.week, QC.hotFight)) { m(a).hot = (m(a).hot || 0) + 1; m(b).hot = (m(b).hot || 0) + 1; ev.push({ k: 'quarrel', id: a.id, with: b.id }); } }
      if (k === 'rival' && risk < 2 && party.some(b => b !== a && b.grade === a.grade) && s.R() < Q.risk(QC, a, s.week, QC.rivalRush)) { risk = Math.min(2, risk + 1); ev.push({ k: 'rush', id: a.id }); } }
    x.qkm = M; x.qk = ev; x.qkRisk = risk; x.cov = {}; x.fled = {};
  }
  function nqQkUnits(s, x, U) {   // 싸움 칸마다: 떠날 때 굴린 것을 몸에 얹음 (옛 QK.prep가 몸에 하던 그대로 — 배고픔 × · 다툼 − · 겁쟁이의 물러날 선 · 이기적의 확률)
    if (!x.qkm) return; const QC = s.cfg.quirk;
    for (const u of U) { const q = x.qkm[u.aid]; if (!q) continue;
      if (q.hunger) { u.atk *= QC.glutHungerMul; u.hp *= QC.glutHungerMul; u.maxHp *= QC.glutHungerMul; }
      if (q.hot) u.atk = Math.max(0, u.atk - QC.hotFightAtk * q.hot);
      if (q.flee) u.flee = q.flee; if (q.selfP) { u.selfP = q.selfP; u.selfAt = q.selfAt; } }
  }
  const nqQkStat = (s, x, a) => x && x.qkm && x.qkm[a.id] && x.qkm[a.id].hunger ? s.cfg.quirk.glutHungerMul : 1;   // 비싸움의 배고픔: 판정 능력치 × (옛 2895)
  const REQ_MON = { mon_01: 'dog', mon_02: 'thief', mon_03: 'slime', mon_07: 'boar' };   // 옛 몬스터 → 새 몬스터 (리퀘스트에 나오는 넷은 모두 첫 묶음)
  const MONQC = {};
  function MONq(s, q) {   // 81절: 종이의 몬스터 표 — 리퀘스트의 종이는 q.mx(그 종이의 몬스터: { 키: { b: 바탕 몬스터, h: 체력 배수, a: 공격 배수, name, boss } })를 얹음 · 다른 종이는 MONfor 그대로
    const M = MONfor(s, q ? q.lv : 1); if (!q || !q.mx) return M;
    const key = (q.lv || 1) + '|' + set2Amt(s) + '|' + JSON.stringify(q.mx), hit = MONQC[key]; if (hit && hit.M === M) return hit.out;
    const C = CB.C, out = Object.assign({}, M);
    for (const k in q.mx) { const x = q.mx[k], m = M[x.b]; if (!m) continue; const hp0 = m.st[0] * C.hpPerStr, a0 = m.st[m.core] * C.atkPerCore[m.core];
      out[k] = Object.assign({}, m, { name: x.name || m.name, hpBase: (m.hpBase + hp0) * (x.h || 1) - hp0, atkBase: (m.atkBase + a0) * (x.a || 1) - a0, boss: !!x.boss, pack: 1 }); }
    MONQC[key] = { M, out }; return out;
  }
  // 70절 3-3: 종이의 Lv의 배수 — 틀 자료 monLv[묶음] = { hp: [Lv1, Lv2, Lv3], atk: { herd · norm · big: [...] } } (72절 D-9 나: 공격은 갈래마다 · 몬스터의 kind) · 보스 종이의 보스(lvFix)는 곱하지 않음. 어림셈도 같은 표를 받음
  const MONLV = {};
  function MONfor(s, lv) {
    const base = MONof(s), L = FRD && FRD.monLv; lv = lv || 1; if (!L || lv <= 1) return base;
    const key = set2Amt(s) + ':' + lv; if (MONLV[key]) return MONLV[key];
    const C = CB.C, M = {}; for (const k in base) { const m = base[k], T = L[m.set || 1]; if (m.lvFix || !T) { M[k] = m; continue; }
      const A = Array.isArray(T.atk) ? T.atk : (T.atk[m.kind || 'norm'] || T.atk.norm || []), h = T.hp[lv - 1] || 1, a = A[lv - 1] || 1, hp0 = m.st[0] * C.hpPerStr, a0 = m.st[m.core] * C.atkPerCore[m.core];
      M[k] = Object.assign({}, m, { hpBase: (m.hpBase + hp0) * h - hp0, atkBase: (m.atkBase + a0) * a - a0 }); }
    return (MONLV[key] = M);
  }
  const chestBase = (s, q) => { const f = q && FRB[q.tid], T = FRD && FRD.chest && f ? FRD.chest[f.set || 1] : null; return T && T[(q.lv || 1) - 1] ? T[(q.lv || 1) - 1] : (s.cfg.quest.chestAmt || 80); };
  const amt2 = (s, c) => (c.k === 'W' || c.k === 'T') && c.amt != null ? Object.assign({}, c, { amt: Math.round(c.amt * set2Amt(s)) }) : Object.assign({}, c);
  function set2Open(s, g) {   // 열-A · 열-C: 그 의뢰인의 첫 보스를 해내면 둘째 두 틀이 게시판에
    s.set2 = s.set2 || {}; if (s.set2[g] != null) return; s.set2[g] = s.week;
    const L = FRD ? FRD.frames.filter(f => f.set === 2 && f.giver === g).map(f => f.name) : [];
    if (L.length) log(s, `${J(BOSS_GIVER[g] || '의뢰인', '이', '가')} 새 일을 맡깁니다: ${L.join(' · ')}`, 'req');   // [임시 글]
  }
  const nqDead = s => BPW(s);   // 기한 = 떠난 때부터 70박자 (한 주)
  const seenOf = s => { s.seen = s.seen || {}; s.seen.mon = s.seen.mon || {}; s.seen.trap = s.seen.trap || {}; return s.seen; };
  function makePaper(s, tid, lv) {   // ③-B 종이: 칸은 틀의 그 레벨 칸을 그대로 (양은 적힌 값)
    const f = FRB[tid], T = QBYID[tid]; if (!f) return null;
    const L = QLV(s), V = qlvOf(s, tid), open = Math.max(1, Math.min(V.lv || 1, (L && L.max) || 3));
    lv = lv || 1 + Math.floor(s.R() * open);   // ③-C: 1 ~ 열린 레벨 가운데 똑같은 확률로 [조정]
    const nodes = f.lv[lv - 1].map(c => f.set === 2 ? amt2(s, c) : Object.assign({}, c));   // 59절 틀-B
    const per = RPL(s);
    return { id: s.nextId++, nw: true, tid, g: 0, lv, nodes, reward: per * lv, name: f.name || (T && T.name), giver: f.giver, side: f.side,
      type: T && T.type >= 0 ? T.type : f.giver, req: [f.work], weeks: 1, posted: s.week, fameS: T && T.fameS, death: T && T.death };
  }
  const paperTaken = (s, tid) => s.board.some(q => q.tid === tid) || (s.pend || []).some(p => p.q.tid === tid && p.boss == null) || s.active.some(x => x.q && x.q.tid === tid && x.nw);
  function boardFill(s) {   // ③-C: 주가 바뀌는 박자에 — 게시판에도 없고 원정 중도 아닌 틀마다 한 장 · 만료 없음
    if (!NWQ(s)) return;
    nqWarnWeekly(s);   // ③-M: 지난 한 주 동안 아무도 못 간 종이
    if (PLON(s) && !tutR(s)) { planFill(s); return; }   /* 106절 1 (V7 · plan,on 1 · 결정 42-217): 튜토리얼이 끝난 뒤의 주 바뀜부터는 편성대로 — 튜토리얼 동안은 아래의 지금 규칙 그대로 */
    for (const f of FRD.frames) { if (f.set === 2 && !(s.set2 && s.set2[f.giver] != null)) continue; if (paperTaken(s, f.id)) continue; const q = makePaper(s, f.id); /* 59절 열-B */ if (q) { markX2(s, q); s.board.push(q); } }
  }
  // ---------- 106절 V7 의뢰 편성 (docs/book-v7/src/improve/01-quest-plan.md · 결정 42-216 ~ 42-219) — 스위치 plan,on [임시 이름] · 0이면 아래의 어느 줄도 타지 않음 ----------
  //   값은 s.cfg.plan이 있으면 그것을, 없으면 balance.csv의 plan 줄을 그대로 읽음(HC의 꼴 · sim_engine.js의 기본값에는 넣지 않음). 사람의 새 게임은 ?v7=1이 c.plan = { on: 1 }만 넣음
  const PLC = s => Object.assign({}, (GD.balance || {}).plan || {}, s.cfg.plan || {});
  const planSlots = s => { const C = PLC(s); return (C.slots != null ? C.slots : 10) + (upg(s, '게시판') ? (C.upSlots != null ? C.upSlots : 0) : 0); };   /* 139절 15 (VN-32 · 42-400): 의뢰 게시판 업그레이드 = 게시판 편성의 전체 칸 +upSlots */
  const PLON = s => !!PLC(s).on && NWQ(s);
  const plQ = q => !!(q && q.nw && q.gq == null && q.rq == null && q.boss == null && q.giver >= 0 && q.giver < 5);   // 편성의 종이 = 틀의 종이(길드 의뢰 · 리퀘스트 · 보스 밖)
  function planOf(s) { const C = PLC(s), n0 = C.start != null ? C.start : 2; if (!s.plan) s.plan = { n: [n0, n0, n0, n0, n0], fee: [null, null, null, null, null] }; return s.plan; }   // 옛 저장에 없으면 처음의 편성으로
  const planCap = (s, t) => { const C = PLC(s); return s.set2 && s.set2[t] != null ? (C.capBoss != null ? C.capBoss : 5) : (C.cap != null ? C.cap : 3); };   // [임시] 한도: 처음 3 · 그 의뢰인의 첫 보스 뒤 5
  function planWhy(s, t, n) {   // 칸 수를 n으로 할 수 있는가 — 까닭의 글은 규칙이 줌 [임시 글]
    if (!PLON(s)) return '의뢰 편성이 꺼져 있습니다'; if (!(t >= 0 && t < 5) || !Number.isInteger(n)) return '없는 유형입니다';
    const C = PLC(s), P = planOf(s), mx = C.typeMax != null ? C.typeMax : 5, sl = planSlots(s), cap = planCap(s, t);
    if (n < 0) return '0칸 아래로는 줄일 수 없습니다';
    if (n <= P.n[t]) return null;   // 줄이는 것은 언제나 됨
    if (n > mx) return `한 유형은 ${mx}칸까지입니다`;
    if (n > cap) return `이 의뢰인은 ${cap}칸까지입니다`;
    if (P.n.reduce((a, b) => a + b, 0) - P.n[t] + n > sl) return `칸이 모자랍니다 (모두 ${sl}칸)`;
    return null;
  }
  function planSet(s, t, n) { const why = planWhy(s, t, n); if (why) return { ok: false, why }; planOf(s).n[t] = n; return { ok: true }; }   // 다음 주 바뀜부터 먹음
  function planFee(s, t, r) { if (!PLON(s)) return { ok: false, why: '의뢰 편성이 꺼져 있습니다' }; if (!(t >= 0 && t < 5)) return { ok: false, why: '없는 유형입니다' }; if (!feeOk(s, r)) return { ok: false, why: feeLock(s, r) || '고를 수 없는 요율입니다' }; planOf(s).fee[t] = r; return { ok: true }; }   // 새로 출발하는 의뢰부터 (출발한 의뢰는 출발 때 요율)
  function planFill(s) {   // 106절 1: 유형마다 「게시판 + 잡힘(s.pend) + 가는 중(s.active)」의 편성 종이를 칸 수에 맞춤 [임시 — 세는 법 · 칸을 줄였을 때]
    const P = planOf(s), open = FRD.frames.filter(f => !(f.set === 2 && !(s.set2 && s.set2[f.giver] != null)));
    const held = q => (s.pend || []).filter(p => p.boss == null && p.q === q).length;
    const nOf = tid => s.board.filter(q => plQ(q) && q.tid === tid).length + (s.pend || []).filter(p => p.boss == null && plQ(p.q) && p.q.tid === tid).length + s.active.filter(x => x.nw && plQ(x.q) && x.q.tid === tid).length;
    for (let t = 0; t < 5; t++) {
      const want = P.n[t], onB = s.board.filter(q => plQ(q) && q.giver === t);
      let have = onB.length + (s.pend || []).filter(p => p.boss == null && plQ(p.q) && p.q.giver === t).length + s.active.filter(x => x.nw && plQ(x.q) && x.q.giver === t).length;
      if (have > want) for (const q of onB.filter(q => !held(q)).sort((a, b) => a.posted - b.posted || a.id - b.id)) { if (have <= want) break; s.board.splice(s.board.indexOf(q), 1); have--; }   // 칸을 줄였을 때: 아무도 잡지 않은 것 가운데 오래 붙은 것부터 뗌
      const fr = open.filter(f => f.giver === t); if (!fr.length) continue;
      while (have < want) {   // 그 유형의 열린 틀 가운데 지금 가장 적게 붙어 있는 틀부터 · 같으면 s.R()로
        const c = fr.map(f => nOf(f.id)), m = Math.min(...c), C = fr.filter((f, i) => c[i] === m), f = C.length > 1 ? C[Math.floor(s.R() * C.length)] : C[0];
        const q = makePaper(s, f.id); if (!q) break; markX2(s, q); s.board.push(q); have++;
      }
    }
  }
  function planView(s) {   // 106절 4: 「의뢰」 장이 읽는 문 하나 — 화면은 셈하지 않음
    if (!PLON(s)) return null; const C = PLC(s), P = planOf(s), sl = planSlots(s), mx = C.typeMax != null ? C.typeMax : 5, L = QLV(s), sum = P.n.reduce((a, b) => a + b, 0);
    const rows = [0, 1, 2, 3, 4].map(t => {
      const fr = FRD.frames.filter(f => f.giver === t && !(f.set === 2 && !(s.set2 && s.set2[f.giver] != null)));
      const avgLv = fr.length ? fr.reduce((a, f) => a + (1 + Math.max(1, Math.min(qlvOf(s, f.id).lv || 1, (L && L.max) || 3))) / 2, 0) / fr.length : 1;
      const fee = P.fee[t] != null ? P.fee[t] : questFee(s, { nw: true, giver: t, g: 0 });
      return { t, name: QTYPE[t], stat: STATS[t], n: P.n[t], cap: Math.min(planCap(s, t), mx), fee, est: Math.round(P.n[t] * RPL(s) * avgLv * fee), upWhy: planWhy(s, t, P.n[t] + 1), dnWhy: planWhy(s, t, P.n[t] - 1) };
    });
    return { rows, sum, slots: sl, feeOpts: feeOptions(s), est: rows.reduce((a, r) => a + r.est, 0), grow: rows.map(r => sum ? r.n / sum : 0) };
  }
  function planGrow(s, a, q, t0) {   // 106절 3: 같은 유형 every번마다 그 유형의 능력 +gain — 편성의 종이 + 길드 의뢰로 붙인 종이(42-219) · 리퀘스트 · 보스는 세지 않음 [임시]
    if (!PLON(s) || q.rq != null || q.boss != null) return; const t = t0 != null ? t0 : q.giver != null ? q.giver : q.req && q.req[0]; if (!(t >= 0 && t < 5)) return;
    const C = PLC(s), ev = C.every || 3, gn = C.gain != null ? C.gain : 1, N = a.plN = a.plN || [0, 0, 0, 0, 0]; N[t]++; if (POT(s) && N[t] >= PC5(s).openRun) potOpen(s, a, t);   /* 178절 라 ② */
    if (N[t] % ev) return; const d = growStat(s, a, t, gn, QTYPE[t], true, `${QTYPE[t]} ${N[t]}번째 — ${STATS[t]} +${gn}`);   /* 108절 2 · 3: 별은 주 능력일 때 · 머리 위 한 줄 */ (a.plUp = a.plUp || []).push({ w: s.week, tick: s.tick, t, n: N[t], d });
    if (!GON(s)) log(s, `${J(a.name, '이', '가')} ${QTYPE[t]} 의뢰를 ${N[t]}번째 해내 ${STATS[t]} +${gn}`, 'grow', { who: [a.name] });   /* 108절: grow,on이면 growStat이 한 줄 */   // [임시 글] · 로비의 한 줄과 카드의 까닭은 2단계에서
  }
  const nqLeft = q => q.nodes.filter(c => !c.done);
  const nqSm = (s, x) => { if (!x) return null; const DB = x.dishBy || null, hd = !!(x.dishSt && x.dishSt.length) || !!DB, inn = x.inn && x.inn.length ? new Set(x.inn) : null; if (!hd && !inn) return null; const ate = new Set(x.ateIds || []), gb = a => a.quirk === 'glutton' ? s.cfg.quirk.glutBuff : 1, iv = (s.cfg.prep || {}).innVal || 0;
    return (a, k) => { let v = 0; if (DB) { const e = DB[a.id]; if (e && e.st.includes(+k)) v += e.val * gb(a); } else if (hd && ate.has(a.id) && x.dishSt.includes(+k)) v += x.dishVal * gb(a); if (inn && inn.has(a.id)) v += iv; return v ? 1 + v / Math.max(1, finalStat(s, a, +k)) : 1; }; };   // 55절 사-G: 여관의 밥 = 다섯 능力치 + prep,innVal   // 밥 = 이번 원정 동안 그 능력치 + (econ.mealMode 1 · 지금 규칙)
  const nqUnits = (s, party, x) => { const sm = nqSm(s, x); return party.map(a => { const u = Object.assign(unitOf(s, a, 0, sm), { aid: a.id }); if (x && x.prep) { const kk = prepGot(x, a.id, 'kit'); if (kk) { x.kitTok = x.kitTok || {}; u.kit = x.kitTok[a.id] = x.kitTok[a.id] || { left: 1, up: kk === 'up', used: 0, again: 0 }; } } return x && x.prep ? prepFx(s, u, 0, prepGot(x, a.id, 'sharpen'), prepGot(x, a.id, 'pad'), prepGot(x, a.id, 'seer')) : u; }).sort((p, q) => (p.row - q.row) || (q.maxHp - p.maxHp)); };
  const nqStat = (s, a, k, x) => { const sm = nqSm(s, x); return (finalStat(s, a, k) + (x && x.qkm && a.quirk === 'coward' && (x.q.type === 2 || x.q.type === 4) ? s.cfg.quirk.cowardStat : 0)) * nqQkStat(s, x, a) * (sm ? sm(a, k) : 1) * (g => g ? 1 + (((s.cfg.prep || {})[g === 'up' ? 'seerUp' : 'seer']) || 0) : 1)(prepGot(x, a.id, 'seer')); };   // 56절 품-F: 점 = 일 칸 · 함정 · 상자를 깎는 몫
  // ③-E 쓰러질 위험 (adv.riskMap [조정]): 나쁜 쪽에서도 30% 넘게 남음 → 2% · 나쁜 쪽에서 0 ~ 30% 남음 → 5 ~ 15% · 나쁜 쪽에서는 쓰러지지만 적힌 양에서는 남음 → 15 ~ 35% · 적힌 양에서도 쓰러짐 → 60%
  function nqRisk(s, eN, eW) {
    const M = s.cfg.adv.riskMap || [0.02, 0.05, 0.15, 0.15, 0.35, 0.6];
    if (eN.down) return M[5];
    if (eW.down) { const l = Math.min(1, eN.low / 0.5); return M[4] - (M[4] - M[3]) * l; }
    if (eW.low < 0.3) return M[2] - (M[2] - M[1]) * (eW.low / 0.3);
    return M[0];
  }
  const nqEstOut = (s, q, eN, eW) => q && q.sure ? { beats: eN.beats, risk: (s.cfg.adv.riskMap || [0.02])[0], eN: Object.assign({}, eN, { down: false }), eW: Object.assign({}, eW, { down: false }), dead: nqDead(s) * (q.weeks || 1) }   // 81절 3-1 ④: 꼭 해내는 종이는 「해냄」
    : q && q.rq != null ? { beats: eN.beats, risk: nqRisk(s, eN, eW), eN, eW, dead: nqDead(s) * (q.weeks || 1) } : { beats: eN.beats, risk: nqRisk(s, eN, eW), eN, eW };   // 81절: 리퀘스트의 어림에는 그 종이의 기한(dead)을 실음 — 다른 종이는 그대로
  function nqEst(s, q, party, mv0) {   // 75절 조-B: mv0 = 첫 칸까지 남은 이동(가는 중이면 그 원정의 x.mv · 칸 안이면 0 · 없으면 quest,moveFirst)   // 이 종이를 이 사람들과 가면 (남은 칸만 · 모르는 몬스터는 기준 양 · 모르는 함정은 셈하지 않음)
    const P = nqUnits(s, party), cells = nqLeft(q), sn = seenOf(s), QM = s.cfg.quest;
    const o = { MON: MONq(s, q), fleeBase: FRD.fleeBase, trapSteps: s.cfg.quest.trapSteps, move: [mv0 != null ? mv0 : (QM.moveFirst || 0), QM.moveNext || 0], plain: FRD.monsters.plain ? 'plain' : null, seenMon: k => !!sn.mon[k], seenTrap: !!sn.trap[q.tid] };
    const eN = CB.estimate(P, cells, o), eW = CB.estimate(P, cells, Object.assign({ worse: true }, o));
    return nqEstOut(s, q, eN, eW);
  }
  // ④-B 원정의 상태 (7-2 · 6-나): 체력과 기한 가운데 더 나쁜 쪽 하나 — ok 순조 · hard 고전(누군가 체력 절반 아래) · tight 빠듯 · crit 위급(30% 아래) · late 늦음
  //   기한: 남은 칸을 떠날 때와 같은 어림셈(nqEst)으로 다시 셈. 「빠듯」 = 어림 박자가 남은 박자의 80% 이상 [조정] · 박자마다 한 번만 셈
  function nqStatus(s, x) {
    if (x._stT === s.tick && x._st) return x._st;
    const party = x.party.map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive && !x.down[a.id]);
    let lo = 1;
    const inF = x.cs && x.cs.k === 'M' && x.cs.st ? x.cs.st.P : null;
    for (const a of party) { const u = inF && inF.find(z => z.id === a.id); const r = u ? u.hp / Math.max(1, u.maxHp) : (a.hpMax ? a.hp / a.hpMax : 1); if (r < lo) lo = r; }
    const left = Math.max(0, x.deadT - s.tick), est = party.length ? stepsToBeats(s, nqEst(s, x.q, party, x.cs ? 0 : (x.mv || 0)).beats) : Infinity;   // 70절 시-E: 남은 기한(박자)과 어림(걸음 → 박자)
    const hp = lo < 0.3 ? 2 : lo < 0.5 ? 1 : 0, tm = est > left ? 2 : est >= left * 0.8 ? 1 : 0;
    const st = !party.length ? 'crit' : Math.max(hp, tm) === 0 ? 'ok' : hp >= tm ? (hp === 2 ? 'crit' : 'hard') : (tm === 2 ? 'late' : 'tight');
    x._stT = s.tick; x._st = { st, lo, est, left };
    return x._st;
  }
  function seniorsFor(s, a, pool, party) {   // 동-A: 애착 80 이상 · 길드에 있음(쉬는 중 포함) · 체력이 adv,restHurt 이상 · 잡아 둔 종이가 없음 · 그 사람보다 레벨이 높음 (높은 레벨부터)
    const A = s.cfg.adv, T = ASTEP()[3];
    return pool.filter(b => b !== a && !party.includes(b) && b.alive && b.state === 'town' && b.sub !== 'prep' && b.attach >= T && b.lv > a.lv && !cPastEnd(s, b, 1) && (maxOf(s, b), b.hp >= b.hpMax * A.restHurt)).sort((x, y) => y.lv - x.lv || x.id - y.id);
  }
  function nqPick(s, a, pool) {   // ③-F 고르기: 종이마다 「갈 수 있는 가장 가벼운 길」 → 값이 가장 큰 종이
    const th = (s.cfg.adv.riskTh || [0.05, 0.15, 0.35])[a.risk], dead = nqDead(s), over = s.cfg.quest.partyMaxOver != null ? s.cfg.quest.partyMaxOver : 1;
    const papers = s.board.filter(q => q.nw && (q.only == null || q.only === a.id) && !cPastEnd(s, a, 1));
    let best = null;
    const RP = s.cfg.adv.relParty || 0;
    let mates = pool.filter(b => b !== a && !cPastEnd(s, b, 1));
    if (RP > 0 && mates.length > 1) mates = mates.map(b => ({ b, k: relOf(s, a.id, b.id) + (s.R() - 0.5) * RP })).sort((x, y) => y.k - x.k).map(x => x.b);
    for (const q of papers) {
      const cap = q.lv + over, party = [a]; let e = nqEst(s, q, party), why = null;
      const good = e => e.risk < th && stepsToBeats(s, e.beats) <= dead;   // 70절 시-E
      for (const m of mates) { if (good(e) || party.length >= cap) break; party.push(m); e = nqEst(s, q, party); }
      let esc = null;
      if (!good(e) && AC(s).escort !== 0) for (const sr of seniorsFor(s, a, pool, party)) { const e2 = nqEst(s, q, party.concat([sr])); if (good(e2)) { party.push(sr); e = e2; esc = sr.id; break; } }   // 60절 동-B: 상한 밖 한 자리 (준비보다 먼저)
      let pr = null;
      if (!good(e) && prepOn(s) && !(q.noPrep && q.noPrep[a.id] === s.week)) {   // 55절 준-A: 「꼭」인 것을 산다고 치면 갈 만한가 (먼저 모두가 다 산다고 친 어림셈으로 거름)
        const all = {}, dA = dishAnyFor(s, q); for (const m of party) all[m.id] = Object.assign({ pots: 1, inn: true, sharpen: true, pad: true, seer: true }, dA ? { dish: { st: dA.stats, val: dA.val } } : {});
        if (good(nqEstWith(s, q, party, all))) { const r = prepOk(s, q, party, a); if (r.ok && good(r.e)) pr = r; } }
      if (!good(e) && !pr) { why = stepsToBeats(s, e.beats) > dead ? 'time' : 'risk'; (q.why = q.why || {})[why] = (q.why[why] || 0) + 1; continue; }
      if (pr) e = pr.e;
      const val = q.reward * (q.x2 ? 2 : 1) * (1 - questFee(s, q)) / party.length - (pr ? pr.cost : 0);   // 준-B
      if (!best || val > best.val + 1e-9 || (Math.abs(val - best.val) < 1e-9 && (q.lv > best.q.lv || (q.lv === best.q.lv && e.beats < best.e.beats)))) best = Object.assign({ q, party: party.slice(), e, val, prep: !!pr }, esc != null ? { escort: esc } : {});
    }
    return best;
  }
  // ③-K 주문 (8-1): 틀과 레벨(열린 레벨까지)을 골라 종이 한 장을 더 냄 — 보상 100 × 레벨을 금고에서 맡아 둠 · 수수료 0 · 한도 econ.gqMax(길드 의뢰와 같이 셈)
  function nqOrderWhy(s, tid, lv) {
    if (!NWQ(s) || !FRB[tid]) return '주문할 수 없는 의뢰입니다';
    const V = qlvOf(s, tid); if (!(lv >= 1 && lv <= (V.lv || 1))) return `Lv${V.lv || 1}까지 주문할 수 있습니다`;
    if ((s.gq || []).length >= gqMax(s)) return `길드 의뢰는 동시에 ${gqMax(s)}건까지입니다`;
    const rw = RPL(s) * lv; if (s.gold < rw) return '금고가 모자랍니다';
    return null;
  }
  function nqOrder(s, tid, lv) {
    const why = nqOrderWhy(s, tid, lv); if (why) return { ok: false, why };
    const rw = RPL(s) * lv, o = { id: s.uidNext++, kind: 'order', tid, lv, m: null, n: 1, got: 0, reward: rw, hold: rw, hot: false, end: s.week + 9999, g: 0, w: s.week };
    s.gold -= rw; (s.gq = s.gq || []).push(o);
    const q = makePaper(s, tid, lv); Object.assign(q, { gq: o.id, gqk: 'order', self: true, fee: 0, x2: false, reward: rw }); s.board.push(q); o.qid = q.id;
    log(s, `${qn(q)} Lv${lv} 의뢰서를 주문했습니다.`, 'gq');   // [임시 글]
    return { ok: true, q };
  }
  // ③-M 경고 카드의 자료: 한 주 동안 본 사람이 모두 넘긴 종이 → s.warn (같은 종이는 한 번만) · 까닭 = risk · time
  function nqWarnWeekly(s) {
    if (!NWQ(s)) return; s.warn = (s.warn || []).filter(w => s.board.some(q => q.id === w.qid));
    for (const q of s.board) { if (!q.nw) continue; const n = q.why ? Object.values(q.why).reduce((t, v) => t + v, 0) : 0;
      if (n > 0 && !q.warned) { q.warned = s.week; s.warn.push({ qid: q.id, tid: q.tid, lv: q.lv, why: Object.keys(q.why).sort((a, b) => q.why[b] - q.why[a])[0], w: s.week }); }
      q.why = null; }
  }
  function nqMeal(s, q, party) {   // 떠나기 전 식사 (지금 launchParty의 그 부분을 옮김 · 규칙 그대로)
    const Q = s.cfg.quest, E = s.cfg.econ; let eaters = 0; const dish = dishFor(s, q), ate = new Set();
    if (dish) for (const m of party) {
      if (s.seatUsed >= seatsOf(s)) break;
      const MC = mealCookOn(s); if (MC && stockOf(s, dish) <= 0) break;
      const full = MC ? menuOf(s, dish).price : Q.reward[dish.g] * E.mealPriceRate, sp = MC ? salePrice(s, dish) : full;
      let price = full, sale = false;
      if (!(m.wallet >= full && s.R() < Math.min(1, E.mealBuyRate[m.spend] * (m.quirk === 'glutton' ? s.cfg.quirk.glutMeal : 1) * (MC ? priceK(s, dish, full) : 1)))) { if (!(sp < full && m.wallet >= sp && s.R() < Math.min(1, E.mealBuyRate[m.spend] * (m.quirk === 'glutton' ? s.cfg.quirk.glutMeal : 1) * priceK(s, dish, sp)))) continue; price = sp; sale = true; }
      s.seatUsed++; facUseAdd(s, 'kitchen'); m.wallet -= price; if (MC) { takeBowl(s, dish); const W = s.soldW = s.soldW || {}; W[dish.name] = (W[dish.name] || 0) + 1; if (sale) { s.month.saleN = (s.month.saleN || 0) + 1; const D = s.month.dishSale = s.month.dishSale || {}; D[dish.name] = (D[dish.name] || 0) + 1; } }
      const inc = (MC ? price : price * E.mealMargin) + (upg(s, '주점') ? (E.upMargin || 1) : 0); s.gold += inc; s.month.meal += inc; eaters++; ate.add(m.id); const md = s.month.dishes = s.month.dishes || {}; md[dish.name] = (md[dish.name] || 0) + 1;
    }
    return { eaters, dish, ate };
  }
  // ---------- 2026-12-01 넘김 글 55절 · 명세 「사는 판단과 여관」 1 ~ 6장: 쓸 돈 → 필요 → 길드에서 → 안 되면 마을(여관)에서 · 주사위 없음 ----------
  //   prep,on 0이면 옛 규칙(nqMeal의 주사위 · 물약 1 ~ 3병). 원정 x.prep = 사람 · 준비물마다 한 줄 · x.inn = 여관에서 먹은 사람
  // ---------- 2026-12-01 넘김 글 56절 · 명세 「시설 셋」: 마을의 세 사람(AG) · 시설(FAC · s.fac) · 준비물의 표(PREP)에 줄 여섯 ----------
  const COIN = 'mat_x022';   // 옛 동전 (보물상자에서만 · 동-A)
  const AG = {   // 2-1 세 사람: 1단계 = 마을에 가게가 섬 · 2단계 = 두 소재를 합쳐 agroup,need개 건넴 → 길드에 시설
    smith: { name: '대장장이', town: 'smith', mats: ['mat_mine_F', 'mat_x015'], mats2: ['mat_x031', 'mat_x025'], fac: 'fac_forge', up3: '이 쇠붙이라면 날을 한 번 더 세울 수 있지.' },   // 5-26 단-B · 단-F [임시 글]
    greta: { name: '그레타', town: 'potion', mats: ['mat_x016', 'mat_slay_F'], mats2: ['mat_x030', 'mat_x023'], fac: 'fac_herb', up3: '귀한 약초구나. 더 진하게 달여 줄게.' },
    mira: { name: '미라', town: 'tent', mats: ['mat_study_F', COIN], mats2: ['mat_x027'], fac: 'fac_seer', up3: '맑은 마석이네요. 더 멀리 보여요.' },
    hans: { name: '한스', town: null, mats: ['mat_hunt_F', 'mat_guard_F'], fac: null } };   // 57절 한-A: 처음부터 1단계 · 2단계 = 장식을 종류마다 둘까지
  const FAC = [{ id: 'fac_forge', name: '정비대', who: 'smith' }, { id: 'fac_herb', name: '약초 시설', who: 'greta' }, { id: 'fac_seer', name: '점술가의 자리', who: 'mira' }];   // 놓-A
  const FAC_BY = Object.fromEntries(FAC.map(f => [f.id, f]));
  const PREP = [   // 3-1 · 4장: kind guard = 몸을 지키는 것 · power = 힘을 올리는 것 / fac · mat = 길드에서 팔 때 · town = 마을 쪽 가게 (always = 처음부터 · null = 없음)
    { id: 'potion', name: '회복 물약', kind: 'guard', fac: 'fac_herb', mat: 'mat_x016', town: 'always' },
    { id: 'kit', name: '구급 주머니', kind: 'guard', fac: 'fac_herb', mat: 'mat_slay_F', town: null, icon: 'icons/item_kit.png' },
    { id: 'mpotion', name: '마력 물약', kind: 'guard', fac: 'fac_herb', mat: 'mat_x016', town: 'potion', icon: 'icons/item_mpotion.png' },
    { id: 'meal', name: '밥', kind: 'power', fac: null, mat: null, town: 'inn' },
    { id: 'sharpen', name: '날 세우기', kind: 'power', fac: 'fac_forge', mat: 'mat_mine_F', town: 'smith', icon: 'icons/item_sharpen.png' },
    { id: 'pad', name: '덧대기', kind: 'power', fac: 'fac_forge', mat: 'mat_x015', town: 'smith', icon: 'icons/item_pad.png' },
    { id: 'seer1', name: '마석점', kind: 'power', fac: 'fac_seer', mat: 'mat_study_F', town: 'tent', icon: 'icons/item_seer1.png' },
    { id: 'seer2', name: '동전점', kind: 'power', fac: 'fac_seer', mat: COIN, town: 'tent', icon: 'icons/item_seer2.png' },
    // 2026-12-03 5-26 윗-A: 윗급 넷 — 3단계인 사람의 시설에서만 · 길드에서만 (town null) · up = 기본의 id (점은 마석점 · 동전점 둘의 윗급)
    { id: 'sharpen_up', name: '윗급 날 세우기', kind: 'power', fac: 'fac_forge', mat: 'mat_x031', town: null, up: 'sharpen', icon: 'icons/item_sharpen.png' },
    { id: 'pad_up', name: '윗급 덧대기', kind: 'power', fac: 'fac_forge', mat: 'mat_x025', town: null, up: 'pad', icon: 'icons/item_pad.png' },
    { id: 'seer_up', name: '윗급 점', kind: 'power', fac: 'fac_seer', mat: 'mat_x027', town: null, up: 'seer1', icon: 'icons/item_seer1.png' },
    { id: 'potion_up', name: '윗급 물약', kind: 'guard', fac: 'fac_herb', mat: 'mat_x030', town: null, up: 'potion' } ];
  const UP_OF = { potion: 'potion_up', sharpen: 'sharpen_up', pad: 'pad_up', seer1: 'seer_up', seer2: 'seer_up' };   // 5-26 고-B: 기본 → 윗급
  const upCat = id => id === 'seer_up' ? 'seer' : (PREP_BY[id] || {}).up || null;   // 윗급의 갈래 (prepGot의 이름)
  const PREP_BY = Object.fromEntries(PREP.map(p => [p.id, p]));
  const PREP_SAY = {   // 말-C: [마을에서 샀을 때 (여관 · 가게), 어디서도 못 샀을 때 (물약은 이쪽)] — ○○ = 모으는 물건
    pricey: ['여관보다 비싸요. 여관에서 먹을게요.', null],   // 밥에만
    nodish: ['맞는 요리가 없네요. 여관에서 먹을게요.', '맞는 요리가 없네요.'],
    soldout: ['다 떨어졌네요. 여관에서 먹을게요.', '다 떨어졌네요.'],   // [임시 글]
    full: ['앉을 자리가 없네요. 여관에서 먹을게요.', '앉을 자리가 없네요.'],   // [임시 글]
    nomat: ['재료가 떨어졌다네요. 마을에서 받고 갈게요.', '재료가 떨어졌다네요.'],   // 56절 4-5 [임시 글]
    saving: [null, '○○ 사려고 모으는 중이에요.'],
    lowpay: [null, '이번 일은 벌이가 적어서요.'],
    thrift: [null, '이번엔 아껴야겠어요.'],
    nomoney: [null, '돈이 없어요.'],
    easy: [null, '이 정도는 그냥 가도 돼요.'],
    rainok: ['오늘의 비는 길하다는군요.', null],
    kitGive: ['이건 들고 가요. 또 다쳐서 오지 말고.', null], kitGot: ['알았어요, 알았다고요.', null], kitno: [null, '그런 건 필요 없어요.'],   // 57절 0-3 구2-E [임시 글]   // 56절 미신-B (책 19)
    seer: ['동쪽이 밝다고 했어요.', '서두르지 말라더군요.', '잃은 것이 돌아온다네요.'] };   // 56절 4-7 점괘 [임시 글 셋 — 사용자가 고름]
  const PREP_ORDER = ['pricey', 'nodish', 'soldout', 'full', 'nomat', 'saving', 'lowpay', 'thrift', 'nomoney', 'easy', 'kitno'];   // 말-A의 차례 (nofac · off는 말하지 않음)
  const GUILD_MISS = ['pricey', 'nodish', 'soldout', 'full', 'nomat'];   // 셈-A: 길드 쪽 까닭 (56절: nomat을 더함)
  const PC = s => s.cfg.prep || {};
  const prepStats = s => s.stats.prep = s.stats.prep || { trips: 0, meal: { guild: 0, inn: 0, none: 0 }, pots: 0, why: {}, gold: { guild: 0, town: 0 }, big: { n: 0, gold: 0 }, pick: { prep: 0, back: 0 } };   // 셈-C
  const prepOn = s => !!PC(s).on && NWQ(s);
  function innPrice(s) {   // 여-A: 인구가 넘은 마지막 문턱의 값
    const P = PC(s), L = P.innPrice || [2], T = P.innPop || [0]; let v = L[0];
    for (let i = 0; i < L.length; i++) if ((s.pop || 0) >= (T[i] != null ? T[i] : Infinity)) v = L[i];
    return v;
  }
  const priceFeel = (s, p, fid) => { const ip = innPrice(s); if (fid) p = feltPrice(s, fid, p); return p < ip ? 'cheap' : p > ip ? 'pricey' : 'fair'; };   // 57절 레-E: 시설을 주면 느끼는 값으로   // 여-B: 화면의 딱지에만
  // ----- 56절 2장: 소재를 건네 단계가 오름 -----
  const agOf = (s, who) => { s.ag = s.ag || {}; return s.ag[who] = s.ag[who] || { n: 0 }; };   // 5-26 단-G: n2(둘째 묶음)가 없으면 0
  const agNeed = s => ((s.cfg.agroup || {}).need) || 12;
  const ag3On = (s, who) => !!((s.cfg.agroup || {}).stage3) && !!(AG[who] && AG[who].mats2 && AG[who].mats2.length);   // 5-26 단-A: 3단계가 있는 사람 (한스 없음 · 39-3)
  const agStage = (s, who) => { const G = AG[who]; if (!G || (G.town && !(s.townUnlock || {})[G.town])) return 0; const A = agOf(s, who); if (A.n < agNeed(s)) return 1; return ag3On(s, who) && (A.n2 || 0) >= agNeed(s) ? 3 : 2; };   // 건-B · 5-26 단-C · 단-E
  function facOf(s, id) {   // s.fac[시설] = { open, own, placed, items: { 품목: { price, on } }, used, monthN }
    s.fac = s.fac || {}; const F = s.fac[id] = s.fac[id] || { open: false, own: false, placed: false, items: {}, used: 0, monthN: 0 };
    for (const p of PREP) if (p.fac === id && !F.items[p.id] && !p.up) F.items[p.id] = { price: innPrice(s) || ((s.cfg.fac || {}).itemPrice || 2), on: true };   // 품-A: 처음 값 = 그때의 마을 가게의 값
    for (const p of PREP) if (p.fac === id && !F.items[p.id] && p.up && FAC_BY[id] && agStage(s, FAC_BY[id].who) >= 3) F.items[p.id] = { price: (innPrice(s) || ((s.cfg.fac || {}).itemPrice || 2)) + ((s.cfg.fac || {}).upAdd != null ? s.cfg.fac.upAdd : 2), on: true, town: false };   // 5-26 윗-A · 윗-B · 윗-F: 3단계가 된 뒤 · 마을 가게 값 + fac,upAdd · 마을 사람에게는 처음 꺼짐
    return F;
  }
  function agGiveWhy(s, who, mat, n) {   // 건-C [임시 글]
    const G = AG[who]; if (!G) return '아직 만나지 못한 사람입니다';
    const st = agStage(s, who); if (st === 0) return '아직 만나지 못한 사람입니다';
    const g2 = ag3On(s, who) && G.mats2.includes(mat);   // 5-26 단-D: 둘째 묶음 소재
    if (!G.mats.includes(mat) && !g2) return '이 사람이 받는 소재가 아닙니다';
    if (g2 && st < 2) return '아직 받지 않습니다';   // [임시 글]
    if (g2 ? st >= 3 : st >= 2) return '더 받지 않습니다';
    if (!(n >= 1) || ((s.mats || {})[mat] || 0) < n) return '창고에 모자랍니다';
    return null;
  }
  function agGive(s, who, mat, n) {   // 건-C · 건-D → { ok, why, n, stage, up } (값을 받지 않음 · 문턱을 넘는 몫은 건네지 않음)
    n = Math.floor(n || 1); const why = agGiveWhy(s, who, mat, n); if (why) return { ok: false, why };
    const A = agOf(s, who), g2 = !AG[who].mats.includes(mat), k = Math.min(n, agNeed(s) - (g2 ? (A.n2 || 0) : A.n)), st0 = agStage(s, who);   // 5-26 단-C: 둘째 묶음은 n2에
    s.mats[mat] -= k; if (g2) A.n2 = (A.n2 || 0) + k; else A.n += k; const st = agStage(s, who), up = st > st0;
    if (up && st === 3) { const G = AG[who]; facOf(s, G.fac); log(s, `${G.name}: ${G.up3}`, 'unlock'); s.agUp = { who, stage: 3, week: s.week }; }   // 5-26 단-F: 윗급이 생김 [임시 글]
    else if (up && !AG[who].fac) log(s, '한스가 장식을 하나씩 더 만들어 주겠다고 합니다.', 'unlock');   // 57절 한-E [임시 글]
    else if (up) { const G = AG[who], F = facOf(s, G.fac); F.open = true; log(s, `${J(G.name, '이', '가')} 길드에 ${J(FAC_BY[G.fac].name, '을', '를')} 놓아 주겠다고 합니다.`, 'unlock'); }   // 건-D [임시 글]
    return { ok: true, n: k, stage: st, up };
  }
  function agInfo(s, who) {   // 건-E
    const G = AG[who]; if (!G) return null; const A = agOf(s, who);
    const st = agStage(s, who), two = st >= 2 && ag3On(s, who), L = two ? G.mats2 : G.mats;   // 5-26 단-D: 지금 건넬 수 있는 쪽 (2단계부터 둘째 묶음)
    return { stage: st, n: two ? (A.n2 || 0) : A.n, need: agNeed(s), mats: L.map(id => ({ id, have: (s.mats || {})[id] || 0 })), fac: G.fac, group: two ? 2 : 1, n1: A.n, n2: A.n2 || 0, max: ag3On(s, who) ? 3 : 2 };
  }
  // ----- 56절 3장: 시설을 로비에 놓기 (DECO의 kind 'fac' · 2 × 2) -----
  const facPrice = (s, id) => { const F = facOf(s, id); if (F.own) return 0; const L = (s.cfg.fac || {}).price || [250, 350, 450], k = FAC.filter(f => facOf(s, f.id).own).length; return L[Math.min(L.length - 1, k)]; };   // 놓-D: 산 시설의 가짓수째의 값
  function facWhy(s, id) {   // 놓-G [임시 글]
    if (!FAC_BY[id]) return '없는 시설입니다'; const F = facOf(s, id);
    if (!F.open) return '아직 열리지 않았습니다';
    if (F.placed) return '이미 놓여 있습니다';
    const p = facPrice(s, id); if (s.gold < p) return `금고가 모자랍니다 (${p}G)`;
    return null;
  }
  function facSet(s, fid, pid, o) {   // 품-A: 값(1 ~ 9G의 정수) · 켜고 끔
    const F = facOf(s, fid), it = F.items[pid]; if (!it) return false; o = o || {};
    if (o.price != null) it.price = Math.max(1, Math.min(9, Math.round(o.price)));
    if (o.on != null) it.on = !!o.on; if (o.town != null) it.town = !!o.town; return true;   // 66절 고-F: 마을 사람에게 팔기
  }
  // ---------- 2026-12-01 넘김 글 57절 · 명세 「쓰면 조금씩 오름」: 시설의 레벨 · 품삯 · 몸에 남는 몫 · 옆 시설을 돕는 장식과 짝 ----------
  const facUsed = (s, fid) => fid === 'kitchen' ? (s.kitUsed || 0) : ((s.fac && s.fac[fid]) ? (s.fac[fid].used || 0) : 0);   // 레-A: 쌓인 손님 (식당 = s.kitUsed)
  function facLv(s, fid) { const L = (s.cfg.fac || {}).lvNeed || [30, 60], u = facUsed(s, fid); let lv = 1; for (const n of L) if (u >= n) lv++; return lv; }   // 레-B: 손님 수에서 바로 셈
  const facName = fid => fid === 'kitchen' ? '식당' : (FAC_BY[fid] || {}).name || fid;
  const feltPrice = (s, fid, p, a) => { let v = Math.max(1, p - (facLv(s, fid) - 1)); if (a && AC(s).regularOff && attachStep(a) >= 2) v = Math.max(1, v - AC(s).regularOff); return v; };   // 레-D: 모험가가 느끼는 값 · 60절 칸-D: 단골(애착 40)은 attach,regularOff만큼 더 (1G 아래로는 안 내려감 · 지갑에서 나가는 값은 그대로)
  function facUseAdd(s, fid) {   // 레-A · 레-C: 손님 한 명 → 문턱을 넘으면 기록과 s.facUp
    const lv0 = facLv(s, fid); if (fid === 'kitchen') s.kitUsed = (s.kitUsed || 0) + 1; else { const F = facOf(s, fid); F.used = (F.used || 0) + 1; F.monthN = (F.monthN || 0) + 1; }
    const lv = facLv(s, fid); if (lv > lv0) { log(s, `${J(facName(fid), '이', '가')} Lv ${lv}${ENH_J[lv] || '이'} 되었습니다. 이제 1G 더 받아도 됩니다.`, 'unlock'); s.facUp = { fac: fid, lv, week: s.week }; }   // [임시 글]
  }
  function facWages(s) {   // 2장 품삯: 달 끝 · 그 달에 하루라도 놓여 있던 시설 셋 (삯-A ~ 삯-D)
    const W = (s.cfg.fac || {}).wage || [10, 15, 20], L = [];
    for (const f of FAC) { const F = s.fac && s.fac[f.id]; if (!F) continue; if (F.monthPlaced || F.placed) { const lv = facLv(s, f.id), g = W[Math.min(W.length - 1, lv - 1)] || 0; if (g) L.push({ fac: f.id, lv, g }); } F.monthPlaced = !!F.placed; }
    if (!L.length) return; const tot = L.reduce((t, x) => t + x.g, 0);
    s.gold -= tot; s.month.wage = (s.month.wage || 0) - tot; s.month.wages = L;
    log(s, `품삯: ${L.map(x => `${facName(x.fac)} ${x.g}G`).join(' · ')}`, 'guild');   // [임시 글]
  }
  // 3장 몸에 남는 몫 (길드의 시설에서 산 것만 · fac,keepN번마다)
  const KEEP_SRC = { meal: 'kitchen', sharpen: 'fac_forge', pad: 'fac_forge', seer1: 'fac_seer', seer2: 'fac_seer', potion: 'fac_herb', mpotion: 'fac_herb', kit: 'fac_herb' };
  const KEEP_STAT = { sharpen: 0, pad: 1, seer1: 2, seer2: 3 };
  function keepAdd(s, a, cat, n, dish) {
    const FC = s.cfg.fac || {}, N = FC.keepN || 10, U = a.useN = a.useN || {}, st = s.stats.keep = s.stats.keep || { n: 0, stat: [0, 0, 0, 0, 0], hp: 0, mp: 0, attach: 0 };
    for (let i = 0; i < (n || 1); i++) {
      U[cat] = (U[cat] || 0) + 1; if (U[cat] % N !== 0) continue;
      let what = null, v = 0, txt = '';
      if (cat === 'meal' && dish && dish.stats && dish.stats.length) { const k = dish.stats[(U[cat] / N - 1) % dish.stats.length]; v = growStat(s, a, k, 1, facName(KEEP_SRC[cat]), true); what = k; st.stat[k] += v; txt = `${J(STATS[k], '이', '가')} +1`; }   /* 108절 2: 시설 — 주 능력이면 별 [임시] */   // 몸-C: 둘이면 번갈아
      else if (KEEP_STAT[cat] != null) { const k = KEEP_STAT[cat]; v = growStat(s, a, k, 1, facName(KEEP_SRC[cat]), true); what = k; st.stat[k] += v; txt = `${J(STATS[k], '이', '가')} +1`; }
      else if (cat === 'potion') { v = FC.keepHp || 0; a.keepHp = (a.keepHp || 0) + v; what = 'hp'; st.hp += v; txt = `최대 체력이 +${v}`; }
      else if (cat === 'mpotion') { v = FC.keepMp || 0; a.keepMp = (a.keepMp || 0) + v; what = 'mp'; st.mp += v; txt = `최대 마력이 +${v}`; }
      else if (cat === 'kit') { v = 1; a.attach = Math.min(100, a.attach + 1); what = 'attach'; st.attach += 1; txt = '애착이 +1'; }
      if (!what && what !== 0) continue; st.n++;
      { const K = a.keepS = a.keepS || { stat: [0, 0, 0, 0, 0], hp: 0, mp: 0, attach: 0 }; if (typeof what === 'number') K.stat[what] += v; else K[what] += v; }   // 사람마다의 합 (확-4)
      if (a.state !== 'quest') maxOf(s, a);
      const src = facName(KEEP_SRC[cat]); log(s, `${a.name}의 ${txt} 올랐습니다. (${J(src, '을', '를')} ${N === 10 ? '열' : N === 20 ? '스무' : N} 번 씀)`, 'grow', { who: [a.name] });   // 몸-F [임시 글]
      const Q = s.keepUp = s.keepUp || []; Q.push({ id: a.id, what, v, w: s.week }); if (Q.length > 20) Q.shift();
      if (!a.keepCareer) { a.keepCareer = true; (a.career = a.career || []).push({ week: s.week, text: `길드의 ${src}에서 쓴 것이 몸에 남음` }); }
    }
  }
  // 4장 한스 (AG.hans) · 5장 옆 · 짝
  const FORM = { benchFlower: { name: '꽃그늘 벤치', from: 'bench', with: 'plant', risk: 0 }, lockerChamp: { name: '우승자의 사물함', from: 'locker', with: 'trophy', risk: 2 }, plantLaurel: { name: '월계수 화분', from: 'plant', with: 'trophy', risk: 1 } };
  function nearOf(s, it) {   // 옆-A: 차지한 칸과 변이 닿은 칸을 차지한 다른 물건 (벽의 것은 옆이 없음)
    if (typeof it === 'number') it = s.place.items.find(x => x.uid === it); if (!it || it.wall) return [];
    const own = new Set(cellsOf(it.id, it)), nb = new Set();
    for (const c of own) { const [x, y] = c.split(',').map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (x + dx) + ',' + (y + dy); if (!own.has(k)) nb.add(k); } }
    return s.place.items.filter(o => o !== it && !o.wall && cellsOf(o.id, o).some(c => nb.has(c)));
  }
  function decoForm(s, it) {   // 짝-A: 자리에서 셈 (저장하지 않음)
    if (typeof it === 'number') it = s.place.items.find(x => x.uid === it); if (!it) return null;
    for (const f in FORM) { const F = FORM[f]; if (it.id === F.from && nearOf(s, it).some(o => o.id === F.with)) return f; }
    return null;
  }
  function pairsSync(s) {   // 짝-B: 처음 그 짝이 되면 적고 기록
    s.pairs = s.pairs || {};
    for (const it of s.place.items) { const f = decoForm(s, it); if (f && s.pairs[f] == null) { s.pairs[f] = s.week; log(s, `${J(DECO_BY[it.id].name, '이', '가')} ${FORM[f].name}${J(FORM[f].name, '이', '가').slice(FORM[f].name.length)} 되었습니다!`, 'unlock'); } }   // [임시 글]
  }
  function lockerFree(s, fid) {   // 5-2 사물함: 옆 시설이 몇 번에 한 번 소재를 안 쓰는가 (0 = 없음 · 여럿이면 가장 센 것 하나)
    const it = s.place.items.find(x => x.id === fid); if (!it) return 0; const DV = s.cfg.deco || {}; let best = 0;
    for (const o of nearOf(s, it)) if (o.id === 'locker') { const v = decoForm(s, o) === 'lockerChamp' ? (DV.pairFree || 0) : (DV.nearFree || 0); if (v > 0 && (!best || v < best)) best = v; }
    return best;
  }
  function benchSeat(s, t) {   // 5-2 벤치: 옆 테이블 세트의 자리 + (여럿이면 가장 큰 것 하나)
    const DV = s.cfg.deco || {}; let b = 0;
    for (const o of nearOf(s, t)) if (o.id === 'bench') b = Math.max(b, decoForm(s, o) === 'benchFlower' ? (DV.pairSeat || 0) : (DV.nearSeat || 0));
    return b;
  }
  function decoFx(s, d, o) {   // 그 장식이 옆의 o를 돕는 글 [임시 글]
    const f = decoForm(s, d), DV = s.cfg.deco || {}, isFac = !!FAC_BY[o.id];
    if (d.id === 'locker' && isFac) return `${f === 'lockerChamp' ? (DV.pairFree || 4) : (DV.nearFree || 5)}번에 한 번 소재를 쓰지 않음`;
    if (d.id === 'bench' && o.id === 'table') return `자리 +${f === 'benchFlower' ? (DV.pairSeat || 2) : (DV.nearSeat || 1)}`;
    if (d.id === 'plant' && (isFac || o.id === 'table')) return '마을 손님이 들어오면 한 명 더 옵니다';
    return null;
  }
  function decoNear(s, uid) { const d = s.place.items.find(x => x.uid === uid); if (!d) return []; return nearOf(s, d).map(o => ({ uid: o.uid, id: o.id, fx: decoFx(s, d, o) })).filter(x => x.fx); }   // 옆-C
  function facHelp(s, tg) {   // 옆-C: 그 시설(id) 또는 테이블(uid)이 받는 도움
    const it = typeof tg === 'number' ? s.place.items.find(x => x.uid === tg) : s.place.items.find(x => x.id === tg); if (!it) return [];
    return nearOf(s, it).map(d => ({ uid: d.uid, id: d.id, form: decoForm(s, d), fx: decoFx(s, d, it) })).filter(x => x.fx);
  }
  function pairLikes(s) {   // 짝-D: 바뀐 장식에 닿은 시설(테이블은 'kitchen') → 좋아하는 성향들
    const L = {};
    for (const d of s.place.items) { const f = decoForm(s, d); if (!f) continue; for (const o of nearOf(s, d)) { const k = o.id === 'table' ? 'kitchen' : FAC_BY[o.id] ? o.id : null; if (k) (L[k] = L[k] || new Set()).add(FORM[f].risk); } }
    return L;
  }
  function pairLikeAdd(s, a, item) {   // 짝-E: 다섯 번 살 때마다 애착 +1 · 경력에 처음 한 번
    const DV = s.cfg.deco || {}, N = DV.pairAttachN || 5; a.pairN = (a.pairN || 0) + 1;
    if (a.pairN % N === 0) a.attach = Math.min(100, a.attach + 1);
    if (!a.pairCareer) { const k = item === 'meal' ? 'kitchen' : PREP_BY[item].fac, it = s.place.items.find(x => k === 'kitchen' ? x.id === 'table' : x.id === k), d = it && nearOf(s, it).find(o => decoForm(s, o)); if (d) { a.pairCareer = true; (a.career = a.career || []).push({ week: s.week, text: `${FORM[decoForm(s, d)].name}의 단골` }); } }   // [임시 글]
  }
  const prepShare = (s, q, n) => q.reward * (q.x2 ? 2 : 1) * (1 - questFee(s, q)) / Math.max(1, n);   // 받을 몫 = nqPick의 val과 같은 식
  function prepBudget(s, a, q, n, big, free) {   // 돈-A ~ 돈-D → 정수 (free: 모으는 중이 아니었다고 치고 · 사-D의 셈에만)
    const P = PC(s), sp = a.spend != null ? a.spend : 1, R = (free || !wishOf(s, a)) ? (P.rateFree || [0.5, 0.7, 0.9]) : (P.rate || [0.3, 0.5, 0.7]);
    let b = Math.floor(prepShare(s, q, n) * (R[sp] || 0) + 1e-9);
    if (big) b += Math.floor((a.wallet || 0) * ((P.bigRate || [0.1, 0.2, 0.4])[sp] || 0) + 1e-9);
    return Math.max(0, Math.min(b, Math.floor((a.wallet || 0) + 1e-9)));
  }
  function nqEstWith(s, q, party, add) {   // 필-A: 사람마다 얹을 것 { [id]: { pots, dish: { st, val }, inn, sharpen, pad, seer } } — 비면 nqEst와 같음
    if (!add || !Object.keys(add).length) return nqEst(s, q, party);
    const P0 = PC(s), gb = a => a.quirk === 'glutton' ? s.cfg.quirk.glutBuff : 1, iv = P0.innVal || 0;
    const sm = (a, k) => { const d = add[a.id]; if (!d) return 1; let v = 0; if (d.dish && d.dish.st.includes(+k)) v += d.dish.val * gb(a); if (d.inn) v += iv; return v ? 1 + v / Math.max(1, finalStat(s, a, +k)) : 1; };
    const P = party.map(a => { const u = Object.assign(unitOf(s, a, 0, sm), { aid: a.id }), d = add[a.id]; if (d) prepFx(s, u, d.pots || 0, d.sharpen, d.pad, d.seer, d.pots2 || 0); return u; }).sort((p, r) => (p.row - r.row) || (r.maxHp - p.maxHp));
    const cells = nqLeft(q), sn = seenOf(s), o = { MON: MONq(s, q), fleeBase: FRD.fleeBase, trapSteps: s.cfg.quest.trapSteps, move: [s.cfg.quest.moveFirst || 0, s.cfg.quest.moveNext || 0], plain: FRD.monsters.plain ? 'plain' : null, seenMon: k => !!sn.mon[k], seenTrap: !!sn.trap[q.tid] };
    const eN = CB.estimate(P, cells, o), eW = CB.estimate(P, cells, Object.assign({ worse: true }, o));
    return nqEstOut(s, q, eN, eW);
  }
  // ---------- 살리기 규-3 (6-1 · [임시 이름]): 가망의 셈 handEst(s, aid, add) — 부른다고 판이 달라지지 않음 ----------
  //   add = 아직 주지 않은 점수를 얹어 보는 다섯 칸 [힘, 민첩, 지력, 정신, 기교] (없으면 지금 몸). 그 사람의 복사본에만 얹음(진짜 a는 건드리지 않음)
  //   돌려줌: 열린 리퀘스트(사람을 보내는 것 · open · queued)와 게시판의 새 의뢰서마다 { id, name, kind: 'fight' | 'work', win, low, beats, dead, great }
  //     win = hand,estRuns판 가운데 쓰러지지 않고 기한 안에 해낸 몫 · low = 가장 지친 사람의 남는 체력(판의 평균) · beats = 걸리는 박자(판의 평균) · dead = 기한(박자) · great = 규-4 뒤(지금 null)
  //   여럿이 가야 하는 리퀘스트는 모자란 자리를 길드에 있는 사람 가운데 주 능력이 높은 차례로 채워 셈 [임시]. 게임의 주사위(s.R)를 쓰지 않음 — 씨앗은 어림셈의 estSeed
  //   지금의 nqEst · nqEstWith는 건드리지 않음(봇의 고름 · 기준이 그대로)
  function nqUnk(s, q) {   // 규-3-1 ④ (결정 42-177): 의뢰서 q(리퀘스트는 reqQuestNw(s, r, true))의 남은 칸에 길드가 만난 적 없는 몬스터가 있나 — 어림은 그 칸을 기준 몬스터로 셈(combat.js estRun의 unknown과 같은 조건) · 읽기만(s.seen을 만들거나 고치지 않음)
    if (!q || !FRD.monsters.plain) return false; const sn = s.seen || {};
    return nqLeft(q).some(c => c.k === 'M' && !(sn.mon && sn.mon[c.mon]));
  }
  function handEst(s, aid, add) {
    const a0 = s.advs.find(x => x.id === aid); if (!a0 || !CB || !CB.estimateRuns) return [];
    const a = Array.isArray(add) && add.some(v => v) ? Object.assign({}, a0, { stats: a0.stats.map((v, i) => v + (+add[i] || 0)) }) : a0;
    const N = Math.max(1, Math.round(HC(s).estRuns || 10)), sn = s.seen || {}, QM = s.cfg.quest, out = [];   // s.seen은 읽기만(seenOf는 없으면 만들므로 쓰지 않음)
    const one = (q, party, id, name, dead) => {
      const P = nqUnits(s, party.map(b => Object.assign({}, b))), cells = nqLeft(q);   // 사람마다 얕은 복사본으로 — unitOf가 체력의 맞춤(hpSync) · 강화 몫(enhSync)을 그 사람에게 적으므로 진짜 모험가는 건드리지 않게
      const o = { MON: MONq(s, q), fleeBase: FRD.fleeBase, trapSteps: QM.trapSteps, move: [QM.moveFirst || 0, QM.moveNext || 0], plain: FRD.monsters.plain ? 'plain' : null, seenMon: k => !!(sn.mon && sn.mon[k]), seenTrap: !!(sn.trap && sn.trap[q.tid]) };
      const sd = a !== a0 ? CB.estSeed(nqUnits(s, party.map(b => Object.assign({}, b === a ? a0 : b))), cells, o) : null;   // 규-3-1 ①: 얹기 전의 몸으로 만든 씨앗을 얹은 뒤에도 — 앞뒤가 같은 주사위
      const runs = CB.estimateRuns(P, cells, o, N, sd), ok = r => !r.down && stepsToBeats(s, r.beats) <= dead, win = runs.filter(ok).length / runs.length;
      const left = P.map((u, k) => runs.reduce((t, r) => t + r.left[k], 0) / runs.length), beats = stepsToBeats(s, runs.reduce((t, r) => t + r.beats, 0) / runs.length);
      const nHp = runs.filter(r => r.down).length, nLate = runs.filter(r => !r.down && stepsToBeats(s, r.beats) > dead).length;   // 규-3-1 ③: 못 해낸 까닭 — 쓰러짐 · 물러남(hp) / 기한을 넘김(late) 가운데 많은 쪽(같으면 hp)
      const unk = nqUnk(s, q);   // 규-3-1 ② · ④
      out.push({ id, name, kind: q.nodes.some(c => c.k === 'M') ? 'fight' : 'work', win: Math.round(win * 1000) / 1000, low: Math.min(...left), beats, dead, great: null, unk, why: nHp + nLate === 0 ? null : nHp >= nLate ? 'hp' : 'late' });
    };
    for (const q of s.board) if (q.nw && q.boss == null && (q.only == null || q.only === aid)) one(q, [a], q.id, q.name, nqDead(s));
    const town = s.advs.filter(b => b.alive && b.id !== aid && b.state === 'town').sort((x, y) => finalStat(s, y, y.core) - finalStat(s, x, x.core) || x.id - y.id);
    for (const r of reqOf(s).open) { const d = NQ_BY[r.key]; if (!d || !reqNominated(d) || (r.state !== 'open' && r.state !== 'queued')) continue;
      const need = reqPR(r, d)[0] || 1, party = [a].concat(town.slice(0, Math.max(0, need - 1))), q = reqQuestNw(s, r, true);
      if (q.nodes.length) one(q, party, r.id, reqName(s, r), nqDead(s) * (q.weeks || 1)); }
    return out;
  }
  function prepFx(s, u, pots, sharpen, pad, seer, pots2) {   // 4-1 품-F: 원정의 효과를 전투 단위에 얹음 (어림셈과 진짜 원정이 같은 식) · 5-26 윗-C: 'up'이면 윗급의 값만 (곱하지 않음)
    const P = PC(s); if (pots) u.pots += pots; if (pots2) { u.pots2 = (u.pots2 || 0) + pots2; u.potUp = P.potionUp || 1; }
    if (sharpen) u.atk *= 1 + ((sharpen === 'up' ? P.sharpenUp : P.sharpen) || 0);
    if (pad) u.dmgTaken = (u.dmgTaken || 1) * (1 - ((pad === 'up' ? P.padUp : P.pad) || 0));
    if (seer && u.stat) { const k = (seer === 'up' ? P.seerUp : P.seer) || 0; u.stat = u.stat.map(v => v * (1 + k)); }
    return u;
  }
  const prepGot = (x, aid, it) => { if (!x || !x.prep) return false; let r = false;   // 그 원정에서 그 사람이 산 것 · 5-26: 윗급이면 'up'
    for (const l of x.prep) { if (l.id !== aid || !(l.n > 0)) continue; if (upCat(l.item) === it) return 'up'; if (l.item === it || (it === 'seer' && (l.item === 'seer1' || l.item === 'seer2'))) r = true; }
    return r; };
  const prepGood = (s, a, e) => e.risk < (s.cfg.adv.riskTh || [0.05, 0.15, 0.35])[a.risk] && stepsToBeats(s, e.beats) <= (e.dead || nqDead(s));   /* 81절: 리퀘스트는 그 종이의 기한(2주짜리 = 두 주) */   /* 70절 시-E */   // 필-B: 그 사람 자신의 기준
  const prepBetter = (s, e0, e1) => { const P = PC(s), lo = e => e.eW && e.eW.low != null ? e.eW.low : 0; return e0.beats - e1.beats > (P.needBeats != null ? P.needBeats : 1) || e1.risk < e0.risk - 1e-9 || lo(e1) - lo(e0) > (P.needHp != null ? P.needHp : 0.05); };   // 필-D
  const prepLv = (s, a, e0, e1) => !prepBetter(s, e0, e1) ? 0 : prepGood(s, a, e0) ? 1 : 2;   // 필-C: 0 필요 없다 · 1 있으면 좋다 · 2 꼭
  const NEED_NAME = ['none', 'nice', 'must'];
  function dishAnyFor(s, q) { let best = null, bs = -1; for (const d of DISH) { if (!s.dishes[d.name] || d.g > q.g) continue; const sc = d.stats.filter(k => q.req.includes(k)).length * 1000 + d.g * 10 + d.pct * 100; if (sc > bs) { bs = sc; best = d; } } return best; }   // 그릇과 상관없이 맞는 요리 (soldout과 nodish를 가름)
  const townOk = (s, D) => D.town === 'always' || D.town === 'inn' || (!!D.town && !!(s.townUnlock || {})[D.town]);   // 품-E
  const townPrice = (s, id) => id === 'potion' ? CB.C.potionPrice[0] : innPrice(s);
  const facPlaced = (s, fid) => !!(s.fac && s.fac[fid] && s.fac[fid].placed);
  //   prepRun: 사람마다 3-2 · 4-5의 차례를 돎. dry = 산다고 치기만(돈 · 그릇 · 자리 · 소재를 건드리지 않음 · 「꼭」인 것만 — 준-A · 준-D)
  function prepRun(s, q, party, big, dry) {
    const C = CB.C, P = PC(s), K = P.easyK != null ? P.easyK : 1, MC = mealCookOn(s), E = s.cfg.econ, Q = s.cfg.quest;
    const cells = nqLeft(q), sn = seenOf(s), fight = cells.some(c => c.k === 'M'), work = cells.some(c => c.k === 'W' || (c.k === 'T' && sn.trap[q.tid]));
    const dish = dishFor(s, q), dishAny = dish || dishAnyFor(s, q), ip = innPrice(s);
    let seats = seatsOf(s) - (s.seatUsed || 0), stock = dish && MC ? stockOf(s, dish) : Infinity;
    const mo = MO(s); if (mo) potMig(s); const MSIM = mo ? Object.assign({}, s.mats) : null, PSIM = mo ? Object.assign({}, s.pot || {}) : null, stk = d => potStock(s, d, MSIM, PSIM), PK = {}, PEST = {};   // 5-25 식-A: 사람마다 계단을 고름 (MSIM · PSIM = 이 셈 안의 창고 · 세트 사본 · PK = 산 것 · PEST = 필요를 셀 때의 것)
    const cands = () => mo ? mealCands(s, q, stk) : [], basicC = () => cands().find(c => c.tier === 1) || null;
    const pickM = (m, left, wal) => { if (seats <= 0) return null;   // 결정 40-5 (5-25 덧붙임) · 40-6 (5-27): 살 수 있는 가장 아래 계단에서 시작해, 지금 고른 것을 얹은 어림이 그 사람의 기준(prepGood)에 못 미치고 윗 계단이 「낫다」일 때만 바꿈
      const ok = cands().filter(c => { const pz = candPrice(s, c); return feltPrice(s, 'kitchen', pz, m) <= left * K && (m.wallet || 0) - wal >= pz; }).sort((a, b) => a.tier - b.tier); if (!ok.length) return null;
      let cur = ok[0]; for (const c of ok.slice(1)) if (c.tier > cur.tier) { const eA = nqEstWith(s, q, party, withEff(m, { dish: { st: cur.st, val: cur.val }, inn: false })); if (!prepGood(s, m, eA) && prepBetter(s, eA, nqEstWith(s, q, party, withEff(m, { dish: { st: c.st, val: c.val }, inn: false })))) cur = c; }
      return cur; };
    const matL = {}, matHave = id => matL[id] != null ? matL[id] : ((s.mats || {})[id] || 0);
    const add = {}, lines = [], spent = {}, inn = [], ate = new Set(), LEFT = {}, WAL = {}; let gp = 0, gfull = 0;
    if (dish) { gfull = MC ? menuOf(s, dish).price : Q.reward[dish.g] * E.mealPriceRate; gp = MC ? salePrice(s, dish) : gfull; }
    const rows = {}; for (const u of nqUnits(s, party)) rows[u.aid] = u.row;
    const likes = pairLikes(s), likeUp = (m, id) => { const k = id === 'meal' ? 'kitchen' : (PREP_BY[id] || {}).fac, L = k && likes[k]; return !!(L && L.has(m.risk)); };   // 57절 짝-D
    const pHalf = {}, pFree = {}, planUse = (D, id) => {   // 57절 0-2 · 5-2: 두 번에 소재 1개 · 사물함이 붙으면 그 차례를 가끔 건너뜀 (산다고 칠 때도 같은 셈)
      const F = s.fac[D.fac], uses = (s.cfg.fac || {}).matUses || 1, h = ((F.half || {})[id] || 0) + (pHalf[id] || 0); pHalf[id] = (pHalf[id] || 0) + 1; if (h % uses !== 0) return;
      const c = (F.freeN || 0) + (pFree[D.fac] || 0) + 1; pFree[D.fac] = (pFree[D.fac] || 0) + 1; const fr = lockerFree(s, D.fac); if (fr && c % fr === 0) return; matL[D.mat] = matHave(D.mat) - 1; };
    const seerId = () => ['seer1', 'seer2'].find(id => { const F = s.fac && s.fac.fac_seer; return F && F.placed && (F.items[id] || {}).on && matHave(PREP_BY[id].mat) >= 1; }) || 'seer1';   // 품-D: 켜져 있고 재료가 있는 것 가운데 표의 차례로
    const avail = id => id === 'meal' || id === 'potion' || facPlaced(s, PREP_BY[id].fac) || townOk(s, PREP_BY[id]);   // 길드도 마을도 없는 품목은 셈하지 않음 (줄도 남기지 않음)
    const effOf = (m, id, where) => id === 'potion_up' ? { pots2: ((add[m.id] || {}).pots2 || 0) + 1 } : id === 'sharpen_up' ? { sharpen: 'up' } : id === 'pad_up' ? { pad: 'up' } : id === 'seer_up' ? { seer: 'up' } : id === 'potion' ? { pots: ((add[m.id] || {}).pots || 0) + 1 } : id === 'meal' && mo ? (where === 'town' ? { inn: true } : (c => c ? { dish: { st: c.st, val: c.val } } : { inn: true })(where === 'guild' ? PK[m.id] : PEST[m.id])) : id === 'meal' ? (where === 'town' || (!where && !dishAny) ? { inn: true } : { dish: { st: (dish || dishAny).stats, val: (dish || dishAny).val } }) : id === 'sharpen' ? { sharpen: true } : id === 'pad' ? { pad: true } : id.startsWith('seer') ? { seer: true } : {};
    const withEff = (m, eff) => { const a1 = Object.assign({}, add); a1[m.id] = Object.assign({}, add[m.id] || {}, eff); return a1; };
    let e0 = nqEstWith(s, q, party, add);
    for (const m of party) {
      const n = party.length, sp = m.spend != null ? m.spend : 1, budget = prepBudget(s, m, q, n, big), cap = C.potionCarry[sp] || 0, omen = m.quirk === 'omen' && m.omenGo === s.week;
      let left = budget, wal = 0; spent[m.id] = 0; const L = {};   // left = 남은 쓸 돈(느끼는 값으로 빠짐) · wal = 지갑에서 나간 실제 값
      const line = id => L[id] = L[id] || { id: m.id, item: id, where: null, n: 0, price: 0, need: 'none', why: null };
      const whyNo = p => {   // 사-D: 어디서도 못 삼
        if ((m.wallet || 0) - wal < p) return 'nomoney';
        if (wishOf(s, m) && prepBudget(s, m, q, n, big, true) - spent[m.id] >= p / K) return 'saving';
        if (sp === 0) { const P1 = Object.assign({}, m, { spend: 1 }); if (prepBudget(s, P1, q, n, big) - spent[m.id] >= p / K) return 'thrift'; }
        return 'lowpay';
      };
      const upPick = id => {   // 5-26 고-B (결정 40-5): ① 길드에 윗급 (3단계 · 놓임 · 켜짐 · 소재) ② 살 수 있음 ③ 윗급을 얹은 어림이 기본을 얹은 어림보다 「낫다」 → 윗급의 id · 아니면 null
        const U = UP_OF[id], D = PREP_BY[id], F = U && s.fac && s.fac[D.fac], iu = F && F.placed ? F.items[U] : null; if (!iu || !iu.on) return null;
        const uz = iu.price, ufz = feltPrice(s, D.fac, uz, m); if (ufz > left * K || (m.wallet || 0) - wal < uz) return null;
        { const eA = nqEstWith(s, q, party, withEff(m, effOf(m, id))); if (prepGood(s, m, eA) || !prepBetter(s, eA, nqEstWith(s, q, party, withEff(m, effOf(m, U))))) return null; }   // 결정 40-6: 기본을 얹어도 기준에 못 미칠 때만
        if (matHave(PREP_BY[U].mat) < 1) { line(id).upNomat = U; return null; }   // 확-3: 소재가 없어 못 판 윗급 (윗-E: 기본으로)
        return U; };
      const buyUp = U => {   // 5-26: 윗급은 길드에서만 · 못 사면 기본으로
        const id = PREP_BY[U].up === 'seer1' ? seerId() : PREP_BY[U].up, D = PREP_BY[U], F = s.fac && s.fac[D.fac], iu = F && F.placed ? F.items[U] : null;
        const uz = iu && iu.on && matHave(D.mat) >= 1 ? iu.price : 0, ufz = uz ? feltPrice(s, D.fac, uz, m) : 0;
        if (!uz || ufz > left * K || (m.wallet || 0) - wal < uz) return tryBuy(id);
        const l = line(id), lu = line(U); left -= ufz; spent[m.id] += ufz; wal += uz; lu.n++; lu.price += uz; lu.gn = (lu.gn || 0) + 1; lu.where = 'guild'; lu.base = id; if (lu.need === 'none') lu.need = l.need; l.toUp = true; if (likeUp(m, U)) lu.liked = true;
        planUse(D, U); add[m.id] = Object.assign({}, add[m.id] || {}, effOf(m, U, 'guild')); return true; };
      const tryBuy = id => {   // 사-A ~ 사-C · 품-B · 품-E: 길드 → 마을
        if (PREP_BY[id] && PREP_BY[id].up) return buyUp(id);
        const D = PREP_BY[id], l = line(id); let gwhy = null, gpz = null, gfz = null;
        if (id === 'meal' && mo) {   // 5-25 식-A · 식-B: 고급 → 간판 → 기본의 차례로 첫째로 살 수 있는 것 · 없으면 기본 요리로 까닭을 남김
          const c = pickM(m, left, wal);
          if (c) { const pz = candPrice(s, c), fz = feltPrice(s, 'kitchen', pz, m); left -= fz; spent[m.id] += fz; wal += pz; l.n++; l.price += pz; l.gn = (l.gn || 0) + 1; if (!l.where) l.where = 'guild'; if (likeUp(m, id)) l.liked = true;
            seats--; serveRaw(s, c.d, MSIM, PSIM); ate.add(m.id); l.dish = c; PK[m.id] = c; add[m.id] = Object.assign({}, add[m.id] || {}, effOf(m, id, 'guild')); return true; }
          const b = basicC(); if (!b) { gwhy = dishAny ? 'soldout' : 'nodish'; if (dishAny) { const b0 = DISH.filter(d => basicOn(s, d) && d.g <= q.g).sort((x, y) => (y.stats.filter(k => q.req.includes(k)).length - x.stats.filter(k => q.req.includes(k)).length))[0] || dishAny; l.lack = lackOf(s, b0); l.dname = b0.name; } }
          else if (seats <= 0) gwhy = 'full'; else { gwhy = 'pricey'; gpz = candPrice(s, b); gfz = feltPrice(s, 'kitchen', gpz, m); }
        }
        else if (id === 'meal') { if (!dish) gwhy = dishAny ? 'soldout' : 'nodish'; else if (seats <= 0) gwhy = 'full'; else if (stock <= 0) gwhy = 'soldout'; else gpz = gp; }
        else { const F = s.fac && s.fac[D.fac];
          if (!F || !F.placed) gwhy = 'nofac'; else if (!(F.items[id] || {}).on) gwhy = 'off'; else if (matHave(D.mat) < 1) gwhy = 'nomat'; else gpz = F.items[id].price; }
        if (gpz != null && !(mo && id === 'meal')) { gfz = feltPrice(s, id === 'meal' ? 'kitchen' : D.fac, gpz, m); if (gfz <= left * K && (m.wallet || 0) - wal >= gpz) {   // 57절 레-D: 쓸 돈에서는 느끼는 값 · 지갑에서는 실제 값
            left -= gfz; spent[m.id] += gfz; wal += gpz; l.n++; l.price += gpz; l.gn = (l.gn || 0) + 1; if (!l.where) l.where = 'guild'; if (likeUp(m, id)) l.liked = true;
            if (id === 'meal') { seats--; stock--; l.sale = gpz < gfull; ate.add(m.id); } else planUse(D, id);
            add[m.id] = Object.assign({}, add[m.id] || {}, effOf(m, id, 'guild')); return true; }
          gwhy = 'pricey'; }
        const tOk = townOk(s, D), tp = townPrice(s, id);
        if (!tOk) { if (!l.n && !l.why) l.why = gwhy === 'pricey' ? whyNo(gpz) : gwhy; return false; }   // 마을에도 없음 (구급 주머니 · 가게가 아직)
        if (gwhy === 'pricey' && tp >= gfz) { if (!l.n && !l.why) l.why = whyNo(gpz); return false; }   // 사-B: 마을이 싸지 않으면 다시 보지 않음
        if (tp <= left * K && (m.wallet || 0) - wal >= tp) { left -= tp; spent[m.id] += tp; wal += tp; l.n++; l.price += tp; l.tn = (l.tn || 0) + 1; if (!l.where) l.where = 'town'; if (!l.why && gwhy && (gwhy !== 'nofac' || (s.fac && s.fac[D.fac] && s.fac[D.fac].open))) l.why = gwhy; if (id === 'meal') inn.push(m.id);   // nofac은 시설이 열린 뒤(치워 둠)에만 적음
          add[m.id] = Object.assign({}, add[m.id] || {}, effOf(m, id, 'town')); return true; }
        if (!l.n && !l.why) l.why = whyNo(gwhy === 'pricey' ? Math.min(gpz, tp) : tp); return false;
      };
      // 필요 (2장 · 4-2)
      const powerLv = id => {   // → { lv, e1 }
        if (id === 'meal' && m.treat) return { lv: 0, e1: e0 };   // 필-H
        if (id === 'meal' && mo) PEST[m.id] = pickM(m, left, wal) || basicC();   // 5-25 식-B: 고른 밥(없으면 기본 요리)의 효과로 셈
        if ((id === 'sharpen' || id === 'pad') && !fight) return { lv: 0, e1: e0 };
        if (id === 'seer' && !work && !omen) return { lv: 0, e1: e0 };
        const pid = id === 'seer' ? seerId() : id, ch = id === 'meal' ? null : upPick(pid); CH[id] = ch || pid;   // 5-26 고-A (결정 40-5): 기본 → 윗급을 먼저 고르고 그 효과로 셈
        const e1 = nqEstWith(s, q, party, withEff(m, effOf(m, ch || (id === 'seer' ? 'seer1' : id))));
        let lv = prepLv(s, m, e0, e1);
        if (id === 'meal' && m.quirk === 'glutton') lv = Math.min(2, lv + 1);   // 필-F
        if (id === 'seer' && m.quirk === 'omen') lv = Math.min(2, lv + 1);   // 4-2: 미신가는 한 단계 무겁게
        if ((id === 'sharpen' || id === 'pad') && m.quirk === 'coward' && AC(s).habit !== 0) lv = Math.min(2, lv + 1);   // 60절 2장: 겁쟁이는 날 세우기 · 덧대기를 한 단계 무겁게
        if (likeUp(m, id === 'seer' ? 'seer1' : id)) lv = Math.min(2, lv + 1);   // 57절 짝-D: 그 짝을 좋아하는 성향은 한 단계 무겁게
        if (id === 'seer' && omen) lv = 2;   // 미신-A: 빗속에 떠나는 원정의 점은 꼭
        return { lv, e1 };
      };
      let potLv = 0; const CH = {};
      if (fight && (m.pots || 0) + (m.pots2 || 0) < cap) { const e1 = nqEstWith(s, q, party, withEff(m, effOf(m, upPick('potion') || 'potion'))); potLv = Math.max(prepLv(s, m, e0, e1), 1); if (rows[m.id] === 0) potLv = Math.min(2, potLv + 1); if (likeUp(m, 'potion')) potLv = Math.min(2, potLv + 1); }   // 필-E   // 5-26 고-A · 고-D: 물약도 윗급을 먼저 고르고 셈
      line('potion').need = NEED_NAME[potLv];
      const buyPot = () => { if (tryBuy(upPick('potion') || 'potion')) { e0 = nqEstWith(s, q, party, add); return true; } return false; };
      const powers = ['meal', 'sharpen', 'pad', 'seer'].filter(id => avail(id === 'seer' ? 'seer1' : id)), tried = new Set(), lvs = {};
      const powerPhase = minLv => {   // 4-5: 가장 많이 나아지는 것부터 (어림 박자가 가장 많이 주는 것) · 같으면 표의 차례 · 사면 다시 견줌
        for (;;) { let best = null;
          for (const id of powers) { if (tried.has(id)) continue; const r = powerLv(id); lvs[id] = r.lv; if (r.lv < minLv) continue; const gain = e0.beats - r.e1.beats; if (!best || gain > best.gain + 1e-9) best = { id, gain }; }
          if (!best) return; tried.add(best.id); const pid = best.id === 'seer' ? seerId() : best.id; line(pid).need = NEED_NAME[lvs[best.id]]; if (CH[best.id] && CH[best.id] !== pid) line(CH[best.id]).need = NEED_NAME[lvs[best.id]];
          if (tryBuy(CH[best.id] || pid)) e0 = nqEstWith(s, q, party, add); }
      };
      // 차례 1: 꼭 — 회복 물약 → 힘을 올리는 것
      if (potLv === 2) buyPot();
      powerPhase(2);
      if (!dry) {   // 차례 2: 있으면 좋다 — 회복 물약 → 구급 주머니 → 마력 물약 → 힘을 올리는 것
        if (potLv === 1) buyPot();
        if (avail('kit') && fight) { const l = line('kit'), mate = party.some(o => o !== m && o.risk === 0), own = m.risk === 0 || (m.risk === 1 && rows[m.id] === 0) || (m.quirk === 'devoted' && AC(s).habit !== 0);   // 60절 2장: 헌신은 성향과 상관없이 「있으면 좋다」 · 57절 0-3 구2-B · 구2-C: 성향으로 · 신중한 동료가 있으면 챙김
          if (own || mate) { l.need = 'nice'; if (!own) l.mate = true; tryBuy('kit'); } else if (m.risk === 2 && party.length === 1) l.why = 'kitno'; }   // 구2-E: 무모한 사람이 혼자 갈 때 (말만)
        if (avail('mpotion') && fight && (m.core === 2 || m.core === 3) && (m.mpots || 0) < 1) { line('mpotion').need = 'nice'; tryBuy('mpotion'); }
        powerPhase(1);
        // 차례 3: 회복 물약을 상한까지 (한 병이라도 샀을 때)
        const pl = line('potion'), pn = () => pl.n + (L.potion_up ? L.potion_up.n : 0);   // 5-26 고-D · 윗-H: 윗급 한 병도 상한의 한 병
        while (potLv >= 1 && pn() > 0 && (m.pots || 0) + (m.pots2 || 0) + pn() < cap) { const n0 = pn(); tryBuy(upPick('potion') || 'potion'); if (pn() === n0) break; }
        if (potLv >= 1 && !pn() && !pl.why && (m.pots || 0) + (m.pots2 || 0) < cap) pl.why = whyNo(townPrice(s, 'potion'));
      }
      // 사-E: 밥이 필요 없다이고 길드가 팔 수 있었을 때만 easy
      if (!dry && powers.includes('meal')) { const ml = line('meal'); if (!tried.has('meal')) { const lv = lvs.meal != null ? lvs.meal : powerLv('meal').lv; ml.need = NEED_NAME[lv]; if (lv < 1 && !m.treat && seats > 0 && (mo ? cands().length > 0 : dish && stock > 0)) ml.why = 'easy'; } }
      for (const id of ['sharpen', 'pad']) if (powers.includes(id)) line(id);
      if (powers.includes('seer') && !tried.has('seer')) line(seerId());
      lines.push(...Object.values(L)); LEFT[m.id] = left; WAL[m.id] = wal;
    }
    if (!dry) for (const l of lines) {   // 57절 0-3 구2-D: 모두가 제 것을 다 산 뒤 — 신중한 동료가 사 줌
      if (l.item !== 'kit' || !l.mate || l.n || ['nomat', 'nofac', 'off'].includes(l.why)) continue;
      const m = party.find(o => o.id === l.id), g = party.find(o => o !== m && o.risk === 0); if (!m || !g || relTier(relOf(s, g.id, m.id)) === 'bad') continue;
      const D = PREP_BY.kit, F = s.fac && s.fac[D.fac]; if (!F || !F.placed || !(F.items.kit || {}).on || matHave(D.mat) < 1) continue;
      const gpz = F.items.kit.price, gfz = feltPrice(s, D.fac, gpz, g); if (gfz > LEFT[g.id] * K || (g.wallet || 0) - WAL[g.id] < gpz) continue;
      LEFT[g.id] -= gfz; WAL[g.id] += gpz; spent[g.id] += gfz; planUse(D, 'kit'); Object.assign(l, { n: 1, gn: 1, price: gpz, where: 'guild', why: null, by: g.id });
    }
    if (mo) { const first = Object.values(PK)[0]; return { add, lines, spent, inn, ate, dish: first ? first.d : null, dishBy: PK, e: e0 }; }
    return { add, lines, spent, inn, ate, dish, e: e0 };
  }
  function prepMissAdd(s, l) {   // 셈-A: 길드 쪽 까닭만 (품목마다)
    if (!GUILD_MISS.includes(l.why)) return;
    if (!s.prepMiss || s.prepMiss.w !== s.week) { s.prepMissPrev = s.prepMiss && s.prepMiss.w === s.week - 1 ? s.prepMiss : null; s.prepMiss = { w: s.week, n: {} }; }
    const k = l.item + ':' + l.why; s.prepMiss.n = s.prepMiss.n || {}; s.prepMiss.n[k] = (s.prepMiss.n[k] || 0) + 1;
  }
  function prepMiss(s) {   // 셈-A · 56절 빈 곳 12 → [{ item, why, n, fac, mat }] (이번 주와 지난주 · n이 큰 차례)
    const cur = s.prepMiss && s.prepMiss.w === s.week ? s.prepMiss : null, prev = cur ? (s.prepMissPrev && s.prepMissPrev.w === s.week - 1 ? s.prepMissPrev : null) : (s.prepMiss && s.prepMiss.w === s.week - 1 ? s.prepMiss : null);
    const T = {}; for (const o of [cur, prev]) if (o && o.n) for (const k in o.n) T[k] = (T[k] || 0) + o.n[k];
    return Object.keys(T).map(k => { const [item, why] = k.split(':'), D = PREP_BY[item] || {}; return { item, why, n: T[k], fac: D.fac || null, mat: D.mat || null }; }).filter(x => x.n > 0).sort((a, b) => b.n - a.n);
  }
  function prepSay(s, a, mine, allL) {   // 말-A · 말-B: 한 사람이 한마디까지 · 56절: 빗속의 미신가 → 까닭 → 점괘
    a.prepTrips = (a.prepTrips || 0) + 1; let key = null, t = null;
    const seerL = mine.find(l => (l.item === 'seer1' || l.item === 'seer2') && l.n > 0);
    if (a.quirk === 'omen' && a.omenGo === s.week && seerL) { key = 'rainok'; t = PREP_SAY.rainok[0]; }
    else {
      const gave = (allL || []).some(l => l.item === 'kit' && l.by === a.id && l.n > 0), got = mine.find(l => l.item === 'kit' && l.by != null && l.n > 0);
      if (gave) { key = 'kitGive'; t = PREP_SAY.kitGive[0]; } else if (got) { key = 'kitGot'; t = PREP_SAY.kitGot[0]; } else {
      const pick = PREP_ORDER.map(w => mine.find(l => l.why === w && (l.item === 'meal' || !['pricey', 'nodish', 'soldout', 'full'].includes(w)))).find(l => l && !((l.why === 'easy' || l.why === 'kitno') && a.prepTrips % 4 !== 0));
      if (pick) { const T = PREP_SAY[pick.why]; key = pick.why; t = T[pick.where === 'town' && T[0] ? 0 : 1];
        if (t && pick.why === 'saving') { const w = wishOf(s, a), it = w && GEAR_ITEMS().find(i => i.id === w.id); t = t.replace('○○', it ? it.name : '장비'); } }
      else if (seerL) { key = 'seer'; t = PREP_SAY.seer[a.prepTrips % PREP_SAY.seer.length]; }   // 4-7: 안 산 까닭이 없을 때만
      }
    }
    if (!t || key === a.prepLast) return;
    a.prepLast = key; const Q = s.funSay = s.funSay || []; Q.push({ id: a.id, text: t }); if (Q.length > 20) Q.shift();
  }
  // 돈이 오가는 자리 셋 (봇의 표가 함수 이름으로 가름): 길드의 밥 · 길드의 시설 · 마을
  function prepPayMeal(s, m, price, dish, sale) {
    const MC = mealCookOn(s), E = s.cfg.econ; m.wallet -= price; s.seatUsed++; if (s.seatUsed > 2 * tablesOf(s).length) s.stats.benchMeals = (s.stats.benchMeals || 0) + 1; facUseAdd(s, 'kitchen');   // 57절 레-A · 확-5
    if (MC) { takeBowl(s, dish); const W = s.soldW = s.soldW || {}; W[dish.name] = (W[dish.name] || 0) + 1; if (sale) { s.month.saleN = (s.month.saleN || 0) + 1; const D = s.month.dishSale = s.month.dishSale || {}; D[dish.name] = (D[dish.name] || 0) + 1; } }
    const inc = (MC ? price : price * E.mealMargin) + (upg(s, '주점') ? (E.upMargin || 1) : 0); s.gold += inc; s.month.meal += inc; const md = s.month.dishes = s.month.dishes || {}; md[dish.name] = (md[dish.name] || 0) + 1;
    if (eatOn(s)) (EATPAY = EATPAY || {})[m.id] = { price, inc, w: s.week };   // 225절: 이 출발에서 길드의 밥을 산 사람(nqLaunch가 바로 읽고 비움)
  }
  let EATPAY = null;
  function prepPayFac(s, m, id, price) {   // 품-C: 소재 1개 · 금고에 값 · s.month.fac[시설] · used · monthN
    const D = PREP_BY[id], F = facOf(s, D.fac), uses = (s.cfg.fac || {}).matUses || 1; m.wallet -= price; s.gold += price;
    F.half = F.half || {}; const h = F.half[id] || 0; F.half[id] = h + 1;   // 57절 0-2: 홀수째 판매에서 소재 1개
    if (h % uses === 0) { F.freeN = (F.freeN || 0) + 1; const fr = lockerFree(s, D.fac); if (fr && F.freeN % fr === 0) s.stats.lockerSaved = (s.stats.lockerSaved || 0) + 1; else s.mats[D.mat] = (s.mats[D.mat] || 0) - 1; }   // 5-2 사물함
    const MF = s.month.fac = s.month.fac || {}; MF[D.fac] = (MF[D.fac] || 0) + price; facUseAdd(s, D.fac);
  }
  function prepPayTown(s, m, id, price) {   // 품-E: 돈은 사라짐 · s.month.townN · townGold (밥이면 innN · innGold에도)
    m.wallet -= price; s.month.townN = (s.month.townN || 0) + 1; s.month.townGold = (s.month.townGold || 0) + price;
    if (id === 'meal') { s.month.innN = (s.month.innN || 0) + 1; s.month.innGold = (s.month.innGold || 0) + price; }
  }
  function prepBuy(s, q, party, big) {   // 3-2 · 4-5를 진짜로 삼 → nqMeal과 같은 꼴 { eaters, dish, ate } + inn · lines
    const R = prepRun(s, q, party, big, false), st = prepStats(s);
    st.items = st.items || {}; st.cnt = st.cnt || [0, 0, 0, 0, 0];
    for (const m of party) {
      const mine = R.lines.filter(l => l.id === m.id); let got = 0;
      for (const l of mine) {
        const I = st.items[l.item] = st.items[l.item] || { guild: 0, town: 0, nomat: 0, none: 0 };
        if (l.why) { st.why[l.why] = (st.why[l.why] || 0) + 1; prepMissAdd(s, l); if (l.why === 'nomat') I.nomat++; if (l.why === 'soldout' && l.lack) kLackAdd(s, l.lack, l.dname); }
        if (l.upNomat && (l.n > 0 || l.need !== 'none')) { const U = st.upNomat = st.upNomat || {}; U[l.upNomat] = (U[l.upNomat] || 0) + 1; if (s.month) s.month.upNomat = (s.month.upNomat || 0) + 1; }   // 5-26 확-3 · 화-34 경고 카드(이번 달)
        if (!l.n) { if (l.need !== 'none' && !l.toUp) I.none++; continue; }   // 5-26: 윗급으로 바꿔 산 기본의 줄은 못 산 것이 아님
        got++; I.guild += l.gn || 0; I.town += l.tn || 0;
        const gn = l.gn || 0, tn = l.tn || 0, gPrice = gn ? (l.item === 'meal' ? l.price : PREP_BY[l.item].fac ? facOf(s, PREP_BY[l.item].fac).items[l.item].price : 0) : 0, tPrice = tn ? townPrice(s, l.item) : 0;
        if (l.item === 'meal') { if (gn) { prepPayMeal(s, m, l.price, l.dish ? l.dish.d : R.dish, l.sale); st.gold.guild += l.price; if (l.dish) { kTierAdd(s, l.dish.tier); if (l.dish.tier === 3) { const T3 = s.stats.topUse = s.stats.topUse || { big: 0, plain: 0 }; if (q.boss != null || big) T3.big++; else T3.plain++; } } } else { prepPayTown(s, m, 'meal', l.price); st.gold.town += l.price; } }
        else { const payer = l.by != null ? (party.find(o => o.id === l.by) || m) : m; for (let i = 0; i < gn; i++) prepPayFac(s, payer, l.item, gPrice); for (let i = 0; i < tn; i++) prepPayTown(s, m, l.item, tPrice); st.gold.guild += gn * gPrice; st.gold.town += tn * tPrice; }
        if (l.item === 'potion') { m.pots = (m.pots || 0) + l.n; st.pots += l.n; if ((s.townUnlock || {}).potion) { (s.potLog = s.potLog || []).unshift({ w: s.week, id: m.id, n: l.n, price: CB.C.potionPrice[0] }); if (s.potLog.length > 30) s.potLog.length = 30; } }
        else if (l.item === 'potion_up') { m.pots2 = (m.pots2 || 0) + l.n; st.pots2 = (st.pots2 || 0) + l.n; }   // 5-26 윗-H
        else if (l.item === 'mpotion') m.mpots = (m.mpots || 0) + l.n;
        else if (l.item === 'kit') { const K2 = st.kit = st.kit || { n: 0, by: 0, saved: 0 }; if (l.by != null) { K2.by++; relAdd(s, l.by, m.id, s.cfg.adv.relQuest || 2); } else K2.n++; }   // 57절 0-3 구2-A · 구2-H: 그 원정 동안만 (a.kit은 쓰지 않음)
        if (l.gn && PREP_BY[l.item] && PREP_BY[l.item].up) { const U = st.up = st.up || {}, B = U[l.item] = U[l.item] || { n: 0, boss: 0, big: 0 }; B.n += l.gn; if (q.boss != null) B.boss += l.gn; else if (big) B.big += l.gn; }   // 5-26 확-3: 윗급을 판 수 · 보스 · 준비해서 가는 종이
        if (l.gn && l.item !== 'kit') keepAdd(s, m, l.base || l.item, l.gn, l.item === 'meal' ? (l.dish ? l.dish.d : R.dish) : null);   // 57절 몸-A: 길드에서 산 것만
        if (l.gn && l.liked) pairLikeAdd(s, m, l.item);   // 짝-E
      }
      if (mine.some(l => l.item === 'kit' && l.n > 0 && l.gn)) keepAdd(s, m, 'kit', 1);   // 몸-C · 구2-G: 길드에서 산(받은) 주머니를 들고 나간 원정
      st.cnt[Math.min(4, got)]++;
      const ml = mine.find(l => l.item === 'meal'); st.trips++; if (ml && ml.n && ml.where === 'guild') st.meal.guild++; else if (ml && ml.n) st.meal.inn++; else st.meal.none++;
      if (q.boss != null) { st.boss = st.boss || { n: 0, gold: 0 }; st.boss.n++; st.boss.gold += R.spent[m.id] || 0; } else if (big) { st.big.n++; st.big.gold += R.spent[m.id] || 0; }   // 확-4: 보스와 준비해서 가는 종이를 따로
      if (m.quirk === 'omen' && m.omenGo === s.week && mine.some(l => (l.item === 'seer1' || l.item === 'seer2') && l.n > 0)) { st.rainGo = (st.rainGo || 0) + 1; qkLog(s, m, 'omenGo', `${J(m.name, '이', '가')} 점을 보고 빗속에 떠났습니다. (미신가)`); }   // 미신-C [임시 글]
      prepSay(s, m, mine, R.lines); if (m.omenGo === s.week) m.omenGo = null;
    }
    return { eaters: R.ate.size, dish: R.dish, ate: R.ate, inn: R.inn, lines: R.lines, dishBy: R.dishBy || null };
  }
  function prepOk(s, q, party, lead) {   // 준-A · 준-D: 「꼭」인 것을 큰일의 쓸 돈으로 산다고 쳤을 때 고른 사람의 눈으로 갈 만한가 → { ok, cost(고른 사람) }
    const R = prepRun(s, q, party, true, true); return { ok: prepGood(s, lead, R.e), cost: R.spent[lead.id] || 0, e: R.e };
  }
  function seerCan(s, a) {   // 미신-A: 점을 살 수 있는가 (길드의 자리 또는 천막 · 값이 지갑 안)
    const F = s.fac && s.fac.fac_seer, w = a.wallet || 0;
    if (F && F.placed) for (const id of ['seer1', 'seer2']) { const it = F.items[id]; if (it && it.on && ((s.mats || {})[PREP_BY[id].mat] || 0) >= 1 && it.price <= w) return true; }
    return !!(s.townUnlock || {}).tent && innPrice(s) <= w;
  }
  // ---------- 92절 원정의 시계 (명세 「원정의 시계」 · 결정 42-162 · 42-168 · 42-169 · 42-173 · 42-175) — 스위치 trip,door [임시 이름] ----------
  //   규칙이 로비의 자리와 거리를 앎: 떠나는 일(자리 → (일어서기) → 줄 → 리나의 응대 → 문)과 돌아와 보고하는 일(문 → 줄 → 보고 → 마침)을 박자로 진행
  //   파티의 마지막 사람이 문을 나간 박자 = 원정의 0(startT · 기한 · 첫 걸음). 지도는 data/lobby_map.json(GD.lobbyMap) 하나를 화면과 함께 읽음
  //   걷는 길은 점에서 점으로만(단계의 끝 박자만 쥠 · 가는 도중은 화면이 박자로 이어 그림). 0이면 아래의 어느 줄도 돌지 않음(a.lob · s.lob이 생기지 않음)
  //   화면이 받는 꼴: lobbyOf(s, aid) → { ph, from, to, t0, t1, pos, spot, sit, busy, slot } — 사람마다 단계 · 칸에서 칸으로 · 시작 박자 · 끝 박자(박자는 소수일 수 있음)
  const LEAVING = 1e12;   // 원정의 goT: 아직 문을 나가지 않음(나간 박자가 정해지면 그 값으로)
  const LMAP = () => GD.lobbyMap || null;
  const TD = s => !!(s.cfg.trip && s.cfg.trip.door && LMAP() && NWQ(s));
  // 96절 (결정 42-185 ~ 42-188): 원정의 시계를 켠 판은 한 번 다녀올 때 받는 것을 늘림(다녀오는 횟수가 1.62 → 0.98로 준 만큼 · D-25의 ㉰) — 값은 trip,* 줄
  const TV = (s, k, base) => { if (!TD(s)) return base; const v = (s.cfg.trip || {})[k]; return v != null ? v : base; };
  const RPL = s => TV(s, 'rewardPerLv', s.cfg.quest.rewardPerLv || 10);   // 의뢰서의 보상 = 이 값 × 레벨 (주문 · 보스 보상 · 봇의 주문도 같은 값)
  function tripCarry(s, k, v) {   // 쌓아 두는 몫(42-187): 1.6처럼 소수인 몫은 따로 쌓아 1이 찰 때마다 1씩 — 보이는 값은 늘 정수 · 평균은 그 값 · 주사위 없음
    if (!TD(s) || v === Math.floor(v)) return v; const C = s.tripC = s.tripC || {};
    C[k] = (C[k] || 0) + v; const n = Math.floor(C[k] + 1e-9); C[k] -= n; return n;
  }
  const tripFame = (s, q, v) => (q.rq != null || q.self || !v) ? v : tripCarry(s, 'fame', v * TV(s, 'fameK', 1));   // 게시판 의뢰서의 명성(틀의 fameS · 없으면 fame.succ) × trip,fameK — 리퀘스트 · 길드가 주문한 종이는 그대로
  const tripLeaving = (s, x, T) => !!(x && x.goT != null && (T != null ? T : s.tick) < x.goT);   // 105절 답 2: T = 화면의 지금(로비와 같은 시계)   // 화면: 이 원정의 파티가 아직 로비에서 떠나는 중인가
  function lobbyP(gx, gy) {   // 바닥 칸 → 화면 점 (iso.js의 P와 같은 셈 · 네 모서리는 지도의 값)
    const C = LMAP().corners, T0 = C.T, L0 = C.L, R0 = C.R, B0 = C.B, k = gx * gy / 196;
    return [T0[0] + gx / 14 * (R0[0] - T0[0]) + gy / 14 * (L0[0] - T0[0]) + k * (B0[0] - R0[0] - L0[0] + T0[0]),
            T0[1] + gx / 14 * (R0[1] - T0[1]) + gy / 14 * (L0[1] - T0[1]) + k * (B0[1] - R0[1] - L0[1] + T0[1])];
  }
  const lobWalk = (p, q) => { const a = lobbyP(p[0], p[1]), b = lobbyP(q[0], q[1]); return Math.hypot(a[0] - b[0], a[1] - b[1]) / LMAP().walkPx; };   // 걷는 박자 = 화면 점의 거리 ÷ 박자마다의 거리
  function lobbySeats(s) {   // 놓인 테이블마다 자리 둘(iso.js seatsFor와 같은 차례) — key · 칸 · 쪽 · 다가가는 점(ap · actors.js layout과 같은 셈)
    const M = LMAP(), out = [];
    tablesOf(s).forEach(([tx, ty], i) => { for (const [cell, side] of [[[tx, ty - 1], 'r'], [[tx - 1, ty], 'l']]) out.push({ key: cell[0] + ',' + cell[1] + side, cell, side, tab: i, ap: [Math.min(M.apClamp[1], Math.max(M.apClamp[0], cell[0] + M.seatAp[0])), Math.min(M.apClamp[1], cell[1] + M.seatAp[1])] }); });
    return out;
  }
  const lobS = s => (s.lob = s.lob || { desk: { free: 0, q: [] }, slots: [], eid: 1 });
  const lobBusy = a => !!(a && a.lob && a.lob.busy);   // 떠나는 중이 아닌데 로비의 일에 묶여 있음(보고 · 등록 · 술 주문) — 새 의뢰서 · 지명 · 방출에 「아직 없음」
  const serveB = s => { const M = LMAP(); return upg(s, '접수대') ? M.serveUp : M.serve; };   // 리나의 응대(접수대 업그레이드는 화면의 값 그대로 1.5 → 1.0초)
  function spotPt(s, sp) { const M = LMAP(); if (!sp) return M.doorIn; if (sp.k === 'seat') { const se = lobbySeats(s).find(z => z.key === sp.key); return se ? se.ap : M.doorIn; } if (sp.k === 'loit') return M.loiter[sp.i] || M.doorIn; return M.doorIn; }
  function spotFree(s, me) {   // 자리를 고름: 빈 앉는 자리 가운데 (id × 7) % 빈자리 수(지금 화면의 freeSeat과 같은 셈) → 빈 서성이는 자리 → 문 안(결정 42-174 7-나: 사라지지 않음)
    const held = new Set(); for (const b of s.advs) if (b !== me && b.lob && b.lob.spot) held.add(b.lob.spot.k + ':' + (b.lob.spot.key != null ? b.lob.spot.key : b.lob.spot.i));
    const fr = lobbySeats(s).filter(z => !held.has('seat:' + z.key)); if (fr.length) return { k: 'seat', key: fr[(me.id * 7) % fr.length].key };
    const M = LMAP(); for (let i = 0; i < M.loiter.length; i++) if (!held.has('loit:' + i)) return { k: 'loit', i };
    return { k: 'in' };
  }
  function lobInit(s, a, atDoor) {   // 처음 쥘 때: 문 밖(오는 사람) 또는 고른 자리에 앉아 있음
    if (a.lob) return a.lob;
    if (atDoor) return (a.lob = { pos: LMAP().doorOut.slice(), spot: null, sit: false, run: [], cur: null, t: s.tick, busy: null, slot: null });
    const sp = spotFree(s, a); return (a.lob = { pos: spotPt(s, sp).slice(), spot: sp, sit: sp.k === 'seat', run: [], cur: null, t: s.tick, busy: null, slot: null });
  }
  function lobPos(s, L, T) { const c = L.cur, h = L.sh; if (h) { const f = Math.max(0, Math.min(1, (T - h.t0) / Math.max(1e-9, h.t1 - h.t0))); return [h.from[0] + (h.to[0] - h.from[0]) * f, h.from[1] + (h.to[1] - h.from[1]) * f]; }   /* 220절 가: 줄에서 당겨 서는 걸음 */ if (c && c.k === 'walk' && c.t1 > c.t0) { const f = Math.max(0, Math.min(1, (T - c.t0) / (c.t1 - c.t0))); return [c.from[0] + (c.to[0] - c.from[0]) * f, c.from[1] + (c.to[1] - c.from[1]) * f]; } return L.pos; }
  function lobCut(s, a) {   // 지금 하던 로비의 일을 끊음(떠나는 일이 그 위에 걸릴 때): 걷던 사람은 그 자리 · 줄을 놓음 · 아직 응대가 시작되지 않은 자리는 지움 — 응대 중이면 그 끝까지 기다림
    const L = a.lob, D = lobS(s).desk, c = L.cur;
    if (c && c.k === 'serve') { const e = D.q.find(z => z.id === c.eid); if (e && e.t0 != null && e.t0 <= s.tick) { L.run = []; return; } D.q = D.q.filter(z => z.id !== c.eid); }
    if (c && c.k === 'walk' || L.sh) { L.pos = lobPos(s, L, s.tick); delete L.sh; }
    L.cur = null; L.run = []; L.t = Math.max(L.t, s.tick); if (L.slot != null) { lobS(s).slots[L.slot] = null; L.slot = null; }
  }
  /* 211절 (1호-27 ㉠ · 42-666 · K-112 · K-113 · K-117): 사람을 로비에서 빼는 길은 모두 여기로(수행 · 정찰 · 작전의 시작) — 전에는 a.lob만 지워 잡고 있던 줄의 칸이 그 판 내내 막혔음.
     그냥 서 있던 칸은 바로 놓음 · 돌아와 보고할 사람은 화면에서 보고를 마치고 나가므로(208절) 그 칸을 보고가 끝날 때까지만 쥠(s.lob.rep = [{ aid, i 칸, uid, t }]) — 아직 칸을 잡기 전이면 여기서 잡아 둠 */
  const lobGone = a => !!(a.train && a.train.k === 'scout');   // 정찰 · 작전에 나간 사람: 상태는 'town'이지만 로비에는 없음
  const slotsTrim = S => { while (S.length && S[S.length - 1] === null) S.pop(); };
  function lobLeave(s, a) {
    const L = a.lob; if (!L) return; const LS = lobS(s), S = LS.slots, M = LMAP();
    if (TD(s) && L.busy === 'back' && L.uid != null) {
      let i = L.slot, t = s.tick; const c = L.cur; if (i != null && c && c.k === 'walk' && c.t1 != null) t = Math.max(t, c.t1);
      if (i == null) { i = S.indexOf(null); if (i < 0) { i = S.length; S.push(null); } let p = lobPos(s, L, s.tick); const at = [M.line0[0] + M.lineStep[0] * Math.min(i, M.lineMax), M.line0[1] + M.lineStep[1] * Math.min(i, M.lineMax)];
        if (c ? c.k === 'walk' && c.to[0] === M.doorIn[0] && c.to[1] === M.doorIn[1] : L.run.length && L.run[0].k === 'walk') { t += lobWalk(p, M.doorIn); p = M.doorIn; } t += lobWalk(p, at); }
      S[i] = a.id; (LS.rep = LS.rep || []).push({ aid: a.id, i, uid: L.uid, t: t + serveB(s) });
    } else { if (L.slot != null) S[L.slot] = null; const c = L.cur; if (c && c.k === 'serve') { const e = LS.desk.q.find(z => z.id === c.eid); if (e && e.t0 == null) LS.desk.q = LS.desk.q.filter(z => z !== e); } }   // 아직 시작되지 않은 응대(등록 · 술 주문)의 차례도 놓음
    slotsTrim(S); a.lob = null;
  }
  function lobRepBeat(s) {   // 박자마다: 보고를 마친 칸을 놓음 — 규칙의 응대가 서 있으면 그 끝 · 대표가 아직 로비에 있으면 기다림 · 아니면 어림한 때
    const LS = s.lob, R = LS && LS.rep; if (!R) return; const T = s.tick;
    LS.rep = R.filter(r => { const eid = 'bk' + r.uid, e = LS.desk.q.find(z => z.id === eid); if (e ? e.t1 == null || e.t1 > T : lobServer(s, eid) || r.t > T) return true; if (LS.slots[r.i] === r.aid) LS.slots[r.i] = null; return false; });
    if (LS.rep.length < R.length) slotsTrim(LS.slots); if (!LS.rep.length) delete LS.rep;
  }
  function lobReturn(s, a) {   // 정찰 · 작전에서 돌아옴: 수행처럼 문으로 들어와 자리로
    if (!TD(s) || !a.alive || a.state !== 'town') return; lobLeave(s, a); const L = lobInit(s, a, true); L.run = [{ k: 'walk', to: LMAP().doorIn }, { k: 'settle' }];
  }
  /* 220절 가 (42-688 · K-128): 앞 칸이 비면 뒤에 선 사람이 걸어서 당겨 섬 — 응대의 차례(줄에 닿은 때)는 건드리지 않고 서는 칸만 바꿈. 서 있는 사람(L.sh = 당겨 서는 걸음 { from, to, t0, t1 }) 다음에 걸어오는 사람(가는 칸만 바꿈).
     아직 멀리서 걸어오는 사람이 앞 칸을 잡아 두고 있으면 이미 선 사람이 그 칸으로 당겨 서고, 곧 닿을 사람(LINE_NEAR박자 안)은 제 칸을 지킴(함께 온 파티가 서로 앞지르지 않게). 화면만 보고하는 칸(rep)은 그대로 둠. V7의 판만 */
  const LINE_NEAR = 1.5, slotPt = i => { const M = LMAP(), k = Math.min(i, M.lineMax); return [M.line0[0] + M.lineStep[0] * k, M.line0[1] + M.lineStep[1] * k]; };
  function lobQueue(s) {
    const LS = s.lob, S = LS && LS.slots, T = s.tick; if (!TV7(s) || !S) return; const vt = LS.vt; delete LS.vt;
    for (const a of s.advs) { const L = a.lob; if (L && L.sh && L.sh.t1 <= T) { L.pos = L.sh.to.slice(); delete L.sh; } }
    if (!S.length) return; const fix = new Set(), Q = [];
    for (let i = 0; i < S.length; i++) { if (S[i] == null) continue; const a = s.advs.find(x => x.id === S[i]), L = a && a.lob, c = L && L.slot === i ? L.cur : null, wk = !!c && c.k === 'walk' && c.slot != null;
      if (!c || !(wk || c.k === 'serve' || c.k === 'waitFor')) { fix.add(i); continue; } Q.push({ a, L, c, wk, i, late: wk && c.t1 - T > LINE_NEAR ? 1 : 0 }); }
    Q.sort((x, y) => x.late - y.late || x.i - y.i); let j = 0; for (const q of Q) { while (fix.has(j)) j++; q.n = j++; }
    if (Q.every(q => q.n === q.i)) return;
    for (const q of Q) S[q.i] = null; for (const q of Q) { while (S.length <= q.n) S.push(null); S[q.n] = q.a.id; }
    for (const q of Q) if (q.n !== q.i) { const L = q.L, c = q.c, to = slotPt(q.n); L.slot = q.n;
      if (q.wk) { const t0 = Math.max(T - 1, c.t0), p = lobPos(s, L, t0); c.from = p; c.t0 = t0; c.to = to; c.slot = q.n; c.t1 = t0 + lobWalk(p, to); }
      else { const t0 = Math.max(T - 1, Math.min(T, vt != null ? vt : T), c.t0 != null ? c.t0 : T - 1), p = lobPos(s, L, t0), d = lobWalk(p, to); if (d > 1e-6) L.sh = { from: p, to, t0, t1: t0 + d }; else { L.pos = to; delete L.sh; } } }
    slotsTrim(S);
  }
  function lobMend(s) {   // 불러온 판: 잡은 사람이 로비에 없는 칸을 풂
    const LS = s.lob; if (!LS || !TV7(s)) return; for (const a of s.advs) if (a.state === 'away' && a.lob && !a.lob.out && [a.lob.cur].concat(a.lob.run).some(z => z && z.k === 'stroll')) a.outT = LEAVING;   /* 220절 나: 문으로 가던 나들이도 문을 나간 때부터 셈 */
    if (!LS.slots) return; const S = LS.slots, R = LS.rep || [];
    for (let i = 0; i < S.length; i++) if (S[i] != null && !R.some(r => r.i === i && r.aid === S[i]) && !s.advs.some(a => a.id === S[i] && a.alive && a.lob && a.lob.slot === i)) S[i] = null;
    slotsTrim(S);
  }
  /* 213절 (V-57 · 42-668 · 42-673): 로비의 사람은 늘 걸어서 — 쉬던 사람에게 일을 걸 때 시작 시각(L.t)을 지금으로 고침. 전에는 「앞 단계가 끝난 때」부터 걸은 것으로 셈해, 오래 쉰 사람은 걷지 않고 이미 접수대 앞에 있었음.
     밖에 있던 사람(막 나은 사람 · 나들이에서 온 사람)은 문 밖에서 시작. V7의 판만(끈 판의 기준값은 그대로) */
  function lobWake(s, L) {
    if (!TV7(s) || L.cur || L.run.length) return;
    if (L.out || (!L.spot && !L.busy && !L.arrive)) { L.pos = LMAP().doorOut.slice(); L.sit = false; L.out = false; L.spot = null; }
    L.t = Math.max(L.t, s.tick);
  }
  const lobAtDoor = L => { const d = LMAP().doorOut; return !L.spot && L.pos[0] === d[0] && L.pos[1] === d[1]; };
  /* 225절 (42-385 ④ · 42-698 · VN-11): 앉아서 먹고 → 버프 → 출발. 주문(값 · 재료 · 자리의 수)은 떠날 의뢰를 잡은 때 그대로 · 버프는 다 먹은 때. 새 침공을 켠 V7의 판만(eatBeats 0이면 앞의 규칙)
     x.eat = { 사람: { st, val, name, tier(요리의 효과), pay(값을 돌려줄 때) } } — 아직 먹지 않은 사람 · x.eatT = 마지막 사람이 다 먹은(그만둔) 때 */
  const mealV = (s, k, d) => { const v = Object.assign({}, (GD.balance || {}).meal || {}, s.cfg.meal || {})[k]; return v != null ? +v : d; };
  const eatOn = s => TV7(s) && TD(s) && RTON(s) /* 새 침공을 켠 V7의 판(217절부터의 새 게임)만 — 옛 침공으로 이어 하는 판은 앞의 규칙 */ && mealV(s, 'eatBeats', 0) > 0;
  const eatX = (s, uid) => s.active.find(y => y.uid === uid);
  function eatSeat(s, a) {   // 빈 자리: 같은 일행이 앉은 테이블 먼저 → 접수대에서 들렀다 문으로 가는 길이 가장 짧은 자리
    const L = a.lob, held = new Set(), tab = new Set(), x = eatX(s, L.uid), T = s.tick; for (const b of s.advs) if (b !== a && b.lob && b.lob.spot && b.lob.spot.k === 'seat') { held.add(b.lob.spot.key); if (x && x.party.includes(b.id)) tab.add(b.lob.spot.key); }
    const A = lobbySeats(s), tabs = new Set(A.filter(z => tab.has(z.key)).map(z => z.tab)), fr = A.filter(z => !held.has(z.key)); if (!fr.length) return null; const p = lobPos(s, L, T);
    return fr.map(z => ({ z, d: lobWalk(p, z.ap) + lobWalk(z.ap, LMAP().doorIn) - (tabs.has(z.tab) ? 100 : 0) })).sort((q, r) => q.d - r.d)[0].z; }
  function loitFree(s, a) { const held = new Set(); for (const b of s.advs) if (b !== a && b.lob && b.lob.spot && b.lob.spot.k === 'loit') held.add(b.lob.spot.i); const p = lobPos(s, a.lob, s.tick), F = LMAP().loiter.map((q, i) => ({ i, d: lobWalk(p, q) })).filter(q => !held.has(q.i)).sort((q, r) => q.d - r.d)[0]; return F ? { k: 'loit', i: F.i } : { k: 'in' }; }
  function eatDone(s, a, t) {   // 다 먹음 → 버프
    const x = eatX(s, a.lob.uid), e = x && x.eat && x.eat[a.id]; if (!e) return; delete x.eat[a.id]; if (!Object.keys(x.eat).length) delete x.eat; x.eatT = Math.max(x.eatT || 0, t);
    if (x.dishBy) x.dishBy[a.id] = { st: e.st, val: e.val, name: e.name, tier: e.tier }; else { x.dishSt = e.st.slice(); x.dishVal = e.val; } x.dish = x.dish || e.name; x.ateIds.push(a.id); x.ate = (x.ate || 0) + 1; const E = s.stats.eat = s.stats.eat || { ok: 0, no: 0 }; E.ok++; mealGrow(s, a, e.st); }
  function eatFail(s, a, t) {   // 자리가 없어 먹지 못하고 떠남: 받은 돈을 돌려줌(계약의 지원으로 낸 몫은 금고로) · 버프 없음 · 재료는 돌아오지 않음
    const x = eatX(s, a.lob.uid), e = x && x.eat && x.eat[a.id]; if (!e) return; delete x.eat[a.id]; const left = Object.keys(x.eat).length; if (!left) delete x.eat; x.eatT = Math.max(x.eatT || 0, t); const E = s.stats.eat = s.stats.eat || { ok: 0, no: 0 }; E.no++;
    const p = e.pay; if (p) { const sup = p.sup || 0; a.wallet += p.price - sup; s.gold += sup - p.inc; s.month.meal -= p.inc; const md = s.month.dishes || {}; if (md[e.name] > 0) md[e.name]--; if (p.w === s.week && s.seatUsed > 0) s.seatUsed--; if (sup && a.contract) { a.contract.supMonth = Math.max(0, (a.contract.supMonth || 0) - sup); s.month.csup = (s.month.csup || 0) + sup; } }
    const pl = (x.prep || []).find(l => l.id === a.id && l.item === 'meal'); if (pl) { pl.n = 0; pl.why = 'full'; }   // 원정 목록의 「밥: 안 먹음」
    const L = s.log.find(l => l.goUid === x.uid); if (L) { const n = (x.ate || 0) + left; L.text = L.text.replace(/ \(출발 전 (.*) \d+명\)$/, (m, d) => n ? ` (출발 전 ${d} ${n}명)` : ''); } }
  function eatPoll(s, a, T) {   // 자리를 기다림 · 일행을 기다림
    const L = a.lob, c = L.cur; if (c.k === 'mseat') { const z = eatSeat(s, a); if (z) { L.spot = { k: 'seat', key: z.key }; c.seat = true; c.t1 = Math.max(c.t0, T); } else if (T >= c.w0 + mealV(s, 'waitBeats', 4)) { c.fail = true; c.t1 = Math.max(c.t0, T); } }
    else if (c.k === 'gather') { const x = eatX(s, c.uid); if (!x || !x.eat) c.t1 = Math.max(c.t0, (x && x.eatT) || 0); } }
  const outDoor = s => { const v = (s.cfg.trip || {}).outDoor; return v != null ? v : 4; };   // 220절 나 (42-689): 나들이에서 문 밖에 있는 박자(trip,outDoor) [임시 이름]
  const lobRest = a => { const L = a.lob; return !!(L && !L.out && (L.busy || (L.spot && !L.cur && !L.run.length))); };   // 220절 나: 제 자리에서 쉬는 사람, 또는 접수대의 일(보고 · 술 주문 · 등록)을 하는 사람 — 그 일을 마친 접수대에서 바로 문으로 나감(들어오던 문 앞에서 돌아서지 않음)
  function lobStroll(s, a) {   // 213절 나: 마을로 놀러 나감 — 하던 로비의 일(보고 · 등록 · 술)을 마치고 문으로 걸어 나감
    const L = a.lob, M = LMAP(); if (!TV7(s) || !TD(s) || !L || L.out) return false;
    if (L.busy) L.run = L.run.filter(st => st.k !== 'settle'); else if (L.cur || L.run.length) lobCut(s, a); else L.t = Math.max(L.t, s.tick);
    L.run = L.run.concat(L.sit && !L.run.some(st => st.k === 'up') && !(L.cur && L.cur.k === 'up') ? [{ k: 'up' }] : [], L.slot != null && !L.run.some(st => st.k === 'unslot') ? [{ k: 'unslot' }] : [], [{ k: 'walk', to: M.doorIn }, { k: 'walk', to: M.doorOut }, { k: 'stroll' }]); L.spot = null; return true;
  }
  const lobFreeSpot = a => { if (a.lob) a.lob.spot = null; };
  function lobGo(s, x, party, ate) {   // 떠나는 일 — 대표(파티의 첫 사람)는 응대(밥 · 처음 온 주의 등록을 더해), 동료는 대표의 응대가 끝나기를 줄에서 기다림 → 줄 → 문 안 → 문 밖
    const M = LMAP(), lead = party[0], eid = 'go' + x.uid;
    for (const a of party) {
      const L = a.lob || lobInit(s, a, a.joined === s.week && !a.lob);
      if (L.cur || L.run.length) lobCut(s, a); else lobWake(s, L);   /* 213절 가 */
      const isNew = !L.reg && a.joined === s.week;
      const run = [];
      if (L.pos[0] === M.doorOut[0] && L.pos[1] === M.doorOut[1] && !L.spot) run.push({ k: 'walk', to: M.doorIn });   // 막 온 사람: 문 밖 → 문 안
      if (L.sit) run.push({ k: 'up' });
      run.push({ k: 'slot' });
      if (a === lead) run.push({ k: 'serve', kind: 'go', eid, dur: serveB(s) * (1 + (ate ? 1 : 0)) + (isNew ? M.greet : 0) });   // 식사는 대표에게만 한 번 더(11장 3) · 처음 온 주는 등록 인사도 같은 응대에
      else { if (isNew) run.push({ k: 'serve', kind: 'greet', eid: 'gr' + a.id + '_' + x.uid, dur: M.greet }); run.push({ k: 'waitFor', eid }); }
      run.push({ k: 'unslot' }); if (x.eat) run.push(x.eat[a.id] ? { k: 'mseat', uid: x.uid } : { k: 'wspot' }, { k: 'gather', uid: x.uid }, { k: 'up', ifSit: true });   /* 225절: 줄에서 나와 자리로 → 먹음 → 일행이 모두 다 먹으면 → 일어나 문으로 */
      run.push({ k: 'walk', to: M.doorIn }, { k: 'walk', to: M.doorOut }, { k: 'out', uid: x.uid });
      L.run = L.run.concat(run); L.busy = null; L.reg = true; L.spot = null; L.uid = x.uid;
    }
  }
  function lobBack(s, x, party) {   // 돌아오는 일(결정 42-169) — 문 밖 → 문 안 → 줄 → 대표의 보고 → 마침(afterReturn) → 자리. 다친 사람 · 쓰러진 사람은 로비로 오지 않음(지금 화면과 같게)
    const M = LMAP(), who = party.filter(a => a && a.alive && a.state === 'town'); if (!who.length) return;
    const lead = who[0], eid = 'bk' + x.uid;
    for (const a of who) {
      const L = lobInit(s, a, true); L.pos = M.doorOut.slice(); L.sit = false; L.spot = null; L.cur = null; L.t = s.tick; L.busy = 'back'; L.out = false; L.uid = x.uid; L.reg = true;
      L.run = [{ k: 'walk', to: M.doorIn }, { k: 'slot' }, a === lead ? { k: 'serve', kind: 'back', eid, dur: serveB(s) } : { k: 'waitFor', eid }, { k: 'unslot' }, { k: 'finish' }, { k: 'settle' }];
    }
  }
  function lobAtDesk(s, a) {   // 99절 (P-30): 리나와 말하는 사람 — 접수대 앞(줄의 첫 칸 line0)에 서 있음 · 줄의 칸은 잡지 않음 · 등록을 마친 셈 · 다음 박자부터 자리를 고름(lobbyBeat의 settle) · 101절: 「다 들어옴」에서만 부름 · 단계에 「막 찾아옴」(arrive)
    const M = LMAP(); a.lob = null; const L = lobInit(s, a, true); L.pos = M.line0.slice(); L.reg = true; L.t = s.tick; L.arrive = true; return L;
  }
  function tutInDone(s, a) {   // 101절: 「아직 문 밖」 표를 풂 — 켠 판은 접수대 앞(걸어온 뒤와 같은 자리) · 끈 판은 표만 지움(화면의 옛 길이 그림)
    if (!a || !a.tutIn) return; delete a.tutIn; if (TD(s) && a.alive && a.state === 'town') lobAtDesk(s, a);
  }
  function tutEnter(s, aid, done) {   // 101절 · 화면(유키)이 부름: done 없이 = 들어오기 시작 → 길(문 밖 → 문 안 → 접수대 앞)을 돌려줌 · done true = 다 들어옴 → 표를 풀고 lobbyOf를 돌려줌
    const a = s.advs.find(x => x.id === aid); if (!a) return null;
    if (done) { tutInDone(s, a); return TD(s) ? lobbyOf(s, aid) : { ph: 'in' }; }
    const M = LMAP(), P = [M.doorOut, M.doorIn, M.line0], legs = [];
    for (let i = 1; i < P.length; i++) { const b = lobWalk(P[i - 1], P[i]); legs.push({ from: P[i - 1].slice(), to: P[i].slice(), beats: b, sec: b * 30 / 70 }); }   // sec = 1배속의 초(한 주 70박자 = 30초)
    return { tutIn: !!a.tutIn, from: P[0].slice(), at: P[P.length - 1].slice(), legs, beats: legs.reduce((x, l) => x + l.beats, 0), sec: legs.reduce((x, l) => x + l.sec, 0) };
  }
  function tutInBeat(s) {   // 101절 · stepBeat(박자마다 · 끈 판 · 켠 판): 화면 없이 도는 판의 풂 — 원정을 떠났거나 죽음(ⓐ) · 둘째는 T2 완료 창을 닫은(tutAck) 뒤(ⓑ) · 튜토리얼이 없거나 끝남
    const R = s.tutR;
    for (const a of s.advs) if (a.tutIn) {
      if (!a.alive || a.state !== 'town' || !R || R.end) { tutInDone(s, a); continue; }
      if (R.aid === a.id && (!R.seq || (R.ack && R.ack.T2))) tutInDone(s, a);
    }
  }
  function lobGreet(s, a) { const M = LMAP(), L = lobInit(s, a, true); L.busy = 'greet'; L.reg = true; L.run = [{ k: 'walk', to: M.doorIn }, { k: 'slot' }, { k: 'serve', kind: 'greet', eid: 'gr' + a.id, dur: M.greet }, { k: 'unslot' }, { k: 'free' }, { k: 'settle' }]; }
  function lobDrink(s, a) {   // 술 주문(결정 42-175 — 같은 줄): 놀 거리로 술을 산 박자(funBeat)에 줄로 감 — 사서 받는 동안은 새 의뢰서를 잡지 않음
    const L = lobInit(s, a, false); lobWake(s, L);   /* 213절 가 */
    L.busy = 'drink'; L.run = [].concat(TV7(s) && lobAtDoor(L) ? [{ k: 'walk', to: LMAP().doorIn }] : [], L.sit ? [{ k: 'up' }] : [], [{ k: 'slot' }, { k: 'serve', kind: 'drink', eid: 'dr' + a.id + '_' + s.week + (TV7(s) ? '_' + s.tick : '') /* 213절: 한 주에 두 번째 주문이 앞 주문의 「이미 끝난 때」를 물려받아 걷지 않고 끝났음 */, dur: serveB(s) }, { k: 'unslot' }, { k: 'free' }, { k: 'settle' }]);
    L.spot = null;
  }
  function lobStart(s, a, st) {   // 단계를 시작: 시작 박자는 앞 단계가 끝난 박자(L.t — 소수) · 끝 박자를 알면 t1
    const L = a.lob, M = LMAP(), T = L.t, c = Object.assign({ t0: T, t1: null }, st); L.arrive = false;   // 101절: 다음 단계를 시작하면 「막 찾아옴」이 끝남
    if (st.k === 'walk') { c.from = L.pos.slice(); c.to = st.to.slice(); c.t1 = T + lobWalk(c.from, c.to); }
    else if (st.k === 'slot') { const S = lobS(s).slots; if (L.slot != null && TV7(s)) { S[L.slot] = null; L.slot = null; }   /* 211절: 리나와 이야기하는 중에 새 일이 걸리면(lobCut이 그 응대를 기다림) 앞의 칸을 쥔 채 새 칸을 잡아 앞의 칸이 막혔음 — V7의 판만(끈 판의 기준값은 그대로) */ let i = S.indexOf(null); if (i < 0) { i = S.length; S.push(null); } S[i] = a.id; L.slot = i; const k = Math.min(i, M.lineMax); c.k = 'walk'; c.slot = i; c.from = L.pos.slice(); c.to = [M.line0[0] + M.lineStep[0] * k, M.line0[1] + M.lineStep[1] * k]; c.t1 = T + lobWalk(c.from, c.to); }
    else if (st.k === 'up') { c.t1 = T + (st.ifSit && !L.sit ? 0 : M.standUp); }
    else if (st.k === 'mseat') { if (c.w0 == null) c.w0 = T; const z = eatSeat(s, a); if (z) { L.spot = { k: 'seat', key: z.key }; c.seat = true; c.t1 = T; } else if (!st.at) { L.spot = loitFree(s, a); c.go = true; c.t1 = T; } }   // 225절
    else if (st.k === 'wspot') { L.spot = loitFree(s, a); c.t1 = T; }
    else if (st.k === 'eat') { c.t1 = T + mealV(s, 'eatBeats', 3); }
    else if (st.k === 'gather') { L.cur = c; eatPoll(s, a, T); }
    else if (st.k === 'idle') { c.t1 = T + st.d; }
    else if (st.k === 'serve') { const D = lobS(s).desk; D.q.push({ id: st.eid, aid: a.id, arr: T, dur: st.dur, kind: st.kind, t0: null, t1: null }); }
    else if (st.k === 'waitFor') { /* 대표의 응대가 끝날 때까지 */ }
    else c.t1 = T;   // unslot · out · finish · free · settle — 그 자리에서
    L.cur = c;
  }
  function lobEnd(s, a) {   // 단계를 마침
    const L = a.lob, c = L.cur; if (L.sh) { L.pos = lobPos(s, L, c.t1); delete L.sh; }   /* 220절 가: 당겨 서다가 제 일이 끝남 */ L.t = c.t1; L.cur = null;
    if (c.k === 'walk') { L.pos = c.to.slice(); if (c.sitAt) L.sit = true; }
    else if (c.k === 'up') { L.sit = false; if (c.ifSit) L.spot = null; }
    else if (c.k === 'mseat') { if (c.seat) L.run.unshift({ k: 'walk', to: spotPt(s, L.spot), sitAt: true }, { k: 'eat', uid: c.uid }); else if (c.go) L.run.unshift({ k: 'walk', to: spotPt(s, L.spot) }, { k: 'mseat', uid: c.uid, w0: c.w0, at: true }); else eatFail(s, a, c.t1); }   // 225절
    else if (c.k === 'wspot') L.run.unshift({ k: 'walk', to: spotPt(s, L.spot) });
    else if (c.k === 'eat') eatDone(s, a, c.t1);
    else if (c.k === 'unslot') { if (L.slot != null) { lobS(s).slots[L.slot] = null; L.slot = null; if (TV7(s)) lobS(s).vt = L.t; /* 220절: 칸이 빈 때 */ } const S = lobS(s).slots; while (S.length && S[S.length - 1] === null) S.pop(); }
    else if (c.k === 'out') { L.out = true; lobOut(s, c.uid); }
    else if (c.k === 'stroll') { L.out = true; a.outT = L.t + outDoor(s) - 1; }   /* 213절 나 · 220절 나 (42-689): 나들이의 길이는 문을 나간 이때부터(−1: funBeat가 돌려보낸 다음 박자의 lobbyBeat에서 걸어 들어오므로) */
    else if (c.k === 'finish') { L.busy = null; afterReturn(s, a); }
    else if (c.k === 'free') L.busy = null;
    else if (c.k === 'settle') { const sp = spotFree(s, a); L.spot = sp; L.run.unshift({ k: 'walk', to: spotPt(s, sp), sitAt: sp.k === 'seat' }); }
  }
  function lobOut(s, uid) {   // 파티의 마지막 사람이 문을 나간 박자 = 원정의 0 (박자는 올림 — nqBeat가 그 박자부터 셈)
    const x = s.active.find(y => y.uid === uid); if (!x || x.goT !== LEAVING) return;
    const P = x.party.map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive);
    if (!P.every(a => a.lob && a.lob.out && a.lob.uid === uid)) return;
    const T = Math.ceil(Math.max(...P.map(a => a.lob.t)) - 1e-9), sh = T - x.startT;
    x.goT = T; x.startT = T; x.deadT += sh; x.back = Math.floor(x.deadT / BPW(s));
  }
  const lobServer = (s, eid) => s.advs.some(b => b.lob && [b.lob.cur].concat(b.lob.run).some(z => z && z.k === 'serve' && z.eid === eid));   // 186절: 이 응대를 맡은 사람이 아직 로비에 있는가
  function lobStepAll(s) {   // 박자마다: 끝난 단계를 마치고 다음 단계를 시작 — 응대의 줄이 풀리면 다시(더 움직일 것이 없을 때까지)
    const T = s.tick, D = lobS(s).desk; let moved = true, guard = 0;
    while (moved && guard++ < 50) {
      moved = false;
      for (const a of s.advs) { const L = a.lob; if (!L) continue;
        for (let g = 0; g < 40; g++) {
          if (L.cur) {
            if (L.cur.k === 'serve' && L.cur.t1 == null) { const e = D.q.find(z => z.id === L.cur.eid); if (e && e.t1 != null) L.cur.t1 = e.t1; }
            if (L.cur.k === 'waitFor' && L.cur.t1 == null) { const e = D.q.find(z => z.id === L.cur.eid); if (e && e.t1 != null) L.cur.t1 = Math.max(L.cur.t0, e.t1);
              else if (!e && TV7(s) && !lobServer(s, L.cur.eid)) L.cur.t1 = Math.max(L.cur.t0, T); }   /* 186절 (1호-18 ㉡ · V-43 · 42-566): 보고할 대표가 떠났으면(수행 · 정찰 · 작전) 그 자리에서 마친 것으로 — V7의 판에서만 */
            if (L.cur.t1 == null && (L.cur.k === 'mseat' || L.cur.k === 'gather')) eatPoll(s, a, T);   /* 225절 */
            if (L.cur.t1 == null || L.cur.t1 > T) break;
            lobEnd(s, a); moved = true;
          }
          if (!L.cur && L.run.length) { lobStart(s, a, L.run.shift()); moved = true; continue; }
          break;
        } }
      const ready = D.q.filter(e => e.t0 == null && e.arr <= T).sort((x, y) => x.arr - y.arr || x.aid - y.aid);   // 리나는 한 번에 한 사람 · 줄에 닿은 차례
      for (const e of ready) { e.t0 = Math.max(e.arr, D.free); e.t1 = e.t0 + e.dur; D.free = e.t1; moved = true; }
    }
  }
  function lobbyBeat(s) {   // stepBeat: nqBeat 앞
    if (!TD(s)) return;
    const W = BPW(s), seats = new Set(lobbySeats(s).map(z => z.key)), walkIn = TV7(s) && s.advs.some(b => b.lob);   // walkIn: 213절 — 판이 이미 돌고 있으면 처음 쥐는 사람도 문으로 들어옴
    for (const a of s.advs) {
      if (!a.alive) { if (a.lob && a.lob.slot != null) { lobS(s).slots[a.lob.slot] = null; a.lob.slot = null; /* 211절: 한 번만 — 뒤에 그 칸을 잡은 사람의 것을 지우지 않게 */ } if (a.lob) { a.lob.spot = null; a.lob.run = []; a.lob.cur = null; } continue; }
      if (a.tutIn) continue;   // 101절: 아직 문 밖(화면이 들이는 중) — 자리를 만들지 않음
      if (lobGone(a)) { if (a.lob) lobLeave(s, a); continue; }   /* 211절 (K-117): 정찰 · 작전에 나간 사람은 로비에 없음 — 자리도 술 주문의 차례도 쥐지 않음 */
      if (a.state === 'injured' && a.lob && !a.lob.out && a.lob.busy !== 'back' && (a.lob.cur || a.lob.run.length) && TV7(s)) { lobCut(s, a); if (!a.lob.cur) a.lob.busy = null; }   /* 213절 라: 방어전에서 다친 사람은 하던 로비의 일(술 주문 · 자리 찾기)을 그만두고 나감 — 전에는 다친 채로 줄에 서 있기도 했음 */
      if (a.state !== 'town') { if (a.lob && !a.lob.cur && !a.lob.run.length) { a.lob.spot = null; a.lob.out = true; } continue; }   // 원정 · 부상: 로비에 없음
      if (!a.lob) { if (a.joined === s.week) lobGreet(s, a); else if (walkIn) lobReturn(s, a); else lobInit(s, a, false); continue; }   // 처음 쥠: 막 온 사람은 등록(같은 줄 · 42-175) · 그 밖은 자리에
      const L = a.lob;
      if (!L.cur && !L.run.length && !L.busy) {
        if (L.out || !L.spot) { if (L.out) L.pos = LMAP().doorOut.slice(); L.out = false; L.sit = false; L.t = s.tick; L.run = (TV7(s) && lobAtDoor(L) ? [{ k: 'walk', to: LMAP().doorIn }] : []).concat([{ k: 'settle' }]); }   // 옛 길 · 부상에서 돌아와 로비에 들어옴(묶이지 않음)
        else if (L.spot.k === 'seat' && !seats.has(L.spot.key)) { L.spot = null; L.sit = false; L.t = s.tick; L.run = [{ k: 'settle' }]; }   // 앉은 자리의 테이블이 치워짐 → 다시 고름
      }
    }
    lobStepAll(s); lobRepBeat(s); lobQueue(s);
    { const D = lobS(s).desk; if (D.q.length > 40) D.q = D.q.filter(e => !(e.t1 != null && e.t1 < s.tick - 2 * W)); }   // 마친 응대는 동료가 읽고 난 뒤(두 주 지나) 버림
  }
  function lobPeek(s, a, L, T) {   // 105절 답 2 (P-38 · 결정 42-206): 화면의 지금(T = 박자 + 박자 사이의 몫)에 이미 시작된 단계를 미리 셈 — 규칙의 상태는 건드리지 않음(읽기만). 규칙은 단계를 박자가 찰 때 넘기므로(lobStepAll) 다음 다리를 화면이 늦게 알던 것
    const c = L.cur; let pos = (L.sh ? lobPos(s, L, c && c.t1 != null ? c.t1 : T) : L.pos).slice(), sit = L.sit, t = L.t;
    if (c) { if (c.t1 == null || c.t1 > T) return null; if (c.k === 'walk') { pos = c.to.slice(); if (c.sitAt) sit = true; } else if (c.k === 'up') sit = false; else if (c.k === 'out') return null; t = c.t1; }
    else if (!L.run.length) return null;
    const M = LMAP(); let spotPk = null;
    for (let i = 0; i < L.run.length && i < 16; i++) {
      const st = L.run[i]; let n = null;
      if (st.k === 'walk' || st.k === 'settle' || st.k === 'slot') {
        let to = st.to, sitAt = !!st.sitAt, spot = null, slot = null;
        if (st.k === 'settle') { spot = spotFree(s, a); to = spotPt(s, spot); sitAt = spot.k === 'seat'; }   // 규칙이 그 박자에 고를 자리(지금 고르면 같음 — 그사이 남이 먼저 쥐면 다를 수 있음)
        else if (st.k === 'slot') { const S = lobS(s).slots; slot = S.indexOf(null); if (slot < 0) slot = S.length; const k = Math.min(slot, M.lineMax); to = [M.line0[0] + M.lineStep[0] * k, M.line0[1] + M.lineStep[1] * k]; }
        n = { k: 'walk', from: pos.slice(), to: to.slice(), t0: t, t1: t + lobWalk(pos, to), sitAt, spot, slot };
      } else if (st.k === 'up' && st.ifSit && !sit) continue; else if (st.k === 'mseat' || st.k === 'wspot') { const z = st.k === 'mseat' ? eatSeat(s, a) : null; spotPk = z ? { k: 'seat', key: z.key } : st.at ? null : loitFree(s, a); if (!spotPk) return { k: 'mseat', from: pos, to: pos, t0: t, t1: null, sit }; const to = spotPt(s, spotPk); n = { k: 'walk', from: pos.slice(), to: to.slice(), t0: t, t1: t + lobWalk(pos, to), sitAt: !!z, spot: spotPk, slot: null };   /* 225절 */
      } else if (st.k === 'eat') n = { k: 'eat', from: pos.slice(), to: pos.slice(), t0: t, t1: t + mealV(s, 'eatBeats', 3), spot: spotPk }; else if (st.k === 'gather') return { k: 'gather', from: pos, to: pos, t0: t, t1: null, sit, spot: spotPk };
      else if (st.k === 'up') n = { k: 'up', from: pos.slice(), to: pos.slice(), t0: t, t1: t + M.standUp };
      else if (st.k === 'idle') n = { k: 'idle', from: pos.slice(), to: pos.slice(), t0: t, t1: t + st.d };   /* 213절: 자리를 적지 않아 화면이 앞 걸음의 출발점으로 읽었음(시설에 다녀올 때 한 박자 깜빡임) */
      else if (st.k === 'serve' || st.k === 'waitFor') return { k: st.k, from: pos, to: pos, t0: t, t1: null, sit, kind: st.kind || null };   // 응대가 시작되는 때는 리나의 줄이 정함 — 그 자리에 서 있음
      else if (st.k === 'out') return { k: 'out', from: pos, to: pos, t0: t, t1: null, sit: false };
      else continue;   // unslot · free · finish — 그 자리에서(움직임 없음)
      if (n.t1 > T) return Object.assign(n, { sit: n.k === 'up' || n.k === 'eat' ? sit : false });
      if (n.k === 'walk') { pos = n.to.slice(); if (n.sitAt) sit = true; } else if (n.k === 'up') sit = false; t = n.t1;
    }
    return { k: 'rest', from: pos, to: pos, t0: t, t1: null, sit };
  }
  const EATK = { eat: 1, gather: 1, mseat: 1 };   // 225절: 먹는 중 · 일행을 기다림 · 자리를 기다림 — 화면에는 앉음/섬으로, 무엇을 하는지는 meal에
  function lobbyOf(s, aid, T) {   // 105절 답 2: T(화면의 지금 · 박자)를 주면 규칙이 아직 넘기지 않은 단계도 그때의 것으로(lobPeek) — 없으면 지금처럼   // 화면이 읽음 — 지금 단계 { ph: walk | up | idle | serve | waitFor | stand | sit | out, from, to, t0, t1, pos, spot, sit, busy, slot }
    const a = s.advs.find(x => x.id === aid); if (a && a.tutIn && a.alive && TD(s)) { const M = LMAP(); return { ph: 'out', from: M.doorOut, to: M.doorOut, t0: s.tick, t1: null, pos: M.doorOut.slice(), spot: null, sit: false, busy: null, slot: null, uid: null, kind: 'tutIn', tutIn: true }; }   // 101절: 아직 문 밖 — 화면은 그리지 않음(들이는 장면만 · ruleSync는 건너뜀)
    if (!a || !a.lob) return null; const L = a.lob, c = L.cur;
    const pk = T != null && T >= s.tick - 1 ? lobPeek(s, a, L, T) : null;
    if (pk) { const eat = EATK[pk.k], ph = pk.k === 'rest' || eat ? (pk.sit ? 'sit' : 'stand') : pk.k; return { ph, meal: eat ? pk.k : null, from: pk.from || pk.to || L.pos, to: pk.to || pk.from || L.pos, t0: pk.t0, t1: pk.t1, pos: pk.to || L.pos, spot: pk.spot || L.spot, sit: pk.k === 'rest' || eat ? pk.sit : L.sit, busy: L.busy, slot: pk.slot != null ? pk.slot : L.slot, uid: L.uid, kind: pk.kind || null, peek: true }; }
    if (L.sh && (T != null ? T : s.tick) < L.sh.t1) { const h = L.sh; return { ph: 'walk', sv: c ? c.k : null, from: h.from, to: h.to, t0: h.t0, t1: h.t1, pos: lobPos(s, L, T != null ? T : s.tick), spot: null, sit: false, busy: L.busy, slot: L.slot, uid: L.uid, kind: (c && c.kind) || null }; }   /* 220절 가: 줄에서 당겨 서는 중 — sv = 하던 일(serve · waitFor) */
    const eat = c && EATK[c.k], ph = eat ? (L.sit ? 'sit' : 'stand') : c ? c.k : L.out ? 'out' : L.sit ? 'sit' : 'stand';
    return { ph, meal: eat ? c.k : null, from: c && c.from ? c.from : L.pos, to: c && c.to ? c.to : L.pos, t0: c ? c.t0 : L.t, t1: c ? c.t1 : null, pos: lobPos(s, L, s.tick), spot: L.spot, sit: L.sit, busy: L.busy, slot: L.slot, uid: L.uid, kind: (c && c.kind) || (L.arrive ? 'arrive' : null) };   // 101절: arrive = 막 찾아옴(이름표 「도착」 · busy 아님)
  }
  const lobbyDesk = s => (s.lob ? { free: s.lob.desk.free, q: s.lob.desk.q.map(e => Object.assign({}, e)) } : null);   // 화면: 리나의 줄(누가 · 언제부터 · 언제까지)
  function nqLaunch(s, q, party, o) {   // ③-G 떠남 · 55절: o.big = 큰일 (보스 · 준비해서 가는 종이): 원정 x = { uid, q, party, startT, deadT, i, cs, mats, ev, rates }
    for (const m of party) if (m.tutIn) tutInDone(s, m);   // 101절 ⓐ: 아직 문 밖인 사람을 보냄 → 들어온 셈(켠 판은 접수대 앞에서 떠남 — 시간이 선 동안 걸어 들어온 사람의 판과 같게)
    const w0 = party.map(m => m.wallet), C = CB.C, price = C.potionPrice[0]; EATPAY = null;
    const pv = prepOn(s) ? prepBuy(s, q, party, !!(o && o.big) || q.boss != null) : null;   // 55절: 사는 판단 (prep,on 0이면 옛 규칙)
    const ml = pv || nqMeal(s, q, party);
    const DB = ml.dishBy ? Object.fromEntries(Object.entries(ml.dishBy).map(([id, c]) => [id, { st: c.st.slice(), val: c.val, name: c.d.name, tier: c.tier }])) : null;   // 5-25: 사람마다 먹은 밥
    for (const m of party) if (m.treat) { const d = DISH.find(z => z.name === m.treat.dish); if (d && DB) { DB[m.id] = { st: d.stats.slice(), val: d.val, name: d.name, tier: 1 }; if (!ml.dish) ml.dish = d; ml.eaters++; ml.ate.add(m.id); } else if (d && (!ml.eaters || (ml.dish && ml.dish.name === d.name))) { ml.dish = d; ml.eaters++; ml.ate.add(m.id); } m.treat = null; }   // 6-7: 얻어먹은 밥의 효과는 다음 원정에서
    let EAT = null; if (EATPAY && eatOn(s)) { for (const m of party) { const p = EATPAY[m.id], e = p && ml.ate.has(m.id) ? DB ? DB[m.id] : ml.dish && { st: ml.dish.stats.slice(), val: ml.dish.val, name: ml.dish.name, tier: 1 } : null; if (e) (EAT = EAT || {})[m.id] = Object.assign({}, e, { pay: p }); } } EATPAY = null; const eatN = EAT ? Object.keys(EAT).length : 0;   /* 225절: 아직 먹지 않은 사람 — 다 먹은 때 버프(eatDone) */
    for (const m of party) if (!(EAT && EAT[m.id])) mealGrow(s, m, DB ? (DB[m.id] && DB[m.id].st) : ml.dish && ml.ate.has(m.id) ? ml.dish.stats : null);   /* 116절 (meal,growEvery 0이면 아무것도 안 함) */
    if (!pv) for (const m of party) { const want = C.potionCarry[m.spend] - (s.R() < 0.5 ? 1 : 0), p0 = m.pots; while (m.pots < want && m.wallet >= price) { m.wallet -= price; m.pots++; } if (m.pots > p0 && (s.townUnlock || {}).potion) { (s.potLog = s.potLog || []).unshift({ w: s.week, id: m.id, n: m.pots - p0, price }); if (s.potLog.length > 30) s.potLog.length = 30; } }
    party.forEach((m, i) => { const c = m.contract; if (!c || s.week < c.start || s.week > c.end) return; const used = Math.max(0, Math.floor(w0[i] - m.wallet)), back = Math.min(used, Math.max(0, c.sup - (c.supMonth || 0))); if (back > 0) { if (EAT && EAT[m.id]) EAT[m.id].pay.sup = Math.min(back, EAT[m.id].pay.price); m.wallet += back; s.gold -= back; c.supMonth = (c.supMonth || 0) + back; ctLog(c, 'sup', back); s.month.csup = (s.month.csup || 0) - back; } });
    for (const m of party) { m.state = 'quest'; m.sub = 'idle'; m.until = s.week + 1; }
    const t0 = s.tick, TDX = TD(s);   // 92절: trip,door 1이면 원정은 「아직 문을 나가지 않음」(goT = LEAVING)으로 생기고, 파티의 마지막 사람이 문을 나간 박자에 startT · 기한 · 첫 걸음이 그 박자부터 (lobbyOut)
    const e = nqEst(s, q, party), wks = q.rq != null ? (o && o.weeks) || q.weeks || 1 : 1, dead = t0 + nqDead(s) * wks, QC = s.cfg.quest;   // 81절 리-규-A: 리퀘스트의 기한 = 한 주 × 그 리퀘스트의 주 (3-5의 10)
    const cb = chestBase(s, q), chest = q.boss == null && q.rq == null && QC.chestRate && s.R() < QC.chestRate ?   /* 81절: 리퀘스트는 상자를 굴리지 않음(3-5의 18) */ { amt: Math.round(cb * (0.85 + 0.3 * s.R())), base: cb } : null;   // 70절 5장: 양 = 그 종이의 계단의 값(틀 자료 chest) · 없으면 quest,chestAmt   // 48절 상-A: 게시판의 새 의뢰서만 · 30% · 양 ±15% (종이 · 어림셈에 안 보임 — 상-B)
    s.active.push(Object.assign({ nw: true, uid: s.uidNext++, q, party: party.map(m => m.id), rates: party.map(m => rateOf(s, m, q)), startT: t0, deadT: dead, ...(TDX ? { goT: LEAVING } : {}), acc: BPW(s) - SPW(s), mv: s.cfg.quest.moveFirst || 0, i: 0, cs: null, mats: 0, ev: [], down: {},
      start: s.week, weeks: wks, back: Math.floor(dead / BPW(s)), rate: Math.round((1 - e.risk) * 100), p: 1 - e.risk, chest, ate: ml.eaters, dish: ml.dish && ml.eaters ? ml.dish.name : null, ateIds: [...ml.ate], dishSt: ml.dish && ml.eaters ? ml.dish.stats.slice() : null, dishVal: ml.dish ? ml.dish.val : 0, inn: pv && pv.inn.length ? pv.inn.slice() : null, prep: pv ? pv.lines : null }, DB ? { dishBy: DB } : {}, EAT ? { eat: EAT } : {}, o && o.prepGo ? { prepGo: true } : {}, o && o.escort != null && party.some(m => m.id === o.escort) ? { escort: o.escort } : {}));   // 60절 동-E: x.escort = 선배 id
    if (EAT) { const x = s.active[s.active.length - 1], left = [...ml.ate].filter(id => !EAT[id]); x.ate = left.length; x.ateIds = left; if (!left.length) { x.dish = null; x.dishSt = null; } if (DB) for (const id in EAT) delete DB[id]; }
    if (QKN(s)) nqQkLaunch(s, s.active[s.active.length - 1], party, ml);   // 87절 묶음 2
    if (o && o.escort != null && party.some(m => m.id === o.escort)) { const E = s.stats.escort = s.stats.escort || { go: 0, ok: 0 }; E.go++; }
    if (TDX) lobGo(s, s.active.find(y => y.uid === s.uidNext - 1), party, ml.eaters > 0);   // 92절: 떠나는 일을 규칙이 진행
    log(s, `${J(names(party), '이', '가')} ${qn(q)} ${q.rq != null ? '리퀘스트' : '의뢰'}를 맡아 떠났습니다.${ml.eaters ? ` (출발 전 ${ml.dish.name} ${ml.eaters}명)` : ''}`, 'depart', eatN ? { who: party.map(x => x.name), goUid: s.uidNext - 1 } : { who: party.map(x => x.name) });
  }
  // 박자마다 칸을 지남 (명세 ②-I · 3-2 ~ 3-3): 몬스터 칸 = 전투 한 라운드 · 일 칸 = 그 능력치의 합만큼 깎음 · 함정 = 기교의 합만큼 깎고 5박자를 넘으면 모두 최대 체력의 30%
  // ---------- 48절 · 명세 2장: 보물상자 — 마지막 칸 뒤의 덤 (상-C ~ 상-L) ----------
  const chestStats = s => s.stats.chest = s.stats.chest || { met: 0, open: 0, skip: 0, late: 0, stone: 0 };
  function nqAllDone(s, x, up) {   // 모든 칸을 지남 → 상자가 있으면 열지 말지(상-D) → 성공
    const ch = x.chest; if (!ch || ch.state) { nqEnd(s, x, true); return; }
    const QC = s.cfg.quest, st = chestStats(s), lead = s.advs.find(a => a.id === x.party[0]) || up[0]; st.met++;
    const sum = up.reduce((t, a) => t + nqStat(s, a, 4, x), 0), K = (QC.chestOpenK || [2, 1.5, 1])[lead ? lead.risk : 1], need = sum > 0 ? Math.ceil((ch.base || QC.chestAmt || 80) / sum) : Infinity;
    if (x.deadT - s.tick >= stepsToBeats(s, need * K)) {   /* 70절 시-E · 5장: 상자의 양은 그 종이의 것(ch.base · 옛 저장은 설정값) */ ch.state = 'opening'; x.cs = { k: 'C', left: ch.amt, sum }; }
    else { ch.state = 'skip'; st.skip++; nqEnd(s, x, true); }
  }
  function nqChestBeat(s, x, up) {
    const ch = x.chest, st = chestStats(s);
    if (s.tick >= x.deadT) { ch.state = 'late'; st.late++; x.cs = null; nqEnd(s, x, true); return; }   // 상-F: 기한이 먼저 오면 상자만 못 엶
    x.cs.left -= x.cs.sum; if (x.cs.left > 1e-9) return;
    ch.state = 'open'; ch.open = true; st.open++; x.cs = null;
    const rr = s.R(), cS = s.cfg.quest.chestStone || 0, cC = s.cfg.quest.chestCoin || 0;   // 56절 동-B: 숫돌 → 옛 동전 → 그 틀의 소재 (굴림은 하나)
    if (rr >= cS && rr < cS + cC) {
      s.mats[COIN] = (s.mats[COIN] || 0) + 1; st.coin = (st.coin || 0) + 1; ch.got = COIN; if (!s.knownMats[COIN]) s.knownMats[COIN] = true;
      const lead = s.advs.find(a => a.id === x.party[0]) || up[0]; log(s, `${lead ? lead.name : ''} 파티가 보물상자에서 옛 동전을 찾았습니다.`, 'success');   // 동-C [임시 글]
    } else if (rr < cS) {   // 상-G: 여섯에 하나는 숫돌 · 아니면 그 틀의 주 소재 하나 (x.mats++와 같은 길)
      s.mats[ENH_STONE] = (s.mats[ENH_STONE] || 0) + 1; st.stone++; ch.got = ENH_STONE;
      if (!s.knownMats[ENH_STONE]) s.knownMats[ENH_STONE] = true;
      const lead = s.advs.find(a => a.id === x.party[0]) || up[0]; log(s, `${lead ? lead.name : ''} 파티가 보물상자에서 수선 숫돌을 찾았습니다.`, 'success');   // 상-J [임시 글]
    } else { x.mats++; ch.got = 'mat'; }
    nqEnd(s, x, true);
  }
  function nqBeat(s) {
    if (!NWQ(s)) return;
    for (const x of s.active.slice()) {
      if (!x.nw || x.end) continue;
      if (x.endWait) { if (s.tick >= x.endWait.t) nqEnd0(s, x, x.endWait.ok, x.endWait.why); continue; }   // 105절 답: 끝 장면의 박자가 다 차면 정산 · 돌아옴(칸 · 기한 · 전멸은 다시 보지 않음)
      if (x.goT != null && s.tick < x.goT) continue;   // 88절: 떠나는 중 — 첫 걸음 · 기한 · 칸은 문을 나간 뒤부터
      const party = x.party.map(id => s.advs.find(a => a.id === id)), up = party.filter(a => a && a.alive && !x.down[a.id]);
      if (!up.length) { nqEnd(s, x, false, 'wipe'); continue; }
      const opening = !!(x.cs && x.cs.k === 'C');   // 48절 상-E · 상-F: 상자를 여는 중 — 기한이 와도 성공 (아래의 「기한이 지나면 실패」보다 먼저)
      if (!opening && s.tick >= x.deadT) { nqEnd(s, x, false, 'time'); continue; }   // 70절 시-D: 기한은 마을 박자로 · 박자마다 봄
      x.acc = (x.acc != null ? x.acc : BPW(s) - SPW(s)) + SPW(s); if (x.acc < BPW(s)) continue; x.acc -= BPW(s);   // 70절 시-B · 시-C: 원정의 걸음 — 마을 박자마다 30을 쌓아 70이 차면 한 걸음 (정수로 · 옛 저장은 40에서)
      if (x.last) delete x.last;   /* 77절 타-규-C: 지난 걸음에 마친 칸의 기록은 다음 걸음이 오면 지움 */
      if (opening) { nqChestBeat(s, x, up); continue; }
      while (x.i < x.q.nodes.length && x.q.nodes[x.i].done) x.i++;
      if (x.i >= x.q.nodes.length) { nqAllDone(s, x, up); continue; }
      if (!x.cs && (x.mv || 0) > 0) { x.mv--; continue; }   /* 75절 조-A: 칸에 들어서기 전의 이동 — 걸음마다 하나 (옛 저장은 x.mv 없음 = 0) */
      const c = x.q.nodes[x.i], sn = seenOf(s);
      if (!x.cs) {   // 칸에 들어섬
        if (c.k === 'M') {
          const MON = MONq(s, x.q), enemies = [], waves = [];
          for (const wv of CB.wavesOf(c, MON)) { const ids = []; for (const k of wv) { ids.push(enemies.length); enemies.push(CB.monUnit(MON[k], k)); sn.mon[k] = true; } waves.push(ids); }   // 15-3: 그 몬스터를 만남
          const U = nqUnits(s, up, x); nqQkUnits(s, x, U); const st = CB.begin(U.map(u => Object.assign(u, { id: u.aid })), enemies, 0, x.qkRisk != null ? x.qkRisk : up[0].risk, { log: !s._noLog });   /* 87절 묶음 2: 버릇(꺼져 있으면 x.qkm · x.qkRisk 없음 = 지금 그대로) */   /* 77절 타-규-A: 걸음의 기록을 켬 (기록은 주사위를 쓰지 않음 — 결과는 그대로) */
          st.waves = waves; st.done = !waves.length;
          if (x.q.sure) { st.sure = true; for (const u of st.P) if (x.dodge && x.dodge[u.id]) u.dodge = true; }   // 81절 · 42-114: 꼭 해내는 리퀘스트 — 「피하는 중」은 원정이 끝날 때까지
          const m0 = CB.monUnit(MON[c.mon], c.mon);
          x.cs = { k: 'M', st, win: CB.fleeWin(U, m0, FRD.fleeBase), w0: 0, wi: -1, fled: 0 };
        } else if (c.k === 'W') x.cs = { k: 'W', left: c.amt, sum: up.reduce((t, a) => t + nqStat(s, a, c.stat, x), 0) };
        else { sn.trap[x.q.tid] = true; x.cs = { k: 'T', left: c.amt, t: 0, sum: up.reduce((t, a) => t + nqStat(s, a, 4, x), 0) }; }   // 15-2: 함정을 만남 (걸리든 풀든)
      }
      const cs = x.cs; let done = false;
      if (cs.k === 'M') {
        const st = cs.st;
        if (st.log) st.log.length = 0; else if (!s._noLog) st.log = [];   /* 77절 타-규-B: 기록은 지난 한 걸음 것만 (옛 저장의 싸움도 여기서 켬 · 봇 판은 끔) */
        if (st.wi !== cs.wi) { cs.wi = st.wi; cs.w0 = st.round; }
        if (cs.win && st.round - cs.w0 >= cs.win && st.waves[st.wi] && !st.waves[st.wi].some(i => st.E[i].boss)) for (const i of st.waves[st.wi]) if (st.E[i].hp > 0) { st.E[i].hp = 0; cs.fled++; if (st.log) st.log.push({ r: st.round, t: 'flee', to: i, why: 'window' }); }   // 16-6: 못 잡은 무리는 달아남 (칸은 지남 · 그 몫의 소재 없음) · 72절 D-10 가: 보스가 낀 무리는 달아나지 않음
        CB.step(st, s.R);
        if (st.done) {
          if (st.sure) for (const u of st.P) if (u.dodge) (x.dodge = x.dodge || {})[u.id] = true;
          for (const u of st.P) { const a = s.advs.find(z => z.id === u.id); if (!a) continue; if (u.kit && x.kitTok) x.kitTok[u.id] = u.kit;   /* 5-38: 저장 → 불러오기 뒤에도 원정의 주머니 표와 같게 */ a.pots = u.pots; if (u.pots2 || a.pots2) a.pots2 = u.pots2 || 0; if (u.used2) { s.stats.potions2 = (s.stats.potions2 || 0) + u.used2; u.used2 = 0; } if (u.mpots != null) a.mpots = u.mpots; s.stats.potions += u.used || 0; u.used = 0; hpBack(s, a, u.hp, u.maxHp, u.mp, u.maxMp, u.down && !(x.qkm && u.fled)); if (u.down) x.down[a.id] = true; if (x.qkm) { if (u.fled && !x.fled[a.id]) { x.fled[a.id] = u.fled; x.qk.push({ k: u.fled === 'selfish' ? 'selfFlee' : 'cowardFlee', id: a.id }); } if (u.covered) x.cov[a.id] = (x.cov[a.id] || 0) + u.covered; } }   /* 87절 묶음 2: 물러난 사람(옛 길처럼 남은 체력 그대로 · 부상 없음) · 감쌈 */
          if (st.result !== 'win') { x.last = { i: x.i, k: 'M', log: st.log, result: st.result }; x.cs = null; nqEnd(s, x, false, st.result); continue; }
          done = true; if (cs.fled < st.E.length) x.mats++;
        }
      } else if (cs.k === 'W') { cs.prev = cs.left; cs.left -= cs.sum; if (cs.left <= 1e-9) { done = true; x.mats++; } }
      else { cs.prev = cs.left; cs.t++; cs.left -= cs.sum; if (cs.left <= 1e-9) done = true; else if (cs.t >= (s.cfg.quest.trapSteps || 5)) { for (const a of up) { maxOf(s, a); a.hp = Math.max(0, a.hp - a.hpMax * 0.3); if (a.hp <= 0) x.down[a.id] = true; } done = true; } }
      if (done) { x.last = cs.k === 'M' ? { i: x.i, k: 'M', log: cs.st.log } : { i: x.i, k: cs.k, left0: c.amt, prev: cs.prev, sum: cs.sum, t: cs.t };   /* 77절 타-규-C: 마친 칸의 마지막 걸음 (x.cs가 비므로 화면은 이것을 읽음) */
        c.done = true; x.cs = null; x.i++; if (x.i >= x.q.nodes.length) nqAllDone(s, x, up); else x.mv = s.cfg.quest.moveNext || 0; }   /* 75절 조-A: 다음 칸까지 이동 · 마지막 칸 뒤에는 두지 않음 */
    }
  }
  // ③-J 보스 (6-8): 한 의뢰인의 두 틀을 모두 Lv 3까지 해내면 그 사람의 보스 종이가 나옴 — s.boss[의뢰인] = { state: 'open' | 'away' | 'done', q }
  //   보낼 사람은 플레이어가 고름(셋까지 · bossSend). 떠남 · 진행 · 정산은 게시판 종이와 같은 길. 보상 300G · 한 번 해내면 끝 · 실패하면 지난 칸이 치워진 채 남음(③-I)
  //   리퀘스트 장의 자리 · 뱃지 · 칭호는 6번(화면)과 「보스 열과 보상」 단위에서. 보스의 이름 · 그림은 아직 없음 [임시]
  const BOSSD = FRD && FRD.bosses ? FRD.bosses : [];
  function bossCheck(s) {
    if (!NWQ(s) || !BOSSD.length) return; s.boss = s.boss || {};
    for (const b of BOSSD) {
      const key = b.set === 2 ? b.giver + 5 : b.giver;   // 59절 보-C: 둘째 보스의 열쇠 = 의뢰인 + 5
      if (s.boss[key]) continue;
      if (!b.frames.every(tid => (s.qlv && s.qlv[tid] && s.qlv[tid].won3))) continue;
      const nm = (FRD.monsters[b.mon] || {}).name || '보스';
      const q = { id: s.nextId++, nw: true, boss: key, tid: b.frames[0], g: 0, lv: 3, nodes: b.nodes.map(c => b.set === 2 ? amt2(s, c) : Object.assign({}, c)), reward: RPL(s) * 3, name: nm, giver: b.giver, side: 'fight', type: b.giver, req: [b.giver], weeks: 1, posted: s.week };
      s.boss[key] = { state: 'open', q, at: s.week };
      log(s, `${nm} 의뢰가 리퀘스트 장에 올라왔습니다.`, 'req');   // [임시 글]
    }
  }
  // 2026-11-30 넘김 글 30절 지시 1 · 33절: 보스의 예약 — 원정 중인 사람도 골라 두고 모두 길드에 모이면 「준비 중」(holdParty와 같은 걸음)을 거쳐 떠남
  //   s.boss[g].state: 'open' 보낼 수 있음 → 'wait' 모이는 중(B.plan = 고른 사람) → 'prep' 준비 중(s.pend에 있음) → 'away' 원정 중 → 'done' 해냄
  //   보스에 보내는 사람은 거절하지 않고 섭외비도 없음 (사용자 13:56) · 골라 둔 사람은 게시판 의뢰를 받지 않음(reqReserved)
  const bossPlanOf = (s, a) => Object.values(s.boss || {}).some(B => (B.state === 'wait' || B.state === 'prep') && (B.plan || []).includes(a.id));
  const BOSS_BLK = s => raidBlocked(s) || (RON(s) && mainBlocked(s));   /* M-13 · 111-1: 보스 의뢰의 출발 금지 — 작은 침공 · 그리고 V7 판(raid,on)에서는 끝 침공의 금지 주도(끈 판의 끝 침공은 그대로) */
  /* 166절 (결정 42-514): 큰일에 고를 수 없는 사람 — V7 판은 지금 수행 · 정찰 · 작전에 나가 있는 사람(a.train)을 원정 중인 사람처럼 예약으로 받음(모두 돌아오면 떠남) · 다른 예약이 걸린 사람은 그대로 못 고름 · 다른 판은 예전대로. 봇(autoBoss)은 스스로 reqReserved로 거르므로 그대로 */
  const bossTaken = (s, a) => reqReserved(s, a) && !(TV7(s) && a.train && !rsvLabel(s, a));
  function bossSendWhy(s, giver, ids, sw) {   /* sw (172절 가): 앞 예약이 있는 사람도 됨 — 「보내기」 때 빠짐(리퀘스트의 본인은 빠질 수 없음) */
    const B = (s.boss || {})[giver]; if (!B || B.state !== 'open') return '보낼 수 있는 보스 의뢰가 없습니다';
    if (!ids || !ids.length || ids.length > 3) return '셋까지 고를 수 있습니다';
    if (BOSS_BLK(s)) return '침공을 앞두고 있어 출발할 수 없습니다';   /* M-13: 출발 금지 주에는 보스 의뢰도 떠나지 않음 */
    const P = ids.map(id => s.advs.find(a => a.id === id)); if (P.some(a => !a || !a.alive)) return '보낼 수 없는 사람이 있습니다';
    if (P.some(a => { const L = sw ? rsvLabel(s, a) : null; return L ? L.own : bossTaken(s, a); })) return '다른 일에 가기로 한 사람이 있습니다';
    return null;
  }
  function bossSwapSend(s, giver, ids) {   /* 172절 가 (42-525 · 1호-16 ㉡): 큰일의 「보내기」 — 파티의 앞 예약을 이때 뺌(돈 · 건수 · 알림 · 기록) */
    const why = bossSendWhy(s, giver, ids, true); if (why) return { ok: false, why };
    const outs = ids.map(id => s.advs.find(a => a.id === id)).filter(a => rsvLabel(s, a)).map(a => rsvLeave(s, a)); return Object.assign({ outs }, bossSend(s, giver, ids)); }
  function bossSend(s, giver, ids) {
    const why = bossSendWhy(s, giver, ids); if (why) return { ok: false, why };
    const B = s.boss[giver]; B.state = 'wait'; B.plan = ids.slice(); B.planW = s.week;
    bossTick(s); return { ok: true };
  }
  function bossCancel(s, giver) {
    const B = (s.boss || {})[giver]; if (!B || (B.state !== 'wait' && B.state !== 'prep')) return { ok: false, why: '취소할 출발이 없습니다' };
    if (B.state === 'prep') { s.pend = (s.pend || []).filter(p => p.q !== B.q); for (const id of B.plan || []) { const a = s.advs.find(z => z.id === id); if (a && a.sub === 'prep') a.sub = 'idle'; } }
    B.state = 'open'; B.plan = null; return { ok: true };
  }
  function bossTick(s) {   // 박자마다: 모인 예약은 준비에 들어감 · 갈 수 없게 된 예약은 풂
    for (const g in (s.boss || {})) { const B = s.boss[g]; if (B.state !== 'wait') continue;
      const P = (B.plan || []).map(id => s.advs.find(a => a.id === id));
      if (P.some(a => !a || !a.alive)) { B.state = 'open'; B.plan = null; log(s, `${B.q.name} 의뢰에 보낼 파티가 흩어졌습니다.`, 'sys'); continue; }   // [임시 글]
      if (!P.every(a => a.state === 'town' && !a.train && ['idle', 'rest', 'wait'].includes(a.sub || 'idle'))) continue;   /* 166절: 정찰 · 작전 중인 사람은 state가 town이라 a.train도 봄(돌아온 뒤에 떠남) */
      if (BOSS_BLK(s)) continue;   /* M-13: 출발 금지 동안 예약은 기다림 */
      B.state = 'prep'; (s.pend = s.pend || []).push({ q: B.q, ids: B.plan.slice(), t: s.tick + (s.cfg.adv.prepBeats || 0), boss: +g });
      for (const a of P) a.sub = 'prep';
    }
  }
  function autoBoss(s) {   // 자동 플레이 · 경영 봇(⑤-A): 보스에는 길드에 있는 가장 센 셋을 보냄 (체력이 90% 넘게 찼을 때)
    if (!NWQ(s)) return;
    for (const g in (s.boss || {})) { const B = s.boss[g]; if (B.state !== 'open') continue;
      const P = s.advs.filter(a => a.alive && a.state === 'town' && ['idle', 'rest', 'wait'].includes(a.sub || 'idle') && !reqReserved(s, a)).sort((x, y) => y.lv - x.lv || (y.hp / (y.hpMax || 1)) - (x.hp / (x.hpMax || 1))).slice(0, 3);
      if (P.length >= 3 && P.every(a => a.hp >= (a.hpMax || 0) * 0.9) && !raidLate(s, P.map(a => a.id), 1)) bossSend(s, +g, P.map(a => a.id)); }   /* 111-2 ④: 침공의 날까지 못 돌아올 출발은 봇이 보내지 않음 */
    for (const g in (s.boss || {})) { const B = s.boss[g]; if (B.state !== 'open') continue;   // 5-24 · 결정 38: 아직 열린 보스는 다치지 않은 사람 가운데 레벨이 높은 셋을 예약 (원정 중인 사람도 — 모이면 떠남)
      const P = s.advs.filter(a => a.alive && !a.left && a.state !== 'injured' && !reqReserved(s, a)).sort((x, y) => y.lv - x.lv).slice(0, 3);
      if (P.length >= 3 && !raidLate(s, P.map(a => a.id), 1)) bossSend(s, +g, P.map(a => a.id)); }
  }
  // 6-7 「저녁은 내가 살게」: 남이 지난 칸이 있는 종이를 끝냈고, 앞서 간 사람과 끝낸 사람이 모두 길드에 있으면 — 끝낸 사람이 사교적이고 주머니가 되면 식당의 한 끼를 삼
  //   값은 끝낸 사람의 주머니에서 · 매출은 식당으로 · 얻어먹은 사람은 다음 원정에서 그 밥의 효과 · 둘의 친밀도 + (relAdd) · 대사 묶음은 글이 정해지면 (data/speech.js)
  function nqTreat(s, q, party) {
    const prev = (q.prev || []).filter(id => !party.some(a => a.id === id)).map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive && a.state === 'town');
    if (!prev.length) return;
    const host = party.find(a => a.social === 2), dish = DISH.find(d => s.dishes[d.name] && tierOf(d) === 1 && (!mealCookOn(s) || stockOf(s, d) > 0));   // 5-25 식-E: 기본 요리로
    for (const b of prev) for (const a of party) relAdd(s, a.id, b.id, s.cfg.adv.relQuest || 2);
    if (!host || !dish) return;
    const price = mealCookOn(s) ? menuOf(s, dish).price : s.cfg.quest.reward[dish.g] * s.cfg.econ.mealPriceRate;
    for (const b of prev) { if (host.wallet < price) break; host.wallet -= price; s.gold += price; s.month.meal += price; if (mealCookOn(s)) takeBowl(s, dish); b.treat = { dish: dish.name, from: host.id }; relAdd(s, host.id, b.id, s.cfg.adv.relQuest || 2);
      log(s, `${J(host.name, '이', '가')} ${b.name}에게 ${dish.name}${J(dish.name, '을', '를').slice(dish.name.length)} 샀습니다.`, 'meal', { who: [host.name, b.name] }); }   // [임시 글]
  }
  // ③-H 정산 · ③-I 실패한 종이
  function nqEnd(s, x, ok, why) {   // 105절 답 (P-4 · 결정 42-203 · 42-205): 원정의 시계를 켠 판은 끝 장면의 박자(trip,endB 4)까지 원정의 길이 — 그동안 「돌아오는 중」(x.endWait · s.active에 남음 · 그 사람은 원정 중) · 다 차면 nqBeat가 nqEnd0(정산 · 돌아옴)
    const K = TD(s) ? TV(s, 'endB', 0) : 0;
    if (K > 0 && !x.end && !x.endWait) { x.endWait = { ok: !!ok, why: why || null, t0: s.tick, t: s.tick + K }; return; }
    return nqEnd0(s, x, ok, why);
  }
  function nqEnd0(s, x, ok, why) {
    if (x.end) return; x.end = true; x.ok = !!ok; x.why = why || null; s.active = s.active.filter(y => y !== x);
    if (x.prepGo) { const P = prepStats(s).pick; if (ok) P.ok = (P.ok || 0) + 1; else P.fail = (P.fail || 0) + 1; }   // 55절 확-3: 준비해서 간 종이의 결과
    const Q = s.cfg.quest, G = s.cfg.growth, A = s.cfg.adv, E = s.cfg.econ, DV = s.cfg.deco, q = x.q;
    const party = x.party.map(id => s.advs.find(a => a.id === id)).filter(Boolean);
    s.month.quests++; if (q.nodes.some(c => c.k === 'M')) { s.stats.combat++; if (ok) s.stats.combatWin++; }   // 81절: 싸움 칸이 없는 리퀘스트는 싸움으로 세지 않음 (3-5의 14) · 87절 다(결정 42-154): 게시판 의뢰서도 같게 (옛 길도 싸움이 있을 때만 셌음)
    const real = q.nodes.filter(c => c.k !== 'T'), passed = real.filter(c => c.done).length, mat = baseMatOf(QBYID[q.tid]);
    if (x.mats > 0) x.mats = tripCarry(s, 'mat', x.mats * TV(s, 'matK', 1));   // 97절 (결정 42-190 · D-26 ㉠): trip,door 1이면 지난 칸마다 나온 소재 × trip,matK(1.6) — 쌓아 두는 몫으로 정수
    if (mat && x.mats > 0) { s.mats[mat] = (s.mats[mat] || 0) + x.mats; if (!s.knownMats[mat]) { s.knownMats[mat] = true; const m = MAT[mat]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); } }   // 8-2: 지난 칸마다 주 소재 1개 · 값 없이 길드 창고로
    const xpN = TV(s, 'xpNode', G.xpNode || 3.2), gotXp = x.mats > 0 || passed > 0 ? passed * xpN : real.length * xpN * (G.xpNone != null ? G.xpNone : 0.1);
    const xpOf = a => (x.xpDone ? 0 : gotXp) * (QKr() ? QKr().xpMul(s.cfg.quirk, a, rivalHere(s, a)) : 1) + (ok && hasDeco(s, 'map') ? DV.xp : 0);
    const lv0 = s.qlv && s.qlv[q.tid] ? s.qlv[q.tid].lv : null;
    if (ok) {
      s.stats.done++; s.month.success++; s.month.popAdd = (s.month.popAdd || 0) + tripCarry(s, 'pop', (s.cfg.town.perSuccess[0] || 0) * TV(s, 'popK', 1));   // 96절: 인구도 같게
      trapCount(s, q);   /* 126절 마 */
      const ord = q.gq != null ? (s.gq || []).find(o => o.id === q.gq) : null;
      const RW = ord ? 0 : q.reward * (q.x2 ? 2 : 1), sp = econSplit(RW, x.rates && x.rates.length === party.length ? x.rates : party.map(m => rateOf(s, m, q)));
      if (ord) { gqWin(s, ord, q, party); gqClose(s, ord, 'done'); }   // ③-K: 주문한 종이 — 맡아 둔 보상을 모두 파티에 (수수료 0)
      const fee = sp.guild + (hasDeco(s, 'bench') ? DV.gold : 0), resale = RW * E.resaleRate;
      s.gold += fee + resale; s.month.fee += fee; s.month.resale += resale;
      if (!q.self) s.subHalf = (s.subHalf || 0) + q.reward;   // 81절: 리퀘스트는 지금처럼 반기 보조금의 실적에 넣음 (3-5의 13) · 87절 나(결정 42-154): 게시판 의뢰서도 옛 길처럼 — 길드가 주문한 종이(self)는 뺌
      party.forEach((a, i) => { if (a.contract && x.start >= a.contract.start && x.start <= a.contract.end) { ctLog(a.contract, 'done'); ctLog(a.contract, 'net', sp.net[i]); ctLog(a.contract, 'fee', sp.fee[i]); } });
      party.forEach((a, i) => { a.wallet += sp.net[i]; (a.earn = a.earn || []).push({ w: s.week, b: sp.base[i] }); a.earn = a.earn.filter(e => e.w > s.week - (s.cfg.contract ? s.cfg.contract.look : 8)); });
      { const T = QBYID[q.tid]; if (T) for (const r of (T.rewards || []).filter(r => r.p < 30 && r.m !== ENH_STONE)) if (s.R() * 100 < r.p) { s.mats[r.m] = (s.mats[r.m] || 0) + 1; if (!s.knownMats[r.m]) { s.knownMats[r.m] = true; const m = MAT[r.m]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); } } }   // 드문 소재(숫돌 5% · 양념 15% …): 성공했을 때 한 번씩 굴림 · 값 없이 창고로
      nqTreat(s, q, party);   // 6-7 「저녁은 내가 살게」
      const V = q.rq != null ? { lv: 0 } : qlvOf(s, q.tid), L = QLV(s), mx = (L && L.max) || 3;   // 81절: 리퀘스트는 틀의 레벨이 없음 (3-5의 12)
      if (q.lv === 3 && q.boss == null && q.rq == null) V.won3 = true;   // ③-J: 그 틀의 Lv 3을 해냄 (보스 조건)
      if (q.boss != null) { const B = (s.boss || {})[q.boss]; if (B) { B.state = 'done'; B.doneW = s.week; if (q.boss < 5) set2Open(s, q.boss); const gid = GIFT_BOSS[q.boss]; if (gid) { giftAdd(s, gid, 1, '보스'); log(s, `${J(BOSS_GIVER[q.boss] || '의뢰인', '이', '가')} 고맙다며 ${J(giftOf(gid).name, '을', '를')} 건넸습니다.`, 'success', { gift: { id: gid, n: 1 } }); } if (q.boss >= 5) bossPrize(s, q.boss); } }   // 50절 4-4 [임시 글]
      else if (q.rq == null && q.lv === V.lv && V.lv < mx) { V.lv++; log(s, `「${q.name}」${J(q.name, '이', '가').slice(q.name.length)} Lv${V.lv}로 올랐습니다.`, 'unlock'); }   // ③-D: 열린 레벨과 같은 종이를 해내면 +1
      for (const a of party) {
        a.done++; sk2Count(s, a, q); gainXp(s, a, xpOf(a));   /* 115절 가-3: 레벨이 오르기 전에 셈 */
        const key = q.tid + ':' + q.lv; a.first = a.first || {};
        if (q.rq == null && !a.first[key]) { a.first[key] = s.week; growStat(s, a, q.giver != null ? q.giver : q.req[0], Q.firstGrowth != null ? Q.firstGrowth : 1, QTYPE[q.giver != null ? q.giver : q.req[0]] || '의뢰', true); }   // 11-6: 처음 해낸 종이 — 그 의뢰인의 능력치 +1 (a.kept에도)
        planGrow(s, a, q);   /* 106절 3 (plan,on 1): 같은 유형 3번마다 +1 */
        if (q.boss == null && q.rq == null) { if (!a.firstTid) a.firstTid = q.tid; a.lastTid = q.tid; }   // 60절: 처음 해낸 틀(바람) · 가장 최근에 해낸 틀(정착의 소재)
        doneAttach(s, a, a.done);   // 2026-12-01 46절 · 17-4: 두 장마다 +1 (화분은 네 장마다 +1 더)
        if (a.grade === s.grade || a.grade < 1) a.ach++;
        tryGradeUp(s, a);
      }
      s.fame = ((s.fame || 0) + tripFame(s, q, q.fameS != null ? q.fameS : s.cfg.fame.succ[0]) + (hasDeco(s, 'banner') ? DV.fame : 0));   // 96절: trip,door 1이면 성공마다의 명성 trip,fame(1.6)을 쌓아 두는 몫으로
      if (x.escort != null) { const sr = party.find(m => m.id === x.escort); if (sr) { for (const m of party) if (m !== sr) relAdd(s, sr.id, m.id, s.cfg.adv.relQuest || 2); s.stats.escort.ok++; } }   // 동-E: 얻어먹은 밥(6-7)만큼
      if (q.rq == null) wishPaper(s, q, party);   // 60절 바-E · 81절: 리퀘스트는 의뢰서 바람에 세지 않음 (3-5의 12)
      log(s, `${J(names(party), '이', '가')} ${qn(q)} ${q.rq != null ? '리퀘스트' : '의뢰'}에 성공했습니다.${q.x2 ? ' (×2 보상)' : ''} 길드 수입 ${Math.round(fee + resale)}G.`, 'success', { who: party.map(z => z.name) });
    } else {
      s.stats.fail++;
      for (const a of party) { gainXp(s, a, xpOf(a)); if (a.contract && x.start >= a.contract.start && x.start <= a.contract.end) ctLog(a.contract, 'fail'); }
      if (q.rq == null) { q.done0 = q.nodes.filter(c => c.done).length; if (passed) q.prev = [...new Set((q.prev || []).concat(party.map(a => a.id)))]; }   // ③-I: 지난 칸에 done을 찍은 채로 게시판에 돌아옴 — 다음 파티는 남은 칸만
      if (q.rq == null) { q.id = s.nextId++; if (q.boss != null) { const B = (s.boss || {})[q.boss]; if (B) B.state = 'open'; } else s.board.push(q); }   // 보스 종이는 리퀘스트 장으로 돌아감 · 81절: 리퀘스트의 종이는 게시판에 붙이지 않고 아래 reqReturn이 장으로 되돌림 (3-5의 17)
      log(s, `${J(names(party), '이', '가')} ${qn(q)} ${q.rq != null ? '리퀘스트' : '의뢰'}에 실패했습니다.${passed ? ` (${passed}칸을 지남)` : ''}`, 'fail', { who: party.map(z => z.name) });   // [임시 글] 지난 칸의 수
    }
    if (q.rq != null) reqReturn(s, x, ok, party);   // 81절 리-규-C: 해냄 → reqComplete(보상 · 완료 대사 · 해금 · 시험) / 못 함 → 리퀘스트 장으로 되돌림 (3-5의 17)
    for (const a of party) {
      if (onTrip(s, a.id, x)) continue;   // B-10: 남은 다른 원정에 있는 사람은 town으로 되돌리지 않음
      a.state = 'town'; a.until = 0;
      if (false) {   // 결정 39-2 · 42-44 (5-38): 구급 주머니는 싸움 안에서 다시 일어나게 함(combat.js) — 돌아올 때 부상을 막는 줄은 끔 (옛: 56절 구-B · 57절 구2-F 그 원정에서 산(받은) 구급 주머니가 부상을 한 번 막음)
        s.stats.kitSaved = (s.stats.kitSaved || 0) + 1; { const K2 = prepStats(s).kit = prepStats(s).kit || { n: 0, by: 0, saved: 0 }; K2.saved++; } log(s, `${J(a.name, '이', '가')} 쓰러졌지만 구급 주머니 덕에 걸어서 돌아왔습니다.`, 'injury', { who: [a.name] });   // [임시 글]
      } else if (x.down[a.id] && a.alive && !tutR(s) && !(x.fled && x.fled[a.id])) {   // 쓰러진 사람은 부상 (③-H) · 80절 튜-규-F: 튜토리얼 두 달 동안은 다치지 않음 · 87절 묶음 2: 버릇으로 물러난 사람은 부상 없음(옛 길)
        s.stats.injuries++;
        const wk = Math.max(1, CB.C.injuryWeeks[0] - (s.built['의무실'] ? CB.C.injuryClinic : 0) - (hasDeco(s, 'fireplace') ? s.cfg.deco.injury : 0) + (x.qkm ? QKr().injAdj(s.cfg.quirk, a, x.cov[a.id] ? { covered: x.cov[a.id] } : null, x.start) : 0));   // 87절 묶음 2: 술꾼 − · 감싸다 쓰러진 헌신 + (옛 3140)
        s.stats.injWeeks = (s.stats.injWeeks || 0) + wk; a.state = 'injured'; a.until = s.week + wk; a.untilT = s.tick + wk * BPW(s); a.injuredAt = s.week; a.injuredFrom = q.name;
        log(s, `${J(a.name, '이', '가')} 전투에서 쓰러져 부상을 입었습니다. ${wk}주 동안 쉽니다.`, 'injury', { who: [a.name] });
      }
    }
    if (x.qkm) { for (const id in x.cov) x.qk.push({ k: 'cover', id: +id, n: x.cov[id] }); if (x.qk.length) qkReturn(s, x, party, ok); }   // 87절 묶음 2: 터진 버릇 → 친밀도 · 기록 (옛 3146)
    memQuest(s, x, ok, party, lv0);
    if (TD(s)) lobBack(s, x, party); else for (const a of party) afterReturn(s, a);   // 92절: 돌아와 보고를 마친 뒤에 afterReturn(결정 42-169)
  }
  function qkSkip(s, a) {   // 이번 주 게시판 의뢰를 맡지 않는 버릇 (리스크 · 보호 구간 뒤)
    const QC = s.cfg.quirk;
    if (a.quirk === 'drunk' && s.R() < qkRisk(s, a, QC.drunkSleep) * (a.drk2D != null && a.drk2D === Math.floor(s.tick / 10) - 1 ? 2 : 1)) { qkLog(s, a, 'oversleep', `${J(a.name, '이', '가')} 지난밤 주점에서 늦게까지 마셔 늦잠을 잤습니다. (술꾼 · 이번 주는 쉼)`); return true; }
    if (a.quirk === 'omen' && QKr().rainy(s.seed, s.week) && s.R() < qkRisk(s, a, QC.omenRain)) { if (prepOn(s) && seerCan(s, a)) { a.omenGo = s.week; return false; }   // 56절 미신-A: 점을 살 수 있으면 쉬지 않고 고르러 감 (점은 꼭)
      qkLog(s, a, 'omenWait', `${J(a.name, '이', '가')} 비가 그칠 때까지 출발을 미뤘습니다. (미신가)`); return true; }
    return false;
  }
  function prepKitOld(s, q, party) {   // 58절 28-13: 옛 길(launchParty — 리퀘스트 등)에서 싸움일 때 구급 주머니만 — 28-12의 규칙 그대로 · 길드의 약초 시설에서만 · 밥 · 물약 뒤
    if (!prepOn(s) || !facPlaced(s, 'fac_herb')) return [];
    const F = s.fac.fac_herb, it = F.items.kit, D = PREP_BY.kit; if (!it || !it.on) return [];
    const K = PC(s).easyK != null ? PC(s).easyK : 1, rows = {}, L = [], LEFT = {}; for (const u of nqUnits(s, party)) rows[u.aid] = u.row;
    const st = prepStats(s), K2 = st.kit = st.kit || { n: 0, by: 0, saved: 0 }; K2.old = K2.old || 0; K2.oldBy = K2.oldBy || 0;
    const price = () => it.price, felt = m => feltPrice(s, 'fac_herb', it.price, m), matOk = () => ((s.mats || {})[D.mat] || 0) >= 1;
    for (const m of party) { const b = prepBudget(s, m, q, party.length, false); LEFT[m.id] = isFinite(b) ? b : 0; }
    for (const m of party) {
      const own = m.risk === 0 || (m.risk === 1 && rows[m.id] === 0) || (m.quirk === 'devoted' && AC(s).habit !== 0), mate = party.some(o => o !== m && o.risk === 0); if (!own && !mate) continue;   // 60절 2장: 헌신 (옛 길도 같은 규칙)
      const l = { id: m.id, item: 'kit', where: null, n: 0, price: 0, need: 'nice', why: null, mate: !own };
      if (!matOk()) l.why = 'nomat';
      else if (felt(m) <= LEFT[m.id] * K && (m.wallet || 0) >= price()) { LEFT[m.id] -= felt(m); prepPayFac(s, m, 'kit', price()); Object.assign(l, { n: 1, gn: 1, price: price(), where: 'guild' }); K2.n++; K2.old++; }
      else l.why = (m.wallet || 0) < price() ? 'nomoney' : 'lowpay';
      L.push(l);
    }
    for (const l of L) {   // 구2-D: 신중한 동료가 사 줌
      if (!l.mate || l.n || l.why === 'nomat' || !matOk()) continue;
      const m = party.find(o => o.id === l.id), g = party.find(o => o !== m && o.risk === 0); if (!g || relTier(relOf(s, g.id, m.id)) === 'bad') continue;
      if (felt(g) > LEFT[g.id] * K || (g.wallet || 0) < price()) continue;
      LEFT[g.id] -= felt(g); prepPayFac(s, g, 'kit', price()); Object.assign(l, { n: 1, gn: 1, price: price(), where: 'guild', why: null, by: g.id }); K2.by++; K2.oldBy++; relAdd(s, g.id, m.id, s.cfg.adv.relQuest || 2);
    }
    for (const l of L) if (l.n) { const m = party.find(o => o.id === l.id); keepAdd(s, m, 'kit', 1); }   // 구2-G: 길드의 주머니를 들고 떠난 원정
    return L;
  }
  function launchParty(s, q, party, pp, lo) {   // 2026-11-16: 게시판 출발과 지명(리퀘스트) 출발이 같은 처리를 씀 · lo.beat = 박자로 돌아오는 게시판 원정 (2026-11-27)
    const Q = s.cfg.quest, E = s.cfg.econ;
    const w0 = party.map(m => m.wallet); let kitOld = [];   // 계약 지원(결정 4 · E3-3): 출발 때 식사 · 물약에 쓴 돈을 약정 한도 안에서 길드가 돌려줌
    {
      {
        // 출발 전 식사
        let eaters = 0; const dish = dishFor(s, q), ate = new Set();
        if (dish) for (const m of party) {
          if (s.seatUsed >= seatsOf(s)) break;   // 2026-11-12: 앉을 자리(테이블 세트 × 2)만큼만 이번 주에 식사 (guild_interior.md 10-3)
          const MC = mealCookOn(s); if (MC && stockOf(s, dish) <= 0) break;   // 2026-11-19 결정 37: 그릇이 다 팔리면 품절
          const full = MC ? menuOf(s, dish).price : Q.reward[dish.g] * E.mealPriceRate, sp = MC ? salePrice(s, dish) : full;
          let price = full, sale = false;
          if (!(m.wallet >= full && s.R() < Math.min(1, E.mealBuyRate[m.spend] * (m.quirk === 'glutton' ? s.cfg.quirk.glutMeal : 1) * (MC ? priceK(s, dish, full) : 1)))) { if (!(sp < full && m.wallet >= sp && s.R() < Math.min(1, E.mealBuyRate[m.spend] * (m.quirk === 'glutton' ? s.cfg.quirk.glutMeal : 1) * priceK(s, dish, sp)))) continue; price = sp; sale = true; }   // 결정 47: 제값에 안 사면, 지난주 그릇이 남았을 때만 반값으로 한 번 더 권함 (할인이 제값 손님을 빼앗지 않게)
          { s.seatUsed++; m.wallet -= price; if (MC) { takeBowl(s, dish); const W = s.soldW = s.soldW || {}; W[dish.name] = (W[dish.name] || 0) + 1; if (sale) { s.month.saleN = (s.month.saleN || 0) + 1; const D = s.month.dishSale = s.month.dishSale || {}; D[dish.name] = (D[dish.name] || 0) + 1; } } const inc = (MC ? price : price * E.mealMargin) + (upg(s, '주점') ? (E.upMargin || 1) : 0); /* 결정 39: 가격 계수 · 매출 = 판매가 (재료는 매입 · 발주 · 잡화로 이미 냄) */ s.gold += inc; s.month.meal += inc; eaters++; ate.add(m.id); const md = s.month.dishes = s.month.dishes || {}; md[dish.name] = (md[dish.name] || 0) + 1; }
        }
        // 식사 효과 (C안): ① 발견한 요리 하나당 +2% (비전투 성공 확률·전투 공격력, 먹은 비율만큼) ② 먹은 요리의 능력치 +n% (먹은 사람만)
        // 2026-11-19 사용자 결정 (econ.mealMode 1): 요리 = 이번 의뢰 동안의 버프 — 먹은 사람의 요리 능력치 +val(고정값), 발견 수 보너스 없음. 의뢰가 끝나면 사라짐. 0 = 예전 C안
        const mealB = dish && !E.mealMode ? (eaters / party.length) * E.mealPerDish * Object.keys(s.dishes).length : 0;
        const gb = a => a.quirk === 'glutton' ? s.cfg.quirk.glutBuff : 1;   // 2026-11-20 대식가: 요리 버프 × glutBuff
        let sm = dish && dish.stats.length ? (a, k) => ate.has(a.id) && dish.stats.includes(+k) ? (E.mealMode ? 1 + dish.val * gb(a) / Math.max(1, finalStat(s, a, +k)) : 1 + dish.pct * gb(a)) : 1 : null;
        const QC = s.cfg.quirk, qkEv = [];   // 2026-11-20 버릇: 이번 원정에서 터진 일 (귀환 때 친밀도 · 기록)
        if (QC && party.some(m => m.quirk === 'bluff')) { s.rel = s.rel || {}; for (const b of party) if (b.quirk === 'bluff') for (const m of party) if (m !== b && s.rel[relKey(b.id, m.id)] == null && m.joined >= s.week - 8) m.attach = Math.min(100, m.attach + QC.bluffNew); }   // 허세꾼: 처음 같은 파티가 된 신입(온 지 8주 안) 애착 +
        const weeks = q.weeks || Q.weeks[q.g];              // 편집기에서 기간을 바꾼 의뢰는 그 값
        let p, fight = null;
        if (isCombat(q)) {
          // 전투 의뢰: 출발할 때 물약을 사고 전투를 미리 계산해 둠 (귀환할 때 결과 반영, 미니 뷰가 기록을 재생)
          const C = CB.C, price = C.potionPrice[Math.min(q.g, s.grade)];
          for (const m of party) { const want = C.potionCarry[m.spend] - (s.R() < 0.5 ? 1 : 0), p0 = m.pots; while (m.pots < want && m.wallet >= price) { m.wallet -= price; m.pots++; } if (m.pots > p0 && (s.townUnlock || {}).potion) { (s.potLog = s.potLog || []).unshift({ w: s.week, id: m.id, n: m.pots - p0, price }); if (s.potLog.length > 30) s.potLog.length = 30; } }   // 2026-11-19 물약 상점 손님 기록 (상점이 생긴 뒤)
          kitOld = prepKitOld(s, q, party).filter(l => l.n).map(l => l.id);   // 58절: 밥 · 물약 뒤에 구급 주머니
          const U = party.map(m => Object.assign(unitOf(s, m, mealB, sm), kitOld.includes(m.id) ? { kit: { left: 1, up: false, used: 0, again: 0, old: true } } : {}));   /* 5-38: 옛 길의 구급 주머니도 싸움 안에서 */
          const pr = QKr() ? QKr().prep(U, { Qc: QC, week: s.week, R: s.R, p: pp, risk: party[0].risk, ate: a => ate.has(a.id), dish: !!dish, bad: (a, b) => relTier(relOf(s, a.id, b.id)) === 'bad', pal: (a, b) => relTier(relOf(s, a.id, b.id)) === 'good' }) : { ev: [], risk: party[0].risk };
          qkEv.push(...pr.ev);
          const r = CB.fight(U, q.enemies, q.g, s.R, pr.risk, true);
          fight = { win: r.win, result: r.result, rounds: r.rounds, log: r.log.map(e => e.hp != null ? Object.assign({}, e, { hp: Math.round(e.hp) }) : e),
            units: r.units.map(u => ({ id: u.a.id, maxHp: Math.round(u.maxHp), maxMp: Math.round(u.maxMp || 0), hp: Math.round(u.hp), mp: Math.round(u.mp || 0), down: u.down, pots: u.pots, pots2: u.pots2 || 0, used: u.used, fled: u.fled || null, cov: u.covered || 0 })),
            enemies: q.enemies.map(e => ({ name: e.name, mon: e.mon, boss: e.boss, maxHp: Math.round(e.hp), atk: Math.round(e.atk) })) };
          p = r.win ? 1 : 0;
        } else {
          if (QC && dish) for (const m of party) if (m.quirk === 'glutton' && !ate.has(m.id) && s.R() < qkRisk(s, m, QC.glutHunger)) { qkEv.push({ k: 'hunger', id: m.id }); const s0 = sm, hid = m.id; sm = (a, k) => (s0 ? s0(a, k) : 1) * (a.id === hid ? QC.glutHungerMul : 1); }   // 대식가 배고픔 (비전투: 판정 능력치 ×)
          p = Math.min(0.97, successP(s, party, q, sm) * (1 + mealB));
        }
        // 비전투 의뢰도 결과를 출발할 때 정해 둠 (미니 뷰가 귀환 전에 결과 장면을 보여 줌). rate = 출발 때 예상 성공률(위험도 표시용)
        let ok = fight ? fight.win : s.R() < p, late = false; const rate = Math.round(pp * 100);
        { const L = s.cfg.late; if (L && L.on && !q.rq) { const pr = m => L.base + [0, 0.01, 0.04][m.spend] + [-0.01, 0, 0.03][m.social] + [-0.01, 0, 0.02][m.risk]; if (party.some(m => s.R() < Math.max(0, pr(m)))) { if (ok && L.soft) late = true; ok = false; } } }   /* 2026-11-18 결정 19 · 30: 늦장 = 기한을 넘겨 실패 (파티원마다 기본 late.base [임시] + 성향: 낭비 +4% · 사교적 +3% · 무모 +2% …), 늦장 실패는 명성 · 신뢰가 깎이지 않음. 리퀘스트 원정은 제외 */
        for (const m of party) { m.state = 'quest'; m.until = s.week + weeks; }
        party.forEach((m, i) => { const c = m.contract; if (!c || s.week < c.start || s.week > c.end) return; const used = Math.max(0, Math.floor(w0[i] - m.wallet)), back = Math.min(used, Math.max(0, c.sup - (c.supMonth || 0))); if (back > 0) { m.wallet += back; s.gold -= back; c.supMonth = (c.supMonth || 0) + back; ctLog(c, 'sup', back); s.month.csup = (s.month.csup || 0) - back; } });   // 금고 마이너스 허용(결정 7)
        if (fight) for (const u of fight.units) if (u.fled) qkEv.push({ k: u.fled === 'selfish' ? 'selfFlee' : 'cowardFlee', id: u.id });
        if (fight) for (const u of fight.units) if (u.cov) qkEv.push({ k: 'cover', id: u.id, n: u.cov });
        const beatX = lo && lo.beat ? { startT: s.tick, backT: s.tick + weeks * BPW(s) } : {};   // 2026-11-27 바닥 ①: 게시판 종이(옛 방식)는 떠난 때부터 weeks × 70박자 뒤에 돌아옴. 리퀘스트 등은 주 단위 그대로
        for (const m of party) mealGrow(s, m, dish && ate.has(m.id) ? dish.stats : null);   /* 116절: 옛 길의 출발 전 식사도 같은 셈 (meal,growEvery 0이면 아무것도 안 함) */
        s.active.push(Object.assign(beatX, kitOld.length ? { kitOld } : {}, { late, uid: s.uidNext++, rates: party.map(m => rateOf(s, m, q)), q, party: party.map(m => m.id), p, ok, rate, start: s.week, weeks, back: beatX.backT != null ? Math.floor(beatX.backT / BPW(s)) : s.week + weeks, ate: eaters, dish: dish && eaters ? dish.name : null, ateIds: [...ate], fight, qk: qkEv.length ? qkEv : undefined }));
        log(s, `${J(names(party), '이', '가')} ${qn(q)} ${q.rq ? '리퀘스트' : '의뢰'}를 맡아 떠났습니다.${eaters ? ` (출발 전 ${dish.name} ${eaters}명)` : ''}`, 'depart', { who: party.map(x => x.name) });
      }
    }
  }

  // 2026-11-19 요리 버프 표시 (사용자: 원정 목록 말고 캐릭터 이름 옆 — 미니 뷰 · 로비 이름표 · 명부): 이번 원정에서 출발 전 요리를 먹은 모험가 → { name, icon, effect }
  function mealBuffOf(s, a) {
    const x = s.active.find(e => e.dish && e.party.includes(a.id) && (e.ateIds ? e.ateIds.includes(a.id) : true)); if (!x) return null;
    const d = DISH.find(z => z.name === x.dish); return d ? { name: d.name, icon: d.icon, effect: d.effect } : { name: x.dish, icon: '', effect: '' };
  }
  // ---------- 던전 (2026-11-20, docs/design/proposal_dungeon_v1.md 6 · 7 · 8 · 9장) — 규칙은 combat.js DG (시뮬레이터와 공용), 스위치 balance.csv dungeon ----------
  //   12주에 열림 · 길드가 파티(2~3명)를 보냄 · 방 1~3(사이 갈림길) · 방 3 뒤 「계속 / 귀환」 · 후퇴선에 닿으면 귀환 · 정복 수치(승산 칩 비례) · 50% 세트 조합법 · 100% 레어 장신구 · 요리 조합법 · 칭호 · 정복지
  const DGr = () => (CB && CB.DG) || null;
  const mulberryG = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let z = Math.imul(a ^ a >>> 15, 1 | a); z = z + Math.imul(z ^ z >>> 7, 61 | z) ^ z; return ((z ^ z >>> 14) >>> 0) / 4294967296; };   // 던전 화면 단계용 고정 씨앗 난수
  const DGC = s => s.cfg.dungeon || {};
  const dgOn = s => !!(DGr() && DGr().on(DGC(s)));
  const dgDef = s => { const L = DGr().list; return L[(s.dg && s.dg.key) || Object.keys(L)[0]]; };
  const dgActive = s => s.active.find(x => x.dgRun) || null;
  function dgWeekly(s) {
    if (!dgOn(s)) return; const D = DGC(s);
    if (!s.dg && s.week >= D.openWeek) { const d = dgDef(s); s.dg = { key: d.key, open: s.week, prog: 0, clear: null, setRecipe: null, runs: [], rare: null, seen: false }; log(s, `마을 근처에서 「${d.name}」이 발견되었습니다! 이제 길드가 직접 파티를 보내 정복할 수 있습니다.`, 'dungeon', { dgOpen: d.key }); }
    const R0 = s.dg && s.dg.rare;   // 레어 장신구: 장착한 모험가가 죽거나 떠나면 사라짐 (사용자 결정, 예외 없음)
    if (R0 && R0.holder != null && !R0.gone) { const a = s.advs.find(x => x.id === R0.holder); if (!a || !a.alive) { R0.gone = s.week; if (a && Array.isArray(a.sp)) a.sp[2] = null; const it = DGr().items[R0.key]; log(s, `${it ? it.name : '레어 장신구'}이 ${a ? a.name + '과 함께 ' : ''}사라졌습니다. 다시는 얻을 수 없습니다.`, 'dungeon'); } }
  }
  function dgWhy(s, party) {
    if (!dgOn(s)) return '던전이 없습니다'; if (!s.dg) return `${DGC(s).openWeek}주에 열립니다`;
    if (s.dg.clear && !DGC(s).keep) return '이미 정복했습니다';
    if (dgActive(s)) return '이미 원정 중인 파티가 있습니다';
    if (goBlocked(s)) return '침공을 앞두고 있어 출발할 수 없습니다';
    const [mn, mx] = DGC(s).party; if (!party || party.length < mn) return `${mn}명 이상 보내야 합니다`; if (party.length > mx) return `${mx}명까지 보낼 수 있습니다`;
    const bad = party.find(a => !a || !a.alive || reqReserved0(s, a)); if (bad) return `${bad ? bad.name : '?'}은(는) 지금 보낼 수 없습니다`;
    return null;
  }
  // 예약: 리퀘스트 지명 파티처럼 「보내기」를 누르면 모두 돌아올 때까지 기다렸다가 주 진행 때 게시판보다 먼저 출발
  function dgPlan(s, ids, auto) {
    const party = ids.map(id => s.advs.find(a => a.id === id)); const why = dgWhy(s, party); if (why) return { ok: false, why };
    if (s.dg.plan) return { ok: false, why: '이미 예약한 파티가 있습니다' };
    s.dg.plan = { party: ids.slice(), at: s.week, auto: !!auto, by: auto ? s.week + REQ_CFG.autoWaitMax : null }; return { ok: true };
  }
  function dgCancel(s) { if (s.dg) s.dg.plan = null; }
  function dgTail(s) {   // stepWeekTail: 예약 파티 출발
    const P = s.dg && s.dg.plan; if (!P || !dgOn(s)) return;
    const party = P.party.map(id => s.advs.find(a => a.id === id)), why = dgWhy(s, party);
    if (why) { s.dg.plan = null; log(s, `던전 파티가 출발하지 못했습니다. (${why})`, 'sys'); return; }
    const wt = party.filter(a => a.state !== 'town');
    if (wt.length) { if (P.auto && s.week >= P.by) s.dg.plan = null; return; }
    s.dg.plan = null; dgLaunch(s, party, { live: !P.auto });   // 플레이어가 보낸 파티 = 미니 뷰에서 갈림길을 고름
  }
  function dgFoes3(s, d) { const DG = DGr(), Dc = DGC(s), k = s.dg && s.dg.clear ? Dc.foeKeep : 1; return ['1', '2', '3'].flatMap(r => DG.foes(d, r, (d.rooms[r] || {}).safe ? 'safe' : 'base', k * ((d.rooms[r] || {}).safe ? Dc.foeSafe : 1))); }
  function dgOdds(s, party, how) { const d = dgDef(s), P = reqSorted(party), U = P.map(m => unitOf(s, m, 0, null)); return DGr().odds(d, U, P[0], P[0].risk, DGC(s), !!s.dg.clear, how); }   // 출발 승산 (방 1~3 안전한 길 기준)
  // 원정 결과 묶음 (출발 때 한꺼번에 · 화면 단계에서는 귀환 때) — 미니 뷰 기록 · 버릇 사건 · 정복 수치
  function dgPack(s, res, p0, prEv) {
    const DG = DGr(), Dc = DGC(s), ok = res.cleared3, last = res.last;
    const sumU = res.units.map(u => ({ id: u.a.id, maxHp: Math.round(u.maxHp), maxMp: Math.round(u.maxMp || 0), hp: Math.round(u.hp), mp: Math.round(u.mp || 0), down: u.down, pots: u.pots, pots2: u.pots2 || 0, used: u.used, fled: u.fled || null, cov: u.covered || 0 }));
    const fight = last ? { win: ok, result: last.r.result, rounds: last.r.rounds, log: (last.r.log || []).map(e => e.hp != null ? Object.assign({}, e, { hp: Math.round(e.hp) }) : e), units: sumU, enemies: last.foes.map(e => ({ name: e.name, mon: e.mon, boss: e.boss, maxHp: Math.round(e.hp), atk: Math.round(e.atk) })), room: last.room } : null;
    const qkEv = (prEv || []).slice(); for (const u of sumU) { if (u.fled) qkEv.push({ k: u.fled === 'selfish' ? 'selfFlee' : 'cowardFlee', id: u.id }); if (u.cov) qkEv.push({ k: 'cover', id: u.id, n: u.cov }); }
    const gain = s.dg.clear ? 0 : DG.prog(Dc, p0, res);
    const run = { rooms: res.rooms.map(r => r.ask ? r : { room: r.room, path: r.path, result: r.result }), cleared3: res.cleared3, boss: res.boss, risky: res.risky, mats: res.mats, rare: res.rare, gain, chip: DG.chip(p0) };
    return { ok, fight, qkEv, run };
  }
  function dgLaunch(s, party0, opt) {
    const why = dgWhy(s, party0) || (party0.find(a => a.state !== 'town') ? '마을에 없는 사람이 있습니다' : null); if (why) return { ok: false, why };
    const DG = DGr(), Dc = DGC(s), d = dgDef(s), party = reqSorted(party0), lead = party[0], QC = s.cfg.quirk;
    const U0 = party.map(m => unitOf(s, m, 0, null)), p0 = DG.odds(d, U0, lead, lead.risk, Dc, !!s.dg.clear);
    const pr = QKr() ? QKr().prep(U0, { Qc: QC, week: s.week, R: s.R, p: p0, risk: lead.risk, ate: () => false, dish: false, bad: (a, b) => relTier(relOf(s, a.id, b.id)) === 'bad', pal: (a, b) => relTier(relOf(s, a.id, b.id)) === 'good' }) : { ev: [], risk: lead.risk };
    const weeks = Dc.weeks, q = { id: s.nextId++, g: d.g, type: 0, name: d.name, weeks, reward: 0, self: true, dg: d.key, fameS: 0, fameF: 0, trustS: 0, trustF: 0 };
    for (const m of party) { m.state = 'quest'; m.until = s.week + weeks; }
    const x = { uid: s.uidNext++, q, party: party.map(m => m.id), rate: Math.round(p0 * 100), start: s.week, weeks, back: s.week + weeks, rates: party.map(() => 0) };
    if (opt && opt.live) {   // 2026-11-21 화면 단계: 갈림길 · 계속/귀환을 플레이어가 미니 뷰에서 고름 → 방마다 이어서 판정 (같은 씨앗으로 다시 돌려 앞 방 결과가 그대로 나옴)
      x.dgP = { seed: Math.floor(s.R() * 2147483647), risk: pr.risk, p0, ev: pr.ev, ch: [], pend: null, auto: [] }; x.p = p0;
      s.active.push(x); dgAdvance(s, x);
    } else {
      const res = DG.run(d, U0, lead, pr.risk, s.R, Dc, { log: true, cleared: !!s.dg.clear, choose: opt && opt.choose });
      const P = dgPack(s, res, p0, pr.ev);
      Object.assign(x, { p: P.ok ? 1 : 0, ok: P.ok, fight: P.fight, dgRun: P.run, qk: P.qkEv.length ? P.qkEv : undefined });
      s.active.push(x);
    }
    log(s, `${J(names(party), '이', '가')} 「${d.name}」으로 떠났습니다. (승산 ${['여유', '팽팽', '위험'][DG.chip(p0)]})`, 'depart', { who: party.map(m => m.name) });
    return { ok: true, uid: x.uid };
  }
  // 화면 단계 원정: 지금까지 고른 것으로 다시 돌려 멈춘 곳(다음 질문)과 마지막 싸움을 갱신. fin = 귀환 — 남은 질문은 대장 성향대로
  function dgReplay(s, x, fin) {
    const DG = DGr(), Dc = DGC(s), d = dgDef(s), P = x.dgP, party = x.party.map(id => s.advs.find(a => a.id === id)).filter(Boolean);
    const U0 = party.map(m => unitOf(s, m, 0, null)), lead = party[0]; let i = 0;
    const Rl = mulberryG(P.seed ^ 0x2545F491);
    const choose = (kind) => { if (i < P.ch.length) return P.ch[i++]; if (!fin) return undefined; const v = DG.lean(lead, Rl) > 0; P.auto.push(kind); i++; return v; };
    return DG.run(d, U0, lead, P.risk, mulberryG(P.seed), Dc, { log: true, cleared: !!s.dg.clear, choose });
  }
  function dgAdvance(s, x) {
    const res = dgReplay(s, x, false), P = x.dgP;
    P.pend = res.pending ? Object.assign({ k: P.ch.length }, res.pending) : null;
    const pk = dgPack(s, res, P.p0, P.ev); x.fight = pk.fight;   // 미니 뷰: 지금까지 마지막 방 싸움
    if (!res.pending) dgFinish(s, x, res);   // 질문이 더 없으면 결과 확정
  }
  function dgFinish(s, x, res) { const P = x.dgP, pk = dgPack(s, res, P.p0, P.ev); Object.assign(x, { ok: pk.ok, p: pk.ok ? 1 : 0, fight: pk.fight, dgRun: pk.run, qk: pk.qkEv.length ? pk.qkEv : undefined }); P.pend = null; P.done = true; }
  // 플레이어 선택: kind 'path' → v true = 위험한 길 / 'cont' → v true = 계속
  function dgChoose(s, uid, v) { const x = s.active.find(z => z.uid === uid && z.dgP); if (!x || !x.dgP.pend || x.dgP.done) return false; x.dgP.ch.push(!!v); dgAdvance(s, x); return true; }
  // 대장 성향대로라면 어느 쪽인지 (미니 뷰가 빛나게 보여 줄 기본값) — 귀환 때 자동 선택과 같은 난수
  function dgLean(s, uid) {
    const x = s.active.find(z => z.uid === uid && z.dgP); if (!x) return null; const lead = s.advs.find(a => a.id === x.party[0]); if (!lead) return null;
    const Rl = mulberryG(x.dgP.seed ^ 0x2545F491); let v = false; for (let k = 0; k <= x.dgP.ch.length; k++) v = DGr().lean(lead, Rl) > 0; return v;
  }
  const dgPending = s => s.active.filter(x => x.dgP && x.dgP.pend && !x.dgP.done).map(x => Object.assign({ uid: x.uid, lean: dgLean(s, x.uid) }, x.dgP.pend));
  function dgSettle(s, x) { if (!x.dgP || x.dgP.done) return; const res = dgReplay(s, x, true); dgFinish(s, x, res); }   // 귀환 직전: 남은 질문은 대장 성향대로
  // 2026-12-01 넘김 글 46절 · 결정 기록 17-4: 의뢰서로 오르는 애착 — 사람마다 해낸 수(n)가 adv.attachEvery의 배수일 때 +adv.attachSuccess · 화분은 deco.attachEvery의 배수일 때 +deco.attach 더
  //   던전은 a.done을 세지 않아 따로 센 수(a.dgDone)로 같은 셈을 함 · 화분은 던전에 붙지 않던 예전 그대로(noPlant)
  function doneAttach(s, a, n, noPlant) {
    const A = s.cfg.adv, DV = s.cfg.deco, ev = A.attachEvery || 1, pe = DV.attachEvery || 1; let add = 0;
    if (n > 0 && n % ev === 0) add += A.attachSuccess || 0;
    const pe2 = s.place.items.some(it => it.id === 'plant' && decoForm(s, it) === 'plantLaurel') ? (DV.pairAttachEvery || pe) : pe;   // 57절 5-3: 월계수 화분
    if (!noPlant && hasDeco(s, 'plant') && n > 0 && n % pe2 === 0) add += DV.attach || 0;
    if (add) a.attach = Math.min(100, a.attach + add);
  }
  function dgReturn(s, x, party, ok) {
    const DG = DGr(), Dc = DGC(s), d = dgDef(s), R = x.dgRun, G = s.cfg.growth, A = s.cfg.adv, D = s.dg; if (!D) return;
    for (const a of party) { if (!a || !a.alive) continue; gainXp(s, a, G.xpBase * Math.pow(G.xpGradeMult, d.g) * (ok ? 1 : G.xpFailRate) * (QKr() ? QKr().xpMul(s.cfg.quirk, a, rivalHere(s, a)) : 1)); if (ok) { a.dgDone = (a.dgDone || 0) + 1; doneAttach(s, a, a.dgDone, true); } }
    const M1 = 'mat_mine_E', M2 = 'mat_study_E'; s.mats = s.mats || {}; s.knownMats = s.knownMats || {};
    if (R.mats) { s.mats[M1] = (s.mats[M1] || 0) + R.mats; s.knownMats[M1] = true; } if (R.rare) { s.mats[M2] = (s.mats[M2] || 0) + R.rare; s.knownMats[M2] = true; }
    const p0 = D.prog; if (!D.clear) D.prog = Math.min(100, D.prog + R.gain);
    const far = R.boss ? '보스까지' : R.cleared3 ? '방 3까지' : `방 ${Math.max(1, R.rooms.filter(r => r.result === 'win').length + 1)}에서 귀환`;
    log(s, `${J(names(party.filter(Boolean)), '이', '가')} 「${d.name}」에서 돌아왔습니다 — ${far}${R.risky ? ` · 위험한 길 ${R.risky}번` : ''}${D.clear ? '' : ` · 정복 +${R.gain}% (${D.prog}%)`}${R.mats || R.rare ? ` · 소재 ${matName(M1)} ${R.mats}${R.rare ? ` · ${matName(M2)} ${R.rare}` : ''}` : ''}.`, ok ? 'success' : 'fail', { who: party.filter(Boolean).map(a => a.name) });
    D.runs.unshift({ w: x.start, party: x.party, rooms: R.rooms.filter(r => !r.ask).length, boss: R.boss, gain: R.gain, ok, p: x.rate, risky: R.risky, res: (R.rooms.filter(r => r.result).slice(-1)[0] || {}).result }); if (D.runs.length > 20) D.runs.length = 20;
    if (Dc.set && !D.setRecipe && p0 < Dc.setAt && D.prog >= Dc.setAt) { D.setRecipe = s.week; log(s, `「${d.name}」 정복 ${Dc.setAt}% — 대장간에서 고블린 사냥꾼 세트를 만들 수 있게 되었습니다.`, 'dungeon'); }
    if (!D.clear && D.prog >= 100) {
      D.clear = s.week; log(s, `「${d.name}」을 정복했습니다!`, 'dungeon', { dgClear: d.key });
      if (Dc.royal) { s.fame = ((s.fame || 0) + Dc.clearFame); s.gold += Dc.clearGold; s.month.royal = (s.month.royal || 0) + Dc.clearGold; D.royal = s.week; log(s, `왕국에서 「${d.name}」 정복의 노고를 치하하며 포상금 ${Dc.clearGold}G를 보내왔습니다. 길드의 이름이 널리 퍼집니다. (명성 +${Dc.clearFame})`, 'dungeon', { dgRoyal: d.key }); }   // 2026-11-20 사용자: 100% 달성 때 왕국이 치하 (연출은 2단계 시안)
      const rare = d.items.find(it => it.rare); if (Dc.rare && rare && !D.rare) { D.rare = { key: rare.key, holder: null, gone: null }; s.gearInv = s.gearInv || {}; s.gearInv[rare.key] = 1; log(s, `보물 「${rare.name}」을 손에 넣었습니다. 길드에 하나뿐인 장신구입니다.`, 'dungeon'); }
      const dd = DISH.find(z => z.dungeon === d.key); if (Dc.recipe && dd && !s.dishes[dd.name]) { s.dishes[dd.name] = s.week || 1; syncMeals(s); for (const m of dd.mats) s.knownMats[m] = true; log(s, `던전에서 요리 조합법을 얻었습니다: ${dd.name}`, 'unlock'); }
      if (Dc.title) for (const a of party) if (a && a.alive) { (a.dgTitles = a.dgTitles || []).push(d.key); a.attach = Math.min(100, a.attach + Dc.titleAttach); (a.career = a.career || []).push({ week: s.week, text: `「${d.name}」 정복 — 칭호 「고블린 소탕꾼」` }); }
    }
  }
  // 세트 장비 만들기 · 특별 장비 주기 (화면은 시안 확정 뒤 — 지금은 자동 진행 · 측정용으로 씀)
  const dgItems = s => (dgOn(s) && s.dg ? dgDef(s).items : []);
  function dgCraftWhy(s, key) {
    const it = DGr() && DGr().items[key]; if (!it || it.rare) return '만들 수 없는 장비입니다'; if (!DGC(s).set) return '세트 장비가 꺼져 있습니다';
    if (!s.dg || !s.dg.setRecipe) return `정복 ${DGC(s).setAt}%에 조합법을 얻습니다`;
    const lack = it.recipe.filter(r => ((s.mats || {})[r.m] || 0) < r.n); if (lack.length) return '소재가 모자랍니다: ' + lack.map(r => `${matName(r.m)} ${(s.mats || {})[r.m] || 0}/${r.n}`).join(', ');
    if (s.gold < DGC(s).craftFee) return `공임이 모자랍니다 (${DGC(s).craftFee}G)`; return null;
  }
  function dgCraft(s, key) { const why = dgCraftWhy(s, key); if (why) return { ok: false, why }; const it = DGr().items[key]; for (const r of it.recipe) s.mats[r.m] -= r.n; s.gold -= DGC(s).craftFee; s.month.gift = (s.month.gift || 0) - DGC(s).craftFee; s.gearInv = s.gearInv || {}; s.gearInv[key] = (s.gearInv[key] || 0) + 1; log(s, `대장간에서 ${it.name}을 만들었습니다. (공임 ${DGC(s).craftFee}G)`, 'unlock'); return { ok: true }; }
  function dgGive(s, aid, key) {
    const a = s.advs.find(x => x.id === aid), it = DGr() && DGr().items[key]; if (!a || !a.alive || !it) return { ok: false, why: '줄 수 없습니다' };
    if (!((s.gearInv || {})[key] > 0)) return { ok: false, why: '창고에 없습니다' };
    s.gearInv[key]--; a.sp = Array.isArray(a.sp) ? a.sp.slice() : [null, null, null];
    const old = a.sp[it.slot]; if (old && DGr().items[old] && !DGr().items[old].rare) s.gearInv[old] = (s.gearInv[old] || 0) + 1;   // 바꾸면 앞 세트 장비는 창고로 (레어는 주인만 바뀜)
    if (old && DGr().items[old] && DGr().items[old].rare && s.dg && s.dg.rare) s.gearInv[old] = 1;
    a.sp[it.slot] = key; if (eqOf(a)[it.slot] < it.g) setEq(a, it.slot, it.g, s);
    if (it.rare && s.dg && s.dg.rare) { const prev = s.advs.find(b => b.id === s.dg.rare.holder); if (prev && prev !== a && Array.isArray(prev.sp)) prev.sp[2] = null; s.dg.rare.holder = a.id; }
    (a.career = a.career || []).push({ week: s.week, text: `마스터에게 ${it.name}을 받음` }); log(s, `${J(a.name, '이', '가')} ${it.name}을 받았습니다.`, 'grow', { who: [a.name] });
    return { ok: true };
  }
  // 자동 진행(측정용): 던전이 열려 있고 원정 중이 아니면 파티를 보냄 · 세트를 만들어 줌 · 레어를 가장 센 모험가에게
  function dgAuto(s) {
    const Dc = DGC(s); if (!Dc.auto || !dgOn(s) || !s.dg || dgActive(s) || s.dg.plan || goBlocked(s)) return;   // auto 0 = 검증 봇은 던전을 쓰지 않음 (관문 1 기준)
    for (const it of dgItems(s)) if (!it.rare) if (!s.dg.made || !s.dg.made[it.key]) if (!dgCraftWhy(s, it.key) && s.gold - Dc.craftFee > 30) { dgCraft(s, it.key); (s.dg.made = s.dg.made || {})[it.key] = 1; }   // 자동 진행: 부위마다 한 벌만
    const inReq = a => reqOf(s).open.some(r => r.party.includes(a.id));
    const pool = s.advs.filter(a => a.alive && !reqReserved(s, a) && !inReq(a) && (a.state === 'town' || (Dc.autoWait && a.until <= s.week + 1)));   // 곧 돌아올 사람까지 (예약), 리퀘스트 파티 제외
    if (s.dg.runs.length && s.week - s.dg.runs[0].w < Dc.autoGap) return;   // 자동 진행은 autoGap주에 한 번 (게시판 · 리퀘스트 사람을 다 빼가지 않게) [임시]
    for (const it of dgItems(s)) while ((s.gearInv || {})[it.key] > 0) { const c = pool.filter(a => !(a.sp && a.sp[it.slot] === it.key)).sort((x, y) => y.lv - x.lv)[0] || s.advs.filter(a => a.alive && !(a.sp && a.sp[it.slot] === it.key)).sort((x, y) => y.lv - x.lv)[0]; if (!c) break; dgGive(s, c.id, it.key); }
    if (s.dg.clear && !Dc.keep) return;
    const [mn, mx] = Dc.party; if (pool.length < mn) return;
    const P = pool.slice().sort((x, y) => y.lv - x.lv); let best = null;
    for (let n = mn; n <= Math.min(mx, P.length); n++) for (let st = 0; st + n <= P.length; st++) { const party = P.slice(st, st + n), p = dgOdds(s, party, 'lean'); /* 자동 진행은 대장 성향대로 길을 고르므로 그 승산 */ if (p < (Dc.autoMode ? 0.4 : Dc.autoTh)) continue; const score = Dc.autoMode ? -Math.abs(p - 0.55) : p; if (!best || score > best.score) best = { party, p, score }; }
    if (best) dgPlan(s, best.party.map(a => a.id), true);
  }
  function qkReturn(s, x, party, ok) {
    const QC = s.cfg.quirk || {}, by = id => party.find(m => m && m.id === id), qname = x.q.name || qn(x.q);
    for (const e of x.qk) {
      const a = by(e.id); if (!a) continue;
      if (e.k === 'quarrel') { const b = by(e.with); if (b) relAdd(s, a.id, b.id, -QC.hotFightRel); qkLog(s, a, 'quarrel', `${J(a.name, '이', '가')} ${b ? J(b.name, '과', '와') : '동료와'} 「${qname}」에서 다퉜습니다. (다혈질 · 둘 다 공격 −${QC.hotFightAtk}, 친밀도 −${QC.hotFightRel})`, { with: e.with }); }
      else if (e.k === 'selfFlee') { for (const b of party) if (b && b !== a) relAdd(s, a.id, b.id, -QC.selfishRel); qkLog(s, a, 'selfFlee', `${J(a.name, '이', '가')} 「${qname}」에서 동료를 두고 혼자 물러났습니다. (이기적 · 동료 친밀도 −${QC.selfishRel})`); }
      else if (e.k === 'cowardFlee') qkLog(s, a, 'cowardFlee', `${J(a.name, '이', '가')} 「${qname}」에서 겁을 먹고 먼저 물러났습니다. (겁쟁이 · 부상 없음)`);
      else if (e.k === 'hunger') qkLog(s, a, 'hunger', `${J(a.name, '이', '가')} 배가 고파 「${qname}」에서 힘을 못 썼습니다. (대식가 · 요리를 먹지 않고 출발)`);
      else if (e.k === 'rush') qkLog(s, a, 'rush', `${J(a.name, '이', '가')} 라이벌에게 지지 않으려고 「${qname}」에서 무리했습니다. (경쟁심 · 후퇴선 ↓)`);
      else if (e.k === 'cover') qkLog(s, a, 'cover', `${J(a.name, '이', '가')} 「${qname}」에서 위기에 빠진 동료를 감쌌습니다. (헌신)`, { n: e.n });
    }
  }
  function returns(s, mode) {   // mode 'beat' = 박자로 도는 게시판 원정(backT), 그 밖 = 주 단위의 옛 원정 (2026-11-27 바닥 ①)
    const Q = s.cfg.quest, G = s.cfg.growth, A = s.cfg.adv, E = s.cfg.econ;
    const due = mode === 'beat' ? (x => !x.nw && x.backT != null && x.backT <= s.tick) : (x => !x.nw && x.backT == null && x.back <= s.week);   // 새 의뢰(nw)는 nqBeat가 정산
    const back = s.active.filter(due); if (!back.length) return; s.active = s.active.filter(x => !due(x));
    for (const x of back) {
      if (x.uid != null) { if (s.settled[x.uid] != null) continue; s.settled[x.uid] = s.week; }   // 같은 원정은 한 번만 정산

      if (x.dgP) dgSettle(s, x);   // 2026-11-21 화면 단계 던전 원정: 고르지 않은 갈림길은 대장 성향대로 정하고 결과 확정
      const party = x.party.map(id => s.advs.find(a => a.id === id));
      const q = x.q, F = x.fight; s.month.quests++; seeMons(s, q);
      const ok = x.ok != null ? x.ok : F ? F.win : s.R() < x.p;   // 예전 저장(출발 때 결과 없음)은 귀환 때 판정
      if (F) { s.stats.combat++; if (ok) s.stats.combatWin++; }
      const lv0 = s.qlv && q.tid && s.qlv[q.tid] ? s.qlv[q.tid].lv : null;   // 기억(qlv)용: 이번 귀환으로 의뢰 레벨이 올랐는지
      qlvAfter(s, q, ok);
      if (x.dgRun) dgReturn(s, x, party, ok);   // 2026-11-20 던전 원정: 보상 · 정복 수치 (게시판 의뢰의 수입 · 명성 · 신뢰 · 인구는 없음)
      else if (ok) {
        if (!q.self) s.subHalf = (s.subHalf || 0) + q.reward;   // 반기 보조금 실적: 외부 의뢰의 기본 보상(×2 전), 원정 번호당 한 번(정산 1회 보장), 길드 자가 발주 제외 (V2 결정 13)
        s.stats.done++; s.month.success++; s.month.popAdd = (s.month.popAdd || 0) + (s.cfg.town.perSuccess[q.g] || 0);   // 의뢰 성공 → 인구 (2026-11-13)
        trapCount(s, q);   /* 126절 마 */
        const RW = q.gq != null ? 0 : q.reward * (q.x2 ? 2 : 1), DV = s.cfg.deco;   // 길드 의뢰: 보상은 납품마다 (dropMats)   // ×2 의뢰는 골드만 2배 (명성·경험치는 그대로)
        const sp = econSplit(RW, x.rates && x.rates.length === party.length ? x.rates : party.map(m => rateOf(s, m, q)));   // 출발 때 수수료로 정산 (귀환 전 정책 변경 무시), 예전 저장은 지금 요율
        const fee = sp.guild + (hasDeco(s, 'bench') && q.gq == null ? DV.gold : 0), resale = RW * E.resaleRate;   // 벤치 +5G는 중계 수입에 더함 · 소재 자동 차익은 4단계(E4-3)에서 정리
        s.gold += fee + resale; s.month.fee += fee; s.month.resale += resale;
        party.forEach((a, i) => { if (a.contract && x.start >= a.contract.start && x.start <= a.contract.end) { ctLog(a.contract, 'done'); ctLog(a.contract, 'net', sp.net[i]); ctLog(a.contract, 'fee', sp.fee[i]); } });   // 계약 결산 기록
        party.forEach((a, i) => { a.wallet += sp.net[i]; (a.earn = a.earn || []).push({ w: s.week, b: sp.base[i] }); a.earn = a.earn.filter(e => e.w > s.week - (s.cfg.contract ? s.cfg.contract.look : 8)); });   // earn: 최근 기준액 기록 (계약 수락 판단, 결정 5)
        for (const a of party) {
          a.done++; sk2Count(s, a, q, q.type);   /* 115절 가-3 */
          gainXp(s, a, (G.xpBase * Math.pow(G.xpGradeMult, q.g) + (hasDeco(s, 'map') ? DV.xp : 0)) * (QKr() ? QKr().xpMul(s.cfg.quirk, a, rivalHere(s, a)) : 1));   // 2026-11-20 버릇: 이기적 · 경쟁심 경험치 +
          growStat(s, a, q.type, Q.subGrowth, QTYPE[q.type] || '의뢰', true);   /* 108절 2 */   // 2026-11-27 ②-B: 퀘스트로 얻은 몫은 a.kept에도
          if (q.gq != null) planGrow(s, a, q, q.type);   /* 106절 3 (plan,on 1 · 42-219): 옛 길로 정산되는 길드 의뢰(납품 · 사냥터 · 정찰 · 순찰 · 일손 · 훈련)도 한 번으로 — 그 종이의 유형으로 */
          doneAttach(s, a, a.done);   // 46절: 옛 종이도 같은 셈
          if (q.g >= a.grade + 1 || (q.g >= a.grade && a.grade === s.grade)) a.ach++;
          tryGradeUp(s, a);
        }
        s.fame = ((s.fame || 0) + (q.fameS != null ? q.fameS : s.cfg.fame.succ[q.g]) + (hasDeco(s, 'banner') ? DV.fame : 0));
        // 소재 획득: 편집기 보상표 확률대로 (요리는 이제 식당에서 조합으로만 발견 — 예전 '토벌·사냥 성공 시 50% 해금'은 없앰)
        dropMats(s, q, party);
        if (hasDeco(s, 'locker')) { const T = QBYID[q.tid], b = T && (T.rewards || []).reduce((x, r) => (!x || r.p > x.p ? r : x), null); if (b) { s.mats[b.m] = (s.mats[b.m] || 0) + DV.mat; if (!s.knownMats[b.m]) { s.knownMats[b.m] = true; const m = MAT[b.m]; if (m) log(s, `처음 보는 소재를 얻었습니다: ${m.name}`, 'unlock'); } } }   // 사물함: 기본 소재 +1
        log(s, `${J(names(party), '이', '가')} ${qn(q)} 의뢰에 성공했습니다.${q.x2 ? ' (×2 보상)' : ''} 길드 수입 ${Math.round(fee + resale)}G.`, 'success', { who: party.map(x => x.name) });
      } else {
        const tr0 = s.trust, fa0 = s.fame || 0;
        s.stats.fail++; if (x.late) s.stats.late = (s.stats.late || 0) + 1;    // 늦장 실패: 명성 · 신뢰 그대로 (결정 30)
        for (const a of party) { gainXp(s, a, G.xpBase * Math.pow(G.xpGradeMult, q.g) * G.xpFailRate * (QKr() ? QKr().xpMul(s.cfg.quirk, a, rivalHere(s, a)) : 1)); if (a.contract && x.start >= a.contract.start && x.start <= a.contract.end) ctLog(a.contract, 'fail'); }
        log(s, x.late ? `${J(names(party), '이', '가')} 늦장을 부리다 ${qn(q)} 의뢰의 기한을 넘겼습니다. (명성은 그대로)` : `${J(names(party), '이', '가')} ${qn(q)} 의뢰에 실패했습니다. ${failWhy(x.fight)}${lossTxt(tr0 - s.trust, fa0 - (s.fame || 0))}`, 'fail', { who: party.map(x => x.name) });
      }
      if (q.gq != null) gqAfter(s, q, ok, party);
      if (q.esc) escAfter(s, q, ok);   // 2026-11-20 상단 호위   // 2026-11-20 길드 의뢰: 다시 게시 · 끝
      for (const a of party) { a.state = 'town'; a.until = 0; }
      if (q.rq) reqReturn(s, x, ok, party);   // 리퀘스트(지명) 귀환: 보상 · 실패 처리
      if (F) for (const u of F.units) {   // 전투의 대가: 물약 소모, 쓰러진 사람은 사망 판정 → 살면 부상
        const a = party.find(m => m && m.id === u.id); if (!a) continue;
        a.pots = u.pots; if (u.pots2 || a.pots2) a.pots2 = u.pots2 || 0; s.stats.potions += u.used;
        hpBack(s, a, u.hp, u.maxHp, u.mp, u.maxMp, u.down && !u.fled);   // 2026-11-27 ②-C: 싸움이 끝난 체력 · 마력 그대로 (혼자 물러난 사람은 남은 만큼)
        if (!u.down || u.fled || tutR(s)) continue;   /* 80절 튜-규-F: 튜토리얼 두 달 동안은 돌아오지 못함 · 부상 없음 */   // 2026-11-20 버릇: 혼자 물러난 사람(겁쟁이 · 이기적)은 부상 없음
        const kitOn = false;   /* 5-38: 옛 길도 돌아올 때 막지 않음 — 미리 셈하는 싸움 안에서 다시 일어남 */ if (!kitOn) s.stats.injuries++;   // 58절: 그 원정의 구급 주머니가 있으면 부상을 막음 (죽음의 판정은 그대로)
        const d = (q.death != null ? q.death : Q.deathBase[q.g]) * CB.C.deathRisk[a.risk] * (1 - 0.15 * Math.min(1, effN(s, '의무실')));
        if (s.R() < d) { a.alive = false; a.dead = true; a.state = 'dead'; s.stats.deaths++; log(s, `${J(a.name, '이', '가')} ${qn(q)} 의뢰에서 쓰러져 돌아오지 못했습니다.`, 'death', { who: [a.name] }); continue; }
        if (kitOn) { s.stats.kitSaved = (s.stats.kitSaved || 0) + 1; { const K2 = prepStats(s).kit = prepStats(s).kit || { n: 0, by: 0, saved: 0 }; K2.saved++; K2.oldSaved = (K2.oldSaved || 0) + 1; } log(s, `${J(a.name, '이', '가')} 쓰러졌지만 구급 주머니 덕에 걸어서 돌아왔습니다.`, 'injury', { who: [a.name] }); continue; }
        const wk = Math.max(1, CB.C.injuryWeeks[q.g] - (s.built['의무실'] ? CB.C.injuryClinic : 0) - (hasDeco(s, 'fireplace') ? s.cfg.deco.injury : 0) + (CB.QK ? CB.QK.injAdj(s.cfg.quirk, a, u.cov ? { covered: u.cov } : null, x.start) : 0));   // 벽난로 −1주 · 2026-11-20 술꾼 −1주 / 헌신(감싸다 쓰러짐) +1주
        s.stats.injWeeks = (s.stats.injWeeks || 0) + wk;   // 58절 확인: 부상으로 쉰 주의 합
        a.state = 'injured'; a.until = s.week + wk; a.untilT = s.tick + wk * BPW(s); a.injuredAt = s.week; a.injuredFrom = q.name || `${GR[q.g]}급 ${QTYPE[q.type]} 의뢰`;   // 모험가 팝업 오버 창용
        log(s, `${J(a.name, '이', '가')} 전투에서 쓰러져 부상을 입었습니다. ${wk}주 동안 쉽니다.`, 'injury', { who: [a.name] });
      }
      memQuest(s, x, ok, party, lv0);   // 2026-11-18 모험가 기억 (대사용, 규칙 영향 없음)
      if (x.qk) qkReturn(s, x, party, ok);   // 2026-11-20 버릇: 터진 일 → 친밀도 · 기록 · 말풍선
      for (const a of party) if (a) afterReturn(s, a);   // 2026-11-27 바닥 ① (1-2): 쉴지 바로 나갈지
    }
  }
  // 돌아온 뒤 (1-2): 체력을 반 넘게 잃었으면 쉼. 아니면 쉬고 싶은 마음(성향 셋)의 확률로 쉼 [조정]. 쉼 = 체력 · 마력이 다 찰 때까지
  function afterReturn(s, a) {
    if (!a.alive || a.state !== 'town') return;
    const A = s.cfg.adv; maxOf(s, a);
    let rest = a.hp < a.hpMax * A.restHurt;
    if (!rest) rest = s.R() < Math.max(A.restMin, Math.min(A.restMax, A.restBase + A.restRisk[a.risk] + A.restSpend[a.spend] + A.restSocial[a.social]));
    a.sub = rest ? 'rest' : 'idle'; a.readyT = s.tick; a.lookT = s.tick;
  }


  // ---------- 계약 모험가 (경제 개편 V2 2 · 3단계 · 결정표 docs/design/economy_v2_decisions.md, 수치는 balance.csv contract.* [임시]) ----------
  const CCF = s => s.cfg.contract;
  const cActive = (s, a) => !!(a && a.alive && a.contract && s.week >= a.contract.start && s.week <= a.contract.end);
  const cCallsLeft = (s, a) => { const C = CCF(s), c = a.contract; return c ? C.callMax - c.calls.filter(w => w > s.week - C.callWin).length : 0; };
  const cPastEnd = (s, a, weeks) => !!(a && a.contract && !a.contract.next && s.week + (weeks || 1) > a.contract.end);   // 결정 9: 돌아오는 주가 계약 끝을 넘음 (갱신이 정해져 있으면 괜찮음)
  const contractOpen = s => !!s.built['집무실'];   // 결정 2: F급 + 집무실
  const contractedN = s => s.advs.filter(a => a.alive && a.contract).length;
  function earnMonthly(s, a) { const C = CCF(s), L = (a.earn || []).filter(e => e.w > s.week - C.look); return Math.floor(L.reduce((t, e) => t + e.b, 0) * WPM / C.look); }   // 최근 8주 기준액 → 한 달치
  const contractDefault = s => { const C = CCF(s); return { weeks: C.weeks, rate: C.rate, pay: C.pay, sup: C.sup }; };
  function contractWhy(s, a) {   // 계약을 제안할 수 없는 까닭 (없으면 null)
    const C = CCF(s);
    if (!contractOpen(s)) return '집무실을 지으면 계약할 수 있습니다';
    if (!a || !a.alive) return '길드에 없는 모험가입니다';
    if (a.contract) { if (a.contract.next) return '다음 계약이 이미 정해져 있습니다'; if (s.week < a.contract.end - 1) return `계약 중입니다 (끝나기 2주 전부터 갱신할 수 있어요)`; }
    else if (contractedN(s) >= C.slots) return `계약 정원(${C.slots}명)이 찼습니다`;
    if (a.attach < C.minAttach) return `애착 ${C.minAttach} 이상이어야 합니다`;
    if ((a.done || 0) < C.minDone) return `의뢰 성공 ${C.minDone}회 이상이어야 합니다`;
    if (s.gold < 0) return '금고 적자 — 금고가 0G 이상이 되면 계약할 수 있어요';   // 결정 7
    return null;
  }
  function contractTermsWhy(s, t) {
    const C = CCF(s), inR = (v, lo, hi, st) => Number.isInteger(v) && v >= lo && v <= hi && v % st === 0;
    if (!C.weeksOpt.includes(t.weeks)) return '계약 기간은 ' + C.weeksOpt.join(' · ') + '주 중에서 고릅니다';
    if (!C.rateOpt.some(r => Math.abs(r - t.rate) < 1e-9)) return '길드 몫은 ' + C.rateOpt.map(r => Math.round(r * 100) + '%').join(' · ') + ' 중에서 고릅니다';
    if (!inR(t.pay, 0, C.payMax, C.step)) return `월 보수는 0~${C.payMax}G, ${C.step}G 단위입니다`;
    if (!inR(t.sup, 0, C.supMax, C.step)) return `지원 한도는 0~${C.supMax}G, ${C.step}G 단위입니다`;
    return null;
  }
  const contractMinPay = (s, a) => { const M = CCF(s).minPay; return Array.isArray(M) ? (M[Math.min(a.grade || 0, M.length - 1)] || 0) : (M || 0); };
  function contractEval(s, a, t) {   // 결정 5 복합식: 계약 쪽 월수입 ≥ 자유 쪽 월수입 × 요구 비율 → 수락 (같은 조건은 늘 같은 답)
    const C = CCF(s), B = earnMonthly(s, a), free = Math.floor(B * (1 - feeRate(s)) + 1e-9);
    const offer = Math.floor(B * (1 - t.rate) + 1e-9) + t.pay + Math.floor(t.sup * C.supUse);
    const ratio = Math.max(C.ratioMin != null ? C.ratioMin : 0, 1 - C.attachAdj * Math.max(0, Math.min(70, a.attach - 30)) / 70 + (C.spendReq[a.spend] - 1) + (C.riskReq[a.risk] - 1) + (C.socialReq[a.social] - 1));   // 결정 48 ①: 애착 할인이 자유 수입 아래로 내려가지 않음 (하한 ratioMin 1.0)
    const need = Math.floor(free * ratio + 1e-9), minPay = contractMinPay(s, a), lowPay = t.pay < minPay;   // 결정 48 ②: 자유를 포기하는 값 = 등급별 최소 월 보수
    const mood = lowPay ? 'no' : offer >= need * (1 + C.maybe) ? 'yes' : offer > need * (1 - C.maybe) ? 'maybe' : 'no';   // 화면은 3단계만 (정수 원칙)
    return { base: B, free, offer, need, minPay, lowPay, ok: !lowPay && offer >= need, mood };
  }
  function contractPropose(s, aid, terms) {
    const a = s.advs.find(x => x.id === aid), why = contractWhy(s, a); if (why) return { ok: false, why };
    const t = Object.assign(contractDefault(s), terms || {}), tw = contractTermsWhy(s, t); if (tw) return { ok: false, why: tw };
    const e = contractEval(s, a, t);
    if (!e.ok && e.lowPay) return { ok: false, mood: 'no', line: `계약에 묶이는 만큼 월 보수는 적어도 ${e.minPay}G는 받아야겠어요.` };
    if (!e.ok) return { ok: false, mood: e.mood, line: e.mood === 'maybe' ? '음… 조금만 더 생각해 볼게요. 조건이 살짝 아쉬워요.' : '이 조건이면 혼자 일하는 게 낫겠어요.' };
    const c = { weeks: t.weeks, rate: t.rate, pay: t.pay, sup: t.sup };
    if (a.contract) { a.contract.next = c; log(s, `${J(a.name, '이', '가')} 계약을 갱신했습니다. (${t.weeks}주 · 길드 몫 ${Math.round(t.rate * 100)}% · 월 ${t.pay}G)`, 'grow', { who: [a.name] }); }
    else { a.contract = Object.assign(c, { start: s.week, end: s.week + t.weeks - 1, calls: [], wk: 0, supMonth: 0, since: s.week, log: { done: 0, fail: 0, nom: 0, net: 0, fee: 0, pay: 0, sup: 0, att0: Math.round(a.attach) } }); (a.career = a.career || []).push({ week: s.week, text: `길드와 ${t.weeks}주 계약` }); log(s, `${J(a.name, '이', '가')} 길드의 계약 모험가가 되었습니다. (${t.weeks}주 · 길드 몫 ${Math.round(t.rate * 100)}% · 월 ${t.pay}G · 지원 ${t.sup}G)`, 'grow', { who: [a.name] }); }
    return { ok: true, mood: e.mood, line: '좋아요, 마스터. 잘 부탁드려요.' };
  }
  // 2026-11-19 계약 결산 카드(테스트 의견 10 ⑥): 계약 한 번 동안의 기록. 끝나거나 갱신될 때 s.ctDone 에 쌓고 화면이 카드로 보여 줌 (규칙 · 돈에는 영향 없음)
  const ctLog = (c, k, v) => { if (!c) return; const L = c.log || (c.log = { done: 0, fail: 0, nom: 0, net: 0, fee: 0, pay: 0, sup: 0 }); L[k] = (L[k] || 0) + (v == null ? 1 : v); };
  function ctClose(s, a, c, how) { const L = c.log || {}; (s.ctDone = s.ctDone || []).push({ id: a.id, name: a.name, how, weeks: c.weeks, start: c.start, end: c.end, rate: c.rate, done: L.done || 0, fail: L.fail || 0, nom: L.nom || 0, net: L.net || 0, fee: L.fee || 0, pay: L.pay || 0, sup: L.sup || 0, att0: L.att0 != null ? L.att0 : null, att1: Math.round(a.attach) }); if (s.ctDone.length > 5) s.ctDone.shift(); }
  function contractPay(s, a, why) {   // 근무한 주만큼 보수 지급 (금고 마이너스 허용, 결정 7)
    const c = a.contract; if (!c || !c.wk) return 0;
    const due = Math.floor(c.pay * c.wk / WPM); c.wk = 0; if (!due) return 0;
    s.gold -= due; s.month.cpay = (s.month.cpay || 0) - due; if (a.alive) a.wallet += due; ctLog(c, 'pay', due);
    return due;
  }
  function contractWeekly(s) {
    for (const a of s.advs) {
      const c = a.contract; if (!c) continue;
      if (!a.alive) { contractPay(s, a); log(s, `${a.name}의 계약이 끝났습니다.`, 'sys'); a.contract = null; continue; }   // 사망 · 떠남: 근무분 정산, 위로금은 미정(E3-6)
      if (s.week >= c.start && s.week <= c.end) c.wk = (c.wk || 0) + 1;
      if (s.week >= c.end) {   // 이번 주가 마지막 주: 근무분 정산 뒤 갱신 또는 종료
        contractPay(s, a);
        ctClose(s, a, c, c.next ? 'renew' : 'end');
        if (c.next) { const n = c.next; a.contract = Object.assign(n, { start: c.end + 1, end: c.end + n.weeks, calls: c.calls, wk: 0, supMonth: c.supMonth, since: c.since, log: { done: 0, fail: 0, nom: 0, net: 0, fee: 0, pay: 0, sup: 0, att0: Math.round(a.attach) } }); log(s, `${a.name}의 새 계약이 시작됩니다. (${n.weeks}주)`, 'grow', { who: [a.name] }); }
        else { a.contract = null; (a.career = a.career || []).push({ week: s.week, text: '계약 끝 · 자유 모험가로' }); log(s, `${a.name}의 계약이 끝나 자유 모험가가 되었습니다.`, 'sys', { who: [a.name] }); }
      }
    }
  }
  function contractMonthly(s) {
    const mk = Math.floor(s.week / WPM); s.paidMonth = s.paidMonth || {};
    for (const a of s.advs) { const c = a.contract; if (!c || !a.alive) continue; const key = a.id + ':' + mk; if (s.paidMonth[key]) continue; s.paidMonth[key] = 1; contractPay(s, a); c.supMonth = 0; }   // 같은 달은 한 번만 (결정 9 · E1-6)
    for (const k in s.paidMonth) if (+k.split(':')[1] < mk - 3) delete s.paidMonth[k];
  }

  function monthly(s) {
    const E = s.cfg.econ, A = s.cfg.adv, T = s.cfg.town, GE = s.cfg.gear;
    if (E.subsidyMode === 1) {   // 2026-11-17 V2 결정 13: 6 · 12월 말 반기 지급 = 반기 동안 성공한 외부 의뢰 기본 보상 합 × 50% [임시]
      if ((s.week / WPM) % (E.subsidyEvery || 6) === 0) { /* 2026-11-18 결정 23: 지급 간격(달) — 1 = 4주마다 [임시], 6 = 반기 */ const pay = Math.floor((s.subHalf || 0) * (E.subsidyRate != null ? E.subsidyRate : 0.5) + 1e-9); s.gold += pay; s.month.subsidy += pay; s.month.subsidyBase = s.subHalf || 0; s.subHalf = 0;
        if (pay > 0) { log(s, `왕국 보조금 ${pay}G가 들어왔습니다. (이번 달 성공한 의뢰 보상의 ${Math.round((E.subsidyRate != null ? E.subsidyRate : 0.5) * 100)}%)`, 'guild'); s.subPaid = pay; } }   // 2026-11-23 4차 13번: 받을 때 기록 · 알림 (전엔 장부 숫자만)
    } else { s.gold += E.subsidy[s.grade]; s.month.subsidy += E.subsidy[s.grade]; }   // 예전: 등급별 매달 고정
    if (s.settled) for (const k in s.settled) if (s.settled[k] < s.week - 12) delete s.settled[k];
    consignMonthly(s);   // 위탁품 판매 정산 (결정 12)
    contractMonthly(s);   // 계약 보수: 이번 달 근무 주만큼 월말 1회 지급 (결정 4 · 7)   // 정산 기록은 12주만 보관 (원정은 길어야 3주)
    const inTown = s.advs.filter(a => a.alive && a.state !== 'quest').length;
    s.month.inTown = inTown;   // 주점 매출은 2026-11-12부터 매주 술 1잔 단위 (departures 끝)
    let up = 0; for (const f of Object.keys(s.built)) up += (FAC_COST[f] != null ? E.buildCost[FAC_COST[f]] : 0) * E.upkeepRate;
    s.gold -= up; s.month.upkeep -= up;
    facWages(s);   // 57절 2장: 품삯
    if (F2ON(s)) f2Month(s);   /* 113절 가-4: 훈련 시설의 유지비 · 노후화 */
    if (s.req && s.req.popMonthly) s.month.popAdd = (s.month.popAdd || 0) + s.req.popMonthly;   // 리퀘스트 보상: 매달 인구 +N (영구)
    townMonthly(s);   // 2026-11-13: 정수 가산형 인구 + 민가
    for (const a of s.advs) if (a.alive && a.state !== 'quest') a.attach = Math.min(100, a.attach + A.attachPerMonthInTown * 0.5);
    for (const a of s.advs) if (a.alive && a.attach < A.leaveAttach && s.week - a.joined > A.leaveAfterYears * WPY && a.state !== 'quest') { a.alive = false; log(s, `${J(a.name, '이', '가')} 이 마을을 떠났습니다. (애착도 ${Math.round(a.attach)})`, 'leave', { who: [a.name] }); }
    // 새 모험가: 2026-11-17부터 명성 fameStep(5)마다 1명(fameArrivals, 매주). fameStep이 0일 때만 예전 확률 방식 = 기본 × 신뢰도 보정(0.7~1.3) × 명성 보정(1~1.6)
    if (!A.fameStep) { const F = s.cfg.fame, lam = A.arrivalPerMonth * (0.7 + 0.6 * s.trust / 100) * (1 + F.maxBonus * Math.min(1, (s.fame || 0) / F.full));
    let k = Math.floor(lam); if (s.R() < lam - k) k++;
    for (let i = 0; i < k && s.advs.filter(x => x.alive).length < advCap(s); i++) spawnAdv(s, {}); }   // 등급 상한이 차면 새 모험가는 오지 않는다
    // 장비 구매 (2026-11-18 대장간): 한 달에 1칸씩, 다음 칸 값 × (1 + 저축 성향 × 0.5)이 모이면 삼. 손님 기록은 대장간 진열대에 보임
    s.smithLog = (s.smithLog || []).filter(x => x.w > s.week - WPM * 3);
    for (const a of s.advs) {
      if (!a.alive || (GE.needSmith && !(s.townUnlock || {}).smith)) continue;   // 2026-11-19: 대장간(리퀘스트 「떠돌이 대장장이」)이 생기기 전에는 장비를 사지 않음
      const n = GE.pieceBuy === 0 ? eqNext(s, a) : wishOf(s, a); if (!n) continue;   // 54절 위-C · 위-D: 위시리스트의 물건을 삼
      const need = n.price * (1 + GE.reserveMult[a.spend] * 0.5);
      if (a.wallet >= need) { a.wallet -= n.price; if (n.k < 0) { for (let k = 0; k < 3; k++) setEq(a, k, n.g, s); } else if (n.k === 2) { a.accStat = GEAR_T[2].indexOf(GEAR_ITEMS().find(i => i.id === n.id).gtype); setEq(a, 2, n.g, s); } else setEq(a, n.k, n.g, s);
        if (n.id) wishAfter(s, a); if (a.bgN && s.stats.bg) s.stats.bg.self++; s.smithLog.unshift({ w: s.week, id: a.id, k: n.k, g: n.g, price: n.price, t: 'buy' }); log(s, `${J(a.name, '이', '가')} ${GR[n.g]}급 ${n.k < 0 ? '장비' : EQ_NAME[n.k]}를 샀습니다. (${Math.round(n.price)}G)`, 'grow', { who: [a.name] }); }
      else if (a.wallet >= need * 0.6) s.smithLog.unshift({ w: s.week, id: a.id, k: n.k, g: n.g, price: n.price, t: 'look', have: Math.floor(a.wallet), need: Math.ceil(need) });
    }
    if (s.smithLog.length > 30) s.smithLog.length = 30;
    proposeClasses(s);
    { const N = {}; for (const id in s.fac || {}) if (id !== 'kitchen' && s.fac[id] && s.fac[id].placed) N[id] = s.fac[id].monthN || 0; s.month.facN = N; }   // 60절의 덤: 그 달의 시설 손님 수 (놓인 시설만 · 0명도 · 적기만 함)
    const net = (s.month.train || 0) + (s.month.wage || 0) + Object.values(s.month.fac || {}).reduce((a, v) => a + v, 0) + s.month.fee + s.month.resale + s.month.meal + s.month.tavern + s.month.subsidy + s.month.upkeep + s.month.other + (s.month.reqIn || 0) + (s.month.scout || 0) + (s.month.prep || 0) + (s.month.cpay || 0) + (s.month.csup || 0) + (s.month.matBuy || 0) + (s.month.consign || 0) + (s.month.order || 0) + (s.month.gq || 0) + (s.month.car || 0) + (s.month.carBuy || 0) + (s.month.gift || 0) + (s.month.shop || 0) + (s.month.royal || 0);   // 2026-11-20 왕국 포상금 (던전 정복, main)   // 4단계: 소재 매입(음수) · 위탁 수수료   // 2026-11-17 V2: 계약 보수 · 지원(음수)   // 2026-11-16: 리퀘스트 보상(납품 금화) · 지명 섭외비 포함
    s.month.net = net; s.month.grade = s.grade; s.month.feeRate = feeRate(s);
    s.month.advs = s.advs.filter(a => a.alive).map(a => {   // 2026-11-24 개선 1 (사용자 18:09): 달마다 모험가의 성장 — 달 초 값(a.m0)과 견줌. 화면에만 씀 (규칙 · 난수와 무관)
      const now = { lv: a.lv, g: a.grade, done: a.done || 0, st: a.stats.map(v => Math.round(v)) }, m0 = a.m0 || { lv: 1, g: 0, done: 0, st: a.st0 || now.st, nw: true };
      a.m0 = now; return { id: a.id, lv0: m0.lv, lv: now.lv, g0: m0.g, g: now.g, done: now.done - m0.done, st: now.st.map((v, i) => v - (m0.st[i] != null ? m0.st[i] : v)), nw: !!m0.nw && (a.joined || 0) > 0 };
    });
    s.lastMonth = s.month; s.history.push(Object.assign({ week: s.week }, s.month)); delete s.history[s.history.length - 1].advs;   // 모험가 성장은 지난달 것만 둠 (저장 크기)
    log(s, `${dateLabel(s.week)} 결산: 운영 순이익 ${Math.round(net)}G (의뢰 ${s.month.quests}건, 성공 ${s.month.success}건)`, 'ledger', { net: Math.round(net), nq: s.month.quests, nok: s.month.success });
    s.month = blankLedger();
    for (const id in s.fac || {}) s.fac[id].monthN = 0;   // 56절 품-C: 이번 달 손님 수
  }
  const FAC_COST = { 게시판: null, 접수대: null, 주점: null, 판매창구: null, 관리소: 1, 집무실: 0, 훈련장: 2, 창고: 2, 추모실: 2, 정보실: 3, 의무실: 3, 도서관: 3, 해체장: 4, 휴게실: 5, '명예의 전당': 5 };


  // ---------- 길드 로비 배치 (2026-11-12, docs/design/guild_interior.md 10장) ----------
  // 바닥 14×14칸(gx: 오른쪽 벽 쪽, gy: 왼쪽 벽 쪽), 벽 L·R 각 14칸. 놓을 수 있는 칸은 data/lobby_grid.json (tools/lobby_grid_editor.html)
  // 카이로소프트 방식: 종류마다 개수 제한, 옮기기 무료, 파괴는 돈을 돌려받지 않고 지을 수 있는 수만 복구
  const DECO = [
    { id: 'table', name: '테이블 세트', kind: 'table', price: 0, prices: [0, 0, 60, 80], max: 4, desc: '테이블 1 + 의자 2 (2석)' },
    { id: 'plant', name: '화분', kind: 'floor', price: 60, max: 1, img: 'deco_plant', fx: '의뢰서 네 장마다 파티원 애착 +1' },
    { id: 'boardDeco', name: '의뢰 게시판 장식', kind: 'wall', price: 80, max: 1, img: 'deco_crest', fx: '의뢰 성공 시 신뢰도 +1' },
    { id: 'locker', name: '모험가 사물함', kind: 'floor', price: 70, max: 1, img: 'deco_locker', fx: '의뢰 성공 시 기본 소재 +1개' },
    { id: 'banner', name: '길드 현수막', kind: 'wall', price: 125, max: 1, img: 'deco_banner', fx: '의뢰 성공 시 명성 +1' },
    { id: 'bench', name: '의뢰인 대기 벤치', kind: 'floor', price: 80, max: 1, img: 'deco_bench', fx: '의뢰 성공 시 +1G' },
    { id: 'map', name: '낡은 지도', kind: 'wall', price: 90, max: 1, img: 'deco_map', fx: '의뢰 성공 시 경험치 +5' },
    { id: 'fireplace', name: '벽난로', kind: 'fire', price: 150, max: 1, img: 'deco_fireplace', fx: '부상 기간 −1주 (최소 1주)' },
    { id: 'trophy', name: '트로피 장식장', kind: 'floor', price: 120, max: 1, img: 'deco_trophy', fx: '매달 ×2 의뢰 1건 보장' },
    { id: 'fac_forge', name: '정비대', kind: 'fac', price: 0, max: 1, who: 'smith' },   // 56절 놓-A: 시설 셋 (2 × 2 · 값은 facPrice · 그림은 화면 줄)
    { id: 'fac_herb', name: '약초 시설', kind: 'fac', price: 0, max: 1, who: 'greta' },
    { id: 'fac_seer', name: '점술가의 자리', kind: 'fac', price: 0, max: 1, who: 'mira' },
    { id: 'darts', name: '다트판', kind: 'wall', price: 125, max: 1, img: 'deco_darts', fx: '놀 거리: 한 판 2G', open: true },
    { id: 'dummy', name: '훈련 허수아비', kind: 'floor', price: 125, prices: [125, 200], max: 2, img: 'deco_dummy', fx: '모험가를 한 주 동안 보내 능력치 하나를 올립니다', open: true, train: true },
    ...[['tr_str', '통나무 훈련대'], ['tr_dex', '달리기 발판'], ['tr_int', '옛 글 서가'], ['tr_wis', '기도대'], ['tr_tec', '자물쇠 작업대']].map(([id, name], i) => ({ id, name, kind: 'floor', price: 125, max: 1, img: id, fx: `모험가가 쉴 때 와서 씁니다 · ${['힘', '민첩', '지력', '정신', '기교'][i]}이 오릅니다`, open: true, f2: true, stat: i }))   /* 113절 가-1: 훈련 시설 다섯 [임시 이름 · 글] — 그림은 허수아비를 빌림(나-2) · fac2,on 1에서만 놓을 수 있음 */   // 2026-12-01 61절 허-A [임시 · 조정] · 그림은 화면 줄   // 2026-11-30 넘김 글 32절 지시 8 [임시 · 조정]: 놓는 값 2,500G · 하나까지 · 처음부터 · 그림은 임시(게시판 장식 그림)
  ];
  const DECO_BY = Object.fromEntries(DECO.map(d => [d.id, d]));
  const decoPrice = (s, id) => { const d = DECO_BY[id]; if (!d) return 0; if (d.kind === 'fac') return facPrice(s, id); if (d.f2) return F2V(s, 'price', 125); return d.prices ? d.prices[Math.min(d.prices.length - 1, placedN(s, id))] : d.price; };   // 2026-11-30 넘김 글 36절: 테이블 세트는 놓은 수에 따라 첫째 · 둘째 0G, 셋째 60G, 넷째 80G
  const LN = 14, OLD_TABLES = [[4, 9], [7, 9], [10, 9], [4, 12], [7, 12], [10, 12]];   // 예전 고정 테이블 자리 (예전 저장 옮겨 담기용)
  const grid = () => GD.lobbyGrid || { floor: Array.from({ length: LN }, () => Array(LN).fill(0)), wallL: Array(LN).fill(0), wallR: Array(LN).fill(0) };
  // 물건이 차지하는 칸: 테이블 세트 = 테이블 칸 + 왼쪽 의자(gx−1) + 위쪽 의자(gy−1)
  function cellsOf(id, p) {
    const d = DECO_BY[id]; if (!d || !p) return [];
    if (d.kind === 'wall' || d.kind === 'fire') return [p.wall + p.i];
    if (d.kind === 'fac') return [[p.gx, p.gy], [p.gx + 1, p.gy], [p.gx, p.gy + 1], [p.gx + 1, p.gy + 1]].map(c => c.join(','));   // 56절 놓-B: 2 × 2
    return d.kind === 'table' ? [[p.gx, p.gy], [p.gx - 1, p.gy], [p.gx, p.gy - 1]].map(c => c.join(',')) : [p.gx + ',' + p.gy];
  }
  function placeOk(s, id, p, skipUid) {
    const d = DECO_BY[id], G = grid(); if (!d || !p) return false;
    const used = new Set(); for (const it of s.place.items) if (it.uid !== skipUid) cellsOf(it.id, it).forEach(c => used.add(c));
    if (d.kind === 'wall' || d.kind === 'fire') {
      if ((p.wall !== 'L' && p.wall !== 'R') || !(p.i >= 0 && p.i < LN)) return false;
      const v = (p.wall === 'L' ? G.wallL : G.wallR)[p.i];
      return (d.kind === 'fire' ? v === 2 : v === 0) && !used.has(p.wall + p.i);
    }
    for (const c of cellsOf(id, p)) { const [x, y] = c.split(',').map(Number); if (!(x >= 0 && y >= 0 && x < LN && y < LN) || G.floor[y][x] !== 0 || used.has(c)) return false; }
    return true;
  }
  const placedN = (s, id) => s.place.items.filter(it => it.id === id).length;
  // 설비 해금 (2026-11-13 사용자 결정): 처음엔 테이블 2세트만, 테이블 3·4세트와 장식 8종은 서브 퀘스트(리퀘스트) 보상으로 열림 (docs/design/named_sub_quest_v1.md 보상 연동 메모)
  const unlockOf = s => (s.unlock = s.unlock || { table: 2, deco: {} });
  const capOf = (s, id) => { const d = DECO_BY[id]; if (!d) return 0; if (d.f2 && !F2ON(s)) return 0; if (d.train && !TC(s).on) return 0; if (d.kind === 'fac') return facOf(s, id).open ? 1 : 0; const u = unlockOf(s); if (id === 'table') return Math.min(d.max, u.table); const c = u.deco[id] || d.open ? d.max : 0; return c && !d.open && (d.kind === 'floor' || d.kind === 'wall') && agStage(s, 'hans') >= 2 ? Math.max(c, 2) : c; };   // 57절 한-B: 한스가 2단계면 리퀘스트로 열린 바닥 · 벽 장식은 둘까지
  function unlockReward(s, id) {   // 서브 퀘스트 보상 연결 자리: 'table' = 테이블 1세트 더 (최대 4) / 장식 id = 그 장식 열기
    const u = unlockOf(s), d = DECO_BY[id]; if (!d) return false;
    if (id === 'table') { if (u.table >= d.max) return false; u.table++; log(s, `테이블을 ${u.table}세트까지 놓을 수 있게 되었습니다.`, 'unlock'); return true; }
    if (u.deco[id]) return false; u.deco[id] = true; log(s, `새 장식을 얻었습니다: ${d.name}`, 'unlock'); return true;
  }
  function placeBuy(s, id, p) {
    const d = DECO_BY[id]; if (!d) return false;
    const cap = capOf(s, id); if (!cap) { log(s, `${d.name}은(는) 리퀘스트 보상으로 열립니다.`, 'sys'); return false; }
    if (placedN(s, id) >= cap) { log(s, `${d.name}은(는) 지금 ${cap}개까지 놓을 수 있습니다.`, 'sys'); return false; }
    const pr = decoPrice(s, id); if (s.gold < pr) { log(s, `${d.name} 가격 ${pr}G가 부족합니다.`, 'sys'); return false; }
    if (!placeOk(s, id, p)) return false;
    const it = Object.assign({ uid: s.place.next++, id }, p.wall ? { wall: p.wall, i: p.i } : { gx: p.gx, gy: p.gy });
    s.place.items.push(it); s.gold -= pr; if (pr > 0 || d.kind !== 'fac') { s.month.build = (s.month.build || 0) - pr; (s.month.builds = s.month.builds || []).push({ f: d.name, c: pr }); }
    if (d.kind === 'fac') { const F = facOf(s, id); F.own = true; F.placed = true; F.monthPlaced = true; }   // 삯-C: 그 달에 놓였음
    pairsSync(s);   // 56절 놓-D · 놓-H
    log(s, `${J(d.name, '을', '를')} 놓았습니다. (${pr}G)`, 'build'); return it;
  }
  function placeMove(s, uid, p) {
    const it = s.place.items.find(x => x.uid === uid); if (!it || !placeOk(s, it.id, p, uid)) return false;
    delete it.gx; delete it.gy; delete it.wall; delete it.i; Object.assign(it, p.wall ? { wall: p.wall, i: p.i } : { gx: p.gx, gy: p.gy }); pairsSync(s); return true;   // 옮기기는 무료
  }
  function placeDestroy(s, uid) {
    const k = s.place.items.findIndex(x => x.uid === uid); if (k < 0) return false;
    if (s.place.items[k].id === 'dummy' && !F2ON(s) && placedN(s, 'dummy') - 1 < trainBusyN(s)) { log(s, '수행 중인 사람이 있습니다.', 'sys'); return false; }   // 61절 허-C [임시 글]
    const it = s.place.items.splice(k, 1)[0], d = DECO_BY[it.id];
    pairsSync(s);
    if (d.kind === 'fac') { facOf(s, it.id).placed = false; log(s, `${J(d.name, '을', '를')} 치워 창고에 두었습니다.`, 'build'); return true; }   // 56절 놓-E [임시 글]: 사라지지 않음 · 다시 놓기는 값이 없음
    log(s, `${J(d.name, '을', '를')} 치웠습니다. (돌려받는 돈 없음)`, 'build'); return true;
  }
  const tablesOf = s => s.place.items.filter(it => it.id === 'table').map(it => [it.gx, it.gy]);
  const hasDeco = (s, id) => !!(s.place && s.place.items.some(it => it.id === id));
  // ---------- 113절 가 (결정 42-222 ~ 42-226 · 42-271 ~ 42-274): 훈련 시설 — 모험가가 스스로 씀 · 레벨 · 유지비 · 노후화 (fac2,on 1에서만) ----------
  //   s.f2 = { lv: {갈래: 1..3}, use: {갈래: 쓴 횟수}, st: {갈래: 0 양호 · 1 낡음 · 2 멈춤}, owe: 밀린 몫, busy: {물건 uid: {aid, until}}, warnW, stat: { paid, worn, stop, gain } }
  const F2C = s => Object.assign({}, (GD.balance || {}).fac2 || {}, s.cfg.fac2 || {}), F2ON = s => !!F2C(s).on, F2V = (s, k, d) => { const v = F2C(s)[k]; return v != null ? v : d; };
  const F2_NEW = ['tr_str', 'tr_dex', 'tr_int', 'tr_wis', 'tr_tec', 'dummy'];
  const F2_IDS = s => F2V(s, 'old', 0) ? F2_NEW.concat(FAC.map(f => f.id)) : F2_NEW;   // 유지비 · 레벨 · 노후화가 붙는 시설 — fac2,old 1이면 옛 셋도(낡으면 무엇이 깎이는지는 정하지 않음 → 지금은 0)
  const F2_STAT = id => id === 'dummy' ? null : (DECO_BY[id] || {}).stat;   // 허수아비 = 쓰는 사람의 주력 능력(42-224)
  const f2Of = s => (s.f2 = s.f2 || { lv: {}, use: {}, st: {}, owe: 0, busy: {}, warnW: null, stat: { paid: 0, worn: 0, stop: 0, gain: 0 } });
  const f2Lv = (s, id) => f2Of(s).lv[id] || 1, f2St = (s, id) => f2Of(s).st[id] || 0;
  const F2_STNM = ['양호', '낡음', '멈춤'];
  const f2Items = s => s.place.items.filter(it => F2_IDS(s).includes(it.id));
  const f2Name = id => (DECO_BY[id] || {}).name || facName(id);
  const f2Arr = (s, k, d) => { const v = F2C(s)[k]; return Array.isArray(v) ? v : d; };
  function f2Upkeep(s) {   // 다음 유지비: 놓인 훈련 시설마다 그 레벨의 값 (허수아비 둘이면 둘)
    const U = f2Arr(s, 'upkeep', [20, 45, 80]), L = []; for (const it of f2Items(s)) { const lv = f2Lv(s, it.id); L.push({ id: it.id, uid: it.uid, lv, g: U[Math.min(U.length - 1, lv - 1)] || 0 }); }
    return { list: L, sum: L.reduce((t, x) => t + x.g, 0) };
  }
  function f2Gain(s, id) { const lm = f2Arr(s, 'lvMul', [1, 1.5, 2]), st = f2St(s, id); return F2V(s, 'gain', 0.15) * (lm[f2Lv(s, id) - 1] || 1) * (st === 1 ? F2V(s, 'wornMul', 0.5) : st >= 2 ? 0 : 1); }
  function f2Free(s, it) { const b = f2Of(s).busy[it.uid]; return !b || s.tick >= b.until; }
  function f2Pick(s, a) {   // 가-2 「어느 시설」 정함(42-275): ① 자기 주력 능력의 시설(없거나 누가 쓰는 중이면 허수아비) → ② 비어 있는 아무 시설(가장 적게 쓴 것부터)
    const ok = it => DECO_BY[it.id] && (DECO_BY[it.id].f2 || it.id === 'dummy') && f2St(s, it.id) < 2 && f2Free(s, it), L = s.place.items.filter(ok); if (!L.length) return null;
    const own = L.find(it => F2_STAT(it.id) === a.core) || L.find(it => it.id === 'dummy'); if (own) return own;
    const U = f2Of(s).use; return L.slice().sort((x, y) => (U[x.id] || 0) - (U[y.id] || 0) || x.uid - y.uid)[0];
  }
  function f2Beat(s) {   // 가-2: 박자마다 — 다 쓴 사람의 오름 · 쉬는 사람이 하루에 한 번 씀
    const F = f2Of(s), day = Math.floor(s.tick / FUN.day), nB = F2V(s, 'useBeats', 3);
    for (const uid in F.busy) { const b = F.busy[uid]; if (s.tick < b.until) continue; delete F.busy[uid];
      const a = s.advs.find(x => x.id === b.aid), it = s.place.items.find(x => x.uid === +uid); if (!a || !a.alive) continue;
      const i = b.stat != null ? b.stat : a.core, got = growStat(s, a, i, b.v, f2Name(b.id), true); F.stat.gain += got; }
    for (const a of s.advs) {
      if (!a.alive || a.state !== 'town' || (a.sub || 'idle') !== 'idle' || a.train || a.funPlay || a.f2D === day || s.tick < (a.f2T || 0) || reqReserved(s, a) || bossPlanOf(s, a)) continue;
      if (TD(s) && a.lob && (a.lob.busy || a.lob.out || (a.lob.cur && a.lob.cur.k !== 'walk'))) continue;   // 로비의 일(보고 · 술 · 떠남)에 묶인 사람은 다음 박자에 — 자리로 걷던 사람은 그 자리에서 돌아섬(lobCut)
      const it = f2Pick(s, a); if (!it) continue;
      const v = f2Gain(s, it.id); if (!(v > 0)) continue;
      let go = 0; if (TD(s)) { if (a.lob && (a.lob.cur || a.lob.run.length)) lobCut(s, a); const L = lobInit(s, a, false), M = LMAP(), C = M.apClamp || [0, 13], to = [Math.min(C[1], Math.max(C[0], it.gx + 1.25 <= C[1] ? it.gx + 1.25 : it.gx - 0.25)), Math.min(C[1], it.gy + 0.55)]; /* 칸의 오른쪽 옆(벽 쪽이면 왼쪽 옆) */ go = Math.ceil((L.sit ? M.standUp : 0) + lobWalk(L.pos, to));   /* 나-2: 시설의 칸 옆에 서서 씀(술 주문과 같은 꼴) → 다시 자리로 · 걷는 박자만큼 늦게 시작 */
        lobWake(s, L); L.busy = 'f2'; L.spot = null; L.run = [].concat(L.sit ? [{ k: 'up' }] : [], [{ k: 'walk', to }, { k: 'idle', d: nB }, { k: 'free' }, { k: 'settle' }]); }
      F.busy[it.uid] = { aid: a.id, id: it.id, t0: s.tick + go, until: s.tick + go + nB, stat: F2_STAT(it.id), v }; a.f2D = day; a.f2T = s.tick + go + nB; a.lookT = Math.max(a.lookT || 0, s.tick + go + nB);   // 3박자 — 그동안 게시판을 보지 않음(다트와 같은 꼴)
      F.use[it.id] = (F.use[it.id] || 0) + 1; a.f2N = (a.f2N || 0) + 1;
    }
    if (s.tick % BPW(s) === 0 && s.week % WPM === WPM - F2V(s, 'warnWeeks', 2) && F.warnW !== s.week && f2Items(s).length) {   // 가-5 알림: 달 끝 2주 전 · 금고가 다음 유지비보다 적으면 한 번
      const U = f2Upkeep(s); if (s.gold < U.sum + F.owe) { F.warnW = s.week;   /* 114-7: 다음에 낼 돈 = 그 달 몫 + 밀린 몫 */ log(s, '다음 달 유지비가 모자라요. 금고가 마이너스면 시설이 낡아요.', 'guild', { f2warn: true }); }   // [임시 글]
    }
  }
  function f2Month(s) {   // 가-4 · 가-5: 달 끝 — 금고가 0보다 많으면 그 달 몫 + 밀린 몫을 모두 냄(마이너스가 되어도) → 모두 양호 · 0 이하면 내지 않음 → 놓인 것이 한 단계 낡음 · 밀린 몫이 쌓임
    const F = f2Of(s), U = f2Upkeep(s); if (!U.list.length && !F.owe) return;
    if (s.gold > 0) { const tot = U.sum + F.owe; s.gold -= tot; s.month.f2up = (s.month.f2up || 0) - tot; F.stat.paid += tot; F.owe = 0; for (const id in F.st) F.st[id] = 0;
      if (tot) { const by = {}; for (const x of U.list) by[x.id] = (by[x.id] || 0) + x.g; log(s, `유지비: ${Object.entries(by).map(([id, g]) => `${f2Name(id)} ${g}G`).join(' · ')}${tot > U.sum ? ` · 밀린 몫 ${tot - U.sum}G` : ''}`, 'guild'); } }   // [임시 글]
    else { F.owe += U.sum; const seen = new Set(); for (const x of U.list) { if (seen.has(x.id)) continue; seen.add(x.id); const n = Math.min(2, (F.st[x.id] || 0) + 1); if (n === 1) F.stat.worn++; else if (n === 2 && F.st[x.id] !== 2) F.stat.stop++; F.st[x.id] = n; }
      log(s, '유지비를 내지 못했습니다 — 시설이 낡았습니다.', 'guild'); }   // [임시 글] · 딱 0G도 내지 않는 쪽 [임시]
  }
  function f2LvWhy(s, id) {   // 가-3: 쓴 횟수가 조건을 넘으면 값을 내고 올림(저절로 오르지 않음)
    if (!F2ON(s) || !F2_IDS(s).includes(id)) return 'off'; const lv = f2Lv(s, id), N = f2Arr(s, 'lvNeed', [30, 60]), C = f2Arr(s, 'lvCost', [300, 600]);
    if (lv >= N.length + 1) return 'max'; if ((f2Of(s).use[id] || 0) < N[lv - 1]) return 'use'; if (s.gold < C[lv - 1]) return 'gold'; return null;
  }
  function f2LvUp(s, id) { const why = f2LvWhy(s, id); if (why) return { ok: false, why }; const F = f2Of(s), lv = f2Lv(s, id), c = f2Arr(s, 'lvCost', [300, 600])[lv - 1];
    s.gold -= c; s.month.build = (s.month.build || 0) - c; (s.month.builds = s.month.builds || []).push({ f: `${f2Name(id)} Lv ${lv + 1}`, c }); F.lv[id] = lv + 1;
    log(s, `${f2Name(id)}${J(f2Name(id), '이', '가').slice(f2Name(id).length)} Lv ${lv + 1}이 되었습니다. (${c}G)`, 'build'); return { ok: true, lv: lv + 1, cost: c }; }   // [임시 글]
  function f2View(s) {   // 나-1의 재료: 놓인 훈련 시설의 갈래마다 한 줄 · 다음 유지비
    if (!F2ON(s)) return null; const F = f2Of(s), U = f2Upkeep(s), up = f2Arr(s, 'upkeep', [20, 45, 80]), N = f2Arr(s, 'lvNeed', [30, 60]), C = f2Arr(s, 'lvCost', [300, 600]), ids = [...new Set(f2Items(s).map(it => it.id))];
    const rows = ids.map(id => { const lv = f2Lv(s, id), n = f2Items(s).filter(it => it.id === id).length; return { id, name: f2Name(id), stat: F2_STAT(id), lv, n, upkeep: (up[lv - 1] || 0) * n, st: f2St(s, id), stName: F2_STNM[f2St(s, id)], use: F.use[id] || 0, need: N[lv - 1] != null ? N[lv - 1] : null, cost: C[lv - 1] != null ? C[lv - 1] : null, why: f2LvWhy(s, id) }; });
    const left = WPM - (s.week % WPM);
    return { rows, next: U.sum + F.owe, owe: F.owe, left, gold: s.gold, after: s.gold - U.sum - F.owe, payable: s.gold > 0, busy: Object.entries(F.busy).filter(([, b]) => s.tick < b.until).map(([uid, b]) => ({ uid: +uid, aid: b.aid, id: b.id, k: 1 - (b.until - s.tick) / F2V(s, 'useBeats', 3) })) };
  }
  function f2Bot(s) {   // 봇(도구용): 금고가 (놓는 값 + 200G)를 넘으면 한 주에 하나씩 — 차례는 길드에서 주력 능력이 가장 많은 것부터 [임시] · 레벨 올리기도 (값 + 200G)
    const spare = F2V(s, 'botSpare', 50), cnt = [0, 0, 0, 0, 0]; for (const a of s.advs) if (a.alive) cnt[a.core]++;
    for (const id of F2_IDS(s)) if (!f2LvWhy(s, id) && s.gold > f2Arr(s, 'lvCost', [300, 600])[f2Lv(s, id) - 1] + spare) f2LvUp(s, id);
    const order = [0, 1, 2, 3, 4].sort((x, y) => cnt[y] - cnt[x] || x - y).map(i => F2_NEW[i]).concat(['dummy']);
    const id = order.find(k => placedN(s, k) < capOf(s, k) && s.gold > decoPrice(s, k) + spare); if (!id) return;
    const G = grid(); let spot = null; for (let y = LN - 1; y >= 0 && !spot; y--) for (let x = LN - 1; x >= 0 && !spot; x--) if (G.floor[y][x] === 0 && placeOk(s, id, { gx: x, gy: y })) spot = { gx: x, gy: y };   // 빈 칸: 지금 허수아비를 놓는 꼴
    if (spot) placeBuy(s, id, spot);
  }
  const seatsOf = s => s.place ? s.place.items.filter(it => it.id === 'table').reduce((t, it) => t + 2 + benchSeat(s, it), 0) : 0;   // 테이블 세트 하나에 2석 · 57절 5-2: 옆 벤치의 자리   // 테이블 세트 하나에 2석
  // 검증용 자동 배치 (관문 1·개발 패널): 시뮬레이터 tablePolicy와 같은 규칙. 첫 주 2세트, 이후 월말마다 구매 뒤 100G 이상 남으면 1세트씩 4세트까지. 자리는 예전 고정 테이블 칸
  function autoPlace(s, first) {
    if (first && s.tutR) return;   // 80절 튜-규-A: 튜토리얼 판은 집무실 · 테이블 둘을 걸음(T2 · T5)이 놓음
    // 2026-11-19 측정 판(관문 1 · 자동 진행)의 시작 = 튜토리얼이 끝난 상태: 튜토리얼 FT0006에서 리나가 100G를 내줘 집무실을 지음 → 금고는 그대로, 집무실만 있음
    if (first && !s.built['집무실']) { const c = facCost(s, '집무실') || 0; s.gold += c; build(s, '집무실'); }
    if (!first) autoSell(s);
    const tc = capOf(s, 'table'), want = !tutMenu(s, 'fac') ? 0 : first ? 2 : (placedN(s, 'table') < tc && s.gold - decoPrice(s, 'table') >= 100 ? 1 : 0);   // 테이블 상한 = 해금된 세트 수 (처음 2)
    for (let k = 0; k < want; k++) { const spot = OLD_TABLES.find(([gx, gy]) => placeOk(s, 'table', { gx, gy })); if (!spot || s.gold < decoPrice(s, 'table') || placedN(s, 'table') >= tc) break; placeBuy(s, 'table', { gx: spot[0], gy: spot[1] }); }
  }
  // 건설비: 등급별 기본값, 집무실만 따로 (2026-11-12: F급 1,000G → 2026-11-30 36절: 100G)
  const facCost = (s, f) => f === '집무실' ? (s.cfg.econ.officeCost || 100) : s.cfg.econ.buildCost[FAC_COST[f] || 0];
  // 시설 업그레이드 1단계 (2026-11-12, docs/design/popup_fac.md 6장): 지은 시설만, 금전만. 효과는 각 규칙에서 upg(s, 시설)로 확인
  const UPG = ['게시판', '접수대', '주점', '판매창구', '관리소'];
  const upg = (s, f) => !!(s.up && s.up[f]);
  const upgCost = (s, f) => (s.cfg.econ.upgradeCost || [500, 1000])[FAC_COST[f] || 0];
  function upgrade(s, f) {
    if (!UPG.includes(f) || !s.built[f] || upg(s, f)) return false;
    const c = upgCost(s, f); if (s.gold < c) { log(s, `${f} 업그레이드 비용 ${c}G가 부족합니다.`, 'sys'); return false; }
    s.up = s.up || {}; s.up[f] = { at: s.week }; s.gold -= c; s.month.build = (s.month.build || 0) - c; (s.month.builds = s.month.builds || []).push({ f: f + ' 업그레이드', c });
    log(s, `${J(f, '을', '를')} 업그레이드했습니다. (${c}G)`, 'build'); return true;
  }
  function build(s, f) {
    const g = FAC_COST[f]; if (g == null || s.built[f]) return false;
    if (g > s.grade) { log(s, `${J(f, '은', '는')} ${GR[g]}급 길드부터 지을 수 있습니다.`, 'sys'); return false; }
    const c = facCost(s, f); if (s.gold < c) { log(s, `${f} 건설비 ${c}G가 부족합니다.`, 'sys'); return false; }
    s.gold -= c; s.month.build = (s.month.build || 0) - c; (s.month.builds = s.month.builds || []).push({ f, c }); s.built[f] = true; log(s, `${J(f, '을', '를')} 지었습니다. (${c}G)`, 'build'); return true;
  }


  // ===== 서브 퀘스트 (리퀘스트) · 지명 (2026-11-16, docs/design/sub_quest_F_v1.md · nomination_v1.md 7장) =====
  // 데이터: data/named_quests.csv · quest_lines.csv → GAME_DATA.namedQuests · questLines
  // 규칙: 매주 조건을 채운 퀘스트 중 하나가 50%로 등장(동시에 4개) · 마감 없음 · 계절 퀘스트는 그 계절에만 진행(사라지지 않음) · 실패해도 다시 도전
  // 2026-11-16 결정: 리퀘스트는 거절 없음(화면에서 [거절] 뺌, reqRefuse 규칙 코드는 남김) · 받은 부탁은 사라지지 않고 쌓임(maxOpen = Infinity)
  // 지명: 파티 중 1명만 조건 능력치 충족 · 수락 = 애착 단계 × 위험 · 거절해도 다음 주에 다시 지명 · 보상은 게시판처럼 보수 몫 · 대열은 자동(직업 순)
  const NQ = GD.namedQuests || [], NQ_BY = Object.fromEntries(NQ.map(d => [d.id, d])), QLINES = GD.questLines || {};
  const REQ_CFG = { autoWait: 2, autoWaitMax: 3, maxOpen: Infinity, appear: 0.5, refuseCool: 12, base: [0.40, 0.65, 0.90, 1.00], riskMul: [[1.0, 0.8, 0.5], [1.0, 1.0, 0.8], [1.0, 1.1, 1.2]], rowOrder: [0, 4, 1, 3, 2], bossHp: 3, bossAtk: 1.3, autoReserve: 40, autoSend: 0.6 };
  const REQ_QTYPE = { hunt: 0, search: 2 }, REQ_QTYPE_BY = { f_req_bat05: 3, f_req_srch04: 1, f_req_srch01: 3, f_req_srch05: 3, f_req_srch06: 3 };   // 미니 뷰 배경 · 성장 능력치용 의뢰 종류
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'], SEASON_NAME = { spring: '봄', summer: '여름', autumn: '가을', winter: '겨울' };
  const seasonOf = w => { const mo = (2 + Math.floor(Math.max(0, w) / WPM)) % 12 + 1; return mo >= 3 && mo <= 5 ? 'spring' : mo >= 6 && mo <= 8 ? 'summer' : mo >= 9 && mo <= 11 ? 'autumn' : 'winter'; };   // 길드 · 마을 달력과 같음 (3월 시작)
  const reqOf = s => (s.req = s.req || { open: [], done: {}, cool: {}, popMonthly: 0, rng: ((s.seed >>> 0) ^ 0x9E3779B9) >>> 0, next: 1 });
  function reqR(s) { const q = reqOf(s); q.rng = (q.rng + 0x6D2B79F5) >>> 0; let t = q.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }   // 게임 난수와 따로 굴림 (리퀘스트가 게시판 결과를 흔들지 않게)
  const aliveAdvs = s => s.advs.filter(a => a.alive);
  // 2026-11-16: 이번 주에 돌아오는 모험가(until <= 지금 주)는 지명할 수 있음 — 주 진행에서 귀환 → 지명 출발 → 게시판 출발 순서라, 막아 두면 의뢰를 이어 받는 모험가는 영영 지명할 수 없었음
  const onTrip = (s, id, but) => (s.active || []).some(x => x !== but && (x.party || []).includes(id));   // B-10: 원정 중인가는 s.active로 봄 (until은 새 의뢰서의 실제 끝이 아님)
  const reqBusy = (s, a) => a.train ? '수행 중' : (a.state === 'quest' && a.until > s.week) || onTrip(s, a.id) ? '원정 중' : (a.state === 'injured' && s.week < a.until) ? '부상' : null;
  const OWNER = {
    w_r0: a => a.wish60 === 'w_r0', w_r1: a => a.wish60 === 'w_r1', w_r2: a => a.wish60 === 'w_r2', w_s0: a => a.wish60 === 'w_s0', w_s1: a => a.wish60 === 'w_s1', w_s2: a => a.wish60 === 'w_s2', w_c0: a => a.wish60 === 'w_c0', w_c1: a => a.wish60 === 'w_c1', w_c2: a => a.wish60 === 'w_c2',   // 60절 바람
    any: a => true, social40: a => a.social === 2 && a.attach >= 40, calm65: a => a.attach >= 65 && a.risk !== 2 && a.social !== 0, wild8: a => (a.risk === 2 || a.social === 0) && a.lv >= 8 };
  function reqOwnerFor(s, d) { if (!d.owner) return null; const used = new Set(reqOf(s).open.map(r => r.who).filter(Boolean)); return aliveAdvs(s).filter(a => OWNER[d.owner](a) && !used.has(a.id)).sort((x, y) => y.attach - x.attach || x.id - y.id)[0] || null; }
  function condOk(s, c) {
    const [k, op, v, n] = c, cmp = x => op === '=' ? x === v : x >= v;
    if (k === 'done') return !!reqOf(s).done[v];
    const TE = s.tutR && s.tutR.end;   // 80절 튜-규-G: 두 달 동안 는 인구 · 명성은 빼고 봄 (9주가 새 출발점)
    if (k === 'pop') return cmp(Math.round(s.pop - (TE ? TE.pop : 0))); if (k === 'fame') return cmp(Math.floor((s.fame || 0) - (TE ? TE.fame : 0))); if (k === 'trust') return cmp(Math.floor(s.trust)); if (k === 'gold') return cmp(Math.floor(s.gold));
    if (k === 'advs') return cmp(aliveAdvs(s).length); if (k === 'tables') return cmp(placedN(s, 'table')); if (k === 'decos') return cmp(s.place.items.filter(it => it.id !== 'table').length);
    if (k === 'wins') return cmp(s.stats.combatWin || 0); if (k === 'dishes') return cmp(Object.keys(s.dishes || {}).length); if (k === 'social') return cmp(aliveAdvs(s).filter(a => a.social === 2).length);
    if (k === 'lv') return aliveAdvs(s).filter(a => a.lv >= v).length >= n;
    if (k.startsWith('stat.')) { const i = { str: 0, dex: 1, int: 2, wis: 3, tec: 4 }[k.slice(5)]; return aliveAdvs(s).some(a => Math.round(finalStat(s, a, i)) >= v); }
    if (k.startsWith('mat.')) return cmp(s.mats[k.slice(4)] || 0);
    if (k.startsWith('train.')) return cmp(((s.trainN || {})[k.slice(6)]) || 0);   // 61절 올-A
    return false;
  }
  const reqYear = w => Math.floor(w / WPY);
  function reqEligible(s, d) {   // 아직 나올 수 있는 퀘스트인가 (이미 열렸거나, 한 번만인데 끝났거나, 매년인데 올해 끝낸 것은 제외)
    const R = reqOf(s); if (R.open.some(r => r.key === d.id)) return false;
    const dn = R.done[d.id]; if (dn && (d.repeat !== 'yearly' || reqYear(dn.week) >= reqYear(s.week))) return false;
    return true;
  }
  function reqProgress(s, d) {   // [채운 조건 수, 전체 조건 수] — 힌트 순서 · 등장 판정
    let met = 0, tot = 0;
    for (const c of d.cond) { tot++; if (condOk(s, c)) met++; }
    if (d.season.length) { tot++; if (d.season.includes(seasonOf(s.week))) met++; }
    if (d.owner) { tot++; if (reqOwnerFor(s, d)) met++; }
    return [met, tot];
  }
  const isWishQ = (d, s) => /^w_/.test(d.owner || '') || /^f_req_townc/.test(d.id) || /^f_req_trial_/.test(d.id) || (/^f_req_train_/.test(d.id) && !(s && TC(s).on && !TV7(s)));   /* 162절 가: V7은 2단계의 리퀘스트가 열리지 않음 */   // 61절: 시험은 그 사람의 것으로만 · 수행을 끄면 2단계의 리퀘스트도 없음   // 60절 바-C: 부탁 아홉은 애착 60을 넘을 때만 (바-B)
  function reqHints(s, n) { return NQ.filter(d => !isWishQ(d, s) && reqEligible(s, d) && !((reqOf(s).cool[d.id] || 0) > s.week)).map(d => { const [m, t] = reqProgress(s, d); return { key: d.id, hint: d.hint, ratio: t ? m / t : 1, ready: m === t }; }).sort((x, y) => y.ratio - x.ratio).slice(0, n || 2); }
  const reqName = (s, r) => { const d = NQ_BY[r.key], a = r.who != null && s.advs.find(x => x.id === r.who); return d.name.replace('{이름}', a ? a.name : '모험가'); };
  const reqGiver = (s, r) => { const d = NQ_BY[r.key], a = r.who != null && s.advs.find(x => x.id === r.who); return d.npc === '{이름}' ? (a ? a.name : '모험가') : d.npc; };
  const reqLog = (s, r, ev, text, extra) => log(s, text, 'req', Object.assign({ rq: { key: r.key, ev, who: r.who != null ? r.who : null, name: reqName(s, r) } }, extra || {}));
  function reqAppear(s) {
    if (s.tut && !s.tut.base) return null;
    if (tutR(s) || tutEndW(s, 1)) return null;   // 80절 튜-규-E: 두 달 동안 리퀘스트는 걸음(T6 · T7)만 엶 · 82절 자: seq 판은 「끝」 + 1주부터
    if (s.reqNext2) { delete s.reqNext2; const d2 = NQ_BY['f_req_bat07'], R2 = reqOf(s); if (d2 && !R2.open.some(x => x.key === d2.id) && !R2.done[d2.id]) { const ow = reqOwnerFor(s, d2), r2 = { id: 'r' + (R2.next++), key: d2.id, state: 'open', stage: 1, who: ow ? ow.id : null, party: [], refused: {}, at: s.week, isNew: true, fails: 0, sure: true }; R2.open.push(r2); reqLog(s, r2, 'req', `${J(reqGiver(s, r2), '이', '가')} 리퀘스트를 맡겼습니다: 「${reqName(s, r2)}」`); return r2; } }   // 2026-11-18 튜토리얼: 기본 튜토리얼이 끝날 때까지 리퀘스트는 튜토리얼이 직접 엶 (FT0006)
    const R = reqOf(s); if (!NQ.length || R.open.length >= REQ_CFG.maxOpen) return null;
    const cands = NQ.filter(d => !isWishQ(d, s) && reqEligible(s, d) && !((R.cool[d.id] || 0) > s.week) && (() => { const [m, t] = reqProgress(s, d); return m === t; })());
    if (!cands.length || reqR(s) >= REQ_CFG.appear) return null;
    const d = cands[Math.floor(reqR(s) * cands.length)], ow = reqOwnerFor(s, d);
    const r = { id: 'r' + (R.next++), key: d.id, state: 'open', stage: 1, who: ow ? ow.id : null, party: ow && d.party ? [ow.id] : [], refused: {}, at: s.week, isNew: true, fails: 0 };
    R.open.push(r);
    reqLog(s, r, R.done[d.id] && QLINES[d.id] && QLINES[d.id].req_y2 ? 'req_y2' : 'req', `${J(reqGiver(s, r), '이', '가')} 리퀘스트를 맡겼습니다: 「${reqName(s, r)}」`);
    return r;
  }
  const reqNominated = d => d.type === 'hunt' || d.type === 'search';
  function reqLock(s, r) {   // 지금 진행할 수 없는 까닭 (없으면 null)
    const d = NQ_BY[r.key];
    if (d.season.length && !d.season.includes(seasonOf(s.week))) return `${d.season.map(x => SEASON_NAME[x]).join(' · ')}에만 진행할 수 있습니다`;
    if (reqNominated(d) && !s.built['집무실']) return '집무실을 지으면 받을 수 있습니다';
    return null;
  }
  function reqGoalOk(s, d) { const m = /^(\w+)(>=|=)(\d+)$/.exec(d.goal || ''); return !!m && condOk(s, [m[1], m[2], +m[3], 1]); }
  function reqNeed(s, r) {   // 지금 단계에서 내야 하는 것: { gold, mats } (지명 · 설치는 비어 있음)
    const d = NQ_BY[r.key];
    if (d.type === 'donate') return { gold: d.cost.gold, mats: {} };
    if (d.type === 'deliver') return { gold: 0, mats: d.cost.mats };
    if (d.type === 'town') return r.stage === 1 ? { gold: 0, mats: d.cost.mats } : { gold: d.cost.gold2, mats: {} };
    if (d.type === 'wish' && d.goal === 'treat5') return { gold: 0, mats: {}, dish: 5 };   // 60절 「한턱 내고 싶어요」: 창고의 그릇 다섯
    return { gold: 0, mats: {} };
  }
  function reqReserve(s) { const out = {}; for (const r of (reqOf(s).open || [])) for (const [m, k] of Object.entries(reqNeed(s, r).mats || {})) out[m] = (out[m] || 0) + k; return out; }   // 받아 둔 납품 · 건물 리퀘스트에 필요한 소재 (식당이 남겨 둠)
  function reqCanPay(s, r) { const n = reqNeed(s, r); return s.gold >= n.gold && Object.entries(n.mats).every(([m, k]) => (s.mats[m] || 0) >= k) && bowlsAll(s) >= (n.dish || 0); }
  function reqGive(s, rid) {   // 돈 내기 · 납품 (건물 해금은 1단계 납품 → 2단계 돈 내기)
    const R = reqOf(s), r = R.open.find(x => x.id === rid); if (!r || r.state !== 'open') return false;
    const d = NQ_BY[r.key]; if (!(['donate', 'deliver', 'town'].includes(d.type) || (d.type === 'wish' && d.goal === 'treat5')) || reqLock(s, r) || !reqCanPay(s, r)) return false;
    const n = reqNeed(s, r); if (n.dish) takeBowls(s, n.dish);
    if (n.gold) { s.gold -= n.gold; s.month.build = (s.month.build || 0) - n.gold; (s.month.builds = s.month.builds || []).push({ f: '리퀘스트 「' + reqName(s, r) + '」', c: n.gold }); }   // 장부: 건설 · 설비 줄 (운영 순이익에는 넣지 않음)
    for (const [m, k] of Object.entries(n.mats)) s.mats[m] -= k;
    if (d.type === 'town' && r.stage === 1) { r.stage = 2; reqLog(s, r, 'ok', `「${reqName(s, r)}」 첫 단계를 들어주었습니다. 다음 단계: ${d.cost.gold2}G`); return true; }
    reqComplete(s, r, null); return true;
  }
  function reqRefuse(s, rid) {   // 마스터가 거절: 목록에서 빠지고 12주 뒤에 다시 올 수 있음
    const R = reqOf(s), k = R.open.findIndex(x => x.id === rid); if (k < 0 || R.open[k].state !== 'open') return false;
    const r = R.open.splice(k, 1)[0]; if (r.wish) { const a = s.advs.find(x => x.id === r.who); if (a) a.wishCool = s.week + REQ_CFG.refuseCool; } else R.cool[r.key] = s.week + REQ_CFG.refuseCool;   // 60절 바-B: 부탁은 그 사람에게 쉬는 기간 reqLog(s, r, 'refuse', `「${reqName(s, r)}」 리퀘스트를 거절했습니다.`); return true;
  }
  function reqComplete(s, r, party) {
    if (r.tut && r.key === 'f_req_bat01' && !s.tutR) s.reqNext2 = true;   // 2026-11-19: 튜토리얼 리퀘스트를 마치면 바로 다음 주에 「들개 떼 우두머리」(f_req_bat07 · 2명 필수)를 엶
    const R = reqOf(s), d = NQ_BY[r.key], rw = d.rw, nom = reqNominated(d), got = [];
    if (!nom) {   // 지명형의 금화 · 명성 · 신뢰도는 귀환 처리(게시판과 같은 길)에서 이미 반영
      if (rw.gold) { s.gold += rw.gold; s.month.reqIn = (s.month.reqIn || 0) + rw.gold; (s.month.reqs = s.month.reqs || []).push({ n: reqName(s, r), g: rw.gold }); got.push(rw.gold + 'G'); }
      if (rw.fame) s.fame = ((s.fame || 0) + rw.fame);
    }
    if (rw.fame) got.push('명성 +' + rw.fame); 
    if (rw.pop) { s.month.popAdd = (s.month.popAdd || 0) + rw.pop; got.push('인구 +' + rw.pop); }
    if (rw.attach) { const [w, n] = rw.attach, list = w === 'all' ? aliveAdvs(s) : w === 'party' ? (party || []) : s.advs.filter(a => a.id === r.who); for (const a of list) if (a && a.alive) a.attach = Math.min(100, a.attach + n); got.push((w === 'all' ? '모든 모험가' : w === 'party' ? '참가자' : reqGiver(s, r)) + ' 애착 +' + n); }
    for (const [m, k] of Object.entries(rw.mats)) { s.mats[m] = (s.mats[m] || 0) + k; s.knownMats[m] = true; got.push((MAT[m] ? MAT[m].name : m) + ' ' + k); }
    const giftGot = [];
    { const ex0 = rw.extra || {}, pickG = L => L[Math.floor(s.R() * L.length)];   // 50절 4-3: 리퀘스트의 보상 선물 (작은 것 · 좋은 것은 s.R · 바람은 그 모험가의 주력)
      const ow0 = s.advs.find(a => a.id === r.who), gs = [].concat(ex0.giftSmall ? [pickG(GIFT_SMALL)] : [], ex0.giftGood ? [pickG(GIFT_GOOD)] : [], ex0.giftStat ? [GIFT_STAT[ow0 ? ow0.core : (party && party[0] ? party[0].core : 0)]] : []);
      for (const gid of gs) { giftAdd(s, gid, 1, '리퀘스트'); got.push(giftOf(gid).name + ' 1'); giftGot.push({ id: gid, n: 1 }); } }
    const dn = R.done[d.id]; R.done[d.id] = { week: s.week, n: (dn ? dn.n : 0) + 1 };
    const k = R.open.indexOf(r); if (k >= 0) R.open.splice(k, 1);
    const ev = d.type === 'town' ? 'ok2' : dn && QLINES[d.id] && QLINES[d.id].ok_y2 ? 'ok_y2' : 'ok';
    reqLog(s, r, ev, `리퀘스트 「${reqName(s, r)}」 완료!${got.length ? ' (' + got.join(' · ') + ')' : ''}`, giftGot.length ? { gift: giftGot[0], gifts: giftGot } : null);   // 57절 0-2: L.gift = { id, n }
    if (rw.unlock) unlockReward(s, rw.unlock);
    if (rw.town) { (s.townUnlock = s.townUnlock || {})[rw.town] = true; if (rw.town === 'tent') log(s, '마을 어귀에 미라의 천막이 섰습니다.', 'unlock'); else log(s, `마을에 새 건물이 생겼습니다: ${{ smith: '대장간', potion: '물약 상점' }[rw.town] || rw.town}`, 'unlock'); }   // 56절 미-C [임시 글]
    const ex = rw.extra || {}, ow = s.advs.find(a => a.id === r.who);
    if (ex.popMonthly) { R.popMonthly += ex.popMonthly; log(s, `마을 인구가 매달 ${ex.popMonthly}명씩 더 늘어납니다.`, 'town'); }
    if (ex.recipe) { const dd = DISH.find(x => !x.dungeon && (x.tier || 1) < 3 && !s.dishes[x.name] && x.g <= s.grade); if (dd) { s.dishes[dd.name] = s.week || 1; syncMeals(s); for (const m of dd.mats) s.knownMats[m] = true; log(s, `새 요리를 배웠습니다: ${dd.name}`, 'unlock'); } }   // 5-25: 고급 요리는 마르타의 귀띔으로만
    if (ex.ownerStat && ow && ow.alive) { growStat(s, ow, ow.core, ex.ownerStat, '보상', false);   /* 108절 2: 리퀘스트의 보상에는 별이 붙지 않음 [임시] */   /* 2026-11-27 ②-B: 리퀘스트 보상은 a.kept에도 */ log(s, `${ow.name}의 ${STATS[ow.core]}이(가) ${ex.ownerStat} 올랐습니다.`, 'grow', { who: [ow.name] }); }
    if (ex.ownerXp && ow && ow.alive) gainXp(s, ow, ex.ownerXp);
    if (r.wish) wishFin(s, r);   // 60절 바-D
    if (r.trial) trialPass(s, r);   // 61절 시-F
    if (ex.trainUp) trainUpDone(s, d.id);   // 61절 올-C
  }
  // ----- 지명 -----
  const scoutFee = (s, r, a) => a.id === r.who || cActive(s, a) ? 0 : ((s.cfg.econ.scoutFee || [])[a.grade] || 0);   // 계약 모험가는 섭외비 0 (결정 1)   // 지명 섭외비: 모험가 등급별, 부탁할 때마다 (거절당해도 나감). 의뢰한 본인은 없음
  function reqChance(s, r, a) { const d = NQ_BY[r.key]; if (a.id === r.who || r.tut || r.sure) return 1;   /* 2026-11-23 사용자: 튜토리얼 리퀘스트 · 이어지는 「들개 떼 우두머리」는 지명하면 꼭 수락 */ if (cActive(s, a) && cCallsLeft(s, a) > 0) return 1; /* 계약 모험가: 4주에 2번까지 거절 없음 (결정 1 · 6) */ return Math.min(1, REQ_CFG.base[attachTier(a)] * REQ_CFG.riskMul[a.risk][d.risk] + (s.cfg.quirk && (a.quirk === 'bluff' || a.quirk === 'devoted') ? (a.quirk === 'bluff' ? s.cfg.quirk.bluffNom : s.cfg.quirk.devotedNom) : 0)); }   // 2026-11-20 허세꾼 · 헌신: 지명 수락 +
  const reqStatI = (s, r, a) => { const d = NQ_BY[r.key]; if (!d.req) return null; if (d.req[0] >= 0) return d.req[0]; if (d.req[0] === -2) return a ? a.core : 0; const ow = s.advs.find(x => x.id === r.who); return ow ? ow.core : 0; };   // req[0]: 0~4 능력치 · -1 의뢰한 본인 · -2 주력 능력치(직업 무관)
  function reqMeets(s, r, a) { const d = NQ_BY[r.key]; if (!d.req) return true; if (d.req[0] === -1) return a.id === r.who; return Math.round(finalStat(s, a, d.req[0] === -2 ? a.core : d.req[0])) >= d.req[1]; }
  const reqSorted = party => party.slice().sort((x, y) => REQ_CFG.rowOrder.indexOf(x.core) - REQ_CFG.rowOrder.indexOf(y.core));   // 대열: 항상 자동(직업 순 — 전사 · 도적 · 궁수 · 성직자 · 마법사)
  function reqQuest(s, r, peek) {   // 지명 퀘스트를 게시판 의뢰와 같은 모양으로 만듦 (peek: 예상 성공률 계산용, 번호를 쓰지 않음)
    const d = NQ_BY[r.key], si = reqStatI(s, r);
    const q = { id: peek ? -1 : s.nextId++, g: 0, type: REQ_QTYPE_BY[d.id] != null ? REQ_QTYPE_BY[d.id] : REQ_QTYPE[d.type], req: [si == null ? 0 : si], r: d.r || s.cfg.quest.ref[0], reward: d.rw.gold, posted: s.week,
      name: reqName(s, r), weeks: d.weeks, fameS: d.rw.fame, fameF: 0, trustS: d.rw.trust, trustF: 1, death: d.risk >= 2 ? null : 0, rq: r.id, rqKey: d.id };
    if (q.death == null) delete q.death;
    if (r.trial) { q.r = (s.cfg.trial || {}).r || q.r; q.trustF = 0; q.fameF = 0; q.death = 0; }   // 61절 시-D · 시-G: trial,r · 떨어져도 벌 없음 · 죽지 않음
    if (d.type === 'hunt' && COMBAT) {
      q.enemies = []; q.seen = [];
      for (const f of d.foes) { const M = (GD.content.monsters || []).find(m => m.id === f.mon); if (!M) continue;
        for (let k = 0; k < f.count; k++) { const e = { hp: M.hp * (f.boss ? REQ_CFG.bossHp : 1), atk: M.atk * (f.boss ? REQ_CFG.bossAtk : 1), def: M.def || 0, name: f.name, mon: f.mon, boss: !!f.boss }; q.enemies.push(e); q.seen.push({ hp: e.hp, atk: e.atk, def: e.def, name: e.name, boss: e.boss }); } }
    }
    if (r.tut) tutEase(q);   // 튜토리얼 리퀘스트: 첫 의뢰처럼 1마리 · 체력 50% · 공격 70%
    return q;
  }
  function reqQuestNw(s, r, peek) {   // 81절 리-규-A: 리퀘스트의 종이를 새 의뢰서의 모양으로 — 싸움 = 싸움 칸(새 몬스터 레벨 1) · 찾기 = 일 칸 · 시험 = 주력의 일 칸 하나 (양은 틀 자료 req — node_amounts.js --req)
    const d = NQ_BY[r.key], si = reqStatI(s, r), RQA = (FRD && FRD.req) || {};
    const q = { id: peek ? -1 : s.nextId++, nw: true, g: 0, lv: 1, nodes: [], type: REQ_QTYPE_BY[d.id] != null ? REQ_QTYPE_BY[d.id] : REQ_QTYPE[d.type], req: [si == null ? 0 : si], reward: d.rw.gold, posted: s.week,
      name: reqName(s, r), weeks: d.weeks || 1, side: d.type === 'hunt' ? 'fight' : 'work', fameS: d.rw.fame, fameF: 0, trustS: d.rw.trust, trustF: 1, death: 0, rq: r.id, rqKey: d.id };
    if (r.trial) { q.trustF = 0; q.fameF = 0; }   // 61절 시-G: 떨어져도 벌 없음 · 죽지 않음
    if (r.tut || r.sure) q.sure = true;   // 0장 바 · 42-114: 꼭 해내는 둘 — 싸움에서 「피함」 · 어림셈은 「해냄」
    if (d.type === 'hunt') {   // 칸 = 두 마리씩 한 무리 [임시] (들개x2 → 칸 하나 · 도적x4 → 칸 둘) · 센 놈(B:)은 한 마리 칸 — 체력 × REQ_CFG.bossHp · 공격 × bossAtk (3-5의 15)
      const mx = {};
      for (const f of d.foes) { const b = REQ_MON[f.mon]; if (!b) continue;
        if (f.boss) { const k = b + '@' + f.name; mx[k] = { b, h: REQ_CFG.bossHp, a: REQ_CFG.bossAtk, name: f.name, boss: true }; for (let i = 0; i < f.count; i++) q.nodes.push({ k: 'M', mon: k, n: 1, waves: 1 }); continue; }
        for (let left = f.count; left > 0; left -= 2) q.nodes.push({ k: 'M', mon: b, n: Math.min(2, left), waves: 1 }); }
      if (r.tut && q.nodes.length) {   // 튜토리얼의 쉽게(tutEase와 같은 값): 한 마리 · 체력 50% · 공격 70%
        const c0 = q.nodes[0], b = mx[c0.mon] ? mx[c0.mon].b : c0.mon; for (const k in mx) delete mx[k];
        mx[b + '@tut'] = { b, h: 0.5, a: 0.7 }; q.nodes = [{ k: 'M', mon: b + '@tut', n: 1, waves: 1 }]; q.tutorial = true; }
      if (Object.keys(mx).length) q.mx = mx;
    } else if (r.trial) { const T = RQA.trial || {}; q.nodes = [{ k: 'W', stat: si == null ? 0 : si, amt: T.amt || 1700 }]; }   // 0장 마: 주사위 대신 일 칸 · 주력(si = 의뢰한 사람의 주력)
    else { const L = (RQA.list || {})[d.id] || {}, n = L.cells || (q.weeks >= 2 ? 4 : 2), amt = L.amt || 8.5 * ((d.req && d.req[1]) || 15); for (let i = 0; i < n; i++) q.nodes.push({ k: 'W', stat: si == null ? 0 : si, amt }); }   // 0장 라: 요구 능력치(없으면 힘)의 일 칸
    return q;
  }
  const reqReady = (s, a) => !!a && a.alive && a.state === 'town' && !a.train && ['idle', 'rest', 'wait'].includes(a.sub || 'idle') && !onTrip(s, a.id) && !lobBusy(a);   // 92절: 보고를 마친 사람만   // 81절 3-5의 1: 모였는가 = 보스의 예약(bossTick)과 같은 조건
  const reqFinOk = (s, q, e) => stepsToBeats(s, e.beats) <= nqDead(s) * (q.weeks || 1);   // 81절: 어림이 「기한 안에 끝남」
  function reqGo(s, r) {   // 81절 리-규-B: 모인 파티가 그 자리에서 떠남 — 대열은 reqSorted · 싸움은 「준비해서 가는 큰일」(o.big) · 찾기는 보통 종이의 사는 법
    const d = NQ_BY[r.key], party = reqSorted(reqPartyOf(s, r)), q = reqQuestNw(s, r, false);
    r.state = 'active'; r.qid = q.id; delete r.auto; delete r.holdW;
    if (r.trial) { const T = s.stats.trial = s.stats.trial || { open: 0, go: 0, ok: 0, first: null }; T.go++; }   // 3-5의 7
    nqLaunch(s, q, party, { big: d.type === 'hunt', weeks: q.weeks });
  }
  function reqBeat(s) {   // 81절 리-규-B: 걸음마다 — 「보내기」를 누른 리퀘스트의 파티가 모두 모였으면 바로 떠남 (게시판의 고름 beatLook보다 먼저)
    if (!RQN(s)) return;
    for (const r of reqOf(s).open) {
      if (r.state !== 'queued' || r.holdW === s.week) continue;   // holdW: 겁쟁이 · 미신가가 이번 주는 미룸 (주의 처음에만 굴림)
      const party = reqPartyOf(s, r); r.party = party.map(a => a.id);
      const why = reqSendWhy(s, r); if (why) { r.state = 'open'; delete r.auto; log(s, `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${why})`, 'sys'); continue; }   // 3-5의 2
      if (!party.every(a => reqReady(s, a))) continue;
      reqGo(s, r);
    }
  }
  function reqPartyOf(s, r) { return r.party.map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive); }
  const reqPR = (r, d) => r.tut ? [1, 1] : d.party;   // 2026-11-19 튜토리얼 리퀘스트(FT0006)는 1명 · 반드시 성공 (두 명 협동은 다음 리퀘스트 「들개 떼 우두머리」에서)
  function reqPartyRange(s, rid) { const r = reqOf(s).open.find(x => x.id === rid); return r ? reqPR(r, NQ_BY[r.key]) : null; }
  function reqIsCombat(s, rid) { const r = reqOf(s).open.find(x => x.id === rid); return !!(r && isCombat(reqQuest(s, r, true))); }   // 2026-11-19: 전투 리퀘스트는 % 대신 승산 칩
  function reqPredict(s, rid) { const r = reqOf(s).open.find(x => x.id === rid); if (!r) return null; const party = reqSorted(reqPartyOf(s, r)); if (party.length && RQN(s)) { if (r.sure || r.tut) return 1; const q = reqQuestNw(s, r, true), e = nqEst(s, q, party); return reqFinOk(s, q, e) ? 1 - e.risk : 0; }   /* 81절 3-5의 4: 어림셈 — 기한 안에 끝나면 1 − 어림 위험 · 아니면 0 (봇은 지금처럼 0.6 넘게면 보냄) */ return party.length ? (r.sure ? 1 : questP(s, party, reqQuest(s, r, true))) : null; }   // 2026-11-23 사용자: 튜토리얼 다음 「들개 떼 우두머리」(2명)는 성공률 100% (r.sure)
  const reqOtherOf = (s, r, aid) => reqOf(s).open.find(o => o !== r && o.party.includes(aid) && (o.state === 'open' || o.state === 'queued' || o.state === 'active')) || null;   // 이 모험가가 들어가 있는 다른 리퀘스트
  function reqNomList(s, rid) {   // 지명 창 목록: 조건(★) · 상태 · 수락 확률
    const r = reqOf(s).open.find(x => x.id === rid); if (!r) return [];
    const d = NQ_BY[r.key];
    return aliveAdvs(s).map(a => ({ id: a.id, name: a.name, cls: a.cls, core: a.core, lv: a.lv, grade: a.grade, attach: Math.round(a.attach), stat: reqStatI(s, r, a) == null ? null : Math.round(finalStat(s, a, reqStatI(s, r, a))), need: d.req && d.req[0] !== -1 ? d.req[1] : null,
      meets: reqMeets(s, r, a), fee: scoutFee(s, r, a), other: (o => o && !(o.state === 'active' && TV7(s)) ? reqName(s, o) : null)(reqOtherOf(s, r, a.id)), busy: reqBusy(s, a), chance: Math.round(reqChance(s, r, a) * 100), inParty: r.party.includes(a.id), refused: r.refused[a.id] === s.week, away: a.state === 'away', back: a.state === 'quest' && a.until <= s.week, owner: a.id === r.who }))
      .sort((x, y) => (y.owner - x.owner) || (y.inParty - x.inParty) || (y.meets - x.meets) || ((y.stat || 0) - (x.stat || 0)) || (x.id - y.id));
  }
  function reqNominate(s, rid, aid, sw) {   /* sw (170절): 다른 예약이 있는 사람을 바꿔 넣음 — 수락하면 앞 예약에서 빠짐 · 거절하면 앞 예약은 그대로 */   // 누르면 그 자리에서 수락 · 거절이 정해짐. 다시 누르면 파티에서 뺌
    const r = reqOf(s).open.find(x => x.id === rid), a = s.advs.find(x => x.id === aid); if (!r || !a || r.state !== 'open') return { ok: false, why: '지금은 바꿀 수 없습니다' };
    const d = NQ_BY[r.key]; if (!reqNominated(d)) return { ok: false, why: '지명이 필요 없는 리퀘스트입니다' };
    if (r.party.includes(aid)) { if (aid === r.who) return { ok: false, why: '의뢰한 본인은 꼭 함께 갑니다' }; r.party = r.party.filter(x => x !== aid); return { ok: true, removed: true }; }   // 2026-11-24 버그: 계절이 지나 잠겨도 파티에서 뺄 수는 있게 (잠금 검사보다 먼저)
    const lock = reqLock(s, r); if (lock) return { ok: false, why: lock };
    // 2026-11-16 예약 지명: 원정 중 · 부상 중인 모험가도 부탁할 수 있음(수락 판정 · 섭외비는 지금). '마을 밖'은 예전처럼 바로 부탁 가능(그 주 길드에 없을 뿐)
    { const o = sw ? reqOf(s).open.find(o => o !== r && o.party.includes(aid) && o.state !== 'active' && o.who === aid) : reqOtherOf(s, r, aid); if (o) return { ok: false, why: `${a.name}: 「${reqName(s, o)}」에 가기로 했어요` }; }   // 2026-11-19: 한 모험가가 두 리퀘스트에 들어가지 않게 (섭외비 두 번도 막음)
    if (r.refused[aid] === s.week) return { ok: false, why: '이번 주는 힘들 것 같아요' };
    if (r.party.length >= reqPR(r, d)[1]) return { ok: false, why: '파티가 꽉 찼어요' };
    if (s.gold < 0) return { ok: false, why: '돈이 모자라요' };   // 결정 7: 마이너스인 동안 지명 막힘
    if (cPastEnd(s, a, d.weeks)) return { ok: false, why: `${a.name}: 계약이 곧 끝나서 어려워요`, line: '계약이 곧 끝나서 이번 일은 어렵겠는데요.' };   // 결정 9
    const fee = scoutFee(s, r, a); if (s.gold < fee) return { ok: false, why: '섭외비가 모자라요' };
    if (fee) { s.gold -= fee; a.wallet += fee; s.month.scout = (s.month.scout || 0) - fee; s.month.scoutN = (s.month.scoutN || 0) + 1; }   // 결정 10: 섭외비는 부탁받은 모험가 지갑으로 (거절해도)   // 섭외비는 부탁하는 순간 나감 (거절당해도 돌려받지 않음)
    const yes = reqR(s) < reqChance(s, r, a) || !!r.tut;   // 튜토리얼 리퀘스트(FT0006)는 지명하면 꼭 수락
    if (yes && cActive(s, a)) { a.contract.calls.push(s.week); ctLog(a.contract, 'nom'); }
    const left = sw && yes ? rsvLeave(s, a, r.id) : null;
    if (yes) r.party.push(aid); else r.refused[aid] = s.week;
    remember(s, a, 'nomin', { yes, giver: reqGiver(s, r), q: reqName(s, r) });   // 기억 (대사용)
    const L = yes ? ['맡겨 주세요!', '좋아요, 가죠.', '마스터 부탁이라면야.'] : ['이번엔 좀…', '죄송해요, 다음에요.', '그건 내키지 않네요.'];
    return { ok: yes, asked: true, fee, line: L[Math.floor(reqR(s) * L.length)], left };
  }
  function reqSendWhy(s, r) {   // 보낼 수 없는 까닭 (없으면 null)
    const d = NQ_BY[r.key], party = reqPartyOf(s, r), lock = reqLock(s, r);
    if (lock) return lock;
    if (r.trial && (r.retry || 0) > s.week) return '한 주 뒤에 다시 볼 수 있어요';   // 61절 시-G [임시 글]
    if (goBlocked(s)) return '침공 대비 중이라 못 떠나요';
    if (party.length < reqPR(r, d)[0]) return `${reqPR(r, d)[0]}명은 있어야 해요`;
    if (!party.some(a => reqMeets(s, r, a))) return '★ 조건을 채운 사람이 있어야 해요';
    { const late = party.find(a => cPastEnd(s, a, d.weeks)); if (late) return `${late.name}: 계약 기간 안에 못 돌아와요`; }   // 결정 9
    return null;   // 2026-11-16 예약 지명: 원정 중 · 부상 중인 파티원이 있어도 보낼 수 있음 → 모두 돌아온 주에 출발 (reqLaunch)
  }
  const autoWaitOk = (s, id) => { const a = s.advs.find(x => x.id === id); return !!a && a.state === 'quest' && a.until - s.week <= REQ_CFG.autoWait; };   // 자동 예약: 원정에서 autoWait주 안에 돌아오는 사람만 (부상자는 기다리지 않음)
  const reqWaitOf = (s, r) => reqPartyOf(s, r).filter(a => reqBusy(s, a));   // 예약: 아직 돌아오지 않은 파티원
  const reqReserved0 = (s, a) => reqOf(s).open.some(r => r.state === 'queued' && r.party.includes(a.id));
  const reqReserved = (s, a) => !!a.train || !!a.trsv || reqReserved0(s, a) || !!rsvPrepOf(s, a) || !!(s.dg && s.dg.plan && s.dg.plan.party.includes(a.id)) || bossPlanOf(s, a);   // 2026-11-30 보스 예약자도   // 2026-11-20 던전 예약자도 게시판 의뢰를 받지 않고 기다림   // 보내기를 누른 지명 파티의 예약자 = 돌아와도 게시판 의뢰를 받지 않고 기다림
  function reqSend(s, rid) { const r = reqOf(s).open.find(x => x.id === rid); if (!r || r.state !== 'open' || !reqNominated(NQ_BY[r.key]) || reqSendWhy(s, r)) return false; r.state = 'queued'; return true; }
  function reqSwapSend(s, rid) {   /* 175절 (42-528 · 1호-17 ㉡): 의뢰한 본인이 제 리퀘스트의 「보내기」를 누르면 그때 앞 예약에서 빠짐(돈 · 건수 · 알림 · 빠진 파티 = 큰일과 같은 법) — 화면만 · 봇은 reqSend 그대로 */
    const r = reqOf(s).open.find(x => x.id === rid); if (!r || r.state !== 'open' || !reqNominated(NQ_BY[r.key]) || reqSendWhy(s, r)) return { ok: false };
    const a = s.advs.find(x => x.id === r.who && r.party.includes(x.id)), L = a ? rsvLabel(s, a, r.id) : null, out = L && !L.own ? rsvLeave(s, a, r.id) : null;
    return { ok: reqSend(s, rid), out }; }
  function reqLaunchTut(s, rid, sure) {   // 2026-11-23 버그 9: 튜토리얼 리퀘스트는 보내기 즉시 출발 (다음 주를 기다리지 않음). 시뮬 · 관문 1에는 튜토리얼 리퀘스트가 없어 영향 없음
    const r = reqOf(s).open.find(x => x.id === rid); if (!r || !(r.tut || (sure && r.sure)) || r.state !== 'queued') return false;
    if (RQN(s)) { r.party = reqPartyOf(s, r).map(a => a.id); if (reqSendWhy(s, r) || !reqPartyOf(s, r).every(a => reqReady(s, a))) return false; reqGo(s, r); return true; }   // 81절: 같은 길(reqGo) — 모였으면 바로   // 80절 튜-규-B: sure = 걸음 T7의 리퀘스트(r.sure)도 같은 길로 바로 떠남
    r.party = reqPartyOf(s, r).map(a => a.id); if (reqSendWhy(s, r) || reqWaitOf(s, r).length) return false;
    const party = reqSorted(reqPartyOf(s, r)), q = reqQuest(s, r, false);
    r.state = 'active'; r.qid = q.id; launchSure(s, q, party); return true;
  }
  function reqUnsend(s, rid) { const r = reqOf(s).open.find(x => x.id === rid); if (!r || r.state !== 'queued') return false; r.state = 'open'; return true; }
  function reqLaunch(s) {   // 주 진행: 보내기로 한 지명 파티가 게시판보다 먼저 출발
    for (const r of reqOf(s).open) {   // 2026-11-24 버그 (사용자 12:37 「계절 리퀘스트에 모험가를 넣고 계절이 지나면 아무것도 할 수 없음」): 계절이 지나 잠긴 리퀘스트의 파티를 풀어 줌 — 섭외비는 이미 낸 것이라 돌려받지 않음
      if ((r.state !== 'open' && r.state !== 'queued') || !NQ_BY[r.key] || !NQ_BY[r.key].season.length || NQ_BY[r.key].season.includes(seasonOf(s.week))) continue;
      const keep = r.who != null ? [r.who] : [], gone = r.party.filter(id => !keep.includes(id)); if (!gone.length && r.state === 'open') continue;
      r.party = keep.filter(id => r.party.includes(id)); r.state = 'open';
      if (gone.length) log(s, `「${reqName(s, r)}」은 ${NQ_BY[r.key].season.map(x => SEASON_NAME[x]).join(' · ')}에만 할 수 있어 모였던 파티가 흩어졌습니다. 그 계절이 오면 다시 부탁해 주세요.`, 'sys');
    }
    for (const r of reqOf(s).open) {
      if (r.state !== 'queued') continue;
      if (RQN(s)) { reqWeekNw(s, r); continue; }   // 81절: 떠나는 것은 걸음마다(reqBeat) — 주의 처음에는 자동 처리의 기한 · 버릇의 미룸만
      r.party = reqPartyOf(s, r).map(a => a.id);
      if (reqSendWhy(s, r)) { r.state = 'open'; log(s, `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${reqSendWhy(s, r)})`, 'sys'); continue; }
      const wt = reqWaitOf(s, r);
      if (wt.length && r.auto && s.week >= (r.autoBy || 0)) { r.state = 'open'; delete r.auto; log(s, `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${wt[0].name}: ${reqBusy(s, wt[0])})`, 'sys'); continue; }   // 자동 처리(관문 1 · 시뮬레이터와 같은 규칙)는 예약을 쓰지 않음
      if (wt.length) continue;   // 예약: 원정 · 부상에서 모두 돌아올 때까지 기다림
      delete r.auto;
      const party = reqSorted(reqPartyOf(s, r)), q = reqQuest(s, r, false);
      if (!r.tut && !r.sure && s.cfg.quirk && party.some(a => a.quirk === 'coward' || a.quirk === 'omen')) {   // 2026-11-20 버릇: 겁쟁이(「팽팽」 · 「위험」) · 미신가(비 오는 달)는 출발 직전에 가끔 미룸 → 한 주 뒤 다시 (예약 그대로)
        const QC = s.cfg.quirk, pp = questP(s, party, q);
        const cw = pp < 0.7 ? party.find(a => a.quirk === 'coward' && s.R() < qkRisk(s, a, QC.cowardQuit)) : null;
        const om = !cw && QKr().rainy(s.seed, s.week) ? party.find(a => a.quirk === 'omen' && s.R() < qkRisk(s, a, QC.omenRain)) : null;
        if (cw) { qkLog(s, cw, 'cowardQuit', `${J(cw.name, '이', '가')} 「${reqName(s, r)}」 출발 직전에 빠졌습니다. (겁쟁이 · 한 주 뒤 다시 출발)`); continue; }
        if (om) { qkLog(s, om, 'omenWait', `${J(om.name, '이', '가')} 비가 그칠 때까지 「${reqName(s, r)}」 출발을 미뤘습니다. (미신가 · 한 주 뒤 다시 출발)`); continue; }
      }
      r.state = 'active'; r.qid = q.id; if (r.trial) { const T = s.stats.trial = s.stats.trial || { open: 0, go: 0, ok: 0, first: null }; T.go++; } if (r.tut || r.sure) launchSure(s, q, party); else launchParty(s, q, party, questP(s, party, q));
    }
  }
  function reqWeekNw(s, r) {   // 81절 3-2: 주의 처음 — 자동 처리의 기한(autoBy · 지금 그대로 주로 셈) · 겁쟁이 · 미신가의 미룸(걸음마다 다시 굴리지 않음 · 3-5의 6)
    r.party = reqPartyOf(s, r).map(a => a.id);
    if (reqSendWhy(s, r)) { r.state = 'open'; delete r.auto; log(s, `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${reqSendWhy(s, r)})`, 'sys'); return; }
    const wt = reqWaitOf(s, r);
    if (wt.length && r.auto && s.week >= (r.autoBy || 0)) { r.state = 'open'; delete r.auto; log(s, `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${wt[0].name}: ${reqBusy(s, wt[0])})`, 'sys'); return; }
    const party = reqSorted(reqPartyOf(s, r));
    if (!r.tut && !r.sure && s.cfg.quirk && party.some(a => a.quirk === 'coward' || a.quirk === 'omen')) {
      const QC = s.cfg.quirk, q = reqQuestNw(s, r, true), fin = reqFinOk(s, q, nqEst(s, q, party));   // 겁쟁이의 questP < 0.7 → 「어림이 기한 안에 끝남이 아니면」
      const cw = !fin ? party.find(a => a.quirk === 'coward' && s.R() < qkRisk(s, a, QC.cowardQuit)) : null;
      const om = !cw && QKr().rainy(s.seed, s.week) ? party.find(a => a.quirk === 'omen' && s.R() < qkRisk(s, a, QC.omenRain)) : null;
      if (cw) { r.holdW = s.week; qkLog(s, cw, 'cowardQuit', `${J(cw.name, '이', '가')} 「${reqName(s, r)}」 출발 직전에 빠졌습니다. (겁쟁이 · 한 주 뒤 다시 출발)`); return; }
      if (om) { r.holdW = s.week; qkLog(s, om, 'omenWait', `${J(om.name, '이', '가')} 비가 그칠 때까지 「${reqName(s, r)}」 출발을 미뤘습니다. (미신가 · 한 주 뒤 다시 출발)`); return; }
    }
  }
  function reqReturn(s, x, ok, party) {
    const r = reqOf(s).open.find(y => y.id === x.q.rq); if (!r) return;
    if (ok) { reqComplete(s, r, party.filter(Boolean)); return; }
    r.state = 'open'; r.fails = (r.fails || 0) + 1; r.party = r.who != null ? [r.who] : []; delete r.qid;
    if (r.trial) { const a = s.advs.find(y => y.id === r.who); r.retry = s.week + ((s.cfg.trial || {}).retryWeeks || 1); log(s, `${J(a ? a.name : '모험가', '이', '가')} ${GR[(a && a.trial && a.trial.g) || 1]}급 승급 시험에 떨어졌습니다. 한 주 뒤에 다시 볼 수 있습니다.`, 'req', { rq: { key: r.key, ev: 'fail', who: r.who, name: reqName(s, r) } }); return; }   // 61절 시-G [임시 글]
    reqLog(s, r, 'fail', `리퀘스트 「${reqName(s, r)}」에 실패했습니다. ${x && x.nw ? ({ time: '기한 안에 끝내지 못했습니다.', wipe: '파티가 모두 쓰러졌습니다.', retreat: '버티지 못하고 물러났습니다.' }[x.why] || '일을 끝내지 못하고 돌아왔습니다.') : failWhy(x && x.fight)} 다시 도전할 수 있습니다.`);   // 81절: 새 길의 원정은 끝난 까닭(x.why)으로 [임시 글]   // 2026-11-22 야간 작업 4: 원인 한 줄
  }
  function reqWeekly(s) {
    const R = reqOf(s);
    for (const r of R.open.slice()) {   // 의뢰한 모험가가 떠났거나 죽으면 그 리퀘스트는 사라짐
      if (r.who != null && r.state !== 'active') { const a = s.advs.find(x => x.id === r.who); if (!a || !a.alive) { R.open.splice(R.open.indexOf(r), 1); log(s, `「${reqName(s, r)}」 리퀘스트가 사라졌습니다. (의뢰한 모험가가 길드에 없음)`, 'sys'); continue; } }
      const d = NQ_BY[r.key]; if (d.type === 'install' && r.state === 'open' && reqGoalOk(s, d)) reqComplete(s, r, null);   // 설치 요청: 놓으면 완료
    }
    reqLaunch(s);
    reqAppear(s);
  }
  function reqCheck(s) { const R = reqOf(s); let n = 0; for (const r of R.open.slice()) { const d = NQ_BY[r.key]; if (d.type === 'install' && r.state === 'open' && reqGoalOk(s, d)) { reqComplete(s, r, null); n++; } } return n; }   // 화면에서 설비를 놓은 직후 확인용
  function reqView(s) {   // 화면용 목록
    return reqOf(s).open.map(r => { const d = NQ_BY[r.key]; return { r, d, name: reqName(s, r), giver: reqGiver(s, r), lock: reqLock(s, r), need: reqNeed(s, r), canPay: reqCanPay(s, r), nominated: reqNominated(d), goalOk: d.type === 'install' ? reqGoalOk(s, d) : null }; });
  }
  // 검증용 자동 처리 (관문 1 · 개발 패널): 시뮬레이터 reqPolicy와 같은 규칙. 돈 내기는 내고도 40G가 남을 때, 납품은 소재가 있을 때,
  // 지명은 집무실(없으면 같은 여유 기준으로 지음)에서 조건을 채운 모험가부터 예상 성공률이 60%를 넘을 때까지 불러 보냄
  function autoRequests(s) {
    if (tutR(s)) return;   // 80절 튜-규-D: 튜토리얼 동안 리퀘스트는 걸음의 손(T6 · T7)만
    autoMain(s); autoBoss(s);   // 2026-11-27 바닥 5: 보스에는 가장 센 셋
    const R = reqOf(s), keep = REQ_CFG.autoReserve;
    for (const r of R.open.slice()) {
      const d = NQ_BY[r.key]; if (r.state !== 'open') continue;
      if (reqNominated(d) && !s.built['집무실'] && s.gold - facCost(s, '집무실') >= keep) build(s, '집무실');
      if (reqLock(s, r)) continue;
      if (reqNominated(d) && goBlocked(s)) continue;   // 침공 대비 주에는 지명하지 않음
      if (!reqNominated(d)) { const n = reqNeed(s, r); if ((n.gold || Object.keys(n.mats).length || n.dish) && reqCanPay(s, r) && s.gold - n.gold >= keep) reqGive(s, r.id); continue; }
      r.party = r.party.filter(id => id === r.who || !reqBusy(s, s.advs.find(x => x.id === id) || {}));   // 그사이 다른 의뢰를 떠난 사람은 파티에서 뺌
      const rows = reqNomList(s, r.id).filter(x => (!x.busy || autoWaitOk(s, x.id)) && !x.inParty && !x.refused).sort((x, y) => (y.meets - x.meets) || ((y.stat || 0) - (x.stat || 0)));
      for (const x of rows) {
        const party = reqPartyOf(s, r); if (party.length >= d.party[1]) break;
        if (party.length >= d.party[0] && party.some(a => reqMeets(s, r, a)) && reqPredict(s, r.id) >= REQ_CFG.autoSend) break;
        if (!x.meets && !party.some(a => reqMeets(s, r, a))) break;   // 조건(★)을 채울 사람부터 구한다: ★ 없이 다른 사람만 부르면 섭외비만 나감 (2026-11-16)
        if (s.gold - x.fee < keep) break;   // 섭외비를 내고도 여유가 남을 때만
        reqNominate(s, r.id, x.id);
      }
      if (!reqSendWhy(s, r) && reqPredict(s, r.id) >= REQ_CFG.autoSend && reqSend(s, r.id)) { r.auto = true; r.autoBy = s.week + REQ_CFG.autoWaitMax; }   // 2026-11-19: 자동 처리도 플레이어처럼 예약(원정에서 곧 돌아올 사람 기다리기)을 씀 — autoWaitMax주 안에 안 모이면 취소 (시뮬레이터와 같음)
    }
    dgAuto(s);   // 2026-11-20 던전 (자동 진행 · 측정용) — 리퀘스트 다음 (리퀘스트 파티는 건드리지 않음)
  }
  // ---------- F급 메인 퀘스트: 침공 "다리를 지켜라" (2026-11-16, docs/design/raid_invasion_v2.md) ----------
  // 리퀘스트를 need회 들어주면 등장(2026-11-16 15:04 결정: "리퀘스트 X회 + 메인 퀘스트 달성 시 승급") → 마스터가 받으면 lead주 뒤 침공 → 침공 1주 전부터 출발 금지
  // 침공: 차례마다 전투(체력을 다음 차례로 넘김), 차례 사이 정비(서 있는 사람 +rest, 쓰러진 사람 revive로 일어남),
  //       전멸하면 영주의 성이 버티는 동안 castle번 다시 일어나 남은 적과 싸움. 다 막으면 E급 승급, 성이 무너지면 실패(retry주 뒤 재도전)
  const MAIN_CFG = { foeScale: 0.8, need: 10, lead: 2, block: 1, retry: 4, rest: 0.3, revive: 0.4, castle: 1, group: 6, deathLoss: 0.01, popLoss: 0.1, trustLoss: 5, gold: 100, fame: 10, autoAccept: 0.6, autoTrials: 20,
    waves: [{ mon: 'mon_04', n: 6, hp: 1.1, atk: 1.1, name: '늑대' }, { mon: 'mon_04', n: 6, hp: 1.43, atk: 1.32, name: '사나운 늑대' }, { mon: 'mon_04', n: 6, hp: 1.76, atk: 1.54, name: '흉포한 늑대' }, { mon: 'mon_05', n: 1, hp: 5.5, atk: 3.3, boss: true, name: '우두머리 늑대' }] };   // 2026-11-16: 재참전이 남은 적(남은 체력)과 싸우게 바뀌면서 쉬워져 전체 ×1.1 (바로 받을 때 첫 도전 승률 약 46%)
  const mainOf = s => (s.main = s.main || { state: 'none', at: null, tries: 0, cool: 0, offered: null, clear: null });   // state: none → offer → set → (done | cool → offer …)
  // 2026-11-19 레벨 곡선(160 × Lv)으로 바꾸며 침공 적 체력 · 공격 × foeScale 0.8 · 리퀘스트 need 10번 [임시] — 클리어 중앙 = 클리어목표주(48주), 60주 90% · 72주 100% (60판, 측정 판 = 튜토리얼이 끝난 상태). 프로토타입용 값
  function mainFoes(w, C = MAIN_CFG) { const M = (GD.content.monsters || []).find(m => m.id === w.mon) || { hp: 300, atk: 55, def: 20 }; return Array.from({ length: w.n }, () => Object.assign({ hp: M.hp * w.hp * C.foeScale, atk: M.atk * w.atk * C.foeScale, def: M.def || 0, name: w.name, mon: w.mon, boss: !!w.boss }, w.sd ? { sd: w.sd } : null)); }   /* 107절 0: 침공의 표(C)를 밖에서 받음 — 끝 침공은 MAIN_CFG 그대로 · sd = 그림만 빌린 몬스터 */
  const reqDoneN = s => Object.values(reqOf(s).done).reduce((t, x) => t + (x.n || 0), 0);   // 들어준 부탁 횟수
  const bossDoneN = s => Object.values(s.boss || {}).filter(B => B.state === 'done').length;
  function mainNeed(s) { const byB = !!s.cfg.quest.mainByBoss; return byB ? { need: BOSSD.length || 10, done: bossDoneN(s), by: 'boss' } : { need: MAIN_CFG.need, done: reqDoneN(s), by: 'req' }; }   // 59절 끝-A · 끝-D
  const mainReady = s => { const N = mainNeed(s); return N.done >= N.need; };
  const mainDefenders = (s, all) => aliveAdvs(s).filter(a => all ? !(a.state === 'injured' && a.until > s.week + MAIN_CFG.lead) && !(a.state === 'train' && a.train && a.train.until > (s.week + MAIN_CFG.lead) * BPW(s)) : (a.state !== 'quest' && a.state !== 'train' && !(a.state === 'injured' && s.week < a.until)));   /* 113절 가-6: 수행에 나간 사람(state train)은 원정과 같은 꼴로 빠짐 */
  const mainBlocked = s => { const M = s.main; return !!(M && M.state === 'set' && M.at - s.week <= MAIN_CFG.block); };
  const goBlocked = s => mainBlocked(s) || raidBlocked(s);   /* 107절 1: 작은 침공 1주 전도 모든 출발 금지(끝 침공과 같은 꼴 · 같은 안내) */   // 침공 1주 전: 모든 출발 금지
  // 한 차례 싸움 (2026-11-16 정리): U를 고쳐 씀. 전멸하면 영주의 성이 버티는 동안 st.castle < castle이면 모두 다시 일어나 남은 적(남은 체력 그대로)과 싸움
  //   wantLog면 화면용 구간 segs: fight(다리 앞 · 성 앞) · castle(성으로 밀림) · fall(성이 무너짐)
  function mainWaveFight(s, U, w, R, st, wantLog, C = MAIN_CFG) {   /* 107절 0: 작은 침공도 같은 셈 — 차례의 표만 C로 */
    const segs = []; let foes = mainFoes(C.waves[w], C), at = 'bridge';
    if (C === MAIN_CFG && w === 0 && (s.patrolUntil || -1) >= s.week) foes = foes.map(e => Object.assign({}, e, { hp: e.hp * 0.9, atk: e.atk * 0.9 }));   // 2026-11-20 길드 의뢰 ④ 순찰: 첫 차례 적 −10%
    for (;;) {
      const live = U.filter(u => !u.down && u.hp > 0);
      const seg = wantLog ? { kind: 'fight', at, wave: w, units: live.map(u => ({ id: u.a.id, hp: u.hp, maxHp: u.maxHp, core: u.core, pots: u.pots || 0 })), foes: foes.map(e => Object.assign({}, e)) } : null;
      const r = CB.fight(live, foes, C.group, R, 2, !!wantLog, 0 /* 197절 가: 물약은 F급(30%) */), by = new Map(r.units.map(u => [u.a, u]));
      for (const u of U) { const x = by.get(u.a); if (x) { u.hp = x.down ? 0 : x.hp; u.down = x.down; u.pots = x.pots; u.usedPots = (u.usedPots || 0) + (x.used || 0); } }
      for (const u of U) if (u.down) st.down.add(u.a.id);
      if (seg) { seg.log = r.log; seg.win = r.win; segs.push(seg); }
      if (r.win) return { win: true, segs };
      if (st.castle >= C.castle) { if (wantLog) segs.push({ kind: 'fall', wave: w }); return { win: false, segs }; }
      st.castle++;   // 전멸(또는 후퇴): 성이 맞는 동안 모두 다시 일어남
      const left = r.foesLeft || foes.map(e => e.hp);
      foes = foes.map((e, i) => Object.assign({}, e, { hp: left[i] })).filter(e => e.hp > 0);
      if (!foes.length) return { win: true, segs };
      if (wantLog) segs.push({ kind: 'castle', wave: w, foes: foes.map(e => Object.assign({}, e)) });
      for (const u of U) { u.hp = Math.max(u.down ? 0 : u.hp, u.maxHp * C.revive); u.down = false; }
      at = 'castle';
    }
  }
  const mainRest = (U, C = MAIN_CFG) => { for (const u of U) { if (u.down) { u.hp = u.maxHp * C.revive; u.down = false; } else u.hp = Math.min(u.maxHp, u.hp + u.maxHp * C.rest); } };   // 차례 사이 정비
  function mainFight(s, defs, R, C = MAIN_CFG) {   // 자동 · 예상용 (기록 없음): { win, wave(막은 차례 수), down:Set(쓰러진 적 있는 모험가 id), castle(성이 버틴 횟수) } · 107절: C = 침공의 표
    const st = { castle: 0, down: new Set() }, U = reqSorted(defs).map(a => Object.assign(unitOf(s, a, 0), { pots: 0 }, favOf(C, a)));
    if (!U.length) return { win: false, wave: 0, down: st.down, castle: 0 };
    for (let w = 0; w < C.waves.length; w++) {
      if (!mainWaveFight(s, U, w, R, st, false, C).win) return { win: false, wave: w, down: st.down, castle: st.castle, U };
      if (w < C.waves.length - 1) mainRest(U, C);
    }
    return { win: true, wave: C.waves.length, down: st.down, castle: st.castle, U };
  }
  const favOf = (C, a) => { let m = C.fav && C.fav.includes(a.core) ? C.favor : 1; if (C.ghost && a.core !== 2 && a.core !== 3) m *= C.ghost; return m !== 1 ? { dmgMul: m } : null; };   /* 109절 2: 망령 — 물리 공격(주 능력이 지력 · 정신이 아닌 사람) × ghostPhys (raid,lines 판만) */   /* 107절 1: 유리한 직업(기본 직업 = 주 능력)은 주는 피해 × raid,favor */
  function mainPredict(s, n) {   // 예상 승률 (0~1): 지금 길드로 n번 모의. 게임 난수(s.R)는 쓰지 않음
    if (!COMBAT) return 0; const defs = mainDefenders(s, true); if (!defs.length) return 0;
    let a = (((s.seed >>> 0) ^ 0x51ED270B) + s.week * 7919) >>> 0, win = 0;
    const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    for (let i = 0; i < (n || MAIN_CFG.autoTrials); i++) if (mainFight(s, defs, R).win) win++;
    return win / (n || MAIN_CFG.autoTrials);
  }
  function mainAccept(s) { const M = mainOf(s); if (M.state !== 'offer' || raidBlocked(s)) return false;   /* 107절 1 [임시]: 작은 침공의 출발 금지 동안에는 받지 못함 */
    M.state = 'set'; M.at = s.week + MAIN_CFG.lead; log(s, `메인 퀘스트 「다리를 지켜라」를 받았습니다. ${MAIN_CFG.lead}주 뒤 몬스터가 다리로 쳐들어옵니다. 침공 ${MAIN_CFG.block}주 전부터는 의뢰 출발이 막힙니다.`, 'main'); return true; }
  function mainRun(s) {   // 자동 처리(검증 · 화면 없음): 한 번에 끝까지
    const defs = mainDefenders(s), r = mainFight(s, defs, s.R);
    if (r.U) for (const u of r.U) hpBack(s, u.a, u.hp, u.maxHp, u.mp, u.maxMp, u.down);   // 2026-11-27 ②-C
    mainFinish(s, defs, r.win, r.wave, r.down, r.castle);
  }
  function battleHurt(s, defs, win, down, C, from) {   // 107절 0: 쓰러진 사람의 부상 · 진 판의 죽음 — 끝 침공 · 작은 침공이 같은 규칙(끝 침공의 것을 그대로 옮김)
    const clinic = s.built['의무실'] ? CB.C.injuryClinic : 0, fire = hasDeco(s, 'fireplace') ? s.cfg.deco.injury : 0, dead = [];
    for (const a of defs) {
      if (!down.has(a.id) || !a.alive) continue;
      s.stats.injuries++;
      if (!win && s.R() < C.deathLoss) { a.alive = false; a.dead = true; a.state = 'dead'; s.stats.deaths++; dead.push(a.name); log(s, `${J(a.name, '이', '가')} 다리를 지키다 쓰러져 돌아오지 못했습니다.`, 'death', { who: [a.name] }); continue; }
      const wk = Math.max(1, CB.C.injuryWeeks[0] - clinic - fire);
      s.stats.injWeeks = (s.stats.injWeeks || 0) + wk; a.state = 'injured'; a.until = s.week + wk; a.untilT = s.tick + wk * BPW(s); a.injuredAt = s.week; a.injuredFrom = from;
    }
    return dead;
  }
  function mainFinish(s, defs, win, wave, down, castle) {
    const M = mainOf(s), C = MAIN_CFG;
    M.tries++; M.last = { week: s.week, win, wave, n: defs.length, down: down.size, castle };
    const dead = battleHurt(s, defs, win, down, C, '메인 퀘스트 「다리를 지켜라」');
    delete M.run;
    if (win) {
      M.state = 'done'; M.clear = s.week;
      if (!(s.prizeGot = s.prizeGot || {}).main) { s.prizeGot.main = s.week; giftAdd(s, 'x_star', 1, '보스'); log(s, '영주가 감사의 뜻으로 별의 조각을 건넸습니다.', 'success', { gift: { id: 'x_star', n: 1 } }); }   // 62절 4장 [임시 글]
      const g0 = s.grade; s.grade = Math.max(s.grade, 1); openGrades(s, g0);
      s.gold += C.gold; s.month.reqIn = (s.month.reqIn || 0) + C.gold; (s.month.reqs = s.month.reqs || []).push({ n: '메인 퀘스트 「다리를 지켜라」', g: C.gold });
      s.fame = ((s.fame || 0) + C.fame);
      log(s, `몬스터를 모두 막아 냈습니다! ${castle ? '영주의 성까지 밀렸지만 다시 일어나 ' : ''}다리를 지켰습니다. (쓰러진 모험가 ${down.size}명)`, 'main');
      log(s, `길드가 E급으로 승급했습니다! 보상 ${C.gold}G · 명성 +${C.fame}. 모험가 관리소를 지을 수 있습니다.`, 'main');
      M.result = { win: true, gold: C.gold, fame: C.fame, down: down.size, castle };
    } else {
      const lost = Math.floor(s.pop * C.popLoss); s.pop -= lost;
      M.state = 'cool'; M.cool = s.week + C.retry;
      log(s, `${C.waves[Math.min(wave, C.waves.length - 1)].boss ? '보스' : (wave + 1) + '차'} 공격을 막지 못해 영주의 성이 무너졌습니다. 인구 −${lost}명. ${C.retry}주 뒤 다시 도전할 수 있습니다.`, 'main');
      M.result = { win: false, wave, pop: lost, trust: C.trustLoss, dead, retry: C.retry };
    }
  }
  // ---- 화면에서 보는 침공 (2026-11-16): 차례마다 멈추고 정비 창을 띄움. api.live가 켜져 있을 때만(게임 화면). 검증 · 시뮬레이터는 mainRun으로 한 번에
  function mainStart(s) {
    const M = mainOf(s), defs = reqSorted(mainDefenders(s));
    M.state = 'live'; M.run = { ids: defs.map(a => a.id), wave: 0, castle: 0, down: [], hp: {}, dn: {}, pots: {}, bought: 0, segs: null };
    log(s, `몬스터가 다리로 쳐들어옵니다! 모험가 ${defs.length}명이 다리를 지킵니다.`, 'main');
  }
  const liveB = s => s.raid && (s.raid.st === 'live' || s.raid.st === 'place') ? { M: s.raid, C: raidCfg(s), fin: raidFinish } : { M: mainOf(s), C: MAIN_CFG, fin: mainFinish };   /* 107절 0: 지금 화면에서 싸우는 침공 — 작은 침공이 아니면 끝 침공(지금 그대로) */
  const battleLive = s => !!((s.main && s.main.state === 'live') || (s.raid && (s.raid.st === 'live' || s.raid.st === 'place')));   /* 109절 1: 배치를 기다리는 동안(place)도 시간이 섬 */
  function mainUnits(s, run, C = MAIN_CFG) {
    return run.ids.map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive).map(a => {
      const u = Object.assign(unitOf(s, a, 0), favOf(C, a)), h = run.hp[a.id];
      u.hp = h == null ? u.hp : Math.min(u.maxHp, h); u.down = !!run.dn[a.id];   /* 2026-11-27 ②-C: 처음은 지금 체력 */ u.pots = run.pots[a.id] || 0; u.pots2 = 0; return u; });   /* 5-26: 침공은 윗급 물약을 쓰지 않음 */
  }
  function mainNextWave(s) {   // 다음 차례 하나: 화면용 구간을 돌려주고, 마지막이면 결과까지 반영
    const B = liveB(s), M = B.M, C = B.C, run = M.run; if (!battleLive(s) || !run) return null;   /* 107절 0: 작은 침공이면 그 표와 끝의 처리로 */
    if (C.lines) return raidLineNext(s);   /* 109절 2: 방어선 셋 */
    const U = mainUnits(s, run, C), st = { castle: run.castle, down: new Set(run.down) }, w = run.wave;
    const r = mainWaveFight(s, U, w, s.R, st, true, C);
    for (const u of U) s.stats.potions += u.usedPots || 0;
    run.castle = st.castle; run.down = [...st.down];
    const last = w >= C.waves.length - 1;
    if (r.win && !last) mainRest(U, C);
    for (const u of U) { run.hp[u.a.id] = u.hp; run.dn[u.a.id] = u.down; run.pots[u.a.id] = u.pots || 0; }
    run.segs = r.segs;
    if (!r.win || last) { const defs = run.ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean); for (const u of U) hpBack(s, u.a, u.hp, u.maxHp, u.mp, u.maxMp, u.down); B.fin(s, defs, r.win, r.win ? C.waves.length : w, st.down, st.castle); stepWeekTail(s); return { segs: r.segs, wave: w, done: true, win: r.win }; }   // 끝나면 멈춰 둔 이 주의 나머지를 진행
    run.wave++;
    return { segs: r.segs, wave: w, done: false, win: true };
  }
  const mainPotPrice = () => (CB.C.potionPrice || [2])[0];
  function mainBuy(s, id, n) {   // 정비: 물약 사서 쥐여 주기 (금고에서). 한 사람 최대 3개
    const M = liveB(s).M, run = M.run; if (!run || !battleLive(s)) return false;
    const price = mainPotPrice(), have = run.pots[id] || 0, k = Math.max(-have, Math.min(n, 3 - have));
    if (!k) return false;
    if (k > 0 && s.gold < price * k) return false;
    s.gold -= price * k; s.month.prep = (s.month.prep || 0) - price * k; s.month.prepN = (s.month.prepN || 0) + k;
    run.pots[id] = have + k; run.bought += k; return true;
  }
  function mainLiveView(s) {   // 정비 창용: 지금 모험가 상태 · 다음 차례 적
    const B = liveB(s), M = B.M, C = B.C, run = M.run; if (!run) return null;
    if (C.lines) return raidLineView(s);   /* 109절 6: 정비 창 — 방어선별 */
    const U = mainUnits(s, run, C), next = C.waves[run.wave];
    return { raid: B.M === s.raid, title: C.title || null, wave: run.wave, total: C.waves.length, castle: run.castle, castleMax: C.castle, price: mainPotPrice(),
      units: U.map(u => ({ id: u.a.id, name: u.a.name, cls: u.a.cls, core: u.core, lv: u.a.lv, hp: Math.round(u.hp), maxHp: Math.round(u.maxHp), down: u.down, pots: u.pots })),
      next: next ? { name: next.name, n: next.n, boss: !!next.boss } : null };
  }
  function mainWeekly(s) {   // 주 진행: 귀환 뒤, 출발 전
    if (!COMBAT || s.grade > 0) return; const M = mainOf(s);
    if (M.state === 'none' && mainReady(s)) { M.state = 'offer'; M.offered = s.week; log(s, mainNeed(s).by === 'boss' ? '다섯 사람의 큰일을 모두 해낸 길드에 영주의 전갈이 왔습니다: 메인 퀘스트 「다리를 지켜라」. 리퀘스트 장에서 받을 수 있습니다.' : `리퀘스트를 ${MAIN_CFG.need}번 들어준 길드에 영주의 전갈이 왔습니다: 메인 퀘스트 「다리를 지켜라」. 리퀘스트 장에서 받을 수 있습니다.`, 'main'); /* 59절 끝-B [임시 글] */ }
    else if (M.state === 'cool' && s.week >= M.cool) { M.state = 'offer'; log(s, '메인 퀘스트 「다리를 지켜라」에 다시 도전할 수 있습니다.', 'main'); }
    else if (M.state === 'set' && s.week >= M.at) { if (api.live) mainStart(s); else mainRun(s); }
  }
  function mainView(s) {   // 화면용
    const M = mainOf(s), C = MAIN_CFG;
    return { grade: s.grade, need: C.need, doneN: reqDoneN(s), state: M.state, at: M.at, left: M.state === 'set' ? Math.max(0, M.at - s.week) : null, blocked: mainBlocked(s), cool: M.state === 'cool' ? Math.max(0, M.cool - s.week) : null, tries: M.tries, last: M.last || null, clear: M.clear,
      lead: C.lead, block: C.block, gold: C.gold, fame: C.fame, popLoss: Math.round(C.popLoss * 100), trustLoss: C.trustLoss, retry: C.retry,
      waves: C.waves.map(w => ({ name: w.name, n: w.n, boss: !!w.boss })), defenders: mainDefenders(s, true).length, total: aliveAdvs(s).length, acceptWhy: M.state === 'offer' && raidBlocked(s) ? '침공이 코앞이라 지금은 받을 수 없습니다' : null };   /* 107절 덧붙임(42-252): 끝 침공을 못 받는 까닭 — 규칙이 줌 [임시 글] */
  }
  // ---------- 107절 V7 작은 침공 (docs/book-v7/src/improve/03-invasion-prep.md · 결정 42-227 ~ 42-229) — 스위치 raid,on [임시 이름] · 0이면 아래의 어느 줄도 타지 않음 ----------
  //   끝 침공(s.main · MAIN_CFG)과 따로 된 상태 s.raid. 싸움의 셈(mainWaveFight · mainRest · mainFight · 화면의 차례와 정비 창)은 같은 것을 부르고 차례의 표(raidCfg)와 끝의 처리(raidFinish)만 다름
  const RC = s => Object.assign({}, (GD.balance || {}).raid || {}, s.cfg.raid || {});
  const RON = s => !!RC(s).on && !!COMBAT;
  const RAID_K = [   // [임시] 능력은 늑대(mon_04 · 우두머리 mon_05)를 빌리고 이름 · 그림 · 유리한 직업만 다름. fav = 기본 직업(주 능력) 번호 · sd · bsd = 화면의 그림(123절 · 42-343: 빌려 쓴 그림을 거두고 박쥐 · 망령의 그림으로)
    { name: '늑대 떼', foe: '늑대', boss: '우두머리 늑대', fav: [0] },
    { name: '박쥐 떼', foe: '박쥐', boss: '우두머리 박쥐', fav: [1], sd: 'bat', bsd: 'batboss' },
    { name: '망령', foe: '망령', boss: '우두머리 망령', fav: [2, 3], sd: 'wraith', bsd: 'wraithboss' }];
  const raidOf = s => (s.raid = s.raid || { k: 0, st: 'wait', at: null, base: null, nw: null, n: 0, scout: 0, prep: [], res: [], inv: [], odds: null });   // st: wait → notice → live → (다음 침공의 wait | done)
  const raidBlocked = s => { const R = s.raid; return !!(R && R.st === 'notice' && R.at - s.week <= (RC(s).block != null ? RC(s).block : 1)); };   // 침공 1주 전: 모든 출발 금지
  function raidCfg(s, k, n) { if (RTON(s)) return rtCfg(s, k, n);   /* 187절 */   // 그 침공의 표 — 끝 침공의 MAIN_CFG에서 차례 · 배율 · 유리한 직업만 바꿈 [임시 — 차례의 표]
    const R = raidOf(s), C = RC(s); k = k != null ? k : R.k; n = n != null ? n : R.n; const K = RAID_K[k] || RAID_K[0], sc = (C.scale || [1, 1, 1])[k] || 1, bh = C.bossHp != null ? C.bossHp : 5, ba = C.bossAtk != null ? C.bossAtk : 3;
    const W = [{ mon: 'mon_04', n: Math.max(1, n), hp: sc, atk: sc, name: K.foe }, { mon: 'mon_04', n: Math.max(1, Math.round(n * 1.5)), hp: sc, atk: sc, name: K.foe }, { mon: 'mon_05', n: 1, hp: sc * bh, atk: sc * ba, boss: true, name: K.boss }];
    if (K.sd) { W[0].sd = W[1].sd = K.sd; W[2].sd = K.bsd; }
    { const O = R.ops || {}, E = (key, d) => O[key] && O[key].done ? (opArr(s, key, d)[O[key].size] || 0) : 0, nest = E('opNest', [0.08, 0.15, 0.25]), van = E('opVan', [0.15, 0.3, 0.5]), weak = E('opWeak', [0.1, 0.2, 0.35]);   /* 110절 1: 해낸 작전만(걸어 두고 아직 안 돌아온 것은 넣지 않음) */
      if (nest || van) for (let i = 0; i < 2; i++) W[i].n = Math.max(1, Math.round(W[i].n * (1 - nest) * (i === 0 ? 1 - van : 1)));   // 둥지 불태우기: 모든 물결 · 선발대 치기: 첫 물결 — 반올림 · 한 마리 아래로는 줄지 않음
      if (weak) W[2].hp *= 1 - weak; }   // 약점 캐기: 우두머리의 체력
    const L = !!C.lines; if (L && k === 1) W[0].sky = W[1].sky = true;   /* 109절 2 [임시]: 박쥐 떼의 졸개는 하늘로 — 우두머리는 땅 */
    return Object.assign({}, MAIN_CFG, { waves: W, foeScale: 1, fav: K.fav, favor: C.favor != null ? C.favor : 1.5, title: `작은 침공 「${K.name}」`, kind: K }, L ? { lines: true, ghost: k === 2 ? (C.ghostPhys != null ? C.ghostPhys : 0.5) : null } : null);
  }
  const raidDefs = (s, all) => { const R = raidOf(s), sc = a => !!(a.train && a.train.k === 'scout');   // 싸우는 사람: 끝 침공의 mainDefenders와 같게 + 정찰 중은 빠짐
    return aliveAdvs(s).filter(a => all ? !(a.state === 'injured' && a.until > R.at) && !(sc(a) && a.train.until > R.at * BPW(s)) && !(a.state === 'train' && a.train && a.train.until > R.at * BPW(s)) && !raidAway(s, a) : (a.state !== 'quest' && a.state !== 'train' && !(a.state === 'injured' && s.week < a.until) && !sc(a))); };
  // 111-2 (결정 42-266): 침공의 박자까지 돌아오지 못할 출발 — 막지 않고 알림 · 대비도와 배치는 그 사람을 빼고 셈 · 봇은 보내지 않음 (raid,on만 · 끈 판은 그대로)
  //   돌아오는 때: 박자 원정은 backT · 새 의뢰(nw)는 기한(deadT · 아직 문을 나가지 않았으면 지금까지 미룬 만큼 더함) + 끝 장면(trip,endB) · 주 단위 원정은 back주의 첫 박자
  //   떠나기 전의 어림(가장 긴 쪽): 떠나는 박자 = 지금과 파티원이 모두 돌아오는 때 가운데 늦은 쪽 + 준비(adv,prepBeats) + 문을 나서기까지 가장 긴 박자(raid,lateWalk 36) → 기한(한 주 × 주) + 끝 장면을 다 씀 · 아직 문을 나서지 않은 원정도 lateWalk까지 미뤄진다고 봄
  const raidWatch = s => RON(s) && !!s.raid && (s.raid.st === 'notice' || s.raid.st === 'place') && s.raid.at != null;
  const raidDayT = s => s.raid.at * BPW(s);
  const tripEndB = s => TD(s) ? TV(s, 'endB', 0) : 0;
  function tripBackT(s, x) { if (x.nw) return x.endWait ? x.endWait.t : x.deadT + (x.goT === LEAVING ? Math.max(s.tick, x.startT + RLV(s, 'lateWalk', 16)) - x.startT : 0) + tripEndB(s); return x.backT != null ? x.backT : x.back * BPW(s); }
  function advBackT(s, a) {
    if (a.state === 'injured') return Math.max(s.tick, a.untilT != null ? a.untilT : a.until * BPW(s));
    if (a.state === 'train') return a.train ? a.train.until : s.tick;   /* 113절 가-6 */
    if (a.state !== 'quest') return s.tick; const x = s.active.find(y => !y.end && y.party.includes(a.id)); return x ? tripBackT(s, x) : s.tick; }
  const raidAway = (s, a) => raidWatch(s) && (a.state === 'quest' || a.state === 'train') && advBackT(s, a) > raidDayT(s);
  function raidLate(s, ids, wks, beats, sct) {   /* sct (166절): 정찰 · 작전 중인 사람의 돌아오는 때도 셈 — 큰일의 화면만 */   /* beats: 그 박자 수만큼 나가는 일(113절 수행) — 없으면 원정의 어림 */   // 지금 이 사람들을 보내면(모이면 떠남) 침공의 박자까지 돌아오지 못하는가 → 알림 글 [임시 글] · 아니면 null
    if (!raidWatch(s) || s.raid.st !== 'notice') return null; const P = (ids || []).map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive); if (!P.length) return null;
    const go = Math.max(s.tick, ...P.map(a => sct ? rsvBackPrep(s, a) : advBackT(s, a)));
    return (beats != null ? go + beats : go + (s.cfg.adv.prepBeats || 0) + RLV(s, 'lateWalk', 16) + nqDead(s) * (wks || 1) + tripEndB(s)) > raidDayT(s) ? '침공의 날까지 돌아오지 못합니다' : null;
  }
  const raidDefKey = s => raidDefs(s, true).map(a => a.id).join(',');
  function raidOddsBeat(s, R) {   // 112-5 (결정 42-269): 「세울 수 있는 사람」의 묶음이 바뀐 박자(떠남 · 돌아옴 · 다침 · 정찰)에도 대비도를 다시 셈 — 주가 바뀔 때는 raidWeekly가 셈
    const k = raidDefKey(s); if (R.dk == null) { R.dk = k; return; } if (R.dk === k) return; R.dk = k; R.odds = raidPredict(s); }
  function raidPredict(s, n) {   // 그 침공을 지금의 길드로 n번 모의한 승률 — 게임 난수(s.R)를 쓰지 않음 (mainPredict의 꼴)
    if (!COMBAT) return 0; if (RTON(s)) return rtPredict(s, n);   /* 187절 */ const defs = raidDefs(s, true); if (!defs.length) return 0; const C = raidCfg(s);
    let a = (((s.seed >>> 0) ^ 0x2A1D5EED) + s.week * 7919) >>> 0, win = 0;
    const R = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
    if (C.lines) { const P = raidPredLines(s, n, R); raidOf(s).pred = P; return P.win; }   /* 109절 4: 방어선의 싸움으로 모의 */
    for (let i = 0; i < (n || MAIN_CFG.autoTrials); i++) if (mainFight(s, defs, R, C).win) win++;
    return win / (n || MAIN_CFG.autoTrials);
  }
  function raidWeekly(s) {   // 주 진행: 끝 침공 다음
    if (!RON(s)) return; if (RTON(s)) rtOldTower(s);   /* 188절 가: 판 도중에 켜진 때 */ const R = raidOf(s), C = RC(s), cnt = C.count != null ? C.count : 3, lead = C.lead != null ? C.lead : 8;
    if (PLON(s)) { R.inv.push(planOf(s).n[2]); if (R.inv.length > 4) R.inv.shift(); }   // 지난 4주의 「조사」 칸 (정찰의 덤)
    if (R.st === 'done' || R.k >= cnt) return;
    if (R.st === 'wait') {
      const due = R.k === 0 ? s.week + 1 >= (C.first != null ? C.first : 16) - lead && aliveAdvs(s).length >= (C.need != null ? C.need : 5) : s.week >= R.at - lead;   // 첫 침공의 문턱: 등록 모험가 need명 — 모자라면 예고가 미뤄짐
      if (due) {
        R.st = 'notice'; R.nw = s.week; if (RLV(s, 'trapNeed', 0)) R.trapN = 0;   /* 126절 마: 예고마다 새로 셈 */ if (R.k === 0) { R.at = s.week + lead; R.base = R.at; }
        R.n = aliveAdvs(s).length; R.prep = []; R.seen = false; if (RTON(s)) rtNotice(s, R);   /* 187절 라: 네 방향의 어려움 · 우두머리를 시드로 */
        const inv = R.inv.length ? R.inv.reduce((t, v) => t + v, 0) / R.inv.length : 0; R.scout = PLON(s) && R.inv.length && inv >= (C.scoutFree != null ? C.scoutFree : 3) ? 1 : 0;   // [임시] 조사를 많이 편성한 길드는 단계 1에서
        log(s, `${R.at - s.week}주 뒤 마을에 몬스터가 몰려온다는 소문이 돕니다. ${RTON(s) ? '영주의 사자가 로비에서 기다립니다.' /* 204절 나 ③ */ : '무엇이 오는지는 아직 모릅니다.'}${R.scout ? ' (조사를 꾸준히 한 덕에 상대를 미리 압니다)' : ''}`, 'main');   // [임시 글]
      }
    }
    if (R.st !== 'notice') return;
    if (s.week >= R.at) {
      const M = s.main; if (M && (M.state === 'set' || M.state === 'live' || (M.last && M.last.week === s.week))) {   /* M-14: 봇의 길은 끝 침공이 이 박자에 이미 끝나 있음 — 같은 주에 싸웠으면 다음 주로 */ if (R.at !== s.week + 1) log(s, '다리를 지키는 싸움이 먼저입니다 — 작은 침공은 그 다음 주로 미뤄졌습니다.', 'main'); R.at = s.week + 1; R.odds = raidPredict(s); return; }   // [임시] 끝 침공과 겹칠 때
      if (RC(s).lines && api.live && (!raidPlacedN(s) || (RTON(s) && rtSeen(s)))) { const n = RTON(s) && rtSeen(s) ? rtPlaceTrim(s) : 0; R.st = 'place'; log(s, n ? '몬스터가 코앞입니다 — 세운 자리를 살펴보고 「시작」을 눌러 주세요.' : '몬스터가 코앞입니다 — 방어선에 모험가를 세워 주세요.', 'main'); return; }   /* 203절 다 (42-633 · K-103): 새 침공은 미리 세워 뒀어도 세우기 화면을 먼저 */   /* 109절 1: 안 세운 채 침공의 박자 — 시간이 서고 배치 화면 (42-229) [임시 글] */
      if (api.live) raidStart(s); else raidRun(s); return;
    }
    R.odds = raidPredict(s); R.dk = raidDefKey(s);   // 대비도 — 주가 바뀔 때 다시 셈 · 112-5: 그때의 사람 묶음
  }
  function raidStart(s) { if (RTON(s) && rtSeen(s)) { rtLiveOpen(s); return; }   /* 199절: 화면에서 봄 — 주의 나머지는 rtLiveEnd가 이음 */ if (RTON(s)) { const w = raidOf(s).st === 'place'; rtRaid(s); if (w) stepWeekTail(s); return; }   /* 187절: 싸움터의 화면은 다음 절 — 그 자리에서 끝까지 셈 */   // 화면에서 보는 침공 (끝 침공의 mainStart와 같은 꼴)
    if (RC(s).lines) { const R = raidOf(s); R.st = 'live'; R.run = raidLineRun(s, raidPlaceFor(s)); log(s, `${raidCfg(s).kind.name}가 숲에서 나타났습니다! 방어선 셋에 ${R.run.ids.length}명이 섭니다.`, 'main'); return; }   /* 109절 [임시 글] */
    const R = raidOf(s), defs = reqSorted(raidDefs(s));
    R.st = 'live'; R.run = { ids: defs.map(a => a.id), wave: 0, castle: 0, down: [], hp: {}, dn: {}, pots: {}, bought: 0, segs: null };
    log(s, `${raidCfg(s).kind.name}가 마을로 쳐들어옵니다! 모험가 ${defs.length}명이 다리를 지킵니다.`, 'main');   // [임시 글]
  }
  function raidRun(s) { if (RTON(s)) return rtRaid(s);   /* 187절 */   // 자동 처리(봇 · 재는 도구): 한 번에 끝까지
    if (RC(s).lines) { const R = raidOf(s); R.st = 'live'; R.run = raidLineRun(s, raidPlaceFor(s)); let g = 0; while (R.st === 'live' && g++ < 10) raidLineNext(s, true); return; }   /* 109절: 방어선 셋으로 한 번에 */
    const C = raidCfg(s), defs = raidDefs(s), r = mainFight(s, defs, s.R, C);
    if (r.U) for (const u of r.U) hpBack(s, u.a, u.hp, u.maxHp, u.mp, u.maxMp, u.down);
    raidFinish(s, defs, r.win, r.wave, r.down, r.castle);
  }
  function raidFinish(s, defs, win, wave, down, castle) {   // 107절 2: 완승 · 신승 · 피해
    const R = raidOf(s), C = RC(s), K = raidCfg(s), dead = battleHurt(s, defs, win, down, K, K.title);
    const kind = win ? (castle ? 'narrow' : 'full') : 'lose', res = { k: R.k, week: s.week, kind, name: K.kind.name, win, wave, castle, down: down.size, n: defs.length, gold: 0, fame: 0, pop: 0, dead };
    if (R.run && R.run.rt) { res.lines = R.run.sum; res.rt = R.run.rt; }   /* 187절 */ else if (R.run && R.run.lines) res.lines = raidLineSum(s, R.run);   /* 109절 4: 선마다 한 줄 · 방책 · 마을의 남은 내구 */
    if (kind === 'full') { res.gold = C.winGold != null ? C.winGold : 300; res.fame = C.winFame != null ? C.winFame : 3; }   /* 191절 다 (8-4 · 42-585): 신뢰 +2를 뺌 */
    else if (kind === 'narrow') res.gold = C.narrowGold != null ? C.narrowGold : 150;
    else { res.pop = Math.floor(s.pop * (C.popLoss != null ? C.popLoss : 0.05)); s.pop -= res.pop; }
    if (K.reward != null && K.reward !== 1) for (const k of ['gold', 'fame']) res[k] = Math.round(res[k] * K.reward);   /* 187절 라 (42-550): 어려움에 따라 왕궁의 금 · 명성 · 191절 다: 신뢰를 뺌 */
    if (res.gold) { s.gold += res.gold; s.month.reqIn = (s.month.reqIn || 0) + res.gold; (s.month.reqs = s.month.reqs || []).push({ n: K.title, g: res.gold }); }
    if (res.fame) s.fame = (s.fame || 0) + res.fame;
    if (K.rt) { const D = RT_DIR[K.dir]; log(s, kind === 'full' ? `${D}쪽을 완벽하게 막아 냈습니다! 완승 — 왕궁이 ${res.gold}G · 명성 +${res.fame}${/[013678]$/.test(res.fame) ? '을' : '를'} 내렸습니다.` : kind === 'narrow' ? `${D}쪽을 힘겹게 막아 냈습니다. 신승 — 왕궁이 ${res.gold}G를 내렸습니다.` : `${D}쪽을 막지 못했습니다. 마을이 피해를 입어 인구 −${res.pop}명.`, 'main'); }   /* 203절 라 ② ③ ④ (42-634) [임시 글] */
    else log(s, kind === 'full' ? `${J(K.kind.name, '을', '를')} 다리 앞에서 막아 냈습니다! 완승 — 왕궁이 ${res.gold}G · 명성 +${res.fame}${/[013678]$/.test(res.fame) ? '을' : '를'} 내렸습니다.` : kind === 'narrow' ? `영주의 성까지 밀렸지만 ${J(K.kind.name, '을', '를')} 막아 냈습니다. 신승 — 왕궁이 ${res.gold}G를 내렸습니다.` : `${J(K.kind.name, '을', '를')} 막지 못했습니다. 마을이 피해를 입어 인구 −${res.pop}명.`, 'main');   // [임시 글]
    for (const p of R.prep.filter(p => p.rsv)) raidRsvCancel(s, p.id, 'ban');   /* 163절: 남은 예약은 돌려줌(보통은 출발 금지에서 이미 취소) */
    for (const p of R.prep) { const a = s.advs.find(x => x.id === p.aid); if (a && a.train && a.train.k === 'scout') { delete a.train; lobReturn(s, a); } }
    if (ROPS(s)) res.ops = Object.keys(R.ops || {}).filter(k => R.ops[k].done).map(k => OPS[k].name);   /* 110절 3: 「잘된 것」의 재료 */
    for (const p of R.prep) { const a = s.advs.find(x => x.id === p.aid); if (a && a.train && a.train.k === 'scout') { delete a.train; lobReturn(s, a); } }
    if (K.rt) { log(s, rtLordLine(s), 'main'); delete R.rt; }   /* 187절 라: 막지 않은 세 방향 */
    delete R.run; R.result = res; R.res.push(res); R.k++; R.prep = []; R.scout = 0; R.odds = null; R.n = 0; if (R.ops) R.ops = {}; if (R.olog) R.olog = [];   /* 110절: 끈 판의 상태 모양은 그대로 */
    const cnt = C.count != null ? C.count : 3; if (R.k >= cnt) R.st = 'done'; else { R.st = 'wait'; R.at = R.base + R.k * (C.gap != null ? C.gap : 16); }   // 다시 도전 없음 — 다음 침공은 첫째의 날에서 gap주마다
  }
  const scoutP = (s, a, st) => { const C = RC(s); return Math.max(0.3, Math.min(0.95, (a.stats[2] + a.stats[1]) / ((C.scoutBase != null ? C.scoutBase : 20) + (C.scoutStep != null ? C.scoutStep : 10) * (st + 1)))); };   // 정찰: (지력 + 민첩) ÷ (20 + 10 × 올리려는 단계) · 30 ~ 95%
  function raidScoutWhy(s, aid) {   // 107절 3: 정찰을 낼 수 있는가 — null이면 됨 [임시 글]
    if (!RON(s)) return '침공이 꺼져 있습니다'; const R = raidOf(s), C = RC(s);
    if (R.st !== 'notice') return '침공 예고가 없습니다'; if (R.scout >= 3) return '더 캘 것이 없습니다';
    if (R.prep.length >= 2) return '침공 대비 의뢰는 동시에 2건까지입니다'; if (raidBlocked(s) || mainBlocked(s)) return '침공을 앞두고 있어 출발할 수 없습니다';
    if (aid == null) return null; const a = s.advs.find(x => x.id === aid);
    if (!a || !a.alive) return '갈 사람을 고르세요'; if (a.state === 'injured') return '다친 사람은 보낼 수 없습니다';
    if (a.train || a.state !== 'town' || a.sub === 'prep' || reqReserved(s, a)) return '지금 길드에 없거나 일이 잡힌 사람입니다';
    if (s.gold < (C.scoutCost != null ? C.scoutCost : 30)) return '금고가 모자랍니다';
    return null;
  }
  function raidScout(s, aid) {   // 마스터가 금고의 돈을 걸고 1명을 지명 — 그 사람은 한 주 자리에 없음(수행의 꼴)
    const why = raidScoutWhy(s, aid); if (why || aid == null) return { ok: false, why: why || '갈 사람을 고르세요' };
    const R = raidOf(s), C = RC(s), a = s.advs.find(x => x.id === aid), cost = C.scoutCost != null ? C.scoutCost : 30, until = s.tick + BPW(s);
    s.gold -= cost; s.month.gq = (s.month.gq || 0) - cost;
    a.train = { k: 'scout', until }; lobLeave(s, a); R.prep.push({ id: s.uidNext++, kind: 'scout', aid, until, p: scoutP(s, a, R.scout), cost });
    log(s, `${J(a.name, '을', '를')} 정찰에 보냈습니다. (한 주 · ${cost}G)`, 'main', { who: [a.name] });   // [임시 글]
    return { ok: true };
  }
  function raidBeat(s) {   // 박자마다: 정찰에서 돌아온 사람 (한 주 뒤 결과)
    const R = s.raid; if (R && R.st === 'notice' && RON(s)) raidOddsBeat(s, R);   /* 112-5 */
    if (!R || !R.prep || !R.prep.length) return;
    for (const p of R.prep.slice()) { if (p.rsv || s.tick + 1 < p.until) continue;   /* 163절: 예약은 rsvBeat가 */
      R.prep.splice(R.prep.indexOf(p), 1); const a = s.advs.find(x => x.id === p.aid); if (a && a.train && a.train.k === 'scout') delete a.train;
      if (!a || !a.alive) continue;
      if (p.kind === 'op') { raidOpBack(s, R, p, a); lobReturn(s, a); continue; }   /* 110절: 작전에서 돌아옴 */
      lobReturn(s, a); const P = scoutP(s, a, R.scout), ok = s.R() < P;
      if (ok) R.scout = Math.min(3, R.scout + 1);
      log(s, ok ? `${J(a.name, '이', '가')} 정찰에서 돌아왔습니다 — ${['', RTON(s) ? '첫째 · 둘째 무리를 알아냈습니다' /* 204절 나 ④ */ : '무엇이 오는지 알아냈습니다', RTON(s) ? '무리마다의 수와 특성을 알아냈습니다' /* 226절 라 (K-111) */ : '몇 마리씩 오는지 알아냈습니다', RTON(s) ? '셋째 무리와 우두머리를 보고 왔습니다' /* 205절 다 ③ */ : '우두머리를 보고 왔습니다'][R.scout]}.` : `${J(a.name, '이', '가')} 정찰에서 돌아왔지만 새로 알아낸 것이 없습니다.`, 'main', { who: [a.name] });   // [임시 글]
      (R.slog = R.slog || []).push({ w: s.week, aid: a.id, ok, p: Math.round(P * 100), to: R.scout }); }
  }
  // ---------- 110절 V7 4단계: 사전 작전 다섯 (docs/book-v7/src/improve/03-invasion-prep.md 4장 · 결정 42-227 · 42-260 · 42-263) — 스위치 raid,ops [임시 이름] ----------
  const OPS = { opVan: { name: '선발대 치기', stat: 0, fx: '첫째 무리의 적', unit: '−%' }, opNest: { name: '둥지 불태우기', stat: 1, fx: '모든 무리의 적', unit: '−%' }, opWeak: { name: '약점 캐기', stat: 2, fx: '우두머리의 체력', unit: '−%' }, opTrap: { name: '함정 깔기', stat: 4, fx: '1차에 닿은 적의 체력', unit: '−%' }, opBar: { name: '방책 세우기', stat: null, fx: '방책의 처음 내구', unit: '+' } };
  const OPS_K = ['opVan', 'opNest', 'opWeak', 'opTrap', 'opBar'];
  const ROPS = s => !!RC(s).ops && RON(s);
  const opArr = (s, key, d) => { const v = RC(s)[key]; return Array.isArray(v) ? v : d; };
  /* 214절 나 (42-675): 새 침공(rt)의 방책은 체력과 거기 물린 값을 rt,… 에서 따로 읽음(barHp · opBarAdd · opBarMax · barFix) — 옛 침공은 raid,… 그대로 */
  const barV = (s, k, d) => { const v = RTON(s) ? RTV(s)[k] : null; return typeof v === 'number' ? v : RLV(s, k, d); }, barAdds = s => { const v = RTON(s) ? RTV(s).opBarAdd : null; return Array.isArray(v) ? v : opArr(s, 'opBarAdd', [30, 60, 100]); };
  const barStart = s => { const R = s.raid, O = (R && R.ops) || {}, b = barMaxOf(s); return O.opBar && O.opBar.done ? Math.min(barV(s, 'opBarMax', 200) + ftVal(s, 'ft_bar'), b + (barAdds(s)[O.opBar.size] || 0)) : b; };   // 방책 세우기: 처음 내구 + (위 200)
  function raidOpP(s, key, size, a) {   // 성공 확률: 작게 90%(누가 가도) · 보통 = 맞는 능력 ÷ 25(30 ~ 95%) · 크게 = ÷ 40(15 ~ 90%)
    const B = opArr(s, 'opBase', [0, 25, 40]), st = a ? a.stats[OPS[key].stat] || 0 : 0;
    return size === 0 ? RLV(s, 'opSmallP', 0.9) : size === 1 ? Math.max(0.3, Math.min(0.95, st / (B[1] || 25))) : Math.max(0.15, Math.min(0.9, st / (B[2] || 40)));
  }
  /* 126절 마 (결정 42-351): 함정 깔기의 잠금 — raid,trapNeed N(기본 0 = 지금 그대로)이면 예고가 뜬 뒤 길드가 탐사 의뢰를 N번 해내야 낼 수 있음 · 0이면 세지도 않음(저장이 그대로) */
  function trapCount(s, q) { const need = RLV(s, 'trapNeed', 0); if (!need || !q || q.type !== 4) return; const R = s.raid; if (R && R.st === 'notice') R.trapN = (R.trapN || 0) + 1; }
  function raidOpWhy(s, key, size, aid) {   // 110절: 낼 수 있는가 — null이면 됨 [임시 글]
    if (!ROPS(s)) return '사전 작전이 꺼져 있습니다'; const R = raidOf(s), O = OPS[key]; if (!O) return '없는 작전입니다';
    if (R.st !== 'notice') return '침공 예고가 없습니다'; if (raidBlocked(s) || mainBlocked(s)) return '침공을 앞두고 있어 출발할 수 없습니다';
    if ((R.ops || {})[key] && R.ops[key].done) return '이미 해냈습니다';
    if (key === 'opWeak' && R.scout < 3) return '정찰 3단계 뒤';
    if (key === 'opTrap') { const need = RLV(s, 'trapNeed', 0); if (need && (R.trapN || 0) < need) return `탐사 의뢰 ${R.trapN || 0} / ${need}`; }   /* 126절 마 [임시 글] */
    if (R.at - s.week > RLV(s, 'opLead', 4)) return `침공 ${RLV(s, 'opLead', 4)}주 전부터`;
    if (!(size >= 0 && size < 3)) return '규모를 고르세요';
    if (key === 'opBar') { const need = opArr(s, 'opBarMat', [4, 8, 14])[size]; return (s.mats.mat_hunt_F || 0) < need ? `참나무 가지가 ${need}개 있어야 합니다` : null; }
    if (R.prep.some(p => p.kind === 'op' && p.key === key)) return '이미 나가 있습니다';
    if (R.prep.length >= 2) return '침공 대비 의뢰는 동시에 2건까지입니다';
    if (aid == null) return null; const a = s.advs.find(x => x.id === aid);
    if (!a || !a.alive) return '갈 사람을 고르세요'; if (a.state === 'injured') return '다친 사람은 보낼 수 없습니다';
    if (a.train || a.state !== 'town' || a.sub === 'prep' || reqReserved(s, a)) return '지금 길드에 없거나 일이 잡힌 사람입니다';
    if (s.gold < opArr(s, 'opCost', [40, 80, 140])[size]) return '금고가 모자랍니다';
    return null;
  }
  function raidOp(s, key, size, aid) {   // 마스터가 돈을 걸고 규모를 고르고 1명을 지명 — 한 주 자리에 없음(정찰과 같은 꼴) · 방책 세우기는 가지를 내면 그 자리에서
    const why = raidOpWhy(s, key, size, key === 'opBar' ? null : aid); if (why || (key !== 'opBar' && aid == null)) return { ok: false, why: why || '갈 사람을 고르세요' };
    const R = raidOf(s), O = OPS[key];
    if (key === 'opBar') { const need = opArr(s, 'opBarMat', [4, 8, 14])[size]; s.mats.mat_hunt_F -= need; (R.ops = R.ops || {}).opBar = { done: true, size }; (R.olog = R.olog || []).push({ key, size, ok: true, w: s.week });
      log(s, `참나무 가지 ${need}개로 다리에 방책을 세웠습니다. (처음 내구 +${barAdds(s)[size]})`, 'main'); R.odds = raidPredict(s); return { ok: true }; }   // [임시 글]
    const a = s.advs.find(x => x.id === aid), cost = opArr(s, 'opCost', [40, 80, 140])[size], until = s.tick + BPW(s), P = raidOpP(s, key, size, a);
    s.gold -= cost; s.month.gq = (s.month.gq || 0) - cost;
    a.train = { k: 'scout', until, op: key }; lobLeave(s, a); R.prep.push({ id: s.uidNext++, kind: 'op', key, size, aid, until, p: P, cost });
    log(s, `${J(a.name, '을', '를')} ${O.name}(${['작게', '보통', '크게'][size]})에 보냈습니다. (한 주 · ${cost}G)`, 'main', { who: [a.name] });   // [임시 글]
    return { ok: true };
  }
  function raidOpBack(s, R, p, a) {   // 돌아오는 박자에 되고 안 되고 · 크게를 못 해내면 다침(opHurt주)
    const ok = s.R() < p.p, O = OPS[p.key]; (R.olog = R.olog || []).push({ key: p.key, size: p.size, ok, w: s.week, aid: a.id });
    if (ok) { (R.ops = R.ops || {})[p.key] = { done: true, size: p.size }; R.odds = raidPredict(s); }
    else if (p.size === 2) { const wk = RLV(s, 'opHurt', 2); s.stats.injuries++; a.state = 'injured'; a.sub = 'idle'; a.until = s.week + wk; a.untilT = s.tick + wk * BPW(s); a.injuredAt = s.week; a.injuredFrom = O.name; }
    log(s, ok ? `${J(a.name, '이', '가')} ${O.name}을 해냈습니다.` : `${J(a.name, '이', '가')} ${O.name}에 실패했습니다.${p.size === 2 ? ` 다쳐서 ${RLV(s, 'opHurt', 2)}주 쉬어야 합니다.` : ''}`, 'main', { who: [a.name] });   // [임시 글]
  }

  // ---------- 163절 (결정 42-499 ~ 42-501 · 42-507 · 42-508): 예약 — 나가 있는 사람을 침공 대비 의뢰(정찰 · 작전) · 수행에 미리 걸어 둠 · V7 판만(trainV7) ----------
  //   값은 걸 때 냄 · 돌아오면(길드에 서면) 다른 의뢰를 받지 않고 바로 떠남 · 대비 의뢰의 예약은 동시 2건의 하나 · 수행의 예약은 사람마다 하나
  //   저절로 취소(돈을 돌려줌 · 알림 · 기록): ⓐ 출발 금지(침공 1주 전) ⓑ 다쳐서 돌아옴 ⓒ 죽음 · 떠남 ⓓ 수행: 돌아왔을 때 이미 높이 · 봇은 쓰지 않음
  const RSV = s => TV7(s), RSVP = s => TV7(s) && ROPS(s);
  const rsvFree = (s, a) => a.alive && a.state === 'town' && !a.train && a.sub !== 'prep' && !reqReserved0(s, a) && !(s.dg && s.dg.plan && s.dg.plan.party.includes(a.id)) && !bossPlanOf(s, a) && !reqOf(s).open.some(r => r.state === 'active' && r.party.includes(a.id));
  const rsvPrepOf = (s, a) => s.raid && s.raid.prep ? s.raid.prep.find(p => p.rsv && p.aid === a.id) : null;
  const rsvHas = (s, a) => !!(a.trsv || rsvPrepOf(s, a));
  /* 170절 (결정 42-518 · 42-520 · 42-521 · K-64): 한 사람의 예약은 하나 — 예약 = 큰일의 고른 사람(B.plan) · 리퀘스트의 파티(「보내기」 앞뒤 모두) · 정찰 · 작전의 예약(R.prep의 rsv) · 수행의 예약(a.trsv).
     지금 나가 있는 일은 예약이 아님(떠난 리퀘스트 active도) · own = 「보내기」를 누른 리퀘스트를 의뢰한 본인(빠질 수 없음 · 172절 나: 「보내기」 전의 본인은 예약으로 세지 않음) · 던전은 다섯 곳이 아니라 바꾸지 못함(V7은 던전이 꺼짐) */
  function rsvAll(s, a, exReq) {
    const L = [], R = s.raid; for (const p of (R && R.prep) || []) if (p.rsv && p.aid === a.id) L.push({ kind: 'prep', k: p.kind === 'op' ? '작전' : '정찰', nm: p.kind === 'op' ? OPS[p.key].name : '정찰', key: p.key || null, id: p.id, cost: p.cost || 0 });
    if (a.trsv) { const T = TRAIN_BY[a.trsv.k]; L.push({ kind: 'train', k: '수행', nm: T ? trainNm(s, T, a.trsv.lv) : '수행', cost: a.trsv.cost || 0 }); }
    for (const g in (s.boss || {})) { const B = s.boss[g]; if ((B.state === 'wait' || B.state === 'prep') && (B.plan || []).includes(a.id)) L.push({ kind: 'boss', k: '보스', nm: B.name || (B.q && B.q.name) || '보스', g, cost: 0 }); }
    if (s.dg && s.dg.plan && s.dg.plan.party.includes(a.id)) L.push({ kind: 'dg', k: '던전', nm: '던전', own: true, cost: 0 });
    if (s.req) for (const r of s.req.open) if (r.id !== exReq && (r.state === 'queued' || (r.state === 'open' && TV7(s) && r.who !== a.id)) && r.party.includes(a.id)) L.push({ kind: 'req', k: '리퀘스트', nm: reqName(s, r), id: r.id, own: r.who === a.id, cost: 0 });
    return L; }
  const rsvLabel = (s, a, exReq) => { const L = rsvAll(s, a, exReq); return L.find(x => x.own) || L[0] || null; };   // 이미 걸린 다른 일 — 「예약됨: 보스」의 글 · 마우스를 올리면 그 일의 이름
  const rsvBackG = (s, a, exReq) => rsvAll(s, a, exReq).reduce((n, x) => n + x.cost, 0);   // 바꾸면 돌려받을 돈
  const RO = w => { const c = w.charCodeAt(w.length - 1) - 0xAC00, b = c >= 0 && c <= 11171 ? c % 28 : 0; return w + (b === 0 || b === 8 ? '로' : '으로'); };
  function rsvLeave(s, a, exReq, to) {   /* to = 새 예약의 이름(「정찰」 · 「수행」 · 「이 일」) — 알림 · 기록의 글 */   // 앞 예약에서 빠짐 — 정찰 · 작전 · 수행은 낸 값을 돌려받고(지금의 취소 규칙) · 파티는 남은 사람으로 그대로 기다림(42-520)
    const out = { back: 0, notes: [], k: null };
    for (const x of rsvAll(s, a, exReq)) { if (x.own) continue; out.k = out.k || x.k;
      if (x.kind === 'prep') { const R = s.raid; R.prep.splice(R.prep.findIndex(p => p.id === x.id), 1); s.gold += x.cost; s.month.gq = (s.month.gq || 0) + x.cost; out.back += x.cost; }
      else if (x.kind === 'train') { delete a.trsv; s.gold += x.cost; s.month.train = (s.month.train || 0) + x.cost; if (s.stats.train) s.stats.train.gold -= x.cost; out.back += x.cost; }
      else { const text = `「${x.nm}」의 파티에서 ${J(a.name, '이', '가')} 빠졌습니다`; out.notes.push(text);   // [임시 글]
        if (x.kind === 'boss') { const B = s.boss[x.g]; B.plan = B.plan.filter(id => id !== a.id);
          if (B.state === 'prep') { s.pend = (s.pend || []).filter(p => p.q !== B.q); for (const id of B.plan.concat([a.id])) { const z = s.advs.find(y => y.id === id); if (z && z.sub === 'prep') z.sub = 'idle'; } B.state = 'wait'; }   // 준비 중이었으면 남은 사람으로 다시 모임
          log(s, text, 'req', { who: [a.name] }); if (!B.plan.length) { B.state = 'open'; B.plan = null; } }   // 한 명도 남지 않으면 「보내기」 전으로 [출발값]
        else { const r = s.req.open.find(y => y.id === x.id); r.party = r.party.filter(id => id !== a.id); log(s, text, 'req', { who: [a.name] });
          if (r.state === 'queued') { const why = reqSendWhy(s, r); if (why) { r.state = 'open'; delete r.auto; const w = `「${reqName(s, r)}」 지명 파티가 출발하지 못했습니다. (${why})`; out.notes.push(w); log(s, w, 'sys'); } } } } }   // 조건을 못 채우면 지금 규칙대로 「보내기」 전으로
    if (out.k) { out.swap = `${a.name}의 ${out.k} 예약을 ${RO(to || '이 일')} 바꿨습니다${out.back ? ` · ${out.back}G를 돌려받았습니다` : ''}`; log(s, out.swap, 'main', { who: [a.name] }); }   // [임시 글]
    return out; }
  const rsvAwayTxt = (s, a) => a.state === 'injured' ? '부상 중' : a.train ? (a.train.k === 'scout' ? (a.train.op ? '작전 중' : '정찰 중') : '수행 중') : '원정 중';   /* 163절 다: 「의뢰 중」 → 「원정 중」 */
  function rsvBackT(s, a) { if (a.train && a.train.k === 'scout') return a.train.until; return advBackT(s, a); }   // 가장 늦게 돌아올 때(원정은 기한까지의 어림)
  /* 177절 다 (K-76): 떠날 준비 중인 사람은 맡은 의뢰를 다녀온 뒤에 옴 — 떠나는 박자 + 문을 나서기까지 + 기한 + 끝 장면(raidLate의 어림과 같은 셈) */
  function rsvBackPrep(s, a) { const p = TV7(s) && a.state === 'town' && !a.train && a.sub === 'prep' ? (s.pend || []).find(x => x.ids.includes(a.id)) : null;
    return p ? Math.max(s.tick, p.t) + RLV(s, 'lateWalk', 16) + nqDead(s) * (p.q.weeks || 1) + tripEndB(s) : rsvBackT(s, a); }
  /* 190절 가 (1호-21 ㉢ · 결정 42-584 · K-84): 예약의 판정은 기한이 아니라 게임의 어림(nqEst)으로 — 준비 중 · 아직 문을 나서지 않음 = 어림 + rsvPrep(20 · 문까지 걷는 때가 든 값) · 원정 중 = 남은 어림 + rsvTrip(10) · 기한으로 센 때보다 늦게는 보지 않음
     늦으면 침공 1주 전에 저절로 취소되고 돈을 모두 돌려받음(rsvBeat ⓐ · 181절 가-3) · 큰일의 알림(raidLate)과 배치(raidAway)는 기한 그대로 */
  function rsvEstT(s, a) {   // 어림으로 센 돌아오는 때 — 어림이 아닌 사람(길드 · 부상 · 수행 · 정찰 · 끝 장면 · 옛 원정)은 null
    if (!TV7(s) || a.train || !a.alive) return null; const E = (q, P, mv) => stepsToBeats(s, nqEst(s, q, P, mv).beats), al = ids => ids.map(id => s.advs.find(z => z.id === id)).filter(z => z && z.alive);
    if (a.state === 'town' && a.sub === 'prep') { const p = (s.pend || []).find(x => x.ids.includes(a.id)); return p && p.q.nw ? Math.max(s.tick, p.t) + E(p.q, al(p.ids)) + RLV(s, 'rsvPrep', 20) : null; }
    if (a.state !== 'quest') return null; const x = s.active.find(y => !y.end && y.party.includes(a.id)); if (!x || !x.nw || x.endWait) return null; const P = al(x.party).filter(z => !(x.down && x.down[z.id]));
    return P.length ? s.tick + E(x.q, P, x.cs ? 0 : (x.mv || 0)) + (x.goT === LEAVING ? RLV(s, 'rsvPrep', 20) : RLV(s, 'rsvTrip', 10)) : null; }
  function rsvBackEst(s, a) { const t = rsvEstT(s, a), d = rsvBackPrep(s, a); return t == null ? d : Math.min(d, t); }
  function prepCand(s, a) {   // 대비 의뢰의 사람 목록 한 줄의 꼴: now 지금 바로 · rsv 예약 · taken 예약됨 · no 못 감
    const L = rsvLabel(s, a); if (L && L.own) return { mode: 'taken', txt: `예약됨: ${L.k}`, tip: L.nm };
    if (L) { const u = prepCand0(s, a); return u.mode === 'no' ? u : { mode: 'chg', txt: `예약됨: ${L.k} — 변경`, tip: L.nm, L, hurt: u.hurt }; }   /* 170절 나: 바꿀 수 있음 · 「못 감」은 그대로 못 고름 */
    return prepCand0(s, a); }
  function prepCand0(s, a) {
    if (a.state === 'town' && !a.train && a.sub !== 'prep' && !reqOf(s).open.some(r => r.state === 'active' && r.party.includes(a.id))) return { mode: 'now' };
    const day = raidDayT(s), W = BPW(s);
    if (a.state === 'injured') { const h = Math.max(s.tick, a.untilT != null ? a.untilT : a.until * W); return h + W > day ? { mode: 'no', txt: `못 감 · 부상 ${Math.max(1, Math.ceil((h - s.tick) / W))}주`, w: 1 } : { mode: 'rsv', hurt: 1 }; }
    return rsvBackEst(s, a) + W > day ? { mode: 'no', txt: '못 감 · 침공과 겹침', w: 1 } : { mode: 'rsv' }; }   /* 183절 다 (K-81): 준비 중인 사람은 맡은 의뢰를 다녀오는 시간까지 — 수행의 예약(181절)과 같은 셈 · 190절: 기한 → 어림 */
  function raidRsvWhy(s, kind, key, size, aid, sw) {   /* sw (170절): 앞 예약에서 빠진 뒤로 봄(바꾸기) */   // 예약을 걸 수 있는가 — null이면 됨 [임시 글]
    if (!RSVP(s)) return '예약을 쓰지 않는 판입니다'; const R = raidOf(s);
    if (R.st !== 'notice') return '침공 예고가 없습니다'; if (raidBlocked(s) || mainBlocked(s)) return '침공을 앞두고 있어 출발할 수 없습니다';
    if (R.prep.filter(p => !(sw && p.rsv && p.aid === aid)).length >= 2) return '침공 대비 의뢰는 동시에 2건까지입니다';
    if (kind === 'scout') { if (R.scout >= 3) return '더 캘 것이 없습니다'; if (R.prep.some(p => p.kind === 'scout')) return '이미 나가 있습니다'; }
    else { const w = raidOpWhy(s, key, size, null); if (w && !/2건까지/.test(w)) return w; }
    const a = s.advs.find(x => x.id === aid); if (!a || !a.alive) return '갈 사람을 고르세요';
    const c = prepCand(s, a); if (sw ? c.mode !== 'chg' : c.mode !== 'rsv') return c.mode === 'now' ? '지금 바로 보낼 수 있습니다' : c.txt;
    const cost = kind === 'scout' ? (RC(s).scoutCost != null ? RC(s).scoutCost : 30) : opArr(s, 'opCost', [40, 80, 140])[size]; if (s.gold + (sw ? rsvBackG(s, a) : 0) < cost) return '금고가 모자랍니다';
    return null; }
  function raidSwap(s, kind, key, size, aid) {   /* 170절: 「바꾸기 nG」 — 앞 예약에서 빠지고(돈을 돌려받고) 새 예약의 값을 냄 · 길드에 있는 사람도 예약으로 두고 다음 박자에 떠남(rsvBeat) */
    const why = raidRsvWhy(s, kind, key, size, aid, true); if (why) return { ok: false, why };
    const a = s.advs.find(x => x.id === aid), out = rsvLeave(s, a, null, kind === 'op' ? OPS[key].name : '정찰'), o = raidReserve(s, kind, key, size, aid, true); return Object.assign(out, o); }
  function raidReserve(s, kind, key, size, aid, force) {
    const why = force ? null : raidRsvWhy(s, kind, key, size, aid); if (why) return { ok: false, why };
    const R = raidOf(s), a = s.advs.find(x => x.id === aid), cost = kind === 'scout' ? (RC(s).scoutCost != null ? RC(s).scoutCost : 30) : opArr(s, 'opCost', [40, 80, 140])[size];
    const P = kind === 'scout' ? scoutP(s, a, R.scout) : raidOpP(s, key, size, a), nm = kind === 'scout' ? '정찰' : OPS[key].name;
    s.gold -= cost; s.month.gq = (s.month.gq || 0) - cost;
    R.prep.push(Object.assign({ id: s.uidNext++, kind, aid, rsv: 1, p: P, cost, hurt0: a.state === 'injured' ? 1 : 0, w: s.week }, kind === 'op' ? { key, size } : {}));
    log(s, `${a.name}의 ${nm}${J(nm, '을', '를').slice(nm.length)} 예약했습니다. 돌아오면 떠납니다. (${cost}G)`, 'main', { who: [a.name] });   // [임시 글]
    return { ok: true, p: Math.round(P * 100) }; }
  function rsvNote(s, text) { const N = s.rsvNote = s.rsvNote || []; N.push({ t: text, w: s.week }); if (N.length > 20) N.shift(); }
  function raidRsvCancel(s, id, auto) {   // 「예약 취소」(auto 없음) · 저절로 취소(auto = ⓐ ~ ⓓ의 까닭)
    const R = s.raid; if (!R || !R.prep) return { ok: false, why: '예약이 없습니다' }; const p = R.prep.find(x => x.id === id && x.rsv); if (!p) return { ok: false, why: '예약이 없습니다' };
    R.prep.splice(R.prep.indexOf(p), 1); s.gold += p.cost; s.month.gq = (s.month.gq || 0) + p.cost;
    const a = s.advs.find(x => x.id === p.aid), nm = p.kind === 'op' ? OPS[p.key].name : '정찰', who = a ? a.name : '모험가';
    const text = auto ? `${who}의 ${nm} 예약이 취소되었습니다 · ${p.cost}G를 돌려받았습니다` : `${who}의 ${nm} 예약을 취소했습니다 · ${p.cost}G를 돌려받았습니다`;   // [임시 글]
    log(s, text, 'main', Object.assign({ who: [who] }, auto ? { rsvWhy: auto } : {})); if (auto) rsvNote(s, text);
    return { ok: true, cost: p.cost }; }
  function trainRsvWhy(s, aid, k, sw) {   // 수행의 예약 — null이면 됨
    if (!RSV(s)) return 'off'; const C = TC(s), T = TRAIN_BY[k], a = s.advs.find(x => x.id === aid); if (!C.on || !T) return 'off';
    if (!a || !a.alive) return 'away'; { const X = rsvLabel(s, a); if (sw ? !X || X.own || a.trsv : X) return 'taken'; }
    if (a.state === 'injured') return 'hurt'; if (!sw && rsvFree(s, a)) return 'free'; if (sw && a.train && a.train.k === k) return 'busy';
    if (trainLate(s, Math.max(s.tick, rsvBackEst(s, a)))) return 'raid';   /* 181절 가-2: 돌아오는 때 + 수행 한 주 · 190절: 기한 → 어림(대비 의뢰와 같은 셈) */
    const lv = trainLvOf(s, k); if (a.stats[T.stat] >= C.cap[lv - 1]) return 'cap'; if (s.gold + (sw ? rsvBackG(s, a) : 0) < C.price[lv - 1]) return 'gold';
    return null; }
  function trainSwap(s, aid, k) {   /* 170절 */
    const why = trainRsvWhy(s, aid, k, true); if (why) return { ok: false, why };
    const a = s.advs.find(x => x.id === aid), out = rsvLeave(s, a, null, '수행'), o = trainReserve(s, aid, k, true); return Object.assign(out, o); }
  function trainReserve(s, aid, k, force) {
    const why = force ? null : trainRsvWhy(s, aid, k); if (why) return { ok: false, why };
    const C = TC(s), T = TRAIN_BY[k], a = s.advs.find(x => x.id === aid), lv = trainLvOf(s, k), pr = C.price[lv - 1];
    s.gold -= pr; s.month.train = (s.month.train || 0) - pr; a.trsv = { k, cost: pr, lv, w: s.week };
    log(s, `${a.name}의 ${J(trainNm(s, T, lv), '을', '를')} 예약했습니다. 돌아오면 시작합니다. (${pr}G)`, 'grow', { who: [a.name] });   // [임시 글]
    const st = s.stats.train = s.stats.train || { n: 0, gold: 0, by: {} }; st.gold += pr;
    return { ok: true, price: pr }; }
  function trainRsvCancel(s, aid, auto) {
    const a = s.advs.find(x => x.id === aid); if (!a || !a.trsv) return { ok: false, why: '예약이 없습니다' };
    const r = a.trsv; delete a.trsv; s.gold += r.cost; s.month.train = (s.month.train || 0) + r.cost; if (s.stats.train) s.stats.train.gold -= r.cost;
    const text = auto ? `${a.name}의 수행 예약이 취소되었습니다 · ${r.cost}G를 돌려받았습니다` : `${a.name}의 수행 예약을 취소했습니다 · ${r.cost}G를 돌려받았습니다`;   // [임시 글]
    log(s, text, 'grow', Object.assign({ who: [a.name] }, auto ? { rsvWhy: auto } : {})); if (auto) rsvNote(s, text);
    return { ok: true, cost: r.cost }; }
  function rsvBeat(s) {   // 박자마다 — 예약이 있을 때만 무엇을 함(없으면 상태를 건드리지 않음)
    const R = s.raid;
    if (R && R.prep && R.prep.some(p => p.rsv)) for (const p of R.prep.filter(p => p.rsv)) { const a = s.advs.find(x => x.id === p.aid);
      if (!a || !a.alive) { raidRsvCancel(s, p.id, 'gone'); continue; }   // ⓒ
      if (R.st !== 'notice' || raidBlocked(s) || mainBlocked(s)) { raidRsvCancel(s, p.id, 'ban'); continue; }   // ⓐ
      if (a.state === 'injured' && !p.hurt0) { raidRsvCancel(s, p.id, 'hurt'); continue; }   // ⓑ
      if (a.state !== 'injured') p.hurt0 = 0;
      if (!rsvFree(s, a)) continue;
      const until = s.tick + BPW(s); delete p.rsv; delete p.hurt0; delete p.w; p.until = until;
      if (p.kind === 'scout') { p.p = scoutP(s, a, R.scout); a.train = { k: 'scout', until }; log(s, `${J(a.name, '이', '가')} 돌아와 바로 정찰을 떠났습니다. (가망 ${Math.round(p.p * 100)}%)`, 'main', { who: [a.name] }); }   // [임시 글] · 가망은 떠날 때 다시 셈
      else { p.p = raidOpP(s, p.key, p.size, a); a.train = { k: 'scout', until, op: p.key }; log(s, `${J(a.name, '이', '가')} 돌아와 바로 ${OPS[p.key].name}(${['작게', '보통', '크게'][p.size]})${J(OPS[p.key].name, '을', '를').slice(OPS[p.key].name.length)} 떠났습니다. (가망 ${Math.round(p.p * 100)}%)`, 'main', { who: [a.name] }); }
      lobLeave(s, a); }
    for (const a of s.advs) { if (!a.trsv) continue;
      if (!a.alive) { trainRsvCancel(s, a.id, 'gone'); continue; }   // ⓒ
      if (a.state === 'injured') { trainRsvCancel(s, a.id, 'hurt'); continue; }   // ⓑ
      if (trainLate(s, s.tick)) { trainRsvCancel(s, a.id, 'raid'); continue; }   /* 181절 가-3: 지금 돌아와 시작해도 침공을 넘음 → 취소(정찰 · 작전의 ⓐ와 같은 법) */
      if (!rsvFree(s, a)) continue;
      const C = TC(s), T = TRAIN_BY[a.trsv.k], lv = trainLvOf(s, T.k); if (a.stats[T.stat] >= C.cap[lv - 1]) { trainRsvCancel(s, a.id, 'cap'); continue; }   // ⓓ
      const r = a.trsv; delete a.trsv; a.train = { k: T.k, lv, until: s.tick + (C.beats || BPW(s)), paid: r.cost };   // 걸 때와 단계가 달라졌으면 효과 · 높이는 시작할 때의 단계 · 값은 낸 그대로
      if (F2ON(s)) { a.state = 'train'; a.sub = 'idle'; a.until = s.week + 1; lobLeave(s, a); }
      log(s, `${J(a.name, '이', '가')} 돌아와 바로 ${J(trainNm(s, T, lv), '을', '를')} 시작했습니다. (${lv}단계 · ${STATS[T.stat]} +${C.gain[lv - 1]})`, 'grow', { who: [a.name] }); }   // [임시 글]
  }
  function raidOpView(s, key, size) {   // 화면의 재료: 작전마다 · 규모마다 값 · 효과 · 사람마다 성공 확률과 까닭
    if (!ROPS(s)) return null; const R = raidOf(s), cost = opArr(s, 'opCost', [40, 80, 140]);
    const fxOf = (k, z) => k === 'opBar' ? barAdds(s)[z] : Math.round((opArr(s, k, { opVan: [0.15, 0.3, 0.5], opNest: [0.08, 0.15, 0.25], opWeak: [0.1, 0.2, 0.35], opTrap: [0.05, 0.1, 0.18] }[k])[z] || 0) * 100);
    const list = OPS_K.map(k => ({ key: k, name: OPS[k].name, stat: OPS[k].stat != null ? STATS[OPS[k].stat] : null, fx: OPS[k].fx, unit: OPS[k].unit, why: raidOpWhy(s, k, 0, null), done: !!(R.ops || {})[k] && R.ops[k].done, sizes: [0, 1, 2].map(z => ({ z, cost: k === 'opBar' ? 0 : cost[z], mat: k === 'opBar' ? opArr(s, 'opBarMat', [4, 8, 14])[z] : 0, fx: fxOf(k, z), why: raidOpWhy(s, k, z, null) })) }));
    const out = { list, mats: s.mats.mat_hunt_F || 0, hurt: RLV(s, 'opHurt', 2),
      prep: R.prep.filter(p => p.kind === 'op').map(p => ({ key: p.key, name: OPS[p.key].name, size: p.size, who: (s.advs.find(a => a.id === p.aid) || {}).name, rsv: p.rsv ? p.id : null, aid: p.aid, cost: p.cost, back: p.rsv ? null : Math.max(0, Math.ceil((p.until - s.tick) / BPW(s))), p: Math.round(p.p * 100), fx: fxOf(p.key, p.size) })),
      log: (R.olog || []).map(o => ({ name: OPS[o.key].name, size: o.size, ok: o.ok, fx: fxOf(o.key, o.size), unit: OPS[o.key].unit, what: OPS[o.key].fx })) };
    if (key && OPS[key] && key !== 'opBar') out.roster = aliveAdvs(s).map(a => ({ id: a.id, name: a.name, cls: a.cls, lv: a.lv, st: Math.round(a.stats[OPS[key].stat]), p: Math.round(raidOpP(s, key, size || 0, a) * 100), why: raidOpWhy(s, key, size || 0, a.id) })).sort((x, y) => y.p - x.p);
    return out;
  }
  // ---------- 109절 V7 3단계: 방어선 셋 (docs/book-v7/src/improve/04-invasion-defense.md · 결정 42-229 ~ 42-233 · 42-258) — 스위치 raid,lines [임시 이름] ----------
  const LINE_NAME = ['1차 숲 어귀', '2차 다리', '3차 마을 어귀'];
  const RLV = (s, k, d) => { const v = RC(s)[k]; return v != null ? v : d; };
  // 117절 가: 방어 건물 셋(fort,on 1 · raid,lines 판만 · ?v7=1의 새 게임이 켬) — 0이면 s.fort를 만들지 않고 값도 그대로
  const FTC = s => Object.assign({}, (GD.balance || {}).fort || {}, s.cfg.fort || {}), FTON = s => !!(FTC(s).on && RON(s) && RC(s).lines);
  const FT_IDS = ['ft_tower', 'ft_bar', 'ft_wall'], FT_NAME = { ft_tower: '망루', ft_bar: '돌 방책', ft_wall: '마을 방벽' }, FT_LINE = { ft_tower: 0, ft_bar: 1, ft_wall: 2 }, FT_KEY = { ft_tower: 'tower', ft_bar: 'bar', ft_wall: 'wall' };   // [임시 이름]
  const FT_DEF = { tower: [0.1, 0.2, 0.3], bar: [50, 100, 150], wall: [30, 60, 100], cost: [150, 300, 600] };
  // 119절: 비행 타입(sky2,on 1 · raid,lines 판 · ?v7=1도 켜지 않음) — 근접(전사 · 도적)의 일반 공격은 하늘 적에게 sky2,melee의 몫만
  const SK2Y = s => Object.assign({}, (GD.balance || {}).sky2 || {}, s.cfg.sky2 || {}), SKY2ON = s => !!(SK2Y(s).on && RON(s) && RC(s).lines);
  function sky2Reach(s, a) {   // 배치 화면의 표시: ok 닿음 · skill 스킬로만 · half 일반은 몫만 · none 닿지 않음(공격 스킬이 없는 전사 · 도적)
    if (a.core !== 0 && a.core !== 4) return 'ok'; if ((SK2Y(s).melee || 0) > 0) return 'half';
    const atk = Array.isArray(a.sk2) && SK2ON(s) ? a.sk2.some(k => SK2D[k.id] && (SK2D[k.id].t === 'S' || SK2D[k.id].t === 'A')) : true;   // 스킬 스물이 꺼진 판은 직업 스킬(더블 스윙 · 급소 찌르기)이 늘 있음
    return atk || (a.skills || []).some(k => k && k.id === 'pierce') ? 'skill' : 'none';
  }
  const ftArr = (s, k) => { const v = FTC(s)[k]; return Array.isArray(v) ? v : v != null ? [v] : FT_DEF[k]; };
  const ftLv = (s, id) => FTON(s) ? ((s.fort || {})[id] || 0) : 0;
  const ftVal = (s, id, lv) => { const L = lv != null ? lv : ftLv(s, id), U = id === 'ft_bar' && RTON(s) ? RTV(s).barUp : null; return L > 0 ? ((Array.isArray(U) ? U : ftArr(s, FT_KEY[id]))[L - 1] || 0) : 0; };   // 망루 = 피해 배율의 덧 · 방책 · 방벽 = 내구의 덧
  const barMaxOf = s => barV(s, 'barHp', 100) + ftVal(s, 'ft_bar'), townMaxOf = s => RLV(s, 'townHp', 100) + ftVal(s, 'ft_wall');
  function ftWhy(s, id) {   // 사지 못하는 까닭 한 줄 (null이면 삼)
    if (!FTON(s) || !FT_NAME[id]) return '지금은 지을 수 없습니다'; if (id === 'ft_tower' && RTON(s)) return '망루는 건설 자리에 짓습니다';   /* 187절 마 [임시 글] */ const R = s.raid, lv = ftLv(s, id);
    if (R && (R.st === 'place' || R.st === 'live')) return '방어전 중에는 지을 수 없습니다';
    if (lv >= 3) return '더 올릴 수 없습니다'; const c = ftArr(s, 'cost')[lv]; if (s.gold < c) return `${Math.ceil(c - s.gold)}G 모자랍니다`; return null;
  }
  function ftBuy(s, id) {   // 짓기 · 올리기: 금고에서 값 — 조건 없음
    const why = ftWhy(s, id); if (why) return { ok: false, why }; const lv = ftLv(s, id), c = ftArr(s, 'cost')[lv], F = s.fort = s.fort || {};
    s.gold -= c; s.month.build = (s.month.build || 0) - c; (s.month.builds = s.month.builds || []).push({ f: `${FT_NAME[id]} Lv ${lv + 1}`, c }); F[id] = lv + 1;
    log(s, lv === 0 ? `${['숲 어귀에', RTON(s) ? '길목에' /* 204절 나 ⑤ */ : '다리 앞에', '마을 어귀에'][FT_LINE[id]]} ${FT_NAME[id]}${J(FT_NAME[id], '을', '를').slice(FT_NAME[id].length)} 세웠습니다. (${c}G)` : `${FT_NAME[id]}${J(FT_NAME[id], '을', '를').slice(FT_NAME[id].length)} Lv ${lv + 1}${lv + 1 === 3 ? '으로' : '로'} 올렸습니다. (${c}G)`, 'build');   // [임시 글]
    if (s.raid && s.raid.st === 'notice') s.raid.odds = raidPredict(s); return { ok: true, lv: lv + 1, cost: c };
  }
  const ftFx = (s, id, lv) => { const v = ftVal(s, id, lv); return lv <= 0 ? '없음' : id === 'ft_tower' ? `1차 선의 아군이 주는 피해 +${Math.round(v * 100)}%` : id === 'ft_bar' ? `방책의 처음 내구 +${v} (${barV(s, 'barHp', 100) + v})` : `마을의 내구 +${v} (${RLV(s, 'townHp', 100) + v})`; };   // [임시 글]
  function ftView(s) {   // 나-1의 재료
    if (!FTON(s)) return null; const C = ftArr(s, 'cost');
    return { rows: FT_IDS.map(id => { const lv = ftLv(s, id); return { id, name: FT_NAME[id], line: FT_LINE[id], lineName: LINE_NAME[FT_LINE[id]], lv, now: ftFx(s, id, lv), next: lv < 3 ? ftFx(s, id, lv + 1) : null, cost: lv < 3 ? C[lv] : null, why: ftWhy(s, id) }; }),
      tower: ftVal(s, 'ft_tower'), bar: barMaxOf(s), town: townMaxOf(s), gold: s.gold, notice: s.raid && s.raid.st === 'notice' ? { name: raidCfg(s).kind.name, left: s.raid.at - s.week } : null };
  }
  function ftBot(s) {   // 봇(도구용): 예고가 떠 있고 금고가 (값 + botSpare)을 넘으면 한 주에 하나 — 낮은 레벨부터 · 같으면 방벽 → 방책 → 망루 [임시]
    if (!FTON(s) || !s.raid || s.raid.st !== 'notice') return; const F = s.fort = s.fort || {}; if (F.botW === s.week) return; const spare = FTC(s).botSpare != null ? FTC(s).botSpare : 200;
    const id = ['ft_wall', 'ft_bar', 'ft_tower'].filter(k => ftLv(s, k) < 3 && !(k === 'ft_tower' && RTON(s))).sort((x, y) => ftLv(s, x) - ftLv(s, y))[0]; if (!id) return;
    if (s.gold > ftArr(s, 'cost')[ftLv(s, id)] + spare && ftBuy(s, id).ok) F.botW = s.week;
  }
  const raidPlacedN = s => { const P = (s.raid && s.raid.place) || {}, ok = new Set(raidDefs(s, true).map(a => a.id)); return Object.keys(P).filter(id => ok.has(+id)).length; };
  function raidPlaceOpen(s) { const R = s.raid; if (!R || !RC(s).lines || !RON(s)) return false; return R.st === 'place' || (R.st === 'notice' && s.tick >= R.at * BPW(s) - RLV(s, 'placeLead', 30)); }
  function raidPlaceWhy(s, aid, L) {   // 109절 1: 세울 수 있는가 [임시 글]
    if (!RC(s).lines || !RON(s)) return '방어선이 꺼져 있습니다'; if (!raidPlaceOpen(s)) return '침공 1주 전부터 세울 수 있습니다';   /* 138절 마-1 (42-401): placeLead 70 = 1주 */
    const a = s.advs.find(x => x.id === aid); if (!a || !raidDefs(s, true).includes(a)) return '그날 길드에 없을 사람입니다';
    if (L == null) return null; if (!(L >= 0 && L < 3)) return '없는 방어선입니다';
    const P = s.raid.place || {}, n = Object.keys(P).filter(id => P[id] === L && +id !== aid).length; if (n >= RLV(s, 'lineMax', 4)) return `한 선에는 ${RLV(s, 'lineMax', 4)}명까지입니다`;
    return null;
  }
  function raidPlace(s, aid, L, quiet /* 198절 바: 대비도는 화면이 0.3초 뒤에 */) { const off = L == null && s.raid && (s.raid.place || {})[aid] != null && raidPlaceOpen(s);   /* 184절 가 (V-42): 세워 둔 사람은 못 오게 되었어도 뺄 수 있음 */
    const why = off ? null : raidPlaceWhy(s, aid, L); if (why) return { ok: false, why }; const P = s.raid.place = s.raid.place || {}; if (L == null) delete P[aid]; else P[aid] = L; if (!quiet) s.raid.odds = raidPredict(s); return { ok: true }; }   /* 세울 때마다 대비도를 다시 셈 */   // 한 사람은 한 선에만 (옮기면 바뀜)
  function raidBegin(s) { const R = s.raid; if (!R || R.st !== 'place') return { ok: false, why: '배치를 기다리는 침공이 없습니다' }; if (!raidPlacedN(s) && raidDefs(s, true).length) return { ok: false, why: '한 명 이상 세워야 시작할 수 있습니다' }; raidStart(s); return { ok: true, empty: !raidPlacedN(s) }; }   // 42-229: 「시작」 · 112-1 (M-16): 세울 수 있는 사람이 0명이면 아무도 서지 않은 채 시작 — 봇의 길(raidRun)과 같은 규칙으로 「피해」
  function raidAutoPlace(s, defs, C) {   // [임시] 화면이 없는 판: 유리한 직업을 3차부터, 나머지를 1차 → 2차 → 3차로 고르게(선마다 lineMax명까지)
    const M = RLV(s, 'lineMax', 4), L = [[], [], []], fav = C.rt ? rtSkyTwo(s, defs, C) : defs.filter(a => C.fav && C.fav.includes(a.core)).sort((x, y) => y.lv - x.lv), rest = defs.filter(a => !fav.includes(a)).sort((x, y) => y.lv - x.lv), P = {};
    for (const a of fav) { const k = [2, 1, 0].find(i => L[i].length < M); if (k == null) break; L[k].push(a); P[a.id] = k; }
    let i = 0; for (const a of rest) { let k = null; for (let j = 0; j < 3; j++) { const c = (i + j) % 3; if (L[c].length < M) { k = c; break; } } if (k == null) break; L[k].push(a); P[a.id] = k; i = (k + 1) % 3; }
    return P;
  }
  function raidPlaceFor(s, all) {   // 지금 세운 대로 — 안 세웠으면 화면이 없는 판의 꼴로
    const defs = raidDefs(s, !!all), ok = new Set(defs.map(a => a.id)), P0 = (s.raid && s.raid.place) || {}, P = {};
    for (const id in P0) if (ok.has(+id)) P[id] = P0[id];
    return Object.keys(P).length ? P : raidAutoPlace(s, defs, raidCfg(s));
  }
  function raidLineRun(s, P) {   // 방어선의 싸움 상태 (화면 · 모의가 함께 씀)
    const lines = [[], [], []]; for (const id in P) lines[P[id]].push(+id);
    return { lines, ids: [].concat(...lines), wave: 0, broken: [null, null, null], kills: [0, 0, 0], town: townMaxOf(s), bar: barStart(s), townHit: 0, down: [], hp: {}, dn: {}, pots: {}, bought: 0, segs: null, castle: 0 };
  }
  function raidLineWave(s, run, C, Rnd, wantLog) {   // 109절 2: 물결 하나의 적이 선 셋을 차례로 침
    const w = run.wave, foes = mainFoes(C.waves[w], C), segs = [], X0 = { downRegen: RLV(s, 'downRegen', 0.05), reviveAt: RLV(s, 'reviveAt', 0.4) }, down = new Set(run.down);
    if (C.waves[w].sky) for (const e of foes) e.sky = true;   /* 114-1: 적 하나하나에 하늘을 실음 — 판(defense.js)이 하늘의 길로 그림 */
    let pass = foes.filter(e => !C.waves[w].sky), sky = C.waves[w].sky ? foes : [];
    for (let L = 0; L < 3; L++) {
      const at = L === 2 ? pass.concat(sky) : pass; if (L === 2) sky = [];
      if (!at.length) continue;
      if (L === 0) { const O = raidOf(s).ops || {}, tr = O.opTrap && O.opTrap.done ? (opArr(s, 'opTrap', [0.05, 0.1, 0.18])[O.opTrap.size] || 0) : 0; if (tr) { for (const e of at) e.hp *= 1 - tr; if (wantLog) segs.push({ kind: 'trap', line: 0, wave: w, n: at.length, cut: tr }); } }   /* 110절 1: 함정 — 1차에 닿은 땅의 적 모두 · 아무도 세우지 않아도 먹음 */
      const P = run.lines[L].map(id => s.advs.find(a => a.id === id)).filter(a => a && a.alive);
      if (run.broken[L] != null || !P.length) { const crush = L === 1 && run.bar > 0 ? run.bar : 0; if (crush) { run.barCrush = (run.barCrush || 0) + crush; run.bar = 0; }   /* 122절 가-2 (결정 42-342): 2차에 설 사람이 없어 땅의 적이 지나가면 선 방책을 마저 부숨 */
        if (wantLog) segs.push(Object.assign({ kind: 'pass', line: L, wave: w, n: at.length, why: run.broken[L] != null ? 'broken' : 'empty' }, crush ? { barLeft: crush } : null)); pass = at; continue; }
      const ftT = L === 0 ? ftVal(s, 'ft_tower') : 0, U = P.map(a => { const u = Object.assign(unitOf(s, a, 0), favOf(C, a)), h = run.hp[a.id]; if (ftT) u.dmgMul = (u.dmgMul || 1) * (1 + ftT);   /* 117절: 망루 — 1차의 아군이 주는 피해 × (유리한 직업 · 숲 어귀와 곱) */ u.hp = h == null ? u.hp : Math.min(u.maxHp, h); u.down = !!run.dn[a.id]; u.pots = run.pots[a.id] || 0; u.pots2 = 0; return u; });
      const X = Object.assign({}, X0, SKY2ON(s) ? { sky2: { melee: SK2Y(s).melee || 0 } } : null, L === 0 ? { ambush: RLV(s, 'ambush', 2) } : null, L === 1 && run.bar > 0 ? { bar: { hp: run.bar, limit: RLV(s, 'barLimit', 3), hit: RLV(s, 'barHit', 2) } } : null);
      const seg = wantLog ? { kind: 'line', line: L, wave: w, units: U.map(u => ({ id: u.a.id, hp: u.hp, maxHp: u.maxHp, core: u.core, pots: u.pots || 0 })), foes: at.map(e => Object.assign({}, e)), bar0: run.bar } : null;
      const r = CB.fightX(U, at, C.group, Rnd, !!wantLog, X), by = new Map(r.units.map(u => [u.a, u]));
      for (const u of U) { const x = by.get(u.a); if (!x) continue; u.hp = x.down ? 0 : x.hp; u.down = x.down; u.pots = x.pots; u.usedPots = x.used || 0; if (x.down || x.rose) down.add(u.a.id); run.hp[u.a.id] = u.hp; run.dn[u.a.id] = u.down; run.pots[u.a.id] = u.pots || 0; }
      if (X.bar) run.bar = X.bar.hp;
      const left = r.foesLeft || at.map(e => e.hp); run.kills[L] += at.filter((e, i) => left[i] <= 0).length;
      if (wantLog) { seg.log = r.log; seg.win = r.win; seg.bar = run.bar; segs.push(seg); }
      if (r.win) { pass = []; break; }
      run.broken[L] = w; pass = at.map((e, i) => Object.assign({}, e, { hp: left[i] })).filter(e => e.hp > 0);   // 뚫림 — 남은 적은 남은 체력 그대로 다음 선으로
      const crush = L === 1 && run.bar > 0 ? run.bar : 0; if (crush) { run.barCrush = (run.barCrush || 0) + crush; run.bar = 0; }   /* 122절 가-1 (결정 42-342): 2차가 뚫리면 남은 적이 방책을 마저 부숨 — 뚫리기 바로 앞의 체력은 barLeft로 */
      if (wantLog) segs.push(Object.assign({ kind: 'broken', line: L, wave: w, n: pass.length }, crush ? { barLeft: crush } : null));
    }
    if (pass.length) { const hit = pass.length * RLV(s, 'townHit', 8); run.town = Math.max(0, run.town - hit); run.townHit += hit; run.castle = 1; if (wantLog) segs.push({ kind: 'town', wave: w, n: pass.length, hit, town: run.town }); }   // 3차를 넘은 적: 한 마리마다 마을의 내구 −townHit · 그 물결은 끝
    run.down = [...down];
    const last = w >= C.waves.length - 1, lost = run.town <= 0;
    if (!last && !lost) { for (let L = 0; L < 3; L++) if (run.broken[L] == null) for (const id of run.lines[L]) { const a = s.advs.find(x => x.id === id); if (!a || !a.alive) continue; const u = unitOf(s, a, 0), h = run.hp[id] != null ? run.hp[id] : u.maxHp; run.hp[id] = run.dn[id] ? u.maxHp * C.revive : Math.min(u.maxHp, h + u.maxHp * C.rest); run.dn[id] = false; } run.wave++; }   // 정비: 뚫리지 않은 선의 사람만
    return { segs, wave: w, done: last || lost, win: !lost };
  }
  function raidLineNext(s, quiet) {   // 화면 · 자동이 물결 하나씩 — 마지막이면 결과까지
    const R = raidOf(s), run = R.run, C = raidCfg(s); if (!run) return null;
    const r = raidLineWave(s, run, C, s.R, !quiet); run.segs = r.segs;
    if (r.done) { const defs = run.ids.map(id => s.advs.find(a => a.id === id)).filter(Boolean);
      for (const a of defs) { if (!a.alive) continue; const u = unitOf(s, a, 0), h = run.hp[a.id] != null ? run.hp[a.id] : u.hp; hpBack(s, a, h, u.maxHp, u.mp, u.maxMp, !!run.dn[a.id]); }
      raidFinish(s, defs, r.win, r.win ? C.waves.length : r.wave, new Set(run.down), run.townHit > 0 ? 1 : 0); if (!quiet) stepWeekTail(s); }
    return r;
  }
  function raidLineSum(s, run) {   // 결과 창 · 기록: 선마다 누가 · 뚫렸는가(몇 번째 물결) · 잡은 수 · 방책 · 마을
    const nm = id => (s.advs.find(a => a.id === id) || {}).name || '';
    return { lines: run.lines.map((ids, L) => ({ name: LINE_NAME[L], who: ids.map(nm), broke: run.broken[L], kills: run.kills[L] })), bar: run.bar, ...(run.barCrush ? { barCrush: run.barCrush } : null), town: run.town, townMax: townMaxOf(s), ...(FTON(s) ? { fort: { tower: ftLv(s, 'ft_tower'), towerAdd: ftVal(s, 'ft_tower'), barAdd: ftVal(s, 'ft_bar'), barStart: barStart(s), barBase: barStart(s) - ftVal(s, 'ft_bar'), wallAdd: ftVal(s, 'ft_wall'), townBase: RLV(s, 'townHp', 100), townHit: run.townHit, kills0: run.kills[0] } } : {}) };   /* 117절: 결과 창의 「건물이 한 일」 재료 */
  }
  function raidPredLines(s, n, Rnd) {   // 109절 4: 대비도 — 지금 세운 대로(안 세웠으면 화면이 없는 판의 꼴) 모의 → 완승 · 신승 · 피해의 비율 · 선마다 뚫릴 확률
    const C = raidCfg(s), P = raidPlaceFor(s, true), N = n || MAIN_CFG.autoTrials, o = { full: 0, narrow: 0, lose: 0, brk: [0, 0, 0] };
    for (let i = 0; i < N; i++) { const run = raidLineRun(s, P); let g = 0, r = null; while (g++ < 10) { r = raidLineWave(s, run, C, Rnd, false); if (r.done) break; }
      if (!r.win) o.lose++; else if (run.townHit) o.narrow++; else o.full++; for (let L = 0; L < 3; L++) if (run.broken[L] != null) o.brk[L]++; }
    return { win: (o.full + o.narrow) / N, full: o.full / N, narrow: o.narrow / N, lose: o.lose / N, brk: o.brk.map(v => v / N), place: P };
  }
  const barFixNo = (s, run) => run.broken[1] != null || !run.lines[1].some(id => { const a = s.advs.find(x => x.id === id); return a && a.alive; }) ? '2차가 뚫려 이번 침공에는 방책을 다시 세우지 않습니다' : null;   /* 122절 가-4 [임시 글] — 2차가 뚫렸거나 설 사람이 없으면 고치지 않음 */
  function raidFixBar(s) {   // 109절 3: 정비 — 참나무 가지 barFixMat개 → 방책 +barFix (100을 넘지 않음 · 0이 된 방책도 다시 세움)
    const R = s.raid, run = R && R.run; if (!run || !run.lines || R.st !== 'live') return { ok: false, why: '고칠 방책이 없습니다' };
    { const no = barFixNo(s, run); if (no) return { ok: false, why: no }; }
    const need = RLV(s, 'barFixMat', 4), mx = barMaxOf(s); if (run.bar >= mx) return { ok: false, why: '방책이 멀쩡합니다' };
    if ((s.mats.mat_hunt_F || 0) < need) return { ok: false, why: `참나무 가지가 ${need}개 있어야 합니다` };
    s.mats.mat_hunt_F -= need; run.bar = Math.min(mx, run.bar + RLV(s, 'barFix', 30)); return { ok: true, bar: run.bar };
  }
  function raidLineView(s) {   // 109절 6: 정비 창 — 방어선별로 묶음 · 다음 물결의 길(정찰 2단계 뒤)
    const R = s.raid, run = R.run, C = raidCfg(s), nx = C.waves[run.wave];
    const unit = id => { const a = s.advs.find(x => x.id === id); if (!a) return null; const u = unitOf(s, a, 0), h = run.hp[id]; return { id, name: a.name, cls: a.cls, core: a.core, lv: a.lv, hp: Math.round(h == null ? u.hp : Math.min(u.maxHp, h)), maxHp: Math.round(u.maxHp), down: !!run.dn[id], pots: run.pots[id] || 0, fav: !!(C.fav && C.fav.includes(a.core)) }; };
    const lines = run.lines.map((ids, L) => ({ L, name: LINE_NAME[L], broke: run.broken[L], kills: run.kills[L], units: ids.map(unit).filter(Boolean) }));
    return { raid: true, lines: true, title: C.title, wave: run.wave, total: C.waves.length, castle: 0, castleMax: 0, price: mainPotPrice(), units: [].concat(...lines.map(l => l.units)), byLine: lines, bar: run.bar, barMax: barMaxOf(s), town: run.town, townMax: townMaxOf(s),
      fixNeed: RLV(s, 'barFixMat', 4), fixGot: s.mats.mat_hunt_F || 0, fixAdd: RLV(s, 'barFix', 30), fixNo: barFixNo(s, run),   /* 122절 가-4 */
      next: nx ? { name: nx.name, n: nx.n, boss: !!nx.boss, sky: (R.scout || 0) >= 2 ? !!nx.sky : null } : null };
  }
  // ---------- 187절 침공의 새 규칙 (결정 42-546 ~ 42-571) — 스위치 raid,rt [임시 이름] · 0이면 아래의 어느 줄도 타지 않음 · ?v7=1의 새 게임은 1로 시작(217절 · 42-684 · 주소 &rt=0이면 0) ----------
  //   싸움의 셈은 combat.js의 CB.RT(0.1초 박자) · 여기는 떼 · 방향 · 건물 · 봇 · 끝의 처리. 값은 balance.csv의 rt,… [출발값]
  const RTV = s => Object.assign({}, (GD.balance || {}).rt || {}, s.cfg.rt || {}), RTON = s => !!(RC(s).rt && RC(s).lines && RON(s) && CB.RT);
  const RT_DIR = ['북', '동', '남', '서'], RT_DIFF = ['쉬움', '보통', '어려움', '매우 어려움'];
  const RT_HERD = [   // 다. 네 방향의 떼(42-565 · 42-567) — 무리 셋(둘이면 반씩) · 우두머리는 침공마다 하나
    { name: '숲의 짐승', w: [['들개'], ['늑대', '들개'], ['멧돼지', '늑대']], boss: ['우두머리 늑대', '숲의 흑곰', '엄니 대장', '외눈 들개'] },
    { name: '바위 언덕과 하늘', w: [['까치', '돌슬라임'], ['박쥐', '돌슬라임'], ['박쥐', '까치']], boss: ['우두머리 박쥐', '큰부리까마귀'] },   // [임시 이름]
    { name: '늪과 무덤', w: [['슬라임'], ['슬라임', '망령'], ['망령']], boss: ['우두머리 망령', '마석 슬라임', '천 년 거북'] },
    { name: '길의 무리', w: [['도적'], ['고블린', '도적'], ['산적', '고블린']], boss: ['산적 두목', '고블린 대장', '그림자 도적'] }];
  const RT_TR = { '들개': 'fast', '늑대': 'fast', '도적': 'fast', '박쥐': 'fly', '까치': 'fly', '우두머리 박쥐': 'fly', '큰부리까마귀': 'fly', '망령': 'half', '우두머리 망령': 'half', '멧돼지': 'hard', '돌슬라임': 'hard', '산적': 'hard' };   // 특성 — 모든 우두머리는 단단함이 함께
  const rtRng = (a) => { a = a >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; };
  const rtSeed = (s, k, m) => ((s.seed >>> 0) ^ Math.imul(k + 1, 0x9E3779B1) ^ m) >>> 0;   // 침공마다의 제 난수 — 게임 난수(s.R)를 쓰지 않음(방향 · 지원이 달라도 그 뒤의 판이 흔들리지 않게)
  function rtDeal(s, k) {   // 라: 어려움 넷을 네 방향에 하나씩 섞음 · 방향마다 우두머리
    const r = rtRng(rtSeed(s, k, 0x187A)), V = RTV(s), d = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return { diff: V.diff > 0 ? [0, 1, 2, 3].map(() => V.diff - 1) : d, boss: RT_HERD.map(H => Math.floor(r() * H.boss.length)), dir: null };
  }
  function rtNotice(s, R) { R.rt = rtDeal(s, R.k); }
  const rtOf = s => { const R = raidOf(s); return R.rt || rtDeal(s, R.k); };
  const rtDirDef = (s, X) => { const V = RTV(s); return V.dir > 0 ? V.dir - 1 : Math.max(0, X.diff.indexOf(1)); };   // 정해 주지 않으면 「보통」인 방향
  const rtDir = s => { const X = rtOf(s); return X.dir != null ? X.dir : rtDirDef(s, X); };
  function rtPick(s, d) {   // 예고 때 한 번 — 고른 뒤에는 바꾸지 못함
    const R = s.raid; if (!RTON(s) || !R || R.st !== 'notice' || !R.rt) return { ok: false, why: '고를 침공이 없습니다' }; if (R.rt.dir != null) return { ok: false, why: '이미 골랐습니다' }; if (!(d >= 0 && d < 4)) return { ok: false, why: '없는 방향입니다' };
    R.rt.dir = d; { const n = RTV(s).gift || 0; if (n > 0) R.rt.gift = n; }   /* 193절: 영주의 일꾼 */ log(s, `${RT_DIR[d]}쪽을 맡기로 했습니다 — ${RT_HERD[d].name} · ${RT_DIFF[R.rt.diff[d]]}.`, 'main'); return { ok: true }; }   // [임시 글]
  const rtSkyTwo = (s, defs, C) => C.dir === 1 && RTV(s).botSky !== 0 ? defs.filter(a => a.core >= 1 && a.core <= 3).sort((x, y) => y.lv - x.lv).slice(0, 2) : [];   // 188절 다: 동쪽이면 원거리(궁수 · 마법사 · 성직자) 가운데 레벨이 높은 둘을 3차에 먼저 — 나머지는 지금의 차례(1차 → 2차 → 3차)
  const rtLordLine = s => { const d = rtDir(s); return `${RT_DIR.filter((x, i) => i !== d).join(' · ')}쪽은 영주의 군이 막아 냈습니다.`; };   // [임시 글]
  function rtCfg(s, k, n) {   // 그 침공의 표 — raidCfg의 꼴(제목 · 떼 · 무리)에 어려움을 곱함
    const R = raidOf(s), C = RC(s), V = RTV(s); k = k != null ? k : R.k; n = n != null ? n : R.n; const X = rtOf(s), d = rtDir(s), H = RT_HERD[d], df = X.diff[d], sc = ((C.scale || [1, 1, 1])[k] || 1) * ((V.nthMul || [])[k] || 1) /* 227절 다 (42-694): 새 침공의 첫째 · 둘째 · 셋째의 세기(체력 · 공격) — raid.scale은 옛 침공과 함께 쓰는 값이라 따로 곱함 */, mN = V.diffMul[df], xh = (Array.isArray(V.hpMul) ? V.hpMul[d] : V.hpMul) || 1 /* 218절 (42-687): 방향마다(북 · 동 · 남 · 서) */, xn = (V.nMul || 1) * ((V.herdMul || [])[d] || 1) /* 192 · 196절: 「보통」의 세기 둘 · 떼마다의 보정 */, M4 = (GD.content.monsters || []).find(m => m.id === 'mon_04'), M5 = (GD.content.monsters || []).find(m => m.id === 'mon_05');
    const O = R.ops || {}, E = (key, dv) => O[key] && O[key].done ? (opArr(s, key, dv)[O[key].size] || 0) : 0, nest = E('opNest', [0.08, 0.15, 0.25]), van = E('opVan', [0.15, 0.3, 0.5]), weak = E('opWeak', [0.1, 0.2, 0.35]);   // 사전 작전은 지금의 뜻 그대로
    const W = H.w.map((names, i) => ({ names, name: names.join(' · '), n: Math.max(1, Math.round(n * V.count[i] * mN * xn * (1 - nest) * (i === 0 ? 1 - van : 1))), hp: M4.hp * sc * V.hpShare[i] * mN * xh, atk: M4.atk * sc }));
    const bn = H.boss[X.boss[d]]; W.push({ names: [bn], name: bn, n: 1, boss: true, hp: M5.hp * sc * (C.bossHp != null ? C.bossHp : 5) * mN * xh * (V.bossMul != null ? V.bossMul : 1) /* 212절: 우두머리만의 체력 */ * (1 - weak), atk: M5.atk * sc * (C.bossAtk != null ? C.bossAtk : 3) });
    return Object.assign({}, MAIN_CFG, { waves: W, foeScale: 1, fav: null, title: `작은 침공 「${H.name}」`, kind: { name: H.name, foe: H.w[0][0], boss: bn }, lines: true, rt: true, dir: d, diff: df, reward: V.reward[df] });
  }
  function rtFoes(W, V) {   // 무리 하나 → 적의 줄 (둘이면 번갈아)
    return Array.from({ length: W.n }, (_, i) => { const nm = W.names[i % W.names.length], tr = RT_TR[nm] || null, fly = tr === 'fly', c = W.boss ? 3 : fly ? 2 : tr === 'fast' ? 0 : 1;
      return { name: nm, hp: W.hp, atk: W.atk, boss: !!W.boss, fly, half: tr === 'half', hard: tr === 'hard' || !!W.boss, def: V.hardDef, sp: V.foeSp[c], cd0: V.foeCd[c] }; }); }
  // 마. 건설 자리 일곱: s.rtb = { 자리: { id, lv, paid } } — 켠 판에서 처음 지을 때 만듦
  const RT_B = { tower: { name: '망루', cost: 'towerCost' }, mage: { name: '마법탑', cost: 'mageCost' }, trap: { name: '가시 함정', cost: 'trapCost' }, heal: { name: '치유소', cost: 'healCost' } }, RT_BK = ['tower', 'mage', 'trap', 'heal'];   // [임시 이름]
  const rtLvCap = s => Math.min(3, (s.grade || 0) + 1);   // 42-569: F급 Lv 1 · E급 Lv 2 · D급 이상 Lv 3
  const rtCost = (s, id, lv) => RTV(s)[RT_B[id].cost][lv - 1], RT_LOCK = s => s.raid && (s.raid.st === 'place' || s.raid.st === 'live');
  function rtBuildWhy(s, slot, id) {   // 짓기(빈 자리) · 올리기(id 없음) — null이면 됨 [임시 글]
    if (!RTON(s)) return '지금은 지을 수 없습니다'; if (!(slot >= 0 && slot < 7)) return '없는 자리입니다'; if (RT_LOCK(s)) return '방어전 중에는 지을 수 없습니다'; const X = (s.rtb || {})[slot];
    if (id != null) { if (!RT_B[id]) return '없는 건물입니다'; if (X) return '이미 건물이 있습니다'; } else { if (!X) return '빈 자리입니다'; if (X.lv >= 3) return '더 올릴 수 없습니다'; if (X.lv >= rtLvCap(s)) return `길드 등급이 모자랍니다 (지금은 Lv ${rtLvCap(s)}까지)`; }
    const c = rtCost(s, id != null ? id : X.id, id != null ? 1 : X.lv + 1); return s.gold < c ? `${Math.ceil(c - s.gold)}G 모자랍니다` : null; }
  function rtBuild(s, slot, id) {
    const why = rtBuildWhy(s, slot, id); if (why) return { ok: false, why }; const S = s.rtb = s.rtb || {}, X = S[slot] || (S[slot] = { id, lv: 0, paid: 0 }), c = rtCost(s, X.id, X.lv + 1), nm = RT_B[X.id].name;
    s.gold -= c; X.lv++; X.paid += c; s.month.build = (s.month.build || 0) - c; (s.month.builds = s.month.builds || []).push({ f: `${nm} Lv ${X.lv}`, c });
    log(s, X.lv === 1 ? `건설 자리 ${slot + 1}에 ${nm}${J(nm, '을', '를').slice(nm.length)} 세웠습니다. (${c}G)` : `건설 자리 ${slot + 1}의 ${nm}${J(nm, '을', '를').slice(nm.length)} Lv ${X.lv}${X.lv === 3 ? '으로' : '로'} 올렸습니다. (${c}G)`, 'build'); return { ok: true, lv: X.lv, cost: c }; }   // [임시 글]
  // 193절 (42-587): 영주의 일꾼 — 방향을 고르면 한 번 · 빈 자리에 Lv 1 한 채를 값 없이 · 그 침공이 시작되면 사라짐(R.rt와 함께) · 낸 값이 0이라 허물어도 0G(올린 값만 절반)
  function rtGiftWhy(s, slot, id) {   // null이면 됨 [임시 글]
    const R = s.raid; if (!RTON(s) || !R || R.st !== 'notice' || !R.rt || !(R.rt.gift > 0)) return '영주의 일꾼이 없습니다'; const S = s.rtb || {}; if ([0, 1, 2, 3, 4, 5, 6].every(i => S[i])) return '빈 자리가 없습니다';
    if (slot == null) return null; if (!(slot >= 0 && slot < 7)) return '없는 자리입니다'; if (S[slot]) return '이미 건물이 있습니다'; return id == null || RT_B[id] ? null : '없는 건물입니다'; }
  function rtGift(s, slot, id) {
    const why = slot == null || id == null ? '자리와 건물을 고르세요' : rtGiftWhy(s, slot, id); if (why) return { ok: false, why }; const nm = RT_B[id].name;
    (s.rtb = s.rtb || {})[slot] = { id, lv: 1, paid: 0, gift: 1 }; s.raid.rt.gift--; log(s, `영주의 일꾼이 ${slot + 1}번 자리에 ${nm}${J(nm, '을', '를').slice(nm.length)} 지었습니다.`, 'build'); return { ok: true, lv: 1 }; }   // [임시 글]
  function rtRaze(s, slot) {   // 허물기: 지은 값(올린 값까지)의 절반
    const X = (s.rtb || {})[slot]; if (!RTON(s) || !X) return { ok: false, why: '허물 건물이 없습니다' }; if (RT_LOCK(s)) return { ok: false, why: '방어전 중에는 허물 수 없습니다' }; const back = Math.floor(X.paid * RTV(s).raze), nm = RT_B[X.id].name;
    delete s.rtb[slot]; s.gold += back; s.month.build = (s.month.build || 0) + back; log(s, `건설 자리 ${slot + 1}의 ${nm}${J(nm, '을', '를').slice(nm.length)} 허물었습니다. (${back}G를 돌려받음)`, 'build'); return { ok: true, back }; }   // [임시 글]
  function rtOldTower(s) {   // 188절 가 (1호-19 가 ㉡ · 42-576): 켠 판을 처음 여는 때 한 번 — 1차에 붙은 옛 망루는 낸 값을 모두 돌려주고 없앰
    const lv = (s.fort || {}).ft_tower || 0; if (!lv) return 0; const back = ftArr(s, 'cost').slice(0, lv).reduce((t, v) => t + v, 0);
    delete s.fort.ft_tower; s.gold += back; s.month.build = (s.month.build || 0) + back; log(s, `숲 어귀의 옛 망루를 거두고 지은 값을 모두 돌려받았습니다. (${back}G) 이제 망루는 건설 자리에 짓습니다.`, 'build'); return back; }   // [임시 글]
  /* 224절: 그 판이 볼 맵 — 고른 방향 → (예고 전이면) 마지막에 막은 방향 → 북 */
  const rtMap = s => { const R = s.raid || {}; if (R.rt && R.rt.dir != null) return R.rt.dir; const L = (R.res || []).filter(x => x.rt).slice(-1)[0]; return L ? L.rt.dir : 0; };
  const rtMapOf = s => CB.RT.maps[rtMap(s)];
  function rtBotNext(s) {   // 봇의 차례: 다음에 세울 자리와 종류 — 동쪽을 고른 뒤에는 망루를 하늘길에 닿는 자리(224절: 그 맵에서 셈 — 동의 고리 길은 2번 하나)에 먼저(돌아가는 차례는 세지 않음) · 그 밖은 1번 자리부터 넷을 돌아가며 · 빈 자리가 없으면 null
    const R = s.raid, S = s.rtb || {}, G = s.rtBot; if (R && R.st === 'notice' && R.rt && R.rt.dir === 1) { const e = rtMapOf(s).skySlots(RTV(s).range).find(i => !S[i]); if (e != null) return { e, id: 'tower', turn: 0 }; }
    const e = [0, 1, 2, 3, 4, 5, 6].find(i => !S[i]); return e == null ? null : { e, id: RT_BK[G.n % 4], turn: 1 }; }
  function rtBot(s) {   // 188절 나: 봇 — 방향 고르기 · 예고가 없어도 금고가 (값 + rt.botSpare)를 넘으면 한 주에 하나 · 약초 시설 · 정비대(botFac)와 훈련 시설(f2Bot)보다 먼저 · 빈 자리가 없으면 낮은 레벨부터(등급의 상한 안)
    const R = s.raid; if (R && R.st === 'notice' && R.rt && R.rt.dir == null) rtPick(s, rtDirDef(s, R.rt)); const V = RTV(s), G = s.rtBot = s.rtBot || { w: null, n: 0 };
    if (!rtGiftWhy(s)) { const x = rtBotNext(s); if (x && rtGift(s, x.e, x.id).ok) G.n += x.turn; }   // 193절 나: 영주의 일꾼은 받은 주에 바로
    if (V.bot === 0 || G.w === s.week || tutR(s) || RT_LOCK(s)) return; const S = s.rtb || {}, spare = V.botSpare != null ? V.botSpare : 100, can = c => s.gold > c + spare, x = rtBotNext(s);
    if (x) { if (can(rtCost(s, x.id, 1)) && rtBuild(s, x.e, x.id).ok) { G.w = s.week; G.n += x.turn; } return; }
    const u = [0, 1, 2, 3, 4, 5, 6].filter(i => S[i].lv < rtLvCap(s)).sort((x, y) => S[x].lv - S[y].lv || x - y)[0]; if (u != null && can(rtCost(s, S[u].id, S[u].lv + 1)) && rtBuild(s, u).ok) G.w = s.week; }
  function rtSpec(s, P) {   // 싸움 하나의 재료 — 사람은 지금의 unitOf 그대로
    const V0 = RTV(s), C = raidCfg(s), O = raidOf(s).ops || {}, lines = [[], [], []]; for (const id in P) { const a = s.advs.find(x => x.id === +id); if (a && a.alive) lines[P[id]].push(a); }
    const V = Object.assign({}, V0, { downRegen: RLV(s, 'downRegen', 0.05), rise: RLV(s, 'reviveAt', 0.4), restHeal: MAIN_CFG.rest, townHit: RLV(s, 'townHit', 8), barHit: RLV(s, 'barHit', 2), ambush: RLV(s, 'ambush', 2) });
    const units = [].concat(...lines.map((A, L) => A.map(a => Object.assign(unitOf(s, a, 0), { id: a.id, L, pots: 0 }))));   /* 194절: 지금의 침공처럼 물약은 정비에서 산 것만 */
    return { V, C, map: C.dir, lines, units, waves: C.waves.map((W, i) => ({ foes: rtFoes(W, V), iv: V.iv[i] })), blds: Object.keys(s.rtb || {}).map(k => ({ slot: +k, id: s.rtb[k].id, lv: s.rtb[k].lv, gift: s.rtb[k].gift ? 1 : 0 })), bar: barStart(s), barMax: Math.max(barMaxOf(s), barStart(s)), town: townMaxOf(s), wall: ftLv(s, 'ft_wall') > 0, trapCut: O.opTrap && O.opTrap.done ? (opArr(s, 'opTrap', [0.05, 0.1, 0.18])[O.opTrap.size] || 0) : 0 };
  }
  // 194절 나 (42-589): 무리 사이의 정비 — 지금의 침공에서 정비 창이 하는 일을 같은 규칙으로 (물약 mainBuy · 방책 raidFixBar와 값 · 한도 · 조건이 같음). b = 멈춰 있는 싸움
  function rtPot(s, b, id, n) {   // 한 사람 최대 3병 · 금고에서 · 남은 것을 되돌리면 값을 돌려받음
    if (b.phase !== 'hold') return false; const u = b.units.find(x => x.id === id); if (!u) return false; const price = mainPotPrice(), have = u.pots || 0, k = Math.max(-have, Math.min(n, 3 - have)); if (!k || (k > 0 && s.gold < price * k)) return false;
    s.gold -= price * k; s.month.prep = (s.month.prep || 0) - price * k; s.month.prepN = (s.month.prepN || 0) + k; if (RTL && RTL.b === b) { const L = raidOf(s).rl; L.g += price * k; L.n += k; } u.pots = have + k; b.st.potBuy = (b.st.potBuy || 0) + k; return true; }
  const rtFixNo = b => b.broken[1] != null || !b.units.some(u => u.L === 1) ? '2차가 뚫려 이번 침공에는 방책을 다시 세우지 않습니다' : null;   /* 122절 가-4와 같음 */
  function rtFix(s, b) {   // 참나무 가지 barFixMat개 → 방책 +barFix (0이 된 방책도 다시 세움 · 횟수의 한도 없음)
    if (b.phase !== 'hold') return { ok: false, why: '고칠 방책이 없습니다' }; const no = rtFixNo(b); if (no) return { ok: false, why: no }; const need = RLV(s, 'barFixMat', 4), mx = barMaxOf(s);
    if (b.bar >= mx) return { ok: false, why: '방책이 멀쩡합니다' }; if ((s.mats.mat_hunt_F || 0) < need) return { ok: false, why: `참나무 가지가 ${need}개 있어야 합니다` };
    s.mats.mat_hunt_F -= need; if (RTL && RTL.b === b) raidOf(s).rl.m += need; b.bar = Math.min(mx, b.bar + barV(s, 'barFix', 30)); b.st.fixN++; return { ok: true, bar: b.bar }; }
  function rtPrepBot(s, b) {   // 봇: 지금의 침공과 같음 — 물약을 사지 않고 방책도 고치지 않음. rt,hand 1이면(도구) 손이 닿는 데까지: 방책을 가득 · 뚫리지 않은 선의 사람마다 세 병
    if (!b.V.hand) return; while (rtFix(s, b).ok); for (const u of b.units) if (b.broken[u.L] == null) while ((u.pots || 0) < 3 && rtPot(s, b, u.id, 1)); }
  function rtFight(s, P, Rs, Rf, dry) {   // 바. 지원: 여덟 가운데 셋(시드) → 봇은 그 가운데 하나(시드) · Rs = 지원의 난수 · Rf = 싸움의 난수
    const Sp = rtSpec(s, P), offers = []; if (Sp.V.prep) Sp.prep = b => { if (!dry) rtPrepBot(s, b); };   /* 194절 나 */ if (Sp.V.sup) Sp.pick = () => { const L = CB.RT.SUP.slice(), o = []; for (let i = 0; i < 3; i++) o.push(L.splice(Math.floor(Rs() * L.length), 1)[0]); offers.push(o); return o[Math.floor(Rs() * 3)]; };
    const b = CB.RT.run(Sp, Rf); b.offers = offers; b.spec = Sp; return b; }
  function rtPredict(s, n) {   // 대비도 — 화면(api.live)에서만 셈: 봇의 판단에는 쓰이지 않음
    const J1 = rtPredJob(s, n); if (!J1) return null; while (!J1.step()); return J1.win; }
  function rtPredJob(s, n) {   // 203절 마 (K-105): 같은 셈을 한 판씩 나눠서 — 화면이 멈추지 않고 누른 뒤 0.3초에 막대가 바뀌게. step()이 true면 끝(대비도를 R.pred에 적음)
    const R = raidOf(s); if (!api.live || !raidDefs(s, true).length) return null; const P = raidPlaceFor(s, true), N = n || MAIN_CFG.autoTrials, o = { full: 0, narrow: 0, lose: 0, brk: [0, 0, 0] }, r = rtRng(rtSeed(s, R.k, 0x0DD5 + s.week)); let i = 0; const J1 = { win: null, step };
    function step() { if (i < N) { i++; const b = rtFight(s, P, r, r, true); if (!b.win) o.lose++; else if (b.townHit) o.narrow++; else o.full++; for (let L = 0; L < 3; L++) if (b.broken[L] != null) o.brk[L]++; if (i < N) return false; }
    R.pred = { win: (o.full + o.narrow) / N, full: o.full / N, narrow: o.narrow / N, lose: o.lose / N, brk: o.brk.map(v => v / N), place: P }; J1.win = R.pred.win; return true; }
    return J1; }
  // 199절: 화면에서 보는 침공 — 같은 셈 · 같은 난수를 박자마다 나아감(정비에서 멈춤). 싸움(b)은 저장에 남지 않음: 싸우는 도중의 저장을 불러오면 산 물약 · 쓴 가지를 돌려주고 첫 무리부터 다시
  let RTL = null;
  const rtSeen = s => api.live && api.rtScreen;   // 방어전 화면(raidbattle.js)이 있는 판만 · 봇 · 도구는 그 자리에서 끝까지
  const rtPlaceTrim = s => { const P = raidOf(s).place || {}, ok = new Set(raidDefs(s).map(a => a.id)); for (const id of Object.keys(P)) if (!ok.has(+id)) delete P[id]; return Object.keys(P).length; };   // 203절 다: 침공의 날에 싸울 수 없는 사람의 칸을 비움 → 남은 사람 수
  function rtLiveOpen(s) {
    const R = raidOf(s), P = raidPlaceFor(s); if (R.rl) { s.gold += R.rl.g; s.month.prep = (s.month.prep || 0) + R.rl.g; s.month.prepN = (s.month.prepN || 0) - R.rl.n; s.mats.mat_hunt_F = (s.mats.mat_hunt_F || 0) + R.rl.m; }
    const again = !!R.rl; R.rl = { g: 0, m: 0, n: 0 }; R.st = 'live'; if (R.rt && R.rt.dir == null) R.rt.dir = rtDirDef(s, R.rt); const Sp = rtSpec(s, P); Sp.prep = null; const b = CB.RT.begin(Sp); b.offers = []; b.spec = Sp; b.log = [];
    if (!again) log(s, `${RT_DIR[R.rt ? R.rt.dir : 0]}쪽에서 몬스터가 몰려옵니다! (${raidCfg(s).kind.name}) 방어선 셋에 ${b.units.length}명이 섭니다.`, 'main');   // 203절 라 ① (42-634) [임시 글]
    return RTL = { s, b, R: rtRng(rtSeed(s, R.k, 0xF167)) }; }
  const rtLive = s => { const R = s && s.raid; if (!R || R.st !== 'live' || !RTON(s) || !rtSeen(s)) return null; return RTL && RTL.s === s ? RTL.b : rtLiveOpen(s).b; };
  const rtLiveStep = s => { const b = rtLive(s); if (!b || b.done || b.phase === 'hold') return false; CB.RT.step(b, RTL.R); return true; };   // 0.1초
  const rtLiveGo = s => { const b = rtLive(s); if (b) CB.RT.resume(b); };   // 정비를 마치고 다음 무리
  function rtLiveEnd(s) { const b = rtLive(s); if (!b || !b.done) return null; delete raidOf(s).rl; RTL = null; rtClose(s, b); stepWeekTail(s); return raidOf(s).result; }
  function rtRaid(s) {   // 침공 하나를 끝까지 (봇 · 도구)
    const R = raidOf(s), P = raidPlaceFor(s); R.st = 'live'; if (R.rt && R.rt.dir == null) R.rt.dir = rtDirDef(s, R.rt); return rtClose(s, rtFight(s, P, rtRng(rtSeed(s, R.k, 0x5A99)), rtRng(rtSeed(s, R.k, 0xF167)))); }
  function rtClose(s, b) {   // 끝의 처리: 체력 · 기록 · 보상
    const R = raidOf(s), C = b.spec.C, T = b.st, r1 = x => Math.round(x * 10) / 10;
    for (const u of b.units) { hpBack(s, u.a, u.hp, u.maxHp, null, null, u.down); s.stats.potions += u.usedP || 0; }
    const nm = L => b.spec.lines[L].map(a => a.name), D = T.dmg, all = D.line[0] + D.line[1] + D.line[2] + D.tower + D.mage + D.trap + D.volley;
    R.run = { ids: b.units.map(u => u.id), sum: { lines: [0, 1, 2].map(L => ({ name: RT_LINE[L], who: nm(L), broke: b.broken[L], kills: T.kills[L] })), bar: Math.max(0, Math.round(b.bar)), town: b.town, townMax: townMaxOf(s) },
      rt: { dir: C.dir, diff: C.diff, boss: C.kind.boss, foes: C.waves.map(w => w.n), t: r1(b.t), peak: T.peak, waveT: T.waveT.map(r1), stall: b.stall, arrive: T.arrive, kills: T.kills, leak: T.leak, bldKill: T.bldKill, dmg: { line: D.line.map(Math.round), tower: Math.round(D.tower), mage: Math.round(D.mage), trap: Math.round(D.trap), volley: Math.round(D.volley) }, bldShare: all ? Math.round((D.tower + D.mage + D.trap) / all * 1000) / 1000 : 0, downN: T.downN, downL: T.downL, brokenT: T.brokenT.map(v => v == null ? null : r1(v)), barT: T.barT == null ? null : r1(T.barT), heal: Math.round(T.heal), potBuy: T.potBuy || 0, pots: T.pots, potHp: Math.round(T.potHp), fixN: T.fixN, offers: b.offers, picks: b.picks, blds: b.spec.blds.map(x => x.gift ? [x.slot + 1, x.id, x.lv, 1] : [x.slot + 1, x.id, x.lv]) /* 199절: 넷째 값 1 = 영주의 일꾼이 지음 */, bossT: T.bossT.map(r1), bossBar: r1(T.bossBar || 0), bossOut: T.bossOut || null, barBy: T.barBy || null, barHitT: r1(T.barHitT || 0) /* 214절: 재는 값 — 우두머리가 방책 앞에서 어떻게 되었는가(break · fall · dead) · 방책을 부순 쪽 · 졸개가 친 때 */, bossBy: T.bossBy != null ? T.bossBy : null, bossAt: T.bossAt != null ? T.bossAt : null, flyIn: T.flyIn || 0, townHit: b.townHit, units: b.spec.lines.map(A => A.map(a => a.core)), gold: Math.round(s.gold), grade: s.grade } };
    raidFinish(s, b.units.map(u => u.a), b.win, b.win ? C.waves.length : b.wi, new Set(b.units.filter(u => u.fell).map(u => u.id)), b.townHit > 0 ? 1 : 0); return b; }
  // 198절: 화면이 읽는 것 — 완승의 보상(raidFinish와 같은 셈) · 특성의 이름과 한 줄 · 정찰의 단계마다 보이는 것
  const rtPrize = (s, df) => { const C = RC(s), m = RTV(s).reward[df]; return { gold: Math.round((C.winGold != null ? C.winGold : 300) * m), fame: Math.round((C.winFame != null ? C.winFame : 3) * m) }; };
  const RT_TRN = { fast: ['빠름', '걸음과 공격이 빠름'], fly: ['비행', '3차로 바로 옵니다. 근접은 닿지 않고 화살에 약합니다'] /* 199절 가 */, half: ['무기 반감', '칼과 화살이 절반만 통함, 마법에 약함'], hard: ['단단함', '칼과 화살이 덜 통함'] };   // [임시 글]
  const RT_LINE = ['1차 바깥 길', '2차 방책 뒤', '3차 마을 어귀'];   // 198절 마-3 · 204절 나 ② (42-643) · 205절 나 (42-646 · K-108): 방향마다 맵이 달라져도 그대로 쓰는 이름 [임시 이름]
  const rtEnsure = s => { const R = s.raid; if (RTON(s) && R && R.st === 'notice' && !R.rt) rtNotice(s, R); };   // 예고가 뜬 뒤에 켠 판(시험): 같은 시드의 네 방향을 채움
  const rtOdds = s => { if (RTON(s) && s.raid && (s.raid.st === 'notice' || s.raid.st === 'place')) s.raid.odds = raidPredict(s); };   // 방향 · 건물 · 세운 자리가 바뀐 뒤 화면이 부름(대비도만 — 게임 난수를 쓰지 않음)
  function rtScout(s, v, R, K) {   // 198절 바: 정찰의 단계 — 0 방향 · 떼 · 몬스터의 종류 · 어려움 · 보상 / 1 첫째 · 둘째 무리와 대비도 / 2 무리마다의 수와 특성 / 3 셋째 무리와 우두머리(K-93)
    const X = rtOf(s), d = X.dir, sc = R.scout; if (d == null) { v.name = null; v.rt = { dir: null }; v.waves = K.waves.map((w, i) => ({ i, boss: !!w.boss, n: null, name: null })); v.boss = null; return; }
    const tr = nm => (nm || []).map(x => RT_TR[x]).filter(Boolean), uq = L => [...new Set(L)], open = i => sc >= (i < 2 ? 1 : 3); v.name = `${RT_DIR[d]}쪽 · ${RT_HERD[d].name}`;
    v.waves = K.waves.map((w, i) => ({ i, boss: !!w.boss, name: open(i) ? w.name : null, foe: open(i) ? w.names[0] : null, n: open(i) && sc >= 2 ? w.n : null, tr: open(i) && sc >= 2 ? uq(tr(w.names)).map(k => RT_TRN[k][0]) : [] }));
    const seen = sc >= 2 ? uq([].concat(...K.waves.map((w, i) => !w.boss && open(i) ? tr(w.names) : []))) : [], B = K.waves.find(w => w.boss);
    v.boss = sc >= 3 ? { name: B.name, hp: Math.round(B.hp), atk: Math.round(B.atk) } : null;
    v.rt = { dir: d, dirName: RT_DIR[d], herd: RT_HERD[d].name, diff: K.diff, diffName: RT_DIFF[K.diff], ...rtPrize(s, K.diff), traits: seen.map(k => ({ k, name: RT_TRN[k][0], txt: RT_TRN[k][1] })), sky: RT_HERD[d].w.some(L => L.some(n => RT_TR[n] === 'fly')), gift: (R.rt && R.rt.gift) || 0 };
  }
  function rtView(s) {   // 화면이 읽을 재료
    if (!RTON(s)) return null; const R = raidOf(s), X = rtOf(s); return { dirs: RT_DIR.map((d, i) => ({ i, name: d, herd: RT_HERD[i].name, diff: X.diff[i], diffName: RT_DIFF[X.diff[i]], reward: RTV(s).reward[X.diff[i]], ...rtPrize(s, X.diff[i]) /* 198절 나 */ })), dir: X.dir, can: R.st === 'notice' && !!R.rt && X.dir == null, gift: (R.rt && R.rt.gift) || 0, cap: rtLvCap(s),
      map: rtMap(s), slots: rtMapOf(s).slots.map((p, i) => { const b = (s.rtb || {})[i] || null; return { i, x: p[0], y: p[1], b: b && { id: b.id, name: RT_B[b.id].name, lv: b.lv, gift: !!b.gift, back: Math.floor(b.paid * RTV(s).raze) }, upWhy: b ? rtBuildWhy(s, i) : null }; }) }; }
  function raidView(s) {   // 107절 5: 화면이 읽는 문 하나 — 정찰 단계마다 「보여도 되는 것」만 줌
    if (!RON(s)) return null; const R = raidOf(s), C = RC(s);
    const v = { st: R.st, k: R.k, count: C.count != null ? C.count : 3, at: R.at, left: R.at != null ? R.at - s.week : null, n: R.n, scout: R.scout, big: R.n >= 7, blocked: raidBlocked(s), last: R.res.length ? R.res[R.res.length - 1] : null,
      prep: R.prep.map(p => { const a = s.advs.find(x => x.id === p.aid); return { kind: p.kind, op: p.key ? OPS[p.key].name : null, name: a ? a.name : '', cost: p.kind === 'op' ? p.cost : null, rsv: p.rsv ? p.id : null, aid: p.aid, pay: p.cost, back: p.rsv ? null : Math.max(0, Math.ceil((p.until - s.tick) / BPW(s))), p: Math.round(p.p * 100) }; }), slots: 2, cost: C.scoutCost != null ? C.scoutCost : 30, scoutWhy: raidScoutWhy(s) };
    if (R.st !== 'notice' && R.st !== 'live' && R.st !== 'place') return v;
    const K = raidCfg(s), fav = R.scout >= 1 ? K.fav : null, defs = raidDefs(s, true);
    v.name = R.scout >= 1 ? K.kind.name : null; v.favCls = fav ? fav.map(i => CLASS1[i]) : null;
    v.waves = K.waves.map((w, i) => ({ i, boss: !!w.boss, n: R.scout >= 2 ? w.n : null, name: R.scout >= (w.boss ? 3 : 1) ? w.name : null, ...(SKY2ON(s) && R.scout >= 2 && w.sky ? { sky: true } : {}) }));   /* 119절: 비행은 정찰 2단계부터(땅 · 하늘의 길과 같은 때) */
    v.boss = R.scout >= 3 ? { name: K.waves[2].name, hp: Math.round(((GD.content.monsters || []).find(m => m.id === 'mon_05') || { hp: 300 }).hp * K.waves[2].hp), atk: Math.round(((GD.content.monsters || []).find(m => m.id === 'mon_05') || { atk: 55 }).atk * K.waves[2].atk) } : null;
    v.away = aliveAdvs(s).filter(a => raidAway(s, a)).map(a => a.name);   /* 111-2 ③ */
    if (TV7(s)) v.absent = aliveAdvs(s).filter(a => !defs.includes(a)).map(a => { const sc = a.train && a.train.k === 'scout';   /* 180절 (42-526): 그날 못 오는 사람과 까닭 — 새 셈이 아니라 raidDefs에 없는 사람(「모험가 세우기」의 서지 못하는 사람과 같은 셈) [임시 글] */
      return { id: a.id, name: a.name, why: a.state === 'injured' ? `부상 ${Math.max(1, Math.ceil(((a.untilT != null ? a.untilT : a.until * BPW(s)) - s.tick) / BPW(s)))}주` : `${sc ? (a.train.op ? '작전' : '정찰') : a.state === 'train' ? '수행' : '원정'}이 침공 뒤에 끝남` }; });
    v.ready = defs.length; v.favN = fav ? defs.filter(a => fav.includes(a.core)).length : null; v.odds = R.scout >= 1 && R.odds != null ? Math.round(R.odds * 100) : null;
    if (K.rt) rtScout(s, v, R, K);   /* 198절 바 */
    v.lack = !fav ? null : v.favN === 0 ? `${v.favCls.join(' · ')}${J(v.favCls[v.favCls.length - 1], '이', '가').slice(v.favCls[v.favCls.length - 1].length)} 없습니다` : v.ready < R.n ? `그날 싸울 수 있는 사람이 ${v.ready}명뿐입니다` : null;   // [임시] 모자란 것의 글
    v.roster = aliveAdvs(s).map(a => ({ id: a.id, name: a.name, cls: a.cls, lv: a.lv, fav: !!(fav && fav.includes(a.core)), ready: defs.includes(a), scouting: !!(a.train && a.train.k === 'scout'), onOp: !!(a.train && a.train.op), p: Math.round(scoutP(s, a, R.scout) * 100), why: raidScoutWhy(s, a.id) })).sort((x, y) => (y.fav - x.fav) || (y.lv - x.lv));
    if (RC(s).lines) { const P = (R.place || {}), pr = R.pred || null; v.lines = { open: raidPlaceOpen(s), wait: R.st === 'place', max: RLV(s, 'lineMax', 4), names: LINE_NAME, place: P, brk: pr && R.scout >= 1 ? pr.brk.map(x => Math.round(x * 100)) : null, dist: pr && R.scout >= 1 ? { full: Math.round(pr.full * 100), narrow: Math.round(pr.narrow * 100), lose: Math.round(pr.lose * 100) } : null, opensAt: R.at != null ? R.at * BPW(s) - RLV(s, 'placeLead', 30) : null }; for (const r of v.roster) r.line = P[r.id] != null ? P[r.id] : null;
      if (K.rt) { const V = RTV(s), core = id => (s.advs.find(a => a.id === id) || {}).core; for (const r of v.roster) r.melee = V.reach[core(r.id)] === 0; v.roster.sort((x, y) => (y.melee - x.melee) || (y.lv - x.lv)); v.lines.names = RT_LINE; v.lines.hold = [0, 1, 2].map(L => v.roster.reduce((t, r) => t + (r.line === L && r.ready ? V.block[core(r.id)] : 0), 0)); } }   /* 198절 마: 근접 먼저 · 붙잡는 수 */   /* 109절 6: 배치 화면의 재료 — 선마다 뚫릴 확률은 정찰 1단계 뒤 */
    return v;
  }
  function autoMain(s) { const M = mainOf(s); if (M.state === 'offer' && mainPredict(s) >= MAIN_CFG.autoAccept) mainAccept(s); }   // 검증용: 예상 승률이 autoAccept 이상이면 받음 (시뮬레이터와 같은 규칙)

  // ---------- 2026-11-27 바닥 ① 엔진과 시간 (명세 1장): 규칙이 박자마다 나아감. 한 주 = time.beatsPerDay × daysPerWeek = 70박자 ----------
  const BPW = s => { const T = s.cfg.time || {}; return (T.beatsPerDay || 10) * (T.daysPerWeek || 7); };
  // 2026-12-03 70절 1장 · 결정 41-11: 원정의 시계 — 「걸음」(한 주 time,tripStepsPerWeek 30 · 1배속 1초) · 마을의 시계는 「박자」(한 주 70) 그대로. 설정이 없으면 걸음 = 박자(옛 판)
  const SPW = s => { const T = s.cfg.time || {}; return T.tripStepsPerWeek || BPW(s); };
  const stepsToBeats = (s, n) => n * BPW(s) / SPW(s);   // 시-E: 어림의 걸음을 마을 박자로 바꿔 기한과 견줌 (이 한 곳에서만)
  function stepBeat(s) {
    if (battleLive(s)) return;   // 침공을 보는 동안 시간은 멈춤 (107절: 작은 침공도)
    const W = BPW(s); if (s.tick == null) s.tick = s.week * W;
    if (s.tick % W === 0 && s.calT !== s.tick) {     // 2. 주가 바뀌는 박자: 달력의 일 (게시판 종이는 아직 옛 방식 — 매주 게시 · 만료)
      if (!s.tailPending) {
        expireQuests(s); gqWeekly(s); carWeekly(s); rareWeekly(s); shopWeekly(s);
        bossCheck(s);      // 2026-11-27 바닥 5 (③-J): 보스 종이
        boardFill(s);      // 2026-11-27 바닥 5 (③-C): F급 틀마다 한 장 (게시판에도 없고 원정 중도 아닌 틀)
        generateQuests(s); // 옛 종이 — 새 틀이 있는 F급은 건너뜀 (E급 이상만)
        returns(s, 'week');   // 주 단위의 옛 원정 (리퀘스트 · 던전 · 상단 · 튜토리얼)
        mainWeekly(s);
        growWeekly(s);   /* 108절 3: 8주보다 오래된 「오른 까닭」을 지움 */
        raidWeekly(s);   /* 107절 1 (raid,on 1): 작은 침공의 예고 · 날 — 끝 침공 다음 */
        if (battleLive(s)) { s.tailPending = true; return; }   // 화면에서 침공을 보는 중: 나머지는 침공이 끝난 뒤 stepWeekTail로
      }
      tutTick(s);   // 80절: 「끝」은 주의 꼬리(신입 · 리퀘스트 · 손님) 앞에서 닫음 — 9주의 첫 박자부터 열림
      stepWeekTail(s);
    }
    tutInBeat(s);         // 101절: 아직 문 밖인 튜토리얼 모험가의 풂(화면 없이 도는 판)
    lobbyBeat(s);         // 92절 원정의 시계: 로비의 떠남 · 돌아옴 (trip,door 0이면 아무것도 안 함)
    nqBeat(s);            // 2026-11-27 바닥 5: 새 의뢰의 원정이 칸을 한 박자 지남 (끝나면 그 자리에서 정산)
    returns(s, 'beat');   // 3 · 4. 옛 게시판 원정의 귀환 (미리 셈한 결과 · 떠난 때부터 70박자)
    ptsHeldBeat(s);       // 102절: 돌아온 사람의 정해 둔 점수 (같은 박자에 다시 떠나기 전에)
    bossTick(s);          // 2026-11-30 보스의 예약: 모였으면 준비에 들어감
    reqBeat(s);           // 81절 리-규-B: 「보내기」를 누른 리퀘스트 — 모였으면 바로 떠남 (req,nw 1일 때만)
    launchPend(s);        // 준비를 마친 파티가 떠남
    for (const a of s.advs) if (a.alive && a.state === 'injured') { if (a.untilT == null) a.untilT = (a.until || 0) * W; if (s.tick >= a.untilT) { a.state = 'town'; a.sub = 'idle'; a.until = 0; a.untilT = null; a.readyT = s.tick; a.lookT = s.tick; } }   // 5. 부상이 끝남
    trainTick(s);         // 2026-12-01 61절 수-F: 수행을 마침
    raidBeat(s);          /* 107절 3: 정찰에서 돌아옴(raid,on 1일 때만) */
    rsvBeat(s);           /* 163절: 예약한 사람이 돌아오면 바로 떠남 · 저절로 취소 */
    ptsHeldBeat(s);       // 102절: 부상 · 수행에서 돌아온 사람
    regen(s);             // 6. 길드 안의 회복
    attachScan(s);        // 2026-12-01 60절 칸-B: 애착의 칸을 넘는 순간
    if (F2ON(s)) f2Beat(s);   /* 113절 가-2: 훈련 시설 — 놀 거리(funBeat)가 먼저 */
    funBeat(s);           // 2026-11-30 넘김 글 32절: 재미 — 줄어듦 · 장식이 스밈 · 놀기 · 마을 나들이
    tutTick(s);           // 80절 튜-규-B · C: 튜토리얼의 걸음 (끝났는지 · 다음을 열 때인지)
    beatLook(s);          // 7. 길드 안 사람들의 다음 걸음
    if ((s.tick + 1) % W === 0) weekDrinks(s);   // 주의 끝: 술 (그 주에 길드에 남은 사람)
    s.tick++;             // 8.
    if (s.tick % W === 0) { s.week++; if (s.week % WPM === 0) monthly(s); }
  }
  function stepWeek(s) {   // 껍데기: 다음 주가 바뀌는 박자까지 stepBeat (검사 · 도구 · 자동 플레이가 지금처럼 부름)
    const W = BPW(s); if (s.tick == null) s.tick = s.week * W;
    const end = (Math.floor(s.tick / W) + 1) * W;
    while (s.tick < end) { if (battleLive(s)) return; stepBeat(s); }
  }
  function regen(s) {     // ①-E: 길드에 있는 모든 사람(쉼 · 기다림 · 준비 중 포함)은 박자마다 최대치의 adv.regenPerBeat씩 참. 벽난로가 있으면 deco.hearthRegen 배. 부상 중은 차지 않음
    const r = (s.cfg.adv.regenPerBeat || 0) * (hasDeco(s, 'fireplace') ? (s.cfg.deco.hearthRegen || 1) : 1); if (r <= 0) return;
    for (const a of s.advs) {
      if (!a.alive || a.state !== 'town') continue;
      if (a.hpMax == null) maxOf(s, a);
      if (a.hp < a.hpMax) a.hp = Math.min(a.hpMax, a.hp + a.hpMax * r);
      if (a.mp < a.mpMax) a.mp = Math.min(a.mpMax, a.mp + a.mpMax * r);
    }
  }
  // ---------- 2026-11-30 「재미」 (넘김 글 32절 · 결정 기록 25절 · 글 규칙 9절) — 모험가마다 숨은 수치 0 ~ 100. 화면에 숫자 · 막대를 보이지 않음 ----------
  //   값은 모두 [임시 · 조정] (결정 기록 25-12). 하루 = 10박자 · 2026-11-30 36절 지시 3(27-10 · 27-12): 술 1G +10 · 다트 2G +40 · 마을 나들이 6G
  const FUN = { day: 10, townDay: 5, questDay: 10, line: [30, 50, 70], stop: 10, low: 10, outBeats: 10, outCost: 6,
    toys: { drink: { price: 1, gain: 10 }, darts: { price: 2, gain: 40, deco: 'darts' }, map: { price: 0, gain: 5, deco: 'map' }, trophy: { price: 0, gain: 5, deco: 'trophy' } },
    seep: ['plant', 'bench', 'locker', 'boardDeco', 'banner', 'fireplace'], drunkMax: 2 };
  const FUN_SAY = {   // 글 규칙 9절 (사용자가 고름 2026-11-30)
    bored: ['좀 심심한데… 뭐 할 거 없나.', '일만 했더니 머리가 굳었어. 좀 풀어야겠다.', '아, 몸이 근질근질해! 재밌는 거 없어?', '놀고는 싶은데… 돈 안 드는 걸로.', '오늘은 좀 놀자. 번 돈은 쓰라고 있는 거지!', '…따분하군.', '누구 나랑 놀 사람? 심심해 죽겠어!'],
    drink: ['크으, 이 맛에 일하지!', '한 잔만 더. 진짜 딱 한 잔만.', '일 끝나고 마시는 술이 제일이야.'],
    darts: ['좋아, 한가운데!', '아, 빗나갔네… 한 판 더!', '누구 나랑 한 판 붙을래?'],
    map: ['여기, 여기! 내가 지난번에 갔던 데야.', '이 숲 너머엔 뭐가 있을까….', '다음엔 저쪽으로 가 보고 싶네.'],
    trophy: ['언젠가 내 것도 저기 올려야지.', '이건 누가 따 온 거야? 대단한데.', '볼 때마다 뿌듯하단 말이지.'],
    full: ['아, 잘 놀았다! 이제 일하러 가 볼까.', '이제 좀 살 것 같네.', '충분히 쉬었어. 다음 일 보자.'],
    out: ['여기선 더 못 놀겠어. 마을에 좀 다녀올게.', '도저히 못 참겠다. 마을 주점이나 가야지.', '잠깐 놀다 올게. 찾지 마!'],
    back: ['다녀왔어! 마을 주점도 나쁘지 않던데?', '아, 잘 놀았다. 돈은 좀 썼지만….', '역시 놀 땐 놀아야 해. 이제 일하자.'] };
  function funSay(s, a, key, list) {   // 한 사람이 같은 줄을 연달아 말하지 않음 · 대사는 s.funSay에 쌓고 로비(actors.js)가 꺼내 말풍선으로 (겹치면 건너뜀)
    let L = (list || FUN_SAY[key].map((t, i) => i)).filter(i => FUN_SAY[key][i] !== a.funLast); if (!L.length) L = list || [0];
    const t = FUN_SAY[key][L[Math.floor(s.R() * L.length)]]; a.funLast = t;
    const q = s.funSay = s.funSay || []; q.push({ id: a.id, text: t }); if (q.length > 20) q.shift();
  }
  function funBoredLine(a) {   // 7절 「고르는 법」 1: 보통이 아닌 성향 가운데 하나 · 셋이 모두 보통이면 1번
    const L = []; if (a.risk === 0) L.push(1); if (a.risk === 2) L.push(2); if (a.spend === 0) L.push(3); if (a.spend === 2) L.push(4); if (a.social === 0) L.push(5); if (a.social === 2) L.push(6);
    return L.length ? L : [0];
  }
  function funPick(s, a) {   // 오늘 쓸 수 있는 놀 거리 (한 사람이 하루에 한 번 · 술꾼은 술만 하루 두 잔)
    const day = Math.floor(s.tick / FUN.day), cd = a.funCD = a.funCD || {}, ok = k => { const T = FUN.toys[k]; return (!T.deco || hasDeco(s, T.deco)) && (a.wallet || 0) >= T.price; };
    if (a.quirk === 'drunk') { if (a.drkD !== day) { a.drkD = day; a.drkN = 0; } return a.drkN < FUN.drunkMax && ok('drink') ? 'drink' : null; }   // 25-13: 늘 술부터 · 술만
    const fresh = k => !(cd[k] != null && s.tick < cd[k]);
    const order = a.spend === 0 ? ['map', 'trophy', 'drink', 'darts'] : ['darts', 'drink', 'map', 'trophy'];   // 절약: 돈이 안 드는 것부터 [임시: 돈 드는 것은 싼 것부터] · 보통 · 낭비: 돈 드는 것부터
    return order.find(k => fresh(k) && ok(k)) || null;
  }
  function funBeat(s) {
    const per = FUN.day, seepN = FUN.seep.filter(id => hasDeco(s, id)).length, st = s.stats;
    for (const a of s.advs) {
      if (!a.alive) continue; if (a.fun == null) a.fun = 100;
      if (a.state === 'train' || (lobGone(a) && a.state === 'town' /* 211절 (K-117): 정찰 · 작전에 나간 동안도 수행처럼 */)) continue;   /* 114-6 (113절 물음 2 · 42-276): 수행 동안에는 재미가 줄지도 차지도 않음 [임시] — 돌아오면 떠날 때 그대로 */
      if (a.state === 'away') {   // 마을 나들이에서 돌아옴 (25-7)
        if (a.outT === LEAVING && !(a.lob && [a.lob.cur].concat(a.lob.run).some(z => z && z.k === 'stroll'))) a.outT = s.tick + outDoor(s);   /* 220절: 문으로 가던 걸음이 끊긴 사람(정찰 · 방어전 등)도 돌아올 때가 정해지게 */
        if (s.tick >= (a.outT || 0) && !(TV7(s) && a.lob && !a.lob.out && a.lob.run.some(st => st.k === 'stroll') || a.lob && a.lob.cur && a.lob.cur.k === 'stroll') /* 213절 나: 문을 나가기 전에는 돌아오지 않음 */) { a.state = 'town'; a.sub = 'idle'; a.fun = 100; a.funPlay = false; a.readyT = s.tick; a.lookT = s.tick; funSay(s, a, 'back', a.outPaid > 0 ? [0, 1, 2] : [0, 2]); }   // 라-5는 돈을 못 쓴 사람에게 안 나옴
        continue;
      }
      a.fun = Math.max(0, a.fun - (a.state === 'quest' ? FUN.questDay : FUN.townDay) / per);   // 수행 · 부상 중은 길드와 같게 [임시]
      if (a.state !== 'town') continue;
      if (seepN) a.fun = Math.min(100, a.fun + seepN / per);   // 25-9: 장식 하나마다 하루 +1
      if (a.sub === 'prep') continue;
      const toy = funPick(s, a);
      if (a.fun < FUN.low && !toy && TV7(s) && TD(s) && !lobRest(a)) continue;   /* 220절 나 [출발값]: 나들이는 제 자리에서 쉬는 사람에게만 — 문으로 들어오는 중 · 줄 · 보고 중이면 자리에 앉은 뒤에 */
      if (a.fun < FUN.low && !toy) {   // 25-7: 바닥나고 더 놀 수 없으면 하루 동안 마을로
        const pay = Math.min(FUN.outCost, Math.max(0, a.wallet || 0)); a.wallet -= pay; a.outPaid = pay;
        a.state = 'away'; a.outT = s.tick + FUN.outBeats; if (lobStroll(s, a)) a.outT = LEAVING;   /* 213절 나: 문으로 걸어 나감 · 220절 나: 돌아올 때는 문을 나간 때 정해짐(lobEnd의 stroll) — 끈 판은 전과 같이 지금부터 */ a.funPlay = false; st.funOut = (st.funOut || 0) + 1; st.funOutG = (st.funOutG || 0) + pay; a.funOutN = (a.funOutN || 0) + 1;
        funSay(s, a, 'out'); continue;
      }
      if (!a.funPlay && a.fun < FUN.line[a.spend != null ? a.spend : 1]) { a.funPlay = true; funSay(s, a, 'bored', funBoredLine(a)); }
      if (!a.funPlay) continue;
      if (100 - a.fun < FUN.stop || !toy) { a.funPlay = false; continue; }   // 덜 찼어도 오늘 쓸 것이 없으면 멈춤
      const T = FUN.toys[toy]; a.wallet -= T.price; s.gold += T.price; s.month.tavern += T.price; a.funSpent = (a.funSpent || 0) + T.price; st.funIn = (st.funIn || 0) + T.price;
      if (toy === 'drink') { if (TD(s) && a.lob && !a.lob.busy && !a.lob.cur && !a.lob.run.length) lobDrink(s, a);   /* 92절: 술 주문도 같은 줄(42-175) */ s.month.drinks = (s.month.drinks || 0) + 1; (s.drinks = s.drinks || []).includes(a.id) || s.drinks.push(a.id); if (a.quirk === 'drunk') { a.drkN++; if (a.drkN === 2) a.drk2D = Math.floor(s.tick / per); } }
      else if (toy === 'darts') s.month.darts = (s.month.darts || 0) + 1;
      if (a.quirk !== 'drunk') a.funCD[toy] = s.tick + per;
      a.fun = Math.min(100, a.fun + T.gain); a.lookT = Math.max(a.lookT || 0, s.tick + 1);   // 한 번 노는 데 1박자 — 그 박자에는 게시판을 보지 않음
      st.funPlays = (st.funPlays || 0) + 1;
      if (100 - a.fun < FUN.stop) { a.funPlay = false; funSay(s, a, 'full'); }
      else funSay(s, a, toy, toy === 'darts' && a.social === 0 ? [0, 1] : null);   // 나-6은 독불장군에게 안 나옴
    }
  }
  // ---------- 2026-11-30 바닥 ⑤-A 봇 셋 (넘김 글 31절 지시 2 · 35절 · 명세 ⑤-A) — 재기용. 주가 바뀔 때 한 번 부름 ----------
  //   idle 가만히: 테이블만(도구가 첫 주에 autoPlace) · 메인 리퀘스트 · 보스에 가장 센 셋. 돈은 쓰지 않음
  //   manage 경영: 지금의 자동 플레이 + 경고 카드의 Lv 2 이상 종이를 뗌 + 열린 가장 높은 레벨의 종이가 2주째 안 붙은 틀을 금고가 그 값의 3배 넘을 때 주문
  //   heart 마음: 경영 + 계약할 수 있으면 기본 조건으로 계약 + 계약한 사람을 열린 가장 높은 레벨의 종이에 지명(q.only — 봇만 씀, 게임 화면에는 아직 없는 길)
  function botStep(s, kind) {
    if (!s._noLog) Object.defineProperty(s, '_noLog', { value: true, writable: true, enumerable: false });   // 77절 타-규-D: 봇 판은 걸음의 기록을 켜지 않음(빠르기 · 저장에 실리지 않는 표지)
    if (kind === 'idle') { autoMain(s); autoBoss(s); return; }
    if (TD(s) && !tutR(s) && !upg(s, '접수대') && s.gold >= upgCost(s, '접수대') + TV(s, 'upKeep', 100)) upgrade(s, '접수대');   // 96절 (42-188 · D-25 ㉱): 봇이 접수대 업그레이드를 삼 — 튜토리얼 뒤 · 사고 나서 trip,upKeep(100)G 남을 때
    botGuest(s);   // 63절 5장
    autoRequests(s);
    const TOWN = tutMenu(s, 'town'), FACM = tutMenu(s, 'fac');   // 80절 튜-규-D: 그 메뉴가 열린 뒤에만 (대장간 · 선물 = 마을 · 소재 · 시설 · 장식 · 수행 = 시설)
    if (TOWN) botEnhance(s);   // 48절 강-L
    if (kind === 'heart' && TOWN) botGift(s);   // 50절 봇-A: 마음 봇만 선물을 사고 줌
    if (kind === 'heart' && TOWN) botBuyGive(s);   // 54절 봇-A: 마음 봇만 사서 건넴
    if (RTON(s) && (kind === 'manage' || kind === 'heart')) rtBot(s);   /* 187절: 방향 고르기 · 건설 자리의 건물 · 188절 나: 정비대 · 약초 시설(botFac) · 훈련 시설(f2Bot)보다 먼저 */
    if (FACM) { botAg(s); botFac(s); }   // 56절 봇-A · 봇-B: 경영 · 마음 봇이 소재를 건네고 시설을 놓음 (57절: 한스에게도)
    if ((kind === 'manage' || kind === 'heart') && FACM) botDeco(s);   // 57절 봇-B · 결정 40-8 (5-28): 마음 봇도 벤치를 놓음 — 봇의 손뿐
    if (FACM && F2ON(s) && (kind === 'manage' || kind === 'heart')) f2Bot(s);
    if (kind === 'manage' || kind === 'heart') ftBot(s);   /* 117절 봇: 방어 건물 (fort,on 판만) */   /* 113절 봇: 훈련 시설 · 레벨 (허수아비 놓기도 여기에 합침) */
    if (FACM) botTrain(s, kind);   // 61절 봇-A · 봇-B
    botPrize(s);   // 62절 5장
    if (NWQ(s)) {
      for (const w of (s.warn || []).slice()) if (w.lv >= 2) withdrawQuest(s, w.qid);
      const B = s.botSeen = s.botSeen || {};
      const facSave = FAC.some(f => { const F = facOf(s, f.id); return F.open && !F.placed && s.gold < facPrice(s, f.id); });   // 57절 0번 [임시]: 열린 시설이 있으면 금고가 그 값이 될 때까지 의뢰서를 주문하지 않음 (봇의 차례만)
      for (const f of FRD.frames) { const V = qlvOf(s, f.id), lv = V.lv || 1;
        if (s.board.some(q => q.nw && q.tid === f.id && q.lv === lv) || s.active.some(x => x.nw && x.q.tid === f.id && x.q.lv === lv)) { B[f.id] = s.week; continue; }
        if (B[f.id] == null) B[f.id] = s.week;
        const rw = RPL(s) * lv;
        if (s.week - B[f.id] >= 2 && s.gold > rw * 3 && !facSave && !nqOrderWhy(s, f.id, lv)) { nqOrder(s, f.id, lv); B[f.id] = s.week; } }
    }
    if (kind === 'heart') {
      if (contractOpen(s)) for (const a of s.advs) if (a.alive && !a.contract && !contractWhy(s, a)) contractPropose(s, a.id);
      for (const q of s.board) if (q.nw && q.botOnly) { q.only = null; q.botOnly = false; }
      const C = s.advs.filter(a => a.alive && a.contract && a.state === 'town');
      const P = s.board.filter(q => q.nw && q.gq == null).sort((x, y) => y.lv - x.lv);
      for (const a of C) { const q = P.find(z => z.only == null); if (!q) break; q.only = a.id; q.botOnly = true; }
    }
  }
  function botPrize(s) {   // 62절 5장 — 고를 것은 맨 앞(굼바의 무기 = 레벨이 가장 높은 사람의 직업 것 · 탐험가의 장신구 = 그 사람의 주력) · 레어 장비 · 비전서 · 별의 조각은 레벨이 가장 높은 사람에게 (무기는 직업이 맞는 사람) · 나머지는 창고에 · 도구의 run.prize0이면 주지 않음(확-3 견줌)
    const top = () => s.advs.filter(a => a.alive && a.state === 'town').sort((x, y) => y.lv - x.lv || x.id - y.id);
    const P = s.picks || [];
    while (P.length) { const p = P[0], T = top()[0] || s.advs.filter(a => a.alive).sort((x, y) => y.lv - x.lv)[0]; const v = p.kind === 'rareW' ? GEAR_T[0][T ? T.core : 0] : p.kind === 'rareA' ? (T ? T.core : 0) : p.opts[0]; if (!pickTake(s, 0, v).ok) break; }
    if (s.cfg.run && s.cfg.run.prize0) return;
    for (const id of Object.keys(s.gearInv || {})) { if (!/^rare_/.test(id) || !(s.gearInv[id] > 0)) continue; const R = rareInfo(id), a = top().find(b => R.k !== 0 || b.core === R.core); if (a) rareGive(s, a.id, id); }
    for (const id of ['x_book_pierce', 'x_star']) { if (!((s.gifts || {})[id] > 0)) continue; const L = top(); for (const b of L) { if (itemUse(s, id, { aid: b.id }).ok) break; } }
  }
  function botTrain(s, kind) {   // 61절 5장 — 봇-A: 경영 봇은 시설 셋을 모두 놓은 뒤 금고가 값 + 100G 이상이면 첫 허수아비 (둘째는 안 놓음) · 봇-B: 빈 자리가 있고 금고가 값 + 50G 이상이면 주력이 높이에 못 미치는 사람 가운데 주력이 가장 낮은 사람을 그 주력의 수행에
    const C = TC(s); if (!C.on) return;
    if (kind === 'manage' && !F2ON(s) && !placedN(s, 'dummy') && FAC.every(f => facOf(s, f.id).placed) && s.gold >= decoPrice(s, 'dummy') + 100) {
      const G = grid(); let spot = null; for (let y = LN - 1; y >= 0 && !spot; y--) for (let x = LN - 1; x >= 0 && !spot; x--) if (G.floor[y][x] === 0 && placeOk(s, 'dummy', { gx: x, gy: y })) spot = { gx: x, gy: y };
      if (spot) placeBuy(s, 'dummy', spot); }
    if (!F2ON(s) && !placedN(s, 'dummy')) return;   /* 113절 가-6: 허수아비와 상관없이 */
    while (trainBusyN(s) < (TV7(s) ? TV7_BOT(s) : trainSeats(s))) {   /* 162절 가: V7은 자리가 없어도 봇은 지금처럼 둘까지 */
      const L = s.advs.filter(a => a.alive && a.state === 'town' && !a.train).map(a => { const T = TRAIN[a.core], lv = trainLvOf(s, T.k); return { a, T, lv, cap: C.cap[lv - 1], pr: C.price[lv - 1] }; })
        .filter(o => o.a.stats[o.T.stat] < o.cap && !trainWhy(s, o.a.id, o.T.k) && s.gold >= o.pr + 50).sort((x, y) => x.a.stats[x.T.stat] - y.a.stats[y.T.stat] || x.a.id - y.a.id);
      if (!L.length) break; trainSend(s, L[0].a.id, L[0].T.k); }
  }
  function beatLook(s) {  // 7: 쉼 · 기다림이 끝난 사람, 그리고 다음 일을 고를 차례가 된 사람 (쉬기를 먼저 마친 사람부터 · 1-3)
    const A = s.cfg.adv, W = BPW(s);
    for (const a of s.advs) {
      if (!a.alive || a.state !== 'town') continue;
      if (a.sub === 'rest' && a.hp >= a.hpMax - 1e-9 && a.mp >= a.mpMax - 1e-9) { a.sub = 'idle'; a.readyT = s.tick; a.lookT = s.tick; }
      else if (a.sub === 'wait' && s.tick >= (a.waitT || 0)) { a.sub = 'idle'; a.lookT = s.tick; }
    }
    if (goBlocked(s) || (s.tut && s.tut.noGo) || tutNoGo(s)) return;   // 침공 1주 전 · 튜토리얼의 출발 막기
    const turn = s.advs.filter(a => a.alive && a.state === 'town' && (a.sub || 'idle') === 'idle' && s.tick >= (a.lookT || 0) && !reqReserved(s, a) && !lobBusy(a));   /* 92절: 보고 · 등록 · 술 주문 중은 아직 없음 */
    if (!turn.length) return;
    turn.sort((x, y) => (x.readyT || 0) - (y.readyT || 0));
    for (const a of turn) {
      if (!a.alive || a.state !== 'town' || (a.sub || 'idle') !== 'idle') continue;   // 앞사람의 동료가 되어 이미 떠남
      const pool = s.advs.filter(b => b.alive && b.state === 'town' && ['idle', 'wait', 'rest'].includes(b.sub || 'idle') && !reqReserved(s, b) && !lobBusy(b));
      if (departOne(s, a, pool)) continue;
      if (a.qkW === s.week && a.qkS) { a.lookT = (s.week + 1) * W; continue; }   // 버릇(늦잠 · 비): 이번 주는 게시판 의뢰를 맡지 않음
      if (a.idle === 'mates') { a.sub = 'wait'; a.waitT = s.tick + (A.waitBeats || 0); }   // 동료가 없음 → 하루 기다렸다가 다시 (1-3)
      else a.lookT = s.tick + (A.relookBeats || 0);   // 갈 것이 없음 → 하루 뒤에 다시 (박자마다 다시 셈하지 않음)
    }
  }
  // 명성 방문 (2026-11-17 결정: 5마다, progression_v1 2-2 · HUD '다음 모험가까지 명성 N'과 같은 규칙): 명성이 fameStep의 배수(5 · 10 · 15…)에 처음 닿을 때마다 1명.
  //   상한(길드 등급별)이 차 있으면 기다렸다가 자리가 나면(승급 등) 옴. 명성이 깎였다가 다시 올라도 같은 칸은 한 번만. 예전 저장은 지금 명성까지는 이미 온 것으로 봄
  const fameStepOf = s => { const st = (s.cfg.adv || {}).fameStep; return Array.isArray(st) ? (st[Math.min(s.grade, st.length - 1)] || st[st.length - 1]) : st; };   // 지금 등급의 명성 간격
  function fameNextOf(s) { if (s.fameNext == null) { const st = fameStepOf(s) || 5; s.fameNext = (Math.floor((s.fame || 0) / st) + 1) * st; } return s.fameNext; }   // 다음 모험가가 오는 명성 (예전 저장은 지금 명성 다음 칸부터)
  function fameArrivals(s) {
    if (tutR(s) || tutEndW(s, 1)) { if ((s.cfg.adv || {}).byPop) popNextOf(s); return; }   // 82절 자: seq 판의 신입은 「끝」 + 1주부터 · 80절 튜-규-E: 두 달 동안 신입 · 찾아온 사람 없음 — 인구의 칸(popNext)은 시작 때 정해 두고 밀지 않음 → 9주에 바로 옴 (지금 판처럼 첫 주에 칸을 정함)
    const st = (s.cfg.adv || {}).fameStep; if (!st) return;
    { const z = (s.cfg.adv || {}).zeroFameVisit || 0; if (z && (s.fame || 0) === 0 && s.week > 0 && s.week % z === 0 && s.advs.filter(x => x.alive).length < advCap(s)) spawnAdv(s, {}); }   // 2026-11-17 대책 ②: 명성 0인 동안 8주마다 1명 방문
    if ((s.cfg.adv || {}).byPop) { popArrivals(s); return; }   // 2026-12-01 63절 때-E: 인구로 옴 — 명성의 칸으로는 오지 않음 (명성 0의 방문 · 튜토리얼의 신입은 그대로)
    // 2026-11-18 결정 32: 등급별 명성 간격(F 6 · E 10 [임시]) · 상한이 차 있을 때 닿은 칸은 넘김(대기 없음 → 승급 때 몰려오지 않음)
    const nx = fameNextOf(s);
    while ((s.fame || 0) >= s.fameNext) { if (s.advs.filter(x => x.alive).length < advCap(s)) spawnAdv(s, {}); else if ((s.cfg.adv || {}).fameSkip === 0) break; else s.fameSkip = (s.fameSkip || 0) + 1; s.fameNext += fameStepOf(s); }   // adv.fameSkip 0 = 예전처럼 자리가 날 때까지 기다림
  }
  // ---------- 2026-12-01 63절 신입 2: 인구로 옴 · 길드 평균 − 2까지의 레벨 · 찾아온 손님 · 방출 (명세 `개발명세_V6_신입_2026-12-01.md`) ----------
  const NC = s => s.cfg.adv || {};
  // 1-고침 (34-5 · 계-A ~ 계-F): 인구의 계단 둘 — 처음 popFirstN 사람은 인구가 popStep명 늘 때마다 · 그 뒤는 popRate만큼 늘 때마다
  const bannerK = s => hasDeco(s, 'banner') ? (NC(s).bannerStep != null ? NC(s).bannerStep : 1) : 1;
  function popCameOf(s) { if (s.popCame == null) s.popCame = Math.max(0, aliveAdvs(s).length - (NC(s).startCount || 2)); return s.popCame; }   // 계-A (예전 저장: 지금 사람 수 − 처음 사람 수)
  const popFirst = s => popCameOf(s) < (NC(s).popFirstN != null ? NC(s).popFirstN : 6);
  const popStepOf = s => Math.max(1, Math.ceil((NC(s).popStep || 25) * bannerK(s)));   // 계-B · 계-E: 첫 계단의 칸 (현수막 × 0.8 · 올림 · 1 아래 없음)
  const popRateOf = s => (NC(s).popRate != null ? NC(s).popRate : 0.2) * bannerK(s);   // 계-C · 계-E
  function popAdvance(s, from) { s.popBase = s.pop || 0; s.popNext = popFirst(s) ? from + popStepOf(s) : (s.pop || 0) * (1 + popRateOf(s)); }   // 첫 계단은 앞 칸에서 · 둘째 계단은 그때의 인구에서
  function popNextOf(s) { if (s.popNext == null) popAdvance(s, s.pop || 0); return s.popNext; }   // 시작 값 = 지금(판을 시작할 때)의 인구 + popStep
  const fameRefOf = s => { const F = NC(s).fameRef; return Array.isArray(F) ? (F[Math.min(s.grade, F.length - 1)] || F[F.length - 1]) : (F || 664); };   // 사-B · 사-C (E급 이상은 F급 값 [임시])
  const expRateOf = (s, fame) => Math.min(0.8, Math.max(0.1, (fame != null ? fame : (s.fame || 0)) / fameRefOf(s)));   // 사-B
  function newcomerTop(s) { const A = aliveAdvs(s); if (!A.length) return 1; const avg = A.reduce((t, a) => t + a.lv, 0) / A.length; return Math.max(1, Math.floor(avg) - (NC(s).lvGap != null ? NC(s).lvGap : 2)); }   // 사-A
  function newcomerRoll(s) {   // 사-B · 사-D: 경험자 = 범위의 위 절반 · 풋내기 = 아래 절반 (위 끝이 1이면 모두 Lv 1)
    const hi = newcomerTop(s), exp = s.R() < expRateOf(s), u = s.R();
    if (hi <= 1) return { lv: 1, exp };
    const mid = Math.floor((hi + 1) / 2), lo = exp ? mid + 1 : 1, top = exp ? hi : mid;
    return { lv: lo + Math.min(top - lo, Math.floor(u * (top - lo + 1))), exp };
  }
  function newcomerInfo(s) { return { need: Math.max(0, Math.ceil(popNextOf(s) - (s.pop || 0))), expRate: expRateOf(s), top: newcomerTop(s), step: Math.max(1, popNextOf(s) - (s.popBase != null ? s.popBase : (s.pop || 0))), stair: popFirst(s) ? 1 : 2, came: popCameOf(s), guest: s.guest ? s.guest.adv : null }; }   // 화면: 「다음 신입까지 n명」 · 「경험자가 올 확률 n%」
  function popArrivals(s) {   // 때-B · 손-A ~ 손-C · 손-E
    guestArrive(s);
    if (s.guest && s.week >= s.guest.until) { const g = s.guest.adv; s.guest = null; log(s, `찾아왔던 ${J(g.name, '이', '가')} 길드를 떠났습니다.`, 'grow'); /* [임시 글] */ (s.stats.guest = s.stats.guest || { n: 0, take: 0, pass: 0, left: 0 }).left++; }   // 손-E: 한 주 머물다 감 (그 주에 찬 칸은 손-C로 지나간 뒤)
  }
  function guestArrive(s) {
    const nx = popNextOf(s); if ((s.pop || 0) < nx) return;
    if (s.guest) { popAdvance(s, nx); return; }   // 손-C: 손님이 있는 동안 찬 칸은 지나감 [임시] (사람 수에는 세지 않음)
    s.popCame = popCameOf(s) + 1; popAdvance(s, nx);   // 계-A: 인구 칸으로 온 사람 (손님도 셈) · 한 주에 한 칸 — 첫 계단에서 여러 칸을 넘었으면 다음 주에 또
    const R = newcomerRoll(s), o = { lv: R.lv, exp: R.exp };
    if (aliveAdvs(s).length < advCap(s)) { spawnAdv(s, o); return; }   // 손-A
    const g = spawnAdv(s, Object.assign(o, { guest: true }));   // 손-B
    s.guest = { adv: g, until: s.week + 1, at: s.week };
    (s.stats.guest = s.stats.guest || { n: 0, take: 0, pass: 0, left: 0 }).n++;
    log(s, `길드에 자리가 없어, 찾아온 ${g.cls} ${J(g.name, '이', '가')} 한 주 동안 머뭅니다. (Lv ${g.lv})`, 'arrive');   // [임시 글]
  }
  function dismissWhy(s, aid) {   // 방-A → null이면 내보낼 수 있음 · away(길드에 없음 · 수행 중 · 준비 중) · last(마지막 한 사람) · tut(튜토리얼이 끝나기 전의 두 사람 · 85절) · owner(그 사람의 리퀘스트 · 승급 시험이 열려 있음)
    const a = s.advs.find(x => x.id === aid); if (!a || !a.alive) return 'away';
    if (lobBusy(a)) return 'away';   // 92절: 돌아와 보고하는 중 · 등록 · 술 주문 중
    if (a.state === 'quest' || a.train || a.sub === 'prep' || reqReserved(s, a) || reqOf(s).open.some(r => r.state === 'active' && r.party.includes(a.id)) || Object.values(s.boss || {}).some(B => ['wait', 'prep', 'away'].includes(B.state) && (B.plan || []).includes(a.id))) return 'away';
    if (s.tutR && !s.tutR.end && (a.id === s.tutR.wid || a.id === s.tutR.aid)) return 'tut';   // 85절 P-19: 튜토리얼이 끝나기 전의 두 사람(T6 · T7이 「두 사람이 모두 로비에」를 기다림) [임시 자리 — away 뒤 · last 앞]
    if (aliveAdvs(s).length <= 1) return 'last';
    if (reqOf(s).open.some(r => r.who === a.id && (r.wish || r.trial))) return 'owner';
    return null;
  }
  function dismissCost(s) { const f0 = s.fame || 0, f1 = Math.max(0, f0 * (1 - (NC(s).dismissFame != null ? NC(s).dismissFame : 0.1))); return { fame: [f0, f1], expRate: [expRateOf(s, f0), expRateOf(s, f1)] }; }   // 방-B: 화면이 미리 보임
  function dismiss(s, aid, how) {   // 방-A ~ 방-E
    const why = dismissWhy(s, aid); if (why) return { ok: false, why };
    const a = s.advs.find(x => x.id === aid), C = dismissCost(s);
    s.fame = C.fame[1];   // 방-B: 지금 명성의 10%를 잃음 [조정] · 0 아래로 내리지 않음
    const back = []; if (a.rareW) back.push(a.rareW.id || 'rare_w_' + GEAR_T[0][a.core]); if (a.rareA) back.push(a.rareA.id || 'rare_a_' + a.rareA.stat);   // 방-C: 레어 장비만 창고로 [임시]
    if (back.length) { s.gearInv = s.gearInv || {}; for (const id of back) s.gearInv[id] = (s.gearInv[id] || 0) + 1; delete a.rareW; delete a.rareA; }
    a.alive = false; a.gone = 'dismiss'; a.goneW = s.week; a.state = 'town'; a.sub = 'idle';
    if (a.career) a.career.push({ week: s.week, text: '길드를 떠남 (방출)' });
    if (s.rel) for (const k of Object.keys(s.rel)) { const [i, j] = k.split('-').map(Number); if (i === a.id || j === a.id) delete s.rel[k]; }   // 방-E: 사이와 짝을 지움
    (s.left = s.left || []).push({ name: a.name, lv: a.lv, week: s.week, cls: a.cls, how: how || 'dismiss' });
    const D = s.stats.dismiss = s.stats.dismiss || { n: 0, fame: 0, at: [] }; D.n++; D.fame += C.fame[0] - C.fame[1]; D.at.push({ w: s.week, f0: C.fame[0], f1: C.fame[1], e0: C.expRate[0], e1: C.expRate[1], lv: a.lv, how: how || 'dismiss' });
    log(s, `${J(a.name, '이', '가')} 길드를 떠났습니다.`, 'grow', { who: [a.name] });   // [임시 글]
    return { ok: true, fame: C.fame, back };
  }
  function guestTake(s, aid) {   // 손-D: 내보낼 사람을 방출하고 손님이 합류
    if (!s.guest) return { ok: false, why: 'none' };
    const r = dismiss(s, aid, 'guest'); if (!r.ok) return r;
    const g = s.guest.adv; s.guest = null;
    Object.assign(g, { joined: s.week, readyT: s.tick || 0, lookT: s.tick || 0, state: 'town', sub: 'idle' });
    s.advs.push(g); s.stats.guest.take++;
    log(s, `${g.cls} ${J(g.name, '이', '가')} 길드에 들어왔습니다.${g.quirk ? ` (버릇: ${qkName(g.quirk)})` : ''}`, 'arrive', { who: [g.name] });
    return { ok: true, adv: g, fame: r.fame };
  }
  function guestPass(s) {   // 손-E: 바로 보냄 · 그 칸은 다시 오지 않음
    if (!s.guest) return { ok: false, why: 'none' };
    const g = s.guest.adv; s.guest = null; s.stats.guest.pass++;
    log(s, `찾아왔던 ${J(g.name, '을', '를')} 돌려보냈습니다.`, 'grow');   // [임시 글]
    return { ok: true };
  }
  function botGuest(s) {   // 5장: 손님의 레벨이 가장 낮은 사람보다 2 이상 높고 그 사람의 애착이 40 아래면 바꿈 · 아니면 보냄
    if (!s.guest) return; const g = s.guest.adv, L = aliveAdvs(s).filter(a => !dismissWhy(s, a.id)).sort((x, y) => x.lv - y.lv || x.attach - y.attach), m = L[0];
    if (m && g.lv >= m.lv + 2 && m.attach < 40) guestTake(s, m.id); else guestPass(s);
  }
  // ---------- 2026-12-02 66절 마을 손님 (명세 `개발명세_V6_마을_손님_2026-12-02.md` · 책 06 · 27-5 · 27-7 · 36절) — 주사위를 쓰지 않음 ----------
  const TW = s => s.cfg.town || {};
  const CUST_ORDER = ['kitchen', 'kitchen', 'kitchen', 'kitchen', 'kitchen', 'kitchen', 'fac_forge', 'fac_forge', 'fac_herb', 'fac_seer'];   // 수-B: 열 사람마다 끼니 6 · 손질 2 · 약 1 · 점 1 [임시 · 36-2]
  const TOWNC = ['f_req_townc1', 'f_req_townc2', 'f_req_townc3'];   // 부-C [임시]
  const custLedger = s => s.month.cust = s.month.cust || { came: 0, served: 0, gold: 0, by: {}, miss: {} };
  const firstBossDone = s => [0, 1, 2, 3, 4].filter(g => ((s.boss || {})[g] || {}).state === 'done').length;
  function townOpenCheck(s) {   // 열-A ~ 열-C: 첫 보스 다섯 가운데 town,custKey를 해내면 엶 (옛 저장도 다음 주에)
    if (s.townOpen || !TW(s).custOn || firstBossDone(s) < (TW(s).custKey || 3)) return;
    s.townOpen = true; s.townOpenW = s.week;
    log(s, '바르톨 촌장: 이제 마을 사람들도 길드를 써도 되겠군. 내가 말해 두지.', 'unlock');   // [임시 글]
  }
  function custDish(s) {   // 고-C → { dish, price } 또는 { why }
    const MC = mealCookOn(s), E = s.cfg.econ, Q = s.cfg.quest, ip = innPrice(s), purse = ip * (TW(s).custPurse || 2), DT = s.dishTown || {};
    if (MO(s)) {   // 5-25 식-D: 계단으로 가름 — 기본은 여관 값 안 · 간판 · 고급은 한 번에 쓰는 돈 안 · 윗 계단 → 싼 것 · 「마을 사람에게 팔기」가 꺼진 것은 건너뜀 (고급은 처음 꺼짐)
      const on = d => dishTownOn(s, d), C = DISH.filter(d => s.dishes[d.name] && !d.dungeon && on(d)).map(d => ({ d, p: menuOf(s, d).price, tier: tierOf(d) }));
      if (s.sign && martaLv(s) >= 2) { const d = DISH.find(x => x.name === s.sign.dish); if (d && s.dishes[d.name] && on(d)) C.push({ d, p: candPrice(s, { d, sign: true }), tier: 2, sign: true }); }
      if (!C.length) return { why: 'off' };
      const pr = C.filter(x => { const f = feltPrice(s, 'kitchen', x.p); return x.tier === 1 ? f <= ip : f <= purse; }); if (!pr.length) return { why: 'pricey' };
      const ok = pr.filter(x => stockOf(s, x.d) > 0); if (!ok.length) { const b = pr.find(x => x.tier === 1) || pr[0]; kLackAdd(s, lackOf(s, b.d), b.d.name); return { why: 'soldout' }; }
      ok.sort((x, y) => y.tier - x.tier || x.p - y.p); return { dish: ok[0].d, price: ok[0].p, tier: ok[0].tier };
    }
    const L = DISH.filter(d => (s.dishes || {})[d.name]); if (!L.length) return { why: 'off' };
    const on = L.filter(d => DT[d.name] !== false); if (!on.length) return { why: 'off' };
    const priced = on.map(d => ({ d, p: MC ? menuOf(s, d).price : Q.reward[d.g] * E.mealPriceRate })).filter(x => { const f = feltPrice(s, 'kitchen', x.p); return x.d.g <= 1 ? f <= ip : f <= purse; });
    if (!priced.length) return { why: 'pricey' };
    const ok = priced.filter(x => !MC || stockOf(s, x.d) > 0); if (!ok.length) return { why: 'soldout' };
    ok.sort((x, y) => y.d.g - x.d.g || x.p - y.p); return { dish: ok[0].d, price: ok[0].p };
  }
  function custFacItem(s, fid) {   // 고-D · 고-E → { id, price } 또는 { why } — 켜진 품목을 차례로 돌아가며 하나 [임시]
    const F = facOf(s, fid), ip = innPrice(s), lim = fid === 'fac_seer' ? ip * (TW(s).custPurse || 2) : ip, uses = (s.cfg.fac || {}).matUses || 1;
    const ids = PREP.filter(p => p.fac === fid && F.items[p.id] && F.items[p.id].on && F.items[p.id].town !== false).map(p => p.id); if (!ids.length) return { why: 'off' };
    const id = ids[(F.custI || 0) % ids.length]; F.custI = (F.custI || 0) + 1;
    const price = F.items[id].price; if (feltPrice(s, fid, price) > lim) return { why: 'pricey' };
    const D = PREP_BY[id], h = (F.half || {})[id] || 0; if (h % uses === 0 && ((s.mats || {})[D.mat] || 0) < 1) return { why: 'soldout' };   // 차-C: 이번 판매가 소재를 쓰는 차례인데 없음
    return { id, price };
  }
  function custWeek(s) {   // 수-A ~ 차-E: 주가 바뀌는 박자 · 그 주의 모험가가 모두 쓴 뒤 (s.seatUsed를 비우기 전)
    if (s.tutR && (tutR(s) || (s.tutR.seq ? tutEndW(s, 3) : s.week < 10))) return;   // 80절 튜-규-E · H: 튜토리얼 판의 마을 손님은 11주(s.week 10)부터 · 82절 자: seq 판은 「끝」 + 3주부터
    if (!TW(s).custOn) return; townOpenCheck(s); if (!s.townOpen) return;
    s.custCarry = (s.custCarry || 0) + (s.pop || 0) * (TW(s).custRate || 0); const n = Math.floor(s.custCarry + 1e-9); s.custCarry -= n;   // 수-A: 소수는 쌓음
    const C = custLedger(s), E = s.cfg.econ, MC = mealCookOn(s), dummy = { wallet: Infinity }, st = s.stats.cust = s.stats.cust || { came: 0, served: 0, gold: 0, by: {}, miss: {} };
    for (let i = 0; i < n; i++) {
      const fid = CUST_ORDER[(s.custIdx || 0) % CUST_ORDER.length]; s.custIdx = (s.custIdx || 0) + 1;
      if (fid !== 'kitchen' && !facPlaced(s, fid)) continue;   // 수-B: 그 시설이 없으면 마을 가게로 (세지 않음)
      C.came++; st.came++; const miss = w => { C.miss[w] = (C.miss[w] || 0) + 1; st.miss[w] = (st.miss[w] || 0) + 1; };
      if (fid === 'kitchen') {
        if ((s.seatUsed || 0) >= seatsOf(s)) { miss('full'); continue; }   // 차-B
        const r = custDish(s); if (!r.dish) { miss(r.why); continue; }
        s.seatUsed++; facUseAdd(s, 'kitchen'); if (MC) takeBowl(s, r.dish); if (r.tier) kTierAdd(s, r.tier);
        const inc = (MC ? r.price : r.price * E.mealMargin); s.gold += inc; s.month.meal += inc; C.gold += inc; st.gold += inc;
      } else {
        const r = custFacItem(s, fid); if (!r.id) { miss(r.why); continue; }
        prepPayFac(s, dummy, r.id, r.price); C.gold += r.price; st.gold += r.price;   // 차-E: 금고 · s.month.fac · facUseAdd (몸에 남는 몫과 상관없음)
      }
      C.served++; C.by[fid] = (C.by[fid] || 0) + 1; s.custReqN = (s.custReqN || 0) + 1;   // 부-A
      st.served++; st.by[fid] = (st.by[fid] || 0) + 1;
    }
    townReqCheck(s);
  }
  function townReqCheck(s) {   // 부-A · 부-B: town,custReq마다 하나 · 리퀘스트 장 · 한 번에 하나
    const need = TW(s).custReq || 30, R = reqOf(s); if ((s.custReqN || 0) < need || R.open.some(r => r.townc)) return;
    const key = TOWNC[(s.custReqI || 0) % TOWNC.length], d = NQ_BY[key]; if (!d) return;
    s.custReqI = (s.custReqI || 0) + 1; s.custReqN -= need;
    const r = { id: 'r' + (R.next++), key, state: 'open', stage: 1, party: [], refused: {}, at: s.week, isNew: true, fails: 0, townc: true };
    R.open.push(r); (s.stats.townReq = s.stats.townReq || { n: 0, at: [] }).n++; s.stats.townReq.at.push(s.week);
    reqLog(s, r, 'req', `${J(reqGiver(s, r), '이', '가')} 마을의 부탁을 맡겼습니다: 「${reqName(s, r)}」`);   // [임시 글]
  }
  function stepWeekTail(s) {   // 주가 바뀌는 박자의 나머지 (침공이 끝난 뒤 화면이 이어 부르기도 함)
    if (s.tick == null) s.tick = s.week * BPW(s);
    if (s.calT === s.tick) return;
    s.calT = s.tick; s.tailPending = false;
    for (const a of s.advs) if (a.alive && a.state === 'town') maxOf(s, a);   // 최대치를 다시 잼 (장비 · 레벨)
    fameArrivals(s);
    custWeek(s);   // 66절 차-A: 그 주의 모험가가 모두 쓴 뒤 · 자리를 비우기 전
    s.seatUsed = 0;   // 이번 주 식사한 좌석 수
    contractWeekly(s);   // 계약 모험가: 근무 주 세기 · 끝난 계약 정산 (경제 개편 V2 3단계)
    resWeekly(s);     // 2026-11-19 V4 3단계: 사냥터 · 채집지 개체수 회복 · 너무 많으면 피해
    mktWeekly(s);     // 2026-11-19 V4 2단계: 소재 시세 (바깥 공급 · 마을 소비)
    kitchenWeekly(s); // 2026-11-19 V4 1단계: 식당이 이번 주 팔 그릇을 만듦 (재료 소모 · 양념 구매)
    dgWeekly(s);      // 2026-11-20 던전: 12주에 열림 · 레어 장신구 주인 확인
    dgTail(s);        // 2026-11-20 던전: 예약 파티 출발 (리퀘스트 · 게시판보다 먼저)
    settleWeekly(s);  // 2026-12-01 60절 칸-F: 정착한 사람의 소재
    reqWeekly(s);     // 리퀘스트: 등장 판정 · 설치 요청 확인 · 지명 파티 출발(게시판보다 먼저)
    departures(s);   // 2026-11-27: 표시만. 출발은 박자마다(beatLook) — 튜토리얼의 출발 막기(s.tut.noGo)도 거기서 봄
  }
  function dateLabel(w) { const y = Math.floor(w / WPY) + 1, m = Math.floor((w % WPY) / WPM) + 1, wk = (w % WPM) + 1; return `${y}년차 ${m}월 ${wk}주`; }

  const api = { live: false, reqSorted, dgWhy, dgLaunch, dgPlan, dgChoose, dgPending, dgLean, dgCancel, dgOdds, dgCraftWhy, dgCraft, dgGive, dgItems, dgOn, dgDef, hintPeek, hintSaid, reqIsCombat, reqPartyRange, mealBuffOf, POT_BAG, potAttGot, potInfo, potWhy, potBrew, potGiveWhy, potGive, craftInfo, craftWhy, smithCraft, giftItems, gearType, MEM, memOf, memSaid, relOf, relTier, relAdd, remember, qlvOf, tutPost, tutLaunch, tutSpawn, tutEnter, tutReq, handEst, nqUnk, TD, lobbyP, lobbySeats, lobbyOf, lobbyDesk, tripLeaving, LEAVING, tutCheck, tutDone, tutMenu, tutTick, tutNoGo, TUT_K, tutAck, tutPass, TUT_SEQ, eqOf, eqNext, EQ_NAME, smithWhy, smithGift, mainNeed, MONof, prepKitOld, facLv, feltPrice, nearOf, decoNear, facHelp, decoForm, FORM, keepAdd, AG, FAC, COIN, agStage, agInfo, agGiveWhy, agGive, facWhy, facPrice, facSet, prepGot, innPrice, priceFeel, prepBudget, prepMiss, PREP: PREP.filter(p => !p.up), PREP_ALL: PREP, UP_OF, upCat, ag3On, PREP_SAY, nqEstWith, shopHas, shopNext, wishOf, buyGiveWhy, smithBuyGive, eqItems, fameStepOf, fameNextOf, orderSources, orderPrice, orderWhy, orderPlace, orderCancel, orderBonus, consignBuy, econSplit, rateOf, questFee, feeOptions, setGradeFee, setQuestFee, needsMoney, questEff, matSellPrice, matBuyPrice, sellMats, autoSell, contractOpen, contractWhy, contractTermsWhy, contractEval, contractPropose, contractDefault, earnMonthly, cActive, cCallsLeft, cPastEnd, reqWaitOf, reqReserved, mainStart, mainNextWave, mainBuy, mainLiveView, mainPotPrice, MAIN_CFG, mainView, mainAccept, mainPredict, mainBlocked, autoMain, scoutFee, NQ, NQ_BY, QLINES, REQ_CFG, SEASON_NAME, seasonOf, reqOf, reqView, reqHints, reqProgress, reqLock, reqNeed, reqCanPay, reqGive, reqRefuse, reqNomList, reqNominate, reqSendWhy, reqSend, reqLaunchTut, reqUnsend, reqPredict, reqChance, reqMeets, reqCheck, reqName, reqGiver, reqPartyOf, autoRequests, HOUSE_SLOTS, housingCap, autoPlace, hasDeco, seatsOf, DECO, DECO_BY, placeOk, placeBuy, decoPrice, GIFTS, giftAmount, giftShown, giftWhy, giftGive, giftBuy, likeHint, likeOf, giftPrice, enhWhy, smithEnhance, enhChance, enhBonusOf, gearName, enhLv, enhSync, capOf, unlockReward, placeMove, placeDestroy, placedN, cellsOf, tablesOf, lobbyGrid: grid, expireWeeks, stepBeat, BPW, hpFrac, mpFrac, maxOf, afterReturn, statGain, mileBonus, gainXp, tryGradeUp, SAVE_VER, upgrade, upg, upgCost, facCost, UPG, advCap, CLASS2, CLASS3, ATTACH_TITLE, attachTier, lvCapOf, growthOf, promoOptions, decidePromotion, finalStat, serialize, deserialize, GR, STATS, CLASS1, QTYPE, RISK, SPEND, SOCIAL, WPM, WPY, FAC_COST, newGame, stepWeek, setFilter, withdrawQuest, build, debugSetGrade, successP, questP, isCombat, boardQuota, FILTER_W, FILTER_NAME, filterLevel, openGrades, cook, autoCook, debugKitchen, DISH, dateLabel, boardCap, feeRate, spawnAdv, log };
  Object.assign(api, { SPW, stepsToBeats, MONfor, MONq, RQN, reqQuestNw });   // 81절: 리퀘스트의 종이 · 그 종이의 몬스터 표 (화면이 읽을 것)   // 70절: 화면이 읽을 것 — 한 주의 걸음 · 걸음 → 박자 · 종이 Lv의 몬스터 표(Lv 배수 · 갈래마다의 공격)
  Object.assign(api, { botStep, nqOrder, nqOrderWhy, nqPrice: (s, lv) => RPL(s) * lv, raidAutoPlace, mainPotPrice, bossSend, bossSendWhy, bossCancel, bossTick, autoBoss, bossCheck, makePaper, boardFill, nqPick, nqEst, nqStatus, nqLaunchT: (s, q, party) => nqLaunch(s, q, party), nqUnitsT: (s, party, x) => nqUnits(s, party, x), qkSkipT: (s, a) => qkSkip(s, a), mainWeeklyT: s => mainWeekly(s), mainRunT: s => mainRun(s), launchPartyT: (s, q, party, pp) => launchParty(s, q, party, pp), reqQuestT: (s, r) => reqQuest(s, r), returnsT: (s, mode) => returns(s, mode), facWagesT: s => facWages(s), prepPayFacT: (s, m, id, price) => prepPayFac(s, m, id, price), nqBeatT: s => nqBeat(s), nqEnd });   // 2026-11-27 바닥 5: 시험 도구용
  Object.assign(api, { attachStep, attachInfo, ASTEP, wishOf60 });   // 60절 7장
  Object.assign(api, { itemUse, pickTake, rareInfo, rareWhy, rareGive, bossPrizeT: (s, b) => bossPrize(s, b) });   // 62절 8장
  Object.assign(api, { trainNm, feeOn, feeBase0, potOn: POT, potView, POT_TYPE, potMulT: potMul, bossSwapSend, reqSwapSend, rsvLeave, raidSwap, trainSwap, rsvBackG, bossTaken, rsvOn: RSV, rsvPrepOn: RSVP, rsvEstT, prepCand, rsvLabel, rsvAwayTxt, raidRsvWhy, raidReserve, raidRsvCancel, trainRsvWhy, trainReserve, trainRsvCancel, rsvBeatT: s => rsvBeat(s), TRAIN, trainSeats, trainV7: TV7, trainLvOf, trainWhy, trainSend, mileGive, milePending, trainTickT: s => trainTick(s), trialOpenT: (s, a) => trialOpen(s, a, 1) });   // 61절 8장
  function dishTownSet(s, name, on) { const D = s.dishTown = s.dishTown || {}, d = DISH.find(x => x.name === name); if (on) { if (tierOf(d) === 3) D[name] = true; else delete D[name]; } else D[name] = false; return true; }   // 5-25: 고급 요리는 처음 꺼짐이라 켤 때 true로 남김
  const dishTownOn = (s, d) => { const v = (s.dishTown || {})[d.name]; return v === true || (v !== false && tierOf(d) !== 3); };   // 66절 고-F: 요리마다 마을 사람에게 팔기 (처음 켜짐)
  Object.assign(api, { mealOrderOn: MO, tierOf, takeBowl, potStock, spiceBuy, martaGive, martaGiveWhy, martaLv, martaOf, MARTA_G1, MARTA_G2, signSet, signWhy, lackOf, mealCands, candPrice, dishTownOn, SPICE_IDS: [...SPICE] });   // 5-25 묶음 「라」
  Object.assign(api, { rareDrop, trainGainTxt, custDish, custFacItem, townOpenCheck, dishTownSet });   // 66절   // B-7
  Object.assign(api, { newcomerInfo, newcomerRoll, popNextOf, dismiss, dismissWhy, dismissCost, guestTake, guestPass });   // 63절 신입 2
  Object.assign(api, { live: false, wakeGo, MEM, memOf, memSaid, relOf, relTier, relAdd, remember, qlvOf, tutPost, tutLaunch, tutSpawn, tutReq, handEst, nqUnk, TD, lobbyP, lobbySeats, lobbyOf, lobbyDesk, tripLeaving, LEAVING, tutCheck, tutDone, tutMenu, tutTick, tutNoGo, TUT_K, tutAck, tutPass, TUT_SEQ, eqOf, eqNext, EQ_NAME, smithWhy, smithGift, fameStepOf, fameNextOf, orderSources, gqOn, gqMax, gqSrc, gqUnitBase, gqBase, gqRange, gqWeekOpts, gqWhy, gqPlace, gqCancel, gqOpen, autoGq, GQ_KIND, gqKindOpen, gqSrcK, gqBaseK, gqRangeK, gqLabel, gqPlaceName, scoutOn, sellTh, setBuyRate, setBuyGold, isStaple, canMarket, buyGoldOf, buyGoldMax, CARS, carOn, carState, carHere, carOpenList, carSell, carPrice, carBuy, carWarePrice, carTalk, carEscort, carLastMult, carRelLv, consN, consWant, orderPrice, orderWhy, orderPlace, orderCancel, orderBonus, orderEdit, questEta, matBase, mktLogOf: (s, id) => ((s.mktLog || {})[id] || []), reqReserve, setMenuLeft, salePrice, oldBowl, consignFeeOf, contractMinPay, resBand, resOf, baseMatOf, matPrice, mktMult, mktTrend, matPol, polRate, setMatPol, sellPreview, mktWeekly, orderLive, orderPriceOf, orderBiasOf, orderMultOpts, autoOrders, feeLock, SPICE, menuOf, setMenu, dishBase, priceK, stockOf, dishCost, shopPrice, kitchenWeekly, consignBuy, econSplit, rateOf, questFee, feeOptions, setGradeFee, setQuestFee, needsMoney, questEff, matSellPrice, matBuyPrice, sellMats, autoSell, contractOpen, contractWhy, contractTermsWhy, contractEval, contractPropose, contractDefault, earnMonthly, cActive, cCallsLeft, cPastEnd, reqWaitOf, reqReserved, mainStart, mainNextWave, mainBuy, mainLiveView, mainPotPrice, MAIN_CFG, mainView, mainAccept, mainPredict, mainBlocked, autoMain, scoutFee, NQ, NQ_BY, QLINES, REQ_CFG, SEASON_NAME, seasonOf, reqOf, reqView, reqHints, reqProgress, reqLock, reqNeed, reqCanPay, reqGive, reqRefuse, reqNomList, reqNominate, reqSendWhy, reqSend, reqLaunchTut, reqUnsend, reqPredict, reqChance, reqMeets, reqCheck, reqName, reqGiver, reqPartyOf, autoRequests, HOUSE_SLOTS, housingCap, autoPlace, hasDeco, seatsOf, DECO, DECO_BY, placeOk, placeBuy, capOf, unlockReward, placeMove, placeDestroy, placedN, cellsOf, tablesOf, lobbyGrid: grid, expireWeeks, stepBeat, BPW, hpFrac, mpFrac, maxOf, afterReturn, statGain, mileBonus, gainXp, tryGradeUp, SAVE_VER, upgrade, upg, upgCost, facCost, UPG, advCap, CLASS2, CLASS3, ATTACH_TITLE, attachTier, lvCapOf, growthOf, promoOptions, decidePromotion, finalStat, serialize, deserialize, GR, STATS, CLASS1, QTYPE, RISK, SPEND, SOCIAL, WPM, WPY, FAC_COST, newGame, stepWeek, setFilter, withdrawQuest, build, debugSetGrade, successP, questP, isCombat, boardQuota, FILTER_W, FILTER_NAME, filterLevel, openGrades, cook, autoCook, debugKitchen, DISH, dateLabel, boardCap, feeRate, spawnAdv, log });   // 2026-11-20 main 병합: 시장 · 길드 의뢰 · 상단 쪽 API
  Object.assign(api, { PLON, PLC, planOf, planCap, planWhy, planSet, planFee, planView, planFillT: s => planFill(s) });   // 106절 V7 의뢰 편성 (plan,on)
  Object.assign(api, { SK2D, SK2_SRC, SK2_WHY, SK2_TN, SK2_TAG, sk2Icon, SK2ON, SK2C, sk2Ensure, skillAdd, skillNext, sk2Cnt, sk2Env });   /* 115절 */
  Object.assign(api, { RTON, RTcore: CB && CB.RT, rtMap, rtMapOf, rtPick, rtBuildWhy, rtBuild, rtGiftWhy, rtGift, rtRaze, rtView, rtPot, rtFix, rtFixNo, rtBarEnd: s => barMaxOf(s) /* 222절 나: 「방책 고치기」로 채울 수 있는 끝 */, rtSpecT: rtSpec, rtFightT: rtFight, rtRngT: rtRng, RT_DIR, RT_DIFF, RT_HERD, RT_TR, RT_B, rtLvCap, rtEnsure, rtOdds, rtPredJob, RT_LINE, rtScreen: false, rtLive, rtLiveStep, rtLiveGo, rtLiveEnd, RT_TRN, rtPotPrice: () => mainPotPrice(), barFixMat: s => RLV(s, 'barFixMat', 4) });   /* 187절 */
  Object.assign(api, { f2MonthT: s => f2Month(s), f2BeatT: s => f2Beat(s), f2Pick, F2ON, f2View, f2LvWhy, f2LvUp, f2Upkeep, f2Gain, f2Of, F2_NEW, F2_STNM, reqWeeks: r => ((NQ_BY[r.key] || {}).weeks) || 1, raidLate, raidAway, RON, RC, RAID_K, raidOf, raidCfg, raidView, raidScoutWhy, raidScout, raidPredict, raidBlocked, battleLive, raidWeeklyT: s => raidWeekly(s), raidRunT: s => raidRun(s), raidStartT: s => raidStart(s), mainFightT: (s, defs, R, C) => mainFight(s, defs, R, C), raidDefsT: (s, all) => raidDefs(s, all) });   // 107절 V7 작은 침공 (raid,on)
  Object.assign(api, { GON, GRC, growOf, growGuild, growStat, growLvUpT: (s, a) => growLvUp(s, a, s.cfg.growth) });   // 108절 V7 성장 (grow,on)
  Object.assign(api, { SKY2ON, SK2Y, sky2Reach });   /* 119절 */
  Object.assign(api, { FTON, FTC, FT_IDS, FT_NAME, ftLv, ftVal, ftWhy, ftBuy, ftView, ftBot, barMaxOf, townMaxOf });   /* 117절 */
  Object.assign(api, { LINE_NAME, raidPlaceOpen, raidPlaceWhy, raidPlace, raidBegin, raidPlaceFor, raidFixBar, raidLineView, raidPredLines, raidLineRunT: (s, P) => raidLineRun(s, P), raidLineWaveT: (s, run, C, R, log) => raidLineWave(s, run, C, R, log) });   // 109절 V7 방어선 (raid,lines)
  Object.assign(api, { ROPS, OPS, raidOpP, raidOpWhy, raidOp, raidOpView });   // 110절 V7 사전 작전 (raid,ops)
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.GuildGame = api;
})(this);
