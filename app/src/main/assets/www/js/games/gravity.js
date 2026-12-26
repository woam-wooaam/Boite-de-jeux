/* Gravity Run — 1 à 4 joueurs : inverse la gravité pour courir au sol ou au plafond */
'use strict';
(function () {
  const H = 10, S = 0.8, G = 42, VMAX = 24, CH = 14, OFF = 3.2, DT = 1 / 120;
  const VIEW = 16;
  const YF = H - 1 - S / 2, YC = 1 + S / 2, YM = H / 2;   // hauteurs des tirs : au sol, au plafond, au milieu
  const BL = 1.5, BW = 0.15, SPAWN = 21, WARN = 1.3, GAP = 0.9;                    // longueur, demi-épaisseur, distance d'apparition devant le coureur
  const VB = (lvl, r) => 8 + lvl * 6 + r() * 3;             // vitesse du tir

  // ---------- parcours généré à partir d'une graine (identique chez tous) ----------
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const cache = {};
  function chunk(seed, k) {
    const key = seed + ':' + k;
    if (cache[key]) return cache[key];
    const r = rng(seed * 1000 + k * 7919), x0 = k * CH, P = [];
    const floor = (a, b) => P.push([x0 + a, H - 1, b - a, 1]);
    const ceil = (a, b) => P.push([x0 + a, 0, b - a, 1]);
    const lvl = Math.min(1, k / 30);                   // difficulté croissante
    const gap = () => 2 + r() * (1.5 + lvl * 2.5);
    let type = k < 2 ? 0 : 1 + Math.floor(r() * 9);
    if (type >= 7 && k < 4) type -= 6;                  // les tirs laser arrivent après quelques secondes
    const LZ = [];                                       // tirs laser du morceau
    switch (type) {
      case 0: floor(0, CH); ceil(0, CH); break;
      case 1: { const a = 3 + r() * 5, g = gap(); floor(0, a); floor(a + g, CH); ceil(0, CH); break; }       // trou au sol
      case 2: { const a = 3 + r() * 5, g = gap(); ceil(0, a); ceil(a + g, CH); floor(0, CH); break; }        // trou au plafond
      case 3: { const a = 4 + r() * 3; floor(0, a + 2); ceil(0, 2); ceil(a - 2.5, CH); if (r() < 0.5) floor(a + 7, CH); break; } // il faut passer au plafond
      case 4: { const a = 3 + r() * 6, h = 2.5 + r() * 2.5; floor(0, CH); ceil(0, CH); if (r() < 0.5) P.push([x0 + a, H - 1 - h, 1.2, h]); else P.push([x0 + a, 1, 1.2, h]); break; } // pilier
      case 5: { const a = 2 + r() * 2, g1 = gap(), b = a + g1 + 2.5 + r() * 1.5, g2 = gap(); floor(0, a); floor(a + g1, CH); ceil(0, b); ceil(b + g2, CH); break; } // trous en quinconce
      case 6: { const a = 2 + r() * 2; floor(0, CH); ceil(0, CH); P.push([x0 + a, H - 1 - 2.2, 1.2, 2.2]); P.push([x0 + a + 5 + r() * 2, 1, 1.2, 2.2 + lvl]); break; } // slalom
      // tirs de pistolet laser qui volent vers les coureurs : y = hauteur du tir, mx = où il croise le coureur, dly = secondes après le tir précédent
      case 7: { floor(0, CH); ceil(0, CH); LZ.push({ y: r() < 0.5 ? YF : YC, mx: 5 + r() * 3, dly: 0, vb: VB(lvl, r) }); break; }
      case 8: { floor(0, CH); ceil(0, CH); const y1 = r() < 0.5 ? YF : YC, y2 = y1 === YF ? YC : YF;   // un en bas, un en haut : il faut retourner deux fois
        LZ.push({ y: y1, mx: 4 + r() * 2, dly: 0, vb: VB(lvl, r) }); LZ.push({ y: y2, mx: 4, dly: 1.25 - lvl * 0.35 + r() * 0.3, vb: VB(lvl, r) }); break; }
      case 9: { floor(0, CH); ceil(0, CH); LZ.push({ y: YM, mx: 4 + r() * 3, dly: 0, vb: VB(lvl, r) + 2 });          // tir au milieu : ne pas sauter pile à ce moment
        if (r() < 0.3 + lvl * 0.5) LZ.push({ y: r() < 0.5 ? YF : YC, mx: 4, dly: 1.1 + r() * 0.4, vb: VB(lvl, r) }); break; }
    }
    P.L = LZ;
    cache[key] = P;
    return P;
  }
  // tirs en vol : [x de la pointe, hauteur, vitesse] ; tau = secondes dans le futur (simulation des robots)
  function laserHit(p, bolts, tau) {
    if (!bolts) return false;
    for (const b of bolts) {
      const bx = b[0] - b[2] * tau;
      if (p.x + S > bx + 0.05 && p.x < bx + BL && p.y + S > b[1] - BW && p.y < b[1] + BW) return true;
    }
    return false;
  }
  // le pistolet tire quand le tir croisera le coureur au bon endroit (calculé avec la vitesse du moment)
  function fireBolts(s) {
    const k0 = Math.floor(s.cam / CH), front = s.cam + OFF;
    const fired = s.fired || (s.fired = {});
    for (let k = k0; k <= k0 + 3; k++) {
      const L = chunk(s.seed, k).L || [];
      let acc = 0;
      L.forEach((b, i) => {
        acc += b.dly;
        const id = k + ':' + i; if (fired[id]) return;
        // où le coureur et le tir se croisent ; jamais moins de GAP s après le tir précédent (le temps de se retourner)
        const meet = Math.max(k * CH + L[0].mx + acc * s.speed, (s.lastMeet || 0) + GAP * s.speed);
        const dist = Math.max(SPAWN, (s.speed + b.vb) * WARN);      // toujours au moins WARN s pour réagir
        const travel = s.speed * dist / (s.speed + b.vb);           // chemin du coureur pendant le vol du tir
        if (front + travel >= meet) { fired[id] = 1; s.lastMeet = meet; s.bolts.push([front + dist, b.y, b.vb]); fx(s, 'pew'); }
      });
    }
    for (const id in fired) if (+id.split(':')[0] < k0 - 1) delete fired[id];
  }
  function platformsNear(seed, x) {
    const k = Math.floor(x / CH);
    return [].concat(chunk(seed, Math.max(0, k - 1)), chunk(seed, k), chunk(seed, k + 1));
  }

  // ---------- physique d'un coureur ----------
  function step(seed, p, cam, speed, bolts, tau) {
    const OFFP = OFF + (p.lane || 0);
    const P = platformsNear(seed, p.x);
    p.vy = U.clamp(p.vy + G * p.dir * DT, -VMAX, VMAX);
    let ny = p.y + p.vy * DT; p.g = false;
    for (const [rx, ry, rw, rh] of P) {
      if (p.x + S <= rx + 0.02 || p.x >= rx + rw - 0.02) continue;
      if (ny + S > ry && ny < ry + rh) {
        if (p.vy > 0) { ny = ry - S; if (p.dir > 0) p.g = true; }
        else { ny = ry + rh; if (p.dir < 0) p.g = true; }
        p.vy = 0;
      }
    }
    p.y = ny;
    const target = cam + OFFP, vx = p.x < target - 0.05 ? speed * 1.3 : speed;
    let nx = Math.min(p.x + vx * DT, Math.max(p.x, target + 0.2));
    for (const [rx, ry, rw, rh] of P) {
      if (p.y + S <= ry + 0.02 || p.y >= ry + rh - 0.02) continue;
      if (nx + S > rx && p.x + S <= rx + 0.05) nx = rx - S;
    }
    p.x = nx;
    if (p.g && p.q) { p.q = 0; p.dir = -p.dir; p.g = false; }
    if (laserHit(p, bolts, tau || 0)) { p.zap = 1; return false; }
    return !(p.x + S < cam - 0.2 || p.y > H + 2 || p.y < -2 - S);
  }
  // niveau facile : une chute pardonnée, on est remis en piste et protégé deux secondes
  function saved(s, r, i) {
    if (!lvMix(s, i, 1, 0, 0) || (r.sv && s.t > r.sv)) return false;
    if (!r.sv) { r.sv = s.t + 2; fx(s, 'down'); } r.zap = 0;
    const n = Object.assign({}, r, { x: s.cam + OFF + (r.lane || 0), y: H / 2 - S / 2, vy: 0, g: false, q: 0 }), up = simulateAlive(s.seed, Object.assign({}, n, { dir: -1 }), s.cam, s.speed, false, 70, []), dn = simulateAlive(s.seed, Object.assign({}, n, { dir: 1 }), s.cam, s.speed, false, 70, []);
    Object.assign(r, n, { dir: up > dn ? -1 : 1 }); return true;
  }
  // reflip : pas de simulation où le robot redemande un retournement (plan en deux coups)
  function simulateAlive(seed, p0, cam, speed, flip, steps, bolts, reflip) {
    const p = Object.assign({}, p0); p.q = 0; if (flip) { p.dir = -p.dir; p.g = false; }
    let c = cam;
    for (let k = 0; k < steps; k++) {
      if (k === reflip) { if (p.g) { p.dir = -p.dir; p.g = false; } else p.q = 1; }
      c += speed * DT; if (!step(seed, p, c, speed, bolts, (k + 1) * DT)) return k;
    }
    return steps + (p.x - (c + OFF + (p.lane || 0))) * 5;
  }

  /* ---------- petit astronaute (dessiné dans le repère du coureur : x = sens de la course, y = vers ses pieds) ---------- */
  function shadeC(hex, k) { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; }
  function drawRunner(ctx, cx, cy, w, pl, r, vs, vert, now, deadFor) {
    const col = pl.color, air = !r.g && r.alive, u = w * 1.3;
    // étincelles de la traînée (en coordonnées écran)
    if (r.alive && Math.random() < 0.6) vs.parts.push({ x: cx, y: cy, a: 1, s: 2 + Math.random() * 3, d: Math.random() * 6.28 });
    vs.parts.forEach(p => { p.a -= 0.05; if (vert) p.y += 3; else p.x -= 3; p.x += Math.cos(p.d) * 0.4; p.y += Math.sin(p.d) * 0.4; });
    vs.parts = vs.parts.filter(p => p.a > 0).slice(-24);
    vs.parts.forEach(p => { ctx.globalAlpha = p.a * 0.8; ctx.fillStyle = p.a > 0.6 ? '#fff' : col; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * p.a, 0, 7); ctx.fill(); });
    ctx.globalAlpha = r.alive ? 1 : Math.max(0, 1 - deadFor / 1.2);
    ctx.save();
    ctx.translate(cx, cy);
    if (vert) ctx.transform(0, -1, 1, 0, 0, 0);          // portrait : on court vers le haut
    if (!r.alive) ctx.rotate(deadFor * 9);              // il tourbillonne en tombant
    const f = vs.f, sy = Math.abs(f) < 0.15 ? 0.15 * Math.sign(f || 1) : f;
    ctx.scale(1 + (1 - Math.abs(f)) * 0.25, sy);          // pieds vers le sol ou vers le plafond
    const ph = vs.ph, run = !air && r.alive;
    // écharpe qui flotte derrière
    ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = u * 0.1; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-u * 0.05, -u * 0.08);
    for (let k = 1; k <= 4; k++) ctx.lineTo(-u * 0.05 - k * u * 0.13, -u * 0.08 + Math.sin(now * 14 - k * 1.2) * u * 0.05 * k * 0.6 - (air ? k * u * 0.03 : 0));
    ctx.stroke();
    // réacteur dorsal + flamme en vol
    ctx.fillStyle = shadeC(col, 0.55); rr(ctx, -u * 0.36, -u * 0.12, u * 0.16, u * 0.32, u * 0.05); ctx.fill();
    if (air) { const fl = u * (0.18 + Math.random() * 0.14); const gF = ctx.createLinearGradient(0, u * 0.2, 0, u * 0.2 + fl); gF.addColorStop(0, '#fff3b0'); gF.addColorStop(0.5, '#ff9f1c'); gF.addColorStop(1, 'rgba(255,77,109,0)'); ctx.fillStyle = gF; ctx.beginPath(); ctx.moveTo(-u * 0.35, u * 0.2); ctx.lineTo(-u * 0.28, u * 0.2 + fl); ctx.lineTo(-u * 0.21, u * 0.2); ctx.fill(); }
    // jambes
    ctx.strokeStyle = shadeC(col, 0.6); ctx.lineWidth = u * 0.11;
    const leg = (o, sgn) => { const a = run ? Math.sin(ph + o) * 0.9 : (air ? 0.5 * sgn : 0); ctx.beginPath(); ctx.moveTo(sgn * u * 0.07, u * 0.2); ctx.lineTo(sgn * u * 0.07 + Math.sin(a) * u * 0.2, u * 0.2 + Math.cos(a) * u * (air ? 0.15 : 0.24)); ctx.stroke(); };
    leg(Math.PI, -1); leg(0, 1);
    ctx.fillStyle = '#fff';
    // corps (combinaison)
    const gB = ctx.createLinearGradient(-u * 0.3, 0, u * 0.3, 0);
    gB.addColorStop(0, shadeC(col, 0.75)); gB.addColorStop(0.45, shadeC(col, 1.2)); gB.addColorStop(1, shadeC(col, 0.8));
    ctx.fillStyle = gB; rr(ctx, -u * 0.25, -u * 0.12, u * 0.5, u * 0.38, u * 0.16); ctx.fill();
    ctx.fillStyle = '#ffffffcc'; rr(ctx, -u * 0.06, -u * 0.02, u * 0.16, u * 0.1, u * 0.03); ctx.fill();   // badge
    ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.arc(u * 0.0, u * 0.03, u * 0.02, 0, 7); ctx.fill();
    // bras qui se balancent
    ctx.strokeStyle = shadeC(col, 0.9); ctx.lineWidth = u * 0.09;
    const arm = run ? Math.sin(ph) * 0.8 : (air ? -1.2 : 0.3);
    ctx.beginPath(); ctx.moveTo(u * 0.05, 0); ctx.lineTo(u * 0.05 + Math.sin(arm) * u * 0.2, Math.cos(arm) * u * 0.18); ctx.stroke();
    // casque-bulle avec l'avatar dedans
    const hx = u * 0.04, hy = -u * 0.34, hr = u * 0.3;
    ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.fillStyle = '#dff6ff'; ctx.fill();
    ctx.lineWidth = u * 0.05; ctx.strokeStyle = shadeC(col, 1.1); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(hx, hy, hr * 0.92, 0, 7); ctx.clip();
    ctx.font = Math.floor(hr * 1.45) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000';
    ctx.fillText(pl.avatar, hx + u * 0.02, hy + hr * 0.12);
    ctx.restore();
    ctx.beginPath(); ctx.arc(hx - hr * 0.35, hy - hr * 0.35, hr * 0.28, Math.PI * 1.05, Math.PI * 1.75); ctx.strokeStyle = '#ffffffd0'; ctx.lineWidth = u * 0.045; ctx.stroke();
    // antenne qui clignote
    ctx.strokeStyle = '#ccc'; ctx.lineWidth = u * 0.03; ctx.beginPath(); ctx.moveTo(hx + hr * 0.4, hy - hr * 0.8); ctx.lineTo(hx + hr * 0.6, hy - hr * 1.35); ctx.stroke();
    ctx.fillStyle = Math.floor(now * 3 + vs.ph * 0.1) % 2 ? col : '#fff'; ctx.beginPath(); ctx.arc(hx + hr * 0.6, hy - hr * 1.4, u * 0.055, 0, 7); ctx.fill();
    ctx.lineCap = 'butt';
    ctx.restore();
    if (!r.alive) { ctx.font = Math.floor(w * 0.6) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText('💫', cx, cy - w * 0.8); }
    ctx.globalAlpha = 1;
  }
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  // [place le long du parcours, hauteur, rayon, couleur claire, couleur sombre, anneau]
  const PLANETS = [[0.28, H * 0.66, 1.05, '#ffd9a0', '#a83f52', 1], [0.62, H * 0.34, 0.45, '#bdeeff', '#2f86b8', 0], [0.93, H * 0.6, 0.7, '#e3c8ff', '#5b2fa8', 0]];

  registerGame({
    id: 'gravity', name: 'Gravity Run', emoji: '🌌', color: '#7b2ff7',
    tag: 'Inverse la gravité !', seats: { min: 1, max: 4 },
    options: [
      { key: 'speed', label: 'Vitesse', choices: [['4', 'Cool'], ['5.5', 'Normale'], ['7', 'Turbo']], def: '5.5' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Pros']], def: '2' },
    ],
    rules: '<p>Ton coureur avance tout seul. <b>Tape</b> pour <b>inverser la gravité</b> : il passe du sol au plafond (et inversement) !</p><p>Évite les trous et les murs. Si tu tombes dans le vide ou si tu sors de l\'écran par la gauche, c\'est perdu.</p><p>On ne peut inverser que quand on touche le sol ou le plafond. Ça accélère vite !</p><p>⚡ Attention aux <b>tirs laser</b> qui arrivent en face (un ⚠ rouge prévient au bord de l\'écran) : change de côté pour esquiver ceux du sol ou du plafond, et ne saute pas au moment où passe un tir du milieu.</p><p>Seul : va le plus loin possible. À plusieurs : le dernier coureur en vie gagne.</p>',
    init(players, o, now) {
      const seed = 1 + U.rnd(1e6);
      const n = players.length;
      const runners = players.map((_, i) => { const lane = (i - (n - 1) / 2) * 0.75; return { x: OFF + lane, lane, y: H - 1 - S, vy: 0, dir: 1, g: true, alive: true, q: 0, dist: 0, deadAt: 0 }; });
      return { players, seed, cam: 0, speed: +o.speed || 5.5, base: +o.speed || 5.5, t: 0, startAt: now + 3200, cd: 4, lvl: o.lvl || '2', runners, bolts: [], fired: {}, solo: players.length === 1, best: 0, over: false };
    },
    score: (s, p) => Math.floor(s.runners[p].dist) + ' m',
    active: s => s.runners.map((r, i) => r.alive ? i : -1).filter(i => i >= 0),
    act(s, p, a, now) {
      const r = s.runners[p]; if (!r || !r.alive || s.over || now < s.startAt || !a || !a.flip) return false;
      if (r.g) { r.dir = -r.dir; r.g = false; r.q = 0; fx(s, 'flip'); } else r.q = 1;   // mémorisé jusqu'à l'atterrissage
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      // robots : décider quand ils sont posés
      s.players.forEach((pl, i) => {
        const r = s.runners[i];
        if (!pl.bot || !r.alive || !r.g) return;
        const lv = lvRob(s, i);
        if (r.think && now < r.think) return;
        r.think = now + ({ '1': 260, '2': 120, '3': 40 }[lv] || 120);
        const hz = { '1': 58, '2': 70, '3': 100 }[lv] || 70;          // jusqu'où le robot « voit »
        let keep = simulateAlive(s.seed, r, s.cam, s.speed, false, hz, s.bolts), flip = simulateAlive(s.seed, r, s.cam, s.speed, true, hz, s.bolts);
        // les deux choix simples finissent mal : on cherche un plan en deux coups (rester puis se retourner, ou l'inverse)
        const stepJ = { '1': 0, '2': 10, '3': 6 }[lv] || 10;
        if (stepJ && Math.max(keep, flip) < hz) {
          const plan = (fl, best) => { for (let j = 6; best < hz && j < hz - 8; j += stepJ) best = Math.max(best, simulateAlive(s.seed, r, s.cam, s.speed, fl, hz, s.bolts, j)); return best; };
          keep = plan(false, keep); flip = plan(true, flip);
        }
        let doFlip = flip > keep + 2;
        const err = ({ '1': 0.03, '2': 0.012, '3': 0.004 }[lv] || 0.012) * (s.speed / s.base);
        // les robots aussi se trompent (les débutants même quand c'est dangereux)
        const risky = Math.min(keep, flip) < hz;                           // l'un des deux choix est mortel (trou, mur, tir laser)
        if (keep !== flip && Math.random() < err * (risky ? ({ '1': 0.6, '2': 0.12, '3': 0 }[lv] || 0.12) : 1)) doFlip = !doFlip;
        if (doFlip) { r.dir = -r.dir; r.g = false; }
      });
      for (let k = 0; k < 6; k++) {
        s.t += DT; s.speed = s.base + Math.min(9, s.t * 0.13); s.cam += s.speed * DT;   // ça accélère vite !
        if (!s.bolts) s.bolts = [];
        fireBolts(s);
        s.bolts.forEach(b => { b[0] -= b[2] * DT; });
        s.bolts = s.bolts.filter(b => b[0] + BL > s.cam - 2);
        s.runners.forEach((r, i) => {
          if (!r.alive) return;
          if (!step(s.seed, r, s.cam, s.speed, s.bolts, 0) && !saved(s, r, i)) { r.alive = false; r.deadAt = s.t; s.players[i].out = true; fx(s, r.zap ? 'bad' : 'boom'); }
          else r.dist = Math.max(r.dist, r.x);
        });
      }
      const alive = s.runners.map((r, i) => r.alive ? i : -1).filter(i => i >= 0);
      if (s.solo && !alive.length) {
        s.over = true; s.winners = [0];
        const d = Math.floor(s.runners[0].dist), best = Math.max(d, Store.get('gravity_best', 0)); Store.set('gravity_best', best);
        s.msg = 'Distance : <b>' + d + ' m</b> · record : ' + best + ' m';
      } else if (!s.solo && alive.length <= 1) {
        s.over = true;
        if (alive.length) s.winners = alive;
        else { const m = Math.max(...s.runners.map(r => r.dist)); s.winners = s.runners.map((r, i) => r.dist === m ? i : -1).filter(i => i >= 0); }
        s.msg = s.runners.map((r, i) => s.players[i].avatar + ' ' + Math.floor(r.dist) + ' m').join(' · ');
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '🚀 Vitesse ×' + (s.speed / s.base).toFixed(1);
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._t = performance.now();
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const cv = U.h('canvas.py-cv.gr-cv', { width: 600, height: 960 });
        root._count = U.h('div.db-count.hidden');
        const mid = U.h('div.gr-mid', null, cv, root._count);
        if (humans.length === 1) U.tap(mid, () => v.send(humans[0], { flip: 1 }));
        root.append(partyLayout(humans.length > 1 ? humans : [], mid, p => partyBtn(s, p, '⇅ Inverser', () => v.send(p, { flip: 1 }))));
        if (humans.length === 1) root.append(U.h('div.gr-hint', null, '👆 Touche l\'écran pour inverser la gravité'));
        const stars = U.range(60).map(() => [Math.random() * 3, Math.random() * H, Math.random() * 2 + 0.5]);
        const ctx = cv.getContext('2d');
        const vis = {};
        const loop = () => {
          if (!cv.isConnected || root._key !== key) return;
          const st = root._s, live = st.cd === 0 && !st.over;
          const dt = live ? Math.min(0.1, (performance.now() - root._t) / 1000) : 0;
          const cam = st.cam + st.speed * dt;
          // portrait : on court vers le haut (sol = mur de droite, plafond = mur de gauche)
          const box = mid.getBoundingClientRect();
          const vert = box.height > box.width * 0.9;
          const L = vert ? U.clamp(H * box.height / Math.max(1, box.width), 12, 24) : VIEW;
          const sc = vert ? 60 : 60;
          const Wc = Math.round((vert ? H : L) * sc), Hc = Math.round((vert ? L : H) * sc);
          if (cv.width !== Wc || cv.height !== Hc) { cv.width = Wc; cv.height = Hc; }
          const rect = (x, y, w, h) => vert ? [y * sc, (L - (x + w - cam)) * sc, h * sc, w * sc] : [(x - cam) * sc, y * sc, w * sc, h * sc];
          // ciel, planètes qui défilent lentement, puis les étoiles
          const sky = ctx.createLinearGradient(0, 0, 0, cv.height); sky.addColorStop(0, '#0b1340'); sky.addColorStop(0.6, '#331b6e'); sky.addColorStop(1, '#7a2f7d');
          ctx.fillStyle = sky; ctx.fillRect(0, 0, cv.width, cv.height);
          PLANETS.forEach(([at, py, r, a, b, ring]) => {
            const span = L * 2.4, al = ((at * span - cam * 0.12 * (0.6 + r)) % span + span) % span - r * 2.5; if (al > L + r * 2.5) return;
            const [X, Y] = rect(al + cam, py, 0, 0), R = r * sc;
            const g = ctx.createRadialGradient(X - R * 0.35, Y - R * 0.4, R * 0.1, X, Y, R * 1.15); g.addColorStop(0, a); g.addColorStop(1, b);
            ctx.globalAlpha = 0.8; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, R, 0, 7); ctx.fill();
            if (ring) { ctx.strokeStyle = '#ffe0b0'; ctx.lineWidth = R * 0.13; ctx.beginPath(); ctx.ellipse(X, Y, R * 1.65, R * 0.34, -0.3, -0.35, Math.PI + 0.35); ctx.stroke(); }
            ctx.globalAlpha = 1;
          });
          stars.forEach(([sx, sy, z]) => {
            const along = ((sx * L - cam * 0.15 * z) % (L * 3) + L * 3) % (L * 3); if (along > L) return;
            const [X, Y] = rect(along + cam, sy, 0, 0);
            ctx.fillStyle = 'rgba(255,255,255,' + (0.2 * z) + ')'; ctx.fillRect(X, Y, z * 1.5, z * 1.5);
          });
          const P = [].concat(...U.range(Math.ceil(L / CH) + 2).map(d => chunk(st.seed, Math.floor(cam / CH) + d)));
          P.forEach(([x, y, w, h]) => {
            if (x > cam + L + 1 || x + w < cam - 1) return;
            const [X, Y, Wd, Hd] = rect(x, y, w, h);
            // tôle : dégradé dans l'épaisseur, joints et rivets, puis un néon côté piste
            const gm = vert ? ctx.createLinearGradient(X, 0, X + Wd, 0) : ctx.createLinearGradient(0, Y, 0, Y + Hd);
            gm.addColorStop(0, '#3b4566'); gm.addColorStop(0.5, '#8b98ba'); gm.addColorStop(1, '#3b4566');
            ctx.fillStyle = gm; ctx.fillRect(X, Y, Wd, Hd);
            for (let jx = Math.max(Math.ceil(x), Math.floor(cam)); jx < Math.min(x + w, cam + L + 1); jx++) {
              const [jX, jY, jW, jH] = rect(jx, y, 0, h); ctx.fillStyle = '#232b42'; ctx.fillRect(jX, jY, Math.max(jW, 2), Math.max(jH, 2));
              const [rX, rY] = rect(jx + 0.5, y + h / 2, 0, 0); ctx.beginPath(); ctx.arc(rX, rY, 3.5, 0, 7); ctx.fill();
            }
            const neon = y === 0 ? '#22e6ff' : '#ff4fd8', gl = rect(x, (y === 0 ? y + h : y) - 0.11, w, 0.22);
            ctx.globalAlpha = 0.3; ctx.fillStyle = neon; ctx.fillRect(gl[0], gl[1], gl[2], gl[3]); ctx.globalAlpha = 1;
            const edge = y === 0 ? y + h : y;           // bord éclairé côté piste
            const [eX, eY, eW, eH] = rect(x, edge - (y === 0 ? 0.08 : 0), w, 0.08);
            ctx.fillRect(eX, eY, Math.max(eW, 3), Math.max(eH, 3));
          });
          // tirs laser en vol
          const flick = 0.8 + 0.2 * Math.sin(performance.now() / 35);
          const seg = (x1, y1, x2, y2, col, wd) => { const [a, b] = rect(x1, y1, 0, 0), [c, d] = rect(x2, y2, 0, 0); ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); };
          ctx.lineCap = 'round';
          (st.bolts || []).forEach(([bx0, by, bv]) => {
            const bx = bx0 - bv * dt;
            if (bx > cam + L - 0.2) {
              // pas encore visible : ⚠ clignotant au bord de l'écran, à la hauteur du tir
              if (Math.floor(performance.now() / 120) % 2) return;
              const [X, Y] = rect(cam + L - 0.55, by, 0, 0), r0 = sc * 0.42;
              ctx.fillStyle = '#ff2d55'; ctx.beginPath();
              if (vert) { ctx.moveTo(X, Y - r0); ctx.lineTo(X + r0, Y + r0 * 0.7); ctx.lineTo(X - r0, Y + r0 * 0.7); }
              else { ctx.moveTo(X + r0, Y); ctx.lineTo(X - r0 * 0.7, Y - r0); ctx.lineTo(X - r0 * 0.7, Y + r0); }
              ctx.closePath(); ctx.fill();
              ctx.fillStyle = '#fff'; ctx.font = 'bold ' + Math.round(sc * 0.4) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', X, Y + (vert ? r0 * 0.15 : 0)); ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
              return;
            }
            seg(bx + BL, by, bx + BL + 2.2, by, 'rgba(255,45,85,' + (0.18 * flick) + ')', 10);   // traînée
            seg(bx, by, bx + BL, by, 'rgba(255,45,85,' + (0.35 * flick) + ')', 22);              // halo
            seg(bx, by, bx + BL, by, 'rgba(255,110,140,' + (0.85 * flick) + ')', 10);
            seg(bx + 0.1, by, bx + BL - 0.1, by, '#fff', 4);                                      // cœur blanc
            const [hx, hy] = rect(bx + 0.12, by, 0, 0);                                              // pointe qui brille
            ctx.fillStyle = 'rgba(255,200,215,' + (0.55 * flick) + ')'; ctx.beginPath(); ctx.arc(hx, hy, sc * 0.2, 0, 6.283); ctx.fill();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(hx, hy, sc * 0.09, 0, 6.283); ctx.fill();
          });
          ctx.lineCap = 'butt';
          const now = performance.now() / 1000;
          st.runners.forEach((r, i) => {
            const x = r.x + st.speed * dt, y = r.y + r.vy * dt, [X, Y, w] = rect(x, y, S, S);
            if (r.alive && st.cd === 0) {      // traînée de lumière derrière le coureur
              const [tx, ty] = rect(x - 2.6, y + S / 2, 0, 0), hx = X + w / 2, hy = Y + w / 2, tg = ctx.createLinearGradient(hx, hy, tx, ty);
              tg.addColorStop(0, st.players[i].color); tg.addColorStop(1, st.players[i].color + '00');
              ctx.strokeStyle = tg; ctx.globalAlpha = 0.6; ctx.lineWidth = w * 0.62; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
              ctx.globalAlpha = 0.45; ctx.strokeStyle = '#fff'; ctx.lineWidth = w * 0.12; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + (tx - hx) * 0.55, hy + (ty - hy) * 0.55); ctx.stroke(); ctx.globalAlpha = 1;
            }
          });
          st.runners.forEach((r, i) => {
            if (!r.alive && st.t - r.deadAt > 1.2) return;
            const x = r.x + (r.alive ? st.speed * dt : 0), y = r.y + (r.alive ? r.vy * dt : 0);
            const [X, Y, w] = rect(x, y, S, S);
            const vs = vis[i] || (vis[i] = { f: r.dir, ph: Math.random() * 6, parts: [] });
            vs.f += (r.dir - vs.f) * 0.22;                      // retournement en douceur
            if (live && r.alive) vs.ph += 0.38 * (st.speed / 5.5);
            drawRunner(ctx, X + w / 2, Y + w / 2, w, st.players[i], r, vs, vert, now, st.t - r.deadAt);
          });
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
    },
  });
  if (typeof window !== 'undefined') window.__GRAVITY = { chunk, step, simulateAlive };
})();
