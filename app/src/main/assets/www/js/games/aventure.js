/* La Course aux étoiles : le grand jeu de plateau.
   Ce fichier contient le plateau, les règles et les robots ; l'affichage est dans aventure-ui.js.
   Tout l'état est dans « s » (sérialisable) : ça marche donc tel quel en WiFi, en ligne et sur un seul téléphone. */
'use strict';
(function () {
  const STAR = 20, SALE = 10, START_COINS = 10, READY = 60000, SPIN = 4200, CAP = 90000;
  const STEP = 400, DICE = 1500;

  /* ---------- le plateau ----------
     Les plateaux sont décrits dans aventure-maps.js. N, PREV… désignent celui de la partie en cours de calcul :
     chaque entrée du jeu (init, act, tick, bot, affichage) appelle use(s) d'abord. */
  const MAPS = window.__AV_MAPS;
  let MAP, N, PREV, START, SITES, ZONES;
  const use = s => { const m = MAPS.get(s && s.map); if (m !== MAP) { MAP = m; N = m.N; PREV = m.PREV; START = m.start; SITES = m.sites; ZONES = m.zones; } return m; };
  use();
  const price = s => s.sale ? SALE : STAR;             // étoile en soldes : événement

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

  /* ---------- objets ----------
     to : il faut choisir un joueur · passif : sert tout seul · min : ambiance minimale (0 gentil, 1 normal, 2 sans pitié) */
  const BAG = 3, TRAP = 8, MEAN = { gentil: 0, normal: 1, pitie: 2 };
  const ITEMS = {
    double: { e: '🎲', n: 'Double dé', c: 5, d: 'Lance deux dés ce tour-ci' },
    pipe: { e: '🎯', n: 'Dé pipé', c: 8, d: 'Choisis ton chiffre, de 1 à 6' },
    shield: { e: '🛡️', n: 'Bouclier', c: 6, d: 'Bloque tout seul la prochaine attaque', passif: 1 },
    tele: { e: '🔭', n: 'Longue-vue', c: 20, d: 'T\'emmène juste devant l\'étoile' },
    snail: { e: '🐌', n: 'Dé escargot', c: 4, d: 'Un joueur ne fera que 1 à 3 au prochain dé', to: 1 },
    trap: { e: '🪤', n: 'Piège', c: 5, d: 'Posé sur ta case : le prochain qui y passe te donne ' + TRAP + ' pièces' },
    magnet: { e: '🧲', n: 'Aimant', c: 8, d: '', to: 1 },
    pick: { e: '🧤', n: 'Pickpocket', c: 7, d: 'Vole un objet au hasard à un joueur', to: 1, min: 1 },
    swap: { e: '🔄', n: 'Échange', c: 10, d: 'Échange ta place avec un joueur', to: 1 },
    sand: { e: '⏳', n: 'Sablier', c: 10, d: 'Un joueur passe son prochain tour', to: 1, min: 1 },
  };
  const pull = s => [5, 10, 15][s.mean];
  const desc = (s, k) => k === 'magnet' ? 'Vole jusqu\'à ' + pull(s) + ' pièces à un joueur' : ITEMS[k].d;
  const allowed = s => Object.keys(ITEMS).filter(k => (ITEMS[k].min || 0) <= s.mean);
  const others = (s, p) => s.pl.map((_, i) => i).filter(i => i !== p);
  // joueurs qu'on peut viser avec cet objet
  function targets(s, p, k) {
    return others(s, p).filter(i => k === 'magnet' ? s.pl[i].coins > 0 : k === 'pick' ? s.pl[i].items.length > 0 : k === 'swap' ? s.pl[i].at !== s.pl[p].at : k === 'sand' ? !s.pl[i].skip : !s.pl[i].slow);
  }
  function drop(q, k) { const i = q.items.indexOf(k); if (i < 0) return false; q.items.splice(i, 1); return true; }
  // le bouclier se casse à la place de son porteur
  function blocked(s, to) { if (!drop(s.pl[to], 'shield')) return false; note(s, '🛡️', 'Le bouclier de <b>' + U.esc(pname(s, to)) + '</b> bloque tout !', 'star'); fx(s, 'crown'); return true; }
  function useItem(s, p, a, now) {
    const q = s.pl[p], k = a.item, I = ITEMS[k], me = U.esc(pname(s, p));
    if (s.used || !I || I.passif || !q.items.includes(k)) return false;
    if (I.to && !targets(s, p, k).includes(a.to)) return false;
    if (k === 'pipe' && !(a.n >= 1 && a.n <= 6)) return false;
    if (k === 'trap' && s.traps[q.at] != null) return false;
    if (k === 'tele' && N[q.at].next.includes(s.star)) return false;
    drop(q, k); s.used = true; q.used++;
    const done = (t, c, ms) => { note(s, I.e, t, c); go(s, 'item', now, ms || 1900); return true; };
    if (k === 'pipe') { s.dice = [Math.round(a.n)]; s.left = s.dice[0]; s.rolls++; q.slow = false; fx(s, 'dice'); go(s, 'dice', now, DICE); return true; }
    if (k === 'double') { s.two = true; fx(s, 'up'); return done(me + ' prend <b>deux dés</b> !', 'good', 1200); }
    if (k === 'trap') { s.traps[q.at] = p; fx(s, 'move'); return done(me + ' pose un <b>piège</b> ici…', '', 1500); }
    if (k === 'tele') { q.at = N.findIndex(n => n.next.includes(s.star)); fx(s, 'up'); return done(me + ' s\'envole <b>devant l\'étoile</b> !', 'star', 2200); }
    const to = a.to, T = s.pl[to], him = U.esc(pname(s, to));
    s.show = -1;
    if (blocked(s, to)) { go(s, 'item', now, 2000); return true; }
    if (k === 'snail') { T.slow = true; fx(s, 'down'); return done('<b>' + him + '</b> avancera comme un escargot !', 'bad'); }
    if (k === 'sand') { T.skip = true; fx(s, 'down'); return done('<b>' + him + '</b> passera son prochain tour !', 'bad'); }
    if (k === 'swap') { const x = q.at; q.at = T.at; T.at = x; fx(s, 'turn'); return done(me + ' échange sa place avec <b>' + him + '</b> !', '', 2200); }
    // vols : la victime peut esquiver
    s.atk = { k, from: p, to }; s.show = T.at; fx(s, 'pew');
    go(s, 'dodge', now, dodgeMs(s, to)); return true;
  }
  /* Filou le raton voleur : gratuit pour des pièces, 30 pièces pour une étoile (selon l'ambiance) */
  const STARFEE = 30;
  function thief(s, p, a, now) {
    const T = s.pl[a.who];
    if (!T || a.who === p || (a.star ? !s.fee || !T.stars || s.pl[p].coins < STARFEE : T.coins < 1)) return false;
    s.endTurn = true; s.show = T.at;
    if (blocked(s, a.who)) { go(s, 'item', now, 2000); return true; }
    s.atk = { k: a.star ? 'star' : 'magnet', from: p, to: a.who, ic: '🦝' }; fx(s, 'pew');
    go(s, 'dodge', now, dodgeMs(s, a.who)); return true;
  }
  /* duel : un adversaire, une mise, un mini-jeu à deux */
  const DUELS = {
    hockey: { o: { target: '3' }, how: 'Marque plus de buts que l\'autre !', v: (s, i) => s.scores[i] },
    morpion: { o: { size: 'big' }, cap: 100000, how: 'Aligne tes symboles avant l\'autre !', v: () => 0 },
    puissance4: { o: {}, cap: 150000, how: 'Aligne 4 jetons avant l\'autre !', v: () => 0 },
  };
  const ruleOf = id => MINI[id] || DUELS[id] || OLD[id];
  const stakes = (s, a, b) => { const m = Math.min(s.pl[a].coins, s.pl[b].coins); return m < 1 ? [] : m < 5 ? [m] : [5, 10, 20].filter(x => x <= m); };
  function startDuel(s, p, a, now) {
    if (a.who === p || !s.pl[a.who] || !stakes(s, p, a.who).includes(a.stake)) return false;
    const ids = Object.keys(DUELS).concat('buzzer', 'calcul').filter(id => GAMES[id] && id !== s.lastDuel), id = U.choice(ids); s.lastDuel = id;
    s.mini = { id, s: null, map: [p, a.who], stake: a.stake, ready: s.players.map((q, i) => !!q.bot || (i !== p && i !== a.who)) };
    fx(s, 'crown'); go(s, 'ready', now, s.players[p].bot && s.players[a.who].bot ? 2500 : s.net ? READY : 0); return true;
  }

  function steal(s, ok, now) {
    const { k, from, to, ic } = s.atk, me = U.esc(pname(s, from)), him = U.esc(pname(s, to)), T = s.pl[to], q = s.pl[from]; s.atk = null;
    if (k === 'star') {
      if (ok) note(s, '🦝', '<b>' + him + '</b> esquive et garde son étoile !', 'good');
      else { q.coins -= STARFEE; T.stars--; q.stars++; note(s, '🦝', 'Filou vole une <b>étoile</b> à ' + him + ' pour ' + me + ' !', 'bad'); }
    } else if (k === 'magnet') {
      const v = Math.ceil(Math.min(T.coins, pull(s)) / (ok ? 2 : 1)); T.coins -= v; give(s, from, v);
      note(s, ic || '🧲', (ok ? 'Belle esquive ! ' : '') + me + ' vole <b>' + v + ' pièce' + (v > 1 ? 's' : '') + '</b> à ' + him, ok ? '' : 'bad');
    } else if (ok) note(s, '🧤', '<b>' + him + '</b> esquive et garde ses objets !', 'good');
    else { const it = U.choice(T.items); drop(T, it); if (q.items.length < BAG) q.items.push(it); note(s, '🧤', me + ' vole <b>' + ITEMS[it].e + ' ' + ITEMS[it].n + '</b> à ' + him + ' !', 'bad'); }
    fx(s, ok ? 'good' : 'bad'); go(s, 'item', now, 2400);
  }
  function offer(s) { return U.shuffle(allowed(s)).slice(0, 4).sort((a, b) => ITEMS[a].c - ITEMS[b].c); }

  /* ---------- mini-jeux de fin de tour ----------
     o : réglages courts · how : la règle en une phrase · v(s, i) : plus c'est grand, mieux le joueur est classé.
     Les gagnants désignés par le jeu passent toujours devant. */
  const ALIVE = 1e15;
  /* fam : famille à l'écran de vote · turn : on tire au sort qui commence · net : chacun son écran (jeu à infos cachées) · min, max : nombre de joueurs pour qu'il y ait un gagnant dans le temps */
  // retirés du tirage ; gardés pour finir une partie enregistrée avant
  const OLD = {
    simon: { o: { lives: '1', from: 3, lvl: '1' }, cap: 105000, how: 'Écoute les grenouilles et répète leur mélodie sans te tromper !', v: (s, i) => s.lives[i] > 0 ? ALIVE : s.outAt[i] },
    exagere: { fam: 1, o: { qs: 'facile', rounds: '3' }, cap: 120000, how: 'Annonce plus haut que le joueur d\'avant, ou crie « T\'exagères ! »', v: (s, i) => -s.ducks[i] },
  };
  const MINI = {
    buzzer: { o: { target: '3' }, how: 'Quand le buzzer devient vert ⚡, tape le plus vite possible !', v: (s, i) => s.scores[i] },
    taupe: { o: { dur: '30' }, how: 'Tape les taupes dès qu\'elles sortent, évite les pièges !', v: (s, i) => s.scores[i] },
    calcul: { o: { target: '5', bot: '2' }, how: 'Trouve la bonne réponse avant les autres !', v: (s, i) => s.scores[i] },
    dobble: { o: { len: '15' }, how: 'Trouve sur ta carte le symbole de la carte du milieu !', v: (s, i) => s.scores[i] },
    peinture: { o: { dur: '45' }, how: 'Peins le plus de sol possible à ta couleur !', v: (s, i) => s.cnt[i] },
    toupies: { o: { target: '1' }, how: 'Pousse les autres toupies hors de l\'arène !', v: (s, i) => s.tops[i].out ? s.tops[i].fall : ALIVE },
    snake: { o: {}, how: 'Mange des pommes sans toucher les murs ni les autres !', v: (s, i) => s.snakes[i].alive ? ALIVE : s.snakes[i].deadAt },
    gravity: { o: {}, how: 'Tape pour inverser la gravité et reste en course !', v: (s, i) => s.runners[i].alive ? ALIVE : s.runners[i].deadAt },
    bombes: { o: { target: '1' }, cap: 105000, how: 'Pose tes bombes et reste le dernier debout !', v: (s, i) => s.pl[i].alive ? ALIVE : s.pl[i].deadAt },
    brique: { o: { goal: '1' }, cap: 63000, how: 'Casse ton mur de briques avant les autres !', v: (s, i) => s.b[i].cleared * 1e6 + s.b[i].score },
    laby: { fam: 1, o: { goal: '1', diff: '1', lvl: '1' }, net: 1, cap: 75000, how: 'Penche le téléphone pour mener la bille au trou doré, sans tomber !', v: (s, i) => s.k[i] + s.pr[i] },
    coffre: { fam: 1, o: { goal: '1', diff: '1', lvl: '1' }, net: 1, cap: 60000, how: 'Tourne le téléphone comme un cadran et arrête-toi quand il vibre fort !', v: (s, i) => s.k[i] + s.pr[i] },
    poulet: { o: { goal: '1', diff: '1', lvl: '1' }, net: 1, cap: 75000, how: 'Parle pour avancer, crie pour sauter, et ramène le poulet à la ferme !', v: (s, i) => s.k[i] + s.pr[i] },
    duel: { o: { target: '3', lvl: '1' }, cap: 80000, how: 'Téléphone baissé… À la cloche, relève-le le plus vite possible !', v: (s, i) => s.sc[i] },
    jam: { fam: 1, o: { goal: '1', diff: 'facile', lvl: '1' }, cap: 100000, how: 'Sors les voitures dans le bon ordre pour faire monter tous les passagers !', v: (s, i) => s.tour ? s.pts[i] : s.cl[i] * 1e6 + s.b[i].qi },
    course: { o: { tr: 'hasard', nt: '1', lvl: '1' }, cap: 90000, how: 'Un grand tour de circuit : dérape, ramasse les objets et passe la ligne en premier !', v: (s, i) => s.c[i].fin ? 1e9 - (s.c[i].fin - s.go) : s.c[i].pr },
    quatre: { o: { tank: 'petit', bio: 'hasard', lvl: '1' }, cap: 110000, how: 'Un petit plein d\'essence : va le plus loin possible avec ton 4x4 !', v: (s, i) => s.c[i].d },
    memory: { o: { pairs: '6' }, how: 'Retrouve les paires de cartes !', v: (s, i) => s.scores[i] },
    corde: { o: {}, how: 'Tape très vite pour tirer la corde de ton côté !', v: () => 0 },
    hockey: { o: { target: '2' }, how: 'Le premier à 2 buts gagne !', v: (s, i) => s.scores[i] },
    tourinf: { o: { goal: '12' }, cap: 120000, how: 'Glisse le curseur pour empiler les pièces, méfie-toi du vent : la première tour à la ligne gagne !', v: (s, i) => s.tw[i].h },
    golf: { o: { race: '1', goal: 2, lvl: '1' }, cap: 105000, how: 'Tout le monde joue en même temps : la première balle dans le trou marque. Premier à 2 trous !', v: (s, i) => s.won[i] * 1000 - s.balls[i].far },
    quiz: { fam: 1, o: { nq: 4 }, how: '4 questions : va sur la case de la bonne réponse !', v: (s, i) => s.scores[i] },
    pendu: { fam: 1, o: { one: 1, len: 'court' }, cap: 105000, how: 'Un seul mot : trouve les lettres, garde la main tant que tu as bon !', v: (s, i) => s.scores[i] },
    motmystere: { fam: 1, net: 1, o: { diff: 'facile', len: '5', rounds: '1', ms: 90000 }, cap: 100000, how: 'Trouve le mot de 5 lettres en moins d\'essais que les autres !', v: (s, i) => s.total[i] * 100 + (s.done[i] > 0 ? 20 - s.done[i] : 0) },
    mots: { fam: 1, net: 1, o: { dur: '60', cancel: '0' }, cap: 100000, how: 'Une minute : glisse le doigt sur les lettres pour former des mots !', v: (s, i) => s.scores[i] || s.found[i].length },
    morpion: { fam: 2, turn: 1, max: 3, o: { size: 'big', lvl: '1' }, cap: 100000, how: 'Aligne tes symboles avant les autres !', v: () => 0 },
    puissance4: { fam: 2, turn: 1, o: { lvl: '1' }, cap: 120000, how: 'Aligne 4 jetons avant les autres !', v: () => 0 },
    pointillo: { fam: 2, min: 3, o: { target: '1' }, cap: 100000, how: 'Pose tes cartes et aligne ta couleur en premier !', v: (s, i) => s.wins[i] },
    points: { fam: 2, turn: 1, o: { size: '3' }, cap: 105000, how: 'Trace des traits et ferme le plus de carrés !', v: (s, i) => s.scores[i] },
    trios: { fam: 2, net: 1, turn: 1, o: { win: '1' }, cap: 105000, how: 'Retrouve 3 cartes pareilles : le premier trio gagne !', v: (s, i) => s.trios[i].length },
  };
  /* ---------- niveaux ----------
     niv : niveau général de la partie (contenu commun : calculs, questions, vitesse…) ; s.lv[i] : niveau de chaque joueur, robots compris.
     NIV : réglages communs par niveau · AID : ce qui change pour un joueur facile (1) ou difficile (3) */
  const LEVELS = ['', '🙂 Facile', '😎 Normal', '🔥 Difficile'], lvP = (s, i) => (s.lv && s.lv[i]) || s.niv || 2;
  const NIV = {
    calcul: [0, { lvl: '1' }, { lvl: '2' }, { lvl: '3' }], buzzer: [0, { traps: '0' }, {}, {}], duel: [0, { traps: '0' }, {}, {}], snake: [0, { speed: '180' }, { speed: '150' }, { speed: '120' }], gravity: [0, { speed: '4.5' }, { speed: '5.5' }, { speed: '6.5' }],
    simon: [0, { from: 2 }, { from: 3 }, { from: 4 }], quiz: [0, { qs: 'enfants' }, { qs: 'mix' }, { qs: 'dur' }], exagere: [0, { qs: 'facile' }, { qs: 'mix' }, { qs: 'dur' }], motmystere: [0, {}, { diff: 'tous' }, { diff: 'tous', len: '6' }], jam: [0, { diff: 'facile' }, { diff: 'moyen' }, { diff: 'difficile' }],
    tourinf: [0, { goal: '10', meteo: '0' }, { goal: '12' }, { goal: '14' }],
    laby: [0, { diff: '1' }, { diff: '2' }, { diff: '3' }], coffre: [0, { diff: '1' }, { diff: '2' }, { diff: '3' }], poulet: [0, { diff: '1' }, { diff: '2' }, { diff: '3' }], memory: [0, { pairs: '6' }, { pairs: '6' }, { pairs: '8' }],
  };
  const AID = {
    buzzer: ['quelques centièmes offerts', 'quelques centièmes en moins'], duel: ['quelques centièmes offerts', 'quelques centièmes en moins'], taupe: ['taper à côté ne coûte rien', 'taper à côté coûte 2 points'], calcul: ['deux mauvaises réponses barrées', 'une erreur bloque plus longtemps'], dobble: ['le bon symbole finit par briller', 'une erreur bloque plus longtemps'],
    peinture: ['un peu plus rapide, plus d\'encre', 'un peu plus lent, moins d\'encre'], toupies: ['toupie plus lourde', 'toupie plus légère'], snake: ['plus de temps pour tourner devant un obstacle', 'aucun délai devant un obstacle'], gravity: ['une chute pardonnée', ''], bombes: ['un bouclier et des bombes plus fortes au départ', ''], brique: ['raquette large, balle plus lente', 'raquette étroite, balle plus rapide'],
    laby: ['labyrinthe facile', 'labyrinthe difficile'], coffre: ['coffre facile', 'coffre difficile'], poulet: ['parcours facile', 'parcours difficile'], jam: ['parking facile', 'parking difficile'], course: ['volant aidé, un peu plus rapide', 'un peu moins rapide'], simon: ['une vie de plus', ''], corde: ['tu tires plus fort', 'tu tires moins fort'],
    tourinf: ['les pièces tombent moins vite, moins de vent', 'les pièces tombent plus vite, plus de vent'], quatre: ['le 4x4 consomme moins', 'le 4x4 consomme plus'], golf: ['trou plus large et trajet affiché', ''], quiz: ['deux mauvaises réponses barrées', ''], motmystere: ['2 points de plus si tu trouves', ''], mots: ['1 point de plus par mot', ''],
  };
  const aidOf = (s, id, i) => { const l = lvP(s, i), A = AID[id]; return s.players[i].bot || !A || l === 2 ? '' : A[l === 1 ? 0 : 1]; };
  const GAIN = [5, 3, 2, 1];
  const POOL = () => Object.keys(MINI).filter(id => GAMES[id]);
  /* Choix des mini-jeux : avant la partie, chacun coche ceux qui lui plaisent (les robots ne votent pas). Personne n'a rien coché : tous les jeux. */
  const VOTE = 90000;
  const FAMS = ['⚡ Action', '🧠 Méninges', '♟️ Plateau et cartes'];
  const fits = (s, id) => { const g = GAMES[id].seats, R = MINI[id], n = s.players.length; if (n < (R.min || 0) || n > (R.max || 9)) return false; if (R.net && !s.net && s.players.filter(p => !p.bot).length > 1) return false; return s.players.length >= g.min && s.players.length <= g.max; };
  const weight = (s, id) => (s.votes || []).filter(l => l.includes(id)).length;
  const chosen = s => { const all = POOL().filter(id => fits(s, id)), l = all.filter(id => weight(s, id)); return l.length ? l : all; };
  /* Tirage pour les tours qui restent, sans remise : un jeu choisi par deux joueurs a deux fois plus de poids.
     S'il y a moins de jeux que de tours, ils passent tous, puis on retire au sort pour la suite. */
  function draw(s) {
    const need = s.rounds - s.round + 1, left = chosen(s).map(id => ({ id, w: weight(s, id) || 1 })), out = [];
    while (left.length && out.length < need) {
      let r = Math.random() * left.reduce((t, x) => t + x.w, 0), k = 0;
      while (k < left.length - 1 && (r -= left[k].w) >= 0) k++;
      out.push(left.splice(k, 1)[0].id);
    }
    U.shuffle(out); if (out.length > 1 && out[0] === s.lastMini) out.push(out.shift());
    return out;
  }
  const voted = s => s.players.every((p, i) => p.bot || s.vok[i]);
  // le guide du plateau : chacun lit à son rythme, ou passe ; on commence quand tout le monde a fini
  const guided = s => s.players.every((p, i) => p.bot || s.gok[i]);
  function startGuide(s, now) { s.gok = s.players.map(p => !!p.bot); s.show = -1; if (guided(s)) return firstStar(s, now); go(s, 'guide', now, s.net ? 240000 : 0); }
  function firstStar(s, now) { s.bag = []; note(s, '⭐', 'La première étoile est ici !', 'star'); s.show = s.star; go(s, 'show', now, 3600); }
  function startRoulette(s, now) {
    s.turn = -1;
    s.bag = s.bag.filter(id => MINI[id]); if (!s.bag.length) s.bag = draw(s);
    s.mini = { id: s.bag.shift(), s: null, ready: s.players.map(p => !!p.bot) }; s.lastMini = s.mini.id;
    go(s, 'roulette', now, SPIN);
  }
  // questions et dictionnaire : chargés dès le début, pour que les mini-jeux démarrent sans attendre
  function loadData() { ['loadQuiz', 'loadMots'].forEach(f => { try { if (window[f]) window[f](); } catch (e) { } }); }
  // esquive : 25 s au plus pour lire l'explication, le compte à rebours, puis l'essai (voir dodgeBox)
  const dodgeMs = (s, p) => s.players[p].bot ? 9000 : s.net ? 40000 : 0;
  /* Compte à rebours avant le mini-jeu. Ceux-ci ont déjà le leur, une fois le terrain affiché. */
  const COUNTS = ['taupe', 'dobble', 'peinture', 'toupies', 'snake', 'gravity', 'bombes', 'brique', 'course', 'quatre', 'corde', 'hockey', 'tourinf', 'quiz'];
  function countMini(s, now) { if (COUNTS.includes(s.mini.id)) return startMini(s, now); s.cd = 3; fx(s, 'count'); go(s, 'compte', now, 1000); }
  function startMini(s, now) {
    const m = s.mini, g = GAMES[m.id];
    const R = ruleOf(m.id), o = {}; (g.options || []).forEach(x => { o[x.key] = x.def; }); Object.assign(o, R.o, (NIV[m.id] || [])[s.niv || 2]); o.lvl = m.id === 'calcul' ? o.lvl : String(s.niv || 2); if (!s.net) o.$local = true;
    const who = m.map ? m.map.map(i => s.players[i]) : s.players;      // en duel : deux joueurs seulement
    const st = g.init(who.map((p, k) => ({ name: p.name, avatar: p.avatar, bot: !!p.bot, color: p.color, lv: lvP(s, m.map ? m.map[k] : k) })), o, now);
    st.players = st.players || JSON.parse(JSON.stringify(who)); st.fx = []; st.gameNo = (s.gameNo || 0) * 1000 + (s.mn = (s.mn || 0) + 1); st.now = now; st.seq = 1;
    if (R.turn && st.turn != null) st.turn = U.rnd(st.players.length);
    m.s = st; m.cap = now + (R.cap || CAP); s.phase = 'mini'; s.until = 0; s.limit = 0;
  }
  // un pas du mini-jeu : ses règles, puis ses robots (même principe que Session)
  const BOTS = new WeakMap();
  function tickMini(s, now) {
    const m = s.mini, st = m.s, g = GAMES[m.id]; let ch = false;
    if (m.end) { if (now < m.end) return false; return endMini(s, now); }
    st.players.forEach((p, i) => { p.bot = s.players[m.map ? m.map[i] : i].bot; });
    if (g.tick) ch = g.tick(st, now) || ch;
    if (!st.over && g.waiting && g.bot) {
      let at = BOTS.get(st); if (!at) BOTS.set(st, at = {});
      for (const p of g.waiting(st) || []) {
        if (!st.players[p] || !st.players[p].bot) { delete at[p]; continue; }
        if (!at[p]) at[p] = now + (g.botDelay || 700) + U.rnd(400);
        else if (now >= at[p]) { delete at[p]; const l0 = st.lvl; st.lvl = lvRob(st, p); const a = g.bot(st, p, now); st.lvl = l0; if (a) ch = g.act(st, p, a, now) || ch; }
      }
    }
    if (!st.over && now >= m.cap) { st.over = true; st.winners = []; m.late = true; ch = true; fx(st, 'go'); }
    if (st.over) { m.end = now + 1600; ch = true; }
    return syncMini(s, now, ch);
  }
  function syncMini(s, now, ch) {
    const st = s.mini.s; if (!ch) return false;
    st.now = now; st.seq = (st.seq || 0) + 1; (st.fx || []).forEach(f => fx(s, f)); st.fx = []; return true;
  }
  // rang de chacun (0 = premier) ; les ex æquo ont le même rang
  function ranksOf(m) {
    const st = m.s, val = i => ruleOf(m.id).v(st, i) || 0, win = i => (st.winners || []).includes(i) ? 1 : 0;
    const better = (a, b) => win(a) !== win(b) ? win(a) > win(b) : val(a) > val(b);
    return st.players.map((_, i) => st.players.filter((_, j) => j !== i && better(j, i)).length);
  }
  function endMini(s, now) {
    const m = s.mini, r = ranksOf(m), tie = r.every(x => x === 0);
    if (m.map) {
      s.mini = null;
      if (tie) { note(s, '🤝', 'Égalité ! Chacun garde ses pièces.', ''); fx(s, 'flip'); }
      else {
        const w = m.map[r.indexOf(0)], l = m.map[1 - r.indexOf(0)], v = Math.min(m.stake, s.pl[l].coins); s.pl[l].coins -= v; give(s, w, v); s.pl[w].duel++;
        note(s, '⚔️', '<b>' + U.esc(pname(s, w)) + '</b> gagne le duel et <b>' + v + ' pièce' + (v > 1 ? 's' : '') + '</b> !', 'star'); fx(s, 'win');
      }
      s.endTurn = true; go(s, 'item', now, 3000); return true;
    }
    s.res = { id: m.id, late: !!m.late, rows: r.map((k, p) => ({ p, k, v: tie ? 2 : GAIN[k] })).sort((a, b) => a.k - b.k) };
    s.res.rows.forEach(x => { s.pl[x.p].coins += x.v; if (x.k === 0 && !tie) s.pl[x.p].mini++; });
    // au tour suivant, le gagnant commence, puis on suit le classement (ex æquo : on garde l'ordre d'avant)
    if (!tie) { const o = s.order; s.order = o.slice().sort((a, b) => r[a] - r[b] || o.indexOf(a) - o.indexOf(b)); s.res.go = s.round < s.rounds ? s.order[0] : -1; }
    s.mini = null; fx(s, 'win'); go(s, 'result', now, 5000); return true;
  }

  /* ---------- déroulement ---------- */
  const cur = s => s.order[s.oi];
  const lastRounds = s => s.rounds <= 5 ? 1 : 3;
  const isFinal = s => s.round > s.rounds - lastRounds(s);
  function go(s, phase, now, ms) { s.phase = phase; s.until = ms ? now + ms : 0; s.limit = 0; }   // aucun temps limite pour jouer son tour
  function note(s, ic, t, k) { s.note = { ic, t: t.replace(/ ([!?:…])/g, '\u00a0$1'), k: k || '', id: ((s.note && s.note.id) || 0) + 1 }; }
  function give(s, p, n) {
    const q = s.pl[p], v = Math.max(-q.coins, n);
    q.coins += v; s.gain = { p, v, id: ((s.gain && s.gain.id) || 0) + 1 }; return v;
  }
  // l'étoile apparaît à portée : ni sous le nez de quelqu'un, ni à l'autre bout de l'île.
  // Elle tombe plutôt sur la route de ceux qui ont le moins d'étoiles, et jamais exprès sur celle du joueur qui vient d'en acheter une (last)
  function moveStar(s, last) {
    const free = SITES.filter(i => i !== s.star), least = Math.min(...s.pl.filter((_, i) => i !== last).map(q => q.stars));
    const poor = s.pl.filter((q, i) => i !== last && q.stars === least), rich = s.pl.filter(q => !poor.includes(q)), near = (l, i) => Math.min(...l.map(q => dist(q.at, i)));
    let ok = free.filter(i => near(s.pl, i) >= 4 && near(poor, i) <= 14);
    if (!ok.length) ok = free.filter(i => near(s.pl, i) > 0);
    if (rich.length) {   // avance des moins riches sur les autres, en cases
      const lead = i => near(rich, i) - near(poor, i), far = free.filter(i => near(s.pl, i) >= 3 && near(poor, i) <= 20);
      const good = [ok, far].map(l => l.filter(i => lead(i) >= 3)).find(l => l.length);
      ok = good || ok.concat(far).sort((a, b) => lead(b) - lead(a)).slice(0, 1);
    }
    s.star = U.choice(ok);
  }
  function beginTurn(s, now) {
    s.turn = cur(s); s.left = 0; s.dice = []; s.asked = s.shopped = s.used = s.two = s.moved = false; s.show = -1;
    const q = s.pl[s.turn];
    if (q.skip) { q.skip = false; note(s, '⏳', '<b>' + U.esc(pname(s, s.turn)) + '</b> passe son tour !', 'bad'); fx(s, 'down'); return go(s, 'skip', now, 1900); }
    go(s, 'roll', now, 0);
  }
  function nextTurn(s, now) {
    s.oi++;
    if (s.oi < s.order.length) return beginTurn(s, now);
    s.oi = 0; startRoulette(s, now);
  }
  const value = (s, i) => s.pl[i].stars * 1000 + s.pl[i].coins;
  /* étoiles bonus de fin de partie */
  const AWARDS = {
    mini: ['🎮', 'Roi des mini-jeux', 'mini-jeux gagnés', 'mini-jeu gagné', 'Cette étoile est pour celui qui a <b>gagné le plus de mini-jeux</b>.'], steps: ['👟', 'Grand voyageur', 'cases parcourues', 'case parcourue', 'Cette étoile est pour celui qui a <b>parcouru le plus de cases</b>.'], bad: ['🌧️', 'Le plus malchanceux', 'cases rouges', 'case rouge', 'Pour consoler celui qui est tombé <b>le plus souvent sur les cases rouges</b>.'],
    used: ['🎒', 'Roi de la débrouille', 'objets utilisés', 'objet utilisé', 'Cette étoile est pour celui qui a <b>utilisé le plus d\'objets</b>.'], duel: ['⚔️', 'Roi des duels', 'duels gagnés', 'duel gagné', 'Cette étoile est pour celui qui a <b>gagné le plus de duels</b>.'],
  };
  function ending(s, now) {
    s.turn = -1; s.show = -1; s.res = null;
    s.awards = s.bonus ? U.shuffle(Object.keys(AWARDS)).filter(k => Math.max(...s.pl.map(q => q[k])) > 0 && new Set(s.pl.map(q => q[k])).size > 1).slice(0, s.rounds <= 5 ? 2 : 3) : [];
    s.bon = s.pl.map(() => 0); s.robots = s.players.every(p => p.bot); fx(s, 'go'); go(s, 'bilan', now, s.robots ? 3000 : 8000);
  }
  function nextAward(s, now) {
    const k = s.awards.shift();
    if (!k) { s.award = null; s.podium = s.pl.map((_, i) => i).sort((a, b) => value(s, b) - value(s, a)).map(i => ({ p: i, k: s.pl.filter((_, j) => value(s, j) > value(s, i)).length })); s.why = window.__AV_AIDE ? window.__AV_AIDE.why(s) : ''; fx(s, 'go'); return go(s, 'podium', now, s.robots ? 7500 : 11000); }
    const v = Math.max(...s.pl.map(q => q[k])), who = s.pl.map((_, i) => i).filter(i => s.pl[i][k] === v), A = AWARDS[k];
    s.award = { e: A[0], n: A[1], d: A[4], vals: s.pl.map(q => q[k]), at: now, t: v + ' ' + A[v > 1 ? 2 : 3], who, id: ((s.award && s.award.id) || 0) + 1 }; fx(s, 'turn'); go(s, 'award', now, s.robots ? 4200 : 8000);
  }
  function finish(s) {
    const best = Math.max(...s.pl.map((_, i) => value(s, i)));
    s.winners = s.pl.map((_, i) => i).filter(i => value(s, i) === best);
    s.draw = s.winners.length === s.pl.length && s.pl.length > 1;
    s.over = true; s.phase = 'end'; s.turn = -1;
    const w = s.pl[s.winners[0]];
    s.msg = '⭐ <b>' + w.stars + '</b> étoile' + (w.stars > 1 ? 's' : '') + ' et 🪙 <b>' + w.coins + '</b> pièces après ' + s.rounds + ' tours'; if (s.why) s.msg = s.why;
  }
  // le pion vient d'arriver sur une case (ou de régler l'étoile) : on continue, ou la case fait son effet
  // sur la case de départ du tour (pas encore bougé) : ni piège ni étoile, il faut y arriver
  function resume(s, now) {
    const q = s.pl[s.turn], own = s.traps[q.at];
    if (s.moved && own != null && own !== s.turn) {
      delete s.traps[q.at];
      if (!blocked(s, s.turn)) {
        const v = Math.min(q.coins, TRAP); q.coins -= v; s.pl[own].coins += v; s.gain = { p: s.turn, v: -v, id: ((s.gain && s.gain.id) || 0) + 1 };
        note(s, '🪤', 'Clac ! <b>' + v + ' pièce' + (v > 1 ? 's' : '') + '</b> pour ' + U.esc(pname(s, own)), 'bad'); fx(s, 'bad');
      }
      return go(s, 'trap', now, 1900);
    }
    if (s.moved && q.at === s.star && !s.asked) {
      s.asked = true;
      if (q.coins >= price(s)) return go(s, 'star', now, 0);
      note(s, '⭐', 'Il manque <b>' + (price(s) - q.coins) + '</b> pièces pour l\'étoile !', 'bad'); fx(s, 'down');
      return go(s, 'poor', now, 1300);
    }
    if (N[q.at].t === 's' && !s.shopped && q.items.length < BAG && q.coins >= 4) { s.shopped = true; s.offer = offer(s); fx(s, 'turn'); return go(s, 'shop', now, 0); }
    if (s.left > 0) {
      if (N[q.at].next.length > 1) return go(s, 'fork', now, 0);
      s.to = N[q.at].next[0]; return go(s, 'move', now, STEP);
    }
    tile(s, now);
  }
  function tile(s, now) {
    const p = s.turn, q = s.pl[p], t = N[q.at].t, k = isFinal(s) ? 2 : 1;
    const foes = others(s, p);
    if (t === 'd' && foes.some(i => stakes(s, p, i).length)) { fx(s, 'turn'); return go(s, 'duel', now, 0); }
    if (t === 'v') { s.fee = s.mean === 2 || (s.mean === 1 && Math.random() < 0.35); if (foes.some(i => s.pl[i].coins > 0 || (s.fee && s.pl[i].stars && q.coins >= STARFEE))) { fx(s, 'turn'); return go(s, 'thief', now, 0); } }
    if (t === 'i' && q.items.length < BAG) {
      const it = U.choice(['double', 'pipe', 'shield', 'snail', 'trap', 'magnet']); q.items.push(it);
      note(s, '🎁', 'Un cadeau : <b>' + ITEMS[it].e + ' ' + ITEMS[it].n + '</b> !', 'good'); fx(s, 'crown');
    } else if ('bsidv'.includes(t)) { note(s, '🔵', '<b>+' + 3 * k + ' pièces</b>', 'good'); give(s, p, 3 * k); fx(s, 'good'); }
    else if (t === 'r') { const v = -give(s, p, -3 * k); note(s, '🔴', v ? '<b>−' + v + ' pièce' + (v > 1 ? 's' : '') + '</b>' : 'Ouf, plus rien à perdre !', 'bad'); fx(s, 'bad'); q.bad++; }
    else return surprise(s, p, now);
    go(s, 'tile', now, t === 'i' ? 2000 : 1500);
  }
  /* ---------- événements de l'île (cases ❓) ----------
     Deux temps : l'animation (phase « event », dessinée par aventure-ev.js), puis l'effet et son message.
     t : annonce · ms : durée de l'animation · ok : possible maintenant ? · do : effet. ev.who : joueur touché, ev.to : case d'arrivée ou second joueur */
  const names = (s, l) => l.map(i => U.esc(pname(s, i))).join(', ');
  const poorest = s => s.pl.map((_, i) => i).sort((a, b) => value(s, a) - value(s, b))[0];
  const lose = (s, i, n) => { const v = Math.min(s.pl[i].coins, n); s.pl[i].coins -= v; return v; };
  const pc = v => v + ' pièce' + (v > 1 ? 's' : '');
  const say = (k, w, d) => (MAP.txt[k] || {})[w] || d;
  const EVENTS = {
    coffre: { e: '🧰', t: 'Qu\'est-ce qui brille dans le sable ?', ms: 2600, w: 2, prep: (s, ev) => { ev.v = 3 + U.rnd(4); }, do: (s, ev, p) => { give(s, p, ev.v); note(s, '🧰', 'Un trésor : <b>+' + ev.v + ' pièces</b> !', 'good'); fx(s, 'good'); } },
    vague: { e: '🌊', t: 'Une vague géante arrive !', ms: 3800, fx: 'splash', do: s => { s.pl.forEach((_, i) => lose(s, i, 3)); note(s, say('vague', 'e', '🌊'), say('vague', 'r', 'Tout le monde est trempé') + ' : <b>−3 pièces</b> chacun', 'bad'); fx(s, 'splash'); } },
    maree: { e: '⭐', t: 'La mer emporte l\'étoile…', ms: 2800, fx: 'splash', do: s => { moveStar(s); s.show = s.star; note(s, '⭐', 'L\'étoile retombe <b>ici</b> !', 'star'); fx(s, 'crown'); } },
    vent: { e: '🌪️', t: 'Une tornade fonce sur toi !', ms: 2600, fx: 'up', prep: (s, ev, p) => { ev.to = U.choice(N.map((_, i) => i).filter(i => i !== s.pl[p].at && i !== s.star)); }, do: (s, ev, p) => { s.pl[p].at = ev.to; note(s, '🌪️', 'Atterrissage : <b>' + ZONES[N[ev.to].zone].join(' ') + '</b>', ''); fx(s, 'up'); } },
    perroquet: { e: '🦜', t: 'Un perroquet avec une bourse !', ms: 3200, fx: 'turn', prep: (s, ev) => { ev.who = poorest(s); }, do: (s, ev) => { give(s, ev.who, 5); note(s, '🦜', 'Il lâche <b>5 pièces</b> au dernier : ' + names(s, [ev.who]), 'good'); fx(s, 'good'); } },
    volcan: { e: '🌋', t: 'Le volcan gronde…', ms: 3200, fx: 'down', prep: (s, ev) => { ev.hit = s.pl.map((_, i) => i).filter(i => N[s.pl[i].at].zone === 'volcan'); },
      do: (s, ev, p) => { if (ev.hit.length) { ev.hit.forEach(i => lose(s, i, 6)); note(s, say('volcan', 'e', '🌋'), say('volcan', 'r', 'Éruption !') + ' <b>−6 pièces</b> pour ' + names(s, ev.hit), 'bad'); } else { give(s, p, 3); note(s, say('volcan', 'e', '🌋'), say('volcan', 'n', 'Personne sur le volcan') + ' : une pépite pour toi, <b>+3 pièces</b>', 'good'); } fx(s, 'boom'); } },
    pluie: { e: '🌧️', t: 'Drôle de nuage doré…', ms: 3000, fx: 'up', do: s => { s.pl.forEach(q => { q.coins += 2; }); note(s, '🪙', 'Pluie de pièces : <b>+2 pièces</b> pour tout le monde !', 'good'); fx(s, 'good'); } },
    seisme: { e: '💥', t: 'La terre tremble !', ms: 2600, fx: 'boom', do: s => { s.pl.forEach(q => { q.at = PREV[PREV[q.at]]; }); note(s, '💥', 'Tout le monde <b>recule de 2 cases</b> !', 'bad'); fx(s, 'down'); } },
    kraken: { e: '🐙', t: 'Des tentacules sortent du sol !', ms: 3000, fx: 'down', ok: s => s.pl.some(q => q.coins > 3), prep: (s, ev) => { ev.who = s.pl.map((_, i) => i).sort((a, b) => s.pl[b].coins - s.pl[a].coins)[0]; },
      do: (s, ev) => { if (blocked(s, ev.who)) return; const v = lose(s, ev.who, 6); note(s, '🐙', 'Le kraken prend <b>' + pc(v) + '</b> au plus riche : ' + names(s, [ev.who]), 'bad'); fx(s, 'bad'); } },
    tortue: { e: '🐢', t: 'Une tortue te propose un tour !', ms: 2600, fx: 'turn', ok: (s, p) => dist(s.pl[p].at, s.star) > 3, prep: (s, ev, p) => { let a = s.pl[p].at; const n = Math.min(5, dist(a, s.star) - 1); ev.path = []; for (let k = 0; k < n; k++) { a = N[a].next.slice().sort((x, y) => dist(a, s.star, x) - dist(a, s.star, y))[0]; ev.path.push(a); } ev.to = a; ev.v = n; },
      do: (s, ev, p) => { s.pl[p].at = ev.to; note(s, '🐢', 'En route ! <b>' + ev.v + ' cases</b> vers l\'étoile', 'good'); fx(s, 'good'); } },
    bouteille: { e: '🍾', t: 'Une bouteille à la mer !', ms: 2600, fx: 'splash', ok: (s, p) => s.pl[p].items.length < BAG, prep: (s, ev) => { ev.it = U.choice(['double', 'pipe', 'shield', 'snail', 'trap', 'magnet', 'swap']); }, do: (s, ev, p) => { s.pl[p].items.push(ev.it); note(s, '🍾', 'Dedans : <b>' + ITEMS[ev.it].e + ' ' + ITEMS[ev.it].n + '</b> !', 'good'); fx(s, 'crown'); } },
    canon: { e: '🏴‍☠️', t: 'Les pirates visent quelqu\'un…', ms: 3400, fx: 'turn', ok: (s, p) => s.mean > 0 && s.pl.some(q => q.at !== START), prep: (s, ev) => { ev.who = U.choice(s.pl.map((_, i) => i).filter(i => s.pl[i].at !== START)); }, do: (s, ev) => { if (blocked(s, ev.who)) return; s.pl[ev.who].at = START; s.show = START; note(s, '💣', '<b>' + names(s, [ev.who]) + '</b> s\'envole jusqu\'au <b>départ</b> !', 'bad'); fx(s, 'boom'); } },
    ovni: { e: '🛸', t: 'Un vaisseau dans le ciel !', ms: 3000, fx: 'up', ok: s => new Set(s.pl.map(q => q.at)).size > 1, prep: (s, ev) => { const l = U.shuffle(s.pl.map((_, i) => i)); ev.who = l[0]; ev.to = l.find(i => s.pl[i].at !== s.pl[l[0]].at); }, do: (s, ev) => { const a = s.pl[ev.who], b = s.pl[ev.to], x = a.at; a.at = b.at; b.at = x; note(s, '🛸', '<b>' + U.esc(pname(s, ev.who)) + '</b> et <b>' + U.esc(pname(s, ev.to)) + '</b> échangent leur place !', ''); fx(s, 'turn'); } },
    singe: { e: '🐒', t: 'Un singe fouille les sacs…', ms: 3200, fx: 'turn', ok: s => s.mean > 0 && s.pl.some(q => q.items.length), prep: (s, ev) => { ev.who = U.choice(s.pl.map((_, i) => i).filter(i => s.pl[i].items.length)); ev.it = U.choice(s.pl[ev.who].items); ev.to = U.choice(others(s, ev.who).filter(i => s.pl[i].items.length < BAG)); },
      do: (s, ev) => { if (!drop(s.pl[ev.who], ev.it)) return; const I = '<b>' + ITEMS[ev.it].e + ' ' + ITEMS[ev.it].n + '</b>'; if (ev.to != null) { s.pl[ev.to].items.push(ev.it); s.show = s.pl[ev.to].at; } note(s, '🐒', 'Il chipe ' + I + ' à ' + names(s, [ev.who]) + (ev.to != null ? ' et le donne à ' + names(s, [ev.to]) : ''), 'bad'); fx(s, 'bad'); } },
    soldes: { e: '🌠', t: 'Une étoile filante !', ms: 3000, fx: 'crown', ok: s => !s.sale, do: s => { s.sale = true; s.show = s.star; note(s, '🌠', 'La prochaine étoile ne coûte que <b>' + SALE + ' pièces</b> !', 'star'); fx(s, 'win'); } },
  };
  function surprise(s, p, now) {
    // jamais deux fois de suite le même : les trois derniers sont écartés
    const old = s.evs || (s.evs = []), l = Object.keys(EVENTS).filter(k => !old.includes(k) && (!EVENTS[k].ok || EVENTS[k].ok(s, p)));
    const k = U.choice(l.concat(l.includes('coffre') ? ['coffre'] : [])), E = EVENTS[k], ev = s.ev = { k, p, id: ((s.ev && s.ev.id) || 0) + 1, at: now, ms: E.ms, from: s.pl.map(q => q.at), star: s.star };
    old.push(k); if (old.length > 3) old.shift();
    if (E.prep) E.prep(s, ev, p);
    const X = MAP.txt[k] || {}; note(s, X.e || E.e, X.t || E.t, ''); if (E.fx) fx(s, E.fx); go(s, 'event', now, E.ms);
  }

  registerGame({
    id: 'aventure', special: true, name: 'La Course aux étoiles', emoji: '⭐', color: '#ffb703', tag: 'Le grand jeu de plateau', seats: { min: 2, max: 4 },
    options: [{ key: 'map', label: 'Plateau', choices: MAPS.ids.map(k => [k, MAPS.DEFS[k].e + ' ' + MAPS.DEFS[k].s]).concat([['hasard', '🎲 Hasard']]), def: 'ile' },
      { key: 'rounds', label: 'Durée', choices: [['5', '5 tours'], ['10', '10 tours'], ['15', '15 tours'], ['20', '20 tours']], def: '10' },
      { key: 'niv', label: 'Niveau des mini-jeux', choices: [['1', '🙂 Facile'], ['2', '😎 Normal'], ['3', '🔥 Difficile']], def: '2' },
      { key: 'mean', label: 'Ambiance', choices: [['gentil', 'Gentil'], ['normal', 'Normal'], ['pitie', 'Sans pitié']], def: 'normal' },
      { key: 'bonus', label: 'Étoiles bonus à la fin', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' }],
    rules: '<p>Au départ, un <b>guide</b> t\'explique les cases, les objets et les mini-jeux. Le bouton 💬 le rappelle quand tu veux.</p><p>Choisis ton <b>plateau</b> (île au trésor, neige, bonbons ou espace), fais-en le tour et ramasse le plus d\'<b>étoiles ⭐</b> !</p>' +
      '<p>À ton tour, lance le dé 🎲. L\'étoile coûte <b>20 pièces 🪙</b> : il suffit de <b>passer</b> dessus pour l\'acheter, puis elle part ailleurs.</p>' +
      '<p>🔵 +3 pièces · 🔴 −3 pièces · ❓ un événement : vague, tornade, kraken, perroquet, étoile en soldes… · 🎁 un objet offert.</p>' +
      '<p>Passe devant une <b>boutique 🛒</b> pour acheter des objets (3 maximum). Tu peux en utiliser <b>un avant de lancer le dé</b> : avancer plus vite, poser un piège, voler les autres… Le bouclier 🛡️, lui, marche tout seul.</p>' +
      '<p>⚔️ <b>Duel</b> : choisis un adversaire et une mise, le gagnant prend tout. 🦝 <b>Filou</b> le raton vole des pièces pour toi… et parfois une étoile, contre 30 pièces.</p>' +
      '<p>On te vole ? Touche « Esquiver » quand le curseur est dans le <b>vert</b>. Attention, le vert bouge et le temps est compté !</p>' +
      '<p>Aux croisements, <b>touche la flèche</b> de la route que tu veux : la route de la <b>montagne</b> est un raccourci, mais presque toutes ses cases sont rouges.</p>' +
      '<p>Avant de partir, chacun choisit son <b>niveau</b> (un joueur « facile » a un petit coup de pouce dans la plupart des mini-jeux) et <b>coche ses mini-jeux préférés</b> : plus un jeu est choisi, plus il a de chances de sortir.</p>' +
      '<p>À la fin de chaque tour, la roulette lance un <b>mini-jeu</b> : 5 pièces pour le 1er, puis 3, 2 et 1. Le gagnant <b>joue en premier</b> au tour suivant, puis les autres dans l\'ordre du classement. En fin de partie, les cases 🔵 et 🔴 <b>comptent double</b>. À la fin, des <b>étoiles bonus</b> peuvent tout changer ! À égalité d\'étoiles, les pièces départagent.</p>',
    botDelay: 900,
    init(players, o, now) {
      const map = o.map === 'hasard' ? U.choice(MAPS.ids) : MAPS.DEFS[o.map] ? o.map : 'ile'; use({ map });
      const s = {
        map, niv: U.clamp(+o.niv || 2, 1, 3), lv: null,
        net: !o.$local, rounds: Math.max(1, +o.rounds || 10), round: 1, oi: 0, order: U.shuffle(players.map((_, i) => i)), turn: -1,
        pl: players.map(() => ({ at: START, coins: START_COINS, stars: 0, bad: 0, steps: 0, mini: 0, used: 0, duel: 0, items: [], slow: false, skip: false })), star: -1, mean: MEAN[o.mean] == null ? 1 : MEAN[o.mean], bonus: o.bonus !== '0', traps: {}, atk: null, endTurn: false, award: null, podium: null, offer: [], dice: [], bag: [], mini: null, res: null, left: 0, rolls: 0, over: false, winners: [], overDelay: 1800,
      };
      moveStar(s);
      s.players = players;
      loadData();
      s.lv = players.map(() => s.niv);
      s.votes = players.map(() => []); s.vok = players.map(p => !!p.bot);
      if (voted(s)) firstStar(s, now); else { s.show = -1; go(s, 'vote', now, s.net ? VOTE : 0); }
      return s;
    },
    act(s, p, a, now) {
      if (s.over || !a) return false;
      use(s);
      if (s.phase === 'vote') {
        const l = s.votes[p]; if (!l || s.players[p].bot) return false;
        // niveau : chacun le sien, et n'importe qui règle les robots
        if (a.lv != null) { const w = a.who == null ? p : a.who | 0; if (!s.players[w] || (w !== p && !s.players[w].bot) || (w === p && s.vok[p]) || ![1, 2, 3].includes(+a.lv)) return false; s.lv[w] = +a.lv; fx(s, 'tap'); return true; }
        if (a.vote) { if (s.vok[p] || !POOL().includes(a.vote) || !fits(s, a.vote)) return false; const k = l.indexOf(a.vote); if (k >= 0) l.splice(k, 1); else l.push(a.vote); fx(s, 'tap'); return true; }
        if (a.fam != null) {      // toute une famille d'un coup : on coche tout, ou on décoche si tout l'était déjà
          if (s.vok[p]) return false; const ids = POOL().filter(id => fits(s, id) && (MINI[id].fam || 0) === a.fam), all = ids.every(id => l.includes(id));
          s.votes[p] = all ? l.filter(id => !ids.includes(id)) : l.concat(ids.filter(id => !l.includes(id))); fx(s, 'tap'); return true;
        }
        if (a.vok != null) { if (s.vok[p] === !!a.vok) return false; s.vok[p] = !!a.vok; fx(s, 'tap'); if (voted(s)) startGuide(s, now); return true; }
        return false;
      }
      if ('mus' in a) { s.mus = !!a.mus; return true; }
      if (s.phase === 'guide') { if (!a.gok || s.gok[p]) return false; s.gok[p] = true; fx(s, 'tap'); if (guided(s)) firstStar(s, now); return true; }
      // cérémonie de fin : on peut passer si on est le seul humain
      if (a.next) { if (!['bilan', 'award', 'podium'].includes(s.phase) || s.players[p].bot || s.players.filter(q => !q.bot).length > 1 || s.until - now < 200) return false; s.until = now + 80; return true; }
      if (s.phase === 'ready' && a.ready) {
        if (s.mini.ready[p]) return false;
        s.mini.ready[p] = true; fx(s, 'tap'); if (s.mini.ready.every((r, i) => r || s.players[i].bot)) go(s, 'ready', now, 500); return true;
      }
      if (s.phase === 'mini') { const m = s.mini, i = m.map ? m.map.indexOf(p) : p; return i >= 0 && !m.s.over && !a.ready && syncMini(s, now, GAMES[m.id].act(m.s, i, a, now)); }
      if (s.phase === 'dodge') { if (p !== s.atk.to || a.dodge == null) return false; steal(s, !!a.dodge, now); return true; }
      if (p !== s.turn) return false;
      if (s.phase === 'roll' && a.item) return useItem(s, p, a, now);
      if (s.phase === 'duel' && a.who != null) return startDuel(s, p, a, now);
      if (s.phase === 'thief' && a.who != null) return thief(s, p, a, now);
      if (s.phase === 'shop' && a.shop != null) {
        const q = s.pl[p], k = a.shop;
        if (!k) { resume(s, now); return true; }
        if (!s.offer.includes(k) || q.coins < ITEMS[k].c || q.items.length >= BAG) return false;
        q.coins -= ITEMS[k].c; q.items.push(k); s.offer.splice(s.offer.indexOf(k), 1); fx(s, 'eat');
        if (q.items.length >= BAG || !s.offer.some(x => ITEMS[x].c <= q.coins)) resume(s, now);
        return true;
      }
      if (s.phase === 'roll' && a.roll) {
        const q = s.pl[p], d = () => 1 + U.rnd(q.slow ? 3 : 6);
        s.dice = s.two ? [d(), d()] : [d()]; s.left = s.dice.reduce((x, y) => x + y, 0); q.slow = false; s.fl = Dice.vec(a.v); s.rolls++; fx(s, 'dice'); go(s, 'dice', now, DICE); return true;
      }
      if (s.phase === 'fork' && a.way != null) {
        const nx = N[s.pl[p].at].next; if (!nx.includes(a.way)) return false;
        s.to = a.way; fx(s, 'tap'); go(s, 'move', now, STEP); return true;
      }
      if (s.phase === 'star' && a.buy != null) {
        if (!a.buy) { resume(s, now); return true; }
        const q = s.pl[p]; if (q.coins < price(s)) return false;
        q.coins -= price(s); s.sale = false; q.stars++; fx(s, 'win');
        note(s, '🌟', '<b>' + U.esc(pname(s, p)) + '</b> a une étoile de plus !', 'star'); go(s, 'got', now, 2200); return true;
      }
      return false;
    },
    tick(s, now) {
      use(s);
      if (s.phase === 'mini') return tickMini(s, now);
      if (s.phase === 'vote' && (voted(s) || (s.until && now >= s.until))) { startGuide(s, now); return true; }   // tout le monde a choisi, est parti, ou le temps est écoulé
      if (s.phase === 'guide' && guided(s)) { firstStar(s, now); return true; }
      if (s.phase === 'ready' && s.until > now + 500 && s.players.every((q, i) => q.bot || s.mini.ready[i])) { s.until = now + 500; return true; }
      if (!s.until || now < s.until) return false;
      s.until = 0;
      switch (s.phase) {
        case 'show': s.show = -1; if (s.back) { s.back = false; resume(s, now); } else beginTurn(s, now); break;
        case 'dice': resume(s, now); break;
        case 'move': { const q = s.pl[s.turn]; q.at = s.to; q.steps++; s.left--; s.moved = true; s.asked = false; fx(s, 'move'); resume(s, now); break; }
        case 'poor': case 'trap': resume(s, now); break;
        case 'item': s.show = -1; if (s.endTurn) { s.endTurn = false; nextTurn(s, now); break; } go(s, 'roll', now, 0); break;
        case 'dodge': steal(s, false, now); break;
        case 'skip': nextTurn(s, now); break;
        case 'got': moveStar(s, s.turn); s.show = s.star; s.back = true; note(s, '⭐', 'La nouvelle étoile est ici !', 'star'); fx(s, 'crown'); go(s, 'show', now, 2800); break;
        case 'event': EVENTS[s.ev.k].do(s, s.ev, s.turn); go(s, 'tile', now, 2800); break;
        case 'tile': s.show = -1; s.ev = s.ev ? { id: s.ev.id } : null; nextTurn(s, now); break;
        case 'roulette': fx(s, 'crown'); go(s, 'ready', now, s.players.every(q => q.bot) ? 2500 : s.net ? READY : 0); break;
        case 'ready': countMini(s, now); break;
        case 'compte': s.cd--; if (s.cd < 0) { startMini(s, now); break; } fx(s, s.cd ? 'count' : 'go'); go(s, 'compte', now, s.cd ? 1000 : 600); break;
        case 'result':
          s.res = null; s.round++;
          if (s.round > s.rounds) { ending(s, now); break; }
          if (isFinal(s) && !s.told) { s.told = true; note(s, '🔥', lastRounds(s) > 1 ? 'Plus que <b>3 tours</b> : les cases comptent <b>double</b> !' : '<b>Dernier tour</b> : les cases comptent <b>double</b> !', 'star'); fx(s, 'go'); go(s, 'last', now, 2600); break; }
          beginTurn(s, now); break;
        case 'guide': firstStar(s, now); break;
        case 'bilan': nextAward(s, now); break;
        case 'award': s.award.who.forEach(i => { s.pl[i].stars++; if (s.bon) s.bon[i]++; }); nextAward(s, now); break;
        case 'podium': finish(s); break;
        case 'last': beginTurn(s, now); break;
      }
      return true;
    },
    waiting(s) { return s.phase === 'dodge' ? [s.atk.to] : ['roll', 'fork', 'star', 'shop', 'duel', 'thief'].includes(s.phase) ? [s.turn] : []; },
    bot(s, p) {
      use(s); const q = s.pl[p];
      const need = q.coins >= price(s), d = dist(q.at, s.star), rich = l => l.slice().sort((a, b) => value(s, b) - value(s, a))[0];
      if (s.phase === 'dodge') return { dodge: Math.random() < 0.45 ? 1 : 0 };
      if (s.phase === 'duel') { const f = others(s, p).filter(i => stakes(s, p, i).length), w = U.choice(f), l = stakes(s, p, w); return { who: w, stake: l[Math.min(U.rnd(2), l.length - 1)] }; }
      if (s.phase === 'thief') {
        const st = others(s, p).filter(i => s.pl[i].stars);
        if (s.fee && q.coins >= STARFEE && st.length) return { who: rich(st), star: 1 };
        return { who: others(s, p).filter(i => s.pl[i].coins > 0).sort((a, b) => s.pl[b].coins - s.pl[a].coins)[0] };
      }
      if (s.phase === 'shop') {
        const can = s.offer.filter(k => ITEMS[k].c <= q.coins && !q.items.includes(k) && (k === 'tele' ? q.coins >= 2 * STAR : q.coins - ITEMS[k].c >= STAR || d > 8));
        return { shop: can.length && Math.random() < 0.75 ? U.choice(can) : 0 };
      }
      if (s.phase === 'roll') {
        if (!s.used && q.items.length) for (const k of U.shuffle(q.items.slice())) {
          if (ITEMS[k].passif) continue;
          if (k === 'tele') { if (need && d > 3) return { item: k }; continue; }
          if (k === 'pipe') { if (need && d >= 1 && d <= 6) return { item: k, n: d }; continue; }
          if (k === 'double') { if (d > 6) return { item: k }; continue; }
          if (k === 'trap') { if (s.traps[q.at] == null && Math.random() < 0.6) return { item: k }; continue; }
          let t = targets(s, p, k); if (k === 'magnet') t = t.filter(i => s.pl[i].coins >= 6);
          if (k === 'swap') t = need ? t.filter(i => s.pl[i].at !== s.star && dist(s.pl[i].at, s.star) < d - 5) : [];
          if (t.length && Math.random() < 0.7) return { item: k, to: k === 'magnet' ? t.sort((a, b) => s.pl[b].coins - s.pl[a].coins)[0] : rich(t) };
        }
        return { roll: 1 };
      }
      if (s.phase === 'star') return { buy: 1 };
      if (s.phase === 'fork') {
        const nx = N[q.at].next.slice().sort((a, b) => dist(q.at, s.star, a) - dist(q.at, s.star, b));
        if (q.coins >= price(s) - 6) return { way: nx[0] };                        // assez riche : au plus court
        const safe = nx.filter(i => N[i].zone !== 'volcan');                    // sinon on ramasse des pièces, loin du volcan
        return { way: U.choice(safe.length ? safe : nx) };
      }
      return null;
    },
    active(s) { return s.over || s.turn < 0 ? [] : [s.phase === 'dodge' ? s.atk.to : s.turn]; },
    score(s, i) { return '⭐' + s.pl[i].stars + ' 🪙' + s.pl[i].coins; },
    rankOf: value,
    status(s) {
      if (s.over) return '';
      if (s.phase === 'vote') return '🎮 Choix des mini-jeux';
      return 'Tour <b>' + Math.min(s.round, s.rounds) + '</b> / ' + s.rounds + (isFinal(s) ? ' · 🔥 cases doublées' : '') + (s.turn >= 0 && s.oi === s.order.length - 1 ? ' · 🎮 mini-jeu juste après' : '');
    },
    // moment sûr pour sauvegarder : le début du tour d'un joueur (rien n'est en cours)
    saveKey(s) { return s.phase === 'roll' && !s.used && !s.over ? s.round + '.' + s.oi : null; },
    restored(s, now) { loadData(); s.until = s.phase === 'dodge' && s.net ? now + 40000 : 0; s.limit = 0; },
    // pendant un mini-jeu, c'est lui qui occupe l'écran (voir GameView.update)
    sub(s) { return s.phase === 'mini' && s.mini && s.mini.s ? { id: s.mini.id, s: s.mini.s, left: s.mini.cap, map: s.mini.map } : null; },
    render(root, s, v) { use(s); window.__AV_RENDER(root, s, v); },
  });
  window.__AV = { LEVELS, lvP, aidOf, NIV, AID, EVENTS, price, FAMS, chosen, weight, fits, draw, use, STAR, STEP, SPIN, MINI, POOL, dist, isFinal, ranksOf, ITEMS, BAG, desc, targets, ruleOf, stakes, pull, STARFEE };
})();
