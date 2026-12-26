/* Mot sur le front (id « front ») — 2 à 4 joueurs : téléphone sur le front, les autres font deviner le mot.
   Écran vers le sol : trouvé ! Écran vers le ciel : on passe. Sans capteur : deux grands boutons, tenus par un autre joueur. */
'use strict';
(function () {
  const W = l => l.split(',').map(x => x.trim());
  const CAT = {
    animaux: ['🦁', 'Animaux', W('Girafe,Éléphant,Kangourou,Pingouin,Crocodile,Hérisson,Escargot,Requin,Papillon,Tortue,Singe,Chauve-souris,Dauphin,Autruche,Écureuil,Lapin,Hippopotame,Araignée,Chameau,Paon,Poulpe,Renard,Ours polaire,Coccinelle,Serpent,Hibou,Vache,Mouton,Cochon,Coq,Grenouille,Zèbre,Panthère,Koala,Loup,Moustique,Baleine,Crabe,Perroquet,Âne,Taupe,Castor,Flamant rose,Lama,Abeille,Phoque,Rhinocéros,Souris,Cygne,Paresseux')],
    metiers: ['👩‍🚒', 'Métiers', W('Pompier,Boulanger,Dentiste,Policier,Coiffeur,Facteur,Astronaute,Professeur,Cuisinier,Magicien,Pilote d\'avion,Vétérinaire,Peintre,Plombier,Fermier,Chanteur,Médecin,Maçon,Photographe,Jardinier,Juge,Pêcheur,Clown,Danseur,Journaliste,Serveur,Menuisier,Électricien,Bibliothécaire,Arbitre,Détective,Infirmier,Chauffeur de bus,Fleuriste,Marin,Éboueur,Pharmacien,Garagiste,Architecte,Sculpteur,Caissier,Sauveteur en mer,Apiculteur,Acteur,Maître-nageur')],
    manger: ['🍕', 'À manger', W('Pizza,Croissant,Spaghetti,Fromage,Glace,Crêpe,Hamburger,Banane,Ananas,Soupe,Raclette,Chocolat,Œuf au plat,Sushi,Frites,Pastèque,Camembert,Omelette,Barbe à papa,Popcorn,Carotte,Citron,Moutarde,Escargots,Baguette,Gaufre,Yaourt,Couscous,Fraise,Concombre,Miel,Quiche,Artichaut,Confiture,Saucisson,Noix de coco,Champignon,Gâteau d\'anniversaire,Oignon,Kiwi,Ratatouille,Macaron,Galette des rois,Huître,Purée,Cornichon')],
    objets: ['🪥', 'Objets', W('Brosse à dents,Parapluie,Aspirateur,Télécommande,Échelle,Ciseaux,Lunettes,Réveil,Oreiller,Marteau,Miroir,Balai,Clé,Bougie,Poubelle,Ballon,Sac à dos,Téléphone,Casserole,Tournevis,Peigne,Valise,Lampe de poche,Tire-bouchon,Grille-pain,Chaussette,Aimant,Boussole,Trombone,Stylo,Fer à repasser,Arrosoir,Tondeuse,Rideau,Cadenas,Passoire,Thermomètre,Sifflet,Dé à coudre,Machine à laver,Hamac,Jumelles,Trottinette,Savon,Papier toilette')],
    actions: ['🤸', 'À mimer', W('Faire du vélo,Se brosser les dents,Jouer de la guitare,Dormir,Pêcher,Conduire,Nager,Skier,Manger une glace,Changer une ampoule,Escalader,Passer l\'aspirateur,Boxer,Jongler,Se raser,Prendre une photo,Jouer au tennis,Peindre un mur,Faire une crêpe,Éternuer,Marcher sur la Lune,Ouvrir un cadeau,Monter à cheval,Tricoter,Couper un arbre,Faire du surf,Se maquiller,Jouer du piano,Porter un sac lourd,Planter un clou,Lire un journal,Téléphoner,Tirer à l\'arc,Danser le rock,Pousser une voiture,Bercer un bébé,Marcher sur un fil,Faire la vaisselle,Essayer des chaussures,Chasser un moustique')],
    lieux: ['🗼', 'Lieux', W('Tour Eiffel,Plage,École,Hôpital,Piscine,Cinéma,Zoo,Bibliothèque,Désert,Château,Gare,Aéroport,Ferme,Boulangerie,Prison,Phare,Volcan,Île déserte,Supermarché,Musée,Forêt,Cirque,Stade,Restaurant,Grotte,Pyramide,Station de ski,Fête foraine,Camping,Pôle Nord,Jungle,Venise,Sous-marin,Station spatiale,Cimetière,Marché,Métro,Toilettes,Grenier,Pont d\'Avignon,Mont Blanc,Cascade,Igloo,Moulin')],
    sports: ['⚽', 'Sports et loisirs', W('Football,Tennis,Natation,Judo,Escalade,Rugby,Ski,Basket,Pétanque,Équitation,Golf,Cyclisme,Boxe,Escrime,Surf,Karaté,Handball,Patinage,Volley,Ping-pong,Marathon,Parachutisme,Tir à l\'arc,Yoga,Bowling,Cache-cache,Échecs,Randonnée,Gymnastique,Saut à la perche,Plongée,Billard,Marelle,Corde à sauter,Trampoline,Fléchettes,Pêche,Karting,Aviron,Badminton,Danse classique,Puzzle,Cerf-volant,Camping')],
    perso: ['🧙', 'Personnages', W('Père Noël,Pirate,Princesse,Vampire,Fantôme,Sorcière,Roi,Chevalier,Robot,Cow-boy,Momie,Fée,Dragon,Extraterrestre,Napoléon,Cléopâtre,Zorro,Robin des Bois,Le Petit Chaperon rouge,Le Grand Méchant Loup,Cendrillon,Blanche-Neige,Pinocchio,Dracula,Sherlock Holmes,Jules César,Jeanne d\'Arc,Louis XIV,Merlin l\'enchanteur,Le Petit Poucet,Barbe bleue,Ogre,Sirène,Viking,Ninja,Pharaon,Lutin,Géant,La Joconde,Aladin,Peter Pan,Le Chat botté,Cupidon,Homme des cavernes')],
  };
  const KEYS = Object.keys(CAT), shut = s => { s.phase = 'res'; s.until = 0; fx(s, 'crown'); };
  function ready(s, now) { s.phase = 'ready'; s.list = []; s.until = s.players[s.turn].bot ? now + 1600 : 0; }
  function draw(s) { const P = s.pool[s.cat] = s.pool[s.cat] && s.pool[s.cat].length ? s.pool[s.cat] : U.shuffle(CAT[s.cat][2].slice()); s.w = P.pop(); s.i++; }
  registerGame({
    id: 'front', name: 'Mot sur le front', emoji: '🤔', color: '#ff7096', tag: 'Fais-moi deviner !', seats: { min: 2, max: 4 },
    options: [{ key: 'dur', label: 'Temps', choices: [['45', '45 s'], ['60', '60 s'], ['90', '90 s']], def: '60' }, { key: 'rounds', label: 'Passages chacun', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '2' }],
    rules: '<p>Choisis un thème, puis pose le téléphone <b>sur ton front</b>, écran vers les autres. Ils te font deviner le mot : en parlant, en mimant, en faisant des bruits… sans dire le mot !</p><p>✅ Trouvé : <b>bascule l\'écran vers le sol</b>.<br>⏭️ Tu passes : <b>bascule-le vers le plafond</b>.<br>Puis reviens droit pour le mot suivant.</p><p>Un point par mot trouvé. À la fin de ton passage, on peut corriger la liste en touchant un mot. Sans capteur, un autre joueur tient le téléphone et touche les boutons.</p><p>⚠️ Tiens bien le téléphone à deux mains.</p>',
    init(players, o, now) { const s = { players, net: !o.$local, dur: (+o.dur || 60) * 1000, rounds: +o.rounds || 2, sc: players.map(() => 0), pl: players.map(() => 0), turn: U.rnd(players.length), cat: 'animaux', pool: {}, w: '', i: 0, over: false }; ready(s, now || Date.now()); return s; },
    active: s => [s.turn], noTurnToast: () => true, score: (s, p) => s.sc[p],
    act(s, p, a, now) {
      if (s.over || !a || p !== s.turn) return false;
      if (s.phase === 'ready' && CAT[a.cat]) { s.cat = a.cat; s.phase = 'wait'; return true; }
      if (s.phase === 'wait' && a.go) { s.phase = 'count'; s.until = now + 3000; return true; }
      if (s.phase === 'play' && (a.ok || a.pass) && a.i === s.i) { s.list.push([s.w, a.ok ? 1 : 0]); draw(s); return true; }
      if (s.phase === 'res' && Number.isInteger(a.flip) && s.list[a.flip]) { s.list[a.flip][1] ^= 1; return true; }
      if (s.phase === 'res' && a.next) { s.sc[p] += s.list.filter(x => x[1]).length; s.pl[p]++; if (s.pl.every(n => n >= s.rounds)) { s.over = true; const m = Math.max(...s.sc), w = s.sc.map((v, i) => v === m ? i : -1).filter(i => i >= 0); if (w.length === s.players.length) s.draw = true; else s.winners = w; fx(s, 'win'); return true; } s.turn = (s.turn + 1) % s.players.length; ready(s, now); return true; }
      return false;
    },
    tick(s, now) {
      if (s.over || !s.until || now < s.until) return false; const bot = s.players[s.turn].bot;
      if (s.phase === 'ready') { s.cat = U.choice(KEYS); s.phase = 'count'; s.until = now + 900; return true; }
      if (s.phase === 'count') { s.phase = 'play'; s.i = 0; draw(s); fx(s, 'go'); if (bot) { for (let k = 0, n = 5 + U.rnd(6); k < n; k++) { s.list.push([s.w, Math.random() < .7 ? 1 : 0]); draw(s); } s.until = now + 2600; } else s.until = now + s.dur; return true; }
      if (s.phase === 'play') { if (!bot) s.list.push([s.w, 0]); shut(s); if (bot) s.until = now + 3000; return true; }
      if (s.phase === 'res' && bot) return this.act(s, s.turn, { next: 1 }, now); return false;
    },
    status: (s, v) => s.over ? '' : turnStatus(s, v),
    render(root, s, v) {
      const T = s.players[s.turn], mine = v.me.includes(s.turn) && !T.bot, full = s.phase === 'wait' || s.phase === 'count' || s.phase === 'play', send = a => root._v.send(root._s.turn, a), sen = mine && Motion.can(); root._s = s; root._v = v;
      if (v.demo) { const w = ['Girafe', 'Pompier', 'Pizza', 'Château'][Math.floor(Date.now() / 1700) % 4]; root.innerHTML = '<div class="fmot"><div class="fr-demo"><i>📱</i><b>' + w + '</b></div><div class="fr-dm">🙈<br>🗣️ 🗣️</div></div>'; if (!root._dm) root._dm = setInterval(() => { if (!root.isConnected) { clearInterval(root._dm); root._dm = 0; return; } const b = root.querySelector('b'); if (b) b.textContent = ['Girafe', 'Pompier', 'Pizza', 'Château'][Math.floor(Date.now() / 1700) % 4]; }, 400); return; }
      const wide = full && mine; if (root._wide !== wide) { root._wide = wide; if (sen || root._sen) { root._sen = sen; setOrientation(wide ? 'landscape' : 'portrait'); } }
      const key = [s.gameNo, s.turn, s.phase, s.i, s.list.length, s.list.map(x => x[1]).join('')].join('|'); if (root._key === key) return; const was = root._ph; root._key = key; root._ph = s.phase;
      const box = U.h('div.fmot' + (wide ? '.full' : '')), put = (...a) => box.append(...a.filter(Boolean));
      if (s.phase === 'ready') put(U.h('div.fr-av', null, T.avatar), U.h('h2', null, mine ? T.name + ', choisis un thème' : T.name + ' choisit un thème…'), mine ? U.h('div.fr-cats', null, KEYS.map(k => U.h('button', { type: 'button', onclick: () => { Sfx.play('tap'); send({ cat: k }); } }, U.h('span', null, CAT[k][0]), CAT[k][1]))) : null);
      else if (s.phase === 'wait') put(U.h('div.fr-av', null, CAT[s.cat][0]), U.h('h2', null, mine ? (sen ? '📱 Mets le téléphone sur ton front' : 'Donne le téléphone à un autre joueur') : T.name + ' se prépare…'), mine ? U.h('button.btn.big', { onclick: () => send({ go: 1 }) }, 'C\'est parti') : null);
      else if (s.phase === 'count') { const n = U.h('div.fr-n', null, '3'); box.append(n); const iv = setInterval(() => { if (!n.isConnected) return clearInterval(iv); const k = Math.ceil((root._s.until - root._v.now()) / 1000); if (k > 0 && n.textContent !== '' + k) { n.textContent = k; Sfx.play('count'); } }, 80); }
      else if (s.phase === 'play') {
        const show = mine ? s.w : s.net ? s.w : s.w, last = s.list[s.list.length - 1]; box.append(U.h('div.fr-time', null, U.h('i')), U.h('div.fr-w', { style: { fontSize: 'min(' + Math.min(19, 150 / Math.max(6, ...show.split(' ').map(x => x.length))).toFixed(1) + 'cqw, 34cqh)' } }, T.bot ? '🤖' : show), U.h('div.fr-hint', null, T.bot ? T.name + ' devine…' : mine ? (sen ? '⬇️ trouvé   ⬆️ passer' : '') : 'Fais deviner à ' + T.name + ' !')); const i = box.querySelector('i'); i.style.animation = 'siBar ' + Math.max(0, s.until - v.now()) + 'ms linear both';
        if (mine && !sen) box.append(U.h('div.fr-btns', null, U.h('button.no', { onclick: () => send({ pass: 1, i: s.i }) }, '⏭️ Passer'), U.h('button.yes', { onclick: () => send({ ok: 1, i: s.i }) }, '✅ Trouvé')));
        if (was === 'play' && last) { box.classList.add(last[1] ? 'yes' : 'no'); Sfx.play(last[1] ? 'good' : 'flip'); vibrate(last[1] ? 90 : 40); }
      } else put(U.h('h2', null, T.avatar + ' ' + T.name + ' : ' + s.list.filter(x => x[1]).length + ' mot' + (s.list.filter(x => x[1]).length > 1 ? 's' : '')), U.h('div.fmot-list', null, s.list.map((x, k) => U.h('button', { type: 'button', class: x[1] ? 'yes' : 'no', disabled: !mine, onclick: () => send({ flip: k }) }, (x[1] ? '✅ ' : '⏭️ ') + x[0]))), mine ? U.h('small', null, 'Touche un mot pour corriger') : null, mine ? U.h('button.btn.big', { onclick: () => send({ next: 1 }) }, 'Suivant') : null);
      root.replaceChildren(box);
      if (sen && full && !root._iv) {   // capteur : front, sol, plafond
        let t0 = 0, armed = false, sent = -1; root._iv = setInterval(() => {
          const s = root._s; if (!root.isConnected || !['wait', 'count', 'play'].includes(s.phase) || s.over) { clearInterval(root._iv); root._iv = 0; if (!root.isConnected) setOrientation('portrait'); return; }
          if (!Motion.el || !Motion.el.isConnected) Motion.use(root); const m = Motion.read(), n = performance.now(); if (!m) return; const up = Math.abs(m.z) < .42;
          if (s.phase === 'wait') { if (up) { if (!t0) t0 = n; else if (n - t0 > 1100 && innerWidth > innerHeight) { t0 = n + 5000; setOrientation('lock'); send({ go: 1 }); } } else if (t0 < n) t0 = 0; return; }
          if (s.phase !== 'play') return; if (up) armed = true; else if (armed && Math.abs(m.z) > .62 && sent !== s.i) { armed = false; sent = s.i; send(m.z < 0 ? { ok: 1, i: s.i } : { pass: 1, i: s.i }); }
        }, 25);
      }
    },
  });
  window.__FRONT = CAT;
})();
