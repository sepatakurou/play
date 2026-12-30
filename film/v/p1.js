// フォンク1：アタックのエディット（136 BPM）
(() => {
  const { S } = Film, E = Film.ease, seg = Film.seg, L3 = Film.lerp3, { clamp, lerp } = S, B = 60 / 136; let R0, SC = {}, cur = null;
  const dress = (id, f) => { if (cur !== id) { cur = id; f(); } }, team = (a, ua, ub) => a.forEach((n, i) => Film.wear(i, i < 3 ? ua : ub, n));
  const V = (a, b) => a.map((v, i) => v + b[i]);
  // 1つの技：n = 名前、h = 当たる秒、w = 主役の番号
  const T = [
    { n: 'dragon', k: 'fall', h: 1.81, ua: 'home', ub: 'neon', c: [[0.35, -1.15, 2.1], [0.15, -0.75, 1.9]], l: [-0.1, -0.35, 0], f: 50, r: [-0.1, 0.05], tint: ['#ff2a2a', 0.35] },
    { n: 'bear', k: 'roll', h: 1.77, ua: 'leaf', ub: 'sakura', c: [[-0.5, -2.1, -1.5], [-0.3, -2.0, -1.9]], l: [0, -0.35, 0], f: 58, r: [0.12, -0.05], tint: ['#27e07a', 0.3] },
    { n: 'tiger', k: 'quick', h: 2.85, ua: 'tiger', ub: 'weave', c: [[-0.1, -0.1, 2.6], [0.35, 0.05, 2.3]], l: [-0.1, -0.45, 0], f: 50, r: [0.05, -0.06], tint: ['#ffb020', 0.35] },
    { n: 'bear', k: 'slide', h: 1.77, ua: 'leaf', ub: 'home', c: [[-2.4, -1.2, 0.9], [-2.0, -1.35, 0.5]], l: [0.1, -0.35, 0], f: 52, r: [-0.08, 0.06], tint: ['#27e07a', 0.3] },
    { n: 'dragon', k: 'scis', h: 1.84, ua: 'sunset', ub: 'leaf', c: [[1.6, 0.15, 1.6], [1.45, 0.1, 1.2]], l: [-0.1, -0.6, 0], f: 56, r: [0.1, -0.02], tint: ['#ff5a2a', 0.35] },
    { n: 'elephant', k: 'roll', h: 1.77, ua: 'neon', ub: 'tiger', c: [[2.4, -0.45, -0.3], [1.7, -0.4, 0.05]], l: [-0.2, -0.5, 0.0], f: 54, r: [-0.05, 0.08], tint: ['#a84dff', 0.35] },
  ];
  const atk = (i, beats, hb, o = {}) => ({ d: beats * B, cues: [[0, 'whoosh', 0.35], [hb * B, 'spike', 0.55], [hb * B, 'boom', 0.55]], go(t, u) {
    const q = T[i]; dress('t' + i, () => team(q.n === 'elephant' ? ['crane', 'swallow', 'dragon', 'cat', 'bear', 'hawk'] : ['cat', 'crane', q.n, 'elephant', 'hawk', 'swallow'], q.ua, q.ub));
    const R = SC[q.n + q.k], d = t - hb * B, f = v => q.h + (o.slow ? Film.ramp(v, 0.075, 0.55) : Film.ramp(v)), s = f(d), C = Film.ballAt(R, q.h * 240).p, e = E.io(u), m = Film.six(R, s * 240, o.hide), b = Film.ballAt(R, s * 240);
    const p = V(C, L3(q.c[0], q.c[1], e)), l = V(C, q.l); if (d > 0) { l[0] += (b.p[0] - C[0]) * 0.12; l[1] += (b.p[1] - C[1]) * 0.12; l[2] += (b.p[2] - C[2]) * 0.12; }
    m[2].face = { angry: 1, squint: 0.3, open: 0.3 + 0.3 * E.out(d / 0.1) };
    return { men: m, ball: b, dt: Math.max(0.0005, f(d) - f(d - 1 / 30)), crowd: 0.8, light: [C[0], C[2], 4], cam: { p, l, f: q.f - 5 * E.out(d / 0.3) * (d > 0 ? 1 : 0), r: lerp(q.r[0], q.r[1], e) }, shake: d > 0 ? 1.4 * Math.exp(-d * 5) : 0.1, q, d }; } });
  const shots = [
    { d: 9 * B, cues: [[0, 'spike', 0.5], [3.70 - 3.0803, 'inside', 0.8], [5.16 - 3.0803, 'inside', 0.8], [8 * B, 'spike', 1], [8 * B, 'boom', 1], [6.98 - 3.0803, 'floor', 0.8]], // 切らない1本：8拍目 = アタック
      go(t, u) { dress('a', () => team(['swallow', 'crane', 'tiger', 'elephant', 'hawk', 'cat'], 'home', 'neon')); const s = 6.64 - 8 * B + t, k = E.io(seg(t, 0.3, 3.4)); return { men: Film.six(R0, s * 240), ball: Film.ballAt(R0, s * 240), crowd: 0.5, cam: { p: L3([-7.2, 2.25, -2.9], [-4.3, 1.7, -2.0], k), l: L3([-2.7, 1.3, -0.3], [-1.0, 1.75, 1.15], k), f: lerp(50, 50, k) }, shake: t > 8 * B ? 1.6 * Math.exp(-(t - 8 * B) * 5) : 0 }; } },
    atk(0, 2, 1), atk(1, 2, 1), atk(2, 2, 1),
    { d: B, cues: [[0, 'huh', 0.5]], go(t, u) { dress('g', () => team(['swallow', 'crane', 'tiger', 'elephant', 'hawk', 'cat'], 'home', 'neon')); const w = E.back(seg(t, 0, 0.12)), m = [null, null, null]; ['shock', 'gasp', 'shock'].forEach((q, i) => { const a = Film.pose(Film.lerpP(Film.Q.ready, { ...Film.Q[q], hp: 0.1 }, w), { x: 1.75, z: (i - 1) * 0.56, yaw: Math.PI - (i - 1) * 0.1 }); a.face = { raise: 1, open: [0.5, 0.8, 0.65][i], shut: -0.3 }; a.eye = [-1.5, 3, 0]; m.push(a); }); return { men: m, ball: null, crowd: 0.4, light: [1.7, 0, 3], cam: { p: [lerp(-0.5, -0.1, E.out(u)), 1.72, 0], l: [1.75, 1.5, 0], f: 56, r: 0.06 }, shake: 0.4 }; } },
    atk(3, 2, 1), atk(4, 2, 1), atk(5, 4, 2, { slow: 1 }),
    { d: 13.9 - 24 * B, cues: [[0, 'cheer', 0.35]], go(t) { return { black: '#050506' }; } }, // 題字
  ];
  const hits = [0, 8, 10, 12, 14, 17, 19, 22, 24], words = [[9, 'FALLING'], [11, 'ROLL'], [13, 'QUICK'], [16, 'SLIDE'], [18, 'SCISSORS'], [20, 'SEPAK']];
  Film.video = Film.make(shots, { cues: [[0, 'music:phonk1', 2.0, 13.9, 0, 0.7]],
    setup() { R0 = Film.play0(1068, 1, 7.6); for (const q of T) SC[q.n + q.k] = Film.scene(q.n, q.k, 3.6); for (const s of shots) if (!s.over) { const g0 = s.go; s.go = function (...a) { const st = g0.apply(this, a); st.grade = x => look(x, st); return st; }; } },
    over(x, t) { const b = t / B, n = Math.round(t * 30);
      if (b < 8) { Film.bars(x, 1); Film.text(b < 4 ? 'รอจังหวะ...' : 'รออีกนิด...', 540, 1520, 110, { t: b < 4 ? t - 0.25 : t - 4 * B, end: b < 4 ? 4 * B - 0.25 : 4 * B, w: 700, line: 14 }); }
      else if (b < 24) { Film.bars(x, 1 - E.out((b - 8) / 0.4)); const j = b - 8; if (b < 9) { Film.fill(x, '#fff', 0.9 - (t - 8 * B) * 6); Film.lines(x, 0.8 * (1 - seg(j, 0.4, 1)), 620, 800, '#fff', 420, 1 + (n >> 1)); Film.text('ฟาด!!', 540, 1500, 260, { t: t - 8 * B, w: 900, rot: -0.07, fill: '#fff', stroke: '#e01020', line: 40 }); }
        for (const h of hits) if (b >= h && h > 8 && h < 24) { const q = (b - h) * B; Film.fill(x, '#fff', 0.55 - q * 6); if (q < 0.4) Film.lines(x, 0.6 * (1 - q / 0.4), 540, 880, '#fff', 480, 1 + (n >> 1)); }
        const w = words.filter(q => b >= q[0]).pop(); if (w && !(b >= 15 && b < 16)) { const q = b - w[0], hb = w[0] === 20 ? 2 : 1, on = q >= hb, k = 1 + 0.12 * Math.exp(-(q - hb) * 8) * (on ? 1 : 0); Film.big(x, w[1], 1640, 300, { w: w[1].length < 6 ? 820 : 1000, stroke: '#fff', lw: 5, fill: on ? '#fff' : null, a: on ? 0.95 : 0.5, k }); } }
      if (b >= 24) { const q = t - 24 * B; Film.fill(x, '#fff', 0.8 - q * 5); Film.title(x, q - 0.05, 860); } } });
  const look = (x, st) => { const t = st.t, b = t / B, n = Math.round(t * 30), pulse = b < 8 ? 0 : 0.035 * Film.onBeats(b, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23], 4), h = Film.onBeats(b, hits, 3.2) * (b >= 8 ? 1 : 0), sh = 16 * h; const intro = b < 8;
    Film.fxLook(x, { n, sat: intro ? 0.12 : 0.95, con: intro ? 1.2 : 1.32, bri: intro ? 0.9 : 1.02, tint: intro ? ['#3a5a8a', 0.4] : st.q?.tint || ['#ff2a2a', 0.3], zoom: 0.03 + pulse + 0.03 * h, dx: sh * Math.sin(n * 2.7), dy: sh * Math.cos(n * 3.9), split: intro ? 0 : 4 + 22 * h, vig: intro ? 0.7 : 0.6 }); };
})();
