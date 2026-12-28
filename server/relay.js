/* La Boîte à Jeux — relais en ligne (4G / internet).
   Le relais ne connaît pas les jeux : il met les joueurs en relation (présence, invitations,
   codes de partie) et relaie des messages opaques entre l'hôte et ses invités (3 max).
   L'hôte fait autorité : c'est son téléphone qui calcule la partie.

   Lancer :  node relay.js            (PORT=8080 par défaut, WWW=dossier du jeu web, optionnel)
   Santé  :  GET /sante  → « relais OK — n joueurs, m parties »                                   */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT ? +process.env.PORT : 8080;   // 0 = port libre au hasard (tests)
const WWW = process.env.WWW ? path.resolve(process.env.WWW) : null;   // sert aussi le jeu web (iPhone, PC)
const MAX_PLAYERS = +process.env.MAX_PLAYERS || 500;
const MAX_CLIENTS = 5;            // 3 invités + 2 écrans télé (l'hôte refuse lui-même un 5e joueur)
const MAX_BYTES = 256 * 1024;     // un état de jeu complet tient largement dedans
const RATE = 240;                 // messages par seconde et par joueur
const GRACE = +process.env.GRACE_MS || 90000;   // une coupure n'est pas une fin : la place reste 90 s
const PING_MS = 15000;
const DOMAIN = /^[a-z0-9.-]+$/i.test(process.env.DOMAIN || '') ? process.env.DOMAIN : null;   // sert seulement à afficher l'adresse des statistiques
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // pas de I ni de O

const DATA = process.env.DATA ? path.resolve(process.env.DATA) : null;   // dossier de l'annuaire des comptes (amis)
const MAX_ACCOUNTS = +process.env.MAX_ACCOUNTS || 20000;

const stats = require('./stats')(DATA, WWW);   // comptage anonyme des joueurs (page /stats)
const push = require('./push')(process.env.FIREBASE || path.join(__dirname, 'firebase'));   // invitations reçues appli fermée
const chat = require('./messages')(DATA);   // messagerie entre amis
const players = new Map();   // id -> joueur
const rooms = new Map();     // code -> partie
let nextId = 1;

const rnd = (n) => crypto.randomBytes(n).toString('hex');
const clean = (s, n) => String(s == null ? '' : s).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, n);
function send(p, o) { if (p && p.ws && p.ws.readyState === 1) p.ws.send(JSON.stringify(o)); }
function newCode() {
  for (let k = 0; k < 1000; k++) {
    let c = ''; for (let i = 0; i < 4; i++) c += LETTERS[crypto.randomInt(LETTERS.length)];
    if (!rooms.has(c)) return c;
  }
  return null;
}
const busyOf = (p) => !!(p.room || p.playing);   // dans une partie en ligne, ou en train de jouer sur son téléphone / en WiFi
const pub = (p) => {
  const a = p.uid && accounts.get(p.uid);
  return { id: p.id, name: p.name, av: p.av, v: p.v, busy: busyOf(p), uid: a && !a.hidden ? a.uid : undefined, pseudo: a && !a.hidden ? a.pseudo : undefined };
};

/* ---------- comptes et amis ----------
   Un compte = un téléphone : identifiant + clé secrète gardée sur le téléphone (pas d'e-mail, pas de mot de passe).
   Pseudo unique, cherchable par son début (sauf si le joueur se rend invisible). Une demande d'ami doit être acceptée.
   On peut bloquer quelqu'un : il ne nous trouve plus et ne peut plus nous inviter ni nous écrire.
   Les messages ne passent qu'entre amis acceptés (messages.js), et chacun peut couper la messagerie. */
