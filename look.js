// 見た目の仕上げ：色づくり・肌と布と髪の光り方・足元の影・床の映り込み・光のにじみ。動きと当たりの計算には関わらない
(function () {
'use strict';
const T3 = self.THREE; if (!T3) return; const C = T3.ShaderChunk, V3 = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z);

// ---- 色づくり：明るい所がなめらかに白へ向かう、写真のような明暗 ----
C.tonemapping_pars_fragment = C.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
 const mat3 mi = mat3( .842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104 );
 const mat3 mo = mat3( 1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116 );
 vec3 x = clamp( ( log2( max( mi * ( color * toneMappingExposure ), vec3( 1e-6 ) ) ) + 12.47393 ) / 16.5, 0., 1. ), x2 = x * x, x4 = x2 * x2;
 x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
 x = pow( max( x, 0. ), vec3( 1.16, 1.15, 1.13 ) ); float l = dot( x, vec3( .2126, .7152, .0722 ) ); x = l + ( x - l ) * 1.2;
 return pow( clamp( mo * x, 0., 1. ), vec3( 2.2 ) ); }`);

const put = (s, k, a, b) => { if (!s[k].includes(a)) throw new Error('描き方の差しかえ先がない: ' + a.slice(0, 60)); s[k] = s[k].replace(a, b); };
// くぼみの影（human-data.js に焼き込んだ値）
const AO = (s, tint) => { put(s, 'vertexShader', '#include <common>', '#include <common>\nattribute float ao; varying float vAo;'); put(s, 'vertexShader', '#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;'); put(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying float vAo;');
  put(s, 'fragmentShader', '#include <aomap_fragment>', `float aoV = clamp( vAo, 0., 1. ) * ( gl_FrontFacing ? 1. : .4 ); vec3 aoC = pow( vec3( aoV ), ${tint} ); reflectedLight.indirectDiffuse *= aoC; reflectedLight.directDiffuse *= mix( vec3( .38 ), vec3( 1. ), aoC ); reflectedLight.indirectSpecular *= aoV * aoV; reflectedLight.directSpecular *= aoV;`); };
const lamb = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', phys = f => C.lights_physical_pars_fragment.replace(lamb, f), shadeLine = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*?\)) : 1\.0;/;
const begin = f => C.lights_fragment_begin.replace(shadeLine, f); if (!C.lights_physical_pars_fragment.includes(lamb) || !shadeLine.test(C.lights_fragment_begin)) throw new Error('光の計算の差しかえ先がない');

// 肌：光が少し中へしみて、影のさかい目が赤くやわらかくなる。汗でところどころ光る
function skin(s, lite) {
  AO(s, 'vec3( .72, 1., 1.12 )');
  put(s, 'fragmentShader', '#include <lights_physical_pars_fragment>', phys(`{ vec3 wr = eyeK > .5 ? vec3( 0. ) : vec3( .34, .13, .07 ); float nl = dot( geometryNormal, directLight.direction ); reflectedLight.directDiffuse += clamp( ( nl + wr ) / ( 1. + wr ), 0., 1. ) * directLight.color * BRDF_Lambert( material.diffuseColor ); }`));
  put(s, 'fragmentShader', '#include <lights_fragment_begin>', begin('{ float sh = ( directLight.visible && receiveShadow ) ? $1 : 1.0; directLight.color *= pow( vec3( sh ), vec3( .62, .95, 1.1 ) ); }'));
  put(s, 'fragmentShader', '#include <common>', '#include <common>\nfloat eyeK = 0.;');
  put(s, 'fragmentShader', '#include <lights_physical_fragment>', `#include <lights_physical_fragment>\nif ( eyeK < .5 ) material.specularColor *= .72;`);
}
// 布：織り目と、ふちが少し明るくなる毛羽立ち
const knit = (() => { const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), d = x.createImageData(n, n), h = (i, j) => { const u = ((i % n) + n) % n / 16, v = ((j % n) + n) % n / 8, o = Math.floor(v) % 2 * .5, a = (u + o) % 1 - .5, b = v % 1 - .5; return Math.max(0, 1 - (a * a * 5.5 + b * b * 4.2)) ** .7; }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, dx = (h(i - 1, j) - h(i + 1, j)) * 1.3, dy = (h(i, j - 1) - h(i, j + 1)) * 1.3, l = Math.hypot(dx, dy, 1); d.data[k] = 127.5 + dx / l * 127.5; d.data[k + 1] = 127.5 + dy / l * 127.5; d.data[k + 2] = 255 * h(i, j); d.data[k + 3] = 255; } x.putImageData(d, 0, 0); const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 8; return t; })();
function cloth(s, lite) {
  AO(s, 'vec3( 1. )'); s.uniforms.uKnit = { value: knit };
  if (!lite) { put(s, 'fragmentShader', '#include <common>', '#include <common>\nuniform sampler2D uKnit; float knitH = 1.;'); put(s, 'fragmentShader', '#include <normal_fragment_maps>', C.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale; if ( vNormalMapUv.y > .24 ) { vec3 kn = texture2D( uKnit, vNormalMapUv * vec2( 138., 138. ) ).xyz; vec2 kw = fwidth( vNormalMapUv ) * 138.; float kf = 1. - smoothstep( .1, .42, max( kw.x, kw.y ) ); knitH = mix( 1., mix( .8, 1.06, kn.z ), kf ); mapN.xy += ( kn.xy * 2. - 1. ) * .34 * kf; }')); put(s, 'fragmentShader', '#include <color_fragment>', '#include <color_fragment>'); }
  put(s, 'fragmentShader', '#include <opaque_fragment>', `{ float rim = pow( 1. - clamp( dot( normal, normalize( vViewPosition ) ), 0., 1. ), 3.2 ); outgoingLight += ( reflectedLight.indirectDiffuse ) * rim * .55; ${lite ? '' : 'outgoingLight *= knitH;'} }\n#include <opaque_fragment>`);
}
// 髪：毛の流れにそった光の帯と、毛先のふち
function hair(s) {
  AO(s, 'vec3( 1. )');
  put(s, 'fragmentShader', '#include <alphatest_fragment>', `float st = fract( sin( floor( vMapUv.x * 1350. ) * 12.9898 ) * 43758.5453 ); bool fine = vMapUv.x > .66667 && vMapUv.y > .5; if ( fine ) st = .4; diffuseColor.a = fine && ( vMapUv.x < .83333 || vMapUv.y > .75 ) ? smoothstep( .05, .5, diffuseColor.a ) * .92 : clamp( ( diffuseColor.a - ( .34 + st * .34 ) ) / max( fwidth( diffuseColor.a ), .0001 ) + .5, 0., 1. ); if ( diffuseColor.a < .02 ) discard; diffuseColor.rgb *= .75 + .4 * st;`);
  put(s, 'fragmentShader', '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= .14 + .26 * st; material.roughness = min( 1., material.roughness * ( .8 + .4 * st ) );');
}
// 遠くの物（観客席・壁）：照明はコートに集まり、離れるほど暗い。a は背景ぼかしの目印
const FALL = 'float fall( vec3 p ) { vec2 d = max( abs( p.xz ) - vec2( 7.2, 4.4 ), 0. ); return mix( .22, 1., exp( -dot( d, d ) * .019 ) ) * mix( 1., .7, smoothstep( 2.5, 9., p.y ) ); }';
function farMat(m, inst) { const f0 = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f0?.call(m, s, r); put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying float vFall; ' + FALL); put(s, 'vertexShader', '#include <project_vertex>', `#include <project_vertex>\n{ vec4 fp = vec4( transformed, 1. );\n#ifdef USE_INSTANCING\nfp = instanceMatrix * fp;\n#endif\nvFall = fall( ( modelMatrix * fp ).xyz ); }`); put(s, 'fragmentShader', '#include <common>', '#include <common>\nvarying float vFall; uniform float uMark;'); put(s, 'fragmentShader', '#include <opaque_fragment>', 'outgoingLight *= vFall;\n#include <opaque_fragment>\ngl_FragColor.a = 1. - uMark;'); s.uniforms.uMark = FL.uMark; }; return m; }

// ---- 床：照明の集まり・看板の光・映り込み ----
const FL = { uMark: { value: 0 }, uLin: { value: 0 }, uSky: { value: new T3.Vector3(2.1, 2.1, 2.05) }, uRefl: { value: null }, uOn: { value: 0 }, uRes: { value: new T3.Vector2(1, 1) } };
function floorMat(m, gloss, blur) { m.onBeforeCompile = s => { Object.assign(s.uniforms, FL); put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vWp;'); put(s, 'vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz;');
  put(s, 'fragmentShader', '#include <common>', `#include <common>\nvarying vec3 vWp; uniform sampler2D uRefl; uniform float uOn; uniform vec2 uRes; ${FALL}`);
  put(s, 'fragmentShader', '#include <opaque_fragment>', `{ float fa = fall( vWp ); vec2 e = max( 1. - abs( abs( vWp.xz ) - vec2( 10.72, 6.52 ) ) / vec2( 2.4 ), 0. ); vec2 on = step( abs( vWp.zx ), vec2( 5.9, 8.7 ) ); float glow = dot( e * e * on, vec2( 1. ) );
 vec3 look = normalize( cameraPosition - vWp ); float fr = .07 + .62 * pow( 1. - look.y, 4.2 ); vec3 mir = reflectedLight.indirectSpecular * .3;
 if ( uOn > .5 ) { vec2 q = vec2( 1. - gl_FragCoord.x / uRes.x, gl_FragCoord.y / uRes.y ); vec3 c = vec3( 0. ); float w = 0.; for ( int i = -5; i <= 5; i ++ ) { float n = float( i ), g = 1. / ( 1. + n * n * .13 ); c += g * textureLod( uRefl, q + vec2( float( i & 1 ) * .002, n * ( .004 + abs( n ) * .0021 ) ) * ${blur.toFixed(2)}, ${(1.5 + blur).toFixed(2)} + abs( n ) * .22 ).rgb; w += g; } mir = min( c / w, vec3( 3. ) ) * fr * ${gloss.toFixed(2)}; }
 outgoingLight = ( totalDiffuse + reflectedLight.directSpecular ) * fa + mir + diffuseColor.rgb * vec3( .05, .22, .19 ) * glow * .9; }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'mirror' + gloss + blur; return m; }

// スマホの床：映り込みの計算を省き、天井の照明のうつりだけを式で足す
function floorLite(m, gloss) { m.onBeforeCompile = s => { put(s, 'vertexShader', '#include <common>', '#include <common>\nvarying vec3 vWp;'); put(s, 'vertexShader', '#include <project_vertex>', '#include <project_vertex>\nvWp = ( modelMatrix * vec4( transformed, 1. ) ).xyz;'); put(s, 'fragmentShader', '#include <common>', `#include <common>\nvarying vec3 vWp; ${FALL}`); put(s, 'fragmentShader', '#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += uSky;'); put(s, 'fragmentShader', 'varying vec3 vWp;', 'varying vec3 vWp; uniform vec3 uSky;'); s.uniforms.uSky = FL.uSky;
  put(s, 'fragmentShader', '#include <opaque_fragment>', `{ vec3 look = normalize( cameraPosition - vWp ); float fr = .045 + .62 * pow( 1. - look.y, 4.6 ); vec2 hit = vWp.xz - look.xz * ( 7. / max( look.y, .08 ) ), a = .5 + .5 * cos( ( hit - vec2( 2.5, 0. ) ) * 1.2566 ), b = smoothstep( vec2( 13., 9. ), vec2( 8., 5. ), abs( hit ) ); a *= a; vec2 e = max( 1. - abs( abs( vWp.xz ) - vec2( 10.72, 6.52 ) ) / 2.4, 0. ); outgoingLight = outgoingLight * fall( vWp ) + vec3( .16 + 2.1 * a.x * a.y * b.x * b.y ) * fr * ${(gloss * .5).toFixed(2)} + diffuseColor.rgb * vec3( .045, .2, .17 ) * dot( e * e, vec2( 1. ) ); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'floor' + gloss; return m; }

// ---- 足元の影：体の 1 か所ずつを玉と見て、床の近くほど濃く落とす ----
function makeContact(scene, lite) {
  const at = lite ? [['footL', .085], ['footR', .085], ['pel', .19], ['che', .19]] : [['footL', .085], ['footR', .085], ['kneHL', .08], ['kneHR', .08], ['pel', .18], ['che', .19], ['hea', .12], ['handL', .06], ['handR', .06]], N = at.length * 6 + 1, g = new T3.InstancedBufferGeometry(), q = new T3.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); g.index = q.index; g.setAttribute('position', q.attributes.position); const a = new T3.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(T3.DynamicDrawUsage); g.setAttribute('ball', a);
  const m = new T3.Mesh(g, new T3.ShaderMaterial({ depthWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, blending: T3.CustomBlending, blendSrc: T3.ZeroFactor, blendDst: T3.SrcColorFactor, blendSrcAlpha: T3.ZeroFactor, blendDstAlpha: T3.OneFactor, vertexShader: 'attribute vec4 ball; varying vec2 u; varying vec2 k; varying float e; void main() { float h = max( ball.y, ball.w * .75 ), R = 2.1 * h + ball.w * 2.; u = position.xz * 2. * R; k = vec2( h, ball.w * ball.w ); e = R; gl_Position = projectionMatrix * viewMatrix * vec4( ball.x + u.x, .004, ball.z + u.y, 1. ); }', uniforms: { uMark: FL.uMark, uLin: FL.uLin }, fragmentShader: 'uniform float uLin; varying vec2 u; varying vec2 k; varying float e; void main() { float d = dot( u, u ), o = k.y * k.x / pow( d + k.x * k.x, 1.5 ); o *= smoothstep( e * e, e * e * .2, d ); vec3 c = vec3( 1. - min( o * 1.6, .86 ) ) + vec3( .03, .012, 0. ) * o; gl_FragColor = vec4( uLin > .5 ? c : pow( c, vec3( .5 ) ), 1. ); }' })); m.frustumCulled = false; m.renderOrder = 1; scene.add(m);
  m.set = (men, ball) => { let n = 0; for (const f of men) { if (!f.g.visible) continue; for (const [b, r] of at) { const p = f.rig.p[self.Human.B[b]], y = b.startsWith('foot') ? p.y - .045 : p.y; if (r * r / (y * y + .01) < .012) continue; a.setXYZW(n++, p.x, Math.max(0, y), p.z, r); } } if (ball.position.y < 1.4) a.setXYZW(n++, ball.position.x, ball.position.y, ball.position.z, .075); g.instanceCount = n; a.needsUpdate = true; }; return m;
}

// ---- 床に映る絵（PC）：床をはさんで上下を返したカメラで描く ----
function makeMirror(gl, scene) {
  const c = new T3.PerspectiveCamera(), M = new T3.Matrix4().makeScale(1, -1, 1), X = new T3.Matrix4().makeScale(-1, 1, 1), t = new T3.WebGLRenderTarget(4, 4, { type: T3.HalfFloatType, generateMipmaps: true, minFilter: T3.LinearMipmapLinearFilter }), hide = []; c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; scene.traverse(o => { if (o.userData.flat) hide.push(o); });
  return { hide, draw(cam) { const w = gl.domElement.width >> 1, h = gl.domElement.height >> 1; if (t.width !== w || t.height !== h) t.setSize(w, h); FL.uRes.value.set(gl.domElement.width, gl.domElement.height); c.matrixWorld.copy(M).multiply(cam.matrixWorld).multiply(X); c.matrixWorldInverse.copy(c.matrixWorld).invert(); c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrix.elements[8] *= -1; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false); FL.uOn.value = 0; gl.setRenderTarget(t); gl.clear(); gl.render(scene, c); gl.setRenderTarget(null); hide.forEach((o, i) => o.visible = was[i]); FL.uRefl.value = t.texture; FL.uOn.value = 1; } };
}

// ---- 仕上げ（PC）：背景ぼかし・光のにじみ・周辺の落ち込み ----
function makePost(gl, ms) {
  const tri = new T3.BufferGeometry(), cam = new T3.Camera(), HF = { type: T3.HalfFloatType, depthBuffer: false }, mk = o => new T3.WebGLRenderTarget(4, 4, { ...HF, ...o }); tri.setAttribute('position', new T3.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const quad = new T3.Mesh(tri); quad.frustumCulled = false;
  const sh = (u, f, o = {}) => new T3.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), vertexShader: 'varying vec2 u; void main() { u = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }', fragmentShader: 'varying vec2 u; ' + f, ...o });
  const full = mk({ depthBuffer: true, samples: ms ? 4 : 0 }), far = [mk(), mk()], L = [2, 3, 4, 5].map(() => mk());
  const pass = (m, to) => { quad.material = m; gl.setRenderTarget(to); gl.render(quad, cam); };
  const mFar = sh({ t: null, px: new T3.Vector2() }, 'uniform sampler2D t; uniform vec2 px; void main() { vec4 s = vec4( 0. ); for ( int i = 0; i < 4; i ++ ) { vec4 c = texture2D( t, u + px * ( vec2( float( i & 1 ), float( i >> 1 ) ) * 2. - 1. ) * .5 ); float k = 1. - clamp( c.a, 0., 1. ); s += vec4( min( c.rgb, vec3( 8. ) ) * k, k ); } gl_FragColor = s * .25; }');
  const mDisc = sh({ t: null, px: new T3.Vector2(), r: 3 }, 'uniform sampler2D t; uniform vec2 px; uniform float r; void main() { vec4 s = texture2D( t, u ); for ( int i = 1; i < 20; i ++ ) { float a = float( i ) * 2.39996, d = sqrt( float( i ) / 19. ) * r; s += texture2D( t, u + vec2( cos( a ), sin( a ) ) * d * px ); } gl_FragColor = s / 20.; }');
  const tap = 'uniform sampler2D t; uniform vec2 px; vec3 box( float e ) { vec4 o = vec4( -e, -e, e, e ) * px.xyxy; return ( texture2D( t, u + o.xy ).rgb + texture2D( t, u + o.zy ).rgb + texture2D( t, u + o.xw ).rgb + texture2D( t, u + o.zw ).rgb ) * .25; } ';
  const mHot = sh({ t: null, px: new T3.Vector2() }, tap + 'void main() { vec3 c = min( box( 1. ), vec3( 12. ) ); float l = max( c.r, max( c.g, c.b ) ); gl_FragColor = vec4( c * smoothstep( .95, 2.2, l ), 1. ); }'), mDn = sh({ t: null, px: new T3.Vector2() }, tap + 'void main() { gl_FragColor = vec4( box( 1. ) * .5 + box( 2. ) * .5, 1. ); }'), mUp = sh({ t: null, px: new T3.Vector2() }, tap + 'void main() { gl_FragColor = vec4( box( .5 ) * .5 + box( 1.2 ) * .5, 1. ); }', { blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.OneFactor, transparent: true });
  const mEnd = sh({ t: null, f: null, b: null, asp: 1, n: 0 }, `uniform sampler2D t, f, b; uniform float asp, n; void main() { vec4 c = texture2D( t, u ), g = texture2D( f, u ); float k = 1. - clamp( c.a, 0., 1. ); vec3 o = mix( c.rgb, g.rgb / max( g.a, .02 ), k * smoothstep( .02, .3, g.a ) ); o += texture2D( b, u ).rgb * .055; vec2 v = ( u - .5 ) * vec2( min( asp, 1.9 ), 1. ); o *= 1. - .3 * smoothstep( .32, 1.12, length( v ) * 1.02 ); gl_FragColor = vec4( o, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n gl_FragColor.rgb += ( fract( sin( dot( gl_FragCoord.xy + n, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ) - .5 ) / 190.; }`);
  const px = (m, t) => { m.uniforms.t.value = t.texture; m.uniforms.px?.value.set(1 / t.width, 1 / t.height); return m; };
  return { full, render(scene, c, W, H) {
    const w = gl.domElement.width, h = gl.domElement.height; if (full.width !== w || full.height !== h) { full.setSize(w, h); far.forEach(t => t.setSize(w >> 1, h >> 1)); L.forEach((t, i) => t.setSize(Math.max(2, w >> i + 2), Math.max(2, h >> i + 2))); }
    gl.setRenderTarget(full); gl.clear(); gl.render(scene, c); const ac = gl.autoClear; gl.autoClear = false;
    pass(px(mFar, full), far[0]); mDisc.uniforms.r.value = Math.max(1.6, h / 330); pass(px(mDisc, far[0]), far[1]);
    pass(px(mHot, full), L[0]); for (let i = 1; i < 4; i++) pass(px(mDn, L[i - 1]), L[i]); for (let i = 3; i > 0; i--) pass(px(mUp, L[i]), L[i - 1]);
    const e = mEnd.uniforms; e.t.value = full.texture; e.f.value = far[1].texture; e.b.value = L[0].texture; e.asp.value = W / H; e.n.value = (e.n.value + 1.7) % 61; gl.setRenderTarget(null); gl.setViewport(0, 0, W, H); quad.material = mEnd; gl.render(quad, cam); gl.autoClear = ac; } };
}
self.TakrawLook = { skin, cloth, hair, farMat, floorMat, floorLite, FL, makeContact, makeMirror, makePost };
})();
