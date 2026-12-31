// ホームなど、試合のないときに流れる曲：app/song-1.mp3 と app/song-2.mp3（作者のオリジナル）を、かわるがわる流す
// 曲は、流しながら少しずつ読む（全部をひろげて持つと、1曲で60MBになり、スマホには重い）
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const SONGS = ['app/song-1.mp3', 'app/song-2.mp3'];
  const LOUD = 0.5;
  let el = null,
    gain = null,
    asked = 0,
    want = 0,
    bad = 0, // 続けて読めなかった数
    rest = 0;

  const play = () => el.play()?.catch?.(() => {}); // 指でさわる前などで断られたら、つぎにさわったとき（wake）に流す

  // つぎの曲に替える。どちらを流したかは覚えておき、つぎに開いたときは、もう1曲のほうから始める
  function turn() {
    const key = takrawKey('song');
    let i = 0;
    try {
      i = localStorage.getItem(key) === '0' ? 1 : 0;
      localStorage.setItem(key, i);
    } catch (x) {
      i = el.src.endsWith(SONGS[0]) ? 1 : 0;
    }
    el.src = SONGS[i];
  }

  function open(ac) {
    el = new Audio();
    el.crossOrigin = 'anonymous';
    gain = ac.createGain();
    gain.gain.value = 0;
    ac.createMediaElementSource(el).connect(gain);
    gain.connect(ac.destination);
    el.addEventListener('playing', () => (bad = 0));
    el.addEventListener('ended', () => {
      turn();
      if (want) play();
    });
    // 読めなかったら、もう1曲をためす。どちらもだめなら、つぎに画面が変わるまで待つ
    el.addEventListener('error', () => {
      if (++bad >= SONGS.length) return;
      turn();
      if (want) play();
    });
    turn();
  }

  // 流す大きさ v（0 で止める。無ければ前と同じ）。止めたあとは、続きから流す。Sound.noMusic = 設定で消している
  Sound.music = v => {
    if (v !== undefined) asked = v;
    const ac = Sound.ac,
      off = !Sound.on || document.hidden;
    want = off || Sound.noMusic ? 0 : asked;
    if (!ac || (!el && !want)) return;
    if (!el) open(ac);
    clearTimeout(rest);
    gain.gain.setTargetAtTime(want * LOUD, Sound.now(), want ? 0.5 : 0.25);
    if (off) el.pause();
    else if (!want) rest = setTimeout(() => el.pause(), 1200);
    else {
      if (el.error) {
        bad = 0;
        turn();
      }
      if (el.paused) play();
    }
  };
  // 端末に止められていたら、流しなおす
  Sound.wake = () => want && el?.paused && !el.error && play();
})();
