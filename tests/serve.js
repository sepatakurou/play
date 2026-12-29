// 自分のサーブ：投げのぶれと緑の関係、緑のふちで離した結果、当たりの正確さ
// node tests/serve.js 種 K|L [本数 40] [練習でぶれなし=1] [選手 man_...] [引く量 0〜1]
const S = require('./game.js'),
  HZ = S.HZ,
  [, , seed = '1', key = 'K', many = '40', calm = '0', man = '', pull = '0'] = process.argv,
  f = (v, n = 2) => (v ?? NaN).toFixed(n),
  bar = S.SERVE.bar,
  span = (a, n = 2) => {
    a.sort((x, y) => x - y);
    return [0, 0.5, 1].map(q => f(a[Math.floor((a.length - 1) * q)], n)).join('〜');
  },
  SPOT = {
    '緑の0.08秒前': z => z.lo - 0.08 / bar,
    '緑の0.02秒前': z => z.lo - 0.02 / bar,
    緑のはじめ: z => z.lo + 0.003,
    緑の中央: z => (z.lo + z.hi) / 2,
    緑のおわり: z => z.hi - 0.004,
    '緑の0.06秒あと': z => z.hi + 0.06 / bar,
    離さない: () => 9,
  };
const rows = [],
  gaps = [],
  off = [],
  flew = [],
  deep = [],
  high = [],
  out = [];
for (const [name, at] of Object.entries(SPOT)) {
  const m = new S.Match({
      seed: +seed * 131,
      level: 1,
      human: true,
      drill: +calm ? 'serve' : null,
      steady: +calm ? Infinity : 0,
    }),
    c = {};
  m.goalPts = 1e9;
  m.stick = { x: -pull, y: 0, z: 0 };
  if (man) m.team[0].forEach(p => (p.ab = S.abilityOf(S.CHARACTERS.find(q => q.id === man))));
  let n = 0,
    row = null,
    net = false,
    rel = false,
    fast = [];
  for (let i = 0; i < HZ * 1200 && n < +many; i++) {
    if (m.phase === 'hold' && m.server === 0 && m.t > 0.3) {
      m.callServe(key);
      row = { k: m.k, top: 0, z: m.sv.z, thin: m.sv.thin, T: m.sv.T };
      rel = false;
    }
    if (m.phase === 'throw' && row && !rel) {
      if (m.released) row.top = Math.max(row.top, m.ball.p.y);
      if (m.sv.p >= at(m.sv.z)) {
        m.release(key);
        rel = true;
      }
    }
    m.step();
    for (const e of m.events.splice(0)) {
      if (e.t === 'miss' && row) c['空振り'] = (c['空振り'] || 0) + 1;
      if (e.t === 'netin') net = true;
      if (e.t === 'hit' && e.type === 'serve' && e.side < 0) {
        gaps.push(e.gap);
        const a = e.p.act;
        off.push(Math.hypot(a.B.x - m.ball.p.x, a.B.y - m.ball.p.y, a.B.z - m.ball.p.z));
        row.kick = (m.k - row.k) / HZ;
        row.v = e.speed * 3.6;
        if (name === '緑の中央') {
          const l = m.landing();
          flew.push(l.n / HZ);
          deep.push(l.x);
          let q = 0;
          for (let i = 0; i < l.n; i++) q = Math.max(q, m.predict(i).p.y);
          high.push(q);
        }
        fast.push([row.thin, row.v]);
        if (rows.length < 400) rows.push(row);
      } else if (row && row.kick && (e.t === 'hit' || e.t === 'point')) {
        const r =
          (e.t === 'hit' ? '拾われる' : e.w === 0 ? 'エース' : e.cause || e.why) +
          (net ? '(ネットイン)' : '');
        c[r] = (c[r] || 0) + 1;
        n++;
        row = null;
        net = false;
      }
    }
    // 相手が触ったら、次の点へ（サーブだけを見る）
    if (!row && m.phase === 'rally' && m.server === 0) m.point(0, 'test');
    if (m.phase === 'dead') m.t += 0.05;
    if (m.server === 1 && !m.drill && m.phase !== 'dead') {
      m.server = 0;
      m.newPoint();
    }
  }
  out.push(`  ${name} ${JSON.stringify(c)}`);
}
const w = rows.map(r => (r.z.hi - r.z.lo) * bar),
  q = (lo, hi) => rows.filter(r => r.top >= lo && r.top < hi),
  avg = a => a.reduce((s, x) => s + x, 0) / a.length;
console.log(
  `${key === 'L' ? 'フェイントサーブ' : 'サーブ'} ${man}：投げの山 ${span(rows.map(r => r.top))}m、緑の幅 ${span(w)}秒、` +
    `押してから緑まで ${span(rows.map(r => r.kick - r.T + r.z.lo * bar))}秒、押してから当たるまで ${span(rows.map(r => r.kick))}秒\n` +
    [
      [0, 2.8],
      [2.8, 3.2],
      [3.2, 9],
    ]
      .map(([a, b]) => [a, q(a, b)])
      .filter(([, l]) => l.length)
      .map(
        ([a, l]) =>
          `  山が${a ? (a < 3 ? 'ふつう' : '高い') : '低い'}：緑のまん中 手を離れて${f(avg(l.map(r => ((r.z.lo + r.z.hi) / 2) * bar)))}秒（ゲージの${f(avg(l.map(r => (r.z.lo + r.z.hi) / 2)) * 100, 0)}%）`
      )
      .join('\n') +
    `\n  隙間の最大 ${f(Math.max(...gaps) * 100)}cm、球と打点のずれの最大 ${f(Math.max(...off) * 100)}cm\n` +
    `  緑の中央で打った球：落ちる所 ${span(deep)}m、山のてっぺん ${span(high)}m、飛ぶ時間 ${span(flew)}秒、速さ ${span(
      rows.map(r => r.v),
      0
    )}km/h\n` +
    out.join('\n')
);
