/* Air hockey — 2 joueurs (seul contre le robot) */
'use strict';
(function () {
  const W = 1, H = 1.6, PR = 0.045, MR = 0.075, GOAL = 0.38, MAXV = 3.2, MSPD = 5, DT = 0.01;
  const SPEED = { '1': 1.6, '2': 2.6, '3': 3.8 };

  function resetPuck(s, toward) {
    s.puck = { x: W / 2, y: H / 2 + (toward === 0 ? 0.18 : toward === 1 ? -0.18 : 0), vx: 0, vy: 0 };
  }
  function clampMallet(p, x, y) {
    x = U.clamp(x, MR, W - MR);
    y = p === 0 ? U.clamp(y, H / 2 + MR, H - MR) : U.clamp(y, MR, H / 2 - MR);
    return [x, y];
  }
  function physics(s) {
    // maillets : vers leur cible, vitesse limitée
    s.mallets.forEach((m, p) => {
      const [tx, ty] = clampMallet(p, m.tx, m.ty);
      const dx = tx - m.x, dy = ty - m.y, d = Math.hypot(dx, dy), mx = (s.players[p].bot ? SPEED[lvRob(s, p)] || 2.6 : MSPD) * DT;
      const k = d > mx ? mx / d : 1;
      m.vx = dx * k / DT; m.vy = dy * k / DT;
      m.x += dx * k; m.y += dy * k;
    });
    const P = s.puck;
    P.x += P.vx * DT; P.y += P.vy * DT;
    const f = Math.max(0, 1 - 0.3 * DT); P.vx *= f; P.vy *= f;
    // chocs maillet / palet
    s.mallets.forEach(m => {
      const dx = P.x - m.x, dy = P.y - m.y, d = Math.hypot(dx, dy);
      if (d < PR + MR && d > 1e-6) {
        const nx = dx / d, ny = dy / d;
        P.x = m.x + nx * (PR + MR); P.y = m.y + ny * (PR + MR);
        const rel = (P.vx - m.vx) * nx + (P.vy - m.vy) * ny;
        if (rel < 0) { P.vx -= 1.9 * rel * nx; P.vy -= 1.9 * rel * ny; s.hit = 1; s.hits = (s.hits || 0) + 1; }
      }
    });
    // bords
    if (P.x < PR) { P.x = PR; P.vx = Math.abs(P.vx) * 0.9; s.bounce = 1; }
    if (P.x > W - PR) { P.x = W - PR; P.vx = -Math.abs(P.vx) * 0.9; s.bounce = 1; }
    const inGoal = Math.abs(P.x - W / 2) < GOAL / 2;
    if (P.y < PR && !inGoal) { P.y = PR; P.vy = Math.abs(P.vy) * 0.9; s.bounce = 1; }
    if (P.y > H - PR && !inGoal) { P.y = H - PR; P.vy = -Math.abs(P.vy) * 0.9; s.bounce = 1; }
    if (P.y < -PR) return 0;  // but du joueur du bas (0)
    if (P.y > H + PR) return 1;
    const sp = Math.hypot(P.vx, P.vy);
    if (sp > MAXV) { P.vx *= MAXV / sp; P.vy *= MAXV / sp; }
    return -1;
  }
  function botTarget(s, p) {
    const P = s.puck, m = s.mallets[p];
    const sideOk = p === 1 ? P.y < H / 2 + 0.01 : P.y > H / 2 - 0.01;
    s.aim = s.aim || [0, 0];
    if (sideOk) {
      if (!s.aimSet || s.aimSet[p] !== s.hits) { s.aimSet = s.aimSet || [-1, -1]; s.aimSet[p] = s.hits; s.aim[p] = (Math.random() - 0.5) * 0.5; }
      const gx = W / 2 + s.aim[p], gy = p === 1 ? H : 0;
      let dx = gx - P.x, dy = gy - P.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const slow = Math.hypot(P.vx, P.vy) < 0.4;
      const ready = slow || (p === 1 ? m.y < P.y - 0.02 : m.y > P.y + 0.02);
      if (ready) return [P.x + dx * 0.06, P.y + dy * 0.06];
      return [P.x - dx * (PR + MR + 0.03), P.y - dy * (PR + MR + 0.03)];
    }
    return [W / 2 + (P.x - W / 2) * 0.6, p === 1 ? 0.18 : H - 0.18];
  }

  registerGame({
    id: 'hockey', name: 'Air hockey', emoji: '🏒', color: '#4cc9f0',
    tag: 'Marque dans le but adverse', seats: { min: 2, max: 2 },
    options: [
      { key: 'target', label: 'Buts pour gagner', choices: [['5', '5'], ['7', '7'], ['10', '10']], def: '7' },
      { key: 'lvl', label: 'Robot', choices: [['1', 'Lent'], ['2', 'Moyen'], ['3', 'Rapide']], def: '2' },
    ],
    rules: '<p>Fais glisser ton doigt dans <b>ta moitié</b> de la table pour déplacer ton maillet et frapper le palet.</p><p>Marque dans le but de l\'adversaire ! Le premier au nombre de buts gagne.</p><p>Sur un seul téléphone : un joueur à chaque bout de l\'écran, chacun touche son côté.</p>',
    init(players, o, now) {
      const s = { players, scores: [0, 0], target: +o.target || 7, lvl: o.lvl || '2', mallets: [{ x: W / 2, y: H - 0.2, tx: W / 2, ty: H - 0.2, vx: 0, vy: 0 }, { x: W / 2, y: 0.2, tx: W / 2, ty: 0.2, vx: 0, vy: 0 }], pauseUntil: now + 2500, cd: 3, over: false };
      s.lastConcede = U.rnd(2);
      resetPuck(s, s.lastConcede);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: () => [0, 1],
    act(s, p, a) {
      if (!a || a.x == null || p < 0 || p > 1) return false;
      const [x, y] = clampMallet(p, +a.x, +a.y);
      s.mallets[p].tx = x; s.mallets[p].ty = y;
      return false;
    },
    tick(s, now) {
      if (s.over) return false;
      if (now < s.pauseUntil) {
        const cd = Math.ceil((s.pauseUntil - now) / 1000);
        if (s.first !== false && cd !== s.cd) { s.cd = cd; fx(s, 'count'); }
        s.mallets.forEach((m, p) => { if (s.players[p].bot) { m.tx = W / 2; m.ty = p ? 0.2 : H - 0.2; } });
        for (let k = 0; k < 5; k++) physics(s);
        resetPuck(s, s.lastConcede == null ? -1 : s.lastConcede);
        return true;
      }
      if (s.cd !== 0) { s.cd = 0; s.first = false; fx(s, 'go'); }
      s.players.forEach((pl, p) => { if (pl.bot) { const [x, y] = botTarget(s, p); s.mallets[p].tx = x; s.mallets[p].ty = y; } });
      s.hit = 0; s.bounce = 0;
      for (let k = 0; k < 5; k++) {
        const g = physics(s);
        if (g >= 0) {
          const scorer = g; s.scores[scorer]++; fx(s, 'win'); s.lastGoal = scorer; s.lastConcede = 1 - scorer;
          if (s.scores[scorer] >= s.target) { s.over = true; s.winners = [scorer]; s.msg = s.scores[0] + ' – ' + s.scores[1]; return true; }
          s.pauseUntil = now + 1300; resetPuck(s, 1 - scorer); break;
        }
      }
      if (s.hit) fx(s, 'tap'); else if (s.bounce) fx(s, 'flip');
      // palet coincé ou immobile trop longtemps : relance vers le centre
      const P = s.puck;
      if (Math.hypot(P.vx, P.vy) < 0.25) {
        s.still = (s.still || 0) + 1;
        if (s.still > 50) {
          let dx = W / 2 - P.x + (Math.random() - 0.5) * 0.3, dy = H / 2 - P.y; const d = Math.hypot(dx, dy) || 1;
          if (d < 0.05) dy = Math.random() < 0.5 ? -1 : 1;
          P.vx = dx / (Math.hypot(dx, dy) || 1) * 1.2; P.vy = dy / (Math.hypot(dx, dy) || 1) * 1.2; s.still = 0;
        }
      } else s.still = 0;
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ <b>' + s.cd + '</b>';
      if (s.lastGoal != null && s.now < s.pauseUntil) return '🥅 <b>BUT</b> de ' + U.esc(s.players[s.lastGoal].name) + ' !';
      return '<b>' + s.scores[0] + ' – ' + s.scores[1] + '</b>';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._t = performance.now();
      // en réseau, le joueur du haut voit la table retournée (son but en bas)
      const flip = !v.local && humans.length === 1 && humans[0] === 1;
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const S = 500;
        const cv = U.h('canvas.py-cv.hk-cv', { width: W * S, height: H * S });
        root._count = U.h('div.db-count.hidden');
        root.append(U.h('div.hk-mid', null, cv, root._count));
        root._local = {};
        const toTable = (e) => {
          const r = cv.getBoundingClientRect();
          let x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
          if (flip) { x = W - x; y = H - y; }
          return [x, y];
        };
        const owner = (y) => {
          if (humans.length === 2) return y > H / 2 ? 0 : 1;
          return humans[0];
        };
        const ptr = {};
        let lastSend = 0;
        const move = (e) => {
          const [x, y] = toTable(e);
          let p = ptr[e.pointerId]; if (p == null) p = ptr[e.pointerId] = owner(y);
          if (p == null || !humans.includes(p)) return;
          const [cx, cy] = clampMallet(p, x, y);
          root._local[p] = [cx, cy];
          const now = performance.now();
          if (v.local || now - lastSend > 33) { lastSend = now; v.send(p, { x: cx, y: cy }); }
        };
        cv.addEventListener('pointerdown', e => { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { } delete ptr[e.pointerId]; move(e); });
        cv.addEventListener('pointermove', e => { if (ptr[e.pointerId] != null || e.pointerType === 'mouse' && e.buttons) move(e); });
        const end = e => { delete ptr[e.pointerId]; };
        cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
        const ctx = cv.getContext('2d');
        const loop = () => {
          if (!cv.isConnected || root._key !== key) return;
          const st = root._s, dt = Math.min(0.1, (performance.now() - root._t) / 1000);
          ctx.save();
          if (flip) { ctx.translate(cv.width, cv.height); ctx.rotate(Math.PI); }
          ctx.scale(S, S);
          ctx.fillStyle = '#e8f6ff'; ctx.fillRect(0, 0, W, H);
          ctx.lineWidth = 0.008; ctx.strokeStyle = '#ff4d6d88';
          ctx.beginPath(); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(W / 2, H / 2, 0.14, 0, 7); ctx.stroke();
          ctx.strokeStyle = '#3a86ff88';
          ctx.beginPath(); ctx.arc(W / 2, 0, GOAL / 2 + 0.05, 0, Math.PI); ctx.stroke();
          ctx.beginPath(); ctx.arc(W / 2, H, GOAL / 2 + 0.05, Math.PI, 0); ctx.stroke();
          ctx.fillStyle = st.players[1].color; ctx.fillRect(W / 2 - GOAL / 2, 0, GOAL, 0.018);
          ctx.fillStyle = st.players[0].color; ctx.fillRect(W / 2 - GOAL / 2, H - 0.018, GOAL, 0.018);
          const P = st.puck;
          const live = st.now >= st.pauseUntil;
          const px = P.x + (live ? P.vx * dt : 0), py = P.y + (live ? P.vy * dt : 0);
          ctx.beginPath(); ctx.arc(px + 0.006, py + 0.008, PR, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
          ctx.beginPath(); ctx.arc(px, py, PR, 0, 7); ctx.fillStyle = '#222'; ctx.fill();
          ctx.beginPath(); ctx.arc(px, py, PR * 0.6, 0, 7); ctx.strokeStyle = '#555'; ctx.lineWidth = 0.006; ctx.stroke();
          st.mallets.forEach((m, p) => {
            const lp = root._local[p] && humans.includes(p) ? root._local[p] : null;
            const mx = lp ? lp[0] : m.x, my = lp ? lp[1] : m.y;
            ctx.beginPath(); ctx.arc(mx + 0.006, my + 0.01, MR, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
            ctx.beginPath(); ctx.arc(mx, my, MR, 0, 7); ctx.fillStyle = st.players[p].color; ctx.fill();
            ctx.beginPath(); ctx.arc(mx, my, MR * 0.55, 0, 7); ctx.fillStyle = '#ffffff55'; ctx.fill();
            ctx.save(); ctx.translate(mx, my); if (flip || (p === 1 && !flip && humans.length !== 1)) ctx.rotate(Math.PI);
            ctx.font = '0.07px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(st.players[p].avatar, 0, 0.004);
            ctx.restore();
          });
          ctx.restore();
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
    },
  });
})();
