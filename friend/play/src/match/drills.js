// 練習とチュートリアル：場面、説明、できたかどうかの判定
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, soft, box, ban, tip } = Play; // match/play.js
  const { show, hide, banner } = Play; // screen/menu.js

  // 練習：sim = 計算側の場面、goal = 連続で成功したら達成、tip = [ボタン, キーボード, スライド] の説明
  const DR = {
    serve: {
      name: 'サーブ',
      sim: 'serve',
      only: 'K',
      tip: [
        '赤いボタンを押したままにすると、球を投げます。円が光ったときに離すと入ります。スティックで、ねらう場所が変わります',
        'K を押したままにすると、球を投げます。円が光ったときに離すと入ります。矢印で、ねらう場所が変わります',
        'タップで球を投げ、円が光ったら上へはじきます。左右にはじくとコース、速くはじくほど深く入ります',
      ],
    },
    dig: {
      name: 'レシーブ',
      note: 'タイミングを合わせる',
      sim: 'dig',
      tip: [
        '足もとの円が光ったら、左のボタンで受けます。早いと横へ飛び、おそいと低くそれます',
        '足もとの円が光ったら、Jで受けます。早いと横へ飛び、おそいと低くそれます',
        '円が白く光ったらタップ。早いと横へ飛び、おそいと低くそれます。ぴったりだと金色に広がります',
      ],
    },
    toss: {
      name: 'トス',
      sim: 'toss',
      tip: [
        '投げられた球を、左のボタンで味方へトス。長く押すほど高く上がります',
        '投げられた球を、J で味方へトス。長く押すほど高く上がります',
        '投げられた球を、上へスライドして味方へトス。長くスライドするほど高く上がります',
      ],
    },
    spike: {
      name: 'アタック',
      note: '3本連続で決める',
      sim: 'spike',
      tip: [
        'トスが上がったら、赤いボタンを押したままにします。足が球に当たる直前に離すと、いちばん強く打てます。当たるまで押しているとアウト',
        'トスが上がったら、K を押したままにします。足が球に当たる直前に離すと、いちばん強く打てます。当たるまで押しているとアウト',
        'トスが上がったら、足が球に当たる瞬間に、打ちたい方向へ上へはじきます。早いとネット、おそいと空振り',
      ],
    },
    quick: {
      name: '速攻',
      note: '低いトスをすぐ打つ',
      sim: 'spike',
      tip: [
        '左のボタンを押したまま、赤いボタンへ指をすべらせます。アタッカーが跳んで、円が光ったときに離します',
        'J を押したまま K を押します。アタッカーが跳んで、円が光ったときに K を離します',
        'トスのときに、上へ短くはじきます。アタッカーが低いトスへ跳ぶので、当たる瞬間に上へはじきます',
      ],
    },
    feint: {
      name: 'フェイントアタック',
      note: '強打と見せて、手前へ',
      sim: 'spike',
      tip: [
        '3本目は右のボタン。ネットの向こうへ、ふんわり落とします',
        '3本目は L。ネットの向こうへ、ふんわり落とします',
        '3本目は下へはじきます。ネットの向こうへ、ふんわり落とします',
      ],
    },
    block: {
      name: 'ブロック',
      note: '合図に合わせて跳ぶ',
      sim: 'block',
      tip: [
        '「いまだ！」が出たら、赤いボタンで跳びます',
        '「いま K！」が出たら、K で跳びます',
        '「いま！」が出たら、上へはじいて跳びます',
      ],
    },
    dink: {
      name: 'フェイントサーブ',
      note: 'ふんわり手前へ',
      sim: 'serve',
      only: 'L',
      tip: [
        'スティックを自分側へ引きながら、右のボタンを長押し。円が短く光るあいだに離します。外すとネットかアウト',
        '@ を押しながら、L を長押し。円が短く光るあいだに離します。外すとネットかアウト',
        'タップで投げ、円が短く光るあいだに下へはじきます。ゆっくりはじくほど、ネットの近くに落ちます。外すとネットかアウト',
      ],
    },
    recv: {
      name: 'フェイントサーブを受ける',
      note: 'タイミングを合わせる',
      sim: 'recv',
      tip: [
        '円が光ったら、左のボタンを押します。早くても、おそくても乱れます',
        '円が光ったら、J を押します。早くても、おそくても乱れます',
        '低くふんわり来るサーブです。円が光ったらタップ。早くても、おそくても乱れます',
      ],
    },
  };
  const nm = k => T(DR[k].name);
  const TUT = ['serve', 'dig', 'toss', 'spike', 'feint', 'block', 'recv'];
  const MENU = [
    ['tut', 'チュートリアル', '7つの操作を順番に'],
    ...['dig', 'spike', 'quick', 'feint', 'serve', 'dink', 'recv', 'block'].map(k => [
      k,
      DR[k].name,
      DR[k].note || '円が光るあいだをねらう',
    ]),
  ];

  // ---- 練習 ----
  const pickDrill = () => {
    Play.D = null;
    flow.mode = 'title';
    flow.paused = false;
    Play.wait = 0;
    ban.classList.remove('on');
    Play.hook.demo();
    show('drill');
  };
  const load = k => {
    Object.assign(Play.D, { k, n: 0, ok: 0, run: 0, own: null, end: 0, show: k === 'quick' });
    flow.mode = 'drill';
    hide();
    // チュートリアルではずっと、サーブ練習では2本成功するまで、投げはぶれない
    Play.hook.drill(DR[k].sim, Play.D.id === 'tut' ? Infinity : 2);
    tip.innerHTML = '<span></span>';
    tip.style.setProperty('--sx', $('#score').getBoundingClientRect().right + 'px');
    flow.tip();
    const t = Play.D.id === 'tut';
    banner(nm(k), t ? T('チュートリアル {0} / {1}', Play.D.step + 1, TUT.length) : T('3本連続で達成'), 1.5);
  };
  const drill = id => {
    Play.G = null;
    Play.D = { id, step: 0 };
    if (id === 'tut') Play.know();
    load(id === 'tut' ? TUT[0] : id);
  };
  // 速攻のお手本が終わって、自分の番（screen/game/coach.js）
  const turn = () => {
    Play.D.show = false;
    banner(T('あなたの番'), T('3本連続で達成'), 1.3);
  };
  const nextStep = () => {
    if (++Play.D.step < TUT.length) load(TUT[Play.D.step]);
    else {
      Play.D.step--;
      show('done');
    }
  };
  flow.tip = () => {
    if (Play.D)
      tip.firstChild.textContent = self.TakrawLang.soft(
        T(DR[Play.D.k].tip[Play.hook.ctl() ? 2 : soft ? 0 : 1]).replace('@', Play.hook.back())
      );
  };
  flow.only = () => Play.D && DR[Play.D.k].only;
  flow.want = () => Play.D && Play.D.k === 'feint';
  flow.board = () =>
    Play.D && [
      [T('成功'), Play.D.ok],
      [T('連続'), Play.D.run],
    ];
  const menu = () => {
    $('#drills').innerHTML = MENU.map(
      ([k, n, t]) =>
        `<button data-k="${k}"><b>${T(n).replace('を', '<wbr>を')}</b><span>${self.TakrawLang.soft(T(t))}</span></button>`
    ).join('');
  };
  menu();

  // 言葉を変えたとき
  flow.relang = () => {
    menu();
    if (flow.open) show(box.dataset.mode);
    else flow.tip();
  };
  $('#drills').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b && flow.ready) Play.wipe(() => drill(b.dataset.k));
  });
  $('#prac').addEventListener('click', () => {
    if (flow.ready) show('drill');
  });
  const CAUSE = {
    low: '離すのが早くてネット',
    over: '離すのがおそくてアウト',
    side: '端をねらいすぎてアウト',
  };
  // スライドでは「離す」ではなく「はじく」
  const CAUSE2 = {
    low: '早くてネット',
    over: 'おそくてアウト',
    side: '端をねらいすぎてアウト',
  };

  const say = (a, b, c) => (Play.hook.ctl() ? c : soft ? a : b);

  // 練習の1本：成功か、何が足りなかったか。返り値 [成功 true・失敗 false・数えない null, 文]

  function judge(e, m) {
    const k = Play.D.k,
      o = Play.D.own,
      won = e.t === 'point' && e.w === 0,
      bad =
        (e.t === 'point' &&
          ((Play.hook.ctl() ? CAUSE2 : CAUSE)[e.cause] ||
            { net: 'ネットにかかった', out: 'アウト', under: 'ネットの下を通過' }[e.why])) ||
        '';
    if (o && o.air) return [false, '空振り！当たる瞬間に上へはじこう'];
    if (k === 'serve') return won ? [true, '入った！'] : [false, bad || '入らなかった'];
    if (k === 'dink')
      return !won
        ? [false, bad || '入らなかった']
        : e.x < 2.2
          ? [true, 'ネットのすぐ向こう！']
          : [false, '遠い。もっと自分側へ引こう'];
    if (k === 'quick')
      return o?.quick
        ? won
          ? [true, '速攻成功！']
          : [false, { low: '早すぎた', over: 'おそすぎた' }[e.cause] || bad || 'もう1本']
        : [
            false,
            say(
              'トスの前に、赤いボタンへすべらせよう',
              'トスの前に、J を押したまま K',
              'トスで、上へ短くはじこう'
            ),
          ];
    if (k === 'spike' || k === 'feint') {
      const sp = o && o.atk;
      if (k === 'spike')
        return won
          ? sp
            ? [true, o.feint ? 'フェイントで決まった！' : '決まった！']
            : [false, say('赤いボタンで打とう', 'K で打とう', '上へはじいて打とう')]
          : [false, bad || 'もう1本'];
      return won
        ? o?.atk && o.feint
          ? [true, 'フェイント成功！']
          : [false, say('3本目は右のボタン', '3本目は L', '3本目は下へはじこう')]
        : [false, bad || 'もう1本'];
    }
    if (e.t === 'point' && e.w === 0) return [null, '相手のミス。もう1本'];
    if (k === 'block')
      return e.ok
        ? [true, 'ブロック成功！']
        : [
            false,
            m.hop ? 'おしい！タイミングがずれた' : say('合図で赤いボタン', '合図で K', '合図で上へはじこう'),
          ];
    if (k === 'toss')
      return e.ok
        ? [true, o.h < 0.3 ? '低いトス！' : o.h < 0.65 ? 'ふつうの高さのトス！' : '高いトス！']
        : [false, say('左のボタンでトス', 'J でトス', '上へスライドでトス')];
    if (k === 'dig')
      return e.ok
        ? [true, 'ナイスレシーブ！']
        : [
            false,
            { early: '早すぎた', late: '少しおそい', none: 'おそすぎた', good: 'もう1本' }[m.rq?.res] ||
              say('左のボタンで受けよう', 'J で受けよう', '光ったらタップしよう'),
          ];
    return e.ok
      ? [true, 'ぴったり！']
      : [false, { early: '早すぎた', late: '少しおそい', none: 'おそすぎた' }[m.qt?.res] || 'おそすぎた'];
  }

  function lesson(e, m) {
    if (e.t === 'hold' || Play.D.end) {
      if (e.t === 'hold') Play.D.own = Play.D.told = null;
      return '';
    }
    if (e.t === 'hit' && e.side < 0)
      Play.D.own = {
        atk: (e.kind === 'attack' || e.feint) && e.type !== 'serve' && !!e.key,
        feint: e.feint,
        quick: e.quick,
        h: e.h,
      };
    if (e.t === 'miss' && e.air) Play.D.own = { air: true };
    if (e.t === 'block' && e.side < 0 && Play.D.k === 'block' && m.phase === 'rally') {
      m.finish(true, 'block');
      return '';
    }
    if ((e.t !== 'point' && e.t !== 'rep') || Play.D.told) return '';
    Play.D.told = true;
    if (Play.D.show) {
      if (e.w === 0) turn();
      return '';
    }
    const [ok, why] = judge(e, m),
      t = T(why);
    if (ok === null) return t;
    Play.D.n++;
    if (ok) {
      Play.D.ok++;
      Play.D.run++;
    } else Play.D.run = 0;
    const tut = Play.D.id === 'tut';
    if (ok && Play.D.run >= (tut ? 1 : 3)) {
      m.stop = true;
      Play.D.end = 1;
      e.done = true;
      flow.later = [
        0.9,
        T(tut ? 'できた！' : '3本連続 成功！'),
        tut
          ? Play.D.step < TUT.length - 1
            ? T('つぎは {0}', nm(TUT[Play.D.step + 1]))
            : ''
          : T('{0}本目で達成', Play.D.n),
      ];
      Play.wait = tut ? 2.7 : 3;
    }
    return t + (ok && !tut && Play.D.run < 3 ? T(' 連続{0}本', Play.D.run) : '');
  }

  Object.assign(Play, { nm, TUT, pickDrill, drill, turn, nextStep, lesson });
})();
