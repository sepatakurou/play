// 速攻の練習：最初にゆっくりのお手本を1本見せ、指（PC ではキー）の動きを、いまする順に示す
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const { T } = self;
  const { DT } = self.Takraw; // core/constants.js
  const { clamp, smooth, lerp } = self.Takraw; // core/math.js
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  const Game = self.TakrawGame;
  if (!Game.gl) return;

  // SLOW = お手本の速さ、PRESS・SLIDE = トスの何秒前に、左のボタンを押すか・赤いボタンへすべらせるか
  const SLOW = 0.45,
    PRESS = 0.95,
    SLIDE = 0.68;
  const coarse = matchMedia('(pointer:coarse),(max-width:600px)');
  const red = $('#btns [data-k=K]'),
    left = $('#btns [data-k=J]');

  const box = document.createElement('div');
  box.id = 'coach';
  box.hidden = true;
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML =
    '<i></i><svg viewBox="0 0 48 64" width="54" height="72"><path d="M17 6a5 5 0 0 1 10 0v22l3-1a5 5 0 0 1 6 3l1 0a5 5 0 0 1 6 5v11c0 9-6 16-15 16h-3c-6 0-10-3-13-8L3 41a4.6 4.6 0 0 1 7-6l7 6z" fill="#fff" stroke="#17231f" stroke-width="2.5" stroke-linejoin="round"/></svg><kbd>J</kbd><kbd>K</kbd><b></b>';
  document.body.append(box);
  const [ring, hand, keyJ, keyK, word] = box.children;

  // at = 指の場所（0 左のボタン、1 赤いボタン）、loop = 待つあいだに動きをくり返す時計、off = お手本で離してから、「離す！」を出しておく残り秒
  let at = 0,
    loop = 0,
    off = 0;

  const on = () => !!Play.D && Play.D.k === 'quick' && flow.mode === 'drill' && !flow.open && !Play.D.end;

  // お手本：人が押すのと同じボタンを、ちょうどいい時に押す
  function act(m) {
    m.stick = { x: 0, y: 0, z: 0 };
    const N = m.next;
    if (m.phase !== 'rally' || !N || N.side !== 0 || !N.c) return;
    const t = (N.c.k - m.k) * DT;
    if (m.touch.n === 1) {
      if (!m.arm && t < PRESS) m.press('J');
      else if (m.arm && !m.arm.q && t < SLIDE) m.slide();
    } else if (m.touch.n === 2) {
      const g = m.quickGauge();
      if (g && m.arm.held && g.at >= (g.lo + g.hi) / 2) {
        m.release('K');
        off = 1.1;
      }
    }
  }

  // ---- スライド操作のお手本：トスは短く上へ、アタックは当たる瞬間に長く上へ ----
  let kept = 0; // もう動かした一打（同じ球で2回はじかない）
  function actSlide(m) {
    m.stick = { x: 0, y: 0, z: 0 };
    const n = m.myTouch();
    if (n < 1 || kept === m.hitK) return;
    if (n === 1) {
      const c = m.next.c;
      if (!c || (c.k - m.k) * DT > SLIDE) return;
      const o = { x: 0, up: 0.12 };
      m.fingerDown();
      m.fingerMove(o);
      m.fingerUp(o);
    } else {
      const b = m.beat();
      if (!b || b.t > 0) return;
      m.flick({ x: 0, up: 1, deep: 0.7 });
    }
    kept = m.hitK;
    stroke = 0;
  }
  // stroke = 指が動き始めてからの秒、len = 動かす長さ（画面の点）
  let stroke = 9,
    len = 46;
  function nowSlide(m, dt) {
    const n = m.myTouch(),
      show = Play.D.show;
    stroke += dt;
    if (m.phase === 'dead') return null;
    if (show && stroke < 0.6)
      return [Math.min(1, stroke / 0.12), true, n === 2 || len > 60 ? '↑ いま！' : '↑ 短くはじく'];
    if (n === 1 || n === 2) {
      len = n === 1 ? 46 : 120;
      const b = n === 2 ? m.beat() : null,
        q = (loop = (loop + dt) % 0.9) / 0.16;
      if (show) return [0, true, n === 1 ? 'トス' : '当たる瞬間を待つ'];
      if (n === 1) return m.arm ? null : [Math.min(1, q), loop < 0.5, '↑ 短くはじく'];
      return b ? [b.t < b.a ? Math.min(1, q) : 0, true, b.t < b.a ? '↑ いま！' : '当たる瞬間を待つ'] : null;
    }
    if (show) return [0, false, 'お手本'];
    len = 46;
    loop = (loop + dt) % 1.5;
    return [Math.min(1, loop / 0.14), loop < 0.5, loop < 0.9 ? '↑ 短くはじく' : ''];
  }
  function drawSlide([u, press, t]) {
    const w = t && T(t),
      tall = innerHeight > innerWidth,
      x = innerWidth * (tall ? 0.72 : 0.84),
      y0 = innerHeight * (tall ? 0.84 : 0.78),
      y = y0 - len * smooth(u);
    box.classList.remove('key');
    box.classList.toggle('press', press);
    if (word.textContent !== w) word.textContent = w;
    word.hidden = !w;
    ring.style.transform = `translate(${x}px,${y}px)`;
    hand.style.transform = `translate(${x - 25}px,${y - 4 + (press ? 0 : 6)}px) rotate(20deg) scale(${press ? 0.94 : 1.12})`;
    const hw = word.offsetWidth / 2 + 6;
    word.style.transform = `translate(${clamp(x, hw, innerWidth - hw) - hw + 6}px,${y0 - 120 - 62}px)`;
  }

  // いまする動き：[指の場所, 押しているか, 言葉]
  function now(m, dt) {
    const a = m.arm,
      n = m.touch.side === 0 && m.phase === 'rally' ? m.touch.n : 0;
    if (Play.D.show && (off -= dt) > 0) return [1, false, '離す！'];
    if (n === 2 && a && a.q) {
      const g = m.quickGauge();
      if (!a.held || (g && g.at > g.hi)) return [1, false, ''];
      return g && g.at >= g.lo ? [1, false, '離す！'] : [1, true, '押したまま待つ'];
    }
    if (n === 1 && a && a.key === 'J' && a.held)
      return Play.D.show && !a.q && !a.nx ? [0, true, '押したまま'] : [1, true, '赤へすべらせる'];
    if (n === 2 || m.phase === 'dead') return null;
    if (Play.D.show) return [0, false, 'お手本'];

    // 自分の番を待つあいだは、動きをくり返して見せる
    loop = (loop + dt) % 2;
    return loop < 0.6 ? [0, true, '押したまま'] : loop < 1.6 ? [1, true, '赤へすべらせる'] : [1, false, ''];
  }

  function draw(s, dt) {
    const [to, press, t] = s,
      soft = coarse.matches;
    at = to > at ? Math.min(to, at + dt / 0.3) : to;
    box.classList.toggle('key', !soft);
    box.classList.toggle('press', press);
    const w = t && T(soft ? t : { 赤へすべらせる: 'J を押したまま K', '離す！': 'K を離す！' }[t] || t);
    if (word.textContent !== w) word.textContent = w;
    word.hidden = !w;
    if (!soft) {
      keyJ.className = press || to ? 'on' : '';
      keyK.className = to && press ? 'on' : '';
      return;
    }
    const J = left.getBoundingClientRect(),
      K = red.getBoundingClientRect(),
      e = smooth(at),
      x = lerp(J.left + J.width / 2, K.left + K.width / 2, e),
      y = lerp(J.top + J.height / 2, K.top + K.height / 2, e);
    ring.style.transform = `translate(${x}px,${y}px)`;
    hand.style.transform = `translate(${x - 25}px,${y - 4 + (press ? 0 : 6)}px) rotate(55deg) scale(${press ? 0.94 : 1.12})`;
    const hw = word.offsetWidth / 2 + 6;
    word.style.transform = `translate(${clamp(K.left + K.width / 2, hw, innerWidth - hw) - hw + 6}px,${K.top - 44}px)`;
  }

  // 1コマごと。返り値は、計算を進める速さ
  function coach(dt) {
    const m = Game.m,
      go = on(),
      sl = Game.slide,
      s = !go ? null : sl ? nowSlide(m, dt) : now(m, dt);
    box.hidden = !s;
    if (s) sl ? drawSlide(s) : draw(s, dt);
    if (!go || !Play.D.show) return 1;
    sl ? actSlide(m) : act(m);
    return m.phase === 'rally' || m.phase === 'throw' ? SLOW : 1;
  }

  // お手本の途中でボタンを押したら、すぐ自分の番にする
  function skip() {
    if (!on() || !Play.D.show) return false;
    off = 0;
    Play.hook.drill('spike', 2);
    Play.turn();
    return true;
  }

  const isQuick = () => !!Play.D && Play.D.k === 'quick';

  Object.assign(Game, { coach, skip, isQuick });
})();
