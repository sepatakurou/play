// node tests/test.js [種] : 自動対戦で、隙間・空振り・ラリーの長さ・体の動きの乱れを測る
const S = require('./game.js'),
  q = (a, p) =>
    a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN;
const seed = +(process.argv[2] || 1),
  pts = +(process.argv[3] || 40),
  lv = +(process.argv[4] || 1),
  m = new S.Match({ seed: seed * 97, level: lv }),
  by = {},
  miss = {},
  why = {},
  rl = [];
let top = 0,
  topW = '',
  nan = 0,
  n = 0,
  k0 = Date.now();
m.goalPts = 1e9;
while (n < pts && m.k < pts * 20 * S.HZ) {
  m.step();
  for (const e of m.events.splice(0)) {
    if (e.t === 'hit') {
      const b = (by[e.name + '/' + S.KIND[e.type]] ||= { n: 0, g: [], sp: [], y: [] });
      b.n++;
      b.g.push(e.gap * 100);
      b.sp.push(e.speed * 3.6);
      b.y.push(e.y);
    }
    if (e.t === 'miss') miss[e.type] = (miss[e.type] || 0) + 1;
    if (e.t === 'block') why.block = (why.block || 0) + 1;
    if (e.t === 'point') {
      n++;
      rl.push(e.rally);
      why[e.out ? 'アウト' : 'イン'] = (why[e.out ? 'アウト' : 'イン'] || 0) + 1;
    }
  }
  for (const p of m.all) {
    for (const F of p.feet)
      if (F.top > top) {
        top = F.top;
        topW = [p.act?.type || '-', F.st, p.act ? m.k - p.act.kc : ''].join();
      }
    for (let i = 0; i < S.FRAME; i += 7) if (!Number.isFinite(p.cur[i])) nan++;
  }
}
console.log(
  '点',
  n,
  m.score.join('-'),
  '| 接触',
  m.stats.hits,
  '空振り',
  JSON.stringify(miss),
  '| ラリー 中央',
  q(rl, 0.5),
  '最長',
  Math.max(...rl),
  '|',
  JSON.stringify(why),
  '| 足の最高速',
  top.toFixed(1),
  topW,
  'NaN',
  nan,
  `${((Date.now() - k0) / 1000).toFixed(1)}s`
);
for (const [k, b] of Object.entries(by))
  console.log(
    '  ',
    k.padEnd(16, '　'),
    String(b.n).padStart(4),
    '本 隙間最大',
    Math.max(...b.g).toFixed(2),
    'cm  速さ中央',
    q(b.sp, 0.5).toFixed(0),
    'km/h  打点',
    q(b.y, 0.5).toFixed(2),
    'm'
  );
