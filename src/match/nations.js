// 代表戦（match/cup.js のトーナメント）に出る8つの国。書き方は match/clubs.js のクラブと同じ
// 国の名前と、色の組み合わせだけを使う。国旗・協会のマーク・実在の選手・本物の大会の名前は入れない
// code は得点板に出す3文字（スポーツの中継と同じ書き方。どの言葉でも同じ）
// 注目の選手は、その国の動物や伝説に合うキャラを、1人ずつどこかの国に入れている
(() => {
  'use strict';
  const { CLUBS } = Takraw; // match/clubs.js

  const NATIONS = [
    {
      id: 'th',
      name: 'タイ',
      code: 'THA',
      kit: 'uniform_dawn',
      rank: 10,
      stars: [
        [0, 'man_crane'],
        [2, 'man_elephant'],
      ],
      word: 'サーブもアタックも、世界のお手本',
      ab: [0, [7, 8, 8, 8, 7], 0],
    },
    {
      id: 'my',
      name: 'マレーシア',
      code: 'MAS',
      kit: 'uniform_stars',
      rank: 9,
      stars: [[2, 'man_tiger']],
      word: '強気のシザースで、流れを変える',
      ab: [[7, 8, 7, 7, 6], [7, 7, 8, 8, 6], 0],
    },
    {
      id: 'id',
      name: 'インドネシア',
      code: 'INA',
      kit: 'uniform_batik',
      rank: 7,
      stars: [[0, 'man_hawk']],
      word: '強いサーブで、いっきに攻める',
      ab: [0, [6, 7, 7, 7, 6], [7, 6, 6, 7, 6]],
    },
    {
      id: 'mm',
      name: 'ミャンマー',
      code: 'MYA',
      kit: 'uniform_ripple',
      rank: 6,
      stars: [[0, 'man_cat']],
      word: 'やわらかい足で、どんな球も拾う',
      ab: [0, [6, 6, 8, 6, 5], [7, 6, 7, 6, 5]],
    },
    {
      id: 'jp',
      name: '日本',
      code: 'JPN',
      kit: 'uniform_matcha',
      rank: 6,
      stars: [[1, 'man_swallow']],
      word: 'コートじゅうを走って、つなぐ',
      ab: [[6, 7, 7, 7, 5], 0, [7, 6, 6, 7, 5]],
    },
    {
      id: 'vn',
      name: 'ベトナム',
      code: 'VIE',
      kit: 'uniform_bamboo',
      rank: 5,
      stars: [[2, 'man_dragon']],
      word: 'エースにあつめて、打ちきる',
      ab: [[5, 6, 6, 6, 5], [5, 6, 7, 6, 5], 0],
    },
    {
      id: 'kr',
      name: '韓国',
      code: 'KOR',
      kit: 'uniform_ribbon',
      rank: 5,
      stars: [[2, 'man_bear']],
      word: 'いちばん速いアタックが飛んでくる',
      ab: [[6, 6, 6, 6, 6], [6, 6, 6, 6, 6], 0],
    },
    {
      id: 'in',
      name: 'インド',
      code: 'IND',
      kit: 'uniform_mandala',
      rank: 5,
      stars: [[0, 'man_leopard']],
      word: '体ごと飛びこむ、勢いのサーブ',
      ab: [0, [6, 6, 6, 6, 5], [6, 6, 6, 7, 5]],
    },
  ].map(o => ({ ...o, short: o.name }));

  const nationOf = id => NATIONS.find(o => o.id === id);
  // クラブか国。id はどれも重ならない
  const teamOf = id => nationOf(id) || CLUBS.find(o => o.id === id);

  Object.assign(Takraw, { NATIONS, nationOf, teamOf });
})();
