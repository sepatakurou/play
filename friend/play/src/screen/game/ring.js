// タイミングの円：足もとの円と、球のまわりの輪が、いっしょに縮む。縮みきるころ白く光り、光っているあいだに、さわる（はじく・離す）
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const T3 = self.THREE;
  const { R } = self.Takraw; // core/constants.js
  const flow = self.TakrawFlow;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { cam, scene, mirror } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js

  // from = 円が見え始める時（いちばんいい瞬間の何秒前か）、pop = 決めたときに広がる秒数
  // foot・halo = 1秒前の足もとの円・球の輪は、何倍ぶん大きいか。サーブは選手が手前で大きく見えるので、小さい所から始める
  // end = 縮みきった足もとの円（m。足もとの黄色い輪のすぐ外）、wide = その線の太さ（m）、ball = 縮みきった輪は、球の何倍か、min = 輪の小ささの限り（画面の点）
  const RING = {
    from: { serve: 2, recv: 0.95, dink: 1, spike: 1.05, quick: 1 },
    foot: { serve: 1.2, other: 2.6 },
    halo: { serve: 2, other: 3.4 },
    end: 0.4,
    wide: 0.058,
    ball: 1.28,
    min: 8.5,
    pop: 0.28,
  };
  const of = (o, b) => o[b.kind] || o.other;

  // ---- 足もとの円：床に置いた1枚の板に、ふちの線と、ごくうすい面を描く。r = 半径、w = 線の太さ、line・fill = 線と面の濃さ ----
  const foot = new T3.Mesh(
    new T3.PlaneGeometry(2, 2),
    new T3.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      extensions: { derivatives: true },
      uniforms: {
        r: { value: 1 },
        w: { value: 0 },
        line: { value: 0 },
        fill: { value: 0 },
        c: { value: new T3.Color(1, 1, 1) },
      },
      vertexShader: `uniform float r; varying vec2 p;
        void main() { p = position.xy * (r + 0.06); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0.0, 1.0); }`,
      fragmentShader: `uniform float r, w, line, fill; uniform vec3 c; varying vec2 p;
        void main() {
          float d = length(p), e = fwidth(d), i = 1.0 - smoothstep(r - e, r + e, d);
          gl_FragColor = vec4(c, i * max(smoothstep(r - w - e, r - w + e, d) * line, (0.35 + 0.65 * smoothstep(0.0, r, d)) * fill));
        }`,
    })
  );
  foot.rotation.x = -Math.PI / 2;
  foot.position.y = 0.011;
  foot.renderOrder = 6;
  foot.frustumCulled = false;
  foot.visible = false;
  foot.userData.flat = true;
  scene.add(foot);
  if (mirror) mirror.hide.push(foot); // PC の床の映り込みには出さない
  const U = foot.material.uniforms;
  const paint = (r, w, line, fill, best) => {
    U.r.value = r;
    U.w.value = w;
    U.line.value = line;
    U.fill.value = fill;
    best ? U.c.value.setRGB(1, 0.84, 0.42) : U.c.value.setRGB(1, 1, 1);
  };

  // pop = 決めたあと、円が広がり終わるまでの秒。fit = うまさ（0 = だめ、1 = 入った、2 = ぴったり）
  let pop = 0,
    fit = 0;

  // いま合わせるタイミング（なければ null）。go = 光っているか
  function now() {
    if (st.demo || flow.open || Game.film) return null;
    const b = Game.m.beat();
    if (!b || b.t >= RING.from[b.kind] || b.t <= -b.b - 0.12) return null;
    b.go = b.t <= b.a && b.t >= -b.b;
    b.late = b.t < -b.b;
    b.seen = Math.min(1, (RING.from[b.kind] - b.t) * 5);
    return b;
  }

  // 床の円を置く。コートを描く直前に呼ぶ（screen/game/hud.js）
  function footRing() {
    const m = Game.m,
      b = now();
    foot.visible = !!b || (pop > 0 && !flow.open);
    if (b) {
      const p = ((b.kind === 'serve' ? m.srv : m.next && m.next.p) || m.user).p,
        w = RING.wide * (b.go ? 1.35 : 1),
        r = RING.end * Math.max(0.8, 1 + b.t * of(RING.foot, b)) + 0.8 * w;
      foot.position.x = p.x;
      foot.position.z = p.z;
      paint(r, w, b.late ? 0.25 : (b.go ? 1 : 0.78) * b.seen, b.late ? 0 : (b.go ? 0.36 : 0.17) * b.seen);
    } else if (pop > 0) {
      // 決まったとき：細い線が、すっと広がって消えるだけ。ぴったりのときは金色で、大きめに
      const u = 1 - pop / RING.pop;
      paint(
        RING.end * (1 + u * (fit > 1 ? 1.1 : 0.5)),
        0.7 * RING.wide,
        (1 - u) * (fit ? 0.9 : 0.25),
        0,
        fit > 1
      );
    }
  }

  // ---- 球のまわりの輪：小さな球でも見えるよう、画面の部品で重ねる ----
  const box = $('#ring'),
    [glow, out] = box.children;
  const P = new T3.Vector3();
  const set = (e, k, v) => {
    if (e.style[k] !== v) e.style[k] = v;
  };
  const round = (e, r) => {
    e.style.width = e.style.height = 2 * r + 'px';
    e.style.margin = -r + 'px';
  };

  function drawRing(dt) {
    pop = Game.film || flow.open ? 0 : Math.max(0, pop - dt);
    const b = now();
    if (!b) return set(box, 'opacity', '0');
    const { x, y, z } = Game.m.ball.p,
      far = P.set(x, y, z).distanceTo(cam.position),
      dot = (Game.H - Game.low) / 2 / Math.tan((cam.fov * Math.PI) / 360) / far, // 球のある所の 1m が、画面で何点か
      r = Math.max(RING.min, dot * R * RING.ball);
    P.project(cam);
    box.style.transform = `translate(${Game.ox + ((P.x + 1) / 2) * Game.W}px,${((1 - P.y) / 2) * Game.H}px)`;
    const c = b.go ? 'go' : b.late ? 'late' : '';
    if (box.className !== c) box.className = c;
    set(box, 'opacity', String(b.seen));
    round(out, r * Math.max(0.9, 1 + b.t * of(RING.halo, b)));
    round(glow, r * 2.2);
  }

  // 試合の出来事から、うまさを読む
  function judged(e) {
    const m = Game.m;
    if (st.demo || Game.film) return;
    if (e.t === 'timing')
      fit = e.res !== 'good' ? 0 : !e.recv || Math.abs(m.rq.t - m.recvWin(m.user).at) < 0.04 ? 2 : 1;
    else if (e.t === 'hit' && e.fit !== null && e.fit !== undefined) fit = e.fit;
    else return;
    pop = RING.pop;
  }

  Object.assign(Game, { foot, footRing, drawRing, judged });
})();
