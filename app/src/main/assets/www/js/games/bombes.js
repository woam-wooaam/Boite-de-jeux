/* Bombes — 2 à 4 joueurs, façon Bomberman, en temps réel.
   Classique : chacun pour soi, le dernier debout gagne la manche. Équipes : 2 contre 2.
   Patate chaude : une seule bombe passe de joueur en joueur au contact ; qui l'a quand elle explose perd un cœur. */
'use strict';
(function () {
  const W = 13, H = 11, R = 0.36;          // grille et demi-largeur d'un joueur (en cases)
  const FUSE = 2600, FLAME = 520, SHRINK_AT = 50000, SHRINK_EVERY = 260, PAUSE = 3200, WARN = 5000;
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
      return { x: cx + 0.5, y: cy + 0.5, alive: s.mode !== 'patate' || keepHearts > 0, mv: [0, 0], boxes: 0, kills: 0, bombs: 1, fire: lvMix(s, p, 3, 2, 2), speed: 3.4, shield: lvMix(s, p, 1, 0, 0), inv: 0, pass: [], hearts: keepHearts, sprintTo: 0, sprintCd: 0 };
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
    const q = s.pl[p], L = BOT[lvRob(s, p)] || BOT['2'], me = cellOf(q), mi = idx(...me);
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
      if (bd <= 2 && (lvRob(s, p) !== '1')) sprint(s, p, now);
      return;
    }
    // fuir le porteur : la case accessible la plus éloignée de lui (sans trop s'éloigner de soi)
    const h = s.pl[s.hot]; if (!h || !h.alive) { q.goal = null; q.mv = [0, 0]; return; }
    const HB = bfs(s, null, cellOf(h), null, now, 1);
    let best = mi, bs = -1e9;
    B.order.forEach(j => { if (B.dist[j] > 6) return; const sc = (HB.dist[j] < 0 ? 30 : HB.dist[j]) * 2 - B.dist[j] * 0.6 + Math.random() * (lvRob(s, p) === '1' ? 3 : 0.5); if (sc > bs) { bs = sc; best = j; } });
    if (best === mi) go(mi); else go(firstStep(B.prev, mi, best));
    if (HB.dist[mi] >= 0 && HB.dist[mi] <= 2 && lvRob(s, p) === '3') sprint(s, p, now);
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
      { key: 'vue', label: 'Vue', choices: [['3d', '3D'], ['2d', 'À plat (anciens téléphones)']], def: '3d' },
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
        boxRate: +o.boxes || 0.75, deco: o.deco === 'fete' ? 'fete' : 'jardin', vue: o.vue === '2d' ? '2d' : '3d', lvl: o.lvl || '2',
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
          if (now >= (q.botAt || 0)) { q.botAt = now + (BOT[lvRob(s, p)] || BOT['2']).think; (s.mode === 'patate' ? botPatate : botClassic)(s, p, now); }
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
      // arène qui rétrécit : on prévient 5 secondes avant, puis au début
      if (!s.endAt) { const e = now - s.roundStart - SHRINK_AT, st = e > 0 ? 2 : e > -WARN ? 1 : 0; if (st && s.warned !== s.round * 10 + st) { s.warned = s.round * 10 + st; fx(s, st > 1 ? 'go' : 'turn'); } }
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
      return left > 0 ? 'Manche ' + s.round + ' · ⏱️ ' + Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0') : '⚠️ La carte rétrécit !';
    },
    render(root, s, v) { renderBombes(root, s, v); },
  });

  /* ---------- affichage ---------- */
  const PAL = {
    jardin: { a: '#7ec850', b: '#74bf47', wall: '#2d6a4f', wallHi: '#40916c', box: '#c68642', boxDk: '#8b5a2b', stone: '#6c757d', border: '#1b4332' },
    fete: { a: '#ffe8d6', b: '#ffd6e0', wall: '#e63946', wallHi: '#f1faee', box: '#4361ee', boxDk: '#ffd60a', stone: '#495057', border: '#7b2cbf' },
  };
  /* ---------- 3D (three.js, chargé seulement pour ce jeu) ---------- */
  function loadThree(cb) {
    if (window.THREE) return cb();
    if (loadThree.wait) { loadThree.wait.push(cb); return; }
    loadThree.wait = [cb];
    const sc = document.createElement('script'); sc.src = 'js/lib/three.min.js';
    sc.onload = () => { const w = loadThree.wait; loadThree.wait = null; w.forEach(f => f()); };
    sc.onerror = () => { loadThree.failed = true; loadThree.wait = null; };
    document.head.append(sc);
  }
  function canWebGL() {
    if (canWebGL.v != null) return canWebGL.v;
    try { const c = document.createElement('canvas'); canWebGL.v = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { canWebGL.v = false; }
    return canWebGL.v;
  }
  function canvasTex(w, h, paint, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    return t;
  }
  const EMOJI_TEX = {};
  function emojiTex(e) {
    if (EMOJI_TEX[e]) return EMOJI_TEX[e];
    return (EMOJI_TEX[e] = canvasTex(128, 128, (g) => { g.font = '100px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 72); }));
  }
  window.BJ3D = { loadThree, canWebGL, canvasTex, emojiTex };   // outils 3D partagés avec La Course aux étoiles
  const gx = x => x - W / 2 + 0.5, gz = y => y - H / 2 + 0.5;
  // rotation du plateau pour que le coin de départ du joueur soit en bas à droite de son écran
  const YAW = [Math.PI, 0, -Math.PI / 2, Math.PI / 2];
  const toGrid = (v, a) => { const c = Math.cos(a), sn = Math.sin(a); return [Math.round((v[0] * c - v[1] * sn) * 100) / 100, Math.round((v[0] * sn + v[1] * c) * 100) / 100]; };

  function make3D(host, s0, yaw) {
    const T3 = THREE, deco = s0.deco;
    const renderer = new T3.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap;
    host.append(renderer.domElement);
    const scene = new T3.Scene(), world = new T3.Group();
    world.rotation.y = yaw || 0; scene.add(world);
    const cam = new T3.PerspectiveCamera(30, 1, 0.1, 100);
    const look = new T3.Vector3(0, 0, 0.15), EL = 1.26, camPos = new T3.Vector3();
    // place la caméra au plus près, en gardant tout le plateau (bordure comprise) dans l'image
    function fit() {
      const pts = [];
      [-W / 2 - 0.7, W / 2 + 0.7].forEach(x => [-H / 2 - 0.7, H / 2 + 0.7].forEach(z => [0, 1.3].forEach(y => pts.push(new T3.Vector3(x, y, z).applyAxisAngle(new T3.Vector3(0, 1, 0), yaw || 0)))));
      let lo = 6, hi = 40;
      for (let k = 0; k < 22; k++) {
        const d = (lo + hi) / 2;
        cam.position.set(0, Math.sin(EL) * d, Math.cos(EL) * d).add(look); cam.lookAt(look); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
        const ok = pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) <= 0.97 && Math.abs(v.y) <= 0.97; });
        if (ok) hi = d; else lo = d;
      }
      cam.position.set(0, Math.sin(EL) * hi, Math.cos(EL) * hi).add(look); cam.lookAt(look); camPos.copy(cam.position);
    }
    scene.add(new T3.HemisphereLight(deco === 'fete' ? 0xfff0f6 : 0xeaf6ff, deco === 'fete' ? 0x7b2cbf : 0x2d6a4f, 1.1));
    const sun = new T3.DirectionalLight(0xfff4e0, 2.1);
    sun.position.set(-5, 12, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 30 });
    sun.shadow.bias = -0.0008;
    scene.add(sun); scene.add(sun.target);
    const disposables = [];
    const keep = o => (disposables.push(o), o);
    const std = (c, extra) => keep(new T3.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.75, metalness: 0 }, extra || {})));

    // sol en damier, bordure autour
    const floorTex = keep(canvasTex(W * 32, H * 32, (g) => {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        g.fillStyle = deco === 'fete' ? ((x + y) % 2 ? '#ffe8d6' : '#ffd6e0') : ((x + y) % 2 ? '#7ec850' : '#6fba43');
        g.fillRect(x * 32, y * 32, 32, 32);
        if (deco !== 'fete') for (let k = 0; k < 6; k++) { g.fillStyle = '#ffffff18'; g.fillRect(x * 32 + Math.random() * 30, y * 32 + Math.random() * 28, 2, 4); }
        else if ((x + y) % 2) { g.fillStyle = '#ffffff70'; g.fillRect(x * 32 + 13, y * 32, 6, 32); }
      }
    }));
    const floor = new T3.Mesh(keep(new T3.PlaneGeometry(W, H)), std(0xffffff, { map: floorTex, roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; world.add(floor);
    const rimMat = std(deco === 'fete' ? 0x7b2cbf : 0x8b5a2b);
    const rimG = keep(new T3.BoxGeometry(1, 0.55, 1));
    for (let x = -1; x <= W; x++) for (const y of [-1, H]) addRim(x, y);
    for (let y = 0; y < H; y++) for (const x of [-1, W]) addRim(x, y);
    function addRim(x, y) { const m = new T3.Mesh(rimG, rimMat); m.position.set(gx(x), 0.27, gz(y)); m.castShadow = m.receiveShadow = true; world.add(m); }
    const under = new T3.Mesh(keep(new T3.BoxGeometry(W + 2, 0.4, H + 2)), std(deco === 'fete' ? 0x5a189a : 0x5c3a1e)); under.position.y = -0.22; world.add(under);

    // géométries et matériaux partagés
    const G = {
      bush: keep(new T3.SphereGeometry(0.33, 14, 10)), bushBase: keep(new T3.CylinderGeometry(0.42, 0.46, 0.5, 14)),
      tent: keep(new T3.ConeGeometry(0.44, 1.05, 16)), tentBase: keep(new T3.CylinderGeometry(0.44, 0.44, 0.22, 16)), knob: keep(new T3.SphereGeometry(0.09, 8, 6)),
      box: keep(new T3.BoxGeometry(0.86, 0.86, 0.86)), stone: keep(new T3.BoxGeometry(0.98, 0.95, 0.98)),
      bomb: keep(new T3.SphereGeometry(0.31, 20, 14)), fuse: keep(new T3.CylinderGeometry(0.035, 0.035, 0.22, 6)), cap: keep(new T3.CylinderGeometry(0.1, 0.1, 0.08, 10)),
      flame: keep(new T3.SphereGeometry(0.5, 14, 10)), disc: keep(new T3.CircleGeometry(0.38, 24)), ring: keep(new T3.TorusGeometry(0.36, 0.04, 8, 28)),
      body: keep(new T3.CylinderGeometry(0.2, 0.27, 0.46, 16)), head: keep(new T3.SphereGeometry(0.27, 18, 14)), foot: keep(new T3.SphereGeometry(0.1, 8, 6)),
      shield: keep(new T3.SphereGeometry(0.52, 20, 14)), shadow: keep(new T3.CircleGeometry(0.3, 18)),
    };
    const woodTex = keep(canvasTex(64, 64, (g) => {
      if (deco === 'fete') { g.fillStyle = '#4361ee'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffd60a'; g.fillRect(26, 0, 12, 64); g.fillRect(0, 26, 64, 12); g.fillStyle = '#ffffff30'; g.fillRect(0, 0, 64, 4); return; }
      g.fillStyle = '#c68642'; g.fillRect(0, 0, 64, 64);
      for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#b97a3a' : '#cf9050'; g.fillRect(6, 6 + k * 13, 52, 12); }
      g.strokeStyle = '#7a4a22'; g.lineWidth = 6; g.strokeRect(3, 3, 58, 58);
      g.beginPath(); g.moveTo(6, 6); g.lineTo(58, 58); g.stroke();
    }));
    const tentTex = keep(canvasTex(128, 16, (g) => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#e63946'; g.fillRect(k * 16, 0, 16, 16); } }));
    const M = {
      bush: std(0x40916c), bushDk: std(0x2d6a4f), tent: std(0xffffff, { map: tentTex }), tentBase: std(0xf1faee), gold: std(0xffd60a, { metalness: 0.3, roughness: 0.4 }),
      box: std(0xffffff, { map: woodTex }), stone: std(0x8d99ae, { roughness: 0.9 }),
      fuse: std(0x8d6e63), cap: std(0x555555, { metalness: 0.5, roughness: 0.4 }),
      flameO: keep(new T3.MeshBasicMaterial({ color: 0xff6b35, transparent: true, opacity: 0.72, depthWrite: false })), flameY: keep(new T3.MeshBasicMaterial({ color: 0xffd60a, transparent: true, opacity: 0.95 })),
      disc: keep(new T3.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 })), ringGold: keep(new T3.MeshBasicMaterial({ color: 0xffd60a })),
      shield: keep(new T3.MeshStandardMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.28, roughness: 0.1, emissive: 0x1a6b8a })),
      shadow: keep(new T3.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })), foot: std(0x2b2d42),
    };
    const spark = () => { const sp = new T3.Sprite(keep(new T3.SpriteMaterial({ map: emojiTex('✨'), transparent: true, depthWrite: false }))); sp.scale.set(0.32, 0.32, 1); return sp; };

    // cases : murs, caisses, bonus, pierres
    const cells = new Array(W * H).fill(null), cellCh = new Array(W * H).fill('');
    function buildCell(i, c, now) {
      const x = gx(i % W), z = gz((i / W) | 0);
      let o = null;
      if (c === '#') {
        o = new T3.Group();
        if (deco === 'fete') {
          const b = new T3.Mesh(G.tentBase, M.tentBase); b.position.y = 0.11; const t = new T3.Mesh(G.tent, M.tent); t.position.y = 0.74; const k = new T3.Mesh(G.knob, M.gold); k.position.y = 1.3;
          o.add(b, t, k);
        } else {
          const b = new T3.Mesh(G.bushBase, M.bushDk); b.position.y = 0.25; o.add(b);
          [[-0.15, 0.55, -0.1, 1], [0.16, 0.6, 0.05, 0.95], [0, 0.78, 0.12, 0.85], [-0.05, 0.62, 0.2, 0.9]].forEach(([dx, dy, dz, sc]) => { const m = new T3.Mesh(G.bush, M.bush); m.position.set(dx, dy, dz); m.scale.setScalar(sc); o.add(m); });
        }
      } else if (c === 'b') {
        o = new T3.Mesh(G.box, M.box); o.position.y = 0.43; o.rotation.y = (i % 3 - 1) * 0.06;
      } else if (c === 'X') {
        o = new T3.Mesh(G.stone, M.stone); o.position.y = 0.475; o.userData.drop = now;
      } else if (ITEMS[c]) {
        o = new T3.Group();
        const d = new T3.Mesh(G.disc, M.disc); d.rotation.x = -Math.PI / 2; d.position.y = 0.02;
        const r = new T3.Mesh(G.ring, M.ringGold); r.rotation.x = -Math.PI / 2; r.position.y = 0.03;
        const sp = new T3.Sprite(keep(new T3.SpriteMaterial({ map: emojiTex(ITEMS[c]), transparent: true }))); sp.scale.set(0.62, 0.62, 1); sp.position.y = 0.5;
        o.add(d, r, sp); o.userData.item = sp;
      }
      if (!o) return null;
      o.traverse(m => { if (m.isMesh && m.material !== M.disc && m.material !== M.ringGold) { m.castShadow = true; m.receiveShadow = true; } });
      o.position.x = x; o.position.z = z; world.add(o);
      return o;
    }
    // bombes
    const bombs = new Map();
    function bombMesh() {
      const g = new T3.Group(), mat = std(0x222222, { roughness: 0.35, metalness: 0.2, emissive: 0x000000 });
      const b = new T3.Mesh(G.bomb, mat); b.castShadow = true; b.position.y = 0.33;
      const cap = new T3.Mesh(G.cap, M.cap); cap.position.set(0.12, 0.6, 0); cap.rotation.z = -0.5;
      const f = new T3.Mesh(G.fuse, M.fuse); f.position.set(0.18, 0.7, 0); f.rotation.z = -0.6;
      const sp = spark(); sp.position.set(0.25, 0.83, 0);
      g.add(b, cap, f, sp); g.userData = { body: b, mat, sp };
      return g;
    }
    // flammes
    const flames = new Map();
    const glowTex = keep(canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#fff3b0'); r.addColorStop(0.35, '#ffb347cc'); r.addColorStop(1, '#ff6b3500'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
    const glowMat = keep(new T3.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: T3.AdditiveBlending }));
    function flameMesh() {
      const g = new T3.Group(); const o = new T3.Mesh(G.flame, M.flameO); const y = new T3.Mesh(G.flame, M.flameY);
      const glow = new T3.Sprite(glowMat); glow.scale.set(1.7, 1.7, 1); glow.position.y = 0.2;
      g.add(o, y, glow); g.userData = { o, y, glow }; return g;
    }
    // joueurs
    const players = s0.players.map((pl, p) => {
      const g = new T3.Group(), col = new T3.Color(pl.color);
      const bodyMat = std(col, { roughness: 0.55 }), headMat = std(col.clone().lerp(new T3.Color(0xffffff), 0.35), { roughness: 0.5 });
      const body = new T3.Mesh(G.body, bodyMat); body.position.y = 0.33;
      const head = new T3.Mesh(G.head, headMat); head.position.y = 0.78;
      const f1 = new T3.Mesh(G.foot, M.foot), f2 = new T3.Mesh(G.foot, M.foot); f1.position.set(-0.12, 0.08, 0.04); f2.position.set(0.12, 0.08, 0.04);
      [body, head, f1, f2].forEach(m => { m.castShadow = true; });
      const face = new T3.Sprite(keep(new T3.SpriteMaterial({ map: emojiTex(pl.avatar), transparent: true, depthTest: true }))); face.scale.set(0.58, 0.58, 1); face.position.set(0, 0.9, 0.24); face.renderOrder = 2;
      const shield = new T3.Mesh(G.shield, M.shield); shield.position.y = 0.5; shield.visible = false;
      const tag = s0.teams ? new T3.Mesh(G.ring, keep(new T3.MeshBasicMaterial({ color: p % 2 ? 0xffffff : 0x111111 }))) : null;
      if (tag) { tag.rotation.x = -Math.PI / 2; tag.position.y = 0.04; tag.scale.setScalar(1.15); }
      const hot = bombMesh(); hot.scale.setScalar(0.55); hot.position.y = 1.05; hot.visible = false;
      const inner = new T3.Group(); inner.add(body, head, f1, f2);
      g.add(inner, face, shield, hot); if (tag) g.add(tag);
      g.scale.setScalar(1.18);
      world.add(g);
      keep(bodyMat); keep(headMat);
      return { g, inner, face, shield, hot, f1, f2, last: null, walk: 0, yaw: 0 };
    });

    let shake = 0, lastBombs = 0;
    function resize() {
      const w = host.clientWidth || 300, h = host.clientHeight || 260;
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit();
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null; if (ro) ro.observe(host); resize();

    function frame(root) {
      const s = root._s, now = performance.now(), T = s.t + (now - root._at), f = U.clamp((now - root._at) / 55, 0, 1);
      // terrain
      for (let i = 0; i < W * H; i++) {
        const c = s.g[i];
        if (c !== cellCh[i]) {
          if (cells[i]) world.remove(cells[i]);
          cells[i] = buildCell(i, c, now); cellCh[i] = c;
        }
        const o = cells[i]; if (!o) continue;
        if (o.userData.item) { o.userData.item.position.y = 0.5 + Math.sin(now / 260 + i) * 0.08; }
        if (o.userData.drop != null) { const k = U.clamp((now - o.userData.drop) / 260, 0, 1); o.position.y = 0.475 + (1 - k * k) * 5; if (k >= 1) { o.userData.drop = null; shake = Math.max(shake, 0.06); } }
      }
      // bombes
      const seen = new Set();
      s.bombs.forEach(b => {
        const k = b.x + ',' + b.y + ',' + b.at; seen.add(k);
        let m = bombs.get(k); if (!m) { m = bombMesh(); m.position.set(gx(b.x), 0, gz(b.y)); world.add(m); bombs.set(k, m); m.userData.born = now; }
        const left = (b.t - T) / FUSE, pop = U.clamp((now - m.userData.born) / 150, 0, 1);
        const pulse = 1 + Math.sin(now / (left < 0.3 ? 40 : 110)) * (left < 0.3 ? 0.12 : 0.06);
        m.userData.body.scale.setScalar(pulse * (0.6 + 0.4 * pop));
        m.userData.mat.emissive.setRGB(left < 0.35 ? 0.6 * (0.5 + 0.5 * Math.sin(now / 40)) : 0, 0, 0);
        m.userData.sp.scale.setScalar(0.22 + Math.random() * 0.18);
      });
      bombs.forEach((m, k) => { if (!seen.has(k)) { world.remove(m); bombs.delete(k); shake = Math.max(shake, 0.18); } });
      // flammes
      const fseen = new Set();
      s.fl.forEach(([i, until]) => {
        fseen.add(i);
        let m = flames.get(i); if (!m) { m = flameMesh(); m.position.set(gx(i % W), 0.45, gz((i / W) | 0)); world.add(m); flames.set(i, m); }
        const k = U.clamp((until - T) / FLAME, 0, 1), sc = 0.7 + 0.45 * Math.sin(k * Math.PI) + Math.random() * 0.08;
        m.userData.o.scale.set(sc, sc * 1.25, sc); m.userData.y.scale.set(sc * 0.62, sc * 0.95, sc * 0.62); m.position.y = 0.3 + sc * 0.35;
        m.userData.glow.scale.setScalar(1.2 + sc * 0.8); m.userData.glow.material.opacity = 0.9;
      });
      flames.forEach((m, i) => { if (!fseen.has(i)) { world.remove(m); flames.delete(i); } });
      // joueurs
      s.pl.forEach((q, p) => {
        const P = players[p]; if (!P) return;
        let x = q.x, y = q.y;
        const a = root._prev && root._prev[p];
        if (a && Math.hypot(a[0] - x, a[1] - y) < 1) { x = a[0] + (x - a[0]) * f; y = a[1] + (y - a[1]) * f; }
        const wx = gx(x - 0.5), wz = gz(y - 0.5);
        const dead = !q.alive, since = dead ? now - (P.deadSeen || (P.deadSeen = now)) : 0;
        if (!dead) P.deadSeen = 0;
        P.g.visible = !dead || since < 1400;
        if (!P.g.visible) return;
        const moved = P.last ? Math.hypot(wx - P.last[0], wz - P.last[1]) : 0;
        if (moved > 0.0015) { P.yaw = Math.atan2(wx - P.last[0], wz - P.last[1]); P.walk += moved * 9; }
        P.last = [wx, wz];
        P.g.position.set(wx, 0, wz);
        P.inner.rotation.y += ((P.yaw - P.inner.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.3;
        const bob = moved > 0.0015 ? Math.abs(Math.sin(P.walk)) * 0.08 : 0;
        P.inner.position.y = bob; P.face.position.y = 0.9 + bob;
        P.f1.position.z = 0.04 + Math.sin(P.walk) * 0.08; P.f2.position.z = 0.04 - Math.sin(P.walk) * 0.08;
        P.shield.visible = !!q.shield && !dead;
        const blink = q.inv > s.t && Math.floor(now / 90) % 2;
        P.inner.visible = !blink;
        if (dead) { const k = Math.min(1, since / 500); P.inner.rotation.x = -k * 1.4; P.inner.position.y = 0; P.face.material.opacity = 1 - since / 1400; }
        else { P.inner.rotation.x = 0; P.face.material.opacity = 1; }
        const hot = s.mode === 'patate' && s.hot === p && !dead && T < s.hotT;
        P.hot.visible = hot;
        if (hot) { const fast = s.hotT - T < 3000; P.hot.userData.body.scale.setScalar(1 + Math.sin(now / (fast ? 45 : 140)) * 0.12); P.hot.userData.mat.emissive.setRGB(fast ? 0.5 + 0.5 * Math.sin(now / 45) : 0, 0, 0); P.hot.userData.sp.scale.setScalar(0.2 + Math.random() * (fast ? 0.3 : 0.15)); }
      });
      // caméra : petite secousse aux explosions
      shake *= 0.86;
      cam.position.set(camPos.x + (Math.random() - 0.5) * shake, camPos.y + (Math.random() - 0.5) * shake, camPos.z);
      cam.lookAt(look);
      renderer.render(scene, cam);
    }
    function dispose() {
      if (ro) ro.disconnect();
      disposables.forEach(d => { try { d.dispose(); } catch (e) { } });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { }
      renderer.domElement.remove();
    }
    return { frame, dispose };
  }

  function renderBombes(root, s, v) {
    root._s = s; root._v = v;
    if (s.seq !== root._seq) { root._seq = s.seq; root._prev = root._cur; root._cur = s.pl.map(q => [q.x, q.y]); root._at = performance.now(); }
    const humans = v.me.filter(i => !s.players[i].bot);
    // vue 3D si l'appareil sait faire (sinon, ou en attendant le moteur 3D, la vue à plat)
    const want3d = s.vue !== '2d' && canWebGL() && !loadThree.failed;
    if (want3d && !window.THREE) loadThree(() => { if (root.isConnected && root._s) { root._key = null; renderBombes(root, root._s, root._v); } });
    const use3d = want3d && !!window.THREE;
    const yaw = use3d && humans.length ? YAW[humans[0] % 4] : 0;
    const key = s.gameNo + '|' + humans.join(',') + '|' + s.mode + '|' + (use3d ? '3d' : '2d');
    if (root._key !== key) {
      if (root._three) { root._three.dispose(); root._three = null; }
      root._key = key; root.innerHTML = '';
      const CS = 48;
      let cv = null, view;
      if (use3d) view = U.h('div.bo-3d');
      else view = cv = U.h('canvas.py-cv.bo-cv', { width: W * CS, height: H * CS });
      root._banner = U.h('div.su-banner.hidden');
      const mid = U.h('div.pa-mid.bo-mid' + (use3d ? '.td' : ''), null, view, root._banner, root._warn = U.h('div.bo-warn.hidden'));
      root._btns = {};
      const pad = (p, flip) => {
        const pl = s.players[p], pat = s.mode === 'patate';
        const b = U.h('button.pa-shoot.bo-btn', { style: { '--pc': pl.color } }, U.h('span', null, pat ? '💨' : '💣'), U.h('small', null, pat ? 'Sprint' : 'Bombe'));
        b.addEventListener('pointerdown', e => { e.preventDefault(); root._v.send(p, { bomb: 1 }); b.classList.add('on'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => b.addEventListener(ev, () => b.classList.remove('on')));
        root._btns[p] = b;
        return U.h('div.pa-pad', { style: { '--pc': pl.color } }, makeJoystick(pl.color, vec => root._v.send(p, { mv: toGrid(vec, yaw) }), flip), U.h('div.pa-side', null, U.h('div.pa-av', null, pl.avatar), b));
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
          root._v.send(p, { mv: toGrid([x, y], yaw) });
        };
        document.addEventListener('keydown', window.__boKey); document.addEventListener('keyup', window.__boKey);
      }
      let three = null;
      if (use3d) { try { three = root._three = make3D(view, s, yaw); } catch (e) { console.error(e); loadThree.failed = true; root._key = null; return renderBombes(root, s, v); } }
      const ctx = cv && cv.getContext('2d');
      const loop = () => {
        if (!mid.isConnected || root._key !== key) { if (three && root._three === three) { three.dispose(); root._three = null; } return; }
        if (three) three.frame(root); else draw(ctx, root, CS);
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    const bn = s.banner && s.t < s.banner.until ? s.banner.t : s.t < s.roundStart ? String(Math.ceil((s.roundStart - s.t) / 1000)) : '';
    root._banner.textContent = bn; root._banner.classList.toggle('hidden', !bn);
    root._banner.classList.toggle('big', /^\d$/.test(bn));
    const e = s.t - s.roundStart - SHRINK_AT, wt = s.mode === 'patate' || s.endAt || s.over || bn || e <= -WARN || e > 3500 ? '' : e <= 0 ? '⚠️ La carte rétrécit dans ' + Math.ceil(-e / 1000) + '…' : '⚠️ La carte rétrécit ! Va au centre !';
    if (root._warn.textContent !== wt) { root._warn.textContent = wt; root._warn.classList.toggle('hidden', !wt); root._warn.classList.toggle('now', e > 0); }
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
