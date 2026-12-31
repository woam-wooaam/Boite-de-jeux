/* Rami — cartes françaises, 2 à 4 joueurs, deux jeux de 52 cartes et 4 jokers, cartes cachées.
   Une carte = un numéro de 0 à 107 : deux paquets de 54 (52 cartes puis 2 jokers). */
'use strict';
(function () {
  const SUIT = ['♠', '♥', '♣', '♦'].map(x => x + '\uFE0E'), RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R', 'A'];
  const FIG = { 1: 'as', 11: 'valet', 12: 'dame', 13: 'roi' };
  const isJ = c => c % 54 >= 52, su = c => isJ(c) ? 4 : Math.floor(c % 54 / 13), va = c => isJ(c) ? 0 : c % 54 % 13 + 1;
  const val = v => v === 14 || v === 1 ? 11 : Math.min(10, v);   // valeur d'une carte dans la main ou dans un groupe
  const cost = c => isJ(c) ? 20 : val(va(c));
  const handPts = h => h.reduce((a, c) => a + cost(c), 0);
  const nm = c => isJ(c) ? 'un joker' : (FIG[va(c)] || va(c)) + ' de ' + ['pique', 'cœur', 'trèfle', 'carreau'][su(c)];

  /* Une combinaison : groupe (même valeur, couleurs différentes) ou suite (même couleur), 1 joker au plus.
     Renvoie { t, c: cartes dans l'ordre, pts, j: ce que remplace le joker, pure } ou null. */
  function meldOf(cards) {
    const js = cards.filter(isJ), cs = cards.filter(c => !isJ(c)), n = cards.length;
    if (js.length > 1 || n < 3 || cs.length < 2) return null;
    if (cs.every(c => va(c) === va(cs[0]))) {
      if (n > 4 || new Set(cs.map(su)).size !== cs.length) return null;
      return { t: 'set', c: cs.sort((a, b) => su(a) - su(b)).concat(js), pts: n * val(va(cs[0])), j: js.length ? { v: va(cs[0]), s: [0, 1, 2, 3].filter(x => !cs.some(c => su(c) === x)) } : null, pure: false };
    }
    if (!cs.every(c => su(c) === su(cs[0])) || n > 13) return null;
    let best = null;
    [false, true].forEach(high => {   // l'as vaut 1 ou 14
      const f = c => high && va(c) === 1 ? 14 : va(c), L = cs.slice().sort((a, b) => f(a) - f(b)), vs = L.map(f);
      if (new Set(vs).size !== vs.length) return;
      let lo = vs[0], hi = vs[vs.length - 1], jv = 0; const holes = hi - lo + 1 - L.length;
      if (holes === 1 && js.length) jv = vs.find((v, i) => i && v - vs[i - 1] === 2) - 1;
      else if (holes) return;
      else if (js.length) { if (hi < 14) jv = ++hi; else jv = --lo; }
      const c = [], ptsOf = v => v === 1 ? 1 : val(v); let pts = 0;
      for (let v = lo, k = 0; v <= hi; v++) { c.push(v === jv ? js[0] : L[k++]); pts += ptsOf(v); }
      if (!best || pts > best.pts) best = { t: 'run', c, pts, j: jv ? { v: jv === 14 ? 1 : jv, s: [su(cs[0])] } : null, pure: !js.length };
    });
    return best;
  }
  const fitsJoker = (m, c) => !!(m.j && !isJ(c) && m.j.v === va(c) && m.j.s.includes(su(c)));

  /* Les meilleures combinaisons d'une main : celles qui débarrassent du plus de points. */
  const memo = new Map();
  function best(hand) {
    const key = hand.slice().sort((a, b) => a - b).join(); if (memo.has(key)) return memo.get(key);
    const pool = {}, J = []; hand.forEach(c => { if (isJ(c)) J.push(c); else (pool[su(c) * 14 + va(c)] = pool[su(c) * 14 + va(c)] || []).push(c); });
    const has = (s, v) => !!pool[s * 14 + (v === 14 ? 1 : v)], cand = [];
    const add = (keys, j) => { if (keys.length + j < 3 || keys.length < 2) return; cand.push({ keys, j, w: keys.reduce((a, k) => a + val(k % 14), 0) + j * 20 }); };
    for (let s = 0; s < 4; s++) for (let lo = 1; lo <= 13; lo++) {
      if (!has(s, lo)) continue;
      const keys = []; let gap = 0;
      for (let v = lo; v <= Math.min(14, lo + 6); v++) {
        if (has(s, v) && !(v === 14 && lo === 1)) keys.push(s * 14 + (v === 14 ? 1 : v)); else if (J.length && !gap) { gap = 1; if (v < 14 || lo > 1) add(keys.slice(), 1); continue; } else break;
        add(keys.slice(), gap); if (!gap && J.length && (v < 14 || lo > 1)) add(keys.slice(), 1);
      }
    }
    for (let v = 1; v <= 13; v++) {
      const S = [0, 1, 2, 3].filter(s => has(s, v));
      for (let m = 1; m < 16; m++) { const k = S.filter((_, i) => m >> i & 1); if (m >> S.length || k.length < 2) continue; if (k.length > 2) add(k.map(s => s * 14 + v), 0); if (J.length && k.length < 4) add(k.map(s => s * 14 + v), 1); }
    }
    cand.sort((a, b) => b.w - a.w);
    const left = {}; Object.keys(pool).forEach(k => { left[k] = pool[k].length; });
    let jl = J.length, top = 0, pick = [], nodes = 0; const cur = [], total = handPts(hand);
    (function go(i, w) {
      if (w > top) { top = w; pick = cur.slice(); }
      if (w >= total) return;
      for (let k = i; k < cand.length; k++) {
        if (++nodes > 25000) return;
        const x = cand[k]; if (x.j > jl || !x.keys.every(q => left[q] > 0)) continue;
        x.keys.forEach(q => { left[q]--; }); jl -= x.j; cur.push(x);
        go(k, w + x.w);
        cur.pop(); jl += x.j; x.keys.forEach(q => { left[q]++; });
      }
    })(0, 0);
    const js = J.slice(), P = {}; Object.keys(pool).forEach(k => { P[k] = pool[k].slice(); });
    const melds = pick.map(x => meldOf(x.keys.map(q => P[q].shift()).concat(x.j ? [js.pop()] : []))).filter(Boolean);
    const used = new Set([].concat(...melds.map(m => m.c))), r = { melds, rest: hand.filter(c => !used.has(c)), pts: melds.reduce((a, m) => a + m.pts, 0) };
    if (memo.size > 400) memo.clear();
    memo.set(key, r); return r;
  }
  // une sélection posée d'un coup : une ou plusieurs combinaisons qui utilisent toutes les cartes choisies
  function split(cards) { const m = meldOf(cards); if (m) return [m]; if (cards.length < 6) return null; const b = best(cards); return b.rest.length ? null : b.melds; }

  /* ---------- déroulement ---------- */
  const newMelds = (s, p) => s.melds.filter(m => m.n && m.by === p);
  // la première pose, en un seul tour : assez de points et une suite sans joker (« tierce franche »), sauf en pose libre
  function openState(s, p, extra) {
    const L = newMelds(s, p).concat(extra || []).map(m => meldOf(m.c)), pts = L.reduce((a, m) => a + m.pts, 0);
    return { pts, pure: !s.need || L.some(m => m.pure), ok: L.length > 0 && pts >= s.need && (!s.need || L.some(m => m.pure)) };
  }
  /* Les combinaisons d'une pose. Pour une première pose, on cherche un découpage qui contient une suite sans joker :
     les mêmes cartes peuvent parfois former trois groupes, ou trois suites. */
  function layOf(s, p, cards) {
    const L = split(cards.slice()); if (!L || s.open[p] || openState(s, p, L).ok) return L;
    for (let k = 0; k < 4; k++) for (let lo = 1; lo <= 12; lo++) {
      const run = [];
      for (let v = lo; v <= 14; v++) {
        const c = cards.find(x => !isJ(x) && su(x) === k && va(x) === (v === 14 ? 1 : v) && !run.includes(x)); if (c == null || (v === 14 && lo === 1)) break;
        run.push(c); if (run.length < 3) continue;
        const rest = cards.filter(x => !run.includes(x)), R = rest.length ? split(rest) : [], M = R && [meldOf(run.slice())].concat(R); if (M && openState(s, p, M).ok) return M;
      }
    }
    return L;
  }
  const mayLay = (s, p, L) => s.open[p] || openState(s, p, L).ok;
  // joker repris sur la table : il doit être reposé dans le même tour
  const owed = (s, p) => (s.jk || []).filter(c => s.hands[p].includes(c));
  const canAdd = (s, p) => s.open[p] || openState(s, p).ok;
  function deal(s) {
    const deck = U.shuffle(U.range(108)), n = s.players.length;
    s.hands = s.players.map(() => deck.splice(0, s.nc)); s.pile = [deck.pop()]; s.deck = deck; s.melds = []; s.open = s.players.map(() => false); s.mix = 0; s.res = null; s.fresh = null; s.took = null;
    s.first = s.round === 1 ? s.first : (s.first + 1) % n; setTurn(s, s.first);
  }
  function setTurn(s, t) { s.turn = t; s.phase = 'draw'; s.fresh = null; s.took = null; s.snap = null; s.jk = []; s.nojk = 0; s.melds.forEach(m => { m.n = 0; }); if (!s.players[t].bot) s.viewer = t; }
  function endHand(s, w, now) {
    const pts = s.hands.map((h, i) => i === w ? 0 : Math.min(100, handPts(h)));
    pts.forEach((v, i) => { s.tot[i] += v; }); s.res = { w, pts }; s.phase = 'end'; s.fresh = null; fx(s, 'win');
    // on joue jusqu'à la limite de points (s.rounds : parties enregistrées avant ce changement)
    if (s.limit ? Math.max(...s.tot) >= s.limit : s.round >= s.rounds) {
      const m = Math.min(...s.tot); s.winners = s.tot.map((v, i) => i).filter(i => s.tot[i] === m);
      s.over = true; s.overDelay = 3500; s.msg = (s.limit ? s.tot.map((v, i) => i).filter(i => s.tot[i] >= s.limit).map(i => U.esc(pname(s, i))).join(' et ') + ' : limite de ' + s.limit + ' points atteinte' : 'Partie terminée') + '<br>' + s.players.map((q, i) => q.avatar + ' ' + s.tot[i] + ' pt' + (s.tot[i] > 1 ? 's' : '')).join(' · ');
    } else { s.msg = ''; s.nextAt = now + 7000; }
  }
  const sortBy = { c: (a, b) => su(a) - su(b) || va(a) - va(b), v: (a, b) => (va(a) || 99) - (va(b) || 99) || su(a) - su(b) };

  registerGame({
    id: 'rami', name: 'Rami', emoji: '🃏', color: '#1b7f4b',
    tag: 'Suites et groupes, avec jokers', seats: { min: 2, max: 4 },
    options: [
      { key: 'need', label: 'Première pose', choices: [['0', 'Libre'], ['30', '30 points'], ['51', '51 points']], def: '51' },
      { key: 'nc', label: 'Cartes en main', choices: [['7', '7'], ['10', '10'], ['13', '13']], def: '13' },
      { key: 'limit', label: 'Limite de points', choices: [['100', '100'], ['200', '200'], ['300', '300'], ['500', '500']], def: '200' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Forts']], def: '2' },
    ],
    rules: '<p>Débarrasse-toi de toutes tes cartes en posant des <b>combinaisons</b> d\'au moins 3 cartes :</p><p>• une <b>suite</b> : 5♥ 6♥ 7♥ (même couleur)<br>• un <b>groupe</b> : D♠ D♥ D♣ (même valeur, couleurs différentes)</p>' +
      '<p>À ton tour : <b>1.</b> pioche une carte, dans le paquet ou sur la défausse. <b>2.</b> Pose des combinaisons si tu veux. <b>3.</b> Jette une carte.</p>' +
      '<p>Pour ta <b>première pose</b>, choisis plusieurs combinaisons et pose-les d\'un coup : il faut <b>51 points</b> (ou le total choisi dans les réglages) <b>et une suite sans joker</b>. Les figures valent 10, l\'as 11 (1 dans A-2-3), les autres leur valeur. Le joker vaut la carte qu\'il remplace.</p>' +
      '<p><b>Une fois que tu as posé</b>, tu peux aussi :<br>• <b>compléter</b> toutes les combinaisons de la table : choisis une carte, puis touche la combinaison ;<br>• <b>reprendre un joker ★</b> de la table en mettant à sa place la carte qu\'il remplace. Tu dois alors le reposer dans le même tour.</p><p>Un seul joker par combinaison. On ne peut pas jeter la carte qu\'on vient de prendre sur la défausse.</p>' +
      '<p>Quand un joueur n\'a plus de cartes, les autres comptent les points qu\'il leur reste (joker : 20) et on redistribue. Dès qu\'un joueur atteint la <b>limite de points</b>, la partie s\'arrête : le total le <b>plus petit</b> gagne.</p>',
    init(players, o) {
      const fh = players.findIndex(p => !p.bot);
      const s = { players, need: +(o.need == null ? 51 : o.need) || 0, nc: U.clamp(+o.nc || 13, 5, 13), limit: U.clamp(+o.limit || 200, 50, 1000), round: 1, lvl: o.lvl || '2', tot: players.map(() => 0), first: U.rnd(players.length), viewer: Math.max(0, fh), over: false, msg: '' };
      if (s.nc < 10 && s.need > 30) s.need = 30;   // avec 7 cartes, 51 points sont presque impossibles
      deal(s); return s;
    },
    waiting: s => s.phase === 'draw' || s.phase === 'play' ? [s.turn] : [],
    active: s => s.phase === 'end' ? [] : [s.turn],
    botDelay: 900, lowWins: true,
    privateFor: s => s.phase === 'end' ? null : s.viewer,
    score: (s, p) => s.phase === 'end' ? s.tot[p] + ' pts' : (s.open[p] ? '✅ ' : '') + s.hands[p].length + '🂠' + ' · ' + s.tot[p] + ' pts',   // ✅ : a fait sa première pose
    rankOf: (s, p) => -(s.tot[p] + (s.phase === 'end' ? 0 : s.hands[p].length / 100)),
    act(s, p, a, now) {
      if (s.over || p !== s.turn || !a) return false;
      const h = s.hands[p], who = pname(s, p);
      if (s.phase === 'draw') {
        if (a.draw === 'pile' && s.pile.length) { const c = s.pile.pop(); h.push(c); s.fresh = s.took = c; s.msg = who + ' prend ' + (isJ(c) ? '' : FIG[va(c)] === 'dame' ? 'la ' : va(c) === 1 ? 'l\'' : 'le ') + nm(c); }
        else if (a.draw === 'deck') {
          if (!s.deck.length) { if (s.mix >= 2 || s.pile.length < 2) { endHand(s, -1, now); return true; } const t = s.pile.pop(); s.deck = U.shuffle(s.pile); s.pile = [t]; s.mix++; }
          const c = s.deck.pop(); h.push(c); s.fresh = c; s.msg = who + ' pioche';
        } else return false;
        s.phase = 'play'; s.snap = JSON.stringify({ h, m: s.melds, t: s.took, o: s.open[p] }); fx(s, 'flip'); return true;
      }
      if (s.phase !== 'play') return false;
      const mine = l => Array.isArray(l) && l.length > 0 && l.length <= 14 && new Set(l).size === l.length && l.every(c => h.includes(c));
      const drop = l => { l.forEach(c => h.splice(h.indexOf(c), 1)); };
      const out = () => { if (!h.length && canAdd(s, p)) { s.open[p] = true; endHand(s, p, now); } return true; };
      if (a.undo) {
        const o = JSON.parse(s.snap); if (!s.melds.some(m => m.n) && o.h.length === h.length) return false;
        s.hands[p] = o.h; s.melds = o.m; if (o.o != null) s.open[p] = o.o; s.jk = []; if (s.players[p].bot) s.nojk = 1; s.msg = who + ' reprend ses cartes'; fx(s, 'flip'); return true;
      }
      if (a.lay) {
        if (!mine(a.lay)) return false; const L = layOf(s, p, a.lay); if (!L) return false;
        // première pose : rien ne descend sur la table tant que le total et la suite sans joker n'y sont pas, en une seule fois
        if (!mayLay(s, p, L)) return false;
        drop(a.lay); L.forEach(m => s.melds.push({ c: m.c, by: p, n: 1 })); s.open[p] = true; s.msg = who + ' pose ' + L.length + ' combinaison' + (L.length > 1 ? 's' : ''); fx(s, 'good'); return out();
      }
      if (a.add) {
        const m = s.melds[a.to]; if (!m || !mine(a.add) || !canAdd(s, p)) return false;
        const M = meldOf(m.c), c = a.add[0];
        if (a.add.length === 1 && fitsJoker(M, c)) {
          const j = m.c.find(isJ); drop([c]); m.c = meldOf(m.c.filter(x => x !== j).concat([c])).c; h.push(j); m.n = m.n || 2; s.fresh = j; (s.jk = s.jk || []).push(j); s.msg = who + ' récupère un joker !'; fx(s, 'crown'); return true;
        }
        const N = meldOf(m.c.concat(a.add)); if (!N) return false;
        drop(a.add); m.c = N.c; m.n = m.n || 2; s.msg = who + ' complète une combinaison'; fx(s, 'good'); return out();
      }
      if (a.toss != null) {
        const c = a.toss; if (!h.includes(c) || (c === s.took && h.length > 1) || owed(s, p).length) return false;
        if (!s.open[p] && newMelds(s, p).length) { if (!openState(s, p).ok) return false; s.open[p] = true; }
        drop([c]); s.pile.push(c); s.msg = who + ' jette ' + (isJ(c) ? '' : FIG[va(c)] === 'dame' ? 'la ' : va(c) === 1 ? 'l\'' : 'le ') + nm(c); fx(s, 'move');
        if (!h.length) { endHand(s, p, now); return true; }
        setTurn(s, (p + 1) % s.players.length); return true;
      }
      return false;
    },
    tick(s, now) { if (s.phase === 'end' && !s.over && now >= s.nextAt) { s.round++; s.msg = ''; deal(s); fx(s, 'go'); return true; } return false; },
    bot(s, p) {
      const h = s.hands[p], L = +s.lvl;
      if (s.phase === 'draw') {
        const c = s.pile[s.pile.length - 1]; if (c == null || (L < 3 && Math.random() < (L === 1 ? 0.5 : 0.2))) return { draw: 'deck' };
        const b0 = best(h), b1 = best(h.concat([c]));
        return { draw: isJ(c) || (!b1.rest.includes(c) && handPts(b1.rest) < handPts(b0.rest) + (L === 3 ? 0 : 1)) ? 'pile' : 'deck' };
      }
      const b = best(h);
      if (b.melds.length && s.open[p]) return { lay: b.melds[0].c };
      if (b.melds.length) { const all = [].concat(...b.melds.map(m => m.c)), M = layOf(s, p, all); if (M && mayLay(s, p, M)) return { lay: all }; }
      if (canAdd(s, p) && !(L === 1 && !owed(s, p).length && Math.random() < 0.3)) {
        for (let i = 0; i < s.melds.length; i++) {
          const M = meldOf(s.melds[i].c);
          for (const c of b.rest) {
            if (isJ(c) && h.length > 2 && !owed(s, p).includes(c)) continue;   // on garde ses jokers
            // reprendre un joker : seulement si on peut le reposer tout de suite
            if (fitsJoker(M, c) ? !s.nojk && best(h.filter(x => x !== c).concat(M.c.find(isJ))).melds.some(m => m.c.includes(M.c.find(isJ))) : meldOf(s.melds[i].c.concat([c]))) return { add: [c], to: i };
          }
        }
      }
      if (owed(s, p).length) return { undo: 1 };
      // on jette la carte la moins prometteuse
      let l = (b.rest.length ? b.rest : h).filter(c => c !== s.took); if (!l.length) l = h.filter(c => c !== s.took); if (!l.length) l = h;
      const seen = s.pile.concat(...s.melds.map(m => m.c)), gone = (su0, v) => seen.filter(c => !isJ(c) && su(c) === su0 && va(c) === v).length;
      const worth = c => {
        if (isJ(c)) return 1000;
        let w = 0; const v = va(c), k = su(c);
        h.forEach(d => { if (d === c || isJ(d)) return; const dv = Math.abs(va(d) - v), e = va(d) === 1 && v > 10 ? 14 - v : v === 1 && va(d) > 10 ? 14 - va(d) : dv;
          if (va(d) === v && su(d) !== k) w += L === 3 ? 5 - [0, 1, 2, 3].filter(x => x !== k && x !== su(d)).reduce((a, x) => a + gone(x, v), 0) : 4;
          else if (su(d) === k && Math.min(dv, e) === 1) w += 5; else if (su(d) === k && Math.min(dv, e) === 2) w += 3; });
        const late = s.open.some(x => x) || s.deck.length < 40;
        return w - (late ? cost(c) * 0.45 : cost(c) * 0.12) + (Math.random() * [0, 10, 5, 0.3][L]);
      };
      const W = l.map(c => [worth(c), c]).sort((x, y) => x[0] - y[0]);
      return { toss: W[0][1] };
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'end') return s.limit ? 'On joue jusqu\'à <b>' + s.limit + ' points</b> · nouvelle donne…' : 'Nouvelle donne…';
      return (s.msg ? U.esc(s.msg) + '<br>' : '') + turnStatus(s, v) + (s.limit ? ' · limite <b>' + s.limit + '</b>' : '');
    },
    render(root, s, v) {
      root._s = s; root._v = v;
      if (root._no !== s.gameNo + '.' + s.round) { root._no = s.gameNo + '.' + s.round; root._sel = new Set(); }
      draw(root);
    },
  });

  /* ---------- affichage ---------- */
  const COLN = ['pique', 'cœur', 'trèfle', 'carreau'], PLUR = { 1: 'as', 11: 'valets', 12: 'dames', 13: 'rois' }, cap = x => x[0].toUpperCase() + x.slice(1);
  // le nom d'une combinaison : « Suite 7-8-9 de cœur », « 3 rois »
  function nameOf(m) {
    if (m.t === 'set') return m.c.length + ' ' + (PLUR[va(m.c[0])] || '« ' + va(m.c[0]) + ' »') + (m.j ? ' avec joker' : '');
    const r = m.c.map(c => isJ(c) ? RANK[m.j.v] : RANK[va(c)]); return 'Suite ' + (r.length > 5 ? r[0] + ' à ' + r[r.length - 1] : r.join('-')) + ' de ' + COLN[su(m.c.find(c => !isJ(c)))] + (m.j ? ' (★ = ' + RANK[m.j.v] + ')' : '');
  }
  // pourquoi ces cartes ne vont pas ensemble
  function why(S) {
    const cs = S.filter(c => !isJ(c)), v = cs.map(va), same = cs.every(c => va(c) === v[0]), suit = cs.every(c => su(c) === su(cs[0]));
    if (S.length > 3) { const b = best(S); if (b.melds.length && b.rest.length) return nameOf(b.melds[0]) + ' est bon, mais ' + b.rest.map(c => isJ(c) ? 'le joker' : RANK[va(c)] + SUIT[su(c)]).join(', ') + (b.rest.length > 1 ? ' sont en trop' : ' est en trop'); }
    if (S.length - cs.length > 1) return 'un seul joker par combinaison';
    if (cs.length > 1 && same) return new Set(cs.map(su)).size < cs.length ? 'deux fois la même couleur : il en faut des différentes' : S.length < 3 ? 'début de groupe : ajoute une carte de même valeur' : 'un groupe a 4 cartes au plus';
    if (cs.length > 1 && suit) {
      if (new Set(v).size < v.length) return 'deux fois la même carte dans la suite';
      const w = v.includes(1) && Math.max(...v) > 7 ? v.map(x => x === 1 ? 14 : x) : v, lo = Math.min(...w), hi = Math.max(...w), miss = []; for (let x = lo; x <= hi; x++) if (!w.includes(x)) miss.push(RANK[x]);
      if (miss.length > S.length - cs.length) return miss.length > 3 ? 'ces cartes sont trop éloignées pour une suite' : 'pour une suite, il manque : ' + miss.join(', ') + ' de ' + COLN[su(cs[0])];
      if (S.length < 3) return 'début de suite : ajoute une carte qui suit';
    }
    if (S.length < 3 && S.length > cs.length) return 'le joker complète 2 cartes qui vont ensemble';
    return 'il faut des cartes qui se suivent dans la même couleur, ou de même valeur';
  }
  function cardEl(c, o = {}) {
    if (c == null) return U.h('span.ra-c.back' + (o.cls || ''));
    const j = isJ(c), k = su(c), f = va(c) > 10, as = j && o.as;
    return U.h((o.on ? 'button' : 'span') + '.ra-c' + (j ? '.jo' + (as ? '.as' : '') : k % 2 ? '.red' : '') + (o.cls || ''), Object.assign({ 'aria-label': j ? 'joker' : nm(c) }, o.on ? { onclick: o.on } : {}),
      U.h('b', null, j ? '★' : RANK[va(c)]), U.h('i', null, as ? as : j ? 'joker' : SUIT[k]), U.h('em' + (f ? '.f' : ''), null, j ? '★' : f ? RANK[va(c)] : SUIT[k]));
  }
  function draw(root) {
    const s = root._s, v = root._v, me = v.me.length ? v.me[0] : -1, my = me >= 0 && s.turn === me && !s.over && s.phase !== 'end' && canPlay(s, v, me);
    const h = me >= 0 ? s.hands[me] : [], sel = root._sel; [...sel].forEach(c => { if (!h.includes(c)) sel.delete(c); });
    const send = a => v.send(me, a), again = () => draw(root), play = my && s.phase === 'play', get = my && s.phase === 'draw', S = h.filter(c => sel.has(c));
    const say = (t, soft) => { if (!soft) Sfx.play('bad'); root._say = { t, end: Date.now() + 4500 }; const I = root.querySelector('.ra-tray'); if (I) { I.innerHTML = ''; I.append(U.h('p.ra-say', null, t)); } clearTimeout(root._sayT); root._sayT = setTimeout(() => { root._say = null; if (root.isConnected && root._s === s) again(); }, 4600); }, scroll = root._felt ? root._felt.scrollTop : 0;
    const tb = table(root, s, v, me); root.innerHTML = ''; root.className = root.className.replace(/ ?ra-fin/, '') + (s.phase === 'end' ? ' ra-fin' : ''); root.append(tb.el);
    if (s.phase === 'end') { tb.piles.innerHTML = tb.felt.innerHTML = ''; tb.sync(); return drawEnd(root, s); }
    // table
    const top = s.pile[s.pile.length - 1], can = play && canAdd(s, me);
    const addTo = i => {
      const M = meldOf(s.melds[i].c);
      if (!S.length) return say('Choisis d\'abord une carte de ta main, puis touche la combinaison.');
      if (!can) return say('Fais d\'abord ta première pose' + (s.need ? ' (' + s.need + ' points)' : '') + '.');
      if (!(S.length === 1 && fitsJoker(M, S[0])) && !meldOf(s.melds[i].c.concat(S))) return say('Cette carte ne va pas dans cette combinaison.');
      send({ add: S, to: i });
    };
    const good = i => can && S.length && ((S.length === 1 && fitsJoker(meldOf(s.melds[i].c), S[0])) || meldOf(s.melds[i].c.concat(S)));
    const toss = () => {
      if (S.length !== 1) return say('Choisis une seule carte à jeter.');
      if (owed(s, me).length) return say('Repose d\'abord le joker repris sur la table, ou touche « Reprendre ».');
      if (S[0] === s.took && h.length > 1) return say('Tu viens de prendre cette carte : jettes-en une autre.');
      const o = openState(s, me); if (!s.open[me] && newMelds(s, me).length && !o.ok) return say(o.pts < s.need ? 'Première pose : ' + o.pts + ' points sur ' + s.need + '. Pose encore, ou reprends tes cartes.' : 'Il te faut aussi une suite sans joker. Pose-la, ou reprends tes cartes.');
      send({ toss: S[0] });
    };
    // les jokers de la table que je peux reprendre avec une carte de ma main
    const back = play && can ? s.melds.map((m, i) => { const M = meldOf(m.c), c = M.j ? h.find(x => fitsJoker(M, x)) : null; return c == null ? null : { i, c }; }).filter(Boolean) : [];
    const felt = root._felt = tb.felt; felt.innerHTML = '';
    if (s.melds.length) s.melds.forEach((m, i) => { const M = meldOf(m.c), as = M.j ? (M.t === 'run' ? RANK[M.j.v] + SUIT[M.j.s[0]] : M.j.s.map(x => SUIT[x]).join('')) : ''; felt.append(U.h('div.ra-m' + (m.n ? '.new' : '') + (good(i) ? '.ok' : '') + (back.some(b => b.i === i) ? '.jk' : ''), { style: { '--pc': s.players[m.by].color }, onclick: play ? () => addTo(i) : null }, m.c.map(c => cardEl(c, { as })), U.h('span.ra-by', null, s.players[m.by].avatar))); });
    else felt.append(U.h('p.ra-empty', null, 'Les combinaisons posées arrivent ici'));
    tb.piles.innerHTML = '';
    tb.piles.append(
      U.h('button.ra-p.deck' + (get ? '.go' : ''), { 'aria-label': 'Piocher', disabled: !get, onclick: () => send({ draw: 'deck' }) }, cardEl(null), U.h('small', null, get ? 'Pioche' : String(s.deck.length))),
      U.h('button.ra-p.pile' + (get ? '.go' : play && S.length === 1 ? '.go' : ''), { 'aria-label': 'Défausse', disabled: !get && !play, onclick: () => get ? send({ draw: 'pile' }) : toss() }, top != null ? cardEl(top) : U.h('span.ra-c.none'), U.h('small', null, get ? 'Prends' : 'Défausse')));
    tb.sync(); felt.scrollTop = root._nm === s.melds.length ? scroll : 1e5; root._nm = s.melds.length; setTimeout(() => flights(root, s, me), 0);
    if (me < 0) return;
    // ma main
    const mode = Store.get('ramiTri', 'g'), B = best(h), groups = mode === 'g' ? B.melds : [], rest = (mode === 'g' ? B.rest : h).slice().sort(sortBy[mode === 'v' ? 'v' : 'c']);
    const tap = c => () => { if (sel.has(c)) sel.delete(c); else sel.add(c); Sfx.play('tap'); again(); };
    const list = [].concat(...groups.map((m, g) => m.c.map(c => [c, '.g' + g % 4]))).concat(rest.map(c => [c, '']));
    root.append(U.h('div.ra-hand', { style: { '--n': Math.max(5, list.length > 7 ? Math.ceil(list.length / 2) : list.length) } }, list.map(([c, g]) => cardEl(c, { cls: g + (sel.has(c) ? '.sel' : '') + (c === s.fresh && my ? '.fresh' : ''), on: tap(c) }))));
    // bandeau : ce que vaut la sélection, en toutes lettres ; sans sélection, les combinaisons trouvées dans la main
    const L = S.length ? layOf(s, me, S) : null, o = L ? openState(s, me, L) : null, op = openState(s, me), first = !s.open[me];
    const all0 = first ? [].concat(...B.melds.map(m => m.c)) : [], ready = all0.length && mayLay(s, me, layOf(s, me, all0)) ? all0 : null, short = o && !mayLay(s, me, L);
    const chip = (m, g, on, tapIt) => U.h((tapIt ? 'button' : 'div') + '.ra-chip.g' + g % 4 + (on ? '.on' : ''), tapIt ? { onclick: tapIt } : null, U.h('span.ra-mini', null, m.c.map(c => cardEl(c))), U.h('span.ra-ct', null, U.h('b', null, nameOf(m)), U.h('small', null, m.pts + ' points')));
    const tray = U.h('div.ra-tray' + ((L || (S.length ? [] : B.melds)).length > 1 ? '.multi' : '')), word = root._say && root._say.end > Date.now() ? root._say.t : '', p2 = (a, b) => U.h('p', null, U.h('b', null, a), b ? U.h('span', null, b) : null);
    if (word) tray.append(U.h('p.ra-say', null, word));
    else if (get && !S.length) tray.append(p2('1. Pioche une carte', 'dans le paquet, ou prends la défausse'));
    else if (L) tray.append(...L.map((m, g) => chip(m, g, true)), ...(first && s.need && !o.ok ? best(h.filter(c => !sel.has(c))).melds.map((m, g) => chip(m, g + L.length, false, () => { m.c.forEach(c => sel.add(c)); Sfx.play('tap'); again(); })) : []));
    else if (S.length) tray.append(p2(S.length === 1 ? cap(nm(S[0])) : 'Pas encore une combinaison', S.length === 1 ? (play ? (can && s.melds.some((m, i) => good(i)) ? 'touche une combinaison entourée pour l\'ajouter, ou jette-la' : 'touche « Jeter », ou choisis d\'autres cartes pour une combinaison') : 'attends ton tour pour jouer') : why(S)));
    else if (B.melds.length || back.length) tray.append(...(first && s.need && play && ready ? [U.h('button.ra-chip.jk', { onclick: () => { ready.forEach(c => sel.add(c)); Sfx.play('tap'); again(); } }, U.h('span.ra-ct', null, U.h('b', null, 'Première pose prête !'), U.h('small', null, 'touche ici, puis « Poser »')))] : []), ...back.map(b => U.h('button.ra-chip.jk', { onclick: () => send({ add: [b.c], to: b.i }) }, U.h('span.ra-mini', null, cardEl(b.c)), U.h('span.ra-ct', null, U.h('b', null, 'Reprendre le joker ★'), U.h('small', null, 'contre ton ' + RANK[va(b.c)] + ' de ' + COLN[su(b.c)])))), ...B.melds.map((m, g) => chip(m, g, false, () => { m.c.forEach(c => sel.add(c)); Sfx.play('tap'); again(); })));
    else tray.append(p2(play ? '2. Choisis une carte à jeter' : 'Pas de combinaison dans ta main', play ? 'pas de combinaison dans ta main pour l\'instant' : 'il faut 3 cartes qui se suivent, ou 3 pareilles'));
    root.append(tray);
    if (owed(s, me).length) { tb.mine.innerHTML = ''; tb.mine.append(U.h('b', null, '★ Joker à reposer avant de jeter')); }
    // première pose : où on en est
    if (first && s.need) {
      const lay0 = op.pts, plus = L && play ? o.pts : lay0, okAll = L && play ? o.ok : op.ok, pc = v => Math.min(100, v / s.need * 100) + '%';
      root.append(U.h('div.ra-first' + (okAll ? '.ok' : ''), null, U.h('span', null, 'Première pose'), U.h('div', null, U.h('i.a', { style: { width: pc(plus) } }), U.h('i', { style: { width: pc(lay0) } })), U.h('b', null, plus + ' / ' + s.need + (okAll ? ' ✓' : plus >= s.need ? ' · suite sans joker !' : ''))));
    }
    // commandes
    const lay = () => {
      if (!L) return say(why(S));
      if (short) return say(o.pts < s.need ? 'Première pose : ' + o.pts + ' points sur ' + s.need + '. Choisis plusieurs combinaisons à la fois pour y arriver.' : 'Il te faut aussi une suite sans joker dans ta première pose.');
      send({ lay: S });
    };
    const TRI = { g: 'Combis', c: 'Couleurs', v: 'Valeurs' }, nx = { g: 'c', c: 'v', v: 'g' };
    root.append(U.h('div.ra-bar', null,
      U.h('button.ra-b.tri', { onclick: () => { Store.set('ramiTri', nx[mode]); Sfx.play('tap'); again(); } }, U.h('small', null, 'Tri'), TRI[mode]),
      play && s.melds.some(m => m.n) ? U.h('button.ra-b', { onclick: () => { sel.clear(); send({ undo: 1 }); } }, 'Reprendre') : null,
      U.h('button.ra-b.lay' + (short ? '.no' : ''), { disabled: !play || !L, onclick: lay }, 'Poser', L && L.length > 1 ? U.h('small', null, L.length + ' combinaisons') : null),
      U.h('button.ra-b.toss', { disabled: !play || S.length !== 1, onclick: toss }, 'Jeter')));
  }
  /* La table : personnages en 3D, étiquettes, pioche, défausse et combinaisons. Elle reste en place d'un affichage à l'autre. */
  function table(root, s, v, me) {
    let tb = root._tb; const key = s.gameNo + '.' + s.players.map(p => p.avatar + p.color).join();
    if (!tb || tb.key !== key) {
      const stage = U.h('div.ra-stage'), tags = U.h('div.ra-tags'), piles = U.h('div.ra-piles'), felt = U.h('div.ra-felt'), mine = U.h('div.ra-mine'), over = U.h('div.ra-over', null, piles, felt);
      tb = root._tb = { key, stage, tags, piles, felt, mine, over, el: U.h('div.ra-table', null, stage, tags, over, mine), joy: {} };
    }
    const n = s.players.length, order = me >= 0 && s.phase !== 'end' ? U.range(n - 1).map(k => (me + 1 + k) % n) : U.range(n), end = s.phase === 'end';
    s.melds.forEach(m => { if (m.n === 1 && !(tb.seen || []).includes(m.c[0] + '.' + s.round)) tb.joy[m.by] = Date.now() + 1500; }); tb.seen = s.melds.map(m => m.c[0] + '.' + s.round);
    tb.info = { turn: end ? -1 : s.turn, n: s.hands.map(h => h.length), end, w: s.res ? s.res.w : -1 };
    const tag = i => { const q = s.players[i], k = s.hands[i].length; return [U.h('b', null, q.name), U.h('span', null, end ? (s.res.pts[i] ? '+' + s.res.pts[i] : '0') + ' · ' + s.tot[i] + ' pts' : k + ' carte' + (k > 1 ? 's' : '') + ' · ' + s.tot[i] + ' pts'), s.open[i] && !end ? U.h('i', { title: 'a posé' }, '✓') : null]; };
    tb.tags.innerHTML = ''; tb.T = order.map(i => { const e = U.h('div.ra-tag' + (tb.info.turn === i ? '.cur' : ''), { 'data-p': i, style: { '--pc': s.players[i].color } }, U.h('em', null, s.players[i].avatar), tag(i)); tb.tags.append(e); return e; });
    tb.mine.innerHTML = ''; tb.mine.className = 'ra-mine' + (me >= 0 && !end ? tb.info.turn === me ? ' cur' : '' : ' hidden'); if (me >= 0 && !end) { tb.mine.style.setProperty('--pc', s.players[me].color); tb.mine.append(U.h('em', null, s.players[me].avatar), ...tag(me).filter(Boolean)); }
    if (!v.demo && RamiTable.can()) {
      if (!window.THREE) window.BJ3D.loadThree(() => { if (root.isConnected && root._s) draw(root); });
      else if (!tb.three || !tb.three.alive) {
        try { tb.stage.innerHTML = ''; tb.three = RamiTable.mount(tb.stage, s.players.map(p => ({ avatar: p.avatar, color: p.color })), () => { const q = tb.info; return { turn: q.turn, n: q.n, mood: q.n.map((_, i) => q.end ? (i === q.w ? 'joy' : 'sad') : tb.joy[i] > Date.now() ? 'joy' : q.turn === i ? 'ready' : '') }; }); tb.three.onsize = () => tb.lay && tb.lay(); }
        catch (e) { console.error(e); RamiTable.failed = true; tb.three = null; tb.stage.innerHTML = ''; }
      }
    }
    tb.el.classList.toggle('d3', !!tb.three);
    // beaucoup de combinaisons : cartes un peu plus petites, puis on fait défiler
    const tight = () => { tb.el.classList.remove('tight'); if (tb.felt.scrollHeight > tb.felt.clientHeight + 2) tb.el.classList.add('tight'); };
    tb.lay = () => {
      const P = tb.three ? tb.three.tags : null; let low = 0; if (!P || !tb.el.clientWidth) { tb.over.style.top = ''; tight(); return; }
      tb.el.classList.toggle('mini', tb.el.clientHeight < 262);
      tb.T.forEach((e, k) => { if (!P[k]) return; const w = e.offsetWidth / 2 + 4, x = U.clamp(P[k][0], w, tb.el.clientWidth - w); e.style.left = x + 'px'; e.style.top = P[k][1] + 'px'; low = Math.max(low, P[k][1] + e.offsetHeight / 2); });
      // la pioche se glisse entre les étiquettes du milieu et le bord quand il reste peu de hauteur
      tb.over.style.top = low + 3 + 'px'; tb.el.classList.toggle('low', tb.el.clientHeight - low < 178); tight();
    };
    tb.sync = () => { if (tb.three) tb.three.place(order); tb.lay(); };
    return tb;
  }
  /* Cartes qui volent : de la pioche à la main, de la main à la défausse */
  function flights(root, s, me) {
    const n = { r: s.round, d: s.deck.length, p: s.pile.length, h: s.hands.map(h => h.length), t: s.turn }, o = root._fl; root._fl = n; if (!o || o.r !== n.r || !root.isConnected || !root._tb) return;
    const tb = root._tb, box = tb.el.getBoundingClientRect(), seat = i => i === me ? root.querySelector('.ra-hand') || tb.mine : tb.tags.querySelector('[data-p="' + i + '"]'), at = e => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    const fly = (a, b, card) => { if (!a || !b || !Element.prototype.animate) return; const A = at(a), B = at(b), c = U.h('div.ra-fly', null, card); document.body.append(c); const k = c.animate([{ transform: 'translate(' + A[0] + 'px,' + A[1] + 'px) translate(-50%,-50%) scale(.8)' }, { transform: 'translate(' + (A[0] + B[0]) / 2 + 'px,' + ((A[1] + B[1]) / 2 - 24) + 'px) translate(-50%,-50%) scale(1.15) rotate(8deg)' }, { transform: 'translate(' + B[0] + 'px,' + B[1] + 'px) translate(-50%,-50%) scale(1)' }], { duration: 380, easing: 'ease-in-out' }); const end = () => c.remove(); k.onfinish = end; setTimeout(end, 700); };
    const D = tb.piles.querySelector('.deck .ra-c'), P = tb.piles.querySelector('.pile .ra-c'); if (!box.width) return;
    if (n.d === o.d - 1 && n.h[n.t] === o.h[n.t] + 1) fly(D, seat(n.t), cardEl(null));
    else if (n.p === o.p - 1 && n.h[n.t] === o.h[n.t] + 1) fly(P, seat(n.t), cardEl(null));
    else if (n.p === o.p + 1 && n.t !== o.t) fly(seat(o.t), P, cardEl(s.pile[s.pile.length - 1]));
  }
  function drawEnd(root, s) {
    root.append(U.h('div.ra-end', null, U.h('h2', null, s.res.w >= 0 ? pname(s, s.res.w) + ' a tout posé !' : 'La pioche est épuisée'),
      s.players.map((pl, i) => U.h('div.ra-er', { style: { '--pc': pl.color } }, U.h('div', null, U.h('b', null, pl.avatar + ' ' + pl.name), U.h('span', null, (s.res.pts[i] ? '+' + s.res.pts[i] : '0') + ' pts' + ' · total ' + s.tot[i] + (s.limit ? ' / ' + s.limit : ''))),
        U.h('div.ra-el', null, s.hands[i].slice().sort(sortBy.c).map(c => cardEl(c)))))));
  }
  window.__RAMI = { nameOf, why, meldOf, best, split, isJ, su, va, openState, fitsJoker, owed, layOf };
})();
