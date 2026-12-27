/* Tour infernale — 1 à 4 joueurs, façon Tricky Towers : chacun construit sa tour en même temps avec des pièces de Tetris.
   Vraie physique des corps rigides (planck.js, portage JavaScript de Box2D) : les pièces glissent, pivotent,
   la tour penche et peut s'écrouler. Course : premier à tenir au-dessus de la ligne. Survie : chaque pièce tombée coûte un cœur. */
'use strict';
(function () {
  const PL = () => (typeof window !== 'undefined' && window.planck) || (typeof globalThis !== 'undefined' && globalThis.planck) || null;
  const BASE_HW = 2.5;              // demi-largeur du socle (en cases)
  const DT = 1 / 60, STEPS = 3;     // 3 pas de physique par tour de boucle (50 ms)
  const FAST = 18, SLAM = 6, LOST_Y = -8, HOLD_MS = 2000, SPAWN_GAP = 9;   // chute rapide, coup à l'atterrissage, apparition bien au-dessus
  const COLORS = { I: '#4cc9f0', O: '#ffd60a', T: '#c77dff', L: '#f77f00', J: '#3a86ff', S: '#52b788', Z: '#ef476f' };
  // cases de chaque pièce, centrées sur son centre de gravité
  const SHAPES = (() => {
    const raw = {
      I: [[-1.5, 0], [-0.5, 0], [0.5, 0], [1.5, 0]], O: [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]],
      T: [[-1, 0], [0, 0], [1, 0], [0, 1]], L: [[-1, 0], [0, 0], [1, 0], [1, 1]], J: [[-1, 0], [0, 0], [1, 0], [-1, 1]],
      S: [[-1, 0], [0, 0], [0, 1], [1, 1]], Z: [[-1, 1], [0, 1], [0, 0], [1, 0]],
    };
    const out = {};
    for (const k in raw) {
      const c = raw[k], mx = c.reduce((a, p) => a + p[0], 0) / 4, my = c.reduce((a, p) => a + p[1], 0) / 4;
      out[k] = c.map(p => [p[0] - mx, p[1] - my]);
    }
    return out;
  })();
  const KINDS = Object.keys(SHAPES);
  const COLS = Array.from({ length: 10 }, (_, i) => -2.25 + i * 0.5);   // demi-colonnes au-dessus du socle
  const R3 = v => Math.round(v * 1000) / 1000;
  /* Matières : bois (normal), pierre (lourde), glace (glisse), caoutchouc (rebondit).  [densité, frottement, rebond] */
  const MATS = { n: [1, 0.8, 0], p: [2.4, 0.9, 0], g: [0.9, 0.22, 0], c: [0.8, 0.9, 0.35] }, MNAME = { p: '🪨', g: '🧊', c: '🏀' };
  const REACH = 3.3;      // le curseur va de -REACH à +REACH (en cases)
  /* Vent : le même pour toutes les tours. Calme, annonce, puis rafale de plus en plus forte ; s.wind.v va de -1 à 1. */
  function wind(s, now) {
    const w = s.wind || (s.wind = { v: 0, dir: 0, at: 0, end: now + 7000, n: 0 });
    if (now >= w.end) {
      if (w.dir) { w.dir = 0; w.end = now + 3500 + Math.random() * 4500; }
      else { w.n++; w.dir = Math.random() < 0.5 ? -1 : 1; w.f = Math.min(1, 0.55 + w.n * 0.07) * (0.85 + Math.random() * 0.15); w.at = now + 1300; w.end = w.at + 2600 + Math.random() * 1800; fx(s, 'up'); }
    }
    const goal = w.dir && now >= w.at ? w.dir * w.f * (0.82 + 0.18 * Math.sin(now / 260)) : 0;
    w.v += (goal - w.v) * 0.12; if (Math.abs(w.v) < 0.004 && !goal) w.v = 0; w.v = R3(w.v);
  }
  const NUDGE = 0.5;      // un appui sur ◀ ou ▶ : une demi-case
  // décale x pour que les cases de la pièce tombent pile sur les colonnes du socle, ou sur les demi-colonnes (pas = 0.5)
  function snapX(kind, ang, x, pas = 1) {
    const c = SHAPES[kind][0], wx = x + c[0] * Math.cos(ang) - c[1] * Math.sin(ang);
    return R3(x - (wx - Math.round(wx / pas) * pas));
  }
  const rotCells = (kind, rot) => SHAPES[kind].map(([x, y]) => { for (let k = 0; k < rot; k++) [x, y] = [-y, x]; return [x, y]; });

  /* ---------- mondes physiques (seulement sur le téléphone qui fait tourner la partie) ---------- */
  const WORLDS = new Map();   // id de partie → [un monde par joueur]
  function newWorld() {
    const P = PL();
    const w = new P.World({ gravity: P.Vec2(0, -10) });
    const base = w.createBody({ type: 'kinematic', position: P.Vec2(0, -0.5) });
    base.createFixture(P.Box(BASE_HW, 0.5), { friction: 0.9 });
    const T = { w, base, bodies: new Map(), active: null, contact: false, nextId: 1 };
    w.on('begin-contact', c => {
      const a = c.getFixtureA().getBody(), b = c.getFixtureB().getBody();
      // la pièce qu'on dirige peut glisser contre la tour sans se poser ;
      // elle ne se lâche que si un morceau de la tour qui bouge vient la heurter
      if (!T.active) return;
      const o = a === T.active.body ? b : b === T.active.body ? a : null;
      if (o && o.isDynamic() && o.getLinearVelocity().length() > 1.6) T.contact = true;
    });
    return T;
  }
  function makePiece(T, kind, x, y, ang, active, id, m) {
    const P = PL(), M = MATS[m] || MATS.n;
    // la pièce qu'on dirige est « cinématique » et sans contact : elle va exactement où on la met,
    // sans pousser ni accrocher les voisines quand elle glisse contre elles
    const body = T.w.createBody({ type: active ? 'kinematic' : 'dynamic', position: P.Vec2(x, y), angle: ang || 0 });
    SHAPES[kind].forEach(c => body.createFixture(P.Box(0.495, 0.495, P.Vec2(c[0], c[1]), 0), { density: M[0], friction: M[1], restitution: M[2], isSensor: !!active }));
    body.setAngularDamping(0.4);
    id = id || T.nextId++; T.nextId = Math.max(T.nextId, id + 1);
    body.setUserData({ id, kind, m: m || 'n' });
    T.bodies.set(id, body);
    return body;
  }
  // les mondes existent-ils encore ? (partie reprise après une coupure : on reconstruit depuis l'état)
  function worldsOf(s) {
    let W = WORLDS.get(s.gid);
    if (W || !PL()) return W || null;
    W = s.players.map((_, p) => {
      const T = newWorld();
      (s.tw[p].pc || []).forEach(q => {
        const b = makePiece(T, q[1], q[2], q[3], q[4], !!q[5], q[0], q[6]);
        if (q[5]) T.active = { body: b, kind: q[1], rot: s.tw[p].rot || 0 };
      });
      return T;
    });
    WORLDS.set(s.gid, W);
    if (WORLDS.size > 6) WORLDS.delete(WORLDS.keys().next().value);
    return W;
  }
  // la pièce chevaucherait-elle quelque chose à cette position ?
  // hx, hy : demi-taille des cases testées, à l'horizontale et à la verticale du monde. Un peu moins que 0,5
  // sur un côté permet à la pièce de glisser collée contre une voisine sans « accrocher » son coin.
  function overlaps(T, kind, x, y, ang, skip, hx, hy) {
    hx = hx || 0.47; hy = hy || hx;
    if (Math.round(ang / (Math.PI / 2)) % 2) [hx, hy] = [hy, hx];   // pièce tournée d'un quart de tour
    const P = PL(), xf = P.Transform(P.Vec2(x, y), ang);
    const probe = SHAPES[kind].map(c => P.Box(hx, hy, P.Vec2(c[0], c[1]), 0));
    let hit = false;
    T.w.queryAABB(P.AABB(P.Vec2(x - 2.6, y - 2.6), P.Vec2(x + 2.6, y + 2.6)), fx => {
      if (fx.getBody() === skip) return true;
      for (const sh of probe) if (P.testOverlap(sh, 0, fx.getShape(), 0, xf, fx.getBody().getTransform())) { hit = true; return false; }
      return true;
    });
    return hit;
  }
  const SIDE = [0.46, 0.44], DOWN = [0.44, 0.49];   // déplacement sur le côté / descente
  // hauteur de la tour : le haut des pièces posées et immobiles, au-dessus du socle
  function towerTop(T) {
    let top = 0;
    T.bodies.forEach(b => {
      if (T.active && b === T.active.body) return;
      if (b.getLinearVelocity().length() > 1) return;
      for (let f = b.getFixtureList(); f; f = f.getNext()) {
        const ab = f.getAABB(0);
        if (ab.lowerBound.y > -0.6 && Math.abs(ab.lowerBound.x + ab.upperBound.x) / 2 < BASE_HW + 2) top = Math.max(top, ab.upperBound.y);
      }
    });
    return top;
  }
  function highestAny(T) {
    let top = 0;
    T.bodies.forEach(b => {
      if (T.active && b === T.active.body) return;
      for (let f = b.getFixtureList(); f; f = f.getNext()) top = Math.max(top, f.getAABB(0).upperBound.y);
    });
    return top;
  }

  /* ---------- déroulement ---------- */
  function spawn(s, p, now) {
    const T = worldsOf(s)[p], t = s.tw[p];
    const kind = t.next;
    if (!s.bag[p].length) s.bag[p] = U.shuffle(KINDS.slice());
    const m = t.nm || 'n', q = Math.random(); t.next = s.bag[p].pop(); t.nm = !s.meteo || t.placed < 3 ? 'n' : q < 0.11 ? 'p' : q < 0.17 ? 'g' : q < 0.23 ? 'c' : 'n';
    const body = makePiece(T, kind, snapX(kind, 0, 0), Math.max(highestAny(T), t.h) + SPAWN_GAP, 0, true, 0, m); t.to = null; t.sp = (t.sp || 0) + 1;
    T.active = { body, kind, rot: 0 }; T.contact = false;
    t.fast = false; t.rot = 0; t.spawnAt = now;
    t.speed = s.mode === 'survie' ? Math.min(4.5, 1.9 + t.placed * 0.035) : 2;
    t.speed *= lvMix(s, p, 0.7, 1, 1.3);
  }
  function release(s, p, now, slam) {
    const T = worldsOf(s)[p], A = T.active; if (!A) return;
    for (let f = A.body.getFixtureList(); f; f = f.getNext()) f.setSensor(false);   // tant qu'on la dirige, elle ne pousse rien
    A.body.setDynamic(); A.body.setAwake(true);
    // posée doucement… ou lâchée en chute rapide : elle frappe la tour d'un coup sec
    A.body.setLinearVelocity(PL().Vec2(0, slam ? -SLAM : -0.4)); A.body.setAngularVelocity(0);
    T.active = null; T.contact = false; s.tw[p].placed++; s.tw[p].wait = now + 300;
    if (slam) s.tw[p].slamAt = now;
  }
  function snapshot(s, p) {
    const T = worldsOf(s)[p], pc = [];
    T.bodies.forEach((b, id) => { const q = b.getPosition(); pc.push([id, b.getUserData().kind, R3(q.x), R3(q.y), R3(b.getAngle()), T.active && T.active.body === b ? 1 : 0, b.getUserData().m]); });
    s.tw[p].pc = pc; s.tw[p].ba = R3(T.base.getAngle());
  }
  function doMove(s, p, d) {
    const T = worldsOf(s)[p], A = T.active; if (!A) return false;
    const q = A.body.getPosition(), nx = R3(q.x + d);
    if (Math.abs(nx) > 6 || overlaps(T, A.kind, nx, q.y, A.body.getAngle(), A.body, ...SIDE)) return false;
    A.body.setPosition(PL().Vec2(nx, q.y)); A.body.setAwake(true);
    return true;
  }
  // la pièce rejoint le curseur (par demi-case), et le vent la pousse un peu
  function follow(s, p, T, A) {
    const t = s.tw[p], q = A.body.getPosition(), ang = A.body.getAngle(), w = (s.meteo && !s.players[p].bot ? s.wind.v * lvMix(s, p, 0.35, 0.8, 1.15) : 0) - (t.dr || 0); t.dr = (t.dr || 0) + U.clamp(w, -0.02, 0.02);
    if (t.to == null && !t.dr) return; if (t.to == null) t.to = q.x - t.dr;
    const d = U.clamp(snapX(A.kind, ang, t.to, NUDGE) + t.dr - q.x, -0.3, 0.3); if (Math.abs(d) < 0.002) return;
    for (const k of [1, 0.4, 0.1]) { const nx = q.x + d * k; if (Math.abs(nx) <= 6 && !overlaps(T, A.kind, nx, q.y, ang, A.body, ...SIDE)) { A.body.setPosition(PL().Vec2(nx, q.y)); return; } }
  }
  // le vent pousse les pièces posées, plus fort en hauteur, et fait balancer le socle
  function blow(s, p, T) {
    const P = PL(), v = s.meteo ? s.wind.v * lvMix(s, p, 0.55, 1, 1.3) : 0, h = s.tw[p].h || 0, a = -v * 0.026 * Math.min(1, 7 / (h + 1));
    T.base.setAngularVelocity(U.clamp((a - T.base.getAngle()) * 5, -0.08, 0.08));
    if (!v) return;
    T.bodies.forEach(b => { if (T.active && b === T.active.body) return; const y = b.getPosition().y; if (y > -1) b.applyForceToCenter(P.Vec2(v * (0.45 + Math.min(y, 12) * 0.012) * Math.min(4, b.getMass()), 0), true); });
  }
  function doRotate(s, p) {
    const T = worldsOf(s)[p], A = T.active; if (!A) return false;
    const q = A.body.getPosition(), na = A.body.getAngle() + Math.PI / 2, x0 = snapX(A.kind, na, q.x, NUDGE);
    for (const dx of [0, 0.5, -0.5, 1, -1]) {
      if (overlaps(T, A.kind, x0 + dx, q.y, na, A.body, 0.46, 0.46)) continue;
      A.body.setTransform(PL().Vec2(x0 + dx, q.y), na); A.body.setAwake(true);
      A.rot = (A.rot + 1) % 4; s.tw[p].rot = A.rot; if (s.tw[p].to != null && dx) s.tw[p].to += dx;
      return true;
    }
    return false;
  }

  /* ---------- robots : ils regardent le dessus de leur tour, puis essaient les places possibles
     « pour de faux » dans une copie du monde physique, quelques-unes à chaque instant ---------- */
  function surface(T, x) {
    const P = PL(); let best = -99;
    T.w.rayCast(P.Vec2(x, 80), P.Vec2(x, -1.2), (fx, pt, n, frac) => {
      if (T.active && fx.getBody() === T.active.body) return -1;
      best = Math.max(best, pt.y); return frac;
    });
    return best;
  }
  // toutes les places possibles (rotation, colonne), avec où la pièce se poserait
  function candidates(T, kind) {
    const memo = {};
    const H = x => { const k = Math.round(x * 100); return k in memo ? memo[k] : (memo[k] = surface(T, k / 100)); };
    const rots = kind === 'O' ? [0] : 'ISZ'.includes(kind) ? [0, 1] : [0, 1, 2, 3];
    const H0 = x => Math.max(0, H(x - 0.2), H(x + 0.2));
    const out = [];
    for (const rot of rots) {
      const cells = rotCells(kind, rot), cols = {};
      cells.forEach(([cx, cy]) => { const k = R3(cx); if (!(k in cols) || cy < cols[k]) cols[k] = cy; });
      const fr = cells[0][0] - Math.round(cells[0][0]);
      for (let k = -3; k <= 3; k++) {
        const x = R3(k - fr);
        let land = -99; const under = [];
        for (const k in cols) {
          const cx = +k; let h = -99, lo = 99;
          for (const dx of [-0.47, -0.25, 0, 0.25, 0.47]) { const v = H(x + cx + dx); h = Math.max(h, v); lo = Math.min(lo, v); }
          under.push([cols[k], h, lo]); land = Math.max(land, h - cols[k] + 0.5);
        }
        if (land < -50) continue;
        let gaps = 0, bumpy = 0, off = 0;
        under.forEach(([cy, h, lo]) => { if (h < -50) { off++; return; } gaps += Math.min(2, land + cy - 0.5 - h); bumpy += Math.min(1.5, h - lo); });
        const over = cells.filter(([cx]) => Math.abs(x + cx) > BASE_HW).length;   // cases au-delà du socle
        // dessus de la tour après la pose, par demi-colonnes : on le veut bas, plat et large
        const hs = COLS.map(H0);
        cells.forEach(([cx, cy]) => COLS.forEach((cxx, i) => { if (Math.abs(cxx - (x + cx)) < 0.5) hs[i] = Math.max(hs[i], land + cy + 0.5); }));
        let agg = 0, bump = 0, mx = 0;
        hs.forEach((h, i) => { agg += h; mx = Math.max(mx, h); if (i) bump += Math.abs(h - hs[i - 1]); });
        const tall = Math.max(...cells.map(c => c[1])) - Math.min(...cells.map(c => c[1]));
        out.push({ x, rot, land, base: agg / hs.length * 1.2 + mx * 0.4 + bump * 0.3 + gaps * 1.5 + bumpy * 0.6 + off * 4 + over * 2 + tall * 0.5 + Math.abs(x) * 0.1 });
      }
    }
    return out.sort((a, b) => a.base - b.base);
  }
  // essai dans une copie du monde : la pièce reste-t-elle en place, la tour bouge-t-elle ?
  function trial(T, kind, c, m) {
    const mt = MATS[m] || MATS.n;
    const P = PL(), w = new P.World({ gravity: P.Vec2(0, -10) });
    w.createBody({ type: 'static', position: P.Vec2(0, -0.5) }).createFixture(P.Box(BASE_HW, 0.5), { friction: 0.9 });
    const copies = [];
    T.bodies.forEach(b => {
      if (T.active && b === T.active.body) return;
      const q = b.getPosition(), far = q.y < c.land - 2.5 || Math.abs(q.x - c.x) > 4.5;
      const nb = w.createBody({ type: far ? 'static' : 'dynamic', position: P.Vec2(q.x, q.y), angle: b.getAngle(), linearVelocity: b.getLinearVelocity(), angularVelocity: b.getAngularVelocity() });
      for (let f = b.getFixtureList(); f; f = f.getNext()) nb.createFixture(f.getShape(), { density: f.getDensity(), friction: f.getFriction(), restitution: f.getRestitution() });
      if (!far) { nb.setAwake(b.isAwake()); copies.push([nb, q.x, q.y, b.getAngle()]); }
    });
    const a0 = c.rot * Math.PI / 2, y0 = c.land + 0.05;
    // petite poussée vers l'extérieur : une pièce en équilibre fragile finira par tomber
    const pc = w.createBody({ type: 'dynamic', position: P.Vec2(c.x, y0), angle: a0, linearVelocity: P.Vec2(0, -0.4), angularVelocity: c.x > 0 ? -0.5 : 0.5 });
    SHAPES[kind].forEach(q => pc.createFixture(P.Box(0.495, 0.495, P.Vec2(q[0], q[1]), 0), { density: mt[0], friction: mt[1], restitution: mt[2] }));
    pc.setAngularDamping(0.4);
    for (let k = 0; k < 60; k++) w.step(DT, 5, 2);
    const cp = pc.getPosition();
    if (cp.y < y0 - 1.5) return 40;   // la pièce tombe de la tour
    let moved = 0;
    copies.forEach(([b, x1, y1, a1]) => { const q = b.getPosition(); moved += Math.max(0, Math.abs(q.x - x1) + Math.abs(q.y - y1) + Math.abs(b.getAngle() - a1) * 0.7 - 0.04); });
    return Math.min(1, Math.abs(pc.getAngle() - a0) / 0.2) * 10 + Math.min(1, Math.abs(cp.x - c.x) / 0.3) * 5 + Math.min(12, moved * 4);
  }
  const BOT = {   // essais au total, essais par instant, réflexe (ms), chance de se tromper de place
    '1': { tries: 3, react: 380, miss: 0.45 },
    '2': { tries: 12, react: 260, miss: 0.12 },
    '3': { tries: 32, react: 140, miss: 0 },
  };
  const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  let tickT0 = 0;   // les essais des robots ne prennent pas plus de 4 ms par instant, pour ne pas ralentir le jeu
  function botStep(s, p, now) {
    const T = worldsOf(s)[p], t = s.tw[p], A = T.active; if (!A) return;
    const L = BOT[lvRob(s, p)] || BOT['2'];
    // réfléchir : quelques essais à chaque instant
    if (!T.plan || T.plan.body !== A.body) T.plan = { body: A.body, cands: candidates(T, A.kind).slice(0, L.tries), i: 0, pick: null };
    const pl = T.plan;
    if (!pl.pick) {
      // s'il reste peu de temps avant que la pièce touche, on se contente des essais déjà faits
      const hurry = pl.cands.length && A.body.getPosition().y - pl.cands[0].land < 2.2 + (t.speed || 1.5);
      while (pl.i < pl.cands.length && !hurry && (pl.i < 1 || clock() - tickT0 < 4)) { const c = pl.cands[pl.i]; c.score = c.base + trial(T, A.kind, c, A.body.getUserData().m); pl.i++; }
      if (pl.i < pl.cands.length && !hurry) return;
      const done = pl.cands.slice(0, Math.max(1, pl.i));
      const best = done.reduce((b, c) => (!b || (c.score != null ? c.score : c.base + 99) < (b.score != null ? b.score : b.base + 99) ? c : b), null) || { x: 0, rot: 0 };
      pl.pick = { x: best.x, rot: best.rot };
      if (Math.random() < L.miss) pl.pick.x += Math.random() < 0.5 ? -1 : 1;
    }
    if (now < (t.botAt || 0) || now - t.spawnAt < 400) return;
    t.botAt = now + L.react;
    const g = pl.pick;
    if (A.rot !== g.rot) { if (!doRotate(s, p)) g.rot = A.rot; return; }
    const x = A.body.getPosition().x;
    if (Math.abs(x - g.x) > 0.2) { if (!doMove(s, p, (g.x > x ? 1 : -1) * (Math.abs(x - g.x) < 0.75 ? NUDGE : 1))) g.x = x; return; }
    if (lvRob(s, p) === '3' || (lvRob(s, p) === '2' && now - t.spawnAt > 1600)) t.fast = true;
  }

  if (typeof window !== 'undefined') window.__tourinf = { WORLDS, candidates, trial, newWorld, makePiece };   // pour les tests

  function finish(s, winners, msg) { s.over = true; s.winners = winners; s.msg = msg; }

  registerGame({
    id: 'tourinf', name: 'Tour infernale', emoji: '🏗️', color: '#f77f00',
    tag: 'Empile les pièces sans tout faire tomber', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['course', 'Course'], ['survie', 'Survie']], def: 'course' },
      { key: 'goal', label: 'Ligne d\'arrivée', choices: [['14', 'Basse'], ['20', 'Moyenne'], ['28', 'Haute']], def: '20', when: ['mode', 'course'] },
      { key: 'meteo', label: 'Vent et matières', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lives', label: 'Cœurs', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3', when: ['mode', 'survie'] },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Maladroits'], ['2', 'Habiles'], ['3', 'Architectes']], def: '2' },
    ],
    rules: '<p>Des pièces de Tetris descendent au-dessus de <b>ta tour</b>. Fais glisser le <b>curseur</b> : la pièce suit ton doigt. Tourne-la avec <b>⟳</b> et garde <b>⬇</b> appuyé pour la lancer : elle frappe la tour d\'un coup sec. Au clavier : flèches et espace.</p>' +
      '<p>🌬️ <b>Le vent</b> se lève de plus en plus fort : il fait balancer la tour et dévie la pièce que tu tiens. Un fanion t\'annonce sa direction. Certaines pièces sont spéciales : <b>pierre</b> (lourde), <b>glace</b> (ça glisse) et <b>caoutchouc</b> (ça rebondit).</p>' +
      '<p>C\'est de la <b>vraie physique</b> : une pièce posée de travers glisse ou bascule, la tour penche… et peut s\'écrouler. Pose les pièces bien à plat et garde le poids au milieu du socle !</p>' +
      '<p><b>Course</b> : le premier dont la tour reste au-dessus de la ligne 🏁 pendant 2 secondes gagne.<br>' +
      '<b>Survie</b> : chaque pièce qui tombe de ta tour coûte un cœur, et les pièces descendent de plus en plus vite. Le dernier en jeu gagne ; en solo, pose le plus de pièces possible.</p>' +
      '<p>Chacun construit sa tour en même temps. Les tours des autres sont affichées à côté de la tienne.</p>',
    init(players, o, now) {
      now = now || Date.now();
      const s = {
        players, mode: o.mode === 'survie' ? 'survie' : 'course', goal: +o.goal || 20, meteo: o.meteo !== '0', lives: +o.lives || 3, lvl: o.lvl || '2',
        gid: Math.random().toString(36).slice(2), startAt: now + 3000, over: false,
      };
      s.bag = players.map(() => U.shuffle(KINDS.slice()));
      s.tw = players.map((_, p) => ({ pc: [], next: s.bag[p].pop(), placed: 0, fallen: 0, hearts: s.lives, h: 0, out: false, fast: false, speed: 1.5, wait: now + 3000, goalAt: 0, rot: 0 }));
      if (!PL()) s.noPhys = true;
      return s;
    },
    score: (s, p) => s.mode === 'survie' ? (s.tw[p].out ? '💀' : '❤'.repeat(Math.max(0, s.tw[p].hearts))) : Math.min(s.goal, Math.floor(s.tw[p].h)) + '/' + s.goal,
    active: s => s.players.map((_, i) => i).filter(i => !s.tw[i].out),
    noTurnCue: () => true,
    act(s, p, a, now) {
      if (s.over || !a || s.noPhys || !s.tw[p] || s.tw[p].out || now < s.startAt || !worldsOf(s)) return false;
      if (a.to != null) s.tw[p].to = U.clamp(+a.to || 0, -REACH, REACH);
      else if (a.mv) { const A = worldsOf(s)[p].active; if (A) s.tw[p].to = U.clamp((s.tw[p].to == null ? A.body.getPosition().x : s.tw[p].to) + (a.mv > 0 ? NUDGE : -NUDGE), -REACH, REACH); }
      else if (a.old) doMove(s, p, a.mv > 0 ? NUDGE : -NUDGE);
      else if (a.rot) doRotate(s, p);
      else if (a.fast != null) s.tw[p].fast = !!a.fast;
      return false;   // la boucle de jeu renvoie l'état 20 fois par seconde
    },
    tick(s, now) {
      if (s.over || s.noPhys) return false;
      const worlds = worldsOf(s); if (!worlds) return false;
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); } return true; }
      if (s.cd) { s.cd = 0; fx(s, 'go'); }
      const P = PL(); if (s.meteo) wind(s, now);
      tickT0 = clock();
      s.players.forEach((pl, p) => {
        const t = s.tw[p], T = worlds[p];
        if (!t.out) {
          if (!T.active && now >= t.wait) spawn(s, p, now);
          if (pl.bot) botStep(s, p, now);
        }
        for (let k = 0; k < STEPS; k++) {
          const A = T.active; blow(s, p, T); if (A && !pl.bot) follow(s, p, T, A);
          if (A) {
            // la pièce descend ; si elle va toucher quelque chose, on la pose en douceur à cet endroit
            const v = t.fast ? FAST : t.speed, q = A.body.getPosition(), ang = A.body.getAngle(), dy = v * DT;
            if (overlaps(T, A.kind, q.x, q.y - dy, ang, A.body, ...DOWN)) {
              let lo = 0, hi = dy;
              for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (overlaps(T, A.kind, q.x, q.y - m, ang, A.body, ...DOWN)) hi = m; else lo = m; }
              A.body.setPosition(P.Vec2(q.x, q.y - lo)); A.body.setLinearVelocity(P.Vec2(0, 0));
              const slam = t.fast && !pl.bot; release(s, p, now, slam); fx(s, slam ? 'boom' : 'tap');
            } else { A.body.setLinearVelocity(P.Vec2(0, -v)); A.body.setAngularVelocity(0); }
          }
          if (T.active && T.contact) { release(s, p, now); fx(s, 'tap'); }
          T.w.step(DT, 8, 3);
        }
        // pièces tombées dans le vide
        T.bodies.forEach((b, id) => {
          if (b.getPosition().y > LOST_Y) return;
          if (T.active && T.active.body === b) T.active = null;
          T.w.destroyBody(b); T.bodies.delete(id); t.fallen++;
          if (t.out) return;
          fx(s, 'down');
          if (s.mode === 'survie') { t.hearts--; if (t.hearts <= 0) { t.out = true; T.active = null; fx(s, 'lose'); } }
        });
        t.h = R3(towerTop(T));
        if (s.mode === 'course' && !s.over) {
          if (t.h >= s.goal) { if (!t.goalAt) t.goalAt = now; } else t.goalAt = 0;
          if (t.goalAt && now - t.goalAt >= HOLD_MS) {
            fx(s, 'win');
            const secs = Math.round((now - s.startAt) / 1000);
            finish(s, [p], '🏁 ' + U.esc(pl.avatar + ' ' + pl.name) + ' franchit la ligne en ' + secs + ' s (' + t.placed + ' pièces, ' + t.fallen + ' tombée' + (t.fallen > 1 ? 's' : '') + ')');
            if (s.players.length === 1) {
              const key = 'tourinf_c' + s.goal, rec = Store.get(key, 0);
              if (!rec || secs < rec) { Store.set(key, secs); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + rec + ' s';
            }
          }
        }
        snapshot(s, p);
      });
      if (s.mode === 'survie' && !s.over) {
        const alive = s.players.map((_, i) => i).filter(i => !s.tw[i].out);
        const kept = i => s.tw[i].placed - s.tw[i].fallen;
        if (s.players.length === 1 && !alive.length) {
          const n = kept(0), rec = Store.get('tourinf_best', 0);
          if (n > rec) Store.set('tourinf_best', n);
          finish(s, [], '🏗️ ' + s.tw[0].placed + ' pièces posées' + (n > rec ? '<br>🏆 Nouveau record !' : '<br>Record : ' + rec));
        } else if (s.players.length > 1 && alive.length <= 1) {
          const w = alive.length ? alive : (m => s.players.map((_, i) => i).filter(i => s.tw[i].placed === m))(Math.max(...s.tw.map(t => t.placed)));
          finish(s, w, s.players.map((pl, i) => U.esc(pl.avatar + ' ' + pl.name) + ' : ' + s.tw[i].placed + ' pièces posées').join('<br>'));
        }
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.noPhys) return '⚠️ Moteur physique introuvable';
      if (s.now < s.startAt) return 'Prêts ? <b>' + Math.ceil((s.startAt - s.now) / 1000) + '</b>';
      const w = s.wind; if (s.meteo && w && w.dir) return '🌬️ <b>' + (s.now < w.at ? 'Le vent se lève' : 'Rafale') + (w.dir > 0 ? ' ▶' : ' ◀') + '</b>';
      return s.mode === 'course' ? '🏁 Premier au-dessus de la ligne !' : '❤️ Ne laisse rien tomber !';
    },
    render(root, s, v) { renderTowers(root, s, v); },
  });

  /* ---------- affichage ---------- */
  function renderTowers(root, s, v) {
    root._s = s; root._v = v;
    // deux derniers états reçus, pour lisser le mouvement entre deux mises à jour
    if (s.seq !== root._seq) {
      root._seq = s.seq; root._prev = root._cur || null;
      root._cur = s.tw.map(t => new Map(t.pc.map(q => [q[0], q]))); root._at = performance.now();
    }
    const humans = v.me.filter(i => !s.players[i].bot);
    const key = s.gameNo + '|' + humans.join(',');
    if (root._key === key) return;
    root._key = key; root.innerHTML = '';
    const cv = U.h('canvas.ti-cv', { width: humans.length > 2 ? 960 : 720, height: humans.length > 2 ? 760 : 960 });
    root.append(U.h('div.ti-wrap.n' + Math.min(3, humans.length), null, cv));
    // une manette par joueur de cet appareil
    root._sl = {}; const KW = humans.length > 2 ? 24 : 34;
    // curseur : la pièce va sous le doigt ; il suit la pièce quand on ne le touche pas
    const slider = p => {
      const knob = U.h('i'), el = U.h('div.ti-sl', { role: 'slider', 'aria-label': 'Déplacer la pièce', 'aria-valuemin': -REACH, 'aria-valuemax': REACH }, U.h('b'), knob), S = root._sl[p] = { el, knob, id: null, x: 0, sent: null, sp: -1 };
      const put = x => { S.x = x; knob.style.left = 'calc(' + KW + 'px + ' + ((x + REACH) / (2 * REACH)).toFixed(4) + ' * (100% - ' + 2 * KW + 'px))'; };
      const mv = e => { const r = el.getBoundingClientRect(), k = KW, x = U.clamp((e.clientX - r.left - k) / (r.width - 2 * k), 0, 1) * 2 * REACH - REACH; put(x); const q = Math.round(x * 10) / 10; if (q !== S.sent) { S.sent = q; root._v.send(p, { to: q }); } };
      el.addEventListener('pointerdown', e => { e.preventDefault(); S.id = e.pointerId; S.sent = null; try { el.setPointerCapture(e.pointerId); } catch (er) { } el.classList.add('on'); mv(e); });
      el.addEventListener('pointermove', e => { if (e.pointerId === S.id) mv(e); });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => el.addEventListener(n, e => { if (e.pointerId === S.id) { S.id = null; el.classList.remove('on'); } }));
      el.addEventListener('contextmenu', e => e.preventDefault()); S.put = put; put(0); return el;
    };
    const pad = p => {
      const pl = s.players[p];
      const btn = (lab, a, cls) => {
        const el = U.h('button.ti-b' + (cls ? '.' + cls : ''), null, lab);
        const stop = () => { clearTimeout(el._d); clearInterval(el._r); if (a === 'fast' && el._on) { el._on = false; root._v.send(p, { fast: false }); } };
        el.addEventListener('pointerdown', e => {
          e.preventDefault(); stop();
          if (a === 'fast') { el._on = true; root._v.send(p, { fast: true }); return; }
          root._v.send(p, a);
          if (a.mv) el._d = setTimeout(() => { el._r = setInterval(() => root._v.send(p, a), 45); }, 190);
        });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, stop));
        el.addEventListener('contextmenu', e => e.preventDefault());
        return el;
      };
      return U.h('div.ti-pad', { style: { '--pc': pl.color } },
        humans.length > 1 ? U.h('span.ti-av', null, pl.avatar) : null,
        slider(p), U.h('div.ti-bs', null, btn('⟳', { rot: 1 }, 'rot'), btn('⬇', 'fast', 'down')));
    };
    if (humans.length) root.append(U.h('div.ti-pads' + (humans.length > 2 ? '.two' : ''), null, humans.map(pad)));
    // taille de l'aire de jeu : ce qui reste entre l'en-tête et les commandes, pour ne jamais couper les boutons
    const wrap = cv.parentNode, pads = root.querySelector('.ti-pads'), fit = () => {
      const cs = getComputedStyle(root), row = cs.flexDirection === 'row', R = cv.width / cv.height;
      const w = root.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), h = root.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (h < 60 || w < 60) return;
      const free = pads && !row ? h - pads.offsetHeight - 12 : h;
      const W2 = Math.floor(Math.min(row && pads ? w * 0.46 : w, Math.max(110, free) * R));
      if (W2 !== root._fw) { root._fw = W2; wrap.style.width = W2 + 'px'; }
    };
    root._fw = 0; fit();
    // clavier : flèches + espace
    if (window.__tiKey) { document.removeEventListener('keydown', window.__tiKey); document.removeEventListener('keyup', window.__tiKey); }
    if (humans.length) {
      const p = humans[0];
      window.__tiKey = e => {
        if (!root.isConnected) return;
        const k = e.key, down = e.type === 'keydown';
        if (k === 'ArrowLeft') { if (down) root._v.send(p, { mv: -1 }); }
        else if (k === 'ArrowRight') { if (down) root._v.send(p, { mv: 1 }); }
        else if (k === 'ArrowUp' || k === ' ') { if (down && !e.repeat) root._v.send(p, { rot: 1 }); }
        else if (k === 'ArrowDown') { if (!e.repeat) root._v.send(p, { fast: down }); }
        else return;
        e.preventDefault();
      };
      document.addEventListener('keydown', window.__tiKey); document.addEventListener('keyup', window.__tiKey);
    }
    const ctx = cv.getContext('2d'), cams = [];
    const loop = () => {
      if (!cv.isConnected || root._key !== key) return;
      if (!(root._fn = ((root._fn || 0) + 1) % 15)) fit();
      const st = root._s, vv = root._v, W = cv.width, H = cv.height;
      ctx.fillStyle = '#0b132b'; ctx.fillRect(0, 0, W, H);
      const n = st.players.length, mine = vv.me.filter(i => !st.players[i].bot);
      // ma tour en grand si je suis seul sur cet appareil, sinon des colonnes égales
      let cols;
      if (mine.length === 1 && n > 1) {
        const me = mine[0], others = st.players.map((_, i) => i).filter(i => i !== me), sw = W * 0.3;
        cols = [{ p: me, x: 0, y: 0, w: W - sw - 4, h: H, big: true }];
        others.forEach((p, k) => cols.push({ p, x: W - sw, y: k * H / others.length, w: sw, h: H / others.length - (k < others.length - 1 ? 4 : 0) }));
      } else cols = st.players.map((_, p) => ({ p, x: p * W / n, y: 0, w: W / n - (p < n - 1 ? 4 : 0), h: H, big: n === 1 }));
      const f = U.clamp((performance.now() - root._at) / 55, 0, 1);
      cols.forEach(c => drawTower(ctx, st, vv, c, root._prev, root._cur, f, cams));
      Object.keys(root._sl).forEach(p => {
        const S = root._sl[p], t = st.tw[p], a = t.pc.find(q => q[5]);
        if (S.id == null) { if (a) S.put(S.x + (U.clamp(t.to == null ? a[2] : t.to, -REACH, REACH) - S.x) * 0.35); }
        else if (S.sp !== t.sp && a) { S.sp = t.sp; root._v.send(+p, { to: S.sent == null ? S.x : S.sent }); }   // nouvelle pièce, doigt toujours posé
        S.sp = t.sp;
      });
      // compte à rebours
      const now = vv.now();
      if (now < st.startAt) {
        const t = String(Math.ceil((st.startAt - now) / 1000));
        ctx.font = '900 200px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 14; ctx.strokeStyle = '#0008';
        ctx.strokeText(t, W / 2, H / 2); ctx.fillStyle = '#fff'; ctx.fillText(t, W / 2, H / 2);
      }
      root._raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(root._raf); loop();
  }

  const skies = {};
  function drawTower(ctx, st, vv, c, prev, cur, f, cams) {
    const t = st.tw[c.p], pl = st.players[c.p];
    const unit = Math.min(c.w / 7.2, c.h / (c.big ? 12 : 11));
    const visH = c.h / unit;
    // pièces à l'écran, position lissée entre les deux derniers états
    const Pm = prev && prev[c.p];
    let act = null;
    const pcs = t.pc.map(q => {
      let x = q[2], y = q[3], a = q[4];
      const o = Pm && Pm.get(q[0]);
      if (o && Math.abs(o[4] - a) < 1.6) { x = o[2] + (x - o[2]) * f; y = o[3] + (y - o[3]) * f; a = o[4] + (a - o[4]) * f; }
      const r = { k: q[1], x, y, a, act: q[5], m: q[6] };
      if (q[5]) act = r;
      return r;
    });
    // caméra : suit le haut de la tour et garde la pièce qui descend visible
    let want = Math.max(0, t.h - visH * 0.4);
    if (act) want = Math.max(want, act.y + 2.2 - visH);
    if (st.mode === 'course') want = Math.min(want, Math.max(0, st.goal + 2 - visH * 0.5));
    if (act) want = Math.max(want, act.y + 2.2 - visH);
    cams[c.p] = cams[c.p] == null ? want : cams[c.p] + (want - cams[c.p]) * 0.08;
    const cam = cams[c.p];
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
    // secousse quand une pièce frappe la tour
    const sk = t.slamAt ? Math.max(0, 1 - (st.now - t.slamAt) / 260) : 0;
    if (sk > 0) ctx.translate((Math.random() - 0.5) * unit * 0.18 * sk, (Math.random() - 0.5) * unit * 0.12 * sk);
    // ciel : de plus en plus sombre en montant
    const hh = U.clamp(cam / 25, 0, 1), g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h);
    g.addColorStop(0, `hsl(${212 - hh * 25},60%,${55 - hh * 38}%)`); g.addColorStop(1, `hsl(${200 - hh * 40},65%,${78 - hh * 45}%)`);
    ctx.fillStyle = g; ctx.fillRect(c.x, c.y, c.w, c.h);
    const ox = c.x + c.w / 2, oy = c.y + c.h - unit * 1.3 + cam * unit;
    const X = x => ox + x * unit, Y = y => oy - y * unit;
    // nuages qui filent avec le vent
    const wv = st.wind ? st.wind.v : 0, sk2 = skies[c.p] || (skies[c.p] = { x: 0, w: [] }), un = performance.now(); sk2.x += (0.25 + wv * 7) * (c.big ? 1.6 : 0.8);
    ctx.fillStyle = '#ffffff'; for (let k = 0; k < 7; k++) { const cy = Y(3 + k * 5.5), W2 = c.w + unit * 5; if (cy < c.y - unit * 2 || cy > c.y + c.h + unit) continue; const cx = c.x - unit * 2.5 + ((k * 0.37 * W2 + sk2.x * (0.6 + k % 3 * 0.25)) % W2 + W2) % W2; ctx.globalAlpha = 0.34 - hh * 0.2; [[0, 0, 0.75], [0.8, 0.12, 0.52], [-0.8, 0.14, 0.5], [0.25, -0.35, 0.5]].forEach(([dx, dy, q]) => { ctx.beginPath(); ctx.arc(cx + dx * unit, cy + dy * unit, q * unit, 0, 7); ctx.fill(); }); } ctx.globalAlpha = 1;
    // repères de hauteur tous les 5 étages
    ctx.fillStyle = '#ffffff30'; ctx.font = '800 ' + Math.round(Math.max(11, unit * 0.32)) + 'px Nunito, sans-serif'; ctx.textAlign = 'left';
    for (let h = 5; h < cam + visH + 1; h += 5) { const y = Y(h); if (y < c.y - 10 || y > c.y + c.h) continue; ctx.fillRect(c.x, y, unit * 0.35, 2); ctx.fillText(h, c.x + 3, y - 3); }
    // ligne d'arrivée
    if (st.mode === 'course') {
      const gy = Y(st.goal), sq = Math.max(6, unit * 0.25);
      for (let k = 0, x = c.x; x < c.x + c.w; x += sq, k++) { ctx.fillStyle = k % 2 ? '#111' : '#fff'; ctx.fillRect(x, gy - sq, sq, sq); ctx.fillStyle = k % 2 ? '#fff' : '#111'; ctx.fillRect(x, gy, sq, sq); }
      if (t.goalAt) {
        const left = Math.max(0, HOLD_MS - (st.now - t.goalAt)) / HOLD_MS;
        ctx.fillStyle = '#52d681'; ctx.fillRect(c.x, gy + sq, c.w * (1 - left), sq * 0.8);
      }
    }
    // sol, pilier et socle (il balance avec le vent)
    const ba = -(t.ba || 0); ctx.save(); ctx.translate(X(0), Y(-0.5)); ctx.rotate(ba); ctx.translate(-X(0), -Y(-0.5));
    ctx.fillStyle = '#2b2d42'; ctx.fillRect(X(-0.9), Y(-1), 1.8 * unit, unit * 30);
    ctx.fillStyle = '#6c757d'; ctx.fillRect(X(-BASE_HW), Y(0), BASE_HW * 2 * unit, unit);
    ctx.fillStyle = '#adb5bd'; ctx.fillRect(X(-BASE_HW), Y(0), BASE_HW * 2 * unit, unit * 0.18); ctx.restore();
    // ombre de la pièce qui descend : où elle va tomber
    if (act) {
      const cells = SHAPES[act.k].map(([x, y]) => { const ca = Math.cos(act.a), sa = Math.sin(act.a); return [act.x + x * ca - y * sa, act.y + x * sa + y * ca]; });
      const xs = cells.map(q => q[0]), lo = Math.min(...xs) - 0.5, hi = Math.max(...xs) + 0.5;
      ctx.fillStyle = '#ffffff18'; ctx.fillRect(X(lo), Y(act.y), (hi - lo) * unit, Y(t.h - 3) - Y(act.y));
    }
    // les pièces
    pcs.forEach(r => {
      ctx.save(); ctx.translate(X(r.x), Y(r.y)); ctx.rotate(-r.a);
      SHAPES[r.k].forEach(([cx, cy]) => drawCell(ctx, (cx - 0.5) * unit, -(cy + 0.5) * unit, unit, COLORS[r.k], r.m));
      if (r.act) { ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, unit * 0.07); SHAPES[r.k].forEach(([cx, cy]) => ctx.strokeRect((cx - 0.5) * unit, -(cy + 0.5) * unit, unit, unit)); }
      ctx.restore();
    });
    // rafale : traits de vent et feuilles, puis fanion qui montre la direction
    if (st.wind && st.wind.dir) {
      const w = st.wind, soon = st.now < w.at, L = sk2.w, d = w.dir;
      if (!soon && Math.abs(wv) > 0.12 && L.length < (c.big ? 26 : 9)) L.push({ x: d > 0 ? c.x - unit : c.x + c.w + unit, y: c.y + Math.random() * c.h, v: (9 + Math.random() * 9) * Math.abs(wv), l: Math.random() < 0.35 ? 1 : 0, p: Math.random() * 6 });
      const fy = c.y + unit * 1.75, fx0 = c.x + c.w / 2, z = unit * (c.big ? 0.72 : 0.7), bl = soon ? 0.55 + 0.45 * Math.sin(un / 90) : 1;
      ctx.globalAlpha = bl; ctx.fillStyle = soon ? '#ffb703' : '#ff4d6d'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, unit * 0.09); ctx.beginPath(); ctx.moveTo(fx0 + d * z * 1.25, fy); ctx.lineTo(fx0 + d * z * 0.2, fy - z * 0.75); ctx.lineTo(fx0 + d * z * 0.2, fy - z * 0.32); ctx.lineTo(fx0 - d * z * 1.25, fy - z * 0.32); ctx.lineTo(fx0 - d * z * 1.25, fy + z * 0.32); ctx.lineTo(fx0 + d * z * 0.2, fy + z * 0.32); ctx.lineTo(fx0 + d * z * 0.2, fy + z * 0.75); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.globalAlpha = 1;
    }
    sk2.w = sk2.w.filter(q => { const d = wv >= 0 ? 1 : -1; q.x += d * Math.max(2, q.v) * unit / 28; q.p += 0.12; const y = q.y + Math.sin(q.p) * unit * 0.25; if (q.l) { ctx.fillStyle = '#8bd450'; ctx.save(); ctx.translate(q.x, y); ctx.rotate(q.p * 2); ctx.beginPath(); ctx.ellipse(0, 0, unit * 0.22, unit * 0.1, 0, 0, 7); ctx.fill(); ctx.restore(); } else { ctx.strokeStyle = '#ffffff90'; ctx.lineWidth = Math.max(1.5, unit * 0.06); ctx.beginPath(); ctx.moveTo(q.x, y); ctx.quadraticCurveTo(q.x - d * unit * 1.1, y - unit * 0.12, q.x - d * unit * 2.2, y); ctx.stroke(); } return q.x > c.x - unit * 3 && q.x < c.x + c.w + unit * 3; });
    // en-tête : joueur, hauteur ou cœurs, prochaine pièce
    const hb = Math.max(26, Math.min(44, unit * 0.8));
    ctx.fillStyle = '#0008'; ctx.fillRect(c.x, c.y, c.w, hb);
    ctx.fillStyle = pl.color; ctx.fillRect(c.x, c.y + hb - 3, c.w, 3);
    ctx.font = '900 ' + Math.round(hb * 0.55) + 'px Nunito, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    const info = st.mode === 'survie' ? (t.out ? '💀' : '❤️'.repeat(Math.max(0, t.hearts))) : '🏢 ' + Math.min(st.goal, Math.floor(t.h)) + '/' + st.goal;
    ctx.fillText(pl.avatar + ' ' + info, c.x + 6, c.y + hb * 0.7);
    if (t.next && !t.out) {
      const s2 = hb * 0.2, nx = c.x + c.w - s2 * 3, ny = c.y + hb / 2;
      SHAPES[t.next].forEach(([cx, cy]) => { ctx.fillStyle = COLORS[t.next]; ctx.fillRect(nx + (cx - 0.5) * s2, ny - (cy + 0.5) * s2, s2 - 1, s2 - 1); });
      if (MNAME[t.nm]) { ctx.font = Math.round(hb * 0.5) + 'px sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText(MNAME[t.nm], nx - s2 * 2.4, c.y + hb * 0.68); }
    }
    if (t.out) {
      ctx.fillStyle = '#0009'; ctx.fillRect(c.x, c.y, c.w, c.h);
      ctx.font = '900 ' + Math.round(Math.min(c.w, c.h) * 0.25) + 'px Nunito'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('💀', c.x + c.w / 2, c.y + c.h / 2);
    }
    ctx.restore();
  }
  function drawCell(ctx, x, y, u, col, m) {
    if (m === 'p') col = '#8d99a6'; else if (m === 'g') col = '#9fe3fb'; else if (m === 'c') col = '#e4572e';
    ctx.fillStyle = col; ctx.fillRect(x, y, u, u);
    if (m === 'p') { ctx.fillStyle = '#5c677399'; [[0.3, 0.36, 0.13], [0.68, 0.6, 0.16], [0.4, 0.76, 0.08], [0.74, 0.26, 0.07]].forEach(([a, b, q]) => { ctx.beginPath(); ctx.arc(x + a * u, y + b * u, q * u, 0, 7); ctx.fill(); }); }
    else if (m === 'g') { ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = u * 0.07; ctx.beginPath(); ctx.moveTo(x + u * 0.25, y + u * 0.62); ctx.lineTo(x + u * 0.62, y + u * 0.25); ctx.moveTo(x + u * 0.48, y + u * 0.74); ctx.lineTo(x + u * 0.74, y + u * 0.48); ctx.stroke(); }
    else if (m === 'c') { ctx.strokeStyle = '#2b1510aa'; ctx.lineWidth = u * 0.07; ctx.beginPath(); ctx.arc(x + u / 2, y + u / 2, u * 0.27, 0, 7); ctx.moveTo(x + u * 0.23, y + u / 2); ctx.lineTo(x + u * 0.77, y + u / 2); ctx.stroke(); }
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(x, y, u, u * 0.16); ctx.fillRect(x, y, u * 0.16, u);
    ctx.fillStyle = '#00000038'; ctx.fillRect(x, y + u * 0.84, u, u * 0.16); ctx.fillRect(x + u * 0.84, y, u * 0.16, u);
    ctx.strokeStyle = '#0007'; ctx.lineWidth = Math.max(1, u * 0.04); ctx.strokeRect(x, y, u, u);
  }
})();
