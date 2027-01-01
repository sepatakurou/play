// 得点のリプレイ：点が決まったあと、決め手の一打を近くからゆっくり見せる。ラインぎりぎりの球は、落ちた所も大きく見せる。さわれば飛ばせる
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const T3 = self.THREE;
  const S = self.Takraw;
  const { HZ, RING, FRAME, CL, CW, R } = S; // core/constants.js
  const { clamp, smooth, lerp } = S; // core/math.js
  const { T } = self;
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, softs } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { snd } = Game; // screen/game/sound-switch.js

  // いま流しているもの { k0, N, men, ball, rec, hit = 打った時, fall = 落ちた時, end, q = いまの位置（いちばん前から数えた歩数）, line = ライン際の判定, hold = 止めて見せる残り秒 }
  Game.film = null;

  // keep = 得点の何秒後に記録を写すか、wait = 何秒後に流し始めるか（点の重さごと。喜びを見せてから）、show = 決めた人の喜びを、少なくとも何秒見せるか（most 秒までのばす）、back = もどったとき、点から何秒たったことにするか、pre = 打つ何秒前から、slow・fly = 打つ前後と、飛んでいるあいだの速さ、near = ラインからこれより近ければ判定を見せる（m）、zoom = 判定のゆっくり、stop = 判定で止める秒数
  const FILM = {
    keep: 0.22,
    wait: [1.5, 1.9, 2.75],
    show: 1.05,
    most: 0.4,
    back: 2.15,
    pre: 0.42,
    slow: 0.36,
    fly: 0.6,
    near: 0.2,
    zoom: 0.13,
    stop: 1,
  };

  let shot = null, // 直前の決め手になりそうな一打
    plan = null, // これから流すもの
    filmed = false, // 直前の点で、リプレイを流したか
    turn = 0;

  // ラインからの距離（内側が＋）。どのラインに近いかも返す
  function edge(p) {
    const a = CL + R - Math.abs(p.x),
      b = CW + R - Math.abs(p.z);
    return Math.abs(p.x) > CL + 1 || Math.abs(p.z) > CW + 1
      ? null
      : a < b
        ? { d: a, x: Math.sign(p.x) * CL, z: p.z, end: true }
        : { d: b, x: p.x, z: Math.sign(p.z) * CW, end: false };
  }

  function watch(e) {
    const m = Game.m;
    if (e.t === 'point') filmed = false;
    if (st.demo || Game.reel || flow.mode !== 'play') return;
    if (e.t === 'hit') shot = e;
    else if (e.t === 'block') shot = { ...e, type: 'block', hit: e.hit };
    else if (e.t === 'hold') shot = plan = null;
    else if (e.t === 'point') {
      const f = m.ball.floor,
        g = f && edge(f),
        line = g && Math.abs(g.d) < FILM.near ? { ...g, in: g.d >= 0, p: { x: f.x, z: f.z } } : null,
        s = shot && shot.side === (e.w ? 1 : -1) ? shot : null,
        kill = s && (s.type === 'block' || s.kind === 'serve' || s.kind === 'attack' || s.feint),
        good = kill && !e.why && (e.w === 0 || e.big > 0);
      if (e.over || !shot || m.k - shot.k > 1.45 * HZ || !(good || line)) return;
      plan = { e: shot, k: m.k, line, m };
    }
  }

  // 流し始めてよいか：決めた人の喜びを、ひととおり見せてから
  function ready(m) {
    const over = m.t - FILM.wait[m.big || 0],
      { f, t } = Game.lives[m.all.indexOf(m.star())].mood;
    return over > 0 && (!f || t > FILM.show || over > FILM.most);
  }

  // 記録を写す
  function keep() {
    const m = plan.m,
      N = Math.min(RING - 2, m.k - plan.e.k + Math.round((FILM.pre + 0.02) * HZ)),
      k0 = m.k - N + 1,
      at = (src, w, k) => {
        const j = (((k % RING) + RING) % RING) * w;
        return src.subarray(j, j + w);
      },
      cut = (src, w) => {
        const o = new Float32Array(N * w);
        for (let i = 0; i < N; i++) o.set(at(src, w, k0 + i), i * w);
        return o;
      };
    plan.rec = {
      k0,
      N,
      men: m.all.map(p => cut(p.ring, FRAME)),
      ball: cut(m.bring, 7),
    };
  }

  // 0 = 打つ人の斜め後ろの低い所、1 = ネットの向こうの正面、2 = 真横（それぞれ、ネットへ・上へ・横へ）
  const ANGLE = [
    [2.7, -0.55, 3],
    [-3.3, -0.35, 1.5],
    [0.5, -0.4, 3.7],
  ];

  // カメラの場所を選ぶ：順番に変えながら、ほかの選手が前にかぶらない所にする
  function angle(e, c, man) {
    const h = e.hit,
      i = Math.round(e.k - c.k0),
      out = Math.sign(h.z) || 1;
    let best = null;
    for (let n = 0; n < 6; n++) {
      const [x, y, z] = ANGLE[(turn + n) % 3],
        at = [x * e.side, y, z * (n < 3 ? out : -out)];
      let cost = n * 0.1 + (n > 2 ? 0.25 : 0);
      if (Math.abs(h.z + at[2]) > 5.6) cost += 0.5;
      // 支柱が、カメラと打つ人の間に入らないように
      for (const s of [-1, 1]) {
        const pz = s * (CW + 0.1) - h.z,
          l = Math.hypot(at[0], at[2]),
          t = (-h.x * at[0] + pz * at[2]) / l;
        if (t > 0.2 && t < l + 0.3 && Math.abs(-h.x * at[2] - pz * at[0]) / l < 0.75) cost += 0.7;
      }
      c.men.forEach((q, j) => {
        if (j === man) return;
        const px = q[i * FRAME + S.IDX.hipL] - h.x,
          pz = q[i * FRAME + S.IDX.hipL + 2] - h.z,
          l = Math.hypot(at[0], at[2]),
          t = (px * at[0] + pz * at[2]) / l,
          d = Math.abs(px * at[2] - pz * at[0]) / l;
        if (t > 0.3 && t < l + 0.6 && d < 0.35 + 0.35 * (t / l)) cost += 1;
      });
      if (!best || cost < best.cost) best = { cost, at };
    }
    return best.at;
  }

  function start() {
    const e = plan.e,
      c = plan.rec,
      man = plan.m.all.indexOf(e.p);
    Game.film = {
      ...c,
      e,
      hit: e.k - c.k0,
      fall: plan.k - c.k0,
      q: Math.max(0, e.k - c.k0 - FILM.pre * HZ),
      line: plan.line,
      hold: 0,
      side: e.side,
      at: angle(e, c, man),
      man,
      hot: false,
      say: false,
    };
    plan = null;
    filmed = true;
    turn++;
    softs.forEach(s => s.reset());
    Game.camInit = false;
    document.body.classList.add('film');
    $('#film b').textContent = T('リプレイ');
    $('#film').className = '';
    if (snd.on) snd.play('whoosh', 0.35);
  }

  function stop() {
    if (!Game.film) return;
    Game.film = null;
    softs.forEach(s => s.reset());
    Game.camInit = false;
    mark.visible = false;
    document.body.classList.remove('film');
    // 喜びと悔しさは、流す前に見せたので、もどったら間をおかずに次のプレーへ
    Game.lives.forEach(l => l.mood.cut());
    if (Game.m.phase === 'dead' && !Game.m.big) Game.m.t = Math.max(Game.m.t, FILM.back);
  }

  // さわって飛ばす。流していたら true
  function cut() {
    if (!Game.film) return false;
    stop();
    return true;
  }

  // 1コマ進める。返り値 = 流しているあいだは、試合の計算を止める
  function project(dt) {
    if (plan) {
      if (plan.m !== Game.m || Game.m.phase !== 'dead') plan = null;
      else if (!plan.rec && Game.m.t > FILM.keep) keep();
      else if (plan.rec && ready(Game.m)) start();
    }
    const F = Game.film;
    if (!F) return false;
    if (flow.open) return true;
    const near = Math.abs(F.q - F.hit) < 0.16 * HZ,
      end = F.fall + 0.1 * HZ;
    F.cut = F.line && F.q > F.fall - 0.13 * HZ;
    F.rate = F.cut ? FILM.zoom : near ? FILM.slow : F.q < F.hit ? 0.55 : FILM.fly;
    if (!F.hot && F.q >= F.hit) {
      F.hot = true;
      Game.jolt(1.5);
      if (snd.on) {
        snd.play('boom', 0.8, F.e.hit, { rate: 0.8 });
        snd.play(F.e.type === 'block' ? 'body' : 'spike', 0.7, F.e.hit, { rate: 0.72 });
      }
    }
    if (F.q < Math.min(end, F.N - 1.01)) {
      F.q = Math.min(F.q + dt * HZ * F.rate, F.N - 1.01);
      F.hold = F.line ? FILM.stop : 0.12;
    } else if ((F.hold -= dt) <= 0) {
      stop();
      return false;
    }
    if (F.line && !F.say && F.q >= F.fall + 2) {
      F.say = true;
      const b = $('#film');
      b.className = F.line.in ? 'in' : 'out';
      $('#film b').textContent = F.line.in ? 'IN' : 'OUT';
      mark.position.set(F.line.p.x, 0.012, F.line.p.z);
      mark.material.color.set(F.line.in ? 0x2cf08a : 0xff4a3d);
      mark.visible = true;
      if (snd.on) snd.play('floor', 0.9, null, { rate: 0.8 });
    }
    return true;
  }

  // i 番の選手の姿勢を o に書く
  const pose = (i, o) => {
    const F = Game.film,
      j = Math.floor(F.q);
    return Game.mixTo(F.men[i], j * FRAME, F.men[i], (j + 1) * FRAME, F.q - j, o);
  };
  const spot = q => {
    const F = Game.film,
      i = clamp(Math.floor(q), 0, F.N - 2),
      u = clamp(q - i, 0, 1),
      b = F.ball;
    return [0, 1, 2].map(n => lerp(b[i * 7 + n], b[i * 7 + 7 + n], u));
  };

  // カメラ：A = 置く所、B = 見る所。返り値 = 画角
  function lens(Apos, Blook) {
    const F = Game.film,
      s = F.side,
      h = F.e.hit,
      b = spot(F.q),
      tall = Game.W / Game.H < 0.8;
    if (F.cut) {
      // 落ちた所を、ラインにそって低く見る
      const L = F.line,
        o = tall ? 1.35 : 1,
        away = Math.abs(L.x) < 5 ? 1.5 : -1.5; /* ネットの支柱が前に来ないほうから */
      if (L.end) Apos.set(L.x + s * -0.2, 0.34 * o, L.z + (L.z > 0 ? -1.5 : 1.5) * o);
      else Apos.set(L.x + Math.sign(L.x) * away * o, 0.34 * o, L.z + Math.sign(L.z) * 0.2);
      Blook.set(L.end ? L.x : F.line.p.x, 0.08, L.end ? F.line.p.z : L.z);
      return 40;
    }
    const u = (F.q - F.hit) / HZ,
      a = u * 0.35,
      w = tall ? 1.42 : 1,
      go = smooth(clamp((u - (tall ? 0.1 : 0.04)) / 0.5, 0, 1)),
      [x, dy, z] = F.at;
    Apos.set(
      h.x + (x * Math.cos(a) - z * Math.sin(a) * 0.4) * w,
      Math.max(0.5, h.y * 0.72 + dy) + 0.5 * go,
      h.z + (z * Math.cos(a) + x * Math.sin(a) * 0.4) * w
    );
    Blook.set(
      lerp(h.x, b[0], go * 0.8),
      lerp(Math.max(0.95, h.y * 0.68), Math.max(0.5, b[1]), go * 0.75),
      lerp(h.z, b[2], go * 0.8)
    );
    return tall ? 50 : 40;
  }

  const mark = new T3.Mesh(
    new T3.RingGeometry(R * 0.92, R * 1.18, 40),
    new T3.MeshBasicMaterial({ color: 0x2cf08a, transparent: true, opacity: 0.95, depthWrite: false })
  );
  mark.rotation.x = -Math.PI / 2;
  mark.visible = false;
  mark.userData.flat = true;
  mark.renderOrder = 7;
  scene.add(mark);

  Object.assign(Game, {
    replaying: () => !!Game.film || filmed, // 流しているか、もう流したか
    watch,
    project,
    cut,
    lens,
    filmPose: pose,
    filmSpot: spot,
    endFilm: stop,
  });
})();
