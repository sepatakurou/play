// 予告：「オンライン対戦」と、体験版の「大会」（モード選択）・「ダブルス」「シングルス」（VS CPU 設定）。まだ遊べないので、押すと絵とひとことだけを見せる
// 体験版で錠前の付いたもの（難易度・試合の長さ・場所・ミニゲーム。src/edition.js）も、ここで予告する
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $ } = Play; // match/play.js

  const SOON = {
    // 全部入りでは遊べる（match/few.js・screen/cup.js）
    ...(TakrawDemo && {
      double: { name: 'ダブルス', word: '2人の息を合わせて、広いコートを守りきろう' },
      single: { name: 'シングルス', word: '1人で受けて、上げて、打つ。いちばん強いのはだれだ' },
      cup: { name: '大会', word: '勝ち進んで、優勝カップをつかもう' },
    }),
    online: { name: 'オンライン対戦', word: '友達とも、世界の人とも、ネットごしに勝負' },
  };
  // もう遊べるが、体験版では使えないもの。pic = 絵（なければ、ことばだけ）
  const LOCK = {
    level1: { name: 'ふつう', word: 'もっと強い相手と、本気の勝負' },
    level2: { name: 'つよい', word: 'もっと強い相手と、本気の勝負' },
    len2: { name: '3セット', word: '2セット先に取れば勝ち。最後まで気がぬけない' },
    venue2: { name: '屋外', word: '夕ぐれの広場で、のびのびと打ち合おう', pic: 'back-out' },
    venue3: { name: 'ストリート', word: '路地裏の空き地で、仲間と気軽に', pic: 'back-street' },
    ground: { name: 'グラウンダー', word: '2人で低いパス。1人2回さわってつなぐ' },
  };
  const page = $('#tease'),
    img = page.querySelector('img');
  const close = () => (page.hidden = true);

  const tell = (o, pic, last) => {
    page.querySelector('.pic').hidden = !pic;
    page.classList.toggle('word', !pic);
    if (pic) img.src = `app/${pic}.jpg`; // 絵は、押したときに初めて読みこむ
    page.querySelector('em').hidden = !!LOCK[o.key];
    page.setAttribute('aria-label', T(o.name));
    page.querySelector('h3').textContent = T(o.name);
    page.querySelector('p').textContent = `${T(o.word)}\n${T(last)}`;
    page.hidden = false;
  };
  const open = e => {
    const b = e.target.closest('button');
    if (!b || !flow.open) return;
    b.blur();
    const k = b.dataset.k;
    if (SOON[k]) tell(SOON[k], k, 'いま準備しています。お楽しみに！'); // ほかは、もう遊べるもの
  };
  Play.tease = k => tell({ ...LOCK[k], key: k }, LOCK[k].pic, '正式リリースで使えます！');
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
