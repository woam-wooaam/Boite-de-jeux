/* La Boîte à Jeux — écrans : accueil, choix du jeu, salon WiFi, partie */
'use strict';

const App = {
  root: document.getElementById('app'),
  back: null,              // action du bouton retour Android
  session: null, view: null, net: null, lobby: null, client: null,
  profile: { name: Store.get('name', ''), avatar: Store.get('avatar', U.choice(AVATARS)) },
};

window.__back = function () {
  document.querySelectorAll('.modal').forEach(m => m.remove());
  if (App.back) { App.back(); return true; }
  return false;
};

function setOrientation(mode) {
  try { if (window.AndroidBridge && AndroidBridge.setOrientation) AndroidBridge.setOrientation(mode); } catch (e) { }
}
window.setOrientation = setOrientation;

function screen(cls, back) {
  setOrientation(App.tv ? 'landscape' : 'portrait');
  document.body.classList.toggle('paper', cls !== 'play');   // menus façon cahier d'écolier
  // même écran redessiné (salon qui se met à jour, option changée…) : on garde la position de défilement
  const same = App._cls === cls, keep = same ? App.root.scrollTop : 0, keepDoc = same && document.scrollingElement ? document.scrollingElement.scrollTop : 0;
  App._cls = cls;
  App.root.innerHTML = '';
  App.back = back || null;
  const s = U.h('div.screen.' + cls);
  App.root.append(s);
  App.root.scrollTop = 0;
  document.body.classList.remove('tour-on');   // décor tournoi : remis par les écrans du tournoi
  if (same && (keep || keepDoc)) requestAnimationFrame(() => { App.root.scrollTop = keep; if (document.scrollingElement) document.scrollingElement.scrollTop = keepDoc; });
  return s;
}

function ask(msg, yes = 'Oui', no = 'Annuler') {
  return new Promise(res => {
    const m = U.h('div.modal', null,
      U.h('p.ask', null, msg),
      U.h('div.row', null,
        U.h('button.btn.ghost', { onclick: () => { m.remove(); res(false); } }, no),
        U.h('button.btn', { onclick: () => { m.remove(); res(true); } }, yes)));
    document.body.append(m);
  });
}

/* Partager l'appli : QR code qui télécharge la dernière version publiée */
function appRepo() { try { return (Bridge && Bridge.getRepo && Bridge.getRepo()) || 'woam-wooaam/Boite-de-jeux'; } catch (e) { return 'woam-wooaam/Boite-de-jeux'; } }
function downloadUrl() { return 'https://github.com/' + appRepo() + '/releases/latest/download/BoiteAJeux.apk'; }
function copyText(t) {
  try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(t).then(() => true, () => false); } catch (e) { }
  const ta = U.h('textarea', { style: { position: 'fixed', opacity: 0 } }); ta.value = t; document.body.append(ta); ta.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch (e) { } ta.remove();
  return Promise.resolve(ok);
}
function shareApp() {
  const url = downloadUrl();
  const qr = U.h('div.share-qr'); try { qr.innerHTML = QR.svg(url, 230); } catch (e) { }
  const m = U.h('div.modal.share-modal', { onclick: e => { if (e.target === m) m.remove(); } },
    U.h('div.share-box', null,
      U.h('h2', null, 'Partager l\'appli'),
      U.h('p', null, 'Scanne ce QR code avec l\'appareil photo d\'un téléphone Android : il télécharge directement la ', U.h('b', null, 'dernière version'), ' de La Boîte à Jeux.'),
      qr,
      U.h('p.share-url', null, url),
      U.h('p.small', null, 'Ensuite, ouvre le fichier téléchargé. Si Android le demande, autorise l\'installation depuis le navigateur.'),
      U.h('div.row', null,
        U.h('button.btn.alt', { onclick: () => copyText(url).then(ok => toast(ok ? 'Lien copié 📋' : 'Copie impossible : recopie le lien affiché')) }, '📋 Copier le lien'),
        U.h('button.btn', { onclick: () => m.remove() }, 'Fermer'))));
  document.body.append(m);
}

function saveProfile() { Store.set('name', App.profile.name); Store.set('avatar', App.profile.avatar); }

function avatarPicker(current, cb) {
  const m = U.h('div.modal', null, U.h('h2', null, 'Choisis ton avatar'),
    U.h('div.av-grid', null, AVATARS.map(a => U.h('button.av-btn' + (a === current ? '.sel' : ''), { onclick: () => { m.remove(); cb(a); Sfx.play('tap'); } }, a))));
  document.body.append(m);
}

/* petites icônes « feutre » des menus */
const MI = {
  cup: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18h3"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.5a9.5 9.5 0 0 1 13 0"/><path d="M8.7 16a5 5 0 0 1 6.6 0"/><circle cx="12" cy="19.5" r="1"/>',
  qr: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3z"/><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20v1M20 14h1"/>',
  door: '<path d="M14 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5"/><path d="M3 12h12"/><path d="M11 8l4 4-4 4"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19"/><path d="M12 2.5c3 3 4.2 6.2 4.2 9.5s-1.2 6.5-4.2 9.5c-3-3-4.2-6.2-4.2-9.5s1.2-6.5 4.2-9.5z"/>',
  son: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a8 8 0 0 1 0 11"/>',
  mute: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>',
  duel: '<path d="M4 20l9-9M13 11l2-2 3 3-2 2zM6 4l2 2M20 20l-9-9M11 11l-2-2-3 3 2 2zM18 4l-2 2"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-1 1.4-2.1-.7-1.2.1-2.9 1.6-2.9H17a4 4 0 0 0 4-4c0-5-4-9-9-9z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
};

/* Fond des parties, au choix */
const BGS = [['violet', 'Violet'], ['confettis', 'Confettis'], ['ciel', 'Ciel'], ['bonbons', 'Bonbons'], ['memphis', 'Memphis'], ['arcade', 'Arcade'], ['espace', 'Espace']];
function applyBg() { const b = Store.get('bg', 'violet'); document.body.dataset.bg = BGS.some(x => x[0] === b) ? b : 'violet'; }
function bgPicker() {
  const cur = Store.get('bg', 'violet');
  const m = U.h('div.modal', null, U.h('h2', null, 'Fond des parties'),
    U.h('div.bg-grid', null, BGS.map(([k, n]) => U.h('button.bg-btn' + (k === cur ? '.sel' : ''), { 'aria-label': 'Fond ' + n, onclick: () => { Store.set('bg', k); applyBg(); Sfx.play('tap'); m.remove(); } },
      U.h('span.bgp', { 'data-bg': k }), U.h('span', null, n)))),
    U.h('button.btn', { onclick: () => m.remove() }, 'Fermer'));
  document.body.append(m);
}
applyBg();
function mIcon(k, size, col) {
  const sp = document.createElement('span'); sp.className = 'mico';
  sp.innerHTML = '<svg width="' + (size || 30) + '" height="' + (size || 30) + '" viewBox="0 0 24 24" fill="none" stroke="' + (col || 'currentColor') + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + MI[k] + '</svg>';
  return sp;
}
function header(title, onBack, gameId) {
  return U.h('div.top', null,
    onBack ? U.h('button.icon-btn.back', { onclick: onBack, 'aria-label': 'Retour' }, mIcon('back', 26)) : U.h('span'),
    U.h('h1', null, gameId && window.ICONS ? ICONS.el(gameId, 34) : null, title), U.h('span'));
}

/* ======================= MISES À JOUR (GitHub) ======================= */
const Updater = {
  ready: false,   // une version des jeux est téléchargée et attend
  info: null, manual: false, modal: null, last: 0, timer: 0, GAP: 60000,
  version() { try { return Bridge && Bridge.getVersion ? Bridge.getVersion() : null; } catch (e) { return null; } },
  check(manual) {
    if (!Bridge || !Bridge.checkUpdate) return;
    if (manual) this.manual = true;
    this.last = Date.now(); clearTimeout(this.timer);
    if (manual) toast('Recherche de mise à jour…');
    Bridge.checkUpdate();
  },
  // à chaque arrivée au menu : au plus une demande par minute (GitHub limite à 60 par heure), sinon on attend la fin de la minute
  auto() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => { if (App._cls === 'home' && !document.querySelector('.up-modal') && !document.hidden) this.check(false); }, Math.max(800, this.last + this.GAP - Date.now()));
  },
  // bandeau de l'accueil : « prête » (jeux seuls, rien à installer) ou mise à jour classique
  banner() {
    const b = document.querySelector('.up-banner'); if (!b || !this.info) return;
    b.innerHTML = ''; b.classList.remove('hidden'); b.classList.toggle('prete', this.ready);
    if (this.ready) b.append('✨ Version ' + this.info.latest + ' prête', U.h('b', null, 'Relancer')); else b.append('🎁 Nouvelle version disponible !', U.h('b', null, 'Mettre à jour'));
  },
  tap() { if (this.ready) this.apply(); else this.open(); },
  apply() { if (!Bridge || !Bridge.applyWeb) return; Sauvegarde.save(); toast('Nouvelle version…'); setTimeout(() => Bridge.applyWeb(), 150); },
  // retour sur l'appli, au menu, sans rien en cours : on passe à la nouvelle version tout seul
  idle() { return this.ready && App._cls === 'home' && !App.session && !Online.room && !document.querySelector('.modal'); },
  notes(txt) { return String(txt || '').split('\n').filter(l => !/^\s*(Co-Authored-By|Claude-Session|Signed-off-by)\s*:/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim(); },
  // nouveautés de la version en cours, gardées au moment du téléchargement
  news() {
    const n = Store.get('nouv', {}), m = U.h('div.modal.up-modal', null, U.h('div.up-box', null, U.h('div.up-gift', null, '✨'), U.h('h2', null, 'Version ' + n.v), U.h('div.up-notes', { text: this.notes(n.notes) }), U.h('button.btn.big', { onclick: () => m.remove() }, 'OK')));
    document.body.append(m);
  },
  open() {
    const r = this.info; if (!r) return;
    document.querySelectorAll('.modal').forEach(m => m.remove());
    const bar = U.h('div.up-bar', null, U.h('i'));
    const msg = U.h('p.up-msg');
    const go = U.h('button.btn.big', { onclick: () => { go.disabled = true; bar.classList.add('on'); msg.textContent = 'Téléchargement…'; Bridge.downloadUpdate(); } }, '⬇️ Mettre à jour');
    const notes = this.notes(r.notes);
    const m = this.modal = U.h('div.modal.up-modal', null, U.h('div.up-box', null,
      U.h('div.up-gift', null, '🎁'),
      U.h('h2', null, 'Version ' + r.latest + ' disponible'),
      U.h('p.up-cur', null, 'Tu as la version ' + r.current + (r.size ? ' · ' + (r.size >= 1048576 ? (r.size / 1048576).toFixed(1) + ' Mo' : Math.round(r.size / 1024) + ' Ko') : '')),
      notes ? U.h('div.up-notes', { text: notes }) : null,
      bar, msg, go,
      U.h('button.btn.ghost', { onclick: () => { m.remove(); this.modal = null; } }, 'Plus tard')));
    m._go = go; m._bar = bar; m._msg = msg;
    document.body.append(m);
  },
};
window.__onUpdate = (json) => {
  let r; try { r = JSON.parse(json); } catch (e) { return; }
  const manual = Updater.manual; Updater.manual = false;
  if (r.error) { if (manual) toast('Mise à jour : ' + r.error, 3500); return; }
  if (r.available && r.quick && Bridge.fetchWeb) {   // seuls les jeux ont changé : téléchargés en silence
    Updater.info = r; Updater.wanted = manual;
    if (r.ready) window.__onWebUpdate('{"state":"ready"}'); else { if (manual) toast('Version ' + r.latest + ' : téléchargement…', 3000); Bridge.fetchWeb(); }
  }
  else if (r.available) { Updater.info = r; Updater.ready = false; Updater.banner(); if (manual) Updater.open(); }
  else if (manual) toast('Tu as la dernière version (' + r.current + ') ✅');
};
// jeux téléchargés (ready), installation classique nécessaire (full), ou échec (error : la voie classique reste proposée)
window.__onWebUpdate = (json) => {
  let r; try { r = JSON.parse(json); } catch (e) { return; }
  const i = Updater.info, manual = Updater.wanted; if (!i) return;
  if (r.code && r.code !== i.latestCode) return Bridge.fetchWeb();   // une version plus récente est sortie entre-temps
  Updater.wanted = false;
  Updater.ready = r.state === 'ready';
  if (Updater.ready) { Store.set('nouv', { v: i.latest, notes: String(i.notes || '').slice(0, 6000) }); if (manual) toast('Version ' + i.latest + ' prête ✨'); if (App.tv && App._cls === 'tvhub') Updater.apply(); }
  Updater.banner(); if (manual && !Updater.ready) Updater.open();
};
window.__onUpdateProgress = (pct) => {
  const m = Updater.modal; if (!m) return;
  m._bar.firstChild.style.width = Math.max(3, pct) + '%';
  m._msg.textContent = 'Téléchargement… ' + (pct >= 0 ? pct + ' %' : '');
};
window.__onUpdateState = (json) => {
  let r; try { r = JSON.parse(json); } catch (e) { return; }
  const m = Updater.modal;
  if (!m) { toast(r.msg, 4000); return; }
  m._msg.textContent = r.msg;
  if (r.state === 'error' || r.state === 'permission') { m._go.disabled = false; m._bar.classList.remove('on'); if (App.tv) m._go.focus(); }
  if (r.state === 'installing') m._bar.firstChild.style.width = '100%';
};

// l'appli revient au premier plan sur le menu : on vérifie aussi
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if (Updater.idle()) Updater.apply(); else if (App._cls === 'home') Updater.auto(); });

