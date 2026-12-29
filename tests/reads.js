// node tests/reads.js 種 強さ(0-2) 攻め方 [点数] : 攻め方のくせごとに、得点率・ブロックされた割合・速攻の成功を測る
// 攻め方：left=左ばかり強打 / mix=場所・高さ・コースを散らす / feint=フェイントばかり / quick=速攻ばかり / all=速攻もフェイントも混ぜる / none=トスは押さない
const S = require('./game.js'),
  HZ = S.HZ;
const [, , seed = '1', lv = '1', mode = 'mix', pts = '150', old = ''] = process.argv;
const m = new S.Match({ seed: +seed * 97, level: +lv, human: true, reads: !old });
m.goalPts = 1e9;
let r0 = +seed * 7919;
const rnd = () => ((r0 = (r0 * 16807) % 2147483647) - 1) / 2147483646,
  noise = s => (rnd() + rnd() + rnd() - 1.5) * s;
const R = {};
const log = (k, f) => {
  const o = (R[k] ||= { n: 0, 得点: 0, ミス: 0, ブロック: 0, 秒: [] });
  o[f] = (o[f] || 0) + 1;
  return o;
};
let plan = null,
  at = 0,
  up = 0,
  cur = null,
  rel = 0,
  tK = 0,
  n = 0,
  hopAt = 0,
  gave = 0,
  opQ = [0, 0, 0],
  opN = [0, 0, 0],
  opCur = null;
const pick = () => {
  const any = [-1, 1][Math.floor(rnd() * 2)],
    how =
      mode === 'left' || mode === 'mix' || mode === 'none'
        ? 'spike'
        : mode === 'all'
          ? ['spike', 'spike', 'feint', 'quick'][Math.floor(rnd() * 4)]
          : mode;
  return mode === 'left'
    ? { how, z: -1, to: -0.6, hold: 0.3 }
    : {
        how,
        z: any,
        to: [-0.7, 0, 0.7][Math.floor(rnd() * 3)],
        hold: [0.05, 0.3, 0.6][Math.floor(rnd() * 3)],
      };
};
while (n < +pts && m.k < 240 * 7200) {
  if (m.phase === 'hold' && m.server === 0 && m.t > 0.4) m.startServe(0.5, 0, rnd() * 1.2 - 0.6);
  const N = m.next,
    mine = m.phase === 'rally' && m.touch.side === 0 && N && N.side === 0,
    T = m.touch.n;
  m.stick = S.V ? S.V() : { x: 0, y: 0, z: 0 };
  if (mine && m.k !== at) {
    if (T === 0) {
      const t = m.recvT();
      if (N.rt === undefined) N.rt = 0.25 + noise(0.09);
      if (t !== null && t <= N.rt && !m.arm) {
        m.press('J');
        m.release();
      }
      if (m.qt && m.timing() > 0.48 && !m.qt.res) m.press('J');
    }
    if (T === 1 && !N.p.act?.done) {
      if (!N.pl) N.pl = plan = pick();
      if (mode !== 'none') {
        if (Math.abs(plan.z)) m.stick = { x: 0, y: 0, z: plan.z };
        if (!m.arm && N.c && N.c.k - m.k < (plan.how === 'quick' ? 0.75 : plan.hold) * HZ + 2) {
          m.press('J');
          up = 1e12;
        }
        if (plan.how === 'quick' && m.arm && !m.arm.q && !m.arm.nx) m.slide();
      }
    }
    if (T === 2) {
      if (!plan) plan = pick();
      const a = m.arm;
      if (a && a.q) {
        const g = m.quickGauge();
        if (a.held && a.goal === undefined) a.goal = (g.lo + g.hi) / 2 + noise(0.14);
        if (a.held && a.pow >= a.goal) m.release();
      } else if (!a && N.c && S.SPK[N.c.type] && N.c.k - m.k < 0.72 * HZ) {
        m.press(plan.how === 'feint' ? 'L' : 'K');
        // 当たる瞬間の少し前をねらい、人なみにずれて離す（秒）
        rel = -0.04 + noise(0.16);
      } else if (a && a.held) {
        const g = m.ballGauge();
        if (g ? (g.at - g.hit) * S.HIT.bar >= rel : a.h > 0.4) m.release();
      }
      if (a && Math.abs((a.az || 0) - plan.to) > 0.06) m.stick = { x: 0, y: 0, z: Math.sign(plan.to - a.az) };
    }
  }
  if (m.lateHit && m.lateHit.held && (m.k - m.lateHit.k) / HZ >= rel) m.release();
  // 守り：打たれる少し前に跳ぶ（半分の割合）
  const E = m.touch.side === 1 && m.touch.n === 2 && N && N.p.act && N.p.act.K ? N.p.act : null;
  if (E && !E.bot) E.bot = { hop: rnd() < 0.5, t: 0.3 + noise(0.1) };
  if (E && E.bot.hop && !E.bot.done && (E.kc - m.k) / HZ < E.bot.t) {
    E.bot.done = true;
    m.press('K');
  }
  m.step();
  for (const e of m.events.splice(0)) {
    if (e.t === 'hit' && e.side < 0) {
      if (e.kind === 'toss') tK = m.k;
      cur = null;
      if (S.SPK[e.type]) {
        cur = e.quick ? '速攻' : e.feint ? 'フェイント' : 'アタック';
        log(cur, 'n').秒.push((m.k - tK) / HZ);
        (R.型 ||= {})[cur + e.type] = (R.型[cur + e.type] || 0) + 1;
      } else if (m.touch.n === 3) gave++;
    } else if (e.t === 'hit') {
      cur = null;
      opCur = S.SPK[e.type] ? (e.quick ? 1 : 0) : null;
      if (opCur !== null) opN[opCur]++;
    }
    if (e.t === 'block' && e.side > 0 && cur) log(cur, 'ブロック');
    if (e.t === 'point') {
      n++;
      if (cur) log(cur, e.w === 0 ? '得点' : 'ミス');
      if (opCur !== null && e.w === 1 && !cur) opQ[opCur]++;
      cur = opCur = null;
    }
  }
}
const pc = (a, b) => (b ? Math.round((100 * a) / b) : '-') + '%',
  med = a => a.sort((x, y) => x - y)[a.length >> 1]?.toFixed(2);
console.log(
  `強さ${lv} ${mode.padEnd(5)} ${old} 得点率 ${pc(m.score[0], n)} |`,
  Object.entries(R)
    .filter(([k]) => k !== '型')
    .map(
      ([k, o]) =>
        `${k}${o.n}本 決定${pc(o.得点, o.n)} 失点${pc(o.ミス, o.n)} 当てられ${pc(o.ブロック, o.n)} ${med(o.秒)}秒`
    )
    .join(' / '),
  `| 打てず返球${gave} | 相手：ふつう${opN[0]}本決定${pc(opQ[0], opN[0])} 速攻${opN[1]}本決定${pc(opQ[1], opN[1])}`,
  JSON.stringify(R.型 || {})
);
