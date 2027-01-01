// リュウ：なんでもできるエース。腰を高く上げて、蹴り足だけで着地するシザース
(() => {
  'use strict';
  const { addCharacter } = Takraw;
  const { V } = Takraw; // core/math.js
  const { SPK } = Takraw; // motion/form-attack.js

  const KICKC = [1, V(0.5, -0.12, -0.86), V(-0.36, 0.93, -0.1)];

  addCharacter({
    id: 'man_dragon',
    name: 'リュウ',
    type: 'なんでもできるエース',
    price: 3000,
    soon: true,
    ab: [8, 8, 7, 8, 8],
    job: 'A',
    joy: 'dragon',
    like: 'scis',
    show: ['fall', 'block'],
    look: {
      tall: 1.015,
      mix: [0, 0, 0.85, 0, -0.45, 0.6],
      hair: 5,
      tone: [0.8, 0.655, 0.55],
      hairc: 0xeceef2,
      shine: 2.8,
      fit: [0.01, 0.007, 0.008, 0.006],
      wrap: [
        ['fa', 'R', -0.12, 0.93],
        ['th', 'R', 0.8, 1.05],
        ['sh', 'R', -0.05, 0.2],
      ],
    },
    form: 'onefoot',
    motion: {
      fall: {
        S: {
          ...SPK.fall,
          leg: 0,
          side: 0.1,
          yl: 0.27,
          foot: [0.05, 0.1],
          twJ: 0.2,
          away: 0.4,
          face: [53],
          vr: 1,
        },
        C: KICKC,
        // 踏み切りで胸を逆の脚の側へ開き、打つときは腰をぐいっと上げて体を床と平らにする。そのあと腰が肩より高くなる
        O: [
          [-0.26, V(-0.05, 0.98, -0.18), V(0.7, 0.15, 0.7)],
          [-0.1, V(-0.13, 0.95, -0.28), V(0.6, 0.31, 0.74)],
          [0, V(-0.12, 0.93, -0.35), V(0.26, 0.37, 0.89)],
          [0.3, V(-0.12, 0.82, -0.56), V(-0.04, 0.56, 0.83)],
          [0.6, V(-0.02, 0.54, -0.84), V(-0.3, 0.78, 0.54)],
          [0.8, V(0.28, 0.15, -0.95), V(-0.42, 0.87, 0.12)],
          KICKC,
          [1.21, V(0.64, -0.1, -0.76), V(-0.1, 0.99, 0)],
          [1.43, V(0.78, -0.16, -0.6), V(0.14, 0.98, 0)],
          [1.64, V(0.86, -0.14, -0.5), V(0.2, 0.98, 0.04)],
          [1.82, V(0.89, -0.06, -0.45), V(0.1, 0.99, 0.07)],
        ],
        E: [
          [0, V(0.9, 0.06, -0.44), V(-0.02, 1, 0.08)],
          [0.08, V(0.86, 0.24, -0.45), V(-0.18, 0.97, 0.15)],
          [0.18, V(0.73, 0.55, -0.41), V(-0.42, 0.83, 0.34)],
          [0.28, V(0.44, 0.86, -0.27), V(-0.68, 0.51, 0.52)],
          [0.4, V(-0.08, 0.99, 0.06), V(-0.8, -0.1, 0.6)],
          [0.52, V(-0.38, 0.88, 0.28), V(-0.7, -0.48, 0.53)],
          [0.66, V(-0.3, 0.93, 0.22), V(-0.74, -0.37, 0.56)],
          [0.82, V(-0.1, 0.99, 0.08), V(-0.79, -0.13, 0.6)],
          [1, V(0, 1, 0), V(-0.8, 0, 0.6)],
        ],
        T: [
          [0, [0]],
          [1, [0]],
        ],
        G: [
          [0.12, [0.18, 0, 0, 0]],
          [0.2, [0.18, 0, 0.02, 0]],
          [0.3, [0.24, 0, 0.14, 0]],
          [0.4, [0.36, 0, 0.42, 0]],
          [0.5, [0.51, 0, 0.72, 0]],
          [0.62, [0.68, 0, 0.92, 0]],
          [0.78, [0.83, 0, 1, 0]],
          [1, [0.88, 0, 1, 0]],
        ],
        gs: 0,

        // ひざは体の前へ曲げたまま着地する（山の形にしない）
        free: true,

        // 背中の丸め方 [胸を起こす強さ, あごを引く強さ]：打つ瞬間は腹筋のように上半身を起こし、打ったあとは、頭を起こしたまま少しずつ伸ばす
        round: [
          [0.3, [0, 0]],
          [0.65, [0.4, 0.6]],
          [0.85, [0.72, 1]],
          [1.05, [0.72, 1]],
          [1.25, [0.5, 1]],
          [1.45, [0.3, 1]],
          [1.7, [0.2, 1]],
          [2, [0.08, 0.9]],
          [2.55, [0, 0.8]],
          [3.1, [0, 0]],
        ],

        // 左手の指先の向き（長さは強さ）：腕を下ろすあいだに手のひらを下へ向けておき、指先を体の外側へ向けてつく
        palm: [
          [1.05, [0, 0, 0]],
          [1.5, [0.96, 0, 0.1]],
          [2.6, [0.96, 0, 0.1]],
          [2.95, [0, 0, 0]],
        ],

        // 手を床につく時間：[つき始め, かかる秒, はなし始め, かかる秒]
        h1: [-0.05, 0.12, 0.3, 0.14],
        h0: [-0.13, 0.12, 0.28, 0.14],
        el: 0.5,
        Z: {
          kick: [-0.33, 0, 0.37],
          kf: [-0.8, 0, 0.6],
          ku: [0, 1, 0],
          h1: [0.02, 0.028, -0.46],
          h0: [0.56, 0.028, 0.02],
          ps: [-0.26, 0, 0.46],
        },

        // 着地：床に着くのは蹴り足と両手だけ（lead がないので、逆の脚は上げたまま）。そのあと逆の脚を振り下ろし、その勢いで起き上がる
        W: {
          k: [],
          l: [
            {
              t: [0, 0.38],
              p: [
                [0, [-0.02, 0.92, 0]],
                [0.08, [-0.06, 0.8, 0.08]],
                [0.17, [-0.2, 0.56, 0.32]],
                [0.27, [-0.3, 0.22, 0.56]],
                [0.36, [-0.2, 0.02, 0.57]],
              ],
              to: [-0.18, 0, 0.56],
              d: [-0.8, 0, 0.6],
            },
          ],
        },

        // 逆の脚：踏み切りで前へ高く上げ、当たるときはひざを曲げて下、着地へ向けてもう一度まっすぐ上へ
        L: [
          [-0.26, [0, -0.72, -0.3]],
          [-0.18, [0.02, -0.5, 0.35]],
          [-0.1, [0, -0.12, 0.72]],
          [0, [-0.08, 0.27, 0.72]],
          [0.3, [-0.04, 0.24, 0.76]],
          [0.6, [0.14, -0.1, 0.8]],
          [0.8, [0.23, -0.38, 0.64]],
          [1, [0.27, -0.4, 0.62]],
          [1.21, [0.12, -0.04, 0.83]],
          [1.43, [-0.08, 0.41, 0.74]],
          [1.64, [-0.22, 0.64, 0.4]],
          [1.8, [-0.18, 0.74, 0.14]],
          [2, [-0.06, 0.74, 0]],
        ],

        // 蹴り脚：ひざから振り上げて真上で当て、外へ回しながら曲げて、足の裏から着く
        K: [
          [0, [0.05, -0.84, 0.1]],
          [0.15, [0.08, -0.7, 0.16]],
          [0.3, [0.1, -0.5, 0.26]],
          [0.45, [0.06, -0.27, 0.4]],
          [0.6, [0.01, 0, 0.48]],
          [0.7, [0, 0.36, 0.42]],
          [0.8, [-0.01, 0.7, 0.2]],
          [0.9, [-0.1, 0.83, 0.08]],
          [1, [-0.19, 0.84, 0.02]],
          [1.1, [-0.34, 0.76, 0.17]],
          [1.21, [-0.48, 0.62, 0.34]],
          [1.43, [-0.6, 0.33, 0.46]],
          [1.64, [-0.57, 0.08, 0.42]],
          [1.82, [-0.46, -0.08, 0.42]],
          [2, [-0.33, -0.19, 0.37]],
        ],

        // 蹴り脚のひざの向き
        Q: [
          [0, [0, 0.4, 1]],
          [0.3, [-0.3, 0.6, 0.9]],
          [0.6, [-0.3, 0.9, 0.5]],
          [0.8, [-0.6, 0.6, -0.4]],
          [1, [-0.3, 0.6, -0.8]],
        ],

        // 蹴り足側の腕：前へ上げてから横へ開き、最後に腰のうしろの床へ
        B: [
          [-0.26, [-0.1, -0.44, 0.1]],
          [-0.1, [0, 0.12, 0.42]],
          [0, [0, 0.38, 0.32]],
          [0.3, [-0.18, 0.1, 0.47]],
          [0.6, [-0.36, -0.22, 0.32]],
          [0.8, [-0.43, -0.14, 0.27]],
          [1, [-0.42, 0.04, 0.32]],
          [1.21, [-0.3, 0.32, 0.29]],
          [1.43, [-0.3, 0.34, 0.12]],
          [1.6, [-0.42, 0.14, 0]],
          [1.8, [-0.38, -0.24, -0.02]],
          [2, [-0.3, -0.36, 0]],
        ],

        // 逆の腕：横へ伸ばして踏み切り、顔の前を通って、先に床へ
        A: [
          [-0.26, [0.12, -0.42, 0.15]],
          [-0.1, [0.44, -0.2, 0.08]],
          [0, [0.5, -0.04, 0.02]],
          [0.3, [0.46, 0.12, 0.16]],
          [0.6, [0.16, 0.2, 0.42]],
          [0.8, [0.05, 0.22, 0.36]],
          [1, [0.1, 0.18, 0.32]],
          [1.21, [0.34, -0.22, 0.28]],
          [1.43, [0.18, -0.49, 0.1]],
          [1.64, [0.02, -0.52, 0.06]],
          [2, [0, -0.45, 0.14]],
        ],
      },
    },
    face: 'data:image/webp;base64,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',
  });
})();
