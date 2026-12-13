/* Tir à la corde — 2 à 4 joueurs (2 équipes), tape le plus vite possible */
'use strict';
(function () {
  const RATE = { '1': 4.5, '2': 6.5, '3': 8.5 }; // tapes par seconde des robots

  function botNext(s, now) { return now + 1000 / ((RATE[s.lvl] || 6.5) * (0.75 + Math.random() * 0.5)); }

  registerGame({
    side: (s, p) => s.team[p],
    id: 'corde', name: 'Tir à la corde', emoji: '🪢', color: '#e76f51',
    tag: 'Tape plus vite que les autres !', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Mollassons'], ['2', 'Costauds'], ['3', 'Champions']], def: '2' }],
    rules: '<p>Deux équipes tirent sur la corde. <b>Tape ton bouton le plus vite possible</b> pour amener le nœud 🎀 dans ton camp ! Au bout de 30 secondes, l\'équipe du côté du nœud gagne.</p><p>À 3 joueurs, l\'équipe seule est aussi forte que l\'équipe de deux. À 4 : 2 contre 2.</p><p>Sur un seul téléphone, une équipe joue en haut, l\'autre en bas.</p>',
    init(players, o, now) {
      const team = players.map((_, i) => i % 2 === 0 ? 0 : 1);
      const size = [team.filter(t => t === 0).length, team.filter(t => t === 1).length];
      const s = { players, team, size, pos: 0, taps: players.map(() => 0), startAt: now + 3200, endAt: now + 3200 + 30000, cd: 4, lvl: o.lvl || '2', over: false };
      s.botAt = players.map(p => p.bot ? botNext(s, s.startAt) : 0);
      return s;
    },
    score: (s, p) => s.taps[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || !a.tap || now < s.startAt || p < 0 || p >= s.players.length) return false;
      s.taps[p]++;
      // l'équipe qui mène tire un peu plus fort : les parties se terminent
      const sign = s.team[p] === 1 ? 1 : -1, lead = Math.sign(s.pos) === sign ? Math.abs(s.pos) / 100 : 0;
      s.pos += sign * 2.6 * (1 + lead * 0.8) / s.size[s.team[p]];
      if (Math.abs(s.pos) >= 100) {
        const win = s.pos > 0 ? 1 : 0;
        s.pos = Math.sign(s.pos) * 100;
        s.over = true; s.winners = s.players.map((_, i) => i).filter(i => s.team[i] === win);
      }
      return true;
    },
    tick(s, now) {
      if (now < s.startAt) {
        const cd = Math.ceil((s.startAt - now) / 1000);
        if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; }
        return false;
      }
      let ch = false;
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); ch = true; }
      if (now >= s.endAt) {
        s.over = true;
        if (Math.abs(s.pos) < 1) s.draw = true;
        else { const win = s.pos > 0 ? 1 : 0; s.winners = s.players.map((_, i) => i).filter(i => s.team[i] === win); }
        s.msg = 'Temps écoulé : le nœud était du côté des gagnants !';
        return true;
      }
      s.players.forEach((p, i) => {
        if (p.bot && now >= s.botAt[i]) { s.botAt[i] = botNext(s, now); if (!s.over && this.act(s, i, { tap: 1 }, now)) ch = true; }
      });
      return ch;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '💪 <b>Tape, tape, tape !</b> · ⏱️ ' + Math.max(0, Math.ceil((s.endAt - s.now) / 1000)) + ' s';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      // en réseau, mon équipe est toujours en bas
      const flip = !v.local && humans.length === 1 && s.team[humans[0]] === 1;
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const rope = U.h('div.cd-rope', null,
          U.h('div.cd-zone.t', { style: { '--pc': s.players[1].color } }), U.h('div.cd-line'), U.h('div.cd-zone.b', { style: { '--pc': s.players[0].color } }),
          U.h('div.cd-cord'), root._knot = U.h('div.cd-knot', null, '🎀'),
          root._count = U.h('div.db-count.hidden'));
        if (flip) rope.classList.add('flip');
        const teamTop = (p) => s.team[p] === 1;
        root.append(partyLayout(humans, rope, p => partyBtn(s, p, null, () => { v.send(p, { tap: 1 }); }), humans.length > 1 ? teamTop : () => false));
      }
      root._knot.style.top = (50 - s.pos / 2.4) + '%';
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
    },
  });
})();
