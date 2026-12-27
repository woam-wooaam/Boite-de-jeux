/* La Boîte à Jeux — mode tournoi : plusieurs jeux à la suite, classement général.
   Victoire = 3 points, égalité = 1 point pour tout le monde, défaite = 0.
   Fonctionne sur un seul téléphone et en salon (WiFi ou en ligne). */
'use strict';

const Tour = {
  WIN: 3, DRAW: 1,
  /* players : [{ key, name, avatar, bot }] · games : ids dans l'ordre choisi */
  create(players, games, n, shuffle) {
    const list = [];
    while (list.length < n) {
      const cycle = shuffle ? U.shuffle(games.slice()) : games.slice();
      // pas deux fois le même jeu d'affilée quand on reboucle
      if (shuffle && list.length && cycle.length > 1 && cycle[0] === list[list.length - 1]) cycle.push(cycle.shift());
      list.push(...cycle);
    }
    const t = { n, list: list.slice(0, n), games: games.slice(), shuffle: !!shuffle, idx: 0, players: [], pts: {}, wins: {}, hist: [], done: false, pending: false };
    players.forEach(p => Tour.addPlayer(t, p));
    return t;
  },
  addPlayer(t, p) {
    if (t.players.some(x => x.key === p.key)) return;
    t.players.push({ key: p.key, name: p.name, avatar: p.avatar, bot: !!p.bot });
    t.pts[p.key] = t.pts[p.key] || 0; t.wins[p.key] = t.wins[p.key] || 0;
  },
  current(t) { return t.list[t.idx]; },
  /* fin d'une manche : s = état final du jeu, keys[i] = joueur du siège i */
  record(t, s, keys, players) {
    if (!t.pending) return false;
    t.pending = false;
    (players || []).forEach((p, i) => Tour.addPlayer(t, Object.assign({}, p, { key: keys[i] })));
    const w = (s.winners || []).map(i => keys[i]).filter(Boolean);
    if (s.draw || !w.length) keys.forEach(k => { t.pts[k] += Tour.DRAW; });
    else w.forEach(k => { t.pts[k] += Tour.WIN; t.wins[k] += 1; });
    t.hist.push({ id: t.list[t.idx], w: s.draw ? [] : w, draw: !!s.draw || !w.length });
    t.idx++;
    if (t.idx >= t.n) t.done = true;
    return true;
  },
  /* remplace le jeu de la manche en cours par un autre de la sélection */
  swap(t, ok) {
    const cur = t.list[t.idx];
    const pool = t.games.filter(id => id !== cur && (!ok || ok(id)));
    if (!pool.length) return false;
    t.list[t.idx] = U.choice(pool);
    return true;
  },
  table(t) {
    const rows = t.players.map(p => ({ p, pts: t.pts[p.key] || 0, wins: t.wins[p.key] || 0 }))
      .sort((a, b) => b.pts - a.pts || b.wins - a.wins);
    rows.forEach((r, i) => { r.rank = i && rows[i - 1].pts === r.pts && rows[i - 1].wins === r.wins ? rows[i - 1].rank : i + 1; });
    return rows;
  },
  /* ---------- affichage ---------- */
  standingsEl(t) {
    const rows = Tour.table(t), MED = ['🥇', '🥈', '🥉'];
    const colorOf = k => PCOLORS[Math.max(0, t.players.findIndex(p => p.key === k)) % PCOLORS.length];
    const tbl = U.h('div.tr-table', null, rows.map(r => U.h('div.tr-row' + (r.rank === 1 && t.idx ? '.lead' : ''), { style: { '--pc': colorOf(r.p.key) } },
      U.h('span.tr-rk', null, t.idx ? (MED[r.rank - 1] || r.rank + 'ᵉ') : '·'),
      U.h('span.tr-av', null, r.p.avatar),
      U.h('span.tr-nm', null, r.p.name),
      U.h('span.tr-w', null, r.wins ? r.wins + ' 🏆' : ''),
      U.h('b.tr-pts', null, r.pts + ' pt' + (r.pts > 1 ? 's' : '')))));
    const strip = U.h('div.tr-strip', null, t.list.map((id, i) => {
      const h = t.hist[i], g = GAMES[id];
      const who = !h ? null : h.draw ? '🤝' : h.w.map(k => (t.players.find(p => p.key === k) || {}).avatar || '?').join('');
      return U.h('div.tr-m' + (i === t.idx && !t.done ? '.now' : '') + (h ? '.done' : ''), { title: g ? g.name : id },
        U.h('span.tr-mi', null, g ? ICONS.el(id, 26) : '?'), U.h('span.tr-mw', null, who || String(i + 1)));
    }));
    return U.h('div.tr-box', null, tbl, strip, U.h('p.tr-rule', null, 'Victoire 3 pts · égalité 1 pt pour tous'));
  },
  nextCard(t) {
    const id = Tour.current(t), g = GAMES[id];
    return U.h('div.tr-next', { style: { '--gc': g.color } },
      U.h('div.tr-nk', null, 'Manche ' + (t.idx + 1) + ' / ' + t.n),
      window.SCENES && SCENES.has(id) ? U.h('div.tr-ns', null, SCENES.el(id)) : U.h('div.tr-ns', null, ICONS.el(id, 64)),
      U.h('div.tr-nn', null, g.name), U.h('div.tr-nt', null, g.tag));
  },
  podiumEl(t) {
    const rows = Tour.table(t);
    const champs = rows.filter(r => r.rank === 1);
    const order = [rows.find(r => r.rank === 2), rows[0], rows.find(r => r.rank === 3)];
    return U.h('div.tr-final', null,
      U.h('div.tr-cup', null, '🏆'),
      U.h('h2.tr-champ', null, champs.map(r => r.p.avatar + ' ' + r.p.name).join(' & ') + (champs.length > 1 ? ' gagnent le tournoi !' : ' gagne le tournoi !')),
      Podium3D.upgrade(U.h('div.tr-podium', null, order.map((r, k) => r ? U.h('div.tr-step.s' + [2, 1, 3][k], null,
        U.h('span.tr-pav', null, r.p.avatar), U.h('span.tr-pn', null, r.p.name), U.h('span.tr-pp', null, r.pts + ' pt' + (r.pts > 1 ? 's' : '')),
        U.h('div.tr-blk', null, String(r.rank))) : U.h('div.tr-step.empty'))),
        order.filter(Boolean).map(r => ({ avatar: r.p.avatar, color: r.p.color, name: r.p.name, rank: r.rank, label: r.pts + ' pt' + (r.pts > 1 ? 's' : ''), mood: r.rank === 1 ? 'win' : 'ok' })), { step: 0.9 }));
  },
  /* jeux jouables avec ce nombre de joueurs (les jeux solo ne comptent pas) */
  fits(id, total) { const g = GAMES[id]; return g && g.seats.max >= 2 && total >= g.seats.min && total <= g.seats.max; },
};
window.Tour = Tour;

