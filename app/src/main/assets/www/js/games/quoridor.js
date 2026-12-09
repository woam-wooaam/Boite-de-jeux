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

  // ---------- rendu : plateau en bois en relief ----------
  const CS = 40, GAP = 12, PITCH = CS + GAP, SZ = N * CS + (N - 1) * GAP, FR = 18;
  const pix = i => i * PITCH;
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16), f = x => Math.max(0, Math.min(255, Math.round(x * k))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
  function shortestPath(W, from, goal) {
    const prev = new Map(), k0 = from[0] * N + from[1]; prev.set(k0, -1); let q = [from];
    while (q.length) {
      const nq = [];
      for (const [r, c] of q) {
        if (goal([r, c])) { const path = []; let k = r * N + c; while (k !== -1) { path.push(k); k = prev.get(k); } return path.reverse(); }
        for (const [dr, dc] of DIRS) { const R = r + dr, C = c + dc; if (!inside(R, C) || blocked(W, r, c, dr, dc) || prev.has(R * N + C)) continue; prev.set(R * N + C, r * N + c); nq.push([R, C]); }
      }
      q = nq;
    }
    return [];
  }
  function renderQD(root, s, v) {
    root.innerHTML = '';
    const me = v.me.length === 1 ? v.me[0] : s.turn;
    const my = canPlay(s, v, s.turn);
    if (root._g !== s.gameNo || root._turn !== s.turn) { root._g = s.gameNo; root._turn = s.turn; root._prev = null; }
    const rotBy = { 0: 0, 1: 180, 2: -90, 3: 90 }[s.side[me]] || 0;
    const svg = U.svg('svg', { viewBox: `${-FR} ${-FR} ${SZ + FR * 2} ${SZ + FR * 2 + 6}`, class: 'qd-svg' });
    const defs = U.svg('defs');
    defs.innerHTML = '<linearGradient id="qdFrame" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8a5a32"/><stop offset=".5" stop-color="#6b4423"/><stop offset="1" stop-color="#4e2f17"/></linearGradient>'
      + '<linearGradient id="qdTile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6dca0"/><stop offset="1" stop-color="#dcb46a"/></linearGradient>'
      + '<linearGradient id="qdTileGo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9f3c8"/><stop offset="1" stop-color="#5fd38a"/></linearGradient>'
      + '<filter id="qdSh" x="-20%" y="-20%" width="140%" height="160%"><feDropShadow dx="0" dy="3" stdDeviation="2" flood-color="#000" flood-opacity=".45"/></filter>'
      + s.players.map((pl, p) => '<radialGradient id="qdP' + p + '" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="' + shade(pl.color, 1.55) + '"/><stop offset=".45" stop-color="' + pl.color + '"/><stop offset="1" stop-color="' + shade(pl.color, .55) + '"/></radialGradient>'
        + '<linearGradient id="qdW' + p + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + shade(pl.color, 1.35) + '"/><stop offset="1" stop-color="' + shade(pl.color, .7) + '"/></linearGradient>').join('');
    svg.append(defs);
    svg.append(U.svg('rect', { x: -FR, y: -FR, width: SZ + FR * 2, height: SZ + FR * 2, rx: 18, fill: 'url(#qdFrame)' }));
    svg.append(U.svg('rect', { x: -6, y: -6, width: SZ + 12, height: SZ + 12, rx: 8, fill: '#3b2412' }));
    const g = U.svg('g', { transform: `rotate(${rotBy} ${SZ / 2} ${SZ / 2})` });
    // bandes d'arrivée de chaque joueur
    s.side.forEach((sd, p) => {
      const col = s.players[p].color, t = 7;
      const R = [[0, -FR + 4, SZ, t], [0, SZ + FR - 4 - t, SZ, t], [SZ + FR - 4 - t, 0, t, SZ], [-FR + 4, 0, t, SZ]][sd];
      g.append(U.svg('rect', { x: R[0], y: R[1], width: R[2], height: R[3], rx: 3, fill: col }));
    });
    const moves = my ? pawnMoves(s, s.turn) : [];
    const path = s.over ? [] : shortestPath(s.walls, s.pos[s.turn], GOAL[s.side[s.turn]]);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const can = moves.some(m => m[0] === r && m[1] === c);
      g.append(U.svg('rect', { x: pix(c), y: pix(r) + 2, width: CS, height: CS, rx: 6, fill: '#a87b3e' }));
      g.append(U.svg('rect', { x: pix(c), y: pix(r), width: CS, height: CS, rx: 6, fill: can ? 'url(#qdTileGo)' : 'url(#qdTile)', class: can ? 'qd-can' : '' }));
      g.append(U.svg('rect', { x: pix(c) + 3, y: pix(r) + 2, width: CS - 6, height: 3, rx: 1.5, fill: '#fff', opacity: .45 }));
    }
    // chemin le plus court du joueur dont c'est le tour
    path.slice(1).forEach(k => g.append(U.svg('circle', { cx: pix(k % N) + CS / 2, cy: pix((k / N) | 0) + CS / 2, r: 3.2, fill: s.players[s.turn].color, opacity: .55, 'pointer-events': 'none' })));
    const wallShape = (o, r, c, fill, extra) => {
      // planche un peu plus épaisse que le couloir pour bien la voir
      const x = o === 'h' ? pix(c) + 1 : pix(c) + CS - 2, y = o === 'h' ? pix(r) + CS - 2 : pix(r) + 1;
      const w = o === 'h' ? CS * 2 + GAP - 2 : GAP + 4, h = o === 'h' ? GAP + 4 : CS * 2 + GAP - 2;
      const grp = U.svg('g', Object.assign({ 'pointer-events': 'none' }, extra || {}));
      grp.append(U.svg('rect', { x, y, width: w, height: h, rx: 4, fill, stroke: '#2b1708', 'stroke-width': 1.5, filter: 'url(#qdSh)' }));
      grp.append(U.svg('rect', { x: x + (o === 'h' ? 4 : 3), y: y + (o === 'h' ? 3 : 4), width: o === 'h' ? w - 8 : 3, height: o === 'h' ? 3 : h - 8, rx: 1.5, fill: '#fff', opacity: .55 }));
      g.append(grp); return grp;
    };
    const L = s.last;
    for (const k in s.walls) {
      const o = k[0], [r, c] = k.slice(1).split(',').map(Number), owner = s.walls[k] - 1;
      const isNew = L && L.wall && L.wall.o === o && L.wall.r === r && L.wall.c === c && root._seenWall !== s.seq;
      wallShape(o, r, c, s.players[owner] ? 'url(#qdW' + owner + ')' : '#333', isNew ? { class: 'qd-new' } : null);
    }
    if (L && L.wall) root._seenWall = s.seq;
    const P = root._prev, prevOk = P && my && s.left[s.turn] > 0 && wallOk(s, P.o, P.r, P.c);
    if (P && my) wallShape(P.o, P.r, P.c, prevOk ? '#ffffffd9' : '#ff4d6dcc', { class: 'qd-ghost' });
    // pions en volume
    s.pos.forEach(([r, c], p) => {
      const cx = pix(c) + CS / 2, cy = pix(r) + CS / 2, turn = p === s.turn && !s.over;
      const pg = U.svg('g', { 'pointer-events': 'none', class: turn ? 'qd-turn' : '', transform: `rotate(${-rotBy} ${cx} ${cy})` });
      pg.append(U.svg('ellipse', { cx, cy: cy + 15, rx: 16, ry: 5.5, fill: '#0006' }));
      if (turn) pg.append(U.svg('circle', { cx, cy, r: 21, fill: 'none', stroke: '#fff', 'stroke-width': 2.5, 'stroke-dasharray': '4 4', class: 'qd-ring' }));
      pg.append(U.svg('path', { d: `M${cx - 16} ${cy + 14} Q${cx - 15} ${cy + 3} ${cx - 7} ${cy - 1} L${cx + 7} ${cy - 1} Q${cx + 15} ${cy + 3} ${cx + 16} ${cy + 14} Z`, fill: `url(#qdP${p})`, stroke: '#0005' }));
      pg.append(U.svg('circle', { cx, cy: cy - 7, r: 13.5, fill: `url(#qdP${p})`, stroke: '#0005' }));
      const t = U.svg('text', { x: cx, y: cy - 6, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 16 }); t.textContent = s.players[p].avatar;
      pg.append(t);
      g.append(pg);
    });
    svg.append(g);
    const wrap = U.h('div.qd-wrap', null, svg);
    root.append(wrap);
    if (my) bindBoard(root, svg, g, s, v);
    // réserve de murs
    root.append(U.h('div.qd-stock', null, s.players.map((pl, p) => U.h('div.qd-st' + (p === s.turn ? '.on' : ''), { style: { '--pc': pl.color } },
      U.h('span', null, pl.avatar), U.h('span.qd-planks', null, U.range(s.left[p]).map(() => U.h('i'))), U.h('b', null, s.left[p])))));
    if (my) {
      if (P) root.append(U.h('div.qd-bar', null,
        U.h('button.btn', { disabled: !prevOk, onclick: () => { const w = root._prev; root._prev = null; v.send(s.turn, { wall: w }); } }, prevOk ? '✅ Poser le mur' : '✗ Impossible ici'),
        U.h('button.btn.alt.qd-rot', { onclick: () => { root._prev = Object.assign({}, P, { o: P.o === 'h' ? 'v' : 'h' }); root._o = root._prev.o; Sfx.play('tap'); renderQD(root, s, v); }, 'aria-label': 'Tourner le mur' }, '↻'),
        U.h('button.btn.ghost.qd-rot', { onclick: () => { root._prev = null; renderQD(root, s, v); }, 'aria-label': 'Annuler' }, '✕')));
      else root.append(U.h('p.qd-help', null, s.left[s.turn] > 0 ? '👆 Case verte = avancer · Touche entre deux cases (ou glisse le long d\'un couloir) pour un mur' : '👆 Touche une case verte pour avancer (plus de murs)'));
    }
  }
  // toucher une case verte = avancer ; toucher / glisser entre les cases = proposer un mur
  function bindBoard(root, svg, g, s, v) {
    const toBoard = e => { const m = g.getScreenCTM(); if (!m) return null; const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; return pt.matrixTransform(m.inverse()); };
    const near = (x, y) => [U.clamp(Math.round((y + GAP / 2) / PITCH) - 1, 0, M - 1), U.clamp(Math.round((x + GAP / 2) / PITCH) - 1, 0, M - 1)];
    let st = null;
    svg.addEventListener('pointerdown', e => {
      const b = toBoard(e); if (!b) return;
      st = { x: e.clientX, y: e.clientY, b, drag: false, id: e.pointerId };
      try { svg.setPointerCapture(e.pointerId); } catch (er) { }
    });
    svg.addEventListener('pointermove', e => {
      if (!st || e.pointerId !== st.id || s.left[s.turn] <= 0) return;
      if (!st.drag && Math.hypot(e.clientX - st.x, e.clientY - st.y) < 14) return;
      st.drag = true;
      const b = toBoard(e), dx = Math.abs(b.x - st.b.x), dy = Math.abs(b.y - st.b.y);
      const mx = (b.x + st.b.x) / 2, my2 = (b.y + st.b.y) / 2, [r, c] = near(mx, my2);
      const o = dx >= dy ? 'h' : 'v';
      if (!root._prev || root._prev.o !== o || root._prev.r !== r || root._prev.c !== c) { root._prev = { o, r, c }; root._o = o; renderQD(root, s, v); }
    });
    const end = e => {
      if (!st || e.pointerId !== st.id) return;
      const was = st; st = null;
      if (was.drag) return;
      const { x, y } = was.b, cc = Math.floor(x / PITCH), rr = Math.floor(y / PITCH);
      const inCell = x - cc * PITCH < CS && y - rr * PITCH < CS && x >= 0 && y >= 0 && cc < N && rr < N;
      // marge : un appui au centre d'une case = la case, près d'un bord = le couloir
      const ex = Math.min(x - cc * PITCH, CS - (x - cc * PITCH)), ey = Math.min(y - rr * PITCH, CS - (y - rr * PITCH));
      if (inCell && Math.min(ex, ey) > 7 && pawnMoves(s, s.turn).some(m => m[0] === rr && m[1] === cc)) { root._prev = null; v.send(s.turn, { move: [rr, cc] }); return; }
      if (s.left[s.turn] <= 0) return;
      const [r, c] = near(x, y);
      let o = root._o || 'h';
      // en touchant un couloir vertical on propose un mur vertical, et inversement
      if (!inCell || Math.min(ex, ey) <= 7) o = ex < ey ? 'v' : 'h';
      if (!wallOk(s, o, r, c) && wallOk(s, o === 'h' ? 'v' : 'h', r, c)) o = o === 'h' ? 'v' : 'h';
      root._prev = { o, r, c }; Sfx.play('tap'); renderQD(root, s, v);
    };
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end);
  }

  registerGame({
    id: 'quoridor', name: 'Quoridor', emoji: '🧱', color: '#bc6c25',
    tag: 'Course et murs', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin'], ['3', 'Stratège']], def: '2' }],
    rules: '<p>Sois le premier à atteindre <b>le bord opposé</b> du plateau.</p><p>À ton tour, soit tu <b>avances</b> ton pion d\'une case, soit tu <b>poses un mur</b> (2 cases de long) pour gêner les autres. On ne peut pas enfermer complètement un joueur : il doit toujours lui rester un chemin.</p><p>Face à un pion, tu peux sauter par-dessus (ou de côté s\'il y a un mur derrière).</p><p>Murs : 10 chacun à 2 joueurs, 7 à 3, 5 à 4. Pour poser un mur : <b>touche entre deux cases</b> (ou fais glisser ton doigt le long d\'un couloir), tourne-le si besoin avec ↻ puis valide.</p>',
    init(players, o) {
      const np = players.length, side = SEATS[np];
      return { players, side, pos: side.map(sd => START[sd].slice()), walls: {}, left: players.map(() => WALLS[np]), turn: 0, last: null, lvl: o.lvl || '2', over: false };
    },
    waiting: s => [s.turn],
    noTurnToast: s => s.players.filter(p => !p.bot).length <= 1,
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
    render(root, s, v) { renderQD(root, s, v); },
  });
  if (typeof window !== 'undefined') window.__QUORIDOR = { dist, pawnMoves, wallOk };
})();
