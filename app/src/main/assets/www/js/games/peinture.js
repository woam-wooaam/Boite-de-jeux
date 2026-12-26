/* Bataille de peinture — 1 à 4 joueurs : couvre l'arène de ta couleur (joystick + pistolet à peinture) */
'use strict';
(function () {
  const G = 36;                 // arène de G×G cases de peinture
  const R = 0.85;               // rayon d'un peintre
  const SPEED = 8.5, BRUSH = 1.5, BIG = 2.6;
  const SHOT_V = 24, SHOT_RANGE = 10, SHOT_COST = 20, SPLASH = 2.6, STUN = 1100;
  const MAPS = {
    arene: { name: 'Arène', rects: [[16, 16, 4, 4], [8, 17, 2, 2], [26, 17, 2, 2]] },
    piliers: { name: 'Piliers', rects: [[8, 8, 3, 3], [25, 8, 3, 3], [8, 25, 3, 3], [25, 25, 3, 3], [16, 16, 4, 4], [17, 3, 2, 5], [17, 28, 2, 5], [3, 17, 5, 2], [28, 17, 5, 2]] },
    laby: { name: 'Labyrinthe', rects: [[7, 6, 9, 2], [20, 6, 9, 2], [7, 28, 9, 2], [20, 28, 9, 2], [6, 10, 2, 6], [28, 10, 2, 6], [6, 20, 2, 6], [28, 20, 2, 6], [12, 12, 2, 12], [22, 12, 2, 12], [16, 17, 4, 2]] },
  };
  const ITEMS = { bomb: '💣', big: '⭐', fast: '⚡' };
  const STARTS = [[3.5, G - 3.5], [G - 3.5, 3.5], [3.5, 3.5], [G - 3.5, G - 3.5]];

  const at = (s, x, y) => (x < 0 || y < 0 || x >= G || y >= G) ? '#' : s.grid[(y | 0) * G + (x | 0)];
  function free(s, x, y, r) {
    if (x < r || y < r || x > G - r || y > G - r) return false;
    for (let cy = Math.floor(y - r); cy <= Math.floor(y + r - 1e-6); cy++)
      for (let cx = Math.floor(x - r); cx <= Math.floor(x + r - 1e-6); cx++) {
        if (s.grid[cy * G + cx] !== '#') continue;
        const nx = U.clamp(x, cx, cx + 1), ny = U.clamp(y, cy, cy + 1);
        if ((nx - x) * (nx - x) + (ny - y) * (ny - y) < r * r) return false;
      }
    return true;
  }
  function splat(g, p, x, y, r) {
    const ch = String(p);
    for (let cy = Math.max(0, Math.floor(y - r)); cy <= Math.min(G - 1, Math.floor(y + r)); cy++)
      for (let cx = Math.max(0, Math.floor(x - r)); cx <= Math.min(G - 1, Math.floor(x + r)); cx++) {
        const i = cy * G + cx; if (g[i] === '#') continue;
        const dx = cx + 0.5 - x, dy = cy + 0.5 - y; if (dx * dx + dy * dy <= r * r) g[i] = ch;
      }
  }
  function counts(s) { const c = s.players.map(() => 0); for (let i = 0; i < s.grid.length; i++) { const v = s.grid[i]; if (v >= '0' && v <= '3') c[+v]++; } return c; }
  const pct = (s, p) => Math.round(s.cnt[p] * 100 / s.paintable);
  function clearLine(s, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.4);
    for (let k = 1; k < n; k++) if (at(s, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) === '#') return false;
    return true;
  }

  function shoot(s, p, now) {
    const c = s.ch[p];
    if (c.ink < SHOT_COST || c.cool > now || c.stun > now) return false;
    c.ink -= SHOT_COST; c.cool = now + 260;
    s.shots.push({ x: c.x + Math.cos(c.ang) * 0.9, y: c.y + Math.sin(c.ang) * 0.9, vx: Math.cos(c.ang) * SHOT_V, vy: Math.sin(c.ang) * SHOT_V, p, d: 0 });
    fx(s, 'splash');
    return true;
  }

  /* ---------- robots ---------- */
  const WALK = {};
  function walkable(s) {
    if (WALK[s.map]) return WALK[s.map];
    const w = new Uint8Array(G * G);
    for (let i = 0; i < G * G; i++) w[i] = free(s, (i % G) + 0.5, ((i / G) | 0) + 0.5, R) ? 1 : 0;
    return (WALK[s.map] = w);
  }
  function segFree(s, x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d / 0.35);
    for (let k = 1; k <= n; k++) if (!free(s, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, R)) return false;
    return true;
  }
  // prochain point de passage vers la cible (parcours en largeur sur les cases)
  function waypoint(s, c, tx, ty) {
    const w = walkable(s), start = (c.y | 0) * G + (c.x | 0), goal = (ty | 0) * G + (tx | 0);
    if (segFree(s, c.x, c.y, tx, ty)) return [tx, ty];
    const prev = new Int16Array(G * G).fill(-1); prev[start] = start;
    const q = [start]; let found = false;
    for (let h = 0; h < q.length; h++) {
      const i = q[h]; if (i === goal) { found = true; break; }
      const x = i % G, y = (i / G) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= G || Y >= G) continue;
        const j = Y * G + X; if (prev[j] >= 0 || !w[j]) continue; prev[j] = i; q.push(j);
      }
    }
    if (!found) return null;
    const path = []; for (let i = goal; i !== start; i = prev[i]) path.push(i);
    path.reverse();
    let best = path[0];
    for (let k = 0; k < Math.min(path.length, 10); k++) { const i = path[k]; if (segFree(s, c.x, c.y, (i % G) + 0.5, ((i / G) | 0) + 0.5)) best = i; else break; }
    return [(best % G) + 0.5, ((best / G) | 0) + 0.5];
  }
  function botThink(s, p, now) {
    const c = s.ch[p], smart = lvRob(s, p) !== '1';
    if (c.think > now) return; c.think = now + (smart ? 120 : 220);
    const me = String(p);
    // tirer sur un adversaire visible
    if (c.ink >= SHOT_COST + (smart ? 0 : 30)) {
      let best = -1, bd = 1e9;
      s.ch.forEach((o, j) => { if (j === p || o.stun > now) return; const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < SHOT_RANGE - 1 && d < bd && clearLine(s, c.x, c.y, o.x, o.y)) { bd = d; best = j; } });
      if (best >= 0 && Math.random() < (smart ? 0.8 : 0.25)) {
        const o = s.ch[best], lead = bd / SHOT_V;
        c.ang = Math.atan2(o.y + o.vy * lead - c.y, o.x + o.vx * lead - c.x) + (Math.random() - 0.5) * (smart ? 0.15 : 0.6);
        shoot(s, p, now); return;
      }
    }
    // choisir une zone à peindre
    if (!c.tgt || c.retarget < now || Math.hypot(c.tgt[0] - c.x, c.tgt[1] - c.y) < 1.5) {
      let bs = -1e9, bt = null;
      const cand = s.items.map(it => [it.x, it.y, 1]);
      for (let k = 0; k < 22; k++) cand.push([2 + Math.random() * (G - 4), 2 + Math.random() * (G - 4), 0]);
      cand.forEach(([x, y, isItem]) => {
        if (!walkable(s)[(y | 0) * G + (x | 0)]) return;
        let v = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const t = at(s, x + dx, y + dy); if (t === '.') v += 1; else if (t !== '#' && t !== me) v += smart ? 1.4 : 1; }
        const d = Math.hypot(x - c.x, y - c.y);
        let sc = v / (1 + d * 0.12) + (isItem ? 14 / (1 + d * 0.25) : 0) + (smart ? 0 : Math.random() * 6);
        if (sc > bs) { bs = sc; bt = [x, y]; }
      });
      c.tgt = bt || [G / 2, G / 2]; c.retarget = now + (smart ? 1300 : 2200);
    }
    // se diriger en contournant les obstacles
    const wp = waypoint(s, c, c.tgt[0], c.tgt[1]);
    if (!wp) { c.tgt = null; return; }
    const dir = Math.atan2(wp[1] - c.y, wp[0] - c.x);
    const k = smart ? 1 : 0.8;
    c.mv = [Math.cos(dir) * k, Math.sin(dir) * k];
    // tir de peinture vers une zone pas encore à soi
    if (smart && c.ink >= 85) {
      const tx = c.x + Math.cos(dir) * 7, ty = c.y + Math.sin(dir) * 7, t = at(s, tx, ty);
      if (t !== '#' && t !== me && clearLine(s, c.x, c.y, tx, ty)) { c.ang = dir; shoot(s, p, now); }
    }
  }

  registerGame({
    id: 'peinture', name: 'Bataille de peinture', emoji: '🎨', color: '#ff70a6',
    tag: 'Joystick et pistolet à peinture', seats: { min: 1, max: 4 },
    options: [
      { key: 'map', label: 'Arène', choices: [['arene', 'Arène'], ['piliers', 'Piliers'], ['laby', 'Labyrinthe']], def: 'piliers' },
      { key: 'dur', label: 'Durée', choices: [['45', '45 s'], ['60', '60 s'], ['90', '90 s']], def: '60' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Distraits'], ['2', 'Malins']], def: '2' },
    ],
    rules: '<p>Déplace ton peintre avec le <b>joystick</b> : il peint le sol sous lui. Lâche le joystick pour t\'arrêter.</p>' +
      '<p>🎯 <b>Tirer</b> : lance une boule de peinture devant toi (portée moyenne). Elle peint où elle tombe et <b>étourdit</b> 💫 un adversaire touché pendant 1 seconde.</p>' +
      '<p>🪣 Chaque tir coûte de l\'encre. L\'encre se recharge vite quand tu es <b>sur ta couleur</b>. Sur ta couleur tu vas aussi <b>plus vite</b>, sur celle des autres tu es ralenti.</p>' +
      '<p>💣 grosse tache · ⭐ pinceau géant · ⚡ turbo</p><p>À la fin du temps, la plus grande surface gagne. Seul : vise les 3 étoiles !</p>',
    init(players, o, now) {
      const map = MAPS[o.map] ? o.map : 'piliers';
      const g = Array(G * G).fill('.');
      MAPS[map].rects.forEach(([x, y, w, h]) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) g[yy * G + xx] = '#'; });
      const s = {
        players, map, grid: '', items: [], shots: [], nextItem: now + 6000,
        ch: players.map((_, i) => ({ x: STARTS[i][0], y: STARTS[i][1], vx: 0, vy: 0, mv: [0, 0], ang: Math.atan2(G / 2 - STARTS[i][1], G / 2 - STARTS[i][0]), ink: 100, stun: 0, big: 0, fast: 0, cool: 0, think: 0 })),
        lvl: o.lvl || '2', dur: (+o.dur || 60) * 1000, startAt: now + 3200, cd: 4, over: false, solo: players.length === 1, last: now, rush: false,
      };
      s.endAt = s.startAt + s.dur;
      s.ch.forEach((c, i) => splat(g, i, c.x, c.y, 2.2));
      s.grid = g.join('');
      s.paintable = g.filter(t => t !== '#').length;
      s.cnt = counts(s);
      return s;
    },
    score: (s, p) => pct(s, p) + '%',
    active: () => [],
    act(s, p, a, now) {
      const c = s.ch[p]; if (!c || !a || s.over) return false;
      if (a.mv) {
        let x = +a.mv[0] || 0, y = +a.mv[1] || 0; const d = Math.hypot(x, y);
        if (d > 1) { x /= d; y /= d; }
        c.mv = [x, y];
        if (d > 0.2) c.ang = Math.atan2(y, x);
      }
      if (a.shoot && now >= s.startAt) shoot(s, p, now);
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { s.last = now; const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      if (now >= s.endAt) {
        s.over = true; s.shots = [];
        const best = Math.max(...s.cnt), w = s.players.map((_, i) => i).filter(i => s.cnt[i] === best);
        if (s.solo) {
          const p = pct(s, 0), st = p >= 70 ? 3 : p >= 55 ? 2 : p >= 40 ? 1 : 0;
          s.winners = [0]; s.msg = 'Surface peinte : <b>' + p + ' %</b><br>' + ('⭐'.repeat(st) + '☆'.repeat(3 - st));
        } else if (w.length > 1) s.draw = true; else s.winners = w;
        return true;
      }
      const dt = Math.min(0.1, (now - s.last) / 1000); s.last = now;
      if (!s.rush && s.endAt - now < 15000) { s.rush = true; fx(s, 'up'); }
      const g = s.grid.split('');
      s.players.forEach((pl, i) => { if (pl.bot) botThink(s, i, now); });
      s.ch.forEach((c, i) => {
        const me = String(i), under = g[(c.y | 0) * G + (c.x | 0)];
        let sp = SPEED * (under === me ? 1.22 : (under !== '.' ? 0.72 : 1)) * (c.fast > now ? 1.45 : 1) * lvMix(s, i, 1.14, 1, 0.94);
        let tx = c.mv[0] * sp, ty = c.mv[1] * sp;
        if (c.stun > now) { tx = 0; ty = 0; }
        const k = Math.min(1, dt * 14);
        c.vx += (tx - c.vx) * k; c.vy += (ty - c.vy) * k;
        // déplacement case par axe : on glisse le long des murs, sans changer de direction
        for (let sub = 0; sub < 2; sub++) {
          const dx = c.vx * dt / 2, dy = c.vy * dt / 2;
          if (dx && free(s, c.x + dx, c.y, R)) c.x += dx; else if (dx) c.vx *= 0.3;
          if (dy && free(s, c.x, c.y + dy, R)) c.y += dy; else if (dy) c.vy *= 0.3;
        }
        if (c.stun <= now) splat(g, i, c.x, c.y, c.big > now ? BIG : BRUSH);
        c.ink = Math.min(100, c.ink + dt * (under === me ? 34 : 9) * (s.rush ? 1.5 : 1) * lvMix(s, i, 1.4, 1, 0.85));
        const ii = s.items.findIndex(it => Math.hypot(it.x - c.x, it.y - c.y) < 1.4);
        if (ii >= 0 && c.stun <= now) {
          const it = s.items.splice(ii, 1)[0];
          if (it.t === 'bomb') { splat(g, i, c.x, c.y, 5); fx(s, 'boom'); }
          else if (it.t === 'big') { c.big = now + 5000; fx(s, 'up'); }
          else { c.fast = now + 5000; fx(s, 'up'); }
        }
      });
      // les peintres se bousculent
      for (let a = 0; a < s.ch.length; a++) for (let b = a + 1; b < s.ch.length; b++) {
        const A = s.ch[a], B = s.ch[b], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy);
        if (d > 0 && d < 2 * R) {
          const push = (2 * R - d) / 2, nx = dx / d * push, ny = dy / d * push;
          if (free(s, A.x - nx, A.y - ny, R)) { A.x -= nx; A.y -= ny; }
          if (free(s, B.x + nx, B.y + ny, R)) { B.x += nx; B.y += ny; }
        }
      }
      // boules de peinture
      for (let k = s.shots.length - 1; k >= 0; k--) {
        const b = s.shots[k]; let done = false;
        for (let sub = 0; sub < 3 && !done; sub++) {
          b.x += b.vx * dt / 3; b.y += b.vy * dt / 3; b.d += SHOT_V * dt / 3;
          splat(g, b.p, b.x, b.y, 0.7);
          const hit = s.ch.findIndex((o, j) => j !== b.p && o.stun <= now && Math.hypot(o.x - b.x, o.y - b.y) < R + 0.45);
          if (hit >= 0) {
            const o = s.ch[hit]; o.stun = now + STUN; o.vx = b.vx * 0.25; o.vy = b.vy * 0.25;
            splat(g, b.p, o.x, o.y, SPLASH); fx(s, 'bad'); done = true;
          } else if (at(s, b.x, b.y) === '#' || b.d >= SHOT_RANGE) {
            splat(g, b.p, b.x - b.vx / SHOT_V * 0.5, b.y - b.vy / SHOT_V * 0.5, SPLASH); done = true;
          }
        }
        if (done) s.shots.splice(k, 1);
      }
      // bonus
      if (now >= s.nextItem && s.items.length < 3) {
        for (let t = 0; t < 20; t++) {
          const x = 3 + Math.random() * (G - 6), y = 3 + Math.random() * (G - 6);
          if (free(s, x, y, 1.2) && s.ch.every(c => Math.hypot(c.x - x, c.y - y) > 5)) { s.items.push({ x, y, t: U.choice(['bomb', 'bomb', 'big', 'fast']), at: now }); break; }
        }
        s.nextItem = now + 4500 + Math.random() * 3500;
      }
      s.grid = g.join('');
      s.cnt = counts(s);
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '🎨 ' + MAPS[s.map].name + ' · Prêts ? <b>' + s.cd + '</b>';
      const t = Math.max(0, Math.ceil((s.endAt - s.now) / 1000));
      return (s.rush ? '🔥 Sprint final ! ' : '⏱️ ') + '<b>' + t + ' s</b>';
    },
    render(root, s, v) {
      root._s = s; root._v = v; root._st = performance.now();
      const humans = v.me.filter(i => !s.players[i].bot);
      const key = s.gameNo + '|' + humans.join(',') + '|' + s.map;
      if (root._key === key) return;
      root._key = key; root.innerHTML = '';
      if (root.parentElement) root.parentElement.classList.add('pa-screen');
      const C = 16, cv = U.h('canvas.py-cv.pa-cv', { width: G * C, height: G * C });
      const bar = U.h('div.pa-bar'), count = U.h('div.db-count.hidden');
      const mid = U.h('div.pa-mid', null, cv, count);
      const inks = {};
      const pad = (p, flip) => {
        const pl = s.players[p];
        const ink = U.h('i'), shot = U.h('button.pa-shoot', { style: { '--pc': pl.color } }, U.h('span', null, '🎯'), U.h('small', null, 'Tirer'), U.h('div.pa-ink', null, ink));
        shot.addEventListener('pointerdown', e => { e.preventDefault(); root._v.send(p, { shoot: 1 }); shot.classList.add('on'); });
        ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => shot.addEventListener(ev, () => shot.classList.remove('on')));
        inks[p] = { ink, shot };
        return U.h('div.pa-pad', { style: { '--pc': pl.color } }, makeJoystick(pl.color, vec => root._v.send(p, { mv: vec }), flip), U.h('div.pa-side', null, U.h('div.pa-av', null, pl.avatar), shot));
      };
      if (humans.length >= 2) {
        root.append(bar, partyLayout(humans, mid, p => pad(p, humans.indexOf(p) % 2 === 1)));
      } else {
        root.append(bar, mid);
        if (humans.length) root.append(pad(humans[0], false));
      }
      // clavier (ordinateur) : flèches/ZQSD + espace
      if (window.__paKey) { document.removeEventListener('keydown', window.__paKey); document.removeEventListener('keyup', window.__paKey); }
      if (humans.length) {
        const keys = {}, p = humans[0];
        window.__paKey = e => {
          if (!root.isConnected) return;
          if (e.type === 'keydown' && e.key === ' ') { e.preventDefault(); if (!e.repeat) root._v.send(p, { shoot: 1 }); return; }
          if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'z', 'q', 's', 'd', 'w', 'a'].includes(e.key)) return;
          e.preventDefault(); if (e.repeat) return;
          if (e.type === 'keydown') keys[e.key] = 1; else delete keys[e.key];
          const x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.q || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.z || keys.w ? 1 : 0), n = Math.hypot(x, y) || 1;
          root._v.send(p, { mv: [x / n, y / n] });
        };
        document.addEventListener('keydown', window.__paKey); document.addEventListener('keyup', window.__paKey);
      }
      // calque de peinture (redessiné quand la grille change)
      const layer = document.createElement('canvas'); layer.width = cv.width; layer.height = cv.height;
      const lg = layer.getContext('2d');
      let lastGrid = '';
      const drawLayer = st => {
        lg.fillStyle = '#fbf5ea'; lg.fillRect(0, 0, layer.width, layer.height);
        lg.strokeStyle = '#00000010'; lg.lineWidth = 1;
        for (let k = 0; k <= G; k += 3) { lg.beginPath(); lg.moveTo(k * C, 0); lg.lineTo(k * C, G * C); lg.moveTo(0, k * C); lg.lineTo(G * C, k * C); lg.stroke(); }
        for (let p = 0; p < st.players.length; p++) {
          lg.fillStyle = st.players[p].color; lg.beginPath();
          const ch = String(p);
          for (let i = 0; i < G * G; i++) if (st.grid[i] === ch) { const x = (i % G) * C + C / 2, y = ((i / G) | 0) * C + C / 2; lg.moveTo(x + C * 0.78, y); lg.arc(x, y, C * 0.78, 0, 7); }
          lg.fill();
        }
        // obstacles en relief
        MAPS[st.map].rects.forEach(([x, y, w, h]) => {
          lg.fillStyle = '#0003'; lg.fillRect(x * C + 4, y * C + 6, w * C, h * C);
          lg.fillStyle = '#5b4b8a'; lg.fillRect(x * C, y * C, w * C, h * C);
          lg.fillStyle = '#7d6bb3'; lg.fillRect(x * C, y * C, w * C, h * C - 6);
          lg.fillStyle = '#ffffff22'; lg.fillRect(x * C, y * C, w * C, 4);
        });
        lastGrid = st.grid;
      };
      const ctx = cv.getContext('2d'), rp = {};
      const emo = (t, x, y, sz) => { ctx.font = Math.floor(sz) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); };
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        const st = root._s, vv = root._v, now = vv.now(), t = performance.now() / 1000;
        const dt = st.over ? 0 : Math.min(0.08, (performance.now() - root._st) / 1000);
        if (st.grid !== lastGrid) drawLayer(st);
        ctx.drawImage(layer, 0, 0);
        st.items.forEach(it => {
          const bob = Math.sin(t * 4 + it.x) * 3;
          ctx.beginPath(); ctx.arc(it.x * C, it.y * C + 6, C * 0.7, 0, 7); ctx.fillStyle = '#0002'; ctx.fill();
          ctx.beginPath(); ctx.arc(it.x * C, it.y * C + bob, C * 0.95, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; ctx.stroke();
          emo(ITEMS[it.t], it.x * C, it.y * C + bob + 1, C * 1.2);
        });
        st.shots.forEach(b => {
          const x = (b.x + b.vx * dt) * C, y = (b.y + b.vy * dt) * C, col = st.players[b.p].color;
          ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.arc(x - b.vx / SHOT_V * C * 0.8, y - b.vy / SHOT_V * C * 0.8, C * 0.35, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
          ctx.beginPath(); ctx.arc(x, y, C * 0.5, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke();
        });
        st.ch.forEach((c, i) => {
          const tx = c.x + c.vx * dt, ty = c.y + c.vy * dt, q = rp[i] || (rp[i] = { x: tx, y: ty });
          q.x += (tx - q.x) * 0.5; q.y += (ty - q.y) * 0.5;
          const X = q.x * C, Y = q.y * C, col = st.players[i].color, sp = Math.hypot(c.vx, c.vy);
          const big = c.big > now, fast = c.fast > now, stun = c.stun > now;
          if (fast && sp > 1) { ctx.globalAlpha = 0.3; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.arc(X - c.vx * k * 0.035 * C, Y - c.vy * k * 0.035 * C, C * R * (1 - k * 0.15), 0, 7); ctx.fillStyle = col; ctx.fill(); } ctx.globalAlpha = 1; }
          if (big) { ctx.beginPath(); ctx.arc(X, Y, C * BIG, 0, 7); ctx.strokeStyle = col; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(t * 10); ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
          ctx.beginPath(); ctx.ellipse(X, Y + C * 0.7, C * 0.8, C * 0.3, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
          // pistolet / rouleau dans la direction visée
          const ax = Math.cos(c.ang), ay = Math.sin(c.ang);
          ctx.lineCap = 'round'; ctx.lineWidth = C * 0.45; ctx.strokeStyle = '#333';
          ctx.beginPath(); ctx.moveTo(X + ax * C * 0.5, Y + ay * C * 0.5); ctx.lineTo(X + ax * C * 1.35, Y + ay * C * 1.35); ctx.stroke();
          ctx.lineWidth = C * 0.28; ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X + ax * C * 1.1, Y + ay * C * 1.1); ctx.lineTo(X + ax * C * 1.4, Y + ay * C * 1.4); ctx.stroke(); ctx.lineCap = 'butt';
          const bob = sp > 1 ? Math.sin(t * 18 + i) * 1.5 : 0;
          ctx.beginPath(); ctx.arc(X, Y + bob, C * R * 1.15, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
          emo(st.players[i].avatar, X, Y + bob + 1, C * 1.3);
          if (stun) { for (let k = 0; k < 3; k++) { const a = t * 6 + k * 2.1; emo('💫', X + Math.cos(a) * C, Y - C * 1.1 + Math.sin(a) * C * 0.35, C * 0.8); } }
          if (humans.includes(i) && humans.length === 1 && !st.over) { ctx.beginPath(); ctx.moveTo(X, Y - C * 1.9 + bob); ctx.lineTo(X - 6, Y - C * 2.5 + bob); ctx.lineTo(X + 6, Y - C * 2.5 + bob); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); }
        });
        // jauges d'encre et barre des scores
        humans.forEach(p => { const c = st.ch[p], e = inks[p]; if (!c || !e) return; e.ink.style.width = Math.round(c.ink) + '%'; e.shot.classList.toggle('empty', c.ink < SHOT_COST); });
        const tot = st.cnt.reduce((a, b) => a + b, 0) || 1;
        if (bar._sig !== st.cnt.join()) {
          bar._sig = st.cnt.join(); bar.innerHTML = '';
          st.players.forEach((pl, i) => bar.append(U.h('div.pa-seg', { style: { background: pl.color, flexGrow: String(Math.max(0.001, st.cnt[i] / tot)) } }, st.cnt[i] / st.paintable > 0.07 ? pl.avatar + ' ' + pct(st, i) + '%' : '')));
          const blank = st.paintable - tot; if (blank > 0) bar.append(U.h('div.pa-seg.blank', { style: { flexGrow: String(blank / tot) } }));
        }
        count.textContent = st.cd > 0 ? String(st.cd) : ''; count.classList.toggle('hidden', !(st.cd > 0));
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    },
  });
})();
