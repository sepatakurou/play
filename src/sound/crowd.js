// 客席：ラリーが続くほど高まり、得点でわき、サーブの前は静まる
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const { cl } = Sound; // sound/synth.js

  // ---- 客席：ラリーが続くほど高まり、得点でわき、サーブの前は静まる ----
  const feel = (m, dt) => {
    if (!Sound.calm || !Sound.wild) return;
    const P = m.phase,
      R = P === 'rally',
      x = cl(Sound.heat);
    // tight = つぎの1点で決まる場面。サーブの前はすっと静まり、ラリーが続くといつもより大きくわく
    const H = Sound.tight,
      wait = P === 'set' || P === 'hold',
      a =
        H && (wait || P === 'throw')
          ? wait
            ? 0.045
            : 0.015
          : P === 'throw'
            ? 0.07
            : P === 'hold'
              ? 0.1
              : P === 'dead'
                ? 0.16
                : R
                  ? 0.1 + 0.06 * x
                  : 0.14,
      b = R ? (H ? 0.03 + 0.24 * x * x : 0.01 + 0.17 * x * x) : P === 'dead' ? 0.08 : 0,
      t = Sound.now();
    if (feel.set === null) {
      Sound.calm.gain.value = 0;
      Sound.wild.gain.value = 0;
      feel.set = 1;
    }
    // ストリート：すぐ横の見物人は、サーブの前もしゃべりつづける
    const S = Sound.street;
    Sound.yard?.gain.setTargetAtTime(
      S ? (wait ? 0.17 : R ? 0.13 + 0.05 * x : 0.14) * (H ? 0.7 : 1) : 0,
      t,
      0.5
    );
    Sound.calm.gain.setTargetAtTime(S ? a * 0.3 : a, t, H && !R ? 0.25 : 0.5);
    Sound.wild.gain.setTargetAtTime(b, t, R ? 0.7 : 1.1);
  };
  Sound.frame = (m, dt) => {
    if (Sound.on && Sound.ac && (Sound.ft = (Sound.ft || 0) + dt) > 0.2) {
      Sound.ft = 0;
      feel(m, dt);
    }
  };
  const ooh = (v, wait = 0.12) => {
    if (Sound.clock - Sound.oohAt < 6) return;
    Sound.oohAt = Sound.clock;
    Sound.play('ooh', v, null, { wait });
  };

  Object.assign(Sound, { feel, ooh });
})();
