# 마을이 자라며 구역이 늘어나는 시안 (2026-12-03 · 아키): 개척촌 = 구역 2 × 2(14 × 14) → 마을부터 3 × 3(20 × 20)
import sys, csv, random
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art'); sys.path.insert(0, __import__('os').path.dirname(__file__))
import iso_render as IR, iso_town as T
F, C = T.F, T.C
ROOT = '/home/claude/project_f/prototype/data/'
ZB = [2, 8, 14]          # 구역의 첫 칸 (구역마다 4 × 4)
def zone_of(v): return next((k for k, b in enumerate(ZB) if b <= v < b + 4), None)
def build_growth(stage, nz, nzz=None):   # 열린 구역: 가로 nz × 깊이 nzz (nzz 없으면 정사각형)
    nzz = nzz or nz
    rnd = random.Random(11); o = []
    lim = ZB[nz - 1] + 4 + 2; limz = ZB[nzz - 1] + 4 + 2       # 열린 땅(바깥 길 포함)의 끝 칸 (2 → 14 · 3 → 20)
    open_cell = lambda x, z: x < lim and z < limz
    slots = [r for r in T.rows(ROOT + 'town_slots.csv') if int(r[6]) <= max(0, stage - 1) and not r[8] and r[0] != 'watch']
    hs = [r for r in T.rows(ROOT + 'town_houses.csv') if int(r[5]) <= stage]
    occ = set(); items = []
    def fits(x, z, w, d): return all(open_cell(x + a, z + b) and zone_of(x + a) is not None and zone_of(z + b) is not None and (x + a, z + b) not in occ for a in range(w) for b in range(d))
    def put(kind, x, z, w, d, extra):
        for a in range(w):
            for b in range(d): occ.add((x + a, z + b))
        items.append((kind, x, z, w, d, extra))
    moved = []
    for r in slots:   # 제자리에 들어가면 그대로
        x, z, w, d = int(r[2]), int(r[3]), int(r[4]), int(r[5])
        if fits(x, z, w, d): put(r[0], x, z, w, d, None)
        else: moved.append(r)
    for r in moved:   # 열린 구역의 빈 2 × 2 자리로 옮김
        w, d = int(r[4]), int(r[5]); done = False
        for zx in range(nz):
            for zz in range(nzz):
                for (dx, dz) in ((0, 0), (2, 0), (0, 2), (2, 2)):
                    x, z = ZB[zx] + dx, ZB[zz] + dz
                    if not done and fits(x, z, w, d): put(r[0], x, z, w, d, 'moved'); done = True
    hm = 0
    for r in hs:
        x, z = int(r[1]), int(r[2])
        if fits(x, z, 1, 1): put('house', x, z, 1, 1, int(r[6]))
        else:
            free = [(ZB[a] + i, ZB[b] + j) for a in range(nz) for b in range(nzz) for i in range(4) for j in range(4) if fits(ZB[a] + i, ZB[b] + j, 1, 1)]
            if free: c = free[rnd.randrange(len(free))]; put('house', c[0], c[1], 1, 1, int(r[6])); hm += 1
    for i in range(20):
        for j in range(20):
            if not open_cell(i, j):
                o.append({"obj": C + "ground.obj", "x": i, "z": j})
                if rnd.random() < 0.4: o.append({"obj": F + rnd.choice(["tree.obj", "tree-crooked.obj", "rock-small.obj", "hedge.obj"]), "x": i, "z": j})
            elif T.is_road(i) or T.is_road(j): o.append({"obj": F + "road.obj", "x": i, "z": j})
            else:
                o.append({"obj": C + "ground.obj", "x": i, "z": j})
                if (i, j) not in occ and rnd.random() < 0.25: o.append({"obj": F + rnd.choice(["tree.obj", "hedge.obj", "rock-small.obj"]), "x": i, "z": j})
    for (kind, x, z, w, d, ex) in items:
        if kind == 'house': T.house(o, x, z, 1.0, ex % 2 == 0, door=rnd.choice([90, 180])); continue
        cx, cz = x + (w - 1) / 2, z + (d - 1) / 2
        if kind == 'castle':
            for (a, b) in [(0, 0), (3, 0), (0, 3), (3, 3)]:
                o += [{"obj": C + "tower-square-base.obj", "x": x + a, "z": z + b}, {"obj": C + "tower-square-mid-windows.obj", "x": x + a, "z": z + b, "y": 1}, {"obj": C + "tower-square-top-roof-high.obj", "x": x + a, "z": z + b, "y": 2}]
            for a in (1, 2):
                for b in (0, 3): o.append({"obj": C + "wall.obj", "x": x + a, "z": z + b}); o.append({"obj": C + "wall.obj", "x": x + b, "z": z + a, "rot": 90})
            o += [{"obj": C + "tower-square-base.obj", "x": cx, "z": cz, "scale": 1.6}, {"obj": C + "tower-square-mid-windows.obj", "x": cx, "z": cz, "y": 1.6, "scale": 1.6}, {"obj": C + "tower-square-top-roof-high-windows.obj", "x": cx, "z": cz, "y": 3.2, "scale": 1.6}]
        else:
            T.house(o, cx, cz, 2.0, kind in ('inn', 'hunter', 'smith'), door=90)
            if kind == 'guild': o.append({"obj": F + "banner-red.obj", "x": cx, "z": cz, "scale": 2.0})
    wx = lim - 1
    o += [{"obj": C + "tower-hexagon-base.obj", "x": wx, "z": 9}, {"obj": C + "tower-hexagon-top-wood.obj", "x": wx, "z": 9, "y": 1}]
    info = {"건물": len([i for i in items if i[0] != 'house']), "옮긴 건물": [r[0] for r in moved], "민가": len([i for i in items if i[0] == 'house']), "옮긴 민가": hm, "열린 땅": (lim, limz)}
    return {"grid": [20, 20], "objs": o}, info
