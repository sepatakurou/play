// 試合中の表示：ゲージ、ねらいの輪、落ちる場所、ボタンの名前
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const S = self.Takraw;
  const flow = self.TakrawFlow;
  const { HZ } = self.Takraw;
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { land, land2, who, aimR, aimD, cam } = Game; // screen/game/stage.js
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
    // 当たった直後の、離すのを待っているあいだ
    const L = Game.m.lateHit;
    if (L) {
      const t = (Game.m.k - L.k) / HZ;
      return { p: L.g.hit + t / S.HIT.bar, z: L.g, held: true, who: L.p, aim: Game.m.lateSpot(L, t) };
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
      under = st.cam !== 'back' || (mine && Game.m.touch.n === 2) || !!(sh && sh.who),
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

    // トスのボタンを押しているあいだは、赤いボタンが「速攻」になる
    const tossing = mine && Game.m.touch.n === 1 && !!Game.m.arm && Game.m.arm.key === 'J' && Game.m.arm.held;

    // いま使うボタンだけを明るくする。練習の「いま！」では、ふちも光らせる
    if (coarse.matches) {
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
    if (!teach && /^(いま|球を|おそい|ブロック|フェイントサーブ)/.test(t)) t = '';
    cue.style.opacity = t ? 1 : 0;
    if (t) {
      // t は日本語のまま判定に使い、出すときだけ訳す
      cue.textContent = T(t);
      const [x, y] = scr({ x: u.p.x, y: under ? 0 : 2.05, z: u.p.z });
      const hw = cue.offsetWidth / 2 + 8;
      cue.style.left = Game.ox + Math.max(hw, Math.min(Game.W - hw, x - sx)) + 'px';
      // 練習の説明文に隠れないように
      cue.style.top = under
        ? Math.min(y + 44 + cue.offsetHeight, Game.H - 8) + 'px'
        : Math.max(y, tipE.hidden ? 0 : tipE.offsetTop + tipE.offsetHeight + 40) + 'px';
    }
    const lab =
      Game.m.phase !== 'rally'
        ? ['サーブ', 'レシーブ']
        : Game.m.touch.side === 1
          ? ['ブロック', 'レシーブ']
          : [
              tossing ? '速攻' : 'スパイク',
              Game.m.touch.n === 1 ? 'トス' : Game.m.touch.n > 1 ? '返球' : 'レシーブ',
            ];
    lab.push(mine && Game.m.touch.n < 2 ? '自分へ' : 'フェイント');
    for (let i = 0; i < 3; i++) {
      const l = T(lab[i]);
      if (pads[i].textContent !== l) pads[i].textContent = l;
    }
    const Z = sh ? sh.z : tq !== null ? Q : null,
      p = sh
        ? sh.p
        : tq !== null
          ? Math.min(1, tq)
          : mine && Game.m.arm && Game.m.arm.key !== 'K' && !Game.m.arm.q && Game.m.touch.n === 1
            ? Game.m.high()
            : null,
      zb = gauge.lastElementChild;
    zb.style.display = Z ? 'block' : 'none';
    if (Z) {
      zb.style.left = 3 + Z.lo * 154 + 'px';
      zb.style.width = (Z.hi - Z.lo) * 154 + 'px';
      // 白い線＝足が球に当たる瞬間
      zb.style.setProperty('--hit', Z.hit ? ((Z.hit - Z.lo) / (Z.hi - Z.lo)) * 100 + '%' : '-9px');
    }
    aimR.visible = aimD.visible = !!sh;
    if (sh) {
      for (const g of [aimR, aimD]) g.position.set(sh.aim.x, 0.008, sh.aim.z);
      aimR.material.color.set(sh.aim.out ? 0xe2512a : sh.p < sh.z.lo ? 0xffffff : 0x5dffa8);
    }
    gauge.style.opacity = p === null ? 0 : 1;
    if (p !== null) {
      gauge.firstElementChild.style.width = p * 100 + '%';
      gauge.firstElementChild.style.background =
        !Z || p < Z.lo ? '#f6c12f' : p > Z.hi ? '#e2512a' : '#2fbf71';
      const w = (sh && sh.who) || u,
        [x, y] = scr({ x: w.p.x, y: under ? 0 : 2.05, z: w.p.z });
      gauge.style.left = Game.ox + Math.max(88, Math.min(Game.W - 88, x - sx)) + 'px';
      gauge.style.top = under
        ? Math.min(y + 18, Game.H - 66) + 'px'
        : Math.max(y, tipE.hidden ? 0 : tipE.offsetTop + tipE.offsetHeight + 40) + 5 + 'px';
    }
    const L = Game.m.phase === 'rally' && Game.m.land;
    land.visible = land2.visible = !!L;
    // 自分のレシーブでは、受ける選手の足もとへ輪が閉じていき、押してよいあいだは緑になる
    if (L) {
      land.position.set(L.x, 0.006, L.z);
      land2.position.set(L.x, 0.006, L.z);
      const left = Math.max(0, (Game.m.path ? L.n - (Game.m.k - (Game.m.landK || Game.m.k)) : 0) / HZ);
      const q = st.demo ? null : Game.m.recvT(),
        w = q === null ? null : Game.m.recvWin();
      if (w) land2.position.copy(who.position);
      land2.scale.setScalar(w ? 1.24 + Math.max(0, q - w.at) * 4 : 0.62 + left * 1.1);
      const on = !!w && q <= w.hi && q >= w.lo;
      if (on !== !!land2.userData.on) {
        land2.userData.on = on;
        for (const o of [land2, who]) o.material.color.set(on ? 0x35f08a : 0xf6c12f);
      }
    }
  }

  Object.assign(Game, { hud });
})();
