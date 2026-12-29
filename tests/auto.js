// node tests/auto.js 種 [human] : 打ち方が「トスが上がった瞬間の位置」だけで決まっているか。human は矢印をでたらめに倒し、K もばらばらの時刻に押す
const S = require('./game.js'),
  hum = process.argv[3] === 'human',
  m = new S.Match({ seed: +process.argv[2] * 53, level: 1, human: hum });
m.goalPts = 1e9;
let n = 0,
  at = null,
  ok = 0,
  bad = 0,
  ret = {},
  top = 0,
  sw = 0,
  tp = null,
  gap = 0,
  miss = 0;
const cnt = { roll: 0, slide: 0, scis: 0, fall: 0 },
  by = {};
let R = 99 + +process.argv[2];
const rnd = () => (R = (R * 16807) % 2147483647) / 2147483647;
let press = 9;
while (n < 45 && m.k < 240 * 900) {
  if (m.arm && m.arm.key === 'K' && m.arm.pow >= 0.5) m.release();
  m.step();
  const N = m.next;
  if (hum) {
    if (m.phase === 'hold' && m.server === 0 && m.t > 0.3) m.startServe(0.5, 0, rnd() * 2 - 1);
    if (m.k % 90 === 0) {
      const a = rnd() * 6.28;
      m.stick = rnd() < 0.3 ? { x: 0, y: 0, z: 0 } : { x: Math.cos(a), y: 0, z: Math.sin(a) };
    }
    if (m.phase === 'rally' && N && N.side === 0 && !m.arm) {
      if (m.touch.n < 2) m.press('J');
      else if (N.c && S.SPK[N.c.type] && (N.c.k - m.k) / 240 < press) {
        by.last = press;
        m.press('K');
      }
    }
  }
  if (at && N && N.side === at.side && m.touch.n === 2) {
    if (N.c && S.SPK[N.c.type]) {
      const ty = N.c.type === 'fall' ? 'scis' : N.c.type === 'slide' ? 'roll' : N.c.type;
      if (tp && tp !== ty) sw++;
      tp = ty;
    }
  }
  for (const e of m.events.splice(0)) {
    if (e.t === 'point') n++;
    if (e.t === 'miss') miss++;
    if (e.t !== 'hit') continue;
    gap = Math.max(gap, e.gap);
    if (e.kind === 'toss') {
      at = { side: e.side > 0 ? 1 : 0, pos: m.all.map(p => ({ ...p.p })) };
      tp = null;
      press = 0.45 + rnd() * 0.75;
    } else if (S.SPK[e.type] && at) {
      const p = e.p,
        d = (e.p.act.B.z - at.pos[m.all.indexOf(p)].z) * p.offSide(p.dom ? 1 : -1).z;
      cnt[e.type]++;
      (e.type === 'roll' || e.type === 'slide') === d > 0 ? ok++ : bad++;
      at = null;
      if (hum && e.side < 0) {
        const b = by.last < 0.5 ? 'K 0.45-0.5秒前' : by.last < 0.66 ? '0.5-0.66秒前' : 'それより早い';
        by[b] = (by[b] || 0) + 1;
      }
    } else if (at) {
      ret[e.name] = (ret[e.name] || 0) + 1;
      if (hum && e.side < 0 && m.arm === null) by['打てず返球 '] = (by['打てず返球 '] || 0) + 1;
      at = null;
    }
  }
  for (const p of m.all) for (const F of p.feet) if (p.act && p.act.K) top = Math.max(top, F.top);
}
delete by.last;
console.log(
  hum ? '人の操作' : '自動対戦',
  process.argv[2],
  '規則どおり',
  ok,
  '違反',
  bad,
  '| 途中で入れ替わり',
  sw,
  '|',
  JSON.stringify(cnt),
  '| スパイク以外の3本目',
  JSON.stringify(ret),
  '| 隙間最大',
  (gap * 100).toFixed(2),
  '空振り',
  miss,
  '足の最高速',
  top.toFixed(0),
  hum ? JSON.stringify(by) : ''
);
