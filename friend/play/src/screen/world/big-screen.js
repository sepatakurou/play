// スタジアムの大きな画面：いまの得点を出す。点が動いたときだけ描き直す
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { SIGN, canvasTex, led } = View; // screen/world/parts.js

  // 左右の得点の色 [数字の上, 数字の下, 光]
  const SIDE = [
    ['#ffb199', '#ff3d1f', '#ff4326'],
    ['#a9d4ff', '#2f86ff', '#2470e8'],
  ];

  function makeScreen(g, [x, y, z], [w, h]) {
    let c = null;
    const tex = canvasTex(768, 350, k => (c = k)),
      face = new T3.Mesh(new T3.PlaneGeometry(w, h), led(new T3.MeshBasicMaterial({ map: tex }), 0.85)),
      back = new T3.Mesh(
        new T3.BoxGeometry(w + 0.3, h + 0.3, 0.2),
        new T3.MeshBasicMaterial({ color: 0x05070f })
      );
    face.position.set(x, y, z);
    back.position.set(x + 0.14, y, z);
    face.rotation.y = back.rotation.y = -Math.PI / 2;
    face.userData.flat = true;
    g.add(back, face);
    let was = '';
    // a・b = 自分と相手の得点
    return (a, b) => {
      const key = a + '-' + b;
      if (key === was) return;
      was = key;
      const W = 768,
        H = 350;
      const v = c.createLinearGradient(0, 0, 0, H);
      v.addColorStop(0, '#0a1040');
      v.addColorStop(1, '#04061c');
      c.fillStyle = v;
      c.fillRect(0, 0, W, H);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      SIDE.forEach(([hi, lo, glow], i) => {
        const x = i ? 566 : 202,
          r = c.createRadialGradient(x, 140, 10, x, 140, 230),
          n = c.createLinearGradient(0, 60, 0, 215);
        r.addColorStop(0, glow + '70');
        r.addColorStop(1, glow + '00');
        c.fillStyle = r;
        c.fillRect(i ? W / 2 : 0, 0, W / 2, H);
        n.addColorStop(0, hi);
        n.addColorStop(1, lo);
        c.fillStyle = n;
        c.font = 'italic 800 230px Kanit,sans-serif';
        c.fillText([a, b][i], x, 148, 300);
        c.fillStyle = lo;
        c.fillRect(i ? W - 14 : 0, 0, 14, H - 72);
      });
      c.fillStyle = '#ffffff66';
      c.fillRect(W / 2 - 26, 136, 52, 12);
      c.fillStyle = '#ffc21a';
      c.fillRect(0, H - 72, W, 72);
      c.fillStyle = '#0b102c';
      c.font = 'italic 800 52px Kanit,"M PLUS 1",sans-serif';
      c.fillText(SIGN, W / 2, H - 33, 620);
      tex.needsUpdate = true;
    };
  }

  Object.assign(View, { makeScreen });
})();
