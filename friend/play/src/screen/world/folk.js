// ストリートに居合わせた人：びんを片手に寝そべる人、竹の台に腰かけた上半身はだかの人、いすで飲む人、台に座る子ども、バイクに横ずわりの人。
// だらっと見ているだけで、点が入っても立ったり手を上げたりしない。びん・コップは大人だけ
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { V3, lathe } = View; // screen/world/parts.js
  const { seated, sculpt } = View; // screen/world/crowd.js

  // 部品の番号：0 服、1 はだ、1.2 頭、2 髪、3 そで、4 ズボン、5 いす、6 コップ、7 はき物、8 びん、9 びんの紙
  const tint = kind =>
    'part < .5 ? instanceColor : part < 1.5 ? skinC * ( part > 1.04 && part < 1.1 ? .5 : 1. ) : part < 2.5 ? hairC : part < 3.5 ? ( tall.y > .62 ? skinC : instanceColor ) : part < 4.5 ? legC : part < 5.5 ? ' +
    (kind === 'stool'
      ? 'vec3( .22, .12, .05 )'
      : '( fract( instanceMatrix[3][0] * 1.7 ) < .5 ? vec3( .42, .035, .03 ) : vec3( .03, .12, .36 ) )') +
    ' : part < 6.5 ? ( fract( instanceMatrix[3][2] * 3.1 ) < .6 ? vec3( .8, .36, .03 ) : vec3( .5, .62, .62 ) ) : part < 7.5 ? vec3( .03 ) : part < 8.5 ? ( fract( instanceMatrix[3][2] * 2.3 ) < .5 ? vec3( .1, .035, .008 ) : vec3( .015, .09, .03 ) ) : vec3( .62, .56, .42 )';
  // q = 飲むまでの周期（14〜22秒に1回）、chat = となりの人のほうを見ている。頭は、となりとコートを交互に見る
  const DRINK = `float ph = instanceMatrix[3][0] * 7. + instanceMatrix[3][2] * 13.;
 float q = fract( uT * ( .045 + .026 * fract( ph * .71 ) ) + ph * .31 ), drink = smoothstep( 0., .05, q ) * smoothstep( .2, .15, q );`;
  // lift = 体の高さ
  const move = lift => `if ( part < 4.5 || part > 5.5 ) {
 ${DRINK}
 float chat = step( .3, fract( ph * .59 ) ) * max( 0., sin( uT * .43 + ph ) );
 if ( part > .9 && part < 2.5 && position.y > ${(1.03 + lift).toFixed(2)} ) { float a = .75 * sin( uT * .31 + ph ) * chat + .3 * sin( uT * .8 + ph * 2. ) * ( 1. - chat ) - .1 * drink; transformed.xz = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * transformed.xz; }
 transformed += up * ( position.x < 0. ? chat * .12 * ( .5 + .5 * sin( uT * 2.3 + ph ) ) : 0. ) + sip * drink;
 transformed *= tall.x;
 float k = smoothstep( ${(0.4 + lift).toFixed(2)}, ${(1.1 + lift).toFixed(2)}, position.y ); transformed.x += sin( uT * .7 + ph ) * .045 * k; transformed.z += ( ( tall.y - .5 ) * .16 - .07 * drink ) * k;
}`;
  // 寝そべった人：頭をゆっくり動かして球を目で追い、息で胸が少し上下する
  const NECK = [0.57, 0.49, 0.0];
  const laze = `if ( part < 4.5 || part > 5.5 ) {
 ${DRINK}
 if ( part > 1.1 && part < 2.5 ) { float a = .32 * sin( uT * .37 + ph ) + .16 * sin( uT * .9 + ph * 2. ), n = .1 * sin( uT * .23 + ph * 3. ) - .22 * drink; vec3 o = vec3( ${NECK.map(v => v.toFixed(2)).join(', ')} ), r = transformed - o; r.xz = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * r.xz; r.yz = mat2( cos( n ), sin( n ), - sin( n ), cos( n ) ) * r.yz; transformed = o + r; }
 transformed += sip * drink;
 if ( part < .5 || ( part > 2.5 && part < 3.5 ) ) transformed.y += .006 * sin( uT * 1.5 + ph ) * smoothstep( .1, .4, position.x );
 transformed *= tall.x;
}`;

  // kind = 'chair' いす、'stand' 立っている、'stool' 木の台、'bike' とめたバイクの上、'edge' 竹の台のふち（上半身はだか）
  const LIFT = { chair: 0, stand: 0.43, stool: 0, bike: 0.36, edge: 0.03 };
  const HOLD = { chair: 'bottle', edge: 'bottle', stand: 'cup' };
  const less = (a, b) => a.map((v, i) => v - b[i]);

  // びん：底が at、まっすぐ立つ。飲むときは、口が mouth、底が to の向きに来る（無地。商品の名前や絵は入れない）
  function bottle(add, at, mouth, to) {
    const turn = new T3.Quaternion().setFromUnitVectors(
        V3(0, 1, 0),
        V3(...to)
          .normalize()
          .negate()
      ),
      tip = V3(...mouth);
    for (const [r0, r1, y0, y1, part] of [
      [0.033, 0.033, 0, 0.17, 8],
      [0.033, 0.013, 0.17, 0.215, 8],
      [0.013, 0.014, 0.215, 0.29, 8],
      [0.0345, 0.0345, 0.045, 0.13, 9],
    ]) {
      const g = new T3.CylinderGeometry(r1, r0, y1 - y0, 7);
      g.translate(0, (y0 + y1) / 2, 0);
      const q = g.attributes.position.clone();
      g.translate(...at);
      add(g, part, null, i => {
        const v = V3().fromBufferAttribute(q, i),
          w = v
            .clone()
            .sub(V3(0, 0.29, 0))
            .applyQuaternion(turn)
            .add(tip);
        return [w.x - v.x - at[0], w.y - v.y - at[1], w.z - v.z - at[2]];
      });
    }
  }

  const skull = (add, fine, put) => {
    const head = new T3.SphereGeometry(0.1, fine ? 10 : 8, fine ? 8 : 6);
    head.scale(0.88, 1.2, 1);
    const cap = new T3.SphereGeometry(0.108, fine ? 10 : 8, fine ? 5 : 3, 0, 7, 0, 1.6);
    cap.rotateX(-0.35);
    cap.scale(0.9, 1.2, 1);
    cap.translate(0, 0.015, -0.01);
    for (const [g, k] of [
      [head, 1.2],
      [cap, 2],
    ]) {
      put(g);
      add(g, k);
    }
  };

  // 竹の台やござに、横むきに寝そべった人。頭は +x、顔は +z。下の肘をついて頭を支え、上の手でびんを持つ
  function lying(fine) {
    const { add, bar, shape } = sculpt(fine),
      trunk = lathe(
        [
          [0.38, 0.02],
          [0.4, 0.16],
          [0.62, 0.15],
          [0.84, 0.195],
          [0.95, 0.175],
          [1.0, 0.075],
          [1.05, 0.05],
        ],
        fine ? 10 : 7
      );
    trunk.scale(1, 1, 0.66);
    trunk.translate(0, -0.42, 0);
    trunk.applyMatrix4(
      new T3.Matrix4()
        .makeBasis(V3(0.454, -0.891, 0), V3(0.891, 0.454, 0), V3(0, 0, 1))
        .setPosition(0, 0.17, 0)
    );
    add(trunk, 0);
    bar([0.5, 0.42, 0], [0.59, 0.51, 0.01], 0.05, 0.047, 1);
    skull(add, fine, g => {
      g.rotateZ(-0.3);
      g.translate(0.62, 0.575, 0.02);
    });
    // 頭を支える腕
    bar([0.555, 0.25, 0.01], [0.75, 0.05, 0.1], 0.056, 0.046, 3);
    bar([0.75, 0.05, 0.1], [0.715, 0.47, 0.055], 0.043, 0.032, 1);
    const palm = new T3.SphereGeometry(0.05, 7, 5);
    palm.scale(0.55, 1.25, 0.95);
    palm.rotateZ(0.25);
    palm.translate(0.706, 0.535, 0.045);
    add(palm, 1);
    // びんを持つ腕
    const S0 = [0.386, 0.565, 0.02],
      E = [0.22, 0.42, 0.18],
      H = [0.14, 0.15, 0.335],
      E3 = [0.34, 0.43, 0.27],
      H3 = [0.55, 0.55, 0.28];
    bar(S0, E, 0.056, 0.046, 3, null, null, S0, E3);
    bar(E, H, 0.042, 0.034, 1, null, null, E3, H3);
    bottle(add, [0.14, 0, 0.37], [0.62, 0.52, 0.13], [-0.35, 0.22, 0.9]);
    // 下の脚はのばし、上のひざは立てる。はだし
    bar([-0.01, 0.1, 0], [-0.42, 0.085, 0.13], 0.085, 0.07, 4);
    bar([-0.41, 0.08, 0.13], [-0.81, 0.055, 0.01], 0.056, 0.04, 1);
    bar([-0.02, 0.24, 0], [-0.35, 0.47, 0.07], 0.088, 0.07, 4);
    bar([-0.35, 0.47, 0.07], [-0.56, 0.07, 0.1], 0.056, 0.04, 1);
    const low = new T3.BoxGeometry(0.05, 0.08, 0.22);
    low.translate(-0.83, 0.05, 0.07);
    add(low, 1);
    const high = new T3.BoxGeometry(0.22, 0.045, 0.08);
    high.rotateY(0.35);
    high.translate(-0.62, 0.024, 0.13);
    add(high, 1);
    return shape;
  }

  function body(kind, fine) {
    if (kind === 'lie') return lying(fine);
    const { add, bar, shape } = sculpt(fine),
      up = LIFT[kind],
      bare = kind === 'edge',
      at = (x, y, z) => [x, y + up, z];
    const trunk = lathe(
      bare
        ? [
            [0.4, 0.02],
            [0.42, 0.16],
            [0.56, 0.172],
            [0.68, 0.168],
            [0.84, 0.198],
            [0.94, 0.175],
            [1.0, 0.075],
            [1.05, 0.05],
          ]
        : [
            [0.4, 0.02],
            [0.42, 0.165],
            [0.62, 0.155],
            [0.84, 0.2],
            [0.95, 0.18],
            [1.0, 0.075],
            [1.05, 0.05],
          ],
      fine ? 10 : 7
    );
    trunk.scale(1, 1, 0.62);
    trunk.translate(0, up, 0);
    add(trunk, bare ? 1 : 0);
    if (bare) {
      // はだかの胸と腹、短パンの腰まわり
      const lump = (r, sx, sy, sz, x, y, z, part = 1) => {
        const g = new T3.SphereGeometry(r, 9, 7);
        g.scale(sx, sy, sz);
        g.translate(x, y + up, z);
        add(g, part);
      };
      for (const s of [-1, 1]) {
        lump(0.1, 1.05, 0.62, 0.16, s * 0.075, 0.875, 0.104);
        lump(0.058, 1, 1, 0.95, s * 0.19, 0.93, 0);
        lump(0.0095, 1, 1, 0.5, s * 0.1, 0.852, 0.117, 1.05);
      }
      lump(0.135, 1, 0.95, 0.62, 0, 0.585, 0.045);
      lump(0.011, 1, 1.2, 0.5, 0, 0.59, 0.129, 1.05);
      const belt = lathe(
        [
          [0.395, 0.02],
          [0.4, 0.172],
          [0.5, 0.18],
          [0.505, 0.15],
        ],
        fine ? 10 : 7
      );
      belt.scale(1, 1, 0.68);
      belt.translate(0, up, 0.01);
      add(belt, 4);
    }
    for (const s of [-1, 1]) {
      const S0 = at(s * 0.19, 0.93, 0),
        sleeve = bare ? 1 : 3;
      if (s > 0 && HOLD[kind]) {
        // 右手：びんかコップを持つ。飲むときは口もとへ
        const jar = HOLD[kind] === 'bottle',
          E = at(0.27, 0.68, 0.08),
          H = at(0.17, 0.72, 0.33),
          E3 = jar ? at(0.31, 0.9, 0.2) : at(0.33, 0.83, 0.18),
          H3 = jar ? at(0.05, 1.15, 0.27) : at(0.07, 1.06, 0.2),
          e = less(H3, H);
        bar(S0, E, 0.056, 0.046, sleeve, null, null, S0, E3);
        bar(E, H, 0.041, 0.034, 1, null, null, E3, H3);
        if (jar) bottle(add, at(0.17, 0.585, 0.365), at(0, 1.12, 0.125), [0.1, 0.25, 0.9]);
        else {
          const cup = new T3.CylinderGeometry(0.038, 0.03, 0.13, 7);
          cup.translate(H[0], H[1] + 0.05, H[2] + 0.035);
          add(cup, 6, null, () => e);
        }
      } else {
        const E2 = at(s * 0.3, 1.17, 0.08),
          H2 = at(s * 0.22, 1.5, 0.1),
          E = at(s * 0.26, 0.67, 0.05),
          H = kind === 'stand' ? at(-0.24, 0.45, 0.12) : at(s * 0.13, 0.54, 0.3);
        bar(S0, E, 0.056, 0.046, sleeve, S0, E2);
        bar(E, H, 0.041, 0.034, 1, E2, H2);
      }
      const foot = (x, z) => {
        const f = new T3.BoxGeometry(0.085, 0.05, 0.24);
        f.translate(x, 0.025, z + 0.06);
        add(f, 7);
      };
      if (kind === 'chair' || kind === 'stool' || bare) {
        bar([s * 0.08, 0.47, 0.02], [s * 0.13, 0.49, 0.42], 0.085, 0.07, 4);
        bar([s * 0.13, 0.5, 0.41], [s * 0.13, 0.04, 0.4], 0.056, 0.042, 1);
        foot(s * 0.13, 0.4);
      } else if (kind === 'stand') {
        bar([s * 0.085, 0.88, 0], [s * 0.1, 0.46, 0.02], 0.088, 0.068, 4);
        bar([s * 0.1, 0.47, 0.02], [s * 0.11, 0.04, 0], 0.056, 0.04, 1);
        foot(s * 0.11, 0);
      } else {
        // バイクのシートから、足を地面におろす
        const x = s * 0.13,
          z = s < 0 ? 0.36 : 0.46;
        bar([s * 0.08, 0.84, 0.03], [x, 0.5, z], 0.085, 0.066, 4);
        bar([x, 0.51, z], [x, 0.06, z + (s < 0 ? -0.1 : 0.14)], 0.056, 0.042, 1);
        foot(x, z + (s < 0 ? -0.1 : 0.14));
      }
    }
    skull(add, fine, g => g.translate(0, 1.16 + up, 0.02));
    const box = (w, h, d, x, y, z) => {
      const g = new T3.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      add(g, 5);
    };
    if (kind === 'stool') {
      box(0.4, 0.05, 0.3, 0, 0.375, 0.04);
      for (const s of [-1, 1]) box(0.05, 0.36, 0.26, s * 0.15, 0.18, 0.04);
      box(0.3, 0.05, 0.03, 0, 0.16, 0.04);
    }
    if (kind === 'chair') {
      // プラスチックのいす：座る所、背もたれ、4本の脚
      box(0.44, 0.035, 0.42, 0, 0.375, 0.02);
      for (const y of [0.56, 0.68, 0.8]) box(0.42, 0.07, 0.025, 0, y, -0.2);
      for (const s of [-1, 1]) {
        box(0.035, 0.86, 0.035, s * 0.2, 0.43, -0.2);
        box(0.035, 0.37, 0.035, s * 0.2, 0.185, 0.2);
      }
    }
    return shape;
  }

  // list = { chair, stand, stool, bike, edge, lie } それぞれ [x, 高さ, z, 向き, true, かたまりの番号, 背の倍率] の列。make = 材質を作る道具
  function folk(g, make, u, list, fine) {
    for (const kind in list)
      if (list[kind].length)
        seated(g, make(kind), list[kind], u, fine, {
          shape: body(kind, fine),
          tint: tint(kind),
          move: kind === 'lie' ? laze : move(LIFT[kind]),
          // 色あせた普段着
          shirts: [0xe4dfd0, 0x8f4a3e, 0xb99a5a, 0x4a6a86, 0x33373c, 0x86a0a6, 0x5f7a5c, 0x8a8478],
          pants: [0x2b3446, 0x3d5a86, 0x6e5a42, 0x22262c, 0x8a8472, 0x7a3a34],
        });
  }

  Object.assign(View, { folk });
})();
