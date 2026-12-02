# 서 있기(숨쉬기) 다시 (2026-12-02 · 사용자 14:24 「스케일이 커지고 작아지는 느낌」)
# 예전(vil_motion_pp.py idle): 발을 기준으로 몸 전체를 세로로 최대 +10px 늘림 → 머리까지 커졌다 작아짐.
# 이번: 다리 · 허리 아래는 그대로, 허리 → 목 사이만 조금 늘이고, 머리는 크기 그대로 위로 옮김(최대 d px).
# python3 idle_breath2.py 시작rgba.png 출력폴더 [d=4] [neck=0.42] [waist=0.66]
import sys, os, math, cv2, numpy as np
from PIL import Image
src, out = sys.argv[1:3]; d = float(sys.argv[3]) if len(sys.argv) > 3 else 4.0
neckF = float(sys.argv[4]) if len(sys.argv) > 4 else 0.42; waistF = float(sys.argv[5]) if len(sys.argv) > 5 else 0.66
os.makedirs(out, exist_ok=True)
W, H, N, COLS, FOOT, CX, HT = 640, 800, 36, 12, 787, 320, 516
im = np.array(Image.open(src).convert('RGBA')).astype(np.float32)
al = im[..., 3] / 255; ys, xs = np.nonzero(al > 0.5); x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
s = HT / (y1 - y0 + 1)
M = np.float32([[s, 0, CX - s * (x0 + x1) / 2], [0, s, FOOT - s * y1]])
pm = np.dstack([im[..., :3] * al[..., None], im[..., 3]])
base = cv2.warpAffine(pm, M, (W, H), flags=cv2.INTER_AREA, borderValue=0)
top = FOOT - HT; neck = top + neckF * HT; waist = top + waistF * HT
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
frames = []
for i in range(N):
    ph = 0.5 * (1 - math.cos(2 * math.pi * i / N))
    dy = np.where(yy >= waist, 0, np.where(yy <= neck, d, d * (waist - yy) / (waist - neck))) * ph
    w = cv2.remap(base, xx, yy + dy, cv2.INTER_LINEAR, borderValue=0)
    a = w[..., 3:] / 255; c = np.where(a > 0.004, w[..., :3] / np.maximum(a, 1e-4), 0)
    f = np.dstack([np.clip(c, 0, 255), w[..., 3]]).astype(np.uint8)
    Image.fromarray(f).save(f'{out}/f_{i:02d}.png'); frames.append(Image.fromarray(f))
sheet = Image.new('RGBA', (160 * COLS, 200 * math.ceil(N / COLS)), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.paste(f.resize((160, 200), Image.LANCZOS), ((i % COLS) * 160, (i // COLS) * 200))
sheet.save(f'{out}/idle_sheet.webp', lossless=True); print(out, sheet.size, 'neck', round(neck), 'waist', round(waist))
