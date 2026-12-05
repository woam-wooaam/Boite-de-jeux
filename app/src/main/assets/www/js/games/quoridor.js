/* Quoridor — 2 à 4 joueurs : atteins le bord opposé, ralentis les autres avec des murs */
'use strict';
(function () {
  const N = 9, M = 8;
  const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  // départs et objectifs : bas → haut, haut → bas, gauche → droite, droite → gauche
  const START = [[8, 4], [0, 4], [4, 0], [4, 8]];
  const GOAL = [p => p[0] === 0, p => p[0] === 8, p => p[1] === 8, p => p[1] === 0];
  const SEATS = { 2: [0, 1], 3: [0, 2, 1], 4: [0, 2, 1, 3] };
  const WALLS = { 2: 10, 3: 7, 4: 5 };

  const key = (o, r, c) => o + r + ',' + c;
  function blocked(W, r, c, dr, dc) {
    const h = (rr, cc) => W[key('h', rr, cc)], v = (rr, cc) => W[key('v', rr, cc)];
    if (dr === 1) return h(r, c) || h(r, c - 1);
    if (dr === -1) return h(r - 1, c) || h(r - 1, c - 1);
    if (dc === 1) return v(r, c) || v(r - 1, c);
    return v(r, c - 1) || v(r - 1, c - 1);
  }
  const inside = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
  function dist(W, from, goal) {
    const seen = new Set([from[0] * N + from[1]]); let q = [from], d = 0;
    while (q.length) {
      const nq = [];
      for (const [r, c] of q) {
        if (goal([r, c])) return d;
        for (const [dr, dc] of DIRS) {
          const R = r + dr, C = c + dc;
          if (!inside(R, C) || blocked(W, r, c, dr, dc) || seen.has(R * N + C)) continue;
          seen.add(R * N + C); nq.push([R, C]);
        }
      }
      q = nq; d++;
    }
    return Infinity;
  }
  function pawnMoves(s, p) {
    const [r, c] = s.pos[p], W = s.walls, out = [];
    const occ = (R, C) => s.pos.some(q => q[0] === R && q[1] === C);
    for (const [dr, dc] of DIRS) {
      const R = r + dr, C = c + dc;
      if (!inside(R, C) || blocked(W, r, c, dr, dc)) continue;
      if (!occ(R, C)) { out.push([R, C]); continue; }
      // saut par-dessus un pion
      const R2 = R + dr, C2 = C + dc;
      if (inside(R2, C2) && !blocked(W, R, C, dr, dc) && !occ(R2, C2)) { out.push([R2, C2]); continue; }
      // sinon en diagonale
      for (const [er, ec] of dr ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]]) {
        const R3 = R + er, C3 = C + ec;
        if (inside(R3, C3) && !blocked(W, R, C, er, ec) && !occ(R3, C3)) out.push([R3, C3]);
      }
    }
    return out;
  }
  function wallOk(s, o, r, c) {
    if (r < 0 || c < 0 || r >= M || c >= M) return false;
    const W = s.walls;
    if (W[key(o, r, c)] || W[key(o === 'h' ? 'v' : 'h', r, c)]) return false;
    if (o === 'h' && (W[key('h', r, c - 1)] || W[key('h', r, c + 1)])) return false;
    if (o === 'v' && (W[key('v', r - 1, c)] || W[key('v', r + 1, c)])) return false;
    W[key(o, r, c)] = 1;
    const ok = s.pos.every((pp, p) => dist(W, pp, GOAL[s.side[p]]) < Infinity);
    delete W[key(o, r, c)];
    return ok;
  }
  const myDist = (s, p) => dist(s.walls, s.pos[p], GOAL[s.side[p]]);

  registerGame({
    id: 'quoridor', name: 'Quoridor', emoji: '🧱', color: '#bc6c25',
    tag: 'Course et murs', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin'], ['3', 'Stratège']], def: '2' }],
    rules: '<p>Sois le premier à atteindre <b>le bord opposé</b> du plateau.</p><p>À ton tour, soit tu <b>avances</b> ton pion d\'une case, soit tu <b>poses un mur</b> (2 cases de long) pour gêner les autres. On ne peut pas enfermer complètement un joueur : il doit toujours lui rester un chemin.</p><p>Face à un pion, tu peux sauter par-dessus (ou de côté s\'il y a un mur derrière).</p><p>Murs : 10 chacun à 2 joueurs, 7 à 3, 5 à 4. Pour poser un mur : choisis ━ ou ┃, touche une case puis valide.</p>',
    init(players, o) {
      const np = players.length, side = SEATS[np];
      return { players, side, pos: side.map(sd => START[sd].slice()), walls: {}, left: players.map(() => WALLS[np]), turn: 0, last: null, lvl: o.lvl || '2', over: false };
    },
    waiting: s => [s.turn],
    botDelay: 700,
    score: (s, p) => s.left[p] + '🧱',
    act(s, p, a) {
      if (s.over || p !== s.turn || !a) return false;
      if (a.move) {
        const [r, c] = a.move;
        if (!pawnMoves(s, p).some(m => m[0] === r && m[1] === c)) return false;
        s.pos[p] = [r, c]; s.last = { move: [r, c], p }; fx(s, 'move');
        if (GOAL[s.side[p]]([r, c])) { s.over = true; s.winners = [p]; return true; }
      } else if (a.wall) {
        const { o, r, c } = a.wall;
        if ((o !== 'h' && o !== 'v') || s.left[p] <= 0 || !wallOk(s, o, r, c)) return false;
        s.walls[key(o, r, c)] = p + 1; s.left[p]--; s.last = { wall: a.wall, p }; fx(s, 'good');
      } else return false;
      s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    bot(s, p) {
      const d0 = myDist(s, p);
      const opps = s.players.map((_, q) => q).filter(q => q !== p);
      const od = q => myDist(s, q);
      const leader = opps.reduce((a, b) => od(a) <= od(b) ? a : b);
      // meilleur déplacement
      let bestMove = null, bm = Infinity;
      for (const m of pawnMoves(s, p)) {
        const keep = s.pos[p]; s.pos[p] = m; const d = myDist(s, p); s.pos[p] = keep;
        if (d < bm || (d === bm && Math.random() < 0.3)) { bm = d; bestMove = m; }
      }
      if (s.lvl === '1' && Math.random() < 0.25) return { move: U.choice(pawnMoves(s, p)) };
      const ahead = d0 <= od(leader);           // c'est à moi : à égalité j'ai un temps d'avance
      if (s.left[p] > 0 && d0 > 1) {
        let best = null, gain = -Infinity;
        const dl = od(leader);
        for (const o of ['h', 'v']) for (let r = 0; r < M; r++) for (let c = 0; c < M; c++) {
          if (!wallOk(s, o, r, c)) continue;
          s.walls[key(o, r, c)] = 1;
          const g = (myDist(s, leader) - dl) * 1.0 - (myDist(s, p) - d0) * 1.2;
          delete s.walls[key(o, r, c)];
          if (g > gain || (g === gain && Math.random() < 0.2)) { gain = g; best = { o, r, c }; }
        }
        const need = ahead ? (s.lvl === '1' ? 99 : 3) : (s.lvl === '1' ? 2 : 1);
        if (best && gain >= need) return { wall: best };
      }
      return { move: bestMove };
    },
    status(s, v) {
      const d = myDist(s, s.turn);
      return turnStatus(s, v, '· encore ' + d + ' case' + (d > 1 ? 's' : ''));
    },
    render(root, s, v) {
      root.innerHTML = '';
      const me = v.me.length === 1 ? v.me[0] : s.turn;
      const my = canPlay(s, v, s.turn);
      if (root._g !== s.gameNo || root._turn !== s.turn) { root._g = s.gameNo; root._turn = s.turn; root._prev = null; if (!root._mode) root._mode = 'move'; }
      const mode = root._mode || 'move';
      const CS = 40, GAP = 9, SZ = N * CS + (N - 1) * GAP;
      // orientation : mon objectif vers le haut
      const rotBy = { 0: 0, 1: 180, 2: -90, 3: 90 }[s.side[me]] || 0;
      const svg = U.svg('svg', { viewBox: `-6 -6 ${SZ + 12} ${SZ + 12}`, class: 'qd-svg' });
      const g = U.svg('g', { transform: `rotate(${rotBy} ${SZ / 2} ${SZ / 2})` });
      svg.append(U.svg('rect', { x: -6, y: -6, width: SZ + 12, height: SZ + 12, rx: 14, fill: '#6b4423' }));
      // bords d'arrivée colorés
      s.side.forEach((sd, p) => {
        const col = s.players[p].color, t = 5;
        const R = [[-6, -6, SZ + 12, t], [-6, SZ + 1, SZ + 12, t], [SZ + 1, -6, t, SZ + 12], [-6, -6, t, SZ + 12]][sd];
        g.append(U.svg('rect', { x: R[0], y: R[1], width: R[2], height: R[3], fill: col }));
      });
      const moves = my && mode === 'move' ? pawnMoves(s, s.turn) : [];
      const pix = i => i * (CS + GAP);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const can = moves.some(m => m[0] === r && m[1] === c);
        const cell = U.svg('rect', { x: pix(c), y: pix(r), width: CS, height: CS, rx: 6, fill: can ? '#2dc65399' : '#e9c46a', class: 'qd-cell' + (can ? ' can' : '') });
        cell.addEventListener('click', () => {
          if (!my) return;
          if (mode === 'move') { if (can) v.send(s.turn, { move: [r, c] }); return; }
          root._prev = { o: mode === 'h' ? 'h' : 'v', r: Math.min(r, M - 1), c: Math.min(c, M - 1) };
          this.render(root, s, v);
        });
        g.append(cell);
      }
      const drawWall = (o, r, c, fill, op) => {
        if (o === 'h') g.append(U.svg('rect', { x: pix(c), y: pix(r) + CS + 1, width: CS * 2 + GAP, height: GAP - 2, rx: 3, fill, opacity: op || 1, 'pointer-events': 'none' }));
        else g.append(U.svg('rect', { x: pix(c) + CS + 1, y: pix(r), width: GAP - 2, height: CS * 2 + GAP, rx: 3, fill, opacity: op || 1, 'pointer-events': 'none' }));
      };
      for (const k in s.walls) { const o = k[0], [r, c] = k.slice(1).split(',').map(Number); drawWall(o, r, c, s.players[s.walls[k] - 1] ? s.players[s.walls[k] - 1].color : '#333'); }
      const P = root._prev, prevOk = P && my && wallOk(s, P.o, P.r, P.c) && s.left[s.turn] > 0;
      if (P && my) drawWall(P.o, P.r, P.c, prevOk ? '#fff' : '#ff4d6d', 0.85);
      s.pos.forEach(([r, c], p) => {
        const cx = pix(c) + CS / 2, cy = pix(r) + CS / 2;
        g.append(U.svg('circle', { cx, cy, r: CS * 0.4, fill: s.players[p].color, stroke: p === s.turn ? '#fff' : '#0005', 'stroke-width': p === s.turn ? 3 : 2, 'pointer-events': 'none' }));
        const t = U.svg('text', { x: cx, y: cy + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 20, transform: `rotate(${-rotBy} ${cx} ${cy})`, 'pointer-events': 'none' }); t.textContent = s.players[p].avatar;
        g.append(t);
      });
      svg.append(g);
      root.append(U.h('div.qd-wrap', null, svg));
      if (my) {
        const btn = (m, label) => U.h('button.seg-b' + (mode === m ? '.on' : ''), { disabled: m !== 'move' && s.left[s.turn] <= 0, onclick: () => { root._mode = m; root._prev = null; Sfx.play('tap'); this.render(root, s, v); } }, label);
        // en rotation de 90°, ━ et ┃ s'échangent à l'écran
        const swap = Math.abs(rotBy) === 90;
        root.append(U.h('div.seg.qd-modes', null, btn('move', '🚶 Avancer'), btn(swap ? 'v' : 'h', '🧱 ━'), btn(swap ? 'h' : 'v', '🧱 ┃')));
        if (mode !== 'move') root.append(U.h('div.row', null,
          U.h('span.qd-help', null, P ? (prevOk ? 'Mur possible ✓' : 'Impossible ici ✗') : 'Touche une case pour placer le mur'),
          U.h('button.btn', { disabled: !prevOk, onclick: () => { const w = root._prev; root._prev = null; root._mode = 'move'; v.send(s.turn, { wall: w }); } }, '✅ Poser')));
      }
    },
  });
  if (typeof window !== 'undefined') window.__QUORIDOR = { dist, pawnMoves, wallOk };
})();
