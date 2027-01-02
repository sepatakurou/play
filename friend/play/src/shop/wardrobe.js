// コインと持ち物：もらう、買う、身につける、この端末に保存する
// Web版は、コインも持ち物もこの端末の中だけに保存する。アプリ版の限定品（uniform_starter、trail_gold）はここには出さない
(() => {
  'use strict';
  const MEN = self.Takraw.CHARACTERS;
  const Wear = self.TakrawWear;
  const { css } = Wear; // shop/colors.js
  const { UNI } = Wear; // shop/uniforms.js
  const { TRAIL, shade } = Wear; // shop/trails.js
  const { paint, thumb } = Wear; // shop/pictures.js

  const KEY = takrawKey('wear');

  // 試合の長さ（5点・1セット・3セット）ごとのコイン：[勝ち, 負け]
  const PAY = [
    [20, 10],
    [50, 25],
    [100, 50],
  ];
  const LIST = { man: MEN, uni: UNI, trail: TRAIL };
  const at = (slot, id) => LIST[slot].find(o => o.id === id) || LIST[slot][0];
  const B0 = MEN[0].id;
  // 体験版では予告だけの物。前から持っている人も、体験版では使えない（持ち物の記録は消さないので、全部入りでは使える）
  const shut = o => TakrawDemo && !!o.soon;
  // 選手は、自分のポジションでだけ使える。いつもの選手（job なし）は、どこでも
  const JOB = 'STA';
  const fits = (o, i) => !o.job || o.job === JOB[i];

  // team = ポジションごとの選手 [サーバー, トサー, アタッカー]、pos = いま選んでいるポジション
  let D = { c: 0, own: [], uni: UNI[0].id, trail: TRAIL[0].id, team: [B0, B0, B0] };
  let seen = {};
  let lent = null; // 代表戦のあいだだけ着る、国のユニフォーム
  let pos = 0;
  const load = () => {
    try {
      const o = JSON.parse(localStorage.getItem(KEY));
      if (o && typeof o === 'object')
        D = {
          c: Math.max(0, Math.floor(+o.c) || 0),
          own: Array.isArray(o.own) ? o.own.filter(v => typeof v === 'string') : [],
          uni: o.uni,
          trail: o.trail,
          team: Array.isArray(o.team) ? o.team : [],
        };
    } catch (x) {}
    const ok = (s, id) => {
      const t = at(s, id);
      return owns(t) ? t.id : LIST[s][0].id;
    };
    D.uni = ok('uni', D.uni);
    D.trail = ok('trail', D.trail);
    D.team = [0, 1, 2].map(i => {
      const id = ok('man', D.team[i]);
      return fits(at('man', id), i) ? id : B0;
    });
  };
  const using = slot => (slot === 'man' ? D.team[pos] : D[slot]);

  const use = (slot, id) => {
    if (slot !== 'man') D[slot] = id;
    else if (fits(at('man', id), pos)) D.team[pos] = id;
  };
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(D));
    } catch (x) {}
  };
  const owns = o => !o.price || (D.own.includes(o.id) && !shut(o));
  // いまコインでもらえるか（体験版では、soon の物はもらえない）。cup は大会だけのもの
  const sells = o => !owns(o) && !o.cup && !shut(o);
  load();
  const api = {
    PAY,
    LIST,
    thumb,
    shade,
    get coins() {
      return D.c;
    },
    owns,
    sells,
    get: at,

    // いま見えているもの（試着をふくむ）
    now: slot => (slot === 'uni' && lent) || at(slot, seen[slot] ?? using(slot)),
    // 国のユニフォームを借りる。null なら返す（screen/game/rivals.js）
    lend: o => (lent = o),
    worn: using,
    get pos() {
      return pos;
    },
    set pos(i) {
      pos = i;
      delete seen.man;
    },

    fits,
    man: i => at('man', i === pos && seen.man ? seen.man : D.team[i]),
    // 試合の計算にわたす能力
    power: i => self.Takraw.abilityOf(at('man', D.team[i])),
    try(slot, id) {
      seen[slot] = at(slot, id).id;
      if (owns(at(slot, id))) this.wear(slot, id);
    },
    wear(slot, id) {
      load();
      const o = at(slot, id);
      if (!owns(o)) return;
      use(slot, o.id);
      save();
    },
    reset() {
      const ch = Object.keys(seen).some(s => seen[s] !== using(s));
      seen = {};
      return ch;
    },
    buy(slot, id) {
      load();
      const o = at(slot, id);
      if (!sells(o) || D.c < o.price) return false;
      D.c -= o.price;
      D.own.push(o.id);
      use(slot, o.id);
      save();
      return true;
    },
    earn(len, win) {
      load();
      const n = PAY[len][win ? 0 : 1];
      D.c += n;
      save();
      return n;
    },
    // ミニゲームのコイン（match/mini.js）
    gift(n) {
      load();
      D.c += n;
      save();
    },
    // 引き継ぎ（shop/code.js・screen/move.js）：いまの記録を写す、まるごと入れかえる
    copy() {
      load();
      return { ...D, own: [...D.own], team: [...D.team] };
    },
    swap({ c, own, uni, trail, team }) {
      D = { c, own, uni, trail, team };
      seen = {};
      save();
      load();
      save();
    },
    can: () => Object.values(LIST).some(l => l.some(o => sells(o) && o.price <= D.c)),
    sheet: im => paint(im, self.TakrawWear.now('uni')),
    num: () => css(self.TakrawWear.now('uni').num),
  };

  // coins と pos は読むたびに今の値を返すので、そのままの形で写す
  Object.defineProperties(Wear, Object.getOwnPropertyDescriptors(api));
})();
