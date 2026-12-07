#!/bin/bash
# 「몬스터를 세게 한 판」의 시험 (12-07): 세기 둘(x125 · x150) 에 다섯(가만히 · 경영 · 마음 · 강화 없음 · 시설 없음) — 30판 · 96주 · 씨앗 7000 ~ 7029 · 두 줄로 나눠 돌림
# 지금 세기의 판은 results/res_base_*.json · res_noEnh_manage.json · res_noFac_manage.json (72주) 을 그대로 씀 — 96주 판의 앞 72주는 같은 씨앗의 72주 판과 같음
cd "$(dirname "$0")"
export TAG=_w96
LOG=results/log_mon.txt
date > "$LOG"
lane() {
  for j in "$@"; do
    node run.js $j 30 96 7000 >> "$LOG" 2>&1
  done
}
lane "x150 idle" "x150 heart" "x150_noFac manage" "x125 manage" "x125_noEnh manage" &
lane "x150 manage" "x150_noEnh manage" "x125 idle" "x125 heart" "x125_noFac manage" &
wait
echo done >> "$LOG"
