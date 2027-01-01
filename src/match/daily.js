// 毎日のお題：1日に1つ。日付で決まるので、その日はみんな同じお題になる。できたらコインをもらえる
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, wipe } = Play; // match/play.js

  const PRIZE = 50;
  // k = 数える出来事、n = いくつで達成か、top = ミニゲーム（足していかず、1回でつづいた数で決まる）
  const LIST = [
    { k: 'spike', n: 5, t: 'アタックで{0}点とる' },
    { k: 'rush', n: 10, t: '連続レシーブで{0}回つづける', top: true },
    { k: 'feint', n: 3, t: 'フェイントで{0}点とる' },
    { k: 'recv', n: 8, t: '光ったときにレシーブを{0}回' },
    { k: 'roll', n: 3, t: 'ロールで{0}点とる' },
    { k: 'win', n: 1, t: '試合に{0}回勝つ' },
    { k: 'serve', n: 2, t: 'サーブで{0}点とる' },
    { k: 'ground', n: 10, t: 'グラウンダーで{0}回つづける', top: true },
    { k: 'scis', n: 3, t: 'シザースで{0}点とる' },
    { k: 'quick', n: 2, t: '速攻で{0}点とる' },
    { k: 'touch', n: 2, t: 'ブロックで{0}回とめる' },
  ];
  const ROLL = ['roll', 'slide'],
    SCIS = ['fall', 'scis'];

  // 記録：{ day: '日付', n: いまの数, ok: もらったか }
  const KEY = takrawKey('day');
  const today = () => new Date().toLocaleDateString('sv');
  const quest = () => {
    const q = LIST[Math.floor(Date.parse(today()) / 864e5) % LIST.length];
    return takrawLocked('mini', q.k) ? LIST[1] : q; // 体験版でできないミニゲームの日は、連続レシーブにする
  };
  const load = () => {
    let o = null;
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch (x) {}
    return o && o.day === today()
      ? { day: o.day, n: +o.n || 0, ok: !!o.ok }
      : { day: today(), n: 0, ok: false };
  };

  // この試合（ミニゲーム）で進んだか。進んだときだけ、結果の画面にも出す
  let moved = false;
  const count = (k, n = 1) => {
    const q = quest(),
      o = load();
    if (k !== q.k || o.ok) return;
    const now = Math.min(q.n, q.top ? Math.max(o.n, n) : o.n + n);
    if (now === o.n) return;
    moved = true;
    o.n = now;
    o.ok = now >= q.n;
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (x) {}
    if (o.ok) W.gift(PRIZE);
  };
  // 自分が決めた1点。k = 決め方（sets.js の集計と同じ）、own = 最後にさわった一打
  const point = (k, own) => {
    count(k);
    if (own.quick) count('quick');
    if (ROLL.includes(own.type)) count('roll');
    if (SCIS.includes(own.type)) count('scis');
  };

  // ホームと結果に出す1行
  const card = $('#day');
  const paint = mode => {
    const home = mode === 'title',
      q = quest(),
      o = load();
    card.hidden = !(home || (moved && (mode === 'result' || mode === 'over')));
    if (card.hidden) return;
    card.disabled = !home || o.ok;
    card.classList.toggle('ok', o.ok);
    card.innerHTML =
      `<span>${T(home ? '今日のお題' : 'お題')}</span><b>${T(q.t, q.n)}</b>` +
      `<i style="--v:${o.n / q.n}">${o.ok ? T('達成！') : `${o.n}/${q.n}`}</i>` +
      `<em>${Play.coin((o.ok ? '+' : '') + PRIZE)}</em>`;
  };
  // ホームで押すと、そのお題ができる遊びを始める
  card.addEventListener('click', () => {
    if (!flow.ready) return;
    const q = quest();
    q.top ? wipe(() => Play.mini.start(q.k)) : Play.show('cpu');
  });

  Object.assign(Play, { daily: { count, point, paint, fresh: () => (moved = false) } });
})();
