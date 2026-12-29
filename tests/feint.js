// node tests/feint.js [種] [相手の強さ 0-2] [モード see|always|never] : 人が操作してフェイントを打ち、ブロックの有無ごとに決まり方を測る
// see = K で跳び、相手のブロックが見えてから反応時間ぶん遅れて L に切り替える / always = 最初から L / never = K だけ
const S = require('./game.js'),
  I = S.IDX,
  HZ = S.HZ,
  [, , seed = '1', lv = '0', mode = 'always', react = '0.2'] = process.argv,
  m = new S.Match({ seed: +seed * 131, level: +lv, human: true });
m.goalPts = 1e9;
const f = (v, n = 2) => (v ?? NaN).toFixed(n),
  q = (a, p) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * p)] : NaN),
  tri = a => [0.1, 0.5, 0.9].map(p => f(q(a, p))).join('/');
const R = {
    あり: { n: 0, win: 0, clr: [], dz: [], dx: [], apex: [], y: [] },
    なし: { n: 0, win: 0, clr: [], dz: [], dx: [], apex: [], y: [] },
  },
  atk = { あり: [0, 0], なし: [0, 0] };
let pts = 0,
  cur = null,
  plan = null,
  late = 0,
  gap = 0,
  sp = 0,
  types = {},
  why = {},
  back = 0,
  tq = 0,
  held = 0,
  miss = 0;
while (pts < 120 && m.k < 240 * 3600) {
  if (m.phase === 'hold' && m.server === 0 && m.t > 0.4) m.startServe(0.4, 0, 0);
  const N = m.next,
    mine = m.phase === 'rally' && m.touch.side === 0 && N && N.side === 0;
  if (mine && !m.arm && !N.p.act) {
    if (m.touch.n < 2) {
      if (m.k - N.t0 > 0.25 * HZ && !m.leave) {
        m.press('J');
        held = m.k + [0.05, 0.25, 0.6][tq++ % 3] * HZ;
      }
    } else if (N.c && S.SPK[N.c.type] && (N.c.k - m.k) / HZ < 0.72) {
      m.press(mode === 'always' ? 'L' : 'K');
      held = m.k + 0.5 * S.FILL * HZ;
      plan = null;
    }
  }
  if (m.arm && m.k > held) m.release();
  if (mode === 'see' && mine && N.p.act && N.p.act.K && !N.p.act.done && !N.p.act.feint) {
    const w = m.wall(-1);
    if (w && !plan) plan = m.k + react * HZ;
    if (plan && m.k >= plan) {
      m.press('L');
      if (!N.p.act.feint) late++;
      plan = 1e12;
    }
  }
  const wl = m.wall(-1);
  m.step();
  const b = m.ball.p;
  if (cur) {
    cur.apex = Math.max(cur.apex, b.y);
    if (
      cur.w &&
      b.x > 0.1 &&
      b.x < 0.95 &&
      Math.abs(b.z - cur.w.p.z) < 0.35 &&
      Math.abs(b.x - cur.w.p.x) < 0.3
    ) {
      let top = 0;
      for (const [, a, c, r] of cur.w.solids()) for (const o of [a, c]) top = Math.max(top, o.y + r);
      cur.clr = Math.min(cur.clr, b.y - S.R - top);
    }
  }
  for (const e of m.events.splice(0)) {
    if (e.t === 'miss' && e.side < 0) miss++;
    if (e.t === 'hit' && e.side < 0) {
      cur = null;
      if (e.kind === 'feint') {
        const w = m.dink.wall;
        cur = { w, wp: { ...(w || m.blk?.p || e.p).p }, clr: 9, apex: 0, key: w ? 'あり' : 'なし' };
        const r = R[cur.key];
        r.n++;
        r.y.push(e.y);
        gap = Math.max(gap, e.gap);
        sp = Math.max(sp, e.speed);
        types[e.type] = (types[e.type] || 0) + 1;
        const l = m.landing();
        if (l) {
          r.dx.push(l.x);
          r.dz.push(Math.abs(l.z - cur.wp.z));
        }
      } else if (e.kind === 'attack' && S.SPK[e.type]) {
        cur = { atk: wl ? 'あり' : 'なし', apex: 0 };
        atk[cur.atk][0]++;
      } else if (e.kind === 'back') back++;
    } else if ((e.t === 'hit' && e.side > 0) || e.t === 'point') {
      if (cur) {
        if (cur.key) {
          const r = R[cur.key];
          if (e.t === 'point' && e.w === 0) r.win++;
          else if (e.t === 'point')
            why[e.why || 'こちらに落ちた'] = (why[e.why || 'こちらに落ちた'] || 0) + 1;
          if (cur.clr < 9) r.clr.push(cur.clr);
          r.apex.push(cur.apex);
        } else if (e.t === 'point' && e.w === 0) atk[cur.atk][1]++;
      }
      cur = null;
    } else if (e.t === 'block' && cur && cur.key)
      why['ブロックに当たった'] = (why['ブロックに当たった'] || 0) + 1;
    if (e.t === 'point') pts++;
  }
}
console.log(
  `相手${S.LEVELS[+lv].name} ${mode} 種${seed}：${pts}点 自分${m.score[0]}-${m.score[1]}相手 隙間最大 ${f(gap * 100)}cm 初速最大 ${f(sp, 1)}m/s 返球 ${back} 空振り ${miss} 切替が遅れた ${late}`,
  JSON.stringify(types),
  JSON.stringify(why)
);
for (const k in R) {
  const r = R[k];
  if (r.n)
    console.log(
      `  フェイント ブロック${k} ${r.n}本 決まった ${r.win}（${f((100 * r.win) / r.n, 0)}%）| 打点 ${tri(r.y)} 頂点 ${tri(r.apex)} | 落ちる所 ネットから ${tri(r.dx)}m、ブロッカーとの横のずれ ${tri(r.dz)}m | ブロックとの隙間 ${tri(r.clr)}m`
    );
}
for (const k in atk)
  if (atk[k][0])
    console.log(
      `  アタック ブロック${k} ${atk[k][0]}本 そのまま得点 ${atk[k][1]}（${f((100 * atk[k][1]) / atk[k][0], 0)}%）`
    );
