# 🎲 La Boîte à Jeux

Application Android de mini-jeux pour petits et grands, de 1 à 4 joueurs.

**53 jeux** : Plis de pirates · Tout-terrain · Rami · Crie, poulet ! · Chasse aux couleurs · Mot sur le front · La Patate chaude · Labyrinthe · Duel au soleil · La Statue · Le Coffre-fort · Embouteillage · Petits bolides · Croa-Croa · Casse-brique · Bombes · Mot mystère · Tour infernale · Petit bac · Dessine et devine · Le Grand Quiz · Chasse aux mots · Chefs en folie · Quoridor · Gravity Run · Trios · Morpion · Puissance 4 · Othello · Pointillo · T'exagères ! · Bataille navale · Dobble · Réflexe buzzer · Tape-taupe · Tir à la corde · Duel de calcul · Bataille de peinture · Toupies sumo · Air hockey · Mini-golf · Snake · Points et carrés · Memory · Pendu · Mastermind · Yams · Colorama · Dames · Dames chinoises · Halma · Petits chevaux · Serpents & échelles

| Mode | Comment |
|---|---|
| **Sur cet appareil** | 1 à 4 joueurs sur le même téléphone. Les places libres peuvent être prises par des robots. |
| **Salon WiFi** | Un téléphone crée un salon, les autres le rejoignent. Chacun joue sur son propre téléphone. |
| **En ligne** | En 4G ou de loin : code de partie à 4 lettres ou invitation d'un joueur connecté, jusqu'à 4 joueurs. |

L'appli compte les joueurs de façon anonyme (un numéro au hasard, les parties, le nombre de joueurs et les jeux lancés ; ni prénom, ni position). Le comptage se coupe en bas de l'accueil. Détails : [server/README.md](server/README.md).

### Mises à jour

Quand seuls les jeux ont changé, l'appli les télécharge en silence et les utilise au lancement suivant : rien à installer. Elle prend l'APK de la dernière release, vérifie qu'il est signé avec la même clé, et n'en garde que le dossier `www`. Si les nouveaux jeux ne démarrent pas, elle revient toute seule à ceux d'origine.

Quand la partie Android change (code Java, manifeste, ressources, `app/build.gradle.kts`), il faut **augmenter le nombre du fichier `NATIVE`** : les applis déjà installées proposent alors une installation classique. La compilation s'arrête si on l'oublie. Essai complet sur Android émulé : pousser une branche `essai-…` ou lancer « Essai des mises à jour » dans Actions.

## 📲 Installer l'appli

Scanne ce QR code avec l'appareil photo d'un téléphone Android : il télécharge directement la **dernière version** de l'appli.

<img src="docs/qr-telechargement.png" width="260" alt="QR code de téléchargement">

Lien direct : https://github.com/woam-wooaam/Boite-de-jeux/releases/latest/download/BoiteAJeux.apk

Dans l'appli, le bouton **« Partager l'appli »** de l'accueil affiche ce même QR code.

## Jeux et nombre de joueurs

