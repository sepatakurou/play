// node tests/skill.js serve|attack [種] : 押し方（ためた量・ねらい）ごとに、サーブやアタックがどうなるかを数える
const S = require('./game.js'),
  HZ = S.HZ,
  [, , mode = 'serve', seed = '1'] = process.argv,
  m = new S.Match({ seed: +seed * 77, level: 1, human: true });
m.goalPts = 1e9;
const T0 = Date.now(),
  R = {};
const list = (e, d) => (process.env[e] ? process.env[e].split(',').map(Number) : d),
  P = list('P', [0.08, 0.2, 0.27, 0.34, 0.5, 0.7, 0.78, 0.86, 0.95]),
  AZ = list('AZ', [0, 0.7, 1.0, 1.22, 1.32]),
  plan = [];
for (const p of P) plan.push([p, 0]);
for (const a of AZ.slice(1)) plan.push([0.55, a]);
let i = 0,
  cur = null,
  want = plan[0],
  err = [],
  zones = [];
const N0 = mode === 'serve' ? 14 : 30;
const end = w => {
    if (!cur) return;
    const r = (R[cur.key] = R[cur.key] || {});
    r[w] = (r[w] || 0) + 1;
    cur = null;
  },
  done = () => Object.values(R).reduce((a, r) => a + Object.values(r).reduce((x, y) => x + y, 0), 0);
while (done() < plan.length * N0 && Date.now() - T0 < 50000) {
  const N = m.next,
    mine = m.phase === 'rally' && m.touch.side === 0 && N && N.side === 0;
  m.stick = { x: 0, y: 0, z: 0 };
  if (m.phase === 'hold' && m.server === 0 && m.t > 0.4) {
    if (mode === 'serve') {
      want = plan[i++ % plan.length];
      m.startServe(want[0], 0, want[1]);
    } else m.startServe(0.5, 0, 0);
  }
  if (mine && !m.arm && !N.p.act) {
    if (m.touch.n < 2) {
      if (!m.leave) m.press('J');
    } else if (N.c && S.SPK[N.c.type]) {
      want = plan[i++ % plan.length];
      m.press('K');
    }
  }
  if (m.arm && m.arm.key === 'K') {
    if (m.arm.pow >= want[0]) m.release();
    if (m.arm.az < want[1] - 0.005) m.stick.z = 1;
  } else if (m.arm && m.k - m.arm.k > 60) m.release();
  m.step();
  for (const e of m.events.splice(0)) {
    if (e.t === 'hit') {
      if (cur) end(cur.cord ? 'ネットインを拾われる' : '拾われる');
      if (e.side < 0 && (mode === 'serve' ? e.type === 'serve' : e.kind === 'attack')) {
        const sv = mode === 'serve',
          o = sv ? m.sv : cur0,
          z = sv ? S.SZONE : z0,
          q = m.aimSpot(o, z, sv),
          p = sv ? o.power : o.pow;
        cur = { key: want.join(' / ') };
        if (!sv) zones.push([z.lo, z.hi]);
        if (Math.abs(p - want[0]) > 0.02 || Math.abs((o.az || 0) - want[1]) > 0.06)
          cur.key = '準備が間に合わず';
        else if (p >= z.lo) {
          const l = m.landing();
          if (l) err.push(Math.hypot(l.x - q.x, l.z - q.z));
        }
      }
    } else if (e.t === 'netin' && cur) cur.cord = 1;
    else if (e.t === 'block') end('ブロック');
    else if (e.t === 'point')
      end(
        (cur && cur.cord ? 'ネットイン→' : '') +
          ({ net: 'ネット', out: 'アウト', under: '下外' }[e.why] || '得点') +
          (e.cause ? '(' + { low: 'ため不足', over: 'ためすぎ', side: '端' }[e.cause] + ')' : '')
      );
  }
  var cur0 = m.arm ? { ...m.arm } : cur0,
    z0 = m.next && m.next.c && m.next.p.act ? m.zone(m.next) : z0;
}
for (const [p, a] of plan) {
  const r = R[p + ' / ' + a];
  if (r)
    console.log(
      `ため ${p.toFixed(2)} 横 ${a.toFixed(2)}`,
      Object.entries(r)
        .sort((x, y) => y[1] - x[1])
        .map(([k, v]) => k + ' ' + v)
        .join(' / ')
    );
}
if (R['準備が間に合わず']) console.log('準備が間に合わず', JSON.stringify(R['準備が間に合わず']));
err.sort((x, y) => x - y);
console.log(
  '輪と実際に落ちる所のずれ 中央',
  (err[err.length >> 1] * 100).toFixed(0) + 'cm 最大',
  (err.at(-1) * 100).toFixed(0) + 'cm',
  err.length + '本'
);
if (zones.length) {
  const w = zones.map(z => (z[1] - z[0]) * S.FILL).sort((a, b) => a - b);
  console.log(
    'ちょうどいい幅（秒） 最小',
    w[0].toFixed(2),
    '中央',
    w[w.length >> 1].toFixed(2),
    '最大',
    w.at(-1).toFixed(2)
  );
}
