/* Embouteillage — affichage : chaque parking est un dessin qui reste en place, on n'anime que ce qui change. */
'use strict';
(function () {
  const J = window.__JAM, { COL, DX, DY, SEATS } = J, SK = ['#ffd9b3', '#f0b98a', '#c98a5a', '#8a5a3a'], HR = ['#3b2413', '#7a4a1e', '#1b1b2f', '#d99a2b', '#8c2f1b'];
  // voiture dessinée pour une case de 12, avant vers la droite
  function carSvg(c) {
    const [a, d] = COL[c.c], L = c.l * 12 - 1.6, h = L / 2, big = c.l === 3;
    const seats = []; for (let k = 0; k < SEATS[c.l]; k++) seats.push([h - 9.2 - (k >> 1) * (big ? 6.6 : 5.6), k % 2 ? 2.35 : -2.35]);
    c.seats = seats;
    return '<rect x="' + (-h - .5) + '" y="-5.7" width="' + (L + 1) + '" height="12" rx="3.6" fill="#0b1030" opacity=".32"/>' + [-h + 3, h - 6.6].map(x => '<rect x="' + x + '" y="-5.9" width="4" height="11.8" rx="1.2" fill="#1a1d2e"/>').join('') +
      '<rect x="' + -h + '" y="-5.3" width="' + L + '" height="10.6" rx="3.2" fill="' + d + '"/><rect x="' + (-h + .4) + '" y="-5" width="' + (L - .8) + '" height="9.3" rx="3" fill="' + a + '"/>' +
      '<rect x="' + (h - 1.5) + '" y="-4.2" width="1.5" height="2.2" rx=".6" fill="#fff7c9"/><rect x="' + (h - 1.5) + '" y="2" width="1.5" height="2.2" rx=".6" fill="#fff7c9"/><rect x="' + -h + '" y="-4.2" width="1.1" height="2" rx=".4" fill="#ff4a5a"/><rect x="' + -h + '" y="2.2" width="1.1" height="2" rx=".4" fill="#ff4a5a"/>' +
      '<path d="M' + (h - 6.6) + ' -4.2Q' + (h - 4.2) + ' 0 ' + (h - 6.6) + ' 4.2L' + (h - 8.4) + ' 3.6V-3.6Z" fill="#17305e"/><path d="M' + (h - 6.3) + ' -3.2L' + (h - 7.2) + ' -.5" stroke="#8fc3ff" stroke-width=".7" stroke-linecap="round"/>' +
      '<g class="jm-roof"><rect x="' + (-h + 2.2) + '" y="-4" width="' + (L - 10.8) + '" height="8" rx="2" fill="' + a + '" stroke="' + d + '" stroke-width=".5"/><rect x="' + (-h + 2.8) + '" y="-3.5" width="' + (L - 12) + '" height="1.9" rx=".95" fill="#fff" opacity=".32"/>' +
      '<g transform="translate(' + (-3 + (big ? -.4 : 0)) + ' 0)"><path d="M' + (big ? -6 : -3.2) + ' -1H.6V-3L5 0L.6 3V1H' + (big ? -6 : -3.2) + 'Z" fill="#fff" stroke="' + d + '" stroke-width=".7" stroke-linejoin="round"/></g></g>' +
      '<g class="jm-in"><rect x="' + (-h + 2) + '" y="-4.2" width="' + (L - 10.4) + '" height="8.4" rx="1.8" fill="#2a2140"/>' + seats.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="1.9" fill="#4b3f6b"/>').join('') + '</g>';
  }
  const head = (c, k, r) => '<circle r="' + r + '" fill="' + COL[c][1] + '"/><circle r="' + r * .8 + '" fill="' + SK[k * 7 % 4] + '"/><path d="M' + -r * .8 + ' 0A' + r * .8 + ' ' + r * .8 + ' 0 0 1 ' + r * .8 + ' 0Q0 ' + -r * .5 + ' ' + -r * .8 + ' 0Z" fill="' + HR[k * 3 % 5] + '"/>';
  const folk = (c, k) => '<ellipse cx="0" cy="4.2" rx="2.8" ry=".9" fill="#0003"/><path d="M-2.7 4C-2.7 .2 -1.7 -.6 0 -.6S2.7 .2 2.7 4Z" fill="' + COL[c][0] + '" stroke="' + COL[c][1] + '" stroke-width=".5"/><circle cy="-2.2" r="2.25" fill="' + SK[k * 7 % 4] + '"/><path d="M-2.3 -2.2A2.3 2.3 0 0 1 2.3 -2.2Q0 -3.7 -2.3 -2.2Z" fill="' + HR[k * 3 % 5] + '"/><circle cx="-.8" cy="-1.9" r=".35" fill="#1b1b2f"/><circle cx=".8" cy="-1.9" r=".35" fill="#1b1b2f"/>';

  const B3 = () => window.BJ3D, D3 = window.__JAM3D;
  class Lot {
    constructor(b, wide, opt) {
      this.o = opt; this.id = b.id; this.wide = wide; this.L = b.L; const L = b.L;
      this.vw = wide ? 214 : 100; this.vh = wide ? 104 : 156;
      const bx = wide ? [6, 6, 92, 92] : [7, 57, 86, 92]; this.u = Math.min(bx[2] / L.W, bx[3] / L.H, 14); const w = this.u * L.W, h = this.u * L.H;
      this.x0 = bx[0] + (bx[2] - w) / 2; this.y0 = bx[1] + (wide ? (bx[3] - h) / 2 : 0); this.x1 = this.x0 + w; this.y1 = this.y0 + h; this.rd = wide ? 3.6 : 4;
      this.acc = wide ? 66 : this.y0 - this.rd; this.sy = wide ? 46 : 36.5; this.ss = .88;
      const s = this.svg = U.svg('svg', { viewBox: '0 0 ' + this.vw + ' ' + this.vh, class: 'jm-svg', preserveAspectRatio: 'xMidYMid meet' });
      const R = this.rd, road = '#5b6178', pav = wide ? '<rect x="106" y="0" width="108" height="24" rx="4" fill="#e9dcc3"/><rect x="106" y="24" width="108" height="50" fill="' + road + '"/>' : '<rect x="-60" y="-60" width="220" height="80.5" fill="#e9dcc3"/><rect x="-60" y="20.5" width="220" height="' + (this.y0 - 20) + '" fill="' + road + '"/>';
      s.innerHTML = '<rect x="-60" y="-60" width="400" height="400" fill="#7ecb62"/>' + pav + '<rect x="' + (this.x0 - 2 * R) + '" y="' + (this.y0 - 2 * R) + '" width="' + (w + 4 * R) + '" height="' + (h + 4 * R) + '" rx="' + (R + 3) + '" fill="' + road + '"/>' + (wide ? '<rect x="' + this.x1 + '" y="' + (this.acc - R) + '" width="' + (214 - this.x1) + '" height="' + 2 * R + '" fill="' + road + '"/>' : '') +
        '<rect x="' + (this.x0 - R) + '" y="' + (this.y0 - R) + '" width="' + (w + 2 * R) + '" height="' + (h + 2 * R) + '" rx="' + R + '" fill="none" stroke="#fff" stroke-width=".5" stroke-dasharray="2.5 2.5" opacity=".55"/>' +
        '<rect x="' + (this.x0 - .6) + '" y="' + (this.y0 - .6) + '" width="' + (w + 1.2) + '" height="' + (h + 1.2) + '" rx="2" fill="#8088a3"/>' + U.range(L.W * L.H).map(k => (k % L.W + (k / L.W | 0)) % 2 ? '' : '<rect x="' + (this.x0 + k % L.W * this.u) + '" y="' + (this.y0 + (k / L.W | 0) * this.u) + '" width="' + this.u + '" height="' + this.u + '" fill="#fff" opacity=".07"/>').join('') +
        '<g class="jm-sl"></g><circle class="jm-1" cx="' + this.place(0)[0] + '" cy="' + (this.place(0)[1] + .3) + '" r="6.4"/><g class="jm-q"></g><g class="jm-cars"></g><g class="jm-fly"></g><g class="jm-cnt"></g>';
      [this.gs, this.gq, this.gc, this.gf, this.gn] = ['sl', 'q', 'cars', 'fly', 'cnt'].map(k => s.querySelector('.jm-' + k));
      this.cars = L.cars.map((c, i) => {
        const g = U.svg('g', { class: 'jm-car', 'data-i': i }), p = this.home(i); g.innerHTML = '<g class="jm-sh">' + carSvg(c) + '</g>'; g.style.transform = p.css; this.gc.append(g);
        if (opt.tap) { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', 'Voiture ' + J.NAMES[c.c]); const go = e => { e.preventDefault(); opt.tap(i); }; g.addEventListener('pointerdown', go); g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e); }); }
        return { g, st: 1, n: 0, pos: p };
      });
      this.pax = new Map(); this.n = 0; this.first = true;
    }
    css(x, y, a, s) { return { x, y, a, s, css: 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) rotate(' + a + 'deg) scale(' + s.toFixed(3) + ')' }; }
    home(i) { const c = this.L.cars[i], k = (c.l - 1) / 2; return this.css(this.x0 + (c.x + .5 + DX[c.d] * k) * this.u, this.y0 + (c.y + .5 + DY[c.d] * k) * this.u, c.d * 90, this.u / 12); }
    slot(k) { const n = this.n, w = Math.min(16, (this.wide ? 104 : 96) / n), x = (this.wide ? 160 : 50) + (k - (n - 1) / 2) * w; return this.css(x, this.sy, 270, this.ss); }
    place(k) { return this.wide ? [114 + k * 9, 12] : [7 + k * 8, 11]; }   // une seule rangée, le premier à gauche
    // trajet d'une voiture : tout droit, puis le tour du parking jusqu'à sa place
    drive(i, k) {
      const c = this.L.cars[i], h = this.home(i), t = this.slot(k), R = this.rd, l = this.x0 - R, r = this.x1 + R, u = this.y0 - R, d = this.y1 + R, P = [[h.x, h.y]];
      if (c.d === 0) P.push([r, h.y]); else if (c.d === 2) P.push([l, h.y]); else P.push([h.x, c.d === 3 ? u : d]);
      let p = P[P.length - 1];
      if (this.wide) { if (p[0] !== r) { if (c.d === 2) P.push([l, h.y < (u + d) / 2 ? u : d]); p = P[P.length - 1]; P.push([r, p[1]]); } P.push([r, this.acc]); }
      else { if (c.d === 1) { P.push([t.x < (l + r) / 2 ? l : r, d]); p = P[P.length - 1]; } if (p[1] !== u) P.push([p[0], u]); }
      P.push([t.x, this.acc], [t.x, t.y]); return this.route(P, h.a, h.s, t.s);
    }
    route(P, a, s0, s1) {
      const Q = P.filter((p, k) => !k || Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]) > .3), L = [0]; for (let k = 1; k < Q.length; k++) L.push(L[k - 1] + Math.hypot(Q[k][0] - Q[k - 1][0], Q[k][1] - Q[k - 1][1])); const T = L[L.length - 1] || 1, K = [], cr = 2.6;
      for (let k = 0; k < Q.length - 1; k++) {
        const w = Math.atan2(Q[k + 1][1] - Q[k][1], Q[k + 1][0] - Q[k][0]) * 180 / Math.PI, na = a + ((w - a + 540) % 360 + 360) % 360 - 180, len = L[k + 1] - L[k], m = Math.min(cr, len / 2.2), dx = (Q[k + 1][0] - Q[k][0]) / len, dy = (Q[k + 1][1] - Q[k][1]) / len, z = l => s0 + (s1 - s0) * l / T;
        const add = q => K.push({ transform: this.css(Q[k][0] + dx * q, Q[k][1] + dy * q, na, z(L[k] + q)).css, offset: (L[k] + q) / T }); add(k ? m : 0); add(k < Q.length - 2 ? len - m : len); a = na;
      }
      return K;
    }
    go(o, K, ms, end) { o.g.style.transform = K[K.length - 1].transform; if (o.g.animate) { const an = o.g.animate(K, { duration: ms, easing: 'cubic-bezier(.35,.1,.45,1)' }); if (end) an.onfinish = end; } else if (end) end(); }
    bump(i) {   // bloquée : elle avance un peu, cogne et recule
      const o = this.cars[i], c = this.L.cars[i], p = o.pos, m = this.u * .22; if (o.g.animate) o.g.animate([{ transform: p.css }, { transform: this.css(p.x + DX[c.d] * m, p.y + DY[c.d] * m, p.a, p.s).css, offset: .35 }, { transform: this.css(p.x - DX[c.d] * m * .3, p.y - DY[c.d] * m * .3, p.a, p.s).css, offset: .7 }, { transform: p.css }], { duration: 260 });
      const t = U.svg('text', { x: p.x, y: p.y - 3, class: 'jm-honk' }); t.textContent = '💢'; this.gf.append(t); setTimeout(() => t.remove(), 600);
    }
    update(b, snd) {
      if (this.n !== b.sl.length) {
        this.n = b.sl.length; this.gs.innerHTML = b.sl.map((_, k) => { const p = this.slot(k), w = Math.min(16, (this.wide ? 104 : 96) / this.n) - 2.6; return '<rect x="' + (p.x - w / 2) + '" y="' + (p.y - 15.4) + '" width="' + w + '" height="30.8" rx="2.5" fill="#474d63" stroke="' + (k >= this.L.S ? '#ffd447' : '#fff') + '" stroke-width=".9" stroke-dasharray="3 1.6"/><text x="' + p.x + '" y="' + (p.y + 3) + '" text-anchor="middle" font-size="8" font-weight="900" fill="#fff" opacity=".28" font-family="sans-serif">P</text>'; }).join('');
        b.sl.forEach((i, k) => { if (i >= 0 && this.cars[i].st === 2) this.cars[i].g.style.transform = this.slot(k).css; });
      }
      const t0 = this.first; this.first = false;
      b.lot.forEach((v, i) => {
        const o = this.cars[i], k = b.sl.indexOf(i);
        if (v === 0 && o.st === 1 && k >= 0) { o.st = 2; o.k = k; o.g.classList.add('out'); if (t0) { o.g.style.transform = this.slot(k).css; o.g.classList.add('open'); } else { this.gc.append(o.g); this.go(o, this.drive(i, k), J.ARR - 60, () => o.g.classList.add('open')); if (snd) Sfx.play('move'); } }
        if (v === 2 && o.st !== 3) { o.st = 3; if (t0) o.g.remove(); else { const p = this.slot(o.k || 0), ex = this.wide ? 226 : p.x < 50 ? -40 : 140; o.g.classList.remove('open'); this.gc.append(o.g); this.go(o, this.route([[p.x, p.y], [p.x, this.acc], [ex, this.acc]], 90, p.s, p.s), 620, () => o.g.remove()); if (snd) Sfx.tone(660, .1, 'triangle', .1), Sfx.tone(880, .12, 'triangle', .1, .08); } }
        if (b.n[i] !== o.n) { const box = o.g.firstChild, c = this.L.cars[i]; for (let q = o.n; q < b.n[i]; q++) { const e = U.svg('g', { class: 'jm-hd', transform: 'translate(' + c.seats[q][0] + ' ' + c.seats[q][1] + ') rotate(90)' }); e.innerHTML = '<g>' + head(c.c, i * 5 + q, 2.35) + '</g>'; box.append(e); } o.n = b.n[i]; }
      });
      // file d'attente
      const V = this.wide ? 11 : 12, L = this.L; if (this.qi == null) this.qi = b.qi;
      for (let k = b.qi; k < Math.min(L.q.length, b.qi + V); k++) { let e = this.pax.get(k); const p = this.place(k - b.qi); if (!e) { e = U.svg('g', { class: 'jm-px' }); e.innerHTML = '<g><g transform="scale(1.3)">' + folk(+L.q[k], k) + '</g></g>'; this.gq.append(e); this.pax.set(k, e); } e.style.transform = 'translate(' + p[0] + 'px,' + p[1] + 'px)'; e.classList.toggle('one', k === b.qi); }
      if (b.qi !== this.qi) { const i = b.last, sp = i != null && this.cars[i] ? this.slot(Math.max(0, b.sl.indexOf(i))) : null; for (let k = this.qi; k < b.qi; k++) { const e = this.pax.get(k); if (!e) continue; this.pax.delete(k); if (sp) { e.style.transform = 'translate(' + sp.x + 'px,' + sp.y + 'px) scale(.7)'; e.classList.add('go'); } setTimeout(() => e.remove(), 170); } this.qi = b.qi; if (snd && i != null) Sfx.tone(440 + (b.n[i] || 0) * 70, .06, 'triangle', .09); }
      const left = L.q.length - b.qi; if (this.lf !== left) { this.lf = left; const over = left - V; this.gn.innerHTML = 0 && over > 0 ? '<g transform="translate(' + (this.wide ? '207 21' : '7 16') + ')"><rect x="-6.5" y="-3.3" width="13" height="6.6" rx="3.3" fill="#23307a"/><text text-anchor="middle" y="1.7" font-size="4.8" font-weight="900" fill="#fff" font-family="sans-serif">+' + over + '</text></g>' : ''; }
      // indice
      const hi = b.hint && b.hint.i >= 0 ? b.hint.i : -1; if (this.hi !== hi) { if (this.hi >= 0) this.cars[this.hi].g.classList.remove('hint'); this.hi = hi; if (hi >= 0) { this.gc.append(this.cars[hi].g); this.cars[hi].g.classList.add('hint'); } }
      this.svg.classList.toggle('jam', !!b.jam);
    }
    refuse() { this.gs.classList.remove('no'); void this.gs.getBoundingClientRect(); this.gs.classList.add('no'); }
  }

  /* Bandeau de la file : les passagers regroupés par couleur, dans l'ordre où ils montent.
     Une coche sur le premier groupe quand une voiture de sa couleur l'attend déjà. */
  function strip(c, b) {
    const L = b.L, q = L.q, wait = b.sl.some(i => i >= 0 && L.cars[i].c === +q[b.qi] && b.n[i] < (L.cars[i].l === 3 ? 6 : 4)), key = b.id + '|' + b.qi + '|' + wait + '|' + c.clientWidth; if (c._sk === key) return; c._sk = key;
    const G = []; for (let k = b.qi; k < q.length; k++) { const g = G[G.length - 1]; if (g && g.c === +q[k]) g.n++; else G.push({ c: +q[k], n: 1, k }); }
    const fit = Math.max(2, Math.floor((c.clientWidth - 238) / 41)), pill = (g, one) => { const e = U.h('span.jm-g' + (one ? '.one' + (wait ? '.ok' : '') : ''), { style: { '--c': COL[g.c][0], '--d': COL[g.c][1] } }); e.innerHTML = '<svg viewBox="-3.6 -5 7.2 10">' + folk(g.c, g.k) + '</svg><b>' + g.n + '</b>'; return e; };
    c._str.replaceChildren(...(G.length ? [U.h('small', null, wait ? 'Ils montent' : 'Sors une'), pill(G[0], 1), U.h('i', null, 'puis'), ...G.slice(1, 1 + fit).map(g => pill(g)), U.h('em', null, G.length > 1 + fit ? '… ' : '', U.h('b', null, String(q.length - b.qi)), U.h('small', null, 'en tout'))] : [U.h('small', null, 'Plus personne !')]));
    c._str.setAttribute('aria-label', G.slice(0, 5).map(g => g.n + ' ' + J.NAMES[g.c]).join(', '));
  }

  window.__JAM_RENDER = function (root, s, v) {
    const hs = v.me.filter(i => !s.players[i].bot), one = s.tour ? 0 : hs.length ? hs[0] : -1, me = s.tour ? (hs.includes(s.turn) ? s.turn : -1) : one;
    const show = one >= 0 ? [one] : v.demo ? [0] : s.b.map((_, i) => i), key = s.gameNo + '|' + show.join() + '|' + s.tour; root._s = s; root._v = v;
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._lots = []; root._bn = {}; root._hk = null;
      root._box = U.h('div.jm-box' + (show.length > 1 ? '.many' : ''), null, show.map(p => { const c = U.h('div.jm-one'); c._p = p; c._ban = U.h('div.jm-ban.hidden'); if (show.length > 1) c.append(U.h('div.jm-nm', { style: { '--pc': s.players[p].color } }, s.players[p].avatar + ' ' + s.players[p].name)); const w = c._w = U.h('div.jm-w'); c.append(c._str = U.h('div.jm-str'), w, c._ban); return c; }));
      const b = (k, ic, lab, a) => { const e = U.h('button.jm-b', { type: 'button', 'aria-label': lab, onclick: () => { Sfx.play('tap'); root._v.send(one, a); } }, U.h('span', null, ic), U.h('small', null, lab)); const n = U.h('i'); e.append(n); e._n = n; root._bn[k] = e; return e; };
      root._pl = U.h('div.si-pls.jm-pls'); root._root = U.h('div.jm', null, root._box, show.length === 1 && !s.tour && !s.solo ? root._pl : null, hs.length && !s.tour && !v.tv ? U.h('div.jm-bar', null, b('hint', '💡', 'Indice', { hint: 1 }), b('plus', '🅿️', 'Une place', { plus: 1 }), b('re', '🔄', 'Refaire', { re: 1 })) : null); root.append(root._root);
      if (root._ro) root._ro.disconnect(); if (window.ResizeObserver) { root._ro = new ResizeObserver(() => { if (root.isConnected && root._s) draw(); }); root._ro.observe(root._box); }
    }
    draw();
    function draw() {
      const s = root._s, v = root._v;
      [...root._box.children].forEach((c, q) => {
        const p = c._p, b = s.b[p], wide = c._w.clientWidth > c._w.clientHeight * 1.35, X = root._lots[q];
        // 3D pour un seul parking à l'écran ; à plat pour plusieurs côte à côte, ou quand la hauteur manque (téléphone couché)
        let d3 = s.vue !== '2d' && show.length === 1 && c._w.clientHeight >= 250 && B3().canWebGL() && !B3().loadThree.failed;
        if (d3 && !window.THREE) { if (!root._w3) { root._w3 = 1; B3().loadThree(() => { root._w3 = 0; if (root.isConnected && root._s) draw(); }); } if (!B3().loadThree.failed) { setTimeout(() => { if (!window.THREE && root.isConnected && B3().loadThree.failed) draw(); }, 1500); return; } d3 = false; }
        let l = X; if (!l || l.id !== b.id || !!l.d3 !== d3 || (!d3 && l.wide !== wide)) {
          const tap = one >= 0 && !v.tv ? i => { const s = root._s, b = s.b[one], v = root._v, lot = root._lots[q], hum = s.tour ? v.me.includes(s.turn) && !s.players[s.turn].bot && !s.wait : true; if (s.over || !hum || b.done || b.jam || b.lot[i] !== 1) return; if (!J.free(b, i)) { lot.bump(i); Sfx.tone(311, .12, 'square', .06); Sfx.tone(392, .12, 'square', .05); return; } if (!b.sl.includes(-1)) { lot.refuse(); Sfx.play('bad'); return; } v.send(s.tour ? s.turn : one, { car: i }); } : null;
          if (d3) try {
            if (!root._st || root._st.dead) root._st = new D3.Stage(); if (root._st.el.parentNode !== c._w) c._w.replaceChildren(root._st.el, c._more = U.h('div.jm-more'));
            l = root._lots[q] = new D3.Lot3(root._st, b, D3.THEMES[s.solo ? Math.floor((s.first + b.idx) / 5) % 3 : b.idx % 3], { tap });
          } catch (e) { console.error(e); B3().loadThree.failed = true; if (root._st) root._st.dispose(); root._st = null; d3 = false; }
          if (!d3) { if (root._st) { root._st.dispose(); root._st = null; } l = root._lots[q] = new Lot(b, wide, { tap }); c._w.replaceChildren(l.svg); }
        }
        l.update(b, !v.demo && (one >= 0 || (v.tv && show.length === 1)));
        strip(c, b);
        const m = b.done ? '🎉 Parking vidé !' : b.jam ? '😱 Embouteillage !' : ''; if (c._m !== m) { c._m = m; c._ban.textContent = m; c._ban.className = 'jm-ban' + (m ? b.jam ? ' bad' : '' : ' hidden'); if (m && !v.demo && one >= 0) Sfx.play(b.jam ? 'bad' : 'crown'); }
        c._w.classList.toggle('off', s.tour && one >= 0 && !v.tv && !(v.me.includes(s.turn) && !s.players[s.turn].bot));
      });
      if (one < 0 || s.tour) return; const b = s.b[one];
      if (root._bn.hint) { const B = root._bn; B.hint._n.textContent = s.solo ? '' : b.hints; B.hint.disabled = !s.solo && !b.hints; B.plus._n.textContent = b.plus; B.plus.disabled = !b.plus; B.re.classList.toggle('go', !!(b.hint && b.hint.i < 0)); }
      if (b.hint && b.hint.id !== root._hk) { root._hk = b.hint.id; if (!v.demo) toast(b.hint.i < 0 ? 'Plus de solution d\'ici : ajoute une place 🅿️ ou recommence 🔄' : 'Sors la voiture ' + J.NAMES[b.L.cars[b.hint.i].c] + ' qui clignote'); }
      root._pl.replaceChildren(...s.players.map((p, i) => i === one ? null : U.h('div.si-p', { style: { '--pc': p.color } }, U.h('span', null, p.avatar), U.h('div', null, U.h('i', { style: { width: s.b[i].qi / s.b[i].L.q.length * 100 + '%' } })), U.h('b', null, s.b[i].jam ? '😱' : s.goal > 1 ? s.cl[i] + '/' + s.goal : ''))).filter(Boolean));
    }
  };
})();
