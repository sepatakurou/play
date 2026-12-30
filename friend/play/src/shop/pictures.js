// ユニフォームの色を塗りかえる、選ぶ画面の小さな絵を描く
(() => {
  'use strict';
  const Wear = self.TakrawWear;
  const { $c, rgb, css, cl } = Wear; // shop/colors.js
  const { poly, ART, UNI } = Wear; // shop/uniforms.js
  const { shade } = Wear; // shop/trails.js

  // もとの絵の、しわ・ぬい目・ふちどりはそのままに、色だけを入れかえる
  let sheet = null;
  let made = '';

  function paint(im, o) {
    if (o === UNI[0]) return im;
    if (made === o.id) return sheet;
    sheet ||= $c(1024);
    const W = 1024,
      x = sheet.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0, W, W);
    const P = x.getImageData(0, 0, W, W),
      d = P.data,
      mc = $c(1024),
      m = mc.getContext('2d', { willReadFrequently: true });
    m.fillStyle = '#000';
    m.fillRect(0, 0, W, W);
    if (o.art) ART[o.art](m, '#ff0000', '#00ff00');
    const M = m.getImageData(0, 0, W, 430).data,
      A = rgb(o.base),
      Q = rgb(o.a ?? o.base),
      B = rgb(o.b ?? o.base),
      T = rgb(o.trim),
      L = rgb(o.low),
      H = rgb(o.hem ?? 0xf4f1e8),
      S = rgb(o.shoe ?? 0xf6c12f),
      K = rgb(o.sock ?? 0xf4f1e8);
    for (let y = 0, i = 0; y < W; y++)
      for (let u = 0; u < W; u++, i += 4) {
        const r = d[i],
          g = d[i + 1],
          b = d[i + 2],
          red = cl(((r - g) / (r + 1) - 0.12) / 0.5); /* 赤い所（白い所は 0） */
        if (y < 430) {
          const q = M[i] / 255,
            p = M[i + 1] / 255,
            w = r / (244 - 43 * red);
          for (let j = 0; j < 3; j++) {
            const c = A[j] + (Q[j] - A[j]) * q;
            d[i + j] = (c + (B[j] - c) * p + (T[j] - c - (B[j] - c) * p) * red) * w;
          }
        } else if (y < 749) {
          const w = r / (244 - 43 * red);
          for (let j = 0; j < 3; j++) d[i + j] = (H[j] + (L[j] - H[j]) * red) * w;
        } else if (u > 298 && u < 506 && y < 956) {
          const w = r / (244 - 43 * red);
          for (let j = 0; j < 3; j++) d[i + j] = (K[j] + (T[j] - K[j]) * red) * w;
        }

        // くつの黄色い所だけ
        else {
          const y1 = cl(((r - b) / (r + 1) - 0.3) / 0.3),
            w = r / 246;
          for (let j = 0; j < 3; j++) d[i + j] += (S[j] * w - d[i + j]) * y1;
        }
      }
    x.putImageData(P, 0, 0);
    made = o.id;
    return sheet;
  }

  // 選ぶ画面の小さな絵

  function thumb(slot, o) {
    if (slot === 'man') {
      const i = new Image(144, 144);
      i.alt = '';
      i.src = (Array.isArray(o.face) ? o.face[Wear.pos] : o.face) || 'data:,';
      return i;
    }
    const c = $c(144, 96),
      x = c.getContext('2d');
    x.lineJoin = 'round';
    if (slot === 'uni') {
      const sh = [
          [50, 8],
          [61, 15],
          [83, 15],
          [94, 8],
          [122, 24],
          [112, 45],
          [100, 40],
          [100, 90],
          [44, 90],
          [44, 40],
          [32, 45],
          [22, 24],
        ],
        path = () => {
          x.beginPath();
          sh.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
          x.closePath();
        };
      x.save();
      path();
      x.clip();
      x.fillStyle = css(o.base);
      x.fillRect(0, 0, 144, 96);
      if (o.art) {
        x.save();
        x.translate(72 - 185 * 0.17, 5);
        x.scale(0.17, 0.205);
        const a = css(o.a),
          b = css(o.b ?? o.a);
        x.beginPath();
        x.rect(0, 0, 370, 440);
        x.clip();
        ART[o.art](x, a, b);
        x.restore();
        if (o.arm || o.art === 'sleeve') {
          x.fillStyle = css(o.arm ?? o.a);
          poly(x, [
            [50, 0],
            [44, 44],
            [0, 60],
            [0, 0],
          ]);
          poly(x, [
            [94, 0],
            [100, 44],
            [144, 60],
            [144, 0],
          ]);
        }
      }
      x.restore();
      x.strokeStyle = css(o.trim);
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(52, 9);
      x.quadraticCurveTo(72, 27, 92, 9);
      x.stroke();
      x.fillStyle = css(o.num);
      x.font = '800 26px "M PLUS 1",sans-serif';
      x.textAlign = 'center';
      x.fillText('7', 72, 56);
    } else {
      const n = 46;
      for (let i = n; i >= 0; i--) {
        const t = i / n,
          [r, g, b] = shade(o, t);
        x.fillStyle = `rgba(${r},${g},${b},${Math.min(1, o.k * 1.25) * (1 - t) ** 1.1})`;
        x.beginPath();
        x.arc(112 - t * 100, 34 + Math.sin(t * 2.2) * 30 + t * 8, 15 * (1 - t * 0.85), 0, 7);
        x.fill();
      }
      x.fillStyle = '#f0b52a';
      x.beginPath();
      x.arc(112, 34, 15, 0, 7);
      x.fill();
      x.strokeStyle = '#8a5a10';
      x.lineWidth = 2.5;
      for (const a of [-0.5, 0.55, 1.6]) {
        x.beginPath();
        x.ellipse(112, 34, 15, 5.5, a, 0, 7);
        x.stroke();
      }
    }
    return c;
  }

  Object.assign(Wear, { paint, thumb });
})();
