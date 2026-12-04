/* Mini-golf — 1 à 4 joueurs, 6 trous */
'use strict';
(function () {
  const W = 100, H = 160, BR = 2.3, HR = 4.2, MAXS = 190, DT = 1 / 60, MAXST = 6;
  const HOLES = [
    { start: [50, 140], hole: [50, 30], par: 2, walls: [] },
    { start: [50, 142], hole: [50, 24], par: 2, walls: [[28, 76, 44, 9]] },
    { start: [18, 146], hole: [82, 20], par: 3, walls: [[0, 106, 66, 8], [34, 56, 66, 8]] },
    { start: [50, 146], hole: [50, 18], par: 3, walls: [[16, 104, 18, 14], [66, 104, 18, 14], [41, 64, 18, 16], [10, 34, 16, 10], [74, 34, 16, 10]] },
    { start: [16, 146], hole: [84, 146], par: 3, walls: [[40, 36, 20, 124]] },
    { start: [50, 148], hole: [50, 16], par: 3, walls: [[0, 92, 40, 7], [60, 92, 40, 7], [22, 46, 56, 7], [0, 46, 6, 7], [94, 46, 6, 7]] },
  ];

  function simStep(b, walls, hole) {
    b.x += b.vx * DT; b.y += b.vy * DT;
    const sp = Math.hypot(b.vx, b.vy);
    const dec = Math.max(0, sp - (sp * 1.1 + 14) * DT);
    if (sp > 0) { b.vx *= dec / sp; b.vy *= dec / sp; }
    // bords
    if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx) * 0.8; b.hit = 1; }
    if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx) * 0.8; b.hit = 1; }
    if (b.y < BR) { b.y = BR; b.vy = Math.abs(b.vy) * 0.8; b.hit = 1; }
    if (b.y > H - BR) { b.y = H - BR; b.vy = -Math.abs(b.vy) * 0.8; b.hit = 1; }
    for (const [x, y, w, h] of walls) {
      const cx = U.clamp(b.x, x, x + w), cy = U.clamp(b.y, y, y + h);
      const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
      if (d < BR) {
        let nx, ny;
        if (d > 1e-6) { nx = dx / d; ny = dy / d; }
        else { // centre dans le mur : sortir par le côté le plus proche
          const o = [[b.x - x, -1, 0], [x + w - b.x, 1, 0], [b.y - y, 0, -1], [y + h - b.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]; nx = o[1]; ny = o[2];
        }
        b.x = cx + nx * BR; b.y = cy + ny * BR;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) { b.vx -= 1.8 * vn * nx; b.vy -= 1.8 * vn * ny; b.hit = 1; }
      }
    }
    const hd = Math.hypot(b.x - hole[0], b.y - hole[1]);
    if (hd < HR && Math.hypot(b.vx, b.vy) < 105) { b.in = true; b.x = hole[0]; b.y = hole[1]; b.vx = b.vy = 0; }
    else if (hd < HR) { // trop vite : légère déviation
      b.vx += (hole[0] - b.x) * 4 * DT * 10; b.vy += (hole[1] - b.y) * 4 * DT * 10;
    }
    return b.in || Math.hypot(b.vx, b.vy) < 1.5;
  }
  function simulate(start, vx, vy, hl) {
    const b = { x: start.x, y: start.y, vx, vy };
    for (let k = 0; k < 600; k++) if (simStep(b, hl.walls, hl.hole)) break;
    return b;
  }

  function nextTurn(s) {
    const n = s.players.length;
    for (let k = 1; k <= n; k++) { const q = (s.turn + k) % n; if (!s.balls[q].in) { s.turn = q; return true; } }
    return false;
  }
  function startHole(s, now) {
    const hl = HOLES[s.h];
    s.balls = s.players.map(() => ({ x: hl.start[0], y: hl.start[1], vx: 0, vy: 0, in: false }));
    s.strokes.forEach(st => st.push(0));
    s.turn = s.h % s.players.length; s.phase = 'aim'; s.nextAt = 0;
    void now;
  }

  registerGame({
    id: 'golf', name: 'Mini-golf', emoji: '⛳', color: '#52b788',
    tag: '6 trous, vise bien !', seats: { min: 1, max: 4 },
    options: [{ key: 'lvl', label: 'Robots', choices: [['1', 'Débutants'], ['2', 'Bons'], ['3', 'Pros']], def: '2' }],
    rules: '<p>À ton tour, <b>tire ton doigt en arrière</b> depuis n\'importe où sur le parcours (comme un lance-pierre) puis lâche : plus tu tires loin, plus c\'est fort.</p><p>Mets la balle dans le trou en un minimum de coups. Maximum 6 coups par trou.</p><p>Après 6 trous, le plus petit total gagne !</p>',
    init(players, o, now) {
      const s = { players, h: 0, strokes: players.map(() => []), lvl: o.lvl || '2', over: false, solo: players.length === 1 };
      startHole(s, now);
      return s;
    },
    waiting: s => s.phase === 'aim' ? [s.turn] : [],
    botDelay: 900,
    score: (s, p) => s.strokes[p].reduce((a, b) => a + b, 0),
    act(s, p, a) {
      if (s.over || s.phase !== 'aim' || p !== s.turn || !a || a.vx == null) return false;
      let vx = +a.vx, vy = +a.vy; const sp = Math.hypot(vx, vy);
      if (!(sp > 3)) return false;
      if (sp > MAXS) { vx *= MAXS / sp; vy *= MAXS / sp; }
      const b = s.balls[p]; b.vx = vx; b.vy = vy;
      s.strokes[p][s.h]++; s.phase = 'roll'; fx(s, 'tap');
      return true;
    },
    tick(s, now) {
      if (s.phase === 'between') {
        if (now < s.nextAt) return false;
        s.h++;
        if (s.h >= HOLES.length) {
          s.over = true;
          const tot = s.players.map((_, i) => s.strokes[i].reduce((a, b) => a + b, 0)), best = Math.min(...tot);
          const w = s.players.map((_, i) => i).filter(i => tot[i] === best);
          if (s.solo) { s.winners = [0]; const par = HOLES.reduce((a, h) => a + h.par, 0); s.msg = '<b>' + tot[0] + '</b> coups (par ' + par + ')'; }
          else if (w.length > 1) s.draw = true; else s.winners = w;
          return true;
        }
        startHole(s, now); return true;
      }
      if (s.phase !== 'roll') return false;
      const b = s.balls[s.turn], hl = HOLES[s.h];
      let stopped = false; b.hit = 0;
      for (let k = 0; k < 3 && !stopped; k++) stopped = simStep(b, hl.walls, hl.hole);
      if (b.hit) fx(s, 'flip');
      if (!stopped) return true;
      b.vx = b.vy = 0;
      const p = s.turn;
      if (b.in) { fx(s, s.strokes[p][s.h] === 1 ? 'win' : 'good'); s.lastIn = { p, n: s.strokes[p][s.h] }; }
      else if (s.strokes[p][s.h] >= MAXST) { b.in = true; b.x = hl.hole[0]; b.y = hl.hole[1]; s.lastIn = { p, n: MAXST, max: true }; }
      if (!nextTurn(s)) { s.phase = 'between'; s.nextAt = now + 1800; return true; }
      s.phase = 'aim';
      return true;
    },
    bot(s, p) {
      const hl = HOLES[s.h], b = s.balls[p];
      const noise = { '1': 0.16, '2': 0.07, '3': 0.025 }[s.lvl] || 0.07;
      let best = null, bd = 1e9;
      // d'abord vers le trou, puis tout autour
      const a0 = Math.atan2(hl.hole[1] - b.y, hl.hole[0] - b.x) * 180 / Math.PI;
      const angs = [0, -3, 3, -6, 6]; for (let a = 10; a < 360; a += 6) angs.push(a);
      search: for (const da of angs) for (const pw of [0.25, 0.38, 0.5, 0.65, 0.8, 1]) {
        const ang = (a0 + da) * Math.PI / 180, vx = Math.cos(ang) * pw * MAXS, vy = Math.sin(ang) * pw * MAXS;
        const r = simulate(b, vx, vy, hl);
        const d = r.in ? -pw : Math.hypot(r.x - hl.hole[0], r.y - hl.hole[1]);
        if (d < bd) { bd = d; best = [vx, vy]; }
        if (r.in) break search;
      }
      const ang = Math.atan2(best[1], best[0]) + (Math.random() - 0.5) * noise, sp = Math.hypot(best[0], best[1]) * (1 + (Math.random() - 0.5) * noise * 1.5);
      return { vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp };
    },
    status(s, v) {
      if (s.over) return '';
      const hl = HOLES[s.h];
      let t = 'Trou <b>' + (s.h + 1) + '/' + HOLES.length + '</b> · par ' + hl.par;
      if (s.phase === 'between') return t + ' · ⛳ trou terminé !';
      if (s.lastIn && s.phase === 'aim' && s.lastIn.p !== s.turn) {
        const L = s.lastIn; t += ' · ' + U.esc(s.players[L.p].name) + (L.max ? ' : 6 coups max' : ' : dans le trou en ' + L.n + ' !');
      }
      return t + '<br>' + turnStatus(s, v, '(coup ' + (s.strokes[s.turn][s.h] + 1) + ')');
    },
    render(root, s, v) {
      root._s = s; root._v = v; root._t = performance.now();
      const key = s.gameNo + '|' + v.me.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const S = 5;
        const cv = U.h('canvas.py-cv.gf-cv', { width: W * S, height: H * S });
        root.append(U.h('div.gf-mid', null, cv));
        let aim = null;
        const toC = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
        const can = () => { const st = root._s; return st.phase === 'aim' && canPlay(st, root._v, st.turn); };
        cv.addEventListener('pointerdown', e => { if (!can()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) { } aim = { id: e.pointerId, from: toC(e), to: toC(e) }; root._aim = aim; });
        cv.addEventListener('pointermove', e => { if (aim && e.pointerId === aim.id) { aim.to = toC(e); } });
        const up = e => {
          if (!aim || e.pointerId !== aim.id) return;
          const dx = aim.from[0] - aim.to[0], dy = aim.from[1] - aim.to[1], pw = Math.min(1, Math.hypot(dx, dy) / 45);
          const st = root._s; aim = null; root._aim = null;
          if (pw > 0.04 && can()) { const d = Math.hypot(dx, dy); root._v.send(st.turn, { vx: dx / d * pw * MAXS, vy: dy / d * pw * MAXS }); }
        };
        cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => { aim = null; root._aim = null; });
        const ctx = cv.getContext('2d');
        const loop = () => {
          if (!cv.isConnected || root._key !== key) return;
          const st = root._s, hl = HOLES[st.h] || HOLES[HOLES.length - 1], dt = Math.min(0.1, (performance.now() - root._t) / 1000);
          ctx.save(); ctx.scale(S, S);
          ctx.fillStyle = '#2d6a4f'; ctx.fillRect(0, 0, W, H);
          for (let y = 0; y < H; y += 10) { ctx.fillStyle = (y / 10) % 2 ? '#40916c' : '#3b8a63'; ctx.fillRect(0, y, W, 10); }
          ctx.fillStyle = '#8d5524';
          hl.walls.forEach(([x, y, w, h]) => { ctx.fillRect(x, y, w, h); });
          ctx.fillStyle = '#b07d4f'; hl.walls.forEach(([x, y, w]) => ctx.fillRect(x, y, w, 1.5));
          ctx.strokeStyle = '#8d5524'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
          // départ et trou
          ctx.fillStyle = '#ffffff33'; ctx.fillRect(hl.start[0] - 6, hl.start[1] - 3, 12, 6);
          ctx.beginPath(); ctx.arc(hl.hole[0], hl.hole[1], HR, 0, 7); ctx.fillStyle = '#081c15'; ctx.fill();
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(hl.hole[0], hl.hole[1]); ctx.lineTo(hl.hole[0], hl.hole[1] - 14); ctx.stroke();
          ctx.fillStyle = '#ff4d6d'; ctx.beginPath(); ctx.moveTo(hl.hole[0], hl.hole[1] - 14); ctx.lineTo(hl.hole[0] + 8, hl.hole[1] - 11.5); ctx.lineTo(hl.hole[0], hl.hole[1] - 9); ctx.fill();
          (st.balls || []).forEach((b, i) => {
            if (b.in) return;
            const moving = st.phase === 'roll' && i === st.turn;
            const x = b.x + (moving ? b.vx * dt : 0), y = b.y + (moving ? b.vy * dt : 0);
            ctx.beginPath(); ctx.arc(x + 0.5, y + 0.7, BR, 0, 7); ctx.fillStyle = '#0005'; ctx.fill();
            ctx.beginPath(); ctx.arc(x, y, BR, 0, 7); ctx.fillStyle = '#fff'; ctx.fill();
            ctx.lineWidth = 1.1; ctx.strokeStyle = st.players[i].color; ctx.stroke();
            if (i === st.turn && st.phase === 'aim') { ctx.beginPath(); ctx.arc(x, y, BR + 2 + Math.sin(performance.now() / 200), 0, 7); ctx.strokeStyle = '#ffbe0b'; ctx.lineWidth = 0.6; ctx.stroke(); }
          });
          const A = root._aim;
          if (A && st.phase === 'aim') {
            const b = st.balls[st.turn];
            const dx = A.from[0] - A.to[0], dy = A.from[1] - A.to[1], d = Math.hypot(dx, dy) || 1, pw = Math.min(1, d / 45);
            ctx.strokeStyle = pw > 0.8 ? '#ff4d6d' : pw > 0.45 ? '#ffbe0b' : '#fff'; ctx.lineWidth = 1.4; ctx.setLineDash([2.5, 2]);
            ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + dx / d * pw * 40, b.y + dy / d * pw * 40); ctx.stroke(); ctx.setLineDash([]);
            ctx.fillStyle = '#fff'; ctx.font = '5px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(Math.round(pw * 100) + ' %', b.x, b.y - 6);
          }
          ctx.restore();
          root._raf = requestAnimationFrame(loop);
        };
        cancelAnimationFrame(root._raf); loop();
      }
    },
  });
  if (typeof window !== 'undefined') window.__GOLF = { HOLES };
})();
