#!/bin/bash
# ov.sh 出力 コマ/秒 横の数 高さの数 部品… : 動きの一覧
cd $(dirname $0); o=$1;f=$2;c=$3;r=$4;shift 4; rm -f out/ov.list; for p in "$@"; do echo "file '$p.mp4'" >> out/ov.list; done
ffmpeg -y -loglevel error -f concat -safe 0 -i out/ov.list -vf "fps=$f,scale=180:-1,tile=${c}x${r}" -frames:v 1 -q:v 4 $o
