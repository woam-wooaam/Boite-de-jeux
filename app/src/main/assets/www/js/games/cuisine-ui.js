/* Chefs en folie — rendu animé (canvas) et commandes tactiles (joystick flottant + boutons) */
'use strict';
(function () {
  const T = 64;   // pixels par case

  function joystickPad(p, pl, send) {
    const pad = U.h('div.ck2-pad', { style: { '--pc': pl.color } });
    const zone = U.h('div.ck2-joy'), base = U.h('div.ck2-base'), knob = U.h('div.ck2-knob');
    zone.append(U.h('span.ck2-hint', null, '🕹️'), base, knob);
    let id = null, ox = 0, oy = 0, last = [0, 0], lastSent = 0, timer = null;
    const R = 46;
    const push = (x, y, force) => {
      const now = performance.now();
      if (!force && Math.hypot(x - last[0], y - last[1]) < 0.06 && now - lastSent < 250) return;
      if (!force && now - lastSent < 35) { clearTimeout(timer); timer = setTimeout(() => push(x, y, true), 36); return; }
      last = [x, y]; lastSent = now; send(p, { mv: [Math.round(x * 100) / 100, Math.round(y * 100) / 100] });
    };
    const place = (el, x, y) => { el.style.left = x + 'px'; el.style.top = y + 'px'; };
    zone.addEventListener('pointerdown', e => {
      e.preventDefault(); if (id != null) return;
      id = e.pointerId; try { zone.setPointerCapture(id); } catch (er) { }
      const r = zone.getBoundingClientRect();
      ox = U.clamp(e.clientX - r.left, R, r.width - R); oy = U.clamp(e.clientY - r.top, R, r.height - R);
      place(base, ox, oy); place(knob, ox, oy); zone.classList.add('on');
      move(e);
    });
    const move = e => {
      if (e.pointerId !== id) return;
      const r = zone.getBoundingClientRect();
      let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      place(knob, ox + dx, oy + dy);
      let x = dx / R, y = dy / R; if (Math.hypot(x, y) < 0.18) { x = 0; y = 0; }
      push(x, y);
    };
    const end = e => { if (e.pointerId !== id) return; id = null; zone.classList.remove('on'); clearTimeout(timer); push(0, 0, true); };
    zone.addEventListener('pointermove', move);
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    const btn = (cls, label, sub) => U.h('button.ck2-b.' + cls, null, U.h('span', null, label), sub ? U.h('small', null, sub) : null);
    const grab = U.tap(btn('grab', '✋', 'prendre'), () => send(p, { a: 1 }));
    const use = btn('use', '🔪', 'maintenir');
    use.addEventListener('pointerdown', e => { e.preventDefault(); use.classList.add('on'); send(p, { use: true }); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => use.addEventListener(ev, () => { if (use.classList.contains('on')) { use.classList.remove('on'); send(p, { use: false }); } }));
    const dash = U.tap(btn('dash', '💨'), () => send(p, { dash: 1 }));
    const btns = U.h('div.ck2-btns', { style: { '--pc': pl.color } }, U.h('div.ck2-av', null, pl.avatar), grab, use, dash);
    zone.style.setProperty('--pc', pl.color);
    pad.append(zone, btns);
    return { pad, zone, btns };
  }

  function staticLayer(K, s) {
    const [R, C] = K.dims(s), cv = document.createElement('canvas');
    cv.width = C * T; cv.height = R * T;
    const g = cv.getContext('2d');
    const emo = (t, x, y, sz) => { g.font = Math.floor(sz) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y); };
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const t = K.tile(s, r, c), x = c * T, y = r * T;
      if (t === '.') {
        g.fillStyle = (r + c) % 2 ? '#f3e3c3' : '#ead6b0'; g.fillRect(x, y, T, T);
        g.strokeStyle = '#d9c39a'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
        continue;
      }
      if (t === '=') { g.fillStyle = '#3c2a5a'; g.fillRect(x, y, T, T); g.fillStyle = '#ffffff10'; g.fillRect(x, y, T, 6); continue; }
      // plan de travail : dessus + façade
      const top = { S: '#5c677d', E: '#8d99ae', W: '#2a9d8f', X: '#495057', R: '#6c757d' }[t] || '#c08552';
      g.fillStyle = top; g.fillRect(x, y, T, T);
      g.fillStyle = '#ffffff22'; g.fillRect(x, y, T, 5);
      g.fillStyle = '#00000033'; g.fillRect(x, y + T - 10, T, 10);
      g.strokeStyle = '#00000040'; g.strokeRect(x + 0.5, y + 0.5, T - 1, T - 1);
      if (t === '#' || t === 'M' || t === 'D' || t === 'Z') { g.fillStyle = '#a86b3c'; for (let k = 1; k < 4; k++) g.fillRect(x + 4, y + k * 13, T - 8, 1); }
      if (K.CRATE[t]) {
        g.fillStyle = '#8a5a35'; g.fillRect(x + 6, y + 8, T - 12, T - 18);
        g.strokeStyle = '#5e3b20'; g.lineWidth = 3; g.strokeRect(x + 6, y + 8, T - 12, T - 18); g.lineWidth = 1;
        emo(K.EMO[K.CRATE[t]][0], x + T / 2, y + T / 2 - 1, T * 0.5);
      }
      if (t === 'C') { g.fillStyle = '#f1d6a8'; g.beginPath(); g.roundRect ? g.roundRect(x + 7, y + 9, T - 14, T - 20, 8) : g.rect(x + 7, y + 9, T - 14, T - 20); g.fill(); g.strokeStyle = '#c9a26b'; g.stroke(); emo('🔪', x + T * 0.78, y + T * 0.22, T * 0.26); }
      if (t === 'S') { for (const [bx, by] of [[0.33, 0.4], [0.67, 0.4]]) { g.beginPath(); g.arc(x + T * bx, y + T * by, T * 0.14, 0, 7); g.strokeStyle = '#212529'; g.lineWidth = 4; g.stroke(); } g.lineWidth = 1; g.fillStyle = '#ff7b00'; g.fillRect(x + 10, y + T - 9, T - 20, 3); }
      if (t === 'E') { g.fillStyle = '#4cc9f0'; g.beginPath(); g.roundRect ? g.roundRect(x + 8, y + 10, T - 16, T - 24, 10) : g.rect(x + 8, y + 10, T - 16, T - 24); g.fill(); g.fillStyle = '#ffffff66'; g.fillRect(x + 12, y + 14, T - 30, 4); emo('🚰', x + T * 0.82, y + T * 0.18, T * 0.24); }
      if (t === 'W') { g.fillStyle = '#21867a'; for (let k = 0; k < 4; k++) g.fillRect(x, y + 10 + k * 12, T, 5); emo('🛎️', x + T / 2, y + T / 2, T * 0.46); }
      if (t === 'X') { g.beginPath(); g.arc(x + T / 2, y + T / 2 - 2, T * 0.3, 0, 7); g.fillStyle = '#212529'; g.fill(); emo('🗑️', x + T / 2, y + T / 2 - 2, T * 0.4); }
      if (t === 'R') { emo('↩️', x + T / 2, y + T * 0.3, T * 0.3); }
      if (t === 'Z') { g.fillStyle = '#d62828'; g.fillRect(x + T / 2 - 3, y + 4, 6, 12); }
      if (t === 'D') { emo('🍽️', x + T * 0.2, y + T * 0.2, T * 0.2); }
    }
    return cv;
  }

  window.__CK_RENDER = function (game, root, s, v, K) {
    const humans = v.me.filter(i => !s.players[i].bot);
    root._s = s; root._v = v; root._st = performance.now();
    const key = s.gameNo + '|' + humans.join(',') + '|' + s.lv;
    if (root._key !== key) {
      root._key = key; root.innerHTML = '';
      const [R, C] = K.dims(s);
      if (root.parentElement) root.parentElement.classList.add('ck2-screen');
      if (window.setOrientation) window.setOrientation('landscape');   // dans l'appli : paysage automatique
      root._hud = U.h('div.ck2-hud', null, root._orders = U.h('div.ck-orders'), U.h('div.ck2-sc', null, root._time = U.h('b'), root._score = U.h('span')));
      root._msg = U.h('div.ck2-msg');
      const cv = U.h('canvas.ck-cv', { width: C * T, height: R * T });
      root._count = U.h('div.db-count.hidden');
      const turn = U.h('div.ck2-turn', null, '🔄 Tourne le téléphone pour une plus grande cuisine');
      const mid = U.h('div.ck-mid', null, cv, root._msg, root._count, turn);
      const sideL = U.h('div.ck2-side.l'), sideR = U.h('div.ck2-side.r');
      const pads = U.h('div.ck2-pads.n' + humans.length);
      root.classList.add('ck2-n' + humans.length);
      root.append(U.h('div.ck2-row', null, sideL, U.h('div.ck2-center', null, root._hud, mid), sideR), pads);
      const pe = humans.map(p => joystickPad(p, s.players[p], (pp, a) => root._v.send(pp, a)));
      if (humans.length > 2) root.append(U.h('div.ck2-tip', null, '💡 À plusieurs, c\'est plus confortable en WiFi : chacun sur son téléphone !'));
      root._land = null;
      const arrange = () => {
        const L = innerWidth > innerHeight && innerHeight < 640;
        if (root._land === L) return; root._land = L; root.classList.toggle('land', L);
        if (root.parentElement) root.parentElement.classList.toggle('ck2-land', L);
        pe.forEach((e, j) => {
          if (!L) { e.pad.append(e.zone, e.btns); pads.append(e.pad); }
          else if (pe.length === 1) { sideL.append(e.zone); sideR.append(e.btns); }
          else { e.pad.append(e.zone, e.btns); (j % 2 ? sideR : sideL).append(e.pad); }
        });
      };
      arrange();
      let lw = 0, lh = 0;
      const fit = () => {
        arrange();
        const w = mid.clientWidth, h = mid.clientHeight; if (w === lw && h === lh) return; lw = w; lh = h;
        const k = Math.min(w / cv.width, h / cv.height);
        cv.style.width = Math.floor(cv.width * k) + 'px'; cv.style.height = Math.floor(cv.height * k) + 'px';
        root._msg.style.top = Math.max(0, (h - cv.height * k) / 2 + 6) + 'px';
        turn.style.bottom = Math.max(0, (h - cv.height * k) / 2 - 22) + 'px';
      };
      // clavier (ordinateur)
      const keys = {};
      if (window.__ckKey) { document.removeEventListener('keydown', window.__ckKey); document.removeEventListener('keyup', window.__ckKeyUp); }
      const kv = () => { const x = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.q || keys.a ? 1 : 0), y = (keys.ArrowDown || keys.s ? 1 : 0) - (keys.ArrowUp || keys.z || keys.w ? 1 : 0); const n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
      window.__ckKey = e => {
        if (!root.isConnected || !humans.length || e.repeat) return; const p = humans[0];
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'z', 'q', 's', 'd', 'w', 'a'].includes(e.key)) { e.preventDefault(); keys[e.key] = 1; root._v.send(p, { mv: kv() }); }
        else if (e.key === ' ') { e.preventDefault(); root._v.send(p, { a: 1 }); }
        else if (e.key === 'e') root._v.send(p, { use: true });
        else if (e.key === 'Shift') root._v.send(p, { dash: 1 });
      };
      window.__ckKeyUp = e => { if (!root.isConnected || !humans.length) return; const p = humans[0]; if (keys[e.key]) { delete keys[e.key]; root._v.send(p, { mv: kv() }); } if (e.key === 'e') root._v.send(p, { use: false }); };
      document.addEventListener('keydown', window.__ckKey); document.addEventListener('keyup', window.__ckKeyUp);

      const ctx = cv.getContext('2d');
      const bg = staticLayer(K, s);
      const rp = {};   // positions lissées
      const emo = (t, x, y, sz) => { ctx.font = Math.floor(sz) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); };
      const itemEmo = it => it.t === 'ext' ? '🧯' : it.t === 'plate' ? '🍽️' : (K.EMO[it.t][it.s] || K.EMO[it.t][0]);
      const drawItem = (it, x, y, sz) => {
        if (it.t === 'plate') {
          ctx.beginPath(); ctx.ellipse(x, y + sz * 0.05, sz * 0.48, sz * 0.36, 0, 0, 7); ctx.fillStyle = it.dirty ? '#b5a58a' : '#fff'; ctx.fill(); ctx.strokeStyle = '#0003'; ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x, y + sz * 0.05, sz * 0.3, sz * 0.22, 0, 0, 7); ctx.strokeStyle = it.dirty ? '#7f6f55' : '#ddd'; ctx.stroke();
          if (it.dirty) { emo('💩', x + sz * 0.18, y - sz * 0.05, sz * 0.25); return; }
          it.c.forEach((k, j) => {
            const n = k.replace(/\d+$/, ''), st = +k.slice(-1) || 0;
            const e = k.startsWith('soupe') ? '🥣' : (K.EMO[n][st] || K.EMO[n][0]);
            emo(e, x + (j - (it.c.length - 1) / 2) * sz * 0.26, y, sz * (it.c.length > 2 ? 0.34 : 0.44));
          });
          return;
        }
        emo(itemEmo(it), x, y, sz * 0.8);
        if ((it.t === 'tomate' || it.t === 'laitue' || it.t === 'oignon') && it.s === 1) { ctx.fillStyle = '#2dc653'; ctx.beginPath(); ctx.arc(x + sz * 0.33, y + sz * 0.3, sz * 0.12, 0, 7); ctx.fill(); emo('✂', x + sz * 0.33, y + sz * 0.3, sz * 0.16); }
      };
      const bar = (x, y, f, col) => { ctx.fillStyle = '#000a'; ctx.fillRect(x + 6, y + 2, T - 12, 8); ctx.fillStyle = col; ctx.fillRect(x + 7, y + 3, (T - 14) * U.clamp(f, 0, 1), 6); };
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        fit();
        const st = root._s, vv = root._v, now = vv.now(), t = performance.now() / 1000;
        const dt = Math.min(0.08, (performance.now() - root._st) / 1000);
        ctx.drawImage(bg, 0, 0);
        // objets sur les stations
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
          const i = r * C + c, tl = K.tile(st, r, c), x = c * T, y = r * T, it = st.items[i];
          if (tl === 'D') { const n = st.clean > 1e8 ? 4 : Math.min(st.clean, 6); for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.ellipse(x + T / 2, y + T * 0.62 - k * 4, T * 0.3, T * 0.13, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#ccc'; ctx.stroke(); } if (st.clean <= 0) emo('❌', x + T / 2, y + T / 2, T * 0.3); else if (st.clean < 1e8) { ctx.fillStyle = '#000a'; ctx.fillRect(x + T - 22, y + 4, 18, 16); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.fillText(st.clean, x + T - 13, y + 13); } }
          if (tl === 'R' && st.dirty) { for (let k = 0; k < Math.min(st.dirty, 5); k++) { ctx.beginPath(); ctx.ellipse(x + T / 2, y + T * 0.66 - k * 4, T * 0.28, T * 0.12, 0, 0, 7); ctx.fillStyle = '#b5a58a'; ctx.fill(); } }
          if (tl === 'E' && st.sink[i]) { const sk = st.sink[i]; for (let k = 0; k < Math.min(sk.n, 4); k++) { ctx.beginPath(); ctx.ellipse(x + T / 2, y + T * 0.55 - k * 3, T * 0.22, T * 0.1, 0, 0, 7); ctx.fillStyle = '#b5a58a'; ctx.fill(); } if (sk.p) bar(x, y, sk.p, '#4cc9f0'); }
          if (tl === 'M' && st.pots[i]) {
            const pot = st.pots[i];
            ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2 + 2, T * 0.32, 0, 7); ctx.fillStyle = '#343a40'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#6c757d'; ctx.stroke(); ctx.lineWidth = 1;
            ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2 + 2, T * 0.24, 0, 7); ctx.fillStyle = pot.st === 'burnt' ? '#111' : pot.c.length ? (pot.c[0] === 'tomate' ? '#e63946' : '#e9c46a') : '#495057'; ctx.fill();
            pot.c.forEach((k, j) => emo(K.EMO[k][0], x + T * (0.3 + j * 0.2), y + T * 0.5, T * 0.22));
            if (pot.st === 'cook') bar(x, y, pot.prog, '#2dc653');
            if (pot.st === 'done') { bar(x, y, pot.prog, '#ff4d6d'); for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.arc(x + T * (0.35 + k * 0.15), y + T * 0.4 - ph * T * 0.45, 5 + ph * 6, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; } emo('✅', x + T * 0.82, y + T * 0.8, T * 0.24); }
            if (pot.st === 'burnt') { for (let k = 0; k < 3; k++) { const ph = (t * 0.6 + k / 3) % 1; ctx.globalAlpha = 0.7 * (1 - ph); ctx.beginPath(); ctx.arc(x + T * (0.35 + k * 0.15), y + T * 0.4 - ph * T * 0.6, 6 + ph * 9, 0, 7); ctx.fillStyle = '#333'; ctx.fill(); ctx.globalAlpha = 1; } }
          }
          if (it) {
            if (tl === 'S' && it.t === 'viande') { ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * 0.3, 0, 7); ctx.fillStyle = '#212529'; ctx.fill(); ctx.fillStyle = '#ff7b0055'; ctx.beginPath(); ctx.arc(x + T / 2, y + T / 2, T * 0.36 + Math.sin(t * 9) * 2, 0, 7); ctx.fill(); }
            drawItem(it, x + T / 2, y + T / 2, T * 0.62);
            if (tl === 'C' && it.p) bar(x, y, it.p, '#2dc653');
            if (tl === 'S' && it.t === 'viande' && it.s === 0) bar(x, y, it.cp || 0, '#2dc653');
            if (tl === 'S' && it.s === 2) { bar(x, y, it.bp || 0, '#ff4d6d'); if ((it.bp || 0) > 0.55 && Math.floor(t * 4) % 2) emo('⚠️', x + T * 0.82, y + T * 0.78, T * 0.28); }
            if (it.s === 3) { for (let k = 0; k < 2; k++) { const ph = (t * 0.7 + k / 2) % 1; ctx.globalAlpha = 0.6 * (1 - ph); ctx.beginPath(); ctx.arc(x + T * 0.5, y + T * 0.35 - ph * T * 0.5, 6 + ph * 8, 0, 7); ctx.fillStyle = '#444'; ctx.fill(); ctx.globalAlpha = 1; } }
          }
          if (st.fire[i]) {
            ctx.fillStyle = 'rgba(255,120,0,' + (0.25 + 0.1 * Math.sin(t * 12)) + ')'; ctx.fillRect(x - 4, y - 4, T + 8, T + 8);
            for (let k = 0; k < 3; k++) emo('🔥', x + T * (0.3 + k * 0.2), y + T * 0.5 - Math.abs(Math.sin(t * 7 + k)) * 6, T * (0.4 + 0.1 * Math.sin(t * 9 + k)) * (0.5 + st.fire[i] * 0.5));
          }
        }
        // cases visées par les joueurs de cet appareil
        st.chefs.forEach((ch, i) => {
          if (!humans.includes(i) || ch.tgt < 0) return;
          const x = (ch.tgt % C) * T, y = ((ch.tgt / C) | 0) * T;
          ctx.lineWidth = 4; ctx.strokeStyle = st.players[i].color; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(t * 6);
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x + 3, y + 3, T - 6, T - 6, 10) : ctx.rect(x + 3, y + 3, T - 6, T - 6); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
        });
        // cuisiniers
        st.chefs.map((ch, i) => [ch, i]).sort((a, b) => a[0].y - b[0].y).forEach(([ch, i]) => {
          const tx = ch.x + ch.vx * dt, ty = ch.y + ch.vy * dt;
          const q = rp[i] || (rp[i] = { x: tx, y: ty });
          q.x += (tx - q.x) * 0.45; q.y += (ty - q.y) * 0.45;
          const X = q.x * T, Y = q.y * T, sp = Math.hypot(ch.vx, ch.vy), bob = sp > 0.5 ? Math.sin(t * 16) * 2.5 : 0;
          const col = st.players[i].color, fxx = Math.cos(ch.ang), fyy = Math.sin(ch.ang);
          ctx.beginPath(); ctx.ellipse(X, Y + T * 0.3, T * 0.3, T * 0.1, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
          ctx.beginPath(); ctx.arc(X, Y + 6 + bob, T * 0.3, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.lineWidth = 1;
          ctx.fillStyle = '#ffffffdd'; ctx.beginPath(); ctx.arc(X, Y + 10 + bob, T * 0.16, 0, Math.PI); ctx.fill();
          emo(st.players[i].avatar, X, Y - 2 + bob, T * 0.36);
          // toque
          ctx.fillStyle = '#fff'; ctx.strokeStyle = '#ccc';
          ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X - 11, Y - T * 0.36 + bob, 22, 9, 3) : ctx.rect(X - 11, Y - T * 0.36 + bob, 22, 9); ctx.fill(); ctx.stroke();
          for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.arc(X + dx, Y - T * 0.38 + bob, 7, 0, 7); ctx.fill(); }
          // mains / objet porté devant
          const hx = X + fxx * T * 0.36, hy = Y + 6 + fyy * T * 0.3 + bob;
          if (ch.h) drawItem(ch.h, hx, hy, T * 0.5);
          else { ctx.beginPath(); ctx.arc(hx, hy, 5, 0, 7); ctx.fillStyle = '#ffd6a5'; ctx.fill(); }
          if (ch.working && ch.tgt >= 0) {
            const wx = (ch.tgt % C) * T + T / 2, wy = ((ch.tgt / C) | 0) * T + T / 2;
            const tool = st.fire[ch.tgt] ? '💨' : K.tile(st, (ch.tgt / C) | 0, ch.tgt % C) === 'E' ? '🧽' : '🔪';
            emo(tool, wx + Math.sin(t * 22) * 8, wy - 14 + Math.abs(Math.cos(t * 22)) * 8, T * 0.32);
          }
          if (ch.dash > now - 100 && ch.dash > 0 && sp > 6) { ctx.globalAlpha = 0.4; ctx.beginPath(); ctx.arc(X - fxx * 18, Y + 6 - fyy * 18, T * 0.22, 0, 7); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1; }
        });
        // points qui s'envolent
        (st.pops || []).forEach(pp => {
          const a = U.clamp((now - pp.at) / 1500, 0, 1);
          ctx.globalAlpha = 1 - a; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 5; ctx.strokeStyle = '#000a'; ctx.strokeText(pp.txt, pp.x * T, pp.y * T - a * 40);
          ctx.fillStyle = pp.col || '#fff'; ctx.fillText(pp.txt, pp.x * T, pp.y * T - a * 40); ctx.globalAlpha = 1;
        });
        // HUD
        root._time.textContent = st.cd > 0 ? '⏱️ ' + U.fmtTime(st.endAt - st.startAt) : '⏱️ ' + U.fmtTime(st.endAt - now);
        root._time.classList.toggle('late', st.endAt - now < 30000 && st.cd === 0);
        root._score.textContent = '💰 ' + st.score + (st.combo >= 2 ? '  🔥×' + st.combo : '');
        root._orders.querySelectorAll('.ck-o').forEach(el => {
          const o = st.orders.find(x => x.id === +el.dataset.id); if (!o) return;
          const f = U.clamp((o.until - now) / (o.until - o.at), 0, 1);
          el.style.setProperty('--f', f); el.classList.toggle('late', f < 0.25); el.classList.toggle('mid', f >= 0.25 && f < 0.5);
        });
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    // commandes (mises à jour quand la liste change)
    const sig = s.orders.map(o => o.id).join();
    if (root._sig !== sig) {
      root._sig = sig; root._orders.innerHTML = '';
      s.orders.forEach(o => {
        const rec = K.RECIPES[o.k];
        const ing = rec.items.map(k => {
          if (k.startsWith('soupe')) { const n = k.split('_')[1]; return U.h('span.ck-ing', null, K.EMO[n][0], U.h('i', null, '×3')); }
          const n = k.replace(/\d+$/, ''), st = +k.slice(-1) || 0;
          return U.h('span.ck-ing', null, K.EMO[n][0], st === 1 ? U.h('i', null, '🔪') : st === 2 ? U.h('i', null, '🔥') : null);
        });
        root._orders.append(U.h('div.ck-o', { 'data-id': o.id },
          U.h('div.ck-oh', null, U.h('span.ck-oe', null, rec.emo), U.h('span.ck-on', null, rec.name)),
          U.h('div.ck-oi', null, ing),
          U.h('div.ck-ob', null, U.h('div.ck-ot'))));
      });
    }
    root._msg.textContent = s.msg || '';
    root._msg.classList.toggle('show', !!s.msg && !s.over);
    root._count.textContent = s.cd > 0 ? String(s.cd) : '';
    root._count.classList.toggle('hidden', !(s.cd > 0));
  };
})();
