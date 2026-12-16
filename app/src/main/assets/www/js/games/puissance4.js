/* Puissance 4 — 2 à 4 joueurs */
'use strict';
(function () {
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function drop(b, W, H, c) { for (let y = H - 1; y >= 0; y--) if (b[y * W + c] == null) return y * W + c; return -1; }
  function lineAt(b, W, H, i, k) {
    const p = b[i]; if (p == null) return null;
    const x0 = i % W, y0 = (i / W) | 0;
    for (const [dx, dy] of DIRS) {
      const cells = [i];
      for (const sg of [1, -1]) {
        let x = x0 + dx * sg, y = y0 + dy * sg;
        while (x >= 0 && y >= 0 && x < W && y < H && b[y * W + x] === p) { cells.push(y * W + x); x += dx * sg; y += dy * sg; }
      }
      if (cells.length >= k) return cells;
    }
    return null;
  }
  // évaluation de toutes les fenêtres de 4 pour le joueur p
  function evalB(b, W, H, p) {
    let sc = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (const [dx, dy] of DIRS) {
      const ex = x + dx * 3, ey = y + dy * 3;
      if (ex < 0 || ey < 0 || ex >= W || ey >= H) continue;
      let mine = 0, other = 0;
      for (let t = 0; t < 4; t++) { const v = b[(y + dy * t) * W + x + dx * t]; if (v === p) mine++; else if (v != null) other++; }
      if (other === 0) sc += [0, 1, 6, 40, 1000][mine];
      else if (mine === 0) sc -= [0, 1, 7, 50, 1000][other];
    }
    for (let y = 0; y < H; y++) if (b[y * W + (W >> 1)] === p) sc += 3;
    return sc;
  }
  function negamax(b, W, H, p, depth, alpha, beta) {
    const cols = order(W);
    let any = false, best = -1e9;
    for (const c of cols) {
      const i = drop(b, W, H, c); if (i < 0) continue;
      any = true; b[i] = p;
      let sc;
      if (lineAt(b, W, H, i, 4)) sc = 100000 + depth;
      else if (depth === 0) sc = evalB(b, W, H, p);
      else sc = -negamax(b, W, H, 1 - p, depth - 1, -beta, -alpha);
      b[i] = null;
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return any ? best : 0;
  }
  function order(W) { const m = W >> 1, o = [m]; for (let d = 1; d <= m; d++) { if (m - d >= 0) o.push(m - d); if (m + d < W) o.push(m + d); } return o; }

  registerGame({
    id: 'puissance4', name: 'Puissance 4', emoji: '🔴', color: '#e63946',
    tag: 'Aligne 4 jetons', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Moyen'], ['3', 'Fort']], def: '2' }],
    rules: '<p>Chacun son tour, choisis une colonne : ton jeton tombe tout en bas.</p><p>Le premier qui aligne <b>4 jetons</b> (horizontal, vertical ou diagonale) gagne.</p><p>À 3 ou 4 joueurs, la grille est plus grande.</p>',
    init(players, o) {
      const np = players.length;
      const [W, H] = [[7, 6], [7, 6], [7, 6], [9, 7], [10, 8]][np];
      return { players, W, H, board: Array(W * H).fill(null), turn: 0, last: -1, line: null, lvl: o.lvl || '2', over: false };
    },
    waiting: s => [s.turn],
    botDelay: 600,
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || a.c == null || a.c < 0 || a.c >= s.W) return false;
      const i = drop(s.board, s.W, s.H, a.c); if (i < 0) return false;
      s.board[i] = p; s.last = i;
      const w = lineAt(s.board, s.W, s.H, i, 4);
      if (w) { s.over = true; s.winners = [p]; s.line = w; }
      else if (s.board.every(v => v != null)) { s.over = true; s.draw = true; }
      else s.turn = (s.turn + 1) % s.players.length;
      fx(s, 'move');
      return true;
    },
    bot(s, p) {
      const { W, H } = s, b = s.board.slice(), np = s.players.length;
      const cols = U.range(W).filter(c => drop(b, W, H, c) >= 0);
      if (s.lvl === '1' && Math.random() < 0.4) return { c: U.choice(cols) };
      // gagner / bloquer
      for (const c of cols) { const i = drop(b, W, H, c); b[i] = p; const w = lineAt(b, W, H, i, 4); b[i] = null; if (w) return { c }; }
      for (let d = 1; d < np; d++) { const q = (p + d) % np; for (const c of cols) { const i = drop(b, W, H, c); b[i] = q; const w = lineAt(b, W, H, i, 4); b[i] = null; if (w) return { c }; } }
      if (np === 2) {
        const depth = { '1': 1, '2': 3, '3': 5 }[s.lvl] || 3;
        let best = [], bs = -1e9;
        for (const c of order(W)) {
          const i = drop(b, W, H, c); if (i < 0) continue;
          b[i] = p; const sc = -negamax(b, W, H, 1 - p, depth - 1, -1e9, 1e9) + Math.random(); b[i] = null;
          if (sc > bs) { bs = sc; best = [c]; }
        }
        return { c: best[0] };
      }
      // à plusieurs : éviter d'offrir la case du dessus, puis heuristique
      let best = cols[0], bs = -1e9;
      for (const c of cols) {
        const i = drop(b, W, H, c); b[i] = p;
        let sc = evalB(b, W, H, p) + Math.random() * 3;
        const above = i - W;
        if (above >= 0) for (let d = 1; d < np; d++) { b[above] = (p + d) % np; if (lineAt(b, W, H, above, 4)) sc -= 5000; b[above] = null; }
        b[i] = null;
        if (sc > bs) { bs = sc; best = c; }
      }
      return { c: best };
    },
    status(s, v) { return turnStatus(s, v, '<span class="p4-dot" style="background:' + s.players[s.turn].color + '"></span>'); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn), { W, H } = s;
      const box = U.h('div.p4-wood' + (my ? '.my' : ''), { style: { '--cols': W, '--rows': H, '--pc': s.players[s.turn].color } });
      // jetons, derrière la planche : on ne les voit qu'à travers les trous
      const field = U.h('div.p4-field');
      field.append(U.h('div.p4-back'));
      s.board.forEach((o, i) => {
        if (o == null) return;
        const c = i % W, y = (i / W) | 0, fresh = i === s.last;
        const disc = U.h('i.p4-disc', { style: woodDisc(s.players[o].color) });
        let el = disc;
        if (fresh) {
          // il glisse sur le rail du haut jusqu'à sa colonne, puis tombe et rebondit
          const dx = (W - 1) / 2 - c, tx = Math.min(0.4, 0.1 + Math.abs(dx) * 0.05), ty = 0.16 + Math.sqrt(y + 1.3) * 0.13;
          el = U.h('span.p4-slide', { style: { '--dx': dx, animationDuration: tx + 's' } },
            U.h('span.p4-fall', { style: { '--y': y, animationDuration: ty + 's', animationDelay: tx + 's' } }, disc));
        }
        field.append(U.h('span.p4-tok' + (fresh ? '.fresh' : '') + (s.line && s.line.includes(i) ? '.win' : ''), { style: { left: (c * 100 / W) + '%', top: (y * 100 / H) + '%' } }, el));
      });
      field.append(U.h('div.p4-front'));
      // colonnes à toucher (avec un jeton fantôme sur le rail)
      const cols = U.h('div.p4-cols');
      for (let c = 0; c < W; c++) {
        const full = drop(s.board, W, H, c) < 0;
        cols.append(U.h('button.p4-col', { disabled: !my || full, 'aria-label': 'Colonne ' + (c + 1), onclick: () => v.send(s.turn, { c }) }, U.h('i.p4-ghost', { style: woodDisc(s.players[s.turn].color) })));
      }
      box.append(U.h('div.p4-rail'), field, cols, U.h('div.p4-foot.l'), U.h('div.p4-foot.r'));
      root.append(box);
    },
  });

  // un jeton en bois teinté : cernes du bois, bord biseauté
  function woodDisc(col) {
    return { background: 'repeating-radial-gradient(circle at 42% 38%, #ffffff12 0 1.5px, #0000 1.5px 4px, #00000010 4px 5px), radial-gradient(circle at 34% 28%, color-mix(in srgb, ' + col + ' 60%, #fff), ' + col + ' 55%, color-mix(in srgb, ' + col + ' 70%, #000))' };
  }
})();
