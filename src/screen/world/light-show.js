// スタジアムの光の演出：照明の塔のまぶしさと、夜空へのびてゆっくり首を振る色の光。どちらもカメラのほうを向く1枚の板で、まとめて1回で描く
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;

  // len = 光の長さ（m）、w = 根もとと先の太さ、a = 濃さ
  const BEAM = { len: 17, w: [0.09, 1.5], a: 0.34 };
  const HUES = [
    [0.15, 0.85, 1],
    [0.85, 0.2, 1],
    [0.25, 0.4, 1],
    [0.1, 1, 0.55],
  ];

  // 明るさだけを足す。画面の奥行きの目印（アルファ）には書かない
  const add = (vert, frag, uniforms) =>
    new T3.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T3.DoubleSide,
      blending: T3.CustomBlending,
      blendSrc: T3.OneFactor,
      blendDst: T3.OneFactor,
      blendSrcAlpha: T3.ZeroFactor,
      blendDstAlpha: T3.OneFactor,
      vertexShader: vert,
      fragmentShader: `${frag.replace('// 色', '#include <tonemapping_fragment>\n#include <colorspace_fragment>')}`,
    });

  // halo・beam = 置く場所の列（halo の4つ目は大きさ）
  function makeShow(g, lite, u, { halo, beam }) {
    const put = (list, m, attrs) => {
      const q = new T3.InstancedBufferGeometry(),
        p = new T3.PlaneGeometry(2, 1);
      p.translate(0, 0.5, 0);
      q.setIndex(p.index);
      q.setAttribute('position', p.attributes.position);
      q.setAttribute(
        'at',
        new T3.InstancedBufferAttribute(new Float32Array(list.flatMap(v => v.slice(0, 3))), 3)
      );
      for (const [k, n, v] of attrs)
        q.setAttribute(k, new T3.InstancedBufferAttribute(new Float32Array(v), n));
      q.instanceCount = list.length;
      const o = new T3.Mesh(q, m);
      o.frustumCulled = false;
      o.userData.flat = true;
      g.add(o);
    };
    put(
      halo,
      add(
        `attribute vec3 at; attribute float size; varying vec2 q;
 void main() { q = vec2( position.x, position.y * 2. - 1. ); vec4 v = modelViewMatrix * vec4( at, 1. ); v.xy += q * size; v.z += 1.2; gl_Position = projectionMatrix * v; }`,
        `varying vec2 q;
 void main() { float r = length( q ), k = max( 0., 1. - r ); gl_FragColor = vec4( vec3( .72, .84, 1. ) * ( k * k * .3 + pow( k, 7. ) * 1.6 ), 0. );\n// 色\n}`,
        {}
      ),
      [['size', 1, halo.map(v => v[3])]]
    );
    put(
      beam,
      add(
        `attribute vec3 at, hue; attribute float ph; uniform float uT, uC; varying vec2 q; varying vec3 vH;
 void main() { q = position.xy; vH = hue * ( 1. + .8 * uC );
 vec3 dir = normalize( vec3( .1 + .32 * sin( uT * .31 + ph * 2.3 ), 1., .85 * sin( uT * .42 + ph ) ) ), c = at + dir * position.y * ${BEAM.len.toFixed(1)}, side = normalize( cross( dir, cameraPosition - c ) );
 gl_Position = projectionMatrix * viewMatrix * vec4( c + side * position.x * mix( ${BEAM.w[0]}, ${BEAM.w[1]}, position.y ), 1. ); }`,
        `varying vec2 q; varying vec3 vH;
 void main() { float e = 1. - abs( q.x ), l = 1. - q.y; gl_FragColor = vec4( vH * ( e * e * l * l * ${BEAM.a} + smoothstep( .05, 0., q.y ) * e * .9 ), 0. );\n// 色\n}`,
        { uT: u.t, uC: u.c }
      ),
      [
        ['ph', 1, beam.map((_, i) => i * 1.9)],
        ['hue', 3, beam.flatMap((_, i) => HUES[i % HUES.length])],
      ]
    );
  }

  Object.assign(View, { makeShow });
})();
