// ロッカールーム：開始画面と着せ替えで、自分のチームの3人が立つ部屋。壁は、光の当たり方ごと絵で描いてある
(() => {
  'use strict';
  const T3 = self.THREE;
  const View = self.TakrawView;
  if (!T3) return;
  const { rnd, SIGN, canvasTex } = View; // screen/world/parts.js

  // 部屋の内側（m）。3人は x = -5 のあたりに、+x を向いて立つ
  const ROOM = { x0: -7.9, x1: 0.9, z: 4.4, h: 3.1 };

  // 籐の編み目
  function weave(c, x, y, r, col, lw = r * 0.13) {
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.clip();
    c.strokeStyle = col;
    c.lineWidth = lw;
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3 + 0.3;
      for (const o of [-0.62, 0, 0.62])
        for (const q of [-0.1, 0.1]) {
          const s = (o + q) * r;
          c.beginPath();
          c.moveTo(x - Math.sin(a) * s - Math.cos(a) * r, y + Math.cos(a) * s - Math.sin(a) * r);
          c.quadraticCurveTo(
            x - Math.sin(a) * s * 1.35,
            y + Math.cos(a) * s * 1.35,
            x - Math.sin(a) * s + Math.cos(a) * r,
            y + Math.cos(a) * s + Math.sin(a) * r
          );
          c.stroke();
        }
    }
    c.restore();
  }

  // かけてあるユニフォーム
  function jersey(c, x, y, s, base, trim, num) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.beginPath();
    c.moveTo(-17, -46);
    c.quadraticCurveTo(0, -36, 17, -46);
    c.lineTo(52, -26);
    c.lineTo(42, 6);
    c.lineTo(31, 0);
    c.lineTo(33, 62);
    c.quadraticCurveTo(0, 68, -33, 62);
    c.lineTo(-31, 0);
    c.lineTo(-42, 6);
    c.lineTo(-52, -26);
    c.closePath();
    c.fillStyle = base;
    c.fill();
    c.lineWidth = 4;
    c.strokeStyle = trim;
    c.stroke();
    const g = c.createLinearGradient(0, -46, 0, 66);
    g.addColorStop(0, 'rgba(255,240,205,.28)');
    g.addColorStop(0.45, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,20,.42)');
    c.fillStyle = g;
    c.fill();
    c.strokeStyle = 'rgba(0,0,20,.16)';
    c.lineWidth = 3;
    for (const q of [-18, -4, 13]) {
      c.beginPath();
      c.moveTo(q, 8);
      c.quadraticCurveTo(q + 5, 34, q - 1, 60);
      c.stroke();
    }
    c.fillStyle = trim;
    c.font = '800 44px Kanit,"M PLUS 1",sans-serif';
    c.textAlign = 'center';
    c.fillText(num, 0, 30);
    c.restore();
  }

  function makeLocker(root, lite) {
    const g = new T3.Group(),
      K = lite ? 0.5 : 1,
      { x0, x1, z, h } = ROOM;
    g.visible = false;
    root.add(g);
    const wall = (w, tex, x, zz, ry) => {
      const o = new T3.Mesh(
        new T3.PlaneGeometry(w, h),
        new T3.MeshBasicMaterial({ map: tex, color: 0xb9b9c4 })
      );
      o.position.set(x, h / 2, zz);
      o.rotation.y = ry;
      g.add(o);
      return o;
    };

    // ---- 奥の壁：6人ぶんの棚。上に光る文字 ----
    let shirt = ['#f4f1e8', '#d8472a'];
    const paint = (c, W, H) => {
      const m = W / (z * 2),
        Y = v => H - v * m;
      c.fillStyle = '#10163a';
      c.fillRect(0, 0, W, H);
      const top = c.createLinearGradient(0, 0, 0, Y(2.2));
      top.addColorStop(0, '#0c1130');
      top.addColorStop(1, '#25306b');
      c.fillStyle = top;
      c.fillRect(0, 0, W, Y(2.2));
      // 光る文字
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `italic 800 ${0.33 * m}px Kanit,"M PLUS 1",sans-serif`;
      c.shadowColor = '#ffb21a';
      c.shadowBlur = 0.2 * m;
      c.fillStyle = '#ffd24a';
      c.fillText(SIGN.toUpperCase(), W / 2, Y(2.63));
      c.shadowBlur = 0;
      const n = 6,
        w = W / n,
        nums = ['4', '9', '1', '7', '10', '2'];
      for (let i = 0; i < n; i++) {
        const x = i * w,
          e = 0.07 * m,
          t = Y(2.16),
          b = Y(0.5);
        // 中は上からの明かり
        const q = c.createLinearGradient(0, t, 0, b);
        q.addColorStop(0, '#ffe3a1');
        q.addColorStop(0.07, '#c98f45');
        q.addColorStop(0.4, '#6a4328');
        q.addColorStop(1, '#241a24');
        c.fillStyle = q;
        c.fillRect(x + e, t, w - e * 2, b - t);
        for (const [a, d] of [
          [x + e, 1],
          [x + w - e, -1],
        ]) {
          const s = c.createLinearGradient(a, 0, a + d * 0.22 * m, 0);
          s.addColorStop(0, 'rgba(14,8,20,.6)');
          s.addColorStop(1, 'rgba(14,8,20,0)');
          c.fillStyle = s;
          c.fillRect(Math.min(a, a + d * 0.22 * m), t, 0.22 * m, b - t);
        }
        // 棚と、その上の物
        c.fillStyle = '#efc98a';
        c.fillRect(x + e, Y(1.78), w - e * 2, 0.035 * m);
        c.fillStyle = 'rgba(10,6,16,.5)';
        c.fillRect(x + e, Y(1.745), w - e * 2, 0.09 * m);
        if (i % 2) {
          for (const [k, col] of [
            [0, '#f3efe4'],
            [1, '#ffc21a'],
          ]) {
            c.fillStyle = col;
            c.beginPath();
            c.roundRect(x + w * 0.27, Y(1.86 + k * 0.075), w * 0.46, 0.068 * m, 0.03 * m);
            c.fill();
          }
        } else {
          c.fillStyle = '#c98a2b';
          c.beginPath();
          c.arc(x + w / 2, Y(1.9), 0.115 * m, 0, 7);
          c.fill();
          weave(c, x + w / 2, Y(1.9), 0.115 * m, '#ffd877');
        }
        // ハンガーとユニフォーム
        c.strokeStyle = '#2a2030';
        c.lineWidth = 0.018 * m;
        c.beginPath();
        c.moveTo(x + w / 2, Y(1.74));
        c.lineTo(x + w / 2, Y(1.6));
        c.moveTo(x + w / 2 - 0.2 * m, Y(1.52));
        c.lineTo(x + w / 2, Y(1.6));
        c.lineTo(x + w / 2 + 0.2 * m, Y(1.52));
        c.stroke();
        jersey(c, x + w / 2, Y(1.28), (0.0046 * m * (w / m)) / 1.25, shirt[0], shirt[1], nums[i]);
        // 下の段：くつ
        c.fillStyle = '#efc98a';
        c.fillRect(x + e, Y(0.72), w - e * 2, 0.03 * m);
        for (const k of [0.36, 0.6]) {
          c.fillStyle = i % 3 ? '#f2c02c' : '#f0f2f5';
          c.beginPath();
          c.ellipse(x + w * k, Y(0.765), 0.11 * m, 0.045 * m, 0, 0, 7);
          c.fill();
          c.fillStyle = '#14182c';
          c.fillRect(x + w * k - 0.11 * m, Y(0.735), 0.22 * m, 0.014 * m);
        }
        // 枠と番号
        const f = c.createLinearGradient(x - e, 0, x + e, 0);
        f.addColorStop(0, '#1a2357');
        f.addColorStop(0.5, '#4a5bb0');
        f.addColorStop(1, '#1a2357');
        c.fillStyle = f;
        c.fillRect(x - e, t - 0.04 * m, e * 2, H);
        if (i === n - 1) c.fillRect(W - e, t - 0.04 * m, e, H);
      }
      c.fillStyle = '#ffcf4d';
      c.fillRect(0, Y(2.2), W, 0.035 * m);
      const low = c.createLinearGradient(0, Y(0.5), 0, H);
      low.addColorStop(0, '#2b3674');
      low.addColorStop(1, '#0d1231');
      c.fillStyle = low;
      c.fillRect(0, Y(0.5), W, H);
    };
    const W0 = 2560 * K,
      H0 = Math.round((W0 * h) / (z * 2)),
      tex = canvasTex(W0, H0, paint);
    wall(z * 2, tex, x0, 0, Math.PI / 2);

    // ---- ほかの壁：斜めの帯と、作戦ボード ----
    const plain = (L, extra) =>
      canvasTex(1536 * K, Math.round((1536 * K * h) / L), (c, W, H) => {
        const m = W / L,
          v = c.createLinearGradient(0, 0, 0, H);
        v.addColorStop(0, '#0e1436');
        v.addColorStop(0.5, '#2a3778');
        v.addColorStop(1, '#141b45');
        c.fillStyle = v;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 0.5;
        for (let i = 0; i < 3; i++) {
          c.fillStyle = ['#ffc21a', '#ff4326', '#3d51b8'][i];
          const x = W * 0.72 + i * 0.32 * m;
          c.beginPath();
          c.moveTo(x, H);
          c.lineTo(x + 1.25 * m, 0);
          c.lineTo(x + 1.47 * m, 0);
          c.lineTo(x + 0.22 * m, H);
          c.fill();
        }
        c.globalAlpha = 1;
        extra?.(c, W, H, m);
        const low = c.createLinearGradient(0, H - 0.4 * m, 0, H);
        low.addColorStop(0, 'rgba(6,8,24,0)');
        low.addColorStop(1, 'rgba(6,8,24,.7)');
        c.fillStyle = low;
        c.fillRect(0, H - 0.4 * m, W, 0.4 * m);
      });
    const board = (c, W, H, m) => {
      const x = W * 0.2,
        y = H - 2.2 * m,
        w = 2.5 * m,
        q = 1.35 * m;
      c.fillStyle = '#c4cad6';
      c.fillRect(x - 0.05 * m, y - 0.05 * m, w + 0.1 * m, q + 0.1 * m);
      c.fillStyle = '#f5f7f8';
      c.fillRect(x, y, w, q);
      c.lineWidth = 0.022 * m;
      c.strokeStyle = '#27408f';
      c.strokeRect(x + 0.25 * m, y + 0.2 * m, w - 0.5 * m, q - 0.4 * m);
      c.beginPath();
      c.moveTo(x + w / 2, y + 0.2 * m);
      c.lineTo(x + w / 2, y + q - 0.2 * m);
      c.stroke();
      c.strokeStyle = '#d8371f';
      for (const [a, b] of [
        [0.3, 0.5],
        [0.42, 0.24],
        [0.42, 0.76],
      ]) {
        c.beginPath();
        c.arc(x + w * a, y + q * b, 0.075 * m, 0, 7);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(x + w * 0.43, y + q * 0.3);
      c.quadraticCurveTo(x + w * 0.62, y + q * 0.1, x + w * 0.8, y + q * 0.6);
      c.lineTo(x + w * 0.745, y + q * 0.52);
      c.moveTo(x + w * 0.8, y + q * 0.6);
      c.lineTo(x + w * 0.81, y + q * 0.47);
      c.stroke();
    };
    const D = x1 - x0,
      side = plain(D),
      front = plain(z * 2, board),
      cx = (x0 + x1) / 2;
    wall(D, side, cx, -z, 0);
    wall(D, side, cx, z, Math.PI);
    wall(z * 2, front, x1, 0, -Math.PI / 2);

    // ---- 床：濃い色のゴムの床に、編みボールのしるし ----
    const floorT = canvasTex(1024 * K, 1024 * K, (c, W) => {
      c.fillStyle = '#4c5684';
      c.fillRect(0, 0, W, W);
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 8; j++) {
          c.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,30'},${rnd() * 0.05})`;
          c.fillRect((i * W) / 8, (j * W) / 8, W / 8 - 1.5, W / 8 - 1.5);
        }
      for (let i = 0; i < 5000 * K; i++) {
        c.fillStyle = `rgba(${rnd() < 0.6 ? '255,214,120' : '200,215,255'},.16)`;
        c.fillRect(rnd() * W, rnd() * W, 1.6, 1.6);
      }
    });
    const mat = (map, o = {}) =>
      lite
        ? new T3.MeshLambertMaterial({
            map,
            emissive: 0xffffff,
            emissiveMap: map,
            emissiveIntensity: 0.16,
            ...o,
          })
        : new T3.MeshStandardMaterial({ map, roughness: 0.42, ...o });
    const plane = (w, d, m, x, y) => {
      const o = new T3.Mesh(new T3.PlaneGeometry(w, d), m);
      o.rotation.x = -Math.PI / 2;
      o.position.set(x, y, 0);
      o.receiveShadow = true;
      g.add(o);
      return o;
    };
    // 着せ替えのカメラは壁の外を回るので、床は部屋より広くする
    floorT.wrapS = floorT.wrapT = T3.RepeatWrapping;
    floorT.repeat.set(2, 2);
    plane(D * 2, z * 4, mat(floorT), cx, 0);
    const seal = canvasTex(512, 512, (c, W) => {
      const r = W / 2;
      c.fillStyle = '#ffc21a';
      c.beginPath();
      c.arc(r, r, r - 2, 0, 7);
      c.fill();
      c.fillStyle = '#161d4d';
      c.beginPath();
      c.arc(r, r, r * 0.93, 0, 7);
      c.fill();
    });
    // 編みボールの絵（screen/style/ball.css）が読めたら、まん中に写す
    {
      const im = new Image(),
        c = seal.image.getContext('2d'),
        r = seal.image.width / 2;
      im.onload = () => {
        c.drawImage(im, r * 0.12, r * 0.12, r * 1.76, r * 1.76);
        seal.needsUpdate = true;
      };
      im.src = getComputedStyle(document.documentElement).getPropertyValue('--ball').trim().slice(5, -2);
    }
    plane(
      2.9,
      2.9,
      mat(seal, { transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }),
      -4.95,
      0.003
    ).rotation.z = -Math.PI / 2;

    // ---- 天井の明かりと、長いす ----
    const lamp = new T3.MeshBasicMaterial({ color: new T3.Color(5, 4.9, 4.6) }),
      dark = new T3.MeshBasicMaterial({ color: 0x0b0f28 }),
      ceil = new T3.Mesh(new T3.PlaneGeometry(D, z * 2), dark);
    ceil.rotation.x = Math.PI / 2;
    ceil.position.set(cx, h, 0);
    g.add(ceil);
    for (const x of [-6.6, -3.9, -1.2]) {
      const o = new T3.Mesh(new T3.PlaneGeometry(0.14, z * 1.7), lamp);
      o.rotation.x = Math.PI / 2;
      o.position.set(x, h - 0.02, 0);
      g.add(o);
    }
    const wood = new T3.MeshStandardMaterial({ color: 0xd79a55, roughness: 0.55 }),
      iron = new T3.MeshStandardMaterial({ color: 0x1b2350, roughness: 0.5 }),
      seat = new T3.Group(),
      box = (w, y, d, x, yy, zz, m) => {
        const o = new T3.Mesh(new T3.BoxGeometry(w, y, d), m);
        o.position.set(x, yy, zz);
        o.castShadow = o.receiveShadow = !lite;
        seat.add(o);
      };
    g.add(seat);
    for (const x of [-7.43, -7.27, -7.11]) box(0.13, 0.05, z * 1.86, x, 0.46, 0, wood);
    for (const q of [-3.6, -1.2, 1.2, 3.6]) box(0.4, 0.43, 0.08, -7.27, 0.215, q, iron);

    return {
      group: g,
      seat,
      // 今のユニフォームの色で、かけてある服を塗りなおす
      dress(a, b) {
        if (shirt[0] === a && shirt[1] === b) return;
        shirt = [a, b];
        paint(tex.image.getContext('2d'), W0, H0);
        tex.needsUpdate = true;
      },
      again() {
        paint(tex.image.getContext('2d'), W0, H0);
        tex.needsUpdate = true;
      },
    };
  }

  Object.assign(View, { makeLocker, weave });
})();
