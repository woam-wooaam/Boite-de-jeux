/* La Boîte à Jeux — comptage anonyme des joueurs (voir server/stats.js).
   On note sur le téléphone, par jour : parties lancées, personnes autour du téléphone, jeux. L'envoi se fait dès qu'il y a internet,
   avec un numéro tiré au hasard, sans prénom ni compte. Le réglage est en bas de l'accueil. */
'use strict';
const Compte = {
  busy: false, timer: null,
  // l'appli, ou le jeu web servi en https par le relais ; jamais un navigateur invité d'un salon WiFi, ni une page de test
  can() {
    const local = /^(127\.0\.0\.1|localhost)$/.test(location.hostname);
    if (local) return new URLSearchParams(location.search).has('relay');
    return !!Bridge || location.protocol === 'https:';
  },
  on() { return Store.get('cptOn', true); },
  set(v) { Store.set('cptOn', !!v); if (!v) { Store.set('cptQ', {}); Store.set('cptId', ''); } },
  id() {
    let v = Store.get('cptId', '');
    if (!/^[0-9a-f]{32}$/.test(v)) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => ('0' + b.toString(16)).slice(-2)).join(''); Store.set('cptId', v); }
    return v;
  },
  merge(q, days) {
    Object.keys(days).forEach(k => {
      const a = q[k] || (q[k] = { p: 0, h: 1, g: {} }), b = days[k];
      a.p += b.p; a.h = Math.max(a.h, b.h); Object.keys(b.g).forEach(n => { a.g[n] = (a.g[n] || 0) + b.g[n]; });
    });
    Object.keys(q).sort().slice(0, -40).forEach(k => delete q[k]);   // très longtemps sans internet : on garde 40 jours
    return q;
  },
  note(game, humans) {
    if (!this.on() || !this.can() || !humans) return;
    const d = new Date(), k = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
    Store.set('cptQ', this.merge(Store.get('cptQ', {}), { [k]: { p: 1, h: Math.min(4, humans), g: { [game]: 1 } } }));
    this.soon(4000);
  },
  soon(ms) { clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), ms); },
  flush() {
    const q = Store.get('cptQ', {});
    if (this.busy || !this.on() || !this.can() || !Object.keys(q).length) return;
    this.busy = true; Store.set('cptQ', {});
    const x = new XMLHttpRequest();
    const done = ok => { this.busy = false; if (!ok && this.on()) Store.set('cptQ', this.merge(Store.get('cptQ', {}), q)); };
    try {
      x.open('POST', relayHttp() + '/compte', true); x.timeout = 10000;
      x.onload = () => done(x.status === 204 || x.status === 400);   // 400 : refusé pour de bon, inutile de le renvoyer
      x.onerror = x.ontimeout = () => done(false);
      x.send(JSON.stringify({ id: this.id(), days: q }));
    } catch (e) { done(false); }
  },
};
