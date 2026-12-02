# 사람 그림 넷 (12-02) — 초록 바탕 지우기(B-9를 피함) + 허벅지까지 잘라 499×640
# 바탕 = 테두리에서 이어진 초록 영역만. 안쪽은 늘 불투명(흰자·눈이 반투명이 되지 않게).
import sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi

def key(path):
    im = np.array(Image.open(path).convert('RGB')).astype(float)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    m = np.maximum(r, b); d = g - m                     # 초록이 얼마나 센가
    cand = d > 12
    lab, _ = ndi.label(cand)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border))
    # 갇힌 바탕(팔과 몸 사이 · 후드 안 등): 바탕색에 가깝고 40px 이상인 덩어리도 바탕
    bg = np.median(np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]]), axis=0)
    near_bg = (np.linalg.norm(im - bg, axis=2) < 28) & cand
    lab2, n2 = ndi.label(near_bg)
    if n2:
        sizes = ndi.sum(np.ones_like(lab2), lab2, index=range(1, n2 + 1))
        keep = [i + 1 for i, sz in enumerate(sizes) if sz >= 40]
        outside |= np.isin(lab2, keep)
    outside = ndi.binary_opening(outside, iterations=1)
    a = np.where(outside, 0.0, 1.0)
    dist = ndi.distance_transform_edt(~outside)         # 바깥에서 떨어진 거리
    band = (dist > 0) & (dist <= 2.5)
    soft = np.clip(1 - (d - 8) / 22, 0, 1)
    a = np.where(band, np.minimum(a, soft), a)
    near = dist <= 4                                    # 가장자리 초록 번짐만 지움
    g2 = np.where(near & (g > m), m + (g - m) * 0.15, g)
    rgba = np.dstack([r, g2, b, a * 255]).clip(0, 255).astype('uint8')
    return Image.fromarray(rgba, 'RGBA')

def bust(img, h=680, pad=14, dx=0):   # 지금 초상과 머리 크기를 맞춤(820이면 머리가 작음)
    A = np.array(img)[..., 3] > 128
    ys = np.where(A.any(1))[0]; y0 = max(0, ys[0] - pad)
    y1 = y0 + h
    cols = np.where(A[y0:y0 + 420].any(0))[0]          # 머리 · 어깨 둘레로 가운데를 잡음
    rows = A[y0:y0 + 420]
    xs = np.nonzero(rows)[1]; cx = int(np.median(xs))
    w = round(499 * h / 640); x0 = cx - w // 2 + dx
    return img.crop((x0, y0, x0 + w, y1)).resize((499, 640), Image.LANCZOS), (x0, y0, w, h)

if __name__ == '__main__':
    src, out_full, out_stand = sys.argv[1:4]
    dx = int(sys.argv[4]) if len(sys.argv) > 4 else 0   # 미라 -35(지팡이 보석) · 탐험가 +30(지도)
    k = key(src); k.save(out_full)
    s, box = bust(k, dx=dx); s.save(out_stand); print(out_stand, box)
