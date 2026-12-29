// 体の向き：立った姿勢から技の形へ、なめらかに回す
(() => {
  'use strict';
  const { UP, dirOf, keyAt, qdot, quatOf, frameOf } = Takraw; // core/math.js

  const YQ0 = quatOf(UP, dirOf(0));
  const YQS = (() => {
    const q = quatOf(UP, dirOf(1)),
      [, a, , b] = YQ0,
      c = Math.cos(0.5),
      s = Math.sin(0.5);
    return Math.abs((a * c + b * s) * q[1] + (b * c - a * s) * q[3]) > 0.999 ? 1 : -1;
  })();

  // まっすぐ立って y を向く姿勢。向きが続く限り符号も続く

  function yawQ(y) {
    const c = Math.cos(y / 2),
      s = Math.sin(y / 2) * YQS;
    return [0, YQ0[1] * c + YQ0[3] * s, 0, YQ0[3] * c - YQ0[1] * s];
  }

  // 立った姿勢から技の形へ。回る向きは最初に決め、途中で逆回りに切り替えない

  function turnMix(A, y, q, w) {
    if (!A.qs) A.qs = qdot(yawQ(A.yaw0 + A.dYaw), keyAt(A.ori, A.G ? A.ori[0][0] : 0)) < 0 ? -1 : 1;
    return frameOf(yawQ(y).map((e, i) => e * A.qs * (1 - w) + q[i] * w));
  }

  Object.assign(Takraw, { turnMix });
})();
