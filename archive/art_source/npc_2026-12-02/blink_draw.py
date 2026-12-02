# 사람 그림 넷 (12-02) — 눈 감은 그림을 그려서 만듦 (사자 11-20의 blink2.py와 같은 길)
# 열린 눈 안쪽을 피부로 메우고(inpaint) → 감은 눈꺼풀 선을 거의 곧게(가운데가 살짝 처짐) 그림.
# 반쯤 = 열린 눈을 위아래로 눌러 아래 눈꺼풀에 붙임.
import sys, json, numpy as np, cv2
from PIL import Image, ImageDraw

def bez(p0, p1, p2, k=32):
    return [((1-t)**2*p0[0]+2*(1-t)*t*p1[0]+t*t*p2[0], (1-t)**2*p0[1]+2*(1-t)*t*p1[1]+t*t*p2[1]) for t in [i/k for i in range(k+1)]]

def stroke(d, pts, w0, w1, S):
    n = len(pts) - 1
    for i in range(n):
        w = (w0 + (w1 - w0) * i / n) * S
        a = (pts[i][0]*S, pts[i][1]*S); b = (pts[i+1][0]*S, pts[i+1][1]*S)
        d.line([a, b], fill=255, width=max(1, int(w))); r = w / 2
        d.ellipse((b[0]-r, b[1]-r, b[0]+r, b[1]+r), fill=255)

def closed(img, eyes, S=4):
    o = np.array(img.convert('RGB')).astype(float)
    H, W = o.shape[:2]
    skin = o.copy()
    for e in eyes:
        x0, y0, x1, y1 = e['box']
        # 피부색: 눈 위 · 아래 띠의 밝은 살색 중간값 (머리카락 · 선은 뺌)
        def med(ya, yb):
            p = o[ya:yb, x0:x1].reshape(-1, 3)
            ok = (p.sum(1) > 420) & (p.sum(1) < 705) & (p[:, 0] >= p[:, 1]) & (p[:, 0] - p[:, 2] > 12)   # 흰 반사 · 머리카락 · 선은 뺌
            return np.median(p[ok], axis=0) if ok.sum() > 5 else np.median(p, axis=0)
        top = med(max(0, y0 - 5), y0); bot = med(y1, y1 + 5)
        yy, xx = np.mgrid[0:H, 0:W]
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2; ax, ay = (x1 - x0) / 2, (y1 - y0) / 2
        r = ((xx - cx) / ax) ** 2 + ((yy - cy) / ay) ** 2
        a = np.clip((1.0 - r) / 0.25, 0, 1)                      # 타원 · 가장자리 부드럽게
        t = np.clip((yy - y0) / max(1, y1 - y0), 0, 1)[..., None]
        fill = top * (1 - t) + bot * t
        skin = skin * (1 - a[..., None]) + fill * a[..., None]
    L = Image.new('L', (W*S, H*S), 0); d = ImageDraw.Draw(L)
    for e in eyes:
        po, pi = e['outer'], e['inner']; sag = e.get('sag', 1.2)
        mid = ((po[0]+pi[0])/2, (po[1]+pi[1])/2 + sag)
        stroke(d, bez(pi, mid, po), e.get('w_in', 0.9), e.get('w_out', 2.6), S)   # 안쪽은 가늘게 · 바깥은 굵게
        # 바깥 끝의 짧은 속눈썹 (살짝 아래 · 바깥으로)
        dx = 1 if po[0] > pi[0] else -1
        stroke(d, [po, (po[0]+dx*2.2, po[1]+1.6)], 2.0, 0.6, S)
    m = np.array(L.resize((W, H), Image.LANCZOS)).astype(float)[..., None] / 255
    col = np.array(eyes[0]['color'], float)
    out = skin * (1 - m) + col * m
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))

def half(img, closed_img, eyes, k=0.45):
    o = np.array(img.convert('RGB')).astype(float); c = np.array(closed_img).astype(float)
    res = c.copy()
    for e in eyes:
        x0, y0, x1, y1 = e['box']; h = y1 - y0; nh = max(2, int(round(h * k)))
        box = o[y0:y1, x0:x1]
        sq = cv2.resize(box, (x1 - x0, nh), interpolation=cv2.INTER_AREA)
        reg = c[y0:y1, x0:x1].copy(); reg[h - nh - e.get('half_lift', 2):h - e.get('half_lift', 2)] = sq
        a = np.ones((h, x1 - x0)); a[:, :2] = 0.5; a[:, -2:] = 0.5; a[:2] = 0.5; a[-2:] = 0.5
        res[y0:y1, x0:x1] = c[y0:y1, x0:x1] * (1 - a[..., None]) + reg * a[..., None]
    return Image.fromarray(res.clip(0, 255).astype(np.uint8))

if __name__ == '__main__':
    src, cfg, outp = sys.argv[1:4]
    eyes = json.load(open(cfg))
    im = Image.open(src)
    c = closed(im, eyes); c.save(outp + '_closed.png')
    half(im, c, eyes).save(outp + '_half.png')
