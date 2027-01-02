// 光と色の決まり：全体の色あい、体の影になる所の暗さ
(() => {
  'use strict';
  const T3 = self.THREE;
  const Look = (self.TakrawLook = {});
  if (!T3) return;

  const C = T3.ShaderChunk;
  const V3 = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z);

  // ---- 色づくり：明るい所がなめらかに白へ向かう、写真のような明暗 ----
  C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
 const mat3 mi = mat3( .842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104 );
 const mat3 mo = mat3( 1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116 );
 vec3 x = clamp( ( log2( max( mi * ( color * toneMappingExposure ), vec3( 1e-6 ) ) ) + 12.47393 ) / 16.5, 0., 1. ), x2 = x * x, x4 = x2 * x2;
 x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
 x = pow( max( x, 0. ), vec3( 1.16, 1.15, 1.13 ) ); float l = dot( x, vec3( .2126, .7152, .0722 ) ); x = l + ( x - l ) * 1.2;
 return pow( clamp( mo * x, 0., 1. ), vec3( 2.2 ) ); }`
  );
  const put = (s, k, a, b) => {
    if (!s[k].includes(a)) throw new Error('描き方の差しかえ先がない: ' + a.slice(0, 60));
    s[k] = s[k].replace(a, b);
  };

  // くぼみの影（data/body/shape.js に焼き込んだ値）
  const AO = (s, tint) => {
    put(s, 'vertexShader', '#include <common>', '#include <common>\nattribute float ao; varying float vAo;');
    put(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;');
    put(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying float vAo;');
    put(
      s,
      'fragmentShader',
      '#include <aomap_fragment>',
      `float aoV = clamp( vAo, 0., 1. ) * ( gl_FrontFacing ? 1. : .4 ); vec3 aoC = pow( vec3( aoV ), ${tint} ); reflectedLight.indirectDiffuse *= aoC; reflectedLight.directDiffuse *= mix( vec3( .38 ), vec3( 1. ), aoC ); reflectedLight.indirectSpecular *= aoV * aoV; reflectedLight.directSpecular *= aoV;`
    );
  };
  const lamb = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  const phys = f => C.lights_physical_pars_fragment.replace(lamb, f);
  const shadeLine =
    /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/;
  const begin = f => C.lights_fragment_begin.replace(shadeLine, f);
  if (!C.lights_physical_pars_fragment.includes(lamb) || !shadeLine.test(C.lights_fragment_begin))
    throw new Error('光の計算の差しかえ先がない');

  Object.assign(Look, { C, put, AO, phys, begin });
})();
