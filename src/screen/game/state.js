// いま動いている試合と、画面の状態。得点板と短い文字もここ
(() => {
  'use strict';
  const S = self.Takraw;
  const Wear = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  const $ = q => document.querySelector(q);
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;

  const st = { cam: 'back', speed: 1, level: 0, demo: true, walk: false };
  // 自分のコートのうしろから見る画角か（スティックの上 = ネットのほう）
  const behind = () => st.cam === 'back' || st.cam === 'chase';
  // みんなで使う状態。m = いまの試合、acc = まだ計算していない時間、replay = 小窓に出す一打、pend = 記録を待っている一打、
  // rt = 小窓の再生位置、hand = 手で止めている残り秒、shown = 小窓に出してからの秒、
  // W・H = 絵の大きさ、msgT = 短い文字の残り秒、cheer = 客席の盛り上がり
  Game.m = undefined;
  Game.acc = 0;
  Game.replay = null;
  Game.pend = null;
  Game.rt = 0;
  Game.hand = 0;
  Game.shown = 0;
  Game.W = 1;
  Game.H = 1;
  Game.msgT = 0;
  Game.cheer = 0;

  // 自分で走る遊び方か。練習では、サーブを受ける練習だけ
  Game.walks = drill => st.walk && (!drill || drill === 'dig');

  function fresh(human, goal = 15, drill = null, steady = 0) {
    Game.endFilm?.();
    const C = human && !drill ? Play.C : null; // 大会の試合（screen/cup.js）
    const size = human && !drill && !C ? Play.size || 3 : 3;
    Game.m = new ({ rush: S.Rush, ground: S.Ground }[drill] || (size < 3 ? S.Few : S.Match))({
      size,
      seed: (Date.now() & 0xffff) + 3,
      level: human ? (C ? C.level : st.level) : 1,
      human,
      drill,
      steady,
      walk: human && Game.walks(drill),
    });
    Game.acc = 0;
    Game.pend = null;
    Game.m.flicks = human && !!Game.slide;
    Game.m.goalPts = human ? goal : 1e9;
    if (human) Game.m.six.slice(0, 3).forEach((p, i) => (p.ab = Wear.power(i)));
    Game.foes(C); // screen/game/rivals.js
    paint();
  }

  function paint() {
    const bd = flow.board() || flow.mini();
    [0, 1].forEach(i => {
      $(`#s${i} b`).textContent = bd ? bd[i][1] : Game.m.score[i];
      $(`#s${i} span`).textContent = bd
        ? bd[i][0]
        : i && Play.C
          ? Play.C.foe.code || T(Play.C.foe.short)
          : Play.C?.home?.code || T(i ? '相手' : '自分');
      $('#s' + i).classList.toggle('sv', !bd && Game.m.server === i);
    });
    $('#score').classList.toggle('cup', !!Play.C);
    const [t, hot] = flow.label(Game.m),
      w = flow.won(),
      h = $('#title');
    h.textContent = st.perf
      ? T('毎秒{0}コマ・画質{1}/{2}', Game.fps, Game.QUAL.length - Game.qn, Game.QUAL.length)
      : t;
    h.classList.toggle('hot', hot && !st.perf);
    [0, 1].forEach(i => {
      const e = $(`#s${i} em`);
      e.hidden = !w;
      if (w) e.textContent = w[i];
    });
  }

  function say(t, d = 1.4) {
    const e = $('#msg');
    e.textContent = t;
    e.style.opacity = 1;
    Game.msgT = d;
  }

  Object.assign(Game, { st, behind, fresh, paint, say });
})();
