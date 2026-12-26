/* Embouteillage (id « jam ») — 1 à 4 joueurs, façon « Car Jam » : fais sortir les voitures du parking, dans le bon ordre.
   Une voiture ne roule que tout droit devant elle. Elle va sur une place d'attente, où montent les passagers de sa couleur, dans l'ordre de la file.
   Pleine, elle part et libère la place. Toutes les places prises et personne ne peut monter : embouteillage !
   Les niveaux sont fabriqués à l'envers, donc toujours faisables. solve() cherche un bon coup depuis n'importe quelle position (indices, robots). */
'use strict';
(function () {
  const COL = [['#f0404e', '#b01c2c'], ['#2f7bff', '#1450b8'], ['#ffc81e', '#c98f00'], ['#2fb457', '#157a35'], ['#8b4be8', '#5a22ab'], ['#ff8a1f', '#c25a00'], ['#ff86c8', '#cf4a94'], ['#1fc6d6', '#0b8794']];
  const NAMES = ['rouge', 'bleue', 'jaune', 'verte', 'violette', 'orange', 'rose', 'turquoise'];
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1], ARR = 850, GAP = 95, SEATS = { 2: 4, 3: 6 };
  const DIFF = {
    facile: i => ({ W: i < 4 ? 5 : 6, H: 6, n: 8 + Math.min(i, 5), c: Math.min(5, 3 + (i >> 1)), k: 2, S: 4, run: 3 }),
    moyen: i => ({ W: 7, H: 8, n: 15 + Math.min(i, 7), c: Math.min(7, 5 + (i >> 2)), k: 3, S: 4, run: 3 }),
    difficile: i => ({ W: 8, H: 9, n: 23 + Math.min(i, 9), c: 8, k: i < 5 ? 3 : 4, S: i < 5 ? 4 : 5, run: 2 }),
  };
  const rng = seed => { let a = (seed * 48271 + 11) % 2147483647 || 1; return () => { a = a * 16807 % 2147483647; return (a - 1) / 2147483646; }; };
  const cells = c => Array.from({ length: c.l }, (_, q) => [c.x + DX[c.d] * q, c.y + DY[c.d] * q]);   // x,y = arrière de la voiture

  /* ---------- fabrication ---------- */
  function build(diff, idx, seed) {
    const P = DIFF[diff](idx), { W, H } = P;
    for (let t = 0; ; t++) {
      const R = rng(seed + t * 7919), ri = n => Math.floor(R() * n), g = new Int8Array(W * H).fill(-1), ray = new Int16Array(W * H), put = [];
      // chaque voiture ajoutée doit pouvoir sortir parmi celles déjà posées : l'ordre inverse est donc une solution
      const ok = c => { for (const [x, y] of cells(c)) if (x < 0 || y < 0 || x >= W || y >= H || g[y * W + x] >= 0) return false; for (let x = c.x + DX[c.d] * c.l, y = c.y + DY[c.d] * c.l; x >= 0 && y >= 0 && x < W && y < H; x += DX[c.d], y += DY[c.d]) if (g[y * W + x] >= 0) return false; return true; };
      while (put.length < P.n) {
        let best = null, bs = -1e9;
        for (let q = 0; q < 140; q++) {
          const c = { x: ri(W), y: ri(H), d: ri(4), l: R() < .32 ? 3 : 2 }; if (!ok(c)) continue;
          let v = R() * 2.2; cells(c).forEach(([x, y]) => { v += Math.min(2, ray[y * W + x]) * .8 - Math.hypot(x - (W - 1) / 2, y - (H - 1) / 2) * .5; }); v /= c.l; if (v > bs) { bs = v; best = c; }
        }
        if (!best) break;
        cells(best).forEach(([x, y]) => { g[y * W + x] = 1; }); for (let x = best.x + DX[best.d] * best.l, y = best.y + DY[best.d] * best.l; x >= 0 && y >= 0 && x < W && y < H; x += DX[best.d], y += DY[best.d]) ray[y * W + x]++;
        put.push(best);
      }
      if (put.length < P.n && t < 60 && put.length < P.n - (t >> 3)) continue;
      const n = put.length, sol = U.range(n).reverse(), cnt = new Array(P.c).fill(0), last = [];
      sol.forEach(i => { const free = U.range(P.c).filter(c => !last.includes(c)), m = Math.min(...free.map(c => cnt[c])), l = free.filter(c => cnt[c] <= m + 1), c = l[ri(l.length)]; put[i].c = c; cnt[c]++; last.push(c); if (last.length >= Math.min(P.k + 1, P.c)) last.shift(); });
      // la file : jusqu'à k voitures se remplissent en même temps
      const open = []; let q = '', j = 0; while (j < n || open.length) { while (open.length < P.k && j < n) open.push({ c: put[sol[j]].c, r: SEATS[put[sol[j++]].l] }); const o = open[ri(open.length)], m = Math.min(o.r, 1 + ri(P.run)); q += String(o.c).repeat(m); if (!(o.r -= m)) open.splice(open.indexOf(o), 1); }
      const L = { W, H, S: P.S, k: P.k, cars: put, q, sol };
      if (check(L)) return L;
    }
  }
  function check(L) { const m = { lot: U.range(L.cars.length).map(() => 1), sl: [], qi: 0 }; for (const i of L.sol) { if (!clear(L, m.lot, i) || m.sl.length >= L.k) return false; m.lot[i] = 0; m.sl.push([L.cars[i].c, SEATS[L.cars[i].l]]); while (m.sl.length >= L.k || !m.lot.includes(1)) { const a = m.qi; board(L, m); if (m.qi === a) break; } } return m.qi === L.q.length; }

  /* ---------- règles ---------- */
  function clear(L, lot, i) {   // la voie est-elle libre devant ? (vrai, ou faux)
    const c = L.cars[i];
    for (let x = c.x + DX[c.d] * c.l, y = c.y + DY[c.d] * c.l; x >= 0 && y >= 0 && x < L.W && y < L.H; x += DX[c.d], y += DY[c.d]) if (L.cars.some((o, j) => lot[j] === 1 && j !== i && cells(o).some(p => p[0] === x && p[1] === y))) return false;
    return true;
  }
  // un passager monte dans la voiture de sa couleur la plus proche d'être pleine
  function board(L, m) { const c = +L.q[m.qi]; if (m.qi >= L.q.length) return false; let b = -1; m.sl.forEach((s, k) => { if (s[0] === c && (b < 0 || s[1] < m.sl[b][1])) b = k; }); if (b < 0) return false; m.qi++; if (!--m.sl[b][1]) m.sl.splice(b, 1); return true; }
  function solve(L, lot, sl, qi, S) {
    const seen = new Set(); let nodes = 0;
    const occ = new Int8Array(L.W * L.H).fill(-1); L.cars.forEach((c, i) => { if (lot[i] === 1) cells(c).forEach(([x, y]) => { occ[y * L.W + x] = i; }); });
    const free = i => { const c = L.cars[i]; for (let x = c.x + DX[c.d] * c.l, y = c.y + DY[c.d] * c.l; x >= 0 && y >= 0 && x < L.W && y < L.H; x += DX[c.d], y += DY[c.d]) if (occ[y * L.W + x] >= 0) return false; return true; };
    const go = m => {
      while (board(L, m)); if (m.qi >= L.q.length) return []; if (m.sl.length >= S || nodes++ > 5000) return null;
      const key = m.lot.join('') + m.sl.map(s => s.join('')).sort().join(); if (seen.has(key)) return null; seen.add(key);
      const f = []; m.lot.forEach((v, i) => { if (v === 1 && free(i)) { let p = L.q.indexOf(String(L.cars[i].c), m.qi); if (p < 0) p = 999; f.push([m.sl.some(s => s[0] === L.cars[i].c) ? p + 40 : p, i]); } }); f.sort((a, b) => a[0] - b[0]);
      for (const [, i] of f) { const c = L.cars[i], lo = m.lot.slice(); lo[i] = 0; cells(c).forEach(([x, y]) => { occ[y * L.W + x] = -1; }); const r = go({ lot: lo, sl: m.sl.map(s => s.slice()).concat([[c.c, SEATS[c.l]]]), qi: m.qi }); if (r) return [i].concat(r); cells(c).forEach(([x, y]) => { occ[y * L.W + x] = i; }); }
      return null;
    };
    return go({ lot: lot.slice(), sl: sl.map(s => s.slice()), qi });
  }
  const slotsOf = b => b.sl.filter(i => i >= 0 && b.n[i] < SEATS[b.L.cars[i].l]).map(i => [b.L.cars[i].c, SEATS[b.L.cars[i].l] - b.n[i]]);
  const plan = b => solve(b.L, b.lot, slotsOf(b), b.qi, b.sl.length);

  function fresh(s, idx, L) { return { L, idx, lot: L.cars.map(() => 1), sl: new Array(L.S).fill(-1), at: L.cars.map(() => 0), n: L.cars.map(() => 0), qi: 0, nb: 0, jam: 0, done: 0, id: ++s.nid, hint: null, hints: s.solo ? 3 : 1, plus: 1, mv: 0 }; }
  const DL = ['', 'facile', 'moyen', 'difficile'], level = (s, k, p) => { const d = !s.tour && p != null && !s.players[p].bot && DL[lvOf(s, p)] || s.diff, q = d === s.diff ? k : d + k; return s.lv[q] || (s.lv[q] = build(d, s.first + k, s.solo ? (s.first + k) * 31 + 5 : s.seed + k * 101)); };
  const free = (b, i) => b.lot[i] === 1 && clear(b.L, b.lot, i);

  function send(s, b, i, now) {
    if (b.done || b.jam || !Number.isInteger(i) || !free(b, i)) return false; const k = b.sl.indexOf(-1); if (k < 0) return false;
    b.lot[i] = 0; b.sl[k] = i; b.at[i] = now + ARR; b.hint = null; b.mv = now; return true;
  }
  /* un pas du parking : montée des passagers, départs, embouteillage, niveau fini */
  function run(s, b, now, who) {
    let ch = false; if (b.done || b.jam) return false;
    b.sl.forEach((i, k) => { if (i >= 0 && b.out && b.out[i] && now >= b.out[i]) { b.sl[k] = -1; b.lot[i] = 2; ch = true; } });
    if (b.qi < b.L.q.length && now >= b.nb) {
      const c = +b.L.q[b.qi]; let best = -1, coming = false;
      b.sl.forEach(i => { if (i < 0 || b.L.cars[i].c !== c || b.n[i] >= SEATS[b.L.cars[i].l]) return; if (now < b.at[i]) { coming = true; return; } const r = SEATS[b.L.cars[i].l] - b.n[i]; if (best < 0 || r < SEATS[b.L.cars[best].l] - b.n[best]) best = i; });
      if (best >= 0) { b.n[best]++; b.qi++; b.nb = now + GAP; b.last = best; if (s.tour && who >= 0) s.pts[who]++; if (b.n[best] === SEATS[b.L.cars[best].l]) (b.out = b.out || {})[best] = now + 380; ch = true; }
      else if (!coming && !b.sl.includes(-1) && !b.sl.some(i => b.out && b.out[i])) { b.jam = now + 2600; ch = true; }
    }
    if (b.qi >= b.L.q.length && !b.sl.some(i => i >= 0)) { b.done = now + 2300; ch = true; }
    return ch;
  }
  const settled = (b, now) => now >= b.nb && b.sl.every(i => i < 0 || (now >= b.at[i] && !(b.out && b.out[i]))) && !b.sl.some(i => i >= 0 && b.L.cars[i].c === +b.L.q[b.qi]);

  function finish(s, w) {
    s.over = true; fx(s, 'win');
    if (s.solo) { s.winners = [0]; s.msg = s.goal + ' niveau' + (s.goal > 1 ? 'x' : '') + ' en <b>' + U.fmtTime(s.t - s.t0) + '</b>' + (s.players[0].bot ? '' : '<br>Prochain : niveau ' + (s.first + s.goal + 1)); return; }
    if (w.length === s.players.length) s.draw = true; else s.winners = w;
    if (!s.tour) s.msg = s.goal > 1 ? 'Premier à vider ' + s.goal + ' parkings !' : 'Premier à vider son parking !';
  }

  registerGame({
    id: 'jam', name: 'Embouteillage', emoji: '🚕', color: '#4361ee',
    tag: 'Vide le parking dans le bon ordre', seats: { min: 1, max: 4 },
    options: [
      { key: 'diff', label: 'Difficulté', choices: [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']], def: 'facile' },
      { key: 'goal', label: 'Niveaux (à plusieurs)', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3' },
      { key: 'mode', label: 'À plusieurs', choices: [['course', 'Course'], ['tour', 'Chacun son tour']], def: 'course' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tranquilles'], ['2', 'Malins'], ['3', 'Rapides']], def: '2' },
      { key: 'vue', label: 'Vue', choices: [['3d', '3D'], ['2d', 'À plat (anciens téléphones)']], def: '3d' },
    ],
    rules: '<p>Touche une voiture : elle sort <b>tout droit, dans le sens de sa flèche</b>, si rien ne la bloque. Elle se gare en haut et les passagers <b>de sa couleur</b> montent, dans l\'ordre de la file. Pleine, elle s\'en va.</p>' +
      '<p>Le <b>bandeau blanc</b> montre la file, groupe par groupe : le grand carré est celui qui attend sa voiture, les suivants viennent après, avec leur nombre.</p>' +
      '<p>Attention, il y a peu de places ! Si elles sont toutes prises et que le premier de la file ne peut monter nulle part, c\'est l\'<b>embouteillage</b> 😱 et le niveau recommence.</p>' +
      '<p>💡 montre un bon coup, 🅿️ ajoute une place, 🔄 recommence le niveau.</p>' +
      '<p><b>Course</b> : mêmes parkings pour tous, le premier à les vider gagne. <b>Chacun son tour</b> : un seul parking, un point par passager que ta voiture fait monter, 5 points de moins si tu bloques tout. Sur un seul téléphone, on joue toujours comme ça. Seul : les niveaux s\'enchaînent sans fin et ta progression est gardée, tu arrêtes quand tu veux.</p>',
    init(players, o, now) {
      now = now || Date.now(); const solo = players.length === 1, diff = DIFF[o.diff] ? o.diff : 'facile';
      const s = { players, solo, diff, vue: o.vue === '2d' ? '2d' : '3d', goal: solo && !players[0].bot ? 1e9 : +o.goal || 3, lvl: o.lvl || '2', tour: !solo && (o.mode === 'tour' || !!o.$local && players.filter(p => !p.bot).length > 1), net: !o.$local, first: solo && !players[0].bot ? Store.get('jam_' + diff, 0) : 0, seed: 1 + U.rnd(1e6), nid: 0, lv: [], pts: players.map(() => 0), cl: players.map(() => 0), bt: players.map(() => 0), turn: -1, t: now, t0: now, over: false };
      s.b = (s.tour ? [0] : players).map((_, p) => fresh(s, 0, level(s, 0, p))); if (s.tour) { s.turn = U.rnd(players.length); s.lim = s.net ? now + 25000 : 0; }
      return s;
    },
    active: s => s.tour ? [s.turn] : s.players.map((_, i) => i),
    noTurnToast: () => true, noTurnCue: s => !s.tour,
    score: (s, p) => s.tour ? s.pts[p] : s.solo ? 'Niveau ' + (s.first + Math.min(s.goal, s.b[p].idx + 1)) : s.cl[p] + '/' + s.goal,
    rankOf: (s, p) => s.tour ? s.pts[p] : s.cl[p] * 1000 + s.b[p].qi / s.b[p].L.q.length * 900,
    act(s, p, a, now) {
      if (s.over || !a || (s.tour && (p !== s.turn || s.wait))) return false;
      const b = s.b[s.tour ? 0 : p]; if (!b || b.done || b.jam) return false;
      if (a.car != null) { if (!send(s, b, a.car, now)) return false; if (s.tour) s.wait = 1; return true; }
      if (a.re && !s.tour) { s.b[p] = Object.assign(fresh(s, b.idx, b.L), { hints: b.hints, plus: b.plus }); return true; }
      if (a.plus && b.plus > 0 && !s.tour && b.sl.length < 6) { b.plus--; b.sl.push(-1); return true; }
      if (a.hint && (b.hints > 0 || s.solo) && !s.tour) { if (!s.solo) b.hints--; const r = plan(b); b.hint = { i: r && r.length ? r[0] : -1, id: ++s.nid }; return true; }
      return false;
    },
    tick(s, now) {
      if (s.over) return false; s.t = now; let ch = false;
      s.b.forEach((b, p) => {
        const who = s.tour ? s.turn : p; ch = run(s, b, now, who) || ch;
        if (b.done && now >= b.done) {
          ch = true; const k = b.idx + 1; if (s.tour) s.cl[0] = k; else s.cl[p] = k;
          if (s.solo && !s.players[0].bot) Store.set('jam_' + s.diff, Math.max(Store.get('jam_' + s.diff, 0), s.first + k));
          if (k < s.goal) { s.b[p] = fresh(s, k, level(s, k, p)); s.bt[p] = 0; } else if (s.tour) { const m = Math.max(...s.pts); return finish(s, s.pts.map((v, i) => v === m ? i : -1).filter(i => i >= 0)); } else b.end = 1;
        } else if (b.jam && now >= b.jam) { ch = true; if (s.tour) s.pts[who] = Math.max(0, s.pts[who] - 5); s.b[p] = Object.assign(fresh(s, b.idx, b.L), { hints: b.hints, plus: s.tour ? 1 : b.plus }); s.bt[p] = 0; }
      });
      if (s.over) return true;
      if (!s.tour && s.b.some(b => b.end)) { finish(s, s.b.map((b, i) => b.end ? i : -1).filter(i => i >= 0)); return true; }
      const paceOf = p => ({ '1': 2700, '2': 1700, '3': 950 }[lvRob(s, p)] || 1700);
      if (s.tour) {
        const b = s.b[0]; if (b.done || b.jam) return ch;
        if (s.wait && settled(b, now) && b.qi < b.L.q.length) { s.wait = 0; s.turn = (s.turn + 1) % s.players.length; s.bt[s.turn] = 0; s.lim = s.net ? now + 25000 : 0; ch = true; }
        const late = s.lim && now > s.lim;
        if (!s.wait && (s.players[s.turn].bot || late)) { if (!s.bt[s.turn]) s.bt[s.turn] = now + 700 + paceOf(s.turn) * .35 * Math.random(); else if (now >= s.bt[s.turn] || late) { const r = plan(b), f = b.lot.map((v, i) => v === 1 && free(b, i) ? i : -1).filter(i => i >= 0), oops = { '1': .3, '2': .1 }[lvRob(s, s.turn)] || 0; const i = r && r.length && Math.random() >= oops ? r[0] : f.length ? U.choice(f) : -1; if (i >= 0 && send(s, b, i, now)) { s.wait = 1; ch = true; } } }
        return ch;
      }
      s.b.forEach((b, p) => {   // robots : ils suivent la solution, plus ou moins vite
        if (!s.players[p].bot || b.done || b.jam || now < s.bt[p]) return;
        if (!s.bt[p]) { s.bt[p] = now + 900 + Math.random() * paceOf(p); return; }
        s.bt[p] = now + paceOf(p) * (.7 + Math.random() * .7); if (b.sl.filter(i => i >= 0).length >= b.L.k) return;
        let i = b.L.sol.find(i => b.lot[i] === 1); if (i == null) return; if (!free(b, i)) { const r = plan(b); i = r && r.length ? r[0] : -1; }
        if (send(s, b, i, now)) ch = true;
      });
      return ch;
    },
    status(s, v) {
      if (s.over) return ''; const D = { facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile' }[s.diff];
      return s.tour ? turnStatus(s, v) : s.solo ? D + ' · niveau <b>' + (s.first + s.b[0].idx + 1) + '</b>' : D + ' · premier à vider <b>' + s.goal + '</b> parking' + (s.goal > 1 ? 's' : '');
    },
    render(root, s, v) { if (window.__JAM_RENDER) window.__JAM_RENDER(root, s, v); },
  });
  if (typeof window !== 'undefined') window.__JAM = { COL, NAMES, DX, DY, ARR, SEATS, build, solve, free, cells, plan };
})();
