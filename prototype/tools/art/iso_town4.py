# 마을 시안: 구역 2 × 2 = 4개 · 구역마다 6 × 6칸 · 길 폭 2 → 18 × 18 (2026-12-02 · 아키 · 시안)
import sys, csv, random
sys.path.insert(0, '/home/claude/project_f/prototype/tools/art'); sys.path.insert(0, __import__('os').path.dirname(__file__))
import iso_render as IR, iso_town as T
F, C = T.F, T.C
ROOT = '/home/claude/project_f/prototype/data/'
N = 18; ROADS = (0, 1, 8, 9, 16, 17); BLK = [(2, 2), (10, 2), (2, 10), (10, 10)]   # 구역의 왼쪽 위 칸
def build4(stage=3):
    o = []; rnd = random.Random(7); free = {b: {(b[0] + a, b[1] + c) for a in range(6) for c in range(6)} for b in BLK}
    slots = [r for r in T.rows(ROOT + 'town_slots.csv') if int(r[6]) <= max(0, stage - 1) and not r[8]]
    big = [r for r in slots if r[0] not in ('castle', 'watch')]
    def take(b, x, z, w, d):
        cs = {(x + a, z + c) for a in range(w) for c in range(d)}
        if cs <= free[b]: free[b] -= cs; return True
        return False
    placed = []
    # 성: 뒤쪽 구역(왼쪽 위) 귀퉁이 · 길드: 네거리에 붙은 오른쪽 아래 구역의 귀퉁이
    take(BLK[0], 2, 2, 4, 4); placed.append(('castle', 2, 2, 4, 4))
    guild = [r for r in big if r[0] == 'guild'][0]; take(BLK[3], 10, 10, 2, 2); placed.append(('guild', 10, 10, 2, 2))
    rest = [r for r in big if r[0] != 'guild']
    # 2 × 2 자리: 구역마다 바깥 고리(길에 닿는 자리)부터 · 구역을 돌아가며
    ring = [(0, 0), (2, 0), (4, 0), (4, 2), (4, 4), (2, 4), (0, 4), (0, 2)]
    order = [(b, b[0] + dx, b[1] + dz) for k in range(len(ring)) for b in (BLK[1], BLK[2], BLK[3], BLK[0]) for (dx, dz) in [ring[k]]]
    for r in rest:
        for (b, x, z) in order:
            if take(b, x, z, 2, 2): placed.append((r[0], x, z, 2, 2)); break
    hs = [r for r in T.rows(ROOT + 'town_houses.csv') if int(r[5]) <= stage]
    cells = sorted([c for b in BLK for c in free[b]], key=lambda c: (rnd.random()))
    homes = cells[:len(hs)]; left = cells[len(hs):]
    for i in range(N):
        for j in range(N):
            if i in ROADS or j in ROADS: o.append({"obj": F + "road.obj", "x": i, "z": j})
            else: o.append({"obj": C + "ground.obj", "x": i, "z": j})
    for (x, z) in left:
        if rnd.random() < 0.6: o.append({"obj": F + rnd.choice(["tree.obj", "tree-crooked.obj", "hedge.obj", "rock-small.obj"]), "x": x, "z": z})
    for k, (x, z) in enumerate(homes): T.house(o, x, z, 1.0, int(hs[k][6]) % 2 == 0, door=rnd.choice([90, 180]))
    for (nm, x, z, w, d) in placed:
        cx, cz = x + (w - 1) / 2, z + (d - 1) / 2
        if nm == 'castle':
            for (a, b) in [(0, 0), (3, 0), (0, 3), (3, 3)]:
                o += [{"obj": C + "tower-square-base.obj", "x": x + a, "z": z + b}, {"obj": C + "tower-square-mid-windows.obj", "x": x + a, "z": z + b, "y": 1}, {"obj": C + "tower-square-top-roof-high.obj", "x": x + a, "z": z + b, "y": 2}]
            for a in (1, 2):
                for b in (0, 3): o.append({"obj": C + "wall.obj", "x": x + a, "z": z + b}); o.append({"obj": C + "wall.obj", "x": x + b, "z": z + a, "rot": 90})
            o += [{"obj": C + "tower-square-base.obj", "x": cx, "z": cz, "scale": 1.6}, {"obj": C + "tower-square-mid-windows.obj", "x": cx, "z": cz, "y": 1.6, "scale": 1.6}, {"obj": C + "tower-square-top-roof-high-windows.obj", "x": cx, "z": cz, "y": 3.2, "scale": 1.6}]
        else:
            T.house(o, cx, cz, 2.0, nm in ('inn', 'hunter', 'smith'), door=90)
            if nm == 'guild': o.append({"obj": F + "banner-red.obj", "x": cx, "z": cz, "scale": 2.0})
    o += [{"obj": C + "tower-hexagon-base.obj", "x": 17, "z": 8}, {"obj": C + "tower-hexagon-top-wood.obj", "x": 17, "z": 8, "y": 1}]
    return {"grid": [N, N], "objs": o}, placed, len(homes)
if __name__ == '__main__':
    sc, placed, nh = build4(3)
    print('건물', [p[0] for p in placed], '민가', nh, IR.render(sc, sys.argv[1], elev=30, tile=int(sys.argv[2]) if len(sys.argv) > 2 else 74))
