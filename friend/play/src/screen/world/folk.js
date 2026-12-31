// ストリートに居合わせた人：いすで飲む人、立ち話の人、台に座る子ども、バイクに横ずわりの人。しゃべって、得点で手を上げる
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { lathe } = View; // screen/world/parts.js
  const { seated, sculpt } = View; // screen/world/crowd.js

  // 部品の番号：0 服、1 はだ、1.2 頭、2 髪、3 そで、4 ズボン、5 いす、6 飲み物、7 はき物
  const tint = kind =>
    'part < .5 ? instanceColor : part < 1.5 ? skinC : part < 2.5 ? hairC : part < 3.5 ? ( tall.y > .62 ? skinC : instanceColor ) : part < 4.5 ? legC : part < 5.5 ? ' +
    (kind === 'stool'
      ? 'vec3( .22, .12, .05 )'
      : '( fract( instanceMatrix[3][0] * 1.7 ) < .5 ? vec3( .42, .035, .03 ) : vec3( .03, .12, .36 ) )') +
    ' : part < 6.5 ? ( fract( instanceMatrix[3][2] * 3.1 ) < .6 ? vec3( .8, .36, .03 ) : vec3( .5, .62, .62 ) ) : vec3( .03 )';
  // LIFT = 体の高さ。q = 飲むまでの周期（14〜22秒に1回）、chat = 左手の身ぶり、頭は、となりの人とコートを交互に見る
  const move = lift => `if ( part < 4.5 || part > 5.5 ) {
 float ph = instanceMatrix[3][0] * 7. + instanceMatrix[3][2] * 13., go = smoothstep( .1, .5, uC * ( .6 + tall.y * .9 ) );
 float hand = max( go * ( .9 + .1 * sin( uT * 11. + ph ) ), uB.x * step( .5, fract( ph * .37 ) ) * ( .7 + .3 * uB.y ) );
 float q = fract( uT * ( .045 + .026 * fract( ph * .71 ) ) + ph * .31 ), drink = smoothstep( 0., .05, q ) * smoothstep( .2, .15, q ) * ( 1. - hand );
 float chat = step( .3, fract( ph * .59 ) ) * max( 0., sin( uT * .43 + ph ) );
 if ( part > .9 && part < 2.5 && position.y > ${(1.03 + lift).toFixed(2)} ) { float a = .75 * sin( uT * .31 + ph ) * chat + .3 * sin( uT * .8 + ph * 2. ) * ( 1. - chat ) - .1 * drink; transformed.xz = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * transformed.xz; }
 transformed += up * max( hand, position.x < 0. ? chat * .2 * ( .5 + .5 * sin( uT * 4.3 + ph ) ) : 0. ) + sip * drink;
 transformed *= tall.x;
 float k = smoothstep( ${(0.4 + lift).toFixed(2)}, ${(1.1 + lift).toFixed(2)}, position.y ); transformed.x += sin( uT * .7 + ph ) * .045 * k; transformed.z += ( ( tall.y - .5 ) * .16 - .07 * drink ) * k;
 if ( part < 4.5 ) transformed.y += max( 0., sin( uT * 9. + ph ) ) * .14 * go;
 else if ( part < 6.5 ) transformed.y += max( 0., sin( uT * 9. + ph ) ) * .14 * go;
}`;

  // kind = 'chair' いす、'stand' 立っている、'stool' 木の台、'bike' とめたバイクの上。いすと立っている人だけ、コップを持つ
  const LIFT = { chair: 0, stand: 0.43, stool: 0, bike: 0.36 };
  const CUP = { chair: true, stand: true };
  function body(kind, fine) {
    const { add, bar, shape } = sculpt(fine),
      up = LIFT[kind],
      at = (x, y, z) => [x, y + up, z];
    const trunk = lathe(
      [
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
    add(trunk, 0);
    for (const s of [-1, 1]) {
      const S0 = at(s * 0.19, 0.93, 0),
        E2 = at(s * 0.3, 1.17, 0.08),
        H2 = at(s * 0.22, 1.5, 0.1);
      if (s > 0 && CUP[kind]) {
        // 右手：コップを持つ。飲むときは口もとへ
        const E = at(0.27, 0.68, 0.08),
          H = at(0.17, 0.72, 0.33),
          E3 = at(0.33, 0.83, 0.18),
          H3 = at(0.07, 1.06, 0.2),
          d = H2.map((v, i) => v - H[i]),
          e = H3.map((v, i) => v - H[i]);
        bar(S0, E, 0.056, 0.046, 3, S0, E2, S0, E3);
        bar(E, H, 0.041, 0.034, 1, E2, H2, E3, H3);
        const cup = new T3.CylinderGeometry(0.038, 0.03, 0.13, 7);
        cup.translate(H[0], H[1] + 0.05, H[2] + 0.035);
        add(
          cup,
          6,
          () => d,
          () => e
        );
      } else {
        const E = at(s * 0.26, 0.67, 0.05),
          H = kind === 'stand' ? at(-0.24, 0.45, 0.12) : at(s * 0.13, 0.54, 0.3);
        bar(S0, E, 0.056, 0.046, 3, S0, E2);
        bar(E, H, 0.041, 0.034, 1, E2, H2);
      }
      const foot = (x, z) => {
        const f = new T3.BoxGeometry(0.085, 0.05, 0.24);
        f.translate(x, 0.025, z + 0.06);
        add(f, 7);
      };
      if (kind === 'chair' || kind === 'stool') {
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
    const head = new T3.SphereGeometry(0.1, fine ? 10 : 8, fine ? 8 : 6);
    head.scale(0.88, 1.2, 1);
    head.translate(0, 1.16 + up, 0.02);
    add(head, 1.2);
    const cap = new T3.SphereGeometry(0.108, fine ? 10 : 8, fine ? 5 : 3, 0, 7, 0, 1.6);
    cap.rotateX(-0.35);
    cap.scale(0.9, 1.2, 1);
    cap.translate(0, 1.175 + up, 0.01);
    add(cap, 2);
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

  // list = { chair, stand, stool, bike } それぞれ [x, 高さ, z, 向き, true, かたまりの番号, 背の倍率] の列。make = 材質を作る道具
  function folk(g, make, u, list, fine) {
    for (const kind in list)
      if (list[kind].length)
        seated(g, make(kind), list[kind], u, fine, {
          shape: body(kind, fine),
          tint: tint(kind),
          move: move(LIFT[kind]),
          // 色あせた普段着
          shirts: [0xe4dfd0, 0x8f4a3e, 0xb99a5a, 0x4a6a86, 0x33373c, 0x86a0a6, 0x5f7a5c, 0x8a8478],
          pants: [0x2b3446, 0x3d5a86, 0x6e5a42, 0x22262c, 0x8a8472, 0x7a3a34],
        });
  }

  Object.assign(View, { folk });
})();