const accounts = new Map();   // uid -> compte
const byPseudo = new Map();   // pseudo -> uid
const online = new Map();     // uid -> joueur connecté
const PSEUDO_RE = /^[a-z0-9][a-z0-9._-]{2,15}$/;
const sha = (x) => crypto.createHash('sha256').update(String(x)).digest('hex');
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, '');
const FILE = DATA && path.join(DATA, 'comptes.json');
function loadAccounts() {
  if (!FILE) return;
  try {
    const j = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    (j.accounts || []).forEach(a => {
      ['friends', 'inReq', 'outReq', 'blocked'].forEach(k => { a[k] = new Set(a[k] || []); });
      accounts.set(a.uid, a); byPseudo.set(a.pseudo, a.uid);
    });
    console.log(accounts.size + ' comptes chargés');
  } catch (e) { if (e.code !== 'ENOENT') console.error('Annuaire illisible :', e.message); }
}
let saveTimer = null;
function saveSoon() {
  if (!FILE || saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    const out = [...accounts.values()].map(a => Object.assign({}, a, { friends: [...a.friends], inReq: [...a.inReq], outReq: [...a.outReq], blocked: [...a.blocked] }));
    const tmp = FILE + '.tmp';
    try { fs.mkdirSync(DATA, { recursive: true }); fs.writeFileSync(tmp, JSON.stringify({ v: 1, accounts: out })); fs.renameSync(tmp, FILE); }
    catch (e) { console.error('Annuaire non enregistré :', e.message); }
  }, 1500);
}
function freePseudo(base) {
  base = norm(base).replace(/^[._-]+/, '').slice(0, 12);
  if (base.length < 3) base = (base + 'joueur').slice(0, 6);
  if (!byPseudo.has(base)) return base;
  for (let k = 0; k < 500; k++) { const c = base + (10 + crypto.randomInt(990)); if (!byPseudo.has(c)) return c; }
  return base + rnd(3);
}
function newAccount(p) {
  if (accounts.size >= MAX_ACCOUNTS) return null;
  const secret = rnd(16);
  const a = { uid: rnd(6), sh: sha(secret), pseudo: freePseudo(p.name), name: p.name, av: p.av, hidden: false, friends: new Set(), inReq: new Set(), outReq: new Set(), blocked: new Set(), seen: Date.now(), reqT: 0, reqN: 0 };
  accounts.set(a.uid, a); byPseudo.set(a.pseudo, a.uid); saveSoon();
  return { a, secret };
}
// salon d'un ami qu'on peut rejoindre sans code : il en est l'hôte, il l'a laissé ouvert à ses amis et il reste une place
function openRoom(q) {
  const r = q && q.ws && q.role === 'host' && q.room && rooms.get(q.room);
  return r && r.host === q.id && r.open && r.open.n < 4 && r.clients.size < MAX_CLIENTS ? r : null;
}
const blockedEither = (a, b) => a.blocked.has(b.uid) || b.blocked.has(a.uid);
function card(a, viewer) {
  const q = online.get(a.uid), friend = viewer && viewer.friends.has(a.uid), sal = friend && openRoom(q);
  return {
    uid: a.uid, pseudo: a.pseudo, av: a.av,
    name: friend ? a.name : undefined,                                   // le prénom : seulement pour les amis
    on: !!(q && q.ws && q.ready && (friend || !a.hidden)), busy: !!(q && busyOf(q)), pid: friend && q ? q.id : undefined, v: q ? q.v : undefined,
    salon: sal ? { n: sal.open.n, g: sal.open.g } : undefined,           // seulement pour les amis
    bell: friend && !(q && q.ws) && a.push && push.ready ? true : undefined,   // hors ligne, mais accepte les notifications d'invitation
    un: friend && !viewer.nomsg && chat.unread(viewer.uid, a.uid) || undefined,   // messages non lus
    nm: friend && a.nomsg ? true : undefined,                              // n'utilise pas la messagerie
    rel: !viewer ? null : friend ? 'friend' : viewer.outReq.has(a.uid) ? 'out' : viewer.inReq.has(a.uid) ? 'in' : viewer.blocked.has(a.uid) ? 'blocked' : null,
  };
}
function sendFriends(a) {
  const p = a && online.get(a.uid); if (!p) return;
  const L = (set) => [...set].map(u => accounts.get(u)).filter(Boolean).map(x => card(x, a));
  send(p, { t: 'friends', me: { uid: a.uid, pseudo: a.pseudo, hidden: a.hidden, msg: !a.nomsg }, friends: L(a.friends), inReq: L(a.inReq), outReq: L(a.outReq), blocked: L(a.blocked) });
}
// le statut (en ligne, en partie) d'un joueur a changé : ses amis mettent à jour leur liste
const statusTimers = new Map();
function friendsSoon(a) {
  if (!a || statusTimers.has(a.uid)) return;
  statusTimers.set(a.uid, setTimeout(() => {
    statusTimers.delete(a.uid);
    [...a.friends, ...a.inReq, ...a.outReq].forEach(u => sendFriends(accounts.get(u)));
  }, 300));
}
function befriend(a, b) {
  a.inReq.delete(b.uid); a.outReq.delete(b.uid); b.inReq.delete(a.uid); b.outReq.delete(a.uid);
  a.friends.add(b.uid); b.friends.add(a.uid);
}
function unlink(a, b) {
  chat.drop(a.uid, b.uid);   // plus amis : la conversation disparaît des deux côtés
  a.friends.delete(b.uid); b.friends.delete(a.uid);
  a.inReq.delete(b.uid); a.outReq.delete(b.uid); b.inReq.delete(a.uid); b.outReq.delete(a.uid);
}
function onFriendMsg(p, m) {
  const a = p.uid && accounts.get(p.uid); if (!a) return;
  const other = () => { const b = accounts.get(String(m.uid || '')); return b && b !== a ? b : null; };
  switch (m.t) {
    case 'friends': return sendFriends(a);
    case 'pseudo': {
      const ps = norm(m.pseudo);
      if (!PSEUDO_RE.test(ps)) return send(p, { t: 'err', msg: 'Pseudo : 3 à 16 lettres ou chiffres (sans accents ni espaces).', code: 'pseudo' });
      if (ps !== a.pseudo && byPseudo.has(ps)) return send(p, { t: 'err', msg: 'Ce pseudo est déjà pris, essaie un autre.', code: 'pseudo' });
      byPseudo.delete(a.pseudo); a.pseudo = ps; byPseudo.set(ps, a.uid); saveSoon();
      sendFriends(a); return friendsSoon(a);
    }
    case 'nomsg': a.nomsg = !!m.on; saveSoon(); sendFriends(a); return friendsSoon(a);
    case 'msgs': case 'seen': case 'wipe': {   // ouvrir une conversation, la marquer lue, l'effacer de mon côté
      const b = other(); if (!b || !a.friends.has(b.uid)) return;
      if (m.t === 'wipe') chat.clear(a.uid, b.uid); else if (!a.nomsg) chat.seen(a.uid, b.uid);
      if (m.t !== 'seen') send(p, { t: 'msgs', uid: b.uid, list: a.nomsg ? [] : chat.list(a.uid, b.uid) });
      return;
    }
    case 'say': return say(p, a, other(), m);
    case 'hidden': a.hidden = !!m.on; saveSoon(); return sendFriends(a);
    case 'search': {
      const q = norm(m.q).slice(0, 16);
      if (q.length < 2) return send(p, { t: 'found', q: m.q, list: [] });
      const now = Date.now();
      if (now - (p.searchT || 0) < 250) return;   // pas plus de 4 recherches par seconde
      p.searchT = now;
      const list = [];
      for (const [ps, uid] of byPseudo) {
        if (!ps.startsWith(q) || uid === a.uid) continue;
        const b = accounts.get(uid);
        if (!b || blockedEither(a, b) || (b.hidden && !a.friends.has(b.uid))) continue;
        list.push(card(b, a));
        if (list.length >= 30) break;
      }
      list.sort((x, y) => (y.on - x.on) || x.pseudo.localeCompare(y.pseudo));
      return send(p, { t: 'found', q: m.q, list: list.slice(0, 20) });
    }
    case 'freq': {   // demande d'ami
      const b = other(); if (!b) return;
      if (a.friends.has(b.uid)) return sendFriends(a);
      if (a.blocked.has(b.uid)) return send(p, { t: 'err', msg: 'Tu as bloqué ce joueur.', code: 'blocked' });
      const now = Date.now();
      if (now - a.reqT > 3600000) { a.reqT = now; a.reqN = 0; }
      if (++a.reqN > 30) return send(p, { t: 'err', msg: 'Trop de demandes d\'amis d\'un coup : réessaie plus tard.', code: 'rate' });
      if (a.outReq.size >= 100) return send(p, { t: 'err', msg: 'Trop de demandes en attente.', code: 'rate' });
      if (a.inReq.has(b.uid)) befriend(a, b);              // il m'avait déjà demandé : on devient amis
      else if (b.blocked.has(a.uid) || b.inReq.size >= 200) a.outReq.add(b.uid);   // bloqué : la demande ne lui arrive jamais
      else {
        a.outReq.add(b.uid); b.inReq.add(a.uid);
        const bp = online.get(b.uid); if (bp) send(bp, { t: 'freqIn', from: card(a, b) });
      }
      saveSoon(); sendFriends(a); return sendFriends(b);
    }
    case 'fans': {   // réponse à une demande
      const b = other(); if (!b || !a.inReq.has(b.uid)) return sendFriends(a);
      if (m.ok) befriend(a, b); else { a.inReq.delete(b.uid); b.outReq.delete(a.uid); }
      saveSoon(); sendFriends(a); sendFriends(b);
      if (m.ok) { const bp = online.get(b.uid); if (bp) send(bp, { t: 'freqOk', from: card(a, b) }); }
      return;
    }
    case 'unfriend': { const b = other(); if (!b) return; unlink(a, b); saveSoon(); sendFriends(a); return sendFriends(b); }
    case 'block': {
      const b = other(); if (!b) return;
      unlink(a, b); a.blocked.add(b.uid); saveSoon(); sendFriends(a); sendFriends(b);
      for (const id of [...p.invitedBy]) { const q = players.get(id); if (q && q.uid === b.uid) { p.invitedBy.delete(id); q.inviting.delete(p.id); send(q, { t: 'declined', from: p.id, name: p.name }); } }
      return;
    }
    case 'unblock': { const b = other(); if (!b) return; a.blocked.delete(b.uid); saveSoon(); return sendFriends(a); }
  }
}

