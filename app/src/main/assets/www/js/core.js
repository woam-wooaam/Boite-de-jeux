/* La Boîte à Jeux — noyau : utilitaires, sons, moteur de partie, vue de jeu */
'use strict';

// composants WebView anciens (avant la version 86) : méthode absente, plusieurs écrans restaient vides
if (typeof Element !== 'undefined' && !Element.prototype.replaceChildren) Element.prototype.replaceChildren = function (...n) { while (this.lastChild) this.removeChild(this.lastChild); this.append(...n); };

const GAMES = {};          // registre des jeux : GAMES[id] = module
const GAME_ORDER = [];
function registerGame(g) { GAMES[g.id] = g; if (!g.special) GAME_ORDER.push(g.id); }   // special : grand mode à part, hors de la liste des mini-jeux

const PCOLORS = ['#ff4d6d', '#3a86ff', '#ffbe0b', '#2ec4b6'];
const PCOLOR_NAMES = ['Rouge', 'Bleu', 'Jaune', 'Vert'];
const AVATARS = ['🦊', '🐼', '🐸', '🐯', '🐵', '🐨', '🦁', '🐷', '🐰', '🐙', '🦄', '🐲', '🐻', '🐧', '🦉', '🐶'];
const BOT_NAMES = ['Robotin', 'Bip-Bip', 'Zorglub', 'Gizmo'];

const U = {
  rnd: n => Math.floor(Math.random() * n),
  choice: a => a[Math.floor(Math.random() * a.length)],
  shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
  range: n => Array.from({ length: n }, (_, i) => i),
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
  esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
  // h('div.cls#id', {onclick, style, ...}, ...enfants)
  h(sel, props, ...kids) {
    sel = String(sel).trim().replace(/\s+/g, '.'); // 'a b' = classes a et b
    const m = sel.match(/^([a-z0-9]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || 'div');
    if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, t, v) => { if (t === '.') el.classList.add(v); else el.id = v; });
    if (props) for (const k in props) {
      const v = props[k];
      if (v == null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' && typeof v === 'object') { for (const sk in v) { if (sk.startsWith('--')) el.style.setProperty(sk, v[sk]); else el.style[sk] = v[sk]; } }
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'class') el.className += ' ' + v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) { if (kid == null || kid === false) continue; el.append(kid instanceof Node ? kid : document.createTextNode(kid)); }
    return el;
  },
  svg(tag, attrs, ...kids) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs || {}) { const v = attrs[k]; if (v == null) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v); }
    for (const kid of kids.flat()) if (kid) el.append(kid);
    return el;
  },
  // clic rapide (pointerdown) pour les jeux de réflexe
  tap(el, fn) { el.addEventListener('pointerdown', e => { e.preventDefault(); fn(e); }); return el; },
  fmtTime(ms) { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); },
};

