'use strict';
// 정밀 분석 2차 — 견줄 판들 (2026-12-07 아키). 봇의 손 하나를 빼거나(경영 봇에서) 더한(마음 봇의 손을 경영 봇에) 판. 게임 파일은 그대로 · 읽을 때만 바꿔 끼움
const off = head => [[head, head.replace('{', '{ return;')]];   // 머리의 「{」 바로 뒤에 넣음 — 줄 끝의 주석 뒤에 붙이면 주석이 되어 아무것도 안 바뀜(12-07 첫 판에서 그렇게 됨 · 값이 기준과 똑같아 알아챔)
module.exports = {
  base: {},
  noReq:      { label: '리퀘스트를 하지 않음', patch: [['    autoMain(s); autoBoss(s);   // 2026-11-27 바닥 5: 보스에는 가장 센 셋\n', '    autoMain(s); autoBoss(s); return;   // 견줌: 보스 · 침공은 그대로 두고 리퀘스트만 뺌 (첫 판은 함수 머리에서 돌려보내 보스까지 꺼졌음 — 가만히 봇과 견줘 알아챔)\n']] },
  noEnh:      { label: '강화를 하지 않음', patch: off('  function botEnhance(s) {   // 강-L') },
  noAg:       { label: '소재를 건네지 않음(시설 · 가게가 안 열림)', patch: off('  function botAg(s) {   // 56절 봇-A') },
  noFac:      { label: '시설 셋을 놓지 않음', patch: off('  function botFac(s) {   // 56절 봇-B') },
  noDeco:     { label: '장식(사물함 · 벤치)을 놓지 않음', patch: off('  function botDeco(s) {   // 57절 봇-B') },
  noTrain:    { label: '수행을 보내지 않음', patch: off('  function botTrain(s, kind) {   // 61절 5장') },
  noPrize:    { label: '보스의 보상을 고르지도 주지도 않음', patch: off('  function botPrize(s) {   // 62절 5장') },
  noWithdraw: { label: '위험한 의뢰서를 떼지 않음', patch: [['for (const w of (s.warn || []).slice()) if (w.lv >= 2) withdrawQuest(s, w.qid);', '']] },
  noOrder:    { label: '의뢰서를 주문하지 않음', patch: [['!nqOrderWhy(s, f.id, lv)) { nqOrder(s, f.id, lv); B[f.id] = s.week; }', '!nqOrderWhy(s, f.id, lv)) { }']] },
  guestNone:  { label: '찾아온 사람을 늘 돌려보냄', patch: [['if (m && g.lv >= m.lv + 2 && m.attach < 40) guestTake(s, m.id); else guestPass(s);', 'guestPass(s);']] },
  guestAll:   { label: '찾아온 사람을 늘 받음(가장 약한 사람과 바꿈)', patch: [['if (m && g.lv >= m.lv + 2 && m.attach < 40) guestTake(s, m.id); else guestPass(s);', 'if (m) guestTake(s, m.id); else guestPass(s);']] },
  bossWeak:   { label: '보스에 가장 약한 셋을 보냄', patch: [["&& !reqReserved(s, a)).sort((x, y) => y.lv - x.lv || (y.hp / (y.hpMax || 1)) - (x.hp / (x.hpMax || 1))).slice(0, 3);\n      if (P.length >= 3 && P.every(a => a.hp >= (a.hpMax || 0) * 0.9)) bossSend", "&& !reqReserved(s, a)).sort((x, y) => x.lv - y.lv || (y.hp / (y.hpMax || 1)) - (x.hp / (x.hpMax || 1))).slice(0, 3);\n      if (P.length >= 3 && P.every(a => a.hp >= (a.hpMax || 0) * 0.9)) bossSend"], ["a.state !== 'injured' && !reqReserved(s, a)).sort((x, y) => y.lv - x.lv).slice(0, 3);", "a.state !== 'injured' && !reqReserved(s, a)).sort((x, y) => x.lv - y.lv).slice(0, 3);"]] },
  bossNoRes:  { label: '보스를 예약하지 않음(셋이 길드에 모였을 때만)', patch: [["if (B.state !== 'open') continue;   // 5-24 · 결정 38", "continue;   // 5-24 · 결정 38"]] },
  mainNow:    { label: '침공을 오는 대로 받음(예상 승률을 보지 않음)', patch: [['autoAccept: 0.6', 'autoAccept: 0']] },
  mainSafe:   { label: '침공을 예상 승률 90%부터 받음', patch: [['autoAccept: 0.6', 'autoAccept: 0.9']] },
  mileOff:    { label: '고비의 점수를 나누지 않고 둠', cfg: D => { D.growth.mileAuto = 0; } },
  noCook:     { label: '요리를 하지 않음 · 달마다 자리를 놓지 않음', noCook: true },
  fee10:      { label: '수수료를 10%로(기본 20%)', start: (g, Gm) => { for (let k = 0; k < 7; k++) Gm.setGradeFee(g, k, 0.1); } },
  fee05:      { label: '수수료를 5%로', start: (g, Gm) => { for (let k = 0; k < 7; k++) Gm.setGradeFee(g, k, 0.05); } },
  addGift:    { label: '+ 선물을 사서 줌(마음 봇의 손)', patch: [["if (kind === 'heart') botGift(s);", 'botGift(s);']] },
  addBuyGive: { label: '+ 장비를 사서 건넴(마음 봇의 손)', patch: [["if (kind === 'heart') botBuyGive(s);", 'botBuyGive(s);']] },
  addContract:{ label: '+ 계약 · 지명(마음 봇의 손)', patch: [["    if (kind === 'heart') {\n      if (contractOpen(s))", "    if (true) {\n      if (contractOpen(s))"]] },
};
