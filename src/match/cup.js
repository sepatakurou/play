// 大会の計算：組み合わせ、ほかの試合の結果、勝ち上がり、順位表、賞金。画面は screen/cup.js
//
// トーナメント：8つの国の代表戦（match/nations.js）。負けたら終わりで、3回勝てば優勝
// リーグ戦：8つのクラブ（match/clubs.js）の総当たり（7節）。勝てば勝ち点2、負ければ0。勝ち点、セットの差、点の差の順でくらべる
// どちらも、いまの大会を R = { kind, seed, level, len, ids, rounds, end } の形で持つ。そのまま保存できる
//   kind = 't'（トーナメント）か 'l'（リーグ戦）、level = 難易度、len = 試合の長さ、ids = 出るチーム（'me' は自分）
//   rounds = [[{ a, b, s }, …], …]。a・b = ids の番号、s = 取った点 [[a の点, b の点], …]（まだなら null）
//   home = 自分がえらんだ国（トーナメントだけ）
//   end = 自分の順位（まだなら 0）。トーナメントの準決勝で負けたら 3、準々決勝なら 5
(() => {
  'use strict';
  const { CLUBS } = Takraw; // match/clubs.js
  const { NATIONS, nationOf, teamOf } = Takraw; // match/nations.js

  const SIZE = 8;
  const WIN = 2; // 勝ち点
  // 順位ごとの賞金：その長さの試合に1回勝ったときのコインの何倍か
  const PRIZE = { t: { 1: 3, 2: 1.5, 3: 0.5 }, l: { 1: 5, 2: 3, 3: 2, 4: 1 } };
  // 強さの差1つで、1点の取りやすさがどれだけ変わるか
  const EDGE = 0.013;

  const random = seed => {
    let s = seed | 0;
    return () => {
      let t = (s = (s + 0x6d2b79f5) | 0);
      t = Math.imul(t ^ (t >>> 15), 1 | t);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const shuffle = (list, rnd) => {
    const l = [...list];
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  };

  // 取ったセットの数 [a, b]
  const count = s => s.reduce((n, [x, y]) => (n[x > y ? 0 : 1]++, n), [0, 0]);
  // 勝ったほうの番号
  const winner = g => {
    const [x, y] = count(g.s);
    return x > y ? g.a : g.b;
  };

  // 自分のいない試合の結果。1点ずつくじを引く。14対14（5点の試合なら4対4）になったら、先に17点（7点）
  const guess = (R, g, rnd, { goal, need }) => {
    const rank = i => teamOf(R.ids[i]).rank,
      p = 0.5 + EDGE * (rank(g.a) - rank(g.b)),
      s = [];
    while (!count(s).includes(need)) {
      const v = [0, 0];
      let top = goal;
      while (Math.max(...v) < top) {
        v[rnd() < p ? 0 : 1]++;
        if (Math.min(...v) === goal - 1) top = goal + 2;
      }
      s.push(v);
    }
    return s;
  };

  const game = (a, b) => ({ a, b, s: null });
  // 総当たりの組み合わせ。自分は 0 番で、r 節に r + 1 番のクラブと当たる
  const table = () =>
    Array.from({ length: SIZE - 1 }, (_, r) => {
      const at = k => 1 + ((r + k + SIZE - 1) % (SIZE - 1));
      return [
        r % 2 ? game(at(0), 0) : game(0, at(0)),
        ...[1, 2, 3].map(k => ((r + k) % 2 ? game(at(k), at(-k)) : game(at(-k), at(k)))),
      ];
    });

  // リーグ戦。skip = 出さないユニフォーム（自分が着ているもの）
  function league(R, skip, rnd) {
    const L = shuffle(
      CLUBS.filter(c => c.kit !== skip),
      rnd
    )
      .slice(0, SIZE - 1)
      .sort((a, b) => a.rank - b.rank)
      .map(c => c.id);
    // だんだん強い相手になる。となりどうしだけを入れかえて、毎回ちがう順にする。いちばん強いクラブは最終節
    for (let i = 0; i < SIZE - 3; i++) if (rnd() < 0.5) [L[i], L[i + 1]] = [L[i + 1], L[i]];
    R.ids = ['me', ...L];
    R.rounds = table();
    return R;
  }
  // 代表戦。1回戦は弱いほうの3つのどれか。いちばん強い2つの国は、反対の山（自分がその1つなら、もう1つとは決勝で当たる）
  const BIG = 9; // この強さから上が、優勝候補
  function knockout(R, home, rnd) {
    const L = shuffle(
      NATIONS.filter(o => o.id !== home),
      rnd
    ).sort((a, b) => a.rank - b.rank);
    let far = L.pop(),
      near = L.pop();
    if (near.rank >= BIG && rnd() < 0.5) [far, near] = [near, far];
    const [q] = L.splice(Math.floor(rnd() * 3), 1),
      [a, b, c, d] = shuffle(L, rnd),
      side = (p, r, s, t) =>
        shuffle([shuffle([p, r], rnd), shuffle([s, t], rnd)], rnd).map(l => l.map(o => o.id));
    R.home = home;
    R.ids = shuffle([side({ id: 'me' }, q, near, a), side(far, b, c, d)], rnd).flat(2);
    R.rounds = [[0, 2, 4, 6].map(i => game(i, i + 1))];
    return R;
  }
  // 新しい大会。home = 自分の国（トーナメント）、skip = 自分のユニフォーム（リーグ戦）
  function make({ kind, seed, level, len, skip, home }) {
    const R = { kind, seed, level, len, ids: null, rounds: [], end: 0 };
    return kind === 'l' ? league(R, skip, random(seed)) : knockout(R, home, random(seed));
  }

  // いまの節（回戦）の番号
  const now = R => R.rounds.findIndex(l => l.some(g => !g.s));
  const me = R => R.ids.indexOf('me');
  // 自分の次の試合 { r, g, foe = 相手のクラブか国, side = 自分が a なら 0 }
  const next = R => {
    if (R.end) return null;
    const r = now(R),
      i = me(R),
      g = R.rounds[r].find(x => x.a === i || x.b === i),
      side = g.a === i ? 0 : 1;
    return { r, g, side, foe: teamOf(R.ids[side ? g.a : g.b]) };
  };

  // その節の、残りの試合の結果を出す
  const fill = (R, r, rule) => {
    const rnd = random(R.seed * 31 + r + 1);
    for (const g of R.rounds[r]) if (!g.s) g.s = guess(R, g, rnd, rule);
  };
  // 勝った4チーム（2チーム）で、次の回戦の組み合わせを作る
  const climb = R => {
    const w = R.rounds.at(-1).map(winner);
    R.rounds.push(w.flatMap((v, i) => (i % 2 ? [] : [game(v, w[i + 1])])));
  };

  // 自分の試合の結果を入れる。sets = [[自分の点, 相手の点], …]、rule = { goal, need }
  function play(R, sets, rule) {
    const { r, g, side } = next(R);
    g.s = sets.map(([x, y]) => (side ? [y, x] : [x, y]));
    fill(R, r, rule);
    if (R.kind === 'l') {
      if (r === SIZE - 2) R.end = rows(R).findIndex(o => o.i === 0) + 1;
      return R;
    }
    const won = winner(g) === me(R);
    if (r === 2) R.end = won ? 1 : 2;
    else if (!won) R.end = r ? 3 : 5;
    // 自分が負けたあとも、優勝が決まるところまで進める
    while (R.rounds.at(-1).length > 1) {
      climb(R);
      if (!R.end) break;
      fill(R, R.rounds.length - 1, rule);
    }
    return R;
  }

  // 順位表：1位から順に { i = ids の番号, n = 試合, w = 勝ち, l = 負け, set = セットの差, pt = 点の差, p = 勝ち点 }
  function rows(R) {
    const T = R.ids.map((_, i) => ({ i, n: 0, w: 0, l: 0, set: 0, pt: 0, p: 0 }));
    for (const g of R.rounds.flat()) {
      if (!g.s) continue;
      const [x, y] = count(g.s),
        d = g.s.reduce((n, [u, v]) => n + u - v, 0);
      for (const [i, s] of [
        [g.a, 1],
        [g.b, -1],
      ]) {
        const t = T[i],
          won = s * (x - y) > 0;
        t.n++;
        t[won ? 'w' : 'l']++;
        t.set += s * (x - y);
        t.pt += s * d;
        t.p += won ? WIN : 0;
      }
    }
    return T.sort((a, b) => b.p - a.p || b.set - a.set || b.pt - a.pt || a.i - b.i);
  }

  // 優勝したチーム（ids の番号。まだなら -1）
  const champ = R => (!R.end ? -1 : R.kind === 'l' ? rows(R)[0].i : winner(R.rounds.at(-1)[0]));
  // 賞金。one = その長さの試合に1回勝ったときのコイン
  const prize = (kind, end, one) => Math.round((PRIZE[kind][end] || 0) * one);

  // 保存してあったものが、使える形か
  const fine = R => {
    try {
      return (
        ['t', 'l'].includes(R.kind) &&
        [0, 1, 2].includes(R.level) &&
        [0, 1, 2].includes(R.len) &&
        Number.isFinite(R.seed) &&
        R.ids.length === SIZE &&
        me(R) >= 0 &&
        new Set(R.ids).size === SIZE &&
        (R.kind === 'l'
          ? R.ids.every(id => id === 'me' || CLUBS.some(c => c.id === id))
          : nationOf(R.home) && R.ids.every(id => id === 'me' || (id !== R.home && nationOf(id)))) &&
        R.rounds.every(l =>
          l.every(g => R.ids[g.a] && R.ids[g.b] && (!g.s || g.s.every(v => v.length === 2)))
        ) &&
        (R.end ? champ(R) >= 0 : !!next(R))
      );
    } catch (x) {
      return false;
    }
  };

  Takraw.Cup = { make, next, play, rows, champ, prize, count, winner, fine, PRIZE, me };
})();
