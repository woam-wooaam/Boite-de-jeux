/* Bataille navale — 2 à 4 joueurs (information cachée) */
'use strict';
(function () {
  const LET = 'ABCDEFGHIJ';
  const NAMES = { 5: ['Porte-avions'], 4: ['Croiseur'], 3: ['Contre-torpilleur', 'Sous-marin'], 2: ['Torpilleur'] };
  function nameShips(ships) { const used = {}; ships.forEach(sh => { const k = used[sh.len] || 0; used[sh.len] = k + 1; sh.name = (NAMES[sh.len] || ['Navire'])[k] || 'Navire'; }); return ships; }
  const cellsOf = (n, x, y, len, hor) => U.range(len).map(k => (y + (hor ? 0 : k)) * n + x + (hor ? k : 0));
  // une position est permise si elle tient dans la grille et ne touche aucun autre bateau (même en diagonale)
  function canPlace(n, ships, skip, x, y, len, hor) {
    if (x < 0 || y < 0 || (hor ? x + len > n : x >= n) || (hor ? y >= n : y + len > n)) return false;
    const occ = new Set(); ships.forEach((sh, k) => { if (k !== skip) sh.cells.forEach(c => occ.add(c)); });
    return cellsOf(n, x, y, len, hor).every(c => {
      const cx = c % n, cy = (c / n) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = cx + dx, yy = cy + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n && occ.has(yy * n + xx)) return false; }
      return true;
    });
  }

  function placeFleet(n, fleet) {
    for (let attempt = 0; attempt < 500; attempt++) {
      const occ = new Array(n * n).fill(false), ships = [];
      let ok = true;
      for (const len of fleet) {
        let placed = false;
        for (let t = 0; t < 200 && !placed; t++) {
          const hor = Math.random() < 0.5;
          const x = U.rnd(hor ? n - len + 1 : n), y = U.rnd(hor ? n : n - len + 1);
          const cells = U.range(len).map(k => (y + (hor ? 0 : k)) * n + x + (hor ? k : 0));
          // pas de bateaux collés (même en diagonale)
          const bad = cells.some(c => {
            const cx = c % n, cy = (c / n) | 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              const xx = cx + dx, yy = cy + dy;
              if (xx >= 0 && yy >= 0 && xx < n && yy < n && occ[yy * n + xx]) return true;
            }
            return false;
          });
          if (bad) continue;
          cells.forEach(c => occ[c] = true);
          ships.push({ cells, len, hor, sunk: false });
          placed = true;
        }
        if (!placed) { ok = false; break; }
      }
      if (ok) return nameShips(ships.sort((a, b) => b.len - a.len));
    }
    throw new Error('placement');
  }

  function alive(s) { return s.players.map((_, i) => i).filter(i => !s.out[i]); }

  function botTarget(s, p) {
    const opps = alive(s).filter(i => i !== p);
    const n = s.n;
    // cibles avec un bateau touché non coulé
    const wounded = opps.filter(t => s.boards[t].shots.some((v, i) => v === 'h' && !shipAt(s.boards[t], i).sunk));
    const t = wounded.length ? U.choice(wounded) : U.choice(opps);
    const b = s.boards[t];
    const free = i => i >= 0 && i < n * n && b.shots[i] == null;
    const hits = b.shots.map((v, i) => v === 'h' && !shipAt(b, i).sunk ? i : -1).filter(i => i >= 0);
    if (hits.length && s.lvl !== '1') {
      let cand = [];
      if (hits.length >= 2) {
        const sameRow = hits.every(h => ((h / n) | 0) === ((hits[0] / n) | 0));
        const sameCol = hits.every(h => h % n === hits[0] % n);
        if (sameRow) { const xs = hits.map(h => h % n); const y = (hits[0] / n) | 0; [Math.min(...xs) - 1, Math.max(...xs) + 1].forEach(x => { if (x >= 0 && x < n && free(y * n + x)) cand.push(y * n + x); }); }
        if (sameCol) { const ys = hits.map(h => (h / n) | 0); const x = hits[0] % n; [Math.min(...ys) - 1, Math.max(...ys) + 1].forEach(y => { if (y >= 0 && y < n && free(y * n + x)) cand.push(y * n + x); }); }
      }
      if (!cand.length) hits.forEach(h => {
        const x = h % n, y = (h / n) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n && free(yy * n + xx)) cand.push(yy * n + xx); });
      });
      if (cand.length) return { t: 'fire', target: t, i: U.choice(cand) };
    }
    // chasse : une case sur deux, en évitant les abords des bateaux coulés
    let cells = U.range(n * n).filter(i => free(i));
    const nearSunk = i => { const x = i % n, y = (i / n) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < n && yy < n) { const sh = shipAt(b, yy * n + xx); if (sh && sh.sunk) return true; } } return false; };
    if (s.lvl !== '1') {
      const c2 = cells.filter(i => !nearSunk(i));
      if (c2.length) cells = c2;
      const par = cells.filter(i => ((i % n) + ((i / n) | 0)) % 2 === 0);
      if (par.length) cells = par;
    }
    return { t: 'fire', target: t, i: U.choice(cells) };
  }

  function shipAt(board, i) { return board.ships.find(sh => sh.cells.includes(i)) || null; }

  function nextTurn(s) {
    const np = s.players.length;
    let t = s.turn;
    for (let k = 0; k < np; k++) { t = (t + 1) % np; if (!s.out[t]) break; }
    s.turn = t;
    if (!s.players[t].bot) s.viewer = t;
  }

  // ---------- dessin des bateaux ----------
  function hullSVG(sh, sunk) {
    const len = sh.len, L = len * 10, sub = sh.name === 'Sous-marin';
    const hull = sunk ? '#3b3b44' : (sub ? '#56606e' : '#7d8a99'), line = sunk ? '#1d1d22' : '#3f4955', top = sunk ? '#55555f' : '#c9d1db';
    let g = sub
      ? '<path d="M1.5,5 Q1.5,2.2 6,2.2 L' + (L - 6) + ',2.2 Q' + (L - .5) + ',2.2 ' + (L - .5) + ',5 Q' + (L - .5) + ',7.8 ' + (L - 6) + ',7.8 L6,7.8 Q1.5,7.8 1.5,5Z" fill="' + hull + '" stroke="' + line + '" stroke-width=".6"/>'
        + '<rect x="' + (L / 2 - 2.5) + '" y="3" width="5" height="4" rx="1.6" fill="' + top + '" stroke="' + line + '" stroke-width=".4"/>'
      : '<path d="M1.5,2 L' + (L - 5) + ',2 Q' + (L - .6) + ',2.6 ' + (L - .4) + ',5 Q' + (L - .6) + ',7.4 ' + (L - 5) + ',8 L1.5,8 Q.6,5 1.5,2Z" fill="' + hull + '" stroke="' + line + '" stroke-width=".6"/>'
        + '<rect x="3" y="4.4" width="' + (L - 10) + '" height="1.2" rx=".6" fill="' + top + '" opacity=".7"/>';
    if (!sub && len === 5) { for (let k = 5; k < L - 12; k += 5) g += '<rect x="' + k + '" y="4.75" width="2.4" height=".5" fill="#fff"/>'; g += '<rect x="' + (L * .62) + '" y="2.5" width="5" height="2.4" rx=".7" fill="' + top + '" stroke="' + line + '" stroke-width=".4"/>'; }
    else if (!sub) {
      g += '<rect x="' + (L / 2 - 3.5) + '" y="3" width="7" height="4" rx="1" fill="' + top + '" stroke="' + line + '" stroke-width=".4"/>';
      if (len >= 3) g += '<circle cx="' + (L * .8) + '" cy="5" r="1.4" fill="' + line + '"/><rect x="' + (L * .8) + '" y="4.6" width="3.2" height=".8" fill="' + line + '"/>';
      if (len >= 4) g += '<circle cx="' + (L * .2) + '" cy="5" r="1.4" fill="' + line + '"/><rect x="' + (L * .2 - 3.2) + '" y="4.6" width="3.2" height=".8" fill="' + line + '"/>';
    }
    g = '<g transform="translate(0,5) scale(1,1.3) translate(0,-5)">' + g + '</g>';   // coque un peu plus large
    const inner = sh.hor ? g : '<g transform="translate(10,0) rotate(90)">' + g + '</g>';
    return '<svg viewBox="' + (sh.hor ? '0 0 ' + L + ' 10' : '0 0 10 ' + L) + '" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">' + inner + '</svg>';
  }
  const area = (el, x, y, w, h) => { el.style.gridColumn = (x + 2) + ' / span ' + w; el.style.gridRow = (y + 2) + ' / span ' + h; return el; };
  const shipArea = (el, sh, n) => { const c = sh.cells[0]; return area(el, c % n, (c / n) | 0, sh.hor ? sh.len : 1, sh.hor ? 1 : sh.len); };

  function drawBoard(s, owner, me, opts) {
    const b = s.boards[owner], n = s.n, showShips = owner === me || s.over;
    const grid = U.h('div.bn-grid' + (opts.click ? '.aim' : '') + (opts.small ? '.small' : '') + (opts.mini ? '.mini' : '') + (opts.place ? '.place' : ''));
    grid.style.setProperty('--n', n + 1); grid.style.setProperty('--m', n); grid.style.setProperty('--pc', s.players[owner].color);
    grid.append(area(U.h('span.bn-lab'), -1, -1, 1, 1));
    for (let x = 0; x < n; x++) grid.append(area(U.h('span.bn-lab', null, String(x + 1)), x, -1, 1, 1));
    for (let y = 0; y < n; y++) {
      grid.append(area(U.h('span.bn-lab', null, LET[y]), -1, y, 1, 1));
      for (let x = 0; x < n; x++) {
        const i = y * n + x, shot = b.shots[i];
        const c = area(U.h('button.bn-c', { disabled: !opts.click || shot != null, 'aria-label': LET[y] + (x + 1) }), x, y, 1, 1);
        if (opts.click && shot == null) c.onclick = () => opts.click(i);
        grid.append(c);
      }
    }
    grid._ships = [];
    b.ships.forEach((sh, k) => {
      if (!(showShips || sh.sunk)) return;
      const el = shipArea(U.h('div.bn-ship' + (sh.sunk ? '.sunk' : '')), sh, n);
      el.innerHTML = hullSVG(sh, sh.sunk);
      grid.append(el); grid._ships[k] = el;
    });
    const L = s.lastShot, fresh = opts.fresh && L && L.target === owner;
    b.shots.forEach((v, i) => {
      if (v == null) return;
      const sh = v === 'h' ? b.ships.find(x => x.cells.includes(i)) : null;
      const mk = area(U.h('div.bn-mk.' + (v === 'm' ? 'miss' : sh && sh.sunk ? 'dead' : 'hit')), i % n, (i / n) | 0, 1, 1);
      if (v !== 'm') mk.textContent = sh && sh.sunk ? '🔥' : '💥';
      if (L && L.target === owner && L.i === i) mk.classList.add('last');
      if (fresh && L.i === i) { mk.classList.add('fresh'); grid.append(area(U.h('div.bn-shell'), i % n, (i / n) | 0, 1, 1)); if (v !== 'm') grid.append(area(U.h('div.bn-boom'), i % n, (i / n) | 0, 1, 1)); else grid.append(area(U.h('div.bn-splash'), i % n, (i / n) | 0, 1, 1)); }
      grid.append(mk);
    });
    return grid;
  }

  function fleetList(s, t) {
    return U.h('div.bn-fleet2', null, s.boards[t].ships.map(sh => {
      const mini = U.h('span.bn-mini'); mini.innerHTML = hullSVG(Object.assign({}, sh, { hor: true }), sh.sunk); mini.style.width = sh.len * 7 + 'px';
      return U.h('span.bn-fl' + (sh.sunk ? '.dead' : ''), null, mini, sh.name);
    }));
  }

  // placement à la main : glisser pour déplacer, toucher pour tourner
  function enablePlacement(root, grid, s, me, v) {
    const n = s.n, ships = s.boards[me].ships;
    // case sous le doigt, d'après la position réelle des cases (la grille n'est pas toujours parfaitement carrée)
    const cellAt = e => {
      const cs = grid.querySelectorAll('.bn-c'), a = cs[0].getBoundingClientRect(), b = cs[cs.length - 1].getBoundingClientRect();
      const cw = (b.right - a.left) / n, ch = (b.bottom - a.top) / n;
      return [Math.floor((e.clientX - a.left) / cw), Math.floor((e.clientY - a.top) / ch)];
    };
    // rotation : autour de la case touchée, sinon la place libre la plus proche
    function rotateSpot(k, px, py) {
      const sh = ships[k], hor = !sh.hor, L = sh.len;
      const keep = sh.hor ? px - (sh.cells[0] % n) : py - ((sh.cells[0] / n) | 0);   // case touchée = keep-ième case du bateau
      const opts = [];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (hor ? x + L > n : y + L > n) continue;
        if (!canPlace(n, ships, k, x, y, L, hor)) continue;
        // distance entre la case touchée et la case du bateau tourné qui devrait la remplacer
        const i = U.clamp(hor ? px - x : py - y, 0, L - 1), cx = hor ? x + i : x, cy = hor ? y : y + i;
        const d = Math.max(Math.abs(cx - px), Math.abs(cy - py)) * 10 + Math.abs(i - keep);
        opts.push([d, x, y]);
      }
      opts.sort((a, b) => a[0] - b[0]);
      return opts.length ? { x: opts[0][1], y: opts[0][2], hor, far: opts[0][0] >= 30 } : null;
    }
    grid.addEventListener('pointerdown', e => {
      const [cx, cy] = cellAt(e); if (cx < 0 || cy < 0 || cx >= n || cy >= n) return;
      const k = ships.findIndex(sh => sh.cells.includes(cy * n + cx)); if (k < 0) return;
      e.preventDefault();
      const sh = ships[k], x0 = sh.cells[0] % n, y0 = (sh.cells[0] / n) | 0;
      const cw = grid.querySelector('.bn-c').getBoundingClientRect().width;
      root._drag = { k, offX: cx - x0, offY: cy - y0, x: x0, y: y0, px: cx, py: cy, sx: e.clientX, sy: e.clientY, slop: Math.max(10, cw * 0.45), moved: false, id: e.pointerId };
      try { grid.setPointerCapture(e.pointerId); } catch (er) { }
      grid._ships[k].classList.add('drag');
    });
    grid.addEventListener('pointermove', e => {
      const d = root._drag; if (!d || e.pointerId !== d.id) return;
      // un petit tremblement du doigt n'est pas un déplacement : c'est encore un toucher (= tourner)
      if (!d.moved && Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < d.slop) return;
      const sh = ships[d.k], [cx, cy] = cellAt(e);
      const x = U.clamp(cx - d.offX, 0, sh.hor ? n - sh.len : n - 1), y = U.clamp(cy - d.offY, 0, sh.hor ? n - 1 : n - sh.len);
      d.moved = true;
      if (x === d.x && y === d.y) return;
      d.x = x; d.y = y;
      const el = grid._ships[d.k]; area(el, x, y, sh.hor ? sh.len : 1, sh.hor ? 1 : sh.len);
      el.classList.toggle('bad', !canPlace(n, ships, d.k, x, y, sh.len, sh.hor));
    });
    const end = e => {
      const d = root._drag; if (!d || e.pointerId !== d.id) return;
      root._drag = null;
      const sh = ships[d.k];
      let sent = false;
      if (d.moved) {
        if ((d.x !== ((sh.cells[0] % n)) || d.y !== ((sh.cells[0] / n) | 0)) && canPlace(n, ships, d.k, d.x, d.y, sh.len, sh.hor)) { v.send(me, { t: 'move', k: d.k, x: d.x, y: d.y, hor: sh.hor }); sent = true; }
      } else if (e.type !== 'pointercancel') {
        const r = rotateSpot(d.k, d.px, d.py);
        if (r) { root._spun = d.k; v.send(me, { t: 'move', k: d.k, x: r.x, y: r.y, hor: r.hor }); sent = true; Sfx.play('flip'); if (r.far) toast('Tourné et posé là où il y a de la place', 1800); }
        else { const el = grid._ships[d.k]; el.classList.remove('drag'); el.classList.add('nope'); setTimeout(() => el.classList.remove('nope'), 400); Sfx.play('bad'); toast('Plus aucune place pour le tourner : déplace d\'autres bateaux', 2400); }
      }
      if (!sent || root._pending) { const p = root._pending || [s, v]; root._pending = null; renderBN(root, p[0], p[1]); }
    };
    grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
  }

  // ce qui est arrivé à ta flotte depuis ton dernier tir
  function recap(root, s, me) {
    const log = s.log || [];
    let k = log.length - 1; while (k >= 0 && log[k].by !== me) k--;
    const since = log.slice(k + 1).filter(e => e.target === me);
    if (since.length && !s.over) root.append(U.h('div.bn-recap', null, U.h('b', null, '📋 Depuis ton dernier tir : '),
      since.slice(-6).map(e => U.h('span', null, s.players[e.by].avatar + ' ' + LET[(e.i / s.n) | 0] + (e.i % s.n + 1) + ' ' + (e.res === 'miss' ? '🌊' : e.res === 'hit' ? '💥' : '🔥')))));
  }

  /* À 3 ou 4 : toutes les mers à l'écran, chacune dans la couleur de son capitaine. On en touche une pour l'ouvrir en grand et tirer dedans.
     Le jeu ne change jamais lui-même la mer ouverte ; il revient à la vue d'ensemble après ton tir. */
  function renderMany(root, s, v, me, opps, fresh) {
    const L = s.lastShot, again = () => { root._seen = L && L.n; renderBN(root, s, v); };
    if (root._me !== me) { root._me = me; root._open = null; root._shot = false; }     // téléphone partagé : chacun repart de la vue d'ensemble
    if (fresh && L.by === me) root._shot = true;
    if (root._shot && !s.pendingAt) { root._shot = false; if (s.turn !== me) root._open = null; }
    if (s.over || (root._open != null && s.out[root._open] && !s.pendingAt)) root._open = null;
    const myTurn = canPlay(s, v, me) && s.turn === me && !s.pendingAt, t = root._open;
    const left = i => s.out[i] ? '☠️' : s.boards[i].ships.filter(x => !x.sunk).length + ' 🚢';
    if (t != null) {
      root.append(U.h('div.bn-big', { style: { '--pc': s.players[t].color } },
        U.h('div.bn-bh', null, U.h('button.bn-back', { 'aria-label': 'Toutes les mers', onclick: () => { root._open = null; again(); } }, '‹'),
          U.h('span', null, s.players[t].avatar), U.h('b', null, (myTurn ? 'Tire sur ' : 'Mer de ') + s.players[t].name), U.h('em', null, left(t))),
        drawBoard(s, t, me, { fresh, click: myTurn ? (i => v.send(me, { t: 'fire', target: t, i })) : null })), fleetList(s, t));
      if (me >= 0) recap(root, s, me);
      return;
    }
    const seas = opps.concat(me >= 0 ? [me] : []);
    root.append(U.h('div.bn-all', null, U.h('div.bn-seas', { style: { '--k': seas.length } }, seas.map(i => {
      const mine = i === me, hot = L && s.pendingAt && L.target === i, can = !mine && !s.out[i] && me >= 0;
      return U.h('div.bn-sea' + (mine ? '.mine' : '') + (s.out[i] ? '.dead' : '') + (hot ? '.hot' : '') + (myTurn && can ? '.can' : ''), { style: { '--pc': s.players[i].color } },
        U.h('div.bn-sh', null, U.h('span', null, s.players[i].avatar), U.h('b', null, mine ? 'Ta flotte' : s.players[i].name), U.h('em', null, hot ? s.players[L.by].avatar + ' 🎯' : left(i))),
        drawBoard(s, i, me, { mini: true, fresh }),
        can ? U.h('button.bn-open', { 'aria-label': 'Ouvrir la mer de ' + s.players[i].name, onclick: () => { Sfx.play('tap'); root._open = i; again(); } }) : null);
    }))));
    if (me >= 0) recap(root, s, me);
  }

  function renderBN(root, s, v) {
    if (root._drag) { root._pending = [s, v]; return; }     // on ne redessine pas pendant qu'un bateau est tenu
    const me = v.me.length ? v.me[0] : -1;
    root.innerHTML = '';
    if (s.phase === 'place') {
      if (me < 0) { root.append(U.h('p.center', null, 'Les joueurs placent leur flotte…')); return; }
      root.append(U.h('h3.center', null, 'Ta flotte — ' + s.players[me].avatar + ' ' + s.players[me].name));
      const ready = s.ready[me];
      const grid = drawBoard(s, me, me, { place: !ready });
      if (!ready) root.append(U.h('p.bn-hint', null, '👆 Glisse un bateau pour le déplacer, touche-le pour le tourner. Les bateaux ne doivent pas se toucher.'));
      root.append(grid, fleetList(s, me));
      if (root._spun != null && grid._ships[root._spun]) { grid._ships[root._spun].classList.add('spun'); root._spun = null; }
      if (!ready) {
        enablePlacement(root, grid, s, me, v);
        root.append(U.h('div.row.center', null,
          U.h('button.btn.alt', { onclick: () => v.send(me, { t: 'shuffle' }) }, '🔀 Mélanger'),
          U.h('button.btn', { onclick: () => v.send(me, { t: 'ready' }) }, '✅ Prêt !')));
      } else root.append(U.h('p.center', null, '✅ Prêt ! En attente des autres capitaines…'));
      // écran bas (paysage, tablette) : la grille rétrécit pour tenir sans défiler (glisser sur la grille déplace les bateaux, il ne fait pas défiler)
      const over = root.scrollHeight - root.clientHeight;
      if (over > 0 && root.clientHeight > 0) grid.style.width = Math.max(170, grid.getBoundingClientRect().width - over) + 'px';
      return;
    }
    const L = s.lastShot, fresh = !!(L && L.n && L.n !== root._seen);
    if (fresh) {
      root._seen = L.n;
      if (L.target === me) vibrate(L.res === 'miss' ? 30 : 160);
      if ((L.res === 'sunk' || L.res === 'dead') && !v.demo) {
        const ban = U.h('div.bn-sunk-banner', null, U.h('b', null, L.res === 'dead' ? '☠️ Flotte détruite !' : '🔥 Coulé !'), U.h('span', null, (L.ship || '') + ' de ' + s.players[L.target].name));
        setTimeout(() => { document.querySelectorAll('.bn-sunk-banner').forEach(x => x.remove()); document.body.append(ban); setTimeout(() => ban.remove(), 1900); }, 450);
      }
    }
    const opps = s.players.map((_, i) => i).filter(i => i !== me);
    if (s.players.length > 2) return renderMany(root, s, v, me, opps, fresh);
    if (root._tgt == null || root._tgt === me || s.out[root._tgt]) root._tgt = opps.find(i => !s.out[i]);
    const myTurn = canPlay(s, v, me) && s.turn === me && !s.pendingAt;
    const t = root._tgt;
    if (t != null) {
      root.append(U.h('div.bn-title', null, (myTurn ? '🎯 Tire sur la flotte de ' : 'Flotte de ') + s.players[t].name), fleetList(s, t));
      root.append(drawBoard(s, t, me, { fresh, click: myTurn && !s.out[t] ? (i => v.send(me, { t: 'fire', target: t, i })) : null }));
    }
    if (me >= 0) {
      recap(root, s, me);
      root.append(U.h('div.bn-title', null, '⚓ Ta flotte'), drawBoard(s, me, me, { small: true, fresh }));
    }
  }

  registerGame({
    id: 'bataille', name: 'Bataille navale', emoji: '🚢', color: '#3a86ff',
    tag: 'Coule la flotte ennemie', seats: { min: 2, max: 4 },
    options: [
      { key: 'again', label: 'Touché = rejouer', choices: [['0', 'Non'], ['1', 'Oui']], def: '0' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' },
    ],
    rules: '<p>À 3 ou 4 joueurs, <b>toutes les mers</b> sont à l\'écran, chacune à la couleur de son capitaine : touche celle que tu veux attaquer, elle s\'ouvre en grand, puis touche une case pour tirer.</p>' +
      '<p>Chaque joueur cache sa flotte sur sa grille : <b>fais glisser</b> un bateau pour le déplacer, <b>touche-le</b> pour le tourner (ou <b>Mélanger</b> pour tout placer au hasard), puis appuie sur <b>Prêt</b>. Les bateaux ne peuvent pas se toucher, même par un coin.</p><p>À ton tour, tire sur une case de la grille d\'un adversaire : 🌊 raté, 💥 touché, 🔥 coulé.</p><p>Le dernier joueur qui a encore un bateau gagne. À 3–4 joueurs, choisis ta cible avec les onglets.</p><p>Sur un seul téléphone, on se passe l\'appareil à chaque tour sans regarder !</p>',
    init(players, o) {
      const np = players.length, n = np <= 2 ? 10 : 8;
      const fleet = n === 10 ? [5, 4, 3, 3, 2] : [4, 3, 3, 2];
      const boards = players.map(() => ({ ships: placeFleet(n, fleet), shots: Array(n * n).fill(null) }));
      const firstHuman = players.findIndex(p => !p.bot);
      return {
        players, n, fleet, boards, phase: 'place', ready: players.map(p => p.bot), out: players.map(() => false),
        turn: U.rnd(np), viewer: firstHuman < 0 ? 0 : firstHuman, pendingAt: 0, lastShot: null, again: o.again === '1', lvl: o.lvl || '2', over: false, overDelay: 1600,
      };
    },
    noTurnCue(s) { return s.phase === 'place'; },
    // contre des robots les tours s'enchaînent vite : pas de grand message à chaque fois (le cadre et le bandeau suffisent)
    noTurnToast(s) { return s.players.filter(p => !p.bot).length <= 1; },
    waiting(s) { return s.phase === 'play' && !s.pendingAt ? [s.turn] : []; },
    botDelay: 900,
    privateFor(s) {
      if (s.phase === 'place') { const i = s.ready.findIndex((r, k) => !r && !s.players[k].bot); return i; }
      return s.viewer;
    },
    active(s) { return s.phase === 'place' ? s.ready.map((r, i) => r ? -1 : i).filter(i => i >= 0) : [s.turn]; },
    score(s, p) { return s.boards[p].ships.filter(sh => !sh.sunk).length + '🚢'; },
    act(s, p, a, now) {
      if (!a || s.over) return false;
      if (s.phase === 'place') {
        if (s.ready[p]) return false;
        if (a.t === 'shuffle') { s.boards[p].ships = placeFleet(s.n, s.fleet); fx(s, 'splash'); return true; }
        if (a.t === 'move') {
          const ships = s.boards[p].ships, sh = ships[a.k];
          if (!sh || !canPlace(s.n, ships, a.k, a.x | 0, a.y | 0, sh.len, !!a.hor)) return false;
          sh.hor = !!a.hor; sh.cells = cellsOf(s.n, a.x | 0, a.y | 0, sh.len, sh.hor); fx(s, 'tap');
          return true;
        }
        if (a.t === 'ready') {
          s.ready[p] = true; fx(s, 'good');
          const nh = s.ready.findIndex((r, k) => !r && !s.players[k].bot);
          if (nh >= 0) s.viewer = nh;
          if (s.ready.every(r => r)) { s.phase = 'play'; if (!s.players[s.turn].bot) s.viewer = s.turn; fx(s, 'go'); }
          return true;
        }
        return false;
      }
      if (a.t !== 'fire' || p !== s.turn || s.pendingAt) return false;
      const t = a.target, b = s.boards[t];
      if (t === p || t == null || !b || s.out[t] || a.i < 0 || a.i >= s.n * s.n || b.shots[a.i] != null) return false;
      const sh = shipAt(b, a.i);
      let res = 'miss';
      if (sh) {
        b.shots[a.i] = 'h'; res = 'hit';
        if (sh.cells.every(c => b.shots[c] === 'h')) {
          sh.sunk = true; res = 'sunk';
          if (b.ships.every(x => x.sunk)) { s.out[t] = true; s.players[t].out = true; res = 'dead'; }
        }
      } else b.shots[a.i] = 'm';
      s.lastShot = { by: p, target: t, i: a.i, res, ship: res === 'sunk' || res === 'dead' ? sh.name : null, n: (s.shotNo = (s.shotNo || 0) + 1) };
      (s.log = s.log || []).push(s.lastShot); if (s.log.length > 60) s.log.shift();
      s.stats = s.stats || s.players.map(() => ({ shots: 0, hits: 0 })); s.stats[p].shots++; if (res !== 'miss') s.stats[p].hits++;
      fx(s, res === 'miss' ? 'splash' : 'boom');
      if (!s.players[p].bot) s.viewer = p;
      const al = alive(s);
      if (al.length === 1) {
        s.over = true; s.winners = al;
        s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : ' + s.stats[i].shots + ' tirs, ' + (s.stats[i].shots ? Math.round(s.stats[i].hits * 100 / s.stats[i].shots) : 0) + ' % de réussite').join('<br>');
        return true;
      }
      if (s.again && res !== 'miss') { s.pendingAt = now + 900; s.keep = true; }
      else { s.pendingAt = now + 1400; s.keep = false; }
      return true;
    },
    tick(s, now) {
      if (s.phase === 'place' && s.ready.every(r => r)) { s.phase = 'play'; if (!s.players[s.turn].bot) s.viewer = s.turn; return true; }
      if (s.pendingAt && now >= s.pendingAt) {
        s.pendingAt = 0;
        if (!s.keep) nextTurn(s);
        return true;
      }
      return false;
    },
    bot(s, p) { return botTarget(s, p); },
    status(s, v) {
      const me = v.me[0];
      if (s.phase === 'place') {
        const waiting = s.ready.filter(r => !r).length;
        return me != null && !s.ready[me] ? '⚓ Place ta flotte puis appuie sur <b>Prêt</b>' : '⏳ En attente de ' + waiting + ' joueur(s)…';
      }
      if (s.lastShot && s.pendingAt) {
        const L = s.lastShot, txt = { miss: '🌊 Raté !', hit: '💥 Touché !', sunk: '🔥 ' + (L.ship || '') + ' coulé !', dead: '☠️ Flotte de ' + U.esc(s.players[L.target].name) + ' détruite !' }[L.res];
        return '<b style="color:' + s.players[L.by].color + '">' + U.esc(s.players[L.by].name) + '</b> → ' + U.esc(s.players[L.target].name) + ' ' + LET[(L.i / s.n) | 0] + (L.i % s.n + 1) + ' : <b>' + txt + '</b>';
      }
      const many = s.players.length > 2 && me != null && s.turn === me && canPlay(s, v, me);
      return turnStatus(s, v, many ? ' · choisis ta cible' : '');
    },
    render(root, s, v) { renderBN(root, s, v, this); },
  });
})();
