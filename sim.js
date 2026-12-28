// セパタクロー試作：ボールの物理・体の動き・試合の進行（描画には依存しない。Node でも動く）
// 単位 m / s / rad。x = ネットをまたぐ向き（自チームは x<0）、y = 上、z = 右。
(function (root) {
'use strict';
const HZ = 240, DT = 1 / HZ, G = 9.81;
const R = 0.067, BR = 0.022;                 // ボール半径（周囲42cm）と空気抵抗（175g の編みボール）
const FR = 0.045, HEEL = -0.045, TOE = 0.135, AX = 0.045, ANK = AX + FR, HR = 0.1; // シューズのカプセル、頭の球
const THIGH = 0.44, SHIN = 0.43, REACH = 0.862, FULL = 0.8699, HIPW = 0.09, ARM = 0.285, FORE = 0.27, TH = 0.066;
const CL = 6.7, CW = 3.05, NETD = 0.7, SERVE_X = 4.25;  // コート半分の長さと幅、ネットの丈、サーブサークルの中心
const MAX_GAP = 0.03;                        // これより離れていたらボールは絶対に動かさない
const netTop = z => 1.52 + 0.03 * Math.min(1, (z / CW) ** 2);

const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (a, b, s = 1) => V(a.x + b.x * s, a.y + b.y * s, a.z + b.z * s), sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z), mul = (a, s) => V(a.x * s, a.y * s, a.z * s);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const len = a => Math.hypot(a.x, a.y, a.z), hlen = a => Math.hypot(a.x, a.z), norm = a => { const l = len(a) || 1; return V(a.x / l, a.y / l, a.z / l); };
const mix = (a, b, t) => V(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t), perp = (v, a) => norm(add(v, a, -dot(v, a)));
const UP = V(0, 1, 0), flat = v => V(v.x, 0, v.z), dirOf = y => V(Math.cos(y), 0, Math.sin(y)), rightOf = d => V(-d.z, 0, d.x), yawOf = d => Math.atan2(d.z, d.x);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
const herm1 = (p0, v0, p1, v1, T, s) => { const s2 = s * s, s3 = s2 * s; return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * T * v0 + (3 * s2 - 2 * s3) * p1 + (s3 - s2) * T * v1; };
const herm = (p0, v0, p1, v1, T, s) => V(herm1(p0.x, v0.x, p1.x, v1.x, T, s), herm1(p0.y, v0.y, p1.y, v1.y, T, s), herm1(p0.z, v0.z, p1.z, v1.z, T, s));
const spin = (v, ax, th) => { const c = Math.cos(th), s = Math.sin(th), k = cross(ax, v), d = dot(ax, v) * (1 - c); return V(v.x * c + k.x * s + ax.x * d, v.y * c + k.y * s + ax.y * d, v.z * c + k.z * s + ax.z * d); };
// 時刻つきの姿勢の並びをなめらかにつなぐ
function keyAt(K, t) {
  if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1];
  let i = 0; while (t > K[i + 1][0]) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], T = t1 - t0;
  const m = j => j <= 0 || j >= n - 1 ? a.map(() => 0) : K[j + 1][1].map((v, q) => (v - K[j - 1][1][q]) / (K[j + 1][0] - K[j - 1][0])), ma = m(i), mb = m(i + 1);
  return a.map((v, q) => herm1(v, ma[q], b[q], mb[q], T, (t - t0) / T));
}

const inWay = (W, v) => add(add(mul(W[0], v.x), W[1], v.y), W[2], v.z), qdot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
function quatOf(u, f) { // 体の向き（頭の方向 u と胸の方向 f）→ 四元数
  const r = cross(f, u), b = mul(f, -1), t = r.x + u.y + b.z; let q; if (t > 0) { const s = 2 * Math.sqrt(1 + t); q = [(u.z - b.y) / s, (b.x - r.z) / s, (r.y - u.x) / s, s / 4]; } else if (r.x > u.y && r.x > b.z) { const s = 2 * Math.sqrt(1 + r.x - u.y - b.z); q = [s / 4, (u.x + r.y) / s, (b.x + r.z) / s, (u.z - b.y) / s]; } else if (u.y > b.z) { const s = 2 * Math.sqrt(1 + u.y - r.x - b.z); q = [(u.x + r.y) / s, s / 4, (b.y + u.z) / s, (b.x - r.z) / s]; } else { const s = 2 * Math.sqrt(1 + b.z - r.x - u.y); q = [(b.x + r.z) / s, (b.y + u.z) / s, s / 4, (r.y - u.x) / s]; } return q;
}
function frameOf(q) { const l = Math.hypot(...q), [x, y, z, w] = q.map(e => e / l); return { r: V(1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)), u: V(2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)), f: V(-2 * (x * z + y * w), -2 * (y * z - x * w), 2 * (x * x + y * y) - 1) }; }

// ---- ボール ----
const newBall = p => ({ p: { ...p }, v: V(), w: V(), q: [0, 0, 0, 1], floor: null, net: 0, tc: 0 });
const copyBall = b => ({ p: { ...b.p }, v: { ...b.v }, w: b.w, q: b.q, floor: b.floor, net: b.net, tc: b.tc });
function ballStep(b, bare, thru) { // bare = 空気抵抗だけ、thru = ネットに触れないものとして進める
  const { p, v } = b, sp = len(v), k = 1 - BR * sp * DT, x0 = p.x, y0 = p.y;
  v.x *= k; v.y = v.y * k - G * DT; v.z *= k; p.x += v.x * DT; p.y += v.y * DT; p.z += v.z * DT;
  if (bare) return;
  if (p.y < R) {
    p.y = R; if (!b.floor) b.floor = V(p.x, 0, p.z);
    if (v.y < 0) { v.y = v.y < -0.4 ? -v.y * 0.52 : 0; v.x *= v.y ? 0.78 : 0.99; v.z *= v.y ? 0.78 : 0.99; b.w = V(v.z / R, 0, -v.x / R); }
  }
  if (thru) return; if (b.tc && Math.abs(p.x) > 2.5 * R) b.tc = 0;
  if (Math.abs(p.z) < CW + 0.05 && !b.tc && Math.min(Math.abs(p.x), Math.abs(x0)) < 2 * R + Math.abs(p.x - x0)) { // 上端の白帯：かすった高さしだいで、手前に落ちるか、勢いを失って向こうへこぼれる（ネットイン）
    const H = netTop(p.z), ax = x0, ay = y0 - H, dx = p.x - x0, dy = p.y - y0, A = dx * dx + dy * dy, B = ax * dx + ay * dy, C = ax * ax + ay * ay - R * R, D = B * B - A * C;
    if (C > 0 && B < 0 && D > 0) { const u = (-B - Math.sqrt(D)) / A; if (u <= 1) { const n = V((ax + dx * u) / R, (ay + dy * u) / R, 0), vn = dot(v, n); if (n.y > 0 && vn < 0) { b.tc = 1; b.net = -vn; b.v = add(v, n, -lerp(1.12, 0.5, clamp(n.y, 0, 1)) * vn); { const k = clamp(n.y, 0, 1) ** 3; b.v.x *= lerp(0.38, 0.95, k); b.v.z *= lerp(0.55, 0.95, k); if (b.v.y > 0) b.v.y *= 0.62; } b.w = mul(b.w, 0.5); p.x = x0 + dx * u + n.x * 1e-4; p.y = y0 + dy * u + n.y * 1e-4; return; } } }
  }
  if (Math.abs(p.z) < CW + 0.05 && (Math.abs(p.x) < R || x0 * p.x < 0)) { // ネット：布の面
    const H = netTop(p.z), s = x0 >= 0 ? 1 : -1, y = x0 * p.x < 0 ? lerp(y0, p.y, Math.abs(x0) / (Math.abs(x0) + Math.abs(p.x))) : p.y;
    if (y < H && y > H - NETD - R * 0.6) { p.x = s * R; if (v.x * s < 0) { b.net = Math.abs(v.x); v.x *= -0.1; v.y *= 0.75; v.z *= 0.6; b.w = mul(b.w, 0.4); } }
    else { const d = V(p.x, p.y - H, 0), l = len(d); if (y >= H && l < R && l > 1e-6) { const n = mul(d, 1 / l), vn = dot(v, n); p.x += n.x * (R - l); p.y += n.y * (R - l); if (vn < 0) { if (!b.tc) b.net = -vn; b.v = add(v, n, -(b.tc ? 1.02 : 1.35) * vn); } } }
  }
}
function rollBall(b) {
  const w = b.w, wl = len(w); if (wl < 1e-4) return; const a = wl * DT, s = Math.sin(a / 2) / wl, x = w.x * s, y = w.y * s, z = w.z * s, c = Math.cos(a / 2), q = b.q;
  const n = [c * q[0] + x * q[3] + y * q[2] - z * q[1], c * q[1] - x * q[2] + y * q[3] + z * q[0], c * q[2] + x * q[1] - y * q[0] + z * q[3], c * q[3] - x * q[0] - y * q[1] - z * q[2]], l = Math.hypot(...n); b.q = n.map(e => e / l);
}
// from から to へ T 秒で届く初速（空気抵抗こみ）
function solveTo(from, to, T) {
  const n = Math.max(1, Math.round(T * HZ)), t = n * DT; let v = V((to.x - from.x) / t, (to.y - from.y) / t + G * t / 2, (to.z - from.z) / t);
  for (let i = 0; i < 4; i++) { const b = { p: { ...from }, v: { ...v } }; for (let j = 0; j < n; j++) ballStep(b, true); v = add(v, sub(to, b.p), 1 / t); } return v;
}
const arcTime = (y0, y1, apex) => (Math.sqrt(2 * Math.max(0.05, apex - y0) / G) + Math.sqrt(2 * Math.max(0.05, apex - y1) / G)) * 1.03;
// 速さを優先し、ネットを越えられないときだけ山なりにする
function solveOver(from, to, speed, clear = 0.05) {
  let T = Math.max(0.12, len(sub(to, from)) / speed), v;
  for (let i = 0; i < 40; i++) {
    v = solveTo(from, to, T); const b = { p: { ...from }, v: { ...v } }, s = Math.sign(from.x); let n = 0; while (b.p.x * s > 0 && n++ < 700) ballStep(b, true);
    if (b.p.y > netTop(b.p.z) + R + clear) break; T += 0.025;
  } return v;
}

// ---- 隙間の測り方：足はかかと〜つま先のカプセル、頭は球 ----
function footGap(ank, a, u, ball) { const o = add(ank, u, -AX), h = add(o, a, HEEL), t = clamp(dot(sub(ball, h), a), 0, TOE - HEEL); return len(sub(ball, add(h, a, t))) - FR - R; }
const thighGap = (h, k, ball) => { const d = sub(k, h), t = clamp(dot(sub(ball, h), d) / dot(d, d), 0, 1); return len(sub(ball, add(h, d, t))) - TH - R; };
const headGap = (h, ball) => len(sub(ball, h)) - HR - R;
function footSpec(B, n, a, q, shin) { const u = perp(shin, a), c = add(B, n, -(R + FR)); return { n, a, u, ank: add(add(c, a, -q), u, AX), hit: add(B, n, -R) }; }

const cyc = s => s < 2 ? lerp(1.0, 0.76, s / 2) : lerp(0.76, 0.5, clamp((s - 2) / 5, 0, 1)), dutyOf = s => s < 2 ? lerp(0.62, 0.48, s / 2) : lerp(0.48, 0.28, clamp((s - 2) / 5, 0, 1));
const capAt = (hip, ank) => { const h = hlen(sub(hip, ank)); return h < REACH ? ank.y + Math.sqrt(REACH * REACH - h * h) - 0.003 : 0.66; };

const J = ['pel', 'che', 'nec', 'hea', 'hipL', 'hipR', 'kneL', 'kneR', 'ankL', 'ankR', 'aL', 'aR', 'uL', 'uR', 'shoL', 'shoR', 'elbL', 'elbR', 'hanL', 'hanR', 'pelF', 'cheF', 'heaF', 'heaU', 'palR'];
const IDX = {}; J.forEach((n, i) => IDX[n] = i * 3); const FRAME = J.length * 3, RING = 480;
const KIND = { inside: 'インサイド', thigh: 'もも', head: 'ヘディング', serve: 'サーブ', roll: 'ロールスパイク', slide: '走りこみロール', scis: 'スタンディングシザース', fall: '倒れ込みシザース', block: 'ブロック' };
const LOCK = { inside: 0.44, thigh: 0.42, head: 0.42, serve: 1.12, roll: 0.66, slide: 0.76, scis: 0.54, fall: 0.66 };
// 2 種類のスパイク。基準の向きは「ネットに背を向けた姿勢」、tw は利き足側を + とした体のひねり、ext は当たる瞬間の腰から足首までの長さ（0.87 で膝が伸びきる）、side は脚を振り上げる側（+ = 利き足側）、run は跳ぶときの横の速さ（+ = 利き足と反対へ。遠いトスほど速くなる）
// ロール（roll）：正面ぎみのトスを、後ろへ倒れながら伸ばした蹴り足で真上でとらえる。逆の脚はひざを横へ出し、打ったあと体を斜めにひねって、両手と蹴り足で同時に着地する
// 走りこみロール（slide）：横へ走ってきた勢いで斜めに跳び、進む方向と逆へ体を寝かせる。当たる瞬間は胴と逆の脚が床と水平に近く、蹴り足だけが真上。打ったあと体をひねって下を向き、両手と蹴り足で着地する
// シザース：利き足側の肩の上のボールを、逆の脚を下ろす反動ではさみのように打つ
//   scis = スタンディング（低め・短い準備。逆の足から着地して立ったまま） / fall = 倒れ込み（高い所で打ち、振り抜いた勢いで上体が蹴り足の側へ流れて下を向き、逆の足と両手で着地する）
const SPK = {
  roll: { late: 0.5, up: 0.28, y0: 0.985, w0: 2.2, thC: 1.7, wC: 6, thL: 3.91, wL: 0.8, yl: 0.88, twJ: -0.15, twC: 0, twL: 1.2, dn: 1, dl: 0, leg: 0.1, side: -0.12, ext: 0.865, run: 0.6, away: 0.45, step: 0.26, plant: 0.1, foot: [-0.06, 0.1], lo: 2.2, hi: 2.56, y: 2.42, py: 1.75, speed: 1 },
  slide: { late: 0.6, up: 0.32, y0: 0.985, w0: 2.2, thC: 1.7, wC: 6, thL: 4.18, wL: 3.2, yl: 0.8, yb: 0.6, twJ: -1.05, twC: 0, twL: 0, dn: 1, dl: 0, leg: 0.1, side: -0.1, ext: 0.865, run: 1.3, away: 0.3, step: 0.3, plant: 0.14, foot: [0.16, 0.06], lo: 2.2, hi: 2.56, y: 2.42, py: 1.75, speed: 1 },
  fall: { late: 0.5, up: 0.29, y0: 0.985, w0: 2.4, thC: 1.08, wC: 1.7, thL: 0.82, wL: 0, yl: 0.8, twJ: 0.5, twC: 0.75, twL: 0, dn: 0.22, dl: 0.975, leg: 0.12, side: 0.42, step: 0.26, plant: 0.1, foot: [0, 0.04], ext: 0.865, run: -0.35, away: 0.1, lo: 2.06, hi: 2.36, y: 2.24, py: 1.62, speed: 0.95 },
  scis: { late: 0.42, up: 0.27, y0: 0.97, w0: 2.6, thC: 1.3, wC: 1.6, thL: 0.28, wL: -2.5, yl: 0.87, twJ: 0.35, twC: -0.3, twL: 0.1, dn: 0.8, dl: 0.6, leg: 0.14, side: 0.2, ext: 0.865, run: -0.55, lo: 1.74, hi: 2.2, y: 2.02, py: 1.52, speed: 0.86 },
};

const YQ0 = quatOf(UP, dirOf(0)), YQS = (() => { const q = quatOf(UP, dirOf(1)), [, a, , b] = YQ0, c = Math.cos(0.5), s = Math.sin(0.5); return Math.abs((a * c + b * s) * q[1] + (b * c - a * s) * q[3]) > 0.999 ? 1 : -1; })();
function yawQ(y) { const c = Math.cos(y / 2), s = Math.sin(y / 2) * YQS; return [0, YQ0[1] * c + YQ0[3] * s, 0, YQ0[3] * c - YQ0[1] * s]; } // まっすぐ立って y を向く姿勢。向きが続く限り符号も続く
function turnMix(A, y, q, w) { if (!A.qs) A.qs = qdot(yawQ(A.yaw0 + A.dYaw), keyAt(A.ori, A.G ? A.ori[0][0] : 0)) < 0 ? -1 : 1; return frameOf(yawQ(y).map((e, i) => e * A.qs * (1 - w) + q[i] * w)); } // 立った姿勢から技の形へ。回る向きは最初に決め、途中で逆回りに切り替えない
// 地上の動き：お手本の動画から読み取った形。座標は [蹴り足の側, 上, 体の正面]、時刻は当たる瞬間からの秒
// pre/post = 形に入る/抜ける時刻、mix = 入りのなめらかさ、h = 当たる瞬間の腰の高さの範囲、pl = 軸足の位置、sy = 軸足の向き、O = 体の向き、K = 足首（腰から）、T = つま先の向き、Q = ひざの向き、E = 蹴り足側のひじ（腕）の向き、Y = 腰の高さ、P = 腰の横移動、S = 腰から上だけの前傾、tap = 振り上げる前に後ろへ一度つま先を着く所（at = つま先の位置、ph = かかとの上がり）、A/B = 軸足側/蹴り足側の手（肩から）
const FWD = V(0, 0, 1), GF = {
  // サーブ：横を向いて構え、軸足のかかとを上げて頭より高い所で当て、打った後も膝を伸ばしたまま前へ大きく回し、前に踏み出して着く
  serve: { pre: 1.1, post: 0.98, mix: 0.3, h: [0.84, 1.03], pl: [-0.02, -0.28], trail: { t: 0.15, L: [[0.15, [-0.02, -0.68, -0.56]], [0.3, [0.03, -0.42, -0.76]], [0.4, [0.06, -0.24, -0.82]], [0.5, [0.05, -0.2, -0.8]], [0.58, [0, -0.32, -0.7]], [0.66, [-0.06, -0.48, -0.45]], [0.84, [-0.14, -0.7, 0.1]]] }, hd: { t: [0.27, 0.37, 0.49, 0.62], at: [-0.14, 1.33] }, lift: { t: [0.6, 0.84], to: [-0.17, 1.42] }, down: 0.37, st: [-0.165, -0.085, 0.28, 0.36],
    sy: [[-1.1, [1.2]], [-0.25, [1.1]], [-0.05, [0.9]], [0.05, [0.7]], [0.18, [0.25]], [0.32, [0]], [0.55, [-0.1]], [0.98, [0]]],
    O: [[-1.1, UP, V(0.97, 0, 0.2)], [-0.85, UP, V(0.98, 0, -0.1)], [-0.7, V(0, 1, 0.02), V(0.92, 0, -0.38)], [-0.57, V(0.02, 1, 0.03), V(0.85, 0, -0.53)], [-0.42, V(0.04, 0.99, 0.03), V(0.77, 0, -0.64)], [-0.33, V(0.03, 0.99, 0.08), V(0.77, 0, -0.64)], [-0.27, V(0, 0.975, 0.18), V(0.84, 0, -0.52)], [-0.2, V(-0.06, 0.94, 0.29), V(0.95, 0.06, -0.2)], [-0.14, V(-0.16, 0.92, 0.34), V(0.94, 0.15, 0.08)], [-0.07, V(-0.24, 0.88, 0.4), V(0.85, 0.2, 0.32)], [0, V(-0.28, 0.85, 0.43), V(0.76, 0.2, 0.42)], [0.07, V(-0.36, 0.76, 0.54), V(0.68, -0.05, 0.56)], [0.14, V(-0.4, 0.64, 0.66), V(0.54, -0.33, 0.62)], [0.21, V(-0.36, 0.54, 0.76), V(0.36, -0.6, 0.56)], [0.3, V(-0.26, 0.45, 0.85), V(0.16, -0.8, 0.48)], [0.4, V(-0.16, 0.42, 0.89), V(0.02, -0.88, 0.44)], [0.52, V(-0.08, 0.48, 0.87), V(-0.05, -0.85, 0.48)], [0.64, V(-0.03, 0.7, 0.71), V(-0.05, -0.68, 0.7)], [0.76, V(0, 0.9, 0.42), V(0, -0.42, 0.9)], [0.87, V(0, 0.985, 0.16), V(0, -0.16, 0.985)], [0.98, UP, FWD]],
    K: [[-1.1, [0, -0.8, -0.22]], [-0.92, [-0.14, -0.77, -0.34]], [-0.84, [-0.21, -0.75, -0.33]], [-0.77, [-0.28, -0.72, -0.2]], [-0.7, [-0.33, -0.72, -0.04]], [-0.63, [-0.36, -0.7, 0.13]], [-0.57, [-0.36, -0.65, 0.25]], [-0.5, [-0.37, -0.6, 0.34]], [-0.44, [-0.38, -0.575, 0.37]], [-0.36, [-0.39, -0.61, 0.36]], [-0.28, [-0.42, -0.59, 0.31]], [-0.25, [-0.41, -0.58, 0.17]], [-0.226, [-0.38, -0.62, -0.05]], [-0.2, [-0.34, -0.57, -0.3]], [-0.178, [-0.31, -0.47, -0.56]], [-0.157, [-0.27, -0.32, -0.76]], [-0.135, [-0.2, -0.12, -0.88]], [-0.1, [-0.05, 0.26, -0.87]], [-0.065, [0.09, 0.61, -0.65]], [-0.034, [0.16, 0.79, -0.34]], [0, [0.2, 0.85, 0.02]], [0.025, [0.22, 0.84, 0.24]], [0.05, [0.25, 0.74, 0.46]], [0.08, [0.28, 0.58, 0.63]], [0.115, [0.29, 0.38, 0.75]], [0.15, [0.27, 0.2, 0.81]], [0.185, [0.23, 0, 0.83]], [0.22, [0.19, -0.2, 0.8]], [0.255, [0.15, -0.38, 0.72]], [0.29, [0.11, -0.52, 0.62]], [0.33, [0.08, -0.61, 0.5]], [0.37, [0.06, -0.63, 0.4]], [0.5, [0.06, -0.63, 0.2]]],
    T: [[-1.1, [0.95, 0, 0.3]], [-0.9, [0.8, -0.5, -0.1]], [-0.8, [0.6, -0.65, -0.4]], [-0.7, [0.35, -0.5, -0.8]], [-0.6, [0.12, -0.75, -0.65]], [-0.5, [0.05, -0.8, -0.6]], [-0.42, [0.08, -0.45, -0.88]], [-0.3, [0.08, -0.5, -0.86]], [-0.25, [0.1, -0.97, -0.1]], [-0.215, [0.05, -1, -0.1]], [-0.19, [0, -0.8, -0.55]], [-0.165, [0, -0.45, -0.9]], [-0.135, [0, 0.1, -1]], [-0.1, [0.05, 0.75, -0.65]], [-0.065, [0.12, 0.92, -0.35]], [-0.03, [0.22, 0.97, -0.1]], [0, [0.3, 0.95, 0.1]], [0.07, [0.32, 0.92, 0]], [0.15, [0.25, 0.93, 0.25]], [0.22, [0.18, 0.75, 0.6]], [0.29, [0.1, 0.5, 0.85]], [0.37, [0.02, 0.1, 1]], [0.55, [0, 0, 1]]],
    Q: [[-1.1, [0.95, 0.1, 0.2]], [-0.8, [0.93, 0, -0.3]], [-0.6, [0.65, -0.1, -0.75]], [-0.42, [0.4, -0.3, -0.85]], [-0.25, [0.3, -0.2, -0.93]], [-0.2, [0.15, 0.1, -1]], [-0.16, [0.12, 0.55, -0.83]], [-0.13, [0.12, 0.88, -0.45]], [-0.1, [0.1, 0.98, 0.15]], [-0.065, [0, 0.7, 0.72]], [-0.03, [-0.15, 0.25, 0.97]], [0.012, [-0.25, 0, 1]], [0.05, [-0.8, 0.1, 0.55]], [0.09, [-0.95, 0.45, 0]], [0.14, [-0.6, 0.85, -0.1]], [0.2, [-0.15, 0.95, 0.2]], [0.27, [0.1, 0.7, 0.6]], [0.37, [0.1, 0.2, 1]], [0.55, [0.1, 0.1, 1]]],
    tap: { t: [-0.42, -0.262], at: [-0.6, 0.22], dir: [0.08, 0, -1], ph: [[-0.42, [0.5]], [-0.37, [0.24]], [-0.32, [0.2]], [-0.29, [0.5]], [-0.262, [1.15]]] },
    S: [[-1.1, [0, 0, 0]], [-0.7, [0.03, 0, 0.02]], [-0.42, [0.05, 0, 0]], [-0.33, [0.06, 0, 0.03]], [-0.27, [0.1, 0, 0.14]], [-0.2, [0.17, 0, 0.42]], [-0.14, [0.2, 0, 0.66]], [-0.07, [0.1, 0, 0.98]], [0, [0, 0, 1.27]], [0.06, [-0.05, -0.05, 1.15]], [0.12, [-0.06, -0.12, 0.95]], [0.2, [-0.03, -0.26, 0.72]], [0.3, [0, -0.42, 0.5]], [0.4, [0, -0.58, 0.42]], [0.5, [0, -0.58, 0.4]], [0.6, [0, -0.36, 0.34]], [0.7, [0, -0.08, 0.32]], [0.8, [0, 0, 0.24]], [0.89, [0, 0, 0.09]], [0.98, [0, 0, 0]]],
    hl: [[-0.3, [0]], [-0.1, [0.45]], [0.02, [0.62]], [0.12, [0.8]], [0.2, [1]], [0.3, [1]]],
    Y: [[-1.1, [-0.03]], [-0.85, [-0.05]], [-0.7, [-0.06]], [-0.57, [-0.08]], [-0.47, [-0.165]], [-0.4, [-0.218]], [-0.33, [-0.23]], [-0.27, [-0.195]], [-0.22, [-0.115]], [-0.16, [-0.04]], [-0.09, [-0.005]], [0, [0]], [0.05, [-0.03]], [0.1, [-0.085]], [0.15, [-0.145]], [0.2, [-0.19]], [0.3, [-0.245]], [0.37, [-0.25]], [0.46, [-0.27]], [0.55, [-0.25]], [0.66, [-0.19]], [0.8, [-0.11]], [0.98, [-0.05]]], P: [[-1.1, [0, -0.33]], [-0.85, [-0.03, -0.31]], [-0.7, [-0.07, -0.27]], [-0.57, [-0.12, -0.19]], [-0.47, [-0.178, -0.075]], [-0.4, [-0.205, 0]], [-0.33, [-0.21, 0.03]], [-0.27, [-0.19, 0.015]], [-0.2, [-0.15, -0.045]], [-0.13, [-0.09, -0.08]], [-0.065, [-0.035, -0.07]], [0, [0, 0]], [0.1, [0, 0.17]], [0.2, [0.01, 0.35]], [0.3, [0.02, 0.53]], [0.37, [0.03, 0.66]], [0.45, [0.04, 0.8]], [0.55, [0.04, 0.95]], [0.66, [0.03, 1.07]], [0.8, [0.02, 1.16]], [0.98, [0.02, 1.21]]],
    B: [[-1.1, [0.2, -0.42, 0.1]], [-0.7, [0.26, -0.41, 0.02]], [-0.56, [0.31, -0.3, 0]], [-0.47, [0.34, -0.18, 0]], [-0.41, [0.35, -0.12, 0.02]], [-0.35, [0.34, -0.05, 0.03]], [-0.28, [0.3, 0.03, 0.04]], [-0.24, [0.26, 0.07, 0.03]], [-0.2, [0.2, 0.11, -0.01]], [-0.16, [0.11, 0.165, -0.1]], [-0.12, [0.02, 0.205, -0.205]], [-0.08, [-0.05, 0.21, -0.29]], [-0.04, [-0.09, 0.2, -0.33]], [0, [-0.105, 0.21, -0.335]], [0.04, [-0.12, 0.28, -0.3]], [0.075, [-0.13, 0.35, -0.24]], [0.11, [-0.12, 0.42, -0.14]], [0.145, [-0.09, 0.46, 0]], [0.18, [-0.045, 0.45, 0.17]], [0.215, [0, 0.36, 0.34]], [0.25, [0.03, 0.18, 0.47]], [0.31, [0.06, -0.12, 0.5]], [0.38, [0.12, -0.38, 0.33]], [0.46, [0.17, -0.46, 0.18]], [0.6, [0.2, -0.46, 0.06]], [0.8, [0.18, -0.45, 0.08]], [0.98, [0.16, -0.43, 0.12]]],
    E: [[-0.8, [-0.2, -0.6, -0.8]], [-0.47, [-0.29, -0.58, -0.77]], [-0.35, [0, -0.55, -0.85]], [-0.28, [-0.05, -0.25, -0.97]], [-0.2, [-0.1, -0.1, -1]], [-0.157, [-0.23, -0.39, -0.89]], [-0.12, [-0.44, -0.62, -0.66]], [-0.06, [-0.55, -0.77, -0.35]], [0, [-0.56, -0.78, -0.3]], [0.04, [-0.5, -0.7, -0.5]], [0.075, [-0.35, -0.5, -0.8]], [0.11, [-0.05, -0.25, -1]], [0.145, [0.4, 0, -0.9]], [0.18, [0.75, 0.1, -0.6]], [0.215, [0.92, 0.15, -0.3]], [0.25, [0.97, 0.1, -0.1]], [0.31, [0.99, 0.1, 0.05]], [0.45, [0.9, 0.1, 0.1]]],
    A: [[-1.1, [0.1, -0.42, 0.15]], [-0.7, [0.4, -0.15, 0.2]], [-0.5, [0.33, -0.08, 0.2]], [-0.37, [0.42, -0.06, 0.15]], [-0.25, [0.36, -0.13, 0.2]], [-0.19, [0.43, 0, 0.1]], [-0.125, [0.46, 0.05, 0.1]], [-0.055, [0.4, 0.1, 0.15]], [0, [0.2, 0.1, 0.3]], [0.07, [0.05, -0.08, 0.4]], [0.14, [-0.02, -0.28, 0.4]], [0.22, [-0.03, -0.44, 0.27]], [0.32, [-0.03, -0.52, 0.16]], [0.45, [-0.04, -0.53, 0.03]], [0.55, [-0.06, -0.52, -0.02]], [0.68, [-0.1, -0.5, 0.06]], [0.82, [-0.13, -0.45, 0.14]], [0.98, [-0.12, -0.42, 0.17]]] },
  // トス：後ろに引いた足を前へ振り出して体の前で当て、そのまま胸の高さまで運ぶ
  toss: { pre: 0.36, post: 0.52, mix: 0.12, h: [0.74, 0.92], pl: [-0.09, 0], sy: [[0, [0.1]]],
    O: [[-0.3, V(0, 1, 0.08), FWD], [0, V(-0.06, 1, -0.04), V(0.1, 0, 1)], [0.15, V(-0.1, 1, -0.1), V(0.12, 0, 1)], [0.35, V(-0.03, 1, -0.05), V(0.05, 0, 1)], [0.52, UP, FWD]],
    K: [[-0.3, [0.04, -0.62, -0.38]], [-0.22, [0.06, -0.62, -0.34]], [-0.175, [0.12, -0.65, -0.25]], [-0.125, [0.22, -0.63, 0.05]], [-0.065, [0.2, -0.38, 0.58]], [0, [0.17, -0.1, 0.77]], [0.035, [0.16, 0.06, 0.73]], [0.1, [0.14, 0.25, 0.54]], [0.15, [0.14, 0.3, 0.39]], [0.22, [0.15, 0.27, 0.37]], [0.275, [0.2, 0.08, 0.42]], [0.33, [0.2, -0.14, 0.42]], [0.4, [0.19, -0.4, 0.36]], [0.52, [0.16, -0.74, 0.16]]],
    T: [[-0.3, [0.1, -0.6, 0.8]], [-0.15, [0.2, -0.2, 0.9]], [-0.06, [0.7, 0, 0.6]], [0, [0.75, 0.1, 0.6]], [0.1, [0.55, 0.75, 0.3]], [0.22, [0.4, 0.8, 0.35]], [0.33, [0.5, 0, 0.8]], [0.52, [0.15, -0.15, 1]]],
    Q: [[-0.3, [0.1, 0, 1]], [-0.12, [0.3, 0.3, 0.9]], [0, [0.5, 0.8, 0.3]], [0.15, [0.4, 0.9, 0.2]], [0.35, [0.3, 0.8, 0.5]], [0.52, [0.1, 0.1, 1]]],
    Y: [[-0.3, [0]], [-0.15, [-0.03]], [0, [0]], [0.15, [0.03]], [0.52, [0]]], P: [[0, [0, 0]]],
    B: [[-0.3, [0.12, -0.02, 0.36]], [0, [0.08, -0.1, 0.36]], [0.1, [0.02, -0.28, 0.28]], [0.25, [0.02, -0.28, 0.28]], [0.52, [0.12, -0.42, 0.14]]], A: [[-0.3, [-0.2, -0.42, 0]], [-0.15, [-0.18, -0.35, 0.12]], [0, [-0.02, -0.33, 0.22]], [0.2, [-0.02, -0.33, 0.22]], [0.52, [-0.14, -0.42, 0.12]]] },
  // レシーブ：ひざを外へ開いて、足の内側を上に向けて受ける
  pass: { pre: 0.32, post: 0.4, mix: 0.12, h: [0.66, 0.94], pl: [-0.1, 0], sy: [[0, [0.05]]],
    O: [[-0.3, V(0, 1, 0.22), FWD], [0, V(-0.16, 0.98, 0.06), FWD], [0.1, V(-0.22, 0.96, 0), FWD], [0.25, V(-0.16, 0.98, -0.05), FWD], [0.4, UP, FWD]],
    K: [[-0.32, [0.17, -0.78, 0]], [-0.14, [0.22, -0.64, 0.05]], [-0.1, [0.21, -0.48, 0.15]], [-0.035, [0.27, -0.3, 0.27]], [0, [0.25, -0.22, 0.3]], [0.065, [0.25, -0.15, 0.3]], [0.12, [0.26, -0.2, 0.3]], [0.2, [0.25, -0.36, 0.3]], [0.32, [0.28, -0.58, 0.2]], [0.4, [0.25, -0.74, 0.12]]],
    T: [[-0.3, [0.2, -0.1, 1]], [-0.1, [0.7, -0.3, 0.6]], [0, [0.85, 0, 0.35]], [0.1, [0.85, -0.1, 0.4]], [0.2, [0.6, -0.45, 0.6]], [0.4, [0.2, -0.1, 1]]],
    Q: [[-0.3, [0.15, 0, 1]], [-0.1, [0.6, 0.4, 0.7]], [0, [0.85, 0.2, 0.45]], [0.1, [0.85, 0.28, 0.45]], [0.2, [0.7, 0.3, 0.6]], [0.4, [0.2, 0.1, 0.95]]],
    Y: [[-0.3, [-0.03]], [0, [0]], [0.4, [0]]], P: [[0, [0, 0]]],
    A: [[-0.3, [-0.25, -0.38, 0.12]], [0, [-0.24, -0.4, 0.1]], [0.2, [-0.16, -0.45, 0]], [0.4, [-0.14, -0.42, 0.1]]], B: [[-0.3, [0.24, -0.4, 0.15]], [0, [0.26, -0.46, 0.02]], [0.2, [0.2, -0.48, 0]], [0.4, [0.13, -0.46, 0.1]]] },
  // もも：胸の高さへ来た球。足を横後ろへ引いてからひざを上げ、上体は軸足の側へ逃がす
  thigh: { pre: 0.34, post: 0.42, mix: 0.1, h: [0.82, 0.98], pl: [-0.13, 0], sy: [[0, [0]]],
    O: [[-0.3, V(0, 1, 0.12), FWD], [-0.1, V(-0.2, 0.97, 0), FWD], [0, V(-0.33, 0.94, 0), FWD], [0.14, V(-0.36, 0.93, -0.05), FWD], [0.3, V(-0.18, 0.98, -0.03), FWD], [0.42, UP, FWD]],
    K: [[-0.34, [0.15, -0.8, 0]], [-0.19, [0.28, -0.66, -0.26]], [-0.14, [0.38, -0.6, -0.3]], [-0.095, [0.4, -0.46, -0.18]], [-0.025, [0.33, -0.35, 0.18]], [0, [0.29, -0.31, 0.25]], [0.085, [0.36, -0.2, 0.28]], [0.135, [0.4, -0.22, 0.27]], [0.2, [0.35, -0.33, 0.27]], [0.255, [0.32, -0.42, 0.23]], [0.32, [0.22, -0.56, 0.12]], [0.42, [0.16, -0.76, 0.04]]],
    T: [[-0.3, [0.15, -0.1, 1]], [-0.12, [0.3, -0.7, 0.6]], [0, [0.4, -0.35, 0.85]], [0.2, [0.45, -0.3, 0.85]], [0.42, [0.15, -0.1, 1]]],
    Q: [[-0.3, [0.15, 0, 1]], [-0.1, [0.5, 0.1, 0.85]], [0, [0.42, 0.2, 0.9]], [0.085, [0.55, 0.3, 0.75]], [0.25, [0.4, 0.2, 0.9]], [0.42, [0.15, 0.1, 1]]],
    Y: [[-0.3, [-0.04]], [-0.15, [-0.03]], [0, [0]], [0.42, [-0.02]]], P: [[0, [0, 0]]],
    A: [[-0.3, [-0.25, -0.38, 0.15]], [-0.1, [-0.42, -0.2, 0.1]], [0, [-0.46, -0.16, 0.05]], [0.2, [-0.4, -0.28, 0.05]], [0.42, [-0.14, -0.42, 0.1]]], B: [[-0.3, [-0.05, -0.36, 0.22]], [0, [-0.12, -0.4, 0.2]], [0.2, [-0.1, -0.4, 0.2]], [0.42, [0.12, -0.42, 0.1]]] },
};

