// 画面の切りかえ：開始・一時停止・セットの合間・結果。中央の大きな文字もここ
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, NUM, soft, box, go, alt, ban, tip, rule, text } = Play; // match/play.js

  const row = (a, l, b) => `<tr><td>${a}</td><th scope="row">${T(l)}</th><td>${b}</td></tr>`;
  const KINDS = [
    ['spike', 'スパイク'],
    ['feint', 'フェイント'],
    ['block', 'ブロック'],
    ['serve', 'サーブ'],
    ['miss', '相手のミス'],
  ];

  function tally() {
    const g = (s, k) => Play.tal.by[s][k] || 0,
      km = v => (v ? Math.round(v * 3.6) + ' km/h' : '–');
    $('#tally tbody').innerHTML =
      KINDS.map(([k, l]) => row(g(0, k), l, g(1, k))).join('') +
      row(km(Play.tal.fast[0]), '最速スパイク', km(Play.tal.fast[1]));
    const top = Play.tal.man.slice(0, 3),
      i = top.indexOf(Math.max(...top));
    text(
      '#note',
      T('最長ラリー {0}回', Play.tal.rally) +
        (top[i] ? '　' + T('チームで一番決めた選手 {0}番（{1}点）', NUM[i], top[i]) : '')
    );
  }

  // 「選手と着せ替え」のボタン
  const bag = () => {
    $('#dress').innerHTML = `<span>${T('選手と着せ替え')}</span>${Play.coin(W.coins)}`;
    $('#dress').classList.toggle('can', W.can());
  };

  // 画面を出す：title / drill / shop / pause / break / result / done

  function show(mode) {
    flow.open = true;
    Play.age = 0;
    box.hidden = false;
    box.dataset.mode = mode;
    document.body.classList.add('menu');
    const [a, b] = Play.sets.at(-1) || [0, 0],
      w = Play.won[0] > Play.won[1],
      many = rule().need > 1;
    text(
      '#mh',
      {
        title: T('せぱたくろう'),
        drill: T('練習'),
        shop: T('選手と着せ替え'),
        done: Play.D?.id === 'tut' ? T('ぜんぶできた！') : Play.D ? T('{0}　達成！', Play.nm(Play.D.k)) : '',
        pause: T('一時停止'),
        break: T('第{0}セット', Play.sets.length),
        result: T(w ? '勝ち' : '負け'),
      }[mode]
    );
    text(
      '#ms',
      {
        title: T('吉祥寺駅で帰宅する男にだけはなるな!'),
        drill: '',
        shop: '',
        done: Play.D
          ? Play.D.id === 'tut'
            ? T('次は試合か、苦手な練習へ')
            : Play.D.n > 3
              ? T('3本連続で成功。{0}本目で達成しました', Play.D.n)
              : T('最初から3本連続で成功しました')
          : '',
        pause: Play.D ? T('{0}の練習', Play.nm(Play.D.k)) : '',
        break: T(a > b ? 'このセットを取りました' : 'このセットを落としました'),
        result: many ? T('セットカウント {0} – {1}', Play.won[0], Play.won[1]) : '',
      }[mode]
    );
    const big = mode === 'break' || mode === 'result';
    $('#sets').hidden = !big;
    $('#sets').innerHTML = (mode === 'break' ? [[a, b]] : Play.sets)
      .map(
        ([x, y], i) =>
          `<li class="${x > y ? 'w' : ''}">${mode === 'result' && many ? `<span>${T('第{0}セット', i + 1)}</span>` : ''}<b>${x}</b><i>–</i><b>${y}</b></li>`
      )
      .join('');
    $('#tally').hidden = !big;
    if (big) tally();
    else text('#note', '');
    const shop = mode === 'shop';
    for (const q of ['#slot', '#wear', '#purse']) $(q).hidden = !shop;
    $('#spot').hidden = $('#card').hidden = $('#reel').hidden = true;
    $('#gain').hidden = mode !== 'result' || !Play.gain;
    $('#gain').innerHTML = `<b>${Play.coin('+' + Play.gain)}</b><span>${T('いま{0}コイン', W.coins)}</span>`;
    $('#dress').hidden = mode !== 'title' && mode !== 'result';
    bag();
    $('#opt').hidden = big || shop || mode === 'done';
    $('#drills').hidden = mode !== 'drill';
    $('#prac').hidden = mode !== 'title';
    go.hidden = mode === 'drill';
    tip.hidden = true;
    $('#len').hidden = mode !== 'title';
    $('#help').hidden = big || shop || mode === 'drill' || mode === 'done';
    pick();
    go.textContent = flow.ready
      ? {
          title: T('試合開始'),
          pause: T('つづける'),
          break: T('第{0}セットへ', Play.sets.length + 1),
          result: T('もう一度'),
          done: T(Play.D?.id === 'tut' ? '試合開始' : 'もう一度'),
        }[mode]
      : T('準備中…');
    go.disabled = !flow.ready;
    if (shop) Play.shelf();
    alt.hidden = mode === 'title';
    alt.textContent = T(
      mode === 'break'
        ? '試合をやめる'
        : mode === 'drill' || shop
          ? 'もどる'
          : Play.D && (mode === 'pause' || mode === 'done')
            ? '練習を選ぶ'
            : 'タイトルへ'
    );
    $('#again').textContent = T(
      !Play.D
        ? '最初からやり直す'
        : Play.D.id === 'tut'
          ? Play.D.step < Play.TUT.length - 1
            ? 'つぎの操作へ'
            : '終わりにする'
          : '数え直す'
    );
    $('#again').hidden = mode !== 'pause';
    box.scrollTop = 0;
    (soft || go.hidden || shop ? box : go).focus({ preventScroll: true });
    Play.hook.quiet(mode === 'drill' || shop ? 'title' : mode);
  }

  function hide() {
    flow.open = flow.paused = false;
    tip.hidden = !Play.D;
    box.hidden = true;
    document.body.classList.remove('menu');
    go.blur();
    Play.hook.quiet('');
  }

  function banner(t, s = '', d = 1.7) {
    ban.innerHTML = '<b></b><span></span>';
    ban.firstChild.textContent = t;
    ban.lastChild.textContent = s;
    ban.classList.add('on');
    Play.banT = d;
  }

  function pick() {
    for (const [id, v] of [
      ['#lv', Play.hook.level()],
      ['#ln', flow.len],
    ])
      document.querySelectorAll(id + ' button').forEach((b, i) => b.setAttribute('aria-pressed', i === v));
    $('#lnote').textContent = T(rule().name);
  }

  flow.press = () => {
    if (flow.open && flow.ready && Play.age > 0.45 && !go.hidden && !flow.shop()) go.click();
  };
  go.addEventListener('click', () => {
    const k = box.dataset.mode;
    if (!flow.ready) return;
    if (k === 'shop') {
      if (W.buy(Play.slot, W.now(Play.slot).id)) {
        Play.hook.got();
        Play.shelf();
      }
    } else if (k === 'title' || k === 'result') flow.start();
    else if (k === 'done') Play.D.id === 'tut' ? flow.start() : Play.drill(Play.D.id);
    else if (k === 'pause') hide();
    else {
      hide();
      Play.said = '';
      Play.hook.next(Play.sets.length % 2);
      banner(
        Play.head(),
        Play.won[0] === Play.won[1]
          ? T('これを取ったほうが勝ち')
          : T('セットカウント {0} – {1}', Play.won[0], Play.won[1]),
        2
      );
    }
  });
  alt.addEventListener('click', () => {
    Play.D ? Play.pickDrill() : flow.title();
  });
  $('#again').addEventListener('click', () => {
    if (!Play.D) flow.start();
    else if (Play.D.id === 'tut') Play.nextStep();
    else Play.drill(Play.D.id);
  });
  $('#pause').addEventListener('click', e => {
    e.currentTarget.blur();
    flow.pause();
  });
  $('#lv').addEventListener('click', e => {
    const i = [...e.currentTarget.children].indexOf(e.target);
    if (i >= 0) {
      Play.hook.level(i);
      pick();
    }
  });
  $('#ln').addEventListener('click', e => {
    const i = [...e.currentTarget.children].indexOf(e.target);
    if (i >= 0) {
      flow.len = i;
      pick();
      Play.hook.keep();
    }
  });
  flow.boot = () => {
    flow.ready = true;
    go.disabled = false;
    go.textContent = T('試合開始');
    bag();
    if (document.activeElement === document.body) (soft ? box : go).focus({ preventScroll: true });
  };
  flow.huddle = () => box.dataset.mode === 'result' && flow.open;

  Object.assign(Play, { show, hide, banner, pick });
})();
