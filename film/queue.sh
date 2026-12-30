#!/bin/bash
# queue.sh 名… : 1本ずつ、8つに分けて描いてつなぐ（例：./queue.sh a c d p1 p2）
cd $(dirname $0); for v in "$@"; do node host.js $v.js 270 480 30 out/first stills=0.1 && for k in 0 1 2 3 4 5 6 7; do echo $k; done | xargs -P 4 -I{} ./render.sh $v {} 8; ./join.sh $v 8; done
