// カメラ「ななめ」：操作している選手を、ななめうしろの少し高い所から、近めで追いかける
(() => {
  'use strict';
  const Game = self.TakrawGame;
  if (!Game.gl) return;

  // turn = ふだんのななめの角度と、球のほうへ向く割合、いちばん浅い・深い角度。
  // dist = 選手からの距離、up = 見下ろす高さの割合、side = 左右についていく割合（どれも 横長・縦長 の画面で）、ease = 追いかける速さ
  const VIEW = {
    turn: [0.34, 0.07, 0.12, 0.54],
    dist: [5.8, 9.6],
    up: [0.56, 0.52],
    side: [0.5, 0.82],
    fov: 46,
    ease: [2.4, 3.2],
  };
  const mid = (v, a, b) => Math.max(a, Math.min(b, v));
  let x = 0,
    z = 0,
    a = 0;

  // A = カメラの場所、B = 見る所（どちらも書きかえる）。asp = 画面の横 ÷ 縦。返すのは画角
  function chase(A, B, dt, asp) {
    const m = Game.m,
      b = m.ball.p,
      n = m.next,
      // 次にさわる味方が決まっていたら、その人が球に当たる所を先に見る
      u = (m.phase === 'rally' && n && n.side === 0 && n.c && n.c.B) || m.user.p,
      v = mid((1.5 - asp) / 0.8, 0, 1),
      by = ([p, q]) => p + (q - p) * v,
      k = Game.camInit ? 1 - Math.exp(-dt * by(VIEW.ease)) : 1,
      [t0, t1, lo, hi] = VIEW.turn,
      w = by(VIEW.side);
    x += (mid(u.x * 0.5 - 1.4, -4.4, -1.7) - x) * k;
    z += (mid(u.z * w + (b.z - u.z) * 0.12, -2.4, 2.4) - z) * k;
    a += (mid(t0 + (b.z - u.z) * t1, lo, hi) - a) * k;
    const d = by(VIEW.dist),
      c = Math.cos(a),
      s = Math.sin(a);
    A.set(x - c * d, 0.9 + d * by(VIEW.up), z - s * d);
    B.set(x + c * 1.7, 1.05 + Math.max(0, b.y - 2.4) * 0.24, z + s * 1.7);
    return VIEW.fov;
  }

  Object.assign(Game, { chase });
})();
