/* Gravity Run — 1 à 4 joueurs : inverse la gravité pour courir au sol ou au plafond */
'use strict';
(function () {
  const H = 10, S = 0.8, G = 42, VMAX = 24, CH = 14, OFF = 3.2, DT = 1 / 120;
  const VIEW = 16;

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
    let type = k < 2 ? 0 : 1 + Math.floor(r() * 6);
    switch (type) {
      case 0: floor(0, CH); ceil(0, CH); break;
      case 1: { const a = 3 + r() * 5, g = gap(); floor(0, a); floor(a + g, CH); ceil(0, CH); break; }       // trou au sol
      case 2: { const a = 3 + r() * 5, g = gap(); ceil(0, a); ceil(a + g, CH); floor(0, CH); break; }        // trou au plafond
      case 3: { const a = 4 + r() * 3; floor(0, a + 2); ceil(0, 2); ceil(a - 2.5, CH); if (r() < 0.5) floor(a + 7, CH); break; } // il faut passer au plafond
      case 4: { const a = 3 + r() * 6, h = 2.5 + r() * 2.5; floor(0, CH); ceil(0, CH); if (r() < 0.5) P.push([x0 + a, H - 1 - h, 1.2, h]); else P.push([x0 + a, 1, 1.2, h]); break; } // pilier
      case 5: { const a = 2 + r() * 2, g1 = gap(), b = a + g1 + 2.5 + r() * 1.5, g2 = gap(); floor(0, a); floor(a + g1, CH); ceil(0, b); ceil(b + g2, CH); break; } // trous en quinconce
      case 6: { const a = 2 + r() * 2; floor(0, CH); ceil(0, CH); P.push([x0 + a, H - 1 - 2.2, 1.2, 2.2]); P.push([x0 + a + 5 + r() * 2, 1, 1.2, 2.2 + lvl]); break; } // slalom
    }
    cache[key] = P;
    return P;
  }
  function platformsNear(seed, x) {
    const k = Math.floor(x / CH);
    return [].concat(chunk(seed, Math.max(0, k - 1)), chunk(seed, k), chunk(seed, k + 1));
  }

  // ---------- physique d'un coureur ----------
  function step(seed, p, cam, speed) {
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
    return !(p.x + S < cam - 0.2 || p.y > H + 2 || p.y < -2 - S);
  }
  function simulateAlive(seed, p0, cam, speed, flip, steps) {
    const p = Object.assign({}, p0); if (flip) { p.dir = -p.dir; p.g = false; }
    let c = cam;
    for (let k = 0; k < steps; k++) { c += speed * DT; if (!step(seed, p, c, speed)) return k; }
    return steps + (p.x - (c + OFF + (p.lane || 0))) * 5;
  }

  registerGame({
    id: 'gravity', name: 'Gravity Run', emoji: '🌌', color: '#7b2ff7',
    tag: 'Inverse la gravité !', seats: { min: 1, max: 4 },
    options: [
      { key: 'speed', label: 'Vitesse', choices: [['4', 'Cool'], ['5.5', 'Normale'], ['7', 'Turbo']], def: '5.5' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Pros']], def: '2' },
    ],
    rules: '<p>Ton coureur avance tout seul. <b>Tape</b> pour <b>inverser la gravité</b> : il passe du sol au plafond (et inversement) !</p><p>Évite les trous et les murs. Si tu tombes dans le vide ou si tu sors de l\'écran par la gauche, c\'est perdu.</p><p>On ne peut inverser que quand on touche le sol ou le plafond. Ça accélère avec le temps !</p><p>Seul : va le plus loin possible. À plusieurs : le dernier coureur en vie gagne.</p>',
    init(players, o, now) {
      const seed = 1 + U.rnd(1e6);
      const n = players.length;
      const runners = players.map((_, i) => { const lane = (i - (n - 1) / 2) * 0.75; return { x: OFF + lane, lane, y: H - 1 - S, vy: 0, dir: 1, g: true, alive: true, q: 0, dist: 0, deadAt: 0 }; });
      return { players, seed, cam: 0, speed: +o.speed || 5.5, base: +o.speed || 5.5, t: 0, startAt: now + 3200, cd: 4, lvl: o.lvl || '2', runners, solo: players.length === 1, best: 0, over: false };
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
        if (r.think && now < r.think) return;
        r.think = now + ({ '1': 260, '2': 120, '3': 40 }[s.lvl] || 120);
        const hz = { '1': 58, '2': 70, '3': 100 }[s.lvl] || 70;          // jusqu'où le robot « voit »
        const keep = simulateAlive(s.seed, r, s.cam, s.speed, false, hz), flip = simulateAlive(s.seed, r, s.cam, s.speed, true, hz);
        let doFlip = flip > keep + 2;
        const err = ({ '1': 0.03, '2': 0.012, '3': 0.004 }[s.lvl] || 0.012) * (s.speed / s.base);
        if (keep !== flip && Math.random() < err) doFlip = !doFlip;       // les robots aussi se trompent
        if (doFlip) { r.dir = -r.dir; r.g = false; }
      });
      for (let k = 0; k < 6; k++) {
        s.t += DT; s.speed = s.base + Math.min(5, s.t * 0.06); s.cam += s.speed * DT;
        s.runners.forEach((r, i) => {
          if (!r.alive) return;
          if (!step(s.seed, r, s.cam, s.speed)) { r.alive = false; r.deadAt = s.t; s.players[i].out = true; fx(s, 'boom'); }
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
          ctx.fillStyle = '#0b0726'; ctx.fillRect(0, 0, cv.width, cv.height);
          stars.forEach(([sx, sy, z]) => {
            const along = ((sx * L - cam * 0.15 * z) % (L * 3) + L * 3) % (L * 3); if (along > L) return;
            const [X, Y] = rect(along + cam, sy, 0, 0);
            ctx.fillStyle = 'rgba(255,255,255,' + (0.2 * z) + ')'; ctx.fillRect(X, Y, z * 1.5, z * 1.5);
          });
          const P = [].concat(...U.range(Math.ceil(L / CH) + 2).map(d => chunk(st.seed, Math.floor(cam / CH) + d)));
          P.forEach(([x, y, w, h]) => {
            if (x > cam + L + 1 || x + w < cam - 1) return;
            const [X, Y, Wd, Hd] = rect(x, y, w, h);
            ctx.fillStyle = '#7b2cbf'; ctx.fillRect(X, Y, Wd, Hd);
            ctx.fillStyle = '#e0aaff';
            const edge = y === 0 ? y + h : y;           // bord éclairé côté piste
            const [eX, eY, eW, eH] = rect(x, edge - (y === 0 ? 0.05 : 0), w, 0.05);
            ctx.fillRect(eX, eY, Math.max(eW, 3), Math.max(eH, 3));
          });
          st.runners.forEach((r, i) => {
            if (!r.alive && st.t - r.deadAt > 1) return;
            const x = r.x + (r.alive ? st.speed * dt : 0), y = r.y + (r.alive ? r.vy * dt : 0);
            const [X, Y, w] = rect(x, y, S, S);
            const col = st.players[i].color;
            ctx.globalAlpha = r.alive ? 1 : 0.35;
            ctx.fillStyle = col + '55';
            for (let t = 1; t <= 3; t++) { const [tx, ty] = rect(x - t * S * 0.4, y + S * 0.2, S * 0.3, S * 0.6); ctx.fillRect(tx, ty, (vert ? 0.6 : 0.3) * sc * S, (vert ? 0.3 : 0.6) * sc * S); }
            ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X, Y, w, w, w * 0.25) : ctx.rect(X, Y, w, w); ctx.fill();
            ctx.font = Math.floor(w * 0.7) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(st.players[i].avatar, X + w / 2, Y + w / 2 + 2);
            ctx.globalAlpha = 1;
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
