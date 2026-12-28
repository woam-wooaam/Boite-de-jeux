/* La Course aux étoiles : le guide du plateau, l'aide des mini-jeux et la cérémonie de fin.
   Chaque plateau a son guide. Rien ici ne change les règles : tout est lu dans l'état de la partie. */
'use strict';
(function () {
  const A = window.__AV, MAPS = window.__AV_MAPS;
  /* b : le but · j : comment jouer · a : l'astuce. Écrit pour les réglages courts de la Course. */
  const JEUX = {
    buzzer: { b: 'Être le plus rapide à taper. Premier à 3 points.', j: ['Attends que le gros buzzer devienne <b>vert ⚡</b>, puis tape.', 'Trop tôt : faux départ, tu perds la manche.'], a: 'Garde le doigt prêt, et ne tape jamais sur un 🛑 : c\'est un piège.' },
    taupe: { b: 'Marquer le plus de points en 30 secondes.', j: ['Tape les bêtes qui sortent : 🐹 +1, 🌟 +3, 🐇 +5. Celle au casque 🪖 demande 2 coups.', 'Évite la bombe 💣 (−2) et le hérisson 🦔 (−1).'], a: '5 bêtes d\'affilée sans raté : tes points comptent double.' },
    calcul: { b: 'Être le premier à 5 bonnes réponses.', j: ['Un calcul s\'affiche : touche la bonne réponse avant les autres.', 'Une erreur te bloque quelques secondes.'], a: 'Regarde le dernier chiffre : il suffit souvent à éliminer des réponses.' },
    dobble: { b: 'Gagner le plus de cartes.', j: ['Ta carte et celle du milieu ont toujours <b>un seul symbole en commun</b>.', 'Trouve-le et touche-le <b>sur ta carte</b>. Une erreur te bloque un instant.'], a: 'Les symboles changent de taille : cherche la forme et la couleur.' },
    peinture: { b: 'Avoir peint le plus de sol à la fin des 45 secondes.', j: ['Dirige ton peintre avec le <b>joystick</b> : il peint sous ses pieds.', '🎯 lance une boule de peinture qui étourdit les autres, mais coûte de l\'encre.'], a: 'Sur ta couleur, tu vas plus vite et l\'encre revient.' },
    toupies: { b: 'Rester le dernier dans l\'arène.', j: ['Une <b>flèche</b> tourne autour de ta toupie : appuie pour foncer dans sa direction.', 'Pousse les autres dehors sans tomber toi-même.'], a: 'L\'arène finit par rétrécir : garde le milieu.' },
    snake: { b: 'Rester le dernier serpent en vie.', j: ['Touche une <b>flèche</b>, ou glisse le doigt, pour tourner.', 'Mange les fruits 🍎 et ne touche ni les murs, ni les serpents, ni ton propre corps.'], a: 'Coupe la route des autres plutôt que de foncer sur les fruits.' },
    gravity: { b: 'Rester le dernier en course.', j: ['Ton coureur avance tout seul. <b>Tape</b> pour passer du sol au plafond, et inversement.', 'Évite les trous, les murs et les lasers annoncés par un ⚠ rouge.'], a: 'Tu ne peux changer que quand tu touches le sol ou le plafond : anticipe !' },
    bombes: { b: 'Rester le dernier debout.', j: ['Bouge avec la <b>croix</b>, pose une bombe avec 💣 : elle explose après 2 secondes et demie. Les cases <b>rouges</b> vont brûler.', 'Casse les caisses pour trouver des bonus : 🔥 flammes, 👟 vitesse, 🛡️ bouclier.'], a: 'Tes propres bombes te touchent aussi : prépare ta fuite. La carte finit par rétrécir.' },
    brique: { b: 'Casser toutes tes briques avant les autres.', j: ['Touche l\'écran pour lancer la balle, puis <b>glisse le doigt</b> pour bouger la raquette.', 'Attrape les bonus qui tombent : ↔️ raquette large, ⚪ plus de balles, 🔥 balle de feu.'], a: 'Frappe la balle avec le bord de la raquette pour l\'envoyer en biais.' },
    laby: { b: 'Amener la bille au trou doré en premier.', j: ['Tiens le téléphone à plat et <b>penche-le</b> : la bille roule.', 'Évite les trous noirs. Tu repars du dernier drapeau 🚩 si tu tombes.'], a: '🎯 recale la position de repos si la bille part toute seule.' },
    coffre: { b: 'Ouvrir le coffre avant les autres : 3 bons crans.', j: ['Pose le téléphone à plat et <b>tourne-le</b> comme un cadran.', 'Plus il vibre fort, plus tu es près. À la grosse vibration, ne bouge plus une demi-seconde.'], a: 'Tourne lentement : un cran passé trop vite ne compte pas.' },
    poulet: { b: 'Ramener ton poulet à la ferme en premier.', j: ['<b>Parle</b> ou chante : il avance. <b>Crie</b> : il saute, et plus haut si tu cries fort.', 'S\'il tombe à l\'eau, il repart de la dernière plateforme.'], a: 'Éloignez-vous un peu : chaque téléphone entend tout le monde.' },
    duel: { b: 'Dégainer le plus vite. Premier à 3 manches.', j: ['Bras le long du corps, haut du téléphone <b>vers le sol</b>.', 'À la cloche et à la longue vibration 🔔, relève-le le plus vite possible. Trop tôt : manche perdue.'], a: 'Le petit cri du corbeau est un piège. Laisse de la place autour de toi !' },
    jam: { b: 'Faire monter tous les passagers en premier.', j: ['Touche une voiture : elle sort <b>dans le sens de sa flèche</b> si rien ne la bloque.', 'Les passagers montent dans l\'ordre de la file, seulement dans une voiture de leur couleur.'], a: 'Regarde le grand carré : c\'est le groupe qui attend. Garde toujours une place libre.' },
    course: { b: 'Passer la ligne en premier après un tour.', j: ['La voiture avance toute seule : <b>penche</b> le téléphone comme un volant, ou touche 🎮 pour avoir les flèches.', 'Garde <b>Dérape 💨</b> dans un virage puis relâche : mini-turbo ! Les cubes <b>?</b> donnent un objet.'], a: 'L\'herbe ralentit beaucoup : mieux vaut lever le doigt que couper.' },
    quatre: { b: 'Aller le plus loin possible avant la panne d\'essence.', j: ['<b>Gaz</b> pour avancer, <b>Frein</b> pour ralentir ou reculer.', 'En l\'air, Gaz lève l\'avant et Frein le baisse : retombe sur tes roues. Ramasse les jerricans ⛽.'], a: 'Lâche le gaz dans les descentes : tu économises de l\'essence.' },
    memory: { b: 'Trouver le plus de paires.', j: ['À ton tour, retourne <b>deux cartes</b>.', 'Pareilles : tu gagnes la paire et tu rejoues. Sinon, c\'est au suivant.'], a: 'Regarde bien aussi les cartes retournées par les autres.' },
    corde: { b: 'Amener le nœud 🎀 dans ton camp.', j: ['<b>Tape ton bouton</b> le plus vite possible.', 'Au bout de 30 secondes, l\'équipe du côté du nœud gagne.'], a: 'Utilise deux doigts en alternance.' },
    hockey: { b: 'Marquer des buts.', j: ['<b>Glisse le doigt</b> dans ta moitié pour déplacer ton maillet et frapper le palet.', 'Premier à 2 buts en mini-jeu, à 3 buts en duel.'], a: 'Reviens vite devant ton but après chaque tir.' },
    tourinf: { b: 'Monter ta tour jusqu\'à la ligne 🏁 et y rester 2 secondes.', j: ['<b>Glisse le curseur</b> pour placer la pièce, ⟳ pour la tourner, ⬇ pour la faire tomber.', 'Le vent pousse la pièce et fait balancer la tour : le fanion montre sa direction.'], a: 'Pose bien à plat, le poids au milieu du socle.' },
    golf: { b: 'Mettre la balle dans le trou en premier. Il faut 2 trous.', j: ['<b>Tire le doigt en arrière</b>, comme un lance-pierre, puis lâche.', 'Tout le monde joue en même temps, avec autant de coups qu\'il veut.'], a: 'L\'eau te fait perdre du temps : contourne-la.' },
    quiz: { b: 'Donner le plus de bonnes réponses sur 4 questions.', j: ['Touche la case <b>A, B, C ou D</b> : ton personnage court dessus.', 'Tu peux changer d\'avis jusqu\'à la fin du temps.'], a: 'Ne reste jamais entre deux cases : pas de case, pas de point.' },
    pendu: { b: 'Marquer le plus de points en trouvant le mot.', j: ['Propose une <b>lettre</b> : +1 point par lettre trouvée, et tu rejoues.', 'Mauvaise lettre : un ballon éclate 🎈 et c\'est au suivant.'], a: 'Commence par E, A, S, I. Compléter le mot rapporte 3 points de plus.' },
    motmystere: { b: 'Trouver le mot en moins d\'essais que les autres.', j: ['Écris un vrai mot de la bonne longueur. Tu as <b>6 essais</b>.', '🟥 bien placée · 🟡 dans le mot, mais ailleurs · 🟦 absente.'], a: 'Commence par un mot avec beaucoup de voyelles.' },
    mots: { b: 'Faire le plus de points en une minute.', j: ['<b>Glisse le doigt</b> sur des lettres voisines, même en diagonale, puis lâche.', '3 lettres au minimum. Plus le mot est long, plus il rapporte.'], a: 'Essaie les pluriels et les verbes conjugués.' },
    morpion: { b: 'Aligner tes symboles en premier.', j: ['Chacun son tour, pose ton symbole dans une case libre.', 'Il faut en aligner <b>4 sur la grande grille</b> : en ligne, en colonne ou en diagonale.'], a: 'Prépare deux alignements à la fois : on ne peut en bloquer qu\'un.' },
    puissance4: { b: 'Aligner 4 jetons en premier.', j: ['Choisis une <b>colonne</b> : ton jeton tombe tout en bas.', 'En ligne, en colonne ou en diagonale, tout compte.'], a: 'Occupe le milieu et regarde ce que ton jeton permet au suivant.' },
    pointillo: { b: 'Aligner 4 cartes de ta couleur.', j: ['Pose ta carte <b>à côté</b> d\'une carte déjà posée, diagonales comprises…', '… ou <b>par-dessus</b> une carte qui a moins de points.'], a: 'Garde l\'œil sur les autres : recouvre leurs cartes au bon moment.' },
    points: { b: 'Fermer le plus de carrés.', j: ['Chacun son tour, trace un <b>trait</b> entre deux points voisins.', 'Tu fermes un carré : il est à toi, et tu rejoues.'], a: 'Évite de tracer le 3e côté d\'un carré : tu l\'offres au suivant.' },
    trios: { b: 'Trouver le premier 3 cartes pareilles.', j: ['À ton tour, révèle des cartes une par une : la <b>plus petite</b> ou la <b>plus grande</b> d\'un joueur, ou une carte du milieu.', 'Continue tant qu\'elles sont identiques. Une différente, et ton tour s\'arrête.'], a: 'Retiens les cartes vues : elles retournent à leur place.' },
  };

  /* ---------- les guides ---------- */
  const GUIDES = { ile: ['🐵', 'Coco', 'Ohé, moussaillons !'], neige: ['🐧', 'Glaçon', 'Brrr… bienvenue !'], bonbons: ['🦄', 'Guimauve', 'Miam, bonjour !'], espace: ['🤖', 'Boulon', 'Bip bip, terriens !'] };
  function guideOf(s) { const g = GUIDES[s.map] || GUIDES.ile; if (!s.players.some(p => p.avatar === g[0])) return g; const l = [['🦉', 'Maître Hibou'], ['🐶', 'Filochon'], ['🐨', 'Dodo']].find(x => !s.players.some(p => p.avatar === x[0])); return [l[0], l[1], g[2]]; }

  // effets des cases ❓, avec les mots du plateau
  function events(s) {
    const V = MAPS.get(s.map), z = V.zones.volcan, N = { ile: ['🌊 Vague géante', '🌋 Volcan', '🏴‍☠️ Pirates'], neige: ['❄️ Avalanche', '💨 Geyser', '💣 Vikings'], bonbons: ['🍓 Vague de sirop', '🍫 Volcan de chocolat', '🍬 Galion en biscuit'], espace: ['☀️ Tempête solaire', '☄️ Cratère', '🚀 Fusée'] }[s.map] || [];
    return [['🧰 Trésor', '+3 à 6 pièces'], ['🪙 Pluie de pièces', '+2 pièces pour tous'], ['🦜 Perroquet', '+5 pièces au dernier'], ['🐢 Tortue', 't\'avance vers l\'étoile'], ['🍾 Bouteille', 'un objet offert'], ['🌠 Étoile filante', 'prochaine étoile à 10 pièces'],
      [N[0], '−3 pièces pour tous'], [N[1], '−6 pièces pour ceux qui sont sur : ' + z[1]], ['🐙 Kraken', '−6 pièces au plus riche'], ['💥 Séisme', 'tout le monde recule de 2 cases'], ['🌪️ Tornade', 't\'emporte n\'importe où'], ['🛸 Vaisseau', 'deux joueurs échangent leur place'], ['⭐ Étoile emportée', 'elle change de case']]
      .concat(s.mean ? [[N[2], 'un joueur retourne au départ'], ['🐒 Singe', 'chipe un objet']] : []);
  }
  const rows = l => U.h('div.gd-l', null, l.map(([a, b, c]) => U.h('div', null, U.h('b', null, a), U.h('span', null, b), c ? U.h('i', null, c) : null)));
  /* les étapes. at : case montrée, ou « tout » pour le plateau entier */
  function steps(s) {
    const M = MAPS.get(s.map), N = M.N, g = guideOf(s), last = s.rounds <= 5 ? 1 : 3, find = t => { const i = N.findIndex((n, k) => n.t === t && n.zone === 'plage' && k !== M.start && k !== s.star); return i >= 0 ? i : N.findIndex(n => n.t === t); };
    const Z = M.zones, L = [];
    L.push({ at: 'tout', ic: M.e, t: g[2], h: 'Je suis <b>' + g[1] + '</b>, ton guide. Bienvenue sur <b>' + M.name + '</b> ! Le but : avoir <b>le plus d\'étoiles ⭐</b> au bout de <b>' + s.rounds + ' tours</b>. Tu pars avec ' + 10 + ' pièces 🪙.' });
    L.push({ at: s.star, ic: '⭐', t: 'L\'étoile : 20 pièces', h: 'Il suffit de <b>passer</b> dessus, pas besoin de t\'arrêter pile. Si tu as <b>20 pièces</b>, je te demande si tu l\'achètes. Ensuite elle part sur une autre case. Une étoile filante peut la mettre à <b>10 pièces</b> !' });
    L.push({ at: find('b'), ic: '🔵', t: 'Case bleue', h: 'Tu t\'arrêtes dessus : <b>+3 pièces</b>.' });
    L.push({ at: find('r'), ic: '🔴', t: 'Case rouge', h: 'Aïe : <b>−3 pièces</b>.' });
    L.push({ at: find('q'), ic: '❓', t: 'Case surprise', h: 'Un événement au hasard, bon ou mauvais. Ici, il peut arriver :', x: () => rows(events(s)) });
    L.push({ at: find('i'), ic: '🎁', t: 'Case cadeau', h: 'Tu reçois <b>un objet gratuit</b>. Ton sac en contient <b>3</b> au maximum. Sac plein : +3 pièces à la place.' });
    L.push({ at: find('s'), ic: '🛒', t: 'Boutique : acheter', h: 'Elle s\'ouvre dès que tu <b>passes devant</b>. Touche un objet pour l\'acheter avec tes pièces, puis <b>Continuer ma route</b>. Garde de quoi payer l\'étoile !' });
    L.push({ at: find('s'), ic: '🎒', t: 'Objets : les utiliser', h: '<b>Au début de ton tour</b>, tes objets sont affichés au-dessus du dé. Touche celui que tu veux, puis <b>Utiliser</b>. Un seul par tour, <b>avant</b> de lancer.', x: () => rows(Object.keys(A.ITEMS).filter(k => (A.ITEMS[k].min || 0) <= s.mean).map(k => [A.ITEMS[k].e + ' ' + A.ITEMS[k].n, A.desc(s, k), A.ITEMS[k].c + ' 🪙'])) });
    L.push({ at: find('d'), ic: '⚔️', t: 'Case duel', h: 'Choisis <b>un adversaire</b> et <b>une mise</b> : 5, 10 ou 20 pièces. Vous jouez un mini-jeu à deux, et le gagnant prend la mise.' });
    L.push({ at: find('v'), ic: '🦝', t: 'Filou le raton voleur', h: 'Il vole jusqu\'à <b>' + A.pull(s) + ' pièces</b> à qui tu veux' + (s.mean ? '. Parfois, contre 30 pièces, il vole même <b>une étoile</b>' : '') + '. Si on te vole, tu peux <b>esquiver</b> : touche le bouton quand le trait blanc passe dans le vert.' });
    L.push({ at: N.findIndex(n => n.zone === 'volcan'), ic: Z.volcan[0], t: 'Les croisements', h: 'Touche <b>la flèche</b> de la route que tu veux. La route <b>' + Z.volcan.join(' ') + '</b> est plus courte, mais pleine de cases rouges. Il y a aussi ' + Z.jungle.join(' ') + ' et ' + Z.bateau.join(' ') + '.' });
    L.push({ at: 'tout', ic: '🎮', t: 'Les mini-jeux', h: 'Un mini-jeu arrive <b>à la fin de chaque tour</b>, quand tout le monde a lancé le dé. Il rapporte <b>5 pièces</b> au premier, puis <b>3, 2 et 1</b>. Le gagnant commence le tour suivant.' });
    L.push({ at: 'tout', ic: '🏁', t: 'La fin de partie', h: (last > 1 ? 'Les <b>' + last + ' derniers tours</b>' : 'Au <b>dernier tour</b>') + ', les cases 🔵 et 🔴 comptent <b>double</b>.' + (s.bonus ? ' Puis je remets des <b>étoiles bonus</b> : mini-jeux gagnés, cases parcourues, objets utilisés… Rien n\'est joué avant la fin !' : '') + ' À égalité d\'étoiles, les pièces départagent. Bonne chance !' });
    return L;
  }

  /* bulle du guide. root._gd : { i, local } ; la caméra du plateau suit root._gd.at */
  function close(root) { root._gd = null; if (root._gb) root._gb.classList.add('hidden'); }
  function open(root, local) { root._gd = { i: 0, local: !!local, at: 'tout' }; paint(root); }
  function paint(root) {
    const s = root._s, v = root._v, G = root._gd, b = root._gb; if (!G) return; const L = G.L = G.L || steps(s), x = L[G.i], g = guideOf(s), humans = v.me.filter(i => !s.players[i].bot), sent = !G.local && (!humans.length || humans.every(i => s.gok[i]));
    G.at = x.at; b.className = 'av-gd' + (root._three ? '' : ' plat') + (v.tv ? ' tv' : ''); b.innerHTML = '';
    const go = d => () => { Sfx.play('tap'); G.i = U.clamp(G.i + d, 0, L.length - 1); paint(root); }, end = () => { Sfx.play('tap'); if (G.local) return close(root); humans.forEach(i => root._v.send(i, { gok: 1 })); };
    b.append(U.h('div.gd-q', null, root._three ? null : U.h('span.gd-em', null, g[0]), U.h('b', null, g[1]), U.h('span.gd-n', null, (G.i + 1) + ' / ' + L.length)),
      U.h('div.gd-c', null, U.h('h3', null, x.ic + ' ' + x.t), U.h('p', { html: x.h.replace(/ ([!?:…])/g, '\u00a0$1') }), x.x ? x.x() : null));
    if (v.tv) return;
    if (sent && v.me.length) { const w = s.players.filter((p, i) => !p.bot && !s.gok[i]); b.append(U.h('div.gd-w', null, '⏳ On attend ' + w.map(p => p.name).join(', ') + '…')); if (G.i < L.length - 1 || G.i) b.append(U.h('div.gd-b', null, U.h('button.gd-p', { onclick: go(-1), disabled: !G.i }, '‹'), U.h('button.gd-p', { onclick: go(1), disabled: G.i === L.length - 1 }, '›'))); return; }
    const first = G.i === 0, fin = G.i === L.length - 1;
    b.append(U.h('div.gd-b', null, first ? U.h('button.gd-s', { onclick: end }, G.local ? 'Fermer' : 'Je connais déjà') : U.h('button.gd-p', { onclick: go(-1), 'aria-label': 'Précédent' }, '‹'), fin ? U.h('button.gd-g', { onclick: end }, G.local ? 'Compris !' : 'C\'est parti !') : U.h('button.gd-g', { onclick: go(1) }, first ? 'Explique-moi' : 'Suivant ›'), first || fin ? null : U.h('button.gd-s', { onclick: end }, G.local ? 'Fermer' : 'Passer')));
  }
  // appelé à chaque affichage du plateau
  function sync(root, s, v) {
    if (v.demo) return; const G = root._gd;
    if (s.phase === 'guide') { const k = s.gok.map(Number).join(''); if (!G || G.local) open(root); else if (root._gk !== k) paint(root); root._gk = k; if (v.tv && !root._gt) root._gt = setInterval(() => { if (!root.isConnected || !root._gd) { clearInterval(root._gt); root._gt = 0; return; } root._gd.i = (root._gd.i + 1) % root._gd.L.length; paint(root); }, 7500); }
    else if (G && (!G.local || ['vote', 'roulette', 'ready', 'compte', 'mini', 'result', 'bilan', 'award', 'podium', 'end', 'dodge'].includes(s.phase))) close(root);
  }

  /* ---------- écran « prêts ? » ---------- */
  function how(id) {
    const J = JEUX[id]; if (!J) return U.h('p.av-how', null, A.ruleOf(id).how);
    return U.h('div.av-aide', null, U.h('p', null, U.h('b', null, '🎯 Le but'), U.h('span', { html: J.b })), U.h('p', null, U.h('b', null, '👆 Comment jouer'), J.j.map(t => U.h('span.li', { html: t.replace(/ ([!?:…])/g, '\u00a0$1') }))), U.h('p.tip', null, U.h('b', null, '💡 Astuce'), U.h('span', { html: J.a.replace(/ ([!?:…])/g, '\u00a0$1') })));
  }

  /* ---------- cérémonie de fin ---------- */
  const say = (root, s, t) => { const g = guideOf(s); return U.h('div.ce-say', null, root._pic ? U.h('img', { src: root._pic, alt: g[1] }) : U.h('span.gd-em', null, g[0]), U.h('p', { html: t.replace(/ ([!?:…])/g, '\u00a0$1') })); };
  const skip = (root, s, v) => { const h = s.players.map((p, i) => i).filter(i => !s.players[i].bot); return !v.demo && !v.tv && h.length === 1 && v.me.includes(h[0]) ? U.h('button.av-back', { onclick: () => root._v.send(h[0], { next: 1 }) }, 'Passer ›') : null; };
  const name = (s, i) => '<b>' + U.esc(s.players[i].name) + '</b>', et = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' et ' + l[l.length - 1], S = n => n + ' étoile' + (n > 1 ? 's' : '');
  function bilan(root, s, v) {
    const o = s.pl.map((_, i) => i).sort((a, b) => s.pl[b].stars * 1000 + s.pl[b].coins - s.pl[a].stars * 1000 - s.pl[a].coins), n = s.awards.length;
    return U.h('div.av-box.ce', null, U.h('h2', null, '🏁 La course est finie !'), say(root, s, n ? 'Voici le classement… pour l\'instant ! Il reste <b>' + n + ' étoile' + (n > 1 ? 's' : '') + ' bonus</b> à remettre, et tout peut changer.' : 'Voici le classement final. Place au podium !'),
      o.map((i, k) => U.h('div.av-row', { style: { '--pc': s.players[i].color, animationDelay: (o.length - k) * 0.35 + 's' } }, U.h('span.av-md', null, k + 1 + (k ? 'e' : 'er')), U.h('span.av-pa', null, s.players[i].avatar), U.h('span.av-pn', null, s.players[i].name), U.h('b', null, '⭐ ' + s.pl[i].stars + '  🪙 ' + s.pl[i].coins))), skip(root, s, v));
  }
  function award(root, s, v) {
    const w = s.award, el = Math.max(0, v.now() - w.at), dl = ms => ({ animationDelay: ms - el + 'ms' }), max = Math.max(...w.vals, 1);
    return U.h('div.av-box.ce', null, U.h('h2', null, w.e + ' ' + w.n), say(root, s, w.d + (w.who.length > 1 ? ' En cas d\'égalité, chacun reçoit une étoile.' : '')),
      U.h('div.ce-bars', null, s.players.map((p, i) => U.h('div.ce-bar' + (w.who.includes(i) ? '.top' : ''), { style: { '--pc': p.color } }, U.h('span', null, p.avatar), U.h('div', null, U.h('i', { style: Object.assign({ width: Math.max(4, w.vals[i] / max * 100) + '%' }, dl(700)) })), U.h('b', { style: dl(2300) }, String(w.vals[i])), U.h('em', { style: dl(3300) }, w.who.includes(i) ? '+1 ⭐' : '')))),
      U.h('p.ce-win', { style: dl(3300), html: et(w.who.map(i => name(s, i))) + ' : ' + w.t + ', <b>+1 étoile</b>' }), skip(root, s, v));
  }
  // pourquoi ce joueur gagne
  function why(s) {
    const val = i => s.pl[i].stars * 1000 + s.pl[i].coins, b = Math.max(...s.pl.map((_, i) => val(i))), W = s.pl.map((_, i) => i).filter(i => val(i) === b), i = W[0], q = s.pl[i], bon = (s.bon || [])[i] || 0, same = s.pl.map((_, k) => k).filter(k => !W.includes(k) && s.pl[k].stars === q.stars);
    if (W.length > 1) return et(W.map(k => name(s, k))) + ' finissent <b>à égalité parfaite</b> : ' + S(q.stars) + ' et ' + q.coins + ' pièces chacun.';
    return name(s, i) + ' gagne avec <b>' + S(q.stars) + '</b>' + (bon ? ' (dont ' + bon + ' en bonus)' : '') + (same.length ? '. Autant que ' + et(same.map(k => name(s, k))) + ', mais avec plus de pièces : <b>' + q.coins + ' 🪙</b>' : ' et ' + q.coins + ' pièces') + '.';
  }

  /* ---------- musique ---------- */
  const online = () => !!(App.lobby && App.lobby.online) || !!Online.room, tvOn = () => !!(App.session && App.net && App.lobby && App.lobby.tvs && App.lobby.tvs.size);
  const owner = v => !v.demo && (v.tv || v.local || (!!App.session && !tvOn()) || (!App.session && online()));
  const heard = (s, v) => v.tv ? s.mus !== false : Store.get('musAv', true);
  function music(root, s, v) {
    const btn = root._mb, tv = tvOn(); if (btn) { const on = tv ? s.mus !== false : Store.get('musAv', true); btn.classList.toggle('hidden', v.demo || v.tv || !(tv ? App.session : owner(v))); btn.classList.toggle('off', !on); btn.setAttribute('aria-pressed', String(on)); }
    if (!owner(v)) return; const el = root.closest('.game-screen'); if (!el || !el._gv) return;
    Musique.start(el, () => {
      const s = el._gv.state; if (!s || !s.pl || s.over || !heard(s, v) || !owner(v)) return null; const p = s.phase, vite = A.isFinal(s) ? 1.14 : 1;
      if (p === 'mini') return ['poulet', 'duel', 'coffre'].includes(s.mini && s.mini.id) ? null : { air: 'mini', vol: 0.42 };   // jeux où il faut écouter
      if (p === 'compte') return null;   // on entend le compte à rebours
      return p === 'bilan' || p === 'award' ? { air: 'suspense', vol: 0.7 } : p === 'podium' ? { air: 'fete', vol: 0.75 } : { air: s.map, vite, vol: p === 'guide' || p === 'vote' ? 0.4 : 0.62 };
    });
  }
  function toggle(root) { const s = root._s, v = root._v; if (tvOn()) v.send(v.me[0] || 0, { mus: s.mus === false }); else Store.set('musAv', !Store.get('musAv', true)); Sfx.play('tap'); music(root, s, v); }

  window.__AV_AIDE = { JEUX, guideOf, steps, open, close, sync, how, bilan, award, why, say, skip, music, toggle };
})();
