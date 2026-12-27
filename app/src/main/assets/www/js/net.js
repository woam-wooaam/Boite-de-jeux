/* La Boîte à Jeux — réseau WiFi local.
   Le téléphone hôte fait tourner un petit serveur WebSocket (côté Java) qui relaie :
   - hôte -> serveur : "A<json>" (à tous)  "T<id>|<json>" (à un invité)  "K<id>" (expulser)
   - serveur -> hôte : "J<id>" (arrivée)   "L<id>" (départ)   "M<id>|<json>" (message d'un invité)
   - invité <-> serveur : JSON brut */
'use strict';

const NET_PORT = 47777;

class HostNet {
  constructor(port, key, h) {
    this.h = h; this.open = false;
    this.ws = new WebSocket('ws://127.0.0.1:' + port + '/ws?role=host&key=' + encodeURIComponent(key));
    // pas de réponse en 8 s : on abandonne (sinon l'attente peut durer plus d'une minute)
    this.to = setTimeout(() => { if (!this.open) { const ws = this.ws; ws.onclose = null; try { ws.close(); } catch (e) { } h.onClose && h.onClose(false); } }, 8000);
    this.ws.onopen = () => { clearTimeout(this.to); this.open = true; h.onOpen && h.onOpen(); };
    this.ws.onclose = () => { clearTimeout(this.to); const was = this.open; this.open = false; h.onClose && h.onClose(was); };
    this.ws.onerror = () => { };
    this.ws.onmessage = ev => {
      const d = ev.data, c = d[0];
      if (c === 'J') h.onJoin(+d.slice(1));
      else if (c === 'L') h.onLeave(+d.slice(1));
      else if (c === 'E') { try { h.onEvent && h.onEvent(JSON.parse(d.slice(1))); } catch (e) { } }
      else if (c === 'M') {
        const i = d.indexOf('|'); let obj = null;
        try { obj = JSON.parse(d.slice(i + 1)); } catch (e) { return; }
        h.onMsg(+d.slice(1, i), obj);
      }
    };
  }
  sendAll(obj) { if (this.open) this.ws.send('A' + JSON.stringify(obj)); }
  send(id, obj) { if (this.open) this.ws.send('T' + id + '|' + JSON.stringify(obj)); }
  kick(id) { if (this.open) this.ws.send('K' + id); }
  close() { try { this.ws.close(); } catch (e) { } }
}

