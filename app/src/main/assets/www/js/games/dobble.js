/* Dobble (Spot it) — 1 à 4 joueurs, rapidité */
'use strict';
(function () {
  const SYMS = ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🦉', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐢', '🐍', '🐙', '🦀', '🐠', '🐳', '🦈', '🐊',
    '🍎', '🍌', '🍇', '🍓', '🍒', '🍍', '🥕', '🌽', '🍄', '🌵', '🌻', '🌈', '⭐', '🌙', '☀️', '⚡', '❄️', '🔥', '🎈', '🎁', '⚽', '🚗', '🚀', '🔑', '👑'];
  // Plan projectif d'ordre 7 : 57 cartes de 8 symboles, 2 cartes ont toujours exactement 1 symbole commun
  function buildDeck() {
    const n = 7, cards = [];
    cards.push(U.range(n + 1));
    for (let i = 0; i < n; i++) { const c = [0]; for (let j = 0; j < n; j++) c.push(n + 1 + n * i + j); cards.push(c); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const c = [i + 1]; for (let k = 0; k < n; k++) c.push(n + 1 + n * k + ((i * k + j) % n)); cards.push(c);
    }
    return cards;
  }
  const DECK = buildDeck();
  const SPEED = { '1': [4500, 7500], '2': [2800, 4800], '3': [1600, 2900] };

  function hash(arr) { let h = 7; for (const v of arr) h = (h * 31 + v * 17) % 100003; return h; }

  function cardEl(card, opts) {
    const el = U.h('div.db-card' + (opts.cls ? '.' + opts.cls : ''));
    let h = hash(card);
    const rnd = () => { h = (h * 9301 + 49297) % 233280; return h / 233280; };
    const order = card.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const rot0 = rnd() * 360;
    order.forEach((sym, k) => {
      let x = 50, y = 50, size;
      if (k === 0) size = 20 + rnd() * 6;
      else {
        const ang = (rot0 + (k - 1) * 360 / 7) * Math.PI / 180, r = 31 + rnd() * 4;
        x = 50 + Math.cos(ang) * r; y = 50 + Math.sin(ang) * r; size = 13 + rnd() * 9;
      }
      const b = U.h('span.db-sym', { style: { left: x + '%', top: y + '%', fontSize: 'calc(var(--cs) * ' + (size / 100).toFixed(3) + ')', transform: 'translate(-50%,-50%) rotate(' + Math.round(rnd() * 360) + 'deg)' } }, SYMS[sym]);
      if (opts.hl === sym) b.classList.add('hl');
      if (opts.onTap) U.tap(b, () => opts.onTap(sym));
      el.append(b);
    });
    return el;
  }

  function resetBots(s, now) {
    s.botAt = s.players.map((p, i) => { const [a, b] = SPEED[lvRob(s, i)] || SPEED['2']; return p.bot ? now + a + Math.random() * (b - a) : 0; });
    s.tip = 0; s.tipAt = s.players.some((_, i) => lvMix(s, i, 1, 0, 0)) ? now + 3500 : 0;   // niveau facile : le bon symbole finit par briller
  }

  registerGame({
    id: 'dobble', name: 'Dobble', emoji: '👀', color: '#ffbe0b',
    tag: 'Trouve le symbole en commun', seats: { min: 1, max: 4 },
    options: [
      { key: 'len', label: 'Durée', choices: [['15', 'Courte'], ['30', 'Moyenne'], ['all', 'Paquet entier']], def: '30' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Lents'], ['2', 'Moyens'], ['3', 'Rapides']], def: '2' },
    ],
    rules: '<p>Entre ta carte et la carte du milieu, il y a <b>toujours un seul</b> symbole identique.</p><p>Trouve-le et touche-le <b>sur ta carte</b> le plus vite possible : tu gagnes la carte du milieu, ta carte devient la nouvelle carte du milieu.</p><p>Erreur = bloqué 1,5 s ! Seul, essaie de faire le meilleur temps.</p><p>Sur un seul téléphone à plusieurs, chacun a sa zone de jeu autour de l\'écran.</p>',
    init(players, o, now) {
      const deck = U.shuffle(DECK.map(c => c.slice()));
      const np = players.length;
      let len = o.len === 'all' ? deck.length - 1 - np : Math.min(+o.len || 30, deck.length - 1 - np);
      const hands = players.map(() => deck.pop());
      const center = deck.pop();
      const s = { players, deck: deck.slice(0, len - 1), center, hands, scores: players.map(() => 0), errors: players.map(() => 0), frozen: players.map(() => 0), lvl: o.lvl || '2', total: len, startAt: now + 3200, cd: 4, over: false, last: null, solo: np === 1 };
      resetBots(s, s.startAt);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || now < s.startAt || !a || a.sym == null) return false;
      if (s.frozen[p] > now) return false;
      const hand = s.hands[p];
      if (hand.includes(a.sym) && s.center.includes(a.sym)) {
        s.scores[p]++;
        s.last = { p, sym: a.sym, k: (s.last ? s.last.k : 0) + 1 };
        s.center = hand;
        fx(s, 'good');
        if (!s.deck.length) {
          s.over = true; s.endAt = now;
          const best = Math.max(...s.scores);
          s.winners = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
          if (s.solo) { s.winners = [0]; s.msg = '<b>' + s.scores[0] + ' cartes</b> en <b>' + U.fmtTime(now - s.startAt) + '</b> · ' + s.errors[0] + ' erreur(s)'; }
          else if (s.winners.length > 1) { s.draw = true; s.winners = []; }
          return true;
        }
        s.hands[p] = s.deck.pop();
        resetBots(s, now);
      } else {
        s.frozen[p] = now + lvMix(s, p, 800, 1500, 2500); s.errors[p]++;
        fx(s, 'bad');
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
      if (s.tipAt && now >= s.tipAt) { s.tipAt = 0; s.tip = 1; ch = true; }
      for (let p = 0; p < s.players.length; p++) {
        if (s.players[p].bot && s.botAt[p] && now >= s.botAt[p]) {
          const sym = s.hands[p].find(x => s.center.includes(x));
          s.botAt[p] = 0;
          if (this.act(s, p, { sym }, now)) ch = true;
          if (s.over) return true;
        }
      }
      // fin du blocage : rafraîchir
      for (let p = 0; p < s.players.length; p++) if (s.frozen[p] && s.frozen[p] <= now) { s.frozen[p] = 0; ch = true; }
      return ch;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '🃏 Cartes restantes : <b>' + (s.deck.length + 1) + '</b>';
    },
    render(root, s, v) {
      root.innerHTML = '';
      const now = v.now(), tip = p => s.tip && lvMix(s, p, 1, 0, 0) ? s.hands[p].find(x => s.center.includes(x)) : null;
      const humans = v.me.filter(i => !s.players[i].bot);
      const centerCard = cardEl(s.center, { cls: 'center' + (s.last ? '.k' + (s.last.k % 2) : ''), hl: s.last && s.last.sym });
      if (s.cd > 0) root.append(U.h('div.db-count', null, String(s.cd)));
      if (humans.length <= 1) {
        const me = humans[0];
        const wrap = U.h('div.db-solo');
        wrap.append(U.h('div.db-lab', null, 'Carte du milieu'), centerCard);
        if (me != null) {
          const frozen = s.frozen[me] > now;
          const mine = cardEl(s.hands[me], { hl: tip(me), cls: 'mine' + (frozen ? '.frozen' : ''), onTap: sym => v.send(me, { sym }) });
          wrap.append(U.h('div.db-lab', null, 'Ta carte — touche le symbole commun !'), mine);
          if (frozen) wrap.append(U.h('div.db-frz', null, '🥶 Raté ! Attends…'));
        }
        root.append(wrap);
        return;
      }
      // plusieurs joueurs sur le même téléphone : une zone chacun
      const zones = U.h('div.db-zones.n' + humans.length);
      humans.forEach((p, k) => {
        const frozen = s.frozen[p] > now;
        const flip = humans.length === 2 ? k === 0 : k < 2;
        const z = U.h('div.db-zone' + (flip ? '.flip' : ''), { style: { '--pc': s.players[p].color } },
          U.h('div.db-zname', null, s.players[p].avatar + ' ' + s.players[p].name + ' · ' + s.scores[p]),
          cardEl(s.hands[p], { hl: tip(p), cls: 'mine' + (frozen ? '.frozen' : ''), onTap: sym => v.send(p, { sym }) }));
        if (frozen) z.append(U.h('div.db-frz', null, '🥶'));
        zones.append(z);
      });
      zones.append(U.h('div.db-mid', null, centerCard));
      root.append(zones);
    },
  });
  if (typeof window !== 'undefined') window.__DOBBLE_DECK = DECK;
})();
