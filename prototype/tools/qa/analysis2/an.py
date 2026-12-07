import os
HERE=os.path.dirname(os.path.abspath(__file__)); RES=os.path.join(HERE,'results'); VARJS=os.path.join(HERE,'variants.js')
import json,math,sys
V=json.loads(__import__('subprocess').check_output(['node','-e',"const V=require("+json.dumps(VARJS)+");const o={};for(const k in V)o[k]=V[k].label||k;console.log(JSON.stringify(o))"]))
def L(n,k='manage'): return json.load(open(f'{RES}/res_{n}_{k}.json'))
B=L('base')
def ms(d):
    n=len(d); m=sum(d)/n; sd=math.sqrt(sum((x-m)**2 for x in d)/(n-1)) if n>1 else 0; return m,sd/math.sqrt(n),sd
print('기준(경영) 판 사이의 흔들림: 금고 SD %.0f · E급 주 SD %.1f · 성공 SD %.1f'%(ms([r['gold'] for r in B])[2], ms([r['gradeW'] for r in B if r['gradeW']])[2], ms([r['done'] for r in B])[2]))
rows=[]
for n,lab in V.items():
    if n=='base': continue
    R=L(n); dg=ms([a['gold']-b['gold'] for a,b in zip(R,B)]); dd=ms([a['done']-b['done'] for a,b in zip(R,B)]); df=ms([a['fail']-b['fail'] for a,b in zip(R,B)]); di=ms([a['inj']-b['inj'] for a,b in zip(R,B)])
    both=[(a['gradeW'],b['gradeW']) for a,b in zip(R,B) if a['gradeW'] and b['gradeW']]; de=ms([x-y for x,y in both]) if len(both)>1 else (float('nan'),float('nan'),0)
    ng=sum(1 for a in R if a['gradeW']); same=all(a['gold']==b['gold'] and a['done']==b['done'] for a,b in zip(R,B))
    rows.append((n,lab,dg,dd,df,di,de,ng,len(both),same))
print('| 결정 | 72주 금고 | E급의 주 (둘 다 된 판) | E급이 된 판 | 성공 | 실패 | 쓰러져 다침 |')
for n,lab,dg,dd,df,di,de,ng,nb,same in sorted(rows,key=lambda r:-abs(r[2][0])):
    f=lambda t,p=0: ('%+.'+str(p)+'f ± %.'+str(p)+'f')%(t[0],t[1])
    print(f"| {lab}{' (기준과 똑같음)' if same else ''} | {f(dg)} | {f(de,1)} ({nb}) | {ng} / 30 | {f(dd,1)} | {f(df,1)} | {f(di,1)} |")
