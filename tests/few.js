// ダブルスとシングルスの決まりの点検：node tests/few.js
// サーブは両足ともエンドラインのうしろ、1点ごとに相手と交代、2人は順番に打つ、球と足がずれない、止まらない
const { Few, FEW, CL, HZ } = require('./game.js');

const POINTS = 24;
const TOE = 0.135; // 足のまん中からつま先まで（m）
let bad = 0;
const ng = (s, ...a) => {
  bad++;
  console.log('NG', s, ...a);
};

for (const size of [2, 1])
  for (const level of [0, 2]) {
    const m = new Few({ size, seed: 40 + size * 7 + level, level });
    m.goalPts = 1e9;
    const order = [];
    let n = 0,
      foot = 9,
      near = 9,
      gap = 0,
      wait = 0,
      score = [0, 0];
    while (n < POINTS && wait < 12 * HZ) {
      m.step();
      wait = m.phase === 'rally' ? 0 : wait + 1;
      // 投げてから当たるまで、床についている足
      if (m.phase === 'throw')
        for (const F of m.srv.feet) if (F.pos.y < 0.2) foot = Math.min(foot, Math.abs(F.pos.x) - TOE - CL);
      for (const T of m.team)
        if (T.length > 1) near = Math.min(near, Math.hypot(T[0].p.x - T[1].p.x, T[0].p.z - T[1].p.z));
      for (const e of m.events.splice(0)) {
        if (e.t === 'hit') {
          gap = Math.max(gap, e.gap);
          if (e.kind === 'serve') {
            const s = e.side > 0 ? 1 : 0;
            if (m.feeder !== e.p) ng('自分で投げていない');
            order.push([s, m.team[s].indexOf(e.p)]);
          }
        }
        if (e.t === 'miss') ng('空振り');
        if (e.t === 'point') {
          n++;
          score[e.w]++;
          if (score.join() !== m.score.join()) ng('点の数え違い', score, m.score);
        }
      }
    }
    if (n < POINTS) ng('止まった', m.phase, m.score);
    order.forEach(([s, i], k) => {
      if (k && s === order[k - 1][0]) ng('サーブが相手に移らない', k);
      if (size > 1 && k > 1 && i === order[k - 2][1]) ng('同じ人が続けてサーブ', k);
    });
    if (foot < 0) ng('サーブの足が線を踏んだ', foot.toFixed(3));
    if (gap > 1e-6) ng('球と足がずれた', gap);
    console.log(
      `${size}対${size} 強さ${level}　点 ${m.score.join('-')}　線から足まで ${foot.toFixed(2)}m　2人の近さ ${size > 1 ? near.toFixed(2) + 'm' : '-'}`
    );
  }
console.log(bad ? `NG ${bad}` : 'OK', JSON.stringify(FEW.wait));
process.exit(bad ? 1 : 0);