| Jeu | Joueurs | Robots | Remarques |
|---|---|---|---|
| ❌ Morpion | 2–4 | oui | 3×3 à 2 joueurs, plateau plus grand (4 alignés) à 3–4 |
| 🔴 Puissance 4 | 2–4 | oui | Grille plus grande à 3–4 joueurs |
| ⚪ Othello | 2 | oui | Robot en 3 niveaux |
| 🟥 Pointillo | 2–4 | oui | Façon Punto : cartes 1 à 9, recouvrir plus fort, aligner 4 (5 à deux) |
| 🦆 T'exagères ! | 2–4 | oui | Façon Là t'abuses : enchères sur une réponse chiffrée ; 1 000 questions (années, distances, records, départements, calcul…), faciles ou difficiles |
| 🟥 Mot mystère | 1–4 | oui | Façon Motus : 5, 6 ou 7 lettres en 6 essais (rouge = bien placée, jaune = mal placée) ; mode Course (chacun sa grille) ou En équipe (une grille commune, chacun propose à son tour, points partagés, sans limite de temps). Mots dans `js/data/motmystere-fr.js` |
| 🏗️ Tour infernale | 1–4 | oui | Façon Tricky Towers : chacun construit sa tour en même temps avec des pièces de Tetris déplacées par demi-case, en vraie physique (les pièces glissent, la tour penche et peut s'écrouler). Course jusqu'à la ligne d'arrivée ou Survie avec des cœurs |
| 📝 Petit bac | 1–4 | oui | Une lettre, 6 ou 8 catégories, bouton STOP, vérification à plusieurs (on peut refuser une réponse) ; tour par tour sur un seul téléphone. Mots connus dans `js/data/petitbac-fr.js` |
| 🎨 Dessine et devine | 2–4 | oui | L'un dessine, les autres devinent ; dès que quelqu'un trouve (10 points, 5 pour le dessinateur), on passe à la manche suivante ; lettres dévoilées au fil du temps ; les robots dessinent d'après un emoji. Mots dans `js/data/dessin-fr.js` |
| 🚢 Bataille navale | 2–4 | oui | Sur un seul téléphone, on se passe l'appareil à chaque tour. À 3 ou 4 : toutes les mers à l'écran, chacune à la couleur de son capitaine ; on en touche une pour l'ouvrir et tirer |
| 👀 Dobble | 1–4 | oui | Seul : contre la montre. À plusieurs sur un téléphone : une zone par joueur |
| ⚡ Réflexe buzzer | 1–4 | oui | Taper dès que le signal passe au vert, avec pièges. Seul : temps de réaction |
| 🐹 Tape-taupe | 1–4 | oui | Combos, frénésie finale, 9 bêtes (pièges, bonus, attaques), grille partagée ou une chacun, 30–60 s, 3×3 ou 4×4 |
| 🪢 Tir à la corde | 2–4 | oui | Taper le plus vite possible, 2 équipes, 30 s ; les personnages tirent au-dessus d'une mare de boue |
| ➗ Duel de calcul | 1–4 | oui | 3 niveaux (CP → tables et divisions) |
| 🎨 Bataille de peinture | 1–4 | oui | Joystick, tirs de peinture qui étourdissent, encre à recharger, 3 arènes avec obstacles, bonus 💣⭐⚡ |
| 🌀 Toupies sumo | 2–4 | oui | Mode **Classique** (toupies, dohyo qui rétrécit) ou **Arènes et lutteurs** : 5 lutteurs (équilibré, poids lourd, poids plume, ressort, tank), 8 arènes (ring carré à piliers, anneau à accélérateurs, huit avec glace et boue, manège qui tourne, moulin à bras tournant, îlots, patinoire à tapis roulants…), bonus. Commandes : un bouton ou joystick |
| 🏒 Air hockey | 2 | oui | Un joueur à chaque bout du téléphone |
| 🌌 Gravity Run | 1–4 | oui | Course où l'on inverse la gravité d'un tap , en esquivant les tirs laser ; vue verticale en portrait |
| 🎤 Le Grand Quiz | 1–4 | oui | QCM sur un plateau télé en 3D : la question sur un écran géant, cours sur la bonne case en 15 s ; 10 questions aux points ou mort subite avec trappes ; près de 1 200 questions enfants, tout public ou difficiles, dont du cinéma et de la musique |
| 👩‍🍳 Chefs en folie | 1–4 | oui (commis) | Façon Overcooked en 3D, en équipe ou en versus (1 contre 1, 2 contre 2) : joystick, 3 cuisines, soupes, vaisselle, feux, étoiles |
| ⛳ Mini-golf | 1–4 | oui | 3 parcours (Jardin, Plage, Château) ou 18 trous : sable, eau, glace, pentes, bumpers, obstacles mobiles ; 4 forces de robots ; mode course : tout le monde tire en même temps, la première balle dans le trou marque |
| 🐍 Snake | 1–4 | oui | Dans un jardin, au joystick ou en glissant le doigt. Sur un téléphone à plusieurs : boutons ⟲ ⟳ par joueur |
| 💣 Bombes | 2–4 | oui | Façon Bomberman, en 3D : croix directionnelle + bouton bombe, cases menacées en rouge, personnages 3D, caisses à casser, bonus (bombe, flamme, vitesse, bouclier), arène qui rétrécit. Chacun pour soi, équipes 2 contre 2, ou Patate chaude (une bombe qui passe de main en main) ; jardin ou fête foraine |
| 🎱 Labyrinthe | 1–4 | oui | On penche le téléphone pour mener la bille au trou doré ; plateau en bois 3D, niveaux sans fin en solo |
| 🤠 Duel au soleil | 1–4 | oui | Téléphone baissé, on le relève à la cloche ; temps mesuré sur chaque téléphone |
| 🗿 La Statue | 1–4 | oui | On danse téléphone en main, puis plus un geste quand la musique s'arrête |
| 🔐 Le Coffre-fort | 1–4 | oui | On tourne le téléphone comme un cadran et on sent les crans vibrer |
| 🤔 Mot sur le front | 2–4 | oui | Téléphone sur le front, les autres font deviner ; écran vers le sol = trouvé, vers le plafond = passer. Huit thèmes, plus de 350 mots |
| 🥔 La Patate chaude | 2–4 | oui | Un thème, un mot, et on passe le téléphone avant l'explosion ; la secouer raccourcit la mèche |
| 🐔 Crie, poulet ! | 1–4 | oui | Le poulet avance quand on parle et saute quand on crie (micro ; volume mesuré sur le téléphone, rien n'est enregistré) |
| 🌈 Chasse aux couleurs | 1–4 | oui | Trouver un objet de la couleur demandée et le montrer à l'appareil photo (couleur lue sur le téléphone, rien n'est enregistré ; si une télé est connectée, elle montre l'image des appareils photos en direct, chacun peut couper la sienne) |
| 🚕 Embouteillage | 1–4 | oui | Façon Car Jam, en 3D (trois décors) : sortir les voitures du parking dans le bon ordre pour faire monter les passagers de leur couleur ; niveaux sans fin toujours faisables, 3 difficultés, indices calculés par un solveur ; course ou chacun son tour |
| 🚙 Tout-terrain | 1–4 | oui | Un 4x4, un plein d'essence, le plus loin possible : vraie physique (suspension, rondins, caisses), rochers, boue, gués, ravins, jerricans de plus en plus rares, treuil ; quatre terrains en 3D, le même pour tous |
| 🏎️ Petits bolides | 1–4 | oui | Course de petites voitures en 3D : 4 circuits ou Grand Prix, dérapages et mini-turbo, dix objets (turbo, banane, huile, ballon d'eau, bulle, aimant, éclair, étoile, tarte, fantôme) ; caméra derrière la voiture et téléphone couché qu'on penche comme un volant (ou flèches), vue d'ensemble à plusieurs sur un seul et sur la télé ; record en solo |
| 🐸 Croa-Croa | 1–4 | oui | Façon Simon : des grenouilles chantent une mélodie à répéter, de plus en plus longue. Tous ensemble (chacun son écran) ou chacun ajoute une note ; 4 ou 6 grenouilles, 1 à 3 vies, record en solo |
| 🧱 Casse-brique | 1–4 | oui | Chacun son mur, tous en même temps : on glisse le doigt pour la raquette ; 10 niveaux (briques à 1, 2 ou 3 coups, briques dorées), bonus (raquette large, multi-balle, balle de feu, ralenti, vie). Course aux niveaux ou meilleur score ; seul : record |
| 🔲 Points et carrés | 2–4 | oui | |
| 🧠 Memory | 1–4 | oui | 4 thèmes, 6 à 18 paires |
| 🔠 Chasse aux mots | 1–4 | oui | Façon Boggle : relie les lettres voisines, dictionnaire français de 315 000 mots (hors ligne) |
| 🔤 Pendu | 1–4 | oui | Le personnage flotte sous 7 ballons, un ballon éclate à chaque erreur ; 150 mots en 6 catégories, ou mot secret choisi par les joueurs |
| 🔮 Mastermind | 1–4 | oui | Même code pour tous, chacun son tour : le premier qui trouve gagne |
| 🎲 Yams | 1–4 | oui | 13 tours, feuille de score sur deux colonnes, tout tient sur un écran |
| 🏴‍☠️ Plis de pirates | 2–4 | oui | Jeu de plis avec annonces, dans l'esprit du Skull King : atout noir, pirates, sirènes, capitaine Squelette, espionne, bonus ; 5, 7 ou 10 manches. Décor de bateau, cartes animées, scènes des personnages et musique originale (`pirates-fx.js`) ; réglage Animations : complètes ou rapides |
| 🃏 Rami | 2–4 | oui | Deux jeux de cartes et 4 jokers : suites et groupes, première pose libre, à 30 ou à 51 points (avec une suite sans joker), jokers à récupérer ; 7, 10 ou 13 cartes. On redistribue jusqu'à ce qu'un joueur atteigne la limite (100, 200, 300 ou 500 points) ; le plus petit total gagne. Les combinaisons de la main sont repérées en couleur ; première pose : 51 points et une suite sans joker ; joker de la table repris contre la carte qu'il remplace, à reposer dans le tour ; joueurs en 3D autour de la table |
| 🃏 Trios | 2–4 | oui | Façon Trio : demander la plus petite / plus grande carte, retrouver 3 cartes identiques, le trio de 7 gagne direct |
| 🃏 Colorama | 2–4 | oui | Jeu de cartes de couleurs façon Uno, cartes cachées |
| ⚫ Dames | 2 | oui | Règles internationales (10×10 ou 8×8) |
| ⭐ Dames chinoises | 2–4 | oui | Étoile de 121 trous, sauts en chaîne |
| 🟫 Halma | 2–4 | oui | Damier 16×16, camps de 19 (2 joueurs) ou 13 pions |
| 🧱 Quoridor | 2–4 | oui | Murs et course vers le bord opposé ; plateau tourné vers ton objectif |
| 🐴 Petits chevaux | 2–4 | oui | 1, 2 ou 4 chevaux à ramener |
| 🪜 Serpents & échelles | 2–4 | oui | |

« 1 joueur » = toi contre un ou plusieurs robots (pour les jeux qui se jouent à au moins 2).

## Capituler

Dans chaque jeu, le drapeau 🏳️ en haut à gauche permet d'abandonner la partie (avec confirmation) :

- à 2 joueurs, ou s'il ne reste plus qu'un camp (équipes du tir à la corde et de Chefs en folie en versus), l'adversaire gagne tout de suite ;
- à 3 ou 4, celui qui capitule ne peut plus gagner et un robot termine la partie à sa place ;
- en solo ou en coopération (Chefs en folie), la partie s'arrête et compte comme perdue ;
- sur un seul téléphone avec plusieurs joueurs, l'appli demande qui capitule. En salon, chacun capitule depuis son téléphone. En tournoi, la manche compte normalement.

## Menu des jeux

Les jeux sont rangés en 5 familles : 🎉 Ambiance · 🏃 Action · 🧠 Plateau et stratégie · 🔤 Mots et calcul · 🎲 Dés et cartes (liste `FAMILIES` dans `js/app.js`).

- Onglet « tous » : une étagère par famille, plus les rangées **Récents**, **Favoris** (étoile sur chaque carte) et **Nouveaux** (badge tant qu'on n'y a pas joué).
- Filtre **Joueurs** : n'affiche que les jeux jouables au nombre choisi.

## Règles avant chaque partie

Au début de chaque partie, une fenêtre « Comment jouer ? » montre les règles du jeu à tous les joueurs. Seul contre des robots : « J'ai compris ✓ ». À plusieurs : la liste « Qui est prêt ? » montre chaque joueur (✓ Prêt ou ⏳ Pas prêt) et chacun touche **Je suis prêt** sur sa ligne (sur un seul téléphone, une ligne par joueur ; on peut se remettre « pas prêt »). La partie démarre quand **tout le monde** est prêt ; si quelqu'un ne répond plus, l'hôte peut **Lancer sans attendre** au bout de 15 secondes. Le bouton **?** en haut à droite permet de relire les règles pendant la partie.

## Face à face

Chaque fois qu'au moins deux joueurs (pas des robots) finissent une partie ensemble, le résultat entre eux est noté : qui a gagné, ou égalité. Le score s'affiche à la fin de la partie (« Face à face : Lucie 4 – 2 Tom »), et l'écran **Face à face** de l'accueil montre tous les duels, joueur par joueur et jeu par jeu. Les joueurs sont reconnus par leur prénom. Les stats restent sur le téléphone et peuvent être effacées depuis cet écran.

## La Course aux étoiles (grand jeu de plateau)

De 2 à 4 joueurs, sur un téléphone, en WiFi ou en ligne, avec des robots si on veut. Quatre plateaux en 3D, chacun avec son tracé, son décor et ses événements : l'Île au trésor, le Mont Givré, le Royaume des bonbons, la Base lunaire (ou au hasard). Lancer de dé, trois croisements (montagne, sentier, pontons), cases bonus, malus et surprise, et une étoile à 20 pièces qui change de place à chaque achat. Parties de 5, 10, 15 ou 20 tours. Pas de limite de temps pour jouer son tour.

Un guide différent sur chaque plateau montre au départ les cases, les prix, la boutique, l'usage des objets et le moment des mini-jeux. On peut le passer, et le rappeler avec le bouton 💬. À la fin, il présente le classement, explique chaque étoile bonus, puis dit qui gagne et pourquoi. Les textes du guide et l'aide des mini-jeux (`JEUX`) sont dans `aventure-aide.js`.

Chaque plateau a sa musique, jouée note à note par `musique.js` (aucun fichier son). Un seul appareil la joue : la télé si elle est là, sinon le téléphone de l'hôte ; en ligne, chacun l'entend chez soi. Le bouton note de musique la coupe.

Avant de partir, chaque joueur coche les mini-jeux qui lui plaisent. Le tirage se fait parmi les jeux choisis : un jeu choisi par deux joueurs a deux fois plus de poids. S'il y en a moins que de tours, ils passent tous une fois avant d'être tirés à nouveau. Sans aucun choix, tous les jeux sont en lice ; en salon, la partie démarre au bout de 90 secondes.

À la fin de chaque tour, une roulette choisit un mini-jeu en version courte parmi 31, rangés en trois familles : Action (Buzzer, Tape-taupe, Duel de calcul, Dobble, Bataille de peinture, Toupies, Snake, Gravity Run, Bombes, Casse-brique, Petits bolides, Duel au soleil, Crie poulet, Tout-terrain, Memory, Tir à la corde, Tour infernale, Mini-golf, et Air hockey à 2), Méninges (Embouteillage, Labyrinthe, Le Coffre-fort, Le Grand Quiz, Pendu, Mot mystère, Chasse aux mots) et Plateau et cartes (Morpion jusqu'à 3, Puissance 4, Points et carrés, Trios, et Pointillo à partir de 3). Mot mystère, Chasse aux mots et Trios ont des informations cachées : ils ne sont pas proposés à plusieurs sur un seul téléphone. Pas de répétition tant que tous ne sont pas passés. Gains : 5, 3, 2 et 1 pièces selon le classement.

Deux boutiques vendent 10 objets (3 maximum par joueur, un seul utilisé par tour) : double dé, dé pipé, bouclier, longue-vue, dé escargot, piège, aimant, pickpocket, échange et sablier. Quand on se fait voler, on peut esquiver en touchant l'écran au bon moment. Trois ambiances : Gentil, Normal ou Sans pitié.

Niveaux : facile, normal ou difficile, pour toute la partie (réglage) et pour chaque joueur, robots compris (écran de choix des mini-jeux). Le niveau d'un joueur est posé dans `players[i].lv` ; les mini-jeux le lisent avec `lvRob` (force d'un robot) et `lvMix` (coup de pouce ou handicap d'un humain), voir `core.js`. Les réglages communs sont dans `NIV` et les textes dans `AID` (`aventure.js`).

Cases ❓ : quinze événements animés en 3D (vague, tornade, éruption, séisme, kraken, perroquet, tortue, singe, soucoupe, tir de canon, étoile en soldes…). Les plateaux sont décrits dans `aventure-maps.js`. Les événements sont décrits dans `EVENTS` (`aventure.js`) et dessinés par `aventure-ev.js`.

Cases duel : on choisit un adversaire et une mise, puis un mini-jeu à deux (Air hockey, Morpion, Puissance 4, Buzzer ou Calcul). Filou le raton vole des pièces, et parfois une étoile contre 30 pièces. En fin de partie, des étoiles bonus (réglage oui / non), puis le podium.

La partie est sauvegardée au début du tour de chaque joueur, sur le téléphone (celui de l'hôte en WiFi et en ligne) : on peut la reprendre un autre jour. Un joueur qui se déconnecte est remplacé par un robot et retrouve sa place en rejoignant le salon avec le même prénom.

## Écran télé

Une télé peut afficher la partie en grand pendant que chacun joue sur son téléphone, en WiFi comme en ligne. Elle ne prend pas de place de joueur et ne montre pas les secrets (cartes en main, mot à dessiner…). Avant la partie : le QR code du salon et les joueurs. Pendant : le jeu, le classement et, pour La Course aux étoiles, la carte de l'île et les derniers événements.

- **Télé avec navigateur** : ouvrir `http://<adresse de l'hôte>:47777/tv` (affichée dans le salon). En ligne : `https://boiteajeux.duckdns.org:32443/tv`, puis le code. Le relais doit être à jour.
- **Android TV / Google TV** : installer l'APK sur la télé ; l'appli trouve le salon WiFi toute seule.
- **Autre télé** : un ordinateur ou une tablette relié à la télé, avec la même adresse ou le bouton « Écran télé » de l'accueil.

## Mode tournoi

Plusieurs jeux à la suite avec un classement général : **3 points par victoire**, 1 point pour tout le monde en cas d'égalité.

- **Sur un téléphone** : *Jouer sur ce téléphone* ▸ *🏆 Organiser un tournoi* (en haut de la liste des jeux). Choisis les joueurs et les robots, le **nombre de manches** (2 à 20) et **les jeux** (touche-les dans l'ordre voulu, ou *Tout* / *5 au hasard*), puis l'ordre : dans l'ordre choisi ou au hasard. S'il y a plus de manches que de jeux, des jeux reviennent. Seuls les jeux jouables au nombre de joueurs choisi sont proposés. Entre deux manches : classement, réglages du prochain jeu, et *Changer ce jeu*. Un tournoi interrompu se reprend plus tard.
- **En salon (WiFi ou en ligne)** : l'hôte touche *Organiser un tournoi* dans le salon ; chacun voit le classement entre les manches et le podium final.

## Ajouter ou corriger des questions

Les questions du **Grand Quiz** et de **T'exagères !** sont dans deux fichiers texte du dépôt, faciles à modifier :

- `app/src/main/assets/www/questions/quiz.csv`
- `app/src/main/assets/www/questions/exagere.csv`

Une ligne = une question, colonnes séparées par des points-virgules `;`. Les lignes qui commencent par `#` sont des commentaires.

| Fichier | Colonnes |
|---|---|
| `quiz.csv` | `theme;niveau;question;bonne_reponse;mauvaise_1;mauvaise_2;mauvaise_3` — niveau `1` enfants, `2` tout public, `3` difficile ; l'ordre des réponses est mélangé par le jeu |
| `exagere.csv` | `niveau;question;reponse;explication;type` — niveau `facile` ou `difficile` ; réponse = nombre entier ; type `année` si la réponse est une année, sinon vide |

On peut éditer directement sur GitHub (icône crayon), ou dans Excel / LibreOffice (ouvrir en CSV, séparateur point-virgule, encodage UTF-8). Pas de point-virgule dans les textes.

À chaque envoi, GitHub vérifie automatiquement les fichiers (`tools/verifier-questions.js` : colonnes, niveaux, réponses en double, questions en double…) puis publie un nouvel APK. En cas d'erreur, le numéro de ligne fautive est indiqué. On peut aussi lancer la vérification soi-même : `node tools/verifier-questions.js`.

## Jouer en WiFi

1. Tous les téléphones sont sur **le même WiFi** (ou sur le partage de connexion du téléphone hôte).
2. L'hôte : **Jouer en WiFi** ▸ **Créer un salon** → donne un nom → **Ouvrir le salon**.
3. Les autres : **Jouer en WiFi** ▸ **Rejoindre un salon** → le salon apparaît tout seul dans la liste. Sinon, saisis l'adresse IP affichée chez l'hôte.
4. **Chacun vote** pour le jeu de son choix (les avatars s'affichent sur les jeux choisis).
5. L'hôte lance le **🎲 Tirage au sort** : une roulette s'affiche sur tous les téléphones et désigne le jeu (un vote = un ticket, un jeu choisi par plusieurs a plus de chances).
6. L'hôte peut ajouter des robots, régler les options puis **Lancer**. Les votes sont remis à zéro à chaque partie.

Bonus : un appareil **sans l'application** (iPhone, tablette, ordinateur) peut aussi jouer : il suffit d'ouvrir dans son navigateur l'adresse `http://IP-de-l-hôte:47777` affichée dans le salon.

Si un joueur quitte la partie, un robot le remplace.

## Jouer en ligne (4G)

1. Chacun touche **Jouer en ligne**. La liste des joueurs connectés s'affiche.
2. Soit tu touches **Inviter** à côté d'un joueur : s'il accepte, tu deviens l'hôte. Soit tu touches **Créer une partie** et tu donnes le **code à 4 lettres** (ou le QR code, ou **Envoyer le code**).
3. Les autres saisissent le code et touchent **Rejoindre**. Sans l'appli (iPhone, ordinateur), le QR code ouvre la version web du jeu, déjà sur la partie.
4. Ensuite, c'est le même salon qu'en WiFi : votes, tirage au sort, robots.

### Mes amis

Dans **Jouer en ligne ▸ 👥 Mes amis** :

- **Ton pseudo** (unique, 3 à 16 lettres ou chiffres) : c'est lui qu'on cherche. Le prénom n'est montré qu'aux amis.
- **Chercher un joueur** en tapant le début de son pseudo, puis **＋ Ajouter**. On peut aussi toucher **＋👥** à côté d'un joueur connecté.
- La demande doit être **acceptée** (badge rouge sur « Mes amis »). Sinon : Refuser ou 🚫 Bloquer.
- Liste des amis avec 🟢 en ligne, 🟡 en partie, gris hors ligne, et **Inviter**. S'il a ouvert un salon en ligne, le bouton devient **Rejoindre** : on entre sans code ni invitation (si une partie est en cours, on regarde puis on joue à la suivante). L'hôte peut le couper dans son salon (« Mes amis peuvent entrer sans invitation »). Dans un salon en ligne, la section *Inviter mes amis* montre ceux qui sont connectés.
- **Autorisations** : au premier lancement, une page explique à quoi sert chaque autorisation Android (notifications, micro, appareil photo, installation des mises à jour). Aucune n'est obligatoire. L'appli vérifie à chaque lancement et ne remontre la page que s'il y a du nouveau ; elle reste accessible en bas de l'accueil.
- **🔔 Prévenir** : un ami hors ligne qui l'a accepté reçoit une notification, même appli fermée ; en la touchant, il arrive dans ton salon. Chacun l'active ou la coupe dans *Mes amis*. Demande une petite installation sur le serveur (voir `server/README.md`).
- **⋯** : retirer de mes amis, ou bloquer. Un joueur bloqué ne te trouve plus et ne peut plus t'inviter.
- **👁️ Visible / 🙈 Invisible** : invisible, on n'apparaît plus dans la recherche ni dans la liste des joueurs connectés (sauf pour ses amis).
- **Sur l'accueil** : le bloc *👥 Amis en ligne* montre les amis connectés ; touche l'un d'eux pour l'inviter (s'il accepte, vous arrivez dans ton salon en ligne). L'appli reste connectée au serveur tant qu'on est sur l'accueil, dès qu'on a utilisé une fois le mode en ligne.
- **💬 Messagerie** : petits messages texte entre amis acceptés (300 caractères, emojis, phrases toutes prêtes). Pas d'image, et les liens ne sont pas cliquables. Un ami hors ligne qui a activé les notifications voit « Lucie t'a écrit », sans le texte. **⋯** permet d'effacer la conversation, de retirer ou de bloquer l'ami. Chacun peut couper la messagerie dans *Mes amis* (réglage sans code parental : un enfant peut le changer).
- Les messages sont gardés 30 jours sur le serveur (100 par conversation), dans un fichier **non chiffré** : celui qui gère le Raspberry Pi peut techniquement les lire. Dis-le aux joueurs.

Pas de compte à créer : l'appli garde un identifiant et une clé secrète sur le téléphone. Si on efface les données de l'appli, on repart avec un nouveau pseudo et une liste d'amis vide.

En cas de coupure (tunnel, changement de réseau), la place est gardée **90 s** et la partie reprend toute seule. Au bout de 15 s, un robot joue à la place de l'absent en attendant son retour.

Le relais tourne sur un petit serveur (Raspberry Pi) : voir [`server/README.md`](server/README.md). L'adresse du relais est intégrée à l'appli et n'est ni affichée ni modifiable.

## Construire l'APK

### Option 1 — Android Studio (le plus simple)
1. Installe [Android Studio](https://developer.android.com/studio).
2. **File ▸ Open** → choisis le dossier `BoiteAJeux`.
3. Attends la synchronisation Gradle, branche ton téléphone (débogage USB activé) et clique sur ▶ **Run**.
4. Pour obtenir un fichier APK : **Build ▸ Build App Bundle(s) / APK(s) ▸ Build APK(s)** → `app/build/outputs/apk/debug/app-debug.apk`.

### Option 2 — GitHub, sans rien installer
À chaque envoi sur `main`, l'action **Construire l'APK** compile l'application. Si le numéro du fichier `VERSION` a augmenté,
elle publie aussi une release (voir [Numéros de version](#numéros-de-version)). Lien permanent vers la dernière version :
https://github.com/woam-wooaam/Boite-de-jeux/releases/latest/download/BoiteAJeux.apk

### Option 3 — ligne de commande
```bash
./gradlew assembleDebug        # nécessite le SDK Android (ANDROID_HOME)
```

Installation sur le téléphone : copie l'APK et ouvre-le (autorise « installer des applis inconnues »).

## Numéros de version

Le projet suit [SemVer](https://semver.org/lang/fr/) : `MAJEURE.MINEURE.CORRECTIF`, écrit dans le fichier `VERSION`.

| On augmente | Quand | Exemple |
|---|---|---|
| **MAJEURE** | l'ancienne et la nouvelle version ne vont plus ensemble : téléphones qui ne peuvent plus jouer ensemble, données perdues | 1.4.2 → 2.0.0 |
| **MINEURE** | un nouveau jeu, un nouveau mode, une nouvelle option | 1.4.2 → 1.5.0 |
| **CORRECTIF** | une correction ou une retouche, sans nouveauté | 1.4.2 → 1.4.3 |

- Une version publiée n'est jamais modifiée. Sans changement de `VERSION`, le projet est compilé mais rien n'est publié ; une version plus petite ou mal écrite est refusée.
- La release s'appelle `vX.Y.Z+N`, où N est le numéro de build. **Ce `+N` est indispensable** : les applis déjà installées comparent ce nombre pour savoir s'il y a une mise à jour.
- Les versions 1.0.1 à 1.0.96 datent d'avant cette règle : leur dernier chiffre était un simple numéro de build.

## Mises à jour automatiques

L'application vérifie au démarrage la dernière release du dépôt GitHub (API publique, **le dépôt doit être public**).
Si une version plus récente existe : bandeau « 🎁 Nouvelle version disponible » → téléchargement → Android demande
de confirmer l'installation. Bouton « Vérifier les mises à jour » en bas de l'accueil.

Pour publier une mise à jour : modifie le code, envoie-le sur `main`. C'est tout.

### Clé de signature (à faire une seule fois)
Android n'installe une mise à jour que si elle est signée avec **la même clé**. La clé est stockée dans deux secrets du dépôt
(*Settings ▸ Secrets and variables ▸ Actions*) :

| Secret | Contenu |
|---|---|
| `KEYSTORE_B64` | le fichier `.jks` encodé en base64 (`base64 -w0 boiteajeux-release.jks`) |
| `KEYSTORE_PASSWORD` | le mot de passe de la clé (alias : `boiteajeux`) |

Sans ces secrets, le build fonctionne mais **aucune release n'est publiée**. Garde une copie de la clé : si elle est perdue,
il faudra désinstaller l'app pour installer les versions suivantes.

## Compatibilité

Android **7.0 et plus récent**. Les jeux s'affichent dans le WebView du système : sur un vieux téléphone,
mets à jour « Android System WebView » (ou Chrome) depuis le Play Store. L'app affiche un avertissement si c'est nécessaire.

## Architecture

```
app/src/main/
├── java/fr/boiteajeux/app/
│   ├── MainActivity.java   WebView plein écran + pont JavaScript (AndroidBridge)
│   ├── GameServer.java     mini serveur HTTP + WebSocket (aucune dépendance)
│   └── NsdHelper.java      annonce / découverte des salons (mDNS)
└── assets/www/             les jeux (HTML / CSS / JavaScript, 100 % hors ligne)
    ├── js/core.js          moteur de partie, sons, vue de jeu
    ├── js/net.js           réseau (hôte / invité)
    ├── js/app.js           écrans : accueil, réglages, salon
    └── js/games/*.js       un fichier par jeu
server/                     relais en ligne (Node.js + ws, Docker, Caddy + DuckDNS)
```

- Le téléphone hôte fait tourner la partie (règles + robots) et envoie l'état du jeu aux invités ; les invités n'envoient que leurs actions.
- En ligne, le relais ne connaît pas les jeux : il relaie les mêmes messages entre l'hôte et ses invités (`OnlineHostNet` / `OnlineClientNet` ont la même interface que le transport WiFi).
- Port réseau : **47777** (TCP). Service mDNS : `_boiteajeux._tcp`.
- Ajouter un jeu : créer `js/games/monjeu.js` avec `registerGame({ id, name, init, act, render, ... })` et l'ajouter dans `index.html`.

minSdk 24 (Android 7.0) · targetSdk 35 · Java 17 · AGP 8.7.3 · Gradle 8.14.3


### Crédits
- Dictionnaire de « Chasse aux mots » : [an-array-of-french-words](https://github.com/words/an-array-of-french-words) (licence MIT, © Zeke Sikelianos)
- Moteur 3D de « Bombes » : [three.js](https://threejs.org) r159 (licence MIT, © three.js authors ; licence dans `www/js/lib/three-LICENSE.txt`), chargé seulement quand on lance ce jeu
- Moteur physique de « Tour infernale » : [planck.js](https://github.com/piqnt/planck.js) v1.4.2, portage JavaScript de Box2D (licence MIT, © Erin Catto, Ali Shakiba ; licence dans `www/js/lib/planck-LICENSE.txt`)
- Polices des menus : Caveat et Patrick Hand (SIL Open Font License, fichiers de licence dans `www/fonts/`)
