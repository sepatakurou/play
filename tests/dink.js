// フェイントサーブ：あなたが打つ／受ける。 node tests/dink.js 種
const LV = process.argv[4] ? [+process.argv[4]] : [0, 1, 2];
const S = require('./game.js'),
  seed = +process.argv[2] || 1,
  HZ = 240,
  q = (a, p) => (a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, (a.length * p) | 0)] : NaN);
function serve(lv, power, ax, n, feint = true) {
  const o = { in: 0, net: 0, out: 0, ace: 0, x: [], T: [], top: [], gap: 0, miss: 0 };
  for (let i = 0; i < n; i++) {
    const m = new S.Match({ seed: seed * 1000 + i, level: lv, human: true });
    let k = 0,
      t0 = 0,
      top = 0,
      L = null,
      hits = 0,
      done = 0;
    while (!done && k++ < HZ * 40) {
      if (m.phase === 'hold' && m.t > 0.3) {
        m.wind = true;
        if (m.t > 0.9) m.startServe(power, ax, ((i % 9) - 4) / 5, feint);
      }
      m.step();
      if (t0 && !L) top = Math.max(top, m.ball.p.y);
      for (const e of m.events.splice(0)) {
        if (e.t === 'miss') o.miss++;
        if (e.t === 'hit') {
          hits++;
          if (e.type === 'serve') {
            t0 = m.k;
            o.gap = Math.max(o.gap, e.gap);
            const l = m.landing();
            if (l) {
              o.x.push(l.x);
              o.T.push(l.n / HZ);
            }
          } else if (e.side > 0) {
            L = 1;
            if (hits > 2) ((done = 1), o.in++);
          }
        }
        if (e.t === 'point') {
          done = 1;
          if (e.w === 0) {
            o.ace++;
            o.in++;
          } else if (e.why === 'net' || !m.touch.n || (Math.abs(m.ball.p.x) < 2 && m.ball.p.x < 0)) o.net++;
          else if (e.why === 'out') o.out++;
          else o.in++;
        }
      }
    }
    o.top.push(top);
  }
  return `入 ${o.in} 相手が拾えず ${o.ace} ネット ${o.net} アウト ${o.out} | 落ちる所 ${q(o.x, 0.1)?.toFixed(2)}/${q(o.x, 0.5)?.toFixed(2)}/${q(o.x, 0.9)?.toFixed(2)}m 滞空 ${q(o.T, 0.5)?.toFixed(2)}秒 最高点 ${q(o.top, 0.5).toFixed(2)}m 隙間 ${(o.gap * 100).toFixed(2)}cm 空振り ${o.miss}`;
}
if (process.argv[3] !== 'recv')
  for (const lv of LV)
    for (const [nm, p, ax, f] of [
      ['引いて緑', 0.53, -1, 1],
      ['少し引いて緑', 0.53, -0.5, 1],
      ['引かずに緑', 0.53, 0, 1],
      ['ため不足', 0.3, -1, 1],
      ['ためすぎ', 0.85, -1, 1],
      ['ふつうのサーブ', 0.55, 0, 0],
    ])
      console.log('強さ' + lv, nm, serve(lv, p, ax, 30, !!f));
if (process.argv[3] !== 'serve')
  for (const lv of LV)
    for (const [nm, at] of [
      ['ちょうど', 0.5],
      ['早すぎ', 0.2],
      ['遅め', 0.72],
      ['押さない', 9],
    ]) {
      let n = 0,
        touch = 0,
        good = 0,
        ok = 0,
        miss = 0,
        gap = 0,
        toss = 0;
      for (let i = 0; i < 30; i++) {
        const m = new S.Match({ seed: seed * 777 + i, level: lv, human: true, drill: 'recv' });
        let k = 0,
          done = 0,
          pr = 0;
        while (!done && k++ < HZ * 30) {
          const t = m.timing();
          if (t !== null && !pr && t >= at) {
            pr = 1;
            m.press('J');
            m.release();
          }
          m.step();
          for (const e of m.events.splice(0)) {
            if (e.t === 'hit' && e.side < 0) {
              touch++;
              gap = Math.max(gap, e.gap);
              const l = m.landing();
              if (l && l.x < 0 && Math.hypot(l.x + 1.9, l.z) < 2) toss++;
            }
            if (e.t === 'miss') miss++;
            if (e.t === 'rep') {
              done = 1;
              ok += e.ok;
            }
            if (e.t === 'point') done = 1;
          }
        }
        n++;
      }
      console.log(
        '受け 強さ' + lv,
        nm,
        `${n}本 触れた ${touch} 味方の近くへ ${toss} 成功 ${ok} 空振り ${miss} 隙間 ${(gap * 100).toFixed(2)}`
      );
    }
