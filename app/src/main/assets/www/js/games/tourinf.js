/* Tour infernale — 1 à 4 joueurs : chacun son tour, lâche un bloc qui se balance au bout de la grue.
   Un bloc raté ou une tour qui s'écroule coûte une vie. Le dernier en jeu gagne (en solo : bats ton record). */
'use strict';
(function () {
  const BW = 1, BH = 0.42, BASE = 1.5, FALL_MS = 520, AFTER_MS = 900, PERFECT = 0.07;
  const JIT = { '1': 95, '2': 60, '3': 38 };   // imprécision des robots (en millisecondes de réflexe)

  const swingA = s => 1.55 + Math.min(0.6, s.turns * 0.02);
  const swingT = s => Math.max(0.85, 2.3 - s.turns * 0.045);                 // ça accélère au fil de la partie
  const swingX = (s, t) => swingA(s) * Math.sin(2 * Math.PI * (t - s.swing0) / 1000 / swingT(s));
  const topX = s => s.blocks.length ? s.blocks[s.blocks.length - 1].x : 0;
  const topW = s => s.blocks.length ? BW : BASE;
  const alive = s => s.players.map((_, i) => i).filter(i => s.lives[i] > 0);

  function nextTurn(s, now) {
    const al = alive(s);
    if (s.players.length > 1 ? al.length <= 1 : al.length === 0) return endGame(s);
    let t = s.turn;
    for (let k = 0; k < s.players.length; k++) { t = (t + 1) % s.players.length; if (s.lives[t] > 0) break; }
    s.turn = t; s.phase = 'swing'; s.swing0 = now + 400; s.turns++;
    s.aim = null;
  }
  function endGame(s) {
    s.over = true;
    if (s.players.length === 1) { s.winners = []; s.msg = '🏗️ ' + s.best + ' étage' + (s.best > 1 ? 's' : '') + ' au plus haut · ' + s.placed[0] + ' blocs posés'; s.overDelay = 1200; return; }
    const al = alive(s);
    s.winners = al.length ? al : [];
    if (!al.length) { const m = Math.max(...s.placed); s.winners = s.players.map((_, i) => i).filter(i => s.placed[i] === m); }
    s.msg = s.players.map((pl, i) => pl.avatar + ' ' + U.esc(pl.name) + ' : ' + s.placed[i] + ' blocs' + (s.perfect[i] ? ' · ' + s.perfect[i] + ' parfaits' : '')).join('<br>');
  }

  // la tour tient-elle ? pour chaque bloc, le centre de gravité de ce qu'il porte doit rester au-dessus de lui
  function weakLevel(blocks) {
    let sum = 0, n = 0;
    for (let k = blocks.length - 1; k >= 1; k--) {
      sum += blocks[k].x; n++;
      const com = sum / n, below = blocks[k - 1];
      if (Math.abs(com - below.x) > BW / 2) return k;   // tout ce qui est au-dessus du bloc k-1 bascule
    }
    sum += blocks[0] ? blocks[0].x : 0; n++;
    if (blocks.length && Math.abs(sum / n) > BASE / 2) return 0;
    return -1;
  }

  function land(s, p, x, now) {
    const tx = topX(s), half = (topW(s) + BW) / 2;
    s.drop = { x, p, at: now };
    if (Math.abs(x - tx) >= half * 0.97) {
      s.res = { k: 'miss', p, x }; s.lives[p]--; fx(s, 'down');
    } else {
      let perfect = false;
      if (s.blocks.length && Math.abs(x - tx) < PERFECT) { x = tx; perfect = true; }
      s.blocks.push({ x, p });
      const w = weakLevel(s.blocks);
      if (w >= 0) {
        const fallen = s.blocks.splice(w);
        s.res = { k: 'fall', p, n: fallen.length, fallen }; s.lives[p]--; fx(s, 'boom');
      } else {
        s.placed[p]++; if (perfect) { s.perfect[p]++; fx(s, 'crown'); } else fx(s, 'tap');
        s.res = { k: perfect ? 'perfect' : 'ok', p };
      }
    }
    s.best = Math.max(s.best, s.blocks.length);
    s.phase = 'after'; s.nextAt = now + FALL_MS + AFTER_MS;
  }

  registerGame({
    id: 'tourinf', name: 'Tour infernale', emoji: '🏗️', color: '#f77f00',
    tag: 'Empile les blocs sans tout faire tomber', seats: { min: 1, max: 4 },
    options: [
      { key: 'lives', label: 'Vies', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '2' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Tremblants'], ['2', 'Habiles'], ['3', 'Architectes']], def: '2' },
    ],
    rules: '<p>Un bloc se balance au bout de la grue. <b>Touche l\'écran</b> pour le lâcher au bon moment, bien au-dessus de la tour.</p>' +
      '<p>Un bloc mal centré fait <b>pencher</b> la tour : si trop de blocs débordent du même côté, le haut de la tour <b>s\'écroule</b> ! Un bloc pile au centre (« Parfait ! ») ne fait pas pencher.</p>' +
      '<p>Bloc raté ou tour écroulée : tu perds une vie. Chacun son tour ; la grue va de plus en plus vite. Le dernier joueur en jeu gagne. En solo, monte le plus haut possible !</p>',
    init(players, o, now) {
      now = now || Date.now();
      const L = +o.lives || 2;
      const s = { players, lives: players.map(() => L), maxLives: L, placed: players.map(() => 0), perfect: players.map(() => 0), blocks: [], turn: players.length - 1, turns: -1, best: 0, lvl: o.lvl || '2', over: false };
      nextTurn(s, now + 800);
      return s;
    },
    active: s => s.over ? [] : [s.turn],
    score: (s, p) => (s.players.length === 1 ? s.blocks.length + '🏢 ' : '') + '❤'.repeat(Math.max(0, s.lives[p])),
    act(s, p, a, now) {
      if (s.over || s.phase !== 'swing' || p !== s.turn || !a || a.drop == null || now < s.swing0) return false;
      // position vue par le joueur (décalage du réseau toléré)
      let x = +a.drop; const real = swingX(s, now);
      if (!isFinite(x) || Math.abs(x - real) > swingA(s) * 0.7) x = real;
      land(s, p, U.clamp(x, -swingA(s), swingA(s)), now);
      return true;
    },
    tick(s, now) {
      if (s.over) return false;
      if (s.phase === 'after') { if (now >= s.nextAt) { s.res = null; s.drop = null; nextTurn(s, now); return true; } return false; }
      // robot : il vise le haut de la tour, avec une erreur selon son niveau
      if (s.players[s.turn].bot && now >= s.swing0 + 700) {
        if (s.aim == null) {
          // les bons robots recentrent la tour quand elle penche
          const corr = s.lvl === '3' ? 0.6 : s.lvl === '2' ? 0.3 : 0, tx = topX(s);
          const want = U.clamp(tx * (1 - corr), tx - 0.4, tx + 0.4);
          // plus la grue va vite, plus une petite erreur de timing décale le bloc
          const speed = swingA(s) * 2 * Math.PI / swingT(s);
          s.aim = want + (Math.random() * 2 - 1) * (JIT[s.lvl] || 60) / 1000 * speed;
        }
        const x = swingX(s, now), xn = swingX(s, now + 50);
        if ((x - s.aim) * (xn - s.aim) <= 0 || Math.abs(x - s.aim) < 0.03) { land(s, s.turn, U.clamp(s.aim, -swingA(s), swingA(s)), now); return true; }
      }
      return false;
    },
    status(s, v) {
      if (s.over) return '';
      return turnStatus(s, v, '· ' + s.blocks.length + ' étage' + (s.blocks.length > 1 ? 's' : ''));
    },
    render(root, s, v) {
      root._s = s; root._v = v; root._t = performance.now();
      const mine = v.me.filter(i => !s.players[i].bot);
      const key = s.gameNo + '|' + mine.join(',');
      if (root._key === key) return;
      root._key = key; root.innerHTML = '';
      const cv = U.h('canvas.ti-cv', { width: 540, height: 760 });
      const btn = U.h('button.btn.big.ti-drop', null, '⬇️ Lâcher !');
      root.append(U.h('div.ti-wrap', null, cv), btn);
      const send = () => {
        const st = root._s, vv = root._v;
        if (st.phase !== 'swing' || !vv.me.includes(st.turn) || st.players[st.turn].bot) return;
        const now = vv.now();
        if (now < st.swing0) return;
        vv.send(st.turn, { drop: Math.round(swingX(st, now) * 1000) / 1000 });
      };
      U.tap(cv, send); U.tap(btn, send);
      if (window.__tiKey) document.removeEventListener('keydown', window.__tiKey);
      window.__tiKey = e => { if (root.isConnected && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); send(); } };
      document.addEventListener('keydown', window.__tiKey);
      const ctx = cv.getContext('2d');
      let cam = 0, wob = 0, wobV = 0, lastRes = null;
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        const st = root._s, vv = root._v, now = vv.now();
        const W = cv.width, H = cv.height, U1 = 120;   // 1 unité = 120 px
        const myTurn = st.phase === 'swing' && vv.me.includes(st.turn) && !st.players[st.turn].bot;
        btn.disabled = !myTurn; btn.style.setProperty('--pc', st.players[st.turn].color);
        btn.textContent = myTurn ? '⬇️ Lâcher !' + (vv.me.filter(i => !st.players[i].bot).length > 1 ? ' (' + st.players[st.turn].name + ')' : '') : '⏳ ' + st.players[st.turn].name;
        const nB = st.blocks.length;
        // caméra : le haut de la tour reste au tiers inférieur
        const want = Math.max(0, nB * BH - 2.4);
        cam += (want - cam) * 0.08;
        // ciel : de jour vers le soir puis les étoiles
        const h = U.clamp(nB / 40, 0, 1);
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, `hsl(${210 - h * 30},${70 - h * 30}%,${62 - h * 50}%)`); g.addColorStop(1, `hsl(${200 - h * 160},${70}%,${80 - h * 50}%)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        if (h > 0.5) { ctx.fillStyle = '#ffffffaa'; for (let k = 0; k < 40; k++) { const sx = (k * 137) % W, sy = (k * 91 + cam * 20) % H; ctx.fillRect(sx, sy, 2, 2); } }
        const gy = H - 60 + cam * U1;        // niveau du sol à l'écran
        const X = x => W / 2 + x * U1, Y = y => gy - y * U1;
        // nuages
        ctx.fillStyle = '#ffffff55';
        for (let k = 0; k < 4; k++) { const cy = ((k * 210 + cam * 40) % (H + 100)) - 50, cx2 = (k * 170 + now / 60) % (W + 200) - 100; ctx.beginPath(); ctx.ellipse(cx2, cy, 60, 18, 0, 0, 7); ctx.fill(); }
        // sol et socle
        if (gy < H + 40) {
          ctx.fillStyle = '#5a8f3c'; ctx.fillRect(0, gy, W, H);
          ctx.fillStyle = '#6d6875'; ctx.fillRect(X(-BASE / 2), gy - 14, BASE * U1, 14);
        }
        // oscillation de la tour : elle penche selon son déséquilibre
        let sum = 0; st.blocks.forEach(b => { sum += b.x; });
        const lean = nB ? (sum / nB) * 0.06 : 0;
        if (st.res && st.res !== lastRes) { lastRes = st.res; if (st.res.k !== 'miss') wobV += (st.res.k === 'fall' ? 0.06 : 0.025) * (st.drop && st.drop.x < 0 ? -1 : 1); }
        wobV += -wob * 0.08; wobV *= 0.93; wob += wobV;
        ctx.save(); ctx.translate(X(0), gy - 14); ctx.rotate(lean + wob * 0.4); ctx.translate(-X(0), -(gy - 14));
        st.blocks.forEach((b, k) => drawBlock(ctx, X(b.x - BW / 2), Y((k + 1) * BH) - 14, BW * U1, BH * U1, st.players[b.p].color, k));
        ctx.restore();
        // bloc qui tombe / blocs qui s'écroulent
        const ft = st.drop ? (now - st.drop.at) / FALL_MS : 0;
        if (st.res && st.drop) {
          if (st.res.k === 'fall') {
            st.res.fallen.forEach((b, j) => {
              const k = nB + j, t = Math.min(2, ft), dir = Math.sign(b.x - (nB ? st.blocks[nB - 1].x : 0)) || 1;
              ctx.save(); ctx.translate(X(b.x + dir * t * t * 1.5), Y((k + 1) * BH) - 14 + t * t * 300);
              ctx.rotate(dir * t * 1.6); drawBlock(ctx, -BW * U1 / 2, 0, BW * U1, BH * U1, st.players[b.p].color, k); ctx.restore();
            });
          } else if (st.res.k === 'miss') {
            const t = Math.min(2, ft);
            drawBlock(ctx, X(st.drop.x - BW / 2), Y(nB * BH + 2.4) + t * t * 520, BW * U1, BH * U1, st.players[st.drop.p].color, nB);
          }
          // message
          const msg = { perfect: 'Parfait !', ok: '', miss: 'Raté !', fall: 'Ça s\'écroule !' }[st.res.k];
          if (msg) { ctx.font = '900 40px Nunito, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#0008'; ctx.strokeText(msg, W / 2, 130); ctx.fillStyle = st.res.k === 'perfect' ? '#ffd60a' : '#fff'; ctx.fillText(msg, W / 2, 130); }
        }
        // grue : câble et bloc qui se balance
        if (st.phase === 'swing') {
          const t = Math.max(now, st.swing0), x = swingX(st, t);
          const hookY = Y(nB * BH + 2.4) - 14;
          ctx.strokeStyle = '#333'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(X(x), hookY); ctx.stroke();
          ctx.fillStyle = '#ffbe0b'; ctx.fillRect(0, 0, W, 10);
          drawBlock(ctx, X(x - BW / 2), hookY, BW * U1, BH * U1, st.players[st.turn].color, nB);
          // repère : le haut de la tour
          ctx.setLineDash([6, 8]); ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2;
          const tx = nB ? st.blocks[nB - 1].x : 0;
          ctx.beginPath(); ctx.moveTo(X(tx), hookY + BH * U1 + 6); ctx.lineTo(X(tx), Y(nB * BH) - 18); ctx.stroke(); ctx.setLineDash([]);
        }
        // hauteur (et record en solo)
        ctx.font = '900 22px Nunito, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.fillText('🏢 ' + nB, 14, 40);
        if (st.players.length === 1) {
          const rec = Store.get('tourinf_best', 0);
          if (st.best > rec && st.over) Store.set('tourinf_best', st.best);
          ctx.textAlign = 'right'; ctx.fillText('Record : ' + Math.max(rec, st.over ? st.best : 0), W - 14, 40);
        }
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    },
  });

  // un étage d'immeuble aux couleurs du joueur
  function drawBlock(ctx, x, y, w, h, col, k) {
    ctx.fillStyle = '#0003'; ctx.fillRect(x + 4, y + 4, w, h);
    ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff22'; ctx.fillRect(x, y, w, h * 0.22);
    ctx.fillStyle = '#00000022'; ctx.fillRect(x, y + h * 0.82, w, h * 0.18);
    ctx.fillStyle = k % 3 === 0 ? '#ffe8a3' : '#cfe8ff';
    for (let q = 0; q < 4; q++) ctx.fillRect(x + w * (0.1 + q * 0.22), y + h * 0.32, w * 0.12, h * 0.36);
    ctx.strokeStyle = '#0005'; ctx.lineWidth = 2; ctx.strokeRect(x, y, w, h);
  }
})();
