// 体の動きの音：足音、着地、手をつく音、脚が風を切る音、ボールのはね返り
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const { cl } = Sound; // sound/synth.js

  // ---- 体の動きから：足音・着地・手をつく音・脚が風を切る音・ボールのはね返り（毎秒 60 回）----
  let W = [];
  let who = null;
  let tick = 0;
  Sound.clock = 0;
  let stAt = 0;
  Sound.oohAt = -9;
  Sound.heat = 0;
  let by = 0;
  // 体やボールが床に当たったことを知らせる先（土ぼこり：screen/world/dust.js）
  Sound.touch = null;
  Sound.watch = (m, I) => {
    if (++tick & 3) return;
    Sound.clock += 1 / 60;
    if (who !== m) {
      who = m;
      W = m.all.map(() => ({ f: [{}, {}], h: [{}, {}], wh: 0 }));
      Sound.heat = 0;
      by = 0;
    }
    const b = m.ball,
      vy = b.v ? b.v.y : 0;
    if (by < -0.3 && vy > 0 && b.p.y < 0.25 && (m.phase === 'rally' || m.phase === 'dead')) {
      // ストリート：コンクリートでは少しかたい音、まわりの土ではにぶい音
      const mud = Sound.street && !Sound.firm?.(b.p);
      Sound.play(mud ? 'thud' : 'floor', cl(-by / 7, 0.05, 1) ** 0.8, b.p, {
        rate: (Sound.street && !mud ? 1.13 : 1.03) - cl(-by / 40, 0, 0.1),
      });
      Sound.touch?.('ball', cl(-by / 7), b.p);
    }
    by = vy;
    m.all.forEach((p, n) => {
      const w = W[n],
        c = p.cur,
        vx = p.v?.x || 0,
        vz = p.v?.z || 0,
        sp = Math.hypot(vx, vz);
      let down = 0;
      for (let s = 0; s < 2; s++) {
        const i = I[s ? 'ankR' : 'ankL'],
          f = w.f[s],
          x = c[i],
          y = c[i + 1],
          z = c[i + 2];
        if (f.y === undefined) {
          f.y = y;
          f.x = x;
          f.z = z;
          f.fall = 0;
          f.hi = 0;
        }
        const v = (y - f.y) * 60,
          q = Math.hypot(x - f.x, y - f.y, z - f.z) * 60,
          pos = { x, y, z };
        f.fall = Math.min(f.fall * 0.8, v);
        f.hi = Math.max(f.hi, y);
        if (y < 0.105) {
          down++;
          if (f.hi > 0.125) {
            const drop = -f.fall,
              big = f.hi > 0.42 && drop > 1.6;
            if (big) Sound.play('land', cl(drop / 5, 0.3, 1), pos);
            Sound.touch?.(big ? 'land' : 'step', big ? cl(drop / 5, 0.3, 1) : cl(sp / 5), pos);
            if (Sound.clock - stAt > 0.035 || big) {
              stAt = Sound.clock;
              Sound.play(Sound.street ? 'grit' : 'step', cl(0.16 + drop * 0.16 + sp * 0.06, 0.1, 1), pos);
            }
          }
          f.hi = 0;
        }
        if (q > 10.5 && !(f.q > 10.5) && p.act && Sound.clock - w.wh > 0.8 && y > 0.3) {
          w.wh = Sound.clock;
          Sound.play('whoosh', cl(q / 18, 0.4, 1), pos, { rate: 0.85 + q / 60 });
        }
        f.q = q;
        f.y = y;
        f.x = x;
        f.z = z;
      }
      for (let s = 0; s < 2; s++) {
        const i = I[s ? 'hanR' : 'hanL'],
          h = w.h[s],
          y = c[i + 1];
        if (h.y === undefined) {
          h.y = y;
          h.hi = 0;
          h.fall = 0;
        }
        h.fall = Math.min(h.fall * 0.8, (y - h.y) * 60);
        h.hi = Math.max(h.hi, y);
        if (y < 0.075 && h.hi > 0.3) {
          const v = cl(-h.fall / 6, 0.2, 1);
          Sound.play('palm', v, { x: c[i], y, z: c[i + 2] });
          Sound.touch?.('palm', v, { x: c[i], y, z: c[i + 2] });
          if (-h.fall > 2.2) Sound.play('land', v * 0.6, { x: c[i], y, z: c[i + 2] });
          h.hi = 0;
        }
        h.y = y;
      }
    });
  };
})();