// フェイントサーブ：振り上げはふつうのサーブと同じ。当たる前に足を緩め、足裏でそっと押し出して、ゆっくり下ろす
{ const S = GF.serve, w = K => K.map(([t, ...v]) => [t > 0 ? t * 1.75 : t, ...v]), F = { O: [[0.07, V(-0.42, 0.78, 0.44), V(0.55, 0.15, 0.72)], [0.14, V(-0.56, 0.68, 0.42), V(0.25, 0, 0.93)], [0.21, V(-0.66, 0.6, 0.4), V(0.04, -0.15, 0.95)], [0.29, V(-0.66, 0.6, 0.42), V(-0.12, -0.32, 0.92)], [0.38, V(-0.56, 0.68, 0.46), V(-0.22, -0.4, 0.88)], [0.52, V(-0.4, 0.8, 0.44), V(-0.24, -0.36, 0.9)], [0.72, V(-0.2, 0.93, 0.28), V(-0.12, -0.22, 0.95)], [0.98, UP, FWD]], S: [[0.06, [-0.06, 0, 1.24]], [0.15, [-0.1, 0, 0.9]], [0.25, [-0.06, 0, 0.66]], [0.4, [-0.02, 0, 0.5]], [0.7, [0, 0, 0.18]], [0.98, [0, 0, 0]]], Y: [[0.1, [-0.015]], [0.2, [-0.07]], [0.3, [-0.17]], [0.37, [-0.225]], [0.45, [-0.262]], [0.54, [-0.255]], [0.72, [-0.11]], [0.98, [-0.04]]], A: [[0.07, [0.05, -0.05, 0.36]], [0.14, [-0.04, -0.28, 0.32]], [0.22, [-0.08, -0.43, 0.12]], [0.3, [-0.1, -0.44, -0.08]], [0.4, [-0.12, -0.42, -0.18]], [0.6, [-0.14, -0.43, 0]], [0.98, [-0.12, -0.42, 0.15]]], B: [[0.06, [-0.1, 0.24, -0.32]], [0.12, [-0.03, 0.28, -0.29]], [0.2, [0.12, 0.3, -0.22]], [0.29, [0.26, 0.2, -0.11]], [0.39, [0.33, 0, 0.01]], [0.52, [0.3, -0.22, 0.1]], [0.7, [0.22, -0.36, 0.13]], [0.98, [0.15, -0.42, 0.15]]], E: [[0.06, [-0.45, -0.8, -0.35]], [0.13, [-0.1, -0.9, -0.4]], [0.2, [0.25, -0.9, -0.35]], [0.32, [0.4, -0.8, -0.4]]], hl: [[0.02, [0.62]], [0.2, [0.45]], [0.36, [0.55]], [0.55, [0.5]], [0.8, [0]]], P: [[0.1, [0, 0.09]], [0.2, [0, 0.18]], [0.3, [0, 0.28]], [0.37, [0, 0.335]], [0.45, [0.01, 0.41]], [0.58, [0.01, 0.57]], [0.72, [0.01, 0.67]], [0.86, [0.01, 0.71]]] }, z = c => [...S[c].filter(e => e[0] <= 0), ...w(F[c])]; GF.dink = { ...S, h: [0.82, 1.03], post: 1.5, down: 0.65, trail: null, hd: null, pl: [-0.02, -0.2], lift: { t: [0.69, 1.04], to: [-0.15, 0.92] }, sy: w(S.sy), O: z('O'), T: w(S.T), Q: w(S.Q), S: z('S'), hl: z('hl'), Y: z('Y'), P: z('P'), A: z('A'), B: z('B'), E: z('E'),
  K: [...S.K.filter(e => e[0] < -0.12), [-0.1, [-0.05, 0.26, -0.86]], [-0.065, [0.08, 0.61, -0.63]], [-0.034, [0.14, 0.8, -0.27]], [0, [0.17, 0.86, 0.1]], [0.06, [0.17, 0.87, 0.19]], [0.14, [0.19, 0.8, 0.33]], [0.24, [0.2, 0.62, 0.52]], [0.34, [0.19, 0.35, 0.67]], [0.44, [0.16, 0, 0.71]], [0.53, [0.12, -0.36, 0.64]], [0.6, [0.08, -0.65, 0.53]], [0.65, [0.06, -0.77, 0.46]], [0.88, [0.06, -0.77, 0.4]]] }; }

