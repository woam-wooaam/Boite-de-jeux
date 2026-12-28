/* La Boîte à Jeux — décors : personnages, podium de fin et morceaux de dessin partagés par les jeux */
'use strict';
const Decor = {
  // dessin SVG à partir d'un texte (jamais de texte de joueur dedans sans U.esc)
  svg(box, inner, cls, attrs) {
    const d = document.createElement('div');
    d.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" class="' + (cls || '') + '" ' + (attrs || '') + ' aria-hidden="true">' + inner + '</svg>';
    return d.firstChild;
  },
  emoji: (x, y, size, e) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="middle">' + U.esc(e) + '</text>',
  line: (d, c, w, extra) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" ' + (extra || '') + '/>',
  // petit personnage : tête = avatar, corps = couleur du joueur ; pieds en (0,0). bras : up (en l'air), down, clap
  hero(p, arms) {
    const c = p.color, L = Decor.line;
    const A = arms === 'up' ? L('M-11 -36L-27 -62', c, 10) + L('M11 -36L27 -62', c, 10) + '<circle cx="-28" cy="-64" r="6" fill="#fff"/><circle cx="28" cy="-64" r="6" fill="#fff"/>'
      : arms === 'clap' ? '<g class="hr-cl">' + L('M-13 -36L-17 -22L-4 -24', c, 8) + '<circle cx="-3" cy="-25" r="5" fill="#fff"/></g><g class="hr-cr">' + L('M13 -36L17 -22L4 -24', c, 8) + '<circle cx="3" cy="-25" r="5" fill="#fff"/></g>'
      : L('M-12 -36L-23 -17', c, 9) + L('M12 -36L23 -17', c, 9);
    return (arms === 'clap' ? '' : A) + '<rect x="-17" y="-46" width="34" height="41" rx="14" fill="' + c + '"/><rect x="-17" y="-22" width="34" height="17" rx="10" fill="#0002"/>' +
      '<ellipse cx="-9" cy="-3" rx="10" ry="6.5" fill="#2a2036"/><ellipse cx="9" cy="-3" rx="10" ry="6.5" fill="#2a2036"/>' + (arms === 'clap' ? A : '') + Decor.emoji(0, -44, 46, p.avatar);
  },
  heroEl: (p, arms, cls) => Decor.svg('-36 -98 72 98', Decor.hero(p, arms), 'hr ' + (cls || '')),
  cloud: (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="#fff" opacity=".9"><ellipse rx="34" ry="13"/><circle cx="-10" cy="-9" r="14"/><circle cx="12" cy="-6" r="11"/></g>',
};

/* Podium de fin de partie. places(g, s) : rang de chaque joueur (1 = meilleur, ex æquo possibles) */
Decor.places = function (g, s) {
  const w = s.winners || [];
  const val = i => { const v = g.rankOf ? g.rankOf(s, i) : g.score ? parseFloat(g.score(s, i)) : 0; return isFinite(v) ? (g.lowWins && !g.rankOf ? -v : v) : -1e9; };
  const key = i => [w.includes(i) ? 1 : 0, s.players[i].resigned ? 0 : 1, w.includes(i) ? 0 : val(i)];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return y[k] - x[k]; return 0; };
  return s.players.map((_, i) => 1 + s.players.filter((_, j) => cmp(j, i) < 0).length);
};
Decor.podium = function (g, s, flat) {
  const coop = !!(g.coop && g.coop(s)), solo = s.players.length === 1, won = !!(s.winners || []).length;
  const rk = coop || solo ? s.players.map(() => 1) : Decor.places(g, s);
  const order = s.players.map((_, i) => i).sort((a, b) => rk[a] - rk[b] || a - b);
  const slots = order.length > 2 ? [order[1], order[0], ...order.slice(2)] : order.length === 2 ? [order[1], order[0]] : order;
  const cheer = i => rk[i] === 1 && (won || s.draw);
  const el = U.h('div.op-steps.n' + slots.length, null, slots.map(i => {
    const p = s.players[i], sc = g.score ? g.score(s, i) : null, r = rk[i], up = cheer(i);
    return U.h('div.op-st.r' + r + (up ? '.up' : ''), { style: { '--pc': p.color } },
      up && !coop && !solo ? U.h('span.op-crown', null, '👑') : null,
      Decor.heroEl(p, up ? 'up' : r === 2 && !solo && !coop ? 'down' : solo || coop ? 'down' : 'clap'),
      U.h('b.op-name', null, p.name + (p.resigned ? ' 🏳️' : '')),
      U.h('div.op-bl', null, coop || solo ? null : U.h('b', null, String(r)), sc == null || sc === '' ? null : U.h('small', null, String(sc))));
  }));
  if (flat || typeof Podium3D === 'undefined') return el;
  // en 3D, avec les personnages de La Course aux étoiles
  const team = coop || solo;
  return Podium3D.upgrade(el, slots.map(i => ({
    avatar: s.players[i].avatar, color: s.players[i].color, name: s.players[i].name + (s.players[i].resigned ? ' 🏳️' : ''), rank: rk[i], label: g.score ? g.score(s, i) : null,
    mood: cheer(i) ? 'win' : coop || (rk[i] === s.players.length && s.players.length > 2) ? 'sad' : 'ok',
  })), { flat: team, step: 0.55 });
};

