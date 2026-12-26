/* Petits chevaux — 2 à 4 joueurs */
'use strict';
(function () {
  // Parcours de 52 cases sur un plateau en croix 15×15 (sens des aiguilles d'une montre)
  const TRACK = [];
  (function () {
    const add = (pts) => pts.forEach(p => TRACK.push(p));
    add([0, 1, 2, 3, 4, 5].map(x => [x, 6]));
    add([5, 4, 3, 2, 1, 0].map(y => [6, y]));
    add([[7, 0]]);
    add([0, 1, 2, 3, 4, 5].map(y => [8, y]));
    add([9, 10, 11, 12, 13, 14].map(x => [x, 6]));
    add([[14, 7]]);
    add([14, 13, 12, 11, 10, 9].map(x => [x, 8]));
    add([9, 10, 11, 12, 13, 14].map(y => [8, y]));
    add([[7, 14]]);
    add([14, 13, 12, 11, 10, 9].map(y => [6, y]));
    add([5, 4, 3, 2, 1, 0].map(x => [x, 8]));
    add([[0, 7]]);
  })();
  // 4 camps : gauche, haut, droite, bas
  const SIDES = [
    { start: 1, home: [1, 2, 3, 4, 5].map(x => [x, 7]), stable: [0, 0] },
    { start: 14, home: [1, 2, 3, 4, 5].map(y => [7, y]), stable: [9, 0] },
    { start: 27, home: [13, 12, 11, 10, 9].map(x => [x, 7]), stable: [9, 9] },
    { start: 40, home: [13, 12, 11, 10, 9].map(y => [7, y]), stable: [0, 9] },
  ];
  const SEATS = { 1: [0], 2: [0, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3] };
  const LAST_TRACK = 50, FINISH = 56; // r : -1 écurie, 0..50 parcours, 51..55 couloir, 56 arrivée
  const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

  const abs = (s, p, r) => (SIDES[s.side[p]].start + r) % 52;
  function cellOf(s, p, r) {
    if (r < 0) return null;
    if (r <= LAST_TRACK) return TRACK[abs(s, p, r)];
    if (r < FINISH) return SIDES[s.side[p]].home[r - LAST_TRACK - 1];
    return [7, 7];
  }
  function moves(s, p, d) {
    const res = [];
    s.horses[p].forEach((r, h) => {
      let to;
      if (r < 0) { if (d !== 6) return; to = 0; }
      else { if (r >= FINISH) return; to = r + d; if (to > FINISH) return; }
      // pas deux chevaux du même joueur sur la même case (sauf arrivée)
      if (to < FINISH && s.horses[p].some((o, k) => k !== h && o === to)) return;
      res.push({ h, from: r, to });
    });
    return res;
  }
  function victimAt(s, p, to) {
    if (to > LAST_TRACK || to < 0) return null;
    const a = abs(s, p, to);
    for (let q = 0; q < s.players.length; q++) {
      if (q === p) continue;
      const k = s.horses[q].findIndex(r => r >= 0 && r <= LAST_TRACK && abs(s, q, r) === a);
      if (k >= 0) return [q, k];
    }
    return null;
  }
  function endMove(s, now) {
    const p = s.turn;
    const done = s.horses[p].filter(r => r === FINISH).length;
    if (done >= s.need) { s.over = true; s.winners = [p]; return; }
    s.phase = 'roll';
    if (s.dice !== 6) s.turn = (s.turn + 1) % s.players.length;
    s.pendingAt = 0; void now;
  }

  registerGame({
    id: 'chevaux', name: 'Petits chevaux', emoji: '🐴', color: '#8ac926',
    tag: 'La course en famille', seats: { min: 2, max: 4 },
    options: [{ key: 'need', label: 'Chevaux à ramener', choices: [['1', '1'], ['2', '2'], ['4', '4']], def: '2' }],
    rules: '<p>Touche le dé 🎲, <b>secoue</b> ton téléphone 📱, ou <b>attrape-le et lance-le</b> vers le plateau. Il faut un <b>6</b> pour sortir un cheval de l\'écurie. Un 6 permet aussi de <b>rejouer</b>.</p><p>Fais le tour du plateau puis monte dans ton couloir de couleur jusqu\'au centre (il faut le <b>chiffre exact</b>).</p><p>Si tu t\'arrêtes sur un cheval adverse, il <b>retourne à son écurie</b> !</p><p>Le premier qui ramène le nombre de chevaux choisi au centre gagne.</p>',
    init(players, o) {
      const np = players.length;
      return { players, side: SEATS[np], horses: players.map(() => [-1, -1, -1, -1]), need: +o.need || 2, turn: 0, phase: 'roll', dice: 0, opts: [], steps: [], anim: null, nextAt: 0, pendingAt: 0, msg: '', over: false };
    },
    waiting: s => (s.phase === 'roll' || s.phase === 'choose') ? [s.turn] : [],
    botDelay: 700,
    score: (s, p) => s.horses[p].filter(r => r === FINISH).length + '/' + s.need + '🏁',
    act(s, p, a, now) {
      if (s.over || p !== s.turn || !a) return false;
      if (s.phase === 'roll' && a.roll) {
        s.dice = 1 + U.rnd(6); fx(s, 'dice');
        s.rollNo = (s.rollNo || 0) + 1; s.msg = '';
        s.phase = 'rolling'; s.fl = Dice.vec(a.v); s.rollEnd = now + 1450;      // le dé roule avant qu'on joue
        return true;
      }
      if ((s.phase === 'choose' || (s.phase === 'roll' && a.auto)) && a.h != null) {
        const m = s.opts.find(x => x.h === a.h);
        if (!m) return false;
        s.phase = 'anim';
        s.anim = { h: m.h };
        s.steps = m.from < 0 ? [0] : U.range(m.to - m.from).map(k => m.from + k + 1);
        s.nextAt = now + 250;
        return true;
      }
      return false;
    },
    tick(s, now) {
      if (s.phase === 'rolling') {
        if (now < s.rollEnd) return false;
        const p = s.turn;
        s.opts = moves(s, p, s.dice);
        if (!s.opts.length) { s.phase = 'none'; s.pendingAt = now + 1200; s.msg = 'Aucun cheval ne peut bouger'; }
        else if (s.opts.length === 1 || new Set(s.opts.map(m => m.from)).size === 1) { s.phase = 'roll'; this.act(s, p, { h: s.opts[0].h, auto: 1 }, now); }
        else s.phase = 'choose';
        return true;
      }
      if (s.phase === 'none' && now >= s.pendingAt) { endMove(s, now); return true; }
      if (s.phase !== 'anim' || now < s.nextAt) return false;
      const p = s.turn, h = s.anim.h;
      if (s.steps.length) { s.horses[p][h] = s.steps.shift(); s.nextAt = now + 200; fx(s, 'move'); return true; }
      const r = s.horses[p][h];
      const v = victimAt(s, p, r);
      if (v) { s.horses[v[0]][v[1]] = -1; s.msg = '💥 ' + s.players[p].name + ' renvoie un cheval de ' + s.players[v[0]].name + ' à l\'écurie !'; fx(s, 'boom'); }
      if (r === FINISH) { s.msg = '🏁 Un cheval de ' + s.players[p].name + ' est arrivé !'; fx(s, 'crown'); }
      s.anim = null;
      endMove(s, now);
      return true;
    },
    bot(s, p) {
      if (s.phase === 'roll') return { roll: 1 };
      let best = s.opts[0], bs = -1e9;
      for (const m of s.opts) {
        let sc = m.to;
        if (m.to === FINISH) sc += 200;
        if (m.from < 0) sc += 80;
        if (victimAt(s, p, m.to)) sc += 120;
        if (m.to > LAST_TRACK) sc += 60;
        // danger : adversaire juste derrière
        if (m.to <= LAST_TRACK) {
          const a = abs(s, p, m.to);
          for (let q = 0; q < s.players.length; q++) if (q !== p) s.horses[q].forEach(r => {
            if (r >= 0 && r <= LAST_TRACK) { const d = (a - abs(s, q, r) + 52) % 52; if (d >= 1 && d <= 6) sc -= 40; }
          });
        }
        sc += Math.random() * 5;
        if (sc > bs) { bs = sc; best = m; }
      }
      return { h: best.h };
    },
    status(s, v) {
      if (s.over) return '';
      const pl = s.players[s.turn];
      if (s.phase === 'choose' && canPlay(s, v, s.turn)) return (s.msg ? U.esc(s.msg) + '<br>' : '') + '🎲 ' + s.dice + ' : <b>touche le cheval à déplacer</b>';
      if (s.phase === 'rolling') return U.esc(pl.avatar + ' ' + pl.name) + ' lance le dé…';
      if (s.phase === 'anim' || s.phase === 'none' || s.phase === 'choose') return U.esc(pl.avatar + ' ' + pl.name) + ' a fait <b class="dice-txt">' + DICE[s.dice] + ' ' + s.dice + '</b>' + (s.msg ? ' · ' + U.esc(s.msg) : '');
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v, s.dice === 6 ? '· 🎲 6 : rejoue !' : '');
    },
    render(root, s, v) {
      const key = s.gameNo + '|' + s.players.map(p => p.color + p.avatar).join();
      if (root._key !== key) build(root, s, key);
      const my = canPlay(s, v, s.turn) && s.phase === 'choose', movable = my ? s.opts.map(m => m.h) : [];
      // cases d'arrivée possibles, pour choisir en connaissance de cause
      root._hint.innerHTML = my ? s.opts.map(m => {
        const c = spot(s, s.turn, m.h, m.to), hit = victimAt(s, s.turn, m.to), col = s.players[s.turn].color;
        return '<g class="ch-goal"><circle cx="' + c.x + '" cy="' + (c.y - 8) + '" r="19" fill="' + col + '" fill-opacity=".35" stroke="#fff" stroke-width="7"/><circle cx="' + c.x + '" cy="' + (c.y - 8) + '" r="19" fill="none" stroke="' + col + '" stroke-width="4" stroke-dasharray="9 6"/>' + (hit ? Decor.emoji(c.x, c.y + 1, 24, '💥') : m.to === FINISH ? Decor.emoji(c.x, c.y + 1, 24, '🏁') : '') + '</g>';
      }).join('') : '';
      const list = [];
      s.players.forEach((pl, p) => s.horses[p].forEach((r, h) => { const H = root._h[p][h], c = spot(s, p, h, r); list.push({ H, c, r, p, h }); }));
      // les chevaux du bas passent devant ceux du haut ; on ne touche à l'ordre que s'il change (sinon les mouvements s'interrompent)
      const order = list.slice().sort((a, b) => a.c.y - b.c.y || a.c.x - b.c.x), sig = order.map(o => o.p * 4 + o.h).join();
      if (root._sig !== sig) { root._sig = sig; order.forEach(o => root._layer.append(o.H.el)); void root._layer.getBoundingClientRect(); }
      list.forEach(({ H, c, r, p, h }) => {
        const moved = H.r !== r, first = H.r == null, dx = first ? 0 : c.x - H.x;
        if (moved && !first) {
          const back = r < 0;
          H.el.classList.toggle('fly', back);
          if (back) { poof(root, H.x, H.y - 20); setTimeout(() => H.el.classList.remove('fly'), 900); }
          else { H.k = !H.k; H.in.classList.toggle('ha', H.k); H.in.classList.toggle('hb', !H.k); }
          if (r === FINISH) stars(root, c.x, c.y - 24, s.players[p].color);
        }
        if (r < 0 || first) H.f = SIDES[s.side[p]].stable[0] ? -1 : 1; else if (Math.abs(dx) > 4) H.f = dx < 0 ? -1 : 1;
        H.r = r; H.x = c.x; H.y = c.y;
        H.el.style.transform = 'translate(' + c.x.toFixed(1) + 'px,' + c.y.toFixed(1) + 'px)';
        H.sz.setAttribute('transform', 'scale(' + (c.k * H.f).toFixed(3) + ' ' + c.k + ')');
        const can = p === s.turn && movable.includes(h);
        H.el.classList.toggle('can', can); H.el.classList.toggle('idle', r < 0); H.el.classList.toggle('run', !!(s.anim && s.turn === p && s.anim.h === h));
        H.el.onclick = can ? () => v.send(s.turn, { h }) : null;
      });
      const myRoll = canPlay(s, v, s.turn) && s.phase === 'roll', pl = s.players[s.turn];
      const r = s.phase === 'rolling';
      Dice.board(root, root._wrap, { rolling: r, n: s.rollNo, face: s.dice, player: pl, v: s.fl });
      root._bar.innerHTML = '';
      const btn = U.h('button.ch-dice' + (myRoll ? '.go' : ''), { disabled: !myRoll, style: { '--pc': pl.color }, onclick: () => v.send(s.turn, { roll: 1 }) },
        U.h('span.ch-die' + (r ? '.off' : ''), null, makeDie(s.phase === 'roll' ? 1 : s.dice || 1, false, pl)),
        U.h('span.dl', null, myRoll ? 'Lance le dé !' : r ? 'Le dé roule…' : s.phase === 'choose' && canPlay(s, v, s.turn) ? 'Choisis un cheval' : 'Au tour de ' + pl.name));
      if (s.phase === 'roll') Motion.shake(btn, s, v);
      root._bar.append(Dice.grab(btn, a => v.send(s.turn, a)));
    },
  });

  // ---------- dessin ----------
  const C = 40;
  const mix = (c, k) => { const n = parseInt(c.slice(1), 16), t = k < 0 ? 0 : 255, a = Math.abs(k); return '#' + [16, 8, 0].map(b => Math.round(((n >> b) & 255) * (1 - a) + t * a).toString(16).padStart(2, '0')).join(''); };
  // position au sol (sabots) et taille d'un cheval
  function spot(s, p, h, r) {
    const sd = SIDES[s.side[p]];
    if (r < 0) return { x: (sd.stable[0] + 1.55 + (h % 2) * 2.9) * C, y: (sd.stable[1] + 4.15 + ((h / 2) | 0) * 1.4) * C, k: .7 };
    if (r >= FINISH) {      // arrivé : dans le quart du centre à sa couleur
      const n = s.horses[p].slice(0, h).filter(x => x >= FINISH).length, d = [[-1, 0], [0, -1], [1, 0], [0, 1]][s.side[p]], o = (n - .5) * 22;
      return { x: 300 + d[0] * 44 + (d[1] ? o : 0), y: 316 + d[1] * 40 + (d[0] ? o : 0), k: .56 };
    }
    const c = cellOf(s, p, r); return { x: (c[0] + .5) * C, y: (c[1] + .8) * C, k: .74 };
  }
  // cheval vu de profil, tourné vers la droite, sabots en (0,0), avatar du joueur en jockey
  function horseSvg(p) {
    const c = p.color, d = mix(c, -.42), l = mix(c, .55), L = Decor.line;
    const sil = 'M-22 -30Q-20 -40 0 -39L10 -40L18 -60Q24 -68 32 -62L43 -52Q44 -44 36 -44L29 -45L25 -24Q20 -14 0 -14Q-20 -14 -22 -30Z';
    const leg = (x, x2, col) => '<path d="M' + x + ' -20L' + x2 + ' -3" stroke="' + col + '" stroke-width="7.5" stroke-linecap="round"/><path d="M' + x2 + ' -4v3" stroke="#3b2414" stroke-width="7.5" stroke-linecap="round"/>';
    return '<path d="' + sil + '" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round"/>' +
      '<g class="ch-l1">' + leg(-15, -18, d) + leg(18, 21, d) + '</g>' + L('M-20 -31Q-34 -30 -31 -10', d, 8) +
      '<path d="' + sil + '" fill="' + c + '" stroke="' + d + '" stroke-width="2.4" stroke-linejoin="round"/><ellipse cx="0" cy="-19" rx="16" ry="4" fill="#0000001c"/>' +
      '<g class="ch-l2">' + leg(-9, -8, c) + leg(12, 12, c) + '</g>' +
      L('M19 -62Q9 -56 8 -41', d, 8) + '<path d="M21 -63L22 -74L29 -65Z" fill="' + c + '" stroke="' + d + '" stroke-width="2"/><ellipse cx="38" cy="-49" rx="6.5" ry="5.5" fill="' + l + '"/><circle cx="40" cy="-50" r="1.3" fill="#3b2414"/><circle cx="29" cy="-57" r="3.6" fill="#fff"/><circle cx="30" cy="-57" r="2" fill="#1d1d24"/>' +
      '<g class="ch-jk"><path d="M-15 -40H7V-29Q-4 -24 -15 -29Z" fill="#fff" stroke="' + d + '" stroke-width="1.6"/><path d="M-15 -35H7" stroke="' + c + '" stroke-width="3"/><rect x="-12" y="-56" width="16" height="20" rx="7" fill="#fff" stroke="' + d + '" stroke-width="1.6"/>' + L('M2 -47L13 -44', '#fff', 5) + Decor.emoji(-4, -54, 31, p.avatar) + '</g>';
  }
  const tree = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><ellipse cy="2" rx="20" ry="6" fill="#0002"/><rect x="-4" y="-18" width="8" height="20" rx="3" fill="#8a5a30"/><circle cx="-11" cy="-26" r="13" fill="#3f8f3b"/><circle cx="11" cy="-26" r="13" fill="#3f8f3b"/><circle cy="-37" r="15" fill="#4fa648"/><circle cx="-5" cy="-41" r="5" fill="#7cc56b"/></g>';
  const hay = (x, y) => '<g transform="translate(' + x + ' ' + y + ')"><ellipse cy="9" rx="17" ry="4" fill="#0002"/><rect x="-15" y="-9" width="30" height="18" rx="5" fill="#f0c04a" stroke="#c08a1e" stroke-width="1.6"/><path d="M-6 -9v18M6 -9v18" stroke="#b3482f" stroke-width="2"/></g>';
  const flower = (x, y, c) => '<g transform="translate(' + x + ' ' + y + ')" fill="' + c + '"><circle cx="-3" r="2.6"/><circle cx="3" r="2.6"/><circle cy="-3" r="2.6"/><circle cy="3" r="2.6"/><circle r="2" fill="#ffd447"/></g>';
  function fence(x1, y1, x2, y2) {
    const n = Math.round(Math.hypot(x2 - x1, y2 - y1) / 32), hz = y1 === y2; let o = '';
    o += hz ? '<path d="M' + x1 + ' ' + (y1 - 10) + 'H' + x2 + 'M' + x1 + ' ' + (y1 - 4) + 'H' + x2 + '" stroke="#fff" stroke-width="3"/>' : '<path d="M' + x1 + ' ' + (y1 - 8) + 'V' + (y2 - 6) + '" stroke="#fff" stroke-width="3.4"/>';
    for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; o += '<path d="M' + x.toFixed(1) + ' ' + y.toFixed(1) + 'v-15" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M' + (x + 1.6).toFixed(1) + ' ' + y.toFixed(1) + 'v-14" stroke="#cdd8cf" stroke-width="1.6"/>'; }
    return o;
  }
  function stableSvg(pl, x, y) {       // écurie au toit coloré, enseigne à l'avatar, enclos devant
    const c = pl.color, d = mix(c, -.35);
    let o = '<g transform="translate(' + x + ' ' + y + ')"><rect x="6" y="6" width="228" height="228" rx="20" fill="' + mix(c, .55) + '"/><rect x="13" y="96" width="214" height="131" rx="14" fill="#a9dc7f"/><rect x="13" y="96" width="214" height="20" fill="#0000000f"/>';
    o += '<ellipse cx="120" cy="107" rx="72" ry="7" fill="#0002"/><rect x="62" y="48" width="116" height="58" fill="#c1583b"/>' + [76, 90, 150, 164].map(q => '<path d="M' + q + ' 50v56" stroke="#9c4029" stroke-width="2"/>').join('') +
      '<rect x="97" y="64" width="46" height="42" rx="3" fill="#5a2416" stroke="#fff" stroke-width="4"/><path d="M99 66L141 104M141 66L99 104" stroke="#ffffff30" stroke-width="4"/><rect x="69" y="66" width="18" height="17" rx="3" fill="#ffe9a8" stroke="#fff" stroke-width="3"/><rect x="153" y="66" width="18" height="17" rx="3" fill="#ffe9a8" stroke="#fff" stroke-width="3"/>' +
      '<path d="M48 54L78 14H162L192 54Z" fill="' + c + '" stroke="' + d + '" stroke-width="4" stroke-linejoin="round"/><path d="M60 42H180M69 30H171" stroke="' + d + '" stroke-width="2" opacity=".5"/><circle cx="120" cy="35" r="19" fill="#fff" stroke="' + d + '" stroke-width="3"/>' + Decor.emoji(120, 45, 27, pl.avatar);
    return o + hay(33, 88) + hay(207, 88) + flower(24, 216, '#fff') + flower(216, 130, '#fff') + flower(120, 178, '#ffb3c7') + fence(20, 230, 220, 230) + '</g>';
  }
  function meadowSvg(x, y, k) {        // coin sans joueur : prairie, mare ou moutons
    let o = '<g transform="translate(' + x + ' ' + y + ')"><rect x="6" y="6" width="228" height="228" rx="20" fill="#93cf6b"/>' + tree(46, 70, 1.2) + tree(196, 76, 1) + tree(204, 208, 1.15);
    o += k % 2 ? '<ellipse cx="110" cy="146" rx="66" ry="36" fill="#d9c08a"/><ellipse cx="110" cy="144" rx="58" ry="30" fill="#5fb3ec"/><path d="M76 138q10 -6 20 0M116 156q10 -6 20 0" stroke="#fff" stroke-width="2.5" fill="none" opacity=".7"/><g class="ch-duck">' + Decor.emoji(110, 150, 30, '🦆') + '</g>' : hay(60, 190) + Decor.emoji(88, 140, 38, '🐑') + Decor.emoji(140, 180, 34, '🐑') + Decor.emoji(134, 116, 26, '🐑');
    return o + flower(30, 130, '#fff') + flower(180, 130, '#ffb3c7') + flower(120, 50, '#fff') + '</g>';
  }
  function boardSvg(s) {
    const who = {}; s.side.forEach((sd, p) => who[sd] = s.players[p]);
    let o = '<rect width="600" height="600" fill="#7fc25a"/>';
    SIDES.forEach((sd, k) => { const x = sd.stable[0] * C, y = sd.stable[1] * C; o += who[k] ? stableSvg(who[k], x, y) : meadowSvg(x, y, k); });
    o += '<path d="M0 236H236V0H364V236H600V364H364V600H236V364H0Z" fill="#b98548"/><path d="M0 240H240V0H360V240H600V360H360V600H240V360H0Z" fill="#d3a565"/>';
    const tile = (x, y, f, e) => '<rect x="' + (x * C + 2) + '" y="' + (y * C + 4) + '" width="36" height="35" rx="8" fill="' + e + '"/><rect x="' + (x * C + 2) + '" y="' + (y * C + 1.5) + '" width="36" height="34" rx="8" fill="' + f + '"/>';
    TRACK.forEach(([x, y], i) => {
      const k = SIDES.findIndex(sd => sd.start === i), pl = who[k];
      if (pl) o += tile(x, y, pl.color, mix(pl.color, -.4)) + '<path transform="translate(' + (x * C + 20) + ' ' + (y * C + 18) + ')" d="M-7 9L-9 0A9.500 9.500 0 1 1 9 0L7 9" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>';     // départ : fer à cheval
      else o += tile(x, y, i % 2 ? '#fdf0d0' : '#f6e2b6', '#c9a468');
    });
    const ARR = ['M-5 -8L5 0L-5 8', 'M-8 -5L0 5L8 -5', 'M5 -8L-5 0L5 8', 'M-8 5L0 -5L8 5'];
    SIDES.forEach((sd, k) => sd.home.forEach(([x, y]) => {
      const pl = who[k];
      o += pl ? tile(x, y, mix(pl.color, .12), mix(pl.color, -.4)) + '<path transform="translate(' + (x * C + 20) + ' ' + (y * C + 18) + ')" d="' + ARR[k] + '" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>' : tile(x, y, '#e2c48d', '#bf955a');
    }));
    // centre : rond du vainqueur, un quart par couleur, coupe au milieu
    const tri = ['240,240 240,360 300,300', '240,240 360,240 300,300', '360,240 360,360 300,300', '240,360 360,360 300,300'];
    tri.forEach((t, k) => { o += '<polygon points="' + t + '" fill="' + (who[k] ? who[k].color : '#93cf6b') + '" stroke="#fff" stroke-width="4" stroke-linejoin="round"/>'; });
    o += '<rect x="240" y="240" width="120" height="120" rx="6" fill="none" stroke="#fff" stroke-width="5"/><circle cx="300" cy="300" r="25" fill="#fff"/><circle cx="300" cy="300" r="21" fill="#ffd447"/>' + Decor.emoji(300, 311, 30, '🏆');
    return o.replace(/9\.500/g, '9.5');
  }
  function build(root, s, key) {
    root._key = key; root._sig = null; root.innerHTML = '';
    const svg = Decor.svg('0 0 600 600', '<g>' + boardSvg(s) + '</g><g></g><g></g><g></g>', 'ch-svg');
    [, root._hint, root._layer, root._fx] = [...svg.children];
    root._h = s.players.map(p => U.range(4).map(() => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'ch-horse');
      g.innerHTML = '<ellipse class="ch-sh" rx="24" ry="7" fill="#0004"/><g class="ch-in"><g>' + horseSvg(p) + '</g></g><circle class="ch-hit" cy="-26" r="36" fill="transparent"/>';
      return { el: g, in: g.children[1], sz: g.children[1].firstChild, r: null, f: 1 };
    }));
    root.append(root._wrap = U.h('div.ch-wrap', null, svg), root._bar = U.h('div.ch-bar'));
  }
  function temp(root, html, ms) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.innerHTML = html; root._fx.append(g); setTimeout(() => g.remove(), ms); }
  function poof(root, x, y) { temp(root, '<g class="ch-poof" style="transform-origin:' + x + 'px ' + y + 'px">' + Decor.emoji(x, y + 18, 58, '💥') + '</g>', 800); }
  function stars(root, x, y, c) {
    temp(root, U.range(14).map(k => { const a = k * Math.PI / 7, d = 60 + (k % 3) * 26; return '<circle class="ch-star" cx="' + x + '" cy="' + y + '" r="' + (5 + k % 3 * 2) + '" fill="' + (k % 2 ? c : '#ffd447') + '" stroke="#fff" stroke-width="2" style="--dx:' + (Math.cos(a) * d).toFixed(0) + 'px;--dy:' + (Math.sin(a) * d).toFixed(0) + 'px"/>'; }).join(''), 1000);
  }
})();
