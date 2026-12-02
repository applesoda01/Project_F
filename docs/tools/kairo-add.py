#!/usr/bin/env python3
"""Append sub-page findings into a Kairosoft book game page.
usage: kairo_add.py <slug> <json>
json: {"sections": {"3": "md", ...}, "read": "Adventurers · ...", "links": "md links",
       "left": "remaining pages or ''", "pf": "extra Project F bullet lines"}
"""
import json, pathlib, re, subprocess, sys

slug, jf = sys.argv[1], sys.argv[2]
d = json.load(open(jf, encoding='utf-8'))
T = subprocess.check_output(['bash', '-c', "TZ=Asia/Seoul date '+%Y-%m-%d %H:%M'"]).decode().strip()
p = str(pathlib.Path(__file__).resolve().parents[2] / 'docs/book-kairo/src/games' / f'{slug}.md')
lines = open(p, encoding='utf-8').read().rstrip('\n').split('\n')

def sec_index(n):
    n = int(n)
    for i, l in enumerate(lines):
        m = re.match(r'^## (\d+)(?: ~ (\d+))?\.', l)
        if m and int(m.group(1)) <= n <= int(m.group(2) or m.group(1)):
            return i
    raise SystemExit(f'no section {n} in {slug}')

def sec_end(i):
    j = i + 1
    while j < len(lines) and not lines[j].startswith('## '):
        j += 1
    while j > i + 1 and lines[j - 1].strip() == '':
        j -= 1
    return j

# insert from bottom to top so indices stay valid
for n in sorted(d.get('sections', {}), key=lambda x: -int(x)):
    i = sec_index(n)
    j = sec_end(i)
    block = ['', f'**더 읽은 것 (하위 쪽 · {T[5:]})**', ''] + d['sections'][n].strip('\n').split('\n')
    lines[j:j] = block

# sources
i = sec_index(12)
j = sec_end(i)
src = []
for k in range(i, j):
    if lines[k].startswith('- 아직 읽지 않은 쪽'):
        src.append(k)
left = d.get('left', '')
new = f'- 더 읽은 쪽({T[5:]}): {d["links"]}'
if src:
    k = src[0]
    lines[k] = new
    if left:
        lines.insert(k + 1, f'- 아직 읽지 않은 쪽: {left}')
else:
    lines[j:j] = [new] + ([f'- 아직 읽지 않은 쪽: {left}'] if left else [])

if d.get('pf'):
    lines += d['pf'].strip('\n').split('\n')

# header note
for k, l in enumerate(lines[:6]):
    if l.startswith('> 조사한 때:') and '하위 쪽을 더 읽음' not in l:
        lines[k] = l + f' · **{T} 하위 쪽을 더 읽음**'
        break

open(p, 'w', encoding='utf-8').write('\n'.join(lines) + '\n')
print('ok', slug, T)
