// 足もとの接地の影
(() => {
  'use strict';
  const T3 = self.THREE;
  const Look = self.TakrawLook;
  if (!T3) return;
  const { FL } = Look; // screen/look/floor.js

  // ---- 足元の影：体の 1 か所ずつを玉と見て、床の近くほど濃く落とす ----

  function makeContact(scene, lite) {
    const at = lite
        ? [
            ['footL', 0.085],
            ['footR', 0.085],
            ['pel', 0.19],
            ['che', 0.19],
          ]
        : [
            ['footL', 0.085],
            ['footR', 0.085],
            ['kneHL', 0.08],
            ['kneHR', 0.08],
            ['pel', 0.18],
            ['che', 0.19],
            ['hea', 0.12],
            ['handL', 0.06],
            ['handR', 0.06],
          ],
      N = at.length * 6 + 1,
      g = new T3.InstancedBufferGeometry(),
      q = new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    g.index = q.index;
    g.setAttribute('position', q.attributes.position);
    const a = new T3.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    a.setUsage(T3.DynamicDrawUsage);
    g.setAttribute('ball', a);
    const m = new T3.Mesh(
      g,
      new T3.ShaderMaterial({
        depthWrite: false,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        blending: T3.CustomBlending,
        blendSrc: T3.ZeroFactor,
        blendDst: T3.SrcColorFactor,
        blendSrcAlpha: T3.ZeroFactor,
        blendDstAlpha: T3.OneFactor,
        vertexShader:
          'attribute vec4 ball; varying vec2 u; varying vec2 k; varying float e; void main() { float h = max( ball.y, ball.w * .75 ), R = 2.1 * h + ball.w * 2.; u = position.xz * 2. * R; k = vec2( h, ball.w * ball.w ); e = R; gl_Position = projectionMatrix * viewMatrix * vec4( ball.x + u.x, .004, ball.z + u.y, 1. ); }',
        uniforms: { uMark: FL.uMark, uLin: FL.uLin },
        fragmentShader:
          'uniform float uLin; varying vec2 u; varying vec2 k; varying float e; void main() { float d = dot( u, u ), o = k.y * k.x / pow( d + k.x * k.x, 1.5 ); o *= smoothstep( e * e, e * e * .2, d ); vec3 c = vec3( 1. - min( o * 1.6, .86 ) ) + vec3( .03, .012, 0. ) * o; gl_FragColor = vec4( uLin > .5 ? c : pow( c, vec3( .5 ) ), 1. ); }',
      })
    );
    m.frustumCulled = false;
    m.renderOrder = 1;
    scene.add(m);
    m.set = (men, ball) => {
      let n = 0;
      for (const f of men) {
        if (!f.g.visible) continue;
        for (const [b, r] of at) {
          const p = f.rig.p[self.Human.B[b]],
            y = b.startsWith('foot') ? p.y - 0.045 : p.y;
          if ((r * r) / (y * y + 0.01) < 0.012) continue;
          a.setXYZW(n++, p.x, Math.max(0, y), p.z, r);
        }
      }
      if (ball.position.y < 1.4) a.setXYZW(n++, ball.position.x, ball.position.y, ball.position.z, 0.075);
      g.instanceCount = n;
      a.needsUpdate = true;
    };
    return m;
  }

  Object.assign(Look, { makeContact });
})();
