/* Toupies sumo — 1 à 4 joueurs : pousse les autres hors de l'arène (un seul bouton !) */
'use strict';
(function () {
  const R0 = 1, TR = 0.11, SPIN = 3.3, DASH = 1.35, COOL = 380, DT = 0.01;

  function newRound(s, now) {
    const n = s.players.length;
    s.tops = s.players.map((_, i) => {
      const a = Math.PI / 2 + i * 2 * Math.PI / n + (n === 2 ? 0 : 0.3);
      return { x: Math.cos(a) * 0.55, y: Math.sin(a) * 0.55, vx: 0, vy: 0, ang: a + Math.PI, dir: 1, cool: 0, out: false, fall: 0 };
    });
    s.R = R0; s.phase = 'play'; s.roundStart = now + 2200; s.roundWin = -1; s.round++;
    s.cd = 3;
  }
  function physics(s, now) {
    const t = s.tops, el = (now - s.roundStart) / 1000;
    if (el > 10) s.R = Math.max(0.5, R0 - (el - 10) * 0.025);
    for (const a of t) {
      if (a.out) continue;
      a.ang += SPIN * a.dir * DT;
      a.x += a.vx * DT; a.y += a.vy * DT;
      const f = Math.max(0, 1 - 1.5 * DT); a.vx *= f; a.vy *= f;
    }
    for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
      const a = t[i], b = t[j]; if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 2 * TR && d > 1e-6) {
        const nx = dx / d, ny = dy / d, ov = 2 * TR - d;
        a.x -= nx * ov / 2; a.y -= ny * ov / 2; b.x += nx * ov / 2; b.y += ny * ov / 2;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel > 0) {
          const k = rel * 1.12;
          a.vx -= k * nx; a.vy -= k * ny; b.vx += k * nx; b.vy += k * ny;
          s.bump = (s.bump || 0) + 1;
        }
      }
    }
    for (const a of t) if (!a.out && Math.hypot(a.x, a.y) > s.R + TR * 0.3) { a.out = true; a.fall = now; fx(s, 'down'); }
  }
  function botThink(s, i, now) {
    const a = s.tops[i]; if (a.out || now < a.cool) return;
    const dx = Math.cos(a.ang), dy = Math.sin(a.ang), r = Math.hypot(a.x, a.y);
    const lvl = s.lvl;
    // sauvetage : près du bord et flèche vers le centre
    if (r > s.R * 0.62 && (-(a.x * dx + a.y * dy) / r) > 0.9) return dash(a, now);
    let best = null, bd = 9;
    s.tops.forEach((o, j) => { if (j !== i && !o.out) { const d = Math.hypot(o.x - a.x, o.y - a.y); if (d < bd) { bd = d; best = o; } } });
    if (!best) return;
    const ox = (best.x - a.x) / bd, oy = (best.y - a.y) / bd;
    const aim = dx * ox + dy * oy;
    const thr = lvl === '3' ? 0.96 : lvl === '2' ? 0.93 : 0.85;
    const chance = lvl === '3' ? 0.5 : lvl === '2' ? 0.3 : 0.15;
    if (aim > thr && Math.random() < chance) {
      // éviter de foncer dehors
      const nx = a.x + dx * 0.5, ny = a.y + dy * 0.5;
      if (Math.hypot(nx, ny) < s.R * 0.95 || bd < 0.4) dash(a, now);
    }
  }
  function dash(a, now) { a.vx += Math.cos(a.ang) * DASH; a.vy += Math.sin(a.ang) * DASH; a.dir = -a.dir; a.cool = now + COOL; }

  registerGame({
    id: 'toupies', name: 'Toupies sumo', emoji: '🌀', color: '#00b4d8',
    tag: 'Éjecte les autres de l\'arène', seats: { min: 2, max: 4 },
    options: [
      { key: 'target', label: 'Manches gagnantes', choices: [['2', '2'], ['3', '3'], ['5', '5']], def: '3' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Maladroits'], ['2', 'Malins'], ['3', 'Redoutables']], def: '2' },
    ],
    rules: '<p>Chaque toupie a une <b>flèche qui tourne</b> tout autour d\'elle. Appuie sur <b>ton bouton</b> pour foncer dans la direction de la flèche !</p><p>Pousse les autres <b>hors de l\'arène</b> sans tomber toi-même. Après chaque élan, la flèche change de sens. L\'arène rétrécit avec le temps…</p><p>Le dernier sur l\'arène gagne la manche.</p>',
    init(players, o, now) {
      const s = { players, scores: players.map(() => 0), target: +o.target || 3, lvl: o.lvl || '2', round: 0, over: false };
      newRound(s, now);
      return s;
    },
    score: (s, p) => s.scores[p],
    active: s => s.tops ? s.tops.map((t, i) => t.out ? -1 : i).filter(i => i >= 0) : [],
    act(s, p, a, now) {
      if (s.over || s.phase !== 'play' || now < s.roundStart || !a || !a.tap) return false;
      const t = s.tops[p]; if (!t || t.out || now < t.cool) return false;
      dash(t, now); fx(s, 'tap');
      return false;
    },
    tick(s, now) {
      if (s.phase === 'end') {
        if (now >= s.nextAt) { if (s.matchOver) { s.over = true; return true; } newRound(s, now); return true; }
        return false;
      }
      if (now < s.roundStart) { const cd = Math.ceil((s.roundStart - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      s.players.forEach((p, i) => { if (p.bot) botThink(s, i, now); });
      const b0 = s.bump || 0;
      for (let k = 0; k < 5; k++) physics(s, now);
      if ((s.bump || 0) > b0) fx(s, 'bad');
      const alive = s.tops.map((t, i) => t.out ? -1 : i).filter(i => i >= 0);
      if (alive.length <= 1) {
        s.phase = 'end'; s.nextAt = now + 2200;
        if (alive.length === 1) {
          s.roundWin = alive[0]; s.scores[alive[0]]++; fx(s, 'good');
          if (s.scores[alive[0]] >= s.target) { s.matchOver = true; s.winners = [alive[0]]; s.nextAt = now + 1500; }
        }
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.phase === 'end') return s.roundWin >= 0 ? '🏆 Manche pour <b>' + U.esc(s.players[s.roundWin].name) + '</b> !' : 'Égalité, on recommence !';
      if (s.cd > 0) return '⏱️ Manche ' + s.round + ' · <b>' + s.cd + '</b>';
      return 'Manche ' + s.round + ' · premier à <b>' + s.target + '</b>';
    },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      root._s = s; root._v = v; root._t = performance.now();
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const cv = U.h('canvas.py-cv.tp-cv', { width: 640, height: 640 });
        root._count = U.h('div.db-count.hidden');
        const mid = U.h('div.pa-mid', null, cv, root._count);
        root._btns = {};
        root.append(partyLayout(humans.length ? humans : [], mid, p => (root._btns[p] = partyBtn(s, p, 'Foncer !', () => v.send(p, { tap: 1 })))));
        const ctx = cv.getContext('2d');
        const loop = () => {
          if (!cv.isConnected || root._key !== key) return;
          const st = root._s, dt = Math.min(0.12, (performance.now() - root._t) / 1000);
          const W = cv.width, sc = W / 2 / 1.12, cx = W / 2;
          ctx.clearRect(0, 0, W, W);
          ctx.beginPath(); ctx.arc(cx, cx, 1.08 * sc, 0, 7); ctx.fillStyle = '#0b2545'; ctx.fill();
          ctx.beginPath(); ctx.arc(cx, cx, st.R * sc, 0, 7);
          const g = ctx.createRadialGradient(cx, cx, 10, cx, cx, st.R * sc); g.addColorStop(0, '#fefae0'); g.addColorStop(1, '#e9c46a');
          ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#e76f51'; ctx.stroke();
          ctx.beginPath(); ctx.arc(cx, cx, st.R * sc * 0.5, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = '#e76f5155'; ctx.stroke();
          (st.tops || []).forEach((t, i) => {
            let x = t.x, y = t.y, scale = 1;
            if (!t.out && st.phase === 'play' && st.cd === 0) { x += t.vx * dt; y += t.vy * dt; }
            if (t.out) { scale = Math.max(0, 1 - (st.now - t.fall) / 700); if (scale <= 0) return; }
            const X = cx + x * sc, Y = cx + y * sc, r = TR * sc * scale;
            const col = st.players[i].color;
            ctx.save(); ctx.translate(X, Y);
            ctx.beginPath(); ctx.arc(3, 5, r, 0, 7); ctx.fillStyle = '#0004'; ctx.fill();
            ctx.rotate(t.ang * 3);
            for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, k * Math.PI / 3, (k + 0.5) * Math.PI / 3); ctx.fillStyle = k % 2 ? col : '#fff'; ctx.fill(); }
            ctx.restore();
            ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.lineWidth = 4; ctx.strokeStyle = col; ctx.stroke();
            ctx.font = Math.floor(r * 1.1) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(st.players[i].avatar, X, Y + 2);
            if (!t.out) {
              const a = t.ang + SPIN * t.dir * dt, L = r + 26;
              ctx.beginPath(); ctx.moveTo(X + Math.cos(a) * (r + 6), Y + Math.sin(a) * (r + 6)); ctx.lineTo(X + Math.cos(a) * L, Y + Math.sin(a) * L);
              ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.lineCap = 'round'; ctx.stroke();
              ctx.beginPath(); ctx.arc(X + Math.cos(a) * L, Y + Math.sin(a) * L, 7, 0, 7); ctx.fillStyle = col; ctx.fill();
            }
          });
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
      for (const p in root._btns) root._btns[p].classList.toggle('off', !!(s.tops && s.tops[p] && s.tops[p].out));
    },
  });
})();
