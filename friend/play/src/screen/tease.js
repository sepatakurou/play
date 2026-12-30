// 予告：ホームの「大会」「オンライン」。まだ遊べないので、押すと絵とひとことだけを見せる
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $ } = Play; // match/play.js

  const SOON = {
    cup: { name: '大会', word: '勝ち進んで、優勝カップをつかもう' },
    online: { name: 'オンライン', word: '友達とも、世界の人とも、ネットごしに勝負' },
  };
  const page = $('#tease'),
    img = page.querySelector('img');
  const close = () => (page.hidden = true);

  $('#soon').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !flow.open) return;
    b.blur();
    const o = SOON[b.dataset.k];
    // 絵は、押したときに初めて読みこむ
    img.src = `app/${b.dataset.k}.jpg`;
    page.setAttribute('aria-label', T(o.name));
    page.querySelector('h3').textContent = T(o.name);
    page.querySelector('p').textContent = `${T(o.word)}\n${T('いま準備しています。お楽しみに！')}`;
    page.hidden = false;
  });
  img.addEventListener('error', () => img.removeAttribute('src'));
  page.addEventListener('click', e => {
    if (e.target === page || e.target.closest('[data-k]')) close();
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || page.hidden) return;
    e.stopImmediatePropagation(); // 試合の Esc（一時停止・再開）まで届かせない
    close();
  });
})();
