"""画面の文字のファイルを、使う字だけにして作る：python3 tools/fonts.py 元のフォントのフォルダ
元：github.com/google/fonts の ofl/kanit・ofl/delagothicone・ofl/mplus1（どれも SIL Open Font License）
出るもの：app/fonts/*.woff2、src/screen/style/fonts.css、app/fonts/chars.txt（入っている字）
画面の文に新しい漢字を足したら作り直す。足りているかは node tests/fonts.js で分かる（足りない字は、端末の字で出るだけで、止まりはしない）
要るもの：pip install fonttools brotli"""
import glob, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'app', 'fonts')


def read(f):
    t = open(f, encoding='utf-8').read()
    t = re.sub(r'<!--.*?-->|/\*.*?\*/', '', t, flags=re.S)
    return re.sub(r'(^|\s)//[^\'"`\n]*$|^\s*//.*$', '', t, flags=re.M)


files = [f for e in ('js', 'css') for f in glob.glob(os.path.join(ROOT, 'src', '**', '*.' + e), recursive=True)]
used = {c for f in files + [os.path.join(ROOT, 'index.html')] for c in read(f) if ord(c) >= 0x20}
span = lambda a, b: {chr(c) for c in range(a, b)}
ascii_ = span(0x20, 0x7f)
thai = ascii_ | span(0x0e00, 0x0e80) | {c for c in used if ord(c) < 0x3000}
# 日本語のほかの言葉でも使う所（背番号、看板、矢印や星、「日本語」のボタン）は、別の小さいファイルに分ける
few = ascii_ | {c for c in used if ord(c) < 0x3000 and not 0x0e00 <= ord(c) < 0x0e80} | set('日本語')
japan = (span(0x3000, 0x3100) | {c for c in used if ord(c) >= 0x3000}) - few

FACES = [
    ('Kanit', '500', 'normal', 'Kanit-Medium.ttf', 'kanit-500', thai),
    ('Kanit', '700', 'normal', 'Kanit-Bold.ttf', 'kanit-700', thai),
    ('Kanit', '800', 'italic', 'Kanit-ExtraBoldItalic.ttf', 'kanit-800i', thai),
    ('Dela Gothic One', '400', 'normal', 'DelaGothicOne-Regular.ttf', 'dela', ascii_ | few | japan),
    ('M PLUS 1', '500 800', 'normal', 'MPLUS1.ttf', 'mplus-few', few),
    ('M PLUS 1', '500 800', 'normal', 'MPLUS1.ttf', 'mplus-ja', japan),
]


def ranges(chars):
    out, cs = [], sorted(map(ord, chars))
    for c in cs:
        if out and out[-1][1] == c - 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ','.join(f'U+{a:x}' if a == b else f'U+{a:x}-{b:x}' for a, b in out)


os.makedirs(OUT, exist_ok=True)
css, have = ['/* 文字のファイル。tools/fonts.py が書き出す（手で直さない） */'], set()
for family, weight, style, name, file, chars in FACES:
    font = TTFont(os.path.join(sys.argv[1], name))
    o = subset.Options()
    o.layout_features += ['tnum']  # 数字の幅をそろえる（CSS の tabular-nums）
    o.notdef_outline = True
    s = subset.Subsetter(o)
    s.populate(unicodes=[ord(c) for c in chars])
    s.subset(font)
    if 'fvar' in font:
        font = instancer.instantiateVariableFont(font, {'wght': (500, 800)})
    font.flavor = 'woff2'
    path = os.path.join(OUT, file + '.woff2')
    font.save(path)
    got = {chr(c) for c in font.getBestCmap()}
    have |= got
    ur = f'  unicode-range: {ranges(got & chars)};\n' if family == 'M PLUS 1' else ''
    css.append(f'@font-face {{\n  font-family: "{family}";\n  font-weight: {weight};\n  font-style: {style};\n  font-display: swap;\n  src: url("../../../app/fonts/{file}.woff2") format("woff2");\n{ur}}}')
    print(file, len(got), '字', os.path.getsize(path) // 1024, 'KB')
open(os.path.join(ROOT, 'src', 'screen', 'style', 'fonts.css'), 'w').write('\n'.join(css) + '\n')
open(os.path.join(OUT, 'chars.txt'), 'w').write(''.join(sorted(have)))
print('どのフォントにもない字：', ' '.join(f'{c}(U+{ord(c):04x})' for c in sorted(used - have)) or 'なし')
