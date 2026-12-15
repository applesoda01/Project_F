# 초록 바탕 영상 → RGBA 프레임(npz) · 움직임 에너지
import sys, cv2, numpy as np
from scipy import ndimage
def read(src):
    c = cv2.VideoCapture(src); fr = []
    while True:
        ok, f = c.read()
        if not ok: break
        fr.append(cv2.cvtColor(f, cv2.COLOR_BGR2RGB))
    return fr
def key(rgb, bg):
    f = rgb.astype(np.float32); d = np.abs(f - bg).sum(2)
    gd = f[..., 1] - np.maximum(f[..., 0], f[..., 2])          # 초록이 얼마나 앞서나
    al = np.clip((d - 70) / (230 - 70), 0, 1)
    al = np.where(gd > 60, np.minimum(al, np.clip((140 - gd) / 80, 0, 1)), al)   # 강한 초록은 투명 쪽으로
    solid = al >= 0.98
    if solid.any():
        idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
        col = np.where(solid[..., None], f, f[idx[0], idx[1]])
    else: col = f
    m = al > 0.35; lab, n = ndimage.label(m)
    if n:
        sz = ndimage.sum(m, lab, range(1, n + 1)); keep = np.isin(lab, [i + 1 for i, s in enumerate(sz) if s >= 150])
        keep = ndimage.binary_dilation(keep, iterations=2); al = np.where(keep, al, 0)
    mx = np.maximum(col[..., 0], col[..., 2]); col[..., 1] = np.minimum(col[..., 1], mx * 1.02 + 4)   # 몸에 초록 없음 → 초록 번짐을 모두 누름
    return np.clip(col, 0, 255), al
def keyall(src):
    fr = read(src)
    b = np.concatenate([fr[0][:8].reshape(-1, 3), fr[0][:, :8].reshape(-1, 3), fr[0][:, -8:].reshape(-1, 3)]).astype(np.float32)
    bg = np.median(b, 0)
    out = [key(f, bg) for f in fr]
    return fr, bg, out
