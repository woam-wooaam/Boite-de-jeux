/* Trios (façon Trio) — 2 à 4 joueurs : retrouve 3 cartes identiques en dévoilant les plus petites / plus grandes */
'use strict';
(function () {
  const DEAL = { 2: [10, 16], 3: [9, 9], 4: [7, 8] }; // [cartes par joueur, cartes au milieu]
  const RECALL = { '1': 0.45, '2': 0.75, '3': 0.95 };
  const CC = ['', '#ef476f', '#f78c6b', '#ffd166', '#06d6a0', '#118ab2', '#073b4c', '#e63946', '#8338ec', '#3a86ff', '#fb5607', '#2a9d8f', '#ff006e'];

  const available = (s, q) => s.hands[q].map((v, i) => i).filter(i => !s.rev.some(r => r.src === 'h' && r.p === q && r.i === i));
  function pick(s, q, side) {
    const av = available(s, q); if (!av.length) return -1;
    return side === 'min' ? av[0] : av[av.length - 1];       // la main est triée
  }
  function endTurn(s) {
    s.rev = []; s.phase = 'play';
    s.turn = (s.turn + 1) % s.players.length;
    if (!s.players[s.turn].bot) s.viewer = s.turn;
  }
  function memo(s, key, v) { s.known[key] = v; }

  function cardEl(v, opts = {}) {
    const el = U.h('button.tr-card' + (v ? '' : '.back') + (opts.cls ? '.' + opts.cls : ''), { style: v ? { '--cc': CC[v] } : null, disabled: !opts.onclick, onclick: opts.onclick });
    if (v) el.append(U.h('span.tr-n', null, String(v)), U.h('span.tr-c', null, String(v)));
    return el;
  }

  registerGame({
    id: 'trios', name: 'Trios', emoji: '🃏', color: '#8338ec',
    tag: 'Mémoire et déduction (façon Trio)', seats: { min: 2, max: 4 },
    options: [
      { key: 'win', label: 'Pour gagner', choices: [['3', '3 trios'], ['2', '2 trios']], def: '3' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tête en l\'air'], ['2', 'Bonne mémoire'], ['3', 'Éléphants']], def: '2' },
    ],
    rules: '<p>36 cartes : trois exemplaires de chaque nombre de <b>1 à 12</b>. Chacun a une main <b>triée</b> (que lui seul voit), le reste est face cachée au milieu.</p><p>À ton tour, révèle des cartes une par une :<br>• demande à <b>n\'importe quel joueur</b> (toi compris) sa carte <b>la plus petite</b> ou <b>la plus grande</b>,<br>• ou retourne une carte <b>du milieu</b>.</p><p>Continue tant que les cartes sont <b>identiques</b>. Trois pareilles = un <b>trio</b> gagné ! Une carte différente et ton tour s\'arrête : tout est remis en place… <b>mémorise bien</b> !</p><p>Victoire : 3 trios (ou 2 selon le réglage), ou tout de suite avec le <b>trio de 7</b> !</p>',
    init(players, o) {
      const np = players.length, [nh, nm] = DEAL[np];
      const deck = U.shuffle([].concat(...U.range(12).map(k => [k + 1, k + 1, k + 1])));
      const hands = players.map(() => deck.splice(0, nh).sort((a, b) => a - b));
      const mid = deck.splice(0, nm).map(v => ({ v, gone: false }));
      const fh = players.findIndex(p => !p.bot);
      return { players, hands, mid, trios: players.map(() => []), rev: [], turn: 0, viewer: fh < 0 ? 0 : fh, phase: 'play', need: +o.win || 3, lvl: o.lvl || '2', known: {}, over: false };
    },
    waiting: s => s.phase === 'play' ? [s.turn] : [],
    botDelay: 1000,
    privateFor: s => s.viewer,
    score: (s, p) => s.trios[p].length + '/' + s.need,
    act(s, p, a, now) {
      if (s.over || s.phase !== 'play' || p !== s.turn || !a) return false;
      let r;
      if (a.mid != null) {
        const m = s.mid[a.mid];
        if (!m || m.gone || s.rev.some(x => x.src === 'm' && x.i === a.mid)) return false;
        r = { src: 'm', i: a.mid, v: m.v };
        memo(s, 'm' + a.mid, m.v);
      } else if (a.ask != null && (a.side === 'min' || a.side === 'max')) {
        const q = a.ask; if (!s.hands[q]) return false;
        const i = pick(s, q, a.side); if (i < 0) return false;
        const again = s.rev.some(x => x.src === 'h' && x.p === q && x.side === a.side);
        r = { src: 'h', p: q, i, v: s.hands[q][i], side: a.side };
        if (!again) memo(s, 'h' + q + a.side, r.v);   // vraie extrémité de la main
      } else return false;
      s.rev.push(r);
      const first = s.rev[0].v;
      if (r.v !== first) { s.phase = 'fail'; s.nextAt = now + 2200; fx(s, 'bad'); return true; }
      if (s.rev.length === 3) {
        // trio ! on retire les cartes
        const byPlayer = {};
        s.rev.forEach(x => { if (x.src === 'm') s.mid[x.i].gone = true; else (byPlayer[x.p] = byPlayer[x.p] || []).push(x.i); });
        for (const q in byPlayer) { byPlayer[q].sort((a, b) => b - a).forEach(i => s.hands[q].splice(i, 1)); for (const k of ['min', 'max']) delete s.known['h' + q + k]; }
        s.trios[p].push(first); s.lastTrio = { p, v: first };
        fx(s, 'win');
        if (first === 7 || s.trios[p].length >= s.need) { s.over = true; s.winners = [p]; s.msg = first === 7 ? 'Le trio de 7 fait gagner tout de suite ! 🍀' : s.trios[p].length + ' trios : ' + s.trios[p].join(', '); s.overDelay = 1800; return true; }
        s.phase = 'trio'; s.nextAt = now + 2200;
        return true;
      }
      fx(s, 'good');
      return true;
    },
    tick(s, now) {
      if ((s.phase === 'fail' || s.phase === 'trio') && now >= s.nextAt) { endTurn(s); return true; }
      return false;
    },
    bot(s, p) {
      const a = this.botPlan(s, p);
      const ok = x => x && (x.mid != null ? (s.mid[x.mid] && !s.mid[x.mid].gone && !s.rev.some(r => r.src === 'm' && r.i === x.mid)) : pick(s, x.ask, x.side) >= 0);
      if (ok(a)) return a;
      const all = [];
      s.mid.forEach((m, i) => all.push({ mid: i }));
      s.players.forEach((_, q) => { all.push({ ask: q, side: 'min' }); all.push({ ask: q, side: 'max' }); });
      return U.choice(all.filter(ok)) || null;
    },
    botPlan(s, p) {
      const rec = RECALL[s.lvl] || 0.75;
      const hand = s.hands[p];
      const midKnown = [];      // positions du milieu dont le robot se souvient
      s.mid.forEach((m, i) => { if (!m.gone && s.known['m' + i] != null && Math.random() < rec) midKnown.push({ i, v: s.known['m' + i] }); });
      const revM = new Set(s.rev.filter(x => x.src === 'm').map(x => x.i));
      const midAt = v => midKnown.filter(x => x.v === v && !revM.has(x.i));
      const extremes = [];      // extrémités connues des autres joueurs
      s.players.forEach((_, q) => { if (q === p) return; for (const side of ['min', 'max']) { const k = s.known['h' + q + side]; if (k != null && Math.random() < rec) extremes.push({ q, side, v: k }); } });
      const own = side => { const i = pick(s, p, side); return i < 0 ? null : hand[i]; };
      const randomMid = () => { const c = s.mid.map((m, i) => (!m.gone && !revM.has(i) && s.known['m' + i] == null) ? i : -1).filter(i => i >= 0); const all = s.mid.map((m, i) => (!m.gone && !revM.has(i)) ? i : -1).filter(i => i >= 0); const pool = c.length ? c : all; return pool.length ? { mid: U.choice(pool) } : null; };
      if (!s.rev.length) {
        // choisir une valeur cible
        const cnt = {}; hand.forEach(v => cnt[v] = (cnt[v] || 0) + 1);
        midKnown.forEach(x => cnt[x.v] = (cnt[x.v] || 0) + 1);
        extremes.forEach(x => cnt[x.v] = (cnt[x.v] || 0) + 0.8);
        let best = null, bs = 0;
        for (const v in cnt) { const sc = cnt[v] + (+v === 7 ? 0.5 : 0); if (sc > bs) { bs = sc; best = +v; } }
        if (best != null && bs >= 2) {
          if (own('min') === best) return { ask: p, side: 'min' };
          if (own('max') === best) return { ask: p, side: 'max' };
          const m = midAt(best); if (m.length) return { mid: m[0].i };
          const e = extremes.find(x => x.v === best); if (e) return { ask: e.q, side: e.side };
        }
        return Math.random() < 0.5 && hand.length ? { ask: p, side: Math.random() < 0.5 ? 'min' : 'max' } : (randomMid() || { ask: p, side: 'min' });
      }
      const V = s.rev[0].v;
      if (own('min') === V) return { ask: p, side: 'min' };
      if (own('max') === V) return { ask: p, side: 'max' };
      const m = midAt(V); if (m.length) return { mid: m[0].i };
      const e = extremes.find(x => x.v === V && pick(s, x.q, x.side) >= 0 && s.hands[x.q][pick(s, x.q, x.side)] === V);
      if (e) return { ask: e.q, side: e.side };
      // pari : petits nombres → plus petites cartes des autres, grands → plus grandes
      const others = s.players.map((_, q) => q).filter(q => q !== p && available(s, q).length);
      if (others.length && (V <= 3 || V >= 10) && Math.random() < 0.7) return { ask: U.choice(others), side: V <= 3 ? 'min' : 'max' };
      return randomMid() || (others.length ? { ask: U.choice(others), side: 'min' } : { ask: p, side: 'min' });
    },
    status(s, v) {
      if (s.over) return '';
      if (s.phase === 'fail') return '❌ Raté ! Les cartes retournent à leur place…';
      if (s.phase === 'trio') return '🎉 Trio de <b>' + s.lastTrio.v + '</b> pour ' + U.esc(s.players[s.lastTrio.p].name) + ' !';
      const ex = s.rev.length ? '· cherche des <b>' + s.rev[0].v + '</b> (' + s.rev.length + '/3)' : '';
      return turnStatus(s, v, ex);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const me = v.me.length ? v.me[0] : -1;
      const my = me >= 0 && s.phase === 'play' && canPlay(s, v, me) && s.turn === me;
      const revOf = q => s.rev.filter(x => x.src === 'h' && x.p === q);
      const trioBadges = q => U.h('span.tr-trios', null, s.trios[q].map(t => U.h('i', { style: { '--cc': CC[t] } }, String(t))));
      // autres joueurs
      const opps = U.h('div.tr-opps.n' + (s.players.length - (me >= 0 ? 1 : 0)));
      s.players.forEach((pl, q) => {
        if (q === me) return;
        const av = available(s, q).length;
        const box = U.h('div.tr-opp' + (q === s.turn ? '.cur' : ''), { style: { '--pc': pl.color } },
          U.h('div.tr-oh', null, U.h('span', null, pl.avatar + ' ' + pl.name), trioBadges(q)),
          U.h('div.tr-ohand', null, U.h('span.tr-cnt', null, '🂠 × ' + s.hands[q].length), revOf(q).map(x => cardEl(x.v, { cls: 'mini' }))),
          my && av ? U.h('div.tr-ask', null,
            U.h('button', { onclick: () => v.send(me, { ask: q, side: 'min' }) }, '▼ plus petite'),
            U.h('button', { onclick: () => v.send(me, { ask: q, side: 'max' }) }, '▲ plus grande')) : null);
        opps.append(box);
      });
      root.append(opps);
      // milieu
      const mid = U.h('div.tr-mid');
      s.mid.forEach((m, i) => {
        if (m.gone) { mid.append(U.h('span.tr-gone')); return; }
        const r = s.rev.find(x => x.src === 'm' && x.i === i);
        mid.append(cardEl(r ? m.v : 0, { cls: r ? 'flip' : '', onclick: my && !r ? () => v.send(me, { mid: i }) : null }));
      });
      root.append(U.h('div.bn-title', null, '🂠 Milieu'), mid);
      // ma main
      if (me < 0) return;
      const mine = revOf(me).map(x => x.i);
      const hand = U.h('div.tr-hand');
      s.hands[me].forEach((val, i) => hand.append(cardEl(val, { cls: mine.includes(i) ? 'out' : 'own' })));
      root.append(U.h('div.bn-title', null, 'Ta main ', trioBadges(me)), hand);
      if (my && available(s, me).length) root.append(U.h('div.tr-ask.mine', null,
        U.h('button', { onclick: () => v.send(me, { ask: me, side: 'min' }) }, '▼ Montrer ma plus petite'),
        U.h('button', { onclick: () => v.send(me, { ask: me, side: 'max' }) }, '▲ Montrer ma plus grande')));
    },
  });
})();
