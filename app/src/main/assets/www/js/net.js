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

class ClientNet {
  constructor(addr, h) {
    this.h = h; this.open = false;
    try { this.ws = new WebSocket('ws://' + addr + '/ws'); }
    catch (e) { setTimeout(() => h.onClose && h.onClose(false), 0); return; }
    // pas de réponse en 8 s : on abandonne (sinon l'attente peut durer plus d'une minute)
    this.to = setTimeout(() => { if (!this.open) { const ws = this.ws; ws.onclose = null; try { ws.close(); } catch (e) { } h.onClose && h.onClose(false); } }, 8000);
    this.ws.onopen = () => { clearTimeout(this.to); this.open = true; h.onOpen && h.onOpen(); };
    this.ws.onclose = () => { clearTimeout(this.to); const was = this.open; this.open = false; h.onClose && h.onClose(was); };
    this.ws.onerror = () => { };
    this.ws.onmessage = ev => { let o; try { o = JSON.parse(ev.data); } catch (e) { return; } h.onMsg(o); };
  }
  send(obj) { if (this.open) this.ws.send(JSON.stringify(obj)); }
  close() { clearTimeout(this.to); this.open = false; try { this.ws.onclose = null; this.ws.close(); } catch (e) { } }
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
