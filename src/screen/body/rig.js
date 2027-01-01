// 計算した骨の位置から、全身の骨の向きを決める（指・目・髪もここ）
(() => {
  'use strict';
  const T3 = self.THREE;
  const I = self.Takraw.IDX;
  const Human = self.Human;
  if (!T3) return;
  const { V, Q, clamp, smooth, BONES, B, REF, SOLE, PALM, XAX, DROP, HANDL } = Human; // screen/body/bones.js

  // にぎりこぶしの親指：根もと・先の向き [手のひら側, 指先の反対, 親指側]
  const THUMB = [
    [0.62, -0.75, 0.28],
    [0.42, -0.35, -0.85],
  ];
  const TMP = Array.from({ length: 7 }, () => V());

  // 1 コマ分の骨の位置と向き

  class Rig {
    constructor() {
      this.p = BONES.map(() => V());
      this.q = BONES.map(() => Q());
      this.t = Array.from({ length: 26 }, () => V());
      this.u = Array.from({ length: 8 }, Q);
      this.v = V();
      this.m = new T3.Matrix4();
      this.rest = null;
      this.curl = null;
      this.hov = null;
      this.flop = null;
      this.eyeAt = null;
      this.fc = {};
    }
    basis(q, x, y, z) {
      this.m.makeBasis(x, y, z);
      return q.setFromRotationMatrix(this.m);
    }
    // 骨の向き dir（y の逆）と、曲がる軸 h（x）から向きを作る
    seg(q, dir, h) {
      const t = this.t,
        y = t[0].copy(dir).negate(),
        x = t[1].copy(h).addScaledVector(y, -h.dot(y)).normalize(),
        z = t[2].crossVectors(x, y);
      return this.basis(q, x, y, z);
    }
    // 軸 ax のまわりの、a から b へのねじれ（ラジアン）
    // 体の向き base のとき、もとの向き d0 の手足を d へ振る（基準の向きを経由する）
    swing(o, base, d0, ref, sx, d) {
      const r = this.t[23].set(ref.x * sx, ref.y, ref.z),
        a = this.u[5].setFromUnitVectors(d0, r);
      o.copy(base).multiply(a);
      r.applyQuaternion(base);
      return o.premultiply(this.u[5].setFromUnitVectors(r, d));
    }
    // 関節のつぶれを防ぐ骨：もとの向きと今の向きの、ちょうど間まで振る
    half(o, base, d0, ref, sx, d) {
      const m = this.t[22]
        .copy(d0)
        .multiplyScalar(1)
        .add(this.v.set(ref.x * sx, ref.y, ref.z).multiplyScalar(0.6))
        .applyQuaternion(base)
        .add(d)
        .normalize();
      return this.swing(o, base, d0, ref, sx, m);
    }
    // 床に近づくほど、つま先を下に向けられる角度を小さくする（着地の前に足首を起こす）。残りのめり込みは少しだけ持ち上げる
    footFloor(q, p) {
      const e = this.t,
        X = e[23].set(1, 0, 0).applyQuaternion(q),
        Yy = e[24].set(0, 1, 0).applyQuaternion(q).y,
        Zy = e[25].set(0, 0, 1).applyQuaternion(q).y,
        h = Math.max(p.y, 0.08),
        th = Math.atan2(-Zy, Yy),
        mx = h < 0.183 ? Math.asin(h / 0.183) - 0.447 : 1.124 + (h - 0.183) * 10;
      const o = Math.max(0.25 - Math.abs(th - mx), 0) / 0.25,
        d =
          (Math.max(th - mx, 0) + o * o * 0.0625) *
          smooth(0.15, 0.6, Math.hypot(Zy, Yy)) *
          (1 - smooth(2.3, 3, th)) *
          (1 - smooth(0.24, 0.34, p.y));
      if (d > 0) this.turn(q, X, -d);
      let m = 9;
      for (const o of SOLE) m = Math.min(m, p.y + e[24].copy(o).applyQuaternion(q).y);
      p.y += clamp(-m, 0, 0.035);
    }

    // 手のひら・指が床にもぐる分だけ手首で起こし、残りを少し持ち上げる
    handFloor(q, p, pts) {
      const w = this.t[24],
        ax = this.t[25];
      let low = 0;
      for (let i = 0; i < 5; i++) {
        low = 0;
        let h = null;
        for (const o of pts) {
          w.copy(o).applyQuaternion(q);
          if (p.y + w.y < low) {
            low = p.y + w.y;
            h = o;
          }
        }
        if (!h || i === 4) break;
        w.copy(h).applyQuaternion(q);
        const l = Math.hypot(w.x, w.z);
        if (l < 0.02) break;
        ax.set(-w.z / l, 0, w.x / l);
        this.turn(q, ax, Math.min((-low * l) / (l * l + 0.005), 0.25) * 0.7);
      }
      p.y += Math.min(-low, 0.035);
    }
    // 指：curl = [曲げ（0 が力を抜いた形）, 開き]。人さし指より小指のほうが深く曲がる
    fingers(s, R0) {
      const { p, q, u } = this,
        r = (R0 || this.rest)[s],
        h = q[B['hand' + s]],
        P = p[B['hand' + s]],
        b0 = B['f1a' + s];
      if (R0) {
        const iq = h.clone().invert(),
          D0 = Human.D.fingers[s],
          ax = V(...D0.ax)
            .applyQuaternion(iq)
            .normalize(),
          pn = V(s === 'L' ? -1 : 1, 0, 0);
        r.fg = D0.fing.map(j => {
          const [a, b, c] = j.map(v =>
              V(...v)
                .sub(P)
                .applyQuaternion(iq)
            ),
            d = b.clone().sub(a);
          return {
            a,
            ab: d,
            bc: c.sub(b).normalize(),
            ax,
            dir: Math.atan2(d.z, -d.y),
            th: d.clone().normalize().cross(pn).normalize(),
          };
        });
      }
      const c = R0 ? null : this.curl?.[s],
        k = c ? c[0] : 0,
        w = c ? c[1] : 0,
        f = (this.fc[s] ||= { k: 9, w: 9, a: r.fg.map(Q), b: r.fg.map(Q), o: r.fg.map(() => V()) });
      if (Math.abs(k - f.k) + Math.abs(w - f.w) > 0.004) {
        f.k = k;
        f.w = w;
        // にぎりこぶし（1 をこえた分）：指の根もとは直角くらいで止め、親指は指の上に重ねる
        const fist = smooth(1, 1.5, k);
        r.fg.forEach((g, i) => {
          const e = f.a[i],
            t = f.b[i];
          if (!i) {
            e.setFromAxisAngle(g.th, c ? 0.1 + 0.45 * k : 0);
            t.setFromAxisAngle(g.th, c ? 0.1 + 0.6 * k : 0).premultiply(e);
            if (fist) {
              const palm = V().crossVectors(g.ax, r.fg[2].ab).normalize(),
                lay = (d, x, y, z) =>
                  u[5].setFromUnitVectors(d, V(0, y, z).addScaledVector(palm, x).normalize());
              e.slerp(lay(g.ab.clone().normalize(), ...THUMB[0]), fist);
              t.slerp(lay(g.bc, ...THUMB[1]), fist);
            }
          } else {
            const v = 0.82 + 0.1 * i;
            e.setFromAxisAngle(XAX, c ? (g.dir - r.fg[2].dir) * (w * 1.15 - 0.72) : 0).multiply(
              u[5].setFromAxisAngle(g.ax, Math.min(k * v, 1.5))
            );
            t.setFromAxisAngle(g.ax, Math.min(k * 1.25 * v, 2)).premultiply(e);
          }
          f.o[i].copy(g.ab).applyQuaternion(e);
        });
      }
      r.fg.forEach((g, i) => {
        const n = b0 + i * 2;
        q[n].copy(h).multiply(f.a[i]);
        p[n].copy(g.a).applyQuaternion(h).add(P);
        q[n + 1].copy(h).multiply(f.b[i]);
        p[n + 1].copy(f.o[i]).applyQuaternion(h).add(p[n]);
      });
    }

    // 目玉：頭の向きの先で、見る物へ少しだけ動く
    eyes(R0) {
      const h = this.q[B.hea],
        H = this.p[B.hea],
        v = this.v;
      let y = 0,
        x = 0;
      if (!R0 && this.eyeAt) {
        v.set(...this.eyeAt)
          .sub(H)
          .applyQuaternion(this.u[5].copy(h).invert())
          .normalize();
        y = clamp(Math.atan2(v.x, Math.max(v.z, 0.05)), -0.5, 0.5);
        x = clamp(-Math.asin(clamp(v.y, -1, 1)) - 0.1, -0.32, 0.3);
      }
      const g = this.u[6]
        .setFromAxisAngle(this.t[24].set(0, 1, 0), y)
        .multiply(this.u[7].setFromAxisAngle(this.t[25].set(1, 0, 0), x));
      for (const [i, n] of [
        [0, B.eyeL],
        [1, B.eyeR],
      ]) {
        this.q[n].copy(h).multiply(g);
        this.p[n].copy(this.eyeC[i]).applyQuaternion(h).add(H);
      }
    }
    // 髪：付け根から毛先の重りをぶら下げた振り子。頭の動きと重力に遅れてついていく（seg.p：つながる先の束。-1 は頭）。so：動きの記憶（life.js の Soft）
    mane(segs, so) {
      const { p, q, t, u } = this,
        dt = so.dt || 0,
        // 別の選手に入れかわって髪の束がふえたら、作り直す（すみの小窓は、前の選手の記憶を持っていることがある）
        st =
          so.hr && so.hr.length >= segs.length
            ? so.hr
            : (so.hr = segs.map(() => ({ P: V(), W: V(), T: V(), VT: V(), on: false }))),
        T = t[0],
        O = t[1],
        S1 = t[2],
        D0 = t[3],
        d = t[4],
        G = t[5],
        vt = t[6],
        e = t[7],
        a = t[8];
      if (so.hr0) {
        so.hr0 = false;
        for (const s of st) s.on = false;
      }
      for (let i = 0; i < 3; i++) {
        const g = segs[i],
          n = B.hr1 + i,
          s = st[i];
        if (!g) {
          p[n].copy(p[B.hea]);
          q[n].copy(q[B.hea]);
          continue;
        }
        const b = g.p < 0 ? B.hea : B.hr1 + g.p,
          H = p[n].copy(g.off).applyQuaternion(q[b]).add(p[b]);
        D0.copy(g.d).applyQuaternion(q[b]);
        O.copy(g.o).applyQuaternion(q[b]);
        S1.copy(g.s).applyQuaternion(q[b]);
        T.copy(D0).multiplyScalar(g.l).add(H);
        if (!s.on || T.distanceTo(s.T) > 0.6 || dt > 0.2) {
          s.on = true;
          s.P.copy(T);
          s.T.copy(T);
          s.W.set(0, 0, 0);
          s.VT.set(0, 0, 0);
          s.first = true;
        }
        if (dt > 1e-5) {
          G.set(0, 1, 0).applyQuaternion(q[b]).multiplyScalar(9.8);
          G.y -= 9.8;
          vt.subVectors(T, s.T).divideScalar(dt);
          if (s.first) {
            s.W.copy(vt);
            s.VT.copy(vt);
            s.first = false;
          }
          const N = Math.max(1, Math.ceil(dt * 150)),
            h = dt / N;
          for (let j = 1; j <= N; j++) {
            const k = j / N;
            e.lerpVectors(s.T, T, k).sub(s.P);
            a.lerpVectors(s.VT, vt, k).sub(s.W);
            s.W.addScaledVector(e, g.K * h)
              .addScaledVector(a, g.C * h)
              .addScaledVector(s.W, -0.7 * h)
              .addScaledVector(G, h);
            s.P.addScaledVector(s.W, h);
          }
          s.T.copy(T);
          s.VT.copy(vt);
        }
        // 長さを保ち、頭へは食いこませず、外へも開きすぎない
        d.subVectors(s.P, H);
        if (g.c) {
          /* 首と背中に当てない */ const c0 = p[B.che],
            c1 = p[B.nk1];
          d.normalize().multiplyScalar(g.l).add(H);
          a.subVectors(c1, c0);
          const k = clamp(e.subVectors(d, c0).dot(a) / a.lengthSq(), 0, 1);
          a.multiplyScalar(k).add(c0);
          e.subVectors(d, a);
          const l = e.length();
          if (l < 0.105) d.addScaledVector(e, (0.105 - l) / Math.max(l, 0.001));
          d.sub(H);
        }
        let o = Math.atan2(d.dot(O), d.dot(D0)),
          w = Math.atan2(d.dot(S1), Math.hypot(d.dot(O), d.dot(D0)));
        const L = g.lim,
          o1 = clamp(o, L[0] * 1.5, L[1] * 1.5),
          w1 = clamp(w, L[2] * 1.5, L[3] * 1.5),
          m = Math.cos(w1);
        e.copy(D0)
          .multiplyScalar(m * Math.cos(o1))
          .addScaledVector(O, m * Math.sin(o1))
          .addScaledVector(S1, Math.sin(w1))
          .multiplyScalar(g.l)
          .add(H);
        if (o1 !== o || w1 !== w) {
          a.subVectors(s.P, e);
          const l = a.length();
          if (l > 0.001) {
            a.divideScalar(l);
            const r = s.W.dot(a) - s.VT.dot(a);
            if (r > 0) s.W.addScaledVector(a, -r);
          }
        }
        s.P.copy(e);
        o = o1 > 0 ? L[1] * Math.tanh(o1 / L[1]) : L[0] * Math.tanh(o1 / L[0]);
        w = L[3] * Math.tanh(w1 / L[3]);
        const c = Math.cos(w);
        d.copy(g.d)
          .multiplyScalar(c * Math.cos(o))
          .addScaledVector(g.o, c * Math.sin(o))
          .addScaledVector(g.s, Math.sin(w));
        q[n].copy(q[b]).multiply(u[4].setFromUnitVectors(g.d, d));
      }
    }
    twist(a, b, ax) {
      const d = this.u[6].copy(a).invert().premultiply(b),
        s = d.x * ax.x + d.y * ax.y + d.z * ax.z;
      let w = 2 * Math.atan2(s, d.w);
      if (w > Math.PI) w -= 2 * Math.PI;
      if (w < -Math.PI) w += 2 * Math.PI;
      // 向きがほぼ真逆だとねじれは決まらないので、そこでは 0 に近づける
      this.sure = smooth(0.02, 0.3, s * s + d.w * d.w);
      return w;
    }
    turn(q, ax, w) {
      return q.premultiply(this.u[7].setFromAxisAngle(ax, w));
    }

    // F：計算した 1 コマ分の骨の位置。R0：もとの姿勢のときだけ渡す
    solve(F, R0) {
      const { p, q, t, u } = this,
        g = (n, o) => {
          const i = I[n];
          return o.set(F[i], F[i + 1], F[i + 2]);
        },
        R = R0 || this.rest;
      const x = t[3],
        y = t[4],
        z = t[5];
      g('pel', p[B.pel]);
      z.copy(g('pelF', z));
      x.copy(g('hipL', x)).sub(g('hipR', y)).normalize();
      z.addScaledVector(x, -z.dot(x)).normalize();
      y.crossVectors(z, x);
      this.basis(q[B.pel], x, y, z);
      const py = t[6].copy(y);
      g('che', p[B.che]);
      z.copy(g('cheF', z));
      x.copy(g('shoL', x)).sub(g('shoR', y)).normalize();
      z.addScaledVector(x, -z.dot(x)).normalize();
      y.crossVectors(z, x);
      this.basis(q[B.che], x, y, z);
      const cy = t[7].copy(y),
        cx = t[8].copy(x),
        cz = t[9].copy(z);
      const L = p[B.pel].distanceTo(p[B.che]);
      for (const [n, k] of [
        [B.sp1, 0.33],
        [B.sp2, 0.67],
      ]) {
        const a = (1 - k) * (1 - k) * (1 + 2 * k),
          b = k * k * (3 - 2 * k),
          c = k * (1 - k) * (1 - k) * L,
          d = k * k * (k - 1) * L;
        p[n]
          .set(0, 0, 0)
          .addScaledVector(p[B.pel], a)
          .addScaledVector(p[B.che], b)
          .addScaledVector(py, c)
          .addScaledVector(cy, d);
        q[n].slerpQuaternions(q[B.pel], q[B.che], k);
      }
      const nec = g('nec', p[B.nk1]);
      g('hea', p[B.hea]);
      y.copy(g('heaU', y));
      z.copy(g('heaF', z));
      z.addScaledVector(y, -z.dot(y)).normalize();
      x.crossVectors(y, z);
      this.basis(q[B.hea], x, y, z);
      if (!R0) {
        /* 真上を見たとき、頭がくるっと回らないように */ const a = u[4]
            .setFromUnitVectors(cz, z)
            .multiply(q[B.che]),
          w = this.twist(a, q[B.hea], z);
        if (Math.abs(w) > 1.5) {
          q[B.hea].copy(a);
          this.turn(q[B.hea], z, Math.sign(w) * 1.5 * (1 - smooth(1.5, Math.PI, Math.abs(w))));
        }
      }
      q[B.nk1].slerpQuaternions(q[B.che], q[B.hea], 0.35);
      q[B.nk2].slerpQuaternions(q[B.che], q[B.hea], 0.7);
      p[B.nk2].lerpVectors(nec, p[B.hea], 0.5);
      this.eyes(R0);
      for (const s of ['L', 'R']) {
        const o = s === 'L' ? 7 : 22,
          n = k => o + k,
          r = R[s];
        // 腕
        const sh = g('sho' + s, t[10]),
          el = g('elb' + s, t[11]),
          ha = g('han' + s, t[12]),
          ua = t[13],
          fa = t[14].subVectors(ha, el).normalize();
        if (!R0) {
          ua.subVectors(el, sh).normalize();
          sh.addScaledVector(cy, -DROP * (1 - smooth(-0.2, 0.8, ua.dot(cy) + 0.5)));
        }
        ua.subVectors(el, sh).normalize();
        const root = p[n(0)]
            .copy(nec)
            .addScaledVector(cx, s === 'L' ? 0.02 : -0.02)
            .addScaledVector(cy, -0.045)
            .addScaledVector(cz, 0.02),
          cd = t[15].subVectors(sh, root).normalize();
        if (R0) r.cd = cd.clone().applyQuaternion(u[0].copy(q[B.che]).invert());
        q[n(0)].setFromUnitVectors(t[16].copy(r.cd).applyQuaternion(q[B.che]), cd).multiply(q[B.che]);
        if (R0) r.ud = ua.clone().applyQuaternion(u[0].copy(q[n(0)]).invert());
        const sx = s === 'L' ? 1 : -1,
          sw = this.swing(u[1], q[n(0)], r.ud, REF.arm, sx, ua);
        const hx = R0 ? t[17].copy(r.elb) : t[17].crossVectors(ua, fa).normalize();
        this.seg(q[n(3)], ua, hx);
        this.seg(q[n(5)], fa, hx);
        if (R0) r.uq = u[0].copy(sw).invert().multiply(q[n(3)]).clone();
        u[2].copy(sw).multiply(r.uq);
        let tw = this.twist(u[2], q[n(3)], ua);
        if (this.log) this.log['a' + s] = tw;
        q[n(2)].copy(u[2]);
        this.turn(q[n(2)], ua, soft(tw) * 0.5);
        p[n(2)].copy(sh);
        p[n(3)].copy(el);
        p[n(1)].copy(sh);
        this.half(q[n(1)], q[n(0)], r.ud, REF.arm, sx, ua);
        p[n(4)].copy(el);
        if (R0) r.eq = q[n(5)].clone().invert().multiply(q[n(3)]);
        q[n(4)].slerpQuaternions(q[n(3)], u[3].copy(q[n(5)]).multiply(r.eq), 0.5);
        p[n(5)].copy(el);
        // 手：親指の向きから。ひじの曲がりに対して無理のない範囲だけねじる。床に近いときは手のひらを床へ
        const hd = t[18].copy(fa),
          th = t[19];
        if (R0) {
          hd.copy(r.hand);
          th.copy(r.thumb);
        } else {
          const nt = t[20].copy(ua).negate();
          nt.addScaledVector(fa, -nt.dot(fa)).normalize();
          const w = g(s === 'R' ? 'palR' : 'cheF', t[21]);
          w.addScaledVector(fa, -w.dot(fa));
          const l = w.length();
          let a = 0;
          if (l > 0.05) {
            w.multiplyScalar(1 / l);
            a = Math.atan2(t[22].crossVectors(nt, w).dot(fa), nt.dot(w));
            a = soft(a) * smooth(0.12, 0.5, l);
          }
          th.copy(nt).applyAxisAngle(fa, a);
          // 指先の向きが決まっている左手：床につく前から、手のひらをその向きへ回しておく
          const to = t[23].set(0, 0, 0),
            tl = s === 'L' ? Math.min(1, g('palL', to).length()) : 0;
          if (tl > 0) {
            to.normalize();
            const f = t[20].set(-to.z, 0, to.x);
            f.addScaledVector(fa, -f.dot(fa)).normalize();
            th.applyAxisAngle(fa, Math.atan2(t[22].crossVectors(th, f).dot(fa), th.dot(f)) * tl);
          }
          const low = ha.y + hd.y * HANDL,
            k = 1 - smooth(0.0, 0.16 + 0.12 * tl, low - 0.012);
          if (k > 0) {
            const h = t[21].set(hd.x, 0, hd.z);
            h.addScaledVector(cz, 0.5 * (1 - smooth(0.1, 0.6, h.length()))).setY(0);
            h.normalize();
            if (tl > 0) h.lerp(to, tl).setY(0).normalize();
            const vy = clamp((0.02 - ha.y) / HANDL, -0.95, 0.2),
              c = Math.sqrt(1 - vy * vy);
            h.multiplyScalar(c).setY(vy);
            hd.lerp(h, k).normalize();
            const f = t[20]
              .set(-hd.z, 0, hd.x)
              .multiplyScalar(s === 'L' ? 1 : -1)
              .normalize();
            th.lerp(f, k);
          }
          const fp = this.flop?.[s];
          // 力の抜けた手首
          if (fp) {
            t[20].set(fp[0], fp[1], fp[2]);
            hd.addScaledVector(t[20].addScaledVector(fa, -t[20].dot(fa)), 1 - k).normalize();
          }
          const ov = this.hov?.[s];
          if (ov?.d) {
            hd.lerp(t[20].set(...ov.d), ov.w).normalize();
            th.lerp(t[20].set(...ov.t), ov.w);
          }
        }
        th.addScaledVector(hd, -th.dot(hd)).normalize();
        y.copy(hd).negate();
        x.crossVectors(y, th);
        this.basis(q[n(7)], x, y, th);
        p[n(7)].copy(ha);
        if (!R0 && ha.y < 0.24) this.handFloor(q[n(7)], p[n(7)], PALM[s]);
        this.fingers(s, R0);
        if (R0) r.fq = u[0].copy(q[n(5)]).invert().multiply(q[n(7)]).clone();
        u[2].copy(q[n(5)]).multiply(r.fq);
        tw = this.twist(u[2], q[n(7)], fa);
        q[n(6)].copy(q[n(5)]);
        this.turn(q[n(6)], fa, soft(tw) * 0.6);
        p[n(6)].copy(ha);
        // 脚
        const hp = g('hip' + s, t[10]),
          kn = g('kne' + s, t[11]),
          ak = g('ank' + s, t[12]),
          td = ua.subVectors(kn, hp).normalize(),
          sd = fa.subVectors(ak, kn).normalize();
        if (R0) r.td = td.clone().applyQuaternion(u[0].copy(q[B.pel]).invert());
        const lw = this.swing(u[1], q[B.pel], r.td, REF.leg, sx, td),
          kx = R0 ? t[17].copy(r.kne) : t[17].crossVectors(td, sd).normalize();
        this.seg(q[n(10)], td, kx);
        this.seg(q[n(12)], sd, kx);
        if (R0) r.tq = u[0].copy(lw).invert().multiply(q[n(10)]).clone();
        u[2].copy(lw).multiply(r.tq);
        tw = this.twist(u[2], q[n(10)], td);
        if (this.log) this.log['l' + s] = tw;
        q[n(9)].copy(u[2]);
        this.turn(q[n(9)], td, soft(tw) * 0.5);
        p[n(8)].copy(hp);
        p[n(9)].copy(hp);
        p[n(10)].copy(kn);
        p[n(11)].copy(kn);
        p[n(12)].copy(kn);
        this.half(q[n(8)], q[B.pel], r.td, REF.leg, sx, td);
        if (R0) r.kq = q[n(12)].clone().invert().multiply(q[n(10)]);
        q[n(11)].slerpQuaternions(q[n(10)], u[3].copy(q[n(12)]).multiply(r.kq), 0.5);
        z.copy(g('a' + s, z));
        y.copy(g('u' + s, y));
        x.crossVectors(y, z).normalize();
        y.normalize();
        z.crossVectors(x, y);
        this.basis(q[n(14)], x, y, z);
        p[n(14)].copy(ak);
        if (!R0 && ak.y < 0.34) this.footFloor(q[n(14)], p[n(14)]);
        if (R0) r.oq = u[0].copy(q[n(12)]).invert().multiply(q[n(14)]).clone();
        u[2].copy(q[n(12)]).multiply(r.oq);
        tw = this.twist(u[2], q[n(14)], sd);
        q[n(13)].copy(q[n(12)]);
        this.turn(q[n(13)], sd, soft(tw) * 0.5 * this.sure);
        p[n(13)].copy(ak);
      }
      return this;
    }
  }

  // 大きすぎるねじれは皮ふがしぼれて見えるので、60度をこえたら弱め、真逆（180度）で 0 に戻して飛ばないようにする
  const soft = a => {
    const s = Math.sign(a),
      b = Math.abs(a);
    return b < 1.05
      ? a
      : s * 1.05 * (1 - smooth(1.05, Math.PI, b)) + s * (b - 1.05) * 0.35 * (1 - smooth(1.6, Math.PI, b));
  };

  Object.assign(Human, { TMP, Rig });
})();
