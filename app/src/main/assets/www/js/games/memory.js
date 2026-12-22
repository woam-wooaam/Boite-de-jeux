/* Memory — 1 à 4 joueurs */
'use strict';
(function () {
  const THEMES = {
    animaux: ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐧', '🦉', '🦄', '🐙'],
    fruits: ['🍎', '🍌', '🍇', '🍓', '🍒', '🍍', '🥝', '🍉', '🍑', '🍋', '🥥', '🥕', '🌽', '🍄', '🥦', '🍐', '🫐', '🥑'],
    transports: ['🚗', '🚕', '🚌', '🚓', '🚑', '🚒', '🚜', '🏍️', '🚲', '🚂', '✈️', '🚀', '🚁', '⛵', '🚢', '🛸', '🛴', '🚛'],
    espace: ['🌍', '🌙', '☀️', '⭐', '🪐', '☄️', '🚀', '🛸', '👽', '🌈', '⚡', '❄️', '🔥', '💧', '🌪️', '🌋', '🌊', '🌌'],
  };
  const LAYOUT = { 6: [4, 3], 8: [4, 4], 12: [4, 6], 18: [6, 6] };
  const RECALL = { '1': 0.35, '2': 0.7, '3': 0.95 };

  registerGame({
    id: 'memory', name: 'Memory', emoji: '🧠', color: '#f15bb5',
    tag: 'Retrouve les paires', seats: { min: 1, max: 4 },
    options: [
      { key: 'pairs', label: 'Paires', choices: [['6', '6'], ['8', '8'], ['12', '12'], ['18', '18']], def: '8' },
      { key: 'theme', label: 'Thème', choices: [['animaux', '🐶'], ['fruits', '🍓'], ['transports', '🚗'], ['espace', '🪐']], def: 'animaux' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tête en l\'air'], ['2', 'Bons'], ['3', 'Champions']], def: '2' },
    ],
    rules: '<p>Retourne deux cartes. Si elles sont identiques, tu gagnes la paire et tu <b>rejoues</b> !</p><p>Sinon elles se recachent et c\'est au joueur suivant. Mémorise bien leur place 🧠</p><p>Seul : trouve toutes les paires avec le moins de coups possible.</p>',
    init(players, o, now) {
      const n = +o.pairs || 8;
      const set = U.shuffle((THEMES[o.theme] || THEMES.animaux).slice()).slice(0, n);
      const cards = U.shuffle(set.concat(set).map(e => ({ e, found: -1 })));
      const [cols, rows] = LAYOUT[n] || [4, 4];
      return { players, cards, cols, rows, flipped: [], seen: cards.map(() => null), turn: 0, scores: players.map(() => 0), moves: players.map(() => 0), pendingAt: 0, lvl: o.lvl || '2', start: now, over: false, solo: players.length === 1 };
    },
    waiting: s => s.pendingAt ? [] : [s.turn],
    botDelay: 650,
    score: (s, p) => s.scores[p],
    act(s, p, a, now) {
      if (s.over || p !== s.turn || s.pendingAt || !a || a.i == null) return false;
      const c = s.cards[a.i];
      if (!c || c.found >= 0 || s.flipped.includes(a.i) || s.flipped.length >= 2) return false;
      s.flipped.push(a.i); s.seen[a.i] = c.e; fx(s, 'flip');
      if (s.flipped.length === 2) {
        s.moves[p]++;
        const [i, j] = s.flipped;
        if (s.cards[i].e === s.cards[j].e) {
          s.cards[i].found = s.cards[j].found = p; s.scores[p]++; s.flipped = []; fx(s, 'good');
          if (s.cards.every(k => k.found >= 0)) {
            s.over = true;
            if (s.solo) { s.winners = [0]; s.msg = 'Toutes les paires en <b>' + s.moves[0] + ' coups</b> · ' + U.fmtTime(now - s.start); }
            else {
              const best = Math.max(...s.scores), w = s.players.map((_, k) => k).filter(k => s.scores[k] === best);
              if (w.length > 1) s.draw = true; else s.winners = w;
            }
          }
        } else s.pendingAt = now + 1100;
      }
      return true;
    },
    tick(s, now) {
      if (s.pendingAt && now >= s.pendingAt) {
        s.pendingAt = 0; s.flipped = [];
        s.turn = (s.turn + 1) % s.players.length;
        return true;
      }
      return false;
    },
    bot(s) {
      const rec = RECALL[s.lvl] || 0.7;
      const known = s.cards.map((c, i) => (c.found < 0 && s.seen[i] != null && !s.flipped.includes(i) && Math.random() < rec) ? i : -1).filter(i => i >= 0);
      const unknown = s.cards.map((c, i) => (c.found < 0 && s.seen[i] == null) ? i : -1).filter(i => i >= 0);
      const anyFree = s.cards.map((c, i) => (c.found < 0 && !s.flipped.includes(i)) ? i : -1).filter(i => i >= 0);
      if (s.flipped.length === 0) {
        for (const i of known) for (const j of known) if (i < j && s.seen[i] === s.seen[j]) return { i };
        return { i: U.choice(unknown.length ? unknown : anyFree) };
      }
      const e = s.cards[s.flipped[0]].e;
      const match = known.find(i => s.seen[i] === e && i !== s.flipped[0]);
      if (match != null) return { i: match };
      const pool = unknown.filter(i => i !== s.flipped[0]);
      return { i: U.choice(pool.length ? pool : anyFree) };
    },
    status(s, v) {
      if (s.solo && !s.over) return '🎯 Coups : <b>' + s.moves[0] + '</b> · Paires : <b>' + s.scores[0] + '/' + (s.cards.length / 2) + '</b>';
      return turnStatus(s, v);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn) && !s.pendingAt;
      const grid = U.h('div.mm-grid');
      // nombre de colonnes qui donne les plus grandes cartes sur cet écran ; il ne change plus pendant la partie
      if (root._no !== s.gameNo || !root._cols) {
        const n = s.cards.length, w = root.clientWidth || 360, h = root.clientHeight || 520; let bs = 0;
        root._no = s.gameNo; root._cols = s.cols;
        for (let c = 3; c <= n / 2; c++) if (n % c === 0) { const z = Math.min(w / c, h / (n / c) * 0.72); if (z > bs + 1) { bs = z; root._cols = c; } }
      }
      const cols = root._cols; fitBoard(grid, cols, s.cards.length / cols, cols * 130);
      s.cards.forEach((c, i) => {
        const up = c.found >= 0 || s.flipped.includes(i);
        const el = U.h('button.mm-card' + (up ? '.up' : '') + (c.found >= 0 ? '.found' : ''), {
          style: c.found >= 0 ? { '--pc': s.players[c.found].color } : null,
          onclick: () => { if (my && !up) v.send(s.turn, { i }); },
        }, U.h('span.mm-in', null, U.h('span.mm-back'), U.h('span.mm-face', null, c.e, c.found >= 0 && !s.solo ? U.h('i', null, s.players[c.found].avatar) : null)));
        grid.append(el);
      });
      root.append(U.h('div.mm-table', null, grid));
    },
  });
})();
