// 体とボールのすき間：足・もも・頭が、ボールに本当に触れているかを測る
(() => {
  'use strict';
  const { R, FR, HEEL, TOE, AX, HR, REACH, TH } = Takraw; // core/constants.js
  const { add, sub, dot, len, hlen, perp, clamp } = Takraw; // core/math.js

  // ---- 隙間の測り方：足はかかと〜つま先のカプセル、頭は球 ----

  function footGap(ank, a, u, ball) {
    const o = add(ank, u, -AX),
      h = add(o, a, HEEL),
      t = clamp(dot(sub(ball, h), a), 0, TOE - HEEL);
    return len(sub(ball, add(h, a, t))) - FR - R;
  }

  const thighGap = (h, k, ball) => {
    const d = sub(k, h),
      t = clamp(dot(sub(ball, h), d) / dot(d, d), 0, 1);
    return len(sub(ball, add(h, d, t))) - TH - R;
  };
  const headGap = (h, ball) => len(sub(ball, h)) - HR - R;

  function footSpec(B, n, a, q, shin) {
    const u = perp(shin, a),
      c = add(B, n, -(R + FR));
    return { n, a, u, ank: add(add(c, a, -q), u, AX), hit: add(B, n, -R) };
  }

  const capAt = (hip, ank) => {
    const h = hlen(sub(hip, ank));
    return h < REACH ? ank.y + Math.sqrt(REACH * REACH - h * h) - 0.003 : 0.66;
  };

  Object.assign(Takraw, { footGap, thighGap, headGap, footSpec, capAt });
})();
