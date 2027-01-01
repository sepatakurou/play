// 画面の言葉：日本語・タイ語・英語。日本語の文をそのまま見出しにして、ほかの言葉を引く。{0} {1} … には数や名前が入る
// 始められないときの案内にも使うので、古いブラウザでも動く書き方だけを使う
(function () {
  var DICT = self.TakrawText,
    KEY = 'takraw-lang',
    html = document.documentElement,
    texts = [],
    attrs = [],
    // タイトル画面のロゴの2行。読み込みの途中から出しておく
    LOGO = { ja: ['せぱ', 'たくろう'], th: ['เซปัก', 'ตะกร้อ'], en: ['Sepak', 'Takraw'] },
    L = { now: 'ja', miss: {}, dict: DICT, change: null };
  function ok(l) {
    return l === 'ja' || l === 'th' || l === 'en';
  }
  // 最初の言葉：アドレスの ?lang=th → 前に選んだもの → 端末の言葉（日本語・タイ語以外は英語）
  function first() {
    var q = /[?&]lang=(ja|th|en)\b/.exec(location.search),
      i,
      a,
      s;
    if (q) return q[1];
    try {
      s = localStorage.getItem(KEY);
    } catch (e) {}
    if (ok(s)) return s;
    a =
      navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ja'];
    for (i = 0; i < a.length; i++) {
      s = String(a[i]).slice(0, 2).toLowerCase();
      if (ok(s)) return s;
    }
    return 'en';
  }
  self.T = function (k) {
    var a = arguments,
      v = k;
    if (L.now !== 'ja' && k) {
      v = DICT[L.now][k];
      if (v === undefined) {
        L.miss[k] = 1;
        v = k;
      }
    }
    if (typeof v === 'function') return v.apply(null, [].slice.call(a, 1));
    return a.length > 1
      ? v.replace(/\{(\d)\}/g, function (_, n) {
          return a[+n + 1];
        })
      : v;
  };

  // 日本語の長い文を、言葉の途中で改行させない：切ってよい所（ひらがなの次に漢字やカタカナが来る所と「を」のあと）に、見えない印を入れる。
  // 印のほかでは切らないように、CSS の word-break: keep-all といっしょに使う（style/menu.css の「日本語の改行」）
  L.soft = function (s) {
    if (L.now !== 'ja') return s;
    return s
      .replace(/([ぁ-ん、。！？」）])(?=[一-龥ァ-ヶ「（0-9A-Za-z])/g, '$1\u200b')
      .replace(/を(?=[ぁ-ん])/g, 'を\u200b')
      .replace(/([打引受飛跳][きちけびん])\u200b(?=[方継取])/g, '$1');
  };

  // もとの文書にある日本語を覚えておく。言葉を変えるときに、そこだけ書きかえる。3つ目は、長い文か
  function collect(e) {
    if (e.nodeType === 3) {
      var s = e.nodeValue.trim();
      if (/[ぁ-んァ-ヶ一-龥]/.test(s)) texts.push([e, s, /^(P|DT|DD|SMALL)$/.test(e.parentNode.tagName)]);
      return;
    }
    if (e.nodeType !== 1 || e.id === 'lang' || e.className === 'langs' || /^(SCRIPT|STYLE)$/.test(e.tagName))
      return;
    var l = e.getAttribute('aria-label');
    if (l) attrs.push([e, l]);
    for (var c = e.firstChild; c; c = c.nextSibling) collect(c);
  }
  function apply() {
    var i;
    html.lang = L.now;
    document.title = T('せぱたくろう') + (TakrawDemo ? ' ' + T('体験版') : '');
    for (i = 0; i < texts.length; i++)
      texts[i][0].nodeValue = texts[i][2] ? L.soft(T(texts[i][1])) : T(texts[i][1]);
    for (i = 0; i < attrs.length; i++) attrs[i][0].setAttribute('aria-label', T(attrs[i][1]));
    // うしろに太いふちを重ねるので、同じ字を data-t にも入れる
    var h = document.querySelectorAll('#gate h1 b');
    for (i = 0; i < h.length; i++) {
      h[i].textContent = LOGO[L.now][i];
      h[i].setAttribute('data-t', LOGO[L.now][i]);
    }
    // ホーム画面に追加したときの名前も、この言葉にする
    var m = document.getElementById('app');
    // 合言葉つきのアドレスで開いたときは外す（付けておくと、追加したアイコンから体験版が開いてしまう）
    if (m && takrawHere.indexOf('all=') > 0) m.parentNode.removeChild(m);
    else if (m) m.href = 'app/' + (TakrawDemo ? 'demo-' : '') + L.now + '.json';
    var b = document.querySelectorAll('[data-l]');
    for (i = 0; i < b.length; i++) b[i].setAttribute('aria-pressed', b[i].getAttribute('data-l') === L.now);
  }
  L.set = function (l) {
    if (!ok(l) || l === L.now) return;
    L.now = l;
    try {
      localStorage.setItem(KEY, l);
    } catch (e) {}
    if (/[?&]lang=/.test(location.search))
      try {
        // lang だけを消す（体験版の demo は残す）
        history.replaceState(
          null,
          '',
          location.pathname +
            location.search.replace(/([?&])lang=[^&]*&?/, '$1').replace(/[?&]$/, '') +
            location.hash
        );
      } catch (e) {}
    apply();
    if (L.change) L.change();
  };
  L.now = first();
  collect(document.body);
  apply();
  self.TakrawLang = L;
  document.addEventListener('click', function (e) {
    var l = e.target.getAttribute && e.target.getAttribute('data-l');
    if (l) {
      L.set(l);
      e.target.focus();
    }
  });
})();
