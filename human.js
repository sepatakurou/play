// 選手の体：つなぎ目のない 1 枚の皮ふと服を、骨に合わせて曲げて描く。動きは sim.js の骨の位置をそのまま使う
(function () {
'use strict';
const S = self.Takraw, T3 = self.THREE; if (!T3) return; const I = S.IDX, V = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z), Q = () => new T3.Quaternion();
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

// ---- 骨：体の芯 7 本 + 左右 15 本ずつ + 目 2 本 + 指 1 本につき 2 本 + 髪 3 本。…H は関節のつぶれを防ぐ、半分だけ曲がる骨 ----
const CORE = ['pel', 'sp1', 'sp2', 'che', 'nk1', 'nk2', 'hea'], LIMB = ['clav', 'shoH', 'ua1', 'ua2', 'elbH', 'fa1', 'fa2', 'hand', 'hipH', 'th1', 'th2', 'kneH', 'sh1', 'sh2', 'foot'], FING = [1, 2, 3, 4, 5].flatMap(f => [`f${f}a`, `f${f}b`]), BONES = [...CORE, ...LIMB.map(n => n + 'L'), ...LIMB.map(n => n + 'R'), 'eyeL', 'eyeR', ...FING.map(n => n + 'L'), ...FING.map(n => n + 'R'), 'hr1', 'hr2', 'hr3'], B = {}; BONES.forEach((n, i) => B[n] = i);
// 手足の向きを決める基準（外・上・前）。ここの真反対（体の後ろ内側）には手足が行かないので、急に裏返らない
const REF = { leg: V(0, -.4, .9).normalize(), arm: V(.6, 0, .8).normalize() };
const SOLE = [], PALM = { L: [], R: [] }; for (const x of [-.036, .036]) for (const [z, y] of [[-.078, -.085], [.09, -.09], [.165, -.079]]) SOLE.push(V(x, y, z)); for (const [k, s] of [['L', -1], ['R', 1]]) PALM[k].push(V(.055 * s, -.102, .073), V(.03 * s, -.19, 0), V(.03 * s, -.1, -.05), V(.028 * s, -.03, -.02), V(.028 * s, -.03, .02));
const XAX = V(1, 0, 0), DROP = .04, HANDL = .165; // 腕を下ろしたときの肩の下がり、手首から指先まで

const TMP = Array.from({ length: 7 }, () => V());
class Rig { // 1 コマ分の骨の位置と向き
  constructor() { this.p = BONES.map(() => V()); this.q = BONES.map(() => Q()); this.t = Array.from({ length: 26 }, () => V()); this.u = Array.from({ length: 8 }, Q); this.v = V(); this.m = new T3.Matrix4(); this.rest = null; this.curl = null; this.hov = null; this.flop = null; this.eyeAt = null; this.fc = {}; }
  basis(q, x, y, z) { this.m.makeBasis(x, y, z); return q.setFromRotationMatrix(this.m); }
  // 骨の向き dir（y の逆）と、曲がる軸 h（x）から向きを作る
  seg(q, dir, h) { const t = this.t, y = t[0].copy(dir).negate(), x = t[1].copy(h).addScaledVector(y, -h.dot(y)).normalize(), z = t[2].crossVectors(x, y); return this.basis(q, x, y, z); }
  // 軸 ax のまわりの、a から b へのねじれ（ラジアン）
  // 体の向き base のとき、もとの向き d0 の手足を d へ振る（基準の向きを経由する）
  swing(o, base, d0, ref, sx, d) { const r = this.t[23].set(ref.x * sx, ref.y, ref.z), a = this.u[5].setFromUnitVectors(d0, r); o.copy(base).multiply(a); r.applyQuaternion(base); return o.premultiply(this.u[5].setFromUnitVectors(r, d)); }
  // 関節のつぶれを防ぐ骨：もとの向きと今の向きの、ちょうど間まで振る
  half(o, base, d0, ref, sx, d) { const m = this.t[22].copy(d0).multiplyScalar(1).add(this.v.set(ref.x * sx, ref.y, ref.z).multiplyScalar(.6)).applyQuaternion(base).add(d).normalize(); return this.swing(o, base, d0, ref, sx, m); }
  // 床に近づくほど、つま先を下に向けられる角度を小さくする（着地の前に足首を起こす）。残りのめり込みは少しだけ持ち上げる
  footFloor(q, p) {
    const e = this.t, X = e[23].set(1, 0, 0).applyQuaternion(q), Yy = e[24].set(0, 1, 0).applyQuaternion(q).y, Zy = e[25].set(0, 0, 1).applyQuaternion(q).y, h = Math.max(p.y, .08), th = Math.atan2(-Zy, Yy), mx = h < .183 ? Math.asin(h / .183) - .447 : 1.124 + (h - .183) * 10;
    const o = Math.max(.25 - Math.abs(th - mx), 0) / .25, d = (Math.max(th - mx, 0) + o * o * .0625) * smooth(.15, .6, Math.hypot(Zy, Yy)) * (1 - smooth(2.3, 3, th)) * (1 - smooth(.24, .34, p.y)); if (d > 0) this.turn(q, X, -d);
    let m = 9; for (const o of SOLE) m = Math.min(m, p.y + e[24].copy(o).applyQuaternion(q).y); p.y += clamp(-m, 0, .035);
  }
  handFloor(q, p, pts) { // 手のひら・指が床にもぐる分だけ手首で起こし、残りを少し持ち上げる
    const w = this.t[24], ax = this.t[25]; let low = 0;
    for (let i = 0; i < 5; i++) { low = 0; let h = null; for (const o of pts) { w.copy(o).applyQuaternion(q); if (p.y + w.y < low) { low = p.y + w.y; h = o; } } if (!h || i === 4) break; w.copy(h).applyQuaternion(q); const l = Math.hypot(w.x, w.z); if (l < .02) break; ax.set(-w.z / l, 0, w.x / l); this.turn(q, ax, Math.min(-low * l / (l * l + .005), .25) * .7); }
    p.y += Math.min(-low, .035);
  }
  // 指：curl = [曲げ（0 が力を抜いた形）, 開き]。人さし指より小指のほうが深く曲がる
  fingers(s, R0) {
    const { p, q, u } = this, r = (R0 || this.rest)[s], h = q[B['hand' + s]], P = p[B['hand' + s]], b0 = B['f1a' + s];
    if (R0) { const iq = h.clone().invert(), D0 = D.fingers[s], ax = V(...D0.ax).applyQuaternion(iq).normalize(), pn = V(s === 'L' ? -1 : 1, 0, 0); r.fg = D0.fing.map(j => { const [a, b, c] = j.map(v => V(...v).sub(P).applyQuaternion(iq)), d = b.clone().sub(a); return { a, ab: d, ax, dir: Math.atan2(d.z, -d.y), th: d.clone().normalize().cross(pn).normalize() }; }); }
    const c = R0 ? null : this.curl?.[s], k = c ? c[0] : 0, w = c ? c[1] : 0, f = this.fc[s] ||= { k: 9, w: 9, a: r.fg.map(Q), b: r.fg.map(Q), o: r.fg.map(() => V()) };
    if (Math.abs(k - f.k) + Math.abs(w - f.w) > .004) { f.k = k; f.w = w; r.fg.forEach((g, i) => { const e = f.a[i], t = f.b[i]; if (!i) { e.setFromAxisAngle(g.th, c ? .1 + .45 * k : 0); t.setFromAxisAngle(g.th, c ? .1 + .6 * k : 0); } else { const v = .82 + .1 * i; e.setFromAxisAngle(XAX, c ? (g.dir - r.fg[2].dir) * (w * 1.15 - .72) : 0).multiply(u[5].setFromAxisAngle(g.ax, k * v)); t.setFromAxisAngle(g.ax, k * 1.25 * v); } f.o[i].copy(g.ab).applyQuaternion(e); t.premultiply(e); }); }
    r.fg.forEach((g, i) => { const n = b0 + i * 2; q[n].copy(h).multiply(f.a[i]); p[n].copy(g.a).applyQuaternion(h).add(P); q[n + 1].copy(h).multiply(f.b[i]); p[n + 1].copy(f.o[i]).applyQuaternion(h).add(p[n]); });
  }
  eyes(R0) { // 目玉：頭の向きの先で、見る物へ少しだけ動く
    const h = this.q[B.hea], H = this.p[B.hea], v = this.v; let y = 0, x = 0; if (!R0 && this.eyeAt) { v.set(...this.eyeAt).sub(H).applyQuaternion(this.u[5].copy(h).invert()).normalize(); y = clamp(Math.atan2(v.x, Math.max(v.z, .05)), -.5, .5); x = clamp(-Math.asin(clamp(v.y, -1, 1)) - .1, -.32, .3); }
    const g = this.u[6].setFromAxisAngle(this.t[24].set(0, 1, 0), y).multiply(this.u[7].setFromAxisAngle(this.t[25].set(1, 0, 0), x)); for (const [i, n] of [[0, B.eyeL], [1, B.eyeR]]) { this.q[n].copy(h).multiply(g); this.p[n].copy(this.eyeC[i]).applyQuaternion(h).add(H); }
  }
  // 髪：付け根から毛先の重りをぶら下げた振り子。頭の動きと重力に遅れてついていく（seg.p：つながる先の束。-1 は頭）。so：動きの記憶（life.js の Soft）
  mane(segs, so) {
    const { p, q, t, u } = this, dt = so.dt || 0, st = so.hr ||= segs.map(() => ({ P: V(), W: V(), T: V(), VT: V(), on: false })), T = t[0], O = t[1], S1 = t[2], D0 = t[3], d = t[4], G = t[5], vt = t[6], e = t[7], a = t[8]; if (so.hr0) { so.hr0 = false; for (const s of st) s.on = false; }
    for (let i = 0; i < 3; i++) {
      const g = segs[i], n = B.hr1 + i, s = st[i]; if (!g) { p[n].copy(p[B.hea]); q[n].copy(q[B.hea]); continue; } const b = g.p < 0 ? B.hea : B.hr1 + g.p, H = p[n].copy(g.off).applyQuaternion(q[b]).add(p[b]);
      D0.copy(g.d).applyQuaternion(q[b]); O.copy(g.o).applyQuaternion(q[b]); S1.copy(g.s).applyQuaternion(q[b]); T.copy(D0).multiplyScalar(g.l).add(H); if (!s.on || T.distanceTo(s.T) > .6 || dt > .2) { s.on = true; s.P.copy(T); s.T.copy(T); s.W.set(0, 0, 0); s.VT.set(0, 0, 0); s.first = true; }
      if (dt > 1e-5) { G.set(0, 1, 0).applyQuaternion(q[b]).multiplyScalar(9.8); G.y -= 9.8; vt.subVectors(T, s.T).divideScalar(dt); if (s.first) { s.W.copy(vt); s.VT.copy(vt); s.first = false; } const N = Math.max(1, Math.ceil(dt * 150)), h = dt / N; for (let j = 1; j <= N; j++) { const k = j / N; e.lerpVectors(s.T, T, k).sub(s.P); a.lerpVectors(s.VT, vt, k).sub(s.W); s.W.addScaledVector(e, g.K * h).addScaledVector(a, g.C * h).addScaledVector(s.W, -.7 * h).addScaledVector(G, h); s.P.addScaledVector(s.W, h); } s.T.copy(T); s.VT.copy(vt); }
      // 長さを保ち、頭へは食いこませず、外へも開きすぎない
      d.subVectors(s.P, H); if (g.c) { /* 首と背中に当てない */ const c0 = p[B.che], c1 = p[B.nk1]; d.normalize().multiplyScalar(g.l).add(H); a.subVectors(c1, c0); const k = clamp(e.subVectors(d, c0).dot(a) / a.lengthSq(), 0, 1); a.multiplyScalar(k).add(c0); e.subVectors(d, a); const l = e.length(); if (l < .105) d.addScaledVector(e, (.105 - l) / Math.max(l, .001)); d.sub(H); }
      let o = Math.atan2(d.dot(O), d.dot(D0)), w = Math.atan2(d.dot(S1), Math.hypot(d.dot(O), d.dot(D0))); const L = g.lim, o1 = clamp(o, L[0] * 1.5, L[1] * 1.5), w1 = clamp(w, L[2] * 1.5, L[3] * 1.5), m = Math.cos(w1); e.copy(D0).multiplyScalar(m * Math.cos(o1)).addScaledVector(O, m * Math.sin(o1)).addScaledVector(S1, Math.sin(w1)).multiplyScalar(g.l).add(H); if (o1 !== o || w1 !== w) { a.subVectors(s.P, e); const l = a.length(); if (l > .001) { a.divideScalar(l); const r = s.W.dot(a) - s.VT.dot(a); if (r > 0) s.W.addScaledVector(a, -r); } } s.P.copy(e);
      o = o1 > 0 ? L[1] * Math.tanh(o1 / L[1]) : L[0] * Math.tanh(o1 / L[0]); w = L[3] * Math.tanh(w1 / L[3]); const c = Math.cos(w); d.copy(g.d).multiplyScalar(c * Math.cos(o)).addScaledVector(g.o, c * Math.sin(o)).addScaledVector(g.s, Math.sin(w)); q[n].copy(q[b]).multiply(u[4].setFromUnitVectors(g.d, d));
    }
  }
  twist(a, b, ax) { const d = this.u[6].copy(a).invert().premultiply(b), s = d.x * ax.x + d.y * ax.y + d.z * ax.z; let w = 2 * Math.atan2(s, d.w); if (w > Math.PI) w -= 2 * Math.PI; if (w < -Math.PI) w += 2 * Math.PI; this.sure = smooth(.02, .3, s * s + d.w * d.w); /* 向きがほぼ真逆だとねじれは決まらないので、そこでは 0 に近づける */ return w; }
  turn(q, ax, w) { return q.premultiply(this.u[7].setFromAxisAngle(ax, w)); }
  solve(F, R0) { // F：sim.js の 1 コマ。R0：もとの姿勢のときだけ渡す
    const { p, q, t, u } = this, g = (n, o) => { const i = I[n]; return o.set(F[i], F[i + 1], F[i + 2]); }, R = R0 || this.rest;
    const x = t[3], y = t[4], z = t[5];
    g('pel', p[B.pel]); z.copy(g('pelF', z)); x.copy(g('hipL', x)).sub(g('hipR', y)).normalize(); z.addScaledVector(x, -z.dot(x)).normalize(); y.crossVectors(z, x); this.basis(q[B.pel], x, y, z); const py = t[6].copy(y);
    g('che', p[B.che]); z.copy(g('cheF', z)); x.copy(g('shoL', x)).sub(g('shoR', y)).normalize(); z.addScaledVector(x, -z.dot(x)).normalize(); y.crossVectors(z, x); this.basis(q[B.che], x, y, z); const cy = t[7].copy(y), cx = t[8].copy(x), cz = t[9].copy(z);
    const L = p[B.pel].distanceTo(p[B.che]); for (const [n, k] of [[B.sp1, .33], [B.sp2, .67]]) { const a = (1 - k) * (1 - k) * (1 + 2 * k), b = k * k * (3 - 2 * k), c = k * (1 - k) * (1 - k) * L, d = k * k * (k - 1) * L; p[n].set(0, 0, 0).addScaledVector(p[B.pel], a).addScaledVector(p[B.che], b).addScaledVector(py, c).addScaledVector(cy, d); q[n].slerpQuaternions(q[B.pel], q[B.che], k); }
    const nec = g('nec', p[B.nk1]); g('hea', p[B.hea]); y.copy(g('heaU', y)); z.copy(g('heaF', z)); z.addScaledVector(y, -z.dot(y)).normalize(); x.crossVectors(y, z); this.basis(q[B.hea], x, y, z); if (!R0) { /* 真上を見たとき、頭がくるっと回らないように */ const a = u[4].setFromUnitVectors(cz, z).multiply(q[B.che]), w = this.twist(a, q[B.hea], z); if (Math.abs(w) > 1.5) { q[B.hea].copy(a); this.turn(q[B.hea], z, Math.sign(w) * 1.5 * (1 - smooth(1.5, Math.PI, Math.abs(w)))); } } q[B.nk1].slerpQuaternions(q[B.che], q[B.hea], .35); q[B.nk2].slerpQuaternions(q[B.che], q[B.hea], .7); p[B.nk2].lerpVectors(nec, p[B.hea], .5); this.eyes(R0);
    for (const s of ['L', 'R']) {
      const o = s === 'L' ? 7 : 22, n = k => o + k, r = R[s];
      // 腕
      const sh = g('sho' + s, t[10]), el = g('elb' + s, t[11]), ha = g('han' + s, t[12]), ua = t[13], fa = t[14].subVectors(ha, el).normalize();
      if (!R0) { ua.subVectors(el, sh).normalize(); sh.addScaledVector(cy, -DROP * (1 - smooth(-.2, .8, ua.dot(cy) + .5))); } ua.subVectors(el, sh).normalize();
      const root = p[n(0)].copy(nec).addScaledVector(cx, (s === 'L' ? .02 : -.02)).addScaledVector(cy, -.045).addScaledVector(cz, .02), cd = t[15].subVectors(sh, root).normalize(); if (R0) r.cd = cd.clone().applyQuaternion(u[0].copy(q[B.che]).invert()); q[n(0)].setFromUnitVectors(t[16].copy(r.cd).applyQuaternion(q[B.che]), cd).multiply(q[B.che]);
      if (R0) r.ud = ua.clone().applyQuaternion(u[0].copy(q[n(0)]).invert()); const sx = s === 'L' ? 1 : -1, sw = this.swing(u[1], q[n(0)], r.ud, REF.arm, sx, ua);
      const hx = R0 ? t[17].copy(r.elb) : t[17].crossVectors(ua, fa).normalize(); this.seg(q[n(3)], ua, hx); this.seg(q[n(5)], fa, hx);
      if (R0) r.uq = u[0].copy(sw).invert().multiply(q[n(3)]).clone(); u[2].copy(sw).multiply(r.uq); let tw = this.twist(u[2], q[n(3)], ua); if (this.log) this.log['a' + s] = tw; q[n(2)].copy(u[2]); this.turn(q[n(2)], ua, soft(tw) * .5);
      p[n(2)].copy(sh); p[n(3)].copy(el); p[n(1)].copy(sh); this.half(q[n(1)], q[n(0)], r.ud, REF.arm, sx, ua);
      p[n(4)].copy(el); if (R0) r.eq = q[n(5)].clone().invert().multiply(q[n(3)]); q[n(4)].slerpQuaternions(q[n(3)], u[3].copy(q[n(5)]).multiply(r.eq), .5); p[n(5)].copy(el);
      // 手：親指の向きから。ひじの曲がりに対して無理のない範囲だけねじる。床に近いときは手のひらを床へ
      const hd = t[18].copy(fa), th = t[19];
      if (R0) { hd.copy(r.hand); th.copy(r.thumb); } else {
        const nt = t[20].copy(ua).negate(); nt.addScaledVector(fa, -nt.dot(fa)).normalize(); const w = g(s === 'R' ? 'palR' : 'cheF', t[21]); w.addScaledVector(fa, -w.dot(fa)); const l = w.length(); let a = 0; if (l > .05) { w.multiplyScalar(1 / l); a = Math.atan2(t[22].crossVectors(nt, w).dot(fa), nt.dot(w)); a = soft(a) * smooth(.12, .5, l); } th.copy(nt).applyAxisAngle(fa, a);
        const low = ha.y + hd.y * HANDL, k = 1 - smooth(.0, .16, low - .012); if (k > 0) { const h = t[21].set(hd.x, 0, hd.z); h.addScaledVector(cz, .5 * (1 - smooth(.1, .6, h.length()))).setY(0); h.normalize(); const vy = clamp((.02 - ha.y) / HANDL, -.95, .2), c = Math.sqrt(1 - vy * vy); h.multiplyScalar(c).setY(vy); hd.lerp(h, k).normalize(); const f = t[20].set(-hd.z, 0, hd.x).multiplyScalar(s === 'L' ? 1 : -1).normalize(); th.lerp(f, k); }
        const fp = this.flop?.[s]; if (fp) { t[20].set(fp[0], fp[1], fp[2]); hd.addScaledVector(t[20].addScaledVector(fa, -t[20].dot(fa)), 1 - k).normalize(); } /* 力の抜けた手首 */ const ov = this.hov?.[s]; if (ov?.d) { hd.lerp(t[20].set(...ov.d), ov.w).normalize(); th.lerp(t[20].set(...ov.t), ov.w); }
      }
      th.addScaledVector(hd, -th.dot(hd)).normalize(); y.copy(hd).negate(); x.crossVectors(y, th); this.basis(q[n(7)], x, y, th); p[n(7)].copy(ha); if (!R0 && ha.y < .24) this.handFloor(q[n(7)], p[n(7)], PALM[s]); this.fingers(s, R0);
      if (R0) r.fq = u[0].copy(q[n(5)]).invert().multiply(q[n(7)]).clone(); u[2].copy(q[n(5)]).multiply(r.fq); tw = this.twist(u[2], q[n(7)], fa); q[n(6)].copy(q[n(5)]); this.turn(q[n(6)], fa, soft(tw) * .6); p[n(6)].copy(ha);
      // 脚
      const hp = g('hip' + s, t[10]), kn = g('kne' + s, t[11]), ak = g('ank' + s, t[12]), td = ua.subVectors(kn, hp).normalize(), sd = fa.subVectors(ak, kn).normalize();
      if (R0) r.td = td.clone().applyQuaternion(u[0].copy(q[B.pel]).invert()); const lw = this.swing(u[1], q[B.pel], r.td, REF.leg, sx, td), kx = R0 ? t[17].copy(r.kne) : t[17].crossVectors(td, sd).normalize();
      this.seg(q[n(10)], td, kx); this.seg(q[n(12)], sd, kx); if (R0) r.tq = u[0].copy(lw).invert().multiply(q[n(10)]).clone(); u[2].copy(lw).multiply(r.tq); tw = this.twist(u[2], q[n(10)], td); if (this.log) this.log['l' + s] = tw; q[n(9)].copy(u[2]); this.turn(q[n(9)], td, soft(tw) * .5);
      p[n(8)].copy(hp); p[n(9)].copy(hp); p[n(10)].copy(kn); p[n(11)].copy(kn); p[n(12)].copy(kn); this.half(q[n(8)], q[B.pel], r.td, REF.leg, sx, td);
      if (R0) r.kq = q[n(12)].clone().invert().multiply(q[n(10)]); q[n(11)].slerpQuaternions(q[n(10)], u[3].copy(q[n(12)]).multiply(r.kq), .5);
      z.copy(g('a' + s, z)); y.copy(g('u' + s, y)); x.crossVectors(y, z).normalize(); y.normalize(); z.crossVectors(x, y); this.basis(q[n(14)], x, y, z); p[n(14)].copy(ak); if (!R0 && ak.y < .34) this.footFloor(q[n(14)], p[n(14)]); if (R0) r.oq = u[0].copy(q[n(12)]).invert().multiply(q[n(14)]).clone(); u[2].copy(q[n(12)]).multiply(r.oq); tw = this.twist(u[2], q[n(14)], sd); q[n(13)].copy(q[n(12)]); this.turn(q[n(13)], sd, soft(tw) * .5 * this.sure); p[n(13)].copy(ak);
    }
    return this;
  }
}
// 大きすぎるねじれは皮ふがしぼれて見えるので、60度をこえたら弱め、真逆（180度）で 0 に戻して飛ばないようにする
const soft = a => { const s = Math.sign(a), b = Math.abs(a); return b < 1.05 ? a : s * 1.05 * (1 - smooth(1.05, Math.PI, b)) + s * (b - 1.05) * .35 * (1 - smooth(1.6, Math.PI, b)); };
// ---- 形と絵 ----
const Look = self.TakrawLook, D = self.HumanData, raw = Uint8Array.from(atob(D.bin), c => c.charCodeAt(0)).buffer, TY = { '<i2': Int16Array, '<u2': Uint16Array, i1: Int8Array, u1: Uint8Array };
const arr = n => { const [o, l, t] = D.meta[n]; return new TY[t](raw, o, l); }, posOf = n => { const a = arr(n), f = new Float32Array(a.length); for (let i = 0; i < a.length; i++) f[i] = a[i] / 20000 + (i % 3 === 1 ? .9 : 0); return f; };
const wait = [], img = src => { const i = new Image(); wait.push(new Promise((ok, no) => { i.onload = ok; i.onerror = () => no(new Error('絵が読めない')); })); i.src = src; return i; };
const tex = (src, srgb) => { const t = new T3.Texture(img(src)); if (srgb) t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; wait.at(-1).then(() => t.needsUpdate = true); return t; };
const TX = { skin: tex(D.tex.skin, true), hair: tex(D.tex.hair, true), norm: tex(D.tex.norm, false) }, KITS = [img(D.tex.kit0), img(D.tex.kit1)];
const attr = (n, k, norm) => new T3.BufferAttribute(arr(n), k, norm), shared = n => ({ uv: attr(n + '.uv', 2, true), si: attr(n + '.si', 4), sw: attr(n + '.sw', 4, true), i: attr(n + '.i', 1) });
function geo(s, p, n) { const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(p, 3)); g.setAttribute('normal', new T3.BufferAttribute(n, 4, true)); g.setAttribute('uv', s.uv); g.setAttribute('skinIndex', s.si); g.setAttribute('skinWeight', s.sw); g.setAttribute('ao', new T3.BufferAttribute(Uint8Array.from({ length: n.length / 4 }, (_, i) => Math.max(0, n[i * 4 + 3]) * 2), 1, true)); if (s.mu) g.setAttribute('mu', s.mu); if (s.hl) g.setAttribute('hl', s.hl); g.setIndex(s.i); return g; }
const SKIN = shared('skin'), KITG = geo(shared('kit'), posOf('kit.p'), arr('kit.n')), u8 = (n, f) => { const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) f(i).forEach((v, j) => a[i * 4 + j] = Math.round(clamp(v, 0, 1) * 255)); return new T3.BufferAttribute(a, 4, true); }, faceIdx = arr('face.idx'), skinP = posOf('skin.p'), skinN = arr('skin.n');
// 服の揺れやすさ：[胴のすそ, そで, 短パンのすそ, 胸（息でふくらむ所）]
{ const p = KITG.attributes.position.array, v = arr('kit.uv'); KITG.setAttribute('cl', u8(p.length / 3, i => { const x = Math.abs(p[i * 3]), y = p[i * 3 + 1], z = p[i * 3 + 2]; if (y < .5) return [0, 0, 0, 0]; if (1 - v[i * 2 + 1] / 65535 >= .42) return [0, 0, smooth(.86, .63, y), 0]; const a = ((x - .185) * .651 - (y - 1.43) * .759) / .15, sl = smooth(.17, .23, x) * smooth(1.27, 1.29, y); return [smooth(1.2, .93, y) * (1 - sl), smooth(.1, 1.05, a) * sl, 0, (1 - sl) * smooth(1.06, 1.2, y) * smooth(1.46, 1.36, y) * (.45 + .55 * smooth(-.04, .08, z))]; })); }
// 筋肉：[ふくらはぎ, 力こぶ, ひざ上の内側, 前腕]
{ const p = arr('skin.p'), si = arr('skin.si'), sw = arr('skin.sw'), at = (n, c) => V(...D.rest.slice(I[n + c], I[n + c] + 3)), a = V(), d = V(), o = V(), zone = (P, A, C, t0, w, f, e) => { d.subVectors(C, A); const L = d.length(); d.divideScalar(L); a.subVectors(P, A); const t = a.dot(d) / L; o.copy(a).addScaledVector(d, -t * L).normalize(); return Math.exp(-(((t - t0) / w) ** 2)) * smooth(e, 1, o.dot(f)); }, P = V(), back = V(0, 0, -1), hin = {}; for (const c of ['L', 'R']) { const ua = at('elb', c).sub(at('sho', c)).normalize(), fa = at('han', c).sub(at('elb', c)).normalize(); hin[c] = fa.addScaledVector(ua, -fa.dot(ua)).normalize(); }
  SKIN.mu = u8(p.length / 3, i => { P.set(p[i * 3] / 20000, p[i * 3 + 1] / 20000 + .9, p[i * 3 + 2] / 20000); const c = P.x > 0 ? 'L' : 'R'; let leg = 0, arm = 0; for (let j = 0; j < 4; j++) { const n = BONES[si[i * 4 + j]], w = sw[i * 4 + j] / 255; if (/^(th|sh\d|kne)/.test(n)) leg += w; if (/^(ua|fa|elb)/.test(n)) arm += w; } const H = at('hip', c), K = at('kne', c), A = at('ank', c), S0 = at('sho', c), E = at('elb', c), W = at('han', c); return [leg * zone(P, K, A, .27, .17, back, -.5), arm * zone(P, S0, E, .58, .22, hin[c], -.35), leg * zone(P, H, K, .84, .08, V(c === 'L' ? -.55 : .55, 0, .83), -.1), arm * zone(P, E, W, .22, .18, hin[c], -.6)]; }); }
