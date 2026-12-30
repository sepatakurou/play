// どちらの版か：全部入り（ふつうに開いたとき）か、体験版（アドレスに ?demo が付いているとき。demo/index.html から来る）か
// 体験版では、soon: true の選手とユニフォームが使えず、名前に「体験版」の札が付く。コインや持ち物などの記録も、全部入りとは別に持つ
// 古いブラウザでも動く書き方だけを使う
var TakrawDemo = /[?&]demo\b/.test(location.search);
if (TakrawDemo) document.documentElement.className += ' demo';

// この端末に記録するときの名前。言葉（takraw-lang）と音（takraw-mute）だけは、どちらの版でも同じものを使う
function takrawKey(name) {
  return 'takraw-' + (TakrawDemo ? 'demo-' : '') + name;
}
