// 全身を使う、喜びと悔しさ：ジャンプ・ひざをつく・片足立ちなど。描くときだけ重ね、当たりの計算には触れない
// 動きの表は mood-win.js（喜び）と mood-lose.js（悔しさ）、だれが何をするかは mood-pick.js
(() => {
  'use strict';
  const { ANK, HIPW, THIGH, SHIN, REACH, ARM, FORE } = self.Takraw; // core/constants.js
  const LifeKit = self.TakrawLife;
  const { UP, SIDE, clamp, ease, add, sub, len, mix, norm, perp, kneeOf, spin, cross, get, put } = LifeKit; // screen/body/life-math.js

  // 動きの表の1つ1つ。キーは [秒, 値…]。書いていないものは、ふつうに立った形のまま
  // T = 長さ、hop = [[とぶ秒, 高さ m]]、end = もどるのにかける秒、rest = 試合に負けたとき、そのまま止まる所の秒
  // y = 腰の高さ、x = 腰の [右へ, 前へ]、turn = 体の向き、hip・chest = 腰と胸の前かがみ、side = 右へ倒す、twist = 胸を左へひねる（角度はラジアン）
  // nod = 顔を上へ、face = 顔を左へ、f = 足首 [外, 高さ, 前]（無ければ、いま立っている所のまま）、t = つま先 [下へ, 外へ]、k = ひざの向き [外, 上, 前]
  // a = 肩から見た手首 [外, 上, 前]、e = ひじを張る向き、c = 指の曲げ、d・th = 指先と親指の向き、
  // m = 顔 [秒, 表情の名前]（FACE の表）
  // g = 床や体の上の、手の場所 [外, 高さ, 前, 強さ]、o = 頭をかかえる強さ。最後に L・R をつけると、その側だけ
  const REST = {
    y: [0.895],
    x: [0, 0],
    turn: [0],
    hip: [0.03],
    chest: [0.08],
    side: [0],
    twist: [0],
    nod: [0],
    face: [0],
    t: [0, 0.2],
    k: [0.25, 0, 1],
    a: [0.1, -0.5, 0.08],
    e: [0.35, 0, -1],
    th: [0, 0, 1],
    c: [0.4],
    o: [0],
  };
  // 表情：[口を開ける, 口のはし, 目を細める, 眉]（screen/body/face.js）
  const FACE = {
    none: [0, 0, 0, 0],
    shout: [1, 0.6, 0.5, 0.2],
    roar: [1, 0.15, 0.75, -0.8],
    cheer: [0.6, 1, 0.4, 0.3],
    grin: [0.14, 1, 0.35, 0.1],
    cry: [0.5, -0.7, 0.85, 1],
    grit: [0.2, -0.5, 0.95, -0.9],
    gasp: [0.55, -0.2, 0, 0.9],
    glum: [0, -0.8, 0.25, 0.8],
  };
  const FORMS = {};
  const addMoods = o => Object.assign(FORMS, o);

  // なめらかな線（行きすぎないように、かたむきをおさえる）
  function slopes(K) {
    if (K.m) return K.m;
    const n = K.length,
      m = (K.m = K.map(k => k.map(() => 0)));
    for (let j = 1; j < K[0].length; j++) {
      const d = [];
      for (let i = 0; i < n - 1; i++) d.push((K[i + 1][j] - K[i][j]) / (K[i + 1][0] - K[i][0]));
      for (let i = 1; i < n - 1; i++) {
        if (d[i - 1] * d[i] <= 0) continue;
        const h0 = K[i][0] - K[i - 1][0],
          h1 = K[i + 1][0] - K[i][0],
          a = 2 * h1 + h0,
          b = h1 + 2 * h0;
        m[i][j] = (a + b) / (a / d[i - 1] + b / d[i]);
      }
    }
    return m;
  }
  function at(K, t) {
    const n = K.length;
    if (t <= K[0][0]) return K[0].slice(1);
    if (t >= K[n - 1][0]) return K[n - 1].slice(1);
    let i = 0;
    while (t > K[i + 1][0]) i++;
    const m = slopes(K),
      h = K[i + 1][0] - K[i][0],
      s = (t - K[i][0]) / h,
      s2 = s * s,
      s3 = s2 * s;
    return K[i]
      .map(
        (v, j) =>
          v * (2 * s3 - 3 * s2 + 1) +
          m[i][j] * h * (s3 - 2 * s2 + s) +
          K[i + 1][j] * (3 * s2 - 2 * s3) +
          m[i + 1][j] * h * (s3 - s2)
      )
      .slice(1);
  }

  // 2本の骨：根もと h、先 a、向き pole から、曲がる所と先
  function bend(h, a, A, B, pole, lim) {
    let d = sub(a, h),
      l = len(d);
    if (l > lim) {
      d = d.map(v => (v * lim) / l);
      l = lim;
    }
    if (l < 0.12) {
      d = norm(d).map(v => v * 0.12);
      l = 0.12;
    }
    const n = d.map(v => v / l),
      x = clamp((A * A - B * B + l * l) / (2 * l), -A, A);
    return [add(add(h, n, x), perp(pole, n), Math.sqrt(Math.max(0, A * A - x * x))), add(h, d)];
  }

  const TURN = 0.45; // 体の向きを変えるのにかける秒
  const FAST = 1.25; // 残りの時間が足りないとき、どこまで速めるか
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  class Mood {
    constructor() {
      this.f = this.nx = null;
      this.w = this.t = 0;
      this.off = false;
    }

    // name = 動きの名前、wait = 何秒後から、flip = 左右を入れかえる、at = 向く相手、alt = 時間が足りないときの動き、stay = いちばん低い所（表の rest）で止まる秒
    start(name, { wait = 0, flip = false, at = null, alt = '', stay = 0 } = {}) {
      this.nx = { F: FORMS[name], name, wait, flip, at, alt: FORMS[alt], stay };
    }

    // いまの表情の名前。動きのないときは undefined
    mask() {
      const M = this.f && !this.off && this.f.F.m;
      return M && M.filter(([t]) => this.t >= t).pop()?.[1];
    }

    // その場で消す（リプレイのあとなど、画面が切りかわるとき）
    cut() {
      this.f = this.nx = null;
      this.w = 0;
    }

    // ok = 動きに入ってよいか（技の途中や、歩いているあいだは待つ）、hurry = すぐ終わらせる、left = 次のプレーまでの残り秒
    tick(p, dt, ok, hurry, left) {
      const N = this.nx;
      if (N && left < 0.5) this.nx = null;
      else if (N && (N.wait -= dt) <= 0 && ok && !this.f) {
        this.nx = null;
        if (N.F.T > left * FAST) N.F = N.alt || N.F;
        if (N.F.T <= left * FAST) {
          this.f = N;
          this.rate = Math.max(1, Math.min(FAST, N.F.T / left));
          this.t = this.w = this.age = 0;
          this.off = false;
          this.yaw = p.yaw;
          this.spin = this.to = 0;
        }
      }
      if (!this.f) return;
      const { F, at } = this.f,
        out = F.end || 0.34,
        r = this.rate;
      // とんでいるあいだは、やめない
      const air = (F.hop || []).some(([t0, h]) => this.t > t0 && this.t < t0 + 2 * Math.sqrt((2 * h) / 9.81));
      if (this.t > F.T - out || (hurry && !air)) this.off = true;
      if (F.rest && this.t > F.rest && this.f.stay > 0 && !this.off) this.f.stay -= dt;
      else this.t += dt * r;
      this.age += dt;
      this.w = clamp(this.w + (this.off ? (-dt * r) / (hurry ? 0.22 : out) : dt / 0.16), 0, 1);
      if (this.off && this.w === 0) {
        this.f = null;
        return;
      }
      // 足もとと体の向きは、計算した選手についていく。at があれば、そちらへ体を回し、終わる前にもどす
      const go = ease(clamp(this.age / TURN, 0, 1)) * ease(clamp((F.T - this.t) / TURN, 0, 1)),
        // 相手が真うしろにいても、回る向きは途中で入れかえない
        to = at ? this.to + wrap(Math.atan2(at.p.z - p.p.z, at.p.x - p.p.x) - p.yaw - this.to) : 0,
        yaw = p.yaw + to * go;
      this.to = to;
      this.spin +=
        (Math.min(1, Math.abs(wrap(yaw - this.yaw)) / dt / 4) - this.spin) * (1 - Math.exp(-dt * 14));
      this.yaw = yaw;
      this.root = [p.p.x, 0, p.p.z];
      this.fwd = [Math.cos(yaw), 0, Math.sin(yaw)];
    }

    // 1つの値。side = 'L' か 'R'（左右を入れかえているときは、反対の側を見る）
    v(n, side) {
      const { F, flip } = this.f,
        s = side && flip ? (side === 'L' ? 'R' : 'L') : side,
        K = (s && F[n + s]) || F[n];
      return K ? at(K, this.t) : REST[n];
    }

    // その側の値が、表に書いてあるか
    has(n, side) {
      const { F, flip } = this.f;
      return !!(F[n + (flip ? (side === 'L' ? 'R' : 'L') : side)] || F[n]);
    }

    // F0 = 計算した体。その上に重ねて書きかえる
    apply(F0, life) {
      if (!this.f || this.w <= 0) return;
      const { F, flip } = this.f,
        t = this.t,
        w = ease(this.w),
        m = flip ? -1 : 1;
      let up = 0;
      for (const [t0, h] of F.hop || []) {
        const T = 2 * Math.sqrt((2 * h) / 9.81),
          u = (t - t0) / T;
        if (u > 0 && u < 1) up += 4 * h * u * (1 - u);
      }
      const turn = this.v('turn')[0] * m,
        f = spin(this.fwd, UP, turn),
        l = cross(UP, f) /* 左 */,
        [x0, x1] = this.v('x'),
        tilt = this.v('hip')[0],
        c0 = add(add([this.root[0], this.v('y')[0] + up, this.root[2]], l, -x0 * m), f, x1),
        pu = spin(UP, l, tilt),
        pf = spin(f, l, tilt);
      // 胸：ひねる → 前へたおす → 横へたおす
      const tw = this.v('twist')[0] * m,
        cl0 = spin(l, UP, tw),
        ch = this.v('chest')[0],
        cf0 = spin(spin(f, UP, tw), cl0, ch),
        sd = this.v('side')[0] * m,
        cu = spin(spin(UP, cl0, ch), cf0, sd),
        cl = spin(cl0, cf0, sd),
        cf = cf0,
        pel = add(c0, pu, 0.05),
        che = add(pel, norm(add(pu, cu)), 0.27),
        nec = add(che, cu, 0.235);
      // 頭
      const nod = this.v('nod')[0],
        hy = spin(norm([cf[0], 0, cf[2]]), UP, this.v('face')[0] * m),
        hf = add(
          hy.map(v => v * Math.cos(nod)),
          UP,
          Math.sin(nod)
        ),
        hu = perp(
          norm(
            add(
              UP.map(v => v * 0.6),
              cu,
              0.5
            )
          ),
          hf
        ),
        hea = add(add(nec, norm(add(cu, hu)), 0.135), hf, 0.03);

      // もとの体と混ぜる：骨の長さは変えない
      const G = n => get(F0, n),
        turnTo = (a, b) => norm(mix(a, b, w)),
        set = (n, v) => put(F0, n, v),
        h0 = { L: G('hipL'), R: G('hipR') },
        p0 = G('pel'),
        dir = (a, b) => norm(sub(G(b), G(a))),
        d1 = dir('pel', 'che'),
        d2 = dir('che', 'nec'),
        l1 = len(sub(G('che'), p0)),
        l2 = len(sub(G('nec'), G('che'))),
        hd = sub(G('hea'), G('nec')),
        arms = SIDE.map(([c]) => [
          dir('sho' + c, 'elb' + c),
          dir('elb' + c, 'han' + c),
          sub(G('sho' + c), G('nec')),
        ]);
      const P = mix(p0, pel, w),
        C = add(P, turnTo(d1, norm(sub(che, pel))), l1),
        N = add(C, turnTo(d2, cu), l2);
      set('pel', P);
      set('che', C);
      set('nec', N);
      set('hea', add(N, mix(hd, sub(hea, nec), w)));
      set('pelF', turnTo(G('pelF'), pf));
      const cF = turnTo(G('cheF'), cf);
      set('cheF', cF);
      set('palR', cF);
      set('palL', [0, 0, 0]);
      set('heaF', turnTo(G('heaF'), hf));
      set('heaU', turnTo(G('heaU'), hu));

      // 脚
      SIDE.forEach(([c, s], i) => {
        const hp = mix(h0[c], add(c0, l, s * HIPW), w),
          a0 = G('ank' + c),
          at0 = G('a' + c),
          u0 = G('u' + c),
          kn = sub(G('kne' + c), h0[c]);
        let ak = a0,
          ta = at0,
          tu = u0,
          q = w;
        if (this.has('f', c)) {
          // 足は、左右を少しずらして1歩ずつ運ぶ（床をすべらせない）
          q = ease(clamp((this.w - 0.16 * (this.off ? 1 - i : i)) / 0.84, 0, 1));
          const [o, y, z] = this.v('f', c),
            to = add(add([this.root[0], y + up, this.root[2]], l, s * o), f, z),
            [dn, yw] = this.v('t', c),
            h = spin(f, UP, s * yw);
          ak = mix(a0, to, q);
          ak[1] += Math.min(0.06, 0.3 * Math.hypot(to[0] - a0[0], to[2] - a0[2])) * Math.sin(Math.PI * q);
          // 向きを変えているあいだは、左右かわりばんこに足を上げて踏みかえる
          if (this.spin > 0.02 && ak[1] < ANK + 0.03)
            ak[1] += 0.05 * this.spin * q * Math.max(0, Math.sin(this.age * 21 + (i ? Math.PI : 0)));
          ta = norm(
            mix(
              at0,
              add(
                h.map(v => v * Math.cos(dn)),
                UP,
                -Math.sin(dn)
              ),
              q
            )
          );
          tu = perp(
            mix(
              u0,
              add(
                h.map(v => v * Math.sin(dn)),
                UP,
                Math.cos(dn)
              ),
              q
            ),
            ta
          );
        }
        const [ko, ku, kz] = this.v('k', c),
          pole = norm(
            add(
              add(
                l.map(v => v * s * ko),
                UP,
                ku
              ),
              f,
              kz
            )
          ),
          nn = norm(sub(ak, hp)),
          [K, A] = bend(hp, ak, THIGH, SHIN, norm(mix(kneeOf(kn, nn, f), perp(pole, nn), q)), REACH + 0.006);
        set('hip' + c, hp);
        set('kne' + c, K);
        set('ank' + c, A);
        set('a' + c, ta);
        set('u' + c, tu);
      });

      // 腕
      const hov = life.hov || {};
      life.hov = {};
      SIDE.forEach(([c, s], i) => {
        const W = v =>
            add(
              add(
                cl.map(q => q * s * v[0]),
                cu,
                v[1]
              ),
              cf,
              v[2]
            ),
          sh1 = add(add(nec, cu, -0.035), cl, s * 0.185),
          [o] = this.v('o', c),
          g = this.v('g', c);
        // 手は肩のまわりを回して運ぶ（まっすぐ結ぶと、肩や顔を通ってしまう）
        const k = this.v('a', c),
          r = this.len(c);
        let to = add(sh1, norm(W(k)), r);
        let el = norm(W(this.v('e', c)));
        const own = this.has('d', c);
        let hD = own && W(this.v('d', c)),
          hT = own && W(this.v('th', c));
        if (g) {
          const q = add(add([this.root[0], g[1], this.root[2]], l, s * g[0]), f, g[2]);
          to = mix(to, q, g[3]);
        }
        if (o > 0) {
          const hr = norm(cross(hu, hf)),
            q = add(add(add(hea, hr, s * 0.098), hu, 0.115), hf, -0.02);
          to = mix(to, q, o);
          el = norm(
            mix(
              el,
              norm(
                add(
                  add(
                    cl.map(v => v * s),
                    cu,
                    0.1
                  ),
                  cf,
                  0.25
                )
              ),
              o
            )
          );
          const D = add(
              add(
                hr.map(v => v * -s * 0.8),
                hu,
                0.14
              ),
              hf,
              -0.42
            ),
            U = add(
              hu.map(v => v * 0.1),
              hf,
              -1
            );
          hD = hD ? mix(hD, D, o) : D;
          hT = hT ? mix(hT, U, o) : U;
        }
        const [e1, h1] = bend(sh1, to, ARM, FORE, el, ARM + FORE - 0.008),
          A = arms[i],
          sh = add(N, mix(A[2], sub(sh1, nec), w)),
          e = add(sh, turnTo(A[0], norm(sub(e1, sh1))), ARM),
          h = add(e, turnTo(A[1], norm(sub(h1, e1))), FORE);
        set('sho' + c, sh);
        set('elb' + c, e);
        set('han' + c, h);
        const c1 = this.v('c', c)[0];
        // にぎったこぶしは、手首をまっすぐに
        if (life.flop) life.flop[c] = life.flop[c].map(v => v * (1 - w * clamp(c1, 0, 1)));
        const b = hov[c],
          hw = w * (own ? 1 : o);
        life.hov[c] = hD
          ? { w: hw, c: c1, d: norm(hD), t: norm(hT) }
          : { w, c: b ? b.c + (c1 - b.c) * w : c1 };
      });
    }

    // 肩から手首までの長さ
    len(c) {
      const { F, flip } = this.f,
        s = flip ? (c === 'L' ? 'R' : 'L') : c,
        K = F['a' + s] || F.a;
      if (!K) return len(REST.a);
      K.r ||= K.map(k => [k[0], len(k.slice(1))]);
      return at(K.r, this.t)[0];
    }
  }

  Object.assign(LifeKit, { Mood, MOODS: FORMS, FACE, addMoods });
})();
