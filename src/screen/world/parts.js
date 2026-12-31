// 体育館の部品を作る道具：材質、回して作る形、看板の絵
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = (self.TakrawView = {});
  if (!T3) return;

  const V3 = (x, y, z) => new T3.Vector3(x, y, z);
  const mat = (c, r = 0.75, o = {}) => new T3.MeshStandardMaterial({ color: c, roughness: r, ...o });
  const lathe = (pts, seg = 18) =>
    new T3.LatheGeometry(
      pts.map(([y, r]) => new T3.Vector2(r, y)),
      seg
    );
  const rnd = (() => {
    let a = 7;
    return () => {
      a = (a * 16807) % 2147483647;
      return a / 2147483647;
    };
  })();

  // コートのまわりの看板と、天井ぎわの帯の文字
  const SIGN = 'UT sepaktakraw';

  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T3.CanvasTexture(c);
    if (srgb) t.colorSpace = T3.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }

  // 自分で光る面（看板・照明）。k = 明るさ。背景ぼかしの目印もつける
  function led(m, k) {
    m.color.setScalar(k);
    m.onBeforeCompile = s => {
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <opaque_fragment>',
          '#include <opaque_fragment>\ngl_FragColor.a = 1. - .65 * uMark;'
        )
        .replace('#include <common>', '#include <common>\nuniform float uMark;');
      s.uniforms.uMark = self.TakrawLook.FL.uMark;
    };
    m.customProgramCacheKey = () => 'led';
    return m;
  }

  Object.assign(View, { V3, mat, lathe, rnd, SIGN, canvasTex, led });
})();
