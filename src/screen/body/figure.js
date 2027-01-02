// 画面に出る選手1人分：骨に合わせて皮ふと服を曲げて描く
(() => {
  'use strict';
  const T3 = self.THREE;
  const I = self.Takraw.IDX;
  const Look = self.TakrawLook;
  const Human = self.Human;
  if (!T3) return;
  const { V, clamp, smooth, BONES, B } = Human; // screen/body/bones.js
  const { TMP, Rig } = Human; // screen/body/rig.js
  const { D, arr, posOf, wait, TX, KITS, shared, geo, KITG, skinGeo } = Human; // screen/body/model.js
  const { brows, faceSkin, faceHair } = Human; // screen/body/face.js
  const { HEADS, head, TONE, CAST, HEA0, manes, INV } = Human; // screen/body/heads.js

  // 布：遅れてついてくる分だけずらし（体のほうへは少しだけ）、細かい波を重ね、波の傾きを光の向きにも反映する
  const REGN = [0, 1, 2, 3, 4];
  const CLOTH = `#include <skinnormal_vertex>
vec3 clothD = vec3( 0. ); { vec3 cn = normalize( objectNormal ); float le = step( 0., position.x ); clothD = uLag[0] * cl.x + mix( uLag[2], uLag[1], le ) * cl.y + mix( uLag[4], uLag[3], le ) * cl.z; float lg = length( clothD ), inw = min( dot( clothD, cn ), 0. ); clothD -= cn * inw * .82;
 vec3 k1 = vec3( 52., 16., 44. ), k2 = vec3( -36., 27., 58. ); float f1 = dot( position, k1 ) + uWave.x, f2 = dot( position, k2 ) - uWave.x * 1.3, am = min( .006, ( cl.x + cl.y + cl.z ) * .0014 + lg * uWave.y ); clothD += cn * ( am * ( sin( f1 ) + .6 * sin( f2 ) + .8 ) + cl.w * uWave.z + min( 1., cl.y * 1.6 + cl.z * .7 ) * uWave.w );
 vec3 gr = mat3( skinMatrix ) * ( am * ( cos( f1 ) * k1 + .6 * cos( f2 ) * k2 ) ); objectNormal = cn - ( gr - cn * dot( gr, cn ) ); }`;

  // 頭のバンド：肌と髪の、はちまきを巻く高さだけ色を変える（uBand = 色と、巻いているか）
  const RIBBON = 'varying float vRib; uniform vec4 uBand;';
  const ribbon = s =>
    (s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vRib;')
      .replace(
        '#include <skinning_vertex>',
        '#include <skinning_vertex>\nvRib = position.y - 1.6735 - .16 * position.z;'
      ));
  const TIE = 'float tie = uBand.a * smoothstep( .0145, .0125, abs( vRib ) );';

  // もとの6人の髪
  const hairGeo = j => {
    const p = posOf(`hair${j}.p`);
    return geo({ ...shared('hair' + j), fb: brows(p, D.eyes[j][0][1]) }, p, arr(`hair${j}.n`));
  };

  class Figure {
    constructor(scene, kit, num, k, lite) {
      this.g = new T3.Group();
      scene.add(this.g);
      this.rig = new Rig();
      this.rig.rest = D.axes;
      this.bone(k % 6, D.eyes[k % 6]);
      this.m = new T3.Matrix4();
      this.one = V(1, 1, 1);
      this.at = V();
      const sk = (this.sk = new T3.Skeleton(
        BONES.map(() => new T3.Bone()),
        INV
      ));
      sk.computeBoneTexture();
      sk.update = () => {};
      const team = kit.shirt === 0x24489a ? 1 : 0,
        c = document.createElement('canvas');
      c.width = c.height = 1024;
      const map = new T3.CanvasTexture(c);
      map.colorSpace = T3.SRGBColorSpace;
      map.anisotropy = 8;
      // no = 背番号（'' なら、番号のない服）
      this.paint = (im = KITS[team], ink = kit.num, no = num) => {
        this.draw(c, im, ink, no);
        map.needsUpdate = true;
      };
      this.lag = REGN.map(() => V());
      this.wave = { value: new T3.Vector4() };
      this.muL = { value: new T3.Vector4() };
      this.muR = { value: new T3.Vector4() };
      this.band = { value: new T3.Vector4() };
      this.face = { value: new T3.Vector4() }; // 表情（face.js）
      this.wrapc = { value: new T3.Color() };
      const skin = new T3.MeshStandardMaterial({
          map: TX.skin,
          color: new T3.Color(...TONE[k % 6]),
          roughness: 0.56,
        }),
        [ex, ey, ew] = D.eye;
      if (!lite) {
        skin.bumpMap = TX.skin;
        skin.bumpScale = 1.1;
      }
      skin.onBeforeCompile = s => {
        Look.skin(s, lite);
        faceSkin(s);
        s.uniforms.uFace = this.face;
        s.uniforms.uML = this.muL;
        s.uniforms.uMR = this.muR;
        s.uniforms.uBand = this.band;
        s.uniforms.uWrap = this.wrapc;
        ribbon(s);
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute vec4 mu; attribute float hl; varying float vHl; uniform vec4 uML, uMR;'
          )
          .replace(
            '#include <skinning_vertex>',
            '#include <skinning_vertex>\ntransformed += normalize( objectNormal ) * dot( mu, position.x > 0. ? uML : uMR ); vHl = hl;'
          );
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\nvarying float vHl; uniform vec3 uWrap; ${RIBBON}`)
          .replace(
            '#include <map_fragment>',
            `#ifdef USE_MAP\n ${TIE} vec4 tx = texture2D( map, vMapUv ); bool eye = vMapUv.x > ${ex.toFixed(5)} && vMapUv.x < ${(ex + ew).toFixed(5)} && vMapUv.y > ${ey.toFixed(5)} && vMapUv.y < ${(ey + ew).toFixed(5)}; eyeK = eye ? 1. : 0.; diffuseColor = eye ? vec4( tx.rgb * .8, 1. ) : diffuseColor * tx; if ( ! eye ) diffuseColor.rgb *= mix( vec3( 1. ), vec3( .24, .22, .22 ), max( 0., vHl ) * ( .55 + .4 * vHl ) ); /* 生え際 */ float band = eye ? 0. : smoothstep( .92, 1.08, - vHl ); diffuseColor.rgb = mix( mix( diffuseColor.rgb, uWrap, band ), uBand.rgb, tie ); /* サポーターと、頭のバンド */\n#endif`
          )
          .replace(
            '#include <roughnessmap_fragment>',
            'float roughnessFactor = eye ? .12 : mix( roughness, .85, max( band, tie ) );'
          );
      };
      const cloth = new T3.MeshStandardMaterial({
          map,
          normalMap: TX.norm,
          normalScale: new T3.Vector2(1.1, 1.1),
          roughness: 0.84,
          side: T3.DoubleSide,
        }),
        hair = new T3.MeshStandardMaterial({
          map: TX.hair,
          roughness: 0.46,
          side: T3.DoubleSide,
          alphaTest: 0.4,
          alphaToCoverage: true,
          blending: T3.CustomBlending,
          blendSrc: T3.OneFactor,
          blendDst: T3.ZeroFactor,
        });
      cloth.onBeforeCompile = s => {
        Look.cloth(s, lite);
        s.uniforms.uLag = { value: this.lag };
        s.uniforms.uWave = this.wave;
        s.vertexShader = s.vertexShader
          .replace(
            '#include <common>',
            '#include <common>\nattribute vec4 cl; uniform vec3 uLag[5]; uniform vec4 uWave;'
          )
          .replace('#include <skinnormal_vertex>', CLOTH)
          .replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += clothD;');
      };

      // 毛先をなめらかに
      hair.onBeforeCompile = s => {
        Look.hair(s);
        faceHair(s);
        s.uniforms.uFace = this.face;
        s.uniforms.uBand = this.band;
        ribbon(s);
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', `#include <common>\n${RIBBON}`)
          .replace(
            '#include <map_fragment>',
            `#include <map_fragment>\n${TIE} diffuseColor.rgb = mix( diffuseColor.rgb, uBand.rgb, tie );`
          );
      };
      const add = (g, m) => {
        const o = new T3.SkinnedMesh(g, m);
        o.bind(sk, new T3.Matrix4());
        o.frustumCulled = false;
        o.castShadow = o.receiveShadow = true;
        this.g.add(o);
        return o;
      };
      const j = k % 6,
        own = CAST[j],
        G = own.buzz
          ? (HEADS['own' + j] ||= head({ ...own, hair: j, mix: [0, 1, 2, 3, 4, 5].map(n => +(n === j)) }))
          : {
              skin: skinGeo(j, undefined, undefined, own.wrap),
              hair: hairGeo(j),
              eyes: D.eyes[j],
            };
      this.skin = add(G.skin, skin);
      this.kit = add(KITG, cloth);
      this.hair = add(G.hair, hair);
      this.hair.castShadow = !lite;
      this.own = { tone: TONE[j], ...own, ...G, k: j };
      this.become();
    }
    bone(k, eyes) {
      this.rig.eyeC = eyes.map(e => V(...e).sub(HEA0));
      this.hr = manes[k];
      this.inv = INV.map((m, i) =>
        i >= B.hr1
          ? new T3.Matrix4().makeTranslation(
              ...HEA0.clone()
                .add(this.hr[i - B.hr1]?.h || V())
                .negate()
                .toArray()
            )
          : i === B.eyeL || i === B.eyeR
            ? new T3.Matrix4().makeTranslation(...eyes[i - B.eyeL].map(v => -v))
            : m
      );
    }
    // 別の選手に入れかわる（o なしで元の選手）。骨組みと足の長さは同じなので、当たり方は変わらない
    become(o) {
      const w = this.own,
        k = o ? o.hair : w.k,
        G = o ? (HEADS[o.id] ||= head(o)) : w;
      this.skin.geometry = G.skin;
      this.hair.geometry = G.hair;
      this.bone(k, G.eyes);
      const l = o || w,
        t = this.wrapc.value;
      this.skin.material.color.setRGB(...l.tone);
      this.hair.material.color.set(l.hairc).multiplyScalar(l.shine || 0.95);
      this.hair.material.roughness = l.buzz ? 0.95 : 0.46;
      this.fit = l.fit;
      this.tall = l.tall || 1;
      if (l.band) this.band.value.set(...t.set(l.band).toArray(), 1);
      else this.band.value.set(0, 0, 0, 0);
      if (l.wrapc) t.set(l.wrapc);
      else t.setRGB(0.022, 0.024, 0.028);
      if (this.soft) this.soft.hr = null;
    }
    draw(c, im, ink, num) {
      const x = c.getContext('2d'),
        put = ([u, v, mx, my, sg], h) => {
          x.save();
          x.translate(u, v);
          x.scale((sg * mx) / 100, my / 100);
          x.font = `800 ${(h * 100) / 0.73}px "M PLUS 1",sans-serif`;
          x.textAlign = 'center';
          x.textBaseline = 'alphabetic';
          x.fillText(num, 0, h * 50);
          x.restore();
        };
      x.drawImage(im, 0, 0);
      x.fillStyle = ink;
      put([...D.num.back.slice(0, 4), 1], 0.235);
      put([...D.num.chest.slice(0, 4), 1], 0.1);
    }
    // soft：服と手（soft.js）。b：息の深さ
    feel(F, soft, b) {
      this.soft = soft;
      this.rig.curl = soft.c;
      soft.lag.forEach((v, i) => this.lag[i].set(...v));
      const fit = this.fit;
      this.wave.value.set(soft.wave, 0.16, b * 0.011 + (fit ? fit[0] : 0), fit ? Math.max(0, fit[1]) : 0);
      for (const [c, m] of [
        ['L', this.muL],
        ['R', this.muR],
      ]) {
        const g = (n, o) => {
            const i = I[n];
            return o.set(F[i], F[i + 1], F[i + 2]);
          },
          [h, k, a, s, e, w, d] = TMP,
          bend = (x, y, z) => {
            d.subVectors(y, x).normalize();
            w.subVectors(z, y).normalize();
            return clamp(1 - d.dot(w), 0, 1.6);
          };
        g('hip' + c, h);
        g('kne' + c, k);
        g('ank' + c, a);
        const kb = bend(h, k, a);
        d.subVectors(k, a).normalize();
        const pf = clamp(-d.dot(g('a' + c, w)) * 1.2 + 0.15, 0, 1),
          dn = 1 - smooth(0.1, 0.5, a.y);
        g('sho' + c, s);
        g('elb' + c, e);
        g('han' + c, h);
        const eb = bend(s, e, h),
          lo = 1 - smooth(0.12, 0.4, h.y);
        m.value.set(
          0.008 * Math.max(pf, 0.5 * kb * dn),
          0.009 * smooth(0.2, 1.3, eb) + 0.003 * lo,
          0.007 * clamp(kb * 2, 0, 1) * dn + 0.003 * dn,
          0.004 * Math.max(clamp(soft.c[c][0], 0, 1), lo)
        );
        if (fit) {
          m.value.x += fit[3];
          m.value.y += fit[1];
          m.value.z += fit[2];
          m.value.w += fit[1] * 0.8;
        }
      }
    }
    pose(F) {
      const { p, q } = this.rig.solve(F),
        so = this.soft;
      if (so) this.rig.mane(this.hr, so);
      const a = this.sk.boneMatrices,
        m = this.m,
        s = this.tall;
      this.one.setScalar(s);
      for (let i = 0; i < BONES.length; i++)
        m.compose(this.at.copy(p[i]).multiplyScalar(s), q[i], this.one)
          .multiply(this.inv[i])
          .toArray(a, i * 16);
      this.sk.boneTexture.needsUpdate = true;
    }
  }

  const ready = Promise.all(wait);

  Object.assign(Human, { Figure, ready });
})();
