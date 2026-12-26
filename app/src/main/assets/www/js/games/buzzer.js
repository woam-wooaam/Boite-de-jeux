/* Réflexe buzzer — 1 à 4 joueurs : le plus rapide quand le signal passe au vert */
'use strict';
(function () {
  const SPEED = { '1': [560, 900], '2': [380, 620], '3': [260, 430] };
  // Latence : chaque téléphone mesure lui-même son temps de réaction (entre le moment où il affiche ⚡
  // et le moment où on tape). Le serveur attend un court instant que tous les buzz arrivent,
  // puis donne le point au plus petit temps — pas au premier message reçu.
  const WINDOW = 450;

  function newRound(s, now) {
    s.phase = 'wait'; s.show = 'wait'; s.round++;
    s.goAt = now + 1600 + Math.random() * 3600;
    s.decoy = null;
    if (s.traps && Math.random() < 0.6 && s.goAt - now > 2600) {
      const at = now + 900 + Math.random() * (s.goAt - now - 2300);
      s.decoy = { at, until: at + 750, e: U.choice(['🛑', '🔴', '🙈', '💣']) };
    }
    s.fs = s.players.map(() => false);
    s.botAt = s.players.map((p, i) => { const [a, b] = SPEED[lvRob(s, i)] || SPEED['2']; return p.bot ? s.goAt + a + Math.random() * (b - a) : 0; });
    s.winner = -1; s.rt = 0; s.taps = s.players.map(() => null); s.decideAt = 0;
  }

  function decide(s, now) {
    let best = -1; const at = i => s.taps[i] - lvMix(s, i, 140, 0, -70);   // niveau du joueur : quelques centièmes offerts ou retirés
    s.taps.forEach((t, i) => { if (t != null && !s.fs[i] && (best < 0 || at(i) < at(best))) best = i; });
    if (best < 0) return false;
    const p = best;
    s.winner = p; s.rt = Math.round(s.taps[p]);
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
  }

  const DOME = '<ellipse cx="150" cy="222" rx="146" ry="46" fill="#0005"/><path d="M15 164V206A135 46 0 0 0 285 206V164Z" fill="#a9b4c4"/><path d="M15 164V206A135 46 0 0 0 285 206V164Z" fill="#fff" opacity=".25"/><ellipse cx="150" cy="164" rx="135" ry="46" fill="#e8edf5"/><ellipse cx="150" cy="160" rx="112" ry="36" fill="#4b556b"/>' +
    '<g class="bz-cap"><path class="bz-c1" d="M46 158C46 -2 254 -2 254 158A104 32 0 0 1 46 158Z"/><path d="M46 158C46 100 70 50 110 45C80 75 78 130 92 183A104 32 0 0 1 46 158Z" fill="#fff" opacity=".12"/><path d="M254 158C254 90 225 46 190 41C222 80 224 140 208 183A104 32 0 0 0 254 158Z" fill="#000" opacity=".16"/><ellipse cx="112" cy="70" rx="28" ry="16" fill="#fff" opacity=".55" transform="rotate(-28 112 70)"/></g>' +
    [...Array(11)].map((_, i) => { const a = Math.PI * (i + .5) / 11; return '<circle class="bz-led' + (i % 2) + '" cx="' + (150 + 134 * Math.cos(a)).toFixed(1) + '" cy="' + (187 + 44 * Math.sin(a)).toFixed(1) + '" r="6.5"/>'; }).join('');

  registerGame({
    id: 'buzzer', name: 'Réflexe buzzer', emoji: '⚡', color: '#f72585',
    tag: 'Le plus rapide gagne', seats: { min: 1, max: 4 },
    options: [
      { key: 'target', label: 'Points pour gagner', choices: [['3', '3'], ['5', '5'], ['10', '10']], def: '5' },
      { key: 'traps', label: 'Pièges', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Lents'], ['2', 'Rapides'], ['3', 'Éclair']], def: '2' },
    ],
    rules: '<p>Attends que le gros buzzer devienne <b>vert ⚡</b>, puis tape <b>dessus</b> le plus vite possible !</p><p>Taper trop tôt = <b>faux départ</b> : tu es éliminé pour cette manche. Attention aux pièges 🛑 qui essaient de te faire taper !</p><p>Le premier qui atteint le nombre de points gagne. Seul : mesure ton temps de réaction.</p><p>Sur un même téléphone, chacun a son bouton dans un coin de l\'écran.</p><p>En WiFi ou en ligne, c\'est ton temps de réaction qui compte, pas la vitesse du réseau.</p>',
    init(players, o, now) {
      const s = { net: !o.$local, players, scores: players.map(() => 0), target: +o.target || 5, traps: o.traps !== '0', lvl: o.lvl || '2', round: 0, times: [], solo: players.length === 1, over: false, startAt: now + 1200 };
      newRound(s, now + 1200);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || !a.tap || p < 0 || p >= s.players.length) return false;
      if (a.r != null && a.r !== s.round) return false;            // buzz d'une manche précédente arrivé en retard
      const early = s.phase === 'wait' || (a.early && s.phase === 'go');   // sur son écran, ce n'était pas encore vert
      if (early) {
        if (s.fs[p] || s.taps && s.taps[p] != null) return false;
        s.fs[p] = true; fx(s, 'bad');
        if (s.fs.every(Boolean) || s.solo) { s.phase = 'fault'; s.nextAt = now + 1500; }
        else if (s.phase === 'go' && s.decideAt && s.players.every((_, i) => s.fs[i] || s.taps[i] != null)) decide(s, now);
        return true;
      }
      if (s.phase !== 'go' || s.fs[p] || s.taps[p] != null) return false;
      const rt = typeof a.rt === 'number' && isFinite(a.rt) ? Math.max(1, Math.min(a.rt, now - s.goAt + 50)) : now - s.goAt;
      s.taps[p] = rt;
      if (!s.net) return decide(s, now);                           // même téléphone : pas de latence
      if (!s.decideAt) s.decideAt = now + WINDOW;
      if (s.players.every((_, i) => s.fs[i] || s.taps[i] != null)) decide(s, now);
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
        let ch = false;
        s.players.forEach((p, i) => { if (p.bot && !s.fs[i] && s.taps[i] == null && s.botAt[i] && now >= s.botAt[i]) { this.act(s, i, { tap: 1, rt: s.botAt[i] - s.goAt }, now); ch = true; } });
        if (s.phase === 'go' && s.decideAt && now >= s.decideAt) { decide(s, now); ch = true; }
        return ch;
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
      // moment où CE téléphone a affiché ⚡ : sert à mesurer le temps de réaction sans la latence
      if (s.phase === 'go' && root._goRound !== s.round) { root._goRound = s.round; root._goT = performance.now(); }
      const buzz = p => {
        const a = { tap: 1, r: s.round };
        if (s.phase === 'go' && root._goRound === s.round) a.rt = Math.round(performance.now() - root._goT);
        else if (s.phase === 'wait') a.early = 1;
        v.send(p, a);
      };
      let cls = 'wait', txt = '⏳', sub = 'Attends…';
      if (s.show === 'decoy' && s.phase === 'wait') { cls = 'decoy'; txt = s.decoy.e; sub = 'Pas encore !'; }
      if (s.phase === 'go') { cls = 'go'; txt = '⚡'; sub = 'TAPE !'; }
      if (s.phase === 'win') { cls = 'win'; txt = s.players[s.winner].avatar; sub = s.players[s.winner].name + ' · ' + s.rt + ' ms'; }
      if (s.phase === 'fault') { cls = 'fault'; txt = '😬'; sub = 'Faux départ !'; }
      const solo = humans.length <= 1;
      const me = humans[0];
      if (solo && me != null && s.fs[me] && s.phase !== 'fault') { sub = 'Faux départ 😬'; }
      const sig = U.h((solo && me != null ? 'button' : 'div') + '.bz-sig.' + cls + (solo && me != null ? '.buzz' : '') + (solo && me != null && s.fs[me] ? '.fs' : ''),
        { style: s.phase === 'win' ? { '--pc': s.players[s.winner].color } : null, 'aria-label': 'Buzzer' },
        U.h('span.bz-e', null, txt), U.h('span.bz-t', null, sub));
      if (solo) {   // plateau télé : panneau lumineux et gros dôme
        const fs = me != null && s.fs[me];
        const dome = U.h((me != null ? 'button' : 'div') + '.bz-dome' + (fs ? '.fs' : ''), { 'aria-label': 'Buzzer' }, Decor.svg('0 0 300 270', DOME));
        if (me != null) U.tap(dome, () => buzz(me));
        root.append(U.h('div.bz-tv.' + cls, { style: s.phase === 'win' ? { '--pc': s.players[s.winner].color } : null }, U.h('i.bz-l1'), U.h('i.bz-l2'), U.h('i.bz-l3'), U.h('div.bz-floor'),
          U.h('div.bz-pan', null, U.h('span', null, cls === 'wait' ? '' : txt), U.h('b', null, sub)), dome,
          me != null ? U.h('div.bz-hint', null, 'Tape sur le dôme dès qu\'il devient vert') : null));
        return;
      }
      const btn = p => {
        const pl = s.players[p], fs = s.fs[p];
        const b = U.h('button.bz-btn' + (fs ? '.fs' : ''), { style: { '--pc': pl.color } },
          U.h('span.bz-av', null, pl.avatar), U.h('span.bz-nm', null, fs ? 'Faux départ 😬' : pl.name), U.h('span.bz-sc', null, String(s.scores[p])));
        U.tap(b, () => buzz(p));
        return b;
      };
      const zones = U.h('div.db-zones.n' + humans.length);
      humans.forEach((p, k) => {
        const flip = humans.length === 2 ? k === 0 : k < 2;
        zones.append(U.h('div.db-zone.bz-zone' + (flip ? '.flip' : ''), { style: { '--pc': s.players[p].color } }, btn(p)));
      });
      zones.append(U.h('div.db-mid', null, sig));
      root.append(zones);
    },
  });
})();
