// 待っているあいだの重心・呼吸・目線・しぐさ。描くときだけ重ね、当たりの計算には触れない
(() => {
  'use strict';
  const { HZ, GATHER } = self.Takraw;
  const LifeKit = self.TakrawLife;
  const { TAU, clamp, smooth, ease, damp, add, sub, dot, len, mix, cross, norm, perp } = LifeKit; // screen/body/life-math.js
  const { UP, spin, get, put, yaw, wrap, TOP, DIRS, SIDE } = LifeKit; // screen/body/life-math.js

  // ---- しぐさ：体の向き（外 o・上 u・前 f）に対する手首の位置、ひじを張る向き、手の向き、親指の向き、指の曲げ ----
  const HANG = { from: 'sho', at: [0.09, -0.475, 0.09], el: [0.35, 0, -1], c: 0.4 };
  const POSE = {
    hips: {
      pitch: 0.03,
      arm: {
        from: 'pel',
        at: [0.2, 0.1, -0.015],
        el: [1, -0.1, -0.75],
        hd: [-0.18, -0.45, 0.87],
        th: [0, 0.9, 0.45],
        c: 0.3,
      },
    },
    knees: {
      pitch: 0.98,
      down: 0.11,
      back: 0.11,
      look: -0.35,
      in: 0.55,
      arm: {
        from: 'kne',
        at: [0.015, 0.125, 0.0],
        el: [0.8, 0.4, -0.5],
        hd: [0.0, -0.62, 0.78],
        th: [-0.9, 0, 0.1],
        c: 0.3,
      },
    },
    head: {
      pitch: -0.05,
      arm: {
        from: 'hea',
        at: [0.1, 0.115, -0.01],
        el: [1, 0.1, 0.1],
        hd: [-0.8, 0.12, -0.45],
        th: [0, 0.1, -1],
        c: 0.15,
      },
    },
    droop: { pitch: 0.13, look: -0.5, arm: HANG },
    fist: {
      pitch: -0.06,
      armR: {
        from: 'sho',
        at: [0.08, -0.13, 0.27],
        pump: [0.01, 0.2, 0.0],
        hz: 2.1,
        el: [0.6, -1, -0.45],
        hd: [-0.16, 0.92, 0.3],
        th: [0.6, 0.1, -0.75],
        c: 1.4,
      },
      arm: { ...HANG, c: 1.2 },
    },
    clap: {
      pitch: 0.02,
      arm: {
        from: 'nec',
        at: [0.075, -0.17, 0.33],
        pump: [0.075, 0, 0],
        hz: 3.3,
        el: [1, -0.8, -0.1],
        hd: [-0.22, 0.45, 0.87],
        th: [0, 0.9, -0.45],
        c: 0.05,
      },
    },
    // 大事な1点を決めた人：両手をにぎって、体の前でぐっと引く
    roar: {
      pitch: -0.07,
      down: 0.05,
      in: 0.22,
      arm: {
        from: 'sho',
        at: [0.13, -0.17, 0.22],
        pump: [0.02, -0.09, -0.05],
        hz: 2.1,
        el: [0.8, -0.7, -0.9],
        hd: [-0.2, 0.62, 0.75],
        th: [0.75, 0.45, -0.3],
        c: 1.4,
      },
    },
    // 集まって手を重ねるとき：少し前かがみ。右手は draw-parts.js の stack が運ぶ
    join: { pitch: 0.2, look: -0.35, in: 0.3, armL: { ...HANG, c: 0.5 } },
    shake: {
      pitch: 0.02,
      look: -0.2,
      arm: {
        from: 'sho',
        at: [0.14, -0.46, 0.13],
        pump: [0.02, 0.035, 0.03],
        hz: 5.2,
        el: [0.4, 0, -1],
        c: 0.15,
      },
    },
  };

  class Life {
    constructor(i) {
      this.i = i;
      let a = (7919 * (i + 3)) % 2147483647;
      this.rnd = () => (a = (a * 16807) % 2147483647) / 2147483647;
      for (let j = 0; j < 9; j++) this.rnd();
      this.s = Array.from({ length: 8 }, () => this.rnd() * 9);
      this.f = 0.9 + this.rnd() * 0.25;
      this.t = this.s[0];
      this.w = this.ws = this.dip = 0;
      this.sv = {};
      this.ep = { L: null, R: null };
      this.ex = 0.2;
      this.ph = this.rnd();
      this.br = 0;
      this.lean = this.lv = 0;
      this.lt = 0;
      this.ln = 0;
      this.o = [0, 0];
      this.ov = [0, 0];
      this.g = null;
      this.look = null;
      this.lk = 0;
      this.was = '';
      this.rdy = 0.2;
      this.wl = this.ch = 0;
      this.fl = { L: null, R: null };
      this.flop = { L: [0, 0, 0], R: [0, 0, 0] };
      const r = () => this.rnd() * 2 - 1,
        u = r() < 0 ? -1 : 1;
      this.as = {
        L: [0.016 + 0.045 * u + 0.012 * r(), 0.012 * r() + 0.006, 0.02 * u + 0.01 * r(), 1 + 0.12 * u],
        R: [0.016 - 0.045 * u + 0.012 * r(), 0.012 * r() + 0.006, -0.02 * u + 0.01 * r(), 1 - 0.12 * u],
      };
    }

    // 速さも急に変えずに近づける
    go(k, to, r, dt) {
      const h = Math.min(dt, 0.04) / 2;
      let v = this.sv[k] || 0;
      for (let i = 0; i < 2; i++) {
        v += ((to - this[k]) * r * r - 2 * r * v) * h;
        this[k] = clamp(this[k] + v * h, 0, 1);
      }
      this.sv[k] = v;
    }
    n(j, a, b) {
      const t = this.t,
        s = this.s;
      return (Math.sin(t * a + s[j]) + 0.6 * Math.sin(t * b + s[j + 1] * 2)) / 1.6;
    }
    start(name, wait, dur) {
      this.nx = { name, wait, dur, w: 0, t: 0, in: POSE[name]?.in || 0.32 };
    }
    tick(m, p, dt) {
      const A = p.act,
        sp = Math.hypot(p.v.x, p.v.z),
        k = m.k,
        ph = m.phase,
        live = ph === 'rally' || ph === 'throw',
        hold = !!p.tz && !m.released,
        srv = p === m.srv,
        b = m.ball.p;
      this.t += dt;
      this.rdy = Math.max(p.ready, p.low);
      this.ch = p.cheer || 0;
      // 静かにしている度合い：技の動きに入ったらすぐ消し、当たる少し前には完全に 0
      const quiet =
        !A && !hold ? (live ? smooth(0.45, 1.25, Math.hypot(b.x - p.p.x, b.y - 1.1, b.z - p.p.z)) : 1) : 0;
      this.go('w', quiet, quiet > this.w ? 4.5 : 19, dt);
      const gate = A ? (A.kc !== undefined && k < A.kc ? clamp((A.kc - k) / HZ / 0.1 - 0.4, 0, 1) : 0) : 1;
      this.q = this.w * gate;
      const st = quiet > 0 && sp < 0.3 ? 1 : 0;
      this.go('ws', st, st > this.ws ? 5 : 13, dt);
      // 呼吸：動いたあとほど、深く速い
      this.ex = clamp(
        this.ex + dt * (clamp((sp - 1) / 4, 0, 1) * 0.11 + (A ? 0.11 : 0) - 0.03 * (0.4 + this.ex)),
        0.08,
        1
      );
      this.ph = (this.ph + dt * (0.26 + 0.5 * this.ex)) % 1;
      this.br =
        (this.ph < 0.42 ? ease(this.ph / 0.42) : 1 - ease((this.ph - 0.42) / 0.58)) * (0.35 + 0.65 * this.ex);
      // 重心：片足に寄せて休み、ときどき入れかえる
      if ((this.lt -= dt) < 0) {
        this.lt = 1.8 + this.rnd() * 3.4;
        this.ln = (this.ln > 0 ? -1 : 1) * (this.rnd() < 0.2 ? 0.1 : 0.55 + this.rnd() * 0.45);
      }
      this.lv += ((this.ln - this.lean) * 11 - this.lv * 6.4) * Math.min(dt, 0.04);
      this.lean += this.lv * Math.min(dt, 0.04);
      const N = m.next,
        d =
          live && m.touch.side !== (p.side > 0 ? 1 : 0) && N && N.c && ph === 'rally' ? (N.c.k - k) / HZ : 9,
        x = (0.3 - d) / 0.44;
      // 相手が打つ瞬間に、ひざを沈めて備える
      this.go('dip', x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0, 24, dt);
      // しぐさ：得点・失点のあと、待っているあいだ
      p.calm = ph === 'dead' && !!(this.g || this.nx) && (this.g || this.nx).name !== 'both';
      if (ph !== this.was) {
        this.was = ph;
        if (ph === 'dead') {
          const win = p.side === (m.won ? 1 : -1),
            last = m.touch.last === p,
            r = this.rnd();
          // 大事な1点（m.big）：決めた人は両手をにぎり、味方は両手を上げる。とても大きいときは集まる。取られた側は、頭をかかえる・うなだれる
          if (m.big && win)
            m.star() === p
              ? this.start('roar', 0, m.big > 1 ? 1.1 : 1.9)
              : m.big > 1
                ? this.start('fist', 0, 1)
                : this.start('both', 0.05, 1.6);
          else if (m.big)
            last || r < 0.3
              ? this.start('head', 0.2 + this.rnd() * 0.2, 1.5 + 0.5 * m.big)
              : this.start(r < 0.6 ? 'knees' : 'droop', 0.25 + this.rnd() * 0.4, 1.4 + 0.5 * m.big);
          else if (win)
            r < (last ? 0.75 : 0.15)
              ? this.start('both', 0, 1.6)
              : r < 0.55
                ? this.start('fist', 0.05 + this.rnd() * 0.2, 1.25)
                : this.start('clap', 0.1 + this.rnd() * 0.3, 1.35);
          else
            r < 0.3
              ? this.start('hips', 0.4 + this.rnd() * 0.3, 1.35)
              : r < 0.5 && last
                ? this.start('head', 0.25 + this.rnd() * 0.2, 1.4)
                : r < 0.62 && this.ex > 0.45
                  ? this.start('knees', 0.25 + this.rnd() * 0.2, 1.25)
                  : this.start('droop', 0.3 + this.rnd() * 0.5, 1.3);
        }
        this.idle = 1 + this.rnd() * 3;
        this.lk = 0.3 + this.rnd() * 0.7;
      }
      if (ph === 'hold' && !srv && !hold && !p.lowT && (this.idle -= dt) < 0 && !this.g) {
        const r = this.rnd();
        this.idle = 3 + this.rnd() * 5;
        this.start(r < 0.45 ? 'shake' : 'hips', 0, r < 0.45 ? 1.1 : 2.4 + this.rnd() * 2);
      }
      if (m.final && ph === 'dead' && m.t > 2 && !this.g && !this.nx && (this.idle -= dt) < 0) {
        const r = this.rnd();
        this.idle = 0.5 + this.rnd() * 1.6;
        p.side === (m.won ? 1 : -1)
          ? 0
          : this.start(r < 0.5 ? 'hips' : r < 0.75 ? 'knees' : 'droop', 0, 2 + this.rnd() * 1.5);
      }
      if (this.nx && (this.nx.wait -= dt) <= 0) {
        this.g = this.nx;
        this.nx = null;
      }
      // 輪に入ったら、手を重ねる
      if (
        m.nest &&
        ph === 'dead' &&
        p.goal &&
        !A &&
        !this.nx &&
        this.g?.name !== 'join' &&
        m.t < GATHER.end - 0.15
      ) {
        const near = Math.hypot(p.goal.x - p.p.x, p.goal.z - p.p.z) < 0.35;
        if (near && !this.g) this.start('join', 0, 9);
        else if (near) this.g.t = Math.max(this.g.t, this.g.dur);
      }
      if (this.g?.name === 'join' && (ph !== 'dead' || m.t > GATHER.end)) this.g.t = Math.max(this.g.t, 9);
      const g = this.g;
      if (g) {
        g.t += dt;
        const go = g.t < g.dur && !live && !(ph === 'set' && sp > 1.2);
        g.w = clamp(g.w + dt / (go ? g.in : -Math.max(0.38, g.in)), 0, 1);
        if (!go && g.w === 0) this.g = null;
      }
      // 目線：ラリー中はボール。合間は、味方・相手・足もと・ボールを順に見る
      if (live) {
        this.look = null;
      } else if ((this.lk -= dt) < 0) {
        this.lk = 0.7 + this.rnd() * 1.9;
        const r = this.rnd(),
          mates = m.all.filter(q => q.side === p.side && q !== p),
          foe = m.all.filter(q => q.side !== p.side);
        this.look =
          r < (ph === 'hold' ? 0.18 : 0.5)
            ? { p: mates[(this.rnd() * mates.length) | 0] }
            : r < (ph === 'hold' ? 0.3 : 0.68)
              ? { p: foe[(this.rnd() * foe.length) | 0] }
              : r < (ph === 'hold' ? 0.4 : 0.85)
                ? { down: 1 }
                : null;
      }
      const lw = !A && !live ? 1 : 0;
      this.wl += (lw - this.wl) * damp(lw ? 4 : 11, dt);
      this.dt = dt;
      this.eye = this.look?.p
        ? [this.look.p.heaP.x, this.look.p.heaP.y, this.look.p.heaP.z]
        : [b.x, b.y, b.z];
    }
    apply(F) {
      const q = this.q,
        ws = this.ws * q,
        rel = 1 - smooth(0.3, 0.9, this.rdy),
        rdy = 1 - rel,
        g = this.g,
        P = g && POSE[g.name],
        gw = g ? ease(g.w) * q : 0;
      let cr = norm(sub(get(F, 'shoL'), get(F, 'shoR'))),
        cf = get(F, 'cheF');
      const pf = get(F, 'pelF'),
        lat = norm([cr[0], 0, cr[2]]),
        fwd = norm([pf[0], 0, pf[2]]),
        pel = get(F, 'pel');
      if (q > 0.003) {
        // 重心の移動。足は動かさず、腰を寄せて、ひざを合わせ直す
        const L = this.lean,
          sw = rdy * (0.016 * this.n(1, 2.3 * this.f, 3.7) + 0.006 * Math.sin(this.t * 5 * this.f)),
          s = ws * (rel * 0.042 * L + sw + 0.006 * this.n(2, 0.7, 1.1)),
          fb = ws * (0.01 * this.n(3, 0.9, 1.7) - (P?.back || 0) * gw),
          bob = 0.5 - 0.5 * Math.cos(this.t * TAU * 1.55 * this.f);
        let down =
            ws * (rel * 0.01 * Math.abs(L) + rdy * 0.014 * bob + (P?.down || 0) * gw) +
            q * (0.4 + 0.6 * this.ws) * 0.05 * this.dip * rdy,
          off = add([lat[0] * s, 0, lat[2] * s], fwd, fb);
        const tilt = ws * rel * 0.016 * L,
          legs = SIDE.map(([c, sg]) => {
            const h = get(F, 'hip' + c),
              k = get(F, 'kne' + c),
              a = get(F, 'ank' + c);
            return { c, h, k, a, T: len(sub(k, h)), S: len(sub(a, k)), n: add(add(h, off), UP, sg * tilt) };
          });
        for (const l of legs) {
          const m = Math.max(l.T + l.S - 0.004, len(sub(l.a, l.h))),
            x = Math.hypot(l.n[0] - l.a[0], l.n[2] - l.a[2]),
            y = Math.sqrt(Math.max(0.01, m * m - x * x));
          down = Math.max(down, Math.min(0.08 * q + (P?.down || 0), l.n[1] - l.a[1] - y));
        }
        off[1] -= down;
        for (const l of legs) {
          l.n[1] -= down;
          const d = sub(l.a, l.n),
            D = len(d),
            n = [d[0] / D, d[1] / D, d[2] / D],
            x = clamp((l.T * l.T - l.S * l.S + D * D) / (2 * D), -l.T, l.T),
            pole = perp(sub(l.k, l.h), norm(sub(l.a, l.h))),
            kd = perp(pole, n);
          put(F, 'hip' + l.c, l.n);
          put(F, 'kne' + l.c, add(add(l.n, n, x), kd, Math.sqrt(Math.max(0, l.T * l.T - x * x))));
        }
        put(F, 'pel', add(pel, off));
        const side = { che: 0.62, nec: 0.32, hea: 0.27 };
        for (const n of TOP) {
          const k = side[n] ?? 0.3,
            r = n.endsWith('L') ? 1 : n.endsWith('R') ? -1 : 0;
          put(F, n, add([off[0] * k, off[1] - r * tilt * 0.7, off[2] * k], get(F, n)));
        }
        // 前かがみ・うつむき・胸の向き
        const pit =
            (P?.pitch || 0) * gw + ws * 0.012 * this.n(4, 0.8, 1.9) + q * 0.02 * this.ex * (this.br - 0.4),
          tw = ws * rel * (0.05 * this.n(5, 0.5, 0.8) + 0.16 * clamp(this.o[0], -1, 1));
        if (Math.abs(pit) > 1e-4) this.turn(F, get(F, 'pel'), lat, pit, 1);
        if (Math.abs(tw) > 1e-4) this.turn(F, get(F, 'pel'), UP, tw, 0);
        if (P?.pitch > 0.5) {
          put(F, 'pelF', spin(pf, lat, P.pitch * gw * 0.5));
        }
      }
      // 息：肩と首が少し上がる
      const up = norm(sub(get(F, 'nec'), get(F, 'che'))),
        b = this.br * q;
      if (b > 0.001)
        for (const n of ['nec', 'hea', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR'])
          put(
            F,
            n,
            add(get(F, n), up, b * (n === 'nec' ? 0.006 : n === 'hea' ? 0.005 : n[0] === 's' ? 0.015 : 0.012))
          );
      cf = get(F, 'cheF');
      cr = norm(sub(get(F, 'shoL'), get(F, 'shoR')));
      // 顔の向き
      {
        const h = get(F, 'heaF'),
          u = get(F, 'heaU'),
          hp = get(F, 'hea'),
          y0 = wrap(yaw(h) - yaw(cf)),
          p0 = Math.asin(clamp(h[1], -1, 1));
        let ty = 0,
          tp = 0;
        const wl = this.wl * (this.w > 0.2 ? 1 : 0),
          pl = P?.look ? P.look * ease(g.w) : 0;
        if (wl > 0) {
          let y = y0,
            p = p0;
          if (this.look?.p) {
            const d = norm(sub(this.eye, hp));
            y = clamp(wrap(yaw(d) - yaw(cf)), -1.15, 1.15);
            p = clamp(Math.asin(d[1]), -0.5, 0.4);
          } else if (this.look?.down) {
            y = y0 * 0.3 + 0.25 * Math.sin(this.s[6]);
            p = -0.55;
          }
          if (pl) {
            p = Math.min(p, pl);
            y *= 0.4;
          }
          ty = wl * (y - y0);
          tp = wl * (p - p0);
        }
        const dt = Math.min(this.dt || 0, 0.04),
          o = this.o,
          v = this.ov;
        for (const [i, t] of [
          [0, ty],
          [1, tp],
        ]) {
          v[i] += ((t - o[i]) * 75 - v[i] * 16) * dt;
          o[i] += v[i] * dt;
        }
        const nz = q * 0.03,
          a = o[0] + nz * this.n(6, 1.1, 2.3),
          c = o[1] + nz * this.n(3, 1.7, 2.9);
        if (Math.abs(a) + Math.abs(c) > 1e-4) {
          const r = norm(cross(u, h));
          let h1 = spin(h, r, -c),
            u1 = spin(u, r, -c);
          h1 = spin(h1, UP, a);
          u1 = spin(u1, UP, a);
          put(F, 'heaF', h1);
          put(F, 'heaU', u1);
          put(F, 'hea', add(add(hp, h, -0.03), h1, 0.03));
        }
      }
      this.hov = null;
      this.used = {};
      if (ws > 0.0005) {
        for (const [c, sg] of SIDE) {
          const k = c === 'L' ? 0 : 4,
            h = get(F, 'han' + c),
            sh = get(F, 'sho' + c);
          // 左右の腕は同じ形にそろえない
          const as = this.as[c];
          this.arm(
            F,
            c,
            add(
              add(
                add(h, cf, ws * (0.02 * this.n(k, 1.1, 1.9) + 0.012 + as[0])),
                cr,
                ws * (0.014 * this.n(k + 1, 0.8, 1.4) + sg * as[1])
              ),
              UP,
              ws * (rdy * 0.02 * this.n(k + 2, 2.1, 3.3) + as[2])
            ),
            null,
            0
          );
        }
      } else if (q > 0.003)
        for (const [c] of SIDE) if (this.ep[c]) this.arm(F, c, get(F, 'han' + c), null, 0);
      if (P && gw > 0.0005) this.arms(F, P, g, gw, cr, cf, up);
      this.loose(F, q * (1 - 0.8 * gw) * (1 - 0.85 * this.ch));
      for (const [c] of SIDE) this.ep[c] = this.used[c] || null;
    }
    // 腕の力を抜く：技の合間だけ、ひじから先と手首が体の動きにばねで少し遅れてついてくる（左右でかたさを少し変える）
    loose(F, q) {
      const dt = this.dt || 0;
      for (const [c] of SIDE) {
        const h = get(F, 'han' + c),
          k = this.as[c][3],
          fp = this.flop[c];
        let r = this.fl[c];
        if (!r || len(sub(h, r.a)) > 0.5 || dt > 0.2)
          r = this.fl[c] = { a: h, va: null, x: [0, 0, 0], v: [0, 0, 0], y: [0, 0, 0], w: [0, 0, 0] };
        if (dt > 1e-5) {
          const n = Math.max(1, Math.ceil(dt * 180)),
            s = dt / n,
            va = sub(h, r.a).map(v => v / dt),
            v0 = r.va || va;
          if (!r.va) {
            r.v = [...va];
            r.w = [...va];
          }
          for (let i = 1; i <= n; i++)
            for (let j = 0; j < 3; j++) {
              const vv = v0[j] + ((va[j] - v0[j]) * i) / n;
              r.v[j] += s * (-270 * k * r.x[j] - 19 * (r.v[j] - vv));
              r.x[j] = clamp(r.x[j] + s * (r.v[j] - vv), -0.2, 0.2);
              r.w[j] += s * (-420 * k * r.y[j] - 17 * (r.w[j] - r.v[j]));
              r.y[j] = clamp(r.y[j] + s * (r.w[j] - r.v[j]), -0.2, 0.2);
            }
          r.va = va;
          r.a = h;
        }
        const l = len(r.x),
          m = l > 1e-6 ? ((0.062 * Math.tanh(l / 0.062)) / l) * q : 0;
        if (l * m > 4e-4) {
          const o = this.used[c];
          if (o) this.ep[c] = o;
          this.arm(F, c, add(h, r.x, m), null, 0);
        }
        const y = len(r.y),
          z = y > 1e-6 ? ((0.5 * Math.tanh(y / 0.07)) / y) * q : 0;
        for (let j = 0; j < 3; j++) fp[j] = r.y[j] * z - (j === 1 ? 0.3 * q : 0);
      }
    }
    // 手をつなぐ：手のひらを合わせる点 J へ手首を運び、相手の手（u の向き）を握る。w=つなぎ具合
    link(F, c, J, u, h, w) {
      const sg = c === 'L' ? 1 : -1,
        hd = norm([u[0] * 0.62, h, u[2] * 0.62]),
        n = perp(u, hd),
        th = c === 'R' ? cross(hd, n) : cross(n, hd),
        to = add(add(J, hd, -0.088), n, -0.016),
        at = mix(get(F, 'han' + c), to, w),
        cf = get(F, 'cheF'),
        cr = norm(sub(get(F, 'shoL'), get(F, 'shoR')));
      this.arm(F, c, at, norm(add(add([0, -1, 0], cr, sg * 0.7), cf, -0.25)), w);
      this.ep[c] = this.used[c];
      const o = this.hov?.[c],
        k = Math.max(w, 0);
      (this.hov ||= {})[c] = {
        w: Math.max(k, (o?.w || 0) * (1 - k)),
        c: 0.75,
        d: o?.d && k < 1 ? norm(mix(o.d, hd, k)) : hd,
        t: o?.t && k < 1 ? norm(mix(o.t, th, k)) : th,
      };
    }
    // 右手を前へ出す：手首を at の少し手前へ、指先は d の向き、手のひらは下。w = 出し具合
    reach(F, at, d, w) {
      const cf = get(F, 'cheF'),
        cr = norm(sub(get(F, 'shoL'), get(F, 'shoR'))),
        to = add(at, d, -0.1);
      this.arm(F, 'R', mix(get(F, 'hanR'), to, w), norm(add(add([0, -1, 0], cr, -0.5), cf, -0.2)), w);
      this.ep.R = this.used.R;
      (this.hov ||= {}).R = { w, c: 0.12, d: norm(add(d, UP, -0.1)), t: norm(cross(UP, d)) };
    }
    // 元の動きのひじの向きに戻るまでは、向きを追い続ける
    turn(F, o, ax, a, nod) {
      for (const n of TOP) put(F, n, add(o, spin(sub(get(F, n), o), ax, a)));
      for (const n of DIRS) put(F, n, spin(get(F, n), ax, n === 'cheF' || !nod ? a : a * 0.8));
    }
    // 手首を at へ。腕の長さはそのまま、ひじは el の向きへ張る
    arm(F, c, at, el, w) {
      const sh = get(F, 'sho' + c),
        e0 = get(F, 'elb' + c),
        h0 = get(F, 'han' + c),
        A = len(sub(e0, sh)),
        B = len(sub(h0, e0));
      let d = sub(at, sh),
        l = len(d);
      const lim = A + B - 0.006;
      if (l > lim) {
        d = d.map(v => (v * lim) / l);
        l = lim;
      }
      // ひじの向きは急に裏返さない
      const n = d.map(v => v / l),
        x = clamp((A * A - B * B + l * l) / (2 * l), -A, A),
        p0 = perp(sub(e0, sh), n),
        to = el ? perp(mix(p0, perp(el, n), w), n) : p0;
      const mx = 11 * Math.min(this.dt || 0, 0.05),
        o = this.ep[c] ? perp(this.ep[c], n) : p0,
        an = Math.atan2(dot(cross(o, to), n), dot(o, to)),
        pl =
          this.dt > 0 && Math.abs(an) > mx
            ? spin(o, n, an + (clamp(an, -mx, mx) - an) * smooth(0.02, 0.35, this.q))
            : to;
      this.used[c] = pl;
      put(F, 'han' + c, add(sh, d));
      put(F, 'elb' + c, add(add(sh, n, x), pl, Math.sqrt(Math.max(0, A * A - x * x))));
    }
    arms(F, P, g, w, cr, cf, up) {
      this.hov = {};
      for (const [c, sg] of SIDE) {
        const a = P['arm' + c] || P.arm;
        if (!a) continue;
        const out = cr.map(v => v * sg),
          U = P.pitch > 0.5 ? UP : up,
          fr = P.pitch > 0.5 ? perp(cf, UP) : cf,
          W = v => add(add(add([0, 0, 0], out, v[0]), U, v[1]), fr, v[2]),
          o = get(
            F,
            a.from.length === 3 && a.from !== 'pel' && a.from !== 'nec' && a.from !== 'hea'
              ? a.from + c
              : a.from
          );
        let t = add(o, W(a.at));
        if (a.pump) t = add(t, W(a.pump), 0.5 - 0.5 * Math.cos(g.t * TAU * a.hz));
        // 手は肩のまわりを回して運ぶ（下から上へは、体の前の外側を通る）
        const sh = get(F, 'sho' + c),
          A = sub(get(F, 'han' + c), sh),
          T = sub(t, sh),
          la = len(A),
          lt = len(T),
          far = smooth(0.7, -0.5, dot(A, T) / (la * lt)) * w * (1 - w) * 4;
        this.arm(
          F,
          c,
          add(
            sh,
            norm(add(add(mix(norm(A), norm(T), w), fr, far * 0.9), out, far * 0.45)),
            la + (lt - la) * w
          ),
          W(a.el),
          w
        );
        this.hov[c] = { w, c: a.c, d: a.hd && norm(W(a.hd)), t: a.hd && norm(W(a.th)) };
      }
    }
  }

  Object.assign(LifeKit, { Life, POSE });
})();