/* Invité : WebSocket, et en secours « long polling » HTTP si le WebSocket ne passe pas (certains iPhone/navigateurs) */
class ClientNet {
  constructor(addr, h) {
    this.h = h; this.addr = addr; this.open = false; this.mode = 'ws'; this.outq = []; this.stopped = false;
    this.tryWs();
  }
  tryWs() {
    const h = this.h; let ws;
    try { ws = this.ws = new WebSocket('ws://' + this.addr + '/ws'); } catch (e) { this.tryLp(); return; }
    this.to = setTimeout(() => { if (!this.open) { ws.onclose = null; try { ws.close(); } catch (e) { } this.tryLp(); } }, 4000);
    ws.onopen = () => { clearTimeout(this.to); this.open = true; h.onOpen && h.onOpen(); };
    ws.onclose = () => {
      clearTimeout(this.to);
      if (this.stopped) return;
      if (!this.open) { this.tryLp(); return; }
      this.open = false; h.onClose && h.onClose(true);
    };
    ws.onerror = () => { };
    ws.onmessage = ev => { let o; try { o = JSON.parse(ev.data); } catch (e) { return; } h.onMsg(o); };
  }
  xhr(method, path, body, timeout, done) {
    const x = new XMLHttpRequest();
    x.open(method, 'http://' + this.addr + '/lp/' + path + (path.indexOf('?') >= 0 ? '&' : '?') + '_=' + Date.now(), true);
    x.timeout = timeout;
    x.onload = () => done(x.status, x.responseText);
    x.onerror = x.ontimeout = () => done(0, '');
    try { x.send(body || null); } catch (e) { done(0, ''); }
  }
  tryLp() {
    if (this.stopped || this.lpTried) return;
    this.lpTried = true; this.mode = 'lp';
    this.xhr('GET', 'open', null, 5000, (st, txt) => {
      if (this.stopped) return;
      const m = /^(\d+) (\w+)/.exec(txt || '');
      if (st !== 200 || !m) { this.h.onClose && this.h.onClose(false); return; }
      this.lp = 'id=' + m[1] + '&tok=' + m[2];
      this.open = true; this.fails = 0;
      this.h.onOpen && this.h.onOpen();
      this.poll();
    });
  }
  poll() {
    if (!this.open || this.stopped) return;
    this.xhr('GET', 'recv?' + this.lp, null, 30000, (st, txt) => {
      if (!this.open || this.stopped) return;
      if (st === 200) {
        this.fails = 0;
        txt.split('\n').forEach(line => { if (!line) return; let o; try { o = JSON.parse(line); } catch (e) { return; } this.h.onMsg(o); });
        this.poll();
      } else if (st !== 410 && ++this.fails < 4) setTimeout(() => this.poll(), 400);
      else { this.open = false; this.h.onClose && this.h.onClose(true); }
    });
  }
  flush() {
    if (this.sending || !this.outq.length || !this.open) return;
    this.sending = true;
    const body = this.outq.splice(0).join('\n');
    this.xhr('POST', 'send?' + this.lp, body, 8000, () => { this.sending = false; this.flush(); });
  }
  send(obj) {
    if (!this.open) return;
    if (this.mode === 'ws') this.ws.send(JSON.stringify(obj));
    else { this.outq.push(JSON.stringify(obj)); this.flush(); }
  }
  close() {
    this.stopped = true; clearTimeout(this.to);
    const was = this.open; this.open = false;
    if (this.ws) { try { this.ws.onclose = null; this.ws.close(); } catch (e) { } }
    if (this.mode === 'lp' && was && this.lp) this.xhr('GET', 'close?' + this.lp, null, 3000, () => { });
  }
}

/* Découverte des salons (NSD côté Android) */
const Discovery = {
  rooms: {}, cb: null,
  start(cb) {
    this.cb = cb; this.rooms = {};
    window.__onRoomFound = (json) => { try { const r = typeof json === 'string' ? JSON.parse(json) : json; this.rooms[r.host + ':' + r.port] = r; this.cb && this.cb(Object.values(this.rooms)); } catch (e) { } };
    window.__onRoomLost = (name) => { for (const k in this.rooms) if (this.rooms[k].name === name) delete this.rooms[k]; this.cb && this.cb(Object.values(this.rooms)); };
    if (Bridge && Bridge.startDiscovery) Bridge.startDiscovery();
  },
  stop() { this.cb = null; if (Bridge && Bridge.stopDiscovery) Bridge.stopDiscovery(); },
};

/* ======================= EN LIGNE (4G / internet) =======================
   Un relais sur internet (server/relay.js) met les joueurs en relation : liste des joueurs connectés,
   invitations, codes de partie à 4 lettres. Il relaie des messages opaques ; le téléphone de l'hôte
   calcule la partie, exactement comme en WiFi. OnlineHostNet / OnlineClientNet ont la même interface
   que HostNet / ClientNet : le salon et les jeux ne voient pas la différence. */
const ONLINE_V = 1;                                         // version du protocole des parties
const ONLINE_URL = 'wss://boiteajeux.duckdns.org:32443';    // relais par défaut

function onlineUrl() {
  // adresse fixe, non modifiable dans l'appli ; ?relay= ne sert qu'aux tests sur la machine locale
  try {
    const q = new URLSearchParams(location.search).get('relay');
    if (q && /^(127\.0\.0\.1|localhost)$/.test(location.hostname)) return q;
  } catch (e) { }
  if (location.protocol === 'https:') return 'wss://' + location.host;   // jeu web servi par le relais
  return ONLINE_URL;
}