/* ---------- Réglages persistés ---------- */
const Store = {
  get(k, d) { try { const v = localStorage.getItem('bj_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('bj_' + k, JSON.stringify(v)); } catch (e) { } },
};

/* ---------- Pont Android (absent dans un navigateur) ---------- */
const Bridge = window.AndroidBridge || null;
function vibrate(ms) {
  if (!Store.get('vibe', true)) return;
  try { if (Bridge && Bridge.vibrate) Bridge.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { }
}

/* ---------- Sons synthétisés (aucun fichier) ---------- */
const Sfx = {
  ctx: null,
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  tone(f, d, type = 'sine', vol = 0.15, delay = 0, slide = 0) {
    const c = this.ensure(); if (!c) return;
    const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + d + 0.02);
  },
  play(name) {
    if (!Store.get('sound', true)) return;
    const T = (...a) => this.tone(...a);
    switch (name) {
      case 'tap': T(660, 0.06, 'triangle', 0.12); break;
      case 'move': T(440, 0.08, 'triangle', 0.12); break;
      case 'good': T(660, 0.1, 'triangle'); T(990, 0.15, 'triangle', 0.15, 0.08); break;
      case 'bad': T(200, 0.25, 'sawtooth', 0.08, 0, -80); vibrate(120); break;
      case 'win': [523, 659, 784, 1046].forEach((f, i) => T(f, 0.22, 'triangle', 0.15, i * 0.12)); vibrate(200); break;
      case 'lose': [400, 330, 260].forEach((f, i) => T(f, 0.25, 'sine', 0.12, i * 0.15)); break;
      case 'eat': T(880, 0.07, 'square', 0.06, 0, 300); break;
      case 'dice': for (let i = 0; i < 5; i++) T(300 + U.rnd(400), 0.04, 'square', 0.05, i * 0.05); break;
      case 'boom': T(120, 0.4, 'sawtooth', 0.15, 0, -90); vibrate(150); break;
      case 'splash': T(900, 0.2, 'sine', 0.06, 0, -600); break;
      case 'flip': T(520, 0.05, 'triangle', 0.08); break;
      case 'turn': T(587, 0.09, 'triangle', 0.14); T(880, 0.16, 'triangle', 0.14, 0.09); vibrate(60); break;
      case 'up': [400, 500, 600, 800].forEach((f, i) => T(f, 0.1, 'triangle', 0.12, i * 0.06)); break;
      case 'down': T(700, 0.5, 'sine', 0.12, 0, -550); break;
      case 'crown': T(784, 0.12, 'triangle'); T(1175, 0.2, 'triangle', 0.15, 0.1); break;
      case 'count': T(520, 0.12, 'square', 0.08); break;
      case 'go': T(1040, 0.25, 'square', 0.08); break;
      case 'pew': T(1500, 0.16, 'square', 0.04, 0, -1200); T(900, 0.12, 'sawtooth', 0.03, 0.02, -600); break;
    }
  },
};

/* ---------- Toast ---------- */
function toast(msg, ms = 2200) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}

/* Ajoute un effet sonore à l'état (joué chez tout le monde) */
function fx(s, name) { (s.fx || (s.fx = [])).push(name); }
/* Niveau propre à chaque joueur (1 facile, 2 normal, 3 difficile), posé par La Course aux étoiles dans players[i].lv ; sans lui, rien ne change.
   lvRob : force du robot p · lvMix : coup de pouce ou handicap d'un joueur humain (les robots gardent la valeur normale) */
const lvOf = (s, p) => (s.players[p] && +s.players[p].lv) || 0;
const lvRob = (s, p) => String(lvOf(s, p) || s.lvl || '2');
const lvMix = (s, p, easy, normal, hard) => { const l = s.players[p] && !s.players[p].bot ? lvOf(s, p) : 0; return l === 1 ? easy : l === 3 ? hard : normal; };
function pname(s, p) { const pl = s.players[p]; return pl ? pl.avatar + ' ' + pl.name : '?'; }

/* =========================================================
   Session : fait tourner une partie (appareil unique ou hôte)
   ========================================================= */
class Session {
  constructor(gameId, players, opts, onEmit) {
    this.game = GAMES[gameId]; this.gameId = gameId;
    this.players = players.map((p, i) => ({ name: p.name, avatar: p.avatar, bot: !!p.bot, color: PCOLORS[i] }));
    this.opts = opts || {}; this.onEmit = onEmit; this.botAt = {};
    // Avant chaque partie : les règles s'affichent chez tout le monde, et on attend que chacun ait fermé la fenêtre
    this.gate = typeof document !== 'undefined';
  }
  start() {
    this.stop();
    if (this.gate) {
      this.gameNo = (this.gameNo || 0) + 1;
      this.state = { $rules: true, gameNo: this.gameNo, players: JSON.parse(JSON.stringify(this.players)), ready: this.players.map(p => !!p.bot), since: Date.now(), fx: [], opts: this.opts };
      this.emit();
      return this.gateCheck();
    }
    this.begin();
  }
  /* reprend une partie sauvegardée, sans repasser par les règles */
  restore(state) {
    this.stop(); this.botAt = {};
    this.state = state; state.fx = []; this.gameNo = state.gameNo = (state.gameNo || 0) + 1;
    if (this.game.restored) this.game.restored(state, Date.now());
    this.emit(); this.timer = setInterval(() => this.tick(), 50);
  }
  gateCheck() { const s = this.state; if (s && s.$rules && s.ready.every((r, i) => r || s.players[i].bot)) this.begin(); }
  begin() {
    this.stop();
    this.state = this.game.init(JSON.parse(JSON.stringify(this.players)), this.opts, Date.now());
    this.state.players = this.state.players || JSON.parse(JSON.stringify(this.players));
    this.state.fx = this.state.fx || [];
    this.botAt = {};
    this.gameNo = (this.gameNo || 0) + 1; this.state.gameNo = this.gameNo;
    this.emit();
    this.timer = setInterval(() => this.tick(), 50);
  }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
  act(p, a) {
    const s = this.state; if (!s || p == null || p < 0) return;
    if (s.$rules) {   // fenêtre des règles : « j'ai compris », ou l'hôte lance sans attendre
      if (a && a.$ready != null && s.players[p]) { s.ready[p] = !!a.$ready; this.emit(); this.gateCheck(); }
      else if (a && a.$go) this.begin();
      return;
    }
    if (a && a.$resign) return this.resign(p);
    if (s.over && !(a && a.force)) return;
    if (s.players[p] && s.players[p].resigned) return;
    let ok = false;
    try { ok = this.game.act(s, p, a, Date.now()); } catch (e) { console.error(e); }
    if (ok) this.emit();
  }
  /* Un joueur capitule. S'il ne reste qu'un camp, la partie s'arrête et ce camp gagne ;
     sinon un robot finit la partie à sa place, sans pouvoir gagner pour lui. */
  resign(p) {
    const s = this.state, g = this.game;
    if (!s || s.over || !s.players[p] || s.players[p].resigned) return;
    const pl = s.players[p];
    pl.resigned = true; fx(s, 'bad');
    s.resignNote = '🏳️ ' + pl.avatar + ' ' + pl.name + ' a capitulé';
    const alive = s.players.map((_, i) => i).filter(i => !s.players[i].resigned);
    const side = i => g.side ? g.side(s, i) : i;
    const coop = g.coop ? g.coop(s) : false;
    if (coop || s.players.length === 1 || !alive.length) {
      s.over = true; s.draw = false; s.winners = []; s.msg = s.resignNote + (coop && s.players.length > 1 ? '<br>L\'équipe a perdu.' : '');
    } else if (new Set(alive.map(side)).size <= 1) {
      s.over = true; s.draw = false; s.winners = alive; s.msg = s.resignNote;
    } else {
      pl.bot = true;   // un robot termine la partie pour lui
    }
    this.emit();
  }
  setBot(p, bot) { if (this.state && this.state.players[p] && !this.state.players[p].resigned) { this.state.players[p].bot = bot; this.emit(); this.gateCheck(); } }
  tick() {
    const s = this.state; if (!s) return;
    const now = Date.now(); let ch = false;
    if (this.game.tick && !s.over) { try { ch = this.game.tick(s, now) || ch; } catch (e) { console.error(e); } }
    if (!s.over && this.game.waiting && this.game.bot) {
      const want = this.game.waiting(s) || [];
      for (const p of want) {
        if (!s.players[p] || !s.players[p].bot) { delete this.botAt[p]; continue; }
        if (!this.botAt[p]) this.botAt[p] = now + ((typeof this.game.botDelay === 'function' ? this.game.botDelay(s, p) : this.game.botDelay) || 700) + U.rnd(400);
        else if (now >= this.botAt[p]) {
          delete this.botAt[p];
          let a = null; try { a = this.game.bot(s, p, now); } catch (e) { console.error(e); }
          if (a) { try { ch = this.game.act(s, p, a, now) || ch; } catch (e) { console.error(e); } }
        }
      }
    }
    if (ch) this.emit();
  }
  emit() {
    const s = this.state;
    // fin normale avec des joueurs qui ont capitulé : ils ne peuvent pas gagner
    if (s.over && s.resolvedNo !== s.gameNo && s.players.some(p => p.resigned)) {
      s.resolvedNo = s.gameNo;
      const ok = i => !s.players[i].resigned;
      if ((s.winners || []).some(i => !ok(i))) {
        let w = s.winners.filter(ok);
        if (!w.length) {
          const alive = s.players.map((_, i) => i).filter(ok);
          const sc = i => this.game.rankOf ? this.game.rankOf(s, i) : parseFloat(this.game.score ? this.game.score(s, i) : NaN);
          if (alive.length && alive.every(i => !isNaN(sc(i)))) { const m = Math.max(...alive.map(sc)); w = alive.filter(i => sc(i) === m); }
          else if (alive.length > 1) s.draw = true;
          else w = alive;
        }
        s.winners = w;
      }
      if (s.resignNote && !(s.msg || '').includes(s.resignNote)) s.msg = (s.msg ? s.msg + '<br>' : '') + s.resignNote;
    }
    s.now = Date.now(); s.seq = (s.seq || 0) + 1;
    if (this.onEmit) this.onEmit(s);
    s.fx = [];
  }
}

/* =========================================================
   GameView : affiche une partie (local, hôte ou invité)
   ========================================================= */
/* Face à face : victoires entre deux joueurs (humains), gardées sur ce téléphone */
const H2H = {
  key(n) { return String(n || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' '); },
  all() { return Store.get('h2h', {}); },
  names() { return Store.get('h2hNames', {}); },
  // résultat entre deux joueurs : 0 = le 1er gagne, 1 = le 2e gagne, 2 = égalité, -1 = rien à compter
  outcome(s, i, j) {
    if (s.draw) return 2;
    const w = s.winners || [], a = w.includes(i), b = w.includes(j);
    return a && !b ? 0 : b && !a ? 1 : -1;
  },
  record(gameId, s) {
    const seen = {}, hum = [];
    s.players.forEach((p, i) => { const k = this.key(p.name); if (!p.bot && k && !seen[k]) { seen[k] = 1; hum.push({ p, i, k }); } });
    if (hum.length < 2) return;
    const db = this.all(), nm = this.names(), now = Date.now();
    hum.forEach(o => { nm[o.k] = { n: o.p.name, a: o.p.avatar }; });
    for (let x = 0; x < hum.length; x++) for (let y = x + 1; y < hum.length; y++) {
      const [A, B] = hum[x].k < hum[y].k ? [hum[x], hum[y]] : [hum[y], hum[x]];
      const id = A.k + '|' + B.k, d = db[id] || (db[id] = { t: [0, 0, 0, 0], g: {}, last: 0 });
      const gg = d.g[gameId] || (d.g[gameId] = [0, 0, 0, 0]);
      const r = this.outcome(s, A.i, B.i);
      d.t[3]++; gg[3]++; if (r >= 0) { d.t[r]++; gg[r]++; }
      d.last = now;
    }
    Store.set('h2h', db); Store.set('h2hNames', nm);
  },
  // bilan vu depuis le joueur k1 : [victoires k1, victoires k2, nuls, parties]
  pair(k1, k2) {
    const swap = k1 > k2, d = this.all()[swap ? k2 + '|' + k1 : k1 + '|' + k2];
    if (!d) return null;
    return swap ? [d.t[1], d.t[0], d.t[2], d.t[3]] : d.t.slice();
  }
};

/* Encadré d'un joueur en partie, façon Mario Party : avatar dans un cadre à sa couleur,
   médaille de classement, prénom en bandeau, score avec une étoile. */
const CHIP_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.5 7 .8-5.2 4.8 1.4 7L12 17.8 5.8 21l1.4-7L2 9.3l7-.8z"/></svg>';
const RANK_TXT = ['', '1er', '2e', '3e', '4e'];
function chipRanks(scores, lowWins) {
  // médailles seulement pour des scores tous chiffrés et pas tous égaux
  if (scores.length < 2 || !scores.every(v => typeof v === 'number' && isFinite(v))) return scores.map(() => 0);
  if (scores.every(v => v === scores[0])) return scores.map(() => 0);
  return scores.map(v => 1 + scores.filter(w => lowWins ? w < v : w > v).length);
}
function playerChip(p, o) {
  const num = typeof o.sc === 'number';
  const sc = o.sc == null ? null : num ? U.h('span.sc', { html: CHIP_STAR + '<b>' + o.sc + '</b>' }) : U.h('span.sc.txt', null, String(o.sc));
  return U.h('div.chip' + (o.cls || ''), { style: { '--pc': p.color } },
    U.h('span.fr', null,
      U.h('span.av', null, p.avatar),
      o.rank ? U.h('span.rk.r' + o.rank, null, RANK_TXT[o.rank]) : null,
      o.tag ? U.h('span.tg' + (o.tag === 'toi' ? '.me' : ''), null, o.tag) : null),
    U.h('span.nm', null, p.name),
    sc);
}

class GameView {
  /* cfg: { gameId, me: [indices locaux] | 'humans', mono, canRestart, onAct(p,a), onRestart(), onQuit(), onLobby() } */
  constructor(root, cfg) {
    this.cfg = cfg; this.game = GAMES[cfg.gameId]; this.shownFor = -1; this.clockOff = 0;
    root.innerHTML = '';
    this.el = U.h('div.game-screen.s-' + cfg.gameId); this.el._gv = this;
    this.head = U.h('div.game-head');
    this.chips = U.h('div.chips');
    this.status = U.h('div.status');
    this.body = U.h('div.game-body.g-' + cfg.gameId);
    this.cover = U.h('div.cover.hidden');
    this.overlay = U.h('div.overlay.hidden');
    const quit = U.h('button.icon-btn', { onclick: () => cfg.onQuit(), title: 'Quitter' }, '✕');
    const help = U.h('button.icon-btn', { onclick: () => this.showHelp(), title: 'Règles' }, '?');
    this.flag = U.h('button.icon-btn.resign-btn.hidden', { onclick: () => this.askResign(), title: 'Capituler' }, '🏳️');
    this.head.append(U.h('div.head-l', null, quit, this.flag), this.title = U.h('div.game-title', null, this.game.emoji + ' ' + this.game.name), U.h('div.head-r', null, help));
    this.toast = U.h('div.turn-toast.hidden');
    this.el.append(this.head, this.chips, this.status, this.body, this.toast, this.cover, this.overlay);
    root.append(this.el);
  }
  now() { return Date.now() + this.clockOff; }
  resigners(s) {
    if (!s || s.over) return [];
    const m = this.cfg.me === 'humans' ? s.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0) : (this.cfg.me || []);
    return m.filter(i => s.players[i] && !s.players[i].resigned);
  }
  askResign() {
    const s = this.state, who = this.resigners(s);
    if (!who.length) return;
    const g = this.game, n = s.players.length;
    const alive = s.players.filter(p => !p.resigned).length;
    const what = (g.coop && g.coop(s)) ? 'La partie s\'arrête : toute l\'équipe perd.'
      : n === 1 ? 'La partie s\'arrête et compte comme perdue.'
      : alive > 2 && !g.side ? 'Tu ne pourras plus gagner : un robot finit la partie à ta place.'
      : 'Ton adversaire gagne la partie.';
    const close = () => box.remove();
    const pick = p => { close(); Sfx.play('bad'); this.cfg.onAct(p, { $resign: true }); };
    const box = U.h('div.modal.resign-modal', null,
      U.h('div.over-emoji', null, '🏳️'),
      U.h('h2', null, who.length > 1 ? 'Qui capitule ?' : 'Capituler ?'),
      U.h('p', null, what),
      who.length > 1
        ? U.h('div.resign-who', null, who.map(i => U.h('button.btn.big', { style: { '--pc': s.players[i].color }, onclick: () => pick(i) }, s.players[i].avatar + ' ' + s.players[i].name)))
        : U.h('button.btn.big.danger', { onclick: () => pick(who[0]) }, '🏳️ Je capitule'),
      U.h('button.btn.ghost', { onclick: close }, 'Continuer à jouer'));
    this.el.append(box);
  }
  showHelp() {
    const g = this.cur || this.game;   // pendant un mini-jeu : ses règles à lui
    const box = U.h('div.modal', null,
      U.h('h2', null, g.emoji + ' ' + g.name),
      U.h('div.rules', { html: g.rules }),
      U.h('button.btn.big', { onclick: () => box.remove() }, 'Compris !'));
    this.el.append(box);
  }
  /* Avant la partie : les règles, et qui est prêt. La partie démarre quand tout le monde a touché « J'ai compris ». */
  showGate(s) {
    const g = this.game, me = this.me(s);
    this.overlay.classList.add('hidden'); this.cover.classList.add('hidden');
    this.status.style.display = 'none';
    this.chips.innerHTML = '';
    s.players.forEach((p, i) => this.chips.append(playerChip(p, {
      cls: s.ready[i] || p.bot ? '.ready' : '.active', tag: p.bot ? 'IA' : me.includes(i) && !this.cfg.mono ? 'toi' : null,
      sc: s.ready[i] || p.bot ? 'Prêt' : '…'
    })));
    this.flag.classList.add('hidden');
    if (!this.gateBox || this.gateNo !== s.gameNo) {
      if (this.gateBox) this.gateBox.remove();
      this.gateNo = s.gameNo;
      // zone de jeu neuve : la partie précédente (et ses animations) ne laisse rien derrière elle
      const nb = U.h('div.game-body.g-' + this.cfg.gameId); this.body.replaceWith(nb); this.body = nb;
      this.el.querySelectorAll('.modal:not(.gate-modal)').forEach(m => m.remove());
      this.gateBtn = U.h('div.gate-act');
      this.gateWho = U.h('div.gate-who');
      this.stopDemo();
      const demoBox = U.h('div.gate-demo');
      this.gateBox = U.h('div.modal.gate-modal', null,
        demoBox,
        U.h('h2', null, 'Comment jouer ?'),
        U.h('div.gate-name', null, g.emoji + ' ' + g.name),
        U.h('div.rules', { html: g.rules }),
        this.gateWho, this.gateBtn);
      this.el.append(this.gateBox);
      this.startDemo(demoBox, s);
    }
    const mine = me.filter(i => s.players[i] && !s.players[i].bot), ready = mine.every(i => s.ready[i]);
    const waiting = s.players.map((p, i) => i).filter(i => !s.ready[i] && !s.players[i].bot);
    const humans = s.players.filter(p => !p.bot).length;
    this.gateBox.classList.toggle('multi', humans > 1);
    this.gateWho.innerHTML = ''; this.gateBtn.innerHTML = '';
    if (humans > 1) {
      // à plusieurs : la liste de tout le monde, prêt ou pas prêt, et un bouton « Prêt » pour chaque joueur de cet appareil
      s.players.forEach((p, i) => {
        const ok = s.ready[i] || p.bot, local = mine.includes(i);
        const btn = !local ? U.h('span.gate-st', null, ok ? '✓ Prêt' : '⏳ Pas prêt')
          : U.h('button.gate-rb' + (ok ? '.on' : ''), { onclick: () => { Sfx.play(ok ? 'tap' : 'good'); this.cfg.onAct(i, { $ready: ok ? 0 : 1 }); } }, ok ? '✓ Prêt' : 'Je suis prêt');
        this.gateWho.append(U.h('div.gate-row' + (ok ? '.ok' : '') + (local ? '.me' : ''), { style: { '--pc': p.color } },
          U.h('span.gate-av', null, p.avatar), U.h('div.gate-in', null, U.h('span.gate-nm', null, p.name + (p.bot ? ' 🤖' : '') + (local && !this.cfg.mono ? ' (moi)' : '')), btn)));
      });
      const n = s.players.filter((p, i) => s.ready[i] || p.bot).length;
      this.gateBtn.append(U.h('p.gate-wait', null, waiting.length ? (n + ' / ' + s.players.length + ' prêts') : 'C\'est parti !'));
    } else if (mine.length && !ready) {
      this.gateBtn.append(U.h('button.btn.big', { onclick: () => { Sfx.play('tap'); mine.forEach(i => this.cfg.onAct(i, { $ready: 1 })); } }, 'J\'ai compris ✓'));
    } else {
      this.gateBtn.append(U.h('p.gate-wait', null, U.h('span.dots', null, '⏳'), ' On attend ' + (waiting.map(i => s.players[i].avatar + ' ' + s.players[i].name).join(', ') || 'les autres') + '…'));
    }
    // l'hôte peut lancer sans attendre quelqu'un qui ne répond plus
    if (this.cfg.canRestart && !this.cfg.mono && waiting.some(i => !mine.includes(i))) {
      const late = Date.now() + this.clockOff - (s.since || 0) > 15000;
      const b = U.h('button.btn.ghost', { onclick: () => this.cfg.onAct(me[0] || 0, { $go: 1 }) }, 'Lancer sans attendre');
      if (!late) { b.classList.add('hidden'); clearTimeout(this.gateT); this.gateT = setTimeout(() => { if (this.state === s) this.showGate(s); }, 15500 - (Date.now() + this.clockOff - (s.since || 0))); }
      this.gateBtn.append(b);
    }
  }
  /* Démo façon Mario Party : une vraie partie jouée par des robots, en miniature, sans le son, en boucle */
  startDemo(box, s0) {
    if (this.cfg.demo) return;
    // un petit écran de téléphone, centré, sans la barre du haut — couché si le téléphone est en paysage
    const land = window.innerWidth > window.innerHeight;
    const W = land ? 680 : 390, H = land ? 420 : 620;
    const inner = U.h('div.gd-inner', { style: { width: W + 'px', height: H + 'px' } });
    box.append(U.h('div.gd-screen', null, inner), U.h('span.gd-tag', null, '▶ DÉMO'));
    const fit = () => {
      const cut = 46, bw = box.clientWidth || 300;
      let bh = Math.round(land ? Math.min(window.innerHeight * 0.8, this.cfg.tv ? 900 : 360) : Math.min(window.innerHeight * (s0.players.filter(p => !p.bot).length > 1 ? 0.25 : 0.36), 320)), k = bh / (H - cut);
      if (W * k > bw) { k = bw / W; bh = Math.round((H - cut) * k); }
      box.style.height = bh + 'px';
      inner.style.transform = 'scale(' + k + ')';
      inner.style.top = Math.round(-cut * k) + 'px';
      inner.style.left = Math.round(((box.clientWidth || 300) - W * k) / 2) + 'px';
    };
    requestAnimationFrame(fit);
    const players = s0.players.map(p => ({ name: p.name, avatar: p.avatar, bot: true }));
    const run = () => {
      if (!inner.isConnected && this.demoSession) return this.stopDemo();
      if (this.demoSession) this.demoSession.stop();
      inner.innerHTML = '';
      const dv = new GameView(inner, { gameId: this.cfg.gameId, me: [], mono: false, canRestart: false, demo: true, onAct: () => {}, onQuit: () => {} });
      const ses = new Session(this.cfg.gameId, players, Object.assign({}, s0.opts || {}), st => {
        if (!inner.isConnected) { ses.stop(); return; }
        try { dv.update(st); } catch (e) { console.error(e); }
        if (st.over && !this.demoT2) this.demoT2 = setTimeout(() => { this.demoT2 = null; run(); }, 2500);
      });
      ses.gate = false; this.demoSession = ses;
      try { ses.start(); } catch (e) { console.error(e); box.remove(); return; }
      clearTimeout(this.demoT); this.demoT = setTimeout(run, 22000);   // une nouvelle démo toutes les 22 s
    };
    run();
  }
  stopDemo() {
    clearTimeout(this.demoT); clearTimeout(this.demoT2); this.demoT2 = null;
    if (this.demoSession) { this.demoSession.stop(); this.demoSession = null; }
  }
  me(s) {
    const m = this.cfg.me;
    if (m === 'humans') return s.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0);
    return m;
  }
  // rétrécit l'aire de jeu (sélecteur `fit` du jeu) quand l'écran est trop court, pour ne jamais couper les commandes
  fitBody(sel) {
    const now = Date.now(), b = this.body; if (now - (this._fitAt || 0) < 400 || !b.clientHeight) return; this._fitAt = now;
    const els = [...b.querySelectorAll(sel)]; if (!els.length) return;
    const size = b.clientWidth + 'x' + b.clientHeight; if (els[0]._fit !== size) { els.forEach(e => { e._fit = size; e.style.width = ''; }); }
    const over = b.scrollHeight - b.clientHeight; if (over < 2) return;
    els.forEach(e => { const w = e.offsetWidth, h = e.offsetHeight; if (h > 80) e.style.width = Math.max(100, Math.floor(w - (over / els.length + 1) * w / h)) + 'px'; });
  }
  update(s) {
    this.state = s;
    if (s.now) this.clockOff = s.now - Date.now();
    if (s.fx && s.fx.length && s.seq !== this.lastFxSeq && !this.cfg.demo) { this.lastFxSeq = s.seq; s.fx.forEach(n => Sfx.play(n)); }
    if (s.$rules) return this.showGate(s);
    if (this.gateBox) { this.gateBox.remove(); this.gateBox = null; this.stopDemo(); }
    let g = this.game;
    let me = this.me(s);
    if (!this.cfg.demo && !this.cfg.tv && !s.over && s.gameNo !== this._cptNo) { this._cptNo = s.gameNo; try { Compte.note(this.cfg.gameId, me.length); } catch (e) { } }
    // Information cachée sur un seul appareil : on passe le téléphone
    if (this.cfg.mono && g.privateFor && me.length > 1 && !s.over) {
      const pf = g.privateFor(s);
      if (pf != null && pf >= 0) {
        me = [pf];
        if (pf !== this.shownFor) {
          this.coverFor(s, pf);
          me = [];
        }
      }
    }
    this.view = { me, mono: this.cfg.mono, send: (p, a) => this.cfg.onAct(p, a), now: () => this.now(), local: this.cfg.me === 'humans', demo: !!this.cfg.demo, tv: !!this.cfg.tv };
    // un jeu peut en contenir un autre (mini-jeux de La Course aux étoiles) : l'écran entier lui est alors confié
    const outer = s, sub = g.sub && !s.over ? g.sub(s) : null, subKey = sub ? sub.id + sub.s.gameNo : '';
    if (subKey !== (this.subKey || '')) {
      this.subKey = subKey;
      const nb = U.h('div.game-body.g-' + (sub ? sub.id : this.cfg.gameId)); this.body.replaceWith(nb); this.body = nb;
      this.el.classList.remove('pa-screen', 'bo-screen'); this.title.textContent = sub ? GAMES[sub.id].emoji + ' ' + GAMES[sub.id].name : g.emoji + ' ' + g.name;
      this.turnKey = null;
    }
    this.cur = g;
    if (sub) {
      g = this.cur = GAMES[sub.id]; s = sub.s;
      if (sub.map) {   // duel : le mini-jeu ne connaît que deux joueurs, on traduit les numéros (les autres regardent)
        me = me.map(i => sub.map.indexOf(i)).filter(i => i >= 0);
        this.view.me = me; this.view.send = (p, a) => this.cfg.onAct(sub.map[p], a);
      }
    }
    // en-tête joueurs
    const active = g.active ? g.active(s) : (s.turn != null ? [s.turn] : []);
    this.chips.innerHTML = '';
    const scores = s.players.map((p, i) => g.score ? g.score(s, i) : null);
    const ranks = chipRanks(g.rankOf ? s.players.map((p, i) => g.rankOf(s, i)) : scores, g.lowWins && !g.rankOf);   // rankOf : toujours « plus grand = mieux »
    s.players.forEach((p, i) => {
      const chip = playerChip(p, {
        cls: (active.includes(i) && !s.over ? '.active' : '') + (p.out || p.resigned ? '.out' : ''),
        tag: p.resigned ? '🏳️' : p.bot && !this.cfg.demo ? 'IA' : me.includes(i) && !this.view.local ? 'toi' : null,
        sc: scores[i], rank: ranks[i]
      });
      this.chips.append(chip);
    });
    this.flag.classList.toggle('hidden', !this.resigners(s).length);
    if (s.over) { const m = this.el.querySelector('.resign-modal'); if (m) m.remove(); }
    let st = g.status ? g.status(s, this.view) : (s.turn != null ? 'Au tour de ' + pname(s, s.turn) : '');
    if (sub) { const l = Math.ceil((sub.left - this.now()) / 1000); if (l <= 20 && !s.over) st = (st ? st + ' · ' : '') + '⏱️ <b>' + Math.max(0, l) + '</b>'; }
    this.status.innerHTML = st || '';
    this.status.style.display = st ? '' : 'none';
    this.turnCue(s, active, me);
    if (me.length || !this.cfg.mono) { try { g.render(this.body, s, this.view); } catch (e) { console.error(e); this.body.textContent = 'Erreur : ' + e.message; } }
    if (g.fit) this.fitBody(g.fit);
    s = outer;
    if (s.over) this.showOver(s); else { this.overlay.classList.add('hidden'); if (this.overSeq != null) this.overlay.innerHTML = ''; this.overSeq = null; const ro = this.el.querySelector('.over-reopen'); if (ro) ro.remove(); }
  }
  /* Bien montrer à qui c'est le tour : cadre lumineux, bandeau coloré et message « À toi ! » */
  turnCue(s, active, me) {
    const alive = s.players.filter(p => !p.out).length;
    const turnBased = !s.over && active.length > 0 && active.length < alive && !(this.cur.noTurnCue && this.cur.noTurnCue(s));
    const mine = turnBased ? active.filter(i => me.includes(i) && !s.players[i].bot) : [];
    const humans = s.players.filter(p => !p.bot).length;
    const solo = !this.view.local || humans <= 1;          // un seul humain sur cet appareil
    const pc = mine.length ? s.players[mine[0]].color : '';
    this.el.classList.toggle('my-turn', mine.length > 0);
    this.status.classList.toggle('mine', mine.length > 0);
    if (pc) { this.el.style.setProperty('--tc', pc); }
    const key = mine.length ? s.gameNo + '|' + mine.join(',') : '';
    if (key === this.turnKey) return;
    const first = this.turnKey === undefined; this.turnKey = key;
    if (!key || !this.cover.classList.contains('hidden')) return;
    // pas de message si c'est le même joueur humain qui enchaîne en local à plusieurs (le passe-téléphone s'en charge)
    if (this.cfg.mono && this.game.privateFor && humans > 1) return;
    if (!first && this.cur.noTurnToast && this.cur.noTurnToast(s)) return;
    const pl = s.players[mine[0]];
    this.toast.innerHTML = '';
    this.toast.style.setProperty('--tc', pl.color);
    this.toast.append(U.h('div.tt-av', null, pl.avatar),
      U.h('div.tt-txt', null, solo ? (first ? 'À toi de commencer !' : 'À toi de jouer !') : 'Au tour de ' + pl.name));
    this.toast.classList.remove('hidden', 'go'); void this.toast.offsetWidth; this.toast.classList.add('go');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => this.toast.classList.add('hidden'), 1500);
    Sfx.play('turn');
  }
  coverFor(s, p) {
    const pl = s.players[p];
    this.cover.innerHTML = '';
    this.cover.style.setProperty('--pc', pl.color);
    this.cover.append(
      U.h('div.cover-av', null, pl.avatar),
      U.h('div.cover-txt', null, 'Passe l\'appareil à'),
      U.h('div.cover-name', null, pl.name),
      U.h('div.cover-sub', null, 'Les autres, ne regardez pas ! 🙈'),
      U.h('button.btn.big', { onclick: () => { this.shownFor = p; this.cover.classList.add('hidden'); Sfx.play('tap'); this.update(this.state); } }, 'C\'est moi, ' + pl.name + ' !'));
    this.cover.classList.remove('hidden');
  }
  showOver(s) {
    if (this.overSeq === s.gameNo) return;
    this.overSeq = s.gameNo;
    const w = s.winners || [];
    const me = this.me(s);
    let title, emoji;
    if (s.draw || !w.length) { title = s.draw ? 'Égalité !' : 'Partie terminée'; emoji = '🤝'; }
    else {
      title = w.map(i => s.players[i].name).join(' & ') + (w.length > 1 ? ' gagnent !' : ' gagne !');
      emoji = (!this.cfg.mono && me.length && !w.includes(me[0])) ? '😅' : '🏆';
    }
    const win = w.length && (this.cfg.mono ? w.some(i => !s.players[i].bot) : w.includes(me[0]));
    Sfx.play(win ? 'win' : 'lose');
    this.overlay.innerHTML = '';
    const btns = U.h('div.over-btns');
    if (this.cfg.tour) btns.append(U.h('button.btn.big', { onclick: () => this.cfg.tour.next() }, this.cfg.tour.label()));
    else {
      if (this.cfg.canRestart) btns.append(U.h('button.btn.big', { onclick: () => { this.overlay.classList.add('hidden'); this.cfg.onRestart(); } }, '🔄 Rejouer'));
      if (this.cfg.onLobby) btns.append(U.h('button.btn.big.alt', { onclick: () => this.cfg.onLobby() }, this.cfg.mono ? '⚙️ Changer' : '🏠 Salon'));
      // en salon, pas de bouton « Menu » : il ferait quitter le salon (et, chez l'hôte, déconnecterait tout le monde)
      if (this.cfg.mono) btns.append(U.h('button.btn.big.ghost', { onclick: () => this.cfg.onQuit(true) }, 'Menu'));
    }
    btns.append(U.h('button.btn.ghost.see-board', { onclick: () => {
      this.overlay.classList.add('hidden');
      if (!this.el.querySelector('.over-reopen')) this.el.append(U.h('button.over-reopen', { onclick: e => { e.currentTarget.remove(); this.overlay.classList.remove('hidden'); } }, '🏁 Résultats'));
    } }, '👀 Voir le plateau'));
    if (!this.cfg.canRestart && !this.cfg.tour) btns.prepend(U.h('div.wait-host', null, this.cfg.tourWait ? '⏳ Manche terminée : l\'hôte affiche le classement du tournoi…' : this.cfg.onLobby ? '⏳ L\'hôte peut relancer la partie… ou ramène tout le monde au salon :' : '⏳ L\'hôte choisit la suite : rejouer ou revenir au salon…'));
    // face à face entre humains (enregistré une fois par partie, pas dans la démo ni en coopération)
    let duels = null;
    if (!this.cfg.demo && !(this.game.coop && this.game.coop(s))) {
      try {
        H2H.record(this.cfg.gameId, s);
        const hum = s.players.map((p, i) => ({ p, i, k: H2H.key(p.name) })).filter(o => !o.p.bot && o.k);
        const pairs = [];
        for (let x = 0; x < hum.length; x++) for (let y = x + 1; y < hum.length; y++) {
          if (hum[x].k === hum[y].k) continue;
          let [A, B] = [hum[x], hum[y]];
          if (!this.cfg.mono && me.length) { if (B.i === me[0]) [A, B] = [B, A]; else if (A.i !== me[0]) continue; }
          const t = H2H.pair(A.k, B.k); if (t) pairs.push({ A, B, t });
        }
        if (pairs.length) duels = U.h('div.over-duels', null, U.h('div.od-t', null, 'Face à face'),
          pairs.slice(0, 6).map(({ A, B, t }) => U.h('div.od-row', null,
            U.h('span.od-p', null, A.p.avatar + ' ' + A.p.name),
            U.h('b.od-sc', null, t[0] + ' – ' + t[1]),
            U.h('span.od-p.r', null, B.p.name + ' ' + B.p.avatar))));
      } catch (e) { console.error(e); }
    }
    const ranking = (this.game.score) ? U.h('div.ranking', null,
      s.players.map((p, i) => ({ p, i, sc: this.game.score(s, i) })).sort((a, b) => this.game.rankOf ? this.game.rankOf(s, b.i) - this.game.rankOf(s, a.i) : ((parseFloat(b.sc) || 0) - (parseFloat(a.sc) || 0)) * (this.game.lowWins ? -1 : 1))
        .map(o => U.h('div.rank-row', { style: { '--pc': o.p.color } }, U.h('span', null, o.p.avatar + ' ' + o.p.name + (o.p.resigned ? ' 🏳️' : '')), U.h('b', null, String(o.sc))))) : null;
    // podium avec les personnages (La Course aux étoiles a déjà le sien juste avant)
    const pod = !this.game.special;
    this.overlay.classList.toggle('pod', pod);
    if (pod) this.overlay.append(U.h('div.op-rays'), U.h('div.op-curt'), U.h('div.op-in', null,
      U.h('div.op-head', null, U.h('h2', null, title), s.msg ? U.h('p.over-msg', { html: s.msg }) : null),
      Decor.podium(this.game, s, this.cfg.demo), U.h('div.op-foot', null, duels, btns)));
    else this.overlay.append(U.h('div.over-box', null,
      U.h('div.over-emoji', null, emoji), U.h('h2', null, title),
      s.msg ? U.h('p.over-msg', { html: s.msg }) : null,
      ranking, duels, btns));
    // petit délai pour voir le dernier coup
    setTimeout(() => { if (this.state && this.state.over) this.overlay.classList.remove('hidden'); }, s.overDelay || 900);
    confetti(this.el, win);
  }
}

