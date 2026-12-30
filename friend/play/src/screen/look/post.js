// PC だけの仕上げ：床の映り込みと、最後の色の調整
(() => {
  'use strict';
  const T3 = self.THREE;
  const Look = self.TakrawLook;
  if (!T3) return;
  const { FL } = Look; // screen/look/floor.js

  // ---- 床に映る絵（PC）：床をはさんで上下を返したカメラで描く ----

  function makeMirror(gl, scene) {
    const c = new T3.PerspectiveCamera(),
      M = new T3.Matrix4().makeScale(1, -1, 1),
      X = new T3.Matrix4().makeScale(-1, 1, 1),
      t = new T3.WebGLRenderTarget(4, 4, {
        type: T3.HalfFloatType,
        generateMipmaps: true,
        minFilter: T3.LinearMipmapLinearFilter,
      }),
      hide = [];
    c.matrixAutoUpdate = false;
    c.matrixWorldAutoUpdate = false;
    scene.traverse(o => {
      if (o.userData.flat) hide.push(o);
    });
    return {
      hide,
      draw(cam) {
        const w = gl.domElement.width >> 1,
          h = gl.domElement.height >> 1;
        if (t.width !== w || t.height !== h) t.setSize(w, h);
        FL.uRes.value.set(gl.domElement.width, gl.domElement.height);
        c.matrixWorld.copy(M).multiply(cam.matrixWorld).multiply(X);
        c.matrixWorldInverse.copy(c.matrixWorld).invert();
        c.projectionMatrix.copy(cam.projectionMatrix);
        c.projectionMatrix.elements[8] *= -1;
        c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
        const was = hide.map(o => o.visible);
        hide.forEach(o => (o.visible = false));
        FL.uOn.value = 0;
        gl.setRenderTarget(t);
        gl.clear();
        gl.render(scene, c);
        gl.setRenderTarget(null);
        hide.forEach((o, i) => (o.visible = was[i]));
        FL.uRefl.value = t.texture;
        FL.uOn.value = 1;
      },
    };
  }

  // ---- 仕上げ（PC）：背景ぼかし・光のにじみ・周辺の落ち込み ----

  function makePost(gl, ms) {
    const tri = new T3.BufferGeometry(),
      cam = new T3.Camera(),
      HF = { type: T3.HalfFloatType, depthBuffer: false },
      mk = o => new T3.WebGLRenderTarget(4, 4, { ...HF, ...o });
    tri.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const quad = new T3.Mesh(tri);
    quad.frustumCulled = false;
    const sh = (u, f, o = {}) =>
      new T3.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])),
        vertexShader:
          'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }',
        fragmentShader: 'varying vec2 u; ' + f,
        ...o,
      });
    const full = mk({ depthBuffer: true, samples: ms ? 4 : 0 }),
      far = [mk(), mk()],
      L = [2, 3, 4, 5].map(() => mk());
    const pass = (m, to) => {
      quad.material = m;
      gl.setRenderTarget(to);
      gl.render(quad, cam);
    };
    const mFar = sh(
      { t: null, px: new T3.Vector2() },
      'uniform sampler2D t; uniform vec2 px; void main() { vec4 s = vec4( 0. ); for ( int i = 0; i < 4; i ++ ) { vec4 c = texture2D( t, u + px * ( vec2( float( i & 1 ), float( i >> 1 ) ) * 2. - 1. ) * .5 ); float k = 1. - clamp( c.a, 0., 1. ); s += vec4( min( c.rgb, vec3( 8. ) ) * k, k ); } gl_FragColor = s * .25; }'
    );
    const mDisc = sh(
      { t: null, px: new T3.Vector2(), r: 3 },
      'uniform sampler2D t; uniform vec2 px; uniform float r; void main() { vec4 s = texture2D( t, u ); for ( int i = 1; i < 20; i ++ ) { float a = float( i ) * 2.39996, d = sqrt( float( i ) / 19. ) * r; s += texture2D( t, u + vec2( cos( a ), sin( a ) ) * d * px ); } gl_FragColor = s / 20.; }'
    );
    const tap =
      'uniform sampler2D t; uniform vec2 px; vec3 box( float e ) { vec4 o = vec4( -e, -e, e, e ) * px.xyxy; return ( texture2D( t, u + o.xy ).rgb + texture2D( t, u + o.zy ).rgb + texture2D( t, u + o.xw ).rgb + texture2D( t, u + o.zw ).rgb ) * .25; } ';
    const mHot = sh(
        { t: null, px: new T3.Vector2() },
        tap +
          'void main() { vec3 c = min( box( 1. ), vec3( 12. ) ); float l = max( c.r, max( c.g, c.b ) ); gl_FragColor = vec4( c * smoothstep( .95, 2.2, l ), 1. ); }'
      ),
      mDn = sh(
        { t: null, px: new T3.Vector2() },
        tap + 'void main() { gl_FragColor = vec4( box( 1. ) * .5 + box( 2. ) * .5, 1. ); }'
      ),
      mUp = sh(
        { t: null, px: new T3.Vector2() },
        tap + 'void main() { gl_FragColor = vec4( box( .5 ) * .5 + box( 1.2 ) * .5, 1. ); }',
        { blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, transparent: true }
      );
    const mEnd = sh(
      { t: null, f: null, b: null, asp: 1, n: 0 },
      `uniform sampler2D t, f, b; uniform float asp, n; void main() { vec4 c = texture2D( t, u ), g = texture2D( f, u ); float k = 1. - clamp( c.a, 0., 1. ); vec3 o = mix( c.rgb, g.rgb / max( g.a, .02 ), k * smoothstep( .02, .3, g.a ) ); o += texture2D( b, u ).rgb * .055; vec2 v = ( u - .5 ) * vec2( min( asp, 1.9 ), 1. ); o *= 1. - .3 * smoothstep( .32, 1.12, length( v ) * 1.02 ); gl_FragColor = vec4( o, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy + n, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 190.; }`
    );
    const px = (m, t) => {
      m.uniforms.t.value = t.texture;
      m.uniforms.px?.value.set(1 / t.width, 1 / t.height);
      return m;
    };
    return {
      full,
      render(scene, c, W, H) {
        const w = gl.domElement.width,
          h = gl.domElement.height;
        if (full.width !== w || full.height !== h) {
          full.setSize(w, h);
          far.forEach(t => t.setSize(w >> 1, h >> 1));
          L.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
        }
        gl.setRenderTarget(full);
        gl.clear();
        gl.render(scene, c);
        const ac = gl.autoClear;
        gl.autoClear = false;
        pass(px(mFar, full), far[0]);
        mDisc.uniforms.r.value = Math.max(1.6, h / 330);
        pass(px(mDisc, far[0]), far[1]);
        pass(px(mHot, full), L[0]);
        for (let i = 1; i < 4; i++) pass(px(mDn, L[i - 1]), L[i]);
        for (let i = 3; i > 0; i--) pass(px(mUp, L[i]), L[i - 1]);
        const e = mEnd.uniforms;
        e.t.value = full.texture;
        e.f.value = far[1].texture;
        e.b.value = L[0].texture;
        e.asp.value = W / H;
        e.n.value = (e.n.value + 1.7) % 61;
        gl.setRenderTarget(null);
        gl.setViewport(0, 0, W, H);
        quad.material = mEnd;
        gl.render(quad, cam);
        gl.autoClear = ac;
      },
    };
  }

  Object.assign(Look, { makeMirror, makePost });
})();
