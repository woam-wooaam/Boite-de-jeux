/* La Boîte à Jeux — écran télé : la télé (ou une tablette) rejoint le salon comme spectatrice et affiche la partie en grand.
   Elle ne prend pas de place de joueur. Trois façons d'y arriver : la page http://<hôte>:47777/tv dans le navigateur de la télé,
   l'appli installée sur une Android TV / Google TV, ou « Écran télé » sur n'importe quel appareil. */
'use strict';

const Tele = {
  t: null, C: null,
  isTv() {
    try { if (Bridge && Bridge.isTv && Bridge.isTv()) return true; } catch (e) { }
    return /SMART-?TV|Tizen|Web0S|webOS|BRAVIA|GoogleTV|Google TV|Android TV|\bAFT[A-Z]|CrKey|HbbTV|NetCast|VIDAA|Roku/i.test(navigator.userAgent) && !/Mobile Safari.*Tizen.*Phone/i.test(navigator.userAgent);
  },
  asked() { return /\/tv\/?$/.test(location.pathname) || /[?&]tv\b/.test(location.search); },
  // page servie directement par le téléphone hôte
  hostAddr() { return location.protocol === 'http:' && location.port && +location.port >= NET_PORT && +location.port < NET_PORT + 20 ? location.host : null; },
  on() {
    App.tv = true; document.body.classList.add('tv');
    const z = () => document.documentElement.style.setProperty('--tvz', U.clamp(innerHeight / 620, 1, 2.6).toFixed(2));
    z(); if (!this.rz) { this.rz = z; addEventListener('resize', z); }
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => { }); } catch (e) { }
  },
  off() { App.tv = false; document.body.classList.remove('tv'); clearTimeout(this.t); clearInterval(this.mapT); this.C = null; },
  leave() { Tele.off(); stopAll(); home(); },
};

