/* Casse-brique — 1 à 4 joueurs, chacun son mur de briques, tous en même temps.
   Course : le premier à finir le nombre de niveaux choisi gagne. Score : on joue jusqu'à perdre toutes ses vies, meilleur score gagnant.
   Bonus qui tombent des briques : raquette large, multi-balle, balle de feu, ralenti, vie en plus. */
'use strict';
(function () {
  const BW = 1, BH = 1.5;                 // plateau : largeur 1, hauteur 1,5
  const COLS = 10, TOP = 0.16, RH = 0.048, CW = BW / COLS;
  const PY = 1.38, PH = 0.024, PW = 0.19, PWIDE = 0.29, R = 0.013;
  const LAST = 5;                         // quand il ne reste que quelques briques, elles explosent : on ne court plus après la dernière
  const SUB = 10;                         // sous-pas de physique par tour de boucle (50 ms)
  const LEVELS = [
    ['1111111111', '1111111111', '1111111111', '1111111111'],
    ['..111111..', '.11111111.', '1122222211', '.11111111.', '..111111..'],
    ['2.2.2.2.2.', '1111111111', '.2.2.2.2.2', '1111111111', '2222222222'],
    ['....33....', '...3223...', '..321123..', '.32111123.', '3211111123', '1111111111'],
    ['G........G', '1111111111', '1.1.1.1.1.', '.1.1.1.1.1', '3333333333', '1111111111'],
    ['2222222222', '2........2', '2.111111.2', '2.1.33.1.2', '2.111111.2', '2222222222'],
    ['1.1.1.1.1.', '.2.2.2.2.2', '3.3.3.3.3.', '.2.2.2.2.2', '1.1.1.1.1.', '1111111111', '2222222222'],
    ['1G1G1G1G1G', '1111111111', '2222222222', 'G1G1G1G1G1', '1111111111', '3333333333'],
    ['..3....3..', '.333..333.', '3323333233', '3333333333', '.33.33.33.', '1.1....1.1', '2222222222'],
    ['GGG....GGG', '3333333333', '2222222222', '1111111111', '3333333333', '2222222222', '1111111111', '.G.G..G.G.'],
  ];
  const ROWCOL = ['#ff595e', '#ff924c', '#ffca3a', '#8ac926', '#52a675', '#1982c4', '#4267ac', '#6a4c93'];
  const CAPS = { W: { e: '↔️', c: '#4cc9f0' }, M: { e: '⚪', c: '#f1faee' }, F: { e: '🔥', c: '#ff6b35' }, S: { e: '🐢', c: '#8ac926' }, L: { e: '❤️', c: '#ff595e' } };
  const r4 = v => Math.round(v * 10000) / 10000;
  const HB = 34;   // en-tête de chaque plateau (pixels du dessin)
  const levelOf = n => LEVELS[(n - 1) % LEVELS.length];
  const bricksOf = n => { const L = levelOf(n), out = []; for (let y = 0; y < 8; y++) out.push((L[y] || '..........').padEnd(COLS, '.')); return out.join(''); };
  const left = br => [...br].filter(c => c >= '1' && c <= '3').length;
  const paddleW = (t, now) => (t.wideTo > now ? PWIDE : PW) * (t.pk || 1);

  /* ---------- un plateau ---------- */
  function newBoard(s, p) {
    return { pk: lvMix(s, p, 1.25, 1, 0.9), sk: lvMix(s, p, 0.8, 1, 1.15), px: 0.5, tx: 0.5, lives: s.lives, score: 0, level: 1, cleared: 0, br: bricksOf(1), balls: [stuckBall()], caps: [], wideTo: 0, fireTo: 0, slowTo: 0, out: false, nextAt: 0, autoAt: 0, hits: 0 };
  }
  function stuckBall() { return { x: 0.5, y: PY - R - 0.002, vx: 0, vy: 0, stuck: 0.02 }; }
  function speedOf(s, t, now) { return (0.98 + Math.min(0.45, t.hits * 0.02) + (t.level - 1) * 0.03) * s.speed * (t.sk || 1) * (t.slowTo > now ? 0.68 : 1); }
  function launch(s, t, now) {
    t.balls.forEach(b => {
      if (b.stuck == null) return;
      const a = -Math.PI / 2 + U.clamp(b.stuck * 6, -0.6, 0.6) + (Math.random() - 0.5) * 0.15, sp = speedOf(s, t, now);
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; delete b.stuck;
    });
  }
  function hitBrick(s, t, i, now, fire) {
    const c = t.br[i];
    if (c === 'G') return 1;
    const nc = fire || c === '1' ? '.' : String(+c - 1);
    t.br = t.br.slice(0, i) + nc + t.br.slice(i + 1);
    if (nc === '.') {
      t.score += 10 * (+c) + (t.level - 1) * 2;
      if (Math.random() < 0.18) {
        const r = Math.random(), k = r < 0.28 ? 'W' : r < 0.5 ? 'M' : r < 0.68 ? 'F' : r < 0.88 ? 'S' : 'L';
        t.caps.push({ x: r4(((i % COLS) + 0.5) * CW), y: r4(TOP + ((i / COLS) | 0) * RH + RH / 2), k });
      }
    } else t.score += 2;
    return fire ? 0 : 1;   // la balle de feu traverse les briques
  }
  // un sous-pas de physique pour une balle ; renvoie false si la balle est perdue
  function stepBall(s, t, b, dt, now) {
    if (b.stuck != null) { b.x = U.clamp(t.px + b.stuck, R, BW - R); b.y = PY - R - 0.002; return true; }
    const sp = speedOf(s, t, now), cur = Math.hypot(b.vx, b.vy) || 1;
    if (Math.abs(cur - sp) > 0.01) { b.vx *= sp / cur; b.vy *= sp / cur; }
    b.x += b.vx * dt; b.y += b.vy * dt;
    // murs
    if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
    if (b.x > BW - R) { b.x = BW - R; b.vx = -Math.abs(b.vx); }
    if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
    // raquette
    const w = paddleW(t, now);
    if (b.vy > 0 && b.y + R >= PY && b.y - R <= PY + PH && b.x >= t.px - w / 2 - R && b.x <= t.px + w / 2 + R) {
      const off = U.clamp((b.x - t.px) / (w / 2), -1, 1), a = -Math.PI / 2 + off * 1.05 + (now - (t.lastBreak || now) > 8000 ? (Math.random() - 0.5) * 0.5 : 0);
      b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = PY - R;
      t.hits++; s.fxBounce = (s.fxBounce || 0) + 1;
    }
    // briques
    const fire = t.fireTo > now;
    const c0 = Math.max(0, Math.floor((b.x - R) / CW)), c1 = Math.min(COLS - 1, Math.floor((b.x + R) / CW));
    const r0 = Math.max(0, Math.floor((b.y - R - TOP) / RH)), r1 = Math.min(7, Math.floor((b.y + R - TOP) / RH));
    let bx = false, by = false, broke = false;
    for (let ry = r0; ry <= r1; ry++) for (let cx = c0; cx <= c1; cx++) {
      const i = ry * COLS + cx; if (t.br[i] === '.') continue;
      const x0 = cx * CW, y0 = TOP + ry * RH;
      // côté du choc : la plus petite pénétration
      const px = Math.min(b.x + R - x0, x0 + CW - (b.x - R)), py = Math.min(b.y + R - y0, y0 + RH - (b.y - R));
      if (px <= 0 || py <= 0) continue;
      const solid = hitBrick(s, t, i, now, fire); broke = true;
      if (solid) { if (px < py) bx = true; else by = true; }
    }
    if (bx) b.vx = -b.vx; if (by) b.vy = -b.vy;
    if (bx || by) { b.x += b.vx * dt; b.y += b.vy * dt; }
    if (broke) { s.fxBreak = (s.fxBreak || 0) + 1; t.lastBreak = now; }
    return b.y < BH + 0.04;
  }
  function stepBoard(s, t, p, now, dt) {
    if (t.out) return;
    if (t.nextAt) {   // niveau terminé : petite pause
      if (now < t.nextAt) return;
      t.nextAt = 0; t.level++; t.lastBreak = now; t.br = bricksOf(t.level); t.balls = [stuckBall()]; t.caps = []; t.hits = 0; t.autoAt = now + (s.players[p].bot ? 900 : 3500);
      return;
    }
    // la raquette suit le doigt (vite, mais pas instantanément)
    const max = (s.players[p].bot ? BOT[lvRob(s, p)].v : 6) * dt, w = paddleW(t, now);
    t.tx = U.clamp(t.tx, w / 2, BW - w / 2);
    t.px += U.clamp(t.tx - t.px, -max, max);
    if (t.balls.some(b => b.stuck != null) && now >= t.autoAt) launch(s, t, now);
    const h = dt / SUB;
    for (let k = 0; k < SUB; k++) t.balls = t.balls.filter(b => stepBall(s, t, b, h, now));
    // bonus qui tombent
    t.caps = t.caps.filter(c => {
      c.y = r4(c.y + 0.33 * dt);
      if (c.y >= PY - 0.012 && c.y <= PY + PH + 0.02 && Math.abs(c.x - t.px) <= w / 2 + 0.03) { takeCap(s, t, c.k, now); return false; }
      return c.y < BH;
    });
    // balle perdue
    if (!t.balls.length) {
      t.lives--; fx(s, 'bad');
      if (t.lives <= 0) { t.out = true; fx(s, 'lose'); return; }
      t.balls = [stuckBall()]; t.wideTo = t.fireTo = t.slowTo = 0; t.hits = Math.floor(t.hits / 2); t.autoAt = now + (s.players[p].bot ? 900 : 3500);
    }
    // les dernières briques explosent toutes seules
    const rest = left(t.br);
    if (rest && rest <= LAST) { t.score += rest * 10; t.br = t.br.replace(/[123]/g, '.'); fx(s, 'boom'); }
    // niveau terminé
    if (rest <= LAST) {
      t.cleared++; t.score += 100 + t.lives * 20; t.nextAt = now + 1200; t.caps = []; fx(s, 'up');
      t.balls = [];
      if (t.level >= LEVELS.length) { t.out = true; t.done = true; t.nextAt = 0; }   // tous les niveaux finis
    }
    t.balls.forEach(b => { b.x = r4(b.x); b.y = r4(b.y); b.vx = r4(b.vx); b.vy = r4(b.vy); });
    t.px = r4(t.px);
  }
  function takeCap(s, t, k, now) {
    fx(s, 'eat');
    if (k === 'W') t.wideTo = now + 12000;
    else if (k === 'F') t.fireTo = now + 7000;
    else if (k === 'S') t.slowTo = now + 8000;
    else if (k === 'L') t.lives = Math.min(9, t.lives + 1);
    else if (k === 'M') {
      const add = [];
      t.balls.filter(b => b.stuck == null).forEach(b => { [-0.45, 0.45].forEach(da => { const a = Math.atan2(b.vy, b.vx) + da; const sp = Math.hypot(b.vx, b.vy); add.push({ x: b.x, y: b.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }); }); });
      t.balls = t.balls.concat(add).slice(0, 8);
    }
  }

  /* ---------- robots : ils devinent où la balle va arriver (rebonds compris) ---------- */
  const BOT = { '1': { v: 0.7, err: 0.15, react: 320 }, '2': { v: 1.2, err: 0.07, react: 160 }, '3': { v: 2.1, err: 0.015, react: 70 } };
  function predictX(b) {
    if (b.vy <= 0) return null;
    let x = b.x + b.vx * ((PY - R - b.y) / b.vy);
    const span = BW - 2 * R; x -= R;
    x = ((x % (2 * span)) + 2 * span) % (2 * span); if (x > span) x = 2 * span - x;
    return x + R;
  }
  function botThink(s, t, p, now) {
    const L = BOT[lvRob(s, p)] || BOT['2'];
    if (now < (t.botAt || 0)) return;
    t.botAt = now + L.react;
    // la balle la plus urgente (la plus basse qui descend), sinon un bonus, sinon le centre
    const down = t.balls.filter(b => b.stuck == null && b.vy > 0).sort((a, b) => b.y - a.y)[0];
    let target = 0.5;
    if (down) {
      const x = predictX(down);
      if (t.aimHits !== t.hits) {
        t.aimHits = t.hits; t.miss = (Math.random() - 0.5) * 2 * L.err;
        // viser une brique encore là (une des plus basses), avec l'angle que donne la raquette
        const idx = []; for (let i = 0; i < t.br.length; i++) if (t.br[i] >= '1' && t.br[i] <= '3') idx.push(i);
        idx.sort((a, b) => b - a);
        const pick = idx.length ? idx[Math.floor(Math.random() * Math.min(idx.length, 8))] : -1;
        let off = (Math.random() - 0.5) * 1.2;
        if (pick >= 0 && Math.random() < 0.8) {
          const bx = ((pick % COLS) + 0.5) * CW, by = TOP + ((pick / COLS) | 0) * RH;
          off = (Math.atan2(by - PY, bx - x) + Math.PI / 2) / 1.05;
        }
        off = U.clamp(off, -0.85, 0.85);
        if (Math.abs(off) < 0.12) off = off < 0 ? -0.15 : 0.15;
        t.aimOff = -off * paddleW(t, now) / 2;
      }
      target = x + t.aimOff + t.miss;
    } else {
      const cap = t.caps.filter(c => c.k !== 'S' || Math.random() < 0.3).sort((a, b) => b.y - a.y)[0];
      const up = t.balls.find(b => b.stuck == null);
      target = cap && cap.y > 0.9 ? cap.x : up ? up.x : 0.5;
    }
    t.tx = target;
  }

  registerGame({
    id: 'brique', name: 'Casse-brique', emoji: '🧱', color: '#ff9f1c',
    tag: 'Casse tout le mur avec ta balle', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['course', 'Course aux niveaux'], ['score', 'Meilleur score']], def: 'course' },
      { key: 'goal', label: 'Niveaux à finir', choices: [['1', '1'], ['2', '2'], ['3', '3'], ['5', '5']], def: '1', when: ['mode', 'course'] },
      { key: 'lives', label: 'Vies', choices: [['3', '3'], ['5', '5']], def: '3' },
      { key: 'speed', label: 'Vitesse', choices: [['0.85', 'Tranquille'], ['1', 'Normale'], ['1.25', 'Rapide']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Champions']], def: '2' },
    ],
    rules: '<p>📱 Tu peux aussi <b>pencher</b> le téléphone : touche le bouton « Pencher ».</p><p>Fais glisser ton doigt pour bouger la raquette et renvoie la balle pour casser toutes les briques. Touche l\'écran pour lancer la balle (au clavier : flèches et espace).</p>' +
      '<p>Plus la balle tape près du bord de la raquette, plus elle part en biais. Briques foncées : 2 ou 3 coups. Briques dorées : incassables.</p>' +
      '<p>Quand il ne reste que 5 briques à casser, elles <b>explosent</b> toutes seules 💥</p>' +
      '<p>Attrape les bonus : ↔️ raquette large, ⚪ multi-balle, 🔥 balle de feu (traverse tout), 🐢 ralenti, ❤️ une vie.</p>' +
      '<p>Chacun a son propre mur et tout le monde joue en même temps. <b>Course</b> : le premier à finir les niveaux demandés gagne. <b>Meilleur score</b> : on joue jusqu\'à ne plus avoir de vies. Seul : bats ton record !</p>',
    init(players, o, now) {
      now = now || Date.now();
      const s = { players, mode: o.mode === 'score' ? 'score' : 'course', goal: +o.goal || 1, lives: +o.lives || 3, speed: +o.speed || 1, lvl: o.lvl || '2', startAt: now + 3000, over: false, lastT: now };
      s.solo = players.length === 1;
      if (s.solo) s.mode = 'score';
      s.b = players.map((_, p) => newBoard(s, p));
      s.b.forEach(t => { t.autoAt = s.startAt + 2500; });
      return s;
    },
    score: (s, p) => s.b[p].out ? '💀 ' + s.b[p].score : s.mode === 'course' ? s.b[p].cleared + '/' + s.goal : s.b[p].score,
    active: s => s.b.map((t, i) => t.out ? -1 : i).filter(i => i >= 0),
    noTurnCue: () => true,
    act(s, p, a, now) {
      const t = s.b[p]; if (!t || !a || s.over || t.out) return false;
      if (a.x != null) t.tx = U.clamp(+a.x || 0, 0, BW);
      if (a.go && now >= s.startAt && t.balls.some(b => b.stuck != null)) launch(s, t, now);
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      const dt = Math.min(0.08, (now - s.lastT) / 1000); s.lastT = now; s.t = now;
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); }
        s.b.forEach(t => { t.px = r4(U.clamp(t.tx, PW / 2, BW - PW / 2)); t.balls.forEach(b => { if (b.stuck != null) b.x = r4(U.clamp(t.px + b.stuck, R, BW - R)); }); });
        return true; }
      if (s.cd) { s.cd = 0; fx(s, 'go'); }
      s.fxBreak = 0; s.fxBounce = 0;
      s.b.forEach((t, p) => { if (s.players[p].bot && !t.out) botThink(s, t, p, now); stepBoard(s, t, p, now, dt); });
      if (s.fxBreak) fx(s, 'flip'); else if (s.fxBounce) fx(s, 'tap');
      // fin de partie
      if (s.mode === 'course') {
        const w = s.b.map((t, i) => t.cleared >= s.goal ? i : -1).filter(i => i >= 0);
        if (w.length) { s.over = true; s.winners = w; fx(s, 'win'); s.msg = w.map(i => s.players[i].avatar + ' ' + U.esc(s.players[i].name)).join(' et ') + (w.length > 1 ? ' finissent ' : ' finit ') + (s.goal > 1 ? s.goal + ' niveaux' : 'son mur') + ' en premier !'; return true; }
      }
      const humans = s.players.map((_, i) => i).filter(i => !s.players[i].bot);
      if (humans.length ? humans.every(i => s.b[i].out) : s.b.every(t => t.out)) {
        s.over = true;
        const best = Math.max(...s.b.map(t => s.mode === 'course' ? t.cleared * 100000 + t.score : t.score));
        s.winners = s.solo ? [] : s.b.map((t, i) => (s.mode === 'course' ? t.cleared * 100000 + t.score : t.score) === best ? i : -1).filter(i => i >= 0);
        s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : ' + s.b[i].score + ' points (niveau ' + s.b[i].level + ')').join('<br>');
        if (s.solo) {
          const rec = Store.get('brique_best', 0), sc = s.b[0].score;
          if (sc > rec) { Store.set('brique_best', sc); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + rec;
        }
        fx(s, s.solo ? 'lose' : 'win');
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.t < s.startAt) return 'Prêts ? <b>' + Math.ceil((s.startAt - s.t) / 1000) + '</b>';
      return s.mode === 'course' ? '🏁 Premier à finir ' + (s.goal > 1 ? s.goal + ' niveaux' : 'son mur') : s.solo ? '🧱 Record : ' + Store.get('brique_best', 0) : '🏆 Meilleur score';
    },
    render(root, s, v) { renderBrique(root, s, v); },
  });

  /* ---------- affichage ---------- */
  function renderBrique(root, s, v) {
    root._s = s; root._v = v;
    if (s.seq !== root._seq) {
      root._seq = s.seq; root._at = performance.now();
      // briques cassées depuis l'état précédent : petites étincelles
      const fxs = root._fx || (root._fx = []);
      if (root._prevBr) s.b.forEach((t, p) => {
        const o = root._prevBr[p]; if (!o || o === t.br || t.level !== root._prevLv[p]) return;
        for (let i = 0; i < t.br.length; i++) if (o[i] !== '.' && t.br[i] === '.') fxs.push({ p, i, c: o[i], at: performance.now() });
      });
      root._prevBr = s.b.map(t => t.br); root._prevLv = s.b.map(t => t.level);
    }
    const humans = v.me.filter(i => !s.players[i].bot);
    const key = s.gameNo + '|' + humans.join(',');
    if (root._key === key) return;
    root._key = key; root.innerHTML = '';
    root._local = {};
    // hauteur du dessin selon la disposition, pour que le plateau remplisse l'image
    const n = s.players.length, CWID = 720;
    const CH = Math.round((humans.length === 1 && n > 1 ? CWID * 0.74 : CWID / n) * BH + HB);
    const cv = U.h('canvas.cb-cv', { width: CWID, height: CH });
    const wrap = U.h('div.cb-wrap', { style: { aspectRatio: CWID + ' / ' + CH, width: 'min(96vw, calc(' + (humans.length > 1 ? 54 : 60) + 'vh * ' + (CWID / CH).toFixed(4) + '))' } }, cv);
    root.append(wrap);
    // bandes tactiles sous le plateau : une par joueur de cet appareil
    const pads = U.h('div.cb-pads');
    humans.forEach(p => {
      const pl = s.players[p];
      const z = U.h('div.cb-pad', { style: { '--pc': pl.color } }, U.h('span', null, pl.avatar + ' ⟵ glisse ⟶'));
      let last = 0;
      const mv = e => {
        const r = z.getBoundingClientRect(), x = U.clamp((e.clientX - r.left) / r.width * 1.1 - 0.05, 0, 1);
        root._local[p] = x;
        const n = performance.now(); if (v.local || n - last > 33) { last = n; root._v.send(p, { x: r4(x) }); }
      };
      z.addEventListener('pointerdown', e => { e.preventDefault(); try { z.setPointerCapture(e.pointerId); } catch (er) { } if (!root._tilt.on) mv(e); root._v.send(p, { go: 1 }); });
      z.addEventListener('pointermove', e => { if (root._tilt.on) return; if (e.buttons || e.pointerType !== 'mouse') mv(e); });
      pads.append(z);
    });
    if (humans.length) root.append(pads);
    // pencher : la raquette suit l'inclinaison
    let sentT = 0; root._tilt = humans.length === 1 && !v.demo ? Motion.toggle(pads, 'brique', ([a]) => { const p = humans[0], x = U.clamp(.5 + a / .62, 0, 1); if (root._local[p] != null && Math.abs(root._local[p] - x) < .004) return; root._local[p] = x; const n = performance.now(); if (n - sentT > 33) { sentT = n; root._v.send(p, { x: r4(x) }); } }) : { on: false };
    // le doigt sur le plateau marche aussi (colonne du joueur)
    const colAt = (e) => {
      const r = cv.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, cols = layout(root._s, root._v, cv.width, cv.height);
      const c = cols.find(c => fx * cv.width >= c.x && fx * cv.width <= c.x + c.w && humans.includes(c.p));
      return c ? [c.p, U.clamp((fx * cv.width - c.ox) / c.unit, 0, 1)] : null;
    };
    cv.style.touchAction = 'none';
    const cvMove = e => { if (root._tilt.on) return; const r = colAt(e); if (!r) return; root._local[r[0]] = r[1]; root._v.send(r[0], { x: r4(r[1]) }); };
    cv.addEventListener('pointerdown', e => { e.preventDefault(); const r = colAt(e); if (r) { cvMove(e); root._v.send(r[0], { go: 1 }); } });
    cv.addEventListener('pointermove', e => { if (e.buttons || e.pointerType !== 'mouse') cvMove(e); });
    // clavier
    if (window.__cbKey) { document.removeEventListener('keydown', window.__cbKey); document.removeEventListener('keyup', window.__cbKey); clearInterval(window.__cbKeyT); }
    if (humans.length) {
      const p = humans[0], keys = {};
      window.__cbKey = e => {
        if (!root.isConnected) return;
        if (e.key === ' ' && e.type === 'keydown') { e.preventDefault(); root._v.send(p, { go: 1 }); return; }
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault(); keys[e.key] = e.type === 'keydown';
      };
      window.__cbKeyT = setInterval(() => {
        if (!root.isConnected) return clearInterval(window.__cbKeyT);
        const d = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0); if (!d) return;
        const t = root._s.b[p], x = U.clamp((root._local[p] != null ? root._local[p] : t.px) + d * 0.045, 0, 1);
        root._local[p] = x; root._v.send(p, { x: r4(x) });
      }, 33);
      document.addEventListener('keydown', window.__cbKey); document.addEventListener('keyup', window.__cbKey);
    }
    const ctx = cv.getContext('2d');
    const loop = () => {
      if (!cv.isConnected || root._key !== key) return;
      draw(ctx, root, cv.width, cv.height);
      root._raf = requestAnimationFrame(loop);
    };
    cancelAnimationFrame(root._raf); loop();
  }

  // disposition : mon plateau en grand si je suis seul sur l'appareil, sinon des colonnes égales
  function layout(st, vv, W, H) {
    const n = st.players.length, mine = vv.me.filter(i => !st.players[i].bot);
    let cols;
    if (mine.length === 1 && n > 1) {
      const me = mine[0], others = st.players.map((_, i) => i).filter(i => i !== me), sw = W * 0.26;
      cols = [{ p: me, x: 0, y: 0, w: W - sw - 6, h: H }];
      others.forEach((p, k) => cols.push({ p, x: W - sw, y: k * H / others.length, w: sw, h: H / others.length - (k < others.length - 1 ? 6 : 0), mini: true }));
    } else { const cw = (W - 6 * (n - 1)) / n; cols = st.players.map((_, p) => ({ p, x: p * (cw + 6), y: 0, w: cw, h: H })); }
    cols.forEach(c => { const hb = c.mini ? 22 : HB; c.hb = hb; c.unit = Math.min(c.w / BW, (c.h - hb) / BH); c.ox = c.x + (c.w - c.unit * BW) / 2; c.oy = c.y + hb; });
    return cols;
  }

  function draw(ctx, root, W, H) {
    const st = root._s, vv = root._v, now = performance.now(), dt = Math.min(0.06, (now - root._at) / 1000);
    ctx.fillStyle = '#0b1026'; ctx.fillRect(0, 0, W, H);
    const cols = layout(st, vv, W, H);
    cols.forEach(c => drawBoard(ctx, root, st, c, now, dt));
    root._fx = (root._fx || []).filter(f => now - f.at < 500);
    if (st.t < st.startAt) {
      const t = String(Math.ceil((st.startAt - st.t - (now - root._at)) / 1000));
      ctx.font = '900 160px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 12; ctx.strokeStyle = '#0009';
      ctx.strokeText(t, W / 2, H / 2); ctx.fillStyle = '#fff'; ctx.fillText(t, W / 2, H / 2);
    }
  }
  function drawBoard(ctx, root, st, c, now, dt) {
    const t = st.b[c.p], pl = st.players[c.p], u = c.unit, X = x => c.ox + x * u, Y = y => c.oy + y * u;
    const T = st.t + dt * 1000;
    ctx.save(); ctx.beginPath(); ctx.rect(c.x, c.y, c.w, c.h); ctx.clip();
    // fond du plateau
    const g = ctx.createLinearGradient(0, Y(0), 0, Y(BH)); g.addColorStop(0, '#1b2a5e'); g.addColorStop(1, '#10183d');
    ctx.fillStyle = g; ctx.fillRect(X(0), Y(0), BW * u, BH * u);
    ctx.strokeStyle = '#ffffff0d'; ctx.lineWidth = 1;
    for (let k = 1; k < 10; k++) { ctx.beginPath(); ctx.moveTo(X(k / 10), Y(0)); ctx.lineTo(X(k / 10), Y(BH)); ctx.stroke(); }
    ctx.strokeStyle = pl.color; ctx.lineWidth = 3; ctx.strokeRect(X(0) + 1.5, Y(0) + 1.5, BW * u - 3, BH * u - 3);
    // briques
    for (let i = 0; i < t.br.length; i++) {
      const ch = t.br[i]; if (ch === '.') continue;
      const cx = i % COLS, ry = (i / COLS) | 0, x0 = X(cx * CW) + 1.5, y0 = Y(TOP + ry * RH) + 1.5, w = CW * u - 3, h = RH * u - 3;
      let col = ch === 'G' ? '#d4a017' : ROWCOL[ry % ROWCOL.length];
      ctx.fillStyle = col; ctx.fillRect(x0, y0, w, h);
      ctx.fillStyle = '#ffffff55'; ctx.fillRect(x0, y0, w, Math.max(2, h * 0.28));
      ctx.fillStyle = '#00000040'; ctx.fillRect(x0, y0 + h * 0.78, w, h * 0.22);
      if (ch === '2' || ch === '3') { ctx.fillStyle = '#0000004d'; ctx.fillRect(x0, y0, w, h); ctx.strokeStyle = '#ffffffaa'; ctx.lineWidth = Math.max(1, u * 0.004); ctx.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4); }
      if (ch === '3') { ctx.fillStyle = '#ffffffcc'; ctx.fillRect(x0 + w / 2 - 2, y0 + h / 2 - 2, 4, 4); }
      if (ch === 'G') { ctx.strokeStyle = '#fff6'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x0 + 3, y0 + h - 3); ctx.lineTo(x0 + w * 0.35, y0 + 3); ctx.stroke(); }
    }
    // étincelles des briques cassées
    (root._fx || []).forEach(f => {
      if (f.p !== c.p) return;
      const k = (now - f.at) / 500, cx = f.i % COLS, ry = (f.i / COLS) | 0, x = X((cx + 0.5) * CW), y = Y(TOP + (ry + 0.5) * RH);
      ctx.globalAlpha = 1 - k; ctx.fillStyle = ROWCOL[ry % ROWCOL.length];
      for (let j = 0; j < 7; j++) { const a = j * 0.9 + f.i, d = k * u * 0.08; ctx.fillRect(x + Math.cos(a) * d - 2, y + Math.sin(a) * d + k * k * u * 0.05 - 2, 4, 4); }
      ctx.globalAlpha = 1;
    });
    // bonus qui tombent
    t.caps.forEach(cp => {
      const y = cp.y + 0.33 * dt, C = CAPS[cp.k], x0 = X(cp.x), y0 = Y(y), w = u * 0.07, h = u * 0.032;
      ctx.fillStyle = C.c; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x0 - w / 2, y0 - h / 2, w, h, h / 2) : ctx.rect(x0 - w / 2, y0 - h / 2, w, h); ctx.fill();
      ctx.font = Math.round(h * 0.85) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(C.e, x0, y0 + 1);
    });
    // raquette (la mienne suit mon doigt tout de suite)
    const w = paddleW(t, T), mine = root._local[c.p] != null && root._v.me.includes(c.p) && !st.players[c.p].bot;
    let px = mine ? U.clamp(root._local[c.p], w / 2, BW - w / 2) : t.px;
    if (mine && Math.abs(px - t.px) > 0.25) px = t.px + Math.sign(px - t.px) * 0.25;
    const pg = ctx.createLinearGradient(0, Y(PY), 0, Y(PY + PH)); pg.addColorStop(0, '#fff'); pg.addColorStop(0.35, pl.color); pg.addColorStop(1, pl.color);
    ctx.fillStyle = pg; ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(X(px - w / 2), Y(PY), w * u, PH * u, PH * u / 2) : ctx.rect(X(px - w / 2), Y(PY), w * u, PH * u); ctx.fill();
    if (t.fireTo > T) { ctx.shadowColor = '#ff6b35'; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0; }
    // balles
    t.balls.forEach(b => {
      let x = b.x + (b.vx || 0) * dt, y = b.y + (b.vy || 0) * dt;
      if (b.stuck != null) { x = U.clamp(px + b.stuck, R, BW - R); y = PY - R - 0.002; }
      x = U.clamp(x, R, BW - R);
      const fire = t.fireTo > T;
      ctx.shadowColor = fire ? '#ff6b35' : '#9ad1ff'; ctx.shadowBlur = fire ? 16 : 10;
      ctx.fillStyle = fire ? '#ffb347' : '#fff'; ctx.beginPath(); ctx.arc(X(x), Y(y), Math.max(3, R * u), 0, 7); ctx.fill();
      ctx.shadowBlur = 0;
    });
    if (t.balls.some(b => b.stuck != null) && !c.mini && root._v.me.includes(c.p) && !st.players[c.p].bot && st.t >= st.startAt) {
      ctx.fillStyle = '#ffffffcc'; ctx.font = '800 ' + Math.round(u * 0.04) + 'px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('Touche pour lancer', X(BW / 2), Y(PY - 0.12));
    }
    // en-tête : joueur, vies, score / niveaux
    const hb = c.hb;
    ctx.fillStyle = '#0009'; ctx.fillRect(c.x, c.y, c.w, hb);
    ctx.font = '800 ' + Math.round(hb * 0.55) + 'px Nunito, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
    const info = pl.avatar + ' ' + (st.mode === 'course' ? '🏁' + t.cleared + '/' + st.goal + ' ' : 'Niv.' + t.level + ' ') + '❤'.repeat(Math.max(0, Math.min(5, t.lives))) + (t.lives > 5 ? '+' : '');
    ctx.fillText(info, c.x + 6, c.y + hb / 2);
    ctx.textAlign = 'right'; ctx.fillText(String(t.score), c.x + c.w - 6, c.y + hb / 2);
    if (t.nextAt && !t.out) { ctx.fillStyle = '#0008'; ctx.fillRect(c.x, c.y + c.h * 0.4, c.w, c.h * 0.14); ctx.fillStyle = '#ffd60a'; ctx.textAlign = 'center'; ctx.font = '900 ' + Math.round(u * 0.07) + 'px Nunito'; ctx.fillText('Niveau ' + t.level + ' réussi !', c.x + c.w / 2, c.y + c.h * 0.47); }
    if (t.out) { ctx.fillStyle = '#000a'; ctx.fillRect(c.x, c.y, c.w, c.h); ctx.font = '900 ' + Math.round(Math.min(c.w, c.h) * 0.2) + 'px Nunito'; ctx.textAlign = 'center'; ctx.fillText('💀', c.x + c.w / 2, c.y + c.h / 2); }
    ctx.restore();
  }
})();
