/* Invitations appli fermée : le relais demande à Google de prévenir le téléphone d'un ami.
   Côté Android : Invitations.java et PushService.java. Rien n'est activé sans que le joueur l'ait demandé. */
'use strict';
const Notifs = {
  cfg: null,        // identité du projet Google, donnée par le relais ; absente : le serveur n'envoie pas de notifications
  busy: false, want: null, sent: {},
  can() { return !!(Bridge && Bridge.pushStart && this.cfg && !App.tv); },
  on() { return !!Store.get('notifs', false); },
  // à chaque connexion : l'adresse du téléphone a pu changer
  hello(m) {
    this.cfg = m.push || null; if (!m.uid || !Bridge || !Bridge.pushStart) return;
    if (this.cfg && this.on()) Bridge.pushStart(JSON.stringify(this.cfg), false); else this.wish();
    this.follow();
  },
  // accepté sur la page des autorisations : on termine dès que le serveur a donné l'identité du projet
  wish() { if (Store.get('notifsVoulu', false) && !this.on() && this.can() && !this.busy) { this.busy = true; Bridge.pushStart(JSON.stringify(this.cfg), false); } },
  async enable() {
    if (!this.can() || this.busy) return;
    if (!(await ask('Recevoir une notification quand un ami t\'invite ou t\'écrit, même appli fermée ? Seuls tes amis peuvent t\'en envoyer. Elle passe par Google, qui reçoit un identifiant de ton téléphone et le prénom de ton ami, jamais le texte des messages.', 'Activer', 'Plus tard'))) return;
    this.busy = true; this.asked = true; this.paint(); Bridge.pushStart(JSON.stringify(this.cfg), true);
  },
  disable() { Store.set('notifs', false); Store.set('notifsVoulu', false); Store.set('permOk', Store.get('permOk', []).filter(k => k !== 'notif')); Online.send({ t: 'push', tok: null }); if (Bridge && Bridge.pushStop) Bridge.pushStop(); toast('🔕 Tu ne seras plus prévenu appli fermée'); this.paint(); },
  async answer(o) {
    const asked = this.asked; this.asked = this.busy = false;
    if (o.ok) { Store.set('notifs', true); Store.set('notifsVoulu', false); Online.send({ t: 'push', tok: o.token }); if (asked) { Sfx.play('good'); toast('🔔 C\'est activé : tes amis peuvent te prévenir', 3000); } }
    else if (o.err === 'refus') {
      Store.set('notifsVoulu', false);
      if (!asked) { Store.set('notifs', false); Online.send({ t: 'push', tok: null }); }   // coupé depuis les réglages du téléphone
      else if (await ask('Les notifications sont bloquées pour cette appli. Tu peux les autoriser dans les réglages du téléphone, puis revenir ici.', 'Ouvrir les réglages', 'Plus tard')) Bridge.pushSettings();
    } else if (asked) toast('Google ne répond pas : vérifie ta connexion et que les services Google Play sont présents sur ce téléphone.', 4500);
    this.paint();
  },
  paint() { document.querySelectorAll('.nt-box').forEach(b => this.fill(b)); },
  // interrupteur ; discret : seulement une proposition tant que ce n'est pas activé
  box(cls) { const b = U.h('div.nt-box' + (cls || '')); this.fill(b); return b; },
  fill(b) {
    b.innerHTML = ''; if (!this.can()) return; const on = this.on();
    if (b.classList.contains('home') && (on || !Online.friends || !Online.friends.friends.length || Store.get('notifsNon', false))) return;
    if (b.classList.contains('home')) return b.append(U.h('button.nt-go', { type: 'button', disabled: this.busy, onclick: () => { Sfx.play('tap'); this.enable(); } }, this.busy ? '⏳ Activation…' : '🔔 Être prévenu quand un ami m\'invite'), U.h('button.nt-x', { type: 'button', 'aria-label': 'Ne plus proposer', onclick: () => { Store.set('notifsNon', true); this.paint(); } }, '✕'));
    b.append(U.h('button.hf-sw' + (on ? '.on' : ''), { type: 'button', disabled: this.busy, 'aria-pressed': String(on), onclick: () => { Sfx.play('tap'); on ? this.disable() : this.enable(); } }, U.h('i'), this.busy ? 'Activation…' : on ? '🔔 Prévenu même appli fermée' : '🔕 Pas prévenu quand l\'appli est fermée'));
  },
  // prévenir un ami hors ligne
  told(f) { return Date.now() - (this.sent[f.uid] || 0) < 120000; },
  async ring(f) {
    const n = f.name || f.pseudo; Sfx.play('tap');
    if (this.told(f)) return toast(n + ' est déjà prévenu : laisse-lui le temps d\'arriver');
    if (!Online.room && !(await ask(n + ' n\'a pas l\'appli ouverte. Lui envoyer une notification ? Tu l\'attends dans ton salon.', '🔔 Prévenir'))) return;
    if (!App.profile.name) { App.profile.name = 'Joueur ' + (1 + U.rnd(99)); saveProfile(); Presence.hi(); }
    if (!Online.send({ t: 'ring', uid: f.uid })) return toast('Pas encore connecté au serveur…');
    this.sent[f.uid] = Date.now(); refreshOnlineLists(); setTimeout(() => refreshOnlineLists(), 121000);
  },
  rung(m) { Sfx.play('good'); toast('🔔 ' + m.name + ' est prévenu. Garde l\'appli ouverte en l\'attendant.', 4000); },
  failed() { this.sent = {}; refreshOnlineLists(); },
  // on a touché une notification : on rejoint le salon de cet ami dès que la connexion est là
  tapped() { const u = Bridge && Bridge.takeInvite ? Bridge.takeInvite() : ''; const old = Store.get('invEnCours', null); if (App.tv) return;
    // la page a pu se recharger entre-temps (mise à jour des jeux) : on n'oublie pas l'invitation touchée
    if (u) Store.set('invEnCours', { u, t: Date.now() }); else if (!old || Date.now() - old.t > 60000 || this.want) return;
    this.want = u || old.u; if (!Presence.on()) Presence.set(true); if (!Online.ok) toast('Connexion au salon de ton ami…', 3000); this.follow(); },
  async follow() {
    const u = this.want; if (!u || !Online.ok || !Online.me) return; this.want = null; Store.set('invEnCours', null);
    if ((Online.room || Presence.playing()) && !(await ask('Quitter la partie en cours pour rejoindre ton ami ?', 'Rejoindre', 'Rester ici'))) return;
    document.querySelectorAll('.modal').forEach(m => m.remove()); Online.send({ t: 'joinf', uid: u });
  },
};
window.__push = s => { try { Notifs.answer(JSON.parse(s)); } catch (e) { console.error(e); } };
window.__invite = () => Notifs.tapped();