function confetti(root, big) {
  if (!big) return;
  const box = U.h('div.confetti');
  for (let i = 0; i < 40; i++) {
    box.append(U.h('i', { style: { left: U.rnd(100) + '%', background: U.choice(PCOLORS), animationDelay: (Math.random() * 0.8) + 's', animationDuration: (1.6 + Math.random()) + 's' } }));
  }
  root.append(box); setTimeout(() => box.remove(), 3200);
}

/* Bouton tour suivant/aide commun : grille de cases responsive */
function fitBoard(el, cols, rows, maxW = 560) {
  el.style.setProperty('--cols', cols); el.style.setProperty('--rows', rows || cols);
  el.style.maxWidth = maxW + 'px';
}

function turnStatus(s, v, extra) {
  if (s.over) return '';
  const p = s.turn, pl = s.players[p];
  const who = (v.me.includes(p) && !pl.bot && (!v.local || v.me.length === 1)) ? '👉 <b>À toi de jouer !</b>' : 'Au tour de <b style="color:' + pl.color + '">' + U.esc(pl.avatar + ' ' + pl.name) + '</b>' + (pl.bot ? ' 🤖' : '');
  return who + (extra ? ' ' + extra : '');
}
function canPlay(s, v, p) { return !s.over && v.me.includes(p) && !s.players[p].bot; }

