# 사람 그림 넷 (12-02) — 「윗눈꺼풀을 내리는」 깜빡임: 새 선을 그리지 않고, 원래 그림의 윗눈꺼풀 선(속눈썹 포함)을
# 세로줄마다 아래로 옮김. 옮긴 선 위는 살색, 아래는 원래 눈(반쯤일 때). 감음은 아래 눈꺼풀과 곧은 선의 중간에 내려놓음.
import sys, json, numpy as np
from PIL import Image

def lum(p): return p[..., 0] * .3 + p[..., 1] * .59 + p[..., 2] * .11

def frame(o, e, t, flat=0.5):
    x0, y0, x1, y1 = e['box']; th0 = e.get('dark', 105)
    out = o.copy(); L = lum(o)
    cols = []
    for x in range(x0, x1):
        c = L[y0:y1, x]
        dk = np.where(c < th0)[0]
        if len(dk) == 0: continue
        top = y0 + dk[0]
        # 윗눈꺼풀 띠: 어두운 픽셀이 이어지는 동안 (최대 7px)
        th = 1
        while th < 7 and top + th < y1 and L[top + th, x] < th0 + 25: th += 1
        # 아래 눈꺼풀: 아래에서 위로 처음 만나는 어두운/눈 픽셀
        bot = y0 + dk[-1]
        cols.append((x, top, th, bot))
    if not cols: return out
    xs = np.array([c[0] for c in cols]); bots = np.array([c[3] for c in cols], float); ths = np.array([c[2] for c in cols])
    # 감은 선의 자리: 아래 눈꺼풀 곡선과 양 끝을 잇는 곧은 선의 중간 (U 모양을 줄임)
    chord = np.interp(xs, [xs[0], xs[-1]], [bots[0], bots[-1]])
    close_y = bots * (1 - flat) + chord * flat - ths * 0.6
    for (x, top, th, bot), cy in zip(cols, close_y):
        ny = int(round(top + (cy - top) * t))
        strip = o[top:top + th, x].copy()
        above = o[max(0, y0 - 3), x].astype(float)
        below = o[min(o.shape[0] - 1, bot + 3), x].astype(float)
        for y in range(top, ny):          # 눈꺼풀이 덮은 자리 = 살색 (위 → 아래로 섞음)
            k = (y - top) / max(1, (bot + 3) - top)
            out[y, x] = above * (1 - k) + below * k
        out[ny:ny + th, x] = strip
        if t >= 0.99:                     # 다 감으면 그 아래 눈 속도 살색
            for y in range(ny + th, bot + 1):
                k = (y - top) / max(1, (bot + 3) - top)
                out[y, x] = above * (1 - k) + below * k
    return out

if __name__ == '__main__':
    src, cfg, outp = sys.argv[1:4]
    o = np.array(Image.open(src).convert('RGB')).astype(float)
    eyes = json.load(open(cfg))
    for name, t in (('half', 0.5), ('closed', 1.0)):
        r = o.copy()
        for e in eyes: r = frame(r, e, t)
        Image.fromarray(r.clip(0, 255).astype(np.uint8)).save(f'{outp}_{name}.png')
