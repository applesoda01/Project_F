# B-9 고침 (2026-12-02 · 사용자 15:08 「기존 초상의 반투명 고치기 부터 하자」)
# 대화 초상(서 있는 그림 · 눈 조각)의 안쪽 반투명을 불투명으로 + 마젠타 빛 빼기.
# ① 알파 < 8 이면서 그림 테두리에 이어진 곳 = 바깥 ② 안쪽에 갇힌 「완전 투명(알파 0) 30px 이상」 덩어리는 진짜 구멍(팔과 몸 사이)이라 그대로
# ③ 나머지 안쪽은 알파 255 ④ 점마다 s = min(R, B) − G > 0 이면 R · B에서 s를 뺌(마젠타 번짐) — 바깥 가장자리 2px의 반투명은 그대로 둠
import sys, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi

def fix_alpha(a):
    low = a < 8
    lab, n = ndi.label(low)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    outside = np.isin(lab, list(border))
    holes = np.zeros_like(low)
    zl, zn = ndi.label((a == 0) & ~outside)
    if zn:
        sz = ndi.sum(np.ones_like(zl), zl, range(1, zn + 1))
        holes = np.isin(zl, [i + 1 for i, s in enumerate(sz) if s >= 30])
    dist = ndi.distance_transform_edt(~(outside | holes))
    na = np.where(outside | holes, a, np.where(dist > 2, 255, np.maximum(a, 0)))
    return na.astype(np.uint8), outside | holes

def despill(rgb):
    r, g, b = [rgb[..., i].astype(float) for i in range(3)]
    s = np.minimum(r, b) - g; s = np.where(s > 0, s, 0)
    return np.dstack([r - s, g, b - s]).clip(0, 255).astype(np.uint8)

def stand(src, dst):
    im = np.array(Image.open(src).convert('RGBA'))
    a0 = im[..., 3]; na, _ = fix_alpha(a0)
    semi_before = float(((a0 > 0) & (a0 < 250)).mean()); semi_after = float(((na > 0) & (na < 250)).mean())
    out = np.dstack([despill(im[..., :3]), na]); Image.fromarray(out, 'RGBA').save(dst, lossless=True)
    return out, semi_before, semi_after

def blink(src, dst, stand_fixed, eye):
    x, y, w, h = eye
    im = np.array(Image.open(src).convert('RGBA'))
    A = stand_fixed[y:y + h, x:x + w, 3]
    out = im.copy()
    for i in range(3):
        cell = im[:, i * w:(i + 1) * w]
        rgb = despill(cell[..., :3]); ca = cell[..., 3].astype(int)
        # 칸의 알파 = 고친 서 있는 그림의 알파와 칸 알파 중 큰 쪽(감은 눈이 바깥으로 나간 곳은 없음)
        na = np.maximum(A, np.where(A > 0, ca, ca))
        out[:, i * w:(i + 1) * w] = np.dstack([rgb, na.astype(np.uint8)])
    Image.fromarray(out, 'RGBA').save(dst, lossless=True)

if __name__ == '__main__':
    npc, eyes = sys.argv[1], json.loads(sys.argv[2])
    rep = {}
    for k, eye in eyes.items():
        s_out, b, a = stand(f'{npc}/{k}_stand.webp', f'{sys.argv[3]}/{k}_stand.webp')
        blink(f'{npc}/{k}_blink.webp', f'{sys.argv[3]}/{k}_blink.webp', s_out, eye)
        rep[k] = (round(b * 100, 1), round(a * 100, 1))
    print(json.dumps(rep, ensure_ascii=False))
