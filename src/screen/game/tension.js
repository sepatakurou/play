// あと1点の場面：客席がすっと静まり、手拍子がそろって、だんだん速くなる。球を投げたら、ぴたっと止む
(() => {
  'use strict';
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { snd } = Game; // screen/game/sound-switch.js
  const { still } = Game; // screen/game/camera.js
  const { st } = Game; // screen/game/state.js
  const Play = self.TakrawPlay;
  const flow = self.TakrawFlow;

  // wait = 静まってから手拍子が始まるまでの秒、gap = 手拍子の間かく（はじめ、いちばん速いとき）、grow = 速くなりきるまでの秒、vol = 大きさ
  const BEAT = { wait: 0.5, gap: [0.62, 0.36], grow: 4.5, vol: [0.42, 0.75] };
  let t = 0;
  let due = 0;
  let arms = 0;
  let hit = 0;
  const lerp = ([a, b], x) => a + (b - a) * x;

  // 返り値 = 客席の手の動き { arms: 手を前に出している度合い, hit: いま打ったばかりか }
  function tense(dt) {
    const m = Game.m,
      live = !!Play.tight && flow.mode === 'play' && !st.demo,
      on = live && !flow.paused && (m.phase === 'set' || m.phase === 'hold');
    snd.tight = live;
    t = on ? t + dt : 0;
    const x = Math.max(0, Math.min(1, (t - BEAT.wait) / BEAT.grow)),
      go = t > BEAT.wait;
    if (!go) due = 0;
    else if ((due -= dt) <= 0) {
      due = Math.max(due, -0.05) + lerp(BEAT.gap, x);
      hit = 1;
      snd.play('beat', lerp(BEAT.vol, x));
    }
    hit *= Math.exp(-dt * 11);
    arms += ((go && !still.matches ? 0.3 + 0.25 * x : 0) - arms) * (1 - Math.exp(-dt * 4));
    return { arms, hit };
  }

  Object.assign(Game, { tense });
})();