/* ---------- Le dé ---------- makeDie (core.js) dessine le cube ; ici, on le lance.
   toss : le dé traverse le plateau en rebondissant, s'arrête en grand et affiche son chiffre. Le geste ne change que l'animation, jamais le résultat. */
const Dice = {
  // geste reçu d'un joueur : direction et force entre -1 et 1
  vec(v) { return Array.isArray(v) && v.length === 2 && v.every(x => isFinite(x)) ? v.map(x => U.clamp(+x, -1, 1)) : null; },
  spin(cube, face, ms, delay, turns) {
    const r = DIE_SHOW[face], a = 360 * (turns || 2), sx = Math.random() < .5 ? -1 : 1;
    cube.animate([{ transform: 'rotateX(' + (r[0] - a * sx - 70) + 'deg) rotateY(' + (r[1] - a + 50) + 'deg)' }, { transform: 'rotateX(' + r[0] + 'deg) rotateY(' + r[1] + 'deg)' }], { duration: ms, delay: delay || 0, easing: 'cubic-bezier(.2,.65,.35,1)', fill: 'backwards' });
  },
  layer(root, box) { const l = root._dl || (root._dl = U.h('div.dt-lay')); if (l.parentNode !== box) box.append(l); return l; },
  // à appeler à chaque affichage : lance le dé une seule fois par lancer (n), puis le retire quand il a fini de rouler
  board(root, box, o) {
    const l = this.layer(root, box);
    if (o.rolling && root._dn !== o.n) { root._dn = o.n; root._dout = false; this.toss(l, [o.face], o.player, o.v); }
    else if (!o.rolling && !root._dout) { root._dout = true; this.clear(l); }
  },
  toss(l, faces, p, v, y) {
    l.innerHTML = '';
    const w = l.clientWidth || 340, h = l.clientHeight || w, sz = Math.round(U.clamp(Math.min(w, h) * .19, 54, 150)), k = v ? Math.hypot(v[0], v[1]) : .5, ms = 880;
    faces.forEach((f, i) => {
      const side = faces.length > 1 ? (i ? .19 : -.19) : 0, x1 = (.5 + side + (v ? v[0] * .22 : (Math.random() - .5) * .16)) * w, y1 = ((y || .46) + (v ? v[1] * .08 : (Math.random() - .5) * .08)) * h, x0 = (.5 + side * .4) * w, y0 = h + sz * .7;
      const d = makeDie(f, false, p), el = U.h('div.dt-die' + (f === 6 ? '.six' : ''), { style: { '--pc': p.color, width: sz + 'px', height: sz + 'px' } }, d, U.h('span.dt-n', { style: { fontSize: Math.max(17, Math.round(sz * .34)) + 'px' } }, String(f)));
      d.style.width = d.style.height = sz + 'px'; d.style.setProperty('--dh', sz / 2 + 'px');
      const at = (x, yy, q) => 'translate(' + (x - sz / 2).toFixed(1) + 'px,' + (yy - sz / 2).toFixed(1) + 'px) scale(' + q + ')';
      el.style.transform = at(x1, y1, 1); l.append(el);
      if (!el.animate) return;
      el.animate([{ transform: at(x0, y0, .6) }, { transform: at(x1, y1, 1) }], { duration: ms, easing: 'cubic-bezier(.25,.6,.45,1)' });
      const T = 'rotateX(-15deg) rotateY(13deg)', H = sz * (.7 + k * .7), hop = q => 'translateY(' + -(H * q).toFixed(0) + 'px) ' + T;
      d.querySelector('.d3-tilt').animate([{ transform: hop(.3), easing: 'ease-out' }, { transform: hop(1), offset: .2, easing: 'ease-in' }, { transform: hop(0), offset: .42, easing: 'ease-out' }, { transform: hop(.45), offset: .58, easing: 'ease-in' }, { transform: hop(0), offset: .74, easing: 'ease-out' }, { transform: hop(.14), offset: .84, easing: 'ease-in' }, { transform: hop(0) }], { duration: ms });
      d.querySelector('.d3-shadow').animate([{ transform: 'scale(.5)', opacity: .3 }, { transform: 'scale(1)', opacity: 1, offset: .42 }, { transform: 'scale(.7)', opacity: .5, offset: .58 }, { transform: 'scale(1)', opacity: 1, offset: .74 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms });
      this.spin(d.querySelector('.d3-cube'), f, ms, 0, 1 + Math.round(k * 2));
    });
  },
  clear(l) {
    [...l.children].forEach(el => {
      if (!el.animate) return el.remove();
      el.animate([{ opacity: 1 }, { opacity: 0, transform: el.style.transform + ' scale(.4)' }], { duration: 240, easing: 'ease-in', fill: 'forwards' }); setTimeout(() => el.remove(), 230);
    });
  },
  // attraper le dé du bouton et le lancer vers le plateau ; un simple appui passe par le clic habituel
  grab(btn, send) {
    const die = btn.querySelector('.d3'); if (!die) return btn;
    let s = null, thrown = false;
    btn.classList.add('dt-grab');
    btn.addEventListener('pointerdown', e => { if (btn.disabled) return; thrown = false; s = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { btn.setPointerCapture(e.pointerId); } catch (er) { } });
    btn.addEventListener('pointermove', e => { if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (Math.hypot(dx, dy) > 8) { btn.classList.add('held'); die.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(1.15) rotate(' + U.clamp(dx / 4, -25, 25) + 'deg)'; } });
    const end = e => {
      if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; s = null; btn.classList.remove('held'); die.style.transform = '';
      if (e.type === 'pointerup' && Math.hypot(dx, dy) > 26) { thrown = true; setTimeout(() => { thrown = false; }, 350); send({ roll: 1, v: [U.clamp(dx / 170, -1, 1), U.clamp(dy / 260, -1, 1)] }); }
    };
    btn.addEventListener('pointerup', end); btn.addEventListener('pointercancel', end);
    btn.addEventListener('click', e => { if (thrown) { thrown = false; e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    return btn;
  },
  // Yams : le gobelet secoue les dés non gardés, puis les jette à leur place
  CUP: '<path d="M10 22H90L79 108Q50 118 21 108Z" fill="#8a4a22" stroke="#5a2c10" stroke-width="4" stroke-linejoin="round"/><path d="M22 26L30 106" stroke="#fff" stroke-width="6" opacity=".18"/><path d="M14 46Q50 56 86 46M19 86Q50 96 81 86" fill="none" stroke="#ffd447" stroke-width="5"/><ellipse cx="50" cy="21" rx="41" ry="12" fill="#3a1c0a" stroke="#c98a4a" stroke-width="5"/>',
  cup(felt, dice, faces) {
    const c = Decor.svg('0 0 100 120', this.CUP, 'dt-cup'); felt.append(c); if (!c.animate) return c.remove();
    const T = 'translateX(-50%) ', f = felt.getBoundingClientRect(), z = felt.offsetWidth / (f.width || 1), cr = c.getBoundingClientRect(), mx = cr.left + cr.width / 2, my = cr.top + cr.height * .15;
    c.animate([{ transform: T + 'translateY(40px) scale(.6)', opacity: 0 }, { transform: T, opacity: 1, offset: .08 }].concat([-13, 12, -14, 13, -12, 10].map((a, i) => ({ transform: T + 'translateY(' + (i % 2 ? -7 : 3) + 'px) rotate(' + a + 'deg)', offset: .13 + i * .06 })), [{ transform: T + 'translateY(8px) scale(1.08,.9)', offset: .5 }, { transform: T + 'translateY(-16px) scale(.95,1.1)', opacity: 1, offset: .58 }, { transform: T + 'translateY(50px) scale(.7)', opacity: 0 }]), { duration: 1050, fill: 'forwards' });
    setTimeout(() => c.remove(), 1060);
    dice.forEach((el, i) => {
      const d = el.querySelector('.d3'), r = d.getBoundingClientRect(), dx = ((mx - r.left - r.width / 2) * z).toFixed(0), dy = ((my - r.top - r.height / 2) * z).toFixed(0), delay = 540 + i * 45;
      d.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.35)', opacity: 0, easing: 'ease-out' }, { opacity: 1, offset: .08 }, { transform: 'translate(' + dx * .4 + 'px,-34px) scale(1.12)', offset: .5, easing: 'ease-in' }, { transform: 'none', offset: .8, easing: 'ease-out' }, { transform: 'translateY(-9px)', offset: .9, easing: 'ease-in' }, { transform: 'none' }], { duration: 640, delay, fill: 'backwards' });
      this.spin(d.querySelector('.d3-cube'), faces[i], 640, delay, 1 + i % 2);
    });
  },
};
