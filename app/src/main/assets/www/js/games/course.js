/* Petits bolides (id « course ») — 1 à 4 joueurs : course de petites voitures, dérapages, turbos et objets.
   Le moteur tourne chez l'hôte (50 ms). Le circuit est un tube autour d'une ligne centrale : route, herbe, puis barrière.
   Repère : x vers la droite, y vers le bas de l'écran, angle a croissant = vers la droite du pilote. */
'use strict';
(function () {
  const HW = 2.3, WALL = 3.5, STEP = 0.5, VM = 10.2, ACC = 9.5, TURN = 2.65, RC = 0.62, SUB = 5;
  const MW = 66, MH = 56;   // taille du monde : tous les circuits y tiennent, centrés
  const TRACKS = [
    { id: 'jardin', name: 'Le Jardin', e: '🌷', grip: 1, off: .02, pts: [[-28, 14], [-28, -8], [-20, -21], [-8, -21], [-5, -11], [-15, -4], [-13, 6], [-2, 5], [5, -4], [6, -16], [14, -23], [26, -19], [28, -7], [18, -1], [16, 8], [26, 14], [22, 23], [8, 21], [0, 15], [-9, 20], [-20, 23]], box: [.14, .3, .56, .88], pad: [[.37, 0], [.76, 0]] },
    { id: 'plage', name: 'La Plage', e: '🏖️', grip: 1, off: .02, pts: [[-28, 18], [-29, -6], [-24, -20], [-8, -23], [12, -23], [26, -20], [28, -9], [18, -6], [4, -12], [-8, -12], [-17, -7], [-17, 3], [-8, 5], [2, -1], [12, 3], [24, 3], [29, 12], [24, 22], [8, 23], [2, 14], [-8, 14], [-14, 22], [-23, 24]], box: [.1, .28, .5, .72, .9], pad: [[.16, 0], [.36, -.8], [.6, .8]] },
    { id: 'neige', name: 'La Montagne', e: '⛄', grip: .42, off: .02, pts: [[28, 8], [27, -10], [18, -21], [4, -22], [-2, -13], [5, -5], [16, -4], [18, 5], [8, 8], [-4, 3], [-12, -6], [-12, -18], [-21, -23], [-29, -14], [-26, -2], [-17, 5], [-20, 14], [-14, 23], [0, 20], [10, 18], [20, 21]], box: [.15, .35, .56, .89], pad: [[.45, 0], [.63, 0], [.79, 0]] },
    { id: 'nuit', name: 'La Ville, la nuit', e: '🌃', grip: 1, off: .02, pts: [[-28, 18], [-28, 0], [-28, -18], [-23, -23], [-17, -18], [-17, -4], [-12, 1], [-7, -4], [-7, -18], [-2, -23], [12, -23], [26, -23], [29, -18], [26, -12], [10, -12], [5, -7], [10, -1], [24, -1], [29, 4], [29, 18], [24, 23], [18, 18], [13, 9], [0, 9], [-6, 14], [-12, 22], [-23, 23]], box: [.14, .27, .54, .73, .9], pad: [[.03, 0], [.33, 0], [.46, 0]] },
  ];
  const ITEMS = { turbo: '🚀', banane: '🍌', bulle: '🫧', ballon: '🎈', huile: '🛢️', aimant: '🧲', eclair: '⚡', etoile: '🌟', tarte: '🥧', fantome: '👻' };
  const INAME = { turbo: 'Turbo', banane: 'Banane', bulle: 'Bulle', ballon: 'Ballon', huile: 'Huile', aimant: 'Aimant', eclair: 'Éclair', etoile: 'Étoile', tarte: 'Tarte', fantome: 'Fantôme' };
  const PTS = [10, 6, 3, 1], BOT = { '1': .8, '2': .855, '3': 1 };
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), r3 = v => Math.round(v * 1000) / 1000;

  /* ligne centrale : courbe fermée passant par les points, rééchantillonnée à pas constant */
  const cache = {};
  function track(i) {
    if (cache[i]) return cache[i];
    const D = TRACKS[i], P = D.pts, n = P.length, raw = [];
    for (let k = 0; k < n; k++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map(o => P[(k + o + n) % n]);
      for (let q = 0; q < 40; q++) { const t = q / 40, f = m => .5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t * t * t); raw.push([f(0), f(1)]); }
    }
    const n0 = raw.length, turnAt = k => { const a = raw[(k + n0 - 9) % n0], b = raw[k], c = raw[(k + 9) % n0]; return Math.hypot(c[0] - a[0], c[1] - a[1]) / 2 / (Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))) + 1e-6); };
    for (let it = 0; it < 500; it++) {   // virages adoucis, seulement là où ils sont trop serrés
      const w = new Float32Array(n0); let bad = it < 40;
      for (let k = 0; k < n0; k++) if (turnAt(k) < 3.9) { bad = true; for (let q = -26; q <= 26; q++) { const z = (k + q + n0) % n0; w[z] = Math.max(w[z], 1 - Math.abs(q) / 27); } }
      if (!bad) break; const o = raw.map(p => p.slice());
      for (let k = 0; k < n0; k++) { const h = Math.max(it < 40 ? .5 : 0, w[k]) * .2, a = o[(k + n0 - 6) % n0], b = o[(k + 6) % n0]; raw[k] = [o[k][0] * (1 - 2 * h) + (a[0] + b[0]) * h, o[k][1] * (1 - 2 * h) + (a[1] + b[1]) * h]; }
    }
    raw.push(...raw.splice(0, Math.round((D.off || 0) * raw.length)));   // départ dans une ligne droite
    const L = [0]; for (let k = 1; k <= raw.length; k++) { const a = raw[k - 1], b = raw[k % raw.length]; L.push(L[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const N = Math.round(L[raw.length] / STEP), X = [], Y = [], A = [];
    for (let k = 0, j = 0; k < N; k++) { const l = k / N * L[raw.length]; while (L[j + 1] < l) j++; const t = (l - L[j]) / (L[j + 1] - L[j]), a = raw[j], b = raw[(j + 1) % raw.length]; X.push(a[0] + (b[0] - a[0]) * t); Y.push(a[1] + (b[1] - a[1]) * t); }
    for (let k = 0; k < N; k++) A.push(Math.atan2(Y[(k + 1) % N] - Y[(k + N - 1) % N], X[(k + 1) % N] - X[(k + N - 1) % N]));
    const T = { i, D, N, X, Y, A }, put = (f, d) => { const k = Math.round(f * N) % N; return { k, d, x: at(T, k, d)[0], y: at(T, k, d)[1], a: A[k] }; };
    T.pads = D.pad.map(p => put(p[0], p[1])); T.boxes = []; D.box.forEach(f => [-1.35, 0, 1.35].forEach(d => T.boxes.push(put(f, d))));
    return (cache[i] = T);
  }
  // point du circuit : échantillon k, décalé de d vers la droite
  function at(T, k, d) { k = ((k % T.N) + T.N) % T.N; return [T.X[k] - Math.sin(T.A[k]) * d, T.Y[k] + Math.cos(T.A[k]) * d]; }
  // position d'une voiture sur le circuit, cherchée près de la dernière connue (pas de raccourci possible)
  function locate(T, c) {
    let b = 0, bd = 1e9;
    for (let o = -4; o <= 6; o++) { const k = (c.k + o + T.N) % T.N, d = (c.x - T.X[k]) ** 2 + (c.y - T.Y[k]) ** 2; if (d < bd) { bd = d; b = o; } }
    c.k = (c.k + b + T.N) % T.N; c.pr += b;
    c.d = -(c.x - T.X[c.k]) * Math.sin(T.A[c.k]) + (c.y - T.Y[c.k]) * Math.cos(T.A[c.k]);
  }

  function newRace(s, now) {
    s.tk = s.list[s.ti]; const T = track(s.tk), n = s.players.length;
    s.phase = 'grid'; s.go = now + 3600; s.cd = 4; s.first = 0; s.res = null; s.tr = []; s.sh = []; s.bx = T.boxes.map(() => 0); s.nid = s.nid || 1; s.last = now; s.t = now;
    // sur la grille : le dernier du classement part devant, sinon au hasard
    const order = s.ti ? s.players.map((_, i) => i).sort((a, b) => s.pts[a] - s.pts[b]) : U.shuffle(s.players.map((_, i) => i));
    s.c = s.players.map((_, i) => {
      const g = order.indexOf(i), back = 4 + g * 3, d = g % 2 ? 1 : -1, k = T.N - back, p = at(T, k, n > 1 ? d : 0);
      return { x: p[0], y: p[1], a: T.A[k], vx: 0, vy: 0, k, pr: -back, d: n > 1 ? d : 0, st: 0, dr: 0, ab: null, ch: 0, bo: 0, sp: 0, inv: 0, sh: 0, oi: 0, mg: 0, mi: 0, et: 0, ta: 0, fa: 0, it: null, fin: 0, lap0: 0, best: 0, rk: g + 1, lane: d, bad: 0, seen: 0 };
    });
    s.no = (s.no || 0) + 1;
  }

  const boost = (c, now, ms) => { c.bo = Math.max(c.bo, now + ms); };
  // protégé ? l'étoile et le fantôme ne craignent rien, la bulle éclate et protège une fois
  function safe(c, now) { if (now < c.et || now < c.fa) return true; if (now < c.sh) { c.sh = 0; c.inv = now + 700; return true; } return false; }
  function hit(c, now) {
    if (safe(c, now)) return;
    if (now < c.inv) return;
    c.sp = now + 950; c.inv = now + 2700; c.bo = 0; c.ch = 0;
  }
  function roll(s, i) {
    if (s.players.length === 1) return Math.random() < .75 ? 'turbo' : 'etoile';
    const f = (s.c[i].rk - 1) / (s.players.length - 1), w = { turbo: 1.3 + 2 * f, banane: 2.5 - 1.8 * f, huile: 1.6 - 1.1 * f, bulle: 1.7, fantome: .5 + 1.1 * f, ballon: .2 + 2.2 * f, aimant: 1.9 * f, tarte: 1.7 * f, eclair: .4 * f + 1.6 * f * f, etoile: .4 * f + 1.6 * f * f };
    let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0);
    for (const k in w) if ((r -= w[k]) < 0) return k; return 'turbo';
  }
  function use(s, i, now) {
    const c = s.c[i], T = track(s.tk), it = c.it; if (!it || now < c.sp || now < s.go || c.fin) return false;
    c.it = null;
    if (it === 'turbo') boost(c, now, 1500);
    else if (it === 'bulle') c.sh = now + 7000;
    else if (it === 'banane') { const p = [c.x - Math.cos(c.a) * 1.5, c.y - Math.sin(c.a) * 1.5]; s.tr.push({ id: s.nid++, x: r3(p[0]), y: r3(p[1]), k: (c.k - 3 + T.N) % T.N, d: c.d, o: i, at: now }); if (s.tr.length > 14) s.tr.shift(); }
    else if (it === 'huile') { const p = at(T, c.k - 5, U.clamp(c.d, -HW + .9, HW - .9)); s.tr.push({ id: s.nid++, t: 'h', x: r3(p[0]), y: r3(p[1]), k: (c.k - 5 + T.N) % T.N, d: c.d, o: i, at: now }); if (s.tr.length > 14) s.tr.shift(); }
    else if (it === 'aimant') c.mg = now + 3200;
    else if (it === 'etoile') { c.et = now + 4500; c.sp = c.oi = c.mi = c.ta = 0; }
    else if (it === 'eclair' || it === 'tarte') { const pro = s.c.some((o, j) => j !== i && !o.fin && o.pr > c.pr); s.c.forEach((o, j) => { if (j === i || o.fin || (pro && o.pr < c.pr) || safe(o, now)) return; if (it === 'eclair') { o.mi = now + 3200; o.bo = 0; } else o.ta = now + 4200; }); if (it === 'eclair') { s.fl = (s.fl || 0) + 1; } }
    else if (it === 'fantome') {   // invisible, il chipe l'objet de la voiture la plus proche devant
      c.fa = now + 3600; let b = -1; s.c.forEach((o, j) => { if (j !== i && !o.fin && o.it && o.pr > c.pr && now >= o.et && now >= o.fa && (b < 0 || o.pr < s.c[b].pr)) b = j; }); if (b >= 0) { c.it = s.c[b].it; s.c[b].it = null; c.useAt = 0; }
    }
    else s.sh.push({ id: s.nid++, k: c.k, d: U.clamp(c.d, -HW, HW), q: 2, o: i, until: now + 4500, x: c.x, y: c.y });
    return true;
  }

  /* pilote automatique : robots, et voitures qui ont passé l'arrivée */
  function drive(s, c, i, now) {
    const T = track(s.tk), v = Math.hypot(c.vx, c.vy), ahead = (k) => (k - c.k + T.N) % T.N;
    if (now > (c.think || 0)) {
      c.think = now + 160 + U.rnd(120); if (Math.random() < .06) c.lane = Math.random() * 2.6 - 1.3;
      let want = c.lane;
      if (!c.it && !c.fin) { let b = 1e9; T.boxes.forEach((q, j) => { const f = ahead(q.k); if (f > 3 && f < 26 && s.bx[j] <= now) { const e = Math.abs(q.d - c.d); if (e < b) { b = e; want = q.d; } } }); }
      T.pads.forEach(q => { const f = ahead(q.k); if (f > 3 && f < 22) want = q.d; });
      if (lvRob(s, i) !== '1') s.tr.forEach(q => { const f = ahead(q.k); if (f > 1 && f < 16 && Math.abs(q.d - want) < 1) want = q.d > 0 ? q.d - 1.4 : q.d + 1.4; });
      c.want = want;
      if (c.it && !c.fin && now > (c.useAt || 0)) {
        if (!c.useAt) c.useAt = now + 900 + U.rnd(2500);
        else {
          const drop = c.it === 'banane' || c.it === 'huile', near = s.c.some((o, j) => j !== i && (drop ? c.pr - o.pr > 1 && c.pr - o.pr < 24 : o.pr - c.pr > 2 && o.pr - c.pr < 40)), str = Math.abs(wrap(T.A[(c.k + 14) % T.N] - T.A[c.k])) < .5;
          if (['bulle', 'etoile', 'fantome'].includes(c.it) || (['eclair', 'tarte'].includes(c.it) ? c.rk > 1 : c.it === 'turbo' ? str : near) || now > c.useAt + 6000) { use(s, i, now); c.useAt = 0; }
        }
      }
    }
    const look = Math.round((2.4 + v * .3) / STEP), p = at(T, c.k + look, U.clamp(c.want || 0, -1.6, 1.6)), e = wrap(Math.atan2(p[1] - c.y, p[0] - c.x) - c.a);
    const turn = Math.abs(wrap(T.A[(c.k + look + 6) % T.N] - T.A[c.k]));
    return { st: U.clamp(e * 2.6, -1, 1), dr: lvRob(s, i) === '3' && T.D.grip === 1 && Math.abs(e) > .55 && turn > .9 ? 1 : 0 };
  }

  function physics(s, dt, now) {
    const T = track(s.tk), g = T.D.grip, lead = Math.max(...s.c.map(c => c.pr)), hum = Math.max(-1e9, ...s.c.map((c, i) => s.players[i].bot ? -1e9 : c.pr));
    s.c.forEach((c, i) => {
      const bot = s.players[i].bot, auto = bot || c.fin, spin = now < c.sp, oil = now < c.oi, star = now < c.et; let st = c.st, dr = c.dr, thr = 1;
      if (auto) { const r = drive(s, c, i, now); st = r.st; dr = r.dr; }
      else if (c.ab) { const m = Math.hypot(c.ab[0], c.ab[1]); if (m > .22) { const rd = T.A[(c.k + 6) % T.N], e = wrap(Math.atan2(c.ab[1], c.ab[0]) - rd); st = U.clamp(wrap(rd + ((s.aide || lvMix(s, i, 1, 0, 0)) && Math.abs(e) < 1.3 ? e * .5 : e) - c.a) * 3.2, -1, 1); } else { st = 0; thr = 0; } dr = 0; }
      else if (!auto && !c.ab) {   // aide à la conduite (réglage) : mains lâchées, la voiture suit la route. Toujours : déjà bien de travers, elle braque moins
        const e = wrap(T.A[(c.k + 5) % T.N] - c.a);
        if (!st) { if ((s.aide || lvMix(s, i, 1, 0, 0)) && Math.abs(e) < 1.1) c.a = wrap(c.a + e * 2.6 * dt); c.s = 0; }
        else { if (st * e < 0) st *= U.clamp(1 - (Math.abs(e) - .3) * 1.5, .25, 1); c.s = U.clamp((c.s || .55) + 4 * dt, 0, 1); st *= c.s; }
      }
      if (oil) st = st * .55 + Math.sin(now / 130 + i) * .3;   // ça glisse !
      if (auto && now < c.ta) st = U.clamp(st + Math.sin(now / 210 + i) * .45, -1, 1);
      if (spin) { st = 0; dr = 0; thr = 0; }
      let ca = Math.cos(c.a), sa = Math.sin(c.a), f = c.vx * ca + c.vy * sa, l = -c.vx * sa + c.vy * ca;
      const on = now < c.bo, grass = Math.abs(c.d) > HW + .15;
      let max = VM * (1 + U.clamp((lead - c.pr) / 600, 0, .06));
      const lv = lvRob(s, i); max *= lvMix(s, i, 1.05, 1, .975);
      if (bot && !c.fin) { max *= BOT[lv] || .92; if (hum > -1e8) max *= lv === '3' ? (c.pr > hum + 30 ? .95 : 1) : 1 - U.clamp((c.pr - hum - 2) / 60, -.02, lv === '1' ? .3 : .22); }
      if (now < c.mg) { let q = -1; s.c.forEach((o, j) => { if (j !== i && !o.fin && o.pr > c.pr + 2 && o.pr - c.pr < 60 && (q < 0 || o.pr < s.c[q].pr)) q = j; }); if (q >= 0) { max *= 1.26; s.c[q].dg = now + 80; } }   // l'aimant tire vers la voiture de devant, et la retient
      if (now < c.dg) max *= .93; if (now < c.mi) max *= .66; if (star) max *= 1.2; if (now < c.ta && (auto || c.ab)) max *= .88;
      if (c.fin) max *= .6; if (dr) max *= .96; if (on) max *= 1.42; else if (grass && !star) max *= .68;
      const tgt = max * thr, ac = on ? 26 : f > tgt ? (thr ? 7 : spin ? 9 : 11) : ACC * (g < 1 ? .85 : 1);
      f += U.clamp(tgt - f, -ac * dt, ac * dt);
      l *= Math.exp(-(dr ? 3 : 9.5) * (g < 1 ? g : 1) * (spin ? .3 : 1) * (oil ? .16 : 1) * dt);
      c.vx = ca * f - sa * l; c.vy = sa * f + ca * l;
      c.a = wrap(c.a + st * TURN * (dr ? 1.42 : 1) * U.clamp(Math.abs(f) / 4 + .3, 0, 1) * dt);
      // dérapage tenu : il charge un mini-turbo, lâché avec le bouton
      if (dr && Math.abs(st) > .3 && f > 4) c.ch += dt; else if (!dr) { if (c.ch > .65 && !spin) boost(c, now, c.ch > 1.4 ? 1150 : 650); c.ch = 0; }
      c.x += c.vx * dt; c.y += c.vy * dt; locate(T, c);
      const lim = WALL - .55;
      if (Math.abs(c.d) > lim) {   // barrière : on glisse le long
        const sg = Math.sign(c.d), nx = -Math.sin(T.A[c.k]) * sg, ny = Math.cos(T.A[c.k]) * sg, ov = Math.abs(c.d) - lim, vn = c.vx * nx + c.vy * ny;
        c.x -= nx * ov; c.y -= ny * ov; c.d = lim * sg;
        if (vn > 0) { c.vx -= vn * 1.35 * nx; c.vy -= vn * 1.35 * ny; const k = Math.max(.8, 1 - vn * .03); c.vx *= k; c.vy *= k; if (vn > 3.5) c.bump = now; }
        // le nez se remet dans le sens de la barrière
        if (!c.ab) { const e = wrap(T.A[c.k] - c.a); if (Math.abs(e) < 2) c.a = wrap(c.a + e * Math.min(1, 2.2 * dt)); }
      }
      T.pads.forEach(q => { if (Math.abs(c.x - q.x) < 1.2 && Math.abs(c.y - q.y) < 1.2 && !c.fin) boost(c, now, 850); });
      if (!c.it && !c.fin) T.boxes.forEach((q, j) => { if (!c.it && now >= s.bx[j] && s.items && (c.x - q.x) ** 2 + (c.y - q.y) ** 2 < 1.1) { c.it = roll(s, i); c.useAt = 0; s.bx[j] = now + 4000; } });
      if (!c.fin) for (let j = s.tr.length - 1; j >= 0; j--) { const q = s.tr[j]; if (q.t === 'h') { if (now - q.at > 15000) s.tr.splice(j, 1); else if ((c.x - q.x) ** 2 + (c.y - q.y) ** 2 < 1.7 && now > c.oi && !(q.o === i && now - q.at < 900) && now >= c.et && now >= c.fa) { if (now < c.sh) { c.sh = 0; c.oi = now; } else c.oi = now + 1300; } continue; }
        if ((c.x - q.x) ** 2 + (c.y - q.y) ** 2 < .85 && !(q.o === i && now - q.at < 700)) { hit(c, now); s.tr.splice(j, 1); } }
    });
    // chocs entre voitures
    for (let i = 0; i < s.c.length; i++) for (let j = i + 1; j < s.c.length; j++) {
      const a = s.c[i], b = s.c[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= 2 * RC || d < 1e-6 || a.fin || b.fin || now < a.fa || now < b.fa) continue;
      if (now < a.et && now >= b.et) hit(b, now); else if (now < b.et && now >= a.et) hit(a, now);
      const nx = dx / d, ny = dy / d, ov = 2 * RC - d; a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rel > 0) { const k = rel * .8; a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny; }
    }
    // ballons : ils suivent la route et visent la voiture de devant
    for (let j = s.sh.length - 1; j >= 0; j--) {
      const q = s.sh[j]; q.q += 18 * dt; let bi = -1, bd = 1e9;
      const pos = () => { const k = Math.floor(q.q / STEP); return { k: (q.k + k) % T.N }; }, k = pos().k;
      s.c.forEach((c, i) => { if (i === q.o || c.fin) return; const f = (c.k - k + T.N) % T.N; if (f < 24 && f < bd) { bd = f; bi = i; } });
      if (bi >= 0) q.d += U.clamp(s.c[bi].d - q.d, -5 * dt, 5 * dt); else q.d *= 1 - dt;
      const p = at(T, k, q.d); q.x = r3(p[0]); q.y = r3(p[1]);
      const h = s.c.findIndex((c, i) => i !== q.o && !c.fin && (c.x - q.x) ** 2 + (c.y - q.y) ** 2 < 1.1);
      if (h >= 0) hit(s.c[h], now); if (h >= 0 || now > q.until) s.sh.splice(j, 1);
    }
  }
  function rescue(s, c, i, now) {   // bloqué ou à contresens : on est remis sur la route
    const T = track(s.tk); if (c.pr > c.seen + 1) { c.seen = c.pr; c.bad = now; } if (c.pr < c.seen - 40) c.seen = c.pr;
    const back = Math.cos(c.a - T.A[c.k]) < -.25; c.wrong = back && now - c.bad > 700 ? 1 : 0;
    if (!c.ab && now - (c.bad || now) > 3200) { const p = at(T, c.k, 0); c.x = p[0]; c.y = p[1]; c.a = T.A[c.k]; c.vx = c.vy = 0; c.d = 0; c.bad = now; c.inv = now + 1500; c.seen = c.pr; }
  }
  function ranks(s) { s.c.map((c, i) => i).sort((a, b) => { const A = s.c[a], B = s.c[b]; return A.fin && B.fin ? A.fin - B.fin : A.fin ? -1 : B.fin ? 1 : B.pr - A.pr; }).forEach((i, r) => { s.c[i].rk = r + 1; }); }
  const secs = ms => { const t = Math.floor(ms / 10); return (t >= 6000 ? Math.floor(t / 6000) + ':' : '') + String(Math.floor(t / 100) % 60).padStart(t >= 6000 ? 2 : 1, '0') + ',' + String(t % 100).padStart(2, '0'); };

  function finish(s, now) {
    s.phase = 'end'; ranks(s); s.res = s.c.map(c => c.rk); s.c.forEach((c, i) => { s.pts[i] += PTS[c.rk - 1] || 0; });
    s.until = now + (s.ti + 1 < s.list.length ? 5000 : 2600);
  }
  function over(s) {
    s.over = true; const n = s.players.length, gp = s.list.length > 1;
    if (n === 1) {
      const c = s.c[0], key = 'course2_' + TRACKS[s.tk].id + '_' + s.laps, rec = Store.get(key, 0), t = c.fin ? c.fin - s.go : 0;
      s.winners = [0]; s.msg = t ? 'Temps : <b>' + secs(t) + ' s</b> · meilleur tour ' + secs(c.best) + ' s' : 'Course non terminée';
      if (t && !gp && !s.players[0].bot) { if (!rec || t < rec) { Store.set(key, t); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + secs(rec) + ' s'; }
      return;
    }
    if (gp) { const m = Math.max(...s.pts); s.winners = s.pts.map((p, i) => p === m ? i : -1).filter(i => i >= 0); if (s.winners.length > 1) { const b = Math.min(...s.winners.map(i => s.c[i].rk)); s.winners = s.winners.filter(i => s.c[i].rk === b); } s.msg = 'Grand Prix : <b>' + m + ' points</b>'; }
    else { s.winners = [s.c.findIndex(c => c.rk === 1)]; const c = s.c[s.winners[0]]; if (c.fin) s.msg = TRACKS[s.tk].e + ' ' + TRACKS[s.tk].name + ' en <b>' + secs(c.fin - s.go) + ' s</b>'; }
  }

  registerGame({
    id: 'course', name: 'Petits bolides', emoji: '🏎️', color: '#ff7b00',
    tag: 'Course de petites voitures', seats: { min: 1, max: 4 },
    options: [
      { key: 'tr', label: 'Circuit', choices: TRACKS.map(t => [t.id, t.e + ' ' + t.name]).concat([['gp', '🏆 Grand Prix (les 4)']]), def: 'jardin' },
      { key: 'nt', label: 'Tours', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '2' },
      { key: 'items', label: 'Objets', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Du dimanche'], ['2', 'Bons pilotes'], ['3', 'Champions']], def: '2' },
      { key: 'aide', label: 'Aide à la conduite', choices: [['0', 'Non'], ['1', 'Oui, la voiture suit la route']], def: '0' },
      { key: 'vue', label: 'Vue', choices: [['3d', '3D'], ['2d', 'À plat (anciens téléphones)']], def: '3d' },
    ],
    rules: '<p>La voiture <b>avance toute seule</b>. Téléphone couché, <b>penche-le comme un volant</b> pour tourner (bouton 🎮 pour les flèches ◀ ▶ ou la sensibilité). Garde <b>Dérape 💨</b> appuyé dans un virage, puis relâche : tu gagnes un <b>mini-turbo</b> !</p>' +
      '<p>Roule sur les flèches pour un coup de turbo, et dans les cubes <b>?</b> pour un objet : 🚀 turbo, 🍌 banane à laisser derrière toi, 🎈 ballon d\'eau qui vise la voiture de devant, 🫧 bulle qui te protège une fois, 🛢️ flaque d\'huile, 🧲 aimant qui t\'attire vers la voiture de devant, 🥧 tarte sur l\'écran des autres, ⚡ éclair qui les rend petites et lentes, 🌟 étoile : plus rien ne t\'arrête, 👻 fantôme qui traverse tout et chipe un objet. L\'herbe ralentit.</p>' +
      '<p><b>À plusieurs sur un téléphone</b> : on voit tout le circuit, et le joystick montre où aller. <b>Grand Prix</b> : quatre circuits, 10, 6, 3 et 1 points. Seul sans robot : bats ton record.</p>',
    init(players, o, now) {
      now = now || Date.now(); const k = TRACKS.findIndex(t => t.id === o.tr);
      const s = { players, list: o.tr === 'gp' ? U.range(TRACKS.length) : [k < 0 ? U.rnd(TRACKS.length) : k], ti: 0, laps: +o.nt || 2, items: o.items !== '0', lvl: o.lvl || '2', aide: o.aide === '1', vue: o.vue === '2d' ? '2d' : '3d', pts: players.map(() => 0), over: false };
      newRace(s, now); return s;
    },
    active: s => s.c.map((c, i) => c.fin ? -1 : i).filter(i => i >= 0),
    noTurnCue: () => true,
    score: (s, p) => s.list.length > 1 ? s.pts[p] + ' pts' : s.players.length === 1 ? (s.over && s.c[p].fin) ? secs(s.c[p].fin - s.go) + ' s' : 'Tour ' + U.clamp(Math.floor(s.c[p].pr / track(s.tk).N) + 1, 1, s.laps) : s.c[p].rk === 1 ? '1er' : s.c[p].rk + 'e',
    rankOf: (s, p) => (s.list.length > 1 ? s.pts[p] * 10 : 0) - s.c[p].rk,
    act(s, p, a, now) {
      const c = s.c && s.c[p]; if (!c || !a || s.over) return false;
      if (a.mv) { c.ab = [U.clamp(+a.mv[0] || 0, -1, 1), U.clamp(+a.mv[1] || 0, -1, 1)]; return false; }
      if (a.st != null) { c.ab = null; c.st = U.clamp(+a.st || 0, -1, 1); c.dr = a.dr ? 1 : 0; return false; }
      if (a.use) use(s, p, now);
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      const dt = Math.min(.1, (now - s.last) / 1000), t0 = s.last; s.last = now; s.t = now;
      if (now < s.go) { const cd = Math.ceil((s.go - now) / 1000); if (cd !== s.cd) { s.cd = cd; if (cd <= 3) fx(s, 'count'); } return true; }
      if (s.phase === 'grid') { s.phase = 'race'; s.cd = 0; fx(s, 'go'); s.c.forEach(c => { c.lap0 = now; c.bad = now; c.seen = c.pr; }); }
      for (let k = 1; k <= SUB; k++) physics(s, dt / SUB, t0 + (now - t0) * k / SUB);
      const N = track(s.tk).N;
      s.c.forEach((c, i) => {
        if (s.phase === 'race' && !c.fin) {
          const lap = Math.floor(c.pr / N); rescue(s, c, i, now);
          if (lap > (c.lap || 0)) { const t = now - c.lap0; if (!c.best || t < c.best) c.best = t; c.lap = lap; c.lap0 = now; if (lap >= s.laps) { c.fin = now + i * .001; c.it = null; if (!s.first) { s.first = now; fx(s, 'crown'); } } }
        }
        ['x', 'y', 'a', 'vx', 'vy', 'd', 'ch'].forEach(k => { c[k] = r3(c[k]); });
      });
      if (s.phase === 'race') {
        ranks(s); const run = s.c.filter((c, i) => !c.fin && !s.players[i].bot).length, bots = s.players.every(p => p.bot);
        if (s.c.every(c => c.fin) || (s.first && ((!run && !bots) ? now > s.first + 2500 : now > s.first + 18000)) || now > s.go + 90000 * s.laps) finish(s, now);
      } else if (now >= s.until) { if (s.ti + 1 < s.list.length) { s.ti++; newRace(s, now); } else over(s); }
      return true;
    },
    status(s) {
      if (s.over) return ''; const D = TRACKS[s.tk];
      return D.e + ' ' + D.name + (s.list.length > 1 ? ' · course <b>' + (s.ti + 1) + '/' + s.list.length + '</b>' : '') + ' · ' + s.laps + (s.laps > 1 ? ' tours' : ' tour');
    },
    render(root, s, v) { if (window.__COURSE_RENDER) window.__COURSE_RENDER(root, s, v); },
  });
  const api = { MW, MH, TRACKS, ITEMS, INAME, HW, WALL, STEP, VM, track, at, secs, wrap };
  if (typeof window !== 'undefined') window.__COURSE = api;
})();