/* ======================= FACE À FACE ======================= */
function duelsScreen(filter) {
  const s = screen('duels', home);
  s.append(header('Face à face', home));
  const db = H2H.all(), nm = H2H.names();
  const ids = Object.keys(db).sort((a, b) => db[b].last - db[a].last);
  if (!ids.length) {
    s.append(U.h('div.note.h2h-empty', null, 'Pas encore de duel ! Dès que deux joueurs (pas des robots) finissent une partie ensemble, leur score s\'écrit ici.'));
    return;
  }
  const who = k => nm[k] || { n: k, a: '🙂' };
  // joueurs, du plus actif au moins actif
  const count = {};
  ids.forEach(id => id.split('|').forEach(k => { count[k] = (count[k] || 0) + db[id].t[3]; }));
  const players = Object.keys(count).sort((a, b) => count[b] - count[a]);
  if (filter && !count[filter]) filter = null;
  s.append(U.h('div.h2h-filter', null,
    U.h('button.h2h-f' + (filter ? '' : '.sel'), { onclick: () => duelsScreen(null) }, 'Tous'),
    players.map(k => U.h('button.h2h-f' + (filter === k ? '.sel' : ''), { onclick: () => { Sfx.play('tap'); duelsScreen(k); } }, who(k).a + ' ' + who(k).n))));
  const list = U.h('div.h2h-list');
  ids.forEach(id => {
    let [k1, k2] = id.split('|');
    if (filter && k1 !== filter && k2 !== filter) return;
    if (filter === k2) [k1, k2] = [k2, k1];
    const t = H2H.pair(k1, k2), A = who(k1), B = who(k2), d = db[id];
    const dec = t[0] + t[1] + t[2];
    const det = U.h('div.h2h-det.hidden', null,
      Object.keys(d.g).sort((a, b) => d.g[b][3] - d.g[a][3]).map(g => {
        const r = k1 < k2 ? d.g[g] : [d.g[g][1], d.g[g][0], d.g[g][2], d.g[g][3]], G = GAMES[g];
        return U.h('div.h2h-g', null, U.h('span', null, (G ? G.emoji + ' ' + G.name : g)),
          U.h('b', null, r[0] + ' – ' + r[1]), U.h('small', null, r[2] ? r[2] + (r[2] > 1 ? ' nuls' : ' nul') : ''));
      }));
    const lead = t[0] > t[1] ? 'l' : t[1] > t[0] ? 'r' : '';
    list.append(U.h('button.h2h-card', { onclick: () => { Sfx.play('tap'); det.classList.toggle('hidden'); } },
      U.h('div.h2h-top', null,
        U.h('span.h2h-p' + (lead === 'l' ? '.lead' : ''), null, U.h('span.h2h-av', null, A.a), U.h('span.h2h-n', null, A.n)),
        U.h('span.h2h-sc', null, U.h('b.l', null, String(t[0])), ' – ', U.h('b.r', null, String(t[1]))),
        U.h('span.h2h-p.r' + (lead === 'r' ? '.lead' : ''), null, U.h('span.h2h-av', null, B.a), U.h('span.h2h-n', null, B.n))),
      U.h('div.h2h-bar', null,
        U.h('i.l', { style: { flexGrow: dec ? t[0] : 1 } }), t[2] ? U.h('i.d', { style: { flexGrow: t[2] } }) : null, U.h('i.r', { style: { flexGrow: dec ? t[1] : 1 } })),
      U.h('div.h2h-sub', null, t[3] + (t[3] > 1 ? ' parties ensemble' : ' partie ensemble') + (t[2] ? ' · ' + t[2] + (t[2] > 1 ? ' nuls' : ' nul') : '') + ' · touche pour le détail'),
      det));
  });
  s.append(list);
  s.append(U.h('button.link.h2h-reset', { onclick: async () => {
    if (await ask('Effacer tous les scores des face à face sur ce téléphone ?', 'Effacer')) { Store.set('h2h', {}); Store.set('h2hNames', {}); duelsScreen(); }
  } }, 'Effacer les statistiques'));
}

/* ======================= ACCUEIL ======================= */
function home() {
  // en ligne dès l'ouverture de l'appli (réglable dans le bloc « Amis en ligne »)
  stopAll(); Presence.start();
  const s = screen('home');
  const nameIn = U.h('input.name-in', { value: App.profile.name, placeholder: 'Ton prénom', maxlength: 14 });
  nameIn.addEventListener('input', () => { App.profile.name = nameIn.value.trim(); saveProfile(); });
  nameIn.addEventListener('change', () => Presence.hi());
  const avBtn = U.h('button.av-big', { onclick: () => avatarPicker(App.profile.avatar, a => { App.profile.avatar = a; avBtn.textContent = a; saveProfile(); Presence.hi(); }) }, App.profile.avatar);
  const needName = () => { if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); nameIn.value = App.profile.name; saveProfile(); Presence.hi(); } };

  const snd = Store.get('sound', true);
  const sndBtn = U.h('button.icon-btn.small', { 'aria-label': 'Son', onclick: () => { const v = !Store.get('sound', true); Store.set('sound', v); sndBtn.innerHTML = ''; sndBtn.append(mIcon(v ? 'son' : 'mute', 26)); } }, mIcon(snd ? 'son' : 'mute', 26));
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const d = new Date(), today = JOURS[d.getDay()] + ' ' + d.getDate() + ' ' + MOIS[d.getMonth()];
  const underline = U.h('span.logo-line'); underline.innerHTML = '<svg width="200" height="14" viewBox="0 0 200 14" aria-hidden="true"><path d="M3 9c30-6 62-6 95-2s64 4 99-3" fill="none" stroke="#e0413a" stroke-width="3" stroke-linecap="round"/></svg>';

  s.append(
    U.h('div.logo', null,
      U.h('div.logo-date', null, today),
      U.h('div.logo-t', null, 'La Boîte', U.h('br'), 'à Jeux'),
      underline,
      U.h('div.logo-sub', null, U.h('mark', null, GAME_ORDER.length + ' jeux'), ' pour jouer de 1 à 4')),
    U.h('div.profile', null, avBtn, nameIn, U.h('button.icon-btn.small', { 'aria-label': 'Fond des parties', onclick: () => { Sfx.play('tap'); bgPicker(); } }, mIcon('palette', 26)), sndBtn),
    ...(Presence.can() ? [U.h('div.home-friends')] : []),
    U.h('button.menu-btn.c1', { onclick: () => { needName(); Sfx.play('tap'); pickGame(); } },
      U.h('span.mi', null, mIcon('phone', 32)), U.h('span', null, U.h('b', null, 'Jouer sur ce téléphone'), U.h('small', null, 'seul contre des robots ou à plusieurs'))),
    U.h('button.menu-btn.c2', { onclick: () => { needName(); Sfx.play('tap'); wifiHub(); } },
      U.h('span.mi', null, mIcon('wifi', 32)), U.h('span', null, U.h('b', null, 'Jouer en WiFi'), U.h('small', null, 'chacun son téléphone, dans la même maison'))),
    U.h('button.menu-btn.c5', { onclick: () => { needName(); Sfx.play('tap'); onlineHub(); } },
      U.h('span.mi', null, mIcon('globe', 32)), U.h('span', null, U.h('b', null, 'Jouer en ligne'), U.h('small', null, 'en 4G ou de loin, avec un code ou une invitation'))),
    U.h('button.share-btn.duel-btn', { onclick: () => { Sfx.play('tap'); duelsScreen(); } }, mIcon('duel', 26), U.h('span', null, 'Face à face', U.h('small', null, 'qui a gagné le plus contre qui'))),
    U.h('button.share-btn', { onclick: () => { Sfx.play('tap'); tvHub('stop'); } }, U.h('span.tv-ic', null, '📺'), U.h('span', null, 'Écran télé', U.h('small', null, 'cet appareil affiche la partie en grand'))),
    U.h('button.share-btn', { onclick: () => { Sfx.play('tap'); shareApp(); } }, mIcon('qr', 26), U.h('span', null, 'Partager l\'appli', U.h('small', null, 'QR code de téléchargement'))));

  // WebView trop ancienne (Android 7 non mis à jour) : prévenir
  let modern = true;
  try { modern = CSS.supports('aspect-ratio', '1') && CSS.supports('color', 'color-mix(in srgb, red 50%, blue)'); } catch (e) { modern = false; }
  if (!modern) s.insertBefore(U.h('div.note', null, '⚠️ L\'affichage de ton téléphone est ancien : mets à jour « Android System WebView » (ou Chrome) depuis le Play Store pour que tous les jeux s\'affichent bien.'), s.querySelector('.profile'));

  const ver = Updater.version();
  if (ver) {
    s.insertBefore(U.h('button.up-banner.hidden', { onclick: () => Updater.tap() }), s.querySelector('.profile'));
    Updater.banner();
    s.append(U.h('div.version', null, 'Version ' + ver + ' · ', Store.get('nouv', {}).v === ver ? U.h('button.link', { onclick: () => Updater.news() }, 'Nouveautés') : null, Store.get('nouv', {}).v === ver ? ' · ' : null,
      U.h('button.link', { onclick: () => Updater.check(true) }, 'Vérifier les mises à jour')));
    if (Perms.can()) s.append(U.h('div.version', null, U.h('button.link', { onclick: () => { Sfx.play('tap'); Perms.screen(); } }, 'Autorisations de l\'appli')));
    Updater.auto();
  }

  if (Compte.can()) {
    const lab = () => Compte.on() ? 'Comptage des joueurs : oui' : 'Comptage des joueurs : non';
    const cb = U.h('button.link', { onclick: async () => {
      const on = Compte.on();
      const ok = await ask(on ? 'L\'appli envoie le nombre de parties et de joueurs et les jeux lancés, avec un numéro au hasard. Ni prénom, ni position. Arrêter ?' : 'Compter à nouveau les parties, sans prénom ni position ?', on ? 'Arrêter' : 'Compter', 'Fermer');
      if (ok) { Compte.set(!on); cb.textContent = lab(); }
    } }, lab());
    s.append(U.h('div.version', null, cb)); Compte.soon(3000);
  }

  fillHomeFriends();

  // Jeu web servi par le relais en ligne (iPhone, PC…) : le mode en ligne en premier
  if (!Bridge && location.protocol === 'https:') { const ob = s.querySelector('.menu-btn.c5'); if (ob) s.insertBefore(ob, s.querySelector('.menu-btn')); }

  // Page servie par un hôte (invité sans l'app) : on propose directement de rejoindre
  if (!Bridge && location.protocol.startsWith('http') && location.port && +location.port >= NET_PORT && +location.port < NET_PORT + 20) {
    s.insertBefore(U.h('button.menu-btn.c4', { onclick: () => { needName(); connectTo(location.host); } },
      U.h('span.mi', null, mIcon('bolt', 32)), U.h('span', null, U.h('b', null, 'Rejoindre ce salon'), U.h('small', null, location.host))), s.querySelector('.menu-btn'));
  }
}

/* Jouer en WiFi : créer ou rejoindre un salon (chacun sur son téléphone, même réseau) */
function wifiHub() {
  stopAll();
  const s = screen('wifi-hub', home);
  s.append(header('Jouer en WiFi', home),
    U.h('p.tagline', null, 'Chacun joue sur son téléphone. Tout le monde doit être sur le même WiFi (ou sur le partage de connexion de celui qui crée le salon).'),
    U.h('button.menu-btn.c2', { onclick: () => { Sfx.play('tap'); createRoom(); } },
      U.h('span.mi', null, mIcon('wifi', 32)), U.h('span', null, U.h('b', null, 'Créer un salon'), U.h('small', null, 'tu choisis les jeux, les autres te rejoignent'))),
    U.h('button.menu-btn.c3', { onclick: () => { Sfx.play('tap'); joinRoom(); } },
      U.h('span.mi', null, mIcon('door', 32)), U.h('span', null, U.h('b', null, 'Rejoindre un salon'), U.h('small', null, 'le salon apparaît tout seul dans la liste'))),
    U.h('p.note', null, '🏆 Une fois dans le salon, celui qui l\'a créé peut aussi organiser un tournoi.'));
}

function stopAll(keepOnline) {
  if (App.session) { App.session.stop(); App.session = null; }
  App.view = null;
  if (App.net) { App.net.close(); App.net = null; }
  if (App.client) { App.client.close(); App.client = null; }
  if (App.lobby && !App.lobby.online && Bridge && Bridge.stopHost) { try { Bridge.stopHost(); } catch (e) { } }
  try { if (Bridge && Bridge.useWifi) Bridge.useWifi(false); } catch (e) { }
  if (App.lobby && App.lobby.awayT) Object.values(App.lobby.awayT).forEach(clearTimeout);
  App.lobby = null;
  App.hostAway = false;
  Discovery.stop();
  if (!keepOnline) { if (Presence.on()) Online.leaveRoom(); else Online.stop(); }
  netBanner();
}

/* ======================= CHOIX DU JEU (un appareil) ======================= */
function gameCard(id, onclick, selected, extra) {
  const g = GAMES[id], x = extra || {};
  const seats = '1–' + g.seats.max;
  return U.h('button.game-card' + (selected ? '.sel' : '') + (x.chosen ? '.chosen' : '') + (x.disabled ? '.off' : ''), { style: { '--gc': g.color }, onclick, disabled: x.disabled },
    window.SCENES && SCENES.has(id) ? U.h('span.ge.sc', null, SCENES.el(id)) : U.h('span.ge', null, ICONS.el(id, 52)), U.h('span.gn', null, g.name), U.h('span.gt', null, g.tag),
    U.h('span.gp', null, x.disabled ? g.seats.max + ' max' : (g.seats.max === 1 ? '1 joueur' : (g.seats.min === g.seats.max ? g.seats.max + ' joueurs' : seats + ' joueurs'))),
    x.voters && x.voters.length ? U.h('span.gv', null, x.voters.map(v => U.h('i', { style: { '--pc': v.color } }, v.avatar))) : null,
    x.chosen ? U.h('span.gch', null, '🎯') : null);
}

/* ---------- Rangement du menu des jeux ---------- */
const FAMILIES = [
  ['capteurs', '📱 Avec le téléphone', 'téléphone', ['laby', 'front', 'poulet', 'duel', 'patate', 'couleurs', 'statue', 'coffre']],
  ['fete', '🎉 Ambiance', 'ambiance', ['petitbac', 'dessine', 'quiz', 'exagere', 'simon', 'buzzer', 'dobble']],
  ['action', '🏃 Action', 'action', ['course', 'quatre', 'bombes', 'brique', 'toupies', 'hockey', 'gravity', 'snake', 'peinture', 'cuisine', 'taupe', 'corde', 'tourinf', 'golf']],
  ['plateau', '🧠 Plateau et stratégie', 'plateau', ['jam', 'morpion', 'puissance4', 'othello', 'dames', 'chinoises', 'halma', 'quoridor', 'bataille', 'pointillo', 'points']],
  ['mots', '🔤 Mots et calcul', 'mots', ['motmystere', 'mots', 'pendu', 'calcul']],
  ['des', '🎲 Dés et cartes', 'dés & cartes', ['yams', 'chevaux', 'echelles', 'pirates', 'rami', 'colorama', 'trios', 'memory', 'mastermind']],
];
const NEW_GAMES = ['pirates', 'quatre', 'rami', 'poulet', 'couleurs', 'front', 'patate', 'laby', 'duel', 'statue', 'coffre', 'jam', 'course', 'simon', 'brique', 'bombes', 'motmystere', 'tourinf', 'petitbac', 'dessine'];   // badge « Nouveau » tant qu'on n'y a pas joué
function familyOf(id) { const f = FAMILIES.find(F => F[3].includes(id)); return f ? f[0] : 'autres'; }
function gamesOf(fam) {
  if (fam === 'autres') return GAME_ORDER.filter(id => familyOf(id) === 'autres');
  const f = FAMILIES.find(F => F[0] === fam); return f ? f[3].filter(id => GAMES[id]) : [];
}
// jeux joués récemment (le plus récent d'abord)
function noteRecent(id) {
  const r = Store.get('recent', []).filter(x => x !== id); r.unshift(id); Store.set('recent', r.slice(0, 8));
  const p = Store.get('played', []); if (!p.includes(id)) { p.push(id); Store.set('played', p); }
}
function isFav(id) { return Store.get('favs', []).includes(id); }
function toggleFav(id) { const f = Store.get('favs', []); const i = f.indexOf(id); if (i >= 0) f.splice(i, 1); else f.push(id); Store.set('favs', f); }

