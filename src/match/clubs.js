// リーグ戦（match/cup.js）に出る10のクラブ。国の代表は match/nations.js。名前はどれもオリジナルで、実在のクラブの名前・マーク・選手は入れない
// いちばんの相手はタイの人なので、名前はタイ語（lang/th.js）を先に決めて、日本語と英語をそれに合わせている。
// タイの愛称らしい「動物や名物＋強い言葉」にする。王室・国章・仏教にかかわるもの（ガルーダなど）は使わない
//
// id    保存に使う名前（あとから変えない）
// name  名前。short は表や得点板に出す短い名前（得点板に入るように、日本語は4文字まで）
// kit   着るユニフォーム（shop/uniforms-team.js、shop/uniforms-cup.js）
// rank  強さ（1〜10）。相手の強さと、ほかの試合の勝ちやすさを決める
// stars 注目の選手 [どのポジションか（0 = サーバー、1 = トサー、2 = アタッカー）、キャラの id] のならび
// word  どんなクラブか、ひとこと
// ab    3人の能力。項目はキャラと同じ [アタック, サーブ, レシーブ, スピード, ブロック]。stars の所は、キャラの能力を使う
(() => {
  'use strict';
  const { CHARACTERS, abilityOf, LEVELS } = Takraw; // characters/roster.js、ability/base.js、ability/levels.js
  const { clamp, lerp } = Takraw; // core/math.js

  const CLUBS = [
    {
      id: 'pandan',
      name: 'パンダンフロッグス',
      short: 'パンダン',
      kit: 'uniform_pandan',
      rank: 1,
      stars: [[1, 'man_swallow']],
      word: '走りまわって、球を落とさない',
      ab: [[4, 4, 6, 7, 4], 0, [4, 4, 5, 7, 4]],
    },
    {
      id: 'comet',
      name: 'ゴーストコメッツ',
      short: 'ゴースト',
      kit: 'uniform_comet',
      rank: 2,
      stars: [[0, 'man_leopard']],
      word: '飛びこむサーブで先に攻める',
      ab: [0, [5, 5, 4, 6, 4], [6, 5, 4, 6, 4]],
    },
    {
      id: 'city',
      name: 'ネオントゥクトゥク',
      short: 'ネオン',
      kit: 'uniform_city',
      rank: 3,
      stars: [[0, 'man_hawk']],
      word: 'するどいサーブで点をかさねる',
      ab: [0, [5, 6, 6, 5, 4], [6, 6, 5, 5, 5]],
    },
    {
      id: 'betta',
      name: 'サイアムベタ',
      short: 'ベタ',
      kit: 'uniform_betta',
      rank: 4,
      stars: [[0, 'man_cat']],
      word: 'やわらかいレシーブでねばる',
      ab: [0, [5, 5, 8, 6, 5], [6, 5, 7, 6, 5]],
    },
    {
      id: 'dusk',
      name: 'ロータスクレインズ',
      short: 'ロータス',
      kit: 'uniform_dusk',
      rank: 5,
      stars: [[0, 'man_crane']],
      word: '片足立ちのサーブでくずす',
      ab: [0, [5, 6, 7, 6, 5], [7, 6, 6, 6, 5]],
    },
    {
      id: 'ember',
      name: '激辛フォックス',
      short: '激辛',
      kit: 'uniform_ember',
      rank: 6,
      stars: [[2, 'man_tiger']],
      word: '速いトスから、真上のシザース',
      ab: [[6, 7, 6, 6, 5], [5, 6, 7, 7, 5], 0],
    },
    {
      id: 'peaks',
      name: 'ストーンジャイアンツ',
      short: 'ストーン',
      kit: 'uniform_peaks',
      rank: 7,
      stars: [[2, 'man_elephant']],
      word: 'ネットの前の、高い壁',
      ab: [[6, 7, 6, 5, 8], [6, 6, 7, 5, 8], 0],
    },
    {
      id: 'harbor',
      name: 'クロコテイルズ',
      short: 'クロコ',
      kit: 'uniform_harbor',
      rank: 8,
      stars: [[2, 'man_bear']],
      word: 'しっぽのような蹴りで押しきる',
      ab: [[7, 7, 7, 6, 6], [6, 7, 7, 7, 6], 0],
    },
    {
      id: 'rocket',
      name: 'スカイロケッツ',
      short: 'ロケッツ',
      kit: 'uniform_rocket',
      rank: 9,
      stars: [],
      word: '3人とも穴のない、名門クラブ',
      ab: [
        [7, 8, 7, 7, 7],
        [7, 7, 8, 7, 7],
        [8, 7, 7, 7, 7],
      ],
    },
    {
      id: 'roof',
      name: 'ラタンレジェンズ',
      short: 'ラタン',
      kit: 'uniform_roof',
      rank: 10,
      stars: [[2, 'man_dragon']],
      word: '万能エースがいる優勝候補',
      ab: [[7, 8, 7, 7, 7], [7, 7, 8, 8, 7], 0],
    },
  ];
  // えらんだ難易度（0〜2）の中で、クラブの強さぶんだけ相手を強く・弱くする。押すタイミングの幅（grip）は、難易度のまま変えない
  const SPAN = [-0.25, 0.5];
  const levelOf = (club, level) => {
    const v = clamp(level + lerp(SPAN[0], SPAN[1], (club.rank - 1) / 9), 0, LEVELS.length - 1),
      a = LEVELS[Math.floor(v)],
      b = LEVELS[Math.ceil(v)],
      o = {};
    for (const k in a) o[k] = typeof a[k] === 'number' ? lerp(a[k], b[k], v % 1) : a[k];
    o.grip = LEVELS[level].grip;
    return o;
  };

  // やさしい試合ほど、選手の能力の差を小さくする
  const EASE = [0.4, 0.75, 1];
  // job = S サーバー、T トサー、A アタッカー。コートの相手側は S・A・T の順にならぶ（motion/player.js）ので、番号ではなく job で選手を決める
  const JOB = 'STA';
  const starsOf = club =>
    club.stars.map(([at, id]) => ({ job: JOB[at], man: CHARACTERS.find(c => c.id === id) }));
  const powerOf = (club, level) =>
    club.ab.map((ab, i) => {
      const o = starsOf(club).find(v => v.job === JOB[i])?.man || { id: 'man_basic', ab };
      return abilityOf({ ...o, ab: o.ab.map(v => 5 + (v - 5) * EASE[level]) });
    });

  // 試合の相手を、そのチーム（クラブか国）にする
  const enter = (m, club, level) => {
    const L = levelOf(club, level),
      mine = m.lvl;
    m.lvl = side => (side ? L : mine.call(m, side));
    powerOf(club, level).forEach(
      (ab, i) => m.six.find(p => p.side > 0 && p.job === JOB[i]) && (m.man(1, JOB[i]).ab = ab)
    );
  };

  Object.assign(Takraw, { CLUBS, levelOf, starsOf, enter });
})();
