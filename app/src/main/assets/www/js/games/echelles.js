/* Serpents et échelles — 1 à 4 joueurs */
'use strict';
(function () {
  const LADDERS = { 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
  const SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };
  const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const SNAKE_COL = ['#2ec4b6', '#9b5de5', '#f15bb5', '#00bbf9', '#fb5607', '#8ac926', '#ff006e', '#3a86ff', '#ffbe0b', '#06d6a0'];

  function xy(n) {
    const r = Math.floor((n - 1) / 10); let c = (n - 1) % 10;
    if (r % 2 === 1) c = 9 - c;
    return [c, 9 - r];
  }

  function nextTurn(s) { s.turn = (s.turn + 1) % s.players.length; s.phase = 'roll'; }

  registerGame({
    id: 'echelles', name: 'Serpents & échelles', emoji: '🪜', color: '#fb5607',
    tag: 'Grimpe… et gare aux serpents !', seats: { min: 2, max: 4 },
    options: [
      { key: 'six', label: '6 = rejouer', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'exact', label: 'Arrivée', choices: [['1', 'Pile sur 100'], ['0', 'Dépasser OK']], def: '1' },
    ],
    rules: '<p>Lance le dé 🎲 et avance ton pion du nombre de cases.</p><p>Tu arrives au pied d\'une <b>échelle</b> 🪜 ? Tu montes ! Sur la tête d\'un <b>serpent</b> 🐍 ? Tu redescends jusqu\'à sa queue…</p><p>Le premier sur la case <b>100</b> gagne. En mode « pile sur 100 », si le dé est trop fort tu recules du surplus.</p>',
    init(players, o) {
      return { players, pos: players.map(() => 0), turn: 0, phase: 'roll', dice: 0, rolls: 0, steps: [], nextAt: 0, six: o.six !== '0', exact: o.exact !== '0', jump: null, over: false };
    },
    waiting: s => s.phase === 'roll' ? [s.turn] : [],
    botDelay: 800,
    act(s, p, a, now) {
      if (s.over || p !== s.turn || s.phase !== 'roll' || !a || !a.roll) return false;
      const d = 1 + U.rnd(6);
      s.dice = d; s.rolls++; s.jump = null;
      // rebond : on avance puis on recule
      const fixed = []; let cur = s.pos[p], dir = 1;
      for (let k = 0; k < d; k++) {
        if (cur === 100 && s.exact) dir = -1;
        if (cur === 100 && !s.exact) break;
        cur += dir; fixed.push(cur);
      }
      // le dé roule d'abord ; le pion ne part qu'une fois le dé arrêté
      s.steps = fixed; s.phase = 'rolling'; s.rollEnd = now + 1000;
      fx(s, 'dice');
      return true;
    },
    tick(s, now) {
      if (s.phase === 'rolling') { if (now < s.rollEnd) return false; s.phase = 'moving'; s.nextAt = now + 600; s.landed = s.rolls; return true; }
      if (s.phase !== 'moving' || now < s.nextAt) return false;
      const p = s.turn;
      if (s.steps.length) { s.pos[p] = s.steps.shift(); s.nextAt = now + 230; fx(s, 'move'); return true; }
      const here = s.pos[p];
      if (!s.jump && (LADDERS[here] || SNAKES[here])) {
        const to = LADDERS[here] || SNAKES[here];
        s.jump = { p, from: here, to, up: !!LADDERS[here] };
        s.pos[p] = to; s.nextAt = now + 700; fx(s, LADDERS[here] ? 'up' : 'down');
        return true;
      }
      if (here === 100) { s.over = true; s.winners = [p]; s.phase = 'done'; return true; }
      if (s.six && s.dice === 6) s.phase = 'roll'; else nextTurn(s);
      return true;
    },
    bot() { return { roll: 1 }; },
    score: (s, p) => s.pos[p] || '–',
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'rolling') return U.esc(s.players[s.turn].avatar + ' ' + s.players[s.turn].name) + ' lance le dé…';
      if (s.phase === 'moving') {
        const pl = s.players[s.turn];
        let t = U.esc(pl.avatar + ' ' + pl.name) + ' a fait <b class="dice-txt">' + DICE[s.dice] + ' ' + s.dice + '</b>';
        if (s.jump) t += s.jump.up ? ' · 🪜 <b>Échelle !</b>' : ' · 🐍 <b>Serpent !</b>';
        return t;
      }
      return turnStatus(s, v, s.rolls && s.dice === 6 && s.six ? '· 🎲 6 : rejoue !' : '');
    },
    render(root, s, v) {
      root.innerHTML = '';
      const C = 50, svg = U.svg('svg', { viewBox: '0 0 500 500', class: 'se-svg' });
      const pal = ['#fff3d6', '#ffe0b2', '#d8f3dc', '#cdeefd'];
      for (let n = 1; n <= 100; n++) {
        const [c, r] = xy(n);
        svg.append(U.svg('rect', { x: c * C, y: r * C, width: C, height: C, fill: pal[(c + r) % 2 + (Math.floor((n - 1) / 10) % 2) * 2] }));
        const t = U.svg('text', { x: c * C + 4, y: r * C + 13, 'font-size': 11, fill: '#6b5b4b', 'font-weight': 700 }); t.textContent = n; svg.append(t);
      }
      const ctr = n => { const [c, r] = xy(n); return [c * C + C / 2, r * C + C / 2]; };
      // échelles
      Object.entries(LADDERS).forEach(([a, b]) => {
        const [x1, y1] = ctr(+a), [x2, y2] = ctr(+b);
        const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L * 9, ny = dx / L * 9;
        const g = U.svg('g', { class: 'se-ladder' });
        g.append(U.svg('line', { x1: x1 + nx, y1: y1 + ny, x2: x2 + nx, y2: y2 + ny, stroke: '#8d5524', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        g.append(U.svg('line', { x1: x1 - nx, y1: y1 - ny, x2: x2 - nx, y2: y2 - ny, stroke: '#8d5524', 'stroke-width': 4, 'stroke-linecap': 'round' }));
        const rungs = Math.max(2, Math.round(L / 16));
        for (let k = 1; k < rungs; k++) { const t = k / rungs; g.append(U.svg('line', { x1: x1 + dx * t + nx, y1: y1 + dy * t + ny, x2: x1 + dx * t - nx, y2: y1 + dy * t - ny, stroke: '#c68642', 'stroke-width': 3 })); }
        svg.append(g);
      });
      // serpents
      Object.entries(SNAKES).forEach(([a, b], k) => {
        const [x1, y1] = ctr(+a), [x2, y2] = ctr(+b);
        const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
        const waves = Math.max(2, Math.round(L / 45)); let d = `M ${x1} ${y1}`;
        for (let w = 1; w <= waves; w++) {
          const t0 = (w - 0.5) / waves, t1 = w / waves, amp = (w % 2 ? 1 : -1) * 16;
          d += ` Q ${x1 + dx * t0 + nx * amp} ${y1 + dy * t0 + ny * amp} ${x1 + dx * t1} ${y1 + dy * t1}`;
        }
        const col = SNAKE_COL[k % SNAKE_COL.length];
        svg.append(U.svg('path', { d, stroke: '#00000040', 'stroke-width': 11, fill: 'none', 'stroke-linecap': 'round', transform: 'translate(1.5,2)' }));
        svg.append(U.svg('path', { d, stroke: col, 'stroke-width': 9, fill: 'none', 'stroke-linecap': 'round' }));
        svg.append(U.svg('path', { d, stroke: '#ffffff80', 'stroke-width': 2, fill: 'none', 'stroke-dasharray': '3 7' }));
        svg.append(U.svg('circle', { cx: x1, cy: y1, r: 9, fill: col, stroke: '#0003', 'stroke-width': 1.5 }));
        svg.append(U.svg('circle', { cx: x1 - 3, cy: y1 - 2, r: 2, fill: '#000' }));
        svg.append(U.svg('circle', { cx: x1 + 3, cy: y1 - 2, r: 2, fill: '#000' }));
      });
      // pions
      const byCell = {};
      s.players.forEach((pl, i) => { const n = s.pos[i]; if (n > 0) (byCell[n] = byCell[n] || []).push(i); });
      Object.entries(byCell).forEach(([n, list]) => {
        const [cx, cy] = ctr(+n);
        list.forEach((i, k) => {
          const off = list.length > 1 ? [[-10, -8], [10, -8], [-10, 10], [10, 10]][k] : [0, 2];
          const g = U.svg('g', { class: 'se-tok' + (i === s.turn ? ' cur' : '') });
          g.append(U.svg('circle', { cx: cx + off[0], cy: cy + off[1], r: list.length > 1 ? 11 : 15, fill: s.players[i].color, stroke: '#fff', 'stroke-width': 3 }));
          const t = U.svg('text', { x: cx + off[0], y: cy + off[1] + 1, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': list.length > 1 ? 12 : 17 }); t.textContent = s.players[i].avatar;
          g.append(t); svg.append(g);
        });
      });
      root.append(U.h('div.se-wrap', null, svg));
      // départ + dé
      const start = s.players.map((pl, i) => s.pos[i] === 0 ? U.h('span.se-start', { style: { background: pl.color } }, pl.avatar) : null).filter(Boolean);
      const my = canPlay(s, v, s.turn) && s.phase === 'roll';
      const rolling = s.phase === 'rolling';
      const dv = U.h('span.dv', null, rolling ? DICE[1 + U.rnd(6)] : s.dice ? DICE[s.dice] : '🎲');
      const diceBtn = U.h('button.se-dice' + (my ? '.go' : ''), { disabled: !my, onclick: () => v.send(s.turn, { roll: 1 }) },
        dv, U.h('span.dl', null, my ? 'Lancer le dé !' : rolling ? 'Le dé roule…' : (s.phase === 'moving' ? 'Avance de ' + s.dice : 'Attends ton tour')));
      clearInterval(root._diceT);
      if (rolling) {
        diceBtn.classList.add('roll');
        let last = 0;
        root._diceT = setInterval(() => { if (!dv.isConnected) return clearInterval(root._diceT); let f; do f = 1 + U.rnd(6); while (f === last); last = f; dv.textContent = DICE[f]; }, 90);
      } else if (s.phase === 'moving' && root._landed !== s.landed) { root._landed = s.landed; diceBtn.classList.add('land'); }
      root.append(U.h('div.se-bar', null, start.length ? U.h('div.se-starts', null, U.h('small', null, 'Départ'), start) : U.h('span'), diceBtn));
    },
  });
})();
