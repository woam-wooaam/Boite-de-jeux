/* Snake — 1 à 4 serpents sur le même terrain */
'use strict';
(function () {
  const D = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const OPP = { U: 'D', D: 'U', L: 'R', R: 'L' };
  const CW = { U: 'R', R: 'D', D: 'L', L: 'U' }, CCW = { U: 'L', L: 'D', D: 'R', R: 'U' };
  const FOODS = ['🍎', '🍓', '🍒', '🍌', '🍇', '🍉'];

  function occupied(s) {
    const o = new Set();
    s.snakes.forEach(sn => { if (sn.alive) sn.body.forEach(([x, y]) => o.add(x + ',' + y)); });
    return o;
  }
  function spawnFood(s) {
    const o = occupied(s); s.foods.forEach(f => { if (f) o.add(f[0] + ',' + f[1]); });
    for (let t = 0; t < 2000; t++) {
      const x = U.rnd(s.W), y = U.rnd(s.H);
      if (!o.has(x + ',' + y)) return [x, y, U.rnd(FOODS.length)];
    }
    return null;
  }
  function nextPos(s, [x, y], d) {
    let nx = x + D[d][0], ny = y + D[d][1];
    if (s.wrap) { nx = (nx + s.W) % s.W; ny = (ny + s.H) % s.H; }
    return [nx, ny];
  }
  function inside(s, [x, y]) { return x >= 0 && y >= 0 && x < s.W && y < s.H; }

  function flood(s, start, occ, limit) {
    const seen = new Set([start.join(',')]); const q = [start]; let n = 0;
    while (q.length && n < limit) {
      const c = q.shift(); n++;
      for (const d of 'UDLR') {
        const p = nextPos(s, c, d), k = p.join(',');
        if (!inside(s, p) || occ.has(k) || seen.has(k)) continue;
        seen.add(k); q.push(p);
      }
    }
    return n;
  }

  function botDir(s, i) {
    const sn = s.snakes[i];
    const occ = occupied(s);
    // la queue va bouger
    s.snakes.forEach(o => { if (o.alive && !o.grow) { const t = o.body[o.body.length - 1]; occ.delete(t[0] + ',' + t[1]); } });
    let best = sn.dir, bestSc = -1e9;
    for (const d of 'UDLR') {
      if (d === OPP[sn.dir]) continue;
      const p = nextPos(s, sn.body[0], d), k = p.join(',');
      let sc;
      if (!inside(s, p) || occ.has(k)) sc = -1e6;
      else {
        // éviter les têtes adverses
        let danger = 0;
        s.snakes.forEach((o, j) => { if (j !== i && o.alive) for (const dd of 'UDLR') if (nextPos(s, o.body[0], dd).join(',') === k) danger = 1; });
        occ.add(k);
        const area = flood(s, p, occ, 80);
        occ.delete(k);
        let dist = 99;
        s.foods.forEach(f => { if (!f) return; const dd = Math.abs(f[0] - p[0]) + Math.abs(f[1] - p[1]); if (dd < dist) dist = dd; });
        sc = (area >= Math.min(sn.body.length + 3, 60) ? 1000 : area * 10) - dist * 3 - danger * 300 + Math.random();
        if (lvRob(s, i) === '1' && Math.random() < 0.15) sc += Math.random() * 40;
      }
      if (sc > bestSc) { bestSc = sc; best = d; }
    }
    return best;
  }

  function step(s) {
    const np = s.snakes.length;
    // directions
    s.snakes.forEach((sn, i) => {
      if (!sn.alive) return;
      if (s.players[i].bot) sn.dir = botDir(s, i);
      else {
        while (sn.queue.length) { const d = sn.queue.shift(); if (d !== OPP[sn.dir] && d !== sn.dir) { sn.dir = d; break; } }
      }
    });
    const heads = s.snakes.map(sn => sn.alive ? nextPos(s, sn.body[0], sn.dir) : null);
    const eats = heads.map(h => h ? s.foods.findIndex(f => f[0] === h[0] && f[1] === h[1]) : -1);
    // corps après déplacement des queues
    const occ = new Map();
    s.snakes.forEach((sn, i) => {
      if (!sn.alive) return;
      const keep = (sn.grow > 0 || eats[i] >= 0) ? sn.body.length : sn.body.length - 1;
      for (let k = 0; k < keep; k++) occ.set(sn.body[k][0] + ',' + sn.body[k][1], i);
    });
    const dead = [];
    heads.forEach((h, i) => {
      if (!h) return;
      const k = h.join(',');
      if (!inside(s, h) || occ.has(k)) dead.push(i);
      else heads.forEach((h2, j) => { if (j !== i && h2 && h2[0] === h[0] && h2[1] === h[1]) dead.push(i); });
    });
    // devant un obstacle, un joueur a un petit instant pour tourner au lieu de se cogner aussitôt (plus long en « facile », rien en « difficile »)
    const wait = i => { const sn = s.snakes[i], m = lvMix(s, i, 6, 2, 0); if (s.players[i].bot || (sn.brk || 0) >= m) return false; sn.brk = (sn.brk || 0) + 1; return true; };
    s.snakes.forEach((sn, i) => {
      if (!sn.alive) return;
      if (dead.includes(i) && wait(i)) return;
      if (dead.includes(i)) { sn.alive = false; sn.deadAt = s.steps; s.players[i].out = true; fx(s, 'boom'); return; }
      sn.brk = 0; sn.body.unshift(heads[i]);
      if (eats[i] >= 0) { sn.grow += 2; sn.score++; fx(s, 'eat'); s.foods[eats[i]] = null; }
      if (sn.grow > 0) sn.grow--; else sn.body.pop();
    });
    s.foods = s.foods.map(f => f || spawnFood(s)).filter(Boolean);
    s.steps++;
    if (s.solo && s.snakes[0].score && s.snakes[0].score % 5 === 0 && eats[0] >= 0) s.stepMs = Math.max(65, s.stepMs - 8);
    const alive = s.snakes.map((sn, i) => sn.alive ? i : -1).filter(i => i >= 0);
    if (s.solo) {
      if (!alive.length) { s.over = true; s.winners = []; s.msg = 'Score : <b>' + s.snakes[0].score + '</b> 🍎 · longueur ' + s.snakes[0].body.length; }
    } else if (alive.length <= 1) {
      s.over = true;
      if (alive.length === 1) s.winners = alive;
      else {
        // tous morts en même temps : meilleur score parmi les derniers
        const last = s.snakes.map((sn, i) => i).filter(i => s.snakes[i].deadAt === s.steps - 1);
        const best = Math.max(...last.map(i => s.snakes[i].score));
        const w = last.filter(i => s.snakes[i].score === best);
        if (w.length === 1) s.winners = w; else s.draw = true;
      }
    }
    void np;
  }

  /* Jardin : pelouse en damier, haie tout autour (une demi-case de marge), gros serpents avec tête, yeux et langue */
  let garden = null;
  function bg(W, H, cs) {
    const key = W + 'x' + H + 'x' + cs; if (garden && garden.key === key) return garden.cv;
    const cv = document.createElement('canvas'), m = cs * 0.5; cv.width = (W + 1) * cs; cv.height = (H + 1) * cs;
    const c = cv.getContext('2d'), rnd = (k => () => (k = (k * 16807) % 2147483647) / 2147483647)(77);
    c.fillStyle = '#a4d65e'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#97cc51';
    for (let y = 0; y < H; y++) for (let x = (y % 2); x < W; x += 2) c.fillRect(m + x * cs, m + y * cs, cs, cs);
    for (let k = 0; k < 9; k++) {                                       // pâquerettes
      const x = m + (1 + rnd() * (W - 2)) * cs, y = m + (1 + rnd() * (H - 2)) * cs, r = cs * 0.09;
      c.fillStyle = '#ffffffcc'; for (let a = 0; a < 5; a++) { c.beginPath(); c.arc(x + Math.cos(a * 1.257) * r * 1.5, y + Math.sin(a * 1.257) * r * 1.5, r, 0, 7); c.fill(); }
      c.fillStyle = '#ffd447'; c.beginPath(); c.arc(x, y, r * 0.9, 0, 7); c.fill();
    }
    const ball = (x, y) => { c.fillStyle = '#2f7a2f'; c.beginPath(); c.arc(x, y, cs * 0.46, 0, 7); c.fill(); c.fillStyle = '#4fa648'; c.beginPath(); c.arc(x - cs * 0.1, y - cs * 0.13, cs * 0.17, 0, 7); c.fill(); };
    for (let x = 0; x <= W + 1; x += 0.8) { ball(x * cs, cs * 0.05); ball(x * cs, cv.height - cs * 0.05); }
    for (let y = 0; y <= H + 1; y += 0.8) { ball(cs * 0.05, y * cs); ball(cv.width - cs * 0.05, y * cs); }
    garden = { key, cv }; return cv;
  }
  const ANG = { R: 0, D: Math.PI / 2, L: Math.PI, U: -Math.PI / 2 };
  function draw(cv, s) {
    const ctx = cv.getContext('2d'), cs = cv.width / (s.W + 1), X = x => (x + 1) * cs, Y = y => (y + 1) * cs;   // centre d'une case
    ctx.drawImage(bg(s.W, s.H, cs), 0, 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineCap = ctx.lineJoin = 'round';
    s.foods.forEach(f => {
      ctx.fillStyle = '#2d5a1b44'; ctx.beginPath(); ctx.ellipse(X(f[0]), Y(f[1]) + cs * 0.5, cs * 0.42, cs * 0.14, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = Math.floor(cs * 1.1) + 'px sans-serif'; ctx.fillText(FOODS[f[2] || 0], X(f[0]), Y(f[1]) + cs * 0.04);
    });
    const order = s.snakes.map((_, i) => i).sort((a, b) => s.snakes[a].alive - s.snakes[b].alive);   // les vivants par-dessus
    order.forEach(i => {
      const sn = s.snakes[i], col = s.players[i].color, path = new Path2D();
      ctx.globalAlpha = sn.alive ? 1 : 0.32;
      sn.body.forEach(([x, y], k) => { const p = sn.body[k - 1]; if (k && Math.abs(p[0] - x) + Math.abs(p[1] - y) === 1) path.lineTo(X(x), Y(y)); else { path.moveTo(X(x), Y(y)); path.lineTo(X(x) + 0.01, Y(y)); } });
      ctx.save(); ctx.translate(0, cs * 0.13); ctx.strokeStyle = '#2d5a1b55'; ctx.lineWidth = cs * 0.86; ctx.stroke(path); ctx.restore();
      ctx.strokeStyle = shade(col, -55); ctx.lineWidth = cs * 0.9; ctx.stroke(path);
      ctx.strokeStyle = col; ctx.lineWidth = cs * 0.72; ctx.stroke(path);
      ctx.fillStyle = '#ffffff88'; sn.body.forEach(([x, y], k) => { if (k) { ctx.beginPath(); ctx.arc(X(x), Y(y), cs * 0.11, 0, 7); ctx.fill(); } });
      const [hx, hy] = sn.body[0];
      ctx.save(); ctx.translate(X(hx), Y(hy)); ctx.rotate(ANG[sn.dir] || 0);
      if (sn.alive && s.steps % 6 < 3) { ctx.strokeStyle = '#d6223a'; ctx.lineWidth = cs * 0.09; ctx.beginPath(); ctx.moveTo(cs * 0.5, 0); ctx.lineTo(cs * 0.86, 0); ctx.lineTo(cs * 1.0, -cs * 0.13); ctx.moveTo(cs * 0.86, 0); ctx.lineTo(cs * 1.0, cs * 0.13); ctx.stroke(); }
      ctx.fillStyle = col; ctx.strokeStyle = shade(col, -55); ctx.lineWidth = cs * 0.09; ctx.beginPath(); ctx.ellipse(cs * 0.08, 0, cs * 0.62, cs * 0.55, 0, 0, 7); ctx.fill(); ctx.stroke();
      [-1, 1].forEach(k => {
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cs * 0.16, k * cs * 0.27, cs * 0.22, 0, 7); ctx.fill();
        if (sn.alive) { ctx.fillStyle = '#1d1d24'; ctx.beginPath(); ctx.arc(cs * 0.23, k * cs * 0.27, cs * 0.115, 0, 7); ctx.fill(); }
        else { ctx.strokeStyle = '#1d1d24'; ctx.lineWidth = cs * 0.07; ctx.beginPath(); ctx.moveTo(cs * 0.06, k * cs * 0.27 - cs * 0.1); ctx.lineTo(cs * 0.26, k * cs * 0.27 + cs * 0.1); ctx.moveTo(cs * 0.26, k * cs * 0.27 - cs * 0.1); ctx.lineTo(cs * 0.06, k * cs * 0.27 + cs * 0.1); ctx.stroke(); }
      });
      ctx.restore(); ctx.globalAlpha = 1;
      if (s.cd > 0) {      // avant le départ : l'avatar au-dessus de chaque serpent, pour savoir qui est qui
        const y = Y(hy) + (hy > 3 ? -1.5 : 1.5) * cs;
        ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = cs * 0.12; ctx.beginPath(); ctx.arc(X(hx), y, cs * 0.8, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#000'; ctx.font = Math.floor(cs * 1.1) + 'px sans-serif'; ctx.fillText(s.players[i].avatar, X(hx), y + cs * 0.06);
      }
    });
  }
  /* Flèches façon clavier : on touche (ou on glisse vers) une flèche, le serpent part de ce côté de l'écran.
     Le doigt n'a pas besoin d'être pile dessus : c'est la flèche la plus proche qui compte. */
  function arrows(onDir, col, av) {
    const B = ['U', 'L', 'D', 'R'].map(d => U.h('b.' + d, { 'data-d': d }, U.h('i'))), el = U.h('div.sn-arr', { role: 'group', 'aria-label': 'Flèches', style: { '--pc': col } }, B, av ? U.h('span', null, av) : null);
    let id = null, last = null;
    const mv = e => {
      let b = null, bd = 1e9; B.forEach(q => { const r = q.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < bd) { bd = d; b = q; } });
      if (b === last) return; if (last) last.classList.remove('on'); last = b; b.classList.add('on'); vibrate(8); onDir(b.dataset.d);
    };
    const up = e => { if (e.pointerId !== id) return; id = null; if (last) last.classList.remove('on'); last = null; };
    el.addEventListener('pointerdown', e => { e.preventDefault(); if (last) last.classList.remove('on'); id = e.pointerId; last = null; try { el.setPointerCapture(id); } catch (er) { } mv(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return el;
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = v => U.clamp(v + amt, 0, 255);
    return 'rgb(' + c(n >> 16) + ',' + c((n >> 8) & 255) + ',' + c(n & 255) + ')';
  }

  registerGame({
    id: 'snake', fit: '.sn-wrap', name: 'Snake', emoji: '🐍', color: '#2ec4b6',
    tag: 'Mange, grandis, survis !', seats: { min: 1, max: 4 },
    options: [
      { key: 'speed', label: 'Vitesse', choices: [['200', 'Tortue'], ['150', 'Normal'], ['100', 'Fusée']], def: '150' },
      { key: 'wrap', label: 'Bords', choices: [['0', 'Murs'], ['1', 'Passe-muraille']], def: '0' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Distraits'], ['2', 'Malins']], def: '2' },
    ],
    rules: '<p>Dirige ton serpent pour manger les fruits 🍎 et grandir.</p><p>Ne touche ni les murs, ni ton corps, ni les autres serpents !</p><p>Seul : fais le plus gros score. À plusieurs : le dernier serpent en vie gagne.</p><p>Contrôles : touche une flèche et ton serpent part de ce côté de l\'écran. Tu peux aussi glisser le doigt sur le terrain. À plusieurs sur un téléphone, chacun a ses flèches. Devant un mur, tu as un petit instant pour tourner.</p>',
    init(players, o, now) {
      const np = players.length, solo = np === 1;
      const W = solo ? 15 : 18, H = W;
      const starts = solo ? [[[6, 9], [5, 9], [4, 9]], 'R'] : null;
      const S = [
        [[[4, H - 4], [3, H - 4], [2, H - 4]], 'R'],
        [[[W - 5, 3], [W - 4, 3], [W - 3, 3]], 'L'],
        [[[3, 4], [3, 3], [3, 2]], 'D'],
        [[[W - 4, H - 5], [W - 4, H - 4], [W - 4, H - 3]], 'U'],
      ];
      const snakes = players.map((p, i) => {
        const [body, dir] = solo ? starts : S[i];
        return { body: body.map(c => c.slice()), dir, queue: [], alive: true, score: 0, grow: 0 };
      });
      const s = { players, W, H, snakes, foods: [], wrap: o.wrap === '1', stepMs: +o.speed || 150, lvl: o.lvl || '2', next: now + 3200, startAt: now + 3200, cd: 4, steps: 0, solo, over: false };
      for (let i = 0; i < Math.max(2, np + 1); i++) { const f = spawnFood(s); if (f) s.foods.push(f); }
      return s;
    },
    score: (s, p) => s.snakes[p].score,
    active: s => s.snakes.map((sn, i) => sn.alive ? i : -1).filter(i => i >= 0),
    act(s, p, a) {
      const sn = s.snakes[p]; if (!sn || !sn.alive || !a) return false;
      const last = sn.queue.length ? sn.queue[sn.queue.length - 1] : sn.dir;
      let d = a.d;
      if (a.turn) d = a.turn > 0 ? CW[last] : CCW[last];
      if (!D[d] || d === last || d === OPP[last]) return false;
      if (sn.queue.length < 3) sn.queue.push(d);
      return false; // pas besoin de rediffuser : visible au prochain pas
    },
    tick(s, now) {
      if (now < s.startAt) {
        const cd = Math.ceil((s.startAt - now) / 1000);
        if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; }
        return false;
      }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      if (now < s.next) return false;
      s.next = Math.max(s.next + s.stepMs, now + s.stepMs * 0.5);
      step(s);
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      const key = s.gameNo + '|' + humans.join(','); root._v = v;
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const cv = U.h('canvas.sn-cv', { width: (s.W + 1) * 40, height: (s.H + 1) * 40 });
        const wrap = U.h('div.sn-wrap', null, cv);
        root._cv = cv; root._count = U.h('div.db-count.hidden');
        wrap.append(root._count);
        if (humans.length >= 2) {
          // des flèches par joueur, en haut et en bas ; elles montrent toujours le vrai côté de l'écran
          const top = U.h('div.sn-pads.top'), bot = U.h('div.sn-pads.bottom');
          humans.forEach((p, k) => (humans.length === 2 ? (k ? top : bot) : (k === 1 || k === 2 ? top : bot)).append(arrows(d => root._v.send(p, { d }), s.players[p].color, s.players[p].avatar)));
          root.append(top, wrap, bot);
        } else {
          root.append(wrap);
          const me = humans[0];
          if (me != null) {
            let sx = 0, sy = 0;
            wrap.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
            wrap.addEventListener('pointermove', e => {
              if (!(e.buttons & 1) && e.pointerType === 'mouse') return;
              const dx = e.clientX - sx, dy = e.clientY - sy;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 16) return;
              v.send(me, { d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U') });
              sx = e.clientX; sy = e.clientY;
            });
            wrap.style.touchAction = 'none';
            root.append(arrows(d => root._v.send(me, { d }), s.players[me].color));
            const kmap = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', z: 'U', s: 'D', q: 'L', d: 'R', w: 'U', a: 'L' };
            if (window.__snKey) document.removeEventListener('keydown', window.__snKey);
            window.__snKey = e => { if (kmap[e.key] && root.isConnected) { e.preventDefault(); v.send(me, { d: kmap[e.key] }); } };
            document.addEventListener('keydown', window.__snKey);
          }
        }
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
      draw(root._cv, s);
    },
  });
})();
