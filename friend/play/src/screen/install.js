// ホーム画面に追加：設定の中の1行。追加できる端末ではボタンを、できない端末ではやり方を出す。もう追加して開いているときは出さない
(() => {
  'use strict';
  const { T } = self;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, soft } = Play; // match/play.js

  const row = $('#add'),
    btn = row.querySelector('button'),
    word = row.querySelector('p');
  let ask = null; // Android の Chrome などが渡してくれる、追加の窓

  const mine = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
    framed = self !== top;
  const ua = navigator.userAgent,
    ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
    // SNS のアプリの中で開いた画面からは、追加できない
    inside = /Instagram|FBAN|FBAV|Line\/|musical_ly|TikTok|BytedanceWebview|; wv\)/i.test(ua);

  // いま出す文。追加の話がいらない端末では空
  const how = () =>
    mine || framed
      ? ''
      : ask
        ? 'アイコンから、すぐに大きな画面で遊べます'
        : !soft
          ? ''
          : inside
            ? 'Safari か Chrome で開くと、追加できます'
            : ios
              ? 'Safari の共有ボタンから「ホーム画面に追加」をえらぶ。コインと選手は、引き継ぎコードで移せます'
              : 'ブラウザのメニューから「ホーム画面に追加」をえらぶ';

  Play.addRow = on => {
    const t = how();
    row.hidden = !on || !t;
    btn.parentNode.hidden = !ask;
    word.textContent = self.TakrawLang.soft(T(t));
  };
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    ask = e;
    if (!row.hidden || $('#menu').dataset.mode === 'set') Play.addRow(true);
  });
  addEventListener('appinstalled', () => {
    ask = null;
    row.hidden = true;
  });
  // inside = SNS のアプリの中の画面か。送る画面（share.js）でも使う
  Object.assign(Play, { ios, inside, framed });
  btn.addEventListener('click', () => {
    if (!ask) return;
    ask.prompt();
    ask = null;
    row.hidden = true;
  });
})();
