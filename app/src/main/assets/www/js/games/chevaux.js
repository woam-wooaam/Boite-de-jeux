/* Petits chevaux — 2 à 4 joueurs */
'use strict';
(function () {
  // Parcours de 52 cases sur un plateau en croix 15×15 (sens des aiguilles d'une montre)
  const TRACK = [];
  (function () {
    const add = (pts) => pts.forEach(p => TRACK.push(p));
    add([0, 1, 2, 3, 4, 5].map(x => [x, 6]));
    add([5, 4, 3, 2, 1, 0].map(y => [6, y]));
    add([[7, 0]]);
    add([0, 1, 2, 3, 4, 5].map(y => [8, y]));
    add([9, 10, 11, 12, 13, 14].map(x => [x, 6]));
    add([[14, 7]]);
    add([14, 13, 12, 11, 10, 9].map(x => [x, 8]));
    add([9, 10, 11, 12, 13, 14].map(y => [8, y]));
    add([[7, 14]]);
    add([14, 13, 12, 11, 10, 9].map(y => [6, y]));
    add([5, 4, 3, 2, 1, 0].map(x => [x, 8]));
    add([[0, 7]]);
  })();
  // 4 camps : gauche, haut, droite, bas
  const SIDES = [
    { start: 1, home: [1, 2, 3, 4, 5].map(x => [x, 7]), stable: [0, 0] },
    { start: 14, home: [1, 2, 3, 4, 5].map(y => [7, y]), stable: [9, 0] },
    { start: 27, home: [13, 12, 11, 10, 9].map(x => [x, 7]), stable: [9, 9] },
    { start: 40, home: [13, 12, 11, 10, 9].map(y => [7, y]), stable: [0, 9] },
  ];
  const SEATS = { 1: [0], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const LAST_TRACK = 50, FINISH = 56; // r : -1 écurie, 0..50 parcours, 51..55 couloir, 56 arrivée
  const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  const abs = (s, p, r) => (SIDES[s.side[p]].start + r) % 52;
  function cellOf(s, p, r) {
    if (r < 0) return null;
    if (r <= LAST_TRACK) return TRACK[abs(s, p, r)];
    if (r < FINISH) return SIDES[s.side[p]].home[r - LAST_TRACK - 1];
    return [7, 7];
  }
  function moves(s, p, d) {
    const res = [];
    s.horses[p].forEach((r, h) => {
      let to;
      if (r < 0) { if (d !== 6) return; to = 0; }
      else { if (r >= FINISH) return; to = r + d; if (to > FINISH) return; }
      // pas deux chevaux du même joueur sur la même case (sauf arrivée)
      if (to < FINISH && s.horses[p].some((o, k) => k !== h && o === to)) return;
      res.push({ h, from: r, to });
    });
    return res;
  }
  function victimAt(s, p, to) {
    if (to > LAST_TRACK || to < 0) return null;
    const a = abs(s, p, to);
    for (let q = 0; q < s.players.length; q++) {
      if (q === p) continue;
      const k = s.horses[q].findIndex(r => r >= 0 && r <= LAST_TRACK && abs(s, q, r) === a);
      if (k >= 0) return [q, k];
    }
    return null;
  }
  function endMove(s, now) {
    const p = s.turn;
    const done = s.horses[p].filter(r => r === FINISH).length;
    if (done >= s.need) { s.over = true; s.winners = [p]; return; }
    s.phase = 'roll';
    if (s.dice !== 6) s.turn = (s.turn + 1) % s.players.length;
    s.pendingAt = 0; void now;
  }

  registerGame({
    id: 'chevaux', name: 'Petits chevaux', emoji: '🐴', color: '#8ac926',
    tag: 'La course en famille', seats: { min: 2, max: 4 },
    options: [{ key: 'need', label: 'Chevaux à ramener', choices: [['1', '1'], ['2', '2'], ['4', '4']], def: '2' }],
    rules: '<p>Lance le dé 🎲. Il faut un <b>6</b> pour sortir un cheval de l\'écurie. Un 6 permet aussi de <b>rejouer</b>.</p><p>Fais le tour du plateau puis monte dans ton couloir de couleur jusqu\'au centre (il faut le <b>chiffre exact</b>).</p><p>Si tu t\'arrêtes sur un cheval adverse, il <b>retourne à son écurie</b> !</p><p>Le premier qui ramène le nombre de chevaux choisi au centre gagne.</p>',
    init(players, o) {
      const np = players.length;
      return { players, side: SEATS[np], horses: players.map(() => [-1, -1, -1, -1]), need: +o.need || 2, turn: 0, phase: 'roll', dice: 0, opts: [], steps: [], anim: null, nextAt: 0, pendingAt: 0, msg: '', over: false };
    },
    waiting: s => (s.phase === 'roll' || s.phase === 'choose') ? [s.turn] : [],
    botDelay: 700,
    score: (s, p) => s.horses[p].filter(r => r === FINISH).length + '/' + s.need + '🏁',
    act(s, p, a, now) {
      if (s.over || p !== s.turn || !a) return false;
      if (s.phase === 'roll' && a.roll) {
        s.dice = 1 + U.rnd(6); fx(s, 'dice');
        s.rollNo = (s.rollNo || 0) + 1; s.msg = '';
        s.phase = 'rolling'; s.rollEnd = now + 1000;      // le dé roule avant qu'on joue
        return true;
      }
      if ((s.phase === 'choose' || (s.phase === 'roll' && a.auto)) && a.h != null) {
        const m = s.opts.find(x => x.h === a.h);
        if (!m) return false;
        s.phase = 'anim';
        s.anim = { h: m.h };
        s.steps = m.from < 0 ? [0] : U.range(m.to - m.from).map(k => m.from + k + 1);
        s.nextAt = now + 250;
        return true;
      }
      return false;
    },
    tick(s, now) {
      if (s.phase === 'rolling') {
        if (now < s.rollEnd) return false;
        const p = s.turn;
        s.opts = moves(s, p, s.dice);
        if (!s.opts.length) { s.phase = 'none'; s.pendingAt = now + 1200; s.msg = 'Aucun cheval ne peut bouger'; }
        else if (s.opts.length === 1 || new Set(s.opts.map(m => m.from)).size === 1) { s.phase = 'roll'; this.act(s, p, { h: s.opts[0].h, auto: 1 }, now); }
        else s.phase = 'choose';
        return true;
      }
      if (s.phase === 'none' && now >= s.pendingAt) { endMove(s, now); return true; }
      if (s.phase !== 'anim' || now < s.nextAt) return false;
      const p = s.turn, h = s.anim.h;
      if (s.steps.length) { s.horses[p][h] = s.steps.shift(); s.nextAt = now + 200; fx(s, 'move'); return true; }
      const r = s.horses[p][h];
      const v = victimAt(s, p, r);
      if (v) { s.horses[v[0]][v[1]] = -1; s.msg = '💥 ' + s.players[p].name + ' renvoie un cheval de ' + s.players[v[0]].name + ' à l\'écurie !'; fx(s, 'boom'); }
      if (r === FINISH) { s.msg = '🏁 Un cheval de ' + s.players[p].name + ' est arrivé !'; fx(s, 'crown'); }
      s.anim = null;
      endMove(s, now);
      return true;
    },
    bot(s, p) {
      if (s.phase === 'roll') return { roll: 1 };
      let best = s.opts[0], bs = -1e9;
      for (const m of s.opts) {
        let sc = m.to;
        if (m.to === FINISH) sc += 200;
        if (m.from < 0) sc += 80;
        if (victimAt(s, p, m.to)) sc += 120;
        if (m.to > LAST_TRACK) sc += 60;
        // danger : adversaire juste derrière
        if (m.to <= LAST_TRACK) {
          const a = abs(s, p, m.to);
          for (let q = 0; q < s.players.length; q++) if (q !== p) s.horses[q].forEach(r => {
            if (r >= 0 && r <= LAST_TRACK) { const d = (a - abs(s, q, r) + 52) % 52; if (d >= 1 && d <= 6) sc -= 40; }
          });
        }
        sc += Math.random() * 5;
        if (sc > bs) { bs = sc; best = m; }
      }
      return { h: best.h };
    },
    status(s, v) {
      if (s.over) return '';
      const pl = s.players[s.turn];
      if (s.phase === 'choose' && canPlay(s, v, s.turn)) return (s.msg ? U.esc(s.msg) + '<br>' : '') + '🎲 ' + s.dice + ' : <b>touche le cheval à déplacer</b>';
      if (s.phase === 'rolling') return U.esc(pl.avatar + ' ' + pl.name) + ' lance le dé…';
      if (s.phase === 'anim' || s.phase === 'none' || s.phase === 'choose') return U.esc(pl.avatar + ' ' + pl.name) + ' a fait <b class="dice-txt">' + DICE[s.dice] + ' ' + s.dice + '</b>' + (s.msg ? ' · ' + U.esc(s.msg) : '');
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v, s.dice === 6 ? '· 🎲 6 : rejoue !' : '');
    },
    render(root, s, v) {
      root.innerHTML = '';
      const C = 40, svg = U.svg('svg', { viewBox: '0 0 600 600', class: 'ch-svg' });
      const colOfSide = {}; s.side.forEach((sd, p) => colOfSide[sd] = s.players[p].color);
      const rect = (x, y, w, h, fill, extra) => svg.append(U.svg('rect', Object.assign({ x: x * C, y: y * C, width: w * C, height: h * C, fill }, extra || {})));
      rect(0, 0, 15, 15, '#fdf6e3');
      // écuries
      SIDES.forEach((sd, k) => {
        const c = colOfSide[k] || '#cfc6b8';
        rect(sd.stable[0], sd.stable[1], 6, 6, c, { opacity: colOfSide[k] ? 0.9 : 0.35 });
        rect(sd.stable[0] + 1, sd.stable[1] + 1, 4, 4, '#fff', { rx: 14, opacity: 0.85 });
      });
      // parcours
      TRACK.forEach(([x, y], i) => {
        const startSide = SIDES.findIndex(sd => sd.start === i);
        rect(x, y, 1, 1, startSide >= 0 && colOfSide[startSide] ? colOfSide[startSide] : '#fff', { stroke: '#8d7b68', 'stroke-width': 1.2, opacity: startSide >= 0 ? 0.8 : 1 });
      });
      SIDES.forEach((sd, k) => sd.home.forEach(([x, y]) => rect(x, y, 1, 1, colOfSide[k] || '#e8e0d4', { stroke: '#8d7b68', 'stroke-width': 1.2, opacity: colOfSide[k] ? 0.75 : 0.5 })));
      // centre : 4 triangles
      const cx = 7.5 * C, cy = 7.5 * C, tri = (pts, fill) => svg.append(U.svg('polygon', { points: pts.map(([x, y]) => x * C + ',' + y * C).join(' '), fill, stroke: '#8d7b68', 'stroke-width': 1.2 }));
      tri([[6, 6], [6, 9], [7.5, 7.5]], colOfSide[0] || '#e8e0d4');
      tri([[6, 6], [9, 6], [7.5, 7.5]], colOfSide[1] || '#e8e0d4');
      tri([[9, 6], [9, 9], [7.5, 7.5]], colOfSide[2] || '#e8e0d4');
      tri([[6, 9], [9, 9], [7.5, 7.5]], colOfSide[3] || '#e8e0d4');
      void cx; void cy;
      // chevaux
      const my = canPlay(s, v, s.turn) && s.phase === 'choose';
      const movable = new Set(my ? s.opts.map(m => m.h) : []);
      const occupancy = {};
      s.players.forEach((pl, p) => s.horses[p].forEach((r, h) => {
        let x, y;
        if (r < 0) { const st = SIDES[s.side[p]].stable; x = st[0] + 1.5 + (h % 2) * 3; y = st[1] + 1.5 + ((h / 2) | 0) * 3; x -= 0.5; y -= 0.5; x += 0.5; y += 0.5; }
        else { const c = cellOf(s, p, r); x = c[0] + 0.5; y = c[1] + 0.5; }
        const key = x + ',' + y; const n = occupancy[key] = (occupancy[key] || 0) + 1;
        if (r === FINISH) { x += [-0.6, 0.6, -0.6, 0.6][h] * 0.9; y += [-0.6, -0.6, 0.6, 0.6][h] * 0.9; }
        else if (n > 1) { x += 0.22 * (n - 1); y -= 0.22 * (n - 1); }
        const g = U.svg('g', { class: 'ch-horse' + (movable.has(h) && p === s.turn ? ' can' : '') + (s.anim && s.turn === p && s.anim.h === h ? ' moving' : '') });
        g.append(U.svg('circle', { cx: x * C, cy: y * C, r: r === FINISH ? 11 : 15, fill: pl.color, stroke: '#fff', 'stroke-width': 3 }));
        const t = U.svg('text', { x: x * C, y: y * C + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': r === FINISH ? 12 : 17 }); t.textContent = '🐴';
        g.append(t);
        if (movable.has(h) && p === s.turn) {
          g.addEventListener('click', () => v.send(s.turn, { h }));
          g.append(U.svg('circle', { cx: x * C, cy: y * C, r: 22, fill: 'transparent' }));
        }
        svg.append(g);
      }));
      root.append(U.h('div.se-wrap', null, svg));
      const myRoll = canPlay(s, v, s.turn) && s.phase === 'roll';
      const diceBtn = U.h('button.se-dice' + (myRoll ? '.go' : ''), { disabled: !myRoll, onclick: () => v.send(s.turn, { roll: 1 }) },
        (() => { const r = s.phase === 'rolling', an = r && root._rolled !== s.rollNo; if (r) root._rolled = s.rollNo; return s.dice ? makeDie(s.dice, an) : U.h('span.dv', null, '🎲'); })(),
        U.h('span.dl', null, myRoll ? 'Lancer le dé !' : s.phase === 'rolling' ? 'Le dé roule…' : s.phase === 'choose' && canPlay(s, v, s.turn) ? 'Choisis un cheval' : 'Attends ton tour'));
      root.append(U.h('div.se-bar', null, U.h('span'), diceBtn));
    },
  });
})();
