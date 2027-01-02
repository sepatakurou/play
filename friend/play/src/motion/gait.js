// 歩く・走る足の運びと、ひざや足首が曲がってよい範囲
(() => {
  'use strict';
  const { clamp, lerp } = Takraw; // core/math.js

  const cyc = s => (s < 2 ? lerp(1.0, 0.76, s / 2) : lerp(0.76, 0.5, clamp((s - 2) / 5, 0, 1)));
  const dutyOf = s => (s < 2 ? lerp(0.62, 0.48, s / 2) : lerp(0.48, 0.28, clamp((s - 2) / 5, 0, 1)));

  // ================= 選手 =================
  const dg = 180 / Math.PI;

  // 描く脚のひねりの範囲（度）
  const LEG = {
    out0: 16 / 57.3,
    out1: 8 / 57.3 /* 立っているとき・走っているときに、つま先を外へ開く角度 */,
    mid: 6,
    in: -18,
    out: 24,
    free: 55,
    bent: 20,
    hipO: 75,
    hipI: -35,
    point: 55,
    flex: 32,
    inv: 28,
    eve: 20,
  };

  // lo〜hi にやわらかく収める
  const easeTo = (e, lo, hi) => {
    const a = Math.abs(e),
      L = e < 0 ? -lo : hi,
      z = 0.6 * L;
    return Math.sign(e) * (a <= z ? a : z + (L - z) * (1 - Math.exp((z - a) / (L - z))));
  };

  // 床すれすれで足を速く運ぶとき：from（m/秒）より速いと、up の割合で上げる。most = 上げる高さの上限（m）
  const DRAG = { from: 1.4, up: 0.016, most: 0.085 };

  Object.assign(Takraw, { cyc, dutyOf, dg, LEG, DRAG, easeTo });
})();
