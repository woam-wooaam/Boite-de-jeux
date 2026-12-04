/* Othello / Reversi — 2 joueurs */
'use strict';
(function () {
  const N = 8;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const W = [
    100, -20, 10, 5, 5, 10, -20, 100,
    -20, -50, -2, -2, -2, -2, -50, -20,
    10, -2, 1, 1, 1, 1, -2, 10,
    5, -2, 1, 0, 0, 1, -2, 5,
    5, -2, 1, 0, 0, 1, -2, 5,
    10, -2, 1, 1, 1, 1, -2, 10,
    -20, -50, -2, -2, -2, -2, -50, -20,
    100, -20, 10, 5, 5, 10, -20, 100,
  ];

  function flips(b, i, p) {
    if (b[i] != null) return [];
    const x0 = i % N, y0 = (i / N) | 0, out = [];
    for (const [dx, dy] of DIRS) {
      const line = [];
      let x = x0 + dx, y = y0 + dy;
      while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === 1 - p) { line.push(y * N + x); x += dx; y += dy; }
      if (line.length && x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] === p) out.push(...line);
    }
    return out;
  }
  function legal(b, p) { const m = []; for (let i = 0; i < N * N; i++) if (b[i] == null && flips(b, i, p).length) m.push(i); return m; }
  function play(b, i, p) { const f = flips(b, i, p); b[i] = p; f.forEach(k => b[k] = p); return f; }
  function evalB(b, p) {
    let sc = 0, mine = 0, theirs = 0;
    for (let i = 0; i < N * N; i++) { if (b[i] === p) { sc += W[i]; mine++; } else if (b[i] != null) { sc -= W[i]; theirs++; } }
    sc += (legal(b, p).length - legal(b, 1 - p).length) * 4;
    if (mine + theirs > 54) sc += (mine - theirs) * 6;
    return sc;
  }
  function negamax(b, p, depth, alpha, beta, passed) {
    const moves = legal(b, p);
    if (!moves.length) {
      if (passed) { let d = 0; b.forEach(v => { if (v === p) d++; else if (v != null) d--; }); return d * 1000; }
      return -negamax(b, 1 - p, depth, -beta, -alpha, true);
    }
    if (depth === 0) return evalB(b, p);
    let best = -1e9;
    for (const i of moves) {
      const c = b.slice(); play(c, i, p);
      const sc = -negamax(c, 1 - p, depth - 1, -beta, -alpha, false);
      if (sc > best) best = sc;
      if (sc > alpha) alpha = sc;
      if (alpha >= beta) break;
    }
    return best;
  }
  const count = (b, p) => b.filter(v => v === p).length;

  registerGame({
    id: 'othello', name: 'Othello', emoji: '⚪', color: '#2d6a4f',
    tag: 'Encadre et retourne', seats: { min: 2, max: 2 },
    options: [{ key: 'lvl', label: 'Robot', choices: [['1', 'Facile'], ['2', 'Moyen'], ['3', 'Fort']], def: '2' }],
    rules: '<p>Pose un pion de façon à <b>encadrer</b> une ou plusieurs lignes de pions adverses (horizontale, verticale ou diagonale) : ils sont <b>retournés</b> et deviennent à toi !</p><p>Tu dois toujours retourner au moins un pion. Si tu ne peux pas jouer, tu passes ton tour.</p><p>Quand plus personne ne peut jouer, celui qui a le plus de pions gagne. Les coins sont très précieux 😉</p>',
    init(players, o) {
      const b = Array(N * N).fill(null);
      b[27] = 1; b[28] = 0; b[35] = 0; b[36] = 1;
      players[0].piece = '⚫'; players[1].piece = '⚪';
      return { players, b, turn: 0, last: -1, flipped: [], lvl: o.lvl || '2', msg: '', over: false };
    },
    waiting: s => [s.turn],
    botDelay: 650,
    score: (s, p) => count(s.b, p),
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || a.i == null) return false;
      if (!flips(s.b, a.i, p).length) return false;
      s.flipped = play(s.b, a.i, p); s.last = a.i; s.msg = '';
      fx(s, s.flipped.length >= 4 ? 'good' : 'move');
      const q = 1 - p;
      if (legal(s.b, q).length) s.turn = q;
      else if (legal(s.b, p).length) { s.msg = s.players[q].name + ' ne peut pas jouer : passe son tour'; }
      else {
        s.over = true;
        const a0 = count(s.b, 0), a1 = count(s.b, 1);
        if (a0 === a1) s.draw = true; else s.winners = [a0 > a1 ? 0 : 1];
        s.msg = a0 + ' – ' + a1;
      }
      return true;
    },
    bot(s, p) {
      const moves = legal(s.b, p);
      if (s.lvl === '1') {
        return { i: moves.sort((a, b) => (W[b] + Math.random() * 60) - (W[a] + Math.random() * 60))[0] };
      }
      const depth = s.lvl === '3' ? 4 : 3;
      let best = moves[0], bs = -1e9;
      for (const i of U.shuffle(moves.slice())) {
        const c = s.b.slice(); play(c, i, p);
        const sc = -negamax(c, 1 - p, depth - 1, -1e9, 1e9, false);
        if (sc > bs) { bs = sc; best = i; }
      }
      return { i: best };
    },
    status(s, v) { return (s.msg && !s.over ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v, s.players[s.turn].piece); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      const moves = new Set(my ? legal(s.b, s.turn) : []);
      const board = U.h('div.ot-board');
      for (let i = 0; i < N * N; i++) {
        const o = s.b[i];
        const c = U.h('button.ot-sq' + (moves.has(i) ? '.can' : '') + (i === s.last ? '.last' : ''), { disabled: !moves.has(i), onclick: () => v.send(s.turn, { i }) });
        if (o != null) c.append(U.h('i.ot-pc.' + (o === 0 ? 'b' : 'w') + (s.flipped.includes(i) ? '.flip' : '')));
        board.append(c);
      }
      root.append(board);
    },
  });
})();
