// 選手の特徴の映像の場面が、ねらいどおりの技になるかを確かめる：node tests/scenes.js（動きや打ち方を変えたあとに）
const S = require('./game.js');
const { HZ, SCENES, CHARACTERS } = S;
// 場面ごとに、出るはずの出来事と、点が入る側（0 = 自分）
const want = {
  fall: 'fall',
  scis: 'scis',
  roll: 'roll',
  slide: 'slide',
  quick: 'fall',
  block: 'block',
  toss: 'inside',
  run: 'inside',
};
let bad = 0;
for (const c of CHARACTERS)
  for (const kind of c.show || ['serve', 'toss', 'scis']) {
    const X = S.makeScene(kind, S.abilityOf(c));
    const k0 = X.m.k;
    let got = '',
      fast = kind !== 'quick',
      end = null;
    for (let i = 0; i < 6 * HZ && !end; i++) {
      S.stepScene(X);
      for (const e of X.m.events.splice(0)) {
        if (!got && X.k) got = e.t === 'block' ? 'block' : e.type;
        if (kind === 'quick' && got === 'fall' && !fast) fast = !!e.quick;
        if (e.t === 'point') end = e;
      }
    }
    const ok = X.k && fast && got === (want[kind] || 'serve') && end && end.w === 0;
    if (!ok) bad++;
    console.log(
      ok ? 'よい' : 'ちがう',
      c.name,
      SCENES[kind].name,
      `用意 ${k0}歩`,
      X.k ? `見せ場 ${((X.k - k0) / HZ).toFixed(2)}秒` : '見せ場なし',
      `実際 ${got || '-'}`,
      end ? `点 ${end.w ? '相手' : '自分'}${end.why}` : '点なし'
    );
  }
process.exitCode = bad ? 1 : 0;
