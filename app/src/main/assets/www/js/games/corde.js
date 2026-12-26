/* Tir à la corde — 2 à 4 joueurs (2 équipes), tape le plus vite possible */
'use strict';
(function () {
  const RATE = { '1': 4.5, '2': 6.5, '3': 8.5 }; // tapes par seconde des robots

  function botNext(s, now, i) { return now + 1000 / ((RATE[lvRob(s, i)] || 6.5) * (0.75 + Math.random() * 0.5)); }

  registerGame({
    side: (s, p) => s.team[p],
    id: 'corde', name: 'Tir à la corde', emoji: '🪢', color: '#e76f51',
    tag: 'Tape plus vite que les autres !', seats: { min: 2, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Mollassons'], ['2', 'Costauds'], ['3', 'Champions']], def: '2' }],
    rules: '<p>Deux équipes tirent sur la corde. <b>Tape ton bouton le plus vite possible</b> pour amener le nœud 🎀 dans ton camp ! Au bout de 30 secondes, l\'équipe du côté du nœud gagne. Les perdants finissent dans la boue !</p><p>À 3 joueurs, l\'équipe seule est aussi forte que l\'équipe de deux. À 4 : 2 contre 2.</p><p>Sur un seul téléphone, une équipe joue en haut, l\'autre en bas.</p>',
    init(players, o, now) {
      const team = players.map((_, i) => i % 2 === 0 ? 0 : 1);
      const size = [team.filter(t => t === 0).length, team.filter(t => t === 1).length];
      const s = { players, team, size, pos: 0, taps: players.map(() => 0), startAt: now + 3200, endAt: now + 3200 + 30000, cd: 4, lvl: o.lvl || '2', over: false };
      s.botAt = players.map((p, i) => p.bot ? botNext(s, s.startAt, i) : 0);
      return s;
    },
    score: (s, p) => s.taps[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || !a.tap || now < s.startAt || p < 0 || p >= s.players.length) return false;
      s.taps[p]++;
      // l'équipe qui mène tire un peu plus fort : les parties se terminent
      const sign = s.team[p] === 1 ? 1 : -1, lead = Math.sign(s.pos) === sign ? Math.abs(s.pos) / 100 : 0;
      s.pos += sign * 2.6 * lvMix(s, p, 1.35, 1, 0.85) * (1 + lead * 0.8) / s.size[s.team[p]];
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
        if (p.bot && now >= s.botAt[i]) { s.botAt[i] = botNext(s, now, i); if (!s.over && this.act(s, i, { tap: 1 }, now)) ch = true; }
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
      // en réseau, mon équipe est toujours à gauche
      const flip = !v.local && humans.length === 1 && s.team[humans[0]] === 1;
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const teamTop = (p) => s.team[p] === 1;
        const scene = U.h('div.cd-scene', null, Decor.svg('0 0 374 250', sceneSvg(s, flip), 'cd-svg'),
          U.h('div.cd-gauge', { style: { '--a': colorOf(s, flip ? 1 : 0), '--b': colorOf(s, flip ? 0 : 1) } }, root._bar = U.h('i')), root._count = U.h('div.db-count.hidden'));
        root._pull = scene.querySelector('.cd-pull'); root._who = [...scene.querySelectorAll('.cd-p')]; root._taps = s.taps.slice();
        root.append(partyLayout(humans, scene, p => partyBtn(s, p, humans.length > 1 ? null : 'TIRE !', () => { v.send(p, { tap: 1 }); }), humans.length > 1 ? teamTop : () => false));
      }
      const k = (flip ? -1 : 1) * s.pos / 100;      // -1 : la gauche a tout tiré
      root._pull.style.transform = 'translateX(' + (k * 84).toFixed(1) + 'px)';
      root._bar.style.width = (50 - k * 50).toFixed(1) + '%';
      root._who.forEach(el => { const p = +el.getAttribute('data-p'); if (root._taps[p] !== s.taps[p]) { root._taps[p] = s.taps[p]; el.classList.toggle('a'); } });   // chaque tape fait tirer le personnage
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
    },
  });

  function colorOf(s, t) { return s.players[s.team.indexOf(t)].color; }
  // d = 1 : personnage à gauche, qui tire vers la gauche ; -1 : l'inverse
  function puller(p, i, x, y, d) {
    const L = Decor.line, c = p.color;
    return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cy="42" rx="40" ry="8" fill="#0003"/><g class="cd-p ' + (d > 0 ? 'l' : 'r') + '" data-p="' + i + '">' +
      L('M0 0L' + -d * 20 + ' 34M0 0L' + d * 10 + ' 36', '#3b2f4a', 10) + '<ellipse cx="' + -d * 24 + '" cy="37" rx="10" ry="6" fill="#2a2036"/><ellipse cx="' + d * 14 + '" cy="39" rx="10" ry="6" fill="#2a2036"/>' +
      L('M0 2L' + -d * 14 + ' -30', c, 27) + L('M' + -d * 12 + ' -27L' + d * 22 + ' -21', c, 10) + '<circle cx="' + d * 24 + '" cy="-20" r="7" fill="#fff"/>' + Decor.emoji(-d * 18, -44, 44, p.avatar) + '</g></g>';
  }
  function sceneSvg(s, flip) {
    const L = Decor.line, Y = 168;
    let x = Decor.cloud(66, 34, .8) + Decor.cloud(306, 46, 1) + Decor.cloud(-90, 30, 1) + Decor.cloud(480, 40, 1.1);
    x += '<path d="M-600 118Q60 74 130 104T270 96T980 104V700H-600Z" fill="#8fd67c"/>';
    for (let i = -14; i < 26; i++) x += '<path d="M' + (6 + i * 38) + ' 146V108L' + (19 + i * 38) + ' 98L' + (32 + i * 38) + ' 108V146Z" fill="#c98f55"/>';
    x += '<rect x="-600" y="120" width="1580" height="7" fill="#a56f3c"/><rect x="-600" y="143" width="1580" height="700" fill="#63b952"/>';
    for (let i = 0; i < 70; i++) { const a = (i * 97) % 900 - 260, b = 156 + (i * 53) % 210; x += L('M' + a + ' ' + b + 'l4 -8l4 8', '#4c9d3e', 2.2); }
    x += '<ellipse cx="187" cy="' + (Y + 42) + '" rx="58" ry="20" fill="#6b4423"/><ellipse cx="187" cy="' + (Y + 39) + '" rx="50" ry="15" fill="#8a5a30"/><ellipse cx="170" cy="' + (Y + 36) + '" rx="13" ry="4" fill="#a9743f"/><ellipse cx="210" cy="' + (Y + 42) + '" rx="10" ry="3.5" fill="#a9743f"/>';
    let back = '', front = '';
    [0, 1].forEach(t => {
      const d = (t === 0) !== flip ? 1 : -1;
      s.players.map((p, i) => i).filter(i => s.team[i] === t).forEach((i, k) => { const g = puller(s.players[i], i, 187 - d * (84 + k * 50), Y - k * 7, d); if (k) back += g; else front += g; });
    });
    const yR = Y - 21;
    x += '<g class="cd-pull">' + back + front + L('M-60 ' + yR + 'Q187 ' + (yR + 8) + ' 434 ' + yR, '#8f5f2c', 9) + '<path d="M-60 ' + yR + 'Q187 ' + (yR + 8) + ' 434 ' + yR + '" fill="none" stroke="#d9a662" stroke-width="6" stroke-dasharray="7 6"/>' +
      '<rect x="183" y="' + (yR - 6) + '" width="8" height="34" rx="3" fill="#ff4d6d"/><path d="M187 ' + (yR + 2) + 'l-16 -10v20ZM187 ' + (yR + 2) + 'l16 -10v20Z" fill="#ff4d6d"/></g>';
    return x;
  }
})();
