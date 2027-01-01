// しぐさの計算の道具
(() => {
  'use strict';
  const I = self.Takraw.IDX;
  const LifeKit = (self.TakrawLife = {});

  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smooth = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };
  const ease = x => x * x * (3 - 2 * x);
  const damp = (r, dt) => 1 - Math.exp(-r * dt);
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const len = a => Math.hypot(a[0], a[1], a[2]);
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => {
    const l = len(a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const perp = (a, n) => norm(add(a, n, -dot(a, n)));
  // ひざの向き：腰から足首への線（n）に対して、ひざがどちらへ出ているか。脚が伸びきりに近いと向きが決まらず裏返るので、前（f）を足して支える
  const kneeOf = (k, n, f) => {
    const r = add(k, n, -dot(k, n)),
      q = 1 - Math.min(1, len(r) / 0.1);
    return norm(add(r, add(f, n, -dot(f, n)), 0.08 * q));
  };
  const UP = [0, 1, 0];
  const spin = (v, n, a) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      x = cross(n, v),
      d = dot(n, v) * (1 - c);
    return [v[0] * c + x[0] * s + n[0] * d, v[1] * c + x[1] * s + n[1] * d, v[2] * c + x[2] * s + n[2] * d];
  };
  const get = (F, n) => {
    const i = I[n];
    return [F[i], F[i + 1], F[i + 2]];
  };
  const put = (F, n, v) => {
    const i = I[n];
    F[i] = v[0];
    F[i + 1] = v[1];
    F[i + 2] = v[2];
  };
  const yaw = v => Math.atan2(v[0], v[2]);
  const wrap = a => a - TAU * Math.round(a / TAU);
  const p3 = v => [v.x, v.y, v.z];
  const TOP = ['che', 'nec', 'hea', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR'];
  const DIRS = ['cheF', 'heaF', 'heaU'];
  const SIDE = [
    ['L', 1],
    ['R', -1],
  ];

  Object.assign(LifeKit, {
    TAU,
    clamp,
    smooth,
    ease,
    damp,
    add,
    sub,
    dot,
    len,
    mix,
    cross,
    norm,
    perp,
    kneeOf,
    UP,
    spin,
    get,
    put,
    yaw,
    wrap,
    TOP,
    DIRS,
    SIDE,
  });
})();
