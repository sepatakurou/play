// 予告：「ダブルス」「シングルス」（VS CPU 設定）、「オンライン対戦」と、体験版の「大会」（モード選択）。まだ遊べないので、押すと絵とひとことだけを見せる
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $ } = Play; // match/play.js

  const SOON = {
    double: { name: 'ダブルス', word: '2人の息を合わせて、広いコートを守りきろう' },
    single: { name: 'シングルス', word: '1人で受けて、上げて、打つ。いちばん強いのはだれだ' },
    // 全部入りでは遊べる（screen/cup.js）
    ...(TakrawDemo && { cup: { name: '大会', word: '勝ち進んで、優勝カップをつかもう' } }),
    online: { name: 'オンライン対戦', word: '友達とも、世界の人とも、ネットごしに勝負' },
  };
  const page = $('#tease'),
    img = page.querySelector('img');
  const close = () => (page.hidden = true);

  const open = e => {
    const b = e.target.closest('button');
    if (!b || !flow.open) return;
    b.blur();
    const o = SOON[b.dataset.k];
    if (!o) return; // もう遊べるもの
    // 絵は、押したときに初めて読みこむ
    img.src = `app/${b.dataset.k}.jpg`;
    page.setAttribute('aria-label', T(o.name));
    page.querySelector('h3').textContent = T(o.name);
    page.querySelector('p').textContent = `${T(o.word)}\n${T('いま準備しています。お楽しみに！')}`;
    page.hidden = false;
  };
  for (const q of ['#kind', '#modes']) $(q).addEventListener('click', open);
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
