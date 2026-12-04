/* Halma — damier 16×16, 2 à 4 joueurs, sauts en chaîne */
'use strict';
(function () {
  const N = 16;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  // camp du coin haut-gauche ; les autres coins sont obtenus par symétrie
  const CAMP19 = [5, 5, 4, 3, 2], CAMP13 = [4, 4, 3, 2];
  function camp(corner, rows) {
    const cells = [];
    rows.forEach((len, y) => { for (let x = 0; x < len; x++) {
      const X = corner === 1 || corner === 2 ? N - 1 - x : x;
      const Y = corner >= 2 ? N - 1 - y : y;
      cells.push(Y * N + X);
    } });
    return cells;
  }
  // coins : 0 haut-gauche, 1 haut-droite, 2 bas-droite, 3 bas-gauche ; opposé = +2
  const CORNER_CELL = [0, N - 1, N * N - 1, N * (N - 1)];
  const SEATS = { 2: [2, 0], 3: [2, 3, 0], 4: [2, 3, 0, 1] };

  function movesFrom(b, i) {
    const res = [], x0 = i % N, y0 = (i / N) | 0;
    for (const [dx, dy] of DIRS) {
      const x = x0 + dx, y = y0 + dy;
      if (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] == null) res.push({ from: i, to: y * N + x, path: [y * N + x] });
    }
    const seen = new Set([i]);
    const jump = (c, path) => {
      const cx = c % N, cy = (c / N) | 0;
      for (const [dx, dy] of DIRS) {
        const mx = cx + dx, my = cy + dy, lx = cx + 2 * dx, ly = cy + 2 * dy;
        if (lx < 0 || ly < 0 || lx >= N || ly >= N) continue;
        const mid = my * N + mx, land = ly * N + lx;
        if (b[mid] == null || b[land] != null || seen.has(land)) continue;
        seen.add(land); const p2 = path.concat(land);
        res.push({ from: i, to: land, path: p2 });
        jump(land, p2);
      }
    };
    const keep = b[i]; b[i] = null; jump(i, []); b[i] = keep;
    return res;
  }
  const cheb = (a, b) => Math.max(Math.abs(a % N - b % N), Math.abs(((a / N) | 0) - ((b / N) | 0)));
  const manh = (a, b) => Math.abs(a % N - b % N) + Math.abs(((a / N) | 0) - ((b / N) | 0));

  registerGame({
    id: 'halma', name: 'Halma', emoji: '🟫', color: '#a47148',
    tag: 'L\'ancêtre des dames chinoises', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' }],
    rules: '<p>Amène tous tes pions dans le <b>camp du coin opposé</b>.</p><p>À ton tour : déplace un pion d\'une case dans <b>n\'importe quelle direction</b> (diagonales comprises), <b>ou</b> saute par-dessus un pion voisin vers la case libre juste derrière. Les sauts peuvent <b>s\'enchaîner</b> !</p><p>Le premier dont le camp d\'arrivée est rempli gagne (des pions adverses qui bloquent ne t\'empêchent pas de gagner). Touche un pion puis une case verte.</p>',
    init(players, o) {
      const np = players.length, rows = np === 2 ? CAMP19 : CAMP13;
      const seats = SEATS[np];
      const b = Array(N * N).fill(null);
      const camps = [0, 1, 2, 3].map(c => camp(c, rows));
      seats.forEach((c, p) => camps[c].forEach(i => b[i] = p));
      return { players, b, home: seats, target: seats.map(c => (c + 2) % 4), camps, turn: 0, last: null, moves: 0, lvl: o.lvl || '2', hist: players.map(() => []), over: false };
    },
    waiting: s => [s.turn],
    botDelay: 500,
    score: (s, p) => s.camps[s.target[p]].filter(i => s.b[i] === p).length + '/' + s.camps[0].length,
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || a.from == null || s.b[a.from] !== p) return false;
      const m = movesFrom(s.b, a.from).find(x => x.to === a.to);
      if (!m) return false;
      s.b[m.to] = p; s.b[m.from] = null; s.last = m; s.moves++;
      s.hist[p] = [m.from + '>' + m.to].concat(s.hist[p]).slice(0, 4);
      fx(s, m.path.length > 1 ? 'good' : 'move');
      const tgt = s.camps[s.target[p]];
      if (tgt.every(i => s.b[i] != null) && tgt.some(i => s.b[i] === p)) { s.over = true; s.winners = [p]; return true; }
      if (s.moves >= 500) {
        s.over = true;
        const sc = s.players.map((_, q) => s.camps[s.target[q]].filter(i => s.b[i] === q).length), best = Math.max(...sc);
        const w = s.players.map((_, q) => q).filter(q => sc[q] === best);
        if (w.length > 1) s.draw = true; else s.winners = w;
        s.msg = 'Partie arrêtée après 500 coups'; return true;
      }
      s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    bot(s, p) {
      const tip = CORNER_CELL[s.target[p]], tgt = new Set(s.camps[s.target[p]]);
      let best = null, bs = -1e9;
      s.b.forEach((o, i) => {
        if (o !== p) return;
        for (const m of movesFrom(s.b, i)) {
          let g = (cheb(m.from, tip) - cheb(m.to, tip)) + 0.5 * (manh(m.from, tip) - manh(m.to, tip));
          if (tgt.has(m.from) && !tgt.has(m.to)) g -= 5;
          if (!tgt.has(m.from) && tgt.has(m.to)) g += 1.5;
          g += manh(m.from, tip) * 0.03;
          if (s.hist[p].includes(m.to + '>' + m.from)) g -= 4;
          g += s.lvl === '1' ? Math.random() * 3 : Math.random() * 0.2;
          if (g > bs) { bs = g; best = m; }
        }
      });
      return best ? { from: best.from, to: best.to } : null;
    },
    status(s, v) { return turnStatus(s, v, '<span class="p4-dot" style="background:' + s.players[s.turn].color + '"></span>'); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      if (root._selTurn !== s.turn || root._g !== s.gameNo) root._sel = null;
      root._selTurn = s.turn; root._g = s.gameNo;
      const sel = root._sel;
      const dests = sel != null ? movesFrom(s.b, sel) : [];
      const campOf = {};
      s.home.forEach((c, p) => { s.camps[c].forEach(i => campOf[i] = s.players[p].color); });
      s.target.forEach((c, p) => { s.camps[c].forEach(i => { if (!campOf[i]) campOf[i] = s.players[p].color; }); });
      // le joueur local voit son camp en bas
      const me = v.me.length === 1 ? v.me[0] : (v.local ? 0 : 0);
      const rot = s.home[me] >= 2 ? 0 : 2;
      const map = (x, y) => { for (let k = 0; k < rot; k++) { const t = x; x = N - 1 - y; y = t; } return y * N + x; };
      const board = U.h('div.hl-board');
      const cells = [];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells.push(map(x, y));
      cells.forEach(i => {
        const o = s.b[i];
        let cls = 'hl-sq' + (((i % N) + ((i / N) | 0)) % 2 ? '.dk' : '');
        if (sel === i) cls += '.sel';
        if (dests.some(m => m.to === i)) cls += '.dest';
        if (s.last && (s.last.from === i || s.last.to === i)) cls += '.lastm';
        const c = U.h('div.' + cls, { style: campOf[i] ? { '--cc': campOf[i] } : null });
        if (campOf[i]) c.classList.add('camp');
        if (o != null) c.append(U.h('i.hl-pc' + (my && o === s.turn ? '.can' : ''), { style: { background: s.players[o].color } }));
        if (my) c.onclick = () => {
          const d = dests.find(m => m.to === i);
          if (d) { root._sel = null; v.send(s.turn, { from: d.from, to: d.to }); return; }
          if (o === s.turn) { root._sel = i; Sfx.play('tap'); this.render(root, s, v); }
        };
        board.append(c);
      });
      root.append(board);
    },
  });
})();
