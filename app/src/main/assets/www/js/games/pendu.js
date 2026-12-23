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

  /* Le personnage flotte sous 7 ballons au-dessus de la mare : un ballon éclate à chaque erreur. */
  const BAL = [[187, 40, '#ffbe0b'], [142, 58, '#ff4d6d'], [232, 58, '#3a86ff'], [112, 92, '#2ec4b6'], [262, 92, '#ff8c42'], [164, 98, '#b15df0'], [210, 98, '#80c904']];
  const POPS = [3, 4, 1, 2, 5, 6, 0];           // ordre d'éclatement : les bords d'abord
  function scene(s, fresh) {
    const m = s.wrong.length, dead = m >= MAXMISS, won = s.phase !== 'guess' && !dead, L = Decor.line, p = s.players[s.turn] || s.players[0];
    const dy = dead ? 0 : won ? -26 : m * 7;     // moins de ballons : il descend vers l'eau
    const gone = POPS.slice(0, m), last = fresh ? POPS[m - 1] : -1;
    const hand = [187, 196 + dy];
    let x = Decor.cloud(40, 60, 1) + Decor.cloud(342, 120, 1.1) + Decor.cloud(-70, 130, 1.3) + Decor.cloud(460, 60, 1.2);
    x += '<path d="M-600 296Q90 262 190 288T980 280V700H-600Z" fill="#7ccf6b"/><path d="M-600 322Q120 300 980 318V700H-600Z" fill="#5fb856"/>';
    x += '<ellipse cx="187" cy="338" rx="104" ry="23" fill="#3d8fd1"/><ellipse cx="187" cy="334" rx="95" ry="18" fill="#5fb3ec"/>';
    x += '<g class="pd-croc"><ellipse cx="252" cy="332" rx="22" ry="8" fill="#4d8f45"/><circle cx="239" cy="325" r="6" fill="#5fa556"/><circle cx="238" cy="324" r="2.4" fill="#fff"/><path d="M254 326l3 -6l3 6l3 -6l3 6Z" fill="#3f7a38"/></g>';
    if (dead) x += '<g class="pd-splash">' + L('M150 326l-14 -30M224 326l14 -30M170 318l-6 -36M204 318l6 -36', '#e5f6ff', 7) + '</g><g transform="translate(187 336)">' + Decor.emoji(0, 0, 44, p.avatar) + '</g><ellipse cx="187" cy="340" rx="42" ry="9" fill="#5fb3ec"/>';
    else {
      let b = '';
      BAL.forEach(([bx, by, c], k) => { if (!gone.includes(k)) b += L('M' + bx + ' ' + (by + dy + 25) + 'Q' + (bx + 187) / 2 + ' ' + (by + dy + 74) + ' ' + hand[0] + ' ' + hand[1], '#fff', 1.6); });
      BAL.forEach(([bx, by, c], k) => { if (!gone.includes(k)) b += '<g transform="translate(' + bx + ' ' + (by + dy) + ')"><path d="M-4 29L0 23L4 29Z" fill="' + c + '"/><ellipse rx="21" ry="25" fill="' + c + '"/><ellipse cx="-7" cy="-9" rx="5" ry="7" fill="#fff" opacity=".55"/></g>'; });
      b += '<g transform="translate(187 ' + (196 + dy) + ')">' + L('M-13 44Q-32 22 -3 0M13 44Q32 22 3 0', p.color, 9) + '<circle r="7" fill="#fff"/><g transform="translate(0 78)"><rect x="-17" y="-46" width="34" height="38" rx="14" fill="' + p.color + '"/><ellipse cx="-9" cy="-6" rx="8" ry="6.5" fill="#2a2036"/><ellipse cx="9" cy="-6" rx="8" ry="6.5" fill="#2a2036"/>' + Decor.emoji(0, -44, 42, p.avatar) + '</g></g>';
      x += '<g class="pd-fly' + (won ? ' won' : '') + '">' + b + '</g>';
      if (last >= 0) { const [bx, by, c] = BAL[last]; x += '<g class="pd-pop" style="transform-origin:' + bx + 'px ' + (by + dy) + 'px">' + U.range(8).map(k => { const a = k * Math.PI / 4; return L('M' + (bx + 11 * Math.cos(a)).toFixed(1) + ' ' + (by + dy + 11 * Math.sin(a)).toFixed(1) + 'L' + (bx + 24 * Math.cos(a)).toFixed(1) + ' ' + (by + dy + 24 * Math.sin(a)).toFixed(1), c, 5); }).join('') + '</g>'; }
    }
    return U.h('div.pd-scene', null, Decor.svg('0 0 374 362', x, 'pd-svg'), U.h('div.pd-cat', null, s.cat), U.h('div.pd-left', { 'aria-label': (MAXMISS - m) + ' ballons restants' }, '🎈 ' + (MAXMISS - m)));
  }

  registerGame({
    id: 'pendu', name: 'Pendu', emoji: '🔤', color: '#4361ee',
    tag: 'Devine le mot lettre par lettre', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mot choisi par', choices: [['auto', 'L\'application'], ['joueurs', 'Les joueurs']], def: 'auto' },
      { key: 'len', label: 'Mots', choices: [['court', 'Courts'], ['tous', 'Tous'], ['long', 'Longs']], def: 'tous' },
      { key: 'rounds', label: 'Manches', choices: [['3', '3'], ['5', '5'], ['8', '8']], def: '5' },
    ],
    rules: '<p>Devine le mot caché en proposant des <b>lettres</b>. Les accents ne comptent pas (E trouve aussi É, È, Ê).</p><p>Bonne lettre : +1 point par lettre trouvée et tu <b>rejoues</b>. Mauvaise lettre : un <b>ballon éclate</b> 🎈 et c\'est au joueur suivant. Plus de ballons (<b>7 erreurs</b>) : plouf dans la mare !</p><p>Celui qui complète le mot gagne <b>+3</b>. Mode « Les joueurs » : chacun son tour choisit un mot secret pour les autres (+3 si personne ne le trouve).</p><p>À plusieurs, le nombre de manches est arrondi pour que <b>chacun ait autant de manches</b> (par exemple 6 au lieu de 5 à deux joueurs).</p>',
    init(players, o) {
      const s = { players, mode: o.mode || 'auto', len: o.len || 'tous', rounds: +o.rounds || 5, round: 0, scores: players.map(() => 0), found: 0, phase: 'guess', revealAt: 0, msg: '', over: false, solo: players.length === 1 };
      if (s.solo) s.mode = 'auto';
      // à plusieurs : autant de manches pour chacun (on arrondit au multiple du nombre de joueurs)
      else s.rounds = Math.ceil(s.rounds / players.length) * players.length;
      if (o.one) s.rounds = 1;            // un seul mot, pour La Course aux étoiles
      startRound(s);
      if (o.one) s.turn = U.rnd(players.length);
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
          s.msg = '💦 Plouf ! Le mot était ' + s.word;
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
      const wk = s.gameNo + '.' + s.round + '.' + s.wrong.length;
      root.append(scene(s, s.wrong.length > 0 && root._wk !== wk)); root._wk = wk;
      const reveal = s.phase !== 'guess';
      const w = U.h('div.pd-word.tiles', { style: { '--n': s.word.length } });   // le mot tient toujours sur une ligne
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
