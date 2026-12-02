#!/usr/bin/env python3
"""Write a new Kairosoft book game page and wire it into SUMMARY / part / compare.
usage: kairo-new.py <json>   (json may hold one page or a list of pages)
page: {"slug","title","jp","year","part","who","src",
       "s": {"1":"md", ..., "11":"md"}, "links":"md", "pf":"- ...", "cmp":"| ... |"}
Section 12 (출처) is built from "links". Missing sections become 「자료 없음」.
"""
import json, pathlib, re, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parents[2] / 'docs/book-kairo/src'
NAMES = {1: '기본', 2: '시간', 3: '사람', 4: '건물 · 시설', 5: '장식 · 콤보', 6: '아이템',
         7: '성장 · 연구', 8: '순위 · 등급 · 평판', 9: '돈', 10: '사건 · 이벤트', 11: '화면'}
T = subprocess.check_output(['bash', '-c', "TZ=Asia/Seoul date '+%Y-%m-%d %H:%M'"]).decode().strip()

def one(p):
    jp = f" ({p['jp']})" if p.get('jp') and p['jp'] != '—' else ''
    out = [f"# {p['title']}{jp}", '',
           f"> 조사한 때: {T} · {p.get('who', '아키(Opus)')} · {p.get('src', '출처는 일본어 위키(新・カイロパーク攻略 · 한 번에 보기)')}. 표는 머리와 앞 몇 줄만 봄.", '']
    for n in range(1, 12):
        body = p['s'].get(str(n), '').strip() or '자료 없음'
        out += [f'## {n}. {NAMES[n]}', '', body, '']
    out += ['## 12. 출처', '', p['links'], '', '## Project F와 견줄 때 눈에 띄는 것 (정하지 않음)', '', p.get('pf', '').strip() or '- 자료 없음', '']
    (ROOT / 'games' / f"{p['slug']}.md").write_text('\n'.join(out), encoding='utf-8')

    s = (ROOT / 'SUMMARY.md').read_text(encoding='utf-8')
    s2 = s.replace(f"  - [{p['title']}]()", f"  - [{p['title']}](games/{p['slug']}.md)", 1)
    if s2 == s and f"games/{p['slug']}.md" not in s:
        print('WARN summary not linked:', p['title'])
    (ROOT / 'SUMMARY.md').write_text(s2, encoding='utf-8')

    part = ROOT / 'parts' / f"{p['part']}.md"
    lines = part.read_text(encoding='utf-8').split('\n')
    hit = False
    for i, l in enumerate(lines):
        cells = [c.strip() for c in l.split('|')]
        if len(cells) > 2 and cells[1] in (p['title'], p.get('jp', '')):
            rest = cells[2:-1]
            rest[-1] = f'씀 ({T[5:10]})'
            if p.get('jp') and len(rest) >= 3 and rest[0] in ('—', ''):
                rest[0] = p['jp']
            if p.get('year') and len(rest) >= 2 and rest[-2] in ('—', ''):
                rest[-2] = str(p['year'])
            lines[i] = '| ' + ' | '.join([f"[{cells[1]}](../games/{p['slug']}.md)"] + rest) + ' |'
            hit = True
            break
    if not hit:
        print('WARN part row not found:', p['title'])
    part.write_text('\n'.join(lines), encoding='utf-8')

    if p.get('cmp'):
        c = (ROOT / 'compare.md').read_text(encoding='utf-8')
        marker = '\n## 2. '
        k = c.index(marker)
        c = c[:k].rstrip('\n') + '\n' + p['cmp'] + '\n' + c[k:]
        (ROOT / 'compare.md').write_text(c, encoding='utf-8')
    print('ok', p['slug'], T)

d = json.load(open(sys.argv[1], encoding='utf-8'))
for p in (d if isinstance(d, list) else [d]):
    one(p)
