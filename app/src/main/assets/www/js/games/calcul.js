/* Duel de calcul — 1 à 4 joueurs : le premier qui touche la bonne réponse marque */
'use strict';
(function () {
  // temps de réponse des robots (ms, pour un calcul facile) et taux de bonnes réponses
  const BOT = { '1': [2600, 4600, 0.82], '2': [1800, 3100, 0.9], '3': [1150, 2000, 0.95], '4': [750, 1300, 0.98] };
  const r = (a, b) => a + U.rnd(b - a + 1);

  function question(lvl) {
    let t, ans;
    const kind = U.rnd(4);
    if (lvl === '1') {
      if (kind < 2) { const a = r(0, 10), b = r(0, 10); t = a + ' + ' + b; ans = a + b; }
      else { const a = r(2, 12), b = r(0, a); t = a + ' − ' + b; ans = a - b; }
    } else if (lvl === '2') {
      if (kind === 0) { const a = r(5, 40), b = r(2, 30); t = a + ' + ' + b; ans = a + b; }
      else if (kind === 1) { const a = r(10, 50), b = r(1, a); t = a + ' − ' + b; ans = a - b; }
      else { const a = r(2, 5), b = r(1, 10); t = a + ' × ' + b; ans = a * b; }
    } else {
      if (kind === 0) { const a = r(2, 10), b = r(2, 10); t = a + ' × ' + b; ans = a * b; }
      else if (kind === 1) { const b = r(2, 10), q = r(2, 10); t = (b * q) + ' ÷ ' + b; ans = q; }
      else if (kind === 2) { const a = r(20, 99), b = r(11, 99); t = a + ' + ' + b; ans = a + b; }
      else { const a = r(40, 120), b = r(11, a); t = a + ' − ' + b; ans = a - b; }
    }
    const ch = new Set([ans]);
    while (ch.size < 4) { const d = ans + (U.rnd(2) ? 1 : -1) * r(1, Math.max(3, Math.round(ans * 0.15))); if (d >= 0) ch.add(d); }
    // difficulté : plus les nombres sont grands (et × ÷), plus il faut réfléchir
    const nums = t.match(/\d+/g).map(Number), big = nums.reduce((m, x) => m + (x >= 10 ? 1 : 0) + (x >= 20 && x % 10 ? 0.5 : 0), 0);
    const diff = 1 + big * 0.18 + (/[×÷]/.test(t) ? 0.15 : 0);
    return { t, ans, ch: U.shuffle([...ch]), diff };
  }
  function nextQ(s, now) {
    s.n++; s.q = question(s.lvl); s.phase = 'q'; s.winner = -1; s.qAt = now;
    s.frozen = s.players.map(() => 0);
    const B = s.players.map((_, i) => BOT[lvOf(s, i) || s.botLvl] || BOT['3']);
    s.cut = s.q.ch.map((n, c) => n === s.q.ans ? -1 : c).filter(c => c >= 0).slice(0, 2);   // réponses barrées pour un joueur « facile »
    const k = s.q.diff || 1;
    s.botAt = s.players.map((p, i) => p.bot ? now + (B[i][0] + Math.random() * (B[i][1] - B[i][0])) * k : 0);
    s.botOk = s.players.map((_, i) => Math.random() < B[i][2]);
  }

  registerGame({
    id: 'calcul', name: 'Duel de calcul', emoji: '➗', color: '#3a0ca3',
    tag: 'Calcul mental en rafale', seats: { min: 1, max: 4 },
    options: [
      { key: 'lvl', label: 'Niveau', choices: [['1', 'Petits (+ −)'], ['2', 'Moyens (× 2 à 5)'], ['3', 'Grands (× ÷)']], def: '1' },
      { key: 'target', label: 'Points pour gagner', choices: [['5', '5'], ['10', '10'], ['15', '15']], def: '10' },
      { key: 'bot', label: 'Robots', choices: [['1', 'Lents'], ['2', 'Moyens'], ['3', 'Rapides'], ['4', 'Champions']], def: '3' },
    ],
    rules: '<p>Un calcul apparaît : <b>touche la bonne réponse</b> avant les autres !</p><p>Mauvaise réponse = bloqué 2 secondes. Le premier qui atteint le nombre de points gagne.</p><p>Seul : réponds au plus vite à toute la série, ton temps est chronométré.</p>',
    init(players, o, now) {
      const s = { players, lvl: o.lvl || '1', botLvl: o.bot || '3', target: +o.target || 10, scores: players.map(() => 0), errors: players.map(() => 0), n: 0, solo: players.length === 1, start: now + 1200, over: false };
      nextQ(s, now + 1200);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || s.phase !== 'q' || !a || a.c == null || p < 0 || p >= s.players.length || s.frozen[p] > now) return false;
      if (s.q.ch[a.c] === s.q.ans) {
        s.scores[p]++; s.winner = p; s.phase = 'res'; s.nextAt = now + 1200; fx(s, 'good');
        if (s.solo ? s.n >= s.target : s.scores[p] >= s.target) {
          s.over = true; s.winners = [p];
          if (s.solo) s.msg = '<b>' + s.target + '</b> calculs en <b>' + U.fmtTime(now - s.start) + '</b> · ' + s.errors[0] + ' erreur(s)';
        }
      } else { s.frozen[p] = now + lvMix(s, p, 1200, 2000, 3000); s.errors[p]++; s.wrong = { p, c: a.c }; fx(s, 'bad'); }
      return true;
    },
    tick(s, now) {
      if (s.phase === 'res') { if (now >= s.nextAt) { nextQ(s, now); return true; } return false; }
      let ch = false;
      s.players.forEach((p, i) => {
        if (!p.bot || !s.botAt[i] || now < s.botAt[i] || s.phase !== 'q') return;
        s.botAt[i] = 0;
        const good = s.q.ch.indexOf(s.q.ans);
        const c = s.botOk[i] ? good : (good + 1 + U.rnd(3)) % 4;
        if (this.act(s, i, { c }, now)) ch = true;
        if (!s.botOk[i] && !s.over) { s.botOk[i] = true; s.botAt[i] = now + 2000 + Math.random() * 600; }
      });
      for (let i = 0; i < s.players.length; i++) if (s.frozen[i] && s.frozen[i] <= now) { s.frozen[i] = 0; ch = true; }
      return ch;
    },
    status(s) {
      if (s.over) return '';
      return s.solo ? 'Calcul <b>' + s.n + '/' + s.target + '</b>' : 'Premier à <b>' + s.target + '</b> points';
    },
    render(root, s, v) {
      root.innerHTML = '';
      const humans = v.me.filter(i => !s.players[i].bot);
      const now = v.now();
      const panel = (p, big) => {
        const frozen = s.frozen[p] > now;
        const box = U.h('div.ca-box' + (big ? '.big' : ''), { style: { '--pc': s.players[p].color } });
        box.append(U.h('div.ca-q', null, s.q.t + ' = ?'));
        const grid = U.h('div.ca-grid');
        s.q.ch.forEach((n, c) => {
          let cls = '';
          if (s.phase === 'res' && n === s.q.ans) cls = '.ok';
          if (frozen && s.wrong && s.wrong.p === p && s.wrong.c === c) cls = '.ko';
          const cut = lvMix(s, p, 1, 0, 0) && (s.cut || []).includes(c); if (cut) cls = '.cut';
          const b = U.h('button.ca-c' + cls, { disabled: s.phase !== 'q' || frozen || cut }, String(n)); if (cut) { grid.append(b); return; }
          U.tap(b, () => { if (s.phase === 'q' && !(s.frozen[p] > v.now())) v.send(p, { c }); });
          grid.append(b);
        });
        box.append(grid);
        let msg = '';
        if (s.phase === 'res') msg = s.winner === p ? '✅ Bravo !' : '⚡ ' + s.players[s.winner].name + ' a été plus rapide';
        else if (frozen) msg = '🥶 Raté ! Attends…';
        else msg = humans.length > 1 ? s.players[p].avatar + ' ' + s.players[p].name + ' · ' + s.scores[p] : '';
        box.append(U.h('div.ca-msg', null, msg));
        return box;
      };
      if (humans.length <= 1) { root.append(panel(humans.length ? humans[0] : 0, true)); return; }   // spectateur ou démo : la vue du premier joueur
      root.append(partyLayout(humans, U.h('div.ca-mid', null, s.phase === 'res' ? '= ' + s.q.ans : '🧮'), p => panel(p, false)));
    },
  });
})();
