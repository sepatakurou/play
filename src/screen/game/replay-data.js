// 直前の一打の記録と、すき間のグラフ。試合の出来事を文字にするのもここ
(() => {
  'use strict';
  const { HZ } = self.Takraw;
  const F = self.Takraw.FRAME;
  const $ = q => document.querySelector(q);
  const S = self.Takraw;
  const { T } = self;
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { pip, chart, scrub, net } = Game; // screen/game/stage.js
  const { st, paint, say } = Game; // screen/game/state.js
  const { snd } = Game; // screen/game/sound-switch.js

  // ---- 直前の一打の記録 ----
  const PRE = Math.round(0.36 * HZ);
  const preOf = e => (e.type === 'serve' ? Math.round(0.76 * HZ) : PRE);
  const postOf = e =>
    e.land
      ? e.land +
        Math.round(
          (e.type === 'fall' ? 0.95 : e.type === 'slide' ? 0.5 : e.type === 'roll' ? 0.62 : 0.36) * HZ
        )
      : Math.round((e.type === 'serve' ? 0.75 : 0.3) * HZ);
  const RANK = {
    roll: 3,
    slide: 3,
    scis: 3,
    fall: 3,
    block: 2,
    serve: 2,
    head: 1,
    inside: 1,
    instep: 1,
    thigh: 1,
  };

  function capture(ev) {
    const pre = preOf(ev),
      N = pre + postOf(ev) + 1,
      a = new Float32Array(N * F),
      b = new Float32Array(N * 7);
    for (let i = 0; i < N; i++) {
      const k = Math.max(0, ev.k - pre + i) % S.RING;
      a.set(ev.p.ring.subarray(k * F, k * F + F), i * F);
      b.set(Game.m.bring.subarray(k * 7, k * 7 + 7), i * 7);
    }
    const g = new Float32Array(N),
      v = (n, i) => {
        const q = i * F + S.IDX[n];
        return { x: a[q], y: a[q + 1], z: a[q + 2] };
      },
      c = ev.foot ? 'R' : 'L';
    for (let i = 0; i < N; i++) {
      const B = { x: b[i * 7], y: b[i * 7 + 1], z: b[i * 7 + 2] };
      g[i] =
        100 *
        (ev.type === 'head'
          ? S.headGap(v('hea', i), B)
          : ev.type === 'thigh'
            ? S.thighGap(v('hip' + c, i), v('kne' + c, i), B)
            : S.footGap(v('ank' + c, i), v('a' + c, i), v('u' + c, i), B));
    }
    Game.replay = { a, b, g, ev, N, pre, man: Game.m.six.indexOf(ev.p) };
    Game.rt = 0;
    Game.hand = 0;
    Game.shown = 0;
    $('#gap').textContent = Math.max(0, ev.gap * 100).toFixed(1) + ' cm';
    $('#high').textContent = ev.y.toFixed(2) + ' m';
    $('#speedo').textContent = Math.round(ev.speed * 3.6) + ' km/h';
    naming();
    drawChart();
  }

  function naming() {
    const e = Game.replay && Game.replay.ev;
    if (e)
      $('#pipt').textContent =
        pip.clientWidth >= 200
          ? T(e.side > 0 ? '相手' : '自分') + '・' + T(e.name)
          : self.TakrawLang.now === 'ja'
            ? e.name.replace(/(グ|み)シザース/, '$1').replace('トサーブ', 'ト')
            : T(e.name)
                .replace(/^(Falling|Standing) s/, 'S')
                .replace(/ \(.+\)$/, '');
  }

  function onEvent(e) {
    const les = flow.event(e, Game.m);
    snd.event(e, Game.m, st.demo);
    Game.judged(e);
    Game.watch(e);
    if (e.t === 'hit') {
      // 自分の強打がきれいに当たったときだけ、スマホ本体をブルッとふるわせる（ミリ秒。ぴったりなら長め）
      // iPhone のブラウザには本体をふるわせるしくみがないので、そこでは何も起きない
      if (S.SPK[e.type] && !e.feint && e.side < 0 && e.fit && !st.demo)
        navigator.vibrate?.(e.fit > 1 ? 70 : 40);
      if (S.SPK[e.type] && !e.feint && !Game.still.matches) {
        Game.kick = Math.min(1, e.speed / 20);
        if (e.side < 0 && e.fit && !st.demo) {
          Game.kick = e.fit > 1 ? 1.9 : 1.2;
          Game.bite = e.fit > 1 ? 0.085 : 0.05;
        }
      }
      // カメラ「迫力」では、自分のサーブとブロックでも寄る
      else if (e.type === 'serve' && e.side < 0 && !e.dink && Game.big) Game.kick = 0.9;
      if (
        Game.lab &&
        !Game.m.mini &&
        !Game.pend &&
        (!Game.replay || RANK[e.type] >= RANK[Game.replay.ev.type] || Game.shown > 5)
      )
        Game.pend = e;
    } else if (e.t === 'block' && Game.big) Game.kick = 1.3;
    else if (e.t === 'net') net.hit(e.p, e.v);
    else if ((les || e.t === 'rep') && e.t !== 'got') {
      if (les) say(les, 1.4);
      if (e.done) Game.cheer = 1;
      paint();
    }
    // 試合では、点が入った理由とどちらの得点かだけを短く出す。「決まった！」のような声かけは出さない
    else if (e.t === 'point') {
      paint();
      Game.cheer = 1;
      const c = e.cause
        ? { low: '早くてネット', over: 'おそくてアウト', side: '端をねらいすぎてアウト' }[e.cause]
        : {
            out: 'アウト',
            net: 'ネット',
            under: 'ネットの下を通過',
            four: '4回目が体に当たった',
            touch: 'ワンタッチ',
          }[e.why];
      if (!st.demo && !e.over) {
        const w = T(e.w ? '相手の得点' : 'あなたの得点');
        say(c && !(e.feint && !e.cause) ? T('{0}。{1}', T(c), w) : w, 1.4);
      }
    } else if (e.t === 'hold') paint();
    // ミニゲーム：数を増やす。10回ごとに客席がわく
    else if (e.t === 'got') {
      paint();
      if (e.n % 10 === 0) {
        Game.cheer = 1;
        snd.play('clap', 0.45);
      }
    }

    // 練習では、触れたかどうかも伝える
    else if (flow.board() && !st.demo) {
      if (e.t === 'block')
        say(
          T(e.kind === 'foot' ? '足ブロック！' : '背中ブロック！') +
            (e.side < 0 && Game.m.next && Game.m.next.side === 0 ? T(' あと{0}回', 2) : '')
        );
      else if (e.t === 'body' && e.n < 4)
        say(
          e.side > 0
            ? T('相手の体に当たった！')
            : T('体に当たった！') + (e.n < 3 ? T(' あと{0}回', 3 - e.n) : '')
        );
      else if (e.t === 'netin') say(T('ネットイン！'));
      else if (e.t === 'miss' && e.side < 0) say(T('空振り'));
      else if (e.t === 'timing' && !(e.recv && Game.m.drill !== 'dig'))
        say(T({ good: 'ぴったり！', early: '早い！', late: '少しおそい', none: 'おそい！' }[e.res]), 0.9);
    }
  }

  function drawChart() {
    const w = chart.clientWidth,
      h = chart.clientHeight;
    if (!w || !Game.replay) return;
    const N = Game.replay.N,
      mx = 60,
      X = i => 4 + (i / (N - 1)) * (w - 8),
      Y = g => h - 6 - (Math.max(0, Math.min(mx, g)) / mx) * (h - 28);
    let d = '';
    for (let i = 0; i < N; i++) d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(Game.replay.g[i]).toFixed(1);
    const gx = X(Game.replay.pre),
      ld = Game.replay.ev.land;
    chart.innerHTML = `<line x1="0" x2="${w}" y1="${Y(0)}" y2="${Y(0)}" stroke="#cfc7b4"/><path d="${d}" fill="none" stroke="#17231f" stroke-width="2.5" stroke-linejoin="round"/><line x1="${gx}" x2="${gx}" y1="20" y2="${Y(0)}" stroke="#c9431f" stroke-width="1.5" stroke-dasharray="3 3"/><circle cx="${gx}" cy="${Y(Game.replay.ev.gap * 100)}" r="5.5" fill="#c9431f" stroke="#fbf8f0" stroke-width="2"/><text x="2" y="13">${T('隙間')}</text>${ld ? `<line x1="${X(Game.replay.pre + ld)}" x2="${X(Game.replay.pre + ld)}" y1="20" y2="${Y(0)}" stroke="#14514a" stroke-width="1.5" stroke-dasharray="3 3"/><text x="${Math.max(X(Game.replay.pre + ld), gx + 31)}" y="13" text-anchor="middle" style="fill:#14514a;font-weight:700">${T('着地')}</text>` : ''}<text x="${gx}" y="13" text-anchor="middle" style="fill:#c9431f;font-weight:700">${T('接触')}</text><line id="ph" y1="20" y2="${h}" stroke="#17231f" stroke-width="1.5"/>`;
  }

  const roC = new ResizeObserver(drawChart);
  roC.observe(chart);
  scrub.addEventListener('input', () => {
    Game.hand = 5;
    Game.rt = (scrub.value / 1000) * (Game.replay.N - 1);
  });

  Object.assign(Game, { PRE, postOf, capture, naming, onEvent, drawChart });
})();
