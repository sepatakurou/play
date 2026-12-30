#!/bin/bash
# fin.sh 名 : 仕上がった動画の一覧と音の大きさ
cd $(dirname $0); v=$1; ffmpeg -y -loglevel error -i out/$v.mp4 -vf "fps=2,scale=150:-1,tile=12x4" -frames:v 1 -q:v 4 out/fin_$v.jpg; ffmpeg -hide_banner -nostats -i out/$v.mp4 -af ebur128=peak=true:framelog=quiet,silencedetect=n=-50dB:d=0.4 -f null - 2>&1 | grep -E "I:|Peak:|silence_start|LRA:" | tr '\n' ' '; ffmpeg -hide_banner -nostats -i out/$v.mp4 -vf "freezedetect=n=-60dB:d=0.3" -an -f null - 2>&1 | grep freeze_start | tr '\n' ' '; echo " <- $v"
