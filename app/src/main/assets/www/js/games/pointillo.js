/* Pointillo (façon Punto) — 2 à 4 joueurs : aligne tes cartes de couleur, recouvre celles des autres */
'use strict';
(function () {
  const N = 11, MID = 5, LIM = 6;                     // plateau virtuel 11×11, zone de jeu 6×6 max
  const CCOL = ['#e63946', '#3a86ff', '#ffbe0b', '#2ec4b6'];
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8], 9: [0, 1, 2, 3, 4, 5, 6, 7, 8] };
  const DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];

  function suit(c) { const a = []; for (let v = 1; v <= 9; v++) { a.push({ c, v }); a.push({ c, v }); } return a; }
  function bbox(b) {
    let x0 = 99, y0 = 99, x1 = -1, y1 = -1;
    b.forEach((o, i) => { if (!o) return; const x = i % N, y = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    return { x0, y0, x1, y1 };
  }
  function legal(s, card) {
    const b = s.board;
    if (b.every(o => !o)) return [MID * N + MID];
    const bb = bbox(b), out = [];
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = (i / N) | 0, o = b[i];
      if (o) { if (o.v >= card.v) continue; }
      else {
        let adj = false;
        for (let dy = -1; dy <= 1 && !adj; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue; const X = x + dx, Y = y + dy;
          if (X >= 0 && Y >= 0 && X < N && Y < N && b[Y * N + X]) { adj = true; break; }
        }
        if (!adj) continue;
      }
      if (Math.max(bb.x1, x) - Math.min(bb.x0, x) + 1 > LIM || Math.max(bb.y1, y) - Math.min(bb.y0, y) + 1 > LIM) continue;
      out.push(i);
    }
    return out;
  }
  function runAt(b, i, c) {
    const x0 = i % N, y0 = (i / N) | 0; let best = 1, cells = [i];
    for (const [dx, dy] of DIRS) {
      const line = [i];
      for (const sg of [1, -1]) {
        let x = x0 + dx * sg, y = y0 + dy * sg;
        while (x >= 0 && y >= 0 && x < N && y < N && b[y * N + x] && b[y * N + x].c === c) { line.push(y * N + x); x += dx * sg; y += dy * sg; }
      }
      if (line.length > best) { best = line.length; cells = line; }
    }
    return { n: best, cells };
  }
  function drawCard(s) {
    const p = s.turn;
    s.card = s.decks[p].length ? s.decks[p].pop() : null;
  }
  function nextTurn(s) {
    for (let k = 0; k < s.players.length; k++) {
      s.turn = (s.turn + 1) % s.players.length;
      if (s.decks[s.turn].length) { drawCard(s); return true; }
    }
    s.card = null; return false;
  }
  function startRound(s) {
    const np = s.players.length;
    s.board = Array(N * N).fill(null); s.line = null; s.last = -1;
    let decks;
    if (np === 2) decks = [U.shuffle(suit(0).concat(suit(2))), U.shuffle(suit(1).concat(suit(3)))];
    else if (np === 3) { const neutral = U.shuffle(suit(3)); decks = [0, 1, 2].map(p => U.shuffle(suit(p).concat(neutral.slice(p * 6, p * 6 + 6)))); }
    else decks = [0, 1, 2, 3].map(p => U.shuffle(suit(p)));
    s.decks = decks;
    s.turn = (s.round - 1) % np; s.round++;
    drawCard(s);
  }
  const owner = (s, c) => s.colors.findIndex(cs => cs.includes(c));

  function cardEl(card, cls) {
    const el = U.h('div.po-card' + (cls ? '.' + cls : ''), { style: { '--cc': CCOL[card.c] } });
    const g = U.h('div.po-pips');
    for (let k = 0; k < 9; k++) g.append(U.h('i' + (PIPS[card.v].includes(k) ? '.on' : '')));
    el.append(g);
    return el;
  }

  registerGame({
    id: 'pointillo', name: 'Pointillo', emoji: '🟥', color: '#e63946',
    tag: 'Aligne tes cartes (façon Punto)', seats: { min: 2, max: 4 },
    options: [
      { key: 'target', label: 'Manches gagnantes', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '2' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' },
    ],
    rules: '<p>Chacun a un paquet de cartes de <b>sa couleur</b> (de 1 à 9 points). À ton tour, pose la carte que tu as piochée :</p><p>• sur une case libre <b>à côté</b> d\'une carte déjà posée (diagonales comprises),<br>• ou <b>par-dessus</b> une carte qui a <b>moins de points</b> que la tienne (n\'importe quelle couleur).</p><p>Le jeu ne doit jamais dépasser <b>6 × 6</b> cases.</p><p>Gagne la manche en alignant <b>4 cartes de ta couleur</b> (5 à deux joueurs, où chacun a 2 couleurs). À 3 joueurs, la 4ᵉ couleur est neutre et sert à bloquer.</p>',
    init(players, o) {
      const np = players.length;
      const colors = np === 2 ? [[0, 2], [1, 3]] : np === 3 ? [[0], [1], [2]] : [[0], [1], [2], [3]];
      players.forEach((p, i) => { p.color = CCOL[colors[i][0]]; });
      const s = { players, colors, k: np === 2 ? 5 : 4, target: +o.target || 2, wins: players.map(() => 0), round: 1, lvl: o.lvl || '2', phase: 'play', over: false };
      startRound(s);
      return s;
    },
    waiting: s => s.phase === 'play' && s.card ? [s.turn] : [],
    botDelay: 800,
    score: (s, p) => s.wins[p] + '🏆',
    act(s, p, a, now) {
      if (s.over || s.phase !== 'play' || p !== s.turn || !a || !s.card) return false;
      if (a.pass) { if (legal(s, s.card).length) return false; s.msg = s.players[p].name + ' ne peut pas poser sa carte'; if (!nextTurn(s)) { s.phase = 'end'; s.endAt = now + 2500; s.roundWin = -1; } return true; }
      const i = a.i; if (i == null || !legal(s, s.card).includes(i)) return false;
      const covered = !!s.board[i];
      s.board[i] = s.card; s.last = i; s.msg = '';
      fx(s, covered ? 'good' : 'move');
      const r = runAt(s.board, i, s.card.c);
      const own = owner(s, s.card.c);
      if (r.n >= s.k && own >= 0) {
        s.line = r.cells; s.wins[own]++; s.roundWin = own; s.phase = 'end'; s.endAt = now + 2600; fx(s, 'win');
        if (s.wins[own] >= s.target) { s.over = true; s.winners = [own]; s.overDelay = 2200; }
        return true;
      }
      if (!nextTurn(s)) { s.phase = 'end'; s.endAt = now + 2500; s.roundWin = -1; s.msg = 'Plus de cartes : manche nulle'; }
      return true;
    },
    tick(s, now) {
      if (s.phase === 'end' && !s.over && now >= s.endAt) { s.phase = 'play'; s.msg = ''; startRound(s); return true; }
      // carte impossible à poser : on passe tout seul
      if (s.phase === 'play' && s.card && !legal(s, s.card).length) { return this.act(s, s.turn, { pass: 1 }, now); }
      return false;
    },
    bot(s, p) {
      const card = s.card, cells = legal(s, card);
      if (!cells.length) return { pass: 1 };
      const mine = s.colors[p];
      let best = cells[0], bs = -1e9;
      for (const i of cells) {
        const prev = s.board[i];
        s.board[i] = card;
        let sc = Math.random() * 2;
        const r = runAt(s.board, i, card.c);
        if (r.n >= s.k) sc += 10000;
        sc += r.n * r.n * 12;
        // bloquer : recouvrir une carte adverse qui fait partie d'une ligne
        if (prev && !mine.includes(prev.c)) {
          s.board[i] = prev; const rr = runAt(s.board, i, prev.c); s.board[i] = card;
          const opp = owner(s, prev.c);
          sc += 10 + (opp >= 0 ? rr.n * rr.n * 14 : 4);
          if (rr.n >= s.k - 1) sc += 400;
        }
        if (prev && mine.includes(prev.c)) sc -= 30;
        // occuper la case qui prolongerait une ligne adverse
        for (let q = 0; q < s.players.length; q++) {
          if (q === p) continue;
          for (const c of s.colors[q]) { s.board[i] = { c, v: 0 }; const rq = runAt(s.board, i, c); if (rq.n >= s.k) sc += 300 + card.v * 10; else if (rq.n === s.k - 1) sc += 25; }
        }
        s.board[i] = card;
        const x = i % N, y = (i / N) | 0; sc -= (Math.abs(x - MID) + Math.abs(y - MID)) * 0.6;
        if (s.lvl === '1') sc += Math.random() * 60;
        s.board[i] = prev;
        if (sc > bs) { bs = sc; best = i; }
      }
      return { i: best };
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'end') return s.roundWin >= 0 ? '🏆 Manche pour <b>' + U.esc(s.players[s.roundWin].name) + '</b> !' : (s.msg || 'Manche nulle');
      const dots = s.colors[s.turn].map(c => '<span class="p4-dot" style="background:' + CCOL[c] + '"></span>').join(' ');
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v, dots + ' · aligne ' + s.k);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const my = s.phase === 'play' && s.card && canPlay(s, v, s.turn);
      const cells = my ? new Set(legal(s, s.card)) : new Set();
      const bb = bbox(s.board);
      let x0 = MID - 2, y0 = MID - 2, x1 = MID + 2, y1 = MID + 2;
      // zone où l'on pourra encore poser sans dépasser 6 × 6
      let zx0 = 0, zx1 = N - 1, zy0 = 0, zy1 = N - 1;
      if (bb.x1 >= 0) {
        zx0 = bb.x1 - (LIM - 1); zx1 = bb.x0 + (LIM - 1); zy0 = bb.y1 - (LIM - 1); zy1 = bb.y0 + (LIM - 1);
        x0 = Math.max(0, zx0, bb.x0 - 1); x1 = Math.min(N - 1, zx1, bb.x1 + 1); y0 = Math.max(0, zy0, bb.y0 - 1); y1 = Math.min(N - 1, zy1, bb.y1 + 1);
      }
      // garder une fenêtre carrée et stable
      while (x1 - x0 < y1 - y0) { if (x0 > 0) x0--; else x1++; if (x1 - x0 < y1 - y0 && x1 < N - 1) x1++; }
      while (y1 - y0 < x1 - x0) { if (y0 > 0) y0--; else y1++; if (y1 - y0 < x1 - x0 && y1 < N - 1) y1++; }
      // au moins 5 × 5, pour que les cartes gardent la même taille en début de manche
      const grow = (a, b) => { while (b - a < 4) { if (b < N - 1 && (b - MID <= MID - a || !a)) b++; else a--; } return [a, b]; };
      [x0, x1] = grow(x0, x1); [y0, y1] = grow(y0, y1);
      const cols = x1 - x0 + 1, rows = y1 - y0 + 1;
      const grid = U.h('div.po-grid');
      grid.style.setProperty('--cols', cols); grid.style.setProperty('--rows', rows);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * N + x, o = s.board[i];
        const out = x < zx0 || x > zx1 || y < zy0 || y > zy1;   // hors de la zone 6 × 6 : case invisible (sert juste à garder la grille carrée)
        const cell = U.h('div.po-cell' + (out ? '.void' : '') + (cells.has(i) ? '.can' : '') + (i === s.last ? '.last' : '') + (s.line && s.line.includes(i) ? '.win' : ''));
        if (o) cell.append(cardEl(o));
        if (cells.has(i)) cell.onclick = () => v.send(s.turn, { i });
        grid.append(cell);
      }
      const felt = U.h('div.po-felt', null, grid); root.append(felt);
      if (s.card && s.phase === 'play') {
        const pl = s.players[s.turn];
        felt.append(U.h('div.po-hand', null,
          U.h('div.po-who', null, (my ? 'Ta carte' : 'Carte de ' + pl.avatar + ' ' + pl.name), U.h('small', null, (owner(s, s.card.c) < 0 ? 'carte neutre (pour bloquer) · ' : '') + s.decks[s.turn].length + ' carte(s) restante(s)')),
          cardEl(s.card, 'big')));
      }
    },
  });
})();
