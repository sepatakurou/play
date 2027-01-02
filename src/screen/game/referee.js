// 審判：ネットの横の高い台のいすに座って球を目で追い、点が決まったら笛をふいて、入った側へ腕を伸ばす
(() => {
  'use strict';
  const T3 = self.THREE;
  const S = self.Takraw;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, KIT, LITE, cam } = Game; // screen/game/stage.js
  const { Life, Soft, POSE, damp } = self.TakrawLife; // screen/body/life.js・soft.js
  const Wear = self.TakrawWear;
  const { bake } = self.TakrawView; // screen/world/crowd.js

  // 台の場所（中継のカメラから見て、ネットの向こう側）と、足を置く所の高さ
  const AT = { x: 0, z: -4.3, y: 0.96 };
  // 座る姿勢：足もとから股関節までの高さ、ひざを開く幅、いすに深く座るぶん
  const SEAT = { hip: 0.52, open: 0.05, deep: 0.24 };
  const both = (place, from, to) => ['L', 'R'].map(side => [place, side, from, to]);
  const LOOK = {
    id: 'referee',
    mix: [0.35, 0, 0.3, 0.6, 0, -0.25],
    hair: 3,
    tone: [0.72, 0.58, 0.49],
    hairc: 0x2a2624,
    fit: [0.006, 0.002, 0.02, 0.022],
    wrap: [...both('th', -0.3, 1.2), ...both('sh', -0.2, 1.1)],
    wrapc: 0x14161f,
  };
  const SHIRT = {
    id: 'referee',
    base: 0x17181c,
    trim: 0xe8e4d8,
    low: 0x14161f,
    hem: 0x14161f,
    shoe: 0x14161f,
    sock: 0x14161f,
  };

  // 腕の合図：入った側の腕を横へまっすぐ。もう片方の手は、笛を口へ
  const OUT = {
    from: 'sho',
    at: [0.52, 0.03, 0.12],
    el: [0, -1, -0.3],
    hd: [0.97, 0.03, 0.2],
    th: [0, 0.35, 0.94],
    c: 0,
  };
  const BLOW = {
    from: 'hea',
    at: [0.055, -0.135, 0.155],
    el: [0.7, -1, 0.1],
    hd: [-0.5, 0.75, -0.25],
    th: [-0.3, 0.1, -0.95],
    c: 0.95,
  };
  // ふだんは、手をももの上に置く
  const REST = {
    from: 'kne',
    at: [0.0, 0.085, -0.12],
    el: [0.7, -0.2, -1],
    hd: [-0.12, -0.2, 0.97],
    th: [-0.9, 0.3, 0.1],
    c: 0.3,
  };
  POSE.callL = { armL: OUT, armR: BLOW };
  POSE.callR = { armR: OUT, armL: BLOW };
  POSE.stand = { arm: REST };

  const f = new self.Human.Figure(scene, KIT[0], '', 3, LITE);
  f.become(LOOK);
  f.g.children.forEach(o => {
    o.bindMode = T3.DetachedBindMode;
    if (LITE) o.castShadow = false;
  });
  const SIT_Z = AT.z + 4.25 - SEAT.deep;
  f.g.position.set(AT.x, AT.y, SIT_Z);
  f.g.rotation.y = -Math.PI / 2;

  // 台：太い柱のある土台、うしろの階段、ひじかけのあるいす。同じ材質どうしを1つの形にまとめる
  const box = new T3.Group();
  scene.add(box);
  const part = (color, o, list) => {
    const m = new T3.MeshStandardMaterial({ color, roughness: 0.55, ...o });
    const all = list.map(([w, h, d, x, y, z]) => {
      const b = new T3.Mesh(new T3.BoxGeometry(w, h, d), m);
      b.position.set(AT.x + x, y + h / 2, AT.z + z);
      b.castShadow = !LITE;
      b.receiveShadow = true;
      box.add(b);
      return b;
    });
    bake(box, all);
  };
  const two = (w, h, d, x, y, z) => [
    [w, h, d, x, y, z],
    [w, h, d, -x, y, z],
  ];
  const Y = AT.y,
    S0 = Y + SEAT.hip - 0.18; // 座る所の、クッションの下
  part(0x191c26, {}, [
    [1.36, 0.14, 1.12, 0, 0, 0],
    [1.02, Y - 0.2, 0.86, 0, 0.14, 0],
    ...two(0.2, Y - 0.1, 0.2, 0.52, 0.02, 0.4),
    ...two(0.2, Y - 0.1, 0.2, 0.52, 0.02, -0.4),
    [0.86, 0.3, 0.3, 0, 0, -0.98],
    [0.86, 0.62, 0.3, 0, 0, -0.7],
    [0.4, S0 - Y, 0.36, 0, Y, -0.22],
    [0.6, 0.66, 0.08, 0, S0 + 0.08, -0.46],
    ...two(0.07, 0.26, 0.07, 0.31, S0, -0.02),
    ...two(0.07, 0.26, 0.07, 0.31, S0, -0.4),
  ]);
  part(0xaab2c6, { metalness: 0.35, roughness: 0.4 }, [
    [1.28, 0.06, 1.06, 0, Y - 0.06, 0],
    ...two(0.1, 0.05, 0.5, 0.31, S0 + 0.26, -0.2),
    [0.9, 0.03, 0.32, 0, 0.3, -0.98],
    [0.9, 0.03, 0.32, 0, 0.62, -0.7],
  ]);
  part(0xffc21a, {}, [[0.84, 0.07, 0.03, 0, Y - 0.2, 0.425], ...two(0.03, 0.07, 0.6, 0.515, Y - 0.2, 0)]);
  part(0x2b3142, { roughness: 0.85 }, [
    [0.56, 0.09, 0.5, 0, S0, -0.18],
    [0.52, 0.56, 0.05, 0, S0 + 0.13, -0.405],
  ]);

  // 選手と同じ体の計算を、1人だけの小さな試合で使う
  const ball = S.V(0, 1.4, 0),
    m = { k: 0, phase: 'set', ball: { p: ball, v: S.V() }, all: [], released: true, velAt: () => S.V() },
    p = new S.Player(m, -1, 0),
    life = new Life(9),
    soft = new Soft(),
    F = new Float32Array(S.FRAME),
    sit = seated(p.cur);
  p.ready = 0;
  p.spread = 0;
  life.rdy = 0;
  life.w = life.q = 1;
  life.ws = 0.15; // 座っているので、重心はほとんど動かさない
  life.wl = 1;
  life.look = { p: { heaP: ball } };
  life.g = { name: 'stand', t: 0, dur: 1e9, w: 1, in: 0.3 };

  let worn = false, // 服を着たか（始まってすぐは、まだ）
    was = '',
    wait = 0,
    skip = 0,
    late = 0;
  const eye = new T3.Vector3();

  // 立った姿勢の1コマを、いすに座った形に直す：腰を下ろし、ももを前へ、すねを下へ
  function seated(cur) {
    const o = Float32Array.from(cur),
      at = n => new T3.Vector3().fromArray(o, S.IDX[n]),
      put = (n, v) => v.toArray(o, S.IDX[n]);
    const f = at('pelF').setY(0).normalize(),
      out = new T3.Vector3(f.z, 0, -f.x), // 左の向き
      low = at('hipL').y - SEAT.hip,
      legs = ['L', 'R'].map(c => {
        const h = at('hip' + c),
          k = at('kne' + c),
          a = at('ank' + c);
        return { c, h, T: h.distanceTo(k), S: k.distanceTo(a), y: a.y };
      });
    if (out.dot(at('hipL').sub(at('hipR'))) < 0) out.negate();
    for (const n of ['pel', 'che', 'nec', 'hea', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR'])
      put(n, at(n).setY(at(n).y - low));
    for (const { c, h, T, S: s, y } of legs) {
      const w = c === 'L' ? SEAT.open : -SEAT.open;
      h.y -= low;
      const up = y + s * 0.985 - h.y,
        k = h
          .clone()
          .addScaledVector(out, w)
          .addScaledVector(f, Math.sqrt(T * T - up * up - w * w));
      k.y += up;
      put('hip' + c, h);
      put('kne' + c, k);
      put(
        'ank' + c,
        k
          .clone()
          .addScaledVector(f, s * 0.172)
          .setY(y)
      );
    }
    return o;
  }

  // 画面に入っていないときは描かない（スマホの縦の画面では、ふだん入らない）
  const sees = new T3.Frustum(),
    seeM = new T3.Matrix4(),
    body = [0.4, 1.3, 2.2].map(y => new T3.Sphere(new T3.Vector3(AT.x, y, AT.z), LITE ? 0.5 : 1.6));
  const inView = () => {
    sees.setFromProjectionMatrix(seeM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    return body.some(b => sees.intersectsSphere(b));
  };

  // 点が入った側へ合図を出す
  function call(name, dur) {
    life.g = { name, t: 0, dur, w: 0, in: 0.24 };
  }

  function referee(dt) {
    const M = Game.m,
      see =
        worn &&
        !Game.reel &&
        Game.at !== 'locker' &&
        Game.at !== 'street' &&
        !Game.away &&
        Game.m.mini !== 'ground';
    // カメラと見る所のあいだに入ったら、じゃまなので消す
    const a = cam.position,
      l = Game.cLook,
      dx = l.x - a.x,
      dz = l.z - a.z,
      t = Math.max(0, Math.min(1, ((AT.x - a.x) * dx + (AT.z - a.z) * dz) / (dx * dx + dz * dz || 1))),
      gap = Math.hypot(a.x + dx * t - AT.x, a.z + dz * t - AT.z),
      near = Math.hypot(a.x - AT.x, a.z - AT.z);
    f.g.visible = box.visible = see && near > 2.6 && gap > 0.6 && inView();
    if (M.phase !== was) {
      was = M.phase;
      wait = was === 'dead' ? 0.18 : 0;
      if (was !== 'dead' && life.g.name !== 'stand') life.g.dur = 0;
    }
    if (wait > 0 && (wait -= dt) <= 0) call(M.won ? 'callL' : 'callR', 1.5);
    late += dt;
    if (!f.g.visible || (LITE && ++skip & 1)) return;
    dt = Math.min(late, 0.1);
    late = 0;
    const b = Game.ball.position;
    eye.set(b.z - SIT_Z, b.y - AT.y, AT.x - b.x);
    ball.x += (eye.x - ball.x) * damp(14, dt);
    ball.y += (eye.y - ball.y) * damp(14, dt);
    ball.z += (eye.z - ball.z) * damp(14, dt);
    const g = life.g;
    if (g.name !== 'stand') {
      g.t += dt;
      const go = g.t < g.dur;
      g.w = Math.max(0, Math.min(1, g.w + (go ? dt / g.in : -dt / 0.4)));
      if (!go && !g.w) life.g = { name: 'stand', t: 0, dur: 1e9, w: 0, in: 0.3 };
    } else g.w = Math.min(1, g.w + dt / 0.4);
    life.t += dt;
    life.dt = dt;
    life.ph = (life.ph + dt * 0.28) % 1;
    life.br = 0.5 - 0.5 * Math.cos(life.ph * 2 * Math.PI);
    life.eye = [ball.x, ball.y, ball.z];
    F.set(sit);
    life.apply(F);
    soft.tick(F, dt);
    soft.hands(F, dt, { type: undefined, sp: 0, cheer: 0, id: 1, hov: life.hov, grip: false, q: 1 });
    f.rig.hov = life.hov;
    f.rig.flop = life.flop;
    f.rig.eyeAt = life.eye;
    f.feel(F, soft, life.br);
    f.pose(F);
  }

  // v = 上着の色。大会で、チームと色が近いとき（screen/game/rivals.js）
  const refShirt = v => {
    worn = true;
    f.paint(Wear.paint(self.Human.KITS[0], v ? { ...SHIRT, id: 'referee-' + v, base: v } : SHIRT));
  };
  // 撮影などで、審判がいないほうがいいとき true
  Game.away = false;
  // 小窓（直前の一打）には、打った人だけを写す
  const refHide = () => (f.g.visible = box.visible = false);
  Object.assign(Game, { referee, refShirt, refHide, REF: SHIRT.base });
})();
