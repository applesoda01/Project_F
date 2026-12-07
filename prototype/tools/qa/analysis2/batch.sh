#!/bin/bash
# 두 줄로 나눠 돌림: bash batch.sh 이름1 이름2 …   (경영 봇 · 30판 · 72주 · 씨앗 7000 ~ 7029)
cd "$(dirname "$0")"
half=$(( ($# + 1) / 2 )); A=("${@:1:$half}"); B=("${@:$((half+1))}")
( for v in "${A[@]}"; do node run.js $v manage 30 72 7000 >> results/log.txt 2>&1; done ) &
( for v in "${B[@]}"; do node run.js $v manage 30 72 7000 >> results/log.txt 2>&1; done ) &
wait
