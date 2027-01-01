// 人数と遊んだ時間を数える（公開ページの体験版だけ）。GoatCounter という集計サービスへ、下の「出来事」の名前だけを送る
// 名前・連絡先・コインの記録・開いたアドレスは送らない（全部入りのアドレスには合言葉が付くので、location を送らないこと）。Cookie は使わない
// 送り先：登録した名前を SITE に入れる（https://名前.goatcounter.com）。空なら何も送らない
// 自分のスマホを数えないようにする：公開ページのアドレスのうしろに ?me を付けて1回開く（戻すときは ?me=0）
// ゲームの動きには関わらない。ここで失敗しても、ゲームはそのまま動く
(() => {
  'use strict';
  const SITE = 'takrawworks';
  const MIN = [1, 3, 5, 10, 20, 30, 60]; // 「〇分 遊んだ」を送る分
  const IDLE = 45; // この秒数さわらなければ、置いたままとみなして時間を止める（1分より短くして、開いただけの人を「1分 遊んだ」に入れない）

  const ME = 'takraw-me';
  const me = () => {
    try {
      const q = /[?&]me(=0)?(?=&|$)/.exec(location.search);
      if (q) q[1] ? localStorage.removeItem(ME) : localStorage.setItem(ME, '1');
      return !!localStorage.getItem(ME);
    } catch (x) {
      return false;
    }
  };
  if (me() || !SITE || !TakrawDemo || !/(^|\.)github\.io$/.test(location.hostname)) return;

  const sent = {};
  const send = (p, o) => {
    if (sent[p]) return;
    sent[p] = 1;
    const q = new URLSearchParams({ p, ...o, rnd: Math.random().toString(36).slice(2) });
    const url = `https://${SITE}.goatcounter.com/count?${q}`;
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(url)) return;
    } catch (x) {}
    new Image().src = url;
  };
  const event = p => send(p, { e: 'true' });

  // どこから来たか（instagram.com など、サイトの名前だけ）。demo/ を通ると元が消えるので、そこで取っておいた物を使う
  const from = () => {
    let r = '';
    try {
      r = sessionStorage.getItem('takraw-from') || new URL(document.referrer).hostname;
    } catch (x) {}
    return r && r !== location.hostname ? `https://${r}` : '';
  };
  // 前に別の日に遊んだ記録が、この端末にあるか（今日のお題の日付で見る）
  const again = () => {
    try {
      const d = JSON.parse(localStorage.getItem(takrawKey('day'))).day;
      return !!d && d !== new Date().toLocaleDateString('sv');
    } catch (x) {
      return false;
    }
  };
  send('/demo', { t: '開いた', r: from(), s: [screen.width, screen.height, devicePixelRatio || 1].join() });
  if (again()) event('別の日にまた来た');

  let sec = 0,
    hand = -1e9,
    was = Date.now();
  const touch = () => (hand = Date.now());
  for (const k of ['pointerdown', 'keydown']) addEventListener(k, touch, { capture: true, passive: true });

  const NAME = { play: '試合をした', drill: '練習をした', mini: 'ミニゲームをした' };
  setInterval(() => {
    const now = Date.now(),
      gap = Math.min(2, (now - was) / 1000); // ほかのアプリを見ていた間は足さない
    was = now;
    if (document.hidden) return;
    const flow = self.TakrawFlow;
    if (!flow || !flow.ready || document.body.classList.contains('gate')) return;
    event('遊びはじめた');
    if (now - hand < IDLE * 1000) sec += gap;
    for (const m of MIN) if (sec >= m * 60) event(`${m}分 遊んだ`);
    if (!flow.open && NAME[flow.mode]) event(NAME[flow.mode]);
    if (flow.open && document.querySelector('#menu').dataset.mode === 'result') event('試合を最後までした');
  }, 1000);

  // 設定の「操作方法」の下に、数えていることを出す
  addEventListener('DOMContentLoaded', () => (document.querySelector('#cnt').hidden = false));
})();
