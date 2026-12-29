// node tests/toss.js 種 強さ 押す秒数(-1=押さない) [Kを押す残り秒 0.7] : トスの高さと、そのあとのアタックを測る
const S = require('./game.js'),
  HZ = S.HZ,
  [, , seed = '1', lv = '0', hold = '0.3', kt = '0.7'] = process.argv,
  m = new S.Match({ seed: +seed * 97, level: +lv, human: true });
m.goalPts = 1e9;
const f = (v, n = 2) => (v ?? NaN).toFixed(n),
  tri = a => {
    a.sort((x, y) => x - y);
    return [0.05, 0.5, 0.95].map(p => f(a[Math.floor((a.length - 1) * p)])).join('/');
  };
const ap = [],
  air = [],
  off = [],
  ty = {};
let pts = 0,
  up = 0,
  t = null,
  n = 0,
  back = 0,
  win = 0,
  blk = 0,
  last = null,
  gap = 0,
  miss = 0;
while (pts < 110) {
  if (m.phase === 'hold' && m.server === 0 && m.t > 0.4) m.startServe(0.4, 0, 0);
  const N = m.next,
    mine = m.phase === 'rally' && m.touch.side === 0 && N && N.side === 0;
  if (mine && !m.arm && !N.p.act) {
    if (m.touch.n === 0) {
      if (m.k - N.t0 > 0.25 * HZ && !m.leave) {
        m.press('J');
        up = m.k + 12;
      }
    } else if (m.touch.n === 1) {
      if (+hold >= 0 && m.k - N.t0 > 0.2 * HZ) {
        m.press('J');
        up = m.k + hold * HZ;
      }
    } else if (N.c && S.SPK[N.c.type] && (N.c.k - m.k) / HZ < +kt) {
      m.press('K');
      up = m.k + 0.5 * S.FILL * HZ;
    }
  }
  if (m.arm && m.k >= up) m.release();
  const wl = m.wall(-1);
  m.step();
  if (t) t.a = Math.max(t.a, m.ball.p.y);
  for (const e of m.events.splice(0)) {
    if (e.t === 'miss' && e.side < 0) miss++;
    if (e.t === 'hit') {
      if (t && e.side < 0) {
        ap.push(t.a);
        if (S.SPK[e.type]) {
          air.push((m.k - t.k) / HZ);
          off.push(Math.abs(e.p.act.B.z - t.z));
          ty[e.type] = (ty[e.type] || 0) + 1;
          n++;
          last = 1;
          if (wl) blk++;
          gap = Math.max(gap, e.gap);
        } else back++;
      } else last = null;
      t = null;
      if (e.side < 0 && e.kind === 'toss') t = { k: m.k, a: 0, z: m.hitter ? m.hitter.p.z : 0 };
    }
    if (e.t === 'point') {
      pts++;
      if (last && e.w === 0) win++;
      last = t = null;
    }
  }
}
console.log(
  `強さ${lv} 押す${hold}秒：頂点 ${tri(ap)}m トスからアタックまで ${tri(air)}秒 横の移動 ${tri(off)}m | アタック${n} 打てず返球${back} 空振り${miss} 隙間${f(gap * 100)}cm ブロックに来た ${f((100 * blk) / n, 0)}% 得点 ${f((100 * win) / n, 0)}% | ${JSON.stringify(ty)}`
);
