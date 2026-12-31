// 大会の画面：代表戦（トーナメント）かリーグ戦をえらぶ、自分の国、次の相手、トーナメント表・順位表、賞金、途中からのつづき。計算は match/cup.js
// 遊べるのは全部入りだけ。体験版（src/edition.js）では、ここは何もせず、予告（tease.js）のまま
(() => {
  'use strict';
  const { T } = self;
  const { Cup, NATIONS, nationOf, teamOf, starsOf } = self.Takraw; // match/cup.js、match/nations.js、match/clubs.js
  const W = self.TakrawWear;
  const flow = self.TakrawFlow;
  const Play = self.TakrawPlay;
  // いまの大会の試合 { R, r, level, len, at = 場所, foe = 相手のクラブか国, home = 自分の国（リーグ戦では null）, mark = 終わったあとの順位（まだなら 0）, prize }。大会でなければ null
  Play.C = null;
  if (!self.TakrawGame.gl || TakrawDemo) return;
  const { $, LEN, ban, wipe } = Play; // match/play.js
  const { show } = Play; // screen/menu.js

  // 記録：{ t, l = トーナメントとリーグ戦の、いまの大会（無ければ null）, win: { t, l } = 優勝した回数, kind = 最後にえらんだほう, home = 自分の国 }
  const KEY = takrawKey('cup');
  const load = () => {
    let o = null;
    try {
      o = JSON.parse(localStorage.getItem(KEY));
    } catch (x) {}
    o = o && typeof o === 'object' ? o : {};
    const n = k => Math.max(0, Math.floor(+(o.win || {})[k]) || 0),
      run = k => (o[k] && o[k].kind === k && Cup.fine(o[k]) ? o[k] : null);
    return {
      t: run('t'),
      l: run('l'),
      win: { t: n('t'), l: n('l') },
      kind: o.kind === 'l' ? 'l' : 't',
      // まだえらんでいなければ、日本語の人は日本、ほかの人はタイから
      home: nationOf(o.home) ? o.home : document.documentElement.lang === 'ja' ? 'jp' : 'th',
    };
  };
  const save = o => {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (x) {}
  };
  // 保存できない端末でも、開いているあいだは遊べるように、手もとにも持つ
  let D = load();
  const keep = () => save(D);

  const KIND = {
    t: {
      name: '代表戦',
      note: '8か国のトーナメント。3連勝で世界一',
      icon: '<path class="ln" d="M4 6h7v10h9M4 16h7M4 26h7v-5M36 6h-7v10h-9M36 16h-7M36 26h-7v-5" transform="translate(-4)"/>',
    },
    l: {
      name: 'リーグ戦',
      note: '8チームの総当たり。勝ち点1位が優勝',
      icon: '<path d="M3 5h26v5H3zM3 13h19v5H3zM3 21h12v5H3z"/>',
    },
  };
  const CUP =
    '<path d="M8 3h16v3h5v4a7 7 0 0 1-6.3 7A8 8 0 0 1 18 20.7V24h4v5H10v-5h4v-3.3A8 8 0 0 1 9.3 17 7 7 0 0 1 3 10V6h5zm0 6H6v1a4 4 0 0 0 2 3.4zm16 0v4.4A4 4 0 0 0 26 10V9z"/>';
  const cupIcon = `<svg viewBox="0 0 32 32">${CUP}</svg>`;

  const stage = (R, r) =>
    R.kind === 't'
      ? T(['準々決勝', '準決勝', '決勝'][r])
      : r === R.rounds.length - 1
        ? T('最終節')
        : T('第{0}節', r + 1);
  // 場所：決勝と最終節は、夜のスタジアム。リーグ戦は、そこまで屋外・体育館・スタジアムの順にまわる。ほかは体育館
  const place = (R, r) =>
    R.kind === 't'
      ? r === 2
        ? 'stadium'
        : 'hall'
      : ['stadium', 'hall', 'out'][(R.rounds.length - 1 - r) % 3];
  const VENUE = { hall: '体育館', stadium: 'スタジアム', out: '屋外' };
  const rank = R =>
    R.end === 1
      ? T('優勝！')
      : R.kind === 'l'
        ? T('{0}位', R.end)
        : T({ 2: '準優勝', 3: 'ベスト4', 5: 'ベスト8' }[R.end]);

  // 「体育館・ふつう・1セット」。言葉の途中では折り返さない（タイ語は、単語のとちゅうでも折れる）
  const row = (...a) => a.map(v => `<em>${T(v)}</em>`).join('・');
  // チーム（id は R.ids の中身。me は自分）のユニフォーム、名前、小さな絵。代表戦の自分は、えらんだ国
  const team = (R, id) => (id !== 'me' ? teamOf(id) : R.home ? nationOf(R.home) : null);
  const kitOf = o => (o ? W.get('uni', o.kit) : W.now('uni'));
  const short = (R, id) => T(team(R, id)?.short || 'きみのチーム');
  const pics = {};
  const pic = o => {
    const k = kitOf(o);
    return (pics[k.id] ||= W.thumb('uni', k).toDataURL());
  };
  const hex = v => '#' + v.toString(16).padStart(6, '0');
  const shirt = o => `<img src="${pic(o)}" alt="">`;

  // ---- 大会をえらぶ画面 ----
  let sure = false; // 「はじめからやり直す」を1回押したか
  const lengths = ['5点', '1セット', '3セット'];
  const levels = ['やさしい', 'ふつう', 'つよい'];
  function choose() {
    const R = D[D.kind],
      on = R && !R.end;
    $('#cup').innerHTML =
      `<div class="kinds">${Object.entries(KIND)
        .map(
          ([k, o]) =>
            `<button data-k="${k}" aria-pressed="${k === D.kind}"><svg viewBox="0 0 32 32">${o.icon}</svg><b>${T(o.name)}</b><span>${T(o.note)}</span>` +
            (D[k] && !D[k].end ? `<em>${T('途中')}</em>` : D.win[k] ? `<i>${cupIcon}×${D.win[k]}</i>` : '') +
            '</button>'
        )
        .join('')}</div>` +
      (on
        ? `<p class="on"><b>${stage(R, Cup.next(R).r)}</b><span>${row(...(R.home ? [nationOf(R.home).name] : []), levels[R.level], lengths[R.len])}</span></p>` +
          `<button id="anew">${T(sure ? '本当にやり直す（いまの大会は消えます）' : 'はじめからやり直す')}</button>`
        : (D.kind === 't'
            ? `<div class="lands"><h4>${T('きみの国')}</h4>${NATIONS.map(
                o =>
                  `<button data-n="${o.id}" aria-pressed="${o.id === D.home}">${shirt(o)}<b>${T(o.name)}</b></button>`
              ).join('')}</div>`
            : '') +
          `<p class="pay">${[1, 2, 3, 4]
            .map(n => [n, Cup.prize(D.kind, n, W.PAY[flow.len][0])])
            .filter(([, c]) => c)
            .map(
              ([n, c]) =>
                `<span>${T(n === 1 ? '優勝' : n === 2 ? '準優勝' : D.kind === 't' ? 'ベスト4' : '{0}位', n)}<b>${Play.coin('+' + c)}</b></span>`
            )
            .join('')}</p>`);
  }
  const begin = () => {
    sure = false;
    const R = D[D.kind];
    if (!R || R.end)
      D[D.kind] = Cup.make({
        kind: D.kind,
        seed: (Date.now() ^ (Math.random() * 1e9)) & 0x7fffffff,
        level: Play.hook.level(),
        len: flow.len,
        skip: W.now('uni').id,
        home: D.home,
      });
    keep();
    show('hub');
  };

  // ---- 次の相手 ----
  function card(R) {
    const { r, foe } = Cup.next(R),
      stars = starsOf(foe).map(v => v.man),
      side = (o, name) => {
        const k = kitOf(o);
        return `<div style="--a:${hex(k.base)};--b:${hex(k.low)}">${shirt(o)}<b>${T(name)}</b></div>`;
      },
      mine = team(R, 'me');
    return (
      `<section class="next"><p><b>${stage(R, r)}</b>` +
      (R.kind === 'l' ? `<i>${r + 1}/${R.rounds.length}</i>` : '') +
      `<span>${row(VENUE[place(R, r)], levels[R.level], lengths[R.len])}</span></p>` +
      `<div class="vs">${side(mine, mine?.name || 'きみのチーム')}<i>VS</i>${side(foe, foe.name)}</div>` +
      `<div class="foe">${stars.length ? `<div>${stars.map(o => `<img src="${[o.face].flat()[0]}" alt="">`).join('')}</div>` : ''}` +
      `<p>${T(foe.word)}${stars.length ? `<br><b>${T('注目：{0}', stars.map(o => T(o.name)).join('・'))}</b>` : ''}</p>` +
      `<p class="pow">${T('強さ')}<i style="--v:${Math.ceil(foe.rank / 2)}"></i></p></div></section>`
    );
  }
  // 終わった大会
  function finish(R) {
    const top = Cup.champ(R),
      id = R.ids[top],
      n = Cup.prize(R.kind, R.end, W.PAY[R.len][0]);
    return (
      `<section class="end${R.end === 1 ? ' won' : ''}">${R.end === 1 ? '<img src="app/cup.jpg" alt="">' : ''}<h3>${rank(R)}</h3>` +
      `<p>${R.end > 1 ? T('優勝は {0}', T(teamOf(id).name)) : R.home ? T('{0}代表が、世界の頂点に立った', T(nationOf(R.home).name)) : T('7試合を戦って、いちばん上に立った')}</p>` +
      (n ? `<p class="got">${T('賞金')} ${Play.coin('+' + n)}</p>` : '') +
      '</section>'
    );
  }

  // ---- トーナメント表 ----
  // 左右に4チームずつ。まん中へ勝ち上がる。勝った道は金色
  const Y = [27, 75, 137, 185],
    BW = 104;
  function bracket(R) {
    const mid = (a, b) => (a + b) / 2,
      out = [],
      gold = [],
      line = (won, d) => (won ? gold : out).push(`<path class="${won ? 'w' : ''}" d="${d}"/>`),
      X = (s, x) => (s ? 360 - x : x),
      // その試合の点。1セットなら点、3セットなら取ったセット
      num = (g, i) => {
        if (!g?.s) return '';
        const k = g.a === i ? 0 : 1;
        return g.s.length > 1 ? Cup.count(g.s)[k] : g.s[0][k];
      },
      label = (x, y, t, on) =>
        t === '' ? '' : `<text class="n${on ? ' w' : ''}" x="${x}" y="${y}">${t}</text>`;
    let txt = '';
    const [q, s = [], f = []] = R.rounds,
      won = g => (g?.s ? Cup.winner(g) : -1);
    for (let i = 0; i < 8; i++) {
      const sd = i > 3 ? 1 : 0,
        y = Y[i % 4],
        g = q[i >> 1],
        up = won(g) === i,
        m = mid(Y[(i % 4) & 2], Y[((i % 4) & 2) + 1]),
        id = R.ids[i],
        // どこかで負けたチームは、うすくする
        dead = R.rounds.flat().some(v => v.s && (v.a === i || v.b === i) && Cup.winner(v) !== i),
        x0 = sd ? 360 - BW : 0;
      line(up, `M${X(sd, BW)} ${y}H${X(sd, 128)}V${m}`);
      txt +=
        `<g class="${id === 'me' ? 'me' : ''}${dead ? ' out' : ''}"><rect x="${x0 + 0.75}" y="${y - 17}" width="${BW - 1.5}" height="34" rx="7"/>` +
        `<image href="${pic(team(R, id))}" x="${x0 + 1}" y="${y - 11.5}" width="34" height="23"/>` +
        `<text x="${x0 + 35}" y="${y + 4.3}" data-w="${BW - 40}">${short(R, id)}</text></g>` +
        label(X(sd, 116), y - 4, num(g, i), up);
    }
    for (let j = 0; j < 4; j++) {
      const sd = j > 1 ? 1 : 0,
        m = mid(Y[(j % 2) * 2], Y[(j % 2) * 2 + 1]),
        c = mid(Y[1], Y[2]),
        g = s[j >> 1],
        i = won(q[j]),
        up = i >= 0 && won(g) === i;
      line(up, `M${X(sd, 128)} ${m}H${X(sd, 150)}V${c}`);
      if (i >= 0) txt += label(X(sd, 139), m - 4, num(g, i), up);
    }
    const c = mid(Y[1], Y[2]);
    [0, 1].forEach(sd => {
      const i = won(s[sd]),
        up = i >= 0 && won(f[0]) === i;
      line(up, `M${X(sd, 150)} ${c}H${X(sd, 163)}`);
      if (i >= 0) txt += label(X(sd, 164), c + 34, num(f[0], i), up);
    });
    if (f[0]?.s) txt += `<text class="n" x="180" y="${c + 34}">–</text>`;
    return (
      `<svg class="tree" viewBox="0 0 360 212" role="img" aria-label="${T('トーナメント表')}">${out.join('')}${gold.join('')}${txt}` +
      `<g class="cup${f[0]?.s ? ' w' : ''}" transform="translate(162 ${c - 19}) scale(1.13)">${CUP}</g></svg>`
    );
  }

  // ---- 順位表 ----
  function league(R) {
    const long = R.len === 2,
      gap = v => (v > 0 ? '+' + v : v),
      n = R.rounds.findIndex(l => !l[0].s),
      done = n < 0 ? R.rounds.length : n;
    // 自分の7試合：勝ち ○、負け ●、これから
    const mine = R.rounds
      .map((l, r) => {
        const g = l.find(v => v.a === 0 || v.b === 0),
          id = R.ids[g.a || g.b];
        const won = g.s && !Cup.winner(g);
        return `<li class="${r === done ? 'now' : won ? 'w' : ''}">${shirt(team(R, id))}<b>${g.s ? (won ? '○' : '●') : r + 1}</b></li>`;
      })
      .join('');
    const last = done
      ? `<h4>${T('{0}の結果', stage(R, done - 1))}</h4><ul class="res">${R.rounds[done - 1]
          .map(g => {
            const [x, y] = g.s.length > 1 ? Cup.count(g.s) : g.s[0],
              w = Cup.winner(g);
            return `<li><span class="${w === g.a ? 'w' : ''}">${short(R, R.ids[g.a])}</span><b>${x}–${y}</b><span class="${w === g.b ? 'w' : ''}">${short(R, R.ids[g.b])}</span></li>`;
          })
          .join('')}</ul>`
      : '';
    return (
      `<ol class="days" aria-label="${T('日程')}">${mine}</ol>` +
      `<table><thead><tr><th></th><th>${T('チーム')}</th><th>${T('勝')}</th><th>${T('敗')}</th>${long ? `<th>${T('セット差')}</th>` : ''}<th>${T('得失点')}</th><th>${T('勝ち点')}</th></tr></thead><tbody>` +
      Cup.rows(R)
        .map(
          (o, i) =>
            `<tr class="${o.i ? '' : 'me'}"><td>${i + 1}</td><th scope="row">${shirt(team(R, R.ids[o.i]))}<span>${short(R, R.ids[o.i])}</span></th><td>${o.w}</td><td>${o.l}</td>${long ? `<td>${gap(o.set)}</td>` : ''}<td>${gap(o.pt)}</td><td>${o.p}</td></tr>`
        )
        .join('') +
      `</tbody></table>${last}`
    );
  }

  // 画面に書く。mode = cup（えらぶ）か hub（大会の中）
  function paint(mode) {
    const box = $('#cup'),
      R = D[D.kind];
    if (mode === 'cup' || !R) return choose();
    box.innerHTML = `${R.end ? finish(R) : card(R)}<div class="board">${R.kind === 't' ? bracket(R) : league(R)}</div>`;
    // 長い名前は、枠に入るまでつめる
    for (const e of box.querySelectorAll('text[data-w]'))
      if (e.getComputedTextLength() > +e.dataset.w) {
        e.setAttribute('textLength', e.dataset.w);
        e.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      }
  }
  $('#cup').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !flow.ready) return;
    if (b.id === 'anew') {
      if (sure) D[D.kind] = null;
      sure = !sure;
    } else {
      if (b.dataset.n) D.home = b.dataset.n;
      else D.kind = b.dataset.k;
      sure = false;
    }
    keep();
    show('cup');
  });
  // 試合の長さを変えたら、賞金も書き直す
  $('#ln').addEventListener('click', () => box().mode === 'cup' && choose());
  const box = () => $('#menu').dataset;

  // ---- 試合 ----
  const start = () => {
    const R = D[D.kind],
      { r, foe } = Cup.next(R);
    flow.start({
      R,
      r,
      level: R.level,
      len: R.len,
      at: place(R, r),
      foe,
      home: team(R, 'me'),
      mark: 0,
      prize: 0,
    });
  };
  // 試合が終わったとき：結果を入れて、順位が決まったら賞金をわたす。返り値 = 賞金
  const done = sets => {
    const { R } = Play.C;
    Cup.play(R, sets, LEN[R.len]);
    if (R.end) {
      if (R.end === 1) D.win[R.kind]++;
      Play.C.mark = R.end;
      Play.C.prize = Cup.prize(R.kind, R.end, W.PAY[R.len][0]);
      if (Play.C.prize) W.gift(Play.C.prize);
    }
    keep();
    return Play.C.prize;
  };
  // コートから、大会の画面へもどる
  const leave = () => {
    Play.C = null;
    flow.mode = 'title';
    flow.paused = false;
    flow.later = null;
    Play.wait = 0;
    ban.classList.remove('on');
    Play.hook.demo();
    show('hub');
  };

  $('#modes [data-k="cup"] em').hidden = true;
  $('#modes [data-k="cup"]').addEventListener('click', () => {
    if (!flow.ready) return;
    sure = false;
    D = load();
    show('cup');
  });

  Play.cup = {
    paint,
    begin,
    start,
    done,
    leave,
    // メニュー（screen/menu.js）が使う言葉と様子
    title: () => T(KIND[D.kind].name),
    busy: () => !!D[D.kind] && !D[D.kind].end,
    at: () => (D[D.kind] && !D[D.kind].end ? place(D[D.kind], Cup.next(D[D.kind]).r) : 'hall'),
    head: () => stage(Play.C.R, Play.C.r),
    foe: () => T(Play.C.foe.name),
    rank: () => rank(Play.C.R),
    // シェアの見出し（screen/share.js）
    boast: () =>
      Play.C.mark === 1
        ? Play.C.home
          ? T('{0}代表で世界一！', T(Play.C.home.name))
          : T('{0}で優勝！', T(KIND[Play.C.R.kind].name))
        : T('{0}に勝った！', T(Play.C.foe.name)),
  };
})();
