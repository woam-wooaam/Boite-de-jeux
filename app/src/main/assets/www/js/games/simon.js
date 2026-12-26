/* Croa-Croa (id « simon ») — 1 à 4 joueurs : façon Simon, une chorale de grenouilles à imiter.
   « tous » : la mélodie est jouée, chacun la répète en même temps sur son écran, elle s'allonge à chaque manche.
   « tour » : on répète la mélodie puis on ajoute une note, au joueur suivant (obligatoire à plusieurs sur un seul téléphone). */
'use strict';
(function () {
  const COL = [['#ff5d8f', '#c9184a'], ['#ffc928', '#d98e00'], ['#35c9f0', '#0a7fa8'], ['#9b6bff', '#5b2fc4'], ['#ff8a3d', '#c4500a'], ['#59d66b', '#1f8f3a']];
  const TONE = [262, 330, 392, 523, 659, 784], NAME = ['rose', 'jaune', 'bleue', 'violette', 'orange', 'verte'];
  const MAX = 30, SKILL = { '1': 6, '2': 9, '3': 13 };
  // un accessoire chacune : on les reconnaît aussi sans les couleurs
  const HAT = [
    '<path d="M60 24L44 15V33ZM60 24L76 15V33Z" fill="#fff" stroke="#c9184a" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="24" r="4.5" fill="#c9184a"/>',
    '<path d="M44 31L41 12L51 21L60 8L69 21L79 12L76 31Z" fill="#fff3b0" stroke="#d98e00" stroke-width="2.5" stroke-linejoin="round"/><circle cx="60" cy="25" r="3" fill="#e63946"/>',
    '<path d="M38 31H82" stroke="#12304a" stroke-width="5" stroke-linecap="round"/><path d="M46 30V9H74V30Z" fill="#1d4668"/><path d="M46 25H74" stroke="#fff" stroke-width="5"/>',
    '<path d="M60 3L45 32H75Z" fill="#ffd447" stroke="#5b2fc4" stroke-width="2.5" stroke-linejoin="round"/><path d="M53 17L69 21M49 25L72 29" stroke="#e63980" stroke-width="3"/><circle cx="60" cy="5" r="5" fill="#fff"/>',
    '<g fill="#fff"><circle cx="60" cy="13" r="6"/><circle cx="69" cy="20" r="6"/><circle cx="65" cy="30" r="6"/><circle cx="55" cy="30" r="6"/><circle cx="51" cy="20" r="6"/></g><circle cx="60" cy="22" r="5.5" fill="#ffc928"/>',
    '<path d="M40 31Q42 10 60 10T80 31Z" fill="#e63946"/><path d="M38 31H82" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="9" r="6" fill="#fff"/>',
  ];
  function frog(i) {
    const [c, d] = COL[i];
    return '<svg viewBox="0 0 120 126" aria-hidden="true"><ellipse class="si-rip" cx="60" cy="106" rx="54" ry="15" fill="none" stroke="#fff" stroke-width="3"/><path d="M60 106L116 98A57 16 0 1 1 104 94Z" fill="#2f9e5b"/><path d="M60 106L30 96M60 106L22 109M60 106L50 119M60 106L82 117" stroke="#7bd89b" stroke-width="2" opacity=".6"/>' +
      '<g class="si-b"><path d="M27 101Q12 84 31 76M93 101Q108 84 89 76" fill="' + d + '"/><path d="M24 104Q28 96 40 100M96 104Q92 96 80 100" stroke="' + d + '" stroke-width="8" stroke-linecap="round" fill="none"/>' +
      '<path d="M22 72C22 44 40 38 60 38S98 44 98 72C98 96 82 104 60 104S22 96 22 72Z" fill="' + c + '"/><path d="M30 62C33 47 45 43 58 43" stroke="#fff" stroke-width="5" stroke-linecap="round" fill="none" opacity=".45"/>' +
      '<ellipse class="si-sac" cx="60" cy="90" rx="23" ry="13" fill="#fff8e0"/>' +
      '<circle cx="38" cy="40" r="14" fill="' + c + '"/><circle cx="82" cy="40" r="14" fill="' + c + '"/><circle cx="38" cy="39" r="10" fill="#fff"/><circle cx="82" cy="39" r="10" fill="#fff"/>' +
      '<g class="si-ey"><circle cx="40" cy="40" r="5.5" fill="#1b1b2f"/><circle cx="80" cy="40" r="5.5" fill="#1b1b2f"/><circle cx="42" cy="38" r="2" fill="#fff"/><circle cx="82" cy="38" r="2" fill="#fff"/></g>' +
      '<g class="si-joy" fill="none" stroke="#1b1b2f" stroke-width="4" stroke-linecap="round"><path d="M32 41Q38 33 44 41M76 41Q82 33 88 41"/></g>' +
      '<circle cx="31" cy="66" r="5" fill="#fff" opacity=".35"/><circle cx="89" cy="66" r="5" fill="#fff" opacity=".35"/>' +
      '<path class="si-m0" d="M42 66Q60 80 78 66" fill="none" stroke="#1b1b2f" stroke-width="4" stroke-linecap="round"/><path class="si-mx" d="M46 74Q60 62 74 74" fill="none" stroke="#1b1b2f" stroke-width="4" stroke-linecap="round"/>' +
      '<g class="si-m1"><ellipse cx="60" cy="70" rx="17" ry="13" fill="#5c1030"/><ellipse cx="60" cy="77" rx="10" ry="5" fill="#ff7d9c"/></g>' + HAT[i] + '</g></svg>';
  }

  const alive = s => s.players.map((_, i) => i).filter(i => s.lives[i] > 0);
  const step = n => Math.max(300, 640 - 24 * n);
  const LEAD = 850;

  function play(s, now) { s.phase = 'play'; s.no++; s.t0 = now; s.until = now + LEAD + s.mel.length * step(s.mel.length) + 150; }
  function listen(s, now) {
    s.phase = 'repeat'; s.no++; s.bt = s.players.map(() => null);
    s.until = !s.tour ? now + 4500 + s.mel.length * 1100 : s.net ? now + 14000 : 0; s.span = s.until - now;
  }
  function round(s, now, grow) {
    const n = grow ? (s.mel.length ? 1 : s.from) : 0;
    for (let k = 0; k < n; k++) { let x; do x = U.rnd(s.n); while (s.mel.length > 1 && x === s.mel[s.mel.length - 1] && x === s.mel[s.mel.length - 2]); s.mel.push(x); }   // jamais trois fois la même de suite
    s.round++; s.at = s.players.map(() => 0); s.bad = s.players.map(() => null); s.st = s.players.map((_, i) => s.lives[i] > 0 ? 'go' : 'out');
    play(s, now);
  }
  function miss(s, p, n) {
    s.bad[p] = { n, ok: s.mel[s.at[p]] }; s.st[p] = 'ko'; s.lives[p]--;
    if (s.lives[p] <= 0) s.outAt[p] = s.round * 100 + s.at[p];
  }
  function closeRound(s, now) { s.phase = 'res'; s.no++; s.until = now + (s.bad.some(Boolean) ? 1900 : 900); }
  function end(s) {
    s.over = true;
    if (s.solo) {
      const len = s.best[0], key = 'simon_best_' + s.n, rec = Store.get(key, 0);
      s.winners = [0]; s.msg = 'Mélodie de <b>' + len + ' note' + (len > 1 ? 's' : '') + '</b> !';
      if (!s.players[0].bot) { if (len > rec) { Store.set(key, len); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + rec; }
      return;
    }
    let w = alive(s);
    if (!w.length) { const m = Math.max(...s.outAt); w = s.players.map((_, i) => i).filter(i => s.outAt[i] === m); }   // tous tombés ensemble : le plus loin dans la mélodie
    if (w.length === s.players.length) s.draw = true; else s.winners = w;
    s.msg = 'La mélodie comptait <b>' + s.mel.length + ' notes</b>.';
  }
  const done = s => { const a = alive(s).length; return s.solo ? !a : a <= 1; };
  function nextTurn(s) { do s.turn = (s.turn + 1) % s.players.length; while (s.lives[s.turn] <= 0); s.at[s.turn] = 0; s.bad = s.players.map(() => null); s.st = s.players.map((_, i) => s.lives[i] <= 0 ? 'out' : i === s.turn ? 'go' : ''); }

  function note(s, p, n, now) {
    if (s.tour) {
      const k = s.at[p]; s.last = { p, n, id: (s.last ? s.last.id : 0) + 1 };
      if (k < s.mel.length && n !== s.mel[k]) { miss(s, p, n); s.round++; fx(s, 'bad'); closeRound(s, now); return; }
      if (s.until) s.until = now + 14000;
      if (k < s.mel.length) s.at[p]++;
      else { s.mel.push(n); s.best[p] = s.mel.length; s.at[p]++; s.phase = 'pass'; s.until = now + 700; }
      return;
    }
    if (n !== s.mel[s.at[p]]) miss(s, p, n);
    else if (++s.at[p] === s.mel.length) { s.st[p] = 'ok'; s.best[p] = s.mel.length; }
    if (!s.st.includes('go')) closeRound(s, now);
  }

  /* robots : plus la mélodie est longue, plus ils risquent de se tromper */
  function botNotes(s, now) {
    let ch = false;
    s.players.forEach((pl, p) => {
      if (!pl.bot || s.phase !== 'repeat' || s.st[p] !== 'go') return;
      let b = s.bt[p];
      if (!b) {
        const len = s.mel.length, L = (SKILL[lvRob(s, p)] || 9) - (s.n > 4 ? 1 : 0), fail = Math.random() < 1 / (1 + Math.exp((L - len) / 1.3));
        b = s.bt[p] = { at: now + 600 + U.rnd(500), gap: 380 + U.rnd(170), bad: fail ? Math.floor(len * (.4 + Math.random() * .6)) : -1 };
      }
      if (now < b.at) return;
      b.at = now + b.gap; const k = s.at[p], good = k < s.mel.length ? s.mel[k] : U.rnd(s.n);
      note(s, p, k === b.bad && k < s.mel.length ? (good + 1 + U.rnd(s.n - 1)) % s.n : good, now); ch = true;
    });
    return ch;
  }

  function sing(root, n, ms, quiet) {
    const f = root._f && root._f[n]; if (!f) return;
    f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); clearTimeout(f._t); f._t = setTimeout(() => f.classList.remove('on'), ms);
    const m = U.h('i.si-nt', null, n % 2 ? '♫' : '♪'); f.append(m); setTimeout(() => m.remove(), 900);
    if (!quiet && Store.get('sound', true)) { const d = Math.max(.2, ms / 1000 * 1.15); Sfx.tone(TONE[n], d, 'triangle', .22); Sfx.tone(TONE[n] * 2, d * .6, 'sine', .05); }
  }

  registerGame({
    id: 'simon', name: 'Croa-Croa', emoji: '🐸', color: '#2ec4b6',
    tag: 'Façon Simon : répète la mélodie', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'À plusieurs', choices: [['tous', 'Tous ensemble'], ['tour', 'Chacun ajoute une note']], def: 'tous' },
      { key: 'n', label: 'Grenouilles', choices: [['4', '4'], ['6', '6']], def: '4' },
      { key: 'lives', label: 'Vies', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '2' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tête en l\'air'], ['2', 'Bons'], ['3', 'Champions']], def: '2' },
    ],
    rules: '<p>Les grenouilles chantent une mélodie 🎵 Écoute, regarde, puis <b>touche-les dans le même ordre</b> !</p><p><b>Tous ensemble</b> : chacun répète sur son écran, et la mélodie gagne une note à chaque manche. <b>Chacun ajoute une note</b> : répète la mélodie, ajoute ta note, et c\'est au suivant. Sur un seul téléphone, on joue toujours comme ça.</p><p>Une erreur coûte une vie ❤️. Le dernier en vie gagne ! Seul : bats ton record.</p>',
    init(players, o, now) {
      const humans = players.filter(p => !p.bot).length, z = v => players.map(() => v);
      const s = {
        players, n: +o.n || 4, lvl: o.lvl || '2', from: +o.from || 2, net: !o.$local, solo: players.length === 1,
        tour: players.length > 1 && (o.mode === 'tour' || !!o.$local && humans > 1),
        mel: [], round: 0, no: 0, lives: players.map(p => (+o.lives || 2) + (!p.bot && +p.lv === 1 ? 1 : 0)), max: +o.lives || 2, best: z(0), outAt: z(0), at: z(0), st: z(''), bad: z(null), bt: z(null), turn: -1, last: null, over: false,
      };
      if (s.tour) { s.turn = U.rnd(players.length) - 1; if (s.turn < 0) s.turn = players.length - 1; nextTurn(s); listen(s, now); } else round(s, now, true);
      return s;
    },
    active: s => s.tour && s.phase !== 'play' && s.phase !== 'res' ? [s.turn] : [],
    score: (s, p) => s.solo ? s.best[p] : s.over ? s.best[p] + ' 🎵' : s.lives[p] > 0 ? '❤️'.repeat(s.lives[p]) : '💤',
    rankOf: (s, p) => s.lives[p] > 0 ? 1e6 + s.lives[p] : s.outAt[p],
    act(s, p, a, now) {
      if (s.over || !a || s.phase !== 'repeat' || s.st[p] !== 'go' || !Number.isInteger(a.n) || a.n < 0 || a.n >= s.n) return false;
      if (a.r != null && a.r !== s.round) return false;
      note(s, p, a.n, now); return true;
    },
    tick(s, now) {
      if (s.over) return false;
      if (s.phase === 'repeat' && botNotes(s, now)) return true;
      if (!s.until || now < s.until) return false;
      if (s.phase === 'play') { listen(s, now); return true; }
      if (s.phase === 'pass') { if (s.mel.length >= MAX) { end(s); return true; } nextTurn(s); listen(s, now); return true; }
      if (s.phase === 'repeat') {   // trop lent
        s.st.forEach((t, p) => { if (t === 'go') { miss(s, p, -1); if (s.tour) { s.bad[p].ok = s.at[p] < s.mel.length ? s.mel[s.at[p]] : -1; s.round++; } } });
        closeRound(s, now); return true;
      }
      if (done(s) || s.mel.length >= MAX) { end(s); return true; }
      if (s.tour) { nextTurn(s); if (s.mel.length) play(s, now); else listen(s, now); }
      else round(s, now, s.st.includes('ok'));      // personne n'a réussi : on réécoute la même
      return true;
    },
    status(s, v) {
      if (s.over) return '';
      if (s.tour) return turnStatus(s, v);
      return s.solo ? 'Mélodie de <b>' + s.mel.length + '</b> · ' + ('❤️'.repeat(s.lives[0]) || '💤') : 'Manche <b>' + s.round + '</b> · mélodie de <b>' + s.mel.length + '</b> notes';
    },
    render(root, s, v) {
      if (!root._sc || root._no !== s.gameNo || !root._sc.isConnected) {
        (root._tm || []).forEach(clearTimeout); root._tm = []; root.innerHTML = ''; root._no = s.gameNo; root._k = null; root._last = s.last ? s.last.id : 0;
        root._txt = U.h('b.si-txt'); root._dots = U.h('div.si-dots'); root._bar = U.h('i'); root._pl = U.h('div.si-pls');
        root._f = U.range(s.n).map(i => {
          const f = U.h('button.si-f', { type: 'button', style: { '--c': COL[i][0] }, 'aria-label': 'Grenouille ' + NAME[i] }); f.innerHTML = frog(i);
          const tap = () => root._tap(i);
          f.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button) return; f._p = performance.now(); tap(); });   // au doigt : son immédiat
          f.addEventListener('click', () => { if (!f._p || performance.now() - f._p > 1200) tap(); f._p = 0; });                            // clavier, télécommande
          return f;
        });
        root._sc = U.h('div.si', null, U.h('div.si-sky', { html: '' }), U.h('div.si-top', null, root._txt, root._dots, U.h('div.si-bar', null, root._bar)), U.h('div.si-grid.n' + s.n, null, root._f), root._pl);
        root._sc.firstChild.innerHTML = '<i class="moon"></i>' + U.range(9).map(k => '<i class="fly" style="left:' + (7 + k * 37 % 88) + '%;top:' + (8 + k * 53 % 80) + '%;animation-delay:-' + k * .7 + 's"></i>').join('');
        root.append(root._sc);
      }
      const len = s.mel.length, who = s.tour ? s.turn : v.me.find(i => !s.players[i].bot), me = who != null && v.me.includes(who) && !s.players[who].bot ? who : -1;
      const my = !s.over && me >= 0 && s.phase === 'repeat' && s.st[me] === 'go', pl = s.tour ? s.players[s.turn] : null;
      root._tap = i => { if (!my) return; sing(root, i, 320); v.send(me, { n: i, r: s.round }); };
      root._sc.classList.toggle('my', my); root._sc.classList.toggle('hear', s.phase === 'play');
      // la mélodie : chaque écran la joue à partir de l'heure commune
      const key = s.gameNo + '.' + s.no;
      if (root._k !== key) {
        root._k = key; (root._tm || []).forEach(clearTimeout); root._tm = []; root._f.forEach(f => f.classList.remove('bad', 'hint', 'joy'));
        if (s.phase === 'play') { const st = step(len); s.mel.forEach((n, k) => { const d = s.t0 + LEAD + k * st - v.now(); if (d > -80) root._tm.push(setTimeout(() => { if (!root._sc.isConnected) return; sing(root, n, st * .74, v.demo); [...root._dots.children].forEach((e, j) => e.classList.toggle('on', j <= k)); }, Math.max(0, d))); }); }
        if (s.phase === 'repeat' && s.until) { root._bar.style.animation = 'none'; void root._bar.offsetWidth; root._bar.style.animation = 'siBar ' + Math.max(0, s.until - v.now()) + 'ms linear both'; } else root._bar.style.animation = 'none';
      }
      // au tour par tour : on voit et on entend les notes des autres
      if (s.last && s.last.id !== root._last) { root._last = s.last.id; if (!(v.me.includes(s.last.p) && !s.players[s.last.p].bot)) sing(root, s.last.n, 320, v.demo); if (s.phase === 'repeat' && s.until) { root._bar.style.animation = 'none'; void root._bar.offsetWidth; root._bar.style.animation = 'siBar ' + Math.max(0, s.until - v.now()) + 'ms linear both'; } }
      // erreur : la grenouille touchée boude, la bonne s'illumine
      const see = me >= 0 ? me : s.tour ? s.turn : -1, bad = see >= 0 ? s.bad[see] : null;
      if (bad && root._bk !== s.gameNo + '.' + s.round) { root._bk = s.gameNo + '.' + s.round; if (!s.tour && !v.demo) Sfx.play('bad'); if (root._f[bad.n]) root._f[bad.n].classList.add('bad'); if (root._f[bad.ok]) root._f[bad.ok].classList.add('hint'); }
      const okd = me >= 0 && s.st[me] === 'ok'; if (okd) root._f.forEach(f => f.classList.add('joy'));
      if (okd && root._ok !== s.gameNo + '.' + s.round && !s.tour) { root._ok = s.gameNo + '.' + s.round; if (!v.demo) setTimeout(() => Sfx.play('good'), 260); }
      const at = see >= 0 ? s.at[see] : 0, nm = pl ? U.esc(pl.name) : '', add = s.tour && s.phase === 'repeat' && at >= len;
      root._txt.innerHTML = s.phase === 'play' ? '👂 Écoute bien…'
        : bad ? (bad.n < 0 ? '⏰ Trop lent !' : '🙊 Raté !') + (bad.ok >= 0 ? ' C\'était ' + (bad.ok === 4 ? 'l\'' : 'la ') + NAME[bad.ok] : '')
        : add ? (my ? (len ? '🎵 Ajoute ta note !' : '🎵 Choisis la première note !') : nm + (len ? ' ajoute une note' : ' choisit une note'))
        : s.phase === 'pass' ? '👏 Bien joué !'
        : my ? '🎤 À toi, répète !' : s.tour ? nm + ' répète…' : okd ? '👏 Parfait !' : me >= 0 && s.st[me] === 'out' ? '💤 Tu regardes la fin' : s.phase === 'res' ? 'Manche terminée' : 'Ils répètent…';
      if (s.phase !== 'play' || root._dots.childElementCount !== len) root._dots.replaceChildren(...U.range(len + (add ? 1 : 0)).map(k => U.h('i' + (s.phase !== 'play' && k < at ? '.on' : '') + (bad && k === at ? '.ko' : '') + (add && k === len ? '.new' : ''))));
      root._dots.classList.toggle('many', len > 14);
      // les autres, en même temps que moi
      root._pl.replaceChildren(...(s.tour || s.solo ? [] : s.players.map((p, i) => i === me ? null : U.h('div.si-p.' + (s.st[i] || 'x'), { style: { '--pc': p.color } }, U.h('span', null, p.avatar), U.h('div', null, U.h('i', { style: { width: (s.phase === 'play' ? 0 : s.at[i] / Math.max(1, len) * 100) + '%' } })), U.h('b', null, s.st[i] === 'ok' ? '✅' : s.st[i] === 'ko' ? '❌' : s.st[i] === 'out' ? '💤' : ''))).filter(Boolean)));
    },
  });
})();