/* Dé en 3D (CSS) : makeDie(face, roll) — roll = true : il est lancé, tourne et retombe sur « face » */
const DIE_PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const DIE_FACE = { 1: 'rotateY(0deg)', 6: 'rotateY(180deg)', 3: 'rotateY(90deg)', 4: 'rotateY(-90deg)', 2: 'rotateX(90deg)', 5: 'rotateX(-90deg)' };
const DIE_SHOW = { 1: [0, 0], 2: [-90, 0], 3: [0, -90], 4: [0, 90], 5: [90, 0], 6: [0, 180] };
// p (facultatif) : dé à la couleur du joueur p, avec son avatar à la place du 1 ; sinon dé ivoire au 1 rouge
function makeDie(face, roll, p) {
  const cube = U.h('div.d3-cube');
  for (let f = 1; f <= 6; f++) { const k = U.h('div.d3-k'); k.style.transform = DIE_FACE[f] + ' translateZ(calc(var(--dh) * .93)) scale(.93)'; cube.append(k); }   // cœur du cube, visible aux coins arrondis
  for (let f = 1; f <= 6; f++) {
    const fc = U.h('div.d3-f.f' + f); fc.style.transform = DIE_FACE[f] + ' translateZ(var(--dh))';
    if (p && f === 1) fc.append(U.h('span.d3-av', null, p.avatar)); else for (let k = 0; k < 9; k++) fc.append(U.h('i' + (DIE_PIPS[f].includes(k) ? '.on' : '')));
    cube.append(fc);
  }
  const wrap = U.h('div.d3', { 'aria-label': face ? 'Dé : ' + face : 'Dé', role: 'img' }, U.h('div.d3-tilt', null, cube), U.h('div.d3-shadow'));
  if (p) {
    const n = parseInt(p.color.slice(1), 16), lum = ((n >> 16) * 3 + ((n >> 8) & 255) * 6 + (n & 255)) / 10;
    wrap.classList.add('col'); wrap.style.setProperty('--dc', p.color); wrap.style.setProperty('--dp', lum > 170 ? '#4a2f00' : '#fff');
  }
  const set = (f, ex, ey) => { const r = DIE_SHOW[f] || [0, 0]; cube.style.transform = 'rotateX(' + (r[0] + ex) + 'deg) rotateY(' + (r[1] + ey) + 'deg)'; };
  if (!roll) { set(face || 1, 0, 0); return wrap; }
  // départ dans une position au hasard, puis plusieurs tours avant de retomber sur la bonne face
  cube.style.transition = 'none';
  cube.style.transform = 'rotateX(' + U.rnd(360) + 'deg) rotateY(' + U.rnd(360) + 'deg)';
  wrap.classList.add('rolling');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    cube.style.transition = '';
    set(face, 360 * (2 + U.rnd(2)), 360 * (2 + U.rnd(2)));
  }));
  return wrap;
}

