/* Petit bac — 1 à 4 joueurs : une lettre, des catégories, le plus de réponses originales */
'use strict';
(function () {
  const LETTERS = 'ABCDEFGHIJLMNOPRSTV';
  const BOT_P = { '1': 0.45, '2': 0.7, '3': 0.9 };       // chance qu'un robot trouve un mot
  const VOTE_MS = 75000, RECAP_MS = 5000, GRACE = 700;

  // « L'Éléphant » → « elephant »
  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, ' ').replace(/[-_.]/g, ' ').replace(/^\s*(le|la|les|l|un|une|des|du|de)\s+/, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const sing = w => w.length > 3 ? w.replace(/(s|x)$/, '') : w;

  let SETS = null;     // cat → Set des mots normalisés
  function sets() {
    if (SETS) return SETS;
    const D = window.PETITBAC || {}; SETS = {};
    for (const k in D) { SETS[k] = new Set(); D[k].words.split('|').forEach(w => { const n = norm(w); SETS[k].add(n); SETS[k].add(sing(n)); }); }
    return SETS;
  }
  const catLabel = k => (window.PETITBAC && window.PETITBAC[k] ? window.PETITBAC[k].label : k);
  const known = (k, n) => { const S = sets()[k]; return !!S && (S.has(n) || S.has(sing(n))); };
  const wordsFor = (k, L) => {
    const D = window.PETITBAC && window.PETITBAC[k]; if (!D) return [];
    const l = L.toLowerCase();
    return D.words.split('|').filter(w => norm(w)[0] === l);
  };

  const humansOf = s => s.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0);
  const allFilled = (s, p) => s.ans[p].every(a => norm(a).length >= 1);

  function pickLetter(s) {
    const left = LETTERS.split('').filter(L => !s.used.includes(L));
    const pool = left.length ? left : LETTERS.split('');
    // une lettre pour laquelle on connaît assez de mots
    const good = pool.filter(L => s.cats.filter(k => wordsFor(k, L).length >= 2).length >= Math.ceil(s.cats.length * 0.6));
    const L = U.choice(good.length ? good : pool);
    s.used.push(L);
    return L;
  }

  // catégories de la manche : elles changent à chaque fois (une seule par famille, jamais deux prénoms)
  const metaOf = k => (window.PETITBAC_META || {})[k] || { g: k };
  function pickCats(s) {
    const P = window.PETITBAC || {};
    if (s.mode === 'classique') {
      const base = (window.PETITBAC_SETS || {}).classique || ['pays', 'ville', 'animal', 'prenom', 'metier', 'fruit'];
      s.cats = base.map(k => Array.isArray(k) ? U.choice(k) : k).filter(k => P[k]);
      s.letter = pickLetter(s);
      return;
    }
    const n = s.mode === 'grand' ? 8 : 6;
    let pool = Object.keys(P).filter(k => !metaOf(k).off && (s.mode !== 'enfants' || metaOf(k).k));
    // lettre d'abord, puis des catégories où l'on connaît des mots pour cette lettre
    const left = LETTERS.split('').filter(L => !s.used.includes(L));
    const letters = U.shuffle(left.length ? left : LETTERS.split(''));
    let best = null;
    for (const L of letters) {
      const fresh = U.shuffle(pool.filter(k => !s.seenCats.includes(k))), old = U.shuffle(pool.filter(k => s.seenCats.includes(k)));
      const cats = [], fams = new Set();
      for (const k of fresh.concat(old)) {
        if (cats.length >= n) break;
        if (fams.has(metaOf(k).g) || wordsFor(k, L).length < 2) continue;
        cats.push(k); fams.add(metaOf(k).g);
      }
      if (!best || cats.length > best.cats.length) best = { L, cats };
      if (cats.length >= n) break;
    }
    s.letter = best.L; s.used.push(best.L);
    s.cats = U.shuffle(best.cats);
    s.cats.forEach(k => { if (!s.seenCats.includes(k)) s.seenCats.push(k); });
    if (pool.every(k => s.seenCats.includes(k))) s.seenCats = s.cats.slice();   // tout vu : on recommence
  }

  function newRound(s, now) {
    s.round++;
    pickCats(s);
    s.ans = s.players.map(() => s.cats.map(() => ''));
    s.phase = 'write'; s.stopBy = null; s.rej = {}; s.ready = []; s.roundPts = null;
    s.cur = 0;
    if (s.tour) { s.startAt = null; s.endAt = null; } else { s.startAt = now + 3200; s.endAt = s.startAt + s.dur; }
    // plan des robots : quand ils écrivent quoi
    s.botPlan = [];
    const P = BOT_P[s.lvl] || 0.7;
    s.players.forEach((pl, p) => {
      if (!pl.bot) return;
      let last = 0;
      s.cats.forEach((k, c) => {
        if (Math.random() > P) return;
        const ws = wordsFor(k, s.letter); if (!ws.length) return;
        const at = s.tour ? 0 : s.startAt + s.dur * (0.12 + Math.random() * (s.lvl === '3' ? 0.45 : 0.7));
        last = Math.max(last, at);
        s.botPlan.push({ p, c, w: U.choice(ws), at });
      });
    });
  }

  // tour par tour : le chrono part quand le joueur a pris le téléphone
  function startWrite(s) { s.startAt = null; s.endAt = null; s.stopBy = null; }

  function toCheck(s, now) {
    // en tour par tour, les robots ont écrit pendant ce temps
    s.botPlan.forEach(b => { s.ans[b.p][b.c] = b.w; });
    s.botPlan = [];
    s.phase = 'check'; s.checkEnd = now + (humansOf(s).length ? VOTE_MS : 4000); s.ready = [];
    fx(s, 'go');
  }

  // statut automatique d'une réponse
  function status(s, p, c) {
    const n = norm(s.ans[p][c]);
    if (!n) return 'vide';
    if (n[0] !== s.letter.toLowerCase() || n.length < 2) return 'lettre';
    return known(s.cats[c], n) ? 'ok' : 'doute';
  }
  function rejected(s, p, c) {
    const v = s.rej[p + '|' + c] || [];
    const others = humansOf(s).filter(h => h !== p).length;
    return others > 0 && v.length >= Math.max(1, Math.ceil(others / 2));
  }
  function points(s) {
    const pts = s.players.map(() => s.cats.map(() => 0));
    s.cats.forEach((k, c) => {
      const val = s.players.map((_, p) => { const st = status(s, p, c); return (st === 'ok' || st === 'doute') && !rejected(s, p, c) ? sing(norm(s.ans[p][c])) : null; });
      val.forEach((w, p) => { if (w) pts[p][c] = val.filter(x => x === w).length > 1 ? 1 : 2; });
    });
    return pts;
  }

  function finishCheck(s, now) {
    const pts = points(s);
    s.roundPts = pts.map(r => r.reduce((a, b) => a + b, 0));
    s.roundPts.forEach((n, p) => { s.total[p] += n; });
    s.phase = 'recap'; s.recapEnd = now + RECAP_MS;
    fx(s, 'crown');
  }

  registerGame({
    id: 'petitbac', name: 'Petit bac', emoji: '📝', color: '#e76f51',
    tag: 'Une lettre, des catégories : vite !', seats: { min: 1, max: 4 },
    options: [
      { key: 'cats', label: 'Catégories', choices: [['hasard', 'Surprise (6)'], ['classique', 'Classiques (6)'], ['enfants', 'Enfants (6)'], ['grand', 'Grand jeu (8)']], def: 'hasard' },
      { key: 'rounds', label: 'Manches', choices: [['3', '3'], ['5', '5'], ['8', '8']], def: '5' },
      { key: 'dur', label: 'Temps', choices: [['60', '1 min'], ['90', '1 min 30'], ['120', '2 min']], def: '90' },
      { key: 'stop', label: 'Bouton STOP', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Distraits'], ['2', 'Malins'], ['3', 'Incollables']], def: '2' },
    ],
    rules: '<p>Une <b>lettre</b> est tirée au sort. Trouve un mot qui commence par cette lettre pour <b>chaque catégorie</b> (un prénom féminin, une ville d\'Europe, une marque…).</p>' +
      '<p>Les catégories <b>changent à chaque manche</b> : lis-les bien avant d\'écrire !</p>' +
      '<p>Avec le bouton <b>STOP</b> : dès que tu as tout rempli, tu peux arrêter la manche… il reste 5 secondes aux autres !</p>' +
      '<p>Ensuite on vérifie ensemble : touche une réponse d\'un autre joueur pour la <b>refuser</b> si elle ne va pas. Une réponse est refusée si la moitié des autres joueurs le pensent. ✓ = mot connu, ? = mot à vérifier.</p>' +
      '<p>Points : <b>2</b> pour une bonne réponse que personne d\'autre n\'a donnée, <b>1</b> si quelqu\'un a la même, 0 sinon. Les articles (le, la, l\'), les accents et les majuscules ne comptent pas.</p>' +
      '<p>Sur un seul téléphone à plusieurs, chacun écrit à son tour, puis on vérifie tous ensemble.</p>',
    init(players, o, now) {
      const mode = ['hasard', 'classique', 'enfants', 'grand'].includes(o.cats) ? o.cats : 'hasard';
      const humans = players.filter(p => !p.bot).length;
      const s = {
        players, mode, cats: [], seenCats: [], rounds: +o.rounds || 5, round: 0, dur: (+o.dur || 90) * 1000, stopOpt: o.stop !== '0', lvl: o.lvl || '2',
        tour: !!o.$local && humans > 1, used: [], total: players.map(() => 0), over: false,
      };
      newRound(s, now || Date.now());
      return s;
    },
    privateFor: s => s.tour && s.phase === 'write' ? humansOf(s)[s.cur] : null,
    active: s => s.tour && s.phase === 'write' ? [humansOf(s)[s.cur]] : s.phase === 'check' ? humansOf(s).filter(h => !s.ready.includes(h)) : [],
    noTurnCue: () => true,
    score: (s, p) => s.total[p],
    act(s, p, a, now) {
      if (s.over || !a) return false;
      if (a.set && s.phase === 'write') {
        if (s.tour && p !== humansOf(s)[s.cur]) return false;
        if (s.startAt == null || now < s.startAt || now > s.endAt + GRACE) return false;
        const c = +a.set[0]; if (!(c >= 0 && c < s.cats.length)) return false;
        const t = String(a.set[1] || '').slice(0, 32);
        if (s.ans[p][c] === t) return false;
        s.ans[p][c] = t;
        return true;
      }
      if (a.begin && s.phase === 'write' && s.tour && s.startAt == null) {
        if (p !== humansOf(s)[s.cur]) return false;
        s.startAt = now + 2500; s.endAt = s.startAt + s.dur;
        return true;
      }
      if (a.stop && s.phase === 'write' && s.stopOpt) {
        if (s.startAt == null) return false;
        if (now < s.startAt || now > s.endAt || !allFilled(s, p)) return false;
        if (s.tour) { if (p !== humansOf(s)[s.cur]) return false; s.endAt = now; return true; }
        if (s.stopBy != null) return false;
        s.stopBy = p; s.endAt = Math.min(s.endAt, now + 5000); fx(s, 'boom');
        return true;
      }
      if (a.vote && s.phase === 'check') {
        const q = +a.vote[0], c = +a.vote[1];
        if (q === p || !s.players[q] || !(c >= 0 && c < s.cats.length)) return false;
        const key = q + '|' + c, v = s.rej[key] || (s.rej[key] = []);
        const i = v.indexOf(p); if (i >= 0) v.splice(i, 1); else v.push(p);
        fx(s, 'flip');
        return true;
      }
      if (a.ready && s.phase === 'check') {
        if (s.players[p].bot || s.ready.includes(p)) return false;
        s.ready.push(p);
        if (humansOf(s).every(h => s.ready.includes(h))) finishCheck(s, now);
        return true;
      }
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      let ch = false;
      if (s.phase === 'write') {
        if (!s.tour) {
          for (const b of s.botPlan) if (!b.done && b.at <= now) {
            b.done = true; s.ans[b.p][b.c] = b.w; ch = true;
            // un robot qui a tout rempli peut crier STOP
            if (s.stopOpt && s.stopBy == null && s.lvl !== '1' && allFilled(s, b.p) && Math.random() < 0.5) { s.stopBy = b.p; s.endAt = Math.min(s.endAt, now + 5000); fx(s, 'boom'); }
          }
        }
        if (s.startAt == null) return false;
        if (now > s.endAt + GRACE) {
          if (s.tour && s.cur < humansOf(s).length - 1) { s.cur++; startWrite(s); }
          else toCheck(s, now);
          return true;
        }
        const tag = now < s.startAt ? 'c' + Math.ceil((s.startAt - now) / 1000) : 't' + Math.ceil((s.endAt - now) / 1000);
        if (tag !== s.tag) { s.tag = tag; ch = true; if (now < s.startAt) fx(s, 'count'); else if (tag === 't' + Math.ceil(s.dur / 1000)) fx(s, 'go'); }
        return ch;
      }
      if (s.phase === 'check') {
        if (now >= s.checkEnd) { finishCheck(s, now); return true; }
        const tag = 'v' + Math.ceil((s.checkEnd - now) / 1000);
        if (tag !== s.tag) { s.tag = tag; return true; }
        return false;
      }
      if (s.phase === 'recap' && now >= s.recapEnd) {
        if (s.round >= s.rounds) {
          s.over = true; const max = Math.max(...s.total);
          s.winners = s.players.map((_, i) => i).filter(i => s.total[i] === max);
          if (s.players.length > 1 && s.winners.length === s.players.length) { s.draw = true; s.winners = []; }
          s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : <b>' + s.total[i] + '</b> pts').join('<br>');
          return true;
        }
        newRound(s, now); return true;
      }
      return false;
    },
    status(s) {
      if (s.over) return '';
      const now = s.now, head = 'Manche ' + s.round + '/' + s.rounds + ' · lettre <b>' + s.letter + '</b>';
      if (s.phase === 'write') {
        const who = s.tour ? ' · ' + pname(s, humansOf(s)[s.cur]) : '';
        if (s.startAt == null) return head + who;
        if (now < s.startAt) return head + who + ' · prêts ? <b>' + Math.ceil((s.startAt - now) / 1000) + '</b>';
        const t = Math.max(0, Math.ceil((s.endAt - now) / 1000));
        return head + who + ' · ⏱️ <b>' + U.fmtTime(t * 1000) + '</b>' + (s.stopBy != null && !s.tour ? ' · 🛑 STOP de ' + U.esc(s.players[s.stopBy].name) : '');
      }
      if (s.phase === 'check') return head + ' · on vérifie ! ⏱️ ' + Math.max(0, Math.ceil((s.checkEnd - now) / 1000)) + ' s';
      return head + ' · résultats';
    },
    render(root, s, v) {
      if (s.phase === 'write') return renderWrite(root, s, v);
      root._key = null;
      if (s.phase === 'check') return renderCheck(root, s, v);
      root._csig = null;
      return renderRecap(root, s);
    },
  });

  function renderWrite(root, s, v) {
    const me = s.tour ? humansOf(s)[s.cur] : v.me.find(i => !s.players[i].bot);
    const key = s.gameNo + '|' + s.round + '|' + me + '|' + s.cur;
    if (s.tour && s.startAt == null && me != null && root._begun !== key) { root._begun = key; setTimeout(() => v.send(me, { begin: 1 }), 50); }
    const open = s.startAt != null && s.now >= s.startAt && s.now <= s.endAt;
    if (root._key !== key) {
      root._key = key; root.innerHTML = '';
      root._letter = U.h('div.pb-letter', null, s.letter);
      root._clock = U.h('div.pb-clock');
      root._stop = s.stopOpt && me != null ? U.h('button.btn.pb-stop', { onclick: () => v.send(me, { stop: 1 }) }, '🛑 STOP') : null;
      const page = U.h('div.pb-page');
      page.append(U.h('div.pb-head', null, root._letter, root._clock, root._stop));
      root._inputs = [];
      const list = U.h('div.pb-list');
      s.cats.forEach((k, c) => {
        if (me == null) return;
        const inp = U.h('input.pb-in', { type: 'text', autocomplete: 'off', autocapitalize: 'sentences', spellcheck: 'false', maxlength: 32, placeholder: s.letter + '…', value: s.ans[me][c] || '' });
        let t = null;
        const push = () => { clearTimeout(t); t = null; v.send(me, { set: [c, inp.value] }); };
        inp.addEventListener('input', () => { clearTimeout(t); t = setTimeout(push, 350); mark(); });
        inp.addEventListener('blur', push);
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { push(); const nx = root._inputs[c + 1]; if (nx) nx.focus(); else inp.blur(); } });
        const row = U.h('label.pb-row', null, U.h('span.pb-cat', null, catLabel(k)), inp, U.h('span.pb-ok', null, ''));
        const mark = () => row.classList.toggle('ok', norm(inp.value)[0] === s.letter.toLowerCase());
        mark();
        root._inputs.push(inp);
        list.append(row);
      });
      root._others = U.h('div.pb-others');
      page.append(list);
      root.append(page, root._others);
      if (me == null) list.append(U.h('div.waiting', null, '✍️ Les joueurs écrivent…'));
    }
    root._inputs.forEach(i => { i.disabled = !open; });
    if (open && !root._focused && root._inputs[0] && !s.tour) { root._focused = true; }
    if (s.startAt == null) { root._clock.textContent = '…'; return; }
    const t = s.now < s.startAt ? Math.ceil((s.startAt - s.now) / 1000) : Math.max(0, Math.ceil((s.endAt - s.now) / 1000));
    root._clock.textContent = s.now < s.startAt ? 'Prêts ? ' + t : '⏱️ ' + U.fmtTime(t * 1000);
    root._clock.classList.toggle('hurry', s.now >= s.startAt && t <= 10);
    if (root._stop) root._stop.disabled = !open || s.stopBy != null || !(me != null && allFilled(s, me));
    // les autres : combien de cases remplies (sans montrer les mots)
    if (!s.tour) {
      const sig = s.ans.map(a => a.filter(x => norm(x)).length).join() + '|' + s.stopBy;
      if (root._sig !== sig) {
        root._sig = sig; root._others.innerHTML = '';
        s.players.forEach((pl, i) => { if (i !== me) root._others.append(U.h('span.pb-oth' + (s.stopBy === i ? '.stop' : ''), { style: { '--pc': pl.color } }, pl.avatar + ' ' + s.ans[i].filter(x => norm(x)).length + '/' + s.cats.length + (s.stopBy === i ? ' 🛑' : ''))); });
      }
    }
  }

  function renderCheck(root, s, v) {
    const sig = s.gameNo + '|' + s.round + '|' + v.me.join() + '|' + JSON.stringify(s.rej) + '|' + s.ready.join();
    if (root._csig === sig) return;
    root._csig = sig;
    root.innerHTML = '';
    const humans = humansOf(s), mine = v.me.filter(i => !s.players[i].bot);
    const local = v.local;   // un seul téléphone : une touche suffit à refuser
    const pts = points(s);
    const page = U.h('div.pb-page');
    root.append(page);
    page.append(U.h('div.pb-head', null, U.h('div.pb-letter.small', null, s.letter), U.h('div.pb-hint', null, mine.length ? 'Touche une réponse pour la refuser ✗' : 'Les joueurs vérifient…')));
    s.cats.forEach((k, c) => {
      const box = U.h('div.pb-cblock', null, U.h('div.pb-ct', null, catLabel(k)));
      s.players.forEach((pl, p) => {
        const st = status(s, p, c), rj = rejected(s, p, c), myVote = mine.some(m => (s.rej[p + '|' + c] || []).includes(m));
        const ans = s.ans[p][c] || '—';
        // qui vote ? sur un seul téléphone, un autre humain que l'auteur
        const voter = local ? humans.find(h => h !== p) : mine.find(m => m !== p);
        const can = voter != null && (st === 'ok' || st === 'doute');
        const badge = st === 'ok' ? '✓' : st === 'doute' ? '?' : st === 'lettre' ? '✗' : '';
        const row = U.h('button.pb-ans' + (rj || st === 'lettre' || st === 'vide' ? '.no' : '') + (myVote ? '.voted' : ''), {
          style: { '--pc': pl.color }, disabled: !can,
          onclick: () => {
            if (local) { const v0 = s.rej[p + '|' + c] || []; const who = v0.length ? v0[0] : voter; v.send(who, { vote: [p, c] }); }
            else v.send(voter, { vote: [p, c] });
          },
        }, U.h('span.pb-av', null, pl.avatar), U.h('span.pb-w', null, ans), U.h('span.pb-b.' + st, null, badge), U.h('b.pb-p', null, '+' + pts[p][c]));
        box.append(row);
      });
      page.append(box);
    });
    const waitingFor = humans.filter(h => !s.ready.includes(h));
    if (mine.length) {
      const todo = mine.filter(m => !s.ready.includes(m));
      root.append(U.h('button.btn.big.pb-ready', { disabled: !todo.length, onclick: () => todo.forEach(m => v.send(m, { ready: 1 })) },
        todo.length ? '✅ C\'est bon pour moi' : '⏳ On attend ' + waitingFor.map(h => s.players[h].name).join(', ')));
    }
  }

  function renderRecap(root, s) {
    root.innerHTML = '';
    const page = U.h('div.pb-page');
    root.append(page);
    page.append(U.h('div.pb-head', null, U.h('div.pb-letter.small', null, s.letter), U.h('div.pb-hint', null, 'Manche ' + s.round + ' terminée')));
    const order = s.players.map((_, i) => i).sort((a, b) => s.total[b] - s.total[a]);
    page.append(U.h('div.pb-recap', null, order.map(i => U.h('div.pb-rrow', { style: { '--pc': s.players[i].color } },
      U.h('span.pb-av', null, s.players[i].avatar), U.h('span.pb-w', null, s.players[i].name),
      U.h('span.pb-plus', null, '+' + (s.roundPts ? s.roundPts[i] : 0)), U.h('b.pb-tot', null, s.total[i] + ' pts')))));
    page.append(U.h('p.pb-next', null, s.round >= s.rounds ? 'Dernière manche !' : 'Prochaine lettre dans un instant…'));
  }

  // pour les tests
  if (typeof window !== 'undefined') window.__petitbac = { norm, known, wordsFor };
})();
