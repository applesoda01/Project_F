# 주민 걷기 다시 (2026-12-02) — LTX 3초 영상(마젠타) → 키잉 → 정확히 두 걸음(한 주기) 구간을 찾아 24장 → 게임 시트(÷4)
# python3 walk_loop2.py 영상.mp4 출력폴더
# 11-25의 문제: 세 걸음(홀수)이라 이음새가 튐 → 주기 P(장)를 찾아 [t0, t0+P)만 씀. 마지막 장 → 첫 장이 자연스럽게 이어짐.
import sys, os, json, math, cv2, numpy as np
from PIL import Image
sys.argv_ = sys.argv; src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'vil_motion_pp.py'), encoding='utf-8').read().split('frames=[]')[0].replace("mode,src,out=sys.argv[1:4]; os.makedirs(out,exist_ok=True)", "mode='walk'"))
cap = cv2.VideoCapture(src); fr = []
while True:
    ok, x = cap.read()
    if not ok: break
    fr.append(cv2.cvtColor(x, cv2.COLOR_BGR2RGB))
T = len(fr)
bg = np.median(np.concatenate([fr[0][:6].reshape(-1, 3), fr[0][:, :6].reshape(-1, 3)]).astype(np.float32), 0)
keyed = [key(f, bg) for f in fr]
col0, al0 = keyed[0]; x0, x1, y0, y1 = bbox(al0)
s = SPEC['h'] / (y1 - y0 + 1); M = np.float32([[s, 0, SPEC['cx'] - s * (x0 + x1) / 2], [0, s, SPEC['foot'] - s * y1]])
small = [cv2.resize((a > 0.5).astype(np.float32), (a.shape[1] // 4, a.shape[0] // 4), interpolation=cv2.INTER_AREA) for c, a in keyed]
# 다리 부분(아래 45%)의 모양으로 주기를 찾음
yl = int((y0 + 0.55 * (y1 - y0)) / 4)
legs = [m[yl:] for m in small]; ups = [m[:yl] for m in small]
start_min = 6
# 걸음 주기: 발 사이 폭(발 높이의 가로 폭)이 커지는 봉우리 = 한 걸음 → 두 걸음 = 봉우리 간격 × 2
fy0 = int((y1 - 0.09 * (y1 - y0)) / 4); fy1 = int(y1 / 4) + 2
spread = []
for m in small:
    xs = np.where(m[fy0:fy1].max(0) > 0.3)[0]; spread.append((xs.max() - xs.min()) if len(xs) else 0)
spread = np.convolve(np.array(spread, float), np.ones(3) / 3, mode='same')
pk = [t for t in range(start_min, T - 1) if spread[t] >= spread[t - 1] and spread[t] > spread[t + 1] and spread[t] > np.percentile(spread, 60)]
gaps = np.diff(pk); S = float(np.median(gaps)) if len(gaps) else 16.0
Pc = range(max(16, int(round(2 * S)) - 3), int(round(2 * S)) + 4)
best = None
for P in Pc:
    for t0 in range(start_min, T - P):
        dd = np.abs(legs[t0] - legs[t0 + P]).mean()
        half = np.abs(legs[t0] - legs[t0 + P // 2]).mean()
        ub = max(np.abs(ups[t0] - ups[t0 + i]).mean() for i in range(0, P, 2))
        sc = dd + 0.5 * ub
        if best is None or sc < best[0]: best = (sc, P, t0, dd, half)
_, P, t0, dd, half = best
sel = [t0 + round(i * P / SPEC['n']) for i in range(SPEC['n'])]
# 색: 장마다 캐릭터 평균색을 시작 그림(REF)에 맞춤 (LTX가 녹색으로 끌어감)
ref = os.environ.get('REF'); gains = []
if ref:
    r = np.array(Image.open(ref).convert('RGBA')).astype(np.float32); rm = r[..., :3][r[..., 3] > 200].mean(0)
frames = []
for i in sel:
    c, a = keyed[i]; g = np.ones(3, np.float32)
    if ref: g = np.clip(rm / np.maximum(c[a > 0.98].mean(0), 1), 0.8, 1.25)
    c = np.clip(c * g, 0, 255)
    if os.environ.get('HEADGREEN'):   # 머리(그림 위 40%)의 녹색 기운만 누름 — LTX가 머리카락 빛을 초록으로 그림 (셔츠의 민트는 목 아래라 그대로)
        yh = int(y0 + 0.40 * (y1 - y0)); hd = c[:yh]; lim = (hd[..., 0] + hd[..., 2]) / 2 + 6
        hd[..., 1] = np.where(hd[..., 1] > lim, lim + (hd[..., 1] - lim) * 0.2, hd[..., 1]); c[:yh] = hd
    gains.append(g.round(3).tolist()); frames.append(place(c, a, M))
for i, f in enumerate(frames): Image.fromarray(f).save(f'{out}/f_{i:02d}.png')
sheet = Image.new('RGBA', (160 * 12, 200 * 2), (0, 0, 0, 0))
for i, f in enumerate(frames): sheet.paste(Image.fromarray(f).resize((160, 200), Image.LANCZOS), ((i % 12) * 160, (i // 12) * 200))
sheet.save(f'{out}/walk_sheet.webp', lossless=True)
# 재기: 서 있을 때 발 폭 대비 앞 · 뒤로 나간 거리, 머리 위끝의 오르내림
st = np.array(Image.fromarray(place(*keyed[0], M)))[..., 3] > 128
def feet_x(a):
    rows = a[740:790]; xs = np.where(rows.any(0))[0]; return (xs.min(), xs.max()) if len(xs) else (0, 0)
sx0, sx1 = feet_x(st)
fx = [feet_x(f[..., 3] > 128) for f in frames]
tops = [np.where((f[..., 3] > 128).any(1))[0].min() for f in frames]
meta = dict(step=round(S, 1), peaks=pk, gain0=gains[0], src=os.path.basename(src), T=T, P=P, t0=t0, sel=sel, loop_diff=round(float(dd), 4), half_diff=round(float(half), 4),
            back=int(sx0 - min(a for a, b in fx)), front=int(max(b for a, b in fx) - sx1), head_bob=int(max(tops) - min(tops)))
json.dump(meta, open(f'{out}/meta.json', 'w'), ensure_ascii=False)
gif = [Image.fromarray(f).resize((320, 400), Image.LANCZOS) for f in frames]
gb = []
for g in gif:
    b = Image.new('RGBA', g.size, (235, 228, 214, 255)); b.alpha_composite(g); gb.append(b.convert('RGB'))
gb[0].save(f'{out}/prev.gif', save_all=True, append_images=gb[1:] * 2, duration=83, loop=0)
print(json.dumps(meta))
