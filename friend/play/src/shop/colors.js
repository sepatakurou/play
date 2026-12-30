// 色と小さな絵の道具
(() => {
  'use strict';
  const Wear = (self.TakrawWear = {});

  const $c = (w, h = w) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const rgb = h => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
  const css = h => '#' + h.toString(16).padStart(6, '0');
  const cl = v => (v < 0 ? 0 : v > 1 ? 1 : v);

  Object.assign(Wear, { $c, rgb, css, cl });
})();