/* ---------- prévenir un ami hors ligne ----------
   Seulement entre amis, et seulement s'il l'a activé. Limites : un même ami toutes les 2 minutes,
   20 envois par heure et par joueur, 30 réceptions par heure. L'adresse du téléphone n'est jamais montrée aux autres. */
const bellPair = new Map(), bellOut = new Map(), bellIn = new Map();
const HOUR = 3600000, recent = (m, k) => { const l = (m.get(k) || []).filter(t => Date.now() - t < HOUR); m.set(k, l); return l; };
setInterval(() => { for (const [k, t] of bellPair) if (Date.now() - t > HOUR) bellPair.delete(k); for (const m of [bellOut, bellIn]) for (const k of m.keys()) if (!recent(m, k).length) m.delete(k); }, HOUR).unref();
function setPush(a, tok) {
  tok = typeof tok === 'string' && /^[\w:%.-]{20,500}$/.test(tok) ? tok : null;
  if ((a.push || null) === tok) return;
  if (tok) for (const b of accounts.values()) if (b.push === tok) delete b.push;   // un téléphone = un seul compte
  if (tok) a.push = tok; else delete a.push;
  saveSoon();
}
// écrire à un ami ; s'il est hors ligne, une seule notification tant qu'il n'a pas lu (puis toutes les 10 minutes au plus)
const saidPush = new Map();
setInterval(() => { for (const [k, t] of saidPush) if (Date.now() - t > HOUR) saidPush.delete(k); }, HOUR).unref();
function say(p, a, b, m) {
  const no = (msg) => send(p, { t: 'err', msg, code: 'msg' });
  if (!b || !a.friends.has(b.uid)) return no('Tu ne peux écrire qu\'à tes amis.');
  if (a.nomsg) return no('La messagerie est coupée sur ton téléphone.');
  if (b.nomsg) return no(b.name + ' n\'utilise pas la messagerie.');
  const x = chat.clean(m.x); if (!x) return;
  const now = Date.now(); p.said = (p.said || []).filter(t => now - t < 60000);
  if (p.said.length >= 20) return no('Doucement ! Attends un peu avant d\'écrire encore.');
  p.said.push(now);
  const first = !chat.unread(b.uid, a.uid), msg = chat.add(a.uid, b.uid, x), q = online.get(b.uid);
  send(p, { t: 'said', uid: b.uid, m: msg });
  if (q && q.ws) return send(q, { t: 'said', uid: a.uid, m: msg });
  const k = a.uid + '>' + b.uid, tok = b.push;
  if (!tok || !push.ready || (!first && now - (saidPush.get(k) || 0) < 600000) || now - (saidPush.get(k) || 0) < 60000) return;
  saidPush.set(k, now);
  // le texte du message ne passe pas par Google : seulement « Lucie t'a écrit »
  push.send(tok, { t: 'note', go: 'msg', uid: a.uid, title: '💬 ' + a.name + ' t\'a écrit', text: 'Touche pour lire.' }, 86400).then(r => { if (r === 'parti' && b.push === tok) { delete b.push; saveSoon(); } }).catch(() => { });
}
async function ring(p, uid) {
  const no = (msg, code) => send(p, { t: 'err', msg, code: code || 'bell' });
  const a = p.uid && accounts.get(p.uid), b = accounts.get(uid);
  if (!a || !b || !a.friends.has(uid)) return no('Ce joueur n\'est pas dans tes amis.', 'friend');
  const q = online.get(uid);
  if (q && q.ws) { sendFriends(a); return no(b.name + ' vient de se connecter : invite-le normalement.'); }
  if (!b.push || !push.ready) { sendFriends(a); return no(b.name + ' ne reçoit pas les notifications.'); }
  if (p.role === 'client') return no('Seul l\'hôte du salon peut prévenir un ami.');
  const pair = a.uid + '>' + uid, left = 120000 - (Date.now() - (bellPair.get(pair) || 0));
  if (left > 0) return no(b.name + ' est déjà prévenu : attends un peu avant de recommencer.');
  if (recent(bellOut, a.uid).length >= 20 || recent(bellIn, uid).length >= 30) return no('Trop de notifications : réessaie plus tard.');
  let r = p.room && rooms.get(p.room);
  if (!r) {
    r = makeRoom(p); if (!r) return no('Serveur plein, réessaie.', 'busy');
    send(p, { t: 'room', code: r.code, role: 'host', key: r.key, peers: [] }); listSoon();
  } else if (r.clients.size >= MAX_CLIENTS) return no('Partie complète (4 joueurs max).', 'full');
  (r.guests = r.guests || new Set()).add(uid);   // invité : il peut entrer même si le salon n'est pas ouvert aux amis
  bellPair.set(pair, Date.now()); recent(bellOut, a.uid).push(Date.now()); recent(bellIn, uid).push(Date.now());
  const tok = b.push, res = await push.send(tok, { t: 'invite', uid: a.uid, name: a.name, av: a.av });
  if (res === 'ok') return send(p, { t: 'rung', uid, name: b.name });
  if (res === 'parti' && b.push === tok) { delete b.push; saveSoon(); sendFriends(a); }
  else bellPair.delete(pair);
  no(res === 'parti' ? b.name + ' ne reçoit plus les notifications.' : 'La notification n\'est pas partie : réessaie.');
}

