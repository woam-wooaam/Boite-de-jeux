/* Toupies sumo — 2 à 4 joueurs : pousse les autres hors de l'arène.
   Mode « Classique » : toupies sur un dohyo qui rétrécit.
   Mode « Arènes » : lutteurs aux gabarits différents, arènes variées (obstacles, accélérateurs, plateaux tournants…).
   Commandes : un bouton (flèche qui tourne) ou joystick + bouton pour foncer. */
'use strict';
(function () {
  const R0 = 1, TR = 0.11, SPIN = 3.3, DASH = 1.35, COOL = 380, DT = 0.01;
  const ACC = 1.7;                      // poussée du joystick
  const JCOOL = 850;                    // recharge de l'élan au joystick

  /* ---------- lutteurs (mode Arènes) ---------- */
  const FIGHTERS = [
    { id: 'taro', name: 'Taro', tag: 'Équilibré', r: 0.11, m: 1.15, a: 1.1, d: 1.48, c: 370, k: 1.12, skin: '#f1c27d', hair: '#222' },
    { id: 'kenji', name: 'Kenji', tag: 'Poids lourd', r: 0.135, m: 1.6, a: 0.68, d: 1.12, c: 540, k: 1, skin: '#e0ac69', hair: '#111' },
    { id: 'yuki', name: 'Yuki', tag: 'Poids plume', r: 0.085, m: 0.85, a: 1.5, d: 1.7, c: 240, k: 1.25, skin: '#ffdbac', hair: '#5a3825', grip: 1.15 },
    { id: 'boing', name: 'Boing', tag: 'Ressort', r: 0.105, m: 0.95, a: 1.05, d: 1.3, c: 380, k: 1.35, skin: '#f7c6a3', hair: '#c0392b' },
    { id: 'roc', name: 'Roc', tag: 'Tank', r: 0.125, m: 1.8, a: 0.8, d: 0.95, c: 600, k: 0.85, skin: '#c68642', hair: '#333', grip: 1.2 },
  ];
  const CLASSIC = { r: TR, m: 1, a: 1, d: DASH, c: COOL, e: 1.12 };

  /* ---------- arènes : formes (union de cercles c:[x,y,r] et de rectangles b:[x,y,demi-largeur,demi-hauteur], moins les trous) ---------- */
  const ARENAS = [
    { id: 'dohyo', name: 'Le dohyo', floor: ['#fefae0', '#e9c46a'], add: [{ c: [0, 0, 1] }], spawn: 0.55 },
    { id: 'carre', name: 'Le ring carré', floor: ['#e3f2fd', '#90caf9'], add: [{ b: [0, 0, 0.92, 0.92] }], spawn: 0.6,
      pil: [[-0.45, -0.45, 0.075], [0.45, -0.45, 0.075], [-0.45, 0.45, 0.075], [0.45, 0.45, 0.075]] },
    { id: 'anneau', name: 'L\'anneau', floor: ['#f3e5f5', '#ce93d8'], add: [{ c: [0, 0, 1] }], sub: [{ c: [0, 0, 0.25] }], spawn: 0.64,
      boost: [[0.65, 0, Math.PI / 2], [-0.65, 0, -Math.PI / 2], [0, 0.65, Math.PI], [0, -0.65, 0]], boostP: 0.8 },
    { id: 'huit', name: 'Le huit', floor: ['#e8f5e9', '#a5d6a7'], add: [{ c: [0, -0.5, 0.6] }, { c: [0, 0.5, 0.6] }], spawn: 0.5,
      ice: [{ c: [0, -0.5, 0.42] }], mud: [{ c: [0, 0.5, 0.34] }] },
    { id: 'manege', name: 'Le manège', floor: ['#fff3e0', '#ffb74d'], add: [{ c: [0, 0, 1] }], spawn: 0.66, spin: 0.4,
      bmp: [[0.3, 0, 0.075], [-0.15, 0.26, 0.075], [-0.15, -0.26, 0.075]] },
    { id: 'moulin', name: 'Le moulin', floor: ['#fffde7', '#dce775'], add: [{ c: [0, 0, 1] }], spawn: 0.8,
      arm: { len: 0.62, w: 0.035, om: 0.8 }, pil: [[0, 0, 0.1]] },
    { id: 'iles', name: 'Les îlots', floor: ['#e0f7fa', '#80deea'], spawn: 0,
      add: [{ c: [0, -0.62, 0.38] }, { c: [0.537, 0.31, 0.38] }, { c: [-0.537, 0.31, 0.38] }, { c: [0, 0, 0.28] }, { b: [0, -0.3, 0.16, 0.3] }, { b: [0.26, 0.15, 0.3, 0.16, -Math.PI / 6] }, { b: [-0.26, 0.15, 0.3, 0.16, Math.PI / 6] }],
      spawns: [[0, -0.62], [0.537, 0.31], [-0.537, 0.31], [0, 0]],
      belt: [{ b: [0, -0.3, 0.16, 0.3], dir: [0, 1] }] },
    { id: 'glace', name: 'La patinoire', floor: ['#f1f8ff', '#bbdefb'], add: [{ b: [0, 0, 0.95, 0.85] }], spawn: 0.5,
      spawns: [[-0.3, -0.3], [0.3, 0.3], [0.3, -0.3], [-0.3, 0.3]],
      ice: [{ b: [0, 0, 0.95, 0.85] }], bmp: [[0, -0.4, 0.08], [0, 0.4, 0.08]], blk: [[0, -0.81, 0.62, 0.035], [0, 0.81, 0.62, 0.035]],
      belt: [{ b: [-0.66, 0, 0.1, 0.6], dir: [0, -1] }, { b: [0.66, 0, 0.1, 0.6], dir: [0, 1] }] },
  ];

  const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  function inPrim(P, x, y, m) {
    m = m || 0;
    if (P.c) return Math.hypot(x - P.c[0], y - P.c[1]) <= P.c[2] - m;
    const b = P.b; let dx = x - b[0], dy = y - b[1];
    if (b[4]) [dx, dy] = rot(dx, dy, -b[4]);
    return Math.abs(dx) <= b[2] - m && Math.abs(dy) <= b[3] - m;
  }
  // l'arène est mise à l'échelle k (elle rétrécit en fin de manche)
  function inside(A, x, y, k, m) {
    x /= k; y /= k; m = (m || 0) / k;
    if (!A.add.some(P => inPrim(P, x, y, m))) return false;
    if (A.sub && A.sub.some(P => inPrim({ c: [P.c[0], P.c[1], P.c[2] + m] }, x, y))) return false;
    return true;
  }
  const inZone = (list, x, y, k) => (list || []).some(P => inPrim(P, x / k, y / k));

  /* ---------- manche ---------- */
  function spawnPoints(s, n) {
    if (s.mode !== 'arenes') {
      return U.range(n).map(i => { const a = Math.PI / 2 + i * 2 * Math.PI / n + (n === 2 ? 0 : 0.3); return [Math.cos(a) * 0.55, Math.sin(a) * 0.55, a + Math.PI]; });
    }
    const A = ARENAS[s.arena];
    if (A.spawns) return U.range(n).map(i => { const p = A.spawns[i % A.spawns.length]; return [p[0], p[1], Math.atan2(-p[1], -p[0]) || 0]; });
    return U.range(n).map(i => {
      const a = (A.id === 'huit' ? 0 : Math.PI / 2) + i * 2 * Math.PI / n + (n === 2 ? 0 : 0.3);
      let r = A.spawn;
      if (A.id === 'huit') { const pts = [[0, -0.55], [0, 0.55], [0.3, -0.5], [-0.3, 0.5]]; const p = pts[i % 4]; return [p[0], p[1], Math.atan2(-p[1], -p[0])]; }
      return [Math.cos(a) * r, Math.sin(a) * r, a + Math.PI];
    });
  }
  const statsOf = (s, i) => s.mode === 'arenes' ? (FIGHTERS[s.pick[i]] || FIGHTERS[0]) : CLASSIC;
  // vitesse de la flèche : plus le lutteur est rapide, plus elle tourne vite
  const spinOf = (s, i) => s.mode === 'arenes' ? SPIN * U.clamp((FIGHTERS[s.pick[i]] || FIGHTERS[0]).a / 1.1, 0.7, 1.35) : SPIN;

  function newRound(s, now) {
    const n = s.players.length;
    if (s.mode === 'arenes') s.arena = s.arenaOrder[s.round % s.arenaOrder.length];
    const sp = spawnPoints(s, n);
    s.tops = s.players.map((_, i) => ({ x: sp[i][0], y: sp[i][1], vx: 0, vy: 0, ang: sp[i][2], dir: 1, cool: 0, out: false, fall: 0, in: [0, 0], pw: 0, big: 0, turbo: 0, bz: 0 }));
    s.R = R0; s.k = 1; s.phase = 'play'; s.roundStart = now + 2200; s.roundWin = -1; s.round++;
    s.items = []; s.nextItem = now + 2200 + 6000;
    s.cd = 3;
  }

  /* ---------- physique ---------- */
  function physicsClassic(s, now) {
    const t = s.tops, el = (now - s.roundStart) / 1000;
    if (el > 10) s.R = Math.max(0.5, R0 - (el - 10) * 0.025);
    for (const a of t) {
      if (a.out) continue;
      if (s.joy) { a.vx += a.in[0] * ACC * DT; a.vy += a.in[1] * ACC * DT; if (a.in[0] || a.in[1]) a.ang = Math.atan2(a.in[1], a.in[0]); }
      else a.ang += SPIN * a.dir * DT;
      a.x += a.vx * DT; a.y += a.vy * DT;
      const f = Math.max(0, 1 - 1.5 * DT); a.vx *= f; a.vy *= f;
    }
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i], b = t[j]; if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 2 * TR && d > 1e-6) {
        const nx = dx / d, ny = dy / d, ov = 2 * TR - d;
        a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const k = rel * 1.12;
          a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny;
          s.bump = (s.bump || 0) + 1;
        }
      }
    }
    for (const a of t) if (!a.out && Math.hypot(a.x, a.y) > s.R + TR * 0.3) { a.out = true; a.fall = now; fx(s, 'down'); }
  }

  const radius = (s, i) => statsOf(s, i).r * (s.tops[i].big > s.now0 ? 1.45 : 1);
  const mass = (s, i) => lvMix(s, i, 1.45, 1, 0.85) * statsOf(s, i).m * (s.tops[i].big > s.now0 ? 2.2 : 1);

  function physicsArena(s, now) {
    const A = ARENAS[s.arena], t = s.tops, el = (now - s.roundStart) / 1000, k = s.k;
    s.now0 = now;
    // mort subite : l'arène rétrécit après 25 s
    if (el > 25) s.k = Math.max(0.05, 1 - (el - 25) * 0.02);
    const th = el * (A.spin || 0);
    for (let i = 0; i < t.length; i++) {
      const a = t[i]; if (a.out) continue;
      const F = statsOf(s, i);
      const ice = inZone(A.ice, a.x, a.y, k), mud = inZone(A.mud, a.x, a.y, k);
      const acc = ACC * F.a * (a.turbo > now ? 1.6 : 1) * (mud ? 0.7 : 1) * (ice ? 0.6 : 1);
      if (s.joy) { a.vx += a.in[0] * acc * DT; a.vy += a.in[1] * acc * DT; if (a.in[0] || a.in[1]) a.ang = Math.atan2(a.in[1], a.in[0]); }
      else a.ang += spinOf(s, i) * a.dir * DT;
      // tapis roulants
      for (const B of A.belt || []) if (inPrim(B, a.x / k, a.y / k)) { a.vx += B.dir[0] * 0.9 * DT; a.vy += B.dir[1] * 0.9 * DT; }
      // accélérateurs
      for (const B of A.boost || []) {
        if (Math.hypot(a.x - B[0] * k, a.y - B[1] * k) < 0.09 * k + F.r * 0.5 && now > a.bz) {
          a.vx += Math.cos(B[2]) * (A.boostP || 1.1); a.vy += Math.sin(B[2]) * (A.boostP || 1.1); a.bz = now + 700; fx(s, 'up');
        }
      }
      // plateau tournant : il emporte les lutteurs
      if (A.spin) { const [nx, ny] = rot(a.x, a.y, A.spin * DT); a.x = nx; a.y = ny; }
      a.x += a.vx * DT; a.y += a.vy * DT;
      const fr = (ice ? 1 : mud ? 3 : 1.5) * (F.grip && !ice ? F.grip : 1);
      const f = Math.max(0, 1 - fr * DT); a.vx *= f; a.vy *= f;
      const r = radius(s, i);
      // piliers et bumpers (ils tournent avec le manège)
      const bounceOff = (px, py, pr, bmp) => {
        const dx = a.x - px, dy = a.y - py, d = Math.hypot(dx, dy);
        if (d < pr + r && d > 1e-6) {
          const nx = dx / d, ny = dy / d; a.x = px + nx * (pr + r); a.y = py + ny * (pr + r);
          const vn = a.vx * nx + a.vy * ny;
          if (bmp) { const out = Math.max(Math.abs(vn) * 1.05, 0.85); a.vx += (out - vn) * nx; a.vy += (out - vn) * ny; fx(s, 'pew'); }
          else if (vn < 0) { a.vx -= 1.6 * vn * nx; a.vy -= 1.6 * vn * ny; }
        }
      };
      for (const P of A.pil || []) bounceOff(P[0] * k, P[1] * k, P[2] * k, false);
      for (const B of A.blk || []) {
        const qx = U.clamp(a.x, (B[0] - B[2]) * k, (B[0] + B[2]) * k), qy = U.clamp(a.y, (B[1] - B[3]) * k, (B[1] + B[3]) * k);
        const dx = a.x - qx, dy = a.y - qy, d = Math.hypot(dx, dy);
        if (d < r && d > 1e-6) {
          const nx = dx / d, ny = dy / d; a.x = qx + nx * r; a.y = qy + ny * r;
          const vn = a.vx * nx + a.vy * ny; if (vn < 0) { a.vx -= 1.7 * vn * nx; a.vy -= 1.7 * vn * ny; }
        }
      }
      for (const P of A.bmp || []) { const [px, py] = A.spin ? rot(P[0], P[1], th) : [P[0], P[1]]; bounceOff(px * k, py * k, P[2] * k, true); }
      // bras du moulin
      if (A.arm) {
        const ang = el * A.arm.om, L = A.arm.len * k;
        for (const sg of [ang, ang + Math.PI]) {
          const ex = Math.cos(sg) * L, ey = Math.sin(sg) * L;
          const tt = U.clamp((a.x * ex + a.y * ey) / (L * L), 0, 1), qx = ex * tt, qy = ey * tt;
          const dx = a.x - qx, dy = a.y - qy, d = Math.hypot(dx, dy), w = A.arm.w * k + r;
          if (d < w && d > 1e-6) {
            const nx = dx / d, ny = dy / d; a.x = qx + nx * w; a.y = qy + ny * w;
            // vitesse du bras à cet endroit + petite poussée
            const vx = -A.arm.om * qy, vy = A.arm.om * qx, vn = (a.vx - vx) * nx + (a.vy - vy) * ny;
            if (vn < 0) { a.vx -= 1.25 * vn * nx; a.vy -= 1.25 * vn * ny; s.bump = (s.bump || 0) + 1; }
          }
        }
      }
    }
    // chocs entre lutteurs : les poids comptent
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i], b = t[j]; if (a.out || b.out) continue;
      const ra = radius(s, i), rb = radius(s, j);
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < ra + rb && d > 1e-6) {
        const ma = mass(s, i), mb = mass(s, j), ia = 1 / ma, ib = 1 / mb;
        const nx = dx / d, ny = dy / d, ov = ra + rb - d;
        a.x -= nx * ov * ia / (ia + ib); a.y -= ny * ov * ia / (ia + ib); b.x += nx * ov * ib / (ia + ib); b.y += ny * ov * ib / (ia + ib);
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const jj = 2.05 * rel / (ia + ib), ka = statsOf(s, i).k || 1, kb = statsOf(s, j).k || 1;
          a.vx -= jj * ia * kb * nx; a.vy -= jj * ia * kb * ny; b.vx += jj * ib * ka * nx; b.vy += jj * ib * ka * ny;
          a.hit = [j, now]; b.hit = [i, now];   // qui a poussé qui (pour les statistiques)
          s.bump = (s.bump || 0) + 1;
        }
      }
    }
    // bonus ramassés
    for (let q = s.items.length - 1; q >= 0; q--) {
      const it = s.items[q];
      const who = t.findIndex((a, i) => !a.out && Math.hypot(a.x - it.x, a.y - it.y) < radius(s, i) + 0.06);
      if (who >= 0) {
        const a = t[who];
        if (it.k === 'force') a.pw = 2; else if (it.k === 'big') a.big = now + 6000; else a.turbo = now + 6000;
        s.items.splice(q, 1); fx(s, 'eat');
      }
    }
    for (let i = 0; i < t.length; i++) { const a = t[i]; if (!a.out && !inside(A, a.x, a.y, s.k, -radius(s, i) * 0.3)) { a.out = true; a.fall = now; fx(s, 'down'); } }
  }

  function dash(s, i, now) {
    const a = s.tops[i], F = statsOf(s, i);
    let ux = Math.cos(a.ang), uy = Math.sin(a.ang);
    if (s.joy) {
      const n = Math.hypot(a.in[0], a.in[1]);
      if (n > 0.2) { ux = a.in[0] / n; uy = a.in[1] / n; }
      else { const v = Math.hypot(a.vx, a.vy); if (v > 0.05) { ux = a.vx / v; uy = a.vy / v; } }
      a.ang = Math.atan2(uy, ux);
    }
    let p = F.d * (s.joy ? 0.85 : 1);
    if (s.mode === 'arenes' && inZone(ARENAS[s.arena].ice, a.x, a.y, s.k)) p *= 0.7;   // sur la glace, on prend moins d'élan
    if (a.pw > 0) { p *= 1.75; a.pw--; }
    a.vx += ux * p; a.vy += uy * p;
    if (!s.joy) a.dir = -a.dir;
    a.cool = now + (s.joy ? Math.max(JCOOL, F.c * 1.8) : F.c);
  }

  /* ---------- robots ---------- */
  // distance parcourue après un élan (sol glissant = plus loin)
  function travel(s, i, x, y) {
    const F = statsOf(s, i);
    if (s.mode !== 'arenes') return F.d / 1.5;
    const A = ARENAS[s.arena], ice = inZone(A.ice, x, y, s.k), mud = inZone(A.mud, x, y, s.k);
    return F.d * (s.joy ? 0.85 : 1) * (ice ? 0.7 : 1) / ((ice ? 1 : mud ? 3 : 1.5) * (F.grip && !ice ? F.grip : 1));
  }
  function nearBumper(s, i, x, y) {
    if (s.mode !== 'arenes') return false;
    const A = ARENAS[s.arena];
    const th = (s.now0 - s.roundStart) / 1000 * (A.spin || 0), r = radius(s, i);
    if ((A.boost || []).some(B => Math.hypot(x - B[0] * s.k, y - B[1] * s.k) < (0.09 * s.k + r) * 1.1)) return true;
    if (!A.bmp) return false;
    return A.bmp.some(P => { const [px, py] = A.spin ? rot(P[0], P[1], th) : P; return Math.hypot(x - px * s.k, y - py * s.k) < (P[2] * s.k + r) * 1.3; });
  }
  function pathSafe(s, i, x, y, ux, uy, dist) {
    for (const f of [0.35, 0.7, 1]) {
      if (nearBumper(s, i, x + ux * dist * f, y + uy * dist * f)) return false;
      let px = x + ux * dist * f, py = y + uy * dist * f;
      if (s.mode === 'arenes' && ARENAS[s.arena].spin) [px, py] = rot(px, py, ARENAS[s.arena].spin * 0.6 * f);
      if (!(f < 1 ? safeAtM(s, i, px, py, radius(s, i) * 0.3) : safeAt(s, i, px, py))) return false;
    }
    return true;
  }
  function safeAtM(s, i, x, y, m) { return s.mode !== 'arenes' ? Math.hypot(x, y) < s.R - m : inside(ARENAS[s.arena], x, y, s.k, m); }
  function safeAt(s, i, x, y) {
    if (s.mode !== 'arenes') return Math.hypot(x, y) < s.R * 0.82;
    return inside(ARENAS[s.arena], x, y, s.k, radius(s, i) * 1.4);
  }
  function botThink(s, i, now) {
    const a = s.tops[i]; if (a.out) return;
    const lvl = lvRob(s, i);
    let best = null, bd = 9;
    s.tops.forEach((o, j) => { if (j !== i && !o.out) { const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < bd) { bd = d; best = o; } } });
    if (s.joy) {
      if (now < (a.think || 0)) return;
      a.think = now + (lvl === '3' ? 60 : lvl === '2' ? 120 : 220);
      let tx = best ? best.x : 0, ty = best ? best.y : 0;
      // un bonus proche ?
      if (s.items && s.items.length && lvl !== '1') { const it = s.items.find(q => Math.hypot(q.x - a.x, q.y - a.y) < 0.5); if (it) { tx = it.x; ty = it.y; } }
      let dx = tx - a.x, dy = ty - a.y, n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      // danger : là où on va, ce n'est plus l'arène
      const px = a.x + a.vx * 0.35 + dx * 0.12, py = a.y + a.vy * 0.35 + dy * 0.12;
      if (!safeAt(s, i, px, py) || !safeAt(s, i, a.x, a.y)) {
        const home = safePoint(s, i, a.x, a.y); dx = home[0] - a.x; dy = home[1] - a.y; n = Math.hypot(dx, dy) || 1; dx /= n; dy /= n;
      }
      const sp = lvl === '3' ? 1 : lvl === '2' ? 0.85 : 0.6;
      a.in = [Math.round(dx * sp * 100) / 100, Math.round(dy * sp * 100) / 100];
      const tr = travel(s, i, a.x, a.y) * 0.85;
      const late = now - s.roundStart > 30000;   // une manche qui traîne : les robots prennent des risques
      if (best && now >= a.cool && bd < 0.42 && (late || pathSafe(s, i, a.x, a.y, dx, dy, tr)) && Math.random() < (lvl === '3' ? 0.5 : lvl === '2' ? 0.3 : 0.12)) dash(s, i, now);
      return;
    }
    if (now < a.cool) return;
    const dx = Math.cos(a.ang), dy = Math.sin(a.ang);
    if (s.mode !== 'arenes') {
      // mode classique : le comportement d'origine
      const r = Math.hypot(a.x, a.y);
      if (r > s.R * 0.62 && (-(a.x * dx + a.y * dy) / r) > 0.9) return dash(s, i, now);
      if (!best) return;
      const ox = (best.x - a.x) / bd, oy = (best.y - a.y) / bd;
      const thr = lvl === '3' ? 0.96 : lvl === '2' ? 0.93 : 0.85, chance = lvl === '3' ? 0.5 : lvl === '2' ? 0.3 : 0.15;
      if (dx * ox + dy * oy > thr && Math.random() < chance) { const nx = a.x + dx * 0.5, ny = a.y + dy * 0.5; if (Math.hypot(nx, ny) < s.R * 0.95 || bd < 0.4) dash(s, i, now); }
      return;
    }
    // une flèche rapide est plus dure à viser : le robot rate plus souvent le bon moment
    const hard = SPIN / spinOf(s, i);
    // sauvetage : en danger et flèche vers un endroit sûr
    if (!safeAt(s, i, a.x, a.y) || !safeAt(s, i, a.x + a.vx * 0.3, a.y + a.vy * 0.3)) {
      const h = safePoint(s, i, a.x, a.y), hx = h[0] - a.x, hy = h[1] - a.y, hn = Math.hypot(hx, hy) || 1;
      if ((dx * hx + dy * hy) / hn > 0.9 && Math.random() < Math.min(1.25, hard * hard)) return dash(s, i, now);
    }
    if (!best) return;
    const ox = (best.x - a.x) / bd, oy = (best.y - a.y) / bd;
    const aim = dx * ox + dy * oy;
    const thr = lvl === '3' ? 0.96 : lvl === '2' ? 0.93 : 0.85;
    const chance = (lvl === '3' ? 0.5 : lvl === '2' ? 0.3 : 0.15) * Math.min(1.25, hard * hard);
    if (aim > thr && Math.random() < chance) {
      const tr = travel(s, i, a.x, a.y) * 0.85;
      if (pathSafe(s, i, a.x, a.y, dx, dy, tr) || (bd < 0.4 && pathSafe(s, i, a.x, a.y, dx, dy, tr * 0.5))) dash(s, i, now);
    }
  }
  // point sûr le plus proche (grille de points de l'arène)
  function safePoint(s, i, x, y) {
    if (s.mode !== 'arenes') return [0, 0];
    let best = [0, 0], bd = 1e9;
    for (let gx = -1; gx <= 1; gx += 0.1) for (let gy = -1; gy <= 1; gy += 0.1) {
      if (!inside(ARENAS[s.arena], gx, gy, s.k, radius(s, i) * 2.6)) continue;
      const d = Math.hypot(gx - x, gy - y); if (d < bd) { bd = d; best = [gx, gy]; }
    }
    return best;
  }

  function spawnItem(s, now) {
    const A = ARENAS[s.arena];
    for (let tries = 0; tries < 30; tries++) {
      const x = Math.random() * 1.8 - 0.9, y = Math.random() * 1.8 - 0.9;
      if (inside(A, x, y, s.k, 0.18) && !(A.pil || []).some(P => Math.hypot(x - P[0], y - P[1]) < P[2] + 0.1)) {
        s.items.push({ x, y, k: U.choice(['force', 'big', 'turbo']), at: now }); return;
      }
    }
  }

  function startMatch(s, now) { s.phase = 'play'; newRound(s, now); }

  registerGame({
    id: 'toupies', name: 'Toupies sumo', emoji: '🌀', color: '#00b4d8',
    tag: 'Éjecte les autres de l\'arène', seats: { min: 2, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['classique', 'Classique'], ['arenes', 'Arènes et lutteurs']], def: 'classique' },
      { key: 'ctrl', label: 'Commandes', choices: [['bouton', 'Un bouton'], ['joy', 'Joystick']], def: 'bouton' },
      { key: 'arena', label: 'Arènes', choices: [['suite', 'Toutes à la suite'], ['hasard', 'Au hasard']], def: 'suite', when: ['mode', 'arenes'] },
      { key: 'fighters', label: 'Lutteurs', choices: [['choix', 'Au choix'], ['hasard', 'Au hasard']], def: 'choix', when: ['mode', 'arenes'] },
      { key: 'items', label: 'Bonus', choices: [['1', 'Oui'], ['0', 'Non']], def: '1', when: ['mode', 'arenes'] },
      { key: 'target', label: 'Manches gagnantes', choices: [['2', '2'], ['3', '3'], ['5', '5']], def: '3' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Maladroits'], ['2', 'Malins'], ['3', 'Redoutables']], def: '2' },
    ],
    rules: '<p><b>But :</b> pousse les autres <b>hors de l\'arène</b> sans tomber toi-même. Le dernier debout gagne la manche.</p>' +
      '<p><b>Un bouton :</b> une <b>flèche tourne</b> autour de toi ; appuie pour foncer dans sa direction (elle change de sens après chaque élan).<br><b>Joystick :</b> déplace-toi avec le joystick, et appuie sur <b>Foncer</b> pour un coup d\'élan (il se recharge).</p>' +
      '<p><b>Mode Classique :</b> des toupies sur un dohyo qui rétrécit.</p>' +
      '<p><b>Mode Arènes et lutteurs :</b> choisis ton lutteur — <b>Taro</b> l\'équilibré, <b>Kenji</b> le poids lourd, <b>Yuki</b> la poids plume (rapide mais légère), <b>Boing</b> le ressort (rebondit fort), <b>Roc</b> le tank (lent mais presque impossible à bouger). Avec un bouton, la flèche tourne plus vite autour des lutteurs rapides et plus lentement autour des lourds. Une arène différente à chaque manche : ring carré avec piliers, anneau avec accélérateurs, huit avec glace et boue, manège qui tourne, moulin à bras tournant, îlots reliés par des ponts, patinoire avec tapis roulants. Bonus : 💪 deux élans surpuissants, 🍙 géant et lourd, ⚡ turbo. Après 25 secondes, l\'arène rétrécit !</p>',
    init(players, o, now) {
      now = now || Date.now();
      const mode = o.mode === 'arenes' ? 'arenes' : 'classique';
      const s = { players, scores: players.map(() => 0), target: +o.target || 3, lvl: o.lvl || '2', round: 0, over: false, mode, joy: o.ctrl === 'joy', itemsOn: o.items !== '0' };
      if (mode === 'arenes') {
        const ids = U.range(ARENAS.length);
        s.arenaOrder = o.arena === 'hasard' ? U.shuffle(ids.slice()) : ids;
        s.pick = players.map(p => (p.bot || o.fighters === 'hasard') ? U.rnd(FIGHTERS.length) : null);
        if (s.pick.every(x => x != null)) startMatch(s, now);
        else { s.phase = 'pick'; s.pickEnd = now + 25000; s.tops = null; }
      } else newRound(s, now);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: s => s.tops ? s.tops.map((t, i) => t.out ? -1 : i).filter(i => i >= 0) : [],
    noTurnCue: () => true,
    act(s, p, a, now) {
      if (s.over || !a) return false;
      if (s.phase === 'pick') {
        if (a.fighter == null || s.players[p].bot) return false;
        const f = +a.fighter; if (!(f >= 0 && f < FIGHTERS.length)) return false;
        s.pick[p] = f; fx(s, 'tap');
        if (s.pick.every(x => x != null)) startMatch(s, now);
        return true;
      }
      if (s.phase !== 'play' || now < s.roundStart) return false;
      const t = s.tops[p]; if (!t || t.out) return false;
      if (a.mv) { if (!s.joy) return false; const x = U.clamp(+a.mv[0] || 0, -1, 1), y = U.clamp(+a.mv[1] || 0, -1, 1); t.in = [x, y]; return false; }
      if (!a.tap || now < t.cool) return false;
      dash(s, p, now); fx(s, 'tap');
      return false;
    },
    tick(s, now) {
      if (s.phase === 'pick') {
        if (now >= s.pickEnd) { s.pick = s.pick.map(x => x == null ? U.rnd(FIGHTERS.length) : x); startMatch(s, now); return true; }
        const tag = Math.ceil((s.pickEnd - now) / 1000); if (tag !== s.tag) { s.tag = tag; return true; }
        return false;
      }
      if (s.phase === 'end') {
        if (now >= s.nextAt) { if (s.matchOver) { s.over = true; return true; } newRound(s, now); return true; }
        return false;
      }
      if (now < s.roundStart) { const cd = Math.ceil((s.roundStart - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      s.players.forEach((p, i) => { if (p.bot) botThink(s, i, now); });
      const b0 = s.bump || 0;
      if (s.mode === 'arenes') {
        if (s.itemsOn && now >= s.nextItem) { if (s.items.length < 2) spawnItem(s, now); s.nextItem = now + 6000 + U.rnd(4000); }
        for (let k = 0; k < 5; k++) physicsArena(s, now - (4 - k) * 10);
      } else for (let k = 0; k < 5; k++) physicsClassic(s, now);
      if ((s.bump || 0) > b0) fx(s, 'bad');
      const alive = s.tops.map((t, i) => t.out ? -1 : i).filter(i => i >= 0);
      if (alive.length <= 1) {
        s.phase = 'end'; s.nextAt = now + 2200;
        if (alive.length === 1) {
          s.roundWin = alive[0]; s.scores[alive[0]]++; fx(s, 'good');
          if (s.scores[alive[0]] >= s.target) { s.matchOver = true; s.winners = [alive[0]]; s.nextAt = now + 1500; }
        }
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.phase === 'pick') return '🥋 Choisissez vos lutteurs · ' + Math.max(0, Math.ceil((s.pickEnd - s.now) / 1000)) + ' s';
      const ar = s.mode === 'arenes' ? ' · ' + ARENAS[s.arena].name : '';
      if (s.phase === 'end') return s.roundWin >= 0 ? '🏆 Manche pour <b>' + U.esc(s.players[s.roundWin].name) + '</b> !' : 'Égalité, on recommence !';
      if (s.cd > 0) return '⏱️ Manche ' + s.round + ar + ' · <b>' + s.cd + '</b>';
      return 'Manche ' + s.round + ar + ' · premier à <b>' + s.target + '</b>';
    },
    render(root, s, v) {
      if (s.phase === 'pick') return renderPick(root, s, v);
      renderPlay(root, s, v);
    },
  });

  /* ---------- dessin ---------- */
  // lutteur vu de dessus : corps, mawashi (ceinture) aux couleurs du joueur, tête avec chignon
  function drawSumo(ctx, X, Y, r, F, col, ang, avatar) {
    ctx.save(); ctx.translate(X, Y);
    ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.3, r * 1.05, r * 0.95, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
    ctx.rotate(ang);
    // bras
    ctx.fillStyle = F.skin; ctx.strokeStyle = '#0005'; ctx.lineWidth = Math.max(1, r * 0.06);
    [-1, 1].forEach(sd => { ctx.beginPath(); ctx.ellipse(r * 0.35, sd * r * 0.82, r * 0.42, r * 0.24, sd * 0.5, 0, 7); ctx.fill(); ctx.stroke(); });
    // corps
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fill(); ctx.stroke();
    // mawashi
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, Math.PI * 0.55, Math.PI * 1.45); ctx.lineWidth = r * 0.3; ctx.strokeStyle = col; ctx.stroke();
    // tête vue de dessus : cheveux plaqués, front devant, chignon (mage) derrière
    ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.4, 0, 7); ctx.fillStyle = F.skin; ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.24, 0, r * 0.35, 0, 7); ctx.fillStyle = F.hair; ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.02, 0, r * 0.2, r * 0.1, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(r * 0.33, -r * 0.1, r * 0.08, 0, 7); ctx.fillStyle = '#ffffff33'; ctx.fill();
    ctx.restore();
    // avatar du joueur sur le ventre
    ctx.font = Math.floor(r * 0.7) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (avatar) ctx.fillText(avatar, X - Math.cos(ang) * r * 0.38, Y - Math.sin(ang) * r * 0.38 + 1);
  }
  function primPath(ctx, P, sc, cx) {
    ctx.beginPath();
    if (P.c) { ctx.arc(cx + P.c[0] * sc, cx + P.c[1] * sc, P.c[2] * sc, 0, 7); return; }
    const b = P.b; ctx.save(); ctx.translate(cx + b[0] * sc, cx + b[1] * sc); if (b[4]) ctx.rotate(b[4]);
    ctx.rect(-b[2] * sc, -b[3] * sc, b[2] * 2 * sc, b[3] * 2 * sc); ctx.restore();
  }
  function drawArena(ctx, st, W, sc, cx, el) {
    const A = ARENAS[st.arena], k = st.k || 1, S = sc * k;
    ctx.fillStyle = '#0b2545'; ctx.fillRect(0, 0, W, W);
    // eau tout autour
    ctx.strokeStyle = '#ffffff10'; ctx.lineWidth = 2;
    for (let y = 20; y < W; y += 34) { ctx.beginPath(); for (let x = 0; x <= W; x += 20) ctx.lineTo(x, y + Math.sin(x / 40 + el * 2 + y) * 4); ctx.stroke(); }
    const th = el * (A.spin || 0);
    ctx.save();
    if (A.spin) { ctx.translate(cx, cx); ctx.rotate(th); ctx.translate(-cx, -cx); }
    A.add.forEach(P => { primPath(ctx, P, S, cx); ctx.lineWidth = 14; ctx.strokeStyle = '#8d5524'; ctx.stroke(); });
    const g = ctx.createRadialGradient(cx, cx, 10, cx, cx, S); g.addColorStop(0, A.floor[0]); g.addColorStop(1, A.floor[1]);
    A.add.forEach(P => { primPath(ctx, P, S, cx); ctx.fillStyle = g; ctx.fill(); });
    // tawara (bord en paille) pour le dohyo et le manège
    if (A.id === 'dohyo' || A.id === 'manege') { ctx.beginPath(); ctx.arc(cx, cx, S * 0.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#8d552455'; ctx.stroke(); }
    if (A.spin) { for (let q = 0; q < 8; q++) { ctx.beginPath(); ctx.moveTo(cx, cx); ctx.lineTo(cx + Math.cos(q * Math.PI / 4) * S, cx + Math.sin(q * Math.PI / 4) * S); ctx.strokeStyle = '#00000014'; ctx.lineWidth = 6; ctx.stroke(); } }
    // zones
    (A.ice || []).forEach(P => { primPath(ctx, P, S, cx); ctx.fillStyle = '#d6f0ffcc'; ctx.fill(); });
    (A.ice || []).forEach(P => { if (P.c) for (let q = 0; q < 5; q++) { ctx.beginPath(); const a0 = q * 1.3; ctx.moveTo(cx + (P.c[0] + Math.cos(a0) * P.c[2] * 0.2) * S, cx + (P.c[1] + Math.sin(a0) * P.c[2] * 0.2) * S); ctx.lineTo(cx + (P.c[0] + Math.cos(a0) * P.c[2] * 0.6) * S, cx + (P.c[1] + Math.sin(a0) * P.c[2] * 0.6) * S); ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = 2; ctx.stroke(); } });
    (A.mud || []).forEach(P => { primPath(ctx, P, S, cx); ctx.fillStyle = '#6d4c41cc'; ctx.fill(); for (let q = 0; q < 6; q++) { ctx.beginPath(); ctx.arc(cx + (P.c[0] + Math.cos(q) * P.c[2] * 0.5) * S, cx + (P.c[1] + Math.sin(q * 2) * P.c[2] * 0.4) * S, 5, 0, 7); ctx.fillStyle = '#4e342e'; ctx.fill(); } });
    (A.belt || []).forEach(B => {
      primPath(ctx, B, S, cx); ctx.fillStyle = '#455a64'; ctx.fill();
      const b = B.b, n = 6, off = (el * 0.9 / (b[3] * 2 / n)) % 1;
      ctx.save(); primPath(ctx, B, S, cx); ctx.clip();
      for (let q = -1; q <= n; q++) {
        const yy = b[1] - b[3] + ((q + (B.dir[1] > 0 ? off : 1 - off)) / n) * b[3] * 2, ax = cx + b[0] * S, ay = cx + yy * S, d = B.dir[1] * b[2] * S * 0.5;
        ctx.beginPath(); ctx.moveTo(ax - b[2] * S * 0.6, ay - d); ctx.lineTo(ax, ay + d); ctx.lineTo(ax + b[2] * S * 0.6, ay - d); ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 4; ctx.stroke();
      }
      ctx.restore();
    });
    (A.boost || []).forEach(B => {
      const x = cx + B[0] * S, y = cx + B[1] * S;
      ctx.beginPath(); ctx.arc(x, y, 0.09 * S, 0, 7); ctx.fillStyle = '#ff9f1c'; ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(B[2]); ctx.beginPath();
      for (const o of [-0.03, 0.03]) { ctx.moveTo((o - 0.03) * S, -0.04 * S); ctx.lineTo((o + 0.02) * S, 0); ctx.lineTo((o - 0.03) * S, 0.04 * S); }
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
    });
    (A.bmp || []).forEach(P => {
      const x = cx + P[0] * S, y = cx + P[1] * S, pulse = 1 + Math.sin(el * 6) * 0.05;
      ctx.beginPath(); ctx.arc(x, y, P[2] * S * pulse, 0, 7); ctx.fillStyle = '#e63946'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, P[2] * S * 0.55, 0, 7); ctx.fillStyle = '#ffccd5'; ctx.fill();
    });
    ctx.restore();
    // trous
    (A.sub || []).forEach(P => { primPath(ctx, P, S, cx); ctx.fillStyle = '#0b2545'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#8d5524'; ctx.stroke(); });
    // piliers
    (A.pil || []).forEach(P => {
      const x = cx + P[0] * S, y = cx + P[1] * S, r = P[2] * S;
      ctx.beginPath(); ctx.arc(x + 4, y + 6, r, 0, 7); ctx.fillStyle = '#0004'; ctx.fill();
      const pg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r); pg.addColorStop(0, '#d7ccc8'); pg.addColorStop(1, '#6d4c41');
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = pg; ctx.fill();
    });
    // bandes
    (A.blk || []).forEach(B => {
      ctx.fillStyle = '#0004'; ctx.fillRect(cx + (B[0] - B[2]) * S + 3, cx + (B[1] - B[3]) * S + 5, B[2] * 2 * S, B[3] * 2 * S);
      ctx.fillStyle = '#e63946'; ctx.fillRect(cx + (B[0] - B[2]) * S, cx + (B[1] - B[3]) * S, B[2] * 2 * S, B[3] * 2 * S);
      ctx.fillStyle = '#fff'; for (let q = -B[2]; q < B[2]; q += 0.16) ctx.fillRect(cx + (B[0] + q) * S, cx + (B[1] - B[3]) * S, 0.08 * S, B[3] * 2 * S);
    });
    // bras du moulin
    if (A.arm) {
      const ang = el * A.arm.om, L = A.arm.len * S;
      ctx.save(); ctx.translate(cx, cx); ctx.rotate(ang);
      ctx.fillStyle = '#0004'; ctx.fillRect(-L + 4, -A.arm.w * S + 6, 2 * L, 2 * A.arm.w * S);
      ctx.fillStyle = '#5d4037'; ctx.fillRect(-L, -A.arm.w * S, 2 * L, 2 * A.arm.w * S);
      ctx.fillStyle = '#ffd60a'; for (let q = -L; q < L; q += 26) ctx.fillRect(q, -A.arm.w * S, 12, 2 * A.arm.w * S);
      ctx.restore();
    }
  }

  function renderPick(root, s, v) {
    const mine = v.me.filter(i => !s.players[i].bot);
    const sig = 'pick|' + s.gameNo + '|' + mine.join() + '|' + s.pick.join();
    if (root._key === sig) return;
    root._key = sig; root.innerHTML = '';
    const bar = (lab, val) => U.h('div.su-bar', null, U.h('span', null, lab), U.h('i', null, U.h('b', { style: { width: Math.round(val * 100) + '%' } })));
    root.append(U.h('div.su-title', null, '🥋 Choisis ton lutteur'));
    const grid = U.h('div.su-grid');
    FIGHTERS.forEach((F, k) => {
      const cv = U.h('canvas.su-mini', { width: 120, height: 120 });
      const c = cv.getContext('2d'); drawSumo(c, 60, 62, 26 + F.r * 180, F, '#8338ec', -Math.PI / 2, '');
      const takers = s.players.map((p, i) => s.pick[i] === k ? p.avatar : '').join('');
      const card = U.h('div.su-card', null, cv, U.h('div.su-nm', null, F.name), U.h('div.su-tg', null, F.tag),
        bar('Vitesse', Math.min(1, F.a / 1.4)), bar('Poids', Math.min(1, F.m / 2.6)), bar('Élan', Math.min(1, F.d / 1.65)),
        U.h('div.su-who', null, takers || ' '));
      // un bouton par joueur de cet appareil
      const btns = U.h('div.su-btns', null, mine.map(i => U.h('button.su-pickb' + (s.pick[i] === k ? '.on' : ''), { style: { '--pc': s.players[i].color }, onclick: () => v.send(i, { fighter: k }) }, mine.length > 1 ? s.players[i].avatar : (s.pick[i] === k ? '✓ Choisi' : 'Choisir'))));
      card.append(btns);
      grid.append(card);
    });
    root.append(grid);
    const waiting = s.players.map((p, i) => s.pick[i] == null ? p.avatar + ' ' + p.name : null).filter(Boolean);
    root.append(U.h('div.su-wait', null, waiting.length ? 'On attend : ' + waiting.join(', ') : 'C\'est parti !'));
  }

  function renderPlay(root, s, v) {
    const humans = v.me.filter(i => !s.players[i].bot);
    root._s = s; root._v = v; root._t = performance.now();
    const key = s.gameNo + '|' + humans.join(',') + '|' + s.mode + s.joy;
    if (root._key !== key) {
      root._key = key; root.innerHTML = '';
      const cv = U.h('canvas.py-cv.su-cv', { width: 640, height: 640 });
      root._count = U.h('div.db-count.hidden');
      root._banner = U.h('div.su-banner.hidden');
      const mid = U.h('div.pa-mid', null, cv, root._count, root._banner);
      root._btns = {};
      if (s.joy) {
        const pad = (p, flip) => {
          const pl = s.players[p];
          const go = U.h('button.pa-shoot.su-go', { style: { '--pc': pl.color } }, U.h('span', null, '💨'), U.h('small', null, 'Foncer'));
          go.addEventListener('pointerdown', e => { e.preventDefault(); root._v.send(p, { tap: 1 }); go.classList.add('on'); });
          ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => go.addEventListener(ev, () => go.classList.remove('on')));
          root._btns[p] = go;
          return U.h('div.pa-pad', { style: { '--pc': pl.color } }, makeJoystick(pl.color, vec => root._v.send(p, { mv: vec }), flip), U.h('div.pa-side', null, U.h('div.pa-av', null, pl.avatar), go));
        };
        if (humans.length >= 2) root.append(partyLayout(humans, mid, p => pad(p, humans.indexOf(p) % 2 === 1)));
        else {
          root.append(mid); if (humans.length) root.append(pad(humans[0], false));
          // pencher : la toupie part du côté où l'on penche
          if (humans.length && !v.demo) { let last = 0, was = [0, 0]; Motion.toggle(mid, 'toupies', ([a, b]) => { let x = a / .3, y = b / .3; const d = Math.hypot(x, y), n = performance.now(); if (d < .16) x = y = 0; else if (d > 1) { x /= d; y /= d; } if (n - last < 40 || Math.hypot(x - was[0], y - was[1]) < .05) return; last = n; was = [x, y]; root._v.send(humans[0], { mv: [Math.round(x * 100) / 100, Math.round(y * 100) / 100] }); }, () => root._v.send(humans[0], { mv: [0, 0] })); }
        }
      } else {
        root.append(partyLayout(humans.length ? humans : [], mid, p => (root._btns[p] = partyBtn(s, p, 'Foncer !', () => v.send(p, { tap: 1 })))));
      }
      // clavier (ordinateur)
      if (window.__suKey) { document.removeEventListener('keydown', window.__suKey); document.removeEventListener('keyup', window.__suKey); }
      if (humans.length) {
        const keys = {}, p = humans[0];
        window.__suKey = e => {
          if (!root.isConnected) return;
          if (e.type === 'keydown' && e.key === ' ') { e.preventDefault(); if (!e.repeat) root._v.send(p, { tap: 1 }); return; }
          if (!root._s.joy || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'z', 'q', 's', 'd', 'w', 'a'].includes(e.key)) return;
          e.preventDefault(); if (e.repeat) return;
          if (e.type === 'keydown') keys[e.key] = 1; else delete keys[e.key];
          const x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.q || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.z || keys.w ? 1 : 0), n = Math.hypot(x, y) || 1;
          root._v.send(p, { mv: [x / n, y / n] });
        };
        document.addEventListener('keydown', window.__suKey); document.addEventListener('keyup', window.__suKey);
      }
      const ctx = cv.getContext('2d');
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        const st = root._s, dt = Math.min(0.12, (performance.now() - root._t) / 1000);
        const W = cv.width, sc = W / 2 / 1.12, cx = W / 2;
        const el = Math.max(0, ((st.now || 0) + dt * 1000 - st.roundStart) / 1000);
        ctx.clearRect(0, 0, W, W);
        if (st.mode === 'arenes') drawArena(ctx, st, W, sc, cx, el);
        else {
          ctx.beginPath(); ctx.arc(cx, cx, 1.08 * sc, 0, 7); ctx.fillStyle = '#0b2545'; ctx.fill();
          ctx.beginPath(); ctx.arc(cx, cx, st.R * sc, 0, 7);
          const g = ctx.createRadialGradient(cx, cx, 10, cx, cx, st.R * sc); g.addColorStop(0, '#fefae0'); g.addColorStop(1, '#e9c46a');
          ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#e76f51'; ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cx, st.R * sc * 0.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#e76f5155'; ctx.stroke();
        }
        // bonus
        (st.items || []).forEach(it => {
          const X = cx + it.x * sc, Y = cx + it.y * sc, b = Math.sin((st.now - it.at) / 200 + it.x * 9) * 3;
          ctx.beginPath(); ctx.arc(X, Y + b, 18, 0, 7); ctx.fillStyle = '#ffffffdd'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd60a'; ctx.stroke();
          ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText({ force: '💪', big: '🍙', turbo: '⚡' }[it.k], X, Y + b + 1);
        });
        (st.tops || []).forEach((t, i) => {
          let x = t.x, y = t.y, scale = 1;
          if (!t.out && st.phase === 'play' && st.cd === 0) { x += t.vx * dt; y += t.vy * dt; }
          if (t.out) { scale = Math.max(0, 1 - (st.now - t.fall) / 700); if (scale <= 0) return; }
          const F = statsOf(st, i), big = t.big > st.now ? 1.45 : 1;
          const X = cx + x * sc, Y = cx + y * sc, r = F.r * big * sc * scale;
          const col = st.players[i].color;
          const ang = st.joy ? t.ang : t.ang + spinOf(st, i) * t.dir * dt;
          if (st.mode === 'arenes') {
            if (t.turbo > st.now) { ctx.beginPath(); ctx.arc(X, Y, r * 1.35, 0, 7); ctx.fillStyle = '#ffd60a55'; ctx.fill(); }
            if (t.pw > 0) { ctx.beginPath(); ctx.arc(X, Y, r * 1.25, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = '#ff006e'; ctx.stroke(); }
            const face = st.joy ? t.ang : Math.hypot(t.vx, t.vy) > 0.08 ? Math.atan2(t.vy, t.vx) : Math.atan2(-t.y, -t.x);
            drawSumo(ctx, X, Y, r, F, col, face, st.players[i].avatar);
          } else {
            ctx.save(); ctx.translate(X, Y);
            ctx.beginPath(); ctx.arc(3, 5, r, 0, 7); ctx.fillStyle = '#0004'; ctx.fill();
            ctx.rotate(t.ang * 3);
            for (let q = 0; q < 6; q++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, q * Math.PI / 3, (q + 0.5) * Math.PI / 3); ctx.fillStyle = q % 2 ? col : '#fff'; ctx.fill(); }
            ctx.restore();
            ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
            ctx.font = Math.floor(r * 1.1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(st.players[i].avatar, X, Y + 2);
          }
          if (!t.out) {
            // flèche : direction de l'élan
            const L = r + 26, ready = st.now >= t.cool;
            ctx.globalAlpha = st.joy && !ready ? 0.35 : 1;
            ctx.beginPath(); ctx.moveTo(X + Math.cos(ang) * (r + 6), Y + Math.sin(ang) * (r + 6)); ctx.lineTo(X + Math.cos(ang) * L, Y + Math.sin(ang) * L);
            ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
            ctx.beginPath(); ctx.arc(X + Math.cos(ang) * L, Y + Math.sin(ang) * L, 7, 0, 7); ctx.fillStyle = col; ctx.fill();
            ctx.globalAlpha = 1;
          }
        });
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    root._count.textContent = s.cd > 0 ? String(s.cd) : '';
    root._count.classList.toggle('hidden', !(s.cd > 0));
    // nom de l'arène au début de la manche
    const showB = s.mode === 'arenes' && s.phase === 'play' && s.now < s.roundStart + 600;
    if (showB) root._banner.textContent = ARENAS[s.arena].name;
    root._banner.classList.toggle('hidden', !showB);
    for (const p in root._btns) {
      const t = s.tops && s.tops[p];
      root._btns[p].classList.toggle('off', !!(t && t.out));
      if (s.joy) root._btns[p].classList.toggle('wait', !!(t && s.now < t.cool));
    }
  }

  if (typeof window !== 'undefined') window.__sumo = { ARENAS, FIGHTERS, inside };
})();
