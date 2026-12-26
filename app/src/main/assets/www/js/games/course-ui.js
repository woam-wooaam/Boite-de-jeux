/* Petits bolides — affichage. Seul sur son téléphone : caméra derrière la voiture. À plusieurs sur le même, ou sur la télé : tout le circuit vu d'en haut. */
'use strict';
(function () {
  const C = window.__COURSE, B = window.BJ3D, { HW, WALL, STEP, MW, MH } = C, MK = 184 / MW, CS = 2.55;   // MK : échelle de la petite carte ; CS : taille des voitures vues d'en haut
  const TH = {
    jardin: { sky: '#aee4ff', ground: '#79c653', blot: '#6cb848', grass: '#5fae3f', road: '#6b6f7d', roadB: '#646877', curb: ['#ffffff', '#e63946'], wall: ['#c98a4a', '#e0a868'], line: '#ffffff' },
    plage: { sky: '#8fe3ff', ground: '#f4dba0', blot: '#eccf8c', grass: '#e6c67c', road: '#8a7f86', roadB: '#82777e', curb: ['#ffffff', '#00a6c8'], wall: ['#ff8fab', '#fff0f3'], line: '#fff6d6' },
    neige: { sky: '#d7ecff', ground: '#f4faff', blot: '#e4f0fb', grass: '#d3e6f6', road: '#a9c9e4', roadB: '#b4d2ea', curb: ['#ffffff', '#4895ef'], wall: ['#ffffff', '#cfe4f7'], line: '#ffffff' },
    nuit: { sky: '#161a3f', ground: '#23284f', blot: '#1f2447', grass: '#30366a', road: '#3a3f5e', roadB: '#363b59', curb: ['#ff3ea5', '#2de2e6'], wall: ['#7b5cff', '#2de2e6'], line: '#ffe066' },
  };
  const lerpA = (a, b, t) => a + C.wrap(b - a) * t;
  // générateur fixe : le même décor chez tout le monde
  const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

  function make3D(host, s0, me) {
    const T3 = THREE, T = C.track(s0.tk), id = T.D.id, th = TH[id], night = id === 'nuit', bin = [], keep = o => (bin.push(o), o), over = me < 0;
    const R = new T3.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); host.prepend(R.domElement);
    const scene = new T3.Scene(); scene.background = new T3.Color(th.sky); if (!over) scene.fog = new T3.Fog(th.sky, 26, 62);
    scene.add(new T3.HemisphereLight(night ? 0xaab4ff : 0xffffff, night ? 0x5a4a9e : 0xb8c4a0, night ? 1.9 : 1.7)); const sun = new T3.DirectionalLight(night ? 0xc4b5ff : 0xfff2d8, night ? 1.3 : 2); sun.position.set(-8, 16, 9); scene.add(sun);
    const cam = new T3.PerspectiveCamera(over ? 30 : 62, 1, .1, over ? 320 : 170);
    const lam = (c, x) => keep(new T3.MeshLambertMaterial(Object.assign({ color: c }, x || {}))), bas = (c, x) => keep(new T3.MeshBasicMaterial(Object.assign({ color: c }, x || {}))), geo = g => keep(g);
    const rnd = rng(77 + s0.tk * 13);

    /* sol */
    const gt = keep(B.canvasTex(256, 256, g => { g.fillStyle = th.ground; g.fillRect(0, 0, 256, 256); g.fillStyle = th.blot; for (let k = 0; k < 26; k++) { const x = rnd() * 256, y = rnd() * 256, r = 8 + rnd() * 22; [0, 256, -256].forEach(a => [0, 256, -256].forEach(b => { g.beginPath(); g.ellipse(x + a, y + b, r, r * .7, 0, 0, 7); g.fill(); })); } }, [20, 20]));
    const gr = new T3.Mesh(geo(new T3.PlaneGeometry(250, 250)), lam(0xffffff, { map: gt })); gr.rotation.x = -Math.PI / 2; gr.position.y = -.05; scene.add(gr);
    /* rubans le long du circuit : route, bordures, ligne, herbe */
    function ribbon(d1, d2, y, color, skip) {
      const pos = [], col = [], c = new T3.Color();
      for (let k = 0; k < T.N; k++) {
        if (skip && skip(k)) continue; const a = C.at(T, k, d1), b = C.at(T, k, d2), e = C.at(T, k + 1, d1), f = C.at(T, k + 1, d2); c.set(color(k));
        [a, e, b, b, e, f].forEach(p => { pos.push(p[0], y, p[1]); col.push(c.r, c.g, c.b); });
      }
      const g = geo(new T3.BufferGeometry()); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(col, 3));
      scene.add(new T3.Mesh(g, keep(new T3.MeshBasicMaterial({ vertexColors: true, side: T3.DoubleSide }))));
    }
    ribbon(-WALL, WALL, 0, () => th.grass); ribbon(-HW, HW, .02, k => (k >> 3) % 2 ? th.road : th.roadB);
    ribbon(-HW - .05, -HW + .3, .04, k => th.curb[(k >> 1) % 2]); ribbon(HW - .3, HW + .05, .04, k => th.curb[(k >> 1) % 2]);
    ribbon(-.07, .07, .035, () => th.line, k => k % 6 > 2);
    // ligne d'arrivée en damier et portique
    for (let r = 0; r < 2; r++) for (let q = 0; q < 8; q++) { const w = 2 * HW / 8, m = new T3.Mesh(geo(new T3.PlaneGeometry(.45, w)), bas((r + q) % 2 ? 0x15151f : 0xffffff)), p = C.at(T, 0, -HW + (q + .5) * w); m.rotation.set(-Math.PI / 2, 0, -T.A[0]); m.position.set(p[0] + Math.cos(T.A[0]) * r * .45, .05, p[1] + Math.sin(T.A[0]) * r * .45); scene.add(m); }
    if (!over) {
      const arch = new T3.Group(), flag = keep(B.canvasTex(512, 64, g => { for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#15151f' : '#fff'; g.fillRect(x * 32, y * 32, 32, 32); } g.fillStyle = '#ff7b00'; g.fillRect(120, 4, 272, 56); g.fillStyle = '#fff'; g.font = '900 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DÉPART', 256, 34); }));
      [-1, 1].forEach(q => { const m = new T3.Mesh(geo(new T3.CylinderGeometry(.16, .2, 4.2, 10)), lam(0xff7b00)); m.position.set(0, 2.1, q * (WALL + .2)); arch.add(m); });
      const ban = new T3.Mesh(geo(new T3.BoxGeometry(.15, 1, 2 * WALL + .8)), [lam(0xffffff, { map: flag }), lam(0xffffff, { map: flag }), lam(0xff7b00), lam(0xff7b00), lam(0xff7b00), lam(0xff7b00)]); ban.position.y = 3.8; arch.add(ban);
      arch.position.set(T.X[0], 0, T.Y[0]); arch.rotation.y = -T.A[0]; scene.add(arch);
    }
    /* décor en série : chaque élément est fait de quelques formes, dessinées d'un coup */
    const M4 = new T3.Matrix4(), Q = new T3.Quaternion(), UPV = new T3.Vector3(0, 1, 0);
    function series(list, parts) { parts.forEach(([g, m, x, y, z, k]) => { const im = new T3.InstancedMesh(geo(g), m, list.length); im.frustumCulled = false; list.forEach((p, i) => { Q.setFromAxisAngle(UPV, p.r || 0); const o = new T3.Vector3(x || 0, y || 0, z || 0).multiplyScalar(p.s).applyQuaternion(Q); M4.compose(new T3.Vector3(p.x + o.x, o.y, p.y + o.z), Q, new T3.Vector3(p.s, p.s * (k || 1) * (p.h || 1), p.s)); im.setMatrixAt(i, M4); if (p.c && m.userData.tint) im.setColorAt(i, new T3.Color(p.c)); }); scene.add(im); }); }
    // barrières : plots alternés
    [0, 1].forEach(q => { const l = []; for (const sg of [-1, 1]) { let last = null, n = 0; for (let k = 0; k < T.N; k++) { const p = C.at(T, k, sg * (WALL + .12)); if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < .72) continue; last = p; if (n++ % 2 === q) l.push({ x: p[0], y: p[1], s: 1, r: -T.A[k] }); } } series(l, [[id === 'neige' ? new T3.SphereGeometry(.4, 10, 8) : new T3.CylinderGeometry(.33, .37, .62, 10), night ? bas(th.wall[q]) : lam(th.wall[q]), 0, id === 'neige' ? .2 : .3, 0]]); });
    const free = (x, y, m) => { for (let k = 0; k < T.N; k += 2) if ((x - T.X[k]) ** 2 + (y - T.Y[k]) ** 2 < m * m) return false; return true; };
    const used = [], place = (n, m, lo, hi, ex) => { n = Math.round(n * 1.8); const l = []; for (let t = 0; t < n * 14 && l.length < n; t++) { const x = (rnd() - .5) * 86, y = (rnd() - .5) * 78, s = (lo + rnd() * (hi - lo)) * (over ? .8 : 1); if (!free(x, y, WALL + m * s + (over ? 1.3 : 0)) || (over && !free(x, y - 2.2 * s, WALL + m * s)) || used.some(u => (u.x - x) ** 2 + (u.y - y) ** 2 < (u.m + m * s) ** 2)) continue; const o = Object.assign({ x, y, s, r: rnd() * 6.28, m: m * s }, ex ? ex(rnd) : {}); used.push(o); l.push(o); } return l; };
    const Sp = (r, a, b) => new T3.SphereGeometry(r, a || 10, b || 8), Cy = (a, b, h, n) => new T3.CylinderGeometry(a, b, h, n || 10), Co = (r, h, n) => new T3.ConeGeometry(r, h, n || 10), tint = m => { m.userData.tint = 1; return m; };
    if (id === 'jardin') {
      series(place(16, 1.5, .9, 1.5), [[Cy(.25, .35, 1.4), lam(0x8d5a2b), 0, .7], [Sp(1.2), lam(0x3f9d4a), 0, 2.2], [Sp(.8), lam(0x55b85c), .6, 2.9, .2], [Sp(.18, 6, 5), lam(0xe63946), .7, 2.1, .9], [Sp(.18, 6, 5), lam(0xe63946), -.8, 2.3, .8]]);
      series(place(12, 1.2, .8, 1.5), [[Cy(.35, .5, 1.1), lam(0xfff3df), 0, .55], [new T3.SphereGeometry(1.05, 14, 8, 0, 6.3, 0, 1.57), lam(0xff5d8f), 0, 1, 0], [Sp(.2, 8, 6), lam(0xffffff), .6, 1.6, .4], [Sp(.16, 8, 6), lam(0xffffff), -.5, 1.75, .3], [Sp(.18, 8, 6), lam(0xffffff), 0, 1.6, -.75]]);
      series(place(46, .5, .7, 1.2, r => ({ c: ['#ff5d8f', '#ffd447', '#ffffff', '#9b6bff', '#ff8a3d'][Math.floor(r() * 5)] })), [[Cy(.05, .05, .8, 5), lam(0x2f8f3a), 0, .4], [new T3.CylinderGeometry(.38, .28, .12, 8), tint(lam(0xffffff)), 0, .82], [Sp(.15, 8, 6), lam(0x8a5a00), 0, .9]]);
    } else if (id === 'plage') {
      const wt = new T3.Mesh(geo(new T3.RingGeometry(52, 125, 48)), lam(0x2ec4e6)); wt.rotation.x = -Math.PI / 2; wt.position.y = -.02; scene.add(wt); const fo = new T3.Mesh(geo(new T3.RingGeometry(51, 52.2, 48)), bas(0xffffff)); fo.rotation.x = -Math.PI / 2; fo.position.y = -.015; scene.add(fo);
      const leaf = new T3.SphereGeometry(1.1, 8, 5); leaf.scale(1, .12, .3); const lv = [0, 1.26, 2.5, 3.77, 5].map(a => { const g = leaf.clone(); g.translate(1, -.15, 0); g.rotateY(a); return g; });
      series(place(20, 1.4, .9, 1.4), [[Cy(.16, .28, 3, 8), lam(0xa9713a), 0, 1.5], ...lv.map((g, k) => [g, lam(k % 2 ? 0x2fa84f : 0x43c463), 0, 3.1]), [Sp(.2, 8, 6), lam(0x6b3f1d), .2, 2.85, .2]]);
      series(place(13, 1.4, .8, 1.1, r => ({ c: ['#ff5d8f', '#ffd447', '#35c9f0', '#9b6bff'][Math.floor(r() * 4)] })), [[Cy(.06, .06, 2, 6), lam(0xffffff), 0, 1], [Co(1.4, .7, 8), tint(lam(0xffffff)), 0, 2.1], [new T3.BoxGeometry(1.9, .05, .8), tint(lam(0xffffff)), 1, .04, .5]]);
      series(place(9, .8, .8, 1.2), [[Cy(.5, .6, .6, 12), lam(0xe8c27a), 0, .3], [Cy(.35, .42, .5, 12), lam(0xf0cf8c), 0, .8], [Co(.32, .4, 12), lam(0xe8c27a), 0, 1.2]]);
    } else if (id === 'neige') {
      series(place(34, 1.3, .9, 1.7), [[Cy(.2, .28, .7, 7), lam(0x7a4a26), 0, .3], [Co(1.15, 1.5, 9), lam(0x2d7d5f), 0, 1.2], [Co(.9, 1.3, 9), lam(0x369670), 0, 2], [Co(.6, 1.1, 9), lam(0xffffff), 0, 2.8]]);
      series(place(9, 1, .9, 1.3), [[Sp(.75, 14, 10), lam(0xffffff), 0, .6], [Sp(.52, 14, 10), lam(0xffffff), 0, 1.55], [Sp(.36, 14, 10), lam(0xffffff), 0, 2.25], [Co(.08, .5, 6).rotateX(1.57), lam(0xff8a3d), 0, 2.25, .5], [Cy(.3, .3, .4), lam(0x23233a), 0, 2.7], [Cy(.45, .45, .06), lam(0x23233a), 0, 2.5], [Sp(.06, 6, 5), lam(0x15151f), .14, 2.35, .32], [Sp(.06, 6, 5), lam(0x15151f), -.14, 2.35, .32]]);
      const mt = []; for (let k = 0; k < 20; k++) { const a = k / 20 * 6.28; mt.push({ x: Math.cos(a) * 58, y: Math.sin(a) * 58, s: 1 + rnd() * .5, r: rnd() * 6 }); } if (!over) series(mt, [[Co(11, 13, 7), lam(0x9fb8d6), 0, 5], [Co(4.6, 5.4, 7), lam(0xffffff), 0, 9]]);
    } else {
      const win = [0, 1].map(q => keep(B.canvasTex(64, 128, g => { g.fillStyle = q ? '#3b2f7a' : '#2a3a78'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = rnd() < .62 ? ['#ffe066', '#ffd1f3', '#9ff3ff'][Math.floor(rnd() * 3)] : '#1a1d42'; g.fillRect(6 + x * 14, 7 + y * 15, 9, 9); } })));
      [0, 1].forEach(q => series(place(13, 1.9, .8, 1.2, r => ({ h: .55 + r() * 1.1, r: Math.floor(r() * 4) * 1.5708 })), [[new T3.BoxGeometry(2.6, 5, 2.6).translate(0, 2.5, 0), bas(0xffffff, { map: win[q] })], [new T3.BoxGeometry(2.8, .2, 2.8).translate(0, 5.1, 0), bas(q ? 0xff3ea5 : 0x2de2e6)]]));
      series(place(18, .7, .9, 1.1), [[Cy(.07, .1, 2.6, 6), lam(0x8088b8), 0, 1.3], [Sp(.32, 10, 8), bas(0xfff1a8), 0, 2.7]]);
      series(place(16, .8, .8, 1.2), [[Cy(.12, .16, .7, 6), lam(0x5a4a7a), 0, .35], [Sp(.75), lam(0x9b6bff), 0, 1.2]]);
    }

    /* turbos et cubes */
    const chev = keep(B.canvasTex(128, 128, g => { g.fillStyle = '#ff7b00'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffe066'; g.lineWidth = 16; g.lineJoin = 'miter'; [12, 52].forEach(x => { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 42, 64); g.lineTo(x, 112); g.stroke(); }); }));
    const chevM = bas(0xffffff, { map: chev }); T.pads.forEach(q => { const m = new T3.Mesh(geo(new T3.PlaneGeometry(2, 2)), chevM); m.rotation.set(-Math.PI / 2, 0, -q.a); m.position.set(q.x, .06, q.y); scene.add(m); });
    const qt = keep(B.canvasTex(128, 128, g => { const l = g.createLinearGradient(0, 0, 128, 128); l.addColorStop(0, '#7b5cff'); l.addColorStop(1, '#35c9f0'); g.fillStyle = l; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118); g.fillStyle = '#fff'; g.font = '900 92px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); }));
    const cubeG = geo(new T3.BoxGeometry(.85, .85, .85)), cubeM = bas(0xffffff, { map: qt, transparent: true, opacity: .93 }), cubes = s0.items ? T.boxes.map(q => { const m = new T3.Mesh(cubeG, cubeM); m.position.set(q.x, .85, q.y); if (over) m.scale.setScalar(1.7); scene.add(m); return m; }) : [];

    /* voitures */
    const rr = (w, h, r) => { const q = new T3.Shape(); q.moveTo(-w / 2 + r, -h / 2); q.lineTo(w / 2 - r, -h / 2); q.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); q.lineTo(w / 2, h / 2 - r); q.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); q.lineTo(-w / 2 + r, h / 2); q.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); q.lineTo(-w / 2, -h / 2 + r); q.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return q; };
    const slab = (w, d, h, r, b) => { const g = new T3.ExtrudeGeometry(rr(w, d, r), { depth: h, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 }); g.rotateX(-Math.PI / 2); return geo(g); };
    const G = { body: slab(1.62, .84, .2, .3, .09), nose: slab(.62, .7, .1, .2, .08), tub: slab(.62, .56, .14, .22, .06), wh: geo(Cy(.25, .25, .22, 16).rotateX(Math.PI / 2)), hub: geo(Cy(.12, .12, .24, 10).rotateX(Math.PI / 2)), wing: geo(new T3.BoxGeometry(.28, .06, 1.05)), strut: geo(new T3.BoxGeometry(.06, .3, .06)), lamp: geo(Sp(.1, 8, 6)), stripe: geo(new T3.BoxGeometry(1.66, .012, .16)), fire: geo(Co(.15, .8, 8).rotateZ(Math.PI / 2)), sh: geo(new T3.CircleGeometry(1, 24)), bub: geo(Sp(1.35, 20, 14)) };
    const mk = { tyre: lam(0x20222e), hub: lam(0xe8ecf4), dark: lam(0x2b2d42), white: lam(0xffffff), lamp: bas(0xfff6c0), tail: bas(0xff3b4e), fire: bas(0xffa31a, { transparent: true, opacity: .9 }), shade: bas(0x000000, { transparent: true, opacity: .26, depthWrite: false }), bub: keep(new T3.MeshLambertMaterial({ color: 0x9fe8ff, transparent: true, opacity: .34, emissive: 0x2b88aa, depthWrite: false })) };
    const cars = s0.players.map(pl => {
      const g = new T3.Group(), body = new T3.Group(), col = new T3.Color(pl.color), paint = lam(col), deep = lam(col.clone().multiplyScalar(.72)), add = (geom, m, x, y, z) => { const o = new T3.Mesh(geom, m); o.position.set(x, y, z); body.add(o); return o; };
      add(G.body, paint, 0, .27, 0); add(G.nose, paint, .42, .52, 0); add(G.tub, mk.dark, -.18, .5, 0); add(G.stripe, mk.white, 0, .6, 0).visible = true;
      add(G.wing, deep, -.82, .98, 0); add(G.strut, mk.dark, -.8, .8, .32); add(G.strut, mk.dark, -.8, .8, -.32);
      [-1, 1].forEach(q => { add(G.lamp, mk.lamp, .88, .42, q * .28); add(G.lamp, mk.tail, -.88, .42, q * .3); });
      const wheels = [[.52, .52], [.52, -.52], [-.52, .52], [-.52, -.52]].map(([x, z]) => { const w = new T3.Group(); w.add(new T3.Mesh(G.wh, mk.tyre), new T3.Mesh(G.hub, mk.hub)); w.position.set(x, .25, z); body.add(w); return w; });
      const fire = [-.2, .2].map(z => { const f = add(G.fire, mk.fire, -1.3, .42, z); f.rotation.y = Math.PI; f.visible = false; return f; });
      const face = new T3.Sprite(keep(new T3.SpriteMaterial({ map: B.emojiTex(pl.avatar), transparent: true }))); face.scale.setScalar(over ? 1.2 : .98); face.position.set(-.15, over ? 1.35 : 1.12, 0); face.renderOrder = 3;
      const shade = new T3.Mesh(G.sh, mk.shade); shade.rotation.x = -Math.PI / 2; shade.scale.set(1.12, .72, 1); shade.position.y = .055;
      const bub = new T3.Mesh(G.bub, mk.bub); bub.position.y = .6; bub.visible = false;
      g.add(shade, body, face, bub); if (over) g.scale.setScalar(CS); scene.add(g);
      return { g, body, wheels, fire, bub, face, roll: 0, lean: 0, skid: 0 };
    });
    /* fumée, traces de pneus, objets au sol */
    const puffT = keep(B.canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#ffffffee'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));
    const puffs = Array.from({ length: 46 }, () => { const p = new T3.Sprite(keep(new T3.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false }))); p.visible = false; scene.add(p); return p; }); let pi = 0;
    const puff = (x, y, z, sz, c, life) => { const p = puffs[pi++ % puffs.length]; p.visible = true; p.position.set(x, y, z); p.material.color.set(c); p.userData = { t: performance.now(), life, sz }; };
    const NS = 220, skid = new T3.InstancedMesh(geo(new T3.PlaneGeometry(.4, .17)), bas(0x000000, { transparent: true, opacity: id === 'neige' ? .12 : .26, depthWrite: false }), NS); skid.frustumCulled = false; let si = 0; for (let k = 0; k < NS; k++) { M4.makeScale(0, 0, 0); skid.setMatrixAt(k, M4); } scene.add(skid);
    const flat = new T3.Quaternion().setFromAxisAngle(new T3.Vector3(1, 0, 0), -Math.PI / 2), one = new T3.Vector3(1, 1, 1);
    const mark = (x, z, a) => { Q.setFromAxisAngle(UPV, -a).multiply(flat); M4.compose(new T3.Vector3(x, .058, z), Q, one); skid.setMatrixAt(si++ % NS, M4); skid.instanceMatrix.needsUpdate = true; };
    const things = new Map(), balG = geo(Sp(.48, 14, 10)), balM = lam(0x35a7ff, { emissive: 0x0a3a66 });
    const oilT = keep(B.canvasTex(128, 128, g => { g.fillStyle = '#1a1426'; [[64, 64, 44], [34, 52, 22], [96, 74, 24], [70, 96, 20], [52, 28, 17]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); g.lineWidth = 6; g.lineCap = 'round'; [['#8b6bff', 30], ['#35c9f0', 22], ['#ff7bd0', 14]].forEach(([c, r]) => { g.strokeStyle = c + '99'; g.beginPath(); g.arc(60, 60, r, 3.3, 4.9); g.stroke(); }); })), oilG = geo(new T3.PlaneGeometry(2.7, 2.7).rotateX(-Math.PI / 2)), oilM = bas(0xffffff, { map: oilT, transparent: true, depthWrite: false });
    const ghosts = new Map(), ghost = m => { let q = ghosts.get(m); if (!q) { q = keep(m.clone()); q.transparent = true; q.opacity = .28; q.depthWrite = false; ghosts.set(m, q); } return q; };
    const tag = cars.map(() => { const o = new T3.Sprite(keep(new T3.SpriteMaterial({ map: B.emojiTex('🌟'), transparent: true, depthTest: false }))); o.visible = false; o.renderOrder = 6; scene.add(o); return o; }), RAIN = ['#ff5d8f', '#ffc928', '#59d66b', '#35c9f0', '#9b6bff'];
    function thing(key, kind) { let o = things.get(key); if (!o) { if (kind === 'h') { o = new T3.Mesh(oilG, oilM); o.renderOrder = 1; if (over) o.scale.setScalar(1.2); } else if (kind === 'b') { o = new T3.Sprite(keep(new T3.SpriteMaterial({ map: B.emojiTex('🍌'), transparent: true }))); o.scale.setScalar(over ? 2.2 : 1.1); } else { o = new T3.Mesh(balG, balM); if (over) o.scale.setScalar(1.9); } scene.add(o); things.set(key, o); } o.userData.on = 1; return o; }

    const cp = new T3.Vector3(), lk = new T3.Vector3(); let ca = null, fov = 62, shake = 0;
    function fit() {   // vue d'en haut : la caméra au plus près, tout le circuit dans l'image
      const e = 1.18, pts = []; for (let k = 0; k < T.N; k += 6) [-WALL - .5, WALL + .5].forEach(d => { const p = C.at(T, k, d); pts.push(new T3.Vector3(p[0], 0, p[1])); }); let mx = 0, mz = 0, lo = 20, hi = 260; const xs = pts.map(p => p.x), zs = pts.map(p => p.z); mx = (Math.min(...xs) + Math.max(...xs)) / 2; mz = (Math.min(...zs) + Math.max(...zs)) / 2;
      for (let k = 0; k < 22; k++) { const d = (lo + hi) / 2; cam.position.set(mx, Math.sin(e) * d, mz + Math.cos(e) * d); cam.lookAt(mx, 0, mz + .6); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); if (pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < .985 && Math.abs(v.y) < .97; })) hi = d; else lo = d; }
      cam.position.set(mx, Math.sin(e) * hi, mz + Math.cos(e) * hi); cam.lookAt(mx, 0, mz + .6);
    }
    let vw = 1; const size = () => { const w = host.clientWidth || 300, h = host.clientHeight || 260; R.setSize(w, h, false); R.domElement.style.cssText = 'display:block;width:100%;height:100%'; vw = w / h; cam.aspect = vw; cam.updateProjectionMatrix(); if (over) fit(); };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null; if (ro) ro.observe(host); size();
    let lastT = performance.now();
    function frame(s, P, clock) {
      const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      P.forEach((p, i) => {
        const o = cars[i], c = s.c[i], v = Math.hypot(c.vx, c.vy), spin = c.sp > clock, on = c.bo > clock && v > 3, st = p.st;
        o.g.position.set(p.x, 0, p.y); o.g.rotation.y = -p.a;
        o.body.rotation.y = spin ? (c.sp - clock) / 950 * Math.PI * 4 : -(c.dr ? st * .42 : 0) * 1; o.lean += (U.clamp(st * v / 10, -1, 1) * .1 - o.lean) * Math.min(1, dt * 9); o.body.rotation.x = -o.lean; o.body.position.y = Math.abs(Math.sin(now / 45 + i)) * .02 * Math.min(1, v / 5);
        o.roll -= v * dt * 3.4; o.wheels.forEach((w, k) => { w.children[1].rotation.z = o.roll; w.rotation.y = k < 2 ? -st * .4 : 0; });
        o.fire.forEach(f => { f.visible = on; if (on) f.scale.set(.8 + Math.random() * .7, 1, 1); }); o.bub.visible = c.sh > clock;
        const gh = c.fa > clock, star = c.et > clock, tiny = c.mi > clock ? .55 : star ? 1.15 : 1; o.sz = (o.sz || 1) + (tiny - (o.sz || 1)) * Math.min(1, dt * 8); o.g.scale.setScalar(o.sz * (over ? CS : 1));
        if (gh !== !!o.gh) { o.gh = gh; o.body.traverse(m => { if (!m.isMesh) return; if (gh) { m.userData.m0 = m.material; m.material = ghost(m.material); } else if (m.userData.m0) m.material = m.userData.m0; }); }
        o.face.material.opacity = gh ? .45 : c.inv > clock && !spin && Math.floor(now / 80) % 2 ? .4 : 1;
        const em = star ? '🌟' : c.mi > clock ? '⚡' : c.mg > clock ? '🧲' : gh ? '👻' : c.ta > clock ? '🥧' : c.oi > clock ? '💫' : '', tg = tag[i]; tg.visible = !!em; if (em) { if (tg.userData.e !== em) { tg.userData.e = em; tg.material.map = B.emojiTex(em); tg.material.needsUpdate = true; } tg.position.set(p.x, (over ? 4.8 : 2.05) * Math.max(.75, o.sz) + Math.sin(now / 160) * .08, p.y); tg.scale.setScalar(over ? 2.1 : .62); }
        if (star && now - (o.sp || 0) > 45) { o.sp = now; puff(p.x - Math.cos(p.a) * .9 + Math.random() - .5, .3 + Math.random() * .9, p.y - Math.sin(p.a) * .9 + Math.random() - .5, .7, RAIN[Math.floor(Math.random() * 5)], 520); }
        if (c.mg > clock && now - (o.sp || 0) > 60) { o.sp = now; puff(p.x + Math.cos(p.a) * (1.2 + Math.random() * 1.6), .5, p.y + Math.sin(p.a) * (1.2 + Math.random() * 1.6), .45, '#ff5a6a', 260); }
        o.skid += dt; if (o.skid > .035 && v > 3) { o.skid = 0; const bx = p.x - Math.cos(p.a) * .75, by = p.y - Math.sin(p.a) * .75, sx = -Math.sin(p.a) * .45, sy = Math.cos(p.a) * .45, grass = Math.abs(c.d) > HW + .1;
          if (c.dr && Math.abs(st) > .3 || spin) { mark(bx + sx, by + sy, p.a); mark(bx - sx, by - sy, p.a); puff(bx, .3, by, .9, c.ch > 1.4 ? '#ff7bd0' : c.ch > .65 ? '#ffc94d' : '#ffffff', 420); }
          else if (grass) puff(bx, .2, by, .8, th.ground, 380); else if (on) puff(bx, .4, by, .6, '#ffb02e', 260); }
      });
      cubes.forEach((m, j) => { m.visible = s.bx[j] <= clock; m.rotation.y = now / 700 + j; m.position.y = .85 + Math.sin(now / 300 + j) * .1; });
      things.forEach(o => { o.userData.on = 0; }); s.tr.forEach(q => q.t === 'h' ? thing('h' + q.id, 'h').position.set(q.x, .057, q.y) : thing('b' + q.id, 'b').position.set(q.x, .5, q.y)); s.sh.forEach(q => { const o = thing('s' + q.id, 's'); if (!o.userData.go) { o.userData.go = 1; o.position.set(q.x, .6, q.y); } o.position.x += (q.x - o.position.x) * Math.min(1, dt * 18); o.position.z += (q.y - o.position.z) * Math.min(1, dt * 18); o.position.y = .6 + Math.abs(Math.sin(now / 90)) * .25; });
      things.forEach((o, k) => { if (!o.userData.on) { if (k[0] === 's') for (let q = 0; q < 6; q++) puff(o.position.x + Math.random() - .5, .5 + Math.random() * .6, o.position.z + Math.random() - .5, 1.1, '#8fd4ff', 500); scene.remove(o); things.delete(k); } });
      puffs.forEach(p => { if (!p.visible) return; const k = (now - p.userData.t) / p.userData.life; if (k >= 1) { p.visible = false; return; } p.scale.setScalar(p.userData.sz * (.5 + k) * (over ? 1.4 : 1)); p.material.opacity = .75 * (1 - k); p.position.y += dt * .8; });
      if (!over) {
        const p = P[me], c = s.c[me], on = c.bo > clock; if (ca == null) ca = p.a; ca = lerpA(ca, p.a, 1 - Math.exp(-dt * 5.5));
        if (c.bump && c.bump !== frame.b) { frame.b = c.bump; shake = .25; } shake *= .88;
        const tall = vw < 1, D = tall ? 6.4 : 5.2, H = tall ? 4.7 : 3.3; cp.set(p.x - Math.cos(ca) * D, H, p.y - Math.sin(ca) * D); lk.set(p.x + Math.cos(ca) * (tall ? 3.2 : 4), .3, p.y + Math.sin(ca) * (tall ? 3.2 : 4));
        cam.position.set(cp.x + (Math.random() - .5) * shake, cp.y, cp.z + (Math.random() - .5) * shake); cam.lookAt(lk); const F = (tall ? 66 : 58) + (on ? 11 : 0); fov += (F - fov) * Math.min(1, dt * 6); if (Math.abs(cam.fov - fov) > .05) { cam.fov = fov; cam.updateProjectionMatrix(); }
      }
      R.render(scene, cam);
    }
    return { frame, dispose() { if (ro) ro.disconnect(); bin.forEach(d => { try { d.dispose(); } catch (e) { } }); R.dispose(); try { R.forceContextLoss(); } catch (e) { } R.domElement.remove(); } };
  }

  /* ---------- vue à plat (téléphones sans 3D), et petite carte ---------- */
  function mapCv(tk, px, bare) {
    const T = C.track(tk), th = TH[T.D.id], c = document.createElement('canvas'); c.width = Math.round(MW * px); c.height = Math.round(MH * px); const g = c.getContext('2d'); g.scale(px, px); g.translate(MW / 2, MH / 2);
    const path = () => { g.beginPath(); for (let k = 0; k < T.N; k++) g.lineTo(T.X[k], T.Y[k]); g.closePath(); }; g.lineJoin = 'round';
    if (bare) { path(); g.lineWidth = 7; g.strokeStyle = '#0b1026'; g.stroke(); path(); g.lineWidth = 4.2; g.strokeStyle = '#fff'; g.stroke(); return c; }
    g.fillStyle = th.ground; g.fillRect(-MW / 2, -MH / 2, MW, MH); [[WALL * 2 + .5, th.wall[0]], [WALL * 2, th.grass], [HW * 2 + .2, th.curb[1]], [HW * 2 - .4, th.road]].forEach(([w, col]) => { path(); g.lineWidth = w; g.strokeStyle = col; g.stroke(); }); path(); g.setLineDash([1.5, 1.5]); g.lineWidth = .14; g.strokeStyle = th.line; g.stroke(); g.setLineDash([]);
    g.save(); g.translate(T.X[0], T.Y[0]); g.rotate(T.A[0]); for (let r = 0; r < 2; r++) for (let q = 0; q < 8; q++) { g.fillStyle = (r + q) % 2 ? '#15151f' : '#fff'; g.fillRect(r * .5, -HW + q * HW / 4, .5, HW / 4); } g.restore();
    T.pads.forEach(q => { g.save(); g.translate(q.x, q.y); g.rotate(q.a); g.fillStyle = '#ff7b00'; g.fillRect(-1, -1, 2, 2); g.strokeStyle = '#ffe066'; g.lineWidth = .3; [-.6, .1].forEach(x => { g.beginPath(); g.moveTo(x, -.7); g.lineTo(x + .6, 0); g.lineTo(x, .7); g.stroke(); }); g.restore(); });
    return c;
  }
  function make2D(host, s0, me) {
    const cv = U.h('canvas'), T = C.track(s0.tk), bg = mapCv(s0.tk, 22); cv.style.cssText = 'display:block;width:100%;height:100%'; host.prepend(cv); const g = cv.getContext('2d'); let ca = null;
    return {
      dispose() { cv.remove(); },
      frame(s, P, clock) {
        const w = host.clientWidth, h = host.clientHeight, k = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * k)) cv.width = Math.round(w * k); if (cv.height !== Math.round(h * k)) cv.height = Math.round(h * k);
        g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = TH[T.D.id].ground; g.fillRect(0, 0, cv.width, cv.height); const over = me < 0, z = over ? Math.min(cv.width / MW, cv.height / MH) : Math.min(cv.width, cv.height) / 15;
        g.translate(cv.width / 2, cv.height * (over ? .5 : .62)); g.scale(z, z); if (!over) { const p = P[me]; ca = ca == null ? p.a : lerpA(ca, p.a, .14); g.rotate(-ca - Math.PI / 2); g.translate(-p.x, -p.y); }
        g.drawImage(bg, -MW / 2, -MH / 2, MW, MH); g.textAlign = 'center'; g.textBaseline = 'middle'; const em = (e, x, y, sz) => { g.save(); g.translate(x, y); if (!over) g.rotate(ca + Math.PI / 2); g.scale(sz / 40, sz / 40); g.font = '40px sans-serif'; g.fillStyle = '#fff'; g.fillText(e, 0, 3); g.restore(); };
        if (s.items) T.boxes.forEach((q, j) => { if (s.bx[j] <= clock) em('🎁', q.x, q.y, over ? 2 : 1.1); }); s.tr.forEach(q => { if (q.t === 'h') { g.fillStyle = '#1a1426'; g.beginPath(); g.ellipse(q.x, q.y, 1.25, .95, .5, 0, 7); g.fill(); } else em('🍌', q.x, q.y, over ? 2.2 : 1.1); }); s.sh.forEach(q => em('🎈', q.x, q.y, over ? 2.2 : 1.2));
        P.forEach((p, i) => { const c = s.c[i], q = (over ? 1.9 : 1) * (c.mi > clock ? .6 : c.et > clock ? 1.15 : 1), sig = c.et > clock ? '🌟' : c.mi > clock ? '⚡' : c.mg > clock ? '🧲' : c.ta > clock ? '🥧' : c.oi > clock ? '💫' : ''; g.globalAlpha = c.fa > clock ? .4 : 1; g.save(); g.translate(p.x, p.y); g.rotate(p.a + (c.sp > clock ? (c.sp - clock) / 76 : 0)); g.scale(q, q); g.fillStyle = '#20222e'; [[.5, .5], [.5, -.5], [-.5, .5], [-.5, -.5]].forEach(([x, y]) => g.fillRect(x - .22, y - .12, .44, .24)); if (c.bo > clock) { g.fillStyle = '#ffa31a'; g.beginPath(); g.moveTo(-.8, -.3); g.lineTo(-1.6 - Math.random() * .5, 0); g.lineTo(-.8, .3); g.fill(); } g.fillStyle = s.players[i].color; g.strokeStyle = '#0006'; g.lineWidth = .06; g.beginPath(); g.moveTo(-.85, -.42); g.lineTo(.5, -.42); g.quadraticCurveTo(1, 0, .5, .42); g.lineTo(-.85, .42); g.closePath(); g.fill(); g.stroke(); if (c.sh > clock) { g.strokeStyle = '#9fe8ff'; g.lineWidth = .15; g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.stroke(); } g.restore(); em(s.players[i].avatar, p.x, p.y, over ? 1.7 : .8); g.globalAlpha = 1; if (sig) em(sig, p.x + (over ? 1.8 : .9), p.y, over ? 1.8 : .8); });
      },
    };
  }

  const view = root => root.querySelector('.co-view');
  // tarte à la crème sur l'écran : elle coule puis disparaît
  function splat(box, ms) {
    const old = box.querySelector('.co-splat'); if (old) old.remove(); const e = U.h('div.co-splat'); let h = '';
    [[24, 34, 17], [62, 26, 21], [44, 60, 15], [80, 56, 14], [10, 66, 11]].forEach(([x, y, r], k) => { let b = ''; for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283 + k, d = r * (.75 + (q * 7 + k * 3) % 5 * .1); b += '<circle cx="' + (Math.cos(a) * d).toFixed(1) + '" cy="' + (Math.sin(a) * d).toFixed(1) + '" r="' + (r * .34).toFixed(1) + '"/>'; } h += '<svg viewBox="-34 -34 68 68" style="left:' + x + '%;top:' + y + '%;animation-delay:' + k * 45 + 'ms"><g fill="#e9d3a6" transform="translate(0 1.6)"><circle r="' + r + '"/>' + b + '</g><g fill="#fffaf0"><circle r="' + r + '"/>' + b + '</g><circle cx="' + -r * .3 + '" cy="' + -r * .3 + '" r="' + r * .22 + '" fill="#fff"/><circle cx="' + r * .25 + '" cy="' + r * .1 + '" r="' + r * .16 + '" fill="#e63946"/></svg>'; });
    e.innerHTML = h; e.style.animationDuration = Math.max(600, ms) + 'ms'; box.append(e); setTimeout(() => e.remove(), Math.max(600, ms));
  }

  /* ---------- volant : inclinaison du téléphone, lue par l'appli Android ---------- */
  const Tilt = {
    SENS: { douce: 42, normale: 30, vive: 20 },   // degrés pour braquer à fond
    can() { try { return !!(Bridge && Bridge.hasTilt && Bridge.hasTilt()); } catch (e) { return false; } },
    on() { return this.can() && Store.get('co_ctl', 'tilt') === 'tilt'; },
    raw() { try { return Bridge.getTilt(); } catch (e) { return 999; } },
    // angle → braquage : petite zone morte, puis progressif
    steer(a) { const m = this.SENS[Store.get('co_sens', 'normale')] || 30, d = 2.5, v = Math.abs(a); return v < d ? 0 : Math.sign(a) * Math.min(1, ((v - d) / (m - d)) ** 1.2); },
  };
  window.__COURSE_TILT = Tilt;

  /* positions lissées entre les derniers états reçus */
  function smooth(root, s) {
    const b = root._buf, now = performance.now(), T = now - root._off - root._lag;
    let j = b.length - 1; while (j > 0 && b[j - 1].t > T) j--;
    const B1 = b[j], A = b[Math.max(0, j - 1)], f = B1.t > A.t ? U.clamp((T - A.t) / (B1.t - A.t), 0, 1.6) : 1;
    return s.c.map((c, i) => { const p = A.c[i], q = B1.c[i]; if (!p || !q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 3) return { x: q[0], y: q[1], a: q[2], st: q[3] }; return { x: p[0] + (q[0] - p[0]) * f, y: p[1] + (q[1] - p[1]) * f, a: lerpA(p[2], q[2], f), st: p[3] + (q[3] - p[3]) * U.clamp(f, 0, 1) }; });
  }

  window.__COURSE_RENDER = function render(root, s, v) {
    const T = C.track(s.tk), hs = v.me.filter(i => !s.players[i].bot), one = hs.length === 1, me = one ? hs[0] : -1, pn = performance.now();
    root._s = s; root._v = v;
    if (root._q !== s.seq || !root._buf) {
      root._q = s.seq; if (!root._buf || root._rn !== s.gameNo + '.' + s.no) { root._buf = []; root._off = null; root._gap = 60; root._rn = s.gameNo + '.' + s.no; }
      const off = pn - s.t; if (root._off == null) root._off = off; else root._off = Math.min(root._off + .4, off); const late = off - root._off; root._gap = Math.max(late, root._gap * .985); root._lag = U.clamp(root._gap + 52, 55, 230);   // plus le réseau est irrégulier, plus on garde de marge
      const last = root._buf[root._buf.length - 1]; if (!last || s.t > last.t) root._buf.push({ t: s.t, c: s.c.map((c, i) => [c.x, c.y, c.a, s.players[i].bot || c.ab ? U.clamp(last && last.c[i] ? C.wrap(c.a - last.c[i][2]) * 7 : 0, -1, 1) : c.st]) }); if (root._buf.length > 9) root._buf.shift();
    }
    const want3d = s.vue !== '2d' && B.canWebGL() && !B.loadThree.failed; if (want3d && !window.THREE) B.loadThree(() => { if (root.isConnected && root._s) { root._key = null; render(root, root._s, root._v); } });
    const use3d = want3d && !!window.THREE, tilt = one && !v.demo && !v.tv && !document.body.classList.contains('tv') && Tilt.on(), key = s.gameNo + '|' + s.no + '|' + hs.join() + '|' + use3d + '|' + tilt;
    if (root._key !== key) {
      if (root._g) { root._g.dispose(); root._g = null; } root._key = key; root.innerHTML = ''; root._btn = {}; root._ev = {};
      const view = U.h('div.co-view'); root._ban = U.h('div.co-ban'); root._sub = U.h('div.co-sub'); root._res = U.h('div.co-res.hidden'); view.append(root._ban, root._sub, root._res);
      const item = p => { const b = U.h('button.co-item', { type: 'button', style: { '--pc': s.players[p].color }, 'aria-label': 'Utiliser l\'objet' }, U.h('span')); b.addEventListener('pointerdown', e => { e.preventDefault(); root._v.send(p, { use: 1 }); b.classList.add('on'); }); ['pointerup', 'pointercancel', 'pointerleave'].forEach(n => b.addEventListener(n, () => b.classList.remove('on'))); root._btn[p] = b; return b; };
      if (hs.length > 1) {
        view.classList.add('all'); root.append(partyLayout(hs, U.h('div.pa-mid.bo-mid.td', null, view), p => { const pl = s.players[p], j = makeJoystick(pl.color, vec => root._v.send(p, { mv: vec }), hs.indexOf(p) % 2 === 1); return U.h('div.pa-pad', { style: { '--pc': pl.color } }, j, U.h('div.pa-side', null, U.h('div.pa-av', null, pl.avatar), s.items ? item(p) : null)); }));
      } else {
        view.classList.add('full'); root.append(view);
        if (one) {
          const st = { l: 0, r: 0, dr: 0 }; let sent = '', tm = null;
          const push = () => { const a = { st: st.r - st.l, dr: st.dr }, k = JSON.stringify(a); if (k !== sent) { sent = k; root._v.send(me, a); } };
          root._stop = () => { st.l = st.r = st.dr = 0; push(); };
          const hold = (cls, k, inner, lab) => { const b = U.h('button.co-b.' + cls, { type: 'button', 'aria-label': lab }); b.innerHTML = inner; const up = () => { if (st[k]) { st[k] = 0; b.classList.remove('on'); push(); } }; b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { } st[k] = 1; b.classList.add('on'); push(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => b.addEventListener(n, up)); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
          const ar = d => '<svg viewBox="0 0 40 40"><path d="' + d + '" fill="#fff" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg>', drift = hold('drift', 'dr', '<i></i><span>💨</span><small>Dérape</small>', 'Déraper'); root._dr = drift;
          // on peut glisser le pouce d'une flèche à l'autre
          const L = U.h('div.co-b.arrow'), RR = U.h('div.co-b.arrow'), wheel = U.h('div.co-wheel', { role: 'group', 'aria-label': 'Tourner' }, L, RR); L.innerHTML = ar('M26 8L12 20L26 32Z'); RR.innerHTML = ar('M14 8L28 20L14 32Z'); let pid = null;
          const mv = e => { if (e.pointerId !== pid) return; const r = wheel.getBoundingClientRect(), q = e.clientX > r.left + r.width / 2; st.r = q ? 1 : 0; st.l = q ? 0 : 1; L.classList.toggle('on', !q); RR.classList.toggle('on', q); push(); }, end = e => { if (e.pointerId !== pid) return; pid = null; st.l = st.r = 0; L.classList.remove('on'); RR.classList.remove('on'); push(); };
          wheel.addEventListener('pointerdown', e => { e.preventDefault(); pid = e.pointerId; try { wheel.setPointerCapture(pid); } catch (er) { } mv(e); }); wheel.addEventListener('pointermove', mv); wheel.addEventListener('pointerup', end); wheel.addEventListener('pointercancel', end);
          window.addEventListener('blur', () => { if (root._stop && root._key === key) { pid = null; root._stop(); } });   // appel, notification : aucune flèche ne reste enfoncée
          root._pos = U.h('div.co-pos'); root._lap = U.h('div.co-lap'); root._mini = U.h('canvas.co-mini', { width: 184, height: Math.round(MH * MK) }); root._mbg = mapCv(s.tk, MK, true);
          const cfg = !v.demo && Tilt.can() ? U.h('button.co-cfg', { type: 'button', 'aria-label': 'Commandes', onclick: () => panel() }, '🎮') : null;
          view.append(...[root._pos, root._lap, root._mini, tilt ? null : wheel, U.h('div.co-right', null, s.items ? item(me) : null, tilt ? null : drift), tilt ? U.h('div.co-left', null, drift) : null, cfg].filter(Boolean));
          // réglages des commandes, propres à ce téléphone
          const panel = () => {
            const old = view.querySelector('.co-set'); if (old) return old.remove();
            const seg = (k, def, L, after) => U.h('div.co-seg', null, L.map(([id, t]) => U.h('button', { type: 'button', class: Store.get(k, def) === id ? 'on' : '', onclick: () => { Store.set(k, id); Sfx.play('tap'); box.remove(); if (after) after(); else panel(); } }, t)));
            const box = U.h('div.co-set', null, U.h('b', null, 'Commandes'), seg('co_ctl', 'tilt', [['tilt', '📱 Pencher'], ['fleches', '◀ ▶ Flèches']], () => { root._stop(); root._key = null; render(root, root._s, root._v); }), tilt ? U.h('b', null, 'Sensibilité') : null, tilt ? seg('co_sens', 'normale', [['douce', 'Douce'], ['normale', 'Normale'], ['vive', 'Vive']]) : null, U.h('button.co-ok', { type: 'button', onclick: () => box.remove() }, 'Fermer')); view.append(box);
          };
          if (tilt) {
            view.classList.add('tilt'); try { Bridge.startTilt(); } catch (e) { } if (window.setOrientation) window.setOrientation('landscape');
            const vol = U.h('div.co-vol', { 'aria-hidden': 'true' }); vol.innerHTML = '<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="24" fill="none" stroke="#17205c" stroke-width="11"/><circle cx="30" cy="30" r="24" fill="none" stroke="#fff" stroke-width="6"/><path d="M8 30H52M30 30V52" stroke="#fff" stroke-width="6"/><circle cx="30" cy="30" r="7" fill="#ff7b00"/><path d="M30 2V12" stroke="#ff7b00" stroke-width="6"/></svg>'; view.append(vol);
            let last = 0, was = 0, lock = false;
            root._poll = now => {
              const a = Tilt.raw(), ok = a !== 999 && isFinite(a), v = ok ? Math.round(Tilt.steer(a) * 50) / 50 : 0; vol.firstChild.style.transform = 'rotate(' + (ok ? a * 1.6 : 0).toFixed(1) + 'deg)';
              // la course part : l'écran ne bascule plus, même très penché
              if (!lock && root._s.phase !== 'end' && innerWidth > innerHeight && root._s.t > root._s.go - 1200) { lock = true; if (window.setOrientation) window.setOrientation('lock'); }
              if (st.r - st.l !== 0 && v === 0 && !was) return;   // clavier
              if (v !== was && (now - last > 45 || v === 0)) { was = v; last = now; st.r = Math.max(0, v); st.l = Math.max(0, -v); push(); }
            };
          } else root._poll = null;
          if (window.__coKey) ['keydown', 'keyup'].forEach(n => document.removeEventListener(n, window.__coKey));
          window.__coKey = e => { if (!root.isConnected || !root._g) return; const k = { ArrowLeft: 'l', q: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowDown: 'dr', Shift: 'dr' }[e.key], u = e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp'; if (!k && !u) return; e.preventDefault(); if (e.repeat) return; if (u) { if (e.type === 'keydown') root._v.send(me, { use: 1 }); return; } st[k] = e.type === 'keydown' ? 1 : 0; push(); };
          ['keydown', 'keyup'].forEach(n => document.addEventListener(n, window.__coKey));
        }
      }
      let g; try { g = use3d ? make3D(view, s, me) : make2D(view, s, me); } catch (e) { console.error(e); B.loadThree.failed = true; root._key = null; return render(root, s, v); } root._g = g; let n = 0;
      const loop = () => {
        if (!view.isConnected || root._key !== key) {
          if (root._g === g) { g.dispose(); root._g = null; }
          // plus aucune course au volant à l'écran : capteur coupé, téléphone de nouveau debout
          if (tilt && !document.querySelector('.co-view.tilt')) { try { Bridge.stopTilt(); } catch (e) { } if (window.setOrientation && !document.querySelector('.ck2-row')) window.setOrientation('portrait'); }
          return;
        }
        if (root._poll && tilt) root._poll(performance.now());
        const q = root._s, P = smooth(root, q); g.frame(q, P, performance.now() - root._off - root._lag);
        if (one && n++ % 3 === 0) { const x = root._mini.getContext('2d'); x.clearRect(0, 0, 184, 184); x.drawImage(root._mbg, 0, 0); P.map((p, i) => i).sort((a, b) => (a === me) - (b === me)).forEach(i => { x.beginPath(); x.arc((P[i].x + MW / 2) * MK, (P[i].y + MH / 2) * MK, i === me ? 11 : 8, 0, 7); x.fillStyle = q.players[i].color; x.fill(); x.lineWidth = 3; x.strokeStyle = i === me ? '#fff' : '#0b1026'; x.stroke(); }); }
        requestAnimationFrame(loop);
      }; loop();
    }
    /* textes, boutons et sons de ce téléphone */
    const N = T.N, set = (e, h) => { if (e && e._h !== h) { e._h = h; e.innerHTML = h; } };
    const my = me >= 0 ? s.c[me] : null, lead = Math.max(...s.c.map(c => c.pr)), lap = c => U.clamp(Math.floor(c.pr / N) + 1, 1, s.laps);
    let big = '', sub = '';
    if (s.phase === 'grid') big = s.cd > 3 ? '' : String(s.cd); else if (s.t < s.go + 800) big = 'Partez !';
    if (s.phase === 'race' && my) { if (my.fin) { big = s.players.length > 1 ? (my.rk === 1 ? '🏆 1er !' : my.rk + 'e !') : '🏁 Arrivée !'; sub = s.players.length > 1 ? 'On attend les autres…' : ''; } else if (my.wrong) sub = '↩️ Demi-tour !'; else if (s.laps > 1 && lap(my) === s.laps && s.t - my.lap0 < 1800) sub = '🔥 Dernier tour !'; }
    else if (s.phase === 'race' && !my) sub = s.t < s.go + 800 ? '' : (s.laps > 1 && lap({ pr: lead }) === s.laps ? '🔥 Dernier tour' : 'Tour ' + lap({ pr: lead }) + ' / ' + s.laps);
    if (s.phase === 'grid' && s.list.length > 1) sub = T.D.e + ' ' + T.D.name + ' · course ' + (s.ti + 1) + '/' + s.list.length; else if (s.phase === 'grid') sub = T.D.e + ' ' + T.D.name;
    if (s.phase === 'grid' && tilt) sub = '📱 Tiens le téléphone comme un volant';
    if (root._ban._k !== big) { root._ban._k = big; root._ban.textContent = big; root._ban.classList.remove('pop'); void root._ban.offsetWidth; root._ban.classList.add('pop'); } set(root._sub, sub); root._sub.classList.toggle('bad', !!(my && my.wrong));
    const res = s.phase === 'end' && s.players.length > 1; root._res.classList.toggle('hidden', !res);
    if (res) set(root._res, '<b>' + T.D.e + ' ' + T.D.name + '</b>' + s.c.map((c, i) => i).sort((a, b) => s.c[a].rk - s.c[b].rk).map(i => '<div style="--pc:' + s.players[i].color + '"><i>' + s.c[i].rk + '</i><span>' + U.esc(s.players[i].avatar) + '</span><em>' + U.esc(s.players[i].name) + '</em><small>' + (s.c[i].fin ? C.secs(s.c[i].fin - s.go) + ' s' : 'pas fini') + '</small>' + (s.list.length > 1 ? '<u>+' + [10, 6, 3, 1][s.c[i].rk - 1] + '</u>' : '') + '</div>').join(''));
    if (my) { set(root._pos, s.players.length > 1 ? my.rk + '<sup>' + (my.rk === 1 ? 'er' : 'e') + '</sup>' : '⏱️ ' + C.secs(Math.max(0, (my.fin || s.t) - s.go)).slice(0, -1)); root._pos.classList.toggle('solo', s.players.length === 1); set(root._lap, 'Tour <b>' + lap(my) + '</b>/' + s.laps); root._dr.classList.toggle('c1', my.ch > .65); root._dr.classList.toggle('c2', my.ch > 1.4); }
    if ((s.fl || 0) !== (root._fl || 0)) { if (root._fl != null || s.fl === 1) { const e = U.h('div.co-flash'); view(root).append(e); setTimeout(() => e.remove(), 620); if (!v.demo) Sfx.play('boom'); } root._fl = s.fl || 0; }
    hs.forEach(p => {
      const c = s.c[p], b = root._btn[p], E = root._ev[p] || (root._ev[p] = { it: c.it, bo: c.bo, sp: c.sp, lap: c.lap || 0 });
      if (b) { set(b.firstChild, c.it ? C.ITEMS[c.it] : ''); b.dataset.n = c.it ? C.INAME[c.it] : ''; b.classList.toggle('full', !!c.it); }
      if (p === me && c.ta > (E.ta || 0) + 300) splat(view(root), c.ta - s.t); if (p === me && !(c.ta > s.t)) { const q = root.querySelector('.co-splat'); if (q && c.et > s.t) q.remove(); }
      if (v.demo) { E.ta = c.ta; return; }
      if (c.oi > (E.oi || 0) + 300 || c.mi > (E.mi || 0) + 300 || c.ta > (E.ta || 0) + 300) { Sfx.play('down'); vibrate(80); } if (c.et > (E.et || 0) + 300) Sfx.play('win'); if (c.mg > (E.mg || 0) + 300 || c.fa > (E.fa || 0) + 300) Sfx.play('up'); Object.assign(E, { oi: c.oi, mi: c.mi, ta: c.ta, et: c.et, mg: c.mg, fa: c.fa });
      if (c.it && !E.it) Sfx.play('eat'); if (c.bo > E.bo + 300) Sfx.play('up'); if (c.sp > E.sp) { Sfx.play('down'); vibrate(120); } if (c.sh && !E.sh) Sfx.play('good'); if ((c.lap || 0) > E.lap && !c.fin) Sfx.play('crown');
      Object.assign(E, { it: c.it, bo: c.bo, sp: c.sp, sh: c.sh, lap: c.lap || 0 });
    });
  };
})();
