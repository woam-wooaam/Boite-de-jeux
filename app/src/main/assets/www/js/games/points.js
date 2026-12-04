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
      const G = 60, pad = 18, W = s.W, H = s.H;
      const svg = U.svg('svg', { viewBox: `0 0 ${W * G + pad * 2} ${H * G + pad * 2}`, class: 'pt-svg' + (my ? ' my' : '') });
      const col = p => s.players[p].color;
      // carrés
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const o = s.boxes[y * W + x];
        if (o == null) continue;
        svg.append(U.svg('rect', { x: pad + x * G + 3, y: pad + y * G + 3, width: G - 6, height: G - 6, rx: 8, fill: col(o), opacity: 0.35 }));
        const t = U.svg('text', { x: pad + x * G + G / 2, y: pad + y * G + G / 2 + 2, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': 28 });
        t.textContent = s.players[o].avatar; svg.append(t);
      }
      const line = (k, i, x1, y1, x2, y2) => {
        const o = s[k][i], last = s.last && s.last.k === k && s.last.i === i;
        const g = U.svg('g', { class: 'pt-line' + (o == null ? ' free' : '') + (last ? ' last' : '') });
        g.append(U.svg('line', { x1, y1, x2, y2, class: 'vis', stroke: o == null ? 'rgba(255,255,255,.13)' : col(o), 'stroke-width': o == null ? 6 : 9, 'stroke-linecap': 'round', 'stroke-dasharray': o == null ? '2 10' : null }));
        if (o == null && my) {
          g.append(U.svg('line', { x1, y1, x2, y2, stroke: 'transparent', 'stroke-width': 34, 'pointer-events': 'stroke', onclick: () => v.send(s.turn, { k, i }) }));
        }
        svg.append(g);
      };
      for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) line('h', y * W + x, pad + x * G, pad + y * G, pad + (x + 1) * G, pad + y * G);
      for (let y = 0; y < H; y++) for (let x = 0; x <= W; x++) line('v', y * (W + 1) + x, pad + x * G, pad + y * G, pad + x * G, pad + (y + 1) * G);
      for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) svg.append(U.svg('circle', { cx: pad + x * G, cy: pad + y * G, r: 7, fill: '#fff' }));
      root.append(U.h('div.pt-wrap', null, svg));
    },
  });
})();
