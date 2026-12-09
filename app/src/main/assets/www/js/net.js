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
