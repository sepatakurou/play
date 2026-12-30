// 計算の道具：ベクトル、なめらかな補間、向き（四元数）
(() => {
  'use strict';

  const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
  const add = (a, b, s = 1) => V(a.x + b.x * s, a.y + b.y * s, a.z + b.z * s);
  const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  const mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const len = a => Math.hypot(a.x, a.y, a.z);
  const hlen = a => Math.hypot(a.x, a.z);
  const norm = a => {
    const l = len(a) || 1;
    return V(a.x / l, a.y / l, a.z / l);
  };
  const mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  const perp = (v, a) => norm(add(v, a, -dot(v, a)));
  const UP = V(0, 1, 0);
  const flat = v => V(v.x, 0, v.z);
  const dirOf = y => V(Math.cos(y), 0, Math.sin(y));
  const rightOf = d => V(-d.z, 0, d.x);
  const yawOf = d => Math.atan2(d.z, d.x);
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => {
    t = clamp(t, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const wrap = a => {
    a = (a + Math.PI) % (2 * Math.PI);
    return a < 0 ? a + Math.PI : a - Math.PI;
  };
  const herm1 = (p0, v0, p1, v1, T, s) => {
    const s2 = s * s,
      s3 = s2 * s;
    return (
      (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * T * v0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * T * v1
    );
  };
  const herm = (p0, v0, p1, v1, T, s) =>
    V(
      herm1(p0.x, v0.x, p1.x, v1.x, T, s),
      herm1(p0.y, v0.y, p1.y, v1.y, T, s),
      herm1(p0.z, v0.z, p1.z, v1.z, T, s)
    );
  const spin = (v, ax, th) => {
    const c = Math.cos(th),
      s = Math.sin(th),
      k = cross(ax, v),
      d = dot(ax, v) * (1 - c);
    return V(v.x * c + k.x * s + ax.x * d, v.y * c + k.y * s + ax.y * d, v.z * c + k.z * s + ax.z * d);
  };

  // 時刻つきの姿勢の並びをなめらかにつなぐ

  function keyAt(K, t) {
    if (t <= K[0][0]) return K[0][1];
    const n = K.length;
    if (t >= K[n - 1][0]) return K[n - 1][1];
    let i = 0;
    while (t > K[i + 1][0]) i++;
    const [t0, a] = K[i],
      [t1, b] = K[i + 1],
      T = t1 - t0;
    const m = j =>
        j <= 0 || j >= n - 1
          ? a.map(() => 0)
          : K[j + 1][1].map((v, q) => (v - K[j - 1][1][q]) / (K[j + 1][0] - K[j - 1][0])),
      ma = m(i),
      mb = m(i + 1);
    return a.map((v, q) => herm1(v, ma[q], b[q], mb[q], T, (t - t0) / T));
  }

  const inWay = (W, v) => add(add(mul(W[0], v.x), W[1], v.y), W[2], v.z);
  const qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];

  // 体の向き（頭の方向 u と胸の方向 f）→ 四元数

  function quatOf(u, f) {
    const r = cross(f, u),
      b = mul(f, -1),
      t = r.x + u.y + b.z;
    let q;
    if (t > 0) {
      const s = 2 * Math.sqrt(1 + t);
      q = [(u.z - b.y) / s, (b.x - r.z) / s, (r.y - u.x) / s, s / 4];
    } else if (r.x > u.y && r.x > b.z) {
      const s = 2 * Math.sqrt(1 + r.x - u.y - b.z);
      q = [s / 4, (u.x + r.y) / s, (b.x + r.z) / s, (u.z - b.y) / s];
    } else if (u.y > b.z) {
      const s = 2 * Math.sqrt(1 + u.y - r.x - b.z);
      q = [(u.x + r.y) / s, s / 4, (b.y + u.z) / s, (b.x - r.z) / s];
    } else {
      const s = 2 * Math.sqrt(1 + b.z - r.x - u.y);
      q = [(b.x + r.z) / s, (b.y + u.z) / s, s / 4, (r.y - u.x) / s];
    }
    return q;
  }

  function frameOf(q) {
    const l = Math.hypot(...q),
      [x, y, z, w] = q.map(e => e / l);
    return {
      r: V(1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)),
      u: V(2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)),
      f: V(-2 * (x * z + y * w), -2 * (y * z - x * w), 2 * (x * x + y * y) - 1),
    };
  }

  Object.assign(Takraw, {
    V,
    add,
    sub,
    mul,
    dot,
    cross,
    len,
    hlen,
    norm,
    mix,
    perp,
    UP,
    flat,
    dirOf,
    rightOf,
    yawOf,
    clamp,
    lerp,
    smooth,
    wrap,
    herm1,
    herm,
    spin,
    keyAt,
    inWay,
    qdot,
    quatOf,
    frameOf,
  });
})();