// le grand jeu de plateau : un gros bouton à part, au-dessus des mini-jeux
function aventureBtn(onclick, x) {
  const g = GAMES.aventure; x = x || {};
  return U.h('button.pick-tour.pick-av' + (x.sel ? '.sel' : ''), { onclick },
    U.h('span.pt-i', null, g.emoji),
    U.h('span.pt-t', null, U.h('b', null, g.name), U.h('small', null, 'le grand jeu de plateau en 3D, de 2 à 4 joueurs')),
    x.voters && x.voters.length ? U.h('span.gv', null, x.voters.map(v => U.h('i', { style: { '--pc': v.color } }, v.avatar))) : null,
    U.h('span.pt-go', null, x.chosen ? '🎯' : '›'));
}

/* ---------- La Course aux étoiles : sauvegarde et reprise ----------
   Une sauvegarde pour ce téléphone (« local »), une pour les salons WiFi et en ligne (« salon »). */
const AvSave = {
  get(kind) { const v = Store.get('avSave_' + kind, null); return v && v.s && v.s.pl && v.s.players ? v : null; },
  clear(kind) { Store.set('avSave_' + kind, null); },
  // appelé à chaque nouvel état : on note la partie au début de chaque tour de joueur, on l'efface à la fin
  note(kind, ses, st) {
    if (ses.gameId !== 'aventure' || st.$rules) return;
    if (st.over) { if (ses.savedKey !== 'fin') { ses.savedKey = 'fin'; this.clear(kind); } return; }
    const k = GAMES.aventure.saveKey(st); if (!k || k === ses.savedKey) return;
    ses.savedKey = k; Store.set('avSave_' + kind, { at: Date.now(), opts: ses.opts, players: ses.origins || ses.players.map(p => ({ name: p.name, avatar: p.avatar, bot: p.bot })), s: st });
  },
  when(t) { const h = (Date.now() - t) / 36e5; return h < 1 ? 'il y a moins d\'une heure' : h < 24 ? 'il y a ' + Math.floor(h) + ' h' : 'il y a ' + Math.floor(h / 24) + ' jour' + (h >= 48 ? 's' : ''); },
  // « Reprendre » ou « Nouvelle partie »
  prompt(v, onResume, onNew) {
    const m = U.h('div.modal.av-resume', null, U.h('h2', null, '⭐ Partie en cours'),
      U.h('p', null, 'Tour ' + v.s.round + ' sur ' + v.s.rounds + ', ' + this.when(v.at)),
      U.h('div.av-rl', null, v.s.players.map((p, i) => U.h('div', null, U.h('span', null, p.avatar + ' ' + p.name), U.h('b', null, '⭐' + v.s.pl[i].stars + ' 🪙' + v.s.pl[i].coins)))),
      U.h('button.btn.big', { onclick: () => { m.remove(); onResume(); } }, '▶ Reprendre'),
      U.h('button.btn.alt', { onclick: () => { m.remove(); onNew(); } }, 'Nouvelle partie'),
      U.h('button.btn.ghost', { onclick: () => m.remove() }, 'Annuler'));
    document.body.append(m);
  },
};
function openAventure() {
  const v = AvSave.get('local');
  if (v) AvSave.prompt(v, () => playLocal('aventure', v.players, v.opts, v.s), () => setupLocal('aventure')); else setupLocal('aventure');
}

function pickGame() {
  stopAll();
  const s = screen('pick', home);
  const body = U.h('div.pick-body');
  const tabs = U.h('div.cat-tabs'), nrow = U.h('div.pick-n');
  const TABS = [['tous', 'tous'], ['favs', '★ favoris'], ...FAMILIES.map(F => [F[0], F[2]])];
  if (GAME_ORDER.some(id => familyOf(id) === 'autres')) TABS.push(['autres', 'autres']);
  let cat = Store.get('pickCat2', 'tous'); if (!TABS.some(t => t[0] === cat)) cat = 'tous';
  let n = Store.get('pickN', 0);
  const fits = id => !n || GAMES[id].seats.max >= n;
  // une carte + son étoile « favori »
  const card = (id, k) => {
    const played = Store.get('played', []);
    const c = gameCard(id, () => { Sfx.play('tap'); setupLocal(id); });
    c.style.setProperty('--rot', ((k * 37) % 5 - 2) * 0.6 + 'deg');
    if (NEW_GAMES.includes(id) && !played.includes(id)) c.append(U.h('span.gnew', null, 'Nouveau'));
    const fav = isFav(id);
    const star = U.h('button.gfav' + (fav ? '.on' : ''), { 'aria-label': fav ? 'Retirer des favoris' : 'Ajouter aux favoris', onclick: e => { e.stopPropagation(); toggleFav(id); Sfx.play('tap'); draw(); } }, fav ? '★' : '☆');
    return U.h('div.gwrap' + (fav ? '.fav' : ''), null, c, star);
  };
  const favs = () => Store.get('favs', []).filter(id => GAMES[id]), favHelp = () => U.h('p.fav-none', null, 'Touche l\'étoile ', U.h('b', null, '☆'), ' d\'un jeu pour le retrouver ici.');
  const shelf = (title, ids, note, cls) => {
    ids = ids.filter(id => GAMES[id] && fits(id));
    if (!ids.length) return null;
    const row = U.h('div.shelf-row', null, ids.map((id, k) => card(id, k)));
    return U.h('section.shelf' + (cls || ''), { 'data-t': title }, U.h('h3.shelf-t', null, title, U.h('small', null, ' ' + (note || ids.length))), row);
  };
  const draw = () => {
    Store.set('pickCat2', cat); Store.set('pickN', n);
    tabs.innerHTML = '';
    TABS.forEach(([c, l]) => tabs.append(U.h('button' + (c === cat ? '.on' : '') + (c === 'favs' ? '.t-fav' : ''), { onclick: () => { cat = c; Sfx.play('tap'); draw(); } }, c === 'favs' && favs().length ? l + ' ' + favs().length : l)));
    nrow.innerHTML = '';
    nrow.append(U.h('span.pick-nl', null, 'Joueurs :'),
      ...[0, 1, 2, 3, 4].map(k => U.h('button' + (n === k ? '.on' : ''), { onclick: () => { n = k; Sfx.play('tap'); draw(); } }, k ? String(k) : 'tous')));
    const keepX = {}; body.querySelectorAll('.shelf').forEach(x => { keepX[x.dataset.t] = x.querySelector('.shelf-row').scrollLeft; });
    body.innerHTML = '';
    if (cat === 'tous') {
      const played = Store.get('played', []);
      [shelf('⭐ Mes favoris', favs(), '', '.sh-fav'),
       shelf('🕘 Récents', Store.get('recent', []), ' '),
       shelf('🆕 Nouveaux', NEW_GAMES.filter(id => !played.includes(id)), ' '),
       ...FAMILIES.map(F => shelf(F[1], F[3])),
       shelf('Autres', gamesOf('autres'))].forEach(x => { if (x) body.append(x); });
      body.querySelectorAll('.shelf').forEach(x => { if (keepX[x.dataset.t]) x.querySelector('.shelf-row').scrollLeft = keepX[x.dataset.t]; });
    } else if (cat === 'favs') {
      const all = favs(), ids = all.filter(fits);
      body.append(ids.length ? U.h('div.game-grid', null, ids.map((id, k) => card(id, k))) : all.length ? U.h('p.note', null, 'Aucun de tes favoris ne se joue à ' + n + '.') : favHelp());
    } else {
      const ids = gamesOf(cat).filter(fits);
      body.append(ids.length ? U.h('div.game-grid', null, ids.map((id, k) => card(id, k))) : U.h('p.note', null, 'Aucun jeu de cette famille ne se joue à ' + n + '.'));
    }
    if (!body.childNodes.length) body.append(U.h('p.note', null, 'Aucun jeu pour ' + n + ' joueurs.'));
  };
  const inTour = Store.get('tour', null);
  const tourBtn = U.h('button.pick-tour', { onclick: () => { Sfx.play('tap'); tourSetup(); } },
    U.h('span.pt-i', null, mIcon('cup', 30)),
    U.h('span.pt-t', null, U.h('b', null, inTour ? 'Reprendre le tournoi' : 'Organiser un tournoi'), U.h('small', null, 'plusieurs jeux à la suite, un classement général')),
    U.h('span.pt-go', null, '›'));
  s.append(header('Choisis un jeu', home), aventureBtn(() => { Sfx.play('tap'); openAventure(); }), tourBtn, nrow, tabs, body);
  draw();
}

function optionsBlock(g, opts, onChange, readOnly) {
  if (!g.options || !g.options.length) return null;
  return U.h('div.opts', null, g.options.map(o => {
    if (opts[o.key] == null) opts[o.key] = o.def;
    if (o.when && opts[o.when[0]] !== o.when[1]) return null;   // réglage propre à un mode
    return U.h('div.opt', null, U.h('label', null, o.label),
      U.h('div.seg', null, o.choices.map(([v, l]) =>
        U.h('button.seg-b' + (opts[o.key] === v ? '.on' : ''), { disabled: readOnly && opts[o.key] !== v, onclick: () => { if (readOnly) return; opts[o.key] = v; Sfx.play('tap'); onChange(); } }, l))));
  }));
}

function setupLocal(id) {
  if (id === 'mots' && window.loadMots) window.loadMots();   // dictionnaire chargé à l'avance
  if (id === 'quiz' && window.loadQuiz) window.loadQuiz();
  if (id === 'exagere' && window.loadExagere) window.loadExagere();
  const g = GAMES[id];
  const saved = Store.get('setup_' + id, null);
  const st = saved || { humans: 1, bots: Math.max(0, g.seats.min - 1), opts: {} };
  const names = Store.get('localNames', []);
  const avs = Store.get('localAvatars', []);
  names[0] = App.profile.name; avs[0] = App.profile.avatar;
  for (let i = 1; i < 4; i++) { if (!names[i]) names[i] = 'Joueur ' + (i + 1); if (!avs[i]) avs[i] = AVATARS[(AVATARS.indexOf(avs[0]) + i * 3) % AVATARS.length]; }

  const fix = () => {
    st.humans = U.clamp(st.humans, 1, g.seats.max);
    st.bots = U.clamp(st.bots, 0, g.seats.max - st.humans);
    if (st.humans + st.bots < g.seats.min) st.bots = g.seats.min - st.humans;
  };
  fix();
  const s = screen('setup', pickGame);
  const draw = () => {
    fix();
    s.innerHTML = '';
    s.append(header(g.name, pickGame, id));
    s.append(U.h('p.tagline', null, g.tag));
    s.append(U.h('div.opt', null, U.h('label', null, 'Joueurs'),
      U.h('div.seg', null, U.range(4).map(i => U.h('button.seg-b' + (st.humans === i + 1 ? '.on' : ''), {
        disabled: i + 1 > g.seats.max, onclick: () => { st.humans = i + 1; Sfx.play('tap'); draw(); }
      }, String(i + 1))))));
    const maxBots = g.seats.max - st.humans;
    s.append(U.h('div.opt', null, U.h('label', null, 'Robots'),
      U.h('div.seg', null, U.range(4).map(i => U.h('button.seg-b' + (st.bots === i ? '.on' : ''), {
        disabled: i > maxBots || st.humans + i < g.seats.min, onclick: () => { st.bots = i; Sfx.play('tap'); draw(); }
      }, String(i))))));
    if (g.seats.max < 4) s.append(U.h('p.note', null, 'Ce jeu se joue à ' + g.seats.max + ' maximum.'));
    const plist = U.h('div.plist');
    for (let i = 0; i < st.humans; i++) {
      const inp = U.h('input', { value: names[i], maxlength: 14 });
      inp.addEventListener('input', () => { names[i] = inp.value; if (i === 0) { App.profile.name = inp.value; saveProfile(); } });
      const ab = U.h('button.av-small', { onclick: () => avatarPicker(avs[i], a => { avs[i] = a; ab.textContent = a; if (i === 0) { App.profile.avatar = a; saveProfile(); } }) }, avs[i]);
      plist.append(U.h('div.prow', { style: { '--pc': PCOLORS[i] } }, ab, inp));
    }
    for (let i = 0; i < st.bots; i++) {
      const k = st.humans + i;
      plist.append(U.h('div.prow.bot', { style: { '--pc': PCOLORS[k] } }, U.h('span.av-small', null, '🤖'), U.h('span.bn', null, BOT_NAMES[i])));
    }
    s.append(plist);
    const ob = optionsBlock(g, st.opts, draw);
    if (ob) s.append(ob);
    s.append(U.h('button.btn.big.play', {
      onclick: () => {
        Store.set('setup_' + id, st); Store.set('localNames', names); Store.set('localAvatars', avs);
        const players = [];
        for (let i = 0; i < st.humans; i++) players.push({ name: (names[i] || 'Joueur ' + (i + 1)).trim() || 'Joueur ' + (i + 1), avatar: avs[i], bot: false });
        for (let i = 0; i < st.bots; i++) players.push({ name: BOT_NAMES[i], avatar: '🤖', bot: true });
        Sfx.play('go');
        playLocal(id, players, st.opts);
      }
    }, 'C\'est parti !'));
  };
  draw();
}

function playLocal(id, players, opts, saved) {
  stopAll(); noteRecent(id);
  screen('play');
  const back = async () => { if (await ask(id === 'aventure' ? 'Quitter la partie ? Elle est sauvegardée : tu pourras la reprendre.' : 'Quitter la partie ?', 'Quitter')) { stopAll(); setupLocal(id); } };
  App.back = back;
  const view = new GameView(App.root.firstChild, {
    gameId: id, me: 'humans', mono: true, canRestart: true,
    onAct: (p, a) => App.session && App.session.act(p, a),
    onRestart: () => { view.shownFor = -1; App.session.start(); },
    onQuit: (force) => force ? (stopAll(), home()) : back(),
    onLobby: () => { stopAll(); setupLocal(id); },
  });
  App.view = view;
  App.session = new Session(id, players, Object.assign({ $local: true }, opts), s => { if (App.session) AvSave.note('local', App.session, s); view.update(s); });
  setTimeout(() => Presence.sync(), 0);
  if (saved) App.session.restore(saved); else App.session.start();
}

