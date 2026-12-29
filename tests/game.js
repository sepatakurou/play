// 画面なしで試合を動かすための入口。index.html の「計算」の所に並んだファイルを、同じ順に読む
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const page = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const part = page.slice(page.indexOf('<!-- 計算：'), page.indexOf('<!-- 計算ここまで -->'));
for (const [, file] of part.matchAll(/<script src="([^"?]+)/g)) require(path.join(root, file));

module.exports = globalThis.Takraw;
