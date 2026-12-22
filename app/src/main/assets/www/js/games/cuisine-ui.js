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

  /* ---------- rendu 2,5D : vue en légère plongée, plans de travail en relief ---------- */
  const TD = 46;    // profondeur d'une case à l'écran (case « couchée »)
  const H = 22;     // hauteur d'un plan de travail
  const HW = 44;    // hauteur des murs
  const TOP = 56;   // marge en haut (têtes, objets du premier rang)

  const shade = (hex, k) => {
    const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v * k)));
    return 'rgb(' + f(n >> 16) + ',' + f((n >> 8) & 255) + ',' + f(n & 255) + ')';
  };
  const TOPCOL = { S: '#6b7488', E: '#9aa5b8', W: '#2a9d8f', X: '#4a5160', R: '#7a828e', C: '#c08552' };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  // un rang de plans de travail (dessiné une seule fois)
  function rowStrip(K, s, r, c0, c1) {
    const cv = document.createElement('canvas'); cv.width = (c1 - c0) * T; cv.height = HW + TD + 4;
    const g = cv.getContext('2d');
    const emo = (t, x, y, sz) => { g.font = Math.floor(sz) + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(t, x, y); };
    for (let c = c0; c < c1; c++) {
      const t = K.tile(s, r, c); if (t === '.') continue;
      const x = (c - c0) * T;
      if (t === '=') {
        const y = 0;
        g.fillStyle = '#4b3a78'; g.fillRect(x, y, T, TD);
        g.fillStyle = '#ffffff18'; g.fillRect(x, y, T, 4);
        g.fillStyle = '#2e2350'; g.fillRect(x, y + TD, T, HW);
        g.fillStyle = '#00000025'; for (let k = 1; k < 3; k++) g.fillRect(x, y + TD + k * HW / 3, T, 2);
        continue;
      }
      const top = TOPCOL[t] || '#c9905f', yT = HW - H, yF = yT + TD;
      // façade
      const grd = g.createLinearGradient(0, yF, 0, yF + H);
      grd.addColorStop(0, shade(top, 0.62)); grd.addColorStop(1, shade(top, 0.45));
      g.fillStyle = grd; g.fillRect(x, yF, T, H);
      g.fillStyle = '#00000030'; g.fillRect(x + T - 1, yF, 1, H);
      if (t === 'W') { g.fillStyle = '#ffd60a'; for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 16, yF + 6, 8, 4); }
      else if (K.CRATE[t]) { g.fillStyle = '#00000030'; for (let k = 1; k < 4; k++) g.fillRect(x + k * T / 4, yF + 2, 2, H - 4); }
      else { g.fillStyle = '#ffffff22'; g.fillRect(x + 6, yF + 5, T - 12, 3); }
      // dessus
      const gt = g.createLinearGradient(0, yT, 0, yF);
      gt.addColorStop(0, shade(top, 1.12)); gt.addColorStop(1, shade(top, 0.95));
      g.fillStyle = gt; g.fillRect(x, yT, T, TD);
      g.fillStyle = '#ffffff30'; g.fillRect(x, yT, T, 3);
      g.strokeStyle = '#00000022'; g.strokeRect(x + 0.5, yT + 0.5, T - 1, TD - 1);
      const cx = x + T / 2, cy = yT + TD / 2;
      if (K.CRATE[t]) {
        rr(g, x + 7, yT + 5, T - 14, TD - 10, 6); g.fillStyle = '#8a5a35'; g.fill();
        g.strokeStyle = '#5e3b20'; g.lineWidth = 3; g.stroke(); g.lineWidth = 1;
        g.fillStyle = '#00000025'; g.fillRect(x + 9, yT + TD / 2 - 1, T - 18, 2);
        emo(K.EMO[K.CRATE[t]][0], cx, cy, TD * 0.62);
      }
      if (t === 'C') { rr(g, x + 7, yT + 6, T - 14, TD - 12, 8); g.fillStyle = '#f1d6a8'; g.fill(); g.strokeStyle = '#b98d55'; g.stroke(); emo('🔪', x + T * 0.8, yT + TD * 0.25, TD * 0.32); }
      if (t === 'S') { for (const bx of [0.3, 0.7]) { g.beginPath(); g.ellipse(x + T * bx, cy, T * 0.15, TD * 0.2, 0, 0, 7); g.strokeStyle = '#1f2329'; g.lineWidth = 4; g.stroke(); } g.lineWidth = 1; }
      if (t === 'E') { g.beginPath(); g.ellipse(cx, cy + 2, T * 0.34, TD * 0.32, 0, 0, 7); g.fillStyle = '#5a6578'; g.fill(); g.beginPath(); g.ellipse(cx, cy + 3, T * 0.3, TD * 0.26, 0, 0, 7); g.fillStyle = '#4cc9f0'; g.fill(); g.fillStyle = '#ffffff70'; g.fillRect(cx - 10, cy - 3, 14, 3); emo('🚰', x + T * 0.84, yT + TD * 0.22, TD * 0.3); }
      if (t === 'W') { g.fillStyle = '#21867a'; for (let k = 0; k < 3; k++) g.fillRect(x, yT + 8 + k * 12, T, 5); emo('🛎️', cx, cy, TD * 0.58); }
      if (t === 'X') { g.beginPath(); g.ellipse(cx, cy, T * 0.3, TD * 0.34, 0, 0, 7); g.fillStyle = '#1b1e24'; g.fill(); emo('🗑️', cx, cy - 2, TD * 0.5); }
      if (t === 'R') emo('↩️', cx, yT + TD * 0.28, TD * 0.34);
      if (t === 'Z') { g.fillStyle = '#d62828'; g.fillRect(cx - 3, yT + 2, 6, 10); }
      if (t === 'D') emo('🍽️', x + T * 0.18, yT + TD * 0.22, TD * 0.24);
      if (t === 'M') { g.beginPath(); g.ellipse(cx, cy, T * 0.36, TD * 0.36, 0, 0, 7); g.fillStyle = '#ff7b0040'; g.fill(); }
    }
    return cv;
  }

  function floorLayer(K, s, R, c0, c1, W, Hc) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = Hc;
    const g = cv.getContext('2d');
    g.fillStyle = '#2b1d5c'; g.fillRect(0, 0, W, Hc);
    for (let r = 0; r < R; r++) for (let c = c0; c < c1; c++) {
      const x = (c - c0) * T, y = TOP + r * TD;
      let col = (r + c) % 2 ? '#f3e3c3' : '#e6d0a6';
      if (s.vs && K.tile(s, r, c) === '.') col = K.teamAt(s, r * K.dims(s)[1] + c) ? ((r + c) % 2 ? '#dde6f6' : '#c9d6ee') : ((r + c) % 2 ? '#f6dcd8' : '#ecc8c2');
      g.fillStyle = col; g.fillRect(x, y, T, TD);
    }
    // ombre portée douce sous le bord haut
    const gr = g.createLinearGradient(0, TOP, 0, TOP + TD * 1.2); gr.addColorStop(0, '#00000040'); gr.addColorStop(1, '#00000000');
    g.fillStyle = gr; g.fillRect(0, TOP, W, TD * 1.2);
    return cv;
  }

  window.__CK_RENDER = function (game, root, s, v, K) {
    const humans = v.me.filter(i => !s.players[i].bot);
    root._s = s; root._v = v; root._st = performance.now();
    const key = s.gameNo + '|' + humans.join(',') + '|' + s.lv + '|' + (s.vs ? 1 : 0);
    const myTeams = [...new Set(humans.map(p => K.teamOf(s, p)))];
    const viewTeam = myTeams.length === 1 ? myTeams[0] : 0;
    if (root._key !== key) {
      root._key = key; root.innerHTML = '';
      const [R, C] = K.dims(s);
      // en versus, si tous les joueurs de cet appareil sont dans la même équipe, on ne montre que sa cuisine
      let c0 = 0, c1 = C;
      if (s.vs && myTeams.length === 1) { const half = (C - 1) / 2; if (myTeams[0] === 0) c1 = half + 1; else c0 = half; }
      const W = (c1 - c0) * T, Hc = TOP + R * TD + 8;
      if (root.parentElement) root.parentElement.classList.add('ck2-screen');
      if (window.setOrientation && !v.demo) window.setOrientation('landscape');   // dans l'appli : paysage automatique (pas pour la démo)
      root._orders = U.h('div.ck-orders');
      root._hud = U.h('div.ck2-hud', null, root._orders, U.h('div.ck2-sc', null, root._time = U.h('b'), root._score = U.h('span')));
      root._msg = U.h('div.ck2-msg');
      const cv = U.h('canvas.ck-cv', { width: W, height: Hc });
      root._count = U.h('div.db-count.hidden');
      const turn = U.h('div.ck2-turn', null, '🔄 Tourne le téléphone pour voir toute la cuisine');
      const mid = U.h('div.ck-mid', null, cv, root._msg, root._count, turn);
      const sideL = U.h('div.ck2-side.l'), sideR = U.h('div.ck2-side.r');
      const pads = U.h('div.ck2-pads.n' + humans.length);
      root.classList.add('ck2-n' + humans.length);
      root.append(U.h('div.ck2-row', null, sideL, U.h('div.ck2-center', null, root._hud, mid), sideR), pads);
      const pe = humans.map(p => joystickPad(p, s.players[p], (pp, a) => root._v.send(pp, a)));
      if (humans.length > 2) root.append(U.h('div.ck2-tip', null, '💡 À plusieurs, c\'est plus confortable en WiFi : chacun sur son téléphone !'));
      root._land = null;
      const arrange = () => {
        // dans la démo des règles, on regarde la taille du petit écran de démo, pas celle du téléphone
        const sc = root._v.demo && root.closest('.gd-inner'), vw = sc ? sc.clientWidth : innerWidth, vh = sc ? sc.clientHeight : innerHeight;
        const L = vw > vh && vh < 640;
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
        let k = Math.min(w / cv.width, h / cv.height);
        // téléphone en hauteur : la cuisine (très large) serait minuscule. On zoome et la caméra suit
        // son cuisinier de gauche à droite. Seul sur l'appareil uniquement : à plusieurs, on garde tout.
        const kz = Math.min(h / cv.height, k * 1.8);
        root._zoom = !root._land && humans.length === 1 && kz > k * 1.15 ? { k: kz, w } : null;
        if (root._zoom) { k = kz; cv.style.left = '0'; } else { cv.style.left = ''; cv.style.transform = ''; root._ox = null; }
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
      const floor = floorLayer(K, s, R, c0, c1, W, Hc);
      const strips = []; for (let r = 0; r < R; r++) strips.push(rowStrip(K, s, r, c0, c1));
      const X = x => (x - c0) * T, Y = y => TOP + y * TD;
      const rp = {};
      const emo = (t, x, y, sz) => { ctx.font = Math.floor(sz) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(t, x, y); };
      const itemEmo = it => it.t === 'ext' ? '🧯' : it.t === 'plate' ? '🍽️' : (K.EMO[it.t][it.s] || K.EMO[it.t][0]);
      const shadow = (x, y, rx, ry, a) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,' + (a || 0.22) + ')'; ctx.fill(); };
      const drawItem = (it, x, y, sz) => {
        if (it.t === 'plate') {
          ctx.beginPath(); ctx.ellipse(x, y + sz * 0.12, sz * 0.5, sz * 0.27, 0, 0, 7); ctx.fillStyle = '#0002'; ctx.fill();
          ctx.beginPath(); ctx.ellipse(x, y + sz * 0.05, sz * 0.5, sz * 0.27, 0, 0, 7); ctx.fillStyle = it.dirty ? '#b5a58a' : '#fdfdfd'; ctx.fill(); ctx.strokeStyle = '#0003'; ctx.stroke();
          ctx.beginPath(); ctx.ellipse(x, y + sz * 0.05, sz * 0.32, sz * 0.16, 0, 0, 7); ctx.strokeStyle = it.dirty ? '#7f6f55' : '#d8d8d8'; ctx.stroke();
          if (it.dirty) { emo('💩', x + sz * 0.18, y - sz * 0.03, sz * 0.25); return; }
          it.c.forEach((k, j) => {
            const n = k.replace(/\d+$/, ''), st = +k.slice(-1) || 0;
            const e = k.startsWith('soupe') ? '🥣' : (K.EMO[n][st] || K.EMO[n][0]);
            emo(e, x + (j - (it.c.length - 1) / 2) * sz * 0.24, y - sz * 0.08 - (j % 2) * sz * 0.06, sz * (it.c.length > 2 ? 0.36 : 0.46));
          });
          return;
        }
        shadow(x, y + sz * 0.28, sz * 0.3, sz * 0.1);
        emo(itemEmo(it), x, y, sz * 0.8);
        if ((it.t === 'tomate' || it.t === 'laitue' || it.t === 'oignon') && it.s === 1) { ctx.fillStyle = '#2dc653'; ctx.beginPath(); ctx.arc(x + sz * 0.33, y + sz * 0.28, sz * 0.12, 0, 7); ctx.fill(); emo('✂', x + sz * 0.33, y + sz * 0.28, sz * 0.16); }
      };
      const bar = (x, y, f, col) => { rr(ctx, x + 6, y, T - 12, 9, 4); ctx.fillStyle = '#000b'; ctx.fill(); rr(ctx, x + 7, y + 1, (T - 14) * U.clamp(f, 0, 1), 7, 3); ctx.fillStyle = col; ctx.fill(); };

      function drawStation(st, r, c, t, now, tt) {
        const i = r * C + c, x = X(c), yT = Y(r) - H, cx = x + T / 2, cy = yT + TD / 2, it = st.items[i];
        if (t === 'D') {
          const tm = st.tm[K.teamAt(st, i)], n = tm.clean > 1e8 ? 4 : Math.min(tm.clean, 6);
          for (let k = 0; k < n; k++) { ctx.beginPath(); ctx.ellipse(cx, cy + 6 - k * 4, T * 0.3, TD * 0.18, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#c8c8c8'; ctx.stroke(); }
          if (tm.clean <= 0) emo('❌', cx, cy, TD * 0.4);
          else if (tm.clean < 1e8) { rr(ctx, x + T - 22, yT + 2, 18, 16, 5); ctx.fillStyle = '#000b'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = 'bold 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(tm.clean, x + T - 13, yT + 11); }
        }
        if (t === 'R') { const tm = st.tm[K.teamAt(st, i)]; for (let k = 0; k < Math.min(tm.dirty, 5); k++) { ctx.beginPath(); ctx.ellipse(cx, cy + 8 - k * 4, T * 0.28, TD * 0.16, 0, 0, 7); ctx.fillStyle = '#b5a58a'; ctx.fill(); ctx.strokeStyle = '#8f8065'; ctx.stroke(); } }
        if (t === 'E' && st.sink[i]) { const sk = st.sink[i]; for (let k = 0; k < Math.min(sk.n, 4); k++) { ctx.beginPath(); ctx.ellipse(cx, cy + 4 - k * 3, T * 0.22, TD * 0.12, 0, 0, 7); ctx.fillStyle = '#b5a58a'; ctx.fill(); } if (sk.p) { bar(x, yT - 12, sk.p, '#4cc9f0'); for (let k = 0; k < 4; k++) { const a = tt * 3 + k * 1.6; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 14, cy - 6 - ((tt * 30 + k * 9) % 20), 3, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; } } }
        if (t === 'M' && st.pots[i]) {
          const pot = st.pots[i], pw = T * 0.32, ph = TD * 0.5, py = cy - 6;
          // marmite en volume
          ctx.fillStyle = '#2b2f36'; ctx.fillRect(cx - pw, py, pw * 2, ph);
          ctx.beginPath(); ctx.ellipse(cx, py + ph, pw, pw * 0.4, 0, 0, Math.PI); ctx.fill();
          const g2 = ctx.createLinearGradient(cx - pw, 0, cx + pw, 0); g2.addColorStop(0, '#5c636e'); g2.addColorStop(0.4, '#8d96a3'); g2.addColorStop(1, '#3d434c');
          ctx.fillStyle = g2; ctx.fillRect(cx - pw + 2, py, pw * 2 - 4, ph);
          ctx.beginPath(); ctx.ellipse(cx, py, pw, pw * 0.4, 0, 0, 7); ctx.fillStyle = '#1d2026'; ctx.fill();
          ctx.beginPath(); ctx.ellipse(cx, py + 1, pw * 0.85, pw * 0.3, 0, 0, 7);
          ctx.fillStyle = pot.st === 'burnt' ? '#111' : pot.c.length ? (pot.c[0] === 'tomate' ? '#e63946' : '#e9c46a') : '#3a3f47'; ctx.fill();
          pot.c.forEach((k, j) => emo(K.EMO[k][0], cx + (j - 1) * 13, py - 2 + (pot.st === 'cook' ? Math.sin(tt * 8 + j) * 2 : 0), TD * 0.3));
          if (pot.st === 'cook') bar(x, yT - 14, pot.prog, '#2dc653');
          if (pot.st === 'done') { bar(x, yT - 14, pot.prog, '#ff4d6d'); for (let k = 0; k < 3; k++) { const ph2 = (tt * 0.8 + k / 3) % 1; ctx.globalAlpha = 1 - ph2; ctx.beginPath(); ctx.arc(cx - 12 + k * 12, py - 6 - ph2 * 34, 5 + ph2 * 7, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; } emo('✅', x + T * 0.84, yT + TD * 0.8, TD * 0.3); }
          if (pot.st === 'burnt') { for (let k = 0; k < 3; k++) { const ph2 = (tt * 0.6 + k / 3) % 1; ctx.globalAlpha = 0.7 * (1 - ph2); ctx.beginPath(); ctx.arc(cx - 12 + k * 12, py - 6 - ph2 * 44, 6 + ph2 * 10, 0, 7); ctx.fillStyle = '#333'; ctx.fill(); ctx.globalAlpha = 1; } }
        }
        if (it) {
          if (t === 'S' && it.t === 'viande') { ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.32, TD * 0.3, 0, 0, 7); ctx.fillStyle = '#16181c'; ctx.fill(); ctx.globalAlpha = 0.35 + 0.15 * Math.sin(tt * 9); ctx.beginPath(); ctx.ellipse(cx, cy, T * 0.38, TD * 0.36, 0, 0, 7); ctx.fillStyle = '#ff7b00'; ctx.fill(); ctx.globalAlpha = 1; }
            drawItem(it, cx, cy - 6, T * 0.6);
          if (t === 'C' && it.p) bar(x, yT - 12, it.p, '#2dc653');
          if (t === 'S' && it.t === 'viande' && it.s === 0) bar(x, yT - 12, it.cp || 0, '#2dc653');
          if (t === 'S' && it.s === 2) { bar(x, yT - 12, it.bp || 0, '#ff4d6d'); if ((it.bp || 0) > 0.55 && Math.floor(tt * 4) % 2) emo('⚠️', x + T * 0.84, yT + TD * 0.8, TD * 0.36); }
          if (it.s === 3) { for (let k = 0; k < 2; k++) { const ph2 = (tt * 0.7 + k / 2) % 1; ctx.globalAlpha = 0.6 * (1 - ph2); ctx.beginPath(); ctx.arc(cx, cy - 10 - ph2 * 40, 6 + ph2 * 8, 0, 7); ctx.fillStyle = '#444'; ctx.fill(); ctx.globalAlpha = 1; } }
          if (t === 'S' && it.t === 'viande' && it.s < 3) for (let k = 0; k < 3; k++) { const ph2 = (tt * 1.2 + k / 3) % 1; ctx.globalAlpha = 0.45 * (1 - ph2); ctx.beginPath(); ctx.arc(cx - 10 + k * 10, cy - 14 - ph2 * 26, 3 + ph2 * 4, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.globalAlpha = 1; }
        }
        if (st.fire[i]) {
          ctx.fillStyle = 'rgba(255,120,0,' + (0.25 + 0.1 * Math.sin(tt * 12)) + ')'; ctx.fillRect(x - 3, yT - 6, T + 6, TD + H + 6);
          for (let k = 0; k < 3; k++) emo('🔥', x + T * (0.3 + k * 0.2), cy - 10 - Math.abs(Math.sin(tt * 7 + k)) * 8, TD * (0.55 + 0.12 * Math.sin(tt * 9 + k)) * (0.5 + st.fire[i] * 0.5));
        }
      }

      function drawChef(st, i, now, tt, dt) {
        const ch = st.chefs[i];
        const tx = ch.x + ch.vx * dt, ty = ch.y + ch.vy * dt;
        const q = rp[i] || (rp[i] = { x: tx, y: ty });
        q.x += (tx - q.x) * 0.45; q.y += (ty - q.y) * 0.45;
        const px = X(q.x), py = Y(q.y), sp = Math.hypot(ch.vx, ch.vy), walk = sp > 0.5 ? tt * 15 : 0;
        const pl = st.players[i], col = pl.color, fx_ = Math.cos(ch.ang), fy = Math.sin(ch.ang);
        const bob = sp > 0.5 ? Math.abs(Math.sin(walk)) * 3 : 0;
        // ombre + anneau d'équipe
        shadow(px, py, 19, 8, 0.28);
        if (st.vs) { ctx.beginPath(); ctx.ellipse(px, py, 21, 9, 0, 0, 7); ctx.strokeStyle = K.TEAM[K.teamOf(st, i)].col; ctx.lineWidth = 3; ctx.stroke(); ctx.lineWidth = 1; }
        if (humans.includes(i) && humans.length && !st.over) { ctx.beginPath(); ctx.ellipse(px, py, 24, 10, 0, 0, 7); ctx.strokeStyle = '#ffffffaa'; ctx.setLineDash([4, 4]); ctx.lineDashOffset = -tt * 20; ctx.stroke(); ctx.setLineDash([]); }
        // jambes
        const lg = Math.sin(walk) * 4;
        ctx.fillStyle = '#2b2d42';
        rr(ctx, px - 9, py - 14 + lg * 0.3, 7, 14 - lg * 0.3, 3); ctx.fill();
        rr(ctx, px + 2, py - 14 - lg * 0.3, 7, 14 + lg * 0.3, 3); ctx.fill();
        const by = py - 14 - bob;
        const holdBack = fy < -0.5;   // de dos : l'objet passe derrière
        const hx = px + fx_ * 17, hy = by - 14 + fy * 6;
        const held = () => { if (ch.h) drawItem(ch.h, hx, hy - 4, T * 0.48); else { ctx.beginPath(); ctx.arc(px + fx_ * 15 - fy * 8, by - 12 + fy * 4, 4.5, 0, 7); ctx.arc(px + fx_ * 15 + fy * 8, by - 12 + fy * 4, 4.5, 0, 7); ctx.fillStyle = '#ffd6a5'; ctx.fill(); } };
        if (holdBack) held();
        // corps (veste de chef en volume)
        const gb = ctx.createLinearGradient(px - 16, 0, px + 16, 0);
        gb.addColorStop(0, shade(col, 1.25)); gb.addColorStop(0.55, col); gb.addColorStop(1, shade(col, 0.65));
        rr(ctx, px - 15, by - 26, 30, 28, 11); ctx.fillStyle = gb; ctx.fill();
        ctx.strokeStyle = '#00000040'; ctx.stroke();
        if (!holdBack) { rr(ctx, px - 9, by - 20, 18, 21, 6); ctx.fillStyle = '#ffffffe0'; ctx.fill(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(px, by - 14, 2, 0, 7); ctx.arc(px, by - 7, 2, 0, 7); ctx.fill(); }
        // tête
        const hdx = fx_ * 3, hdy = by - 38;
        ctx.beginPath(); ctx.arc(px + hdx, hdy, 15, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#00000030'; ctx.stroke();
        emo(pl.avatar, px + hdx, hdy + 1, 24);
        // toque
        ctx.fillStyle = '#fff'; ctx.strokeStyle = '#cfcfcf';
        rr(ctx, px + hdx - 11, hdy - 22, 22, 9, 3); ctx.fill(); ctx.stroke();
        for (const dx of [-8, 0, 8]) { ctx.beginPath(); ctx.arc(px + hdx + dx, hdy - 25 - (dx ? 0 : 3), 8, 0, 7); ctx.fill(); }
        if (!holdBack) held();
        if (ch.working && ch.tgt >= 0) {
          const r2 = (ch.tgt / C) | 0, c2 = ch.tgt % C, wx = X(c2 + 0.5), wy = Y(r2 + 0.5) - H;
          const tool = st.fire[ch.tgt] ? '💨' : K.tile(st, r2, c2) === 'E' ? '🧽' : '🔪';
          emo(tool, wx + Math.sin(tt * 22) * 8, wy - 18 + Math.abs(Math.cos(tt * 22)) * 8, TD * 0.42);
        }
        if (ch.dash > now - 100 && ch.dash > 0 && sp > 6) { ctx.globalAlpha = 0.35; for (let k = 1; k <= 3; k++) { ctx.beginPath(); ctx.ellipse(px - fx_ * k * 10, py - 20 - fy * k * 5, 14, 18, 0, 0, 7); ctx.fillStyle = col; ctx.fill(); } ctx.globalAlpha = 1; }
      }

      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        fit();
        const st = root._s, vv = root._v, now = vv.now(), tt = performance.now() / 1000;
        const dt = st.over ? 0 : Math.min(0.08, (performance.now() - root._st) / 1000);
        ctx.drawImage(floor, 0, 0);
        // cuisiniers rangés par rang, dessinés entre les rangs de plans de travail (profondeur)
        const byRow = {};
        st.chefs.forEach((ch, i) => { const r = U.clamp(Math.floor(ch.y), 0, R - 1); (byRow[r] = byRow[r] || []).push(i); });
        for (let r = 0; r < R; r++) {
          ctx.drawImage(strips[r], 0, Y(r) - HW);
          for (let c = c0; c < c1; c++) {
            const t = K.tile(st, r, c); if (t === '.' || t === '=') continue;
            drawStation(st, r, c, t, now, tt);
            // case visée
            st.chefs.forEach((ch, i) => {
              if (ch.tgt !== r * C + c || !humans.includes(i)) return;
              ctx.lineWidth = 4; ctx.strokeStyle = st.players[i].color; ctx.globalAlpha = 0.6 + 0.4 * Math.sin(tt * 6);
              rr(ctx, X(c) + 3, Y(r) - H + 3, T - 6, TD - 6, 9); ctx.stroke(); ctx.globalAlpha = 1; ctx.lineWidth = 1;
            });
          }
          (byRow[r] || []).sort((a, b) => st.chefs[a].y - st.chefs[b].y).forEach(i => drawChef(st, i, now, tt, dt));
        }
        // points qui s'envolent
        (st.pops || []).forEach(pp => {
          if (pp.x < c0 || pp.x > c1) return;
          const a = U.clamp((now - pp.at) / 1500, 0, 1);
          ctx.globalAlpha = 1 - a; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
          ctx.lineWidth = 5; ctx.strokeStyle = '#000a'; ctx.strokeText(pp.txt, X(pp.x), Y(pp.y) - H - 10 - a * 40);
          ctx.fillStyle = pp.col || '#fff'; ctx.fillText(pp.txt, X(pp.x), Y(pp.y) - H - 10 - a * 40); ctx.globalAlpha = 1; ctx.lineWidth = 1;
        });
        // caméra qui suit son cuisinier (mode zoomé)
        const z = root._zoom;
        if (z) {
          const q = rp[humans[0]], cx = q ? X(q.x) : cv.width / 2;
          const tgt = U.clamp(z.w / 2 - cx * z.k, z.w - cv.width * z.k, 0);
          root._ox = root._ox == null ? tgt : root._ox + (tgt - root._ox) * 0.12;
          cv.style.transform = 'translate(' + root._ox.toFixed(1) + 'px, -50%)';
        }
        // HUD
        const tm = st.tm[viewTeam];
        root._time.textContent = '⏱️ ' + U.fmtTime(st.cd > 0 ? st.endAt - st.startAt : st.endAt - now);
        root._time.classList.toggle('late', st.endAt - now < 30000 && st.cd === 0);
        if (st.vs) root._score.innerHTML = K.TEAM[0].emo + ' <b>' + st.tm[0].score + '</b> · <b>' + st.tm[1].score + '</b> ' + K.TEAM[1].emo;
        else root._score.textContent = '💰 ' + tm.score + (tm.combo >= 2 ? '  🔥×' + tm.combo : '');
        root._orders.querySelectorAll('.ck-o').forEach(el => {
          const o = st.tm[+el.dataset.tm].orders.find(x => x.id === +el.dataset.id); if (!o) return;
          const f = U.clamp((o.until - now) / (o.until - o.at), 0, 1);
          el.style.setProperty('--f', f); el.classList.toggle('late', f < 0.25); el.classList.toggle('mid', f >= 0.25 && f < 0.5);
        });
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    // commandes (mises à jour quand la liste change)
    const showTeams = s.vs && myTeams.length !== 1 ? [0, 1] : [viewTeam];
    const sig = showTeams.map(k => k + ':' + s.tm[k].orders.map(o => o.id).join()).join('|');
    if (root._sig !== sig) {
      root._sig = sig; root._orders.innerHTML = '';
      showTeams.forEach(k => {
        if (showTeams.length > 1) root._orders.append(U.h('div.ck-team', { style: { background: K.TEAM[k].col } }, K.TEAM[k].emo));
        s.tm[k].orders.forEach(o => {
          const rec = K.RECIPES[o.k];
          const ing = rec.items.map(it => {
            if (it.startsWith('soupe')) { const n = it.split('_')[1]; return U.h('span.ck-ing', null, K.EMO[n][0], U.h('i', null, '×3')); }
            const n = it.replace(/\d+$/, ''), st = +it.slice(-1) || 0;
            return U.h('span.ck-ing', null, K.EMO[n][0], st === 1 ? U.h('i', null, '🔪') : st === 2 ? U.h('i', null, '🔥') : null);
          });
          root._orders.append(U.h('div.ck-o', { 'data-id': o.id, 'data-tm': k },
            U.h('div.ck-oh', null, U.h('span.ck-oe', null, rec.emo), U.h('span.ck-on', null, rec.name)),
            U.h('div.ck-oi', null, ing),
            U.h('div.ck-ob', null, U.h('div.ck-ot'))));
        });
      });
    }
    const msg = s.over ? '' : s.tm[viewTeam].msg;
    root._msg.textContent = msg || '';
    root._msg.classList.toggle('show', !!msg);
    root._count.textContent = s.cd > 0 ? String(s.cd) : '';
    root._count.classList.toggle('hidden', !(s.cd > 0));
  };
})();
