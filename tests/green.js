// アタックの緑：トスの高さ、押し始め、離す瞬間ごとに、緑の幅と結果を見る
// node tests/green.js 種 トスを押す秒数 [1つの条件の本数 24] [当たる何秒前に押すか 0.8]
const S = require('./game.js'),
  HZ = S.HZ,
  [, , seed = '1', hold = '0.3', many = '24', press = '0.8'] = process.argv,
  f = (v, n = 2) => (v ?? NaN).toFixed(n),
  mid = a => a.sort((x, y) => x - y)[Math.floor(a.length / 2)],
  span = (a, n) => `${f(Math.min(...a), n)}〜${f(mid(a), n)}〜${f(Math.max(...a), n)}`,
  // 離す時刻（当たる瞬間を 0 とした秒）。w は緑の幅
  SPOT = {
    '緑の0.10秒前': w => S.HIT.after - w - 0.1,
    '緑の0.02秒前': w => S.HIT.after - w - 0.02,
    緑のはじめ: w => S.HIT.after - w + 0.008,
    緑の中央: w => S.HIT.after - w / 2,
    当たる瞬間: () => 0,
    '当たった0.05秒あと': () => 0.05,
    '当たった0.09秒あと': () => 0.09,
  };
const wide = [],
  top = [],
  gap = [];
const rows = [];
for (const [name, at] of Object.entries(SPOT)) {
  const m = new S.Match({ seed: +seed * 131, level: 1, human: true }),
    c = {},
    fast = [];
  m.goalPts = 1e9;
  let n = 0,
    up = 0,
    mine = false,
    net = false,
    hitK = 0;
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
      } else if (m.touch.n === 2 && N.c && S.SPK[N.c.type] && (N.c.k - m.k) / HZ < +press) {
        m.press('K');
        up = 0;
      }
    }
    if (m.arm && m.arm.held && m.arm.key !== 'K' && m.k >= up) m.release();
    const g = m.arm && m.arm.key === 'K' && m.arm.held && m.ballGauge(),
      kc = g && (N.p.act ? N.p.act.kc : N.c.k),
      w = g && (g.hi - g.lo) * S.HIT.bar;
    if (g && (m.k - kc) / HZ >= at(w)) {
      wide.push(w);
      top.push(m.topY);
      m.release();
    } else if (m.lateHit && (m.k - hitK) / HZ >= at(0)) m.release();
    m.step();
    for (const e of m.events.splice(0)) {
      if (e.t === 'netin') net = true;
      const own = e.t === 'hit' && e.side < 0 && S.SPK[e.type];
      if (own) {
        mine = true;
        net = false;
        hitK = m.k;
        fast.push(e.speed * 3.6);
        if (m.lateHit) gap.push((m.lateHit.g.at - m.lateHit.g.hit) * S.HIT.bar);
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
  rows.push(`  ${name}：${JSON.stringify(c)} 中央 ${f(mid(fast), 0)}km/h`);
}
console.log(
  `トスを ${hold}秒、アタックは当たる ${press}秒前に押す：山 ${span(top)}m、緑の幅 ${span(wide)}秒、` +
    `当たった瞬間のゲージのずれ ${f(Math.min(...gap), 3)}〜${f(Math.max(...gap), 3)}秒\n${rows.join('\n')}`
);
