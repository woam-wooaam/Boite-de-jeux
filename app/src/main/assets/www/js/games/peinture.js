/* Bataille de peinture — 1 à 4 joueurs : couvre le plus de surface de ta couleur */
'use strict';
(function () {
  const G = 22, STEP = 105;
  const D = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
  const OPP = { U: 'D', D: 'U', L: 'R', R: 'L' };
  const CW = { U: 'R', R: 'D', D: 'L', L: 'U' }, CCW = { U: 'L', L: 'D', D: 'R', R: 'U' };
  const ok = (x, y) => x >= 0 && y >= 0 && x < G && y < G;

  function paint(s, p, x, y, rad) {
    for (let dy = -rad; dy <= rad; dy++) for (let dx = -rad; dx <= rad; dx++) {
      const X = x + dx, Y = y + dy; if (ok(X, Y)) s.grid[Y * G + X] = p;
    }
  }
  function counts(s) { const c = s.players.map(() => 0); s.grid.forEach(v => { if (v >= 0) c[v]++; }); return c; }
  function botDir(s, i) {
    const b = s.brush[i]; let best = b.dir, bs = -1e9;
    for (const d of 'UDLR') {
      if (d === OPP[b.dir]) continue;
      let sc = Math.random() * 1.5;
      for (let k = 1; k <= 5; k++) {
        const x = b.x + D[d][0] * k, y = b.y + D[d][1] * k;
        if (!ok(x, y)) { sc -= k === 1 ? 100 : 2; break; }
        sc += s.grid[y * G + x] === i ? 0 : (s.grid[y * G + x] < 0 ? 1.2 : 1.6) / k;
      }
      s.items.forEach(it => { const dd = Math.abs(it.x - (b.x + D[d][0])) + Math.abs(it.y - (b.y + D[d][1])); sc += 6 / (1 + dd); });
      if (d === b.dir) sc += 0.6;
      if (s.lvl === '1') sc += Math.random() * 3;
      if (sc > bs) { bs = sc; best = d; }
    }
    return best;
  }
  function step(s, now) {
    s.brush.forEach((b, i) => {
      if (s.players[i].bot) b.dir = botDir(s, i);
      else while (b.queue.length) { const d = b.queue.shift(); if (d !== OPP[b.dir]) { b.dir = d; break; } }
      let nx = b.x + D[b.dir][0], ny = b.y + D[b.dir][1];
      if (!ok(nx, ny)) { b.dir = CW[b.dir]; nx = b.x + D[b.dir][0]; ny = b.y + D[b.dir][1]; if (!ok(nx, ny)) { b.dir = OPP[b.dir]; nx = b.x + D[b.dir][0]; ny = b.y + D[b.dir][1]; } }
      b.x = nx; b.y = ny;
      paint(s, i, b.x, b.y, b.big > now ? 1 : 0);
      const k = s.items.findIndex(it => it.x === b.x && it.y === b.y);
      if (k >= 0) {
        const it = s.items.splice(k, 1)[0];
        if (it.t === 'bomb') { paint(s, i, b.x, b.y, 3); fx(s, 'boom'); } else { b.big = now + 4000; fx(s, 'crown'); }
      }
    });
    if (now >= s.nextItem && s.items.length < 3) {
      s.items.push({ x: 2 + U.rnd(G - 4), y: 2 + U.rnd(G - 4), t: Math.random() < 0.6 ? 'bomb' : 'big' });
      s.nextItem = now + 3500 + Math.random() * 3000;
    }
    s.cnt = counts(s);
  }

  registerGame({
    id: 'peinture', name: 'Bataille de peinture', emoji: '🎨', color: '#ff70a6',
    tag: 'Couvre tout de ta couleur', seats: { min: 1, max: 4 },
    options: [
      { key: 'dur', label: 'Durée', choices: [['30', '30 s'], ['45', '45 s'], ['60', '60 s']], def: '45' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Distraits'], ['2', 'Malins']], def: '2' },
    ],
    rules: '<p>Ton pinceau avance tout seul et peint les cases de ta couleur. <b>Dirige-le</b> pour couvrir le plus de surface, même par-dessus la peinture des autres !</p><p>💣 Bombe de peinture : grosse tache autour de toi. ⭐ Super pinceau : tu peins plus large pendant 4 s.</p><p>À la fin du temps, la plus grande surface gagne. Seul : fais le meilleur pourcentage !</p>',
    init(players, o, now) {
      const starts = [[3, G - 4, 'R'], [G - 4, 3, 'L'], [3, 3, 'D'], [G - 4, G - 4, 'U']];
      const s = { players, grid: Array(G * G).fill(-1), brush: players.map((_, i) => ({ x: starts[i][0], y: starts[i][1], dir: starts[i][2], queue: [], big: 0 })), items: [], nextItem: now + 5000, cnt: players.map(() => 0), lvl: o.lvl || '2', dur: (+o.dur || 45) * 1000, startAt: now + 3200, cd: 4, next: now + 3200, over: false, solo: players.length === 1 };
      s.endAt = s.startAt + s.dur;
      s.brush.forEach((b, i) => paint(s, i, b.x, b.y, 1));
      s.cnt = counts(s);
      return s;
    },
    score: (s, p) => Math.round(s.cnt[p] * 100 / (G * G)) + '%',
    active: () => [],
    act(s, p, a) {
      const b = s.brush[p]; if (!b || !a || s.over) return false;
      const last = b.queue.length ? b.queue[b.queue.length - 1] : b.dir;
      let d = a.d; if (a.turn) d = a.turn > 0 ? CW[last] : CCW[last];
      if (!D[d] || d === last || d === OPP[last]) return false;
      if (b.queue.length < 3) b.queue.push(d);
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      if (now >= s.endAt) {
        s.over = true;
        const best = Math.max(...s.cnt), w = s.players.map((_, i) => i).filter(i => s.cnt[i] === best);
        if (s.solo) { s.winners = [0]; s.msg = 'Surface peinte : <b>' + Math.round(s.cnt[0] * 100 / (G * G)) + ' %</b>'; }
        else if (w.length > 1) s.draw = true; else s.winners = w;
        return true;
      }
      if (now < s.next) return false;
      s.next = Math.max(s.next + STEP, now + STEP * 0.5);
      step(s, now);
      return true;
    },
    status(s) { return s.over ? '' : s.cd > 0 ? '⏱️ Prêts ? <b>' + s.cd + '</b>' : '⏱️ <b>' + Math.max(0, Math.ceil((s.endAt - s.now) / 1000)) + ' s</b>'; },
    render(root, s, v) {
      const humans = v.me.filter(i => !s.players[i].bot);
      const key = s.gameNo + '|' + humans.join(',');
      if (root._key !== key) {
        root._key = key; root.innerHTML = '';
        const cv = U.h('canvas.py-cv', { width: G * 28, height: G * 28 });
        root._cv = cv; root._count = U.h('div.db-count.hidden');
        const mid = U.h('div.pa-mid', null, cv, root._count);
        if (humans.length >= 2) {
          root.append(partyLayout(humans, mid, p => U.h('div.sn-pad.py-pad', { style: { '--pc': s.players[p].color } },
            U.tap(U.h('button', null, '⟲'), () => v.send(p, { turn: -1 })), U.h('span', null, s.players[p].avatar),
            U.tap(U.h('button', null, '⟳'), () => v.send(p, { turn: 1 })))));
        } else {
          root.append(mid);
          const me = humans[0];
          if (me != null) {
            let sx = 0, sy = 0;
            mid.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
            mid.addEventListener('pointermove', e => {
              if (!(e.buttons & 1) && e.pointerType === 'mouse') return;
              const dx = e.clientX - sx, dy = e.clientY - sy;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
              v.send(me, { d: Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U') }); sx = e.clientX; sy = e.clientY;
            });
            const btn = (d, t) => U.tap(U.h('button.sn-arrow.' + d, null, t), () => v.send(me, { d }));
            root.append(U.h('div.sn-dpad', null, btn('U', '▲'), btn('L', '◀'), btn('R', '▶'), btn('D', '▼')));
          }
        }
      }
      root._count.textContent = s.cd > 0 ? String(s.cd) : '';
      root._count.classList.toggle('hidden', !(s.cd > 0));
      const ctx = root._cv.getContext('2d'), C = root._cv.width / G;
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(0, 0, root._cv.width, root._cv.height);
      for (let i = 0; i < G * G; i++) {
        const o = s.grid[i]; if (o < 0) continue;
        ctx.fillStyle = s.players[o].color; ctx.fillRect((i % G) * C, ((i / G) | 0) * C, C + 0.5, C + 0.5);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = Math.floor(C * 0.9) + 'px sans-serif';
      s.items.forEach(it => ctx.fillText(it.t === 'bomb' ? '💣' : '⭐', (it.x + 0.5) * C, (it.y + 0.55) * C));
      s.brush.forEach((b, i) => {
        ctx.beginPath(); ctx.arc((b.x + 0.5) * C, (b.y + 0.5) * C, C * (b.big > s.now ? 0.95 : 0.7), 0, Math.PI * 2);
        ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = s.players[i].color; ctx.stroke();
        ctx.fillText(s.players[i].avatar, (b.x + 0.5) * C, (b.y + 0.55) * C);
      });
    },
  });
})();