// 6 人で 1 つの体を使い、頭だけ差しかえる
const skinGeo = (k, a = posOf(`face${k}.p`), b = arr(`face${k}.n`), wrap) => { const p = skinP.slice(), n = skinN.slice(); faceIdx.forEach((v, i) => { for (let j = 0; j < 3; j++) { p[v * 3 + j] = a[i * 3 + j]; n[v * 4 + j] = b[i * 4 + j]; } }); const h = wrap ? new Float32Array(p.length / 3) : new Uint8Array(p.length / 3), c = arr(`face${k}.h`); faceIdx.forEach((v, i) => h[v] = wrap ? c[i] / 255 : c[i]); if (wrap) sleeves(h, wrap); return geo({ ...SKIN, hl: new T3.BufferAttribute(h, 1, !wrap) }, p, n); };
// サポーター：黒くする所を、うでや脚の骨にそった長さで決める（生え際を暗くする値を、マイナスにして使うので、描く重さは変わらない。-1 の線がふち）。例 ['fa', 'R', .1, 1]
function sleeves(h, wrap) { const p = arr('skin.p'), si = arr('skin.si'), sw = arr('skin.sw'), at = n => V(...D.rest.slice(I[n], I[n] + 3)), P = V(), a = V(), d = V(), LIMB = { ua: ['sho', 'elb'], fa: ['elb', 'han'], th: ['hip', 'kne'], sh: ['kne', 'ank'] }; for (const [q, c, t0, t1] of wrap) { const A = at(LIMB[q][0] + c), C = at(LIMB[q][1] + c); d.subVectors(C, A); const L = d.lengthSq(), leg = q === 'th' || q === 'sh', re = leg ? /^(th|sh\d|kne)/ : /^(ua|fa|elb)/; for (let i = 0; i < h.length; i++) { P.set(p[i * 3] / 20000, p[i * 3 + 1] / 20000 + .9, p[i * 3 + 2] / 20000); if ((P.x > 0) !== (c === 'L')) continue; let w = 0; for (let j = 0; j < 4; j++) if (re.test(BONES[si[i * 4 + j]])) w += sw[i * 4 + j]; if (w < 128) continue; const t = a.subVectors(P, A).dot(d) / L; const e = Math.min(t - t0, t1 - t) * Math.sqrt(L) / .02; if (e > -1) h[i] = Math.min(h[i] > 0 ? 0 : h[i], -Math.min(2, 1 + e)); } } }
// 6 つの顔を混ぜた、別の人の頭。髪は k の髪を、頭の形のちがう分だけずらして合わせる
const FP = [0, 1, 2, 3, 4, 5].map(k => posOf(`face${k}.p`)), HEADS = {};
function head(o) {
  const k = o.hair, a = new Float32Array(FP[0].length), b = new Int8Array(a.length / 3 * 4), Ns = o.mix.map((w, j) => w ? arr(`face${j}.n`) : null); for (let i = 0; i < a.length; i++) { let v = 0; o.mix.forEach((w, j) => { if (w) v += w * FP[j][i]; }); a[i] = v; } for (let i = 0; i < b.length; i++) { let v = 0; o.mix.forEach((w, j) => { if (w) v += w * Ns[j][i]; }); b[i] = Math.max(-127, Math.min(127, Math.round(v))); }
  const hp = posOf(`hair${k}.p`), F = FP[k]; for (let i = 0; i < hp.length; i += 3) { let best = 1e9, at = 0; for (let j = 0; j < F.length; j += 3) { const e = (F[j] - hp[i]) ** 2 + (F[j + 1] - hp[i + 1]) ** 2 + (F[j + 2] - hp[i + 2]) ** 2; if (e < best) { best = e; at = j; } } for (let j = 0; j < 3; j++) hp[i + j] += a[at + j] - F[at + j]; }
  const hn = arr(`hair${k}.n`).slice(); if (o.buzz) for (let i = 0; i < hp.length; i += 3) { // 坊主：眉とまつげはそのまま、髪を頭のすぐ上まで寝かせる
    if (Math.abs(hp[i]) < .064 && hp[i + 1] > 1.622 && hp[i + 1] < 1.668 && hp[i + 2] > .085) continue; let W = 0; const q = [0, 0, 0], m = [0, 0, 0]; for (let j = 0, v = 0; j < a.length; j += 3, v += 4) { const d = (a[j] - hp[i]) ** 2 + (a[j + 1] - hp[i + 1]) ** 2 + (a[j + 2] - hp[i + 2]) ** 2; if (d > .0025) continue; const w = 1 / (d + 2e-5) ** 3; W += w; for (let t = 0; t < 3; t++) { q[t] += w * a[j + t]; m[t] += w * b[v + t]; } }
    if (!W) continue; const l = Math.hypot(...m) || 1, h = m.reduce((s, v, t) => s + v / l * (hp[i + t] - q[t] / W), 0) - .0035; for (let t = 0; t < 3; t++) { if (h > 0) hp[i + t] -= m[t] / l * h; hn[i / 3 * 4 + t] = Math.round(127 * m[t] / l); }
  }
  return { skin: skinGeo(k, a, b, o.wrap), hair: geo(shared('hair' + k), hp, hn), eyes: [0, 1].map(e => [0, 1, 2].map(c => o.mix.reduce((v, w, j) => v + w * D.eyes[j][e][c], 0))) };
}
const TONE = [[.80, .66, .56], [.62, .49, .41], [.90, .76, .66], [.50, .385, .32], [.77, .635, .54], [.68, .545, .46]], HAIRC = [0x4a4038, 0x3a3430, 0x54463a, 0x332e2b, 0x453b34, 0x3d3631];
for (const s of ['L', 'R']) for (const k in D.axes[s]) D.axes[s][k] = V(...D.axes[s][k]);
const HEA0 = V(...D.rest.slice(I.hea, I.hea + 3)), eyeC = k => D.eyes[k].map(e => V(...e).sub(HEA0)), manes = D.hair.map(l => l.map((g, i) => { const d = V(...g.d), o = V(...g.o), h = V(...g.h), P = g.p < 0 ? null : l[g.p]; return { ...g, d, o, h, s: V().crossVectors(d, o).normalize(), off: P ? h.clone().sub(V(...P.h)) : h }; })), rest0 = new Rig(); rest0.eyeC = eyeC(0); rest0.solve(D.rest, D.axes); const INV = BONES.map((_, i) => new T3.Matrix4().compose(rest0.p[i], rest0.q[i], V(1, 1, 1)).invert());

