import sys, json
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art'); sys.path.insert(0, __import__('os').path.dirname(__file__))
import iso_render as IR, iso_town as T
from PIL import Image, ImageDraw, ImageFont
CH = '/home/claude/project_f/prototype/assets/lobby_iso/chr/'
fp = '/usr/share/fonts/opentype/noto/NotoSansCJK-Medium.ttc'
F = ImageFont.truetype(fp, 46, index=1)
sc = T.build(3)
panels = []
for tile in (74, 98, 123):
    IR.render(sc, f'r/tv_{tile}.png', elev=30, tile=tile)
    img = Image.open(f'r/tv_{tile}.png').convert('RGBA')
    for sh, (ci, cj) in ((CH + 'warrior_m_idle.webp', (8.6, 11.2)), (CH + 'villager_f_idle.webp', (11.3, 8.4)), (CH + 'mage_f_idle.webp', (12.6, 12.6))):
        fr = Image.open(sh).convert('RGBA').crop((0, 0, 160, 200)); k = tile * 1.76 / 185
        fr = fr.resize((int(160 * k), int(200 * k)), Image.LANCZOS)
        x, y = IR.render.to_px(ci, 0, cj); img.alpha_composite(fr, (int(x - 80 * k), int(y - 197 * k)))
    gx, gy = IR.render.to_px(9.5, 0, 9.5)
    view = Image.new('RGBA', (1920, 1080), (120, 170, 110, 255))
    view.alpha_composite(img, (int(960 - gx), int(560 - gy)))
    d = ImageDraw.Draw(view); d.rectangle([0, 0, 1919, 1079], outline=(50, 50, 50, 255), width=4)
    vis = 1475 / tile
    d.rectangle([20, 14, 1340, 80], fill=(255, 255, 255, 215))
    d.text((34, 18), f'칸 가로 {tile}px · 사람 키 {int(tile*1.76)}px · 화면에 한 변 {vis:.0f}칸쯤', font=F, fill=(25, 25, 25, 255))
    view.convert('RGB').save(f'r/tv_view_{tile}.png'); panels.append(view.resize((768, 432), Image.LANCZOS))
full = Image.open('r/tv_74.png').convert('RGBA')
W = 768 * 2 + 40 * 3; H = 432 * 2 + 40 + 150
sh = Image.new('RGBA', (W, H), (246, 244, 238, 255)); d = ImageDraw.Draw(sh)
Fs = ImageFont.truetype(fp, 34, index=1); Ft = ImageFont.truetype(fp, 28, index=1)
fs = full.copy(); fs.thumbnail((768, 432)); bg = Image.new('RGBA', (768, 432), (120, 170, 110, 255)); bg.alpha_composite(fs, ((768 - fs.width) // 2, (432 - fs.height) // 2))
dd = ImageDraw.Draw(bg); dd.rectangle([0, 0, 767, 431], outline=(50, 50, 50, 255), width=2); dd.rectangle([8, 6, 470, 40], fill=(255, 255, 255, 215)); dd.text((14, 6), '마을 전체 (지금 배치 · 3단계 「읍」)', font=ImageFont.truetype(fp, 24, index=1), fill=(25, 25, 25, 255))
for k, p in enumerate([bg] + panels):
    sh.alpha_composite(p, (40 + (k % 2) * (768 + 40), 70 + (k // 2) * (432 + 40)))
d.text((40, 15), '마을 그림 — 지금 배치(20 × 20 · 건물 자리 17 · 민가 39채)를 2 : 1 · Kenney 조각으로 · 화면 1920 × 1080', font=Fs, fill=(25, 25, 25, 255))
d.text((40, H - 60), '길 = 지금 마을의 길 띠(0–1 · 6–7 · 12–13 · 18–19) · 2 × 2 건물은 집 조각 ×2 · 성은 Castle Kit · 나무는 빈칸에 마구 · 강 · 다리는 빠짐', font=Ft, fill=(90, 90, 90, 255))
sh.convert('RGB').save('r/sheet_town.png'); print(sh.size)
