/* Labyrinthe (id « laby ») — 1 à 4 joueurs : on penche le plateau en bois pour mener la bille au trou doré, sans tomber dans les autres.
   Labyrinthes fabriqués à partir d'un numéro (les mêmes chez tous). La bille est calculée sur le téléphone de chacun. */
'use strict';
(function () {
  const BR = .19, WT = .06, HR = .27, CR = .2;
  const rng = seed => { let a = (seed * 48271 + 7) % 2147483647 || 1; return () => { a = a * 16807 % 2147483647; return (a - 1) / 2147483646; }; };
  // plusieurs essais : on garde le labyrinthe au chemin le plus long
  function build(diff, idx, seed) { let b = null; for (let k = 0; k < 7; k++) { const L = make(diff, idx, seed + k * 7717); if (!b || L.path.length > b.path.length) b = L; } return b; }
  function make(diff, idx, seed) {
    const W = [0, 5, 7, 8][diff] + (idx > 5 ? 1 : 0), H = [0, 8, 10, 11][diff] + (idx > 2 ? 1 : 0), hard = Math.min(1, (diff - 1) * .3 + idx * .035), R = rng(seed), ri = n => Math.floor(R() * n), id = (x, y) => y * W + x;
    const rt = new Uint8Array(W * H).fill(1), bt = new Uint8Array(W * H).fill(1), seen = new Uint8Array(W * H), D = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // murs à droite, en bas
    const open = (x, y, d, v) => { if (d === 0) { if (v != null) rt[id(x, y)] = v; return !rt[id(x, y)]; } if (d === 1) { if (v != null) bt[id(x, y)] = v; return !bt[id(x, y)]; } if (d === 2) { if (x < 1) return false; if (v != null) rt[id(x - 1, y)] = v; return !rt[id(x - 1, y)]; } if (y < 1) return false; if (v != null) bt[id(x, y - 1)] = v; return !bt[id(x, y - 1)]; };
    const st = [[0, 0]]; seen[0] = 1; while (st.length) { const [x, y] = st[st.length - 1], o = [0, 1, 2, 3].filter(d => { const a = x + D[d][0], b = y + D[d][1]; return a >= 0 && b >= 0 && a < W && b < H && !seen[id(a, b)]; }); if (!o.length) { st.pop(); continue; } const d = o[ri(o.length)]; open(x, y, d, 0); seen[id(x + D[d][0], y + D[d][1])] = 1; st.push([x + D[d][0], y + D[d][1]]); }
    for (let k = 0; k < W * H * .05; k++) { const x = ri(W - 1), y = ri(H - 1); open(x, y, ri(2), 0); }   // quelques passages en plus
    const dist = new Int16Array(W * H).fill(-1), Q = [[W - 1, H - 1]]; dist[id(W - 1, H - 1)] = 0; while (Q.length) { const [x, y] = Q.shift(); for (let d = 0; d < 4; d++) { const a = x + D[d][0], b = y + D[d][1]; if (a < 0 || b < 0 || a >= W || b >= H || !open(x, y, d) || dist[id(a, b)] >= 0) continue; dist[id(a, b)] = dist[id(x, y)] + 1; Q.push([a, b]); } }
    const path = [[0, 0]]; while (dist[id(...path[path.length - 1])] > 0) { const [x, y] = path[path.length - 1]; for (let d = 0; d < 4; d++) { const a = x + D[d][0], b = y + D[d][1]; if (a >= 0 && b >= 0 && a < W && b < H && open(x, y, d) && dist[id(a, b)] === dist[id(x, y)] - 1) { path.push([a, b]); break; } } }
    const on = new Set(path.map(p => id(...p))), off = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!on.has(id(x, y)) && dist[id(x, y)] > 0) off.push([x, y]);
    // les trous sont sur la route : à chaque case piégée, il faut passer du bon côté. Plus on avance, plus ils sont nombreux, gros et serrés.
    const flags = path.filter((_, k) => k && k % 9 === 0 && k < path.length - 4), fl = new Set(flags.map(p => id(...p))), holes = [], rate = .42 + hard * .45, off1 = .27 - hard * .055, r1 = CR + hard * .055; let skip = 0;
    path.forEach(([x, y], k) => { if (k < 2 || k > path.length - 2 || fl.has(id(x, y))) return; if (R() > rate && skip < 2) { skip++; return; } skip = 0; holes.push([x + .5 + (ri(2) ? off1 : -off1), y + .5 + (ri(2) ? off1 : -off1), r1, 1]); });
    for (let k = 0, n = Math.min(off.length, 1 + (off.length >> 2)); k < n; k++) { const [x, y] = off.splice(ri(off.length), 1)[0]; holes.push([x + .5, y + .5, HR]); }   // et quelques culs-de-sac
    const walls = [[-WT, -WT, W + WT, WT], [-WT, H - WT, W + WT, H + WT], [-WT, -WT, WT, H + WT], [W - WT, -WT, W + WT, H + WT]];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (x < W - 1 && rt[id(x, y)]) walls.push([x + 1 - WT, y - WT, x + 1 + WT, y + 1 + WT]); if (y < H - 1 && bt[id(x, y)]) walls.push([x - WT, y + 1 - WT, x + 1 + WT, y + 1 + WT]); }
    return { W, H, walls, holes, path, dist, max: dist[0], flags };
  }
  /* un pas de bille ; renvoie 'fall', 'goal' ou la force du choc */
  function step(L, b, ax, ay, dt) {
    b.vx += ax * dt; b.vy += ay * dt; const f = Math.exp(-.5 * dt); b.vx *= f; b.vy *= f; const v = Math.hypot(b.vx, b.vy); if (v > 11) { b.vx *= 11 / v; b.vy *= 11 / v; }
    b.x += b.vx * dt; b.y += b.vy * dt; let hit = 0;
    for (const w of L.walls) { const cx = U.clamp(b.x, w[0], w[2]), cy = U.clamp(b.y, w[1], w[3]), dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy); if (d >= BR || d < 1e-9) continue; const nx = dx / d, ny = dy / d; b.x = cx + nx * BR; b.y = cy + ny * BR; const q = b.vx * nx + b.vy * ny; if (q < 0) { b.vx -= 1.3 * q * nx; b.vy -= 1.3 * q * ny; hit = Math.max(hit, -q); } }
    for (const h of L.holes) { const dx = h[0] - b.x, dy = h[1] - b.y, d = Math.hypot(dx, dy); if (d < h[2] * .82) { b.hx = h[0]; b.hy = h[1]; return 'fall'; } if (d < h[2] + .02) { b.vx += dx / d * 4 * dt; b.vy += dy / d * 4 * dt; } }
    if (Math.hypot(L.W - .5 - b.x, L.H - .5 - b.y) < .25) { b.hx = L.W - .5; b.hy = L.H - .5; return 'goal'; }
    return hit;
  }

  /* ---------- dessin ---------- */
  const wood = (g, w, h, a, b, n) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let k = 0; k < n; k++) { g.strokeStyle = b; g.globalAlpha = .12 + (k * 7 % 5) * .06; g.lineWidth = 1 + k % 3; const y = (k + .5) / n * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 9 * Math.sin(k), w * .7, y - 9 * Math.cos(k * 2), w, y + 5 * Math.sin(k * 3)); g.stroke(); } g.globalAlpha = 1; };
  function view3D(host, L) {
    const T = THREE, B = BJ3D, bin = [], K = o => (bin.push(o), o), R = new T.WebGLRenderer({ antialias: true }); R.setPixelRatio(Math.min(2, devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; host.prepend(R.domElement); R.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    const S = new T.Scene(); S.background = new T.Color('#3b2a4a'); S.add(new T.HemisphereLight(0xffffff, 0xc09a70, 1.5)); const sun = new T.DirectionalLight(0xfff0d8, 2.2); sun.position.set(-5, 13, -4); sun.castShadow = true; sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 9, bottom: -9, near: 1, far: 30 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02; S.add(sun);
    const cam = new T.PerspectiveCamera(30, 1, .5, 90), g = new T.Group(); S.add(g); const X = x => x - L.W / 2, Z = y => y - L.H / 2;
    const add = (geo, m, x, y, z) => { const o = new T.Mesh(K(geo), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const ft = K(B.canvasTex(512, 512, c => wood(c, 512, 512, '#f0cf98', '#a8743c', 26))), dt = K(B.canvasTex(256, 256, c => wood(c, 256, 256, '#8c4f24', '#4a240c', 18))), fm = K(new T.MeshStandardMaterial({ map: ft, roughness: .65 })), dm = K(new T.MeshStandardMaterial({ map: dt, roughness: .55 }));
    add(new T.BoxGeometry(L.W + .1, .3, L.H + .1), fm, 0, -.15, 0); [[L.W + .9, .5, 0, -(L.H / 2 + .25)], [L.W + .9, .5, 0, L.H / 2 + .25]].forEach(([w, d, x, z]) => add(new T.BoxGeometry(w, .75, d), dm, x, .02, z)); [-1, 1].forEach(q => add(new T.BoxGeometry(.5, .75, L.H + .1), dm, q * (L.W / 2 + .25), .02, 0));
    const im = new T.InstancedMesh(K(new T.BoxGeometry(1, 1, 1)), K(new T.MeshStandardMaterial({ color: '#c9853f', roughness: .6 })), L.walls.length - 4), M = new T.Matrix4(); L.walls.slice(4).forEach((w, k) => { M.compose(new T.Vector3(X((w[0] + w[2]) / 2), .17, Z((w[1] + w[3]) / 2)), new T.Quaternion(), new T.Vector3(w[2] - w[0], .34, w[3] - w[1])); im.setMatrixAt(k, M); }); im.castShadow = im.receiveShadow = true; g.add(im);
    const ht = K(B.canvasTex(128, 128, c => { c.fillStyle = '#7a4a1e'; c.beginPath(); c.arc(64, 64, 64, 0, 7); c.fill(); const r = c.createRadialGradient(64, 78, 6, 64, 64, 57); r.addColorStop(0, '#000'); r.addColorStop(.75, '#120804'); r.addColorStop(1, '#3a1e0c'); c.fillStyle = r; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); })), hm = K(new T.MeshBasicMaterial({ map: ht, transparent: true })), hg = r => new T.CircleGeometry(r, 28).rotateX(-Math.PI / 2);
    const disc = (r, m, x, y, h) => { const o = add(hg(r), m, X(x), h, Z(y)); o.castShadow = o.receiveShadow = false; return o; }; L.holes.forEach(h => disc(h[2] * 1.12, hm, h[0], h[1], .008));
    // tracé conseillé, départ, étapes, arrivée
    const pm = K(new T.MeshBasicMaterial({ color: '#8a5a24', transparent: true, opacity: .3 })); if (L.guide) L.path.forEach((p, k) => { if (k) { const q = L.path[k - 1], o = add(new T.BoxGeometry(q[0] === p[0] ? .05 : 1, .004, q[0] === p[0] ? 1 : .05), pm, X((p[0] + q[0]) / 2 + .5), .004, Z((p[1] + q[1]) / 2 + .5)); o.castShadow = false; } });
    const fg = L.flags.map(p => { const o = new T.Sprite(K(new T.SpriteMaterial({ map: B.emojiTex('🚩') }))); o.scale.setScalar(.5); o.position.set(X(p[0] + .8), .36, Z(p[1] + .25)); g.add(o); return o; });
    disc(.36, K(new T.MeshBasicMaterial({ color: '#ffcf33' })), L.W - .5, L.H - .5, .007); disc(.25, K(new T.MeshBasicMaterial({ color: '#2a1405' })), L.W - .5, L.H - .5, .01); const ring = add(new T.TorusGeometry(.33, .035, 8, 28).rotateX(Math.PI / 2), K(new T.MeshStandardMaterial({ color: '#ffd447', emissive: '#c98500', emissiveIntensity: .6, roughness: .3 })), X(L.W - .5), .03, Z(L.H - .5));
    const ec = document.createElement('canvas'); ec.width = 128; ec.height = 64; { const c = ec.getContext('2d'), l = c.createLinearGradient(0, 0, 0, 64); [[0, '#ffffff'], [.4, '#c9d8ea'], [.5, '#5a4030'], [1, '#e0b070']].forEach(q => l.addColorStop(...q)); c.fillStyle = l; c.fillRect(0, 0, 128, 64); c.fillStyle = '#fff'; c.fillRect(20, 6, 26, 14); c.fillRect(80, 10, 18, 9); } const et = K(new T.CanvasTexture(ec)); et.mapping = T.EquirectangularReflectionMapping; et.colorSpace = T.SRGBColorSpace;
    const ball = add(new T.SphereGeometry(BR, 28, 20), K(new T.MeshStandardMaterial({ color: '#dfe6ee', metalness: 1, roughness: .12, envMap: et })), 0, BR, 0); ball.receiveShadow = false;
    const size = () => {
      const w = host.clientWidth || 300, h = host.clientHeight || 400; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); let lo = 5, hi = 80; const e = 1.33, P = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => new T.Vector3(a * (L.W / 2 + .55), .4, b * (L.H / 2 + .55)));
      for (let k = 0; k < 20; k++) { const d = (lo + hi) / 2; cam.position.set(0, Math.sin(e) * d, Math.cos(e) * d + .1); cam.lookAt(0, 0, .1); cam.updateMatrixWorld(); if (P.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < .97 && Math.abs(v.y) < .97; })) hi = d; else lo = d; } cam.position.set(0, Math.sin(e) * hi, Math.cos(e) * hi + .1); cam.lookAt(0, 0, .1);
    }; size(); const ro = window.ResizeObserver ? new ResizeObserver(size) : null; if (ro) ro.observe(host);
    return {
      draw(b, tx, ty, now, done) { g.rotation.set(ty * .45, 0, -tx * .45); ball.position.set(X(b.x), BR - (b.z || 0), Z(b.y)); ball.scale.setScalar(b.z ? Math.max(.4, 1 - b.z * .6) : 1); ball.rotation.z -= b.vx * .08; ball.rotation.x += b.vy * .08; ring.scale.setScalar(1 + Math.sin(now / 260) * .07); fg.forEach((f, k) => { f.material.opacity = done > k ? 1 : .55; f.scale.setScalar(done > k ? .62 : .48); }); R.render(S, cam); },
      stop() { if (ro) ro.disconnect(); bin.forEach(o => o.dispose()); im.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { } R.domElement.remove(); },
    };
  }
  function view2D(host, L) {
    const cv = U.h('canvas'); cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'; host.prepend(cv); const g = cv.getContext('2d');
    return {
      draw(b, tx, ty, now, done) {
        const k = Math.min(2, devicePixelRatio || 1), w = cv.width = Math.round(host.clientWidth * k), h = cv.height = Math.round(host.clientHeight * k), z = Math.min(w / (L.W + 1), h / (L.H + 1)); g.fillStyle = '#6b3b18'; g.fillRect(0, 0, w, h); g.translate((w - L.W * z) / 2, (h - L.H * z) / 2); g.scale(z, z); g.fillStyle = '#f0cf98'; g.fillRect(0, 0, L.W, L.H);
        const c = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; L.holes.forEach(q => { c(q[0], q[1], q[2] * 1.12, '#7a4a1e'); c(q[0], q[1], q[2], '#120804'); }); c(L.W - .5, L.H - .5, .36, '#ffcf33'); c(L.W - .5, L.H - .5, .25, '#2a1405'); L.flags.forEach((p, q) => c(p[0] + .5, p[1] + .5, .09, done > q ? '#2fb457' : '#e63946'));
        g.fillStyle = '#a9672c'; L.walls.forEach(q => g.fillRect(q[0], q[1], q[2] - q[0], q[3] - q[1])); const r = BR * (b.z ? Math.max(.3, 1 - b.z) : 1), l = g.createRadialGradient(b.x - r * .35, b.y - r * .4, r * .1, b.x, b.y, r); l.addColorStop(0, '#fff'); l.addColorStop(1, '#6b7688'); c(b.x + .05, b.y + .08, r, '#0004'); c(b.x, b.y, r, l);
      }, stop() { cv.remove(); },
    };
  }

  const SPD = { douce: 17, normale: 27, vive: 40 }, SN = ['douce', 'normale', 'vive'];
  function play(view, api) {
    const L = build(api.diff, api.idx, api.seed), b = { x: .5, y: .5, vx: 0, vy: 0, z: 0 }, N = new Neutral(); L.guide = api.demo || (api.diff === 1 && api.idx === 0); let sen = !api.demo && Motion.use(view), ck = 0, acc = 0, last = performance.now(), dead = 0, end = 0, buzz = 0, best = 0, V = null, t0 = last, drag = null, tx = 0, ty = 0, set = false, near = 0;
    const tip = U.h('div.pc-tip', null, sen ? '📱 Penche doucement le téléphone' : '👆 Glisse le doigt pour pencher'); view.append(tip); if (!api.demo) setTimeout(() => tip.classList.add('out'), 3600);
    if (sen) view.append(U.h('button.pc-mini', { type: 'button', onclick: () => { N.set(Motion.read()); toast('Position de repos recalée'); } }, '🎯 Recaler'));
    let spd = SPD[Store.get('laby_v', 'normale')] || 27; if (!api.demo) { const B = U.h('button.pc-mini.left', { type: 'button', onclick: () => { const k = SN[(SN.indexOf(Store.get('laby_v', 'normale')) + 1) % 3]; Store.set('laby_v', k); spd = SPD[k]; B.textContent = '⚡ Bille ' + k; } }, '⚡ Bille ' + Store.get('laby_v', 'normale')); view.append(B); }
    view.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, i: e.pointerId, a: 0, b: 0 }; }); view.addEventListener('pointermove', e => { if (drag && e.pointerId === drag.i) { drag.a = U.clamp((e.clientX - drag.x) / 90, -1, 1); drag.b = U.clamp((e.clientY - drag.y) / 90, -1, 1); } }); ['pointerup', 'pointercancel'].forEach(n => view.addEventListener(n, () => { drag = null; }));
    const mk = () => { const d3 = api.s.vue !== '2d' && BJ3D.canWebGL() && !BJ3D.loadThree.failed; if (d3 && !window.THREE) { BJ3D.loadThree(() => { if (api.live() && !V) V = view3D(view, L); }); setTimeout(() => { if (api.live() && !V) V = view2D(view, L); }, 2500); } else try { V = (d3 ? view3D : view2D)(view, L); } catch (e) { console.error(e); V = view2D(view, L); } }; mk();
    const demo = now => { const q = (Math.max(0, now - t0) / 420) % (L.path.length - 1), k = Math.floor(q), f = q - k, a = L.path[k], c = L.path[k + 1]; b.x = a[0] + .5 + (c[0] - a[0]) * f; b.y = a[1] + .5 + (c[1] - a[1]) * f; tx = (c[0] - a[0]) * .2; ty = (c[1] - a[1]) * .2; };
    const loop = now => {
      if (!view.isConnected) { if (V) V.stop(); V = null; return; } requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (api.demo) demo(now);
      else if (end) { b.x += (b.hx - b.x) * .2; b.y += (b.hy - b.y) * .2; b.z = Math.min(1.2, b.z + dt * 3); if (now - end > 420) { end = Infinity; api.done(); } }
      else if (dead) { b.x += (b.hx - b.x) * .25; b.y += (b.hy - b.y) * .25; b.z = Math.min(1.3, b.z + dt * 3.4); if (now - dead > 620) { dead = 0; const p = ck ? L.flags[ck - 1] : [0, 0]; Object.assign(b, { x: p[0] + .5, y: p[1] + .5, vx: 0, vy: 0, z: 0 }); } }
      else {
        let a = [0, 0]; const m = sen ? Motion.read() : null; if (m) { if (!set) { set = true; N.set(m); } a = N.read(m); } if (drag) a = [drag.a * .3, drag.b * .3];
        const q = v => Math.sign(v) * Math.max(0, Math.abs(v) - .012); tx += (U.clamp(q(a[0]), -.42, .42) - tx) * Math.min(1, dt * 18); ty += (U.clamp(q(a[1]), -.42, .42) - ty) * Math.min(1, dt * 18);
        for (acc += dt; acc > 0; acc -= 1 / 120) {
          const r = step(L, b, tx * spd, ty * spd, 1 / 120);
          if (r === 'fall') { dead = now; api.fall(); Sfx.play('down'); vibrate(160); break; } if (r === 'goal') { end = now; Sfx.play('crown'); vibrate(80); break; }
          if (r > .9 && now - buzz > 90) { buzz = now; vibrate(Math.min(28, 8 + r * 5)); if (Store.get('sound', true)) Sfx.tone(190 + r * 25, .05, 'triangle', Math.min(.12, r * .03)); }
        }
        const cx = U.clamp(Math.floor(b.x), 0, L.W - 1), cy = U.clamp(Math.floor(b.y), 0, L.H - 1); L.flags.forEach((p, k) => { if (k >= ck && p[0] === cx && p[1] === cy) { ck = k + 1; Sfx.play('good'); vibrate(30); } }); near = 1 - L.dist[cy * L.W + cx] / L.max; best = Math.max(best, near); api.progress(best, [b.x, b.y].map(v => Math.round(v * 100) / 100));
      }
      if (V) V.draw(b, tx, ty, now, ck);
    }; requestAnimationFrame(loop);
    view._b = b; view._L = L;
    return { stop() { if (V) V.stop(); V = null; } };
  }

  parcours({
    id: 'laby', goalLabel: 'Labyrinthes', how: 'Tiens le téléphone à plat, écran vers le haut, puis penche-le pour guider la bille jusqu\'au trou doré.', play,
    botTime: (lvl, diff, k) => ({ '1': 48000, '2': 34000, '3': 22000 }[lvl] || 34000) * (.7 + diff * .3) + k * 1200,
    more: [{ key: 'vue', label: 'Vue', choices: [['3d', '3D'], ['2d', 'À plat (anciens téléphones)']], def: '3d' }], state: o => ({ vue: o.vue === '2d' ? '2d' : '3d' }),
    game: {
      id: 'laby', name: 'Labyrinthe', emoji: '🎱', color: '#b5651d', tag: 'Penche pour guider la bille', seats: { min: 1, max: 4 },
      rules: '<p>Tiens ton téléphone <b>à plat</b> et <b>penche-le</b> : la bille roule ! Mène-la jusqu\'au <b>trou doré</b>, en évitant les trous noirs qui bordent la route : il faut passer du bon côté !</p><p>Les drapeaux 🚩 sont des étapes : si tu tombes, tu repars du dernier. Bouton 🎯 pour recaler la position de repos, ⚡ pour la vitesse de la bille.</p><p><b>À plusieurs</b> : mêmes labyrinthes, le premier à les finir gagne. <b>Sur un seul téléphone</b> : chacun son tour, au chrono. <b>Seul</b> : les niveaux s\'enchaînent et ta progression est gardée. Sans capteur, glisse le doigt.</p>',
    },
  });
  window.__LABY = { build, step };
})();
