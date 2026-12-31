// 客席の人
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, lathe, rnd } = View; // screen/world/parts.js

  // 同じ材質の動かない物を 1 つにまとめて、描く回数を減らす

  function bake(scene, list) {
    const P = [],
      N = [],
      U = [],
      I = [],
      v = V3(),
      nm = new T3.Matrix3(),
      a = list[0];
    for (const o of list) {
      o.updateWorldMatrix(true, false);
      nm.getNormalMatrix(o.matrixWorld);
      const g = o.geometry,
        { position: p, normal: n, uv: u } = g.attributes,
        b = P.length / 3;
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
        P.push(v.x, v.y, v.z);
        v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
        N.push(v.x, v.y, v.z);
        U.push(u.getX(i), u.getY(i));
      }
      for (const i of g.index.array) I.push(i + b);
      g.dispose();
      o.removeFromParent();
    }
    const g = new T3.BufferGeometry();
    g.setAttribute('position', new T3.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    const o = new T3.Mesh(g, a.material);
    o.castShadow = a.castShadow;
    o.receiveShadow = a.receiveShadow;
    if (a.userData.flat) o.userData.flat = true;
    scene.add(o);
    return o;
  }

  // 人の形を作る道具。add = 部品を足す、bar = 棒（腕・脚）。k = 部品の番号で、描くときに色を決める。
  // up・sip = その点が、手を上げたとき・飲んだときに動く量
  function sculpt(fine) {
    const P = [],
      N = [],
      K = [],
      U = [],
      Q = [],
      I = [],
      add = (g, k, up, sip) => {
        const b = K.length,
          p = g.attributes.position;
        g.computeVertexNormals();
        P.push(...p.array);
        N.push(...g.attributes.normal.array);
        for (let i = 0; i < p.count; i++) {
          K.push(k);
          U.push(...(up ? up(i) : [0, 0, 0]));
          Q.push(...(sip ? sip(i) : [0, 0, 0]));
        }
        for (const i of g.index.array) I.push(i + b);
        g.dispose();
      };
    const bar = (a, b, r0, r1, k, a2, b2, a3, b3) => {
      const g = new T3.CylinderGeometry(r1, r0, 1, fine ? 6 : 4, 1, true),
        A = V3(...a),
        B = V3(...b),
        d = B.clone().sub(A),
        L = d.length(),
        q = new T3.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
      g.scale(1, L, 1);
      g.translate(0, L / 2, 0);
      g.applyQuaternion(q);
      g.translate(...a);
      const p = g.attributes.position,
        mid = i => V3().fromBufferAttribute(p, i).sub(A).dot(d) / L;
      const t = Array.from({ length: p.count }, (_, i) => mid(i));
      const go = (a2, b2) =>
        a2 && (i => [0, 1, 2].map(j => (a2[j] - a[j]) * (1 - t[i]) + (b2[j] - b[j]) * t[i]));
      add(g, k, go(a2, b2), go(a3, b3));
    };
    return { add, bar, shape: { P, N, K, U, Q, I } };
  }

  // 観客：胴・腕・脚・頭・髪・いすを 1 人分の形にまとめ、席のかたまりごとに 1 回で描く（写らないかたまりは描かない）

  function person(fine) {
    const { add, bar, shape } = sculpt(fine);
    const n = fine ? 10 : 6,
      body = lathe(
        [
          [0.4, 0.02],
          [0.42, 0.17],
          [0.62, 0.165],
          [0.86, 0.205],
          [0.96, 0.185],
          [1.02, 0.055],
        ],
        n
      );
    body.scale(1, 1, 0.6);
    add(body, 0);
    for (const s of [-1, 1]) {
      const S0 = [s * 0.19, 0.93, 0],
        E = [s * 0.25, 0.67, 0.06],
        H = [s * 0.11, 0.56, 0.32],
        E2 = [s * 0.31, 1.16, 0.08],
        H2 = [s * 0.24, 1.5, 0.1];
      bar(S0, E, 0.055, 0.046, 0, S0, E2);
      bar(E, H, 0.04, 0.034, 1, E2, H2);
      bar([s * 0.08, 0.47, 0.02], [s * 0.11, 0.49, 0.42], 0.082, 0.066, 4);
      bar([s * 0.11, 0.5, 0.41], [s * 0.11, 0.02, 0.38], 0.06, 0.048, 4);
    }
    const head = new T3.SphereGeometry(0.1, fine ? 10 : 7, fine ? 8 : 5);
    head.scale(0.88, 1.2, 1);
    head.translate(0, 1.15, 0.02);
    add(head, 1);
    const cap = new T3.SphereGeometry(0.108, fine ? 10 : 7, fine ? 5 : 3, 0, 7, 0, 1.6);
    cap.rotateX(-0.35);
    cap.scale(0.9, 1.2, 1);
    cap.translate(0, 1.165, 0.01);
    add(cap, 2);
    for (const [w, h, d, y, z] of [
      [0.46, 0.05, 0.4, 0.36, 0.02],
      [0.46, 0.42, 0.05, 0.6, -0.2],
    ]) {
      const g = new T3.BoxGeometry(w, h, d);
      g.translate(0, y, z);
      add(g, 5);
    }
    return shape;
  }

  // ppl = [x, 高さ, z, 向き, いるか, かたまりの番号, 背の高さの倍率] の列。
  // o = 体育館とちがう人のとき（screen/world/folk.js）：shape 形、shirts・pants 色、tint・move 描き方の式
  function seated(scene, m, ppl, u, fine, o = {}) {
    const { P, N, K, U, Q, I } = o.shape || person(fine),
      c = new T3.Color(),
      sets = [],
      d = new T3.Object3D(),
      shirts = o.shirts || [
        0xe9e4d6, 0xc2452c, 0xf1bd3a, 0x2f6fb5, 0x22272b, 0x8fb7c9, 0xd98a5a, 0x5b6f5a, 0xf5f2ea, 0x39414a,
        0x1f6d5e, 0x9b9a94,
      ],
      sk = [0xb97b55, 0xe0b18d, 0x9d6642, 0xcf9a74],
      hairs = [0x17110f, 0x2b1d15, 0x3a2c24, 0x0f0f10, 0x54504c],
      pants = o.pants || [0x20242c, 0x2c3645, 0x3b352e, 0x17191c, 0x5b5648];
    const pick = (l, k) =>
      c
        .set(l[(rnd() * l.length) | 0])
        .multiplyScalar(k * (0.8 + rnd() * 0.35))
        .toArray();
    for (const p of ppl)
      (sets[p[5]] ||= []).push({
        p,
        s: p[4] ? (0.92 + rnd() * 0.16) * (p[6] || 1) : 0,
        a: pick(shirts, o.shirts ? 0.9 : 0.5),
        b: pick(sk, 0.8),
        c: pick(hairs, 1),
        e: pick(pants, 0.9),
        f: rnd(),
      });
    const f0 = m.onBeforeCompile;
    m.onBeforeCompile = s => {
      f0.call(m, s);
      s.uniforms.uT = u.t;
      s.uniforms.uC = u.c;
      s.uniforms.uB = u.b;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          (s.vertexShader.includes('uniform float uT, uC;')
            ? '#include <common>'
            : '#include <common>\nuniform float uT, uC;') +
            (o.move ? '\nattribute vec3 sip;' : '') +
            '\nuniform vec2 uB; attribute float part; attribute vec2 tall; attribute vec3 skinC, hairC, legC, up;'
        )
        .replace(
          '#include <color_vertex>',
          '#include <color_vertex>\nvColor = ' +
            (o.tint ||
              'part < .5 ? instanceColor : part < 1.5 ? skinC : part < 2.5 ? hairC : part < 4.5 ? legC : vec3( .012, .06, .052 )') +
            ';'
        )
        .replace(
          '#include <project_vertex>',
          (o.move ||
            'if ( part < 4.5 ) { float ph = instanceMatrix[3][0] * 7. + instanceMatrix[3][2] * 13., go = smoothstep( .1, .55, uC * ( .55 + tall.y * .9 ) ), hand = max( go * ( .92 + .08 * sin( uT * 11. + ph ) ), uB.x * step( .22, fract( ph * .37 ) ) * ( .7 + .3 * uB.y ) ); transformed += up * hand; transformed.xz *= .94 + tall.y * .12; transformed *= tall.x; if ( part < 2.5 ) { float k = smoothstep( .4, 1.1, position.y ); transformed.x += sin( uT * .7 + ph ) * .02 * k; transformed.z += ( tall.y - .5 ) * .12 * k; } transformed.y += max( 0., sin( uT * 9. + ph ) ) * .16 * go; }') +
            '\n#include <project_vertex>'
        );
    };
    for (const l of sets) {
      if (!l) continue;
      const g = new T3.BufferGeometry(),
        at3 = k => new T3.InstancedBufferAttribute(new Float32Array(l.flatMap(p => p[k])), 3);
      g.setAttribute('position', new T3.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3));
      g.setAttribute('up', new T3.Float32BufferAttribute(U, 3));
      g.setAttribute('part', new T3.Float32BufferAttribute(K, 1));
      if (o.move) g.setAttribute('sip', new T3.Float32BufferAttribute(Q, 3));
      g.setIndex(I);
      g.setAttribute(
        'tall',
        new T3.InstancedBufferAttribute(new Float32Array(l.flatMap(p => [p.s, p.f])), 2)
      );
      g.setAttribute('skinC', at3('b'));
      g.setAttribute('hairC', at3('c'));
      g.setAttribute('legC', at3('e'));
      const w = new T3.InstancedMesh(g, m, l.length);
      w.instanceColor = at3('a');
      l.forEach(({ p }, i) => {
        d.position.set(p[0], p[1], p[2]);
        d.rotation.y = p[3] + (rnd() - 0.5) * 0.3;
        d.updateMatrix();
        w.setMatrixAt(i, d.matrix);
      });
      const x = new T3.Box3().setFromPoints(l.map(({ p }) => V3(p[0], p[1] + 0.7, p[2])));
      w.boundingSphere = x.getBoundingSphere(new T3.Sphere());
      w.boundingSphere.radius += 1;
      // 床の映り込みには描かない
      w.userData.flat = true;
      scene.add(w);
    }
  }

  Object.assign(View, { bake, seated, sculpt });
})();
