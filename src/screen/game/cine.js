// 打つ場面のカメラ（設定の「カメラの動き：大きく」）：自分のサーブとアタックで、打つ人のうしろへ低く回りこみ、相手のブロックまで1つの絵に入れる
(() => {
  'use strict';
  const T3 = self.THREE;
  const { clamp, smooth, lerp } = self.Takraw; // core/math.js
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { st } = Game; // screen/game/state.js

  // 0 = 大きく、1 = ひかえめ（打つ瞬間に、少し寄るだけ）
  Game.calm = Game.calm || 0; // 保存した設定は、先に flow-link.js が読む

  // どれも [横長, 縦長] の画面で。back = 打つ人からの距離、up = カメラの高さ（m）、fov = 画角、turn = ななめの角度
  // from・full = 当たる何秒前に動き始めて、何秒前に着くか。grip = 当たる直前に、どれだけ画角を締めるか。
  // stay = 打ってから、何秒そのままか。out = もどる速さ
  const SHOT = {
    spike: {
      back: [4.1, 4.2],
      up: [1.1, 0.95],
      fov: [60, 62],
      look: [1.62, 1.9],
      from: 1.6,
      full: 0.5,
      grip: [11, 8],
      stay: 0.34,
      out: 3.4,
    },
    serve: {
      back: [4.2, 4.1],
      up: [1.35, 1.2],
      fov: [50, 60],
      look: [1.25, 1.55],
      from: 9,
      full: 0,
      grip: [5, 5],
      stay: 0.22,
      out: 2.8,
    },
  };
  // ふだんの後方のカメラ：前より低く、近く。縦長の画面では、画角を広げて、そのぶん近づく
  const BASE = { x: [-9.2, -12.2], y: [3.05, 4.2], fov: [42, 54], half: 0.237, look: [0.86, 1.0] };
  const ANGLES = [0.4, 0.62, 0.22, 0.85, 1.05]; // ななめの角度の候補（先にあるほど、えらびやすい）

  const P = new T3.Vector3(), // 打つ人が、球に当たる所
    Q = new T3.Vector3(),
    L = new T3.Vector3();
  let kind = '',
    w = 0, // どれだけ回りこんだか（0〜1）
    hold = 0, // 打ったあと、そのまま見せる残り秒
    sgn = 1, // 右から（1）か、左から（-1）か
    ang = 0,
    grip = 0,
    deep = 0, // 自分のチームが、どれだけうしろにいるか（m）
    pan = 0;

  // いま、自分のだれが、いつ、どこで打つか
  function now(m) {
    if (m.server === 0 && !m.feed && (m.phase === 'hold' || (m.phase === 'throw' && !m.srv.act?.done))) {
      const p = m.srv.p;
      const b = m.beat(); // 投げた球が来ているあいだだけ、時間が出る
      return { kind: 'serve', p: m.srv, left: b ? b.t : 1, x: p.x + 0.5, y: 1.3, z: p.z, root: p };
    }
    const N = m.next;
    if (m.phase !== 'rally' || m.touch.side !== 0 || m.touch.n !== 2 || !N || N.side !== 0 || !N.c)
      return null;
    const A = N.p.act,
      B = A && A.K && !A.done ? A.B : N.c.B,
      k = A && A.K && !A.done ? A.kc : N.c.k;
    // 低い球（足で返すだけ）では、回りこまない
    if (B.y < 1.5) return null;
    return { kind: 'spike', p: N.p, left: (k - m.k) / 240, x: B.x, y: B.y, z: B.z, root: N.c.rootC || N.p.p };
  }

  // 味方が、カメラと打つ人の間に入っていないか。小さいほどいい。
  // R = 打つ瞬間の、体の位置（前もって分かる）。味方は、これから立つ所で見る
  function cost(p, R, s, a, d, wide) {
    const kx = P.x - Math.cos(a) * d, // カメラの場所
      kz = P.z + s * Math.sin(a) * d,
      ax = R.x - kx, // カメラから、打つ人の体へ
      az = R.z - kz,
      r = Math.hypot(ax, az);
    let c = Math.abs(kz) > 4.7 ? 0.8 : 0;
    for (const q of Game.m.team[0]) {
      if (q === p) continue;
      const v = q.goal || q.p,
        x = v.x - kx,
        z = v.z - kz,
        t = (x * ax + z * az) / r, // カメラからの奥行き
        off = Math.abs(x * az - z * ax) / r,
        need = 0.4 + 0.75 * (t / r);
      if (t < 0 || t > r + 0.3) continue;
      if (off < need) c += 1 + 1.5 * (1 - off / need);
      // すぐ手前のはしに、体が大きく写りこむ所もさける
      else if (t < 2.4 && off < t * wide + 0.3) c += 0.3 + (2.4 - t) * 0.4;
    }
    return c;
  }
  let best = null;
  function pick(n, d, wide) {
    const out = Math.abs(P.z) > 0.35 ? Math.sign(P.z) : sgn;
    let b = null;
    for (const s of [out, -out])
      ANGLES.forEach((a, i) => {
        // 一度えらんだら、よほどじゃまでなければ変えない
        const c =
          cost(n.p, n.root, s, a, d, wide) +
          i * 0.1 +
          (s === out ? 0 : 0.25) -
          (best && best.s === s ? (best.a === a ? 0.9 : 0.5) : 0);
        if (!b || c < b.c) b = { c, s, a };
      });
    best = b;
    return b;
  }

  // ふだんの後方のカメラ。返すのは画角
  function base(A, B, dt, asp) {
    const m = Game.m,
      b = m.ball.p,
      n = m.next,
      // 球のほうへ少し寄せる。味方が受けるときは、その人が画面のはしに切れないように
      z = clamp((n && n.side === 0 && m.phase === 'rally' ? b.z * 0.4 + n.p.p.z * 0.6 : b.z) / 4, -1, 1),
      v = clamp((1.5 - asp) / 0.8, 0, 1),
      by = ([p, q]) => lerp(p, q, v),
      back = Math.min(...m.team[0].map(p => p.p.x));
    pan += (z - pan) * (1 - Math.exp(-dt * 5));
    deep += (clamp(-4.1 - back, 0, 1.4) - deep) * (1 - Math.exp(-dt * 2.2));
    A.set(by(BASE.x) - deep * 0.7 * (1 - v), by(BASE.y), pan * lerp(0.9, 1.5, v));
    B.set(
      0.7,
      by(BASE.look) - deep * 0.25 * (1 - v) + Math.max(0, b.y - 2.6) * lerp(0.22, 0.16, v),
      pan * lerp(0.35, 1.1, v)
    );
    return v > 0
      ? clamp((Math.atan(BASE.half / asp) * 360) / Math.PI, BASE.fov[0], BASE.fov[1])
      : BASE.fov[0];
  }

  // 打つ前は、足もとの円と、上から来る球の両方が画面に入るように、見る高さと画角を少しずつ合わせる。
  // 球は、縦長の画面では上のボタンより下に来るようにする。Q = カメラの場所、L = 見る所
  let tilt = 0, // 見る高さのたし引き（m）
    wide = 0; // 画角のたし算
  function keep(n, b, dt, v, fov) {
    let y = 0,
      f = 0;
    if (n) {
      const dx = L.x - Q.x,
        dz = L.z - Q.z,
        d = Math.hypot(dx, dz),
        to = (px, py, pz) => Math.atan2(py - Q.y, ((px - Q.x) * dx + (pz - Q.z) * dz) / d),
        p0 = Math.atan2(L.y - Q.y, d),
        near = smooth(clamp((0.95 - n.left) / 0.4, 0, 1)),
        top = to(b.x, b.y + 0.15, b.z),
        foot = to(n.p.p.x - 0.35, 0, n.p.p.z),
        hi = lerp(0.92, 0.66, v),
        lim = lerp(64, 70, v);
      let a, c;
      for (f = 0; ; f += 0.5) {
        const T = Math.tan(((fov + f) * Math.PI) / 360);
        a = top - Math.atan(hi * T); // これより下を向くと、球が切れる
        c = foot + Math.atan(lerp(0.8, 0.86, v) * T); // これより上を向くと、足もとが切れる
        if (a <= c || fov + f >= lim) break;
      }
      const p = Math.min(Math.max(p0, a), c);
      y = (Math.tan(p) * d + Q.y - L.y) * near;
      f *= near;
    }
    const k = 1 - Math.exp(-dt * (n ? 9 : 4));
    tilt += (y - tilt) * k;
    wide += (f - wide) * k;
    L.y += tilt;
  }

  // A = カメラの場所、B = 見る所（どちらも書きかえる）。fov = もとの画角。返すのは画角
  function cine(A, B, dt, asp, fov) {
    const m = Game.m,
      N = now(m),
      side = st.cam === 'side',
      n = side && N && N.kind === 'serve' ? null : N;
    if (n) {
      if (kind !== n.kind || w < 0.02) best = null;
      kind = n.kind;
      hold = SHOT[kind].stay;
      Q.set(n.x, n.y, n.z);
      if (w < 0.02) P.copy(Q);
      P.lerp(Q, 1 - Math.exp(-dt * 7));
    } else hold = Math.max(0, hold - dt);
    if (!kind) return fov;
    const S = SHOT[kind],
      go = n ? smooth(clamp((S.from - n.left) / (S.from - S.full), 0, 1)) : hold > 0 ? 1 : 0;
    // もどるとき、次が自分のレシーブなら急ぐ
    const hurry = m.phase === 'rally' && m.touch.side === 1 && m.next && m.next.side === 0;
    w += (go - w) * (1 - Math.exp(-dt * (go > w ? (kind === 'serve' ? 2.4 : 9) : hurry ? 8 : S.out)));
    if (w < 0.004) {
      w = 0;
      return fov;
    }
    const v = clamp((1.5 - asp) / 0.8, 0, 1),
      by = ([p, q]) => lerp(p, q, v),
      d = by(S.back),
      b = m.ball.p;
    let x, y, z;
    if (side) {
      // 中継：右の横から、少しだけ自分の側に寄った低い所。支柱が、アタッカーとブロッカーの前に来ない
      // 打つ人が向こう側のときは、コートの中まで入って近づく（味方が前に重ならないように、ネット寄りから）
      const near = smooth(clamp(P.z + 1.2, 0, 1));
      x = P.x - lerp(1.5, 2.9, near);
      y = 1.15;
      z = lerp(P.z + 4.2, Math.max(P.z + 4.1, 2.7), near);
    } else {
      const o = n
        ? pick(n, d, Math.tan((by(S.fov) * Math.PI) / 360) * asp)
        : best || { s: sgn, a: ANGLES[0] };
      sgn = o.s;
      const to = o.s * o.a;
      ang = w < 0.05 ? to : ang + (to - ang) * (1 - Math.exp(-dt * 3.2));
      x = P.x - Math.cos(ang) * d;
      y = by(S.up);
      z = P.z + Math.sin(ang) * d;
    }
    // 当たる直前に、ぐっと締まる
    const g = n ? smooth(clamp((0.42 - n.left) / 0.34, 0, 1)) : hold > 0 ? 1 : 0;
    grip += (g - grip) * (1 - Math.exp(-dt * (g > grip ? 14 : 4)));
    // 見る所：打つ人の胸のあたり。球が高いあいだは上も入れ、打ったら球を追う
    const up = clamp((b.y - 2.5) * 0.3, 0, lerp(0.35, 0.75, v)),
      gone = n ? 0 : side ? 0.25 : 0.42,
      lean = n ? 0.22 : gone;
    L.set(P.x + (side ? 0.4 : 1.5), by(S.look) + up, P.z - (side ? 0 : Math.sin(ang) * 0.5));
    L.x = lerp(L.x, b.x, gone * 0.6);
    L.y = lerp(L.y, Math.max(1, b.y), gone);
    L.z = lerp(L.z, b.z, lean);
    Q.set(x, y, z);
    keep(n, b, dt, v, by(S.fov) - by(S.grip) * grip);
    A.lerp(Q, w);
    B.lerp(L, w);
    return lerp(fov, by(S.fov) - by(S.grip) * grip + wide, w);
  }

  // ---- 点のあと：リプレイがないときは、自分のチームの1人（最後にさわった人）を、顔のほうから大きく写す。間の長さは変えない ----
  // from = 得点の何秒後に切りかえるか、far = その人からの距離、turn = ゆっくり回りこむ速さ
  const AFTER = { from: 0.6, far: [2.9, 3.1], up: [1.25, 1.3], fov: [44, 50], turn: 0.09 };
  let face = null; // いま写している人と、向き
  function pickFace(m) {
    const p = (m.by && m.by[0]) || m.user,
      x = -3.3 - p.p.x,
      z = -p.p.z,
      a0 = Math.hypot(x, z) < 0.9 ? 0 : Math.atan2(z, x);
    let b = null;
    for (const t of [0.35, -0.35, 0.8, -0.8, 1.25, -1.25, 1.7, -1.7]) {
      const a = a0 + t,
        cx = Math.cos(a) * AFTER.far[0],
        cz = Math.sin(a) * AFTER.far[0];
      let c = Math.abs(t) * 0.35 + (p.p.x + cx > -0.45 ? 3 : 0) + (Math.abs(p.p.z + cz) > 4.6 ? 1.5 : 0);
      for (const q of m.all) {
        if (q === p) continue;
        const dx = q.p.x - p.p.x,
          dz = q.p.z - p.p.z,
          k = (dx * cx + dz * cz) / AFTER.far[0];
        const off = Math.abs(dx * cz - dz * cx) / AFTER.far[0];
        if (k > 0.2 && k < AFTER.far[0] + 0.7 && off < 0.75) c += 2;
        // 手前のはしに、ほかの選手が大きく写りこむ所もさける
        else if (k > 0.8 && k < AFTER.far[0] - 0.3 && off < 0.5 + (AFTER.far[0] - k) * 0.8) c += 0.9;
      }
      if (!b || c < b.c) b = { c, a, p, m, s: Math.sign(t) || 1 };
    }
    return b;
  }
  function after(A, B, dt, asp) {
    const m = Game.m,
      on =
        m.phase === 'dead' &&
        m.t > AFTER.from &&
        !m.drill &&
        !m.feed &&
        !m.over &&
        !m.final &&
        !Game.replaying();
    if (on !== !!face || (face && face.m !== m)) {
      face = on ? pickFace(m) : null;
      Game.camInit = false; // つながずに、ぱっと切りかえる
      document.body.classList.toggle('face', !!face); // 得点の文字を、顔にかからない所へ（style/slide.css）
      w = 0;
    }
    if (!face) return 0;
    const v = clamp((1.5 - asp) / 0.8, 0, 1),
      by = ([p, q]) => lerp(p, q, v),
      { p } = face.p,
      a = face.a + face.s * (m.t - AFTER.from) * AFTER.turn,
      d = by(AFTER.far);
    A.set(p.x + Math.cos(a) * d, by(AFTER.up), p.z + Math.sin(a) * d);
    B.set(p.x, lerp(1.2, 1.3, v), p.z);
    return by(AFTER.fov);
  }

  Object.assign(Game, { cine, cineBase: base, cineAfter: after, cineAt: () => w, cinePick: () => best });
})();
