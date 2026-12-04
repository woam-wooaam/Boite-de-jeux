/* Dames chinoises — 2 à 4 joueurs sur l'étoile de 121 trous */
'use strict';
(function () {
  // Coordonnées cubiques (q, r, s = -q-r). Étoile = union de deux triangles.
  const CELLS = [], IDX = {};
  for (let q = -8; q <= 8; q++) for (let r = -8; r <= 8; r++) {
    const s = -q - r;
    const A = q <= 4 && r <= 4 && s <= 4, B = q >= -4 && r >= -4 && s >= -4;
    if (A || B) { IDX[q + ',' + r] = CELLS.length; CELLS.push([q, r, s]); }
  }
  const px = ([q, r]) => [Math.sqrt(3) * (q + r / 2), 1.5 * r];
  // 6 branches, triées autour de l'étoile
  const POINTS = [];
  for (let axis = 0; axis < 3; axis++) for (const sg of [1, -1]) {
    POINTS.push(CELLS.map((c, i) => (sg > 0 ? c[axis] > 4 : c[axis] < -4) ? i : -1).filter(i => i >= 0));
  }
  POINTS.forEach(pt => { const cs = pt.map(i => px(CELLS[i])); pt.ang = Math.atan2(cs.reduce((a, c) => a + c[1], 0), cs.reduce((a, c) => a + c[0], 0)); });
  POINTS.sort((a, b) => a.ang - b.ang);
  // pointe de chaque branche (case la plus éloignée du centre)
  const TIP = POINTS.map(pt => pt.reduce((best, i) => { const c = CELLS[i], d = Math.max(Math.abs(c[0]), Math.abs(c[1]), Math.abs(c[2])); return d > best.d ? { i, d } : best; }, { i: -1, d: -1 }).i);
  const SEATS = { 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4] };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
  const at = (q, r) => IDX[q + ',' + r];
  const dist = (a, b) => { const A = CELLS[a], B = CELLS[b]; return (Math.abs(A[0] - B[0]) + Math.abs(A[1] - B[1]) + Math.abs(A[2] - B[2])) / 2; };

  function movesFrom(b, i) {
    const res = [], [q, r] = CELLS[i];
    for (const [dq, dr] of DIRS) { const n = at(q + dq, r + dr); if (n != null && b[n] == null) res.push({ from: i, to: n, path: [n] }); }
    const seen = new Set([i]);
    const jump = (c, path) => {
      const [cq, cr] = CELLS[c];
      for (const [dq, dr] of DIRS) {
        const mid = at(cq + dq, cr + dr), land = at(cq + 2 * dq, cr + 2 * dr);
        if (mid == null || land == null || b[mid] == null || b[land] != null || seen.has(land)) continue;
        seen.add(land); const p2 = path.concat(land);
        res.push({ from: i, to: land, path: p2 });
        jump(land, p2);
      }
    };
    const keep = b[i]; b[i] = null; jump(i, []); b[i] = keep;
    return res;
  }
  function allMoves(s, p) { let m = []; s.board.forEach((o, i) => { if (o === p) m = m.concat(movesFrom(s.board, i)); }); return m; }
  function won(s, p) {
    const tgt = POINTS[s.target[p]];
    return tgt.every(i => s.board[i] != null) && tgt.some(i => s.board[i] === p);
  }
  function inTarget(s, p) { return POINTS[s.target[p]].filter(i => s.board[i] === p).length; }

  registerGame({
    id: 'chinoises', name: 'Dames chinoises', emoji: '⭐', color: '#00bbf9',
    tag: 'Traverse l\'étoile', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' }],
    rules: '<p>Amène tous tes pions dans la <b>branche opposée</b> de l\'étoile.</p><p>À ton tour, déplace un pion d\'un trou vers un trou voisin libre, <b>ou</b> saute par-dessus un pion (le tien ou un autre) vers le trou juste derrière. Tu peux <b>enchaîner plusieurs sauts</b> !</p><p>Le premier dont la branche d\'arrivée est remplie gagne (des pions adverses qui bloquent la branche ne t\'empêchent pas de gagner).</p><p>Touche un pion puis un trou vert.</p>',
    init(players, o) {
      const np = players.length, seats = SEATS[np];
      const board = Array(CELLS.length).fill(null);
      seats.forEach((pt, p) => POINTS[pt].forEach(i => board[i] = p));
      return { players, board, home: seats, target: seats.map(pt => (pt + 3) % 6), turn: 0, last: null, moves: 0, lvl: o.lvl || '2', hist: players.map(() => []), over: false };
    },
    waiting: s => [s.turn],
    botDelay: 550,
    score: (s, p) => inTarget(s, p) + '/10',
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || a.from == null) return false;
      if (s.board[a.from] !== p) return false;
      const m = movesFrom(s.board, a.from).find(x => x.to === a.to);
      if (!m) return false;
      s.board[m.to] = p; s.board[m.from] = null; s.last = m; s.moves++;
      s.hist[p] = [m.from + '>' + m.to].concat(s.hist[p]).slice(0, 4);
      fx(s, m.path.length > 1 ? 'good' : 'move');
      if (won(s, p)) { s.over = true; s.winners = [p]; return true; }
      if (s.moves >= 400) {
        // partie trop longue : le plus de pions arrivés gagne
        s.over = true; const sc = s.players.map((_, i) => inTarget(s, i)), best = Math.max(...sc);
        const w = s.players.map((_, i) => i).filter(i => sc[i] === best);
        if (w.length > 1) s.draw = true; else s.winners = w;
        s.msg = 'Partie arrêtée après 400 coups'; return true;
      }
      s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    bot(s, p) {
      const tip = TIP[s.target[p]], tgt = new Set(POINTS[s.target[p]]);
      const moves = allMoves(s, p);
      let best = null, bs = -1e9;
      for (const m of moves) {
        let gain = dist(m.from, tip) - dist(m.to, tip);
        // ne pas ressortir de la branche d'arrivée, ramener les retardataires
        if (tgt.has(m.from) && !tgt.has(m.to)) gain -= 4;
        if (!tgt.has(m.from) && tgt.has(m.to)) gain += 1.5;
        gain += dist(m.from, tip) * 0.05;
        // rester près de l'axe central
        const c = CELLS[m.to], hc = CELLS[tip];
        gain -= 0.05 * (Math.abs(c[0] * hc[1] - c[1] * hc[0]) / 8);
        if (s.hist[p].includes(m.to + '>' + m.from)) gain -= 3;
        if (s.lvl === '1') gain += Math.random() * 2.5; else gain += Math.random() * 0.2;
        if (gain > bs) { bs = gain; best = m; }
      }
      return best ? { from: best.from, to: best.to } : null;
    },
    status(s, v) { return turnStatus(s, v, '<span class="p4-dot" style="background:' + s.players[s.turn].color + '"></span>'); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      if (root._selTurn !== s.turn || root._g !== s.gameNo) root._sel = null;
      root._selTurn = s.turn; root._g = s.gameNo;
      const sel = root._sel;
      const dests = sel != null ? movesFrom(s.board, sel) : [];
      const R = 10, U0 = 22;
      // orientation : la branche du joueur local en bas
      const me = v.me.length === 1 ? v.me[0] : (v.local ? s.turn : 0);
      const home = s.home[me] != null ? s.home[me] : 0;
      const hp = px(CELLS[TIP[home]]);
      const rot = Math.PI / 2 - Math.atan2(hp[1], hp[0]);
      const pos = i => { const [x, y] = px(CELLS[i]); return [(x * Math.cos(rot) - y * Math.sin(rot)) * U0, (x * Math.sin(rot) + y * Math.cos(rot)) * U0]; };
      const svg = U.svg('svg', { viewBox: '-300 -300 600 600', class: 'hm-svg' });
      svg.append(U.svg('circle', { cx: 0, cy: 0, r: 296, fill: '#f3e2c3', stroke: '#b08850', 'stroke-width': 6 }));
      // branches colorées
      const colOf = {}; s.home.forEach((pt, p) => { colOf[pt] = s.players[p].color; colOf[s.target[p]] = colOf[s.target[p]] || s.players[p].color; });
      POINTS.forEach((pt, k) => {
        const corners = pt.map(pos);
        const c = colOf[k];
        if (!c) return;
        const xs = corners.map(a => a[0]), ys = corners.map(a => a[1]);
        void xs; void ys;
        pt.forEach(i => { const [x, y] = pos(i); svg.append(U.svg('circle', { cx: x, cy: y, r: R + 5, fill: c, opacity: s.home.includes(k) ? 0.28 : 0.16 })); });
      });
      CELLS.forEach((_, i) => {
        const [x, y] = pos(i), o = s.board[i];
        const isDest = dests.some(m => m.to === i);
        const lastCell = s.last && (s.last.from === i);
        svg.append(U.svg('circle', { cx: x, cy: y, r: R * 0.55, fill: lastCell ? '#ffbe0b' : '#a07d4c', opacity: lastCell ? 0.7 : 0.55 }));
        if (o != null) {
          const g = U.svg('circle', { cx: x, cy: y, r: R, fill: s.players[o].color, stroke: i === sel ? '#ffbe0b' : (s.last && s.last.to === i ? '#fff' : '#0004'), 'stroke-width': i === sel ? 4 : 2, class: 'hm-pc' + (my && o === s.turn ? ' can' : '') });
          if (my && o === s.turn) g.addEventListener('click', () => { root._sel = i; Sfx.play('tap'); this.render(root, s, v); });
          svg.append(g);
        }
        if (isDest) {
          const d = U.svg('circle', { cx: x, cy: y, r: R, fill: '#3fd17a', opacity: 0.85, class: 'hm-dest' });
          d.addEventListener('click', () => { root._sel = null; v.send(s.turn, { from: sel, to: i }); });
          svg.append(d);
        }
      });
      if (s.last && s.last.path.length > 1) {
        const pts = [s.last.from].concat(s.last.path).map(pos).map(p => p.join(',')).join(' ');
        svg.append(U.svg('polyline', { points: pts, fill: 'none', stroke: '#ffffffaa', 'stroke-width': 3, 'stroke-dasharray': '6 6', 'pointer-events': 'none' }));
      }
      root.append(U.h('div.hm-wrap', null, svg));
    },
  });
  if (typeof window !== 'undefined') window.__CHINOISES = { CELLS, POINTS };
})();
