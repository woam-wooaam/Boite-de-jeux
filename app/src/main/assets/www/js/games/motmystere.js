/* Mot mystère — 1 à 4 joueurs, façon Motus : trouver un mot en 6 essais.
   Rouge = lettre bien placée, jaune = lettre mal placée. */
'use strict';
(function () {
  const TRIES = 6, ROUND_MS = 150000, TURN_MS = 40000, REVEAL_MS = 5000;
  const BOT = { '1': [9000, 16000], '2': [6000, 11000], '3': [4000, 7500] };   // délai entre deux essais d'un robot

  const split = x => x ? String(x).split(' ').filter(Boolean) : [];
  const easy = n => split((window.MOTMYSTERE || {})[n]), hard = n => split((window.MOTMYSTERE_DUR || {})[n]);
  // tous les mots connus d'une longueur (propositions acceptées, idées des robots)
  function list(n) { const a = easy(n).concat(hard(n)); return a.length ? a : ['POMME', 'TABLE', 'ROUGE']; }
  // mots à faire deviner selon la difficulté choisie
  function targets(s, n) {
    const e = easy(n), h = hard(n);
    const a = s.diff === 'facile' ? e : s.diff === 'tous' ? e.concat(h) : h;
    return a.length ? a : list(n);
  }
  const clean = t => String(t || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/Œ/g, 'OE').replace(/[^A-Z]/g, '');

  // résultat d'un essai : 2 = bien placée, 1 = mal placée, 0 = absente
  function judge(target, guess) {
    const n = target.length, r = new Array(n).fill(0), left = {};
    for (let i = 0; i < n; i++) { if (guess[i] === target[i]) r[i] = 2; else left[target[i]] = (left[target[i]] || 0) + 1; }
    for (let i = 0; i < n; i++) if (r[i] !== 2 && left[guess[i]] > 0) { r[i] = 1; left[guess[i]]--; }
    return r;
  }

  /* Équipe (mode « tour ») : une seule grille, des points communs. Pas de chronomètre : si un joueur ne répond pas au bout de 40 s, un coéquipier peut jouer à sa place. */
  const goal = s => Math.floor(s.rounds / 2) + 1, passTurn = (s, now) => { s.turn = (s.turn + 1) % s.players.length; s.freeAt = now + TURN_MS; s.free = false; s.typ = ''; };
  const humansOf = s => s.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0);

  function newRound(s, now) {
    s.round++;
    const n = s.lenOpt === 'mix' ? 5 + U.rnd(s.diff === 'facile' ? 3 : 4) : +s.lenOpt || 6;
    const all = targets(s, n), pool = all.filter(w => !s.used.includes(w));
    s.word = U.choice(pool.length ? pool : all); s.used.push(s.word);
    s.len = n; s.phase = 'play'; s.err = {}; s.solvedAt = {};
    if (s.mode === 'tour') {
      s.lines = []; s.turn = (s.round - 1) % s.players.length; s.freeAt = now + TURN_MS; s.free = false; s.typ = ''; s.finder = -1;
    } else {
      s.grids = s.players.map(() => []); s.done = s.players.map(() => 0);   // 0 = en cours, n = trouvé en n essais, -1 = raté
      s.cur = 0;
      s.startAt = s.relay ? null : now + 1500; s.endAt = s.relay ? null : s.startAt + (s.ms || ROUND_MS);
      s.botNext = s.players.map((p, i) => p.bot ? now + 1500 + delay(s, i) : 0);
    }
  }
  const delay = (s, p) => { const [a, b] = BOT[lvRob(s, p)] || BOT['2']; return a + Math.random() * (b - a); };

  // un robot choisit un mot compatible avec ce qu'il sait
  function botGuess(s, lines, p) {
    const lvl = lvRob(s, p == null ? s.turn : p);
    const pool = list(s.len), first = s.first ? s.word[0] : null;
    const ok = w => {
      if (first && w[0] !== first) return false;
      return lines.every(L => {
        const r = judge(w, L.w);
        if (lvl === '1') return L.r.every((x, i) => x !== 2 || w[i] === L.w[i]);   // ne tient compte que des lettres bien placées
        return r.join() === L.r.join();
      });
    };
    let c = pool.filter(w => ok(w) && !lines.some(L => L.w === w));
    if (lvl === '2' && Math.random() < 0.25) c = pool.filter(w => (!first || w[0] === first) && !lines.some(L => L.w === w));
    if (!c.length) c = pool.filter(w => !first || w[0] === first);
    return U.choice(c.length ? c : pool);
  }

  function checkWord(s, g) {
    if (g.length !== s.len) return 'Il faut ' + s.len + ' lettres';
    if (s.first && g[0] !== s.word[0]) return 'Le mot commence par ' + s.word[0];
    const has = window.motsHas ? window.motsHas(g.toLowerCase()) : null;
    if (has === false && !list(s.len).includes(g)) return g + ' n\'est pas dans le dictionnaire';
    return null;
  }

  function finishRound(s, now) {
    s.phase = 'reveal'; s.revealEnd = now + REVEAL_MS;
    s.gain = s.players.map(() => 0);
    if (s.mode === 'tour') {
      if (s.finder >= 0) { s.gain.fill(TRIES + 1 - s.lines.length); s.found++; }
    } else {
      let firstAt = Infinity, first = -1;
      s.done.forEach((d, p) => { if (d > 0) { s.gain[p] = TRIES + 1 - d + lvMix(s, p, 2, 0, 0); if (!s.relay && s.solvedAt[p] < firstAt) { firstAt = s.solvedAt[p]; first = p; } } });
      if (first >= 0 && s.players.length > 1) s.gain[first] += 1;
      s.firstP = first;
    }
    s.gain.forEach((g, p) => { s.total[p] += g; });
    fx(s, s.gain.some(g => g > 0) ? 'win' : 'lose');
  }

  function guess(s, p, g, now) {
    const lines = s.mode === 'tour' ? s.lines : s.grids[p];
    const r = judge(s.word, g);
    lines.push({ w: g, r, p });
    const win = r.every(x => x === 2);
    if (s.mode === 'tour') {
      if (win) { s.finder = p; finishRound(s, now); return; }
      if (s.lines.length >= TRIES) { finishRound(s, now); return; }
      fx(s, 'flip');
      passTurn(s, now);
      return;
    }
    if (win) { s.done[p] = lines.length; s.solvedAt[p] = now; fx(s, 'good'); }
    else if (lines.length >= TRIES) { s.done[p] = -1; fx(s, 'bad'); }
    else fx(s, 'flip');
    endCheck(s, now);
  }
  function endCheck(s, now) {
    if (s.relay) {
      const h = humansOf(s), cur = h[s.cur];
      if (s.done[cur] !== 0) { if (s.cur < h.length - 1) { s.cur++; s.startAt = null; s.endAt = null; } else botsFinish(s, now); }
      return;
    }
    if (s.done.every(d => d !== 0)) finishRound(s, now);
  }
  // un seul téléphone à plusieurs : les robots jouent d'un coup à la fin
  function botsFinish(s, now) {
    s.players.forEach((pl, p) => {
      if (!pl.bot) return;
      while (s.done[p] === 0) { const g = botGuess(s, s.grids[p], p); const r = judge(s.word, g); s.grids[p].push({ w: g, r, p }); if (r.every(x => x === 2)) s.done[p] = s.grids[p].length; else if (s.grids[p].length >= TRIES) s.done[p] = -1; }
    });
    finishRound(s, now);
  }

  registerGame({
    id: 'motmystere', name: 'Mot mystère', emoji: '🟥', color: '#1d4ed8',
    tag: 'Trouve le mot en 6 essais (façon Motus)', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['course', 'Course (chacun sa grille)'], ['tour', '🤝 En équipe (même grille)']], def: 'course' },
      { key: 'diff', label: 'Mots', choices: [['dur', 'Compliqués'], ['facile', 'Simples'], ['tous', 'Les deux']], def: 'dur' },
      { key: 'len', label: 'Longueur', choices: [['5', '5 lettres'], ['6', '6 lettres'], ['7', '7 lettres'], ['8', '8 lettres'], ['mix', 'Mélange']], def: '6' },
      { key: 'first', label: 'Première lettre donnée', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'rounds', label: 'Nombre de mots', choices: [['3', '3'], ['5', '5'], ['7', '7']], def: '5' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Futés'], ['3', 'Champions']], def: '2' },
    ],
    rules: '<p>Trouve le mot mystère en <b>6 essais</b>. Chaque proposition doit être un vrai mot de la bonne longueur.</p>' +
      '<p>Après chaque essai : <b style="color:#ff6b6b">carré rouge</b> = lettre bien placée, <b style="color:#ffbe0b">rond jaune</b> = lettre présente mais mal placée, bleu = lettre absente.</p>' +
      '<p><b>Course</b> : tout le monde cherche le même mot, chacun sur sa grille. Trouvé en 1 essai = 6 points… en 6 essais = 1 point, +1 au plus rapide.<br><b>🤝 En équipe</b> : une seule grille pour tous. Chacun propose un mot à son tour, les autres voient ce qu\'il écrit, et vous marquez les points ensemble. Pas de limite de temps ; tu peux passer la main. Trouvez plus de la moitié des mots pour gagner.</p>' +
      '<p>Sur un seul téléphone en mode Course, chacun cherche à son tour.</p>',
    init(players, o, now) {
      now = now || Date.now();
      if (window.loadMots) window.loadMots();
      const humans = players.filter(p => !p.bot).length;
      const s = {
        players, mode: o.mode === 'tour' ? 'tour' : 'course', lenOpt: o.len || '6', first: o.first !== '0', rounds: +o.rounds || 5, lvl: o.lvl || '2',
        diff: ['dur', 'facile', 'tous'].includes(o.diff) ? o.diff : 'dur',
        relay: o.mode !== 'tour' && !!o.$local && humans > 1, ms: +o.ms || 0, round: 0, found: 0, local: !!o.$local, used: [], total: players.map(() => 0), over: false,
      };
      newRound(s, now);
      return s;
    },
    coop: s => s.mode === 'tour' && s.players.length > 1,
    privateFor: s => s.relay && s.phase === 'play' ? humansOf(s)[s.cur] : null,
    active: s => s.phase !== 'play' ? [] : s.mode === 'tour' ? (s.free ? s.players.map((_, i) => i) : [s.turn]) : s.relay ? [humansOf(s)[s.cur]] : s.players.map((_, i) => i).filter(i => s.done[i] === 0),
    noTurnCue: s => s.mode !== 'tour',
    score: (s, p) => s.total[p],
    waiting: s => s.mode === 'tour' && s.phase === 'play' ? [s.turn] : [],
    botDelay: 2600,
    bot: s => ({ guess: botGuess(s, s.lines) }),
    act(s, p, a, now) {
      if (s.over || s.phase !== 'play' || !a) return false;
      if (a.begin) { if (!s.relay || p !== humansOf(s)[s.cur] || s.startAt != null) return false; s.startAt = now + 800; s.endAt = s.startAt + ROUND_MS; return true; }
      if (s.mode === 'tour') {
        if (p !== s.turn && !(s.free && !s.players[p].bot)) return false;
        if (a.pass) { if (s.players.length < 2) return false; passTurn(s, now); fx(s, 'tap'); return true; }
        if (a.typ != null) { const w = clean(a.typ).slice(0, s.len); if (p !== s.turn || w === s.typ) return false; s.typ = w; return true; }
      }
      if (a.guess == null) return false;
      if (s.mode === 'tour') s.typ = '';
      else {
        if (s.done[p] !== 0) return false;
        if (s.relay && p !== humansOf(s)[s.cur]) return false;
        if (s.startAt == null || now < s.startAt) return false;
      }
      const g = clean(a.guess);
      const bad = checkWord(s, g);
      if (bad) { s.err[p] = { m: bad, n: ((s.err[p] || {}).n || 0) + 1 }; fx(s, 'bad'); return true; }
      guess(s, p, g, now);
      return true;
    },
    tick(s, now) {
      if (s.over) return false;
      if (s.phase === 'reveal') {
        if (now < s.revealEnd) return false;
        if (s.round >= s.rounds) {
          s.over = true; const max = Math.max(...s.total);
          if (s.mode === 'tour' && s.players.length > 1) {   // toute l'équipe gagne, ou personne
            const ok = s.found >= goal(s); s.winners = ok ? s.players.map((_, i) => i) : [];
            s.msg = '🤝 <b>' + s.found + ' mot' + (s.found > 1 ? 's' : '') + '</b> trouvé' + (s.found > 1 ? 's' : '') + ' sur ' + s.rounds + ', <b>' + max + '</b> points pour l\'équipe' + (ok ? s.found === s.rounds ? '<br>Sans faute, bravo !' : '' : '<br>Il en fallait ' + goal(s) + '. On retente ?');
            return true;
          }
          s.winners = s.players.map((_, i) => i).filter(i => s.total[i] === max);
          if (s.players.length > 1 && s.winners.length === s.players.length) { s.draw = true; s.winners = []; }
          s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : <b>' + s.total[i] + '</b> pts').join('<br>');
          return true;
        }
        newRound(s, now); return true;
      }
      let ch = false;
      if (s.mode === 'tour') {
        if (!s.free && !s.local && s.players.length > 1 && now >= s.freeAt) { s.free = true; ch = true; }
        return ch;
      }
      if (s.startAt == null) return false;
      if (!s.relay) s.players.forEach((pl, p) => {
        if (!pl.bot || s.done[p] !== 0 || now < s.botNext[p] || now < s.startAt) return;
        s.botNext[p] = now + delay(s, p);
        guess(s, p, botGuess(s, s.grids[p], p), now); ch = true;
      });
      if (s.phase === 'play' && now >= s.endAt) {
        if (s.relay) { const cur = humansOf(s)[s.cur]; s.done[cur] = -1; endCheck(s, now); }
        else { s.done = s.done.map(d => d === 0 ? -1 : d); finishRound(s, now); }
        return true;
      }
      const tag = 'C' + Math.ceil((s.endAt - now) / 1000); if (tag !== s.tag) { s.tag = tag; ch = true; }
      return ch;
    },
    status(s, v) {
      if (s.over) return '';
      const head = 'Mot ' + s.round + '/' + s.rounds + ' · ' + s.len + ' lettres';
      if (s.phase === 'reveal') return head + ' · c\'était <b>' + s.word + '</b>';
      if (s.mode === 'tour') return head + ' · ' + turnStatus(s, v) + (s.players.length > 1 ? '<br>🤝 Équipe : <b>' + s.found + '</b> trouvé' + (s.found > 1 ? 's' : '') + ', objectif ' + goal(s) + ' · <b>' + s.total[0] + '</b> pts' : '');
      if (s.startAt == null) return head;
      return head + (s.relay ? ' · ' + pname(s, humansOf(s)[s.cur]) : '') + ' · ⏱️ ' + U.fmtTime(Math.max(0, s.endAt - s.now));
    },
    render(root, s, v) {
      if (s.phase === 'reveal') { root._key = null; return renderReveal(root, s); }
      renderPlay(root, s, v);
    },
  });

  /* ---------- affichage ---------- */
  const KEYS = ['AZERTYUIOP', 'QSDFGHJKLM', '<WXCVBN>'];

  function gridEl(s, lines, typing, showFirst, animRow) {
    const g = U.h('div.mm-tab', { style: { '--n': s.len } });
    for (let row = 0; row < TRIES; row++) {
      const L = lines[row];
      for (let i = 0; i < s.len; i++) {
        let ch = '', cls = '';
        if (L) { ch = L.skip ? '' : L.w[i]; cls = (L.skip ? '.skip' : L.r[i] === 2 ? '.ok' : L.r[i] === 1 ? '.mis' : '.no') + (row === animRow ? '.flip' : ''); }
        else if (row === lines.length && typing != null) { ch = typing[i] || (i === 0 && showFirst ? s.word[0] : ''); cls = typing[i] ? '.typ' : (i === 0 && showFirst ? '.hint' : '.cur'); }
        else if (row === lines.length && showFirst && i === 0) { ch = s.word[0]; cls = '.hint'; }
        // lettres déjà trouvées rappelées sur la ligne en cours
        g.append(U.h('div.mm-c' + cls, { style: row === animRow ? { animationDelay: (i * 70) + 'ms' } : null }, U.h('span', null, ch)));
      }
    }
    return g;
  }

  function letterStates(lines) {
    const st = {};
    lines.forEach(L => { if (!L.skip) L.w.split('').forEach((c, i) => { st[c] = Math.max(st[c] == null ? -1 : st[c], L.r[i]); }); });
    return st;
  }

  function renderPlay(root, s, v) {
    const mine = v.me.filter(i => !s.players[i].bot);
    let me;
    if (s.mode === 'tour') me = mine.includes(s.turn) ? s.turn : s.free && mine.length ? mine[0] : null;
    else me = s.relay ? humansOf(s)[s.cur] : mine[0];
    const lines = s.mode === 'tour' ? s.lines : (me != null ? s.grids[me] : []);
    const canType = me != null && (s.mode === 'tour' || (s.done[me] === 0 && s.startAt != null && s.now >= s.startAt));
    const key = s.gameNo + '|' + s.round + '|' + (s.mode === 'tour' ? 'T' : me);
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._typed = '';
      root._grid = U.h('div.mm-gw'); root._msg = U.h('div.mm-msg'); root._kb = U.h('div.mm-kb'); root._pass = U.h('button.mm-pass.hidden', { onclick: () => { root._typed = ''; Sfx.play('tap'); root._v.send(root._me, { pass: 1 }); } }, 'Passer la main ›'); root._oth = U.h('div.mm-oth');
      root.append(root._oth, root._grid, root._msg, root._pass, root._kb);
      // clavier de l'ordinateur
      if (window.__mmKey) document.removeEventListener('keydown', window.__mmKey);
      window.__mmKey = e => { if (!root.isConnected || e.ctrlKey || e.metaKey) return; const k = e.key; if (k === 'Enter') root._press('>'); else if (k === 'Backspace') root._press('<'); else if (/^[a-zA-Zàâäéèêëîïôöùûüç]$/.test(k)) root._press(clean(k)); };
      document.addEventListener('keydown', window.__mmKey);
    }
    if (s.relay && s.startAt == null && me != null && root._begun !== key) { root._begun = key; setTimeout(() => v.send(me, { begin: 1 }), 50); }
    root._press = k => {
      const st = root._s, vv = root._v, cur = root._me;
      if (cur == null || !root._can) return;
      if (k === '<') root._typed = root._typed.slice(0, -1);
      else if (k === '>') {
        let w = root._typed;
        if (st.first && w.length === st.len - 1 && w[0] !== st.word[0]) w = st.word[0] + w;
        if (w.length < st.len) { root._msg.textContent = 'Il faut ' + st.len + ' lettres'; root._msg.className = 'mm-msg err'; return; }
        root._typed = ''; Sfx.play('tap'); root._paint();
        vv.send(cur, { guess: w });   // (en local, la réponse arrive tout de suite : ne rien effacer après)
        return;
      } else {
        if (st.first && !root._typed && k !== st.word[0]) root._typed = st.word[0];   // la première lettre est déjà donnée
        if (root._typed.length < st.len) root._typed += k;
      }
      if (root._msg.classList.contains('err')) { root._msg.textContent = '\u00a0'; root._msg.className = 'mm-msg'; }
      Sfx.play('tap'); root._paint();
      if (st.mode === 'tour' && !st.local && cur === st.turn) vv.send(cur, { typ: root._typed });   // les coéquipiers voient le mot s'écrire
    };
    if (s.mode === 'tour' && root._who !== s.turn) { root._who = s.turn; root._typed = ''; }   // la main a changé
    root._s = s; root._v = v; root._me = me; root._can = canType;
    root._pass.classList.toggle('hidden', !(s.mode === 'tour' && s.players.length > 1 && me === s.turn));
    root._paint = () => {
      const st = root._s, ls = st.mode === 'tour' ? st.lines : (root._me != null ? st.grids[root._me] : []);
      root._grid.innerHTML = '';
      // seule la ligne qui vient d'être jouée se retourne, une seule fois
      const anim = ls.length !== root._seenLen ? ls.length - 1 : -1; root._seenLen = ls.length;
      root._grid.append(gridEl(st, ls, root._can ? root._typed : st.mode === 'tour' && st.typ ? st.typ : null, st.first, anim));
      // clavier
      const ks = letterStates(ls);
      root._kb.innerHTML = '';
      KEYS.forEach(row => root._kb.append(U.h('div.mm-kr', null, row.split('').map(k => {
        const lab = k === '<' ? '⌫' : k === '>' ? 'OK' : k;
        const c = ks[k] === 2 ? '.ok' : ks[k] === 1 ? '.mis' : ks[k] === 0 ? '.no' : '';
        const b = U.h('button.mm-k' + c + (k === '<' || k === '>' ? '.wide' : ''), { disabled: !root._can }, lab);
        b.addEventListener('pointerdown', e => { e.preventDefault(); root._press(k); });
        return b;
      }))));
    };
    // erreur sur la dernière proposition, sinon où on en est
    const E = me != null && s.err[me];
    if (E && E.n !== root._errN) { root._errN = E.n; root._msg.textContent = '❌ ' + E.m; root._msg.className = 'mm-msg err'; root._typed = ''; }
    else if (!root._msg.classList.contains('err')) {
      let m = '\u00a0', c = 'mm-msg';
      if (me == null) m = s.mode === 'tour' ? '🤔 ' + s.players[s.turn].name + (s.typ ? ' écrit…' : ' réfléchit…') : '';
      else if (s.mode !== 'tour' && s.done[me] > 0) { m = '🎉 Trouvé en ' + s.done[me] + ' essai' + (s.done[me] > 1 ? 's' : '') + ' ! On attend les autres…'; c = 'mm-msg ok'; }
      else if (s.mode !== 'tour' && s.done[me] < 0) m = '😢 Plus d\'essais… On attend les autres.';
      else if (s.mode === 'tour') m = me === s.turn ? '👉 À toi : propose un mot' : '🤝 ' + s.players[s.turn].name + ' ne répond pas : tu peux jouer à sa place';
      root._msg.textContent = m; root._msg.className = c;
    }
    root._msg.classList.toggle('duo', !root._pass.classList.contains('hidden'));
    root._paint();
    // les autres joueurs (mode course) : leurs couleurs, sans les lettres
    root._oth.innerHTML = '';
    if (s.mode !== 'tour' && !s.relay) s.players.forEach((pl, i) => {
      if (i === me) return;
      const lines2 = s.grids[i], last = lines2[lines2.length - 1];
      root._oth.append(U.h('div.mm-o', { style: { '--pc': pl.color } }, U.h('span', null, pl.avatar), U.h('span.mm-od', null, U.range(TRIES).map(k => U.h('i' + (k < lines2.length ? (lines2[k].r.every(x => x === 2) ? '.ok' : '.on') : ''))))));
    });
    if (s.mode === 'tour') {
      // qui a joué chaque ligne
      root._oth.append(U.h('div.mm-who', null, s.lines.map(L => s.players[L.p].avatar).join(' ')));
    }
  }

  function renderReveal(root, s) {
    root.innerHTML = '';
    root.append(U.h('div.mm-rev', null, U.h('div.mm-rw', null, s.word.split('').map((c, i) => U.h('span', { style: { animationDelay: i * 80 + 'ms' } }, c))),
      U.h('div.mm-rg', null, s.mode === 'tour' && s.players.length > 1 ? U.h('div.mm-rr', { style: { '--pc': '#2f9e44' } }, U.h('span', null, '🤝 ' + (s.finder >= 0 ? 'Trouvé par ' + s.players[s.finder].name + ' en ' + s.lines.length + ' essai' + (s.lines.length > 1 ? 's' : '') : 'Pas trouvé cette fois')), U.h('b', null, '+' + s.gain[0])) : s.players.map((pl, i) => U.h('div.mm-rr', { style: { '--pc': pl.color } },
        U.h('span', null, pl.avatar + ' ' + pl.name),
        U.h('span', null, s.mode === 'tour' ? (s.finder === i ? '🎉 trouvé' : '') : s.done[i] > 0 ? '✓ en ' + s.done[i] + (s.firstP === i ? ' ⚡' : '') : '✗'),
        U.h('b', null, '+' + s.gain[i]))))));
  }

  if (typeof window !== 'undefined') window.__mm = { judge };
})();
