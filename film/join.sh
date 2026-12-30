#!/bin/bash
# join.sh 名 部品の数 : つないで音を入れる
cd $(dirname $0);v=$1;n=$2;rm -f out/$v.list;for((i=0;i<n;i++));do echo "file '${v}_p$i.mp4'" >> out/$v.list;done
python3 mix.py $v && ffmpeg -y -loglevel error -f concat -safe 0 -i out/$v.list -i out/$v.wav -af loudnorm=I=-14:TP=-1.2:LRA=11 -ar 48000 -c:v libx264 -preset slow -crf 20 -maxrate 14M -bufsize 20M -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart -shortest out/$v.mp4 && ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration -show_entries format=size,duration -of csv=p=0 out/$v.mp4
