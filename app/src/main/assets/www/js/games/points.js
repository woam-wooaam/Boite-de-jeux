/* Points et carrés (Dots and Boxes) — 2 à 4 joueurs */
'use strict';
(function () {
  function sides(s, x, y) {
    const W = s.W;
    return (s.h[y * W + x] != null) + (s.h[(y + 1) * W + x] != null) + (s.v[y * (W + 1) + x] != null) + (s.v[y * (W + 1) + x + 1] != null);
  }
  function boxesOf(s, k, i) {
    const W = s.W, out = [];
    if (k === 'h') { const x = i % W, y = (i / W) | 0; if (y > 0) out.push([x, y - 1]); if (y < s.H) out.push([x, y]); }
    else { const x = i % (W + 1), y = (i / (W + 1)) | 0; if (x > 0) out.push([x - 1, y]); if (x < W) out.push([x, y]); }
    return out;
  }
  function freeLines(s) {
    const r = [];
    s.h.forEach((v, i) => { if (v == null) r.push({ k: 'h', i }); });
    s.v.forEach((v, i) => { if (v == null) r.push({ k: 'v', i }); });
    return r;
  }
  function place(s, p, k, i) {
    s[k][i] = p; let got = 0;
    for (const [x, y] of boxesOf(s, k, i)) if (sides(s, x, y) === 4 && s.boxes[y * s.W + x] == null) { s.boxes[y * s.W + x] = p; got++; }
    return got;
  }
  // nombre de carrés que l'adversaire peut enchaîner après ce coup
  function giveaway(s, m) {
    const c = { W: s.W, H: s.H, h: s.h.slice(), v: s.v.slice(), boxes: s.boxes.slice() };
    place(c, 9, m.k, m.i);
    let total = 0, again = true;
    while (again) {
      again = false;
      for (const f of freeLines(c)) {
        if (boxesOf(c, f.k, f.i).some(([x, y]) => sides(c, x, y) === 3)) { total += place(c, 9, f.k, f.i); again = true; break; }
      }
    }
    return total;
  }

  registerGame({
    id: 'points', name: 'Points et carrés', emoji: '🔲', color: '#9b5de5',
    tag: 'Ferme les carrés', seats: { min: 2, max: 4 },
    options: [
      { key: 'size', label: 'Plateau', choices: [['3', 'Petit'], ['5', 'Moyen'], ['7', 'Grand']], def: '5' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' },
    ],
    rules: '<p>Chacun son tour, trace un trait entre deux points voisins.</p><p>Si ton trait <b>ferme un carré</b>, il est à toi et tu <b>rejoues</b> !</p><p>Quand tous les carrés sont fermés, celui qui en a le plus gagne.</p><p>Astuce : évite de tracer le 3ᵉ côté d\'un carré…</p>',
    init(players, o) {
      const n = +o.size || 5;
      const W = n, H = n;
      return { players, W, H, h: Array((H + 1) * W).fill(null), v: Array(H * (W + 1)).fill(null), boxes: Array(W * H).fill(null), scores: players.map(() => 0), turn: 0, last: null, lvl: o.lvl || '2', over: false };
    },
    waiting: s => [s.turn],
    botDelay: 550,
    score: (s, p) => s.scores[p],
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || (a.k !== 'h' && a.k !== 'v') || s[a.k][a.i] !== null || a.i == null || a.i < 0 || a.i >= s[a.k].length) return false;
      const got = place(s, p, a.k, a.i);
      s.last = { k: a.k, i: a.i };
      s.scores[p] += got;
      fx(s, got ? 'good' : 'move');
      if (s.boxes.every(b => b != null)) {
        s.over = true;
        const best = Math.max(...s.scores);
        const w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
        if (w.length > 1) s.draw = true; else s.winners = w;
      } else if (!got) s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    bot(s) {
      const moves = freeLines(s);
      const take = moves.filter(m => boxesOf(s, m.k, m.i).some(([x, y]) => sides(s, x, y) === 3));
      if (take.length) return U.choice(take);
      const safe = moves.filter(m => boxesOf(s, m.k, m.i).every(([x, y]) => sides(s, x, y) < 2));
      if (safe.length) return U.choice(safe);
      if (s.lvl === '1') return U.choice(moves);
      let best = null, bs = 1e9;
      U.shuffle(moves).forEach(m => { const g = giveaway(s, m); if (g < bs) { bs = g; best = m; } });
      return best;
    },
    status(s, v) { return turnStatus(s, v); },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      const G = 60, pad = 34, W = s.W, H = s.H, VW = W * G + pad * 2, VH = H * G + pad * 2;
      const svg = U.svg('svg', { viewBox: `0 0 ${VW} ${VH}`, class: 'pt-svg' + (my ? ' my' : '') });
      const ink = p => mixHex(s.players[p].color, '#1b1f4a', 0.28);
      // la page : petits carreaux bleus, marge rouge, trous de classeur
      const defs = U.svg('defs');
      const grid = U.svg('pattern', { id: 'pt-sq', width: 15, height: 15, patternUnits: 'userSpaceOnUse', x: pad, y: pad });
      grid.append(U.svg('path', { d: 'M15 0H0V15', fill: 'none', stroke: '#8fb8e3', 'stroke-width': 0.9, opacity: 0.75 }));
      defs.append(grid);
      s.players.forEach((_, p) => {
        const h = U.svg('pattern', { id: 'pt-h' + p, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + [45, -45, 30, -30][p % 4] + ')' });
        h.append(U.svg('line', { x1: 0, y1: 3.5, x2: 7, y2: 3.5, stroke: s.players[p].color, 'stroke-width': 2.6, opacity: 0.55 }));
        defs.append(h);
      });
      svg.append(defs);
      svg.append(U.svg('rect', { x: 0, y: 0, width: VW, height: VH, fill: '#fdfcf6' }));
      svg.append(U.svg('rect', { x: 0, y: 0, width: VW, height: VH, fill: 'url(#pt-sq)' }));
      svg.append(U.svg('line', { x1: 15, y1: 0, x2: 15, y2: VH, stroke: '#e0413a', 'stroke-width': 1.6, opacity: 0.7 }));
      for (let k = 0; k < 3; k++) svg.append(U.svg('circle', { cx: 7, cy: VH * (0.2 + k * 0.3), r: 4.2, fill: '#2a2550', opacity: 0.18 }));
      // carrés gagnés : hachures au crayon de couleur et initiale écrite à la main
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = s.boxes[y * W + x];
        if (o == null) continue;
        const x0 = pad + x * G, y0 = pad + y * G, w = wob(y * W + x, 1);
        svg.append(U.svg('rect', { x: x0 + 6, y: y0 + 6, width: G - 12, height: G - 12, fill: 'url(#pt-h' + o + ')', transform: `rotate(${(w * 2).toFixed(1)} ${x0 + G / 2} ${y0 + G / 2})` }));
        const t = U.svg('text', { x: x0 + G / 2, y: y0 + G / 2 + 3, 'text-anchor': 'middle', 'dominant-baseline': 'middle', class: 'pt-init', fill: ink(o), transform: `rotate(${(w * 9).toFixed(1)} ${x0 + G / 2} ${y0 + G / 2})` });
        t.textContent = (s.players[o].name || '?').trim().charAt(0).toUpperCase(); svg.append(t);
      }
      // traits au feutre (un peu tremblés), cases libres en pointillés de crayon
      const line = (k, i, x1, y1, x2, y2) => {
        const o = s[k][i], last = s.last && s.last.k === k && s.last.i === i;
        const g = U.svg('g', { class: 'pt-line' + (o == null ? ' free' : '') + (last ? ' last' : '') });
        if (o == null) g.append(U.svg('line', { x1, y1, x2, y2, class: 'vis', stroke: '#23307a', 'stroke-opacity': my ? 0.16 : 0.08, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': '1 7' }));
        else {
          const seed = (k === 'h' ? 0 : 999) + i, nx = (y2 - y1) / G, ny = (x1 - x2) / G, b = wob(seed, 2) * 2.2;
          const mx = (x1 + x2) / 2 + nx * b, my2 = (y1 + y2) / 2 + ny * b;
          g.append(U.svg('path', { d: `M${x1 + wob(seed, 3)} ${y1 + wob(seed, 4)} Q${mx.toFixed(1)} ${my2.toFixed(1)} ${x2 + wob(seed, 5)} ${y2 + wob(seed, 6)}`, class: 'vis' + (last ? ' draw' : ''), pathLength: 1, fill: 'none', stroke: ink(o), 'stroke-width': 6, 'stroke-linecap': 'round', opacity: 0.92 }));
        }
        if (o == null && my) g.append(U.svg('line', { x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 34, 'pointer-events': 'stroke', onclick: () => v.send(s.turn, { k, i }) }));
        svg.append(g);
      };
      for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) line('h', y * W + x, pad + x * G, pad + y * G, pad + (x + 1) * G, pad + y * G);
      for (let y = 0; y < H; y++) for (let x = 0; x <= W; x++) line('v', y * (W + 1) + x, pad + x * G, pad + y * G, pad + x * G, pad + (y + 1) * G);
      // points à l'encre, pas tout à fait ronds
      for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) {
        const k = y * (W + 1) + x;
        svg.append(U.svg('ellipse', { cx: pad + x * G + wob(k, 7) * 0.8, cy: pad + y * G + wob(k, 8) * 0.8, rx: 5.2 + wob(k, 9) * 0.6, ry: 4.6 + wob(k, 10) * 0.6, fill: '#23307a', transform: `rotate(${(wob(k, 11) * 40).toFixed(0)} ${pad + x * G} ${pad + y * G})` }));
      }
      root.append(U.h('div.pt-wrap', null, U.h('div.pt-page', null, svg)));
    },
  });

  const wob = (seed, k) => { const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  function mixHex(a, b, t) {
    const c = h => [1, 3, 5].map(k => parseInt(h.substr(k, 2), 16)), A = c(a), B = c(b);
    return 'rgb(' + A.map((v, k) => Math.round(v * (1 - t) + B[k] * t)).join(',') + ')';
  }
})();
