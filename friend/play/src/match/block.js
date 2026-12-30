// ブロック：コースを読んで跳ぶ
(() => {
  'use strict';
  const { addMethods, Match } = Takraw;
  const { V, clamp, lerp } = Takraw; // core/math.js

  addMethods(
    Match,
    class {
      // あなたのアタックへの相手の読み：外れると逆や前後の違う所へ動くか、迷って動かない。早くから同じ方向をねらっているほど読まれやすい
      guess(N, L, b) {
        const A = N.p.act,
          a = this.arm || {},
          tell = clamp((a.rt || 0) / 0.6, 0, 1) * clamp(Math.abs(a.az || 0) / 0.5, 0, 1),
          sure = L.sure * lerp(0.75, 1.2, tell) * this.sureOf(b.p.z),
          v = A.vfake || A.vread || A.vout,
          w = this.rnd(),
          r = this.rnd(),
          z = b.p.z,
          sz = Math.abs(z) < 0.5 ? (r < 0.5 ? -1 : 1) : -Math.sign(z);
        if (this.blk) {
          const c = this.courseZ(A, this.blk.p) - A.B.z,
            ok = this.rnd() < sure;
          N.gz = A.B.z + (ok ? c : Math.abs(c) < 0.12 ? sz * 0.45 : -c);
          N.gv = ok ? v : V(v.x, v.y, Math.abs(c) < 0.12 ? v.x * 0.4 * sz : -v.z);
        }
        N.read = this.rnd() < sure;
        if (N.read) return true;
        if (w < 0.25) return false;
        if (w < 0.7) b.p.z = sz * lerp(0.7, 2.3, r);
        else {
          b.p.x = Math.sign(b.p.x) * (Math.abs(b.p.x) > 3.8 ? lerp(1.8, 2.8, r) : lerp(4.6, 5.6, r));
          b.p.z *= 0.4;
        }
        return true;
      }

      // 打つ人の体の向きから読んだ、ネット際でのコース see = 打たれる瞬間まで待ったぶん、本当の通り道が見えている（0〜1）
      courseZ(A, q, see = 0) {
        const v = A.vfake || A.vread || A.vout;
        const z =
          A.B.z + (v && Math.abs(v.x) > 3 ? 0.8 * clamp((v.z / v.x) * (q.side * 0.3 - A.B.x), -0.6, 0.6) : 0);
        if (!see) return z;
        const w = A.vout,
          x = q.p.x - q.side * 0.25;
        return lerp(
          z,
          clamp(
            A.B.z + (w && Math.abs(w.x) > 3 ? clamp((w.z / w.x) * (x - A.B.x), -1.3, 1.3) : 0),
            -2.5,
            2.5
          ),
          see
        );
      }

      // 正面に入れていれば背中、ずれていれば横向きで足を伸ばす
      block(q, z, dz, v, quick) {
        const o = z - q.p.z,
          w = this.blk && this.blk.run,
          vz = q.v.z;
        if (w && Math.abs(vz) > 1.2) {
          const c = Math.sign(vz);
          q.startBlock(c * clamp(c * o, 0.34 + 0.12 * Math.abs(vz), 1.5), 'foot', null, quick);
        } /* 走りこんで、そのまま足で */ else if (Math.abs(o) < 0.3) q.startBlock(dz, 'back', v, quick);
        else q.startBlock(clamp(o, -1, 1), 'foot', null, quick);
      }
    }
  );
})();
