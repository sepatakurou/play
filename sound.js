// 音：打球・足音・笛などはその場で合成し、客席の声は crowd-data.js（これも合成）。録音は使っていない
'use strict';
self.TakrawSound = (() => {
  const SR = 44100, TAU = Math.PI * 2, db = v => 10 ** (v / 20), cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  // n：帯域ごとの雑音 [Hz, 強さdB, 消える速さms, 立ち上がりms]、t：沈みこむ低い音 [始めHz, 終わりHz, 強さdB, 消える速さms]。spike と inside は実際の打球音の成分の割合に合わせた
  const BANG = {
    spike: { v: 5, len: .24, n: [[200, -14, 11], [315, -10, 8], [500, -15, 6], [800, -13, 4.5], [1250, -19, 3.6], [2000, -4, 3], [3150, -6, 3.2], [5000, -3, 2.6], [8000, -1, 2.3], [12500, -2, 2]], t: [[135, 62, -14, 30]] },
    inside: { v: 5, len: .18, n: [[315, -16, 8], [500, -9, 6], [800, -3, 4], [1250, 0, 3], [2000, -3, 2.4], [3150, -20, 2], [5000, -26, 1.8], [8000, -36, 1.4]], t: [[185, 185, -14, 13]] },
    thigh: { v: 3, len: .18, n: [[200, -4, 13], [350, 0, 9], [700, -5, 6], [1500, -13, 4], [3200, -22, 3]], t: [[150, 95, -6, 22]] },
    head: { v: 3, len: .18, n: [[220, -4, 11], [380, 0, 9], [700, -5, 6], [1400, -12, 4], [3200, -21, 2.5]], t: [[135, 128, -8, 17]] },
    sole: { v: 3, len: .16, n: [[400, -3, 8], [900, 0, 5], [1800, -5, 3.5], [4000, -13, 2.5]], t: [[160, 160, -13, 14]] },
    body: { v: 4, len: .3, n: [[160, -3, 20], [300, 0, 15], [650, -6, 8], [1500, -13, 5], [5000, -24, 16, 3]], t: [[125, 72, 0, 34]] },
    floor: { v: 4, len: .2, n: [[150, -3, 17], [250, 0, 14], [400, -4, 10], [750, -13, 6], [2200, -25, 3.5]], t: [[108, 108, -7, 20]] },
    step: { v: 6, len: .16, n: [[400, -4, 8, 1], [1500, -9, 4, 1], [5000, -17, 3, 1]], t: [[125, 78, 0, 15]] },
    land: { v: 4, len: .34, n: [[250, -4, 17, 1], [900, -11, 8], [3800, -20, 5]], t: [[92, 50, 0, 46]] },
    palm: { v: 4, len: .14, n: [[250, -9, 9], [900, -4, 5], [1800, 0, 3.6], [3600, -4, 2.4]], t: [[160, 100, -9, 18]] },
    boom: { v: 2, len: .4, n: [[180, -8, 24]], t: [[105, 44, 0, 62]] } };
  const band = (r, d, f, gain, tau, att) => { // 雑音に包みをかけてから帯域を切り出す
    const w = TAU * Math.min(f, SR * .42) / SR, al = Math.sin(w) / 2.9, a0 = 1 + al, b0 = al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0, g = gain * Math.sqrt(2400 / f) * 2.2, k = 1000 / (tau * SR), A = Math.max(1, (att || .15) * SR / 1000); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < d.length; i++) { const x = (r() * 2 - 1) * Math.min(1, i / A) * Math.exp(-i * k), y = b0 * (x - x2) - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; d[i] += y * g; } };
  const norm = (d, p = .95) => { let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); if (m) for (let i = 0; i < d.length; i++) d[i] *= p / m; const n = Math.min(d.length, 300); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; };
  const bang = (o, r) => { const d = new Float32Array(o.len * SR | 0), j = v => 1 + (r() * 2 - 1) * v; for (const [f, g, t, a] of o.n) band(r, d, f * j(.07), db(g + (r() * 2 - 1) * 1.5), t * j(.15), a);
    for (const [f0, f1, g, t] of o.t) { const q = j(.06), k = 1000 / (t * SR), G = db(g) * .9; let ph = 0; for (let i = 0; i < d.length; i++) { const e = Math.exp(-i * k); ph += TAU * q * (f1 + (f0 - f1) * e) / SR; d[i] += Math.sin(ph) * e * G * Math.min(1, i / 40); } } return norm(d); };
  // 笛：玉がころがって細かくふるえる「ピッ」
  const whistle = (r, L) => { const d = new Float32Array((L + .06) * SR | 0); let a = 0, b = 0, n = 0, n2 = 0; for (let i = 0; i < d.length; i++) { const t = i / SR, up = 1 - Math.exp(-t / .012), dn = cl((L + .045 - t) / .05), tr = Math.sin(TAU * 37 * t + Math.sin(TAU * 5.3 * t) * .7), f = (2350 + 520 * up) * (1 + .013 * tr) * (.94 + .06 * dn); a += TAU * f / SR; b += TAU * f * 1.083 / SR; n += ((r() * 2 - 1) - n) * .55; n2 += (n - n2) * .2; d[i] = up * dn ** 1.3 * (1 + .33 * tr) * (Math.sin(a) + .55 * Math.sin(b) + .13 * Math.sin(2 * a + .4) + (n - n2) * .3); } return norm(d); };
  const cord = r => { const d = new Float32Array(.32 * SR | 0); band(r, d, 3000, .5, 45, 7); band(r, d, 6500, .55, 55, 9); band(r, d, 1100, .35, 26, 3); for (let i = 0; i < 9; i++) { const e = new Float32Array(.03 * SR | 0), o = r() * .13 * SR | 0; band(r, e, 1500 + r() * 2500, .3 + r() * .4, 2.5); for (let k = 0; k < e.length; k++) d[o + k] += e[k]; } return norm(d); };
  const tape = r => bang({ len: .2, n: [[260, 0, 14], [600, -3, 9], [1500, -9, 5], [4500, -18, 12, 2]], t: [[118, 84, -2, 30]] }, r);
  const whoosh = r => { const L = .24, d = new Float32Array(L * SR | 0); let lp = 0, bp = 0; for (let i = 0; i < d.length; i++) { const x = i / d.length, e = Math.sin(Math.PI * x ** .8) ** 2.2, f = 2 * Math.sin(Math.PI * (320 + 900 * e) / SR), hp = (r() * 2 - 1) - lp - .8 * bp; bp += f * hp; lp += f * bp; d[i] = bp * e; } return norm(d); };
  const MAKE = { ...Object.fromEntries(Object.entries(BANG).map(([k, o]) => [k, [o.v, r => bang(o, r)]])), net: [3, cord], tape: [2, tape], whoosh: [3, whoosh], pip: [2, r => whistle(r, .2)], peep: [2, r => whistle(r, .55)], fweet: [1, r => whistle(r, 1.15)] };
  let seed = 7; const bank = {}, todo = Object.entries(MAKE).flatMap(([k, [n, f]]) => { bank[k] = []; return Array.from({ length: n }, () => () => bank[k].push(f(rng(++seed * 7919)))); }), prepare = (ms = 1e9) => { const t = performance.now(); while (todo.length && performance.now() - t < ms) todo.pop()(); return !todo.length; };

  // 大きさ（音ごとの基準、dB）と、体育館の響きへ送る量
  const LEVEL = { spike: [-.5, .3], inside: [-3.5, .26], thigh: [-5, .22], head: [-4, .24], sole: [-9, .22], body: [-4, .26], floor: [-6, .3], step: [-23, .16], land: [-13, .24], palm: [-15, .24], boom: [-7, .2], net: [-17, .16], tape: [-12, .24], whoosh: [-21, .1], pip: [-22, .5], peep: [-19, .5], fweet: [-18, .55] };
  const S = { on: false, ac: null, now: null, lite: false, log: null };
  let out, room, seats, calm, wild, clips = {}, ear = { x: -10, y: 3.7, z: 0, rx: 0, rz: 1 }, busy = 0, lastV = {};
  const toBuf = (ac, d) => { const b = ac.createBuffer(1, d.length, SR); b.copyToChannel(d, 0); return b; };
  // ac：音の出口。ふつうは AudioContext、点検では OfflineAudioContext
  S.open = (ac, lite) => {
    prepare(); S.ac = ac; S.lite = lite; S.now = () => ac.currentTime; const g = (v, to) => { const n = ac.createGain(); n.gain.value = v; n.connect(to); return n; };
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 10; lim.attack.value = .002; lim.release.value = .14; lim.connect(ac.destination); out = g(S.vol ?? 1, lim);
    const Z = ac.sampleRate /* 響きは端末の音の細かさに合わせる（違うと受け付けられない） */, n = (lite ? 1 : 1.5) * Z | 0, ch = lite ? 1 : 2, h = ac.createBuffer(ch, n, Z), r = rng(5); for (let c = 0; c < ch; c++) { const d = h.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const t = i / Z; lp += ((r() * 2 - 1) - lp) * (.75 * Math.exp(-t * 2.6) + .1); d[i] = t < .009 ? 0 : lp * Math.exp(-t * 4.6) * Math.min(1, (t - .009) / .02) * (1 - i / n); } for (let i = 0; i < 9; i++) d[(.009 + r() * .05) * Z | 0] += (r() < .5 ? -1 : 1) * (1.6 - i * .13); }
    room = ac.createConvolver(); room.buffer = h; room.connect(g(1, out)); seats = g(1, out);
    for (const k in bank) clips[k] = bank[k].map(d => d.getChannelData ? d : toBuf(ac, d));
    return Promise.all(Object.entries(self.TakrawCrowd || {}).map(async ([k, c]) => { const s = atob(c.d), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); clips[k] = [await ac.decodeAudioData(u.buffer)]; if (c.b) { const q = ac.createBufferSource(), v = g(0, seats); q.buffer = clips[k][0]; q.loop = true; q.loopStart = c.a; q.loopEnd = c.b; q.connect(v); q.start(0, c.a + Math.random() * (c.b - c.a)); if (k === 'murmur') calm = v; else wild = v; } })).then(() => { feel.set = null; }).catch(() => {});
  };
  // k：音の種類、v：強さ 0..1、p：鳴る場所、o：{rate, wait}
  S.play = (k, v = 1, p, o = {}) => {
    if (S.log) S.log.push([k, +v.toFixed(2)]); if (!S.on || !S.ac || !clips[k]?.length || (busy > 28 && !S.test) || v <= .01 || (S.ac.state !== 'running' && !S.test)) return; const ac = S.ac, L = clips[k]; let i = Math.random() * L.length | 0; if (L.length > 1 && i === lastV[k]) i = (i + 1) % L.length; lastV[k] = i;
    const n = ac.createBufferSource(), g = ac.createGain(), [lev, send] = LEVEL[k] || [0, 0]; let a = db(lev) * v, w = send, last = g, pan = 0; n.buffer = L[i]; n.playbackRate.value = (o.rate || 1) * (.96 + Math.random() * .08);
    if (p) { const x = p.x - ear.x, z = p.z - ear.z, y = (p.y || 0) - ear.y, d = Math.hypot(x, y, z); a *= cl(9 / (d + 2), .45, 1.5); w *= cl(d / 9, .6, 1.6); pan = cl((x * ear.rx + z * ear.rz) / (d + 3), -1, 1) * .75; }
    g.gain.value = a; n.connect(g); if (ac.createStereoPanner && pan) { last = ac.createStereoPanner(); last.pan.value = pan; g.connect(last); } last.connect(LEVEL[k] ? out : seats); if (w) { const q = ac.createGain(); q.gain.value = w; g.connect(q); q.connect(room); } busy++; n.onended = () => { busy--; }; n.start(S.now() + (o.wait || 0));
  };
  S.volume = v => { S.vol = v; if (out) out.gain.setTargetAtTime(v, S.now(), .12); };
  S.listen = (cam, V) => { V.setFromMatrixColumn(cam.matrixWorld, 0); ear.rx = V.x; ear.rz = V.z; ear.x = cam.position.x; ear.y = cam.position.y; ear.z = cam.position.z; };

  // ---- 体の動きから：足音・着地・手をつく音・脚が風を切る音・ボールのはね返り（毎秒 60 回）----
  let W = [], who = null, tick = 0, clock = 0, stAt = 0, oohAt = -9, heat = 0, by = 0;
  S.watch = (m, I) => {
    if (++tick & 3) return; clock += 1 / 60; if (who !== m) { who = m; W = m.all.map(() => ({ f: [{}, {}], h: [{}, {}], wh: 0 })); heat = 0; by = 0; }
    const b = m.ball, vy = b.v ? b.v.y : 0; if (by < -.3 && vy > 0 && b.p.y < .25 && (m.phase === 'rally' || m.phase === 'dead')) S.play('floor', cl(-by / 7, .05, 1) ** .8, b.p, { rate: 1.03 - cl(-by / 40, 0, .1) }); by = vy;
    m.all.forEach((p, n) => { const w = W[n], c = p.cur, vx = p.v?.x || 0, vz = p.v?.z || 0, sp = Math.hypot(vx, vz); let down = 0;
      for (let s = 0; s < 2; s++) { const i = I[s ? 'ankR' : 'ankL'], f = w.f[s], x = c[i], y = c[i + 1], z = c[i + 2]; if (f.y === undefined) { f.y = y; f.x = x; f.z = z; f.fall = 0; f.hi = 0; } const v = (y - f.y) * 60, q = Math.hypot(x - f.x, y - f.y, z - f.z) * 60, pos = { x, y, z }; f.fall = Math.min(f.fall * .8, v); f.hi = Math.max(f.hi, y);
        if (y < .105) { down++; if (f.hi > .125) { const drop = -f.fall, big = f.hi > .42 && drop > 1.6; if (big) S.play('land', cl(drop / 5, .3, 1), pos); if (clock - stAt > .035 || big) { stAt = clock; S.play('step', cl(.16 + drop * .16 + sp * .06, .1, 1), pos); } } f.hi = 0; }
        if (q > 10.5 && !(f.q > 10.5) && p.act && clock - w.wh > .8 && y > .3) { w.wh = clock; S.play('whoosh', cl(q / 18, .4, 1), pos, { rate: .85 + q / 60 }); } f.q = q; f.y = y; f.x = x; f.z = z; }
      for (let s = 0; s < 2; s++) { const i = I[s ? 'hanR' : 'hanL'], h = w.h[s], y = c[i + 1]; if (h.y === undefined) { h.y = y; h.hi = 0; h.fall = 0; } h.fall = Math.min(h.fall * .8, (y - h.y) * 60); h.hi = Math.max(h.hi, y); if (y < .075 && h.hi > .3) { const v = cl(-h.fall / 6, .2, 1); S.play('palm', v, { x: c[i], y, z: c[i + 2] }); if (-h.fall > 2.2) S.play('land', v * .6, { x: c[i], y, z: c[i + 2] }); h.hi = 0; } h.y = y; } });
  };

  // ---- 客席：ラリーが続くほど高まり、得点でわき、サーブの前は静まる ----
  const feel = (m, dt) => { if (!calm || !wild) return; const P = m.phase, R = P === 'rally', x = cl(heat); const a = P === 'throw' ? .07 : P === 'hold' ? .1 : P === 'dead' ? .16 : R ? .1 + .06 * x : .14, b = R ? .01 + .17 * x * x : P === 'dead' ? .08 : 0, t = S.now(); if (feel.set === null) { calm.gain.value = 0; wild.gain.value = 0; feel.set = 1; } calm.gain.setTargetAtTime(a, t, .5); wild.gain.setTargetAtTime(b, t, R ? .7 : 1.1); };
  S.frame = (m, dt) => { if (S.on && S.ac && (S.ft = (S.ft || 0) + dt) > .2) { S.ft = 0; feel(m, dt); } };
  const ooh = (v, wait = .12) => { if (clock - oohAt < 6) return; oohAt = clock; S.play('ooh', v, null, { wait }); };
  let lastSpike = -9, lastSide = 0;
  S.event = (e, m, demo) => { const v = e.speed ? cl(e.speed / 22) : 0;
    if (e.t === 'hit') { heat = Math.min(1, heat + (e.kind === 'attack' ? .14 : .07)); const strong = self.Takraw?.SPK?.[e.type] || e.type === 'serve' || e.kind === 'attack', at = e.hit || e.p;
      if (e.feint) S.play('sole', .8, at); else if (strong && e.type !== 'head') { S.play('spike', .4 + .75 * v ** 1.3, at, { rate: 1.06 - .12 * v }); if (e.type !== 'serve' && v > .45) S.play('boom', cl((v - .3) * 1.35), at); }
      else S.play(e.type === 'thigh' ? 'thigh' : e.type === 'head' ? 'head' : 'inside', .5 + .5 * v, at, { rate: .96 + .1 * v });
      if (e.kind === 'attack' && !e.feint) { lastSpike = clock; lastSide = e.side; } else if (clock - lastSpike < 1.4 && e.side !== lastSide && heat > .3) ooh(.22 + .22 * heat); }
    else if (e.t === 'block') { S.play('body', .95, m.ball.p); ooh(.42); heat = Math.min(1, heat + .15); }
    else if (e.t === 'body') S.play('body', cl(.2 + e.v / 22, .2, .8), m.ball.p);
    else if (e.t === 'net') { const s = +e.v || 4; S.play('net', cl(.3 + s / 18, .3, 1), e.p); if (e.p.y > 1.38) S.play('tape', cl(s / 14, .3, 1), e.p); }
    else if (e.t === 'netin') ooh(.45, .05);
    else if (e.t === 'hold') { heat = e.hot ? .45 : 0; if (e.hot) S.play('clap', .34, null, { wait: .15 }); S.play('pip', .75, { x: 0, y: 1.9, z: 4.4 }, { wait: .1 }); }
    else if (e.t === 'point') { const r = cl(.45 + e.rally * .05 + heat * .2, .45, 1), z = { x: 0, y: 1.9, z: 4.4 }; if (e.over && e.final === false) { S.play('fweet', .9, z, { wait: .15 }); S.play(demo || e.w === 0 ? 'cheer' : 'aah', demo || e.w === 0 ? .85 : .5, null, { wait: .25 }); S.play('clap', .5, null, { wait: 1 }); }
      else if (e.over) { S.play('peep', 1, z, { wait: .2 }); S.play('fweet', 1, z, { wait: .95 }); S.play('cheer', 1, null, { wait: .3 }); S.play('cheer', .7, null, { wait: 2.6, rate: .97 }); S.play('clap', .64, null, { wait: 2.2 }); }
      else { S.play('peep', 1, z, { wait: .12 }); if (demo || e.w === 0) { S.play('cheer', r * .7, null, { wait: .18 }); if (r > .7) S.play('clap', .4, null, { wait: 1.2 }); } else { S.play('aah', .22 + r * .28, null, { wait: .15 }); S.play('clap', .18 + r * .2, null, { wait: .7 }); } } }
  };
  S.prepare = prepare; S.bank = bank; S.SR = SR; S.time = () => clock; return S;
})();
