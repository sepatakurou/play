// 音を作る：打球・足音・笛・ネットなどを、雑音と低い音から合成する（録音は使っていない）
(() => {
  'use strict';
  const Sound = (self.TakrawSound = { on: false, ac: null, now: null, lite: false, log: null });

  const SR = 44100;
  const TAU = Math.PI * 2;
  const db = v => 10 ** (v / 20);
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;

  // n：帯域ごとの雑音 [Hz, 強さdB, 消える速さms, 立ち上がりms]、t：沈みこむ低い音 [始めHz, 終わりHz, 強さdB, 消える速さms]。spike と inside は実際の打球音の成分の割合に合わせた
  const BANG = {
    spike: {
      v: 5,
      len: 0.24,
      n: [
        [200, -14, 11],
        [315, -10, 8],
        [500, -15, 6],
        [800, -13, 4.5],
        [1250, -19, 3.6],
        [2000, -4, 3],
        [3150, -6, 3.2],
        [5000, -3, 2.6],
        [8000, -1, 2.3],
        [12500, -2, 2],
      ],
      t: [[135, 62, -14, 30]],
    },
    inside: {
      v: 5,
      len: 0.18,
      n: [
        [315, -16, 8],
        [500, -9, 6],
        [800, -3, 4],
        [1250, 0, 3],
        [2000, -3, 2.4],
        [3150, -20, 2],
        [5000, -26, 1.8],
        [8000, -36, 1.4],
      ],
      t: [[185, 185, -14, 13]],
    },
    thigh: {
      v: 3,
      len: 0.18,
      n: [
        [200, -4, 13],
        [350, 0, 9],
        [700, -5, 6],
        [1500, -13, 4],
        [3200, -22, 3],
      ],
      t: [[150, 95, -6, 22]],
    },
    head: {
      v: 3,
      len: 0.18,
      n: [
        [220, -4, 11],
        [380, 0, 9],
        [700, -5, 6],
        [1400, -12, 4],
        [3200, -21, 2.5],
      ],
      t: [[135, 128, -8, 17]],
    },
    sole: {
      v: 3,
      len: 0.16,
      n: [
        [400, -3, 8],
        [900, 0, 5],
        [1800, -5, 3.5],
        [4000, -13, 2.5],
      ],
      t: [[160, 160, -13, 14]],
    },
    body: {
      v: 4,
      len: 0.3,
      n: [
        [160, -3, 20],
        [300, 0, 15],
        [650, -6, 8],
        [1500, -13, 5],
        [5000, -24, 16, 3],
      ],
      t: [[125, 72, 0, 34]],
    },
    // 土の上：ボールの鈍い「ドッ」と、くつが土をこする「ザッ」
    thud: {
      v: 4,
      len: 0.24,
      n: [
        [120, 0, 22],
        [220, -2, 17],
        [400, -8, 11],
        [900, -15, 9],
        [2600, -21, 22, 4],
      ],
      t: [[105, 58, 0, 32]],
    },
    grit: {
      v: 5,
      len: 0.2,
      n: [
        [180, -7, 13],
        [500, -2, 13],
        [1200, 0, 17, 3],
        [2800, -4, 24, 5],
        [6000, -9, 30, 7],
      ],
      t: [[110, 80, -9, 14]],
    },
    floor: {
      v: 4,
      len: 0.2,
      n: [
        [150, -3, 17],
        [250, 0, 14],
        [400, -4, 10],
        [750, -13, 6],
        [2200, -25, 3.5],
      ],
      t: [[108, 108, -7, 20]],
    },
    step: {
      v: 6,
      len: 0.16,
      n: [
        [400, -4, 8, 1],
        [1500, -9, 4, 1],
        [5000, -17, 3, 1],
      ],
      t: [[125, 78, 0, 15]],
    },
    land: {
      v: 4,
      len: 0.34,
      n: [
        [250, -4, 17, 1],
        [900, -11, 8],
        [3800, -20, 5],
      ],
      t: [[92, 50, 0, 46]],
    },
    palm: {
      v: 4,
      len: 0.14,
      n: [
        [250, -9, 9],
        [900, -4, 5],
        [1800, 0, 3.6],
        [3600, -4, 2.4],
      ],
      t: [[160, 100, -9, 18]],
    },
    boom: { v: 2, len: 0.4, n: [[180, -8, 24]], t: [[105, 44, 0, 62]] },
  };

  // 雑音に包みをかけてから帯域を切り出す
  const band = (r, d, f, gain, tau, att) => {
    const w = (TAU * Math.min(f, SR * 0.42)) / SR,
      al = Math.sin(w) / 2.9,
      a0 = 1 + al,
      b0 = al / a0,
      a1 = (-2 * Math.cos(w)) / a0,
      a2 = (1 - al) / a0,
      g = gain * Math.sqrt(2400 / f) * 2.2,
      k = 1000 / (tau * SR),
      A = Math.max(1, ((att || 0.15) * SR) / 1000);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = (r() * 2 - 1) * Math.min(1, i / A) * Math.exp(-i * k),
        y = b0 * (x - x2) - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      d[i] += y * g;
    }
  };
  const norm = (d, p = 0.95) => {
    let m = 0;
    for (const v of d) m = Math.max(m, Math.abs(v));
    if (m) for (let i = 0; i < d.length; i++) d[i] *= p / m;
    const n = Math.min(d.length, 300);
    for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n;
    return d;
  };
  const bang = (o, r) => {
    const d = new Float32Array((o.len * SR) | 0),
      j = v => 1 + (r() * 2 - 1) * v;
    for (const [f, g, t, a] of o.n) band(r, d, f * j(0.07), db(g + (r() * 2 - 1) * 1.5), t * j(0.15), a);
    for (const [f0, f1, g, t] of o.t) {
      const q = j(0.06),
        k = 1000 / (t * SR),
        G = db(g) * 0.9;
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const e = Math.exp(-i * k);
        ph += (TAU * q * (f1 + (f0 - f1) * e)) / SR;
        d[i] += Math.sin(ph) * e * G * Math.min(1, i / 40);
      }
    }
    return norm(d);
  };

  // 強く蹴った瞬間の「バァン！」：打球の芯に、スマホでも聞こえる高さの胴鳴りを重ね、歪ませて太くする
  const SMASH = {
    len: 0.46,
    n: [
      [260, -2, 34],
      [430, 0, 30],
      [760, -3, 20],
      [1400, -5, 11],
      [2900, -6, 6],
      [6500, -8, 4],
    ],
    t: [
      [330, 118, 1, 34],
      [120, 52, 2, 85],
    ],
  };
  const smash = r => {
    const d = bang(SMASH, r);
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * 3.2);
    return norm(d);
  };

  // 笛：玉がころがって細かくふるえる「ピッ」
  const whistle = (r, L) => {
    const d = new Float32Array(((L + 0.06) * SR) | 0);
    let a = 0,
      b = 0,
      n = 0,
      n2 = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / SR,
        up = 1 - Math.exp(-t / 0.012),
        dn = cl((L + 0.045 - t) / 0.05),
        tr = Math.sin(TAU * 37 * t + Math.sin(TAU * 5.3 * t) * 0.7),
        f = (2350 + 520 * up) * (1 + 0.013 * tr) * (0.94 + 0.06 * dn);
      a += (TAU * f) / SR;
      b += (TAU * f * 1.083) / SR;
      n += (r() * 2 - 1 - n) * 0.55;
      n2 += (n - n2) * 0.2;
      d[i] =
        up *
        dn ** 1.3 *
        (1 + 0.33 * tr) *
        (Math.sin(a) + 0.55 * Math.sin(b) + 0.13 * Math.sin(2 * a + 0.4) + (n - n2) * 0.3);
    }
    return norm(d);
  };
  const cord = r => {
    const d = new Float32Array((0.32 * SR) | 0);
    band(r, d, 3000, 0.5, 45, 7);
    band(r, d, 6500, 0.55, 55, 9);
    band(r, d, 1100, 0.35, 26, 3);
    for (let i = 0; i < 9; i++) {
      const e = new Float32Array((0.03 * SR) | 0),
        o = (r() * 0.13 * SR) | 0;
      band(r, e, 1500 + r() * 2500, 0.3 + r() * 0.4, 2.5);
      for (let k = 0; k < e.length; k++) d[o + k] += e[k];
    }
    return norm(d);
  };
  const tape = r =>
    bang(
      {
        len: 0.2,
        n: [
          [260, 0, 14],
          [600, -3, 9],
          [1500, -9, 5],
          [4500, -18, 12, 2],
        ],
        t: [[118, 84, -2, 30]],
      },
      r
    );
  const whoosh = r => {
    const L = 0.24,
      d = new Float32Array((L * SR) | 0);
    let lp = 0,
      bp = 0;
    for (let i = 0; i < d.length; i++) {
      const x = i / d.length,
        e = Math.sin(Math.PI * x ** 0.8) ** 2.2,
        f = 2 * Math.sin((Math.PI * (320 + 900 * e)) / SR),
        hp = r() * 2 - 1 - lp - 0.8 * bp;
      bp += f * hp;
      lp += f * bp;
      d[i] = bp * e;
    }
    return norm(d);
  };
  // 客席の手拍子の1打：40人ほどが、わずかにずれてそろう
  const clapping = r => {
    const d = new Float32Array((0.3 * SR) | 0);
    for (let i = 0; i < 40; i++) {
      const e = new Float32Array((0.03 * SR) | 0),
        o = ((0.045 + ((r() + r() + r()) / 1.5 - 1) * 0.04) * SR) | 0;
      band(r, e, 850 + r() * 1500, 0.25 + r() * 0.75, 3 + r() * 3);
      for (let k = 0; k < e.length; k++) d[o + k] += e[k];
    }
    return norm(d);
  };
  // ボタンの音：竹の木琴のような、短い「コッ」。ホームの曲（ニ長調）に合う高さにしてある。n = [高さHz, 始まりの秒, 強さ, 消える速さms]
  const KEYS = {
    ui_tick: [[1175, 0, 1, 24]],
    ui_go: [
      [880, 0, 0.8, 45],
      [1175, 0.065, 1, 85],
    ],
    ui_back: [
      [880, 0, 0.8, 26],
      [587, 0.055, 1, 42],
    ],
    ui_lock: [
      [392, 0, 1, 24],
      [330, 0.08, 0.95, 30],
    ],
    ui_coin: [
      [1480, 0, 0.7, 60],
      [1760, 0.06, 0.8, 70],
      [2349, 0.12, 1, 150],
    ],
  };
  const chime = (l, r) => {
    const [, s, , e] = l[l.length - 1],
      d = new Float32Array(((s + (e / 1000) * 6) * SR) | 0);
    for (const [f, at, g, ms] of l) {
      const o = (at * SR) | 0,
        k = 1000 / (ms * SR);
      for (let i = 0; i + o < d.length; i++) {
        const t = (TAU * f * i) / SR;
        d[i + o] +=
          g *
          Math.min(1, i / 25) *
          (Math.sin(t) * Math.exp(-i * k) +
            0.28 * Math.sin(t * 3.93) * Math.exp(-i * k * 5) +
            0.16 * (r() * 2 - 1) * Math.exp(-i / 60));
      }
    }
    return norm(d, 0.9);
  };
  const MAKE = {
    ...Object.fromEntries(Object.entries(BANG).map(([k, o]) => [k, [o.v, r => bang(o, r)]])),
    smash: [3, smash],
    net: [3, cord],
    tape: [2, tape],
    whoosh: [3, whoosh],
    beat: [3, clapping],
    pip: [2, r => whistle(r, 0.2)],
    peep: [2, r => whistle(r, 0.55)],
    fweet: [1, r => whistle(r, 1.15)],
    ...Object.fromEntries(Object.entries(KEYS).map(([k, l]) => [k, [1, r => chime(l, r)]])),
  };
  let seed = 7;
  const bank = {};
  const todo = Object.entries(MAKE).flatMap(([k, [n, f]]) => {
    bank[k] = [];
    return Array.from({ length: n }, () => () => bank[k].push(f(rng(++seed * 7919))));
  });
  const prepare = (ms = 1e9) => {
    const t = performance.now();
    while (todo.length && performance.now() - t < ms) todo.pop()();
    return !todo.length;
  };

  Object.assign(Sound, { SR, db, cl, rng, bank, prepare });
})();