/* Accueil télé : cherche les salons tout seul ; sinon adresse ou code */
function tvHub(msg) {
  stopAll(); Tele.on(); Online.stop(); clearTimeout(Tele.t);
  const real = Tele.isTv(), addr = Tele.hostAddr();
  if (addr && msg !== 'stop') return tvConnect(addr);
  const s = screen('tvhub', real && Bridge ? null : Tele.leave);
  const list = U.h('div.tv-rooms'), wait = U.h('div.tv-wait', null, U.h('span.spin', null, '📡'), ' Recherche d\'un salon sur le WiFi…');
  s.append(U.h('div.tv-hub', null, U.h('h1', null, '📺 Écran télé'), U.h('p', null, 'Sur un téléphone : ', U.h('b', null, 'Jouer en WiFi ▸ Créer un salon'), '. La partie s\'affichera ici.'), Bridge ? wait : null, list));
  const box = s.firstChild;
  if (Bridge && Bridge.startDiscovery) {
    let auto = true;
    Discovery.start(rooms => {
      list.innerHTML = ''; wait.classList.toggle('hidden', rooms.length > 0);
      rooms.forEach(r => list.append(U.h('button.btn.big', { onclick: () => tvConnect(r.host + ':' + r.port) }, '🎮 ' + r.name)));
      const f = list.querySelector('button'); if (f) f.focus();
      // un seul salon trouvé : on y va sans rien demander
      clearTimeout(Tele.t); if (rooms.length === 1 && auto) Tele.t = setTimeout(() => { auto = false; if (App._cls === 'tvhub') tvConnect(rooms[0].host + ':' + rooms[0].port); }, 2500);
    });
  }
  const field = (ph, val, btn, go, extra) => {
    const i = U.h('input.name-in', Object.assign({ placeholder: ph, value: val }, extra || {})), run = () => go(i.value.trim());
    i.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    return U.h('div.tv-field', null, i, U.h('button.btn', { onclick: run }, btn));
  };
  box.append(field('Adresse : 192.168.1.23', Store.get('lastIp', ''), 'Se connecter', a => {
    a = a.replace(/^https?:\/\//, '').replace(/\/.*$/, ''); if (!a) return toast('Saisis l\'adresse affichée par l\'hôte');
    Store.set('lastIp', a); tvConnect(/:\d+$/.test(a) ? a : a + ':' + NET_PORT);
  }, { inputmode: 'decimal' }));
  box.append(field('Partie en ligne : code', '', 'Rejoindre', c => { c = c.toUpperCase(); if (!/^[A-Z]{4}$/.test(c)) return toast('Le code fait 4 lettres'); tvOnline(c); }, { maxlength: 4 }));
  if (!real || !Bridge) box.append(U.h('button.btn.ghost', { onclick: Tele.leave }, 'Retour à l\'accueil'));
  if (Updater.version()) box.append(U.h('button.link', { onclick: () => Updater.check(true) }, 'Version ' + Updater.version() + ' · vérifier les mises à jour'));
  // une télé n'a pas de bandeau : les nouveaux jeux se téléchargent et se lancent tout seuls depuis cet écran
  if (real && Bridge && Bridge.fetchWeb && Date.now() - Updater.last > Updater.GAP) setTimeout(() => { if (App._cls === 'tvhub') Updater.check(false); }, 1500);
}

function tvConnect(addr) {
  Discovery.stop(); clearTimeout(Tele.t); stopAll(); Tele.on(); Online.stop();
  try { if (Bridge && Bridge.useWifi) Bridge.useWifi(true); } catch (e) { }
  tvSession(h => new ClientNet(addr, h), () => {
    // salon fermé, WiFi coupé… : la télé réessaie toute seule
    tvMessage('📡', 'En attente du salon…', 'La télé se connecte toute seule dès que le salon est ouvert.');
    Tele.t = setTimeout(() => { if (App.tv) { if (Bridge && Tele.isTv() && ++Tele.tries > 4) { Tele.tries = 0; tvHub(); } else tvConnect(addr); } }, 3000);
  });
}
Tele.tries = 0;

function tvOnline(code) {
  stopAll(true); Tele.on();
  tvMessage('🌍', 'Connexion à la partie ' + code + '…', '');
  Online.profile = () => ({ name: 'Télé', av: '📺' }); Online.start();
  let n = 0; clearInterval(Tele.ot);
  Tele.ot = setInterval(() => {
    if (!App.tv || Online.room || ++n > 40) { clearInterval(Tele.ot); if (App.tv && !Online.room) { toast('Partie introuvable'); tvHub('stop'); } return; }
    if (Online.ok && n % 6 === 1) Online.send({ t: 'join', code });
  }, 500);
}
function tvOnlineSession() {
  clearInterval(Tele.ot);
  tvSession(h => new OnlineClientNet(h), (was, why) => { toast(why === 'closed' ? 'L\'hôte a quitté la partie' : 'La partie a été perdue', 4000); stopAll(); tvHub('stop'); });
}

function tvMessage(ic, t, sub) {
  const s = screen('tvhub', () => tvHub('stop'));
  s.append(U.h('div.tv-hub', null, U.h('div.tv-big', null, ic), U.h('h1', null, t), sub ? U.h('p', null, sub) : null));
}

function tvSession(makeNet, fail) {
  if (App._cls !== 'tvhub') tvMessage('🔌', 'Connexion…', '');
  const C = Tele.C = { lobby: null, view: null };
  const net = App.client = makeNet({
    onOpen: () => net.send({ t: 'hello', tv: 1, name: 'Télé', avatar: '📺' }),
    onClose: (was, why) => { if (App.client !== net) return; App.client = null; App.hostAway = false; netBanner(); clearInterval(Tele.mapT); fail(was, why); },
    onHostAway: on => { App.hostAway = on; netBanner(); },
    onMsg: m => {
      Tele.tries = 0;
      if (m.t === 'lobby') { C.lobby = m; if (!m.inGame || !C.view) { C.view = null; App.view = null; tvLobby(m); } else tvJoinQr(C); }
      else if (m.t === 'draw') showDraw(m.pool || [], m.result);
      else if (m.t === 'start') tvStart(C, m);
      else if (m.t === 'cam') CamTv.got(m.p, m.d);
      else if (m.t === 'state' && C.view) { C.view.update(m.s); tvSide(C, m.s); }
    },
  });
}

const tvUrl = m => m.online ? onlineJoinUrl(m.code) : 'http://' + m.ip + ':' + m.port;
function tvQr(m, size) { const q = U.h('div.qr-box'); try { q.innerHTML = QR.svg(tvUrl(m), size); } catch (e) { } return q; }

/* Salon : le QR code en grand, les joueurs, leurs votes */
function tvLobby(m) {
  clearInterval(Tele.mapT);
  const s = screen('tvlobby', () => tvHub('stop')), g = GAMES[m.gameId], P = m.players;
  const votes = {}; P.forEach(p => { if (p.vote && GAMES[p.vote]) (votes[p.vote] = votes[p.vote] || []).push(p); });
  s.append(U.h('div.tv-lob', null,
    U.h('div.tv-join', null, U.h('h1', null, 'La Boîte à Jeux'), tvQr(m, 260), U.h('p', null, 'Scanne pour jouer avec ton téléphone'), U.h('b.tv-url', null, m.online ? 'Code : ' + m.code : tvUrl(m))),
    U.h('div.tv-who', null, U.h('h2', null, m.room),
      P.map((p, i) => U.h('div.tv-p', { style: { '--pc': PCOLORS[i] } }, U.h('span', null, p.avatar), U.h('b', null, p.name), p.vote && GAMES[p.vote] ? U.h('small', null, 'veut jouer à ' + GAMES[p.vote].emoji + ' ' + GAMES[p.vote].name) : null)),
      P.length < 4 ? U.h('div.tv-p.free', null, 'Encore ' + (4 - P.length) + ' place' + (P.length < 3 ? 's' : '') + '…') : null,
      U.h('p.tv-next', null, m.tour || m.tourPrep ? '🏆 Tournoi en préparation' : Object.keys(votes).length ? 'L\'hôte va lancer la partie…' : 'Votez pour un jeu sur vos téléphones !'))));
}

/* Partie : le jeu à gauche, le tableau de bord à droite */
function tvStart(C, m) {
  document.querySelectorAll('.draw-modal').forEach(x => x.remove());
  if (C.view && App.view === C.view && C.gameId === m.gameId) return;
  C.gameId = m.gameId; C.log = []; C.noteId = null; C.resKey = null;
  const s = screen('play', () => tvHub('stop'));
  const main = U.h('div.tv-main'), av = m.gameId === 'aventure';
  C.el = { rows: U.h('div.tv-rows'), head: U.h('div.tv-head'), map: av ? U.h('canvas.tv-map') : null, log: U.h('div.tv-log'), qr: U.h('div.tv-qr') };
  s.append(U.h('div.tv-play', null, main, U.h('aside.tv-side', null, C.el.head, C.el.rows, C.el.map, C.el.log, C.el.qr)));
  C.view = App.view = new GameView(main, { gameId: m.gameId, me: [], mono: false, canRestart: false, tv: true, onAct: () => { }, onQuit: () => { } });
  tvJoinQr(C);
  clearInterval(Tele.mapT);
  if (av) Tele.mapT = setInterval(() => { const st = C.view && C.view.state; if (!C.el.map.isConnected) return clearInterval(Tele.mapT); if (st && st.pl) window.__AV.drawMap(C.el.map, { _s: st, big: 1.7 }); }, 200);
  clearInterval(Tele.fitT); Tele.fitT = setInterval(() => { if (!main.isConnected) return clearInterval(Tele.fitT); tvFit(C); }, 500);
}
// les jeux sont dessinés pour un téléphone : on agrandit leur plateau tant qu'il reste de la place
function tvFit(C) {
  const b = C.view && C.view.body; if (!b || b.classList.contains('g-aventure')) return;
  b._z = b._z || 1; b._n = b._n || 0; if (b._n > 10) return;
  const B = b.getBoundingClientRect(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  [...b.children].forEach(e => { if (e.matches('.pi-sea,.pi-fx')) return; const r = e.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return; x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
  if (x1 < x0) return;
  const z = U.clamp(b._z * Math.min(B.width / (x1 - x0), B.height / Math.max(y1 - y0, b.scrollHeight * b._z > B.height + 4 ? b.scrollHeight * b._z : 0)) * 0.95, 0.6, 2);
  if (Math.abs(z - b._z) / b._z > 0.04) { b._z = z; b._n++; b.style.zoom = z.toFixed(2); }
}
function tvJoinQr(C) {
  if (!C.el || !C.lobby) return; C.el.qr.innerHTML = '';
  if (C.lobby.players.filter(p => !p.bot).length < 4) C.el.qr.append(tvQr(C.lobby, 74), U.h('span', null, 'Rejoindre la partie', U.h('b', null, C.lobby.online ? C.lobby.code : tvUrl(C.lobby).replace('http://', ''))));
}

function tvSide(C, s) {
  const g = GAMES[C.gameId], E = C.el, av = C.gameId === 'aventure', sub = g.sub && !s.over && !s.$rules ? g.sub(s) : null;
  C.view.el.parentElement.classList.toggle('sub', !!sub);
  let rows;
  if (s.$rules) rows = s.players.map((p, i) => ({ p, i, main: s.ready[i] || p.bot ? '✓ Prêt' : '…' }));
  else {
    const val = i => g.rankOf ? g.rankOf(s, i) : (g.lowWins ? -1 : 1) * (parseFloat(g.score ? g.score(s, i) : 0) || 0);
    rows = s.players.map((p, i) => {
      const k = sub ? (sub.map ? sub.map.indexOf(i) : i) : -1, G = sub && GAMES[sub.id], ms = k >= 0 && G.score ? G.score(sub.s, k) : null, q = av ? s.pl[i] : null;
      return { p, i, main: av ? null : g.score ? String(g.score(s, i)) : '', q, mini: ms != null ? G.emoji + ' ' + ms : null, v: val(i) };
    }).sort((a, b) => b.v - a.v || a.i - b.i);
  }
  const act = s.$rules || s.over ? [] : av ? g.active(s) : g.active ? g.active(s) : s.turn != null ? [s.turn] : [];
  // on ne redessine que si quelque chose a changé
  const key = JSON.stringify([rows.map(r => [r.i, r.p.bot, r.p.avatar, r.main, r.mini, r.q && [r.q.stars, r.q.coins, r.q.items, r.q.slow, r.q.skip]]), act.length < s.players.length ? act : [], s.round, s.phase === 'end']);
  if (key !== C.key) {
    C.key = key; E.rows.innerHTML = '';
    rows.forEach((r, n) => E.rows.append(U.h('div.tv-row' + (act.length < s.players.length && act.includes(r.i) ? '.on' : ''), { style: { '--pc': r.p.color } },
      U.h('span.tv-rk', null, s.$rules ? '' : String(1 + rows.filter(x => x.v > r.v).length)), U.h('span.tv-av', null, r.p.avatar),
      U.h('div.tv-in', null, U.h('b', null, r.p.name + (r.p.bot ? ' 🤖' : '')),
        r.q ? U.h('div.tv-sc', null, U.h('span', null, '⭐ ' + r.q.stars), U.h('span', null, '🪙 ' + r.q.coins)) : r.main ? U.h('div.tv-sc', null, U.h('span', null, r.main)) : null,
        r.q && (r.q.items.length || r.q.slow || r.q.skip) ? U.h('div.tv-it', null, r.q.items.map(k => window.__AV.ITEMS[k].e).join(' ') + (r.q.slow ? ' · 🐌 ralenti' : '') + (r.q.skip ? ' · ⏳ passe son tour' : '')) : null),
      r.mini ? U.h('span.tv-mini', null, r.mini) : null)));
    E.head.innerHTML = '';
    if (av && !s.$rules) E.head.append(U.h('b', null, 'Tour ' + Math.min(s.round, s.rounds) + ' / ' + s.rounds), ...(window.__AV.isFinal(s) && !s.over ? [U.h('span', null, '🔥 cases doublées')] : []));
    else E.head.append(U.h('b', null, g.emoji + ' ' + g.name));
  }
  // journal de la partie : les derniers événements
  if (!av || s.$rules) return;
  const add = (ic, t) => { C.log.unshift([ic, t]); C.log.length = Math.min(C.log.length, 6); E.log.innerHTML = ''; C.log.forEach(x => E.log.append(U.h('div', null, U.h('span', null, x[0]), U.h('span', { html: x[1] })))); };
  if (s.note && s.note.id !== C.noteId) { C.noteId = s.note.id; const tile = ['tile', 'poor'].includes(s.phase) && s.turn >= 0; add(s.note.ic, (tile ? U.esc(s.players[s.turn].name) + ' : ' : '') + s.note.t); }
  if (s.res && s.res.rows.length && C.resKey !== s.round) { C.resKey = s.round; const w = s.res.rows.filter(x => x.k === 0); add(GAMES[s.res.id].emoji, w.length === s.res.rows.length ? 'Égalité au mini-jeu' : '<b>' + w.map(x => U.esc(s.players[x.p].name)).join(' et ') + '</b> gagne le mini-jeu'); }
}

/* Télécommande (flèches + OK) : on passe d'un bouton à l'autre, et une fenêtre ouverte garde la sélection pour elle.
   Sans ça, le navigateur fait d'abord défiler les textes longs avant d'atteindre les boutons. */
const Pad = {
  scope() { const m = [...document.querySelectorAll('.modal')].filter(e => !e.classList.contains('hidden') && e.offsetWidth); return m.length ? m[m.length - 1] : document.body; },
  list(sc) { return [...sc.querySelectorAll('button, input, select, textarea, a[href]')].filter(e => { if (e.disabled || e.closest('.tv-main')) return false; const r = e.getBoundingClientRect(); return r.width > 3 && r.height > 3 && getComputedStyle(e).visibility !== 'hidden'; }); },
  main(sc) { const l = this.list(sc); return l.find(e => e.matches('.btn.big')) || l.find(e => e.matches('button')) || l[0]; },
  enter(m) { const e = document.body.classList.contains('tv') && !m.contains(document.activeElement) && this.main(m); if (e) e.focus({ preventScroll: true }); },
  go(dir) {
    const sc = this.scope(), l = this.list(sc), cur = document.activeElement;
    if (!l.includes(cur)) { const e = this.main(sc); if (e) { e.focus(); e.scrollIntoView({ block: 'nearest' }); } return; }
    const a = cur.getBoundingClientRect(), vert = dir === 'ArrowUp' || dir === 'ArrowDown', sg = dir === 'ArrowDown' || dir === 'ArrowRight' ? 1 : -1;
    let best = null, bs = 1e9;
    for (const e of l) {
      if (e === cur) continue;
      const b = e.getBoundingClientRect();
      const main = (vert ? (b.top + b.bottom) - (a.top + a.bottom) : (b.left + b.right) - (a.left + a.right)) / 2 * sg;
      if (main < 4 || (vert ? (sg > 0 ? b.top < a.bottom - a.height / 2 : b.bottom > a.top + a.height / 2) : (sg > 0 ? b.left < a.right - a.width / 2 : b.right > a.left + a.width / 2))) continue;
      const side = vert ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
      if (!vert && side > a.height) continue;
      const d = main + side * 3; if (d < bs) { bs = d; best = e; }
    }
    if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest' }); }
    else if (vert) { const t = sc.querySelector('.up-notes, .rules'); if (t) t.scrollTop += sg * t.clientHeight * 0.6; }   // plus de bouton par là : on fait défiler le texte
  },
};
addEventListener('keydown', e => {
  if (!document.body.classList.contains('tv')) return;
  const f = document.activeElement, txt = f && f.matches('input, textarea');
  if (/^Arrow/.test(e.key)) {
    if (txt && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && f.value) return;     // déplacement dans le texte saisi
    e.preventDefault(); Pad.go(e.key);
  } else if (['Enter', 'Select', 'Accept', 'GamepadA'].includes(e.key) || e.keyCode === 23) {
    if (txt) return;
    e.preventDefault(); if (e.repeat) return;
    if (Pad.list(Pad.scope()).includes(f)) f.click(); else Pad.go('ArrowDown');
  }
}, true);
new MutationObserver(ms => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1 && n.classList.contains('modal')) Pad.enter(n); }).observe(document.body, { childList: true, subtree: true });
