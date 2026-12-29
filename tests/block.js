// node tests/block.js [種] : ブロックの結果・体へのめり込み・当たった場所を測る
const S = require('./game.js'),
  I = S.IDX,
  q = (a, p) =>
    a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN,
  f = (v, n = 2) => (v ?? NaN).toFixed(n);
const m = new S.Match({ seed: +(process.argv[2] || 1) * 37, level: 1 });
m.goalPts = 1e9;
const R = {
  jump: {},
  hit: {},
  res: {},
  part: {},
  pen: { block: 0, other: 0 },
  deep: { block: 0, other: 0 },
  y: [],
  top: 0,
};
let n = 0,
  cur = null,
  sp = null,
  seen = new Set();
const T0 = Date.now();
const seg = (a, b, r, p) => {
  const d = [0, 1, 2].map(i => b[i] - a[i]),
    l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2,
    t = l
      ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / l))
      : 0;
  return Math.hypot(...[0, 1, 2].map(i => p[i] - a[i] - d[i] * t)) - r - S.R;
};
while (n < 120 && Date.now() - T0 < 50000) {
  const x0 = m.ball.p.x;
  m.step();
  const b = m.ball.p,
    B = [b.x, b.y, b.z];
  for (const e of m.events.splice(0)) {
    if (e.t === 'hit') {
      if (cur) {
        R.res[e.side === cur.side ? '味方が拾う' : '相手が拾う'] =
          (R.res[e.side === cur.side ? '味方が拾う' : '相手が拾う'] || 0) + 1;
        cur = null;
      }
      sp = S.SPK[e.type] ? e : null;
    }
    if (e.t === 'block') {
      const k = e.kind || '-';
      R.hit[k] = (R.hit[k] || 0) + 1;
      R.part[e.part || '-'] = (R.part[e.part || '-'] || 0) + 1;
      cur = e;
    }
    if (e.t === 'point') {
      n++;
      if (cur) {
        const w = e.w === (cur.side > 0 ? 1 : 0) ? 'ブロック側の得点' : 'ブロック側の失点';
        R.res[w] = (R.res[w] || 0) + 1;
        cur = null;
      }
    }
  }
  if (sp && x0 * sp.side > -0.3 && b.x * sp.side <= -0.3) {
    R.y.push(b.y);
    sp = null;
  }
  for (const p of m.all) {
    const A = p.act,
      c = p.cur,
      g = k => [c[I[k]], c[I[k] + 1], c[I[k] + 2]];
    if (A && A.type === 'block') {
      if (m.k === A.kj + 1) R.jump[A.kind || '-'] = (R.jump[A.kind || '-'] || 0) + 1;
      for (const k of ['hea', 'nec', 'pel', 'kneL', 'kneR', 'ankL', 'ankR', 'hanL', 'hanR']) {
        const o = p.old,
          d = Math.hypot(c[I[k]] - o[I[k]], c[I[k] + 1] - o[I[k] + 1], c[I[k] + 2] - o[I[k] + 2]) * 240;
        if (d > R.top) {
          R.top = d;
          R.tk = k + '@' + (m.k - A.kj);
        }
      }
    }
    if (Math.hypot(b.x - p.p.x, b.z - p.p.z) > 1.4 || m.phase === 'throw' || p.tz) continue;
    const G = [
      [g('pel'), g('nec'), 0.15],
      [g('hea'), g('hea'), 0.1],
    ];
    for (const s of 'LR') G.push([g('hip' + s), g('kne' + s), 0.08], [g('kne' + s), g('ank' + s), 0.055]);
    const d = Math.min(...G.map(e => seg(...e, B)));
    if (d < -0.03) {
      const k = A && A.type === 'block' ? 'block' : 'other',
        id = k + p.side + p.role + '-' + Math.floor(m.k / 60);
      if (!seen.has(id)) {
        seen.add(id);
        R.pen[k]++;
      }
      R.deep[k] = Math.max(R.deep[k], -d * 100);
    }
  }
}
console.log(
  n + '点 跳んだ',
  JSON.stringify(R.jump),
  '当たり',
  JSON.stringify(R.hit),
  '部位',
  JSON.stringify(R.part),
  '結果',
  JSON.stringify(R.res),
  '\n  体に3cm以上めり込み: ブロッカー',
  R.pen.block + '回 最大' + f(R.deep.block, 0) + 'cm / ほかの選手',
  R.pen.other + '回 最大' + f(R.deep.other, 0) + 'cm | スパイクがネットの先30cmを通る高さ 10%/50%/90%',
  [0.1, 0.5, 0.9].map(p => f(q(R.y, p))).join('/'),
  '| 関節の最高速',
  f(R.top, 1),
  R.tk,
  ((Date.now() - T0) / 1000).toFixed(0) + 's'
);
