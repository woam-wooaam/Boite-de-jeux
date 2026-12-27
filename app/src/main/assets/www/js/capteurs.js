/* Capteurs du téléphone, pour tous les jeux : pencher, secouer, tourner. Mesurés par l'appli Android (TiltSensor.java).
   Un jeu demande Motion.use(élément) : tout s'arrête seul quand l'élément quitte l'écran. Sans capteur, chaque jeu propose des commandes au doigt. */
'use strict';
const Motion = {
  el: null, last: null, t: 0,
  can() { try { return !!(Bridge && Bridge.hasTilt && Bridge.getMotion && Bridge.hasTilt()); } catch (e) { return false; } },
  use(el) {
    if (!this.can()) return false; this.el = el; try { Bridge.startTilt(); } catch (e) { }
    if (!this.iv) this.iv = setInterval(() => { if (this.el && this.el.isConnected) return; clearInterval(this.iv); this.iv = 0; this.el = null; if (!document.querySelector('.co-view.tilt')) { try { Bridge.stopTilt(); } catch (e) { } } }, 700);
    return true;
  },
  // { x, y, z : direction du haut dans le repère de l'écran, en g ; shake : secousse m/s² ; spin : rotation rad/s ; yaw : cap en degrés ; gyro }
  read() {
    const now = performance.now(); if (now - this.t < 12) return this.last; this.t = now;
    let s = ''; try { s = Bridge.getMotion(); } catch (e) { } if (!s) return (this.last = null);
    const a = s.split(',').map(Number); return (this.last = { x: a[0], y: a[1], z: a[2], shake: a[3], spin: a[4], yaw: a[5], gyro: !!a[6] });
  },
};
/* Position « à plat » du joueur : on mesure les écarts à partir de la façon dont il tient son téléphone. */
class Neutral {
  constructor() { this.p = null; }
  set(m) { this.p = m ? { r: Math.asin(U.clamp(-m.x, -1, 1)), a: Math.atan2(m.y, m.z) } : null; }
  // → [vers la droite, vers le bas], en radians
  read(m) { if (!m) return [0, 0]; if (!this.p) this.set(m); const a = Math.atan2(m.y, m.z) - this.p.a; return [Math.asin(U.clamp(-m.x, -1, 1)) - this.p.r, Math.atan2(Math.sin(a), Math.cos(a))]; }
}

/* ---------- « chacun son parcours » ----------
   Base commune du Labyrinthe, du Coffre-fort et de Crie, poulet ! : le même parcours pour tous, joué sur le téléphone de chacun.
   Le téléphone calcule sa partie (aucun retard) et annonce son avancée. Seul : niveaux sans fin. À plusieurs sur un téléphone : chacun son tour, au chrono. */
