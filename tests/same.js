// node tests/same.js 比べる版のフォルダ [種] : 2つの版の試合を並べて進め、全員の骨の位置と球が1歩ごとに同じかを確かめる
const path = require('path');
const [, , other, seed = '1', steps = '30000'] = process.argv;
const A = require('./game.js');
const B = require(path.resolve(other, 'tests/game.js'));

// 3人1組で、全部のキャラを順に出す
const TEAMS = [];
for (let i = 0; i < A.CHARACTERS.length; i += 3) {
  TEAMS.push([0, 1, 2].map(j => A.CHARACTERS[(i + j) % A.CHARACTERS.length].id));
}

function start(S, team) {
  const m = new S.Match({ seed: +seed, level: seed % 3, human: false });
  m.goalPts = 1e9;
  m.all.forEach((p, i) => (p.ab = S.abilityOf(S.CHARACTERS.find(c => c.id === team[i % 3]))));
  return m;
}

function different(a, b) {
  if (['x', 'y', 'z'].some(k => a.ball.p[k] !== b.ball.p[k])) return '球';
  // 片方の版にしかない骨は比べない（骨は、並びの最後に足す）
  const i = a.all.findIndex((p, n) =>
    b.all[n].cur.some((v, j) => j < p.cur.length && !Object.is(v, p.cur[j]))
  );
  return i < 0 ? '' : `選手${i}`;
}

for (const team of TEAMS) {
  const a = start(A, team);
  const b = start(B, team);
  let bad = '';
  for (let k = 0; k < +steps && !bad; k++) {
    a.step();
    b.step();
    a.events.length = b.events.length = 0;
    bad = different(a, b);
    if (bad) console.log('ちがう', team.join(), `${k}歩目`, bad);
  }
  if (bad) process.exitCode = 1;
  else console.log('同じ', team.join(), `${steps}歩`, a.score.join('-'));
}
