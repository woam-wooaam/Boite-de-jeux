/* Bombes — 2 à 4 joueurs, façon Bomberman, en temps réel.
   Classique : chacun pour soi, le dernier debout gagne la manche. Équipes : 2 contre 2.
   Patate chaude : une seule bombe passe de joueur en joueur au contact ; qui l'a quand elle explose perd un cœur. */
'use strict';
(function () {
  const W = 13, H = 11, R = 0.36;          // grille et demi-largeur d'un joueur (en cases)
  const FUSE = 2600, FLAME = 520, SHRINK_AT = 50000, SHRINK_EVERY = 260, PAUSE = 3200;
  const ITEMS = { B: '💣', F: '🔥', S: '👟', P: '🛡️' };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const CORNERS = [[0, 0], [W - 1, H - 1], [W - 1, 0], [0, H - 1]];
  const idx = (x, y) => y * W + x;
  const inGrid = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const cellOf = p => [Math.floor(p.x), Math.floor(p.y)];
  const setAt = (str, i, c) => str.slice(0, i) + c + str.slice(i + 1);

  /* ---------- terrain ---------- */
  function makeMap(s) {
    let g = '', hid = '';
    const free = new Set();
    CORNERS.forEach(([cx, cy]) => {
      const sx = cx ? -1 : 1, sy = cy ? -1 : 1;
      [[0, 0], [sx, 0], [0, sy], [2 * sx, 0], [0, 2 * sy]].forEach(([dx, dy]) => free.add(idx(cx + dx, cy + dy)));
    });
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = idx(x, y);
      if (x % 2 === 1 && y % 2 === 1) { g += '#'; hid += '.'; continue; }
      if (s.mode !== 'patate' && !free.has(i) && Math.random() < s.boxRate) {
        g += 'b';
        const r = Math.random();
        hid += r > 0.36 ? '.' : r < 0.14 ? 'B' : r < 0.26 ? 'F' : r < 0.32 ? 'S' : 'P';
      } else { g += '.'; hid += '.'; }
    }
    s.g = g; s.hid = hid;
  }
  function newRound(s, now) {
    makeMap(s);
    s.bombs = []; s.fl = []; s.fresh = []; s.round++; s.roundStart = now + 3000; s.shrunk = 0; s.nextShrink = 0; s.roundEnd = 0; s.endAt = 0;
    s.pl = s.players.map((_, p) => {
      const [cx, cy] = CORNERS[p];
      const keepHearts = s.pl && s.pl[p] ? s.pl[p].hearts : s.lives;
      return { x: cx + 0.5, y: cy + 0.5, alive: s.mode !== 'patate' || keepHearts > 0, mv: [0, 0], boxes: 0, kills: 0, bombs: 1, fire: 2, speed: 3.4, shield: 0, inv: 0, pass: [], hearts: keepHearts, sprintTo: 0, sprintCd: 0 };
    });
    if (s.mode === 'patate') {
      const alive = s.pl.map((q, i) => q.alive ? i : -1).filter(i => i >= 0);
      s.hot = U.choice(alive); s.hotT = s.roundStart + 9000 + U.rnd(7000); s.passAt = 0;
    }
  }
  const solidCell = (s, x, y, q) => {
    if (!inGrid(x, y)) return true;
    const c = s.g[idx(x, y)];
    if (c === '#' || c === 'b' || c === 'X') return true;
    if (q && s.bombs.some(b => b.x === x && b.y === y) && !q.pass.includes(idx(x, y))) return true;
    return false;
  };
  function hits(s, q, x, y) {
    for (let cy = Math.floor(y - R); cy <= Math.floor(y + R); cy++)
      for (let cx = Math.floor(x - R); cx <= Math.floor(x + R); cx++) if (solidCell(s, cx, cy, q)) return true;
    return false;
  }
  // déplacement le long d'un axe, avec l'aide aux virages (on glisse vers le couloir si la case devant est libre)
  function moveAxis(s, q, ax, d) {
    if (!d) return false;
    const nx = q.x + (ax === 0 ? d : 0), ny = q.y + (ax === 1 ? d : 0);
    if (!hits(s, q, nx, ny)) { q.x = nx; q.y = ny; return true; }
    const [cx, cy] = cellOf(q), sg = Math.sign(d);
    const fx = ax === 0 ? cx + sg : cx, fy = ax === 1 ? cy + sg : cy;
    if (solidCell(s, fx, fy, q)) {
      // on colle au mur sans le traverser
      if (ax === 0) q.x = sg > 0 ? Math.min(q.x + d, cx + 1 - R - 0.001) : Math.max(q.x + d, cx + R + 0.001);
      else q.y = sg > 0 ? Math.min(q.y + d, cy + 1 - R - 0.001) : Math.max(q.y + d, cy + R + 0.001);
      return false;
    }
    const off = ax === 0 ? cy + 0.5 - q.y : cx + 0.5 - q.x, st = Math.min(Math.abs(off), Math.abs(d));
    if (ax === 0) q.y += Math.sign(off) * st; else q.x += Math.sign(off) * st;
    return st > 0;
  }
  function movePlayer(s, q, dt) {
    let [vx, vy] = q.mv; const n = Math.hypot(vx, vy);
    if (n < 0.2) return;
    if (n > 1) { vx /= n; vy /= n; }
    const sp = q.speed * (q.sprintTo > s.t ? 1.7 : 1) * Math.min(1, n * 1.3) * dt;
    const axes = Math.abs(vx) >= Math.abs(vy) ? [[0, vx], [1, vy]] : [[1, vy], [0, vx]];
    let left = sp;
    while (left > 1e-4) {
      const st = Math.min(0.12, left); left -= st;
      const m0 = axes[0][1] / (Math.abs(axes[0][1]) || 1);
      if (Math.abs(axes[0][1]) > 0.25 && moveAxis(s, q, axes[0][0], m0 * st)) continue;
      if (Math.abs(axes[1][1]) > 0.25) moveAxis(s, q, axes[1][0], Math.sign(axes[1][1]) * st);
    }
    // on peut sortir d'une bombe qu'on vient de poser, pas y revenir
    q.pass = q.pass.filter(i => { const bx = i % W, by = (i / W) | 0; return Math.abs(q.x - bx - 0.5) < 0.5 + R && Math.abs(q.y - by - 0.5) < 0.5 + R; });
  }

  /* ---------- bombes et flammes ---------- */
  const team = (s, p) => s.teams ? p % 2 : p;
  function blastCells(s, b, g) {
    const out = [idx(b.x, b.y)];
    DIRS.forEach(([dx, dy]) => {
      for (let k = 1; k <= b.fire; k++) {
        const x = b.x + dx * k, y = b.y + dy * k;
        if (!inGrid(x, y)) break;
        const c = (g || s.g)[idx(x, y)];
        if (c === '#' || c === 'X') break;
        out.push(idx(x, y));
        if (c === 'b') break;
        if (s.bombs.some(o => o !== b && o.x === x && o.y === y)) break;
      }
    });
    return out;
  }
  function explode(s, b, now) {
    s.bombs = s.bombs.filter(o => o !== b);
    const cells = blastCells(s, b);
    fx(s, 'boom');
    cells.forEach(i => {
      const c = s.g[i];
      if (c === 'b') { s.g = setAt(s.g, i, s.hid[i]); s.fresh = (s.fresh || []).concat(i); if (s.pl[b.owner]) s.pl[b.owner].boxes++; }
      else if (ITEMS[c] && !(s.fresh || []).includes(i)) s.g = setAt(s.g, i, '.');
      s.fl.push([i, now + FLAME, b.owner]);
      const o = s.bombs.find(o => idx(o.x, o.y) === i);
      if (o) o.t = Math.min(o.t, now + 60);   // réaction en chaîne
    });
  }
  function burn(s, now) {
    s.fl = s.fl.filter(f => f[1] > now);
    if (!s.fl.length) { s.fresh = []; return; }
    s.pl.forEach((q, p) => {
      if (!q.alive || q.inv > now) return;
      const i = idx(...cellOf(q));
      const f = s.fl.find(f => f[0] === i && (f[2] == null || f[2] === p || team(s, f[2]) !== team(s, p)));
      if (!f) return;
      if (q.shield) { q.shield = 0; q.inv = now + 1500; fx(s, 'bad'); return; }
      q.alive = false; q.deadAt = now; fx(s, 'lose');
      if (f[2] != null && f[2] !== p && s.pl[f[2]]) s.pl[f[2]].kills++;
    });
  }

  /* ---------- robots ---------- */
  // carte des dangers : pour chaque case, l'instant où une flamme la touchera (Infinity = jamais)
  function dangerMap(s, extra) {
    const D = new Array(W * H).fill(Infinity), bombs = s.bombs.concat(extra ? [extra] : []);
    const t = bombs.map(b => b.t);
    // chaînes : une bombe dans le souffle d'une autre explose en même temps
    for (let pass = 0; pass < 3; pass++) bombs.forEach((b, k) => blastCells(s, b).forEach(i => bombs.forEach((o, j) => { if (j !== k && idx(o.x, o.y) === i && t[k] < t[j]) t[j] = t[k]; })));
    bombs.forEach((b, k) => blastCells(s, b).forEach(i => { D[i] = Math.min(D[i], t[k]); }));
    s.fl.forEach(f => { D[f[0]] = Math.min(D[f[0]], s.t - 1); });
    // l'arène qui rétrécit : les prochaines cases à se remplir
    const t0 = s.roundStart + SHRINK_AT;
    if (s.t > t0 - 4000) {
      let t = Math.max(t0, s.nextShrink || 0, s.t);
      for (let k = s.shrunk, n = 0; k < SPIRAL.length && n < 16; k++) { const i = SPIRAL[k]; if (s.g[i] === '#' || s.g[i] === 'X') continue; D[i] = Math.min(D[i], t); t += SHRINK_EVERY; n++; }
    }
    return D;
  }
  function bfs(s, q, from, D, now, speed) {
    const dist = new Array(W * H).fill(-1), prev = new Array(W * H).fill(-1), order = [];
    const st = idx(...from); dist[st] = 0; order.push(st);
    for (let h = 0; h < order.length; h++) {
      const i = order[h], x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue;
        const j = idx(nx, ny);
        if (dist[j] >= 0 || solidCell(s, nx, ny, q)) continue;
        const arrive = now + (dist[i] + 1) / speed * 1000;
        // on ne traverse pas une case en feu au moment où on y passe
        if (D && D[j] <= arrive + 250 && D[j] + FLAME >= arrive - 150) continue;
        dist[j] = dist[i] + 1; prev[j] = i; order.push(j);
      }
    }
    return { dist, prev, order };
  }
  function firstStep(prev, from, to) {
    let j = to; while (prev[j] >= 0 && prev[j] !== from) j = prev[j];
    return j;
  }
  const BOT = { '1': { think: 330, safe: 0.8, aim: 0.5 }, '2': { think: 200, safe: 1, aim: 0.8 }, '3': { think: 120, safe: 1, aim: 1 } };
  function botClassic(s, p, now) {
    const q = s.pl[p], L = BOT[s.lvl] || BOT['2'], me = cellOf(q), mi = idx(...me);
    const D = dangerMap(s);
    const go = j => { q.goal = j; };
    const safeNow = j => D[j] === Infinity;
    // 1. en danger : vers la case sûre la plus proche
    if (!safeNow(mi)) {
      const B = bfs(s, q, me, D, now, q.speed * 0.85);
      const tgt = B.order.find(j => safeNow(j));
      if (tgt != null && tgt !== mi) go(firstStep(B.prev, mi, tgt)); else go(mi);
      return;
    }
    // 2. poser une bombe si elle touche une caisse ou un adversaire, et qu'on peut s'abriter
    const mine = s.bombs.filter(b => b.owner === p).length;
    const center = Math.abs(q.x - me[0] - 0.5) < 0.3 && Math.abs(q.y - me[1] - 0.5) < 0.3;
    if (mine < q.bombs && center && !s.bombs.some(b => b.x === me[0] && b.y === me[1])) {
      const fake = { x: me[0], y: me[1], fire: q.fire, t: now + FUSE, owner: p };
      const cells = blastCells(s, fake);
      const boxes = cells.filter(i => s.g[i] === 'b').length;
      const foes = s.pl.filter((o, k) => k !== p && o.alive && team(s, k) !== team(s, p) && cells.includes(idx(...cellOf(o)))).length;
      const near = s.pl.some((o, k) => k !== p && o.alive && team(s, k) !== team(s, p) && Math.abs(o.x - q.x) + Math.abs(o.y - q.y) <= 2.2);
      const D2 = dangerMap(s, fake);
      // piège : un adversaire proche n'aurait plus aucune case sûre où se réfugier
      s.bombs.push(fake);
      const trap = L.aim >= 0.8 && s.pl.some((o, k) => {
        if (k === p || !o.alive || team(s, k) === team(s, p) || Math.abs(o.x - q.x) + Math.abs(o.y - q.y) > 5) return false;
        const oc = cellOf(o), OB = bfs(s, o, oc, D2, now, o.speed * 0.95);
        return !OB.order.some(j => D2[j] === Infinity);
      });
      s.bombs.pop();
      if ((boxes || trap || (foes && Math.random() < L.aim) || (near && Math.random() < L.aim * 0.35)) && cells.every(i => !ITEMS[s.g[i]])) {
        const q2 = Object.assign({}, q, { pass: q.pass.concat([mi]) });
        s.bombs.push(fake);
        const B = bfs(s, q2, me, D2, now, q.speed * 0.8);
        s.bombs.pop();
        const ok = B.order.some(j => D2[j] === Infinity);
        if (ok || Math.random() > L.safe) { placeBomb(s, p, now); return; }
      }
    }
    // 3. sinon : aller chercher un bonus, une caisse à casser ou un adversaire, en évitant les zones dangereuses
    const B = bfs(s, q, me, D, now, q.speed);
    let best = -1, bestSc = -1e9;
    B.order.forEach(j => {
      if (!safeNow(j)) return;
      const d = B.dist[j], x = j % W, y = (j / W) | 0;
      let sc = -d;
      if (ITEMS[s.g[j]]) sc += 14;
      const nb = DIRS.filter(([dx, dy]) => inGrid(x + dx, y + dy) && s.g[idx(x + dx, y + dy)] === 'b').length;
      sc += nb * 3;
      s.pl.forEach((o, k) => {
        if (k === p || !o.alive || team(s, k) === team(s, p)) return;
        const [ox, oy] = cellOf(o), md = Math.abs(ox - x) + Math.abs(oy - y);
        if ((ox === x && Math.abs(oy - y) <= q.fire) || (oy === y && Math.abs(ox - x) <= q.fire)) sc += 4 * L.aim;
        sc += Math.max(0, 7 - md) * 0.9 * L.aim;   // aller au contact
      });
      if (j === mi) sc -= 1;
      if (now - s.roundStart > SHRINK_AT - 10000) sc += Math.min(x, y, W - 1 - x, H - 1 - y) * 2.5;   // se rapprocher du centre avant que l'arène rétrécisse
      if (sc > bestSc) { bestSc = sc; best = j; }
    });
    if (best < 0 || best === mi) {
      // rien d'atteignable : se rapprocher du plus proche adversaire
      go(mi);
      return;
    }
    go(firstStep(B.prev, mi, best));
  }
  function botPatate(s, p, now) {
    const q = s.pl[p], me = cellOf(q), mi = idx(...me);
    const go = j => { q.goal = j; };
    const B = bfs(s, q, me, null, now, q.speed);
    if (s.hot === p) {
      // attraper le plus proche
      let tgt = -1, bd = 1e9;
      s.pl.forEach((o, k) => { if (k !== p && o.alive) { const j = idx(...cellOf(o)); if (B.dist[j] >= 0 && B.dist[j] < bd) { bd = B.dist[j]; tgt = j; } } });
      if (tgt < 0) { q.goal = null; q.mv = [0, 0]; return; }
      if (tgt === mi) { const o = s.pl.find((o, k) => k !== p && o.alive && idx(...cellOf(o)) === tgt); q.goal = null; q.mv = [o.x - q.x, o.y - q.y].map(v => U.clamp(v * 4, -1, 1)); }
      else go(firstStep(B.prev, mi, tgt));
      if (bd <= 2 && (s.lvl !== '1')) sprint(s, p, now);
      return;
    }
    // fuir le porteur : la case accessible la plus éloignée de lui (sans trop s'éloigner de soi)
    const h = s.pl[s.hot]; if (!h || !h.alive) { q.goal = null; q.mv = [0, 0]; return; }
    const HB = bfs(s, null, cellOf(h), null, now, 1);
    let best = mi, bs = -1e9;
    B.order.forEach(j => { if (B.dist[j] > 6) return; const sc = (HB.dist[j] < 0 ? 30 : HB.dist[j]) * 2 - B.dist[j] * 0.6 + Math.random() * (s.lvl === '1' ? 3 : 0.5); if (sc > bs) { bs = sc; best = j; } });
    if (best === mi) go(mi); else go(firstStep(B.prev, mi, best));
    if (HB.dist[mi] >= 0 && HB.dist[mi] <= 2 && s.lvl === '3') sprint(s, p, now);
  }

  /* ---------- actions ---------- */
  function placeBomb(s, p, now) {
    const q = s.pl[p]; if (!q.alive) return false;
    const [x, y] = cellOf(q);
    if (s.bombs.filter(b => b.owner === p).length >= q.bombs || s.bombs.some(b => b.x === x && b.y === y) || s.g[idx(x, y)] !== '.') return false;
    s.bombs.push({ x, y, fire: q.fire, t: now + FUSE, owner: p, at: now });
    // tous ceux qui sont dessus peuvent en sortir
    s.pl.forEach(o => { if (o.alive && Math.abs(o.x - x - 0.5) < 0.5 + R && Math.abs(o.y - y - 0.5) < 0.5 + R) o.pass.push(idx(x, y)); });
    fx(s, 'tap');
    return true;
  }
  function sprint(s, p, now) {
    const q = s.pl[p]; if (!q.alive || now < q.sprintCd) return false;
    q.sprintTo = now + 800; q.sprintCd = now + 4000; fx(s, 'pew');
    return true;
  }
  function shrink(s, now) {
    // spirale depuis le bord vers le centre
    const order = SPIRAL;
    while (s.shrunk < order.length) {
      const i = order[s.shrunk++];
      if (s.g[i] === '#') continue;
      s.g = setAt(s.g, i, 'X');
      s.bombs = s.bombs.filter(b => idx(b.x, b.y) !== i);
      s.pl.forEach(q => { if (q.alive && idx(...cellOf(q)) === i) { q.alive = false; q.deadAt = now; fx(s, 'lose'); } });
      fx(s, 'flip');
      return;
    }
  }
  const SPIRAL = spiral();
  function spiral() {
    const out = []; let x0 = 0, y0 = 0, x1 = W - 1, y1 = H - 1;
    while (x0 <= x1 && y0 <= y1) {
      for (let x = x0; x <= x1; x++) out.push(idx(x, y0));
      for (let y = y0 + 1; y <= y1; y++) out.push(idx(x1, y));
      for (let x = x1 - 1; x >= x0 && y1 > y0; x--) out.push(idx(x, y1));
      for (let y = y1 - 1; y > y0 && x1 > x0; y--) out.push(idx(x0, y));
      x0++; y0++; x1--; y1--;
    }
    return out;
  }

  registerGame({
    id: 'bombes', name: 'Bombes', emoji: '💣', color: '#ef476f',
    tag: 'Pose tes bombes, casse tout, reste debout', seats: { min: 2, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['classique', 'Chacun pour soi'], ['equipes', 'Équipes 2 contre 2'], ['patate', 'Patate chaude']], def: 'classique' },
      { key: 'target', label: 'Manches gagnantes', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3', when: ['mode', 'classique'] },
      { key: 'target2', label: 'Manches gagnantes', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3', when: ['mode', 'equipes'] },
      { key: 'lives', label: 'Cœurs', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3', when: ['mode', 'patate'] },
      { key: 'boxes', label: 'Caisses', choices: [['0.55', 'Peu'], ['0.75', 'Normal'], ['0.9', 'Plein']], def: '0.75' },
      { key: 'deco', label: 'Décor', choices: [['jardin', 'Jardin'], ['fete', 'Fête foraine']], def: 'jardin' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Maladroits'], ['2', 'Malins'], ['3', 'Démineurs']], def: '2' },
    ],
    rules: '<p>Déplace-toi avec le <b>joystick</b> et pose une bombe avec le bouton <b>💣</b> (au clavier : flèches et espace). Elle explose au bout de 2 secondes et demie, en croix.</p>' +
      '<p>Les flammes cassent les caisses 📦 et éliminent les joueurs touchés… toi compris ! Sous certaines caisses : 💣 une bombe de plus, 🔥 des flammes plus longues, 👟 plus de vitesse, 🛡️ un bouclier qui protège une fois.</p>' +
      '<p><b>Chacun pour soi</b> : le dernier debout gagne la manche. Après 50 secondes, l\'arène rétrécit !<br>' +
      '<b>Équipes</b> (4 joueurs) : les deux joueurs du haut contre les deux du bas ; les flammes d\'un coéquipier ne te blessent pas.<br>' +
      '<b>Patate chaude</b> : pas de caisses. Une seule bombe circule : touche un autre joueur pour la lui passer. Celui qui l\'a quand elle explose perd un cœur. Le bouton devient un <b>sprint</b> 💨.</p>',
    init(players, o, now) {
      now = now || Date.now();
      let mode = o.mode === 'patate' ? 'patate' : o.mode === 'equipes' && players.length === 4 ? 'equipes' : 'classique';
      const s = {
        players, mode, teams: mode === 'equipes', target: +(mode === 'equipes' ? o.target2 : o.target) || 3, lives: +o.lives || 3,
        boxRate: +o.boxes || 0.75, deco: o.deco === 'fete' ? 'fete' : 'jardin', lvl: o.lvl || '2',
        wins: players.map(() => 0), round: 0, over: false, t: now, lastT: now,
      };
      if (o.mode === 'equipes' && players.length !== 4) s.note = 'Équipes : il faut 4 joueurs, on joue chacun pour soi.';
      newRound(s, now);
      return s;
    },
    side: (s, p) => team(s, p),
    score: (s, p) => s.mode === 'patate' ? (s.pl[p].hearts > 0 ? '❤'.repeat(s.pl[p].hearts) : '💀') : s.wins[p],
    active: s => s.pl.map((q, i) => q.alive ? i : -1).filter(i => i >= 0),
    noTurnCue: () => true,
    act(s, p, a, now) {
      const q = s.pl && s.pl[p];
      if (!q || !a || s.over) return false;
      if (a.mv) { q.mv = [U.clamp(+a.mv[0] || 0, -1, 1), U.clamp(+a.mv[1] || 0, -1, 1)]; return false; }
      if (a.bomb && now >= s.roundStart && !s.roundEnd) return s.mode === 'patate' ? sprint(s, p, now) : placeBomb(s, p, now);
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      const dt = Math.min(0.1, (now - s.lastT) / 1000); s.lastT = now; s.t = now;
      if (now < s.roundStart) { const cd = Math.ceil((s.roundStart - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); } return true; }
      if (s.cd) { s.cd = 0; fx(s, 'go'); }
      // fin de manche : petite pause puis manche suivante
      if (s.roundEnd) {
        if (now >= s.roundEnd) {
          const best = Math.max(...s.wins);
          if (s.mode !== 'patate' && best >= s.target) {
            const w = s.wins.map((v, i) => v === best ? i : -1).filter(i => i >= 0);
            s.over = true; s.winners = w; fx(s, 'win');
            s.msg = s.teams ? 'L\'équipe ' + w.map(i => s.players[i].avatar).join(' ') + ' gagne ' + best + ' manche' + (best > 1 ? 's' : '') + ' !' : s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : ' + s.wins[i] + ' manche' + (s.wins[i] > 1 ? 's' : '')).join('<br>');
          } else if (s.mode === 'patate' && s.pl.filter(q => q.hearts > 0).length <= 1) {
            const w = s.pl.map((q, i) => q.hearts > 0 ? i : -1).filter(i => i >= 0);
            s.over = true; s.winners = w; fx(s, 'win');
            s.msg = w.length ? '🥔 ' + U.esc(s.players[w[0]].avatar + ' ' + s.players[w[0]].name) + ' n\'a jamais été brûlé !' : 'Personne ne survit !';
          } else newRound(s, now);
        }
        return true;
      }
      // déplacements
      s.pl.forEach((q, p) => {
        if (!q.alive) return;
        if (s.players[p].bot) {
          if (now >= (q.botAt || 0)) { q.botAt = now + (BOT[s.lvl] || BOT['2']).think; (s.mode === 'patate' ? botPatate : botClassic)(s, p, now); }
          if (q.goal != null) {
            const tx = q.goal % W + 0.5, ty = ((q.goal / W) | 0) + 0.5, d = Math.hypot(tx - q.x, ty - q.y);
            q.mv = d < 0.06 ? [0, 0] : [tx - q.x, ty - q.y].map(v => U.clamp(v * 4, -1, 1));
          }
        } else q.goal = null;
        movePlayer(s, q, dt);
        q.x = Math.round(q.x * 1000) / 1000; q.y = Math.round(q.y * 1000) / 1000;
        // bonus ramassés
        const i = idx(...cellOf(q)), c = s.g[i];
        if (ITEMS[c] && !s.fl.some(f => f[0] === i)) {
          s.g = setAt(s.g, i, '.'); fx(s, 'up');
          if (c === 'B') q.bombs = Math.min(8, q.bombs + 1);
          else if (c === 'F') q.fire = Math.min(10, q.fire + 1);
          else if (c === 'S') q.speed = Math.min(6.2, q.speed + 0.55);
          else if (c === 'P') q.shield = 1;
        }
      });
      if (s.mode === 'patate') {
        const h = s.pl[s.hot];
        if (h && h.alive && now >= s.passAt) {
          const o = s.pl.findIndex((o, k) => k !== s.hot && o.alive && Math.hypot(o.x - h.x, o.y - h.y) < 0.8);
          if (o >= 0) { s.hot = o; s.passAt = now + 700; fx(s, 'tap'); }
        }
        if (now >= s.hotT && h) {
          const [cx, cy] = cellOf(h);
          [[0, 0], ...DIRS].forEach(([dx, dy]) => { if (inGrid(cx + dx, cy + dy) && s.g[idx(cx + dx, cy + dy)] !== '#') s.fl.push([idx(cx + dx, cy + dy), now + 700, null]); });
          fx(s, 'boom');
          h.hearts--; s.banner = { t: '💥 ' + s.players[s.hot].avatar + ' ' + s.players[s.hot].name + (h.hearts > 0 ? ' perd un cœur !' : ' est éliminé !'), until: now + PAUSE };
          if (h.hearts <= 0) h.alive = false;
          s.roundEnd = now + PAUSE;
        }
        s.fl = s.fl.filter(f => f[1] > now);
        return true;
      }
      // bombes
      s.bombs.slice().sort((a, b) => a.t - b.t).forEach(b => { if (s.bombs.includes(b) && now >= b.t) explode(s, b, now); });
      burn(s, now);
      // arène qui rétrécit
      if (now - s.roundStart > SHRINK_AT && now >= s.nextShrink && !s.endAt) { s.nextShrink = now + SHRINK_EVERY; shrink(s, now); }
      // fin de manche
      const alive = s.pl.map((q, i) => q.alive ? i : -1).filter(i => i >= 0);
      const sides = new Set(alive.map(i => team(s, i)));
      if (sides.size <= 1 && !s.roundEnd) {
        if (!s.endAt) s.endAt = now + 700;   // laisse finir les flammes en cours (égalité possible)
        else if (now >= s.endAt) {
          s.endAt = 0;
          let still = s.pl.map((q, i) => q.alive ? i : -1).filter(i => i >= 0), tie = '';
          if (!still.length) {
            // les derniers sont tombés en même temps : on départage aux points (adversaires éliminés, puis caisses cassées)
            const last = Math.max(...s.pl.map(q => q.deadAt || 0)), lastOnes = s.pl.map((q, i) => i).filter(i => s.pl[i].deadAt >= last - 80);
            const pts = i => s.pl[i].kills * 100 + s.pl[i].boxes, best = Math.max(...lastOnes.map(pts)), top = lastOnes.filter(i => pts(i) === best);
            if (new Set(top.map(i => team(s, i))).size === 1) { still = top; tie = ' (égalité départagée aux caisses cassées)'; }
          }
          if (still.length) {
            const w = s.teams ? s.players.map((_, i) => i).filter(i => team(s, i) === team(s, still[0])) : still;
            w.forEach(i => s.wins[i]++);
            s.banner = { t: '🏆 Manche pour ' + w.map(i => s.players[i].avatar + ' ' + s.players[i].name).join(' et ') + ' !' + tie, until: now + PAUSE };
            fx(s, 'crown');
          } else s.banner = { t: '💥 Tout le monde a sauté : manche nulle !', until: now + PAUSE };
          s.roundEnd = now + PAUSE;
        }
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.note && s.round === 1 && s.t < s.roundStart) return s.note;
      if (s.t < s.roundStart && s.teams) return 'Équipes : ' + [0, 2].map(i => s.players[i].avatar).join('') + ' contre ' + [1, 3].map(i => s.players[i].avatar).join('') + ' · <b>' + Math.ceil((s.roundStart - s.t) / 1000) + '</b>';
      if (s.t < s.roundStart) return (s.mode === 'patate' ? '🥔 ' : 'Manche ' + s.round + ' · ') + 'Prêts ? <b>' + Math.ceil((s.roundStart - s.t) / 1000) + '</b>';
      if (s.mode === 'patate') return '🥔 La bombe est chez ' + s.players[s.hot].avatar + ' !';
      const left = Math.ceil((SHRINK_AT - (s.t - s.roundStart)) / 1000);
      return left > 0 ? 'Manche ' + s.round + ' · ⏱️ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '⚠️ L\'arène rétrécit !';
    },
    render(root, s, v) { renderBombes(root, s, v); },
  });

  /* ---------- affichage ---------- */
  const PAL = {
    jardin: { a: '#7ec850', b: '#74bf47', wall: '#2d6a4f', wallHi: '#40916c', box: '#c68642', boxDk: '#8b5a2b', stone: '#6c757d', border: '#1b4332' },
    fete: { a: '#ffe8d6', b: '#ffd6e0', wall: '#e63946', wallHi: '#f1faee', box: '#4361ee', boxDk: '#ffd60a', stone: '#495057', border: '#7b2cbf' },
  };
  function renderBombes(root, s, v) {
    root._s = s; root._v = v;
    if (s.seq !== root._seq) { root._seq = s.seq; root._prev = root._cur; root._cur = s.pl.map(q => [q.x, q.y]); root._at = performance.now(); }
    const humans = v.me.filter(i => !s.players[i].bot);
    const key = s.gameNo + '|' + humans.join(',') + '|' + s.mode;
    if (root._key !== key) {
      root._key = key; root.innerHTML = '';
      const CS = 48, cv = U.h('canvas.py-cv.bo-cv', { width: W * CS, height: H * CS });
      root._banner = U.h('div.su-banner.hidden');
      const mid = U.h('div.pa-mid.bo-mid', null, cv, root._banner);
      root._btns = {};
      const pad = (p, flip) => {
        const pl = s.players[p], pat = s.mode === 'patate';
        const b = U.h('button.pa-shoot.bo-btn', { style: { '--pc': pl.color } }, U.h('span', null, pat ? '💨' : '💣'), U.h('small', null, pat ? 'Sprint' : 'Bombe'));
        b.addEventListener('pointerdown', e => { e.preventDefault(); root._v.send(p, { bomb: 1 }); b.classList.add('on'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => b.classList.remove('on')));
        root._btns[p] = b;
        return U.h('div.pa-pad', { style: { '--pc': pl.color } }, makeJoystick(pl.color, vec => root._v.send(p, { mv: vec }), flip), U.h('div.pa-side', null, U.h('div.pa-av', null, pl.avatar), b));
      };
      if (humans.length >= 2) root.append(partyLayout(humans, mid, p => pad(p, humans.indexOf(p) % 2 === 1)));
      else { root.append(mid); if (humans.length) root.append(pad(humans[0], false)); }
      // clavier
      if (window.__boKey) { document.removeEventListener('keydown', window.__boKey); document.removeEventListener('keyup', window.__boKey); }
      if (humans.length) {
        const keys = {}, p = humans[0];
        window.__boKey = e => {
          if (!root.isConnected) return;
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) root._v.send(p, { bomb: 1 }); return; }
          if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'z', 'q', 's', 'd', 'w', 'a'].includes(e.key)) return;
          e.preventDefault(); if (e.repeat) return;
          if (e.type === 'keydown') keys[e.key] = 1; else delete keys[e.key];
          const x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.q || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.z || keys.w ? 1 : 0);
          root._v.send(p, { mv: [x, y] });
        };
        document.addEventListener('keydown', window.__boKey); document.addEventListener('keyup', window.__boKey);
      }
      const ctx = cv.getContext('2d');
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        draw(ctx, root, CS);
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    const bn = s.banner && s.t < s.banner.until ? s.banner.t : s.t < s.roundStart ? String(Math.ceil((s.roundStart - s.t) / 1000)) : '';
    root._banner.textContent = bn; root._banner.classList.toggle('hidden', !bn);
    root._banner.classList.toggle('big', /^\d$/.test(bn));
    Object.keys(root._btns).forEach(p => {
      const q = s.pl[p], b = root._btns[p];
      const empty = !q.alive || (s.mode === 'patate' ? s.t < q.sprintCd : s.bombs.filter(x => x.owner === +p).length >= q.bombs);
      b.classList.toggle('empty', empty);
    });
  }

  function draw(ctx, root, CS) {
    const s = root._s, P = PAL[s.deco] || PAL.jardin, now = performance.now(), T = s.t + (now - root._at);
    const f = U.clamp((now - root._at) / 55, 0, 1);
    // sol
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      ctx.fillStyle = (x + y) % 2 ? P.a : P.b; ctx.fillRect(x * CS, y * CS, CS, CS);
      if (s.deco === 'fete' && (x + y) % 2) { ctx.fillStyle = '#ffffff55'; ctx.fillRect(x * CS + CS * 0.42, y * CS, CS * 0.16, CS); }
    }
    // murs, caisses, bonus
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = s.g[idx(x, y)], X = x * CS, Y = y * CS;
      if (c === '#') {
        if (s.deco === 'fete') {
          ctx.fillStyle = P.wall; ctx.beginPath(); ctx.moveTo(X + 3, Y + CS - 3); ctx.lineTo(X + CS / 2, Y + 3); ctx.lineTo(X + CS - 3, Y + CS - 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = P.wallHi; ctx.beginPath(); ctx.moveTo(X + CS * 0.36, Y + CS - 3); ctx.lineTo(X + CS / 2, Y + 3); ctx.lineTo(X + CS * 0.64, Y + CS - 3); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffd60a'; ctx.fillRect(X + CS / 2 - 1, Y, 2, 5);
        } else {
          ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.arc(X + CS / 2 + 2, Y + CS / 2 + 4, CS * 0.46, 0, 7); ctx.fill();
          ctx.fillStyle = P.wall; ctx.beginPath(); ctx.arc(X + CS / 2, Y + CS / 2, CS * 0.47, 0, 7); ctx.fill();
          ctx.fillStyle = P.wallHi;
          [[-0.18, -0.16, 0.2], [0.16, -0.1, 0.17], [0, 0.14, 0.18]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(X + CS / 2 + dx * CS, Y + CS / 2 + dy * CS, r * CS, 0, 7); ctx.fill(); });
        }
      } else if (c === 'X') {
        ctx.fillStyle = P.stone; ctx.fillRect(X + 1, Y + 1, CS - 2, CS - 2);
        ctx.fillStyle = '#ffffff30'; ctx.fillRect(X + 1, Y + 1, CS - 2, 5); ctx.fillStyle = '#0003'; ctx.fillRect(X + 1, Y + CS / 2, CS - 2, 2); ctx.fillRect(X + CS / 2, Y + 1, 2, CS / 2);
      } else if (c === 'b') {
        const m = 4;
        ctx.fillStyle = P.box; ctx.fillRect(X + m, Y + m, CS - 2 * m, CS - 2 * m);
        ctx.strokeStyle = P.boxDk; ctx.lineWidth = 4; ctx.strokeRect(X + m + 2, Y + m + 2, CS - 2 * m - 4, CS - 2 * m - 4);
        if (s.deco === 'fete') { ctx.fillStyle = P.boxDk; ctx.fillRect(X + CS / 2 - 3, Y + m, 6, CS - 2 * m); ctx.fillRect(X + m, Y + CS / 2 - 3, CS - 2 * m, 6); }
        else { ctx.beginPath(); ctx.moveTo(X + m + 3, Y + m + 3); ctx.lineTo(X + CS - m - 3, Y + CS - m - 3); ctx.stroke(); }
      } else if (ITEMS[c]) {
        const bob = Math.sin(now / 220 + x + y) * 2;
        ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.arc(X + CS / 2, Y + CS / 2 + bob, CS * 0.36, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; ctx.stroke();
        ctx.font = Math.round(CS * 0.44) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(ITEMS[c], X + CS / 2, Y + CS / 2 + bob + 2);
      }
    }
    // bombes
    s.bombs.forEach(b => {
      const left = (b.t - T) / FUSE, pulse = 1 + Math.sin(now / (left < 0.3 ? 45 : 110)) * 0.07, X = (b.x + 0.5) * CS, Y = (b.y + 0.55) * CS;
      ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(X + 2, Y + CS * 0.3, CS * 0.3, CS * 0.1, 0, 0, 7); ctx.fill();
      ctx.fillStyle = left < 0.3 ? '#5c0a0a' : '#1d1d1d'; ctx.beginPath(); ctx.arc(X, Y, CS * 0.33 * pulse, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff40'; ctx.beginPath(); ctx.arc(X - CS * 0.11, Y - CS * 0.11, CS * 0.09, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(X + CS * 0.18, Y - CS * 0.25); ctx.quadraticCurveTo(X + CS * 0.3, Y - CS * 0.42, X + CS * 0.22, Y - CS * 0.46); ctx.stroke();
      ctx.fillStyle = Math.random() < 0.5 ? '#ffd60a' : '#ff6b35'; ctx.beginPath(); ctx.arc(X + CS * 0.22, Y - CS * 0.47, 3 + Math.random() * 3, 0, 7); ctx.fill();
    });
    // flammes
    s.fl.forEach(([i, until]) => {
      const x = i % W, y = (i / W) | 0, k = U.clamp((until - T) / FLAME, 0, 1), X = (x + 0.5) * CS, Y = (y + 0.5) * CS;
      const r = CS * (0.35 + 0.17 * k);
      ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(X, Y, r * 0.62, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff8e1'; ctx.beginPath(); ctx.arc(X, Y, r * 0.28, 0, 7); ctx.fill();
    });
    // joueurs (position lissée)
    s.pl.forEach((q, p) => {
      if (!q.alive && !(q.deadAt && s.t - q.deadAt < 1200)) return;
      let x = q.x, y = q.y;
      const a = root._prev && root._prev[p];
      if (a && Math.hypot(a[0] - x, a[1] - y) < 1) { x = a[0] + (x - a[0]) * f; y = a[1] + (y - a[1]) * f; }
      const X = x * CS, Y = y * CS, pl = s.players[p];
      ctx.globalAlpha = q.alive ? (q.inv > s.t && Math.floor(now / 90) % 2 ? 0.45 : 1) : 0.5;
      ctx.fillStyle = '#0003'; ctx.beginPath(); ctx.ellipse(X + 2, Y + CS * 0.32, CS * 0.3, CS * 0.1, 0, 0, 7); ctx.fill();
      ctx.fillStyle = pl.color; ctx.beginPath(); ctx.arc(X, Y, CS * 0.38, 0, 7); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = s.teams ? (p % 2 ? '#fff' : '#111') : '#0005'; ctx.stroke();
      ctx.font = Math.round(CS * 0.48) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(q.alive ? pl.avatar : '💫', X, Y + 2);
      if (q.shield) { ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(X, Y, CS * 0.47, 0, 7); ctx.stroke(); }
      if (q.sprintTo > s.t) { ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.moveTo(X - q.mv[0] * CS * (0.4 + k * 0.15) - 6, Y - q.mv[1] * CS * (0.4 + k * 0.15) - 6 + k * 5); ctx.lineTo(X - q.mv[0] * CS * (0.6 + k * 0.15) - 6, Y - q.mv[1] * CS * (0.6 + k * 0.15) - 6 + k * 5); ctx.stroke(); } }
      // patate chaude : la bombe sur la tête du porteur
      if (s.mode === 'patate' && s.hot === p && q.alive && T < s.hotT) {
        const bx = X, by = Y - CS * 0.55, fast = s.hotT - T < 3000;
        ctx.fillStyle = '#1d1d1d'; ctx.beginPath(); ctx.arc(bx, by, CS * 0.2 * (1 + Math.sin(now / (fast ? 50 : 140)) * 0.1), 0, 7); ctx.fill();
        ctx.fillStyle = Math.random() < 0.5 ? '#ffd60a' : '#ff6b35'; ctx.beginPath(); ctx.arc(bx + CS * 0.14, by - CS * 0.18, 2 + Math.random() * (fast ? 5 : 3), 0, 7); ctx.fill();
      }
      ctx.globalAlpha = 1;
    });
    // bord
    ctx.strokeStyle = P.border; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W * CS - 6, H * CS - 6);
  }
})();
