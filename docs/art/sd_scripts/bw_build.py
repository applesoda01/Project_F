# 박쥐 · 망령 움직임: 고른 영상 → 16칸 → 한 배율 · 발의 자리 → 2048×440 webp + json
import sys, os, json, cv2, numpy as np
from PIL import Image
from scipy import ndimage
sys.path.insert(0, os.path.dirname(__file__)); from bw_key import keyall
FW, FH, AX, AY = 256, 220, 128, 197
TGT = {'bat': 125, 'batboss': 160, 'wraith': 135, 'wraithboss': 188}      # 늑대 배율의 가장 긴 쪽(42-306)
FLOAT = {'bat': 30, 'batboss': 30, 'wraith': 10, 'wraithboss': 10}       # 늑대 배율의 화소 [임시]
def energy(fr):
    sm = [cv2.resize(f, (96, 96)).astype(np.float32) for f in fr]
    return np.array([np.abs(s - sm[0]).mean() for s in sm]), sm
def pick(act, fr, sel=None):
    if sel: return sel
    e, sm = energy(fr); n = len(fr)
    if act == 'idle':      # 한 바퀴(처음 ≈ 끝)를 찾아 16칸
        best = None
        for P in range(16, 34):
            for a in range(0, n - P):
                d = np.abs(sm[a] - sm[a + P]).mean() + 0.02 * abs(P - 16) + 0.01 * a
                if best is None or d < best[0]: best = (d, a, P)
        _, a, P = best
        c1 = [a + int(round(i * P / 16)) for i in range(16)]
        c2 = [int(round(i * (n - 1) / 16)) for i in range(16)]      # 영상 전체(처음 = 끝 그림) — 느린 움직임에서 이음매가 덜 튐
        def ratio(S):
            st = np.mean([np.abs(sm[S[i + 1]] - sm[S[i]]).mean() for i in range(15)]); se = np.abs(sm[S[0]] - sm[S[-1]]).mean()
            return se / max(st, 1e-3)
        return c1 if ratio(c1) <= ratio(c2) else c2
    thr = max(3.0, e.max() * 0.15); act_i = np.where(e > thr)[0]; a, b = int(act_i.min()), int(act_i.max())
    if act == 'attack':
        inner = np.unique(np.round(np.linspace(max(0, a - 1), min(n - 1, b + 1), 14)).astype(int)).tolist()
        S = [0] + inner + [n - 1]
        while len(S) < 16: S.insert(-1, S[-2])
        return S[:16]
    # fall: 움직임이 멎는 칸까지
    d = [np.abs(sm[i] - sm[i - 1]).mean() for i in range(1, n)]
    end = n - 1
    for i in range(n - 1, a, -1):
        if d[i - 1] > 1.2: end = min(n - 1, i + 2); break
    return [int(round(v)) for v in np.linspace(0, end, 16)]
def bbox(al, t=0.5):
    ys, xs = np.nonzero(al > t); return xs.min(), xs.max(), ys.min(), ys.max()
def prep(k, act, src, sel=None):
    fr, bg, out = keyall(src); S = pick(act, fr, sel)
    x0, x1, y0, y1 = bbox(out[0][1]); cx = (x0 + x1) / 2; L = max(x1 - x0, y1 - y0) + 1
    s1 = TGT[k] / L          # m = 1일 때 영상 → 칸 배율
    bbs = [bbox(out[i][1], 0.3) for i in S]
    return dict(k=k, act=act, src=os.path.basename(src), S=S, cx=cx, b0=y1 + 1, s1=s1, L=L, out=[out[i] for i in S], bbs=bbs, bg=bg.tolist(), nfr=len(fr))
def mlimit(P):
    m = 9
    for i, (x0, x1, y0, y1) in enumerate(P['bbs']):
        if P['act'] == 'fall' and i >= 8: continue
        Lx = (x0 - P['cx']) * P['s1']; Rx = (x1 + 1 - P['cx']) * P['s1']; T = (y0 - P['b0']) * P['s1'] - FLOAT[P['k']]; B = (y1 + 1 - P['b0']) * P['s1'] - FLOAT[P['k']]
        if Lx < 0: m = min(m, (AX - 3) / -Lx)
        if Rx > 0: m = min(m, (FW - AX - 3) / Rx)
        if T < 0: m = min(m, (AY - 3) / -T)
        if B > 0: m = min(m, (FH - AY - 2) / B)
    return m
