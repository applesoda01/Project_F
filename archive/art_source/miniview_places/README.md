# 미니뷰의 장소 그림 (결정 42-2 · 42-3)

새 장소(물가 · 바위와 동굴 · 유적)의 바닥 타일 · 채움 · 지형지물을 만드는 자료입니다.

- `장소_틀.png` — 상자의 비율이 게임의 규칙대로인 틀(위 타일 32 × 44 셋 · 채움 32 × 32 둘 · 지형지물 여섯). 제미나이에 `참고_숲_묶음.png`(그림체) → 이 틀의 차례로 붙이고 프롬프트를 넣습니다.
- `cut_sheet.py <받은 시트>` — 마젠타 바탕을 걷고(바깥에서 닿는 것만) 상자 선을 걷어 게임 크기로 줄입니다. 지형지물은 받침 띠를 12px만 남겨 바닥에 묻히게 자릅니다. 시트마다 상자가 붙은 곳 · 표시가 얹힌 곳은 손으로 봐야 합니다.
- 규칙(결정 42-3): 위 타일은 위 8줄에 튀어나온 것만 · 좌우가 어느 타일과도 이어짐 · 테두리 없음 / 채움은 네 변이 이어지고 **둘은 같은 재질** / 지형지물은 밑동 12px이 묻힘 · 그림자 없음 · 가장 큰 것 136px.
- `ruins/ruins_sheet_원본.png` — 유적(사용자가 제미나이로 · 2026-12-03). 게임에 넣은 것: `prototype/assets/expedition/ruins_a · b · c` · `rdirt_a · b`(흙 하나와 그 좌우 뒤집음) · `o_r_pillar · arch · column · head · urn · wall`.

## 더한 규칙 (결정 42-4 · 12-03 14:30)

- 위 타일의 층(걷는 면 / 흙)의 경계는 **곧은 가로줄**이고 모든 타일에서 높이가 같습니다. 타일의 좌우 끝에는 돌이나 풀을 걸치지 않습니다 — 물가의 첫 타일은 경계가 물결쳐 이으면 어긋났습니다.
- 제미나이의 표시(별)는 늘 **오른쪽 아래 구석**에 찍힙니다(1264 × 843에서 1140 · 725쯤). 틀의 그 구석을 비웁니다.
- 같은 프롬프트로 두 번 받아 나은 쪽을 고릅니다 — 규격을 지키는 정도가 받을 때마다 다릅니다.

## 물가 (12-03 15:38 · 사용자 「그러자」)

- `water/water_tiles_원본.png` — 위 타일 넷 · 채움 둘만 다시 받은 것(층의 경계가 곧은 가로줄 — 42-4). `cut_tiles.py <받은 시트>`로 자름.
- `water/water_sheet_원본.png` — 지형지물 여섯을 쓴 시트(이 시트의 타일은 층의 경계가 물결쳐 쓰지 않음). `cut_sheet.py`의 법으로 자르고 붙은 상자는 손으로 가름.
- `water/미리보기.png` — 게임의 법대로 깔아 본 것(위: 지형지물 45% · 아래: 100%).
- 게임에 넣은 것: `prototype/assets/expedition/water_a · b · c · d` · `wdirt_a · b` · `o_w_birch · willow · post · boulder · reeds · boat`.
- 약점: 바닥이 모래와 자갈이라 물이 보이지 않습니다 — 「물가」로 읽히는 것은 버드나무 · 갈대 · 배 쪽입니다.

## 틀 2 · 동굴의 프롬프트 (12-03 16:11)

- `장소_틀_2.png` — 표시(별)가 찍히는 **오른쪽 아래 구석을 비운** 틀. 윗줄 = 지형지물 여섯(밑동 띠 40px) · 아랫줄 = 위 타일 넷(안의 선 둘: 위 2칸 = 튀어나온 것만 · 가운데 6칸 = 걷는 면 · 아래 3칸 = 흙) + 채움 둘. 새 장소는 이 틀을 씁니다.
- 붙이는 차례: `참고_숲_묶음.png`(그림체) → `장소_틀_2.png`(자리) → 아래 글.

