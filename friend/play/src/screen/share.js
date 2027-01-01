// 記録のシェア：ミニゲームの数や、勝った試合の点を入れた画像をつくって、送る・保存する・リンクをコピーする
(() => {
  'use strict';
  const { T } = self;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { $, box, soft, rule } = Play; // match/play.js
  const { ios, inside, framed } = Play; // screen/install.js

  // 見た人が開くページ。どちらの版から送っても、体験版へ案内する
  const HOME = 'https://sepatakurou.github.io/play/demo/';
  const W = 1080,
    H = 1350;

  // 何を自慢するか：name = 見出し、big = 大きな字、tag = 赤い札、dare = 見た人への一言、text = いっしょに送る文
  const boast = () => {
    if (Play.G) {
      const { n, best } = Play.G,
        name = Play.mini.name();
      return {
        name,
        big: T('{0}回', n),
        tag: n > best ? T('新記録！') : '',
        dare: T('きみは何回つづく？'),
        text: T('{0}で{1}回つづいた！ きみは何回つづく？', name, n),
      };
    }
    const at = rule().need > 1 ? Play.won : Play.sets.at(-1),
      name = Play.C
        ? Play.cup.boast()
        : T('{0}の相手に勝った！', T(['やさしい', 'ふつう', 'つよい'][Game.m.level]));
    return {
      name,
      big: `${at[0]} – ${at[1]}`,
      tag: '',
      dare: T('きみは勝てる？'),
      text: `${name} ${at[0]}-${at[1]} ${T('きみは勝てる？')}`,
    };
  };

  const load = u =>
    new Promise(f => {
      const i = new Image();
      i.onload = () => f(i);
      i.onerror = () => f(null);
      i.src = u;
    });

  async function draw(b) {
    const c = document.createElement('canvas'),
      x = c.getContext('2d'),
      ja = document.documentElement.lang === 'ja',
      big = s => (ja ? `400 ${s}px "Dela Gothic One", sans-serif` : `italic 800 ${s}px Kanit, sans-serif`),
      mid = s => (ja ? `800 ${s}px "M PLUS 1", sans-serif` : `700 ${s}px Kanit, sans-serif`),
      logo = T('せぱたくろう'),
      ball = getComputedStyle(document.documentElement).getPropertyValue('--ball');
    // 使う字を先に読みこむ。遅い回線では待ちすぎない
    const [icon] = await Promise.all([
      load(ball.slice(ball.indexOf('"') + 1, ball.lastIndexOf('"'))),
      Promise.race([
        Promise.all([
          document.fonts.load(big(80), b.big + b.tag + logo),
          document.fonts.load(mid(40), b.name + b.dare + T('体験版')),
          document.fonts.load('500 38px Kanit', HOME),
        ]).catch(() => {}),
        new Promise(f => setTimeout(f, 2000)),
      ]),
    ]);
    c.width = W;
    c.height = H;
    x.drawImage(Game.photo(W, H), 0, 0);
    // 長い字は、はばに入るまで小さくする
    const fit = (t, font, size, max) => {
      do x.font = font(size);
      while (x.measureText(t).width > max && (size -= 4) > 20);
      return x.measureText(t).width;
    };
    const shade = x.createLinearGradient(0, 0, 0, 260);
    shade.addColorStop(0, '#0b102cb0');
    shade.addColorStop(1, '#0b102c00');
    x.fillStyle = shade;
    x.fillRect(0, 0, W, 260);
    // 下の板：上のふちがななめで、金色の線が走る（結果の画面と同じ形）
    const edge = (y, h, fill) => {
      x.beginPath();
      x.moveTo(0, y + 58);
      x.lineTo(W, y);
      x.lineTo(W, y + h);
      x.lineTo(0, y + 58 + h);
      x.fillStyle = fill;
      x.fill();
    };
    const deep = x.createLinearGradient(0, 850, W * 0.3, H);
    deep.addColorStop(0, '#1b2468');
    deep.addColorStop(1, '#141a4a');
    edge(850, H, deep);
    edge(840, 14, '#ffc21a');

    x.textBaseline = 'alphabetic';
    x.lineJoin = 'round';
    if (icon) x.drawImage(icon, 44, 40, 92, 92);
    x.strokeStyle = '#0b102c';
    x.lineWidth = 12;
    x.fillStyle = '#fff';
    fit(logo, big, 54, 330);
    x.strokeText(logo, 152, 107);
    x.fillText(logo, 152, 107);
    // 「体験版」の札
    if (TakrawDemo) {
      x.font = ja ? '800 27px "M PLUS 1", sans-serif' : '700 29px Kanit, sans-serif';
      const demo = T('体験版'),
        dw = x.measureText(demo).width + 32;
      x.save();
      x.transform(1, 0, -0.18, 1, 162, 126);
      x.fillStyle = '#ffc21a';
      x.fillRect(0, 0, dw, 42);
      x.fillStyle = '#0b102c';
      x.fillText(demo, 16, 31);
      x.restore();
    }

    fit(b.name, mid, 56, b.tag ? 640 : W - 128);
    x.fillText(b.name, 64, 1000);
    if (b.tag) {
      x.font = big(44);
      const tw = x.measureText(b.tag).width;
      x.save();
      x.translate(W - 108 - tw, 1000);
      x.rotate(-0.05);
      x.fillStyle = '#ff4326';
      x.fillRect(0, -52, tw + 44, 74);
      x.fillStyle = '#fff';
      x.fillText(b.tag, 22, 2);
      x.restore();
    }
    x.save();
    x.translate(60, 1186);
    x.rotate(-0.045);
    fit(b.big, big, 186, W - 160);
    x.fillStyle = '#ff4326';
    x.fillText(b.big, 0, 11);
    x.fillStyle = '#ffc21a';
    x.fillText(b.big, 0, 0);
    x.restore();
    x.fillStyle = '#fff';
    fit(b.dare, mid, 48, 480);
    x.textAlign = 'right';
    x.fillText(b.dare, W - 64, 1216);
    x.textAlign = 'left';
    x.fillStyle = '#cfd5f5';
    x.font = '500 38px Kanit, sans-serif';
    x.fillText(HOME.slice(8, -1), 64, 1296);
    return new Promise(f => c.toBlob(f, 'image/jpeg', 0.9));
  }

  const page = $('#send'),
    img = page.querySelector('img'),
    word = page.querySelector('p'),
    key = k => page.querySelector(`[data-k=${k}]`);
  let file = null,
    text = '',
    link = '',
    turn = 0;

  const withPic = () => {
    try {
      return !!file && navigator.canShare({ files: [file] });
    } catch (e) {
      return false;
    }
  };
  const buttons = () => {
    key('go').hidden = !file || !navigator.share;
    key('save').hidden = !file || ios || inside || framed;
    key('copy').textContent = T('リンクをコピー');
  };
  const close = () => {
    turn++;
    page.hidden = true;
    img.onerror = null;
    img.removeAttribute('src');
    if (link) URL.revokeObjectURL(link);
    file = null;
    link = '';
  };
  async function open() {
    const me = ++turn,
      b = boast();
    page.hidden = false;
    page.classList.add('wait');
    word.textContent = T('画像を作っています…');
    text = `${b.text} #SepakTakraw\n${HOME}`;
    buttons();
    // 先に画面を出してから、重い仕事をする
    await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
    let blob = null;
    try {
      blob = await draw(b);
    } catch (e) {}
    if (me !== turn) return;
    page.classList.remove('wait');
    if (blob) {
      file = new File([blob], 'sepak-takraw.jpg', { type: 'image/jpeg' });
      link = URL.createObjectURL(blob);
      // blob: の画像を出せない画面では、データのまま出す
      img.onerror = () => {
        img.onerror = null;
        const r = new FileReader();
        r.onload = () => me === turn && (img.src = r.result);
        r.readAsDataURL(blob);
      };
      img.src = link;
      img.alt = b.text;
    }
    word.textContent = !blob
      ? T('画像を作れませんでした')
      : soft && (ios || inside || framed)
        ? T('画像を長押しすると、保存できます')
        : '';
    buttons();
  }

  // 文字をコピーする。できたら true
  const copyText = async t => {
    try {
      await navigator.clipboard.writeText(t);
      return true;
    } catch (e) {}
    const a = document.createElement('textarea');
    a.value = t;
    a.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('.pop:not([hidden])') || document.body).append(a);
    a.select();
    const ok = document.execCommand('copy');
    a.remove();
    return ok;
  };
  Object.assign(Play, { copyText, HOME });
  const copy = async () => {
    key('copy').textContent = (await copyText(HOME)) ? T('コピーしました') : HOME;
  };
  page.addEventListener('click', e => {
    const k = e.target.dataset?.k;
    if (k === 'end' || e.target === page) close();
    else if (k === 'copy') copy();
    else if (k === 'go')
      navigator.share(withPic() ? { files: [file], text } : { text }).catch(x => {
        // 自分でやめたときは、何もしない
        if (x.name === 'AbortError') return;
        key('go').hidden = true;
        word.textContent = T('ここからは送れません。画像を保存するか、リンクをコピーしてください');
      });
    else if (k === 'save') {
      const a = document.createElement('a');
      a.href = link;
      a.download = file.name;
      a.click();
    }
  });
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || page.hidden) return;
    e.stopImmediatePropagation(); // 試合の Esc（一時停止・再開）まで届かせない
    close();
  });

  // 結果の大きな字の右に出すボタン：ミニゲームのあとと、勝った試合のあと
  const btn = $('#share');
  btn.addEventListener('click', () => {
    btn.blur();
    if (flow.open) open();
  });
  Play.shareButton = mode => {
    btn.hidden = !((mode === 'over' && Play.G.n > 0) || (mode === 'result' && box.classList.contains('win')));
  };
})();