/* Grille de sélection des jeux : numéros dans l'ordre des touches */
function tourGamePicker(sel, total, onChange) {
  const wrap = U.h('div');
  const draw = () => {
    wrap.innerHTML = '';
    const ok = GAME_ORDER.filter(id => Tour.fits(id, total));
    for (let i = sel.length - 1; i >= 0; i--) if (!ok.includes(sel[i])) sel.splice(i, 1);
    wrap.append(U.h('div.tr-quick', null,
      U.h('button.btn.ghost.small-btn', { onclick: () => { sel.splice(0, sel.length, ...ok); Sfx.play('tap'); draw(); onChange(); } }, 'Tout'),
      U.h('button.btn.ghost.small-btn', { onclick: () => { sel.splice(0, sel.length, ...U.shuffle(ok.slice()).slice(0, 5)); Sfx.play('tap'); draw(); onChange(); } }, '🎲 5 au hasard'),
      U.h('button.btn.ghost.small-btn', { disabled: !sel.length, onclick: () => { sel.length = 0; Sfx.play('tap'); draw(); onChange(); } }, 'Effacer')));
    wrap.append(U.h('div.game-grid.compact.tr-grid', null, ok.map(id => {
      const k = sel.indexOf(id);
      const c = gameCard(id, () => { const j = sel.indexOf(id); if (j >= 0) sel.splice(j, 1); else sel.push(id); Sfx.play('tap'); draw(); onChange(); }, k >= 0);
      if (k >= 0) c.append(U.h('span.tr-num', null, String(k + 1)));
      return c;
    })));
    const off = GAME_ORDER.filter(id => !ok.includes(id) && GAMES[id].seats.max >= 2).length;
    if (off) wrap.append(U.h('p.note', null, off + ' jeu' + (off > 1 ? 'x' : '') + ' ne se joue' + (off > 1 ? 'nt' : '') + ' pas à ' + total + ' et ' + (off > 1 ? 'sont masqués' : 'est masqué') + '.'));
  };
  draw();
  return wrap;
}

