// 画面で使う字が、文字のファイル（app/fonts/）に全部入っているか：node tests/fonts.js
// 足りない字は、その字だけ端末の字で出る（止まりはしない）。足りなければ tools/fonts.py で作り直す
const fs = require('fs'),
  path = require('path'),
  root = path.join(__dirname, '..');
const have = new Set(fs.readFileSync(path.join(root, 'app/fonts/chars.txt'), 'utf8'));
const lack = {};
const walk = d =>
  fs
    .readdirSync(d, { withFileTypes: true })
    .flatMap(f =>
      f.isDirectory() ? walk(path.join(d, f.name)) : /\.(js|css)$/.test(f.name) ? [path.join(d, f.name)] : []
    );
for (const f of [...walk(path.join(root, 'src')), path.join(root, 'index.html')]) {
  const t = fs
    .readFileSync(f, 'utf8')
    .replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|\s)\/\/[^'"`\n]*$|^\s*\/\/.*$/gm, '');
  // 「龥」は、漢字の範囲を表す式（一-龥）にだけ出てくる
  for (const c of t)
    if (c > '\u001f' && c !== '龥' && !have.has(c)) (lack[c] ||= new Set()).add(path.relative(root, f));
}
const n = Object.keys(lack);
for (const c of n) console.log(c, 'U+' + c.codePointAt(0).toString(16), [...lack[c]].slice(0, 3).join('、'));
console.log(n.length ? `足りない字 ${n.length}` : 'よい：全部の字が入っている');
process.exitCode = n.length ? 1 : 0;
