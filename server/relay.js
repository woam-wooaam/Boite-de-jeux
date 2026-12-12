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
const MAX_CLIENTS = 3;            // hôte + 3 invités = 4 joueurs
const MAX_BYTES = 256 * 1024;     // un état de jeu complet tient largement dedans
const RATE = 240;                 // messages par seconde et par joueur
const GRACE = +process.env.GRACE_MS || 90000;   // une coupure n'est pas une fin : la place reste 90 s
const PING_MS = 15000;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // pas de I ni de O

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
const pub = (p) => ({ id: p.id, name: p.name, av: p.av, v: p.v, busy: !!p.room });

/* ---------- présence : liste regroupée (au plus toutes les 150 ms) ---------- */
let listTimer = null;
function listSoon() {
  if (listTimer) return;
  listTimer = setTimeout(() => {
    listTimer = null;
    const all = [...players.values()].filter(p => p.ready && p.ws).map(pub);
    for (const p of players.values()) if (p.ready && p.ws && p.role !== 'client') send(p, { t: 'list', players: all });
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
  if (h && h.room === r.code) { h.room = null; h.role = null; }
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
    send(p, { t: 'you', id: p.id });
    return listSoon();
  }
  if (!p.ready) return;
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
      if (q.room) return send(p, { t: 'err', msg: q.name + ' est déjà en partie.', code: 'busy' });
      if (q.v !== p.v) return send(p, { t: 'err', msg: q.name + ' n\'a pas la même version de l\'appli.', code: 'version' });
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
  if (!WWW || req.method !== 'GET') { res.writeHead(404); return res.end(); }
  const file = path.join(WWW, path.normalize(url === '/' ? '/index.html' : url));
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

server.listen(PORT, () => console.log('Relais Boîte à Jeux sur le port ' + server.address().port + (WWW ? ' (jeu web : ' + WWW + ')' : '')));
module.exports = { server, players, rooms };
