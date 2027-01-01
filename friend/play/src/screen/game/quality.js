// なめらかさを保つ：遅い端末では画質のほうを下げる
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { LITE, gl, sun, post } = Game; // screen/game/stage.js
  const { st, paint } = Game; // screen/game/state.js
  const { size } = Game; // screen/game/layout.js

  // スマホの画質：[画面の細かさ（端末の最高を1として）, リプレイを描き直す間隔（コマ）]。遅いときだけ下げ、余裕が続けば戻す
  const QUAL = [
    [1, 2],
    [0.82, 2],
    [0.67, 3],
    [0.55, 3],
    [0.45, 4],
  ];
  const qa = { ms: [], skip: 30, from: 0, lock: 0, good: 0, need: 14, up: 0 };
  Game.qn = 0;
  Game.fps = 0;

  // 合っていた画質を覚えておき、次に開いたときは、はじめからその画質で始める（重い端末で、毎回はじめの数秒だけカクつくのを防ぐ）
  const KEY = self.takrawKey('fine');
  const kept = () => {
    try {
      return Math.max(0, Math.min(QUAL.length - 1, +localStorage.getItem(KEY) || 0));
    } catch {
      return 0;
    }
  };

  function setQ(n) {
    Game.qn = n;
    qa.ms.length = qa.good = 0;
    qa.skip = 12;
    Game.fine = QUAL[n][0];
    size();
    try {
      localStorage.setItem(KEY, n);
    } catch {}
  }

  // up = 上げたばかりで様子見の残り回数。だめならすぐ戻し、次に試すまでの間（need）を倍にする。あきらめはしないので、一時的に重くなっただけなら元に戻る

  function adapt(ms) {
    if (ms > 250) {
      qa.skip = 20;
      qa.ms.length = 0;
      return;
    }
    if (qa.skip > 0) {
      qa.skip--;
      return;
    }
    const n = qa.ms.push(ms);
    if (n < 48 && !(qa.up === 4 && n === 16)) return;
    const s = qa.ms.slice().sort((a, b) => a - b),
      t = s[(n * 0.7) | 0],
      calm = Game.m.phase !== 'rally';
    if (qa.up && t > 19.5) {
      qa.up = 0;
      qa.need = Math.min(qa.need * 2, 220);
      setQ(Game.qn + 1);
      return;
    }
    if (n < 48) return;
    qa.ms = [];

    // 下げても速くならなかった端末（省電力で 30 コマまでなど）では、きれいなまま動かす
    if (qa.lock) {
      if (t < qa.lock * 1.3 && t > 19.5) return;
      qa.lock = 0;
    }
    if (t > 19.5) {
      qa.good = 0;
      if (!calm && t < 28) return;
      if (!qa.from) qa.from = t;
      if (Game.qn < QUAL.length - 1) {
        qa.need = 14;
        setQ(Game.qn + 1);
      } else if (t > qa.from * 0.9) {
        qa.lock = t;
        qa.from = 0;
        setQ(0);
      }
    } else {
      qa.from = 0;
      if (qa.up && !--qa.up) qa.need = 14;
      if (Game.qn > 0 && s[43] < 18 && ++qa.good > qa.need && calm) {
        setQ(Game.qn - 1);
        qa.up = 4;
      }
    }
  }

  Game.fx = post ? 2 : 0;
  Game.last = performance.now();
  let slow = 0;
  Game.lv = 0;
  let fN = 0;
  let fT = 0;
  Game.clock = 0;

  // なめらかさ優先：重い端末では画質のほうを下げる

  function pace(ms) {
    fN++;
    fT += ms;
    if (fT > 500) {
      Game.fps = Math.round((fN * 1000) / fT);
      $('#fps').textContent = Game.fps + ' fps';
      if (st.perf) paint();
      fN = fT = 0;
    }
    if (LITE) return adapt(ms);
    slow = ms > 23 && ms < 400 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && Game.lv < 4) {
      slow = 0;
      Game.lv++;
      if (Game.lv === 1 && gl.getPixelRatio() <= 1) Game.lv = 2;
      if (Game.lv === 1) gl.setPixelRatio(1);
      if (Game.lv === 2) Game.fx = Math.min(Game.fx, 1);
      if (Game.lv === 3) {
        Game.fx = 0;
        sun.shadow.mapSize.set(1024, 1024);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      if (Game.lv === 4) gl.setPixelRatio(0.75);
      size();
    }
  }

  if (LITE && kept()) setQ(kept());

  Object.assign(Game, { QUAL, qa, setQ, adapt, pace });
})();