// ================= 選手 =================
const dg = 180 / Math.PI, LEG = { out0: 16 / 57.3, out1: 8 / 57.3 /* 立っているとき・走っているときに、つま先を外へ開く角度 */, mid: 6, in: -18, out: 24, free: 55, bent: 20, hipO: 75, hipI: -35, point: 55, flex: 32, inv: 28, eve: 20 }; // 描く脚のひねりの範囲（度）
const easeTo = (e, lo, hi) => { const a = Math.abs(e), L = e < 0 ? -lo : hi, z = 0.6 * L; return Math.sign(e) * (a <= z ? a : z + (L - z) * (1 - Math.exp((z - a) / (L - z)))); }; // lo〜hi にやわらかく収める
const AB0 = { atk: 1, srv: 1, spd: 1, rec: 0, blk: 0 }; // 選手の能力：atk 打つ速さ・srv サーブの速さ・spd 足の速さ（倍）、rec 受けるうまさ・blk ブロック（-1〜1）。これが基本の選手
class Player {
  constructor(m, side, role) {
    this.ab = AB0; this.m = m; this.side = side; this.role = role; this.job = role ? (side < 0) === (role === 2) ? 'A' : 'T' : 'S'; /* ネットに向かって右がアタッカー（A）、真ん中がサーバー（S）、左がトサー（T） */ this.dom = 1; this.p = V(side * [4.25, 2, 2][role], 0, [0, -1.7, 1.7][role]); this.v = V(); this.vd = V(); this.yaw = side < 0 ? 0 : Math.PI; this.yawR = 0; this.yawT = this.yaw;
    this.pelY = 0.9; this.pelV = 0; this.lean = V(); this.acc = V(); this.twist = 0; this.th = 0; this.ax = V(0, 0, 1); this.look = V(0, 0, 0); this.act = null; this.ready = 1; this.spread = 0.3; this.tz = null; this.goal = null; this.cheer = 0;
    const f = dirOf(this.yaw), r = rightOf(f);
    this.feet = [0, 1].map(i => { const pos = add(add(this.p, r, (i ? 1 : -1) * 0.14), UP, ANK); return { i, sg: i ? 1 : -1, st: 'stance', age: 9, pos, plant: { ...pos }, prev: { ...pos }, vel: V(), a: { ...f }, u: { ...UP }, s: 0, s0: 0, from: pos, ay: this.yaw, top: 0 }; });
    this.cur = new Float32Array(FRAME); this.old = new Float32Array(FRAME); this.ring = new Float32Array(FRAME * RING); this.heaP = V(this.p.x, 1.6, this.p.z); this.pose(); this.old.set(this.cur);
  }
  get k() { return this.m.k; }
  sty(t) { const X = STYLE[this.ab.form]; return X && X[t]; } // その選手だけの形（なければ、みんなと同じ形）
  spk(t) { const X = this.sty(t); return X ? X.S : SPK[t]; }
  frm(t) { return this.sty(t) || FORM[t]; }
  get airborne() { const A = this.act; return !!(A && A.kj && this.k > A.kj && this.k <= A.kl); }
  // --- 打つ動作の開始。n ステップ後に B の位置のボールへ触れる ---
  begin(type, n, B, foot, yawC, launch, meta) {
    const sg = foot ? 1 : -1, f = dirOf(yawC), r = rightOf(f), out = mul(r, sg), kc = this.k + n;
    const A = this.act = { type, foot, sg, k0: this.k - 1, kc, B: { ...B }, yaw0: this.yaw, yr0: this.yawR, dYaw: wrap(yawC - this.yaw), f, r, out, p0: { ...this.p }, v0: { ...this.v }, launch, meta, done: false, feint: !!meta && (!!SPK[type] && meta.kind === 'feint' || !!meta.dink) };
    A.G = GF[type === 'inside' ? (meta && meta.kind === 'toss' ? 'toss' : 'pass') : A.feint && type === 'serve' ? 'dink' : type]; if (A.G) A.wf = [out, UP, f]; A.vout = launch(B); A.spec = this.spec(type, A, B, A.vout); const g = this.geom(type, A, B, A.spec);
    A.rootC = g.root; A.plant = g.plant; A.py = g.py;
    const W = A.G ? [A.G.pre, 0.12, A.G.post] : { head: [0.3, 0.1, 0.14], roll: [0.34, 0.05, 0.1], slide: [0.34, 0.06, 0.1], scis: [0.27, 0.12, 0.1], fall: [0.33, 0.1, 0.1] }[type], S = t => Math.round(t * HZ);
    A.kw = kc - Math.min(n, S(W[0])); A.kb = kc - Math.min(S(W[1]), Math.round(n * 0.5)); A.ke = kc + S(W[2]); A.kp = kc - Math.max(S(0.07), Math.round((kc - A.kw) * 0.4)); A.rk = kc; A.vh = V();
    if (A.G) this.groundKeys(A);
    if (type === 'head') { const rise = A.spec.head.y - 1.585; if (rise > 0.05) { const vy = Math.sqrt(2 * G * rise); this.jump(A, Math.min(n - 24, S(vy / G)), 0.955, A.py + rise); A.keys = [HEADK, HEADK]; } }
    const K = this.spk(type); if (K) { A.X = this.sty(type);
      const left = this.offSide(sg), yJ = yawC + (K.twJ - K.twC) * sg, turn = K.face ? { ...K, twL: K.face.reduce((o, b) => { const y = yawOf(add(mul(left, -Math.sin(b * RAD)), V(this.side, 0, 0), Math.cos(b * RAD))); return [y, o[1] + wrap(y - o[0]) * sg]; }, [yawC, K.twC])[1] } : type === 'fall' ? { ...K, twL: K.twC + (wrap(yawOf(add(mul(left, -0.906), V(this.side, 0, 0), -0.423)) - yawC) + wrap(yawOf(add(mul(left, -0.469), V(this.side, 0, 0), -0.883)) - yawOf(add(mul(left, -0.906), V(this.side, 0, 0), -0.423)))) * sg } : K; A.K = turn; /* 倒れ込みは、体をネットのほうへねじりながら蹴り足と反対側へ倒れ、最後は蹴り足の側・ネット寄りを向いて立つ */ A.vh = add(mul(left, meta && meta.run !== undefined ? meta.run : K.run), V(this.side, 0, 0), K.away || 0); A.dYaw = wrap(yJ - this.yaw); A.outJ = mul(rightOf(dirOf(yJ)), sg); this.jump(A, S(K.up), K.y0, A.py, K.yl); const M = this.frm(type); A.keys = M ? [M.L, M.K] : [SCISL, SCISK]; A.grd = type !== 'scis'; if (!foot) A.keys.reverse(); if (M) { A.wf = this.wayFrame(sg); A.arms = foot ? [M.A, M.B] : [M.B, M.A]; }
      if (A.grd) { // 着地点は放物線から先に決まる。手足をそこへ合わせる
        const yL = yawC + (A.K.twL - K.twC) * sg, fL = A.fL = dirOf(yL), rL = rightOf(fL), PL = A.PL = add(A.rootC, A.vh, (A.kl - A.kc) * DT), oS = mul(rightOf(dirOf(yL + 1.1 * sg)), sg); A.vl = A.vy - G * (A.kl - A.kj) * DT;
        if (type === 'fall') { const Q = add(PL, A.vh, 0.05), at = (l, y, a) => add(Q, inWay(A.wf, V(l, y, a))), o = mul(rL, sg); A.fg = norm(inWay(A.wf, V(-0.88, 0, -0.47))); const Z = M.Z || FALLZ; A.at = at; A.leadG = at(...Z.lead); A.kickG = at(...Z.kick); A.hands = [-1, 1].map(s => s === sg ? at(...Z.h1) : at(...Z.h0)); A.PS = at(...Z.ps); A.kick2 = add(A.PS, o, 0.13); A.lead2 = add(A.PS, o, -0.13); A.ke = A.kl + S(1); this.slideKeys(A, yL); }
        else if (type === 'roll') { A.kickG = add(add(PL, fL, -0.3), rL, sg * 0.1); A.hands = [-1, 1].map(s => add(add(add(PL, fL, 0.55), rL, s * 0.2), UP, 0.028)); A.PS = add(PL, fL, 0.36); A.kick2 = add(A.PS, oS, 0.13); A.lead2 = add(A.PS, oS, -0.13); A.leadG = add(add(PL, fL, -0.42), rL, -sg * 0.06); A.ke = A.kl + S(0.8); this.slideKeys(A, yL); }
        else { A.kickG = add(add(PL, fL, -0.05), rL, sg * 0.12); A.hands = [-1, 1].map(s => add(add(add(PL, fL, 0.52), rL, s * 0.25 + sg * 0.08), UP, 0.028)); A.PS = add(A.kickG, oS, -0.13); A.leadG = add(A.PS, oS, -0.13); A.ke = A.kl + S(0.62); this.slideKeys(A, yL); }
      }
    }
    return A;
  }
  groundKeys(A) { // 地上の動き：お手本の形を、このコートの向きと時刻へ移す
    const G = A.G, W = v => inWay(A.wf, v); A.ori = G.O.map(([t, u, f]) => { const a = norm(W(u)); return [t, quatOf(a, perp(W(f), a))]; }); for (let i = 1; i < A.ori.length; i++) if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e);
    A.dYaw = wrap(yawOf(flat(W(G.O[0][2]))) - this.yaw); A.arms = A.foot ? [G.A, G.B] : [G.B, G.A]; const q = G.P[0][1], T = (A.kc - A.k0) * DT, d = sub(this.p, add(add(A.rootC, A.out, q[0]), A.f, q[1])); A.off = { d: flat(d), v: flat(this.v), T, u: mul(flat(d), -0.22 / T) }; A.w1 = Math.max(12, Math.min(Math.round(G.mix * HZ), Math.round((A.kc - A.kw) * 0.75))); A.kp = A.kw + Math.round(Math.min(Math.max(0.13, hlen(sub(A.plant, this.feet[1 - A.foot].pos)) / 7) * HZ, (A.kc - A.kw) * 0.62));
  }
  gkey(K, k) { return inWay(this.act.wf, V(...keyAt(K, (k - this.act.kc) * DT))); }
  groundMove(A, k) { // 腰の位置と体の向き
    const G = A.G, t = (k - A.kc) * DT, o = A.off, q = keyAt(G.P, t), T = o.T, s = clamp((k - A.k0) * DT / T, 0, 1), d = t <= 0 ? herm(o.d, o.v, V(), o.u, T, s) : mul(o.u, 0.06 * (1 - Math.exp(-t / 0.06))), n = add(add(add(A.rootC, A.out, q[0]), A.f, q[1]), flat(d));
    this.v = mul(sub(n, this.p), HZ); this.p = n; const yb = A.yaw0 + herm1(0, A.yr0, A.dYaw, 0, T, s); let y = yb;
    if (k >= A.kw) {
      const w = smooth((k - A.kw) / A.w1), qk = keyAt(A.ori, t); let F = frameOf(qk); if (w < 1) F = turnMix(A, yb, qk, w); this.fr = F; y = this.yaw + wrap(yawOf(flat(F.f)) - this.yaw);
      if (A.pj === undefined) A.pj = this.pelY; const yk = A.py + keyAt(G.Y, t)[0], S = this.feet[1 - A.foot]; let h = lerp(A.pj, yk, smooth((k - A.kw) / A.w1)); if (S.hold && S.plant && t > 0) { const h0 = h; h = Math.min(h, capAt(add(this.p, F.r, S.sg * HIPW), S.plant) - F.r.y * S.sg * HIPW + 0.1); if (G.lift && t < G.lift.t[0]) A.cp = h - h0; } else if (A.cp && t > 0) h += A.cp * (1 - smooth((t - (G.trail ? G.trail.t : G.lift.t[0])) / 0.25)); /* 軸足が床を離れても、腰を急に上げない */ this.pelV = (h - this.pelY) * HZ; this.pelY = h;
    }
    this.yawR = (y - this.yaw) * HZ; this.yaw = y;
  }
  groundFoot(F, A, Q, k, kick) {
    const G = A.G, t = (k - A.kc) * DT, S = A.spec, B = this.fr, c0 = V(this.p.x, this.pelY, this.p.z), w = smooth((k - A.kw) / A.w1);
    if (!kick) { // 軸足：置いたら、つま先を中心に回る
      const R = G.trail; if (R && t >= R.t && t < G.lift.t[1]) { // 前へ倒れる体に引かれて、軸足は床を離れて後ろへ流れる
        const q = G.lift, L = A.lf ||= { p: { ...F.pos }, a: F.a, u: F.u }, w1 = smooth((t - R.t) / 0.14), z = smooth((t - q.t[0]) / (q.t[1] - q.t[0])), hp = add(c0, B.r, F.sg * HIPW), to = add(add(add(A.rootC, A.out, q.to[0]), A.f, q.to[1]), UP, ANK), d = dirOf(yawOf(A.f) - 0.12 * A.sg);
        let p = mix(L.p, add(c0, this.gkey(R.L, k)), w1); p = mix(p, to, z); p.y = Math.max(p.y, ANK + 0.04 * (1 - z)); const up = norm(sub(hp, p)), bk = norm(add(mul(up, -0.75), UP, -0.35)); // つま先は後ろへ流す
        F.hold = false; F.tc = null; F.pos = p; F.a = norm(mix(mix(L.a, bk, w1), d, z)); F.u = perp(mix(mix(L.u, add(up, B.f, 0.4), w1), UP, z), F.a); F.heel = 0; F.pole = mix(add(B.f, UP, 0.1), A.f, z); return; }
      if (G.lift && t >= G.lift.t[0]) { // 前へ流れた体を追って、軸足も一歩前へ出す
        const q = G.lift, e = clamp((t - q.t[0]) / (q.t[1] - q.t[0]), 0, 1), z = smooth(e), L = A.lf ||= { p: { ...F.pos }, a: F.a, u: F.u }, to = add(add(add(A.rootC, A.out, q.to[0]), A.f, q.to[1]), UP, ANK), d = dirOf(yawOf(A.f) - 0.12 * A.sg);
        if (e < 1) { F.hold = false; F.pos = mix(L.p, to, z); F.pos.y += 0.09 * Math.sin(Math.PI * e); F.a = norm(mix(L.a, d, z)); F.u = perp(mix(L.u, UP, z), F.a); F.tc = null; } else if (!F.hold) { F.pos = to; F.a = d; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; }
        F.heel = 0; F.pole = add(B.f, UP, 0.1); return; }
      const y = yawOf(A.f) + keyAt(G.sy, t)[0] * A.sg, a = dirOf(y);
      if (!F.hold) { const s = clamp((k - A.kw) / (A.kp - A.kw), 0, 1), e = smooth(s); F.pos = mix(Q.p, A.plant, e); F.pos.y = ANK + (Q.p.y - ANK) * (1 - e) + Math.min(0.12, 0.02 + hlen(sub(A.plant, Q.p)) * 0.13) * Math.sin(Math.PI * s); F.a = norm(mix(Q.a, a, e)); F.u = perp(mix(Q.u, UP, e), F.a); if (s >= 1) { F.pos = { ...A.plant }; F.a = a; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; } }
      if (F.hold) { if (!F.tc) F.tc = add(F.plant, dirOf(F.ay), 0.09); F.ay = F.ay + clamp(wrap(y - F.ay), -9 * DT, 9 * DT); F.plant = add(F.tc, dirOf(F.ay), -0.09); F.pos = { ...F.plant }; F.a = dirOf(F.ay); F.u = { ...UP }; }
      F.heel = G.hl ? keyAt(G.hl, t)[0] : 0; F.pole = add(add(mul(dirOf(F.hold ? F.ay : y), 0.8), B.f, 0.4), UP, 0.1); return;
    }
    if (G.down && t >= G.down) { if (!F.hold) { F.pos.y = ANK; F.a = norm(flat(F.a)); F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; } F.pole = G.trail ? add(A.f, A.out, 0.12) : add(B.f, UP, 0.1); return; } // 振り抜いた足が床に着いたら、その場に残す
    const e = sub(S.ank, add(add(A.rootC, UP, A.py), this.gkey(G.K, A.kc))), b = t <= 0 ? smooth(1 + t / 0.17) : 1 - smooth(t / 0.2); let pos = add(add(c0, this.gkey(G.K, k)), e, b);
    if (w < 1) { const l = hlen(sub(pos, Q.p)); pos = mix(add(Q.p, Q.v, Math.min(0.04, (k - A.kw) * DT * 0.6)), pos, w); pos.y += Math.min(0.06, l * 0.2) * Math.sin(Math.PI * w); } if (G.down) { const q = smooth((t - G.down + 0.12) / 0.12); pos.y = lerp(pos.y, ANK, q); } let tp = 0, ta = null, tu = null; if (G.tap) { const q = G.tap; tp = smooth((t - q.t[0] + 0.07) / 0.07) * (1 - smooth((t - q.t[1]) / 0.05)); if (tp > 0) { const e = keyAt(q.ph, clamp(t, q.t[0], q.t[1]))[0], h = norm(inWay(A.wf, V(...q.dir))); ta = add(mul(h, Math.cos(e)), UP, -Math.sin(e)); tu = perp(UP, ta); pos = mix(pos, add(add(add(add(add(A.rootC, A.out, q.at[0]), A.f, q.at[1]), UP, 0.015), ta, -0.17), tu, 0.075), tp); } } /* つま先を床の1点に着けたまま、かかとだけ上げ下げする */ pos.y = Math.max(ANK, pos.y); F.ex = 0; if (G.st) { const h = add(c0, B.r, F.sg * HIPW), d = sub(pos, h), l = len(d), q = smooth((t - G.st[0]) / (G.st[1] - G.st[0])) * (1 - smooth((t - G.st[2]) / (G.st[3] - G.st[2]))); if (q > 0) { F.ex = lerp(REACH + 0.006, FULL, q); pos = add(h, d, lerp(l, lerp(FULL, A.fl, b), q) / l); } } /* 当たる少し前から振り抜くまで、ひざを伸ばしきる */ F.pos = pos; F.hold = false;
    const sh = this.shinDir(F); let a = norm(this.gkey(G.T, k)), u = perp(add(sh, UP, 0.15), a); const z = S.a ? (t <= 0 ? smooth(1 + t / 0.1) : 1 - smooth(t / 0.1)) : 0; if (z > 0) { a = norm(mix(a, S.a, z)); u = perp(mix(u, S.u, z), a); } if (G.down) { const q = smooth((t - G.down + 0.1) / 0.1); a = norm(mix(a, norm(flat(a)), q)); u = perp(mix(u, UP, q), a); }
    a = norm(mix(Q.a, a, w)); u = perp(mix(Q.u, u, w), a); if (tp > 0) { a = norm(mix(a, ta, tp)); u = perp(mix(u, tu, tp), a); } const bl = Math.abs(k - A.kc) < 8 ? 1 : lerp(0.35, 1, tp); F.a = norm(mix(F.a, a, bl)); F.u = perp(mix(F.u, u, bl), F.a);
    F.pole = this.gkey(G.Q, k); if (G.st) F.hard = 0.5 * smooth((t + 0.3) / 0.1); if (S.d) { const q = t <= 0 ? smooth(1 + t / 0.08) : 1 - smooth(t / 0.1); F.pole = mix(F.pole, S.d, q); F.hard = q; }
  }
  wayFrame(sg) { return [this.offSide(sg), UP, V(this.side, 0, 0)]; } // 走りこみロールの座標：[走る向き, 上, ネットから離れる向き]
  slideKeys(A, yL) { // 体の向きを、動画から写した時刻ごとの形でつなぐ（四元数）
    A.ax = norm(cross(UP, mul(dirOf(yL), -1))); const W = v => inWay(A.wf, v), tu = (A.kc - A.kj) * DT, td = (A.kl - A.kc) * DT, end = (th, t) => { const B = this.frameAt(th, yL, A.ax); return [t, quatOf(B.u, B.f)]; }, K = A.K;
    A.ori = [...this.frm(A.type).O.map(([t, u, f]) => { const a = norm(W(u)); return [t <= 0 ? t : t < 1 ? t * tu : tu + (t - 1) * td, quatOf(a, perp(W(f), a))]; }), ...(A.type === 'fall' ? (A.X ? A.X.E : FALLE).map(([t, u, f]) => { const a = norm(W(u)); return [tu + td + t, quatOf(a, perp(W(f), a))]; }) : [end(K.thL, tu + td), end(K.thL + K.wL * 0.05, tu + td + 0.05)])];
    for (let i = 1; i < A.ori.length; i++) if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e);
  }
  slideFrame(k) { const A = this.act, q = keyAt(A.ori, (k - A.kj) * DT), s = smooth((k - A.kg) / (A.quick ? Math.max(26, Math.abs(A.tw + A.dYaw) * 18, A.kj - A.kg) /* 大きく向きを変えるときほど、時間をかけて回る */ : A.kj - A.kg)); return s >= 1 ? frameOf(q) : turnMix(A, this.yaw, q, s); }
  offSide(sg) { return mul(rightOf(V(this.side, 0, 0)), -sg); } // ネットに背を向けたとき、蹴り足と反対側になる向き
  jump(A, up, y0, yc, yl = 0.86) { // 踏み切りから着地まで：体の重心は放物線でしか動かない
    const t = up * DT; A.kj = A.kc - up; A.y0 = y0; A.vy = (yc - y0) / t + G * t / 2; A.kl = A.kj + Math.round((A.vy + Math.sqrt(A.vy * A.vy + 2 * G * (y0 - yl))) / G * HZ);
    A.rootJ = add(A.rootC, A.vh, -t); A.rk = A.kj; A.kg = Math.max(this.k, A.kj - Math.round((A.K && A.K.step || 0.22) * HZ)); A.kw = A.kg; A.ke = A.kl; A.pj = null;
  }
  // どの面を、ボールのどこへ当てるか
  spec(type, A, B, vout) {
    const { f, out, sg } = A, dv = norm(sub(vout, this.m.velAt(A.kc)));
    if (type === 'thigh') { // 太もも：ひざを上げ、ももの上でボールをはね上げる
      const n0 = norm(V(dv.x, Math.max(1.1, dv.y), dv.z)), dy = clamp((B.y - 1.075) / 0.3, -0.2, 0.5), d = norm(add(add(mul(out, 0.42), f, 0.9), UP, dy)), n = perp(n0, d), hip = add(add(B, n, -(TH + R)), d, -0.68 * THIGH), s = norm(add(add(mul(out, 0.05), f, -0.28), UP, -0.96)); return { n, d, hip, ank: add(add(hip, d, THIGH), s, SHIN), hit: add(B, n, -R) };
    }
    if (type === 'inside' && A.G === GF.toss) { const n = norm(V(dv.x, Math.max(0.75, dv.y), dv.z)); return footSpec(B, n, perp(add(add(mul(out, 0.75), f, 0.6), UP, 0.1), n), 0.05, add(add(mul(f, -0.6), UP, 0.4), out, 0.1)); }
    if (type === 'inside') { const n = norm(V(dv.x, Math.max(0.62, dv.y), dv.z)); return footSpec(B, n, perp(add(mul(f, 0.9), out, 0.35), n), 0.05, add(mul(out, 0.85), UP, 0.45)); }
    if (type === 'head') { let n = norm(V(dv.x, clamp(dv.y, -0.1, 0.85), dv.z)); if (dot(n, f) < 0.25) n = norm(add(n, f, 0.4)); return { n, head: add(B, n, -(R + HR)), hit: add(B, n, -R) }; }
    const d = norm(vout);
    if (type === 'serve' && A.feint) { const n = norm(V(dv.x, clamp(dv.y, 0.35 * hlen(dv), 1.1 * hlen(dv)), dv.z)), a = perp(add(UP, out, 0.18), n), c = add(B, n, -(R + FR)); return { n, a, u: mul(n, -1), ank: add(add(c, a, -0.05), n, -AX), hit: add(B, n, -R) }; } // フェイントサーブ：つま先を上へ向け、足裏で押し出す
    if (type === 'serve') { const n = norm(add(d, UP, 0.12)); return footSpec(B, n, perp(add(mul(out, 0.3), UP, 0.95), n), 0.06, add(add(mul(n, 0.8), out, -0.45), UP, -0.3)); } // 足の甲の内側でとらえる
    let leg = norm(add(add(mul(UP, 0.9), V(-this.side, 0, 0), this.spk(type).leg), norm(flat(d)), 0.08)); if (this.spk(type).side) leg = norm(add(leg, this.offSide(sg), -this.spk(type).side)); // シザースは利き足側の肩の上、ロールは反対の肩の上でボールをとらえる
    if (A.feint) { // フェイント：アタックと同じ振り上げから、つま先をネットへ向けて足首を返し、足裏でボールを押し出す
      const n = norm(V(dv.x, Math.max(0.75, dv.y), dv.z)), a = perp(add(V(-this.side * 0.9, 0, 0), this.offSide(sg), -0.35), n), c = add(B, n, -(R + FR)); return { n, a, u: mul(n, -1), ank: add(add(c, a, -0.05), n, -AX), hit: add(B, n, -R), leg };
    }
    return { ...footSpec(B, d, perp(add(mul(leg, 0.75), out, 0.55), d), 0.07, mul(leg, -1)), leg };
  }
  geom(type, A, B, S) {
    const { f, r, out, sg } = A, side = (o, l) => { const c = add(add(V(B.x, 0, B.z), f, -o), out, -l); return c; };
    if (A.G) { const G = A.G; let pel; if (type === 'thigh') { const o0 = G.O.find(e => e[0] === 0), u = norm(inWay(A.wf, o0[1])), ff = perp(inWay(A.wf, o0[2]), u); pel = add(S.hip, cross(ff, u), -sg * HIPW); } else pel = add(S.ank, inWay(A.wf, V(...keyAt(G.K, 0))), -1);
      const c = flat(pel); if (G.st) { const o0 = G.O.find(e => e[0] === 0), u = norm(inWay(A.wf, o0[1])), hr = mul(cross(perp(inWay(A.wf, o0[2]), u), u), sg * HIPW), d = sub(S.ank, add(c, hr)), z = d.x * d.x + d.z * d.z; pel.y = clamp(d.y - Math.sqrt(FULL * FULL - z), G.h[0], G.h[1]); A.fl = Math.min(FULL, Math.hypot(d.x, d.y - pel.y, d.z)); } /* 腰の高さを、ひざを伸ばした足がちょうど球に届く所に合わせる */ return { root: c, py: clamp(pel.y, G.h[0], G.h[1]), plant: add(add(add(c, out, G.pl[0]), f, G.pl[1]), UP, ANK) }; }
    if (type === 'head') { const c = add(V(S.head.x, 0, S.head.z), f, -0.1); return { root: c, plant: add(add(c, out, -0.12), UP, ANK), py: 0.955 }; }
    // スパイク：頭をネット側（シザースは少し横）へ倒しながら、肩の上のボールへ足を振り上げる
    const K = this.spk(type); A.ax = norm(cross(UP, add(mul(V(-this.side, 0, 0), K.dn), this.offSide(sg), K.dl))); A.thC = K.thC; const M = this.frm(type), wf = M ? this.wayFrame(sg) : null, pr = wf ? norm(cross(inWay(wf, M.C[2]), inWay(wf, M.C[1]))) : spin(r, A.ax, A.thC), hip = add(S.ank, S.leg, -(K.ext || 0.81) + (A.feint ? 0.02 : 0)), pel = add(hip, pr, -sg * HIPW);
    return { root: flat(pel), py: pel.y, plant: V() };
  }
  startBlock(dz, kind = 'back', vin = null, quick = 0) { // quick = おそく押したぶん（秒）。踏み切りの準備を短くして、すばやく跳ぶ
    // back = 背中ブロック（背を向けてまっすぐ跳ぶ） / foot = 足ブロック（横向きで、ネット側の脚をネットに沿って上げ、体全体で壁を作る）
    const net = V(-this.side, 0, 0), back = kind === 'back', S = t => Math.round(t * HZ), kc = this.k + S(0.455 - quick);
    const to = norm(V(-this.side * 4.2, 0, -this.p.z)), n0 = vin && Math.abs(vin.x) > 3 ? norm(add(to, norm(flat(vin)), -1)) : norm(add(net, to)), aim = dirOf(yawOf(net) + clamp(wrap(yawOf(n0) - yawOf(net)), -0.45, 0.45)); // 背中は、跳ね返りが相手コートの中へ向くよう少し内側へ向ける
    const s = Math.sign(dz) || 1, f = back ? mul(aim, -1) : V(0, 0, s), r = rightOf(f), foot = back || dot(r, net) > 0 ? 1 : 0, sg = foot ? 1 : -1;
    const turn = wrap(yawOf(f) - this.yaw), mxT = 1 - 0.75 * quick / BLATE, dYaw = back ? clamp(turn, -1.1 * mxT, 1.1 * mxT) : clamp(turn, -1.5 * mxT, 1.5 * mxT), K = this.m.blk, run = !back && K && K.run && K.p === this ? clamp(s * this.v.z, 0, 4.5) : 0, go = 0.195 + 0.1845 * run, vh0 = back ? V() : V(0, 0, s * (0.6 + 0.26 * run)); let vh = vh0; // 走りこんだときは、その勢いで横へ長く跳ぶ
    let root = V(this.side * (back ? 0.4 : 0.54), 0, clamp(this.p.z + (back ? dz : run ? s * clamp(s * dz - 0.34, go * 0.85, go * 1.2) : clamp(dz - s * 0.34, -0.4 * (1 + 0.5 * this.ab.blk), 0.4 * (1 + 0.5 * this.ab.blk))), -2.7 + (s < 0 ? 0.3 * (0.26 * run) : 0), 2.7 - (s > 0 ? 0.3 * (0.26 * run) : 0)));
    if (quick > 0) { // おそく押したとき：立っている所から、ふだんと同じ速さで寄りながら踏み切り、残りは跳びながら寄る（横を先に合わせる）
      const w = quick / BLATE, up = 0.325 - 0.4 * quick, T = (kc - this.k) * DT, D = flat(sub(root, this.p)), st = 4.4 * (T - up), z = clamp(D.z, -st, st), x = clamp(D.x, -Math.sqrt(Math.max(0, st * st - z * z)), Math.sqrt(Math.max(0, st * st - z * z))); let v = V((D.x - x) / 0.6, 0, (D.z - z) / up); const l = hlen(v); if (l > 2.8) v = mul(v, 2.8 / l);
      vh = mix(vh0, v, w); root = mix(root, add(V(this.p.x + x, 0, this.p.z + z), v, up), w); }
    const A = this.act = { type: 'block', kind, quick, foot, sg, k0: this.k - 1, kc, yaw0: this.yaw, yr0: this.yawR, dYaw, tw: turn - dYaw, f, r, out: mul(r, sg), p0: { ...this.p }, v0: { ...this.v }, vh, rootC: root, done: true, ax: r, thC: back ? 0.08 : 0.5, keys: back ? [BACKL, BACKK] : foot ? [FBLK.L, FBLK.K] : [FBLK.K, FBLK.L] };
    if (!back) { A.wf = [f, UP, net]; A.hi = true; A.jf = [0, -0.02]; A.arms = foot ? [FBLK.A, FBLK.B] : [FBLK.B, FBLK.A]; }
    A.outJ = mul(rightOf(dirOf(this.yaw + dYaw)), sg); this.jump(A, S(0.325 - 0.4 * quick), 0.98, 1.5 + 0.1 * this.ab.blk);
    if (!back) { const tu = (A.kc - A.kj) * DT, td = (A.kl - A.kc) * DT; A.ori = FBLK.O.map(([t, u, g]) => { const a = norm(inWay(A.wf, u)); return [t <= 0 ? t : t < 1 ? t * tu : tu + (t - 1) * td, quatOf(a, perp(inWay(A.wf, g), a))]; }); for (let i = 1; i < A.ori.length; i++) if (qdot(A.ori[i][1], A.ori[i - 1][1]) < 0) A.ori[i][1] = A.ori[i][1].map(e => -e); }
  }
  // --- 体の移動 ---
  move() {
    const A = this.act, v0 = this.v, k = this.k;
    if (A && A.G) this.groundMove(A, k);
    else if (A && k <= A.rk) {
      const T = (A.rk - A.k0) * DT, s = (k - A.k0) / (A.rk - A.k0), to = A.kj ? A.rootJ : A.rootC, n = flat(herm(A.p0, A.v0, to, A.kj ? A.vh : mul(sub(to, A.p0), 0.25 / T), T, s));
      this.v = mul(sub(n, this.p), HZ); this.p = n; const y = A.yaw0 + herm1(0, A.yr0, A.dYaw, 0, T, s); this.yawR = (y - this.yaw) * HZ; this.yaw = y;
    } else if (this.airborne) {
      this.v = { ...A.vh }; this.p = add(this.p, this.v, DT); this.yawR = 0;
      if (A.tw) this.yaw = A.yaw0 + A.dYaw + A.tw * smooth((k - A.kj + 4) / (A.kc - A.kj));
      if (A.K) this.yaw = A.yaw0 + A.dYaw + A.sg * ((A.K.twC - A.K.twJ) * smooth((k - A.kj) / (A.kc - A.kj)) + (A.K.twL - A.K.twC) * smooth((k - A.kc) / (A.kl - A.kc)));
    } else if (A && A.type === 'fall' && k > A.kl) { // 逆の足→両手→蹴り足の順に着き、腕立てのように沈んでから立つ
      const t = (k - A.kl) * DT, g = this.fallAt(t), n = mix(add(A.PL, A.vh, 0.05 * (1 - Math.exp(-t / 0.05))), A.PS, g[2]), y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + g[3]); this.v = mul(sub(n, this.p), HZ); this.p = n; this.yawR = (y - this.yaw) * HZ; this.yaw = y;
    } else if (A && A.type === 'roll' && k > A.kl) { // 両手で支えて足を入れかえ、ネットの方を向いて立つ
      const t = (k - A.kl) * DT, g = this.riseAt(t), n = mix(add(A.PL, A.vh, 0.05 * (1 - Math.exp(-t / 0.05))), A.PS, g[2]), y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + g[3]); this.v = mul(sub(n, this.p), HZ); this.p = n; this.yawR = (y - this.yaw) * HZ; this.yaw = y;
    } else if (A && A.type === 'slide' && k > A.kl) { // 三点着地から起き上がる
      const q = (k - A.kl) / (A.ke - A.kl), t = (k - A.kl) * DT, n = mix(add(A.PL, A.vh, 0.04 * (1 - Math.exp(-t / 0.04))), A.PS, smooth((q - 0.22) / 0.78)), y = A.yaw0 + A.dYaw + A.sg * (A.K.twL - A.K.twJ + 1.1 * smooth((q - 0.42) / 0.58)); this.v = mul(sub(n, this.p), HZ); this.p = n; this.yawR = (y - this.yaw) * HZ; this.yaw = y;
    }
    else {
      const g = this.goal; let vd = V(); this.yawT = this.faceT ?? this.yaw;
      if (this.stick) { const l = hlen(this.stick); vd = mul(this.stick, (this.dash ? 6 : 4.9) * this.ab.spd / Math.max(1, l)); if (hlen(vd) > 1 && !(this.m.blk && this.m.blk.p === this && this.m.touch.n === 2)) { const b = sub(this.m.ball.p, this.p); this.yawT = yawOf(flat(b)); } }
      else if (g && g.vel) { vd = add(g.vel, flat(sub(g, this.p)), 7); const l = hlen(vd), cap = g.cap || 6; if (l > cap) vd = mul(vd, cap / l); } // 助走
      else if (g) { const d = sub(g, this.p), L = hlen(d); if (L > 0.05) { const sp = Math.min((g.top || 5.2) * this.ab.spd, Math.max(L * 4.5, g.t > 0 ? L / Math.max(0.12, g.t - 0.1) * 1.1 : 0)); vd = mul(norm(flat(d)), Math.min(sp, L * 9)); if (g.t !== undefined) g.t -= DT; } }
      if (this.av && !this.stick) { const w = norm(this.av), o = dot(vd, w); vd = add(add(vd, w, o < 0 ? -o : 0), this.av); } if (A) vd = mul(vd, 0.2); this.vd = vd;
      const dv = sub(vd, this.v), l = hlen(dv), sp = hlen(this.v), a = lerp(20, 13, clamp(sp / 6, 0, 1)) * this.ab.spd * DT; this.v = add(this.v, dv, l < a ? 1 : Math.min(1, 11 * DT + a / l * 0.35)); this.p = add(this.p, this.v, DT);
      const e = wrap(this.yawT - this.yaw); this.yawR = clamp(this.yawR + (144 * e - 24 * this.yawR) * DT, -10, 10); this.yaw += this.yawR * DT;
    }
    const lim = this.side; if (this.p.x * lim < 0.28) { this.p.x = lim * 0.28; } // ネットは越えない
    const a = mul(sub(this.v, v0), HZ), al = hlen(a); this.acc = mix(this.acc, mul(a, al > 22 ? 22 / al : 1), 14 * DT);
    // 体の傾き・回転
    let th = 0; if (A) {
      if (A.type === 'fall' && k > A.kj) { this.ax = A.ax; th = Math.acos(clamp(this.slideFrame(k).u.y, -1, 1)); }
      else if (A.K && k > A.kj) { const K = A.K; this.ax = (A.type === 'roll' || A.type === 'fall') && k > A.kl ? rightOf(dirOf(this.yaw)) : A.ax; const u = (A.kc - A.kj) * DT, d = (A.kl - A.kc) * DT; th = k <= A.kc ? herm1(0, K.w0, K.thC, K.wC, u, (k - A.kj) / (A.kc - A.kj)) : k <= A.kl ? herm1(K.thC, K.wC, K.thL, K.wL, d, (k - A.kc) / (A.kl - A.kc)) : A.type === 'roll' ? this.riseAt((k - A.kl) * DT)[1] : K.thL + 0.07 * (1 - Math.exp(-(k - A.kl) * DT * K.wL / 0.07)) + (2 * Math.PI - K.thL - 0.07) * smooth(((k - A.kl) / (A.ke - A.kl) - 0.14) / 0.86); }
      else if (A.type === 'block' && k > A.kj) { this.ax = A.ax; th = A.thC * Math.sin(Math.PI * clamp((k - A.kj) / (A.kl - A.kj), 0, 1)) ** 0.8; }
    } this.th = A ? th : this.th * (1 - 9 * DT);
    if (A && k >= A.ke) { if (A.grd) this.th = 0; else if (A.kj) { this.pelV = Math.max(-3.2, this.vyNow); if (A.type !== 'scis' && !A.hi) this.th = 0; if (A.hi) { this.th = 0; this.sq = 0.75; } for (const F of this.feet) { if ((A.type === 'scis' || A.hi) && F.i === A.foot) { F.arc = true; continue; } F.pos = add(this.landSpot(F), UP, ANK); F.a = dirOf(this.yaw); F.u = { ...UP }; this.land(F); } } this.act = null; }
  }
  fallAt(t) { const A = this.act, K = A.K, G = A.X ? A.X.G : FALLG, s = t / 0.12; return t < 0.12 ? [herm1(K.yl, A.vl, G[0][1][0], A.X ? A.X.gs : -2, 0.12, s), 0, G[0][1][2] * smooth(s), 0] : keyAt(G, t); }
  riseAt(t) { const A = this.act, K = A.K, G = ROLLG[0][1], s = t / 0.12; return t < 0.12 ? [herm1(K.yl, A.vl, G[0], 0, 0.12, s), herm1(K.thL, K.wL, G[1], 0, 0.12, s), G[2] * smooth(s), 0] : keyAt(ROLLG, t); }
  landSpot(F) { const A = this.act; return add(add(A && A.kj ? add(A.rootC, A.vh, (A.kl - A.kc) * DT) : flat(this.p), rightOf(dirOf(this.yaw)), F.sg * 0.15), dirOf(this.yaw), F.i ? 0.06 : -0.04); }
  frameAt(th, yaw = this.yaw, ax = this.ax) { const f = dirOf(yaw), r = rightOf(f); return th ? { f: spin(f, ax, th), u: spin(UP, ax, th), r: spin(r, ax, th) } : { f, u: UP, r }; }
  keyPos(F, k) { // 空中：腰から見た足の位置（体と一緒に回る）
    const A = this.act, t = (k - A.kj) * DT, K = A.keys[F.i], q = A.wf ? null : keyAt(K.map(e => [e[0] <= 0 ? e[0] : e[0] < 1 ? e[0] * (A.kc - A.kj) * DT : (A.kc - A.kj + (e[0] - 1) * (A.kl - A.kc)) * DT, e[1]]), t), B = this.fr;
    if (A.wf) return add(V(this.p.x, this.pelY, this.p.z), this.wayKey(K, k));
    const hip = add(V(this.p.x, this.pelY, this.p.z), B.r, F.sg * HIPW); return add(add(add(hip, B.f, q[0]), B.u, q[1]), B.r, F.sg * q[2]);
  }
  wayKey(K, k) { const A = this.act, u = k <= A.kj ? (k - A.kj) * DT : k <= A.kc ? (k - A.kj) / (A.kc - A.kj) : 1 + (k - A.kc) / (A.kl - A.kc), q = keyAt(K, u); return inWay(A.wf, V(q[0], q[1], q[2])); } // 走りこみロール：コートから見た向きで決めた手足の位置
  lift(F, s0 = 0) { F.tg = null; F.st = 'swing'; F.s = F.s0 = s0; F.from = { ...F.pos }; F.g = null; F.hold = false; }
  land(F) { F.st = 'stance'; F.arc = false; F.age = 0; F.pos.y = ANK; F.plant = { ...F.pos }; F.ay = yawOf(F.a); }
  offHead(h, d, f) { // 上げた脚が自分の頭に当たらないよう、腰から見て頭の方向から離す
    const H = norm(sub(this.heaP, h)), c = dot(d, H), m = 0.5; if (c < Math.cos(m)) return d; return add(mul(H, Math.cos(m)), norm(add(add(d, H, -c), f, 0.15)), Math.sin(m));
  }
  footOut(F) { // 描く足の向き：向きが一瞬で変わる所（着地など）は、変わった分を 0.1 秒かけて戻す。当たり判定や着地の計算は F.a, F.u のまま
    const o = F.out ||= { a: F.a, u: F.u, ra: F.a, ru: F.u, w: 0, v: null, t: 0, T: 0 }, ang = (a, b) => Math.acos(clamp(dot(a, b), -1, 1)), w = Math.max(ang(F.a, o.ra), ang(F.u, o.ru));
    if (w > 0.2 || (w > 0.1 && w > 1.8 * o.w + 0.05)) { const A = this.act, left = A && A.foot === F.i && this.k < A.kc ? (A.kc - this.k) * DT : 1, T = Math.min(0.1, left); if (T > 0.012) { // もとの向き → いまの向きの回転を覚える
      const r1 = cross(F.u, F.a), r0 = cross(o.u, o.a), c = clamp((dot(F.a, o.a) + dot(F.u, o.u) + dot(r1, r0) - 1) / 2, -1, 1), ax = add(add(cross(F.a, o.a), cross(F.u, o.u)), cross(r1, r0)); o.v = len(ax) > 1e-3 ? norm(ax) : F.u; o.th = Math.acos(c); o.t = 0; o.T = T; } }
    o.w = w; o.ra = F.a; o.ru = F.u; if (o.T && (o.t += DT) < o.T) { const th = o.th * (1 - smooth(o.t / o.T)); o.a = spin(F.a, o.v, th); o.u = spin(F.u, o.v, th); } else { o.T = 0; o.a = F.a; o.u = F.u; } return o; }
  hipOut(F, h, kn, up, cf, cr) { // 描く脚：太ももが胴にめり込むほど深く曲がるときは、股関節で少し前へ開く（球に当たるころと、足が床にあるときはそのまま）
    const A = this.act, d = sub(kn, h), sd = dot(d, cr) / THIGH, away = smooth((F.pos.y - 0.16) / 0.3) * (A && A.foot === F.i ? smooth((this.k - A.kc - 14) / 50) + smooth((A.kc - this.k - 14) / 40) : 1); let th = Math.atan2(dot(d, cf), dot(d, up)); if (th < -1.2) th += 2 * Math.PI;
    const min = 0.8 * (1 - smooth((Math.abs(sd) - 0.45) / 0.35)), q = Math.max(0.3 - Math.abs(th - min), 0) / 0.3, want = away > 0 ? (Math.max(th, min) + q * q * 0.075 - th) * away : 0; F.ho = (F.ho || 0) + clamp(want - (F.ho || 0), -9 * DT, 9 * DT); return Math.abs(F.ho) > 1e-4 ? -F.ho : 0; }
  // 描く脚：股関節・ひざ下・足首のひねりを、人の関節が動く範囲に収める。形だけの直しで、球との当たり、着地、試合の計算には使わない
  // どれだけ回すか（legGoal）は 4 歩に 1 回だけ測り、毎歩そこへなめらかに近づける
  legIn(F, h, k, a, A, U, f, r) {
    const X = F.fx ||= { x: 0, v: 0, q: V(), t: LEG.out0, tn: LEG.out0, gx: 0, gv: 0, gq: null }, sg = F.sg, go = (s, g, R) => s + clamp((g - s) * 0.14, -R * DT, R * DT), down = smooth((U.y - 0.9) / 0.08) * (1 - smooth((a.y - ANK - 0.01) / 0.05)), W = this.act;
    if (down < 1) X.t += clamp((W ? W.K ? LEG.out1 : X.t : lerp(LEG.out0, LEG.out1, smooth((hlen(this.v) - 0.8) / 2.2))) - X.t, -4 * DT, 4 * DT) * (1 - down); // つま先の開きは、足が浮いているあいだに変える
    if ((this.k + this.role + F.i * 2 & 3) === 0) this.legGoal(F, X, h, k, a, A, U, f, r, down);
    X.tn = go(X.tn, X.t * (1 - (X.near || 0)), 12); A = spin(A, U, -sg * X.tn);
    X.x = go(X.x, X.gx, 9); if (Math.abs(X.x) > 1e-3) { const d = sub(a, h); k = add(h, spin(sub(k, h), mul(d, 1 / len(d)), sg * X.x)); }
    X.v = go(X.v, X.gv, 16); if (Math.abs(X.v) > 1e-3) { const ys = norm(sub(k, a)), Y = down > 0.01 ? norm(mix(ys, U, down)) : ys; A = spin(A, Y, sg * X.v); U = spin(U, Y, sg * X.v); }
    if (X.gq || len(X.q) > 1e-3) { const d = sub(X.gq || V(), X.q), D = len(d); if (D > 1e-6) X.q = add(X.q, d, Math.min(0.14, 14 * DT / D)); const Q = len(X.q); if (Q > 1e-3) { const o = mul(X.q, 1 / Q); A = spin(A, o, Q); U = spin(U, o, Q); } }
    return [k, A, U]; }
  legGoal(F, X, h, k, a, A, U, f, r, down) {
    const W = this.act, ball = this.m.ball, t = W && W.foot === F.i ? (this.k - W.kc) * DT : 9, sg = F.sg, near = X.near = Math.max(t < 0 ? smooth(1 + t / 0.1) : 1 - smooth((t - 0.03) / 0.12), ball ? 1 - smooth((len(sub(ball.p, add(a, A, 0.05))) - 0.2) / 0.3) : 0); /* 球に触れるころは、足の向きを変えない */
    const td = norm(sub(k, h)), bend = Math.acos(clamp(dot(td, norm(sub(a, k))), -1, 1)) * dg, on = smooth((bend - 2) / 8); if (bend < 0.5) return; A = spin(A, U, -sg * X.t * (1 - near));
    const tw = K => { const p = norm(sub(K, h)), d = norm(sub(a, K)), z = perp(p, d), ys = mul(d, -1), xs = cross(ys, z), xf = cross(U, A); return -sg * Math.atan2(dot(A, xs) - dot(xf, z), dot(xf, xs) + dot(A, z)) * dg - LEG.mid; }, over = e => e - easeTo(e, LEG.in, LEG.out); // tw＝すねに対する足のねじれ（＋が外）
    let v = over(tw(k)), gx = 0; if (Math.abs(v) > 0.01) { const dn = mul(norm(cross(r, f)), -1), kf = perp(sub(k, a), td), c = dot(dn, td), r0 = cross(dn, td), r1 = cross(r0, f), rf = perp(add(add(f, r1), cross(r0, r1), 1 / (1 + c + 1e-3)), td), H = -sg * Math.atan2(dot(cross(rf, kf), mul(td, -1)), dot(rf, kf)) * dg; // H＝股関節のひねり（＋が外）
      const M = lerp(LEG.free, LEG.bent, smooth((bend - 20) / 60)), w = smooth((c + 0.85) / 0.35), x = clamp(v, -M, M) * (1 - smooth((Math.abs(v) - 90) / 60)) * on, room = x > 0 ? Math.max(0, LEG.hipO - H) : Math.max(0, H - LEG.hipI); // まず、腰と足首を結ぶ線のまわりにひざを回して（股関節で）分け合う。深く曲がったひざは少しだけ
      gx = Math.sign(x) * lerp(Math.abs(x), Math.min(Math.abs(x), room), w) / dg; }
    X.gx = gx; if (Math.abs(X.x) > 1e-3) { const d = sub(a, h); k = add(h, spin(sub(k, h), mul(d, 1 / len(d)), sg * X.x)); v = over(tw(k)); }
    const ys = norm(sub(k, a)), w = (1 - near) * (1 - 0.5 * down) * on; v += 360 * Math.round((X.v * dg / Math.max(w, 0.3) - v) / 360); if (Math.abs(v) > 210) v -= 360 * Math.sign(v); X.gv = v * w / dg; // 残りは、足をすねのまわりに回して戻す
    X.gq = null; if (near < 1 && down < 1) { if (X.v) { A = spin(A, ys, sg * X.v); U = spin(U, ys, sg * X.v); } // 宙にある足：足首の曲げのばしと、足うらの傾きも収める
      const c0 = cross(ys, U), cl = len(c0); if (cl > 0.05) { const th = Math.acos(clamp(dot(U, ys), -1, 1)), p = perp(ys, U), ca = dot(p, A), si = dot(p, cross(U, A)) * sg, R = Math.hypot(ca / (ca < 0 ? LEG.point : LEG.flex), si / (si > 0 ? LEG.inv : LEG.eve)) * th * dg; if (R > 0.75) X.gq = mul(c0, -(1 - (1 - 0.25 * Math.exp((0.75 - R) / 0.25)) / R) * th * (1 - near) * (1 - down) * smooth((3 - th) / 0.6) / cl); } } }
  shinDir(F) { const c = F.kn || F.pos, d = V(c.x - F.pos.x, c.y - F.pos.y, c.z - F.pos.z); return len(d) > 0.05 ? norm(d) : UP; }
  legs() {
    const f = dirOf(this.yaw), r = rightOf(f), sp = hlen(this.v), vdir = sp > 0.3 ? mul(this.v, 1 / sp) : f, A = this.act, k = this.k, wide = 0.115 + 0.05 * this.ready;
    const Z = this.tz, zw = Z ? smooth(Z.w) : 0; const moving = !A && (sp > 0.35 || hlen(this.vd) > 0.5) || (A && k < A.kw && sp > 0.35), push = clamp(hlen(sub(this.vd, this.v)) / 4, 0, 1), C = cyc(Math.max(sp, push * 4)) * (1 - 0.3 * push), du = dutyOf(sp);
    if (!(A && A.G && k >= A.kw)) this.fr = A && A.ori && k > A.kg && (k <= A.kl || A.type === 'fall') ? this.slideFrame(k) : this.frameAt(this.th);
    const order = this.feet.map(F => ({ F, b: dot(sub(add(this.p, r, F.sg * HIPW), F.pos), vdir) })).sort((a, b) => b.b - a.b);
    const AR = this.apr && this.apr.p0 && !A ? this.apr : null, AP = AR && !AR.vr ? AR : null; if (AP) APR.F.forEach(([n, up, dn, l, x], j) => { // 助走の足：お手本の順に、決まった所へ
      if (AP.d & 1 << j || APR.F.some((e, i) => i < j && e[0] === n && !(AP.d & 1 << i))) return; const F = this.feet[n ? AP.n : 1 - AP.n], O = this.feet[1 - F.i], h = add(this.p, r, F.sg * HIPW); if (AP.t > dn) { AP.d |= 1 << j; return; } if (F.st === 'swing' ? AP.t < up || F.s > 0.55 : AP.t < up && !(AP.t > up - 0.25 && hlen(sub(h, F.pos)) > 0.42 && O.st === 'stance')) return;
      const c = AP.at(dn); if (!j) { l = clamp((O.pos.z - c.z) * -AP.e - 0.2, -0.34, l); x = clamp((O.pos.x - c.x) * this.side + 0.24, x, 0.4); } const v0 = F.st === 'swing' ? mul(F.vel, 0.8) : V(); this.lift(F); F.tg = { t0: AP.t, t: Math.max(dn, AP.t + 0.13), v0, p: V(c.x + this.side * x, ANK, c.z - AP.e * l) }; AP.d |= 1 << j; });
    for (const { F, b } of order) {
      const O = this.feet[1 - F.i]; F.act = false; F.pole = null;
      if (A && k >= A.kw) {
        if (!A.begun) { A.begun = true; for (const Q of this.feet) { Q.k0 = { p: { ...Q.pos }, v: { ...Q.vel }, a: Q.a, u: Q.u }; Q.hold = Q.arc = false; }
          for (const Q of this.feet) { Q.tc = null; Q.heel = 0; } if (!A.kj) { const S = this.feet[1 - A.foot]; S.hold = S.st === 'stance' && hlen(sub(S.pos, A.plant)) < (A.type === 'serve' ? 0.055 : 0.07); } }
        F.act = true; F.st = 'kick'; const Q = F.k0, kick = F.i === A.foot;
        if (A.G) this.groundFoot(F, A, Q, k, kick); else if (A.kj) this.airFoot(F, A, Q, k, kick);
        else {
          const to = kick ? add(add(A.rootC, A.out, 0.13), UP, ANK) : A.plant; if (kick && !F.hold && F.k0 && Q.p.y < ANK + 0.02 && hlen(sub(Q.p, to)) < 0.16) F.hold = true, F.plant = { ...Q.p, y: ANK };
          if (!F.hold) { const kp = kick ? A.kp + 10 : A.kp, s = clamp((k - A.kw) / (kp - A.kw || 1), 0, 1), e = smooth(s); F.pos = mix(Q.p, to, e); F.pos.y = ANK + (Q.p.y - ANK) * (1 - e) + Math.min(0.13, 0.03 + hlen(sub(to, Q.p)) * 0.13) * Math.sin(Math.PI * s);
            F.a = norm(mix(Q.a, dirOf(A.yaw0 + A.dYaw), smooth(s * 1.15))); F.u = perp(mix(Q.u, UP, smooth(s * 1.15)), F.a);
            if (k >= kp) { F.pos = { ...to }; F.a.y = 0; F.a = norm(F.a); F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; } }
        }
        continue;
      }
      if (F.st === 'kick') { if (F.hold) F.st = 'stance'; else this.lift(F, 0.1); }
      if (F.st === 'stance') {
        F.age += DT; const far = hlen(sub(add(this.p, r, F.sg * HIPW), F.pos)), ok = !O.act && (O.st === 'stance' || O.s >= Math.min(0.92, 0.5 / (1 - du)));
        if (AP) { if (far > 0.66 && O.st === 'stance') this.lift(F); } else if (moving) { if ((ok && F.age >= du * C && b > -0.02) || b > 0.5 || far > 0.58) this.lift(F); }
        else { const h = add(add(this.p, r, F.sg * lerp(wide, 0.15, zw)), f, F.i ? 0.05 + 0.06 * zw : -0.05 - 0.1 * zw); if (O.st === 'stance' && !O.act && (hlen(sub(h, F.pos)) > 0.12 || Math.abs(wrap(F.ay - this.yaw)) > 0.55) && F.age > 0.05) this.lift(F); }
      }
      if (F.st === 'swing') {
        const D = (moving ? (1 - du) * C : 0.24) * (O.st !== 'stance' && !O.act && sp < 3.8 && F.s > 0.35 ? 0.45 : 1); F.s = Math.min(1, F.s + (AP && F.tg ? Math.max(0, clamp((AP.t - F.tg.t0) / (F.tg.t - F.tg.t0), 0, 1) - F.s) : DT / D));
        const s = F.s, e = smooth((s - F.s0) / (1 - F.s0)), tr = (1 - s) * D; let g = add(add(this.p, this.v, tr), r, F.sg * (moving ? lerp(0.13, 0.06, clamp(sp / 5, 0, 1)) : wide)); g = moving ? add(g, vdir, Math.min(0.33, sp * du * C * 0.5)) : add(add(g, f, F.i ? 0.05 + 0.06 * zw : -0.05 - 0.1 * zw), r, F.sg * (0.15 - wide) * zw);
        if (AP && F.tg) g = { ...F.tg.p }; else if (AR && moving) { const w = V(vdir.z, 0, -vdir.x), q = Math.sign(dot(w, V(-this.side, 0, 0))) || 1; g = add(add(add(add(this.p, this.v, tr), vdir, Math.min(0.33, sp * du * C * 0.5)), w, q * (F.i === AR.n ? 0.13 : -0.13)), UP, 0); }
        F.g = g = F.g ? mix(F.g, g, 1 - Math.exp(-DT * 45)) : g; const up = lerp(0.06, 0.34, clamp((sp - 0.5) / 5.5, 0, 1));
        F.pos = AP && F.tg ? herm(F.from, F.tg.v0, g, V(), (F.tg.t - F.tg.t0), s) : mix(F.from, g, e); if (AP && F.tg) F.pos.y = Math.max(ANK, F.pos.y + 0.075 * Math.sin(Math.PI * Math.pow(s, 0.9)) ** 2); else F.pos.y = ANK + (F.from.y - ANK) * (1 - e) + up * Math.sin(Math.PI * Math.pow((s - F.s0) / (1 - F.s0), 0.85)) * (1 - F.s0);
        if (F.arc) { const h = add(V(this.p.x, this.pelY, this.p.z), r, F.sg * HIPW), dd = add(sub(F.pos, h), f, 0.5 * Math.sin(Math.PI * clamp(e, 0, 1))), l = len(dd), to = this.offHead(h, norm(dd), f), d0 = norm(sub(F.prev, h)), c = cross(d0, to), cl = len(c), an = Math.atan2(cl, dot(d0, to)), mx = 15 * DT, dir = an > mx ? norm(spin(d0, cl > 0.02 ? mul(c, 1 / cl) : r, mx)) : to, L0 = len(sub(F.prev, h)), L1 = clamp(Math.max(l, 0.42), L0 - 0.035, L0 + 0.035); F.pos = add(h, dir, L1); F.pos.y = Math.max(ANK, F.pos.y); if (hlen(sub(F.pos, g)) > 0.06 || F.pos.y > ANK + 0.015) F.s = Math.min(F.s, 0.96); } // 高く上げた足は、腰の前を回して下ろす
        const pit = -clamp(sp / 5, 0.25, 1) * Math.max(0, dot(vdir, f)) * 1.1 * Math.pow(1 - s, 1.4) * Math.sin(Math.PI * Math.min(1, s * 1.5 + 0.25)), bl = s > 0.88 ? 1 - Math.exp(-DT * 90) : 1 - Math.exp(-DT * 26);
        F.a = norm(mix(F.a, add(mul(f, Math.cos(pit)), UP, Math.sin(pit)), bl)); F.u = perp(mix(F.u, add(mul(UP, Math.cos(pit)), f, -Math.sin(pit)), bl), F.a);
        if (F.s >= 1) { F.a.y = 0; F.a = norm(F.a); F.u = { ...UP }; this.land(F); }
      }
    }
  }
  airFoot(F, A, Q, k, kick) { // 跳ぶ動き：踏み切り → 空中 → 着地
    if (k > A.kl) { this[A.type === 'fall' ? 'fallFoot' : A.type === 'roll' ? 'rollFoot' : 'riseFoot'](F, A, k, kick); return; }
    let jf = add(add(A.rootJ, A.outJ || A.out, F.i === A.foot ? 0.1 : -0.12), UP, ANK); if (A.wf) { const o = A.jf || A.K.foot; jf = add(add(add(A.rootJ, A.wf[0], o[0]), A.wf[2], o[1]), UP, ANK); } const both = !A.K && !A.hi;
    if (k <= A.kj) {
      if (A.hi ? !kick : kick || both) { // 踏み切り足
        if (A.quick) { const n = A.kj - A.kg - 14 * (1 - A.quick / BLATE), g = V(Q.p.x + (jf.x - Q.p.x) * (1 - A.quick / BLATE), ANK, Q.p.z + (jf.z - Q.p.z) * (1 - A.quick / BLATE)); jf = g; const s = clamp((k - A.kg) / Math.max(6, n), 0, 1), e = smooth(s); if (!F.hold) { F.pos = mix(Q.p, jf, e); if (s >= 1) { F.a.y = 0; F.a = norm(F.a); F.u = { ...UP }; F.pos = { ...jf }; this.land(F); F.st = 'kick'; F.hold = true; } } if (k === A.kj) { for (const X of this.feet) X.jp = null; } return; } // すばやく跳ぶとき：足を置き直さず、立っている所から踏み切る
        const kp = Math.min(A.kj - 14, A.kg + Math.round((A.K && A.K.plant || 0.1) * HZ)), s = clamp((k - A.kg) / Math.max(1, kp - A.kg), 0, 1), e = smooth(s);
        if (!F.hold) { F.pos = mix(Q.p, jf, e); F.pos.y = ANK + (Q.p.y - ANK) * (1 - e) + 0.09 * Math.sin(Math.PI * s); F.a = norm(mix(Q.a, dirOf(A.yaw0 + A.dYaw), e)); F.u = perp(mix(Q.u, UP, e), F.a); if (s >= 1) { F.a.y = 0; F.a = norm(F.a); F.u = { ...UP }; F.pos = { ...jf }; this.land(F); F.st = 'kick'; F.hold = true; } }
      } else if (A.wf) { F.pos = mix(add(Q.p, Q.v, Math.min(0.05, (k - A.kg) * DT) * 0.6), this.keyPos(F, k), smooth((k - A.kg) / 26)); F.pos.y = Math.max(ANK, F.pos.y); const s = this.shinDir(F), a = norm(add(mul(A.type === 'fall' ? this.toeDir(F, s, smooth((k - A.kg) / 20)) : this.fr.f, 0.7), s, -0.45)); F.a = norm(mix(F.a, a, 0.16)); F.u = perp(mix(F.u, perp(s, F.a), 0.2), F.a); this.airPole(F, 0.2); // 走りこみ・足ブロック：逆の脚を体の下から前へ振り上げる
      } else { const e = (k - A.kg) / (A.kj - A.kg); F.pos = herm(Q.p, Q.v, this.keyPos(F, A.kj), A.wf ? add(mul(UP, 1.4), A.vh, 0.6) : mul(UP, 2.5), (A.kj - A.kg) * DT, e); F.pos.y = Math.max(ANK, F.pos.y); }
      if (k === A.kj) { for (const X of this.feet) X.jp = null; } return;
    }
    if (!F.jp) { F.jp = { ...F.pos }; F.jv = { ...F.vel }; F.hold = false; }
    let pos = this.keyPos(F, k); const w0 = smooth((k - A.kj) / 26); if (w0 < 1) pos = mix(add(F.jp, F.jv, Math.min(0.03, (k - A.kj) * DT * 0.5)), pos, w0);
    const S = A.spec, hitter = kick && !!A.K, tgt = A.K ? (A.wf ? (A.type === 'fall' ? (A.X ? kick ? A.kickG : A.leadG : kick ? null : A.leadG) : kick ? A.kickG : null) : kick ? null : A.leadG || this.landSpot(F)) : A.hi && kick ? null : this.landSpot(F), fl = A.fL || dirOf(this.yaw);
    if (hitter && k > A.kb && k <= A.kc) { if (!A.pb) { A.pb = { ...F.prev }; A.pv = mul(F.vel, 0.8); A.kb2 = k - 1; } const Ts = (A.kc - A.kb2) * DT, d = A.feint ? S.n : norm(A.vout); A.fs = A.feint ? 1.8 : Math.min(14, 2.6 * len(sub(S.ank, A.pb)) / Ts); if (A.feint && k === A.kb2 + 1) { const l = len(A.pv), mx = 2.4 * len(sub(S.ank, A.pb)) / Ts; if (l > mx) A.pv = mul(A.pv, mx / l); } pos = herm(A.pb, A.pv, S.ank, mul(d, A.fs), Ts, (k - A.kb2) / (A.kc - A.kb2)); }
    else if (hitter && k > A.kc) { const q = (k - A.kc) / (A.feint ? 48 : 30), d = A.feint ? S.n : norm(A.vout); if (q < 1) pos = mix(add(S.ank, d, A.fs * 0.5 * (k - A.kc) * DT * (1 - q * 0.5)), pos, smooth(q));
      if (A.K.ext) { const h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW), st = 1 - smooth((k - A.kc - 12) / 24); if (!A.fe) A.fe = len(sub(S.ank, h)); // 当たった瞬間の実際の脚の長さから続ける
        if (A.type === 'scis') { // 打った勢いのまま弧を描き、次の姿勢へ戻る
          const key = sub(this.keyPos(F, k), h); if (!A.fd) { A.fd = norm(sub(S.ank, h)); A.fw = mul(cross(S.leg, mul(d, A.fs)), 0.7 / A.K.ext); }
          const g = norm(key), c = cross(A.fd, g), cl = len(c), er = mul(c, Math.atan2(cl, dot(A.fd, g)) / Math.max(cl, 1e-4)); A.fw = add(A.fw, add(mul(er, 800), A.fw, -40), DT); const w = len(A.fw), wc = Math.min(w, 21); if (w > 1e-3) A.fd = norm(spin(A.fd, mul(A.fw, 1 / w), wc * DT));
          A.fd = this.offHead(h, A.fd, this.fr.f); pos = add(h, A.fd, lerp(len(key), A.fe, st));
        } else { const dd = sub(pos, h), l = len(dd), L = lerp(l, A.fe, st); if (L > l) pos = add(h, dd, L / l); } } } // 振り抜き：膝を伸ばしたまま腰を中心に振る
    const l = tgt ? smooth((k - (A.kl - 34)) / 34) : 0; if (l > 0) pos = mix(pos, add(tgt, UP, ANK), l); pos.y = Math.max(ANK, pos.y); F.pos = pos;
    const s = this.shinDir(F), B = this.fr; let a = norm(add(mul(A.type === 'fall' ? this.toeDir(F, s, 1 - smooth((k - A.kc + 4) / 24)) : B.f, 0.6), s, -0.75)), u = perp(s, a);
    if (hitter) { const w = k <= A.kc ? smooth((k - A.kj - 20) / (A.kc - A.kj - 26)) : 1 - smooth((k - A.kc - 4) / 26); const e = A.fk ? smooth((k - A.fk) / Math.max(1, A.kc - A.fk - 3)) : 1; a = norm(mix(a, e < 1 ? mix(A.sa0.a, S.a, e) : S.a, w)); u = perp(mix(u, e < 1 ? mix(A.sa0.u, S.u, e) : S.u, w), a); }
    if (A.kind === 'foot' && kick) { const w = smooth((k - A.kj + 4) / 34) * (1 - smooth((k - A.kc - 34) / 30)); a = norm(mix(a, add(UP, A.f, 0.1), w)); u = perp(mix(u, mul(A.f, -1), w), a); } // 足ブロック：足の裏を走る向きへ向けて立てる
    if (l > 0) { const q = hitter && A.X && A.X.Z.kf; a = norm(mix(a, q ? inWay(A.wf, V(...q)) : fl, l)); u = perp(mix(u, q ? inWay(A.wf, V(...A.X.Z.ku)) : UP, l), a); } const bl = hitter && Math.abs(k - A.kc) < 10 ? 1 : l > 0.5 ? 0.4 : 0.18; F.a = norm(mix(F.a, a, bl)); F.u = perp(mix(F.u, u, bl), F.a);
    this.airPole(F, hitter ? 0.35 : 0.2); if (hitter && A.type === 'fall') { const r = rightOf(norm(flat(mix(A.wf[2], this.fr.f, 0.3)))), h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW), up = add(cross(r, norm(sub(F.pos, h))), r, F.sg * 0.12), t = k - A.kc; F.pole = mix(F.pole, mix(A.X ? this.wayKey(A.X.Q, k) : mix(up, mul(A.wf[0], -1), smooth((t + 30) / 16)), add(mul(this.fr.f, 0.9), this.fr.u, 0.5), smooth((t + 10) / 18)), smooth((k - A.kj) / 34)); } /* 倒れ込みの蹴り脚は、ひざを先に胸の前へ上げ、すねはその下から大きく振り上げる。ひざの皿は 上 → 外 → 前 の順に回る */ if (A.X && k > A.kc) this.kneeUp(F, A, k); if (A.hi && !kick) F.pole = add(add(F.pole, A.wf[2], -0.9 * smooth((k - A.kj) / 30) * (1 - smooth((k - A.kl + 40) / 40))), UP, 0.1); // 踏み切った脚は、ひざをネットから離れる側へ曲げてたたむ
  }
  toeDir(F, s, w) { return F.kd && w > 0 ? norm(mix(this.fr.f, perp(F.kd, s), w)) : this.fr.f; } // つま先は、ひざの皿と同じ側へ向ける
  airPole(F, out) { const B = this.fr, h = add(V(this.p.x, this.pelY, this.p.z), B.r, F.sg * HIPW); F.pole = add(cross(B.r, norm(sub(F.pos, h))), B.r, F.sg * out); } // 膝は必ず体の前側へ曲がる
  kneeOff(F) { // ひざが床に入らないところまで、ひざの向きを上へまわす
    const h = add(V(this.p.x, this.pelY, this.p.z), this.fr.r, F.sg * HIPW), d = sub(F.pos, h), l = Math.min(len(d), THIGH + SHIN - 0.004), D = mul(d, 1 / len(d)), a = (THIGH * THIGH - SHIN * SHIN + l * l) / (2 * l), H = Math.sqrt(Math.max(1e-4, THIGH * THIGH - a * a)), e = perp(UP, D), g = cross(D, e), p = perp(F.pole, D), c = dot(p, e), n = clamp((0.108 - h.y - D.y * a) / (H * Math.max(0.05, e.y)), -1, 1);
    if (c < n) F.pole = add(mul(e, n), g, Math.sqrt(Math.max(0, 1 - n * n)) * (dot(p, g) < 0 ? -1 : 1)); }
  kneeUp(F, A, k) { const u = 1 + (k - A.kc) / (A.kl - A.kc), t = (k - A.kl) * DT, q = smooth((u - 1.42) / 0.3) * (1 - smooth((t - 0.06) / 0.14)); if (q > 0) F.pole = mix(F.pole, inWay(A.wf, F.i === A.foot ? V(0.1, lerp(0.6, 0, smooth((t + 0.09) / 0.12)), -1) : V(-0.1, 1, 0.05)), q); } // 着地の前後は、逆のひざを山の形に立て、蹴り脚のひざはネット側へ寝かせる
  fallFoot(F, A, k, kick) { // 倒れ込みの着地後：逆の足は着いたまま、蹴り足は後ろへ伸ばして着き、順に手の間へ寄せて立つ
    const t = (k - A.kl) * DT, B = this.fr, toe = dirOf(this.yaw + 0.2 * F.sg), i = F.i, W = A.walk ||= [{}, {}], w = W[i];
    const set = (id, to, a) => { if (w.on === id) return; w.on = id; F.pos = add(to, UP, ANK); F.a = a; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; };
    const step = (id, t0, t1, to, up, d = toe) => { if (w.sw !== id) { w.sw = id; w.p = { ...F.pos }; } const s = clamp((t - t0) / (t1 - t0), 0, 1); F.hold = false; F.pos = mix(w.p, add(to, UP, ANK), smooth(s)); F.pos.y += up * Math.sin(Math.PI * s); F.a = norm(mix(F.a, add(d, UP, -5 * up * Math.sin(Math.PI * Math.min(1, s * 1.15))), 0.14)); F.u = perp(mix(F.u, UP, 0.14), F.a); };
    if (A.X) { // 選手だけの形：両足を同時に着け、決めた順に踏みかえて立つ
      const P = kick ? A.X.W.k : A.X.W.l; let n = P.length - 1; while (n >= 0 && t < P[n].t[0]) n--; if (n < 0) { set('land', kick ? A.kickG : A.leadG, { ...A.fg }); if (kick && A.X.Z.kf) { F.a = norm(inWay(A.wf, V(...A.X.Z.kf))); F.u = perp(inWay(A.wf, V(...A.X.Z.ku)), F.a); } }
      else { const q = P[n], to = q.to ? A.at(...q.to) : kick ? A.kick2 : A.lead2, d = q.d ? norm(inWay(A.wf, V(...q.d))) : toe; if (t >= q.t[1]) set('s' + n, to, d);
        else if (q.p) { const z = smooth((t - q.t[1] + 0.14) / 0.14), s0 = this.shinDir(F); F.hold = false; F.pos = add(mix(A.at(...keyAt(q.p, t)), to, z), UP, ANK); const a = norm(mix(norm(add(mul(B.f, 0.6), s0, -0.6)), d, z)); F.a = norm(mix(F.a, a, 0.12)); F.u = perp(mix(F.u, mix(s0, UP, z), 0.16), F.a); } // 宙へ浮かせてから、体の下へ引き寄せる
        else step(n, q.t[0], q.t[1], to, q.up, d); F.heel = q.h ? q.h * smooth((t - q.t[1]) / 0.08) : 0; }
      this.airPole(F, 0.2); this.kneeUp(F, A, this.k); this.kneeOff(F); return; }
    if (!kick) { if (t < 0.6) set('land', A.leadG, { ...A.fg }); else if (t < 0.78) step('in', 0.6, 0.78, A.lead2, 0.05); else set('stand', A.lead2, toe); }
    else if (t < 0.17) { if (!w.p0) { w.p0 = { ...F.pos }; w.v0 = mul(F.vel, 0.8); } const e = t / 0.17, to = add(A.kickG, UP, ANK); F.hold = false; F.pos = herm(w.p0, w.v0, to, V(0, -1.2, 0), 0.17, e); F.pos.y = Math.max(ANK, F.pos.y); const s0 = this.shinDir(F), a = norm(add(mul(A.fg, 0.6), UP, -0.75)); F.a = norm(mix(F.a, a, 0.12)); F.u = perp(mix(F.u, s0, 0.2), F.a); }
    else if (t < 0.4) set('land', A.kickG, { ...A.fg }); else if (t < 0.57) step('in', 0.4, 0.57, A.kick2, 0.05); else set('stand', A.kick2, toe);
    this.airPole(F, 0.45); { const q = smooth((t - 0.02) / 0.12) * (1 - smooth((t - 0.5) / 0.2)); F.pole = mix(F.pole, add(add(mul(rightOf(dirOf(this.yaw)), F.sg * 0.3), UP, 0.8), dirOf(this.yaw), 0.7), q); } // お腹を上にして沈むので、ひざは上・つま先の側へ曲がる
  }
  rollFoot(F, A, k, kick) { // ロールの着地後：両手で支えるあいだに、逆の足を後ろへ下ろし、蹴り足を手の間へ引き寄せ、最後に逆の足も寄せて立つ
    const t = (k - A.kl) * DT, B = this.fr, toe = dirOf(this.yaw + 0.2 * F.sg), i = F.i, W = A.walk ||= [{}, {}], w = W[i];
    const set = (id, to, a) => { if (w.on === id) return; w.on = id; F.pos = add(to, UP, ANK); F.a = a; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; };
    const step = (id, t0, t1, to, up) => { if (w.sw !== id) { w.sw = id; w.p = { ...F.pos }; } const s = clamp((t - t0) / (t1 - t0), 0, 1); F.hold = false; F.pos = mix(w.p, add(to, UP, ANK), smooth(s)); F.pos.y += up * Math.sin(Math.PI * s); F.a = norm(mix(F.a, add(toe, UP, -5 * up * Math.sin(Math.PI * Math.min(1, s * 1.15))), 0.14)); F.u = perp(mix(F.u, UP, 0.14), F.a); };
    if (kick) { if (t < 0.24) set('land', A.kickG, { ...A.fL }); else if (t < 0.46) step('in', 0.24, 0.46, A.kick2, 0.1); else set('stand', A.kick2, toe); }
    else if (t < 0.4) { const e = smooth((t - 0.24) / 0.16), s0 = this.shinDir(F); F.hold = false; F.pos = mix(add(V(this.p.x, this.pelY, this.p.z), inWay(A.wf, V(...keyAt(ROLLR, t)))), add(A.leadG, UP, ANK), e); F.pos.y = Math.max(ANK, F.pos.y); const a = norm(mix(norm(add(mul(B.f, 0.6), s0, -0.75)), toe, e)); F.a = norm(mix(F.a, a, e > 0.6 ? 0.3 : 0.15)); F.u = perp(mix(F.u, mix(s0, UP, e), 0.25), F.a); }
    else if (t < 0.52) set('land', A.leadG, toe); else if (t < 0.78) step('in', 0.52, 0.78, A.lead2, 0.13); else set('stand', A.lead2, toe);
    this.airPole(F, 0.3);
  }
  riseFoot(F, A, k, kick) { // 走りこみロールの着地後：蹴り足は床に残し、逆の足を横へ下ろして立つ
    if (kick) { if (!F.hold) { F.pos = add(A.kickG, UP, ANK); F.a = { ...A.fL }; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; } }
    else if (!F.hold) { if (!A.lp) A.lp = { p: { ...F.pos }, a: F.a, u: F.u }; const s = clamp((k - A.kl) / (A.ke - A.kl) / 0.66, 0, 1), e = smooth(s), to = dirOf(this.yaw + 0.3 * F.sg * (1 - s)); F.pos = mix(A.lp.p, add(A.leadG, UP, ANK), e); F.pos.y = ANK + (A.lp.p.y - ANK) * (1 - e) + 0.07 * Math.sin(Math.PI * s); if (A.wf) F.pos = add(F.pos, A.wf[2], -0.5 * Math.sin(Math.PI * e)); F.a = norm(mix(A.lp.a, to, smooth(s * 1.1))); F.u = perp(mix(A.lp.u, UP, smooth(s * 1.1)), F.a); if (s >= 1) { F.a = to; F.u = { ...UP }; this.land(F); F.st = 'kick'; F.hold = true; } }
    this.airPole(F, 0.45);
  }
  pose() {
    const A = this.act, k = this.k, sp = hlen(this.v), [L, Q] = this.feet, air = this.airborne; if (!this.fr) this.fr = this.frameAt(0);
    const f0 = dirOf(this.yaw), run = clamp(sp / 5, 0, 1), Z = this.tz, zw = Z ? smooth(Z.w) : 0, ze = Z ? smooth(Z.c) : 0, zk = n => Z.r === null ? THS[n].map((v, i) => lerp(v, THROW[n][0][1][i], ze)) : keyAt(THROW[n], Z.r), zD = Z ? zw * (Z.r === null ? ze : keyAt(THROW.D, Z.r + 0.05)[0]) : 0;
    if (air) { const t = (k - A.kj) * DT; this.pelY = A.y0 + A.vy * t - G * t * t / 2; this.vyNow = A.vy - G * t; }
    else if (A && A.G && k >= A.kw) ; // 地上の動き：腰の高さは groundMove で決めてある
    else if (A && A.type === 'fall' && k > A.kl) { const y = this.pelY; this.pelY = this.fallAt((k - A.kl) * DT)[0]; this.pelV = (this.pelY - y) * HZ; }
    else if (A && A.type === 'roll' && k > A.kl) { const y = this.pelY; this.pelY = this.riseAt((k - A.kl) * DT)[0]; this.pelV = (this.pelY - y) * HZ; }
    else if (A && A.wf && k > A.kl) { const t = (k - A.kl) * DT, T = (A.ke - A.kl) * DT, y = this.pelY, yb = A.K.yb || 0.47; this.pelY = t < 0.1 ? herm1(A.K.yl, A.vl, yb, 0, 0.1, t / 0.1) : herm1(yb, 0, 0.87, 0.3, T - 0.1, (t - 0.1) / (T - 0.1)); this.pelV = (this.pelY - y) * HZ; }
    else if (A && A.kj && k > A.kg) { if (A.pj === null) A.pj = [this.pelY, this.pelV]; this.pelY = herm1(A.pj[0], A.pj[1], A.y0, A.vy, (A.kj - A.kg) * DT, (k - A.kg) / (A.kj - A.kg)); }
    else {
      let base = lerp(0.925, 0.89, run) - 0.075 * this.ready * (1 - run * 0.5); const fl = L.st === 'swing' && Q.st === 'swing'; if (fl) base += 0.025;
      base += (0.045 + 0.07 * this.ready) * zw - 0.4 * (this.sq || 0) - 0.48 * zD; const hc = A && A.type === 'head' && !A.kj ? clamp(1.4 - A.spec.head.y, 0, 0.4) : 0; if (A && A.type === 'head' && !A.kj) base = Math.min(0.93, 0.955 + A.spec.head.y - 1.585 + hc * 0.22);
      let low = base; for (const F of this.feet) if (F.st === 'stance' || F.hold) { const o = mul(this.th > 0.01 ? this.fr.r : rightOf(f0), F.sg * HIPW), h = add(this.p, o), fr = dot(sub(h, F.plant), dirOf(F.ay)) < 0; low = Math.min(low, Math.max(0.68 - 0.25 * (this.sq || 0) - hc, capAt(h, F.plant) - o.y + (fr ? 0.01 : 0.09))); }
      this.pelV += (lerp(260, 900, zw) * (low - this.pelY) - lerp(30, 58, zw) * this.pelV) * DT; this.pelY += this.pelV * DT;
    }
    const act = A && k >= A.kw, df = dot(sub(Q.pos, L.pos), f0); this.twist = lerp(this.twist, act ? 0 : clamp(df, -0.9, 0.9) * run, 18 * DT);
    const B = act || this.th > 0.01 ? this.fr : { f: dirOf(this.yaw - this.twist * 0.22), u: UP, r: rightOf(dirOf(this.yaw - this.twist * 0.22)) };
    const c0 = V(this.p.x, this.pelY, this.p.z), hips = this.feet.map(F => add(c0, B.r, F.sg * HIPW));
    for (const F of this.feet) if (F.st === 'stance' || (F.st === 'kick' && F.hold)) { // 支持脚：かかと（つま先）を上げて脚の長さを合わせる
      const hl = F.act && F.heel || (zD > 0.02 && !F.i ? 0.85 * zD : 0), a = dirOf(F.ay), front = !hl && dot(sub(hips[F.i], F.plant), a) < 0, piv = front ? HEEL : TOE, sg = front ? 1 : -1, tc = add(add(F.plant, a, piv), UP, -AX);
      const at = th => { const c = Math.cos(th), q = sg * Math.sin(th), a2 = add(mul(a, c), UP, q), u2 = add(mul(UP, c), a, -q); return { a2, u2, p: add(add(tc, a2, -piv), u2, AX) }; };
      let lo = hl, hi = front ? 0.5 : 1.15, o = at(hl); if (len(sub(hips[F.i], o.p)) > REACH) { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (len(sub(hips[F.i], at(m).p)) > REACH) lo = m; else hi = m; } o = at(hi); }
      if ((!F.act ? F.age > 0.03 : A && A.G && F.i !== A.foot) && F.pd) { const d = sub(o.p, F.pd), l = len(d); if (l > 0.022 && l < 0.4) { o = { p: add(F.pd, d, 0.022 / l), a2: norm(mix(F.a, o.a2, 0.25)), u2: norm(mix(F.u, o.u2, 0.25)) }; o.u2 = perp(o.u2, o.a2); } } /* かかと上げとつま先上げが入れかわるときも、足を急に飛ばさない */ F.pos = o.p; F.a = o.a2; F.u = o.u2;
    }
    const knees = []; for (const F of this.feet) {
      const h = hips[F.i]; let d = sub(F.pos, h), l = len(d); const mx = F.act && F.ex || REACH + 0.006; if (l > mx) { d = mul(d, mx / l); l = mx; F.pos = add(h, d); } if (l < 0.2) { d = l > 0.01 ? mul(d, 0.2 / l) : mul(UP, -0.2); l = 0.2; F.pos = add(h, d); }
      const dn = mul(d, 1 / l), x = clamp((THIGH * THIGH - SHIN * SHIN + l * l) / (2 * l), -THIGH, THIGH), y = Math.sqrt(Math.max(0, THIGH * THIGH - x * x)), pole = F.pole || add(add(B.f, B.r, F.sg * (0.14 + 0.16 * this.ready + (F.i ? 0.1 : 0.75) * zD)), UP, 0.12 - (F.i ? 0 : 0.3) * zD);
      F.pl = F.pl ? norm(mix(F.pl, norm(pole), Math.max(26 * DT, F.act && F.hard || 0))) : norm(pole); if (!F.act) F.hard = 0; let kd = perp(F.pl, dn); if (F.kd) { const o = perp(F.kd, dn), an = Math.atan2(dot(cross(o, kd), dn), dot(o, kd)); if (Math.abs(an) > 36 * DT) kd = spin(o, dn, clamp(an, -36 * DT, 36 * DT)); } F.kd = kd; knees[F.i] = add(add(h, dn, x), kd, y); // 膝の向きも急に裏返さない
    }
    // 上半身
    const g = add(mul(this.acc, 0.014), this.v, 0.02); this.lean = mix(this.lean, air ? V() : A && A.G && k >= A.kw ? mul(g, 0.25) : g, 10 * DT); const big = A && (!!A.K || A.type === 'block');
    const fl0 = (A && A.wf ? (A.G ? 0.03 : 0.08) : big && (air || A.type === 'fall') ? 0.3 : 0.05 + 0.2 * this.ready * (1 - run * 0.6)) + 0.5 * (this.sq || 0); this.fwd = this.fwd === undefined ? fl0 : this.fwd + (fl0 - this.fwd) * 16 * DT; // 前傾は急に切り替えない
    let up = norm(add(add(B.u, this.lean), B.f, this.fwd)); if (act && A.G && A.G.S) up = norm(add(up, this.gkey(A.G.S, k))); if (Z) { const q = zk('S'); up = norm(add(add(up, B.f, q[0] * zw), B.r, q[1] * zw)); }
    const xt = A && A.type === 'fall' && k > A.kl - 10 ? keyAt(A.X ? A.X.T : FALLT, (k - A.kl) * DT)[0] * Math.PI / 180 : 0, cf = perp(xt ? add(mul(B.f, Math.cos(xt)), B.r, Math.sin(xt) * A.sg) : add(B.f, B.r, this.twist * 0.34), up), cr = norm(cross(cf, up)), pel = add(c0, B.u, 0.05); let che = add(pel, up, 0.27), nec = add(che, up, 0.235);
    const wl = Z && !(Z.r > -0.15 && Z.r !== null) && this.m.srv ? this.m.srv.heaP : this.look, // 投げる人は、投げ上げるまでサーバーを見る
      lk = norm(sub(wl, add(nec, UP, 0.13))), tilt = A && A.G ? clamp(Math.acos(clamp(B.u.y, -1, 1)) - 0.35, 0, 0.5) : clamp(Math.abs(wrap(this.th)) * 1.3, 0, 1), dy = clamp(wrap(yawOf(lk) - yawOf(cf)), -1.15, 1.15), pit = clamp(Math.asin(clamp(lk.y, -1, 1)), -0.85, 0.62);
    const tuck = A && A.kind === 'back' && air ? 0.75 * smooth((k - A.kj) / 40) * (1 - smooth((k - A.kc - 40) / 30)) : 0;
    let hf = tilt > 0.5 || tuck > 0.3 ? norm(add(add(mul(cf, 0.7), lk, 0.6 * (1 - tuck)), up, -0.7 * tuck)) : norm(add(mul(dirOf(yawOf(cf) + dy), Math.cos(pit)), UP, Math.sin(pit))); const pr = A && A.G && A.G.trail ? smooth((0.36 - up.y) / 0.34) : 0; if (pr > 0) hf = norm(mix(hf, norm(add(mul(cf, 0.6), up, 0.8)), pr)); this.hf = this.hf ? norm(mix(this.hf, hf, 12 * DT)) : hf; hf = this.hf;
    let hu0 = norm(add(mix(norm(add(mul(UP, 0.7), up, 0.3)), up, tilt), cf, 0.55 * tuck)); if (pr > 0) hu0 = norm(mix(hu0, norm(add(mul(up, 0.8), cf, -0.6)), pr)); const hu = perp(hu0, hf); let hea = add(add(nec, norm(add(up, hu0)), 0.135), hf, 0.03);
    if (A && A.type === 'head' && k >= A.kw) { // 頭をボールへ持っていく（背骨全体を少しずつ曲げる）
      const s = (k - A.kw) / (A.kc - A.kw), q = k <= A.kc ? 1 : 1 - smooth((k - A.kc) / 40), back = k <= A.kc ? 0.13 * Math.pow(Math.min(1, (A.kc - k) / (0.1 * HZ)), 1.2) : -0.05 * Math.sin(Math.PI * Math.min(1, (k - A.kc) / 40)), D = mul(sub(add(A.spec.head, A.spec.n, -back), hea), k <= A.kc ? smooth(s * 1.05) : q); if (k > A.kc) D.y *= 1 - 0.6 * smooth((k - A.kc) / 22);
      hea = add(hea, D); nec = add(nec, D, 0.8); che = add(che, D, 0.4);
    }
    if (!(A && (A.K || A.type === 'head' || A.type === 'block')) && !(Z && !this.m.released) && this.m.ball) { // 落ちてくるボールから顔をよける
      const b = this.m.ball, d = sub(hea, b.p), dy = d.y - 0.03 * clamp(b.v.y, -9, 9), w = R + HR + 0.035, hz = Math.abs(dy) < w * 1.9 ? w * Math.sqrt(1 - (dy / (w * 1.9)) ** 2) : 0, h = flat(d), l = hlen(d), want = Math.max(0, hz - l), dir = norm(add(l > 0.02 ? mul(h, 1 / l) : V(), cf, l > 0.02 ? -0.35 : -1));
      this.dod = mix(this.dod || V(), mul(dir, want), 34 * DT);
    } else this.dod = mul(this.dod || V(), 1 - 14 * DT); if (hlen(this.dod) > 0.002) { hea = add(hea, this.dod); nec = add(nec, this.dod, 0.75); che = add(che, this.dod, 0.3); }
    this.heaP = hea; const tsp = A && k >= A.kw - 20 ? { roll: 1.2, slide: 1.2, scis: 1.15, fall: 1.2, serve: 0.6, block: 1.0, inside: 0.5, thigh: 0.5, head: 0.6 }[A.type] : 0.3 + 0.14 * this.ready; this.spread += (tsp - this.spread) * 9 * DT; this.bigS = (this.bigS || 0) + ((big ? 1 : 0) - (this.bigS || 0)) * 14 * DT; const arms = [], ap = this.apr; this.aw = (this.aw || 0) + ((ap && ap.p0 && !A ? smooth((ap.t + 0.85) / 0.3) : 0) - (this.aw || 0)) * (A ? 16 : 9) * DT; if (!ap && this.aw < 1e-3) this.aw = 0; const aw = this.aw; if (ap) this.an = ap.n;
    for (const s of [-1, 1]) {
      const tw = -this.twist * s, sw = clamp(tw * (tw > 0 ? 0.62 : 1.05), -1, 0.7) + 0.3 * this.ready * (1 - run), sh = add(add(nec, up, -0.035), cr, s * 0.185), ua = norm(add(add(mul(up, -Math.cos(sw)), cf, Math.sin(sw)), cr, s * this.spread));
      let el = add(sh, ua, ARM); const fl = lerp(0.5, 1.4, run) * (1 - 0.5 * this.bigS) + Math.max(0, tw) * 0.4 + 0.35 * this.ready * (1 - run), fwd = perp(add(cf, cr, -s * 0.25), ua); let ha = add(el, add(mul(ua, Math.cos(fl)), fwd, Math.sin(fl)), FORE);
      const tl = A && A.hands ? (k - A.kl) * DT : 0, hw = !(A && A.hands) ? 0 : A.type === 'fall' ? A.X ? (q => smooth((tl - q[0]) / q[1]) * (1 - smooth((tl - q[2]) / q[3])))(s === A.sg ? A.X.h1 : A.X.h0) : (s === A.sg ? smooth((tl + 0.03) / 0.19) * (1 - smooth((tl - 0.48) / 0.16)) : smooth((tl - 0.13) / 0.14) * (1 - smooth((tl - 0.44) / 0.16))) : A.type === 'roll' ? smooth((tl + 0.16) / 0.16) * (1 - smooth((tl - (s === A.sg ? 0.26 : 0.36)) / 0.16)) : k <= A.kl ? smooth((k - A.kl + 46) / 45) : 1 - smooth(((k - A.kl) / (A.ke - A.kl) - 0.24) / 0.3), bk = A && A.G ? smooth((k - A.kw) / 34) * (1 - smooth((k - A.ke + 44) / 44)) : A && A.arms ? (k <= A.kl ? smooth((k - A.kg) / 60) : A.type === 'roll' || A.type === 'fall' ? 1 - smooth((tl - (A.type === 'fall' ? 0.78 : 0.62)) / 0.18) : 0) * (A.kind ? 1 - smooth((k - A.kl + 30) / 30) : 1) : A && A.kind === 'back' ? smooth((k - A.kg) / 40) * (1 - smooth((k - A.kl + 34) / 34)) : 0, T0 = bk > 0.01 ? A.G ? add(sh, this.gkey(A.arms[s < 0 ? 0 : 1], k)) : A.arms ? k > A.kl ? mix(add(sh, this.wayKey(A.arms[s < 0 ? 0 : 1], k)), add(add(add(sh, UP, -0.47), f0, A.type === 'fall' ? 0.18 : 0.12), cr, s * (A.type === 'fall' ? 0.17 : 0.06)), A.type === 'fall' ? smooth((tl - 0.36) / 0.22) : 1) : add(sh, this.wayKey(A.arms[s < 0 ? 0 : 1], k)) : add(add(pel, cf, 0.2), cr, s * 0.15) : null, tc = smooth(this.cheer), si1 = s === (this.dom ? 1 : -1) ? smooth(this.sig || 0) : 0, T1 = tc > 1e-4 || zw > 1e-4 || si1 > 1e-4, w0 = Math.max(bk, tc, zw, si1, aw), T = T0 || T1 || hw > 0 || aw > 0;
      const si = s < 0 ? 0 : 1, rol = false, ep = (this.ep ||= [null, null]);
      if (T || ep[si]) { if (T1) { ha = mix(ha, add(add(add(sh, up, 0.42), cr, s * 0.18), cf, 0.1), tc); if (zw > 0) { const r0 = rightOf(f0), q = zk(s > 0 ? 'H' : 'O'), e = q[0] * RAD, l = q[1]; ha = mix(ha, s > 0 ? add(add(add(sh, UP, -l * Math.cos(e)), f0, l * Math.sin(e)), r0, q[2]) : add(add(add(sh, UP, -0.49), r0, -q[0]), f0, -q[1]), zw); } ha = mix(ha, add(add(sh, UP, 0.36), cf, 0.3), si1); } if (aw > 0) ha = mix(ha, (s > 0 ? 1 : 0) === this.an ? add(add(add(sh, UP, -0.3), cf, 0.3), cr, -s * 0.03) : add(add(add(sh, UP, -0.35), cf, 0.27), cr, -s * 0.06), aw); if (T0) ha = mix(ha, T0, bk); if (A && A.G && A.G.hd && s === -A.sg && k > A.kc) { const q = A.G.hd, t = (k - A.kc) * DT, w = smooth((t - q.t[0]) / (q.t[1] - q.t[0])) * (1 - smooth((t - q.t[2]) / (q.t[3] - q.t[2]))); if (w > 0) ha = mix(ha, add(add(add(A.rootC, A.out, q.at[0]), A.f, q.at[1]), UP, 0.17), w); } /* サーブのあと、軸足側の手を床へ */ if (hw > 0) ha = mix(ha, add(A.hands[si], UP, A.type === 'roll' ? 1.3 * Math.max(0, -tl) : 0), hw); if (A && A.X) ha = V(ha.x, Math.max(0.034, ha.y), ha.z); let d = sub(ha, sh), l = len(d); if (l > 0.545) { d = mul(d, 0.545 / l); l = 0.545; } if (l < 0.1) { d = mul(cf, 0.1); l = 0.1; } ha = add(sh, d); const dn = mul(d, 1 / l), x = (ARM * ARM - FORE * FORE + l * l) / (2 * l), y = Math.sqrt(Math.max(0, ARM * ARM - x * x));
        const te = A && A.G && A.G.E && s === A.sg ? (k - A.kc) * DT : 9, we = bk * smooth((te + 0.8) / 0.2) * (1 - smooth((te - 0.36) / 0.2)) /* サーブ：蹴り足側の腕はひじの向きも決める */, pk0 = perp(add(add(add(mul(up, -1), cr, s * 0.6), cf, -0.2), UP, A && A.type === 'fall' ? (A.X ? A.X.el : 1.4) * hw : 0), dn), pk = we > 0 ? perp(mix(pk0, this.gkey(A.G.E, k), we), dn) : pk0, pf = perp(sub(el, sh), dn), to = rol || Math.max(w0, hw) > 0.3 ? pk : pf; let pl = to; // 肘の向きは急に裏返らないよう、回す速さに上限をつけて追いかける
        if (!rol) { const o = perp(ep[si] || pf, dn), an = Math.atan2(dot(cross(o, to), dn), dot(o, to)); pl = spin(o, dn, clamp(an, -13 * DT, 13 * DT)); ep[si] = T || Math.abs(an) > 13 * DT ? pl : null; } else ep[si] = pk;
        if (A && A.X && y > 0.01) { const uP = perp(UP, dn), c = uP.y * y, q = (0.056 - sh.y - dn.y * x) / Math.max(c, 1e-3); if (c > 1e-3 && dot(pl, uP) < q) { const e = Math.min(1, q), o = cross(dn, uP); pl = add(mul(uP, e), o, (dot(pl, o) < 0 ? -1 : 1) * Math.sqrt(1 - e * e)); if (ep[si]) ep[si] = pl; } } // ひじが床に入らないよう、上へよける
        el = add(add(sh, dn, x), pl, y); }
      arms.push([sh, el, ha]);
    }
    const put = (n, v) => { const i = IDX[n]; this.cur[i] = v.x; this.cur[i + 1] = v.y; this.cur[i + 2] = v.z; };
    put('pel', pel); put('che', che); put('nec', nec); put('hea', hea); put('pelF', B.f); put('cheF', cf); put('heaF', hf); put('heaU', hu); { const e = arms[1], d = norm(sub(e[2], e[1])); put('palR', zw > 0 ? mix(cf, cross(d, palm(d, this.yaw)), smooth(zw * 2)) : cf); }
    ['L', 'R'].forEach((c, i) => { const F = this.feet[i], o = this.footOut(F), h = hips[i], ap = this.hipOut(F, h, knees[i], up, cf, cr), T = v => ap ? spin(v, cr, ap) : v, at = v => ap ? add(h, spin(sub(v, h), cr, ap)) : v; put('hip' + c, h); put('kne' + c, at(knees[i])); { const q = IDX['kne' + c], a = at(F.pos), g = this.legIn(F, h, at(knees[i]), a, T(o.a), T(o.u), B.f, B.r); F.kn = V(this.cur[q], this.cur[q + 1], this.cur[q + 2]); put('kne' + c, g[0]); put('ank' + c, a); put('a' + c, g[1]); put('u' + c, g[2]); } put('sho' + c, arms[i][0]); put('elb' + c, arms[i][1]); put('han' + c, arms[i][2]); });
    for (const F of this.feet) { F.vel = mul(sub(F.pos, F.prev), HZ); const l = len(F.vel); F.top = l; if (l > 20) F.vel = mul(F.vel, 20 / l); F.prev = { ...F.pos }; F.pd = F.prev; } this.knees = knees; this.hips = hips; this.nec = nec; this.pel = pel; this.shos = [arms[0][0], arms[1][0]];
  }
  solids() { const o = [['背中', this.pel, this.nec, 0.125, 0.45, mul(sub(this.shos[1], this.shos[0]), 0.4)], ['頭', this.heaP, this.heaP, HR, 0.5]]; for (const F of this.feet) { const c = add(F.pos, F.u, -AX), i = F.i; o.push(['足', add(c, F.a, HEEL), add(c, F.a, TOE), FR, 0.55], ['脚', this.knees[i], F.pos, 0.055, 0.5], ['脚', this.hips[i], this.knees[i], 0.08, 0.5]); } return o; } // ボールが当たる体の形
  gap(A) { return A.type === 'head' ? headGap(this.heaP, this.m.ball.p) : A.type === 'thigh' ? thighGap(this.hips[A.foot], this.knees[A.foot], this.m.ball.p) : footGap(this.feet[A.foot].pos, this.feet[A.foot].a, this.feet[A.foot].u, this.m.ball.p); }
  step() { this.old.set(this.cur); if (this.sq) this.sq *= 1 - 4.5 * DT; this.move(); this.legs(); this.pose(); this.ring.set(this.cur, (this.k % RING) * FRAME); }
}
// 空中の脚の形 [時刻(0=踏切, 1=当たる, 2=着地), [前, 上, 外]]
// 走りこみロール：お手本の動画から読み取った形。座標は [走る向き, 上, ネットから離れる向き]、時刻は 0=踏切, 1=当たる, 2=着地（負は踏切までの秒）
const SLIDEC = [1, V(-0.94, -0.06, -0.3), V(-0.02, 1, -0.04)];
const SLIDEO = [[-0.2, V(-0.1, 1, 0), V(0.8, 0, 0.55)], [-0.08, V(-0.38, 0.92, 0), V(0.85, 0.35, 0.42)], [0, V(-0.58, 0.81, 0), V(0.74, 0.54, 0.4)], [0.3, V(-0.8, 0.6, -0.06), V(0.52, 0.75, 0.36)], [0.62, V(-0.95, 0.2, -0.18), V(0.18, 0.96, 0.16)], SLIDEC, [1.3, V(-0.92, -0.34, -0.1), V(-0.2, 0.5, -0.84)], [1.6, V(-0.7, -0.58, 0.4), V(-0.1, -0.36, -0.92)], [1.85, V(-0.24, -0.58, 0.78), V(-0.02, -0.78, -0.62)]];
const SLIDEL = [[-0.3, [-0.5, -0.62, -0.08]], [-0.2, [-0.36, -0.6, -0.09]], [-0.15, [0.06, -0.6, -0.1]], [-0.1, [0.5, -0.34, -0.1]], [-0.05, [0.66, 0.06, -0.08]], [0, [0.65, 0.3, -0.08]], [0.25, [0.6, 0.38, -0.1]], [0.5, [0.7, 0.24, -0.12]], [0.75, [0.84, -0.02, -0.13]], [1, [0.89, -0.14, -0.1]], [1.2, [0.78, -0.1, 0.12]], [1.4, [0.5, 0.08, 0.42]], [1.7, [0.12, 0.42, 0.48]], [2, [-0.06, 0.68, 0.2]]];
const SLIDEK = [[0, [0.12, -0.86, 0.05]], [0.22, [0.03, -0.78, 0.06]], [0.42, [0.05, -0.5, 0.12]], [0.6, [0.24, -0.28, 0.17]], [0.72, [0.42, -0.06, 0.18]], [0.84, [0.42, 0.3, 0.13]], [1, [0.06, 0.87, 0.04]], [1.12, [-0.16, 0.68, -0.32]], [1.3, [-0.24, 0.32, -0.56]], [1.5, [-0.2, -0.1, -0.56]], [1.75, [-0.14, -0.52, -0.34]], [2, [-0.12, -0.7, -0.05]]];
const SLIDEB = [[-0.25, [0.1, -0.4, 0.2]], [0, [0.1, 0.46, 0.1]], [0.4, [0.36, 0.28, 0.15]], [0.65, [0.4, 0.14, 0.2]], [0.85, [0.3, -0.05, 0.35]], [1, [0, -0.1, 0.46]], [1.15, [-0.3, -0.05, 0.36]], [1.35, [-0.5, 0.02, 0.12]], [1.65, [-0.42, -0.08, 0.2]], [2, [-0.2, -0.4, 0.2]]]; // 蹴り足側の腕
const SLIDEA = [[-0.25, [-0.15, -0.42, 0.1]], [0, [-0.32, 0.05, -0.18]], [0.4, [-0.15, -0.32, -0.24]], [0.7, [0.12, -0.38, -0.2]], [1, [0.38, 0.05, -0.18]], [1.3, [0.42, -0.12, -0.16]], [1.6, [0.36, -0.36, -0.05]], [2, [0.2, -0.45, 0.1]]]; // 逆の腕
// ロール（正面ぎみのトス）：お手本の動画から読み取った形。座標は [逆の脚の側, 上, ネットから離れる向き]
const ROLLC = [1, V(-0.55, -0.1, -0.83), V(0, 1, -0.1)];
const ROLLO = [[-0.2, V(0, 1, -0.05), V(0, 0, 1)], [-0.08, V(-0.05, 0.92, -0.38), V(0.08, 0.38, 0.92)], [0, V(-0.1, 0.77, -0.63), V(0.1, 0.63, 0.77)], [0.3, V(-0.2, 0.5, -0.84), V(0.1, 0.86, 0.5)], [0.6, V(-0.4, 0.2, -0.89), V(0.06, 0.98, 0.2)], ROLLC, [1.18, V(-0.66, -0.32, -0.68), V(-0.02, 0.9, -0.42)], [1.36, V(-0.5, -0.56, -0.66), V(0.12, 0.72, -0.68)], [1.55, V(-0.44, -0.78, -0.44), V(0.38, 0.28, -0.88)], [1.75, V(-0.58, -0.8, -0.1), V(0.58, -0.32, -0.75)]];
const ROLLL = [[-0.26, [0, -0.6, -0.5]], [-0.17, [0.03, -0.44, -0.36]], [-0.12, [0.06, -0.5, -0.1]], [-0.07, [0.07, -0.5, 0.25]], [0, [0.13, -0.22, 0.54]], [0.25, [0.17, -0.16, 0.62]], [0.45, [0.2, -0.32, 0.52]], [0.75, [0.2, -0.46, 0.38]], [1, [0.12, -0.44, 0.33]], [1.18, [0.1, -0.34, 0.36]], [1.3, [0.4, -0.02, 0.32]], [1.42, [0.64, 0.36, 0.1]], [1.56, [0.63, 0.57, -0.03]], [1.75, [0.48, 0.7, -0.05]], [2, [0.22, 0.8, 0]]];
const ROLLK = [[0, [-0.08, -0.85, 0.1]], [0.28, [-0.12, -0.72, 0.2]], [0.45, [-0.22, -0.55, 0.32]], [0.6, [-0.27, -0.32, 0.4]], [0.73, [-0.28, 0.04, 0.34]], [0.85, [-0.17, 0.46, 0.4]], [1, [0, 0.87, 0.02]], [1.07, [0.05, 0.82, -0.28]], [1.18, [0.17, 0.7, -0.46]], [1.27, [0.36, 0.46, -0.54]], [1.375, [0.46, 0.08, -0.56]], [1.465, [0.47, -0.24, -0.52]], [1.6, [0.4, -0.46, -0.42]], [1.75, [0.33, -0.64, -0.3]], [2, [0.28, -0.79, -0.11]]];
const ROLLB = [[-0.26, [0, -0.45, 0.15]], [-0.14, [-0.12, -0.3, 0.2]], [-0.05, [0.04, 0.38, 0.2]], [0, [0.22, 0.42, 0.2]], [0.3, [0.28, 0.36, 0.22]], [0.6, [0.06, 0.3, 0.36]], [0.85, [-0.3, 0.18, 0.32]], [1, [-0.48, 0.14, 0.12]], [1.15, [-0.44, 0.22, 0.2]], [1.3, [-0.22, 0.08, 0.44]], [1.6, [-0.05, -0.3, 0.38]], [2, [-0.1, -0.5, 0.1]]]; // 蹴り足側の腕
const ROLLA = [[-0.26, [0.1, -0.4, 0.25]], [-0.12, [0.25, 0.1, 0.35]], [0, [0.36, 0.3, 0.15]], [0.4, [0.44, 0.17, 0.2]], [0.85, [0.38, 0.22, 0.2]], [1, [0.3, 0.36, 0.1]], [1.2, [0.26, 0.44, -0.05]], [1.32, [0.32, 0.2, -0.34]], [1.45, [0.38, -0.15, -0.34]], [1.65, [0.33, -0.4, -0.1]], [2, [0.1, -0.5, 0]]]; // 逆の腕
const ROLLR = [[0, [0.18, 0.79, 0]], [0.05, [0.05, 0.68, 0]], [0.1, [0.08, 0.44, -0.04]], [0.16, [0.34, 0.26, -0.13]], [0.24, [0.66, 0.06, -0.22]], [0.4, [0.62, -0.5, -0.22]]]; // 着地後の逆の脚
const ROLLG = [[0.12, [0.77, 3.98, 0.03, 0]], [0.24, [0.8, 4.2, 0.12, 0]], [0.36, [0.78, 4.64, 0.35, 0.08]], [0.48, [0.75, 5.16, 0.62, 0.32]], [0.62, [0.77, 5.62, 0.86, 0.72]], [0.8, [0.87, 2 * Math.PI, 1, 1]]]; // 着地後の [腰の高さ, 体の回転, 立つ位置への移動, 向き]
const FORM = { fall: { get O() { return FALLO; }, get C() { return FALLC; }, get L() { return FALLL; }, get K() { return FALLK; }, get A() { return FALLA; }, get B() { return FALLB; } }, roll: { O: ROLLO, C: ROLLC, L: ROLLL, K: ROLLK, A: ROLLA, B: ROLLB }, slide: { O: SLIDEO, C: SLIDEC, L: SLIDEL, K: SLIDEK, A: SLIDEA, B: SLIDEB } };
const SCISL = [[0, [0.4, -0.4, 0]], [0.5, [0.74, -0.1, 0.02]], [1, [0.5, -0.64, 0.02]], [1.4, [0.16, -0.82, 0.02]], [2, [0.04, -0.82, 0.03]]];
// 倒れ込みシザース：お手本の動画（味方の後ろからネットを見たカメラ）から読み取った形。lie(時刻, 蹴り足と反対側への倒れ, 体のねじれ)：ねじれは 0 = 胸がネットと反対, 90 = 蹴り足の側, 180 = ネット（度）
const lie = (t, a, b) => { const p = Math.PI / 180, x = Math.sin(a * p), y = Math.cos(a * p), s = Math.sin(b * p); return [t, V(x, y, 0), V(-y * s, x * s, Math.cos(b * p))]; };
const FALLC = lie(1, 18, 18);
const FALLO = [lie(-0.22, 0, 21), lie(-0.12, -4, 18), lie(0, 2, 26), lie(0.3, 6, 30), lie(0.55, 10, 27), lie(0.8, 15, 22), FALLC, lie(1.22, 18, 17), lie(1.42, 21, 26), lie(1.56, 25, 46), lie(1.68, 31, 75), lie(1.8, 38, 104), lie(1.9, 43, 125)];
const FALLE = [lie(0, 47, 139), lie(0.06, 50, 148), lie(0.12, 54, 159), lie(0.18, 58, 172), lie(0.24, 62, 185), lie(0.3, 64, 194), lie(0.42, 63, 195), lie(0.54, 51, 183), lie(0.68, 32, 166), lie(0.82, 12, 156), lie(1, 0, 152)]; // 着地してからの体の向き（秒）：ねじれ続けて、胸はネットと床のほう、背中は上を向く
const FALLT = [[-0.04, [0]], [0.06, [12]], [0.16, [32]], [0.26, [50]], [0.42, [50]], [0.58, [24]], [0.8, [0]]]; // 着地後、腰より先に回る肩の角度（度）
const FALLL = [[-0.24, [-0.035, -0.78, 0.035]], [-0.15, [-0.014, -0.42, 0.58]], [-0.067, [-0.12, 0.42, 0.6]], [0, [-0.17, 0.44, 0.62]], [0.16, [-0.09, 0.2, 0.75]], [0.34, [0.03, -0.05, 0.78]], [0.5, [0.13, -0.25, 0.7]], [0.64, [0.19, -0.44, 0.52]], [0.78, [0.22, -0.58, 0.34]], [1, [0.25, -0.7, 0.17]], [1.14, [0.2, -0.6, 0.12]], [1.32, [0.13, -0.56, 0.1]], [1.48, [0.07, -0.66, 0.08]], [1.64, [0, -0.77, 0.06]], [1.82, [-0.1, -0.79, 0.05]], [2, [-0.2, -0.73, 0.05]]];
const FALLK = [[0, [0.007, -0.86, 0.035]], [0.2, [0, -0.72, 0.02]], [0.36, [-0.05, -0.46, 0.18]], [0.47, [-0.12, -0.22, 0.3]], [0.58, [-0.18, 0.02, 0.38]], [0.67, [-0.23, 0.26, 0.54]], [0.76, [-0.28, 0.48, 0.52]], [0.86, [-0.35, 0.66, 0.3]], [1, [-0.449, 0.751, -0.196]], [1.11, [-0.53, 0.69, -0.24]], [1.22, [-0.63, 0.6, -0.24]], [1.34, [-0.74, 0.48, -0.22]], [1.46, [-0.82, 0.36, -0.2]], [1.58, [-0.84, 0.22, -0.2]], [1.7, [-0.8, 0.06, -0.22]], [1.82, [-0.7, -0.08, -0.25]], [1.92, [-0.61, -0.19, -0.26]], [2, [-0.55, -0.27, -0.26]]];
const FALLB = [[-0.25, [-0.1, -0.42, 0.15]], [0, [-0.32, 0.2, 0]], [0.3, [-0.28, -0.08, -0.2]], [0.6, [-0.1, -0.36, -0.36]], [0.8, [0.03, -0.43, -0.32]], [1, [0.06, -0.44, -0.31]], [1.25, [0.04, -0.44, -0.31]], [1.45, [-0.03, -0.46, -0.28]], [1.6, [-0.06, -0.48, -0.2]], [1.74, [0, -0.51, -0.14]], [1.87, [0.08, -0.51, -0.1]], [2, [0.17, -0.5, -0.08]]]; // 蹴り足側の腕：体の下を通して、倒れる先の床へ先に着く
const FALLA = [[-0.25, [0.1, -0.42, 0.2]], [-0.07, [0.035, 0.25, 0.389]], [0, [0.092, 0.42, 0.262]], [0.3, [0.106, 0.44, 0.247]], [0.6, [0.13, 0.42, 0.24]], [0.85, [0.08, 0.44, 0.18]], [1, [0.04, 0.47, 0.14]], [1.3, [0.03, 0.53, 0.02]], [1.6, [0.01, 0.52, 0]], [1.8, [-0.06, 0.48, -0.04]], [2, [-0.16, 0.36, -0.2]], [2.1, [-0.22, 0.2, -0.32]], [2.2, [-0.18, 0, -0.42]], [2.32, [-0.08, -0.22, -0.4]], [2.45, [0, -0.4, -0.28]], [2.6, [0.02, -0.5, -0.14]]]; // 逆の腕：高く上げたまま倒れ、胸の前（ネット側）を通って体の下へ回し、もう片方の手と同じ側に着く
const FALLG = [[0.12, [0.5, 0, -0.08, 0]], [0.18, [0.39, 0, -0.18, 0]], [0.24, [0.32, 0, -0.26, 0]], [0.32, [0.278, 0, -0.3, 0]], [0.42, [0.3, 0, -0.22, 0]], [0.56, [0.45, 0, 0.3, 0]], [0.7, [0.67, 0, 0.8, 0]], [0.84, [0.82, 0, 0.97, 0]], [1, [0.88, 0, 1, 0]]]; // 着地後の [腰の高さ, -, 立つ位置への移動, -]：足と両手で受けて低く沈み、手で押して足の上へ体を戻して立つ
const FALLZ = { lead: [-0.2, 0, 0.05], kick: [-0.3, 0, -0.2], h1: [0.78, 0.028, -0.04], h0: [0.5, 0.028, -0.22], ps: [-0.26, 0, -0.07] }; // 着地の場所：逆の足・蹴り足・蹴り足側の手・逆の手・立つ所
const SCISK = [[0, [-0.12, -0.84, 0]], [0.4, [-0.12, -0.62, 0.06]], [0.68, [0.3, -0.5, 0.14]], [1, [0.75, 0.23, 0.35]], [1.25, [0.84, 0.1, 0.15]], [1.6, [0.7, -0.4, 0.04]], [2, [0.36, -0.66, 0.05]]];
// 選手だけの形。sunback = 体を大きく横へ倒し、蹴り足を真上へ伸ばして打つシザース（お手本の動画を、後ろと横の2つの角度から読み取った形）。時刻と座標は倒れ込みシザースと同じ
// lieA(時刻, 倒れ, ねじれ, 頭の向き)：頭の向き = 倒れた頭が、ネットと平行（0）から、ネットと反対の側へ何度まわっているか
const lieA = (t, a, b, z) => { const [, u, f] = lie(t, a, b), q = z * Math.PI / 180, c = Math.cos(q), n = Math.sin(q), g = v => V(v.x * c - v.z * n, v.y, v.z * c + v.x * n); return [t, g(u), g(f)]; };
const SUNC = lieA(1, 56, 80, 2);
const STYLE = { sunback: { fall: {
  S: { ...SPK.fall, leg: 0.05, side: 0.04, yl: 0.3, foot: [-0.22, 0.02], twJ: 0.7, away: 0.4, face: [150, 240], vr: 1 }, C: SUNC,
  O: [lie(-0.26, 5, 34), lie(-0.16, 13, 36), lie(-0.08, 19, 38), lie(0, 24, 40), lie(0.2, 25, 43), lie(0.37, 29, 49), lie(0.5, 36, 55), lie(0.62, 40, 61), lie(0.75, 45, 67), lie(0.87, 50, 73), SUNC, lieA(1.12, 62, 90, 8), lieA(1.2, 68, 99, 13), lieA(1.3, 78, 114, 18), lieA(1.4, 85, 134, 22), lieA(1.52, 90, 156, 25), lieA(1.66, 92, 176, 29), lieA(1.8, 92, 188, 32), lieA(1.92, 89, 195, 35)],
  E: [lieA(0, 86, 198, 36), lieA(0.05, 83, 203, 37), lieA(0.1, 81, 209, 38), lieA(0.17, 82, 220, 41), lieA(0.25, 87, 233, 44), lieA(0.35, 88, 243, 44), lieA(0.42, 83, 248, 41), lieA(0.5, 71, 250, 35), lieA(0.58, 54, 249, 27), lieA(0.68, 32, 246, 16), lieA(0.8, 14, 242, 5), lie(1, 0, 240)],
  T: [[0, [0]], [1, [0]]],
  G: [[0.12, [0.19, 0, 0, 0]], [0.19, [0.28, 0, 0.01, 0]], [0.25, [0.4, 0, 0.05, 0]], [0.33, [0.51, 0, 0.22, 0]], [0.41, [0.58, 0, 0.48, 0]], [0.48, [0.65, 0, 0.66, 0]], [0.57, [0.71, 0, 0.78, 0]], [0.67, [0.8, 0, 0.92, 0]], [0.8, [0.87, 0, 1, 0]], [1, [0.88, 0, 1, 0]]], gs: 0,
  h1: [-0.17, 0.13, 0.4, 0.12], h0: [-0.13, 0.13, 0.42, 0.12], el: 0.5, // 手を床につく時間：[つき始め, かかる秒, はなし始め, かかる秒]
  Z: { lead: [-0.25, 0, -0.16], kick: [-0.24, 0, -0.365], kf: [-0.35, 0.8, -0.5], ku: [0.84, 0.25, 0.5], h1: [0.42, 0.028, 0.47], h0: [0.62, 0.028, 0.12], ps: [0.42, 0, -0.28] },
  W: { k: [{ t: [0.07, 0.19], to: [-0.66, 0, -0.22], up: 0.04, d: [1, 0, 0.1], h: 1.15 }, { t: [0.53, 0.74], up: 0.1 }], l: [{ t: [0.06, 0.39], p: [[0.06, [-0.25, 0, -0.16]], [0.1, [-0.41, 0.1, -0.1]], [0.15, [-0.56, 0.27, -0.06]], [0.2, [-0.5, 0.33, -0.15]], [0.255, [-0.26, 0.28, -0.3]], [0.315, [0, 0.16, -0.4]], [0.39, [0.22, 0, -0.4]]] }] }, // 着地：逆の脚はひざを山の形に立て、蹴り脚は床に寝かせて、その山の下から足先だけ裏へ出す。そのあと逆の足を上げて体の下へ引き寄せ、最後に蹴り足も寄せて立つ
  L: [[-0.3, [-0.3, -0.76, 0.06]], [-0.22, [-0.52, -0.5, 0.12]], [-0.15, [-0.6, -0.06, 0.14]], [-0.08, [-0.62, 0.2, 0.14]], [0, [-0.62, 0.28, 0.15]], [0.12, [-0.67, 0.18, 0.18]], [0.25, [-0.72, 0.09, 0.22]], [0.37, [-0.76, -0.03, 0.24]], [0.5, [-0.77, -0.2, 0.23]], [0.63, [-0.68, -0.36, 0.18]], [0.8, [-0.49, -0.45, 0.08]], [0.93, [-0.42, -0.4, 0]], [1, [-0.44, -0.35, -0.03]], [1.1, [-0.64, -0.23, -0.1]], [1.18, [-0.79, -0.07, -0.1]], [1.28, [-0.84, 0.08, -0.08]], [1.38, [-0.84, 0.14, -0.04]], [1.48, [-0.83, 0.15, 0]], [1.58, [-0.76, 0.12, 0.02]], [1.7, [-0.59, 0.05, -0.02]], [1.85, [-0.42, -0.09, -0.12]], [2, [-0.31, -0.21, -0.18]]], // 逆の脚：踏み切りで前へ上げ、当たるときはひざを曲げて下、そのあと横へまっすぐ流れて、両脚をそろえて着く
  K: [[0, [-0.22, -0.82, 0]], [0.15, [-0.33, -0.68, -0.05]], [0.3, [-0.45, -0.4, -0.14]], [0.42, [-0.49, -0.16, -0.18]], [0.52, [-0.47, 0, -0.18]], [0.6, [-0.42, 0.14, -0.16]], [0.675, [-0.39, 0.38, -0.12]], [0.74, [-0.34, 0.58, -0.09]], [0.81, [-0.26, 0.73, -0.06]], [0.88, [-0.15, 0.83, -0.05]], [0.95, [-0.06, 0.86, -0.05]], [1, [-0.03, 0.86, -0.06]], [1.06, [-0.1, 0.84, -0.17]], [1.13, [-0.22, 0.78, -0.26]], [1.25, [-0.38, 0.7, -0.31]], [1.38, [-0.52, 0.58, -0.33]], [1.48, [-0.58, 0.42, -0.36]], [1.58, [-0.54, 0.21, -0.39]], [1.7, [-0.41, 0.03, -0.4]], [1.85, [-0.32, -0.12, -0.39]], [2, [-0.3, -0.21, -0.38]]],
  Q: [[0, [-1, 0.3, 0]], [0.2, [-1, 0.3, -0.05]], [0.3, [-0.8, 0.6, -0.12]], [0.4, [-0.4, 1, -0.2]], [0.5, [-0.05, 1, -0.35]], [0.6, [-0.05, 0.85, -0.65]], [0.7, [-0.3, 0.45, -0.95]], [0.8, [-0.75, 0.1, -0.7]], [0.9, [-1, 0, -0.25]], [1, [-1, 0, 0]]], // 蹴り脚のひざの向き：上 → 外（ネット側） → 前
  B: [[-0.26, [-0.15, -0.36, 0.25]], [-0.21, [-0.3, -0.16, 0.33]], [-0.16, [-0.38, 0.12, 0.26]], [-0.11, [-0.27, 0.36, 0.17]], [-0.07, [-0.14, 0.44, 0.09]], [-0.035, [-0.13, 0.45, 0.02]], [0, [-0.19, 0.43, -0.03]], [0.14, [-0.32, 0.36, -0.1]], [0.3, [-0.42, 0.18, -0.2]], [0.45, [-0.46, -0.02, -0.22]], [0.6, [-0.38, -0.06, -0.36]], [0.78, [-0.28, 0.02, -0.44]], [0.9, [-0.25, 0.1, -0.42]], [1, [-0.22, 0.2, -0.35]], [1.08, [-0.14, 0.31, -0.23]], [1.15, [-0.03, 0.42, -0.21]], [1.22, [0.11, 0.39, -0.24]], [1.3, [0.31, 0.21, -0.28]], [1.38, [0.42, -0.02, -0.25]], [1.47, [0.38, -0.26, -0.15]], [1.57, [0.27, -0.42, -0.02]], [1.7, [0.14, -0.5, 0.05]], [1.85, [0.08, -0.5, 0.08]], [2, [0.06, -0.45, 0.1]]], // 蹴り足側の腕：踏み切りで真上 → ネット側へ開いて下 → 当たるとき前へ出し、すぐ上へ → 頭の前を通って、先に床へ
  A: [[-0.26, [0.05, -0.44, 0.18]], [-0.2, [0.1, -0.43, 0.15]], [-0.15, [0.22, -0.35, 0.22]], [-0.11, [0.28, -0.22, 0.32]], [-0.07, [0.21, -0.12, 0.43]], [-0.035, [0.12, 0, 0.5]], [0, [0.04, 0.07, 0.52]], [0.09, [-0.05, 0.14, 0.51]], [0.19, [-0.2, 0.26, 0.42]], [0.3, [-0.39, 0.32, 0.17]], [0.42, [-0.43, 0.32, 0.07]], [0.54, [-0.49, 0.22, 0.07]], [0.67, [-0.52, 0.13, 0.06]], [0.83, [-0.53, 0.05, 0.05]], [1, [-0.53, 0.02, 0.04]], [1.08, [-0.5, 0.14, 0.04]], [1.15, [-0.42, 0.31, 0.04]], [1.22, [-0.32, 0.42, 0.04]], [1.3, [-0.2, 0.48, 0.02]], [1.38, [-0.07, 0.5, -0.01]], [1.47, [0.03, 0.5, -0.04]], [1.55, [0.13, 0.46, -0.09]], [1.63, [0.29, 0.34, -0.21]], [1.71, [0.4, 0.09, -0.27]], [1.79, [0.36, -0.2, -0.26]], [1.88, [0.22, -0.43, -0.15]], [2, [0.15, -0.49, -0.05]]], // 逆の腕：顔の前を通って上へ伸ばし、当たるときは蹴り足のほうへ水平にまっすぐ。そのあと真上まで上げ、もう一方の手のすぐあとに床へ
} } };
const HEADK = [[0, [-0.03, -0.86, 0.02]], [0.6, [-0.16, -0.72, 0.04]], [1, [-0.14, -0.74, 0.04]], [2, [0.02, -0.8, 0.05]]];
// 足ブロック：お手本の動画から読み取った形。座標は [走る向き, 上, ネットへ近づく向き]。ネット側の脚を前へ高く上げ、上体はネットから離れる側へ倒す
const FBLK = {
  O: [[-0.2, UP, V(1, 0, 0)], [0, V(-0.1, 0.96, -0.12), V(1, 0.1, 0)], [0.45, V(-0.2, 0.86, -0.4), V(1, 0.1, -0.05)], [0.85, V(-0.2, 0.78, -0.58), V(0.98, 0.1, -0.1)], [1.35, V(-0.14, 0.8, -0.55), V(0.98, 0.06, -0.1)], [1.75, V(0.02, 0.92, -0.28), V(1, 0, -0.05)], [2, V(0.08, 1, -0.04), V(1, 0, 0)]],
  K: [[-0.24, [-0.3, -0.76, 0.08]], [-0.12, [0.05, -0.6, 0.1]], [0, [0.5, -0.1, 0.08]], [0.3, [0.62, 0.42, -0.02]], [0.6, [0.6, 0.58, -0.1]], [1.4, [0.6, 0.58, -0.12]], [1.7, [0.62, 0.48, -0.08]], [1.88, [0.68, 0.28, -0.02]], [2, [0.7, 0.08, 0.02]]],
  L: [[0, [-0.02, -0.86, 0]], [0.35, [-0.1, -0.74, 0]], [0.75, [-0.2, -0.48, 0.1]], [1.35, [-0.18, -0.48, 0.1]], [1.7, [-0.06, -0.74, 0.04]], [2, [0, -0.79, 0]]],
  A: [[-0.22, [0.1, -0.42, -0.1]], [0, [0.25, 0.25, -0.05]], [0.4, [0.32, 0, 0.06]], [0.8, [0.3, -0.26, 0.18]], [1.4, [0.3, -0.28, 0.18]], [1.8, [0.2, -0.35, 0]], [2, [0.12, -0.42, -0.12]]], B: [[-0.22, [-0.1, -0.42, 0.15]], [0, [0.2, 0.3, 0.2]], [0.4, [0.3, 0.05, 0.15]], [0.8, [0.32, -0.3, 0.02]], [1.4, [0.32, -0.3, 0.02]], [1.8, [0.2, -0.35, 0.15]], [2, [0.1, -0.42, 0.18]]],
};
const BACKL = [[0, [0, -0.86, 0]], [0.8, [0.03, -0.81, 0.03]], [1.3, [0.03, -0.81, 0.03]], [2, [0.02, -0.8, 0.05]]], BACKK = [[0, [0, -0.86, 0]], [0.7, [0.13, -0.74, 0.04]], [1.3, [0.13, -0.74, 0.04]], [2, [0.02, -0.8, 0.05]]];

