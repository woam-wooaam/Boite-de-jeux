/* Dessine et devine — 2 à 4 joueurs : l'un dessine, les autres devinent */
'use strict';
(function () {
  const COLORS = ['#1d1d1d', '#e63946', '#f77f00', '#ffd60a', '#2a9d8f', '#3a86ff', '#8338ec', '#8d5524', '#ffffff'];
  const SIZES = [7, 16, 34];
  const CHOOSE_MS = 15000, REVEAL_MS = 4500, MAXPTS = 24000;
  const BOT_FIND = { '1': [0.5, 0.55, 0.97], '2': [0.75, 0.35, 0.9], '3': [0.92, 0.2, 0.7] };   // [chance, début, fin] (fraction du temps)

  const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe')
    .replace(/[’']/g, ' ').replace(/[-_.]/g, ' ').replace(/^\s*(le|la|les|l|un|une|des|du|de)\s+/, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  const sing = w => w.length > 3 ? w.replace(/(s|x)$/, '') : w;
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 1) return 2;
    const d = U.range(b.length + 1);
    for (let i = 1; i <= a.length; i++) { let prev = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = t; } }
    return d[b.length];
  }

  let WORDS = null;
  function words() {
    if (WORDS) return WORDS;
    WORDS = String(window.DESSIN_MOTS || 'chat|🐱|1\nmaison|🏠|1\nsoleil|☀️|1').trim().split('\n').map(l => { const [w, e, n] = l.split('|'); return { w: w.trim(), e: (e || '').trim(), n: +n || 1 }; });
    return WORDS;
  }

  /* ---------- croquis des robots : contour de l'emoji ---------- */
  const SKETCH = {};
  function sketchOf(emoji) {
    if (SKETCH[emoji]) return SKETCH[emoji];
    let out = [];
    try {
      if (typeof document !== 'undefined' && emoji) {
        const N = 150, cv = document.createElement('canvas'); cv.width = cv.height = N;
        const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.textAlign = 'center'; cx.textBaseline = 'middle';
        cx.font = '118px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
        cx.fillText(emoji, N / 2, N / 2 + 6);
        const im = cx.getImageData(0, 0, N, N).data;
        const A = i => im[i * 4 + 3], Lu = i => (im[i * 4] * 3 + im[i * 4 + 1] * 6 + im[i * 4 + 2]) / 10;
        const edge = new Uint8Array(N * N);
        for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
          const i = y * N + x; if (A(i) < 110) continue;
          const nb = [i - 1, i + 1, i - N, i + N];
          if (nb.some(j => A(j) < 110)) { edge[i] = 1; continue; }
          if (Math.abs(Lu(i) - Lu(i + 1)) > 75 || Math.abs(Lu(i) - Lu(i + N)) > 75) edge[i] = 2;
        }
        const seen = new Uint8Array(N * N), strokes = [];
        const D8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
        for (let s0 = 0; s0 < N * N; s0++) {
          if (!edge[s0] || seen[s0]) continue;
          const pts = []; let cur = s0, dir = 0;
          while (cur >= 0) {
            seen[cur] = 1; pts.push(cur % N, (cur / N) | 0);
            let nx = -1;
            for (let r = 1; r <= 2 && nx < 0; r++) for (let k = 0; k < 8 && nx < 0; k++) {
              const [dx, dy] = D8[(dir + k) % 8], x = (cur % N) + dx * r, y = ((cur / N) | 0) + dy * r;
              if (x < 0 || y < 0 || x >= N || y >= N) continue;
              const j = y * N + x; if (edge[j] && !seen[j]) { nx = j; dir = (dir + k + 7) % 8; }
            }
            cur = nx;
          }
          if (pts.length < 12) continue;
          // couleur du trait : celle de l'emoji à cet endroit
          const i0 = pts[1] * N + pts[0];
          const rgb = [im[i0 * 4], im[i0 * 4 + 1], im[i0 * 4 + 2]];
          let best = 0, bd = 1e9;
          COLORS.slice(0, 8).forEach((h, k) => { const c = [1, 3, 5].map(o => parseInt(h.substr(o, 2), 16)); const d = (c[0] - rgb[0]) ** 2 + (c[1] - rgb[1]) ** 2 + (c[2] - rgb[2]) ** 2; if (d < bd) { bd = d; best = k; } });
          const col = edge[i0] === 1 ? 0 : best;
          const sc = 900 / N, simple = [];
          for (let k = 0; k < pts.length; k += 4) simple.push(Math.round(50 + pts[k] * sc), Math.round(50 + pts[k + 1] * sc));
          strokes.push({ c: col, w: edge[i0] === 1 ? 1 : 0, pts: simple });
        }
        strokes.sort((a, b) => b.w - a.w || b.pts.length - a.pts.length);
        let total = 0;
        for (const st of strokes) { if (total > 3000) break; out.push(st); total += st.pts.length / 2; }
      }
    } catch (e) { out = []; }
    if (!out.length) {
      // pas de dessin possible ici : un gribouillis
      const pts = []; for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2; pts.push(Math.round(500 + Math.cos(t) * 300), Math.round(500 + Math.sin(t) * 300)); }
      out = [{ c: 0, w: 1, pts }];
    }
    SKETCH[emoji] = out;
    return out;
  }

  const humansOf = s => s.players.map((p, i) => p.bot ? -1 : i).filter(i => i >= 0);
  const guessers = s => s.players.map((_, i) => i).filter(i => i !== s.drawer && !s.players[i].resigned);

  function newTurn(s, now) {
    s.drawer = s.order[s.turnIdx];
    const pool = words().filter(x => s.words === 'tous' || x.n === 1);
    const used = new Set(s.usedW);
    const fresh = pool.filter(x => !used.has(x.w));
    s.choices = U.shuffle((fresh.length >= 3 ? fresh : pool).slice()).slice(0, 3).map(x => [x.w, x.e]);
    s.phase = 'choose'; s.chooseEnd = now + CHOOSE_MS;
    s.word = null; s.emoji = null; s.strokes = []; s.ver = (s.ver || 0) + 1;
    s.found = []; s.chat = []; s.hint = []; s.botPlan = null; s.sk = null; s.npts = 0;
  }

  function pickWord(s, i, now) {
    const ch = s.choices[i]; if (!ch) return false;
    s.word = ch[0]; s.emoji = ch[1]; s.usedW.push(ch[0]);
    s.phase = 'draw'; s.startAt = now + 1200; s.endAt = s.startAt + s.dur;
    // plan des robots qui devinent
    const [chance, a, b] = BOT_FIND[s.lvl] || BOT_FIND['2'];
    s.botPlan = guessers(s).filter(p => s.players[p].bot).map(p => ({
      p, findAt: Math.random() < chance ? s.startAt + s.dur * (a + Math.random() * (b - a)) : Infinity,
      wrong: U.range(1 + U.rnd(3)).map(() => s.startAt + s.dur * (0.15 + Math.random() * 0.6)).sort((x, y) => x - y),
    }));
    // croquis du robot dessinateur
    if (s.players[s.drawer].bot) s.sk = { n: 0, k: 0, j: 0 };
    fx(s, 'go');
    return true;
  }

  function addFound(s, p, now) {
    const pts = [10, 8, 6, 5][s.found.length] || 5;
    s.found.push({ p, pts });
    s.total[p] += pts; s.total[s.drawer] += 3;
    s.chat.push({ p, ok: 1 });
    fx(s, 'good');
    if (guessers(s).every(g => s.found.some(f => f.p === g))) s.endAt = Math.min(s.endAt, now + 1500);
  }

  function endTurn(s, now) { s.phase = 'reveal'; s.revealEnd = now + REVEAL_MS; s.botPlan = null; fx(s, s.found.length ? 'crown' : 'lose'); }

  registerGame({
    id: 'dessine', name: 'Dessine et devine', emoji: '🎨', color: '#8338ec',
    tag: 'Un joueur dessine, les autres devinent', seats: { min: 2, max: 4 },
    options: [
      { key: 'rounds', label: 'Tours', choices: [['1', 'Chacun dessine 1 fois'], ['2', '2 fois'], ['3', '3 fois']], def: '2' },
      { key: 'dur', label: 'Temps pour dessiner', choices: [['60', '1 min'], ['80', '1 min 20'], ['100', '1 min 40']], def: '80' },
      { key: 'words', label: 'Mots', choices: [['facile', 'Faciles'], ['tous', 'Tous']], def: 'facile' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Myopes'], ['2', 'Futés'], ['3', 'Devins']], def: '2' },
    ],
    rules: '<p>Chacun son tour, un joueur <b>choisit un mot parmi 3</b> et le <b>dessine</b>. Les autres tapent leurs propositions : le premier qui trouve gagne <b>10 points</b>, puis 8, 6, 5. Le dessinateur gagne <b>3 points</b> par joueur qui trouve.</p>' +
      '<p>Interdit d\'écrire des lettres ou des chiffres sur le dessin ! Au fil du temps, des lettres du mot apparaissent pour aider.</p>' +
      '<p>Sur un seul téléphone : le dessinateur garde le mot secret (maintiens le bouton 👁 pour le revoir), les autres crient leurs réponses et le dessinateur touche le nom de celui qui a trouvé.</p>' +
      '<p>Les robots dessinent à leur façon et devinent… comme ils peuvent !</p>',
    init(players, o, now) {
      now = now || Date.now();
      const rounds = +o.rounds || 2;
      const s = {
        players, rounds, dur: (+o.dur || 80) * 1000, words: o.words || 'facile', lvl: o.lvl || '2', local: !!o.$local,
        order: [], turnIdx: 0, usedW: [], total: players.map(() => 0), over: false,
      };
      for (let r = 0; r < rounds; r++) players.forEach((_, i) => s.order.push(i));
      newTurn(s, now);
      return s;
    },
    privateFor: s => s.local && s.phase === 'choose' && !s.players[s.drawer].bot ? s.drawer : null,
    active: s => s.over ? [] : [s.drawer],
    noTurnToast: s => s.phase !== 'choose',
    score: (s, p) => s.total[p],
    waiting: s => s.phase === 'choose' ? [s.drawer] : [],
    botDelay: 1600,
    bot: (s) => ({ pick: U.rnd(s.choices.length) }),
    act(s, p, a, now) {
      if (s.over || !a) return false;
      if (a.pick != null) {
        if (s.phase !== 'choose' || p !== s.drawer) return false;
        return pickWord(s, +a.pick, now);
      }
      if (s.phase !== 'draw') return false;
      if (a.line) {
        if (p !== s.drawer || now < s.startAt - 500 || now > s.endAt) return false;
        const L = a.line; if (!Array.isArray(L) || L.length < 5 || L.length > 600) return false;
        const id = L[0] | 0, c = U.clamp(L[1] | 0, 0, COLORS.length - 1), w = U.clamp(L[2] | 0, 0, SIZES.length - 1);
        const pts = []; for (let k = 3; k + 1 < L.length; k += 2) pts.push(U.clamp(L[k] | 0, 0, 1000), U.clamp(L[k + 1] | 0, 0, 1000));
        if (!pts.length || s.npts + pts.length / 2 > MAXPTS) return false;
        const last = s.strokes[s.strokes.length - 1];
        if (last && last[0] === id) last.push(...pts); else s.strokes.push([id, c, w, ...pts]);
        s.npts = (s.npts || 0) + pts.length / 2;
        return true;
      }
      if (a.undo || a.clear) {
        if (p !== s.drawer || !s.strokes.length) return false;
        if (a.clear) s.strokes = []; else s.strokes.pop();
        s.npts = s.strokes.reduce((t, x) => t + (x.length - 3) / 2, 0);
        s.ver++;
        return true;
      }
      if (a.award != null) {
        // un seul téléphone : le dessinateur désigne qui a trouvé (réponse dite à voix haute)
        const q = +a.award;
        if (!s.local || q === s.drawer || !s.players[q] || s.found.some(f => f.p === q) || now < s.startAt) return false;
        addFound(s, q, now); return true;
      }
      if (a.guess != null) {
        if (p === s.drawer || s.found.some(f => f.p === p) || now < s.startAt) return false;
        const g = String(a.guess).slice(0, 40).trim(); if (!g) return false;
        const n = norm(g), w = norm(s.word);
        if (n === w || sing(n) === sing(w)) addFound(s, p, now);
        else {
          s.chat.push({ p, t: g, close: w.length >= 4 && lev(sing(n), sing(w)) <= 1 ? 1 : 0 });
          if (s.chat.length > 30) s.chat.splice(0, s.chat.length - 30);
          fx(s, 'tap');
        }
        return true;
      }
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      let ch = false;
      if (s.phase === 'choose') {
        if (now >= s.chooseEnd) { pickWord(s, U.rnd(s.choices.length), now); return true; }
        const tag = 'c' + Math.ceil((s.chooseEnd - now) / 1000); if (tag !== s.tag) { s.tag = tag; ch = true; }
        return ch;
      }
      if (s.phase === 'draw') {
        if (now >= s.endAt) { endTurn(s, now); return true; }
        const f = (now - s.startAt) / s.dur;
        // indices : des lettres apparaissent
        const letters = s.word.split('').map((c, i) => /[a-zà-ÿœ]/i.test(c) ? i : -1).filter(i => i >= 0 && !s.hint.includes(i));
        const want = (f > 0.45 ? 1 : 0) + (f > 0.7 ? 1 : 0) + (f > 0.85 && s.word.length > 6 ? 1 : 0);
        if (s.hint.length < want && letters.length > 1) { s.hint.push(U.choice(letters)); ch = true; fx(s, 'flip'); }
        // robot qui dessine
        if (s.sk && now >= s.startAt && (!s.sk.t || now - s.sk.t > 160)) {
          s.sk.t = now;
          const sk = sketchOf(s.emoji), total = sk.reduce((t, x) => t + x.pts.length / 2, 0);
          const target = Math.min(total, Math.ceil(total * Math.min(1, (now - s.startAt) / (s.dur * 0.55))));
          while (s.sk.n < target && s.sk.k < sk.length) {
            const st = sk[s.sk.k];
            if (s.sk.j === 0) s.strokes.push([1000 + s.sk.k, st.c, st.w]);
            const cur = s.strokes[s.strokes.length - 1];
            cur.push(st.pts[s.sk.j * 2], st.pts[s.sk.j * 2 + 1]);
            s.sk.j++; s.sk.n++;
            if (s.sk.j * 2 >= st.pts.length) { s.sk.k++; s.sk.j = 0; }
            ch = true;
          }
        }
        // robots qui devinent
        if (s.botPlan) for (const b of s.botPlan) {
          if (s.found.some(f => f.p === b.p)) continue;
          if (now >= b.findAt) { addFound(s, b.p, now); ch = true; continue; }
          if (b.wrong.length && now >= b.wrong[0]) {
            b.wrong.shift();
            const alt = U.choice(words().filter(x => x.w !== s.word)).w;
            s.chat.push({ p: b.p, t: alt, close: 0 }); ch = true;
          }
        }
        const tag = 'd' + Math.ceil((s.endAt - now) / 1000); if (tag !== s.tag) { s.tag = tag; ch = true; }
        return ch;
      }
      if (s.phase === 'reveal' && now >= s.revealEnd) {
        s.turnIdx++;
        if (s.turnIdx >= s.order.length) {
          s.over = true; const max = Math.max(...s.total);
          s.winners = s.players.map((_, i) => i).filter(i => s.total[i] === max);
          if (s.winners.length === s.players.length) { s.draw = true; s.winners = []; }
          s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : <b>' + s.total[i] + '</b> pts').join('<br>');
          return true;
        }
        newTurn(s, now); return true;
      }
      return false;
    },
    status(s) {
      if (s.over) return '';
      const head = 'Tour ' + (s.turnIdx + 1) + '/' + s.order.length + ' · ✏️ ' + pname(s, s.drawer);
      if (s.phase === 'choose') return head + ' choisit un mot…';
      if (s.phase === 'draw') return head + ' · ⏱️ <b>' + Math.max(0, Math.ceil((s.endAt - s.now) / 1000)) + ' s</b>';
      return head + ' · c\'était…';
    },
    render(root, s, v) {
      const mine = v.me.filter(i => !s.players[i].bot);
      const amDrawer = mine.includes(s.drawer) && !s.players[s.drawer].bot;
      if (s.phase === 'choose') { root._key = null; return renderChoose(root, s, v, mine); }
      root._ckey = null;
      if (s.phase === 'reveal') { root._key = null; if (root._rkey !== s.gameNo + '|' + s.turnIdx) { root._rkey = s.gameNo + '|' + s.turnIdx; renderReveal(root, s); } return; }
      root._rkey = null;
      renderDraw(root, s, v, mine, amDrawer);
    },
  });

  function renderChoose(root, s, v, mine) {
    const d = s.players[s.drawer], me = mine.includes(s.drawer) && !d.bot;
    const key = 'c|' + s.gameNo + '|' + s.turnIdx + '|' + me;
    if (root._ckey !== key) {
      root._ckey = key; root.innerHTML = '';
      root._ctime = U.h('div.dd-ptime');
      if (me) root.append(U.h('div.dd-pick', null, U.h('div.dd-pt', null, 'Choisis le mot à dessiner'),
        s.choices.map((c, i) => U.h('button.btn.big.dd-choice', { onclick: () => v.send(s.drawer, { pick: i }) }, U.h('span.dd-ce', null, c[1]), ' ' + c[0])), root._ctime));
      else root.append(U.h('div.waiting', null, d.avatar + ' ' + d.name + ' choisit un mot…'));
    }
    root._ctime.textContent = '⏱️ ' + Math.max(0, Math.ceil((s.chooseEnd - s.now) / 1000)) + ' s';
  }

  function renderReveal(root, s) {
    root.innerHTML = '';
    root.append(U.h('div.dd-reveal', null, U.h('div.dd-re', null, s.emoji), U.h('div.dd-rw', null, s.word),
      U.h('div.dd-rf', null, s.found.length ? s.found.map(f => s.players[f.p].avatar + ' +' + f.pts).join('   ') + '   ·   ✏️ ' + s.players[s.drawer].avatar + ' +' + 3 * s.found.length : 'Personne n\'a trouvé 😅')));
    if (s.strokes.length) { const cv = U.h('canvas.dd-cv.small', { width: 500, height: 500 }); root.append(U.h('div.dd-board.small', null, cv)); drawAll(cv, s, 0.5); }
  }

  function pattern(s, reveal) {
    return s.word.split('').map((c, i) => /[a-zà-ÿœ]/i.test(c) ? (reveal || s.hint.includes(i) ? c.toUpperCase() : '_') : c === ' ' ? '  ' : c).join(' ');
  }

  // trait = [id, couleur, taille, x, y, x, y…] en coordonnées 0-1000 ; k = échelle du canvas
  function strokeOn(cx, st, from, k) {
    cx.strokeStyle = COLORS[st[1]] || '#000'; cx.lineWidth = (SIZES[st[2]] || 10) * k;
    cx.lineCap = 'round'; cx.lineJoin = 'round';
    cx.beginPath();
    const s0 = Math.max(3, from - 2);
    cx.moveTo(st[s0] * k, st[s0 + 1] * k);
    if (st.length - 3 === 2) cx.lineTo(st[s0] * k + 0.1, st[s0 + 1] * k);
    for (let i = s0 + 2; i + 1 < st.length; i += 2) cx.lineTo(st[i] * k, st[i + 1] * k);
    cx.stroke();
  }
  function drawAll(cv, s, k) {
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    s.strokes.forEach(st => strokeOn(cx, st, 3, k));
  }

  function renderDraw(root, s, v, mine, amDrawer) {
    const key = s.gameNo + '|' + s.turnIdx + '|' + mine.join(',');
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._ver = -1; root._done = [];
      root._word = U.h('div.dd-word');
      root._bar = U.h('div.dd-bar', null, U.h('i'));
      root._cv = U.h('canvas.dd-cv', { width: 1000, height: 1000 });
      root._tools = U.h('div.dd-tools');
      root._feed = U.h('div.dd-feed');
      root._guess = U.h('div.dd-guess');
      root.append(root._word, root._bar, U.h('div.dd-board', null, root._cv), root._tools, root._guess, root._feed);
      root._col = 0; root._sz = 1;
      if (amDrawer) bindDraw(root, s, v);
      buildTools(root, s, v, amDrawer);
      root._gsig = null;
    }
    root._s = s;
    // mot ou indices
    const shared = s.local && humansOf(s).length > 1;   // plusieurs joueurs regardent le même écran
    if (amDrawer && !shared) root._word.innerHTML = 'Dessine : <b>' + U.esc(s.word.toUpperCase()) + '</b>';
    else if (amDrawer && shared) {
      if (!root._word._built) {
        root._word._built = 1; root._word.innerHTML = '';
        const peek = U.h('button.dd-peek', null, '👁 Maintenir pour voir le mot');
        const show = on => { peek.textContent = on ? (root._s.emoji + ' ' + root._s.word.toUpperCase()) : '👁 Maintenir pour voir le mot'; };
        peek.addEventListener('pointerdown', e => { e.preventDefault(); show(true); });
        ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => peek.addEventListener(ev, () => show(false)));
        root._word.append(peek, U.h('span.dd-pat', null, ''));
      }
      root._word.lastChild.textContent = pattern(s);
    } else root._word.textContent = pattern(s);
    // temps
    const f = s.now < s.startAt ? 0 : Math.min(1, (s.now - s.startAt) / s.dur);
    root._bar.firstChild.style.width = (100 - f * 100) + '%';
    root._bar.classList.toggle('hurry', f > 0.8);
    // dessin : ajout progressif, ou tout redessiner après effacer / annuler
    const cx = root._cv.getContext('2d');
    if (root._ver !== s.ver) { root._ver = s.ver; cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1000, 1000); root._done = []; }
    s.strokes.forEach((st, i) => {
      const n = root._done[i] || 0;
      if (st.length > n && !(amDrawer && root._own && root._own.has(st[0]) && n)) { strokeOn(cx, st, n || 3, 1); }
      root._done[i] = st.length;
    });
    // propositions
    const sig = s.chat.length + '|' + s.found.length;
    if (root._fsig !== sig) {
      root._fsig = sig; root._feed.innerHTML = '';
      s.chat.slice(-6).reverse().forEach(m => {
        const pl = s.players[m.p];
        if (m.ok) root._feed.append(U.h('div.dd-msg.ok', { style: { '--pc': pl.color } }, pl.avatar + ' ' + pl.name + ' a trouvé ! 🎉'));
        else {
          const hide = m.close && !mine.includes(m.p);
          root._feed.append(U.h('div.dd-msg' + (m.close ? '.close' : ''), { style: { '--pc': pl.color } }, pl.avatar + ' ', hide ? '…' : m.t, m.close && mine.includes(m.p) ? '  ← presque !' : ''));
        }
      });
    }
    const gsig = s.found.map(f => f.p).join() + '|' + s.drawer;
    if (root._gsig !== gsig) { root._gsig = gsig; buildGuess(root, s, v, mine, amDrawer); }
  }

  function buildTools(root, s, v, amDrawer) {
    root._tools.innerHTML = '';
    if (!amDrawer) return;
    const sw = COLORS.map((c, i) => U.h('button.dd-col' + (root._col === i ? '.on' : ''), { style: { '--c': c }, 'aria-label': i === COLORS.length - 1 ? 'Gomme' : 'Couleur', onclick: () => { root._col = i; Sfx.play('tap'); buildTools(root, s, v, amDrawer); } }, i === COLORS.length - 1 ? '🧽' : ''));
    const sz = SIZES.map((w, i) => U.h('button.dd-sz' + (root._sz === i ? '.on' : ''), { onclick: () => { root._sz = i; Sfx.play('tap'); buildTools(root, s, v, amDrawer); } }, U.h('i', { style: { width: (6 + i * 7) + 'px', height: (6 + i * 7) + 'px' } })));
    root._tools.append(U.h('div.dd-cols', null, sw), U.h('div.dd-szs', null, sz,
      U.h('button.dd-act', { onclick: () => v.send(root._s.drawer, { undo: 1 }) }, '↶'),
      U.h('button.dd-act', { onclick: () => v.send(root._s.drawer, { clear: 1 }) }, '🗑')));
  }

  function buildGuess(root, s, v, mine, amDrawer) {
    root._guess.innerHTML = '';
    s = root._s || s;
    const others = mine.filter(i => i !== s.drawer && !s.found.some(f => f.p === i));
    // un seul téléphone, dessinateur humain : il désigne qui a trouvé
    if (s.local && amDrawer) {
      const oth = s.players.map((_, i) => i).filter(i => i !== s.drawer && !s.players[i].bot && !s.found.some(f => f.p === i));
      if (oth.length) root._guess.append(U.h('div.dd-award', null, U.h('span', null, 'Qui a trouvé ?'),
        oth.map(i => U.h('button.btn.dd-aw', { style: { '--pc': s.players[i].color }, onclick: () => v.send(s.drawer, { award: i }) }, s.players[i].avatar + ' ' + s.players[i].name))));
      return;
    }
    if (!others.length) {
      if (!amDrawer && mine.length) root._guess.append(U.h('div.dd-done', null, '🎉 Bravo, tu as trouvé !'));
      return;
    }
    const inp = U.h('input.dd-in', { type: 'text', autocomplete: 'off', spellcheck: 'false', maxlength: 40, placeholder: 'Ta proposition…' });
    if (root._draft) inp.value = root._draft;
    inp.addEventListener('input', () => { root._draft = inp.value; });
    const send = p => { const t = inp.value.trim(); if (!t) return; root._draft = ''; inp.value = ''; v.send(p, { guess: t }); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') send(others[0]); });
    const btns = others.length > 1 ? others.map(i => U.h('button.btn.dd-send', { style: { '--pc': s.players[i].color }, onclick: () => send(i) }, s.players[i].avatar)) : [U.h('button.btn.dd-send', { onclick: () => send(others[0]) }, 'Envoyer')];
    root._guess.append(U.h('div.dd-grow', null, inp, ...btns));
  }

  function bindDraw(root, s, v) {
    const cv = root._cv; root._own = new Set();
    let id = 0, buf = [], last = null, timer = null;
    const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round(U.clamp((e.clientX - r.left) / r.width, 0, 1) * 1000), Math.round(U.clamp((e.clientY - r.top) / r.height, 0, 1) * 1000)]; };
    const flush = () => {
      if (!buf.length) return;
      v.send(root._s.drawer, { line: [id, root._col, root._sz, ...buf] });
      buf = [];
    };
    const local = (a, b) => {
      // trait affiché tout de suite, sans attendre l'aller-retour
      const cx = cv.getContext('2d');
      cx.strokeStyle = COLORS[root._col]; cx.lineWidth = SIZES[root._sz] * 1; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0] + 0.1, b[1]); cx.stroke();
    };
    cv.addEventListener('pointerdown', e => {
      const st = root._s; if (!st || st.phase !== 'draw' || st.now < st.startAt - 500) return;
      e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { }
      id = 1 + U.rnd(900000); root._own.add(id);
      const p = pos(e); last = p; buf = [p[0], p[1]]; local(p, p);
      clearInterval(timer); timer = setInterval(flush, 110);
    });
    cv.addEventListener('pointermove', e => {
      if (!last) return;
      const p = pos(e); if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 6) return;
      local(last, p); last = p; buf.push(p[0], p[1]);
      if (buf.length > 400) flush();
    });
    const end = () => { if (!last) return; clearInterval(timer); timer = null; flush(); last = null; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
})();
