// 1コマを描く：コート全体。すみの小窓（直前の一打）は、計測（?lab）のときだけ
(() => {
  'use strict';
  const T3 = self.THREE;
  const S = self.Takraw;
  const flow = self.TakrawFlow;
  const $ = q => document.querySelector(q);
  const { HZ } = self.Takraw;
  const F = self.Takraw.FRAME;
  const Human = self.Human;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { pip, chart, scrub, LITE, gl, scene, Look, ball, trail, men, Soft, lives } = Game; // screen/game/stage.js
  const { foot } = Game; // screen/game/ring.js
  const { softs, land, land2, who, aimR, marker, contact, HF, MS, mirror, post } = Game; // screen/game/stage.js
  const { cam, pcam } = Game; // screen/game/stage.js
  const { st } = Game; // screen/game/state.js
  const { orbit } = Game; // screen/game/dressing.js
  const { PRE } = Game; // screen/game/replay-data.js
  const { buf, mixTo, bufs, hold, circle, stack, ballAt, light } = Game; // screen/game/draw-parts.js
  const { camera } = Game; // screen/game/camera.js
  const { hud } = Game; // screen/game/hud.js
  const { QUAL } = Game; // screen/game/quality.js

  const CALM = [0, 0, 0, 0]; // 表情なし

  // スマホのリプレイ：別の絵に描いておき、数コマに 1 回だけ描き直す
  const small = { t: null, n: 0, of: null };
  const sheet =
    HF &&
    new T3.Mesh(
      new T3.PlaneGeometry(2, 2),
      new T3.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { t: { value: null } },
        vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4( position.xy, 0., 1. ); }',
        fragmentShader:
          'uniform sampler2D t; varying vec2 u; void main() { gl_FragColor = vec4( texture2D( t, u ).rgb, 1. );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
      })
    );
  if (sheet) sheet.frustumCulled = false;

  function drawSmall(r) {
    const ms = MS,
      k = Math.max(1.5, gl.getPixelRatio()) * (ms ? 1 : 1.4),
      w = Math.round((r.width - 8) * k),
      h = Math.round((r.height - 4) * k);
    if (!small.t || small.t.width !== w || small.t.height !== h) {
      small.t?.dispose();
      small.t = new T3.WebGLRenderTarget(w, h, { type: T3.HalfFloatType, samples: ms ? 4 : 0 });
    }
    Look.FL.uLin.value = 1;
    gl.setRenderTarget(small.t);
    gl.clear();
    gl.render(scene, pcam);
    gl.setRenderTarget(null);
    Look.FL.uLin.value = 0;
    small.of = Game.replay;
    small.n = LITE ? QUAL[Game.qn][1] : 1;
  }

  function showSmall(r) {
    gl.setScissorTest(true);
    gl.setViewport(r.left + 2.5, Game.H - r.bottom, r.width - 5, r.height - 2.5);
    // 枠の下まで少し広げて、ふちのすき間をなくす
    gl.setScissor(r.left + 2.5, Game.H - r.bottom, r.width - 5, r.height - 2.5);
    sheet.material.uniforms.t.value = small.t.texture;
    gl.render(sheet, pcam);
    gl.setScissorTest(false);
  }

  function draw(dt) {
    const t = Game.acc / S.DT;
    gl.setScissorTest(false);
    gl.setViewport(0, 0, Game.W, Game.H);
    gl.clear();
    const M = Game.reel /* 選手の特徴の映像 */,
      V = Game.film /* 得点のリプレイ */,
      sd = V ? dt * V.rate : M ? dt * M.rate : st.hold ? dt : dt * st.speed;
    men.forEach((f, i) => {
      const p = Game.m.all[i],
        F = V ? Game.filmPose(i, bufs[i]) : mixTo(p.old, 0, p.cur, 0, t, bufs[i]),
        L = lives[i];
      if (Game.m.mini === 'ground' && !Game.m.seen(i)) return;
      if (V) L.hov = null;
      else if (!st.plain && !(M && M.slow)) {
        L.tick(Game.m, p, sd);
        L.apply(F);
      } else L.hov = null;
      if (p.tz && !V) hold(p, F, L);
      Human.grow(F, f.tall, p.tz && !V ? p.tz.w : 0);
    });
    if (!V) {
      circle(sd);
      stack(sd);
    }
    men.forEach((f, i) => {
      const p = Game.m.all[i],
        F = bufs[i],
        L = lives[i],
        s = softs[i];
      f.g.visible = Game.m.mini === 'ground' ? Game.m.seen(i) : i < 3 || !M || M.foes;
      if (!f.g.visible) return;
      Human.unit(F, f.tall);
      s.tick(F, sd);
      s.hands(F, sd, {
        type: V ? (i === V.man ? V.e.type : undefined) : p.act?.type,
        sp: V ? 0 : Math.hypot(p.v.x, p.v.z),
        cheer: V ? 0 : p.cheer,
        id: i,
        hov: L.hov,
        grip: !V && !!p.tz && !Game.m.released,
        q: st.plain ? 0 : L.q,
      });
      f.rig.hov = L.hov;
      f.rig.flop = st.plain ? null : L.flop;
      const eye = V ? Game.filmSpot(V.q) : L.eye;
      f.rig.eyeAt = eye && f.tall !== 1 ? eye.map(v => v / f.tall) : eye;
      f.feel(F, s, L.br);
      f.face.value.fromArray(V || st.plain ? CALM : L.face);
      f.pose(F);
    });
    if (V) {
      const i = Math.floor(V.q);
      ballAt(V.ball, i * 7, V.ball, (i + 1) * 7, V.q - i);
    } else ballAt(Game.m.bold, 0, Game.m.bcur, 0, t);
    Game.spares(t);
    Game.referee(sd);
    const Z = flow.shop();
    if ((Z || Game.home()) && !M) {
      if (Z) Game.shopT += dt;
      ball.position.set(...(Z === 'trail' ? orbit(Game.shopT) : [-4.35, S.R, 0.42]));
    }
    marker.visible = false;
    if (V) light(V.cut ? V.line.x : V.e.hit.x, V.cut ? V.line.z : V.e.hit.z, V.cut ? 3 : 5);
    else light(0, 0, 8);
    Game.place();
    camera(dt);
    cam.updateMatrixWorld();
    trail.visible = Game.home()
      ? Z === 'trail'
      : V
        ? !V.cut
        : Game.m.phase === 'rally' || Game.m.phase === 'dead';
    if (trail.visible)
      trail.side(V ? V.side < 0 : Z && !M ? true : Game.m.lastSide === 0, V ? Math.round(V.q) : Game.m.k);
    if (trail.visible)
      trail.update(
        Z && !M
          ? i => orbit(Game.shopT - i * 0.014)
          : V
            ? i => Game.filmSpot(Math.max(0, V.q - i * 2))
            : i => {
                const k = (Math.max(0, Game.m.fromK || 0, Game.m.k - i * 2) % S.RING) * 7;
                return i
                  ? [Game.m.bring[k], Game.m.bring[k + 1], Game.m.bring[k + 2]]
                  : ball.position.toArray();
              },
        cam.position
      );
    if (V) for (const o of [land, land2, who, aimR, foot]) o.visible = false;
    else hud();
    contact.set(men, ball);
    Look.FL.uOn.value = 0;
    // 重いスマホでは、影を2コマに1回だけ描き直す
    gl.shadowMap.autoUpdate = !(LITE && Game.qn > 1 && (Game.odd = !Game.odd));
    if (Game.fx > 1 && Game.at === 'hall') {
      mirror.draw(cam);
      gl.shadowMap.autoUpdate = false;
    }
    const FL = Look.FL;
    if (Game.fx) {
      FL.uMark.value = FL.uLin.value = 1;
      post.render(scene, cam, Game.W, Game.H);
      FL.uMark.value = FL.uLin.value = 0;
    } else gl.render(scene, cam);
    gl.shadowMap.autoUpdate = true;
    Look.FL.uOn.value = 0;
    const r = LITE ? Game.qr : pip.getBoundingClientRect();
    if (V || !Game.replay || !r.width) return;
    const N = Game.replay.N,
      due = !sheet || !small.t || --small.n <= 0 || small.of !== Game.replay || Game.hand > 0;
    land.visible = land2.visible = who.visible = trail.visible = aimR.visible = foot.visible = false;
    if (Game.hand > 0) Game.hand -= dt;
    else {
      Game.rt +=
        ((dt * HZ) / 7) *
        (Math.abs(Game.rt - Game.replay.pre) < 0.7 ? 0.08 : Game.rt < Game.replay.pre - PRE ? 2.2 : 1);
      if (Game.rt > N - 1 + 10) Game.rt = 0;
      scrub.value = Math.min(1, Game.rt / (N - 1)) * 1000;
    }
    const q = Math.min(N - 1.001, Game.rt),
      i = Math.floor(q),
      e = Game.replay.ev;
    if (!due) return showSmall(r);
    men.forEach((f, j) => {
      f.g.visible = j === Game.replay.man;
    });
    Game.refHide();
    {
      const f = men[Game.replay.man],
        G = mixTo(Game.replay.a, i * F, Game.replay.a, (i + 1) * F, q - i),
        s = (Game.replay.soft ||= new Soft()),
        d = (q - (Game.replay.q ?? q)) / HZ;
      Game.replay.q = q;
      if (d < 0) s.reset();
      s.tick(G, Math.max(0, d));
      s.hands(G, Math.max(0, d), { type: e.type });
      f.rig.hov = f.rig.flop = null;
      f.rig.eyeAt = [Game.replay.b[i * 7], Game.replay.b[i * 7 + 1], Game.replay.b[i * 7 + 2]];
      f.feel(G, s, 0);
      f.pose(G);
    }
    ballAt(Game.replay.b, i * 7, Game.replay.b, (i + 1) * 7, q - i);
    const spk = !!S.SPK[e.type],
      big = spk ? 3.5 : e.type === 'serve' ? 3.1 : 2.7,
      s = e.hit.z <= 0 ? 1 : -1,
      wf = { serve: 0.75, inside: 0.8, instep: 0.8, thigh: 0.8, head: 0.6 }[e.type],
      wo = { serve: 0.7, inside: 0.6, instep: 0.6, thigh: 0.6, head: 0.8 }[e.type];
    light(e.hit.x, e.hit.z, 2.6);
    const cy = spk
        ? buf[1] * 0.85 + 0.3
        : e.type === 'inside' || e.type === 'instep' || e.type === 'thigh'
          ? 0.9
          : 1.12,
      hx = (e.hit.x + buf[0]) / 2,
      hz = spk ? e.hit.z : (e.hit.z + buf[2]) / 2;
    if (e.type === 'fall')
      // 倒れ込みシザースは、味方の後ろからネットを見る向きで写す
      pcam.position.set(hx + e.side * big, cy + 0.3, hz + 0.25 * s);
    else if (!wf) pcam.position.set(hx + e.side * 0.9, cy + 0.35, hz + s * big);
    else {
      let x = hx + (e.f.x * wf + e.out.x * wo) * big;
      if (x * e.side < 0.3) x = e.side * 0.3;
      pcam.position.set(x, cy + 0.3, hz + (e.f.z * wf + e.out.z * wo) * big);
    }
    pcam.lookAt(hx, cy, hz);
    pcam.aspect = r.width / r.height;
    pcam.fov = 36 * Math.max(1, 1.2 / pcam.aspect);
    pcam.updateProjectionMatrix();
    // ゆっくり回り込む
    {
      const a = ((q - Game.replay.pre) / HZ) * 0.16,
        x = pcam.position.x - hx,
        z = pcam.position.z - hz;
      pcam.position.x = hx + x * Math.cos(a) - z * Math.sin(a);
      pcam.position.z = hz + x * Math.sin(a) + z * Math.cos(a);
      pcam.lookAt(hx, cy, hz);
    }
    marker.visible = Math.abs(q - Game.replay.pre) < 5;
    if (marker.visible) {
      marker.position.set(e.hit.x, e.hit.y, e.hit.z);
      marker.lookAt(pcam.position);
      marker.scale.setScalar(1.8 + Math.abs(q - Game.replay.pre) * 0.2);
    }
    contact.set(men, ball);
    if (sheet) {
      drawSmall(r);
      showSmall(r);
    } else {
      gl.setScissorTest(true);
      gl.setViewport(r.left + 4, Game.H - r.bottom, r.width - 8, r.height - 4);
      gl.setScissor(r.left + 4, Game.H - r.bottom, r.width - 8, r.height - 4);
      gl.clear();
      gl.render(scene, pcam);
    }
    const ph = $('#ph');
    if (ph) {
      const x = 4 + (q / (N - 1)) * (chart.clientWidth - 8);
      ph.setAttribute('x1', x);
      ph.setAttribute('x2', x);
    }
  }

  Object.assign(Game, { draw });
})();