// サーブの球を投げる人：お手本の動画から読み取った形。右手の手のひらに乗せ、腰を落として、腕を伸ばしたまま下から振り上げる。左手は下ろしたまま
// 時刻は手を離すまでの秒（しゃがみ切った所が -0.5）。D=しゃがみの深さ、S=上体の前と右への傾き、H=[腕の角度（真下が 0、前が 90）, 肩から手までの長さ, 外への開き]、O=左手の開きと引き
const palm = (d, yaw) => { const n = cross(rightOf(dirOf(yaw)), d), l = len(n); return l > 0.05 ? mul(n, 1 / l) : UP; }, cup = (w, el, yaw) => { // ボールを乗せた手：腕を下げているほど手首を深く曲げて下から支え、振り上げるにつれて伸ばす。hd=手の向き、n=手のひらの向き、c=ボールの中心
  const d = norm(sub(w, el)), n0 = palm(d, yaw), e = Math.atan2(dot(d, dirOf(yaw)), -d.y), q = CUP * (1 - smooth(clamp(e / 1.5, 0, 1))), hd = add(mul(d, Math.cos(q)), n0, Math.sin(q)), n = add(mul(n0, Math.cos(q)), d, -Math.sin(q)); return { hd, n, c: add(add(w, hd, 0.098), n, 0.084) }; }, CUP = 0.95, TH0 = -0.5, THROW = {
  D: [[-0.5, [1]], [-0.4, [0.95]], [-0.3, [0.76]], [-0.2, [0.46]], [-0.15, [0.29]], [-0.1, [0.15]], [-0.05, [0.05]], [0, [0]], [0.1, [0]]],
  S: [[-0.5, [0.84, 0.3]], [-0.35, [0.7, 0.26]], [-0.2, [0.38, 0.16]], [-0.1, [0.18, 0.08]], [0, [0.04, 0.02]], [0.1, [-0.06, 0]], [0.25, [-0.06, 0]], [0.6, [0, 0]]],
  H: [[-0.5, [6, 0.535, 0.07]], [-0.3, [0, 0.535, 0.07]], [-0.2, [2, 0.535, 0.06]], [-0.15, [8, 0.53, 0.05]], [-0.1, [22, 0.525, 0.03]], [-0.05, [44, 0.52, 0.01]], [0, [75, 0.535, 0]], [0.05, [104, 0.54, -0.02]], [0.1, [116, 0.51, -0.03]], [0.16, [118, 0.47, -0.05]], [0.23, [114, 0.42, -0.08]], [0.32, [90, 0.35, -0.14]], [0.42, [58, 0.36, -0.13]], [0.52, [28, 0.44, -0.05]], [0.65, [10, 0.5, 0.03]]],
  O: [[-0.5, [0.17, 0.07]], [-0.25, [0.2, 0.12]], [-0.08, [0.22, 0.17]], [0.05, [0.19, 0.14]], [0.25, [0.13, 0.05]], [0.5, [0.1, 0]]],
}, THS = { S: [0.03, 0], H: [36, 0.46, 0.02], O: [0.1, 0.01] };

