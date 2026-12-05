/* Chefs en folie (façon Overcooked) — 1 à 4 joueurs en équipe : préparez et servez les commandes ! */
'use strict';
(function () {
  const MAP = [
    '##TLPV#WW##',
    '#.........#',
    'C...###...S',
    'C...#.#...S',
    '#...###...#',
    'D.........X',
    '###########',
  ];
  const R = MAP.length, C = MAP[0].length;
  const SPAWN = [[1, 2], [1, 8], [4, 2], [4, 8]];
  const CRATE = { T: 'tomate', L: 'laitue', P: 'pain', V: 'viande' };
  const EMO = { tomate: ['🍅', '🍅', '', ''], laitue: ['🥬', '🥗', '', ''], pain: ['🍞', '', '', ''], viande: ['🥩', '', '🍖', '⬛'] };
  const VALID = ['tomate1', 'laitue1', 'pain0', 'viande2'];      // ingrédients prêts à mettre dans l'assiette
  const RECIPES = {
    verte: { name: 'Salade verte', emo: '🥬', items: ['laitue1'], pts: 10 },
    salade: { name: 'Salade', emo: '🥗', items: ['laitue1', 'tomate1'], pts: 20 },
    burger: { name: 'Burger', emo: '🍔', items: ['pain0', 'viande2'], pts: 25 },
    complet: { name: 'Burger complet', emo: '🍔✨', items: ['laitue1', 'pain0', 'tomate1', 'viande2'], pts: 40 },
  };
  const CHOP = 5, COOK = 5000, BURN = 14000, STEP = 130;
  const DIRS = { U: [-1, 0], D: [1, 0], L: [0, -1], R: [0, 1] };
  const tile = (r, c) => (r < 0 || c < 0 || r >= R || c >= C) ? '#' : MAP[r][c];
  const holder = ch => ch === '#' || ch === 'C' || ch === 'S';
  const ikey = it => it.t + it.s;
  const sameSet = (a, b) => a.length === b.length && a.slice().sort().join() === b.slice().sort().join();
  const canAdd = (plate, it) => VALID.includes(ikey(it)) && !plate.c.includes(ikey(it));

  function newOrder(s, now) {
    const pool = s.easy ? ['verte', 'salade', 'burger'] : ['verte', 'salade', 'salade', 'burger', 'burger', 'complet'];
    const k = U.choice(pool);
    const life = (s.easy ? 90000 : 70000) + (RECIPES[k].items.length - 2) * 12000;
    s.orders.push({ k, at: now, until: now + life, id: s.oid++ });
  }

  // ---------- robots commis ----------
  function bfs(s, p, goals) {
    // goals : liste de [r, c] de stations ; cherche une case de sol voisine, renvoie la 1re direction ou 'here'
    const me = s.chefs[p], occ = new Set(s.chefs.filter((_, i) => i !== p).map(ch => ch.r * C + ch.c));
    const goalAdj = new Map();
    for (const [gr, gc] of goals) for (const d in DIRS) { const [dr, dc] = DIRS[d]; const fr = gr - dr, fc = gc - dc; if (tile(fr, fc) === '.') goalAdj.set(fr * C + fc, d); }
    if (goalAdj.has(me.r * C + me.c)) { const d = goalAdj.get(me.r * C + me.c); return me.f === d ? { here: true } : { d }; }
    const prev = new Map([[me.r * C + me.c, null]]); let q = [[me.r, me.c]];
    while (q.length) {
      const nq = [];
      for (const [r, c] of q) for (const d in DIRS) {
        const [dr, dc] = DIRS[d], nr = r + dr, nc = c + dc, k = nr * C + nc;
        if (tile(nr, nc) !== '.' || occ.has(k) || prev.has(k)) continue;
        prev.set(k, [r * C + c, d]);
        if (goalAdj.has(k)) { let cur = k, first = d; while (prev.get(cur) && prev.get(cur)[0] !== me.r * C + me.c) { cur = prev.get(cur)[0]; } first = prev.get(cur)[1]; return { d: first }; }
        nq.push([nr, nc]);
      }
      q = nq;
    }
    return null;
  }
  function stations(s, fn) { const out = []; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (fn(tile(r, c), s.items[r * C + c], r, c)) out.push([r, c]); return out; }
  function botAction(s, p) {
    const ch = s.chefs[p], h = ch.h;
    const go = list => { if (!list.length) return null; const b = bfs(s, p, list); if (!b) return null; return b.here ? { a: 1 } : { d: b.d }; };
    const plates = stations(s, (t, it) => it && it.t === 'plate');
    const need = () => { // ingrédients encore utiles pour les commandes en cours
      const want = []; s.orders.slice(0, 2).forEach(o => RECIPES[o.k].items.forEach(i => want.push(i)));
      const have = [];
      s.items.forEach(it => { if (!it) return; if (it.t === 'plate') have.push(...it.c); else have.push(it.t + (it.t === 'viande' ? 2 : it.t === 'pain' ? 0 : 1)); });
      s.chefs.forEach(c => { if (c.h) { if (c.h.t === 'plate') have.push(...c.h.c); else have.push(c.h.t + (c.h.t === 'viande' ? 2 : c.h.t === 'pain' ? 0 : 1)); } });
      for (const x of have) { const i = want.indexOf(x); if (i >= 0) want.splice(i, 1); }
      return want;
    };
    const matches = pl => s.orders.some(o => sameSet(RECIPES[o.k].items, pl.c));
    const wantedBy = it => plates.filter(([r, c]) => { const pl = s.items[r * C + c]; return canAdd(pl, it) && s.orders.some(o => RECIPES[o.k].items.includes(ikey(it)) && pl.c.every(x => RECIPES[o.k].items.includes(x))); });
    if (h && h.t === 'plate') {
      if (h.c.length && matches(h)) return go(stations(s, t => t === 'W'));
      return go(stations(s, (t, it) => t === '#' && !it)) ;
    }
    if (h) {
      const k = ikey(h);
      if (h.s === 3) return go(stations(s, t => t === 'X'));
      if ((h.t === 'tomate' || h.t === 'laitue') && h.s === 0) return go(stations(s, (t, it) => t === 'C' && !it));
      if (h.t === 'viande' && h.s === 0) return go(stations(s, (t, it) => t === 'S' && !it));
      if (VALID.includes(k)) { const w = wantedBy(h); if (w.length) return go(w); }
      return go(stations(s, (t, it) => t === '#' && !it));
    }
    // mains vides
    let a;
    const complete = plates.filter(([r, c]) => { const pl = s.items[r * C + c]; return pl.c.length && matches(pl); });
    if (complete.length && (a = go(complete))) return a;
    const toChop = stations(s, (t, it) => t === 'C' && it && it.s === 0 && it.t !== 'plate');
    if (toChop.length && (a = go(toChop))) return a;
    const ready = stations(s, (t, it) => it && it.t !== 'plate' && VALID.includes(ikey(it)) && wantedBy(it).length);
    if (ready.length && (a = go(ready))) return a;
    const burnt = stations(s, (t, it) => it && it.s === 3);
    if (burnt.length && (a = go(burnt))) return a;
    const raw = stations(s, (t, it) => t === '#' && it && it.t !== 'plate' && it.s === 0 && it.t !== 'pain');
    if (raw.length && (a = go(raw))) return a;
    const someoneHasPlate = s.chefs.some(c => c.h && c.h.t === 'plate');
    if (!plates.length && !someoneHasPlate && s.orders.length && (a = go(stations(s, t => t === 'D')))) return a;
    const want = need();
    if (want.length) {
      const nm = want[0].replace(/\d/, '');
      const crate = Object.keys(CRATE).find(k => CRATE[k] === nm);
      if (crate && (a = go(stations(s, t => t === crate)))) return a;
    }
    return null;
  }

  // ---------- interaction ----------
  function interact(s, p, now) {
    const ch = s.chefs[p], [dr, dc] = DIRS[ch.f], r = ch.r + dr, c = ch.c + dc, t = tile(r, c), i = r * C + c;
    const it = s.items[i], h = ch.h;
    if (CRATE[t]) { if (!h) { ch.h = { t: CRATE[t], s: 0 }; fx(s, 'tap'); return true; } return false; }
    if (t === 'D') { if (!h) { ch.h = { t: 'plate', c: [] }; fx(s, 'tap'); return true; } if (h.t !== 'plate' && canAdd({ c: [] }, h)) { ch.h = { t: 'plate', c: [ikey(h)] }; return true; } return false; }
    if (t === 'X') { if (!h) return false; if (h.t === 'plate') h.c = []; else ch.h = null; fx(s, 'down'); return true; }
    if (t === 'W') {
      if (!h || h.t !== 'plate' || !h.c.length) return false;
      const k = s.orders.findIndex(o => sameSet(RECIPES[o.k].items, h.c));
      if (k < 0) { fx(s, 'bad'); s.msg = '❌ Cette assiette ne correspond à aucune commande'; return true; }
      const o = s.orders.splice(k, 1)[0], rec = RECIPES[o.k];
      const tip = Math.round(rec.pts * 0.5 * Math.max(0, (o.until - now) / (o.until - o.at)));
      s.score += rec.pts + tip; s.served++; ch.h = null; s.msg = '🛎️ ' + rec.name + ' servi ! +' + (rec.pts + tip);
      fx(s, 'win'); if (s.orders.length < 2) newOrder(s, now);
      return true;
    }
    if (!holder(t)) return false;
    if (!h) {
      if (!it) return false;
      if (t === 'C' && it.t !== 'plate' && it.s === 0 && (it.t === 'tomate' || it.t === 'laitue')) {
        it.p = (it.p || 0) + 1; fx(s, 'flip');
        if (it.p >= CHOP) { it.s = 1; it.p = 0; fx(s, 'good'); }
        return true;
      }
      ch.h = it; s.items[i] = null; fx(s, 'tap'); return true;
    }
    if (!it) {
      if (t === 'S' && h.t !== 'viande') return false;
      if (t === 'C' && h.t === 'plate') return false;
      s.items[i] = h; ch.h = null; if (t === 'S') h.cookAt = now; fx(s, 'move'); return true;
    }
    if (h.t === 'plate' && it.t !== 'plate' && canAdd(h, it)) { h.c.push(ikey(it)); s.items[i] = null; fx(s, 'good'); return true; }
    if (it.t === 'plate' && h.t !== 'plate' && canAdd(it, h)) { it.c.push(ikey(h)); ch.h = null; fx(s, 'good'); return true; }
    return false;
  }

  registerGame({
    id: 'cuisine', name: 'Chefs en folie', emoji: '👩‍🍳', color: '#ff9f1c',
    tag: 'Cuisinez en équipe (façon Overcooked)', seats: { min: 1, max: 4 },
    options: [
      { key: 'dur', label: 'Durée', choices: [['120', '2 min'], ['180', '3 min'], ['240', '4 min']], def: '180' },
      { key: 'easy', label: 'Recettes', choices: [['1', 'Faciles'], ['0', 'Toutes']], def: '1' },
    ],
    rules: '<p>Tout le monde joue <b>dans la même équipe</b> ! Servez un maximum de commandes avant la fin du temps.</p><p>Déplace-toi avec les flèches, <b>✋</b> pour prendre / poser / utiliser ce qui est devant toi :</p><p>• 🍅 🥬 Tomate et salade : pose-les sur la <b>planche 🔪</b> et appuie plusieurs fois sur ✋ pour couper.<br>• 🥩 Viande : pose-la sur le <b>feu 🔥</b>, elle cuit toute seule… attention, elle brûle si on l\'oublie !<br>• 🍞 Le pain s\'utilise tel quel.<br>• 🍽️ Prends une assiette, mets-y les ingrédients prêts, puis apporte-la au <b>passe 🛎️</b>.<br>• 🗑️ Poubelle pour ce qui est raté.</p><p>Les robots sont des commis qui aident l\'équipe.</p>',
    init(players, o, now) {
      const items = Array(R * C).fill(null);
      const s = { players, chefs: players.map((_, i) => ({ r: SPAWN[i][0], c: SPAWN[i][1], f: 'U', h: null, mv: 0, pr: SPAWN[i][0], pc: SPAWN[i][1] })), items, orders: [], oid: 0, score: 0, served: 0, missed: 0, easy: o.easy !== '0', startAt: now + 3200, cd: 4, over: false };
      s.endAt = s.startAt + (+o.dur || 180) * 1000;
      newOrder(s, s.startAt); s.nextOrder = s.startAt + 15000;
      return s;
    },
    score: (s) => s.score,
    active: () => [],
    act(s, p, a, now) {
      if (s.over || now < s.startAt || !a) return false;
      const ch = s.chefs[p]; if (!ch || now < ch.mv) return false;
      if (a.d && DIRS[a.d]) {
        const [dr, dc] = DIRS[a.d], nr = ch.r + dr, nc = ch.c + dc;
        ch.f = a.d; ch.mv = now + STEP;
        if (tile(nr, nc) === '.' && !s.chefs.some(o => o !== ch && o.r === nr && o.c === nc)) { ch.pr = ch.r; ch.pc = ch.c; ch.r = nr; ch.c = nc; ch.at = now; }
        return false;
      }
      if (a.a) { ch.mv = now + 90; return interact(s, p, now) && false; }
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      // cuisson
      s.items.forEach((it, i) => {
        if (!it || tile((i / C) | 0, i % C) !== 'S' || it.t !== 'viande') return;
        const el = now - (it.cookAt || now);
        if (it.s === 0 && el >= COOK) { it.s = 2; fx(s, 'good'); }
        if (it.s === 2 && el >= BURN) { it.s = 3; fx(s, 'boom'); }
        it.cp = Math.min(1, el / COOK); it.bp = it.s === 2 ? Math.min(1, (el - COOK) / (BURN - COOK)) : 0;
      });
      // commandes
      for (let k = s.orders.length - 1; k >= 0; k--) if (now >= s.orders[k].until) { s.orders.splice(k, 1); s.score = Math.max(0, s.score - 10); s.missed++; s.msg = '⌛ Commande ratée ! −10'; fx(s, 'bad'); }
      if (now >= s.nextOrder || !s.orders.length) { if (s.orders.length < Math.min(4, 2 + Math.floor(s.players.length / 2))) newOrder(s, now); s.nextOrder = now + (s.easy ? 20000 : 16000); }
      // commis
      s.players.forEach((pl, p) => {
        if (!pl.bot) return; const ch = s.chefs[p]; if (now < ch.mv) return;
        let a = null; try { a = botAction(s, p); } catch (e) { a = null; }
        if (!a) { ch.mv = now + 400; return; }
        if (a.d) { this.act(s, p, { d: a.d }, now); ch.mv = now + 230; } else { ch.mv = now + 280; interact(s, p, now); }   // commis un peu plus lents qu'un humain
      });
      if (now >= s.endAt) {
        s.over = true;
        const per = Math.round((60 + 45 * s.players.length) * (s.endAt - s.startAt) / 180000);
        s.stars = s.score >= per * 3 ? 3 : s.score >= per * 2 ? 2 : s.score >= per ? 1 : 0;
        s.winners = s.stars ? s.players.map((_, i) => i) : [];
        s.msg = '⭐'.repeat(s.stars) + '☆'.repeat(3 - s.stars) + '<br><b>' + s.score + ' points</b> · ' + s.served + ' plat(s) servi(s)' + (s.missed ? ' · ' + s.missed + ' raté(s)' : '');
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '⏱️ <b>' + U.fmtTime(s.endAt - s.now) + '</b> · 💰 <b>' + s.score + '</b>';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._v = v;
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        root._orders = U.h('div.ck-orders');
        const T = 64;
        const cv = U.h('canvas.ck-cv', { width: C * T, height: R * T });
        root._count = U.h('div.db-count.hidden');
        root.append(root._orders, U.h('div.ck-mid', null, cv, root._count));
        const pads = U.h('div.ck-pads.n' + humans.length);
        humans.forEach(p => {
          const pl = s.players[p];
          const hold = (el, a) => {
            let t = null;
            const stop = () => { clearInterval(t); t = null; el.classList.remove('on'); };
            el.addEventListener('pointerdown', e => { e.preventDefault(); stop(); el.classList.add('on'); v.send(p, a); t = setInterval(() => v.send(p, a), STEP + 10); });
            ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => el.addEventListener(ev, stop));
            return el;
          };
          const arrow = (d, txt) => hold(U.h('button.ck-ar.' + d, null, txt), { d });
          pads.append(U.h('div.ck-pad', { style: { '--pc': pl.color } },
            U.h('div.ck-cross', null, arrow('U', '▲'), arrow('L', '◀'), arrow('R', '▶'), arrow('D', '▼')),
            U.tap(U.h('button.ck-act', null, U.h('span', null, pl.avatar), '✋'), () => v.send(p, { a: 1 }))));
        });
        root.append(pads);
        const kmap = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', z: 'U', s: 'D', q: 'L', d: 'R' };
        if (window.__ckKey) document.removeEventListener('keydown', window.__ckKey);
        window.__ckKey = e => { if (!root.isConnected || !humans.length) return; if (kmap[e.key]) { e.preventDefault(); v.send(humans[0], { d: kmap[e.key] }); } else if (e.key === ' ' || e.key === 'e') { e.preventDefault(); v.send(humans[0], { a: 1 }); } };
        document.addEventListener('keydown', window.__ckKey);
        const ctx = cv.getContext('2d');
        const emo = (t, x, y, size) => { ctx.font = Math.floor(size) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); };
        const itemEmo = it => it.t === 'plate' ? '🍽️' : (EMO[it.t][it.s] || EMO[it.t][0]);
        const drawItem = (it, x, y, size) => {
          if (it.t === 'plate') {
            emo('🍽️', x, y, size);
            it.c.forEach((k, j) => { const n = k.replace(/\d/, ''), st = +k.slice(-1); emo(EMO[n][st] || EMO[n][0], x + (j - (it.c.length - 1) / 2) * size * 0.32, y - size * 0.05, size * 0.42); });
          } else {
            emo(itemEmo(it), x, y, size);
            if (it.t !== 'pain' && it.s === 1 && it.t !== 'viande') emo('🔪', x + size * 0.32, y + size * 0.3, size * 0.32);
          }
        };
        const loop = () => {
          if (!cv.isConnected || root._key !== key) return;
          const st = root._s, now = root._v.now();
          for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
            const t = tile(r, c), x = c * T, y = r * T;
            if (t === '.') { ctx.fillStyle = (r + c) % 2 ? '#f6e7cb' : '#efd9b4'; ctx.fillRect(x, y, T, T); continue; }
            ctx.fillStyle = t === 'S' ? '#3d405b' : t === 'W' ? '#2a9d8f' : t === 'X' ? '#6c757d' : t === 'C' ? '#c9a26b' : '#a47148';
            ctx.fillRect(x, y, T, T);
            ctx.fillStyle = '#0002'; ctx.fillRect(x, y + T - 6, T, 6);
            ctx.strokeStyle = '#0003'; ctx.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
            if (CRATE[t]) { ctx.fillStyle = '#7f5539'; ctx.fillRect(x + 6, y + 8, T - 12, T - 16); emo(EMO[CRATE[t]][0], x + T / 2, y + T / 2, T * 0.55); }
            if (t === 'C') emo('🔪', x + T * 0.8, y + T * 0.2, T * 0.3);
            if (t === 'S') { ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * 0.34, 0, 7); ctx.fillStyle = '#222'; ctx.fill(); ctx.fillStyle = '#ff7b00'; ctx.fillRect(x + 8, y + T - 10, T - 16, 4); }
            if (t === 'W') emo('🛎️', x + T / 2, y + T / 2, T * 0.5);
            if (t === 'X') emo('🗑️', x + T / 2, y + T / 2, T * 0.55);
            if (t === 'D') emo('🍽️', x + T / 2, y + T / 2, T * 0.55);
            const it = st.items[r * C + c];
            if (it) {
              drawItem(it, x + T / 2, y + T / 2, T * 0.6);
              const bar = (f, col) => { ctx.fillStyle = '#0006'; ctx.fillRect(x + 6, y + 4, T - 12, 7); ctx.fillStyle = col; ctx.fillRect(x + 6, y + 4, (T - 12) * f, 7); };
              if (t === 'C' && it.p) bar(it.p / CHOP, '#2dc653');
              if (t === 'S' && it.t === 'viande' && it.s === 0) bar(it.cp || 0, '#2dc653');
              if (t === 'S' && it.s === 2) { bar(it.bp || 0, '#ff4d6d'); if ((it.bp || 0) > 0.6 && Math.floor(now / 250) % 2) emo('⚠️', x + T * 0.82, y + T * 0.25, T * 0.3); }
            }
          }
          st.chefs.forEach((ch, i) => {
            const f = ch.at ? U.clamp((now - ch.at) / 110, 0, 1) : 1;
            const cx = (ch.pc + (ch.c - ch.pc) * f) * T + T / 2, cy = (ch.pr + (ch.r - ch.pr) * f) * T + T / 2;
            ctx.beginPath(); ctx.arc(cx + 2, cy + 4, T * 0.36, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
            ctx.beginPath(); ctx.arc(cx, cy, T * 0.36, 0, 7); ctx.fillStyle = st.players[i].color; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke();
            emo(st.players[i].avatar, cx, cy + 2, T * 0.42);
            const [dr, dc] = DIRS[ch.f];
            ctx.beginPath(); ctx.arc(cx + dc * T * 0.42, cy + dr * T * 0.42, 5, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
            if (ch.h) drawItem(ch.h, cx + dc * T * 0.42, cy + dr * T * 0.42 - (dr === 0 ? 0 : 0), T * 0.45);
          });
          // commandes (barres de temps)
          root._orders.querySelectorAll('.ck-o').forEach(el => {
            const o = st.orders.find(x => x.id === +el.dataset.id); if (!o) return;
            const f = U.clamp((o.until - now) / (o.until - o.at), 0, 1);
            el.style.setProperty('--f', f); el.classList.toggle('late', f < 0.25);
          });
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      // commandes (HTML, mis à jour seulement si la liste change)
      const sig = s.orders.map(o => o.id).join();
      if (root._sig !== sig) {
        root._sig = sig; root._orders.innerHTML = '';
        s.orders.forEach(o => {
          const rec = RECIPES[o.k];
          root._orders.append(U.h('div.ck-o', { 'data-id': o.id },
            U.h('div.ck-on', null, rec.emo + ' ' + rec.name),
            U.h('div.ck-oi', null, rec.items.map(k => { const n = k.replace(/\d/, ''), st = +k.slice(-1); return EMO[n][st] || EMO[n][0]; }).join(' ')),
            U.h('div.ck-ot')));
        });
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
    },
  });
  if (typeof window !== 'undefined') window.__CUISINE = { botAction, interact, RECIPES };
})();