function tourCountBlock(st, onChange) {
  const val = U.h('b.tr-cnt', null, String(st.n));
  const set = d => { st.n = U.clamp(st.n + d, 2, 20); val.textContent = st.n; Sfx.play('tap'); onChange(); };
  return U.h('div.opt', null, U.h('label', null, 'Nombre de manches'),
    U.h('div.tr-step-in', null, U.h('button.seg-b', { onclick: () => set(-1) }, '−'), val, U.h('button.seg-b', { onclick: () => set(1) }, '+')));
}

function tourOrderBlock(st, onChange) {
  return U.h('div.opt', null, U.h('label', null, 'Ordre des jeux'),
    U.h('div.seg', null, [[false, 'Dans l\'ordre choisi'], [true, 'Au hasard']].map(([v, l]) =>
      U.h('button.seg-b' + (st.shuffle === v ? '.on' : ''), { onclick: () => { st.shuffle = v; Sfx.play('tap'); onChange(); } }, l))));
}

/* Décor « tournoi » sur les écrans de menu (papier doré, étoiles, bandeau) */
function tourTheme(on) { document.body.classList.toggle('tour-on', !!on); }

/* Ce que voient les invités pendant que l'hôte prépare le tournoi */
function tourPrepBlock(s, tp) {
  const games = (tp.games || []).filter(id => GAMES[id]);
  s.append(U.h('div.tp-card', null,
    U.h('div.tp-cup', null, '🏆'),
    U.h('div.tp-t', null, 'L\'hôte prépare un tournoi !'),
    U.h('div.tp-s', null, games.length ? tourSummary({ n: tp.n, shuffle: tp.shuffle, games }) : 'Il choisit les jeux…'),
    games.length ? U.h('div.tp-games', null, games.map(id => U.h('span.tp-g', { style: { '--gc': GAMES[id].color } }, ICONS.el(id, 26), U.h('span', null, GAMES[id].name)))) : null));
  s.append(U.h('div.waiting', null, U.h('span.dots', null, '⏳'), ' Le tournoi commence dès que l\'hôte le lance.'));
}

function tourSummary(st) {
  const k = st.games.length;
  if (!k) return '👉 Touche les jeux du tournoi (au moins un).';
  if (st.n > k) return st.n + ' manches avec ' + k + ' jeu' + (k > 1 ? 'x' : '') + ' : certains reviendront plusieurs fois.';
  if (st.n < k) return st.n + ' manches : ' + (st.shuffle ? st.n + ' jeux tirés au sort parmi les ' + k : 'les ' + st.n + ' premiers jeux choisis') + '.';
  return st.n + ' manches, un jeu par manche.';
}

