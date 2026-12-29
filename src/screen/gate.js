// タイトル画面：大きなロゴと「TAP TO START」。さわると音も出せるようになり、ホームへ進む
(() => {
  'use strict';
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, wipe } = Play; // match/play.js
  const { show } = Play; // screen/menu.js

  // ロゴの2行。うしろに太いふちを重ねるので、同じ字を data-t にも入れる
  const LOGO = { ja: ['せぱ', 'たくろう'], th: ['เซปัก', 'ตะกร้อ'], en: ['Sepak', 'Takraw'] };
  const gate = $('#gate');
  const logo = () => {
    const l = LOGO[self.TakrawLang.now];
    gate.querySelectorAll('h1 b').forEach((b, i) => (b.textContent = b.dataset.t = l[i]));
  };
  logo();

  let gone = false;
  flow.enter = () => {
    if (!flow.ready || gone) return;
    gone = true;
    Play.hook.enter();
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

  Object.assign(Play, { logo });
})();
