// 描く前の準備：コマの間をつなぐ、球を持つ手、勝った後の輪、ボール、光
(() => {
  'use strict';
  const F = self.Takraw.FRAME;
  const T3 = self.THREE;
  const S = self.Takraw;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { sun, sunDir, ball, men, lives } = Game; // screen/game/stage.js

  // ---- 描画 ----
  const buf = new Float32Array(F);
  const A = new T3.Vector3();
  const B = new T3.Vector3();
  const Q1 = new T3.Quaternion();
  const Q2 = new T3.Quaternion();
  const cPos = new T3.Vector3();
  const cLook = new T3.Vector3();
  const mixTo = (a, ia, b, ib, t, o = buf) => {
    for (let i = 0; i < F; i++) o[i] = a[ia + i] + (b[ib + i] - a[ia + i]) * t;
    return o;
  };
  const bufs = men.map(() => new Float32Array(F));
  const LF = self.TakrawLife;
  const tie = [0, 0, 0];

  // ボールを乗せた手：手首の曲げ方は、ボールの位置の計算と同じ式を使う

  function hold(p, F, L) {
    const v = n => {
        const i = S.IDX[n];
        return { x: F[i], y: F[i + 1], z: F[i + 2] };
      },
      h = S.cup(v('hanR'), v('elbR'), p.yaw),
      q = 0.5 * LF.smooth(0, 0.05, p.tz.r ?? -1) /* 離したあとは手首が反って、ボールをよける */,
      C = Math.cos(q),
      s = Math.sin(q),
      d = [h.hd.x * C - h.n.x * s, h.hd.y * C - h.n.y * s, h.hd.z * C - h.n.z * s],
      n = [h.n.x * C + h.hd.x * s, h.n.y * C + h.hd.y * s, h.n.z * C + h.hd.z * s],
      w = LF.smooth(0, 1, p.tz.w),
      th = [d[1] * n[2] - d[2] * n[1], d[2] * n[0] - d[0] * n[2], d[0] * n[1] - d[1] * n[0]];
    L.hov = { ...(L.hov || {}), R: { w, c: 0.5, d, t: th } };
  }

  // 勝ったあとの輪：となりどうしの手のひらを合わせてつなぎ、上げ下げする

  function circle(dt) {
    const w0 = Game.m.won ? 3 : 0,
      T = Game.m.all.slice(w0, w0 + 3),
      on = !!Game.m.ring && Game.m.final && Game.m.phase === 'dead',
      c = [T[0].side * 2.9, 0];
    const O = [0, 1, 2].sort(
      (a, b) => Math.atan2(T[a].p.z, T[a].p.x - c[0]) - Math.atan2(T[b].p.z, T[b].p.x - c[0])
    );
    for (let i = 0; i < 3; i++) {
      const a = O[i],
        b = O[(i + 1) % 3],
        P = T[a],
        Q = T[b],
        d = Math.hypot(P.p.x - Q.p.x, P.p.z - Q.p.z),
        ok =
          on &&
          !P.act &&
          !Q.act &&
          d > 0.95 &&
          d < 1.35 &&
          Math.hypot(P.v.x, P.v.z) + Math.hypot(Q.v.x, Q.v.z) < 0.5;
      tie[i] = on ? Math.max(0, Math.min(1, tie[i] + dt * (ok ? 1 / 0.5 : -1 / 0.4))) : 0;
      if (tie[i] <= 0) continue;
      const A0 = bufs[w0 + a],
        B0 = bufs[w0 + b],
        u = LF.norm([Q.p.x - P.p.x, 0, Q.p.z - P.p.z]),
        fa = LF.get(A0, 'cheF'),
        left = fa[2] * u[0] - fa[0] * u[2] > 0 /* となりが自分の左にいるか */,
        ca = left ? 'L' : 'R',
        cb = left ? 'R' : 'L',
        s1 = LF.get(A0, 'sho' + ca),
        s2 = LF.get(B0, 'sho' + cb),
        t = Game.m.t - 2,
        up = LF.smooth(0, 0.5, t) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (Game.m.t / 1.5))),
        w = LF.smooth(0, 1, tie[i]);
      const J = [(s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2 - 0.34 + 0.62 * up, (s1[2] + s2[2]) / 2],
        h = -0.35 + 1.15 * up,
        cx = c[0] - J[0],
        cz = c[1] - J[2],
        q = 0.1;
      J[0] += cx * q;
      J[2] += cz * q;
      lives[w0 + a].link(A0, ca, J, u, h, w);
      lives[w0 + b].link(
        B0,
        cb,
        J,
        u.map(v => -v),
        h,
        w
      );
    }
  }

  const ballAt = (a, ia, b, ib, t) => {
    ball.position.set(
      a[ia] + (b[ib] - a[ia]) * t,
      a[ia + 1] + (b[ib + 1] - a[ia + 1]) * t,
      a[ia + 2] + (b[ib + 2] - a[ia + 2]) * t
    );
    ball.children.forEach(c => {
      Q1.fromArray(a, ia + 3);
      Q2.fromArray(b, ib + 3);
      c.quaternion.copy(Q1.slerp(Q2, t));
    });
  };

  function light(x, z, s) {
    sun.target.position.set(x, 0, z);
    sun.position.copy(sunDir).multiplyScalar(15).add(sun.target.position);
    const c = sun.shadow.camera;
    if (c.right !== s) {
      c.left = c.bottom = -s;
      c.right = c.top = s;
      c.updateProjectionMatrix();
    }
  }

  Object.assign(Game, { buf, A, B, cPos, cLook, mixTo, bufs, hold, circle, ballAt, light });
})();
