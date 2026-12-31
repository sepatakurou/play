// 試合中の表示：トスの高さ、ねらいの輪、落ちる場所、ボタンの名前
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const S = self.Takraw;
  const flow = self.TakrawFlow;
  const { HZ } = self.Takraw;
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { land, land2, who, aimR, cam } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { A } = Game; // screen/game/draw-parts.js

  // いま打とうとしているサーブかアタック：ゲージの位置、ちょうどいい範囲、ねらいの位置

  function shotNow() {
    if (st.demo) return null;
    if (Game.m.phase === 'throw' && Game.m.sv.live) {
      const v = Game.m.serveNow();
      return {
        p: v.p,
        z: v.z,
        held: v.held,
        aim: v.feint ? Game.m.dinkSpot(v) : Game.m.aimSpot(v, S.SZONE, true),
      };
    }
    const N = Game.m.next,
      a = Game.m.arm,
      A = N && N.p.act,
      c = N && N.c;
    if (
      Game.m.phase !== 'rally' ||
      Game.m.touch.side !== 0 ||
      !N ||
      N.side !== 0 ||
      !a ||
      a.key !== 'K' ||
      a.f ||
      !c ||
      !(S.SPK[c.type] || c.type === 'head') ||
      (A && (A.feint || A.done))
    )
      return null;
    const g = Game.m.quickGauge() || Game.m.ballGauge();
    return g && { p: a.p, z: g, held: a.held, aim: Game.m.aimSpot(a, Game.m.zone()) };
  }

  const pads = [$('#btns [data-k=K]'), $('#btns [data-k=J]'), $('#btns [data-k=L]')];
  const cue = $('#cue');
  const gauge = $('#gauge');
  const tipE = $('#tip');
  const coarse = matchMedia('(pointer:coarse),(max-width:600px)');
  const scr = p => {
    A.set(p.x, p.y, p.z).project(cam);
    return [((A.x + 1) / 2) * Game.W, ((1 - A.y) / 2) * Game.H];
  };

  function hud() {
    // サーブでは、ねらいの輪を隠さないように表示を横へずらす
    const sh = shotNow(),
      R = Game.m.phase === 'rally',
      mine = R && Game.m.touch.side === 0 && Game.m.next && Game.m.next.side === 0,
      // 頭の上に出すと打つ動きが隠れるので、アタックと、中継・コート際の画角では、足もとの下に出す
      under =
        !Game.behind() ||
        Game.m.mini === 'ground' ||
        (mine && Game.m.touch.n === 2) ||
        // 大きく寄るカメラのサーブでは、頭の上だと画面のボタンに重なる
        (Game.big && Game.m.server === 0 && (Game.m.phase === 'hold' || Game.m.phase === 'throw')),
      srv = Game.m.phase === 'throw' && Game.m.sv.live ? Game.m.sv : null,
      sx = srv && !under ? Math.min(150, Game.W * 0.28) : 0;
    const u = Game.m.user,
      C = Game.m.next?.c;
    who.visible = !st.demo;
    who.position.set(u.p.x, 0.006, u.p.z);
    const teach = !!flow.board(),
      Q = Game.m.qt,
      tq = !st.demo && R && Q && !Q.res && !Q.done && Game.m.touch.n === 0 ? Game.m.timing() : null;
    let t = '';
    if (!st.demo) {
      if (Game.m.phase === 'hold' && Game.m.server === 0)
        t = Game.m.feed
          ? ''
          : { K: 'K 長押しでサーブ', L: 'L 長押しで打つ' }[flow.only()] || 'K 長押しでサーブ／L フェイント';
      else if (Q && R && Game.m.touch.n === 0)
        t = tq === null ? '' : tq < Q.lo ? 'フェイントサーブ！' : tq <= Q.hi ? 'いま J！' : 'おそい！';
      else if (
        mine &&
        !Game.m.arm &&
        !u.act &&
        !(Game.m.feed && Game.m.touch.n === 1 && Game.m.drill === 'block')
      )
        t =
          Game.m.touch.n === 0
            ? Game.m.leave
              ? 'アウト！見送ろう'
              : teach && Game.m.recvT() !== null && Game.m.recvT() <= Game.m.recvWin().hi
                ? Game.m.recvT() >= Game.m.recvWin().lo
                  ? 'いま J！'
                  : 'おそい！'
                : 'J レシーブ／L 自分へ'
            : Game.m.touch.n === 1
              ? 'J トス／L 自分へ（長押しで高く）'
              : Game.m.mayPick()
                ? 'J ロール／K シザース'
                : C && S.SPK[C.type]
                  ? flow.want()
                    ? 'L フェイント'
                    : C.type === 'roll' || C.type === 'slide'
                      ? 'K 長押しでロール'
                      : 'K 長押しでシザース'
                  : Game.m.lob === 'low'
                    ? '低いトス／J 返球'
                    : 'J 返球';
      else if (mine && Game.m.arm && Game.m.arm.key !== 'K' && Game.m.touch.n === 1)
        t = Game.m.arm.q
          ? '速攻'
          : (Game.m.arm.key === 'L' ? '自分へトス ' : 'トス ') +
            (Game.m.high() < 0.3 ? '低め' : Game.m.high() < 0.65 ? 'ふつう' : '高め');
      else if (
        mine &&
        u.act &&
        u.act.K &&
        !u.act.done &&
        !u.act.feint &&
        Game.m.wall(-1) &&
        Game.m.k <= u.act.kc - 0.06 * HZ
      )
        t = 'ブロックだ！ L フェイント';
      else if (
        R &&
        Game.m.blk &&
        u === Game.m.blk.p &&
        !u.act &&
        Game.m.lob !== 'low' &&
        Game.m.touch.side === 1 &&
        Game.m.touch.n === 2
      ) {
        const a = Game.m.next?.p.act;
        t = a && a.K && a.kc - Game.m.k < 0.44 * HZ && a.kc > Game.m.k - 8 ? 'いま K！' : 'ブロック準備';
      }
      if (sh && !t && sh.held) t = sh.p < sh.z.lo ? '球を見て…' : sh.p <= sh.z.hi ? 'いま離す！' : 'おそい！';
    }

    if (Game.m.mini) t = Game.m.beat() ? (Game.m.next.leg ? 'J 蹴る' : 'J レシーブ') : '';

    // トスのボタンを押しているあいだは、赤いボタンが「速攻」になる
    const tossing = mine && Game.m.touch.n === 1 && !!Game.m.arm && Game.m.arm.key === 'J' && Game.m.arm.held;

    // いま使うボタンだけを明るくする。練習の「いま！」では、ふちも光らせる
    if (Game.slide) t = st.demo ? '' : Game.guide();
    else if (coarse.matches) {
      const on = st.demo
          ? ''
          : srv && srv.held
            ? srv.key
            : Game.m.arm && Game.m.arm.held
              ? tossing
                ? 'JK'
                : Game.m.arm.key
              : t === 'ブロック準備'
                ? 'K'
                : t === 'フェイントサーブ！'
                  ? 'J'
                  : (t.match(/[JKL](?= |！)/g) || []).join(''),
        hot = teach && /^いま/.test(t);
      for (let i = 0; i < 3; i++) {
        const k = 'KJL'[i],
          c = !on.includes(k) ? '' : hot ? 'now' : 'on';
        if (pads[i].className !== c) pads[i].className = c;
      }
      t = t
        .replace(/^[JKL] /, '')
        .replace(/／[JL] /, '／')
        .replace('L フ', 'フ')
        .replace(/いま [JK]！/, 'いまだ！');
    }
    // 試合では、タイミングの声かけは出さない（ゲージの色で分かる）
    if (!Game.slide && !teach && /^(いま|球を|おそい|ブロック|フェイントサーブ)/.test(t)) t = '';
    cue.style.opacity = t ? 1 : 0;
    if (t) {
      // t は日本語のまま判定に使い、出すときだけ訳す
      cue.textContent = T(t);
      const [x, y] = scr({ x: u.p.x, y: under ? 0 : 2.05, z: u.p.z });
      const hw = cue.offsetWidth / 2 + 8;
      const pip = under ? null : document.querySelector('#pip').getBoundingClientRect(),
        // すみの小窓には重ねない
        right = pip && pip.width && y - cue.offsetHeight < pip.bottom ? pip.left - Game.ox - 6 : Game.W;
      // 足もとの下に入りきらないとき（横長の画面で大きく寄ったとき）は、円に重ならないように右どなりへ
      const beside = Game.big && under && y + 44 + cue.offsetHeight > Game.H - 8,
        e = cam.matrixWorld.elements, // 画面の右の向き
        at = beside ? scr({ x: u.p.x + e[0] * 0.78, y: 0, z: u.p.z + e[2] * 0.78 })[0] + hw : x - sx;
      cue.style.left = Game.ox + Math.max(hw, Math.min(right - hw, at)) + 'px';
      // 練習の説明文に隠れないように
      cue.style.top = beside
        ? Math.min(y + cue.offsetHeight / 2, Game.H - 8) + 'px'
        : under
          ? Math.min(y + 44 + cue.offsetHeight, Game.H - 8) + 'px'
          : Math.max(y, tipE.hidden ? 0 : tipE.offsetTop + tipE.offsetHeight + 40) + 'px';
    }
    const lab =
      Game.m.phase !== 'rally'
        ? ['サーブ', 'レシーブ']
        : Game.m.touch.side === 1
          ? ['ブロック', 'レシーブ']
          : [
              tossing ? '速攻' : Game.m.mayPick() ? 'シザース' : 'スパイク',
              Game.m.touch.n === 1
                ? 'トス'
                : Game.m.touch.n > 1
                  ? Game.m.mayPick()
                    ? 'ロール'
                    : '返球'
                  : 'レシーブ',
            ];
    lab.push(mine && Game.m.touch.n < 2 ? '自分へ' : 'フェイント');
    if (Game.m.mini) lab[1] = Game.m.next?.leg ? '蹴る' : 'レシーブ';
    for (let i = 0; i < 3; i++) {
      const l = T(lab[i]);
      if (pads[i].textContent !== l) pads[i].textContent = l;
    }
    aimR.visible = !!sh;
    if (sh) {
      aimR.position.set(sh.aim.x, 0.008, sh.aim.z);
      aimR.material.color.set(sh.aim.out ? 0xe2512a : 0xffffff);
    }
    // ボタン操作で、トスのボタンを押しているあいだだけ、高さを細い帯で見せる。打つタイミングは円が教える（screen/game/ring.js）
    const p =
      mine && Game.m.arm && Game.m.arm.key !== 'K' && !Game.m.arm.q && Game.m.touch.n === 1
        ? Game.m.high()
        : null;
    const bar = p !== null && !Game.slide;
    gauge.style.opacity = bar ? 1 : 0;
    if (bar) {
      gauge.firstElementChild.style.width = p * 100 + '%';
      const [x, y] = scr({ x: u.p.x, y: under ? 0 : 2.05, z: u.p.z });
      gauge.style.left = Game.ox + Math.max(88, Math.min(Game.W - 88, x - sx)) + 'px';
      gauge.style.top = under
        ? Math.min(y + 18, Game.H - 66) + 'px'
        : Math.max(y, tipE.hidden ? 0 : tipE.offsetTop + tipE.offsetHeight + 40) + 5 + 'px';
    }
    const L = Game.m.phase === 'rally' && !Game.reel && Game.m.land;
    land.visible = land2.visible = !!L;
    if (L) {
      // 自分で走る遊び方では、立つ所の円。届く所に入ると緑になる
      const W = !st.demo && !Game.m.leave && Game.m.onFoot(Game.m.next) && Game.m.meet();
      land.position.set(L.x, 0.006, L.z);
      land2.position.set(W ? W.x : L.x, 0.006, W ? W.z : L.z);
      const left = Math.max(0, (Game.m.path ? L.n - (Game.m.k - (Game.m.landK || Game.m.k)) : 0) / HZ);
      // 自分のレシーブは、タイミングの円（screen/game/ring.js）が教える
      land2.visible = !!W || st.demo || Game.m.recvT() === null;
      land2.scale.setScalar(W ? 1.7 : 0.62 + left * 1.1);
      const on = !!W && Game.m.inReach();
      if (on !== !!land2.userData.on) {
        land2.userData.on = on;
        for (const o of [land2, who]) o.material.color.set(on ? 0x35f08a : 0xf6c12f);
      }
    }
    Game.footRing();
  }

  Object.assign(Game, { hud });
})();
