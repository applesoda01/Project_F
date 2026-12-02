#!/usr/bin/env python3
"""타일 규칙 시험 렌더 (2026-12-02 · 아키 · 프로토타입 뒤의 타일 맵 준비)

Kenney 3D 키트(OBJ · CC0)를 **정사영 카메라 하나**로 그려, 모든 그림이 같은 각도 · 같은 빛 · 같은 칸 크기로 나오게 함.
게임 파일은 건드리지 않음. numpy · Pillow만 씀(블렌더 없음).

  python3 prototype/tools/art/iso_render.py <장면.json> <나올 PNG> [--elev 30] [--tile 128] [--grid]

장면 json: {"objs": [{"obj": "OBJ 경로", "x": 0, "z": 0, "y": 0, "rot": 0, "scale": 1 또는 [sx, sy, sz]}, ...], "grid": [w, d]}
  - 1 단위 = 1 칸 (Kenney Fantasy Town Kit · Furniture Kit 둘 다 이 꼴)
  - rot = 위에서 본 시계 방향 회전(도 · 90의 배수)
  - --elev: 카메라 높이 각. 30 = 2 : 1(칸의 세로 = 가로 ÷ 2) · 35.26 = 정확한 아이소(0.577)
  - --tile: 한 칸 마름모의 가로 픽셀
  - --grid: 바닥에 칸 격자를 겹쳐 그림(각도 검사용)
빛은 화면 왼쪽 위에서 한 방향으로 고정. 면마다 한 색(텍스처는 면 가운데의 UV에서 집음 — Kenney의 팔레트 텍스처에 맞음).
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

SS = 3   # 슈퍼샘플


def load_mtl(path):
    mats, cur = {}, None
    if not os.path.exists(path):
        return mats
    for l in open(path, encoding='utf-8', errors='ignore'):
        p = l.split()
        if not p:
            continue
        if p[0] == 'newmtl':
            cur = p[1]; mats[cur] = {'Kd': (1, 1, 1), 'tex': None}
        elif p[0] == 'Kd' and cur:
            mats[cur]['Kd'] = tuple(float(x) for x in p[1:4])
        elif p[0] == 'map_Kd' and cur:
            tp = os.path.join(os.path.dirname(path), ' '.join(p[1:]))
            if os.path.exists(tp):
                mats[cur]['tex'] = np.asarray(Image.open(tp).convert('RGB'), dtype=np.float32) / 255
    return mats


def load_obj(path):
    V, T, tris = [], [], []   # tris: (i0,i1,i2, t0,t1,t2, mat)
    mats, cur = {}, None
    for l in open(path, encoding='utf-8', errors='ignore'):
        p = l.split()
        if not p:
            continue
        if p[0] == 'v':
            V.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt':
            T.append([float(x) for x in p[1:3]])
        elif p[0] == 'mtllib':
            mats.update(load_mtl(os.path.join(os.path.dirname(path), ' '.join(p[1:]))))
        elif p[0] == 'usemtl':
            cur = p[1]
        elif p[0] == 'f':
            idx = []
            for w in p[1:]:
                a = w.split('/')
                vi = int(a[0]); ti = int(a[1]) if len(a) > 1 and a[1] else 0
                idx.append((vi - 1 if vi > 0 else len(V) + vi, (ti - 1 if ti > 0 else len(T) + ti) if ti else -1))
            for k in range(1, len(idx) - 1):
                tris.append((idx[0][0], idx[k][0], idx[k + 1][0], idx[0][1], idx[k][1], idx[k + 1][1], cur))
    V = np.array(V, dtype=np.float64); T = np.array(T, dtype=np.float64) if T else np.zeros((0, 2))
    cols = []
    for t in tris:
        m = mats.get(t[6], {'Kd': (0.8, 0.8, 0.8), 'tex': None})
        c = np.array(m['Kd'], dtype=np.float64)
        if m['tex'] is not None and min(t[3:6]) >= 0:
            uv = T[list(t[3:6])].mean(0); h, w = m['tex'].shape[:2]
            c = c * m['tex'][int(np.clip((1 - uv[1] % 1) * h, 0, h - 1)), int(np.clip((uv[0] % 1) * w, 0, w - 1))]
        cols.append(c)
    F = np.array([t[:3] for t in tris], dtype=np.int64)
    return V, F, np.array(cols)


def render(scene, out, elev=30.0, tile=128, grid=False):
    e = math.radians(elev); yaw = math.radians(45)
    unit = tile / math.sqrt(2)   # 1 단위(칸 한 변)의 화면 픽셀 — 마름모 가로 = tile
    allP, allF, allC = [], [], []
    for o in scene['objs']:
        V, F, C = load_obj(o['obj'])
        r = math.radians(o.get('rot', 0)); s = np.array(o.get('scale', 1), dtype=np.float64)   # 수 하나 또는 [가로, 높이, 깊이]
        R = np.array([[math.cos(r), 0, math.sin(r)], [0, 1, 0], [-math.sin(r), 0, math.cos(r)]])
        W = (V * s) @ R.T + np.array([o.get('x', 0), o.get('y', 0), o.get('z', 0)])
        allF.append(F + sum(len(p) for p in allP)); allP.append(W); allC.append(C)
    P = np.vstack(allP); F = np.vstack(allF); C = np.vstack(allC)
    # 보기 공간: y축으로 45° 돌리고 x축으로 elev만큼 기울임 (정사영)
    Ry = np.array([[math.cos(yaw), 0, -math.sin(yaw)], [0, 1, 0], [math.sin(yaw), 0, math.cos(yaw)]])
    Rx = np.array([[1, 0, 0], [0, math.cos(e), -math.sin(e)], [0, math.sin(e), math.cos(e)]])
    Q = P @ Ry.T @ Rx.T            # x: 화면 오른쪽 · y: 화면 위 · z: 화면 쪽(클수록 앞)
    sx, sy, dz = Q[:, 0] * unit * SS, -Q[:, 1] * unit * SS, Q[:, 2]
    # 면의 밝기 (보기 공간 법선 · 빛은 화면 왼쪽 위 앞)
    n = np.cross(Q[F[:, 1]] - Q[F[:, 0]], Q[F[:, 2]] - Q[F[:, 0]]); nl = np.linalg.norm(n, axis=1, keepdims=True); nl[nl == 0] = 1; n /= nl
    n[n[:, 2] < 0] *= -1   # 앞을 보게 (양면)
    L = np.array([-0.5, 0.75, 0.45]); L /= np.linalg.norm(L)
    shade = 0.58 + 0.42 * np.clip(n @ L, 0, 1)
    col = np.clip(C * shade[:, None], 0, 1)
    gw, gd = scene.get('grid', [0, 0])
    xs = np.concatenate([sx, []]); ys = sy
    if grid and gw:   # 격자 모서리도 화면 안에 들게
        cs = np.array([[x - 0.5, 0, z - 0.5] for x in (0, gw) for z in (0, gd)], dtype=np.float64) @ Ry.T @ Rx.T
        xs = np.concatenate([sx, cs[:, 0] * unit * SS]); ys = np.concatenate([sy, -cs[:, 1] * unit * SS])
    pad = 8 * SS; x0, y0 = xs.min() - pad, ys.min() - pad
    W_, H_ = int(math.ceil(xs.max() - x0 + pad)), int(math.ceil(ys.max() - y0 + pad))
    img = np.zeros((H_, W_, 4), dtype=np.float32); zb = np.full((H_, W_), -1e9)
    X, Y = sx - x0, sy - y0
    for i, (a, b, c) in enumerate(F):
        xa, ya, xb, yb, xc, yc = X[a], Y[a], X[b], Y[b], X[c], Y[c]
        den = (yb - yc) * (xa - xc) + (xc - xb) * (ya - yc)
        if abs(den) < 1e-9:
            continue
        mnx, mxx = int(max(0, math.floor(min(xa, xb, xc)))), int(min(W_ - 1, math.ceil(max(xa, xb, xc))))
        mny, mxy = int(max(0, math.floor(min(ya, yb, yc)))), int(min(H_ - 1, math.ceil(max(ya, yb, yc))))
        if mxx < mnx or mxy < mny:
            continue
        gx, gy = np.meshgrid(np.arange(mnx, mxx + 1) + 0.5, np.arange(mny, mxy + 1) + 0.5)
        w0 = ((yb - yc) * (gx - xc) + (xc - xb) * (gy - yc)) / den
        w1 = ((yc - ya) * (gx - xc) + (xa - xc) * (gy - yc)) / den
        w2 = 1 - w0 - w1
        m = (w0 >= -1e-6) & (w1 >= -1e-6) & (w2 >= -1e-6)
        if not m.any():
            continue
        z = w0 * dz[a] + w1 * dz[b] + w2 * dz[c]
        sub = zb[mny:mxy + 1, mnx:mxx + 1]
        m &= z > sub
        sub[m] = z[m]
        im = img[mny:mxy + 1, mnx:mxx + 1]
        im[m, :3] = col[i]; im[m, 3] = 1
    out_img = Image.fromarray((img * 255).astype(np.uint8), 'RGBA').resize((W_ // SS, H_ // SS), Image.LANCZOS)
    if grid and gw:
        d = ImageDraw.Draw(out_img)
        def pt(x, z):
            q = np.array([x - 0.5, 0, z - 0.5]) @ Ry.T @ Rx.T
            return ((q[0] * unit * SS - x0) / SS, (-q[1] * unit * SS - y0) / SS)
        for i in range(gw + 1):
            d.line([pt(i, 0), pt(i, gd)], fill=(255, 60, 60, 200), width=1)
        for j in range(gd + 1):
            d.line([pt(0, j), pt(gw, j)], fill=(255, 60, 60, 200), width=1)
    out_img.save(out)
    def to_px(x, y, z):   # 월드 점 → 나온 그림의 픽셀 (사람 그림을 칸에 놓을 때)
        q = np.array([x, y, z], dtype=np.float64) @ Ry.T @ Rx.T
        return ((q[0] * unit * SS - x0) / SS, (-q[1] * unit * SS - y0) / SS)
    render.to_px = to_px
    return out_img.size


if __name__ == '__main__':
    a = sys.argv[1:]
    sc = json.load(open(a[0], encoding='utf-8'))
    el = float(a[a.index('--elev') + 1]) if '--elev' in a else 30.0
    tl = int(a[a.index('--tile') + 1]) if '--tile' in a else 128
    print(render(sc, a[1], el, tl, '--grid' in a))
