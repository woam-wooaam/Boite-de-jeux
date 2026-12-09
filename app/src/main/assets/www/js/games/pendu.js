/* Pendu — 1 à 4 joueurs */
'use strict';
(function () {
  const WORDS = {
    'Animaux': 'CHAT CHIEN LAPIN TORTUE GIRAFE ÉLÉPHANT CROCODILE KANGOUROU PAPILLON ÉCUREUIL HÉRISSON DAUPHIN BALEINE REQUIN PINGOUIN HIBOU RENARD LOUP OURS ZÈBRE SINGE CHEVAL MOUTON COCHON CANARD GRENOUILLE ESCARGOT ABEILLE COCCINELLE PIEUVRE',
    'Fruits et légumes': 'POMME POIRE BANANE FRAISE CERISE ANANAS ORANGE CITRON ABRICOT MANGUE KIWI MELON PASTÈQUE RAISIN TOMATE CAROTTE POIREAU COURGETTE AUBERGINE BROCOLI CHAMPIGNON HARICOT POTIRON FRAMBOISE MYRTILLE',
    'Maison': 'TABLE CHAISE FENÊTRE CUISINE BAIGNOIRE OREILLER COUVERTURE TÉLÉVISION ARMOIRE ESCALIER GARAGE JARDIN LAMPE CANAPÉ RIDEAU FRIGO ASPIRATEUR TABOURET MIROIR PLACARD GRENIER CHEMINÉE BALCON SERVIETTE BIBLIOTHÈQUE',
    'Sports et loisirs': 'FOOTBALL TENNIS NATATION VÉLO JUDO RUGBY BASKET SKI ESCALADE GYMNASTIQUE PÉTANQUE BADMINTON HANDBALL PATINAGE ÉQUITATION DANSE BOXE KARATÉ VOILE SURF MARATHON TROTTINETTE TOBOGGAN BALANÇOIRE CERF-VOLANT',
    'Métiers': 'BOULANGER POMPIER MÉDECIN FACTEUR POLICIER PILOTE MAÎTRESSE CUISINIER INFIRMIÈRE ASTRONAUTE VÉTÉRINAIRE PEINTRE JARDINIER COIFFEUR DENTISTE PLOMBIER MAGICIEN CHANTEUR FERMIER ARCHITECTE PHARMACIEN PÊCHEUR LIBRAIRE MUSICIEN BOUCHER',
    'Nature': 'SOLEIL NUAGE ARC-EN-CIEL MONTAGNE RIVIÈRE VOLCAN FORÊT OCÉAN DÉSERT ÉTOILE PLANÈTE ORAGE TEMPÊTE CASCADE PRAIRIE GLACIER ÎLE PLAGE COQUILLAGE TOURNESOL MARGUERITE NEIGE TONNERRE ÉCLAIR GROTTE',
  };
  const ALL = [];
  for (const c in WORDS) WORDS[c].split(' ').forEach(w => ALL.push({ w, c }));
  const KEYS = ['AZERTYUIOP', 'QSDFGHJKLM', 'WXCVBN'];
  const FREQ = 'EASIRNTULOCDPMGBVHFQYXJKWZ';
  const MAXMISS = 7;
  const base = ch => ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const letters = w => [...new Set(base(w).replace(/[^A-Z]/g, ''))];

  function pickWord(len) {
    const pool = ALL.filter(o => { const n = base(o.w).replace(/[^A-Z]/g, '').length; return len === 'court' ? n <= 6 : len === 'long' ? n >= 8 : true; });
    return U.choice(pool.length ? pool : ALL);
  }
  function guessers(s) { return s.players.map((_, i) => i).filter(i => i !== s.chooser); }
  function startRound(s) {
    s.round++; s.tried = []; s.wrong = []; s.word = null; s.cat = ''; s.last = null;
    s.chooser = s.mode === 'joueurs' && s.players.length > 1 ? (s.round - 1) % s.players.length : -1;
    const g = guessers(s);
    s.turn = g[(s.round - 1) % g.length];
    if (s.chooser >= 0) { s.phase = 'choose'; s.viewer = s.chooser; }
    else { const o = pickWord(s.len); s.word = o.w; s.cat = o.c; s.phase = 'guess'; s.viewer = -1; }
  }
  function solved(s) { return letters(s.word).every(l => s.tried.includes(l)); }

  function gallows(m) {
    const st = { stroke: '#fff', 'stroke-width': 6, 'stroke-linecap': 'round', fill: 'none' };
    const parts = [
      U.svg('line', Object.assign({ x1: 20, y1: 190, x2: 140, y2: 190 }, st)),
      U.svg('line', Object.assign({ x1: 50, y1: 190, x2: 50, y2: 20 }, st)),
      U.svg('line', Object.assign({ x1: 50, y1: 20, x2: 130, y2: 20 }, st)),
      U.svg('line', Object.assign({ x1: 130, y1: 20, x2: 130, y2: 45 }, st)),
      U.svg('circle', Object.assign({ cx: 130, cy: 62, r: 17 }, st, { stroke: '#ffbe0b' })),
      U.svg('line', Object.assign({ x1: 130, y1: 79, x2: 130, y2: 130 }, st, { stroke: '#ffbe0b' })),
      U.svg('path', Object.assign({ d: 'M105 100 L130 90 L155 100 M110 170 L130 130 L150 170' }, st, { stroke: '#ffbe0b' })),
    ];
    const svg = U.svg('svg', { viewBox: '0 0 170 200', class: 'pd-gal' });
    parts.forEach((el, k) => { if (k < m) svg.append(el); });
    if (m >= MAXMISS) svg.append(U.svg('text', { x: 122, y: 67, 'font-size': 14, fill: '#ffbe0b' }, document.createTextNode('✕ ✕')));
    return svg;
  }

  registerGame({
    id: 'pendu', name: 'Pendu', emoji: '🔤', color: '#4361ee',
    tag: 'Devine le mot lettre par lettre', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mot choisi par', choices: [['auto', 'L\'application'], ['joueurs', 'Les joueurs']], def: 'auto' },
      { key: 'len', label: 'Mots', choices: [['court', 'Courts'], ['tous', 'Tous'], ['long', 'Longs']], def: 'tous' },
      { key: 'rounds', label: 'Manches', choices: [['3', '3'], ['5', '5'], ['8', '8']], def: '5' },
    ],
    rules: '<p>Devine le mot caché en proposant des <b>lettres</b>. Les accents ne comptent pas (E trouve aussi É, È, Ê).</p><p>Bonne lettre : +1 point par lettre trouvée et tu <b>rejoues</b>. Mauvaise lettre : le dessin du pendu avance et c\'est au joueur suivant. <b>7 erreurs</b> et c\'est perdu !</p><p>Celui qui complète le mot gagne <b>+3</b>. Mode « Les joueurs » : chacun son tour choisit un mot secret pour les autres (+3 si personne ne le trouve).</p><p>À plusieurs, le nombre de manches est arrondi pour que <b>chacun ait autant de manches</b> (par exemple 6 au lieu de 5 à deux joueurs).</p>',
    init(players, o) {
      const s = { players, mode: o.mode || 'auto', len: o.len || 'tous', rounds: +o.rounds || 5, round: 0, scores: players.map(() => 0), found: 0, phase: 'guess', revealAt: 0, msg: '', over: false, solo: players.length === 1 };
      if (s.solo) s.mode = 'auto';
      // à plusieurs : autant de manches pour chacun (on arrondit au multiple du nombre de joueurs)
      else s.rounds = Math.ceil(s.rounds / players.length) * players.length;
      startRound(s);
      return s;
    },
    waiting: s => s.phase === 'choose' ? [s.chooser] : s.phase === 'guess' ? [s.turn] : [],
    botDelay: 900,
    privateFor: s => s.phase === 'choose' ? s.chooser : -1,
    active: s => s.phase === 'choose' ? [s.chooser] : s.phase === 'guess' ? [s.turn] : [],
    score: (s, p) => s.solo ? s.found + '/' + s.rounds : s.scores[p],
    act(s, p, a, now) {
      if (s.over || !a) return false;
      if (s.phase === 'choose') {
        if (p !== s.chooser || typeof a.word !== 'string') return false;
        const w = a.word.toUpperCase().trim().replace(/\s+/g, '-');
        const n = base(w).replace(/[^A-Z]/g, '').length;
        if (n < 3 || w.length > 16 || !/^[A-ZÀ-ÖØ-Ý\-]+$/.test(w)) return false;
        s.word = w; s.cat = 'Mot de ' + s.players[p].name; s.phase = 'guess'; s.viewer = -1;
        fx(s, 'good'); return true;
      }
      if (s.phase !== 'guess' || p !== s.turn || !a.letter) return false;
      const L = a.letter;
      if (!/^[A-Z]$/.test(L) || s.tried.includes(L)) return false;
      s.tried.push(L); s.last = L;
      const n = [...base(s.word)].filter(c => c === L).length;
      if (n) {
        s.scores[p] += n; fx(s, 'good');
        if (solved(s)) {
          s.scores[p] += 3; s.found++;
          s.msg = '🎉 ' + s.players[p].name + ' a trouvé le mot ! (+3)';
          s.phase = 'reveal'; s.revealAt = now + 2600;
        }
      } else {
        s.wrong.push(L); fx(s, 'bad');
        if (s.wrong.length >= MAXMISS) {
          s.msg = '💀 Pendu ! Le mot était ' + s.word;
          if (s.chooser >= 0) { s.scores[s.chooser] += 3; s.msg += ' · +3 pour ' + s.players[s.chooser].name; }
          s.phase = 'reveal'; s.revealAt = now + 3200;
        } else {
          const g = guessers(s); s.turn = g[(g.indexOf(s.turn) + 1) % g.length];
        }
      }
      return true;
    },
    tick(s, now) {
      if (s.phase !== 'reveal' || now < s.revealAt) return false;
      if (s.round >= s.rounds) {
        s.over = true; s.phase = 'end';
        if (s.solo) { s.winners = [0]; s.msg = 'Mots trouvés : <b>' + s.found + '/' + s.rounds + '</b>'; }
        else {
          const best = Math.max(...s.scores), w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
          if (w.length > 1) s.draw = true; else s.winners = w;
          s.msg = '';
        }
        return true;
      }
      s.msg = ''; startRound(s);
      return true;
    },
    bot(s, p) {
      if (s.phase === 'choose') { const o = pickWord(s.len); return { word: o.w }; }
      const bw = base(s.word);
      const pat = [...bw].map(c => /[A-Z]/.test(c) ? (s.tried.includes(c) ? c : '.') : c).join('');
      const re = new RegExp('^' + pat.replace(/-/g, '\\-') + '$');
      const cands = ALL.map(o => base(o.w)).filter(w => re.test(w) && !s.wrong.some(l => w.includes(l)) && [...w].every((c, i) => pat[i] !== '.' || !s.tried.includes(c)));
      const cnt = {};
      cands.forEach(w => new Set(w).forEach(c => { if (/[A-Z]/.test(c) && !s.tried.includes(c)) cnt[c] = (cnt[c] || 0) + 1; }));
      let L = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      if (!L || Math.random() < 0.25) L = [...FREQ].find(c => !s.tried.includes(c) && (Math.random() < 0.8));
      if (!L) L = [...FREQ].find(c => !s.tried.includes(c));
      return { letter: L };
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'reveal') return s.msg;
      if (s.phase === 'choose') {
        const ch = s.players[s.chooser];
        return v.me.includes(s.chooser) && !ch.bot ? '🤫 <b>Choisis un mot secret</b> pour les autres' : U.esc(ch.avatar + ' ' + ch.name) + ' choisit un mot secret…';
      }
      return 'Manche ' + s.round + '/' + s.rounds + ' · ' + turnStatus(s, v);
    },
    render(root, s, v) {
      root.innerHTML = '';
      if (s.phase === 'choose') {
        if (v.me.includes(s.chooser) && !s.players[s.chooser].bot) {
          const inp = U.h('input.name-in.pd-in', { placeholder: 'Ton mot secret', maxlength: 16, autocomplete: 'off', autocapitalize: 'characters', type: 'password' });
          const show = U.h('button.btn.ghost.small-btn', { onclick: () => { inp.type = inp.type === 'password' ? 'text' : 'password'; } }, '👁️ Voir');
          const ok = () => { const w = inp.value.trim(); if (base(w).replace(/[^A-Za-z]/g, '').length < 3) return toast('3 lettres minimum'); v.send(s.chooser, { word: w }); };
          inp.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
          root.append(U.h('div.info-box.pd-choose', null, U.h('p', null, 'Les autres ne doivent pas regarder ! Lettres uniquement (accents et tirets acceptés).'), inp, U.h('div.row', null, show, U.h('button.btn', { onclick: ok }, '✅ Valider'))));
          setTimeout(() => inp.focus(), 100);
        } else root.append(U.h('div.waiting', null, '🤫 ' + s.players[s.chooser].name + ' choisit un mot…'));
        return;
      }
      root.append(U.h('div.pd-cat', null, '📂 ' + s.cat));
      root.append(U.h('div.pd-top', null, gallows(s.wrong.length), U.h('div.pd-miss', null, U.h('b', null, (MAXMISS - s.wrong.length) + ' ❤️'), U.h('div.pd-wrong', null, s.wrong.join(' ')))));
      const reveal = s.phase !== 'guess';
      const w = U.h('div.pd-word', { style: { '--n': s.word.length } });   // le mot tient toujours sur une ligne
      [...s.word].forEach(ch => {
        const b = base(ch);
        const known = !/[A-Z]/.test(b) || s.tried.includes(b);
        w.append(U.h('span.pd-l' + (known ? '.on' : '') + (!known && reveal ? '.miss' : '') + (b === '-' ? '.dash' : '') + (s.last === b ? '.new' : ''), null, known || reveal ? ch : ''));
      });
      root.append(w);
      const my = s.phase === 'guess' && canPlay(s, v, s.turn);
      const kb = U.h('div.pd-kb');
      KEYS.forEach(row => kb.append(U.h('div.pd-row', null, [...row].map(L => {
        const used = s.tried.includes(L), good = used && !s.wrong.includes(L);
        return U.h('button.pd-k' + (used ? (good ? '.good' : '.bad') : ''), { disabled: !my || used, onclick: () => v.send(s.turn, { letter: L }) }, L);
      }))));
      root.append(kb);
    },
  });
})();
