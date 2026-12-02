# 구역마다 새 자리 표 초안 (결정 37-6): 열림 차례 — 개척촌 4구역 · 마을 +2 · 읍 +3
import csv, random, json
import os
ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'data') + '/'
R = lambda p: list(csv.reader(open(p, encoding='utf-8-sig')))
ZB = [2, 8, 14]
def zone(x, z):
    f = lambda v: next((k for k, b in enumerate(ZB) if b <= v < b + 4), None)
    return (f(x), f(z))
OPEN = {1: {(0, 0), (1, 0), (0, 1), (1, 1)}, 2: {(0, 0), (1, 0), (0, 1), (1, 1), (2, 0), (2, 1)}}
for s in (3, 4, 5): OPEN[s] = {(a, b) for a in range(3) for b in range(3)}
def open_at(cells, st): return all(zone(x, z) in OPEN[st] and None not in zone(x, z) for x, z in cells)
S = R(ROOT + 'town_slots.csv'); hdr = S[0]; S = S[1:]
Hh = R(ROOT + 'town_houses.csv'); hh = Hh[0]; Hh = Hh[1:]
cells = lambda x, z, w, d: {(x + a, z + b) for a in range(w) for b in range(d)}
occ = {}; newS = []; moved = []
first_stage = lambda r: int(r[6]) + 1      # 그 건물이 처음 보이는 단계(1 ~ 5)
# 1) 건물: 제자리가 그 단계에 열려 있으면 그대로 · 아니면 그 단계에 열린 구역의 빈 2 × 2 자리로
base = [r for r in S if not r[8]]; rep = [r for r in S if r[8]]
order = sorted(base, key=lambda r: (first_stage(r), r[0] != 'castle', r[0] != 'guild'))
def free(cs): return all(c not in occ for c in cs)
for r in order:
    x, z, w, d = int(r[2]), int(r[3]), int(r[4]), int(r[5]); st = first_stage(r)
    if r[0] == 'watch': newS.append([r[0], r[1], 13, 9] + r[4:]); continue
    cs = cells(x, z, w, d)
    if open_at(cs, st) and free(cs):
        for c in cs: occ[c] = r[0]
        newS.append(r[:2] + [x, z] + r[4:]); continue
    done = False
    for zx, zz in sorted(OPEN[st], key=lambda q: (q[1], q[0])):
        for dx, dz in ((0, 0), (2, 0), (0, 2), (2, 2)):
            nx, nz = ZB[zx] + dx, ZB[zz] + dz; cs = cells(nx, nz, w, d)
            if not done and free(cs) and open_at(cs, st):
                for c in cs: occ[c] = r[0]
                newS.append(r[:2] + [nx, nz] + r[4:]); moved.append((r[0], (x, z), (nx, nz))); done = True
    if not done: raise SystemExit('자리 없음 ' + r[0])
pos = {r[0]: (r[2], r[3]) for r in newS}
for r in rep:   # 바뀌는 건물은 바꾸는 대상의 자리 그대로
    nx, nz = pos[r[8]]; newS.append(r[:2] + [nx, nz] + r[4:])
# 2) 민가: 제자리가 그 단계에 열려 있고 비어 있으면 그대로 · 아니면 그 단계에 열린 구역의 빈칸으로(가까운 구역부터)
newH = []; hm = []
for r in sorted(Hh, key=lambda r: int(r[5])):
    x, z, w, d, st = int(r[1]), int(r[2]), int(r[3]), int(r[4]), int(r[5]); cs = cells(x, z, w, d)
    if open_at(cs, st) and free(cs):
        for c in cs: occ[c] = 'h' + r[0]
        newH.append(r); continue
    cand = [(ZB[zx] + i, ZB[zz] + j) for (zx, zz) in OPEN[st] for i in range(4) for j in range(4)]
    cand = [c for c in cand if free(cells(c[0], c[1], w, d)) and open_at(cells(c[0], c[1], w, d), st)]
    if not cand: raise SystemExit('민가 자리 없음 ' + r[0])
    c = min(cand, key=lambda c: (abs(c[0] - x) + abs(c[1] - z)))
    for q in cells(c[0], c[1], w, d): occ[q] = 'h' + r[0]
    newH.append([r[0], c[0], c[1]] + r[3:]); hm.append((r[0], (x, z), c))
# 3) 단계마다 확인
names = ['개척촌', '마을', '읍', '도시', '성채 도시']; rep_ = []
for st in range(1, 6):
    b = [r for r in newS if int(r[6]) <= st - 1 and r[0] != 'watch' and not r[8]]
    h = [r for r in newH if int(r[5]) <= st]
    used = sum(int(r[4]) * int(r[5]) for r in b) + sum(int(r[3]) * int(r[4]) for r in h)
    ok = all(open_at(cells(int(r[2]), int(r[3]), int(r[4]), int(r[5])), st) for r in b) and all(open_at(cells(int(r[1]), int(r[2]), int(r[3]), int(r[4])), st) for r in h)
    rep_.append((st, names[st - 1], len(OPEN[st]) * 16, used, len(OPEN[st]) * 16 - used, ok))
print('옮긴 건물', moved); print('옮긴 민가', len(hm), hm[:6]); [print(x) for x in rep_]
import os; out = os.path.join(os.path.dirname(__file__), '..', '..', '..', 'docs', 'design', '타일_시험', '자리표_초안'); os.makedirs(out, exist_ok=True)
with open(out + '/town_slots_tile.csv', 'w', encoding='utf-8-sig', newline='') as f: csv.writer(f).writerows([hdr] + newS)
with open(out + '/town_houses_tile.csv', 'w', encoding='utf-8-sig', newline='') as f: csv.writer(f).writerows([hh] + newH)
json.dump({'moved': moved, 'houses_moved': hm, 'stages': rep_}, open(out + '/plan.json', 'w'), ensure_ascii=False)
