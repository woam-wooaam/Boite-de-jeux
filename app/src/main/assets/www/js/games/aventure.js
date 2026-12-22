/* La Course aux étoiles : le grand jeu de plateau.
   Ce fichier contient le plateau, les règles et les robots ; l'affichage est dans aventure-ui.js.
   Tout l'état est dans « s » (sérialisable) : ça marche donc tel quel en WiFi, en ligne et sur un seul téléphone. */
'use strict';
(function () {
  const STAR = 20, START_COINS = 15, PAY = 5, LIMIT = 20000;
  const STEP = 400, DICE = 1500;

  /* ---------- le plateau : l'Île au trésor ---------- */
  // courbe lissée passant par des points, découpée en n cases régulières (extrémités exclues)
  function along(pts, n) {
    const P = i => pts[Math.max(0, Math.min(pts.length - 1, i))], fine = [];
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 24; k++) {
      const t = k / 24, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      fine.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    fine.push(pts[pts.length - 1]);
    const len = [0]; for (let i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    const out = [], L = len[len.length - 1];
    for (let k = 1; k <= n; k++) { const w = L * k / (n + 1); let i = 1; while (len[i] < w) i++; const f = (w - len[i - 1]) / (len[i] - len[i - 1] || 1); out.push([0, 1].map(j => fine[i - 1][j] + (fine[i][j] - fine[i - 1][j]) * f)); }
    return out;
  }
  const RING = 28, VOLCAN = { x: -0.5, z: -1.5, r: 4.5, top: 1.1, h: 4 };
  // hauteur du flanc du volcan
  const hill = (x, z) => { const r = Math.hypot(x - VOLCAN.x, z - VOLCAN.z); return r >= VOLCAN.r ? 0 : VOLCAN.h * Math.min(1, (VOLCAN.r - r) / (VOLCAN.r - VOLCAN.top)); };
  // b : bonus, r : malus, q : surprise
  const RT = 'bbqbbrbbbbrbqbbbbrbbqbrbbbqb';
  const N = [];
  for (let i = 0; i < RING; i++) { const a = i / RING * Math.PI * 2; N.push({ x: 11.5 * Math.cos(a), z: 8.5 * Math.sin(a), y: 0, t: RT[i], next: [(i + 1) % RING], zone: 'plage' }); }
  function branch(from, to, mid, types, zone) {
    const cells = along([[N[from].x, N[from].z], ...mid, [N[to].x, N[to].z]], types.length), base = N.length;
    cells.forEach((c, k) => N.push({ x: c[0], z: c[1], y: zone === 'volcan' ? hill(c[0], c[1]) : 0, t: types[k], next: [k === cells.length - 1 ? to : base + k + 1], zone }));
    N[from].next.push(base);
  }
  branch(4, 14, [[3, 3.4], [-1, 1.5], [-6, 1.6]], 'rqrrqr', 'volcan');
  branch(16, 22, [[-13.4, -7], [-10, -11.2], [-4.5, -12.4], [0.5, -11.4]], 'bqbbqbb', 'jungle');
  branch(24, 1, [[10.5, -10.8], [15.5, -11.2], [20, -8], [20.4, -3.4], [16.5, 0.4]], 'bbqbbqb', 'bateau');
  const START = 8;
  const SITES = [2, 11, 19, 26, 30, 37, 44];         // endroits où l'étoile peut apparaître
  const ZONES = { plage: ['🏖️', 'Plage'], volcan: ['🌋', 'Volcan'], jungle: ['🌴', 'Jungle'], bateau: ['🏴‍☠️', 'Bateau'] };

  // nombre de cases entre deux points (en suivant les flèches)
  function dist(from, to, first) {
    if (from === to && first == null) return 0;
    let q = first != null ? [first] : N[from].next.slice(), d = 1; const seen = new Set(q);
    while (q.length) {
      if (q.includes(to)) return d;
      const nx = []; q.forEach(i => N[i].next.forEach(j => { if (!seen.has(j)) { seen.add(j); nx.push(j); } })); q = nx; d++;
    }
    return 99;
  }

  /* ---------- déroulement ---------- */
  const cur = s => s.order[s.oi];
  const lastRounds = s => s.rounds <= 5 ? 1 : 3;
  const isFinal = s => s.round > s.rounds - lastRounds(s);
  function go(s, phase, now, ms) { s.phase = phase; s.until = ms ? now + ms : 0; s.limit = !ms && s.net ? now + LIMIT : 0; }
  function note(s, ic, t, k) { s.note = { ic, t, k: k || '', id: ((s.note && s.note.id) || 0) + 1 }; }
  function give(s, p, n) {
    const q = s.pl[p], v = Math.max(-q.coins, n);
    q.coins += v; s.gain = { p, v, id: ((s.gain && s.gain.id) || 0) + 1 }; return v;
  }
  // l'étoile apparaît à portée : ni sous le nez de quelqu'un, ni à l'autre bout de l'île
  function moveStar(s) {
    const free = SITES.filter(i => i !== s.star), near = i => Math.min(...s.pl.map(q => dist(q.at, i)));
    const ok = free.filter(i => near(i) >= 5 && near(i) <= 13);
    s.star = U.choice(ok.length ? ok : free.filter(i => near(i) > 0));
  }
  function beginTurn(s, now) { s.turn = cur(s); s.left = 0; s.die = 0; s.asked = false; go(s, 'roll', now, 0); }
  function nextTurn(s, now) {
    s.oi++;
    if (s.oi < s.order.length) return beginTurn(s, now);
    s.oi = 0; s.turn = -1;
    s.pl.forEach(q => { q.coins += PAY; });
    note(s, '💰', 'Fin du tour ' + s.round + ' : <b>+' + PAY + ' pièces</b> pour tout le monde', 'good'); fx(s, 'good');
    go(s, 'pay', now, 2400);
  }
  const value = (s, i) => s.pl[i].stars * 1000 + s.pl[i].coins;
  function finish(s) {
    const best = Math.max(...s.pl.map((_, i) => value(s, i)));
    s.winners = s.pl.map((_, i) => i).filter(i => value(s, i) === best);
    s.draw = s.winners.length === s.pl.length && s.pl.length > 1;
    s.over = true; s.phase = 'end'; s.turn = -1;
    const w = s.pl[s.winners[0]];
    s.msg = '⭐ <b>' + w.stars + '</b> étoile' + (w.stars > 1 ? 's' : '') + ' et 🪙 <b>' + w.coins + '</b> pièces après ' + s.rounds + ' tours';
  }
  // le pion vient d'arriver sur une case (ou de régler l'étoile) : on continue, ou la case fait son effet
  function resume(s, now) {
    const q = s.pl[s.turn];
    if (q.at === s.star && !s.asked) {
      s.asked = true;
      if (q.coins >= STAR) return go(s, 'star', now, 0);
      note(s, '⭐', 'Il manque <b>' + (STAR - q.coins) + '</b> pièces pour l\'étoile !', 'bad'); fx(s, 'down');
      return go(s, 'poor', now, 1300);
    }
    if (s.left > 0) {
      if (N[q.at].next.length > 1) return go(s, 'fork', now, 0);
      s.to = N[q.at].next[0]; return go(s, 'move', now, STEP);
    }
    tile(s, now);
  }
  function tile(s, now) {
    const p = s.turn, q = s.pl[p], t = N[q.at].t, k = isFinal(s) ? 2 : 1;
    if (t === 'b') { note(s, '🔵', '<b>+' + 3 * k + ' pièces</b>', 'good'); give(s, p, 3 * k); fx(s, 'good'); }
    else if (t === 'r') { const v = -give(s, p, -3 * k); note(s, '🔴', v ? '<b>−' + v + ' pièce' + (v > 1 ? 's' : '') + '</b>' : 'Ouf, plus rien à perdre !', 'bad'); fx(s, 'bad'); q.bad++; }
    else surprise(s, p, now);
    go(s, 'tile', now, t === 'q' ? 2600 : 1500);
  }
  function surprise(s, p) {
    const q = s.pl[p], n = s.pl.length;
    const poor = s.pl.map((_, i) => i).sort((a, b) => value(s, a) - value(s, b))[0];
    const list = ['coffre', 'coffre', 'vague', 'maree', 'vent', 'perroquet', 'volcan'];
    const e = U.choice(list);
    if (e === 'coffre') { const v = 5 + U.rnd(6); give(s, p, v); note(s, '🧰', 'Un coffre échoué : <b>+' + v + ' pièces</b> !', 'good'); fx(s, 'good'); }
    else if (e === 'vague') { s.pl.forEach(x => { x.coins = Math.max(0, x.coins - 3); }); note(s, '🌊', 'Une grosse vague ! <b>Tout le monde perd 3 pièces</b>', 'bad'); fx(s, 'splash'); }
    else if (e === 'maree') { moveStar(s); note(s, '⭐', 'La marée emporte l\'étoile <b>ailleurs</b> !', ''); fx(s, 'turn'); s.show = s.star; }
    else if (e === 'vent') { const to = U.choice(N.map((_, i) => i).filter(i => i !== q.at && i !== s.star)); q.at = to; note(s, '🌪️', 'Une tornade ! Atterrissage : <b>' + ZONES[N[to].zone].join(' ') + '</b>', ''); fx(s, 'up'); }
    else if (e === 'perroquet') { give(s, poor, 8); note(s, '🦜', 'Le perroquet offre <b>8 pièces</b> au dernier : ' + U.esc(pname(s, poor)), 'good'); fx(s, 'good'); }
    else {
      const hit = s.pl.map((_, i) => i).filter(i => N[s.pl[i].at].zone === 'volcan');
      if (hit.length) { hit.forEach(i => { s.pl[i].coins = Math.max(0, s.pl[i].coins - 8); }); note(s, '🌋', 'Éruption ! <b>−8 pièces</b> pour ' + hit.map(i => U.esc(pname(s, i))).join(', '), 'bad'); }
      else { give(s, p, 5); note(s, '🌋', 'Le volcan crache une pépite : <b>+5 pièces</b>', 'good'); }
      s.boom = (s.boom || 0) + 1; fx(s, 'boom');
    }
  }

  registerGame({
    id: 'aventure', special: true, name: 'La Course aux étoiles', emoji: '⭐', color: '#ffb703', tag: 'Le grand jeu de plateau', seats: { min: 2, max: 4 },
    options: [{ key: 'rounds', label: 'Durée', choices: [['5', '5 tours'], ['10', '10 tours'], ['15', '15 tours'], ['20', '20 tours']], def: '10' }],
    rules: '<p>Fais le tour de l\'<b>Île au trésor</b> et ramasse le plus d\'<b>étoiles ⭐</b> !</p>' +
      '<p>À ton tour, lance le dé 🎲. L\'étoile coûte <b>20 pièces 🪙</b> : il suffit de <b>passer</b> dessus pour l\'acheter, puis elle part ailleurs.</p>' +
      '<p>🔵 +3 pièces · 🔴 −3 pièces · ❓ surprise, bonne ou mauvaise.</p>' +
      '<p>Aux croisements, choisis ta route : le <b>volcan 🌋</b> est un raccourci, mais presque toutes ses cases sont rouges.</p>' +
      '<p>À la fin de chaque tour, tout le monde gagne 5 pièces. En fin de partie, les cases 🔵 et 🔴 <b>comptent double</b>. À égalité d\'étoiles, les pièces départagent.</p>',
    botDelay: 900,
    init(players, o, now) {
      const s = {
        net: !o.$local, rounds: Math.max(1, +o.rounds || 10), round: 1, oi: 0, order: U.shuffle(players.map((_, i) => i)), turn: -1,
        pl: players.map(() => ({ at: START, coins: START_COINS, stars: 0, bad: 0, steps: 0 })), star: -1, left: 0, die: 0, rolls: 0, over: false, winners: [], overDelay: 1800,
      };
      moveStar(s);
      s.players = players;
      note(s, '⭐', 'La première étoile est ici !', 'star'); go(s, 'show', now, 3600); s.show = s.star;
      return s;
    },
    act(s, p, a, now) {
      if (s.over || !a || p !== s.turn) return false;
      if (s.phase === 'roll' && a.roll) {
        s.die = 1 + U.rnd(6); s.left = s.die; s.rolls++; fx(s, 'dice'); go(s, 'dice', now, DICE); return true;
      }
      if (s.phase === 'fork' && a.way != null) {
        const nx = N[s.pl[p].at].next; if (!nx.includes(a.way)) return false;
        s.to = a.way; fx(s, 'tap'); go(s, 'move', now, STEP); return true;
      }
      if (s.phase === 'star' && a.buy != null) {
        if (!a.buy) { resume(s, now); return true; }
        const q = s.pl[p]; if (q.coins < STAR) return false;
        q.coins -= STAR; q.stars++; fx(s, 'win');
        note(s, '🌟', '<b>' + U.esc(pname(s, p)) + '</b> a une étoile de plus !', 'star'); go(s, 'got', now, 2200); return true;
      }
      return false;
    },
    tick(s, now) {
      if (s.limit && now >= s.limit && s.turn >= 0) { const a = this.bot(s, s.turn); s.limit = 0; return a ? this.act(s, s.turn, a, now) : false; }
      if (!s.until || now < s.until) return false;
      s.until = 0;
      switch (s.phase) {
        case 'show': s.show = -1; if (s.back) { s.back = false; resume(s, now); } else beginTurn(s, now); break;
        case 'dice': resume(s, now); break;
        case 'move': { const q = s.pl[s.turn]; q.at = s.to; q.steps++; s.left--; s.asked = false; fx(s, 'move'); resume(s, now); break; }
        case 'poor': resume(s, now); break;
        case 'got': moveStar(s); s.show = s.star; s.back = true; note(s, '⭐', 'La nouvelle étoile est ici !', 'star'); fx(s, 'crown'); go(s, 'show', now, 2800); break;
        case 'tile': s.show = -1; nextTurn(s, now); break;
        case 'pay':
          s.round++;
          if (s.round > s.rounds) { finish(s); break; }
          if (isFinal(s) && !s.told) { s.told = true; note(s, '🔥', lastRounds(s) > 1 ? 'Plus que <b>3 tours</b> : les cases comptent <b>double</b> !' : '<b>Dernier tour</b> : les cases comptent <b>double</b> !', 'star'); fx(s, 'go'); go(s, 'pay2', now, 2600); break; }
          beginTurn(s, now); break;
        case 'pay2': beginTurn(s, now); break;
      }
      return true;
    },
    waiting(s) { return ['roll', 'fork', 'star'].includes(s.phase) ? [s.turn] : []; },
    bot(s, p) {
      const q = s.pl[p];
      if (s.phase === 'roll') return { roll: 1 };
      if (s.phase === 'star') return { buy: 1 };
      if (s.phase === 'fork') {
        const nx = N[q.at].next.slice().sort((a, b) => dist(q.at, s.star, a) - dist(q.at, s.star, b));
        if (q.coins >= STAR - 6) return { way: nx[0] };                        // assez riche : au plus court
        const safe = nx.filter(i => N[i].zone !== 'volcan');                    // sinon on ramasse des pièces, loin du volcan
        return { way: U.choice(safe.length ? safe : nx) };
      }
      return null;
    },
    active(s) { return s.turn >= 0 && !s.over ? [s.turn] : []; },
    score(s, i) { return '⭐' + s.pl[i].stars + ' 🪙' + s.pl[i].coins; },
    rankOf: value,
    status(s) {
      if (s.over) return '';
      return 'Tour <b>' + Math.min(s.round, s.rounds) + '</b> / ' + s.rounds + (isFinal(s) ? ' · 🔥 cases doublées' : '');
    },
    render(root, s, v) { window.__AV_RENDER(root, s, v); },
  });
  window.__AV = { N, START, SITES, ZONES, VOLCAN, STAR, STEP, dist, hill, isFinal };
})();