/* ======================= SALON : HÔTE ======================= */
function createRoom() {
  stopAll();
  const s = screen('create', wifiHub);
  s.append(header('Créer un salon', wifiHub));
  if (!Bridge || !Bridge.startHost) {
    s.append(U.h('div.info-box', null,
      U.h('p', null, '📡 La création de salon WiFi fonctionne dans l\'application Android.'),
      U.h('p', null, 'Depuis un navigateur, tu peux rejoindre un salon créé par un téléphone : ouvre l\'adresse affichée par l\'hôte.')));
    return;
  }
  const inp = U.h('input.name-in', { value: Store.get('roomName', 'Salon de ' + App.profile.name), maxlength: 24 });
  s.append(U.h('div.info-box', null,
    U.h('p', null, 'Tous les joueurs doivent être sur le même WiFi (ou sur le partage de connexion de ton téléphone).'),
    U.h('label.lbl', null, 'Nom du salon'), inp,
    U.h('button.btn.big', {
      onclick: () => {
        const name = inp.value.trim() || 'Salon';
        Store.set('roomName', name);
        let r; try { r = JSON.parse(Bridge.startHost(name)); } catch (e) { r = { ok: false, err: String(e) }; }
        if (!r.ok) { toast('Impossible de créer le salon : ' + (r.err || '')); return; }
        startHosting(name, r);
      }
    }, '📡 Ouvrir le salon')));
}

function startHosting(room, r) {
  const L = App.lobby = {
    room, ip: r.ip, ips: (r.ips && r.ips.length ? r.ips : [r.ip]), port: r.port, inGame: false, gameId: GAMES[Store.get('lobbyGame', '')] ? Store.get('lobbyGame', '') : 'morpion', opts: {},
    players: [{ cid: 0, name: App.profile.name, avatar: App.profile.avatar, bot: false }],
    gamePlayers: null,
  };
  if (r.online) Object.assign(L, { online: true, code: r.code, awayT: {} });
  const h = {
    onOpen: () => { tellFriends(L); renderHostLobby(); },
    onClose: (was) => {
      if (App.lobby !== L) return;
      if (L.online) { toast('La partie en ligne a été perdue (connexion trop longtemps coupée)', 4000); App.net = null; stopAll(true); onlineHub(); return; }
      toast(was ? 'Salon fermé' : 'Le serveur du salon ne répond pas'); App.lobby = null; home();
    },
    onJoin: () => { },
    // en ligne : un invité a perdu la connexion (sa place est gardée 90 s)
    onAway: (cid) => {
      const who = L.players.find(p => p.cid === cid); if (!who) return;
      toast('📶 ' + who.avatar + ' ' + who.name + ' a perdu la connexion… on l\'attend', 3000);
      clearTimeout(L.awayT[cid]);
      L.awayT[cid] = setTimeout(() => {
        delete L.awayT[cid];
        const gi = L.inGame && App.session && L.gamePlayers ? L.gamePlayers.findIndex(p => p.cid === cid) : -1;
        if (gi >= 0 && L.players.some(p => p.cid === cid)) { App.session.setBot(gi, true); who.awayBot = true; toast('🤖 Un robot joue pour ' + who.name + ' en attendant son retour', 3000); }
      }, 15000);
    },
    // en ligne : l'hôte revient après une coupure
    onBack: () => { toast('📶 Connexion rétablie'); hostBroadcastLobby(); },
    onEvent: (e) => {
      const t = new Date(), hh = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2);
      const txt = { page: 'a ouvert la page du jeu', ws: 'est connecté', lp: 'est connecté (mode secours)' }[e.what] || e.what;
      L.log = (L.log || []).concat([hh + ' · ' + (e.dev === 'iPhone' || e.dev === 'iPad' ? '📱 ' : '📲 ') + e.dev + ' (' + e.ip + ') ' + txt]).slice(-4);
      const el = document.querySelector('.conn-log'); if (el) fillConnLog(el, L);
    },
    onLeave: (cid) => {
      if (L.tvs && L.tvs.delete(cid)) { toast('📺 La télé est déconnectée'); hostBroadcastLobby(); if (!L.inGame) renderHostLobby(); return; }
      if (L.awayT) { clearTimeout(L.awayT[cid]); delete L.awayT[cid]; }
      const i = L.players.findIndex(p => p.cid === cid);
      if (i < 0) return;
      const who = L.players[i]; who.gone = true;
      L.players.splice(i, 1);
      toast(who.avatar + ' ' + who.name + ' est parti');
      if (L.inGame && App.session) {
        const gi = L.gamePlayers.findIndex(p => p.cid === cid);
        if (gi >= 0) { App.session.setBot(gi, true); }
      }
      hostBroadcastLobby();
      if (!L.inGame) renderHostLobby();
    },
    onMsg: (cid, m) => {
      if (m.t === 'hello' && m.tv) {
        // la télé regarde : elle ne prend pas de place de joueur
        (L.tvs = L.tvs || new Set()).add(cid);
        net.send(cid, { t: 'welcome', cid }); hostBroadcastLobby();
        if (L.inGame && App.session) { net.send(cid, { t: 'start', gameId: L.gameId, cids: L.gamePlayers.map(p => p.cid) }); net.send(cid, { t: 'state', s: App.session.state }); }
        else renderHostLobby();
        toast('📺 La télé est connectée'); Sfx.play('good');
      } else if (m.t === 'hello') {
        const known = L.players.find(p => p.cid === cid);
        if (known) {
          // un invité qui revient après une coupure : on lui renvoie tout
          if (L.awayT) { clearTimeout(L.awayT[cid]); delete L.awayT[cid]; }
          if (known.awayBot) {
            known.awayBot = false;
            const gi = L.inGame && App.session ? L.gamePlayers.findIndex(p => p.cid === cid) : -1;
            if (gi >= 0) App.session.setBot(gi, false);
          }
          net.send(cid, { t: 'welcome', cid });
          hostBroadcastLobby();
          if (L.inGame && App.session) {
            net.send(cid, { t: 'start', gameId: L.gameId, cids: L.gamePlayers.map(p => p.cid) });
            net.send(cid, { t: 'state', s: App.session.state });
          }
          return;
        }
        const humans = L.players.filter(p => !p.bot).length;
        if (humans >= 4) { net.send(cid, { t: 'full' }); setTimeout(() => net.kick(cid), 300); return; }
        // un robot laisse sa place si besoin
        if (L.players.length >= 4) { const bi = L.players.map(p => p.bot).lastIndexOf(true); if (bi >= 0) L.players.splice(bi, 1); }
        const np = { cid, name: String(m.name || 'Invité').slice(0, 14), avatar: AVATARS.includes(m.avatar) ? m.avatar : '🙂', bot: false };
        L.players.push(np);
        // il était dans la partie (coupure, appli fermée…) : il retrouve sa place, tenue entre-temps par un robot
        const seat = L.inGame && App.session && !L.tour ? L.gamePlayers.findIndex((p, i) => p.gone && H2H.key(p.name) === H2H.key(np.name) && App.session.state && !App.session.state.players[i].resigned) : -1;
        if (seat >= 0) { L.gamePlayers[seat] = np; App.session.setBot(seat, false); }
        net.send(cid, { t: 'welcome', cid });
        toast((m.avatar || '') + ' ' + (m.name || 'Invité') + ' a rejoint le salon');
        Sfx.play('good');
        hostBroadcastLobby();
        if (L.inGame && App.session) {
          net.send(cid, { t: 'start', gameId: L.gameId, cids: L.gamePlayers.map(p => p.cid) });
          net.send(cid, { t: 'state', s: App.session.state });
        } else renderHostLobby();
      } else if (m.t === 'toLobby') {
        // un invité ramène tout le monde au salon, seulement une fois la partie finie
        const pl = L.players.find(p => p.cid === cid);
        if (!pl || L.tour || !L.inGame || !App.session || !App.session.state || !App.session.state.over) return;
        toast(pl.avatar + ' ' + pl.name + ' ramène tout le monde au salon');
        backToLobby();
      } else if (m.t === 'vote') {
        if (L.tour || L.tourPrep) return;   // pas de vote pendant un tournoi ou sa préparation
        const pl = L.players.find(p => p.cid === cid);
        if (!pl || (m.gameId && !GAMES[m.gameId])) return;
        pl.vote = GAMES[m.gameId] ? m.gameId : undefined;
        hostBroadcastLobby();
        if (!L.inGame) renderHostLobby();
      } else if (m.t === 'cam') {
        if (L.inGame) hostCam(L.gamePlayers.findIndex(p => p.cid === cid), m.d);
      } else if (m.t === 'act') {
        if (!L.inGame || !App.session) return;
        const gi = L.gamePlayers.findIndex(p => p.cid === cid);
        if (gi >= 0 && !(m.a && m.a.$go)) App.session.act(gi, m.a);   // seul l'hôte peut lancer sans attendre
      }
    },
  };
  const net = App.net = r.online ? new OnlineHostNet(h) : new HostNet(r.port, r.key, h);
}

// image d'un appareil photo (Chasse aux couleurs) : transmise aux télés, à personne d'autre
function hostCam(p, d) {
  const L = App.lobby; if (!L || !App.net || p < 0 || L.gameId !== 'couleurs' || !L.tvs || !L.tvs.size || typeof d !== 'string' || !CamTv.RE.test(d) || netBusy(L.online ? Online.ws : App.net.ws)) return;
  L.tvs.forEach(cid => App.net.send(cid, { t: 'cam', p, d }));
}
// réseau à la traîne : on saute des images plutôt que de retarder le jeu
function netBusy(ws) { return !!ws && ws.bufferedAmount > 60000; }

// salon en ligne : les amis de l'hôte peuvent le rejoindre depuis leur liste, sans code (réglable dans le salon)
const salonOuvert = () => !!Store.get('salonAmis', true);
function tellFriends(L) {
  if (L && L.online) Online.send({ t: 'open', on: salonOuvert(), n: L.players.filter(p => !p.bot).length, g: L.inGame ? L.gameId : null });
}
function hostBroadcastLobby() {
  const L = App.lobby; if (!L || !App.net) return;
  tellFriends(L);
  App.net.sendAll({ t: 'lobby', room: L.room, online: !!L.online, tv: !!(L.tvs && L.tvs.size), code: L.code || null, ip: L.ip, port: L.port, gameId: L.gameId, opts: L.opts, inGame: L.inGame, drawn: L.drawn || null, tour: L.tour || null, tourPrep: L.tourPrep || null, players: L.players.map(p => ({ cid: p.cid, name: p.name, avatar: p.avatar, bot: p.bot, vote: p.vote || null })) });
}

/* Comment rejoindre : appli, adresse, QR code pour le navigateur, conseils point d'accès */
function hostJoinInfo(L) {
  const url = 'http://' + L.ip + ':' + L.port;
  const qr = U.h('div.qr-box');
  try { qr.innerHTML = QR.svg(url, 150); } catch (e) { }
  const others = (L.ips || []).filter(ip => ip !== L.ip);
  const box = U.h('div.room-ip', null,
    U.h('div', null, 'Avec l\'appli : ', U.h('b', null, 'Rejoindre un salon')),
    U.h('div', null, 'Adresse : ', U.h('b.sel-txt', null, L.ip)),
    U.h('div.join-web', null, qr, U.h('div', null,
      U.h('div', null, 'Sans l\'appli : scanne le QR code avec l\'appareil photo, ou ouvre'),
      U.h('b.sel-txt', null, url),
      others.length ? U.h('div.small', null, 'Si ça ne marche pas, essaie : ', others.map(ip => 'http://' + ip + ':' + L.port).join(' · ')) : null)));
  const help = U.h('details.join-help', null, U.h('summary', null, '📶 Partage de connexion : ça ne se connecte pas ?'),
    U.h('p', null, '✅ Le plus simple : ', U.h('b', null, 'laisse les données mobiles allumées sur CE téléphone'), ' (l\'hôte). Le point d\'accès a alors internet et tous les invités, iPhone compris, trouvent le salon. La partie elle-même ne consomme presque rien.'),
    U.h('p', null, 'Sinon, sur chaque téléphone invité :'),
    U.h('ol', null,
      U.h('li', null, 'Se connecter au point d\'accès de ce téléphone (réglages WiFi).'),
      U.h('li', null, U.h('b', null, 'Couper les données mobiles'), ' (Android : volet rapide ▸ Données mobiles · iPhone : Réglages ▸ Données cellulaires). Sans internet sur le WiFi, le téléphone cherche sinon le salon en 4G/5G. Avec l\'appli Android, c\'est géré tout seul.'),
      U.h('li', null, 'Si le téléphone dit « pas d\'accès à internet », choisir ', U.h('b', null, 'Rester connecté'), '.'),
      U.h('li', null, 'Sur iPhone, utiliser ', U.h('b', null, 'Safari'), '. Avec Chrome ou Firefox : Réglages ▸ Confidentialité et sécurité ▸ Réseau local ▸ autoriser le navigateur.')),
    U.h('p', null, 'Garde l\'appli ouverte sur ce téléphone pendant la partie.'));
  const log = U.h('div.conn-log'); fillConnLog(log, L);
  const tele = tvInfo(L, url + '/tv');
  const inst = U.h('button.link.share-link', { onclick: shareApp }, '📲 Un invité veut l\'appli ? QR code de téléchargement');
  return U.h('div', null, box, tele, log, help, inst);
}

// comment mettre la partie sur la télé (salon de l'hôte)
function tvInfo(L, url) {
  if (L.tvs && L.tvs.size) return U.h('div.tv-note.on', null, '📺 Télé connectée : la partie s\'affichera en grand.');
  return U.h('details.join-help.tv-note', null, U.h('summary', null, '📺 Afficher la partie sur la télé'),
    U.h('p', null, U.h('b', null, 'Télé avec navigateur internet'), L.online ? ' : ouvre cette adresse, puis tape le code ' : ' (sur le même WiFi) : ouvre cette adresse', L.online ? U.h('b', null, L.code) : null),
    U.h('p', null, U.h('b.sel-txt', null, url)),
    U.h('p', null, U.h('b', null, 'Android TV ou Google TV'), ' : installe La Boîte à Jeux sur la télé. Elle trouve le salon toute seule.'),
    U.h('p', null, U.h('b', null, 'Autre télé'), ' : sur un ordinateur ou une tablette relié à la télé (câble HDMI ou partage d\'écran), ouvre l\'adresse, ou « Écran télé » dans l\'appli.'));
}

function fillConnLog(el, L) {
  el.innerHTML = '';
  const items = L.log || [];
  el.append(U.h('div.cl-t', null, '📡 Arrivées sur ce téléphone'));
  if (!items.length) el.append(U.h('div.cl-e', null, 'Personne pour l\'instant. Si un invité ouvre l\'adresse et que rien n\'apparaît ici, son téléphone n\'arrive pas jusqu\'au tien (voir l\'aide ci-dessous).'));
  items.slice().reverse().forEach(x => el.append(U.h('div.cl-i', null, x)));
}

