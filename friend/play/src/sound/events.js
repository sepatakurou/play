// 試合の出来事と音の対応：打つ、ブロック、ネット、得点
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const { SR, cl, bank, prepare } = Sound; // sound/synth.js
  const { ooh } = Sound; // sound/crowd.js

  // 審判の笛（ストリートには、審判がいない）
  const blow = (...a) => Sound.street || Sound.play(...a);

  let lastSpike = -9;
  let lastSide = 0;
  Sound.event = (e, m, demo) => {
    const v = e.speed ? cl(e.speed / 22) : 0;
    if (e.t === 'hit') {
      Sound.heat = Math.min(1, Sound.heat + (e.kind === 'attack' ? 0.14 : 0.07));
      const strong = self.Takraw?.SPK?.[e.type] || e.type === 'serve' || e.kind === 'attack',
        at = e.hit || e.p;
      if (e.feint) Sound.play('sole', 0.8, at);
      else if (strong && e.type !== 'head') {
        Sound.play('spike', 0.4 + 0.75 * v ** 1.3, at, { rate: 1.06 - 0.12 * v });
        if (e.type !== 'serve' && v > 0.45) Sound.play('boom', cl((v - 0.3) * 1.35), at);
        // うまく合わせた一打ほど、太く響く（fit = 0 外した、1 緑、2 ぴったり）
        const fit = e.fit ?? 1;
        if (v > 0.3 && fit)
          Sound.play('smash', cl((e.type === 'serve' ? 0.34 : 0.5) + 0.35 * v + 0.15 * (fit - 1)), at, {
            rate: (fit > 1 ? 0.92 : 1) * (1.05 - 0.1 * v),
          });
      } else
        Sound.play(e.type === 'thigh' ? 'thigh' : e.type === 'head' ? 'head' : 'inside', 0.5 + 0.5 * v, at, {
          rate: 0.96 + 0.1 * v,
        });
      if (e.kind === 'attack' && !e.feint) {
        lastSpike = Sound.clock;
        lastSide = e.side;
      } else if (Sound.clock - lastSpike < 1.4 && e.side !== lastSide && Sound.heat > 0.3)
        ooh(0.22 + 0.22 * Sound.heat);
    } else if (e.t === 'block') {
      Sound.play('body', 0.95, m.ball.p);
      Sound.play('smash', 0.42, m.ball.p, { rate: 1.12 });
      ooh(0.42);
      Sound.heat = Math.min(1, Sound.heat + 0.15);
    } else if (e.t === 'body') Sound.play('body', cl(0.2 + e.v / 22, 0.2, 0.8), m.ball.p);
    else if (e.t === 'net') {
      const s = +e.v || 4;
      Sound.play('net', cl(0.3 + s / 18, 0.3, 1), e.p);
      if (e.p.y > 1.38) Sound.play('tape', cl(s / 14, 0.3, 1), e.p);
    } else if (e.t === 'netin') ooh(0.45, 0.05);
    else if (e.t === 'end') {
      // ミニゲームの終わり（match/mini.js）：新記録なら客席がわく
      blow('peep', 0.8, { x: 0, y: 1.9, z: 4.4 }, { wait: 0.1 });
      Sound.play(e.record ? 'cheer' : 'aah', e.record ? 0.75 : 0.3, null, { wait: 0.15 });
      if (e.n > 9) Sound.play('clap', 0.35, null, { wait: 0.7 });
    } else if (e.t === 'hold') {
      Sound.heat = Sound.tight ? 0.45 : 0;
      blow('pip', 0.75, { x: 0, y: 1.9, z: 4.4 }, { wait: 0.1 });
    } else if (e.t === 'point') {
      const r = cl(0.45 + e.rally * 0.05 + Sound.heat * 0.2, 0.45, 1),
        z = { x: 0, y: 1.9, z: 4.4 };
      if (e.over && e.final === false) {
        blow('fweet', 0.9, z, { wait: 0.15 });
        Sound.play(demo || e.w === 0 ? 'cheer' : 'aah', demo || e.w === 0 ? 0.85 : 0.5, null, { wait: 0.25 });
        Sound.play('clap', 0.5, null, { wait: 1 });
      } else if (e.over) {
        blow('peep', 1, z, { wait: 0.2 });
        blow('fweet', 1, z, { wait: 0.95 });
        Sound.play('cheer', 1, null, { wait: 0.3 });
        Sound.play('cheer', 0.7, null, { wait: 2.6, rate: 0.97 });
        Sound.play('clap', 0.64, null, { wait: 2.2 });
      } else {
        blow('peep', 1, z, { wait: 0.12 });
        // 大事な1点（big）では、歓声が大きく、長く続く
        if (e.big) {
          const own = e.w === 0,
            v = (own ? 0.78 : 0.42) + 0.12 * e.big;
          Sound.play('cheer', v, null, { wait: 0.12 });
          if (!own) Sound.play('aah', 0.42 + 0.08 * e.big, null, { wait: 0.1 });
          if (e.big > 1) Sound.play('cheer', v * 0.7, null, { wait: 1.3, rate: 0.96 });
          Sound.play('clap', own ? 0.42 : 0.3, null, { wait: 1.2 });
        } else if (demo || e.w === 0) {
          Sound.play('cheer', r * 0.7, null, { wait: 0.18 });
          if (r > 0.7) Sound.play('clap', 0.4, null, { wait: 1.2 });
        } else {
          Sound.play('aah', 0.22 + r * 0.28, null, { wait: 0.15 });
          Sound.play('clap', 0.18 + r * 0.2, null, { wait: 0.7 });
        }
      }
    }
  };
  Sound.prepare = prepare;
  Sound.bank = bank;
  Sound.SR = SR;
  Sound.time = () => Sound.clock;
})();
