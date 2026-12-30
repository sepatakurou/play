// Android のアプリの中だけで使う：ゲーム本体（src/）を変えずに、ブラウザにあってアプリにないものを足す
// index.html の Google Fonts の行の代わりに読みこまれる（android/app/build.gradle の copyGame）。TakrawNative は MainActivity.java の Bridge
(function () {
  'use strict';
  const N = self.TakrawNative;
  if (!N) return;
  const say = o => N.say(o[document.documentElement.lang] || o.en);

  // もうアプリなので、「ホーム画面に追加」の行（screen/install.js）は出さない
  Object.defineProperty(navigator, 'standalone', { value: true, configurable: true });

  // 画像を、アプリの側へ渡せる文字（base64）にする
  const pack = b =>
    new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1));
      r.onerror = () => no(r.error);
      r.readAsDataURL(b);
    });

  // 送る（screen/share.js）：いつもの共有の窓を開く
  navigator.canShare = d => !d.files || (d.files.length === 1 && d.files[0].type === 'image/jpeg');
  navigator.share = async d => {
    if (!N.share([d.text, d.url].filter(Boolean).join('\n'), d.files ? await pack(d.files[0]) : ''))
      throw new Error('share');
  };

  // 画像を保存：ブラウザのダウンロードの代わりに、写真のフォルダへ入れる。古い Android では共有の窓を開く
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !this.href.startsWith('blob:')) return click.call(this);
    fetch(this.href)
      .then(r => r.blob())
      .then(pack)
      .then(jpg => {
        if (N.save(jpg)) say({ ja: '写真に保存しました', th: 'บันทึกรูปแล้ว', en: 'Saved to your photos' });
        else N.share('', jpg);
      });
  };

  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: async t => N.copy(String(t)) },
    configurable: true,
  });

  // 引き継ぎの「リンクをコピー」は、アプリの中のアドレスになって使えないので出さない（コードのコピーは使える）
  const css = document.createElement('style');
  css.textContent = '#code [data-k="link"]{display:none}';
  document.head.append(css);

  const esc = e => e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  self.TakrawApp = {
    // もどるボタン。ゲームの中で1つもどれたら true、もどる先がなければ false（アプリがうしろに下がる）
    back() {
      const flow = self.TakrawFlow,
        pop = document.querySelector('.pop:not([hidden])');
      if (!flow || !flow.ready || document.body.classList.contains('gate')) return false;
      if (pop) return (esc(pop), true);
      if (!flow.open) return (esc(document.body), true); // 試合中：一時停止
      const mode = document.querySelector('#menu').dataset.mode;
      if (mode === 'title') return false;
      if (mode === 'break') return true; // セットの合間：まちがって試合をやめないように、何もしない
      if (mode === 'first') self.TakrawPlay.show('cpu');
      else if (mode === 'pause') esc(document.body);
      else document.querySelector('#alt').click();
      return true;
    },
  };
})();