```
Use the first image only as the art-style reference (pixel art: same pixel size, outline weight and palette feel).
Use the second image as the exact layout template: draw one item inside each box, keep every box at the same position and size, keep the thin dark box outlines, and draw nothing outside the boxes.

Theme: rocky cave / cavern, side view, for a fantasy guild game.

TOP ROW - six background props, one per box, left to right:
1. a tall stalagmite rock pillar
2. a large rock arch (cave mouth) with a dark inside
3. a cluster of teal-blue crystals growing from a rock
4. a mossy boulder pile
5. a small old lantern on a wooden stake
6. a low, wide rubble pile with a broken wooden mine support beam
Prop rules: each prop fills its box up to the top and stands on the bottom edge. The thin strip under the line at the bottom of each box is the part buried in the ground - continue the base of the prop straight down through that strip (plain rock or wood, no grass, no ground patch). No cast shadow, no ground, no glow outside the prop.

BOTTOM ROW, first four boxes - ground top tiles (8 units wide x 11 units tall):
- Above the upper line (top 2 units): empty magenta. Only a few small things may poke up here (pebbles, tiny rock nubs, a moss tuft), away from the left and right edges.
- Between the two lines (6 units): the walking surface - flat grey-brown cave rock floor with small cracks and pebbles. It fills the full width, edge to edge.
- Below the lower line (3 units): a dark packed rock layer with a few embedded stones.
- The top of the walking surface is a perfectly straight horizontal line at the upper guide line. The border between the surface and the dark layer is a perfectly straight horizontal line at the lower guide line. Both lines are at the same height in all four tiles.
- The four tiles must connect seamlessly left to right in any order: same base colors at the left and right edges, no object touching or crossing the left or right edge, no border, no frame, no vignette.
- The four tiles differ only in small details (crack positions, pebbles, one moss patch).

BOTTOM ROW, last two boxes - underground fill tiles (squares):
- Dark cave rock with embedded stones, the same material and colors as the dark layer of the top tiles. Both squares use the same material; only the stone positions differ.
- Seamless on all four sides, fills the whole square, no border.

General: crisp pixel art, no blur, no text, no letters, no numbers, no labels. The background stays solid flat magenta #FF00FF everywhere outside the art. Do not use magenta, pink or purple inside the art (the crystals are teal-blue). Leave the bottom-right corner of the image completely empty magenta.
```

## 동굴 (12-03 16:17 · 사용자 「그렇게 하자」)

- `cave/cave_sheet_원본.png` — 틀 2와 위의 글로 받은 것. **틀을 따르지 않았습니다**(바닥이 타일 넷이 아니라 긴 띠 하나 · 두 번 받아도 같음 · 지형지물 여섯은 모두 같은 높이 · 채움 네모 하나에 표시가 찍힘).
- 그래도 층의 경계가 곧은 가로줄이라 잘라 썼습니다 — `cut_cave.py <받은 시트>`: 띠에서 좌우 끝이 민 자리 셋을 골라 위 타일 셋(걷는 면 114px = 24줄) · 띠의 흙 층에서 채움 둘(아래 절반은 뒤집어 이음 — 게임에서는 위 17줄만 보임) · 지형지물은 틀의 비율로 높이를 다시 매김(124 · 104 · 72 · 58 · 64 · 50) · 분홍 물듦과 등불의 빛무리를 걷음.
- 게임에 넣은 것: `cave_a · b · c` · `cdirt_a · b` · `o_c_stalag · mouth · crystal · boulder · lantern · rubble`.
- 배움: 한 장에 타일 상자 여럿을 주면 긴 띠로 합쳐 그리기 쉽습니다. 띠가 곧으면 잘라 쓰는 쪽이 다시 받기보다 빠릅니다. 타일을 따로따로 받으려면 물가처럼 타일만의 시트로.

