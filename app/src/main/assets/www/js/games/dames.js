/* Jeu de dames (règles internationales : prise obligatoire, prise majoritaire, dames volantes) — 2 joueurs */
'use strict';
(function () {
  const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const owner = v => v > 0 ? 0 : 1;
  const isKing = v => Math.abs(v) === 2;

  function capturesFrom(b, n, sq, v) {
    const res = [];
    const r0 = (sq / n) | 0, c0 = sq % n;
    const me = owner(v), king = isKing(v);
    const dfs = (r, c, caps, path) => {
      let ext = false;
      for (const [dr, dc] of DIRS) {
        if (!king) {
          const mr = r + dr, mc = c + dc, lr = r + 2 * dr, lc = c + 2 * dc;
          if (lr < 0 || lc < 0 || lr >= n || lc >= n) continue;
          const m = mr * n + mc, l = lr * n + lc;
          if (b[m] && owner(b[m]) !== me && !caps.includes(m) && !b[l]) {
            ext = true; dfs(lr, lc, caps.concat(m), path.concat(l));
          }
        } else {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && cc >= 0 && rr < n && cc < n && !b[rr * n + cc]) { rr += dr; cc += dc; }
          if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
          const m = rr * n + cc;
          if (owner(b[m]) === me || caps.includes(m)) continue;
          let lr = rr + dr, lc = cc + dc;
          while (lr >= 0 && lc >= 0 && lr < n && lc < n && !b[lr * n + lc]) {
            ext = true; dfs(lr, lc, caps.concat(m), path.concat(lr * n + lc));
            lr += dr; lc += dc;
          }
        }
      }
      if (!ext && caps.length) res.push({ from: sq, to: path[path.length - 1], path, caps });
    };
    const keep = b[sq]; b[sq] = 0;
    dfs(r0, c0, [], []);
    b[sq] = keep;
    return res;
  }

  function legalMoves(b, n, p) {
    let caps = [];
    for (let sq = 0; sq < n * n; sq++) if (b[sq] && owner(b[sq]) === p) caps = caps.concat(capturesFrom(b, n, sq, b[sq]));
    if (caps.length) { const mx = Math.max(...caps.map(m => m.caps.length)); return caps.filter(m => m.caps.length === mx); }
    const moves = [], fwd = p === 0 ? -1 : 1;
    for (let sq = 0; sq < n * n; sq++) {
      const v = b[sq]; if (!v || owner(v) !== p) continue;
      const r = (sq / n) | 0, c = sq % n;
      for (const [dr, dc] of DIRS) {
        if (!isKing(v)) {
          if (dr !== fwd) continue;
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && cc >= 0 && rr < n && cc < n && !b[rr * n + cc]) moves.push({ from: sq, to: rr * n + cc, path: [rr * n + cc], caps: [] });
        } else {
          let rr = r + dr, cc = c + dc;
          while (rr >= 0 && cc >= 0 && rr < n && cc < n && !b[rr * n + cc]) { moves.push({ from: sq, to: rr * n + cc, path: [rr * n + cc], caps: [] }); rr += dr; cc += dc; }
        }
      }
    }
    return moves;
  }

  function apply(b, n, m) {
    const v = b[m.from]; b[m.from] = 0;
    m.caps.forEach(c => b[c] = 0);
    let nv = v;
    const r = (m.to / n) | 0;
    if (v === 1 && r === 0) nv = 2;
    if (v === -1 && r === n - 1) nv = -2;
    b[m.to] = nv;
    return nv !== v;
  }

  function evalB(b, n, p) {
    let sc = 0;
    for (let sq = 0; sq < n * n; sq++) {
      const v = b[sq]; if (!v) continue;
      const r = (sq / n) | 0, c = sq % n;
      let val = isKing(v) ? 320 : 100;
      if (!isKing(v)) val += (owner(v) === 0 ? (n - 1 - r) : r) * 4;
      if (c > 1 && c < n - 2) val += 3;
      sc += owner(v) === p ? val : -val;
    }
    return sc;
  }

  function negamax(b, n, p, depth, alpha, beta) {
    const moves = legalMoves(b, n, p);
    if (!moves.length) return -100000 - depth;
    if (depth === 0) return evalB(b, n, p);
    let best = -1e9;
    for (const m of moves) {
      const c = b.slice(); apply(c, n, m);
      const sc = -negamax(c, n, 1 - p, depth - 1, -beta, -alpha);
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }

  function sameMove(a, m) { return a && a.from === m.from && a.to === m.to && (!a.path || a.path.join() === m.path.join()); }

  registerGame({
    id: 'dames', name: 'Dames', emoji: '⚫', color: '#8d6e63',
    tag: 'Le grand classique', seats: { min: 2, max: 2 },
    options: [
      { key: 'size', label: 'Damier', choices: [['10', '10×10'], ['8', '8×8']], def: '10' },
      { key: 'lvl', label: 'Robot', choices: [['1', 'Débutant'], ['2', 'Moyen'], ['3', 'Fort']], def: '2' },
    ],
    rules: '<p>Les pions avancent en diagonale d\'une case. Les blancs commencent.</p><p><b>Prendre est obligatoire</b> : saute par-dessus un pion adverse (en avant ou en arrière). On peut enchaîner plusieurs prises, et il faut choisir le coup qui prend <b>le plus de pièces</b>.</p><p>Un pion qui termine sur la dernière ligne devient une <b>dame</b> 👑 : elle se déplace d\'autant de cases qu\'elle veut en diagonale.</p><p>Celui qui ne peut plus jouer a perdu. Touche un pion puis la case d\'arrivée (en vert).</p>',
    init(players, o) {
      const n = +o.size || 10, rows = n === 10 ? 4 : 3;
      const b = Array(n * n).fill(0);
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        if ((r + c) % 2 !== 1) continue;
        if (r < rows) b[r * n + c] = -1;
        else if (r >= n - rows) b[r * n + c] = 1;
      }
      players[0].piece = '⚪'; players[1].piece = '⚫';
      return { players, n, b, turn: 0, last: null, quiet: 0, lvl: o.lvl || '2', over: false, moves: legalMoves(b, n, 0) };
    },
    waiting: s => [s.turn],
    botDelay: 500,
    score: (s, p) => s.b.filter(v => v && owner(v) === p).length,
    act(s, p, a) {
      if (s.over || p !== s.turn || !a) return false;
      const m = s.moves.find(x => sameMove(a, x));
      if (!m) return false;
      const wasKing = isKing(s.b[m.from]);
      const promo = apply(s.b, s.n, m);
      s.last = m;
      s.quiet = (m.caps.length || !wasKing) ? 0 : s.quiet + 1;
      fx(s, promo ? 'crown' : m.caps.length ? 'good' : 'move');
      s.turn = 1 - s.turn;
      s.moves = legalMoves(s.b, s.n, s.turn);
      if (!s.moves.length) { s.over = true; s.winners = [1 - s.turn]; }
      else if (s.quiet >= 50) { s.over = true; s.draw = true; s.msg = '25 coups de dames sans prise'; }
      return true;
    },
    bot(s, p) {
      const moves = s.moves;
      if (moves.length === 1) return moves[0];
      const depth = { '1': 1, '2': 3, '3': s.n === 8 ? 5 : 4 }[s.lvl] || 3;
      let best = [], bs = -1e9;
      for (const m of U.shuffle(moves.slice())) {
        const c = s.b.slice(); apply(c, s.n, m);
        let sc = -negamax(c, s.n, 1 - p, depth - 1, -1e9, 1e9);
        if (s.lvl === '1') sc += Math.random() * 120;
        if (sc > bs) { bs = sc; best = [m]; } else if (sc === bs) best.push(m);
      }
      return U.choice(best);
    },
    status(s, v) { return turnStatus(s, v, s.players[s.turn].piece + (s.moves.length && s.moves[0].caps.length ? ' · <b>Prise obligatoire !</b>' : '')); },
    render(root, s, v) {
      root.innerHTML = '';
      const n = s.n, my = canPlay(s, v, s.turn);
      const flip = !v.local && v.me[0] === 1;
      if (root._selTurn !== s.turn || root._selGame !== s.gameNo) root._sel = null;
      root._selGame = s.gameNo;
      root._selTurn = s.turn;
      const sel = root._sel;
      const movable = new Set(s.moves.map(m => m.from));
      const dests = sel != null ? s.moves.filter(m => m.from === sel) : [];
      const board = U.h('div.dm-board');
      fitBoard(board, n, n, 600);
      for (let k = 0; k < n * n; k++) {
        const sq = flip ? n * n - 1 - k : k;
        const r = (sq / n) | 0, c = sq % n, dark = (r + c) % 2 === 1;
        const v0 = s.b[sq];
        let cls = 'dm-sq' + (dark ? '.dark' : '');
        if (s.last && (s.last.from === sq || s.last.to === sq)) cls += '.lastm';
        if (s.last && s.last.caps.includes(sq)) cls += '.capd';
        if (sq === sel) cls += '.sel';
        if (dests.some(m => m.to === sq)) cls += '.dest';
        if (dests.some(m => m.caps.includes(sq))) cls += '.tocap';
        if (my && movable.has(sq) && sel == null) cls += '.can';
        const cell = U.h('div.' + cls);
        if (v0) cell.append(U.h('span.dm-pc.' + (owner(v0) === 0 ? 'w' : 'b') + (isKing(v0) ? '.k' : ''), null, isKing(v0) ? '👑' : ''));
        if (my) cell.onclick = () => {
          const d = dests.find(m => m.to === sq);
          if (d) { root._sel = null; v.send(s.turn, { from: d.from, to: d.to, path: d.path }); return; }
          if (movable.has(sq)) { root._sel = sq; Sfx.play('tap'); this.render(root, s, v); }
          else if (root._sel != null) { root._sel = null; this.render(root, s, v); }
        };
        board.append(cell);
      }
      root.append(board);
    },
  });
  if (typeof window !== 'undefined') window.__DAMES = { legalMoves, apply };
})();
