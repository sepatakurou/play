// 土ぼこり：ストリートで、足を着いた所・手をついた所・ボールがはねた所から舞う。まとめて1回で描く
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;

  // n = 1回に出す数、size = 大きさ（m）、a = 濃さ
  const PUFF = {
    step: { n: 1, size: 0.32, a: 0.26 },
    land: { n: 6, size: 0.68, a: 0.62 },
    palm: { n: 3, size: 0.54, a: 0.5 },
    ball: { n: 3, size: 0.44, a: 0.5 },
  };
  const MAX = 40;
  const LIFE = 0.95; // 消えるまでの秒

  // u = 時刻（体育館の客席と同じもの）、hard = そこがコンクリートの上か（ほこりは少しだけ）
  function makeDust(g, u, hard) {
    const q = new T3.InstancedBufferGeometry(),
      p = new T3.PlaneGeometry(2, 2);
    q.setIndex(p.index);
    q.setAttribute('position', p.attributes.position);
    const at = new T3.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), // x, y, z, 生まれた時刻
      go = new T3.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); // 流れる向き x, z, 大きさ, 濃さ
    at.array.fill(-99);
    q.setAttribute('at', at);
    q.setAttribute('go', go);
    q.instanceCount = MAX;
    const o = new T3.Mesh(
      q,
      new T3.ShaderMaterial({
        uniforms: { uT: u.t },
        transparent: true,
        depthWrite: false,
        blending: T3.CustomBlending,
        blendSrc: T3.SrcAlphaFactor,
        blendDst: T3.OneMinusSrcAlphaFactor,
        blendSrcAlpha: T3.ZeroFactor,
        blendDstAlpha: T3.OneFactor,
        vertexShader: `attribute vec4 at, go; uniform float uT; varying vec2 q; varying float a;
 void main() { float t = clamp( ( uT - at.w ) / ${LIFE.toFixed(2)}, 0., 1. ), e = 1. - ( 1. - t ) * ( 1. - t ); q = position.xy; a = go.w * ( 1. - t ) * smoothstep( 0., .06, t ) * step( t, .999 );
 float s = go.z * ( .3 + .9 * e ); vec4 v = viewMatrix * vec4( at.xyz + vec3( go.x * e, .05 + .32 * go.z * e, go.y * e ), 1. ); v.xy += q * s * vec2( 1., .72 ); gl_Position = a > 0. ? projectionMatrix * v : vec4( 2., 2., 2., 1. ); }`,
        fragmentShader: `varying vec2 q; varying float a;
 void main() { float r = 1. - length( q ); if ( r < 0. ) discard; gl_FragColor = vec4( .6, .46, .3, a * r * r * ( 3. - 2. * r ) );
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
      })
    );
    o.frustumCulled = false;
    o.userData.flat = true;
    o.renderOrder = 3;
    g.add(o);
    let k = 0;
    // kind = 何が当たったか、v = 強さ 0..1、p = 場所
    return (kind, v, p) => {
      const P = PUFF[kind],
        firm = hard(p);
      if (!P || v < 0.12 || (firm && kind === 'step')) return;
      const n = firm ? Math.ceil(P.n / 2) : P.n,
        thin = firm ? 0.5 : 1;
      for (let i = 0; i < n; i++, k = (k + 1) % MAX) {
        const a = Math.random() * 6.283,
          r = (0.2 + Math.random() * 0.45) * (0.4 + v) * (P.n > 1 ? 1 : 0.5);
        at.setXYZW(k, p.x, 0.01, p.z, u.t.value);
        go.setXYZW(
          k,
          Math.cos(a) * r,
          Math.sin(a) * r,
          P.size * (0.55 + 0.6 * v) * (0.7 + Math.random() * 0.5),
          P.a * thin * (0.5 + 0.6 * v)
        );
      }
      at.needsUpdate = go.needsUpdate = true;
    };
  }

  Object.assign(View, { makeDust });
})();
