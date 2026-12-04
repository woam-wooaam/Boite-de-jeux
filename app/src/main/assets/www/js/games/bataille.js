/* Bataille navale — 2 à 4 joueurs (information cachée) */
'use strict';
(function () {
  const LET = 'ABCDEFGHIJ';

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
      if (ok) return ships;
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

  function drawBoard(s, owner, me, opts) {
    const b = s.boards[owner], n = s.n;
    const showShips = owner === me || s.over;
    const grid = U.h('div.bn-grid' + (opts.click ? '.aim' : '') + (opts.small ? '.small' : ''));
    grid.style.setProperty('--n', n + 1);
    grid.append(U.h('span.bn-lab'));
    for (let x = 0; x < n; x++) grid.append(U.h('span.bn-lab', null, String(x + 1)));
    for (let y = 0; y < n; y++) {
      grid.append(U.h('span.bn-lab', null, LET[y]));
      for (let x = 0; x < n; x++) {
        const i = y * n + x, shot = b.shots[i], sh = shipAt(b, i);
        let cls = 'bn-c';
        let txt = '';
        if (sh && (showShips || sh.sunk)) cls += ' ship' + (sh.sunk ? ' sunk' : '');
        if (shot === 'm') { cls += ' miss'; txt = '•'; }
        if (shot === 'h') { cls += ' hit'; txt = sh && sh.sunk ? '🔥' : '💥'; }
        if (s.lastShot && s.lastShot.target === owner && s.lastShot.i === i) cls += ' lastshot';
        const c = U.h('button', { class: cls, disabled: !opts.click || shot != null }, txt);
        if (opts.click && shot == null) c.onclick = () => opts.click(i);
        grid.append(c);
      }
    }
    return grid;
  }

  function fleetLeft(s, t) {
    return U.h('div.bn-fleet', null, s.boards[t].ships.map(sh => U.h('span' + (sh.sunk ? '.dead' : ''), null, '▮'.repeat(sh.len))));
  }

  registerGame({
    id: 'bataille', name: 'Bataille navale', emoji: '🚢', color: '#3a86ff',
    tag: 'Coule la flotte ennemie', seats: { min: 2, max: 4 },
    options: [
      { key: 'again', label: 'Touché = rejouer', choices: [['0', 'Non'], ['1', 'Oui']], def: '0' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Facile'], ['2', 'Malin']], def: '2' },
    ],
    rules: '<p>Chaque joueur cache sa flotte sur sa grille (bouton <b>Mélanger</b> pour changer la position), puis appuie sur <b>Prêt</b>.</p><p>À ton tour, tire sur une case de la grille d\'un adversaire : 🌊 raté, 💥 touché, 🔥 coulé.</p><p>Le dernier joueur qui a encore un bateau gagne. À 3–4 joueurs, choisis ta cible avec les onglets.</p><p>Sur un seul téléphone, on se passe l\'appareil à chaque tour sans regarder !</p>',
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
      s.lastShot = { by: p, target: t, i: a.i, res };
      fx(s, res === 'miss' ? 'splash' : 'boom');
      if (!s.players[p].bot) s.viewer = p;
      const al = alive(s);
      if (al.length === 1) { s.over = true; s.winners = al; return true; }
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
        const L = s.lastShot, txt = { miss: '🌊 Raté !', hit: '💥 Touché !', sunk: '🔥 Touché-coulé !', dead: '☠️ Flotte de ' + U.esc(s.players[L.target].name) + ' détruite !' }[L.res];
        return '<b style="color:' + s.players[L.by].color + '">' + U.esc(s.players[L.by].name) + '</b> → ' + U.esc(s.players[L.target].name) + ' ' + LET[(L.i / s.n) | 0] + (L.i % s.n + 1) + ' : <b>' + txt + '</b>';
      }
      return turnStatus(s, v);
    },
    render(root, s, v) {
      const me = v.me.length ? v.me[0] : -1;
      root.innerHTML = '';
      if (s.phase === 'place') {
        if (me < 0) { root.append(U.h('p.center', null, 'Les joueurs placent leur flotte…')); return; }
        root.append(U.h('h3.center', null, 'Ta flotte — ' + s.players[me].avatar + ' ' + s.players[me].name));
        root.append(drawBoard(s, me, me, {}));
        if (!s.ready[me]) root.append(U.h('div.row.center', null,
          U.h('button.btn.alt', { onclick: () => v.send(me, { t: 'shuffle' }) }, '🔀 Mélanger'),
          U.h('button.btn', { onclick: () => v.send(me, { t: 'ready' }) }, '✅ Prêt !')));
        else root.append(U.h('p.center', null, '✅ Prêt ! En attente des autres capitaines…'));
        return;
      }
      const opps = s.players.map((_, i) => i).filter(i => i !== me);
      if (root._tgt == null || root._tgt === me || s.out[root._tgt]) root._tgt = opps.find(i => !s.out[i]);
      if (s.turn !== me && s.lastShot && s.lastShot.target !== me && s.lastShot.by !== me && s.pendingAt) root._tgt = s.lastShot.target;
      const myTurn = canPlay(s, v, me) && s.turn === me && !s.pendingAt;
      if (opps.length > 1) {
        root.append(U.h('div.bn-tabs', null, opps.map(i => U.h('button.bn-tab' + (i === root._tgt ? '.on' : '') + (s.out[i] ? '.dead' : ''), {
          style: { '--pc': s.players[i].color }, onclick: () => { root._tgt = i; this.render(root, s, v); },
        }, s.players[i].avatar + ' ' + s.players[i].name + (s.out[i] ? ' ☠️' : '')))));
      }
      const t = root._tgt;
      if (t != null) {
        root.append(U.h('div.bn-title', null, (myTurn ? '🎯 Tire sur la flotte de ' : 'Flotte de ') + s.players[t].name), fleetLeft(s, t));
        root.append(drawBoard(s, t, me, { click: myTurn && !s.out[t] ? (i => v.send(me, { t: 'fire', target: t, i })) : null }));
      }
      if (me >= 0) {
        root.append(U.h('div.bn-title', null, '⚓ Ta flotte'), drawBoard(s, me, me, { small: true }));
      }
    },
  });
})();
