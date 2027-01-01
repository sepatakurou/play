// いまの試合と練習の様子（セット、集計、待ち時間）。ほかのファイルからは Play.… で読み書きする
(() => {
  'use strict';
  const Play = (self.TakrawPlay = {});
  if (!self.TakrawGame.gl) return;

  Play.hook = null;
  const $ = q => document.querySelector(q);
  const LEN = [
    { goal: 5, need: 1 },
    { goal: 15, need: 1 },
    { goal: 15, need: 2 },
  ];
  const NUM = ['1', '7', '10', '1', '4', '9'];
  const soft = matchMedia('(pointer:coarse)').matches;
  const box = $('#menu');
  const go = $('#go');
  const alt = $('#alt');
  const ban = $('#ban');
  const tip = $('#tip');
  const flow = (self.TakrawFlow = { mode: 'title', open: true, paused: false, len: 1, ready: false });
  // sets = 終わったセットの点、won = 取ったセット数、tal = 得点の集計、gain = もらったコイン、slot = 着せ替えのどの棚か、
  // wait = 次の画面までの秒、age = 画面を出してからの秒、banT = 大きな文字の残り秒、said = 最後に知らせた場面、hurry = ボタンで先へ進めるか、tight = つぎの1点でセットか試合が決まるか（デュースも）、brink = つぎの1点で決まる側
  Play.sets = [];
  Play.won = [0, 0];
  Play.tal = null;
  Play.gain = 0;
  Play.slot = 'man';
  Play.wait = 0;
  Play.age = 0;
  Play.banT = 0;
  Play.said = '';
  Play.hurry = false;
  Play.tight = false;
  Play.brink = [];
  // 1チームの人数：3 = レグ、2 = ダブルス、1 = シングルス（大会と練習は、いつも3）
  Play.size = 3;

  // いまの練習 { id, k, step, n, ok, run, own, end, show }。show = 速攻のお手本を見せているところ
  Play.D = null;
  const blank = () => ({ by: [{}, {}], man: [0, 0, 0, 0, 0, 0], fast: [0, 0], rally: 0, last: null });
  // 大会（screen/cup.js の Play.C）では、その大会で決めた長さ
  const rule = () => LEN[Play.C ? Play.C.len : flow.len];
  const text = (q, t) => {
    const e = $(q);
    e.textContent = t;
    e.hidden = !t;
  };

  // 画面の切りかえ：3色の帯が通りぬけるあいだに、中身を入れかえる
  const band = $('#wipe');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let busy = false;
  const wipe = f => {
    if (busy) return;
    if (calm.matches || self.NOWIPE) return f();
    busy = true;
    band.className = 'on';
    setTimeout(() => {
      f();
      // 入れかえた最初の1コマは重いので、描き終わってから帯を動かす
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          band.className = 'off';
          busy = false;
          setTimeout(() => band.className === 'off' && (band.className = ''), 420);
        })
      );
    }, 260);
  };

  Object.assign(Play, { wipe, $, LEN, NUM, soft, box, go, alt, ban, tip, blank, rule, text });
})();
