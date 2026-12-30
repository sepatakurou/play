// 自動で30点対戦して測るボタン。アドレスに ?lab を付けたときだけ出る
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const S = self.Takraw;
  const { T } = self;
  const Game = self.TakrawGame;
  if (!Game.gl) return;
  const { st } = Game; // screen/game/state.js

  // 計測の表は、アドレスに ?lab を付けたときだけ出す
  if (/[?&]lab\b/.test(location.search)) document.body.classList.add('lab');

  // 画面とは別に、自動対戦を高速で回して測る
  $('#test').addEventListener('click', e => {
    const b = e.currentTarget,
      t = new S.Match({ seed: 77 + ((Math.random() * 1e4) | 0), level: st.level }),
      g = [];
    let pts = 0,
      miss = 0,
      best = 0,
      sp = 0,
      sc = 0;
    t.goalPts = 1e9;
    b.disabled = true;
    $('#out').textContent = '';
    const go = () => {
      for (let i = 0; i < 2600 && pts < 30; i++) {
        t.step();
        for (const e of t.events.splice(0)) {
          if (e.t === 'hit') {
            g.push(Math.max(0, e.gap * 100));
            if (e.type === 'roll' || e.type === 'slide') sp++;
            if (e.type === 'scis' || e.type === 'fall') sc++;
          }
          if (e.t === 'miss') miss++;
          if (e.t === 'point') {
            pts++;
            best = Math.max(best, e.rally);
          }
        }
      }
      b.textContent = T('測定中 {0} / 30点', pts);
      if (pts < 30) {
        setTimeout(go, 0);
        return;
      }
      b.disabled = false;
      b.textContent = T('もう一度30点測る');
      $('#out').textContent = T(
        '30点で{0}回の接触（ロール{1}本、シザース{2}本を含む）。隙間3cm以内は{3}回、最大{4}cm。空振り{5}回。最長ラリー{6}回。',
        g.length,
        sp,
        sc,
        g.filter(v => v <= 3).length,
        Math.max(...g).toFixed(1),
        miss,
        best
      );
    };
    go();
  });
})();