// 布：遅れてついてくる分だけずらし（体のほうへは少しだけ）、細かい波を重ね、波の傾きを光の向きにも反映する
const REGN = [0, 1, 2, 3, 4], CLOTH = `#include <skinnormal_vertex>
vec3 clothD = vec3( 0. ); { vec3 cn = normalize( objectNormal ); float le = step( 0., position.x ); clothD = uLag[0] * cl.x + mix( uLag[2], uLag[1], le ) * cl.y + mix( uLag[4], uLag[3], le ) * cl.z; float lg = length( clothD ), inw = min( dot( clothD, cn ), 0. ); clothD -= cn * inw * .82;
 vec3 k1 = vec3( 52., 16., 44. ), k2 = vec3( -36., 27., 58. ); float f1 = dot( position, k1 ) + uWave.x, f2 = dot( position, k2 ) - uWave.x * 1.3, am = min( .006, ( cl.x + cl.y + cl.z ) * .0014 + lg * uWave.y ); clothD += cn * ( am * ( sin( f1 ) + .6 * sin( f2 ) + .8 ) + cl.w * uWave.z + min( 1., cl.y * 1.6 + cl.z * .7 ) * uWave.w );
 vec3 gr = mat3( skinMatrix ) * ( am * ( cos( f1 ) * k1 + .6 * cos( f2 ) * k2 ) ); objectNormal = cn - ( gr - cn * dot( gr, cn ) ); }`;
