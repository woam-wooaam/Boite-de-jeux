/* Tape-taupe — 1 à 4 joueurs.
   Chacun sa grille (mêmes apparitions pour tous) ou une seule grille partagée (le plus rapide prend la bête).
   Raté = −1, combos ×2 / ×3, frénésie finale, bêtes spéciales, attaques (piment, glaçon), robots qui réagissent en direct. */
'use strict';
(function () {
  const FRENZY = 8000;          // les 8 dernières secondes
  const EXTRA = 15000;          // apparitions prévues après la fin (pour les horloges +3 s)
  const FREEZE = 1500;
  const CLAIM = 150;            // grille partagée : délai pour départager deux coups presque simultanés
  // m taupe, g taupe dorée, h casquée (2 coups), r lapin éclair, c horloge, p piment, i glaçon, b bombe, z hérisson
  const PTS = { m: 1, g: 3, h: 2, r: 5, c: 0, p: 0, i: 0, b: -2, z: -1 };
  const BAD = { b: 1, z: 1 };
  const ICON = { m: '🐹', g: '🌟', h: '🪖', r: '🐇', c: '⏰', p: '🌶️', i: '🧊', b: '💣', z: '🦔' };
  const BOT = {
    '1': { react: 620, spread: 260, hit: 0.72, trap: 0.3, miss: 0.25 },
    '2': { react: 450, spread: 160, hit: 0.85, trap: 0.12, miss: 0.1 },
    '3': { react: 300, spread: 90, hit: 0.97, trap: 0.03, miss: 0.02 },
  };

  /* ---------- dessins ---------- */
  const OUT = 'stroke="#3a2414" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"';
  const eyes = (ko) => ko
    ? '<path d="M35 39l9 9M44 39l-9 9M56 39l9 9M65 39l-9 9" ' + OUT + ' fill="none"/>'
    : '<circle cx="40" cy="44" r="5" fill="#1d120b"/><circle cx="60" cy="44" r="5" fill="#1d120b"/><circle cx="41.6" cy="42.4" r="1.7" fill="#fff"/><circle cx="61.6" cy="42.4" r="1.7" fill="#fff"/>';
  const dizzy = '<g fill="#ffd60a" ' + OUT.replace('4', '2.5') + '><path d="M22 18l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z"/><path d="M76 12l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z"/></g>';
  function moleSvg(body, belly, opt) {
    opt = opt || {};
    return '<path d="M18 112V58C18 30 34 16 50 16S82 30 82 58V112Z" fill="' + body + '" ' + OUT + '/>' +
      '<ellipse cx="50" cy="76" rx="21" ry="25" fill="' + belly + '"/>' +
      '<circle cx="31" cy="56" r="6" fill="#ff8fa3" opacity=".45"/><circle cx="69" cy="56" r="6" fill="#ff8fa3" opacity=".45"/>' +
      eyes(opt.ko) +
      '<ellipse cx="50" cy="54" rx="8.5" ry="6.5" fill="#ff8fa3" ' + OUT.replace('4', '3') + '/>' +
      '<path d="M44.5 61h11v8h-11z" fill="#fff" ' + OUT.replace('4', '2.5') + '/><path d="M50 61v8" stroke="#3a2414" stroke-width="2"/>' +
      '<ellipse cx="33" cy="86" rx="10" ry="7" fill="' + belly + '" ' + OUT.replace('4', '3') + '/><ellipse cx="67" cy="86" rx="10" ry="7" fill="' + belly + '" ' + OUT.replace('4', '3') + '/>' +
      (opt.ko ? dizzy : '');
  }
  const DRAW = {
    m: (ko) => moleSvg('#9c6b3f', '#e2c29c', { ko }),
    g: (ko) => moleSvg('#f2b705', '#fff1b8', { ko }) + (ko ? '' : '<path d="M33 24l4-16 9 10 4-12 4 12 9-10 4 16z" fill="#ffd60a" ' + OUT + '/><circle cx="50" cy="14" r="2.5" fill="#e63946"/><path d="M86 30l2 5 5 2-5 2-2 5-2-5-5-2 5-2z M14 64l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#fff"/>'),
    h: (ko, dent) => moleSvg('#8a5a35', '#dcbc94', { ko }) + (dent || ko ? '<path d="M40 22h20M50 14v16" stroke="#e63946" stroke-width="6" stroke-linecap="round"/>' + (ko ? '' : dizzy)
      : '<path d="M14 48C14 10 86 10 86 48Z" fill="#6a994e" ' + OUT + '/><path d="M8 48H92" ' + OUT.replace('4', '7') + '/><path d="M28 30c6-8 14-11 22-11" stroke="#a7c957" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="50" cy="30" r="5" fill="#ffd60a" ' + OUT.replace('4', '2.5') + '/>'),
    r: (ko) => '<path d="M36 34C30 22 28 4 36 2s10 16 8 30zM64 34C70 22 72 4 64 2s-10 16-8 30z" fill="#fff" ' + OUT + '/><path d="M36 30c-2-8-2-18 1-22M64 30c2-8 2-18-1-22" stroke="#ffb3c1" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M20 112V62C20 38 34 28 50 28S80 38 80 62V112Z" fill="#fff" ' + OUT + '/>' + (ko ? '<path d="M35 47l9 9M44 47l-9 9M56 47l9 9M65 47l-9 9" ' + OUT + ' fill="none"/>' : '<circle cx="40" cy="52" r="5" fill="#1d120b"/><circle cx="60" cy="52" r="5" fill="#1d120b"/><circle cx="41.6" cy="50.4" r="1.7" fill="#fff"/><circle cx="61.6" cy="50.4" r="1.7" fill="#fff"/>') +
      '<path d="M46 60h8l-4 5z" fill="#ff8fa3" ' + OUT.replace('4', '2.5') + '/><path d="M32 64h-14M32 68l-13 4M68 64h14M68 68l13 4" stroke="#3a2414" stroke-width="2"/><path d="M45 72h10v8H45z" fill="#fff" ' + OUT.replace('4', '2.5') + '/>' +
      '<path d="M70 18l-4 10h7l-6 12" stroke="#ffd60a" stroke-width="4" fill="none" stroke-linejoin="round"/>' + (ko ? dizzy : ''),
    z: (ko) => '<path d="M14 112V66L6 60 16 52 9 40 24 38 21 24 36 28 40 13 51 24 62 13 66 28 81 24 78 38 93 40 86 52 95 60 86 66V112Z" fill="#6b4a2b" ' + OUT + '/>' +
      '<ellipse cx="50" cy="72" rx="24" ry="22" fill="#ecd2ad" ' + OUT.replace('4', '3') + '/>' +
      (ko ? '<path d="M37 59l8 8M45 59l-8 8M55 59l8 8M63 59l-8 8" ' + OUT + ' fill="none"/>' : '<path d="M34 56l12 5M66 56l-12 5" ' + OUT + '/><circle cx="41" cy="65" r="4.5" fill="#1d120b"/><circle cx="59" cy="65" r="4.5" fill="#1d120b"/>') +
      '<circle cx="50" cy="76" r="5" fill="#1d120b"/><path d="M42 86q8-5 16 0" ' + OUT.replace('4', '3') + ' fill="none"/>',
    b: () => '<circle cx="50" cy="70" r="30" fill="#2b2d42" ' + OUT + '/><rect x="42" y="33" width="16" height="10" rx="3" fill="#8d99ae" ' + OUT.replace('4', '3') + '/>' +
      '<path d="M50 33c0-10 8-16 18-14" stroke="#3a2414" stroke-width="4" fill="none"/><path d="M74 8l3 7 7-2-4 6 6 4-7 1 1 7-5-5-5 5 1-7-7-1 6-4-4-6 7 2z" fill="#ff9f1c"/><circle cx="73" cy="17" r="3.5" fill="#fff3a8"/>' +
      '<path d="M36 58l9 4M64 58l-9 4" stroke="#fff" stroke-width="4" stroke-linecap="round"/><circle cx="41" cy="67" r="4" fill="#fff"/><circle cx="59" cy="67" r="4" fill="#fff"/><path d="M40 82q10-6 20 0" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/><ellipse cx="37" cy="52" rx="6" ry="4" fill="#fff" opacity=".25"/>',
    boom: () => '<path d="M50 6l9 22 22-12-8 24 24 4-20 14 18 18-25-3 2 25-17-18-14 20-4-25-24 6 14-21-20-12 24-4-8-24 22 13z" fill="#ff9f1c" ' + OUT + '/><path d="M50 30l6 14 14-6-5 14 14 3-12 8 10 11-15-2 1 14-10-11-9 12-2-15-14 4 8-12-12-8 14-2-4-14 13 8z" fill="#ffd60a"/>',
    c: (ko) => '<circle cx="28" cy="34" r="11" fill="#ffd60a" ' + OUT + '/><circle cx="72" cy="34" r="11" fill="#ffd60a" ' + OUT + '/><path d="M30 96l-8 12M70 96l8 12" ' + OUT + '/>' +
      '<circle cx="50" cy="66" r="32" fill="#e63946" ' + OUT + '/><circle cx="50" cy="66" r="24" fill="#fff" ' + OUT.replace('4', '3') + '/>' +
      '<path d="M50 66V50M50 66l11 6" ' + OUT.replace('4', '5') + '/><circle cx="50" cy="66" r="3" fill="#3a2414"/>' + (ko ? '<text x="50" y="30" text-anchor="middle" font-size="22" font-weight="900" fill="#2f9e44" stroke="#fff" stroke-width="1">+3 s</text>' : ''),
    p: (ko) => '<path d="M54 28c-4-10 2-18 12-18" stroke="#2f9e44" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M40 30c10-8 30-6 34 8 6 22-6 52-30 70-6 4-12 0-8-6 12-18 14-36 6-48-6-8-12-14-2-24z" fill="#e63946" ' + OUT + '/>' +
      '<path d="M48 40c4-4 10-4 14 0" stroke="#ff8fa3" stroke-width="4" fill="none" stroke-linecap="round"/>' + (ko ? '' : '<circle cx="52" cy="56" r="4" fill="#1d120b"/><circle cx="64" cy="56" r="4" fill="#1d120b"/><path d="M50 66q8 6 16 0" ' + OUT.replace('4', '3') + ' fill="none"/>') +
      '<path d="M20 42c-6-8 0-14-2-20 6 4 8 10 6 16M84 70c8-4 6-12 10-16-2 8-4 12-10 16" stroke="#ff9f1c" stroke-width="4" fill="none" stroke-linecap="round"/>',
    i: (ko) => '<rect x="18" y="30" width="64" height="64" rx="12" fill="#bde0fe" ' + OUT.replace('#3a2414', '#1d4e89') + '/><path d="M28 42h20M28 50h10" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M68 40l6 10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' +
      (ko ? '' : '<circle cx="40" cy="64" r="4.5" fill="#1d4e89"/><circle cx="60" cy="64" r="4.5" fill="#1d4e89"/><path d="M40 78q5-4 10 0t10 0" stroke="#1d4e89" stroke-width="3.5" fill="none"/>') +
      '<path d="M84 22l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM12 26l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z" fill="#fff"/>',
  };
  const svgCache = {};
  function sprite(t, ko, dent) {
    const key = t + (ko ? 1 : 0) + (dent ? 1 : 0);
    if (!svgCache[key]) {
      const body = t === 'b' && ko ? DRAW.boom() : DRAW[t](ko, dent);
      svgCache[key] = '<svg viewBox="0 0 100 112" preserveAspectRatio="xMidYMax meet">' + body + '</svg>';
    }
    return svgCache[key];
  }
  const HAMMER = '<svg viewBox="0 0 64 64"><path d="M30 26l20 30" stroke="#3a2414" stroke-width="12" stroke-linecap="round"/><path d="M30 26l20 30" stroke="#c98b4a" stroke-width="7" stroke-linecap="round"/><rect x="6" y="6" width="40" height="22" rx="6" transform="rotate(-34 26 17)" fill="#8d99ae" stroke="#3a2414" stroke-width="4"/></svg>';

  /* ---------- apparitions ---------- */
  function schedule(start, o) {
    const N = o.n * o.n, end = start + o.dur + EXTRA;
    const moles = []; let t = start, k = 0, clocks = 0;
    while (t < end - 600) {
      const prog = Math.min(1, (t - start) / o.dur), fz = t >= start + o.dur - FRENZY;
      const life = (1150 - prog * 450) * (fz ? 0.75 : 1);
      const busy = new Set(moles.filter(m => m.until > t - 80).map(m => m.i));
      const free = U.range(N).filter(i => !busy.has(i));
      if (free.length) {
        const r = Math.random();
        let ty = r < 0.10 ? 'b' : r < 0.17 ? 'z' : r < 0.23 ? 'g' : r < 0.31 ? 'h' : r < 0.35 ? 'r' : r < 0.38 ? 'c' : r < 0.41 ? 'p' : r < 0.44 ? 'i' : 'm';
        if (ty === 'c' && clocks >= 2) ty = 'm';
        if ((ty === 'p' || ty === 'i') && o.np < 2) ty = 'm';
        if (ty === 'c') clocks++;
        const lf = ty === 'r' ? 480 : ty === 'h' ? life + 400 : life;
        moles.push({ k: k++, i: U.choice(free), t: ty, at: Math.round(t), until: Math.round(t + lf) });
      }
      t += (820 - prog * 380 + Math.random() * 250) * (N > 9 ? 0.72 : 1) * (fz ? 0.55 : 1);
    }
    return { moles, end };
  }

  const sees = (m, p) => m.only == null || m.only === p;
  const doneBy = (s, p, k) => s.shared ? s.taken[k] != null : !!s.done[p][k];
  const dentKey = (s, p, k) => (s.shared ? 'x' : p) + ':' + k;
  const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function addPts(s, p, n) { s.scores[p] = Math.max(0, s.scores[p] + n); }
  // un trou est-il occupé (pour p) autour de l'instant now ?
  function holeBusy(s, p, i, now, before, after) {
    return s.moles.some(m => m.i === i && sees(m, p) && now >= m.at - before && now <= m.until + after);
  }

  function planMole(s, m) {
    s.players.forEach((pl, b) => {
      if (!pl.bot || !sees(m, b)) return;
      const L = BOT[lvRob(s, b)] || BOT['2'];
      const react = () => Math.max(160, L.react + (Math.random() * 2 - 1) * L.spread);
      if (BAD[m.t]) { if (Math.random() < L.trap) s.bq.push({ p: b, k: m.k, at: m.at + react() }); return; }
      if (Math.random() > L.hit) return;
      const at = m.at + react();
      if (at >= m.until) return;
      s.bq.push({ p: b, k: m.k, at });
      if (m.t === 'h') { const at2 = at + 160 + Math.random() * 160; if (at2 < m.until) s.bq.push({ p: b, k: m.k, at: at2 }); }
    });
    s.bq.sort((a, b) => a.at - b.at);
  }

  function attack(s, p, t, now) {
    const foes = s.players.map((_, q) => q).filter(q => q !== p && s.endP[q] > now);
    if (!foes.length) return;
    foes.forEach(q => {
      if (t === 'i') { s.frozen[q] = now + FREEZE; return; }
      for (let j = 0; j < 2; j++) {
        const at = now + 350 + j * 650;
        const free = U.range(s.n * s.n).filter(i => !s.moles.some(m => m.i === i && sees(m, q) && m.until > at - 120 && m.at < at + 1500));
        if (!free.length) continue;
        const m = { k: s.moles.length, i: U.choice(free), t: 'b', at, until: at + 1400, only: q };
        s.moles.push(m);
        planMole(s, m);
      }
    });
    s.att = { n: (s.att ? s.att.n : 0) + 1, from: p, t, at: now, to: foes };
    fx(s, t === 'i' ? 'flip' : 'boom');
  }

  // points, combo et effets d'une bête attrapée
  function award(s, p, m, now) {
    const st = s.st[p];
    const dk = dentKey(s, p, m.k);
    if (m.t === 'h' && !s.dent[dk]) { s.dent[dk] = 1; return true; }   // le casque tombe
    if (s.shared) s.taken[m.k] = p; else s.done[p][m.k] = 1;
    st.n[m.t] = (st.n[m.t] || 0) + 1;
    if (BAD[m.t]) { s.combo[p] = 0; st.bad++; addPts(s, p, PTS[m.t]); return true; }
    const c = ++s.combo[p]; st.hit++; st.best = Math.max(st.best, c);
    addPts(s, p, PTS[m.t] * (c >= 10 ? 3 : c >= 5 ? 2 : 1));
    if (m.t === 'c') s.endP[p] = Math.min(s.schedEnd - 400, s.endP[p] + 3000);
    if (m.t === 'p' || m.t === 'i') attack(s, p, m.t, now);
    return true;
  }

  function recap(s) {
    const acc = (st) => { const n = st.hit + st.miss + st.bad; return n ? Math.round(st.hit * 100 / n) : 0; };
    if (s.solo) {
      const st = s.st[0];
      const got = ['m', 'g', 'h', 'r', 'c'].filter(t => st.n[t]).map(t => ICON[t] + '×' + st.n[t]).join(' ');
      const bad = ['b', 'z'].filter(t => st.n[t]).map(t => ICON[t] + '×' + st.n[t]).join(' ');
      return 'Score : <b>' + s.scores[0] + '</b> points<div class="tp-recap1">🎯 Précision <b>' + acc(st) + ' %</b> · 🔥 Combo max <b>' + st.best + '</b></div>' +
        '<div class="tp-recap1">' + (got || '—') + (bad ? ' · ' + bad : '') + (st.miss ? ' · ✋ raté ×' + st.miss : '') + '</div>';
    }
    const order = s.players.map((_, i) => i).sort((a, b) => s.scores[b] - s.scores[a]);
    return '<table class="tp-recap"><tr><th></th><th>Points</th><th>🎯</th><th>🔥</th></tr>' + order.map(i => {
      const pl = s.players[i], st = s.st[i];
      return '<tr><td style="color:' + pl.color + '">' + esc(pl.avatar + ' ' + pl.name) + '</td><td><b>' + s.scores[i] + '</b></td><td>' + acc(st) + ' %</td><td>' + st.best + '</td></tr>';
    }).join('') + '</table>';
  }

  registerGame({
    id: 'taupe', fit: '.tp-solo, .tp-grid', name: 'Tape-taupe', emoji: '🐹', color: '#bc6c25',
    tag: 'Tape vite, vise juste, gare aux pièges', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Grilles', choices: [['own', 'Chacun la sienne'], ['shared', 'Une pour tous']], def: 'own' },
      { key: 'dur', label: 'Durée', choices: [['30', '30 s'], ['45', '45 s'], ['60', '60 s']], def: '45' },
      { key: 'size', label: 'Trous', choices: [['3', '3×3'], ['4', '4×4']], def: '3' },
      { key: 'lvl', label: 'Force des robots', choices: [['1', 'Maladroits'], ['2', 'Bons'], ['3', 'Experts']], def: '2' },
    ],
    rules: '<p>Tape les bêtes avant qu\'elles ne se cachent ! 🐹 <b>+1</b> · 🌟 taupe dorée <b>+3</b> · 🪖 casquée : <b>2 coups</b>, +2 · 🐇 lapin éclair, très rapide : <b>+5</b> · ⏰ <b>+3 secondes</b> rien que pour toi.</p>' +
      '<p>Pièges : 💣 <b>−2</b>, 🦔 hérisson <b>−1</b>. Taper dans un trou vide : <b>−1</b>. Vise bien !</p>' +
      '<p>🔥 <b>Combo</b> : 5 bêtes d\'affilée sans raté = points ×2, 10 = ×3. Un raté ou un piège remet le combo à zéro.</p>' +
      '<p>À plusieurs : 🌶️ envoie 2 bombes chez les autres, 🧊 gèle leurs grilles 1,5 s.</p>' +
      '<p>Les 8 dernières secondes, c\'est la <b>frénésie</b> : ça sort de partout ! « Une pour tous » : la même grille pour tout le monde, le plus rapide prend la bête.</p>',
    init(players, o, now) {
      const startAt = now + 3200, dur = (+o.dur || 45) * 1000, n = o.size === '4' ? 4 : 3;
      const sh = schedule(startAt, { n, dur, np: players.length });
      const np = players.length;
      return {
        players, moles: sh.moles, baseN: sh.moles.length, bp: 0, bq: [], n, dur, lvl: o.lvl || '2', shared: o.mode === 'shared' && np > 1,
        done: players.map(() => ({})), taken: {}, dent: {}, claims: {},
        scores: players.map(() => 0), combo: players.map(() => 0),
        st: players.map(() => ({ hit: 0, miss: 0, bad: 0, best: 0, n: {} })),
        endP: players.map(() => startAt + dur), frozen: players.map(() => 0), lastMiss: players.map(() => 0),
        startAt, schedEnd: sh.end, fz: false, att: null, cd: 4, solo: np === 1, over: false,
      };
    },
    score: (s, p) => s.scores[p],
    active: () => [],
    act(s, p, a, now) {
      if (s.over || !a || now < s.startAt || now > s.endP[p] + 200) return false;
      const st = s.st[p];
      if (a.miss != null) {                                   // tape dans un trou vide
        const i = +a.miss;
        if (!(i >= 0 && i < s.n * s.n) || now < s.frozen[p] || now - s.lastMiss[p] < 120) return false;
        if (holeBusy(s, p, i, now, 150, 400)) return false;   // une bête vient de passer : pas de pénalité
        s.lastMiss[p] = now; st.miss++; s.combo[p] = 0; addPts(s, p, lvMix(s, p, 0, -1, -2));
        return true;
      }
      const m = s.moles[a.k];
      if (!m || !sees(m, p) || now < m.at - 50 || now > m.until + 350 || doneBy(s, p, m.k) || now < s.frozen[p]) return false;
      if (s.shared) {
        // grille partagée : on attend un instant les autres coups, le premier tapé (heure du téléphone) gagne
        const c = s.claims[m.k] || (s.claims[m.k] = { first: now, c: [] });
        if (!c.c.some(x => x.p === p)) c.c.push({ p, t: Math.max(now - CLAIM, Math.min(now, +a.t || now)) });
        return false;
      }
      return award(s, p, m, now);
    },
    resolve(s, now) {
      let ch = false;
      for (const k in s.claims) {
        const c = s.claims[k];
        if (now - c.first < CLAIM) continue;
        delete s.claims[k];
        const m = s.moles[k], w = c.c.reduce((a, b) => b.t < a.t ? b : a);
        if (s.taken[k] == null && award(s, w.p, m, now)) ch = true;
      }
      return ch;
    },
    tick(s, now) {
      if (now < s.startAt) {
        const cd = Math.ceil((s.startAt - now) / 1000);
        if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; }
        return false;
      }
      let ch = false;
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); ch = true; }
      if (!s.fz && now >= s.startAt + s.dur - FRENZY) { s.fz = true; fx(s, 'go'); ch = true; }
      // robots : ils voient les bêtes sortir et réagissent (plus ou moins vite)
      while (s.bp < s.baseN && s.moles[s.bp].at <= now) { planMole(s, s.moles[s.bp]); s.bp++; }
      while (s.bq.length && s.bq[0].at <= now) { const h = s.bq.shift(); if (this.act(s, h.p, { k: h.k, t: h.at }, h.at)) ch = true; }
      if (s.shared && this.resolve(s, now)) ch = true;
      s.players.forEach((pl, b) => {
        const L = BOT[lvRob(s, b)] || BOT['2'];
        if (pl.bot && now < s.endP[b] && Math.random() < L.miss * 0.05) { if (this.act(s, b, { miss: U.rnd(s.n * s.n) }, now)) ch = true; }
      });
      if (now >= Math.max(...s.endP)) {
        s.over = true;
        const best = Math.max(...s.scores), w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
        if (s.solo) s.winners = [0]; else if (w.length > 1) s.draw = true; else s.winners = w;
        s.msg = recap(s);
        return true;
      }
      return ch;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      if (s.fz) return '🔥 <b>FRÉNÉSIE !</b>';
      return s.shared ? '⚡ Le plus rapide prend la bête !' : '🎯 Vise juste : un trou vide, c\'est −1';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._v = v;
      const key = s.gameNo + '|' + humans.join(',') + '|' + s.n;
      if (root._key !== key) {
        root._key = key; root.innerHTML = ''; root._att = s.att ? s.att.n : 0; root._rec = false;
        root._grids = [];
        const N = s.n * s.n;
        const mk = (p) => {
          const g = U.h('div.tp-grid', { style: { '--n': s.n } }), holes = [];
          const banner = U.h('div.tp-att.hidden');
          const pop = (h, txt, cls) => { const f = U.h('div.tp-float' + (cls ? '.' + cls : ''), null, txt); h.append(f); setTimeout(() => f.remove(), 750); };
          const hammer = (e) => {
            const r = g.getBoundingClientRect(), hm = U.h('div.tp-hammer', { html: HAMMER });
            hm.style.left = (e.clientX - r.left) + 'px'; hm.style.top = (e.clientY - r.top) + 'px';
            g.append(hm); setTimeout(() => hm.remove(), 260);
          };
          for (let i = 0; i < N; i++) {
            const mole = U.h('div.tp-mole');
            const h = U.h('div.tp-hole', null, U.h('div.tp-back'), U.h('div.tp-pit', null, mole), U.h('div.tp-lip'));
            h._mole = mole;
            U.tap(h, (e) => {
              const st = root._s, vv = root._v, now = vv.now();
              if (!humans.length || st.over || now < st.startAt || now > st.endP[p]) return;
              hammer(e);
              if (now < st.frozen[p]) { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); return; }
              const m = st.moles.find(x => x.i === i && sees(x, p) && now >= x.at - 50 && now <= x.until + 120 && !doneBy(st, p, x.k));
              if (m) {
                h.classList.remove('bonk'); void h.offsetWidth; h.classList.add('bonk');
                vv.send(p, { k: m.k, t: Math.round(now) });
                const dk = dentKey(st, p, m.k);
                if (m.t === 'h' && !st.dent[dk] && !h._dent) { h._dent = m.k; pop(h, '🪖 encore !', 'warn'); Sfx.play('tap'); return; }
                const c = BAD[m.t] ? 0 : st.combo[p] + 1, mult = c >= 10 ? 3 : c >= 5 ? 2 : 1;
                if (m.t === 'b') { pop(h, '−2', 'bad'); Sfx.play('boom'); g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); }
                else if (m.t === 'z') { pop(h, '−1 aïe !', 'bad'); Sfx.play('bad'); }
                else if (m.t === 'c') { pop(h, '+3 s', 'time'); Sfx.play('up'); }
                else if (m.t === 'p') { pop(h, '🌶️ !', 'att'); Sfx.play('crown'); }
                else if (m.t === 'i') { pop(h, '🧊 !', 'att'); Sfx.play('crown'); }
                else { pop(h, '+' + PTS[m.t] * mult + (mult > 1 ? ' ×' + mult : ''), mult > 1 ? 'combo' : ''); Sfx.play(m.t === 'g' || m.t === 'r' ? 'crown' : 'eat'); }
              } else if (!st.moles.some(x => x.i === i && sees(x, p) && now >= x.at - 150 && now <= x.until + 400)) {
                vv.send(p, { miss: i }); pop(h, '−1', 'bad'); Sfx.play('down');
              }
            });
            holes.push(h); g.append(h);
          }
          g.append(banner);
          root._grids.push({ p, holes, g, banner });
          return g;
        };
        root._timer = U.h('div.tp-timer');
        if (humans.length <= 1) {
          const p = humans.length ? humans[0] : 0;
          root._combo = U.h('div.tp-combo');
          const rec = Store.get('taupeRec:' + s.n + ':' + s.dur, 0);
          root.append(U.h('div.tp-top', null, root._timer, root._combo, rec && s.solo ? U.h('div.tp-rec', null, '🏆 ' + rec) : null));
          root.append(U.h('div.tp-solo' + (s.n === 4 ? '.n4' : ''), null, mk(p)));
          if (!humans.length) root._grids[0].spect = true;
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
          // bêtes visibles maintenant, par trou
          const live = st.moles.filter(x => now >= x.at && now <= x.until);
          root._grids.forEach(({ p, holes, g }) => {
            const ended = now > st.endP[p];
            const byHole = {};
            if (now >= st.startAt && !ended) live.forEach(x => { if (sees(x, p)) byHole[x.i] = x; });
            holes.forEach((h, i) => {
              const m = byHole[i];
              let k = '';
              if (m) {
                const ko = doneBy(st, p, m.k), dent = !!st.dent[dentKey(st, p, m.k)] || h._dent === m.k;
                k = m.t + (ko ? 'k' : '') + (dent ? 'd' : '') + (st.shared && ko ? st.taken[m.k] : '');
                if (h._k !== k) {
                  h._mole.innerHTML = sprite(m.t, ko, dent);
                  const who = st.shared && ko && st.taken[m.k] !== p ? st.players[st.taken[m.k]] : null;
                  h.style.setProperty('--who', who ? who.color : 'transparent');
                  h.classList.toggle('taken', !!who);
                }
              }
              if (h._k !== k) { h._k = k; h.classList.toggle('up', !!m); }
            });
            g.classList.toggle('frozen', now < st.frozen[p]);
            g.classList.toggle('frenzy', !!st.fz && !ended && !st.over);
            g.classList.toggle('ended', ended && !st.over);
          });
          const p0 = root._grids[0] ? root._grids[0].p : 0;
          const left = (p) => Math.max(0, Math.ceil((st.endP[p] - Math.max(now, st.startAt)) / 1000));
          root._timer.textContent = st.over ? '' : (st.fz ? '🔥 ' : '⏱️ ') + (humans.length > 1 ? Math.max(0, Math.ceil((st.startAt + st.dur - Math.max(now, st.startAt)) / 1000)) : left(p0)) + ' s';
          root._timer.classList.toggle('fz', !!st.fz);
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
      const mult = (c) => c >= 10 ? 3 : c >= 5 ? 2 : 1;
      if (root._combo) {
        const p = humans.length ? humans[0] : 0, c = s.combo[p];
        root._combo.innerHTML = '<b>' + s.scores[p] + '</b> pts' + (c >= 2 ? ' · 🔥 ' + c + (mult(c) > 1 ? ' <i>×' + mult(c) + '</i>' : '') : '');
        root._combo.classList.toggle('hot', mult(c) > 1);
      }
      root.querySelectorAll('.tp-name').forEach((el, k) => {
        const p = humans[k], c = s.combo[p], plus = s.endP[p] - (s.startAt + s.dur);
        el.innerHTML = esc(s.players[p].avatar + ' ' + s.players[p].name) + ' · <b>' + s.scores[p] + '</b>' + (c >= 5 ? ' 🔥×' + mult(c) : '') + (plus > 0 ? ' ⏰+' + plus / 1000 + 's' : '');
      });
      // attaque reçue : bandeau sur la grille visée
      if (s.att && s.att.n !== root._att) {
        root._att = s.att.n;
        const from = s.players[s.att.from];
        root._grids.forEach(G => {
          if (!s.att.to.includes(G.p)) return;
          G.banner.textContent = s.att.t === 'i' ? '🧊 Gelé par ' + from.name + ' !' : '🌶️ 2 bombes de ' + from.name + ' !';
          G.banner.classList.remove('hidden'); clearTimeout(G.bt); G.bt = setTimeout(() => G.banner.classList.add('hidden'), 1600);
          if (!s.players[G.p].bot) vibrate(120);
        });
      }
      // record personnel (seul sur ce téléphone)
      if (s.over && !root._rec && humans.length === 1) {
        root._rec = true;
        const k = 'taupeRec:' + s.n + ':' + s.dur, old = Store.get(k, 0), sc = s.scores[humans[0]];
        if (sc > old) { Store.set(k, sc); if (old > 0) setTimeout(() => toast('🏆 Nouveau record : ' + sc + ' points !', 3000), 600); }
      }
    },
  });
})();
