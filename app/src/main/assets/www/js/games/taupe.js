/* Tape-taupe — 1 à 4 joueurs, chacun sa grille, mêmes apparitions pour tous */
'use strict';
(function () {
  const DUR = 40000;
  const SKILL = { '1': 0.45, '2': 0.7, '3': 0.88 };
  const EMO = { m: '🐹', g: '🌟', b: '💣' };
  const PTS = { m: 1, g: 3, b: -2 };

  function schedule(start) {
    const moles = []; let t = start, k = 0;
    while (t < start + DUR - 600) {
      const prog = (t - start) / DUR;
      const life = 1150 - prog * 500;
      const busy = new Set(moles.filter(m => m.until > t).map(m => m.i));
      const free = U.range(9).filter(i => !busy.has(i));
      if (free.length) {
        const r = Math.random();
        moles.push({ k: k++, i: U.choice(free), t: r < 0.08 ? 'g' : r < 0.2 ? 'b' : 'm', at: Math.round(t), until: Math.round(t + life) });
      }
      t += 820 - prog * 380 + Math.random() * 250;
    }
    return moles;
  }

  registerGame({
    id: 'taupe', name: 'Tape-taupe', emoji: '🐹', color: '#bc6c25',
    tag: 'Tape vite, évite les bombes', seats: { min: 1, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Maladroits'], ['2', 'Bons'], ['3', 'Experts']], def: '2' }],
    rules: '<p>Des petites bêtes 🐹 sortent des trous : <b>tape-les</b> avant qu\'elles ne se cachent ! (+1)</p><p>🌟 L\'étoile vaut <b>+3</b>. 💣 La bombe fait perdre <b>2 points</b> : ne la touche pas !</p><p>Chaque joueur a sa grille, avec exactement les mêmes apparitions : le meilleur score au bout de 40 secondes gagne.</p>',
    init(players, o, now) {
      const startAt = now + 3200;
      const moles = schedule(startAt);
      const skill = SKILL[o.lvl] || 0.7;
      const botHits = [];
      players.forEach((p, i) => {
        if (!p.bot) return;
        moles.forEach(m => {
          if (m.t === 'b') { if (Math.random() < 0.05) botHits.push({ p: i, k: m.k, at: m.at + 500 }); return; }
          if (Math.random() < skill) { const at = m.at + 330 + Math.random() * 500; if (at < m.until) botHits.push({ p: i, k: m.k, at }); }
        });
      });
      botHits.sort((a, b) => a.at - b.at);
      return { players, moles, hits: players.map(() => []), scores: players.map(() => 0), startAt, endAt: startAt + DUR, cd: 4, botHits, solo: players.length === 1, over: false };
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || a.k == null || now < s.startAt) return false;
      const m = s.moles[a.k];
      if (!m || now < m.at - 50 || now > m.until + 350 || s.hits[p].includes(m.k)) return false;
      s.hits[p].push(m.k); s.scores[p] += PTS[m.t];
      fx(s, m.t === 'b' ? 'boom' : m.t === 'g' ? 'crown' : 'eat');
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
      while (s.botHits.length && s.botHits[0].at <= now) { const h = s.botHits.shift(); if (this.act(s, h.p, { k: h.k }, h.at)) ch = true; }
      if (now >= s.endAt) {
        s.over = true;
        const best = Math.max(...s.scores), w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
        if (s.solo) { s.winners = [0]; s.msg = 'Score : <b>' + s.scores[0] + '</b> points'; }
        else if (w.length > 1) s.draw = true; else s.winners = w;
        return true;
      }
      return ch;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      return '🐹 +1 · 🌟 +3 · 💣 −2';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._v = v;
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        root._grids = [];
        const mk = (p) => {
          const g = U.h('div.tp-grid'), holes = [];
          for (let i = 0; i < 9; i++) {
            const h = U.h('div.tp-hole', null, U.h('span.tp-mole'));
            U.tap(h, () => {
              const st = root._s, now = root._v.now();
              const m = st.moles.find(x => x.i === i && now >= x.at - 50 && now <= x.until + 120 && !st.hits[p].includes(x.k));
              if (m) { h.classList.add('bonk'); setTimeout(() => h.classList.remove('bonk'), 250); root._v.send(p, { k: m.k }); }
            });
            holes.push(h); g.append(h);
          }
          root._grids.push({ p, holes });
          return g;
        };
        root._timer = U.h('div.tp-timer');
        if (humans.length <= 1) {
          root.append(root._timer);
          if (humans.length) root.append(U.h('div.tp-solo', null, mk(humans[0])));
        } else {
          const zones = U.h('div.db-zones.n' + humans.length);
          humans.forEach((p, k) => {
            const flip = humans.length === 2 ? k === 0 : k < 2;
            const z = U.h('div.db-zone' + (flip ? '.flip' : ''), { style: { '--pc': s.players[p].color } }, U.h('div.db-zname.tp-name'), mk(p));
            zones.append(z);
          });
          zones.append(U.h('div.db-mid', null, root._timer));
          root.append(zones);
        }
        root._count = U.h('div.db-count.hidden'); root.append(root._count);
        const loop = () => {
          if (!root.isConnected || root._key !== key) return;
          const st = root._s, now = root._v.now();
          root._grids.forEach(({ p, holes }) => holes.forEach((h, i) => {
            const m = now >= st.startAt && st.moles.find(x => x.i === i && now >= x.at && now <= x.until);
            const up = m && !st.hits[p].includes(m.k);
            const mole = h.firstChild;
            const e = m ? (up ? EMO[m.t] : (m.t === 'b' ? '💥' : '😵')) : '';
            if (mole.textContent !== e) mole.textContent = e;
            h.classList.toggle('up', !!m);
          }));
          root._timer.textContent = st.over ? '' : '⏱️ ' + Math.max(0, Math.ceil((st.endAt - Math.max(now, st.startAt)) / 1000)) + ' s';
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
      root.querySelectorAll('.tp-name').forEach((el, k) => { const p = humans[k]; el.textContent = s.players[p].avatar + ' ' + s.players[p].name + ' · ' + s.scores[p]; });
    },
  });
})();
