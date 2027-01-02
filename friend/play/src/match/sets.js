// セットと試合の進み：始める、数える、マッチポイント、終わり
(() => {
  'use strict';
  const { T } = self;
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  if (!self.TakrawGame.gl) return;
  const { ban, blank, rule } = Play; // match/play.js
  const { show, hide, banner } = Play; // screen/menu.js
  const { nm, TUT, nextStep, lesson } = Play; // match/drills.js
  const { tight, weigh } = self.Takraw; // match/cheer.js
  const { PAUSE } = self.Takraw; // match/settings.js

  const head = () => (rule().need > 1 ? T('第{0}セット', Play.sets.length + 1) : T('試合開始'));
  // C = 大会の試合なら、その中身（screen/cup.js）。ふつうの試合では何もわたさない
  flow.start = (C = null) => {
    Play.D = Play.G = null;
    Play.C = C;
    Play.tight = false;
    Play.brink = [];
    Play.sets = [];
    Play.won = [0, 0];
    Play.gain = 0;
    Play.tal = blank();
    Play.daily.fresh();
    Play.said = '';
    Play.wait = 0;
    flow.mode = 'play';
    hide();
    Play.hook.begin(rule().goal);
    const how = rule().need > 1 ? T('15点で1セット、2セット先取') : T('{0}点先取', rule().goal);
    C ? banner(Play.cup.head(), `${Play.cup.foe()}　${how}`, 2.4) : banner(head(), how, 2);
  };
  flow.title = () => {
    Play.D = Play.G = Play.C = null;
    Play.tight = false;
    Play.brink = [];
    flow.mode = 'title';
    flow.paused = false;
    Play.wait = 0;
    ban.classList.remove('on');
    if (W.reset()) Play.hook.dress();
    Play.hook.demo();
    show('title');
  };
  flow.pause = () => {
    if (!['play', 'drill', 'mini'].includes(flow.mode) || flow.open) return;
    flow.paused = true;
    show('pause');
  };
  flow.skip = () => {
    if (Play.wait > 0 && Play.hurry) Play.wait = 0.01;
  };

  // あと 1 点でセットか試合が決まる側
  // 14対14になったら、先に17点
  const long = m => Math.min(...m.score) >= m.goalPts - 1;
  const ends = (m, s) => {
    const g = m.goalPts,
      a = m.score[s] + 1;
    return long(m) ? a >= g + 2 : a >= g;
  };
  const near = m => [0, 1].filter(s => ends(m, s));
  const last = s => Play.won[s] === rule().need - 1;
  flow.label = m => {
    if (flow.mini()) return [Play.mini.name(), false];
    if (Play.D && flow.mode === 'drill')
      return [(Play.D.id === 'tut' ? `${Play.D.step + 1}/${TUT.length} ` : '') + nm(Play.D.k), false];
    if (flow.mode !== 'play') return [T('セパタクロー'), false];
    const n = m.over ? [] : near(m);
    return n.length
      ? [T(n.some(last) ? 'マッチポイント' : 'セットポイント'), true]
      : !m.over && long(m)
        ? [T('デュース 先に{0}点', m.goalPts + 2), false]
        : [
            rule().need > 1
              ? T('第{0}セット', Math.min(Play.sets.length + (m.over ? 0 : 1), 3))
              : Play.C
                ? Play.cup.head()
                : T('{0}点先取', rule().goal),
            false,
          ];
  };
  flow.won = () => (rule().need > 1 && flow.mode === 'play' ? Play.won : null);

  // 試合の出来事：だれが、どうやって点を取ったかを数える。最後の 1 点なら e.final を立てる
  flow.event = (e, m) => {
    if (flow.mode === 'drill') return lesson(e, m);
    if (flow.mode === 'mini') return Play.mini.event(e, m);
    if (flow.mode !== 'play') return;
    const L = Play.tal;
    if (e.t === 'hit') {
      const s = e.side > 0 ? 1 : 0;
      L.last = {
        s,
        k:
          e.kind === 'serve' || e.type === 'serve'
            ? 'serve'
            : e.feint
              ? 'feint'
              : e.kind === 'attack'
                ? 'spike'
                : '',
        i: m.six.indexOf(e.p),
        type: e.type,
        quick: e.quick,
      };
      if (L.last.k === 'spike') L.fast[s] = Math.max(L.fast[s], e.speed);
    } else if (e.t === 'block') {
      L.last = { s: e.side > 0 ? 1 : 0, k: 'block', i: m.six.indexOf(e.p) };
      if (e.side < 0) Play.daily.count('touch');
    } else if (e.t === 'point') {
      const lost = m.touch.side !== e.w && m.touch.n > 1 /* 相手が拾ったあとに乱れた */,
        own = L.last && L.last.s === e.w ? L.last : L.shot?.s === e.w ? L.shot : null,
        k = !lost && !['out', 'net', 'under'].includes(e.why) && own?.k ? own.k : 'miss';
      L.by[e.w][k] = (L.by[e.w][k] || 0) + 1;
      if (k !== 'miss' && own.i >= 0) L.man[own.i]++;
      if (k !== 'miss' && e.w === 0) Play.daily.point(k, own);
      // 1点の重さ：喜び方と歓声が変わる。セットを取った1点は、いちばん重い
      e.big = m.big = e.over
        ? 2
        : weigh({
            rally: e.rally,
            block: k === 'block',
            run: e.stop,
            tight: Play.tight,
            save: Play.brink.includes(1 - e.w),
            miss: k === 'miss',
          });
      Play.tight = !e.over && tight(m.score, m.goalPts);
      Play.brink = near(m);
      m.hush = Play.tight ? PAUSE.hush : 0;
      L.rally = Math.max(L.rally, e.rally);
      L.last = L.shot = null;
      if (e.over) {
        Play.sets.push([...m.score]);
        Play.won[e.w]++;
        e.final = m.final = Play.won[e.w] === rule().need;
        if (e.final) {
          e.big = m.big = 0;
          Play.gain = W.earn(Play.C ? Play.C.len : flow.len, e.w === 0);
          if (Play.C) Play.gain += Play.cup.done(Play.sets);
          if (e.w === 0) Play.daily.count('win');
        }
        Play.wait = e.final ? 3.6 : 2.8;
        Play.hurry = false;
        Play.banT = 0;
        ban.classList.remove('on');
        flow.later = [
          0.7,
          e.final ? T('試合終了') : T('第{0}セット終了', Play.sets.length),
          `${m.score[0]} – ${m.score[1]}`,
        ];
      }
    } else if (e.t === 'timing') {
      if (e.recv && e.res === 'good') Play.daily.count('recv');
    } else if (e.t === 'hold') {
      const n = near(m),
        g = m.goalPts,
        key = n.length ? 'p' + n.join('') : m.score[0] === g - 1 && m.score[1] === g - 1 ? 'd' : '';
      if (key && key !== Play.said) {
        if (n.length === 1)
          banner(
            T(last(n[0]) ? 'マッチポイント' : 'セットポイント'),
            T(n[0] ? '相手があと1点' : 'あと1点'),
            1.6
          );
        else
          banner(
            T(n.length ? 'つぎの1点で決まり' : 'デュース'),
            n.length ? '' : T('先に{0}点で勝ち', g + 2),
            1.6
          );
        e.hot = true;
      }
      Play.said = key;
    }
    if (L.last?.k) L.shot = L.last;
  };
  flow.tick = dt => {
    Play.age += dt;
    if (flow.paused) return;
    if (flow.later && (flow.later[0] -= dt) <= 0) {
      banner(flow.later[1], flow.later[2], 9);
      flow.later = null;
    }
    if (Play.banT > 0 && (Play.banT -= dt) <= 0) ban.classList.remove('on');
    if (Play.wait > 0) {
      if (Play.wait < 2) Play.hurry = true;
      if ((Play.wait -= dt) <= 0) {
        ban.classList.remove('on');
        Play.banT = 0;
        flow.later = null;
        if (Play.G) return show('over');
        if (Play.D) return Play.D.id === 'tut' ? nextStep() : show('done');
        show(Play.won.includes(rule().need) ? 'result' : 'break');
      }
    }
  };
  flow.sum = () => ({ sets: Play.sets, won: Play.won, tal: Play.tal });

  Object.assign(Play, { head });
})();
