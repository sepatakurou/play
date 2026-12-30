// レシーブ：押すタイミングと、受けた球の乱れ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { HZ, DT } = Takraw; // core/constants.js
  const { DIG } = Takraw; // match/settings.js
  const { V, add, sub, dot, hlen, flat, dirOf, rightOf, clamp } = Takraw; // core/math.js

  addMethods(
    Match,
    class {
      // --- 自分で押すレシーブ：位置には自動で入り、足に来るのに合わせて押すと、その瞬間に足が出る ---
      setRecv(N, L) {
        let n = 0;
        while (n < L.n && !(this.predict(n).p.y < 0.74 && this.predict(n).v.y < 0)) n++;
        N.ik = N.c ? N.c.k : this.k + n;
        N.f = (N.ik - (this.hitK || this.k)) * DT;
        N.u = 0;
        // ブロックに跳んだときは、後ろの味方が拾いにいく
        N.cov = !!this.hop && this.k - this.hop < 0.6 * HZ;
        N.it = N.c && N.c.type;
        this.rq = { res: null };
        const P = this.pre;
        this.pre = null;
        // 打たれる直前に押していた
        if (P && !this.qt && this.k === this.hitK && this.k - P.last < 0.3 * HZ) {
          this.arm = {
            key: P.key,
            k: P.k,
            pow: 0,
            h: 0,
            held: false,
            ax: this.stick.x * 0.4,
            az: this.stick.z * 0.4,
          };
          this.judgeRecv(N, P.k);
        }
      }

      recvT() {
        const N = this.next;
        return this.phase === 'rally' &&
          N &&
          N.man &&
          !this.leave &&
          !N.p.act &&
          !this.arm &&
          !(this.qt && !this.qt.go)
          ? (N.ik - this.k) * DT
          : null;
      }

      judgeRecv(N, k) {
        const w = this.recvWin(N.p),
          t = (N.ik - k) * DT;
        N.ac = Math.min(1, Math.abs(t - w.at) / (0.16 * this.lvl(1).grip));
        N.u =
          t > w.hi ? Math.min(1, (t - w.hi) / 0.25) : t < w.lo ? -clamp((w.lo - t) / 0.05 + 0.15, 0, 1) : 0;
        this.rq = { res: N.u > 0 ? 'early' : t < 0.03 ? 'none' : t < w.lo ? 'late' : 'good', t };
        this.events.push({ t: 'timing', res: this.rq.res, recv: true });
      }

      // 足の甲ですくい上げられる選手か（レシーブのうまい選手だけ、1本目だけ）
      toes(p) {
        return this.touch.n === 0 && 5 + 5 * p.ab.rec > DIG.toe - 0.01;
      }

      // 特別なレシーブを使うなら、その時と所。i・t・h = 足の内側・太もも・頭で受けられる時と所
      special(p, N, i, t, h) {
        if (this.touch.n || (h && this.headFirst(p))) return null;
        if (t && t.lap && t.slack > 0.05 && N.vary < DIG.lap[p.job]) return t;
        // 走り出したあとは、その勢いのぶんを余裕に数えない（途中で受け方が変わらないように）
        const on = N.c && N.c.type === 'instep' ? 0.12 : 0,
          far = c => !c || c.slack - 0.175 * hlen(p.v) < DIG.tight + on;
        return this.toes(p) && far(i) && far(t) && far(h) ? this.find(p, 'instep') : null;
      }

      // 押すのが遅すぎた：足は出るが、ボールには届かない
      swing(p, N) {
        const n = Math.round(0.11 * HZ),
          b = this.predict(n),
          f = dirOf(p.yaw),
          rt = rightOf(f),
          foot = dot(sub(b.p, p.p), rt) > 0 ? 1 : 0,
          q = add(add({ ...p.p, y: 0 }, f, 0.32), rt, foot ? 0.29 : -0.29),
          d = flat(sub(b.p, q)),
          B = add(q, d, Math.min(1, 0.22 / (hlen(d) || 1)));
        if (hlen(d) > 0.9) return;
        B.y = 0.3;
        p.begin('inside', n, B, foot, p.yaw, () => V(-p.side * 2, 4, 0), {
          name: 'レシーブ',
          kind: 'pass',
          run: 0,
        });
      }
    }
  );
})();
