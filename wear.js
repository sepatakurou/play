// コインで手に入れるもの：選手（得意・苦手がちがう）と、着せ替え（見た目だけ。強さには関係しない）
// Web版は、コインも持ち物もこの端末の中だけに保存する。アプリ版の限定品（uniform_starter、trail_gold）はここには出さない
'use strict';
(() => {
const KEY = 'takraw-wear', $c = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = h => [h >> 16 & 255, h >> 8 & 255, h & 255], css = h => '#' + h.toString(16).padStart(6, '0'), cl = v => v < 0 ? 0 : v > 1 ? 1 : v;
// 試合の長さ（5点・1セット・3セット）ごとのコイン：[勝ち, 負け]
const PAY = [[20, 10], [50, 25], [100, 50]];
// 絵の上の場所（1024 の絵）：前 x18〜352（中心185）、後ろ x430〜665（中心548）、そで x740〜930。すそは y415
const BODY = [[185, 172], [548, 122]], poly = (c, p) => { c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.fill(); };
const ART = {
  sleeve: (c, a) => { c.fillStyle = a; c.fillRect(705, 0, 319, 430); },
  // 上から下へ、うすく色が変わる
  fade: (c, a, b) => { const g = c.createLinearGradient(0, 40, 0, 415); g.addColorStop(0, a + '00'); g.addColorStop(.62, a); c.fillStyle = g; c.fillRect(0, 0, 705, 430); const h = c.createLinearGradient(0, 240, 0, 425); h.addColorStop(0, b + '00'); h.addColorStop(1, b); c.fillStyle = h; c.fillRect(0, 0, 705, 430); const s = c.createLinearGradient(0, 130, 0, 240); s.addColorStop(0, a + '00'); s.addColorStop(1, a); c.fillStyle = s; c.fillRect(705, 120, 319, 120); const t = c.createLinearGradient(0, 245, 0, 395); t.addColorStop(0, a + '00'); t.addColorStop(1, a); c.fillStyle = t; c.fillRect(705, 245, 319, 185); },
  // 花びらが舞う
  petal: (c, a, b) => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 118; i++) { const x = r() * 1000, y = 14 + r() * 410, k = 8 + r() * 13, q = y / 430; if (r() > .25 + q * .85) continue; c.save(); c.translate(x, y); c.rotate(r() * 6.3); c.fillStyle = r() < .7 ? a : b; c.beginPath(); c.moveTo(0, -k); c.bezierCurveTo(k * .95, -k * .7, k * .7, k * .5, 0, k); c.bezierCurveTo(-k * .7, k * .5, -k * .95, -k * .7, 0, -k); c.fill(); c.restore(); } },
  // 両わきから中へ伸びる、とら模様
  tiger: (c, a) => { c.fillStyle = a; const claw = (x, y, l, h, d) => { c.beginPath(); c.moveTo(x, y - h); c.quadraticCurveTo(x + d * l * .55, y - h * .9, x + d * l, y + h * 1.5); c.quadraticCurveTo(x + d * l * .5, y + h * .55, x, y + h * .9); c.fill(); }; for (const [m, w] of BODY) for (let i = 0; i < 7; i++) for (const d of [-1, 1]) { const y = 92 + i * 50 + (d > 0 ? 22 : 0); claw(m + d * w, y, w * [.62, .44, .72, .5, .78, .56, .8][i], 13, -d); } for (const y0 of [150, 285]) for (let i = 0; i < 4; i++) { claw(728, y0 + i * 27, 74, 7, 1); claw(934, y0 + 13 + i * 27, 74, 7, -1); } },
  // 布を織ったような、ひし形の帯
  weave: (c, a, b) => { const band = (x0, x1, y, h) => { c.fillStyle = a; c.fillRect(x0, y, x1 - x0, 4); c.fillRect(x0, y + h - 4, x1 - x0, 4); const n = Math.max(1, Math.round((x1 - x0) / h)), w = (x1 - x0) / n, m = y + h / 2; for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * w, d = (r, f) => { c.fillStyle = f; poly(c, [[x, m - h * r], [x + w * r, m], [x, m + h * r], [x - w * r, m]]); }; d(.4, a); d(.27, b); d(.13, a); c.fillStyle = a; for (const [u, v] of [[-.5, -.27], [.5, -.27], [-.5, .27], [.5, .27]]) poly(c, [[x + u * w, m + v * h - 6], [x + u * w + 6, m + v * h], [x + u * w, m + v * h + 6], [x + u * w - 6, m + v * h]]); } }; for (const [m, w] of BODY) { band(m - w, m + w, 288, 50); band(m - w, m + w, 344, 34); } band(716, 940, 176, 40); band(716, 940, 338, 40); },
  // 夜にひかる、とがった線
  neon: (c, a, b) => { for (const [m, w] of BODY) { for (let i = 0; i < 5; i++) for (const d of [-1, 1]) { const y = 236 + i * 38, t = i % 2 ? 5 : 11; c.fillStyle = i % 2 ? b : a; poly(c, [[m + d * w, y - 58], [m, y + 26], [m, y + 26 + t], [m + d * w, y - 58 + t]]); } } for (const y of [186, 334]) { c.fillStyle = a; c.fillRect(716, y, 224, 9); c.fillStyle = b; c.fillRect(716, y + 17, 224, 5); } }
};
// base=上着、a・b=柄の色、trim=ふちどり、num=番号、low=短パン、hem=短パンのふち、shoe=くつ、sock=くつ下
const UNI = [
  { id: 'uniform_home', name: 'ホーム', price: 0, base: 0xf4f1e8, trim: 0xc9431f, num: 0xc9431f, low: 0xc9431f },
  { id: 'uniform_leaf', name: 'わかば', price: 100, art: 'sleeve', base: 0x1d8f56, a: 0xf4f1e8, trim: 0xf2dc5a, num: 0xffffff, low: 0xf1efe6, hem: 0x1d8f56, shoe: 0xf4f1e8, sock: 0x1d8f56 },
  { id: 'uniform_sakura', name: 'さくら', price: 150, art: 'petal', base: 0xf5b3c6, a: 0xffffff, b: 0xe0688c, trim: 0xffffff, num: 0x9c2350, low: 0xfaf3f2, hem: 0xe0688c, shoe: 0xe0688c, sock: 0xfaf3f2 },
  { id: 'uniform_sunset', name: '夕やけ', price: 200, art: 'fade', base: 0xf9b233, a: 0xe8443a, b: 0x7a1f5c, trim: 0xffe9b8, num: 0xffffff, low: 0x5c1a4c, hem: 0xf9b233, shoe: 0xf9b233, sock: 0x7a1f5c },
  { id: 'uniform_weave', name: '織り柄', price: 300, art: 'weave', base: 0x7b1e3a, a: 0xe9b949, b: 0xf6ead0, trim: 0xe9b949, num: 0xf6ead0, low: 0x3d1020, hem: 0xe9b949, shoe: 0xe9b949, sock: 0xf6ead0 },
  { id: 'uniform_tiger', name: 'とら', price: 300, art: 'tiger', base: 0xf28a17, a: 0x1b1a1c, trim: 0x1b1a1c, num: 0xffffff, low: 0x1b1a1c, hem: 0xf28a17, shoe: 0xf28a17, sock: 0x1b1a1c },
  { id: 'uniform_neon', name: 'ナイト', price: 400, art: 'neon', base: 0x14171b, a: 0x27e0b8, b: 0xf23f8f, trim: 0x27e0b8, num: 0x9ffbe6, low: 0x14171b, hem: 0x27e0b8, shoe: 0x27e0b8, sock: 0x14171b },
];
// c=球に近いほうから後ろへ。k=こさ（はじめの軌跡は .5）
const TRAIL = [
  { id: 'trail_basic', name: '基本', price: 0, c: [0xffeebc], k: .5 },
  { id: 'trail_ice', name: 'こおり', price: 60, c: [0xd8f7ff, 0x3fc0ff, 0x1f6dff], k: .95 },
  { id: 'trail_fire', name: 'ほのお', price: 60, c: [0xfff0a0, 0xff8a1e, 0xe0220f], k: .95 },
  { id: 'trail_firefly', name: 'ほたる', price: 100, c: [0xf6ffb0, 0xa6f02a, 0x2fae3a], k: .95 },
  { id: 'trail_petal', name: '花びら', price: 100, c: [0xffe3ee, 0xff7db0, 0xd9367f], k: .95 },
  { id: 'trail_rainbow', name: 'にじ', price: 250, c: [0xff4d4d, 0xffb02e, 0xf5ee3a, 0x3ddc6a, 0x35b6ff, 0xa45cff], k: .95 },
];
// 選手：ab = [アタック, サーブ, レシーブ, スピード, ブロック]（1〜10、5 がはじめからいる選手）
// mix = 6つの顔をどう混ぜるか、hair = 髪の形（buzz = 坊主、shine = 髪の明るさ）、fit = 体つき [胸, うで, もも, ふくらはぎ]（m）、wrap = サポーター [場所, 左右, どこから, どこまで]
// 打ち方のちがい（アタックやサーブのフォーム）は、選手の id を見て sim.js で分ける
const both = (q, a, b) => ['L', 'R'].map(c => [q, c, a, b]);
const MEN = [
  { id: 'man_basic', name: 'いつもの選手', type: 'くせのない、バランス型', price: 0, ab: [5, 5, 5, 5, 5] },
  { id: 'man_hawk', name: 'タカ', type: 'サーブで点をとる', price: 800, ab: [5, 9, 5, 5, 4], look: { mix: [0, 0, -.35, .1, 1.25, 0], hair: 4, tone: [.86, .72, .61], hairc: 0xe0a848, shine: 1.5, fit: [.002, 0, .002, .002], wrap: [['fa', 'R', -.12, .93]] } },
  { id: 'man_cat', name: 'ネコ', type: 'どんな球もやわらかく受ける', price: 800, ab: [4, 4, 9, 7, 4], look: { mix: [-.2, .1, 1.1, 0, 0, 0], hair: 2, tone: [.93, .80, .71], hairc: 0xa8603a, shine: 1.3, fit: [-.004, -.003, -.002, -.002], wrap: both('fa', .72, .92) } },
  { id: 'man_swallow', name: 'ツバメ', type: 'コートのどこへでも走る', price: 1000, ab: [6, 4, 6, 9, 4], look: { mix: [1.35, 0, 0, 0, -.35, 0], hair: 3, tone: [.58, .455, .38], hairc: 0x2c2826, fit: [-.003, -.002, .004, .008], wrap: both('sh', .12, .8) } },
  { id: 'man_elephant', name: 'ゾウ', type: 'ネットの前の大きな壁', price: 1000, ab: [6, 5, 4, 4, 9], look: { mix: [.2, 1.5, -.4, 0, -.3, 0], hair: 3, buzz: true, tone: [.47, .36, .30], hairc: 0x3a2f2a, shine: 1.25, fit: [.028, .012, .018, .012], wrap: [...both('th', .8, 1.05), ...both('sh', -.05, .2)] } },
  { id: 'man_bear', name: 'クマ', type: 'いちばん速いアタック', price: 1500, ab: [9, 7, 4, 3, 7], look: { mix: [.9, -.6, 0, .7, 0, 0], hair: 1, tone: [.74, .60, .50], hairc: 0x6b3a22, fit: [.03, .014, .016, .012], wrap: both('fa', -.12, .93) } },
  { id: 'man_tiger', name: 'トラ', type: '真上まで足をふり上げるシザース', price: 2000, ab: [8, 5, 6, 8, 3], form: 'sunback', look: { mix: [-.3, .55, .5, 0, .35, -.1], hair: 4, tone: [.70, .555, .455], hairc: 0xc8641e, shine: 1.6, fit: [-.002, .001, .006, .007], wrap: [...both('fa', .55, .93), ['sh', 'L', -.05, .2]] } },
  { id: 'man_crane', name: 'ツル', type: '片足で立ったまま、ムチのようにふり抜くサーブ', price: 2000, ab: [5, 9, 6, 6, 4], form: 'crane', look: { mix: [.5, 0, .4, -.35, .1, .35], hair: 2, tone: [.76, .62, .52], hairc: 0xb03a30, shine: 1.5, fit: [-.004, -.003, .001, .004], wrap: [['fa', 'L', .5, .93], ...both('sh', .1, .5)] } },
  { id: 'man_leopard', name: 'ヒョウ', type: '体ごと前へ飛びこむサーブ', price: 2000, ab: [6, 9, 4, 8, 3], form: 'leopard', look: { mix: [0, .5, -.2, .75, -.25, .2], hair: 0, tone: [.66, .525, .435], hairc: 0xd2b070, shine: 1.7, fit: [.008, .006, .012, .008], wrap: [['fa', 'R', -.12, .3], ['fa', 'L', .7, .93]] } },
  { id: 'man_dragon', name: 'リュウ', type: 'なんでもできるエース', price: 3000, ab: [8, 8, 7, 8, 8], look: { mix: [0, 0, .85, 0, -.45, .6], hair: 5, tone: [.80, .655, .55], hairc: 0xeceef2, shine: 2.8, fit: [.01, .007, .008, .006], wrap: [['fa', 'R', -.12, .93], ['th', 'R', .8, 1.05], ['sh', 'R', -.05, .2]] } },
];
for (const o of MEN) if (o.look) o.look.id = o.id;
const LIST = { man: MEN, uni: UNI, trail: TRAIL }, at = (slot, id) => LIST[slot].find(o => o.id === id) || LIST[slot][0], B0 = MEN[0].id;
// team = ポジションごとの選手 [サーバー, トサー, アタッカー]、pos = いま選んでいるポジション
let D = { c: 0, own: [], uni: UNI[0].id, trail: TRAIL[0].id, team: [B0, B0, B0] }, seen = {}, pos = 0;
const load = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && typeof o === 'object') D = { c: Math.max(0, Math.floor(+o.c) || 0), own: Array.isArray(o.own) ? o.own.filter(v => typeof v === 'string') : [], uni: o.uni, trail: o.trail, team: Array.isArray(o.team) ? o.team : [] }; } catch (x) {} const ok = (s, id) => { const t = at(s, id); return owns(t) ? t.id : LIST[s][0].id; }; D.uni = ok('uni', D.uni); D.trail = ok('trail', D.trail); D.team = [0, 1, 2].map(i => ok('man', D.team[i])).map((id, i, l) => l.indexOf(id) < i ? B0 : id); };
const using = slot => slot === 'man' ? D.team[pos] : D[slot], use = (slot, id) => { if (slot !== 'man') { D[slot] = id; return; } const j = id === B0 ? -1 : D.team.indexOf(id); if (j >= 0) D.team[j] = D.team[pos]; D.team[pos] = id; }; // ほかのポジションにいる選手を選んだら、入れかわる
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (x) {} };
const owns = o => !o.price || D.own.includes(o.id);
load();