/* ======================= TOURNOI SUR UN TÉLÉPHONE ======================= */
function tourSetup() {
  stopAll();
  const st = Object.assign({ humans: 2, bots: 0, n: 5, shuffle: false, games: [] }, Store.get('tourSetup', {}));
  st.games = st.games.filter(id => GAMES[id]);
  const names = Store.get('localNames', []), avs = Store.get('localAvatars', []);
  names[0] = App.profile.name; avs[0] = App.profile.avatar;
  for (let i = 1; i < 4; i++) { if (!names[i]) names[i] = 'Joueur ' + (i + 1); if (!avs[i]) avs[i] = AVATARS[(AVATARS.indexOf(avs[0]) + i * 3) % AVATARS.length]; }
  const saved = Store.get('tour', null);
  const s = screen('tour-setup', pickGame);
  const draw = () => {
    st.humans = U.clamp(st.humans, 1, 4); st.bots = U.clamp(st.bots, 0, 4 - st.humans);
    if (st.humans + st.bots < 2) st.bots = 2 - st.humans;
    const total = st.humans + st.bots;
    s.innerHTML = '';
    tourTheme(true);
    s.append(header('Tournoi', pickGame));
    if (saved && !saved.done && saved.local) {
      s.append(U.h('button.menu-btn.c4.tr-resume', { onclick: () => { Sfx.play('tap'); tourIntro(saved); } },
        U.h('span.mi', null, '🏆'), U.h('span', null, U.h('b', null, 'Reprendre le tournoi'), U.h('small', null, 'manche ' + (saved.idx + 1) + ' / ' + saved.n + ' · ' + saved.players.map(p => p.avatar).join(' ')))));
    }
    s.append(U.h('p.tagline', null, 'Plusieurs jeux à la suite, un classement général : 3 points par victoire.'));
    s.append(U.h('div.opt', null, U.h('label', null, 'Joueurs'),
      U.h('div.seg', null, U.range(4).map(i => U.h('button.seg-b' + (st.humans === i + 1 ? '.on' : ''), { onclick: () => { st.humans = i + 1; Sfx.play('tap'); draw(); } }, String(i + 1))))));
    s.append(U.h('div.opt', null, U.h('label', null, 'Robots'),
      U.h('div.seg', null, U.range(4).map(i => U.h('button.seg-b' + (st.bots === i ? '.on' : ''), { disabled: st.humans + i > 4 || st.humans + i < 2, onclick: () => { st.bots = i; Sfx.play('tap'); draw(); } }, String(i))))));
    const plist = U.h('div.plist');
    for (let i = 0; i < st.humans; i++) {
      const inp = U.h('input', { value: names[i], maxlength: 14 });
      inp.addEventListener('input', () => { names[i] = inp.value; if (i === 0) { App.profile.name = inp.value; saveProfile(); } });
      const ab = U.h('button.av-small', { onclick: () => avatarPicker(avs[i], a => { avs[i] = a; ab.textContent = a; if (i === 0) { App.profile.avatar = a; saveProfile(); } }) }, avs[i]);
      plist.append(U.h('div.prow', { style: { '--pc': PCOLORS[i] } }, ab, inp));
    }
    for (let i = 0; i < st.bots; i++) plist.append(U.h('div.prow.bot', { style: { '--pc': PCOLORS[st.humans + i] } }, U.h('span.av-small', null, '🤖'), U.h('span.bn', null, BOT_NAMES[i])));
    s.append(plist);
    const info = U.h('p.tr-sum');
    const go = U.h('button.btn.big.play');
    const refresh = () => { info.textContent = tourSummary(st); go.disabled = !st.games.length; go.textContent = '🏆 Lancer le tournoi'; Store.set('tourSetup', st); };
    s.append(tourCountBlock(st, refresh), tourOrderBlock(st, refresh));
    s.append(U.h('h3', null, 'Jeux du tournoi'), tourGamePicker(st.games, total, refresh), info, go);
    go.onclick = async () => {
      if (!st.games.length) return;
      if (saved && !saved.done && saved.local && !(await ask('Un tournoi est en cours. Le remplacer par un nouveau ?', 'Nouveau tournoi'))) return;
      Store.set('localNames', names); Store.set('localAvatars', avs);
      const players = [];
      for (let i = 0; i < st.humans; i++) players.push({ key: 'h' + i, name: (names[i] || '').trim() || 'Joueur ' + (i + 1), avatar: avs[i], bot: false });
      for (let i = 0; i < st.bots; i++) players.push({ key: 'b' + i, name: BOT_NAMES[i], avatar: '🤖', bot: true });
      const t = Tour.create(players, st.games, st.n, st.shuffle);
      t.local = true;
      Store.set('tour', t);
      Sfx.play('go');
      tourIntro(t);
    };
    refresh();
  };
  draw();
}

/* Écran entre deux manches : classement + prochain jeu */
function tourIntro(t) {
  stopAll();
  // jeux retirés de l'appli depuis le début du tournoi : on les remplace
  t.games = t.games.filter(id => GAMES[id]);
  if (!t.games.length) { Store.set('tour', null); return tourSetup(); }
  t.list = t.list.map(id => GAMES[id] ? id : U.choice(t.games));
  if (t.done) return tourFinal(t);
  const quit = async () => { if (await ask('Quitter le tournoi ? Tu pourras le reprendre plus tard.', 'Quitter')) tourSetup(); };
  const s = screen('tour', quit);
  const id = Tour.current(t), g = GAMES[id];
  const opts = Object.assign({}, (Store.get('setup_' + id, null) || {}).opts || {});
  if (id === 'mots' && window.loadMots) window.loadMots();
  if (id === 'quiz' && window.loadQuiz) window.loadQuiz();
  if (id === 'exagere' && window.loadExagere) window.loadExagere();
  const draw = () => {
    s.innerHTML = '';
    tourTheme(true);
    s.append(header('Tournoi', quit));
    s.append(Tour.nextCard(t));
    s.append(U.h('button.btn.big.play', { onclick: () => {
      const su = Store.get('setup_' + id, null) || { humans: 1, bots: 0, opts: {} };
      su.opts = opts; Store.set('setup_' + id, su);
      Sfx.play('go'); tourPlay(t, opts);
    } }, '▶ Jouer à ' + g.name));
    const ob = optionsBlock(g, opts, draw);
    if (ob) s.append(U.h('details.tr-opts', null, U.h('summary', null, '⚙️ Réglages du jeu'), ob));
    s.append(U.h('h3', null, t.idx ? 'Classement' : 'Les joueurs'), Tour.standingsEl(t));
    if (t.games.length > 1) s.append(U.h('button.btn.ghost.small-btn.tr-swap', { onclick: () => {
      if (Tour.swap(t, x => Tour.fits(x, t.players.length))) { Store.set('tour', t); Sfx.play('flip'); tourIntro(t); }
    } }, '🔁 Changer ce jeu'));
  };
  draw();
}

