// node tests/land.js [種] : 3 種類のスパイクの着地・めり込み・滑りを測る
const S = require('./game.js'),
  I = S.IDX,
  q = (a, p) =>
    a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : NaN,
  f = (v, n = 2) => (v ?? NaN).toFixed(n);
const m = new S.Match({ seed: +(process.argv[2] || 1) * 71, level: 1 }),
  r = {},
  W = new Map();
m.goalPts = 1e9;
let n = 0;
while (n < 40) {
  m.step();
  for (const e of m.events.splice(0)) {
    if (e.t === 'point') n++;
    if (e.t === 'hit' && S.SPK[e.type]) {
      const R = (r[e.type] ||= {
        n: 0,
        gap: 0,
        y: [],
        sp: [],
        ord: {},
        low: {},
        slip: 0,
        dt: [],
        net: 9,
        top: 0,
        jerk: 0,
      });
      R.n++;
      R.gap = Math.max(R.gap, e.gap * 100);
      R.y.push(e.y);
      R.sp.push(e.speed * 3.6);
      W.set(e.p, { A: e.p.act, t: {}, R, type: e.type });
    }
  }
  for (const [p, w] of W) {
    const c = p.cur,
      o = p.old,
      A = w.A,
      R = w.R,
      y = k => c[I[k] + 1],
      K = A.foot ? 'R' : 'L',
      O = A.foot ? 'L' : 'R',
      t = m.k - A.kl;
    for (const [k, v] of [
      ['蹴り足', y('ank' + K) - 0.092],
      ['逆足', y('ank' + O) - 0.092],
      ['左手', y('hanL') - 0.034],
      ['右手', y('hanR') - 0.034],
      ['腰', y('pel') - 0.165],
      ['背中', y('che') - 0.2],
    ])
      if (v < 0.002 && w.t[k] === undefined) w.t[k] = m.k - A.kc;
    for (const k of ['hea', 'che', 'pel', 'kneL', 'kneR', 'elbL', 'elbR', 'hanL', 'hanR', 'nec']) {
      R.low[k] = Math.min(R.low[k] ?? 9, y(k));
      if (m.k <= A.ke) R.net = Math.min(R.net, c[I[k]] * p.side);
      const d = Math.hypot(c[I[k]] - o[I[k]], c[I[k] + 1] - o[I[k] + 1], c[I[k] + 2] - o[I[k] + 2]) * 240;
      if (d > R.top) {
        R.top = d;
        R.tk = k + '@' + t;
      }
    }
    const pl = A.type === 'roll' || A.type === 'slide' ? K : O;
    if (t === 4) w.f = [c[I['ank' + pl]], c[I['ank' + pl] + 2]];
    if (w.f && t === (A.type === 'roll' ? 56 : 100) && A.grd)
      R.slip = Math.max(R.slip, 100 * Math.hypot(c[I['ank' + pl]] - w.f[0], c[I['ank' + pl] + 2] - w.f[1]));
    if (t > 150 || (!A.grd && t > 60)) {
      if (w.type === 'roll' || w.type === 'slide') {
        const a = [w.t['蹴り足'], w.t['左手'], w.t['右手']];
        R.dt.push((Math.max(...a) - Math.min(...a)) / 0.24);
      }
      const s = Object.entries(w.t)
        .sort((a, b) => a[1] - b[1])
        .map(e => e[0] + ((e[1] - (A.kl - A.kc)) / 0.24).toFixed(0))
        .join('→');
      R.ord[s] = (R.ord[s] || 0) + 1;
      W.delete(p);
    }
  }
}
for (const k in r) {
  const R = r[k],
    best = Object.entries(R.ord).sort((a, b) => b[1] - a[1])[0];
  console.log(
    S.KIND[k],
    R.n + '本 隙間最大',
    f(R.gap),
    'cm 打点',
    f(q(R.y, 0.5)),
    '速さ',
    f(q(R.sp, 0.5), 0),
    '| 着く順(ms)',
    best && best[0],
    best && best[1] + '本',
    '| 足の滑り',
    f(R.slip, 1),
    'cm ネットまで',
    f(R.net),
    '| 関節の最高速',
    f(R.top, 1),
    R.tk,
    '| 最低の高さ',
    Object.entries(R.low)
      .map(e => e[0] + ' ' + f(e[1]))
      .join(' ')
  );
}
for (const k of ['roll', 'slide'])
  if (r[k]) console.log(S.KIND[k], '両手と蹴り足の時間差 最大', Math.max(...r[k].dt).toFixed(0), 'ms');
