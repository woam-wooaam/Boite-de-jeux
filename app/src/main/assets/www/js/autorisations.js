/* Les autorisations Android : à quoi sert chacune, et où elle en est.
   Vérifiées à chaque lancement ; la page ne s'ouvre d'elle-même que s'il y a du nouveau
   (première fois, autorisation ajoutée par une mise à jour, ou retirée par le téléphone). Aucune n'est obligatoire. */
'use strict';
const Perms = {
  LIST: [
    { id: 'notif', ic: '🔔', t: 'Notifications', p: 'Te prévenir quand un ami t\'invite ou t\'écrit, même appli fermée.', d: 'Passe par Google, qui reçoit un identifiant de ton téléphone et le prénom de ton ami, jamais le texte des messages.' },
    { id: 'mic', ic: '🎤', t: 'Micro', p: 'Pour le jeu « Crie, poulet ! » : le poulet avance quand tu cries.', d: 'Mesure seulement la force du son. Rien n\'est enregistré ni envoyé.' },
    { id: 'cam', ic: '📷', t: 'Appareil photo', p: 'Pour le jeu « Chasse aux couleurs » : trouver un objet de la bonne couleur.', d: 'Rien n\'est enregistré. L\'image n\'est envoyée que si une télé affiche la partie ; un bouton 📺 la coupe.' },
    { id: 'install', ic: '📦', t: 'Installer les mises à jour', p: 'L\'appli n\'est pas sur le Play Store : elle installe elle-même ses nouvelles versions.', d: 'Android te demande toujours de confirmer. L\'appli vérifie que la version vient bien de nous.' },
  ],
  can() { return !!(Bridge && Bridge.permState && !App.tv); },
  // ok : accordée · ask : à demander · blocked : refusée, à changer dans les réglages · none : absent de cet appareil
  state() {
    let s = {}; try { s = JSON.parse(Bridge.permState()); } catch (e) { }
    if (s.notif === 'ok' && !Notifs.on() && !Store.get('notifsVoulu', false)) s.notif = 'ask';   // permise par Android, mais pas activée ici
    return s;
  },
  rows(s) { return this.LIST.filter(x => s[x.id] && s[x.id] !== 'none'); },
  // au lancement : y a-t-il du nouveau à montrer ?
  check() {
    if (!this.can()) return false; const s = this.state(), seen = Store.get('permVues', []), had = Store.get('permOk', []), rows = this.rows(s);
    this.lost = rows.filter(x => s[x.id] !== 'ok' && had.includes(x.id)).map(x => x.id);
    this.remember(s); return this.lost.length > 0 || rows.some(x => s[x.id] !== 'ok' && !seen.includes(x.id));
  },
  remember(s) { Store.set('permOk', this.rows(s).filter(x => s[x.id] === 'ok').map(x => x.id)); },
  launch() {
    if (App._cls !== 'home' || Notifs.want || Chat.want || Online.room || document.querySelector('.modal')) return;   // une invitation ou une question passe avant
    if (this.check()) this.screen(true);
  },
  screen(first) {
    const s = screen('perms', home); this.first = !!first;
    s.append(header('Autorisations', home), U.h('p.pm-intro', null, 'Voici à quoi sert chaque autorisation. Aucune n\'est obligatoire : tu peux jouer sans, et changer d\'avis plus tard.'));
    this.box = U.h('div.pm-list'); s.append(this.box);
    s.append(U.h('p.pm-auto', null, 'Accordés d\'office par Android : Internet et WiFi (jouer à plusieurs) et vibreur. L\'appli ne demande ni ta position, ni tes contacts, ni tes photos.'),
      U.h('button.btn.big', { onclick: () => { Sfx.play('tap'); home(); } }, first ? 'Continuer' : 'Terminé'));
    Store.set('permVues', this.LIST.map(x => x.id)); this.paint();
  },
  paint() {
    if (!this.box || !this.box.isConnected) return; const s = this.state(); this.remember(s);
    this.box.replaceChildren(...this.rows(s).map(x => {
      const st = s[x.id], ok = st === 'ok', lost = !ok && (this.lost || []).includes(x.id);
      return U.h('div.pm-row' + (ok ? '.ok' : ''), null, U.h('span.pm-ic', { 'aria-hidden': 'true' }, x.ic),
        U.h('div.pm-tx', null, U.h('b', null, x.t), U.h('span', null, x.p), U.h('small', null, x.d), lost ? U.h('em', null, 'Ton téléphone a retiré cette autorisation.') : null,
          ok ? U.h('span.pm-ok', null, '✓ Accordée') : U.h('button.pm-go', { type: 'button', 'aria-label': (st === 'blocked' || x.id === 'install' ? 'Ouvrir les réglages : ' : 'Autoriser : ') + x.t, onclick: () => this.ask(x.id, st) }, st === 'blocked' || x.id === 'install' ? 'Ouvrir les réglages' : 'Autoriser')));
    }));
  },
  ask(id, st) {
    Sfx.play('tap');
    if (id === 'install' || st === 'blocked') return Bridge.permSettings(id);
    window.__perm = (k, ok) => { if (k === id) this.answer(id, ok); }; Bridge.askPerm(id);
  },
  answer(id, ok) {
    if (ok) {
      Sfx.play('good');
      if (id === 'notif') { Store.set('notifsVoulu', true); Notifs.wish(); } else Store.set(Sense.key(id), 1);   // déjà expliqué ici : le jeu ne le refera pas
    }
    this.paint();
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(() => Perms.paint(), 200); });   // retour des réglages
