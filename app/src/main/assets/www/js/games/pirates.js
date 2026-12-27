/* Plis de pirates — jeu de plis avec annonces, 2 à 4 joueurs, cartes cachées (dans l'esprit du Skull King ; noms et dessins à nous).
   70 cartes, numérotées : 0-55 = quatre couleurs de 1 à 14 (la noire est l'atout), 56-60 drapeaux blancs, 61-65 pirates,
   66 espionne (pirate ou drapeau blanc, au choix), 67-68 sirènes, 69 capitaine Squelette. */
'use strict';
(function () {
  const SU = ['vert', 'violet', 'jaune', 'noir'], SPY = 66;
  const num = c => c < 56, su = c => Math.floor(c / 14), va = c => c % 14 + 1;
  const kind = (c, as) => num(c) ? 'n' : c < 61 ? 'f' : c < 66 ? 'p' : c === SPY ? as || 'p' : c < 69 ? 's' : 'k';
  const nm = c => num(c) ? va(c) + ' ' + SU[su(c)] : c < 61 ? 'un drapeau blanc' : c < 66 ? 'un pirate' : c === SPY ? 'l\'espionne' : c < 69 ? 'une sirène' : 'le capitaine Squelette';

  /* ---------- règles d'un pli ; q = { c: carte, as, p: joueur } ---------- */
  // couleur demandée : celle de la première carte qui n'est pas un drapeau blanc ; aucune si c'est un personnage
  function led(P) { const f = P.find(q => kind(q.c, q.as) !== 'f'); return f && num(f.c) ? su(f.c) : -1; }
  function legal(h, P) { const k = led(P); return k < 0 || !h.some(c => num(c) && su(c) === k) ? h : h.filter(c => !num(c) || su(c) === k); }
  function best(P) {
    const first = k => P.find(q => kind(q.c, q.as) === k), K = first('k'), A = first('p'), S = first('s');
    if (K) return S || K;          // la sirène envoûte le capitaine, même si un pirate est là
    if (A) return A; if (S) return S;
    const l = led(P); let w = null;
    P.forEach(q => { if (!num(q.c)) return; const r = su(q.c) === 3 ? 100 + va(q.c) : su(q.c) === l ? va(q.c) : 0; if (r && (!w || r > w.r)) w = { r, q }; });
    return w ? w.q : P[0];         // que des drapeaux blancs : le premier posé l'emporte
  }
  function bonus(P, w) {
    const k = kind(w.c, w.as), n = x => P.filter(q => kind(q.c, q.as) === x).length;
    return P.reduce((a, q) => a + (num(q.c) && va(q.c) === 14 ? (su(q.c) === 3 ? 20 : 10) : 0), 0) + (k === 'k' ? 30 * n('p') : k === 'p' ? 20 * n('s') : k === 's' ? 40 * n('k') : 0);
  }
  const points = (n, bid, won, bon) => bid === 0 ? (won ? -10 * n : 10 * n) : won === bid ? 20 * bid + bon : -10 * Math.abs(won - bid);

  /* ---------- robots ---------- */
  // chance qu'une carte gagne son pli, étalonnée sur des milliers de plis simulés (m joueurs)
  function power(c, m) {
    if (!num(c)) return { f: 0.01, p: 0.9, s: 0.86, k: 0.92 }[kind(c)] - (c === SPY ? 0.04 : 0) - (m > 3 ? 0.04 : 0);
    const v = va(c); return su(c) === 3 ? [0, 0, 0.44, 0.27, 0.15][m] + v * 0.026 : m === 2 ? 0.19 + v * 0.025 : m === 3 ? 0.01 + v * 0.026 : Math.max(0.01, (v - 5) * 0.034);
  }
  const guess = (h, m) => h.reduce((a, c) => a + power(c, m), 0);
  // t : une partie en cours ou imaginée { hands, bid, won, bon, plays, turn }
  function policy(t, p) {
    const h = t.hands[p], m = t.hands.length, L = legal(h, t.plays), need = t.bid[p] - t.won[p], left = h.length, last = t.plays.length === m - 1;
    const by = L.slice().sort((a, b) => power(a, m) - power(b, m)), as = c => c === SPY ? (need > 0 ? 'p' : 'f') : undefined;
    const wins = by.filter(c => best(t.plays.concat({ c, p, as: as(c) })).p === p);
    let c;
    if (need > 0) {
      if (last) c = wins[0]; else { const ok = wins.filter(x => power(x, m) >= [0, 0, 0.5, 0.42, 0.34][m]); c = need >= left ? wins[wins.length - 1] : ok[0]; }
      if (c == null) c = by[0];
    } else {
      const lose = by.filter(x => !wins.includes(x));
      c = lose.length ? lose[lose.length - 1] : last ? by[by.length - 1] : by[0];
    }
    return { c, as: as(c) };
  }
  function put(t, p, c, as) { const h = t.hands[p]; h.splice(h.indexOf(c), 1); t.plays.push({ c, p, as: c === SPY ? as || 'p' : undefined }); t.turn = (p + 1) % t.hands.length; }
  function take(t) { const w = best(t.plays); t.won[w.p]++; t.bon[w.p] += bonus(t.plays, w); t.turn = w.p; t.plays = []; }
  // cartes inconnues du joueur p, distribuées au hasard aux autres
  function imagine(s, p) {
    const seen = new Set([].concat(s.gone, s.hands[p], s.plays.map(q => q.c))), pool = U.shuffle(U.range(70).filter(c => !seen.has(c)));
    return { hands: s.hands.map((h, i) => i === p ? h.slice() : pool.splice(0, h.length)), bid: s.bid.slice(), won: s.won.slice(), bon: s.bon.slice(), plays: s.plays.slice(), turn: s.turn };
  }
  function finish(t) { const m = t.hands.length; for (let g = 0; g < 60; g++) { if (t.plays.length === m) take(t); if (!t.plays.length && !t.hands[t.turn].length) break; const a = policy(t, t.turn); put(t, t.turn, a.c, a.as); } }
  const worth = (s, t, p) => { const P = t.bid.map((b, i) => points(s.n, b, t.won[i], t.bon[i])); return P[p] - P.reduce((a, x, i) => a + (i === p ? 0 : x), 0) / (P.length - 1) * 0.3; };
  function thinkBid(s, p) {
    const m = s.players.length, g = guess(s.hands[p], m), L = lvRob(s, p);
    if (L === '1') return U.clamp(Math.round(g + (Math.random() - 0.5) * 2.4), 0, s.n);
    if (L === '2') return U.clamp(Math.round(g + (Math.random() - 0.5) * 0.7), 0, s.n);
    const c = [...new Set([0, Math.floor(g) - 1, Math.floor(g), Math.floor(g) + 1, Math.floor(g) + 2])].filter(x => x >= 0 && x <= s.n), sc = c.map(() => 0);
    for (let k = 0; k < 26; k++) { const T = imagine(s, p); T.bid = T.hands.map(h => U.clamp(Math.round(guess(h, m)), 0, s.n)); c.forEach((b, i) => { const t = { hands: T.hands.map(h => h.slice()), bid: T.bid.slice(), won: T.won.slice(), bon: T.bon.slice(), plays: [], turn: T.turn }; t.bid[p] = b; finish(t); sc[i] += worth(s, t, p); }); }
    return c[sc.indexOf(Math.max(...sc))];
  }
  function thinkPlay(s, p) {
    const L = lvRob(s, p), l = legal(s.hands[p], s.plays);
    if (L === '1' && Math.random() < 0.3) { const c = U.choice(l); return { c, as: Math.random() < 0.5 ? 'p' : 'f' }; }
    if (L !== '3' || l.length === 1 && l[0] !== SPY) return policy(s, p);
    const c = [].concat(...l.map(x => x === SPY ? [{ c: x, as: 'p' }, { c: x, as: 'f' }] : [{ c: x }])), sc = c.map(() => 0);
    for (let k = 0; k < 18; k++) { const T = imagine(s, p); c.forEach((a, i) => { const t = { hands: T.hands.map(h => h.slice()), bid: T.bid, won: T.won.slice(), bon: T.bon.slice(), plays: T.plays.slice(), turn: p }; put(t, p, a.c, a.as); finish(t); sc[i] += worth(s, t, p); }); }
    return c[sc.indexOf(Math.max(...sc))];
  }

  /* ---------- déroulement ---------- */
  // scène jouée quand un personnage gagne le pli (pirates-fx.js) ; elle allonge un peu la pause
  function sceneOf(P, w) {
    const k = kind(w.c, w.as), o = P.filter(q => q !== w), f = o.filter(q => kind(q.c, q.as) === 'f').length;
    return !o.length ? '' : k === 'p' && o.length > f ? 'sabre' : k === 'k' ? 'crane' : k === 's' ? 'vague' : '';
  }
  const pause = (s, P) => s.quick ? 1400 : s.scene ? 3700 : P.some(q => kind(q.c, q.as) === 'f') ? 2900 : 2300;
  const ROUNDS = { court: [1, 2, 3, 4, 5], moyen: [1, 2, 3, 4, 5, 6, 7], long: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] };
  const human = (s, i) => s.players[i] && !s.players[i].bot;
  function deal(s) {
    const d = U.shuffle(U.range(70)), m = s.players.length; s.n = s.list[s.round - 1];
    s.hands = s.players.map(() => d.splice(0, s.n).sort((a, b) => a - b)); s.bid = s.players.map(() => null); s.won = s.players.map(() => 0); s.bon = s.players.map(() => 0);
    s.plays = []; s.gone = []; s.win = -1; s.lead = s.turn = (s.start + s.round - 1) % m; s.phase = 'bid'; s.msg = '';
    const h = s.players.findIndex((_, i) => human(s, i)); if (h >= 0) s.viewer = h;
  }
  const look = s => { if (human(s, s.turn)) s.viewer = s.turn; };
  function score(s) {
    s.row = s.players.map((_, i) => ({ bid: s.bid[i], won: s.won[i], bon: s.bid[i] && s.won[i] === s.bid[i] ? s.bon[i] : 0, pts: points(s.n, s.bid[i], s.won[i], s.bon[i]) }));
    s.row.forEach((r, i) => { s.tot[i] += r.pts; }); s.phase = 'score';
  }
  function end(s) {
    const M = Math.max(...s.tot); s.over = true; s.winners = s.tot.map((v, i) => i).filter(i => s.tot[i] === M); s.draw = s.winners.length === s.players.length;
    s.msg = s.players.map((q, i) => q.avatar + ' ' + s.tot[i] + ' pts').join(' · '); fx(s, 'win');
  }

  registerGame({
    id: 'pirates', name: 'Plis de pirates', emoji: '🏴‍☠️', color: '#1c3f66',
    tag: 'Annonce tes plis, et tiens parole', seats: { min: 2, max: 4 },
    options: [
      { key: 'len', label: 'Partie', choices: [['court', '5 manches'], ['moyen', '7 manches'], ['long', '10 manches']], def: 'moyen' },
      { key: 'anim', label: 'Animations', choices: [['1', 'Complètes'], ['0', 'Rapides']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Forts']], def: '2' },
    ],
    rules: '<p>À chaque manche, on reçoit une carte de plus : 1, puis 2, puis 3… Chacun <b>annonce en secret</b> combien de plis il va gagner. Il faut en faire <b>exactement</b> ce nombre !</p>' +
      '<p><b>Un pli</b> : chacun pose une carte, la plus forte ramasse. Tu dois suivre la <b>couleur demandée</b> si tu en as. Le <b>noir est l\'atout</b> : il bat les trois autres couleurs. Les personnages et les drapeaux se jouent <b>quand tu veux</b>.</p>' +
      '<p>🏳️ <b>Drapeau blanc</b> : perd toujours.<br>🏴‍☠️ <b>Pirate</b> : bat tous les numéros et les sirènes.<br>💀 <b>Capitaine Squelette</b> : bat les pirates.<br>🧜 <b>Sirène</b> : bat les numéros… et le capitaine !<br>🕵️ <b>Espionne</b> : pirate ou drapeau blanc, tu choisis.</p>' +
      '<p><b>Annonce tenue</b> : 20 points par pli. <b>Ratée</b> : 10 points en moins par pli d\'écart. <b>Annoncer 0</b> : 10 points par carte de la manche, gagnés ou perdus.</p>' +
      '<p><b>Bonus</b>, si l\'annonce est tenue : 14 ramassé +10 (noir +20), sirène prise par un pirate +20, pirate pris par le capitaine +30, capitaine pris par une sirène +40.</p>',
    init(players, o) {
      const s = { players, list: ROUNDS[o.len] || ROUNDS.moyen, lvl: o.lvl || '2', quick: o.anim === '0', at: 0, scene: '', round: 1, start: U.rnd(players.length), tot: players.map(() => 0), viewer: 0, over: false, until: 0, msg: '' };
      deal(s); return s;
    },
    active: s => s.phase === 'bid' ? s.players.map((_, i) => i).filter(i => s.bid[i] == null) : s.phase === 'play' ? [s.turn] : [],
    waiting: s => s.phase === 'bid' ? s.players.map((_, i) => i).filter(i => s.bid[i] == null) : s.phase === 'play' ? [s.turn] : [],
    botDelay: s => { const q = s.plays[s.plays.length - 1]; return s.phase === 'bid' ? 900 : s.quick ? 750 : s.phase === 'play' && q && !num(q.c) ? 1700 : 1000; }, privateFor: s => s.phase === 'bid' || s.phase === 'play' ? s.viewer : null,
    score: (s, p) => s.tot[p], rankOf: (s, p) => s.tot[p],
    act(s, p, a, now) {
      if (s.over || !a) return false;
      if ('mus' in a) { s.mus = !!a.mus; return true; }
      // toucher l'écran passe la scène, si on est le seul humain
      if (a.skip) { if (!human(s, p) || !['show', 'trick'].includes(s.phase) || s.players.filter(q => !q.bot).length > 1 || s.until - now < 200) return false; s.until = now + 100; return true; }
      if (s.phase === 'bid') {
        if (!Number.isInteger(a.bid) || a.bid < 0 || a.bid > s.n || s.bid[p] != null) return false;
        s.bid[p] = a.bid; fx(s, 'flip');
        const h = s.players.findIndex((_, i) => human(s, i) && s.bid[i] == null); if (h >= 0) s.viewer = h;
        if (s.bid.every(b => b != null)) { s.phase = 'show'; s.at = now; s.until = now + (s.quick ? 2400 : 4800); }
        return true;
      }
      if (s.phase === 'score' && a.next) { s.until = now; return true; }
      if (s.phase !== 'play' || p !== s.turn || !legal(s.hands[p], s.plays).includes(a.c)) return false;
      put(s, p, a.c, a.as === 'f' ? 'f' : 'p'); s.msg = pname(s, p) + ' joue ' + nm(a.c) + (a.c === SPY ? (a.as === 'f' ? ' en drapeau blanc' : ' en pirate') : '');
      if (s.plays.length === s.players.length) { const w = best(s.plays); s.win = w.p; s.gain = bonus(s.plays, w); s.scene = sceneOf(s.plays, w); s.phase = 'trick'; s.at = now; s.until = now + pause(s, s.plays); s.msg = pname(s, s.win) + ' ramasse le pli'; } else look(s);
      return true;
    },
    tick(s, now) {
      if (s.over || !['show', 'trick', 'score'].includes(s.phase) || now < s.until) return false;
      if (s.phase === 'show') { s.phase = 'play'; s.msg = ''; look(s); return true; }
      if (s.phase === 'trick') {
        s.gone.push(...s.plays.map(q => q.c)); take(s); s.lead = s.turn; s.win = -1;
        if (s.hands[0].length) { s.phase = 'play'; look(s); } else { score(s); s.msg = ''; s.at = now; s.until = now + 15000; }
        return true;
      }
      if (s.round >= s.list.length) { end(s); return true; }
      s.round++; deal(s); return true;
    },
    bot(s, p) { return s.phase === 'bid' ? { bid: thinkBid(s, p) } : thinkPlay(s, p); },
    status(s, v) {
      if (s.over) return '';
      const r = 'Manche ' + s.round + ' / ' + s.list.length;
      if (s.phase === 'bid') { const w = s.bid.filter(b => b == null).length; return r + ' · ' + (v.me.some(i => human(s, i) && s.bid[i] == null) ? '👉 <b>Annonce tes plis</b>' : 'on attend ' + w + ' annonce' + (w > 1 ? 's' : '')); }
      if (s.phase === 'show') return '<b>Les annonces !</b>'; if (s.phase === 'score') return r + ' terminée';
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + (s.phase === 'trick' ? r : turnStatus(s, v));
    },
    render(root, s, v) { const k = s.gameNo + '.' + s.round + '.' + s.phase; if (root._k !== k) { root._k = k; root._sel = null; } const ev = PirFx.before(root, s, v); root._s = s; root._v = v; draw(root); PirFx.after(root, s, v, ev, () => draw(root)); },
  });

  /* ---------- dessins ---------- */
  const svg = b => '<svg viewBox="0 0 48 48" aria-hidden="true">' + b + '</svg>';
  const SKULL = (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')"><path d="M-9 -2C-9 -9 -5 -12 0 -12S9 -9 9 -2C9 2 7 4 5 5V9H-5V5C-7 4 -9 2 -9 -2Z" fill="#fff"/><circle cx="-4" cy="-2" r="2.700" fill="#15151f"/><circle cx="4" cy="-2" r="2.700" fill="#15151f"/><path d="M0 1L-1.500 4H1.500Z" fill="#15151f"/><path d="M-2 6V9M2 6V9" stroke="#15151f" stroke-width="1"/></g>';
  const FACE = (skin, more) => '<circle cx="24" cy="25" r="13" fill="' + skin + '"/>' + more;
  const ART = {
    0: svg('<path d="M31 9c-9-3-17 3-17 13 0 9 4 14 9 17l5 6 1-8c6-3 9-9 8-16-.6-6-2-10.500-6-12z" fill="#39b86a"/><path d="M17 23c4 1 9 5 9 14-6-2-10-6-9-14z" fill="#1f8a4c"/><path d="M33 12c5 0 8 4 7 9l-6-2z" fill="#ffb52e"/><circle cx="29" cy="15" r="3.400" fill="#fff"/><circle cx="29.500" cy="15" r="1.700" fill="#15151f"/><path d="M24 9c-1-4 2-6 5-6-1 2 0 3 1 5z" fill="#ff5c5c"/><path d="M20 39l-3 6M24 40l-2 6" stroke="#ff5c5c" stroke-width="2.500" stroke-linecap="round"/>'),
    1: svg('<path d="M6 11l12-4 12 4 12-4v30l-12 4-12-4-12 4z" fill="#f3dfae"/><path d="M18 7v30l-12 4V11zM42 7v30l-12 4V11z" fill="#e2c684"/><path d="M11 33c4-6 6 0 10-5s2-9 8-9" fill="none" stroke="#8a4fd0" stroke-width="2.600" stroke-dasharray="4 3" stroke-linecap="round"/><path d="M31 14l7 7M38 14l-7 7" stroke="#e23b4e" stroke-width="3.400" stroke-linecap="round"/>'),
    2: svg('<path d="M7 20c0-7 5-10 10-10h14c5 0 10 3 10 10v3H7z" fill="#a8652c"/><path d="M7 23h34v16H7z" fill="#c47c3a"/><path d="M7 21h34v4H7zM12 10.500h4V39h-4zM32 10.500h4V39h-4z" fill="#ffd447"/><rect x="20" y="20" width="8" height="10" rx="2" fill="#ffe88a"/><circle cx="24" cy="24" r="1.800" fill="#6b3f16"/><path d="M24 25v3" stroke="#6b3f16" stroke-width="1.800"/><circle cx="14" cy="42" r="3" fill="#ffd447"/><circle cx="35" cy="42.500" r="2.500" fill="#ffd447"/>'),
    3: svg('<path d="M9 5v40" stroke="#c98d4c" stroke-width="3.500" stroke-linecap="round"/><path d="M10 8c10-4 18 5 32 0v24c-14 5-22-4-32 0z" fill="#3b3f55"/><path d="M16 29l19-9M16 20l19 9" stroke="#fff" stroke-width="2.600" stroke-linecap="round"/>' + SKULL(26, 19, 0.75)),
    f: svg('<path d="M11 5v40" stroke="#c98d4c" stroke-width="3.500" stroke-linecap="round"/><path d="M12 8c9-4 17 5 29 0v22c-12 5-20-4-29 0z" fill="#fff"/><path d="M20 9c0 7 2 13 0 20M31 11c1 6-1 12 0 19" stroke="#cfd8e6" stroke-width="1.800" fill="none"/>'),
    p: svg(FACE('#f0b98a', '<path d="M10 20c3-10 25-10 28 0-9-3-19-3-28 0z" fill="#e23b4e"/><path d="M10 19c-3 1-5 4-5 7l6-3z" fill="#b8283a"/><circle cx="17" cy="15.500" r="1.300" fill="#fff"/><circle cx="24" cy="14" r="1.300" fill="#fff"/><circle cx="31" cy="15.500" r="1.300" fill="#fff"/><path d="M11 21l26 5" stroke="#15151f" stroke-width="1.700"/><path d="M26 22.500c4-1 8 0 8 3.500s-7 4-8 0z" fill="#15151f"/><circle cx="19" cy="25" r="1.900" fill="#15151f"/><path d="M13 30c2 10 20 10 22 0-4 3-7 0-11 2-4-2-7 1-11-2z" fill="#6b3f16"/><path d="M20 35c2 1.500 6 1.500 8 0" stroke="#fff" stroke-width="1.800" fill="none"/><circle cx="37" cy="31" r="2.600" fill="none" stroke="#ffd447" stroke-width="1.700"/>')),
    s: svg('<path d="M12 38C6 22 12 7 24 7s18 15 12 31c-3-3-5-3-7-1H19c-2-2-4-2-7 1z" fill="#ff7a59"/>' + FACE('#ffd3b0', '<path d="M12 23c2-9 10-10 13-10s10 1 11 10c-5-1-8-4-10-7-3 4-8 7-14 7z" fill="#ff7a59"/><circle cx="19" cy="26" r="1.900" fill="#15151f"/><circle cx="29" cy="26" r="1.900" fill="#15151f"/><path d="M20.500 31.500c2 2 5 2 7 0" stroke="#d6336c" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M30 12l2.500 4 4.500.500-3 3 1 4.500-4.500-2-4 2 .8-4.500-3-3 4.500-.6z" fill="#ffd447"/>') + '<path d="M14 39c5 5 15 5 20 0l5 6-8-2-7 3-7-3-8 2z" fill="#20b8a6"/>'),
    k: svg('<path d="M4 17c8-3 10-12 20-12s12 9 20 12c-6 6-34 6-40 0z" fill="#22243a"/><path d="M6 17c8 5 28 5 36 0" stroke="#ffd447" stroke-width="2" fill="none"/>' + SKULL(24, 29, 1.25) + '<path d="M24 8l1.500 3h3l-2.300 2 1 3-3.200-1.800L20.800 16l1-3-2.300-2h3z" fill="#ffd447"/><circle cx="19" cy="26.500" r="1.500" fill="#ff3b4e"/><circle cx="29" cy="26.500" r="1.500" fill="#ff3b4e"/>'),
    y: svg('<path d="M9 45c0-9 6-12 15-12s15 3 15 12z" fill="#7a3fc0"/>' + FACE('#e8b088', '<path d="M8 18c6 2 26 2 32 0-3-2-5-3-7-3-1-7-5-10-9-10s-8 3-9 10c-2 0-4 1-7 3z" fill="#4c2a86"/><path d="M15 14h18" stroke="#ffd447" stroke-width="2.400"/><path d="M11 21c4 2 8 2 13 1 5 1 9 1 13-1v6c-3 3-9 3-13 0-4 3-10 3-13 0z" fill="#22243a"/><circle cx="18" cy="24.500" r="2" fill="#fff"/><circle cx="30" cy="24.500" r="2" fill="#fff"/><path d="M21 33c2 1 5 .5 7-1.500" stroke="#c2255c" stroke-width="2" fill="none" stroke-linecap="round"/>')),
  };
  const LAB = { f: 'Fuite', p: 'Pirate', s: 'Sirène', k: 'Capitaine', y: 'Espionne' };
  function cardEl(c, o) {
    o = o || {}; const k = num(c) ? su(c) : c === SPY ? 'y' : kind(c), n = num(c);
    return U.h((o.on ? 'button' : 'div') + '.pi-c.k' + k + (n ? '' : '.sp') + (o.cls || ''), Object.assign({ 'aria-label': nm(c), 'data-c': c }, o.on ? { onclick: o.on } : {}, o.style ? { style: o.style } : {}),
      n ? U.h('b', null, String(va(c))) : null, U.h('span', { html: ART[k] }), n ? U.h('b.r', null, String(va(c))) : U.h('small', null, o.as ? (o.as === 'f' ? '→ Fuite' : '→ Pirate') : LAB[k]));
  }
  const HELP = {
    f: 'Drapeau blanc : perd le pli, sans risque.', p: 'Pirate : bat les numéros et les sirènes. Seul le capitaine le bat.', s: 'Sirène : bat les numéros et le capitaine. Un pirate la bat… sauf si le capitaine est là.',
    k: 'Capitaine Squelette : bat tout, sauf la sirène.', y: 'Espionne : pirate pour gagner, fuite pour perdre.', 3: 'Noir : l\'atout, il bat les trois autres couleurs.',
  };
  function draw(root) {
    const s = root._s, v = root._v, m = s.players.length, me = v.me.length === 1 || s.phase === 'bid' || s.phase === 'play' ? (v.me.length ? v.me[0] : -1) : -1;
    const h = me >= 0 ? s.hands[me] : [], my = me >= 0 && human(s, me), bidding = my && s.phase === 'bid' && s.bid[me] == null, play = my && s.phase === 'play' && s.turn === me && canPlay(s, v, me);
    PirFx.stage(root, s, v); [...root.children].forEach(e => { if (!e.classList.contains('pi-keep')) e.remove(); });
    const F = root._f, D = root._deal ? root._deal - PirFx.T() : -1e5, hid = c => root._vol.has(c) || root._cut.has(c), fin = s.phase === 'trick' && F.land, rev = s.phase !== 'show' || F.rev;
    if (s.phase === 'score' || s.over) return drawScore(root, s, v);
    if (!h.includes(root._sel)) root._sel = null;
    const ok = play ? legal(h, s.plays) : h, l = led(s.plays), hide = s.phase === 'bid';
    // la table : un joueur par colonne, sa carte dessous
    root.append(U.h('div.pi-table.n' + m + (hide ? '.ann' : ''), null, s.players.map((p, i) => {
      const q = s.plays.find(x => x.p === i), b = s.bid[i], w = s.won[i], st = hide || b == null ? '' : w === b ? '.good' : w > b ? '.bad' : '';
      return U.h('div.pi-seat' + (s.phase === 'play' && s.turn === i ? '.cur' : '') + (fin && s.win === i ? '.win' : ''), { style: { '--pc': p.color } },
        U.h('div.pi-who', null, U.h('span', null, p.avatar), U.h('b', null, p.name)),
        U.h('div.pi-bid' + st + (rev ? s.phase === 'show' ? '.parch' : '' : '.poing'), null, !rev ? U.h('span', null, '✊') : hide ? (b == null ? '…' : (i === me ? 'annonce ' + b : '✓ prêt')) : s.phase === 'show' ? U.h('em', null, 'annonce ', U.h('b', null, String(b))) : [U.h('b', null, w + ' / ' + b), ' pli' + (b > 1 ? 's' : '')]),
        hide ? null : q ? cardEl(q.c, { as: q.c === SPY ? q.as : null, cls: (hid(q.c) ? '.vol' : '') + (!fin ? '' : s.win === i ? '.top' : '.low') }) : U.h('div.pi-c.vide', null, i === s.lead && !hide ? U.h('small', null, 'commence') : null),
        hide || s.phase === 'show' ? null : U.h('div.pi-coins', { 'aria-hidden': 'true' }, U.range(w).map(() => U.h('i'))));
    })));
    const info = root._say ? root._say : s.phase === 'trick' ? (fin && s.gain ? '✨ Bonus en jeu : +' + s.gain : '') : s.phase === 'show' ? (rev ? 'Fais exactement ton nombre de plis !' : 'Tous ensemble…') : bidding ? 'Combien de plis vas-tu gagner ?' : play && root._sel != null ? (num(root._sel) ? HELP[su(root._sel)] || 'Couleur simple : le plus grand gagne, sauf atout.' : HELP[root._sel === SPY ? 'y' : kind(root._sel)]) : play ? (l >= 0 ? 'Couleur demandée : ' + SU[l] : s.plays.length ? 'Pas de couleur demandée : joue ce que tu veux' : 'Tu commences : joue ce que tu veux') : hide && my ? 'Annonce faite, on attend les autres' : '';
    root.append(U.h('div.pi-info' + (l >= 0 && play && root._sel == null && !root._say ? '.k' + l : '') + (root._say ? '.warn' : ''), null, info));
    if (me < 0) return;
    const pick = c => () => {
      root._say = null; if (!play) return;
      if (!ok.includes(c)) { Sfx.play('bad'); root._say = 'Tu dois jouer du ' + SU[l] + ', ou un personnage.'; clearTimeout(root._t); root._t = setTimeout(() => { root._say = null; if (root.isConnected && root._s === s) draw(root); }, 3000); return draw(root); }
      if (root._sel === c && c !== SPY) return go(c);
      root._sel = c; Sfx.play('tap'); draw(root);
    }, go = (c, as) => { root._sel = null; v.send(me, { c, as }); };
    if (h.length) root.append(U.h('div.pi-hand', { style: { '--n': h.length > 5 ? Math.ceil(h.length / 2) : Math.max(4, h.length) } }, h.map((c, i) => cardEl(c, { on: pick(c), style: D > -2500 ? { animationDelay: Math.round(D + i * 90) + 'ms' } : null, cls: (D > -2500 ? '.donne' : '') + (play && !ok.includes(c) ? '.no' : '') + (root._sel === c ? '.sel' : '') }))));
    const bar = U.h('div.pi-bar'); root.append(bar);
    if (bidding) { bar.classList.add('bids'); U.range(s.n + 1).forEach(b => bar.append(U.h('button.pi-n', { onclick: () => v.send(me, { bid: b }) }, String(b)))); }
    else if (play && root._sel === SPY) bar.append(U.h('button.btn.pi-go', { onclick: () => go(SPY, 'p') }, '🏴‍☠️ En pirate'), U.h('button.btn.pi-go.alt', { onclick: () => go(SPY, 'f') }, '🏳️ En fuite'));
    else if (play) bar.append(U.h('button.btn.pi-go', { disabled: root._sel == null, onclick: () => go(root._sel) }, root._sel == null ? 'Choisis une carte' : 'Jouer'));
  }
  const COFFRE = '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M8 28h48v22H8z" fill="#6b3f16"/><path d="M12 24h40v8H12z" fill="#2a1608"/><ellipse class="tas" cx="32" cy="27" rx="19" ry="7" fill="#ffd447"/><g class="couv"><path d="M6 28c0-14 8-18 14-18h24c6 0 14 4 14 18z" fill="#b8722f"/><path d="M14 13h5v15h-5zM45 13h5v15h-5z" fill="#ffd447"/></g><path d="M7 28h50v23H7z" fill="#c47c3a"/><path d="M7 28h50v4H7zM14 28h5v23h-5zM45 28h5v23h-5z" fill="#ffd447"/><rect x="27" y="28" width="10" height="11" rx="2.500" fill="#ffe88a"/><circle cx="32" cy="33" r="2" fill="#6b3f16"/></svg>';
  const PLANCHE = '<svg viewBox="0 0 64 56" aria-hidden="true"><path d="M0 22h50v5H0z" fill="#c98d4c"/><path d="M0 27h50v2H0z" fill="#8a5a2c"/><path d="M0 18h7v38H0z" fill="#6b3f16"/><path class="eau" d="M7 47c6-4 10-4 15 0s9 4 14 0 9-4 14 0 9 4 14 0v9H7z" fill="#2aa9c9"/></svg>';
  function drawScore(root, s, v) {
    const R = s.row || [], me = v.me.find(i => human(s, i)), el = s.over ? 1e6 : PirFx.since(s, v), fast = PirFx.quick(s, v), dl = ms => ({ animationDelay: Math.round((fast ? 0 : ms) - el) + 'ms' });
    const old = i => s.tot[i] - R[i].pts, ids = s.players.map((p, i) => i), now_ = ids.slice().sort((a, b) => s.tot[b] - s.tot[a]), was = ids.slice().sort((a, b) => old(b) - old(a)), tot = {}, lines = now_.map(i => {
      const r = R[i], p = s.players[i], ok = r.won === r.bid;
      return U.h('div.pi-line', { style: { '--pc': p.color } }, U.h('span.pi-av', null, p.avatar), U.h('div', null, U.h('b', null, p.name), U.h('small', null, 'annoncé ' + r.bid + ' · fait ' + r.won + (r.bon ? ' · bonus +' + r.bon : ''))), U.h('b.pi-pts' + (r.pts >= 0 ? '.up' : '.dn'), null, (ok ? '✓ ' : '✗ ') + (r.pts >= 0 ? '+' : '') + r.pts), tot[i] = U.h('b.pi-tot', null, String(s.tot[i])));
    });
    // contrat tenu : le coffre s'ouvre ; raté : la planche
    const scene = U.h('div.pi-tresor', null, s.players.map((p, i) => {
      const ok = R[i].won === R[i].bid, b = U.h('div.pi-sc' + (ok ? '.ok' : '.ko')), d = U.h('span.dessin', { html: ok ? COFFRE : PLANCHE });
      if (ok) d.querySelector('.couv').style.animationDelay = d.querySelector('.tas').style.animationDelay = dl(300).animationDelay;
      b.append(d, U.h('span.qui', { style: ok ? null : dl(250) }, p.avatar));
      if (ok) U.range(9).forEach(k => b.append(U.h('i.po', { style: Object.assign({ '--dx': (k - 4) * 9 + 'px', '--h': -(38 + (k * 37) % 34) + 'px' }, dl(480 + k * 70)) }))); else U.range(5).forEach(k => b.append(U.h('i.go', { style: Object.assign({ '--dx': (k - 2) * 9 + 'px', '--h': -(16 + (k % 3) * 9) + 'px' }, dl(1560)) })));
      return b;
    }));
    root.append(U.h('div.pi-score', null, U.h('h2', null, 'Manche ' + s.round + ' : ' + s.n + ' carte' + (s.n > 1 ? 's' : '')), scene, lines,
      me != null && !s.over ? U.h('button.btn.big', { onclick: () => v.send(me, { next: 1 }) }, s.round < s.list.length ? 'Manche suivante' : 'Voir le résultat') : null));
    // les totaux montent, puis les joueurs changent de place
    const t0 = fast ? 500 : 2100, D = 800; if (el > t0 + D * 2 || v.demo) return;
    const h = lines[1] ? lines[1].offsetTop - lines[0].offsetTop : 0, start = PirFx.T() - el;
    now_.forEach((i, k) => { const g = was.indexOf(i) - k; if (g) PirFx.anim(lines[k], [{ transform: 'translateY(' + g * h + 'px)' }, { transform: 'none' }], { duration: 600, delay: t0 + D - el, easing: 'cubic-bezier(.3,1.3,.5,1)' }); });
    const run = () => { if (!lines[0].isConnected) return; const q = U.clamp((PirFx.T() - start - t0) / D, 0, 1); ids.forEach(i => { tot[i].textContent = String(Math.round(old(i) + R[i].pts * q)); }); if (q < 1) requestAnimationFrame(run); }; run();
  }
  window.__PIRATES = { best, legal, led, bonus, points, kind };
})();
