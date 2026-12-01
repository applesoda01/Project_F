// 대장간 창 (2026-11-18, 시안 smith2 사용자 확인) — 마을 지도에서 대장간(해금 뒤)을 누르면 열림
// 진열대: 길드 등급까지 무기 · 방어구 · 장신구를 1개씩 따로 판매 (모험가가 매달 소지금으로 1칸씩 삼) + 최근 손님
// 만들기 (2026-11-19 사용자 A안 · 시안 smith_craft_v3): 창고 소재 + 공임 → 길드 장비 창고 (GuildGame.smithCraft)
// 선물: 장비 창고에서 모험가 칸에 맞는 장비를 줌 (GuildGame.smithGift) — 금화로 사서 주기는 없앰 · 강화: 잠김 (2단계)
(function (root) {
  'use strict';
  const Smithy = {};
  let tab = 'shop', box = null, say = null;
  const GR = ['F', 'E', 'D', 'C', 'B', 'A', 'S'], CLS = ['전사', '궁수', '마법사', '성직자', '도적'];
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const G = () => root.GuildGame, S = () => (Smithy.getS ? Smithy.getS() : null);
  const josa = (w, x, y) => { const c = String(w).charCodeAt(String(w).length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? x : y); };
  const ITEMS = () => ((root.GAME_DATA || {}).content || {}).items || [];
  const CB = () => (root.GuildCombat && root.GAME_DATA ? root.GuildCombat.make(root.GAME_DATA) : null);
  const itemOf = (type, g) => ITEMS().find(i => i.kind === 'gear' && i.gtype === type && i.grade === GR[g]);
  // 칸별 장비 종류: 명부의 장비 칸과 같은 짝 (무기 · 방어구 = 전투 계산, 장신구 = 명부 표시와 같음)
  const slotType = (core, k) => { const C = CB(); if (!C) return null; return k === 0 ? C.WEAPON[core] : k === 1 ? C.ARMOR[core] : C.ACC[(core + 2) % 5]; };
  const LINES = {
    shop: ['쇠는 거짓말을 안 하지.<br>뭘 보러 왔나, 길드 양반?', '오늘도 불은 잘 붙었어.<br>천천히 둘러보게.'],
    craft: ['소재만 가져오게.<br>내가 두드려서 쓸 만하게 만들어 주지.', '창고에 굴러다니는 뼛조각도<br>내 손을 거치면 물건이 돼.'],
    made: ['다 됐네. 창고에 넣어 두지.', '좋은 쇠맛이 나는군. 하나 더?'],
    gift: ['마스터가 직접 준다면<br>녀석들도 기운이 나겠지.'],
    gave: ['좋은 물건이야. 잘 쓰라고 전해 주게.', '이건 내가 직접 두드린 거라네.', '손에 맞을 거야. 장담하지.'],
    enh: ['한 자루만 손보는 게 아니야.<br>그 물건을 만드는 내 솜씨가 느는 거지.'],   // 넘김 글 「유키 · 화면」 4-1 (14:08)
    enhDone: ['이미 들고 나간 녀석들 것도<br>불러다 손봐 주지.'],   // 4-1
    enhFail: ['이번엔 안 붙었네.<br>그래도 손은 조금 익었어.'],   // 4-2 (화-7)
    react: [['…고마워요. 아껴 쓸게요.', '이걸 저한테요? 감사합니다.'], ['우와, 마스터! 고마워요!', '이거 진짜 제 거예요?'], ['와아! 다들 이것 좀 봐요! 마스터가 줬어요!', '최고예요, 마스터!']]
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const CSS = `
#smBack{position:absolute;inset:0;background:rgba(30,18,10,.45);z-index:40;pointer-events:auto}
#smPop{position:absolute;left:50%;top:50%;transform:translate(-50%,-48%);width:1300px;height:800px;box-sizing:border-box;--pb:46px;border:var(--pb) solid transparent;border-image:url(assets/ui/pop/panel_paper.png) 60 fill/var(--pb) stretch;filter:drop-shadow(0 12px 24px rgba(0,0,0,.45));color:#3b2a1e;font-size:21px}
#smHead{position:absolute;left:50%;top:-80px;transform:translateX(-50%);min-width:380px;height:76px;display:flex;align-items:center;justify-content:center;background:url(assets/ui/pop/title.png) center/100% 100% no-repeat;font:700 34px MaruBuri,serif;color:#4a2d18;padding:0 60px}
#smX{position:absolute;right:-18px;top:-22px;width:56px;height:56px;border-radius:50%;background:#7a3b26;color:#fbe9cf;font-size:30px;display:flex;align-items:center;justify-content:center;border:3px solid #e4c48e;box-shadow:0 3px 6px rgba(0,0,0,.4);cursor:pointer}
#smL{position:absolute;left:0;top:0;bottom:0;width:380px;overflow:hidden}
#smL img{position:absolute;left:-80px;bottom:-6px;height:580px}
#smSay{position:absolute;left:14px;top:8px;width:330px;z-index:2;background:#fffaf0;border:2px solid #c9a774;border-radius:14px;padding:12px 16px;font-size:20px;line-height:1.45;box-shadow:0 2px 0 #e3cfa8}
#smSay:after{content:'';position:absolute;left:150px;bottom:-14px;border:12px solid transparent;border-top-color:#c9a774;border-bottom:0}
#smSay b{display:block;font-size:16px;color:#8a7258;margin-bottom:2px}
#smSay .re{display:block;margin-top:8px;padding-top:6px;border-top:1px dashed #dcc59c;color:#5a3a22}
#smR{position:absolute;left:400px;right:0;top:0;bottom:0;display:flex;flex-direction:column}
#smTabs{display:flex;gap:8px;border-bottom:3px solid #c9a774;padding-left:6px}
.smT{padding:8px 28px 10px;border-radius:12px 12px 0 0;background:#e6d3ad;color:#7a5f45;font-weight:700;font-size:22px;border:2px solid #c9a774;border-bottom:0;margin-bottom:-3px;cursor:pointer}
.smT.on{background:#fbf1dc;color:#4a2d18;border-bottom:3px solid #fbf1dc}
.smT.lock{opacity:.55;cursor:default}
#smBody{flex:1;padding:14px 10px 0 14px;overflow:hidden;display:flex;flex-direction:column;min-height:0}
.smH{font:700 22px MaruBuri,serif;color:#5a3a22;margin:2px 0 8px;display:flex;align-items:baseline;gap:10px}
.smH small{font-size:17px;font-weight:400;color:#8a7258;font-family:inherit}
.smGold{margin-left:auto;font:700 20px inherit;font-family:inherit;color:#7a4a12;background:#fff3d6;border:2px solid #e2c27a;border-radius:20px;padding:3px 16px}
.shHead,.shGrid{display:grid;grid-template-columns:110px repeat(5,1fr);gap:6px}
.shHead{font-size:15px;color:#8a7258;text-align:center;margin-bottom:4px}
.shGrid{margin-bottom:6px}
.shCat{display:flex;flex-direction:column;justify-content:center;font:700 19px MaruBuri,serif;color:#5a3a22}
.shCat small{font-size:15px;font-weight:400;color:#8a7258;font-family:inherit}
.shIt{background:#fffaf0;border:2px solid #dcc59c;border-radius:10px;padding:3px 4px;text-align:center;font-size:15px;color:#4a3626}
.shIt img{width:38px;height:38px;display:block;margin:0 auto 2px}
.shIt b{display:block;font:700 16px MaruBuri,serif;color:#7a4a12}
.shIt i{font-style:normal;font-size:12px;color:#8a7258}
.shIt.dup{visibility:hidden}
.smLock{display:flex;align-items:center;gap:14px;background:#efe4cf;border:2px dashed #cdb48a;border-radius:12px;padding:6px 16px;color:#9a8670;margin:2px 0 8px}
.gbx{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9px;font:800 20px MaruBuri,serif;color:#fff;background:#8a6a48;box-shadow:inset 0 -3px 0 rgba(0,0,0,.2);flex:none}
.gbx.F{background:#8d7a63}.gbx.E{background:#4f8a5b}.gbx.no{background:#cbb796;color:#fff8}
.smLog{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding-right:6px}
.smL{display:flex;align-items:center;gap:12px;font-size:19px;padding:3px 6px;border-bottom:1px dashed #dcc59c}
.smL em{font-style:normal;color:#8a7258;font-size:16px}
.smF{width:42px;height:42px;border-radius:50%;background-color:#efe2c6;border:2px solid #c9a774;flex:none}
.smNone{color:#9a8670;font-size:18px;padding:8px}
.gfList{flex:1;min-height:0;overflow-y:auto;padding-right:6px}
.gfRow{display:flex;align-items:center;gap:10px;background:#fffaf0;border:2px solid #dcc59c;border-radius:12px;padding:6px 10px;margin-bottom:7px}
.gfN{flex:0 0 120px;min-width:0}.gfN b{font-size:20px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gfN div{font-size:15px;color:#8a7258}
.gfSlot{flex:1;min-width:0;display:flex;align-items:center;gap:6px;background:#f6ecd6;border:1px solid #dcc59c;border-radius:10px;padding:4px 8px}
.gfSlot img{flex:none;width:40px;height:40px}
.gfSlot .e{flex:none;width:40px;height:40px;border:2px dashed #cdb48a;border-radius:8px;display:flex;align-items:center;justify-content:center;color:#b9a385;font-size:12px;white-space:nowrap}
.gfSlot .gbx{width:28px;height:28px;font-size:16px;border-radius:7px}
.gfSlot button{font:700 15px inherit;font-family:inherit;padding:4px 10px;border-radius:8px;border:2px solid #7a4a12;background:linear-gradient(#f3c66b,#d99a32);color:#4a2a08;white-space:nowrap;cursor:pointer}
.gfSlot button:disabled{background:#d9cbb2;border-color:#b9a385;color:#9a8670;cursor:default}
.gfSlot small{font-size:13px;color:#8a7258;white-space:nowrap}
.cxBar{display:flex;align-items:center;gap:12px;margin:2px 0 10px}
.seg{display:flex;background:#eadbbd;border-radius:22px;padding:3px}.seg span{padding:5px 18px;border-radius:18px;font-weight:700;font-size:18px;color:#7a5f45;cursor:pointer}.seg span.on{background:#fffaf0;color:#4a2d18;box-shadow:0 1px 2px rgba(0,0,0,.15)}.seg.sm span{padding:5px 12px;font-size:16px}.seg span.lock{opacity:.4;pointer-events:none}
.cxBar .smGold{margin-left:auto}
.cxWrap{flex:1;min-height:0;display:flex;gap:14px}
.cxGrid{flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:10px;align-content:start}
.cxIt{position:relative;background:#fffaf0;border:2px solid #e3cfa8;border-radius:14px;padding:10px 6px 8px;text-align:center;cursor:pointer}
.cxIt img{width:64px;height:64px;display:block;margin:0 auto 4px}.cxIt b{display:block;font:700 18px MaruBuri,serif;color:#4a2d18}.cxIt i{font-style:normal;font-size:14px;color:#9a8670}
.cxIt.no img{filter:grayscale(.7);opacity:.6}.cxIt.no b{color:#9a8670}
.cxIt.sel{border-color:#c8862f;box-shadow:0 0 0 3px #f3d79a}
.cxIt em{position:absolute;right:8px;top:6px;font-style:normal;font-size:14px;font-weight:700;color:#fff;background:#4f8a5b;border-radius:10px;padding:0 7px}
.cxDet{flex:0 0 300px;background:#fffaf0;border:2px solid #e3cfa8;border-radius:16px;padding:14px;display:flex;flex-direction:column;gap:10px}
.cxHd{display:flex;gap:14px;align-items:center}.cxIc{position:relative;flex:none}.cxIc img{width:80px;height:80px;background:#f6ecd6;border-radius:14px;padding:4px;display:block}.cxIc .gbx{position:absolute;right:-8px;bottom:-6px;width:30px;height:30px;font-size:18px;border-radius:8px;border:2px solid #fffaf0}.cxHd b{display:block;font:700 24px MaruBuri,serif;color:#4a2d18}.cxHd small{font-size:15px;color:#8a7258}
.cxRc{display:flex;flex-direction:column;gap:6px;border-top:1px dashed #dcc59c;padding-top:10px}
.cxM{display:flex;align-items:center;gap:8px;font-size:17px}.cxM img{width:32px;height:32px}.cxM span{flex:1}.cxM b{font-size:18px;color:#4a2d18}.cxM b i{font-style:normal;color:#9a8670;font-weight:400}
.cxM.no b{color:#c0392b}.cxM.fee{border-top:1px dashed #dcc59c;padding-top:6px;color:#7a5f45}
.cxGo{margin-top:auto;font:700 22px MaruBuri,serif;padding:10px;border-radius:12px;border:2px solid #7a4a12;background:linear-gradient(#f3c66b,#d99a32);color:#4a2a08;cursor:pointer}.cxGo:disabled{background:#e2d6bf;border-color:#c9b896;color:#a8977e;cursor:default}
.exSt{display:flex;align-items:center;gap:4px;font-size:17px;color:#5a3a22}.exSt img{width:30px;height:30px}.exSt b{font-size:19px;color:#7a4a12}
.exDots{display:flex;justify-content:center;gap:4px;margin-top:4px}.exDots u{width:10px;height:10px;border-radius:50%;border:2px solid #c8862f;background:#fffaf0}.exDots u.on{background:#c8862f}
.exV b em{font-style:normal;color:#2f7a3a}.exWho{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-height:40px}.exWho small{font-size:14px;color:#8a7258;line-height:1.4}.exWho b{font-size:15px;color:#7a5f45}
.exCh{text-align:center;font-size:17px;color:#5a3a22}.exCh b{font-size:20px;color:#2f7a3a}.exCh small{font-size:13px;color:#8a7258}
.exMax{margin-top:auto;text-align:center;font:700 20px MaruBuri,serif;color:#7a5f45;padding:12px;border-radius:12px;background:#f1e2c6}
.cxWhy{font-size:14px;color:#9a8670;text-align:center;min-height:20px}
.gxT{font-size:18px;color:#5a3a22}.gxT b{font-size:22px;color:#7a4a12}.gxT.sub{font-size:15px;color:#9a8670;margin-left:auto}
.gxList{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:6px}
.gxRow{display:flex;align-items:flex-start;gap:12px;background:#fffaf0;border:2px solid #e8d7b4;border-radius:14px;padding:8px 12px}
.gxN{flex:0 0 110px}.gxN b{display:block;font-size:20px}.gxN i{font-style:normal;font-size:14px;color:#9a8670}
.gxC{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}.gxS{min-width:0;display:flex;align-items:center;gap:8px;border-radius:12px;padding:6px 8px;background:#f8f0de}
.gxS .ic{position:relative;flex:none;width:44px;height:44px}.gxS .ic img{width:44px;height:44px}.gxS .ic .gbx{position:absolute;right:-5px;bottom:-4px;width:20px;height:20px;font-size:13px;border-radius:6px}
.gxS .ic.none{display:flex;align-items:center;justify-content:center;border-radius:10px;background:#efe4cf;color:#c4b08e;font-weight:700}
.gxW{display:block;font-style:normal;font-size:13px;color:#2f6f62;font-weight:700}
.gxAct{display:flex;flex-direction:column;align-items:flex-start;gap:3px;padding:0 4px}.gxB{font:700 14px inherit;font-family:inherit;padding:4px 10px;border-radius:9px;border:1.5px solid #c8862f;background:#ffe9b8;color:#5a3a12;cursor:pointer}.gxB:disabled{opacity:.5;cursor:default}
.gxWhy,.gxBack{font-size:12px;color:#8a7258;line-height:1.35}.gxAcc{display:flex;flex-wrap:wrap;gap:4px}.gxAcc span{font-size:12.5px;padding:2px 7px;border-radius:9px;border:1px solid #dcc59c;background:#fffaf0;cursor:pointer;color:#5a3a22}.gxAcc span.on{background:#e7f1df;border-color:#7cae6c;font-weight:700}.gxAcc span.pk{background:#ffe9b8;border-color:#c8862f;font-weight:700}.gxAcc span.off{opacity:.4;cursor:default}
.shIt.off{opacity:.45}.shIt.off b{color:#8a7258;font-size:13px}.shNx{font-size:15px;color:#2f6f62;font-weight:700;margin:-4px 0 6px}
.gxS .tx{min-width:0;flex:1}.gxS small{display:block;font-size:13px;color:#a8977e}.gxS b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#4a2d18}.gxS b.cur{color:#9a8670;font-weight:400}
.gxS.up{background:#fff5d8;box-shadow:inset 0 0 0 2px #e6b34a,0 0 10px rgba(230,179,74,.45);cursor:pointer}.gxS.up small{color:#c8862f}.gxS.up b{color:#8a5a12}
.gxGo{flex:none;font-weight:700;font-size:15px;color:#fff;background:#c8862f;border-radius:10px;padding:3px 10px}
.smHint{font-size:16px;color:#8a7258;margin:6px 0 4px}
.cxSet{grid-column:1/-1;display:flex;align-items:center;gap:8px;padding:6px 10px;border-radius:8px;background:#f1e2c6;font:700 17px MaruBuri,serif;color:#5a3412}
.cxSet small{font:400 14px inherit;font-family:inherit;color:#7a5a3a}
.cxIt .dgS{position:absolute;left:6px;top:6px;font-style:normal;font:700 12px/1 inherit;font-family:inherit;color:#fff;background:#6b4a9a;border-radius:4px;padding:3px 5px}
.cxSetFx{padding:8px 10px;border-radius:8px;background:#efe6f6;border:1.5px solid #b59ad0;font-size:14px;line-height:1.45;color:#4a2e66}.cxSetFx b{color:#3a1e5a}
.gxRare{display:flex;align-items:center;gap:12px;margin:0 0 10px;padding:10px 12px;border-radius:12px;background:linear-gradient(90deg,#fff3cf,#f7e1a6);border:2px solid #d0a03a}
.gxRare.set{background:linear-gradient(90deg,#f3ecfa,#e6dbf3);border-color:#a98bd0}
.gxRare img{width:60px;height:60px;flex:none}.gxRare .tx{flex:1;min-width:0}
.gxRare .tx>b{display:block;font:800 19px/1.2 MaruBuri,serif;color:#5a3a08}.gxRare .tx>b small{font:700 13px inherit;font-family:inherit;color:#a0461c;margin-left:4px}
.gxRare .tx em{font-style:normal;font-size:14px;line-height:1.35;color:#7a5a20}.gxRare .tx em u{text-decoration:none;color:#a33b22;font-weight:700}
.gxRare select{font:600 15px inherit;font-family:inherit;padding:4px 6px;border-radius:8px;border:2px solid #c9a774;background:#fffaf0;max-width:230px}
.gxRare .go{flex:none;padding:7px 14px;border-radius:10px;background:#c48a2a;color:#fff;font:800 16px/1 inherit;font-family:inherit;cursor:pointer}.gxRare .go.warn{background:#b5452f}.gxDrop{color:#b5452f;text-decoration:none;font-weight:700}
`;
  function ensure() {
    if (box) return true;
    const host = document.getElementById('townUi'); if (!host) return false;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    box = document.createElement('div'); box.id = 'smBack'; box.style.display = 'none'; host.appendChild(box);
    box.addEventListener('click', onClick);
    box.addEventListener('change', e => { const sl = e.target.closest('[data-rsel]'); if (!sl) return; const id = sl.dataset.rsel; rSel[id] = +sl.value; delete rSure[id]; render(); });   // B-7: 고른 사람이 바뀌면 경고를 다시
    return true;
  }
  const face = a => `<span class="smF" style="${root.UI && root.UI.faceStyle ? root.UI.faceStyle(a, 42, 190, 28) : ''}"></span>`;
  const ACC_T = ['ring', 'anklet', 'necklace', 'rosary', 'gloves'], ST_NM = ['힘', '민첩', '지력', '정신', '기교'];   // 장-C: 장신구 = 능력치의 짝
  function shopHtml(s) {
    const Gm = G(), cols = [0, 1, 2, 3, 4];
    const GE = s.cfg.gear, popOf = (g, acc) => ((acc ? GE.shopPopAcc : GE.shopPopMain) || [])[g] || 0;   // 2026-12-01 화-8: 가게에 아직 안 들어온 품목은 흐리게 · 값 자리에 「인구 N명」
    const cell = (type, g, who, acc) => { const it = itemOf(type, g), price = GE.weaponPrice[g]; if (!it) return '<div class="shIt dup"></div>'; const has = Gm.shopHas(s, it);
      return `<div class="shIt${has ? '' : ' off'}"><img src="assets/${it.icon}" alt="">${esc(gnm(s, it))}<b>${has ? price + 'G' : `인구 ${popOf(g, acc).toLocaleString()}명`}</b><i>${who}</i></div>`; };
    const nx = (Gm.shopNext ? Gm.shopNext(s) : [])[0];
    let h = `<div class="smH">진열대 <small>길드 등급까지 · 하나씩 따로 팝니다 · 모험가가 매달 소지금으로 한 칸씩 사 갑니다</small></div>${nx ? `<div class="shNx">다음 품목: 인구 ${nx.pop.toLocaleString()}명에 ${nx.g > 0 ? GR[nx.g] + '급 ' : ''}${nx.k === 'acc' ? '장신구' : '무기와 갑옷'}</div>` : ''}
<div class="shHead"><span></span>${cols.map(c => `<span>${CLS[c]}</span>`).join('')}</div>`;
    const g = Math.min(s.grade, 1);   // F · E만 (D 이상은 프로토타입 뒤)
    for (let gg = 0; gg <= g; gg++) {
      if (g > 0) h += `<div class="smH" style="font-size:18px;margin:4px 0 4px"><span class="gbx ${GR[gg]}">${GR[gg]}</span><small>${GR[gg]}급</small></div>`;
      h += `<div class="shGrid"><div class="shCat">무기<small>공격력</small></div>${cols.map(c => cell(slotType(c, 0), gg, CLS[c], false)).join('')}</div>`;
      const ar = [['heavy', '전사'], ['light', '궁수 · 도적'], ['robe', '마법사 · 성직자']];
      h += `<div class="shGrid"><div class="shCat">방어구<small>방어 · 체력</small></div>${ar.map(([t, w]) => cell(t, gg, w, false)).join('')}<div class="shIt dup"></div><div class="shIt dup"></div></div>`;
      h += `<div class="shGrid"><div class="shCat">장신구<small>능력치 하나 +${GE.accStat[gg]}</small></div>${ACC_T.map((ty, i) => cell(ty, gg, ST_NM[i], true)).join('')}</div>`;   // 화-8: 직업 다섯이 아니라 능력치 다섯 (반지 = 힘 … 장갑 = 기교) · 「능력치 하나 +3」 [임시 글]
    }
    if (s.grade < 1) h += `<div class="smLock"><span class="gbx no">E</span><span><b>E급 장비 (무기 · 방어구 · 장신구 각 ${s.cfg.gear.weaponPrice[1]}G)</b><br><small>길드가 E급이 되면 진열</small></span></div>`;
    const L = (s.smithLog || []).slice(0, 12), who = id => s.advs.find(a => a.id === id);
    h += `<div class="smH" style="margin-top:4px">최근 손님 <small>${Gm.dateLabel ? Gm.dateLabel(s.week) : ''}</small></div><div class="smLog">`;
    if (!L.length) h += '<div class="smNone">아직 장비를 사러 온 모험가가 없습니다. 모험가는 월말에 소지금을 보고 한 칸씩 삽니다.</div>';
    for (const x of L) { const a = who(x.id); if (!a) continue; const nm = Gm.EQ_NAME[x.k] || '장비', ago = s.week - x.w;
      const when = ago < 1 ? '이번 주' : ago < 4 ? `${ago}주 전` : `${Math.floor(ago / 4)}달 전`;
      if (x.t === 'buy') h += `<div class="smL">${face(a)}<b>${esc(a.name)}</b> ${GR[x.g]}급 ${nm}를 샀습니다. <em>(${x.price}G · ${when})</em></div>`;
      else if (x.t === 'gift') h += `<div class="smL">${face(a)}<b>${esc(a.name)}</b> 마스터의 선물로 ${GR[x.g]}급 ${nm}를 받았습니다. <em>(${x.price}G · ${when})</em></div>`;
      else h += `<div class="smL">${face(a)}<b>${esc(a.name)}</b> "${x.have >= x.need * 0.85 ? '조금만 더 모으면 살 수 있겠어.' : '아직은 무리야…'}" <em>구경만 함 · ${GR[x.g]}급 ${nm} ${x.have}/${x.need}G · ${when}</em></div>`; }
    return h + '</div>';
  }
  // 2026-11-19 만들기 · 선물 (깔끔한 판): 왼쪽 목록 · 오른쪽 자세히
  const MATS = () => ((root.GAME_DATA || {}).content || {}).materials || [], mat = id => MATS().find(m => m.id === id) || { name: id };
  const KN = ['무기', '방어구', '장신구'], KT = [[0, 1, 2, 3, 4].map(c => [c]), [['heavy', [0]], ['light', [1, 4]], ['robe', [2, 3]]], [0, 1, 2, 3, 4].map(c => [c])];
  let cKind = 0, cGrade = 0, cSel = null, gSel = null; const accPick = {}, rSel = {}, rSure = {};   // rSure: B-7 — 내려가는데 한 번 누른 레어 (id → 건넬 사람)   // 화-30: 레어를 건넬 사람 · 화-9: 장신구를 고른 사람별
  function craftList(s, k, g) {   // [{it, who}]
    if (k === 1) return [['heavy', '전사'], ['light', '궁수 · 도적'], ['robe', '마법사 · 성직자']].map(([t, w]) => ({ it: itemOf(t, g), who: w })).filter(x => x.it);
    return [0, 1, 2, 3, 4].map(c => ({ it: itemOf(slotType(c, k), g), who: CLS[c] })).filter(x => x.it);
  }
  // 2026-11-21 던전 세트 (시안 dg_smith_set): 만들기에 「던전」 칸 · 조합법은 정복 50%에 · 선물 탭 맨 위에 던전 장비(레어 · 세트) 주기 띠 (시안 dg_rare_gift)
  const dgSet = s => { const Gm = G(); return Gm.dgItems ? Gm.dgItems(s).filter(i => !i.rare) : []; };
  const stTxt = it => [it.atk ? `공격 +${it.atk}` : '', it.hp ? `체력 +${it.hp}` : '', it.def ? `방어 +${it.def}` : ''].filter(Boolean).join(' · ');
  function dgCraftHtml(s) {
    const Gm = G(), C = s.cfg.dungeon, L = dgSet(s); if (!cSel || !L.some(i => i.key === cSel)) cSel = (L[0] || {}).key;
    let h = '<div class="cxWrap"><div class="cxGrid">';
    h += `<div class="cxSet">고블린 사냥꾼 세트 <small>${esc((Gm.dgDef(s) || {}).name || '던전')} · 정복 ${C.setAt}%에 조합법${s.dg && s.dg.setRecipe ? ' ✔' : ` (지금 ${s.dg ? s.dg.prog : 0}%)`}</small></div>`;
    for (const it of L) { const own = (s.gearInv || {})[it.key] || 0, ok = !Gm.dgCraftWhy(s, it.key);
      h += `<div class="cxIt ${it.key === cSel ? 'sel' : ''} ${ok ? 'ok' : 'no'}" data-csel="${it.key}"><i class="dgS">세트</i><img src="assets/${it.icon}" alt=""><b>${esc(it.name)}</b><i>${KN[it.slot]} · 아무 직업</i>${own ? `<em>${own}</em>` : ''}</div>`; }
    h += '</div>';
    const it = L.find(i => i.key === cSel);
    if (it) { const why = Gm.dgCraftWhy(s, it.key), own = (s.gearInv || {})[it.key] || 0;
      h += `<div class="cxDet"><div class="cxHd"><span class="cxIc"><img src="assets/${it.icon}" alt=""><span class="gbx ${GR[it.g]}">${GR[it.g]}</span></span><div><b>${esc(it.name)}</b><small>${KN[it.slot]} · ${stTxt(it)} · 창고 ${own}개</small></div></div><div class="cxRc">`;
      for (const r of it.recipe) { const m = mat(r.m), have = (s.mats || {})[r.m] || 0; h += `<div class="cxM ${have < r.n ? 'no' : ''}">${m.icon ? `<img src="assets/${m.icon}" alt="">` : ''}<span>${esc(m.name)}</span><b>${have}<i> / ${r.n}</i></b></div>`; }
      h += `<div class="cxM fee"><span>공임</span><b>${C.craftFee}G</b></div></div>`;
      h += `<div class="cxSetFx"><b>세트 효과</b> (같은 사람이 입었을 때)<br>2벌: 체력 +${C.setHp} · 공격 +${C.setAtk}<br>3벌: 이 던전 적에게 피해 +${Math.round(C.set3Vs * 100)}% · 공격 +${Math.round(C.set3Atk * 100)}%</div>`;
      h += `<button class="cxGo" data-dgcf="${it.key}" ${why ? 'disabled' : ''}>만들기</button><div class="cxWhy">${why ? esc(why) : '만든 장비는 선물 탭에서 모험가에게 줍니다'}</div></div>`; }
    return h + '</div>';
  }
  function craftHtml(s) {
    const Gm = G(), gMax = Math.min(s.grade, 1); if (cGrade > gMax) cGrade = gMax;
    const dgK = dgSet(s).length > 0 && s.dg; if (cKind === 3 && !dgK) cKind = 0;
    if (cKind === 3) return `<div class="cxBar"><div class="seg">${KN.map((n, i) => `<span data-ck="${i}">${n}</span>`).join('')}<span class="on" data-ck="3">던전</span></div><span class="smGold">금고 ${Math.floor(s.gold).toLocaleString()}G</span></div>` + dgCraftHtml(s);
    const L = craftList(s, cKind, cGrade); if (!cSel || !L.some(x => x.it.id === cSel)) cSel = (L.find(x => !Gm.craftWhy(s, x.it.id)) || L[0] || {}).it?.id;
    let h = `<div class="cxBar"><div class="seg">${KN.map((n, i) => `<span class="${i === cKind ? 'on' : ''}" data-ck="${i}">${n}</span>`).join('')}${dgK ? '<span data-ck="3">던전</span>' : ''}</div><div class="seg sm">${GR.slice(0, 2).map((g, i) => `<span class="${i === cGrade ? 'on' : ''} ${i > gMax ? 'lock' : ''}" data-cgr="${i}">${g}급</span>`).join('')}</div><span class="smGold">금고 ${Math.floor(s.gold).toLocaleString()}G</span></div>`;
    h += '<div class="cxWrap"><div class="cxGrid">';
    for (const x of L) { const R = Gm.craftInfo(s, x.it.id), ok = !Gm.craftWhy(s, x.it.id);
      h += `<div class="cxIt ${x.it.id === cSel ? 'sel' : ''} ${ok ? 'ok' : 'no'}" data-csel="${x.it.id}"><img src="assets/${x.it.icon}" alt=""><b>${esc(x.it.name)}</b><i>${x.who}</i>${R.own ? `<em>${R.own > 99 ? '99+' : R.own}</em>` : ''}</div>`; }
    h += '</div>';
    const R = cSel ? Gm.craftInfo(s, cSel) : null, why = cSel ? Gm.craftWhy(s, cSel) : '';
    if (R) {
      h += `<div class="cxDet"><div class="cxHd"><span class="cxIc"><img src="assets/${R.item.icon}" alt=""><span class="gbx ${GR[R.g]}">${GR[R.g]}</span></span><div><b>${esc(R.item.name)}</b><small>${KN[R.k]} · 창고 ${R.own}개</small></div></div><div class="cxRc">`;
      for (const x of R.need) { const m = mat(x.m), short = x.have < x.n; h += `<div class="cxM ${short ? 'no' : ''}">${m.icon ? `<img src="assets/${m.icon}" alt="">` : ''}<span>${esc(m.name)}</span><b>${x.have}<i> / ${x.n}</i></b></div>`; }
      h += `<div class="cxM fee"><span>공임</span><b>${R.fee}G</b></div></div><button class="cxGo" data-cf="${R.item.id}" ${why ? 'disabled' : ''}>만들기</button><div class="cxWhy">${why ? esc(why) : '만든 장비는 장비 창고에 쌓입니다'}</div></div>`;
    }
    return h + '</div>';
  }
  function giftHtml(s) {
    const Gm = G(), al = s.advs.filter(a => a.alive), inv = Object.values(s.gearInv || {}).reduce((t, n) => t + Math.max(0, n), 0);
    let h = `<div class="cxBar"><span class="gxT">장비 창고 <b>${inv}</b>개</span><span class="gxT sub">빛나는 칸을 누르면 선물 · 애착 F +${(s.cfg.gear.giftAttach || [1, 2])[0]} · E +${(s.cfg.gear.giftAttach || [1, 2])[1]} [임시]</span></div>`;
    // 던전 장비 띠: 창고에 있는 레어 · 세트 장비 → 고른 모험가에게 (레어는 주인이 죽거나 떠나면 사라짐)
    const DI = Gm.dgItems ? Gm.dgItems(s) : [], R0 = s.dg && s.dg.rare;
    for (const it of DI) { const n = (s.gearInv || {})[it.key] || 0, holder = it.rare && R0 && R0.holder != null ? s.advs.find(a => a.id === R0.holder && a.alive) : null; if (!n && !holder) continue;
      const opts = al.map(a => `<option value="${a.id}" ${gSel === a.id ? 'selected' : ''}>${esc(a.name)} · ${CLS[a.core]} Lv ${a.lv}${a.sp && a.sp[it.slot] === it.key ? ' (착용 중)' : ''}</option>`).join('');
      h += `<div class="gxRare ${it.rare ? '' : 'set'}"><img src="assets/${it.icon}" alt=""><div class="tx"><b>${esc(it.name)} <small>${it.rare ? '길드에 하나뿐' : '고블린 사냥꾼 세트'}</small></b><em>${KN[it.slot]} · ${stTxt(it)}${it.rare ? ` · 함께 간 파티 공격 +${Math.round(s.cfg.dungeon.rareParty * 100)}%<br><u>주인이 죽거나 길드를 떠나면 사라집니다</u>` : ''}${holder ? `<br>지금 주인: <b>${esc(holder.name)}</b>` : ''}</em></div>`
        + (n ? `<select data-dgsel="${it.key}">${opts}</select><span class="go" data-dgg="${it.key}">주기</span>` : '') + '</div>'; }
    { const RI = Object.keys(s.gearInv || {}).filter(id => /^rare_/.test(id) && s.gearInv[id] > 0);   // 2026-12-01 화-30: 레어 장비 — 보통 것과 따로
      const WN = { sword: '레어 검', bow: '레어 활', staff: '레어 지팡이', mace: '레어 철퇴', dagger: '레어 단검' };   // [임시 이름]
      for (const id of RI) { const R = G().rareInfo(id), ok = al.filter(a => !G().rareWhy(s, a, id)), nm = R.k === 0 ? WN[R.gtype] : `레어 장신구 (${ST_NM[R.stat]})`;
        if (rSel[id] == null || !ok.some(a => a.id === rSel[id])) rSel[id] = ok[0] ? ok[0].id : null;
        const dw = (() => { const a = s.advs.find(x => x.id === rSel[id]), d = a && G().rareDrop ? G().rareDrop(s, a, id) : null; return d ? `<br><u class="gxDrop">${esc(a.name)}에게는 지금보다 내려갑니다 — ${d.what} ${Math.round(d.from)} → ${Math.round(d.to)} · 지금 낀 것은 사라집니다 [임시 글]</u>` : ''; })();   // B-7
        h += `<div class="gxRare rr"><span class="ic none">${R.k === 0 ? '⚔' : '◆'}</span><div class="tx"><b>${esc(nm)} <small>${s.gearInv[id]}개 · 그림 [임시]</small></b><em>${R.k === 0 ? `F급 무기 · 공격력 +${R.bonus.atk}의 덤 · ${CLS[R.core]}만` : `${ST_NM[R.stat]} +${3 + R.bonus.v} (F급 +3 · 덤 +${R.bonus.v})`}${dw}</em></div>`
          + (ok.length ? `<select data-rsel="${id}">${ok.map(a => `<option value="${a.id}" ${rSel[id] === a.id ? 'selected' : ''}>${esc(a.name)} · ${CLS[a.core]} Lv ${a.lv}</option>`).join('')}</select><span class="go${rSure[id] === rSel[id] ? ' warn' : ''}" data-rg="${id}">${rSure[id] === rSel[id] ? '한 번 더 누르면 건넵니다' : '건네기'}</span>` : '<small class="gxWhy">건넬 수 있는 사람이 없습니다 (길드에 있는 · 직업이 맞는 사람)</small>') + '</div>'; } }
    h += '<div class="gxList">';
    const GE = s.cfg.gear, gTop = (acc, ty) => { for (let g = Math.min(s.grade, GR.length - 1); g >= 0; g--) { const it = itemOf(ty, g); if (it && Gm.shopHas(s, it)) return it; } return null; };
    const bgBtn = (a, it) => { const why = Gm.buyGiveWhy(s, a, it.id), p = GE.weaponPrice[GR.indexOf(it.grade)]; return `<button class="gxB" data-bg="${a.id}:${it.id}" ${why ? 'disabled' : ''}>사서 건네기 ${p}G</button>${why ? `<small class="gxWhy">${esc(why)}</small>` : ''}`; };
    for (const a of al) {
      const eq = Gm.eqItems(s, a), w = Gm.wishOf(s, a);
      h += `<div class="gxRow">${face(a)}<span class="gxN"><b>${esc(a.name)}</b><i>${CLS[a.core]} · Lv ${a.lv}</i></span>`;
      for (let k = 0; k < 3; k++) {
        const spk = a.sp && a.sp[k] ? DI.find(i => i.key === a.sp[k]) : null;   // 던전 장비를 낀 칸은 그 이름 · 그림으로
        const cur = spk ? { name: spk.name, icon: spk.icon } : eq[k], cg = cur && !spk ? GR.indexOf(cur.grade) : -1, x = spk ? null : Gm.giftItems(s, a, k)[0];
        const wish = w && w.k === k ? ITEMS().find(i => i.id === w.id) : null;
        h += `<div class="gxC"><div class="gxS ${x ? 'up' : ''}" ${x ? `data-sg="${a.id}:${k}"` : ''} title="${KN[k]}${cur ? ' · 지금 ' + esc(cur.name) : ' · 없음'}">`
          + (cur ? `<span class="ic"><img src="assets/${cur.icon}" alt="">${cg >= 0 ? `<span class="gbx ${GR[cg]}">${GR[cg]}</span>` : ''}</span>` : `<span class="ic none">${KN[k][0]}</span>`)
          + `<span class="tx"><small>${KN[k]}${x ? ` · 창고에 ▲ ${esc(gnm(s, x.item))} — 눌러서 건네기` : ''}</small><b class="${cur ? '' : 'cur'}">${cur ? esc(spk ? cur.name : gnm(s, cur)) : '없음'}</b>${wish ? `<em class="gxW">모으는 중: ${esc(wish.name)}</em>` : ''}</span></div>`;
        if (!spk && k < 2) { const it = gTop(false, Gm.gearType(a.core, k)); if (it && GR.indexOf(it.grade) > cg) h += `<div class="gxAct">${bgBtn(a, it)}</div>`; }   // 화-9: 그 칸보다 높은 가게의 물건
        if (!spk && k === 2) {   // 화-9: 장신구 — 다섯 가운데 고름
          const L = ACC_T.map((ty, i) => ({ i, it: gTop(true, ty) })), pk = accPick[a.id];
          if (L.some(o => o.it)) {
            h += '<div class="gxAct"><div class="gxAcc">' + L.map(o => { const on = cur && o.it && cur.gtype === o.it.gtype; return `<span class="${on ? 'on' : ''} ${pk === o.i ? 'pk' : ''} ${o.it ? '' : 'off'}" ${o.it ? `data-ap="${a.id}:${o.i}"` : ''}>${ST_NM[o.i]} +${o.it ? GE.accStat[GR.indexOf(o.it.grade)] : GE.accStat[0]}</span>`; }).join('') + '</div>';
            const sel = pk != null ? L[pk].it : null;
            if (sel) h += bgBtn(a, sel) + (cur && cur.gtype !== sel.gtype ? `<small class="gxBack">지금 차고 있는 ${esc(josa(cur.name, '은', '는'))} 창고로 돌아옵니다.</small>` : '');   // [임시 글]
            h += '</div>';
          }
        }
        h += '</div>';
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  // 2026-12-01 화-1 강화 탭 (명세 「강화와 보물상자」 4장 · 넘김 글 「유키 · 화면」 4장): 틀은 「만들기」 그대로.
  //   규칙(개발 넘김 글 15-1): enhLv · enhWhy · smithEnhance · gearName · s.cfg.gear(enhStep · enhCost · enhStone · enhWeaponAtk · enhArmorHp)
  const GE_ = s => s.cfg.gear || {};
  const enhLv = (s, id) => G().enhLv(s, id);
  const gnm = (s, it) => (it && it.id && G().gearName && G().gearName(s, it.id)) || (it ? it.name : '');   // 화-2 · 강-J: 강화된 물건은 「나무 검 +2」 (+0 · 장비가 아니면 이름 그대로)
  const stone = s => (s.mats || {}).mat_x001 || 0;
  let eKind = 0, eSel = null;
  function enhList(s, k) {   // F급 무기 다섯 · 방어구 셋 (강-B)
    if (k === 1) return [['heavy', '전사', [0]], ['light', '궁수 · 도적', [1, 4]], ['robe', '마법사 · 성직자', [2, 3]]].map(([ty, w, cs]) => ({ it: itemOf(ty, 0), ty, who: w, cs, k: 1 })).filter(x => x.it);
    return [0, 1, 2, 3, 4].map(c => ({ it: itemOf(slotType(c, 0), 0), ty: slotType(c, 0), who: CLS[c], cs: [c], k: 0 })).filter(x => x.it);
  }
  const holders = (s, x) => s.advs.filter(a => a.alive && x.cs.includes(a.core) && G().eqOf(a)[x.k] === 0 && !(a.sp && a.sp[x.k]));
  const enhVal = (s, x, lv) => { const b = G().enhBonusOf(s, x.it, lv); return x.k === 0 ? (x.it.atk || 0) + b.atk : (x.it.hp || 0) + b.hp; };   // 그 물건의 값 + 강화 몫 (화-7: 규칙의 enhBonusOf)
  const enhWhy = (s, x) => G().enhWhy(s, x.it.id);
  function enhHtml(s) {
    const C = GE_(s), L = enhList(s, eKind), st = mat('mat_x001'), need = C.enhStone || 1, mx = C.enhMax != null ? C.enhMax : 3;
    if (!eSel || !L.some(x => x.it.id === eSel)) eSel = (L.find(x => !enhWhy(s, x)) || L[0] || {}).it?.id;
    let h = `<div class="cxBar"><div class="seg">${['무기', '방어구'].map((n, i) => `<span class="${i === eKind ? 'on' : ''}" data-ek="${i}">${n}</span>`).join('')}</div><span class="smGold">금고 ${Math.floor(s.gold).toLocaleString()}G</span><span class="exSt">${st.icon ? `<img src="assets/${st.icon}" alt="">` : ''}${esc(st.name)} <b>${stone(s)}</b>개</span></div>`;
    h += '<div class="cxWrap"><div class="cxGrid">';
    for (const x of L) { const lv = enhLv(s, x.it.id), ok = lv >= mx || !enhWhy(s, x), n = holders(s, x).length;   // 끝까지 강화한 물건은 어둡게 하지 않음
      h += `<div class="cxIt ${x.it.id === eSel ? 'sel' : ''} ${ok ? 'ok' : 'no'}" data-esel="${x.it.id}"><img src="assets/${x.it.icon}" alt=""><b>${esc(G().gearName(s, x.it.id))}</b><i>${x.who}</i><span class="exDots">${[1, 2, 3].map(k => `<u class="${k <= lv ? 'on' : ''}"></u>`).join('')}</span>${n ? `<em>${n}명</em>` : ''}</div>`; }
    h += '</div>';
    const x = L.find(o => o.it.id === eSel);
    if (x) {
      const lv = enhLv(s, x.it.id), why = enhWhy(s, x), hs = holders(s, x), max = lv >= mx, cost = (C.enhCost || [])[Math.min(lv, mx - 1)] || 0;
      h += `<div class="cxDet"><div class="cxHd"><span class="cxIc"><img src="assets/${x.it.icon}" alt=""><span class="gbx F">F</span></span><div><b>${esc(G().gearName(s, x.it.id))}</b><small>${x.k ? '방어구' : '무기'} · 든 사람 ${hs.length}명</small></div></div><div class="cxRc">`;
      const nm = x.k === 0 ? '공격력' : '최대 체력', pre = x.k === 0 ? '' : '+', v0 = enhVal(s, x, lv);
      h += `<div class="cxM exV"><span>${nm}</span><b>${pre}${v0}${max ? '' : ` → <em>${pre}${enhVal(s, x, lv + 1)}</em>`}</b></div>`;
      if (x.k === 1) h += `<div class="cxM exV"><span>방어</span><b>${x.it.def || 0} <i>(그대로)</i></b></div>`;
      h += '</div><div class="exWho">' + (hs.length ? hs.slice(0, 6).map(a => `<span class="smF" title="${esc(a.name)}" style="${root.UI && root.UI.faceStyle ? root.UI.faceStyle(a, 36, 162, 24) : ''}"></span>`).join('') + (hs.length > 6 ? `<b>+${hs.length - 6}명</b>` : '')
        : '<small>아직 든 사람이 없습니다. 앞으로 사는 사람은 강화된 물건을 받습니다.</small>') + '</div>';   // 4-1
      if (max) h += '<div class="exMax">끝까지 강화했습니다</div>';   // 4-1
      else {
        h += `<div class="cxRc"><div class="cxM ${s.gold < cost ? 'no' : ''}"><span>금화</span><b>${cost}G</b></div><div class="cxM ${stone(s) < need ? 'no' : ''}">${st.icon ? `<img src="assets/${st.icon}" alt="">` : ''}<span>${esc(st.name)}</span><b>${need}개 <i>(창고 ${stone(s)}개)</i></b></div></div>`;
        { const ch = G().enhChance(s, x.it.id), up = ((s.enhFail || {})[x.it.id] || 0) > 0 && ch < 100; h += `<div class="exCh">성공 <b>${ch}%</b>${up ? ' <small>(실패할 때마다 5%씩 오릅니다)</small>' : ''}</div>`; }   // 화-7 · 4-2
        h += `<button class="cxGo" data-eh="${x.it.id}" ${why ? 'disabled' : ''}>강화</button><div class="cxWhy">${why ? esc(why) : '이 물건을 든 모두와, 앞으로 파는 물건이 함께 좋아집니다.'}</div>`;   // 4-1
      }
      h += '</div>';
    }
    return h + '</div>';
  }
  function render() {
    const s = S(); if (!s || !box) return;
    const body = tab === 'ag' && root.UI && root.UI.agHtml ? root.UI.agHtml(s, 'smith') : tab === 'enh' ? enhHtml(s) : tab === 'gift' ? giftHtml(s) : tab === 'craft' ? craftHtml(s) : shopHtml(s);
    const sayHtml = say || (LINES[tab] || LINES.shop)[0];
    const ls = box.querySelector('.gfList'), y = ls ? ls.scrollTop : 0;
    box.innerHTML = `<div id="smPop"><div id="smHead">대장간</div><div id="smX" data-sx="1">✕</div>
<div id="smL"><img src="assets/npc/npc_smith_stand.webp" alt=""><div id="smSay"><b>대장장이</b>${sayHtml}</div></div>
<div id="smR"><div id="smTabs"><span class="smT ${tab === 'shop' ? 'on' : ''}" data-st="shop">진열대</span><span class="smT ${tab === 'craft' ? 'on' : ''}" data-st="craft">만들기</span><span class="smT ${tab === 'gift' ? 'on' : ''}" data-st="gift">선물</span><span class="smT ${tab === 'enh' ? 'on' : ''}" data-st="enh">강화</span>${G().agInfo && G().agInfo(s, 'smith') && G().agInfo(s, 'smith').stage > 0 ? `<span class="smT ${tab === 'ag' ? 'on' : ''}" data-st="ag">소재 건네기</span>` : ''}</div><div id="smBody">${body}</div></div></div>`;
    const ls2 = box.querySelector('.gfList'); if (ls2) ls2.scrollTop = y;
  }
  function onClick(e) {
    const s = S(); if (!s) return;
    if (e.target === box || e.target.closest('[data-sx]')) { Smithy.close(); return; }
    const t = e.target.closest('[data-st]'); if (t) { tab = t.dataset.st; say = null; render(); return; }
    if (tab === 'ag' && root.UI && root.UI.agAct && root.UI.agAct(e, s, render)) return;   // 2026-12-01 화-15: 소재 건네기
    const ck = e.target.closest('[data-ck]'); if (ck) { cKind = +ck.dataset.ck; cSel = null; render(); return; }
    const cg = e.target.closest('[data-cgr]'); if (cg) { cGrade = +cg.dataset.cgr; cSel = null; render(); return; }
    const ek = e.target.closest('[data-ek]'); if (ek) { eKind = +ek.dataset.ek; eSel = null; render(); return; }
    const es = e.target.closest('[data-esel]'); if (es) { eSel = es.dataset.esel; render(); return; }
    const eh = e.target.closest('[data-eh]'); if (eh && !eh.disabled) {
      const Gm = G(), L = enhList(s, 0).concat(enhList(s, 1)), x = L.find(o => o.it.id === eh.dataset.eh);
      const r = Gm.smithEnhance(s, eh.dataset.eh);
      if (r.ok && r.hit === false) { say = pick(LINES.enhFail); if (root.UI) { root.UI.toast(`${x.it.name} 강화가 붙지 않았습니다. 다음에는 성공 ${r.next}%`, 'warn'); root.UI.hud(); } }   // 화-7: 안 붙음 — 금고 · 숫돌만 줄고 수치는 그대로
      else if (r.ok) { const d = enhVal(s, x, r.lv) - enhVal(s, x, r.lv - 1), n = holders(s, x).length; say = pick(LINES.enhDone);
        if (root.UI) { root.UI.toast(`${G().gearName(s, x.it.id)} — 든 사람 ${n}명의 ${x.k ? '최대 체력' : '공격력'}이 ${d} 올랐습니다`, 'unlock'); root.UI.hud(); } }
      else if (root.UI) root.UI.toast(r.why, 'warn');
      render(); return; }
    const cs = e.target.closest('[data-csel]'); if (cs) { cSel = cs.dataset.csel; render(); return; }
    const dc = e.target.closest('[data-dgcf]'); if (dc && !dc.disabled) { const r = G().dgCraft(s, dc.dataset.dgcf); if (r.ok) { say = pick(LINES.made); if (root.UI) root.UI.hud(); } else if (root.UI) root.UI.toast(r.why, 'warn'); render(); return; }
    const dg = e.target.closest('[data-dgg]'); if (dg) { const sel_ = box.querySelector(`[data-dgsel="${dg.dataset.dgg}"]`), aid = sel_ ? +sel_.value : null, a = s.advs.find(x => x.id === aid), r = G().dgGive(s, aid, dg.dataset.dgg);
      if (r.ok) { say = `${pick(LINES.gave)}<span class="re"><b>${esc(a.name)}</b>${pick(LINES.react[a.social] || LINES.react[1])}</span>`; if (root.UI) root.UI.hud(); } else if (root.UI) root.UI.toast(r.why, 'warn'); render(); return; }
    if (e.target.closest('select')) return;
    const c = e.target.closest('[data-cf]'); if (c && !c.disabled) { const r = G().smithCraft(s, c.dataset.cf); if (r.ok) { say = pick(LINES.made); if (root.UI) { root.UI.toast(`${r.item}을 만들었습니다. (공임 ${r.fee}G)`, 'unlock'); root.UI.hud(); } } else if (root.UI) root.UI.toast(r.why, 'warn'); render(); return; }
    { const rg = e.target.closest('[data-rg]'); if (rg) { const id = rg.dataset.rg, sl_ = box.querySelector(`[data-rsel="${id}"]`), aid = sl_ ? +sl_.value : rSel[id], a = s.advs.find(x => x.id === aid), R = G().rareInfo(id);   // 화-30
      const dr = a && G().rareDrop ? G().rareDrop(s, a, id) : null;   // B-7: 더 좋은 것을 낀 사람에게는 한 번 더 물음
      if (dr && !(rSure[id] === aid)) { rSure[id] = aid; render(); return; }
      delete rSure[id]; const r = a ? G().smithGift(s, aid, R.k, id) : { ok: false, why: 'away' };
      if (r.ok) { say = `${pick(LINES.gave)}<span class="re"><b>${esc(a.name)}</b>${pick(LINES.react[a.social] || LINES.react[1])}</span>`; if (root.UI) { root.UI.toast(`${a.name}에게 ${josa(r.item, '을', '를')} 건넸습니다.`, 'grow'); root.UI.hud(); } }
      else if (root.UI) root.UI.toast({ class: '직업에 맞지 않습니다', away: '길드에 있을 때만 건넬 수 있습니다', noitem: '창고에 없습니다' }[r.why] || r.why, 'warn');
      render(); return; } }
    { const ap = e.target.closest('[data-ap]'); if (ap) { const [aid, i] = ap.dataset.ap.split(':').map(Number); accPick[aid] = accPick[aid] === i ? null : i; render(); return; } }
    { const bg = e.target.closest('[data-bg]'); if (bg) { if (bg.disabled) return; const [aid, id] = [+bg.dataset.bg.split(':')[0], bg.dataset.bg.split(':')[1]], a = s.advs.find(x => x.id === aid), r = G().smithBuyGive(s, aid, id);   // 화-9: 사서 건네기
      if (r.ok) { delete accPick[aid]; say = `${pick(LINES.gave)}<span class="re"><b>${esc(a.name)}</b>${pick(LINES.react[a.social] || LINES.react[1])} <small>(애착 +${r.att})</small></span>`; if (root.UI) { root.UI.toast(`${a.name}에게 ${josa(r.item, '을', '를')} 선물했습니다.${r.back ? ` (${josa(r.back, '은', '는')} 창고로)` : ''}`, 'grow'); root.UI.hud(); } }
      else if (root.UI) root.UI.toast(r.why, 'warn');
      render(); return; } }
    const b = e.target.closest('[data-sg]'); if (b && !b.disabled) {
      const [aid, k] = b.dataset.sg.split(':').map(Number), a = s.advs.find(x => x.id === aid), r = G().smithGift(s, aid, k);
      if (r.ok) { say = `${pick(LINES.gave)}<span class="re"><b>${esc(a.name)}</b>${pick(LINES.react[a.social] || LINES.react[1])} <small>(애착 +${r.att})</small></span>`; if (root.UI) { root.UI.toast(`${a.name}에게 ${r.item}을 선물했습니다.`, 'grow'); root.UI.hud(); } }
      else if (root.UI) root.UI.toast(r.why, 'warn');
      render();
    }
  }
  Smithy.open = function (t) { if (!ensure()) return; tab = t || 'shop'; say = (LINES[tab] || LINES.shop)[Math.floor(Math.random() * (LINES[tab] || LINES.shop).length)]; box.style.display = 'block'; render(); };
  Smithy.react = att => { const r = LINES.react[Math.max(0, Math.min(LINES.react.length - 1, att || 0))]; return pick(Array.isArray(r) ? r : LINES.react); };   // 2026-12-01 화-4: 명부의 선물 창도 같은 반응 글을 씀
  Smithy.close = function () { if (box) box.style.display = 'none'; };
  Smithy.isOpen = () => !!(box && box.style.display !== 'none');
  root.Smithy = Smithy;
})(typeof window !== 'undefined' ? window : globalThis);
