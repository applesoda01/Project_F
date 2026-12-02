# 마을 그림 (2026-12-02 · 아키 · 결정 37 뒤): 지금 마을 배치(20 × 20 · 자리 17 · 민가 70)를 2 : 1 · Kenney 조각으로 그림
#   키트 경로(F · C)는 Kenney Fantasy Town Kit · Castle Kit를 푼 곳으로 바꿔 씀 · 마을 자리는 data/town_slots.csv · town_houses.csv에서 읽음
#   python3 town.py <단계 1~5> <나올 PNG> [--tile 74]
import sys, csv, json, random
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art')
import iso_render as IR
ROOT = '/home/claude/project_f/prototype/data/'
F = '/tmp/kx/ft/Models/OBJ format/'; C = '/tmp/kx/castle-kit/Models/OBJ format/'
def rows(p): return list(csv.reader(open(p, encoding='utf-8-sig')))[1:]
def is_road(i): return i in (0, 1, 6, 7, 12, 13, 18, 19)
def house(o, x, z, s=1.0, wood=True, door=90):
    w = 'wall-wood' if wood else 'wall'
    for r in (0, 90, 180, 270):
        piece = (w + '-door') if r == door else (w + '-window-shutters' if r == 0 else w)
        o.append({"obj": F + piece + ".obj", "x": x, "z": z, "rot": r, "scale": s})
    o.append({"obj": F + ("roof-high-point.obj" if wood else "roof-point.obj"), "x": x, "z": z, "y": s, "scale": s})
def build(stage, N=20):
    o = []; rnd = random.Random(7)
    occ = set()
    slots = [r for r in rows(ROOT + 'town_slots.csv') if int(r[6]) <= max(0, stage - 1) and not r[8]]
    for r in slots:
        gx, gy, w, d = int(r[2]), int(r[3]), int(r[4]), int(r[5])
        for a in range(w):
            for b in range(d): occ.add((gx + a, gy + b))
    hs = [r for r in rows(ROOT + 'town_houses.csv') if int(r[5]) <= stage]
    for r in hs: occ.add((int(r[1]), int(r[2])))
    for i in range(N):
        for j in range(N):
            if is_road(i) or is_road(j): o.append({"obj": F + "road.obj", "x": i, "z": j})
            else:
                o.append({"obj": C + "ground.obj", "x": i, "z": j})
                if (i, j) not in occ and rnd.random() < 0.18: o.append({"obj": F + rnd.choice(["tree.obj", "tree-crooked.obj", "rock-small.obj", "hedge.obj"]), "x": i, "z": j})
    for r in hs: house(o, int(r[1]), int(r[2]), 1.0, int(r[6]) % 2 == 0, door=rnd.choice([90, 180]))
    for r in slots:
        gx, gy, w, d = int(r[2]), int(r[3]), int(r[4]), int(r[5])
        cx, cz = gx + (w - 1) / 2, gy + (d - 1) / 2
        if r[0] == 'castle':
            for t, (a, b) in enumerate([(0, 0), (3, 0), (0, 3), (3, 3)]):
                o += [{"obj": C + "tower-square-base.obj", "x": gx + a, "z": gy + b}, {"obj": C + "tower-square-mid-windows.obj", "x": gx + a, "z": gy + b, "y": 1},
                      {"obj": C + "tower-square-top-roof-high.obj", "x": gx + a, "z": gy + b, "y": 2}]
            for a in (1, 2):
                for b in (0, 3): o.append({"obj": C + "wall.obj", "x": gx + a, "z": gy + b})
                for b in (0, 3): o.append({"obj": C + "wall.obj", "x": gx + b, "z": gy + a, "rot": 90})
            o += [{"obj": C + "tower-square-base.obj", "x": cx, "z": cz, "scale": 1.6}, {"obj": C + "tower-square-mid-windows.obj", "x": cx, "z": cz, "y": 1.6, "scale": 1.6},
                  {"obj": C + "tower-square-top-roof-high-windows.obj", "x": cx, "z": cz, "y": 3.2, "scale": 1.6}]
        elif r[0] == 'watch':
            o += [{"obj": C + "tower-hexagon-base.obj", "x": gx, "z": gy}, {"obj": C + "tower-hexagon-top-wood.obj", "x": gx, "z": gy, "y": 1}]
        else:
            house(o, cx, cz, 2.0, r[0] in ('inn', 'hunter', 'smith'), door=90)
            if r[0] == 'guild': o.append({"obj": F + "banner-red.obj", "x": cx, "z": cz, "scale": 2.0})
    return {"grid": [N, N], "objs": o}
if __name__ == '__main__':
    a = sys.argv[1:]; st = int(a[0]); tile = int(a[a.index('--tile') + 1]) if '--tile' in a else 74
    sc = build(st); json.dump(sc, open(a[1] + '.json', 'w'))
    print(len(sc['objs']), IR.render(sc, a[1], elev=30, tile=tile, grid='--grid' in a))
