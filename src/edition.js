// どちらの版か：体験版か、全部入りか
// 公開ページ（github.io）は、ふつうに開くと体験版。全部入りは、合言葉つきのアドレス（?all=合言葉）で開いたときだけ
// 合言葉はここには書かず、計算した印（MARK）だけを置く。このフォルダはだれでも見られるので、合言葉をファイルやコミットに書かないこと
// 合言葉を変えるときは、takrawMark('新しい合言葉') の値を MARK に入れる。前のアドレスは体験版になる
// 友達用のページ（friend/）と、公開ページ以外で開いたとき（手元、試すページ）は全部入り。?demo を付けると、どこでも体験版
// 体験版では soon: true の選手・ユニフォーム・ボールの軌跡をもらえず、前から持っていても使えず、名前に「体験版」の札が付く。コインや持ち物などの記録も別に持つ
// 古いブラウザでも動く書き方だけを使う
function takrawMark(s) {
  var a = 5381,
    b = 52711;
  for (var r = 0; r < 1000; r++)
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a = (((a ^ c) >>> 0) * 65599 + (b >>> 7) + r) % 4294967296;
      b = (((b ^ a) >>> 0) * 65537 + c) % 4294967296;
    }
  return a.toString(16) + '-' + b.toString(16);
}
var TakrawDemo = (function () {
  var MARK = 'bd035966-c9320c9b';
  if (/[?&]demo\b/.test(location.search)) return true;
  if (!/(^|\.)github\.io$/.test(location.hostname) || /\/friend\//.test(location.pathname)) return false;
  var w = /[?&]all=([a-z0-9]{1,40})(&|$)/.exec(location.search);
  return !w || takrawMark(w[1]) !== MARK;
})();
// 同じ版をもう一度開くときに、アドレスに付けるもの（引き継ぎのリンクで使う）
var takrawHere = TakrawDemo
  ? '?demo'
  : (/[?&]all=[a-z0-9]+/.exec(location.search) || [''])[0].replace('&', '?');
if (TakrawDemo) document.documentElement.className += ' demo';

// 体験版ではまだ使えないもの。画面には錠前の印を付けて残し、押すと予告の窓（screen/tease.js）を出す
// level = 難易度（1 ふつう、2 つよい）、len = 試合の長さ（2 3セット）、venue = 場所（2 屋外、3 ストリート）、mini = ミニゲーム。選手・ユニフォーム・ボールの軌跡は、それぞれの一覧の soon で決める
function takrawLocked(kind, v) {
  var L = { level: [1, 2], len: [2], venue: [2, 3], mini: ['ground'] };
  return TakrawDemo && L[kind].indexOf(v) >= 0;
}

// この端末に記録するときの名前。言葉（takraw-lang）と音（takraw-mute）だけは、どちらの版でも同じものを使う
function takrawKey(name) {
  return 'takraw-' + (TakrawDemo ? 'demo-' : '') + name;
}

// 公開ページが全部入りだったときから遊んでいる人：体験版をはじめて開くときに、それまでの記録を写す。コインは写さない（友達用のページの 5 万コインが、体験版に入らないように）
// 体験版のコインは、だれでも 0 から。公開の前からたまっていた分も、この端末で一度だけ 0 に戻す（印は takraw-demo-zero）
if (TakrawDemo)
  try {
    (function () {
      var names = ['wear', 'set', 'ctl', 'seen', 'know', 'day', 'mini'],
        wear = takrawKey('wear'),
        mark = takrawKey('zero'),
        old = [],
        first = true,
        i,
        v;
      for (i = 0; i < names.length; i++) {
        if (localStorage.getItem(takrawKey(names[i])) !== null) first = false;
        v = localStorage.getItem('takraw-' + names[i]);
        if (v !== null) old.push([names[i], v]);
      }
      if (!first && localStorage.getItem(mark) !== null) return;
      if (first) for (i = 0; i < old.length; i++) localStorage.setItem(takrawKey(old[i][0]), old[i][1]);
      v = JSON.parse(localStorage.getItem(wear));
      if (v && v.c) {
        v.c = 0;
        localStorage.setItem(wear, JSON.stringify(v));
      }
      localStorage.setItem(mark, '1');
    })();
  } catch (e) {}
