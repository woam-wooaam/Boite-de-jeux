/* Morpion (Tic Tac Toe) — 2 à 4 joueurs */
'use strict';
(function () {
  const SYM = ['✕', '◯', '△', '☆'];
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function lineAt(b, n, k, i) {
    const p = b[i]; if (p == null) return null;
    const x0 = i % n, y0 = (i / n) | 0;
    for (const [dx, dy] of DIRS) {
      const cells = [i];
      for (const sg of [1, -1]) {
        let x = x0 + dx * sg, y = y0 + dy * sg;
        while (x >= 0 && y >= 0 && x < n && y < n && b[y * n + x] === p) { cells.push(y * n + x); x += dx * sg; y += dy * sg; }
      }
      if (cells.length >= k) return cells;
    }
    return null;
  }

  // Minimax parfait pour le 3×3 à deux
  function minimax(b, me, turn, depth) {
    const empty = []; for (let i = 0; i < 9; i++) if (b[i] == null) empty.push(i);
    let best = turn === me ? -99 : 99, bestI = empty[0];
    for (const i of empty) {
      b[i] = turn;
      let sc;
      if (lineAt(b, 3, 3, i)) sc = turn === me ? 10 - depth : depth - 10;
      else if (empty.length === 1) sc = 0;
      else sc = minimax(b, me, 1 - turn, depth + 1).sc;
      b[i] = null;
      if (turn === me ? sc > best : sc < best) { best = sc; bestI = i; }
    }
    return { sc: best, i: bestI };
  }

  function heuristic(s, p) {
    const { board: b, n, k } = s, np = s.players.length;
    const empty = b.map((v, i) => v == null ? i : -1).filter(i => i >= 0);
    // gagner
    for (const i of empty) { b[i] = p; const w = lineAt(b, n, k, i); b[i] = null; if (w) return i; }
    // bloquer (en priorité le joueur suivant)
    for (let d = 1; d < np; d++) {
      const q = (p + d) % np;
      for (const i of empty) { b[i] = q; const w = lineAt(b, n, k, i); b[i] = null; if (w) return i; }
    }
    let best = empty[0], bestSc = -Infinity;
    for (const i of empty) {
      const x0 = i % n, y0 = (i / n) | 0;
      let sc = Math.random() * 0.5 - (Math.abs(x0 - (n - 1) / 2) + Math.abs(y0 - (n - 1) / 2)) * 0.3;
      for (const [dx, dy] of DIRS) {
        for (let off = 0; off < k; off++) {
          const sx = x0 - dx * off, sy = y0 - dy * off;
          let mine = 0, other = 0, owner = -1, ok = true;
          for (let t = 0; t < k; t++) {
            const x = sx + dx * t, y = sy + dy * t;
            if (x < 0 || y < 0 || x >= n || y >= n) { ok = false; break; }
            const v = b[y * n + x];
            if (v == null) continue;
            if (v === p) mine++; else { if (owner >= 0 && owner !== v) other = -99; owner = v; other++; }
          }
          if (!ok) continue;
          if (other === 0) sc += Math.pow(6, mine);
          else if (mine === 0 && other > 0) sc += Math.pow(5, other) * 0.9;
        }
      }
      if (sc > bestSc) { bestSc = sc; best = i; }
    }
    return best;
  }

  registerGame({
    id: 'morpion', name: 'Morpion', emoji: '❌', color: '#ff4d6d',
    tag: 'Aligne tes symboles !', seats: { min: 2, max: 4 },
    options: [
      { key: 'size', label: 'Plateau', choices: [['auto', 'Classique'], ['big', 'Grand 7×7']], def: 'auto' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' },
    ],
    rules: '<p>Chacun son tour, pose ton symbole dans une case libre.</p><p>À 2 joueurs : aligne <b>3</b> symboles sur 3×3. À 3 ou 4 joueurs le plateau grandit et il faut en aligner <b>4</b>.</p><p>Horizontal, vertical ou diagonale : tout compte !</p>',
    init(players, o) {
      const np = players.length;
      let n = [3, 3, 3, 6, 7][np], k = np <= 2 ? 3 : 4;
      if (o.size === 'big') { n = 7; k = 4; }
      return { players, n, k, board: Array(n * n).fill(null), turn: 0, last: -1, line: null, lvl: o.lvl || '2', over: false };
    },
    waiting: s => [s.turn],
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || s.board[a.i] !== null || a.i == null) return false;
      s.board[a.i] = p; s.last = a.i;
      const w = lineAt(s.board, s.n, s.k, a.i);
      if (w) { s.over = true; s.winners = [p]; s.line = w; }
      else if (s.board.every(v => v !== null)) { s.over = true; s.draw = true; }
      else s.turn = (s.turn + 1) % s.players.length;
      fx(s, 'move');
      return true;
    },
    bot(s, p) {
      const empty = s.board.map((v, i) => v == null ? i : -1).filter(i => i >= 0);
      if (s.lvl === '1' && Math.random() < 0.45) return { i: U.choice(empty) };
      if (s.n === 3 && s.players.length === 2) {
        if (empty.length === 9) return { i: U.choice([0, 2, 4, 6, 8]) };
        return { i: minimax(s.board.slice(), p, p, 0).i };
      }
      return { i: heuristic(s, p) };
    },
    status(s, v) { return turnStatus(s, v, '<span class="sym" style="color:' + s.players[s.turn].color + '">' + SYM[s.turn] + '</span> · ' + s.k + ' alignés'); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      const grid = U.h('div.ttt-grid' + (my ? '.my' : ''));
      fitBoard(grid, s.n, s.n, s.n === 3 ? 380 : 520);
      s.board.forEach((c, i) => {
        const cell = U.h('button.ttt-cell' + (s.line && s.line.includes(i) ? '.win' : '') + (i === s.last ? '.last' : ''), {
          onclick: () => { if (my && c == null) v.send(s.turn, { i }); }, disabled: c != null || !my,
        });
        if (c != null) cell.append(U.h('span', { style: { color: s.players[c].color } }, SYM[c]));
        grid.append(cell);
      });
      root.append(grid);
    },
  });
})();
