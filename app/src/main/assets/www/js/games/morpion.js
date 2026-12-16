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
      chalkDefs();
      const my = canPlay(s, v, s.turn), n = s.n;
      const grid = U.h('div.ttt-grid.chalk' + (my ? '.my' : ''));
      fitBoard(grid, n, n, n === 3 ? 380 : 520);
      s.board.forEach((c, i) => {
        const cell = U.h('button.ttt-cell' + (s.line && s.line.includes(i) ? '.win' : '') + (i === s.last ? '.last' : ''), {
          onclick: () => { if (my && c == null) v.send(s.turn, { i }); }, disabled: c != null || !my,
          'aria-label': c != null ? s.players[c].name : 'case libre',
        });
        if (c != null) cell.innerHTML = symbolSvg(c, chalkColor(s.players[c].color), i, i === s.last, n > 3);
        grid.append(cell);
      });
      // l'ardoise : cadre en bois, quadrillage à la craie, traces d'éponge, et la ligne gagnante barrée
      const board = U.h('div.slate-in');
      board.innerHTML = gridSvg(n, s);
      board.append(grid);
      const ledge = U.h('div.slate-ledge', null, U.h('i.chalk-stick'), U.h('i.chalk-stick.b'), U.h('i.slate-sponge'));
      root.append(U.h('div.slate', { style: { width: 'min(94vw, 64vh)', maxWidth: (n === 3 ? 420 : 560) + 'px' } }, board, ledge));
    },
  });

  /* ---------- craie ---------- */
  // couleur craie : la couleur du joueur, très éclaircie
  function chalkColor(hex) {
    const h = hex.replace('#', ''), c = [0, 2, 4].map(k => parseInt(h.substr(k, 2), 16));
    return 'rgb(' + c.map(v => Math.round(v * 0.55 + 255 * 0.45)).join(',') + ')';
  }
  // grain de la craie : bords irréguliers et petits trous dans le trait (filtre SVG partagé)
  function chalkDefs() {
    if (document.getElementById('chalk-f')) return;
    const box = document.createElement('div');
    box.innerHTML = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
      '<filter id="chalk-f" x="-10%" y="-10%" width="120%" height="120%">' +
      '<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="n"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="n" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      '<feTurbulence type="fractalNoise" baseFrequency="2.2" numOctaves="1" seed="3" result="g"/>' +
      '<feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.75" result="m"/>' +
      '<feComposite in="d" in2="m" operator="in"/></filter></defs></svg>';
    document.body.append(box.firstChild);
  }
  // petit tremblement de main, toujours le même pour une case donnée
  const wob = (seed, k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  const STROKES = [
    ['M24 22 Q49 50 79 80', 'M77 21 Q50 48 22 79'],                                                    // croix
    ['M52 17 C74 15 86 33 84 52 C82 73 64 86 46 84 C26 82 15 64 17 46 C19 28 35 17 58 21'],              // rond
    ['M50 15 L84 79 L16 80 Z M50 15 L53 21'],                                                          // triangle
    ['M50 13 L59 38 L86 39 L64 55 L72 82 L50 66 L28 82 L36 55 L14 39 L41 38 Z'],                       // étoile
  ];
  function symbolSvg(p, col, seed, fresh, big) {
    const rot = (wob(seed, 1) * 5).toFixed(1), sc = (0.94 + wob(seed, 2) * 0.05).toFixed(3);
    const paths = STROKES[p % STROKES.length].map((d, k) =>
      '<path d="' + d + '" pathLength="1"' + (fresh ? ' class="draw" style="animation-delay:' + (k * 0.22) + 's"' : '') + '/>').join('');
    return '<svg viewBox="0 0 100 100" class="chalk-sym" aria-hidden="true"><g filter="url(#chalk-f)" fill="none" stroke="' + col +
      '" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round" transform="rotate(' + rot + ' 50 50) translate(50 50) scale(' + sc + ') translate(-50 -50)">' + paths + '</g></svg>';
  }
  function gridSvg(n, s) {
    const L = [], g = 100 / n;
    for (let k = 1; k < n; k++) {
      const a = k * g, w1 = wob(k, 3) * 0.6, w2 = wob(k, 4) * 0.6, m = wob(k, 5) * 0.9;
      L.push('<path d="M' + (a + w1).toFixed(2) + ' 2.5 Q' + (a + m).toFixed(2) + ' 50 ' + (a + w2).toFixed(2) + ' 97.5"/>');
      L.push('<path d="M2.5 ' + (a + w2).toFixed(2) + ' Q50 ' + (a - m).toFixed(2) + ' 97.5 ' + (a + w1).toFixed(2) + '"/>');
    }
    // traces d'éponge
    const smudge = [0, 1, 2].map(k => '<ellipse cx="' + (20 + k * 30 + wob(k, 6) * 8).toFixed(1) + '" cy="' + (25 + wob(k, 7) * 40 + 25).toFixed(1) +
      '" rx="' + (16 + wob(k, 8) * 5).toFixed(1) + '" ry="7" transform="rotate(' + (wob(k, 9) * 25).toFixed(0) + ')" />').join('');
    let win = '';
    if (s.line && s.line.length) {
      const ctr = i => [(i % n + 0.5) * g, (((i / n) | 0) + 0.5) * g];
      // les deux cases les plus éloignées de la ligne
      let a = s.line[0], b = s.line[0], best = -1;
      s.line.forEach(i => s.line.forEach(j => { const [x1, y1] = ctr(i), [x2, y2] = ctr(j), d = (x1 - x2) ** 2 + (y1 - y2) ** 2; if (d > best) { best = d; a = i; b = j; } }));
      const [x1, y1] = ctr(a), [x2, y2] = ctr(b), dx = x2 - x1, dy = y2 - y1, l = Math.hypot(dx, dy), ex = dx / l * g * 0.38, ey = dy / l * g * 0.38;
      const col = chalkColor(s.players[s.winners && s.winners.length ? s.winners[0] : s.board[a]].color);
      win = '<g filter="url(#chalk-f)" fill="none" stroke="#fffdf2" stroke-width="' + (Math.max(1.6, g * 0.07)).toFixed(2) + '" stroke-linecap="round">' +
        '<path class="draw" pathLength="1" style="animation-delay:.5s;animation-duration:.6s" d="M' + (x1 - ex).toFixed(2) + ' ' + (y1 - ey).toFixed(2) + ' Q' + ((x1 + x2) / 2 + ey * 0.15).toFixed(2) + ' ' + ((y1 + y2) / 2 - ex * 0.15).toFixed(2) + ' ' + (x2 + ex).toFixed(2) + ' ' + (y2 + ey).toFixed(2) + '" stroke="' + col + '"/></g>';
    }
    return '<svg class="slate-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<g fill="#ffffff" opacity=".045">' + smudge + '</g>' +
      '<g filter="url(#chalk-f)" fill="none" stroke="#f4f1e6" stroke-opacity=".88" stroke-width="' + (n === 3 ? 1.5 : 0.9) + '" stroke-linecap="round">' + L.join('') + '</g></svg>' +
      (win ? '<svg class="slate-win" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' + win + '</svg>' : '');
  }
})();
