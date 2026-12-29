// node tests/quick.js 種 すべらせる時(トスの何秒前) 離す時(打つ何秒前。-1=離さない) : 速攻の入り方と失敗のしかたを測る
const S = require('./game.js'),
  HZ = S.HZ;
const [, , seed = '1', at = '0.6', off = '0.25', pts = '40'] = process.argv;
const m = new S.Match({ seed: +seed * 131, level: 0, human: true, drill: 'spike' });
const out = {},
  why = {},
  sec = [],
  z = [];
let n = 0,
  tK = 0,
  gap = 0,
  miss = 0,
  spd = 0;
while (n < +pts && m.k < 240 * 1200) {
  const N = m.next,
    T = m.touch.n;
  if (m.phase === 'rally' && N && N.side === 0) {
    if (T === 1 && N.c && !m.arm && (N.c.k - m.k) / HZ < +at + 0.05) m.press('J');
    if (T === 1 && N.c && m.arm && !m.arm.q && !m.arm.nx && (N.c.k - m.k) / HZ < +at) m.slide();
    if (T === 2 && m.arm && m.arm.held && +off >= 0 && N.p.act && (N.p.act.kc - m.k) / HZ < +off) m.release();
    if (T === 2 && m.arm && m.arm.q && N.p.act && !N.seenG) {
      N.seenG = 1;
      const g = m.quickGauge();
      z.push([g.lo, g.hi]);
    }
  }
  m.step();
  for (const e of m.events.splice(0)) {
    if (e.t === 'miss') miss++;
    if (e.t === 'hit') {
      gap = Math.max(gap, e.gap);
      if (e.kind === 'toss') tK = m.k;
      if (S.SPK[e.type]) {
        sec.push((m.k - tK) / HZ);
        const k = (e.quick ? '速攻' : 'ふつう') + e.type;
        out[k] = (out[k] || 0) + 1;
        spd = Math.max(spd, e.speed);
      } else if (m.touch.n === 3) out.返球 = (out.返球 || 0) + 1;
    }
    if (e.t === 'point' || e.t === 'rep') {
      n++;
      const w = e.w === 0 ? '入った' : e.cause || e.why || '?';
      why[w] = (why[w] || 0) + 1;
    }
  }
}
sec.sort((a, b) => a - b);
console.log(
  `すべらせ${at}秒前 離す${off}秒前`,
  JSON.stringify(out),
  JSON.stringify(why),
  `トスから ${sec[0]?.toFixed(2)}〜${sec.at(-1)?.toFixed(2)}秒 隙間${(gap * 100).toFixed(1)}cm 空振り${miss} 最速${(spd * 3.6).toFixed(0)}km/h 緑 ${z[0]?.map(v => v.toFixed(2)).join('〜')}`
);
