// 試合の流れ（match/・screen/menu.js）から、画面と音へのつなぎ
(() => {
  'use strict';
  const Play = self.TakrawPlay;
  const flow = self.TakrawFlow;
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { st, fresh, paint } = Game; // screen/game/state.js
  const { tint, cast, lineup } = Game; // screen/game/dressing.js

  // ---- 試合の流れ----
  const store = {
    get() {
      try {
        return JSON.parse(localStorage.getItem('takraw-set')) || {};
      } catch (x) {
        return {};
      }
    },
    set() {
      try {
        localStorage.setItem('takraw-set', JSON.stringify({ level: st.level, len: flow.len }));
      } catch (x) {}
    },
  };
  {
    const o = store.get();
    if ([0, 1, 2].includes(o.level)) st.level = o.level;
  }
  Play.hook = {
    level: i => {
      if (i !== undefined) {
        st.level = i;
        if (Game.m && !st.demo) Game.m.level = i;
        store.set();
      }
      return st.level;
    },
    keep: () => store.set(),
    begin: g => {
      st.demo = false;
      if (!Game.snd.on && !Game.pref.off) Game.sound(true);
      fresh(true, g);
      Game.glide = 2.2;
    },
    next: s => {
      Game.m.nextSet(s);
      paint();
      Game.glide = 1.6;
    },
    demo: () => {
      Game.halt();
      st.demo = true;
      fresh(false);
    },
    back: () => (st.cam === 'back' ? '↓' : '←'),
    drill: (k, steady) => {
      st.demo = false;
      if (!Game.snd.on && !Game.pref.off) Game.sound(true);
      fresh(true, 1e9, k, steady);
      Game.glide = 1.6;
    },
    shop: lineup,
    dress: s => {
      if (!s || s === 'man') cast();
      if (!s || s === 'uni') Game.dress();
      if (!s || s === 'trail') tint();
    },
    // 選手の特徴の映像（o が無ければ、やめる）
    reel: (o, pos) => (o ? Game.play(o, pos) : Game.halt()),
    got: () => Game.snd.play('clap', 0.5),
    quiet: k => {
      Game.drop();
      $('#msg').style.opacity = 0;
      Game.snd.volume({ title: 0.4, pause: 0 }[k] ?? 1);
    },
  };
  Play.pick();
  {
    const o = store.get();
    if ([0, 1, 2].includes(o.len)) flow.len = o.len;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flow.pause();
  });
})();
