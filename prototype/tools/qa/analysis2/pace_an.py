# 초반의 호흡 — pace.js의 결과를 읽음 (2026-12-07 아키 · 부록 H의 N-1 · N-8)
#   1배속: 한 주 = 30초 = 70박자 → 한 박자 0.4286초 · 「1분」 = 2주
import os, json, sys, statistics as st
HERE = os.path.dirname(os.path.abspath(__file__)); kind = sys.argv[1] if len(sys.argv) > 1 else 'manage'
R = json.load(open(f'{HERE}/results/pace_{kind}.json')); N = len(R); BW = 70; SEC = 30 / BW
BANDS = [('1 ~ 4주', 0, 4), ('5 ~ 8주', 4, 8), ('9 ~ 12주', 8, 12), ('13 ~ 24주', 12, 24)]
def inband(t, a, b): return a * BW < t <= b * BW
def moments(r, pred):   # 같은 박자의 것은 한 번으로 묶음
    return sorted({t for t, src, k, o, q, who in r['ev'] if src == 'w' and pred(k, o)})
INT = lambda k, o: any(x.startswith('say') or x.startswith('card') or x == 'toast' for x in o)   # 화면이 끼어드는 일(대화 · 카드 · 알림)
print(f'## 봇: {kind} · {N}판\n')
print('### 가. 1배속 1분(= 2주)에 생기는 일 (30판 평균)\n')
print('| 때 | 모험가 | 떠남 | 돌아옴(성공 · 실패) | 대화 창 | 카드 · 창 | 알림 | 기록창에 흐르는 줄 | 일이 생기는 때(같은 순간은 하나로) |')
print('| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |')
for lab, a, b in BANDS:
    mins = (b - a) / 2; c = dict(dep=0, back=0, say=0, card=0, toast=0, line=0, mom=0); adv = []
    for r in R:
        for t, src, k, o, q, who in r['ev']:
            if not inband(t, a, b) or src != 'w': continue
            c['line'] += 1; c['dep'] += k == 'depart'; c['back'] += k in ('success', 'fail')
            c['say'] += any(x.startswith('say') for x in o); c['card'] += sum(x.startswith('card') for x in o); c['toast'] += 'toast' in o
        c['mom'] += len([t for t in moments(r, lambda k, o: True) if inband(t, a, b)])
        adv += [l[3] for l in r['load'] if inband(l[0], a, b)]
    f = lambda k: c[k] / N / mins
    print(f"| {lab} | {st.mean(adv):.1f} | {f('dep'):.1f} | {f('back'):.1f} | {f('say'):.1f} | {f('card'):.1f} | {f('toast'):.1f} | {f('line'):.1f} | {f('mom'):.1f} (평균 {60 / f('mom'):.1f}초마다) |")
print('\n### 나. 일과 일 사이의 틈 (기록이 하나라도 생긴 순간끼리 · 초)\n')
print('| 때 | 가운데 값 | 3초 안에 다음 일 | 10초 넘게 조용한 틈의 몫(시간) | 가장 긴 조용한 틈(가운데 판) |')
print('| --- | ---: | ---: | ---: | ---: |')
for lab, a, b in BANDS:
    gaps = []; quiet = 0; tot = 0; longest = []
    for r in R:
        m = [t for t in moments(r, lambda k, o: True) if inband(t, a, b)]; g = [(y - x) * SEC for x, y in zip(m, m[1:])]
        gaps += g; quiet += sum(x for x in g if x > 10); tot += (b - a) * 30; longest.append(max(g) if g else 0)
    print(f"| {lab} | {st.median(gaps):.1f}초 | {100 * sum(x <= 3 for x in gaps) / len(gaps):.0f}% | {100 * quiet / tot:.0f}% | {st.median(longest):.0f}초 |")
print('\n### 다. 화면이 끼어드는 일(대화 · 카드 · 알림)끼리의 틈\n')
print('| 때 | 1분에 | 가운데 값 | 15초 안에 다음 것이 옴 |')
print('| --- | ---: | ---: | ---: |')
for lab, a, b in BANDS:
    gaps = []; n = 0
    for r in R:
        m = [t for t in moments(r, INT) if inband(t, a, b)]; n += len(m); gaps += [(y - x) * SEC for x, y in zip(m, m[1:])]
    print(f"| {lab} | {n / N / ((b - a) / 2):.1f} | {st.median(gaps):.0f}초 | {100 * sum(x <= 15 for x in gaps) / len(gaps):.0f}% |")
