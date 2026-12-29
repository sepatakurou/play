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
  // at = 見る所からカメラまで [ネットの向こうへ, 上へ, 右へ]、up = 見る高さ、w・h = 画面に入れる広さ（m）、lead = 見る所を選手からネットの向こうへずらす長さ
  // rate = ゆっくりの速さ、run = ゆっくり回りこむ角度、fix = 選手を追わずに、ここを見る [x, z]、pan = 始まって0.5秒から1.4秒かけて、見る所をここへ動かす [x, z]
  const SHOT = {
    serve: {
      after: 1.15,
      cut: [0.5, 0.42],
      live: { at: [-4.6, 0.5, -2.9], up: 1.45, w: 3.9, h: 3.1, lead: 0.9 },
      slow: { at: [3.4, 0.05, -1.5], up: 1.2, w: 2.5, h: 2.7, rate: 0.3, run: 0.3 },
    },
    // フェイントサーブは、ネットのすぐ向こうへ落ちる所をゆっくり見せる
    dink: {
      after: 1.35,
      cut: [0.45, 0.22],
      drop: true,
      live: { at: [-4.6, 0.5, -2.9], up: 1.45, w: 3.9, h: 3.1, lead: 0.9 },
      slow: { at: [1.5, 0.35, -3.9], up: 1.15, w: 3, h: 2.7, rate: 0.4, run: 0.12, fix: [0.7, 0.4] },
    },
    spike: {
      after: 0.95,
      cut: [0.5, 0.5],
      live: { at: [-4.3, 0.7, 3.5], up: 1.4, w: 3.6, h: 3, lead: 0.3 },
      slow: { at: [-2.6, 0.2, 3.1], up: 1.27, w: 2.9, h: 3.1, rate: 0.3, run: 0.3 },
    },
    // 速攻は、レシーブから打つまでをひとつづきで見せ、ゆっくりのほうはトスから見せる
    quick: {
      after: 0.95,
      cut: [1.05, 0.42],
      live: { at: [-4.3, 0.6, 3.1], up: 1.55, w: 4.3, h: 3.6, fix: [-3.3, 0.35], pan: [-1.6, 0.1] },
      slow: { at: [-3.6, 0.25, 2.6], up: 1.3, w: 3.7, h: 3.2, rate: 0.4, run: 0.2, fix: [-1.3, 0.3] },
    },
    block: {
      after: 0.8,
      cut: [0.42, 0.45],
      live: { at: [-4.2, 0.7, 3.6], up: 1.4, w: 3.8, h: 3, lead: 0.5 },
      slow: { at: [-1.6, 0.2, 3.6], up: 1.45, w: 3, h: 3, rate: 0.3, run: 0.3 },
    },
    toss: {
      after: 1.9,
      cut: [0.45, 0.4],
      live: { at: [-4.8, 1.2, -3.2], up: 1.3, w: 4, h: 3.1, lead: 0.4 },
      slow: { at: [1.3, 0.1, -2.7], up: 1.1, w: 2.5, h: 2.6, rate: 0.3, run: 0.15 },
    },
    run: {
      after: 1.9,
      cut: [1, 0.4],
      live: { at: [-4.8, 1.2, -3.2], up: 1.3, w: 4, h: 3.1, lead: 0.4 },
      slow: { at: [-2.4, 0.1, -2.5], up: 1.15, w: 2.8, h: 2.7, rate: 0.5, run: 0.3 },
    },
  };

  // ローリングのゆっくりは、味方の背中がかぶらない側から見せる
  SHOT.roll = { ...SHOT.spike, slow: { ...SHOT.spike.slow, at: [-3.7, 0.25, -1.3] } };
  const shotOf = k => SHOT[k] || (SCENES[k].drill === 'serve' ? SHOT.serve : SHOT.spike);

  const label = t => {
    const e = $('#reel');
    e.classList.toggle('on', !!t);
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
    Object.assign(R, { slow: false, rate: 1, clip: null, foes: !!X.o.foes, shot: shotOf(k), t: 0 });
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
      k0 = k - Math.round(a * HZ),
      N = Math.round((a + b) * HZ) + 1;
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

  // カメラ：A = 置く所、B = 見る所。wide・high = 絵が見えている広さ（画素）
  function frame(R, A, B, wide, high) {
    const s = R.slow ? R.shot.slow : R.shot.live,
      p = R.S.p.cur,
      e = R.S.e,
      f = R.S.flip /* 左右を裏返した場面は、カメラも反対側から */,
      g = s.pan ? smooth((R.t - 0.5) / 1.4) : 0,
      [x, z] = s.pan
        ? s.fix.map((v, i) => lerp(v, s.pan[i], g) * (i ? f : 1))
        : (s.fix && [s.fix[0], s.fix[1] * f]) ||
          (R.slow ? [(p[0] + e.hx) / 2, (p[2] + e.hz) / 2] : [p[0], p[2]]),
      a = R.slow && !Game.still.matches ? s.run * (R.q / R.clip.N - 0.5) * 2 * f : 0,
      [dx, dy] = s.at,
      dz = s.at[2] * f;
    B.set(x + (s.lead || 0), s.up, z);
    A.set(B.x + dx * Math.cos(a) - dz * Math.sin(a), s.up + dy, B.z + dx * Math.sin(a) + dz * Math.cos(a));
    const px = Math.min(wide / s.w, high / s.h);
    return (Math.atan(Game.H / px / 2 / A.distanceTo(B)) * 360) / Math.PI;
  }

  Object.assign(Game, { play, halt, roll, frame });
})();
