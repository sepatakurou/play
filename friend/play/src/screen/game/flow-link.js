// 試合の流れ（match/・screen/menu.js）から、画面と音へのつなぎ
(() => {
  'use strict';
  const Play = self.TakrawPlay;
  const flow = self.TakrawFlow;
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  const Sound = self.TakrawSound;
  if (!Game.gl) return;
  const { st, fresh, paint } = Game; // screen/game/state.js
  const { tint, cast, lineup } = Game; // screen/game/dressing.js

  // 会場の呼び名：体育館・スタジアム・屋外・ストリート（設定のボタンの順）
  const VENUES = ['hall', 'stadium', 'out', 'street'];

  // ---- 試合の流れ----
  const store = {
    get() {
      try {
        return JSON.parse(localStorage.getItem(takrawKey('set'))) || {};
      } catch (x) {
        return {};
      }
    },
    set() {
      try {
        localStorage.setItem(
          takrawKey('set'),
          JSON.stringify({
            level: st.level,
            len: flow.len,
            size: Play.size,
            venue: Game.venue,
            walk: st.walk,
            music: !Sound.noMusic,
          })
        );
      } catch (x) {}
    },
  };
  {
    const o = store.get();
    // 体験版で使えなくなったものを前にえらんでいた人は、はじめの設定（やさしい・体育館）にもどる
    if ([0, 1, 2].includes(o.level) && !takrawLocked('level', o.level)) st.level = o.level;
    if (VENUES.includes(o.venue) && !takrawLocked('venue', VENUES.indexOf(o.venue))) Game.venue = o.venue;
    st.walk = !!o.walk;
    Sound.noMusic = o.music === false;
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
    // 会場：VENUES の番号
    venue: i => {
      if (i !== undefined) {
        Game.venue = VENUES[i];
        store.set();
      }
      return VENUES.indexOf(Game.venue);
    },
    // 動き：0 = おまかせ、1 = 自分で走り、打ち方もえらぶ（match/walk.js）
    walk: i => {
      if (i !== undefined) {
        st.walk = !!i;
        if (Game.m && Game.m.human) Game.m.walk = Game.walks(Game.m.drill);
        store.set();
      }
      return st.walk ? 1 : 0;
    },
    // 音楽：0 = あり、1 = なし
    music: i => {
      if (i !== undefined) {
        Sound.noMusic = !!i;
        Sound.music();
        store.set();
      }
      return Sound.noMusic ? 1 : 0;
    },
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
    // タイトル画面では、うしろで試合を流す。ホームでは、自分のチームの3人がロッカールームに並ぶ
    demo: () => {
      Game.halt();
      st.demo = true;
      flow.paused = !Game.gate;
      Game.gate ? fresh(false) : lineup();
    },
    enter: () => {
      if (!Game.snd.on && !Game.pref.off) Game.sound(true);
      Game.gate = false;
    },
    // 操作：true = スライド（PC ではマウス）、false = ボタン（キー）
    ctl: v => {
      if (v !== undefined) Game.setSlide(v, true);
      return Game.slide;
    },
    back: () => (Game.behind() ? '↓' : '←'),
    drill: (k, steady) => {
      st.demo = false;
      if (!Game.snd.on && !Game.pref.off) Game.sound(true);
      fresh(true, 1e9, k, steady);
      Game.glide = 1.6;
    },
    // ミニゲーム（match/mini.js）
    mini: k => {
      st.demo = false;
      if (!Game.snd.on && !Game.pref.off) Game.sound(true);
      fresh(true, 1e9, k);
      Game.replay = null;
      Game.camInit = false;
    },
    shop: lineup,
    dress: s => {
      if (!s || s === 'man') cast();
      if (!s || s === 'uni') {
        Game.dress();
        Game.hang();
      }
      if (!s || s === 'trail') tint();
    },
    // 選手の特徴の映像（o が無ければ、やめる）
    reel: (o, pos) => (o ? Game.play(o, pos) : Game.halt()),
    got: () => Game.snd.play('clap', 0.5),
    quiet: k => {
      Game.drop();
      $('#msg').style.opacity = 0;
      Game.snd.volume({ title: 0.4, pause: 0 }[k] ?? 1);
      // 曲は、試合のないときだけ。試合中は、客席の声と打球の音をきかせる
      Sound.music({ title: 1, result: 0.6, done: 0.6, over: 0.6 }[k] || 0);
    },
  };
  Play.pick();
  {
    const o = store.get();
    if ([0, 1, 2].includes(o.len) && !takrawLocked('len', o.len)) flow.len = o.len;
    if ([1, 2].includes(o.size) && !TakrawDemo) Play.size = o.size;
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flow.pause();
  });
})();