print('\n### 라. 리퀘스트 하나의 걸음 (1 ~ 12주에 온 것)\n')
dur = []; while_ = []; after15 = []; opn = []; conc = []
for r in R:
    reqs = {}; evs = r['ev']
    for t, src, k, o, q, who in evs:
        if q and q[1] == 'req' and t <= 12 * BW: reqs[q[0]] = [t, None]
        if q and q[1].startswith('ok') and q[0] in reqs and reqs[q[0]][1] is None: reqs[q[0]][1] = t
    for key, (t0, t1) in reqs.items():
        after15.append(sum(1 for t, src, k, o, q, who in evs if src == 'w' and t0 < t <= t0 + 35 and k in ('success', 'fail', 'depart')))
        if t1 is None: continue
        dur.append((t1 - t0) / BW)
        while_.append(sum(1 for t, src, k, o, q, who in evs if src == 'w' and t0 < t < t1 and (k in ('success', 'fail'))))
        opn.append(sum(1 for k2, (a0, a1) in reqs.items() if k2 != key and t0 < a0 < t1))
    conc += [l[2] for l in r['load'] if l[0] <= 12 * BW]
print(f'- 12주 동안 온 리퀘스트: 한 판 {len(after15) / N:.1f}건 · 그 가운데 24주 안에 끝난 것 {len(dur) / N:.1f}건')
print(f'- 맡기러 온 순간부터 15초(1배속) 안에 생긴 떠남 · 돌아옴: 평균 {st.mean(after15):.1f}번 (0번인 몫 {100 * sum(x == 0 for x in after15) / len(after15):.0f}%)')
if not dur: print('- (이 봇은 리퀘스트를 보내지 않아 끝난 것이 없음)'); dur = [0]; while_ = [0]; opn = [0]
print(f'- 맡기러 와서 끝날 때까지: 가운데 값 {st.median(dur):.1f}주 = 1배속 {st.median(dur) * 30:.0f}초 (4분위 {sorted(dur)[len(dur) // 4]:.1f} ~ {sorted(dur)[3 * len(dur) // 4]:.1f}주)')
print(f'- 그 사이에 돌아온 게시판 의뢰: 가운데 값 {st.median(while_):.0f}건 (평균 {st.mean(while_):.1f}) · 그 사이에 새로 온 다른 리퀘스트: 평균 {st.mean(opn):.1f}건 (하나도 안 온 몫 {100 * sum(x == 0 for x in opn) / len(opn):.0f}%)')
print(f'- 동시에 열려 있는 리퀘스트(1 ~ 12주): 평균 {st.mean(conc):.1f}건 · 둘 이상인 시간 {100 * sum(x >= 2 for x in conc) / len(conc):.0f}% · 셋 이상 {100 * sum(x >= 3 for x in conc) / len(conc):.0f}%')
print('\n### 마. 한 번의 원정 (게시판 의뢰 · 1 ~ 12주)\n')
trip = []; stay = []; act = []
for r in R:
    out = {}; home = {}
    for t, src, k, o, q, who in r['ev']:
        if t > 12 * BW or not who: continue
        for w in who:
            if k == 'depart':
                if w in home: stay.append((t - home.pop(w)) * SEC)
                out[w] = t
            elif k in ('success', 'fail') and w in out: trip.append((t - out.pop(w)) * SEC); home[w] = t
    act += [l[1] for l in r['load'] if l[0] <= 12 * BW]
q4 = lambda L: f'{sorted(L)[len(L) // 4]:.0f} ~ {sorted(L)[3 * len(L) // 4]:.0f}초'
print(f'- 떠나서 돌아오기까지: 가운데 값 {st.median(trip):.0f}초 (4분위 {q4(trip)}) · 돌아와서 다시 떠나기까지: 가운데 값 {st.median(stay):.0f}초 (4분위 {q4(stay)}) — 1배속')
print(f'- 동시에 나가 있는 원정: 평균 {st.mean(act):.1f} · 둘 이상인 시간 {100 * sum(x >= 2 for x in act) / len(act):.0f}% · 넷 이상 {100 * sum(x >= 4 for x in act) / len(act):.0f}%')
