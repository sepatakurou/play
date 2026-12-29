// 相手の強さ（やさしい・ふつう・つよい）
(() => {
  'use strict';

  const LEVELS = [
    {
      name: 'やさしい',
      serve: 11.5,
      spike: 14,
      err: 0.75,
      miss: 0.16,
      block: 0.3,
      sure: 0.2,
      read: 0.24,
      dodge: 0.25,
      feint: 0.25,
      cover: 0.08,
      dink: 0.12,
      fool: 0.62,
      rz: 0.12,
      quick: 0.05,
      learn: 0.5,
    },
    {
      name: 'ふつう',
      serve: 14,
      spike: 17.5,
      err: 0.5,
      miss: 0.07,
      block: 0.42,
      sure: 0.32,
      read: 0.16,
      dodge: 0.55,
      feint: 0.35,
      cover: 0.12,
      dink: 0.2,
      fool: 0.48,
      rz: 0.1,
      quick: 0.13,
      learn: 0.8,
    },
    {
      name: 'つよい',
      serve: 17,
      spike: 21.5,
      err: 0.32,
      miss: 0.03,
      block: 0.6,
      sure: 0.4,
      read: 0.09,
      dodge: 0.8,
      feint: 0.45,
      cover: 0.2,
      dink: 0.28,
      fool: 0.34,
      rz: 0.08,
      quick: 0.22,
      learn: 0.85,
    },
  ];

  Object.assign(Takraw, { LEVELS });
})();
