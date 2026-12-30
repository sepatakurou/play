#!/bin/bash
# render.sh 名 部品番号 部品の数 [幅 高さ] : 1080x1920・30コマで、分けて描く。コマ数が合わなければ3回までやりなおす
cd $(dirname $0);v=$1;k=$2;n=$3;W=${4:-1080};H=${5:-1920};N=$(python3 -c "import json;print(round(json.load(open('out/$v.cues.json'))['len']*30))")
a=$((N*k/n));z=$((N*(k+1)/n)); for r in 1 2 3; do node host.js $v.js $W $H 30 out/${v}_p$k.mp4 from=$a to=$z > out/${v}_p$k.log 2>&1; g=$(ffprobe -v error -show_entries stream=nb_frames -of csv=p=0 out/${v}_p$k.mp4 2>/dev/null); [ "$g" = "$((z-a))" ] && { echo done >> out/${v}_p$k.log; exit 0; }; echo "やりなおし $r: $g / $((z-a))" >> out/retry.log; done; echo NG >> out/${v}_p$k.log
