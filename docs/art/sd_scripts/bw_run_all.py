import sys, pickle, json, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from bw_build import *; from bw_preview import *
V = '/mnt/user-data/uploads/output/pf/npc/mon3/'; OUT = '/tmp/yk/bw/game'; os.makedirs(OUT, exist_ok=True)
CH = json.load(open(os.environ.get('CHOICE', 'choice.json')))   # 고른 시드 · V = 영상 폴더 · OUT = 결과 폴더(맨 위의 경로를 환경에 맞게)
FAR = {('wraithboss', 'attack'): 60, ('batboss', 'attack'): 1}   # 박쥐 우두머리 공격 s9982의 4번째 칸 날개 번짐 조각을 지움(가장 큰 덩어리에 붙은 것만 남김)
Ps = {}
for k, d in CH.items():
    for a, s in d.items():
        Ps[(k, a)] = prep(k, a, V + f'{k}_{a}_s{s}_00001_.mp4')
lim = {ka: mlimit(P) for ka, P in Ps.items()}; m = round(min(lim.values()) * 0.98, 3)
print('m', m, 'limited by', min(lim, key=lim.get))
rep = {}; rows = []
for k in CH:
    row = []
    for a in ['idle', 'attack', 'fall']:
        P = Ps[(k, a)]; fr = render(P, m, OUT, FAR.get((k, a), 8)); name = f'mon_{k}_{a}'
        if (k, a) == ('wraithboss', 'attack'): fr = colorfix(fr)
        r_drift = drift(fr[:12] if a == 'fall' else fr)
        save(name, fr, a, OUT); row.append((fr, a == 'fall'))
        bb = [(np.nonzero(f[..., 3] > 40)) for f in fr]
        box = [(int(x.min()), int(x.max()), int(y.min()), int(y.max())) for y, x in bb]
        edge = sum(1 for b in box if b[0] <= 0 or b[1] >= FW - 1 or b[2] <= 0 or b[3] >= FH - 1)
        g = sum(int(((f[..., 3] > 20) & (f[..., 1].astype(int) - np.maximum(f[..., 0], f[..., 2]).astype(int) > 12)).sum()) for f in fr)
        a0 = (fr[0][..., 3] > 40).sum(); r = dict(src=P['src'], area_max=round(max((f[..., 3] > 40).sum() for f in fr) / a0 * 100), drift=r_drift, S=P['S'], box0=box[0], edge=edge, green_px=g, size=os.path.getsize(f'{OUT}/{name}.webp'))
        if a == 'attack': r['hit'] = int(np.argmin([b[0] for b in box])); r['minx'] = [b[0] for b in box]
        if a == 'idle':
            r['seam'] = round(float(np.abs(fr[15].astype(float) - fr[0].astype(float)).mean()), 2)
            r['step'] = round(float(np.mean([np.abs(fr[i + 1].astype(float) - fr[i].astype(float)).mean() for i in range(15)])), 2)
        if a == 'fall': r['last_bottom'] = box[-1][3]; r['last_px'] = int((fr[-1][..., 3] > 40).sum())
        rep[name] = r; print(name, json.dumps({x: y for x, y in r.items() if x not in ('minx',)}))
    rows.append(row)
json.dump({'m': m, 'lim': {f'{a}_{b}': round(v, 3) for (a, b), v in lim.items()}, 'rep': rep}, open('/tmp/yk/bw/game/_report.json', 'w'), ensure_ascii=False, indent=1)
grid_gif(rows, '/tmp/yk/bw/game/_preview.gif')
