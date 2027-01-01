// カメラ：後方・中継・コート際（「迫力」は cine.js）、開始画面、着せ替え、得点のあとの寄り
(() => {
  'use strict';
  const T3 = self.THREE;
  const flow = self.TakrawFlow;
  const $ = q => document.querySelector(q);
  const Wear = self.TakrawWear;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { panel, LITE, cam } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { SPOTZ, shopC } = Game; // screen/game/dressing.js
  const { A, B, cPos, cLook } = Game; // screen/game/draw-parts.js

  // 横長の画面で、後方のカメラを置く所
  const NEAR = { x: -9.35, y: 3.25 };

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // 打つ瞬間の寄り：from = 当たる何秒前から、stay = 打ってから何秒そのままか、in・look = 近づく割合と、そちらを見る割合
  const PUNCH = { from: 0.24, stay: 0.2, in: 0.17, look: 0.42 };
  const spot = new T3.Vector3();
  let punch = 0,
    deep = 0; // 自分のチームが、どれだけうしろにいるか（m）
  Game.near = 0;
  let zoom = 0;
  let side = 0; // ホームの3人を、横へどれだけ寄せているか
  // 当たった瞬間のゆれ：full = 強さ1で画面の高さの何割ずれるか（画角がちがっても、同じ大きさに見える）、big = 「迫力」での倍率、
  // hz = ふるえの速さ、fade = おさまる速さ、zoom = いっしょに寄る画角（度）
  const SHAKE = { full: 0.015, big: 1.35, hz: 11, fade: 8.5, zoom: 1 };
  const shake = { k: 0, t: 0, s: 1 };
  // k = 強さ（1 がふつうの一打、2 がぴったりの強打）。打つ・ブロック・サーブのときに呼ぶ
  Game.jolt = k => {
    if (st.demo || still.matches || k < shake.k * Math.exp(-shake.t * SHAKE.fade)) return;
    shake.k = k;
    shake.t = 0;
    shake.s = -shake.s;
  };
  Game.glide = 0;
  const hero = new T3.Vector3();
  const D = new T3.Vector3();
  const scorer = () => {
    const l = Game.m.touch?.last;
    return l && l.side === (Game.m.won ? 1 : -1)
      ? l
      : Game.m.all.find(p => p.side === (Game.m.won ? 1 : -1) && p.act) || Game.m.all[Game.m.won ? 4 : 1];
  };

  // 選手と着せ替えの画面で、板にかくれていない所（板は、横長の画面では左、縦長の画面では下にある）
  const sheet = $('#menu .in');
  const room = () => {
    const r = sheet.getBoundingClientRect();
    return r.right < Game.W * 0.85
      ? { x: r.right, y: 0, w: Game.W - r.right, h: Game.H }
      : { x: 0, y: 0, w: Game.W, h: Math.max(120, r.top + 8) };
  };

  function camera(dt) {
    // 記録のシェアに使う写真（photo.js）は、決めた所から写す
    if (Game.snap) return Game.snap();
    // 下の案内のうしろは、床の続き（layout.js）。その上に、コートを収める
    Game.low = flow.open || Game.film ? 0 : Game.under();
    const H = Game.H - Game.low,
      b = Game.m.ball.p,
      r = LITE ? Game.pr : panel.getBoundingClientRect(),
      wide = !Game.cnr && r.width > 0 && r.width < Game.W * 0.7,
      asp = (wide ? r.left : Game.W) / H,
      far = Math.max(Game.cnr ? 1.17 : 1, 1.12 / asp) /* スマホでは少し引いて、足もとまで写す */,
      z = Math.max(-1, Math.min(1, b.z / 4));
    // カメラ「迫力」で、人が試合をしているとき（screen/game/cine.js）
    const big = (Game.big = st.cam === 'chase' && !still.matches && !st.demo && !flow.open && !Game.m.mini);
    cam.fov = 38;

    // 縦長の画面：下がりすぎると客席の裏に入るので、客席の上から球を追う
    if (st.cam === 'side' && asp < 0.9) {
      const x = Math.max(-2.6, Math.min(2.6, b.x * 0.62));
      A.set(x, 5.7, 14.4);
      B.set(x, 1.3, 0);
      cam.fov = Math.min(58, (Math.atan(0.325 / asp) * 360) / Math.PI);
    } else if (st.cam === 'side') {
      const d = 9.3 * Math.max(1, 1.42 / asp);
      A.set(b.x * 0.12, 2.5 + d * 0.1, d);
      B.set(b.x * 0.16, 1.55, 0);
    } else if (st.cam === 'chase') {
      cam.fov = Game.cineBase(A, B, dt, asp); // screen/game/cine.js
    } else if (st.cam === 'low') {
      const u = Game.m.user.p;
      A.set(-7.7, 1.15, 4.1 * Math.max(1, 0.8 / asp));
      B.set(0.2, 1.65 + Math.max(0, b.y - 2.4) * 0.16, -0.3 + z * 0.4);
      cam.fov = 44;
    } else {
      // 横長の画面では、左右が広く写るぶん近づいて、選手を大きく見せる
      const w = Math.max(0, Math.min(1, (asp - 1.25) / 0.6)),
        x = -10.4 - (far - 1) * 5.2,
        y = 3.7 + (far - 1) * 2.4;
      // だれかが深く下がったら、足もとが切れないように、いっしょに下がる
      const back = Math.min(...Game.m.team[0].map(p => p.p.x));
      deep += (Math.max(0, Math.min(1.4, -4.1 - back)) - deep) * (1 - Math.exp(-dt * 2.2));
      A.set(x + (NEAR.x - x - deep * 0.75) * w, y + (NEAR.y - y) * w, z * (0.55 + 0.35 * w));
      B.set(0.7, 1.12 - (0.27 + deep * 0.3) * w + Math.max(0, b.y - 2.6) * (0.1 + 0.12 * w), z * 0.3);
    }
    if (st.cam !== 'chase') Game.cineOff();
    let face = 0; // 点のあと、自分のチームの1人を大きく写しているか
    if (big && !Game.film) {
      cam.fov = Game.cine(A, B, dt, asp, cam.fov);
      face = Game.cineAfter(A, B, dt, asp);
      if (face) cam.fov = face;
    }
    // グラウンダー：2人を真横から写す。縦長の画面では、2人が大きく入るように、自分のほうへ寄ったななめから
    if (Game.m.mini === 'ground') {
      const v = Math.max(0, Math.min(1, (1.25 - asp) / 0.65)),
        a = 0.95 * v,
        d = 7.6 - 1.3 * v,
        h = Game.m.user.home,
        X = Math.cos(a) * d,
        Z = Math.sin(a) * d;
      // 両はしの2人が、ちょうど入る向きと広さ
      const [l, r] = [-1, 1].map(s => {
        const z = s * Math.abs(h.z) + Z;
        return Math.atan2(z, X) + (s * 0.85) / Math.hypot(X, z);
      });
      A.set(h.x - X, 1.35 + 0.65 * v, -Z);
      B.set(A.x + Math.cos((l + r) / 2) * d, 1.12 - 0.22 * v, A.z + Math.sin((l + r) / 2) * d);
      cam.fov = Math.max(24, (Math.atan(Math.tan((r - l) / 2) / asp) * 360) / Math.PI);
    }
    // 開始画面はコートのまわりをゆっくり回り、結果画面は喜ぶ（悔しがる）自分のチームを写す
    const Z = flow.shop(),
      R = !Z && Game.home() /* ロッカールームの3人 */,
      M = !Z && !R && flow.open && flow.mode === 'title',
      U = flow.huddle(),
      wd = (R || Game.W > 700) && Game.W > H;
    if (M || U) {
      const a = still.matches ? 0.5 : Game.clock * (M ? 0.05 : 0.09) + 0.5,
        c = U ? -2.6 : 0;
      A.set(c + Math.cos(a) * (M ? 9.4 : 4.6), M ? 2.3 : 1.7, Math.sin(a) * (M ? 5.7 : 4.4));
      B.set(c, M ? 1.25 : 1.05, 0);
      cam.fov = (M ? 40 : 34) * Math.max(1, Math.min(1.5, 1.05 / (Game.W / H)));
    }
    // ホーム：3人を正面から。すこしだけ左右にゆれる。横長の画面では、ホームはボタンが右、ほかの画面は板が左なので、そのぶん寄せる
    if (R) {
      const to = flow.front ? 0.25 : -0.175;
      side = Game.camInit && !still.matches ? side + (to - side) * (1 - Math.exp(-dt * 7)) : to;
      const a = still.matches ? 0 : 0.13 * Math.sin(Game.clock * 0.35),
        wide = Math.max(0, (5.4 * H) / Game.W - 2.66) * Math.max(0, side / 0.25), // PC やタブレットの横：左半分に3人が入るまで引く
        h = wd ? 2.66 + wide : Math.min(5.3, Math.max(2.5, (2.5 * H) / Game.W));
      A.set(-5 + Math.cos(a) * 5.3, 1.22, Math.sin(a) * 5.3);
      B.set(-5, wd ? 1.07 - wide / 2 : 0.95, 0); // 引いたぶんは下（床）を広く写す
      cam.fov = (Math.atan(h / 10.6) * 360) / Math.PI;
    }
    // 着せ替え：正面と背中を、順番にゆっくり見せる。板にかくれていない所のまん中に、全身が入るように写す
    const F = Z ? room() : null;
    if (Z) {
      const s = Game.shopT / 7,
        e = Math.max(0, Math.min(1, ((s % 1) - 0.64) / 0.36)),
        turn = Z === 'trail' ? 2 * Math.round(Game.shopA / 2 / Math.PI) : Math.floor(s) + e * e * (3 - 2 * e);
      Game.shopA += (Math.PI * turn - Game.shopA) * (1 - Math.exp(-dt * 5));
      const a = still.matches ? 0.2 : Game.shopA + 0.24 * Math.sin(Game.shopT * 0.8),
        one = Z === 'man' /* 選手をえらぶときは、その1人に寄る */,
        px = Math.min(F.w / (one ? 1.3 : 2.75), F.h / 2.15);
      shopC.lerp(
        D.set(one && Wear.pos ? -5.25 : one ? -4.75 : -5.2, 0.9, one ? SPOTZ[Wear.pos] : 0),
        Game.camInit ? 1 - Math.exp(-dt * 5) : 1
      );
      A.set(shopC.x + Math.cos(a) * 4.5, 1.35, shopC.z + Math.sin(a) * 4.5);
      B.copy(shopC);
      cam.fov = (Math.atan(H / px / 2 / A.distanceTo(B)) * 360) / Math.PI;
      if (Game.reel) {
        const q = (Game.reel.view = Game.frame(Game.reel, A, B, F.w, F.h));
        cam.fov = q.fov;
        F.x += q.x;
        F.y += q.y;
      }
    }
    // 得点のあとは、決めた選手へ少し寄る
    const g =
      !still.matches && !face && !M && !R && !U && !Z && !Game.m.mini && Game.m.phase === 'dead' && scorer();
    zoom = face ? 0 : zoom + ((g ? 1 : 0) - zoom) * (1 - Math.exp(-dt * (g ? 1.7 : 5)));
    if (g) {
      D.set(g.p.x, 1.05, g.p.z);
      hero.lerp(D, zoom < 0.05 ? 1 : 1 - Math.exp(-dt * 5));
    }
    if (zoom > 0.002) {
      A.lerp(hero, 0.3 * zoom);
      B.lerp(hero, 0.62 * zoom);
    }
    // 自分のサーブとアタック：当たる少し前から、打つ人へぐっと寄り、打ったらもどる
    const N = Game.m.next,
      p = Game.m.phase === 'throw' ? Game.m.srv : N && N.p,
      act = p && p.side < 0 && p.act && (p.act.K || p.act.type === 'serve') && !p.act.ready ? p.act : null;
    if (act && !act.done && (act.kc - Game.m.k) / 240 < PUNCH.from) {
      Game.near = 1;
      spot.set(act.B.x, act.B.y * 0.8, act.B.z);
    }
    if (Game.near > 0) Game.near = Math.max(0, Game.near - dt / PUNCH.stay);
    const pull = Game.near > 0 && !big && !still.matches && !st.demo && !flow.open;
    punch += ((pull ? 1 : 0) - punch) * (1 - Math.exp(-dt * (pull ? 13 : 3.6)));
    if (punch > 0.002) {
      const w = Game.behind() ? 1 : 0.7;
      A.lerp(spot, PUNCH.in * punch * w);
      B.lerp(spot, PUNCH.look * punch * w);
    }

    // 得点のリプレイ：カメラはその場で切りかわる
    const V = Game.film;
    if (V) {
      cam.fov = Game.lens(A, B);
      if (V.cut !== V.was) Game.camInit = false;
      V.was = V.cut;
    }
    Game.glide = Math.max(0, Game.glide - dt);
    const k = Game.camInit
      ? 1 -
        Math.exp(
          -dt *
            (V
              ? 12
              : Z || R
                ? 4
                : M || U
                  ? 1.6
                  : Game.glide > 0
                    ? 1.7 + (2.2 - Game.glide) * 0.6
                    : big
                      ? 4 + 5 * Game.cineAt()
                      : 4)
        )
      : 1;
    cPos.lerp(A, Math.max(k, punch * 0.35));
    cLook.lerp(B, Math.max(k, punch * 0.35));
    Game.camInit = true;
    const J = shake.k * Math.exp(-shake.t * SHAKE.fade),
      w = shake.t * SHAKE.hz * Math.PI * 2,
      j = J * (big ? SHAKE.big : 1);
    shake.t += dt;
    cam.fov -= j * SHAKE.zoom;
    cam.position.copy(cPos);
    cam.lookAt(cLook);
    // 球に当たった次の1コマがいちばん大きくずれて、すぐにおさまる
    if (J > 0.01) {
      const a = (cam.fov * Math.PI * SHAKE.full * j) / 180;
      cam.rotateX(Math.cos(w) * a);
      cam.rotateY(Math.sin(w * 0.83 + 0.6) * a * 0.7 * shake.s);
      cam.rotateZ(Math.cos(w * 0.71) * 0.006 * j * shake.s);
    }
    cam.aspect = Game.W / H;
    cam.setViewOffset(
      Game.W,
      H,
      Z
        ? Game.W / 2 - F.x - F.w / 2
        : R
          ? wd
            ? Game.W * side
            : 0
          : U
            ? wd
              ? -Game.W * 0.17
              : 0
            : wide && !V
              ? (Game.W - r.left) / 2
              : 0,
      Z
        ? H / 2 - F.y - F.h / 2
        : R || U
          ? wd
            ? 0
            : H * (R ? 0.17 : 0.2)
          : V || M || Game.cnr || wide || !r.width
            ? 0
            : -(r.bottom - 150) / 2,
      Game.W,
      Game.H
    );
  }

  Object.assign(Game, { still, camera });
})();
