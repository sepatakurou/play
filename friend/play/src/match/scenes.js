// 選手の特徴を見せる短い場面：サーブ、アタック、トス、ブロック。試合と同じ計算で、いつも同じように進む。映すのは screen/game/reel.js
(() => {
  'use strict';
  const { HZ } = Takraw; // core/constants.js
  const { V, sub, add } = Takraw; // core/math.js
  const { solveTo, arcTime } = Takraw; // core/ball.js
  const { KIND } = Takraw; // motion/skeleton.js
  const { SPK } = Takraw; // motion/form-attack.js
  const { LEVELS } = Takraw; // ability/levels.js
  const { Match } = Takraw; // match/match.js

  const swinging = (m, side) => {
    const p = m.next && m.next.p;
    return m.phase === 'rally' && p && p.side === side && p.act && p.act.K ? p.act : null;
  };
  const attack = {
    man: 2,
    drill: 'spike',
    // at = 3人の立つ所、ball = [どこから, どこへ]、top = 山の高さ。レシーブが上がった所から始める
    at: [
      [-4.6, 0.1],
      [-1.9, -0.9],
      [-3.6, 1.7],
    ],
    ball: [
      [-4.3, 0.9, 0.1],
      [-1.7, 0.85, -0.7],
    ],
    top: 3.3,
    from: m => m.next && m.next.c && m.next.c.k - m.k < 0.3 * HZ,
    key: (e, p) => e.t === 'hit' && e.p === p && !!SPK[e.type],
  };
  // ローリングの選手は、味方が受けるあいだにネット際へ寄っている
  const left = { ...attack, at: [...attack.at.slice(0, 2), [-1.1, 0.9]] };

  // man = 主役の立つ所（0 サーバー、1 トサー、2 アタッカー）、drill = 練習のどの始まり方を使うか、seed = 何通りもある進み方のうちのどれか、
  // from = 映し始めるとき、key = 見せ場（足が球に当たる瞬間など）、foes = 相手も映すか、recv = 相手のサーブを受ける所から、fast = 速攻にする
  const SCENES = {
    serve: {
      name: 'サーブ',
      man: 0,
      drill: 'serve',
      seed: 11,
      aim: [0.6, 0.3, 0.4],
      from: m => m.phase === 'throw' && m.t > 0.2,
      key: (e, p) => e.t === 'hit' && e.p === p && e.type === 'serve',
    },
    fall: { ...attack, name: KIND.fall, seed: 13 },
    scis: { ...attack, name: KIND.scis, seed: 37 },
    roll: { ...left, name: KIND.roll, seed: 18 },
    slide: { ...left, name: KIND.slide, seed: 17 },
    toss: {
      ...attack,
      name: 'トス',
      man: 1,
      seed: 3,
      from: m => m.next && m.next.c && m.next.c.k - m.k < 0.8 * HZ,
      key: (e, p) => e.t === 'hit' && e.p === p && e.kind === 'toss',
    },
    block: {
      ...attack,
      name: 'ブロック',
      drill: 'block',
      side: 1,
      wait: [
        [-4.7, 0],
        [-3, -1.7],
        [-0.95, 0.6],
      ],
      seed: 46,
      foes: true,
      from: m => !!swinging(m, 1),
      key: (e, p) => e.t === 'block' && e.p === p,
    },
  };
  SCENES.inside = { ...SCENES.serve, name: 'インサイドサーブ' };

  // フェイントサーブは、ネットのすぐ向こうへ落とす
  SCENES.dink = { ...SCENES.serve, name: 'フェイントサーブ', feint: true };

  // 遠くへそれた球：トサーが走って追いつき、トスにする
  SCENES.run = {
    ...SCENES.toss,
    name: '走ってトス',
    from: m => m.phase === 'rally',
    at: [
      [-5, 2.1],
      [-1.5, 1],
      [-2.2, 2.3],
    ],
    ball: [
      [-4.7, 0.9, 1.9],
      [-4.6, 0.85, -2.3],
    ],
    top: 4.2,
  };

  // 速攻：相手のサーブを受けたら、アタッカーが先にネット際へ入り、低いトスをすぐに打つ
  SCENES.quick = {
    name: '速攻',
    man: 2,
    recv: true,
    seed: 31,
    fast: true,
    foes: true,
    from: m => m.next && m.next.p.side < 0 && m.next.c && m.next.c.k - m.k < 0.45 * HZ,
    key: attack.key,
  };

  // 歩かずに、はじめからそこに立っていたことにする
  const place = (p, x, z) => {
    const d = V(x - p.p.x, 0, z - p.p.z);
    p.p = add(p.p, d);
    p.v = V();
    for (const f of p.feet) for (const k of ['pos', 'plant', 'prev', 'from']) f[k] = add(f[k], d);
    p.pose();
    p.old.set(p.cur);
  };

  // 場面を用意して、映し始めるところまで進める。ab = 主役の能力と動き
  function makeScene(kind, ab, seed) {
    const o = SCENES[kind],
      // 左足で打つ選手のアタックは、場面ごと左右を裏返す
      flip = ab.foot === 'L' && o.key === attack.key ? -1 : 1,
      m = new Match({ seed: seed ?? o.seed, level: 1, human: false, drill: o.drill }),
      p = m.team[0][o.man],
      calm = { err: 0.2, miss: 0, feint: 0, dodge: 0, quick: 0, dink: 0, block: 0 };
    p.ab = ab;
    if (o.fast)
      m.planQuick = (N, h, s) => {
        N.fast = !s && !N.self && N.p !== h;
        if (N.fast) m.stepIn(h, s);
      };
    m.lvl = side => ({ ...LEVELS[1], ...calm, ...(o.foes && (side ? { spike: 13.5 } : { block: 9 })) });
    if (o.recv) {
      m.server = 1;
      m.newPoint();
    }
    const S = { kind, m, p, o, flip, k: 0, e: null, f: 0 };
    for (const q of m.all) if (q.goal) place(q, q.goal.x, q.goal.z);
    m.t = 0.7;
    if (o.ball) {
      // side = どちらのチームのレシーブから始めるか。相手の側は、同じ場所をネットの向こうへ回して使う
      const s = o.side || 0,
        sd = s ? -1 : 1,
        T = m.team[s],
        [A, B] = o.ball.map(q => V(sd * q[0], q[1], sd * q[2] * flip));
      o.at.forEach(([x, z], i) => place(T[i], sd * x, sd * z * flip));
      if (o.wait) o.wait.forEach(([x, z], i) => place(m.team[1 - s][i], x, z));
      for (const q of m.all) q.goal = null;
      m.feeder.tz = null;
      m.released = true;
      m.ball.p = A;
      m.ball.v = solveTo(A, B, arcTime(A.y, B.y, o.top));
      m.ball.w = V(3, 0, 2);
      m.path = null;
      m.phase = 'rally';
      m.t = 0;
      m.touch = { side: s, n: 1, last: T[0] };
      m.held0 = { ...m.touch };
      m.lastSide = s;
      m.lastHit = 'inside';
      m.over0 = false;
      m.hitBy = T[0];
      m.hitK = m.k;
      m.setter = null;
      m.assign();
    }
    for (let i = 0; i < 6 * HZ && !o.from(m); i++) stepScene(S);
    m.events.length = 0;
    return S;
  }

  // 1歩（1/240秒）進める。見せ場が来たら、S.k にその時刻、S.e に球の場所を入れる。S.f は、そのあと球が床に落ちた時刻
  function stepScene(S) {
    const { m, o, p } = S;
    if (o.drill === 'serve' && m.phase === 'hold' && m.t > 0.45) m.startServe(...o.aim, !!o.feint);
    m.step();
    for (const e of m.events)
      if (!S.k && o.key(e, p)) {
        S.k = m.k;
        S.e = { hx: m.ball.p.x, hz: m.ball.p.z };
      } else if (S.k && !S.f && e.t === 'floor') S.f = m.k;
  }

  Object.assign(Takraw, { SCENES, makeScene, stepScene });
})();
