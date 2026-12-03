# 화살 시트(제미나이 · 마젠타 바탕)를 잘라 미니뷰 크기로 줄임 — 설계 1호 2026-12-03 (결정 42-22)
# 쓰는 법: python3 cut_arrow.py arrow_sheet_원본.png 나갈_폴더
# 하는 일: ① 마젠타를 걷음(min(R,B) - G로 투명도) ② 줄 셋으로 자름 ③ 날아가는 화살은 깃 쪽 · 촉 쪽을 두고 가운데 화살대만 잘라 이음
#          (받은 화살은 길이가 굵기의 9배 — 그대로 줄이면 굵기 4px의 갈색 줄이 됨) ④ 속도선의 분홍기를 흰색으로 ⑤ 가로 40 · 49 · 28px로 줄임
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2].rstrip('/') + '/'
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]
m = np.minimum(r, b) - g; al = 1 - np.clip((m - 40) / 140, 0, 1)
rr = np.where(m > 20, g + (r - g) * al, r); bb = np.where(m > 20, g + (b - g) * al, b)
o = Image.fromarray(np.dstack([rr, g, bb, al * 255]).clip(0, 255).astype(np.uint8), 'RGBA')
def band(y0, y1, x0, x1):
    c = o.crop((x0, y0, x1, y1)); return c.crop(c.split()[3].point(lambda v: 255 if v > 24 else 0).getbbox())
A, S, K = band(90, 240, 100, 1000), band(400, 560, 30, 1000), band(640, 880, 120, 700)   # 날아가는 것 · 속도선 · 박힌 것 (1117 x 960 시트의 자리)
h = A.height; short = Image.new('RGBA', (190 + 110 + 159, h), (0, 0, 0, 0))
short.paste(A.crop((0, 0, 190, h)), (0, 0)); short.paste(A.crop((300, 0, 410, h)), (190, 0)); short.paste(A.crop((620, 0, 779, h)), (300, 0))
st = np.asarray(S.crop((0, 0, 100, S.height)).resize((100, h))).astype(np.float32)
semi = (st[..., 3] < 250) & (st[..., 3] > 0) & (st[..., 1] > 110)
for ch in (0, 1, 2): st[..., ch] = np.where(semi, 255, st[..., ch])
ss = Image.new('RGBA', (100 + short.width, h), (0, 0, 0, 0)); ss.paste(Image.fromarray(st.astype(np.uint8), 'RGBA'), (0, 0)); ss.alpha_composite(short, (92, 0))
for im, w, name in ((short, 40, 'arrow.png'), (ss, 49, 'arrow_streak.png'), (K, 28, 'arrow_stuck.png')):
    im.resize((w, max(1, round(im.height * w / im.width))), Image.LANCZOS).save(out + name)
