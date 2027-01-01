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

  // 進み方（文だけ）。OFUSE のほうは日本語の画面で使う。ほかの言葉の人には、下の GUIDE で本物の画面を見せる
  const WAY = {
    ofuse: [
      '金額（100円から）とメッセージを入れる',
      '「ゲストとして送信」を押す（登録なし）',
      'カードや Apple Pay などで払う',
    ],
    kofi: ['下のボタンで Ko-fi のページをひらく', '応援の金額とメッセージを入れる', 'カードか PayPal で払う'],
  };
  // 日本語のページを読めない人のための、絵の案内：押す所を本物の画面から切り取ったもの（app/ofuse-番号.png、幅と高さ、絵の中の字）
  const GUIDE = [
    ['金額を入れる（100円から）', 460, 130, '円'],
    ['メッセージを書く', 460, 180, 'ここからメッセージを入力してください'],
    ['下へ進んで、これを押す（登録なし）', 380, 104, 'ゲストとして送信'],
    ['ニックネームを入れて、濃い色のボタンを押す', 500, 218, 'ログインせずお支払い画面へ'],
    ['カードや Apple Pay などで払う', 460, 120, '支払う'],
  ];
  // お金の目安（.rate の文）は 2026年12月末のレート：100円 ≒ 21バーツ ≒ 0.6ドル。大きく動いたら、lang/th.js と lang/en.js の数字を直す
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

  // 絵の案内は、日本語でない画面から OFUSE へ行くときだけ。how = いま見せているか。ほかのときは、はじめの窓に文で出す
  const pics = () => pick() === 'ofuse' && !ja();
  let how = false;
  function show(on) {
    how = on;
    const first = pics() && !how; // このあと絵の案内へ進む、はじめの窓
    page.classList.toggle('how', how);
    part('h3').textContent = T(how ? '送りかた' : 'ゲームを応援する');
    part('p').textContent = T(
      how
        ? 'ページは日本語です。この絵のとおりに進んでください'
        : '個人で制作している大学生です。少しでもご支援いただけると大変励みになり、作れるものの幅が広がります！'
    ).replace(/([。、])(?=.)/g, '$1\n'); // 日本語は、文の切れ目で行を変える
    part('ol').hidden = first;
    part('ol').innerHTML = first
      ? ''
      : how
        ? GUIDE.map(
            ([s, w, h, alt], i) =>
              `<li><span>${T(s)}</span><img src="app/ofuse-${i + 1}.png" width="${w}" height="${h}" alt="${alt}" lang="ja"></li>`
          ).join('')
        : WAY[pick()].map(s => `<li><span>${T(s)}</span></li>`).join('');
    part('.rate').hidden = part('.abroad').hidden = !how;
    key('go').textContent = T(!live() ? '応援ページは準備中' : first ? '応援のしかた' : '応援ページをひらく');
    key('go').disabled = !live();
    key('tell').textContent = T('友達にゲームを教える');
    key('end').textContent = T(how ? 'もどる' : 'とじる');
    key('tell').hidden = part('small').hidden = how;
    page.hidden = false;
    page.scrollTop = 0;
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
      if (flow.open) show(false);
    });
  page.addEventListener('click', e => {
    const k = e.target.closest('button')?.dataset.k;
    if (k === 'end' && how) show(false);
    else if (k === 'end' || e.target === page) close();
    else if (k === 'tell') tell();
    else if (k === 'go' && pics() && !how) show(true);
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