function tourPlay(t, opts) {
  stopAll(); noteRecent(Tour.current(t));
  const id = Tour.current(t);
  screen('play');
  const back = async () => { if (await ask('Quitter cette manche ? Elle ne comptera pas.', 'Quitter')) { stopAll(); tourIntro(t); } };
  App.back = back;
  const keys = t.players.map(p => p.key);
  const view = new GameView(App.root.firstChild, {
    gameId: id, me: 'humans', mono: true, canRestart: false,
    onAct: (p, a) => App.session && App.session.act(p, a),
    onQuit: (force) => force ? (stopAll(), tourIntro(t)) : back(),
    onLobby: null,
    tour: { label: () => t.done ? '🏆 Résultats du tournoi' : '🏆 Classement · manche suivante', next: () => { stopAll(); tourIntro(t); } },
  });
  App.view = view;
  t.pending = true;
  App.session = new Session(id, t.players, Object.assign({ $local: true }, opts), st => {
    if (st.over && Tour.record(t, st, keys)) Store.set('tour', t);
    view.update(st);
  });
  App.session.start();
  toast('🏆 Manche ' + (t.idx + 1) + ' / ' + t.n);
}

function tourFinal(t) {
  stopAll();
  const s = screen('tour', tourSetup);
  tourTheme(true);
  s.append(header('Tournoi terminé', home));
  s.append(Tour.podiumEl(t), U.h('h3', null, 'Classement final'), Tour.standingsEl(t));
  s.append(U.h('div.tr-end-btns', null,
    U.h('button.btn.big.play', { onclick: () => {
      const n = Tour.create(t.players, t.games, t.n, t.shuffle); n.local = true; Store.set('tour', n); Sfx.play('go'); tourIntro(n);
    } }, '🔄 Revanche'),
    U.h('button.btn.big.ghost', { onclick: tourSetup }, '⚙️ Nouveau tournoi'),
    U.h('button.btn.ghost', { onclick: home }, 'Menu')));
  Sfx.play('crown');
  confetti(s, true);
}

/* ======================= TOURNOI EN SALON (hôte) ======================= */
function tourKey(p) { return p.bot ? 'b:' + p.name : 'c:' + p.cid; }

