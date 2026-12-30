#!/bin/bash
# はじめに1回だけ：ゲームの音と、効果音・曲を作る（snd/ と out/ は保存しない）
cd $(dirname $0); mkdir -p out snd; node dumpsnd.js && for f in snd/*.mp3; do ffmpeg -y -loglevel error -i $f ${f%.mp3}_0.wav; done; python3 sfx.py && python3 phonk.py && ls snd/*.wav | wc -l
