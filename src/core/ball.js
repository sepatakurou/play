// ボールの物理：飛ぶ、回る、はずむ。ねらった所へ飛ばす初速もここで求める
(() => {
  'use strict';
  const { HZ, DT, G, R, BR, CW, NETD, netTop } = Takraw; // core/constants.js
  const { V, add, sub, mul, dot, len, clamp, lerp } = Takraw; // core/math.js

  // ---- ボール ----
  const newBall = p => ({ p: { ...p }, v: V(), w: V(), dip: 0, q: [0, 0, 0, 1], floor: null, net: 0, tc: 0 });
  const copyBall = b => ({
    p: { ...b.p },
    v: { ...b.v },
    w: b.w,
    dip: b.dip,
    q: b.q,
    floor: b.floor,
    net: b.net,
    tc: b.tc,
    ride: b.ride,
    ri: b.ri,
  });

  // 前回転（dip = 強さ、1秒あたり）：進む向きに直角な、下への力。落ちはじめると前へも進みにくくなり、ストンと落ちる
  function sink(v, a) {
    const h = Math.hypot(v.x, v.z);
    if (h < 1e-3) return;
    const u = (a * v.y) / h;
    v.x += v.x * u;
    v.z += v.z * u;
    v.y -= a * h;
  }

  // 体の上を転がっているあいだは、決まった道すじを通る（motion/roll-up.js）
  function rideStep(b) {
    const { P, v, w } = b.ride,
      i = ++b.ri;
    b.p = { ...P[i] };
    if (i < P.length - 1) b.v = mul(sub(P[i + 1], P[i]), HZ);
    else {
      b.v = { ...v };
      b.w = w;
      b.ride = null;
    }
  }

  // bare = 空気抵抗と前回転だけ、thru = ネットに触れないものとして進める

  function ballStep(b, bare, thru) {
    if (b.ride) return rideStep(b);
    const { p, v } = b,
      sp = len(v),
      k = 1 - BR * sp * DT,
      x0 = p.x,
      y0 = p.y;
    v.x *= k;
    v.y = v.y * k - G * DT;
    v.z *= k;
    if (b.dip) sink(v, b.dip * DT);
    p.x += v.x * DT;
    p.y += v.y * DT;
    p.z += v.z * DT;
    if (bare) return;
    if (p.y < R) {
      p.y = R;
      b.dip = 0;
      if (!b.floor) b.floor = V(p.x, 0, p.z);
      if (v.y < 0) {
        v.y = v.y < -0.4 ? -v.y * 0.52 : 0;
        v.x *= v.y ? 0.78 : 0.99;
        v.z *= v.y ? 0.78 : 0.99;
        b.w = V(v.z / R, 0, -v.x / R);
      }
    }
    if (thru) return;
    if (b.tc && Math.abs(p.x) > 2.5 * R) b.tc = 0;

    // 上端の白帯：かすった高さしだいで、手前に落ちるか、勢いを失って向こうへこぼれる（ネットイン）
    if (
      Math.abs(p.z) < CW + 0.05 &&
      !b.tc &&
      Math.min(Math.abs(p.x), Math.abs(x0)) < 2 * R + Math.abs(p.x - x0)
    ) {
      const H = netTop(p.z),
        ax = x0,
        ay = y0 - H,
        dx = p.x - x0,
        dy = p.y - y0,
        A = dx * dx + dy * dy,
        B = ax * dx + ay * dy,
        C = ax * ax + ay * ay - R * R,
        D = B * B - A * C;
      if (C > 0 && B < 0 && D > 0) {
        const u = (-B - Math.sqrt(D)) / A;
        if (u <= 1) {
          const n = V((ax + dx * u) / R, (ay + dy * u) / R, 0),
            vn = dot(v, n);
          if (n.y > 0 && vn < 0) {
            b.tc = 1;
            b.net = -vn;
            b.v = add(v, n, -lerp(1.12, 0.5, clamp(n.y, 0, 1)) * vn);
            {
              const k = clamp(n.y, 0, 1) ** 3;
              b.v.x *= lerp(0.38, 0.95, k) * (b.dip ? 0.6 : 1);
              b.v.z *= lerp(0.55, 0.95, k);
              if (b.v.y > 0) b.v.y *= 0.62;
              b.dip = 0;
            }
            b.w = mul(b.w, 0.5);
            p.x = x0 + dx * u + n.x * 1e-4;
            p.y = y0 + dy * u + n.y * 1e-4;
            return;
          }
        }
      }
    }

    // ネット：布の面
    if (Math.abs(p.z) < CW + 0.05 && (Math.abs(p.x) < R || x0 * p.x < 0)) {
      const H = netTop(p.z),
        s = x0 >= 0 ? 1 : -1,
        y = x0 * p.x < 0 ? lerp(y0, p.y, Math.abs(x0) / (Math.abs(x0) + Math.abs(p.x))) : p.y;
      if (y < H && y > H - NETD - R * 0.6) {
        p.x = s * R;
        if (v.x * s < 0) {
          b.dip = 0;
          b.net = Math.abs(v.x);
          v.x *= -0.1;
          v.y *= 0.75;
          v.z *= 0.6;
          b.w = mul(b.w, 0.4);
        }
      } else {
        const d = V(p.x, p.y - H, 0),
          l = len(d);
        if (y >= H && l < R && l > 1e-6) {
          const n = mul(d, 1 / l),
            vn = dot(v, n);
          p.x += n.x * (R - l);
          p.y += n.y * (R - l);
          if (vn < 0) {
            b.dip = 0;
            if (!b.tc) b.net = -vn;
            b.v = add(v, n, -(b.tc ? 1.02 : 1.35) * vn);
          }
        }
      }
    }
  }

  function rollBall(b) {
    const w = b.w,
      wl = len(w);
    if (wl < 1e-4) return;
    const a = wl * DT,
      s = Math.sin(a / 2) / wl,
      x = w.x * s,
      y = w.y * s,
      z = w.z * s,
      c = Math.cos(a / 2),
      q = b.q;
    const n = [
        c * q[0] + x * q[3] + y * q[2] - z * q[1],
        c * q[1] - x * q[2] + y * q[3] + z * q[0],
        c * q[2] + x * q[1] - y * q[0] + z * q[3],
        c * q[3] - x * q[0] - y * q[1] - z * q[2],
      ],
      l = Math.hypot(...n);
    b.q = n.map(e => e / l);
  }

  // from から to へ T 秒で届く初速（空気抵抗と、前回転の強さ dip こみ）

  function solveTo(from, to, T, dip = 0) {
    const n = Math.max(1, Math.round(T * HZ)),
      t = n * DT;
    let v = V((to.x - from.x) / t, (to.y - from.y) / t + (G * t) / 2, (to.z - from.z) / t);
    for (let i = dip ? -4 : 0; i < 4; i++) {
      const b = { p: { ...from }, v: { ...v }, dip };
      for (let j = 0; j < n; j++) ballStep(b, true);
      v = add(v, sub(to, b.p), 1 / t);
    }
    return v;
  }

  const arcTime = (y0, y1, apex) =>
    (Math.sqrt((2 * Math.max(0.05, apex - y0)) / G) + Math.sqrt((2 * Math.max(0.05, apex - y1)) / G)) * 1.03;

  // 速さを優先し、ネットを越えられないときだけ山なりにする

  function solveOver(from, to, speed, clear = 0.05) {
    let T = Math.max(0.12, len(sub(to, from)) / speed),
      v;
    for (let i = 0; i < 40; i++) {
      v = solveTo(from, to, T);
      const b = { p: { ...from }, v: { ...v } },
        s = Math.sign(from.x);
      let n = 0;
      while (b.p.x * s > 0 && n++ < 700) ballStep(b, true);
      if (b.p.y > netTop(b.p.z) + R + clear) break;
      T += 0.025;
    }
    return v;
  }

  Object.assign(Takraw, { newBall, copyBall, ballStep, rollBall, solveTo, arcTime, solveOver });
})();
