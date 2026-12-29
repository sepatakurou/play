// フェイントサーブ：ゲージのどこで離すとどうなるか。node tests/zone.js 強さ 引き
const S = require('./game.js'),
  HZ = 240,
  lv = +process.argv[2] || 0,
  ax = +(process.argv[3] ?? -1),
  Z = S.DZONE,
  P = [
    0.02,
    0.15,
    0.3,
    0.4,
    Z.lo - 0.012,
    Z.lo - 0.001,
    Z.lo + 0.001,
    0.54,
    Z.hi - 0.001,
    Z.hi + 0.001,
    Z.hi + 0.012,
    0.7,
    0.85,
    1,
  ],
  out = [];
for (const p of P) {
  const c = {};
  for (let i = 0; i < 14; i++) {
    const m = new S.Match({ seed: 900 + i * 7, level: lv, human: true });
    let done = 0,
      k = 0,
      hits = 0,
      ni = 0;
    while (!done && k++ < HZ * 25) {
      if (m.phase === 'hold') {
        m.wind = true;
        if (m.t > 0.7) m.startServe(p, ax, ((i % 7) - 3) / 3, true);
      }
      m.step();
      for (const e of m.events.splice(0)) {
        if (e.t === 'netin') ni = 1;
        if (e.t === 'hit' && e.side > 0) {
          done = 1;
          c['入り拾う'] = (c['入り拾う'] || 0) + 1;
        }
        if (e.t === 'point') {
          done = 1;
          const n = e.w === 0 ? '入り決まる' : (e.why || '床') + '/' + (e.cause || '-');
          c[n + (ni ? '+ネットイン' : '')] = (c[n + (ni ? '+ネットイン' : '')] || 0) + 1;
        }
      }
    }
  }
  out.push(p.toFixed(3) + (p >= Z.lo && p <= Z.hi ? ' [緑] ' : ' ') + JSON.stringify(c));
}
console.log('強さ' + lv + ' 引き' + ax + '\n' + out.join('\n'));
