# 「몬스터를 세게 한 판」의 시험을 읽음 (2026-12-07 아키) — 세기 셋(지금 · x125 · x150) 에 다섯(가만히 · 경영 · 마음 · 강화 없음 · 시설 없음)
#   지금 세기 = 72주 판(res_*.json) · 세게 한 판 = 96주 판(res_*_w96.json) — 72주까지의 값은 같은 자로 견줌
import os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); RES = os.path.join(HERE, 'results')
CFG = [('가만히', 'base', 'idle'), ('경영', 'base', 'manage'), ('마음', 'base', 'heart'), ('경영 − 강화', 'noEnh', 'manage'), ('경영 − 시설 셋', 'noFac', 'manage')]
LV = [('지금', '', ''), ('× 1.25', 'x125', '_w96'), ('× 1.5', 'x150', '_w96')]
def load(lv, tag, var, kind):
    name = var if not lv else (lv if var == 'base' else lv + '_' + var)
    return json.load(open(f'{RES}/res_{name}_{kind}{tag}.json'))
def ms(d):
    n = len(d)
    if n < 2: return (float('nan'), float('nan'))
    m = sum(d) / n; sd = math.sqrt(sum((x - m) ** 2 for x in d) / (n - 1)); return (m, sd / math.sqrt(n))
def at72(r, key, fin):
    a = r.get(key)
    return a[5] if a and len(a) > 5 else r[fin]
def gd(r): a = r.get('goldAt'); return a[5] if a and len(a) > 5 else r['gold']   # 줄인 결과 파일(72주 판)에는 goldAt이 없음 — 그때는 끝의 금고가 72주의 금고
def boss72(r): return sum(1 for k, w in (r.get('bossW') or {}).items() if w is not None and w <= 72)
def med(L, n):
    s = sorted(L) + [float('inf')] * (n - len(L)); m = (s[n // 2 - 1] + s[n // 2]) / 2 if n % 2 == 0 else s[n // 2]; return '—' if m == float('inf') else '%.0f' % m
D = {}
for lab, lv, tag in LV:
    for cl, var, kind in CFG: D[(lab, cl)] = load(lv, tag, var, kind)
print('## 1. 세기마다 · 판마다 (30판 평균 · 72주까지의 값)\n')
print('| 몬스터 | 판 | E급이 된 판 (72주 안 · 96주 안) | E급의 주 (가운데 판) | 72주까지 잡은 보스 (열 가운데) | 72주 금고 | 성공 · 실패 (성공률) | 쓰러져 다침 |')
print('| --- | --- | --- | ---: | ---: | ---: | --- | ---: |')
for lab, lv, tag in LV:
    for cl, var, kind in CFG:
        R = D[(lab, cl)]; n = len(R); g = [r['gradeW'] for r in R if r['gradeW']]
        g72 = sum(1 for w in g if w <= 72); g96 = len(g) if tag else None
        dn = sum(at72(r, 'doneAt', 'done') for r in R) / n; fl = sum(at72(r, 'failAt', 'fail') for r in R) / n; ij = sum(at72(r, 'injAt', 'inj') for r in R) / n
        gold = sum(gd(r) for r in R) / n
        print(f"| {lab} | {cl} | {g72} · {g96 if g96 is not None else '(재지 않음)'} | {med(g, n)} | {sum(boss72(r) for r in R) / n:.1f} | {gold:,.0f}G | {dn:.0f} · {fl:.0f} ({100 * dn / (dn + fl):.1f}%) | {ij:.1f} |")
print('\n## 2. 같은 씨앗끼리 「경영」과의 차이 (± 표준오차) — 벌어지는가\n')
print('| 몬스터 | 견준 판 | 72주까지 잡은 보스 | E급의 주 (둘 다 된 판) | 72주 금고 | 72주까지의 성공 |')
print('| --- | --- | --- | --- | --- | --- |')
f = lambda t, p=1: '—' if t[0] != t[0] else ('%+.' + str(p) + 'f ± %.' + str(p) + 'f') % t
for lab, lv, tag in LV:
    B = D[(lab, '경영')]
    for cl, var, kind in CFG:
        if cl == '경영': continue
        R = D[(lab, cl)]
        db = ms([boss72(a) - boss72(b) for a, b in zip(R, B)])
        both = [(a['gradeW'], b['gradeW']) for a, b in zip(R, B) if a['gradeW'] and b['gradeW']]; de = ms([x - y for x, y in both])
        dg = ms([gd(a) - gd(b) for a, b in zip(R, B)]); dd = ms([at72(a, 'doneAt', 'done') - at72(b, 'doneAt', 'done') for a, b in zip(R, B)])
        print(f"| {lab} | {cl} | {f(db)} | {f(de)} ({len(both)}) | {f(dg, 0)} | {f(dd, 0)} |")
print('\n## 3. 판 사이의 흔들림 (경영 · 72주까지 잡은 보스의 표준편차)\n')
for lab, lv, tag in LV:
    B = [boss72(r) for r in D[(lab, '경영')]]; m = sum(B) / len(B); sd = math.sqrt(sum((x - m) ** 2 for x in B) / (len(B) - 1)); print(f'- {lab}: 평균 {m:.1f} · 표준편차 {sd:.1f}')