/* ---------- présence : liste regroupée (au plus toutes les 150 ms) ---------- */
let listTimer = null;
function listSoon() {
  for (const p of players.values()) {   // en partie / libre : les amis le voient
    const busy = busyOf(p);
    if (p.uid && p.lastBusy !== busy) { p.lastBusy = busy; friendsSoon(accounts.get(p.uid)); }
  }
  if (listTimer) return;
  listTimer = setTimeout(() => {
    listTimer = null;
    const ready = [...players.values()].filter(p => p.ready && p.ws), all = ready.map(pub);
    for (const p of players.values()) {
      if (!p.ready || !p.ws || p.role === 'client') continue;
      const a = p.uid && accounts.get(p.uid);
      const mine = all.filter((x, k) => {
        const q = ready[k], b = q.uid && accounts.get(q.uid);
        if (b && b.hidden && !(a && a.friends.has(b.uid))) return false;   // invisible, sauf pour ses amis
        return !(a && b && blockedEither(a, b));
      });
      send(p, { t: 'list', players: mine });
    }
  }, 150);
}

/* ---------- parties ---------- */
function roomInfo(r) {
  return [...r.clients.entries()].map(([cid, c]) => ({ id: cid, name: c.name, av: c.av, away: !c.pid }));
}
function hostOf(r) { return r.host ? players.get(r.host) : null; }
function makeRoom(p, code, key) {
  leaveRoom(p, true);
  code = code || newCode();
  if (!code) return null;
  const r = { code, key: key || rnd(12), v: p.v, host: p.id, hostTimer: null, clients: new Map(), nextCid: 1 };
  rooms.set(code, r);
  p.room = code; p.role = 'host'; p.cid = 0;
  return r;
}
function closeRoom(r) {
  if (!rooms.has(r.code)) return;
  rooms.delete(r.code);
  clearTimeout(r.hostTimer);
  for (const [, c] of r.clients) {
    clearTimeout(c.timer);
    const cp = c.pid && players.get(c.pid);
    if (cp) { cp.room = null; cp.role = null; send(cp, { t: 'gone', id: 0, code: r.code }); }
  }
  const h = hostOf(r);
  if (h && h.room === r.code) { h.room = null; h.role = null; if (r.open && h.uid) friendsSoon(accounts.get(h.uid)); }
  listSoon();
}
function dropClient(r, cid) {
  const c = r.clients.get(cid); if (!c) return;
  clearTimeout(c.timer);
  r.clients.delete(cid);
  send(hostOf(r), { t: 'gone', id: cid, code: r.code });
}
// explicit = le joueur part vraiment (bouton Quitter) ; sinon c'est une coupure : on garde sa place
function leaveRoom(p, explicit) {
  const r = p.room && rooms.get(p.room);
  if (!r) { p.room = null; p.role = null; return; }
  if (p.role === 'host') {
    if (explicit) closeRoom(r);
    else {
      r.host = null;
      for (const [, c] of r.clients) send(c.pid && players.get(c.pid), { t: 'away', id: 0, code: r.code });
      clearTimeout(r.hostTimer);
      r.hostTimer = setTimeout(() => closeRoom(r), GRACE);
    }
  } else if (p.role === 'client') {
    const c = r.clients.get(p.cid);
    if (c && c.pid === p.id) {
      if (explicit) dropClient(r, p.cid);
      else {
        c.pid = null;
        send(hostOf(r), { t: 'away', id: p.cid, code: r.code });
        c.timer = setTimeout(() => dropClient(r, p.cid), GRACE);
      }
    }
  }
  p.room = null; p.role = null;
  listSoon();
}
function joinRoom(p, r, want) {
  if (r.v !== p.v) return send(p, { t: 'err', msg: 'Version différente : mettez tous l\'appli à jour.', code: 'version' });
  let cid = null, c = null;
  // retour après une coupure : on reprend sa place (même numéro de joueur)
  if (want && want.cid && r.clients.has(+want.cid)) {
    const old = r.clients.get(+want.cid);
    if (!old.pid && (!old.ck || old.ck === want.ck)) { cid = +want.cid; c = old; clearTimeout(c.timer); }
  }
  if (!c) {
    if (r.clients.size >= MAX_CLIENTS) return send(p, { t: 'err', msg: 'Partie complète (4 joueurs max).', code: 'full' });
    cid = r.nextCid++;
    c = { ck: rnd(8) };
    r.clients.set(cid, c);
  }
  const back = !!c.pid || !!c.name;
  leaveRoom(p, true);
  Object.assign(c, { pid: p.id, name: p.name, av: p.av, timer: null });
  c.ck = c.ck || rnd(8);
  p.room = r.code; p.role = 'client'; p.cid = cid;
  const h = hostOf(r);
  send(p, { t: 'room', code: r.code, role: 'client', cid, ck: c.ck, back, host: h ? pub(h) : null, hostAway: !h });
  send(h, { t: 'peer', id: cid, name: p.name, av: p.av, back, code: r.code });
  listSoon();
}

