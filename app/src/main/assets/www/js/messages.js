/* Messagerie entre amis : petits messages texte. Le relais les garde 30 jours (server/messages.js).
   Le texte est toujours affiché tel quel (textContent) : ni lien à toucher, ni image. */
'use strict';
const Chat = {
  uid: null, list: [], want: null, box: null, back: null,
  QUICK: ['On joue ? 🎲', 'J\'arrive !', 'Plus tard', 'Bravo ! 🎉', 'Revanche !', '👍', '😂', '❤️'],
  EMOJI: (() => { try { return new RegExp('^[^\\p{L}\\p{N}\\p{P}<>=+$]{1,8}$', 'u'); } catch (e) { return null; } })(),   // seulement des emojis : en grand
  MAX: 300,
  // coupée sur ce téléphone, ou serveur pas encore à jour : pas de messagerie
  ready() { return !!(Online.me && Online.me.msg != null); },
  on() { return !!(Online.me && Online.me.msg); },
  friend(u) { return Online.friends ? Online.friends.friends.find(f => f.uid === u) : null; },
  unread() { return this.on() && Online.friends ? Online.friends.friends.reduce((n, f) => n + (f.un || 0), 0) : 0; },
  btn(f, back) {
    return U.h('button.ch-btn' + (f.un ? '.new' : ''), { type: 'button', 'aria-label': 'Écrire à ' + (f.name || f.pseudo) + (f.un ? ', ' + f.un + ' message' + (f.un > 1 ? 's' : '') + ' non lu' + (f.un > 1 ? 's' : '') : ''), onclick: () => { Sfx.play('tap'); this.open(f.uid, back); } }, '💬', f.un ? U.h('i', null, f.un > 9 ? '9+' : String(f.un)) : null);
  },
  // accueil : « Lucie t'a écrit »
  home() {
    const fs = this.on() && Online.ok && Online.friends ? Online.friends.friends.filter(f => f.un) : []; if (!fs.length) return null;
    const n = this.unread();
    return U.h('button.ch-home', { type: 'button', onclick: () => { Sfx.play('tap'); fs.length === 1 ? this.open(fs[0].uid, home) : friendsScreen(home); } }, '💬 ' + (fs.length === 1 ? (fs[0].name || fs[0].pseudo) + ' t\'a écrit' : n + ' messages non lus'), n > 1 && fs.length === 1 ? ' (' + n + ')' : '', U.h('span', null, 'Lire ›'));
  },
  sw() { const on = this.on(); return U.h('button.hf-sw' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': String(on), onclick: async () => {
    Sfx.play('tap'); if (on && !(await ask('Couper la messagerie ? Tes amis ne pourront plus t\'écrire.', 'Couper'))) return; Online.send({ t: 'nomsg', on });
  } }, U.h('i'), on ? '💬 Mes amis peuvent m\'écrire' : '💬 Messagerie coupée'); },

  open(uid, back) {
    const f = this.friend(uid); if (!f) return toast('Ce joueur n\'est plus dans tes amis');
    this.uid = uid; this.list = null; this.back = back || (() => friendsScreen(home));
    const go = () => { this.uid = null; this.back(); }, s = screen('chat', go), n = f.name || f.pseudo;
    this.head = U.h('div.ch-head'); this.box = U.h('div.ch-list', { role: 'log', 'aria-live': 'polite' });
    this.input = U.h('input.ch-in', { type: 'text', placeholder: 'Ton message', maxlength: this.MAX, autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Message pour ' + n });
    this.input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) this.say(this.input.value, true); });
    this.quick = U.h('div.ch-quick', null, this.QUICK.map(q => U.h('button', { type: 'button', onclick: () => this.say(q) }, q)));
    this.foot = U.h('div.ch-foot', null, this.quick, U.h('div.ch-row', null, this.input, U.h('button.ch-send', { type: 'button', 'aria-label': 'Envoyer', onclick: () => this.say(this.input.value, true) }, '➤')));
    this.off = U.h('div.ch-off.hidden');
    s.append(U.h('div.ch-top', null, U.h('button.icon-btn.back', { onclick: go, 'aria-label': 'Retour' }, mIcon('back', 26)), this.head, U.h('button.fr-more', { 'aria-label': 'Plus', onclick: () => this.more() }, '⋯')), this.box, this.off, this.foot);
    this.paint(); this.draw(); Online.send({ t: 'msgs', uid });
    if (Bridge && Bridge.clearNote) Bridge.clearNote('msg:' + uid);
  },
  live() { return this.uid && App._cls === 'chat'; },
  // en-tête : l'ami, son statut, et l'inviter
  paint() {
    if (!this.live()) return; const f = this.friend(this.uid);
    if (!f) { toast('Ce joueur n\'est plus dans tes amis'); this.uid = null; return this.back(); }
    this.head.replaceChildren(U.h('span.av-small', null, f.av || '🙂', frDot(f)), U.h('span.bn', null, f.name || f.pseudo, U.h('small', null, f.on ? (f.busy ? 'en partie' : 'en ligne') : 'hors ligne')), f.on || f.bell ? friendInviteBtn(f) : '');
    const why = !Online.ok ? 'Connexion au serveur…' : !this.on() ? 'La messagerie est coupée sur ton téléphone. Tu peux la remettre dans Mes amis.' : f.nm ? (f.name || f.pseudo) + ' n\'utilise pas la messagerie.' : '';
    this.off.textContent = why; this.off.classList.toggle('hidden', !why); this.foot.classList.toggle('hidden', !!why && Online.ok);
  },
  draw() {
    const L = this.list, b = this.box; b.innerHTML = '';
    if (!L) return b.append(U.h('div.ch-empty', null, 'Chargement…'));
    if (!L.length) return b.append(U.h('div.ch-empty', null, 'Aucun message pour l\'instant. Dis bonjour ! 👋', U.h('small', null, 'Ne donne jamais ton adresse, ton école, ton téléphone ou un mot de passe. Si un message te met mal à l\'aise, montre-le à un adulte.')));
    let day = ''; L.forEach(m => { const d = new Date(m.t), k = d.toDateString(); if (k !== day) { day = k; b.append(U.h('div.ch-day', null, this.day(d))); } b.append(U.h('div.ch-msg' + (m.f === this.uid ? '' : '.me') + (this.EMOJI && this.EMOJI.test(m.x) ? '.big' : ''), null, U.h('p', null, m.x), U.h('time', null, d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0')))); });
    b.scrollTop = b.scrollHeight;
  },
  day(d) { const n = new Date(), k = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return k === 0 ? 'Aujourd\'hui' : k === 1 ? 'Hier' : d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); },
  say(x, typed) {
    x = String(x || '').trim(); if (!x || !this.uid) return;
    if (!Online.send({ t: 'say', uid: this.uid, x })) return toast('Pas encore connecté au serveur…');
    Sfx.play('tap'); if (typed) { this.input.value = ''; this.input.focus(); }
  },
  more() {
    const f = this.friend(this.uid); if (!f) return; const n = f.name || f.pseudo, u = f.uid, shut = () => md.remove();
    const md = U.h('div.modal.fr-sheet', null, U.h('div.inv-av', null, f.av || '🙂'), U.h('p.ask', null, n + ' (@' + f.pseudo + ')'),
      U.h('button.btn.ghost', { onclick: async () => { shut(); if (await ask('Effacer cette conversation de ton côté ?', 'Effacer')) { Online.send({ t: 'wipe', uid: u }); toast('Conversation effacée'); } } }, 'Effacer la conversation'),
      U.h('button.btn.ghost', { onclick: async () => { shut(); if (await ask('Retirer ' + n + ' de tes amis ? Vos messages seront effacés.', 'Retirer')) Online.send({ t: 'unfriend', uid: u }); } }, 'Retirer de mes amis'),
      U.h('button.btn.ghost.danger', { onclick: async () => { shut(); if (await ask('Bloquer ' + n + ' ? Il ne pourra plus t\'écrire, te trouver ni t\'inviter. Vos messages seront effacés : montre-les d\'abord à un adulte si besoin.', 'Bloquer')) Online.send({ t: 'block', uid: u }); } }, '🚫 Bloquer'),
      U.h('button.btn', { onclick: shut }, 'Fermer'));
    document.body.append(md);
  },

  /* reçu du relais */
  msgs(m) { const f = this.friend(m.uid); if (f) f.un = 0; if (this.live() && m.uid === this.uid) { this.list = m.list || []; this.draw(); } },
  said(m) {
    const mine = m.m.f !== m.uid, f = this.friend(m.uid);
    if (this.live() && m.uid === this.uid) {
      if (this.list && !this.list.some(x => x.i === m.m.i)) { this.list.push(m.m); this.draw(); }
      if (!mine) { Sfx.play('flip'); if (!document.hidden) Online.send({ t: 'seen', uid: m.uid }); else if (f) f.un = (f.un || 0) + 1; }
      return;
    }
    if (mine || !f) return; f.un = (f.un || 0) + 1;
    if (!App.tv) { if (App._cls !== 'play') Sfx.play('turn'); toast('💬 ' + (f.name || f.pseudo) + ' t\'a écrit', 2600); }   // en partie : discret, et jamais le texte
    fillHomeFriends(); refreshOnlineLists(); const v = Online.ui.friendsView; if (v && App._cls === 'friends') v.draw();
  },
  shown() { if (!document.hidden && this.live()) { const f = this.friend(this.uid); if (f && f.un) { f.un = 0; Online.send({ t: 'seen', uid: this.uid }); } } },

  /* notification touchée : « msg:identifiant » */
  tapped() { let g = ''; try { g = Bridge && Bridge.takeGo ? Bridge.takeGo() : ''; } catch (e) { } if (!/^msg:/.test(g) || App.tv) return; this.want = g.slice(4); if (!Presence.on()) Presence.set(true); this.follow(); },
  follow() {
    if (!this.want || !Online.ok || !Online.friends) return; const u = this.want; this.want = null;
    if (Online.room || Presence.playing() || App.lobby) return toast('💬 Message à lire dans Mes amis, après la partie', 3000);
    this.open(u, home);
  },
};
window.__go = () => Chat.tapped();
document.addEventListener('visibilitychange', () => Chat.shown());
