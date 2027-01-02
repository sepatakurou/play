// 体の形と絵：1枚につながった皮ふと服
(() => {
  'use strict';
  const T3 = self.THREE;
  const I = self.Takraw.IDX;
  const Human = self.Human;
  if (!T3) return;
  const { V, clamp, smooth, BONES } = Human; // screen/body/bones.js

  const D = self.HumanData;
  const { arr } = Human; // screen/body/unpack.js
  const posOf = n => {
    const a = arr(n),
      f = new Float32Array(a.length);
    for (let i = 0; i < a.length; i++) f[i] = a[i] / 20000 + (i % 3 === 1 ? 0.9 : 0);
    return f;
  };
  const wait = [];
  const img = name => {
    const i = new Image();
    wait.push(
      new Promise((ok, no) => {
        i.onload = ok;
        i.onerror = () => no(new Error('絵が読めない'));
      })
    );
    i.src = `${D.at}${name}.webp`;
    return i;
  };
  // 3D に貼る絵。Chrome（Android）では、ほどくのを別の所でやってもらう（ふつうに貼ると、最初の1コマで待つ）。ほかのブラウザは、上下の返しなどの扱いがちがうので、ふつうに貼る
  const BIT = /Chrome\//.test(navigator.userAgent) && self.createImageBitmap;
  const tex = (name, srgb) => {
    const t = new T3.Texture();
    if (srgb) t.colorSpace = T3.SRGBColorSpace;
    t.anisotropy = 8;
    const plain = () => {
      t.image = img(name);
      return wait.pop().then(() => (t.needsUpdate = true));
    };
    wait.push(
      BIT
        ? fetch(`${D.at}${name}.webp`)
            .then(r => (r.ok ? r.blob() : Promise.reject(new Error('絵が読めない'))))
            .then(b =>
              createImageBitmap(b, {
                imageOrientation: 'flipY',
                premultiplyAlpha: 'none',
                colorSpaceConversion: 'none',
              })
            )
            .then(i => {
              t.image = i;
              t.flipY = false;
              t.needsUpdate = true;
            })
            .catch(plain)
        : plain()
    );
    return t;
  };
  const TX = { skin: tex('skin', true), hair: tex('hair', true), norm: tex('norm', false) };
  const KITS = [img('kit0'), img('kit1')];
  const attr = (n, k, norm) => new T3.BufferAttribute(arr(n), k, norm);
  const shared = n => ({
    uv: attr(n + '.uv', 2, true),
    si: attr(n + '.si', 4),
    sw: attr(n + '.sw', 4, true),
    i: attr(n + '.i', 1),
  });

  function geo(s, p, n) {
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.BufferAttribute(p, 3));
    g.setAttribute('normal', new T3.BufferAttribute(n, 4, true));
    g.setAttribute('uv', s.uv);
    g.setAttribute('skinIndex', s.si);
    g.setAttribute('skinWeight', s.sw);
    g.setAttribute(
      'ao',
      new T3.BufferAttribute(
        Uint8Array.from({ length: n.length / 4 }, (_, i) => Math.max(0, n[i * 4 + 3]) * 2),
        1,
        true
      )
    );
    // mu = 筋肉、hl = 生え際とサポーター、fa・fb = 表情（face.js）
    for (const k of ['mu', 'hl', 'fa', 'fb']) if (s[k]) g.setAttribute(k, s[k]);
    g.setIndex(s.i);
    return g;
  }

  const SKIN = shared('skin');
  const KITG = geo(shared('kit'), posOf('kit.p'), arr('kit.n'));
  const u8 = (n, f) => {
    const a = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) f(i).forEach((v, j) => (a[i * 4 + j] = Math.round(clamp(v, 0, 1) * 255)));
    return new T3.BufferAttribute(a, 4, true);
  };
  const faceIdx = arr('face.idx');
  const skinP = posOf('skin.p');
  const skinN = arr('skin.n');

  // 服の揺れやすさ：[胴のすそ, そで, 短パンのすそ, 胸（息でふくらむ所）]
  {
    const p = KITG.attributes.position.array,
      v = arr('kit.uv');
    KITG.setAttribute(
      'cl',
      u8(p.length / 3, i => {
        const x = Math.abs(p[i * 3]),
          y = p[i * 3 + 1],
          z = p[i * 3 + 2];
        if (y < 0.5) return [0, 0, 0, 0];
        if (1 - v[i * 2 + 1] / 65535 >= 0.42) return [0, 0, smooth(0.86, 0.63, y), 0];
        const a = ((x - 0.185) * 0.651 - (y - 1.43) * 0.759) / 0.15,
          sl = smooth(0.17, 0.23, x) * smooth(1.27, 1.29, y);
        return [
          smooth(1.2, 0.93, y) * (1 - sl),
          smooth(0.1, 1.05, a) * sl,
          0,
          (1 - sl) * smooth(1.06, 1.2, y) * smooth(1.46, 1.36, y) * (0.45 + 0.55 * smooth(-0.04, 0.08, z)),
        ];
      })
    );
  }

  // 筋肉：[ふくらはぎ, 力こぶ, ひざ上の内側, 前腕]
  {
    const p = arr('skin.p'),
      si = arr('skin.si'),
      sw = arr('skin.sw'),
      at = (n, c) => V(...D.rest.slice(I[n + c], I[n + c] + 3)),
      a = V(),
      d = V(),
      o = V(),
      zone = (P, A, C, t0, w, f, e) => {
        d.subVectors(C, A);
        const L = d.length();
        d.divideScalar(L);
        a.subVectors(P, A);
        const t = a.dot(d) / L;
        o.copy(a)
          .addScaledVector(d, -t * L)
          .normalize();
        return Math.exp(-(((t - t0) / w) ** 2)) * smooth(e, 1, o.dot(f));
      },
      P = V(),
      back = V(0, 0, -1),
      hin = {};
    for (const c of ['L', 'R']) {
      const ua = at('elb', c).sub(at('sho', c)).normalize(),
        fa = at('han', c).sub(at('elb', c)).normalize();
      hin[c] = fa.addScaledVector(ua, -fa.dot(ua)).normalize();
    }
    SKIN.mu = u8(p.length / 3, i => {
      P.set(p[i * 3] / 20000, p[i * 3 + 1] / 20000 + 0.9, p[i * 3 + 2] / 20000);
      const c = P.x > 0 ? 'L' : 'R';
      let leg = 0,
        arm = 0;
      for (let j = 0; j < 4; j++) {
        const n = BONES[si[i * 4 + j]],
          w = sw[i * 4 + j] / 255;
        if (/^(th|sh\d|kne)/.test(n)) leg += w;
        if (/^(ua|fa|elb)/.test(n)) arm += w;
      }
      const H = at('hip', c),
        K = at('kne', c),
        A = at('ank', c),
        S0 = at('sho', c),
        E = at('elb', c),
        W = at('han', c);
      return [
        leg * zone(P, K, A, 0.27, 0.17, back, -0.5),
        arm * zone(P, S0, E, 0.58, 0.22, hin[c], -0.35),
        leg * zone(P, H, K, 0.84, 0.08, V(c === 'L' ? -0.55 : 0.55, 0, 0.83), -0.1),
        arm * zone(P, E, W, 0.22, 0.18, hin[c], -0.6),
      ];
    });
  }

  // 6 人で 1 つの体を使い、頭だけ差しかえる
  const skinGeo = (k, a = posOf(`face${k}.p`), b = arr(`face${k}.n`), wrap, c = arr(`face${k}.h`)) => {
    const p = skinP.slice(),
      n = skinN.slice();
    faceIdx.forEach((v, i) => {
      for (let j = 0; j < 3; j++) {
        p[v * 3 + j] = a[i * 3 + j];
        n[v * 4 + j] = b[i * 4 + j];
      }
    });
    const h = wrap ? new Float32Array(p.length / 3) : new Uint8Array(p.length / 3);
    faceIdx.forEach((v, i) => (h[v] = wrap ? c[i] / 255 : c[i]));
    if (wrap) sleeves(h, wrap);
    return geo({ ...SKIN, hl: new T3.BufferAttribute(h, 1, !wrap) }, p, n);
  };

  // サポーター：黒くする所を、うでや脚の骨にそった長さで決める（生え際を暗くする値を、マイナスにして使うので、描く重さは変わらない。-1 の線がふち）。例 ['fa', 'R', .1, 1]

  function sleeves(h, wrap) {
    const p = arr('skin.p'),
      si = arr('skin.si'),
      sw = arr('skin.sw'),
      at = n => V(...D.rest.slice(I[n], I[n] + 3)),
      P = V(),
      a = V(),
      d = V(),
      LIMB = { ua: ['sho', 'elb'], fa: ['elb', 'han'], th: ['hip', 'kne'], sh: ['kne', 'ank'] };
    for (const [q, c, t0, t1] of wrap) {
      const A = at(LIMB[q][0] + c),
        C = at(LIMB[q][1] + c);
      d.subVectors(C, A);
      const L = d.lengthSq(),
        leg = q === 'th' || q === 'sh',
        re = leg ? /^(th|sh\d|kne)/ : /^(ua|fa|elb)/;
      for (let i = 0; i < h.length; i++) {
        P.set(p[i * 3] / 20000, p[i * 3 + 1] / 20000 + 0.9, p[i * 3 + 2] / 20000);
        if (P.x > 0 !== (c === 'L')) continue;
        let w = 0;
        for (let j = 0; j < 4; j++) if (re.test(BONES[si[i * 4 + j]])) w += sw[i * 4 + j];
        if (w < 128) continue;
        const t = a.subVectors(P, A).dot(d) / L;
        const e = (Math.min(t - t0, t1 - t) * Math.sqrt(L)) / 0.02;
        if (e > -1) h[i] = Math.min(h[i] > 0 ? 0 : h[i], -Math.min(2, 1 + e));
      }
    }
  }

  Object.assign(Human, { D, arr, posOf, wait, TX, KITS, shared, geo, KITG, SKIN, skinGeo });
})();