// ================= 試合 =================
// 人の打球は押し方で決まる：ため（0〜1）が lo より小さいとネット、hi より大きいと奥へ、矢印で外へ出しすぎると横へ外れる
const FILL = 0.8, SZONE = { lo: 0.28, hi: 0.8 }, DZONE = { lo: 0.44, hi: 0.64 }; // DZONE = フェイントサーブ（ふつうのサーブより狭い）
function aimStep(o, s, dt) { // 矢印を押しているあいだ、ねらいが動く。端の手前からはゆっくりになり、押し続けるとラインの外へ出る
  const z = o.az || 0, outward = s.z * z > 0 && Math.abs(z) > 0.9; o.ax = clamp((o.ax || 0) + s.x * dt * 3, -1, 1); o.az = clamp(z + s.z * dt * (outward ? 0.65 : 3), -1.35, 1.35);
}
const RWIN = { lo: 0.115, hi: 0.42, at: 0.25 }; // 足に来る何秒前に押せばよいか。at = いちばん正確に上がる所（輪が閉じる瞬間）。hi は蹴りの動きの自然な長さで、速いアタックなら打たれる瞬間に押しても間に合う
const LATE = 0.088; // 自分で押すレシーブで、押してから足が当たるまでの最短（秒）
const BLATE = 0.1; // あなたのブロックを、おそい側へ何秒ぶん広く受け付けるか
const LOWT = { thigh: 1, head: 1 }, LUCK = 0.1, snug = c => !!c && c.slack > 0.04; // もも・頭のトスは低くしか上がらず、次は返球になる。LUCK = それでも打てる高さに上がる割合
const JOB = [{ A: 0, S: 0, T: 0 }, { A: 0.5, S: 0.2, T: -0.55 }, { A: -0.3, S: 0.5, T: 0.1 }]; // 何本目をだれが触りやすいか：2本目は基本トサー、3本目は基本アタッカー。間に合わなければ、ほかの人が触る
const RAD = Math.PI / 180, FACE0 = [0], FACE = [0, 0.8, -0.8, 1.6, -1.6, 2.4, -2.4, Math.PI]; // トスのときに試す体の向き（ネット正面からの角度）
// 助走：受けてからトスまで余裕があるとき、ボールを見ながら外へふくらみ、低くためてから切り返して入る。お手本の動画から読み取った形。時刻はトスの瞬間が 0（秒）
const APR = { t0: -1.09, load: 0.4, x0: 3.6, x1: 2.6, // x0 = サーブを待つときの、ネットからの距離（お手本は約3.6m）。x1 = ラリー中に下がる所
  P: [[-1.09, [0, 0]], [-0.72, [0.4, 0.11]], [-0.45, [0.48, 0.2]], [-0.15, [0.9, 0.56]], [0.08, [1, 0.85]], [0.25, [0.97, 1]], [0.4, [0.94, 1]]], // [外へ, ネットへ] どこまで進んだか
  F: [[0, -1.02, -0.77, -0.1, 0.2], [1, -0.79, -0.62, 0.1, -0.32], [0, -0.47, -0.3, 0.2, 0.05], [1, -0.31, -0.14, 0.02, -0.42], [0, -0.02, 0.11, 0.24, 0.16], [1, 0.09, 0.25, -0.27, -0.3]], // 足：[1=ネット側の足, 上げる, 着く, 体から外へ, 体からネットと反対へ]（最初の1歩は、もう片方の足に当たらないようにずらす）
  Y: [[-1.09, [0]], [-0.6, [0]], [-0.1, [28]], [0.25, [38]], [0.4, [38]]], // 体の向き：内向きから、ネットと反対へ何度
  Q: [[-1.09, [0.03]], [-0.72, [0.13]], [-0.3, [0.16]], [0.08, [0.26]], [0.25, [0.37]], [0.4, [0.37]]] }; // 沈みこみ
