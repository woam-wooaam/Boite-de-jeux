/* Tout-terrain — un 4x4, un réservoir, le plus loin possible. 1 à 4 joueurs, chacun sur le même terrain (même graine).
   Vraie physique (planck.js) chez l'hôte : châssis, deux essieux sur ressorts, quatre roues motrices, rondins et caisses qui roulent.
   Le reste de l'état ne contient que des nombres : position, réservoir, distance. Affichage : quatre-ui.js. */
'use strict';
(function () {
  const PL = () => (typeof window !== 'undefined' && window.planck) || (typeof globalThis !== 'undefined' && globalThis.planck) || null;
  const DT = 1 / 60, STEPS = 3, DX = 0.75, LEN = 1900, X0 = 6, R = 0.44, AX = 0.8, AY = -0.42, TOP = 27;   // R : roue, AX/AY : essieux, TOP : vitesse de roue (rad/s)
  const BIOMES = { foret: { mu: 1, g: 10, h: 1 }, desert: { mu: 0.9, g: 10, h: 1.15 }, neige: { mu: 0.62, g: 10, h: 0.85 }, lune: { mu: 0.95, g: 5, h: 1.25 } };
  const R2 = v => Math.round(v * 100) / 100, R3 = v => Math.round(v * 1000) / 1000;
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  /* ---------- terrain : le même partout pour une graine donnée ---------- */
  const CACHE = new Map();
  function track(s) {
    const key = s.seed + '|' + s.bio + '|' + s.lone; if (CACHE.has(key)) return CACHE.get(key);
    const rnd = rng(s.seed), B = BIOMES[s.bio] || BIOMES.foret, ph = [0, 1, 2, 3].map(() => rnd() * 6.28), n = Math.ceil(LEN / DX), H = [], ob = [], cans = [];
    const hard = x => U.clamp((x - 20) / 420, 0, 1);
    for (let i = 0; i <= n; i++) {
      const x = i * DX, a = hard(x), soft = U.clamp((x - 11) / 16, 0, 1), k = B.h * soft;
      H.push(k * ((2.2 + 1.9 * a) * Math.sin(x * 0.068 + ph[0]) + (0.75 + 0.75 * a) * Math.sin(x * 0.171 + ph[1]) + (0.1 + 0.12 * a) * Math.sin(x * 0.47 + ph[2]) + 1.6 * a * Math.sin(x * 0.021 + ph[3])));
    }
    const at = x => { const f = U.clamp(x / DX, 0, n - 1.001), i = Math.floor(f); return H[i] + (H[i + 1] - H[i]) * (f - i); };
    // obstacles : de plus en plus serrés et gros
    let x = 27, last = '';
    while (x < LEN - 60) {
      const a = hard(x), kinds = ['r', 'l', 'c', 'm', 'b', 'b', 'j'].concat(x > 45 ? ['g', 'g', 'e'] : [], a > 0.25 ? ['g', 'g', 'b', 'r'] : []);
      let k = kinds[Math.floor(rnd() * kinds.length)]; if (k === last) k = kinds[Math.floor(rnd() * kinds.length)]; if (!ob.some(o => o.k === 'g') && x > 60) k = 'g'; last = k;
      const o = { k, x: R2(x) };
      if (k === 'r') { o.p = []; const m = 2 + Math.floor(rnd() * (2 + a * 2)); let q = 0; for (let j = 0; j < m; j++) { const r = 0.3 + rnd() * (0.16 + 0.24 * a); o.p.push([R2(q), R2(r)]); q += r * 2 + 0.25 + rnd() * 1.1; } o.w = q; }
      else if (k === 'l') { o.n = 3 + Math.floor(rnd() * (1 + a * 3)); o.w = 3; }
      else if (k === 'c') { o.n = 2 + Math.floor(rnd() * (2 + a * 2)); o.w = 3; }
      else if (k === 'm') o.w = R2(5 + rnd() * (2 + a * 4));
      else if (k === 'e') { o.w = R2(7 + rnd() * 3); dig(o.x, o.w, 0.9 + a * 0.35); }
      else if (k === 'b') { const n = 3 + Math.floor(rnd() * (2 + a * 3)), p = 3.4 + rnd() * 1.4; o.w = R2(n * p); bumps(o.x, n, p, 0.5 + a * 0.4 + rnd() * 0.25); }
      else if (k === 'j') { o.w = 6; kick(o.x, 1.1 + a * 0.7 + rnd() * 0.4); }
      else if (k === 'g') { o.w = R2(2.6 + a * 1.5 + rnd() * 1.1); ramp(o.x, o.w); }
      ob.push(o); x += o.w + 10 + rnd() * 9 - a * 3;
      // ravin double : un îlot, puis un second vide
      if (k === 'g' && a > 0.15 && rnd() < 0.4) { const q = { k: 'g', x: R2(o.x + o.w + 13), w: R2(2.2 + a * 1.1 + rnd() * 0.7) }; ramp(q.x, q.w); ob.push(q); x = q.x + q.w + 11 + rnd() * 7; }
    }
    function dig(x0, w, d) { const y0 = at(x0), y1 = at(x0 + w); for (let i = Math.ceil(x0 / DX); i * DX <= x0 + w; i++) { const f = (i * DX - x0) / w; H[i] = Math.min(H[i], y0 + (y1 - y0) * f - Math.sin(f * Math.PI) * d); } }
    // série de bosses ; tremplin : montée douce, puis la terre se dérobe
    function bumps(x0, n, p, h) { for (let i = Math.ceil(x0 / DX); i * DX <= x0 + n * p; i++) H[i] += h * (1 - Math.cos((i * DX - x0) / p * 6.2832)) / 2; }
    function kick(x0, h) { const i0 = Math.round(x0 / DX); for (let j = 0; j <= 8; j++) { const f = j / 8; H[i0 + j] += h * f * f; } H[i0 + 9] += h * 0.45; }
    // ravin : tremplin avant, bord un peu plus bas après
    function ramp(x0, w) { const i0 = Math.round(x0 / DX), i1 = Math.round((x0 + w) / DX), base = H[i0]; for (let j = 0; j <= 6; j++) { const f = 1 - j / 6; H[i0 - j] = H[i0 - j] * (1 - f) + (base + 0.62 * f * f) * f; } for (let j = 0; j <= 9; j++) { const f = 1 - j / 9; H[i1 + j] = H[i1 + j] * (1 - f) + (base - 0.35) * f; } }
    // ravins : les points entre les deux bords tombent
    ob.filter(o => o.k === 'g').forEach(o => { const a0 = Math.round(o.x / DX), b0 = Math.round((o.x + o.w) / DX); o.a = a0; o.b = b0; o.y = Math.min(H[a0], H[b0]); });
    // jerricans : de plus en plus espacés
    let c = 46, gap = 46; while (c < LEN - 60) { let q = c; const g = ob.find(o => 'ge'.includes(o.k) && q > o.x - 3 && q < o.x + o.w + 3); if (g) q = g.x + g.w + 5; cans.push(R2(q)); c = q + gap; gap *= 1.085; }
    const T = { H, at, ob, cans, B, n, slope: x => Math.atan2(at(x + 0.7) - at(x - 0.7), 1.4), gapAt: x => ob.find(o => o.k === 'g' && x > o.a * DX && x < o.b * DX) };
    if (CACHE.size > 3) CACHE.clear(); CACHE.set(key, T); return T;
  }

  /* ---------- mondes physiques (hors de l'état : ils se reconstruisent au besoin) ---------- */
  const WORLDS = new WeakMap();
  function newWorld(s) {
    const P = PL(), T = track(s), V = P.Vec2, w = new P.World({ gravity: V(0, -T.B.g) }), ground = w.createBody();
    const pts = [V(-3, 9), V(-3, 0)]; for (let i = 0; i <= T.n; i++) { const g = T.ob.find(o => o.k === 'g' && i > o.a && i < o.b); if (g) { if (i === g.a + 1) { pts.push(V(g.a * DX + 0.15, g.y - 5), V(g.b * DX - 0.15, g.y - 5)); } continue; } pts.push(V(i * DX, T.H[i])); }
    ground.createFixture(P.Chain(pts, false), { friction: 0.95 * T.B.mu });
    T.ob.forEach(o => { if (o.k === 'r') o.p.forEach(([q, r]) => ground.createFixture(P.Circle(V(o.x + q, T.at(o.x + q) - r * 0.38), r), { friction: 1.1 * T.B.mu })); });
    return { w, T, things: new Map(), cars: null };
  }
  function buildCar(W, x, y, a) {
    const P = PL(), V = P.Vec2, rot = (px, py) => V(x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a));
    const f = { filterGroupIndex: -1 }, ch = W.w.createDynamicBody({ position: V(x, y), angle: a, angularDamping: 0.6 });
    ch.createFixture(P.Box(1.12, 0.24, V(0, 0), 0), Object.assign({ density: 1.5, friction: 0.35 }, f)); ch.createFixture(P.Box(0.5, 0.3, V(-0.25, 0.5), 0), Object.assign({ density: 0.35, friction: 0.35 }, f)); ch.createFixture(P.Box(0.85, 0.08, V(0, -0.3), 0), Object.assign({ density: 2.6, friction: 0.2 }, f));
    const wheels = [-AX, AX].map(q => { const b = W.w.createDynamicBody({ position: rot(q, AY), angularDamping: 0.3 }); b.createFixture(P.Circle(R), Object.assign({ density: 1.1, friction: 1.7 }, f)); return b; });
    const joints = wheels.map((b, i) => W.w.createJoint(P.WheelJoint({ motorSpeed: 0, maxMotorTorque: 0, enableMotor: true, frequencyHz: 3.6, dampingRatio: 0.75 }, ch, b, b.getPosition(), V(-Math.sin(a), Math.cos(a)))));
    W.car = { ch, wheels, joints };
  }
  function moveCar(W, x, y, a) { if (W.car) { W.car.wheels.forEach(b => W.w.destroyBody(b)); W.w.destroyBody(W.car.ch); } buildCar(W, x, y, a); }
  // rondins et caisses : créés à l'approche, retirés derrière
  function things(W, x) {
    const P = PL(), V = P.Vec2;
    W.T.ob.forEach((o, i) => {
      if (o.k !== 'l' && o.k !== 'c') return; const near = o.x > x - 26 && o.x < x + 42;
      if (near && !W.things.has(i)) {
        const l = [], y = q => W.T.at(o.x + q);
        for (let j = 0; j < o.n; j++) {
          if (o.k === 'l') { const row = j < Math.ceil(o.n * 0.6) ? 0 : 1, q = (row ? j - Math.ceil(o.n * 0.6) + 0.5 : j) * 0.58, b = W.w.createDynamicBody({ position: V(o.x + q, y(q) + 0.3 + row * 0.5), angularDamping: 1.1, linearDamping: 0.15 }); b.createFixture(P.Circle(0.28), { density: 0.55, friction: 0.8 }); l.push(b); }
          else { const row = Math.floor(j / 2), q = (j % 2) * 0.72 + row * 0.2, b = W.w.createDynamicBody({ position: V(o.x + q, y(q) + 0.36 + row * 0.66) }); b.createFixture(P.Box(0.32, 0.32), { density: 0.28, friction: 0.55 }); l.push(b); }
        }
        W.things.set(i, l);
      } else if (!near && W.things.has(i)) { W.things.get(i).forEach(b => W.w.destroyBody(b)); W.things.delete(i); }
    });
  }
  const touches = b => { for (let c = b.getContactList(); c; c = c.next) if (c.contact.isTouching()) return true; return false; };
  function worldOf(s, p) {
    let L = WORLDS.get(s); if (!L) WORLDS.set(s, L = []);
    if (!L[p]) { const c = s.c[p]; L[p] = newWorld(s); buildCar(L[p], c.x, c.y, c.a); things(L[p], c.x); }
    return L[p];
  }

  // réservoir : ce que coûte une seconde
  const GAS = 2.75, REV = 1.8, IDLE = 0.45, CAN = 30, WINCH = 9;
  function drive(s, p, now) {
    const c = s.c[p], W = worldOf(s, p), T = W.T, { ch, wheels, joints } = W.car, V = PL().Vec2;
    const full = c.f > 0, gas = full && c.g, brk = full && c.b, v = ch.getLinearVelocity(), pos = ch.getPosition(), ang = ch.getAngle(), use = lvMix(s, p, 0.82, 1, 1.15) * s.use;
    const on = wheels.map(touches), air = !on[0] && !on[1], zone = T.ob.find(o => 'me'.includes(o.k) && pos.x > o.x - 0.4 && pos.x < o.x + o.w + 0.4), low = pos.y < T.at(pos.x) + 1.5;
    const fwd = v.x * Math.cos(ang) + v.y * Math.sin(ang);
    // sur la Lune, moins de poids : moins de couple, sinon il se cabre
    joints.forEach((j, i) => {
      if (gas) { j.enableMotor(true); j.setMotorSpeed(-TOP); j.setMaxMotorTorque((i ? 7.2 : 9.2) * T.B.g / 10 * (T.B.g < 10 ? 1.1 : 1)); }
      else if (brk) { j.enableMotor(true); j.setMotorSpeed(fwd > 1.2 ? 0 : TOP * 0.42); j.setMaxMotorTorque(fwd > 1.2 ? 9 : 7); }
      else { j.enableMotor(true); j.setMotorSpeed(0); j.setMaxMotorTorque(full ? 0.35 : 0.8); }
    });
    if (air) { const q = T.B.g < 10 ? 3.2 : 5.2; if (gas) ch.applyTorque(q, true); if (brk) ch.applyTorque(-q, true); }
    // boue et eau : ça freine et ça patine
    c.z = zone && low ? zone.k : ''; if (c.z) { const m = ch.getMass() + 2 * wheels[0].getMass(), k = c.z === 'm' ? 0.95 : 0.7; ch.applyForceToCenter(V(-v.x * m * k, 0), true); }
    if (full) c.f = Math.max(0, c.f - DT * use * (IDLE + (gas ? GAS : brk && fwd < 1.2 ? REV : 0)));
    c.air = air;
  }
  function relocate(s, p, x, now, price, why) {
    const c = s.c[p], W = worldOf(s, p), T = W.T; let g = T.gapAt(x); if (g) x = g.b * DX + 1.6; const a = T.slope(x);
    moveCar(W, x, Math.max(T.at(x), T.at(x - 1), T.at(x + 1)) + 1.15, a); c.f = Math.max(0, c.f - price); c.wi = now; c.why = why; c.wn++; c.px = x; c.pt = now; c.ft = 0; fx(s, 'down');
  }
  function step(s, p, now) {
    const c = s.c[p], W = worldOf(s, p), T = W.T;
    things(W, c.x);
    for (let k = 0; k < STEPS; k++) { drive(s, p, now); W.w.step(DT, 8, 3); }
    const { ch, wheels } = W.car, q = ch.getPosition(), v = ch.getLinearVelocity(), a = Math.atan2(Math.sin(ch.getAngle()), Math.cos(ch.getAngle())), sp = Math.hypot(v.x, v.y);
    c.x = R3(q.x); c.y = R3(q.y); c.a = R3(a); c.v = R2(sp);
    c.w = wheels.map(b => { const d = b.getPosition(), dx = d.x - q.x, dy = d.y - q.y; return [R3(dy * Math.cos(ch.getAngle()) - dx * Math.sin(ch.getAngle())), R2(b.getAngle())]; });
    c.d = Math.max(c.d, Math.floor(q.x - X0));
    // jerrican
    while (c.k < T.cans.length && T.cans[c.k] < q.x + 1.3) { if (Math.abs(T.cans[c.k] - q.x) < 1.6 && q.y < T.at(q.x) + 3.4 && !c.end) { c.f = Math.min(100, c.f + CAN); c.gt = now; fx(s, 'good'); } c.k++; }
    // objets proches, pour l'affichage
    c.o = []; W.things.forEach((l, i) => { if (Math.abs(T.ob[i].x - q.x) < 24) l.forEach((b, j) => { const d = b.getPosition(); if (d.y > T.at(d.x) - 3) c.o.push([i * 10 + j, R2(d.x), R2(d.y), R2(b.getAngle())]); }); });
    if (c.end) return;
    // au fond du ravin, sur le toit ou coincé : le treuil, qui coûte de l'essence
    const g = T.gapAt(q.x);
    if (g && q.y < g.y - 1.3) { relocate(s, p, g.b * DX + 1.6, now, WINCH, 'ravin'); return; }
    if (Math.abs(a) > 1.75 && sp < 1.6) { c.ft = c.ft || now; if (now - c.ft > 1300) { relocate(s, p, q.x, now, WINCH, 'toit'); return; } } else c.ft = 0;
    if (Math.abs(q.x - c.px) > 1.1 || !(c.g || c.b)) { c.px = q.x; c.pt = now; } else if (now - c.pt > 3200 && c.f > 0) { relocate(s, p, q.x + 4.5, now, WINCH, 'coince'); return; }
    // panne sèche : on compte l'élan jusqu'à l'arrêt
    if (c.f <= 0) { c.et = c.et || now; if ((sp < 0.35 && now - c.et > 700) || now - c.et > 9000) { c.end = now; c.g = c.b = false; fx(s, 'lose'); } }
  }

  /* robot : vise une vitesse, lève le pied en descente, se remet à plat en l'air */
  function pilot(s, p, now) {
    const c = s.c[p], T = track(s), L = +lvRob(s, p), sl = T.slope(c.x + 1), rel = c.a - sl, gapNear = T.ob.find(o => o.k === 'g' && o.x > c.x - 0.5 && o.x < c.x + 13);
    if (L < 3 && now > (c.nx || 0)) { c.nx = now + 900 + U.rnd(1600); c.lazy = Math.random() < (L === 1 ? 0.3 : 0.08); }
    if (c.sk == null) c.sk = R2((Math.random() - 0.5) * 1.1);   // chaque robot a son style
    let want = [0, 5.4, 7.2, 7.8][L] + c.sk; if (gapNear) want = L === 1 ? 7.2 : 9.6; else if (c.z) want += 3;
    if (c.air) { c.g = rel < -0.22; c.b = rel > 0.22; return; }
    c.g = !c.lazy && c.v < want && rel < 0.8 && !(L === 3 && sl < -0.16 && c.v > 5 && !gapNear); c.b = rel > 1.05 || (c.v > want + 3.2 && !gapNear);
    if (now - c.pt > 1500) { c.g = true; c.b = false; }
  }
  function finish(s) {
    const m = Math.max(...s.c.map(c => c.d)); s.over = true; s.overDelay = 1600; fx(s, 'win');
    if (s.players.length === 1) { const k = 'quatre_' + s.bio + s.tank, rec = Store.get(k, 0); s.winners = []; if (m > rec) Store.set(k, m); s.msg = '⛽ Panne sèche après <b>' + m + ' m</b><br>' + (m > rec ? '🏆 Nouveau record !' : 'Record : ' + rec + ' m'); return; }
    s.winners = s.c.map((_, i) => i).filter(i => s.c[i].d === m); s.draw = s.winners.length === s.players.length;
    s.msg = s.winners.map(i => U.esc(pname(s, i))).join(' et ') + ' : <b>' + m + ' m</b>';
  }

  registerGame({
    id: 'quatre', name: 'Tout-terrain', emoji: '🚙', color: '#e07a1f',
    tag: 'Un plein, et le plus loin possible', seats: { min: 1, max: 4 },
    options: [
      { key: 'bio', label: 'Terrain', choices: [['foret', '🌲 Forêt'], ['desert', '🌵 Désert'], ['neige', '❄️ Neige'], ['lune', '🌙 Lune'], ['hasard', '🎲 Hasard']], def: 'foret' },
      { key: 'tank', label: 'Réservoir', choices: [['petit', 'Petit'], ['normal', 'Normal'], ['grand', 'Grand']], def: 'normal' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Forts']], def: '2' },
    ],
    rules: '<p>Au volant de ton <b>4x4</b>, va le plus <b>loin</b> possible avant la panne sèche ! Tout le monde roule sur le <b>même terrain</b>.</p>' +
      '<p>Tiens appuyé sur <b>Gaz</b> pour avancer, sur <b>Frein</b> pour ralentir puis reculer. Accélérer vide le réservoir : <b>lève le pied dans les descentes</b>.</p>' +
      '<p>En l\'air, <b>Gaz</b> lève l\'avant et <b>Frein</b> le baisse : retombe sur tes roues !</p>' +
      '<p>⛽ Ramasse les <b>jerricans</b>, de plus en plus rares. Attention aux rochers, rondins, caisses, à la boue, aux gués et aux ravins : prends de l\'élan !</p>' +
      '<p>Retourné, coincé ou tombé dans un ravin ? Le <b>treuil 🪝</b> te sort de là, mais il coûte de l\'essence.</p>',
    init(players, o, now) {
      const ks = Object.keys(BIOMES), bio = BIOMES[o.bio] ? o.bio : o.bio === 'hasard' ? U.choice(ks) : 'foret', tank = o.tank || 'normal';
      const s = { players, bio, tank, use: ({ petit: 2.5, normal: 1.65, grand: 1.1 }[tank] || 1) * (bio === 'lune' ? 0.75 : 1), lvl: o.lvl || '2', seed: 1 + U.rnd(2e9), lone: 0, startAt: now + 3400, cd: 0, over: false, t: now, noPhys: !PL() };
      const T = track(s), y = T.at(X0) + 0.95;
      s.c = players.map(() => ({ x: X0, y, a: 0, v: 0, w: [[AY, 0], [AY, 0]], f: 100, d: 0, k: 0, g: false, b: false, air: false, z: '', o: [], px: X0, pt: 0, ft: 0, wi: 0, wn: 0, why: '', gt: 0, et: 0, end: 0 }));
      if (s.noPhys) { s.over = true; s.winners = []; s.msg = 'Ce téléphone ne sait pas calculer la physique du jeu.'; }
      return s;
    },
    active: s => s.c.map((c, i) => c.end ? -1 : i).filter(i => i >= 0), noTurnCue: () => true,
    score: (s, p) => s.c[p].d + ' m', rankOf: (s, p) => s.c[p].d,
    act(s, p, a) {
      const c = s.c[p]; if (s.over || !c || c.end || !a) return false;
      if (a.g != null) c.g = !!a.g; if (a.b != null) c.b = !!a.b; return a.g != null || a.b != null;
    },
    tick(s, now) {
      if (s.over || s.noPhys) return false; s.t = now;
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); const L = WORLDS.get(s) || [], q = s.c.findIndex((_, i) => !L[i]); if (q >= 0) worldOf(s, q); /* on prépare un monde à la fois */ if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd) { s.cd = 0; fx(s, 'go'); s.c.forEach(c => { c.pt = now; }); }
      // plus que des robots en route : on accélère la fin
      const fast = s.players.some(p => !p.bot) && s.players.every((p, i) => p.bot || s.c[i].end) ? 5 : 1;
      s.vt = (s.vt || now); for (let q = 0; q < fast; q++) { s.vt = Math.max(s.vt + 50, now - 200); s.c.forEach((c, p) => { if (c.end) return; if (s.players[p].bot) pilot(s, p, s.vt); step(s, p, s.vt); }); }
      if (s.c.every(c => c.end)) finish(s);
      return true;
    },
    waiting: () => [], bot: () => null,
    status(s, v) {
      if (s.over) return ''; if (s.t < s.startAt) return 'Prêts ? <b>' + Math.max(1, Math.ceil((s.startAt - s.t) / 1000)) + '</b>';
      const me = v.me.length === 1 ? s.c[v.me[0]] : null; if (me && me.end) return '⛽ Panne sèche à <b>' + me.d + ' m</b> · on attend les autres';
      const l = Math.max(...s.c.map(c => c.d)), i = s.c.findIndex(c => c.d === l); return s.players.length > 1 && l > 3 ? 'En tête : ' + s.players[i].avatar + ' <b>' + l + ' m</b>' : '⛽ Va le plus loin possible !';
    },
    render(root, s, v) { window.__QUATRE_RENDER(root, s, v); },
  });
  window.__QUATRE = { track, DX, X0, R, AX, AY, BIOMES, rng, WORLDS };
})();
