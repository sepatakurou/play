// ネコ：どんな球もやわらかく受ける
(() => {
  'use strict';
  const { addCharacter } = Takraw;
  const { both } = Takraw; // characters/roster.js
  const { SERVE_INSIDE } = Takraw; // motion/form-serve-inside.js

  addCharacter({
    id: 'man_cat',
    name: 'ネコ',
    type: 'どんな球もやわらかく受ける',
    price: 800,
    ab: [4, 4, 9, 7, 4],
    job: 'S',
    show: ['inside', 'dink'],
    look: {
      mix: [-0.2, 0.1, 1.1, 0, 0, 0],
      hair: 3,
      shave: 0.85,
      tone: [0.93, 0.8, 0.71],
      hairc: 0x1e1c1b,
      fit: [-0.004, -0.003, -0.002, -0.002],
      wrap: both('fa', 0.72, 0.92),
    },
    form: 'inside',
    motion: SERVE_INSIDE,
    face: 'data:image/webp;base64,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',
  });
})();