// もとの絵の、しわ・ぬい目・ふちどりはそのままに、色だけを入れかえる
let sheet = null, made = '';
function paint(im, o) {
  if (o === UNI[0]) return im; if (made === o.id) return sheet; sheet ||= $c(1024); const W = 1024, x = sheet.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, W, W); const P = x.getImageData(0, 0, W, W), d = P.data, mc = $c(1024), m = mc.getContext('2d', { willReadFrequently: true });
  m.fillStyle = '#000'; m.fillRect(0, 0, W, W); if (o.art) ART[o.art](m, '#ff0000', '#00ff00'); const M = m.getImageData(0, 0, W, 430).data, A = rgb(o.base), Q = rgb(o.a ?? o.base), B = rgb(o.b ?? o.base), T = rgb(o.trim), L = rgb(o.low), H = rgb(o.hem ?? 0xf4f1e8), S = rgb(o.shoe ?? 0xf6c12f), K = rgb(o.sock ?? 0xf4f1e8);
  for (let y = 0, i = 0; y < W; y++) for (let u = 0; u < W; u++, i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2], red = cl(((r - g) / (r + 1) - .12) / .5) /* 赤い所（白い所は 0） */;
    if (y < 430) { const q = M[i] / 255, p = M[i + 1] / 255, w = r / (244 - 43 * red); for (let j = 0; j < 3; j++) { const c = A[j] + (Q[j] - A[j]) * q; d[i + j] = (c + (B[j] - c) * p + (T[j] - c - (B[j] - c) * p) * red) * w; } }
    else if (y < 749) { const w = r / (244 - 43 * red); for (let j = 0; j < 3; j++) d[i + j] = (H[j] + (L[j] - H[j]) * red) * w; }
    else if (u > 298 && u < 506 && y < 956) { const w = r / (244 - 43 * red); for (let j = 0; j < 3; j++) d[i + j] = (K[j] + (T[j] - K[j]) * red) * w; }
    else { const y1 = cl(((r - b) / (r + 1) - .3) / .3), w = r / 246; for (let j = 0; j < 3; j++) d[i + j] += (S[j] * w - d[i + j]) * y1; } // くつの黄色い所だけ
  }
  x.putImageData(P, 0, 0); made = o.id; return sheet;
}
// 選ぶ画面の小さな絵
function thumb(slot, o) {
  if (slot === 'man') { const i = new Image(144, 144); i.alt = ''; i.src = self.TakrawFaces?.[o.id === B0 ? B0 + pos : o.id] || 'data:,'; return i; } const c = $c(144, 96), x = c.getContext('2d'); x.lineJoin = 'round';
  if (slot === 'uni') { const sh = [[50, 8], [61, 15], [83, 15], [94, 8], [122, 24], [112, 45], [100, 40], [100, 90], [44, 90], [44, 40], [32, 45], [22, 24]], path = () => { x.beginPath(); sh.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); }; x.save(); path(); x.clip(); x.fillStyle = css(o.base); x.fillRect(0, 0, 144, 96); if (o.art) { x.save(); x.translate(72 - 185 * .17, 5); x.scale(.17, .205); const a = css(o.a), b = css(o.b ?? o.a); x.beginPath(); x.rect(0, 0, 370, 440); x.clip(); ART[o.art](x, a, b); x.restore(); if (o.art === 'sleeve') { x.fillStyle = css(o.a); poly(x, [[50, 0], [44, 44], [0, 60], [0, 0]]); poly(x, [[94, 0], [100, 44], [144, 60], [144, 0]]); } } x.restore();
    x.strokeStyle = css(o.trim); x.lineWidth = 5; x.beginPath(); x.moveTo(52, 9); x.quadraticCurveTo(72, 27, 92, 9); x.stroke(); x.fillStyle = css(o.num); x.font = '800 26px "M PLUS 1",sans-serif'; x.textAlign = 'center'; x.fillText('7', 72, 56); }
  else { const n = 46; for (let i = n; i >= 0; i--) { const t = i / n, [r, g, b] = shade(o, t); x.fillStyle = `rgba(${r},${g},${b},${Math.min(1, o.k * 1.25) * (1 - t) ** 1.1})`; x.beginPath(); x.arc(112 - t * 100, 34 + Math.sin(t * 2.2) * 30 + t * 8, 15 * (1 - t * .85), 0, 7); x.fill(); } x.fillStyle = '#f0b52a'; x.beginPath(); x.arc(112, 34, 15, 0, 7); x.fill(); x.strokeStyle = '#8a5a10'; x.lineWidth = 2.5; for (const a of [-.5, .55, 1.6]) { x.beginPath(); x.ellipse(112, 34, 15, 5.5, a, 0, 7); x.stroke(); } }
  return c;
}
const shade = (o, t) => { const n = o.c.length - 1, f = cl(t * 1.25) * n, i = Math.min(n, Math.floor(f)), a = rgb(o.c[i]), b = rgb(o.c[Math.min(n, i + 1)]); return a.map((v, j) => Math.round(v + (b[j] - v) * (f - i))); };

