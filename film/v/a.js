// A：背中でブロック → 顔面 → 気絶
(() => {
  const { S } = Film, E = Film.ease, seg = Film.seg, L3 = Film.lerp3, { clamp, lerp, smooth } = S, PI = Math.PI;
  let R;
  const Y = { size: 104, y: 1560 };
  const cry = { open: 0.62, shut: 0.95, worry: 1, frown: 0.4, squint: 0.5 };
  const say = (s, t, end, o = {}) => Film.text(s, 540, o.y ?? Y.y, o.size ?? Y.size, { t, end, ...o });
  // 倒れた人のまわりの2人と、ネットのむこうで手を合わせる3人
  const V0 = q => [q[0], q[1] + 0.03, q[2]];
  const wai = (t, k, x = 0.44, zz = 0.68, y = 0) => [0, 1, 2].map(i => {
    const n = i + 3, z = (i - 1) * zz, b = Math.max(0, Math.sin(t * 3.1 + i * 1.1)) ** 2, P = Film.shakeP(Film.lerpP({ ...Film.Q.wai, sp: 0.16, hp: 0.12, H2: undefined, HL: V0(Film.Q.wai.HL), HR: V0(Film.Q.wai.HR) }, { ...Film.Q.wai, sp: 0.34, hp: 0.2 }, b), t, i, 0.7, 4.2), h = Film.ha(t, i, 4.2);
    const a = Film.pose(P, { y, x: x + (i === 1 ? 0.0 : 0.09), z, yaw: PI + (i - 1) * 0.16 });
    a.face = { smile: 0.95, worry: 1, open: 0.2 + 0.34 * h.k * k, squint: 0.4, shut: i === 1 ? 0.1 + 0.5 * b : 0.25 * b }; return a;
  });
  const VX = -1.55, VZ = 0.25;
  Film.video = Film.make([
    { // 1. 切らずに見せる：相手のレシーブ → トス → アタック → 背中でブロック
      d: 3.45, cues: [[0.05, 'inside', 0.6], [1.22, 'inside', 0.7], [2.5, 'whoosh', 0.5], [2.71, 'spike', 1], [2.82, 'body', 1.2], [2.84, 'boom', 0.9], [2.95, 'cheer', 0.55], [3.36, 'floor', 0.6]],
      go(t, u) { const i = (3.5 + t) * 240, b = Film.ballAt(R, i), k = smooth(u * 1.15); return { men: Film.six(R, i), ball: b, dt: 1 / Film.fps, crowd: 0.35, cam: { p: L3([-5.0, 2.35, 1.9], [-3.6, 1.95, 1.55], k), l: L3([1.3, 1.65, 0], [0.5, 1.7, 0.12], k), f: lerp(50, 44, k) }, shake: Math.max(0, 1 - (t - 2.82) / 0.35) * (t > 2.82 ? 0.7 : 0) }; },
      over(x, t) { say('บล็อกด้วยหลัง\nเจ็บไหม?', t - 0.1, 2.5, { y: 1500, size: 118 }); } },
    { // 2. スローで背中に
      d: 2.5, cues: [[0.0, 'slow', 0.8], [0.95, 'body', 1.3, 0.7], [0.96, 'boom', 1.2, 0.8], [0.97, 'spike', 0.5, 0.6]],
      go(t, u, dt) { const T = t < 0.9 ? 6.17 + t * 0.165 : 6.3185 + (t - 0.9) * 0.1, i = T * 240, b = Film.ballAt(R, i), h = seg(t, 0.92, 1.05); const m = Film.six(R, i, [0, 1, 3, 5]); m[2].face = Film.mixFace({ squint: 0.6, angry: 0.7 }, { ...cry, shut: 1 }, h); m[2].eye = [-3, 1.4, 0]; return { men: m, ball: b, dt: dt * 0.14, crowd: 0.6, cam: { p: L3([-1.75, 1.5, 1.7], [-1.5, 1.45, 1.42], u), l: [-0.24, 1.64, 0], f: 41 }, shake: t > 0.93 ? 1.6 * Math.exp(-(t - 0.93) * 4) : 0, light: [0, 0, 4] }; },
      over(x, t) { const q = t - 0.93; if (q > 0) { Film.lines(x, 0.85 * (1 - seg(q, 0.35, 0.8)), 620, 820, '#fff', 380, 1 + Math.floor(q * 15)); Film.fill(x, '#fff', 0.75 - q * 9); if (q < 1.2) { Film.burst(x, 560, 1440, 330, q); Film.text('ปึ้ก!!', 560, 1435, 200, { t: q, rot: -0.1, fill: '#e3261b', stroke: '#fff', line: 26, w: 900, pop: true }); } } } },
    { // 3. 点は取ったけど…
      d: 3.0, cues: [[0.0, 'peep', 0.6], [0.05, 'cheer', 0.5], [0.95, 'boing', 0.7], [1.05, 'ouch', 0.9], [1.05, 'aah', 0.3]],
      go(t, u) { const P = Film.track([[0, { ...Film.Q.stand, h: 0.9, HR: [0.12, 0.42, 0.12], HL: [0.1, -0.25, 0.3], cR: 1.1, cL: 1.1, eR: [1, 0.2, 0], hp: 0.1 }], [0.55, { h: 0.88 }], [0.8, { h: 0.9, sp: -0.02 }], [1.05, { ...Film.Q.backpain, h: 0.9, sp: -0.45, hp: 0.65 }], [1.45, { ...Film.Q.backpain }], [1.75, { ...Film.Q.ouch }], [2.2, { ...Film.Q.ouch, h: 0.68, sp: 0.62, hr: -0.15, tw: 0.15 }], [2.6, { ...Film.Q.backpain, h: 0.8, sr: 0.12 }], [3, { ...Film.Q.backpain, h: 0.8, sr: -0.08 }]])(t);
        const hop = t > 1.05 ? Math.abs(Math.sin((t - 1.05) * 9)) * 0.045 * Math.exp(-(t - 1.05) * 0.6) : 0; const a = Film.pup({ ...P, x: -1.3, z: 0.1, yaw: PI, y: hop, FL: [P.FL[0], hop * 1.5, 0, P.FL[3], 0] });
        const w = seg(t, 0.85, 1.08), tr = t > 1 ? 0.12 * Math.sin(t * 47) : 0; a.face = Film.mixFace({ smile: 1, open: 0.45, squint: 0.4 }, { ...cry, open: 0.7 + tr }, w); a.eye = [-4, 1.5, 0];
        const m = [Film.pose('stand', { x: -4, z: 2, yaw: 0 }), null, a]; m[0] = null; m[3] = Film.pose('stand', { x: 4.2, z: 0, yaw: PI }); m[4] = Film.pose('peer', { x: 1.2, z: 1.0, yaw: PI }); m[5] = Film.pose('stand', { x: 2.1, z: -0.9, yaw: PI });
        return { men: m, ball: null, crowd: 0.55, cam: { p: [lerp(-3.55, -3.0, E.io(u)), 1.5, 0.1 - 0.25 * u], l: [-1.2, lerp(1.32, 1.4, u), 0.05], f: 42 }, shake: t > 1.0 ? 0.8 * Math.exp(-(t - 1) * 3) : 0, light: [-1, 0, 6] }; },
      over(x, t) { say('ได้แต้ม!', t - 0.08, 0.8, { fill: '#ffd21f' }); if (t > 1.02) { Film.lines(x, 0.6 * (1 - seg(t, 1.3, 1.8)), 540, 760, '#fff', 470, 1 + Math.floor(t * 15)); say('โอ๊ยยยยย!!', t - 1.05, 9, { size: 150, rot: -0.05 + 0.02 * Math.sin(t * 50), fill: '#ff4a3d', stroke: '#fff', line: 22, w: 900 }); } } },
    { // 4. 一人称：顔面に
      d: 2.35, cues: [[0.0, 'heart', 0.8], [0.55, 'heart', 0.9], [0.98, 'spike', 0.9, 0.7], [1.0, 'slow', 0.9], [2.2, 'body', 1.5, 0.8], [2.2, 'boom', 1.5, 0.8]],
      go(t, u, dt) { const T = t < 0.95 ? 5.72 + 0.49 * (t / 0.95) : 6.21 + (t - 0.95) * 0.12, i = T * 240, eye = [VX - 0.3, 1.6, VZ], c = Film.ballAt(R, 6.208 * 240).p, w = clamp((t - 0.95) / 1.27, 0, 1), e = w ** 1.5; const b = Film.ballAt(R, i); if (t >= 0.95) { b.p = [lerp(c[0], eye[0] + 0.1, e), lerp(c[1], eye[1] + 0.0, e) + 0.12 * Math.sin(PI * e), lerp(c[2], eye[2], e)]; const a = t * 5; b.q = [Math.sin(a / 2) * 0.5, Math.sin(a / 2) * 0.3, Math.sin(a / 2) * 0.81, Math.cos(a / 2)]; }
        const m = Film.six(R, i, [0, 1, 2]); m[4].face = { angry: 1, open: t > 0.75 ? 0.5 : 0.1, squint: 0.3 }; const l = t < 0.95 ? [1.2, lerp(1.6, 2.15, seg(t, 0, 0.9)), lerp(0.2, 0.42, seg(t, 0, 0.9))] : L3([1.2, 2.15, 0.42], [1.2, 1.75, 0.3], w);
        return { men: m, ball: b, dt: t < 0.95 ? dt * 0.5 : dt * 0.12, crowd: 0.7, cam: { p: eye, l, f: lerp(58, 50, w), r: 0.02 * Math.sin(t * 3), n: 0.02 }, hand: 1.2, shake: 0.35 * w, light: [0.5, 0, 4], black: t > 2.24 ? '#fff' : null }; },
      over(x, t) { say('ยังไม่ทันหายเจ็บ...', t - 0.08, 1.0, { size: 100 }); const w = seg(t, 1.1, 2.2); if (w > 0 && t < 2.24) { Film.lines(x, 0.75 * w, 540, 960, '#fff', 520 - 120 * w, 1 + Math.floor(t * 20)); Film.vig(x, 0.55 * w, '120,0,0'); } } },
    { // 5. まっくら → うす目 → 3人が手を合わせて、心配そうに笑う → うしろへ倒れる
      d: 4.3, cues: [[0.0, 'ring', 0.8], [0.9, 'laugh3', 0.75], [3.35, 'whoosh', 0.8, 0.7], [3.95, 'land', 1.2]],
      go(t, u) { const f = E.in(seg(t, 3.15, 3.95)), sw = Math.exp(-t * 0.3), m = [null, null, null, ...wai(t, 1, 0.36, 0.39, 0.1)]; const p = [-2.0 - 0.5 * f, lerp(1.93, 0.3, f), 0.02]; const d = -0.2 + 1.75 * f;
        return { men: m, ball: null, crowd: 0.35, cam: { p, l: [p[0] + 2 * Math.cos(d), p[1] + 2 * Math.sin(d), 0.04 * Math.sin(t * 1.4)], f: lerp(56, 44, E.io(seg(t, 0.8, 2.0))) + 14 * f, r: 0.1 * Math.sin(t * 1.7) * sw + 0.22 * f }, hand: 2.5, black: t < 0.42 ? true : t > 3.97 ? true : null, light: [0, 0, 4],
          grade: x => { const cv = Film.cv, k = Math.max(0, 1 - (t - 0.42) / 0.95), o = 26 * Math.sin(t * 2.2) * (0.35 + k) + 60 * f; const bl = 14 * k + 0.4 + 6 * f; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.filter = `blur(${bl * Film.W / 1080}px)`; x.drawImage(cv, 0, 0); x.filter = 'none'; x.globalAlpha = 0.12 + 0.33 * Math.min(1, k * 2 + f); x.drawImage(cv, (o * Film.W) / 1080, 0); x.restore(); Film.vig(x, 0.45 + 0.3 * f); } }; },
      over(x, t) { const lid = t < 0.42 ? 0 : t < 0.75 ? 0.35 * Math.sin((PI * (t - 0.42)) / 0.33) : t < 1.1 ? seg(t, 0.75, 1.1) : t < 3.6 ? 1 : 1 - seg(t, 3.6, 3.95); const h = 1050 * (1 - E.io(lid)); x.fillStyle = '#000'; if (h > 1) { x.beginPath(); x.ellipse(540, -300, 1100, 300 + h, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(540, 2220, 1100, 300 + h, 0, 0, 7); x.fill(); }
        if (t < 0.42) { Film.burst(x, 540, 930, 420 * (1 + 0.1 * Math.sin(t * 60)), t + 0.05, '#fff', '#e3261b', 5); Film.text('ผัวะ!!', 540, 925, 260, { t: t + 0.05, rot: -0.1, fill: '#e3261b', stroke: '#101215', line: 30, w: 900 }); } say('ขอโทษน้าาา\n5555', t - 1.05, 2.2, { y: 1480, size: 128 }); } },
    { // 6. 気絶と星 → おわりの題字
      d: 5.4, cues: [[0.0, 'birds', 0.7], [0.1, 'aah', 0.35], [1.0, 'laugh3', 0.35], [2.1, 'title', 1]],
      go(t, u) { const x0 = -1.75, tw = Math.max(0, Math.sin(t * 9)) * Math.exp(-t * 1.2) * 0.06, br = 0.5 + 0.5 * Math.sin(t * 2.2); const a = Film.pose('lie', { x: x0, z: VZ, yaw: 0, br: br * 0.8, hy: 0.12 + 0.05 * Math.sin(t * 1.1), hr: 0.12, FL: [0.26, 0.02 + tw, 0.85, 0.5, 1.15] }); a.face = { shut: 1, open: 0.42 + 0.06 * br, worry: 0.8 }; const hd = Film.get(a.F, 'hea');
        const p1 = Film.pose('peer', { x: x0 - 0.35, z: VZ + 0.92, yaw: -PI / 2 - 0.45, hp: 0.05, sr: 0.03 * Math.sin(t * 2) }), p2 = Film.pose('head', { x: x0 + 0.1, z: VZ - 0.95, yaw: PI / 2 + 0.45, hp: -0.5, sp: 0.25, sr: 0.05 * Math.sin(t * 4.1) }); p1.face = { open: 0.35, worry: 1, raise: 0.4 }; p2.face = { open: 0.55, worry: 1, raise: 0.6, shut: -0.2 }; p1.eye = p2.eye = [hd.x, hd.y, hd.z]; a.eye = [hd.x, 5, hd.z];
        const k = E.io(clamp(t / 3.2, 0, 1)); return { men: [p1, p2, a, ...wai(t, 0.7, 0.42, 0.62)], ball: { p: [x0 - 0.95, S.R, VZ - 0.75], q: [0.2, 0.3, 0.1, 0.92] }, crowd: 0.3, light: [-1.5, 0, 4], cam: { p: L3([hd.x - 1.5, 1.75, VZ + 0.05], [hd.x - 1.95, 2.05, VZ + 0.05], k), l: L3([hd.x + 0.8, 0.62, VZ], [hd.x + 1.1, 0.72, VZ], k), f: 58 }, world: () => Film.stars([hd.x - 0.02, hd.y + 0.2 + 0.02 * Math.sin(t * 3), hd.z], t, E.back(t / 0.4), 0.24) }; },
      over(x, t) { say('น็อก!!', t - 0.15, 1.75, { y: 800, size: 210, fill: '#ffd21f', w: 900 }); Film.title(x, t - 2.1, 470); Film.note(x); } },
  ], { cues: [[0, 'bed:murmur', 0.8, 21], [0, 'music:sneak', 0.9, 2.8], [10.95, 'pop', 0.01], [15.6, 'music:happy', 0.55, 5.4, 0, 1.2]], setup() { R = Film.play(32, 0, 7.6); ['swallow', 'cat', 'tiger', 'elephant', 'bear', 'hawk'].forEach((n, i) => Film.wear(i, i < 3 ? 'home' : 'neon', n)); } });
})();
