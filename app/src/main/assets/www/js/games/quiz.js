/* Le Grand Quiz — 1 à 4 joueurs. QCM sur un plateau de jeu télé en 3D : chaque joueur a son petit personnage,
   il touche une case (A, B, C ou D) et son personnage y court. 15 s par question.
   Mode points : 10 questions. Mode mort subite : sous les mauvaises cases, la trappe s'ouvre et le personnage tombe. */
'use strict';
(function () {
  const QTIME = 15000, REVEAL = 4200, INTRO = 3200, NQ = 10, MAXQ = 40;
  const COLORS = ['#e63946', '#3a86ff', '#ffbe0b', '#2f9e44'];
  const LET = ['A', 'B', 'C', 'D'];
  const BOT = { '1': 0.45, '2': 0.66, '3': 0.86 };

  /* ---------- questions : fichier questions/quiz.csv (facile à compléter, voir README) ---------- */
  const FALLBACK = [['Quiz', 1, 'Le fichier des questions n\'a pas pu être lu. Combien de pattes a un chat ?', '4', '2', '6', '8']];
  window.loadQuiz = () => window.QCSV ? window.QCSV.load('quiz.csv', 'quiz') : Promise.resolve();
  const bankOf = () => { const b = window.QCSV && window.QCSV.get('quiz.csv', 'quiz'); return b && b.length >= 4 ? b : FALLBACK; };

  function pickQuestions(level, n) {
    let bank = bankOf().map((q, i) => ({ q, i })).filter(({ q }) => level === 'enfants' ? q[1] === 1 : level === 'dur' ? q[1] >= 2 : true);
    if (!bank.length) bank = bankOf().map((q, i) => ({ q, i }));
    // un peu de chaque thème, mélangé
    const sh = U.shuffle(bank.slice());
    const out = [], cats = {};
    for (const it of sh) { const c = it.q[0]; if ((cats[c] || 0) >= Math.ceil(n / 5) + 1) continue; cats[c] = (cats[c] || 0) + 1; out.push(it); if (out.length >= n) break; }
    for (const it of sh) { if (out.length >= n) break; if (!out.includes(it)) out.push(it); }
    return U.shuffle(out).map(({ q }) => {
      const ans = U.shuffle([q[3], q[4], q[5], q[6]]);
      return { cat: q[0], lvl: q[1], q: q[2], a: ans, c: ans.indexOf(q[3]) };
    });
  }

  function startQuestion(s, now) {
    s.phase = 'q'; s.qStart = now; s.end = now + QTIME; s.hurry = false; s.fell = []; s.saved = false;
    s.pos = s.players.map(() => -1); s.pickAt = s.players.map(() => 0);
    s.lastSec = 99;
    // les robots décident quand et où aller (parfois ils hésitent et changent de case)
    const Q = s.qs[s.qi]; s.cut = U.shuffle([0, 1, 2, 3].filter(k => k !== Q.c)).slice(0, 2);   // deux mauvaises réponses barrées pour un joueur « facile »
    s.bp = s.players.map((pl, i) => {
      if (!pl.bot || !s.alive[i]) return null;
      const acc = U.clamp((BOT[lvRob(s, i)] || 0.66) - (Q.lvl - 2) * 0.1, 0.15, 0.97);
      const ok = Math.random() < acc, k = ok ? Q.c : U.choice([0, 1, 2, 3].filter(x => x !== Q.c));
      const t = now + (lvRob(s, i) === '3' ? 1500 + Math.random() * 4500 : 2500 + Math.random() * 8000);
      const plan = [{ at: t, k }];
      if (Math.random() < 0.25) plan.unshift({ at: now + 1200 + Math.random() * 1500, k: U.rnd(4) });
      if (Math.random() < 0.04 && lvRob(s, i) === '1') plan.length = 0;   // un apprenti peut rester figé !
      return plan;
    });
  }

  function reveal(s, now) {
    const Q = s.qs[s.qi];
    s.phase = 'reveal'; s.end = now + REVEAL; s.rv = (s.rv || 0) + 1;
    const alive = s.players.map((_, i) => i).filter(i => s.alive[i]);
    const good = alive.filter(i => s.pos[i] === Q.c);
    alive.forEach(i => { if (s.pos[i] === Q.c) { s.right[i]++; s.time[i] += s.pickAt[i] - s.qStart; } });
    if (s.mode === 'pts') {
      good.forEach(i => { s.scores[i]++; });
      fx(s, good.length ? 'good' : 'bad');
    } else {
      const bad = alive.filter(i => s.pos[i] !== Q.c);
      if (bad.length && bad.length === alive.length && alive.length > 1) { s.saved = true; fx(s, 'bad'); }   // tous faux : personne ne tombe
      else {
        s.fell = bad;
        bad.forEach(i => { s.alive[i] = false; s.players[i].out = true; });
        fx(s, bad.length ? 'boom' : 'good');
      }
    }
  }

  function finish(s) {
    s.over = true;
    const n = s.players.length;
    if (s.mode === 'pts') {
      const best = Math.max(...s.scores);
      let w = s.players.map((_, i) => i).filter(i => s.scores[i] === best);
      if (w.length > 1) { const t = Math.min(...w.map(i => s.time[i])); w = w.filter(i => s.time[i] === t); }
      if (n === 1) { s.winners = [0]; s.msg = '<b>' + s.scores[0] + ' / ' + s.nq + '</b> bonnes réponses'; }
      else if (w.length > 1) s.draw = true; else s.winners = w;
    } else {
      const alive = s.players.map((_, i) => i).filter(i => s.alive[i]);
      if (n === 1) { s.winners = [0]; s.msg = 'Série : <b>' + s.right[0] + '</b> bonne' + (s.right[0] > 1 ? 's' : '') + ' réponse' + (s.right[0] > 1 ? 's' : '') + ' d\'affilée'; }
      else if (alive.length === 1) s.winners = alive;
      else if (alive.length > 1) s.draw = true;
      else { const m = Math.max(...s.right); s.winners = s.players.map((_, i) => i).filter(i => s.right[i] === m); }
    }
    if (!s.msg && n > 1) s.msg = s.players.map((pl, i) => pl.avatar + ' ' + (s.mode === 'pts' ? s.scores[i] + ' pt' + (s.scores[i] > 1 ? 's' : '') : s.right[i] + ' bonne' + (s.right[i] > 1 ? 's' : '') + (s.alive[i] ? '' : ' 💀'))).join(' · ');
  }

  registerGame({
    id: 'quiz', name: 'Le Grand Quiz', emoji: '🎤', color: '#4361ee',
    tag: 'QCM sur un plateau télé : cours sur la bonne case !', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'Mode', choices: [['pts', '10 questions (points)'], ['mort', 'Mort subite']], def: 'pts' },
      { key: 'qs', label: 'Questions', choices: [['enfants', 'Enfants'], ['mix', 'Tout public'], ['dur', 'Difficiles']], def: 'mix' },
      { key: 'lvl', label: 'Force des robots', choices: [['1', 'Distraits'], ['2', 'Malins'], ['3', 'Génies']], def: '2' },
    ],
    rules: '<p>La question s\'affiche sur l\'<b>écran géant</b>. <b>Touche une case</b> (A, B, C ou D) : ton personnage court dessus. Tu peux changer d\'avis tant que le temps n\'est pas fini : <b>15 secondes</b>.</p>' +
      '<p>Pas sur une case à la fin du temps ? Pas de point… ou éliminé en mort subite !</p>' +
      '<p><b>10 questions</b> : 1 point par bonne réponse. En cas d\'égalité, le plus rapide gagne.</p>' +
      '<p><b>Mort subite</b> : sous les mauvaises cases, <b>la trappe s\'ouvre</b> et le personnage tombe ! Le dernier debout gagne. Si tout le monde se trompe, personne ne tombe.</p>',
    init(players, o, now) {
      const mode = o.mode === 'mort' ? 'mort' : 'pts';
      const qs = pickQuestions(o.qs || 'mix', mode === 'pts' ? +o.nq || NQ : MAXQ);
      return {
        players, mode, lvl: o.lvl || '2', qlevel: o.qs || 'mix',
        qs, qi: 0, nq: Math.min(+o.nq || NQ, qs.length),
        phase: 'intro', end: now + INTRO, qStart: now, pos: players.map(() => -1), pickAt: players.map(() => 0),
        alive: players.map(() => true), scores: players.map(() => 0), right: players.map(() => 0), time: players.map(() => 0),
        fell: [], rv: 0, solo: players.length === 1, over: false, cd: 3,
      };
    },
    score: (s, p) => s.mode === 'pts' ? s.scores[p] : (s.alive[p] ? '✔ ' + s.right[p] : '💀 ' + s.right[p]),
    active: s => s.players.map((_, i) => i).filter(i => s.alive[i]),
    noTurnCue: () => true,
    act(s, p, a, now) {
      if (s.over || s.phase !== 'q' || !s.alive[p] || !a || !(a.pick >= 0 && a.pick < 4)) return false;
      if (s.pos[p] === a.pick || (lvMix(s, p, 1, 0, 0) && (s.cut || []).includes(a.pick))) return false;
      s.pos[p] = a.pick | 0; s.pickAt[p] = now; fx(s, 'tap');
      return true;
    },
    tick(s, now) {
      if (s.over) return false;
      if (s.phase === 'intro') {
        const cd = Math.max(0, Math.ceil((s.end - now) / 1000));
        if (now >= s.end) { s.cd = 0; startQuestion(s, now); fx(s, 'go'); return true; }
        if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; }
        return false;
      }
      if (s.phase === 'q') {
        let ch = false;
        s.players.forEach((pl, i) => {
          const plan = s.bp && s.bp[i];
          while (plan && plan.length && plan[0].at <= now) { const st = plan.shift(); if (this.act(s, i, { pick: st.k }, now)) ch = true; }
        });
        // tout le monde est placé : plus que 2,5 s
        if (!s.hurry && s.players.every((_, i) => !s.alive[i] || s.pos[i] >= 0) && s.end - now > 2500) { s.hurry = true; s.end = now + 2500; ch = true; }
        const sec = Math.ceil((s.end - now) / 1000);
        if (sec <= 5 && sec !== s.lastSec && sec > 0) { s.lastSec = sec; fx(s, 'count'); ch = true; }
        if (now >= s.end) { reveal(s, now); return true; }
        return ch;
      }
      if (s.phase === 'reveal' && now >= s.end) {
        const alive = s.players.map((_, i) => i).filter(i => s.alive[i]);
        const last = s.mode === 'pts' ? s.qi + 1 >= s.nq : (s.solo ? !alive.length : alive.length <= 1) || s.qi + 1 >= s.qs.length;
        if (last) { finish(s); return true; }
        s.qi++; startQuestion(s, now);
        return true;
      }
      return false;
    },
    status(s) {
      if (s.over) return '';
      if (s.phase === 'intro') return '🎤 Le Grand Quiz commence dans <b>' + s.cd + '</b>…';
      const n = s.mode === 'pts' ? ' / ' + s.nq : '';
      if (s.phase === 'reveal') return 'Question ' + (s.qi + 1) + n + ' · ' + (s.mode === 'mort' ? (s.saved ? '😮 Tout le monde s\'est trompé : personne ne tombe !' : s.fell.length ? '💥 ' + s.fell.length + ' à la trappe !' : '👏 Tout le monde reste !') : '✔ Réponse');
      return 'Question <b>' + (s.qi + 1) + n + '</b>' + (s.mode === 'mort' ? ' · 💀 mort subite' : '');
    },
    render(root, s, v) { quizRender(root, s, v); },
  });

  /* ======================= RENDU ======================= */
  // plateau en 3D : x (gauche-droite), y (hauteur), z (profondeur, 0 = devant)
  const SQ = [[-1.8, 6.3], [1.8, 6.3], [-1.8, 3.0], [1.8, 3.0]], SW = 1.55, SD = 1.4;   // centres et demi-tailles des cases
  const START = [-2.7, -0.9, 0.9, 2.7], ZSTART = 0.7;
  const SLOTS = { 1: [[0, 0]], 2: [[-0.75, 0], [0.75, 0]], 3: [[-0.8, 0.5], [0.8, 0.5], [0, -0.6]], 4: [[-0.8, 0.55], [0.8, 0.55], [-0.8, -0.6], [0.8, -0.6]] };

  function quizRender(root, s, v) {
    const humans = v.me.filter(i => !s.players[i].bot);
    if (root._pads) humans.forEach(p => { if (root._pads[p]) root._pads[p].forEach((b, k) => b.classList.toggle('cut', s.phase === 'q' && !!lvMix(s, p, 1, 0, 0) && (s.cut || []).includes(k))); });
    root._s = s; root._v = v;
    const key = s.gameNo + '|' + humans.join(',');
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._ch = {}; root._fx = []; root._seen = {};
      const scr = U.h('div.qz-screen'), cv = U.h('canvas.qz-cv', { width: 600, height: 600 }), stage = U.h('div.qz-stage', null, cv);
      root._scr = scr; root._cv = cv;
      const mid = U.h('div.qz-mid', null, scr, stage);
      const pick = (p, k) => { const st = root._s; if (st.phase === 'q' && st.alive[p]) root._v.send(p, { pick: k }); };
      if (humans.length === 1) {
        cv.addEventListener('pointerdown', e => {
          const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * cv.width, y = (e.clientY - r.top) / r.height * cv.height;
          const k = (root._quads || []).findIndex(q => q && inPoly(q, x, y));
          if (k >= 0) pick(humans[0], k);
        });
      }
      root._pads = {};
      const pad = p => {
        const pl = s.players[p];
        const btns = LET.map((l, k) => U.tap(U.h('button.qz-pb', { style: { '--c': COLORS[k] } }, l), () => pick(p, k)));
        root._pads[p] = btns;
        return U.h('div.qz-pad', { style: { '--pc': pl.color } }, U.h('span.qz-pav', null, pl.avatar), ...btns);
      };
      root.append(partyLayout(humans.length > 1 ? humans : [], mid, pad));
      root._count = U.h('div.db-count.hidden'); mid.append(root._count);
      buildScreen(root, s, humans);
      const ctx = cv.getContext('2d');
      const loop = () => { if (!cv.isConnected || root._key !== key) return; drawStage(root, cv, ctx, stage); updateClock(root); root._raf = requestAnimationFrame(loop); };
      cancelAnimationFrame(root._raf); loop();
    }
    buildScreen(root, s, humans);
    if (s.rv !== root._seen.rv) { root._seen.rv = s.rv; if (s.phase === 'reveal') root._rvAt = performance.now(); }
    root._count.textContent = s.phase === 'intro' && s.cd > 0 ? String(s.cd) : '';
    root._count.classList.toggle('hidden', !(s.phase === 'intro' && s.cd > 0));
    Object.entries(root._pads).forEach(([p, btns]) => btns.forEach((b, k) => { b.classList.toggle('on', s.pos[p] === k); b.disabled = !s.alive[p]; }));
  }

  // espaces insécables à la française : le « ? » ne part jamais seul à la ligne
  const nbsp = (t) => String(t).replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
  // l'écran géant
  function buildScreen(root, s, humans) {
    const scr = root._scr, Q = s.qs[s.qi];
    const sig = [s.phase, s.qi, s.pos.join(','), s.alive.join(','), s.rv].join('|');
    if (root._sig === sig) return; root._sig = sig;
    scr.innerHTML = '';
    const inner = U.h('div.qz-in');
    if (s.phase === 'intro') {
      inner.append(U.h('div.qz-title', null, '🎤 Le Grand Quiz'), U.h('div.qz-sub', null, s.mode === 'pts' ? s.nq + ' questions · 1 point par bonne réponse' : 'Mort subite · une erreur et la trappe s\'ouvre !'),
        U.h('div.qz-sub', null, humans.length === 1 ? 'Touche une case du plateau pour y envoyer ton personnage' : 'Chacun touche A, B, C ou D'));
      scr.append(U.h('div.qz-frame', null, inner)); return;
    }
    const n = s.mode === 'pts' ? ' / ' + s.nq : '';
    root._clock = U.h('span.qz-time');
    inner.append(
      U.h('div.qz-top', null, U.h('span.qz-num', null, 'Question ' + (s.qi + 1) + n), U.h('span.qz-cat', null, Q.cat), root._clock),
      U.h('div.qz-q' + (Q.q.length > 70 ? '.long' : ''), null, nbsp(Q.q)),
      U.h('div.qz-ans', null, Q.a.map((t, k) => {
        const on = s.players.map((pl, i) => s.alive[i] && s.pos[i] === k ? pl.avatar : null).filter(Boolean);
        const cls = s.phase === 'reveal' ? (k === Q.c ? '.ok' : '.ko') : humans.length === 1 && lvMix(s, humans[0], 1, 0, 0) && (s.cut || []).includes(k) ? '.cut' : '';
        return U.h('div.qz-a' + cls, { style: { '--c': COLORS[k] }, onclick: humans.length === 1 ? () => { if (s.phase === 'q' && s.alive[humans[0]]) root._v.send(humans[0], { pick: k }); } : null },
          U.h('b', null, LET[k]), U.h('span', null, nbsp(t)), on.length ? U.h('i', null, on.join('')) : null);
      })),
      root._bar = U.h('div.qz-bar', null, U.h('i')));
    scr.append(U.h('div.qz-frame' + (s.phase === 'reveal' ? '.rv' : ''), null, inner));
  }
  function updateClock(root) {
    const st = root._s; if (!root._clock || st.phase !== 'q') { if (root._bar && st.phase === 'reveal') root._bar.firstChild.style.width = '0%'; if (root._clock && st.phase === 'reveal') root._clock.textContent = '✔'; return; }
    const left = Math.max(0, st.end - root._v.now());
    root._clock.textContent = Math.ceil(left / 1000);
    root._clock.classList.toggle('hot', left < 5000);
    if (root._bar) { const i = root._bar.firstChild; i.style.width = (left / QTIME * 100) + '%'; i.style.background = left < 5000 ? '#ff4d6d' : '#4cc9f0'; }
  }

  function inPoly(pts, x, y) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k))); return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')'; };

  function drawStage(root, cv, ctx, box) {
    const st = root._s, r = box.getBoundingClientRect();
    const W = 600, Hc = Math.round(U.clamp(600 * r.height / Math.max(1, r.width), 300, 1100));
    if (cv.width !== W || cv.height !== Hc) { cv.width = W; cv.height = Hc; }
    // caméra plus haute quand l'écran est haut : le plateau remplit la scène
    const D = 7, F = 430, CAMY = U.clamp(0.62 * (Hc - 30) / (F * (1 / D - 1 / (D + 9))), 4.5, 14), HOR = Hc - 26 - CAMY * F / D;
    const P = (x, y, z) => { const k = F / (z + D); return [W / 2 + x * k, HOR + (CAMY - y) * k, k]; };
    const T = performance.now() / 1000;
    // fond : studio
    const g = ctx.createLinearGradient(0, 0, 0, Hc); g.addColorStop(0, '#140a33'); g.addColorStop(1, '#3a1d6e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Hc);
    for (let k = 0; k < 5; k++) {   // faisceaux de projecteurs
      const x = W * (0.1 + k * 0.2), sw = Math.sin(T * 0.6 + k) * 60;
      const lg = ctx.createLinearGradient(x, 0, x + sw, Hc); lg.addColorStop(0, 'rgba(255,255,255,0.10)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x - 6, 0); ctx.lineTo(x + 6, 0); ctx.lineTo(x + sw + 70, Hc); ctx.lineTo(x + sw - 70, Hc); ctx.fill();
    }
    // rideaux
    [0, 1].forEach(sd => { const x0 = sd ? W - 46 : 0; const cg = ctx.createLinearGradient(x0, 0, x0 + 46, 0); cg.addColorStop(0, '#7a0c1c'); cg.addColorStop(0.5, '#c1121f'); cg.addColorStop(1, '#7a0c1c'); ctx.fillStyle = cg; ctx.fillRect(x0, 0, 46, Hc); });
    // estrade
    const quad = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };
    const fl = [P(-4.8, 0, 8.6), P(4.8, 0, 8.6), P(4.8, 0, -0.4), P(-4.8, 0, -0.4)];
    quad([P(-4.8, 0, -0.4), P(4.8, 0, -0.4), P(4.8, -0.6, -0.4), P(-4.8, -0.6, -0.4)], '#2b2d42');
    quad(fl, '#4a3b7a');
    ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.lineWidth = 1;
    for (let z = 0; z <= 8; z += 0.8) { const a = P(-4.8, 0, z), b = P(4.8, 0, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    // guirlande d'ampoules au bord de l'estrade
    for (let k = 0; k <= 16; k++) { const [x, y, sc] = P(-4.8 + k * 0.6, -0.3, -0.4); ctx.fillStyle = (k + Math.floor(T * 4)) % 2 ? '#ffd60a' : '#fff3b0'; ctx.beginPath(); ctx.arc(x, y, 0.09 * sc, 0, 7); ctx.fill(); }
    // ligne de départ
    const sl = [P(-3.6, 0.01, ZSTART - 0.5), P(3.6, 0.01, ZSTART - 0.5), P(3.6, 0.01, ZSTART + 0.5), P(-3.6, 0.01, ZSTART + 0.5)];
    quad(sl, 'rgba(255,255,255,0.08)');
    // les cases
    const Q = st.qs[st.qi], rvT = st.phase === 'reveal' && root._rvAt ? (performance.now() - root._rvAt) / 1000 : -1;
    const ang = st.mode === 'mort' && rvT >= 0 && !st.saved ? U.clamp((rvT - 0.35) / 0.35, 0, 1) * 1.45 : 0;
    root._quads = [];
    const holes = {};
    SQ.forEach(([cx, cz], k) => {
      const x0 = cx - SW, x1 = cx + SW, z0 = cz - SD, z1 = cz + SD;
      const pts = [P(x0, 0, z1), P(x1, 0, z1), P(x1, 0, z0), P(x0, 0, z0)];
      root._quads[k] = pts;
      const open = ang > 0 && k !== Q.c && st.phase === 'reveal';
      const col = COLORS[k];
      // bordure lumineuse
      quad([P(x0 - 0.12, 0.005, z1 + 0.12), P(x1 + 0.12, 0.005, z1 + 0.12), P(x1 + 0.12, 0.005, z0 - 0.12), P(x0 - 0.12, 0.005, z0 - 0.12)], st.phase === 'reveal' ? (k === Q.c ? '#b7f5c4' : '#5a4b8a') : '#ffffffcc');
      if (open) {
        holes[k] = pts;
        const hg = ctx.createLinearGradient(0, pts[3][1], 0, pts[0][1]); hg.addColorStop(0, '#000'); hg.addColorStop(1, '#1a1028');
        quad(pts, hg);
        // deux battants qui pivotent vers le bas
        const xm = cx;
        const half = (hx, ex) => { const c = Math.cos(ang), s2 = Math.sin(ang), w = ex - hx; const fx = hx + w * c, fy = -Math.abs(w) * s2; return [P(hx, 0, z1), P(fx, fy, z1), P(fx, fy, z0), P(hx, 0, z0)]; };
        quad(half(x0, xm), shade(col, 0.55)); quad(half(x1, xm), shade(col, 0.45));
      } else {
        const tg = ctx.createLinearGradient(pts[3][0], pts[3][1], pts[1][0], pts[1][1]); tg.addColorStop(0, shade(col, 1.15)); tg.addColorStop(1, shade(col, 0.85));
        const dim = st.phase === 'reveal' && k !== Q.c;
        ctx.globalAlpha = dim ? 0.45 : 1; quad(pts, tg); ctx.globalAlpha = 1;
        // ligne de trappe au milieu
        const m0 = P(cx, 0.006, z1), m1 = P(cx, 0.006, z0); ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
        // lettre peinte au sol
        const [lx, ly, ls] = P(cx, 0.01, cz);
        ctx.save(); ctx.translate(lx, ly); ctx.scale(1, 0.5); ctx.font = '900 ' + Math.round(ls * 1.6) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillText(LET[k], 0, 0); ctx.restore();
        if (st.phase === 'reveal' && k === Q.c) { ctx.globalAlpha = 0.35 + 0.25 * Math.sin(T * 8); quad(pts, '#ffffff'); ctx.globalAlpha = 1; }
      }
    });
    // personnages
    const now = performance.now(), dt = Math.min(0.05, (now - (root._lt || now)) / 1000); root._lt = now;
    const occ = {}; st.players.forEach((_, i) => { const k = st.pos[i]; if (k >= 0 && (st.alive[i] || st.fell.includes(i))) (occ[k] = occ[k] || []).push(i); });
    const list = st.players.map((pl, i) => {
      const c = root._ch[i] || (root._ch[i] = { x: START[i], z: ZSTART, y: 0, vy: 0, walk: 0 });
      let tx = START[i], tz = ZSTART;
      if (st.phase !== 'intro' && st.pos[i] >= 0 && (st.alive[i] || st.fell.includes(i))) {
        const k = st.pos[i], o = occ[k] || [i], sl = SLOTS[Math.min(4, o.length)][o.indexOf(i)] || [0, 0];
        tx = SQ[k][0] + sl[0]; tz = SQ[k][1] + sl[1];
      }
      const fallen = !st.alive[i] && !st.fell.includes(i);
      if (fallen) return null;
      const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz), sp = 7 * dt;
      if (d > 0.01) { const m = Math.min(1, sp / d); c.x += dx * m; c.z += dz * m; c.walk += dt * 14; c.face = dx; } else c.walk = 0;
      // chute dans la trappe
      if (st.fell.includes(i) && ang > 0.3 && holes[st.pos[i]]) { c.vy -= 30 * dt; c.y += c.vy * dt; }
      if (st.phase !== 'reveal') { c.y = 0; c.vy = 0; }
      return { i, c, pl };
    }).filter(Boolean).sort((a, b) => b.c.z - a.c.z);
    list.forEach(({ i, c, pl }) => {
      const [x, y, sc] = P(c.x, c.y, c.z);
      if (c.y < 0) { ctx.save(); const h = holes[st.pos[i]]; if (h) { ctx.beginPath(); h.forEach(([px, py], k) => k ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.clip(); } }
      drawChar(ctx, x, y, sc, pl, c, T, st.phase === 'reveal' && st.pos[i] === Q.c && st.alive[i], rvT);
      if (c.y < 0) ctx.restore();
    });
    // confettis sur la bonne case
    if (rvT >= 0 && rvT < 2.5 && (occ[Q.c] || []).length) {
      const [cx, cy, sc] = P(SQ[Q.c][0], 1.8, SQ[Q.c][1]);
      for (let k = 0; k < 24; k++) { const a = k * 0.9, rr = rvT * sc * 2.4 * (0.5 + (k % 5) / 5); ctx.fillStyle = ['#ffd60a', '#ff4d6d', '#4cc9f0', '#80ed99'][k % 4]; ctx.fillRect(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.6 + rvT * rvT * 30, 6, 4); }
    }
  }

  // petit personnage : corps en couleur du joueur, grosse tête, ombre
  function drawChar(ctx, x, y, sc, pl, c, T, happy, rvT) {
    const u = sc * 0.22, bob = c.walk ? Math.abs(Math.sin(c.walk)) * u * 0.6 : (happy && rvT >= 0 ? Math.abs(Math.sin(rvT * 9)) * u * 1.6 : 0);
    ctx.save(); ctx.translate(x, y);
    if (c.y >= 0) { ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, u * 2.3, u * 0.8, 0, 0, 7); ctx.fill(); }
    ctx.translate(0, -bob);
    // jambes
    const lg = c.walk ? Math.sin(c.walk) * u * 0.8 : 0;
    ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.ellipse(-u * 0.8 + lg * 0.3, -u * 0.5, u * 0.7, u * 0.55, 0, 0, 7); ctx.ellipse(u * 0.8 - lg * 0.3, -u * 0.5, u * 0.7, u * 0.55, 0, 0, 7); ctx.fill();
    // corps
    const bg = ctx.createLinearGradient(-u * 2, 0, u * 2, 0); bg.addColorStop(0, shade(pl.color, 1.2)); bg.addColorStop(1, shade(pl.color, 0.75));
    ctx.fillStyle = bg; ctx.beginPath(); ctx.ellipse(0, -u * 2.6, u * 1.9, u * 2.2, 0, 0, 7); ctx.fill();
    // bras
    const arm = happy ? -1 : 0.2;
    ctx.strokeStyle = shade(pl.color, 0.8); ctx.lineWidth = u * 0.9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-u * 1.7, -u * 3.2); ctx.lineTo(-u * 2.6, -u * 3.2 + arm * u * 2.2 + lg * 0.4); ctx.moveTo(u * 1.7, -u * 3.2); ctx.lineTo(u * 2.6, -u * 3.2 + arm * u * 2.2 - lg * 0.4); ctx.stroke();
    // tête
    ctx.fillStyle = '#f6d3b3'; ctx.beginPath(); ctx.arc(0, -u * 6, u * 2.3, 0, 7); ctx.fill();
    ctx.fillStyle = shade(pl.color, 0.6); ctx.beginPath(); ctx.arc(0, -u * 6.4, u * 2.35, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();   // cheveux / casquette
    ctx.fillStyle = '#1d1d24'; ctx.beginPath(); ctx.arc(-u * 0.8, -u * 5.8, u * 0.32, 0, 7); ctx.arc(u * 0.8, -u * 5.8, u * 0.32, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1d1d24'; ctx.lineWidth = Math.max(1, u * 0.25); ctx.beginPath();
    if (c.y < 0) ctx.arc(0, -u * 4.8, u * 0.5, 0, 7); else ctx.arc(0, -u * 5.2, u * 0.7, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // avatar au-dessus
    ctx.font = Math.round(u * 2.6) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(pl.avatar, 0, -u * 10);
    ctx.restore();
  }

  if (typeof window !== 'undefined') { window.__QUIZ = { pickQuestions }; setTimeout(() => window.loadQuiz(), 1500); }
})();
