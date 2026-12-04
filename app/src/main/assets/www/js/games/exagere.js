/* T'exagères ! (façon Là t'abuses) — 2 à 4 joueurs : enchères sur une réponse chiffrée */
'use strict';
(function () {
  // [question, réponse, précision affichée]
  const Q = [
    ['Combien de pattes a une araignée ?', 8, '8 pattes'],
    ['Combien d\'os compte le squelette d\'un adulte ?', 206, '206 os'],
    ['Combien de touches a un piano classique ?', 88, '88 touches (52 blanches, 36 noires)'],
    ['Combien de touches noires a un piano classique ?', 36, '36 touches noires'],
    ['Combien de cases a un échiquier ?', 64, '8 × 8 = 64 cases'],
    ['Combien de cartes dans un jeu de tarot ?', 78, '78 cartes'],
    ['Combien de cartes dans un jeu de belote ?', 32, '32 cartes'],
    ['Combien de cartes dans un jeu des 7 familles ?', 42, '7 familles × 6 cartes'],
    ['Combien de dents a un adulte (dents de sagesse comprises) ?', 32, '32 dents'],
    ['Combien de dents de lait a un enfant ?', 20, '20 dents de lait'],
    ['Combien de minutes dans une journée ?', 1440, '24 × 60 = 1 440 minutes'],
    ['Combien de secondes dans une heure ?', 3600, '3 600 secondes'],
    ['Combien de secondes dans une journée ?', 86400, '86 400 secondes'],
    ['Combien d\'heures dans une semaine ?', 168, '7 × 24 = 168 heures'],
    ['Combien de départements en France métropolitaine ?', 96, '96 départements (101 avec l\'outre-mer)'],
    ['Combien de régions en France métropolitaine ?', 13, '13 régions (depuis 2016)'],
    ['Combien d\'étoiles sur le drapeau des États-Unis ?', 50, 'une par État : 50'],
    ['Combien de cœurs a une pieuvre ?', 3, '3 cœurs'],
    ['Combien de kilomètres fait un marathon (sans les mètres) ?', 42, '42,195 km'],
    ['À combien de degrés (°C) l\'eau bout-elle au niveau de la mer ?', 100, '100 °C'],
    ['Combien de jours dure une année bissextile ?', 366, '366 jours'],
    ['Combien de planètes dans le système solaire ?', 8, '8 planètes'],
    ['Combien de lettres dans l\'alphabet ?', 26, '26 lettres'],
    ['Combien de lettres dans l\'alphabet grec ?', 24, '24 lettres, d\'alpha à oméga'],
    ['Combien de cordes a une guitare classique ?', 6, '6 cordes'],
    ['Combien de cordes a un violon ?', 4, '4 cordes'],
    ['Combien de joueurs d\'une équipe de foot sont sur le terrain ?', 11, '11 joueurs'],
    ['Combien de joueurs d\'une équipe de rugby à XV sont sur le terrain ?', 15, '15 joueurs'],
    ['Combien de joueurs d\'une équipe de basket sont sur le terrain ?', 5, '5 joueurs'],
    ['Combien de joueurs d\'une équipe de volley sont sur le terrain ?', 6, '6 joueurs'],
    ['Combien de joueurs d\'une équipe de handball sont sur le terrain (gardien compris) ?', 7, '7 joueurs'],
    ['Combien de vertèbres a une girafe dans le cou ?', 7, '7, comme nous !'],
    ['Combien de pattes a un insecte ?', 6, '6 pattes'],
    ['Combien de chromosomes a un être humain ?', 46, '46 chromosomes (23 paires)'],
    ['Distance Terre–Lune, en milliers de kilomètres (environ) ?', 384, 'environ 384 000 km'],
    ['Tour de la Terre à l\'équateur, en milliers de kilomètres (environ) ?', 40, 'environ 40 000 km'],
    ['Diamètre de la Terre, en milliers de kilomètres (arrondi) ?', 13, 'environ 12 742 km'],
    ['Vitesse de la lumière, en kilomètres par seconde (environ) ?', 300000, 'environ 300 000 km/s'],
    ['Combien de cases sur une grille de sudoku ?', 81, '9 × 9 = 81 cases'],
    ['Combien de dominos dans un jeu classique (double-six) ?', 28, '28 dominos'],
    ['Combien de points au total sur tous les dominos d\'un jeu double-six ?', 168, '168 points'],
    ['Combien de pièces au départ d\'une partie d\'échecs (les deux camps) ?', 32, '16 + 16 = 32 pièces'],
    ['Combien de pions par joueur au jeu de dames international ?', 20, '20 pions'],
    ['Combien de cases sur un damier de dames international ?', 100, '10 × 10 = 100 cases'],
    ['Combien de cases sur une grille de Puissance 4 ?', 42, '7 × 6 = 42 cases'],
    ['Combien de trous sur le plateau des dames chinoises ?', 121, '121 trous'],
    ['Combien de cases sur le plateau du Monopoly ?', 40, '40 cases'],
    ['Combien de cartes dans le jeu Colorama de cette appli ?', 108, '108 cartes'],
    ['Combien de symboles sur une carte de Dobble ?', 8, '8 symboles'],
    ['Quelle est la somme des points d\'un dé à 6 faces ?', 21, '1+2+3+4+5+6 = 21'],
    ['Combien de jours en février 2028 ?', 29, '2028 est bissextile : 29 jours'],
    ['Combien de couleurs dans l\'arc-en-ciel (traditionnellement) ?', 7, '7 couleurs'],
    ['Combien de minutes dure un match de foot (sans prolongations) ?', 90, '2 × 45 = 90 minutes'],
    ['Combien de pays en Afrique (membres de l\'ONU) ?', 54, '54 pays'],
    ['Combien de pays sont membres de l\'ONU ?', 193, '193 États membres'],
    ['Combien de pays dans l\'Union européenne ?', 27, '27 pays'],
    ['Combien de mois de l\'année ont 31 jours ?', 7, 'janvier, mars, mai, juillet, août, octobre, décembre'],
    ['Combien de litres de sang dans le corps d\'un adulte (environ) ?', 5, 'environ 5 litres'],
    ['Combien de bras a la plupart des étoiles de mer ?', 5, '5 bras'],
    ['Combien de pattes a un crabe (pinces comprises) ?', 10, '10 pattes'],
    ['Combien de pattes a un homard (pinces comprises) ?', 10, '10 pattes'],
    ['Combien de degrés dans un tour complet ?', 360, '360°'],
    ['Combien de côtés a un hexagone ?', 6, '6 côtés'],
    ['Combien de faces a un icosaèdre ?', 20, '20 faces (comme un dé à 20 faces)'],
    ['Combien de jours dans 10 ans sans année bissextile ?', 3650, '10 × 365 = 3 650 jours'],
    ['Combien de jours met la Terre pour faire le tour du Soleil (arrondi) ?', 365, 'environ 365 jours et 6 heures'],
    ['Combien de mois dure la grossesse d\'un éléphant (environ) ?', 22, 'environ 22 mois'],
    ['Combien d\'heures dort un koala par jour (environ) ?', 20, 'environ 20 heures'],
    ['Combien de nains dans Blanche-Neige ?', 7, '7 nains'],
    ['Combien de mousquetaires dans le titre du roman d\'Alexandre Dumas ?', 3, '« Les Trois Mousquetaires »'],
    ['Combien d\'anneaux sur le drapeau olympique ?', 5, '5 anneaux'],
    ['En combien de jours Phileas Fogg fait-il le tour du monde ?', 80, '« Le Tour du monde en 80 jours »'],
    ['Combien de dalmatiens dans le célèbre dessin animé de Disney ?', 101, '« Les 101 Dalmatiens »'],
    ['Hauteur de la tour Eiffel en mètres (environ, antennes comprises) ?', 330, 'environ 330 m'],
    ['Altitude de l\'Everest en mètres (arrondie à la centaine) ?', 8800, 'environ 8 849 m'],
    ['Altitude du mont Blanc en mètres (arrondie à la centaine) ?', 4800, 'environ 4 805 m'],
    ['Combien de cases dans un calendrier de l\'Avent classique ?', 24, 'du 1er au 24 décembre'],
    ['Combien de lettres dans « anticonstitutionnellement » ?', 25, '25 lettres'],
    ['Combien de petits carrés colorés sur un Rubik\'s Cube 3×3 (toutes faces) ?', 54, '6 faces × 9 = 54'],
    ['Combien d\'années a duré la guerre de Cent Ans ?', 116, 'de 1337 à 1453 : 116 ans'],
    ['En quelle année a eu lieu la prise de la Bastille ?', 1789, '14 juillet 1789'],
    ['En quelle année l\'homme a-t-il marché sur la Lune pour la première fois ?', 1969, 'juillet 1969, Apollo 11'],
    ['En quelle année a commencé la Première Guerre mondiale ?', 1914, '1914'],
    ['En quelle année Christophe Colomb a-t-il atteint l\'Amérique ?', 1492, '1492'],
    ['Combien de bits dans un octet ?', 8, '8 bits'],
    ['Vitesse maximale sur autoroute en France par temps sec (km/h) ?', 130, '130 km/h'],
    ['Combien d\'étapes compte le Tour de France cycliste ?', 21, '21 étapes'],
    ['Combien d\'yeux a une abeille ?', 5, '2 gros yeux et 3 petits sur le dessus de la tête'],
    ['Combien de poches a l\'estomac d\'une vache ?', 4, '4 compartiments'],
    ['Combien de mètres de long mesure une piscine olympique ?', 50, '50 mètres'],
    ['Combien de joueurs d\'une équipe de hockey sur glace sont sur la glace (gardien compris) ?', 6, '6 joueurs'],
    ['Combien de carats a l\'or pur ?', 24, '24 carats'],
    ['Combien d\'ailes a une libellule ?', 4, '4 ailes'],
    ['Combien d\'années a vécu Louis XIV ?', 76, 'de 1638 à 1715'],
    ['Quel est le plus grand numéro porté par un roi de France nommé Louis ?', 18, 'Louis XVIII'],
    ['Combien de pattes dans une pièce avec 2 chats, 3 oiseaux et 1 araignée ?', 22, '2×4 + 3×2 + 8 = 22'],
    ['Combien de pattes ont 10 poules et 3 chiens ?', 32, '10×2 + 3×4 = 32'],
    ['Combien de minutes dans une semaine ?', 10080, '7 × 24 × 60 = 10 080'],
    ['Combien de mètres dans un kilomètre et demi ?', 1500, '1 500 m'],
    ['Combien de centimètres dans 3 mètres ?', 300, '300 cm'],
    ['Combien font 12 × 12 ?', 144, '144'],
    ['Combien font 25 × 4 × 10 ?', 1000, '1 000'],
    ['Combien de joueurs au maximum dans une partie de cette appli en WiFi ?', 4, '4 joueurs par salon'],
  ];
  const BOT = { '1': 0.6, '2': 0.35, '3': 0.18 }; // écart d'estimation des robots

  function newRound(s) {
    const q = s.deck.pop();
    s.q = q; s.bids = []; s.phase = 'bid'; s.result = null;
    s.turn = s.starter;
    // estimation secrète de chaque robot
    const sig = BOT[s.lvl] || 0.35;
    s.est = s.players.map(p => p.bot ? Math.max(1, Math.round(Q[q][1] * Math.exp((Math.random() * 2 - 1) * sig))) : 0);
  }
  const lastBid = s => s.bids.length ? s.bids[s.bids.length - 1] : null;

  registerGame({
    id: 'exagere', name: 'T\'exagères !', emoji: '🦆', color: '#f4a261',
    tag: 'Enchères et culture (façon Là t\'abuses)', seats: { min: 2, max: 4 },
    options: [
      { key: 'rounds', label: 'Manches', choices: [['5', '5'], ['10', '10'], ['15', '15']], def: '10' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Au pif'], ['2', 'Cultivés'], ['3', 'Encyclopédies']], def: '2' },
    ],
    rules: '<p>Une question s\'affiche : la réponse est <b>toujours un nombre</b>.</p><p>Le premier joueur annonce un nombre. Chacun son tour, tu dois annoncer <b>plus haut</b>… ou crier <b>« T\'exagères ! »</b> si tu penses que la dernière annonce <b>dépasse</b> la vraie réponse.</p><p>On vérifie : si l\'annonce était <b>trop haute</b>, celui qui l\'a faite prend un canard 🦆. Sinon, c\'est celui qui a crié qui prend le canard !</p><p>À la fin, celui qui a <b>le moins de canards</b> gagne.</p>',
    init(players, o) {
      const s = { players, ducks: players.map(() => 0), rounds: +o.rounds || 10, round: 0, lvl: o.lvl || '2', starter: 0, deck: U.shuffle(U.range(Q.length)), over: false };
      s.round = 1; newRound(s);
      return s;
    },
    waiting: s => s.phase === 'bid' ? [s.turn] : [],
    botDelay: 1300,
    score: (s, p) => s.ducks[p] + '🦆',
    act(s, p, a, now) {
      if (s.over || s.phase !== 'bid' || p !== s.turn || !a) return false;
      const last = lastBid(s);
      if (a.call) {
        if (!last) return false;
        const ans = Q[s.q][1], tooHigh = last.n > ans;
        const loser = tooHigh ? last.p : p;
        s.ducks[loser]++;
        s.result = { caller: p, bidder: last.p, bid: last.n, ans, loser, tooHigh };
        s.phase = 'reveal'; s.nextAt = now + 5200; s.starter = loser;
        fx(s, 'bad');
        return true;
      }
      const n = Math.floor(+a.bid);
      if (!(n >= 0) || n > 1e9 || (last && n <= last.n)) return false;
      s.bids.push({ p, n }); fx(s, 'tap');
      s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    tick(s, now) {
      if (s.phase !== 'reveal' || now < s.nextAt) return false;
      if (s.round >= s.rounds || !s.deck.length) {
        s.over = true;
        const min = Math.min(...s.ducks);
        s.winners = s.players.map((_, i) => i).filter(i => s.ducks[i] === min);
        if (s.winners.length === s.players.length) { s.draw = true; s.winners = []; }
        s.msg = 'Le moins de canards gagne 🦆';
        return true;
      }
      s.round++; newRound(s);
      return true;
    },
    bot(s, p) {
      const last = lastBid(s), est = s.est[p];
      if (!last) return { bid: Math.max(0, Math.round(est * (0.35 + Math.random() * 0.25))) };
      // défier si l'annonce dépasse nettement notre estimation
      if (last.n > est * (1.05 + Math.random() * 0.2)) return { call: 1 };
      const room = est - last.n;
      let bid = last.n + Math.max(1, Math.round(room * (0.25 + Math.random() * 0.45)));
      if (bid > est * 1.02 && Math.random() < 0.7) return { call: 1 };
      return { bid };
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'reveal') return 'Manche ' + s.round + '/' + s.rounds + ' · réponse dévoilée';
      return 'Manche ' + s.round + '/' + s.rounds + ' · ' + turnStatus(s, v);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const q = Q[s.q];
      root.append(U.h('div.ex-q', null, U.h('span.ex-qi', null, '❓'), q[0]));
      const last = lastBid(s);
      // historique des annonces
      const hist = U.h('div.ex-bids');
      s.bids.forEach((b, k) => hist.append(U.h('div.ex-bid' + (k === s.bids.length - 1 ? '.last' : ''), { style: { '--pc': s.players[b.p].color } },
        U.h('span', null, s.players[b.p].avatar + ' ' + s.players[b.p].name), U.h('b', null, '≥ ' + b.n.toLocaleString('fr-FR')))));
      if (!s.bids.length) hist.append(U.h('div.ex-empty', null, 'Pas encore d\'annonce'));
      root.append(hist);
      if (s.phase === 'reveal') {
        const r = s.result, L = s.players[r.loser];
        root.append(U.h('div.ex-reveal', null,
          U.h('div.ex-call', null, '📣 ' + s.players[r.caller].name + ' : « T\'exagères ! »'),
          U.h('div.ex-ans', null, 'Réponse : ', U.h('b', null, r.ans.toLocaleString('fr-FR'))),
          U.h('div.ex-det', null, q[2]),
          U.h('div.ex-verdict', { style: { '--pc': L.color } }, r.tooHigh ? '😬 ' + r.bid.toLocaleString('fr-FR') + ' était trop haut !' : '✅ ' + r.bid.toLocaleString('fr-FR') + ' était possible !',
            U.h('br'), '🦆 pour ' + L.avatar + ' ' + L.name)));
        return;
      }
      const my = canPlay(s, v, s.turn);
      if (!my) { root.append(U.h('div.waiting', null, '🤔 ' + s.players[s.turn].name + ' réfléchit…')); return; }
      const min = last ? last.n + 1 : 0;
      if (root._min !== min || root._q !== s.q) { root._min = min; root._q = s.q; root._val = last ? last.n + 1 : null; }
      const inp = U.h('input.ex-in', { type: 'number', inputmode: 'numeric', min, placeholder: last ? 'au moins ' + min : 'ton estimation', value: root._val != null ? root._val : '' });
      inp.addEventListener('input', () => { root._val = inp.value === '' ? null : +inp.value; });
      const bump = d => { const cur = inp.value === '' ? (last ? last.n : 0) : +inp.value; root._val = Math.max(min, cur + d); inp.value = root._val; Sfx.play('tap'); };
      const send = () => { const n = Math.floor(+inp.value); if (inp.value === '' || !(n >= min)) return toast(last ? 'Annonce au moins ' + min.toLocaleString('fr-FR') : 'Écris un nombre'); v.send(s.turn, { bid: n }); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
      root.append(U.h('div.ex-pad', null,
        U.h('div.ex-steps', null, [1, 10, 100, 1000].map(d => U.h('button', { onclick: () => bump(d) }, '+' + d.toLocaleString('fr-FR')))),
        inp,
        U.h('button.btn.big', { onclick: send }, '📢 J\'annonce'),
        last ? U.h('button.btn.big.ex-callbtn', { onclick: () => v.send(s.turn, { call: 1 }) }, '😤 T\'exagères !') : null));
    },
  });
  if (typeof window !== 'undefined') window.__EXAGERE_Q = Q;
})();
