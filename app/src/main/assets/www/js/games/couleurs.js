/* Chasse aux couleurs (id « couleurs ») — 1 à 4 joueurs : trouver un objet de la couleur demandée et le montrer à l'appareil photo. */
'use strict';
(function () {
  const HUNT = 60000, AFTER = 12000, COL = {
    rouge: ['#e02b3c', 'du ROUGE', (h, s, v) => (h < 13 || h > 343) && s > .5 && v > .22], orange: ['#ff8a1f', 'de l\'ORANGE', (h, s, v) => h >= 11 && h < 40 && s > .55 && v > .52], jaune: ['#ffd21e', 'du JAUNE', (h, s, v) => h >= 40 && h < 70 && s > .38 && v > .45],
    vert: ['#2fa84f', 'du VERT', (h, s, v) => h >= 70 && h < 172 && s > .22 && v > .14], bleu: ['#2468e0', 'du BLEU', (h, s, v) => h >= 185 && h < 255 && s > .32 && v > .16], violet: ['#8b3fd6', 'du VIOLET', (h, s, v) => h >= 250 && h < 312 && s > .2 && v > .14],
    rose: ['#ff7ab8', 'du ROSE', (h, s, v) => (h >= 308 || h < 14) && s > .16 && s < .68 && v > .55], blanc: ['#ffffff', 'du BLANC', (h, s, v) => s < .17 && v > .62], noir: ['#17171f', 'du NOIR', (h, s, v) => v < .2], marron: ['#7a4a24', 'du MARRON', (h, s, v) => (h < 42 || h > 350) && s > .28 && v > .15 && v < .56],
  };
  const hsv = (r, g, b) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m; let h = 0; if (d) h = M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, M ? d / M : 0, M]; };
  const match = (id, r, g, b) => COL[id][2](...hsv(r, g, b));
  function round(s, now) { s.round++; s.phase = 'show'; s.c = s.bag[(s.round - 1) % s.bag.length]; s.f = s.players.map(() => 0); s.got = s.players.map(() => 0); if (s.tour) s.turn = (s.turn + 1) % s.players.length; s.until = now + (s.tour ? 3400 : 2600); }
  /* Télé : l'image de chaque appareil photo, sans la couleur en fond (sinon il suffirait de viser la télé) */
  function tele(root, s) {
    if (root._key !== s.gameNo || !root._tv || root._tv.length !== s.players.length) {
      root._key = s.gameNo; root.innerHTML = ''; CamTv.frames = {}; root._t = U.h('div.cl-titre');
      root._tv = s.players.map(p => { const img = U.h('img', { alt: '' }), no = U.h('div.no'), pt = U.h('b'); return { img, no, pt, el: U.h('div.cl-vue', { style: { '--pc': p.color } }, img, no, U.h('span', null, p.avatar + ' ' + p.name), pt) }; });
      const st = root._st = U.h('div.cl.tele.n' + s.players.length, null, root._t, U.h('div.cl-vues', null, root._tv.map(x => x.el))); root.append(st);
      const iv = setInterval(() => {
        if (!st.isConnected) return clearInterval(iv); const t = Date.now();
        root._tv.forEach((x, i) => { const f = CamTv.frames[i], ok = !!f && t - f.t < 4000; if (ok && x.d !== f.d) { x.d = f.d; x.img.src = 'data:image/jpeg;base64,' + f.d; } x.el.classList.toggle('live', ok); });
      }, 80);
    }
    const T = s.players[s.turn];
    root._t.innerHTML = s.phase === 'res' ? '<b>' + (s.f.some(Boolean) ? '👏 Bravo !' : '⏰ Personne !') + '</b>' : (s.tour ? U.esc(T.avatar + ' ' + T.name) + ', trouve ' : 'Trouve ') + '<b>' + COL[s.c][1] + '</b>';
    s.players.forEach((p, i) => { const x = root._tv[i]; x.no.textContent = p.bot ? '🤖' : p.avatar; x.el.classList.toggle('ok', !!s.f[i]); x.pt.textContent = s.f[i] ? (s.solo ? '✅' : '✅ +' + s.got[i]) : ''; });
  }
  const who = s => s.tour ? [s.turn] : s.players.map((_, i) => i);
  registerGame({
    id: 'couleurs', name: 'Chasse aux couleurs', emoji: '🌈', color: '#06a77d', tag: 'Trouve du rouge, vite !', seats: { min: 1, max: 4 },
    options: [{ key: 'n', label: 'Couleurs', choices: [['5', '5'], ['7', '7'], ['9', '9']], def: '5' }, { key: 'lvl', label: 'Robots', choices: [['1', 'Rêveurs'], ['2', 'Rapides'], ['3', 'Éclairs']], def: '1' }],
    rules: '<p>Une couleur s\'affiche : « Trouve du rouge ! » Cherche un objet de cette couleur dans la pièce et <b>vise-le avec l\'appareil photo</b>, de près, jusqu\'à ce que l\'anneau se remplisse.</p><p>Le premier marque <b>3 points</b>, le deuxième 2, les suivants 1. Seul, bats ton temps ! <b>Sur un seul téléphone</b>, chacun cherche à son tour : plus tu es rapide, plus tu marques.</p><p>💡 Il faut de la lumière. ⚠️ On marche, on ne court pas, et on regarde où on va !</p><p>🔒 La couleur est lue sur le téléphone et rien n\'est enregistré. Si une <b>télé</b> affiche la partie, on y voit l\'image des appareils photos en direct ; le bouton 📺 coupe la tienne.</p>',
    init(players, o, now) { const s = { players, solo: players.length === 1, lvl: o.lvl || '1', n: +o.n || 5, sc: players.map(() => 0), tm: players.map(() => 0), bag: U.shuffle(Object.keys(COL).filter(k => k !== 'noir')), round: 0, turn: U.rnd(players.length), tour: players.length > 1 && !!o.$local && players.filter(p => !p.bot).length > 1, over: false }; if (s.tour) s.n *= 1; s.tot = s.tour ? Math.min(3, s.n) * players.length : s.n; round(s, now || Date.now()); return s; },
    active: s => s.phase === 'hunt' ? who(s).filter(i => !s.f[i]) : [], noTurnToast: () => true, noTurnCue: s => !s.tour, score: (s, p) => s.solo ? (s.tm[p] / 1000).toFixed(1) + ' s' : s.sc[p], rankOf: (s, p) => s.sc[p] * 1e6 - s.tm[p] / 1e3,
    act(s, p, a, now) {
      if (s.over || !a || !a.found || a.r !== s.round || s.phase !== 'hunt' || s.f[p] || !who(s).includes(p)) return false; const t = now - s.t; s.f[p] = Math.max(1, t); s.tm[p] += t; const k = s.f.filter(Boolean).length;
      s.got[p] = s.tour ? (t < 12000 ? 3 : t < 25000 ? 2 : 1) : [3, 2, 1, 1][k - 1]; s.sc[p] += s.got[p]; fx(s, 'good'); if (who(s).every(i => s.f[i])) { s.phase = 'res'; s.until = now + 2600; } else if (k === 1) s.until = Math.min(s.until, now + AFTER); return true;
    },
    tick(s, now) {
      if (s.over) return false; let ch = false;
      if (s.phase === 'hunt') s.players.forEach((p, i) => { if (p.bot && !s.f[i] && s.bt[i] && now >= s.bt[i]) ch = this.act(s, i, { found: 1, r: s.round }, now) || ch; });
      if (now < s.until) return ch;
      if (s.phase === 'show') { s.phase = 'hunt'; s.t = now; s.until = now + HUNT; const [a, b] = { '1': [9000, 26000], '2': [6000, 16000], '3': [4000, 10000] }[s.lvl] || [9000, 26000]; s.bt = s.players.map((p, i) => p.bot && who(s).includes(i) ? now + a + Math.random() * (b - a) : 0); fx(s, 'go'); }
      else if (s.phase === 'hunt') { who(s).forEach(i => { if (!s.f[i]) s.tm[i] += HUNT; }); s.phase = 'res'; s.until = now + 2600; fx(s, 'bad'); }
      else if (s.round >= s.tot) { s.over = true; fx(s, 'win'); if (s.solo) { const k = 'couleurs_' + s.n, r = Store.get(k, 0), t = Math.round(s.tm[0]); s.winners = [0]; s.msg = s.n + ' couleurs en <b>' + (t / 1000).toFixed(1).replace('.', ',') + ' s</b>'; if (!s.players[0].bot) { if (!r || t < r) { Store.set(k, t); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + (r / 1000).toFixed(1).replace('.', ',') + ' s'; } } else { const m = Math.max(...s.sc); let w = s.sc.map((v, i) => v === m ? i : -1).filter(i => i >= 0); if (w.length > 1) { const q = Math.min(...w.map(i => s.tm[i])); w = w.filter(i => s.tm[i] === q); } s.winners = w; } }
      else round(s, now); return true;
    },
    status: (s, v) => s.over ? '' : 'Couleur <b>' + s.round + '/' + s.tot + '</b>',
    render(root, s, v) {
      if (v.tv) return tele(root, s);
      const hs = v.me.filter(i => !s.players[i].bot), me = s.tour ? (hs.includes(s.turn) ? s.turn : -1) : hs.length ? hs[0] : -1; root._s = s; root._v = v; root._me = me;
      if (root._key !== s.gameNo) {
        root._key = s.gameNo; root.innerHTML = ''; root._t = U.h('div.cl-titre'); const img = U.h('img.cl-img', { alt: '' }), ring = U.h('div.cl-ring'); ring.innerHTML = '<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="none" stroke="#0007" stroke-width="13"/><circle cx="60" cy="60" r="50" fill="none" stroke="#fff" stroke-width="5"/><circle class="p" cx="60" cy="60" r="50" fill="none" stroke-width="13" stroke-dasharray="314" stroke-dashoffset="314" transform="rotate(-90 60 60)"/></svg><b></b>'; const cam = root._cam = U.h('div.cl-cam', null, img, ring); root._o = U.h('div.cl-o'); const tvb = U.h('button.cl-tv.hidden', { type: 'button', onclick: () => { const i = CamTv.now(); if (i) { CamTv.flip(i); Sfx.play('tap'); } } }); cam.append(tvb); const st = root._st = U.h('div.cl', null, root._t, cam, root._o); root.append(st);
        const pr = ring.querySelector('.p'), nm = ring.querySelector('b'); let hold = 0, sent = 0, mode = '', last = 0, rgb = null, x = .5, y = .5; const near = c => { let b = '', d = 1e9; for (const k in COL) { const q = parseInt(COL[k][0].slice(1), 16), e = ((q >> 16) - c[0]) ** 2 + ((q >> 8 & 255) - c[1]) ** 2 + ((q & 255) - c[2]) ** 2; if (e < d) { d = e; b = k; } } return b; };
        const palette = () => {   // sans appareil photo : une nappe d'objets à parcourir du doigt
          mode = 'pal'; cam.classList.add('pal'); const E = [['🍎', '#d42a35'], ['🍊', '#ff8f1f'], ['🍋', '#ffdc2e'], ['🥦', '#3f9b45'], ['🫐', '#2d58c9'], ['🍆', '#7a35b8'], ['🌸', '#ff86bd'], ['🥛', '#fbfbfb'], ['🎩', '#16161d'], ['🐻', '#7b4b26'], ['🍓', '#df2f40'], ['🥕', '#ff8a24'], ['🐸', '#4fb04a'], ['👖', '#2f63cf'], ['🍇', '#8a43c9'], ['🐷', '#ff93bf']]; const g = U.h('div.cl-pal', null, U.shuffle(E.slice()).map(([e, c]) => { const d = U.h('div', { style: { background: c } }, e); d._c = c; return d; })); cam.prepend(g);
          const mv = e => { const r = cam.getBoundingClientRect(); ring.style.left = e.clientX - r.left + 'px'; ring.style.top = e.clientY - r.top + 'px'; const t = document.elementsFromPoint(e.clientX, e.clientY).find(q => q._c); if (t) { const n = parseInt(t._c.slice(1), 16); rgb = [n >> 16, n >> 8 & 255, n & 255]; } }; cam.addEventListener('pointerdown', mv); cam.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') mv(e); });
        };
        if (hs.length && !v.demo) Sense.open('cam', cam, ok => { if (ok) mode = 'cam'; else palette(); }); else if (v.demo) palette(); else cam.classList.add('hidden');
        const loop = now => {
          if (!st.isConnected) return; requestAnimationFrame(loop); const s = root._s, me = root._me, dt = Math.min(.1, (now - last) / 1000); last = now;
          if (mode === 'cam') { let f = ''; try { f = Bridge.getCam(); } catch (e) { } if (f) { const a = f.split(','); rgb = [+a[0], +a[1], +a[2]]; img.src = 'data:image/jpeg;base64,' + a[4]; img.style.transform = 'translate(-50%, -50%) rotate(' + a[3] + 'deg)'; img.classList.toggle('side', a[3] % 180 !== 0); if (root._me >= 0 && ['show', 'hunt', 'res'].includes(s.phase)) CamTv.push(img, +a[3]); } }
          { const i = mode === 'cam' && CamTv.now(), k = i && i.tv ? CamTv.on(i) ? 1 : 2 : 0; if (tvb._k !== k) { tvb._k = k; tvb.classList.toggle('hidden', !k); tvb.classList.toggle('on', k === 1); tvb.textContent = k === 1 ? '📺 Image sur la télé : oui' : '📺 Image sur la télé : non'; } }
          const on = me >= 0 && s.phase === 'hunt' && !s.f[me] && rgb; let ok = false; if (rgb) { ok = match(s.c, ...rgb); nm.textContent = near(rgb); nm.style.background = 'rgb(' + rgb.join() + ')'; nm.style.color = rgb[0] * .3 + rgb[1] * .6 + rgb[2] * .1 > 150 ? '#222' : '#fff'; }
          hold = on && ok ? hold + dt : Math.max(0, hold - dt * 2.5); const q = Math.min(1, hold / .75); pr.style.strokeDashoffset = 314 * (1 - q); if (on && ok && Math.floor(hold * 8) !== Math.floor((hold - dt) * 8)) vibrate(10); if (q >= 1 && sent !== s.round) { sent = s.round; hold = 0; vibrate(90); root._v.send(me, { found: 1, r: s.round }); }
        }; requestAnimationFrame(loop);
      }
      const C = COL[s.c], T = s.players[s.turn], fin = me >= 0 && s.f[me]; root._st.style.setProperty('--c', C[0]); root._st.style.setProperty('--k', ['jaune', 'blanc', 'rose', 'orange'].includes(s.c) ? '#222' : '#fff'); root._st.className = 'cl ' + s.phase + (fin ? ' fin' : '');
      root._t.innerHTML = s.phase === 'show' ? (s.tour ? U.esc(T.avatar + ' ' + T.name) + ', trouve…' : 'Trouve…') + '<b>' + C[1] + '</b>' : s.phase === 'res' ? '<b>' + (s.f.some(Boolean) ? '👏 Bravo !' : '⏰ Personne !') + '</b>' : fin ? '✅ Trouvé en ' + (s.f[me] / 1000).toFixed(1).replace('.', ',') + ' s' : 'Trouve <b>' + C[1] + '</b>';
      root._o.replaceChildren(...s.players.map((p, i) => s.tour && i !== s.turn ? null : U.h('div', { style: { '--pc': p.color } }, U.h('span', null, p.avatar), U.h('b', null, s.f[i] ? (s.solo ? '✅' : '+' + s.got[i]) : s.phase === 'hunt' ? '🔎' : '…'))).filter(Boolean));
    },
  });
  window.__COULEURS = { COL, match };
})();
