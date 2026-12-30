#!/bin/bash
# sheet.sh 出力 横の枚数 幅 切り抜き(なければ -) 絵...
o=$1;c=$2;w=$3;cr=$4;shift 4;rm -f $o;n=$#;r=$(((n+c-1)/c));f="";[ "$cr" != - ]&&f="crop=$cr,"
a=();for x in "$@";do a+=(-i "$x");done;s="";for((i=0;i<n;i++));do s+="[$i:v]${f}scale=$w:-2,setsar=1[v$i];";done
l="";for((i=0;i<n;i++));do x="0";for((k=0;k<i%c;k++));do x+="+w0";done;y="0";for((k=0;k<i/c;k++));do y+="+h0";done;l+="${x}_${y}|";done
if [ $n = 1 ];then ffmpeg -y -loglevel error -i "$1" -vf "${f}scale=$w:-2" $o;else s2="";for((i=0;i<n;i++));do s2+="[v$i]";done;ffmpeg -y -loglevel error "${a[@]}" -filter_complex "$s$s2 xstack=inputs=$n:layout=${l%|}:fill=black" -frames:v 1 $o;fi
