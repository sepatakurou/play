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
    ab: [8, 8, 7, 8, 8],
    job: 'A',
    like: 'scis',
    show: ['fall', 'block'],
    look: {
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