/* ---------- invitations : celui qui invite devient (ou reste) l'hôte ---------- */
function answerInvite(p, from, ok) {
  const q = players.get(from);
  p.invitedBy.delete(from);
  if (q) q.inviting.delete(p.id);
  if (!q || !q.ws) return send(p, { t: 'err', msg: 'Ce joueur n\'est plus là.', code: 'gone' });
  if (!ok) return send(q, { t: 'declined', from: p.id, name: p.name });
  let r = q.room && rooms.get(q.room);
  if (r && q.role !== 'host') return send(p, { t: 'err', msg: 'Ce joueur a rejoint une autre partie.', code: 'busy' });
  if (r && r.clients.size >= MAX_CLIENTS) return send(p, { t: 'err', msg: 'Partie complète (4 joueurs max).', code: 'full' });
  if (!r) {
    r = makeRoom(q);
    if (!r) return send(p, { t: 'err', msg: 'Serveur plein, réessaie.', code: 'busy' });
    send(q, { t: 'room', code: r.code, role: 'host', key: r.key, peers: [] });
  }
  send(q, { t: 'accepted', from: p.id, name: p.name });
  joinRoom(p, r);
}
function clearInvites(p) {
  for (const id of p.inviting) { const q = players.get(id); if (q) { q.invitedBy.delete(p.id); send(q, { t: 'cancelled', from: p.id }); } }
  for (const id of p.invitedBy) { const q = players.get(id); if (q) { q.inviting.delete(p.id); send(q, { t: 'declined', from: p.id, name: p.name }); } }
  p.inviting.clear(); p.invitedBy.clear();
}

