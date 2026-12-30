// 皮ふ・服・髪・遠くの客席の材質
(() => {
  'use strict';
  const T3 = self.THREE;
  const Look = self.TakrawLook;
  if (!T3) return;
  const { C, put, AO, phys, begin } = Look; // screen/look/light.js

  // 肌：光が少し中へしみて、影のさかい目が赤くやわらかくなる。汗でところどころ光る

  function skin(s, lite) {
    AO(s, 'vec3( .72, 1., 1.12 )');
    put(
      s,
      'fragmentShader',
      '#include <lights_physical_pars_fragment>',
      phys(
        `{ vec3 wr = eyeK > .5 ? vec3( 0. ) : vec3( .34, .13, .07 ); float nl = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += clamp( ( nl + wr ) / ( 1. + wr ), 0., 1. ) * directLight.color * BRDF_Lambert( material.diffuseColor ); }`
      )
    );
    put(
      s,
      'fragmentShader',
      '#include <lights_fragment_begin>',
      begin(
        '{ float sh = ( directLight.visible && receiveShadow ) ? $1 : 1.0; directLight.color *= pow( vec3( sh ), vec3( .62, .95, 1.1 ) ); }'
      )
    );
    put(s, 'fragmentShader', '#include <common>', '#include <common>\nfloat eyeK = 0.;');
    put(
      s,
      'fragmentShader',
      '#include <lights_physical_fragment>',
      `#include <lights_physical_fragment>\nif ( eyeK < .5 ) material.specularColor *= .72;`
    );
  }

  // 布：織り目と、ふちが少し明るくなる毛羽立ち
  const knit = (() => {
    const n = 64,
      c = document.createElement('canvas');
    c.width = c.height = n;
    const x = c.getContext('2d'),
      d = x.createImageData(n, n),
      h = (i, j) => {
        const u = (((i % n) + n) % n) / 16,
          v = (((j % n) + n) % n) / 8,
          o = (Math.floor(v) % 2) * 0.5,
          a = ((u + o) % 1) - 0.5,
          b = (v % 1) - 0.5;
        return Math.max(0, 1 - (a * a * 5.5 + b * b * 4.2)) ** 0.7;
      };
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const k = (j * n + i) * 4,
          dx = (h(i - 1, j) - h(i + 1, j)) * 1.3,
          dy = (h(i, j - 1) - h(i, j + 1)) * 1.3,
          l = Math.hypot(dx, dy, 1);
        d.data[k] = 127.5 + (dx / l) * 127.5;
        d.data[k + 1] = 127.5 + (dy / l) * 127.5;
        d.data[k + 2] = 255 * h(i, j);
        d.data[k + 3] = 255;
      }
    x.putImageData(d, 0, 0);
    const t = new T3.CanvasTexture(c);
    t.wrapS = t.wrapT = T3.RepeatWrapping;
    t.anisotropy = 8;
    return t;
  })();

  function cloth(s, lite) {
    AO(s, 'vec3( 1. )');
    s.uniforms.uKnit = { value: knit };
    if (!lite) {
      put(
        s,
        'fragmentShader',
        '#include <common>',
        '#include <common>\nuniform sampler2D uKnit; float knitH = 1.;'
      );
      put(
        s,
        'fragmentShader',
        '#include <normal_fragment_maps>',
        C.normal_fragment_maps.replace(
          'mapN.xy *= normalScale;',
          'mapN.xy *= normalScale; if ( vNormalMapUv.y > .24 ) { vec3 kn = texture2D( uKnit, vNormalMapUv * vec2( 138., 138. ) ).xyz; vec2 kw = fwidth( vNormalMapUv ) * 138.; float kf = 1. - smoothstep( .1, .42, max( kw.x, kw.y ) ); knitH = mix( 1., mix( .8, 1.06, kn.z ), kf ); mapN.xy += ( kn.xy * 2. - 1. ) * .34 * kf; }'
        )
      );
      put(s, 'fragmentShader', '#include <color_fragment>', '#include <color_fragment>');
    }
    put(
      s,
      'fragmentShader',
      '#include <opaque_fragment>',
      `{ float rim = pow( 1. - clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), 3.2 ); outgoingLight += ( reflectedLight.indirectDiffuse ) * rim * .55; ${lite ? '' : 'outgoingLight *= knitH;'} }\n#include <opaque_fragment>`
    );
  }

  // 髪：毛の流れにそった光の帯と、毛先のふち

  function hair(s) {
    AO(s, 'vec3( 1. )');
    put(
      s,
      'fragmentShader',
      '#include <alphatest_fragment>',
      `float st = fract( sin( floor( vMapUv.x * 1350. ) * 12.9898 ) * 43758.5453 ); bool fine = vMapUv.x > .66667 && vMapUv.y > .5; if ( fine ) st = .4; diffuseColor.a = fine && ( vMapUv.x < .83333 || vMapUv.y > .75 ) ? smoothstep( .05, .5, diffuseColor.a ) * .92 : clamp( ( diffuseColor.a - ( .34 + st * .34 ) ) / max( fwidth( diffuseColor.a ), .0001 ) + .5, 0., 1. ); if ( diffuseColor.a < .02 ) discard; diffuseColor.rgb *= .75 + .4 * st;`
    );
    put(
      s,
      'fragmentShader',
      '#include <lights_physical_fragment>',
      '#include <lights_physical_fragment>\nmaterial.specularColor *= .14 + .26 * st; material.roughness = min( 1., material.roughness * ( .8 + .4 * st ) );'
    );
  }

  // 遠くの物（観客席・壁）：照明はコートに集まり、離れるほど暗い。a は背景ぼかしの目印
  const FALL =
    'float fall( vec3 p ) { vec2 d = max( abs( p.xz ) - vec2( 7.2, 4.4 ), 0. ); return mix( .22, 1., exp( -dot( d, d ) * .019 ) ) * mix( 1., .7, smoothstep( 2.5, 9., p.y ) ); }';

  function farMat(m, inst) {
    const f0 = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      f0?.call(m, s, r);
      put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying float vFall; ' + FALL);
      put(
        s,
        'vertexShader',
        '#include <project_vertex>',
        `#include <project_vertex>\n{ vec4 fp = vec4( transformed, 1. );\n#ifdef USE_INSTANCING\nfp = instanceMatrix * fp;\n#endif\nvFall = fall( ( modelMatrix * fp ).xyz ); }`
      );
      put(
        s,
        'fragmentShader',
        '#include <common>',
        '#include <common>\nvarying float vFall; uniform float uMark;'
      );
      put(
        s,
        'fragmentShader',
        '#include <opaque_fragment>',
        'outgoingLight *= vFall;\n#include <opaque_fragment>\ngl_FragColor.a = 1. - uMark;'
      );
      s.uniforms.uMark = Look.FL.uMark;
    };
    return m;
  }

  Object.assign(Look, { FALL, skin, cloth, hair, farMat });
})();
