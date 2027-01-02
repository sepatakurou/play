// 最初の言葉を決める：アドレスの ?lang=th → 前に選んだもの → 端末の言葉（日本語・タイ語以外は英語）
// index.html の head で、画面より先に読む。古いブラウザでも動く書き方だけを使う
function takrawFirst() {
  var q = /[?&]lang=(ja|th|en)\b/.exec(location.search),
    ok = /^(ja|th|en)$/,
    i,
    a,
    s;
  if (q) return q[1];
  try {
    s = localStorage.getItem('takraw-lang');
  } catch (e) {}
  if (ok.test(s)) return s;
  a = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'ja'];
  for (i = 0; i < a.length; i++) {
    s = String(a[i]).slice(0, 2).toLowerCase();
    if (ok.test(s)) return s;
  }
  return 'en';
}
// 日本語でないときは、文を訳す（src/lang/lang.js）まで画面を出さない。もとの日本語がちらっと見えるのと、日本語の字のファイル（大きい）を読むのをふせぐ
if (takrawFirst() !== 'ja') document.documentElement.className += ' wait';
