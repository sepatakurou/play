// 跳ぶ技の名前と、上の動きの表の対応
(() => {
  'use strict';
  const { SLIDEC, SLIDEO, SLIDEL, SLIDEK, SLIDEB, SLIDEA } = Takraw; // motion/form-slide.js
  const { ROLLC, ROLLO, ROLLL, ROLLK, ROLLB, ROLLA } = Takraw; // motion/form-roll.js
  const { FALLC, FALLO, FALLL, FALLK, FALLB, FALLA } = Takraw; // motion/form-scissors.js

  const FORM = {
    fall: {
      get O() {
        return FALLO;
      },
      get C() {
        return FALLC;
      },
      get L() {
        return FALLL;
      },
      get K() {
        return FALLK;
      },
      get A() {
        return FALLA;
      },
      get B() {
        return FALLB;
      },
    },
    roll: { O: ROLLO, C: ROLLC, L: ROLLL, K: ROLLK, A: ROLLA, B: ROLLB },
    slide: { O: SLIDEO, C: SLIDEC, L: SLIDEL, K: SLIDEK, A: SLIDEA, B: SLIDEB },
  };

  Object.assign(Takraw, { FORM });
})();
