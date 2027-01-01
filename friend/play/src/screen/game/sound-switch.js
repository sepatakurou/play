// 音の入り切り。消したかどうかは次に開いたときも覚えている
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { LITE } = Game; // screen/game/stage.js

  // ---- 音：遊び始めると鳴る。ボタンで消せて、次に開いたときも覚えている ----
  const snd = self.TakrawSound;
  const sb = $('#sound');
  const pref = {
    get off() {
      try {
        return localStorage.getItem('takraw-mute') === '1';
      } catch (x) {
        return false;
      }
    },
    set off(v) {
      try {
        localStorage.setItem('takraw-mute', v ? '1' : '0');
      } catch (x) {}
    },
  };

  function sound(on) {
    if (on && !snd.ac) {
      try {
        // 聞いている音楽を止めず、マナーモードに従う
        if (navigator.audioSession) navigator.audioSession.type = 'ambient';
        snd.open(new (self.AudioContext || self.webkitAudioContext)({ latencyHint: 'interactive' }), LITE);
      } catch (x) {
        on = false;
      }
    }
    snd.on = on;
    snd.music();
    sb.setAttribute('aria-pressed', on);
    sb.setAttribute('aria-label', (sb.lastElementChild.textContent = T(on ? '音を消す' : '音を出す')));
    const a = snd.ac;
    if (a) (on && !document.hidden ? a.resume() : a.suspend())?.catch?.(() => {});
  }

  sb.addEventListener('click', () => {
    sb.blur();
    pref.off = snd.on;
    sound(!snd.on);
    snd.tap('tick', true);
  });

  // ボタンを押したときの音：はじめる・決める（go）、もどる・とじる（back）、まだ使えないもの（lock）、コインでもらう（coin）、そのほか（tick）。
  // 試合中の操作ボタン（#pad）には付けない
  const GO =
    '#go, #mini, #prac, #dress, #conf, #day, #modes button, #games button, #drills button, #reel, .act .sub:not(#alt)';
  const voice = b =>
    b.matches('.lock') || b.querySelector('em')?.textContent === T('開発中')
      ? 'lock'
      : b.matches('#back, #alt, [data-k="end"]')
        ? 'back'
        : b.id === 'go' && $('#menu').dataset.mode === 'shop'
          ? 'coin'
          : b.matches(GO)
            ? 'go'
            : 'tick';
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest?.('button, summary');
      if (b && b !== sb && !b.disabled && !b.closest('#pad')) snd.tap(voice(b));
    },
    true
  );

  // 端末によっては、指を離したときにだけ音を始められる
  for (const t of ['pointerup', 'touchend', 'click', 'keydown'])
    addEventListener(
      t,
      () => {
        if (snd.on && snd.ac && snd.ac.state !== 'running' && !document.hidden)
          snd.ac.resume()?.catch?.(() => {});
      },
      { capture: true, passive: true }
    );
  document.addEventListener('visibilitychange', () => {
    const a = snd.ac;
    if (a) (document.hidden || !snd.on ? a.suspend() : a.resume())?.catch?.(() => {});
  });

  Object.assign(Game, { snd, pref, sound });
})();
