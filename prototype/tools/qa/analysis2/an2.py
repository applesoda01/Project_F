import os
HERE=os.path.dirname(os.path.abspath(__file__)); RES=os.path.join(HERE,'results'); VARJS=os.path.join(HERE,'variants.js')
import json,math
def L(n,k='manage'): return json.load(open(f'{RES}/res_{n}_{k}.json'))
for k in ('idle','manage','heart'):
    R=L('base',k); n=len(R)
    J=[j for r in R for j in r['join'].values()]; new=[j for j in J if not j['start'] and j['wk']==12]
    st=[j for j in J if j['start']]
    f=lambda A,key: sum(j[key] for j in A)/max(1,len(A))
    bw={}
    for r in R:
        for b,w in r['bossW'].items():
            if w is not None: bw.setdefault(int(b),[]).append(w)
    print(k,'| 온 사람(처음 뺌) 한 판',round(sum(1 for j in J if not j['start'])/n,1),'· 12주를 채운 사람',round(len(new)/n,1),
      '| 신입의 첫 12주: 길드에',round(f(new,'town')/12*100),'% · 원정',round(f(new,'out')/12*100),'% · 다침',round(f(new,'inj')/12*100),'% · 해낸 의뢰',round(sum((j['done12'] or 0) for j in new)/max(1,len(new)),1),
      '| 처음 사람의 첫 12주: 길드에',round(f(st,'town')/12*100),'% · 해낸',round(sum((j['done12'] or 0) for j in st)/max(1,len(st)),1))
    print('   보스를 해낸 주(해낸 판):',' · '.join(f"{b+1}번 {sum(w)/len(w):.0f}주({len(w)})" for b,w in sorted(bw.items())))
    print('   12주마다 금고',[round(sum(r['goldAt'][i] for r in R)/n) for i in range(6)],'· 평균 레벨',[round(sum(r['lvAt'][i] for r in R)/n,1) for i in range(6)],'· 사람',[round(sum(r['advAt'][i] for r in R)/n,1) for i in range(6)],'· 인구',[round(sum(r['popAt'][i] for r in R)/n) for i in range(6)])
    print('   침공: 붙은 수',round(sum(r['mainTries'] for r in R)/n,2),'· 72주 끝 위 두 사람 Lv',round(sum(sum(r['lvTop2'])/2 for r in R)/n,1),'· 애착',round(sum(r['attach'] for r in R)/n,1),'· 죽음',sum(r['deaths'] for r in R))
