// 選手と着せ替えをえらぶ画面
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { $, box, go, text } = Play; // match/play.js
  const { show } = Play; // screen/menu.js

  // 着せ替え：品物を押すとその場で着てみる。持っている物はそのまま使い、まだの物は大きいボタンでコインと交換する
  const coin = n => `<i class="co"></i>${n}`;
  const deal = () => {
    const o = W.now(Play.slot),
      own = W.owns(o),
      soon = !own && !W.sells(o);
    box.classList.toggle('soon', soon);
    go.disabled = own || soon || W.coins < o.price;
    go.innerHTML = own
      ? T('使っています')
      : soon
        ? T('正式リリースで使えます！').replace('使え', '<wbr>使え')
        : W.coins < o.price
          ? T('あと{0}コイン', o.price - W.coins)
          : T('{0}コインでもらう', o.price);
  };
  const SPOT = ['サーバー', 'トサー', 'アタッカー'];
  // 棚に並べる物。いま使える物が前、体験版ではまだ使えない物がその後ろ。選手は、そのポジションの選手だけ。もう持っているほかの選手はさらに後ろに並べ、今までどおり、どのポジションでも使える
  const JOB = 'STA';
  const stock = () => {
    const l = W.LIST[Play.slot].filter(o => !o.cup); // 大会だけのユニフォーム（shop/uniforms-cup.js）は出さない
    const mine = o => Play.slot !== 'man' || !o.job || o.job === JOB[W.pos];
    const sale = o => mine(o) && (W.owns(o) || W.sells(o));
    return [
      ...l.filter(sale),
      ...l.filter(o => mine(o) && !sale(o)),
      ...l.filter(o => !mine(o) && W.owns(o)),
    ];
  };
  const ABLE = ['アタック', 'サーブ', 'レシーブ', 'スピード', 'ブロック'];

  function shelf() {
    document
      .querySelectorAll('#slot button')
      .forEach(b => b.setAttribute('aria-pressed', b.dataset.s === Play.slot));
    const now = W.now(Play.slot).id,
      box = $('#wear'),
      key = Play.slot + W.pos + T('せぱたくろう'),
      man = Play.slot === 'man';
    $('#spot').hidden = $('#card').hidden = $('#reel').hidden = !man;
    box.dataset.slot = Play.slot;
    if (!$('#reel').classList.contains('on')) $('#reel').textContent = T('技を見る');
    {
      const how = T(
        '勝つと 5点で{0}・1セットで{1}・3セットで{2}コイン\n負けても半分もらえます',
        ...W.PAY.map(p => p[0])
      );
      text('#note', man ? how.split('\n')[0] : how);
    }
    if (man) {
      document
        .querySelectorAll('#spot button')
        .forEach((b, i) => b.setAttribute('aria-pressed', i === W.pos));
      const o = W.now('man');
      $('#card').innerHTML =
        `<p><b>${T(o.name)}</b><span>${T(o.type)}</span></p>` +
        ABLE.map(
          (n, i) => `<div><span>${T(n)}</span><i style="--v:${o.ab[i]}"></i><b>${o.ab[i]}</b></div>`
        ).join('');
    }
    if (box.dataset.key !== key) {
      box.scrollLeft = 0;
      box.dataset.key = key;
      box.replaceChildren(
        ...stock().map(o => {
          const b = document.createElement('button');
          b.dataset.id = o.id;
          if (man && o.job && o.job !== JOB[W.pos]) b.className = 'away';
          b.append(W.thumb(Play.slot, o));
          b.insertAdjacentHTML('beforeend', `<b>${T(o.name)}</b><span></span>`);
          return b;
        })
      );
    }
    for (const b of box.children) {
      const o = W.get(Play.slot, b.dataset.id),
        own = W.owns(o);
      b.setAttribute('aria-pressed', o.id === now);
      b.lastChild.innerHTML = own
        ? W.worn(Play.slot) === o.id
          ? T('使用中')
          : man && o.price && W.where(o.id) >= 0
            ? T(SPOT[W.where(o.id)])
            : T('入手ずみ')
        : W.sells(o)
          ? coin(o.price)
          : T('もうすぐ');
      b.classList.toggle('own', own);
    }
    // 選んだ選手が横にかくれないように
    if (box.dataset.at !== key + now) {
      box.dataset.at = key + now;
      const b = box.querySelector('[aria-pressed=true]');
      if (b && box.scrollWidth > box.clientWidth + 8)
        box.scrollLeft = b.offsetLeft - box.offsetLeft - (box.clientWidth - b.offsetWidth) / 2;
    }
    deal();
    Play.bag(); // 買ったら、右上のコインもすぐ減らす
  }

  flow.shop = () => (flow.open && box.dataset.mode === 'shop' ? Play.slot : '');
  const wear = () => {
    Play.D = null;
    flow.mode = 'title';
    flow.paused = true;
    Play.hook.shop();
    show('shop');
  };
  $('#dress').addEventListener('click', () => {
    if (flow.ready) wear();
  });
  $('#slot').addEventListener('click', e => {
    const s = e.target.dataset?.s;
    if (s && s !== Play.slot) {
      Play.slot = s;
      shelf();
      box.scrollTop = 0;
    }
  });
  $('#spot').addEventListener('click', e => {
    const i = [...e.currentTarget.children].indexOf(e.target.closest('button'));
    if (i >= 0 && i !== W.pos) {
      Play.hook.reel();
      W.pos = i;
      Play.hook.dress('man');
      shelf();
    }
  });
  $('#wear').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    W.try(Play.slot, b.dataset.id);
    Play.hook.dress(Play.slot);
    shelf();
    reel();
  });
  // 選手を押すと、その人の技の映像が流れる
  const reel = () => {
    if (Play.slot === 'man') Play.hook.reel(W.now('man'), W.pos);
  };
  // 流れているあいだは、ボタンか映像をさわると終わる
  const playing = () => $('#reel').classList.contains('on');
  $('#reel').addEventListener('click', e => {
    e.currentTarget.blur();
    playing() ? Play.hook.reel() : reel();
  });
  box.addEventListener('click', e => {
    if (e.target === box && playing()) Play.hook.reel();
  });

  Object.assign(Play, { coin, shelf });
})();
