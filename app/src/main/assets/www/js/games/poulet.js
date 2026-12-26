/* Crie, poulet ! (id « poulet ») — 1 à 4 joueurs : le poulet avance quand on parle, et saute quand on crie. */
'use strict';
(function () {
  const rng = seed => { let a = (seed * 48271 + 7) % 2147483647 || 1; return () => { a = a * 16807 % 2147483647; return (a - 1) / 2147483646; }; };
  // plateformes [x0, x1, hauteur] : trous et marches toujours franchissables
  function build(diff, idx, seed) { const R = rng(seed), L = [[-3, 4.5, 0]]; let x = 4.5, y = 0; const n = 5 + diff * 2 + Math.min(4, idx >> 1); for (let k = 0; k < n; k++) { let gap = 1 + R() * (.55 + diff * .2); const w = 2.8 + R() * 2.4 - diff * .35; let h = y + (R() * 2 - 1) * (.5 + diff * .25); h = U.clamp(Math.min(h, y + .85), -.6, 1.7); gap *= 1 - .45 * Math.max(0, h - y); x += gap; L.push([x, x + w, h]); x += w; y = h; } L.push([x + 1.1, x + 12, 0]); return { P: L, end: x + 4 }; }
  const G = 21, VX = 4.1, W = .34;
  // v : force de la voix, de 0 à 1
  function step(L, b, v, dt) {
    const go = v > .12 ? VX * Math.min(1, .42 + v) : 0; b.vx += (go - b.vx) * Math.min(1, dt * (b.air ? 3 : 10));
    if (!b.air && v > .52 && b.rest) { b.vy = 6.4 + 3.4 * Math.min(1, (v - .52) / .4); b.air = true; b.rest = false; b.jump = 1; } if (v < .45) b.rest = true;
    if (b.air && v > .6 && b.vy > 0) b.vy += 5 * dt;   // crier plus longtemps : un peu plus haut
    b.x += b.vx * dt; if (b.air) { b.vy -= G * dt; b.y += b.vy * dt; }
    const under = L.P.find(p => b.x + W > p[0] && b.x - W < p[1]); if (under) { if (b.air) { if (b.vy <= 0 && b.y <= under[2] && b.y > under[2] - .55) { b.y = under[2]; b.vy = 0; b.air = false; b.land = 1; b.ck = under[0]; } else if (b.y < under[2] - .1 && b.x < under[0] + W) { b.x = under[0] - W; b.vx = 0; } } else if (b.y < under[2] - .02) { if (under[2] - b.y > .02) { b.x = Math.min(b.x, under[0] - W); b.vx = 0; } } else if (b.y > under[2] + .02) b.air = true; else b.ck = under[0]; } else if (!b.air) { b.air = true; b.vy = 0; }
    return b.y < -5 ? 'fall' : b.x > L.end ? 'goal' : '';
  }
  function draw(g, w, h, L, b, v, now, cam) {
    const z = Math.min(h / 9.5, w / 8.5), X = x => (x - cam) * z, Y = y => h * .66 - y * z; const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#6fd0ff'); s.addColorStop(1, '#e8f8ff'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3a8'; g.beginPath(); g.arc(w * .82, h * .14, z * .7, 0, 7); g.fill(); g.fillStyle = '#ffffffd0'; for (let k = 0; k < 5; k++) { const x = ((k * 5.3 - cam * .16) % 18 + 18) % 18 * z - z * 2, y = h * (.1 + (k % 3) * .09); [[0, 0, .5], [.5, .1, .4], [-.5, .12, .36]].forEach(([a, c, r]) => { g.beginPath(); g.arc(x + a * z, y + c * z, r * z, 0, 7); g.fill(); }); }
    [['#a9dd8c', .3, 2.4, .62], ['#84c968', .55, 1.7, .74]].forEach(([c, p, r, y]) => { g.fillStyle = c; for (let k = -1; k < 9; k++) { const x = (k * 3.4 - (cam * p) % 3.4) * z; g.beginPath(); g.ellipse(x, h * y + r * z * .6, r * z * 1.25, r * z, 0, 0, 7); g.fill(); } g.fillRect(0, h * y + r * z * .5, w, h); });
    g.fillStyle = '#3fa9dc'; g.fillRect(0, h * .93, w, h); g.fillStyle = '#ffffff70'; for (let k = 0; k < 12; k++) g.fillRect((k * z * 1.5 + now / 30) % (w + z) - z, h * .945 + (k % 2) * z * .18, z * .7, z * .06);
    L.P.forEach((p, i) => { const x = X(p[0]), q = (p[1] - p[0]) * z, y = Y(p[2]); if (x > w || x + q < 0) return; g.fillStyle = '#9a6233'; g.beginPath(); g.roundRect ? g.roundRect(x, y, q, h, z * .18) : g.rect(x, y, q, h); g.fill(); g.fillStyle = '#7d4c24'; for (let k = 0; k * .8 < p[1] - p[0] - .4; k++) g.fillRect(x + (.3 + k * .8) * z, y + (.7 + k % 3 * .5) * z, z * .28, z * .12); g.fillStyle = '#5cc14a'; g.beginPath(); g.roundRect ? g.roundRect(x - z * .06, y, q + z * .12, z * .34, z * .16) : g.rect(x, y, q, z * .3); g.fill(); g.fillStyle = '#86dd6c'; g.fillRect(x + z * .08, y + z * .05, Math.max(0, q - z * .16), z * .08); });
    // la ferme d'arrivée
    const fx = X(L.end + .6), fy = Y(0); g.fillStyle = '#d8433c'; g.fillRect(fx, fy - z * 2, z * 2.6, z * 2); g.fillStyle = '#7a2320'; g.beginPath(); g.moveTo(fx - z * .3, fy - z * 2); g.lineTo(fx + z * 1.3, fy - z * 3.1); g.lineTo(fx + z * 2.9, fy - z * 2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = z * .1; g.strokeRect(fx + z * .8, fy - z * 1.2, z, z * 1.2); g.beginPath(); g.moveTo(fx + z * .8, fy - z * 1.2); g.lineTo(fx + z * 1.8, fy); g.moveTo(fx + z * 1.8, fy - z * 1.2); g.lineTo(fx + z * .8, fy); g.stroke();
    // le poulet
    g.save(); g.translate(X(b.x), Y(b.y)); g.scale(z, z); const run = b.air ? 0 : Math.sin(now / 55) * Math.min(1, b.vx / 2), op = Math.min(1, v * 1.6); g.fillStyle = '#0002'; if (!b.air) { g.beginPath(); g.ellipse(0, .04, .42, .09, 0, 0, 7); g.fill(); } g.translate(0, -.02 - Math.abs(run) * .06); g.rotate(b.air ? U.clamp(-b.vy * .035, -.3, .35) : run * .05);
    g.strokeStyle = '#f08a1c'; g.lineWidth = .08; g.lineCap = 'round'; [[-.1, run], [.12, -run]].forEach(([x, r]) => { g.beginPath(); g.moveTo(x, -.25); g.lineTo(x + r * .16, -.02); g.lineTo(x + r * .16 + .13, -.02); g.stroke(); });
    g.fillStyle = '#fff'; g.strokeStyle = '#5a3a1a'; g.lineWidth = .045; const el = (x, y, a, c, r) => { g.beginPath(); g.ellipse(x, y, a, c, r || 0, 0, 7); g.fill(); g.stroke(); }; g.beginPath(); g.moveTo(-.3, -.55); g.quadraticCurveTo(-.72, -.98, -.6, -.62); g.quadraticCurveTo(-.78, -.6, -.36, -.36); g.fill(); g.stroke(); el(0, -.5, .43, .35); el(.27, -.92, .24, .25); g.fillStyle = '#fff'; g.fillRect(.1, -.8, .3, .22);
    g.fillStyle = '#e63946'; [[.16, -1.18, .08], [.27, -1.22, .1], [.38, -1.17, .08]].forEach(q => { g.beginPath(); g.arc(...q, 0, 7); g.fill(); }); g.beginPath(); g.ellipse(.44, -.74, .055, .1, 0, 0, 7); g.fill(); g.fillStyle = '#ffb300'; g.beginPath(); g.moveTo(.46, -1 - op * .03); g.lineTo(.74, -.92 - op * .13); g.lineTo(.47, -.88); g.fill(); g.beginPath(); g.moveTo(.46, -.88); g.lineTo(.7, -.87 + op * .12); g.lineTo(.44, -.8); g.fill(); g.fillStyle = '#1b1b2f'; g.beginPath(); g.arc(.31, -.97, .045, 0, 7); g.fill();
    g.fillStyle = '#ffe9c9'; g.save(); g.translate(-.06, -.56); g.rotate(b.air ? Math.sin(now / 35) * .6 - .3 : 0); el(-.06, .04, .24, .15, .2); g.restore(); if (v > .5) { g.strokeStyle = '#fff'; g.lineWidth = .06; [-.3, 0, .3].forEach(a => { g.beginPath(); g.moveTo(.86 + Math.cos(a) * .05, -.94 + Math.sin(a) * .2); g.lineTo(.86 + Math.cos(a) * .32, -.94 + Math.sin(a) * .45); g.stroke(); }); } g.restore();
  }
  function play(view, api) {
    const L = build(api.diff, api.idx, api.seed), cv = U.h('canvas.pl-cv'), g = cv.getContext('2d'), m1 = U.h('i'), meter = U.h('div.pl-m', null, m1, U.h('b')), b = { x: 0, y: 0, vx: 0, vy: 0, air: false, rest: true, ck: -3 }; view.classList.add('pl'); view.append(cv, meter);
    let v = 0, amb = 30, mic = false, last = performance.now(), cam = -2, hold = 0, end = 0, dead = 0, ready = api.demo, best = 0, down = { w: 0, j: 0 }, t0 = last, tl = 0, cal = [];
    const S = { calme: 20, normal: 28, fort: 38 }, btns = () => { const mk = (k, t) => { const e = U.h('button.' + k, { type: 'button' }, t); e.addEventListener('pointerdown', q => { q.preventDefault(); down[k] = 1; e.classList.add('on'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => e.addEventListener(n, () => { down[k] = 0; e.classList.remove('on'); })); return e; }; view.append(U.h('div.pl-b', null, mk('w', 'Parler ▶'), mk('j', 'CRIER ⬆'))); meter.classList.add('hidden'); };
    if (!api.demo) Sense.open('mic', view, ok => {
      if (!view.isConnected) return; mic = ok; ready = true; if (!ok) return btns(); const tip = U.h('div.pc-tip', null, '🤫 Chut… puis parle pour avancer, crie pour sauter'); view.append(tip); setTimeout(() => tip.classList.add('out'), 4500);
      const N = ['calme', 'normal', 'fort'], T = { calme: 'Voix douce', normal: 'Voix normale', fort: 'Grosse voix' }, B = U.h('button.pc-mini', { type: 'button', onclick: () => { const k = N[(N.indexOf(Store.get('mic_s', 'normal')) + 1) % 3]; Store.set('mic_s', k); B.textContent = '🎤 ' + T[k]; } }, '🎤 ' + T[Store.get('mic_s', 'normal')]); view.append(B);
    });
    const loop = now => {
      if (!view.isConnected) return; requestAnimationFrame(loop); const dt = Math.min(.04, (now - last) / 1000); last = now;
      if (api.demo) { const p = L.P.find(q => b.x < q[1] + .1 && b.x > q[0] - 1), nr = p && p[1] - b.x < .55 && !b.air; v = nr ? .85 : b.air ? .5 : .4; }
      else if (mic) { if (now - tl > 24) { tl = now; let q = 0; try { q = Bridge.getMic(); } catch (e) { } if (q > 0) { if (cal.length < 14) { cal.push(q); amb = cal.slice().sort((a, c) => a - c)[cal.length >> 1]; } else amb += (Math.min(q, amb + 6) - amb) * (q < amb ? .06 : .0025); const t = U.clamp((q - amb - 7) / (S[Store.get('mic_s', 'normal')] || 28), 0, 1.15); v += (t - v) * (t > v ? .55 : .3); } } }
      else v = down.j ? .95 : down.w ? .4 : 0;
      if (ready && !dead && !end) {
        const r = step(L, b, v, dt); if (b.jump) { b.jump = 0; if (!api.demo && !mic) Sfx.tone(700, .12, 'triangle', .1, 0, 500); } if (b.land) { b.land = 0; if (!api.demo) vibrate(12); }
        if (r === 'fall') { dead = now; if (!api.demo) { api.fall(); Sfx.play('splash'); vibrate(120); } } if (r === 'goal') { if (api.demo) Object.assign(b, { x: 0, y: 0 }); else { end = now; Sfx.play('crown'); } } best = Math.max(best, b.x / L.end); api.progress(best);
      } else if (dead && now - dead > 700) { dead = 0; const p = L.P.find(q => q[0] === b.ck) || L.P[0]; Object.assign(b, { x: Math.max(p[0] + .7, 0), y: p[2], vx: 0, vy: 0, air: false }); }
      else if (end && end !== Infinity) { b.vx = 2; b.x += dt * 1.6; if (now - end > 900) { end = Infinity; api.done(); } }
      cam += (b.x - 2.4 - cam) * Math.min(1, dt * 5); const k = Math.min(2, devicePixelRatio || 1), w = Math.round(view.clientWidth * k), h = Math.round(view.clientHeight * k); if (cv.width !== w) cv.width = w; if (cv.height !== h) cv.height = h; draw(g, w, h, L, b, v, now, cam); m1.style.height = Math.min(100, v * 100) + '%'; m1.style.background = v > .52 ? '#ff5a1f' : v > .12 ? '#59d66b' : '#9ab';
    }; requestAnimationFrame(loop); view._pl = { b, L };
    return { stop() { } };
  }
  parcours({
    id: 'poulet', goalLabel: 'Parcours', how: 'Parle pour faire avancer le poulet, crie pour le faire sauter !', play,
    botTime: (lvl, diff) => ({ '1': 34000, '2': 25000, '3': 17000 }[lvl] || 25000) * (.8 + diff * .2),
    game: {
      id: 'poulet', name: 'Crie, poulet !', emoji: '🐔', color: '#ff9f1c', tag: 'Parle, il avance. Crie, il saute !', seats: { min: 1, max: 4 },
      rules: '<p><b>Parle</b>, chante ou ronronne : le poulet <b>avance</b>. <b>Crie</b> : il <b>saute</b> ! Plus tu cries, plus il saute haut.</p><p>Passe les trous et ramène-le à la ferme. S\'il tombe à l\'eau, il repart de la dernière plateforme. Le bouton 🎤 règle la force de voix demandée.</p><p><b>À plusieurs</b> : mêmes parcours, le premier à la ferme gagne. Éloignez-vous un peu, chaque téléphone entend tout le monde ! <b>Sur un seul téléphone</b> : chacun son tour, au chrono. Sans micro, deux boutons.</p><p>🔒 Le volume est mesuré sur le téléphone : rien n\'est enregistré ni envoyé.</p>',
    },
  });
  window.__POULET = { build, step };
})();
