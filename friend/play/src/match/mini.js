// ミニゲームの画面側：えらぶ画面、数と最高記録、コイン（1日にもらえる数には限りがある）、終わったときの結果。計算は mini-rush.js・mini-ground.js
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, ban, wipe } = Play; // match/play.js
  const { show, hide, banner } = Play; // screen/menu.js

  // pay = 1回つづくごとのコイン、most = 1回のゲームでもらえる上限
  const GAMES = {
    rush: {
      name: '連続レシーブ',
      note: '休みなく飛んでくる球を、円が光るたびに受けつづける',
      how: '光ったらタップ。外したら終わり',
      pay: 0.4,
      most: 30,
    },
    ground: {
      name: 'グラウンダー',
      note: '2人で低いパス。1人2回さわってつなぐ',
      how: '受ける、蹴る、の2回タップ',
      pay: 0.4,
      most: 30,
    },
  };
  const DAY = 100; // 1日にもらえるコイン

  // 記録：{ best: { rush, ground }, day: '日付', got: きょうもらったコイン }
  const KEY = takrawKey('mini');
  const today = () => new Date().toLocaleDateString('sv');
  const load = () => {
    let o = null;
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch (x) {}
    o = o && typeof o === 'object' ? o : {};
    const best = {};
    for (const k in GAMES) best[k] = Math.max(0, Math.floor(+(o.best || {})[k]) || 0);
    return { best, day: today(), got: o.day === today() ? Math.max(0, +o.got || 0) : 0 };
  };
  const save = o => {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (x) {}
  };

  // いまのミニゲーム { k, n = いまの数, best = 始めたときの最高記録, gain = もらったコイン }
  Play.G = null;
  const name = () => T(GAMES[Play.G.k].name);
  const start = k => {
    Play.D = null;
    Play.daily.fresh();
    Play.G = { k, n: 0, best: load().best[k], gain: 0 };
    flow.mode = 'mini';
    flow.later = null;
    Play.wait = 0;
    hide();
    Play.hook.mini(k);
    banner(name(), T(GAMES[k].how), 2.2);
  };

  // えらぶ画面へもどる
  const choose = () => {
    Play.D = Play.G = null;
    flow.mode = 'title';
    flow.paused = false;
    Play.wait = 0;
    ban.classList.remove('on');
    Play.hook.demo();
    show('mini');
  };
  const list = () => {
    const o = load(),
      left = Math.max(0, DAY - o.got);
    $('#games').innerHTML =
      Object.entries(GAMES)
        .map(([k, g]) =>
          takrawLocked('mini', k)
            ? `<button data-k="${k}" class="lock"><b>${T(g.name)}</b><span>${self.TakrawLang.soft(T(g.note))}</span></button>`
            : `<button data-k="${k}"><b>${T(g.name)}</b><span>${self.TakrawLang.soft(T(g.note))}</span><em>${T('最高')}<i>${o.best[k]}</i></em></button>`
        )
        .join('') +
      `<p>${left ? T('きょうは、あと{0}コインもらえます', left) : T('きょうのコインは、ぜんぶもらいました')}</p>`;
  };

  // 終わったあとの画面の中身：[見出し, その下の文]
  const over = () => {
    const { n, best } = Play.G;
    return [T('{0}回', n), n > best ? T('新記録！') : T('最高 {0}回', best)];
  };

  function event(e, m) {
    const G = Play.G;
    if (e.t === 'got') {
      G.n = e.n;
      return e.n % 10 ? null : String(e.n);
    }
    if (e.t !== 'end') return null;
    G.n = m.count;
    e.record = e.done = G.n > G.best;
    const o = load(),
      g = GAMES[G.k],
      left = Math.max(0, DAY - o.got);
    G.gain = Math.min(left, g.most, Math.floor(G.n * g.pay));
    o.best[G.k] = Math.max(o.best[G.k], G.n);
    o.got += G.gain;
    save(o);
    if (G.gain) W.gift(G.gain);
    Play.daily.count(G.k, G.n);
    flow.later = [0.75, T('{0}回', G.n), G.n > G.best ? T('新記録！') : ''];
    Play.hurry = false;
    Play.wait = 2.6;
    return T({ early: '早い！', late: 'おそい！', none: 'おそい！', floor: '落ちた！' }[e.why] || '');
  }

  // 得点板：いまの数と、最高記録
  flow.mini = () =>
    Play.G && flow.mode === 'mini'
      ? [
          [T('いま'), Play.G.n],
          [T('最高'), Math.max(Play.G.best, Play.G.n)],
        ]
      : null;

  $('#games').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !flow.ready) return;
    if (takrawLocked('mini', b.dataset.k)) Play.tease(b.dataset.k);
    else wipe(() => start(b.dataset.k));
  });
  $('#mini').addEventListener('click', () => {
    if (flow.ready) show('mini');
  });

  // 引き継ぎ（screen/move.js）：最高記録を読む、多いほうを残す
  const best = () => load().best;
  const keep = b => {
    const o = load();
    for (const k in GAMES) o.best[k] = Math.max(o.best[k], b[k] || 0);
    save(o);
  };

  Object.assign(Play, { mini: { start, choose, list, over, event, name, best, keep } });
})();
