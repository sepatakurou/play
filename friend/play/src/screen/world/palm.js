// ヤシの木：屋外とスタジアムのまわりに立つ
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, rnd, canvasTex } = View; // screen/world/parts.js
  const { bake } = View; // screen/world/crowd.js

  // far = 遠くの物の材質を作る道具、list = [x, z, 高さ] の列、色 = 葉の軸・葉・葉の影・幹
  function palms(g, lite, far, list, [rib, leaf, dark, bark] = ['#5c8a3c', '#4a7a34', '#3a6430', 0x6b4f3a]) {
    const leafT = canvasTex(64, 256, (c, w, h) => {
        c.clearRect(0, 0, w, h);
        c.strokeStyle = rib;
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(w / 2, 0);
        c.lineTo(w / 2, h);
        c.stroke();
        for (let y = 4; y < h - 6; y += 8) {
          const l = w * 0.5 * Math.min(1, (h - y) / 60) * Math.min(1, 0.45 + (h - y) / h);
          c.strokeStyle = y % 16 ? leaf : dark;
          c.lineWidth = 5.5;
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(w / 2, h - y);
            c.lineTo(w / 2 + s * l, h - y - 14);
            c.stroke();
          }
        }
      }),
      leafM = far(0xffffff, { map: leafT, alphaTest: 0.4, side: T3.DoubleSide }),
      barkM = far(bark),
      leaves = [],
      barks = [];
    for (const [x, z, h] of list) {
      const lean = (rnd() - 0.5) * 0.9,
        dir = rnd() * 7;
      let p = V3(x, 0, z);
      for (let i = 0; i < 4; i++) {
        const q = V3(
            x + Math.cos(dir) * lean * ((i + 1) / 4) ** 2,
            (h * (i + 1)) / 4,
            z + Math.sin(dir) * lean * ((i + 1) / 4) ** 2
          ),
          d = q.clone().sub(p),
          o = new T3.Mesh(
            new T3.CylinderGeometry(0.15 - i * 0.02, 0.18 - i * 0.02, d.length(), 6, 1, true),
            barkM
          );
        o.position.copy(p).addScaledVector(d, 0.5);
        o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
        g.add(o);
        barks.push(o);
        p = q;
      }
      const n = lite ? 9 : 13;
      for (let i = 0; i < n; i++) {
        const l = 2.5 + rnd() * 0.9,
          G = new T3.PlaneGeometry(1.15, l, 1, 4),
          a = G.attributes.position,
          up = 0.2 + rnd() * 0.75;
        for (let k = 0; k < a.count; k++) {
          const t = a.getY(k) / l + 0.5,
            w = a.getX(k);
          a.setXYZ(k, w, up * l * t - l * 0.85 * t * t - Math.abs(w) * 0.25, l * t * (1 - 0.18 * t));
        }
        G.computeVertexNormals();
        const o = new T3.Mesh(G, leafM);
        o.position.copy(p);
        o.rotation.y = (i / n) * 6.283 + rnd() * 0.4;
        g.add(o);
        leaves.push(o);
      }
    }
    bake(g, leaves);
    bake(g, barks);
  }

  Object.assign(View, { palms });
})();
