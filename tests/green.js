// トスの高さと、アタックの緑の幅。緑のふちで離した結果も見る。node tests/green.js 種 トスを押す秒数 [緑の本数 24]
const S = require('./game.js'),
  HZ = S.HZ,
  [, , seed = '1', hold = '0.3', many = '24'] = process.argv,
  f = (v, n = 2) => (v ?? NaN).toFixed(n),
  mid = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)],
  span = (a, n) => `${f(Math.min(...a), n)}〜${f(mid(a), n)}〜${f(Math.max(...a), n)}`,
  SPOT = {
    '緑の少し前(0.02秒)': (z, s) => z.lo - 0.02 / s,
    緑のはじめ: z => z.lo + 0.004,
    緑の中央: z => (z.lo + z.hi) / 2,
    緑のおわり: z => z.hi - 0.004,
    '緑の少しあと(0.06秒)': (z, s) => Math.min(1, z.hi + 0.06 / s),
  };
const w = [],
  top = [],
  res = {};
for (const [name, at] of Object.entries(SPOT)) {
  const m = new S.Match({ seed: +seed * 131, level: 1, human: true }),
    c = (res[name] = {});
  m.goalPts = 1e9;
  let n = 0,
    up = 0,
    mine = false,
    net = false;
  for (let i = 0; i < HZ * 900 && n < +many; i++) {
    const N = m.next,
      my = m.phase === 'rally' && m.touch.side === 0 && N && N.side === 0;
    if (m.phase === 'hold' && m.server === 0 && m.t > 0.4) m.startServe(0.5, 0, 0);
    if (my && !m.arm && !N.p.act) {
      if (m.touch.n === 0 && m.recvT() !== null && m.recvT() < 0.25) {
        m.press('J');
        up = m.k + 12;
      } else if (m.touch.n === 1 && m.k - N.t0 > 0.2 * HZ) {
        m.press('J');
        up = m.k + +hold * HZ;
      } else if (m.touch.n === 2 && N.c && S.SPK[N.c.type] && (N.c.k - m.k) / HZ < 0.86) {
        m.press('K');
        up = 0;
      }
    }
    if (m.arm && m.arm.held) {
      if (m.arm.key !== 'K') m.k >= up && m.release();
      else if (my && m.next.c && m.arm.pow >= at(m.zone(m.next), S.FILL)) {
        const z = m.zone(m.next);
        m.release();
        w.push((z.hi - z.lo) * S.FILL);
        top.push(m.topY);
      }
    }
    m.step();
    for (const e of m.events.splice(0)) {
      if (e.t === 'netin') net = true;
      const own = e.t === 'hit' && e.side < 0 && S.SPK[e.type];
      if (own) {
        mine = true;
        net = false;
      } else if (mine && (e.t === 'hit' || e.t === 'point')) {
        const r =
          (e.t === 'hit' || e.w === 0 ? '入る' : e.cause === 'net' ? 'ネット' : e.why || e.cause || '外') +
          (net ? '(ネットイン)' : '');
        c[r] = (c[r] || 0) + 1;
        mine = net = false;
        n++;
      }
    }
  }
}
console.log(
  `トスを ${hold}秒押す：山 ${span(top)}m、緑の幅 ${span(w)}秒` +
    '\n' +
    Object.entries(res)
      .map(([k, c]) => `  ${k} ${JSON.stringify(c)}`)
      .join('\n')
);