self.TakrawWear = {
  PAY, LIST, thumb, shade, get coins() { return D.c; }, owns, get: at,
  now: slot => at(slot, seen[slot] ?? using(slot)), // いま見えているもの（試着をふくむ）
  worn: using, get pos() { return pos; }, set pos(i) { pos = i; delete seen.man; },
  where: id => D.team.indexOf(id), // その選手がいるポジション（いなければ -1）
  man: i => at('man', i === pos && seen.man ? seen.man : D.team[i]),
  // 試合の計算にわたす能力
  power: i => { const o = at('man', D.team[i]), [a, s, r, v, b] = o.ab.map(q => (q - 5) / 5); return { id: o.id, form: o.form, atk: 1 + .2 * a, srv: 1 + .2 * s, rec: r, spd: 1 + .25 * v, blk: b }; },
  try(slot, id) { seen[slot] = at(slot, id).id; if (owns(at(slot, id))) this.wear(slot, id); },
  wear(slot, id) { load(); const o = at(slot, id); if (!owns(o)) return; use(slot, o.id); save(); },
  reset() { const ch = Object.keys(seen).some(s => seen[s] !== using(s)); seen = {}; return ch; },
  buy(slot, id) { load(); const o = at(slot, id); if (owns(o) || D.c < o.price) return false; D.c -= o.price; D.own.push(o.id); use(slot, o.id); save(); return true; },
  earn(len, win) { load(); const n = PAY[len][win ? 0 : 1]; D.c += n; save(); return n; },
  can: () => Object.values(LIST).some(l => l.some(o => !owns(o) && o.price <= D.c)),
  sheet: im => paint(im, self.TakrawWear.now('uni')), num: () => css(self.TakrawWear.now('uni').num),
};
})();
