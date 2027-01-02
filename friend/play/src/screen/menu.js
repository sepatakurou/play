// 画面の切りかえ：ホーム・モード選択・VS CPU 設定・はじめての人への案内・設定・一時停止・セットの合間・結果。中央の大きな文字もここ
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, NUM, soft, box, go, alt, ban, tip, rule, text, wipe } = Play; // match/play.js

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

  // コインの数と、買える物があるしるし
  const bag = () => {
    $('#purse').innerHTML = Play.coin(W.coins.toLocaleString('en'));
    $('#purse').setAttribute('aria-label', T('いま{0}コイン', W.coins));
    $('#dress').classList.toggle('can', W.can());
  };

  // はじめて「キックオフ」を押した人にだけ、先に操作をためせることを知らせる
  const KNOW = takrawKey('know');
  const first = () => {
    try {
      return !localStorage.getItem(KNOW);
    } catch (e) {
      return false;
    }
  };
  const know = () => {
    try {
      localStorage.setItem(KNOW, 1);
    } catch (e) {}
  };

  // 画面を出す：title（ホーム）/ mode（モード選択）/ cpu（VS CPU 設定）/ first（はじめての人）/ set / drill / mini / shop / pause / break / result / done / over（ミニゲームの終わり）

  function show(mode) {
    flow.open = true;
    Play.age = 0;
    box.hidden = false;
    const home = mode === 'title',
      cup = mode === 'cup' || mode === 'hub', // 大会：えらぶ画面と、表の画面（screen/cup.js）
      pre = mode === 'mode' || mode === 'cpu' || cup, // 試合の前にえらぶ画面
      C = Play.C; // いまの試合が大会の試合なら、その中身
    flow.front = home;
    box.dataset.mode = mode;
    box.classList.toggle('front', home || pre); // 見た目は style/home.css
    box.classList.toggle('win', Play.won[0] > Play.won[1] || C?.mark === 1);
    document.body.classList.add('menu');
    const [a, b] = Play.sets.at(-1) || [0, 0],
      G = Play.G,
      end = mode === 'over',
      w = Play.won[0] > Play.won[1],
      many = rule().need > 1,
      where = C && `${Play.cup.head()}　${Play.cup.foe()}`;
    text(
      '#mh',
      {
        title: T('せぱたくろう'),
        mode: T('モード選択'),
        cpu: T('VS CPU 設定'),
        cup: T('大会'),
        hub: cup && Play.cup.title(),
        first: T('はじめて遊ぶ？'),
        set: T('設定'),
        drill: T('練習'),
        mini: T('ミニゲーム'),
        over: end && Play.mini.over()[0],
        shop: T('選手と着せ替え'),
        done: Play.D?.id === 'tut' ? T('ぜんぶできた！') : Play.D ? T('{0}　達成！', Play.nm(Play.D.k)) : '',
        pause: T('一時停止'),
        break: T('第{0}セット', Play.sets.length),
        result: C?.mark ? Play.cup.rank() : T(w ? '勝ち' : '負け'),
      }[mode]
    );
    text(
      '#ms',
      {
        first: self.TakrawLang.soft(T('サーブからブロックまで、7つの操作を1つずつためせます')),
        done: Play.D
          ? Play.D.id === 'tut'
            ? T('次は試合か、苦手な練習へ')
            : Play.D.n > 3
              ? T('3本連続で成功。{0}本目で達成しました', Play.D.n)
              : T('最初から3本連続で成功しました')
          : '',
        over: end && Play.mini.over()[1],
        pause: C
          ? `${where}\n${T('やめても、この試合のはじめからつづけられます')}`
          : G
            ? Play.mini.name()
            : Play.D
              ? T('{0}の練習', Play.nm(Play.D.k))
              : '',
        break: T(a > b ? 'このセットを取りました' : 'このセットを落としました'),
        result: [C && where, many && T('セットカウント {0} – {1}', Play.won[0], Play.won[1])]
          .filter(Boolean)
          .join('\n'),
      }[mode] || ''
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
    const shop = mode === 'shop',
      set = mode === 'set';
    $('#demo').hidden = $('#mini').hidden = box.querySelector('.langs').hidden = !home;
    $('#back').hidden = !pre;
    $('#modes').hidden = mode !== 'mode';
    $('#kind').hidden = $('#place').hidden = mode !== 'cpu';
    $('#len').hidden = mode !== 'cpu' && mode !== 'cup';
    $('#cup').hidden = !cup;
    for (const q of ['#slot', '#wear']) $(q).hidden = !shop;
    $('#purse').hidden = !shop && !home && !pre;
    $('#spot').hidden = $('#card').hidden = $('#reel').hidden = true;
    const gain = end ? G.gain : mode === 'result' ? Play.gain : 0;
    $('#gain').hidden = !gain;
    $('#gain').innerHTML = `<b>${Play.coin('+' + gain)}</b><span>${T('いま{0}コイン', W.coins)}</span>`;
    $('#dress').hidden = !home && mode !== 'result';
    bag();
    Play.daily.paint(mode);
    Play.shareButton(mode);
    $('#opt').hidden = !(
      mode === 'cpu' ||
      (mode === 'cup' && !Play.cup.busy()) ||
      mode === 'drill' ||
      set ||
      (mode === 'pause' && !G)
    );
    $('#lv').parentNode.hidden = set || !!C;
    $('#drills').hidden = mode !== 'drill';
    $('#games').hidden = mode !== 'mini';
    if (mode === 'mini') Play.mini.list();
    $('#prac').hidden = $('#conf').hidden = !home;
    go.hidden = mode === 'mode' || mode === 'drill' || mode === 'mini' || set;
    tip.hidden = true;
    $('#ctl').hidden = $('#mv').hidden = mode !== 'pause' && !set;
    $('#lang').hidden = $('#bgm').hidden = !set;
    Play.addRow(set);
    Play.moveRow(set);
    Play.cheerRow(mode);
    $('#help').hidden = mode !== 'pause' && !set;
    $('#help').open = set;
    pick();
    if (cup) Play.cup.paint(mode);
    go.textContent = flow.ready
      ? {
          title: T('試合開始'),
          cpu: T('キックオフ'),
          cup: T(cup && Play.cup.busy() ? 'つづきから' : 'はじめる'),
          hub: T(cup && Play.cup.busy() ? 'キックオフ' : 'もう一度'),
          first: T('操作をためす'),
          pause: T('つづける'),
          break: T('第{0}セットへ', Play.sets.length + 1),
          result: T(C ? 'つぎへ' : 'もう一度'),
          over: T('もう一度'),
          done: T(Play.D?.id === 'tut' ? '試合開始' : 'もう一度'),
        }[mode]
      : T('準備中…');
    go.disabled = !flow.ready;
    if (shop) Play.shelf();
    alt.hidden = home || pre;
    alt.textContent = T(
      mode === 'first'
        ? 'すぐに試合'
        : mode === 'break' || (C && mode === 'pause')
          ? '試合をやめる'
          : mode === 'drill' || mode === 'mini' || shop || set
            ? 'もどる'
            : G
              ? 'ミニゲームを選ぶ'
              : Play.D && (mode === 'pause' || mode === 'done')
                ? '練習を選ぶ'
                : 'ホームへ'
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
    $('#again').hidden = mode !== 'pause' || !!C;
    box.scrollTop = 0;
    (soft || shop ? box : mode === 'mode' ? $('#modes button') : go.hidden ? box : go).focus({
      preventScroll: true,
    });
    Play.hook.quiet(
      pre || mode === 'first' || mode === 'drill' || mode === 'mini' || shop || set ? 'title' : mode
    );
  }

  function hide() {
    flow.open = flow.paused = false;
    tip.hidden = !Play.D;
    box.hidden = true;
    document.body.classList.remove('menu');
    document.body.classList.toggle('drill', !!Play.D);
    document.body.classList.toggle('mini', !!Play.G);
    document.body.classList.toggle('across', Play.G?.k === 'ground');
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
      ['#kind', 3 - Play.size],
      ['#ln', flow.len],
      ['#place', Play.hook.venue()],
      ['#mv', Play.hook.walk()],
      ['#bgm', Play.hook.music()],
    ])
      document.querySelectorAll(id + ' button').forEach((b, i) => b.setAttribute('aria-pressed', i === v));
    // 操作のえらび方：スマホはスライドかボタン、PC はマウスかキー
    box.dataset.at = box.dataset.mode === 'hub' ? Play.cup.at() : self.TakrawGame.venue; // えらんだ場所を、うしろの絵にも出す
    document.querySelectorAll('#ctl button').forEach((b, i) => {
      b.textContent = T((soft ? ['スライド', 'ボタン'] : ['マウス', 'キーボード'])[i]);
      b.setAttribute('aria-pressed', i === (Play.hook.ctl() ? 0 : 1));
    });
  }

  flow.press = () => {
    if (document.body.classList.contains('gate')) return flow.enter();
    if (document.querySelector('.pop:not([hidden])')) return;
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
    } else if (k === 'title') show('mode');
    else if (k === 'cup') Play.cup.begin();
    else if (k === 'hub') Play.cup.busy() ? wipe(Play.cup.start) : show('cup');
    else if (k === 'result' && Play.C) wipe(Play.cup.leave);
    else if (k === 'cpu' && first()) show('first');
    else if (k === 'first') wipe(() => Play.drill('tut'));
    else if (k === 'cpu' || k === 'result') wipe(() => flow.start());
    else if (k === 'over') wipe(() => Play.mini.start(Play.G.k));
    else if (k === 'done') wipe(() => (Play.D.id === 'tut' ? flow.start() : Play.drill(Play.D.id)));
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
  // 1つ前の画面。ここにない画面は、ホームか、えらぶ画面へもどる
  const BACK = { mode: 'title', cpu: 'mode', cup: 'mode', hub: 'cup', mini: 'title' };
  alt.addEventListener('click', () => {
    const k = box.dataset.mode;
    if (k === 'first') {
      know();
      return wipe(() => flow.start());
    }
    if (BACK[k]) return show(BACK[k]);
    // ロッカールームの中での切りかえは、そのまま。コートからもどるときは、帯をはさむ
    const f = () =>
      Play.C && k !== 'result'
        ? Play.cup.leave()
        : Play.G
          ? Play.mini.choose()
          : Play.D
            ? Play.pickDrill()
            : flow.title();
    flow.mode === 'title' ? f() : wipe(f);
  });
  $('#back').addEventListener('click', () => alt.click());
  addEventListener('keydown', e => {
    // Esc：えらぶ画面では1つもどる。ホームでは何もしない（一時停止からの再開などは screen/game/input.js）
    const k = box.dataset.mode;
    if (e.key !== 'Escape' || !flow.open || document.querySelector('body.gate, .pop:not([hidden])')) return;
    if (k !== 'title' && !BACK[k]) return;
    e.stopImmediatePropagation();
    if (BACK[k]) alt.click();
  });
  $('#modes [data-k="cpu"]').addEventListener('click', () => flow.ready && show('cpu'));
  $('#conf').addEventListener('click', () => flow.ready && show('set'));
  $('#ctl').addEventListener('click', e => {
    const i = [...$('#ctl .seg').children].indexOf(e.target);
    if (i >= 0) {
      Play.hook.ctl(i === 0);
      pick();
    }
  });
  for (const k of ['walk', 'music'])
    $(k === 'walk' ? '#mv' : '#bgm').addEventListener('click', e => {
      const i = [...e.currentTarget.querySelector('.seg').children].indexOf(e.target);
      if (i >= 0) {
        Play.hook[k](i);
        pick();
      }
    });
  $('#again').addEventListener('click', () => {
    if (Play.G) wipe(() => Play.mini.start(Play.G.k));
    else if (!Play.D) flow.start();
    else if (Play.D.id === 'tut') Play.nextStep();
    else Play.drill(Play.D.id);
  });
  $('#pause').addEventListener('click', e => {
    e.currentTarget.blur();
    flow.pause();
  });
  // 体験版ではまだ使えないものに、錠前の印を付ける（src/edition.js）
  for (const [q, k] of [
    ['#lv button', 'level'],
    ['#ln button', 'len'],
    ['#place button', 'venue'],
  ])
    document.querySelectorAll(q).forEach((b, i) => b.classList.toggle('lock', takrawLocked(k, i)));
  $('#lv').addEventListener('click', e => {
    const i = [...e.currentTarget.children].indexOf(e.target);
    if (takrawLocked('level', i)) Play.tease('level' + i);
    else if (i >= 0) {
      Play.hook.level(i);
      pick();
    }
  });
  $('#ln').addEventListener('click', e => {
    const i = [...e.currentTarget.children].indexOf(e.target);
    if (takrawLocked('len', i)) Play.tease('len' + i);
    else if (i >= 0) {
      flow.len = i;
      pick();
      Play.hook.keep();
    }
  });
  // レグ・ダブルス・シングルス。体験版では予告だけ（screen/tease.js）
  if (!TakrawDemo) {
    $('#kind')
      .querySelectorAll('em')
      .forEach(e => e.remove());
    $('#kind').addEventListener('click', e => {
      const i = [...$('#kind .seg').children].indexOf(e.target.closest('button'));
      if (i < 0) return;
      Play.size = 3 - i;
      pick();
      Play.hook.keep();
    });
  }
  $('#place').addEventListener('click', e => {
    const i = [...$('#place .seg').children].indexOf(e.target);
    if (takrawLocked('venue', i)) Play.tease('venue' + i);
    else if (i >= 0) {
      Play.hook.venue(i);
      pick();
    }
  });
  flow.boot = () => {
    flow.ready = true;
    go.disabled = false;
    bag();
    show('title');
  };
  flow.huddle = () => box.dataset.mode === 'result' && flow.open;

  Object.assign(Play, { bag, show, hide, banner, pick, know });
})();
