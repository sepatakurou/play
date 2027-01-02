// 体の形のデータ（data/body/shape.js）をほどく。縮め方は tools/pack-body.py。ここと必ず同じ順番・同じ式にする
(() => {
  'use strict';
  const Human = self.Human;
  const D = self.HumanData;
  if (!self.THREE) return;

  // 文字 → 数。大きい数は2文字
  function nums(s) {
    const out = new Uint32Array(s.length);
    let n = 0;
    const at = i => {
      let c = s.charCodeAt(i);
      if (c > 160) c -= 34;
      return c > 92 ? c - 36 : c - 35;
    };
    for (let i = 0; i < s.length; i++) {
      const v = at(i);
      out[n++] = v < 1700 ? v : ((v - 1700) << 10) | at(++i);
    }
    return out.subarray(0, n);
  }

  // 三角をとなりへとなりへとたどって、もとの網目に戻す。par = 点ごとに、見つもりに使う3点（x + y − d）。無ければ -1
  function walk({ n, t, s, r }) {
    const S = nums(s),
      R = nums(r),
      I = new Uint16Array(t * 3),
      par = new Int32Array(n * 3).fill(-1),
      st = [];
    let si = 0,
      ri = 0,
      hi = 0,
      at = 0;
    const old = () => {
      const v = R[ri++];
      return v ? hi - v : hi++;
    };
    const put = (a, b, c) => {
      I[at++] = a;
      I[at++] = b;
      I[at++] = c;
    };
    while (at < I.length) {
      const a = old(),
        b = old(),
        c = old();
      put(a, b, c);
      st.push(c, b, a, a, c, b, b, a, c);
      while (st.length) {
        const d = st.pop(),
          y = st.pop(),
          x = st.pop(),
          k = S[si++];
        if (!k) continue;
        let z;
        if (k === 1) {
          z = hi++;
          par[z * 3] = x;
          par[z * 3 + 1] = y;
          par[z * 3 + 2] = d;
        } else if (k === 14) z = hi - R[ri++];
        else z = st[st.length - 3 * ((k >> 1) - 1) - 3 + (k & 1)];
        put(x, y, z);
        st.push(z, y, x, x, z, y);
      }
    }
    return { I, par };
  }

  // 見つもりに、ずれを足す。k = 1点の数、near = いちばん近い点と同じと見る、base = 差をとった相手
  function rest(s, par, out, k, near, base) {
    const R = nums(s),
      n = out.length / k,
      q = new Int32Array(n);
    for (let j = 0, r = 0; j < k; j++) {
      for (let i = 0; i < n; i++) {
        const x = par[i * 3],
          v = R[r++],
          g = x < 0 ? (i ? q[i - 1] : 0) : near ? q[x] : q[x] + q[par[i * 3 + 1]] - q[par[i * 3 + 2]];
        q[i] = g + (v & 1 ? -(v + 1) / 2 : v / 2);
      }
      for (let i = 0; i < n; i++) out[i * k + j] = q[i] + (base ? base[i * k + j] : 0);
    }
    return out;
  }

  // 名前（skin.p など）→ 数の並び
  const all = {};
  let skin;
  for (const m in D.mesh) {
    const o = D.mesh[m],
      { I, par } = walk(o);
    if (m === 'skin') skin = par;
    all[m + '.i'] = I;
    all[m + '.p'] = rest(o.p, par, new Int16Array(o.n * 3), 3);
    all[m + '.uv'] = rest(o.uv, par, new Uint16Array(o.n * 2), 2);
    all[m + '.n'] = rest(o.N, par, new Int8Array(o.n * 4), 4);
    all[m + '.si'] = rest(o.si, par, new Uint8Array(o.n * 4), 4, true);
    all[m + '.sw'] = rest(o.sw, par, new Uint8Array(o.n * 4), 4);
  }

  // 顔：皮ふの点のうち、顔の所だけ。1人目は皮ふとの差、ほかの5人は1人目との差
  {
    const idx = Uint16Array.from(nums(D.face.i)),
      n = idx.length,
      loc = new Map(),
      par = new Int32Array(n * 3);
    for (let i = 0, v = -1; i < n; i++) loc.set((idx[i] = v += idx[i] + 1), i);
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map(j => loc.get(skin[idx[i] * 3 + j]) ?? -1);
      par.set(p.includes(-1) ? [-1, -1, -1] : p, i * 3);
    }
    const part = (a, k) => a.constructor.from({ length: n * k }, (_, i) => a[idx[(i / k) | 0] * k + (i % k)]);
    all['face.idx'] = idx;
    for (let j = 0; j < 6; j++) {
      const P = all['face0.p'] || part(all['skin.p'], 3),
        N = all['face0.n'] || part(all['skin.n'], 4);
      all[`face${j}.p`] = rest(D.face.p[j], par, new Int16Array(n * 3), 3, false, P);
      all[`face${j}.n`] = rest(D.face.n[j], par, new Int8Array(n * 4), 4, false, N);
      all[`face${j}.h`] = rest(D.face.h[j], par, new Uint8Array(n), 1, true);
    }
  }
  D.mesh = D.face = null; // 文字のほうは、もう使わない

  Human.arr = n => all[n];
})();