const Online = {
  ws: null, want: false, ok: false, state: 'off', id: null, list: [], room: null, sink: null, ui: {}, fails: 0, last: 0, resuming: false,
  me: null, friends: null,   // compte (pseudo) et liste d'amis
  profile: () => ({ name: 'Joueur', av: '🙂' }),
  start() {
    this.want = true;
    if (!this.ws) { this.fails = Math.min(this.fails, 1); this.open(); }
    if (!this.hbT) this.hbT = setInterval(() => this.heartbeat(), 5000);
    this.emit('status');
  },
  emit(k, m) { const f = this.ui[k]; if (f) { try { f(m); } catch (e) { console.error(e); } } },
  open() {
    clearTimeout(this.rt);
    let ws;
    this.state = 'connecting'; this.emit('status');
    try { ws = this.ws = new WebSocket(onlineUrl()); } catch (e) { this.ws = null; this.closed(null); return; }
    const to = setTimeout(() => { if (this.ws === ws && !this.ok) this.closed(ws); }, 6000);   // 6 s : serveur injoignable
    ws.onopen = () => { const p = this.profile(), ac = Store.get('acct', {}); this.send({ t: 'hi', name: p.name, av: p.av, v: ONLINE_V, acct: true, uid: ac.uid, secret: ac.secret }); };
    ws.onmessage = ev => { if (this.ws !== ws) return; this.last = Date.now(); let m; try { m = JSON.parse(ev.data); } catch (e) { return; } this.handle(m); };
    ws.onclose = () => { clearTimeout(to); this.closed(ws); };
    ws.onerror = () => { };
  },
  // connexion perdue : on réessaie toutes les 2 s tant que le joueur n'a pas quitté le mode en ligne
  closed(ws) {
    if (ws && this.ws !== ws) return;
    if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close(); } catch (e) { } }
    this.ws = null; this.id = null;
    if (!this.ok) this.fails++;
    this.ok = false; this.state = this.want ? 'retry' : 'off';
    this.emit('status');
    if (this.want) this.rt = setTimeout(() => this.open(), this.fails > 3 ? (this.room ? 4000 : Math.min(60000, 4000 * Math.pow(1.5, this.fails - 3))) : 2000);   // sans partie en cours, on espace les essais
  },
  heartbeat() {
    if (!this.want) return;
    this.emit('beat');
    if (this.ok) {
      // pas de réponse depuis 20 s : la connexion est morte même si le téléphone ne l'a pas vu
      if (Date.now() - this.last > 20000) { this.closed(this.ws); return; }
      this.send({ t: 'hb' });
    }
  },
  handle(m) {
    const s = this.sink, R = this.room;
    switch (m.t) {
      case 'you':
        this.id = m.id; this.ok = true; this.fails = 0; this.state = 'ok'; this.busy = false;
        if (m.uid) { this.me = { uid: m.uid, pseudo: m.pseudo, hidden: m.hidden }; if (m.secret) Store.set('acct', { uid: m.uid, secret: m.secret }); }
        // retour après une coupure : on reprend sa partie
        if (R && R.role === 'host') { this.resuming = true; this.send({ t: 'rehost', code: R.code, key: R.key, peers: s && s.peers ? [...s.peers] : [] }); }
        else if (R && R.role === 'client') { this.resuming = true; this.send({ t: 'join', code: R.code, cid: R.cid, ck: R.ck }); }
        this.emit('status'); this.emit('hello', m);
        break;
      case 'hb': break;
      case 'friends': this.friends = m; this.me = m.me; this.emit('friends', m); break;
      case 'list': this.list = (m.players || []).filter(p => p.id !== this.id); this.emit('list'); break;
      case 'room':
        this.resuming = false;
        this.room = m.role === 'host' ? { code: m.code, role: 'host', key: m.key } : { code: m.code, role: 'client', cid: m.cid, ck: m.ck };
        if (s && s.code === m.code) s.onRoom(m); else this.emit('room', m);
        break;
      case 'err':
        if (this.resuming && s) { this.resuming = false; this.room = null; this.sink = null; s.onLost(m); }
        else this.emit('err', m);
        break;
      case 'peer': case 'gone': case 'away': case 'back': case 'msg': {
        if (!s || (m.code && m.code !== s.code)) return;   // message d'une ancienne partie : ignoré
        if (m.t === 'gone' && m.id === 0) { this.room = null; this.sink = null; }
        const fn = s['on' + m.t[0].toUpperCase() + m.t.slice(1)];
        if (fn) fn.call(s, m);
        break;
      }
      default: this.emit(m.t, m);   // invite, declined, cancelled, accepted
    }
  },
  send(o) { if (this.ws && this.ws.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; },
  // en pleine partie sur ce téléphone ou en WiFi : les autres voient « en partie »
  setBusy(on) { if (this.ok && !!on !== !!this.busy) { this.busy = !!on; this.send({ t: 'busy', on: !!on }); } },
  // appli en arrière-plan : on se déconnecte sans oublier qu'on veut être en ligne
  sleep() { if (!this.want || this.room) return; const ws = this.ws; clearTimeout(this.rt); this.ws = null; this.ok = false; this.state = 'connecting'; this.pending.clear(); if (ws) { ws.onclose = null; try { ws.close(); } catch (e) { } } },
  wake() { if (this.want && !this.ws) { clearTimeout(this.rt); this.fails = 0; this.open(); } },
  leaveRoom() { if (this.room) this.send({ t: 'leave' }); this.room = null; this.sink = null; },
  stop() {
    this.want = false; this.leaveRoom();
    clearTimeout(this.rt); clearInterval(this.hbT); this.hbT = null;
    const ws = this.ws; this.ws = null; this.ok = false; this.state = 'off'; this.list = [];
    if (ws) { ws.onclose = null; try { ws.close(); } catch (e) { } }
    this.emit('status');
  },
};

