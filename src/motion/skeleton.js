// 骨の一覧と、1コマ分の記録の並び順
(() => {
  'use strict';

  const J = [
    'pel',
    'che',
    'nec',
    'hea',
    'hipL',
    'hipR',
    'kneL',
    'kneR',
    'ankL',
    'ankR',
    'aL',
    'aR',
    'uL',
    'uR',
    'shoL',
    'shoR',
    'elbL',
    'elbR',
    'hanL',
    'hanR',
    'pelF',
    'cheF',
    'heaF',
    'heaU',
    'palR',
    'palL',
    'fix', // 体を伸び縮みさせるとき、動かさない所（motion/tall.js）
  ];
  const IDX = {};
  J.forEach((n, i) => (IDX[n] = i * 3));
  const FRAME = J.length * 3;
  const RING = 480;
  const KIND = {
    inside: 'インサイド',
    instep: 'インステップ',
    thigh: 'もも',
    head: 'ヘディング',
    serve: 'サーブ',
    roll: 'ロールスパイク',
    slide: '走りこみロール',
    scis: 'スタンディングシザース',
    fall: '倒れ込みシザース',
    block: 'ブロック',
  };
  const LOCK = {
    inside: 0.44,
    instep: 0.42,
    thigh: 0.42,
    head: 0.42,
    serve: 1.12,
    roll: 0.66,
    slide: 0.76,
    scis: 0.54,
    fall: 0.66,
  };

  Object.assign(Takraw, { IDX, FRAME, RING, KIND, LOCK });
})();
