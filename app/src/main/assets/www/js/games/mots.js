/* Chasse aux mots — façon Boggle : trouve un maximum de mots en reliant des lettres voisines */
'use strict';
(function () {
  // ---------- dictionnaire (chargé à la demande : 315 000 mots) ----------
  let DICT = null, DSET = null, loading = null;
  function decode() {
    if (DICT || !window.MOTS_FC) return;
    const lines = window.MOTS_FC.split('\n'), out = new Array(lines.length);
    let prev = '';
    for (let i = 0; i < lines.length; i++) { const L = lines[i], k = L.charCodeAt(0) - 48, w = prev.slice(0, k) + L.slice(1); out[i] = w; prev = w; }
    DICT = out; DSET = new Set(out); window.MOTS_FC = null;
  }
  window.loadMots = function () {
    if (DICT) return Promise.resolve();
    if (loading) return loading;
    loading = new Promise(res => {
      if (window.MOTS_FC) { decode(); return res(); }
      const sc = document.createElement('script'); sc.src = 'js/data/mots-fr.js';
      sc.onload = () => { decode(); res(); }; sc.onerror = () => { loading = null; res(); };
      document.head.appendChild(sc);
    });
    return loading;
  };
  // pour les autres jeux (Mot mystère) : le mot existe-t-il ? null si le dictionnaire n'est pas encore chargé
  window.motsHas = w => DSET ? DSET.has(w) : null;
  // y a-t-il au moins un mot qui commence par ce préfixe ? (recherche dichotomique)
  function hasPrefix(p) {
    let lo = 0, hi = DICT.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (DICT[m] < p) lo = m + 1; else hi = m; }
    return lo < DICT.length && DICT[lo].startsWith(p);
  }

  // ---------- plateau ----------
  const DICE = ['ETUKNO', 'EVGTIN', 'DECAMP', 'IELRUW', 'EHIFSE', 'RECALS', 'ENTDOS', 'OFXRIA', 'NAVEDZ', 'EIOATA', 'GLENYU', 'BMAQJO', 'TLIBRA', 'SPULTE', 'AIMSOR', 'ENHRIS'];
  const face = ch => ch === 'Q' ? 'QU' : ch;
  function neighbors(n, i) { const x = i % n, y = (i / n) | 0, r = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < n && Y < n) r.push(Y * n + X); } return r; }
  function solve(grid, n, min) {
    const found = new Set(), used = new Array(n * n).fill(false);
    const dfs = (i, w) => {
      w += grid[i].toLowerCase(); if (!hasPrefix(w)) return;
      if (w.length >= min && DSET.has(w)) found.add(w);
      used[i] = true; neighbors(n, i).forEach(j => { if (!used[j]) dfs(j, w); }); used[i] = false;
    };
    for (let i = 0; i < n * n; i++) dfs(i, '');
    return [...found];
  }
  function makeGrid(n) {
    const dice = U.shuffle(n === 4 ? DICE.slice() : DICE.concat(U.shuffle(DICE.slice()).slice(0, 9)));
    return dice.map(d => face(d[U.rnd(6)]));
  }
  const PTS = w => w.length <= 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : w.length === 7 ? 5 : 11;
  const BOT = { '1': 0.07, '2': 0.16, '3': 0.3 };

  function newBoard(s, now) {
    let best = null;
    for (let k = 0; k < 12; k++) {
      const g = makeGrid(s.n), sol = solve(g, s.n, s.min);
      if (!best || sol.length > best.sol.length) best = { g, sol };
      if (sol.length >= (s.n === 4 ? 40 : 90)) break;
    }
    s.grid = best.g; s.sol = best.sol.sort((a, b) => b.length - a.length || a.localeCompare(b));
    s.total = s.sol.reduce((t, w) => t + PTS(w), 0);
    s.phase = 'play'; s.found = s.players.map(() => []);
    if (s.tour) { s.cur = 0; startTurn(s, now); }
    else { s.startAt = now + 3200; s.endAt = s.startAt + s.dur; planBots(s, s.players.map((_, i) => i), s.startAt, s.endAt); }
  }
  // les robots choisissent à l'avance les mots qu'ils « trouveront » et à quel moment
  function planBots(s, who, from, to) {
    s.botPlan = s.botPlan || {};
    who.forEach(p => {
      if (!s.players[p].bot) return;
      const f = BOT[lvRob(s, p)] || BOT['2'], pick = s.sol.filter(w => Math.random() < f * (w.length <= 3 ? 1.6 : w.length === 4 ? 1.3 : w.length === 5 ? 0.9 : w.length === 6 ? 0.55 : 0.3));
      s.botPlan[p] = U.shuffle(pick).map(w => ({ w, at: from + 1500 + Math.random() * (to - from - 2500) })).sort((a, b) => a.at - b.at);
    });
  }
  function startTurn(s, now) {
    // mode « chacun son tour » : on saute directement les robots (ils jouent instantanément)
    while (s.cur < s.players.length && s.players[s.cur].bot) {
      planBots(s, [s.cur], 0, 1); s.botPlan[s.cur].forEach(b => addWord(s, s.cur, b.w)); s.cur++;
    }
    if (s.cur >= s.players.length) { finish(s); return; }
    s.startAt = now + 3200; s.endAt = s.startAt + s.dur;
  }
  function addWord(s, p, w) {
    if (s.found[p].some(x => x.w === w)) return 'dup';
    s.found[p].push({ w, pts: PTS(w) + lvMix(s, p, 1, 0, 0) });
    return 'ok';
  }
  function finish(s) {
    s.phase = 'end'; s.over = true; s.botPlan = {};
    const count = {};
    s.found.forEach(list => list.forEach(x => { count[x.w] = (count[x.w] || 0) + 1; }));
    const multi = s.players.length > 1 && s.cancel;
    s.found.forEach(list => list.forEach(x => { x.shared = multi && count[x.w] > 1; }));
    s.scores = s.found.map(list => list.reduce((t, x) => t + (x.shared ? 0 : x.pts), 0));
    if (s.players.length === 1) {
      const pc = Math.round(s.scores[0] * 100 / Math.max(1, s.total)), st = pc >= 30 ? 3 : pc >= 18 ? 2 : pc >= 8 ? 1 : 0;
      s.winners = [0]; s.msg = '<b>' + s.found[0].length + '</b> mots · <b>' + s.scores[0] + '</b> points (' + pc + ' % de la grille)<br>' + '⭐'.repeat(st) + '☆'.repeat(3 - st);
    } else {
      const best = Math.max(...s.scores), w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
      if (w.length > 1) s.draw = true; else s.winners = w;
      s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : <b>' + s.scores[i] + '</b> pts (' + s.found[i].length + ' mots)').join('<br>');
    }
  }
  function pathWord(s, path) {
    if (!Array.isArray(path) || path.length < 1 || path.length > s.n * s.n) return null;
    const seen = new Set();
    for (let k = 0; k < path.length; k++) {
      const i = path[k]; if (!(i >= 0 && i < s.n * s.n) || seen.has(i)) return null; seen.add(i);
      if (k && !neighbors(s.n, path[k - 1]).includes(i)) return null;
    }
    return path.map(i => s.grid[i]).join('').toLowerCase();
  }

  registerGame({
    id: 'mots', name: 'Chasse aux mots', emoji: '🔤', color: '#f77f00',
    tag: 'Façon Boggle : relie les lettres', seats: { min: 1, max: 4 },
    options: [
      { key: 'size', label: 'Grille', choices: [['4', '4 × 4'], ['5', '5 × 5']], def: '4' },
      { key: 'dur', label: 'Temps', choices: [['120', '2 min'], ['180', '3 min'], ['240', '4 min']], def: '180' },
      { key: 'cancel', label: 'Mots en commun', choices: [['1', 'Annulés'], ['0', 'Comptés']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Moyens'], ['3', 'Forts']], def: '2' },
    ],
    rules: '<p>Fais glisser ton doigt sur des <b>lettres voisines</b> (même en diagonale) pour former un mot, puis lâche pour le valider. Une même lettre ne sert qu\'une fois par mot.</p>' +
      '<p>Mots de <b>3 lettres minimum</b> (4 sur la grille 5 × 5). Les verbes conjugués et les pluriels comptent, pas les noms propres. Les accents ne comptent pas.</p>' +
      '<p>Points : 3-4 lettres = 1 · 5 = 2 · 6 = 3 · 7 = 5 · 8 et plus = 11.</p>' +
      '<p>À plusieurs, chacun cherche en même temps sur son téléphone. Avec « Mots en commun : annulés », un mot trouvé par deux joueurs ne rapporte rien ! Sur un seul téléphone, on joue chacun son tour sur la même grille.</p>',
    init(players, o, now) {
      const n = o.size === '5' ? 5 : 4;
      const s = { players, n, min: n === 5 ? 4 : 3, dur: (+o.dur || 180) * 1000, lvl: o.lvl || '2', cancel: o.cancel !== '0', tour: !!o.$local && players.filter(p => !p.bot).length > 1, phase: 'load', over: false, scores: players.map(() => 0), found: players.map(() => []) };
      if (DICT) newBoard(s, now);
      else if (window.loadMots) window.loadMots();
      return s;
    },
    privateFor: s => s.tour && s.phase === 'play' ? s.cur : null,
    score: (s, p) => s.phase === 'end' ? s.scores[p] : s.found[p].length + (s.found[p].length > 1 ? ' mots' : ' mot'),
    active: s => s.tour && s.phase === 'play' ? [s.cur] : [],
    noTurnToast: () => true,
    act(s, p, a, now) {
      if (s.phase !== 'play' || !a || now < s.startAt || now >= s.endAt) return false;
      if (s.tour && p !== s.cur) return false;
      const w = pathWord(s, a.path); if (w == null) return false;
      let res;
      if (w.length < s.min) res = 'short';
      else if (!DSET.has(w)) res = 'unknown';
      else res = addWord(s, p, w);
      s.last = s.last || {}; s.last[p] = { w, res, n: (s.last[p] ? s.last[p].n : 0) + 1, pts: res === 'ok' ? PTS(w) + lvMix(s, p, 1, 0, 0) : 0 };
      fx(s, res === 'ok' ? 'good' : 'bad');
      return true;
    },
    tick(s, now) {
      if (s.phase === 'load') { if (DICT) { newBoard(s, now); return true; } return false; }
      if (s.phase !== 'play') return false;
      let ch = false;
      if (s.botPlan) Object.keys(s.botPlan).forEach(p => { const q = s.botPlan[p]; while (q.length && q[0].at <= now) { addWord(s, +p, q.shift().w); ch = true; } });
      if (now >= s.endAt) {
        if (s.tour) { s.cur++; startTurn(s, now); } else finish(s);
        return true;
      }
      const tag = now < s.startAt ? 'c' + Math.ceil((s.startAt - now) / 1000) : 't' + Math.ceil((s.endAt - now) / 1000);
      if (tag !== s.tag) { s.tag = tag; ch = true; }
      return ch;
    },
    status(s, v) {
      if (s.phase === 'load') return '📖 Ouverture du dictionnaire…';
      if (s.over) return '';
      const now = s.now;
      const who = s.tour ? s.players[s.cur].avatar + ' ' + U.esc(s.players[s.cur].name) + ' · ' : '';
      if (now < s.startAt) return who + 'Prêts ? <b>' + Math.ceil((s.startAt - now) / 1000) + '</b>';
      const t = Math.max(0, Math.ceil((s.endAt - now) / 1000));
      return who + '⏱️ <b>' + Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0') + '</b>' + (t <= 15 ? ' · vite !' : '');
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      const me = s.tour ? s.cur : humans[0];
      if (s.phase === 'load') { root.innerHTML = ''; root.append(U.h('p.center', null, '📖 Chargement du dictionnaire…')); return; }
      if (s.phase === 'end') { renderEnd(root, s, v); return; }
      const key = s.gameNo + '|' + s.grid.join('') + '|' + me;
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        root._word = U.h('div.mo-word', null, ' ');
        root._grid = U.h('div.mo-grid', { style: { '--n': s.n } });
        s.grid.forEach((L, i) => root._grid.append(U.h('div.mo-die', { 'data-i': i }, U.h('span', null, L === 'QU' ? 'Qu' : L))));
        root._mine = U.h('div.mo-list'); root._others = U.h('div.mo-others');
        root.append(root._word, root._grid, root._others, root._mine);
        if (me != null) bindSwipe(root, s, me, v);
      }
      root._s = s;
      // retour sur le dernier mot proposé
      const L = me != null && s.last && s.last[me];
      if (L && L.n !== root._lastN) {
        root._lastN = L.n;
        const msg = { ok: '✅ ' + L.w.toUpperCase() + ' +' + L.pts, dup: '🔁 ' + L.w.toUpperCase() + ' : déjà trouvé', unknown: '❌ ' + L.w.toUpperCase() + ' : pas dans le dictionnaire', short: '✋ Trop court (' + s.min + ' lettres mini)' }[L.res];
        root._word.textContent = msg; root._word.className = 'mo-word ' + L.res;
        clearTimeout(root._wt); root._wt = setTimeout(() => { if (!root._path || !root._path.length) { root._word.textContent = ' '; root._word.className = 'mo-word'; } }, 1400);
      }
      root._grid.classList.toggle('off', !(s.now >= s.startAt && s.now < s.endAt));
      if (me != null) {
        const list = s.found[me];
        if (root._mineN !== list.length) {
          root._mineN = list.length; root._mine.innerHTML = '';
          root._mine.append(U.h('div.mo-lt', null, '📝 Tes mots : ' + list.length + ' · ' + list.reduce((t, x) => t + x.pts, 0) + ' pts'));
          list.slice().reverse().forEach(x => root._mine.append(U.h('span.mo-chip', null, x.w.toUpperCase(), U.h('small', null, '+' + x.pts))));
        }
      }
      if (!s.tour) {
        const sig = s.found.map(l => l.length).join();
        if (root._oth !== sig) { root._oth = sig; root._others.innerHTML = ''; s.players.forEach((pl, i) => { if (i !== me) root._others.append(U.h('span.mo-oth', { style: { '--pc': pl.color } }, pl.avatar + ' ' + s.found[i].length + ' mots')); }); }
      }
    },
  });

  function bindSwipe(root, s, me, v) {
    const grid = root._grid;
    const dieAt = (x, y) => {
      const el = document.elementFromPoint(x, y); const d = el && el.closest && el.closest('.mo-die'); if (!d || !grid.contains(d)) return -1;
      // on ne prend la lettre que près de son centre, pour pouvoir passer en diagonale
      const r = d.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      return Math.hypot(x - cx, y - cy) < r.width * 0.42 ? +d.dataset.i : -1;
    };
    const show = () => {
      const st = root._s, p = root._path || [];
      grid.querySelectorAll('.mo-die').forEach(d => { const k = p.indexOf(+d.dataset.i); d.classList.toggle('on', k >= 0); d.classList.toggle('tip', k === p.length - 1 && k >= 0); });
      if (p.length) { root._word.textContent = p.map(i => st.grid[i]).join(''); root._word.className = 'mo-word typing'; }
      drawLine();
    };
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'mo-line'); grid.append(svg);
    const drawLine = () => {
      const p = root._path || [], r = grid.getBoundingClientRect();
      svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
      const pts = p.map(i => { const d = grid.children[i].getBoundingClientRect(); return (d.left - r.left + d.width / 2) + ',' + (d.top - r.top + d.height / 2); });
      svg.innerHTML = pts.length > 1 ? '<polyline points="' + pts.join(' ') + '" fill="none" stroke="#ffbe0b" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity=".55"/>' : '';
    };
    let id = null;
    const add = i => {
      const st = root._s, p = root._path;
      if (i < 0) return;
      if (p.length >= 2 && p[p.length - 2] === i) { p.pop(); show(); return; }   // retour en arrière
      if (p.includes(i)) return;
      if (p.length && !neighbors(st.n, p[p.length - 1]).includes(i)) return;
      p.push(i); show(); if (navigator.vibrate) try { navigator.vibrate(8); } catch (e) { }
    };
    grid.addEventListener('pointerdown', e => {
      if (grid.classList.contains('off')) return;
      e.preventDefault(); id = e.pointerId; try { grid.setPointerCapture(id); } catch (er) { }
      root._path = []; add(dieAt(e.clientX, e.clientY));
    });
    grid.addEventListener('pointermove', e => { if (e.pointerId === id) add(dieAt(e.clientX, e.clientY)); });
    const end = e => {
      if (e.pointerId !== id) return; id = null;
      const p = root._path || []; root._path = []; show();
      if (p.length) v.send(me, { path: p });
    };
    grid.addEventListener('pointerup', end); grid.addEventListener('pointercancel', end);
  }

  function renderEnd(root, s) {
    root._key = null; root.innerHTML = '';
    const g = U.h('div.mo-grid.small', { style: { '--n': s.n } }); s.grid.forEach(L => g.append(U.h('div.mo-die', null, U.h('span', null, L === 'QU' ? 'Qu' : L))));
    root.append(g);
    s.players.forEach((pl, i) => {
      root.append(U.h('div.mo-res', { style: { '--pc': pl.color } },
        U.h('div.mo-rt', null, pl.avatar + ' ' + pl.name + ' — ' + s.scores[i] + ' pts'),
        U.h('div.mo-rw', null, s.found[i].length ? s.found[i].slice().sort((a, b) => b.w.length - a.w.length).map(x => U.h('span.mo-chip' + (x.shared ? '.shared' : ''), { title: x.shared ? 'Trouvé aussi par un autre joueur' : '' }, x.w.toUpperCase(), U.h('small', null, x.shared ? '0' : '+' + x.pts))) : U.h('i', null, 'aucun mot'))));
    });
    const all = new Set(); s.found.forEach(l => l.forEach(x => all.add(x.w)));
    const missed = s.sol.filter(w => !all.has(w)).slice(0, 18);
    root.append(U.h('div.mo-res.missed', null, U.h('div.mo-rt', null, '💡 Les plus beaux mots de la grille (' + s.sol.length + ' en tout)'),
      U.h('div.mo-rw', null, missed.map(w => U.h('span.mo-chip', null, w.toUpperCase(), U.h('small', null, '+' + PTS(w)))))));
  }
})();