class OnlineHostNet {
  constructor(h) {
    this.h = h; this.code = Online.room.code; this.peers = new Set();
    Online.sink = this;
    setTimeout(() => { if (Online.sink === this) h.onOpen && h.onOpen(); }, 0);
  }
  onPeer(m) { this.peers.add(m.id); this.h.onJoin && this.h.onJoin(m.id, m); }
  onGone(m) { this.peers.delete(m.id); this.h.onLeave(m.id); }
  onAway(m) { this.h.onAway && this.h.onAway(m.id); }
  onBack(m) { }
  onMsg(m) { let o; try { o = JSON.parse(m.d); } catch (e) { return; } this.h.onMsg(m.from, o); }
  // retour de l'hôte après une coupure : ceux qui sont partis entre-temps sont retirés
  onRoom(m) {
    const still = new Set((m.peers || []).map(p => p.id));
    [...this.peers].forEach(id => { if (!still.has(id)) this.onGone({ id }); });
    still.forEach(id => this.peers.add(id));
    this.h.onBack && this.h.onBack();
  }
  onLost() { this.h.onClose && this.h.onClose(true); }
  sendAll(obj) { Online.send({ t: 'msg', d: JSON.stringify(obj) }); }
  send(id, obj) { Online.send({ t: 'msg', d: JSON.stringify(obj), to: id }); }
  kick(id) { Online.send({ t: 'kick', id }); this.peers.delete(id); }
  close() { if (Online.sink === this) Online.leaveRoom(); }
}

class OnlineClientNet {
  constructor(h) {
    this.h = h; this.code = Online.room.code; this.open = true;
    Online.sink = this;
    setTimeout(() => { if (Online.sink === this) h.onOpen && h.onOpen(); }, 0);
  }
  onMsg(m) { let o; try { o = JSON.parse(m.d); } catch (e) { return; } this.h.onMsg(o); }
  onRoom() { this.h.onOpen && this.h.onOpen(); }                       // on revient après une coupure : on se représente
  onAway(m) { if (m.id === 0 && this.h.onHostAway) this.h.onHostAway(true); }
  onBack(m) { if (m.id === 0) { this.h.onHostAway && this.h.onHostAway(false); this.h.onOpen && this.h.onOpen(); } }
  onGone(m) { if (m.id === 0) { this.open = false; this.h.onClose && this.h.onClose(true, m.kicked ? 'kicked' : 'closed'); } }
  onLost() { this.open = false; this.h.onClose && this.h.onClose(true, 'lost'); }
  send(obj) { Online.send({ t: 'msg', d: JSON.stringify(obj) }); }
  close() { this.open = false; if (Online.sink === this) Online.leaveRoom(); }
}
