// スライド操作：画面をさわる指（PC ではマウス、パッドでは右スティック）を読みとり、試合へ伝える。指のあとの線と、トスの道すじもここ
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const T3 = self.THREE;
  const { T } = self;
  const { clamp, lerp } = self.Takraw; // core/math.js
  const { FLICK } = self.Takraw; // match/flick.js
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { scene, LITE } = Game; // screen/game/stage.js
  const { touch } = Game; // screen/game/input.js

  // win = はじいたかどうかを見る時間（ミリ秒）、go = そのあいだに動いた長さ（画面の点）、near = はじき始めたとみなす長さ、fast = 速さ（点/ミリ秒）の [おそい, 速い]、rest = 指が止まったとみなす速さ、r = スティックの半径
  const READ = { win: 80, go: 24, near: 7, fast: [0.45, 2.3], rest: 0.12, r: 50 };

  // 指のあとの矢印（画面の点）：lead = 指より前に出す長さ、head・wide = 矢じりの長さと幅の半分、neck = 軸の太さの半分
  const ARROW = { lead: 24, head: 32, wide: 21, neck: 7 };

  const box = $('#touch');
  const base = $('#fstick'),
    nub = base.firstElementChild;
  const svg = $('#swipe'),
    line = svg.firstElementChild;
  const word = $('#swipe-t');
  const fingers = new Map();
  let move = null; // スティックの指

  // ---- 選ぶ：スライドか、ボタンか。この端末に覚える ----
  const KEY = takrawKey('ctl');
  Game.slide = (() => {
    try {
      const v = localStorage.getItem(KEY);
      if (v) return v === 'slide';
    } catch (e) {}
    return LITE;
  })();
  function setSlide(on, keep) {
    Game.slide = on;
    document.body.classList.toggle('slide', on);
    if (Game.m) Game.m.flicks = on && Game.m.human;
    if (keep)
      try {
        localStorage.setItem(KEY, on ? 'slide' : 'button');
      } catch (e) {}
    Game.size();
    clear();
  }

  // ---- 指 ----
  const full = () => clamp(Math.min(innerWidth, innerHeight) * 0.42, 120, 200);
  const ctx = () => {
    const m = Game.m;
    if (m.phase === 'hold' || m.phase === 'throw') return m.server === 0 ? 'serve' : 'wait';
    return m.phase === 'rally' ? m.touch.side + ':' + m.touch.n : m.phase;
  };
  // 押した所からの動き。x = 左右のコース（まっすぐから45度で1）、up = 上へ＋、下へ−
  const pull = f => {
    const dx = f.x - f.x0,
      dy = f.y0 - f.y;
    return {
      x: Math.hypot(dx, dy) < 14 ? 0 : clamp(Math.atan2(dx, Math.abs(dy)) / 0.785, -1.35, 1.35),
      up: clamp(dy / full(), -1, 1),
    };
  };

  function begin(f) {
    f.x0 = f.x;
    f.y0 = f.y;
    f.t0 = f.t;
    f.log = [[f.t, f.x, f.y]];
    f.fired = false;
    f.ctx = ctx();
  }

  function press(f) {
    begin(f);
    if (flow.open) return;
    if (Game.m.over) return flow.skip();
    if (Game.skip() || Game.cut()) return;
    const k = Game.m.fingerDown();
    if (k) Game.used(k);
    if (k === 'recv' && Game.m.walk) Game.used('walk');
    if (k === 'throw') f.ctx = 'serve';
    if (navigator.vibrate && k === 'recv') navigator.vibrate(8);
  }

  function slideTo(f, now) {
    f.t = now;
    f.log.push([now, f.x, f.y]);
    while (f.log.length > 2 && now - f.log[1][0] > READ.win) f.log.shift();
    const [t, x, y] = f.log[0],
      dx = f.x - x,
      dy = f.y - y,
      d = Math.hypot(dx, dy),
      v = d / Math.max(8, now - t);
    // 場面が変わったら、指がいったん止まるまでは、前の動きの続きとみなす
    if ((f.fired || f.ctx !== ctx()) && v < READ.rest) begin(f);
    if (f.fired || f.ctx !== ctx()) return;
    const m = Game.m,
      n = m.myTouch();
    if (n === 0 || n === 1) {
      if (n === 1 && Math.hypot(f.x - f.x0, f.y - f.y0) > 14) Game.used('toss');
      return m.fingerMove(pull(f));
    }
    if (d < READ.near) return;
    const up = dy <= 0.35 * Math.abs(dx) ? 1 : -1,
      o = {
        x: clamp(Math.atan2(dx, Math.abs(dy)) / 0.785, -1.35, 1.35),
        up,
        deep: clamp((v - READ.fast[0]) / (READ.fast[1] - READ.fast[0]), 0, 1),
      };
    if (n === 2 && up > 0 && m.arm) m.rising(o);
    if (d < READ.go) return;
    // 自分で動く遊び方：横へはじいて、打ち方をえらぶ
    const side = m.mayPick() && Math.abs(dx) > 1.2 * Math.abs(dy),
      k = side ? m.jumpIn(dx < 0 ? 'roll' : 'scis') && 'jump' : m.flick(o);
    if (!k) return;
    f.fired = true;
    f.show = { t: 0.28, up };
    Game.used(k);
    if (navigator.vibrate) navigator.vibrate(12);
  }

  function lift(f) {
    if (flow.open || f.fired) return;
    const o = pull(f);
    o.tap = Math.hypot(f.x - f.x0, f.y - f.y0) < 12 && f.t - f.t0 < 260;
    if (f.ctx === ctx()) Game.m.fingerUp(o);
  }

  // ---- 左のスティック：さわった所がまん中になる ----
  function stickAt(e) {
    let dx = e.clientX - move.x0,
      dy = e.clientY - move.y0;
    const d = Math.hypot(dx, dy),
      over = d - READ.r * 1.3;
    if (over > 0) {
      move.x0 += (dx / d) * over;
      move.y0 += (dy / d) * over;
      dx = e.clientX - move.x0;
      dy = e.clientY - move.y0;
    }
    const k = Math.min(1, READ.r / (Math.hypot(dx, dy) || 1)),
      x = (dx * k) / READ.r,
      y = (dy * k) / READ.r,
      l = Math.hypot(x, y),
      s = l < 0.12 ? 0 : (l - 0.12) / 0.88 / l;
    touch.x = x * s;
    touch.y = y * s;
    base.style.transform = `translate(${move.x0}px,${move.y0}px)`;
    nub.style.transform = `translate(${x * READ.r}px,${y * READ.r}px)`;
  }
  // ミニゲームでは走らないので、画面のどこをさわってもタップになる
  const leftSide = e =>
    !Game.m.mini &&
    e.pointerType !== 'mouse' &&
    e.clientX < innerWidth * 0.45 &&
    e.clientY > innerHeight * (innerWidth > innerHeight ? 0.3 : 0.55);

  box.addEventListener('pointerdown', e => {
    e.preventDefault();
    try {
      box.setPointerCapture(e.pointerId);
    } catch (x) {}
    if (!move && leftSide(e)) {
      move = { id: e.pointerId, x0: e.clientX, y0: e.clientY };
      base.classList.add('on');
      return stickAt(e);
    }
    const f = { x: e.clientX, y: e.clientY, t: e.timeStamp };
    fingers.set(e.pointerId, f);
    press(f);
  });
  box.addEventListener('pointermove', e => {
    if (move && e.pointerId === move.id) return stickAt(e);
    const f = fingers.get(e.pointerId);
    if (!f || flow.open) return;
    // 1コマのあいだの細かい動きも読む
    for (const c of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
      f.x = c.clientX;
      f.y = c.clientY;
      slideTo(f, c.timeStamp);
    }
  });
  for (const t of ['pointerup', 'pointercancel'])
    box.addEventListener(t, e => {
      if (move && e.pointerId === move.id) return stop();
      const f = fingers.get(e.pointerId);
      if (!f) return;
      f.t = e.timeStamp;
      if (t === 'pointerup') lift(f);
      f.gone = 0.22;
      fingers.delete(e.pointerId);
      last = f;
    });
  function stop() {
    move = null;
    touch.x = touch.y = 0;
    base.classList.remove('on');
    nub.style.transform = '';
  }
  function clear() {
    fingers.clear();
    last = null;
    stop();
  }

  // ---- ゲームパッドの右スティック：たおすと指を置いてはじくのと同じ ----
  let pf = null;
  function pad(x, y, now) {
    const l = Math.hypot(x, y);
    if (!pf && l > 0.35) {
      pf = { x: 0, y: 0, t: now, pad: true };
      press(pf);
    }
    if (!pf) return;
    if (l < 0.2) {
      lift(pf);
      pf = null;
      return;
    }
    const L = full();
    if (Math.hypot(x * L - (pf.x - pf.x0), y * L - (pf.y - pf.y0)) > 1) {
      pf.x = pf.x0 + x * L;
      pf.y = pf.y0 + y * L;
      slideTo(pf, now);
    }
  }

  // ---- 見えるもの ----
  let last = null;
  const N = 26,
    arc = new T3.Line(
      new T3.BufferGeometry().setAttribute('position', new T3.BufferAttribute(new Float32Array(N * 3), 3)),
      new T3.LineDashedMaterial({
        color: 0xffd02e,
        transparent: true,
        opacity: 0.95,
        dashSize: 0.16,
        gapSize: 0.1,
        depthTest: false,
      })
    );
  arc.frustumCulled = false;
  arc.visible = false;
  arc.renderOrder = 9;
  scene.add(arc);

  // トスの道すじ（だいたいの形）
  function tossLine() {
    const m = Game.m,
      a = m.arm,
      n = m.next;
    arc.visible = Game.slide && !Game.film && !!a && !!a.sw && m.myTouch() === 1 && fingers.size > 0;
    if (!arc.visible) return;
    const B = (n.p.act && n.p.act.B) || (n.c && n.c.B) || m.ball.p,
      self_ = a.key === 'L',
      h = self_ ? n.p : m.hitter || n.p,
      z0 = self_ ? n.p.p.z : h.apr ? h.apr.hz : h.goal ? h.goal.z : h.p.z,
      z = clamp(z0 + (a.st ? a.st.z * 1.5 : clamp(n.toff || 0, -1, 1)), -2.45, 2.45),
      quick = !self_ && a.len > 0.05 && a.len < FLICK.quick,
      top = quick ? 2.8 : lerp(self_ ? 3.6 : 3.2, 5.6, m.high()),
      ta = Math.sqrt((2 * (top - B.y)) / 9.8),
      tb = Math.sqrt((2 * (top - 2.24)) / 9.8),
      q = arc.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1),
        t = u * (ta + tb) - ta;
      q.setXYZ(i, lerp(B.x, -1.12, u), top - 4.9 * t * t, lerp(B.z, z, u));
    }
    q.needsUpdate = true;
    arc.computeLineDistances();
  }

  function drawSwipe(dt) {
    const f = [...fingers.values()].pop() || last;
    if (last && (last.gone -= dt) <= 0) last = null;
    const o = f && !flow.open ? pull(f) : null,
      m = Game.m,
      toss = !!o && !f.gone && m.myTouch() === 1 && !!m.arm && !!m.arm.sw,
      d = f ? Math.hypot(f.x - f.x0, f.y - f.y0) : 0;
    const on = !!o && d > 12;
    svg.style.opacity = on ? (f.gone ? f.gone / 0.22 : 1) : 0;
    if (on) {
      // 矢印：もとは細く、先は指より少し前に出す（指にかくれないように）
      const c = (f.x - f.x0) / d,
        s = (f.y - f.y0) / d,
        L = d + ARROW.lead,
        h = Math.min(ARROW.head, L * 0.55),
        k = h / ARROW.head,
        at = (u, v) => `${(f.x0 + c * u - s * v).toFixed(1)} ${(f.y0 + s * u + c * v).toFixed(1)}`,
        half = [
          [0, 2],
          [L - h, ARROW.neck * k],
          [L - h - 3 * k, ARROW.wide * k],
        ];
      line.setAttribute(
        'd',
        `M${[...half.map(([u, v]) => at(u, v)), at(L, 0), ...half.reverse().map(([u, v]) => at(u, -v))].join('L')}Z`
      );
      svg.classList.toggle('dn', o.up < 0);
    }
    const t = toss
      ? m.arm.key === 'L'
        ? '自分へ'
        : o.up > 0.05 && o.up < FLICK.quick
          ? '速攻'
          : m.high() < 0.35
            ? '低め'
            : m.high() < 0.7
              ? 'ふつう'
              : '高め'
      : '';
    word.hidden = !t || !on;
    if (t && on) {
      const s = T(t);
      if (word.textContent !== s) word.textContent = s;
      word.style.transform = `translate(${clamp(f.x, 56, innerWidth - 56)}px,${Math.max(f.y - 58, 40)}px)`;
    }
    tossLine();
    if (!flow.open) drawDock();
  }

  // ---- はじめのうちだけ出す案内：同じ操作を何回かしたら消す ----
  const SEEN = takrawKey('seen');
  const seen = (() => {
    try {
      return JSON.parse(localStorage.getItem(SEEN)) || {};
    } catch (e) {
      return {};
    }
  })();
  const KIND = { serve: 'serve', dink: 'serve', spike: 'hit', feint: 'hit', back: 'hit' };
  const TIMES = 5;
  function used(k) {
    const n = KIND[k] || k;
    if ((seen[n] || 0) >= TIMES || flow.board()) return;
    if (n === 'toss' && used.k === Game.m.hitK) return;
    used.k = Game.m.hitK;
    seen[n] = (seen[n] || 0) + 1;
    try {
      localStorage.setItem(SEEN, JSON.stringify(seen));
    } catch (e) {}
  }

  // いまする操作の言葉（なければ空）
  function guide() {
    const m = Game.m,
      n = m.myTouch(),
      new_ = k => !!flow.board() || (seen[k] || 0) < TIMES,
      dink = flow.only() === 'L';
    if (m.phase === 'hold' && m.server === 0 && !m.feed) return new_('throw') ? 'タップで投げる' : '';
    if (m.phase === 'throw' && m.sv.live && m.sv.held)
      return new_('serve') ? (dink ? '↓ 光ったら下へはじく' : '↑ 光ったら上へはじく') : '';
    if (n === 0 && m.leave) return 'アウト！見送ろう';
    if (m.onFoot(m.next) && n >= 0 && new_('walk') && !m.inReach()) return '円まで走る';
    if (m.mini) return m.count < 4 && m.beat() ? '光ったらタップ' : '';
    if (n === 0) return new_('recv') && m.beat() ? '光ったらタップ' : '';
    if (m.mayPick()) return new_('jump') ? '← ロール　→ シザース' : '';
    if (n === 1 && !m.arm && !(m.feed && m.drill === 'block'))
      return new_('toss') ? (flow.board() && Game.isQuick() ? '↑ 短くはじく' : '↑ 上へスライドでトス') : '';
    if (n === 2 && m.beat())
      return new_('hit') ? (flow.want() ? '↓ 下へはじく' : '↑ 光ったら上へはじく') : '';
    if (
      n < 0 &&
      m.phase === 'rally' &&
      m.touch.side === 1 &&
      m.touch.n === 2 &&
      m.blk &&
      m.user === m.blk.p
    ) {
      const a = m.next?.p.act;
      if (flow.board() && m.lob !== 'low' && !m.user.act)
        return a && a.K && a.kc - m.k < 0.44 * 240 && a.kc > m.k - 8 ? '↑ いま！' : 'ブロック準備';
    }
    return '';
  }

  // 下の案内：いまできること。[しるし, 言葉]。まだの場面は、うすく出しておく
  const DOCK = {
    throw: [['●', '投げる']],
    serve: [
      ['↑', 'サーブ'],
      ['↓', 'フェイント'],
    ],
    recv: [['●', 'レシーブ']],
    kick: [['●', '蹴る']],
    toss: [
      ['↑', 'トス'],
      ['↓', '自分へ'],
    ],
    hit: [
      ['↑', 'アタック'],
      ['↓', 'フェイント'],
    ],
    jump: [
      ['←', 'ロール'],
      ['→', 'シザース'],
    ],
    block: [['↑', 'ブロック']],
  };
  const dock = $('#dock p');
  const deck = dock.parentNode;
  let shown = '';
  function drawDock() {
    if (LITE === false && innerWidth > 600) return;
    const m = Game.m,
      n = m.myTouch(),
      mine = m.server === 0,
      k =
        m.phase === 'hold'
          ? mine
            ? 'throw'
            : 'recv'
          : m.phase === 'throw'
            ? mine
              ? 'serve'
              : 'recv'
            : m.phase === 'rally'
              ? n >= 0
                ? [m.next.leg ? 'kick' : 'recv', 'toss', m.mayPick() ? 'jump' : 'hit'][n]
                : m.touch.side === 0
                  ? 'block'
                  : m.touch.n > 0
                    ? 'block'
                    : 'recv'
              : '',
      now = k && (n >= 0 || (mine && m.phase !== 'rally') || (k === 'block' && m.touch.n === 2)),
      key = k + now + self.TakrawLang.now;
    // 点のあとの喜びの場面では、案内をしまう
    deck.classList.toggle('off', m.phase === 'dead');
    if (!k || key === shown) return;
    shown = key;
    dock.className = now ? '' : 'no';
    [...dock.children].forEach((b, i) => {
      const o = DOCK[k][i];
      b.hidden = !o;
      if (!o) return;
      b.dataset.g = o[0];
      b.textContent = T(o[1]);
    });
  }

  document.body.classList.toggle('slide', Game.slide);
  Game.size(); // 下へ広げる高さが、ここで決まる

  Object.assign(Game, { setSlide, drawDock, drawSwipe, guide, used, flickPad: pad, clearTouch: clear });
})();
