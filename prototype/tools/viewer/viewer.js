// 항목 보기 — 왼쪽 목록 · 항목을 열기 · 그림 모아 보기 (2026-12-02 · 아키)
// 게임의 화면 코드(UI · Town · Smithy · PotShop · Expedition)를 그대로 부른다. 상태는 pre.js가 만든 실제 판.
(function () {
  'use strict';
  const VW = window.VIEWER; if (!VW) return;
  const $ = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const S = () => VW.s;

  // ---------- 항목 ----------
  // need: 상태에 그것이 있어야 열림 — 없으면 목록에 「상태 없음」
  const book = (id, name, need) => ({ g: '책', id, name, run: () => UI.open(id), need });
  const ITEMS = [
    { g: '로비', id: 'lobby', name: '로비 (아무것도 열지 않음)', run: () => {} },
    book('board', '게시판'), book('req', '리퀘스트'), book('order', '길드 의뢰'),
    book('advs', '명부'), book('promo', '전직 제안'), book('fac', '시설'), book('meals', '음식'),
    book('ledger', '장부'), book('sell', '소재 판매'), book('trade', '매입 · 위탁'),
    book('car', '떠돌이 상단', s => s.car || s.caravan), book('tent', '미라의 천막'),
    book('codex', '도감'), book('log', '기록'), book('opts', '설정'),
    { g: '마을', id: 'town', name: '마을 지도', run: () => Town.open() },
    // 대장간 · 물약 상점은 마을 화면 안(#townUi)에 그려지므로 마을을 먼저 엶
    { g: '마을', id: 'smith', name: '대장간', run: () => inTown(() => { Smithy.getS = S; Smithy.open('shop'); }) },
    { g: '마을', id: 'smith_craft', name: '대장간 — 만들기', run: () => inTown(() => { Smithy.getS = S; Smithy.open('craft'); }) },
    { g: '마을', id: 'smith_gift', name: '대장간 — 건네기', run: () => inTown(() => { Smithy.getS = S; Smithy.open('gift'); }) },
    { g: '마을', id: 'smith_enh', name: '대장간 — 강화', run: () => inTown(() => { Smithy.getS = S; Smithy.open('enh'); }) },
    { g: '마을', id: 'pot', name: '물약 상점', run: () => inTown(() => { PotShop.getS = S; PotShop.open('shop'); }) },
    { g: '마을', id: 'pot_craft', name: '물약 상점 — 달이기', run: () => inTown(() => { PotShop.getS = S; PotShop.open('craft'); }) },
    { g: '미니뷰', id: 'mini', name: '원정 미니뷰 (떠나 있는 첫 원정)', run: openMini, need: s => (s.active || []).length },
    { g: '미니뷰', id: 'mini_fight', name: '원정 미니뷰 (싸움이 있는 원정)', run: () => openMini(true), need: s => (s.active || []).some(x => x.fight || (x.cs && x.cs.k === 'M') || (x.q && x.q.nodes && x.q.nodes.some(c => c.k === 'M'))) },
    // 2026-12-03 유키 화-38 (5-34): 옛 길의 싸움 셋을 열어 「1초 묶음」을 켜고 끄며 봄 — 상태를 만드는 것은 게임의 함수(dgLaunch · mainStart) 그대로
    { g: '미니뷰', id: 'mini_old', name: '원정 미니뷰 (옛 길의 싸움 — 리퀘스트 · 옛 게시판)', run: () => openMini(true, x => !!x.fight && !x.nw && !x.dgP), need: s => (s.active || []).some(x => x.fight && !x.nw && !x.dgP) },
    { g: '미니뷰', id: 'mini_dg', name: '원정 미니뷰 (던전 — 없으면 센 셋을 보냄)', run: () => { const s = S(), G = GuildGame;
      if (!(s.active || []).some(x => x.q && x.q.dg)) { const P = s.advs.filter(a => a.alive && a.state === 'town').sort((a, b) => b.lv - a.lv).slice(0, 3), r = G.dgLaunch ? G.dgLaunch(s, P, { live: true }) : { ok: false, why: '던전이 없습니다' }; if (!r || r.ok === false) return note('던전을 보내지 못했습니다 — ' + ((r && r.why) || '') + ' (주를 바꿔 보십시오)');  if (window.Expedition && Expedition.reset) Expedition.reset(); }
      openMini(true, x => !!(x.q && x.q.dg)); } },
    { g: '마을', id: 'invasion', name: '침공 (다리를 지켜라) — 바로 시작', run: () => inTown(() => { const s = S(); if (!(s.main && s.main.state === 'live')) GuildGame.mainStart(s); if (window.Invasion && Invasion.check) Invasion.check(s); }) },
    { g: '그림', id: 'g_portrait', name: '대화 초상 · 깜빡임', run: () => gallery('portrait') },
    { g: '그림', id: 'g_mon', name: '몬스터 움직임 시트', run: () => gallery('mon') },
    { g: '그림', id: 'g_vil', name: '마을 주민 (서 있기 · 걷기 · 앉기)', run: () => gallery('vil') }
  ];

  function inTown(f) { if (!Town.active) Town.open(); setTimeout(f, 250); }
  function play() { const pp = document.getElementById('ppBtn'); if (pp && !document.querySelector('[data-speed].on')) pp.click(); }   // 미니뷰는 흘러가야 보임
  function pause() { const pp = document.getElementById('ppBtn'); if (pp && document.querySelector('[data-speed].on')) pp.click(); }
  function skipTalk() { const d = document.querySelector('#dlg'); for (let i = 0; i < 12 && d && d.classList.contains('open'); i++) { try { UI.advance(); } catch (e) { break; } } }
  function openMini(fight, pick) {
    play();
    const s = S(), hasM = x => x.fight || (x.cs && x.cs.k === 'M') || (x.q && x.q.nodes && x.q.nodes.some(c => c.k === 'M'));
    const xs = (s.active || []).filter(x => pick ? pick(x) : !fight || hasM(x)).sort((a, b) => ((b.cs && b.cs.k === 'M') ? 1 : 0) - ((a.cs && a.cs.k === 'M') ? 1 : 0));   // 지금 싸우는 원정을 먼저
    if (!xs.length) return note('떠나 있는 원정이 없습니다. 주를 바꿔 보십시오.');
    // 원정 현황 패널의 그 줄을 누름 (expedition.js의 open은 밖으로 나와 있지 않음)
    // 줄의 data-id = 종이 id (expedition.js의 entry) — 차례대로 찾음
    let tries = pick ? 12 : 0;   // 화-38: 막 떠난 원정은 파티가 로비를 나간 뒤에 목록에 오름 — 1초마다 다시 찾음
    const find = () => {
      const rows = [...document.querySelectorAll('#expList .row[data-id]')], ids = xs.map(x => [String(x.q && x.q.id), 'u' + x.uid, 'q' + (x.q && x.q.id)]);
      let row = null; for (const k of ids) { row = rows.find(r => k.includes(r.dataset.id)); if (row) break; }
      if (!row && !fight) row = rows[0];
      if (row) row.click(); else if (tries-- > 0) setTimeout(find, 1000); else note(fight ? '싸움이 있는 원정의 줄을 찾지 못했습니다 — 주를 바꿔 보십시오.' : '원정 현황 패널의 줄을 찾지 못했습니다 — 로비 오른쪽 아래 패널에서 직접 눌러 보십시오.');
    };
    setTimeout(find, 300);
  }

  // ---------- 왼쪽 판 ----------
  const side = $('aside', 'vwSide');
  const qs = (k, v) => { const P = new URLSearchParams(location.search); for (const kk in k) P.set(kk, k[kk]); P.set('nopick', '1'); return '?' + P.toString(); };
  function paint() {
    const s = S(), grp = {};
    ITEMS.forEach(it => (grp[it.g] = grp[it.g] || []).push(it));
    side.innerHTML = '';
    const head = $('div', 'vwHead', `<b>항목 보기</b><button class="vwFold" title="접기">◀</button>`);
    head.querySelector('.vwFold').onclick = () => document.body.classList.toggle('vwFolded');
    side.appendChild(head);
    const st = $('div', 'vwState');
    st.innerHTML = `<label>몇 주째 <input type="number" min="1" max="200" value="${VW.weeks}" class="vwW"></label>
      <label>씨앗 <input type="number" value="${VW.seed}" class="vwSeed"></label>
      <label>봇 <select class="vwBot">${[['manage', '경영'], ['heart', '마음'], ['idle', '가만히'], ['none', '없음']].map(([k, n]) => `<option value="${k}"${k === VW.bot ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      <div class="vwPre">${[4, 12, 24, 36, 48, 60, 72].map(w => `<button data-w="${w}">${w}주</button>`).join('')}</div>
      <label class="vwHold"><span>항목을 열 때 멈춤</span><input type="checkbox" class="vwHoldC"${VW.hold ? ' checked' : ''}></label>
      <button class="vwGo">이 상태로 다시 만들기</button>
      <p class="vwInfo">${s ? `${s.week}주째 · 금고 ${Math.round(s.gold)}G · 인구 ${Math.round(s.pop || 0)} · 모험가 ${(s.advs || []).filter(a => a.alive).length}명 · 떠난 원정 ${(s.active || []).length} · 만드는 데 ${(VW.ms / 1000).toFixed(1)}초` : ''}${VW.err ? '<br><em>상태를 만들다 오류: ' + String(VW.err.message || VW.err) + '</em>' : ''}</p>`;
    const go = w => { location.search = qs({ w: w || st.querySelector('.vwW').value, seed: st.querySelector('.vwSeed').value, bot: st.querySelector('.vwBot').value, v: VW.item }); };
    st.querySelector('.vwGo').onclick = () => go();
    st.querySelector('.vwHoldC').onchange = e => { VW.hold = e.target.checked; if (!VW.hold) play(); };
    st.querySelectorAll('[data-w]').forEach(b => b.onclick = () => go(b.dataset.w));
    side.appendChild(st);
    for (const g in grp) {
      side.appendChild($('div', 'vwG', g));
      for (const it of grp[g]) {
        let ok = true; try { ok = !it.need || !!it.need(s); } catch (e) { ok = false; }
        const b = $('button', 'vwIt' + (it.id === VW.item ? ' on' : '') + (ok ? '' : ' no'), it.name + (ok ? '' : ' <small>상태 없음</small>'));
        b.onclick = () => openItem(it);
        side.appendChild(b);
      }
    }
    side.appendChild($('p', 'vwFoot', `저장은 막혀 있음 · 그림 목록 ${window.VIEWER_LIST ? window.VIEWER_LIST.built.slice(0, 16).replace('T', ' ') : '없음'} (UTC)`));
  }
  function openItem(it) {
    VW.item = it.id; history.replaceState(null, '', qs({ v: it.id }));
    closeAll();
    skipTalk();
    setTimeout(() => { try { it.run(); } catch (e) { note('열지 못했습니다: ' + (e.message || e)); console.error(e); } paint(); }, 60);
  }
  function closeAll() {
    gal.classList.remove('on'); galStop();
    try { UI.close && UI.close(); } catch (e) { /* 무시 */ }
    try { if (window.Smithy && Smithy.isOpen && Smithy.isOpen()) Smithy.close(); } catch (e) { /* 무시 */ }
    try { if (window.PotShop && PotShop.isOpen && PotShop.isOpen()) PotShop.close(); } catch (e) { /* 무시 */ }
    try { if (window.Town && Town.active && Town.close) Town.close(); } catch (e) { /* 무시 */ }
    if (VW.hold) pause();
    try { if (window.Expedition && Expedition.close) Expedition.close(); } catch (e) { /* 무시 */ }
    document.querySelectorAll('.smithWin.on,.potWin.on,#smith.on,#potshop.on').forEach(e => e.classList.remove('on'));
  }
  const toast = $('div', 'vwNote');
  function note(t) { toast.textContent = t; toast.classList.add('on'); clearTimeout(note.h); note.h = setTimeout(() => toast.classList.remove('on'), 4000); }

  // ---------- 그림 모아 보기 ----------
  const gal = $('div', 'vwGal'); let galRaf = 0;
  const galStop = () => { cancelAnimationFrame(galRaf); galRaf = 0; };
  const imgC = {}; const im = src => imgC[src] || (imgC[src] = Object.assign(new Image(), { src }));
  function gallery(kind) {
    gal.innerHTML = ''; gal.classList.add('on');
    const close = $('button', 'vwGalX', '닫기 ✕'); close.onclick = () => { gal.classList.remove('on'); galStop(); }; gal.appendChild(close);
    const cards = [];
    const card = (title, w, h, draw) => { const c = $('figure', 'vwCard'), cv = $('canvas'); cv.width = w; cv.height = h; c.appendChild(cv); c.appendChild($('figcaption', '', title)); gal.appendChild(c); cards.push({ cv, g: cv.getContext('2d'), draw }); };
    if (kind === 'portrait') {
      const NP = window.NPC_PORTRAITS || {};
      const blinkAt = t => { const p = t % 4; return p < 3.7 ? 0 : p < 3.76 ? 1 : p < 3.88 ? 2 : 1; };   // [보기용] 4초마다 한 번 · 반쯤 → 감음 → 반쯤
      for (const name in NP) {
        const P = NP[name], st = im('assets/npc/' + P.key + '_stand.webp'), bl = im('assets/npc/' + P.key + '_blink.webp'), sc = 0.5;
        card(`${name} <small>${P.key} · 눈 [${P.eye.join(', ')}]</small>`, Math.round(P.w * sc), Math.round(P.h * sc), (g, t) => {
          g.clearRect(0, 0, g.canvas.width, g.canvas.height); if (!st.complete || !st.naturalWidth) return;
          g.drawImage(st, 0, 0, P.w * sc, P.h * sc);
          const f = blinkAt(t + P.eye[0] / 97); if (f && bl.complete && bl.naturalWidth) { const [x, y, w, h] = P.eye; g.drawImage(bl, f * w, 0, w, h, x * sc, y * sc, w * sc, h * sc); }
        });
      }
    } else {
      const L = window.VIEWER_LIST || { mons: [], villagers: [] };
      const sheet = (src, fw, fh, fps, label, flip) => { const i = im(src); card(label, Math.round(fw * 0.75), Math.round(fh * 0.75), (g, t) => {
        g.clearRect(0, 0, g.canvas.width, g.canvas.height); if (!i.complete || !i.naturalWidth) return;
        const cols = Math.floor(i.naturalWidth / fw), n = cols * Math.floor(i.naturalHeight / fh), f = Math.floor(t * fps) % Math.max(1, n);
        g.save(); if (flip) { g.translate(g.canvas.width, 0); g.scale(-1, 1); }
        g.drawImage(i, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh, 0, 0, fw * 0.75, fh * 0.75); g.restore();
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, g.canvas.height - 16, 64, 16); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(`${f + 1} / ${n}`, 4, g.canvas.height - 4);
      }); };
      if (kind === 'mon') for (const m of L.mons) for (const a of m.acts) sheet(`assets/expedition_sd/mon_${m.k}_${a}.webp`, 256, 220, a === 'idle' ? 10 : a === 'fall' ? 24 : 16, `${m.k} <small>${a}</small>`);
      if (kind === 'vil') for (const v of L.villagers) for (const a of v.acts) sheet(`assets/lobby_iso/chr/${v.k}_${a}.webp`, 160, 200, a === 'walk' ? 24 : 12, `${v.k} <small>${a}</small>`);
      if (!cards.length) gal.appendChild($('p', 'vwFoot', '그림 목록이 비어 있습니다 — node prototype/tools/viewer/build.js를 다시 돌리십시오.'));
    }
    const t0 = performance.now();
    const loop = () => { const t = (performance.now() - t0) / 1000; for (const c of cards) c.draw(c.g, t); galRaf = requestAnimationFrame(loop); };
    galStop(); loop();
  }

  // ---------- 시작 ----------
  function ready() {
    if (document.getElementById('loading')) return setTimeout(ready, 200);   // main.js가 그림을 다 받을 때까지
    document.body.classList.add('vwOn');
    document.body.appendChild(side); document.body.appendChild(gal); document.body.appendChild(toast);
    // 멈춰 둠: 재생 중이면 일시정지 단추를 한 번 누름 (보는 동안 상태가 흘러가지 않게)
    setTimeout(() => { skipTalk(); pause(); }, 400);
    paint();
    const it = ITEMS.find(x => x.id === VW.item); if (it) setTimeout(() => openItem(it), 700);
    if (VW.err) note('상태를 만들다 오류가 났습니다 — 새 판으로 열었습니다.');
  }
  ready();
})();
