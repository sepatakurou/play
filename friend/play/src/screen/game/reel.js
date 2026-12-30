// 選手の特徴の映像：選手を押すと、その人の技を流す。ふつうの速さで1回、近くからゆっくりもう1回
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const S = self.Takraw;
  const { HZ, DT, RING, FRAME, SCENES, makeScene, stepScene } = self.Takraw;
  const { smooth, lerp } = self.Takraw; // core/math.js
  const { T } = self;
  const flow = self.TakrawFlow;
  const Wear = self.TakrawWear;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { net, men, softs } = Game; // screen/game/stage.js
  const { cast } = Game; // screen/game/dressing.js
  const { snd } = Game; // screen/game/sound-switch.js

  // いま流している映像 { o: 選手, list: 残りの場面, base: 元の3人, S: 場面, slow: ゆっくりの2回目か, rate: 速さ, q: 2回目の位置, clip: 2回目に使う記録, foes: 相手も映すか }
  Game.reel = null;
  const BASIC = { S: 'serve', T: 'toss', A: 'scis' };

  // 映し方。live = ふつうの速さ、slow = ゆっくり。after = 当たってから何秒映すか、cut = ゆっくり見せる範囲（当たる何秒前から、何秒後まで。drop なら、床に落ちる時を中心に）
  // at = 見る所からカメラまで [ネットの向こうへ, 上へ, 右へ]、up = 見る高さ、lead = 見る所を選手からネットの向こうへずらす長さ
  // body = 技のあいだに体が通る範囲、ball = 当たるまでの球が通る範囲。見る所から [左, 上, 右, 下] へ何 m か（どの選手でも、全身がここに収まる）
  // rate = ゆっくりの速さ、run = ゆっくり回りこむ角度、fix = 選手を追わずに、ここを見る [x, z]、pan = 始まって0.5秒から1.4秒かけて、見る所をここへ動かす [x, z]、then = 当たってから t 秒後に、カメラを切りかえて spot を見る
  const SHOT = {
    serve: {
      after: 1.15,
      cut: [0.5, 0.42],
      live: {
        at: [-4.6, 0.5, -2.9],
        up: 1.45,
        body: [-0.68, -0.58, 1.53, 1.83],
        ball: [0.28, -1.55, 0.9, -0.46],
        lead: 0.9,
      },
      slow: {
        at: [3.4, 0.05, -1.5],
        up: 1.2,
        body: [-0.9, -0.88, 0.97, 1.51],
        ball: [-1.71, -2.18, -0.18, -0.7],
        rate: 0.3,
        run: 0.3,
      },
    },
    // フェイントサーブは、ネットのすぐ向こうへ落ちる所をゆっくり見せる
    dink: {
      after: 1.35,
      cut: [0.4, 0.22],
      drop: true,
      live: {
        at: [-4.6, 0.5, -2.9],
        up: 1.45,
        body: [-0.68, -0.58, 1.53, 1.83],
        ball: [0.28, -1.55, 0.9, -0.46],
        lead: 0.9,
      },
      slow: {
        at: [1.5, 0.35, -3.9],
        up: 1.15,
        body: [-0.55, -0.8, 1, 1.3],
        ball: [-0.9, -1.75, 0.2, -0.7],
        rate: 0.45,
        run: 0.12,
        then: { t: 0.16, spot: [0.7, 0.4] },
      },
    },
    spike: {
      after: 0.95,
      cut: [0.5, 0.5],
      live: {
        at: [-4.3, 0.7, 3.5],
        up: 1.4,
        body: [-1.26, -0.72, 0.63, 1.67],
        ball: [-1.02, -2.72, 0.44, -0.63],
        lead: 0.3,
      },
      slow: {
        at: [-2.6, 0.2, 3.1],
        up: 1.27,
        body: [-1.05, -0.85, 0.85, 1.56],
        ball: [-0.24, -2.77, 0.21, -0.76],
        rate: 0.3,
        run: 0.3,
      },
    },
    // 速攻は、レシーブから打つまでをひとつづきで見せ、ゆっくりのほうはトスから見せる
    quick: {
      after: 0.95,
      cut: [1.05, 0.42],
      live: {
        at: [-4.3, 0.6, 3.1],
        up: 1.55,
        body: [0.08, -0.6, 2.0, 2.0],
        ball: [0.25, -1.25, 1.01, -0.5],
        fix: [-3.3, 0.35],
        pan: [-1.6, 0.1],
      },
      slow: {
        at: [-3.6, 0.25, 2.6],
        up: 1.3,
        body: [-0.25, -0.96, 1.82, 1.8],
        ball: [-0.16, -1.56, 0.7, -0.87],
        rate: 0.4,
        run: 0.2,
        fix: [-1.3, 0.3],
      },
    },
    block: {
      after: 0.8,
      cut: [0.42, 0.45],
      live: {
        at: [-4.2, 0.7, 3.6],
        up: 1.4,
        body: [-1.05, -0.89, 0.01, 1.7],
        ball: [-0.62, -2.05, 0.51, -0.47],
        lead: 0.5,
      },
      slow: {
        at: [-1.6, 0.2, 3.6],
        up: 1.45,
        body: [-0.63, -0.87, 0.44, 1.51],
        ball: [-0.03, -2.12, 1.69, -0.42],
        rate: 0.3,
        run: 0.3,
      },
    },
    toss: {
      after: 1.9,
      cut: [0.45, 0.4],
      live: {
        at: [-4.8, 1.2, -3.2],
        up: 1.3,
        body: [-0.34, -0.99, 1.23, 1.36],
        ball: [0.04, -1.45, 0.56, 0.24],
        lead: 0.4,
      },
      slow: {
        at: [1.3, 0.1, -2.7],
        up: 1.1,
        body: [-0.37, -0.65, 0.71, 1.09],
        ball: [-0.43, -1.71, 0.23, 0.22],
        rate: 0.3,
        run: 0.15,
      },
    },
    run: {
      after: 1.9,
      cut: [1, 0.4],
      live: {
        at: [-4.8, 1.2, -3.2],
        up: 1.3,
        body: [-0.33, -0.43, 0.68, 2.16],
        ball: [-0.08, -2.67, 0.96, 0.5],
        lead: 0.4,
      },
      slow: {
        at: [-2.4, 0.1, -2.5],
        up: 1.15,
        body: [-0.32, -0.57, 0.51, 1.07],
        ball: [-0.04, -2.38, 0.68, 0.2],
        rate: 0.5,
        run: 0.3,
      },
    },
  };

  // ローリングのゆっくりは、味方の背中がかぶらない側から見せる
  SHOT.roll = {
    ...SHOT.spike,
    live: {
      ...SHOT.spike.live,
      at: [-2.2, 0.6, -4.6],
      body: [-1.28, -1.03, 0.2, 1.57],
      ball: [-0.62, -2.92, 1.05, -0.61],
    },
    slow: {
      ...SHOT.spike.slow,
      at: [-3.7, 0.25, -1.3],
      body: [-0.82, -1.19, 1.07, 1.51],
      ball: [-0.2, -3.22, 0.17, -1.04],
    },
  };
  const shotOf = k => SHOT[k] || (SCENES[k].drill === 'serve' ? SHOT.serve : SHOT.spike);

  const label = t => {
    const e = $('#reel');
    e.classList.toggle('on', !!t);
    document.body.classList.toggle('reel', !!t);
    e.textContent = t ? T(t) : T('技を見る');
  };

  // 場面が変わる所では、服の揺れとカメラを前から引きつがない
  const cut = () => {
    softs.forEach(s => s.reset());
    Game.camInit = false;
  };

  function next() {
    const R = Game.reel,
      k = R.list.shift();
    if (!k) return halt();
    const X = (R.S = makeScene(k, S.abilityOf(R.o)));
    Object.assign(R, {
      slow: false,
      late: false,
      rate: 1,
      clip: null,
      foes: !!X.o.foes,
      shot: shotOf(k),
      t: 0,
    });
    Game.m = X.m;
    Game.acc = 0;
    [0, 1, 2].forEach(i => men[i].become(i === X.o.man ? R.o.look : Wear.man(i).look));
    label(X.o.name);
    cut();
  }

  // o の特徴を流す。pos = 技を決めていない選手（いつもの選手）が、どのポジションの技を見せるか
  function play(o, pos) {
    halt();
    const list = (o.show || []).filter(k => SCENES[k]);
    Game.reel = { o, list: list.length ? list : [BASIC[o.job || 'STA'[pos]]], base: Game.m };
    next();
  }

  // やめて、並んで立つ3人にもどす
  function halt() {
    const R = Game.reel;
    if (!R) return;
    Game.reel = null;
    Game.m = R.base;
    Game.acc = Game.shopT = Game.shopA = 0;
    cast();
    label('');
    cut();
  }

  // ゆっくり見せるぶんの動きを写しておく
  function keep(R, k) {
    const { m } = R.S,
      [a, b] = R.shot.cut,
      // 落ちる所まで見せるときは、蹴る前から始める
      k0 = (R.shot.drop ? R.S.k : k) - Math.round(a * HZ),
      N = k + Math.round(b * HZ) - k0 + 1;
    R.clip = {
      k0,
      N,
      men: m.all.map(p => {
        const c = new Float32Array(N * FRAME);
        for (let i = 0; i < N; i++) {
          const j = ((k0 + i + RING) % RING) * FRAME;
          c.set(p.ring.subarray(j, j + FRAME), i * FRAME);
        }
        return c;
      }),
      ball: m.bring.slice(),
    };
  }

  function live(R, dt) {
    const X = R.S;
    Game.acc += dt;
    R.t += dt;
    while (Game.acc >= DT) {
      Game.acc -= DT;
      stepScene(X);
      for (const e of X.m.events.splice(0)) {
        if (e.t !== 'hold') snd.event(e, X.m, true);
        if (e.t === 'net') net.hit(e.p, e.v);
        if (e.t === 'point' && !e.w) Game.cheer = 1;
      }
      if (snd.on) snd.watch(X.m, S.IDX);
      if (!X.k) continue;
      const k = R.shot.drop ? X.f : X.k;
      if (k && X.m.k === k + Math.round(R.shot.cut[1] * HZ)) keep(R, k);
      if (X.m.k >= X.k + R.shot.after * HZ && (R.clip || !k)) {
        if (!R.clip) return next();
        Object.assign(R, { slow: true, rate: R.shot.slow.rate, q: 0 });
        X.m.bring.set(R.clip.ball);
        X.m.phase = 'rally';
        X.m.all.forEach(p => (p.tz = null));
        cut();
        return again(R, 0);
      }
    }
    // 見せ場が来なかったら、そこで終える
    if (R.t > 6 && !X.k) next();
  }

  function again(R, dt) {
    const { m } = R.S,
      C = R.clip;
    R.q += dt * R.rate * HZ;
    if (R.q >= C.N - 1) return next();
    const i = Math.floor(R.q),
      b = j => {
        const k = ((C.k0 + i + j + RING) % RING) * 7;
        return C.ball.subarray(k, k + 7);
      };
    m.all.forEach((p, n) => {
      p.old.set(C.men[n].subarray(i * FRAME, (i + 1) * FRAME));
      p.cur.set(C.men[n].subarray((i + 1) * FRAME, (i + 2) * FRAME));
    });
    m.bold.set(b(0));
    m.bcur.set(b(1));
    m.k = C.k0 + i + 1;
    Game.acc = (R.q - i) * DT;
  }

  // 1コマぶん進める
  function roll(dt) {
    const R = Game.reel;
    if (!R) return;
    if (flow.shop() !== 'man') return halt();
    if (R.slow) again(R, dt);
    else live(R, dt);
  }

  // カメラ：A = 置く所、B = 見る所。w・h = 絵が見えている広さ（画素）。返り値 = 画角と、見る所を絵のまん中からどれだけずらして映すか
  function frame(R, A, B, w, h) {
    const s = R.slow ? R.shot.slow : R.shot.live,
      p = R.S.p.cur,
      e = R.S.e,
      f = R.S.flip /* 左右を裏返した場面は、カメラも反対側から */,
      g = s.pan ? smooth((R.t - 0.5) / 1.4) : 0,
      late = !!s.then && (R.clip.k0 + R.q - R.S.k) / HZ > s.then.t,
      fix = late ? s.then.spot : s.fix,
      [x0, z0] = fix ? [fix[0], fix[1] * f] : R.slow ? [(p[0] + e.hx) / 2, (p[2] + e.hz) / 2] : [p[0], p[2]],
      [x, z] = s.pan ? [lerp(x0, s.pan[0], g), lerp(z0, s.pan[1] * f, g)] : [x0, z0],
      a = R.slow && !Game.still.matches ? s.run * (R.q / R.clip.N - 0.5) * 2 * f : 0,
      [dx, dy] = s.at,
      dz = s.at[2] * f;
    if (late !== !!R.late) {
      R.late = late;
      cut();
    }
    B.set(x + (s.lead || 0), s.up, z);
    A.set(B.x + dx * Math.cos(a) - dz * Math.sin(a), s.up + dy, B.z + dx * Math.sin(a) + dz * Math.cos(a));

    // 体はかならず全部入れる。球は、選手が小さくなりすぎない範囲で入れる
    const [l, t0, r, b] = s.body,
      [bl, bt, br, bb] = s.ball,
      m = 0.12,
      fit = (l, t, r, b) => Math.min(w / (r - l + 2 * m), h / (b - t + 2 * m)),
      px = Math.max(
        fit(Math.min(l, bl), Math.min(t0, bt), Math.max(r, br), Math.max(b, bb)),
        0.82 * fit(l, t0, r, b)
      ),
      mid = (a, b, c, d, n) =>
        Math.max(b + m - n / px / 2, Math.min(a - m + n / px / 2, (Math.min(a, c) + Math.max(b, d)) / 2));
    return {
      fov: (Math.atan(Game.H / px / 2 / A.distanceTo(B)) * 360) / Math.PI,
      x: -mid(l, r, bl, br, w) * px * f,
      y: -mid(t0, b, bt, bb, h) * px,
      px,
    };
  }

  Object.assign(Game, { play, halt, roll, frame });
})();
