// フォンク動画の道具：拍、速度の山、画面の加工
(() => {
  const { S, G } = Film, E = Film.ease, seg = Film.seg, { clamp, lerp } = S;
  const src = () => G.gl.domElement;
  Film.play0 = (seed, sv, sec) => { const m = new S.Match({ seed, level: 0, human: false }); m.server = sv; m.newPoint(); return Film.rec(m, Math.round(sec * 240)); };
  Film.scene = (man, kind, sec) => { const X = S.makeScene(kind, Film.ab(man)); return Film.rec(X.m, Math.round(sec * 240), () => S.stepScene(X)); };
  // 当たる瞬間だけおそくなる時間：d = その瞬間からの秒 → 試合の秒のずれ
  Film.ramp = (d, slow = 0.1, a = 1.94) => slow * d + Math.sign(d) * a * d * d;
  const grain = [0, 1, 2, 3].map(k => { const c = document.createElement('canvas'); c.width = 270; c.height = 480; const x = c.getContext('2d'), im = x.createImageData(270, 480); let s = 7 + k * 991; for (let i = 0; i < im.data.length; i += 4) { s = (s * 16807) % 2147483647; const v = 128 + ((s % 256) - 128) * 0.8; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); return c; });
  const t1 = document.createElement('canvas'), x1 = t1.getContext('2d');
  // o: sat 色 / con 強弱 / bri 明るさ / tint [色, 濃さ] / zoom 拡大 / dx,dy ずらし / split 色ずれ(px) / vig / n コマ番号 / ghost 残像
  Film.fxLook = (x, o) => {
    const w = 1080, h = 1920, z = 1 + (o.zoom || 0), W = w * z, H = h * z, X = (w - W) / 2 + (o.dx || 0), Y = (h - H) / 2 + (o.dy || 0);
    if (t1.width !== Film.W) { t1.width = Film.W; t1.height = Film.H; }
    x1.globalCompositeOperation = 'source-over'; x1.filter = `saturate(${o.sat ?? 1}) contrast(${o.con ?? 1}) brightness(${o.bri ?? 1})`; x1.fillStyle = '#000'; x1.fillRect(0, 0, t1.width, t1.height); const k = Film.W / 1080; x1.drawImage(src(), X * k, Y * k, W * k, H * k); x1.filter = 'none';
    x.drawImage(t1, 0, 0, w, h);
    if (o.split > 0.5) { x.save(); x.globalCompositeOperation = 'lighten'; for (const [c, s] of [['#ff0030', -1], ['#00d8ff', 1]]) { x1.save(); x1.globalCompositeOperation = 'multiply'; x1.fillStyle = c; x1.fillRect(0, 0, t1.width, t1.height); x1.restore(); x.globalAlpha = 0.85; x.drawImage(t1, s * o.split, 0, w, h); if (s < 0) { x1.filter = `saturate(${o.sat ?? 1}) contrast(${o.con ?? 1}) brightness(${o.bri ?? 1})`; x1.drawImage(src(), X * k, Y * k, W * k, H * k); x1.filter = 'none'; } } x.restore(); }
    if (o.tint) { x.save(); x.globalCompositeOperation = 'soft-light'; x.globalAlpha = o.tint[1]; x.fillStyle = o.tint[0]; x.fillRect(0, 0, w, h); x.restore(); }
    if (o.vig !== 0) Film.vig(x, o.vig ?? 0.55);
    x.save(); x.globalCompositeOperation = 'overlay'; x.globalAlpha = o.grain ?? 0.16; x.imageSmoothingEnabled = false; const g = Math.abs(o.n | 0); x.drawImage(grain[g % 4], 0, 0, w, h); x.restore();
  };
  // 上下の黒い帯（k = 0..1）
  Film.bars = (x, k, s = 210) => { if (k <= 0) return; x.fillStyle = '#000'; x.fillRect(0, 0, 1080, s * k); x.fillRect(0, 1920 - s * k, 1080, s * k + 1); };
  // うすく大きい英字：中はぬかず、ふちだけ
  Film.big = (x, s, cy, size, o = {}) => { x.save(); x.translate(540 + (o.x || 0), cy); x.rotate(o.rot || 0); x.font = `400 ${size}px Anton`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.globalAlpha = o.a ?? 0.9; const w = x.measureText(s).width, k = (o.w || 1000) / w; x.scale(k * (o.k || 1), k * (o.k || 1)); if (o.fill) { x.fillStyle = o.fill; x.fillText(s, 0, 0); } if (o.stroke) { x.lineWidth = (o.lw || 6) / k; x.strokeStyle = o.stroke; x.strokeText(s, 0, 0); } x.restore(); };
  // 拍の頭でふくらみ、すぐもどる
  Film.hit = (beat, p = 7) => Math.exp(-(((beat % 1) + 1) % 1) * p);
  Film.onBeats = (b, L, p = 5) => { let v = 0; for (const q of L) if (b >= q) v = Math.max(v, Math.exp(-(b - q) * p)); return v; };
})();