function lobbyView(s, L, isHost, myCid, onVote) {
  const g = GAMES[L.gameId];
  const humans = L.players.filter(p => !p.bot).length;
  s.append(U.h('div.room-card', null,
    U.h('div.room-name', null, (L.online ? '🌍 ' : '📡 ') + L.room),
    isHost ? (L.online ? onlineJoinInfo(L) : hostJoinInfo(L)) : (L.online && L.code ? U.h('div.room-ip', null, 'Code à donner à tes amis : ', U.h('b.ol-code-sm', null, L.code)) : null)));

  const plist = U.h('div.plist');
  L.players.forEach((p, i) => {
    plist.append(U.h('div.prow' + (p.bot ? '.bot' : ''), { style: { '--pc': PCOLORS[i] } },
      U.h('span.av-small', null, p.avatar), U.h('span.bn', null, p.name + (p.cid === 0 && !p.bot ? ' 👑' : '') + (p.cid === myCid ? ' (moi)' : '')),
      isHost && p.bot ? U.h('button.x', { onclick: () => { L.players.splice(i, 1); hostBroadcastLobby(); renderHostLobby(); } }, '✕') : null));
  });
  for (let i = L.players.length; i < 4; i++) plist.append(U.h('div.prow.empty', null, U.h('span.av-small', null, '·'), U.h('span.bn', null, 'Place libre')));
  s.append(U.h('h3', null, 'Joueurs (' + L.players.length + '/4)'), plist);
  if (isHost && L.players.length < 4) {
    s.append(U.h('button.btn.alt.small-btn', {
      onclick: () => {
        const used = L.players.filter(p => p.bot).map(p => p.name);
        L.players.push({ cid: null, name: BOT_NAMES.find(n => !used.includes(n)) || 'Robot', avatar: '🤖', bot: true });
        Sfx.play('tap'); hostBroadcastLobby(); renderHostLobby();
      }
    }, '+ Ajouter un robot'));
  }

  if (L.tourPrep && !isHost) { tourPrepBlock(s, L.tourPrep); return; }
  if (L.tour) { tourLobbyBlock(s, L, isHost); return; }
  if (isHost) s.append(U.h('button.btn.ghost.small-btn.tr-open', { onclick: () => { Sfx.play('tap'); hostTourSetup(); } }, '🏆 Organiser un tournoi'));

  // Chacun vote pour un jeu, puis l'hôte lance le tirage au sort
  const colored = L.players.map((p, i) => Object.assign({}, p, { color: PCOLORS[i] }));
  const votes = {};
  colored.forEach(p => { if (p.vote) (votes[p.vote] = votes[p.vote] || []).push(p); });
  const me = L.players.find(p => p.cid === myCid && !p.bot);
  const myVote = me && me.vote;
  const nVotes = L.players.filter(p => !p.bot && p.vote).length;
  s.append(U.h('h3', null, '🗳️ Votes (' + nVotes + '/' + humans + ')'));
  s.append(U.h('p.vote-help', null, myVote ? 'Tu as voté pour ' + GAMES[myVote].emoji + ' ' + GAMES[myVote].name + '. Touche un autre jeu pour changer.' : '👉 Touche le jeu auquel tu veux jouer'));
  if (L.drawn && GAMES[L.drawn]) s.append(U.h('div.draw-banner', null, '🎉 Le sort a choisi : ', U.h('b', null, GAMES[L.drawn].emoji + ' ' + GAMES[L.drawn].name)));
  s.append(aventureBtn(() => { Sfx.play('tap'); onVote(myVote === 'aventure' ? null : 'aventure'); }, { sel: myVote === 'aventure', voters: votes.aventure, chosen: L.gameId === 'aventure' && (isHost || !!L.drawn) }));
  const voteCard = id => {
    const ok = humans <= GAMES[id].seats.max, c = gameCard(id, ok ? () => { Sfx.play('tap'); onVote(id === myVote ? null : id); } : null, id === myVote, { voters: votes[id], chosen: id === L.gameId && (isHost || !!L.drawn), disabled: !ok });
    if (isFav(id)) { c.classList.add('fav'); c.append(U.h('span.gfav-m', { 'aria-label': 'favori' }, '★')); } return c;
  };
  const mine = GAME_ORDER.filter(isFav);
  if (mine.length) s.append(U.h('h3.fav-h', null, '⭐ Mes favoris'), U.h('div.game-grid.compact.g-fav', null, mine.map(voteCard)), U.h('h3.fav-h', null, 'Tous les jeux'));
  s.append(U.h('div.game-grid.compact', null, GAME_ORDER.filter(id => !mine.includes(id)).map(voteCard)));
  // Bandeau collé en bas de l'écran : le jeu choisi, ses réglages, et de quoi lancer — sans avoir à descendre
  const total = L.players.length;
  let warn = '';
  if (humans > g.seats.max) warn = g.name + ' se joue à ' + g.seats.max + ' maximum : trop de joueurs dans le salon.';
  else if (total > g.seats.max) warn = 'Trop de robots pour ce jeu (' + g.seats.max + ' max) : des robots seront retirés.';
  else if (total < g.seats.min) warn = (g.seats.min - total) + ' robot(s) seront ajoutés (minimum ' + g.seats.min + ' joueurs).';
  const hasOpts = g.options && g.options.length;
  const optsBtn = hasOpts ? U.h('button.lb-opts', { 'aria-label': 'Réglages de ' + g.name, onclick: () => { Sfx.play('tap'); lobbyOptions(L, isHost); } }, '⚙️', U.h('span', null, 'Réglages')) : null;
  const sum = optsSummary(g, L.opts);
  const shown = isHost ? g : (myVote ? GAMES[myVote] : null);
  const bar = U.h('div.lobby-bar', null,
    U.h('div.lb-top', null,
      U.h('div.lb-game', null,
        shown ? U.h('span.lb-emo', null, shown.emoji) : U.h('span.lb-emo', null, '👆'),
        U.h('span.lb-txt', null,
          U.h('b', null, shown ? (isHost ? shown.name : 'Ton vote : ' + shown.name) : 'Touche un jeu pour voter'),
          shown !== g ? null : warn ? U.h('small.lb-warn', null, warn) : sum ? U.h('small', null, sum) : null)),
      isHost || shown === g ? optsBtn : null));
  if (isHost) {
    const pool = votePool(L), nu = new Set(pool).size;
    const row = U.h('div.lb-row');
    if (nu !== 1) row.append(U.h('button.btn.alt.lb-draw', { disabled: !!L.launching, onclick: hostDraw }, !pool.length ? '🎲 Au hasard' : '🎲 Tirage (' + nu + ')'));
    row.append(U.h('button.btn.play.lb-go', { disabled: humans > g.seats.max || !!L.launching, onclick: hostStartGame }, nu === 1 ? '▶ Tout le monde est d\'accord : on y va !' : g.name.length > 16 ? '▶ Lancer' : '▶ Lancer ' + g.name));
    bar.append(row);
  } else {
    bar.append(U.h('div.lb-wait', null, U.h('span.dots', null, '⏳'), myVote ? ' L\'hôte va lancer la partie…' : ' Vote pour un jeu !'));
  }
  s.append(bar);
}

// résumé des réglages en une ligne (« Course · 6 lettres · Futés »)
function optsSummary(g, opts) {
  if (!g.options || !g.options.length) return '';
  return g.options.filter(o => !o.when || (opts[o.when[0]] || (g.options.find(x => x.key === o.when[0]) || {}).def) === o.when[1]).map(o => {
    const v = opts[o.key] != null ? opts[o.key] : o.def, c = o.choices.find(x => x[0] === v);
    return c ? c[1].replace(/\s*\(.*\)$/, '') : '';
  }).filter(Boolean).slice(0, 4).join(' · ');
}

// réglages du jeu choisi, dans un volet qui monte du bas
function lobbyOptions(L, isHost) {
  document.querySelectorAll('.sheet-modal').forEach(m => m.remove());
  const g = GAMES[L.gameId];
  const box = U.h('div.sheet');
  const m = U.h('div.modal.sheet-modal', { onclick: e => { if (e.target === m) m.remove(); } }, box);
  const fill = () => {
    box.innerHTML = '';
    box.append(U.h('div.sheet-grip'), U.h('h2', null, g.emoji + ' ' + g.name));
    if (!isHost) box.append(U.h('p.note', null, 'Seul l\'hôte peut changer les réglages.'));
    const ob = optionsBlock(g, L.opts, () => { hostBroadcastLobby(); renderHostLobby(); fill(); }, !isHost);
    if (ob) box.append(ob);
    box.append(U.h('button.btn', { onclick: () => m.remove() }, 'OK'));
  };
  fill();
  document.body.append(m);
}

function renderHostLobby() {
  const L = App.lobby; if (!L) return;
  // l'hôte prépare un tournoi : on reste sur cet écran (il se met à jour si quelqu'un arrive ou part)
  if (L.tourPrep && !L.inGame) return hostTourSetup();
  if (!L.tour && !L.players[0].vote && !L.drawn) {
    const pool = votePool(L), uniq = [...new Set(pool)];
    if (uniq.length === 1 && L.gameId !== uniq[0]) { L.gameId = uniq[0]; L.opts = {}; setTimeout(hostBroadcastLobby, 0); }
  }
  App.session && App.session.stop(); App.session = null; App.view = null;
  const leave = L.online
    ? async () => { if (await ask('Quitter la partie en ligne ? Tout le monde sera déconnecté.', 'Quitter')) { stopAll(true); onlineHub(); } }
    : async () => { if (await ask('Fermer le salon ? Tout le monde sera déconnecté.', 'Fermer')) { stopAll(); home(); } };
  const s = screen('lobby', leave);
  s.append(header('Salon', leave));
  tourTheme(!!L.tour);
  lobbyView(s, L, true, 0, (id) => {
    L.players[0].vote = id || undefined;
    if (id && !L.drawn) { L.gameId = id; L.opts = {}; Store.set('lobbyGame', id); }
    hostBroadcastLobby(); renderHostLobby();
  });
}

/* Tirage au sort parmi les votes (un vote = un billet) */
function votePool(L) {
  const humans = L.players.filter(p => !p.bot).length;
  return L.players.filter(p => !p.bot && p.vote && GAMES[p.vote] && humans <= GAMES[p.vote].seats.max).map(p => p.vote);
}
function hostDraw() {
  const L = App.lobby; if (!L || L.launching) return;
  const humans = L.players.filter(p => !p.bot).length;
  let pool = votePool(L);
  // personne n'a voté : au hasard parmi tous les jeux possibles
  if (!pool.length) pool = GAME_ORDER.filter(id => humans <= GAMES[id].seats.max);
  const result = U.choice(pool);
  L.drawn = result; L.gameId = result; L.opts = {}; L.launching = true;
  const uniq = [...new Set(pool)];
  App.net.sendAll({ t: 'draw', pool: uniq, result });
  hostBroadcastLobby(); renderHostLobby();
  // le jeu tiré se lance tout seul à la fin du tirage
  showDraw(uniq, result, () => { L.launching = false; if (App.lobby === L && !L.inGame) hostStartGame(); });
}

function showDraw(pool, result, onDone) {
  document.querySelectorAll('.draw-modal').forEach(m => m.remove());
  const card = U.h('div.draw-card');
  const title = U.h('div.draw-title', null, '🎲 Tirage au sort…');
  const m = U.h('div.modal.draw-modal', { onclick: () => { if (m._done) m.remove(); } }, title, card,
    U.h('div.draw-pool', null, pool.map(id => GAMES[id] ? ICONS.el(id, 30) : U.h('span', null, '?'))));
  document.body.append(m);
  const order = [];
  const list = pool.length > 1 ? pool : pool.concat(pool);
  const steps = pool.length > 1 ? 18 + U.rnd(list.length) : 0;   // vote unanimes : pas de roulette
  let k = U.rnd(list.length);
  for (let i = 0; i < steps; i++) { order.push(list[k % list.length]); k++; }
  order.push(result);
  let i = 0;
  const show = (id, final) => {
    const g = GAMES[id]; if (!g) return;
    card.innerHTML = '';
    card.style.setProperty('--gc', g.color);
    card.append(window.SCENES && SCENES.has(id) ? U.h('span.de.sc', null, SCENES.el(id)) : U.h('span.de', null, ICONS.el(id, 64)), U.h('span.dn', null, g.name));
    card.classList.toggle('won', !!final);
  };
  const next = () => {
    if (!m.isConnected) return;
    const final = i === order.length - 1;
    show(order[i], final);
    Sfx.play(final ? 'win' : 'tap');
    if (final) {
      title.textContent = '🎉 On joue à…';
      confetti(m, true); m._done = true;
      setTimeout(() => { m.remove(); if (onDone) onDone(); }, onDone ? 1700 : 2600);
      return;
    }
    i++;
    setTimeout(next, 55 + Math.pow(i / order.length, 3) * 420);
  };
  next();
}

// reprise en salon : chacun retrouve sa place grâce à son prénom ; les absents sont joués par un robot jusqu'à leur retour
function resumeSeats(L, v) {
  const st = v.s, left = L.players.filter(p => !p.bot), seats = v.players.map(() => null), key = p => H2H.key(p.name);
  const take = (i, p) => { seats[i] = p; left.splice(left.indexOf(p), 1); };
  v.players.forEach((o, i) => { if (o.bot || st.players[i].resigned) return; const p = left.find(x => key(x) === key(o)); if (p) take(i, p); });
  // un nouveau venu prend une place libre : d'abord celle d'un absent, sinon celle d'un robot (l'hôte passe en premier)
  left.slice().sort((a, b) => a.cid - b.cid).forEach(p => {
    const free = seats.map((x, i) => i).filter(i => !seats[i] && !st.players[i].resigned).sort((a, b) => v.players[a].bot - v.players[b].bot);
    if (free.length) { take(free[0], p); st.players[free[0]].name = p.name; st.players[free[0]].avatar = p.avatar; }
  });
  return seats.map((p, i) => {
    st.players[i].bot = !p;
    return p || { cid: null, name: st.players[i].name, avatar: st.players[i].avatar, bot: true, gone: !v.players[i].bot };
  });
}

