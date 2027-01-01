// キャラの名簿。キャラは1人1ファイルで、このフォルダに置く。画面に並ぶ順は index.html で読む順
//
// id    保存に使う名前（あとから変えない）
// name / type  名前と、ひとことの説明（日本語。ほかの言葉は src/lang/）
// price コインの数（0 は、はじめから使える）
// soon  true なら、体験版（src/edition.js）では予告だけ：映像と能力は見られるが、使えない。全部入りでは、ふつうに買える
// ab    能力 [アタック, サーブ, レシーブ, スピード, ブロック]（1〜10、5 がはじめからいる選手）
// job   どのポジションの棚に並ぶか：S = サーバー、T = トサー、A = アタッカー（無ければ、どの棚にも並ぶ）
// like  アタックで得意な打ち方：scis = シザース（後ろから見て右で構える）、roll = ローリング（左で構える）。無ければ両方
// foot  きき足：'L' なら左足で打つ（動きと構える側が左右逆になる）。無ければ右足
// curve true なら、レシーブのあと外へふくらんで助走する
// joy   点を決めたときの、その選手だけの喜び方（screen/body/mood-win.js の名前）。無ければ punch
// show  選んだときに流す映像の場面の名前（match/scenes.js）。無ければポジションの基本の技
// look  見た目：mix = 6つの顔をどう混ぜるか、hair = 髪の形（buzz = 坊主、shave = 剃った坊主。数は、そりあとの濃さ 0〜1、shine = 髪の明るさ）、tone = 肌の色、hairc = 髪の色、
//       tall = 身長（無ければ1。見た目だけで、強さや届く高さは変わらない）、fit = 体つき [胸, うで, もも, ふくらはぎ]（m）、wrap = サポーター [場所, 左右, どこから, どこまで]、
//       wrapc = サポーターの色、band = 頭のバンドの色
// form / motion  専用の動きの名前と、その表。無ければ基本の動き（src/motion/form-*.js）を使う
// face  選ぶ画面の小さな顔（1枚、またはポジションごとに3枚）
(() => {
  'use strict';
  const CHARACTERS = [];
  const STYLE = {};
  const addCharacter = ({ motion, ...character }) => {
    if (motion) STYLE[character.form] = motion;
    if (character.look) character.look.id = character.id;
    CHARACTERS.push(character);
  };

  // サポーターを左右の両方につける
  const both = (place, from, to) => ['L', 'R'].map(side => [place, side, from, to]);

  Object.assign(Takraw, { CHARACTERS, STYLE, addCharacter, both });
})();
