/* La Course aux étoiles : affichage (île en 3D avec three.js, ou carte à plat si l'appareil ne sait pas faire). */
'use strict';
(function () {
  const A = window.__AV, MAPS = window.__AV_MAPS, AI = window.__AV_AIDE;
  const CELL = { b: ['#2f7df6', '🪙'], r: ['#e5383b', '💥'], q: ['#8a4fd8', '❓'], i: ['#1f9d55', '🎁'], s: ['#ff9f1c', '🛒'], d: ['#d6336c', '⚔️'], v: ['#495057', '🦝'] };
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  // place de chaque pion quand plusieurs sont sur la même case
  function slot(s, p) {
    const same = s.pl.map((q, i) => i).filter(i => s.pl[i].at === s.pl[p].at);
    if (same.length < 2) return [0, 0];
    const a = same.indexOf(p) / same.length * Math.PI * 2 + 0.6; return [Math.cos(a) * 0.5, Math.sin(a) * 0.5];
  }

  function make3D(host, s0, root) {
    const T = THREE, { canvasTex, emojiTex } = window.BJ3D;
    const M = MAPS.get(s0.map), N = M.N, V = M.vol, th = M.th, shore = M.shore, inIsle = (x, z, m) => Math.hypot(x, z) < shore((Math.atan2(z, x) + Math.PI * 2) % (Math.PI * 2)) - m;
    const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    let ratio = Math.min(2, window.devicePixelRatio || 1); renderer.setPixelRatio(ratio);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    host.append(renderer.domElement);
    const scene = new T.Scene(); scene.background = new T.Color(th.sky); scene.fog = new T.Fog(th.sky, 70, 190);
    const cam = new T.PerspectiveCamera(42, 1, 0.5, 160);
    scene.add(th.dark ? new T.HemisphereLight(0xe4deff, 0x8a7bd8, 1.5) : new T.HemisphereLight(0xf2fbff, M.id === 'ile' ? 0xd9b36a : 0xd8cfd8, 1.25));
    const sun = new T.DirectionalLight(M.id === 'ile' ? 0xfff1d0 : th.snow ? 0xf4f8ff : 0xffffff, th.snow ? 1.9 : 2.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 50 }); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const trash = [], keep = o => (trash.push(o), o);
    const std = (c, x) => keep(new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, x || {})));
    const mesh = (g, m, x, y, z, parent) => { const o = new T.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; (parent || scene).add(o); return o; };
    // beaucoup d'objets identiques en un seul dessin (léger pour les téléphones)
    const dm = new T.Object3D();
    const many = (geo, mat, list) => {
      const im = new T.InstancedMesh(keep(geo), mat, list.length);
      list.forEach((f, i) => { dm.position.set(0, 0, 0); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); f(dm); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); });
      im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im); return im;
    };
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

    /* --- outils de décor --- */
    const weld = p => Perso3D.weld(T, p), S3 = Perso3D.shapes(T), VM = std(0xffffff, { vertexColors: true, roughness: 0.75 }), TAU = Math.PI * 2;
    const tone = (c, k) => { const o = new T.Color(c); return '#' + (k > 0 ? o.lerp(new T.Color(0xffffff), k) : o.lerp(new T.Color(0x1a1030), -k)).getHexString(); };
    // texture de sol qui se répète sans couture : chaque motif est dessiné aussi de l'autre côté
    const tile = (w, base, paint) => keep(canvasTex(256, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); const put = (n, fn) => { for (let k = 0; k < n; k++) { const x = rnd() * 256, y = rnd() * 256, v = rnd(), z = rnd(); [0, 256, -256].forEach(a => [0, 256, -256].forEach(b => { if (x + a > -50 && x + a < 306 && y + b > -50 && y + b < 306) { g.save(); g.translate(x + a, y + b); fn(v, z, k); g.restore(); } })); } }; paint(g, put); }, [1 / w, 1 / w]));
    const blob = (g, c, rx, ry, o) => { g.globalAlpha = o == null ? 1 : o; g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
    const crater = (g, c, q) => { blob(g, tone(c, -0.16), q, q * 0.92); g.translate(q * 0.12, q * 0.16); blob(g, tone(c, -0.05), q * 0.8, q * 0.74); };
    const sandT = tile(7, hex(th.sand), (g, put) => {
      put(16, (v, z) => blob(g, tone(th.sand, v < 0.5 ? 0.25 : -0.06), 22 + z * 22, 12 + z * 12, 0.5));
      if (th.dark) put(9, (v, z) => crater(g, th.sand, 6 + v * 13)); else if (th.tree === 'sucette') { put(26, v => blob(g, tone(th.sand, -0.14), 3 + v * 2, 3 + v * 2, 0.8)); }
      else put(9, (v, z) => { g.strokeStyle = tone(th.sand, th.snow ? -0.1 : -0.12); g.globalAlpha = 0.55; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-24, 0); g.quadraticCurveTo(-12, -7, 0, 0); g.quadraticCurveTo(12, 7, 24, 0); g.stroke(); });
      put(150, (v, z) => blob(g, v < 0.5 ? '#ffffff' : tone(th.sand, -0.22), 0.7 + z, 0.7 + z, 0.6));
    });
    const grassT = tile(8, hex(th.grass), (g, put) => {
      put(18, (v, z) => blob(g, tone(th.grass, v < 0.5 ? 0.16 : th.snow ? -0.05 : -0.1), 20 + z * 26, 14 + z * 18, 0.55));
      if (th.dark) put(8, v => crater(g, th.grass, 7 + v * 14));
      else if (th.tree === 'sucette') put(46, (v, z, k) => { g.rotate(v * 7); g.fillStyle = ['#ff7eb6', '#ffd447', '#8f7bff', '#5fd0ff', '#ffffff'][k % 5]; g.beginPath(); g.ellipse(0, 0, 6.5, 2, 0, 0, 7); g.fill(); });
      else if (th.snow) put(60, (v, z) => blob(g, '#a9d2ee', 1 + z, 1 + z, 0.6));
      else put(150, (v, z) => { g.strokeStyle = tone(th.grass, v < 0.5 ? 0.28 : -0.2); g.globalAlpha = 0.75; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-3, 0); g.lineTo(-4 - z * 2, -6 - z * 3); g.moveTo(0, 0); g.lineTo(0, -8 - z * 3); g.moveTo(3, 0); g.lineTo(4 + z * 2, -6 - z * 3); g.stroke(); });
    });

    /* --- mer --- */
    const seaTex = keep(canvasTex(256, 256, g => {
      g.fillStyle = th.sea; g.fillRect(0, 0, 256, 256); if (th.stars) { for (let k = 0; k < 46; k++) { g.fillStyle = ['#ffffff', '#ffe9a8', '#b9c8ff'][k % 3]; g.globalAlpha = .4 + k % 5 * .15; g.beginPath(); g.arc(k * 97 % 256, k * 61 % 251, .7 + k % 4 * .5, 0, 7); g.fill(); } return; } g.strokeStyle = '#ffffff30'; g.lineWidth = 4; g.lineCap = 'round';
      [[30, 40], [150, 30], [90, 110], [200, 120], [30, 190], [140, 210]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 14, y - 12, x + 28, y); g.quadraticCurveTo(x + 42, y + 12, x + 56, y); g.stroke(); });
    }, th.stars ? [12, 12] : [26, 26]));
    const sea = mesh(keep(new T.PlaneGeometry(220, 220)), th.stars ? keep(new T.MeshBasicMaterial({ map: seaTex })) : std(0xffffff, { map: seaTex, roughness: 0.45 }), 0, th.stars ? -6 : -0.55, 0); sea.rotation.x = -Math.PI / 2; sea.castShadow = false;

    /* --- île : écume, sable, herbe --- */
    const slab = (off, depth, mat, top) => {
      const sh = new T.Shape(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = shore(a) + off; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, -Math.sin(a) * r); }
      const o = mesh(keep(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.16, bevelSegments: 2 })), mat, 0, top - depth - 0.16, 0);
      o.rotation.x = -Math.PI / 2; o.castShadow = false; return o;
    };
    const foam = slab(0.9, 0.1, std(th.foam, { transparent: true, opacity: 0.8 }), -0.36);
    let foam2 = null, web = null;
    if (!th.stars) {   // eau claire près du bord, second liseré d'écume, reflets qui glissent sur la mer
      slab(3.4, 0.05, std(new T.Color(th.sea).lerp(new T.Color(0xffffff), 0.38), { transparent: true, opacity: 0.55, depthWrite: false }), -0.47); foam2 = slab(1.9, 0.04, std(th.foam, { transparent: true, opacity: 0.35, depthWrite: false }), -0.42);
      web = keep(canvasTex(256, 256, g => { g.strokeStyle = '#ffffff'; g.lineWidth = 3.5; g.lineJoin = 'round'; const p = []; for (let k = 0; k < 22; k++) p.push([(k % 5) * 51 + rnd() * 34, Math.floor(k / 5) * 51 + rnd() * 34]); [0, 256, -256].forEach(a => [0, 256, -256].forEach(b => p.forEach(([x, y], i) => { g.globalAlpha = 0.55; g.beginPath(); const q = 20 + i % 4 * 6; for (let k = 0; k <= 7; k++) { const w = k / 7 * TAU, z = q * (0.75 + 0.25 * Math.sin(i * 3 + k * 2.1)); g[k ? 'lineTo' : 'moveTo'](x + a + Math.cos(w) * z, y + b + Math.sin(w) * z); } g.closePath(); g.stroke(); }))); }, [30, 30]));
      const lay = mesh(sea.geometry, keep(new T.MeshBasicMaterial({ map: web, transparent: true, opacity: 0.13, depthWrite: false })), 0, -0.5, 0); lay.rotation.x = -Math.PI / 2; lay.castShadow = lay.receiveShadow = false;
    }
    slab(0.32, 0.6, std(tone(th.sand, -0.14)), -0.13); slab(0, 0.7, std(0xffffff, { map: sandT }), 0);
    slab(-3.05, 0.08, std(tone(th.grass, -0.13)), 0.035); slab(-3.3, 0.1, std(0xffffff, { map: grassT }), 0.07);

    /* --- volcan --- */
    mesh(keep(new T.CylinderGeometry(V.top, V.r, V.h, 22, 5, false)), std(0xffffff, { flatShading: true, roughness: 1, map: keep(canvasTex(256, 128, g => { g.fillStyle = hex(th.rock); g.fillRect(0, 0, 256, 128); for (let k = 0; k < 70; k++) { g.fillStyle = tone(th.rock, k % 2 ? 0.14 : -0.2); g.globalAlpha = 0.5; const x = rnd() * 256, y = rnd() * 128, w = 14 + rnd() * 40, h = 4 + rnd() * 8; [0, -256].forEach(a => { g.beginPath(); g.ellipse(x + a, y, w, h, 0, 0, 7); g.fill(); }); } }, [2, 1])) }), V.x, V.h / 2, V.z);
    mesh(keep(new T.TorusGeometry(V.top * 0.95, 0.24, 8, 20)), std(th.rim, { flatShading: true }), V.x, V.h, V.z).rotation.x = Math.PI / 2;
    const lavaM = std(th.lava, { emissive: th.glow, emissiveIntensity: 1.1 });
    mesh(keep(new T.CylinderGeometry(V.top * 0.9, V.top * 0.9, 0.1, 20)), lavaM, V.x, V.h + 0.03, V.z).castShadow = false;
    [2.3, 3.9, 5.6, 0.7].forEach((a, i) => {   // coulées de lave
      const g = new T.Group(), L = 2.4 + i % 2 * 0.9, sl = Math.hypot(V.h, V.r - V.top), dir = Math.atan2(V.r - V.top, V.h);
      const m = mesh(keep(new T.CapsuleGeometry(0.17, L, 4, 8)), lavaM, V.top + 0.03, -L / 2 + 0.25, 0, g); m.castShadow = false;
      const h = new T.Group(); m.position.set(0, -L / 2, 0); h.add(m); h.rotation.z = dir; h.position.set(V.top + 0.04, 0, 0); g.add(h);
      g.position.set(V.x, V.h + 0.05, V.z); g.rotation.y = a; scene.add(g);
    });
    if (th.snow || th.tree === 'sucette') {   // sommet enneigé, ou coulis de crème
      const q = 0.42, rr = V.top + (V.r - V.top) * q, cap = new T.CylinderGeometry(V.top + 0.05, rr + 0.12, V.h * q, 22, 1, true), pa = cap.attributes.position; for (let i = 0; i < pa.count; i++) if (pa.getY(i) < 0) { const k = Math.round((Math.atan2(pa.getZ(i), pa.getX(i)) + 7) * 3.5) % 3, f = 1 + k * 0.13; pa.setY(i, pa.getY(i) - k * 0.55); pa.setX(i, pa.getX(i) * f); pa.setZ(i, pa.getZ(i) * f); } cap.computeVertexNormals();
      mesh(keep(cap), std(th.snow ? 0xffffff : 0xfff3e2, { flatShading: true, side: T.DoubleSide }), V.x, V.h * (1 - q / 2) + 0.02, V.z);
    }
    const puffTex = keep(canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 4, 32, 32, 30); r.addColorStop(0, '#ffffffcc'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
    const puffs = [0, 1, 2, 3, 4].map(i => { const sp = new T.Sprite(keep(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, color: 0xe8e2df }))); sp.userData.k = i / 5; scene.add(sp); return sp; });

    /* --- cases, chemins et pontons --- */
    const lk = []; N.forEach((n, i) => n.next.forEach(j => lk.push([n, N[j]])));
    const top = n => n.y + (n.zone === 'bateau' ? 0.12 : 0.1);
    const link = (w, h, dy) => ([a, b]) => o => { const L = Math.hypot(b.x - a.x, b.z - a.z, b.y - a.y); o.position.set((a.x + b.x) / 2, (top(a) + top(b)) / 2 + dy, (a.z + b.z) / 2); o.lookAt(b.x, top(b) + dy + (top(a) - top(b)) * 0, b.z); o.scale.set(w, h, L); };
    const wet = l => l[0].zone === 'bateau' || l[1].zone === 'bateau';
    const box = () => new T.BoxGeometry(1, 1, 1);
    const land = lk.filter(l => !wet(l)); many(box(), std(tone(th.path, -0.2)), land.map(link(0.72, 0.06, -0.06))); many(box(), std(th.path), land.map(link(0.54, 0.08, -0.045)));
    { const st = []; land.forEach(([a, b]) => { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round((L - 1.7) / 0.42)); for (let k = 0; k < n; k++) { const f = (0.9 + (k + 0.5) * (L - 1.8) / n) / L, q = rnd(); if (f > 0 && f < 1) st.push(o => { o.position.set(a.x + (b.x - a.x) * f, top(a) + (top(b) - top(a)) * f + 0.0, a.z + (b.z - a.z) * f); o.rotation.y = q * 6; o.scale.set(0.17 + q * 0.05, 0.05, 0.14 + q * 0.04); }); } }); if (st.length) many(new T.CylinderGeometry(1, 1.1, 1, 9), std(tone(th.path, th.dark ? -0.3 : -0.1), { flatShading: true }), st); }
    const planks = []; lk.filter(wet).forEach(([a, b]) => { const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.round(L / 0.42); for (let k = 0; k < n; k++) planks.push(o => { const f = (k + 0.5) / n; o.position.set(a.x + (b.x - a.x) * f, 0.02, a.z + (b.z - a.z) * f); o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); o.scale.set(1.3, 0.12, 0.34); }); });
    many(box(), std(th.plank), planks);
    // rambardes des pontons : deux longerons et des piquets reliés
    const side = (q, w, h, dy) => ([a, b]) => o => { link(w, h, dy)([a, b])(o); const L = Math.hypot(b.x - a.x, b.z - a.z); o.position.x += (b.z - a.z) / L * q; o.position.z -= (b.x - a.x) / L * q; o.scale.z = Math.max(0.2, L - 1.7); }, wl = lk.filter(wet); [-0.66, 0.66].forEach(q => { many(box(), std(th.post), wl.map(side(q, 0.1, 0.12, 0.02))); many(box(), std(tone(th.post, 0.3)), wl.map(side(q, 0.045, 0.045, 0.42))); });
    many(new T.CylinderGeometry(0.06, 0.07, 0.62, 8), std(th.post), wl.flatMap(([a, b]) => { const L = Math.hypot(b.x - a.x, b.z - a.z); return [-0.66, 0.66].flatMap(q => [0.98 / L, 0.5, 1 - 0.98 / L].map(f => o => o.position.set(a.x + (b.x - a.x) * f + (b.z - a.z) / L * q, 0.3, a.z + (b.z - a.z) * f - (b.x - a.x) / L * q))); }));
    const cy = (r1, r2, h, k) => new T.CylinderGeometry(r1, r2, h, k || 24);
    many(cy(0.12, 0.14, 1.6, 8), std(th.post), N.filter(n => n.zone === 'bateau').flatMap(n => [-0.7, 0.7].map(d => o => o.position.set(n.x + d, -0.5, n.z))));
    many(cy(0.8, 1.05, 1), std(th.stone, { flatShading: true }), N.filter(n => n.y > 0).map(n => o => { o.position.set(n.x, n.y / 2, n.z); o.scale.y = n.y; }));
    // cases : un socle arrondi, puis un disque brillant avec son symbole
    many(new T.LatheGeometry([[0, 0], [1.02, 0], [1.05, 0.06], [1.02, 0.17], [0.95, 0.225], [0.87, 0.225], [0.83, 0.19]].map(p => new T.Vector2(p[0], p[1])), 34), std(th.edge, { roughness: 0.45, side: T.DoubleSide }), N.map(n => o => o.position.set(n.x, top(n) - 0.1, n.z)));
    const topG = new T.CircleGeometry(0.86, 32), sign = (g, tx, z, dy) => { g.font = '900 ' + z + 'px sans-serif'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#00000038'; g.strokeText(tx, 128, 134 + dy + 5); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.fillStyle = '#ffffff'; g.strokeText(tx, 128, 134 + dy); g.fillText(tx, 128, 134 + dy); };
    Object.keys(CELL).forEach(k => {
      const l = N.filter(n => n.t === k); if (!l.length) return; const c = CELL[k][0];
      const m = std(0xffffff, { roughness: 0.35, map: keep(canvasTex(256, 256, g => {
        const q = g.createRadialGradient(128, 104, 10, 128, 128, 132); q.addColorStop(0, tone(c, 0.34)); q.addColorStop(0.6, c); q.addColorStop(1, tone(c, -0.3)); g.fillStyle = q; g.fillRect(0, 0, 256, 256);
        if (k === 'q') { g.save(); g.translate(128, 128); g.fillStyle = '#ffffff1c'; for (let a = 0; a < 8; a++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(-24, -140); g.lineTo(24, -140); g.fill(); } g.restore(); }
        g.strokeStyle = '#ffffff66'; g.lineWidth = 5; g.setLineDash([3, 15]); g.lineCap = 'round'; g.beginPath(); g.arc(128, 128, 108, 0, 7); g.stroke(); g.setLineDash([]); g.textAlign = 'center'; g.textBaseline = 'middle';
        if (k === 'q') { sign(g, '?', 158, 0); g.fillStyle = '#ffe066'; g.fillText('?', 128, 134); } else if (k === 'b' || k === 'r') { g.fillStyle = '#00000030'; g.beginPath(); g.ellipse(128, 137, 66, 66, 0, 0, 7); g.fill(); const w = g.createLinearGradient(80, 70, 176, 190); w.addColorStop(0, '#fff2a8'); w.addColorStop(0.5, '#ffc928'); w.addColorStop(1, '#e08a00'); g.fillStyle = w; g.beginPath(); g.arc(128, 128, 66, 0, 7); g.fill(); g.strokeStyle = '#b86c00'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 51, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; g.strokeStyle = k === 'b' ? '#145cc4' : '#a3141c'; g.lineWidth = 9; const bar = (x, y, ww, h) => { g.beginPath(); g.rect(x, y, ww, h); g.stroke(); }, fb = (x, y, ww, h) => g.fillRect(x, y, ww, h); if (k === 'b') { bar(92, 117, 72, 22); bar(117, 92, 22, 72); fb(92, 117, 72, 22); fb(117, 92, 22, 72); } else { bar(92, 117, 72, 22); fb(92, 117, 72, 22); } }
        else { g.font = '122px sans-serif'; g.globalAlpha = 0.28; g.fillStyle = '#000'; g.fillText(CELL[k][1], 128, 143); g.globalAlpha = 1; g.fillText(CELL[k][1], 128, 137); }
        const s = g.createLinearGradient(0, 16, 0, 96); s.addColorStop(0, '#ffffff70'); s.addColorStop(1, '#ffffff00'); g.fillStyle = s; g.beginPath(); g.ellipse(128, 62, 82, 40, 0, 0, 7); g.fill();
      })) }); const im = many(topG.clone(), m, l.map(n => o => { o.position.set(n.x, top(n) + 0.095, n.z); o.rotation.x = -Math.PI / 2; })); im.castShadow = false;
    });

    /* --- palmiers, rochers, buissons --- */
    const free = (x, z, m) => N.every(n => Math.hypot(n.x - x, n.z - z) > m) && Math.hypot(x - V.x, z - V.z) > V.r + 0.7;
    // jamais de palmier juste devant une case : il cacherait le pion
    const far = M.id === 'ile' ? [1.7, 3.6] : [2, 4.4], clear = (x, z) => N.every(n => !(Math.abs(n.x - x) < far[0] && z > n.z && z - n.z < far[1]));
    const palms = [], rocks = [], bush = [], bx0 = M.box.x0 - 5, bw = M.box.x1 - M.box.x0 + 10, bz0 = M.box.z0 - 4, bh = M.box.z1 - M.box.z0 + 8, wet0 = N.filter(n => n.zone === 'bateau'), dry = (x, z) => wet0.every(n => Math.hypot(n.x - x, n.z - z) > 1.9);
    const homes = [], front = (x, z, w, d) => N.every(n => !(Math.abs(n.x - x) < w && z > n.z && z - n.z < d));
    for (let k = 0; k < 4000 && homes.length < 4; k++) { const x = bx0 + rnd() * bw, z = bz0 + rnd() * bh; if (inIsle(x, z, 1.9) && free(x, z, 2.35) && dry(x, z) && front(x, z, 2, 4.2) && !(Math.abs(x - V.x) < 5 && z > V.z && z < V.z + V.r + 3.6) && homes.every(q => Math.hypot(q.x - x, q.z - z) > 6)) homes.push({ x, z, h: 1, a: (rnd() - 0.5) * 0.7 }); }
    const tall = M.id === 'ile' ? 0 : 1;      // sur les autres plateaux, pas d'arbre juste devant le relief non plus
    for (let k = 0; k < 3600 && palms.length < 40; k++) { const x = bx0 + rnd() * bw, z = bz0 + rnd() * bh; if (inIsle(x, z, 0.9) && free(x, z, 1.55) && dry(x, z) && homes.every(q => Math.hypot(q.x - x, q.z - z) > 2.1 && !(Math.abs(q.x - x) < 1.4 && z > q.z && z - q.z < 3)) && clear(x, z) && !(tall && Math.abs(x - V.x) < 4.5 && z > V.z && z < V.z + V.r + 3.4) && palms.every(q => Math.hypot(q.x - x, q.z - z) > (z < -6 && x < 2 ? 1.25 : 2.6)) && (tall || z < 9 || Math.abs(x) > 6)) palms.push({ x, z, h: 1.7 + rnd() * 1.1, a: rnd() * 7 }); }
    for (let k = 0; k < 900 && bush.length < 34; k++) { const x = bx0 + rnd() * bw, z = bz0 + rnd() * bh; if (inIsle(x, z, 3.2) && free(x, z, 1.3) && homes.every(q => Math.hypot(q.x - x, q.z - z) > 1.9)) bush.push({ x, z, s: 0.25 + rnd() * 0.35 }); }
    for (let k = 0; k < 24; k++) { const a = rnd() * Math.PI * 2, r = shore(a) + 0.6 + rnd() * 1.6; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (free(x, z, 1.8)) rocks.push({ x, z, s: 0.3 + rnd() * 0.5 }); }
    // une série de pièces du même objet, posée à chaque emplacement (y et taille relatifs)
    const plant = (list, geo, mat, y, k, fx) => many(geo, mat, list.map((p, i) => o => { o.position.set(p.x, y * p.h, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(p.h * (k || 1)); if (fx) fx(o, p, i); }));
    const third = q => palms.filter((_, i) => i % 3 === q), COLS = [0xff5fa8, 0x35c9f0, 0xffd447];
    if (th.tree === 'palm') {
      many(cy(0.09, 0.16, 1, 7), std(0xa9743f), palms.map(p => o => { o.position.set(p.x, p.h / 2, p.z); o.rotation.set(0.08, p.a, 0.06); o.scale.y = p.h; }));
      const leaf = new T.SphereGeometry(0.5, 8, 5); leaf.scale(1.7, 0.13, 0.5); leaf.translate(0.72, 0, 0);
      many(leaf, std(0x2f9e44, { flatShading: true }), palms.flatMap(p => [0, 1, 2, 3, 4, 5].map(k => o => { o.position.set(p.x, p.h, p.z); o.rotation.order = 'YXZ'; o.rotation.set(0, p.a + k * Math.PI / 3, -0.38); })));
      many(new T.SphereGeometry(0.13, 8, 6), std(0x6d4020), palms.flatMap(p => [0, 2].map(k => o => o.position.set(p.x + Math.cos(p.a + k) * 0.16, p.h - 0.12, p.z + Math.sin(p.a + k) * 0.16))));
    } else if (th.tree === 'sapin') {
      const cone = (a, b) => new T.ConeGeometry(a, b, 9); plant(palms, cy(0.1, 0.13, 0.4, 7), std(0x6d4a30), 0.15);
      [[0.52, 0.62, 0.52, 0x2c7a5a], [0.42, 0.55, 0.84, 0x35906a], [0.3, 0.5, 1.14, 0x3fa479]].forEach(([a, b, y, c]) => { plant(palms, cone(a, b), std(c, { flatShading: true }), y); plant(palms, cone(a * 0.72, b * 0.5), std(0xffffff), y + b * 0.29); });
      // bonshommes de neige
      const men = []; for (let k = 0; k < 900 && men.length < 6; k++) { const x = bx0 + rnd() * bw, z = bz0 + rnd() * bh; if (inIsle(x, z, 2) && free(x, z, 1.7) && dry(x, z) && clear(x, z) && palms.concat(men).every(q => Math.hypot(q.x - x, q.z - z) > 1.7)) men.push({ x, z, h: 1, a: rnd() - 0.5 }); }
      const wh = std(0xffffff), bk = std(0x23233a), ball = q => new T.SphereGeometry(q, 14, 10); plant(men, ball(0.46), wh, 0.4); plant(men, ball(0.32), wh, 1.02); plant(men, ball(0.23), wh, 1.48); plant(men, cy(0.17, 0.17, 0.26, 14), bk, 1.8); plant(men, cy(0.3, 0.3, 0.05, 14), bk, 1.68);
      const nose = new T.ConeGeometry(0.06, 0.34, 8); nose.rotateX(Math.PI / 2); nose.translate(0, 0, 0.32); plant(men, nose, std(0xff8a3d), 1.48); const eye = new T.SphereGeometry(0.035, 6, 5); [-0.08, 0.08].forEach(d => { const e = eye.clone(); e.translate(d, 0.07, 0.21); plant(men, e, bk, 1.48); });
    } else if (th.tree === 'sucette') {
      // sucettes à spirale, cannes de sucre et cupcakes
      palms.forEach(p => { p.h *= 0.85; }); const L = palms.filter((_, i) => i % 5 < 3), C = palms.filter((_, i) => i % 5 === 3), K = palms.filter((_, i) => i % 5 === 4), disc = cy(0.5, 0.5, 0.17, 26); disc.rotateX(Math.PI / 2); plant(L, cy(0.05, 0.05, 1, 8), std(0xffffff), 0.5);
      COLS.concat(0x8fe07a).forEach((c, q) => { const tx = keep(canvasTex(128, 128, g => { g.fillStyle = hex(c); g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 11; g.beginPath(); for (let a = 0; a < 19; a += 0.15) { const w = a * 3.3; g.lineTo(64 + Math.cos(a) * w, 64 + Math.sin(a) * w); } g.stroke(); })), l = L.filter((_, i) => i % 4 === q); plant(l, disc.clone(), std(0xffffff, { map: tx, roughness: 0.35 }), 1.35, 1, (o, p) => { o.rotation.y = (p.a % 1) - 0.5; }); });
      const st = keep(canvasTex(16, 64, g => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#fff' : '#e5383b'; g.fillRect(0, k * 8, 16, 8); } })), sm = std(0xffffff, { map: st, roughness: 0.35 }), hook = new T.TorusGeometry(0.22, 0.09, 8, 14, Math.PI); plant(C, cy(0.09, 0.09, 1.1, 10), sm, 0.55); hook.translate(0.22, 0, 0); plant(C, hook, std(0xe5383b, { roughness: 0.35 }), 1.1);
      plant(K, cy(0.42, 0.3, 0.42, 14), std(0xd98f4e, { flatShading: true }), 0.21); [[0.44, 0.52, 0xffb3d6], [0.32, 0.76, 0xffd3e8], [0.18, 0.97, 0xffeaf4]].forEach(([a, y, c]) => plant(K, new T.SphereGeometry(a, 14, 10), std(c), y, 1, o => { o.scale.y *= 0.62; })); plant(K, new T.SphereGeometry(0.09, 10, 8), std(0xe5383b, { roughness: 0.3 }), 1.13);
    } else {
      // champignons lumineux et cristaux
      palms.forEach(p => { p.h *= 0.66; }); const S = palms.filter((_, i) => i % 3 < 2), X = third(2), cap = new T.SphereGeometry(0.55, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.8, 1); plant(S, cy(0.1, 0.17, 0.95, 10), std(0xe9e4ff), 0.47);
      [[0x35e0d0, 0x0fa89a], [0xff6ad5, 0xb02a88], [0xffb347, 0xb86a00]].forEach(([c, e], q) => plant(S.filter((_, i) => i % 3 === q), cap.clone(), std(c, { emissive: e, emissiveIntensity: 0.55 }), 0.86)); plant(S, new T.TorusGeometry(0.5, 0.06, 8, 20).rotateX(Math.PI / 2), std(0xffffff, { emissive: 0x8888aa }), 0.87);
      [0, 1, 2].forEach(q => { const g = new T.ConeGeometry(0.17 - q * 0.03, 1.1 - q * 0.25, 5); g.translate(0, 0.5 - q * 0.1, 0); g.rotateZ([0, 0.45, -0.5][q]); plant(X, g, std([0x8f7bff, 0x5fd4ff, 0xc58bff][q], { emissive: [0x3a22c0, 0x0f6fa0, 0x6a22b0][q], emissiveIntensity: 0.6, flatShading: true, roughness: 0.3 }), 0); });
    }
    th.bush.forEach((c, q) => many(th.tree === 'sucette' ? new T.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2) : new T.IcosahedronGeometry(1, 1), std(c, th.tree === 'champi' ? { emissive: c, emissiveIntensity: 0.25, flatShading: true } : { flatShading: th.tree !== 'sucette', roughness: th.tree === 'sucette' ? 0.35 : 0.8 }), bush.filter((_, i) => i % th.bush.length === q).map(b => o => { o.position.set(b.x, 0.1 + (th.tree === 'sucette' ? 0 : b.s * 0.5), b.z); o.scale.setScalar(b.s); })));
    many(new T.DodecahedronGeometry(1, 0), std(th.cliff, { flatShading: true }), rocks.map(b => o => { o.position.set(b.x, -0.45, b.z); o.scale.setScalar(b.s); o.rotation.set(b.x, b.z, 0); }));

    /* --- maisons et petits détails, propres au plateau --- */
    const B3 = S3.ball, L3 = S3.lite, C3 = S3.cone, Y3 = S3.cyl, X3 = S3.box, R3 = S3.ring, half = new T.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI / 2), four = new T.ConeGeometry(1, 1, 4); four.rotateY(Math.PI / 4);
    const HOME = {
      palm: () => [[Y3, 0x8a5a2b, 0, 0.12, 0, null, [1.2, 0.24, 1.2]], [Y3, 0xe0bd84, 0, 0.7, 0, null, [0.95, 1, 0.95]], ...[0, 1, 2, 3, 4, 5].map(k => [Y3, 0xa9743f, Math.cos(k * 1.047 + 0.5) * 0.96, 0.7, Math.sin(k * 1.047 + 0.5) * 0.96, null, [0.07, 1, 0.07]]), [C3, 0xc98f33, 0, 1.6, 0, null, [1.5, 0.9, 1.5]], [C3, 0xe2b04f, 0, 1.95, 0, null, [1.1, 0.8, 1.1]], [C3, 0xf0c566, 0, 2.3, 0, null, [0.62, 0.62, 0.62]], [X3, 0x5c3a1e, 0, 0.62, 0.93, null, [0.52, 0.82, 0.1]], [L3, 0xffd447, 0.16, 0.6, 1, null, 0.045], [X3, 0x5fd0ff, 0.62, 0.85, 0.72, [0, 0.72, 0], [0.32, 0.3, 0.08]]],
      sapin: () => [[half, 0xeaf6ff, 0, 0, 0, null, [1.25, 1.15, 1.25]], ...[0.32, 0.64, 0.92].map(y => { const q = 1.25 * Math.sqrt(1 - (y / 1.15) ** 2); return [R3, 0xb5d6ec, 0, y, 0, [Math.PI / 2, 0, 0], [q, q, 0.09]]; }), [Y3, 0xdceefa, 0, 0.26, 1.18, [Math.PI / 2, 0, 0], [0.55, 0.62, 0.55]], [Y3, 0x24304f, 0, 0.24, 1.47, [Math.PI / 2, 0, 0], [0.38, 0.08, 0.38]], [Y3, 0x9c6538, 1.5, 0.35, 0.7, null, [0.05, 0.9, 0.05]], [X3, 0xe5383b, 1.72, 0.65, 0.7, null, [0.42, 0.24, 0.03]]],
      sucette: () => [[X3, 0xc27a3e, 0, 0.6, 0, null, [1.7, 1.2, 1.4]], [four, 0xfff6ea, 0, 1.65, 0, null, [1.5, 1, 1.35]], [four, 0xff8fc4, 0, 1.78, 0, null, [1.25, 0.95, 1.1]], ...[-1, 1].flatMap(q => [[X3, 0xfff6ea, q * 0.85, 0.6, 0.7, null, [0.12, 1.2, 0.12]], [X3, 0xfff6ea, q * 0.52, 0.72, 0.71, null, [0.38, 0.38, 0.04]], [X3, 0x7fdcff, q * 0.52, 0.72, 0.73, null, [0.28, 0.28, 0.04]]]), ...[-0.8, -0.4, 0, 0.4, 0.8].map((x, k) => [L3, [0xe5383b, 0xffd447, 0x59d66b, 0x35c9f0, 0xb79bff][k], x, 1.2, 0.78, null, 0.11]), [Y3, 0x6b3f2a, 0, 0.42, 0.71, [Math.PI / 2, 0, 0], [0.27, 0.06, 0.45]], [L3, 0xe5383b, 0, 2.2, 0, null, 0.15]],
      champi: () => [[Y3, 0x8b94b5, 0, 0.12, 0, null, [1.35, 0.24, 1.35]], [half, 0xe9edf8, 0, 0.22, 0, null, [1.15, 1.05, 1.15]], [R3, 0x7b5cff, 0, 0.3, 0, [Math.PI / 2, 0, 0], [1.14, 1.14, 0.3]], ...[-0.7, 0, 0.7].map(a => [L3, 0x7ff0ff, Math.sin(a) * 0.98, 0.72, Math.cos(a) * 0.98, null, [0.2, 0.2, 0.1]]), [Y3, 0x8b94b5, 0, 1.55, 0, null, [0.04, 0.7, 0.04]], [L3, 0xff5a6a, 0, 1.92, 0, null, 0.1], [X3, 0x2f6fd6, 1.55, 0.75, 0, [0.6, 0, 0], [0.95, 0.05, 0.6]], [Y3, 0x8b94b5, 1.55, 0.35, 0, null, [0.05, 0.7, 0.05]]],
    };
    many(weld(HOME[th.tree]()), VM, homes.map(p => o => { o.position.set(p.x, 0.05, p.z); o.rotation.y = p.a; o.scale.setScalar(M.id === 'ile' ? 0.95 : 1); }));
    const spots = (n, lo, hi, m) => { const l = []; for (let k = 0; k < n * 25 && l.length < n; k++) { const x = bx0 + rnd() * bw, z = bz0 + rnd() * bh; if (inIsle(x, z, lo) && !inIsle(x, z, hi) && free(x, z, m) && homes.every(q => Math.hypot(q.x - x, q.z - z) > 1.7)) l.push({ x, z, a: rnd() * 6.3, s: 0.75 + rnd() * 0.6 }); } return l; };
    const sow = (parts, l, y) => { if (l.length) many(weld(parts), VM, l.map(p => o => { o.position.set(p.x, y || 0.08, p.z); o.rotation.y = p.a; o.scale.setScalar(p.s); })).castShadow = false; };
    const flower = c => [[Y3, 0x3f9d4a, 0, 0.12, 0, null, [0.018, 0.24, 0.018]], ...[0, 1, 2, 3, 4].map(k => [L3, c, Math.cos(k * 1.257) * 0.075, 0.26, Math.sin(k * 1.257) * 0.075, null, [0.06, 0.03, 0.06]]), [L3, 0xffd447, 0, 0.28, 0, null, 0.045]];
    if (th.tree === 'palm') {
      sow([-0.5, -0.2, 0.1, 0.4].map((a, k) => [C3, k % 2 ? 0x4fae3d : 0x6cc850, a * 0.18, 0.14, (k % 2) * 0.06, [0, 0, -a], [0.035, 0.3 - Math.abs(a) * 0.12, 0.035]]), spots(170, 3.6, 99, 1.15)); [0xff5d8f, 0xffffff, 0xffb82e, 0x9b6bff].forEach(c => sow(flower(c), spots(16, 3.6, 99, 1.25)));
      sow(Array.from({ length: 5 }, (_, k) => [L3, 0xff7a4d, Math.cos(k * 1.257) * 0.13, 0.02, Math.sin(k * 1.257) * 0.13, [0, -k * 1.257, 0], [0.14, 0.04, 0.05]]), spots(9, 0.5, 2.8, 1.3), 0.05); sow([[L3, 0xfff0e0, 0, 0.04, 0, null, [0.13, 0.07, 0.1]], [L3, 0xf5b8a0, 0.05, 0.06, 0, null, [0.07, 0.05, 0.07]]], spots(14, 0.5, 2.8, 1.2), 0.05);
    } else if (th.tree === 'sapin') {
      sow([[half, 0xffffff, 0, 0, 0, null, [0.42, 0.16, 0.34]], [half, 0xf0f8ff, 0.28, 0, 0.1, null, [0.24, 0.1, 0.2]]], spots(46, 0.8, 99, 1.45), 0.06); sow([[C3, 0x9fe4ff, 0, 0.16, 0, null, [0.07, 0.36, 0.07]], [C3, 0xc9f2ff, 0.09, 0.1, 0, [0, 0, -0.5], [0.05, 0.24, 0.05]], [C3, 0x7fd4f7, -0.08, 0.1, 0.03, [0, 0, 0.5], [0.05, 0.22, 0.05]]], spots(30, 0.6, 99, 1.25)); sow([[Y3, 0x7a5030, 0, 0.1, 0, [0, 0, Math.PI / 2], [0.1, 0.5, 0.1]], [L3, 0xffffff, 0, 0.19, 0, null, [0.22, 0.05, 0.09]]], spots(10, 1, 99, 1.5));
    } else if (th.tree === 'sucette') {
      [[0xe5383b, 0xffffff], [0x35c9f0, 0xffd447], [0x59d66b, 0xffffff], [0x9b6bff, 0xffb3d6]].forEach(([a, b]) => sow([[L3, a, 0, 0.11, 0, null, [0.13, 0.12, 0.12]], [R3, b, 0, 0.11, 0, [0, Math.PI / 2, 0], [0.11, 0.11, 0.12]], [C3, a, 0.2, 0.11, 0, [0, 0, Math.PI / 2], [0.1, 0.14, 0.1]], [C3, a, -0.2, 0.11, 0, [0, 0, -Math.PI / 2], [0.1, 0.14, 0.1]]], spots(13, 0.7, 99, 1.25)));
      sow([[Y3, 0xd99a55, 0, 0.05, 0, null, [0.24, 0.09, 0.24]], ...[[0.1, 0.05], [-0.08, 0.1], [0, -0.12], [-0.12, -0.06]].map(([x, z]) => [L3, 0x5a3420, x, 0.1, z, null, 0.04])], spots(16, 0.7, 99, 1.3), 0.06); sow([[L3, 0xffffff, 0, 0.1, 0, null, [0.14, 0.13, 0.14]], [L3, 0xffd3e8, 0.17, 0.09, 0.04, null, [0.12, 0.11, 0.12]]], spots(20, 0.7, 99, 1.25), 0.05);
    } else {
      sow([[new T.DodecahedronGeometry(1, 0), 0x9d95c9, 0, 0.08, 0, null, [0.17, 0.12, 0.15]], [new T.DodecahedronGeometry(1, 0), 0x837ab5, 0.2, 0.05, 0.08, null, [0.09, 0.07, 0.09]]], spots(50, 0.6, 99, 1.25)); [0x5ff0ff, 0xffd447, 0xff8fe0].forEach(c => sow([[Y3, 0xd9d2ff, 0, 0.1, 0, null, [0.02, 0.2, 0.02]], [L3, c, 0, 0.24, 0, null, 0.065], [Y3, 0xd9d2ff, 0.1, 0.07, 0.03, null, [0.015, 0.14, 0.015]], [L3, c, 0.1, 0.16, 0.03, null, 0.045]], spots(20, 0.8, 99, 1.2)));
      sow([[Y3, 0xe9edf8, 0, 0.6, 0, null, [0.03, 1.2, 0.03]], [X3, 0xffb703, 0.32, 1, 0, null, [0.6, 0.36, 0.03]], [L3, 0xffffff, 0, 1.22, 0, null, 0.06]], spots(3, 2, 99, 1.6));
    }

    /* --- nuages au large, ombres qui passent, bêtes qui volent --- */
    const clouds = [], shades = [], flyers = [];
    if (!th.stars) {
      const cw = th.tree === 'sucette' ? [0xffd3e8, 0xffeaf4] : [0xffffff, 0xf0f7ff], cg = keep(weld([[B3, cw[0], 0, 0, 0, null, [1.5, 0.85, 1.05]], [B3, cw[1], 1.3, -0.15, 0.1, null, [1.05, 0.62, 0.85]], [B3, cw[1], -1.35, -0.12, 0.05, null, [1.1, 0.66, 0.85]], [B3, cw[0], 0.5, 0.45, -0.1, null, [0.9, 0.7, 0.75]], [B3, cw[0], -0.55, 0.35, 0, null, [0.8, 0.6, 0.7]]])), cm = std(0xffffff, { vertexColors: true, roughness: 1, emissive: 0xffffff, emissiveIntensity: 0.18 });
      const far = Math.max(M.view.w, M.view.h) + 9; for (let k = 0; k < 9; k++) { const o = mesh(cg, cm, 0, 0, 0); o.castShadow = o.receiveShadow = false; o.scale.setScalar(1.1 + rnd() * 1.3); o.userData = { a: k / 9 * TAU + rnd() * 0.4, r: far + rnd() * 9, y: 0.6 + rnd() * 1.6 }; clouds.push(o); }
      const sm = keep(new T.MeshBasicMaterial({ map: puffTex, color: 0x24406a, transparent: true, opacity: 0.2, depthWrite: false })), sg = keep(new T.PlaneGeometry(1, 1)); for (let k = 0; k < 3; k++) { const o = mesh(sg, sm, 0, 0.36, 0); o.rotation.x = -Math.PI / 2; o.castShadow = o.receiveShadow = false; o.scale.set(13 + k * 3, 9 + k, 1); o.userData = { k: k / 3, z: (k - 1) * 7 }; shades.push(o); }
    }
    {
      const bird = th.tree === 'palm' || th.tree === 'sapin', cs = bird ? [0xffffff] : th.dark ? [0x5ff0ff, 0xff8fe0] : [0xff8a3d, 0x7b5cff, 0x35c9f0], wg = keep(new T.CircleGeometry(1, bird ? 9 : 14));
      for (let k = 0; k < (bird ? 6 : 10); k++) {
        const g = new T.Group(), c = cs[k % cs.length], m = std(c, { side: T.DoubleSide, emissive: th.dark ? c : 0, emissiveIntensity: th.dark ? 0.6 : 0 }), b = mesh(L3, bird ? std(0xf4f6fa) : std(0x2b2d42), 0, 0, 0, g); b.scale.set(...(bird ? [0.1, 0.09, 0.26] : [0.035, 0.035, 0.13]));
        if (bird) { const k2 = mesh(C3, std(0xffa62e), 0, 0, 0.3, g); k2.rotation.x = Math.PI / 2; k2.scale.set(0.035, 0.12, 0.035); }
        const w = [-1, 1].map(q => { const h = new T.Group(), o = mesh(wg, m, q * (bird ? 0.3 : 0.13), 0, 0, h); o.rotation.x = -Math.PI / 2; o.scale.set(bird ? 0.36 : 0.13, bird ? 0.1 : 0.17, 1); o.castShadow = false; g.add(h); return h; });
        const n = N[Math.floor(rnd() * N.length)]; g.userData = { x: n.x, z: n.z, r: bird ? 3.5 + rnd() * 5 : 0.8 + rnd() * 1.6, y: bird ? 3 + rnd() * 1.6 : 0.9 + rnd() * 0.8, v: (bird ? 0.35 : 0.8) * (0.8 + rnd() * 0.5) * (k % 2 ? 1 : -1), p: rnd() * 6, w, f: bird ? 7 : 17 }; scene.add(g); flyers.push(g);
      }
    }

    /* --- ciel : flocons, ou planètes et étoiles --- */
    let flakes = null, orbs = null;
    if (th.snow) {
      const n = 460, p = new Float32Array(n * 3); for (let k = 0; k < n; k++) { p[k * 3] = (rnd() - 0.5) * 34; p[k * 3 + 1] = rnd() * 16; p[k * 3 + 2] = (rnd() - 0.5) * 34; }
      const g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(p, 3)); flakes = new T.Points(g, keep(new T.PointsMaterial({ color: 0xffffff, size: 0.34, transparent: true, opacity: 0.9, map: puffTex, depthWrite: false }))); flakes.frustumCulled = false; scene.add(flakes);
    }
    if (th.stars) {
      orbs = new T.Group(); scene.add(orbs); const B = th.view || M.box;
      [[B.x0 - 11, -3, B.z0 - 9, 4.2, 0xff8a5c, 1], [B.x1 + 9, -4, B.z0 - 12, 2.8, 0x5fb8ff, 0], [B.x1 + 8, -3, B.z1 + 9, 1.9, 0xffd447, 0], [B.x0 - 9, -4, B.z1 + 7, 2.6, 0x7ee0a1, 1]].forEach(([x, y, z, q, c, w]) => {
        const tx = keep(canvasTex(64, 64, g => { g.fillStyle = hex(c); g.fillRect(0, 0, 64, 64); g.fillStyle = '#ffffff44'; [[8, 6], [24, 9], [44, 5]].forEach(([yy, hh]) => g.fillRect(0, yy, 64, hh)); })), o = mesh(keep(new T.SphereGeometry(q, 26, 18)), std(0xffffff, { map: tx }), x, y, z, orbs); o.castShadow = false; o.rotation.z = 0.4;
        if (w) { const k = mesh(keep(new T.RingGeometry(q * 1.35, q * 1.9, 40)), std(0xffe9c4, { side: T.DoubleSide, transparent: true, opacity: 0.75 }), x, y, z, orbs); k.rotation.set(-1.2, 0.35, 0); k.castShadow = false; }
      });
    }

    /* --- boutiques --- */
    const awn = std(0xffffff, { map: keep(canvasTex(128, 16, g => { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#ffffff' : th.awn; g.fillRect(k * 16, 0, 16, 16); } })) }), counter = std(0xb5793f), sb = keep(box());
    const keepers = []; let nShop = 0;
    N.filter(n => n.t === 's').forEach(n => {
      const L = Math.hypot(n.x, n.z), g = new T.Group(); let px = n.x - n.x / L * 2.1, pz = n.z - n.z / L * 2.1;
      // autres plateaux : la boutique se met là où elle ne cache aucune case
      if (M.id !== 'ile') { let best = -1e9; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = n.x + Math.cos(a) * 2.2, z = n.z + Math.sin(a) * 2.2; let q = inIsle(x, z, 1) ? 0 : -3; N.forEach(o => { q -= Math.max(0, 2 - Math.hypot(o.x - x, o.z - z)) * 3; if (Math.abs(o.x - x) < 1.4 && z > o.z && z - o.z < 3) q -= 2; }); if (Math.hypot(x - V.x, z - V.z) < V.r + 0.9) q -= 4; palms.forEach(o => { if (Math.hypot(o.x - x, o.z - z) < 1.2) q -= 0.5; }); if (q > best) { best = q; px = x; pz = z; } } }
      g.position.set(px, 0, pz); scene.add(g);
      const part = (m, x, y, z, a, b, c) => { const o = mesh(sb, m, x, y, z, g); o.scale.set(a, b, c); return o; };
      part(counter, 0, 0.4, 0.2, 1.7, 0.8, 0.7); [-0.8, 0.8].forEach(x => part(counter, x, 1.2, -0.45, 0.1, 2.4, 0.1)); part(awn, 0, 2.42, -0.32, 2, 0.1, 1.05).rotation.x = 0.3;
      { const l = ['🦉', '🐨', '🐧', '🐶'].filter(a => !s0.players.some(p => p.avatar === a)), o = mesh(keep(Perso3D.bust(T, l[nShop++ % l.length] || '🦉')), VM, 0, 1.28, -0.16, g); o.scale.setScalar(0.95); keepers.push(o); part(std(0xffffff), 0, 0.82, 0.2, 1.8, 0.07, 0.82); }
      ['🧲', '🎲', '🛡️'].forEach((e, i) => { const sp = new T.Sprite(keep(new T.SpriteMaterial({ map: emojiTex(e) }))); sp.scale.setScalar(0.5); sp.position.set((i - 1) * 0.5, 1.05, 0.35); g.add(sp); });
    });
    const traps = new Map();

    /* --- bateau pirate --- */
    const ship = new T.Group(); ship.position.set(M.ship.x, -0.35, M.ship.z); ship.rotation.y = M.ship.ry; scene.add(ship);
    const wood = std(th.hull), dark = std(th.deck), sail = std(0xffffff, { side: T.DoubleSide, map: keep(canvasTex(128, 16, g => { for (let k = 0; k < 8; k++) { g.fillStyle = th.sail[k % th.sail.length]; g.fillRect(k * 16, 0, 16, 16); } })) });
    if (th.stars) {   // fusée posée sur sa plateforme
      const pts = [[0, 5.2], [0.35, 4.7], [0.75, 3.8], [0.98, 2.6], [0.95, 1.4], [0.7, 0.6]].map(([x, y]) => new T.Vector2(x, y)).reverse(), lat = mesh(keep(new T.LatheGeometry(pts, 24)), std(0xf2f4fb, { roughness: 0.4, side: T.DoubleSide }), 0, 0.35, 0, ship); lat.castShadow = true;
      mesh(keep(new T.ConeGeometry(0.62, 1.15, 24)), dark, 0, 5.05, 0, ship); mesh(keep(cy(0.72, 0.5, 0.5, 20)), std(0x4a4f6a), 0, 0.75, 0, ship); mesh(keep(cy(2.1, 2.3, 0.4, 32)), std(0x7d88ad), 0, 0.15, 0, ship);
      const fin = new T.Shape(); fin.moveTo(0, 0); fin.lineTo(0.95, -0.75); fin.lineTo(0.95, 0.1); fin.lineTo(0, 1.4); const fg = keep(new T.ExtrudeGeometry(fin, { depth: 0.12, bevelEnabled: false })); [0, 1, 2].forEach(k => { const h = new T.Group(); h.rotation.y = k / 3 * Math.PI * 2 + 0.5; ship.add(h); mesh(fg, dark, 0.78, 1.25, -0.06, h); });
      const wd = mesh(keep(new T.TorusGeometry(0.34, 0.09, 10, 22)), dark, 0, 3.4, 0.86, ship), gl = mesh(keep(new T.CircleGeometry(0.33, 20)), std(0x7ff0ff, { emissive: 0x2288aa }), 0, 3.4, 0.9, ship); wd.rotation.x = gl.rotation.x = -0.12;
    } else {
    const hs = new T.Shape(); hs.moveTo(-1.1, -2.6); hs.lineTo(1.1, -2.6); hs.quadraticCurveTo(1.5, 0.8, 0, 3.2); hs.quadraticCurveTo(-1.5, 0.8, -1.1, -2.6);
    const hull = mesh(keep(new T.ExtrudeGeometry(hs, { depth: 1.05, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.1, bevelSegments: 1 })), wood, 0, 0, 0, ship); hull.rotation.x = -Math.PI / 2;
    const bx = keep(box()); const bxm = (m, x, y, z, a, b, c) => { const o = mesh(bx, m, x, y, z, ship); o.scale.set(a, b, c); return o; };
    bxm(dark, 0, 1.55, 2.1, 2.2, 0.9, 1.1); bxm(wood, 0, 2.05, 2.1, 2.4, 0.12, 1.3);
    [[0.6, 3.9], [-1.1, 3.2]].forEach(([z, h]) => {
      const m = mesh(keep(cy(0.08, 0.1, h, 8)), dark, 0, 1.1 + h / 2, z, ship); m.castShadow = true;
      const g = keep(new T.PlaneGeometry(2.3, h * 0.55, 6, 4)), pa = g.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, -0.35 * (1 - Math.pow(pa.getX(i) / 1.15, 2))); g.computeVertexNormals();
      mesh(g, sail, 0, 1.1 + h * 0.6, z, ship);
    });
    }
    const skull = new T.Sprite(keep(new T.SpriteMaterial({ map: emojiTex(th.flag) }))); skull.position.set(0, th.stars ? 6.4 : 5.5, th.stars ? 0 : 0.6); skull.scale.setScalar(1); ship.add(skull);

    /* --- étoile --- */
    const ss = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.36 : 0.78; ss[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const star = new T.Group(); scene.add(star);
    const starM = mesh(keep(new T.ExtrudeGeometry(ss, { depth: 0.18, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 })), std(0xffd60a, { emissive: 0xffa200, emissiveIntensity: 0.45, metalness: 0.25, roughness: 0.3 }), 0, 1.7, 0, star); starM.geometry.translate(0, 0, -0.09);
    const beam = mesh(keep(new T.CylinderGeometry(0.75, 0.75, 9, 20, 1, true)), keep(new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false })), 0, 4.6, 0, star); beam.castShadow = beam.receiveShadow = false;
    const glit = [0, 1, 2, 3, 4].map(k => { const o = new T.Sprite(keep(new T.SpriteMaterial({ map: emojiTex('✨'), transparent: true, depthWrite: false }))); star.add(o); return o; });

    /* --- pions --- */
    const pawns = s0.players.map((pl, p) => {
      const H = Perso3D.make(T, pl.avatar, pl.color), g = new T.Group(); H.g.scale.setScalar(0.93); g.add(H.g);
      const sh = mesh(keep(new T.CircleGeometry(0.4, 20)), keep(new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false })), 0, 0.02, 0); sh.rotation.x = -Math.PI / 2; sh.castShadow = sh.receiveShadow = false;
      const bd = new T.Sprite(keep(new T.SpriteMaterial({ transparent: true }))); bd.scale.setScalar(0.6); bd.position.y = 2.45; bd.visible = false; g.add(bd);
      scene.add(g); const at = s0.pl[p].at; return { g, H, sh, bd, bk: '', at, x: N[at].x, z: N[at].z, y: top(N[at]) + 0.1, hop: null, yaw: 0, step: 0, coins: s0.pl[p].coins, stars: s0.pl[p].stars, mood: '', mt: 0 };
    });
    const ringM = keep(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    const ring = mesh(keep(new T.RingGeometry(0.62, 0.78, 28)), ringM, 0, 0, 0); ring.rotation.x = -Math.PI / 2; ring.castShadow = false;
    const arrG = new T.Shape(); arrG.moveTo(-0.22, -0.6); arrG.lineTo(0.22, -0.6); arrG.lineTo(0.22, 0.05); arrG.lineTo(0.55, 0.05); arrG.lineTo(0, 0.75); arrG.lineTo(-0.55, 0.05); arrG.lineTo(-0.22, 0.05);
    const arrW = std(0xffffff), arrows = [0, 1].map(k => { const h = new T.Group(), w = mesh(keep(new T.ExtrudeGeometry(arrG, { depth: 0.1, bevelEnabled: true, bevelSize: 0.13, bevelThickness: 0.02, bevelSegments: 1 })), arrW, 0, -0.06, 0, h), m = mesh(keep(new T.ExtrudeGeometry(arrG, { depth: 0.14, bevelEnabled: false })), std(k ? 0xff8a3d : 0x35c759, { emissive: k ? 0xff5a00 : 0x0f8a2f, emissiveIntensity: 0.4 }), 0, 0, 0, h); [m, w].forEach(o => { o.rotation.x = -Math.PI / 2; o.rotation.z = Math.PI; }); h.visible = false; scene.add(h); return h; });
    /* --- pièces qui volent --- */
    const coins = []; let gainId = s0.gain ? s0.gain.id : 0, shake = 0;
    const EV = window.__AV_EV({ T, scene, emojiTex, canvasTex, N, V, top, pawns, spit: (...a) => spit(...a), star, ship, th, sound: k => { if (!root._v.demo) Sfx.play(k); } });
    const promo = new T.Sprite(keep(new T.SpriteMaterial({ map: keep(canvasTex(256, 128, g => { g.fillStyle = '#e5383b'; g.beginPath(); g.moveTo(30, 8); g.lineTo(226, 8); g.lineTo(250, 64); g.lineTo(226, 120); g.lineTo(30, 120); g.lineTo(6, 64); g.closePath(); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke(); g.fillStyle = '#fff'; g.font = '900 62px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('−50 %', 128, 68); })), transparent: true }))); promo.scale.set(1.7, 0.85, 1); promo.position.y = 3.2; promo.visible = false; star.add(promo);
    // flèche (ou case) touchée au croisement : la plus proche du doigt
    const pv = new T.Vector3(); const wayAt = (x, y) => {
      const s = root._s; if (s.phase !== 'fork' || s.turn < 0) return -1; const b = renderer.domElement.getBoundingClientRect(), nx = N[s.pl[s.turn].at].next; let w = -1, bd = Math.max(64, b.width * 0.13);
      const near = (p, i) => { pv.copy(p).project(cam); if (pv.z > 1) return; const d = Math.hypot((pv.x + 1) / 2 * b.width + b.left - x, (1 - pv.y) / 2 * b.height + b.top - y); if (d < bd) { bd = d; w = i; } };
      nx.forEach((n, i) => { near(arrows[i].position, i); near(new T.Vector3(N[n].x, top(N[n]), N[n].z), i); }); return w;
    };
    const coinTex = emojiTex('🪙');

    /* --- caméra --- */
    const at = new T.Vector3(N[M.start].x, 0, N[M.start].z), pos = new T.Vector3(0, 30, 34), wAt = new T.Vector3(), wPos = new T.Vector3();
    let portrait = true, asp = 1;
    function resize() {
      const w = host.clientWidth || 300, h = host.clientHeight || 300; renderer.setSize(w, h, false); asp = cam.aspect = w / h; portrait = asp < 1; cam.updateProjectionMatrix();
      renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%';
    }
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null; if (ro) ro.observe(host); resize();
    let last = performance.now(), slow = 0, nf = 0;

    function frame() {
      const s = root._s, now = performance.now(), dt = Math.min(0.1, (now - last) / 1000), t = now / 1000;
      // téléphone lent : on baisse la finesse, puis on coupe les ombres
      if (now - last < 400) { slow += now - last; if (++nf === 50) { if (slow / nf > 38) { if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); renderer.setPixelRatio(ratio); resize(); } else if (sun.castShadow) sun.castShadow = false; } slow = nf = 0; } }
      last = now;
      seaTex.offset.set(t * 0.012, Math.sin(t * 0.3) * 0.05); foam.scale.setScalar(1 + Math.sin(t * 1.2) * 0.012); foam.scale.z = 1; if (foam2) { foam2.scale.setScalar(1 + Math.sin(t * 1.2 - 1) * 0.02); foam2.scale.z = 1; web.offset.set(-t * 0.02, t * 0.013); }
      clouds.forEach(o => { const u = o.userData, a = u.a + t * 0.012; o.position.set(M.view.x + Math.cos(a) * u.r, u.y + Math.sin(t * 0.4 + u.a) * 0.15, M.view.z + Math.sin(a) * u.r); }); shades.forEach(o => { const u = o.userData, k = (u.k + t * 0.018) % 1; o.position.x = M.view.x + (k - 0.5) * 60; o.position.z = M.view.z + u.z; });
      flyers.forEach(g => { const u = g.userData, a = u.p + t * u.v, w = Math.sin(t * u.f + u.p) * (u.f < 10 ? 0.55 : 1); g.position.set(u.x + Math.cos(a) * u.r, u.y + Math.sin(t * 1.3 + u.p) * 0.3, u.z + Math.sin(a) * u.r); g.rotation.y = -a + (u.v > 0 ? 0 : Math.PI); u.w[0].rotation.z = -w; u.w[1].rotation.z = w; });
      keepers.forEach((o, i) => { o.rotation.set(Math.sin(t * 1.7 + i) * 0.06, Math.sin(t * 0.8 + i * 2) * 0.35, 0); o.position.y = 1.28 + Math.abs(Math.sin(t * 2.2 + i)) * 0.03; });
      glit.forEach((o, k) => { const a = t * 1.5 + k * 1.257, z = (t * 0.7 + k * 0.37) % 1; o.position.set(Math.cos(a) * 0.95, 1.2 + z * 1.6, Math.sin(a) * 0.95); o.scale.setScalar(0.34 * Math.sin(z * Math.PI)); });
      if (!th.stars) { ship.position.y = -0.35 + Math.sin(t * 1.1) * 0.07; ship.rotation.z = Math.sin(t * 0.9) * 0.035; } else orbs.children.forEach((o, i) => { if (o.geometry.type === 'SphereGeometry') o.rotation.y = t * 0.08 * (i % 2 ? 1 : -1); });
      if (flakes) { const p = flakes.geometry.attributes.position; for (let k = 0; k < p.count; k++) { let y = p.getY(k) - dt * (1.1 + k % 5 * 0.25); if (y < 0) y += 16; p.setY(k, y); p.setX(k, p.getX(k) + Math.sin(t + k) * dt * 0.4); } p.needsUpdate = true; flakes.position.set(at.x, 0, at.z); }
      lavaM.emissiveIntensity = 0.9 + Math.sin(t * 3) * 0.3;
      const E = EV.frame(s, root._v.now(), t); if (E.shake) shake = Math.max(shake, E.shake); if (E.hot) lavaM.emissiveIntensity = 1 + E.hot;
      puffs.forEach(p => { p.userData.k = (p.userData.k + dt * (shake > 0.05 ? 0.6 : 0.13)) % 1; const k = p.userData.k; p.position.set(V.x + Math.sin(k * 5) * 0.4, V.h + 0.3 + k * 4, V.z); p.scale.setScalar(0.9 + k * 2.4); p.material.opacity = (1 - k) * 0.6; });
      // étoile
      const sn = N[s.star]; if (sn) { star.visible = !s.over; star.position.set(sn.x, top(sn) + (E.star || 0), sn.z); star.scale.setScalar(E.grow || 1); beam.visible = !E.star; promo.visible = !!s.sale; } starM.rotation.y = t * 1.8; starM.position.y = 1.9 + Math.sin(t * 2.4) * 0.15; beam.material.opacity = 0.18 + Math.sin(t * 3) * 0.06;
      // pions : saut de case en case, grand vol si on est emporté ailleurs
      pawns.forEach((P, p) => {
        const q = s.pl[p], n = N[q.at], o = slot(s, p), X = n.x + o[0], Z = n.z + o[1], Y = top(n) + 0.1;
        if (P.at !== q.at) { const far = Math.hypot(P.x - X, P.z - Z) > 4; P.hop = { x: P.x, y: P.y, z: P.z, t: now, d: far ? 1100 : A.STEP * 1.02, h: far ? 6 : 0, far };
          if (E.k === 'tortue' && s.ev.path && p === s.ev.p) P.hop = Object.assign(P.hop, { d: 1900, h: 0, path: [P.x, P.y, P.z, ...s.ev.path.flatMap(i => [N[i].x, top(N[i]) + 0.1, N[i].z])] });
          if (E.k === 'seisme') { P.hop.h = 1.6; P.hop.far = true; } P.at = q.at; P.yaw = Math.atan2(X - P.x, Z - P.z); }
        let lift = 0;
        if (P.hop) {
          const k = U.clamp((now - P.hop.t) / P.hop.d, 0, 1), e = P.hop.far || P.hop.path ? k * k * (3 - 2 * k) : k; P.x = P.hop.x + (X - P.hop.x) * e; P.z = P.hop.z + (Z - P.hop.z) * e; P.y = P.hop.y + (Y - P.hop.y) * e; lift = Math.sin(k * Math.PI) * P.hop.h;
          if (P.hop.path) { const L = P.hop.path, m = L.length / 3 - 1, j = Math.min(m - 1, Math.floor(e * m)), f = e * m - j; [P.x, P.y, P.z] = [0, 1, 2].map(o => L[j * 3 + o] + (L[j * 3 + 3 + o] - L[j * 3 + o]) * f); }
          if (k >= 1) P.hop = null;
        } else { const f = Math.min(1, dt * 8); P.x += (X - P.x) * f; P.z += (Z - P.z) * f; P.y += (Y - P.y) * f; }
        const bk = q.skip ? '⏳' : q.slow ? '🐌' : q.items.includes('shield') ? '🛡️' : '';
        if (bk !== P.bk) { P.bk = bk; P.bd.visible = !!bk; if (bk) { P.bd.material.map = emojiTex(bk); P.bd.material.needsUpdate = true; } }
        if (E.lift[p]) lift += E.lift[p];
        // humeur : pièces ou étoile gagnées, pertes (sauf achats)
        if (q.stars > P.stars) { P.mood = 'joy'; P.mt = now + 2600; } else if (q.coins > P.coins) { P.mood = 'joy'; P.mt = now + 1500; } else if (q.coins < P.coins && !['shop', 'star', 'got', 'roll'].includes(s.phase)) { P.mood = 'sad'; P.mt = now + 2200; } P.coins = q.coins; P.stars = q.stars;
        const run = P.hop && !P.hop.far && !P.hop.path, ride = E.k === 'tortue' && p === s.ev.p && (E.lift[p] || 0) > 0.4, my = s.turn === p; let mode = 'idle', x;
        if (ride) mode = 'ride'; else if (P.hop && P.hop.far || lift > 0.6) mode = 'fly'; else if (run) { P.step += dt * 13.5; mode = 'walk'; x = P.step; } else if (s.phase === 'move' && my) { mode = 'walk'; x = P.step; } else if (E.lift[p] || E.tilt[p]) mode = 'dizzy'; else if (P.mt > now) mode = P.mood;
        else if (s.over) mode = s.winners.includes(p) ? 'joy' : 'idle'; else if (my && s.phase === 'dice') { mode = 'throw'; x = 1 - (s.until - root._v.now()) / 1500 * 1.6; x = U.clamp(x + 0.6, 0, 1); } else if (my && s.phase === 'got') mode = 'joy'; else if (my && s.phase === 'poor') mode = 'sad'; else if (my && s.phase === 'roll') mode = 'ready';
        P.H.pose(mode, t, dt, x);
        // il regarde où il va, sinon vers nous
        const dx = X - (P.hop ? P.hop.x : P.x), dz = Z - (P.hop ? P.hop.z : P.z), want = (run || ride) && Math.hypot(dx, dz) > 0.2 ? (P.hop && P.hop.path ? P.yaw + Math.atan2(Math.sin(Math.atan2(P.x - P.px, P.z - P.pz) - P.yaw), Math.cos(Math.atan2(P.x - P.px, P.z - P.pz) - P.yaw)) : Math.atan2(dx, dz)) : mode === 'walk' ? P.yaw : Math.atan2(cam.position.x - P.x, cam.position.z - P.z) + (my ? 0 : (p % 2 ? 0.3 : -0.3)); P.px = P.x; P.pz = P.z;
        P.yaw += Math.atan2(Math.sin(want - P.yaw), Math.cos(want - P.yaw)) * Math.min(1, dt * 11);
        P.lf = lift; P.g.position.set(P.x, P.y + lift, P.z); P.H.g.rotation.set(0, P.yaw + (E.spin[p] || 0), 0); P.g.rotation.set(0, 0, (E.tilt[p] || 0) * 0.6);
        P.sh.position.set(P.x, P.y + 0.015, P.z); P.sh.visible = lift > 0.15 || !sun.castShadow; P.sh.scale.setScalar(Math.max(0.5, 1 - lift * 0.12));
      });
      Object.keys(s.traps).forEach(i => { if (!traps.has(i)) { const sp = new T.Sprite(keep(new T.SpriteMaterial({ map: emojiTex('🪤') }))); sp.scale.setScalar(0.75); sp.position.set(N[i].x, top(N[i]) + 0.5, N[i].z + 0.3); scene.add(sp); traps.set(i, sp); } });
      traps.forEach((sp, i) => { if (s.traps[i] == null) { scene.remove(sp); traps.delete(i); } });
      const aP = pawns[s.turn]; ring.visible = !!aP && !s.over; if (aP) { ring.position.set(aP.x, aP.y + 0.03, aP.z); ringM.color.set(s.players[s.turn].color); const k = 1 + Math.sin(t * 5) * 0.1; ring.scale.set(k, k, 1); }
      const fk = s.phase === 'fork' && s.turn >= 0; arrows.forEach((h, i) => { h.visible = fk; if (!fk) return; const a = N[s.pl[s.turn].at], b = N[a.next[i]], L = Math.hypot(b.x - a.x, b.z - a.z), k = 1.6 + Math.sin(t * 6) * 0.14; h.scale.setScalar(root._hot === i ? 1.75 : 1.45); h.position.set(a.x + (b.x - a.x) / L * k, Math.max(top(a), top(b)) + 0.35, a.z + (b.z - a.z) / L * k); h.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); });
      // pièces gagnées ou perdues
      if (s.gain && s.gain.id !== gainId) { gainId = s.gain.id; const P = pawns[s.gain.p]; for (let i = 0; i < Math.min(8, Math.abs(s.gain.v)); i++) spit(P.x, P.y + 1.3, P.z, s.gain.v > 0 ? '🪙' : '💸', 3); }
      for (let i = coins.length - 1; i >= 0; i--) { const c = coins[i]; c.v.y -= 9 * dt; c.sp.position.addScaledVector(c.v, dt); c.life -= dt; c.sp.material.opacity = Math.min(1, c.life * 2); if (c.life <= 0) { scene.remove(c.sp); c.sp.material.dispose(); coins.splice(i, 1); } }
      // caméra
      const gd = root._gd, gn = gd && gd.at !== 'tout' ? N[gd.at] : null; guide(gn, gd, t, dt);
      const seeAll = root._map || (gd && !gn) || (s.phase === 'show' && !s.back && s.until && root._v.now() < s.until - 2200);
      if (seeAll) {
        const tan = Math.tan(cam.fov * Math.PI / 360), B = M.view, W2 = portrait ? B.h : B.w, H2 = portrait ? B.w : B.h, d = Math.max(W2 / (tan * asp), H2 / tan) * 1.04;
        wAt.set(B.x, 0, B.z); if (portrait) wPos.set(B.x - d * 0.32, d * 0.95, B.z); else wPos.set(B.x, d * 0.9, B.z + d * 0.42);
      } else {
        const shown = s.show >= 0 ? N[s.show] : null, P = aP || pawns[s.over ? s.winners[0] || 0 : 0], z = portrait ? 1.18 : root._v.tv ? 1.12 : 0.95;
        if (shown) wAt.set(shown.x, top(shown) + 1, shown.z); else wAt.set(P.x, P.y + 0.6, P.z);
        wPos.set(wAt.x * 0.94, wAt.y + 9 * z, wAt.z + 9.4 * z);
        // pendant un événement, l'animation choisit ce qu'on regarde
        const c = E.cam; if (c && (E.on || s.show < 0)) { const d = c.d * (portrait ? 1.18 : 0.95); wAt.set(c.x, c.y, c.z); wPos.set(c.x * 0.94, c.y + 8.4 * d * (c.h || 1), c.z + 9.6 * d); }
      }
      if (gd) {   // la bulle occupe le bas : on remonte le sujet
        if (gn) { const z = portrait ? 1.05 : 0.9; wAt.set(gn.x - 0.5, top(gn) + 0.7, gn.z); wPos.set(wAt.x * 0.97, wAt.y + 6.4 * z, wAt.z + 8.2 * z); }
        const low = host.clientHeight < 330 && !portrait, dn = low ? 0 : gn ? (portrait ? 2.6 : 1.1) : portrait ? 0 : 3, dx = low ? (gn ? 3.4 : 13) : !gn && portrait ? -7 : 0; wAt.z += dn; wPos.z += dn; wAt.x += dx; wPos.x += dx;
      }
      const f = 1 - Math.exp(-dt * 3.2); at.lerp(wAt, f); pos.lerp(wPos, f); shake *= Math.exp(-dt * 2.5);
      cam.position.set(pos.x + (Math.random() - 0.5) * shake, pos.y + (Math.random() - 0.5) * shake, pos.z); cam.lookAt(at);
      sun.target.position.copy(at); sun.position.set(at.x - 9, at.y + 20, at.z + 8);
      renderer.render(scene, cam); root._info = renderer.info;
    }
    function spit(x, y, z, e, up) {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: e === '🪙' ? coinTex : emojiTex(e), transparent: true, depthWrite: false })); sp.scale.setScalar(0.6); sp.position.set(x, y, z); scene.add(sp);
      coins.push({ sp, life: 1.3, v: new T.Vector3((Math.random() - 0.5) * 3.4, up + Math.random() * 2.5, (Math.random() - 0.5) * 3.4) });
    }
    // le guide : il attend à côté de la case qu'il explique
    let GP = null;
    function guide(n, gd, t, dt) {
      if (!gd) { if (GP) GP.g.visible = false; return; }
      if (!GP) { const a = AI.guideOf(root._s); GP = Perso3D.make(T, a[0], '#ffcc26'); scene.add(GP.g); GP.k = -9; }
      if (GP.k !== gd.i) { GP.k = gd.i; GP.t = t; } const e = t - GP.t; GP.g.visible = !!n; if (!n) return;
      const x = n.x - 1.25, z = n.z + 0.55, j = Math.max(0, 1 - e / 0.45); GP.g.position.set(x, top(n) - 0.08 + j * j * 5, z); GP.g.scale.setScalar(1.15); GP.g.rotation.set(0, Math.atan2(cam.position.x - x, cam.position.z - z) + 0.12, 0); GP.pose(e < 0.45 ? 'fly' : e < 1.5 ? 'joy' : 'idle', t, dt);
    }
    // portrait du guide pour la cérémonie : dessiné une fois avec le même moteur
    function portraitOf() {
      try {
        const sc = new T.Scene(), c2 = new T.PerspectiveCamera(30, 1, 0.1, 20), H = Perso3D.make(T, AI.guideOf(root._s)[0], '#ffcc26'); sc.background = new T.Color(0x3b2a80); sc.add(new T.HemisphereLight(0xffffff, 0x9a86c8, 2.2)); const l = new T.DirectionalLight(0xffffff, 2); l.position.set(2, 4, 5); sc.add(l, H.g); H.pose('idle', 0.4, 0.016);
        c2.position.set(0.5, 1.75, 3.1); c2.lookAt(0, 1.3, 0); renderer.setPixelRatio(1); renderer.setSize(192, 192, false); renderer.render(sc, c2);
        const cv = document.createElement('canvas'); cv.width = cv.height = 192; cv.getContext('2d').drawImage(renderer.domElement, 0, 0); root._pic = cv.toDataURL('image/png'); H.dispose();
      } catch (e) { console.warn(e); }
      renderer.setPixelRatio(ratio); resize(); renderer.render(scene, cam);
    }
    function dispose() {
      if (GP) GP.dispose(); EV.clear(); pawns.forEach(P => P.H.dispose()); if (ro) ro.disconnect(); coins.forEach(c => c.sp.material.dispose()); trash.forEach(d => { try { d.dispose(); } catch (e) { } });
      sun.shadow.map && sun.shadow.map.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { } renderer.domElement.remove();
    }
    return { frame, dispose, wayAt, portraitOf };
  }

  /* --- secours sans 3D : la carte vue de dessus --- */
  function draw2D(cv, root) {
    const s = root._s, M = MAPS.get(s.map), N = M.N, V = M.vol, th = M.th, shore = M.shore, W = M.view, w = cv.clientWidth, h = cv.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (!w) return;
    if (cv.width !== Math.round(w * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
    const g = cv.getContext('2d'), port = h > w, k = Math.min((port ? w : h) / (2 * W.h), (port ? h : w) / (2 * W.w + 2));
    g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = th.sea; g.fillRect(0, 0, w, h);
    const P = (x, z) => port ? [w / 2 + (z - W.z - 1) * k, h / 2 - (x - W.x + .5) * k] : [w / 2 + (x - W.x + .5) * k, h / 2 + (z - W.z - 1) * k];
    const blob = (off, c) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const a = i / 60 * Math.PI * 2, q = shore(a) + off; g.lineTo(...P(Math.cos(a) * q, Math.sin(a) * q)); } g.fillStyle = c; g.fill(); };
    blob(0, hex(th.sand)); blob(-3.3, hex(th.grass));
    const vp = P(V.x, V.z); g.fillStyle = hex(th.rock); g.beginPath(); g.arc(vp[0], vp[1], V.r * k * 0.8, 0, 7); g.fill();
    const em = (e, p, z) => { g.font = z * k + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(e, p[0], p[1]); };
    em(M.zones.volcan[0], vp, 3); em(M.zones.bateau[0], P(M.ship.x, M.ship.z), 2.4);
    g.strokeStyle = hex(th.path); g.lineWidth = k * 0.45; N.forEach(n => n.next.forEach(j => { g.beginPath(); g.moveTo(...P(n.x, n.z)); g.lineTo(...P(N[j].x, N[j].z)); g.stroke(); }));
    N.forEach(n => { const p = P(n.x, n.z); g.fillStyle = '#fff'; g.beginPath(); g.arc(p[0], p[1], k * 0.92, 0, 7); g.fill(); g.fillStyle = CELL[n.t][0]; g.beginPath(); g.arc(p[0], p[1], k * 0.78, 0, 7); g.fill(); });
    Object.keys(s.traps).forEach(i => em('🪤', P(N[i].x, N[i].z), 1.2));
    const big = root.big || 1;
    if (N[s.star]) em('⭐', P(N[s.star].x, N[s.star].z), 2 * big + Math.sin(performance.now() / 250) * 0.2);
    if (s.phase === 'fork' && s.turn >= 0) { const a = N[s.pl[s.turn].at]; root._w2 = a.next.map((j, i) => { const b = N[j], L = Math.hypot(b.x - a.x, b.z - a.z), q = P(a.x + (b.x - a.x) / L * 2.6, a.z + (b.z - a.z) / L * 2.6), o = P(a.x, a.z), w = Math.atan2(q[1] - o[1], q[0] - o[0]), z = k * (1.5 + Math.sin(performance.now() / 160) * .15); g.save(); g.translate(q[0], q[1]); g.rotate(w); g.beginPath(); g.moveTo(z, 0); g.lineTo(-z * .5, z * .9); g.lineTo(-z * .1, 0); g.lineTo(-z * .5, -z * .9); g.closePath(); g.fillStyle = i ? '#ff8a3d' : '#35c759'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); g.fill(); g.restore(); return q; }); }
    s.pl.forEach((q, p) => { const o = slot(s, p), c = P(N[q.at].x + o[0], N[q.at].z + o[1]); g.fillStyle = s.players[p].color; g.beginPath(); g.arc(c[0], c[1], k * big * (s.turn === p ? 0.95 : 0.75), 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); em(s.players[p].avatar, c, 1.1 * big); });
    // événement : son dessin grossit, tremble et retombe sur l'endroit touché
    if (s.phase === 'event' && s.ev && s.ev.k) { const v = s.ev, x = U.clamp(((root._v ? root._v.now() : Date.now()) - v.at) / v.ms, 0, 1), i = v.k === 'volcan' ? -1 : v.k === 'maree' || v.k === 'soldes' ? v.star : v.from[v.who != null ? v.who : v.p], e = i < 0 ? vp : P(N[i].x, N[i].z), f = 1 - Math.pow(1 - x, 3); em(A.EVENTS[v.k].e, [e[0] + (1 - f) * w * .6, e[1] - (1 - f) * h * .3 + Math.sin(x * 40) * 3], 3 + Math.sin(x * Math.PI) * 5); }
  }

  /* choix des mini-jeux avant la partie : chacun sur son téléphone, ou l'un après l'autre sur un téléphone partagé */
  function voteBox(root, s, v, ov, again) {
    const mine = v.me.filter(i => !s.players[i].bot), me = mine.find(i => !s.vok[i]), my = me == null ? [] : s.votes[me], last = mine[mine.length - 1];
    const n = A.POOL().filter(id => A.weight(s, id)).length, wait = s.players.filter((p, i) => !p.bot && !s.vok[i]);
    const pool = A.POOL().filter(id => A.fits(s, id)), tile = id => {
      const who = s.players.filter((p, i) => s.votes[i].includes(id)), on = my.includes(id);
      return U.h('button.av-vt' + (on ? '.on' : '') + (who.length ? '.any' : ''), { type: 'button', disabled: me == null, 'aria-pressed': String(on), style: { '--gc': GAMES[id].color, '--pc': me == null ? '#ffcc26' : s.players[me].color }, onclick: () => root._v.send(me, { vote: id }) },
        U.h('span', null, GAMES[id].emoji), U.h('small', null, GAMES[id].name), U.h('i.av-vw', null, who.map(p => U.h('em', { style: { '--pc': p.color } }, p.avatar))));
    };
    const clock = U.h('span'), tick = () => { if (!clock.isConnected && root._vt) return clearInterval(root._vt); const l = Math.max(0, Math.ceil((s.until - v.now()) / 1000)); clock.textContent = s.until && l <= 30 ? ' · ⏱️ ' + l + ' s' : ''; };
    ov.append(U.h('div.av-box.av-vote' + (again ? '.still' : ''), null,
      U.h('h2', null, me != null && mine.length > 1 ? s.players[me].avatar + ' À ' + s.players[me].name + ' de choisir' : '🎮 Vos mini-jeux'),
      me != null ? U.h('div.av-lv', null, U.h('b', null, mine.length > 1 ? 'Son niveau' : 'Ton niveau'), U.h('div.av-seg', null, [1, 2, 3].map(l => U.h('button' + (A.lvP(s, me) === l ? '.on' : ''), { type: 'button', 'aria-pressed': String(A.lvP(s, me) === l), onclick: () => root._v.send(me, { lv: l }) }, A.LEVELS[l])))) : null,
      me != null && s.players.some(p => p.bot) ? U.h('div.av-lv.rob', null, U.h('b', null, 'Robots'), U.h('div.av-robs', null, s.players.map((p, i) => p.bot ? U.h('button', { type: 'button', style: { '--pc': p.color }, 'aria-label': 'Niveau de ' + p.name, onclick: () => root._v.send(me, { who: i, lv: A.lvP(s, i) % 3 + 1 }) }, p.avatar + ' ' + p.name, U.h('small', null, A.LEVELS[A.lvP(s, i)])) : null))) : null,
      U.h('p.av-how', null, 'Coche tes jeux préférés : plus un jeu est choisi, plus il a de chances de sortir.'),
      A.FAMS.map((f, k) => {
        const ids = pool.filter(id => (A.MINI[id].fam || 0) === k), all = ids.every(id => my.includes(id)); if (!ids.length) return null;
        return U.h('section.av-vf', null, U.h('div.av-vh', null, U.h('b', null, f), me != null ? U.h('button', { type: 'button', onclick: () => root._v.send(me, { fam: k }) }, all ? 'Aucun' : 'Tous') : null), U.h('div.av-vg', null, ids.map(tile)));
      }),
      U.h('p.av-vn', null, (n ? n + (n > 1 ? ' jeux choisis' : ' jeu choisi') : 'Aucun choix : tous les jeux') + ' · ' + s.rounds + ' à jouer', clock),
      me != null ? U.h('button.btn.big', { onclick: () => root._v.send(me, { vok: 1 }) }, my.length ? (mine.length > 1 && me !== last ? 'Au suivant ›' : 'C\'est bon !') : 'Peu importe')
        : U.h('div', null, U.h('div.av-w8', null, wait.length ? '⏳ On attend ' + wait.map(p => p.name).join(', ') + '…' : 'C\'est parti !'), mine.length === 1 && wait.length ? U.h('button.av-back', { onclick: () => root._v.send(mine[0], { vok: 0 }) }, '‹ Changer mes choix') : null)));
    if (s.until) { root._vt = setInterval(tick, 500); tick(); }
  }

  /* esquive : arrêter le curseur dans la zone verte. La zone est étroite et se promène, le curseur change de vitesse
     à chaque passage, et il faut se décider vite. Réglages selon le niveau du joueur : largeur, passage le plus rapide et le plus lent (ms),
     balancement de la zone, temps (ms) */
  const DODGE = [0, [0.19, 900, 1150, 0.05, 6000], [0.13, 620, 1000, 0.13, 4500], [0.1, 520, 850, 0.17, 3800]];
  function dodgeRun(lv, rnd) {
    const [w, a, b, amp, max] = DODGE[lv] || DODGE[2], c = 0.5 + (rnd() - 0.5) * (0.84 - w - 2 * amp), ph = rnd() * 6.28, per = 1500 + rnd() * 700, P = [];
    for (let t = 0; t <= max;) { const d = a + rnd() * (b - a); P.push([t, d]); t += d; }
    return { w, max, zone: t => c + amp * Math.sin(ph + t / per * 6.28) - w / 2, cur: t => { let n = P.length - 1; while (n && P[n][0] > t) n--; const k = Math.min(1, (t - P[n][0]) / P[n][1]); return n % 2 ? 1 - k : k; } };
  }
  function dodgeBox(root, s, v, ov) {
    const to = s.atk.to, pl = s.players[to], id = s.atk, D = dodgeRun(A.lvP(s, to), Math.random), cur = U.h('i.av-cur'), green = U.h('span'), left = U.h('i');
    let t0 = 0, done = false, x = 0, z = D.zone(0);
    const btn = U.h('button.btn.big', null, 'Esquiver !');
    const bar = U.h('div.av-bar', null, green, cur), time = U.h('div.av-dt', null, left);
    const place = t => { x = D.cur(t); z = D.zone(t); cur.style.left = x * 100 + '%'; green.style.left = z * 100 + '%'; left.style.transform = 'scaleX(' + Math.max(0, 1 - t / D.max) + ')'; };
    green.style.width = D.w * 100 + '%'; place(0);
    const end = ok => { done = true; bar.classList.add(ok ? 'ok' : 'ko'); if (!v.demo) Sfx.play(ok ? 'good' : 'bad'); setTimeout(() => root._v.send(to, { dodge: ok ? 1 : 0 }), 350); };
    const start = () => { t0 = performance.now(); const run = () => { if (!bar.isConnected || done) return; const t = performance.now() - t0; place(t); if (t >= D.max) { btn.textContent = 'Trop tard !'; return end(false); } requestAnimationFrame(run); }; run(); };
    const hit = () => { if (done || !t0 || performance.now() - t0 < 150) return; end(x >= z && x <= z + D.w); };
    const gain = id.k === 'magnet' ? 'tu perds <b>deux fois moins</b> de pièces' : id.k === 'star' ? 'tu <b>gardes ton étoile</b>' : 'tu <b>gardes tes objets</b>', shared = v.local && s.players.filter(p => !p.bot).length > 1;
    const title = U.h('h2', null, (id.ic || (id.k === 'magnet' ? '🧲' : '🧤')) + ' ' + pl.avatar + ' ' + pl.name + ', on te vole\u00a0!'), num = U.h('div.av-n');
    // 1. l'explication, avec un exemple animé · 2. trois, deux, un · 3. la barre part
    const go = U.h('button.btn.big', null, shared ? 'C\'est moi, ' + pl.name + ' !' : 'Je suis prêt !'), box = U.h('div.av-box.rdy.dod', null, title,
      U.h('div.av-aide', null, U.h('p', null, U.h('b', null, '👆 Comment esquiver'), U.h('span.li', { html: 'Un trait <b>blanc</b> va et vient sur la barre.' }), U.h('span.li', { html: 'Touche <b>Esquiver</b> quand il passe dans la zone <b>verte</b>.' }), U.h('div.av-bar.ex', { 'aria-hidden': 'true' }, U.h('span'), U.h('i.av-cur'))),
        U.h('p', null, U.h('b', null, '✅ Réussi'), U.h('span', { html: gain + '.' })), U.h('p.tip', null, U.h('b', null, '⚠️ Attention'), U.h('span', null, 'Un seul essai, en ' + Math.round(D.max / 1000) + ' secondes. La zone verte bouge aussi.'))), go);
    let began = false; ov.append(box);
    const count = n => { if (!box.isConnected) return; if (!n) { box.replaceChild(btn, num); U.tap(btn, hit); if (!v.demo) Sfx.play('go'); return start(); } num.textContent = n; num.style.animation = 'none'; void num.offsetWidth; num.style.animation = ''; if (!v.demo) Sfx.play('count'); setTimeout(() => count(n - 1), 900); };
    const begin = () => { if (began || !box.isConnected) return; began = true; box.innerHTML = ''; box.append(title, U.h('p.av-how', null, 'Touche quand le trait blanc est dans le vert.'), bar, time, num); count(3); };
    go.onclick = begin; if (s.net) setTimeout(begin, 25000);   // en salon, on ne fait pas attendre les autres trop longtemps
  }

  /* roulette des mini-jeux, écran « prêts ? » et résultats */
  function miniOverlay(root, s, v) {
    const shop = s.phase === 'shop' && canPlay(s, v, s.turn), dodge = s.phase === 'dodge' && canPlay(s, v, s.atk.to);
    const on = shop || dodge || ['vote', 'roulette', 'ready', 'compte', 'result', 'bilan', 'award', 'podium', 'end'].includes(s.phase), ok = s.phase === 'vote' ? 'vote' + JSON.stringify([s.votes, s.vok, s.lv]) : on ? s.phase.replace('end', 'podium') + s.round + (shop ? s.offer.join() + s.turn : s.phase === 'award' ? s.award.id : '') + (s.phase === 'ready' ? s.mini.ready.map(Number).join('') : s.phase === 'compte' ? s.cd : '') : '';
    if (ok === root._ok) return; const again = s.phase === 'vote' && String(root._ok).startsWith('vote'); root._ok = ok; clearTimeout(root._spin); clearInterval(root._vt);
    const ov = root._ov, top = again ? ov.scrollTop : 0; ov.innerHTML = ''; ov.classList.toggle('hidden', !on); if (!on) return;
    if (s.phase === 'vote') { voteBox(root, s, v, ov, again); ov.scrollTop = top; }
    else if (shop) {
      const q = s.pl[s.turn];
      ov.append(U.h('div.av-box', null, U.h('h2', null, '🛒 Boutique'), U.h('p.av-how', null, 'Tu as ' + q.coins + ' 🪙 · sac ' + q.items.length + '/' + A.BAG), U.h('p.av-tip', null, 'Touche un objet pour l\'acheter. Tu pourras l\'utiliser au début d\'un prochain tour, avant de lancer le dé. L\'étoile coûte ' + A.price(s) + ' 🪙.'),
        s.offer.map(k => { const I = A.ITEMS[k]; return U.h('button.av-buy', { disabled: q.coins < I.c, onclick: () => root._v.send(s.turn, { shop: k }) }, U.h('span.av-be', null, I.e), U.h('span.av-bt', null, U.h('b', null, I.n), U.h('small', null, A.desc(s, k))), U.h('b.av-bc', null, I.c + ' 🪙')); }),
        U.h('button.btn.big', { onclick: () => root._v.send(s.turn, { shop: 0 }) }, 'Continuer ma route')));
    } else if (dodge) dodgeBox(root, s, v, ov);
    else if (s.phase === 'bilan' || s.phase === 'award') {
      if (!root._pic && root._three && !v.demo) root._three.portraitOf();
      ov.append(AI[s.phase](root, s, v)); if (s.phase === 'award' && !v.demo) root._spin = setTimeout(() => { Sfx.play('crown'); if (ov.isConnected) confetti(root, true); }, Math.max(0, 3300 - (v.now() - s.award.at)));
    } else if (s.phase === 'podium' || s.phase === 'end') {
      const order = s.podium, H = [150, 108, 76, 50], place = order.length > 2 ? [1, 0, 2, 3] : [1, 0], seen = s.phase === 'end';
      ov.append(U.h('div.av-pod' + (seen ? '.seen' : ''), null, U.h('h2', null, '🏆 Le podium'), s.why ? U.h('div.ce-why' + (seen ? '.seen' : ''), { style: { animationDelay: (order.length - 1) * 1.4 + 1 + 's' } }, AI.say(root, s, s.why)) : null, (v.demo ? x => x : Podium3D.upgrade.bind(Podium3D))(U.h('div.av-steps', null, place.filter(n => order[n]).map(n => {
        const x = order[n], q = s.pl[x.p], p = s.players[x.p], del = (order.length - 1 - n) * 1.4 + 0.3;
        return U.h('div.av-st', { style: { '--pc': p.color, '--d': del + 's' } }, U.h('div.av-sw', null, U.h('span.av-sa', null, p.avatar), x.k === 0 ? U.h('span.av-cr', null, '👑') : null, U.h('b', null, p.name), U.h('small', null, '⭐' + q.stars + ' 🪙' + q.coins)), U.h('div.av-bl', { style: { height: H[x.k] + 'px' } }, String(x.k + 1)));
      })), place.filter(n => order[n]).map(n => { const x = order[n], q = s.pl[x.p], p = s.players[x.p]; return { avatar: p.avatar, color: p.color, name: p.name, rank: x.k + 1, label: '⭐' + q.stars + ' 🪙' + q.coins, mood: x.k === 0 ? 'win' : x.k === order.length - 1 && order.length > 2 ? 'sad' : 'ok' }; }), { step: 1.4, seen })));
      if (!seen && !v.demo) setTimeout(() => { if (ov.isConnected && root._s && root._s.phase === 'podium') confetti(root, true); }, (order.length - 1) * 1400 + 500);
    }
    else if (s.phase === 'roulette') {
      const ids = A.chosen(s).includes(s.mini.id) ? A.chosen(s) : A.POOL(), tiles = ids.map(id => U.h('div.av-tile', { style: { '--gc': GAMES[id].color } }, U.h('span', null, GAMES[id].emoji)));
      const name = U.h('div.av-pick', null, '…');
      ov.append(U.h('div.av-box', null, U.h('h2', null, '🎰 Mini-jeu !'), U.h('div.av-tiles' + (ids.length > 12 ? '.many' : ''), ids.length < 4 ? { style: { gridTemplateColumns: 'repeat(' + ids.length + ', 86px)', justifyContent: 'center' } } : null, tiles), name));
      const n = ids.length, goal = ids.indexOf(s.mini.id), left = Math.max(600, s.until - v.now() - 900), hops = n * 2 + goal; let k = 0;
      const hop = () => {
        tiles.forEach((t, i) => t.classList.toggle('on', i === k % n)); name.textContent = GAMES[ids[k % n]].name; if (!v.demo) Sfx.play('flip');
        if (k >= hops) { tiles[goal].classList.add('won'); name.classList.add('won'); return; }
        k++; const a = (k - 1) / hops, b = k / hops, e = x => 1 - Math.sqrt(1 - x * x * 0.98); root._spin = setTimeout(hop, Math.max(24, (e(b) - e(a)) / e(1) * left));
      }; hop();
    } else if (s.phase === 'compte') {
      const g = GAMES[s.mini.id]; ov.append(U.h('div.av-cd', null, U.h('h2', null, g.emoji + ' ' + g.name), U.h('div.av-n' + (s.cd ? '' : '.go'), null, s.cd ? String(s.cd) : 'C\'est parti !')));
    } else if (s.phase === 'ready') {
      const id = s.mini.id, g = GAMES[id], mine = v.me.filter(i => !s.players[i].bot), wait = mine.filter(i => !s.mini.ready[i]);
      const others = s.players.filter((p, i) => !p.bot && !s.mini.ready[i]);
      ov.append(U.h('div.av-box.rdy', null, U.h('div.av-sc', null, SCENES.has(id) ? SCENES.el(id) : ICONS.el(id, 80)), U.h('h2', null, g.emoji + ' ' + g.name), s.mini.map ? U.h('p.av-duel', null, '⚔️ Duel pour ' + s.mini.stake + ' 🪙') : null, AI.how(id), s.mini.map ? null : U.h('p.av-tip', null, '🥇 5 🪙 · 🥈 3 · 🥉 2 · 4e 1   (étoile : ' + A.price(s) + ' 🪙)'),
        U.h('div.av-rd', null, s.players.map((p, i) => s.mini.map && !s.mini.map.includes(i) ? null : U.h('span' + (s.mini.ready[i] || p.bot ? '.ok' : ''), { style: { '--pc': p.color } }, p.avatar, U.h('small', null, A.LEVELS[A.lvP(s, i)].split(' ')[0])))),
        mine.map(i => (!s.mini.map || s.mini.map.includes(i)) && A.aidOf(s, id, i) ? U.h('p.av-aid', null, A.LEVELS[A.lvP(s, i)].split(' ')[0] + ' ' + (mine.length > 1 ? s.players[i].name + ' : ' : '') + A.aidOf(s, id, i)) : null),
        wait.length ? U.h('button.btn.big', { onclick: () => wait.forEach(i => root._v.send(i, { ready: 1 })) }, wait.length > 1 ? 'Tout le monde est prêt !' : 'Je suis prêt !') : U.h('div.av-w8', null, others.length ? '⏳ On attend ' + others.map(p => p.name).join(', ') + '…' : 'C\'est parti !')));
    } else {
      const MED = ['🥇', '🥈', '🥉', '4e'];
      ov.append(U.h('div.av-box', null, U.h('h2', null, GAMES[s.res.id].emoji + ' Résultats'), s.res.late ? U.h('p.av-how', null, 'Temps écoulé !') : null,
        s.res.rows.map((x, n) => U.h('div.av-row', { style: { '--pc': s.players[x.p].color, animationDelay: n * 0.18 + 's' } }, U.h('span.av-md', null, MED[x.k]), U.h('span.av-pa', null, s.players[x.p].avatar), U.h('span.av-pn', null, s.players[x.p].name, U.h('small', null, 'total ' + s.pl[x.p].coins + ' 🪙')), U.h('b', null, '+' + x.v + ' 🪙'))), s.round < s.rounds ? U.h('p.av-tip.sep', null, 'L\'étoile coûte ' + A.price(s) + ' 🪙') : null,
        s.res.go >= 0 ? U.h('p.av-how', null, U.h('b', null, s.players[s.res.go].avatar + ' ' + s.players[s.res.go].name), ' joue en premier\u00a0!') : null));
    }
  }

  A.drawMap = draw2D;   // carte à plat : aussi utilisée sur la télé
  window.__AV_RENDER = function (root, s, v) {
    root._s = s; root._v = v; const M = A.use(s), N = M.N;
    const B = window.BJ3D, want = B.canWebGL() && !B.loadThree.failed;
    if (want && !window.THREE) B.loadThree(() => { if (root.isConnected && root._s) { root._key = null; window.__AV_RENDER(root, root._s, root._v); } });
    const use3d = want && !!window.THREE, key = s.gameNo + (use3d ? '|3d' : '|2d');
    if (root._key !== key) {
      if (root._three) { root._three.dispose(); root._three = null; }
      root._key = key; root.innerHTML = ''; root._map = false; root._pk = root._nk = root._dk = null;
      const view = use3d ? U.h('div.av-view') : U.h('canvas.av-view');
      root._note = U.h('div.av-note.hidden'); root._die = U.h('div.av-die.dt-lay'); root._left = U.h('div.av-left.hidden'); root._pan = U.h('div.av-pan'); root._ov = U.h('div.av-ov.hidden'); root._ok = null; root._bags = U.h('div.av-bags'); root._gb = U.h('div.av-gd.hidden'); root._gd = null; root._mb = U.h('button.av-map.av-mus', { type: 'button', 'aria-label': 'Musique', onclick: () => AI.toggle(root) }); root._mb.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V6l10-2v12" fill="none" stroke="#fff" stroke-width="2.200"/><circle cx="6.500" cy="18" r="2.800" fill="#fff"/><circle cx="16.500" cy="16" r="2.800" fill="#fff"/></svg>'; const ask = U.h('button.av-map.av-ask', { type: 'button', 'aria-label': 'Le guide explique', onclick: () => { Sfx.play('tap'); if (root._gd && root._gd.local) AI.close(root); else if (!root._gd) AI.open(root, true); } }, '💬'); root._bk = null; root._sel = null;
      const map = U.h('button.av-map', { 'aria-label': 'Voir toute l\'île', onclick: () => { root._map = !root._map; map.classList.toggle('on', root._map); Sfx.play('tap'); } }, '🗺️');
      const stage = U.h('div.av-stage', null, view, root._note, root._die, root._left, use3d && !v.tv ? map : null, v.tv || v.demo ? null : ask, root._mb, root._bags, root._pan, root._ov, root._gb); root.append(stage);
      let three = null;
      if (use3d) { try { three = root._three = make3D(view, s, root); } catch (e) { console.error(e); B.loadThree.failed = true; root._key = null; return window.__AV_RENDER(root, s, v); } }
      // au croisement : on touche directement la flèche, ou la case où elle mène
      const way = e => { if (three) return three.wayAt(e.clientX, e.clientY); const b = view.getBoundingClientRect(), l = root._w2 || []; let w = -1, bd = 60; l.forEach((q, i) => { const d = Math.hypot(q[0] + b.left - e.clientX, q[1] + b.top - e.clientY); if (d < bd) { bd = d; w = i; } }); return w; };
      const free = () => { const q = root._s; return q.phase === 'fork' && q.turn >= 0 && canPlay(q, root._v, q.turn); };
      view.addEventListener('pointerdown', e => { root._hot = free() ? way(e) : -1; });
      view.addEventListener('pointerup', e => { const h = root._hot; root._hot = -1; if (h >= 0 && free() && way(e) === h) { const q = root._s; root._v.send(q.turn, { way: N[q.pl[q.turn].at].next[h] }); } });
      view.addEventListener('pointercancel', () => { root._hot = -1; });
      const loop = () => {
        if (!stage.isConnected || root._key !== key) { if (three && root._three === three) root._three = null; if (three) { three.dispose(); three = null; } return; }
        const pod = root._s.phase === 'podium' || root._s.phase === 'end'; root._pf = (root._pf || 0) + 1;   // pendant le podium 3D, le plateau derrière tourne au ralenti
        if (three) { if (!pod || root._pf % 5 === 0) three.frame(); } else draw2D(view, root);
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    // message au centre
    const showNote = s.note && ['show', 'event', 'tile', 'last', 'poor', 'got', 'item', 'trap', 'skip'].includes(s.phase);
    const nk = showNote ? s.note.id : '';
    if (nk !== root._nk) { root._nk = nk; root._note.className = 'av-note' + (showNote ? ' ' + s.note.k : ' hidden'); if (showNote) { root._note.innerHTML = ''; root._note.append(U.h('span.av-ic', null, s.note.ic), U.h('span', { html: s.note.t })); } }
    // dé, puis nombre de cases restantes
    const dk = s.phase === 'dice' ? s.rolls : '';
    if (dk !== root._dk) { root._dk = dk; if (dk !== '') Dice.toss(root._die, s.dice, s.players[s.turn], s.fl, .34); else Dice.clear(root._die); }
    const mv = (s.phase === 'move' || s.phase === 'fork') && s.left > 0; root._left.classList.toggle('hidden', !mv); root._left.textContent = mv ? s.left : '';
    const bk = s.pl.map(q => q.items.join()).join('|'); if (bk !== root._bk) { root._bk = bk; root._bags.innerHTML = ''; s.pl.forEach((q, i) => { if (q.items.length) root._bags.append(U.h('div.av-bag', { style: { '--pc': s.players[i].color } }, U.h('b', null, s.players[i].avatar), q.items.map(k => A.ITEMS[k].e).join(' '))); }); }
    miniOverlay(root, s, v); AI.sync(root, s, v); AI.music(root, s, v);
    // boutons
    const me = s.turn >= 0 && canPlay(s, v, s.turn), pk = [s.phase, s.turn, s.rolls, me, s.asked, s.turn >= 0 ? s.pl[s.turn].at + s.pl[s.turn].items.join() : '', s.used, root._sel && s.phase === 'roll' ? root._sel : (root._sel = null)].join('|');
    if (pk === root._pk) return; root._pk = pk; root._pan.innerHTML = '';
    if (s.over || s.turn < 0) return;
    const send = a => () => { root._v.send(s.turn, a); }, pl = s.players[s.turn], q = s.pl[s.turn], d = A.dist(q.at, s.star);
    root._pan.style.setProperty('--pc', pl.color);
    if (s.phase === 'dodge') { if (!canPlay(s, v, s.atk.to)) root._pan.append(U.h('div.av-wait', null, s.players[s.atk.to].avatar + ' ' + s.players[s.atk.to].name + ' essaie d\'esquiver…')); return; }
    if (!me) { if (['roll', 'fork', 'star', 'shop', 'duel', 'thief'].includes(s.phase)) root._pan.append(U.h('div.av-wait', null, pl.avatar + ' ' + pl.name + (s.phase === 'roll' ? ' va lancer le dé…' : s.phase === 'fork' ? ' choisit sa route…' : s.phase === 'shop' ? ' fait ses courses…' : s.phase === 'duel' ? ' cherche un adversaire…' : s.phase === 'thief' ? ' parle à Filou le voleur…' : ' est devant l\'étoile !'))); return; }
    if (root._map) { root._map = false; const m = root.querySelector('.av-map'); if (m) m.classList.remove('on'); }
    const again = k => { root._sel = k; root._pk = null; Sfx.play('tap'); window.__AV_RENDER(root, root._s, root._v); };
    if (s.phase === 'roll' && root._sel) {
      const k = root._sel, I = A.ITEMS[k], use = x => () => { root._sel = null; root._v.send(s.turn, Object.assign({ item: k }, x)); }, tg = I.to ? A.targets(s, s.turn, k) : [];
      const no = I.passif ? 'Il te protège tout seul.' : I.to && !tg.length ? 'Personne à viser pour le moment.' : k === 'trap' && s.traps[q.at] != null ? 'Il y a déjà un piège ici.' : k === 'tele' && N[q.at].next.includes(s.star) ? 'Tu es déjà devant l\'étoile !' : '';
      root._pan.append(U.h('div.av-use', null, U.h('div', null, U.h('b', null, I.e + ' ' + I.n), U.h('p', null, A.desc(s, k) + '.'), no ? U.h('p', null, no) : null),
        no ? null : k === 'pipe' ? U.h('div.av-ways', null, [1, 2, 3, 4, 5, 6].map(n => U.h('button.av-way.w0', { onclick: use({ n }) }, U.h('b', null, String(n)), n === d ? U.h('small', null, '⭐') : null)))
          : I.to ? U.h('div.av-ways', null, tg.map(i => U.h('button.av-way', { style: { background: s.players[i].color }, onclick: use({ to: i }) }, U.h('b', null, s.players[i].avatar + ' ' + s.players[i].name), U.h('small', null, k === 'pick' ? s.pl[i].items.map(x => A.ITEMS[x].e).join(' ') : k === 'swap' ? '⭐ à ' + A.dist(s.pl[i].at, s.star) + ' cases' : s.pl[i].coins + ' 🪙'))))
            : U.h('button.btn.big', { onclick: use({}) }, 'Utiliser'),
        U.h('button.av-back', { onclick: () => again(null) }, '‹ Retour')));
      return;
    }
    if (s.phase === 'duel') {
      const foes = s.pl.map((_, i) => i).filter(i => i !== s.turn && A.stakes(s, s.turn, i).length);
      root._pan.append(U.h('div.av-use', null, U.h('div', null, U.h('b', null, '⚔️ Duel !'), U.h('p', null, 'Choisis ton adversaire et la mise.')),
        foes.map(i => U.h('div.av-foe', { style: { '--pc': s.players[i].color } }, U.h('span', null, s.players[i].avatar + ' ' + s.players[i].name), A.stakes(s, s.turn, i).map(m => U.h('button', { onclick: send({ who: i, stake: m }) }, m + ' 🪙'))))));
    } else if (s.phase === 'thief') {
      const foes = s.pl.map((_, i) => i).filter(i => i !== s.turn && (s.pl[i].coins || s.pl[i].stars));
      root._pan.append(U.h('div.av-use', null, U.h('div', null, U.h('b', null, '🦝 Filou le raton voleur'), U.h('p', null, 'Qui veux-tu que je détrousse ?')),
        foes.map(i => { const x = s.pl[i], st = s.fee && x.stars && q.coins >= A.STARFEE; return U.h('div.av-foe', { style: { '--pc': s.players[i].color } }, U.h('span', null, s.players[i].avatar + ' ' + s.players[i].name),
          x.coins ? U.h('button', { onclick: send({ who: i }) }, Math.min(x.coins, A.pull(s)) + ' 🪙 max') : null, st ? U.h('button.star', { onclick: send({ who: i, star: 1 }) }, '1 ⭐ (' + A.STARFEE + ' 🪙)') : null); })));
    }
    if (s.phase === 'roll' && q.items.length && !s.used) root._pan.append(U.h('div.av-items', null, q.items.map(k => U.h('button.av-item', { onclick: () => again(k) }, U.h('span', null, A.ITEMS[k].e), U.h('small', null, A.ITEMS[k].n)))));
    if (s.phase === 'roll') root._pan.append(U.h('div.av-info', null, '⭐ à ' + d + ' case' + (d > 1 ? 's' : '') + (q.coins >= A.price(s) ? ' · tu peux l\'acheter !' : ' · ' + q.coins + ' / ' + A.price(s) + ' 🪙')), Dice.grab(Motion.shake(U.h('button.btn.big.av-roll', { onclick: send({ roll: 1 }) }, makeDie(1, false, pl), s.two ? makeDie(1, false, pl) : null, U.h('span', null, (s.two ? 'Lance les dés' : 'Lance le dé') + (q.slow ? ' 🐌' : ' !'))), s, v), a => send(a)()));
    else if (s.phase === 'fork') root._pan.append(U.h('div.av-info', null, '👆 Touche la flèche de ton choix'), U.h('div.av-ways', null, N[q.at].next.map((n, i) => { const z = M.zones[N[n].zone], k = A.dist(q.at, s.star, n); return U.h('button.av-way.w' + i, { onclick: send({ way: n }) }, U.h('b', null, z.join(' ')), U.h('small', null, '⭐ à ' + k + ' case' + (k > 1 ? 's' : ''))); })));
    else if (s.phase === 'star') root._pan.append(U.h('div.av-info', null, 'Tu as ' + q.coins + ' 🪙. Acheter l\'étoile ?'), U.h('div.av-ways', null, U.h('button.av-way.w0', { onclick: send({ buy: 1 }) }, U.h('b', null, '⭐ Oui !'), U.h('small', null, A.price(s) + ' pièces' + (s.sale ? ' (soldes !)' : ''))), U.h('button.av-way.no', { onclick: send({ buy: 0 }) }, U.h('b', null, 'Non'), U.h('small', null, 'je garde mes pièces'))));
  };
})();