class Figure {
  constructor(scene, kit, num, k, lite) {
    this.g = new T3.Group(); scene.add(this.g); this.rig = new Rig(); this.rig.rest = D.axes; this.bone(k % 6, D.eyes[k % 6]); this.m = new T3.Matrix4(); this.one = V(1, 1, 1);
    const sk = this.sk = new T3.Skeleton(BONES.map(() => new T3.Bone()), INV); sk.computeBoneTexture(); sk.update = () => {};
    const team = kit.shirt === 0x24489a ? 1 : 0, c = document.createElement('canvas'); c.width = c.height = 1024; const map = new T3.CanvasTexture(c); map.colorSpace = T3.SRGBColorSpace; map.anisotropy = 8; this.paint = (im = KITS[team], ink = kit.num) => { this.draw(c, im, ink, num); map.needsUpdate = true; };
    this.lag = REGN.map(() => V()); this.wave = { value: new T3.Vector4() }; this.muL = { value: new T3.Vector4() }; this.muR = { value: new T3.Vector4() };
    const skin = new T3.MeshStandardMaterial({ map: TX.skin, color: new T3.Color(...TONE[k % 6]), roughness: .56 }), [ex, ey, ew] = D.eye;
    if (!lite) { skin.bumpMap = TX.skin; skin.bumpScale = 1.1; } skin.onBeforeCompile = s => { Look.skin(s, lite); s.uniforms.uML = this.muL; s.uniforms.uMR = this.muR; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 mu; attribute float hl; varying float vHl; uniform vec4 uML, uMR;').replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += normalize( objectNormal ) * dot( mu, position.x > 0. ? uML : uMR ); vHl = hl;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHl;').replace('#include <map_fragment>', `#ifdef USE_MAP\n vec4 tx = texture2D( map, vMapUv ); bool eye = vMapUv.x > ${ex.toFixed(5)} && vMapUv.x < ${(ex + ew).toFixed(5)} && vMapUv.y > ${ey.toFixed(5)} && vMapUv.y < ${(ey + ew).toFixed(5)}; eyeK = eye ? 1. : 0.; diffuseColor = eye ? vec4( tx.rgb * .8, 1. ) : diffuseColor * tx; if ( ! eye ) diffuseColor.rgb *= mix( vec3( 1. ), vec3( .24, .22, .22 ), max( 0., vHl ) * ( .55 + .4 * vHl ) ); /* 生え際 */ float band = eye ? 0. : smoothstep( .92, 1.08, - vHl ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .022, .024, .028 ), band ); /* 黒いサポーター */\n#endif`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = eye ? .12 : mix( roughness, .85, band );'); };
    const cloth = new T3.MeshStandardMaterial({ map, normalMap: TX.norm, normalScale: new T3.Vector2(1.1, 1.1), roughness: .84, side: T3.DoubleSide }), hair = new T3.MeshStandardMaterial({ map: TX.hair, color: new T3.Color(HAIRC[k % 6]).multiplyScalar(.95), roughness: .46, side: T3.DoubleSide, alphaTest: .4, alphaToCoverage: true, blending: T3.CustomBlending, blendSrc: T3.OneFactor, blendDst: T3.ZeroFactor });
    cloth.onBeforeCompile = s => { Look.cloth(s, lite); s.uniforms.uLag = { value: this.lag }; s.uniforms.uWave = this.wave; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cl; uniform vec3 uLag[5]; uniform vec4 uWave;').replace('#include <skinnormal_vertex>', CLOTH).replace('#include <skinning_vertex>', '#include <skinning_vertex>\ntransformed += clothD;'); };
    hair.onBeforeCompile = s => Look.hair(s); // 毛先をなめらかに
    const add = (g, m) => { const o = new T3.SkinnedMesh(g, m); o.bind(sk, new T3.Matrix4()); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; this.g.add(o); return o; };
    this.skin = add(skinGeo(k % 6), skin); this.kit = add(KITG, cloth); this.hair = add(geo(shared('hair' + k % 6), posOf(`hair${k % 6}.p`), arr(`hair${k % 6}.n`)), hair); this.hair.castShadow = !lite;
    this.own = { k: k % 6, skin: this.skin.geometry, hair: this.hair.geometry, eyes: D.eyes[k % 6], tone: TONE[k % 6], hairc: HAIRC[k % 6] }; this.fit = null;
  }
  bone(k, eyes) { this.rig.eyeC = eyes.map(e => V(...e).sub(HEA0)); this.hr = manes[k]; this.inv = INV.map((m, i) => i >= B.hr1 ? new T3.Matrix4().makeTranslation(...HEA0.clone().add(this.hr[i - B.hr1]?.h || V()).negate().toArray()) : i === B.eyeL || i === B.eyeR ? new T3.Matrix4().makeTranslation(...eyes[i - B.eyeL].map(v => -v)) : m); }
  // 別の選手に入れかわる（o なしで元の選手）。骨組みと足の長さは同じなので、当たり方は変わらない
  become(o) {
    const w = this.own, k = o ? o.hair : w.k, G = o ? HEADS[o.id] ||= head(o) : w; this.skin.geometry = G.skin; this.hair.geometry = G.hair; this.bone(k, G.eyes); this.skin.material.color.setRGB(...(o ? o.tone : w.tone)); this.hair.material.color.set(o ? o.hairc : w.hairc).multiplyScalar(o && o.shine || .95); this.hair.material.roughness = o && o.buzz ? .95 : .46; this.fit = o ? o.fit : null; if (this.soft) this.soft.hr = null;
  }
  draw(c, im, ink, num) {
    const x = c.getContext('2d'), put = ([u, v, mx, my, sg], h) => { x.save(); x.translate(u, v); x.scale(sg * mx / 100, my / 100); x.font = `800 ${h * 100 / .73}px "M PLUS 1",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText(num, 0, h * 50); x.restore(); };
    x.drawImage(im, 0, 0); x.fillStyle = ink; put([...D.num.back.slice(0, 4), 1], .235); put([...D.num.chest.slice(0, 4), 1], .10);
  }
  // soft：服と手（life.js）。b：息の深さ
  feel(F, soft, b) {
    this.soft = soft; this.rig.curl = soft.c; soft.lag.forEach((v, i) => this.lag[i].set(...v)); const fit = this.fit; this.wave.value.set(soft.wave, .16, b * .011 + (fit ? fit[0] : 0), fit ? Math.max(0, fit[1]) : 0);
    for (const [c, m] of [['L', this.muL], ['R', this.muR]]) { const g = (n, o) => { const i = I[n]; return o.set(F[i], F[i + 1], F[i + 2]); }, [h, k, a, s, e, w, d] = TMP, bend = (x, y, z) => { d.subVectors(y, x).normalize(); w.subVectors(z, y).normalize(); return clamp(1 - d.dot(w), 0, 1.6); }; g('hip' + c, h); g('kne' + c, k); g('ank' + c, a); const kb = bend(h, k, a); d.subVectors(k, a).normalize(); const pf = clamp(-d.dot(g('a' + c, w)) * 1.2 + .15, 0, 1), dn = 1 - smooth(.1, .5, a.y); g('sho' + c, s); g('elb' + c, e); g('han' + c, h); const eb = bend(s, e, h), lo = 1 - smooth(.12, .4, h.y); m.value.set(.008 * Math.max(pf, .5 * kb * dn), .009 * smooth(.2, 1.3, eb) + .003 * lo, .007 * clamp(kb * 2, 0, 1) * dn + .003 * dn, .004 * Math.max(clamp(soft.c[c][0], 0, 1), lo)); if (fit) { m.value.x += fit[3]; m.value.y += fit[1]; m.value.z += fit[2]; m.value.w += fit[1] * .8; } }
  }
  pose(F) { const { p, q } = this.rig.solve(F), so = this.soft; if (so) this.rig.mane(this.hr, so); const a = this.sk.boneMatrices, m = this.m; for (let i = 0; i < BONES.length; i++) m.compose(p[i], q[i], this.one).multiply(this.inv[i]).toArray(a, i * 16); this.sk.boneTexture.needsUpdate = true; }
}
const ready = Promise.all(wait);
self.Human = { REF, Rig, BONES, B, Figure, ready, INV, KITS };
})();