function parcours(def) {
  const diffOf = (s, p) => s.players[p].bot ? s.diff : lvOf(s, p) || s.diff;   // un joueur humain a son propre parcours
  const id = def.id, botMs = (s, k, p) => def.botTime(lvRob(s, p), diffOf(s, p), k) * (.8 + Math.random() * .45);
  const start = (s, p, now) => { s.t1[p] = now; s.pr[p] = 0; s.pos[p] = null; if (s.players[p].bot) s.bt[p] = now + botMs(s, s.k[p], p); };
  function next(s, now) {   // au tour par tour : joueur suivant, ou fin
    const n = s.players.length; let q = s.turn; for (let i = 0; i < n; i++) { q = (q + 1) % n; if (s.k[q] < s.goal) { s.turn = q; s.go = 0; if (s.players[q].bot) { s.go = 1; start(s, q, now); } return; } }
    const m = Math.min(...s.tm); s.over = true; s.winners = s.tm.map((t, i) => t === m ? i : -1).filter(i => i >= 0); s.msg = 'Meilleur temps : <b>' + U.fmtTime(m) + '</b>'; fx(s, 'win');
  }
  registerGame(Object.assign({
    options: [
      { key: 'diff', label: 'Difficulté', choices: [['1', 'Facile'], ['2', 'Moyen'], ['3', 'Difficile']], def: '1' },
      { key: 'goal', label: def.goalLabel + ' (à plusieurs)', choices: [['1', '1'], ['3', '3'], ['5', '5']], def: '3' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tranquilles'], ['2', 'Habiles'], ['3', 'Champions']], def: '2' },
    ].concat(def.more || []),
    init(players, o, now) {
      now = now || Date.now(); const solo = players.length === 1, z = v => players.map(() => v), endless = solo && !players[0].bot, diff = +o.diff || 1;
      const s = Object.assign({ players, solo, endless, diff, goal: endless ? 1e9 : +o.goal || 3, lvl: o.lvl || '2', tour: !solo && !!o.$local && players.filter(p => !p.bot).length > 1, first: endless ? Store.get(id + '_' + diff, 0) : 0, seed: 1 + U.rnd(1e6), k: z(0), pr: z(0), pos: z(null), falls: z(0), tm: z(0), t1: z(now), bt: z(0), turn: 0, go: 1, t0: now, over: false }, def.state ? def.state(o) : {});
      if (s.tour) { s.turn = U.rnd(players.length); s.go = 0; if (players[s.turn].bot) { s.go = 1; start(s, s.turn, now); } } else players.forEach((_, p) => start(s, p, now));
      return s;
    },
    active: s => s.tour ? [s.turn] : s.players.map((_, i) => i), noTurnCue: s => !s.tour, noTurnToast: () => true,
    score: (s, p) => s.endless ? 'Niveau ' + (s.first + s.k[p] + 1) : s.tour ? (s.tm[p] ? U.fmtTime(s.tm[p]) : '…') : s.k[p] + '/' + s.goal,
    rankOf: (s, p) => s.tour ? s.k[p] * 1e9 - s.tm[p] : s.k[p] + s.pr[p] * .99,
    act(s, p, a, now) {
      if (s.over || !a || !s.players[p] || (s.tour && p !== s.turn)) return false;
      if (a.go && s.tour && !s.go) { s.go = 1; start(s, p, now); return true; }
      if (!s.go || a.k !== s.k[p]) return false;
      if (a.fall) { s.falls[p]++; return true; }
      if (a.done) {
        s.tm[p] += now - s.t1[p]; s.k[p]++; fx(s, 'good');
        if (s.endless) Store.set(id + '_' + s.diff, s.first + s.k[p]);
        if (s.tour) { if (s.k[p] >= s.goal) next(s, now); else start(s, p, now); }
        else if (s.k[p] >= s.goal) { s.over = true; s.winners = [p]; s.msg = 'En <b>' + U.fmtTime(now - s.t0) + '</b>'; fx(s, 'win'); } else start(s, p, now);
        return true;
      }
      if (a.pr != null) { s.pr[p] = U.clamp(+a.pr || 0, 0, 1); s.pos[p] = Array.isArray(a.pos) ? a.pos.slice(0, 4).map(Number) : null; return true; }
      return false;
    },
    tick(s, now) {
      if (s.over) return false; let ch = false;
      s.players.forEach((pl, p) => {
        if (s.over || !pl.bot || !s.go || (s.tour && p !== s.turn)) return; if (!s.bt[p]) s.bt[p] = now + botMs(s, s.k[p], p);
        if (now >= s.bt[p]) { s.bt[p] = 0; this.act(s, p, { k: s.k[p], done: 1 }, now); ch = true; return; }
        const f = U.clamp((now - s.t1[p]) / (s.bt[p] - s.t1[p]), 0, .97); if (f - s.pr[p] > .025) { s.pr[p] = f; ch = true; }
      });
      return ch;
    },
    status(s, v) {
      if (s.over) return ''; const D = ['', 'Facile', 'Moyen', 'Difficile'][s.diff];
      return s.endless ? D + ' · niveau <b>' + (s.first + s.k[0] + 1) + '</b>' : s.tour ? turnStatus(s, v) : D + ' · premier à <b>' + s.goal + '</b>';
    },
    render(root, s, v) {
      const hs = v.me.filter(i => !s.players[i].bot), p = s.tour ? (hs.includes(s.turn) ? s.turn : -1) : hs.length ? hs[0] : -1, key = s.gameNo + '|' + p + '|' + (p >= 0 ? s.k[p] : '') + '|' + s.go;
      root._s = s; root._v = v;
      if (root._key !== key) {
        root._key = key; if (root._g && root._g.stop) root._g.stop(); root._g = null; root.innerHTML = '';
        const box = U.h('div.pc'), view = U.h('div.pc-view'); root._pl = U.h('div.si-pls'); box.append(view); if (!s.tour && !s.solo && p >= 0) box.append(root._pl); root.append(box);
        if (p >= 0 && !s.go) {   // on se passe le téléphone
          const pl = s.players[p]; view.append(U.h('div.pc-pass', null, U.h('span.pc-av', null, pl.avatar), U.h('h2', null, 'À toi, ' + pl.name + ' !'), U.h('p', null, def.how), U.h('button.btn.big', { onclick: () => { Sfx.play('tap'); v.send(p, { go: 1 }); } }, 'C\'est parti')));
        } else if (p >= 0 || v.demo) {
          const me = p >= 0 ? p : 0, k = s.k[me], idx = s.first + k; let sent = 0, dead = false;
          const api = { demo: !!v.demo, idx, diff: diffOf(s, me), seed: s.endless ? idx * 97 + 13 : s.seed + k * 131, s, live: () => view.isConnected && root._key === key && !dead,
            progress(pr, pos) { const n = performance.now(); if (n - sent < 180 || v.demo) return; sent = n; root._v.send(me, { k, pr: Math.round(pr * 100) / 100, pos }); },
            fall() { if (!v.demo) root._v.send(me, { k, fall: 1 }); }, done() { if (dead || v.demo) return; dead = true; root._v.send(me, { k, done: 1 }); } };
          root._g = def.play(view, api);
        } else view.append(root._all = U.h('div.pc-all'));
      }
      root._pl.replaceChildren(...s.players.map((q, i) => i === p ? null : U.h('div.si-p', { style: { '--pc': q.color } }, U.h('span', null, q.avatar), U.h('div', null, U.h('i', { style: { width: s.pr[i] * 100 + '%' } })), U.h('b', null, s.goal > 1 ? s.k[i] + '/' + s.goal : ''))).filter(Boolean));
      if (p < 0 && !v.demo && root._all) root._all.replaceChildren(...s.players.map((q, i) => U.h('div.pc-lane' + (s.tour && i !== s.turn ? '.off' : ''), { style: { '--pc': q.color } }, U.h('span', null, q.avatar), U.h('em', null, q.name), U.h('div', null, U.h('i', { style: { width: (s.k[i] + s.pr[i]) / Math.min(s.goal, 50) * 100 + '%' } })), U.h('b', null, s.k[i] + (s.goal < 50 ? '/' + s.goal : '')))));
    },
  }, def.game));
}

/* ---------- micro et appareil photo ----------
   On explique d'abord pourquoi, puis Android demande l'autorisation. Le son et les images restent sur le téléphone. */
const Sense = {
  has(k) { try { return !!(Bridge && Bridge.askPerm && (k === 'mic' ? Bridge.hasMic() : Bridge.hasCam())); } catch (e) { return false; } },
  key: k => k === 'cam' ? 'perm_cam2' : 'perm_' + k,   // « 2 » : l'explication a changé (image sur la télé), on la remontre une fois
  // ouvre le capteur pour l'élément `el` ; il se referme seul quand `el` quitte l'écran. cb(true/false)
  open(k, el, cb) {
    if (!this.has(k)) return cb(false); let done = false;
    const go = ok => { if (done) return; done = true; if (!el.isConnected) return; if (ok) { Store.set(this.key(k), 1); try { k === 'mic' ? Bridge.startMic() : Bridge.startCam(); } catch (e) { ok = false; } this.el = this.el || {}; this.el[k] = el; const iv = setInterval(() => { if (this.el[k] !== el) return clearInterval(iv); if (el.isConnected) return; clearInterval(iv); this.el[k] = null; try { k === 'mic' ? Bridge.stopMic() : Bridge.stopCam(); } catch (e) { } }, 600); } cb(ok); };
    const ask = () => { window.__perm = (q, ok) => { if (q === k) go(ok); }; try { Bridge.askPerm(k); } catch (e) { go(false); } };
    if (Store.get(this.key(k), 0)) return ask();
    const box = U.h('div.pc-perm', null, U.h('span', null, k === 'mic' ? '🎤' : '📷'), U.h('b', null, k === 'mic' ? 'Ce jeu écoute ta voix' : 'Ce jeu regarde les couleurs'), U.h('p', null, k === 'mic' ? 'Le téléphone mesure seulement si tu parles fort ou doucement. Rien n\'est enregistré ni envoyé.' : 'Le téléphone lit la couleur au centre de l\'image. Rien n\'est enregistré. L\'image n\'est envoyée que si une télé affiche la partie : un bouton 📺 permet de la couper.'), U.h('button.btn.big', { onclick: () => { box.remove(); ask(); } }, 'Autoriser'), U.h('button.btn.ghost', { onclick: () => { box.remove(); go(false); } }, 'Jouer au doigt')); el.append(box);
  },
};

/* Chasse aux couleurs : l'image de chaque appareil photo s'affiche en direct sur la télé du salon.
   Une image réduite, 5 fois par seconde au plus, envoyée à l'hôte puis aux seules télés connectées ; jamais aux autres téléphones, jamais enregistrée.
   En WiFi c'est allumé d'office ; en ligne (la télé est peut-être chez quelqu'un d'autre), chacun doit l'allumer lui-même. */
const CamTv = {
  RE: /^[A-Za-z0-9+/=]{100,60000}$/, frames: {}, last: 0,
  info: null,   // partie en cours : () => ({ tv, online, send, busy })
  now() { try { return this.info && this.info(); } catch (e) { return null; } },
  on(i) { return !!i && !!i.tv && !!Store.get(i.online ? 'camtv_net' : 'camtv_wifi', i.online ? 0 : 1); },
  flip(i) { Store.set(i.online ? 'camtv_net' : 'camtv_wifi', this.on(i) ? 0 : 1); },
  // `img` : image de l'appareil photo déjà chargée, `rot` : degrés pour la remettre droite
  push(img, rot) {
    const i = this.now(), t = Date.now(); if (!this.on(i) || !img.naturalWidth || t - this.last < (i.online ? 330 : 200) || (i.busy && i.busy())) return; this.last = t;
    const c = this.cv = this.cv || document.createElement('canvas'), side = rot % 180 !== 0, w = img.naturalWidth, h = img.naturalHeight, k = 300 / Math.max(w, h);
    c.width = Math.round((side ? h : w) * k); c.height = Math.round((side ? w : h) * k); const g = c.getContext('2d');
    g.translate(c.width / 2, c.height / 2); g.rotate(rot * Math.PI / 180); g.drawImage(img, -w * k / 2, -h * k / 2, w * k, h * k);
    i.send(c.toDataURL('image/jpeg', .55).split(',')[1]);
  },
  got(p, d) { if (typeof d === 'string' && this.RE.test(d) && p >= 0 && p < 4) this.frames[p] = { d, t: Date.now() }; },
};

/* Pencher dans un jeu qui se joue d'abord au doigt : un bouton à cocher, le choix est gardé sur ce téléphone.
   cb([droite, bas]) en radians, à chaque image, tant que c'est allumé. Renvoie un objet { on }. */
Motion.toggle = function (host, id, cb, off) {
  const st = { on: false }; if (!this.can()) return st; const N = new Neutral(), k = 'tilt_' + id, b = U.h('button.mo-tg', { type: 'button', 'aria-label': 'Jouer en penchant le téléphone' }); let was = false;
  const show = () => { st.on = !!Store.get(k, 0); b.classList.toggle('on', st.on); b.textContent = st.on ? '📱 Pencher : oui' : '📱 Pencher'; };
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', () => { Store.set(k, st.on ? 0 : 1); show(); Sfx.play('tap'); N.p = null; if (st.on) Motion.use(b); else if (off) off(); }); show(); host.append(b); setTimeout(() => { if (st.on && b.isConnected) Motion.use(b); }, 0);
  const loop = () => { if (b.isConnected) was = true; else if (was) return; requestAnimationFrame(loop); if (!st.on || !was) return; const m = Motion.read(); if (m) cb(N.read(m)); }; requestAnimationFrame(loop); return st;
};
/* Secouer pour lancer les dés : à celui qui a son téléphone pour lui seul, et seulement quand c'est à lui. */
Motion.shake = function (btn, s, v) {
  if (v.demo || !btn || btn.disabled || !this.can() || v.me.filter(i => !s.players[i].bot).length !== 1) return btn;
  this.sb = btn; setTimeout(() => { if (!btn.isConnected || btn.disabled) return; this.use(btn.closest('.game-screen') || btn); if (!Store.get('tip_shake', 0)) { Store.set('tip_shake', 1); toast('📱 Tu peux aussi secouer le téléphone pour lancer !', 3200); } }, 0);
  if (!this.si) { let hits = [], lm = null; this.si = setInterval(() => {
    const b = this.sb; if (!b || !b.isConnected || b.disabled) { hits = []; if (!b || !b.isConnected) { clearInterval(this.si); this.si = 0; } return; }
    const m = this.read(), n = performance.now(); if (!m || m === lm) return; lm = m; if (m.shake > 13 && (!hits.length || n - hits[hits.length - 1] > 70)) { hits.push(n); vibrate(14); Sfx.tone(300 + Math.random() * 400, .04, 'square', .05); }
    hits = hits.filter(t => n - t < 1100); if (hits.length >= 4 || (hits.length >= 3 && n - hits[hits.length - 1] > 220)) { hits = []; this.sb = null; b.click(); }
  }, 25); }
  return btn;
};
