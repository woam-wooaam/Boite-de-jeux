/* Plis de pirates : décor, animations, bruitages et musique. Tout est dessiné et synthétisé ici, aucun fichier.
   Le jeu (pirates.js) reste seul maître des règles : ce fichier ne fait que montrer ce qui vient de changer. */
'use strict';
const PirFx = (function () {
  const T = () => performance.now();
  const calm = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
  const quick = (s, v) => !!s.quick || v.demo || calm();

  /* ---------- bruitages ---------- */
  let nbuf = null;
  function noise(d, type, f0, f1, vol, delay, att) {
    const c = Sfx.ensure(); if (!c) return;
    if (!nbuf) { nbuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const a = nbuf.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; }
    const t = c.currentTime + (delay || 0), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = nbuf; n.loop = true; f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + (att || 0.008)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    n.connect(f); f.connect(g); g.connect(c.destination); n.start(t, Math.random()); n.stop(t + d + 0.03);
  }
  const t_ = (...a) => Sfx.tone(...a);
  const SND = {
    vol: () => noise(0.2, 'bandpass', 700, 2600, 0.07),
    clac: () => { noise(0.07, 'lowpass', 1100, 300, 0.4); t_(150, 0.09, 'sine', 0.24, 0, -60); },
    poing: () => { noise(0.1, 'lowpass', 600, 150, 0.5); t_(105, 0.16, 'sine', 0.32, 0, -45); vibrate(30); },
    donne: () => noise(0.06, 'highpass', 2500, 4500, 0.07),
    sabre: () => { noise(0.24, 'highpass', 2500, 7500, 0.16); t_(2350, 0.4, 'triangle', 0.05, 0.05); t_(3140, 0.3, 'sine', 0.035, 0.05); vibrate(40); },
    tonnerre: () => { noise(1.5, 'lowpass', 700, 60, 0.55, 0.05); t_(62, 0.9, 'sine', 0.3, 0.05, -25); vibrate(180); },
    vague: () => { noise(1.7, 'bandpass', 260, 1300, 0.42, 0, 0.7); noise(0.9, 'highpass', 2500, 5000, 0.05, 0.6, 0.3); },
    harpe: () => [587, 698, 880, 1046, 1175].forEach((f, i) => t_(f, 0.4, 'triangle', 0.07, i * 0.06)),
    fumee: () => noise(0.6, 'lowpass', 1800, 180, 0.26, 0, 0.05),
    vent: () => noise(0.7, 'bandpass', 500, 1500, 0.12, 0, 0.3),
    piece: () => { t_(1568, 0.07, 'square', 0.035); t_(2093, 0.28, 'square', 0.035, 0.07); },
    pieces: () => { for (let i = 0; i < 9; i++) t_(1500 + Math.random() * 1200, 0.1, 'square', 0.025, 0.1 + i * 0.075); },
    coffre: () => { t_(95, 0.35, 'sawtooth', 0.03, 0, 60); noise(0.12, 'lowpass', 700, 200, 0.25, 0.3); },
    plouf: () => { noise(0.55, 'bandpass', 900, 220, 0.4); t_(320, 0.25, 'sine', 0.14, 0, -240); },
    planche: () => { t_(120, 0.2, 'sawtooth', 0.025, 0, 40); t_(150, 0.25, 'sawtooth', 0.025, 0.28, -40); },
    grince: () => t_(82 + Math.random() * 20, 0.7, 'sawtooth', 0.012, 0, 26),
    bonus: () => [784, 988, 1175, 1568].forEach((f, i) => t_(f, 0.16, 'triangle', 0.1, i * 0.07)),
  };
  function snd(v, n) { if (!v.demo && Store.get('sound', true) && !document.hidden) try { SND[n](); } catch (e) { } }

  /* ---------- musique : air de marin original en ré, à 6/8 ---------- */
  // [demi-tons au-dessus du ré, durée en croches] ; 8 mesures par partie
  const A = [[0, 2], [3, 1], [7, 2], [5, 1], [2, 2], [5, 1], [10, 3], [7, 1], [5, 1], [3, 1], [2, 2], [0, 1], [2, 3], [-5, 3], [0, 2], [3, 1], [7, 2], [12, 1], [10, 2], [5, 1], [2, 2], [5, 1], [3, 1], [5, 1], [7, 1], [5, 1], [2, 1], [-2, 1], [0, 6]];
  const B = [[7, 2], [10, 1], [10, 2], [7, 1], [5, 2], [10, 1], [14, 3], [12, 1], [10, 1], [7, 1], [3, 2], [7, 1], [9, 3], [5, 3], [7, 2], [3, 1], [10, 2], [7, 1], [5, 1], [7, 1], [5, 1], [2, 3], [-2, 1], [0, 1], [2, 1], [5, 2], [2, 1], [0, 6]];
  // accords : [basse, tierce, quinte]
  const Dm = [0, 3, 7], C_ = [-2, 2, 5], Am = [-5, -2, 2], F_ = [3, 7, 10], G_ = [5, 9, 12], CA = [Dm, C_, Dm, Am, Dm, C_, F_, Dm], CB = [F_, C_, Dm, G_, F_, C_, Am, Dm];
  const spread = p => { const r = Array(48).fill(null); let i = 0; p.forEach(([n, d]) => { r[i] = [n, d]; i += d; }); return r; };
  const PARTS = [[spread(A), CA], [spread(A), CA], [spread(B), CB], [spread(B), CB]];
  const hz = n => 293.66 * Math.pow(2, n / 12);
  const Mus = {
    root: null, tm: 0, out: null, mood: 'calme', k: 0, storm: 0, on: null,
    start(root, on) {
      this.on = on; if (this.root === root && this.tm) return; this.stop(); this.root = root; this.step = 0; this.next = 0;
      this.tm = setInterval(() => this.tick(), 70);
    },
    stop() { clearInterval(this.tm); this.tm = 0; this.root = null; if (this.out) { const o = this.out, s = this.sea; this.out = this.sea = null; try { o.gain.cancelScheduledValues(0); o.gain.setTargetAtTime(0.0001, Sfx.ctx.currentTime, 0.12); setTimeout(() => { try { s.stop(); o.disconnect(); } catch (e) { } }, 900); } catch (e) { } } },
    open(c) {
      const o = this.out = c.createGain(); o.gain.value = 0.0001; o.connect(c.destination);
      // la mer : un souffle filtré qui monte et descend
      if (!nbuf) noise(0.01, 'lowpass', 200, 100, 0.0002);
      const n = this.sea = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), lg = c.createGain();
      n.buffer = nbuf; n.loop = true; f.type = 'lowpass'; f.frequency.value = 480; g.gain.value = 0.05; l.frequency.value = 0.13; lg.gain.value = 0.03; l.connect(lg); lg.connect(g.gain); n.connect(f); f.connect(g); g.connect(o); n.start(); l.start(); n.onended = () => { try { l.stop(); } catch (e) { } }; this.sf = f; this.sg = g;
    },
    note(t, f, d, type, vol, cut) {
      const c = Sfx.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.02); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      if (cut) { const b = c.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); b.connect(g); const p = c.createOscillator(); p.type = type; p.frequency.value = f; p.detune.value = 11; p.connect(b); p.start(t); p.stop(t + d + 0.03); } else o.connect(g);
      g.connect(this.out); o.start(t); o.stop(t + d + 0.03);
    },
    hit(t, d, type, f, vol) { const c = Sfx.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = nbuf; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); n.connect(b); b.connect(g); g.connect(this.out); n.start(t, Math.random()); n.stop(t + d + 0.02); },
    tick() {
      if (!this.root || !this.root.isConnected) return this.stop();
      const c = Sfx.ctx, play = !document.hidden && this.on() && Store.get('sound', true);
      if (!play) { if (this.out) this.out.gain.setTargetAtTime(0.0001, c.currentTime, 0.1); this.next = 0; return; }
      if (!Sfx.ensure() || Sfx.ctx.state !== 'running') return;   // il faut un premier toucher
      const x = Sfx.ctx, now = x.currentTime; if (!this.out) this.open(x);
      this.out.gain.setTargetAtTime(0.8, now, 0.3); this.sf.frequency.setTargetAtTime(420 + this.storm * 700, now, 1); this.sg.gain.setTargetAtTime(0.05 + this.storm * 0.06, now, 1);
      if (!this.next) this.next = now + 0.1;
      const m = this.mood, e = m === 'calme' ? 0.27 : m === 'final' ? 0.155 : 0.215 - 0.045 * this.k;   // durée d'une croche
      while (this.next < now + 0.3) {
        const st = this.step % 192, [mel, ch] = PARTS[Math.floor(st / 48)], i = st % 48, b = i % 6, t = this.next, h = ch[Math.floor(i / 6)], q = mel[i];
        if (q) { if (m === 'calme') this.note(t, hz(q[0] + 12), q[1] * e * 0.95, 'triangle', 0.05); else { this.note(t, hz(q[0]), q[1] * e * 0.92, 'sawtooth', 0.034, 1700); if (m === 'final') this.note(t, hz(q[0] + 12), q[1] * e * 0.8, 'triangle', 0.03); } }
        if (b === 0) this.note(t, hz(h[0] - 24), e * 2.4, 'triangle', 0.13); if (b === 3) this.note(t, hz(h[2] - 24), e * 2.2, 'triangle', m === 'calme' ? 0.05 : 0.1);
        if (m === 'calme') { if (b === 2 || b === 4) this.note(t, hz(h[b === 2 ? 1 : 2] - 12), e * 1.6, 'sine', 0.035); }
        else { if (b === 2 || b === 5) h.forEach(n => this.note(t, hz(n - 12), e * 0.7, 'triangle', 0.028)); this.hit(t, 0.04, 'highpass', 6000, b % 3 ? 0.018 : 0.035); if (b === 0 || b === 3) this.hit(t, 0.1, 'lowpass', 260, m === 'final' ? 0.75 : 0.4); }
        if (m === 'final' && (b === 2 || b === 5)) this.hit(t, 0.08, 'lowpass', 420, 0.4);
        if (i === 24 && Math.random() < 0.35) SND.grince();
        this.step++; this.next += e;
      }
    },
  };
  // un seul appareil joue la musique : la télé, sinon l'hôte ; en ligne, chacun est chez soi
  const online = () => !!(App.lobby && App.lobby.online) || !!Online.room;
  const tvOn = () => !!(App.session && App.net && App.lobby && App.lobby.tvs && App.lobby.tvs.size);
  const owner = v => !v.demo && (v.tv || v.local || (!!App.session && !tvOn()) || (!App.session && online()));

  /* ---------- décor ---------- */
  const wave = (c, h) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="60"><path d="M0 ' + h + 'C20 ' + (h - 12) + ' 40 ' + (h - 12) + ' 60 ' + h + 'S100 ' + (h + 10) + ' 120 ' + h + 'S150 ' + (h - 6) + ' 160 ' + h + 'V60H0Z" fill="' + c + '"/></svg>') + '")';
  const LANT = '<svg viewBox="0 0 30 62" aria-hidden="true"><path d="M15 0V20" stroke="#6b4a2a" stroke-width="2.500"/><path d="M8 24c0-8 14-8 14 0z" fill="#3a2a1c"/><rect x="7" y="24" width="16" height="22" rx="4" fill="#ffd66b"/><path d="M15 29c4 5 4 8 0 12-4-4-4-7 0-12z" fill="#ff8a1f"/><path d="M7 24h16M7 46h16M11 24v22M19 24v22" stroke="#3a2a1c" stroke-width="2.200"/><rect x="9" y="46" width="12" height="5" rx="2" fill="#3a2a1c"/></svg>';
  function stage(root, s, v) {
    let k = root._k_ && root._k_.sea.isConnected ? root._k_ : null;
    if (!k) {
      k = root._k_ = { sea: U.h('div.pi-sea.pi-keep'), ciel: U.h('div.pi-ciel.pi-keep'), fx: U.h('div.pi-fx.pi-keep') };
      k.sea.innerHTML = '<i class="etoiles"></i><i class="lune"></i><i class="nuage"></i><i class="onde o1"></i><i class="onde o2"></i><i class="onde o3"></i><i class="pont"></i><i class="pluie"></i><i class="eclair"></i>';
      ['#1d4f78', '#174265', '#103350'].forEach((c, i) => { k.sea.children[3 + i].style.backgroundImage = wave(c, 16 + i * 3); });
      k.ciel.innerHTML = '<span class="lant g">' + LANT + '</span><span class="lant d">' + LANT + '</span>';
      k.mus = U.h('button.pi-mus', { type: 'button', 'aria-label': 'Musique', onclick: () => { const s = root._s, v = root._v; if (tvOn()) v.send(0, { mus: s.mus === false }); else Store.set('musPirates', !Store.get('musPirates', true)); Sfx.play('tap'); label(root); } }); k.mus.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="6.500" cy="18" r="2.800" fill="#fff"/><circle cx="16.500" cy="16" r="2.800" fill="#fff"/></svg>'; k.ciel.append(k.mus);
      root.append(k.sea, k.ciel, k.fx);
    }
    const st = s.list.length > 1 ? (s.round - 1) / (s.list.length - 1) : 0, last = s.round >= s.list.length;
    k.sea.style.setProperty('--st', st.toFixed(2)); k.sea.classList.toggle('last', last); k.sea.classList.toggle('demo', !!v.demo);
    if (owner(v)) {
      Mus.start(root, () => { const s = root._s, v = root._v; return !!s && !s.over && owner(v) && (v.tv ? s.mus !== false : Store.get('musPirates', true)); });
      const tot = s.n * s.players.length; Mus.storm = st; Mus.k = tot ? s.gone.length / tot : 0; Mus.mood = s.phase !== 'play' && s.phase !== 'trick' ? 'calme' : last || (s.n > 2 && s.hands[0] && tot - s.gone.length <= s.players.length) ? 'final' : 'mer';
    }
    label(root); return k;
  }
  function label(root) { const s = root._s, v = root._v, b = root._k_.mus, tv = tvOn(), show = !v.demo && !v.tv && (tv ? !!App.session : owner(v)), on = tv ? s.mus !== false : Store.get('musPirates', true); b.classList.toggle('hidden', !show); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', String(!!on)); }

  /* ---------- outils d'animation ---------- */
  const box = (root, el) => { const R = root.getBoundingClientRect(), r = el.getBoundingClientRect(), z = R.width / (root.offsetWidth || R.width) || 1; return { x: (r.left - R.left) / z, y: (r.top - R.top) / z, w: r.width / z, h: r.height / z }; };
  function anim(el, kf, o) { try { return el.animate(kf, Object.assign({ fill: 'both', easing: 'ease' }, o)); } catch (e) { return null; } }
  const wipe = root => { (root._tm || []).forEach(clearTimeout); root._tm = []; if (root._k_) root._k_.fx.innerHTML = ''; };
  const at = (root, ms, fn) => { (root._tm = root._tm || []).push(setTimeout(() => { if (root.isConnected) fn(); }, Math.max(0, ms))); };
  const put = (root, el, ms) => { root._k_.fx.append(el); if (ms) setTimeout(() => el.remove(), ms); return el; };
  const spot = (root, c) => root.querySelector('.pi-table [data-c="' + c + '"]');
  const seat = (root, p) => root.querySelectorAll('.pi-seat')[p];
  const copy = (el, r) => { const n = el.cloneNode(true); if (n.tagName === 'BUTTON') { n.setAttribute('tabindex', '-1'); } n.classList.remove('vol', 'in', 'sel', 'no', 'low', 'top', 'clac', 'donne'); n.classList.add('pi-clone'); n.style.cssText = '--w:' + r.w + 'px;left:' + r.x + 'px;top:' + r.y + 'px'; return n; };
  const shake = (root, k) => { const t = root.querySelector('.pi-table'); if (t) anim(t, [{ transform: 'none' }, { transform: 'translate(' + 3 * k + 'px,' + -2 * k + 'px)' }, { transform: 'translate(' + -3 * k + 'px,' + 2 * k + 'px)' }, { transform: 'translate(' + 2 * k + 'px,0)' }, { transform: 'none' }], { duration: 260, fill: 'none' }); };
  const shout = (root, txt, cls, ms) => put(root, U.h('div.pi-cri' + (cls || ''), null, txt), ms || 620);

  // la carte `c` vole de `from` jusqu'à sa place sur la table
  function fly(root, c, p, from, ms, delay, done) {
    const el = spot(root, c); if (!el) return done && done(); const r = box(root, el), n = copy(el, r);
    root._vol.add(c); el.classList.add('vol'); let dos = null;
    if (!from) { n.append(dos = U.h('div.pi-dos', { html: PirCartes.dos() })); const w = seat(root, p), q = w && box(root, w.firstChild); from = q ? { x: q.x + q.w / 2 - r.w * 0.2, y: q.y, w: r.w * 0.4 } : r; }
    at(root, delay, () => {
      put(root, n, ms + 40); const k = from.w / r.w, dx = from.x - r.x - r.w * (1 - k) / 2, dy = from.y - r.y - r.h * (1 - k) / 2, tilt = dx > 0 ? 14 : -14;
      if (dos) { anim(dos, [{ opacity: 1 }, { opacity: 1, offset: 0.55 }, { opacity: 0, offset: 0.56 }, { opacity: 0 }], { duration: ms, easing: 'linear' }); }
      snd(root._v, 'vol'); anim(n, [{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, { transform: 'translate(' + dx * 0.42 + 'px,' + (dy * 0.42 - 22) + 'px) scale(1.22) rotate(' + tilt + 'deg)', offset: 0.6 }, { transform: 'none' }], { duration: ms, easing: 'cubic-bezier(.4,.1,.5,1)' });
    });
    at(root, delay + ms, () => { root._vol.delete(c); const e = spot(root, c); if (e) { e.classList.remove('vol'); e.classList.add('clac'); } snd(root._v, 'clac'); if (done) done(); });
  }

  /* ---------- scènes ---------- */
  function flash(root) { root._k_.sea.classList.remove('zap'); void root._k_.sea.offsetWidth; root._k_.sea.classList.add('zap'); }
  // l'entrée d'un personnage, quand sa carte vient de se poser
  function enter(root, c, k) {
    const e = spot(root, c); if (!e) return; const r = box(root, e), cx = r.x + r.w / 2, cy = r.y + r.h / 2, pos = 'left:' + cx + 'px;top:' + cy + 'px;';
    if (k === 'k') { put(root, U.h('div.pi-nuit'), 900); flash(root); snd(root._v, 'tonnerre'); shake(root, 2); }
    else if (k === 'p') { put(root, U.h('div.pi-lame.pt', { style: pos + '--r:-35deg' }), 420); snd(root._v, 'sabre'); shake(root, 1); }
    else if (k === 's') { U.range(3).forEach(i => put(root, U.h('div.pi-rond', { style: pos + 'animation-delay:' + i * 140 + 'ms' }), 1100)); snd(root._v, 'harpe'); }
    else if (k === 'f') { anim(e, [{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(6deg)' }, { transform: 'none' }], { duration: 600, fill: 'none' }); snd(root._v, 'vent'); }
  }
  function smoke(root, c) { const e = spot(root, c); if (!e) return; const r = box(root, e); U.range(7).forEach(i => put(root, U.h('div.pi-fumee', { style: 'left:' + (r.x + r.w / 2) + 'px;top:' + (r.y + r.h / 2) + 'px;--s:' + r.w * 0.8 + 'px;--dx:' + Math.cos(i * 0.9) * r.w * 0.6 + 'px;--dy:' + Math.sin(i * 0.9) * r.h * 0.45 + 'px' }), 950)); snd(root._v, 'fumee'); }
  const hide = (root, c) => { root._cut.add(c); const e = spot(root, c); if (e) e.classList.add('vol'); };
  const SCENE = {
    sabre(root, W, L) {   // les cartes battues sont tranchées
      L.forEach((q, i) => at(root, i * 230, () => {
        const e = spot(root, q.c); if (!e) return; const r = box(root, e), n = [copy(e, r), copy(e, r)];
        put(root, U.h('div.pi-lame', { style: 'left:' + (r.x + r.w / 2) + 'px;top:' + (r.y + r.h / 2) + 'px;--l:' + r.w * 2.3 + 'px;--r:' + (i % 2 ? 38 : -38) + 'deg' }), 420); snd(root._v, 'sabre');
        at(root, 130, () => {
          hide(root, q.c); const up = i % 2 ? ['polygon(0 0,100% 0,100% 78%,0 22%)', 'polygon(0 22%,100% 78%,100% 100%,0 100%)'] : ['polygon(0 0,100% 0,100% 22%,0 78%)', 'polygon(0 78%,100% 22%,100% 100%,0 100%)'];
          n.forEach((x, j) => { x.style.clipPath = up[j]; put(root, x, 900); anim(x, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (j ? 9 : -9) + 'px,' + (j ? 12 : -8) + 'px) rotate(' + (j ? 9 : -9) + 'deg)', opacity: 1, offset: 0.4 }, { transform: 'translate(' + (j ? 26 : -26) + 'px,' + r.h * 0.9 + 'px) rotate(' + (j ? 48 : -48) + 'deg)', opacity: 0 }], { duration: 850, easing: 'ease-in' }); });
        });
      }));
    },
    crane(root, W, L) {   // le capitaine : nuit, éclair, crâne aux yeux rouges
      put(root, U.h('div.pi-nuit.long'), 1700); flash(root); snd(root._v, 'tonnerre'); shake(root, 2);
      const g = U.h('div.pi-crane'); g.innerHTML = '<svg viewBox="-14 -14 28 28" aria-hidden="true"><path d="M-9 -2C-9 -9 -5 -12 0 -12S9 -9 9 -2C9 2 7 4 5 5V9H-5V5C-7 4 -9 2 -9 -2Z" fill="#f4f1e4"/><circle cx="-4" cy="-2" r="2.700" fill="#15151f"/><circle cx="4" cy="-2" r="2.700" fill="#15151f"/><g class="yeux" fill="#ff2d3f"><circle cx="-4" cy="-2" r="1.500"/><circle cx="4" cy="-2" r="1.500"/></g><path d="M0 1L-1.500 4H1.500Z" fill="#15151f"/><path d="M-2 6V9M2 6V9" stroke="#15151f"/></svg>'; put(root, g, 1650);
      L.forEach((q, i) => at(root, 620 + i * 90, () => { const e = spot(root, q.c); if (!e) return; const n = copy(e, box(root, e)); hide(root, q.c); put(root, n, 800); anim(n, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-14px) rotate(-6deg)', opacity: 1, offset: 0.25 }, { transform: 'translateY(120px) rotate(' + (i % 2 ? 80 : -80) + 'deg) scale(.6)', opacity: 0 }], { duration: 760, easing: 'ease-in' }); }));
    },
    vague(root, W, L) {   // la sirène : une vague emporte les autres cartes
      const w = put(root, U.h('div.pi-vague'), 1800); w.innerHTML = '<svg viewBox="0 0 300 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 200V92C40 20 120 0 170 34C215 64 190 104 160 96C186 128 236 140 300 200Z" fill="#2aa9c9"/><path d="M0 200V122C40 60 100 40 140 62C120 60 104 78 118 98C150 140 220 150 270 200Z" fill="#1b83a8"/><path d="M34 64C74 18 136 10 168 40" fill="none" stroke="#e9fbff" stroke-width="7" stroke-linecap="round"/></svg>';
      snd(root._v, 'vague'); at(root, 60, () => snd(root._v, 'harpe')); const R = root.offsetWidth;
      anim(w, [{ transform: 'translateX(-105%)' }, { transform: 'translateX(105%)' }], { duration: 1650, easing: 'cubic-bezier(.35,.1,.6,1)' });
      L.forEach(q => { const e = spot(root, q.c); if (!e) return; const r = box(root, e); at(root, 420 + 700 * (r.x + r.w / 2) / R, () => { const e2 = spot(root, q.c); if (!e2) return; const n = copy(e2, r); hide(root, q.c); put(root, n, 900); anim(n, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + R * 0.3 + 'px,-34px) rotate(50deg)', opacity: 1, offset: 0.45 }, { transform: 'translate(' + R * 0.8 + 'px,60px) rotate(190deg)', opacity: 0 }], { duration: 850, easing: 'ease-in' }); }); });
    },
  };
  function boats(root, F) {   // drapeau blanc : la carte s'en va en barque
    F.forEach((q, i) => at(root, i * 120, () => {
      const e = spot(root, q.c); if (!e) return; const r = box(root, e), n = copy(e, r), b = U.h('div.pi-barque', { style: 'left:' + (r.x - r.w * 0.2) + 'px;top:' + (r.y + r.h * 0.78) + 'px;width:' + r.w * 1.4 + 'px' }); b.innerHTML = '<svg viewBox="0 0 70 26" aria-hidden="true"><path d="M2 4H68C64 18 56 25 46 25H22C12 25 6 18 2 4Z" fill="#a8652c"/><path d="M2 4H68L66 10H4Z" fill="#c98d4c"/></svg>';
      hide(root, q.c); put(root, n, 1250); put(root, b, 1250); snd(root._v, 'vent'); const R = root.offsetWidth - r.x + r.w;
      [n, b].forEach(x => anim(x, [{ transform: 'none' }, { transform: 'translate(' + R * 0.12 + 'px,-6px) rotate(-3deg)', offset: 0.25 }, { transform: 'translate(' + R * 0.45 + 'px,3px) rotate(3deg)', offset: 0.6 }, { transform: 'translate(' + R + 'px,-4px)' }], { duration: 1200, easing: 'ease-in' }));
    }));
  }
  function gather(root, s, ms) {   // le gagnant ramasse : les cartes glissent vers lui et deviennent une pièce
    const w = seat(root, s.win); if (!w) return; const d = box(root, w.firstChild), x = d.x + d.w / 2, y = d.y + d.h / 2;
    s.plays.forEach(q => { const e = spot(root, q.c); if (!e || root._cut.has(q.c)) return; const r = box(root, e), n = copy(e, r); hide(root, q.c); put(root, n, ms + 30); anim(n, [{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (x - r.x - r.w / 2) + 'px,' + (y - r.y - r.h / 2) + 'px) scale(.18) rotate(160deg)', opacity: 0.7 }], { duration: ms, easing: 'cubic-bezier(.5,0,.7,1)' }); });
    at(root, ms, () => { put(root, U.h('div.pi-or', { style: 'left:' + x + 'px;top:' + y + 'px' }), 620); snd(root._v, 'piece'); });
  }

  /* ---------- ce qui a changé depuis le dernier affichage ---------- */
  const note = s => ({ g: s.gameNo, r: s.round, ph: s.phase, tr: s.gone.length, pl: s.plays.map(q => q.c), won: s.won.slice() });
  function before(root, s, v) {
    const p = root._p, K = window.__PIRATES; root._vol = root._vol || new Set(); root._cut = root._cut || new Set();
    const ev = { round: !p || p.g !== s.gameNo || p.r !== s.round, first: !p }; ev.phase = ev.round || p.ph !== s.phase; ev.trick = ev.round || p.tr !== s.gone.length;
    ev.cards = s.plays.filter(q => ev.trick || !p.pl.includes(q.c)); ev.from = {};
    if (ev.round || ev.trick || s.phase === 'score') { wipe(root); root._vol.clear(); root._cut.clear(); }
    else if (ev.phase && s.phase !== 'trick') wipe(root);
    if (ev.phase || ev.round) root._f = {};
    if (ev.first && !v.demo) Ponton.load();
    if (ev.round && s.phase === 'bid' && !s.over && !v.demo) root._deal = T();
    ev.cards.forEach(q => { const e = root.querySelector('.pi-hand [data-c="' + q.c + '"]'); if (e) ev.from[q.c] = box(root, e); });
    if (ev.first && s.phase !== 'bid') ev.cards = [];   // reprise d'une partie : on ne rejoue rien
    if (!root._sw) { root._sw = 1; root.addEventListener('pointerdown', e => { const s = root._s, v = root._v; if (e.target.closest('button') || !v || !v.me.length || !['show', 'trick'].includes(s.phase)) return; v.send(v.me[0], { skip: 1 }); }); }
    root._p = note(s); ev.kind = K.kind; return ev;
  }
  function after(root, s, v, ev, redraw) {
    if (s.over) return; const f = root._f, Q = quick(s, v), el = s.at ? U.clamp(v.now() - s.at, 0, 1e6) : 1e6;
    if (ev.phase && s.phase === 'bid' && !v.demo) U.range(Math.min(s.n, 8)).forEach(i => at(root, i * 90, () => snd(v, 'donne')));
    if (v.demo) { ev.cards = []; f.land = f.rev = f.tot = true; if (['show', 'trick'].includes(s.phase)) redraw(); return; }
    const ms = Q ? 220 : 380;
    ev.cards.forEach((q, i) => fly(root, q.c, q.p, ev.from[q.c], ms, i * 130, () => { const k = q.c === 66 ? 'y' : ev.kind(q.c, q.as); if (k === 'y' && !Q) smoke(root, q.c); else if (!Q && k !== 'n' && s.phase === 'play' && root._s.phase === 'play') enter(root, q.c, k); }));
    if (ev.phase && s.phase === 'show') {
      const R = Q ? 250 : 1950; if (el > R) { f.rev = true; return redraw(); }
      if (!Q) ['YO !', 'HO !', 'HO !!'].forEach((t, i) => { if (el < 100 + i * 600) at(root, 100 + i * 600 - el, () => { shout(root, t); snd(v, 'poing'); shake(root, 1 + i * 0.6); root.querySelectorAll('.pi-bid.poing').forEach(b => { anim(b.firstChild, [{ transform: 'translateY(-16px) scale(1.25)' }, { transform: 'translateY(3px) scale(1)' }, { transform: 'none' }], { duration: 300 }); }); }); });
      at(root, R - el, () => { f.rev = true; snd(v, 'donne'); snd(v, 'clac'); redraw(); });
    }
    if (ev.phase && s.phase === 'trick') {
      const D = s.until - s.at, L = ms + (Q ? 60 : 140), last = Math.max(0, ev.cards.length - 1) * 130; if (el > D - 200 || !s.at) { f.land = true; return redraw(); }
      const W = s.plays.find(q => q.p === s.win), others = s.plays.filter(q => q !== W), flags = others.filter(q => ev.kind(q.c, q.as) === 'f'), rest = others.filter(q => !flags.includes(q)), sc = Q ? '' : s.scene;
      at(root, L + last - el, () => { f.land = true; redraw(); if (s.gain) { snd(v, 'bonus'); const w = spot(root, W.c), r = w && box(root, w); if (r) put(root, U.h('div.pi-plus', { style: 'left:' + (r.x + r.w / 2) + 'px;top:' + r.y + 'px' }, '+' + s.gain), 1500); } });
      if (sc && SCENE[sc]) at(root, L + last + 260 - el, () => SCENE[sc](root, W, sc === 'sabre' ? rest : others));
      if (!Q && flags.length && sc !== 'crane' && sc !== 'vague') at(root, L + last + (sc ? 700 : 350) - el, () => boats(root, flags));
      at(root, D - (Q ? 330 : 520) - el, () => gather(root, s, Q ? 260 : 420));
    }
    if (ev.phase && s.phase === 'score') {
      if (el > 3400) { f.tot = true; return; } const good = s.row.map((r, i) => r.won === r.bid ? i : -1).filter(i => i >= 0), bad = s.row.length - good.length;
      if (good.length) { at(root, 250 - el, () => snd(v, 'coffre')); at(root, 550 - el, () => snd(v, 'pieces')); } if (bad) { at(root, 200 - el, () => snd(v, 'planche')); at(root, (Ponton.can() && window.THREE ? Ponton.SPLASH * (Q ? 555 : 1000) : 1500) - el, () => snd(v, 'plouf')); }
    }
  }
  const since = (s, v) => s.at ? U.clamp(v.now() - s.at, 0, 1e6) : 1e6;
  return { stage, before, after, quick, since, T, anim, _: Mus };
})();
