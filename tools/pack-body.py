"""選手の体のデータを、小さくして書き出す：python3 tools/pack-body.py 元の human-data.js
元：git show f04ddd9:data/human-data.js（形は base64、絵は jpeg と webp のまま。体を作り直すときは、同じ並びの元を用意する）
出るもの：data/body/ の shape.js（形と骨。値は元と1つも変わらない）と *.webp（肌・服・髪・でこぼこの絵。見分けがつかない強さで圧縮し直す）
要るもの：pip install pillow

形の縮め方：となり合う三角をたどる順に点を並べ直し、新しい点の値を、となりの三角から見つもる（平行四辺形の4つ目の角）。
見つもりとのずれだけを文字にして書くので、gzip がよく効く。読むのは src/screen/body/unpack.js（並びと式は、ここと必ず同じにする）"""
import base64, io, json, os, sys, zlib
from collections import defaultdict
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'body')
# 絵の強さ（webp の quality, alpha_quality）
TEX = {'skin': (87, 100), 'kit0': (89, 100), 'kit1': (89, 100), 'norm': (90, 100), 'hair': (85, 60)}
MESH = ['skin', 'kit', 'hair0', 'hair1', 'hair2', 'hair3', 'hair4', 'hair5']


def text(vals):
    """0 以上の数を、1つ1〜2文字にする（" と \\ と制御文字はさける）"""
    out = []

    def put(v):
        c = v + 35
        c += c >= 92
        out.append(chr(c + 34 if c >= 127 else c))

    for v in vals:
        if v < 1700:
            put(v)
        else:
            put(1700 + (v >> 10))
            put(v & 1023)
    return ''.join(out)


def zig(v):
    return v * 2 if v >= 0 else -v * 2 - 1


def walk(F, n):
    """三角をとなりへとなりへとたどる。S = 次の三角の種類、R = もう出た点の番号、par = その点を見つもる3点"""
    E = defaultdict(list)
    for t, (a, b, c) in enumerate(F):
        for x, y, z in ((a, b, c), (b, c, a), (c, a, b)):
            E[x, y].append((t, z))
    done, new, par, S, R = [False] * len(F), [-1] * n, [], [], []

    def seen(v, p):
        if new[v] >= 0:
            return True
        new[v] = len(par)
        par.append(p)
        return False

    for s in range(len(F)):
        if done[s]:
            continue
        done[s] = True
        a, b, c = F[s]
        for v in F[s]:
            hi = len(par)
            R.append(hi - new[v] if seen(v, None) else 0)
        st = [(c, b, a), (a, c, b), (b, a, c)]
        while st:
            x, y, d = st.pop()
            hit = next(((t, z) for t, z in E[x, y] if not done[t]), None)
            if not hit:
                S.append(0)
                continue
            t, z = hit
            done[t] = True
            if not seen(z, (x, y, d)):
                S.append(1)
            else:
                k = next((2 + m * 2 + j for m in range(min(6, len(st))) for j in (0, 1) if st[-1 - m][j] == z), 14)
                S.append(k)
                if k == 14:
                    R.append(len(par) - new[z])
            st += [(z, y, x), (x, z, y)]
    for v in range(n):
        assert new[v] >= 0, '使われていない点がある'
    return S, R, new, [p and [new[v] for v in p] for p in par]


def rest(q, par, near):
    """見つもりとのずれ。near = いちばん近い点と同じと見る（骨の番号用）"""
    out = []
    for j in range(len(q[0])):
        for i, p in enumerate(par):
            if p:
                g = q[p[0]][j] if near else q[p[0]][j] + q[p[1]][j] - q[p[2]][j]
            else:
                g = q[i - 1][j] if i else 0
            out.append(zig(q[i][j] - g))
    return text(out)


def main(src):
    s = open(src, encoding='utf-8').read()
    d = json.loads(s[s.index('{'):].rstrip().rstrip(';'))
    raw = base64.b64decode(d['bin'])
    fmt = {'<i2': 'h', '<u2': 'H', 'i1': 'b', 'u1': 'B'}
    A = {n: list(memoryview(raw[o:o + l * (2 if '2' in t else 1)]).cast(fmt[t])) for n, (o, l, t) in d['meta'].items()}
    rows = lambda a, k: [a[i:i + k] for i in range(0, len(a), k)]
    mesh, news, pars = {}, {}, {}
    for m in MESH:
        F = [tuple(t) for t in rows(A[m + '.i'], 3)]
        n = len(A[m + '.uv']) // 2
        S, R, new, par = walk(F, n)
        old = sorted(range(n), key=lambda v: new[v])
        mesh[m] = {'n': n, 't': len(F), 's': text(S), 'r': text(R)}
        for f, k in (('p', 3), ('uv', 2), ('n', 4), ('si', 4), ('sw', 4)):
            q = rows(A[f'{m}.{f}'], k)
            mesh[m]['N' if f == 'n' else f] = rest([q[v] for v in old], par, f == 'si')
        news[m], pars[m] = new, par
    # 顔：皮ふの点のうち、顔の所だけ。1人目は皮ふとの差、ほかの5人は1人目との差を、同じように見つもる
    at = [news['skin'][v] for v in A['face.idx']]
    by = sorted(range(len(at)), key=lambda i: at[i])
    idx = [at[i] for i in by]
    loc = {v: i for i, v in enumerate(idx)}
    par = [p and all(v in loc for v in p) and [loc[v] for v in p] or None for p in (pars['skin'][v] for v in idx)]
    old = sorted(range(len(news['skin'])), key=lambda v: news['skin'][v])
    face = {'i': text([b - a - 1 for a, b in zip([-1] + idx, idx)]), 'p': [], 'n': [], 'h': []}
    for f, k in (('p', 3), ('n', 4), ('h', 1)):
        skin = [rows(A['skin.' + f], k)[old[v]] for v in idx] if f != 'h' else [[0]] * len(idx)
        first = None
        for j in range(6):
            q = [rows(A[f'face{j}.{f}'], k)[i] for i in by]
            base = first or skin
            if f == 'h':
                base = skin
            face[f].append(rest([[a - b for a, b in zip(x, y)] for x, y in zip(q, base)], par, f == 'h'))
            first = first or q
    os.makedirs(OUT, exist_ok=True)
    for k, (q, aq) in TEX.items():
        im = Image.open(io.BytesIO(base64.b64decode(d['tex'][k].split(',')[1])))
        f = os.path.join(OUT, k + '.webp')
        im.save(f, 'WEBP', quality=q, alpha_quality=aq, method=6)
        print(k, len(base64.b64decode(d['tex'][k].split(',')[1])) // 1024, '→', os.path.getsize(f) // 1024, 'KB')
    out = {k: v for k, v in d.items() if k not in ('tex', 'bin', 'meta')}
    out.update(mesh=mesh, face=face)
    js = '// 選手の体の形と骨。tools/pack-body.py が書き出す（手で直さない）。読むのは src/screen/body/unpack.js\nself.HumanData = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n// 絵を読む場所（このファイルと同じフォルダ）\nself.HumanData.at = document.currentScript.src.replace(/[^/]*$/, "");\n'
    open(os.path.join(OUT, 'shape.js'), 'w', encoding='utf-8').write(js)
    z = lambda b: len(zlib.compress(b, 6)) // 1024
    print('shape.js', z(s.encode()), '→', z(js.encode()), 'KB（gzip）')


main(sys.argv[1])
