// 引き継ぎコード：コイン・持ち物・着ているもの・ミニゲームの最高記録を、24文字にする。読むときは、打ちまちがいも見つける
// サーバーは使わない。中身はすべてコードの中にある
(() => {
  'use strict';
  const Wear = self.TakrawWear;

  // 持ち物の番号。前に出したコードが読めなくなるので、順番は変えない。足すときは後ろへ（max をこえるときは VER を上げる）
  const BOX = {
    man: {
      max: 12,
      ids: 'basic hawk cat swallow elephant bear tiger crane leopard dragon'.split(' ').map(s => `man_${s}`),
    },
    uni: {
      max: 17,
      ids: 'home leaf sakura sunset weave tiger neon dawn ripple stars matcha peaks ember city harbor dusk roof'
        .split(' ')
        .map(s => `uniform_${s}`),
    },
    trail: { max: 7, ids: 'basic ice fire firefly petal rainbow'.split(' ').map(s => `trail_${s}`) },
  };
  const VER = 1;
  const ABC = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // 0 O 1 I は、見まちがえるので使わない
  const LONG = 24,
    BODY = 104; // 中身のビット数。のこりの16ビットは、打ちまちがいを見つける数

  const most = n => 2 ** n - 1;
  const check = bits => {
    let h = 0x811c9dc5;
    for (const b of bits) h = Math.imul(h ^ (b + 7), 0x01000193) >>> 0;
    return (h ^ (h >>> 16)) & 0xffff;
  };
  // 同じような記録でも、ちがう文字の並びにする
  const mix = (bits, seed) => {
    let s = (seed + 1) * 40503;
    return bits.map(b => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return b ^ (s & 1);
    });
  };
  const put = (bits, v, n) => {
    const x = Math.max(0, Math.min(most(n), Math.floor(v) || 0));
    for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1);
  };

  // o = { c, own, uni, trail, team, best: { rush, ground } }
  function write(o) {
    const b = [];
    put(b, VER, 4);
    put(b, o.c, 20);
    for (const k in BOX)
      for (let i = 1; i <= BOX[k].max; i++) put(b, o.own.includes(BOX[k].ids[i]) ? 1 : 0, 1);
    put(b, BOX.uni.ids.indexOf(o.uni), 5);
    put(b, BOX.trail.ids.indexOf(o.trail), 4);
    for (let i = 0; i < 3; i++) put(b, BOX.man.ids.indexOf(o.team[i]), 5);
    put(b, o.best.rush, 10);
    put(b, o.best.ground, 10);
    const sum = check(b),
      all = mix(b, sum);
    put(all, sum, 16);
    let s = '';
    for (let i = 0; i < LONG; i++) s += ABC[parseInt(all.slice(i * 5, i * 5 + 5).join(''), 2)];
    return s;
  }

  // 打たれた文字をそろえる：小文字・全角・すきま・「-」・リンクごと貼ったものも受けつける
  const clean = s =>
    String(s)
      .normalize('NFKC')
      .replace(/^[^]*move=/, '')
      .toUpperCase()
      .replace(/[^0-9A-Z]/g, '')
      .replace(/[1I]/g, 'L');

  // 正しくないコードなら null
  function read(s) {
    const t = clean(s);
    if (t.length !== LONG) return null;
    const all = [];
    for (const c of t) {
      const n = ABC.indexOf(c);
      if (n < 0) return null;
      put(all, n, 5);
    }
    const num = a => parseInt(a.join(''), 2),
      sum = num(all.slice(BODY)),
      b = mix(all.slice(0, BODY), sum);
    if (check(b) !== sum) return null;
    let at = 0;
    const get = n => num(b.slice(at, (at += n)));
    if (get(4) !== VER) return null;
    const o = { c: get(20), own: [] };
    for (const k in BOX)
      for (let i = 1; i <= BOX[k].max; i++) if (get(1) && BOX[k].ids[i]) o.own.push(BOX[k].ids[i]);
    o.uni = BOX.uni.ids[get(5)];
    o.trail = BOX.trail.ids[get(4)];
    o.team = [0, 0, 0].map(() => BOX.man.ids[get(5)]);
    o.best = { rush: get(10), ground: get(10) };
    return o;
  }

  Wear.code = { write, read, clean, LONG, BOX };
})();
