# 로비 칸 수 견줌 (2026-12-02 · 아키 · 결정 37 뒤): 한 변 8 · 10 · 14칸을 같은 화면 가로(1,475px)에 그림. 경로 U(Furniture Kit OBJ)는 키트를 푼 곳으로 바꿔 씀
import sys, json
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art')
import iso_render as IR
from PIL import Image, ImageDraw, ImageFont
U = '/tmp/kx/fu/Models/OBJ format/'
CH = '/home/claude/project_f/prototype/assets/lobby_iso/chr/'
FLOOR_W = 1475            # 지금 로비 바닥의 화면 가로(1920 × 1080 기준)
CHAR_PER_CELL = 1.76      # 지금 로비: 사람 키 ÷ 칸 가로 (14칸 · 칸 105px · 사람 185px)
S = 1.7                   # 가구 배율(1칸 = 1 단위일 때 사람 키 1.76칸에 맞춤 [어림])
def scene(N):
    o = []
    for i in range(N):
        for j in range(N): o.append({"obj": U + "floorFull.obj", "x": i + 0.5, "z": j - 0.5})
    for i in range(N): o.append({"obj": U + ("wallWindow.obj" if i % 4 == 2 else "wall.obj"), "x": i + 0.5, "z": -0.5, "scale": [1, 1.7, 1]})
    for j in range(N): o.append({"obj": U + ("wallDoorway.obj" if j == N - 2 else "wall.obj"), "x": -0.5, "z": j - 0.5, "rot": 90, "scale": [1, 1.7, 1]})
    # 같은 가구를 같은 칸에 (뒤쪽 모서리부터)
    o += [{"obj": U + "bookcaseClosedWide.obj", "x": 2.9, "z": -0.45, "scale": S},
          {"obj": U + "pottedPlant.obj", "x": 0.2, "z": 0.2, "scale": S},
          {"obj": U + "tableCloth.obj", "x": 3.5, "z": 2.2, "scale": S},
          {"obj": U + "chair.obj", "x": 2.4, "z": 1.75, "scale": S}, {"obj": U + "chair.obj", "x": 2.4, "z": 3.4, "rot": 180, "scale": S},
          {"obj": U + "benchCushion.obj", "x": 5.6, "z": -0.45, "scale": S},
          {"obj": U + "coatRackStanding.obj", "x": 0.3, "z": 4.6, "scale": S}]
    return {"grid": [N, N], "objs": o}
def frame(sheet, i, j, cell):   # 사람 그림 한 칸(idle 첫 칸) · 발밑 197
    im = Image.open(sheet).convert('RGBA').crop((0, 0, 160, 200))
    k = cell * CHAR_PER_CELL / 185
    return im.resize((max(1, int(160 * k)), max(1, int(200 * k))), Image.LANCZOS), k
out = []
for N in (8, 10, 12, 14):
    tile = FLOOR_W / N
    IR.render(scene(N), f'r/sz/room{N}.png', elev=30, tile=int(round(tile)), grid=True)
    img = Image.open(f'r/sz/room{N}.png').convert('RGBA')
    for (sh, ci, cj) in ((CH + 'warrior_m_idle.webp', 4, 3), (CH + 'mage_f_idle.webp', 6, 4), (CH + 'archer_f_idle.webp', 2, 5)):
        try:
            fr, k = frame(sh, ci, cj, tile)
        except FileNotFoundError:
            continue
        x, y = IR.render.to_px(ci, 0.05, cj)
        img.alpha_composite(fr, (int(x - 80 * k), int(y - 197 * k)))
    img.save(f'r/sz/room{N}_chr.png'); out.append((N, tile, img.size))
print(out)
