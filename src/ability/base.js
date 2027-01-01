// 能力の基本。いつもの選手がこの値で、ほかの選手はここからの差で決まる
(() => {
  'use strict';

  // 選手の能力：atk 打つ速さ・srv サーブの速さ・spd 足の速さ（倍）、rec 受けるうまさ・blk ブロック（-1〜1）。これが基本の選手
  const AB0 = { atk: 1, srv: 1, spd: 1, rec: 0, blk: 0 };

  // キャラの ab（1〜10 の5つ。5 が基本）を、試合の計算で使う値に直す
  const abilityOf = character => {
    const [attack, serve, receive, speed, block] = character.ab.map(q => (q - 5) / 5);
    return {
      id: character.id,
      form: character.form,
      like: character.like,
      curve: character.curve,
      foot: character.foot,
      joy: character.joy,
      atk: 1 + 0.2 * attack,
      srv: 1 + 0.2 * serve,
      rec: receive,
      spd: 1 + 0.25 * speed,
      blk: block,
    };
  };

  Object.assign(Takraw, { AB0, abilityOf });
})();
