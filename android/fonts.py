"""アプリに入れる文字の部品を作る：python3 android/fonts.py 元のフォントのフォルダ
元：github.com/google/fonts の ofl/kanit・ofl/delagothicone・ofl/mplus1（どれも SIL Open Font License）
第1水準の漢字は全部入れるので、画面の文を少し足しただけなら作り直さなくてよい。足りない字があれば最後に出る
要るもの：pip install fonttools brotli"""
import glob, os, re, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], os.path.join(here, 'web', 'fonts')

used = set()
for f in glob.glob(os.path.join(here, '..', 'src', '**', '*.js'), recursive=True) + [os.path.join(here, '..', 'index.html')]:
    text = open(f, encoding='utf-8').read()
    used |= set(re.sub(r'^\s*//.*$', '', text, flags=re.M))
level1 = {bytes([a + 0x80, b + 0x80]).decode('euc_jp', 'ignore') for a in range(0x21, 0x50) for b in range(0x21, 0x7f)}
base = {chr(c) for r in ((0x20, 0x7f), (0xa0, 0x100), (0x2010, 0x2040), (0x3000, 0x3100), (0xff01, 0xffe6)) for c in range(*r)}
japan = {ord(c) for c in ''.join(level1) + ''.join(base) + ''.join(used)}
thai = set(range(0x0e00, 0x0e80)) | set(range(0x20, 0x250)) | set(range(0x2010, 0x2040)) | {ord(c) for c in used}

FACES = [
    ('Kanit', 500, 'normal', 'Kanit-Medium.ttf', thai),
    ('Kanit', 700, 'normal', 'Kanit-Bold.ttf', thai),
    ('Kanit', 800, 'italic', 'Kanit-ExtraBoldItalic.ttf', thai),
    ('Dela Gothic One', 400, 'normal', 'DelaGothicOne-Regular.ttf', japan),
    ('M PLUS 1', '500 800', 'normal', 'MPLUS1.ttf', japan),
]
css, have = [], set()
for family, weight, style, name, chars in FACES:
    font = TTFont(os.path.join(src, name))
    o = subset.Options(flavor='woff2', layout_features=['*'], notdef_outline=True)
    s = subset.Subsetter(o)
    s.populate(unicodes=chars)
    s.subset(font)
    if 'fvar' in font:
        font = instancer.instantiateVariableFont(font, {'wght': (500, 800)})
    font.flavor = 'woff2'
    file = name.replace('.ttf', '.woff2')
    font.save(os.path.join(out, file))
    have |= set(font.getBestCmap())
    css.append(f'@font-face{{font-family:"{family}";font-weight:{weight};font-style:{style};src:url({file}) format("woff2")}}')
    print(file, os.path.getsize(os.path.join(out, file)) // 1024, 'KB')
open(os.path.join(out, 'fonts.css'), 'w').write('\n'.join(css) + '\n')
print('どのフォントにもない字：', ''.join(sorted(c for c in used if c.isprintable() and ord(c) not in have)) or 'なし')
