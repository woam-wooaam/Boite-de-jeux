/* Mini-golf — 1 à 4 joueurs. 3 parcours de 6 trous (Jardin, Plage, Château) ou les 18 trous.
   Sable (freine), eau (+1 coup, retour au point de tir), glace (glisse), pentes, bumpers, obstacles mobiles.
   Les robots calculent la distance « à pied » jusqu'au trou (en contournant murs et eau), pas à vol d'oiseau. */
'use strict';
(function () {
  const W = 100, H = 160, BR = 2.3, HR = 4.2, MAXS = 190, DT = 1 / 60, MAXST = 6, STEPS = 900;
  // zones : [x, y, l, h, type, ax, ay]  s = sable, e = eau, g = glace, p = pente (accélération ax, ay)
  // movers : [x, y, l, h, dx, dy, période en pas]  bump : [x, y, r]
  const COURSES = {
    j: { name: 'Jardin', theme: 'jardin', holes: [
      { start: [50, 140], hole: [50, 30], par: 2, walls: [], zones: [[8, 64, 22, 26, 's'], [70, 92, 22, 22, 's']] },
      { start: [50, 142], hole: [50, 24], par: 2, walls: [[28, 76, 44, 9]] },
      { start: [18, 146], hole: [82, 20], par: 3, walls: [[0, 106, 66, 8], [34, 56, 66, 8]] },
      { start: [50, 146], hole: [50, 18], par: 3, walls: [[16, 104, 18, 14], [66, 104, 18, 14], [10, 34, 16, 10], [74, 34, 16, 10]], bump: [[50, 70, 6]] },
      { start: [16, 146], hole: [84, 146], par: 3, walls: [[40, 36, 20, 124]], zones: [[62, 70, 38, 22, 'p', 0, 36]] },
      { start: [50, 148], hole: [50, 16], par: 3, walls: [[0, 92, 40, 7], [60, 92, 40, 7], [22, 46, 56, 7], [0, 46, 6, 7], [94, 46, 6, 7]] },
    ] },
    p: { name: 'Plage', theme: 'plage', holes: [
      { start: [50, 146], hole: [50, 26], par: 2, walls: [], zones: [[30, 72, 40, 22, 'e'], [0, 40, 36, 8, 's'], [64, 40, 36, 8, 's']] },
      { start: [20, 146], hole: [80, 24], par: 3, walls: [[38, 80, 2, 16], [60, 80, 2, 16]], zones: [[0, 80, 38, 16, 'e'], [62, 80, 38, 16, 'e'], [62, 34, 30, 12, 's']] },
      { start: [50, 148], hole: [50, 22], par: 3, walls: [], zones: [[0, 60, 100, 44, 'p', 0, 46], [28, 32, 12, 10, 's'], [60, 32, 12, 10, 's']], bump: [[50, 82, 5]] },
      { start: [20, 142], hole: [72, 22], par: 3, walls: [[0, 0, 44, 104]], zones: [[84, 120, 16, 40, 'e'], [44, 52, 22, 14, 's']] },
      { start: [50, 148], hole: [50, 36], par: 3, walls: [], zones: [[25, 18, 50, 8, 'e'], [25, 18, 8, 42, 'e'], [67, 18, 8, 42, 'e']], bump: [[30, 102, 5], [70, 102, 5], [50, 78, 5]] },
      { start: [15, 148], hole: [22, 18], par: 4, walls: [[0, 118, 68, 6], [32, 78, 68, 6], [0, 38, 68, 6]], zones: [[44, 90, 24, 14, 'e'], [0, 46, 18, 18, 's'], [74, 128, 26, 14, 's']] },
    ] },
    c: { name: 'Château', theme: 'chateau', holes: [
      { start: [50, 145], hole: [50, 30], par: 2, walls: [[0, 80, 38, 8], [62, 80, 38, 8]], movers: [[38, 80, 24, 8, 24, 0, 190]] },
      { start: [50, 148], hole: [82, 18], par: 3, walls: [[0, 34, 72, 6], [66, 6, 6, 28]], zones: [[0, 40, 100, 80, 'g']], bump: [[30, 92, 5], [68, 72, 5], [42, 56, 5], [86, 60, 4]] },
      { start: [50, 148], hole: [36, 18], par: 3, walls: [[0, 0, 28, 160], [72, 0, 28, 160], [28, 32, 24, 6]], movers: [[28, 104, 22, 8, 22, 0, 150], [50, 66, 22, 8, -22, 0, 176]] },
      { start: [50, 148], hole: [50, 80], par: 3, walls: [[20, 52, 6, 60], [74, 52, 6, 60], [20, 106, 60, 6]], zones: [[26, 52, 48, 18, 'p', 0, 40], [0, 120, 100, 20, 'g']] },
      { start: [50, 148], hole: [50, 18], par: 3, walls: [[0, 30, 30, 6], [70, 30, 30, 6]], bump: [[26, 116, 5], [50, 104, 5], [74, 116, 5], [38, 80, 5], [62, 80, 5], [24, 52, 5], [76, 52, 5]] },
      { start: [50, 150], hole: [50, 22], par: 4, walls: [[20, 112, 60, 6]], zones: [[0, 60, 42, 14, 'e'], [58, 60, 42, 14, 'e'], [0, 78, 100, 30, 'g']], movers: [[42, 50, 16, 6, 20, 0, 200]], bump: [[25, 36, 5], [75, 36, 5]] },
    ] },
  };
  const ALL = [].concat(...['j', 'p', 'c'].map(k => COURSES[k].holes.map((h, i) => Object.assign(h, { id: k + i, theme: COURSES[k].theme, course: COURSES[k].name }))));
  ALL.forEach(h => { h.walls = h.walls || []; h.zones = h.zones || []; h.movers = h.movers || []; h.bump = h.bump || []; });
  const holesOf = (c) => c === 't' ? ALL : ALL.filter(h => h.id[0] === (COURSES[c] ? c : 'j'));
  const holeOf = (s) => ALL.find(h => h.id === s.ids[Math.min(s.h, s.ids.length - 1)]);

  // position d'un obstacle mobile au pas t
  function moverAt(m, t) {
    const ph = Math.sin(2 * Math.PI * t / m[6]), dv = Math.cos(2 * Math.PI * t / m[6]) * 2 * Math.PI / m[6] / DT;
    return [m[0] + m[4] * ph, m[1] + m[5] * ph, m[2], m[3], m[4] * dv, m[5] * dv];
  }
  function rectHit(b, x, y, w, h, mvx, mvy) {
    if (b.x < x - BR || b.x > x + w + BR || b.y < y - BR || b.y > y + h + BR) return;   // loin du mur : rien à faire
    const cx = b.x < x ? x : b.x > x + w ? x + w : b.x, cy = b.y < y ? y : b.y > y + h ? y + h : b.y;
    const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d >= BR) return;
    let nx, ny;
    if (d > 1e-6) { nx = dx / d; ny = dy / d; }
    else { const o = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]; nx = o[1]; ny = o[2]; }
    b.x = cx + nx * BR; b.y = cy + ny * BR;
    const rvx = b.vx - mvx, rvy = b.vy - mvy, vn = rvx * nx + rvy * ny;
    if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; b.hit = 1; }
  }
  // un pas de physique ; t = pas courant (obstacles mobiles). Renvoie vrai quand la balle est arrêtée, dans le trou ou dans l'eau.
  function simStep(b, hl, t) {
    let fr = 1, ax = 0, ay = 0, slope = false;
    const zs = hl.zones;
    for (let zi = 0; zi < zs.length; zi++) {
      const z = zs[zi];
      if (b.x < z[0] || b.x > z[0] + z[2] || b.y < z[1] || b.y > z[1] + z[3]) continue;
      if (z[4] === 's') fr = 3.4;
      else if (z[4] === 'g') fr = 0.28;
      else if (z[4] === 'p') { ax += z[5]; ay += z[6]; slope = true; }
      else if (z[4] === 'e') { b.water = 1; b.vx = b.vy = 0; return true; }
    }
    b.vx += ax * DT; b.vy += ay * DT;
    const px = b.x, py = b.y;
    b.x += b.vx * DT; b.y += b.vy * DT;
    const sp = Math.hypot(b.vx, b.vy);
    const dec = Math.max(0, sp - (sp * 1.1 + 14) * fr * DT);
    if (sp > 0) { b.vx *= dec / sp; b.vy *= dec / sp; }
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.8; b.hit = 1; }
    if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * 0.8; b.hit = 1; }
    if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy) * 0.8; b.hit = 1; }
    if (b.y > H - BR) { b.y = H - BR; b.vy = -Math.abs(b.vy) * 0.8; b.hit = 1; }
    const ws = hl.walls;
    for (let wi = 0; wi < ws.length; wi++) { const w = ws[wi]; rectHit(b, w[0], w[1], w[2], w[3], 0, 0); }
    for (let mi = 0; mi < hl.movers.length; mi++) { const r = moverAt(hl.movers[mi], t); rectHit(b, r[0], r[1], r[2], r[3], r[4], r[5]); }
    const bs = hl.bump;
    for (let i = 0; i < bs.length; i++) {
      const q = bs[i], dx = b.x - q[0], dy = b.y - q[1], R = q[2] + BR;
      if (dx > R || dx < -R || dy > R || dy < -R) continue;
      const d = Math.hypot(dx, dy);
      if (d >= R || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d; b.x = q[0] + nx * R; b.y = q[1] + ny * R;
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= 2.25 * vn * nx; b.vy -= 2.25 * vn * ny; const s2 = Math.hypot(b.vx, b.vy); if (s2 < 45) { b.vx += nx * (45 - s2); b.vy += ny * (45 - s2); } b.bump = i + 1; }
    }
    const hd = Math.hypot(b.x - hl.hole[0], b.y - hl.hole[1]);
    if (hd < (b.hr || HR) && Math.hypot(b.vx, b.vy) < 105) { b.in = true; b.x = hl.hole[0]; b.y = hl.hole[1]; b.vx = b.vy = 0; return true; }
    if (hd < (b.hr || HR)) { b.vx += (hl.hole[0] - b.x) * 40 * DT; b.vy += (hl.hole[1] - b.y) * 40 * DT; }
    const v2 = Math.hypot(b.vx, b.vy);
    if (slope) return v2 < 1.5 && Math.hypot(b.x - px, b.y - py) < 0.02;
    return v2 < 1.5;
  }
  function simulate(x, y, vx, vy, hl, t0) {
    const b = { x, y, vx, vy };
    for (let k = 0; k < STEPS; k++) if (simStep(b, hl, t0 + k)) break;
    return b;
  }

  /* ---------- IA : distance « à pied » jusqu'au trou (Dijkstra sur une grille, murs et eau contournés) ---------- */
  const FIELD = {};
  function field(hl) {
    if (FIELD[hl.id]) return FIELD[hl.id];
    const G = 1, NX = W / G, NY = H / G, D = new Float32Array(NX * NY).fill(Infinity), block = new Uint8Array(NX * NY);
    const inflate = BR + 0.4;
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) {
      const x = (i + 0.5) * G, y = (j + 0.5) * G; let bl = x < BR || x > W - BR || y < BR || y > H - BR;
      for (const w of hl.walls) if (x > w[0] - inflate && x < w[0] + w[2] + inflate && y > w[1] - inflate && y < w[1] + w[3] + inflate) bl = true;
      for (const z of hl.zones) if (z[4] === 'e' && x > z[0] - 1 && x < z[0] + z[2] + 1 && y > z[1] - 1 && y < z[1] + z[3] + 1) bl = true;
      for (const q of hl.bump) if (Math.hypot(x - q[0], y - q[1]) < q[2] + BR) bl = true;
      block[j * NX + i] = bl ? 1 : 0;
    }
    // file de priorité simple (tas binaire)
    const heap = [], push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    const hi = Math.floor(hl.hole[0] / G), hj = Math.floor(hl.hole[1] / G);
    D[hj * NX + hi] = 0; push(0, hj * NX + hi);
    const NB = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
    while (heap.length) {
      const [d, k] = pop(); if (d > D[k]) continue;
      const i = k % NX, j = (k - i) / NX;
      for (const [di, dj, c] of NB) {
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= NX || jj >= NY) continue;
        const kk = jj * NX + ii; if (block[kk]) continue;
        let cost = c * G;
        for (const z of hl.zones) if (z[4] === 's' && ii >= z[0] && ii <= z[0] + z[2] && jj >= z[1] && jj <= z[1] + z[3]) cost *= 1.6;
        if (d + cost < D[kk]) { D[kk] = d + cost; push(D[kk], kk); }
      }
    }
    const at = (x, y) => {
      const i = U.clamp(Math.floor(x / G), 0, NX - 1), j = U.clamp(Math.floor(y / G), 0, NY - 1);
      let best = D[j * NX + i];
      if (best === Infinity) for (let r = 1; r <= 4 && best === Infinity; r++) for (let a = -r; a <= r; a++) for (const [ii, jj] of [[i + a, j - r], [i + a, j + r], [i - r, j + a], [i + r, j + a]]) if (ii >= 0 && jj >= 0 && ii < NX && jj < NY) best = Math.min(best, D[jj * NX + ii] + r);
      return best === Infinity ? 400 : best;
    };
    return (FIELD[hl.id] = { at });
  }
  // note d'un coup (plus petit = meilleur)
  function rate(r, hl, F, from) {
    if (r.in) return -100;
    if (r.water) return F.at(from[0], from[1]) + 45;
    let d = F.at(r.x, r.y);
    for (const z of hl.zones) if (z[4] === 's' && r.x >= z[0] && r.x <= z[0] + z[2] && r.y >= z[1] && r.y <= z[1] + z[3]) d += 5;
    // une balle tout près d'un mur est plus difficile à jouer
    if (d < 400) { const s2 = { x: r.x, y: r.y, vx: 0, vy: 0 }; for (const w of hl.walls) { const cx = U.clamp(s2.x, w[0], w[0] + w[2]), cy = U.clamp(s2.y, w[1], w[1] + w[3]); if (Math.hypot(s2.x - cx, s2.y - cy) < BR + 0.8) { d += 2; break; } } }
    return d;
  }
  const BOT = {
    '1': { ang: 0.085, pw: 0.11, refine: 0, robust: 0 },
    '2': { ang: 0.045, pw: 0.07, refine: 1, robust: 0 },
    '3': { ang: 0.026, pw: 0.04, refine: 1, robust: 4 },
    '4': { ang: 0.01, pw: 0.018, refine: 2, robust: 8 },
  };
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.5;
  function bestShot(s, p, now) {
    const hl = holeOf(s), b = s.balls[p], F = field(hl), L = BOT[s.lvl] || BOT['2'];
    const t0 = ptOf(s, now), from = [b.x, b.y];
    const ev = (ang, pw) => rate(simulate(b.x, b.y, Math.cos(ang) * pw * MAXS, Math.sin(ang) * pw * MAXS, hl, t0), hl, F, from);
    let cand = [];
    const qk = s.race ? 1 : 0;   // en course, les robots calculent moins : le jeu ne doit jamais se figer
    for (let a = 0; a < 360; a += qk ? 9 : 4) for (let pw = 0.12; pw <= 1.001; pw += qk ? 0.17 : 0.11) {
      const ang = a * Math.PI / 180; cand.push([ev(ang, pw), ang, pw]);
    }
    cand.sort((x, y) => x[0] - y[0]);
    cand = cand.slice(0, qk ? 2 : L.refine > 1 ? 8 : 6);
    if (L.refine) {
      const fine = [], st = L.refine > 1 ? 0.5 : 1, sp = L.refine > 1 ? 0.015 : 0.03;
      cand.forEach(([, a0, p0]) => {
        for (let da = -2; da <= 2.001; da += st) for (let dp = -0.06; dp <= 0.061; dp += sp) {
          const ang = a0 + da * Math.PI / 180, pw = U.clamp(p0 + dp, 0.05, 1); fine.push([ev(ang, pw), ang, pw]);
        }
      });
      cand = cand.concat(fine).sort((x, y) => x[0] - y[0]).slice(0, 10);
    }
    // les meilleurs robots préfèrent un coup qui reste bon même légèrement raté
    if (L.robust && !qk) {
      const sig = Math.max(L.ang, 0.02), sp = Math.max(L.pw, 0.03);
      cand = cand.slice(0, 6).map(c => {
        let tot = c[0];
        for (let k = 0; k < L.robust; k++) tot += ev(c[1] + gauss() * sig, U.clamp(c[2] * (1 + gauss() * sp), 0.05, 1));
        return [tot / (L.robust + 1), c[1], c[2]];
      }).sort((x, y) => x[0] - y[0]);
    }
    return { ang: cand[0][1], pw: cand[0][2] };
  }
  const ptOf = (s, now) => (now - s.t0) * 60 / 1000;

  function nextTurn(s) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) { const q = (s.turn + k) % n; if (!s.balls[q].in) { s.turn = q; return true; } }
    return false;
  }
  function startHole(s) {
    const hl = holeOf(s);
    s.balls = s.players.map(() => ({ x: hl.start[0], y: hl.start[1], vx: 0, vy: 0, in: false }));
    s.strokes.forEach(st => st.push(0));
    s.turn = s.h % s.players.length; s.phase = 'aim'; s.nextAt = 0; s.lastIn = null; s.splash = null;
  }

  /* ---------- course : tout le monde tire en même temps, la première balle dans le trou marque ----------
     Balles : r = roule, at = moment où elle peut rejouer, far = distance qui reste (pour départager). Les balles se traversent. */
  const RACE = ['j1', 'j2', 'j3', 'j4', 'j5', 'p1', 'p2', 'p4', 'c0', 'c1', 'c4'];
  const lane = (s, i) => (i - (s.players.length - 1) / 2) * 6;      // départ côte à côte
  function raceHole(s, now) {
    s.h = (s.h == null ? -1 : s.h) + 1; if (s.h >= s.ids.length) s.ids.push(...U.shuffle(RACE.filter(id => id !== s.ids[s.ids.length - 1])));
    const hl = holeOf(s), F = field(hl);
    s.balls = s.players.map((_, i) => { const x = U.clamp(hl.start[0] + lane(s, i), BR + .5, W - BR - .5); return { x, y: hl.start[1], vx: 0, vy: 0, in: false, r: 0, n: 0, hr: lvMix(s, i, 6.6, 0, 0), at: now + 2600, far: Math.round(F.at(x, hl.start[1])) }; });
    s.turn = -1; s.phase = 'race'; s.go = now + 2600; s.nextAt = 0; s.rollT = Math.floor(ptOf(s, now)); s.lastIn = null; s.splash = null; s.firstIn = -1;
  }
  function raceTick(s, now) {
    if (s.nextAt) {
      if (now < s.nextAt) return false;
      const best = Math.max(...s.won); if (best >= s.goal) { s.over = true; s.winners = s.players.map((_, i) => i).filter(i => s.won[i] === best); s.msg = '<b>' + best + '</b> trou' + (best > 1 ? 's' : '') + ' gagné' + (best > 1 ? 's' : ''); return true; }
      raceHole(s, now); return true;
    }
    if (!s.gone && now >= s.go) { s.gone = s.h + 1; fx(s, 'go'); }
    const hl = holeOf(s), to = Math.floor(ptOf(s, now)); let ch = false;
    if (to - s.rollT > 20) s.rollT = to - 20;
    for (; s.rollT < to; s.rollT++) s.balls.forEach((b, p) => {
      if (!b.r || s.firstIn >= 0) return; ch = true; b.hit = b.bump = 0;
      const stop = simStep(b, hl, s.rollT); b.steps++;
      if (b.bump) { s.bumpN++; s.bumpAt = { i: b.bump - 1, n: s.bumpN }; fx(s, 'pew'); } else if (b.hit && b.steps % 3 === 0) fx(s, 'flip');
      if (!stop && b.steps < STEPS) return;
      b.r = 0; b.vx = b.vy = 0; b.at = now + 150;
      if (b.water) { b.water = 0; s.splash = { x: b.x, y: b.y, n: (s.splash ? s.splash.n : 0) + 1 }; b.x = b.sx; b.y = b.sy; b.at = now + 1500; fx(s, 'splash'); }
      if (b.in) { s.firstIn = p; s.won[p]++; b.far = 0; s.lastIn = { p, n: b.n, k: (s.inN = (s.inN || 0) + 1) }; s.gone = 0; s.nextAt = now + 2600; fx(s, 'win'); s.balls.forEach(q => { if (!q.in) { q.r = 0; q.vx = q.vy = 0; } }); }
      else b.far = Math.round(field(hl).at(b.x, b.y));
    });
    s.clk = now; return ch || now - (s.pulse || 0) > 400 && !!(s.pulse = now);
  }

  registerGame({
    id: 'golf', name: 'Mini-golf', emoji: '⛳', color: '#52b788', lowWins: true,
    tag: '3 parcours : jardin, plage et château', seats: { min: 1, max: 4 },
    options: [
      { key: 'course', label: 'Parcours', choices: [['j', '🌳 Jardin'], ['p', '🏖️ Plage'], ['c', '🏰 Château'], ['t', '🏆 18 trous']], def: 'j' },
      { key: 'race', label: 'Règle', choices: [['0', 'Chacun son tour, le moins de coups'], ['1', '🏁 Course : tous en même temps']], def: '0' },
      { key: 'lvl', label: 'Force des robots', choices: [['1', 'Débutants'], ['2', 'Amateurs'], ['3', 'Bons'], ['4', 'Champions']], def: '2' },
    ],
    rules: '<p>À ton tour, <b>tire ton doigt en arrière</b> depuis n\'importe où sur le parcours (comme un lance-pierre) puis lâche : plus tu tires loin, plus c\'est fort.</p>' +
      '<p>Mets la balle dans le trou en un minimum de coups (6 maximum par trou). Le plus petit total gagne !</p>' +
      '<p>🏖️ <b>Sable</b> : la balle freine fort. 💧 <b>Eau</b> : +1 coup et retour à l\'endroit du tir. ❄️ <b>Glace</b> : ça glisse ! ➜ <b>Pentes</b> : la balle est entraînée dans le sens des flèches. 🔴 <b>Bumpers</b> : ils renvoient la balle plus fort. 🪵 Certains obstacles <b>bougent</b> : choisis le bon moment.</p>' +
      '<p>🏁 <b>Course</b> : tout le monde tire en même temps, autant de fois qu\'il veut. La première balle dans le trou marque un point ; premier à 3 trous ! L\'eau te fait perdre du temps.</p>' +
      '<p>Parcours : 🌳 Jardin (facile), 🏖️ Plage (moyen), 🏰 Château (difficile), ou les 18 trous d\'affilée.</p>',
    init(players, o, now) {
      const s = { players, ids: holesOf(o.course || 'j').map(h => h.id), h: 0, strokes: players.map(() => []), lvl: o.lvl || '2', over: false, solo: players.length === 1, t0: now, bumpN: 0 };
      if (o.race === '1' && players.length > 1) { s.race = 1; s.goal = +o.goal || 3; s.won = players.map(() => 0); s.h = null; s.ids = U.shuffle(RACE.slice()); raceHole(s, now); return s; }
      startHole(s);
      return s;
    },
    waiting: s => s.race ? s.nextAt ? [] : s.balls.map((b, i) => !b.r && !b.in && (s.clk || 0) > b.at + 700 ? i : -1).filter(i => i >= 0) : s.phase === 'aim' ? [s.turn] : [],
    active: s => s.race ? s.players.map((_, i) => i) : [s.turn],
    noTurnCue: s => !!s.race,
    rankOf: (s, p) => s.race ? s.won[p] * 1000 - s.balls[p].far : -s.strokes[p].reduce((a, b) => a + b, 0),
    botDelay: 900,
    score: (s, p) => s.race ? s.won[p] : s.strokes[p].reduce((a, b) => a + b, 0),
    act(s, p, a, now) {
      if (s.over || !a || a.vx == null) return false;
      const R = s.race && s.balls[p]; if (R ? s.nextAt || R.r || R.in || now < R.at - 120 : s.phase !== 'aim' || p !== s.turn) return false;
      let vx = +a.vx, vy = +a.vy; const sp = Math.hypot(vx, vy);
      if (!(sp > 3)) return false;
      if (sp > MAXS) { vx *= MAXS / sp; vy *= MAXS / sp; }
      const b = s.balls[p]; b.vx = vx; b.vy = vy; b.sx = b.x; b.sy = b.y;
      if (R) { b.r = 1; b.n++; b.steps = 0; fx(s, 'tap'); return true; }
      s.strokes[p][s.h]++; s.phase = 'roll'; s.rollT = ptOf(s, now || Date.now()); fx(s, 'tap');
      return true;
    },
    tick(s, now) {
      if (s.race) return s.over ? false : raceTick(s, now);
      if (s.phase === 'between') {
        if (now < s.nextAt) return false;
        s.h++;
        if (s.h >= s.ids.length) {
          s.over = true;
          const tot = s.players.map((_, i) => s.strokes[i].reduce((a, b) => a + b, 0)), best = Math.min(...tot);
          const w = s.players.map((_, i) => i).filter(i => tot[i] === best);
          const par = s.ids.reduce((a, id) => a + ALL.find(h => h.id === id).par, 0);
          if (s.solo) { s.winners = [0]; const d = tot[0] - par; s.msg = '<b>' + tot[0] + '</b> coups (par ' + par + ', ' + (d === 0 ? 'pile le par !' : d < 0 ? d + ' sous le par !' : '+' + d) + ')'; }
          else if (w.length > 1) s.draw = true; else s.winners = w;
          return true;
        }
        startHole(s); return true;
      }
      if (s.phase !== 'roll') return false;
      const b = s.balls[s.turn], hl = holeOf(s);
      let stopped = false; b.hit = 0; b.bump = 0;
      for (let k = 0; k < 3 && !stopped; k++) { stopped = simStep(b, hl, s.rollT); s.rollT++; }
      if (b.bump) { s.bumpN++; s.bumpAt = { i: b.bump - 1, n: s.bumpN }; fx(s, 'pew'); }
      else if (b.hit) fx(s, 'flip');
      if (!stopped) return true;
      b.vx = b.vy = 0;
      const p = s.turn;
      if (b.water) {
        b.water = 0; s.splash = { x: b.x, y: b.y, n: (s.splash ? s.splash.n : 0) + 1 };
        b.x = b.sx; b.y = b.sy; s.strokes[p][s.h]++; fx(s, 'bad');
      }
      if (b.in) { fx(s, s.strokes[p][s.h] === 1 ? 'win' : 'good'); s.lastIn = { p, n: s.strokes[p][s.h], k: (s.lastIn ? s.lastIn.k : 0) + 1 }; }
      else if (s.strokes[p][s.h] >= MAXST) { s.strokes[p][s.h] = MAXST; b.in = true; b.x = hl.hole[0]; b.y = hl.hole[1]; s.lastIn = { p, n: MAXST, max: true, k: (s.lastIn ? s.lastIn.k : 0) + 1 }; }
      if (!nextTurn(s)) { s.phase = 'between'; s.nextAt = now + 3800; return true; }
      s.phase = 'aim';
      return true;
    },
    bot(s, p, now) {
      const L = BOT[s.lvl] || BOT['2'], sh = bestShot(s, p, now || Date.now());
      const ang = sh.ang + gauss() * L.ang, pw = U.clamp(sh.pw * (1 + gauss() * L.pw), 0.05, 1);
      return { vx: Math.cos(ang) * pw * MAXS, vy: Math.sin(ang) * pw * MAXS };
    },
    status(s, v) {
      if (s.over) return '';
      const hl = holeOf(s);
      if (s.race) return s.firstIn >= 0 ? '⛳ <b>' + U.esc(s.players[s.firstIn].name) + '</b> gagne le trou !' : '🏁 Trou <b>' + (s.h + 1) + '</b> · premier à <b>' + s.goal + '</b>';
      let t = (s.ids.length > 6 ? hl.course + ' · ' : '') + 'Trou <b>' + (s.h + 1) + '/' + s.ids.length + '</b> · par ' + hl.par;
      if (s.phase === 'between') return t + ' · ⛳ trou terminé !';
      if (s.lastIn && s.phase === 'aim' && s.lastIn.p !== s.turn) {
        const L = s.lastIn; t += ' · ' + U.esc(s.players[L.p].name) + (L.max ? ' : 6 coups max' : ' : dans le trou en ' + L.n + ' !');
      }
      return t + '<br>' + turnStatus(s, v, '(coup ' + (s.strokes[s.turn][s.h] + 1) + ')');
    },
    render(root, s, v) { golfRender(root, s, v); },
  });

  /* ======================= RENDU ======================= */
  const S = 6;   // pixels par unité
  const TH = {
    jardin: { g1: '#5cb85c', g2: '#52ad52', wall: 'wood', flag: '#ff4d6d', deco: ['🌷', '🌼', '🍄', '🌻'] },
    plage: { g1: '#86d27a', g2: '#79c66c', wall: 'bamboo', flag: '#ffb703', deco: ['🐚', '⭐', '🦀', '🌴'] },
    chateau: { g1: '#468f4f', g2: '#3e8447', wall: 'stone', flag: '#4361ee', deco: ['🛡️', '👑', '🗝️', '🕯️'] },
  };
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function seeded(seed) { let a = 0; for (const ch of seed) a = (a * 31 + ch.charCodeAt(0)) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // mur fin (bordure) selon le thème
  function paintWall(c, kind, x, y, w, h) {
    c.fillStyle = '#0000003a'; rr(c, x + 0.7, y + 1.1, w, h, 1); c.fill();
    const horiz = w >= h, L = horiz ? w : h;
    if (kind === 'wood') {
      c.fillStyle = '#a5652f'; rr(c, x, y, w, h, 1); c.fill();
      c.fillStyle = '#c98b53'; c.fillRect(x + 0.3, y + 0.3, horiz ? w - 0.6 : 0.9, horiz ? 0.9 : h - 0.6);
      c.fillStyle = '#6e3f1b55'; c.fillRect(horiz ? x + 0.3 : x + w - 1, horiz ? y + h - 1 : y + 0.3, horiz ? w - 0.6 : 0.7, horiz ? 0.7 : h - 0.6);
      c.strokeStyle = '#6e3f1b'; c.lineWidth = 0.28;
      for (let k = 9; k < L - 2; k += 9) { c.beginPath(); if (horiz) { c.moveTo(x + k, y + 0.4); c.lineTo(x + k, y + h - 0.4); } else { c.moveTo(x + 0.4, y + k); c.lineTo(x + w - 0.4, y + k); } c.stroke(); }
      c.fillStyle = '#5a3416'; for (let k = 4.5; k < L - 1; k += 9) { const cx = horiz ? x + k : x + w / 2, cy = horiz ? y + h / 2 : y + k; c.beginPath(); c.arc(cx, cy, 0.35, 0, 7); c.fill(); }
    } else if (kind === 'bamboo') {
      c.fillStyle = '#d9b45c'; rr(c, x, y, w, h, Math.min(w, h) / 2); c.fill();
      c.fillStyle = '#f2d98f'; c.fillRect(horiz ? x + 1 : x + w * 0.25, horiz ? y + h * 0.22 : y + 1, horiz ? w - 2 : Math.min(1, w * 0.25), horiz ? Math.min(1, h * 0.25) : h - 2);
      c.strokeStyle = '#9f7a2c'; c.lineWidth = 0.7;
      for (let k = 7; k < L - 2; k += 7) { c.beginPath(); if (horiz) { c.moveTo(x + k, y); c.lineTo(x + k, y + h); } else { c.moveTo(x, y + k); c.lineTo(x + w, y + k); } c.stroke(); }
    } else {
      c.fillStyle = '#9d9da8'; rr(c, x, y, w, h, 0.6); c.fill();
      c.save(); rr(c, x, y, w, h, 0.6); c.clip();
      c.strokeStyle = '#6c6c78'; c.lineWidth = 0.32;
      for (let yy = y, row = 0; yy < y + h; yy += 3.2, row++) {
        c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w, yy); c.stroke();
        for (let xx = x + (row % 2 ? 3 : 0); xx < x + w; xx += 6) { c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy + 3.2); c.stroke(); }
      }
      c.fillStyle = '#ffffff22'; c.fillRect(x, y, w, 0.8);
      c.restore();
    }
  }
  // grand bloc (hors parcours) : haie, dune ou rempart
  function paintBlock(c, th, x, y, w, h, R) {
    c.fillStyle = '#00000040'; rr(c, x + 0.8, y + 1.3, w, h, 3); c.fill();
    if (th.wall === 'wood') {
      c.fillStyle = '#2f7d32'; rr(c, x, y, w, h, 3); c.fill();
      c.fillStyle = '#3d9a41';
      for (let k = 0; k < (w * h) / 14; k++) { c.beginPath(); c.arc(x + 1.5 + R() * (w - 3), y + 1.5 + R() * (h - 3), 1.2 + R() * 1.6, 0, 7); c.fill(); }
      c.fillStyle = '#56b85a'; for (let k = 0; k < (w * h) / 40; k++) { c.beginPath(); c.arc(x + 1.5 + R() * (w - 3), y + 1.5 + R() * (h - 3), 0.6 + R() * 0.8, 0, 7); c.fill(); }
    } else if (th.wall === 'bamboo') {
      c.fillStyle = '#f1dca6'; rr(c, x, y, w, h, 4); c.fill(); c.strokeStyle = '#d6bb7c'; c.lineWidth = 0.8; c.stroke();
      c.fillStyle = '#e2c98c'; for (let k = 0; k < (w * h) / 10; k++) c.fillRect(x + 1 + R() * (w - 2), y + 1 + R() * (h - 2), 0.35, 0.35);
    } else {
      paintWall(c, 'stone', x, y, w, h);
      c.fillStyle = '#7d7d88'; for (let xx = x + 1; xx < x + w - 2; xx += 5) c.fillRect(xx, y - 0.01, 2.5, 1.4);
    }
    // décor
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const n = Math.max(1, Math.floor((w * h) / 380));
    for (let k = 0; k < n; k++) {
      const e = th.deco[Math.floor(R() * th.deco.length)], sz = Math.min(w, h, 12) * (0.5 + R() * 0.35);
      c.font = sz + 'px sans-serif'; c.fillText(e, x + sz / 2 + R() * Math.max(0, w - sz), y + sz / 2 + R() * Math.max(0, h - sz));
    }
  }
  const BIG = (w) => Math.min(w[2], w[3]) > 12;
  function staticLayer(hl) {
    const cv = document.createElement('canvas'); cv.width = W * S; cv.height = H * S;
    const c = cv.getContext('2d'), th = TH[hl.theme], R = seeded(hl.id);
    c.scale(S, S);
    // gazon tondu en bandes
    c.fillStyle = th.g1; c.fillRect(0, 0, W, H);
    c.save(); c.translate(W / 2, H / 2); c.rotate(-0.5); c.fillStyle = th.g2;
    for (let k = -120; k < 120; k += 16) c.fillRect(k, -130, 8, 260);
    c.restore();
    for (let k = 0; k < 900; k++) { c.fillStyle = R() < 0.5 ? '#ffffff12' : '#0000000f'; c.fillRect(R() * W, R() * H, 0.5, 0.5); }
    const vg = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, 110); vg.addColorStop(0, '#0000'); vg.addColorStop(1, '#0000002a'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    // zones
    hl.zones.forEach(z => {
      const [x, y, w, h, t] = z;
      if (t === 's') {
        c.fillStyle = '#d8bd7f'; rr(c, x, y, w, h, 4); c.fill();
        c.fillStyle = '#ecd6a2'; rr(c, x + 0.7, y + 0.9, w - 1.4, h - 1.6, 3.5); c.fill();
        for (let k = 0; k < w * h / 3; k++) { c.fillStyle = R() < 0.5 ? '#c7a465' : '#fff4d6'; c.fillRect(x + 1 + R() * (w - 2), y + 1 + R() * (h - 2), 0.35, 0.35); }
      } else if (t === 'g') {
        c.fillStyle = '#d9f1fc'; rr(c, x, y, w, h, 3); c.fill(); c.strokeStyle = '#a3d5ec'; c.lineWidth = 0.6; c.stroke();
        c.save(); rr(c, x, y, w, h, 3); c.clip(); c.strokeStyle = '#ffffffcc'; c.lineWidth = 0.5;
        for (let k = 0; k < w * h / 90; k++) { const sx = x + R() * w, sy = y + R() * h, l = 3 + R() * 6; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + l, sy - l * 0.6); c.stroke(); }
        c.restore();
      } else if (t === 'e') {
        c.fillStyle = '#c8b27a'; rr(c, x - 0.8, y - 0.8, w + 1.6, h + 1.6, 4); c.fill();
        const g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, '#2f9fd8'); g.addColorStop(1, '#1c6fa6');
        c.fillStyle = g; rr(c, x, y, w, h, 3.5); c.fill();
      } else if (t === 'p') {
        const ang = Math.atan2(z[6], z[5]), g = c.createLinearGradient(x + w / 2 - Math.cos(ang) * w / 2, y + h / 2 - Math.sin(ang) * h / 2, x + w / 2 + Math.cos(ang) * w / 2, y + h / 2 + Math.sin(ang) * h / 2);
        g.addColorStop(0, '#ffffff22'); g.addColorStop(1, '#00000026'); c.fillStyle = g; rr(c, x, y, w, h, 2); c.fill();
        c.setLineDash([1.5, 1.2]); c.strokeStyle = '#ffffff40'; c.lineWidth = 0.4; c.stroke(); c.setLineDash([]);
      }
    });
    // départ
    c.fillStyle = '#00000030'; rr(c, hl.start[0] - 7, hl.start[1] - 3.2, 14, 7, 2); c.fill();
    c.fillStyle = '#2d6a4f'; rr(c, hl.start[0] - 7, hl.start[1] - 3.6, 14, 7, 2); c.fill();
    c.fillStyle = '#ffffffd0'; [[-5, 0], [5, 0]].forEach(([dx]) => { c.beginPath(); c.arc(hl.start[0] + dx, hl.start[1] - 0.1, 0.8, 0, 7); c.fill(); });
    // trou
    const [hx, hy] = hl.hole;
    c.fillStyle = '#ffffff40'; c.beginPath(); c.arc(hx, hy, HR + 1.6, 0, 7); c.fill();
    const hg = c.createRadialGradient(hx, hy + 1, 0.5, hx, hy, HR); hg.addColorStop(0, '#000'); hg.addColorStop(1, '#1b2a20');
    c.fillStyle = hg; c.beginPath(); c.arc(hx, hy, HR, 0, 7); c.fill();
    c.strokeStyle = '#f5f5f5'; c.lineWidth = 0.5; c.beginPath(); c.arc(hx, hy, HR, 0, 7); c.stroke();
    // murs
    hl.walls.forEach(w => { if (BIG(w)) paintBlock(c, th, w[0], w[1], w[2], w[3], R); else paintWall(c, th.wall, w[0], w[1], w[2], w[3]); });
    // cadre aux couleurs du thème
    const F = 1.7;
    paintWall(c, th.wall, 0, 0, W, F); paintWall(c, th.wall, 0, H - F, W, F); paintWall(c, th.wall, 0, F, F, H - 2 * F); paintWall(c, th.wall, W - F, F, F, H - 2 * F);
    return cv;
  }

  function golfRender(root, s, v) {
    root._s = s; root._v = v; root._t = performance.now();
    const key = s.gameNo + '|' + v.me.join(',');
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._layers = {}; root._trail = []; root._trails = {}; root._fx = {}; root._aims = {};
      const cv = U.h('canvas.py-cv.gf-cv', { width: W * S, height: H * S });
      root._card = U.h('div.gf-card.hidden'); root._intro = U.h('div.gf-intro.hidden');
      const mid = U.h('div.gf-mid', null, cv, root._intro, root._card), hs = v.me.filter(i => !s.players[i].bot), pads = s.race && hs.length > 1;
      root._go = U.h('div.gf-go.hidden'); mid.append(root._go);
      // course : on vise depuis tout l'écran, ou chacun depuis sa zone sur un téléphone partagé
      const ready = p => { const st = root._s, b = st.balls && st.balls[p]; return !st.over && !st.nextAt && b && !b.r && !b.in && root._v.now() >= b.at; };
      const sling = (el, p, U0) => {
        let id = null;
        el.addEventListener('pointerdown', e => { if (id != null) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { } id = e.pointerId; const q = U0(e); root._aims[p] = { from: q, to: q }; });
        el.addEventListener('pointermove', e => { if (e.pointerId === id && root._aims[p]) root._aims[p].to = U0(e); });
        el.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; const A = root._aims[p]; delete root._aims[p]; if (!A) return; const dx = A.from[0] - A.to[0], dy = A.from[1] - A.to[1], d = Math.hypot(dx, dy), pw = Math.min(1, d / 45); if (pw > .04 && ready(p)) root._v.send(p, { vx: dx / d * pw * MAXS, vy: dy / d * pw * MAXS }); });
        ['pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, e => { if (e.pointerId === id) { id = null; delete root._aims[p]; } }));
      };
      if (pads) root.append(partyLayout(hs, mid, p => { const e = U.h('div.gf-pad', { style: { '--pc': s.players[p].color } }, U.h('b', null, s.players[p].avatar), U.h('span', null, 'Tire en arrière, lâche !')); sling(e, p, ev => [ev.clientX / 2, ev.clientY / 2]); return e; }));
      else root.append(mid);
      root.classList.toggle('gf-race', !!pads);
      let aim = null;
      const toC = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
      const can = () => { const st = root._s; return !st.race && st.phase === 'aim' && canPlay(st, root._v, st.turn); };
      cv.addEventListener('pointerdown', e => { if (!can()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { } aim = { id: e.pointerId, from: toC(e), to: toC(e) }; root._aim = aim; });
      cv.addEventListener('pointermove', e => { if (aim && e.pointerId === aim.id) { aim.to = toC(e); } });
      const up = e => {
        if (!aim || e.pointerId !== aim.id) return;
        const dx = aim.from[0] - aim.to[0], dy = aim.from[1] - aim.to[1], pw = Math.min(1, Math.hypot(dx, dy) / 45);
        const st = root._s; aim = null; root._aim = null;
        if (pw > 0.04 && can()) { const d = Math.hypot(dx, dy); root._v.send(st.turn, { vx: dx / d * pw * MAXS, vy: dy / d * pw * MAXS }); }
      };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { aim = null; root._aim = null; });
      if (s.race && hs.length === 1) sling(cv, hs[0], toC);
      const ctx = cv.getContext('2d');
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        const st = root._s, hl = holeOf(st), th = TH[hl.theme], pnow = performance.now(), T = pnow / 1000;
        const dt = Math.min(0.1, (pnow - root._t) / 1000);
        const L = root._layers[hl.id] || (root._layers[hl.id] = staticLayer(hl));
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(L, 0, 0);
        ctx.setTransform(S, 0, 0, S, 0, 0);
        // eau qui ondule
        hl.zones.forEach(z => {
          const [x, y, w, h, t] = z;
          if (t === 'e') {
            ctx.save(); rr(ctx, x, y, w, h, 3.5); ctx.clip();
            ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 0.45;
            for (let yy = y + 2; yy < y + h; yy += 4) {
              ctx.beginPath();
              for (let xx = x; xx <= x + w; xx += 1.5) { const py = yy + Math.sin(xx * 0.5 + T * 2.2 + yy) * 0.6; if (xx === x) ctx.moveTo(xx, py); else ctx.lineTo(xx, py); }
              ctx.stroke();
            }
            ctx.fillStyle = '#ffffffaa';
            for (let k = 0; k < w * h / 120; k++) { const ph = (k * 1.7 + T * 0.8) % 1; if (ph < 0.3) { ctx.globalAlpha = 1 - ph / 0.3; ctx.fillRect(x + ((k * 37.3) % w), y + ((k * 19.7) % h), 0.7, 0.7); } }
            ctx.globalAlpha = 1; ctx.restore();
          } else if (t === 'p') {
            // flèches de pente qui avancent
            const ang = Math.atan2(z[6], z[5]), ca = Math.cos(ang), sa = Math.sin(ang);
            ctx.save(); rr(ctx, x, y, w, h, 2); ctx.clip(); ctx.strokeStyle = '#ffffff70'; ctx.lineWidth = 0.7; ctx.lineCap = 'round';
            const off = (T * 6) % 10;
            for (let i = x + 5; i < x + w; i += 12) for (let j = y + 5 - 10; j < y + h + 10; j += 10) {
              const cx = i + ca * off, cy = j + sa * off;
              ctx.beginPath(); ctx.moveTo(cx - ca * 2 - sa * 2, cy - sa * 2 + ca * 2); ctx.lineTo(cx, cy); ctx.lineTo(cx - ca * 2 + sa * 2, cy - sa * 2 - ca * 2); ctx.stroke();
            }
            ctx.restore();
          }
        });
        // obstacles mobiles
        const mt = st.phase === 'roll' ? st.rollT + dt * 60 : ptOf(st, root._v.now());
        hl.movers.forEach(m => {
          ctx.strokeStyle = '#00000035'; ctx.lineWidth = 1; ctx.setLineDash([1.5, 1.5]);
          ctx.beginPath(); ctx.moveTo(m[0] - m[4] + m[2] / 2, m[1] - m[5] + m[3] / 2); ctx.lineTo(m[0] + m[4] + m[2] / 2, m[1] + m[5] + m[3] / 2); ctx.stroke(); ctx.setLineDash([]);
          // obstacle qui bouge : bandes jaunes et noires
          const r = moverAt(m, mt);
          ctx.fillStyle = '#00000045'; rr(ctx, r[0] + 0.8, r[1] + 1.2, r[2], r[3], 1.2); ctx.fill();
          ctx.save(); rr(ctx, r[0], r[1], r[2], r[3], 1.2); ctx.clip();
          ctx.fillStyle = '#ffd60a'; ctx.fillRect(r[0], r[1], r[2], r[3]);
          ctx.fillStyle = '#222';
          for (let k = -r[3]; k < r[2]; k += 4) { ctx.beginPath(); ctx.moveTo(r[0] + k, r[1] + r[3]); ctx.lineTo(r[0] + k + 2, r[1] + r[3]); ctx.lineTo(r[0] + k + 2 + r[3], r[1]); ctx.lineTo(r[0] + k + r[3], r[1]); ctx.fill(); }
          ctx.fillStyle = '#ffffff40'; ctx.fillRect(r[0], r[1], r[2], 0.8);
          ctx.restore();
          ctx.strokeStyle = '#3a2414'; ctx.lineWidth = 0.5; rr(ctx, r[0], r[1], r[2], r[3], 1.2); ctx.stroke();
        });
        // bumpers
        if (st.bumpAt && st.bumpAt.n !== root._fx.bn) { root._fx.bn = st.bumpAt.n; root._fx.bump = { i: st.bumpAt.i, t: pnow }; }
        hl.bump.forEach((q, i) => {
          const fl = root._fx.bump && root._fx.bump.i === i ? Math.max(0, 1 - (pnow - root._fx.bump.t) / 300) : 0;
          ctx.fillStyle = '#00000045'; ctx.beginPath(); ctx.arc(q[0] + 0.6, q[1] + 1, q[2], 0, 7); ctx.fill();
          if (fl) { ctx.fillStyle = 'rgba(255,214,10,' + (0.6 * fl) + ')'; ctx.beginPath(); ctx.arc(q[0], q[1], q[2] + 2.5 * fl, 0, 7); ctx.fill(); }
          const rad = q[2] * (1 + 0.12 * fl);
          ctx.fillStyle = '#d62839'; ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, 7); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], rad * 0.68, 0, 7); ctx.fill();
          ctx.fillStyle = '#ef233c'; ctx.beginPath(); ctx.arc(q[0], q[1], rad * 0.4, 0, 7); ctx.fill();
          ctx.fillStyle = '#ffffffaa'; ctx.beginPath(); ctx.arc(q[0] - rad * 0.35, q[1] - rad * 0.4, rad * 0.22, 0, 7); ctx.fill();
        });
        // drapeau qui flotte
        const [hx, hy] = hl.hole;
        ctx.strokeStyle = '#00000040'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hx + 0.4, hy); ctx.lineTo(hx + 5, hy - 4); ctx.stroke();
        ctx.strokeStyle = '#f1f1f1'; ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy - 16); ctx.stroke();
        ctx.fillStyle = th.flag; ctx.beginPath(); ctx.moveTo(hx, hy - 16);
        for (let k = 0; k <= 8; k++) ctx.lineTo(hx + k, hy - 16 + k * 0.32 + Math.sin(T * 5 - k * 0.7) * 0.5 * k / 8);
        for (let k = 8; k >= 0; k--) ctx.lineTo(hx + k, hy - 10.5 - k * 0.32 + Math.sin(T * 5 - k * 0.7) * 0.5 * k / 8);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.font = 'bold 3.4px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String((st.h || 0) + 1), hx + 3.6, hy - 13.2);
        // traînée de la balle qui roule
        if (st.race) st.balls.forEach((b, i) => {
          const l = root._trails[i] || (root._trails[i] = []); if (b.r) { l.push([b.x + b.vx * dt, b.y + b.vy * dt]); if (l.length > 14) l.shift(); } else if (l.length) l.shift();
          ctx.fillStyle = st.players[i].color; l.forEach((q, k) => { ctx.globalAlpha = .5 * k / l.length; ctx.beginPath(); ctx.arc(q[0], q[1], BR * .8 * k / l.length, 0, 7); ctx.fill(); }); ctx.globalAlpha = 1;
        });
        const rolling = st.phase === 'roll' ? st.balls[st.turn] : null;
        if (rolling && !rolling.in) { root._trail.push([rolling.x + rolling.vx * dt, rolling.y + rolling.vy * dt]); if (root._trail.length > 16) root._trail.shift(); }
        else if (root._trail.length) root._trail.shift();
        root._trail.forEach((pt, k) => { ctx.fillStyle = 'rgba(255,255,255,' + (0.35 * k / root._trail.length) + ')'; ctx.beginPath(); ctx.arc(pt[0], pt[1], BR * 0.8 * k / root._trail.length, 0, 7); ctx.fill(); });
        // balles
        (st.balls || []).forEach((b, i) => {
          if (b.in) return;
          const moving = st.race ? b.r : st.phase === 'roll' && i === st.turn, mine = st.race && root._v.me.includes(i) && !st.players[i].bot;
          const x = b.x + (moving ? b.vx * dt : 0), y = b.y + (moving ? b.vy * dt : 0);
          ctx.fillStyle = '#00000050'; ctx.beginPath(); ctx.ellipse(x + 0.7, y + 1, BR, BR * 0.8, 0, 0, 7); ctx.fill();
          const g = ctx.createRadialGradient(x - BR * 0.4, y - BR * 0.4, 0.2, x, y, BR); g.addColorStop(0, '#fff'); g.addColorStop(0.7, '#eef0f2'); g.addColorStop(1, '#b9bec4');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, BR, 0, 7); ctx.fill();
          ctx.strokeStyle = st.players[i].color; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(x, y, BR - 0.45, 0, 7); ctx.stroke();
          if (st.race) {
            ctx.font = (mine ? 7 : 5) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText(st.players[i].avatar, x, y - (mine ? 7.5 : 6));
            if (mine && ready(i)) { ctx.beginPath(); ctx.arc(x, y, BR + 2 + Math.sin(T * 6), 0, 7); ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = 0.7; ctx.stroke(); }
          }
          if (i === st.turn && st.phase === 'aim') { ctx.beginPath(); ctx.arc(x, y, BR + 2 + Math.sin(T * 5), 0, 7); ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = 0.6; ctx.stroke(); }
        });
        // éclaboussure
        if (st.splash && st.splash.n !== root._fx.sn) { root._fx.sn = st.splash.n; root._fx.spl = { x: st.splash.x, y: st.splash.y, t: pnow }; }
        if (root._fx.spl) {
          const k = (pnow - root._fx.spl.t) / 800, sp = root._fx.spl;
          if (k > 1) root._fx.spl = null;
          else {
            ctx.strokeStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.lineWidth = 0.6;
            [1, 0.6].forEach(f => { ctx.beginPath(); ctx.arc(sp.x, sp.y, 2 + 9 * k * f, 0, 7); ctx.stroke(); });
            ctx.fillStyle = 'rgba(190,235,255,' + (1 - k) + ')';
            for (let d = 0; d < 8; d++) { const a = d * 0.785, r2 = 6 * k; ctx.beginPath(); ctx.arc(sp.x + Math.cos(a) * r2, sp.y + Math.sin(a) * r2 - 5 * Math.sin(k * Math.PI), 0.7, 0, 7); ctx.fill(); }
            ctx.font = 'bold 5px sans-serif'; ctx.fillStyle = 'rgba(255,255,255,' + (1 - k) + ')'; ctx.textAlign = 'center'; ctx.fillText('Plouf ! +1', sp.x, sp.y - 8 - 6 * k);
          }
        }
        // balle dans le trou : étincelles et message
        if (st.lastIn && st.lastIn.k !== root._fx.ik) {
          root._fx.ik = st.lastIn.k;
          if (!st.lastIn.max) { const d = st.lastIn.n - hl.par; root._fx.hin = { t: pnow, txt: st.race ? st.players[st.lastIn.p].avatar + ' marque !' : st.lastIn.n === 1 ? 'TROU EN UN ! 🎉' : d <= -2 ? 'Aigle ! 🦅' : d === -1 ? 'Birdie ! 🐦' : d === 0 ? 'Par 👍' : d === 1 ? '+1' : '+' + d, big: st.race || st.lastIn.n === 1 || d < 0 }; }
        }
        if (root._fx.hin) {
          const k = (pnow - root._fx.hin.t) / 1600;
          if (k > 1) root._fx.hin = null;
          else {
            for (let d = 0; d < 12; d++) { const a = d * 0.5236, r2 = 3 + 14 * Math.min(1, k * 2); ctx.fillStyle = ['#ffd60a', '#ff4d6d', '#4cc9f0', '#fff'][d % 4]; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(hx + Math.cos(a) * r2, hy + Math.sin(a) * r2, 0.9, 0, 7); ctx.fill(); }
            ctx.globalAlpha = 1 - Math.max(0, k - 0.6) / 0.4;
            ctx.font = 'bold ' + (root._fx.hin.big ? 9 : 7) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.lineWidth = 1.4; ctx.strokeStyle = '#1b2a20'; const ty = Math.max(14, Math.min(H - 14, hy + (hy < 50 ? 22 : -24)));
            ctx.strokeText(root._fx.hin.txt, W / 2, ty); ctx.fillStyle = root._fx.hin.big ? '#ffd60a' : '#fff'; ctx.fillText(root._fx.hin.txt, W / 2, ty);
            ctx.globalAlpha = 1;
          }
        }
        // visée
        const drawAim = (A, b, easy) => {
          if (easy) {   // niveau facile : on voit où la balle va aller
            const x = A.from[0] - A.to[0], y = A.from[1] - A.to[1], l = Math.hypot(x, y) || 1, w = Math.min(1, l / 45) * MAXS, q = { x: b.x, y: b.y, vx: x / l * w, vy: y / l * w, hr: b.hr }, t0 = Math.floor(ptOf(st, root._v.now()));
            ctx.fillStyle = '#ffffffcc'; for (let k = 0; k < 200; k++) { if (simStep(q, hl, t0 + k)) break; if (k % 7 === 6) { ctx.beginPath(); ctx.arc(q.x, q.y, 0.8, 0, 7); ctx.fill(); } }
          }
          const dx = A.from[0] - A.to[0], dy = A.from[1] - A.to[1], d = Math.hypot(dx, dy) || 1, pw = Math.min(1, d / 45);
          const col = pw > 0.8 ? '#ff4d6d' : pw > 0.45 ? '#ffbe0b' : '#ffffff', ux = dx / d, uy = dy / d, len = 6 + pw * 36;
          ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.setLineDash([2.4, 1.6]); ctx.lineDashOffset = -T * 8;
          ctx.beginPath(); ctx.moveTo(b.x + ux * 3.5, b.y + uy * 3.5); ctx.lineTo(b.x + ux * len, b.y + uy * len); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(b.x + ux * (len + 3), b.y + uy * (len + 3)); ctx.lineTo(b.x + ux * len - uy * 2, b.y + uy * len + ux * 2); ctx.lineTo(b.x + ux * len + uy * 2, b.y + uy * len - ux * 2); ctx.fill();
          ctx.strokeStyle = '#00000055'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 2.6, 0, 7); ctx.stroke();
          ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(b.x, b.y, BR + 2.6, -Math.PI / 2, -Math.PI / 2 + pw * Math.PI * 2); ctx.stroke();
          ctx.fillStyle = '#fff'; ctx.font = 'bold 4px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(Math.round(pw * 100) + ' %', b.x, b.y - 7);
        };
        if (root._aim && st.phase === 'aim') drawAim(root._aim, st.balls[st.turn]);
        if (st.race) Object.keys(root._aims).forEach(p => { if (ready(p)) drawAim(root._aims[p], st.balls[p], lvMix(st, p, 1, 0, 0)); });
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    // présentation du trou
    if (root._h !== s.h && !s.over) {
      root._h = s.h; const hl = holeOf(s);
      root._intro.innerHTML = '<small>' + hl.course + '</small><b>Trou ' + (s.h + 1) + '</b><span>' + (s.race ? 'À vos marques…' : 'Par ' + hl.par) + '</span>';
      root._intro.classList.remove('hidden'); root._intro.style.animation = 'none'; void root._intro.offsetWidth; root._intro.style.animation = '';
      clearTimeout(root._introT); root._introT = setTimeout(() => root._intro.classList.add('hidden'), 1900);
    }
    if (s.race) { const g = s.gone && s.gone === s.h + 1 ? s.gone : 0; if (g !== root._gk) { root._gk = g; root._go.classList.toggle('hidden', !g); if (g) { root._intro.classList.add('hidden'); root._go.textContent = 'Partez !'; clearTimeout(root._goT); root._goT = setTimeout(() => root._go.classList.add('hidden'), 900); } } }
    // carte des scores entre deux trous
    if (s.phase === 'between' && !s.over) {
      const b0 = Math.floor(s.h / 6) * 6, ids = s.ids.slice(b0, b0 + 6), pars = ids.map(id => ALL.find(h => h.id === id).par);
      const cell = (n, par) => n ? '<td class="' + (n < par ? 'u' : n > par ? 'o' : 'e') + '">' + n + '</td>' : '<td></td>';
      let html = '<div class="gf-ct">⛳ ' + holeOf(s).course + '</div><table><tr><th></th>' + ids.map((_, i) => '<th>' + (b0 + i + 1) + '</th>').join('') + '<th>Tot.</th></tr>';
      html += '<tr class="par"><td>Par</td>' + pars.map(p => '<td>' + p + '</td>').join('') + '<td>' + s.ids.slice(0, s.h + 1).reduce((a, id) => a + ALL.find(h => h.id === id).par, 0) + '</td></tr>';
      s.players.forEach((pl, i) => {
        html += '<tr><td style="color:' + pl.color + '">' + U.esc(pl.avatar + ' ' + pl.name) + '</td>' + ids.map((_, k) => cell(s.strokes[i][b0 + k], pars[k])).join('') + '<td><b>' + s.strokes[i].reduce((a, b) => a + b, 0) + '</b></td></tr>';
      });
      root._card.innerHTML = html + '</table>';
      root._card.classList.remove('hidden');
    } else root._card.classList.add('hidden');
  }
  if (typeof window !== 'undefined') window.__GOLF = { ALL, COURSES, simulate, simStep, field, bestShot, holeOf, BOT };
})();
