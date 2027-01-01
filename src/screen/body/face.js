// 顔の表情：口を開けて叫ぶ・口のはしを上げ下げ・目を細める・眉。頭の網目を、描くときに動かすだけなので軽い
(() => {
  'use strict';
  const T3 = self.THREE;
  const Human = self.Human;
  if (!T3) return;
  const { clamp, smooth, BONES } = Human; // screen/body/bones.js
  const { D, arr, SKIN, skinGeo } = Human; // screen/body/model.js

  // もとの顔（0番）の寸法（m）。網目の並びは6つの顔で同じなので、ここで決めた割りふりを全員で使う
  const LIP = { y: 1.569, half: 0.0218, z: 0.112, u: 0.909 }; // 口の線の高さ、口の幅の半分、くちびるの奥行き、上下のくちびるの境（絵の座標）
  const CORNER = 0.42; // 口を開けたとき、口のはしがあごについていく割合
  const HINGE = [1.6, 0.02]; // あごの関節の [高さ, 前]
  const bell = (x, w) => Math.exp(-((x / w) ** 2));

  // 目と眉のまわり：[細める, 眉の内側, 眉の外側]。dx・dy = 目のまん中から見た場所
  function eyes(x, dy) {
    const by = smooth(0.003, 0.009, dy) * smooth(0.036, 0.018, dy);
    return [
      -clamp((dy + 0.0015) / 0.006, -1, 1) * bell(x - 0.0287, 0.02) * smooth(0.018, 0.007, Math.abs(dy)),
      bell(x - 0.013, 0.012) * by,
      bell(x - 0.04, 0.015) * by,
    ];
  }

  // 口の中は、奥が開いたままの筒なので、上のふちと下のふちを三角形でつないで、ふさぐ
  function close(p, nz, uv, index) {
    const key = i => [0, 1, 2].map(j => Math.round(p[i * 3 + j] * 1e5)).join(),
      near = i => Math.abs(p[i * 3 + 1] - LIP.y) < 0.008 && p[i * 3 + 2] > 0.1 && Math.abs(p[i * 3]) < 0.03,
      edge = new Map();
    for (let t = 0; t < index.length; t += 3) {
      const T = [index[t], index[t + 1], index[t + 2]];
      if (!T.every(near)) continue;
      T.forEach((a, j) => {
        const b = T[(j + 1) % 3],
          k = [key(a), key(b)].sort().join('|');
        edge.set(k, edge.has(k) ? null : [a, b]);
      });
    }
    const row = [new Map(), new Map()]; // 上のふち、下のふち
    for (const e of edge.values())
      for (const i of e || [])
        if (inLip(p, i) && nz[i * 4 + 2] < 0) row[uv[i * 2] / 65535 > LIP.u ? 1 : 0].set(key(i), i);
    const [U, L] = row.map(r => [...r.values()].sort((a, b) => p[a * 3] - p[b * 3])),
      add = [];
    for (let u = 0, l = 0; u < U.length - 1 || l < L.length - 1;) {
      const up = l === L.length - 1 || (u < U.length - 1 && p[U[u + 1] * 3] < p[L[l + 1] * 3]);
      add.push(L[l], up ? U[u + 1] : L[l + 1], U[u]);
      if (up) u++;
      else l++;
    }
    const out = new index.constructor(index.length + add.length);
    out.set(index);
    out.set(add, index.length);
    return out;
  }
  const inLip = (p, i) =>
    Math.abs(p[i * 3 + 1] - LIP.y) < 0.006 && Math.abs(p[i * 3]) < LIP.half + 0.001 && p[i * 3 + 2] > LIP.z;

  // 皮ふ：fa = [あご, 上の歯, 口の奥, 上くちびる]、fb = [口のはし, 細める, 眉の内側, 眉の外側]
  {
    const g = skinGeo(0),
      p = g.attributes.position.array,
      uv = arr('skin.uv'),
      si = arr('skin.si'),
      n = p.length / 3,
      fa = new Uint8Array(n * 4),
      fb = new Int8Array(n * 4),
      nz = g.attributes.normal.array;
    for (let i = 0; i < n; i++) {
      const X = Math.abs(p[i * 3]),
        y = p[i * 3 + 1],
        z = p[i * 3 + 2];
      if (y < 1.49 || z < 0) continue;
      const eye = /^eye/.test(BONES[si[i * 4]]);
      if (eye) continue;
      const u = uv[i * 2] / 65535,
        o = X < LIP.half ? Math.sqrt(1 - (X / LIP.half) ** 2) : 0,
        lip = inLip(p, i),
        low = lip ? u > LIP.u : y < LIP.y,
        line =
          X < LIP.half
            ? low
              ? CORNER + (1 - CORNER) * o
              : CORNER * (1 - o)
            : CORNER * smooth(0.07, 0.022, X);
      let jaw = low
        ? line + (1 - line) * smooth(0, 0.024, LIP.y - y)
        : line * (1 - smooth(0, 0.03, y - LIP.y));
      jaw *= smooth(0.01, 0.07, z) * smooth(1.498, 1.53, y);
      const back = lip && nz[i * 4 + 2] < 0; // くちびるの裏側の折り目
      fa.set(
        [
          jaw,
          back && !low ? Math.sqrt(o) : 0,
          back && low ? Math.sqrt(o) : 0,
          low ? 0 : o * smooth(0.02, 0, y - LIP.y),
        ].map(q => Math.round(255 * clamp(q, 0, 1))),
        i * 4
      );
      const front = smooth(0.06, 0.09, z),
        cor =
          bell(X - 0.0235, 0.011) * bell(y - LIP.y, 0.011) +
          0.55 * bell(X - 0.036, 0.015) * bell(y - 1.594, 0.014),
        e = eyes(X, y - D.eyes[0][0][1]);
      fb.set(
        [cor, ...e].map(q => Math.round(127 * clamp(q * front, -1, 1))),
        i * 4
      );
    }
    SKIN.i = new T3.BufferAttribute(close(p, nz, uv, g.index.array), 1);
    g.dispose();
    SKIN.fa = new T3.BufferAttribute(fa, 4, true);
    SKIN.fb = new T3.BufferAttribute(fb, 4, true);
  }

  // 髪の網目のうち、眉とまつげ。ey = その頭の、目の高さ
  function brows(p, ey) {
    const n = p.length / 3,
      fb = new Int8Array(n * 4);
    for (let i = 0; i < n; i++) {
      const z = p[i * 3 + 2];
      if (z < 0.08) continue;
      const e = eyes(Math.abs(p[i * 3]), p[i * 3 + 1] - ey);
      fb.set(
        [0, ...e].map(q => Math.round(127 * clamp(q, -1, 1))),
        i * 4
      );
    }
    return new T3.BufferAttribute(fb, 4, true);
  }

  // uFace = [口を開ける 0〜1, 口のはし -1〜1, 目を細める 0〜1, 眉 -1（怒る）〜1（なげく）]
  const VARS = 'attribute vec4 fb; uniform vec4 uFace;';
  const EYES =
    'transformed.y += uFace.z * fb.y * .0034 + uFace.w * ( fb.z * .0065 - fb.w * .0025 ) + uFace.x * ( fb.z + fb.w ) * .002; transformed.z += uFace.z * abs( fb.y ) * .0012;';
  const MOUTH = `float fo = min( 1., uFace.x * 2. ), sx = sign( position.x );
 transformed.y -= HY; transformed.z -= HZ; transformed.yz = vec2( transformed.y * jw.x - transformed.z * jw.y, transformed.z * jw.x + transformed.y * jw.y ); transformed.y += HY; transformed.z += HZ;
 transformed.y += uFace.x * fa.w * .004 - fo * fa.y * .0085; transformed.z -= fo * ( fa.y * .003 + fa.z * .022 );
 transformed.y += uFace.y * fb.x * .006; transformed.x += sx * max( uFace.y, 0. ) * fb.x * .004; vMo = fa.yz * min( 1., uFace.x * 8. );`
    .replaceAll('HY', HINGE[0].toFixed(3))
    .replaceAll('HZ', HINGE[1].toFixed(3));
  const JAW =
    'float ja = uFace.x * .3 * fa.x; vec2 jw = vec2( cos( ja ), sin( ja ) ); objectNormal.yz = vec2( objectNormal.y * jw.x - objectNormal.z * jw.y, objectNormal.z * jw.x + objectNormal.y * jw.y );';

  const faceSkin = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VARS} attribute vec4 fa; varying vec2 vMo;`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${JAW}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOUTH}\n${EYES}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMo;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, vec3( .7, .66, .58 ), smoothstep( .18, .32, vMo.x ) * .92 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .05, .012, .012 ), smoothstep( .04, .16, vMo.y ) );'
      );
  };
  const faceHair = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${EYES}`);
  };

  Object.assign(Human, { brows, faceSkin, faceHair });
})();