/* ---------- messages ---------- */
function onMessage(p, raw) {
  const now = Date.now();
  if (now - p.rateT >= 1000) { p.rateT = now; p.rateN = 0; }
  if (++p.rateN > RATE) return;
  let m; try { m = JSON.parse(raw); } catch (e) { return; }
  if (!m || typeof m.t !== 'string') return;
  p.seen = now;
  if (m.t === 'hb') return send(p, { t: 'hb' });
  if (m.t === 'hi') {
    p.name = clean(m.name, 16) || 'Joueur'; p.av = clean(m.av, 8) || '🙂'; p.v = +m.v || 0; p.ready = true;
    const you = { t: 'you', id: p.id };
    if (m.acct) {   // appli récente : compte pour la liste d'amis
      let a = m.uid && accounts.get(String(m.uid));
      if (a && a.sh !== sha(m.secret)) a = null;
      if (!a) { const n = newAccount(p); if (n) { a = n.a; you.secret = n.secret; } }
      if (a) {
        const old = online.get(a.uid);
        if (old && old !== p) old.uid = null;
        p.uid = a.uid; online.set(a.uid, p);
        a.name = p.name; a.av = p.av; a.seen = Date.now(); saveSoon();
        if (push.app) you.push = push.app;
        you.uid = a.uid; you.pseudo = a.pseudo; you.hidden = a.hidden;
      }
    }
    send(p, you);
    if (p.uid) { const a = accounts.get(p.uid); sendFriends(a); friendsSoon(a); }
    return listSoon();
  }
  if (!p.ready) return;
  if (['friends', 'pseudo', 'hidden', 'search', 'freq', 'fans', 'unfriend', 'block', 'unblock', 'nomsg', 'msgs', 'seen', 'wipe', 'say'].includes(m.t)) return onFriendMsg(p, m);
  const r = p.room && rooms.get(p.room);
  switch (m.t) {
    case 'msg': {
      if (!r || typeof m.d !== 'string') return;
      if (p.role === 'host') {
        if (m.to != null) { const c = r.clients.get(+m.to); if (c && c.pid) send(players.get(c.pid), { t: 'msg', d: m.d }); }
        else for (const [, c] of r.clients) if (c.pid) send(players.get(c.pid), { t: 'msg', d: m.d });
      } else if (p.role === 'client') send(hostOf(r), { t: 'msg', d: m.d, from: p.cid });
      return;
    }
    case 'create': {
      clearInvites(p);
      const nr = makeRoom(p);
      if (!nr) return send(p, { t: 'err', msg: 'Serveur plein, réessaie.', code: 'busy' });
      send(p, { t: 'room', code: nr.code, role: 'host', key: nr.key, peers: [] });
      return listSoon();
    }
    case 'join': {
      const code = clean(m.code, 4).toUpperCase();
      const jr = rooms.get(code);
      if (!jr) return send(p, { t: 'err', msg: 'Code inconnu : vérifie les 4 lettres.', code: 'nf' });
      if (jr.host === p.id) return;
      clearInvites(p);
      return joinRoom(p, jr, { cid: m.cid, ck: m.ck });
    }
    case 'open': {   // l'hôte : ses amis peuvent-ils rejoindre ? n = joueurs humains, g = jeu en cours
      if (!r || p.role !== 'host') return;
      const o = m.on ? { n: Math.max(1, Math.min(4, Math.floor(+m.n) || 1)), g: /^[a-z][a-z0-9]{1,15}$/.test(m.g) ? m.g : null } : null;
      if (JSON.stringify(o) === JSON.stringify(r.open || null)) return;
      r.open = o; if (p.uid) friendsSoon(accounts.get(p.uid)); return;
    }
    case 'push': { const a = p.uid && accounts.get(p.uid); if (a) setPush(a, m.tok); return; }
    case 'ring': ring(p, String(m.uid || '')).catch(e => console.error('Notification :', e.message)); return;
    case 'joinf': {   // rejoindre le salon d'un ami, sans code
      const a = p.uid && accounts.get(p.uid), uid = String(m.uid || '');
      if (!a || !a.friends.has(uid)) return send(p, { t: 'err', msg: 'Ce joueur n\'est pas dans tes amis.', code: 'friend' });
      const h = online.get(uid), hr = h && h.ws && h.role === 'host' && rooms.get(h.room);
      const fr = openRoom(h) || (hr && hr.host === h.id && hr.guests && hr.guests.has(a.uid) && !(hr.open && hr.open.n >= 4) && hr.clients.size < MAX_CLIENTS ? hr : null);
      if (!fr) { sendFriends(a); return send(p, { t: 'err', msg: 'Ce salon n\'est plus ouvert, ou il est complet.', code: 'nf' }); }
      clearInvites(p);
      return joinRoom(p, fr);
    }
    case 'rehost': {
      const code = clean(m.code, 4).toUpperCase();
      let hr = rooms.get(code);
      if (hr && hr.key !== m.key) return send(p, { t: 'err', msg: 'La partie a été perdue.', code: 'lost' });
      if (!hr) {
        // le relais a redémarré : on recrée la partie avec le même code et on garde les places des invités
        if (!/^[A-Z]{4}$/.test(code) || typeof m.key !== 'string') return send(p, { t: 'err', msg: 'La partie a été perdue.', code: 'lost' });
        hr = makeRoom(p, code, clean(m.key, 40));
        (Array.isArray(m.peers) ? m.peers : []).slice(0, MAX_CLIENTS).forEach(cid => {
          cid = +cid; if (!(cid > 0) || hr.clients.has(cid)) return;
          const c = { pid: null, ck: null, name: '', av: '' };
          c.timer = setTimeout(() => dropClient(hr, cid), GRACE);
          hr.clients.set(cid, c);
          hr.nextCid = Math.max(hr.nextCid, cid + 1);
        });
      } else {
        const old = hostOf(hr);
        if (old && old !== p) { old.room = null; old.role = null; }
        leaveRoom(p, true);
        clearTimeout(hr.hostTimer); hr.hostTimer = null;
        hr.host = p.id; p.room = code; p.role = 'host'; p.cid = 0;
      }
      send(p, { t: 'room', code, role: 'host', key: hr.key, back: true, peers: roomInfo(hr) });
      for (const [, c] of hr.clients) send(c.pid && players.get(c.pid), { t: 'back', id: 0, code });
      return listSoon();
    }
    case 'busy': if (p.playing !== !!m.on) { p.playing = !!m.on; listSoon(); } return;
    case 'leave': leaveRoom(p, true); return;
    case 'kick': {
      if (!r || p.role !== 'host') return;
      const c = r.clients.get(+m.id); if (!c) return;
      const cp = c.pid && players.get(c.pid);
      dropClient(r, +m.id);
      if (cp) { cp.room = null; cp.role = null; send(cp, { t: 'gone', id: 0, code: r.code, kicked: true }); listSoon(); }
      return;
    }
    case 'invite': {
      const q = players.get(+m.to);
      if (!q || !q.ready || q === p) return send(p, { t: 'err', msg: 'Ce joueur n\'est plus là.', code: 'gone' });
      if (busyOf(q)) return send(p, { t: 'err', msg: q.name + ' est déjà en partie.', code: 'busy' });
      if (q.v !== p.v) return send(p, { t: 'err', msg: q.name + ' n\'a pas la même version de l\'appli.', code: 'version' });
      { const a = p.uid && accounts.get(p.uid), b = q.uid && accounts.get(q.uid); if (a && b && blockedEither(a, b)) return send(p, { t: 'err', msg: 'Ce joueur n\'est plus là.', code: 'gone' }); }
      if (p.role === 'client') return;
      if (r && r.clients.size >= MAX_CLIENTS) return send(p, { t: 'err', msg: 'Partie complète (4 joueurs max).', code: 'full' });
      p.inviting.add(q.id); q.invitedBy.add(p.id);
      return send(q, { t: 'invite', from: p.id, name: p.name, av: p.av, code: r ? r.code : null });
    }
    case 'cancel': {
      const q = players.get(+m.to); p.inviting.delete(+m.to);
      if (q) { q.invitedBy.delete(p.id); send(q, { t: 'cancelled', from: p.id }); }
      return;
    }
    case 'answer': return answerInvite(p, +m.to, !!m.ok);
  }
}

