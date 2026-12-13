/* Chefs en folie (façon Overcooked) — 1 à 4 cuisiniers en équipe.
   Déplacement libre au joystick, ✋ prendre/poser, 🔪 maintenir pour couper/laver/éteindre, 💨 sprint.
   3 cuisines : Bistrot (salades, burgers), Restaurant (soupes + vaisselle + feu), Cuisine coupée (passe-plats).
   Le rendu et les commandes tactiles sont dans cuisine-ui.js. */
'use strict';
(function () {
  const LEVELS = {
    bistrot: {
      name: 'Bistrot', emo: '🥗', recipes: ['verte', 'salade', 'burger', 'complet'], plates: Infinity, fire: false,
      map: [
        '#TLPV##WW####',
        '#...........#',
        'C...##.##...S',
        'C...........S',
        '#...##.##...#',
        'D...........X',
        '#############',
      ], spawn: [[1, 2], [1, 10], [5, 2], [5, 10]],
    },
    resto: {
      name: 'Restaurant', emo: '🍲', recipes: ['salade', 'soupe_tomate', 'soupe_oignon', 'burger'], plates: 4, fire: true,
      map: [
        '#TOPV#WWR#EE#',
        '#...........D',
        'M...##.##...S',
        'M...........S',
        'C...##.##...#',
        'C...........X',
        '######Z#L####',
      ], spawn: [[1, 2], [1, 10], [5, 2], [5, 10]],
    },
    coupee: {
      name: 'Cuisine coupée', emo: '🔀', recipes: ['salade', 'complet', 'soupe_oignon', 'burger'], plates: Infinity, fire: true,
      map: [
        '#TLO##=##WWD#',
        '#.....#.....#',
        'C.....#.....S',
        'C.....#.....S',
        '#.....#.....M',
        '#...........#',
        '#V#P#X#Z#####',
      ], spawn: [[2, 2], [2, 9], [4, 3], [4, 9]],
    },
  };
  // Versus : chaque équipe a sa moitié de cuisine (la moitié droite est le miroir de la gauche)
  const VS_HALF = {
    bistrot: ['#TLPV#W#', '#......#', 'C..##..#', 'C......S', '#..##..S', 'D......X', '########'],
    resto: ['#TOPVWR#', '#......E', 'M...#..S', 'M......S', 'C..#...#', 'C......X', '###Z#D##'],
    coupee: ['#TLO=WD#', '#...=..#', 'C...=..S', 'C......S', '#...=..M', '#...=..#', '#V#P#XZ#'],
  };
  const VS_SPAWN = [[2, 2], [4, 2]];
  const VSMAP = {};
  Object.keys(VS_HALF).forEach(k => { VSMAP[k] = VS_HALF[k].map(r => r + '=' + r.split('').reverse().join('')); });
  const TEAM = [{ name: 'Équipe Rouge', emo: '🔴', col: '#ff4d6d' }, { name: 'Équipe Bleue', emo: '🔵', col: '#3a86ff' }];   // = couleurs des joueurs 1 et 2
  const CRATE = { T: 'tomate', L: 'laitue', P: 'pain', V: 'viande', O: 'oignon' };
  const EMO = { tomate: ['🍅', '🍅'], laitue: ['🥬', '🥗'], pain: ['🍞'], viande: ['🥩', '', '🍖', '⬛'], oignon: ['🧅', '🧅'], soupe_tomate: ['🍅'], soupe_oignon: ['🧅'] };
  const VALID = ['tomate1', 'laitue1', 'pain0', 'viande2'];
  const RECIPES = {
    verte: { name: 'Salade verte', emo: '🥬', items: ['laitue1'], pts: 10 },
    salade: { name: 'Salade', emo: '🥗', items: ['laitue1', 'tomate1'], pts: 20 },
    burger: { name: 'Burger', emo: '🍔', items: ['pain0', 'viande2'], pts: 25 },
    complet: { name: 'Burger complet', emo: '🍔', items: ['laitue1', 'pain0', 'tomate1', 'viande2'], pts: 40 },
    soupe_tomate: { name: 'Soupe de tomate', emo: '🥣', items: ['soupe_tomate'], pts: 30, soup: 'tomate' },
    soupe_oignon: { name: 'Soupe à l\'oignon', emo: '🥣', items: ['soupe_oignon'], pts: 30, soup: 'oignon' },
  };
  const RAD = 0.3, SPEED = 4.3, DASH = 10, CHOP_T = 1.3, WASH_T = 1.5, COOK = 5000, BURN = 14000, SOUP = 9000, SOUP_BURN = 15000, FIRE_AFTER = 5000;
  const DT = 1 / 60, INF = 1e9;

  const lvl = s => LEVELS[s.lv];
  const mapOf = s => s.vs ? VSMAP[s.lv] : LEVELS[s.lv].map;
  const tile = (s, r, c) => { const m = mapOf(s); return (r < 0 || c < 0 || r >= m.length || c >= m[0].length) ? '=' : m[r][c]; };
  const dims = s => [mapOf(s).length, mapOf(s)[0].length];
  const teamOf = (s, p) => s.vs ? p % 2 : 0;
  const teamAt = (s, i) => s.vs ? ((i % dims(s)[1]) < (dims(s)[1] - 1) / 2 ? 0 : 1) : 0;
  const teamSize = (s, k) => s.players.filter((_, p) => teamOf(s, p) === k).length;
  const interactive = ch => ch !== '.' && ch !== '=';
  const ikey = it => it.t + (it.s || 0);
  const sameSet = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
  const finite = s => lvl(s).plates !== Infinity;
  function canAdd(plate, it) {
    if (plate.dirty || it.t === 'plate' || it.t === 'ext') return false;
    if (plate.c.some(k => k.startsWith('soupe'))) return false;
    return VALID.includes(ikey(it)) && !plate.c.includes(ikey(it));
  }
  // en versus, les deux équipes reçoivent la même suite de commandes
  function newOrder(s, tm, now) {
    while (s.oseq.length <= tm.oix) s.oseq.push(U.choice(lvl(s).recipes));
    const k = s.oseq[tm.oix++];
    const life = 60000 + RECIPES[k].items.length * 9000 + (RECIPES[k].soup ? 15000 : 0);
    tm.orders.push({ k, at: now, until: now + life, id: s.oid++ });
  }
  function pop(s, i, txt, col, now) { const [, C] = dims(s); s.pops.push({ x: i % C + 0.5, y: ((i / C) | 0) + 0.2, txt, col, id: s.pid++, at: now }); if (s.pops.length > 6) s.pops.shift(); }

  // ---------- physique ----------
  function collide(s, ch) {
    const r0 = Math.floor(ch.y), c0 = Math.floor(ch.x);
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (tile(s, r, c) === '.') continue;
      const px = U.clamp(ch.x, c, c + 1), py = U.clamp(ch.y, r, r + 1);
      const dx = ch.x - px, dy = ch.y - py, d = Math.hypot(dx, dy);
      if (d < RAD) {
        if (d > 1e-6) { ch.x = px + dx / d * RAD; ch.y = py + dy / d * RAD; }
        else { ch.y = r + (ch.y < r + 0.5 ? -RAD : 1 + RAD); }
      }
    }
  }
  function target(s, ch) {
    const r0 = Math.floor(ch.y), c0 = Math.floor(ch.x), fx_ = Math.cos(ch.ang), fy = Math.sin(ch.ang);
    let best = -1, bs = 1e9;
    for (let r = r0 - 1; r <= r0 + 1; r++) for (let c = c0 - 1; c <= c0 + 1; c++) {
      if (!interactive(tile(s, r, c))) continue;
      const vx = c + 0.5 - ch.x, vy = r + 0.5 - ch.y, d = Math.hypot(vx, vy);
      if (d > 1.3) continue;
      const cos = (vx * fx_ + vy * fy) / (d || 1);
      if (cos < 0.35) continue;
      const sc = d - cos * 0.8;
      if (sc < bs) { bs = sc; best = r * dims(s)[1] + c; }
    }
    return best;
  }
  function physics(s, now) {
    s.chefs.forEach(ch => {
      const k = Math.min(1, 16 * DT);
      ch.vx += (ch.mv[0] * SPEED - ch.vx) * k; ch.vy += (ch.mv[1] * SPEED - ch.vy) * k;
      if (ch.dash > now) { ch.vx = Math.cos(ch.ang) * DASH; ch.vy = Math.sin(ch.ang) * DASH; }
      if (Math.hypot(ch.mv[0], ch.mv[1]) > 0.18) ch.ang = Math.atan2(ch.mv[1], ch.mv[0]);
      ch.x += ch.vx * DT; ch.y += ch.vy * DT;
      collide(s, ch);
    });
    for (let i = 0; i < s.chefs.length; i++) for (let j = i + 1; j < s.chefs.length; j++) {
      const a = s.chefs[i], b = s.chefs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < RAD * 2 && d > 1e-6) { const o = (RAD * 2 - d) / 2; a.x -= dx / d * o; a.y -= dy / d * o; b.x += dx / d * o; b.y += dy / d * o; collide(s, a); collide(s, b); }
    }
    s.chefs.forEach(ch => { ch.tgt = target(s, ch); });
  }

  // ---------- interactions ----------
  function interact(s, p, now) {
    const ch = s.chefs[p], i = ch.tgt; if (i < 0) return false;
    const [, C] = dims(s), t = tile(s, (i / C) | 0, i % C), h = ch.h, tm = s.tm[teamOf(s, p)];
    if (s.fire[i]) { say(tm, '🔥 Éteins le feu avec l\'extincteur 🧯 !', now); return false; }
    const it = s.items[i];
    const ok = snd => { fx(s, snd || 'tap'); return true; };
    if (CRATE[t]) { if (!h) { ch.h = { t: CRATE[t], s: 0 }; return ok(); } return false; }
    if (t === 'D') {
      if (tm.clean <= 0) { say(tm, '🍽️ Plus d\'assiettes propres : lave la vaisselle !', now); fx(s, 'bad'); return false; }
      if (h) { if (canAdd({ c: [] }, h)) { ch.h = { t: 'plate', c: [ikey(h)] }; if (finite(s)) tm.clean--; return ok('good'); } return false; }
      ch.h = { t: 'plate', c: [] }; if (finite(s)) tm.clean--; return ok();
    }
    if (t === 'R') { if (!h && tm.dirty > 0) { tm.dirty--; ch.h = { t: 'plate', c: [], dirty: true }; return ok(); } return false; }
    if (t === 'E') { if (h && h.dirty) { s.sink[i] = s.sink[i] || { n: 0, p: 0 }; s.sink[i].n++; ch.h = null; return ok('splash'); } return false; }
    if (t === 'X') { if (!h || h.t === 'ext') return false; if (h.t === 'plate') h.c = []; else ch.h = null; return ok('down'); }
    if (t === 'W') {
      if (!h || h.t !== 'plate' || h.dirty || !h.c.length) return false;
      const k = tm.orders.findIndex(o => sameSet(RECIPES[o.k].items, h.c));
      if (k < 0) { say(tm, '❌ Aucune commande pour cette assiette', now); fx(s, 'bad'); return true; }
      const o = tm.orders.splice(k, 1)[0], rec = RECIPES[o.k];
      const tip = Math.round(rec.pts * 0.6 * Math.max(0, (o.until - now) / (o.until - o.at)));
      tm.combo++;
      const bonus = tm.combo >= 3 ? 10 : 0;
      tm.score += rec.pts + tip + bonus; tm.served++; ch.h = null;
      pop(s, i, '+' + (rec.pts + tip + bonus), '#2dc653', now);
      say(tm, '🛎️ ' + rec.name + ' ! +' + rec.pts + (tip ? ' · pourboire ' + tip : '') + (bonus ? ' · série ×' + tm.combo : ''), now);
      if (finite(s)) tm.dirtyQ.push(now + 6000);
      fx(s, 'win'); if (tm.orders.length < 2) newOrder(s, tm, now);
      return true;
    }
    if (t === 'M') {
      const pot = s.pots[i];
      if (h && (h.t === 'tomate' || h.t === 'oignon') && h.s === 1 && pot.st === 'idle' && pot.c.length < 3 && (!pot.c.length || pot.c[0] === h.t)) {
        pot.c.push(h.t); ch.h = null;
        if (pot.c.length === 3) { pot.st = 'cook'; pot.t0 = now; }
        return ok('splash');
      }
      if (h && h.t === 'plate' && !h.dirty && !h.c.length && pot.st === 'done') { h.c = ['soupe_' + pot.c[0]]; s.pots[i] = { c: [], st: 'idle' }; return ok('good'); }
      if (!h && pot.st === 'burnt') { s.pots[i] = { c: [], st: 'idle' }; return ok('down'); }
      if (h && h.s === 0 && (h.t === 'tomate' || h.t === 'oignon')) say(tm, '🔪 Coupe d\'abord les légumes sur la planche', now);
      return false;
    }
    // plans de travail, planches, feux, support d'extincteur
    if (!h) { if (!it) return false; ch.h = it; s.items[i] = null; return ok(); }
    if (!it) {
      if (t === 'S' && h.t !== 'viande') return false;
      if (t === 'C' && (h.t === 'plate' || h.t === 'ext')) return false;
      if (t === 'S') h.cookAt = now - (h.s >= 2 ? COOK : (h.cp || 0) * COOK);
      s.items[i] = h; ch.h = null; return ok('move');
    }
    if (h.t === 'plate' && it.t !== 'plate' && canAdd(h, it)) { h.c.push(ikey(it)); s.items[i] = null; return ok('good'); }
    if (it.t === 'plate' && h.t !== 'plate' && canAdd(it, h)) { it.c.push(ikey(h)); ch.h = null; return ok('good'); }
    return false;
  }
  function say(tm, m, now) { tm.msg = m; tm.msgAt = now; }
  function work(s, p, dt, now) {
    const ch = s.chefs[p], i = ch.tgt; ch.working = false;
    if (!ch.use || i < 0) return;
    const [, C] = dims(s), t = tile(s, (i / C) | 0, i % C);
    if (s.fire[i]) {
      if (!ch.h || ch.h.t !== 'ext') return;
      ch.working = true; s.fire[i] -= dt / 1.2;
      if (s.fire[i] <= 0) { delete s.fire[i]; if (s.items[i] && s.items[i].t !== 'ext') s.items[i] = null; if (s.pots[i]) s.pots[i] = { c: [], st: 'idle' }; fx(s, 'good'); pop(s, i, '🧯 Éteint !', '#7ee8fa', now); }
      return;
    }
    if (ch.h) return;
    const it = s.items[i];
    if (t === 'C' && it && it.s === 0 && (it.t === 'tomate' || it.t === 'laitue' || it.t === 'oignon')) {
      ch.working = true; it.p = (it.p || 0) + dt / CHOP_T;
      if (it.p >= 1) { it.s = 1; it.p = 0; fx(s, 'good'); }
      return;
    }
    if (t === 'E' && s.sink[i] && s.sink[i].n > 0) {
      ch.working = true; const sk = s.sink[i]; sk.p += dt / WASH_T;
      if (sk.p >= 1) { sk.p = 0; sk.n--; s.tm[teamAt(s, i)].clean++; fx(s, 'splash'); }
    }
  }

  // ---------- commis robots ----------
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function floorDist(s, r0, c0) {
    const [R, C] = dims(s), d = new Array(R * C).fill(Infinity);
    if (tile(s, r0, c0) !== '.') return d;
    d[r0 * C + c0] = 0; let q = [[r0, c0]];
    while (q.length) { const nq = []; for (const [r, c] of q) for (const [dr, dc] of N4) { const nr = r + dr, nc = c + dc; if (tile(s, nr, nc) !== '.' || d[nr * C + nc] !== Infinity) continue; d[nr * C + nc] = d[r * C + c] + 1; nq.push([nr, nc]); } q = nq; }
    return d;
  }
  function botPlan(s, p) {
    const ch = s.chefs[p], h = ch.h, [R, C] = dims(s), my = teamOf(s, p), tm = s.tm[my];
    const dist = floorDist(s, U.clamp(Math.floor(ch.y), 0, R - 1), U.clamp(Math.floor(ch.x), 0, C - 1));
    const T = i => tile(s, (i / C) | 0, i % C);
    const all = []; for (let i = 0; i < R * C; i++) if (interactive(T(i)) && teamAt(s, i) === my) all.push(i);
    const taken = new Set(s.chefs.filter((c, q) => q !== p && c.plan && teamOf(s, q) === my).map(c => c.plan.i));
    const near = (pred, op) => {
      let best = null, bd = Infinity;
      for (const i of all) {
        if (!pred(i)) continue;
        const r = (i / C) | 0, c = i % C;
        for (const [dr, dc] of N4) { const k = (r + dr) * C + c + dc; if (tile(s, r + dr, c + dc) !== '.') continue; const d = dist[k] + (taken.has(i) ? 6 : 0); if (d < bd) { bd = d; best = { i, op: op || 'a', a: k }; } }
      }
      return best;
    };
    const free = i => T(i) === '#' && !s.items[i] && !s.fire[i];
    const plateAt = i => s.items[i] && s.items[i].t === 'plate' && !s.items[i].dirty ? s.items[i] : null;
    const orders = tm.orders.slice(0, 2).map(o => RECIPES[o.k]);
    const matches = pl => pl.c.length && tm.orders.some(o => sameSet(RECIPES[o.k].items, pl.c));
    const wantsIt = (pl, it) => canAdd(pl, it) && tm.orders.some(o => RECIPES[o.k].items.includes(ikey(it)) && pl.c.every(x => RECIPES[o.k].items.includes(x)));
    const ready = (i) => { const it = s.items[i]; return it && it.t !== 'plate' && it.t !== 'ext' && VALID.includes(ikey(it)); };
    let x;
    if (Object.keys(s.fire).some(i => teamAt(s, +i) === my)) {
      if (h && h.t === 'ext') return near(i => s.fire[i] > 0, 'use');
      if (!h && (x = near(i => s.items[i] && s.items[i].t === 'ext'))) return x;
    }
    if (h) {
      if (h.t === 'ext') return near(i => (T(i) === 'Z' || T(i) === '#') && !s.items[i] && !s.fire[i]);
      if (h.dirty) return near(i => T(i) === 'E');
      if (h.t === 'plate') {
        if (matches(h)) return near(i => T(i) === 'W');
        if (!h.c.length && (x = near(i => s.pots[i] && s.pots[i].st === 'done'))) return x;
        if ((x = near(i => ready(i) && wantsIt(h, s.items[i])))) return x;
        return near(free);
      }
      if (h.s === 3) return near(i => T(i) === 'X');
      if ((h.t === 'tomate' || h.t === 'laitue' || h.t === 'oignon') && h.s === 0) return near(i => T(i) === 'C' && !s.items[i] && !s.fire[i]) || near(free);
      if (h.t === 'viande' && h.s === 0) return near(i => T(i) === 'S' && !s.items[i] && !s.fire[i]) || near(free);
      if ((h.t === 'tomate' || h.t === 'oignon') && h.s === 1 && orders.some(r => r.soup === h.t) && (x = near(i => s.pots[i] && s.pots[i].st === 'idle' && s.pots[i].c.length < 3 && (!s.pots[i].c.length || s.pots[i].c[0] === h.t)))) return x;
      if (VALID.includes(ikey(h)) && (x = near(i => plateAt(i) && wantsIt(plateAt(i), h)))) return x;
      if (h.t === 'oignon' && !orders.some(r => r.soup === 'oignon')) return near(i => T(i) === 'X');
      return near(free);
    }
    if ((x = near(i => plateAt(i) && matches(plateAt(i))))) return x;
    if ((x = near(i => s.pots[i] && s.pots[i].st === 'burnt'))) return x;
    if (orders.some(r => r.soup) && all.some(i => s.pots[i] && s.pots[i].st === 'done') && tm.clean > 0 && (x = near(i => T(i) === 'D'))) return x;
    if ((x = near(i => T(i) === 'C' && s.items[i] && s.items[i].s === 0, 'use'))) return x;
    const potFor = k => all.some(i => s.pots[i] && s.pots[i].st === 'idle' && s.pots[i].c.length < 3 && (!s.pots[i].c.length || s.pots[i].c[0] === k));
    if ((x = near(i => { const it = s.items[i]; return it && (it.t === 'tomate' || it.t === 'oignon') && it.s === 1 && orders.some(r => r.soup === it.t) && potFor(it.t); }))) return x;
    if (finite(s) && tm.clean < 2) {
      if ((x = near(i => s.sink[i] && s.sink[i].n > 0, 'use'))) return x;
      if (tm.dirty > 0 && (x = near(i => T(i) === 'R'))) return x;
    }
    if ((x = near(i => s.items[i] && s.items[i].s === 3))) return x;
    const plates = all.filter(i => plateAt(i));
    if ((x = near(i => ready(i) && plates.some(j => wantsIt(plateAt(j), s.items[i]))))) return x;
    if ((x = near(i => s.items[i] && T(i) === 'S' && s.items[i].s === 2))) return x;
    const freeBoard = all.some(i => T(i) === 'C' && !s.items[i] && !s.fire[i]), freeStove = all.some(i => T(i) === 'S' && !s.items[i] && !s.fire[i]);
    if ((x = near(i => { const it = s.items[i]; return T(i) === '#' && it && it.s === 0 && ((it.t === 'viande' && freeStove) || (['tomate', 'laitue', 'oignon'].includes(it.t) && freeBoard)); }))) return x;
    // ce qui manque pour les commandes
    const want = [];
    const potsUsed = new Set();
    orders.forEach(r => {
      if (!r.soup) { r.items.forEach(k => want.push(k.replace(/\d/, ''))); return; }
      // une marmite déjà commencée pour ce légume ? sinon une marmite vide
      const myPots = Object.keys(s.pots).filter(i => teamAt(s, +i) === my);
      let pk = myPots.find(i => !potsUsed.has(i) && s.pots[i].c[0] === r.soup);
      if (!pk) pk = myPots.find(i => !potsUsed.has(i) && !s.pots[i].c.length);
      if (!pk) return; potsUsed.add(pk);
      const pt = s.pots[pk]; if (pt.st !== 'idle') return;
      for (let k = pt.c.length; k < 3; k++) want.push(r.soup);
    });
    const have = [];
    const count = it => { if (!it || it.t === 'ext') return; if (it.t === 'plate') it.c.forEach(k => have.push(k.replace(/\d/, ''))); else have.push(it.t); };
    s.items.forEach((it, i) => { if (teamAt(s, i) === my) count(it); }); s.chefs.forEach((c, q) => { if (teamOf(s, q) === my) count(c.h); });
    for (const t of have) { const j = want.indexOf(t); if (j >= 0) want.splice(j, 1); }
    const noPlate = !plates.length && !s.chefs.some(c => c.h && c.h.t === 'plate' && !c.h.dirty) && orders.some(r => !r.soup);
    if (noPlate && tm.clean > 0 && (x = near(i => T(i) === 'D'))) return x;
    const waitingRaw = s.items.some((it, i) => it && it.s === 0 && T(i) === '#' && it.t !== 'pain' && teamAt(s, i) === my);
    for (const w of want) {
      if (waitingRaw && ['tomate', 'laitue', 'oignon'].includes(w) && !freeBoard) continue;
      const crate = Object.keys(CRATE).find(k => CRATE[k] === w);
      if (crate && (x = near(i => T(i) === crate))) return x;
    }
    return null;
  }
  function botDrive(s, p, now) {
    const ch = s.chefs[p];
    if (!ch.plan || now >= ch.replan) { ch.plan = botPlan(s, p); ch.replan = now + 400; }
    const P = ch.plan; ch.use = false;
    if (!P) { ch.mv = [0, 0]; return; }
    const [, C] = dims(s), ar = (P.a / C) | 0, ac = P.a % C;
    const cr = Math.floor(ch.y), cc = Math.floor(ch.x);
    if (cr !== ar || cc !== ac || Math.hypot(ac + 0.5 - ch.x, ar + 0.5 - ch.y) > 0.32) {
      const d = floorDist(s, ar, ac);
      let best = null, bd = d[cr * C + cc];
      for (const [dr, dc] of N4) { const k = (cr + dr) * C + cc + dc; if (tile(s, cr + dr, cc + dc) === '.' && d[k] < bd) { bd = d[k]; best = [cr + dr, cc + dc]; } }
      const tx = (best ? best[1] : ac) + 0.5, ty = (best ? best[0] : ar) + 0.5;
      const vx = tx - ch.x, vy = ty - ch.y, n = Math.hypot(vx, vy) || 1;
      ch.mv = [vx / n * 0.8, vy / n * 0.8];
      // bloqué ? petit pas de côté
      if (Math.hypot(ch.x - (ch.lx || 0), ch.y - (ch.ly || 0)) < 0.01) { ch.stuck = (ch.stuck || 0) + 1; if (ch.stuck > 15) { ch.mv = [-vy / n, vx / n]; if (ch.stuck > 30) ch.stuck = 0; } } else ch.stuck = 0;
      ch.lx = ch.x; ch.ly = ch.y;
      return;
    }
    const sr = (P.i / C) | 0, sc = P.i % C;
    const fx_ = sc + 0.5 - ch.x, fy = sr + 0.5 - ch.y, n = Math.hypot(fx_, fy) || 1;
    ch.mv = [0, 0]; ch.ang = Math.atan2(fy, fx_); ch.tgt = target(s, ch);
    if (ch.tgt !== P.i) { ch.mv = [fx_ / n * 0.25, fy / n * 0.25]; return; }
    if (P.op === 'use') { ch.use = true; return; }
    if (now >= (ch.actAt || 0)) { interact(s, p, now); ch.actAt = now + 350; ch.replan = now; }
  }

  registerGame({
    side: (s, p) => s.vs ? p % 2 : 0,
    coop: s => !s.vs,
    id: 'cuisine', name: 'Chefs en folie', emoji: '👩‍🍳', color: '#ff9f1c',
    tag: 'Cuisinez en équipe (façon Overcooked)', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['coop', '🤝 Équipe'], ['vs', '⚔️ Versus']], def: 'coop' },
      { key: 'lv', label: 'Cuisine', choices: [['bistrot', '🥗 Bistrot'], ['resto', '🍲 Restaurant'], ['coupee', '🔀 Coupée']], def: 'bistrot' },
      { key: 'dur', label: 'Durée', choices: [['120', '2 min'], ['180', '3 min'], ['240', '4 min']], def: '180' },
    ],
    rules: '<p>Tout le monde est <b>dans la même équipe</b> : servez un maximum de commandes !</p><p>🕹️ <b>Joystick</b> pour te déplacer · <b>✋</b> prendre / poser · <b>🔪 maintenir</b> pour couper, laver ou éteindre · <b>💨</b> sprint. La case visée est entourée de ta couleur.</p><p>• 🍅🥬🧅 se coupent sur la <b>planche</b>. 🥩 cuit sur le <b>feu</b> puis brûle si on l\'oublie.<br>• 🥣 <b>Soupes</b> : 3 légumes coupés identiques dans la <b>marmite</b>, puis une assiette vide pour servir.<br>• 🍽️ Dresse l\'assiette et apporte-la au <b>passe 🛎️</b>. 3 plats d\'affilée sans rater = bonus.<br>• 🧽 Au Restaurant, les assiettes sales reviennent : lave-les à l\'<b>évier</b>.<br>• 🔥 Un plat brûlé oublié prend feu : prends l\'<b>extincteur 🧯</b> et maintiens 🔪 face au feu.</p><p>Les robots sont des commis qui aident l\'équipe.</p><p>⚔️ <b>Versus</b> (1 contre 1, 2 contre 2) : chaque équipe a sa cuisine et reçoit les mêmes commandes. L\'équipe qui a le plus de points à la fin gagne ! (joueurs 1 et 3 = 🔴, joueurs 2 et 4 = 🔵)</p>',
    init(players, o, now) {
      const lv = LEVELS[o.lv] ? o.lv : 'bistrot', L = LEVELS[lv];
      const vs = o.mode === 'vs' && players.length >= 2;
      const s = { players, lv, vs, pops: [], pid: 0, oid: 0, oseq: [], startAt: now + 3200, cd: 4, over: false, fire: {}, pots: {}, sink: {} };
      const M = mapOf(s), R = M.length, C = M[0].length;
      s.items = new Array(R * C).fill(null);
      s.tm = (vs ? [0, 1] : [0]).map(() => ({ orders: [], oix: 0, score: 0, served: 0, missed: 0, combo: 0, clean: L.plates === Infinity ? INF : L.plates, dirty: 0, dirtyQ: [], msg: '', msgAt: 0, nextOrder: s.startAt + 14000 }));
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const t = M[r][c]; if (t === 'M') s.pots[r * C + c] = { c: [], st: 'idle' }; if (t === 'Z') s.items[r * C + c] = { t: 'ext' }; }
      s.chefs = players.map((_, i) => {
        let r, c;
        if (vs) { const k = Math.floor(i / 2), sp = VS_SPAWN[k % 2]; r = sp[0]; c = i % 2 ? C - 1 - sp[1] : sp[1]; }
        else { r = L.spawn[i][0]; c = L.spawn[i][1]; }
        return { x: c + 0.5, y: r + 0.5, vx: 0, vy: 0, ang: -Math.PI / 2, mv: [0, 0], use: false, h: null, dash: 0, dashCD: 0, tgt: -1 };
      });
      s.endAt = s.startAt + (+o.dur || 180) * 1000;
      s.tm.forEach(tm => newOrder(s, tm, s.startAt));
      return s;
    },
    score: (s, p) => s.tm[teamOf(s, p)].score,
    active: () => [],
    act(s, p, a, now) {
      const ch = s.chefs[p]; if (!ch || s.over || !a) return false;
      if (a.mv) { const x = +a.mv[0] || 0, y = +a.mv[1] || 0, n = Math.hypot(x, y); ch.mv = n > 1 ? [x / n, y / n] : [x, y]; return false; }
      if (now < s.startAt) return false;
      if (a.use != null) { ch.use = !!a.use; return false; }
      if (a.dash) { if (now >= ch.dashCD) { ch.dash = now + 170; ch.dashCD = now + 900; fx(s, 'flip'); } return false; }
      if (a.a) interact(s, p, now);
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); } physics(s, now); return true; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      s.tm.forEach(tm => { if (tm.msg && now - tm.msgAt > 2600) tm.msg = ''; });
      s.players.forEach((pl, p) => { if (pl.bot) botDrive(s, p, now); });
      for (let k = 0; k < 3; k++) physics(s, now);
      s.players.forEach((_, p) => work(s, p, 0.05, now));
      const [, C] = dims(s);
      s.items.forEach((it, i) => {
        if (!it || it.t !== 'viande' || tile(s, (i / C) | 0, i % C) !== 'S' || s.fire[i]) return;
        const el = now - it.cookAt;
        if (it.s === 0 && el >= COOK) { it.s = 2; fx(s, 'good'); }
        if (it.s === 2 && el >= BURN) { it.s = 3; it.burntAt = now; fx(s, 'boom'); }
        if (it.s === 3 && lvl(s).fire && now - it.burntAt > FIRE_AFTER) { const tm = s.tm[teamAt(s, i)]; s.fire[i] = 1; tm.score = Math.max(0, tm.score - 10); pop(s, i, '🔥 −10', '#ff4d6d', now); say(tm, '🔥 Le feu a pris ! Vite, l\'extincteur 🧯', now); fx(s, 'boom'); }
        it.cp = Math.min(1, el / COOK); it.bp = it.s >= 2 ? Math.min(1, (el - COOK) / (BURN - COOK)) : 0;
      });
      for (const k in s.pots) {
        const pot = s.pots[k], i = +k; if (s.fire[i]) continue;
        if (pot.st === 'cook' && now - pot.t0 >= SOUP) { pot.st = 'done'; pot.t1 = now; fx(s, 'good'); }
        if (pot.st === 'done' && now - pot.t1 >= SOUP_BURN) { pot.st = 'burnt'; pot.t2 = now; fx(s, 'boom'); }
        if (pot.st === 'burnt' && lvl(s).fire && now - pot.t2 > FIRE_AFTER) { const tm = s.tm[teamAt(s, i)]; s.fire[i] = 1; tm.score = Math.max(0, tm.score - 10); pop(s, i, '🔥 −10', '#ff4d6d', now); }
        pot.prog = pot.st === 'cook' ? Math.min(1, (now - pot.t0) / SOUP) : pot.st === 'done' ? Math.min(1, (now - pot.t1) / SOUP_BURN) : 0;
      }
      s.tm.forEach((tm, k) => {
        while (tm.dirtyQ.length && tm.dirtyQ[0] <= now) { tm.dirtyQ.shift(); tm.dirty++; }
        for (let j = tm.orders.length - 1; j >= 0; j--) if (now >= tm.orders[j].until) { tm.orders.splice(j, 1); tm.score = Math.max(0, tm.score - 10); tm.missed++; tm.combo = 0; say(tm, '⌛ Commande ratée ! −10', now); fx(s, 'bad'); }
        const n = s.vs ? teamSize(s, k) : s.players.length, maxO = Math.min(5, 2 + Math.ceil(n / 2));
        if (now >= tm.nextOrder || !tm.orders.length) { if (tm.orders.length < maxO) newOrder(s, tm, now); tm.nextOrder = now + 17000 - n * 1500; }
      });
      s.pops = s.pops.filter(pp => now - pp.at < 1600);
      if (now >= s.endAt && s.vs) {
        s.over = true;
        const [a, b] = s.tm;
        const line = k => TEAM[k].emo + ' <b>' + s.tm[k].score + '</b> pts · ' + s.tm[k].served + ' plat(s)';
        if (a.score === b.score) s.draw = true;
        else { const w = a.score > b.score ? 0 : 1; s.winners = s.players.map((_, i) => i).filter(i => teamOf(s, i) === w); }
        s.endMsg = (s.draw ? '🤝 Égalité !' : '🏆 ' + TEAM[a.score > b.score ? 0 : 1].name + ' gagne !') + '<br>' + line(0) + '<br>' + line(1);
        s.msg = s.endMsg;
        return true;
      }
      if (now >= s.endAt) {
        s.over = true;
        const tm = s.tm[0]; s.score = tm.score; s.served = tm.served; s.missed = tm.missed;
        const per = Math.round((55 + 45 * s.players.length) * (s.endAt - s.startAt) / 180000 * ({ bistrot: 1.25, resto: 0.95, coupee: 1 }[s.lv] || 1));
        s.stars = s.score >= per * 3 ? 3 : s.score >= per * 2 ? 2 : s.score >= per ? 1 : 0;
        s.winners = s.stars ? s.players.map((_, i) => i) : [];
        s.msg = '';
        s.endMsg = '<span class="ck-stars">' + '⭐'.repeat(s.stars) + '<i>' + '☆'.repeat(3 - s.stars) + '</i></span><br><b>' + s.score + ' points</b> · ' + s.served + ' plat(s) servi(s)' + (s.missed ? ' · ' + s.missed + ' raté(s)' : '') + '<br><small>⭐ ' + per + ' · ⭐⭐ ' + per * 2 + ' · ⭐⭐⭐ ' + per * 3 + '</small>';
        s.msg = s.endMsg;
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b> · ' + lvl(s).emo + ' ' + lvl(s).name;
      return '';
    },
    render(root, s, v) { if (window.__CK_RENDER) window.__CK_RENDER(this, root, s, v, { LEVELS, RECIPES, EMO, CRATE, TEAM, tile, dims, RAD, interactive, teamOf, teamAt }); },
  });
  if (typeof window !== 'undefined') window.__CUISINE = { botPlan, interact, RECIPES, LEVELS };
})();