function hostTourSetup() {
  const L = App.lobby; if (!L) return home();
  const st = Object.assign({ n: 5, shuffle: false, games: [] }, Store.get('tourSalon', {}));
  st.games = st.games.filter(id => GAMES[id]);
  // les autres joueurs voient que l'hôte prépare un tournoi (et ne peuvent plus voter pendant ce temps)
  const share = () => { L.tourPrep = { n: st.n, shuffle: st.shuffle, games: st.games.slice() }; hostBroadcastLobby(); };
  const back = () => { L.tourPrep = null; hostBroadcastLobby(); renderHostLobby(); };
  const s = screen('tour-setup', back);
  tourTheme(true);
  share();
  const draw = () => {
    const total = L.players.length;
    s.innerHTML = '';
    s.append(header('Tournoi du salon', back));
    s.append(U.h('p.tagline', null, total + ' joueur' + (total > 1 ? 's' : '') + ' dans le salon : ' + L.players.map(p => p.avatar).join(' ')));
    if (total < 4) s.append(U.h('button.btn.alt.small-btn', { onclick: () => {
      const used = L.players.filter(p => p.bot).map(p => p.name);
      L.players.push({ cid: null, name: BOT_NAMES.find(n => !used.includes(n)) || 'Robot', avatar: '🤖', bot: true });
      Sfx.play('tap'); hostBroadcastLobby(); draw();
    } }, '+ Ajouter un robot'));
    s.append(U.h('p.tp-note', null, '👀 Les autres joueurs voient que tu prépares un tournoi.'));
    if (total < 2) { s.append(U.h('p.note', null, 'Il faut au moins 2 joueurs (ajoute un robot).')); return; }
    const info = U.h('p.tr-sum'), go = U.h('button.btn.big.play', null, '🏆 Lancer le tournoi');
    const refresh = () => { info.textContent = tourSummary(st); go.disabled = !st.games.length; Store.set('tourSalon', st); share(); };
    s.append(tourCountBlock(st, refresh), tourOrderBlock(st, refresh));
    s.append(U.h('h3', null, 'Jeux du tournoi'), tourGamePicker(st.games, total, refresh), info, go);
    go.onclick = () => {
      if (!st.games.length) return;
      L.tourPrep = null;
      L.tour = Tour.create(L.players.map(p => ({ key: tourKey(p), name: p.name, avatar: p.avatar, bot: p.bot })), st.games, st.n, st.shuffle);
      L.gameId = Tour.current(L.tour); L.opts = {}; L.drawn = null;
      const id0 = L.gameId; if (id0 === 'quiz' && window.loadQuiz) window.loadQuiz(); if (id0 === 'exagere' && window.loadExagere) window.loadExagere(); if (id0 === 'mots' && window.loadMots) window.loadMots();
      L.players.forEach(p => { delete p.vote; });
      Sfx.play('go');
      hostBroadcastLobby(); renderHostLobby();
    };
    refresh();
  };
  draw();
}

/* Partie du salon : partie de tournoi ? */
function hostTourBegin(L, ps) {
  if (!L.tour || L.tour.done) return null;
  L.tour.pending = true;
  return ps.map(tourKey);
}

/* Bloc affiché dans le salon pendant un tournoi (hôte et invités) */
function tourLobbyBlock(s, L, isHost) {
  const t = L.tour;
  if (t.done) {
    s.append(Tour.podiumEl(t), U.h('h3', null, 'Classement final'), Tour.standingsEl(t));
    if (isHost) s.append(U.h('div.tr-end-btns', null,
      U.h('button.btn.big.play', { onclick: () => {
        L.tour = Tour.create(t.players, t.games, t.n, t.shuffle); L.gameId = Tour.current(L.tour); L.opts = {};
        Sfx.play('go'); hostBroadcastLobby(); renderHostLobby();
      } }, '🔄 Revanche'),
      U.h('button.btn.big.ghost', { onclick: () => { L.tour = null; hostBroadcastLobby(); renderHostLobby(); } }, 'Fermer le tournoi')));
    else s.append(U.h('div.waiting', null, '🏆 Tournoi terminé ! L\'hôte choisit la suite…'));
    return;
  }
  s.append(Tour.nextCard(t));
  const g = GAMES[L.gameId];
  if (isHost) {
    s.append(U.h('button.btn.big.play', { disabled: L.players.filter(p => !p.bot).length > g.seats.max, onclick: hostStartGame }, '▶ Lancer la manche ' + (t.idx + 1)));
  } else s.append(U.h('div.waiting', null, U.h('span.dots', null, '⏳'), ' L\'hôte va lancer la manche…'));
  const ob = optionsBlock(g, L.opts, () => { hostBroadcastLobby(); renderHostLobby(); }, !isHost);
  if (ob) s.append(U.h('details.tr-opts', null, U.h('summary', null, '⚙️ Réglages du jeu'), ob));
  s.append(U.h('h3', null, t.idx ? 'Classement' : 'Les joueurs'), Tour.standingsEl(t));
  if (isHost) s.append(U.h('div.tr-end-btns', null,
    t.games.length > 1 ? U.h('button.btn.ghost.small-btn', { onclick: () => {
      if (Tour.swap(t, x => Tour.fits(x, L.players.length))) { L.gameId = Tour.current(t); L.opts = {}; Sfx.play('flip'); hostBroadcastLobby(); renderHostLobby(); }
    } }, '🔁 Changer ce jeu') : null,
    U.h('button.btn.ghost.small-btn', { onclick: async () => {
      if (await ask('Arrêter le tournoi en cours ?', 'Arrêter')) { L.tour = null; hostBroadcastLobby(); renderHostLobby(); }
    } }, '✖ Arrêter le tournoi')));
}
