// 始まり：開始画面の用意と、読み込みの完了
(() => {
  'use strict';
  const flow = self.TakrawFlow;
  const { HZ } = self.Takraw;
  const S = self.Takraw;
  const Wear = self.TakrawWear;
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { LITE, scrub, gl, scene, sun, fill, hall, men, lives, softs, cam } = Game; // screen/game/stage.js
  const { st, fresh, paint } = Game; // screen/game/state.js
  const { tint, cast } = Game; // screen/game/dressing.js
  const { snd, sound } = Game; // screen/game/sound-switch.js
  const { setCam } = Game; // screen/game/buttons.js
  const { PRE, postOf, capture, naming, drawChart } = Game; // screen/game/replay-data.js
  const { camera } = Game; // screen/game/camera.js
  const { qa, setQ, adapt, pace } = Game; // screen/game/quality.js
  const { advance, tick } = Game; // screen/game/loop.js
  const { draw } = Game; // screen/game/draw.js

  // 計測のとき（?lab）は、開いた時点でラリーの途中と計測例が見えるよう、デモを先に進めておく。
  // ふだんは進めない（40秒ぶんの計算で、スマホでは始まるまでが1〜2秒おそくなる）
  fresh(false);
  for (let i = 0; Game.lab && i < 24 * HZ && !(Game.replay && S.SPK[Game.replay.ev.type]); i++) {
    Game.m.step();
    for (const e of Game.m.events.splice(0)) if (e.t === 'hit' && S.SPK[e.type] && !Game.pend) Game.pend = e;
    if (Game.pend && Game.m.k >= Game.pend.k + postOf(Game.pend)) {
      capture(Game.pend);
      Game.pend = null;
    }
  }
  for (
    let i = 0;
    Game.lab && i < 16 * HZ && !(Game.m.phase === 'rally' && Game.m.touch.n === 1 && Game.m.t > 0.2);
    i++
  ) {
    Game.m.step();
    Game.m.events.length = 0;
  }
  paint();
  self.claude?.hot?.snapshot?.(() => ({ cam: st.cam }));
  const keep = self.claude?.hot?.data;
  if (keep?.cam) setCam(keep.cam);
  self.__proto = {
    flow,
    camstep: camera,
    snd,
    sound,
    pace,
    look: {
      get lv() {
        return Game.lv;
      },
      get fx() {
        return Game.fx;
      },
      set fx(v) {
        Game.fx = v;
      },
      sun,
      fill,
      scene,
      gl,
      hall,
    },
    lives,
    softs,
    adapt,
    setQ,
    get q() {
      return Game.qn;
    },
    qa,
    st,
    capture,
    men,
    onHit: null,
    get m() {
      return Game.m;
    },
    fresh,
    setCam,
    advance,
    draw,
    cam,
    scrubTo: f => {
      Game.hand = 1e9;
      Game.rt = Game.replay.pre + f;
      scrub.value = (Game.rt / (Game.replay.N - 1)) * 1000;
    },
    setRt: v => {
      Game.hand = 1e9;
      Game.rt = v;
    },
    PRE,
  };
  let up = false; // 始められるようになったか
  const dress = () => {
    Game.casual = false; // 普段着（screen/game/street-wear.js）は、このあと place が着せ直す
    const k = self.Human.KITS[0],
      im = Wear.sheet(k),
      ink = Wear.num();
    men.forEach((f, i) => (i < 3 ? f.paint(im, ink) : f.paint()));
    if (up) Game.refShirt();
    Game.hang();
  };
  tint();
  cast();
  document.fonts?.ready
    .then(() => self.Human.ready)
    .then(dress)
    .catch(() => {});

  // 言葉を変えたら、いま出ている文字を全部書き直す
  self.TakrawLang.change = () => {
    flow.relang();
    paint();
    sound(snd.on);
    naming();
    if (Game.replay) drawChart();
  };
  // 始められるようになってからでよいもの：審判の服、ロッカールームの絵の具、客席の声のファイル（index.html の type="late"）、音づくり
  const later = () => {
    up = true;
    Game.refShirt();
    if (LITE) gl.compile(Game.locker.group, cam, scene);
    for (const o of document.querySelectorAll('script[type="late"]')) {
      if (TakrawDemo && o.dataset.full !== undefined) continue;
      const s = document.createElement('script');
      s.src = o.src;
      s.async = false; // 書いた順に読む（street-data.js は、crowd-data.js の表に足すので）
      s.onload = () => snd.crowd();
      document.body.append(s);
    }
    sounds();
  };
  const sounds = () => snd.prepare(6) || setTimeout(sounds, 24); // 少しずつ作る。ボタンの音が先

  self.Human.ready
    .then(() => {
      dress();
      $('#load').remove();
      flow.boot();
      Game.last = performance.now();
      requestAnimationFrame(tick);
      setTimeout(later, 100);
    })
    .catch(() => cannotStart('選手の絵を読み込めませんでした。ページを開き直してください。'));

  Object.assign(Game, { dress });
})();
