// いちばん最初に読むファイル。計算の部品は、すべてこの Takraw に集める
(() => {
  'use strict';
  globalThis.Takraw = {};

  // 大きなクラスを、役割ごとのファイルに分けて書くための道具：addMethods(Player, class { … })
  Takraw.addMethods = (target, part) => {
    const own = Object.getOwnPropertyDescriptors(part.prototype);
    delete own.constructor;
    Object.defineProperties(target.prototype, own);
  };
})();
