// 画面のすみのボタン：カメラの切りかえ、速さ
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { LITE } = Game; // screen/game/stage.js
  const { st, paint } = Game; // screen/game/state.js

  const KEY = self.takrawKey('cam'); // えらんだ画角を、次に開いたときも使う
  Game.camInit = false;
  let told = 0;
  const setCam = v => {
    for (const b of document.querySelectorAll('#cam button'))
      b.setAttribute('aria-pressed', b.dataset.v === v);
    st.cam = v;
    Game.camInit = false;
    flow.tip?.();
  };
  $('#cam').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) {
      const one =
          b.getAttribute('aria-pressed') === 'true' &&
          !b.parentNode.querySelector('[aria-pressed=false]').offsetWidth,
        n = b.nextElementSibling || b.parentNode.firstElementChild;
      setCam((one ? n : b).dataset.v);
      try {
        localStorage.setItem(KEY, st.cam);
      } catch {}
      // スマホでは、名前を少しのあいだだけ出す
      const box = e.currentTarget;
      box.classList.add('tell');
      clearTimeout(told);
      told = setTimeout(() => box.classList.remove('tell'), 1500);
      b.blur();
    }
  });

  try {
    const v = localStorage.getItem(KEY);
    if (document.querySelector(`#cam [data-v="${v}"]`)) setCam(v);
  } catch {}

  // 得点板をタップすると、なめらかさの数字が出る
  if (LITE)
    $('#score').addEventListener('click', () => {
      st.perf = !st.perf;
      paint();
    });
  $('#speed').addEventListener('change', e => {
    st.speed = +e.target.value;
    e.target.blur();
  });

  Object.assign(Game, { setCam });
})();
