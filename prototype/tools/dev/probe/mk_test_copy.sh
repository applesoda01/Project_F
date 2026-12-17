#!/bin/bash
# 시험 사본 만들기 · 다시 맞추기: bash mk_test_copy.sh <저장소의 prototype> <사본 폴더>
#  처음: prototype을 통째로 복사(그림은 PC에서 받은 것으로 — 클라우드의 assets는 LFS 포인터) · 다음부터: js · css만 덮어씀
#  사본에만 시험 고리를 넣음(원본은 고치지 않음): main.js → window.__s/__sp/__swap/__spd/__save · defense.js → DF._st / DF.B
R=$1; T=$2
if [ ! -d "$T" ]; then cp -r "$R" "$T"; fi
cp "$R"/js/*.js "$T/js/"; cp "$R"/css/*.css "$T/css/"
python3 - "$T" <<'P'
import sys; T=sys.argv[1]
p=T+'/js/main.js'; t=open(p,encoding='utf-8').read()
if '__s = ' not in t:
  k='Lobby.update(s, 0); Director.init(s); UI.hud();'; assert k in t
  t=t.replace(k,'window.__s = () => s; window.__sp = v => setSpeed(v); window.__swap = st => swap(st, null); window.__spd = () => speed; window.__save = () => save(true); '+k,1); open(p,'w',encoding='utf-8').write(t)
p=T+'/js/defense.js'; t=open(p,encoding='utf-8').read()
if 'DF._st' not in t:
  t=t.replace('root.Defense = DF;','DF._st = () => st; DF.B = B; root.Defense = DF;',1); open(p,'w',encoding='utf-8').write(t)
P
