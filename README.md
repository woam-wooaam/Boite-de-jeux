# 🎲 La Boîte à Jeux

Application Android de mini-jeux pour petits et grands, de 1 à 4 joueurs.

**8 jeux** : Morpion · Bataille navale · Dobble · Snake · Points et carrés · Memory · Dames · Serpents & échelles

| Mode | Comment |
|---|---|
| **Sur cet appareil** | 1 à 4 joueurs sur le même téléphone. Les places libres peuvent être prises par des robots. |
| **Salon WiFi** | Un téléphone crée un salon, les autres le rejoignent. Chacun joue sur son propre téléphone. |

## Jeux et nombre de joueurs

| Jeu | Joueurs | Robots | Remarques |
|---|---|---|---|
| ❌ Morpion | 2–4 | oui | 3×3 à 2 joueurs, plateau plus grand (4 alignés) à 3–4 |
| 🚢 Bataille navale | 2–4 | oui | Sur un seul téléphone, on se passe l'appareil à chaque tour |
| 👀 Dobble | 1–4 | oui | Seul : contre la montre. À plusieurs sur un téléphone : une zone par joueur |
| 🐍 Snake | 1–4 | oui | Sur un téléphone à plusieurs : boutons ⟲ ⟳ par joueur |
| 🔲 Points et carrés | 2–4 | oui | |
| 🧠 Memory | 1–4 | oui | 4 thèmes, 6 à 18 paires |
| ⚫ Dames | 2 | oui | Règles internationales (10×10 ou 8×8) |
| 🪜 Serpents & échelles | 2–4 | oui | |

« 1 joueur » = toi contre un ou plusieurs robots (pour les jeux qui se jouent à au moins 2).

## Jouer en WiFi

1. Tous les téléphones sont sur **le même WiFi** (ou sur le partage de connexion du téléphone hôte).
2. L'hôte : **Créer un salon WiFi** → donne un nom → **Ouvrir le salon**.
3. Les autres : **Rejoindre un salon** → le salon apparaît tout seul dans la liste. Sinon, saisis l'adresse IP affichée chez l'hôte.
4. L'hôte choisit le jeu, peut ajouter des robots, puis **Lancer**.

Bonus : un appareil **sans l'application** (iPhone, tablette, ordinateur) peut aussi jouer : il suffit d'ouvrir dans son navigateur l'adresse `http://IP-de-l-hôte:47777` affichée dans le salon.

Si un joueur quitte la partie, un robot le remplace.

## Construire l'APK

### Option 1 — Android Studio (le plus simple)
1. Installe [Android Studio](https://developer.android.com/studio).
2. **File ▸ Open** → choisis le dossier `BoiteAJeux`.
3. Attends la synchronisation Gradle, branche ton téléphone (débogage USB activé) et clique sur ▶ **Run**.
4. Pour obtenir un fichier APK : **Build ▸ Build App Bundle(s) / APK(s) ▸ Build APK(s)** → `app/build/outputs/apk/debug/app-debug.apk`.

### Option 2 — GitHub, sans rien installer
1. Crée un dépôt GitHub et envoie-y ce dossier.
2. L'action **Construire l'APK** (`.github/workflows/build-apk.yml`) se lance toute seule.
3. Dans l'onglet **Actions** → dernière exécution → télécharge l'artefact **BoiteAJeux-apk**.

### Option 3 — ligne de commande
```bash
./gradlew assembleDebug        # nécessite le SDK Android (ANDROID_HOME)
```

Installation sur le téléphone : copie l'APK et ouvre-le (autorise « installer des applis inconnues »).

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
```

- Le téléphone hôte fait tourner la partie (règles + robots) et envoie l'état du jeu aux invités ; les invités n'envoient que leurs actions.
- Port réseau : **47777** (TCP). Service mDNS : `_boiteajeux._tcp`.
- Ajouter un jeu : créer `js/games/monjeu.js` avec `registerGame({ id, name, init, act, render, ... })` et l'ajouter dans `index.html`.

minSdk 26 (Android 8.0) · targetSdk 35 · Java 17 · AGP 8.7.3 · Gradle 8.14.3
