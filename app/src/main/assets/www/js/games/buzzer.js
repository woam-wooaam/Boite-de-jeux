/* Réflexe buzzer — 1 à 4 joueurs : le plus rapide quand le signal passe au vert */
'use strict';
(function () {
  const SPEED = { '1': [560, 900], '2': [380, 620], '3': [260, 430] };

  function newRound(s, now) {
    s.phase = 'wait'; s.show = 'wait'; s.round++;
    s.goAt = now + 1600 + Math.random() * 3600;
    s.decoy = null;
    if (s.traps && Math.random() < 0.6 && s.goAt - now > 2600) {
      const at = now + 900 + Math.random() * (s.goAt - now - 2300);
      s.decoy = { at, until: at + 750, e: U.choice(['🛑', '🔴', '🙈', '💣']) };
    }
    s.fs = s.players.map(() => false);
    const [a, b] = SPEED[s.lvl] || SPEED['2'];
    s.botAt = s.players.map(p => p.bot ? s.goAt + a + Math.random() * (b - a) : 0);
    s.winner = -1; s.rt = 0;
  }

  registerGame({
    id: 'buzzer', name: 'Réflexe buzzer', emoji: '⚡', color: '#f72585',
    tag: 'Le plus rapide gagne', seats: { min: 1, max: 4 },
    options: [
      { key: 'target', label: 'Points pour gagner', choices: [['3', '3'], ['5', '5'], ['10', '10']], def: '5' },
      { key: 'traps', label: 'Pièges', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Lents'], ['2', 'Rapides'], ['3', 'Éclair']], def: '2' },
    ],
    rules: '<p>Attends que le rond devienne <b>vert ⚡</b>, puis tape <b>ton bouton</b> le plus vite possible !</p><p>Taper trop tôt = <b>faux départ</b> : tu es éliminé pour cette manche. Attention aux pièges 🛑 qui essaient de te faire taper !</p><p>Le premier qui atteint le nombre de points gagne. Seul : mesure ton temps de réaction.</p><p>Sur un même téléphone, chacun a son bouton dans un coin de l\'écran.</p>',
    init(players, o, now) {
      const s = { players, scores: players.map(() => 0), target: +o.target || 5, traps: o.traps !== '0', lvl: o.lvl || '2', round: 0, times: [], solo: players.length === 1, over: false, startAt: now + 1200 };
      newRound(s, now + 1200);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || !a.tap || p < 0 || p >= s.players.length) return false;
      if (s.phase === 'wait') {
        if (s.fs[p]) return false;
        s.fs[p] = true; fx(s, 'bad');
        if (s.fs.every(Boolean) || s.solo) { s.phase = 'fault'; s.nextAt = now + 1500; }
        return true;
      }
      if (s.phase !== 'go' || s.fs[p]) return false;
      s.winner = p; s.rt = Math.round(now - s.goAt);
      s.scores[p]++; s.phase = 'win'; s.nextAt = now + 1700; fx(s, 'good');
      if (s.solo) {
        s.times.push(s.rt);
        if (s.times.length >= s.target) {
          s.over = true; s.winners = [0];
          const avg = Math.round(s.times.reduce((x, y) => x + y, 0) / s.times.length);
          s.msg = 'Temps de réaction moyen : <b>' + avg + ' ms</b><br>Meilleur : ' + Math.min(...s.times) + ' ms';
        }
      } else if (s.scores[p] >= s.target) { s.over = true; s.winners = [p]; }
      return true;
    },
    tick(s, now) {
      if (s.phase === 'wait') {
        if (now >= s.goAt) { s.phase = 'go'; s.show = 'go'; fx(s, 'go'); return true; }
        const show = s.decoy && now >= s.decoy.at && now < s.decoy.until ? 'decoy' : 'wait';
        if (show !== s.show) { s.show = show; if (show === 'decoy') fx(s, 'tap'); return true; }
        return false;
      }
      if (s.phase === 'go') {
        let best = -1, bt = 1e18;
        s.players.forEach((p, i) => { if (p.bot && !s.fs[i] && s.botAt[i] && now >= s.botAt[i] && s.botAt[i] < bt) { bt = s.botAt[i]; best = i; } });
        if (best >= 0) return this.act(s, best, { tap: 1 }, bt);
        return false;
      }
      if ((s.phase === 'win' || s.phase === 'fault') && now >= s.nextAt) { newRound(s, now); return true; }
      return false;
    },
    status(s) {
      if (s.over) return '';
      return s.solo ? 'Essai <b>' + Math.min(s.target, s.times.length + 1) + '/' + s.target + '</b>' : 'Premier à <b>' + s.target + '</b> points · manche ' + s.round;
    },
    render(root, s, v) {
      root.innerHTML = '';
      const humans = v.me.filter(i => !s.players[i].bot);
      let cls = 'wait', txt = '⏳', sub = 'Attends…';
      if (s.show === 'decoy' && s.phase === 'wait') { cls = 'decoy'; txt = s.decoy.e; sub = 'Pas encore !'; }
      if (s.phase === 'go') { cls = 'go'; txt = '⚡'; sub = 'TAPE !'; }
      if (s.phase === 'win') { cls = 'win'; txt = s.players[s.winner].avatar; sub = s.players[s.winner].name + ' · ' + s.rt + ' ms'; }
      if (s.phase === 'fault') { cls = 'fault'; txt = '😬'; sub = 'Faux départ !'; }
      const sig = U.h('div.bz-sig.' + cls, { style: s.phase === 'win' ? { '--pc': s.players[s.winner].color } : null }, U.h('span.bz-e', null, txt), U.h('span.bz-t', null, sub));
      const btn = (p, big) => {
        const pl = s.players[p], fs = s.fs[p];
        const b = U.h('button.bz-btn' + (fs ? '.fs' : '') + (big ? '.big' : ''), { style: { '--pc': pl.color } },
          U.h('span.bz-av', null, pl.avatar), U.h('span.bz-nm', null, fs ? 'Faux départ 😬' : pl.name), U.h('span.bz-sc', null, String(s.scores[p])));
        U.tap(b, () => v.send(p, { tap: 1 }));
        return b;
      };
      if (humans.length <= 1) {
        root.append(U.h('div.bz-solo', null, sig, humans.length ? btn(humans[0], true) : null));
        return;
      }
      const zones = U.h('div.db-zones.n' + humans.length);
      humans.forEach((p, k) => {
        const flip = humans.length === 2 ? k === 0 : k < 2;
        zones.append(U.h('div.db-zone.bz-zone' + (flip ? '.flip' : ''), { style: { '--pc': s.players[p].color } }, btn(p, false)));
      });
      zones.append(U.h('div.db-mid', null, sig));
      root.append(zones);
    },
  });
})();
