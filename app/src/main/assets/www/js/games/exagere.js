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

  // Questions difficiles : années et mesures difficiles à estimer. 'an' = la réponse est une année
  const QH = [
    ['En quelle année Charlemagne a-t-il été couronné empereur ?', 800, 'le 25 décembre 800', 'an'],
    ['En quelle année a eu lieu la bataille d\'Hastings ?', 1066, '1066, Guillaume le Conquérant', 'an'],
    ['En quelle année Jeanne d\'Arc est-elle morte ?', 1431, 'à Rouen, en 1431', 'an'],
    ['En quelle année Constantinople est-elle tombée aux mains des Ottomans ?', 1453, '1453', 'an'],
    ['En quelle année a eu lieu la bataille de Marignan ?', 1515, '1515, François Iᵉʳ', 'an'],
    ['En quelle année Henri IV a-t-il signé l\'édit de Nantes ?', 1598, '1598', 'an'],
    ['En quelle année Louis XIV a-t-il révoqué l\'édit de Nantes ?', 1685, '1685', 'an'],
    ['En quelle année est né Mozart ?', 1756, 'le 27 janvier 1756, à Salzbourg', 'an'],
    ['En quelle année a été signée la Déclaration d\'indépendance des États-Unis ?', 1776, 'le 4 juillet 1776', 'an'],
    ['En quelle année a eu lieu le premier vol habité en montgolfière ?', 1783, '1783, à Paris', 'an'],
    ['En quelle année Louis XVI a-t-il été guillotiné ?', 1793, 'le 21 janvier 1793', 'an'],
    ['En quelle année le Louvre a-t-il ouvert comme musée ?', 1793, '1793', 'an'],
    ['En quelle année est né Napoléon Bonaparte ?', 1769, 'le 15 août 1769, à Ajaccio', 'an'],
    ['En quelle année Napoléon a-t-il été sacré empereur ?', 1804, 'le 2 décembre 1804', 'an'],
    ['En quelle année a eu lieu la bataille de Waterloo ?', 1815, 'le 18 juin 1815', 'an'],
    ['En quelle année est né Victor Hugo ?', 1802, '1802, à Besançon', 'an'],
    ['En quelle année Laennec a-t-il inventé le stéthoscope ?', 1816, '1816', 'an'],
    ['En quelle année l\'esclavage a-t-il été définitivement aboli en France ?', 1848, '1848', 'an'],
    ['En quelle année sont parus « Les Misérables » de Victor Hugo ?', 1862, '1862', 'an'],
    ['En quelle année Graham Bell a-t-il breveté le téléphone ?', 1876, '1876', 'an'],
    ['En quelle année Pasteur a-t-il réussi la première vaccination contre la rage ?', 1885, '1885', 'an'],
    ['En quelle année la tour Eiffel a-t-elle été inaugurée ?', 1889, 'pour l\'Exposition universelle de 1889', 'an'],
    ['En quelle année les frères Lumière ont-ils fait leur première projection publique ?', 1895, 'le 28 décembre 1895', 'an'],
    ['En quelle année ont eu lieu les premiers Jeux olympiques modernes ?', 1896, 'à Athènes, en 1896', 'an'],
    ['En quelle année Becquerel a-t-il découvert la radioactivité ?', 1896, '1896', 'an'],
    ['En quelle année le premier prix Nobel a-t-il été décerné ?', 1901, '1901', 'an'],
    ['En quelle année a eu lieu le premier vol des frères Wright ?', 1903, 'le 17 décembre 1903', 'an'],
    ['En quelle année a eu lieu le premier Tour de France ?', 1903, '1903', 'an'],
    ['En quelle année Marie Curie a-t-elle reçu son premier prix Nobel ?', 1903, 'prix Nobel de physique 1903', 'an'],
    ['En quelle année le Titanic a-t-il coulé ?', 1912, 'dans la nuit du 14 au 15 avril 1912', 'an'],
    ['En quelle année Fleming a-t-il découvert la pénicilline ?', 1928, '1928', 'an'],
    ['En quelle année Mickey Mouse est-il apparu pour la première fois ?', 1928, '« Steamboat Willie », 1928', 'an'],
    ['En quelle année est paru le premier album de Tintin ?', 1929, 'Tintin est né en 1929', 'an'],
    ['En quelle année a eu lieu la première Coupe du monde de football ?', 1930, 'en Uruguay, 1930', 'an'],
    ['En quelle année Pluton a-t-elle été découverte ?', 1930, '1930', 'an'],
    ['En quelle année le Monopoly a-t-il été édité par Parker Brothers ?', 1935, '1935', 'an'],
    ['En quelle année est sorti « Blanche-Neige et les Sept Nains » de Disney ?', 1937, '1937', 'an'],
    ['En quelle année a commencé la Seconde Guerre mondiale ?', 1939, '1939', 'an'],
    ['En quelle année « Le Petit Prince » a-t-il été publié ?', 1943, '1943', 'an'],
    ['En quelle année les Françaises ont-elles obtenu le droit de vote ?', 1944, '1944 (premier vote en 1945)', 'an'],
    ['En quelle année l\'ONU a-t-elle été créée ?', 1945, '1945', 'an'],
    ['En quelle année la structure en double hélice de l\'ADN a-t-elle été découverte ?', 1953, '1953', 'an'],
    ['En quelle année la brique LEGO moderne a-t-elle été brevetée ?', 1958, '1958', 'an'],
    ['En quelle année Astérix est-il apparu pour la première fois ?', 1959, '1959, dans le journal Pilote', 'an'],
    ['En quelle année Youri Gagarine est-il allé dans l\'espace ?', 1961, 'le 12 avril 1961', 'an'],
    ['En quelle année ont été signés les accords d\'Évian ?', 1962, '1962', 'an'],
    ['En quelle année a eu lieu la première greffe du cœur ?', 1967, '1967, en Afrique du Sud', 'an'],
    ['En quelle année le Concorde a-t-il volé pour la première fois ?', 1969, '1969', 'an'],
    ['En quelle année le Rubik\'s Cube a-t-il été inventé ?', 1974, '1974', 'an'],
    ['En quelle année est sorti le premier film Star Wars ?', 1977, '1977', 'an'],
    ['En quelle année la peine de mort a-t-elle été abolie en France ?', 1981, '1981', 'an'],
    ['En quelle année le TGV a-t-il été mis en service ?', 1981, 'Paris–Lyon, 1981', 'an'],
    ['En quelle année est sortie la première Game Boy ?', 1989, '1989', 'an'],
    ['En quelle année le mur de Berlin est-il tombé ?', 1989, 'le 9 novembre 1989', 'an'],
    ['En quelle année le premier site web a-t-il été mis en ligne ?', 1991, '1991, au CERN', 'an'],
    ['En quelle année Disneyland Paris a-t-il ouvert ?', 1992, '1992', 'an'],
    ['En quelle année le premier SMS a-t-il été envoyé ?', 1992, '1992 : « Merry Christmas »', 'an'],
    ['En quelle année la première PlayStation est-elle sortie ?', 1994, 'au Japon, en 1994', 'an'],
    ['En quelle année le tunnel sous la Manche a-t-il été inauguré ?', 1994, '1994', 'an'],
    ['En quelle année est sorti le premier livre Harry Potter ?', 1997, '1997', 'an'],
    ['En quelle année Google a-t-il été fondé ?', 1998, '1998', 'an'],
    ['En quelle année Wikipédia a-t-elle été créée ?', 2001, '2001', 'an'],
    ['En quelle année les pièces et billets en euros sont-ils arrivés ?', 2002, 'le 1ᵉʳ janvier 2002', 'an'],
    ['En quelle année Facebook a-t-il été créé ?', 2004, '2004', 'an'],
    ['En quelle année le premier iPhone a-t-il été présenté ?', 2007, '2007', 'an'],
    ['En quelle année Notre-Dame de Paris a-t-elle brûlé ?', 2019, 'le 15 avril 2019', 'an'],
    ['En quelle année l\'Empire romain d\'Occident a-t-il pris fin ?', 476, '476', 'an'],
    ['En quelle année commence le calendrier musulman (l\'Hégire) ?', 622, '622', 'an'],
    ['Combien d\'années a duré le règne de Louis XIV ?', 72, 'de 1643 à 1715 : 72 ans'],
    ['Longueur de la Seine, en kilomètres ?', 777, 'environ 777 km'],
    ['Distance Paris–Marseille à vol d\'oiseau, en kilomètres ?', 660, 'environ 660 km'],
    ['Distance Paris–Lyon à vol d\'oiseau, en kilomètres ?', 390, 'environ 390 km'],
    ['Distance Paris–New York à vol d\'oiseau, en kilomètres ?', 5840, 'environ 5 840 km'],
    ['Longueur du Transsibérien (Moscou–Vladivostok), en kilomètres ?', 9288, '9 288 km'],
    ['Longueur du canal de Suez, en kilomètres ?', 193, 'environ 193 km'],
    ['Longueur du tunnel sous la Manche, en kilomètres ?', 50, 'environ 50 km'],
    ['Longueur du viaduc de Millau, en mètres ?', 2460, '2 460 m'],
    ['Superficie de la France métropolitaine, en milliers de km² ?', 552, 'environ 552 000 km²'],
    ['Altitude du puy de Dôme, en mètres ?', 1465, '1 465 m'],
    ['Altitude du Kilimandjaro, en mètres ?', 5895, '5 895 m'],
    ['Altitude de l\'Aconcagua, plus haut sommet des Amériques, en mètres ?', 6961, '6 961 m'],
    ['Profondeur maximale du lac Baïkal, en mètres ?', 1642, '1 642 m, le lac le plus profond du monde'],
    ['Profondeur de la fosse des Mariannes, en mètres ?', 10994, 'environ 10 994 m'],
    ['Profondeur moyenne des océans, en mètres ?', 3700, 'environ 3 700 m'],
    ['Hauteur du Burj Khalifa, plus haute tour du monde, en mètres ?', 828, '828 m'],
    ['Hauteur de la tour Montparnasse, en mètres ?', 210, 'environ 210 m'],
    ['Hauteur de la statue de la Liberté, du sol au flambeau, en mètres ?', 93, '93 m'],
    ['Hauteur de l\'Arc de triomphe, en mètres ?', 50, 'environ 50 m'],
    ['Hauteur d\'origine de la pyramide de Khéops, en mètres ?', 146, 'environ 146 m (138 m aujourd\'hui)'],
    ['Nombre de marches pour monter au 2ᵉ étage de la tour Eiffel ?', 674, '674 marches'],
    ['Poids de la structure métallique de la tour Eiffel, en tonnes ?', 7300, 'environ 7 300 tonnes'],
    ['Nombre de rivets de la tour Eiffel ?', 2500000, 'environ 2,5 millions'],
    ['Nombre de pièces du château de Versailles ?', 2300, 'environ 2 300 pièces'],
    ['Longueur de la galerie des Glaces de Versailles, en mètres ?', 73, '73 m'],
    ['Nombre de miroirs de la galerie des Glaces ?', 357, '357 miroirs'],
    ['Hauteur de la Joconde, en centimètres ?', 77, '77 cm × 53 cm'],
    ['Nombre de députés à l\'Assemblée nationale ?', 577, '577 députés'],
    ['Nombre de sénateurs en France ?', 348, '348 sénateurs'],
    ['Nombre d\'articles de la Déclaration des droits de l\'homme de 1789 ?', 17, '17 articles'],
    ['Nombre d\'intersections sur un plateau de jeu de go ?', 361, '19 × 19 = 361'],
    ['Nombre de pays traversés par le Danube ?', 10, '10 pays, record du monde'],
    ['Nombre de fuseaux horaires en Russie ?', 11, '11 fuseaux horaires'],
    ['Nombre de pays qui ont une frontière terrestre avec la France métropolitaine ?', 8, 'Belgique, Luxembourg, Allemagne, Suisse, Italie, Monaco, Andorre, Espagne'],
    ['Nombre d\'os dans une main humaine ?', 27, '27 os'],
    ['Nombre de vertèbres de la colonne vertébrale humaine ?', 33, '33 vertèbres (dont certaines soudées)'],
    ['Nombre de dents d\'un chien adulte ?', 42, '42 dents'],
    ['Nombre de dents d\'un chat adulte ?', 30, '30 dents'],
    ['Nombre de neurones dans le cerveau humain, en milliards ?', 86, 'environ 86 milliards'],
    ['Poids moyen d\'un cerveau humain adulte, en grammes ?', 1400, 'environ 1,4 kg'],
    ['Durée de vie d\'un globule rouge, en jours ?', 120, 'environ 120 jours'],
    ['Nombre d\'œufs qu\'une reine abeille peut pondre en un jour ?', 2000, 'jusqu\'à environ 2 000'],
    ['Poids d\'un éléphanteau d\'Afrique à la naissance, en kilos ?', 100, 'environ 100 kg'],
    ['Longueur d\'une grande baleine bleue, en mètres ?', 30, 'jusqu\'à environ 30 m'],
    ['Vitesse d\'un faucon pèlerin en piqué, en km/h ?', 390, 'environ 390 km/h'],
    ['Record de vitesse d\'un TGV (2007), en km/h ?', 574, '574,8 km/h'],
    ['Record du monde du saut en hauteur masculin, en centimètres ?', 245, '2,45 m, Javier Sotomayor (1993)'],
    ['Vitesse du son dans l\'air, en mètres par seconde ?', 340, 'environ 340 m/s'],
    ['Vitesse de rotation de la Terre à l\'équateur, en km/h ?', 1670, 'environ 1 670 km/h'],
    ['Vitesse de la Terre autour du Soleil, en km/h ?', 107000, 'environ 107 000 km/h'],
    ['Distance Terre–Soleil, en millions de kilomètres ?', 150, 'environ 150 millions de km'],
    ['Diamètre du Soleil, en milliers de kilomètres ?', 1392, 'environ 1 392 000 km'],
    ['Température à la surface du Soleil, en °C ?', 5500, 'environ 5 500 °C'],
    ['Temps mis par la lumière du Soleil pour arriver sur Terre, en secondes ?', 500, 'environ 8 min 20 s'],
    ['Âge de l\'Univers, en milliards d\'années (arrondi) ?', 14, 'environ 13,8 milliards d\'années'],
  ];
  const ALL = Q.concat(QH);
  const BOT = { '1': 0.6, '2': 0.35, '3': 0.18 };      // écart (proportionnel) d'estimation des robots
  const BOT_AN = { '1': 90, '2': 35, '3': 12 };        // écart en années

  function newRound(s) {
    const q = s.deck.pop();
    s.q = q; s.bids = []; s.phase = 'bid'; s.result = null;
    s.turn = s.starter;
    // estimation secrète de chaque robot
    const sig = BOT[s.lvl] || 0.35, ans = ALL[q][1], an = ALL[q][3] === 'an';
    s.est = s.players.map(p => !p.bot ? 0 : an ? Math.round(ans + (Math.random() * 2 - 1) * (BOT_AN[s.lvl] || 35)) : Math.max(1, Math.round(ans * Math.exp((Math.random() * 2 - 1) * sig))));
  }
  const lastBid = s => s.bids.length ? s.bids[s.bids.length - 1] : null;

  registerGame({
    id: 'exagere', name: 'T\'exagères !', emoji: '🦆', color: '#f4a261',
    tag: 'Enchères et culture (façon Là t\'abuses)', seats: { min: 2, max: 4 },
    options: [
      { key: 'qs', label: 'Questions', choices: [['dur', 'Difficiles'], ['mix', 'Mélange'], ['facile', 'Faciles (enfants)']], def: 'dur' },
      { key: 'rounds', label: 'Manches', choices: [['5', '5'], ['10', '10'], ['15', '15']], def: '10' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Au pif'], ['2', 'Cultivés'], ['3', 'Encyclopédies']], def: '2' },
    ],
    rules: '<p>Une question s\'affiche : la réponse est <b>toujours un nombre</b>.</p><p>Le premier joueur annonce un nombre. Chacun son tour, tu dois annoncer <b>plus haut</b>… ou crier <b>« T\'exagères ! »</b> si tu penses que la dernière annonce <b>dépasse</b> la vraie réponse.</p><p>On vérifie : si l\'annonce était <b>trop haute</b>, celui qui l\'a faite prend un canard 🦆. Sinon, c\'est celui qui a crié qui prend le canard !</p><p>À la fin, celui qui a <b>le moins de canards</b> gagne.</p>',
    init(players, o) {
      const s = { players, ducks: players.map(() => 0), rounds: +o.rounds || 10, round: 0, lvl: o.lvl || '2', starter: 0, deck: U.shuffle(U.range(ALL.length).filter(i => o.qs === 'facile' ? i < Q.length : o.qs === 'mix' ? true : i >= Q.length)), over: false };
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
        const ans = ALL[s.q][1], tooHigh = last.n > ans;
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
      const an = ALL[s.q][3] === 'an';
      if (an) {
        // années : on raisonne en écart d'années
        if (!last) return { bid: Math.max(0, est - 20 - U.rnd(120)) };
        if (last.n > est + 3 + U.rnd(15)) return { call: 1 };
        const bid = last.n + Math.max(1, Math.round((est - last.n) * (0.3 + Math.random() * 0.4)));
        if (bid > est + 2 && Math.random() < 0.7) return { call: 1 };
        return { bid };
      }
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
      const q = ALL[s.q];
      root.append(U.h('div.ex-q', null, U.h('span.ex-qi', null, '❓'), q[0]));
      const last = lastBid(s);
      const yr = q[3] === 'an';
      const fmt = n => yr ? String(n) : n.toLocaleString('fr-FR');
      // historique des annonces
      const hist = U.h('div.ex-bids');
      s.bids.forEach((b, k) => hist.append(U.h('div.ex-bid' + (k === s.bids.length - 1 ? '.last' : ''), { style: { '--pc': s.players[b.p].color } },
        U.h('span', null, s.players[b.p].avatar + ' ' + s.players[b.p].name), U.h('b', null, '≥ ' + fmt(b.n)))));
      if (!s.bids.length) hist.append(U.h('div.ex-empty', null, 'Pas encore d\'annonce'));
      root.append(hist);
      if (s.phase === 'reveal') {
        const r = s.result, L = s.players[r.loser];
        root.append(U.h('div.ex-reveal', null,
          U.h('div.ex-call', null, '📣 ' + s.players[r.caller].name + ' : « T\'exagères ! »'),
          U.h('div.ex-ans', null, 'Réponse : ', U.h('b', null, fmt(r.ans))),
          U.h('div.ex-det', null, q[2]),
          U.h('div.ex-verdict', { style: { '--pc': L.color } }, r.tooHigh ? '😬 ' + fmt(r.bid) + ' était trop haut !' : '✅ ' + fmt(r.bid) + ' était possible !',
            U.h('br'), '🦆 pour ' + L.avatar + ' ' + L.name)));
        return;
      }
      const my = canPlay(s, v, s.turn);
      if (!my) { root.append(U.h('div.waiting', null, '🤔 ' + s.players[s.turn].name + ' réfléchit…')); return; }
      const min = last ? last.n + 1 : 0;
      if (root._min !== min || root._q !== s.q) { root._min = min; root._q = s.q; root._val = last ? last.n + 1 : null; }
      const inp = U.h('input.ex-in', { type: 'number', inputmode: 'numeric', min, placeholder: last ? 'au moins ' + min : (yr ? 'une année' : 'ton estimation'), value: root._val != null ? root._val : '' });
      inp.addEventListener('input', () => { root._val = inp.value === '' ? null : +inp.value; });
      const bump = d => { const cur = inp.value === '' ? (last ? last.n : 0) : +inp.value; root._val = Math.max(min, cur + d); inp.value = root._val; Sfx.play('tap'); };
      const send = () => { const n = Math.floor(+inp.value); if (inp.value === '' || !(n >= min)) return toast(last ? 'Annonce au moins ' + min.toLocaleString('fr-FR') : 'Écris un nombre'); v.send(s.turn, { bid: n }); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
      root.append(U.h('div.ex-pad', null,
        U.h('div.ex-steps', null, (yr ? [1, 5, 10, 50] : [1, 10, 100, 1000]).map(d => U.h('button', { onclick: () => bump(d) }, '+' + d.toLocaleString('fr-FR')))),
        inp,
        U.h('button.btn.big', { onclick: send }, '📢 J\'annonce'),
        last ? U.h('button.btn.big.ex-callbtn', { onclick: () => v.send(s.turn, { call: 1 }) }, '😤 T\'exagères !') : null));
    },
  });
  if (typeof window !== 'undefined') window.__EXAGERE_Q = ALL;
})();