const WIDE = 1.05; // アタッカーからこれより遠いトスは、走りこみロールで打つ
const LEVELS = [{ name: 'やさしい', serve: 11.5, spike: 14, err: 0.75, miss: 0.16, block: 0.3, sure: 0.2, read: 0.24, dodge: 0.25, feint: 0.25, cover: 0.08, dink: 0.12, fool: 0.62, rz: 0.12 }, { name: 'ふつう', serve: 14, spike: 17.5, err: 0.5, miss: 0.07, block: 0.42, sure: 0.32, read: 0.16, dodge: 0.55, feint: 0.35, cover: 0.12, dink: 0.2, fool: 0.48, rz: 0.1 }, { name: 'つよい', serve: 17, spike: 21.5, err: 0.32, miss: 0.03, block: 0.6, sure: 0.4, read: 0.09, dodge: 0.8, feint: 0.45, cover: 0.2, dink: 0.28, fool: 0.34, rz: 0.08 }];
class Match {
  constructor(o = {}) {
    this.k = 0; this.seed = o.seed || 11; this.level = o.level ?? 0; this.human = !!o.human; this.assist = o.assist !== false; this.manual = this.human && o.manual !== false; /* レシーブは自分で押す（位置には自動で入る） */ this.drill = o.drill || null; this.bench = ['serve', 'spike', 'toss'].includes(this.drill); this.feed = ['spike', 'toss', 'block'].includes(this.drill); /* 練習：bench=相手は外で待つ、feed=手で投げた球から始める */ this.events = []; this.ball = newBall(V(-1, 1, 0)); this.path = null; this.score = [0, 0]; this.first = 0; this.server = 0; this.phase = 'set'; this.t = 0; this.touch = { side: 0, n: 0, last: null };
    this.team = [0, 1].map(s => [0, 1, 2].map(r => new Player(this, s ? 1 : -1, r))); this.all = [...this.team[0], ...this.team[1]]; this.stick = V(); this.dash = false; this.arm = null; this.charge = 0; this.user = this.team[0][0]; this.bring = new Float32Array(7 * RING); this.bcur = new Float32Array(7); this.bold = new Float32Array(7); this.stats = { hits: 0, miss: 0, gap: 0, rally: 0, best: 0, n: 0 }; this.newPoint();
  }
  rnd() { let t = this.seed = (this.seed + 0x6D2B79F5) | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  gauss() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.15; }
  predict(n) { if (!this.path) this.path = { k: this.k, a: [copyBall(this.ball)] }; const P = this.path, i = this.k - P.k + n; while (P.a.length <= i) { const c = copyBall(P.a[P.a.length - 1]); ballStep(c, false, this.over0); P.a.push(c); } return P.a[i]; }
  wob(v, el, az) { // 打ち出しの角度のぶれ：下へぶれればネット、上へぶれれば奥、横へぶれればサイドを外す
    const h = Math.hypot(v.x, v.z), l = Math.hypot(h, v.y), a = Math.atan2(v.y, h) + el, b = Math.atan2(v.z, v.x) + az; return V(l * Math.cos(a) * Math.cos(b), l * Math.sin(a), l * Math.cos(a) * Math.sin(b)); }
  velAt(k) { return this.predict(k - this.k).v; }
  landing() { for (let n = 0; n < 900; n++) { const b = this.predict(n); if (b.floor) return { n, x: b.floor.x, z: b.floor.z }; } return null; }
  isOut(l) { return Math.abs(l.x) > CL + R || Math.abs(l.z) > CW + R; }
  lvl(side) { const L = side && 1 ? LEVELS[this.level] : LEVELS[1]; return this.drill === 'block' && side ? { ...L, feint: 0, dodge: 0, spike: 13.5 } : L; } // ブロックの練習では、相手はまっすぐ打ってくる
  // --- 1 点ごとの準備 ---
  newPoint() {
    this.pre = this.rq = null; if (this.drill) this.server = ['recv', 'dig', 'block'].includes(this.drill) ? 1 : 0; this.lob = null; this.qt = null; this.sv = null; this.tried = null; this.hop = 0; this.phase = 'set'; this.t = 0; this.touch = { side: this.server, n: 0, last: null }; this.next = null; this.arm = null; this.charge = 0; this.offBlk = false; this.stats.rally = 0; const s = this.server, sd = s ? 1 : -1;
    this.feeder = this.man(s, 'A'); this.srv = this.team[s][0]; this.user = s === 0 ? this.team[0][0] : this.team[0][0];
    this.team[s].forEach((p, i) => this.go(p, [V(sd * (SERVE_X - 0.14), 0, -0.1), V(sd * 0.75, 0, -2.45), V(sd * 0.75, 0, 2.45)][i], 3.2)); this.home(1 - s);
    if (this.feed) { this.feeder = this.team[s][0]; const T = this.srv = this.man(s, 'T'), A = this.man(s, 'A'); this.go(this.feeder, V(sd * 4.3, 0, 0), 3.2); this.go(T, V(sd * 1.95, 0, Math.sign(T.role === 1 ? -1 : 1) * 1.0), 3.2); this.go(A, V(sd * 2.1, 0, Math.sign(A.role === 1 ? -1 : 1) * 1.2), 3.2); if (s === 0) this.user = A; }
    this.feeder.tz = { w: 0, c: 0, s: 0, r: null }; this.wind = false; this.ball = newBall(this.held()); this.path = null;
  }
  nextSet(s) { this.score = [0, 0]; this.over = this.final = false; this.ring = null; this.server = s; this.released = false; this.newPoint(); } // 同じ試合のまま、次のセットへ
  huddle(p) { // 勝ったチームの輪。道が交差しない並びを選び、味方に近づきすぎたらよける
    const T = this.all.filter(q => q.side === p.side), cx = p.side * 2.9; if (!this.ring) { let best = 1e9; for (let r = 0; r < 12; r++) for (const o of [[0, 1, 2], [0, 2, 1]]) { const c = o.map(i => { const a = (i * 2.0944) + r * 0.5236; return { x: cx + 0.66 * Math.cos(a), z: 0.66 * Math.sin(a) }; }), d = T.reduce((n, q, i) => n + (q.p.x - c[i].x) ** 2 + (q.p.z - c[i].z) ** 2, 0); if (d < best) { best = d; this.ring = c; } } }
    const g = this.ring[T.indexOf(p)]; let x = g.x, z = g.z; for (const q of T) if (q !== p) { const dx = p.p.x - q.p.x, dz = p.p.z - q.p.z, d = Math.hypot(dx, dz) || 0.01, u = clamp((0.95 - d) / 0.4, 0, 1); x += (dx / d + 0.6 * dz / d) * u * 0.5; z += (dz / d - 0.6 * dx / d) * u * 0.5; }
    p.goal = { x, y: 0, z, top: 2.6 }; p.faceT = yawOf(V(cx - p.p.x, 0, -p.p.z)); p.sq = Math.max(p.sq || 0, 0.16 * smooth((Math.cos(2 * Math.PI * (this.t / 1.5)) - 0.2) / 0.8) * smooth((this.t - 2) / 0.6));
  }
  dinkSpot(o) { // フェイントサーブの落ちる所：緑で離せば、引くほどネットの近く、引かないと奥へ浮く。緑を過ぎたら必ずエンドラインの外まで飛ぶ
    const p = o.power, b = clamp(-(o.ax || 0) / 0.75, 0, 1), over = clamp((p - DZONE.hi) / (1 - DZONE.hi), 0, 1), x = p > DZONE.hi ? CL + 0.55 + over * 0.9 : lerp(3.3, 1.12, smooth(b)) + Math.max(0, o.ax || 0) * 1.6, z = (o.az || 0) * 2; return { x, z, out: x > CL + R || Math.abs(z) > CW + R, short: x < 1.75 };
  }
  dinkOver(B, v, hum, L, e, mis) { // フェイントサーブの軌道：ネットの上を、いちばん低い山なりで越える
    const sd = B.x > 0 ? 1 : -1; let q, p = v.power; if (hum) q = this.dinkSpot(v); else { const er = this.drill === 'recv' ? 0.35 : L.err; q = { x: clamp(1.25 + e[0] * er * 0.7, 0.85, 2.8), z: clamp(v.az * 1.5 + e[1] * er * 0.6, -2.5, 2.5) }; p = this.drill !== 'recv' && mis[0] < 0.06 + 0.16 * L.err ? DZONE.lo * mis[1] : 0.5; }
    if (p < DZONE.lo) { const u = (DZONE.lo - p) / DZONE.lo, y = netTop(0) + lerp(-0.07, -0.42, u), z = B.z + (q.z - B.z) * 0.8; return solveTo(B, V(0, y, z), 0.8); } // ため不足：緑の手前で離したら、必ずネットにかかる
    const to = V(-sd * q.x, R, q.z); let T = arcTime(B.y, R, B.y + (q.out ? 1.3 : 0.2)), w = solveTo(B, to, T); for (let i = 0; i < 40 && this.overNet(B, w) < netTop(0) + R + 0.17; i++) { T += 0.025; w = solveTo(B, to, T); } return w;
  }
  timing() { const Q = this.qt; return Q ? (this.k - Q.k0) / Q.n : null; } // フェイントサーブを受けるタイミング：0 = 打たれた瞬間、1 = 床に落ちる瞬間
  finish(ok, why) { this.phase = 'dead'; this.t = 0; this.won = ok ? 0 : 1; this.next = null; this.arm = null; this.blk = null; this.solo = null; this.events.push({ t: 'rep', ok, why }); } // 練習の1本を区切る
  man(s, job) { return this.team[s].find(p => p.job === job); }
  go(p, g, top) { p.goal = { ...g, top }; }
  home(s, def) { const sd = s ? 1 : -1; if (this.bench && s) { this.team[1].forEach((p, i) => this.go(p, V(8.6, 0, [0, -1.5, 1.5][i]), 4)); return; } const P = def ? [[4.7, 0], [3.6, -1.7], [3.6, 1.7]] : [[4.4, 0], [2.7, -1.75], [2.7, 1.75]]; this.team[s].forEach((p, i) => { if (p !== this.next?.p) this.go(p, V(sd * (!def && p.job === 'A' ? this.plainRun ? 2.25 : APR.x0 : P[i][0]), 0, P[i][1]), p === this.srv && this.k - this.kServe < 2.4 * HZ ? 3.2 : 4.4); }); } // サーブを待つとき、アタッカーは後ろに構えて、助走の前後の距離をとる
  held() { // 投げる人の右の手のひらに乗ったボールの中心
    const c = this.feeder.cur, g = n => { const i = IDX[n]; return V(c[i], c[i + 1], c[i + 2]); }; return cup(g('hanR'), g('elbR'), this.feeder.yaw).c; }
  serveSpot() { const sd = this.server ? 1 : -1, f = V(-sd, 0, 0), out = rightOf(f), c = V(sd * SERVE_X, 0, -0.1); return add(add(add(c, f, 0.54), out, 0.18), UP, 1.93); }
  startServe(power, ax, az, feint) { if (this.phase !== 'hold') return; this.phase = 'throw'; this.t = 0; this.sv = { power, ax, az, feint: !!feint }; }
  // --- 毎ステップ ---
  step() {
    this.k++; this.t += DT; this.bold.set(this.bcur);
    const b = this.ball, f0 = b.floor, n0 = b.net, x0 = b.p.x;
    if (this.phase === 'set' || this.phase === 'hold' || (this.phase === 'throw' && !this.released)) { b.p = this.held(); b.v = V(); this.path = null; } else { ballStep(b); rollBall(b); }
    if (b.net && b.net !== n0) this.events.push({ t: 'net', p: { ...b.p }, v: b.net });
    this.flow(); this.think(); for (const p of this.all) { p.look = this.phase === 'dead' && this.t > 0.8 ? V(p.side * -3, 1.5, 0) : b.p; p.step(); }
    this.contacts(); if (this.phase === 'set' || this.phase === 'hold' || (this.phase === 'throw' && !this.released)) b.p = this.held();
    if (b.floor && !f0) { this.events.push({ t: 'floor', p: b.floor }); if (this.phase === 'rally' || this.phase === 'throw') this.judge(); }
    if (this.phase === 'rally' && x0 * b.p.x < 0 && (Math.abs(b.p.z) > CW + 0.05 || b.p.y < netTop(b.p.z) - NETD)) this.point(this.lastSide, 'under');
    if (this.cord && this.phase === 'rally' && x0 * b.p.x < 0 && Math.sign(b.p.x) !== (this.lastSide ? 1 : -1)) { this.cord = 0; this.events.push({ t: 'netin', side: this.lastSide, serve: this.lastHit === 'serve' || this.lastHit === 'dink' }); }
    const c = this.bcur; c[0] = b.p.x; c[1] = b.p.y; c[2] = b.p.z; c.set(b.q, 3); this.bring.set(c, (this.k % RING) * 7);
  }
  flow() {
    const S = this.server, F = this.feeder, near = p => !p.goal || hlen(sub(p.goal, p.p)) < 0.14;
    for (const p of this.all) { p.ready += ((this.phase === 'rally' || this.phase === 'throw' ? 1 : 0.25) - p.ready) * 5 * DT; if (this.phase !== 'dead') p.cheer *= 1 - 6 * DT; { const on = p === this.srv && ((this.phase === 'hold' && this.t > 0.25) || (this.phase === 'throw' && !this.released && !(F.tz && F.tz.r > -0.15 && F.tz.r !== null))); p.sig = (p.sig || 0) + ((on ? 1 : 0) - (p.sig || 0)) * (on ? 4 : 5) * DT; } }
    const sd = S ? 1 : -1, face = p => { p.faceT = p === F ? yawOf(flat(sub(this.srv.p, p.p))) : yawOf(flat(sub(this.phase === 'rally' ? this.ball.p : V(-p.side, 0, p.p.z * 0.5), p.p))); };
    if (this.phase !== 'rally' && this.phase !== 'dead') for (const p of this.all) face(p);
    if (this.phase === 'set' && this.t > 0.7 && this.all.every(near) || (this.phase === 'set' && this.t > 4)) { this.phase = 'hold'; this.t = 0; this.events.push({ t: 'hold', side: S }); }
    const z = F.tz; if (z) { // 投げる人：サーバーの準備に合わせて腰を落とし、投げ上げ、腕を下ろす
      const go = this.phase === 'throw' ? 1 / 0.34 : this.phase === 'hold' && (this.human && S === 0 && !this.feed ? this.wind : this.t > 0.12) ? 1 / 0.6 : z.c > 0 ? -1 / 0.6 : 0; z.w += clamp((z.r > 0.5 ? 0 : 1) - z.w, -DT / 0.3, DT / 0.3); z.s += (go - z.s) * 14 * DT; if (z.r === null) { z.c = clamp(z.c + z.s * DT, 0, 1); if (z.c === 1 && this.phase === 'throw') z.r = TH0; } else z.r += DT; if (z.r > 0.5 && z.w <= 0) F.tz = null; }
    if (this.phase === 'hold') { if (!this.feed) this.srv.faceT = yawOf(V(-sd * 0.3, 0, -sd * 0.95)); if (this.t > (this.feed ? 0.5 : 0.8) && (this.feed || !(this.human && S === 0))) { const L = this.lvl(S); this.startServe(clamp(0.45 + this.gauss() * 0.3, 0.1, 0.85), this.rnd() * 2 - 1, this.rnd() * 2 - 1, this.drill === 'recv' || (!this.drill && this.rnd() < L.dink)); } }
    if (this.phase === 'throw' && !this.released) { // 手で投げ上げる
      if (!this.feed) this.srv.faceT = yawOf(V(-sd * 0.3, 0, -sd * 0.95));
      const h = this.held(), v = this.hp ? sub(h, this.hp) : V(); this.hp = h; if (z && z.r !== null && z.r >= 0) { this.hp = null; this.released = true; const from = add(h, v), to = this.feed ? V(this.srv.p.x + sd * 0.15, 0.85, this.srv.p.z * 0.9) : this.serveSpot(); this.ball.p = from; this.ball.floor = null; const T = arcTime(from.y, to.y, 3.0); this.ball.v = solveTo(from, to, T); this.ball.w = V(3, 0, 2); this.path = null; this.kServe = this.k + Math.round(T * HZ);
        if (this.feed) { this.phase = 'rally'; this.t = 0; this.touch = { side: S, n: 1, last: F }; this.held0 = { ...this.touch }; this.lastSide = S; this.lastHit = 'throw'; this.over0 = false; this.hitBy = F; this.hitK = this.k; this.setter = null; this.assign(); } } // 練習：2本目（トス）から始める
    }
    if (this.phase === 'throw' && !this.feed && this.released && !this.srv.act && this.kServe - this.k <= LOCK.serve * HZ) {
      const s = this.srv, n = this.kServe - this.k, B = this.predict(n).p, f = V(-sd, 0, 0), hum = this.human && S === 0, L = this.lvl(S), get = () => this.sv, e = [this.gauss(), this.gauss(), this.gauss()], mis = [this.rnd(), this.rnd(), this.rnd()];
      s.begin('serve', n, B, 1, yawOf(f), P => { const v = get(); if (v.feint) return this.dinkOver(P, v, hum, L, e, mis); if (hum) { const q = this.aimSpot(v, SZONE, true); return this.low(P, solveOver(P, V(-sd * q.x, R, q.z), (12.5 + v.power * 6.5) * s.ab.srv, 0.08 - 0.05 * this.deep()), v.power, SZONE); } const er = L.err; return this.slip(P, solveOver(P, V(-sd * clamp(4.7 + v.ax * 1.4 + e[0] * er, 1.5, 9), R, clamp(v.az, -1, 1) * 2.3 + e[1] * er), (L.serve * 0.86 + v.power * 6.5) * s.ab.srv, 0.08), 0.04 + 0.12 * L.err + 0.07 * v.power, mis, true); }, { name: this.sv.feint ? 'フェイントサーブ' : 'サーブ', kind: 'serve', dink: this.sv.feint });
    }
    if (this.phase === 'dead' && this.t > (this.drill ? 1.5 : 2.3) && !this.over && !this.stop) { this.released = false; this.newPoint(); }
    if (this.phase === 'dead') for (const p of this.all) { const w = p.side === (this.won ? 1 : -1); p.cheer += ((w && !p.calm && this.t > 0.25 && this.t < 1.7 ? 1 : 0) - p.cheer) * 6 * DT; if (!p.act) p.goal = null, p.faceT = w ? yawOf(flat(sub(V(p.side * 2.4, 0, 0), p.p))) : p.faceT;
      if (this.final && w && !p.act && this.t > 0.9) this.huddle(p); } // 試合に勝ったら、集まって喜ぶ
  }
  // --- 次に触る選手と触り方を決める ---
  find(p, type, tMin = 0) { // p がボールに触れる最良の時刻と場所
    let best = null; const s = p.side, net = V(-s, 0, 0), K = p.spk(type), T0 = this.touch.n, hs = type === 'head' && this.headFirst(p), man = type !== 'head' && !!this.next && this.next.man && this.next.p === p; /* 自分で押すレシーブ：遅れても、床すれすれまで足を伸ばして拾える */
    for (let n = Math.round(Math.max(tMin, man ? LATE : p.quick > this.k ? 0.13 : 0.2) * HZ); n < 2.4 * HZ; n += 5) {
      const b = this.predict(n); if (b.floor) break; const B = b.p, t = n * DT; if (B.x * s < 0.2) continue;
      const lo = K ? K.lo : { inside: man ? 0.22 : 0.42, thigh: 0.98, head: hs ? 1.12 : 1.42 }[type], hi = K ? K.hi : { inside: 1.0, thigh: 1.24, head: 2.05 }[type]; if (B.y < lo || B.y > hi) continue; if (K && (Math.abs(B.x) > 2.3 || Math.abs(B.x) < 0.7 || b.v.y > 0.5)) continue;
      for (const o of type !== 'head' && this.touch.n === 1 ? FACE : FACE0) for (const foot of type === 'head' ? [1] : K ? [p.dom] : [1, 0]) {
        const sg = foot ? 1 : -1; let yawC, rootC;
        if (K) { yawC = yawOf(V(s, 0, 0)) + sg * K.twC; const f = dirOf(yawC), A = { f, r: rightOf(f), out: mul(rightOf(f), sg), sg, kc: this.k + n }, v = norm(V(-s * 0.85, -0.5, 0)), S = p.spec(type, A, B, v), g = p.geom(type, A, B, S); rootC = g.root; if (g.py > K.py) continue; }
        else { const want = yawOf(add(net, flat(norm(sub(B, p.p))), 0.6)); yawC = p.yaw + clamp(wrap((o ? yawOf(net) + o : want) - p.yaw), -8 * t, 8 * t); const f = dirOf(yawC), out = mul(rightOf(f), sg); rootC = type === 'inside' ? T0 === 1 ? add(add(flat(B), f, -0.8), out, -0.21) : add(add(flat(B), f, -0.32), out, -0.29) : type === 'thigh' ? add(add(flat(B), f, -0.27), out, -0.21) : add(flat(B), f, -0.2); }
        if (rootC.x * s < 0.24) { if (K) continue; rootC.x = s * 0.24; }
        const need = hlen(sub(rootC, add(p.p, p.v, Math.min(t, 0.25) * 0.7))), tg = K ? t - K.up : t, can = (tg < 0.35 ? 8 * tg * tg : 0.98 + 4.9 * (tg - 0.35)) * p.ab.spd + (K ? 0.25 : 0); if (need > can + 0.06) continue;
        const lat = K || type === 'head' ? 0 : -sg * dot(sub(B, p.p), rightOf(dirOf(yawC))), wrong = lat > 0.05 ? 0.5 * Math.min(lat - 0.05, 0.5) * clamp(1.6 - t, 0.25, 1) : 0; /* ボールが反対の足の側へ来たときの、またいで取る無理。時間がないほど大きい */ const pref = type === 'inside' ? Math.abs(B.y - (this.touch.n === 1 ? 0.88 : 0.74)) * 0.9 : type === 'thigh' ? 0.12 + Math.abs(B.y - 1.1) * 0.9 + (this.touch.n ? 0.4 : 0) : type === 'head' ? hs ? 0.2 + Math.abs(B.y - 1.42) * 0.3 : 0.35 + Math.abs(B.y - 1.62) * 1.2 : Math.abs(B.y - K.y) * 1.6, turn = this.touch.n === 1 && !K ? Math.abs(wrap(yawC - p.yaw)) : 0, cost = pref + wrong + (foot ? 0 : 0.06) + Math.max(0, need - can * 0.7) * 0.6 + t * 0.06 + (o ? 0.12 + 0.13 * Math.abs(o) : 0) + (turn ? 0.9 * Math.max(0, (need + 0.22 * turn) / Math.max(0.2, t - 0.5) - 1.12) : 0) - (this.next && this.next.p === p && this.next.c && this.next.c.o === o && !K ? this.next.c.foot === foot ? 0.12 : 0.04 : 0); /* ネットを向くのが基本。間に合わせるのが厳しいときは、横や後ろを向いたまま上げる */
        if (!best || cost < best.cost) best = { type, n, o, k: this.k + n, B: { ...B }, foot, yawC, rootC, cost, need, slack: can - need };
      }
    } return best;
  }
  headFirst(p) { return p.job === 'A' && this.touch.n === 0 && this.lastHit === 'serve'; } // サーブがアタッカーに来たら、基本は頭で受ける
  runUp(N, type) { const K = N.p.spk(type), D = N.D || 0, v = type === 'roll' ? clamp(0.3 + 0.6 * D, 0.5, 1) : type === 'slide' ? clamp(0.6 + 0.45 * D, 1.1, 1.75) : type === 'fall' ? K.vr ? clamp(0.3 + 0.45 * D, 0.55, 1.3) : clamp(0.95 * D - 0.1, 0.35, 2.2) : clamp(D, 0.55, 2.1); return Math.sign(K.run) * v; } // トスまでの横の距離で、助走と跳ぶ勢いが決まる
  findSpike(p) { if (this.lob) return this.lob === 'scis' ? this.find(p, 'scis') : null; /* もも・頭の低いトスは打てない。まれに高く上がったときだけスタンディング */ // 打ち方はトスが上がった瞬間の位置関係だけで決まる：利き足と反対側ならロール、利き足側ならシザース
    const c = this.find(p, 'roll') || this.find(p, 'scis'); if (!c) return null; return this.find(p, dot(sub(c.B, p.apr ? V(p.p.x, 0, p.apr.hz) : p.p), p.offSide(p.dom ? 1 : -1)) > 0 ? 'roll' : 'scis');
  }
  assign() { // ボールの行き先が変わるたびに呼ぶ
    this.next = null; const L = this.land = this.landing(); if (!L || this.phase !== 'rally') return; const s = L.x > 0 ? 1 : 0, T = this.touch; if (s && this.bench) return; if (T.side !== s) { T.side = s; T.n = 0; T.last = null; } if (T.n >= 3) return;
    const cross = this.lastSide !== s; this.leave = cross && this.isOut(L) && (Math.abs(L.x) > CL + 0.25 || Math.abs(L.z) > CW + 0.2);
    const dw = cross && this.dink && this.dink.wall, near = dw && Math.abs(dw.p.z - L.z) < 0.35 ? dw : null; /* 頭の上を越されたブロッカーは、自分では取りにいかずよける */ let best = null; for (const p of this.team[s]) {
      if (p === near || p.airborne || (p.act && p.act.grd && p.act.done)) continue; const o = [this.find(p, 'inside'), this.find(p, 'thigh'), this.find(p, 'head')]; if (T.n === 2) { const q = this.findSpike(p); if (q) q.cost -= 1.2; o.push(q); } const only = (T.n === 1 || this.lob) && snug(o[0]); /* トスと、低いトスの返球は、インサイドで届くかぎりインサイド */
      for (const c of o) if (c && !(only && LOWT[c.type])) { const w = c.cost + (T.n === 1 && LOWT[c.type] ? 8 : 0) + (this.solo === p ? -1 : T.last === p && !(T.n === 1 && p.job === 'T') ? 0.7 : 0) + JOB[T.n][p.job] + c.need * 0.12 - (c.type === 'head' && this.headFirst(p) ? 0.3 : 0); if (!best || w < best.w) best = { p, w, c }; }
    }
    if (!best) { const p = this.team[s].filter(q => q !== near).sort((a, b) => Math.hypot(a.p.x - L.x, a.p.z - L.z) - Math.hypot(b.p.x - L.x, b.p.z - L.z))[0]; this.next = { p, c: null, side: s, t0: this.k }; } else this.next = { p: best.p, c: best.c, side: s, t0: this.k };
    const N = this.next, L0 = this.lvl(s); N.auto = !(this.human && s === 0); N.whiff = cross && this.rnd() < (N.auto ? Math.max(0, L0.miss * (1 - 0.5 * N.p.ab.rec) + 1.1 * this.heavy()) : 0.2); N.dodge = this.rnd() < L0.dodge; N.self = N.auto && !!N.c && !SPK[N.c.type] && (T.n === 0 ? this.rnd() < 0.06 && Math.abs(N.c.rootC.x) < 5.2 : T.n === 1 && this.rnd() < 0.088 && Math.abs(N.c.rootC.x) < 3.3); /* 1人で続けて触ってもよいので、ときどき自分で続ける */ N.spk = N.c && SPK[N.c.type] ? N.c.type : null; N.style = this.rnd(); N.vary = this.rnd(); N.wb = [this.gauss(), this.gauss(), this.gauss(), this.gauss()]; N.mis = [this.rnd(), this.rnd(), this.rnd()]; { const q = this.rnd(), w = this.rnd(); N.toff = (this.rnd() < 0.5 ? -1 : 1) * (q < 0.22 ? 0.45 + 0.25 * w : q < 0.5 ? 0.75 + 0.45 * w : q < 0.74 ? 1.25 + 0.6 * w : 2 + 0.7 * w); } if (N.spk) N.D = Math.abs(N.c.B.z - (N.p.apr ? N.p.apr.hz : N.p.p.z)); N.aim = [this.rnd() * 2 - 1, this.rnd() * 2 - 1]; if (s === 0) { this.user = N.p; } this.arm = null; if (this.dink && cross) { const q = this.dink.wall, read = this.rnd() < L0.cover + (this.rd ? 0.2 : 0); N.wait = q && !read ? 0.47 + L0.read * 0.55 + 0.12 * this.rnd() : 0.08 + L0.read * 0.3; } /* ブロックの陰に隠れたフェイントは、後ろの選手が気づくのが遅れる */ else if (cross && this.rd) N.wait = this.rd.p === N.p ? 0.12 + L0.read * 0.5 : this.rd.q === N.p ? 0 : 0.08 + L0.read * 0.5; /* 読みが外れて逆へ動いた選手は、切り返すぶん遅れる。読んで先に動いた選手はすぐ反応できる */ this.rd = null; if (this.dink && this.dink.serve && cross) { const F = L.n * DT; N.slop = false; if (N.auto) { const f = this.rnd() < L0.fool * (Math.abs(L.x) < 1.8 ? 1 : 0.15); N.wait = f ? Math.max(0.2, F - 0.32 - (this.plainRun ? 0 : 0.09) - 0.18 * this.rnd()) : 0.1 + L0.read * 0.7; N.slop = f; } else { if (!this.qt) { const w = this.lvl(1).rz; this.qt = { k0: this.k, n: L.n, lo: 0.5 - w, hi: 0.5 + w, res: null, go: false }; } N.wait = 0; N.whiff = false; } } /* フェイントサーブ：強いサーブに備えていた分、出足が遅れやすい。人のチームは J のタイミングで決まる */ if (this.headFirst(N.p)) N.wait = Math.min(L0.read, 0.1); /* サーブは蹴る前から構えているので、早く反応できる */ N.man = this.manual && s === 0 && T.n === 0; if (N.man) this.setRecv(N, L); this.support(s); { const w = this.dink && cross && this.dink.wall; if (w && w !== N.p) { const o = w.p.z - this.land.z; this.go(w, V(w.side * 0.7, 0, w.p.z + (Math.abs(o) > 0.12 ? Math.sign(o) : w.p.z > 0 ? -1 : 1) * 0.75), 3); } } // 跳んだ人は横へよけて、ボールの落ちる所を空ける
  }
  // --- 自分で押すレシーブ：位置には自動で入り、足に来るのに合わせて押すと、その瞬間に足が出る ---
  setRecv(N, L) { let n = 0; while (n < L.n && !(this.predict(n).p.y < 0.74 && this.predict(n).v.y < 0)) n++; N.ik = N.c ? N.c.k : this.k + n; N.f = (N.ik - (this.hitK || this.k)) * DT; N.u = 0; N.cov = !!this.hop && this.k - this.hop < 0.6 * HZ; /* ブロックに跳んだときは、後ろの味方が拾いにいく */ N.it = N.c && N.c.type; this.rq = { res: null };
    const P = this.pre; this.pre = null; if (P && !this.qt && this.k === this.hitK && this.k - P.last < 0.3 * HZ) { this.arm = { key: P.key, k: P.k, pow: 0, h: 0, held: false, ax: this.stick.x * 0.4, az: this.stick.z * 0.4 }; this.judgeRecv(N, P.k); } /* 打たれる直前に押していた */ }
  heavy() { const p = this.hitBy; return p ? (this.lastHit === 'serve' ? p.ab.srv : SPK[this.lastHit] ? p.ab.atk : 1) - 1 : 0; } // 打った人の能力ぶんの、受けにくさ（基本の選手なら 0）
  recvWin(p = this.next && this.next.p) { const r = p ? p.ab.rec : 0; return r ? { lo: RWIN.lo - 0.03 * r, hi: RWIN.hi + 0.08 * r, at: RWIN.at } : RWIN; } // うまい選手ほど、受けるタイミングの幅が広い
  recvT() { const N = this.next; return this.phase === 'rally' && N && N.man && !this.leave && !N.p.act && !this.arm && !(this.qt && !this.qt.go) ? (N.ik - this.k) * DT : null; }
  judgeRecv(N, k) { const w = this.recvWin(N.p), t = (N.ik - k) * DT; N.ac = Math.min(1, Math.abs(t - w.at) / 0.16); N.u = t > w.hi ? Math.min(1, (t - w.hi) / 0.25) : t < w.lo ? -clamp((w.lo - t) / 0.05 + 0.15, 0, 1) : 0; this.rq = { res: N.u > 0 ? 'early' : t < 0.03 ? 'none' : t < w.lo ? 'late' : 'good', t }; this.events.push({ t: 'timing', res: this.rq.res, recv: true }); }
  swing(p, N) { // 押すのが遅すぎた：足は出るが、ボールには届かない
    const n = Math.round(0.11 * HZ), b = this.predict(n), f = dirOf(p.yaw), rt = rightOf(f), foot = dot(sub(b.p, p.p), rt) > 0 ? 1 : 0, q = add(add({ ...p.p, y: 0 }, f, 0.32), rt, foot ? 0.29 : -0.29), d = flat(sub(b.p, q)), B = add(q, d, Math.min(1, 0.22 / (hlen(d) || 1))); if (hlen(d) > 0.9) return; B.y = 0.3;
    p.begin('inside', n, B, foot, p.yaw, () => V(-p.side * 2, 4, 0), { name: 'レシーブ', kind: 'pass', run: 0 });
  }
  support(s) { // ボールに触らない選手の動き
    const N = this.next, T = this.touch, sd = s ? 1 : -1; if (!N) return; const o = this.team[s].filter(p => p !== N.p);
    if (T.n === 0) { this.setter = this.man(s, 'T'); for (const p of o) this.go(p, p === this.setter ? V(sd * 2.0, 0, clamp(p.p.z, -1.4, 1.4) * 0.6) : p.role ? V(sd * (this.plainRun || p.job !== 'A' ? 2.3 : this.back(p)), 0, -sd * 1.7) : V(sd * 4.2, 0, 0), 4.6); }
    else if (T.n === 1) { const h = this.hitter = this.man(s, N.p.job === 'A' ? 'T' : 'A'), m = Math.abs(N.toff); let hz = 0; if (m > 1.2 && N.style < 0.3) N.toff = -(Math.sign(h.p.z) || 1) * m; if (h.sty('fall') && N.vary < 0.6 && N.toff * h.offSide(h.dom ? 1 : -1).z > 0) N.toff = -N.toff; if (h.sty('fall') && N.toff * h.offSide(h.dom ? 1 : -1).z < 0) N.toff = Math.sign(N.toff) * Math.max(Math.abs(N.toff), 0.9 + 0.5 * N.style); /* シザースが得意な選手には、シザースで打てる側へ多めに上げる */ hz = clamp(clamp(h.p.z * 0.7, -1.3, 1.3), Math.max(-1.75, -2.25 - N.toff), Math.min(1.75, 2.25 - N.toff)); /* 遠いトスは、反対側から走りこむ */ { const q = N.c ? N.c.rootC : this.land, e = hz - q.z; if (Math.abs(q.x) < 3 && Math.abs(e) < 0.95) hz = clamp(q.z + (Math.sign(e) || sd) * 0.95 * (Math.abs(q.z + (Math.sign(e) || sd) * 0.95) > 2.2 ? -1 : 1), -2.2, 2.2); } /* トスを上げる人のすぐ横には立たない */ for (const p of o) this.go(p, p === h ? V(sd * 1.6, 0, hz) : V(sd * 4.2, 0, 0), 4.9); this.setAppr(h, hz, N); if (h.apr) h.goal.x = sd * this.back(h); }
    else for (const p of o) this.go(p, V(sd * (p.role ? 2.6 : 4.4), 0, p.role ? Math.sign(p.p.z || 1) * 1.6 : 0), 4.6);
    this.home(1 - s, true); const pre = this.blk; this.blk = null; if ((T.n === 1 || T.n === 2) && !(this.bench && !s)) { const d = 1 - s, z = this.land.z, f = this.blocker(d, T.n, T.n === 2 && pre && pre.p.side === -sd ? pre.p : null); this.blk = { p: f, err: this.gauss() * (0.3 + this.lvl(d).read) * (1 - 0.5 * f.ab.blk), face: -(Math.sign(z) || 1), go: (d === 0 && this.human) || this.lob === 'low' ? false : this.rnd() < this.lvl(d).block * (1 + 0.3 * f.ab.blk) * clamp(1 + ((this.land.n * DT) - 1.77) * 1.2, 0.6, 1.35), jumped: false, far: T.n === 2 && Math.abs(clamp(z, -2.3, 2.3) - f.p.z) > 0.9, run: false }; /* 低いトスほどブロックは間に合いにくい */ const on = this.blk.go || (d === 0 && this.human), w = clamp(z, -2.3, 2.3); this.blk.at = on ? w : null; this.go(f, V((d ? 1 : -1) * (T.n === 2 && !on ? 1.8 : 0.95), 0, T.n === 1 || this.blk.far ? clamp(f.p.z, -1.15, 1.15) : w), 4.4); /* 遠い側へ上がったトスには、すぐには寄らない */ if (d === 0 && this.human) this.user = f; }
  }
  back(p) { return clamp(Math.abs(p.p.x), APR.x1, APR.x0); } // 助走の前に待つ深さ：後ろにいるなら、前へ出ずにそこで待つ
  setAppr(h, hz, N) { h.apr = this.plainRun || N.p === h ? null : { hz, e: Math.sign(N.toff), m: Math.abs(N.toff), t: APR.t0, k: 0, p0: null, d: 0, vr: 0 }; } // hz = トスを待つ所（トスのねらいと打ち方は、今までどおりここを基準にする）
  startAppr(p, a) { // 余裕があれば助走を始める。始められないときは、待つ所へ行くだけ
    const N = this.next, sd = p.side, q = N.c.rootC, far = clamp((a.m - 1) / 1.6, 0, 1), left = (a.k - this.k) * DT - 0.32 * far; a.sh = 0.32 * far; if (left < 0.7 || (N.auto && (q.z - p.p.z) * a.e < 0.2)) return false; if (p.act || p.airborne || left > -APR.t0) return null; if (!N.auto && Math.abs(this.stick.z) > 0.3) a.e = Math.sign(this.stick.z); if ((q.z - p.p.z) * a.e < 0.4) return false; // トスを上げる人のほうへ入っていくときだけ。反対側へ上がるトス（ロール側）は、いつもの助走
    let w = lerp(1.35, 0.75, far); if (Math.abs(q.x) < 3 && (q.z - a.hz) * a.e < 0) w = Math.min(w, Math.abs(q.z - a.hz) - 0.95); const zO = clamp(a.hz - a.e * w, -2.55, 2.55), out = V(sd * 1.45, 0, zO); if ((a.hz - zO) * a.e < 0.45 || hlen(sub(out, p.p)) > 2.7 * (left - 0.1)) return false; // 遠いトスほど、早めにふくらんで早く入る。トスを上げる人には近づかない
    a.out = out; a.n = dot(rightOf(V(0, 0, a.e)), V(-sd, 0, 0)) > 0 ? 1 : 0; const p0 = { ...p.p }; a.at = t => { const q = keyAt(APR.P, t); return V(lerp(p0.x, out.x, q[1]), 0, lerp(p0.z, zO, q[0])); }; a.p0 = p0; return true;
  }
  appr(p) { // 助走を進める：体の通り道・向き・沈みこみ
    const a = p.apr, N = this.next, T = this.touch; if (this.phase !== 'rally' || !N || N.side !== (p.side > 0 ? 1 : 0) || !(T.n === 1 ? this.hitter === p && N.p !== p && !(N.c && LOWT[N.c.type]) : T.n === 2 && N.p === p && a.p0) || (p.act && a.p0)) { p.apr = null; return; }
    if (a.vr) return; if (T.n === 1 && N.c) a.k = N.c.k; if (!a.p0) { if (!N.c) return; const go = this.startAppr(p, a); if (go === false) { p.apr = null; this.go(p, V(p.side * 1.6, 0, a.hz), 4.9); } if (!go) return; }
    const left = (a.k - this.k) * DT - a.sh; a.t = Math.min(APR.load, a.t + DT * (a.t < 0 ? clamp(-a.t / Math.max(left, 0.02), 0.85, 1.7) : 1));
    const v = a.t < APR.load ? mul(sub(a.at(Math.min(APR.load, a.t + 0.01)), a.at(a.t - 0.01)), 50) : V(), y = keyAt(APR.Y, a.t)[0] * Math.PI / 180, yi = yawOf(V(p.side * Math.sin(y), 0, a.e * Math.cos(y))); p.goal = { ...a.at(a.t), vel: v, cap: 4 }; p.faceT += wrap(yi - p.faceT) * smooth((a.t + 1.05) / 0.35); p.sq = Math.max(p.sq || 0, keyAt(APR.Q, a.t)[0]);
  }
  blocker(d, n, now) { // ブロックに出る人：基本はアタッカー。ネットから遠くて間に合わないときだけ、間に合うほかの人が行く
    const N = this.next, at = V((d ? 1 : -1) * 0.95, 0, clamp(this.land.z, -2.3, 2.3)), left = (N && N.c ? (N.c.k - this.k) * DT : this.land.n * DT - 0.3) + (n === 1 ? 1.1 : 0) - 0.36, need = p => hlen(sub(at, p.p)) / (4.4 * p.ab.spd) + 0.22 + (p.act ? Math.max(0, (p.act.ke - this.k) * DT) : 0);
    return [now, this.man(d, 'A'), this.man(d, 'T'), this.man(d, 'S')].find(p => p && need(p) <= left) || [...this.team[d]].sort((a, b) => need(a) - need(b))[0];
  }
  target(p, T, N) { // 打球のねらい。人が操作しているときは矢印で決まる
    const s = p.side, sd = s, L = this.lvl(s > 0 ? 1 : 0), hum = !N.auto, e = (hum ? (N.ac !== undefined && T.n === 0 ? lerp(0.07, 0.3, N.ac) : this.arm ? 0.16 : 0.34) : L.err * 0.55 * (T.n ? 1 : 1 + 3 * this.heavy())) * (T.n < 2 ? 1 - 0.45 * p.ab.rec : 1), st = hum ? this.stick : V(), g = () => this.gauss() * e;
    N.g = N.g || [g(), g(), g()]; const [g1, g2, g3] = N.g, kind = N.do;
    const u = kind === 'pass' && N.u || 0; if (u > 0.02) return { to: V(sd * lerp(N.self ? clamp(Math.abs(p.p.x) - 0.7, 1.7, 4.2) : 1.9, -2.6, u) + g1 * 0.4, lerp(0.8, R, u), clamp(p.p.z * lerp(0.85, 0.6, u) + st.z * 0.9 + g2 * 0.7, -2.4, 2.4)), apex: lerp(3.1, 2.7, u) }; /* 早く振った：前へ流れ、早すぎると相手コートへ返ってしまう */
    if (u < -0.02) { const w = -u, q = this.setter && !N.self && p !== this.setter ? this.setter.p.z * 0.6 : p.p.z, z = p.p.z + (Math.sign(p.p.z - q) || Math.sign(p.p.z) || 1) * 2.7 * w; return { to: V(sd * clamp(Math.abs(p.p.x) - lerp(1.2, -0.3, w), 1.2, 6.5), 0.6, lerp(q, z, w) + g2 * 0.5), apex: lerp(2.8, 1.3, w) }; } /* 遅れて低い所で拾った：低く、横へそれる */
    if (kind === 'pass' && (N.self || p === this.setter)) return { to: V(sd * clamp(Math.abs(p.p.x) - 0.7, 1.7, 4.2), 0.88, clamp(p.p.z * 0.85 + st.z * 0.9 + g2 * 0.7, -2.4, 2.4)), apex: 3.2 + g3 * 0.4 }; // 自分へ：少し前へ上げて、続けて自分で触る
    if (kind === 'pass') { const q = this.setter ? clamp(this.setter.p.z * 0.6, -1.2, 1.2) : 0, hard = Math.min(1, len(this.ball.v) / 18) + (N.slop ? 0.55 : 0); return { to: V(sd * clamp(1.9 + g1 * (0.6 + hard * 2.6), 0.75, 4.2), 0.78, q + st.z * 0.9 + g2 * (0.8 + hard * 2.8)), apex: 3.1 + g3 * 0.5 }; }
    if (kind === 'toss' && N.c && LOWT[N.c.type]) { const q = N.self ? p : this.hitter, z0 = p.p.z, z1 = N.self ? z0 : q ? q.p.z : 0, hi = N.mis[0] < LUCK, y0 = N.c.B.y, r = V(sd * (N.self ? clamp(Math.abs(p.p.x) - 0.5, 1.7, 4.2) : clamp(lerp(Math.abs(p.p.x), q ? Math.abs(q.p.x) : 2, 0.7), 1.7, 3.2)), 0, lerp(z0, z1, 0.75)); // もも・頭のトス：味方の足もとへ低く上がるだけ。次はインサイドで返す
      return hi ? { to: V(sd * clamp(1.3 + g1 * 0.3, 0.95, 1.7), 2.0, clamp(z1 + (N.toff < 0 ? -0.55 : 0.55), -2.3, 2.3)), apex: 3.0 + g3 * 0.2 } : { to: V(r.x + g1 * 0.4, 0.8, clamp(r.z + st.z * 0.5 + g2 * 0.5, -2.4, 2.4)), apex: y0 + (N.c.type === 'head' ? 0.5 : 0.85) + g3 * 0.2 }; }
    if (kind === 'toss') { const q = N.self ? p : this.hitter, hz = N.self ? p.p.z : q ? (q.apr ? q.apr.hz : q.goal ? q.goal.z : q.p.z) : 0, of = Math.abs(st.z) > 0.3 ? st.z * 1.5 : hum ? clamp(N.toff, -1, 1) * Math.max(1, Math.min(Math.abs(N.toff), lerp(1.1, 2.75, this.high() / 0.4))) : N.self ? clamp(N.toff, -1.3, 1.3) : N.toff, h = hz + (Math.abs(hz + of) > 2.3 && Math.abs(st.z) <= 0.3 ? -of : of), bk = N.c && N.c.yawC != null ? smooth((Math.abs(wrap(N.c.yawC - yawOf(V(-sd, 0, 0)))) - 0.9) / 1.6) : 0, w = N.wb; // アタッカーの左右へ、近いトスから走りこむトスまで散らす。ネットに背を向けて上げるほど、ねらいからずれる
      return { to: V(sd * clamp(1.12 + g1 * 0.35 + bk * w[2] * 0.42, 0.85 - 0.08 * bk, 1.7 + 0.45 * bk), 2.24, clamp(h + g2 * 0.4 + bk * w[3] * 0.6, -2.45, 2.45)), apex: (hum ? lerp(N.self ? 3.6 : 3.2, 5.6, this.high()) : N.self ? 4.6 : 4.25) + g3 * 0.3 + bk * w[0] * 0.25 }; }
    const o = this.team[s > 0 ? 0 : 1]; let ax, az; if (hum) { ax = st.x; az = st.z; } else { let bz = 0, bd = -1; for (let i = 0; i < 4; i++) { const z = N.aim[1] * 0.3 + (i - 1.5) * 1.5, d = Math.min(...o.map(q => Math.hypot(q.p.x + s * 4.2, q.p.z - z))) + ((i * 7 + 3) % 5) * 0.12; if (d > bd) { bd = d; bz = z; } } az = bz / 2.5; ax = N.aim[0] * 0.7; if (N.dodge && this.blk && this.blk.p.side !== s) { const zb = this.blk.at ?? this.blk.p.p.z; az = clamp((zb + (zb > 0 ? -2.3 : 2.3)) / 2.5, -0.95, 0.95); } if (this.drill === 'block') { az = clamp((N.c ? N.c.B.z : p.p.z) / 2.5, -0.95, 0.95); ax = 0; } }
    if (kind === 'feint') { const q = this.wall(s), z0 = q ? q.p.z : (N.c ? N.c.B.z : p.p.z); return { to: V(-sd * (1.45 + (hum ? Math.max(0, ax) * 0.8 : 0.15 * N.aim[0]) + g1 * 0.35), R, clamp(z0 + (hum ? st.z * 1.1 : N.aim[1] * 0.4) + g2 * 0.4, -2.75, 2.75)), apex: 0, wall: q }; } // ブロックのすぐ後ろへ落とす
    if (kind === 'back') return { to: V(-sd * (4.9 + ax * 1.1 + g1), R, az * 2.1 + g2), apex: 3.6 };
    if (hum) { const a = this.arm || {}, pw = N.plain ? 0.55 : this.pow(), q = this.aimSpot({ pow: pw, ax: a.ax, az: a.az }, this.zone(N)); return { to: V(-sd * q.x, R, q.z), speed: (15.5 + 8.5 * pw) * p.ab.atk * (N.c && SPK[N.c.type] ? SPK[N.c.type].speed : 1) }; }
    return { to: V(-sd * (4.5 + ax * 1.7 + g1 * 1.2), R, az * 2.5 + g2 * 1.1), speed: L.spike * (0.88 + 0.24 * N.style) * p.ab.atk * (N.c && SPK[N.c.type] ? SPK[N.c.type].speed : 1) }; // attack
  }
  pow() { return this.arm ? this.arm.pow : 0.5; }
  zone(N) { // アタックで「ちょうどいい」ための範囲。ネットから近すぎ・遠すぎるトスや、走りこんで打つときは狭くなる
    const c = N && N.c, q = c && SPK[c.type] ? clamp(0.6 * clamp(Math.abs(Math.abs(c.B.x) - 1.12) / 0.6, 0, 1.4) + 0.35 * clamp((N.D || 0) / 2.2, 0, 1), 0, 1) : 0; return { lo: 0.3 + 0.1 * q, hi: 0.78 - 0.16 * q };
  }
  deep() { const p = this.srv; return p ? Math.max(0, p.ab.srv - 1) * 6.2 : 0; } // サーブのうまい選手は、低く、深く打つ。そのぶん速い球が入る（ネットを越えて中に落ちる速さには限りがある）
  aimSpot(o, z, srv) { // いまの押し方で落ちる所（ネットからの距離と横の位置）
    const p = o ? o.power ?? o.pow : 0.5, ax = o && o.ax || 0, az = o && o.az || 0, d = srv ? Math.max(4.7 + ax * 1.4, Math.min(6.1, 4.7 + ax * 1.4 + this.deep())) : 4.5 + ax * 1.7, v = clamp((p - z.hi) / (1 - z.hi), 0, 1), x = d + (7.05 - d) * Math.min(1, v / 0.2) + Math.max(0, v - 0.2) * 2.2; return { x, z: az * 2.5, out: x > CL + R || Math.abs(az * 2.5) > CW + R };
  }
  low(B, v, p, z) { // ため不足：わずかに足りなければ白帯をかすめ（ネットイン）、もっと足りなければネットにかかる
    if (p >= z.lo) return v; const u = (z.lo - p) / z.lo, h = this.overNet(B, v) - netTop(B.z + v.z * Math.abs(B.x / v.x)), to = u < 0.22 ? lerp(R, R * 0.3, u / 0.22) : lerp(-0.02, -0.35, (u - 0.22) / 0.78); return h > to ? this.wob(v, Math.atan2(to - h, Math.abs(B.x)), 0) : v;
  }
  high() { return this.arm ? clamp((this.arm.h - 0.07) / 0.55, 0, 1) : 0.44; } // トスの高さ 0〜1：ボタンを押している長さで決まる。押さなければ普通の高さ
  wall(s) { const q = this.blk && this.blk.p; return q && q.side !== s && q.act && q.act.type === 'block' ? q : null; } // いまブロックに跳んでいる相手
  overWall(B, v, q, kc) { // ブロックした人の体の上端と、その真上を通るボールの下端との間（最小値）
    const A = q.act, b = { p: { ...B }, v: { ...v } }, s = Math.sign(B.x); let lo = 9; for (let n = 1; n < 400 && b.p.x * -s < 0.62; n++) { ballStep(b, true); if (b.p.x * -s < 0.15) continue; const t = (kc + n - A.kj) * DT, y = t < 0 ? 1.0 : Math.max(0.92, A.y0 + A.vy * t - G * t * t / 2); lo = Math.min(lo, b.p.y - R - y - 0.77); } return lo;
  }
  toFeint(p, N) { // 跳んだあとでも、当たる直前まではフェイントに切り替えられる
    const A = p.act; if (!A || !A.K || A.done || A.feint || A.meta.kind !== 'attack' || this.k > A.kc - 0.06 * HZ) return false;
    A.vfake = A.vread || A.vout; A.feint = true; A.fk = this.k; A.sa0 = { a: A.spec.a, u: A.spec.u }; A.meta = { ...A.meta, kind: 'feint', name: 'フェイント' }; A.launch = this.launcher(p, N, 'feint', A.kc); A.vout = A.launch(A.B); A.spec = p.spec(A.type, A, A.B, A.vout); A.kb = Math.min(Math.max(this.k, A.kc - Math.round(0.09 * HZ)), A.kc - 12); A.pb = null; return true;
  }
  launcher(p, N, kind, kc) { N.do = kind; return B => { const q = this.target(p, this.touch, N); if (kind === 'feint') { let T = arcTime(B.y, R, B.y + 0.06), v = solveTo(B, q.to, T); for (let i = 0; i < 24; i++) { if (this.overNet(B, v) > netTop(0) + R + 0.2 && (!q.wall || this.overWall(B, v, q.wall, kc) > 0.06)) break; T += 0.025; v = solveTo(B, q.to, T); } return v; } if (q.speed && !N.auto) return N.plain ? solveOver(B, q.to, q.speed, 0.045) : this.low(B, solveOver(B, q.to, q.speed, 0.045), this.pow(), this.zone(N)); if (q.speed) { const w = this.shaky(N), g = N.wb; return this.slip(B, this.wob(solveOver(B, q.to, q.speed, 0.05), g[0] * RAD * 1.6, g[1] * RAD * 2.4), w, N.mis); } let T = arcTime(B.y, q.to.y, Math.max(q.apex, B.y + 0.5)), v = solveTo(B, q.to, T); if (q.to.x * B.x < 0) for (let i = 0; i < 12; i++) { const h = this.overNet(B, v); if (h > netTop(0) + R + 0.12) break; T += 0.06; v = solveTo(B, q.to, T); } return v; }; }
  look(p, N, B) { N.plain = true; const v = this.launcher(p, N, 'attack')(B); N.plain = false; return v; } // 相手から見える「打ってきそうな」軌道。ためすぎ・ため不足は、打つまで読めない
  slip(B, v, p, m, srv) { // 確率 p のミス：低く出てネットにかける（白帯をかすめればネットイン）、上へ抜けて奥へ、横へ流れてサイドへ
    if (m[0] >= p) return v; const c = m[1], q = m[2], net = srv ? 0.6 : 0.45;
    if (c < net) { const z = B.z + v.z * Math.abs(B.x / v.x), h = this.overNet(B, v) - netTop(z), to = srv ? lerp(-0.075, 0.078, q) : lerp(-0.3, 0.05, q); return h > to ? this.wob(v, Math.atan2(to - h, Math.abs(B.x)), 0) : v; }
    if (c < net + (1 - net) * 0.55) return this.wob(v, RAD * (srv ? lerp(6, 12, q) : lerp(9, 15, q)), 0);
    const s = Math.sign(v.z || q - 0.5) * Math.sign(-B.x), w = RAD * (srv ? lerp(7, 13, q) : lerp(13, 24, q)); return this.wob(v, RAD, s * w); }
  shaky(N) { // アタックをミスする確率：無理な体勢、ネットから近すぎ・遠すぎるトス、強く打つほど上がる
    const c = N.c, L = this.lvl(N.side), far = c ? clamp(Math.abs(Math.abs(c.B.x) - 1.12) / 0.6, 0, 1.4) : 0, run = clamp((N.D || 0) / 2.2, 0, 1), hard = c && c.slack != null ? clamp(1 - c.slack / 0.6, 0, 1) : 0;
    return (0.05 + 0.13 * L.err) * (0.75 + 0.9 * far + 0.3 * run + 0.5 * hard);
  }
  overNet(B, v) { const b = { p: { ...B }, v: { ...v } }, s = Math.sign(B.x); let n = 0; while (b.p.x * s > 0 && n++ < 600) ballStep(b, true); return b.p.y; }
  clear() { // 触らない人は、飛んでくる球の通り道からよける
    const N = this.next; for (const p of this.all) {
      if ((this.k + p.role * 2 + (p.side > 0 ? 1 : 0)) % 6) continue; p.av = null; if (this.phase !== 'rally' || p.act || (N && N.p === p && !this.leave) || (this.blk && this.blk.p === p) || this.k - (this.hitK || 0) < 0.12 * HZ) continue;
      for (let n = 0; n < 0.75 * HZ; n += 6) { const b = this.predict(n); if (b.floor) break; if (b.p.y > 1.9) continue; const t = n * DT, d = flat(sub(add(p.p, p.v, Math.min(t, 0.3)), b.p)); if (hlen(d) > 0.42) continue; const v = hlen(b.v) > 0.5 ? norm(flat(b.v)) : V(0, 0, 1), w = rightOf(v), o = dot(d, w), c = Math.abs(o) > 0.03 ? Math.sign(o) : p.p.z > 0 ? -Math.sign(w.z || 1) : Math.sign(w.z || 1); p.av = mul(w, c * clamp((0.5 - Math.abs(o)) / Math.max(0.12, t), 1, 4)); break; }
    }
  }
  think() {
    this.clear(); if (this.phase !== 'rally') { for (const p of this.all) { p.stick = null; } if (this.human && this.phase === 'dead') return; return; }
    const N = this.next, T = this.touch, b = this.ball; for (const p of this.all) { p.stick = null; p.faceT = yawOf(flat(sub(b.p, p.p))); if (hlen(sub(b.p, p.p)) < 0.5) p.faceT = p.yaw; }
    for (const p of this.all) if (p.apr) this.appr(p);
    if (this.blk && this.touch.n === 2 && !this.blk.p.act && Math.abs(this.blk.p.p.x) < 1.6 && hlen(this.blk.p.v) < 2.5) this.blk.p.faceT = yawOf(V(-this.blk.p.side * 0.25, 0, this.blk.face)); // 横向きで待ち、跳びながら背を向ける
    if (this.blk && this.blk.far && this.touch.n === 2) this.runIn();
    if (this.arm && this.arm.held) { this.arm.pow = Math.min(1, this.arm.pow + DT / FILL); this.arm.h += DT; } if (this.arm && this.arm.key === 'K') { const a = this.arm; aimStep(a, this.stick, DT); if (Math.abs(a.az - (a.rz || 0)) > 0.3) { a.rz = a.az; a.rt = 0; } else a.rt = (a.rt || 0) + DT; } /* rt = 同じ方向をねらい続けている時間 */
    if (this.human && this.blk && this.user === this.blk.p && !this.user.act && hlen(this.stick) > 0.15) { this.user.stick = this.stick; this.user.goal = { ...this.user.p }; }
    if (this.blk && this.blk.go && !this.blk.jumped && N && N.p.act && N.p.act.K) { const p0 = N.p.side < 0 ? 0 : 1, A = N.p.act, q = this.blk.p, mine = this.human && p0 === 0, bz = (mine ? N.gz ?? A.B.z : this.courseZ(A, q)) + this.blk.err; if (!this.blk.far) this.go(q, V(q.side * 0.95, 0, bz)); if (A.kc - this.k < 0.36 * HZ && !q.act) { this.blk.jumped = true; this.block(q, bz, clamp(bz - q.p.z, -0.4, 0.4), mine && N.gv || A.vfake || A.vread || A.vout); } else if (!q.act && Math.abs(bz - q.p.z) > 0.25) this.blk.face = Math.sign(bz - q.p.z); }
    if (!N) return; const p = N.p, s = p.side; if (!this.bench && p.act && !N.seen && (N.do === 'attack' || N.do === 'feint') && this.k > p.act.kc - 0.5 * HZ) { // 守備側は相手の体の向きからコースを読んで動き出す
      N.seen = true; const d = s < 0 ? 1 : 0, L = this.lvl(d), b2 = { p: { ...p.act.B }, v: { ...(p.act.vfake || p.act.vread || p.act.vout) } }; let n = 0; while (b2.p.y > 0.75 && n++ < 500) ballStep(b2, true); const e = 0.12 + L.read * 2.2, mine = this.human && s < 0, go = !mine || this.guess(N, L, b2), sure = mine && N.read, g = sure ? V(Math.sign(b2.p.x) * clamp(Math.abs(b2.p.x) + 0.28 + this.gauss() * (0.04 + L.read * 1.6), 1.2, 6.4), 0, clamp(b2.p.z + this.gauss() * (0.04 + L.read * 1.6), -2.8, 2.8)) : V(Math.sign(b2.p.x) * clamp(Math.abs(b2.p.x) + this.gauss() * e, 1.2, 6.2), 0, clamp(b2.p.z + this.gauss() * e, -2.8, 2.8));
      const q = this.team[d].filter(q => !this.blk || q !== this.blk.p || !this.blk.go).sort((a, c) => hlen(sub(a.p, g)) - hlen(sub(c.p, g)))[0]; if (mine) { this.rd = { p: go && !sure ? q : null, q: sure ? q : null }; for (const e of this.team[d]) if (e !== this.rd.p) e.quick = p.act.kc + 0.3 * HZ; } if (q && go) { this.go(q, g, 5.4); if (d === 0 && this.human && !(this.blk && !this.blk.p.act)) this.user = q; }
    }
    if (!N.auto && this.arm && T.n < 2) N.self = this.arm.key === 'L'; // L = 自分へ上げて続けて触る
    if (p.act) { // 振り始めるまでは、矢印でねらいを変えられる
      const A = p.act; if (N.auto && A.K && !A.done && !N.fd && this.k >= A.kc - 0.12 * HZ) { N.fd = true; const q = this.wall(s); if (q && Math.abs(q.p.z - A.B.z) < 0.8 && this.rnd() < this.lvl(s > 0 ? 1 : 0).feint) this.toFeint(p, N); } // 相手もブロックを見てフェイントに切り替える
      if ((!N.auto || A.feint) && !A.done && A.launch && this.k < A.kb - 2 && this.k % 6 === 0) { A.vout = A.launch(A.B); A.spec = p.spec(A.type, A, A.B, A.vout); if (A.vread && !A.feint) { A.vread = this.look(p, N, A.B); N.do = 'attack'; } } return; }
    const hum = !N.auto, L = this.lvl(s > 0 ? 1 : 0); if (this.k - N.t0 < (N.wait ?? L.read * (SPK[this.lastHit] ? 0.3 : 1)) * HZ && (N.auto || !(this.arm || hlen(this.stick) > 0.15)) && (T.n === 0 || this.offBlk)) return; if (N.wait && !N.woke) { N.woke = true; N.c = null; } // 反応が遅れたぶん、間に合うかを計算し直す
    if (this.leave && !(hum && this.arm)) { p.goal = null; return; }
    if (hum && this.qt && T.n === 0) { // フェイントサーブ：いいタイミングで押せばすぐ走り出す。早すぎ・押さないと出足が止まる
      const Q = this.qt, q = this.timing(); if (!Q.res && q > Q.hi + 0.14) this.judgeTiming(q); if (!Q.go) { if (Q.res === 'good' || Q.res === 'late' || (Q.res && q > 0.72)) { Q.go = true; N.c = null; N.slop = Q.res !== 'good'; p.quick = this.k + HZ; } else { const l = this.land, d = Math.hypot(l.x - p.p.x, l.z - p.p.z), u = Math.max(0, d - 0.95) / (d || 1); this.go(p, V(p.p.x + (l.x - p.p.x) * u, 0, p.p.z + (l.z - p.p.z) * u), 1.1); p.stick = null; return; } } } /* 迷っているあいだは、じりじり前へ */
    // いま何をするか
    const want = hum ? (this.arm ? this.arm.key : null) : 'auto'; let kind = T.n === 0 ? 'pass' : T.n === 1 ? 'toss' : 'back', type = null;
    if (T.n === 2) { if (hum) kind = want === 'K' ? 'attack' : want === 'L' ? 'feint' : 'back'; else kind = N.style < 0.97 || this.drill === 'block' ? 'attack' : 'feint'; }
    if (T.n === 1 && hum && want === 'K') kind = this.arm.f ? 'feint' : 'attack';
    const nl = N.man && N.c ? (N.c.k - this.k) * DT : 0, keep = nl >= LATE && nl < 0.21 && !(N.c.type === 'head' && N.c.B.y > 1.6); /* 自分で押すレシーブ：足に来る直前は、受ける場所と形を決めて構えておく */
    if (!keep && ((this.k + p.role) % 4 === 0 || !N.c || N.c.k <= this.k)) {
      if ((kind === 'attack' || kind === 'feint') && T.n === 1 && !N.spk) { const q = this.findSpike(p); if (q) { N.spk = q.type; N.D = Math.abs(q.B.z - p.p.z); } }
      const sp = N.spk ? (N.spk === 'scis' && T.n === 2 && !this.lob && (hum || N.vary < 0.6) && this.find(p, 'fall', SPK.fall.late)) || (N.spk === 'roll' && N.D >= WIDE && this.find(p, 'slide', SPK.slide.late)) || this.find(p, N.spk, SPK[N.spk].late) : null, // 高いトスで準備の時間があれば倒れ込み、なければスタンディング
        i0 = this.find(p, 'inside'), i1 = this.find(p, 'thigh'), i = i0 && i1 ? (i1.cost < i0.cost ? i1 : i0) : i0 || i1, h = this.find(p, 'head'); let c = null;
      if (sp && (kind === 'attack' || kind === 'feint' || (hum && !this.arm))) c = sp; const hd = h && this.headFirst(p) ? N.style < 0.94 ? 1.6 : 0 : h && T.n === 0 && N.style < 0.5 && h.slack > 0.05 ? 1 : h && T.n === 2 && h.B.y > 1.7 && Math.abs(h.B.x) < 2.6 ? 0.8 : 0; if (!c && (T.n === 1 || (T.n === 2 && this.lob)) && snug(i0)) c = i0; if (!c) c = i && h ? (i.cost <= h.cost - hd ? i : h) : i || h; if (!c && kind !== 'attack') c = sp && kind === 'attack' ? sp : null; if (c) N.c = c; else if (N.c && N.c.k < this.k + 50) N.c = null;
    }
    const c = N.c; if (N.man && c && !this.arm && (N.ik - this.k) * DT > 0.2) { N.ik = c.k; N.it = c.type; } if (!c) { if (N.man && (N.ik - this.k) * DT < 0.2) { if (N.it) p.goal = { ...p.p, top: 3 }; else this.go(p, V(this.land.x, 0, this.land.z)); if (this.arm && !N.sw) { N.sw = true; if (this.rq.res !== 'none') this.rq.res = 'none'; this.swing(p, N); } return; } this.go(p, V(this.land.x, 0, this.land.z)); return; }
    const K = p.spk(c.type), run = K ? this.runUp(N, c.type) : 0, left0 = (c.k - this.k) * DT;
    if (K) { // 助走：トスと同じ側から入り、ボールを追い越さずに踏み切る
      const sg = c.foot ? 1 : -1, e = mul(p.offSide(sg), Math.sign(run)), v = Math.abs(run), J = add(add(flat(c.rootC), e, -v * K.up), V(s, 0, 0), -(K.away || 0) * K.up), tj = (c.k - this.k) * DT - K.up, cur = dot(sub(J, p.p), e), AP = p.apr, lk = LOCK[c.type] - K.up, vn = c.type === 'slide' ? clamp(0.9 + N.D, 2, 3.4) : c.type === 'roll' ? clamp(0.6 + 1.1 * N.D, 0.9, 2.4) : K.vr ? clamp(1.2 + 0.9 * N.D, 1.6, 3) /* 横から走りこみ、大きな一歩で止めて跳ぶ */ : v, vr = AP ? AP.vr || clamp((cur - v * lk / 2) / (clamp((c.k - AP.k) * DT - K.up - APR.load + AP.sh, 0.45, 0.9) - lk / 2), vn, 3.4) /* ふくらんだ所から、踏み切りに間に合う速さで */ : vn, u = vr * Math.max(0, tj) - (vr - v) / 2 * Math.min(Math.max(0, tj), LOCK[c.type] - K.up), /* 走りこみは、最後の一歩で踏んばって勢いを上へ変える */ go = u < cur + v * 0.12, back = Math.max(cur, v * 0.16 + 0.06); if (AP && !AP.vr) { if (!go) return; AP.vr = vr; }
      p.goal = { ...add(add(J, e, -(go ? Math.max(u, 0) : back)), V(s, 0, 0), c.type === 'roll' ? -0.8 * clamp(tj, 0, 0.42) : 0.2 * smooth((tj - 0.1) / 0.3)), vel: add(go ? mul(e, vr) : V(), V(s, 0, 0), c.type === 'roll' && tj < 0.42 ? 0.8 : 0) }; // 正面ぎみのロールは、ネットのそばから離れる向きへ踏みこむ
      const y0 = yawOf(V(s, 0, 0)) + K.twJ * sg; p.faceT = y0 + wrap(yawOf(e) - y0) * (AP ? 0.5 : 0.75) * clamp((vr - 1) / 1, 0, 1) * smooth((tj - 0.18) / 0.25);
    } else { p.goal = { ...c.rootC, t: N.man ? Math.max(0.01, left0 - 0.12) : left0, top: 5.6 }; if (N.man && left0 < 0.6) p.faceT = c.yawC; } /* 自分で押すときは、少し早めに着いて向きも合わせておく */
    if (hum && !this.arm && !K && hlen(this.stick) > 0.15 && !(N.man && left0 < 0.6)) { p.stick = this.stick; p.dash = this.dash; }
    const left = (c.k - this.k) * DT, lock = LOCK[c.type]; if (left > lock || left < (K ? K.late - 0.03 : N.man && (c.type !== 'head' || keep) ? LATE - 0.005 : p.quick > this.k ? 0.125 : 0.2)) return; if (N.whiff && !(hum && this.arm)) { p.goal = null; return; }
    let go = !hum || !!this.arm; if (hum && !go) { if (K) return; go = this.assist && (!N.man || N.cov); } if (go && N.man && this.arm && !(this.qt && this.qt.res === 'good') && !(N.it === 'head' && c.type !== 'head') && (c.k - N.ik) * DT > 0.025 && N.u <= 0) { N.u = Math.min(N.u, -clamp(((c.k - N.ik) * DT - 0.02) / 0.05, 0, 1)); if (this.rq) this.rq.res = 'late'; } if (!go) return;
    if (kind === 'feint' && !K) kind = 'back'; if (kind === 'attack' && !K) kind = c.type === 'head' && c.B.y > 1.62 && Math.abs(c.B.x) < 2.6 ? 'attack' : 'back';
    const fake = kind === 'feint' ? this.look(p, N, c.B) : null, read = hum && kind === 'attack' ? this.look(p, N, c.B) : null; p.begin(c.type, c.k - this.k, c.B, c.foot, c.yawC, this.launcher(p, N, kind, c.k), { name: { pass: 'レシーブ', toss: N.self ? '自分へトス' : 'トス', back: '返球', feint: 'フェイント', attack: K ? KIND[c.type] : 'ヘディングアタック' }[kind], kind, run }); p.act.vread = read; if (fake) { p.act.vfake = fake; p.act.kb = Math.min(p.act.kb, p.act.kc - Math.round(0.09 * HZ)); }
  }
  judgeTiming(q) { const Q = this.qt; Q.at = q; Q.res = q < Q.lo ? 'early' : q <= Q.hi ? 'good' : q <= Q.hi + 0.14 ? 'late' : 'none'; this.events.push({ t: 'timing', res: Q.res }); return Q.res; }
  press(key) { // J 味方へレシーブ・トス / K 攻撃・ブロック / L 1・2本目は自分へ、3本目はフェイント
    if (this.phase !== 'rally') return;
    if (key === 'K' && !this.blk && this.lateB && this.k - this.lateB.k <= 0.035 * HZ && !this.lateB.b.p.act && (!this.next || this.next.p !== this.lateB.b.p)) { const L = this.lateB, q = L.b.p, z = this.courseZ(L.A, q, 0.8); this.hop = this.k; this.lateB = null; this.blk = L.b; this.block(q, z, clamp(z - q.p.z, -0.3, 0.3), L.A.vout, BLATE); this.blk = null; return; } // 打たれた直後（ほぼ同時）に押したときも、まだ間に合う
    const d = this.touch.side === 0; if (this.qt && d && this.touch.n === 0 && !this.qt.go && !this.leave) { if (key === 'K' || this.qt.res || this.judgeTiming(this.timing()) === 'early') return; }
    if (!d && this.manual && key !== 'K') { const P = this.pre; this.pre = P && this.k - P.last < 0.45 * HZ ? { ...P, last: this.k } : { key, k: this.k, last: this.k }; } /* 打たれる直前のひと押しを覚えておく。連打では、最初に押した時刻で決まる */
    if (d) this.tried = key; if (this.next && d && this.next.side === 0) { const N = this.next; if (N.man && !this.arm && !N.p.act) { if (!(this.qt && this.qt.res === 'good')) this.judgeRecv(N, this.k); if (N.c && (N.c.k - this.k) * DT < LATE) N.c = null; } if (!this.arm) this.arm = { key, k: this.k, pow: 0, h: 0, held: true, ax: this.stick.x * 0.4, az: this.stick.z * 0.4 }; else if (key === 'L' && this.arm.key === 'K' && this.touch.n >= 1) { if (this.next.p.act) this.toFeint(this.next.p, this.next); else if (this.touch.n === 1) this.arm.f = true; else this.arm.key = 'L'; } else if (key !== 'K' && this.arm.key !== 'K' && this.touch.n < 2) this.arm.key = key; }
    else if (key === 'K' && this.blk && this.blk.p.side < 0 && !this.blk.p.act && Math.abs(this.blk.p.p.x) < 2.2) { this.hop = this.k; const q = this.blk.p, P = this.next && this.next.p, late = P && P.act && P.act.K ? clamp(BLATE + 0.02 - (P.act.kc - this.k) * DT, 0, BLATE) : 0, z = P && P.act && P.act.B ? this.courseZ(P.act, q, Math.max(0.8 * late / BLATE, 0.8 * q.ab.blk)) : P ? P.p.z : q.p.z; this.block(q, z, Math.abs(this.stick.z) > 0.2 ? this.stick.z * 0.35 : clamp(z - q.p.z, -0.3 * (1 + 0.5 * q.ab.blk), 0.3 * (1 + 0.5 * q.ab.blk)), P && P.act && (P.act.vfake || P.act.vread || P.act.vout), late); }
  }
  guess(N, L, b) { // あなたのアタックへの相手の読み：外れると逆や前後の違う所へ動くか、迷って動かない。早くから同じ方向をねらっているほど読まれやすい
    const A = N.p.act, a = this.arm || {}, tell = clamp((a.rt || 0) / 0.6, 0, 1) * clamp(Math.abs(a.az || 0) / 0.5, 0, 1), sure = L.sure * lerp(0.75, 1.2, tell), v = A.vfake || A.vread || A.vout, w = this.rnd(), r = this.rnd(), z = b.p.z, sz = Math.abs(z) < 0.5 ? (r < 0.5 ? -1 : 1) : -Math.sign(z);
    if (this.blk) { const c = this.courseZ(A, this.blk.p) - A.B.z, ok = this.rnd() < sure; N.gz = A.B.z + (ok ? c : Math.abs(c) < 0.12 ? sz * 0.45 : -c); N.gv = ok ? v : V(v.x, v.y, Math.abs(c) < 0.12 ? v.x * 0.4 * sz : -v.z); }
    N.read = this.rnd() < sure; if (N.read) return true; if (w < 0.25) return false; if (w < 0.7) b.p.z = sz * lerp(0.7, 2.3, r); else { b.p.x = Math.sign(b.p.x) * (Math.abs(b.p.x) > 3.8 ? lerp(1.8, 2.8, r) : lerp(4.6, 5.6, r)); b.p.z *= 0.4; } return true;
  }
  courseZ(A, q, see = 0) { const v = A.vfake || A.vread || A.vout; const z = A.B.z + (v && Math.abs(v.x) > 3 ? 0.8 * clamp(v.z / v.x * (q.side * 0.3 - A.B.x), -0.6, 0.6) : 0); if (!see) return z; const w = A.vout, x = q.p.x - q.side * 0.25; return lerp(z, clamp(A.B.z + (w && Math.abs(w.x) > 3 ? clamp(w.z / w.x * (x - A.B.x), -1.3, 1.3) : 0), -2.5, 2.5), see); } // 打つ人の体の向きから読んだ、ネット際でのコース see = 打たれる瞬間まで待ったぶん、本当の通り道が見えている（0〜1）
  runIn() { // 遠い側のトスへのブロック：その場で打つ人を見て待ち、打点の時刻に合わせて走りこむ
    const K = this.blk, q = K.p, N = this.next; if (q.act || !N) return; const A = N.p.act, hum = q.side < 0 && this.human; if (!K.go && !hum) return;
    const c = A && A.K ? A : N.c; if (!c || !c.B) return; const mine = this.human && N.p.side < 0, z = clamp((A && A.K ? mine ? N.gz ?? A.B.z : this.courseZ(A, q) : c.B.z) + K.err * (hum ? 0 : 1), -2.4, 2.4), left = ((A && A.K ? A.kc : c.k) - this.k) * DT - (hum ? 0.42 : 0.36); K.at = z;
    if (!K.run) { K.s = Math.sign(z - q.p.z) || 1; K.V = clamp((Math.sqrt(0.034 + Math.max(0, Math.abs(z - q.p.z) - 0.535) / 7) - 0.1845) * 14, 0.8, 4); } // 近ければ軽く、遠ければ速く
    const D = K.s * (z - q.p.z) - 0.535 - 0.1845 * K.V; if (!K.run) { q.faceT = yawOf(flat(sub(N.p.p, q.p))); if (left > Math.max(0, D) / K.V + K.V / 28 + 0.06) return; K.run = true; }
    if (left > 0) q.goal = { ...V(q.side * 0.95, 0, q.p.z), vel: V(0, 0, K.s * clamp(D / Math.max(left, 0.08), K.V * 0.45, 4.6)), cap: 4.6 }; else q.goal = { ...V(q.side * 0.95, 0, z), top: 4.4 }; q.faceT = yawOf(V(-q.side * 0.35, 0, K.s));
  }
  block(q, z, dz, v, quick) { const o = z - q.p.z, w = this.blk && this.blk.run, vz = q.v.z; if (w && Math.abs(vz) > 1.2) { const c = Math.sign(vz); q.startBlock(c * clamp(c * o, 0.34 + 0.12 * Math.abs(vz), 1.5), 'foot', null, quick); } /* 走りこんで、そのまま足で */ else if (Math.abs(o) < 0.3) q.startBlock(dz, 'back', v, quick); else q.startBlock(clamp(o, -1, 1), 'foot', null, quick); } // 正面に入れていれば背中、ずれていれば横向きで足を伸ばす
  release() { if (this.arm) this.arm.held = false; }
  bump(p, k = 1, vb = V()) { // 体にめり込んだボールを押し戻し、当たった面で跳ね返す。k = 跳ね返りの強さ、vb = 体が動いている速さ
    let part = null, at = null, dvMax = 0; const b = this.ball;
    for (let pass = 0; pass < 3; pass++) { let best = null; for (const [name, a, c, r, e, w] of p.solids()) { const ab = sub(c, a), t = clamp(dot(sub(b.p, a), ab) / (dot(ab, ab) || 1), 0, 1), q0 = add(a, ab, t), q = w ? add(q0, w, clamp(dot(sub(b.p, q0), w) / dot(w, w), -1, 1)) : q0, d = sub(b.p, q), l = len(d), o = r + R - l; if (o > 0 && (!best || o > best.o)) best = { o, n: l > 1e-4 ? mul(d, 1 / l) : V(-p.side, 0, 0), q, r, e, name }; }
      if (!best) break; const { n, q, r, e, name } = best, u = sub(b.v, vb), vn = dot(u, n); b.p = add(q, n, r + R + 1e-4); part = part || name; at = at || add(q, n, r); if (vn < 0) { const vt = add(u, n, -vn); b.v = add(add(add(u, n, -(1 + e * k) * vn), vt, -0.2), vb); if (-vn > dvMax) { dvMax = -vn; part = name; at = add(q, n, r); } } }
    if (b.p.y < R) b.p.y = R; return { part, at, dvMax };
  }
  steer(p) { // ブロックのうまい選手：当てる面を相手コートへ向けて、跳ね返りをコートの中へ落とす（うまいほど、うまくいく割合が高い）
    const b = this.ball, s = -p.side, fall = y => (y + Math.sqrt(y * y + 2 * G * Math.max(0, b.p.y - R))) / G; if (this.rnd() >= p.ab.blk) return; let vy = clamp(b.v.y, -1, 2.5), t = fall(vy), x = s * clamp(s * (b.p.x + b.v.x * t), 1.3, CL - 1.2), z = clamp(b.p.z + b.v.z * t, 0.7 - CW, CW - 0.7), vx = 0;
    for (let i = 0; i < 16; i++) { t = fall(vy); vx = (x - b.p.x) / t; const n = Math.max(0, -b.p.x / vx); if (b.p.y + vy * n - G * n * n / 2 > netTop(b.p.z) + R + 0.06) break; vy += 0.25; }
    b.v = V(vx, vy, (z - b.p.z) / t); this.path = null;
  }
  bodies() { // 受けきれずに体へ当たったボール：通り抜けずに跳ね返り、1回触ったことになる
    if (this.phase !== 'rally' && this.phase !== 'dead') return; const live = this.phase === 'rally', b = this.ball;
    for (const p of this.all) { const A = p.act; if (hlen(sub(b.p, p.p)) > 1.5 || (p === this.hitBy && this.k - this.hitK < 0.35 * HZ) || (A && (A.type === 'block' ? this.k > A.kj : live && !A.done))) continue; // 蹴ろうとしている人と、いま打った人の自分の球は除く
      const { part, at, dvMax } = this.bump(p, 0.62, p.v); if (!part) continue; this.path = null; b.w = mul(b.w, 0.6); if (!live) continue;
      const s = p.side > 0 ? 1 : 0, same = this.k - (p.bodyK ?? -999) < 0.35 * HZ, T = this.touch, from = this.lastSide; p.bodyK = this.k; this.over0 = false; this.cord = 0; this.shot = false; this.lastSide = s; this.offBlk = true; this.solo = null; this.dink = null;
      if (!same) { if (T.side !== s) { T.side = s; T.n = 0; } T.n++; T.last = p; this.held0 = { ...T }; this.events.push({ t: 'body', p, side: p.side, part, n: T.n, k: this.k, hit: at, v: dvMax, same: from === s, own: this.hitBy === p, from: this.lastHit }); }
      for (const q of this.all) if (q.act && q.act.type !== 'block' && !q.act.done) q.act.done = true; if (T.n > 3) return this.point(s, 'four'); this.assign();
    }
  }
  contacts() {
    for (const p of this.all) { const A = p.act; if (!A || A.done || this.k !== A.kc) continue; A.done = true; const g = p.gap(A);
      if (g > MAX_GAP || this.ball.floor) { this.stats.miss++; this.events.push({ t: 'miss', gap: g, type: A.type, side: p.side }); if (this.next?.p === p) this.next = null; continue; }
      const N0 = this.next, own = !!N0 && N0.p === p && N0.self && this.phase === 'rally'; if ((own || (p === this.setter && A.meta.kind === 'pass')) && A.G) A.ke = Math.min(A.ke, A.kc + Math.round(0.36 * HZ)); // 自分で続けて触るときは、すぐ次へ動き出す
      this.lateB = this.human && p.side > 0 && A.K && !A.feint && this.phase === 'rally' && this.blk && this.blk.p.side < 0 && !this.blk.p.act && Math.abs(this.blk.p.p.x) < 2.2 ? { b: this.blk, A, k: this.k } : null; // 打たれた瞬間に、まだ跳んでいないブロッカー
      const v0 = this.ball.v; this.ball.v = { ...A.vout }; const dv = sub(A.vout, v0); this.ball.w = add(mul(cross(A.spec.n, norm(dv)), 8), rightOf(norm(flat(A.vout))), A.feint ? -5 : A.K ? -30 : A.type === 'serve' ? -14 : 9); this.path = null; this.offBlk = false; this.hitBy = p; this.hitK = this.k; this.lastSide = p.side > 0 ? 1 : 0; this.over0 = A.vout.x * p.side < 0 && A.meta.kind !== 'pass' && A.meta.kind !== 'toss'; this.cord = 0;
      if (this.phase === 'throw') { this.phase = 'rally'; this.t = 0; this.touch = { side: this.server, n: 3, last: p }; } else { if (this.touch.side !== this.lastSide) { this.touch.side = this.lastSide; this.touch.n = 0; } this.touch.n++; this.touch.last = p; }
      this.solo = own && this.touch.n < 3 ? p : null; this.lob = A.meta.kind === 'toss' && LOWT[A.type] ? N0 && N0.p === p && N0.mis[0] < LUCK ? 'scis' : 'low' : null; this.stats.hits++; this.stats.rally++; this.lastHit = A.type === 'serve' && A.feint ? 'dink' : A.type; this.dink = A.feint ? { side: this.lastSide, wall: this.wall(p.side), serve: A.type === 'serve' } : null; if (p.side < 0 && this.qt) this.qt.done = true; this.stats.gap = Math.max(this.stats.gap, g);
      this.held0 = { ...this.touch }; this.shot = this.human && p.side < 0 && (A.type === 'serve' || A.meta.kind === 'attack'); const key = p.side < 0 ? this.arm ? this.arm.key : this.tried || null : null; this.tried = null; this.events.push({ t: 'hit', k: this.k, p, type: A.type, foot: A.foot, name: A.meta.name, kind: A.meta.kind, self: own, gap: g, speed: len(A.vout), hit: A.spec.hit, side: p.side, land: A.K ? A.kl - A.kc : 0, y: A.B.y, d: norm(flat(A.vout)), f: A.f, out: A.out, feint: !!A.feint, key, h: this.high() });
      const J = p.side < 0 && A.type !== 'serve' && { recv: () => !!this.qt && this.qt.res === 'good', dig: () => !!key && (!this.manual || !!this.rq && this.rq.res === 'good'), toss: () => !!key, block: () => false }[this.drill]; if (J) this.finish(J(), 'touch'); else this.assign();
    }
    // ブロック：体のどこに当たっても跳ね返り、通り抜けない
    for (const p of this.all) { const A = p.act; if (!A || A.type !== 'block' || this.k <= A.kj || this.phase === 'throw') continue; const { part, at, dvMax } = this.bump(p);
      if (part) { this.path = null; this.over0 = false; this.cord = 0; this.shot = false; if (this.phase === 'rally' && (!A.hit || dvMax > 0.6)) { this.lastSide = p.side > 0 ? 1 : 0; this.touch = { side: this.lastSide, n: 1, last: p }; this.offBlk = true; this.solo = null; if (!A.hit && p.ab.blk > 0) this.steer(p); if (!A.hit) this.events.push({ t: 'block', kind: A.kind, part, side: p.side, p, k: this.k, hit: at }); A.hit = true; for (const q of this.all) if (q.act && !q.act.done) q.act.done = true; this.assign(); } } } // 軌道が変わったので、蹴り始めていた人は空振り扱いにしない
    this.bodies();
    if (this.phase === 'rally' && this.ball.net && this.netK !== this.ball.net) { this.netK = this.ball.net; this.path = null; if (this.over0) { this.over0 = false; this.cord = this.k; if (this.touch.side !== this.held0.side) this.touch = { ...this.held0 }; for (const q of this.all) if (q.act && q.act.type !== 'block' && !q.act.done) q.act.done = true; } this.assign(); } // 相手の球がネットに触れたら、守る側はそこで初めて気づいて動き直す
  }
  judge() {
    const f = this.ball.floor, side = f.x > 0 ? 1 : 0, out = this.isOut(f); const net = !out && this.cord && side === this.lastSide; this.point(this.phase === 'throw' ? this.server : out ? this.lastSide ?? this.server : side, out ? this.offBlk ? 'touch' : 'out' : net ? 'net' : ''); }
  point(loser, why) {
    const w = 1 - loser, f = this.ball.floor, cause = !this.shot || !w ? '' : why === 'net' ? 'low' : why === 'out' && f ? Math.abs(f.z) > CW + R ? 'side' : 'over' : ''; this.shot = false; this.score[w]++; this.won = w; this.phase = 'dead'; this.t = 0; this.next = null; this.arm = null; this.blk = null; this.solo = null; if (!this.drill) this.server = 1 - this.server;
    this.stats.n++; this.stats.best = Math.max(this.stats.best, this.stats.rally); const [a, b] = this.score, goal = this.goalPts || 15, top = Math.max(a, b); this.over = !this.drill && (Math.min(a, b) >= goal - 1 ? top >= goal + 2 : top >= goal); /* 14対14になったら、先に17点に届いた側の勝ち */
    this.events.push({ t: 'point', w, why, cause, out: why === 'out' || why === 'touch', rally: this.stats.rally, over: this.over, feint: !!this.dink && !why && this.dink.side === w, dink: !!this.dink && !!this.dink.serve && this.dink.side === w, x: f ? Math.abs(f.x) : 0 });
  }
}
const api = { Match, Player, footGap, headGap, thighGap, IDX, FRAME, RING, HZ, DT, R, FR, HR, HEEL, TOE, AX, CL, CW, NETD, SERVE_X, MAX_GAP, netTop, KIND, LEVELS, SPK, SZONE, DZONE, FILL, cup, aimStep };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Takraw = api;
})(typeof self !== 'undefined' ? self : this);
