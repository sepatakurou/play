// 引き継ぎの画面：設定の1行と、コードを出す・入れる窓。リンク（#move=コード）で開いたときは、入れる窓から始める
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, show } = Play; // match/play.js、screen/menu.js
  const { framed } = Play; // screen/install.js
  const { copyText } = Play; // screen/share.js
  const { write, read, clean, LONG } = W.code; // shop/code.js

  const page = $('#code'),
    input = page.querySelector('input'),
    part = s => page.querySelector(s),
    key = k => page.querySelector(`[data-k=${k}]`);
  const row = $('#move');
  const cut = s => s.match(/.{1,4}/g).join('-');
  let code = '',
    got = null;

  const mine = () => ({ ...W.copy(), best: Play.mini.best() });
  const have = (o, slot) => W.LIST[slot].filter(i => o.own.includes(i.id)).length;
  const lines = o => [
    [T('コイン'), o.c],
    [T('もらった選手'), have(o, 'man')],
    [T('もらった着せ替え'), have(o, 'uni') + have(o, 'trail')],
    [T('連続レシーブ'), o.best.rush],
    [T('グラウンダー'), o.best.ground],
  ];
  const cell = v => `<td>${typeof v === 'number' ? v.toLocaleString('en') : '–'}</td>`;

  // give = コードを出す、take = コードを入れる、done = 引き継いだあと
  function open(k, text = '') {
    page.dataset.mode = k;
    page.hidden = false;
    part('h3').textContent = T(
      { give: '引き継ぎコード', take: 'コードを入れる', done: '引き継ぎました！' }[k]
    );
    if (k === 'give') {
      const o = mine();
      code = write(o);
      part('output').innerHTML = code
        .match(/.{4}/g)
        .map(s => `<b>${s}</b>`)
        .join('');
      part('p').textContent = self.TakrawLang.soft(
        T('新しいスマホやブラウザの「設定 → コードを入れる」に入れてください。リンクなら、開くだけで入ります')
      );
      part('table').innerHTML = lines(o)
        .map(([n, v]) => `<tr><th>${n}</th>${cell(v)}</tr>`)
        .join('');
      key('copy').textContent = T('コードをコピー');
      key('link').textContent = T('リンクをコピー');
      key('link').hidden = framed;
    } else if (k === 'take') {
      input.value = text;
      type();
      if (!text) input.focus();
    } else {
      part('p').textContent = '';
      part('table').innerHTML = lines(mine())
        .map(([n, v]) => `<tr><th>${n}</th>${cell(v)}</tr>`)
        .join('');
    }
  }
  // 打つたびに確かめる。正しいコードなら、いまの記録とならべて見せる
  function type() {
    const t = clean(input.value);
    got = read(t);
    input.classList.toggle('bad', !got && t.length >= LONG);
    key('take').disabled = !got;
    part('p').textContent = self.TakrawLang.soft(
      got
        ? T('いまのコインと持ち物は消えて、コードの中身に入れかわります。最高記録は、多いほうが残ります')
        : t.length >= LONG
          ? T('コードがちがいます。もう一度たしかめてください')
          : T('24文字のコードか、リンクを貼ってください')
    );
    const now = got && lines(mine());
    part('table').innerHTML = got
      ? `<tr><th></th><td>${T('いま')}</td><td>${T('コード')}</td></tr>` +
        lines(got)
          .map(([n, v], i) => `<tr><th>${n}</th>${cell(now[i][1])}${cell(v)}</tr>`)
          .join('')
      : '';
  }
  const close = () => {
    page.hidden = true;
    input.blur();
  };
  function take() {
    if (!got) return;
    W.swap(got);
    Play.mini.keep(got.best);
    got = null;
    // 3人とユニフォームを着がえて、画面の数字も新しくする
    for (const s of ['man', 'uni', 'trail']) Play.hook.dress(s);
    if (flow.open) show($('#menu').dataset.mode);
    open('done');
  }

  input.addEventListener('input', type);
  page.addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    const k = b.dataset.k;
    if (k === 'end') close();
    else if (k === 'take') take();
    else if (k === 'copy') b.textContent = (await copyText(cut(code))) ? T('コピーしました') : cut(code);
    else if (k === 'link') {
      const u = `${location.origin}${location.pathname}${takrawHere}#move=${code}`;
      b.textContent = (await copyText(u)) ? T('コピーしました') : u;
    }
  });
  page.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter' && e.target === input) take();
  });
  row.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    b.blur();
    open(b.dataset.k);
  });
  Play.moveRow = on => (row.hidden = !on);

  // リンクで開いたとき：準備ができたら、コードの入った窓を出す
  const link = () => {
    const m = /[#&]move=([^&]+)/.exec(location.hash);
    if (!m) return;
    try {
      history.replaceState(null, '', location.pathname + location.search);
    } catch (e) {}
    const wait = setInterval(() => {
      if (!flow.ready || flow.mode === 'play') return;
      clearInterval(wait);
      const t = clean(m[1]);
      open('take', t ? cut(t) : '');
    }, 200);
  };
  addEventListener('hashchange', link);
  link();
})();
