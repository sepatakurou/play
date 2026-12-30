// 画面なしで試合を動かすための入口。index.html の「計算」の所に並んだファイルを、同じ順に読む
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const part = page.slice(page.indexOf('<!-- 計算：'), page.indexOf('<!-- 計算ここまで -->'));
for (const [, file] of part.matchAll(/<script src="([^"?]+)/g)) require(path.join(root, file));

// テストはボタンを通さず、強さを決めて startServe を直接呼ぶ。そのままでは、うまさを決める fitOf（match/flick.js）が見る「光る範囲」がないので、まん中で離したことにする
const { Match } = globalThis.Takraw;
const start = Match.prototype.startServe;
Match.prototype.startServe = function (...a) {
  const hold = this.phase === 'hold';
  start.apply(this, a);
  if (hold) Object.assign(this.sv, { p: 0.5, z: { lo: 0, hi: 1 } });
};

module.exports = globalThis.Takraw;
