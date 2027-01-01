// 応援の窓：ホームと設定の「応援する」から開く。外の応援ページ（OFUSE・Ko-fi）への進み方を、えらんだ言葉で見せる
// お礼にコインや選手は渡さない（渡すと「販売」になるため）。ページのアドレスが空のあいだ、公開ページでは入口を出さない
// Google Play のアプリ（TakrawNative がある）では、外の支払いへ案内できない決まりなので、いつも出さない
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $ } = Play; // match/play.js
  const { inside, framed } = Play; // screen/install.js
  const { copyText, HOME } = Play; // screen/share.js

  // 応援ページのアドレス。できたら、ここに入れる。OFUSE は、金額とメッセージを入れる画面をすぐに開く
  const SITE = { ofuse: 'https://ofuse.me/49b4333e/letter', kofi: '' };

  // 進み方。ko-fi は英語のページなので、名前だけで分かる。OFUSE は日本語のページなので、押すボタンの字をそのまま見せる
  const WAY = {
    ofuse: [
      '金額（100円から）とメッセージを入れる',
      '「ゲストとして送信」を押す（登録なし）',
      'カードや Apple Pay などで払う',
    ],
    kofi: ['下のボタンで Ko-fi のページをひらく', '応援の金額とメッセージを入れる', 'カードか PayPal で払う'],
  };
  const page = $('#cheer'),
    part = s => page.querySelector(s),
    key = k => page.querySelector(`[data-k=${k}]`);
  const pill = $('#heart'),
    row = $('#give');

  const ja = () => document.documentElement.lang === 'ja';
  // 日本語の画面では OFUSE、ほかの言葉では Ko-fi。片方しかないときは、あるほう
  const pick = () => ((ja() ? SITE.ofuse || !SITE.kofi : !SITE.kofi) ? 'ofuse' : 'kofi');
  const live = () => !!(SITE.ofuse || SITE.kofi);
  const can = !self.TakrawNative && (live() || !/(^|\.)github\.io$/.test(location.hostname));

  function open() {
    const k = pick();
    part('ol').innerHTML = WAY[k].map(s => `<li><span>${T(s)}</span></li>`).join('');
    // 海外の人が OFUSE へ行くときだけの、ことわり書き
    part('.abroad').hidden = k !== 'ofuse' || ja();
    key('go').textContent = T(live() ? '応援ページをひらく' : '応援ページは準備中');
    key('go').disabled = !live();
    key('tell').textContent = T('友達にゲームを教える');
    page.hidden = false;
  }
  const close = () => (page.hidden = true);
  async function tell() {
    const text = T('リアルなセパタクローのゲーム、やってみて！');
    if (navigator.share && !inside && !framed)
      try {
        return await navigator.share({ text, url: HOME });
      } catch (e) {
        if (e.name === 'AbortError') return; // 自分でやめた
      }
    key('tell').textContent = (await copyText(`${text} ${HOME}`)) ? T('コピーしました') : HOME;
  }

  for (const b of [pill, row.querySelector('button')])
    b.addEventListener('click', () => {
      b.blur();
      if (flow.open) open();
    });
  page.addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.k;
    if (k === 'end' || e.target === page) close();
    else if (k === 'tell') tell();
    else if (k === 'go') self.open(SITE[pick()], '_blank', 'noopener');
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || page.hidden) return;
    e.stopImmediatePropagation(); // 試合の Esc（一時停止・再開）まで届かせない
    close();
  });
  Play.cheerRow = mode => {
    pill.hidden = !can || mode !== 'title';
    row.hidden = !can || mode !== 'set';
  };
})();
