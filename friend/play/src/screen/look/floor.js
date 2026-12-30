// 床の材質
(() => {
  'use strict';
  const T3 = self.THREE;
  const Look = self.TakrawLook;
  if (!T3) return;
  const { put } = Look; // screen/look/light.js
  const { FALL } = Look; // screen/look/skin-cloth.js

  // ---- 床：照明の集まり・看板の光・映り込み ----
  const FL = {
    uMark: { value: 0 },
    uLin: { value: 0 },
    uSky: { value: new T3.Vector3(2.1, 2.1, 2.05) },
    uGlow: { value: new T3.Vector3(0.045, 0.198, 0.171) } /* 看板の光が床にうつる色 */,
    uRefl: { value: null },
    uOn: { value: 0 },
    uRes: { value: new T3.Vector2(1, 1) },
  };

  function floorMat(m, gloss, blur) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, FL);
      put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vWp;');
      put(
        s,
        'vertexShader',
        '#include <project_vertex>',
        '#include <project_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz;'
      );
      put(
        s,
        'fragmentShader',
        '#include <common>',
        `#include <common>\nvarying vec3 vWp; uniform sampler2D uRefl; uniform float uOn; uniform vec2 uRes; uniform vec3 uGlow; ${FALL}`
      );
      put(
        s,
        'fragmentShader',
        '#include <opaque_fragment>',
        `{ float fa = fall( vWp ); vec2 e = max( 1. - abs( abs( vWp.xz ) - vec2( 10.72, 6.52 ) ) / vec2( 2.4 ), 0. ); vec2 on = step( abs( vWp.zx ), vec2( 5.9, 8.7 ) ); float glow = dot( e * e * on, vec2( 1. ) );
 vec3 look = normalize( cameraPosition - vWp ); float fr = .07 + .62 * pow( 1. - look.y, 4.2 ); vec3 mir = reflectedLight.indirectSpecular * .3;
 if ( uOn > .5 ) { vec2 q = vec2( 1. - gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y ); vec3 c = vec3( 0. ); float w = 0.; for ( int i = -5; i <= 5; i ++ ) { float n = float( i ), g = 1. / ( 1. + n * n * .13 ); c += g * textureLod( uRefl, q + vec2( float( i & 1 ) * .002, n * ( .004 + abs( n ) * .0021 ) ) * ${blur.toFixed(2)}, ${(1.5 + blur).toFixed(2)} + abs( n ) * .22 ).rgb; w += g; } mir = min( c / w, vec3( 3. ) ) * fr * ${gloss.toFixed(2)}; }
 outgoingLight = ( totalDiffuse + reflectedLight.directSpecular ) * fa + mir + diffuseColor.rgb * uGlow * glow; }\n#include <opaque_fragment>`
      );
    };
    m.customProgramCacheKey = () => 'mirror' + gloss + blur;
    return m;
  }

  // スマホの床：映り込みの計算を省き、天井の照明のうつりだけを式で足す

  function floorLite(m, gloss) {
    m.onBeforeCompile = s => {
      put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vWp;');
      put(
        s,
        'vertexShader',
        '#include <project_vertex>',
        '#include <project_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz;'
      );
      put(s, 'fragmentShader', '#include <common>', `#include <common>\nvarying vec3 vWp; ${FALL}`);
      put(
        s,
        'fragmentShader',
        '#include <lights_fragment_maps>',
        '#include <lights_fragment_maps>\nirradiance += uSky;'
      );
      put(s, 'fragmentShader', 'varying vec3 vWp;', 'varying vec3 vWp; uniform vec3 uSky, uGlow;');
      s.uniforms.uSky = FL.uSky;
      s.uniforms.uGlow = FL.uGlow;
      put(
        s,
        'fragmentShader',
        '#include <opaque_fragment>',
        `{ vec3 look = normalize( cameraPosition - vWp ); float fr = .045 + .62 * pow( 1. - look.y, 4.6 ); vec2 hit = vWp.xz - look.xz * ( 7. / max( look.y, .08 ) ), a = .5 + .5 * cos( ( hit - vec2( 2.5, 0. ) ) * 1.2566 ), b = smoothstep( vec2( 13., 9. ), vec2( 8., 5. ), abs( hit ) ); a *= a; vec2 e = max( 1. - abs( abs( vWp.xz ) - vec2( 10.72, 6.52 ) ) / 2.4, 0. ); outgoingLight = outgoingLight * fall( vWp ) + vec3( .16 + 2.1 * a.x * a.y * b.x * b.y ) * fr * ${(gloss * 0.5).toFixed(2)} + diffuseColor.rgb * uGlow * dot( e * e, vec2( 1. ) ); }\n#include <opaque_fragment>`
      );
    };
    m.customProgramCacheKey = () => 'floor' + gloss;
    return m;
  }

  Object.assign(Look, { FL, floorMat, floorLite });
})();
