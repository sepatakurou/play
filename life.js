// 細かい自然さ：待っているあいだの重心・呼吸・目線・しぐさ、服の揺れ、手の開き方。
// 描くときだけ重ねる。動きと当たりの計算（sim.js）には触れず、ボールに触る前には必ず 0 に戻す
(function () {
'use strict';
const S = self.Takraw; if (!S) return; const I = S.IDX, HZ = S.HZ, TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, ease = x => x * x * (3 - 2 * x), damp = (r, dt) => 1 - Math.exp(-r * dt);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]), mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, perp = (a, n) => norm(add(a, n, -dot(a, n))), UP = [0, 1, 0], spin = (v, n, a) => { const c = Math.cos(a), s = Math.sin(a), x = cross(n, v), d = dot(n, v) * (1 - c); return [v[0] * c + x[0] * s + n[0] * d, v[1] * c + x[1] * s + n[1] * d, v[2] * c + x[2] * s + n[2] * d]; };
const get = (F, n) => { const i = I[n]; return [F[i], F[i + 1], F[i + 2]]; }, put = (F, n, v) => { const i = I[n]; F[i] = v[0]; F[i + 1] = v[1]; F[i + 2] = v[2]; }, yaw = v => Math.atan2(v[0], v[2]), wrap = a => a - TAU * Math.round(a / TAU), p3 = v => [v.x, v.y, v.z];
const TOP = ['che', 'nec', 'hea', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR'], DIRS = ['cheF', 'heaF', 'heaU'], SIDE = [['L', 1], ['R', -1]];

// ---- しぐさ：体の向き（外 o・上 u・前 f）に対する手首の位置、ひじを張る向き、手の向き、親指の向き、指の曲げ ----
const HANG = { from: 'sho', at: [.09, -.475, .09], el: [.35, 0, -1], c: .4 };
const POSE = {
  hips: { pitch: .03, arm: { from: 'pel', at: [.2, .1, -.015], el: [1, -.1, -.75], hd: [-.18, -.45, .87], th: [0, .9, .45], c: .3 } },
  knees: { pitch: .98, down: .11, back: .11, look: -.35, in: .55, arm: { from: 'kne', at: [.015, .125, .0], el: [.8, .4, -.5], hd: [.0, -.62, .78], th: [-.9, 0, .1], c: .3 } },
  head: { pitch: -.05, arm: { from: 'hea', at: [.1, .115, -.01], el: [1, .1, .1], hd: [-.8, .12, -.45], th: [0, .1, -1], c: .15 } },
  droop: { pitch: .13, look: -.5, arm: HANG },
  fist: { pitch: -.06, armR: { from: 'sho', at: [.05, .06, .27], pump: [0, .13, -.05], hz: 2.6, el: [.5, -1, -.1], c: 1.05 }, arm: { ...HANG, c: .9 } },
  clap: { pitch: .02, arm: { from: 'nec', at: [.075, -.17, .33], pump: [.075, 0, 0], hz: 3.3, el: [1, -.8, -.1], hd: [-.22, .45, .87], th: [0, .9, -.45], c: .05 } },
  shake: { pitch: .02, look: -.2, arm: { from: 'sho', at: [.14, -.46, .13], pump: [.02, .035, .03], hz: 5.2, el: [.4, 0, -1], c: .15 } },
};
class Life {
  constructor(i) { this.i = i; let a = 7919 * (i + 3) % 2147483647; this.rnd = () => (a = a * 16807 % 2147483647) / 2147483647; for (let j = 0; j < 9; j++) this.rnd(); this.s = Array.from({ length: 8 }, () => this.rnd() * 9); this.f = .9 + this.rnd() * .25; this.t = this.s[0]; this.w = this.ws = this.dip = 0; this.sv = {}; this.ep = { L: null, R: null }; this.ex = .2; this.ph = this.rnd(); this.br = 0; this.lean = this.lv = 0; this.lt = 0; this.ln = 0; this.o = [0, 0]; this.ov = [0, 0]; this.g = null; this.look = null; this.lk = 0; this.was = ''; this.rdy = .2; this.wl = 0; this.fl = { L: null, R: null }; this.flop = { L: [0, 0, 0], R: [0, 0, 0] }; const r = () => this.rnd() * 2 - 1, u = r() < 0 ? -1 : 1; this.as = { L: [.016 + .045 * u + .012 * r(), .012 * r() + .006, .02 * u + .01 * r(), 1 + .12 * u], R: [.016 - .045 * u + .012 * r(), .012 * r() + .006, -.02 * u + .01 * r(), 1 - .12 * u] }; }
  go(k, to, r, dt) { const h = Math.min(dt, .04) / 2; let v = this.sv[k] || 0; for (let i = 0; i < 2; i++) { v += ((to - this[k]) * r * r - 2 * r * v) * h; this[k] = clamp(this[k] + v * h, 0, 1); } this.sv[k] = v; } // 速さも急に変えずに近づける
  n(j, a, b) { const t = this.t, s = this.s; return (Math.sin(t * a + s[j]) + .6 * Math.sin(t * b + s[j + 1] * 2)) / 1.6; }
  start(name, wait, dur) { this.nx = { name, wait, dur, w: 0, t: 0, in: POSE[name]?.in || .32 }; }
  tick(m, p, dt) {
    const A = p.act, sp = Math.hypot(p.v.x, p.v.z), k = m.k, ph = m.phase, live = ph === 'rally' || ph === 'throw', hold = !!p.tz && !m.released, srv = p === m.srv, b = m.ball.p; this.t += dt; this.rdy = p.ready;
    // 静かにしている度合い：技の動きに入ったらすぐ消し、当たる少し前には完全に 0
    const quiet = !A && !hold ? live ? smooth(.45, 1.25, Math.hypot(b.x - p.p.x, b.y - 1.1, b.z - p.p.z)) : 1 : 0; this.go('w', quiet, quiet > this.w ? 4.5 : 19, dt); const gate = A ? A.kc !== undefined && k < A.kc ? clamp((A.kc - k) / HZ / .1 - .4, 0, 1) : 0 : 1; this.q = this.w * gate; const st = quiet > 0 && sp < .3 ? 1 : 0; this.go('ws', st, st > this.ws ? 5 : 13, dt);
    // 呼吸：動いたあとほど、深く速い
    this.ex = clamp(this.ex + dt * (clamp((sp - 1) / 4, 0, 1) * .11 + (A ? .11 : 0) - .03 * (.4 + this.ex)), .08, 1); this.ph = (this.ph + dt * (.26 + .5 * this.ex)) % 1; this.br = (this.ph < .42 ? ease(this.ph / .42) : 1 - ease((this.ph - .42) / .58)) * (.35 + .65 * this.ex);
    // 重心：片足に寄せて休み、ときどき入れかえる
    if ((this.lt -= dt) < 0) { this.lt = 1.8 + this.rnd() * 3.4; this.ln = (this.ln > 0 ? -1 : 1) * (this.rnd() < .2 ? .1 : .55 + this.rnd() * .45); } this.lv += ((this.ln - this.lean) * 11 - this.lv * 6.4) * Math.min(dt, .04); this.lean += this.lv * Math.min(dt, .04);
    const N = m.next, d = live && m.touch.side !== (p.side > 0 ? 1 : 0) && N && N.c && ph === 'rally' ? (N.c.k - k) / HZ : 9, x = (.3 - d) / .44; this.go('dip', x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0, 24, dt); // 相手が打つ瞬間に、ひざを沈めて備える
    // しぐさ：得点・失点のあと、待っているあいだ
    p.calm = ph === 'dead' && !!(this.g || this.nx) && (this.g || this.nx).name !== 'both'; if (ph !== this.was) { this.was = ph; if (ph === 'dead') { const win = p.side === (m.won ? 1 : -1), last = m.touch.last === p, r = this.rnd(); if (win) r < (last ? .75 : .15) ? this.start('both', 0, 1.6) : r < .55 ? this.start('fist', .05 + this.rnd() * .2, 1.25) : this.start('clap', .1 + this.rnd() * .3, 1.35); else r < .3 ? this.start('hips', .4 + this.rnd() * .3, 1.35) : r < .5 && last ? this.start('head', .25 + this.rnd() * .2, 1.4) : r < .62 && this.ex > .45 ? this.start('knees', .25 + this.rnd() * .2, 1.25) : this.start('droop', .3 + this.rnd() * .5, 1.3); } this.idle = 1 + this.rnd() * 3; this.lk = .3 + this.rnd() * .7; }
    if (ph === 'hold' && !srv && !hold && (this.idle -= dt) < 0 && !this.g) { const r = this.rnd(); this.idle = 3 + this.rnd() * 5; this.start(r < .45 ? 'shake' : 'hips', 0, r < .45 ? 1.1 : 2.4 + this.rnd() * 2); }
    if (m.final && ph === 'dead' && m.t > 2 && !this.g && !this.nx && (this.idle -= dt) < 0) { const r = this.rnd(); this.idle = .5 + this.rnd() * 1.6; p.side === (m.won ? 1 : -1) ? 0 : this.start(r < .5 ? 'hips' : r < .75 ? 'knees' : 'droop', 0, 2 + this.rnd() * 1.5); }
    if (this.nx && (this.nx.wait -= dt) <= 0) { this.g = this.nx; this.nx = null; } const g = this.g; if (g) { g.t += dt; const go = g.t < g.dur && !live && !(ph === 'set' && sp > 1.2); g.w = clamp(g.w + dt / (go ? g.in : -Math.max(.38, g.in)), 0, 1); if (!go && g.w === 0) this.g = null; }
    // 目線：ラリー中はボール。合間は、味方・相手・足もと・ボールを順に見る
    if (live) { this.look = null; } else if ((this.lk -= dt) < 0) { this.lk = .7 + this.rnd() * 1.9; const r = this.rnd(), mates = m.all.filter(q => q.side === p.side && q !== p), foe = m.all.filter(q => q.side !== p.side); this.look = r < (ph === 'hold' ? .18 : .5) ? { p: mates[this.rnd() * mates.length | 0] } : r < (ph === 'hold' ? .3 : .68) ? { p: foe[this.rnd() * foe.length | 0] } : r < (ph === 'hold' ? .4 : .85) ? { down: 1 } : null; }
    const lw = !A && !live ? 1 : 0; this.wl += (lw - this.wl) * damp(lw ? 4 : 11, dt); this.dt = dt; this.eye = this.look?.p ? [this.look.p.heaP.x, this.look.p.heaP.y, this.look.p.heaP.z] : [b.x, b.y, b.z];
  }
  apply(F) {
    const q = this.q, ws = this.ws * q, rel = 1 - smooth(.3, .9, this.rdy), rdy = 1 - rel, g = this.g, P = g && POSE[g.name], gw = g ? ease(g.w) * q : 0; let cr = norm(sub(get(F, 'shoL'), get(F, 'shoR'))), cf = get(F, 'cheF'); const pf = get(F, 'pelF'), lat = norm([cr[0], 0, cr[2]]), fwd = norm([pf[0], 0, pf[2]]), pel = get(F, 'pel');
    if (q > .003) {
      // 重心の移動。足は動かさず、腰を寄せて、ひざを合わせ直す
      const L = this.lean, sw = rdy * (.016 * this.n(1, 2.3 * this.f, 3.7) + .006 * Math.sin(this.t * 5 * this.f)), s = ws * (rel * .042 * L + sw + .006 * this.n(2, .7, 1.1)), fb = ws * (.010 * this.n(3, .9, 1.7) - (P?.back || 0) * gw), bob = .5 - .5 * Math.cos(this.t * TAU * 1.55 * this.f); let down = ws * (rel * .010 * Math.abs(L) + rdy * .014 * bob + (P?.down || 0) * gw) + q * (.4 + .6 * this.ws) * .05 * this.dip * rdy, off = add([lat[0] * s, 0, lat[2] * s], fwd, fb); const tilt = ws * rel * .016 * L, legs = SIDE.map(([c, sg]) => { const h = get(F, 'hip' + c), k = get(F, 'kne' + c), a = get(F, 'ank' + c); return { c, h, k, a, T: len(sub(k, h)), S: len(sub(a, k)), n: add(add(h, off), UP, sg * tilt) }; });
      for (const l of legs) { const m = Math.max(l.T + l.S - .004, len(sub(l.a, l.h))), x = Math.hypot(l.n[0] - l.a[0], l.n[2] - l.a[2]), y = Math.sqrt(Math.max(.01, m * m - x * x)); down = Math.max(down, Math.min(.08 * q + (P?.down || 0), l.n[1] - l.a[1] - y)); } off[1] -= down;
      for (const l of legs) { l.n[1] -= down; const d = sub(l.a, l.n), D = len(d), n = [d[0] / D, d[1] / D, d[2] / D], x = clamp((l.T * l.T - l.S * l.S + D * D) / (2 * D), -l.T, l.T), pole = perp(sub(l.k, l.h), norm(sub(l.a, l.h))), kd = perp(pole, n); put(F, 'hip' + l.c, l.n); put(F, 'kne' + l.c, add(add(l.n, n, x), kd, Math.sqrt(Math.max(0, l.T * l.T - x * x)))); }
      put(F, 'pel', add(pel, off)); const side = { che: .62, nec: .32, hea: .27 }; for (const n of TOP) { const k = side[n] ?? .3, r = n.endsWith('L') ? 1 : n.endsWith('R') ? -1 : 0; put(F, n, add([off[0] * k, off[1] - r * tilt * .7, off[2] * k], get(F, n))); }
      // 前かがみ・うつむき・胸の向き
      const pit = (P?.pitch || 0) * gw + ws * .012 * this.n(4, .8, 1.9) + q * .02 * this.ex * (this.br - .4), tw = ws * rel * (.05 * this.n(5, .5, .8) + .16 * clamp(this.o[0], -1, 1)); if (Math.abs(pit) > 1e-4) this.turn(F, get(F, 'pel'), lat, pit, 1); if (Math.abs(tw) > 1e-4) this.turn(F, get(F, 'pel'), UP, tw, 0);
      if (P?.pitch > .5) { put(F, 'pelF', spin(pf, lat, P.pitch * gw * .5)); }
    }
    // 息：肩と首が少し上がる
    const up = norm(sub(get(F, 'nec'), get(F, 'che'))), b = this.br * q; if (b > .001) for (const n of ['nec', 'hea', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR']) put(F, n, add(get(F, n), up, b * (n === 'nec' ? .006 : n === 'hea' ? .005 : n[0] === 's' ? .015 : .012)));
    cf = get(F, 'cheF'); cr = norm(sub(get(F, 'shoL'), get(F, 'shoR')));
    // 顔の向き
    { const h = get(F, 'heaF'), u = get(F, 'heaU'), hp = get(F, 'hea'), y0 = wrap(yaw(h) - yaw(cf)), p0 = Math.asin(clamp(h[1], -1, 1)); let ty = 0, tp = 0; const wl = this.wl * (this.w > .2 ? 1 : 0), pl = P?.look ? P.look * ease(g.w) : 0; if (wl > 0) { let y = y0, p = p0; if (this.look?.p) { const d = norm(sub(this.eye, hp)); y = clamp(wrap(yaw(d) - yaw(cf)), -1.15, 1.15); p = clamp(Math.asin(d[1]), -.5, .4); } else if (this.look?.down) { y = y0 * .3 + .25 * Math.sin(this.s[6]); p = -.55; } if (pl) { p = Math.min(p, pl); y *= .4; } ty = wl * (y - y0); tp = wl * (p - p0); }
      const dt = Math.min(this.dt || 0, .04), o = this.o, v = this.ov; for (const [i, t] of [[0, ty], [1, tp]]) { v[i] += ((t - o[i]) * 75 - v[i] * 16) * dt; o[i] += v[i] * dt; } const nz = q * .03, a = o[0] + nz * this.n(6, 1.1, 2.3), c = o[1] + nz * this.n(3, 1.7, 2.9); if (Math.abs(a) + Math.abs(c) > 1e-4) { const r = norm(cross(u, h)); let h1 = spin(h, r, -c), u1 = spin(u, r, -c); h1 = spin(h1, UP, a); u1 = spin(u1, UP, a); put(F, 'heaF', h1); put(F, 'heaU', u1); put(F, 'hea', add(add(hp, h, -.03), h1, .03)); } }
    this.hov = null; this.used = {}; if (ws > .0005) { for (const [c, sg] of SIDE) { const k = c === 'L' ? 0 : 4, h = get(F, 'han' + c), sh = get(F, 'sho' + c); const as = this.as[c]; /* 左右の腕は同じ形にそろえない */ this.arm(F, c, add(add(add(h, cf, ws * (.02 * this.n(k, 1.1, 1.9) + .012 + as[0])), cr, ws * (.014 * this.n(k + 1, .8, 1.4) + sg * as[1])), UP, ws * (rdy * .02 * this.n(k + 2, 2.1, 3.3) + as[2])), null, 0); } } else if (q > .003) for (const [c] of SIDE) if (this.ep[c]) this.arm(F, c, get(F, 'han' + c), null, 0);
    if (P && gw > .0005) this.arms(F, P, g, gw, cr, cf, up);
    this.loose(F, q * (1 - .8 * gw)); for (const [c] of SIDE) this.ep[c] = this.used[c] || null;
  }
  // 腕の力を抜く：技の合間だけ、ひじから先と手首が体の動きにばねで少し遅れてついてくる（左右でかたさを少し変える）
  loose(F, q) {
    const dt = this.dt || 0; for (const [c] of SIDE) {
      const h = get(F, 'han' + c), k = this.as[c][3], fp = this.flop[c]; let r = this.fl[c]; if (!r || len(sub(h, r.a)) > .5 || dt > .2) r = this.fl[c] = { a: h, va: null, x: [0, 0, 0], v: [0, 0, 0], y: [0, 0, 0], w: [0, 0, 0] };
      if (dt > 1e-5) { const n = Math.max(1, Math.ceil(dt * 180)), s = dt / n, va = sub(h, r.a).map(v => v / dt), v0 = r.va || va; if (!r.va) { r.v = [...va]; r.w = [...va]; } for (let i = 1; i <= n; i++) for (let j = 0; j < 3; j++) { const vv = v0[j] + (va[j] - v0[j]) * i / n; r.v[j] += s * (-270 * k * r.x[j] - 19 * (r.v[j] - vv)); r.x[j] = clamp(r.x[j] + s * (r.v[j] - vv), -.2, .2); r.w[j] += s * (-420 * k * r.y[j] - 17 * (r.w[j] - r.v[j])); r.y[j] = clamp(r.y[j] + s * (r.w[j] - r.v[j]), -.2, .2); } r.va = va; r.a = h; }
      const l = len(r.x), m = l > 1e-6 ? .062 * Math.tanh(l / .062) / l * q : 0; if (l * m > 4e-4) { const o = this.used[c]; if (o) this.ep[c] = o; this.arm(F, c, add(h, r.x, m), null, 0); }
      const y = len(r.y), z = y > 1e-6 ? .5 * Math.tanh(y / .07) / y * q : 0; for (let j = 0; j < 3; j++) fp[j] = r.y[j] * z - (j === 1 ? .3 * q : 0);
    }
  }
  // 手をつなぐ：手のひらを合わせる点 J へ手首を運び、相手の手（u の向き）を握る。w=つなぎ具合
  link(F, c, J, u, h, w) {
    const sg = c === 'L' ? 1 : -1, hd = norm([u[0] * .62, h, u[2] * .62]), n = perp(u, hd), th = c === 'R' ? cross(hd, n) : cross(n, hd), to = add(add(J, hd, -.088), n, -.016), at = mix(get(F, 'han' + c), to, w), cf = get(F, 'cheF'), cr = norm(sub(get(F, 'shoL'), get(F, 'shoR')));
    this.arm(F, c, at, norm(add(add([0, -1, 0], cr, sg * .7), cf, -.25)), w); this.ep[c] = this.used[c]; const o = this.hov?.[c], k = Math.max(w, 0); (this.hov ||= {})[c] = { w: Math.max(k, (o?.w || 0) * (1 - k)), c: .75, d: o?.d && k < 1 ? norm(mix(o.d, hd, k)) : hd, t: o?.t && k < 1 ? norm(mix(o.t, th, k)) : th };
  }
  // 元の動きのひじの向きに戻るまでは、向きを追い続ける
  turn(F, o, ax, a, nod) { for (const n of TOP) put(F, n, add(o, spin(sub(get(F, n), o), ax, a))); for (const n of DIRS) put(F, n, spin(get(F, n), ax, n === 'cheF' || !nod ? a : a * .8)); }
  // 手首を at へ。腕の長さはそのまま、ひじは el の向きへ張る
  arm(F, c, at, el, w) { const sh = get(F, 'sho' + c), e0 = get(F, 'elb' + c), h0 = get(F, 'han' + c), A = len(sub(e0, sh)), B = len(sub(h0, e0)); let d = sub(at, sh), l = len(d); const lim = A + B - .006; if (l > lim) { d = d.map(v => v * lim / l); l = lim; } const n = d.map(v => v / l), x = clamp((A * A - B * B + l * l) / (2 * l), -A, A), p0 = perp(sub(e0, sh), n), to = el ? perp(mix(p0, perp(el, n), w), n) : p0; /* ひじの向きは急に裏返さない */ const mx = 11 * Math.min(this.dt || 0, .05), o = this.ep[c] ? perp(this.ep[c], n) : p0, an = Math.atan2(dot(cross(o, to), n), dot(o, to)), pl = this.dt > 0 && Math.abs(an) > mx ? spin(o, n, an + (clamp(an, -mx, mx) - an) * smooth(.02, .35, this.q)) : to; this.used[c] = pl; put(F, 'han' + c, add(sh, d)); put(F, 'elb' + c, add(add(sh, n, x), pl, Math.sqrt(Math.max(0, A * A - x * x)))); }
  arms(F, P, g, w, cr, cf, up) {
    this.hov = {}; for (const [c, sg] of SIDE) { const a = P['arm' + c] || P.arm; if (!a) continue; const out = cr.map(v => v * sg), U = P.pitch > .5 ? UP : up, fr = P.pitch > .5 ? perp(cf, UP) : cf, W = v => add(add(add([0, 0, 0], out, v[0]), U, v[1]), fr, v[2]), o = get(F, a.from.length === 3 && a.from !== 'pel' && a.from !== 'nec' && a.from !== 'hea' ? a.from + c : a.from); let t = add(o, W(a.at)); if (a.pump) t = add(t, W(a.pump), .5 - .5 * Math.cos(g.t * TAU * a.hz)); const sh = get(F, 'sho' + c), A = sub(get(F, 'han' + c), sh), T = sub(t, sh), la = len(A), lt = len(T), far = smooth(.7, -.5, dot(A, T) / (la * lt)) * w * (1 - w) * 4; /* 手は肩のまわりを回して運ぶ（下から上へは、体の前の外側を通る） */ this.arm(F, c, add(sh, norm(add(add(mix(norm(A), norm(T), w), fr, far * .9), out, far * .45)), la + (lt - la) * w), W(a.el), w); this.hov[c] = { w, c: a.c, d: a.hd && norm(W(a.hd)), t: a.hd && norm(W(a.th)) }; }
  }
}

// ---- 服の揺れと手の開き方（ふだんの画面とリプレイで、別々に持つ） ----
const REG = [['hem', 330, 9.5, .034], ['slL', 560, 14, .022], ['slR', 560, 14, .022], ['leL', 380, 11, .042], ['leR', 380, 11, .042]];
class Soft {
  constructor() { this.r = REG.map(() => ({ a: null, x: [0, 0, 0], v: [0, 0, 0] })); this.wave = 0; this.amp = 0; this.c = { L: [.35, .1], R: [.35, .1] }; this.lag = REG.map(() => [0, 0, 0]); this.va = [0, 0, 0]; }
  reset() { for (const r of this.r) r.a = null; this.hr0 = true; }
  // F：1 コマ。各部の付け根（anchor）の動きに、ばねで遅れてついていく
  tick(F, dt) {
    this.dt = dt; const pel = get(F, 'pel'), py = norm(cross(get(F, 'pelF'), norm(sub(get(F, 'hipL'), get(F, 'hipR'))))), arm = c => { const s = get(F, 'sho' + c), d = norm(sub(get(F, 'elb' + c), s)); return [add(s, d, .15), d]; }, leg = c => { const s = get(F, 'hip' + c), d = norm(sub(get(F, 'kne' + c), s)); return [add(s, d, .3), d]; }, an = [[add(pel, py, -.04), py.map(v => -v)], arm('L'), arm('R'), leg('L'), leg('R')]; let e = 0;
    this.r.forEach((r, i) => { const [a, D] = an[i], [, K, C, lim] = REG[i]; if (!r.a || len(sub(a, r.a)) > .6 || dt > .2) { r.a = a; r.x = [0, 0, 0]; r.v = [0, 0, 0]; r.va = null; }
      if (dt > 1e-5) { const n = Math.max(1, Math.ceil(dt * 200)), h = dt / n, va = sub(a, r.a).map(v => v / dt), v0 = r.va || va, gd = -D[1], G = [-D[0] * gd, -1 - D[1] * gd, -D[2] * gd].map((v, j) => 9.8 * (v + D[j] * Math.min(0, gd) * .6)); if (!r.va) r.v = [...va]; for (let s = 1; s <= n; s++) { const vv = mix(v0, va, s / n); for (let j = 0; j < 3; j++) { r.v[j] += h * (-K * r.x[j] - C * (r.v[j] - vv[j]) - 1.5 * r.v[j] + G[j]); r.x[j] += h * (r.v[j] - vv[j]); } } r.va = va; r.a = a; const l = len(r.x); if (l > .3) r.x = r.x.map(v => v * .3 / l); }
      const l = len(r.x), k = l > 1e-6 ? lim * Math.tanh(l / lim) / l : 0; for (let j = 0; j < 3; j++) this.lag[i][j] = r.x[j] * k; e = Math.max(e, l * k / lim); });
    this.amp += (e - this.amp) * damp(9, dt); this.wave = (this.wave + dt * (1.2 + 11 * this.amp)) % (TAU * 10);
  }
  // 指の曲げ：床に近い手は平らに、打つときは張り、走るときは軽くにぎり、休むときはゆるめる
  hands(F, dt, o) {
    for (const [c, sg] of SIDE) { const y = F[I['han' + c] + 1], ov = o.hov?.[c]; let t = o.type ? S.SPK[o.type] || o.type === 'block' ? [-.05, .8] : [.18, .35] : [.36 + .3 * smooth(1.5, 4, o.sp || 0) + (o.q || 0) * (.17 + .07 * Math.sin(o.id * 2.4 + sg * 1.3)), .1 - .1 * (o.q || 0)]; if (o.cheer > .1 && y > F[I.nec + 1]) t = o.id % 2 ? [1, 0] : [-.1, .8]; if (ov) t = [t[0] + ((ov.c ?? .3) - t[0]) * ov.w, t[1] * (1 - ov.w)]; const G = o.grip && c === 'R'; if (G) t = [.5, .42]; const f = G ? 0 : 1 - smooth(.16, .42, y); t = [t[0] + (-.3 - t[0]) * f, t[1] + (.7 - t[1]) * f]; const k = damp(f > .1 ? 20 : 9, dt); this.c[c][0] += (t[0] - this.c[c][0]) * k; this.c[c][1] += (t[1] - this.c[c][1]) * k; }
  }
}
self.TakrawLife = { Life, Soft, POSE, get, add, sub, norm, mix, smooth };
if (typeof module !== 'undefined') module.exports = self.TakrawLife;
})();
