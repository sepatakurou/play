// 体の骨の一覧と、手足の向きの基準
(() => {
  'use strict';
  const T3 = self.THREE;
  const Human = (self.Human = {});
  if (!T3) return;

  const V = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z);
  const Q = () => new T3.Quaternion();
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const smooth = (a, b, x) => {
    x = clamp((x - a) / (b - a), 0, 1);
    return x * x * (3 - 2 * x);
  };

  // ---- 骨：体の芯 7 本 + 左右 15 本ずつ + 目 2 本 + 指 1 本につき 2 本 + 髪 3 本。…H は関節のつぶれを防ぐ、半分だけ曲がる骨 ----
  const CORE = ['pel', 'sp1', 'sp2', 'che', 'nk1', 'nk2', 'hea'];
  const LIMB = [
    'clav',
    'shoH',
    'ua1',
    'ua2',
    'elbH',
    'fa1',
    'fa2',
    'hand',
    'hipH',
    'th1',
    'th2',
    'kneH',
    'sh1',
    'sh2',
    'foot',
  ];
  const FING = [1, 2, 3, 4, 5].flatMap(f => [`f${f}a`, `f${f}b`]);
  const BONES = [
    ...CORE,
    ...LIMB.map(n => n + 'L'),
    ...LIMB.map(n => n + 'R'),
    'eyeL',
    'eyeR',
    ...FING.map(n => n + 'L'),
    ...FING.map(n => n + 'R'),
    'hr1',
    'hr2',
    'hr3',
  ];
  const B = {};
  BONES.forEach((n, i) => (B[n] = i));

  // 手足の向きを決める基準（外・上・前）。ここの真反対（体の後ろ内側）には手足が行かないので、急に裏返らない
  const REF = { leg: V(0, -0.4, 0.9).normalize(), arm: V(0.6, 0, 0.8).normalize() };
  const SOLE = [];
  const PALM = { L: [], R: [] };
  for (const x of [-0.036, 0.036])
    for (const [z, y] of [
      [-0.078, -0.085],
      [0.09, -0.09],
      [0.165, -0.079],
    ])
      SOLE.push(V(x, y, z));
  for (const [k, s] of [
    ['L', -1],
    ['R', 1],
  ])
    PALM[k].push(
      V(0.055 * s, -0.102, 0.073),
      V(0.03 * s, -0.19, 0),
      V(0.03 * s, -0.1, -0.05),
      V(0.028 * s, -0.03, -0.02),
      V(0.028 * s, -0.03, 0.02)
    );
  const XAX = V(1, 0, 0);
  const DROP = 0.04;

  // 腕を下ろしたときの肩の下がり、手首から指先まで
  const HANDL = 0.165;

  Object.assign(Human, { V, Q, clamp, smooth, BONES, B, REF, SOLE, PALM, XAX, DROP, HANDL });
})();
