// 音を鳴らす土台：大きさ、左右、体育館の響き、客席の声
(() => {
  'use strict';
  const Sound = self.TakrawSound;
  const { SR, db, cl, rng, bank, prepare } = Sound; // sound/synth.js

  // 大きさ（音ごとの基準、dB）と、体育館の響きへ送る量
  const LEVEL = {
    spike: [-0.5, 0.3],
    smash: [-3, 0.42],
    inside: [-3.5, 0.26],
    thigh: [-5, 0.22],
    head: [-4, 0.24],
    sole: [-9, 0.22],
    body: [-4, 0.26],
    floor: [-6, 0.3],
    step: [-23, 0.16],
    thud: [-7, 0.1],
    grit: [-20, 0.05],
    land: [-13, 0.24],
    palm: [-15, 0.24],
    boom: [-7, 0.2],
    net: [-17, 0.16],
    tape: [-12, 0.24],
    whoosh: [-21, 0.1],
    pip: [-22, 0.5],
    peep: [-19, 0.5],
    fweet: [-18, 0.55],
    beat: [-10, 0.5],
    // ストリートに居合わせた数人（data/street-data.js）
    yay: [-4, 0.1],
    huh: [-9, 0.1],
    claps: [-7, 0.1],
  };
  // ストリートでは、大ぜいの歓声や拍手を、数人のものに替える。プレー中のどよめき（ooh）と手拍子（beat）は鳴らさず、声は点が決まったときだけ
  const FEW = { cheer: 'yay', aah: 'huh', clap: 'claps', ooh: null, beat: null };
  // ボタンの音（dB）。試合の音とは別の道で鳴らすので、一時停止で試合の音を消しているときも聞こえる
  const UI = { ui_tick: -18, ui_go: -17, ui_back: -18, ui_lock: -16, ui_coin: -18 };
  let ui;
  let out;
  let room;
  let echo; // 響きの量
  let seats;
  Sound.calm = undefined;
  Sound.wild = undefined;
  Sound.yard = undefined; // ストリートの、まわりの音（虫・小鳥・風・遠くのバイク）。人の声は入っていない
  let clips = {};
  const got = new Set(); // ほどき始めた客席の声（data/crowd-data.js など）
  let ear = { x: -10, y: 3.7, z: 0, rx: 0, rz: 1 };
  let busy = 0;
  let lastV = {};
  const toBuf = (ac, d) => {
    const b = ac.createBuffer(1, d.length, SR);
    b.copyToChannel(d, 0);
    return b;
  };
  // k の音。作るのは、始まったあとのタイトル画面で少しずつ（screen/game/boot.js）なので、できた分をここで鳴らせる形にする
  const clip = k => {
    const c = (clips[k] ||= []);
    for (const d of (bank[k] || []).slice(c.length)) c.push(toBuf(Sound.ac, d));
    return c;
  };

  // ac：音の出口。ふつうは AudioContext、点検では OfflineAudioContext
  Sound.open = (ac, lite) => {
    if (ac.startRendering) prepare(); // 点検では、全部そろえてから
    clips = {};
    got.clear();
    Sound.ac = ac;
    Sound.lite = lite;
    Sound.now = () => ac.currentTime;
    const g = (v, to) => {
      const n = ac.createGain();
      n.gain.value = v;
      n.connect(to);
      return n;
    };
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.knee.value = 6;
    lim.ratio.value = 10;
    lim.attack.value = 0.002;
    lim.release.value = 0.14;
    lim.connect(ac.destination);
    out = g(Sound.vol ?? 1, lim);
    ui = g(1, lim);
    const Z = ac.sampleRate /* 響きは端末の音の細かさに合わせる（違うと受け付けられない） */,
      n = ((lite ? 1 : 1.5) * Z) | 0,
      ch = lite ? 1 : 2,
      h = ac.createBuffer(ch, n, Z),
      r = rng(5);
    for (let c = 0; c < ch; c++) {
      const d = h.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / Z;
        lp += (r() * 2 - 1 - lp) * (0.75 * Math.exp(-t * 2.6) + 0.1);
        d[i] = t < 0.009 ? 0 : lp * Math.exp(-t * 4.6) * Math.min(1, (t - 0.009) / 0.02) * (1 - i / n);
      }
      for (let i = 0; i < 9; i++)
        d[((0.009 + r() * 0.05) * Z) | 0] += (r() < 0.5 ? -1 : 1) * (1.6 - i * 0.13);
    }
    room = ac.createConvolver();
    room.buffer = h;
    room.connect((echo = g(1, out)));
    Sound.setting(Sound.street);
    seats = g(1, out);
    return Sound.crowd();
  };

  // 客席の声など、ファイルから読む音（data/crowd-data.js・street-data.js）。遅れて届くので、届くたびに足す
  Sound.crowd = () => {
    const ac = Sound.ac;
    if (!ac) return Promise.resolve();
    return Promise.all(
      Object.entries(self.TakrawCrowd || {}).map(async ([k, c]) => {
        if (got.has(k)) return;
        got.add(k);
        const s = atob(c.d),
          u = new Uint8Array(s.length);
        for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
        const L = (clips[k] = [await ac.decodeAudioData(u.buffer)]);
        if (c.b) {
          const q = ac.createBufferSource(),
            v = ac.createGain();
          v.gain.value = 0;
          v.connect(seats);
          q.buffer = L[0];
          q.loop = true;
          q.loopStart = c.a;
          q.loopEnd = c.b;
          q.connect(v);
          q.start(0, c.a + Math.random() * (c.b - c.a));
          Sound[{ murmur: 'calm', tense: 'wild', street: 'yard' }[k]] = v;
        }
      })
    )
      .then(() => {
        Sound.feel.set = null;
      })
      .catch(() => {});
  };

  // k：音の種類、v：強さ 0..1、p：鳴る場所、o：{rate, wait}
  Sound.play = (k, v = 1, p, o = {}) => {
    if (Sound.street && k in FEW) k = FEW[k];
    if (!k) return;
    if (Sound.log) Sound.log.push([k, +v.toFixed(2)]);
    if (
      !Sound.on ||
      !Sound.ac ||
      !clip(k).length ||
      (busy > 28 && !Sound.test) ||
      v <= 0.01 ||
      (Sound.ac.state !== 'running' && !Sound.test)
    )
      return;
    const ac = Sound.ac,
      L = clips[k];
    let i = (Math.random() * L.length) | 0;
    if (L.length > 1 && i === lastV[k]) i = (i + 1) % L.length;
    lastV[k] = i;
    const n = ac.createBufferSource(),
      g = ac.createGain(),
      [lev, send] = LEVEL[k] || [0, 0];
    let a = db(lev) * v,
      w = send,
      last = g,
      pan = 0;
    n.buffer = L[i];
    n.playbackRate.value = (o.rate || 1) * (0.96 + Math.random() * 0.08);
    if (p) {
      const x = p.x - ear.x,
        z = p.z - ear.z,
        y = (p.y || 0) - ear.y,
        d = Math.hypot(x, y, z);
      a *= cl(9 / (d + 2), 0.45, 1.5);
      w *= cl(d / 9, 0.6, 1.6);
      pan = cl((x * ear.rx + z * ear.rz) / (d + 3), -1, 1) * 0.75;
    }
    g.gain.value = a;
    n.connect(g);
    if (ac.createStereoPanner && pan) {
      last = ac.createStereoPanner();
      last.pan.value = pan;
      g.connect(last);
    }
    last.connect(LEVEL[k] ? out : seats);
    if (w) {
      const q = ac.createGain();
      q.gain.value = w;
      g.connect(q);
      q.connect(room);
    }
    busy++;
    n.onended = () => {
      busy--;
    };
    n.start(Sound.now() + (o.wait || 0));
  };
  // ボタンの音。soon = 音を出せるようになった直後（最初の1回）で、まだ動きだしていなくても鳴らす
  let tapped = -1;
  Sound.tap = (k, soon) => {
    k = 'ui_' + k;
    const ac = Sound.ac,
      t = performance.now();
    // 1回押しただけで、ほかのボタンも続けて動くことがある。音は最初の1つだけ
    if (t - tapped < 60) return;
    tapped = t;
    if (Sound.log) Sound.log.push([k, 1]);
    if (!Sound.on || !ac || !clip(k).length || (ac.state !== 'running' && !soon && !Sound.test)) return;
    const n = ac.createBufferSource(),
      g = ac.createGain();
    n.buffer = clips[k][0];
    g.gain.value = db(UI[k]);
    n.connect(g);
    g.connect(ui);
    n.start(Sound.now());
  };
  // 会場：ストリート（true）では、響きを消し、足音を砂のうく地面の音に、点のときの歓声を数人の声に、審判の笛をなしにする
  Sound.setting = street => {
    Sound.street = !!street;
    if (echo) echo.gain.setTargetAtTime(street ? 0.12 : 1, Sound.now(), 0.1);
  };
  Sound.volume = v => {
    Sound.vol = v;
    if (out) out.gain.setTargetAtTime(v, Sound.now(), 0.12);
  };
  Sound.listen = (cam, V) => {
    V.setFromMatrixColumn(cam.matrixWorld, 0);
    ear.rx = V.x;
    ear.rz = V.z;
    ear.x = cam.position.x;
    ear.y = cam.position.y;
    ear.z = cam.position.z;
  };
})();