function hostStartGame(choice) {
  document.querySelectorAll('.draw-modal').forEach(m => m.remove());
  const L = App.lobby, g = GAMES[L.gameId];
  const save = L.gameId === 'aventure' && !L.tour ? AvSave.get('salon') : null;
  if (save && choice !== 'new' && choice !== 'resume') return AvSave.prompt(save, () => hostStartGame('resume'), () => hostStartGame('new'));
  const saved = choice === 'resume' ? save : null;
  if (saved) L.opts = saved.opts;
  let ps = saved ? resumeSeats(L, saved) : L.players.slice();
  // ajuster les robots au nombre de places du jeu
  while (ps.length > g.seats.max) { const bi = ps.map(p => p.bot).lastIndexOf(true); if (bi < 0) break; ps.splice(bi, 1); }
  let k = 0;
  while (ps.length < g.seats.min) ps.push({ cid: null, name: BOT_NAMES[k++] || 'Robot', avatar: '🤖', bot: true });
  L.gamePlayers = ps; L.inGame = true; noteRecent(L.gameId);
  const tkeys = hostTourBegin(L, ps), tour = tkeys ? L.tour : null;
  L.players.forEach(p => { delete p.vote; }); L.drawn = null;
  hostBroadcastLobby();
  App.net.sendAll({ t: 'start', gameId: L.gameId, cids: ps.map(p => p.cid) });
  Sfx.play('go');
  screen('play');
  const quit = async (force) => {
    if (force || await ask(L.gameId === 'aventure' ? 'Arrêter et revenir au salon ? La partie est sauvegardée : tu pourras la reprendre.' : 'Arrêter la partie et revenir au salon ?', 'Oui')) backToLobby();
  };
  App.back = () => quit(false);
  const view = new GameView(App.root.firstChild, {
    gameId: L.gameId, me: [Math.max(0, ps.findIndex(p => p.cid === 0))], mono: false, canRestart: true,
    onAct: (p, a) => App.session && App.session.act(p, a),
    onRestart: () => App.session.start(),
    onQuit: quit, onLobby: backToLobby,
    tour: tour ? { label: () => tour.done ? '🏆 Résultats du tournoi' : '🏆 Classement · manche suivante', next: backToLobby } : null,
  });
  App.view = view;
  const mine = ps.findIndex(p => p.cid === 0);
  CamTv.info = () => App.net && App.lobby === L && App.view === view && mine >= 0 ? { tv: !!(L.tvs && L.tvs.size), online: !!L.online, send: d => hostCam(mine, d), busy: () => netBusy(L.online ? Online.ws : App.net.ws) } : null;
  App.session = new Session(L.gameId, ps, L.opts, st => {
    if (tour && st.over && Tour.record(tour, st, tkeys, ps)) {
      if (!tour.done) { L.gameId = Tour.current(tour); L.opts = {}; }
      hostBroadcastLobby();
    }
    if (App.session) AvSave.note('salon', App.session, st);
    view.update(st); App.net && App.net.sendAll({ t: 'state', s: st });
  });
  App.session.origins = ps.map(p => ({ name: p.name, avatar: p.avatar, bot: !!p.bot && !p.gone }));   // un absent reste un humain attendu
  if (saved) App.session.restore(saved.s); else App.session.start();
}

function backToLobby() {
  const L = App.lobby; if (!L) return home();
  if (App.session) App.session.stop();
  App.session = null; L.inGame = false;
  hostBroadcastLobby();
  renderHostLobby();
}

/* ======================= SALON : INVITÉ ======================= */
function joinRoom() {
  stopAll();
  const s = screen('join', wifiHub);
  s.append(header('Rejoindre un salon', wifiHub));
  const list = U.h('div.room-list', null, U.h('div.searching', null, U.h('span.spin', null, '📡'), ' Recherche des salons sur le WiFi…'));
  s.append(list);
  const draw = (rooms) => {
    list.innerHTML = '';
    if (!rooms.length) list.append(U.h('div.searching', null, U.h('span.spin', null, '📡'), ' Recherche des salons sur le WiFi…'));
    rooms.forEach(r => list.append(U.h('button.room-btn', { onclick: () => connectTo(r.host + ':' + r.port, r.name) },
      U.h('span.mi', null, '🎮'), U.h('span', null, U.h('b', null, r.name), U.h('small', null, r.host)))));
  };
  if (Bridge && Bridge.startDiscovery) Discovery.start(draw);
  else list.innerHTML = '<div class="searching">La recherche automatique fonctionne dans l\'app Android. Saisis l\'adresse affichée par l\'hôte.</div>';

  const ipIn = U.h('input.name-in', { placeholder: 'ex : 192.168.1.23', value: Store.get('lastIp', ''), inputmode: 'decimal' });
  s.append(U.h('div.info-box', null,
    U.h('label.lbl', null, 'Ou saisis l\'adresse affichée chez l\'hôte'), ipIn,
    U.h('button.btn.big', {
      onclick: () => {
        let a = ipIn.value.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        if (!a) return toast('Saisis une adresse');
        Store.set('lastIp', a);
        if (!/:\d+$/.test(a)) a += ':' + NET_PORT;
        connectTo(a);
      }
    }, 'Se connecter')));
}

/* Invité navigateur : la connexion a échoué → conseils selon le téléphone */
function webJoinFailed(addr) {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const s = screen('join-fail', home);
  s.append(header('Connexion impossible', home));
  s.append(U.h('div.info-box.join-help', null,
    U.h('p', null, 'Le salon ', U.h('b', null, addr), ' ne répond pas.'),
    U.h('ol', null,
      U.h('li', null, 'Vérifie que l\'appli est ouverte sur le téléphone de l\'hôte, sur l\'écran du salon.'),
      U.h('li', null, 'Vérifie que tu es connecté au même WiFi, ou au point d\'accès de l\'hôte.'),
      U.h('li', null, 'Point d\'accès sans internet : ', U.h('b', null, ios ? 'coupe les données cellulaires (Réglages ▸ Données cellulaires)' : 'coupe les données mobiles'), ', ou demande à l\'hôte d\'allumer ses données mobiles.'),
      ios ? U.h('li', null, 'Utilise Safari. Avec Chrome ou Firefox : Réglages ▸ Confidentialité et sécurité ▸ Réseau local ▸ autoriser le navigateur.') : null),
    U.h('button.btn.big', { onclick: () => connectTo(addr) }, '🔄 Réessayer')));
}

function connectTo(addr, roomName) {
  Discovery.stop();
  try { if (Bridge && Bridge.useWifi) Bridge.useWifi(true); } catch (e) { }
  clientSession(h => new ClientNet(addr, h), roomName || addr, {
    back: joinRoom, exit: home, online: false,
    fail: (was) => {
      if (was) { toast('Déconnecté du salon', 3500); home(); return; }
      if (!Bridge) { webJoinFailed(addr); return; }
      toast('Connexion impossible. Vérifie que tu es sur le même WiFi (ou le point d\'accès de l\'hôte) et que l\'appli est ouverte chez l\'hôte.', 5000);
      joinRoom();
    },
  });
}

/* Invité (WiFi ou en ligne) : salon puis partie, l'hôte envoie tout */
function clientSession(makeNet, label, cfg) {
  const s = screen('connecting', cfg.back);
  s.append(U.h('div.searching.big', null, U.h('span.spin', null, '🔌'), U.h('div', null, 'Connexion à ' + label + '…')));
  const C = { cid: null, lobby: null, view: null, gameId: null, cids: null };
  let finished = false;
  const out = () => { finished = true; stopAll(cfg.online); cfg.exit(); };
  const leave = async () => { if (await ask(cfg.online ? 'Quitter la partie en ligne ?' : 'Quitter le salon ?', 'Quitter')) out(); };
  const net = App.client = makeNet({
    onOpen: () => net.send({ t: 'hello', name: App.profile.name, avatar: App.profile.avatar }),
    onClose: (was, why) => {
      if (finished || App.client !== net) return;
      App.client = null; App.hostAway = false; netBanner();
      cfg.fail(was, why);
    },
    onHostAway: (on) => { App.hostAway = on; netBanner(); },
    onMsg: (m) => {
      if (m.t === 'welcome') C.cid = m.cid;
      else if (m.t === 'full') { finished = true; toast('Salon complet (4 joueurs max)'); stopAll(cfg.online); cfg.back(); }
      else if (m.t === 'lobby') {
        C.lobby = m;
        if (!m.inGame || !C.view) {
          C.view = null; App.view = null;
          const sc = screen('lobby', leave);
          sc.append(header(m.online ? 'Partie en ligne' : 'Salon', leave));
          tourTheme(!!(m.tour || m.tourPrep));
          lobbyView(sc, m, false, C.cid, (id) => net.send({ t: 'vote', gameId: id }));
        }
      } else if (m.t === 'draw') {
        showDraw(m.pool || [], m.result);
      } else if (m.t === 'start') {
        document.querySelectorAll('.draw-modal').forEach(x => x.remove());
        // même partie renvoyée après une coupure : on garde l'écran, l'état suit
        if (C.view && App.view === C.view && C.gameId === m.gameId && String(C.cids) === String(m.cids)) return;
        C.gameId = m.gameId; C.cids = m.cids; noteRecent(m.gameId);
        const idx = m.cids.indexOf(C.cid);
        CamTv.info = () => App.client === net && idx >= 0 ? { tv: !!(C.lobby && C.lobby.tv), online: !!cfg.online, send: d => net.send({ t: 'cam', d }), busy: () => netBusy(cfg.online ? Online.ws : net.ws) } : null;
        screen('play', leave);
        C.view = App.view = new GameView(App.root.firstChild, {
          gameId: m.gameId, me: idx >= 0 ? [idx] : [], mono: false, canRestart: false,
          onAct: (p, a) => net.send({ t: 'act', a }),
          onQuit: (force) => force ? out() : leave(),
          // un invité peut aussi ramener tout le monde au salon depuis la fin de partie (pas pendant un tournoi)
          onLobby: C.lobby && C.lobby.tour ? null : () => net.send({ t: 'toLobby' }),
          tourWait: !!(C.lobby && C.lobby.tour),
        });
        if (idx < 0) toast('Partie en cours : tu regardes en spectateur 👀');
      } else if (m.t === 'state') {
        if (C.view) C.view.update(m.s);
      }
    },
  });
}

/* ======================= EN LIGNE (4G / internet) ======================= */
function relayHttp() { return onlineUrl().replace(/^ws/, 'http').replace(/\/+$/, ''); }
function onlineJoinUrl(code) { return relayHttp() + '/?code=' + code; }

// bandeau en haut de l'écran : connexion perdue / hôte parti
/* Présence : l'appli est en ligne par défaut, dans tous les menus et pendant les parties locales (« en partie »).
   Les autres voient le prénom et peuvent inviter ; on peut passer hors ligne depuis l'accueil. */
const Presence = {
  can() { return !App.tv && (/^(127\.0\.0\.1|localhost)$/.test(location.hostname) ? new URLSearchParams(location.search).has('relay') : !!Bridge || location.protocol === 'https:'); },
  on() { return this.can() && Store.get('enLigne', true); },
  start() { if (!this.on()) return; Online.profile = () => ({ name: App.profile.name, av: App.profile.avatar }); Online.start(); this.sync(); },
  set(v) { Store.set('enLigne', !!v); if (v) this.start(); else Online.stop(); fillHomeFriends(); },
  playing() { const s = App.session; return !!((s && s.state && !s.state.over) || (App.lobby && !App.lobby.online) || (App.client && !Online.room)); },
  sync() { Online.setBusy(this.playing()); },
  // prénom ou avatar changé : on se présente à nouveau
  hi() { if (!Online.ok) return; const ac = Store.get('acct', {}); Online.send({ t: 'hi', name: App.profile.name, av: App.profile.avatar, v: ONLINE_V, acct: true, uid: ac.uid, secret: ac.secret }); },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) Online.sleep(); else Online.wake(); });
window.addEventListener('online', () => Online.wake());
function netBanner() {
  let b = document.getElementById('net-banner');
  let txt = '';
  if (Online.want && Online.room && !Online.ok) txt = '📶 Connexion perdue… reconnexion';
  else if (App.hostAway) txt = '⏳ L\'hôte a perdu la connexion… on l\'attend';
  if (!txt) { if (b) b.remove(); return; }
  if (!b) { b = U.h('div#net-banner.net-banner'); document.body.append(b); }
  b.textContent = txt;
}

// liste des joueurs connectés, avec bouton Inviter
Online.pending = new Set();
function fillOnlineList(el) {
  el.innerHTML = '';
  const ps = Online.list || [];
  if (!Online.ok) { el.append(U.h('div.ol-empty', null, Online.state === 'retry' ? 'Serveur injoignable pour l\'instant…' : 'Connexion…')); return; }
  if (!ps.length) { el.append(U.h('div.ol-empty', null, 'Personne d\'autre n\'est connecté pour l\'instant. Donne un code à tes amis, ou partage l\'appli !')); return; }
  const full = App.lobby && App.lobby.online && App.lobby.players.filter(p => !p.bot).length >= 4;
  const pal = p => p.uid && Online.friends ? Online.friends.friends.find(f => f.uid === p.uid) : null;
  ps.slice().sort((a, b) => (a.busy - b.busy) || a.name.localeCompare(b.name)).forEach(p => {
    const pend = Online.pending.has(p.id);
    let act;
    if (p.v !== ONLINE_V) act = U.h('span.ol-tag', null, 'autre version');
    else if (canJoin(pal(p))) act = joinBtn(pal(p));
    else if (p.busy) act = U.h('span.ol-tag', null, 'en partie');
    else if (pend) act = U.h('button.ol-inv.pend', { onclick: () => { Online.send({ t: 'cancel', to: p.id }); Online.pending.delete(p.id); refreshOnlineLists(); } }, '⏳ Annuler');
    else act = U.h('button.ol-inv', {
      disabled: full, onclick: () => {
        Sfx.play('tap');
        if (Online.send({ t: 'invite', to: p.id })) { Online.pending.add(p.id); toast('Invitation envoyée à ' + p.name); refreshOnlineLists(); }
      }
    }, 'Inviter');
    const F = Online.friends, rel = p.uid && F ? (F.friends.some(x => x.uid === p.uid) ? 'friend' : F.outReq.some(x => x.uid === p.uid) ? 'out' : F.inReq.some(x => x.uid === p.uid) ? 'in' : null) : null;
    const add = !p.uid ? null : rel === 'friend' ? U.h('span.ol-tag.fr', null, '👥') : rel === 'out' ? U.h('span.ol-tag', null, 'demandé') :
      U.h('button.ol-add', { 'aria-label': 'Ajouter en ami', onclick: () => { Sfx.play('tap'); Online.send(rel === 'in' ? { t: 'fans', uid: p.uid, ok: true } : { t: 'freq', uid: p.uid }); toast(rel === 'in' ? 'Vous êtes amis 🤝' : 'Demande d\'ami envoyée à ' + p.pseudo); } }, '＋👥');
    el.append(U.h('div.ol-row' + (p.busy ? '.busy' : ''), null, U.h('span.av-small', null, p.av || '🙂'), U.h('span.bn', null, p.name, p.pseudo ? U.h('small.ps', null, ' @' + p.pseudo) : null), add, act));
  });
}
function refreshOnlineLists() {
  document.querySelectorAll('.ol-list').forEach(fillOnlineList);
  document.querySelectorAll('.fr-inv').forEach(fillFriendInvites);
  const un = Chat.unread(), n = (Online.friends ? Online.friends.inReq.length : 0) + un, on = Online.friends ? Online.friends.friends.filter(f => f.on).length : 0;
  document.querySelectorAll('.fr-badge').forEach(el => { el.textContent = n ? String(n) : ''; el.classList.toggle('on', !!n); });
  document.querySelectorAll('.fr-sub').forEach(el => { el.textContent = un ? un + ' message' + (un > 1 ? 's' : '') + ' à lire' : n ? n + ' demande' + (n > 1 ? 's' : '') + ' d\'ami à voir' : on ? on + ' ami' + (on > 1 ? 's' : '') + ' en ligne' : 'chercher un joueur, inviter tes amis'; });
  document.querySelectorAll('.ol-count').forEach(el => { el.textContent = Online.ok ? '(' + (Online.list || []).length + ')' : ''; });
}
function onlineStatusText() {
  if (Online.ok) { const n = (Online.list || []).length; return ['ok', '🟢 Connecté · ' + (n ? n + ' autre' + (n > 1 ? 's' : '') + ' joueur' + (n > 1 ? 's' : '') + ' en ligne' : 'personne d\'autre en ligne')]; }
  if (Online.state === 'retry' && Online.fails > 0) return ['ko', '🔴 Serveur injoignable · nouvel essai…'];
  return ['wait', '⏳ Connexion au serveur…'];
}

