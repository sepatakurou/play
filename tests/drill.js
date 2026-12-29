// 練習の場面を計算だけで回す：node tests/drill.js 種類 種。上手な操作と、何も押さない操作
const S = require('./game.js'),
  kind = process.argv[2],
  seed = +process.argv[3] || 1,
  HZ = 240,
  N = 24;
for (const how of ['good', 'none', ...(kind === 'spike' ? ['feint'] : [])]) {
  const m = new S.Match({ seed, level: 0, human: true, drill: kind }),
    c = {};
  let n = 0,
    k = 0,
    gap = 0,
    miss = 0,
    hold = 0,
    act = 0,
    long = 0,
    t0 = 0,
    pressed = false;
  const add = s => (c[s] = (c[s] || 0) + 1);
  while (n < N && k++ < HZ * 220) {
    const u = m.user,
      N0 = m.next,
      good = how !== 'none';
    if (m.phase === 'hold') {
      pressed = false;
      if (m.server === 0 && !m.feed) {
        m.wind = true;
        if (m.t > 0.7) m.startServe(0.5, how === 'good' ? -0.8 : 0, 0, kind === 'serve' && n % 2);
      }
    }
    if (good && m.phase === 'rally') {
      const T = m.touch,
        q = m.timing();
      if (kind === 'recv' && q !== null && q > 0.5 && !pressed) {
        pressed = true;
        m.press('J');
        m.release();
      }
      if (kind === 'dig' && T.side === 0 && T.n === 0 && !pressed && m.t > 0.3) {
        pressed = true;
        m.press('J');
        m.release();
      }
      if (kind === 'toss' && T.n === 1 && !pressed) {
        pressed = true;
        m.press('J');
        hold = m.k + 60;
      }
      if (kind === 'spike' && T.n === 1 && !pressed) {
        pressed = true;
        m.press('J');
        hold = m.k + 60;
      }
      if (kind === 'spike' && T.n === 2 && pressed === true && !m.arm && N0) {
        pressed = 2;
        m.press(how === 'feint' ? 'L' : 'K');
        hold = m.k + 500;
      }
      if (kind === 'spike' && how === 'good' && pressed === 2 && m.arm && m.arm.pow > 0.5) {
        m.release();
        pressed = 3;
      }
      if (
        kind === 'block' &&
        T.side === 1 &&
        T.n === 2 &&
        m.blk &&
        !pressed &&
        N0?.p.act &&
        N0.p.act.kc - m.k < (+process.argv[4] || 0.36) * HZ
      ) {
        pressed = true;
        m.press('K');
        m.release();
      }
      if (hold && m.k > hold) {
        hold = 0;
        m.release();
      }
    }
    m.step();
    for (const e of m.events.splice(0)) {
      if (e.t === 'hit') gap = Math.max(gap, e.gap);
      if (e.t === 'miss') miss++;
      if (e.t === 'block' && e.side < 0 && m.phase === 'rally' && kind === 'block') m.finish(true, 'block');
      if (e.t === 'rep') {
        n++;
        add(e.ok ? 'rep成功' : 'rep失敗');
        long = Math.max(long, k - t0);
        t0 = k;
      }
      if (e.t === 'point') {
        n++;
        add(`点${e.w}${e.why || ''}${e.feint ? 'F' : ''}`);
        long = Math.max(long, k - t0);
        t0 = k;
      }
    }
  }
  console.log(
    kind,
    how,
    `${n}本 ${(k / HZ / n).toFixed(1)}秒/本 最長${(long / HZ).toFixed(1)}秒`,
    JSON.stringify(c),
    `隙間${(gap * 100).toFixed(1)}cm 空振り${miss}`
  );
}
