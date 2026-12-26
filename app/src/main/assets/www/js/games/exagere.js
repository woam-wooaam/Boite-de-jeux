/* T'exagères ! (façon Là t'abuses) — 2 à 4 joueurs : enchères sur une réponse chiffrée */
'use strict';
(function () {
  // [question, réponse, précision affichée]
  // questions : fichier questions/exagere.csv (voir README) — [question, réponse, explication, 'an' si année, niveau]
  const FALLBACK = [['Le fichier des questions n\'a pas pu être lu. Combien de pattes a une araignée ?', 8, '8 pattes', '', 'facile']];
  window.loadExagere = () => window.QCSV ? window.QCSV.load('exagere.csv', 'exagere') : Promise.resolve();
  const bankOf = () => { const b = window.QCSV && window.QCSV.get('exagere.csv', 'exagere'); return b && b.length ? b : FALLBACK; };
  const BOT = { '1': 0.6, '2': 0.35, '3': 0.18 };      // écart (proportionnel) d'estimation des robots
  const BOT_AN = { '1': 90, '2': 35, '3': 12 };        // écart en années

  function newRound(s) {
    const q = s.deck.pop();
    s.qd = q; s.bids = []; s.phase = 'bid'; s.result = null;
    s.turn = s.starter;
    // estimation secrète de chaque robot
    const sg = i => BOT[lvRob(s, i)] || 0.35, ans = q[1], an = q[3] === 'an';
    s.est = s.players.map((p, i) => !p.bot ? 0 : an ? Math.round(ans + (Math.random() * 2 - 1) * (BOT_AN[lvRob(s, i)] || 35)) : Math.max(1, Math.round(ans * Math.exp((Math.random() * 2 - 1) * sg(i)))));
  }
  const lastBid = s => s.bids.length ? s.bids[s.bids.length - 1] : null;
  // seules les questions de la partie sont gardées (et envoyées aux autres téléphones)
  function pickDeck(qs, rounds) {
    let bank = bankOf().filter(q => qs === 'facile' ? q[4] === 'facile' : qs === 'mix' ? true : q[4] === 'difficile');
    if (!bank.length) bank = bankOf();
    return U.shuffle(bank.slice()).slice(0, rounds + 2);
  }

  registerGame({
    id: 'exagere', name: 'T\'exagères !', emoji: '🦆', color: '#f4a261',
    tag: 'Enchères et culture (façon Là t\'abuses)', seats: { min: 2, max: 4 },
    options: [
      { key: 'qs', label: 'Questions', choices: [['dur', 'Difficiles'], ['mix', 'Mélange'], ['facile', 'Faciles (enfants)']], def: 'dur' },
      { key: 'rounds', label: 'Manches', choices: [['5', '5'], ['10', '10'], ['15', '15']], def: '10' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Au pif'], ['2', 'Cultivés'], ['3', 'Encyclopédies']], def: '2' },
    ],
    rules: '<p>Une question s\'affiche : la réponse est <b>toujours un nombre</b>.</p><p>Le premier joueur annonce un nombre. Chacun son tour, tu dois annoncer <b>plus haut</b>… ou crier <b>« T\'exagères ! »</b> si tu penses que la dernière annonce <b>dépasse</b> la vraie réponse.</p><p>On vérifie : si l\'annonce était <b>trop haute</b>, celui qui l\'a faite prend un canard 🦆. Sinon, c\'est celui qui a crié qui prend le canard !</p><p>À la fin, celui qui a <b>le moins de canards</b> gagne.</p>',
    init(players, o) {
      const s = { players, ducks: players.map(() => 0), rounds: +o.rounds || 10, round: 0, lvl: o.lvl || '2', starter: 0, deck: pickDeck(o.qs, +o.rounds || 10), over: false };
      s.round = 1; newRound(s);
      return s;
    },
    waiting: s => s.phase === 'bid' ? [s.turn] : [],
    botDelay: 1300,
    score: (s, p) => s.ducks[p] + '🦆',
    act(s, p, a, now) {
      if (s.over || s.phase !== 'bid' || p !== s.turn || !a) return false;
      const last = lastBid(s);
      if (a.call) {
        if (!last) return false;
        const ans = s.qd[1], tooHigh = last.n > ans;
        const loser = tooHigh ? last.p : p;
        s.ducks[loser]++;
        s.result = { caller: p, bidder: last.p, bid: last.n, ans, loser, tooHigh };
        s.phase = 'reveal'; s.nextAt = now + 5200; s.starter = loser;
        fx(s, 'bad');
        return true;
      }
      const n = Math.floor(+a.bid);
      if (!(n >= 0) || n > 1e9 || (last && n <= last.n)) return false;
      s.bids.push({ p, n }); fx(s, 'tap');
      s.turn = (s.turn + 1) % s.players.length;
      return true;
    },
    tick(s, now) {
      if (s.phase !== 'reveal' || now < s.nextAt) return false;
      if (s.round >= s.rounds || !s.deck.length) {
        s.over = true;
        const min = Math.min(...s.ducks);
        s.winners = s.players.map((_, i) => i).filter(i => s.ducks[i] === min);
        if (s.winners.length === s.players.length) { s.draw = true; s.winners = []; }
        s.msg = 'Le moins de canards gagne 🦆';
        return true;
      }
      s.round++; newRound(s);
      return true;
    },
    bot(s, p) {
      const last = lastBid(s), est = s.est[p];
      const an = s.qd[3] === 'an';
      if (an) {
        // années : on raisonne en écart d'années
        if (!last) return { bid: Math.max(0, est - 20 - U.rnd(120)) };
        if (last.n > est + 3 + U.rnd(15)) return { call: 1 };
        const bid = last.n + Math.max(1, Math.round((est - last.n) * (0.3 + Math.random() * 0.4)));
        if (bid > est + 2 && Math.random() < 0.7) return { call: 1 };
        return { bid };
      }
      if (!last) return { bid: Math.max(0, Math.round(est * (0.35 + Math.random() * 0.25))) };
      // défier si l'annonce dépasse nettement notre estimation
      if (last.n > est * (1.05 + Math.random() * 0.2)) return { call: 1 };
      const room = est - last.n;
      let bid = last.n + Math.max(1, Math.round(room * (0.25 + Math.random() * 0.45)));
      if (bid > est * 1.02 && Math.random() < 0.7) return { call: 1 };
      return { bid };
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'reveal') return 'Manche ' + s.round + '/' + s.rounds + ' · réponse dévoilée';
      return 'Manche ' + s.round + '/' + s.rounds + ' · ' + turnStatus(s, v);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const q = s.qd;
      root.append(U.h('div.ex-q', null, U.h('span.ex-qi', null, '❓'), q[0]));
      const last = lastBid(s);
      const yr = q[3] === 'an';
      const fmt = n => yr ? String(n) : n.toLocaleString('fr-FR');
      // historique des annonces
      const hist = U.h('div.ex-bids');
      s.bids.forEach((b, k) => hist.append(U.h('div.ex-bid' + (k === s.bids.length - 1 ? '.last' : ''), { style: { '--pc': s.players[b.p].color } },
        U.h('span', null, s.players[b.p].avatar + ' ' + s.players[b.p].name), U.h('b', null, '≥ ' + fmt(b.n)))));
      if (!s.bids.length) hist.append(U.h('div.ex-empty', null, 'Pas encore d\'annonce'));
      root.append(hist);
      if (s.phase === 'reveal') {
        const r = s.result, L = s.players[r.loser];
        root.append(U.h('div.ex-reveal', null,
          U.h('div.ex-call', null, '📣 ' + s.players[r.caller].name + ' : « T\'exagères ! »'),
          U.h('div.ex-ans', null, 'Réponse : ', U.h('b', null, fmt(r.ans))),
          U.h('div.ex-det', null, q[2]),
          U.h('div.ex-verdict', { style: { '--pc': L.color } }, r.tooHigh ? '😬 ' + fmt(r.bid) + ' était trop haut !' : '✅ ' + fmt(r.bid) + ' était possible !',
            U.h('br'), '🦆 pour ' + L.avatar + ' ' + L.name)));
        return;
      }
      const my = canPlay(s, v, s.turn);
      if (!my) { root.append(U.h('div.waiting', null, '🤔 ' + s.players[s.turn].name + ' réfléchit…')); return; }
      const min = last ? last.n + 1 : 0;
      if (root._min !== min || root._q !== s.round) { root._min = min; root._q = s.round; root._val = last ? last.n + 1 : null; }
      const inp = U.h('input.ex-in', { type: 'number', inputmode: 'numeric', min, placeholder: last ? 'au moins ' + min : (yr ? 'une année' : 'ton estimation'), value: root._val != null ? root._val : '' });
      inp.addEventListener('input', () => { root._val = inp.value === '' ? null : +inp.value; });
      const bump = d => { const cur = inp.value === '' ? (last ? last.n : 0) : +inp.value; root._val = Math.max(min, cur + d); inp.value = root._val; Sfx.play('tap'); };
      const send = () => { const n = Math.floor(+inp.value); if (inp.value === '' || !(n >= min)) return toast(last ? 'Annonce au moins ' + min.toLocaleString('fr-FR') : 'Écris un nombre'); v.send(s.turn, { bid: n }); };
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
      root.append(U.h('div.ex-pad', null,
        U.h('div.ex-steps', null, (yr ? [1, 5, 10, 50] : [1, 10, 100, 1000]).map(d => U.h('button', { onclick: () => bump(d) }, '+' + d.toLocaleString('fr-FR')))),
        inp,
        U.h('button.btn.big', { onclick: send }, '📢 J\'annonce'),
        last ? U.h('button.btn.big.ex-callbtn', { onclick: () => v.send(s.turn, { call: 1 }) }, '😤 T\'exagères !') : null));
    },
  });
  if (typeof window !== 'undefined') setTimeout(() => window.loadExagere(), 1700);
})();
