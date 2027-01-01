// タイトル画面：大きなロゴと「TAP TO START」。さわると音も出せるようになり、ホームへ進む
(() => {
  'use strict';
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, wipe } = Play; // match/play.js
  const { show } = Play; // screen/menu.js

  const gate = $('#gate'); // ロゴの字は src/lang/lang.js

  let gone = false;
  flow.enter = () => {
    if (!flow.ready || gone) return;
    gone = true;
    Play.hook.enter();
    self.TakrawSound.tap('go', true);
    wipe(() => {
      document.body.classList.remove('gate');
      Play.hook.demo();
      show('title');
    });
  };
  gate.addEventListener('click', e => {
    if (!e.target.closest('.langs')) flow.enter();
  });
  addEventListener('keydown', e => {
    if (!gone && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      e.stopPropagation();
      flow.enter();
    }
  });
})();