/* Joystick flottant : apparaît sous le doigt. onVec([x,y]) reçoit un vecteur de longueur ≤ 1 (envoi limité ~30/s).
   flip : la manette est tournée de 180° (joueur assis en face). */
function makeJoystick(color, onVec, flip) {
  const zone = U.h('div.joy', { style: { '--pc': color } }), base = U.h('div.joy-base'), knob = U.h('div.joy-knob');
  zone.append(U.h('span.joy-hint', null, '🕹️'), base, knob);
  let id = null, ox = 0, oy = 0, last = [0, 0], lastSent = 0, timer = null;
  const R = 44;
  const push = (x, y, force) => {
    const now = performance.now();
    if (!force && Math.hypot(x - last[0], y - last[1]) < 0.06 && now - lastSent < 250) return;
    if (!force && now - lastSent < 33) { clearTimeout(timer); timer = setTimeout(() => push(x, y, true), 34); return; }
    last = [x, y]; lastSent = now;
    const k = flip ? -1 : 1;
    onVec([Math.round(x * k * 100) / 100, Math.round(y * k * 100) / 100]);
  };
  const local = e => {
    const r = zone.getBoundingClientRect();
    let x = e.clientX - r.left, y = e.clientY - r.top;
    if (flip) { x = r.width - x; y = r.height - y; }
    return [x, y, r.width, r.height];
  };
  const place = (el, x, y) => { el.style.left = x + 'px'; el.style.top = y + 'px'; };
  const move = e => {
    if (e.pointerId !== id) return;
    const [lx, ly] = local(e);
    let dx = lx - ox, dy = ly - oy; const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    place(knob, ox + dx, oy + dy);
    let x = dx / R, y = dy / R; if (Math.hypot(x, y) < 0.15) { x = 0; y = 0; }
    push(x, y);
  };
  zone.addEventListener('pointerdown', e => {
    e.preventDefault(); if (id != null) return;
    id = e.pointerId; try { zone.setPointerCapture(id); } catch (er) { }
    const [lx, ly, w, h] = local(e);
    ox = U.clamp(lx, Math.min(R, w / 2), Math.max(w - R, w / 2)); oy = U.clamp(ly, Math.min(R, h / 2), Math.max(h - R, h / 2));
    place(base, ox, oy); place(knob, ox, oy); zone.classList.add('on');
    move(e);
  });
  const end = e => { if (e.pointerId !== id) return; id = null; zone.classList.remove('on'); clearTimeout(timer); push(0, 0, true); };
  zone.addEventListener('pointermove', move);
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  return zone;
}

/* Mise en page « party » : boutons des joueurs en haut (retournés) et en bas, jeu au milieu */
function partyLayout(humans, center, control, topOf) {
  const top = U.h('div.py-row.top'), bot = U.h('div.py-row.bottom');
  humans.forEach((p, k) => {
    const isTop = topOf ? topOf(p, k) : (humans.length > 1 && k % 2 === 1);
    (isTop ? top : bot).append(control(p));
  });
  return U.h('div.party', null, top.childNodes.length ? top : null, U.h('div.party-mid', null, center), bot.childNodes.length ? bot : null);
}
/* Bouton de joueur (tap rapide) */
function partyBtn(s, p, label, onTap, extraCls) {
  const pl = s.players[p];
  const b = U.h('button.bz-btn.py-btn' + (extraCls ? '.' + extraCls : ''), { style: { '--pc': pl.color } },
    U.h('span.bz-av', null, pl.avatar), U.h('span.bz-nm', null, label || pl.name));
  U.tap(b, onTap);
  return b;
}
