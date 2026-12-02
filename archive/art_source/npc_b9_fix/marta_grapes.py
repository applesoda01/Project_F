# 마르타 바구니의 청포도 · 잎 되살리기 (2026-12-02) — 초록 바탕을 지울 때 연두 포도 · 잎이 함께 지워짐(B-9)
# 원본 npc_marta_s2026112301_00004_.png(ComfyUI · 초록 바탕)를 서 있는 그림에 맞춘 뒤(배율 1/1.125 · 템플릿 맞춤), 바구니 둘레에서 지워졌던 점만 원본 색으로 채움.
# 바탕색(118,183,104)에서 18 이내인 점은 진짜 바탕(팔과 치마 사이)이라 채우지 않음.
import sys, numpy as np, cv2
from PIL import Image
from scipy import ndimage as ndi
orig, old_stand, fixed_stand, out_p = sys.argv[1:5]
o = np.array(Image.open(orig).convert('RGB')).astype(np.float32)
st0 = np.array(Image.open(old_stand).convert('RGBA')).astype(np.float32)
fx = np.array(Image.open(fixed_stand).convert('RGBA')).astype(np.float32)
sc = 1.125; w, h = int(round(o.shape[1] / sc)), int(round(o.shape[0] / sc))
small = cv2.resize(o, (w, h), interpolation=cv2.INTER_AREA)
r = cv2.matchTemplate(small, st0[60:300, 150:350, :3], cv2.TM_SQDIFF_NORMED); _, _, loc, _ = cv2.minMaxLoc(r)
ox, oy = loc[0] - 150, loc[1] - 60; reg = small[oy:oy + st0.shape[0], ox:ox + st0.shape[1]]
bg = np.array([118, 183, 104.]); dist = np.linalg.norm(reg - bg, axis=2)
m = np.zeros(st0.shape[:2], bool); m[430:640, 0:230] = True
inside = ndi.binary_fill_holes(fx[..., 3] > 128)
leaf = (dist > 70) & ndi.binary_dilation(fx[..., 3] > 128, iterations=6)
rep = m & (st0[..., 3] < 250) & (inside | leaf) & (dist > 18)
out = fx.copy(); out[rep, :3] = reg[rep]; out[rep, 3] = 255
Image.fromarray(out.clip(0, 255).astype(np.uint8), 'RGBA').save(out_p, lossless=True); print('채운 점', int(rep.sum()))
