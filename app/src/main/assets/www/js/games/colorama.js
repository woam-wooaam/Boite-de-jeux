/* Colorama — jeu de cartes de couleurs (façon Uno), 2 à 4 joueurs, cartes cachées */
'use strict';
(function () {
  const COL = { r: '#e63946', y: '#ffbe0b', g: '#2ec4b6', b: '#3a86ff' };
  const CNAME = { r: 'Rouge', y: 'Jaune', g: 'Vert', b: 'Bleu' };
  const SYM = { skip: '⊘', rev: '⇄', '+2': '+2', wild: '🌈', '+4': '+4' };

  function buildDeck() {
    const d = []; let id = 0;
    for (const c of 'rygb') {
      d.push({ id: id++, c, v: '0' });
      for (let k = 0; k < 2; k++) {
        for (let n = 1; n <= 9; n++) d.push({ id: id++, c, v: String(n) });
        for (const v of ['skip', 'rev', '+2']) d.push({ id: id++, c, v });
      }
    }
    for (let k = 0; k < 4; k++) { d.push({ id: id++, c: 'w', v: 'wild' }); d.push({ id: id++, c: 'w', v: '+4' }); }
    return U.shuffle(d);
  }
  const top = s => s.pile[s.pile.length - 1];
  const playable = (s, card) => card.c === 'w' || card.c === s.color || card.v === top(s).v;
  function nextIdx(s, k = 1) { const n = s.players.length; return ((s.turn + s.dir * k) % n + n) % n; }
  function draw(s, p, n) {
    for (let k = 0; k < n; k++) {
      if (!s.deck.length) {
        const t = s.pile.pop();
        s.deck = U.shuffle(s.pile); s.pile = [t];
        if (!s.deck.length) break;
      }
      s.hands[p].push(s.deck.pop());
    }
  }
  function setTurn(s, t) {
    s.turn = t; s.drew = false;
    if (!s.players[t].bot) s.viewer = t;
  }

  function cardEl(card, opts = {}) {
    const wild = card.c === 'w';
    const el = U.h('button.cl-card' + (wild ? '.wild' : '') + (opts.ok ? '.ok' : '') + (opts.big ? '.big' : ''), {
      style: wild ? null : { '--cc': COL[card.c] }, disabled: !opts.onclick, onclick: opts.onclick,
    });
    const s = SYM[card.v] || card.v;
    el.append(U.h('span.cl-corner', null, s), U.h('span.cl-mid', null, s), U.h('span.cl-corner.b', null, s));
    return el;
  }

  function pickColor(cb) {
    const m = U.h('div.modal', null, U.h('h2', null, 'Choisis la couleur'),
      U.h('div.cl-pick', null, Object.keys(COL).map(c => U.h('button', { style: { background: COL[c] }, onclick: () => { m.remove(); cb(c); } }, CNAME[c]))),
      U.h('button.btn.ghost', { onclick: () => m.remove() }, 'Annuler'));
    document.body.append(m);
  }

  registerGame({
    id: 'colorama', name: 'Colorama', emoji: '🃏', color: '#ff006e',
    tag: 'Cartes et couleurs (façon Uno)', seats: { min: 2, max: 4 },
    options: [{ key: 'start', label: 'Cartes au départ', choices: [['5', '5'], ['7', '7']], def: '7' }],
    rules: '<p>Pose une carte de <b>même couleur</b> ou de <b>même symbole</b> que la carte du milieu. Sinon, pioche une carte.</p><p>Cartes spéciales : <b>⊘</b> le suivant passe son tour · <b>⇄</b> changement de sens · <b>+2</b> le suivant pioche 2 et passe · <b>🌈</b> choisis la couleur · <b>+4</b> choisis la couleur, le suivant pioche 4 et passe.</p><p>Le premier qui n\'a plus de cartes gagne !</p><p>Sur un seul téléphone, on se passe l\'appareil pour garder ses cartes secrètes.</p>',
    init(players, o) {
      const deck = buildDeck(), n = +o.start || 7;
      const hands = players.map(() => deck.splice(0, n));
      let i = deck.findIndex(c => /^\d$/.test(c.v));
      const first = deck.splice(i, 1)[0];
      const firstHuman = players.findIndex(p => !p.bot);
      return { players, deck, pile: [first], color: first.c, hands, turn: 0, dir: 1, drew: false, viewer: firstHuman < 0 ? 0 : firstHuman, msg: '', over: false };
    },
    waiting: s => [s.turn],
    botDelay: 900,
    privateFor: s => s.viewer,
    score: (s, p) => s.hands[p].length + '🂠',
    act(s, p, a) {
      if (s.over || p !== s.turn || !a) return false;
      const hand = s.hands[p];
      if (a.draw) {
        if (s.drew) return false;
        draw(s, p, 1); s.drew = true; fx(s, 'flip');
        const c = hand[hand.length - 1];
        if (!c || !playable(s, c)) { s.msg = s.players[p].name + ' pioche et passe'; setTurn(s, nextIdx(s)); }
        else s.msg = s.players[p].name + ' pioche';
        return true;
      }
      if (a.pass) { if (!s.drew) return false; s.msg = s.players[p].name + ' passe'; setTurn(s, nextIdx(s)); return true; }
      if (a.play == null) return false;
      const k = hand.findIndex(c => c.id === a.play);
      if (k < 0) return false;
      const card = hand[k];
      if (!playable(s, card)) return false;
      if (card.c === 'w' && !COL[a.color]) return false;
      hand.splice(k, 1);
      s.pile.push(card);
      s.color = card.c === 'w' ? a.color : card.c;
      s.last = { p, id: card.id };
      const name = s.players[p].name, np = s.players.length;
      s.msg = '';
      fx(s, card.c === 'w' || card.v.length > 1 ? 'good' : 'move');
      if (!hand.length) { s.over = true; s.winners = [p]; return true; }
      if (hand.length === 1) { s.msg = '📣 ' + name + ' : Colorama ! (plus qu\'une carte)'; fx(s, 'crown'); }
      let skip = 1;
      if (card.v === 'rev') { if (np === 2) skip = 2; else s.dir *= -1; }
      if (card.v === 'skip') skip = 2;
      if (card.v === '+2' || card.v === '+4') {
        const vic = nextIdx(s), n = card.v === '+2' ? 2 : 4;
        draw(s, vic, n); skip = 2; s.msg = s.players[vic].name + ' pioche ' + n + ' cartes et passe !';
      } else if (card.v === 'skip' || (card.v === 'rev' && np === 2)) s.msg = s.players[nextIdx(s)].name + ' passe son tour !';
      else if (card.c === 'w') s.msg = name + ' choisit le ' + CNAME[s.color];
      setTurn(s, nextIdx(s, skip));
      return true;
    },
    bot(s, p) {
      const hand = s.hands[p];
      const ok = hand.filter(c => playable(s, c));
      if (!ok.length) return s.drew ? { pass: 1 } : { draw: 1 };
      const nextCount = s.hands[nextIdx(s)].length;
      const rank = c => {
        let r = 0;
        if (c.c === 'w') r -= 20;                       // garder les jokers
        if (['skip', '+2', 'rev'].includes(c.v)) r += nextCount <= 2 ? 30 : -5;
        if (c.v === '+4') r += nextCount <= 2 ? 25 : -25;
        if (c.c === s.color) r += 5;
        r += hand.filter(h => h.c === c.c).length;      // vider la couleur la plus fournie
        return r + Math.random();
      };
      const card = ok.sort((a, b) => rank(b) - rank(a))[0];
      const cnt = { r: 0, y: 0, g: 0, b: 0 };
      hand.forEach(h => { if (cnt[h.c] != null && h.id !== card.id) cnt[h.c]++; });
      const color = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      return { play: card.id, color };
    },
    status(s, v) {
      if (s.over) return '';
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const me = v.me.length ? v.me[0] : -1;
      const my = me >= 0 && canPlay(s, v, me) && s.turn === me;
      // table
      const pileTop = top(s);
      const table = U.h('div.cl-table', { style: { '--cur': COL[s.color] } },
        U.h('button.cl-card.back', { disabled: !my || s.drew, onclick: () => v.send(me, { draw: 1 }) }, U.h('span.cl-mid', null, '🃏'), my && !s.drew ? U.h('span.cl-tip', null, 'Piocher') : null),
        U.h('div.cl-pile', null, cardEl(pileTop, { big: true })),
        U.h('div.cl-info', null, U.h('span.cl-dot'), CNAME[s.color], U.h('span.cl-dir', null, s.dir > 0 ? '↻' : '↺')));
      root.append(table);
      // adversaires
      const opp = U.h('div.cl-opps');
      s.players.forEach((p, i) => {
        if (i === me) return;
        opp.append(U.h('div.cl-opp' + (i === s.turn ? '.cur' : ''), { style: { '--pc': p.color } },
          U.h('span', null, p.avatar), U.h('span.cl-backs', null, U.range(Math.min(10, s.hands[i].length)).map(() => U.h('i'))), U.h('b', null, String(s.hands[i].length))));
      });
      root.append(opp);
      if (me < 0) return;
      // ma main
      const hand = s.hands[me].slice().sort((a, b) => (a.c + a.v).localeCompare(b.c + b.v));
      root.append(U.h('div.bn-title', null, 'Tes cartes (' + hand.length + ')'));
      const h = U.h('div.cl-hand');
      hand.forEach(c => {
        const ok = my && playable(s, c);
        h.append(cardEl(c, {
          ok, onclick: ok ? () => {
            if (c.c === 'w') pickColor(col => v.send(me, { play: c.id, color: col }));
            else v.send(me, { play: c.id });
          } : null,
        }));
      });
      root.append(h);
      if (my && s.drew) root.append(U.h('button.btn.alt', { onclick: () => v.send(me, { pass: 1 }) }, 'Passer mon tour'));
    },
  });
})();