/* ---------- serveur HTTP : santé + jeu web (optionnel) ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.csv': 'text/csv; charset=utf-8', '.ico': 'image/x-icon', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };
function health() { return 'relais OK — ' + [...players.values()].filter(p => p.ws).length + ' joueurs, ' + rooms.size + ' parties\n'; }
const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (url === '/sante' || url === '/health' || (url === '/' && !WWW)) {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
    return res.end(health());
  }
  if (stats.handle(req, res, url)) return;
  if (!WWW || req.method !== 'GET') { res.writeHead(404); return res.end(); }
  const file = path.join(WWW, path.normalize(url === '/' || /^\/tv\/?$/.test(url) ? '/index.html' : url.replace(/^\/tv\//, '/')));
  if (!file.startsWith(WWW + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end(); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'content-type': TYPES[ext] || 'application/octet-stream', 'content-length': st.size, 'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    fs.createReadStream(file).pipe(res);
  });
});

const wss = new WebSocketServer({ server, maxPayload: MAX_BYTES, perMessageDeflate: { threshold: 1024 } });
wss.on('connection', (ws) => {
  if (players.size >= MAX_PLAYERS) { ws.close(1013, 'plein'); return; }
  const p = { id: nextId++, ws, name: 'Joueur', av: '🙂', v: 0, ready: false, room: null, role: null, cid: null, inviting: new Set(), invitedBy: new Set(), rateT: 0, rateN: 0, alive: true, seen: Date.now() };
  players.set(p.id, p);
  ws.on('pong', () => { p.alive = true; });
  ws.on('message', (data, isBin) => { p.alive = true; if (!isBin) onMessage(p, data.toString()); });
  ws.on('close', () => {
    p.ws = null;
    clearInvites(p);
    leaveRoom(p, false);
    players.delete(p.id);
    if (p.uid && online.get(p.uid) === p) { online.delete(p.uid); const a = accounts.get(p.uid); if (a) { a.seen = Date.now(); saveSoon(); friendsSoon(a); } }
    listSoon();
  });
  ws.on('error', () => { });
});
// ping toutes les 15 s : une connexion muette (téléphone parti sans prévenir) est fermée
setInterval(() => {
  for (const p of players.values()) {
    if (!p.ws) continue;
    if (!p.alive) { p.ws.terminate(); continue; }
    p.alive = false;
    try { p.ws.ping(); } catch (e) { }
  }
}, PING_MS).unref();

// une erreur imprévue ne doit jamais couper toutes les parties en cours
process.on('uncaughtException', (e) => console.error('Erreur :', e && e.stack || e));

loadAccounts();
server.listen(PORT, () => console.log('Relais Boîte à Jeux sur le port ' + server.address().port + (WWW ? ' (jeu web : ' + WWW + ')' : '')));
console.log('Statistiques : ' + (DOMAIN ? 'https://' + DOMAIN + ':32443' : '') + '/stats?cle=' + stats.key());
// arrêt propre (docker compose up / stop) : on enregistre les derniers comptages
['SIGTERM', 'SIGINT'].forEach(k => process.on(k, () => { stats.save(); process.exit(0); }));
module.exports = { server, players, rooms, accounts };
