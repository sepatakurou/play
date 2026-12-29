// 操作：キーボード、ゲームパッド、画面のスティックとボタン
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const flow = self.TakrawFlow;
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { LITE } = Game; // screen/game/stage.js
  const { st, say } = Game; // screen/game/state.js

  // ---- 入力 ----
  const held = new Set();
  const touch = { x: 0, y: 0 };
  const KEY = { KeyJ: 'J', KeyK: 'K', KeyL: 'L', Space: 'K' };
  const pd = {};

  // 左のボタンを押した指が、いま赤いボタンの上にあるか（速攻）
  let slid = false;

  // 赤いボタンを押した指が、右のボタンへ入ったか（フェイント）
  let toL = false;

  function axis() {
    let x = touch.x,
      y = touch.y;
    x +=
      (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) -
      (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
    y +=
      (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0) - (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0);
    let p = null;
    try {
      p = [...(navigator.getGamepads?.() || [])].find(Boolean);
    } catch (e) {}
    if (p) {
      const gx = p.axes[0] || 0,
        gy = p.axes[1] || 0;
      if (Math.hypot(gx, gy) > 0.2) {
        x += gx;
        y += gy;
      }
      Game.flickPad?.(p.axes[2] || 0, p.axes[3] || 0, performance.now());
      x += (p.buttons[15]?.pressed ? 1 : 0) - (p.buttons[14]?.pressed ? 1 : 0);
      y += (p.buttons[13]?.pressed ? 1 : 0) - (p.buttons[12]?.pressed ? 1 : 0);
      [
        ['J', 0],
        ['L', 1],
        ['K', 2],
      ].forEach(([k, i]) => {
        const d = !!p.buttons[i]?.pressed;
        if (d !== !!pd[k]) {
          pd[k] = d;
          d ? down(k) : up(k);
        }
      });
    }
    if (flow.open) x = y = 0;
    if (slid && !flow.open && !Game.m.over) Game.m.slide();
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    return st.cam === 'back' ? { x: -y, y: 0, z: x } : { x, y: 0, z: y };
  }

  function drop() {
    slid = false;
    Game.m.cancelServe();
    held.clear();
    touch.x = touch.y = 0;
    Game.clearTouch?.();
    nub.style.transform = '';
    Game.m.release();
  }

  function down(k) {
    if (flow.open) {
      flow.press();
      return;
    }
    if (Game.m.over) {
      flow.skip();
      return;
    }
    if (Game.skip() || Game.cut()) return;
    if (Game.m.phase === 'hold' && Game.m.server === 0) {
      const o = flow.only();
      if (Game.m.feed) return;
      if (o && k !== o)
        say(
          T(
            o === 'L'
              ? LITE
                ? '右のボタンで打ちます'
                : 'L で打ちます'
              : LITE
                ? '赤いボタンで打ちます'
                : 'K で打ちます'
          ),
          1
        );
      else Game.m.callServe(k);
    } else Game.m.press(k);
  }

  function up(k) {
    Game.m.release(k);
  }

  addEventListener('keydown', e => {
    if (/SELECT|INPUT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape' && !e.repeat) {
      if (flow.paused) flow.press();
      else flow.pause();
      return;
    }
    if (e.code === 'Space' && e.target.tagName === 'BUTTON') return;
    if (flow.open) {
      if (KEY[e.code] && !e.repeat) {
        e.preventDefault();
        flow.press();
      }
      return;
    }
    const mv = /^(Arrow|Key[WASD]$)/.test(e.code);
    if (mv || KEY[e.code]) e.preventDefault();
    if (e.repeat) return;
    if (mv) held.add(e.code);
    if (KEY[e.code]) down(KEY[e.code]);
  });
  addEventListener('keyup', e => {
    held.delete(e.code);
    if (KEY[e.code]) up(KEY[e.code]);
  });
  addEventListener('blur', () => {
    held.clear();
    Game.m.cancelServe();
  });
  const stick = $('#stick');
  const nub = $('#stick i');
  const mvS = e => {
    const r = stick.getBoundingClientRect();
    let x = (e.clientX - r.left - r.width / 2) / 44,
      y = (e.clientY - r.top - r.height / 2) / 44;
    const l = Math.hypot(x, y);
    if (l > 1) {
      x /= l;
      y /= l;
    }
    touch.x = x;
    touch.y = y;
    nub.style.transform = `translate(${x * 38}px,${y * 38}px)`;
  };
  stick.addEventListener('pointerdown', e => {
    try {
      stick.setPointerCapture(e.pointerId);
    } catch (x) {}
    mvS(e);
  });
  stick.addEventListener('pointermove', e => {
    if (stick.hasPointerCapture(e.pointerId)) mvS(e);
  });
  for (const t of ['pointerup', 'pointercancel'])
    stick.addEventListener(t, () => {
      touch.x = touch.y = 0;
      nub.style.transform = '';
    });
  const red = $('#btns [data-k=K]'),
    feint = $('#btns [data-k=L]');
  const onBtn = (b, e, m) => {
    const r = b.getBoundingClientRect();
    return (
      e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + 4
    );
  };
  for (const b of document.querySelectorAll('#btns button')) {
    const k = b.dataset.k;
    b.addEventListener('pointerdown', e => {
      e.preventDefault();
      try {
        b.setPointerCapture(e.pointerId);
      } catch (x) {}
      down(k);
    });
    if (k === 'J')
      b.addEventListener('pointermove', e => {
        // いちど赤いボタンへ入ったら、離すまで続く（指が少しずれても切れない）
        if (!slid && b.hasPointerCapture(e.pointerId) && Game.m.phase === 'rally' && onBtn(red, e, 10))
          slid = true;
      });
    if (k === 'K')
      b.addEventListener('pointermove', e => {
        // アタックの赤いボタンから右のボタンへすべらせると、フェイントに変わる
        const a = Game.m.arm;
        if (toL || !b.hasPointerCapture(e.pointerId) || !onBtn(feint, e, 0)) return;
        if (Game.m.phase === 'rally' && a && a.held && a.key === 'K' && Game.m.touch.n === 2) {
          toL = true;
          Game.m.press('L');
        }
      });
    for (const t of ['pointerup', 'pointercancel'])
      b.addEventListener(t, () => {
        const s = slid && k === 'J';
        if (s) slid = false;
        if (k === 'K') toL = false;
        up(s ? 'K' : k);
      });
  }
  addEventListener('contextmenu', e => e.target.closest('#pad') && e.preventDefault());

  Object.assign(Game, { axis, drop, touch });
})();
