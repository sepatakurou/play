// 撮影用の道具（ゲームの写しの上で動く）
(() => {
  const S = Takraw, G = TakrawGame, T3 = THREE, I = S.IDX, N = S.FRAME;
  const { V, add, sub, mul, dot, cross, len, norm, mix, perp, UP, dirOf, rightOf, clamp, lerp, smooth } = S;
  const Film = (self.Film = { S, G, T3 });
  const put = (o, n, v) => { const i = I[n]; o[i] = v.x; o[i + 1] = v.y; o[i + 2] = v.z; };
  const get = (o, n) => { const i = I[n]; return V(o[i], o[i + 1], o[i + 2]); };
  Object.assign(Film, { put, get });
  // ---- 姿勢の部品 ----
  const Z = {
    x: 0, z: 0, yaw: 0, y: 0, h: 0.915, pit: 0, rol: 0, sp: 0.05, sr: 0, tw: 0, hp: 0, hy: 0, hr: 0,
    HL: [0.09, -0.5, 0.06], HR: [0.09, -0.5, 0.06], eL: [0.5, -0.3, -0.8], eR: [0.5, -0.3, -0.8],
    FL: [0.13, 0, 0, 0.2, 0], FR: [0.13, 0, 0, 0.2, 0], kL: [0.15, 0, 1], kR: [0.15, 0, 1],
    cL: 0.4, cR: 0.4, oL: 0.1, oR: 0.1, gL: [0, 0, 1, 0, 0, 0, 1], gR: [0, 0, 1, 0, 0, 0, 1],
    br: 0, tL: [0, 0, 0, 0], tR: [0, 0, 0, 0],
  };
  Film.Z = Z;
  const flat = P => { const o = []; for (const k in Z) Array.isArray(Z[k]) ? o.push(...P[k]) : o.push(P[k]); return o; };
  const unflat = a => { const P = {}; let i = 0; for (const k in Z) Array.isArray(Z[k]) ? (P[k] = Z[k].map(() => a[i++])) : (P[k] = a[i++]); return P; };
  // 鍵となる姿勢の並び [[秒, {変える所}], ...] → 時刻の姿勢（行きすぎない補間）
  Film.track = keys => {
    let c = { ...Z };
    const K = keys.map(([t, p]) => { c = { ...c, ...p }; return [t, flat(c)]; });
    return t => {
      const n = K.length;
      if (t <= K[0][0]) return unflat(K[0][1]);
      if (t >= K[n - 1][0]) return unflat(K[n - 1][1]);
      let i = 0; while (t > K[i + 1][0]) i++;
      const [t0, a] = K[i], [t1, b] = K[i + 1], T = t1 - t0, s = (t - t0) / T;
      return unflat(a.map((v, q) => {
        const d = (b[q] - v) / T;
        const m = j => {
          if (j <= 0 || j >= n - 1) return 0;
          const dl = (K[j][1][q] - K[j - 1][1][q]) / (K[j][0] - K[j - 1][0]), dr = (K[j + 1][1][q] - K[j][1][q]) / (K[j + 1][0] - K[j][0]);
          return dl * dr <= 0 ? 0 : (2 * dl * dr) / (dl + dr);
        };
        return S.herm1(v, m(i), b[q], m(i + 1), T, s);
      }));
    };
  };
  const ik = (a, b, la, lb, pole, mx) => {
    let d = sub(b, a), l = len(d); const M = mx || la + lb - 0.002;
    if (l > M) { d = mul(d, M / l); l = M; b = add(a, d); }
    if (l < 0.09) { d = l > 1e-4 ? mul(d, 0.09 / l) : V(0, -0.09, 0); l = 0.09; b = add(a, d); }
    const n = mul(d, 1 / l), x = clamp((la * la - lb * lb + l * l) / (2 * l), -la, la), y = Math.sqrt(Math.max(0, la * la - x * x));
    return [add(add(a, n, x), perp(pole, n), y), b];
  };
  Film.ik = ik;
  // 姿勢 → 骨の位置。base があれば腰と脚はそのまま使い、上半身だけ作る
  Film.pup = (P, base, w = 1) => {
    const o = new Float32Array(N), yaw = P.yaw;
    let f0 = dirOf(yaw), r0 = rightOf(f0);
    let u, f, r, c0;
    if (base) {
      f = get(base, 'pelF'); r = norm(sub(get(base, 'hipR'), get(base, 'hipL'))); u = norm(cross(r, f)); f = norm(cross(u, r));
      c0 = mul(add(get(base, 'hipL'), get(base, 'hipR')), 0.5);
      f0 = norm(V(f.x, 0, f.z)); r0 = rightOf(f0);
    } else {
      f = f0; u = UP; r = r0;
      { const a = P.pit, f1 = add(mul(f, Math.cos(a)), u, -Math.sin(a)), u1 = add(mul(u, Math.cos(a)), f, Math.sin(a)); f = f1; u = u1; }
      { const a = P.rol, r1 = add(mul(r, Math.cos(a)), u, -Math.sin(a)), u1 = add(mul(u, Math.cos(a)), r, Math.sin(a)); r = r1; u = u1; }
      let h = P.h;
      const feet = ['L', 'R'].map((c, i) => { const q = P['F' + c], s = i ? 1 : -1; return add(add(V(P.x, P.y + S.ANK + q[1], P.z), r0, s * q[0]), f0, q[2]); });
      if (Math.abs(P.pit) < 0.6) feet.forEach((p, i) => { const hp = add(V(P.x, 0, P.z), r, (i ? 1 : -1) * S.HIPW), d = Math.hypot(p.x - hp.x, p.z - hp.z); if (P['F' + 'LR'[i]][1] < 0.02) h = Math.min(h, p.y - P.y + Math.sqrt(Math.max(0.01, 0.868 ** 2 - d * d)) - r.y * (i ? 1 : -1) * S.HIPW); });
      c0 = V(P.x, h + P.y, P.z);
      ['L', 'R'].forEach((c, i) => {
        const s = i ? 1 : -1, q = P['F' + c], hip = add(c0, r, s * S.HIPW), k = P['k' + c], pole = add(add(mul(r, s * k[0]), u, k[1]), f, k[2]);
        const [kn, an] = ik(hip, feet[i], S.THIGH, S.SHIN, pole);
        const ty = yaw + s * q[3], a = dirOf(ty), cp = Math.cos(q[4]), sn = Math.sin(q[4]);
        put(o, 'hip' + c, hip); put(o, 'kne' + c, kn); put(o, 'ank' + c, an);
        put(o, 'a' + c, add(mul(a, cp), UP, sn)); put(o, 'u' + c, add(mul(UP, cp), a, -sn));
      });
    }
    const pel = add(c0, u, 0.05);
    // 背骨：腰から胸へ、前かがみと横まげ
    const sp = P.sp, sr = P.sr;
    let up = norm(add(add(mul(u, Math.cos(sp) * Math.cos(sr)), f, Math.sin(sp)), r, Math.sin(sr)));
    const mid = norm(add(u, up)), che = add(pel, mid, 0.27), nec = add(che, up, 0.235);
    let cf = perp(add(mul(f, Math.cos(P.tw)), r, Math.sin(P.tw)), up), cr = norm(cross(cf, up));
    // 頭
    const cy = Math.cos(P.hy), sy = Math.sin(P.hy), cp = Math.cos(P.hp), spp = Math.sin(P.hp);
    let hf = norm(add(mul(add(mul(cf, cy), cr, sy), cp), up, spp)), hr = norm(cross(hf, up)), hu = cross(hr, hf);
    { const a = P.hr; hu = norm(add(mul(hu, Math.cos(a)), hr, Math.sin(a))); }
    const hea = add(add(nec, norm(add(up, hu)), 0.135), hf, 0.03);
    if (base) for (const n of ['hipL', 'hipR', 'kneL', 'kneR', 'ankL', 'ankR', 'aL', 'aR', 'uL', 'uR']) put(o, n, get(base, n));
    put(o, 'pel', pel); put(o, 'che', add(che, up, 0)); put(o, 'nec', nec); put(o, 'hea', hea);
    put(o, 'pelF', f); put(o, 'cheF', cf); put(o, 'heaF', hf); put(o, 'heaU', hu); put(o, 'palR', cf); put(o, 'palL', V());
    const hov = {};
    ['L', 'R'].forEach((c, i) => {
      const s = i ? 1 : -1, sh = add(add(add(nec, up, -0.035 + P.br * 0.012), cr, s * 0.185), cf, 0), H = P['H' + c], e = P['e' + c];
      const ha = add(add(add(sh, cr, s * H[0]), up, H[1]), cf, H[2]), pole = add(add(mul(cr, s * e[0]), up, e[1]), cf, e[2]), T = P['t' + c];
      const rt = base ? V(c0.x, 0, c0.z) : V(P.x, P.y, P.z), ht = T[0] > 0 ? mix(ha, add(add(add(rt, r0, s * T[1]), UP, T[2]), f0, T[3]), clamp(T[0], 0, 1)) : ha;
      const [el, h2] = ik(sh, ht, S.ARM, S.FORE, pole);
      put(o, 'sho' + c, sh); put(o, 'elb' + c, el); put(o, 'han' + c, h2);
      const g = P['g' + c];
      if (g[0] > 0.001) {
        const w3 = (a, b, d) => { const v = norm(add(add(mul(cr, s * a), up, b), cf, d)); return [v.x, v.y, v.z]; };
        hov[c] = { w: clamp(g[0], 0, 1), d: w3(g[1], g[2], g[3]), t: w3(g[4], g[5], g[6]), c: P['c' + c] };
      }
    });
    if (base && w < 1) for (let i = 0; i < N; i++) o[i] = base[i] + (o[i] - base[i]) * w;
    return { F: o, c: { L: [P.cL, P.oL], R: [P.cR, P.oR] }, hov, w };
  };
  // ---- 試合の計算を記録する ----
  Film.rec = (m, steps, each, m2) => {
    const n = m.all.length, R = { n: steps, a: m.all.map(() => new Float32Array(N * (steps + 1))), b: new Float32Array(7 * (steps + 1)), ev: [], act: [], k0: m.k, type: m.all.map(() => []) };
    for (let i = 0; i <= steps; i++) {
      m.all.forEach((p, j) => { R.a[j].set(p.cur, i * N); R.type[j].push([p.act?.type, Math.hypot(p.v.x, p.v.z), p.cheer || 0]); });
      R.b.set(m.bcur, i * 7);
      if (i === steps) break;
      each ? each(m, i) : m.step();
      for (const e of m.events.splice(0)) R.ev.push({ i: i + 1, t: e.t, type: e.type, kind: e.kind, side: e.side, who: e.p && e.p.act !== undefined ? m.all.indexOf(e.p) : -1, speed: e.speed, p: { ...m.ball.p } });
    }
    return R;
  };
  Film.at = (R, j, i) => {
    i = clamp(i, 0, R.n - 0.001); const a = Math.floor(i), t = i - a, o = new Float32Array(N), A = R.a[j];
    for (let q = 0; q < N; q++) o[q] = A[a * N + q] + (A[(a + 1) * N + q] - A[a * N + q]) * t;
    const [type, sp, cheer] = R.type[j][a];
    return { F: o, type, sp, cheer };
  };
  Film.ballAt = (R, i) => { i = clamp(i, 0, R.n - 0.001); const a = Math.floor(i), t = i - a, B = R.b, g = q => B[a * 7 + q] + (B[a * 7 + 7 + q] - B[a * 7 + q]) * t; return { p: [g(0), g(1), g(2)], q: [3, 4, 5, 6].map(q => B[a * 7 + q]) }; };
  // 2つの姿勢をまぜ、骨の長さを戻す
  const LINK = [['pel', 'che', 0], ['che', 'nec', 0], ['hipL', 'kneL', S.THIGH], ['kneL', 'ankL', S.SHIN], ['hipR', 'kneR', S.THIGH], ['kneR', 'ankR', S.SHIN]];
  Film.blend = (A, B, w) => {
    if (w <= 0) return A; if (w >= 1) return B;
    const o = new Float32Array(N); for (let i = 0; i < N; i++) o[i] = A.F[i] + (B.F[i] - A.F[i]) * w;
    for (const n of ['pelF', 'cheF', 'heaF', 'heaU', 'aL', 'aR', 'uL', 'uR']) { const v = get(o, n); if (len(v) > 1e-3) put(o, n, norm(v)); }
    const fw = norm(get(o, 'pelF')), re = (a, b, c, la, lb, pole) => { const [e, h] = ik(get(o, a), get(o, c), la, lb, pole); put(o, b, e); put(o, c, h); };
    for (const c of ['L', 'R']) {
      const kp = sub(get(o, 'kne' + c), mul(add(get(o, 'hip' + c), get(o, 'ank' + c)), 0.5)), ep = sub(get(o, 'elb' + c), mul(add(get(o, 'sho' + c), get(o, 'han' + c)), 0.5));
      re('hip' + c, 'kne' + c, 'ank' + c, S.THIGH, S.SHIN, add(kp, fw, 0.02)); re('sho' + c, 'elb' + c, 'han' + c, S.ARM, S.FORE, add(ep, UP, -0.02));
    }
    const hov = {};
    for (const c of ['L', 'R']) { const a = A.hov?.[c], b = B.hov?.[c]; if (a && b) hov[c] = { ...b, w: lerp(a.w, b.w, w) }; else if (a) hov[c] = { ...a, w: a.w * (1 - w) }; else if (b) hov[c] = { ...b, w: b.w * w }; }
    const cu = {}; for (const c of ['L', 'R']) { const a = A.c?.[c] || B.c?.[c], b = B.c?.[c] || A.c?.[c]; if (a) cu[c] = a.map((v, i) => lerp(v, b[i], w)); }
    return { ...(w < 0.5 ? A : B), F: o, hov, c: cu.L ? cu : undefined, w: 1 };
  };
  // ---- 描く ----
  const { gl, scene, men, softs, ball, trail, contact, mirror, post, Look, hall, sun, sunDir } = G;
  const cam = new T3.PerspectiveCamera(35, 9 / 16, 0.05, 90);
  Film.cam = cam; scene.add(cam);
  const q1 = new T3.Quaternion();
  for (const o of [G.land, G.land2, G.who, G.aimR, G.aimD, G.marker]) o.visible = false;
  trail.visible = false;
  Film.setSize = (W, H) => { Film.W = W; Film.H = H; gl.setPixelRatio(1); gl.setSize(W, H, false); cam.aspect = W / H; };
  Film.ownBall = ball.children.map(c => c.quaternion);
  Film.show = (s, dt) => {
    s.men.forEach((a, i) => {
      const f = men[i]; f.g.visible = !!a; if (!a) return;
      const so = softs[i]; if (s.cut) so.reset();
      const d = s.cut ? 0 : dt;
      so.tick(a.F, d);
      if (a.c) for (const c of ['L', 'R']) { const k = s.cut ? 1 : Math.min(1, d * 30); so.c[c][0] += (a.c[c][0] - so.c[c][0]) * k; so.c[c][1] += (a.c[c][1] - so.c[c][1]) * k; }
      else so.hands(a.F, s.cut ? 0.5 : d, { type: a.type, sp: a.sp, cheer: a.cheer, id: i, hov: a.hov, q: 0 });
      f.rig.hov = a.hov || null; f.rig.flop = null; f.rig.eyeAt = a.eye || (s.ball ? s.ball.p : null);
      f.feel(a.F, so, a.br || 0); f.pose(a.F);
    });
    ball.visible = !!s.ball;
    if (s.ball) { ball.position.set(...s.ball.p); if (s.ball.q) ball.children.forEach(c => c.quaternion.fromArray(s.ball.q).normalize()); ball.scale.setScalar(s.ball.s || 1); }
    const lc = s.light || [0, 0, 8];
    sun.target.position.set(lc[0], 0, lc[1]); sun.position.copy(sunDir).multiplyScalar(15).add(sun.target.position);
    { const c = sun.shadow.camera; if (c.right !== lc[2]) { c.left = c.bottom = -lc[2]; c.right = c.top = lc[2]; c.updateProjectionMatrix(); } }
    const c = s.cam; cam.position.set(...c.p); cam.up.set(0, 1, 0); cam.lookAt(...c.l); if (c.r) cam.rotateZ(c.r); cam.fov = c.f; cam.near = c.n || 0.05; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    if (s.trail) { trail.visible = true; trail.side(true, 0); trail.update(s.trail, cam.position); } else trail.visible = false;
    hall.t.value = s.t; hall.c.value = s.crowd || 0; hall.b.value.set(s.clap ? 0.5 + 0.5 * Math.cos(s.t * 6.283 * s.clap) : 0, 0);
    s.world?.(s);
    contact.set(men, ball); if (s.poseOnly) return;
    Look.FL.uOn.value = 0; gl.setScissorTest(false); gl.setViewport(0, 0, Film.W, Film.H); gl.clear();
    gl.shadowMap.autoUpdate = true;
    if (Film.mirror !== false) { mirror.draw(cam); gl.shadowMap.autoUpdate = false; }
    const FL = Look.FL; FL.uMark.value = FL.uLin.value = 1; post.render(scene, cam, Film.W, Film.H); FL.uMark.value = FL.uLin.value = 0;
    gl.shadowMap.autoUpdate = true; FL.uOn.value = 0;
  };
  // 3D の場所 → 画面の場所
  Film.proj = p => { const v = new T3.Vector3(...p).project(cam); return [(v.x * 0.5 + 0.5) * Film.W, (0.5 - v.y * 0.5) * Film.H, v.z]; };
  // ---- 仕上げの紙（文字と飾り）----
  const cv = document.createElement('canvas'), x = cv.getContext('2d'); Film.cv = cv; Film.x = x;
  Film.compose = over => {
    if (cv.width !== Film.W) { cv.width = Film.W; cv.height = Film.H; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none';
    x.drawImage(gl.domElement, 0, 0); x.save(); x.scale(Film.W / 1080, Film.W / 1080); over?.(x); x.restore();
  };
  Film.ease = { io: smooth, out: t => 1 - (1 - clamp(t, 0, 1)) ** 3, in: t => clamp(t, 0, 1) ** 3, back: t => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t ** 3 + 1.7 * t * t; } };
  Film.seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  // 文字：ふちどりつき。t = 出てからの秒
  Film.text = (s, cx, cy, size, o = {}) => {
    const t = o.t ?? 9, k = o.pop === false ? 1 : 0.6 + 0.4 * Film.ease.back(t / 0.22), out = o.end === undefined ? 1 : clamp((o.end - t) / 0.15, 0, 1);
    if (t < 0 || out <= 0) return;
    x.save(); x.translate(cx, cy); x.scale(k, k); x.rotate(o.rot || 0); x.globalAlpha = clamp(t / 0.08, 0, 1) * out * (o.alpha ?? 1);
    x.font = `${o.w || 800} ${size}px ${o.font || 'Kanit'}, Kanit, "M PLUS 1", sans-serif`; x.textAlign = o.align || 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; if (o.sp) x.letterSpacing = o.sp + 'px';
    s.split('\n').forEach((l, i, A) => { const y = (i - (A.length - 1) / 2) * size * 1.28; if (o.line !== 0) { x.lineWidth = o.line || size * 0.2; x.strokeStyle = o.stroke || '#101215'; x.strokeText(l, 0, y); } x.fillStyle = o.fill || '#fff'; x.fillText(l, 0, y); });
    x.restore();
  };
  Film.look = (i, look) => men[i].become(look);
  Film.kit = (i, id) => { const o = TakrawWear.LIST.uniform.find(q => q.id === id); return o; };
})();
(() => {
  const W = TakrawWear, { G } = Film;
  // i 番目の選手に、ユニフォーム id と見た目（キャラ id）をつける
  Film.wear = (i, uni, man) => { const f = G.men[i], c = Takraw.CHARACTERS.find(q => q.id === 'man_' + man); if (man) f.become(c.look || null); const o = W.UNI.find(q => q.id === uni || q.id === 'uniform_' + uni) || W.UNI[0]; f.paint(W.paint(Human.KITS[0], o), W.css(o.num)); Film.reface?.(i); };
  Film.ab = man => Takraw.abilityOf(Takraw.CHARACTERS.find(q => q.id === 'man_' + man));
  // 試合を1本：seed と、はじめのサーブ（0 = 自分、1 = 相手）。mans = 6人の能力（なければ基本）
  Film.play = (seed, sv, sec, mans = [], set) => { const m = new Takraw.Match({ seed, level: 1, human: false }); mans.forEach((n, i) => { if (n) m.all[i].ab = Film.ab(n); }); set?.(m); m.server = sv; m.newPoint(); return Film.rec(m, Math.round(sec * 240)); };
})();

