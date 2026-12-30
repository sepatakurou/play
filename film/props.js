// 表情（口・目・まゆ）と、小道具（星、電球、壁の穴、ほこり）
(() => {
  const { S, G, T3 } = Film, { smooth: sm, clamp } = S, ss = (a, b, x) => sm((x - a) / (b - a)), { men, scene } = G, B = Human.B;
  const HEA0 = Human.HEA0;
  // ---- 表情 ----
  const base = men[0].skin.geometry, uv = base.attributes.uv;
  const mk = (geo, isHair) => {
    const P = geo.attributes.position.array, n = P.length / 3, W = [];
    for (let i = 0; i < n; i++) {
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (y < 1.47 || z < -0.02 || y > 1.72) continue;
      const ax = Math.abs(x), sx = Math.sign(x) || 1, v = isHair ? 0 : uv.getY ? uv.getX(i) : 0;
      // あご：口より下は1、上は0。口の端から外では、なだらかに変わる
      let jaw = 0;
      if (!isHair) {
        const c = 1.5676, d = 0.004 + 0.6 * Math.max(0, ax - 0.0205), soft = 1 - ss(c - d, c + d, y), t = Math.min(1, ax / 0.0208), c0 = 0.4;
        const lip = v > 0.909 ? 1 - (1 - c0) * t ** 2.6 : c0 * t ** 4.5, out = Math.max(ss(0.019, 0.026, ax), 0);
        jaw = y > 1.545 && y < 1.592 && z > 0.1 && ax < 0.026 ? lip * (1 - out) + soft * out : soft;
        jaw *= ss(1.485, 1.532, y) * ss(0.0, 0.055, z);
      }
      const g = (cx, cy, r, ry = r) => Math.exp(-(((ax - cx) / r) ** 2) - ((y - cy) / ry) ** 2) * ss(0.05, 0.08, z);
      const cor = g(0.0215, 1.5685, 0.013, 0.012), chk = g(0.036, 1.598, 0.017, 0.015), und = g(0.03, 1.6255, 0.017, 0.008);
      // まぶた：目の玉の中心を軸に回す
      const ex = ax - 0.0287, el = z > 0.098 ? Math.max(0, 1 - (ex / 0.0165) ** 2) : 0, dy = y - 1.6401;
      const up = isHair && y > (ax < 0.022 ? 1.6436 : 1.6468) ? 0 : el ** 0.5 * (y > 1.6394 ? 1 - ss(0.0045, 0.0105, dy) : 0), lo = el ** 0.5 * (y <= 1.6394 ? 1 - ss(0.005, 0.0115, -dy) : 0);
      const isEye = !isHair && v < 0.5 && Math.hypot(ax - 0.0287, y - 1.6401, z - 0.1048) < 0.0122 && uv.getX(i) < 0.6;
      const brow = isHair && y > (ax < 0.022 ? 1.6436 : 1.6468), br = brow ? (ax < 0.064 && y < 1.669 && z > 0.085 ? 1 : 0) : ss(1.6455, 1.651, y) * (1 - ss(1.668, 1.7, y)) * (1 - ss(0.05, 0.066, ax)) * ss(0.07, 0.085, z);
      if (jaw + cor + chk + und + up + lo + br < 0.002 || isEye) continue;
      W.push([i, x, y, z, jaw, cor, chk, und, up, lo, br, sx, ax]);
    }
    return W;
  };
  const EAR = (() => { const P = base.attributes.position.array, o = []; for (let i = 0; i < P.length / 3; i++) { const ax = Math.abs(P[i * 3]), y = P[i * 3 + 1], z = P[i * 3 + 2]; const w = ss(0.0705, 0.086, ax) * ss(1.578, 1.6, y) * (1 - ss(1.68, 1.695, y)) * ss(-0.06, -0.04, z) * (1 - ss(0.02, 0.04, z)); if (w > 0.01) o.push([i, w, Math.sign(P[i * 3])]); } return o; })();
  const WS = mk(base, false), WH = {};
  // 法線の直し：顔の三角だけ
  const ix = base.index.array, inW = new Set(WS.map(w => w[0])), TR = []; for (let i = 0; i < ix.length; i += 3) if (inW.has(ix[i]) || inW.has(ix[i + 1]) || inW.has(ix[i + 2])) TR.push(ix[i], ix[i + 1], ix[i + 2]);
  const vs = [...new Set(TR)], P0 = base.attributes.position.array, weld = {}, id = {}; vs.forEach(i => { const k = [0, 1, 2].map(j => Math.round(P0[i * 3 + j] * 5e4)).join(); id[i] = weld[k] ??= i; });
  const normals = P => { const N = {}; for (const i of vs) N[id[i]] ||= [0, 0, 0]; for (let t = 0; t < TR.length; t += 3) { const [a, b, c] = [TR[t] * 3, TR[t + 1] * 3, TR[t + 2] * 3], ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const q of [a, b, c]) { const o = N[id[q / 3]]; o[0] += n[0]; o[1] += n[1]; o[2] += n[2]; } } for (const k in N) { const o = N[k], l = Math.hypot(...o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; } return N; };
  const JP = [1.588, 0.022]; // あごの付け根（y, z）
  const bend = (P, W, Q, e) => {
    const th = (e.open || 0) * 0.33, s = e.smile || 0, w = e.wide || 0;
    for (const [i, , , , jaw, cor, chk, und, up, lo, br, sx, ax] of W) {
      let x = Q[i * 3], y = Q[i * 3 + 1], z = Q[i * 3 + 2];
      if (up || lo) {
        const cl = sx > 0 ? (e.shutL ?? e.shut ?? 0) : (e.shutR ?? e.shut ?? 0), sq = Math.max(e.squint || 0, s * 0.35);
        const a = up * (0.56 * cl + 0.1 * sq * (1 - cl)) - lo * (0.02 * cl + 0.24 * sq), dy = y - 1.6401, dz = z - 0.1048, c = Math.cos(a), q = Math.sin(a);
        y = 1.6401 + dy * c - dz * q; z = 0.1048 + dz * c + dy * q + (up + lo) * 0.0007 * cl;
      }
      y += 0.0035 * und * Math.max(s, (e.squint || 0) * 0.8); z += 0.0015 * und * s;
      x += sx * cor * (0.0085 * s + 0.004 * w - 0.006 * (e.pucker || 0)); y += (jaw < 0.35 && br === 0 && y > 1.5685 && y < 1.592 && ax < 0.024 ? 0.0022 * (e.open || 0) * (1 - ax / 0.024) * (1 - ss(1.575, 1.592, y)) : 0); y += cor * (0.0075 * s - 0.006 * (e.frown || 0)); z += cor * (-0.004 * s + 0.004 * (e.pucker || 0));
      y += 0.005 * chk * s; z += 0.0045 * chk * s; x += sx * 0.002 * chk * s;
      if (br) { const t = ax / 0.045; y += br * ((e.worry || 0) * (0.0085 * (1 - t) - 0.002) + (e.raise || 0) * 0.007 - (e.angry || 0) * 0.007 * (1 - t)); x += sx * br * (-(e.worry || 0) - (e.angry || 0)) * 0.002 * (1 - t); }
      if (jaw) { const a = th * jaw, dy = y - JP[0], dz = z - JP[1], c = Math.cos(a), q = Math.sin(a); y = JP[0] + dy * c - dz * q; z = JP[1] + dz * c + dy * q; }
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
    }
  };
  const mouthM = new T3.MeshStandardMaterial({ color: 0x5a1210, roughness: 0.7, side: T3.DoubleSide }), darkM = new T3.MeshBasicMaterial({ color: 0x120303, side: T3.DoubleSide }), toothM = new T3.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.25, side: T3.DoubleSide }), tongM = new T3.MeshStandardMaterial({ color: 0xb8433f, roughness: 0.4 });
  const tTex = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 512, 64); for (const q of [0, 0.062, 0.118, 0.17, 0.215, 0.25]) for (const s of [-1, 1]) { x.fillStyle = 'rgba(90,60,50,.5)'; x.fillRect(256 + s * q * 1000 - 1.2, 0, 2.4, 64); } const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, 'rgba(40,15,10,.85)'); g.addColorStop(0.25, 'rgba(60,20,10,.12)'); g.addColorStop(0.5, 'rgba(60,20,10,0)'); g.addColorStop(0.75, 'rgba(60,20,10,.12)'); g.addColorStop(1, 'rgba(40,15,10,.85)'); x.fillStyle = g; x.fillRect(0, 0, 512, 64); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; return t; })(); toothM.map = tTex;
  const strip = (y0, y1, z0, k, half, seg = 24) => { const g = new T3.PlaneGeometry(1, 1, seg, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, x = u * half; const tooth = Math.abs(((x / 0.0068 + 100.5) % 1) - 0.5) * 2; p.setXYZ(i, x, y0 + (y1 - y0) * v + (v < 0.2 && y1 > y0 ? 0.0004 * tooth ** 6 : 0), z0 - k * x * x - 0.0012 * Math.abs(v - 0.5)); } g.computeVertexNormals(); return g; };
  const faces = men.map((f, i) => {
    const g = new T3.Group(); g.matrixAutoUpdate = false; f.g.add(g);
    const up = new T3.Mesh(strip(1.5628, 1.573, 0.1185, 32, 0.0225), toothM), jawG = new T3.Group(), lo = new T3.Mesh(strip(1.5595, 1.5665, 0.1160, 34, 0.0205), toothM);
    const bag = new T3.Mesh(new T3.SphereGeometry(1, 24, 16), darkM); bag.scale.set(0.033, 0.03, 0.037); bag.position.set(0, 1.5585, 0.072);
    const tg = new T3.Mesh(new T3.SphereGeometry(1, 20, 12), tongM); tg.scale.set(0.0145, 0.0045, 0.022); tg.position.set(0, 1.5585, 0.094);
    jawG.add(lo, tg); g.add(up, bag, jawG); g.traverse(o => { o.frustumCulled = false; o.receiveShadow = true; }); g.visible = false;
    return { g, jawG, e: '', geo: null };
  });
  const reset = f => { const o = faces[f]; o.geo = null; o.e = ''; };
  Film.reface = reset;
  Film.face = (i, e = {}) => {
    const f = men[i], o = faces[i], key = JSON.stringify(e);
    if (o.geo !== f.skin.geometry) {
      const c = f.skin.geometry.clone(), h = f.hair.geometry.clone(); f.skin.geometry = c; f.hair.geometry = h; o.geo = c;
      o.Q = c.attributes.position.array.slice(); o.H = h.attributes.position.array.slice(); o.WH = mk(h, true); o.N = c.attributes.normal.array.slice(); o.n0 = normals(o.Q); o.e = '';
    }
    o.g.visible = (e.open || 0) + (e.smile || 0) > 0.02;
    if (o.g.visible) { o.g.matrix.fromArray(f.sk.boneMatrices, B.hea * 16); o.g.matrixWorldNeedsUpdate = true; const th = (e.open || 0) * 0.33; o.jawG.position.set(0, JP[0], JP[1]); o.jawG.rotation.x = th; o.jawG.children.forEach(m => { if (!m.userData.p) m.userData.p = m.position.clone(); m.position.set(m.userData.p.x, m.userData.p.y - JP[0], m.userData.p.z - JP[1]); }); }
    if (key === o.e) return; o.e = key;
    const a = f.skin.geometry.attributes, P = a.position.array; bend(P, WS, o.Q, e); for (const [j, w, q] of EAR) if (q < 0) { P[j * 3] = o.Q[j * 3] - 0.016 * w * (e.earR || 0); P[j * 3 + 2] = o.Q[j * 3 + 2] - 0.014 * w * w * (e.earR || 0); } a.position.needsUpdate = true;
    const n = normals(P), M = a.normal.array; for (const j of vs) { const p = n[id[j]], q = o.n0[id[j]]; let x = o.N[j * 4] / 127 + p[0] - q[0], y = o.N[j * 4 + 1] / 127 + p[1] - q[1], z = o.N[j * 4 + 2] / 127 + p[2] - q[2]; const l = Math.hypot(x, y, z) || 1; M[j * 4] = Math.round((x / l) * 127); M[j * 4 + 1] = Math.round((y / l) * 127); M[j * 4 + 2] = Math.round((z / l) * 127); } a.normal.needsUpdate = true;
    const h = f.hair.geometry.attributes.position; bend(h.array, o.WH, o.H, e); h.needsUpdate = true;
  };
  Film.mixFace = (a, b, t) => { const o = {}; for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = (a[k] || 0) + ((b[k] || 0) - (a[k] || 0)) * t; return o; };
  // 笑い：はっはっは のゆれ。n = 何人目か
  Film.ha = (t, n = 0, hz = 4.6) => { const p = t * hz + n * 0.37, k = 0.5 - 0.5 * Math.cos(p * 6.283); return { k, face: { open: 0.55 + 0.35 * k, smile: 1, shut: 0.75, squint: 0.8 } }; };
  // ---- 頭の上を回る星 ----
  const star = (r, R, d) => { const s = new T3.Shape(); for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5 + Math.PI / 2, q = i % 2 ? r : R; i ? s.lineTo(q * Math.cos(a), q * Math.sin(a)) : s.moveTo(q * Math.cos(a), q * Math.sin(a)); } s.closePath(); const g = new T3.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }); g.translate(0, 0, -d / 2); return g; };
  const sg = star(0.022, 0.05, 0.012), sM = new T3.MeshStandardMaterial({ color: 0xffc526, emissive: 0xff9d00, emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.1 });
  const starG = new T3.Group(); scene.add(starG); starG.visible = false; for (let i = 0; i < 5; i++) { const m = new T3.Mesh(sg, sM); m.castShadow = true; starG.add(m); }
  // p = 輪の中心、up = 頭の上の向き
  Film.stars = (p, t, k = 1, r = 0.2) => { starG.visible = !!p && k > 0.01; if (!starG.visible) return; starG.position.set(...p); starG.children.forEach((m, i) => { const a = t * 4.4 + (i * Math.PI * 2) / 5; m.position.set(Math.cos(a) * r * k, 0.02 * Math.sin(a * 2 + i), Math.sin(a) * r * k); m.rotation.set(0, t * 5 + i, 0.25 * Math.sin(t * 6 + i)); m.scale.setScalar(k * (i % 2 ? 0.8 : 1.05)); }); };
  // ---- ひらめきの電球 ----
  const bulb = new T3.Group(); scene.add(bulb); bulb.visible = false;
  { const pts = [[0, 0.155], [0.03, 0.15], [0.054, 0.125], [0.062, 0.095], [0.054, 0.065], [0.036, 0.04], [0.026, 0.018], [0.025, 0]].map(p => new T3.Vector2(...p));
    const glass = new T3.Mesh(new T3.LatheGeometry(new T3.SplineCurve(pts).getPoints(40), 40), new T3.MeshBasicMaterial({ color: new T3.Color(3.2, 2.5, 0.75), side: T3.DoubleSide })), cap = new T3.MeshStandardMaterial({ color: 0xb9bec6, metalness: 0.9, roughness: 0.3 });
    bulb.add(glass); for (let i = 0; i < 4; i++) { const m = new T3.Mesh(new T3.TorusGeometry(0.024, 0.0055, 10, 32), cap); m.rotation.x = Math.PI / 2; m.position.y = -0.004 - i * 0.0105; bulb.add(m); } const e = new T3.Mesh(new T3.CylinderGeometry(0.022, 0.012, 0.018, 24), cap); e.position.y = -0.045; bulb.add(e); bulb.userData.glass = glass; }
  Film.bulb = (p, k, on = 1) => { bulb.visible = !!p && k > 0.01; if (!bulb.visible) return; bulb.position.set(...p); bulb.scale.setScalar(k); bulb.userData.glass.material.color.setRGB(0.5 + 3 * on, 0.45 + 2.3 * on, 0.35 + 0.55 * on); };
  // ---- ほこり・かけら ----
  const dn = 260, dg = new T3.InstancedMesh(new T3.TetrahedronGeometry(0.05, 0), new T3.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), dn); dg.frustumCulled = false; dg.castShadow = true; dg.visible = false; scene.add(dg);
  const D = new T3.Object3D(), rng = s => () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // 穴から飛ぶかけら：o = 場所、n = 飛ぶ向き
  Film.chips = (o, n, t, cnt = 200, pow = 1, col = 0x9a9ea5, near = null) => { dg.visible = t >= 0; if (!dg.visible) return; const r = rng(77); dg.material.color.set(col); for (let i = 0; i < dn; i++) { const a = r() * 6.283, q = Math.sqrt(r()), v = (1.5 + 5 * r()) * pow, s = 0.25 + 1.5 * r() ** 3, vx = n[0] * v + (r() - 0.5) * 3 * pow, vy = n[1] * v + (r() * 3.4 - 0.6) * pow, vz = n[2] * v + (r() - 0.5) * 3 * pow, rx = r() * 9, ry = r() * 9; const x = o[0] + (n[0] ? 0 : Math.cos(a) * q * 0.35) + vx * t, z = o[2] + (n[2] ? 0 : Math.cos(a) * q * 0.35) + vz * t; let y = o[1] + Math.sin(a) * q * 0.35 + vy * t - 4.9 * t * t; if (y < 0.02) y = 0.02; D.position.set(x, y, z); D.rotation.set(rx * t * 3 + rx, ry * t * 3, 0); D.scale.setScalar(i < cnt && !(near && Math.hypot(x - near[0], y - near[1], z - near[2]) < 3) ? s : 0); D.updateMatrix(); dg.setMatrixAt(i, D.matrix); } dg.instanceMatrix.needsUpdate = true; };
  const smT = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); x.fillStyle = g; const q = rng(911); for (let i = 0; i < 46; i++) { const a = q() * 6.283, d = 40 * Math.sqrt(q()), R = 10 + 14 * q(), X = 64 + Math.cos(a) * d, Y = 64 + Math.sin(a) * d, h = x.createRadialGradient(X, Y, 0, X, Y, R), v = 150 + 105 * q(); h.addColorStop(0, `rgba(${v},${v},${v},.34)`); h.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = h; x.fillRect(0, 0, 128, 128); } return new T3.CanvasTexture(c); })();
  const smoke = Array.from({ length: 40 }, () => { const m = new T3.Sprite(new T3.SpriteMaterial({ map: smT, transparent: true, depthWrite: false, color: 0xb9b6b0 })); m.visible = false; scene.add(m); return m; });
  // o = 場所、n = 出る向き、k = 大きさ、fw = 前へ出る割合（小さいほど壁ぞいに広がって下へ落ちる）
  Film.smoke = (o, n, t, k = 1, op = 0.5, fw = 0.35) => { const r = rng(31); smoke.forEach((m, i) => { m.visible = t >= 0 && t < 3.4; const v = (0.3 + 1.6 * r()) * k * fw, a = r() * 6.283, b = 0.25 + r(), e = 1 - Math.exp(-t * 2.2), up = Math.sin(a) * b * 0.85 * k * e - 0.28 * k * t * (0.4 + r()); m.position.set(o[0] + n[0] * v * e, o[1] + up, o[2] + Math.cos(a) * b * 0.95 * k * e); m.material.rotation = r() * 6.28 + t * (r() - 0.5) * 0.7; m.scale.setScalar((0.3 + 0.75 * e * (0.5 + r())) * k); const c = 0.3 + 0.28 * r(); m.material.color.setRGB(c, c * 0.96, c * 0.88); m.material.opacity = op * (0.45 + 0.55 * r()) * Math.max(0, 1 - t / 3.4) ** 1.4; }); };
  // ---- 体育館の壁の穴（x = 21 の壁）----
  const hole = new T3.Group(); hole.visible = false; scene.add(hole);
  { const r = rng(4242), n = 26, ring = (R, j) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, q = R * (1 + (r() - 0.5) * j); return new T3.Vector2(Math.cos(a) * q, Math.sin(a) * q); });
    const inn = ring(0.95, 0.3), out = inn.map(v => v.clone().multiplyScalar(1.12 + 0.22 * r()));
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#5fb4ff'); g.addColorStop(0.7, '#cfeaff'); g.addColorStop(1, '#fff6d8'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(255,255,255,.9)'; for (const [a, b, q] of [[90, 120, 22], [118, 112, 30], [148, 122, 24], [190, 70, 16], [208, 66, 20]]) { x.beginPath(); x.arc(a, b, q, 0, 7); x.fill(); }
    const tx = new T3.CanvasTexture(c); tx.colorSpace = T3.SRGBColorSpace; const sg = new T3.ShapeGeometry(new T3.Shape(inn)); { const p = sg.attributes.position, u = sg.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 2.6 + 0.5, p.getY(i) / 2.6 + 0.5); }
    const sky = new T3.Mesh(sg, new T3.MeshBasicMaterial({ map: tx, color: new T3.Color(1.9, 1.9, 1.9) })); sky.position.z = 0.03;
    const rs = new T3.Shape(out); rs.holes.push(new T3.Path(inn)); const rim = new T3.Mesh(new T3.ExtrudeGeometry(rs, { depth: 0.14, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 1 }), new T3.MeshStandardMaterial({ color: 0x8d8a84, roughness: 1, flatShading: true, emissive: 0x2a2722, emissiveIntensity: 0.6 })); rim.position.z = 0.01;
    const ck = new T3.Shape(); hole.add(sky, rim); for (let i = 0; i < 15; i++) { let a = (i / 15) * 6.283 + r() * 0.3, R = 1.1, L = [[Math.cos(a) * R, Math.sin(a) * R]]; const m = 4 + ((r() * 4) | 0); for (let k = 0; k < m; k++) { R += 0.18 + r() * 0.35; a += (r() - 0.5) * 0.22; L.push([Math.cos(a) * R, Math.sin(a) * R]); } const s = new T3.Shape(), w = 0.035; L.forEach(([u, v], k) => { const q = w * (1 - k / L.length); k ? s.lineTo(u + q, v + q) : s.moveTo(u + q, v + q); }); L.reverse().forEach(([u, v], k) => { const q = w * ((k + 1) / L.length); s.lineTo(u - q, v - q); }); const cr = new T3.Mesh(new T3.ShapeGeometry(s), new T3.MeshBasicMaterial({ color: 0x0c0d10, side: T3.DoubleSide })); cr.position.z = 0.02; hole.add(cr); }
    const sh = new T3.CylinderGeometry(0.85, 2.6, 19, 40, 1, true); sh.translate(0, -9.5, 0); const sm2 = new T3.ShaderMaterial({ transparent: true, depthWrite: false, side: T3.DoubleSide, blending: T3.AdditiveBlending, uniforms: { k: { value: 1 } }, vertexShader: 'varying float h; varying float e; void main(){ h = -position.y / 19.; vec3 n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position,1.); e = abs(dot(n, normalize(-p.xyz))); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float h; varying float e; uniform float k; void main(){ gl_FragColor = vec4(vec3(1., .93, .75) * .22 * k * pow(1. - h, 1.3) * smoothstep(0., .75, e), 0.); }' });
    const shaft = new T3.Mesh(sh, sm2); hole.userData.k = sm2.uniforms.k; shaft.frustumCulled = false; hole.add(shaft); hole.userData.shaft = shaft; }
  Film.HOLE = [20.88, 8.35, 0.9];
  Film.hole = (t, to = [3, 0, 0.5]) => { hole.visible = t >= 0; if (!hole.visible) return; hole.position.set(...Film.HOLE); hole.rotation.y = -Math.PI / 2; const k = Math.min(1, 0.55 + t * 6); hole.scale.set(k, k, 1); const s = hole.userData.shaft; hole.updateMatrixWorld(true); const l = hole.worldToLocal(new T3.Vector3(...to)).normalize(); s.quaternion.setFromUnitVectors(new T3.Vector3(0, -1, 0), l); hole.userData.k.value = Math.min(1, Math.max(0, (t - 0.25) * 1.4)); };
  Film.clear = () => { hole.visible = false; starG.visible = bulb.visible = dg.visible = false; smoke.forEach(m => (m.visible = false)); };
})();