def render(P, m, out_dir, far=8):
    s = P['s1'] * m; ty = AY - FLOAT[P['k']] * m; frames = []; n = len(P['out'])
    yend = None
    if P['act'] == 'fall':      # 마지막 칸의 바닥을 땅(197)에 닿게 — 칸마다 조금씩 나눠 옮김
        x0, x1, y0, y1 = bbox(P['out'][-1][1]); yend = ty + (y1 + 1 - P['b0']) * s
    for i, (col, al) in enumerate(P['out']):
        dy = (AY - yend) * (i / (n - 1)) if yend is not None else 0
        M = np.float32([[s, 0, AX - P['cx'] * s], [0, s, ty + dy - P['b0'] * s]])
        pm = np.dstack([col * al[..., None], al * 255]).astype(np.float32)
        w = cv2.warpAffine(pm, M, (FW, FH), flags=cv2.INTER_AREA if s < 0.5 else cv2.INTER_LANCZOS4, borderValue=0)
        A = np.clip(w[..., 3], 0, 255); C = np.clip(w[..., :3], 0, A[..., None])
        rgb = np.where(A[..., None] > 0, C / np.maximum(A[..., None] / 255, 1e-3), 0)
        A = np.where(A < 8, 0, A)
        lab, nl = ndimage.label(A > 20, structure=np.ones((3, 3)))
        if nl > 1:      # 몸(가장 큰 덩어리)에서 8px 넘게 떨어진 덩어리는 영상의 번짐 → 지움
            sz = ndimage.sum(A > 20, lab, range(1, nl + 1)); big = int(np.argmax(sz)) + 1
            near = ndimage.binary_dilation(lab == big, iterations=far)
            kill = np.zeros_like(A, bool)
            for j in range(1, nl + 1):
                if j != big and (sz[j - 1] < 12 or not (near & (lab == j)).any()): kill |= lab == j
            A = np.where(ndimage.binary_dilation(kill, iterations=1) & ~ndimage.binary_dilation(lab == big, iterations=1), 0, A)
        frames.append(np.dstack([np.clip(rgb, 0, 255), A]).astype(np.uint8))
    return frames
def save(name, frames, act, out_dir):
    sheet = Image.new('RGBA', (FW * 8, FH * 2), (0, 0, 0, 0))
    for i, f in enumerate(frames): sheet.paste(Image.fromarray(f, 'RGBA'), ((i % 8) * FW, (i // 8) * FH))
    sheet.save(f'{out_dir}/{name}.webp', quality=90, method=6)
    js = {'fw': FW, 'fh': FH, 'cols': 8, 'n': 16, 'ax': AX, 'ay': AY, 'st': 129, 'fps': 10 if act == 'idle' else 16, 'once': act == 'fall'}
    json.dump(js, open(f'{out_dir}/{name}.json', 'w'))
    return sheet
def notfire(f):
    return (f[..., 3] > 200) & ~((f[..., 2].astype(int) > 180) & (f[..., 2].astype(int) - f[..., 0].astype(int) > 60))
def colorfix(frames, ref=0):
    # LTX가 바꾼 색을 첫 칸(= 시작 그림)의 색으로 되돌림: 몸(불 빼고)의 채널별 평균 · 표준편차를 첫 칸에 맞춤
    f0 = frames[ref].astype(np.float32); m0 = notfire(frames[ref]); mu0 = f0[m0][:, :3].mean(0); sd0 = f0[m0][:, :3].std(0)
    out = []
    for f in frames:
        g = f.astype(np.float32); m = notfire(f) | ((f[..., 3] > 0) & ~((f[..., 2].astype(int) > 180) & (f[..., 2].astype(int) - f[..., 0].astype(int) > 60)))
        mm = notfire(f); mu = g[mm][:, :3].mean(0); sd = g[mm][:, :3].std(0)
        c = (g[..., :3] - mu) / np.maximum(sd, 1) * sd0 + mu0
        g[..., :3] = np.where(m[..., None], c, g[..., :3]); g[..., 1] = np.minimum(g[..., 1], np.maximum(g[..., 0], g[..., 2]) + 4)   # 초록 번짐을 다시 누름
        out.append(np.clip(g, 0, 255).astype(np.uint8))
    return out
def drift(frames):
    f0 = frames[0].astype(np.float32); mu0 = f0[notfire(frames[0])][:, :3].mean(0)
    return round(float(max(np.abs(f.astype(np.float32)[notfire(f)][:, :3].mean(0) - mu0).max() for f in frames)), 1)
