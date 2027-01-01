// 点のあと、だれが、どの喜び方・悔しがり方をするか。決めた人は選手ごとの形（characters/ の joy）、大事な点ほど大きく、同じものは続けない
(() => {
  'use strict';
  const LifeKit = self.TakrawLife;

  // 点の重さごとの、よく出る順。[名前, 出やすさ]
  const JOY = {
    star: [
      ['roar', 2],
      ['pump', 2],
      ['punch', 2],
      ['both', 1],
    ],
    mate: [
      ['point', 3],
      ['clap', 3],
      ['both', 3],
      ['pump', 3],
      ['roar', 1],
    ],
    big: [
      ['roar', 3],
      ['both', 3],
      ['punch', 2],
      ['pump', 1],
    ],
    drill: [
      ['pump', 2],
      ['both', 1],
      ['clap', 1],
    ],
  };
  const SAD = {
    last: [
      ['sky', 3],
      ['slam', 3],
      ['pound', 2],
      ['squat', 2],
      ['kneel', 1],
    ],
    mate: [
      ['slump', 3],
      ['open', 3],
      ['sky', 1],
      ['', 3],
    ],
    big: [
      ['kneel', 3],
      ['squat', 3],
      ['pound', 2],
      ['sky', 2],
      ['slam', 1],
    ],
    drill: [
      ['slump', 1],
      ['open', 1],
    ],
  };
  const OWN = 0.45; // ふつうの点で、決めた人が自分だけの形を見せる割合
  const SHORT = { win: 'pump', lose: 'slump' }; // 残りの時間が短いとき

  let now = { m: null, k: -1, by: null }, // いまの点で、だれが何をするか
    was = []; // 前の点で出たもの

  function draw(list, rnd, used) {
    // 同じ点では、だれとも同じにならない。前の点と同じものも、なるべくさける
    const free = list.filter(([n]) => !n || !used.includes(n)),
      L = free.filter(([n]) => !was.includes(n)),
      A = L.length ? L : free.length ? free : list;
    let r = rnd() * A.reduce((s, [, w]) => s + w, 0);
    const got = A.find(([, w]) => (r -= w) < 0) || A[0];
    if (got[0]) used.push(got[0]);
    return got[0];
  }

  // m = 試合。全員の分をまとめて決める
  function plan(m, rnd) {
    const by = new Map(),
      used = [],
      star = m.star(),
      last = m.touch.last;
    // 取られた側で、いちばん悔しがる人：最後にさわった人。だれもさわれなかったら、球が落ちた所に近い人
    const side = m.won ? -1 : 1,
      foes = m.all.filter(p => p.side === side),
      b = m.ball.p,
      far = p => Math.hypot(p.p.x - b.x, p.p.z - b.z),
      sorry = last && last.side === side ? last : foes.slice().sort((p, q) => far(p) - far(q))[0];
    const set = (p, name, wait, more) => name && by.set(p, { name, wait, flip: rnd() < 0.5, ...more });
    const joy = star.ab?.joy || 'punch',
      heavy = m.big || m.over;
    const own = !m.drill && (heavy || m.final || rnd() < OWN);
    if (own) used.push(joy);
    set(star, own ? joy : draw(m.drill ? JOY.drill : JOY.star, rnd, used), 0, {
      alt: SHORT.win,
      flip: false,
    });
    for (const p of m.all) {
      if (p === star) continue;
      if (p.side !== side) {
        // とても大きい1点では、走って集まるので、しぐさは無し
        if (m.big > 1) continue;
        const name = draw(m.drill ? JOY.drill : heavy || m.final ? JOY.big : JOY.mate, rnd, used);
        set(p, name, 0.05 + rnd() * 0.2, { alt: SHORT.win, at: name === 'point' ? star : null });
      } else {
        const first = p === sorry,
          kind = m.drill ? 'drill' : heavy || m.final ? 'big' : first ? 'last' : 'mate';
        set(p, draw(SAD[kind], rnd, used), 0.12 + rnd() * (first ? 0.1 : 0.35), {
          alt: SHORT.lose,
          // 試合に負けたときは、しばらくそのまま動けない
          stay: m.final ? 9 : 0,
        });
      }
    }
    was = used;
    return by;
  }

  // p の分（なければ undefined）
  function mood(m, p, rnd) {
    if (now.m !== m || now.k !== m.k) now = { m, k: m.k, by: plan(m, rnd) };
    return now.by.get(p);
  }

  Object.assign(LifeKit, { mood });
})();
