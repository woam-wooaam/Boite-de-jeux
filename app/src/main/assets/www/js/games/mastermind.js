/* Mastermind — 1 à 4 joueurs : trouve le code secret avant les autres */
'use strict';
(function () {
  const PEG = ['🔴', '🔵', '🟡', '🟢', '🟠', '🟣', '🟤', '⚪'];
  const LVL = { '1': { holes: 4, colors: 6, dup: false }, '2': { holes: 4, colors: 6, dup: true }, '3': { holes: 5, colors: 8, dup: true } };
  const MAX = 10;

  function feedback(code, g) {
    let b = 0; const rc = {}, rg = {};
    code.forEach((c, i) => { if (g[i] === c) b++; else { rc[c] = (rc[c] || 0) + 1; rg[g[i]] = (rg[g[i]] || 0) + 1; } });
    let w = 0; for (const k in rg) w += Math.min(rg[k], rc[k] || 0);
    return { b, w };
  }
  function allCodes(L) {
    const out = [], total = Math.pow(L.colors, L.holes);
    for (let n = 0; n < total; n++) {
      const c = []; let x = n;
      for (let k = 0; k < L.holes; k++) { c.push(x % L.colors); x = Math.floor(x / L.colors); }
      if (!L.dup && new Set(c).size !== c.length) continue;
      out.push(c);
    }
    return out;
  }
  function randomCode(L) {
    if (L.dup) return U.range(L.holes).map(() => U.rnd(L.colors));
    return U.shuffle(U.range(L.colors)).slice(0, L.holes);
  }
  function nextPlayer(s) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) {
      const q = (s.turn + k) % n;
      if (s.guesses[q].length < MAX) { s.turn = q; if (!s.players[q].bot) s.viewer = q; return true; }
    }
    return false;
  }

  registerGame({
    id: 'mastermind', name: 'Mastermind', emoji: '🔮', color: '#7209b7',
    tag: 'Trouve le code secret', seats: { min: 1, max: 4 },
    options: [
      { key: 'lvl', label: 'Code', choices: [['1', '4 couleurs différentes'], ['2', '4 avec doubles'], ['3', '5 parmi 8']], def: '1' },
      { key: 'bot', label: 'Robots', choices: [['1', 'Distraits'], ['2', 'Logiques']], def: '1' },
    ],
    rules: '<p>Un code secret de couleurs est caché. Propose une combinaison puis appuie sur <b>Valider</b>.</p><p>Indices à droite de chaque ligne :<br><span class="mmd-key"><i class="bk"></i></span> <b>vert</b> = bonne couleur <b>bien placée</b><br><span class="mmd-key"><i class="wh"></i></span> <b>blanc</b> = bonne couleur <b>mal placée</b><br><span class="mmd-key"><i></i></span> vide = couleur absente.</p><p>L\'ordre des indices ne dit pas quelle couleur est concernée.</p><p>Tu as 10 essais. À plusieurs, tout le monde cherche le même code chacun son tour : le premier qui trouve gagne ! Sur un seul téléphone, on se passe l\'appareil pour garder ses indices secrets.</p>',
    init(players, o) {
      const L = LVL[o.lvl] || LVL['1'];
      const firstHuman = players.findIndex(p => !p.bot);
      return { players, L, code: randomCode(L), guesses: players.map(() => []), turn: 0, viewer: firstHuman < 0 ? 0 : firstHuman, bot: o.bot || '1', over: false, solo: players.length === 1 };
    },
    waiting: s => [s.turn],
    botDelay: 1100,
    privateFor: s => s.viewer,
    score: (s, p) => s.guesses[p].length + '/' + MAX,
    act(s, p, a) {
      if (s.over || p !== s.turn || !a || !Array.isArray(a.guess)) return false;
      const g = a.guess, L = s.L;
      if (g.length !== L.holes || g.some(c => !Number.isInteger(c) || c < 0 || c >= L.colors)) return false;
      if (!L.dup && new Set(g).size !== g.length) return false;
      const f = feedback(s.code, g);
      s.guesses[p].push({ g: g.slice(), b: f.b, w: f.w });
      fx(s, f.b === L.holes ? 'win' : f.b + f.w ? 'good' : 'flip');
      const code = s.code.map(c => PEG[c]).join('');
      if (f.b === L.holes) {
        s.over = true; s.winners = [p];
        s.msg = 'Code : ' + code + '<br>Trouvé en <b>' + s.guesses[p].length + '</b> essai(s)';
        return true;
      }
      if (!nextPlayer(s)) { s.over = true; s.winners = []; s.msg = 'Personne n\'a trouvé ! Le code était ' + code; }
      return true;
    },
    bot(s, p) {
      const L = s.L, mine = s.guesses[p];
      if (!mine.length) return { guess: L.dup ? [0, 0, 1, 1, 2].slice(0, L.holes) : U.range(L.holes) };
      let cands = allCodes(L).filter(c => mine.every(m => { const f = feedback(c, m.g); return f.b === m.b && f.w === m.w; }));
      if (s.bot === '1' && Math.random() < 0.45) { const all = allCodes(L); return { guess: U.choice(all) }; }
      return { guess: U.choice(cands.length ? cands : allCodes(L)) };
    },
    status(s, v) {
      if (s.over) return '';
      return turnStatus(s, v, '· essai ' + (s.guesses[s.turn].length + 1) + '/' + MAX);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const me = v.me.length ? v.me[0] : -1;
      const L = s.L;
      if (root._g !== s.gameNo) { root._g = s.gameNo; root._cur = []; }
      const my = me >= 0 && canPlay(s, v, me) && s.turn === me;
      // les autres joueurs
      if (s.players.length > 1) root.append(U.h('div.cl-opps', null, s.players.map((p, i) => i === me ? null :
        U.h('div.cl-opp' + (i === s.turn ? '.cur' : ''), { style: { '--pc': p.color } }, U.h('span', null, p.avatar), U.h('b', null, s.guesses[i].length + '/' + MAX),
          s.guesses[i].length ? U.h('span.mm-best', null, '🟢 ' + Math.max(...s.guesses[i].map(x => x.b))) : null))));
      if (me < 0) return;
      const board = U.h('div.mmd-board', { style: { '--h': L.holes } });
      const rows = s.guesses[me];
      for (let r = 0; r < MAX; r++) {
        const row = rows[r];
        const cur = !row && r === rows.length && my;
        const line = U.h('div.mmd-row' + (cur ? '.cur' : '') + (row && row.b === L.holes ? '.win' : ''));
        line.append(U.h('span.mmd-n', null, String(r + 1)));
        const pegs = U.h('div.mmd-pegs');
        for (let k = 0; k < L.holes; k++) {
          const c = row ? row.g[k] : cur ? root._cur[k] : null;
          const peg = U.h('button.mmd-peg', { disabled: !cur || c == null, onclick: () => { root._cur[k] = null; this.render(root, s, v); } }, c != null ? PEG[c] : '');
          pegs.append(peg);
        }
        line.append(pegs);
        const fb = U.h('div.mmd-fb');
        if (row) { for (let k = 0; k < row.b; k++) fb.append(U.h('i.bk')); for (let k = 0; k < row.w; k++) fb.append(U.h('i.wh')); for (let k = row.b + row.w; k < L.holes; k++) fb.append(U.h('i')); }
        line.append(fb);
        board.append(line);
      }
      const side = U.h('div.mmd-side');
      root.append(U.h('div.mmd-zone', null, board), side);
      if (my) {
        const cur = root._cur;
        const full = U.range(L.holes).every(k => cur[k] != null);
        const pal = U.h('div.mmd-pal', { style: { '--k': L.colors } }, U.range(L.colors).map(c => U.h('button', {
          disabled: !L.dup && cur.includes(c),
          onclick: () => { const k = U.range(L.holes).find(x => cur[x] == null); if (k == null) return; cur[k] = c; Sfx.play('tap'); this.render(root, s, v); },
        }, PEG[c])));
        side.append(pal, U.h('div.row', null,
          U.h('button.btn.ghost', { onclick: () => { root._cur = []; this.render(root, s, v); } }, '↺ Effacer'),
          U.h('button.btn', { disabled: !full, onclick: () => { const g = cur.slice(0, L.holes); root._cur = []; v.send(me, { guess: g }); } }, '✅ Valider')));
        side.append(U.h('p.mmd-help', null, U.h('span.mmd-key', null, U.h('i.bk')), ' bien placée  ', U.h('span.mmd-key', null, U.h('i.wh')), ' mal placée'));
      }
    },
  });
})();
