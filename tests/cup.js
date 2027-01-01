// node tests/cup.js [回数] : 大会（src/match/cup.js）を何回も最後まで進めて、組み合わせ・勝ち上がり・順位表・保存がおかしくならないかを見る
const S = require('./game.js'),
  { Cup, CLUBS, NATIONS } = S,
  N = +process.argv[2] || 3000,
  RULE = [
    { goal: 5, need: 1 },
    { goal: 15, need: 1 },
    { goal: 15, need: 2 },
  ];
let bad = 0;
const say = (ok, ...t) => ok || (bad++ < 20 && console.log('おかしい', ...t));
const end = { t: {}, l: {} },
  first = {},
  last = {},
  top = {};
let R0 = 7;
const rnd = () => (R0 = (R0 * 16807) % 2147483647) / 2147483647;
// 自分の試合の点。p = 1点の取りやすさ
const mine = (p, { goal, need }) => {
  const s = [];
  while (!Cup.count(s).includes(need)) {
    const v = [0, 0];
    let t = goal;
    while (Math.max(...v) < t) {
      v[rnd() < p ? 0 : 1]++;
      if (Math.min(...v) === goal - 1) t = goal + 2;
    }
    s.push(v);
  }
  return s;
};
for (let k = 0; k < N; k++) {
  const kind = k % 2 ? 'l' : 't',
    len = k % 3,
    skip = CLUBS[k % 13]?.kit,
    home = NATIONS[(k >> 1) % 8].id;
  let R = Cup.make({ kind, seed: k * 977 + 5, level: k % 3, len, skip, home });
  say(new Set(R.ids).size === 8, 'チームが重なる', R.ids);
  if (kind === 'l') say(!R.ids.some(i => S.teamOf(i)?.kit === skip && skip), '自分と同じユニフォーム', skip);
  else {
    // 自分の国は出ない。タイとマレーシアは、いつも反対の山
    const half = v => R.ids.findIndex(i => (i === 'me' ? home : i) === v) >> 2;
    say(!R.ids.includes(home) && R.ids.every(i => i === 'me' || S.nationOf(i)), '国', R.ids);
    say(half('th') !== half('my'), '強い2つが同じ山', home, R.ids);
  }
  if (kind === 'l') {
    const met = new Set();
    for (const l of R.rounds) {
      say(new Set(l.flatMap(g => [g.a, g.b])).size === 8, '1節に2回出る');
      for (const g of l) met.add([g.a, g.b].sort().join());
    }
    say(R.rounds.length === 7 && met.size === 28, '総当たりでない', met.size);
  }
  const foes = [];
  let n = 0;
  while (!R.end) {
    say(Cup.fine(R), '保存できない形', JSON.stringify(R));
    R = JSON.parse(JSON.stringify(R)); // 保存して読みなおす
    const x = Cup.next(R);
    foes.push(x.foe.id);
    Cup.play(R, mine(0.56 - 0.004 * x.foe.rank, RULE[len]), RULE[len]);
    if (++n > 9) break;
  }
  say(Cup.fine(R), '終わった形', JSON.stringify(R));
  say(new Set(foes).size === foes.length, '同じ相手と2回', foes);
  for (const g of R.rounds.flat()) {
    const { goal, need } = RULE[len],
      c = Cup.count(g.s);
    say(Math.max(...c) === need && g.s.length === c[0] + c[1], 'セットの数', JSON.stringify(g.s));
    for (const [a, b] of g.s) {
      const hi = Math.max(a, b),
        lo = Math.min(a, b);
      say(lo >= goal - 1 ? hi === goal + 2 && lo <= goal + 1 : hi === goal, '点', a, b);
    }
  }
  if (kind === 't') {
    say(
      R.rounds.map(l => l.length).join() === '4,2,1',
      '山の形',
      R.rounds.map(l => l.length)
    );
    say(n === { 1: 3, 2: 3, 3: 2, 5: 1 }[R.end], '順位と試合の数', n, R.end);
    say((R.end === 1) === (Cup.champ(R) === Cup.me(R)), '優勝');
  } else {
    const T = Cup.rows(R);
    say(n === 7 && T.every(t => t.n === 7 && t.w + t.l === 7), '7試合でない');
    say(T.reduce((s, t) => s + t.p, 0) === 56, '勝ち点の合計');
    say(T.reduce((s, t) => s + t.pt, 0) === 0, '点の差の合計');
    say(
      T.every((t, i) => !i || T[i - 1].p >= t.p),
      'ならび順'
    );
  }
  end[kind][R.end] = (end[kind][R.end] || 0) + 1;
  first[foes[0]] = (first[foes[0]] || 0) + 1;
  if (n === (kind === 't' ? 3 : 7)) last[foes.at(-1)] = (last[foes.at(-1)] || 0) + 1;
  const c = R.ids[Cup.champ(R)];
  top[c] = (top[c] || 0) + 1;
}
for (const x of [null, {}, { kind: 't' }, { kind: 'l', ids: [], rounds: [] }, 5, 'a'])
  say(!Cup.fine(x), 'こわれた記録', x);
// 注目の選手が、決めたポジションに入っているか。相手側のならびは、自分側とちがう（src/motion/player.js）
for (const c of [...CLUBS, ...NATIONS]) {
  const m = new S.Match({ seed: 1, level: 2 });
  S.enter(m, c, 2);
  c.ab.forEach((ab, i) => {
    const man = S.starsOf(c).find(v => v.job === 'STA'[i])?.man || { id: 'man_basic', ab },
      want = S.abilityOf(man);
    say(JSON.stringify(m.man(1, 'STA'[i]).ab) === JSON.stringify(want), 'ポジション', c.id, 'STA'[i]);
  });
}
console.log(`${N}回 おかしい所 ${bad}`);
console.log(
  '順位',
  JSON.stringify(end),
  '\n最初の相手',
  JSON.stringify(first),
  '\n最後の相手',
  JSON.stringify(last),
  '\n優勝',
  JSON.stringify(top)
);
process.exit(bad ? 1 : 0);