/* ---------- amis ---------- */
// accueil : les amis en ligne, à inviter d'un geste
function fillHomeFriends() {
  const el = document.querySelector('.home-friends'); if (!el) return;
  const F = Online.friends, n = F ? F.inReq.length + Chat.unread() : 0;
  const on = F ? F.friends.filter(f => f.on).sort((a, b) => (canJoin(b) - canJoin(a)) || (a.busy - b.busy) || (a.name || a.pseudo).localeCompare(b.name || b.pseudo)) : [];
  el.innerHTML = '';
  const here = Presence.on(), others = (Online.list || []).length;
  // interrupteur : en ligne / hors ligne
  const sw = U.h('button.hf-sw' + (here ? '.on' : ''), { 'aria-pressed': String(here), onclick: async () => {
    Sfx.play('tap');
    if (!here) return Presence.set(true);
    if (await ask('Tu es en ligne : les autres joueurs voient ton prénom et peuvent t\'inviter à jouer. Passer hors ligne ?', 'Hors ligne', 'Rester en ligne')) Presence.set(false);
  } }, U.h('i'), here ? (Online.ok ? 'En ligne' + (others ? ' · ' + others + ' autre' + (others > 1 ? 's' : '') + ' joueur' + (others > 1 ? 's' : '') : '') : Online.fails > 0 ? 'Serveur injoignable…' : 'Connexion…') : 'Hors ligne');
  if (!here) { el.append(U.h('div.hf-head', null, U.h('b', null, '👥 Amis'), sw), U.h('div.hf-row', null, U.h('span.hf-empty', null, 'Passe en ligne pour voir tes amis et être invité'))); return; }
  const open = U.h('button.hf-all', { onclick: () => { Sfx.play('tap'); friendsScreen(home); } }, 'Mes amis', n ? U.h('span.fr-badge.on', null, String(n)) : null, ' ›');
  el.append(U.h('div.hf-head', null, U.h('b', null, '👥 Amis en ligne', on.length ? ' (' + on.length + ')' : ''), open));
  el.append(sw);
  const row = U.h('div.hf-row');
  if (!Online.ok) row.append(U.h('span.hf-empty', null, 'Tes amis s\'afficheront ici'));
  else if (!F) row.append(U.h('span.hf-empty', null, 'Chargement…'));
  else if (!on.length && !F.friends.some(f => f.bell)) row.append(U.h('span.hf-empty', null, F.friends.length ? 'Aucun ami en ligne pour l\'instant' : 'Ajoute des amis pour les voir ici'));
  on.forEach(f => {
    const pend = Online.pending.has(f.pid);
    const go = canJoin(f);
    row.append(U.h('button.hf-chip' + (go ? '.join' : f.busy ? '.busy' : '') + (pend ? '.pend' : ''), {
      onclick: async () => {
        if (go) return joinFriend(f);
        Sfx.play('tap');
        if (f.busy) { toast((f.name || f.pseudo) + ' est en pleine partie'); return; }
        if (f.v != null && f.v !== ONLINE_V) { toast((f.name || f.pseudo) + ' n\'a pas la même version de l\'appli'); return; }
        if (pend) { Online.send({ t: 'cancel', to: f.pid }); Online.pending.delete(f.pid); fillHomeFriends(); return; }
        if (!(await ask('Inviter ' + (f.name || f.pseudo) + ' à jouer ? S\'il accepte, vous arrivez dans ton salon en ligne.', 'Inviter'))) return;
        if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); saveProfile(); }
        if (Online.send({ t: 'invite', to: f.pid })) { Online.pending.add(f.pid); toast('Invitation envoyée à ' + (f.name || f.pseudo)); fillHomeFriends(); }
      },
    }, U.h('span.hf-av', null, f.av || '🙂', frDot(f)), U.h('span.hf-nm', null, f.name || f.pseudo), U.h('small', null, go ? 'rejoindre' : pend ? '⏳ invité' : f.busy ? 'en partie' : 'inviter')));
  });
  // hors ligne, mais joignables par notification
  if (Online.ok && F) F.friends.filter(f => !f.on && f.bell).sort((a, b) => (a.name || a.pseudo).localeCompare(b.name || b.pseudo)).forEach(f => row.append(U.h('button.hf-chip.bell' + (Notifs.told(f) ? '.pend' : ''), { onclick: () => Notifs.ring(f) },
    U.h('span.hf-av', null, f.av || '🙂', frDot(f)), U.h('span.hf-nm', null, f.name || f.pseudo), U.h('small', null, Notifs.told(f) ? '🔔 prévenu' : '🔔 prévenir'))));
  el.append(row, Chat.home() || '', Notifs.box('.home'));
}

// rejoindre le salon d'un ami, sans code ni invitation
const canJoin = f => !!(f && f.on && f.salon && !Online.room && (f.v == null || f.v === ONLINE_V));
const salonText = f => f.salon.g && GAMES[f.salon.g] ? 'joue à ' + GAMES[f.salon.g].name : 'salon ouvert · ' + f.salon.n + '/4';
async function joinFriend(f) {
  Sfx.play('tap'); const n = f.name || f.pseudo;
  if (!(await ask(f.salon.g ? n + ' est en pleine partie. Entrer dans son salon ? Tu regardes, puis tu joues à la partie suivante.' : 'Rejoindre le salon de ' + n + ' ?', 'Rejoindre'))) return;
  if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); saveProfile(); Presence.hi(); }
  if (!Online.send({ t: 'joinf', uid: f.uid })) toast('Pas encore connecté au serveur…');
}
const joinBtn = f => U.h('button.ol-inv.ol-go', { onclick: () => joinFriend(f) }, 'Rejoindre');

