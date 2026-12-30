// ホームで流れる曲（オリジナル）：竹の木琴・小さなシンバル・太鼓に、低い音とリズムを重ねる。1回だけ計算で作り、あとはくり返し流すだけなので重くならない
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const { rng } = Sound; // sound/synth.js

  const BPM = 112;
  const STEP = 60 / BPM / 4; // 16分音符の秒数
  const BARS = 16;

  // 1文字が16分音符1つ。. は休み、- はのばす
  const PITCH = { a: 69, b: 71, d: 74, e: 76, f: 78, g: 79, A: 81, B: 83, D: 86, E: 88 };
  const TUNE = [
    'd.f.A..f.A.B....',
    'A.f.e..d.e.f....',
    'B..A..f.e.f.A...',
    'e...e.f.e.d.b...',
    'd.f.A..f.A.B.D..',
    'B.A.f..e.f.A....',
    'g.f.e..d.e.b....',
    'a.b.e..f.e......',
    'B---A-B-D---B-A-',
    'A---f-A-e-------',
    'f---e-f-A---f-e-',
    'd---b-d-a-------',
    'B-A-B-D-E-D-B-A-',
    'A-f-A-B-A-f-e-d-',
    'd..d..d.f..f..A.',
    'A.A.B.A.f.e.d.b.',
  ];
  // 小節ごとの和音：[低い音, 上に重ねる3つ]
  const D = [38, 62, 66, 69],
    Bm = [35, 62, 66, 71],
    G = [43, 62, 67, 71],
    A = [45, 61, 64, 69],
    Em = [40, 64, 67, 71];
  const CHORD = [D, Bm, G, A, D, Bm, Em, A, G, A, Bm, D, G, A, D, A];
  const BEAT = {
    kick: 'x.....x.x.....x.',
    clap: '....x.......x...',
    low: '...x......x.....',
    high: '......x.......xx',
    bass: 'x..x..x...x.x.x.',
    stab: '..x...x...x...x.',
  };
  const FILL = { low: 'x..x..x..x..x.x.', high: '.xx.xx.xx.xx.x.x' };

  // 音の部品：1つずつ先に作っておき、曲に合わせて重ねるだけにする
  function parts(Z) {
    const TAU = Math.PI * 2,
      r = rng(11),
      hz = n => 440 * 2 ** ((n - 69) / 12),
      made = {},
      make = (len, f) => {
        const d = new Float32Array(Math.ceil(len * Z));
        for (let i = 0; i < d.length; i++) {
          const t = i / Z;
          d[i] = f(t) * Math.min(1, t / 0.002, (len - t) / 0.004);
        }
        return d;
      },
      sin = x => Math.sin(TAU * x),
      // 帯域をしぼった雑音。f = まん中の高さ（Hz）、w = 広さ
      hiss = (f, w) => {
        const k = 2 * Math.cos((TAU * f) / Z),
          q = Math.exp((-Math.PI * w) / Z);
        let a = 0,
          b = 0;
        return () => {
          const v = (r() * 2 - 1) * (1 - q) + k * q * a - q * q * b;
          b = a;
          a = v;
          return v;
        };
      },
      once = (k, f) => (made[k] ||= f());
    return {
      // 木琴：丸い音に、たたいた瞬間の高い音を足す
      wood: n =>
        once('w' + n, () => {
          const f = hz(n);
          return make(
            0.5,
            t =>
              sin(f * t) * Math.exp(-t * 11) +
              0.3 * sin(f * 3.93 * t) * Math.exp(-t * 48) +
              0.2 * sin(f * 9.2 * t) * Math.exp(-t * 110)
          );
        }),
      kick: () =>
        once('k', () => make(0.24, t => sin(46 * t + 3.1 * (1 - Math.exp(-t * 26))) * Math.exp(-t * 17))),
      clap: () =>
        once('c', () => {
          const h = hiss(1650, 900);
          return make(0.16, t => {
            const u = t < 0.012 ? t : t < 0.024 ? t - 0.012 : t - 0.024;
            return 5.5 * h() * (t < 0.024 ? 0.6 * Math.exp(-u * 160) : Math.exp(-u * 38));
          });
        }),
      skin: f =>
        once('s' + f, () => {
          const h = hiss(f * 6, f * 4);
          return make(
            0.2,
            t =>
              sin(f * t + 0.012 * f * (1 - Math.exp(-t * 40)) * 0.35) * Math.exp(-t * 24) +
              2 * h() * Math.exp(-t * 170)
          );
        }),
      bell: open =>
        once('b' + open, () => {
          const q = open ? 7 : 55;
          return make(
            open ? 0.7 : 0.1,
            t =>
              (sin(4130 * t) +
                0.6 * sin(6270 * t) * Math.exp(-t * 4) +
                0.3 * sin(9400 * t) * Math.exp(-t * 9)) *
              Math.exp(-t * q)
          );
        }),
      shake: () =>
        once('h', () => {
          let a = 0;
          return make(0.05, t => {
            const n = r() * 2 - 1,
              v = n - a;
            a = n;
            return v * Math.exp(-t * 95);
          });
        }),
      bass: (n, long) =>
        once('B' + n + long, () => {
          const f = hz(n);
          return make(
            long ? 0.36 : 0.24,
            t =>
              (sin(f * t) +
                0.32 * sin(2 * f * t) * Math.exp(-t * 9) +
                0.16 * sin(3 * f * t) * Math.exp(-t * 16)) *
              Math.exp(-t * (long ? 7 : 11))
          );
        }),
      // 竹の笛を束ねたような、短い和音
      reed: c =>
        once('r' + c, () =>
          make(0.13, t => {
            let v = 0;
            for (const n of c)
              for (const [k, a] of [
                [1, 1],
                [3, 0.3],
                [5, 0.12],
              ])
                v += a * sin(k * hz(n) * t);
            return v * Math.exp(-t * 20);
          })
        ),
      // うしろで、うすくのばす和音
      air: (c, len) =>
        once('a' + c, () =>
          make(len + 0.25, t => {
            let v = 0;
            for (const n of c) v += sin(hz(n) * 1.002 * t) + 0.5 * sin(hz(n) * 1.997 * t);
            return v * Math.min(1, t / 0.3, (len + 0.25 - t) / 0.35);
          })
        ),
    };
  }

  // 1周ぶんを作る。最後の余韻は頭に回りこませて、切れ目なくくり返せるようにする。画面が止まらないように、少しずつ作る
  Sound.compose = async (lite, Z = lite ? 24000 : 44100) => {
    const N = Math.round(BARS * 16 * STEP * Z),
      out = Array.from({ length: lite ? 1 : 2 }, () => new Float32Array(N)),
      r = rng(5),
      P = parts(Z);
    let rest = performance.now();
    // pan = 左 -1〜右 1
    const put = (d, t, v, pan = 0) => {
      const at = Math.round(t * Z);
      out.forEach((o, c) => {
        const g = v * (out.length > 1 ? 1 + (c ? pan : -pan) : 1);
        for (let i = 0, k = at % N; i < d.length; i++, k = k + 1 < N ? k + 1 : 0) o[k] += d[i] * g;
      });
    };
    for (let b = 0; b < BARS; b++) {
      const C = CHORD[b],
        up = C.slice(1),
        late = b >= 8,
        fill = b % 8 === 7,
        on = (k, i) => ((fill && FILL[k]) || BEAT[k])[i] === 'x';
      for (let i = 0; i < 16; i++) {
        // 裏拍をほんの少しおくらせて、はねる感じにする
        const t = (b * 16 + i + (i % 2 ? 0.1 : 0)) * STEP,
          m = PITCH[TUNE[b][i]];
        if (m) {
          let n = 1;
          while (TUNE[b][i + n] === '-') n++;
          const v = (i % 4 ? 0.72 : 0.95) * (0.94 + 0.12 * r());
          put(P.wood(m), t, 0.26 * v, 0.12);
          put(P.wood(m), t + 3 * STEP, 0.075 * v, -0.45);
          // のばす所は、細かくたたき続ける
          if (n > 2)
            for (let j = 1; j < n * 2 - 1; j++)
              put(P.wood(m), t + (j * STEP) / 2, 0.26 * v * (0.3 + 0.2 * r()), 0.12);
          if (late && n > 1) put(P.wood(m - 12), t, 0.12 * v, 0.12);
        }
        if (on('kick', i)) put(P.kick(), t, 0.42);
        if (on('clap', i)) put(P.clap(), t, 0.3);
        if (on('low', i)) put(P.skin(118), t, 0.25, -0.25);
        if (on('high', i)) put(P.skin(236), t, 0.17, -0.25);
        if (i % 4 === 0) put(P.bell(i % 8 === 0), t, 0.055, 0.4);
        put(P.shake(), t, i % 4 === 2 ? 0.1 : 0.045, 0.2);
        if (on('bass', i)) put(P.bass(i === 10 ? C[0] + 7 : i === 14 ? C[0] + 12 : C[0], !i), t, 0.185);
        if (on('stab', i)) put(P.reed(up), t, 0.036, -0.15);
        if (performance.now() - rest > 8) {
          await new Promise(f => setTimeout(f));
          rest = performance.now();
        }
      }
      put(P.air(up, 16 * STEP), b * 16 * STEP, late ? 0.016 : 0.01);
    }
    const o = Sound.ac.createBuffer(out.length, N, Z);
    // 大きい所をなめらかにおさえる
    out.forEach((d, c) => {
      for (let i = 0; i < N; i++) d[i] = Math.tanh(d[i] * 1.15) * 0.85;
      o.copyToChannel(d, c);
    });
    return o;
  };

  // 流す大きさ v（0 で止める。無ければ前と同じ）。はじめて要るときに作る。Sound.noMusic = 設定で消している
  let gain = null,
    asked = 0,
    want = 0,
    making = false;
  const LOUD = 0.5;
  Sound.music = v => {
    if (v !== undefined) asked = v;
    want = Sound.noMusic ? 0 : asked;
    const ac = Sound.ac;
    if (!ac) return;
    if (gain) return void gain.gain.setTargetAtTime(want * LOUD, Sound.now(), want ? 0.5 : 0.25);
    if (!want || making || !Sound.on) return;
    making = true;
    Sound.compose(Sound.lite)
      .then(b => {
        const n = ac.createBufferSource();
        gain = ac.createGain();
        gain.gain.value = 0;
        n.buffer = b;
        n.loop = true;
        n.connect(gain);
        gain.connect(ac.destination);
        n.start();
        gain.gain.setTargetAtTime(want * LOUD, Sound.now(), 0.6);
      })
      .catch(() => {});
  };
})();
