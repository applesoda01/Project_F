# 사람 그림 넷 (12-02) — LTX 깜빡임 영상에서 눈 부분만 가져와 원래 그림에 붙임
# 쓰는 법: python3 blink_from_video.py 원본.png 영상칸폴더 crop_x0 crop_y0 crop_w crop_h eyes.json half칸 closed칸 출력앞이름
import sys, os, json, numpy as np, cv2
from PIL import Image

src, fdir = sys.argv[1], sys.argv[2]
cx0, cy0, cw, ch = map(int, sys.argv[3:7]); eyes = json.load(open(sys.argv[7]))
half_i, closed_i = int(sys.argv[8]), int(sys.argv[9]); outp = sys.argv[10]

full = np.array(Image.open(src).convert('RGB')).astype(np.float32)
O = full[cy0:cy0 + ch, cx0:cx0 + cw]
def fr(i): return np.array(Image.open(f'{fdir}/f_{i:02d}.png').convert('RGB').resize((cw, ch), Image.LANCZOS)).astype(np.float32)
F0 = fr(1)

# 1) 위치 맞추기: 얼굴 둘레에서 영상 첫 칸 ↔ 원본의 어긋남(phase correlation)
ex0 = min(e['box'][0] for e in eyes) - cx0; ex1 = max(e['box'][2] for e in eyes) - cx0
ey0 = min(e['box'][1] for e in eyes) - cy0; ey1 = max(e['box'][3] for e in eyes) - cy0
R = (slice(max(0, ey0 - 60), ey1 + 80), slice(max(0, ex0 - 60), ex1 + 60))
g = lambda a: cv2.cvtColor(a[R].astype(np.float32), cv2.COLOR_RGB2GRAY)
(dx, dy), _ = cv2.phaseCorrelate(g(O), g(F0))
M = np.float32([[1, 0, -dx], [0, 1, -dy]])
sh = lambda a: cv2.warpAffine(a, M, (cw, ch), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

# 2) 색 맞추기: 눈 둘레(눈 자체는 뺌)에서 채널마다 O ≈ a·F0 + b
F0s = sh(F0)
yy, xx = np.mgrid[0:ch, 0:cw]
def ell(m, grow):
    out = np.zeros((ch, cw), np.float32)
    for e in eyes:
        x0, y0, x1, y1 = e['box']; x0 -= cx0; x1 -= cx0; y0 -= cy0; y1 -= cy0
        ccx, ccy = (x0 + x1) / 2, (y0 + y1) / 2; ax, ay = (x1 - x0) / 2 + grow, (y1 - y0) / 2 + grow
        r = ((xx - ccx) / ax) ** 2 + ((yy - ccy) / ay) ** 2
        out = np.maximum(out, np.clip((1 - r) / m, 0, 1))
    return out
ring = (ell(0.01, 14) > 0) & (ell(0.01, 3) == 0)
ab = []
for c in range(3):
    A = np.vstack([F0s[..., c][ring], np.ones(ring.sum())]).T
    ab.append(np.linalg.lstsq(A, O[..., c][ring], rcond=None)[0])
# 기울기가 크게 어긋나면(수염 · 머리카락이 띠에 섞인 경우 — 오르한) 살색 픽셀의 평균 차이만 맞춤
if min(x[0] for x in ab) < 0.8:
    skin = ring & (O[..., 0] > O[..., 1]) & (O[..., 1] > O[..., 2]) & (O.mean(2) > 90) & (np.abs(O[..., 0] - O[..., 2]) > 25)
    ab = [(1.0, float(np.median(O[..., c][skin] - F0s[..., c][skin]))) for c in range(3)]
fix = lambda a: np.dstack([a[..., c] * ab[c][0] + ab[c][1] for c in range(3)])

# 3) 붙이기: 눈 둘레 타원(가장자리 부드럽게)만 영상 칸으로
mask = ell(0.35, 6)[..., None]
res = {}
for name, i in (('half', half_i), ('closed', closed_i)):
    Fk = fix(sh(fr(i)))
    mk = mask
    if os.environ.get('MASK') == 'diff':
        # 실제로 바뀐 픽셀만 붙임 (눈 둘레 살이 통째로 밝아지지 않게): 영상 첫 칸 대비 바뀐 곳 → 넓히고 부드럽게
        ch_ = (np.abs(sh(fr(i)) - F0s).max(2) > 14).astype(np.uint8) * (ell(0.01, 8) > 0)
        ch_ = cv2.dilate(ch_.astype(np.uint8), np.ones((5, 5), np.uint8))
        mk = np.clip(cv2.GaussianBlur(ch_.astype(np.float32), (0, 0), 1.6) * 1.6, 0, 1)[..., None]
    comp = O * (1 - mk) + Fk * mk
    out = full.copy(); out[cy0:cy0 + ch, cx0:cx0 + cw] = comp
    Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(f'{outp}_{name}_full.png')
print('shift', round(dx, 2), round(dy, 2), 'color', [tuple(round(float(v), 3) for v in x) for x in ab])
