import sys, math, json
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art')
import iso_render as IR
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
F = '/tmp/kx/ft/Models/OBJ format/'; C = '/tmp/kx/castle-kit/Models/OBJ format/'
CH = '/home/claude/project_f/prototype/assets/lobby_iso/chr/'
fp = '/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc'
Fh = ImageFont.truetype(fp, 30, index=1); Fl = ImageFont.truetype(fp, 22, index=1)
TILE = 123
def outline(im, px=2, col=(60, 40, 30, 255)):
    a = im.split()[3]; e = a.filter(ImageFilter.MaxFilter(px * 2 + 1))
    o = Image.new('RGBA', im.size, col); o.putalpha(e); o.alpha_composite(im); return o
def shadow(im, dx, dy, alpha=90):
    a = im.split()[3].point(lambda v: alpha if v > 0 else 0)
    s = Image.new('RGBA', im.size, (20, 20, 40, 0)); s.putalpha(a)
    out = Image.new('RGBA', (im.width + abs(dx), im.height + abs(dy)), (0, 0, 0, 0)); out.alpha_composite(s, (max(0, dx), max(0, dy))); out.alpha_composite(im, (max(0, -dx), max(0, -dy))); return out
sc = {"grid": [2, 2], "objs": [{"obj": C + "ground.obj", "x": i, "z": j} for i in range(2) for j in range(2)]}
for r in (0, 90, 180, 270):
    sc['objs'].append({"obj": F + ("wall-wood-door.obj" if r == 90 else "wall-wood.obj"), "x": 0.5, "z": 0.5, "rot": r, "scale": 2})
sc['objs'].append({"obj": F + "roof-high-point.obj", "x": 0.5, "z": 0.5, "y": 2, "scale": 2})
IR.render(sc, 'r/spec_house.png', elev=30, tile=TILE)
house = Image.open('r/spec_house.png').convert('RGBA')
P = IR.render.to_px
W, H = 2400, 900
sh = Image.new('RGBA', (W, H), (246, 244, 238, 255)); d = ImageDraw.Draw(sh)
d.text((30, 18), '타일 한 장 규격 (안) — 2 : 1 · 칸 가로 123px 기준', font=Fh, fill=(25, 25, 25, 255))
# 1) 칸과 높이 자
ox, oy = 150, 700
q = lambda x, y, z: (ox + (x - z) * TILE / 2, oy + (x + z) * TILE / 4 - y * TILE / math.sqrt(2) * math.cos(math.radians(30)))
d.polygon([q(0,0,0), q(1,0,0), q(1,0,1), q(0,0,1)], outline=(200, 40, 40, 255), fill=(255, 230, 220, 255))
d.text((ox - 60, oy + 70), f'한 칸: 가로 {TILE} · 세로 {TILE//2}px', font=Fl, fill=(30, 30, 30, 255))
for k in range(4):
    a, b = q(1, k, 1), q(1, k + 1, 1); d.line([a, b], fill=(40, 90, 200, 255), width=4); d.text((a[0] + 10, a[1] - 30), f'{k+1}', font=Fl, fill=(40, 90, 200, 255))
d.text((ox - 120, oy - 400), f'높이 1단위 = 칸 한 변\n= 화면 {TILE / math.sqrt(2) * math.cos(math.radians(30)):.0f}px\n벽 · 한 층 = 2단위', font=Fl, fill=(40, 90, 200, 255))
# 2) 기준점
hx, hy = 520, 170
sh.alpha_composite(house, (hx, hy))
ax, ay = P(1.5, 0, 1.5); ax += hx; ay += hy
d.ellipse([ax - 9, ay - 9, ax + 9, ay + 9], fill=(220, 30, 30, 255)); d.text((hx - 40, hy + house.height + 50), '빨간 점 = 기준점: 차지한 칸의 앞 꼭짓점\n깊이 = gx + w + gy + d (지금 마을과 같음)', font=Fl, fill=(200, 30, 30, 255))
d.text((hx, hy + house.height + 10), '2 × 2 건물 · 한 층(벽 2단위) + 지붕', font=Fl, fill=(30, 30, 30, 255))
# 3) 빛 · 그림자 · 외곽선 세 가지
xs = [1080, 1500, 1920]
labs = ['외곽선 없음 · 그림자 없음', '외곽선 2px · 그림자 오른쪽 아래', '외곽선 4px · 그림자 오른쪽 아래']
for k, x in enumerate(xs):
    im = house.copy()
    if k >= 1: im = outline(im, 2 if k == 1 else 4); im = shadow(im, 14, 8)
    sh.alpha_composite(im, (x, 170)); d.text((x, 170 + house.height + 30), labs[k], font=Fl, fill=(30, 30, 30, 255))
# 사람 크기 견줌
fr = Image.open(CH + 'warrior_m_idle.webp').convert('RGBA').crop((0, 0, 160, 200)); kk = TILE * 1.76 / 185
fr = fr.resize((int(160 * kk), int(200 * kk)), Image.LANCZOS)
sh.alpha_composite(fr, (int(xs[1] + house.width - 30), int(170 + house.height - fr.height - 20)))
d.text((xs[1] + house.width - 60, 170 + house.height - 10), '사람(로비 비율)', font=Fl, fill=(80, 80, 80, 255))
# 빛 화살표
d.line([(2340, 110), (2280, 170)], fill=(230, 170, 30, 255), width=6); d.polygon([(2280, 170), (2302, 140), (2290, 165)], fill=(230, 170, 30, 255))
d.text((1900, 70), '빛: 화면 왼쪽 위 → 오른쪽 아래', font=Fl, fill=(180, 120, 20, 255))
d.text((30, H - 60), '바탕 모델: Kenney Fantasy Town Kit · Castle Kit (CC0) · 렌더: prototype/tools/art/iso_render.py · 외곽선 · 그림자는 렌더 뒤에 덧입힌 시험', font=Fl, fill=(100, 100, 100, 255))
sh.convert('RGB').save('r/spec.png'); print(sh.size, house.size)
