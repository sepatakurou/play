// タイミングの円：外の円が縮み、内の円と重なる瞬間がいちばんいい。緑のあいだに、さわる（またははじく）
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const T3 = self.THREE;
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { cam } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js

  // from = 円が見え始める時（いちばんいい瞬間の何秒前か）、grow = 1秒前の円は、何倍ぶん大きいか、pop = 決めたときに広がる秒数
  const RING = { from: { serve: 2, recv: 0.95, dink: 1, spike: 1.05, quick: 1 }, grow: 2.6, pop: 0.34 };

  const box = $('#ring'),
    [disc, out] = box.children;
  const P = new T3.Vector3();
  let x = 0,
    y = 0,
    size = 1,
    pop = 0,
    kind = '';

  const put = at => {
    P.set(at.x, at.y, at.z).project(cam);
    const l = P.set(at.x, at.y, at.z).distanceTo(cam.position);
    P.set(at.x, at.y, at.z).project(cam);
    x = Game.ox + ((P.x + 1) / 2) * Game.W;
    y = ((1 - P.y) / 2) * Game.H;
    // 遠くの人ほど小さく。ただし、スマホでも見える大きさは残す
    size = Math.max(0.72, Math.min(1.35, 9.5 / l)) * Math.max(0.85, Math.min(1.15, Game.H / 640));
  };

  // 決めた：うまさで色が変わる。0 = だめ、1 = 入った、2 = ぴったり
  function burst(q) {
    pop = RING.pop;
    kind = ['ng', 'ok', 'best'][q];
  }

  const set = (e, k, v) => {
    if (e.style[k] !== v) e.style[k] = v;
  };

  function drawRing(dt) {
    const m = Game.m,
      b = st.demo || flow.open || Game.film ? null : m.beat(),
      on = b && (Game.slide || b.kind === 'recv') && b.t < RING.from[b.kind] && b.t > -b.b - 0.12;
    if (pop > 0) {
      pop = Math.max(0, pop - dt);
      const u = 1 - pop / RING.pop;
      box.className = kind;
      set(box, 'opacity', String(1 - u * u));
      box.style.transform = `translate(${x}px,${y}px) scale(${size})`;
      disc.style.transform = `scale(${1 + u * 0.25})`;
      out.style.transform = `scale(${1 + u * (kind === 'best' ? 1.5 : 0.7)})`;
      return true;
    }
    if (!on) {
      set(box, 'opacity', '0');
      return false;
    }
    put(b.at);
    const s = 1 + b.t * RING.grow,
      go = b.t <= b.a && b.t >= -b.b;
    box.className = go ? 'go' : b.t < 0 ? 'late' : '';
    set(box, 'opacity', String(Math.min(1, (RING.from[b.kind] - b.t) * 6)));
    box.style.transform = `translate(${x}px,${y}px) scale(${size})`;
    disc.style.transform = '';
    out.style.transform = `scale(${Math.max(0.55, s)})`;
    return true;
  }

  // 試合の出来事から、うまさを読む
  function judged(e) {
    const m = Game.m;
    if (st.demo || Game.film) return;
    if (e.t === 'timing')
      burst(e.res !== 'good' ? 0 : !e.recv || Math.abs(m.rq.t - m.recvWin(m.user).at) < 0.04 ? 2 : 1);
    else if (e.t === 'hit' && Game.slide && e.fit !== null && e.fit !== undefined) burst(e.fit);
  }

  Object.assign(Game, { drawRing, judged });
})();