// bouton « Inviter » pour un ami (le même système d'invitation que pour les joueurs connectés)
function friendInviteBtn(f) {
  if (!f.on && f.bell) return U.h('button.ol-inv.ol-bell' + (Notifs.told(f) ? '.pend' : ''), { onclick: () => Notifs.ring(f) }, Notifs.told(f) ? '🔔 prévenu' : '🔔 Prévenir');
  if (!f.on) return U.h('span.ol-tag', null, 'hors ligne');
  if (f.v != null && f.v !== ONLINE_V) return U.h('span.ol-tag', null, 'autre version');
  if (canJoin(f)) return joinBtn(f);
  if (f.busy) return U.h('span.ol-tag', null, 'en partie');
  if (Online.pending.has(f.pid)) return U.h('button.ol-inv.pend', { onclick: () => { Online.send({ t: 'cancel', to: f.pid }); Online.pending.delete(f.pid); refreshOnlineLists(); } }, '⏳ Annuler');
  const full = App.lobby && App.lobby.online && App.lobby.players.filter(p => !p.bot).length >= 4;
  return U.h('button.ol-inv', { disabled: full, onclick: () => { Sfx.play('tap'); if (Online.send({ t: 'invite', to: f.pid })) { Online.pending.add(f.pid); toast('Invitation envoyée à ' + (f.name || f.pseudo)); refreshOnlineLists(); } } }, 'Inviter');
}
const frName = f => U.h('span.bn', null, f.name || f.pseudo, U.h('small.ps' + (canJoin(f) ? '.sal' : ''), null, canJoin(f) ? salonText(f) : ' @' + f.pseudo));
const frDot = f => U.h('span.fr-dot' + (f.on ? (f.busy ? '.busy' : '.on') : ''));
// dans le salon en ligne : les amis connectés, à inviter
function fillFriendInvites(el) {
  el.innerHTML = '';
  const F = Online.friends;
  const fs = F ? F.friends.filter(f => (f.on || f.bell) && !(App.lobby && App.lobby.players.some(p => p.name === f.name && !p.bot))) : [];
  if (!fs.length) { el.append(U.h('div.ol-empty', null, F && F.friends.length ? 'Aucun ami connecté pour l\'instant.' : 'Ajoute des amis depuis « Jouer en ligne ▸ Mes amis ».')); return; }
  fs.sort((a, b) => (b.on - a.on) || (a.busy - b.busy) || (a.name || a.pseudo).localeCompare(b.name || b.pseudo))
    .forEach(f => el.append(U.h('div.ol-row' + (f.busy ? '.busy' : ''), null, frDot(f), U.h('span.av-small', null, f.av || '🙂'), frName(f), friendInviteBtn(f))));
}
function friendsScreen(back) {
  back = back || onlineHub;
  const s = screen('friends', back);
  s.append(header('Mes amis', back));
  const st = U.h('div.ol-status');
  // mon pseudo et ma visibilité
  const me = U.h('div.fr-me');
  const psIn = U.h('input.fr-ps-in', { maxlength: 16, autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Mon pseudo' });
  const psSave = U.h('button.btn.small-btn', { onclick: () => {
    const v = psIn.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9._-]/g, '');
    if (!/^[a-z0-9][a-z0-9._-]{2,15}$/.test(v)) { toast('Pseudo : 3 à 16 lettres ou chiffres, sans espace', 3000); return; }
    Sfx.play('tap'); Online.send({ t: 'pseudo', pseudo: v }); psIn.blur();
  } }, 'OK');
  psIn.addEventListener('keydown', e => { if (e.key === 'Enter') psSave.click(); });
  const vis = U.h('button.fr-vis', { onclick: () => { Sfx.play('tap'); Online.send({ t: 'hidden', on: !(Online.me && Online.me.hidden) }); } });
  const swBox = U.h('div');
  me.append(U.h('div.fr-me-row', null, U.h('span.av-small', null, App.profile.avatar), U.h('label.fr-at', null, '@'), psIn, psSave), vis, swBox, Notifs.box());
  // recherche
  const q = U.h('input.fr-search', { placeholder: '🔍 Chercher un joueur (début du pseudo)', autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Chercher un joueur' });
  const found = U.h('div.fr-list.fr-found');
  let qt = null, lastQ = '';
  const doSearch = () => { const v = q.value.trim(); lastQ = v; if (v.length < 2) { found.innerHTML = ''; return; } Online.send({ t: 'search', q: v }); };
  q.addEventListener('input', () => { clearTimeout(qt); qt = setTimeout(doSearch, 260); });
  const relBtn = (f) => {
    if (f.rel === 'friend') return U.h('span.ol-tag.fr', null, '👥 ami');
    if (f.rel === 'out') return U.h('span.ol-tag', null, 'demandé');
    if (f.rel === 'in') return U.h('button.ol-inv', { onclick: () => { Sfx.play('tap'); Online.send({ t: 'fans', uid: f.uid, ok: true }); } }, 'Accepter');
    return U.h('button.ol-inv', { onclick: () => { Sfx.play('tap'); Online.send({ t: 'freq', uid: f.uid }); f.rel = 'out'; drawFound(lastList); toast('Demande envoyée à ' + f.pseudo); } }, '＋ Ajouter');
  };
  let lastList = [];
  const drawFound = (list) => {
    lastList = list; found.innerHTML = '';
    if (!list.length) { found.append(U.h('div.ol-empty', null, 'Personne avec un pseudo qui commence par « ' + lastQ + ' ».')); return; }
    list.forEach(f => found.append(U.h('div.ol-row', null, frDot(f), U.h('span.av-small', null, f.av || '🙂'), U.h('span.bn', null, '@' + f.pseudo), relBtn(f))));
  };
  // listes
  const lists = U.h('div.fr-lists');
  const more = (f) => U.h('button.fr-more', { 'aria-label': 'Plus', onclick: async () => {
    const md = U.h('div.modal.fr-sheet', null,
      U.h('div.inv-av', null, f.av || '🙂'), U.h('p.ask', null, (f.name || f.pseudo) + ' (@' + f.pseudo + ')'),
      U.h('button.btn.ghost', { onclick: () => { md.remove(); Online.send({ t: 'unfriend', uid: f.uid }); toast('Retiré de tes amis'); } }, 'Retirer de mes amis'),
      U.h('button.btn.ghost.danger', { onclick: () => { md.remove(); Online.send({ t: 'block', uid: f.uid }); toast('Joueur bloqué'); } }, '🚫 Bloquer'),
      U.h('button.btn', { onclick: () => md.remove() }, 'Fermer'));
    document.body.append(md);
  } }, '⋯');
  const draw = () => {
    const [k, t] = onlineStatusText(); st.className = 'ol-status ' + k; st.textContent = t;
    const M = Online.me, F = Online.friends;
    if (M && document.activeElement !== psIn) psIn.value = M.pseudo || '';
    vis.textContent = M && M.hidden ? '🙈 Invisible : on ne peut pas te trouver (sauf tes amis)' : '👁️ Visible : on peut te trouver dans la recherche';
    vis.classList.toggle('off', !!(M && M.hidden));
    swBox.replaceChildren(Chat.ready() ? Chat.sw() : '');
    lists.innerHTML = '';
    if (!F) { lists.append(U.h('div.ol-empty', null, Online.ok ? 'Chargement…' : 'Connexion au serveur…')); return; }
    if (F.inReq.length) {
      lists.append(U.h('h3', null, '🤝 Demandes reçues (' + F.inReq.length + ')'));
      const l = U.h('div.fr-list');
      F.inReq.forEach(f => l.append(U.h('div.ol-row.fr-req', null, U.h('span.av-small', null, f.av || '🙂'), U.h('span.bn', null, '@' + f.pseudo),
        U.h('button.ol-inv', { onclick: () => { Sfx.play('good'); Online.send({ t: 'fans', uid: f.uid, ok: true }); } }, 'Accepter'),
        U.h('button.ol-inv.ghost', { onclick: () => { Sfx.play('tap'); Online.send({ t: 'fans', uid: f.uid, ok: false }); } }, 'Refuser'),
        U.h('button.fr-more', { 'aria-label': 'Bloquer', onclick: async () => { if (await ask('Bloquer @' + f.pseudo + ' ? Il ne pourra plus te trouver ni t\'inviter.', 'Bloquer')) Online.send({ t: 'block', uid: f.uid }); } }, '🚫'))));
      lists.append(l);
    }
    lists.append(U.h('h3', null, '👥 Mes amis (' + F.friends.length + ')'));
    const l = U.h('div.fr-list');
    if (!F.friends.length) l.append(U.h('div.ol-empty', null, 'Pas encore d\'amis : cherche le pseudo d\'un copain ci-dessus, ou touche ＋👥 à côté d\'un joueur connecté.'));
    F.friends.slice().sort((a, b) => (b.on - a.on) || (canJoin(b) - canJoin(a)) || (a.busy - b.busy) || (a.name || a.pseudo).localeCompare(b.name || b.pseudo))
      .forEach(f => l.append(U.h('div.ol-row' + (f.on ? '' : '.off'), null, frDot(f), U.h('span.av-small', null, f.av || '🙂'), frName(f), friendInviteBtn(f), Chat.on() ? Chat.btn(f, () => friendsScreen(back)) : more(f))));
    lists.append(l);
    if (F.outReq.length) {
      lists.append(U.h('h3', null, '⏳ Demandes envoyées'));
      const o = U.h('div.fr-list');
      F.outReq.forEach(f => o.append(U.h('div.ol-row', null, U.h('span.av-small', null, f.av || '🙂'), U.h('span.bn', null, '@' + f.pseudo), U.h('button.ol-inv.ghost', { onclick: () => Online.send({ t: 'unfriend', uid: f.uid }) }, 'Annuler'))));
      lists.append(o);
    }
    if (F.blocked.length) {
      const b = U.h('details.fr-blocked', null, U.h('summary', null, '🚫 Joueurs bloqués (' + F.blocked.length + ')'));
      F.blocked.forEach(f => b.append(U.h('div.ol-row', null, U.h('span.av-small', null, f.av || '🙂'), U.h('span.bn', null, '@' + f.pseudo), U.h('button.ol-inv.ghost', { onclick: () => Online.send({ t: 'unblock', uid: f.uid }) }, 'Débloquer'))));
      lists.append(b);
    }
  };
  s.append(st, me, q, found, lists,
    U.h('p.note', null, '🔒 Seuls tes amis acceptés peuvent t\'écrire et t\'inviter. Pour retirer ou bloquer un ami : touche 💬 ou ⋯. Bloquer quelqu\'un l\'empêche de te trouver, de t\'écrire et de t\'inviter.'));
  Online.ui.friendsView = { draw: () => { draw(); if (lastQ.length >= 2) { clearTimeout(qt); qt = setTimeout(doSearch, 300); } }, found: (m) => { if (m.q === lastQ) drawFound(m.list || []); } };
  if (Online.ok) Online.send({ t: 'friends' });
  draw();
}

// l'écran « Jouer en ligne »
function onlineHub(opt) {
  opt = opt || {};
  stopAll(true);
  Online.profile = () => ({ name: App.profile.name, av: App.profile.avatar });
  Online.start();
  const s = screen('online', home);
  s.append(header('Jouer en ligne', home));
  const st = U.h('div.ol-status');
  const paintStatus = () => { const [k, t] = onlineStatusText(); st.className = 'ol-status ' + k; st.textContent = t; s.querySelectorAll('.need-online').forEach(b => { b.disabled = !Online.ok; }); };

  const rehi = () => { if (Online.ok) { const ac = Store.get('acct', {}); Online.send({ t: 'hi', name: App.profile.name, av: App.profile.avatar, v: ONLINE_V, acct: true, uid: ac.uid, secret: ac.secret }); } };
  const nameIn = U.h('input.name-in', { value: App.profile.name, placeholder: 'Ton prénom', maxlength: 14 });
  nameIn.addEventListener('input', () => { App.profile.name = nameIn.value.trim(); saveProfile(); });
  nameIn.addEventListener('change', () => { if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); nameIn.value = App.profile.name; saveProfile(); } rehi(); });
  const avBtn = U.h('button.av-big', { onclick: () => avatarPicker(App.profile.avatar, a => { App.profile.avatar = a; avBtn.textContent = a; saveProfile(); rehi(); }) }, App.profile.avatar);

  const codeIn = U.h('input.code-in', { value: (opt.code || '').toUpperCase().slice(0, 4), placeholder: 'ABCD', maxlength: 4, autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Code de la partie' });
  codeIn.addEventListener('input', () => { const v = codeIn.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); if (v !== codeIn.value) codeIn.value = v; });
  const doJoin = () => {
    const c = codeIn.value.toUpperCase();
    if (!/^[A-Z]{4}$/.test(c)) { toast('Le code fait 4 lettres'); return; }
    Sfx.play('tap'); Store.set('lastCode', c);
    if (!Online.send({ t: 'join', code: c })) toast('Pas encore connecté au serveur…');
  };
  codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') doJoin(); });

  const list = U.h('div.ol-list');
  s.append(
    st,
    U.h('div.profile', null, avBtn, nameIn),
    U.h('button.menu-btn.c2.need-online', { onclick: () => { Sfx.play('tap'); Online.send({ t: 'create' }); } },
      U.h('span.mi', null, mIcon('wifi', 32)), U.h('span', null, U.h('b', null, 'Créer une partie'), U.h('small', null, 'tu reçois un code à 4 lettres à donner à tes amis'))),
    U.h('div.info-box.ol-join', null,
      U.h('label.lbl', null, 'Rejoindre avec un code'),
      U.h('div.ol-join-row', null, codeIn, U.h('button.btn.need-online', { onclick: doJoin }, 'Rejoindre'))),
    U.h('button.menu-btn.c4.need-online.fr-open', { onclick: () => { Sfx.play('tap'); friendsScreen(); } },
      U.h('span.mi', null, '👥'), U.h('span', null, U.h('b', null, 'Mes amis ', U.h('span.fr-badge')), U.h('small.fr-sub', null, 'chercher un joueur, inviter tes amis'))),
    U.h('h3', null, 'Joueurs connectés ', U.h('span.ol-count')),
    U.h('p.vote-help', null, 'Invite quelqu\'un : s\'il accepte, tu deviens l\'hôte et vous arrivez dans le salon.'),
    list,
    U.h('button.link.share-link', { onclick: shareApp }, '📲 Un ami n\'a pas l\'appli ? QR code de téléchargement'));
  if (opt.code) setTimeout(() => codeIn.focus(), 300);
  Online.ui.hub = () => { paintStatus(); };
  paintStatus(); fillOnlineList(list); refreshOnlineLists();
}

// une partie en ligne commence (code créé, code saisi, invitation acceptée)
function startOnlineHost() {
  const R = Online.room;
  if (App.lobby && App.lobby.online && App.lobby.code === R.code) return;
  stopAll(true);
  Online.room = R;
  startHosting('En ligne · ' + R.code, { online: true, code: R.code, ip: '', port: 0 });
}
function startOnlineClient() {
  if (App.tv) return tvOnlineSession();
  const R = Online.room;
  if (App.client && App.client.code === R.code) return;
  stopAll(true);
  Online.room = R;
  clientSession(h => new OnlineClientNet(h), 'la partie ' + R.code, {
    back: onlineHub, exit: onlineHub, online: true,
    fail: (was, why) => {
      toast({ kicked: 'Tu as été retiré de la partie', closed: 'L\'hôte a quitté la partie', lost: 'La partie a été perdue (connexion trop longtemps coupée)' }[why] || 'Partie terminée', 3500);
      onlineHub();
    },
  });
}

// salon ouvert aux amis : oui / non
function openSwitch(L) {
  const b = U.h('button.hf-sw', { type: 'button', onclick: () => { Sfx.play('tap'); Store.set('salonAmis', !salonOuvert()); show(); tellFriends(L); } });
  const show = () => { const on = salonOuvert(); b.className = 'hf-sw' + (on ? ' on' : ''); b.setAttribute('aria-pressed', String(on)); b.replaceChildren(U.h('i'), on ? 'Mes amis peuvent entrer sans invitation' : 'Sur invitation ou avec le code'); };
  show(); return b;
}
// code, QR et invitations, dans le salon de l'hôte
function onlineJoinInfo(L) {
  const url = onlineJoinUrl(L.code);
  const qr = U.h('div.qr-box');
  try { qr.innerHTML = QR.svg(url, 140); } catch (e) { }
  const share = () => {
    const txt = 'On joue à La Boîte à Jeux ? Code de la partie : ' + L.code + ' (appli ▸ Jouer en ligne), ou sans l\'appli : ' + url;
    if (navigator.share) navigator.share({ title: 'La Boîte à Jeux', text: txt }).catch(() => { });
    else copyText(txt).then(ok => toast(ok ? 'Invitation copiée 📋' : 'Copie impossible'));
  };
  const list = U.h('div.ol-list'); fillOnlineList(list);
  return U.h('div.ol-info', null,
    U.h('div.ol-code', null, U.h('span', null, 'Code de la partie'), U.h('b.ol-code-big', null, L.code.split('').map(c => U.h('i', null, c)))),
    U.h('div.join-web', null, qr, U.h('div', null,
      U.h('div', null, 'Avec l\'appli : ', U.h('b', null, 'Jouer en ligne'), ' ▸ code.'),
      U.h('div', null, 'Sans l\'appli (iPhone, ordinateur) : scanne le QR code.'),
      U.h('button.btn.alt.ol-share', { onclick: share }, '✉️ Envoyer le code'))),
    tvInfo(L, relayHttp() + '/tv'),
    U.h('h4.ol-h', null, '👥 Inviter mes amis'),
    openSwitch(L),
    U.h('div.fr-list.fr-inv'),
    U.h('h4.ol-h', null, 'Inviter des joueurs connectés ', U.h('span.ol-count')),
    list);
}

// invitation reçue
function showInvite(m) {
  document.querySelectorAll('.inv-modal').forEach(x => x.remove());
  if (Online.room || App.tv || Presence.playing()) { Online.send({ t: 'answer', to: m.from, ok: false }); return; }
  Sfx.play('turn');
  const answer = (ok) => { md.remove(); Online.send({ t: 'answer', to: m.from, ok }); if (ok) toast('C\'est parti !'); };
  const md = U.h('div.modal.inv-modal', null,
    U.h('div.inv-av', null, m.av || '🙂'),
    U.h('p.ask', null, m.name + ' t\'invite à jouer !'),
    U.h('div.row', null,
      U.h('button.btn.ghost', { onclick: () => answer(false) }, 'Refuser'),
      U.h('button.btn', { onclick: () => answer(true) }, 'Accepter')));
  md.dataset.from = m.from;
  document.body.append(md);
}

Online.ui = {
  hello: (m) => { Notifs.hello(m); Notifs.tapped(); fillHomeFriends(); Notifs.paint(); },
  rung: (m) => Notifs.rung(m),
  msgs: (m) => { Chat.msgs(m); refreshOnlineLists(); },
  said: (m) => Chat.said(m),
  beat: () => Presence.sync(),
  status: () => { Chat.paint(); if (Online.ok && Chat.live()) Online.send({ t: 'msgs', uid: Chat.uid }); if (Online.ok) Presence.sync(); if (Online.ui.hub && App._cls === 'online') Online.ui.hub(); if (Online.ui.friendsView && App._cls === 'friends') Online.ui.friendsView.draw(); refreshOnlineLists(); fillHomeFriends(); netBanner(); },
  list: () => { if (Online.ui.hub && App._cls === 'online') Online.ui.hub(); Online.pending.forEach(id => { if (!Online.list.some(p => p.id === id)) Online.pending.delete(id); }); refreshOnlineLists(); fillHomeFriends(); },
  invite: showInvite,
  cancelled: (m) => { document.querySelectorAll('.inv-modal').forEach(x => { if (+x.dataset.from === m.from) { x.remove(); toast('Invitation annulée'); } }); },
  declined: (m) => { Online.pending.delete(m.from); if (m.name) toast(m.name + ' ne peut pas jouer maintenant'); refreshOnlineLists(); fillHomeFriends(); },
  accepted: (m) => { Online.pending.delete(m.from); refreshOnlineLists(); },
  room: (m) => { document.querySelectorAll('.inv-modal').forEach(x => x.remove()); Online.pending.clear(); if (m.role === 'host') startOnlineHost(); else startOnlineClient(); },
  err: (m) => { toast(m.msg || 'Erreur', 3500); if (m.code === 'bell') Notifs.failed(); },
  friends: () => { Chat.paint(); Chat.tapped(); Chat.follow(); const v = Online.ui.friendsView; if (v && App._cls === 'friends') v.draw(); refreshOnlineLists(); fillHomeFriends(); },
  found: (m) => { const v = Online.ui.friendsView; if (v && App._cls === 'friends') v.found(m); },
  freqIn: (m) => { Sfx.play('turn'); toast('🤝 @' + m.from.pseudo + ' veut être ton ami', 3500); },
  freqOk: (m) => { Sfx.play('good'); toast('🤝 ' + (m.from.name || m.from.pseudo) + ' a accepté : vous êtes amis !', 3500); },
};

/* ======================= DÉMARRAGE ======================= */
document.addEventListener('pointerdown', () => Sfx.ensure(), { once: true });
document.addEventListener('contextmenu', e => e.preventDefault());
(function () {
  // lien d'invitation (QR code de l'hôte) : …/?code=ABCD
  // télé : l'appli sur Android TV, le navigateur d'une télé, ou une adresse qui finit par /tv
  if (Tele.asked() || Tele.isTv()) return tvHub();
  let code = null; try { code = new URLSearchParams(location.search).get('code'); } catch (e) { }
  if (code && /^[A-Za-z]{4}$/.test(code)) { if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); saveProfile(); } onlineHub({ code }); }
  else home();
})();
// ouverte en touchant une notification d'invitation
setTimeout(() => { Notifs.tapped(); Chat.tapped(); }, 300);
// démarré sans erreur : les jeux téléchargés sont bons
setTimeout(() => {
  window.__booted = true; if (window.__bootErr || !document.querySelector('#app').children.length) return;
  if (Bridge && Bridge.bootOk) Bridge.bootOk();
  const v = Updater.version(); if (v && Store.get('verVue', v) !== v) toast('✨ Version ' + v + ' installée', 3500); if (v) Store.set('verVue', v);
  setTimeout(() => Sauvegarde.save(), 4000);
  Perms.launch();
}, 600);
// dans l'appli (souvent hôte d'un salon) : on prépare le dictionnaire de « Chasse aux mots » en arrière-plan
if (Bridge) setTimeout(() => { if (window.loadMots) window.loadMots(); }, 3000);
