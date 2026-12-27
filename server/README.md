# Relais en ligne de La Boîte à Jeux

Petit serveur Node.js (bibliothèque `ws`) qui permet de jouer **en 4G ou de loin** :

- liste des joueurs connectés et invitations (l'appli est en ligne dès son ouverture, sauf si le joueur passe hors ligne depuis l'accueil) ;
- parties avec un **code à 4 lettres** (sans I ni O), jusqu'à **4 joueurs** (l'hôte + 3 invités) ;
- relais des messages de jeu. Le relais ne connaît pas les jeux : c'est le téléphone de l'hôte qui calcule la partie ;
- version web du jeu servie à la racine (`https://boiteajeux.duckdns.org:32443/?code=ABCD` ouvre la partie dans le navigateur, pratique pour les iPhone).

Liste d'amis : chaque téléphone a un compte (identifiant + clé secrète gardée sur le téléphone, seule son empreinte SHA-256 est stockée), un pseudo unique cherchable par son début, des demandes d'ami à accepter, le blocage et le mode invisible. L'annuaire est enregistré dans `/srv/data/comptes.json`, dans le volume Docker `relay_data` (il survit aux mises à jour). Sauvegarde : `docker compose cp relay:/srv/data/comptes.json .`.

Robustesse : une coupure n'est pas une fin (la place est gardée 90 s, l'hôte revient avec sa clé), ping toutes les 15 s, 256 Ko max par message, 240 messages/s max par joueur, 500 joueurs max, noms nettoyés. Santé : `GET /sante` → « relais OK — n joueurs, m parties ».

## Installation sur le Raspberry Pi (Docker)

Ports utilisés : **32080** (HTTP, redirige) et **32443** (HTTPS / WSS). Le certificat Let's Encrypt est obtenu par **défi DNS DuckDNS** : pas besoin des ports 80/443 (Cops peut les garder).

1. Sur [duckdns.org](https://www.duckdns.org), crée le sous-domaine **boiteajeux** et note ton jeton (token).
2. Sur la box, redirige les ports TCP **32080** et **32443** vers le Pi.
3. Sur le Pi :

   ```bash
   git clone https://github.com/woam-wooaam/Boite-de-jeux.git
   cd Boite-de-jeux/server
   cp .env.example .env
   nano .env            # colle ton jeton dans DUCKDNS_TOKEN
   docker compose --profile duckdns up -d --build
   ```

   Le profil `duckdns` met à jour l'adresse IP de `boiteajeux.duckdns.org`. Si un autre conteneur (celui de Cops par exemple) met déjà ce sous-domaine à jour, lance simplement `docker compose up -d --build`.

   La première construction de Caddy (avec le module DuckDNS) prend quelques minutes sur un Pi.

4. Vérifie : ouvre `https://boiteajeux.duckdns.org:32443/sante` dans un navigateur.

Mise à jour (nouvelle version du relais ou du jeu web) :

```bash
cd Boite-de-jeux && git pull && cd server && docker compose up -d --build
```

Journaux : `docker compose logs -f relay caddy`.

## Combien de joueurs ?

La page `/stats` montre le nombre de joueurs par jour, semaine, mois et année, et les jeux les plus lancés. Elle est protégée par une clé, créée au premier lancement. Pour avoir l'adresse complète :

```bash
docker compose logs relay | grep Statistiques
```

Garde cette adresse pour toi (favori du navigateur). Pour changer de clé : arrête le relais, vide le champ `key` de `/srv/data/stats.json`, relance.

Ce qui est compté : par jour et par téléphone, le nombre de parties, le nombre de personnes autour du téléphone et les jeux lancés. L'appli envoie un numéro tiré au hasard, dont seule l'empreinte SHA-256 est gardée. Ni prénom, ni adresse IP, ni position ne sont enregistrés. Chacun peut couper le comptage en bas de l'accueil de l'appli. Le détail est gardé pour l'année en cours et la précédente, puis il ne reste qu'un bilan par année.

## Sans Docker

```bash
cd server && npm ci --omit=dev
PORT=8080 WWW=../app/src/main/assets/www node relay.js
```

Il faut alors un reverse proxy HTTPS devant (Caddy, nginx…) : l'appli Android n'accepte que `wss://`.

## Protocole (JSON, champ `t`)

| Joueur → relais | |
|---|---|
| `hi {name, av, v}` | se présenter (v = version du protocole) |
| `invite {to}` / `answer {to, ok}` / `cancel {to}` | inviter un joueur de la liste, répondre, annuler |
| `create` | créer une partie (on devient l'hôte) |
| `join {code, cid?, ck?}` | rejoindre par le code (`cid`/`ck` : reprendre sa place après une coupure) |
| `rehost {code, key, peers?}` | l'hôte revient après une coupure |
| `msg {d, to?}` | message de jeu (`d` = JSON en texte, jamais lu par le relais) |
| `busy {on}` | je joue sur mon téléphone ou en WiFi : affiché « en partie », pas d'invitation |
| `leave` / `kick {id}` / `hb` | quitter / retirer un invité / battement de cœur |

| Relais → joueur | |
|---|---|
| `you {id}` | identifiant attribué |
| `list {players}` | joueurs connectés (`busy` = déjà en partie) |
| `invite` / `declined` / `cancelled` / `accepted` | invitations |
| `room {code, role, key?, cid?, ck?, back?, peers?}` | tu es dans une partie (hôte ou invité) |
| `peer {id, name, av, back}` | (à l'hôte) un invité est arrivé ou revenu |
| `away {id}` / `back {id}` | un joueur a perdu la connexion / est revenu (`id` 0 = l'hôte) |
| `gone {id, code}` | départ définitif (`id` 0 = la partie est fermée) |
| `msg {d, from?}` | message de jeu relayé |
| `err {msg, code}` | erreur lisible (« Code inconnu », « Partie complète »…) |