(() => {
  const { S, G } = Film, { clamp, smooth } = S;
  // 場面の表 [{d: 秒, go(t, u, dt) → 絵の指定}] を順につなぐ。over(x, t, T) = 上にのせる文字
  Film.make = (shots, o = {}) => {
    let a = 0; for (const s of shots) { s.t0 = a; a += s.d; }
    let was = null;
    return { len: a, shots, setup: async () => { await o.setup?.(); for (const s of shots) s.init?.(); }, cues: () => { const c = []; for (const s of shots) for (const q of s.cues || []) c.push([+(s.t0 + q[0]).toFixed(3), ...q.slice(1)]); return c.concat(o.cues || []).sort((x, y) => x[0] - y[0]); },
      frame(t, dt, dry) {
        const s = shots.find(q => t < q.t0 + q.d - 1e-6) || shots.at(-1), T = t - s.t0; Film.clear();
        const st = s.go(T, T / s.d, dt); st.t ??= t; st.cut = was !== s || st.cut; was = s;
        if (st.black) { if (!dry) Film.compose(x => { x.fillStyle = st.black === true ? '#000' : st.black; x.fillRect(0, 0, 1080, 1920); s.over?.(x, T); o.over?.(x, t); }); return; }
        if (dry) { st.men.forEach((m, i) => { if (m) { const so = G.softs[i]; if (st.cut) so.reset(); so.tick(m.F, st.cut ? 0 : st.dt ?? dt); so.hands(m.F, st.cut ? 0.5 : dt, { type: m.type, sp: m.sp, cheer: m.cheer, id: i, hov: m.hov, q: 0 }); if (m.c) for (const c of 'LR') so.c[c] = [...m.c[c]]; } }); return; }
        if (st.shake) { const k = st.shake, n = q => Math.sin(t * 61 + q * 2.1) * 0.6 + Math.sin(t * 97 + q * 4.7) * 0.4; st.cam.p = st.cam.p.map((v, i) => v + n(i) * 0.05 * k); st.cam.r = (st.cam.r || 0) + n(5) * 0.03 * k; }
        const hh = st.hand ?? 0.35, w = (q, f) => Math.sin(t * f + q) * 0.6 + Math.sin(t * f * 1.73 + q * 2.3) * 0.4; st.cam.p = st.cam.p.map((v, i) => v + w(i * 2, 1.1) * 0.02 * hh); st.cam.l = st.cam.l.map((v, i) => v + w(i * 3 + 1, 1.3) * 0.02 * hh);
        st.men.forEach((m, i) => { if (m) Film.face(i, m.face || {}); });
        if (st.men.some(m => m?.face?.open || m?.face?.smile)) { Film.show({ ...st, poseOnly: true }, st.dt ?? dt); st.men.forEach((m, i) => { if (m && (m.face?.open || m.face?.smile)) Film.face(i, m.face); }); Film.show({ ...st, cut: false }, 0); } else Film.show(st, st.dt ?? dt);
        Film.compose(x => { st.grade?.(x); s.over?.(x, T, st); o.over?.(x, t); });
      } };
  };
  const E = Film.ease;
  // 集中線
  Film.lines = (x, k, cx = 540, cy = 960, col = '#fff', r0 = 430, seed = 1) => { if (k <= 0) return; x.save(); x.globalAlpha = clamp(k, 0, 1); x.fillStyle = col; let s = seed * 7919 + 13; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 90; i++) { const a = (i + r()) * 0.0698, q = r0 * (0.9 + r() * 0.5), w = 0.004 + r() * 0.016, R = 1500; x.beginPath(); x.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 1.45); x.lineTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R * 1.45); x.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R * 1.45); x.fill(); } x.restore(); };
  // ギザギザのふきだし（当たった音）
  Film.burst = (x, cx, cy, r, t, col = '#ffd21f', ed = '#e3261b', seed = 3) => { if (t < 0) return; const k = E.back(t / 0.16) * (1 + 0.03 * Math.sin(t * 40)); let s = seed * 101; const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647); x.save(); x.translate(cx, cy); x.rotate(-0.08); x.beginPath(); const n = 15; for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n, q = r * k * (i % 2 ? 0.62 + 0.1 * rn() : 0.95 + 0.25 * rn()); x.lineTo(Math.cos(a) * q * 1.25, Math.sin(a) * q * 0.82); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = r * 0.12; x.strokeStyle = '#101215'; x.stroke(); x.fillStyle = col; x.fill(); x.lineWidth = r * 0.045; x.strokeStyle = ed; x.stroke(); x.restore(); };
  Film.fill = (x, col, a) => { if (a <= 0) return; x.save(); x.globalAlpha = clamp(a, 0, 1); x.fillStyle = col; x.fillRect(0, 0, 1080, 1920); x.restore(); };
  Film.vig = (x, a, col = '0,0,0') => { const g = x.createRadialGradient(540, 960, 520, 540, 960, 1180); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); x.fillStyle = g; x.fillRect(0, 0, 1080, 1920); };
  // 小さな断り書き
  Film.note = (x, s = '*ภาพพิเศษสำหรับคลิปนี้ ไม่มีในเกม') => { x.save(); x.font = '500 27px Kanit'; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.65)'; x.strokeText(s, 540, 1870); x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText(s, 540, 1870); x.restore(); };
  // おわりの題字。t = 出てからの秒
  Film.title = (x, t, y = 520) => {
    if (t < 0) return; const a = E.out(t / 0.45); Film.fill(x, '#05070b', 0.5 * a);
    const g = x.createLinearGradient(0, y - 420, 0, y + 420); g.addColorStop(0, 'rgba(5,7,11,0)'); g.addColorStop(0.5, `rgba(5,7,11,${0.45 * a})`); g.addColorStop(1, 'rgba(5,7,11,0)'); x.fillStyle = g; x.fillRect(0, y - 420, 1080, 840);
    x.save(); x.globalAlpha = a; x.translate(540, y); const k = 1 + 0.35 * (1 - E.out(t / 0.35)); x.scale(k, k); x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
    x.font = '900 168px Kanit'; x.lineWidth = 34; x.strokeStyle = '#101215'; x.strokeText('เซปักตะกร้อ', 0, 0); x.lineWidth = 14; x.strokeStyle = '#c9431f'; x.strokeText('เซปักตะกร้อ', 0, 0); x.fillStyle = '#fff'; x.fillText('เซปักตะกร้อ', 0, 0); x.restore();
    const b = E.out((t - 0.25) / 0.4); if (b > 0) { x.save(); x.globalAlpha = b; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '400 74px Anton'; x.letterSpacing = '14px'; x.fillStyle = '#f6c12f'; x.fillText('SEPAK TAKRAW', 547, y + 158); x.restore(); }
    const c = E.back((t - 0.6) / 0.3); if (t > 0.6) { x.save(); x.translate(540, y + 318); x.scale(c, c); x.fillStyle = '#f6c12f'; x.beginPath(); x.roundRect(-420, -62, 840, 124, 62); x.fill(); x.font = '800 62px Kanit'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#101215'; x.fillText('เปิดตัวเร็ว ๆ นี้', 0, 4); x.restore(); }
  };
  Film.pose = (q, o = {}) => Film.pup({ ...Film.Z, ...(typeof q === 'string' ? Film.Q[q] : q), ...o });
  // 姿勢 a から b へ、w でうつす
  Film.lerpP = (a, b, w) => { const o = { ...Film.Z }; for (const k in Film.Z) { const u = a[k] ?? Film.Z[k], v = b[k] ?? Film.Z[k]; o[k] = Array.isArray(u) ? u.map((q, i) => q + (v[i] - q) * w) : u + (v - u) * w; } return o; };
  // 笑いの体のゆれを足す
  Film.shakeP = (P, t, n = 0, amp = 1, hz = 4.6) => { const h = Film.ha(t, n, hz); return { ...P, sp: P.sp + 0.045 * amp * h.k, h: P.h - 0.012 * amp * h.k, br: (h.k - 0.3) * 2 * amp, hp: P.hp + 0.06 * amp * Math.sin(t * 5.1 + n), hr: P.hr + 0.06 * amp * Math.sin(t * 3.3 + n * 2) }; };
  // 計算した試合の 6 人
  Film.six = (R, i, hide = []) => R.a.map((_, j) => (hide.includes(j) ? null : Film.at(R, j, i)));
  Film.lerp3 = (a, b, w) => a.map((v, i) => v + (b[i] - v) * w);
})();
