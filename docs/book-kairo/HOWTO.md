# 카이로소프트 책 — 조사하는 법

> 2026-12-02 · 아키(Opus)가 모험 · 던전 16개를 조사하며 쓴 방법. **같은 날 22시에 모든 부를 아키가 마침**(사용자 21:47 「그냥 아키가 조사해줘」 — 나눠 맡기는 안은 쓰지 않음). 게임을 더하거나 고칠 때 같은 모양으로 쓰도록 남겨 둠.

## 0. 지킬 것

- **공개 저장소:** 개인 정보 · 취향 · PC 경로를 쓰지 않음.
- **남의 글은 옮겨 적지 않음.** 제 말로 줄이고, 표는 칸 이름 · 개수 · 대표 몇 줄만. 전체는 링크로.
- **파일에 넣는 시각은 짐작하지 않음.** 스크립트 안에서 `TZ=Asia/Seoul date '+%Y-%m-%d %H:%M'`로 넣음.
- **Project F에 들이기로 정하지 않음.** 쪽 끝의 「Project F와 견줄 때 눈에 띄는 것 (정하지 않음)」에 보기만 적음. 판단은 아키 · Fable.
- 게임 파일(prototype/)은 건드리지 않음.

## 1. 한 게임을 쓰는 차례

1. **영어 위키 본 쪽** — `https://kairosoft.wiki.gg/wiki/<영어 이름>` (WebFetch로 읽힘). 해 · 판 · 하위 쪽 목록을 얻음.
2. **영어 위키 하위 쪽** — Structures · Items · Equipment · Jobs · Staff · Manual(Transcript:Manual_(…)) · Endgame … 쪽 이름은 `<쪽>_(<게임 이름>)`.
3. **일본어 위키** — `https://wikiwiki.jp/kairoparknew/<쪽 이름>/all` (「一括表示」 = 한 쪽에 다 모임).
   - **WebFetch로는 막힘(client_error).** 앱 안 브라우저(built-in browser)로만 열림. 브라우저가 없는 세션이면 이 단계는 건너뛰고 「일본어 위키는 열지 못함」이라고 적음.
   - 쪽 이름은 `https://wikiwiki.jp/kairoparknew/others/kairosoft-games-list`에서 게임 이름의 링크로 찾음.
   - 긴 쪽은 아래 2장의 스크립트로 **표의 머리와 앞 2 ~ 3줄만** 뽑음.
4. [적는 법](src/format.md)의 12칸 순서로 `src/games/<slug>.md`를 씀. 머리에 `> 조사한 때: <시각> · <누가> · 출처`.
5. 쪽을 다 쓰면 목차 · 부 개요 · 비교표 · README · changelog를 고치고 짓고 커밋(3장).

새 쪽을 쓰고 목차 · 부 · 비교표 1장까지 한 번에 이을 때는 `docs/tools/kairo-new.py <json>`(머리 주석에 꼴) — 마을 · 가게 · 공원 · 제작 · 스포츠 · 일본판 67쪽을 이것으로 씀.

이미 있는 쪽에 하위 쪽 내용을 **더할** 때는 `docs/tools/kairo-add.py`를 씀:

```
python3 docs/tools/kairo-add.py <slug> <json>
# json: {"sections": {"3": "마크다운", "6": "…"}, "links": "[쪽](url) · …",
#        "left": "아직 읽지 않은 쪽", "pf": "- **(…)** 견줄 것 한 줄"}
```

칸 번호(「2 ~ 3」처럼 묶인 칸도 됨) 끝에 「더 읽은 것」 묶음으로 붙이고, 출처 칸과 머리의 시각을 고침.

## 2. 일본어 위키 뽑기 (앱 안 브라우저의 JavaScript)

브라우저에서 kairoparknew 쪽 하나를 연 뒤, 그 탭에서 한 번 정의하고 게임마다 부름:

```js
window.digest = async (s, maxText = 170, rows = 2) => {
  const h = await fetch('/kairoparknew/' + s + '/all').then(r => r.text());
  const d = new DOMParser().parseFromString(h, 'text/html');
  const b = d.querySelector('#body'); const out = []; let buf = '';
  const skip = /まずはじめに|掲示板|コメント|元ネタ|実績|トロフィー|他サイト|お知らせ|管理者|編集/;
  let skipping = false;
  const walk = el => { for (const c of el.children) { const tg = c.tagName;
    if (/^H[2-4]$/.test(tg)) { if (buf) { out.push(buf.slice(0, maxText)); buf = ''; }
      const t = c.textContent.replace(/\s+/g, ' ').trim(); skipping = skip.test(t);
      if (!skipping) out.push('#'.repeat(+tg[1] - 1) + ' ' + t); }
    else if (skipping) continue;
    else if (tg === 'TABLE' || c.querySelector?.(':scope > table')) {
      const tb = tg === 'TABLE' ? c : c.querySelector('table'); const trs = [...tb.querySelectorAll('tr')];
      if (buf) { out.push(buf.slice(0, maxText)); buf = ''; }
      out.push('[表 ' + trs.length + '行] ' + trs.slice(0, rows + 1).map(r => [...r.cells].map(x => x.textContent.replace(/\s+/g, ' ').trim()).join('|')).join(' / ')); }
    else if (/^(P|UL|OL|DL|PRE|BLOCKQUOTE)$/.test(tg)) buf += c.textContent.replace(/\s+/g, ' ').trim() + ' ';
    else if (tg === 'DIV') walk(c); } };
  walk(b); if (buf) out.push(buf.slice(0, maxText)); return out.join('\n');
};
(await digest('lobby')).slice(0, 12000)
```

한 게임이 1만 자 안팎으로 줄어듦. 「攻略一覧 · ガイド · フォーラム」 같은 바깥 링크 줄은 버려도 됨.

## 3. 커밋

- 쪽을 쓴 뒤: `SUMMARY.md`의 `- [이름]()`를 `- [이름](games/<slug>.md)`로 · `parts/<부>.md`의 줄을 `씀 (MM-DD)`로 · `compare.md` 1장 표에 한 줄 · `README.md`의 진행 수 · `changelog.md`에 한 줄.
- 짓기: `/tmp/mdbook_dl/mdbook build docs/book-kairo` (지은 것은 `docs/book/kairo/`).
- 커밋은 몇 게임씩 묶어서: `카이로소프트 책: <게임들> (<부> n / m)`. dev/v6 브랜치 · force push 없음.
