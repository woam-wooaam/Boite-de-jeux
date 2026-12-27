/* Tout-terrain — affichage. Une vue par joueur de l'écran, de côté, en 3D (three.js) ; dessin à plat si l'appareil ne sait pas faire.
   Seul sur son téléphone : les autres 4x4 apparaissent en transparence. */
'use strict';
(function () {
  const Q = window.__QUATRE, { DX, X0, R, AX, AY } = Q, CH = 30;   // CH : colonnes par morceau de terrain
  const TH = {
    foret: { sky: ['#6ec3ff', '#dff4ff'], far: ['#7fb58c', '#5f9d74'], top: 0x7cc653, topB: 0x6ab545, back: 0x5da23f, dirt: 0xa06a3c, deep: 0x6f4526, track: 0xb98a56, rock: 0x8d95a3, dust: '#c9a26b' },
    desert: { sky: ['#ffb45e', '#ffe9c4'], far: ['#e08a52', '#c96f3f'], top: 0xf0c67a, topB: 0xe6b866, back: 0xe0ac58, dirt: 0xd08a4a, deep: 0xa8622f, track: 0xf7d79a, rock: 0xb5673a, dust: '#f0cf92' },
    neige: { sky: ['#8fbdf0', '#f1f8ff'], far: ['#c9def2', '#a9c6e4'], top: 0xffffff, topB: 0xeaf3fc, back: 0xdce9f7, dirt: 0xa9c3dc, deep: 0x7d9dbd, track: 0xd5e6f6, rock: 0x7f92a8, dust: '#ffffff' },
    lune: { sky: ['#0b0f2b', '#2b2f63'], far: ['#4a4f7c', '#3a3e68'], top: 0xc3c6d8, topB: 0xb3b7cc, back: 0x9da1ba, dirt: 0x83879f, deep: 0x5a5e78, track: 0xd3d6e4, rock: 0x767a94, dust: '#d9dbe8' },
  };
  const lerpA = (a, b, f) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * f;

  function make3D(host, s0) {
    const T3 = THREE, B = window.BJ3D, T = Q.track(s0), th = TH[s0.bio], bin = [], keep = o => (bin.push(o), o), W = window.Perso3D, S = W.shapes(T3);
    const Rr = new T3.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); let ratio = Math.min(2, window.devicePixelRatio || 1); Rr.setPixelRatio(ratio); Rr.autoClear = false; host.prepend(Rr.domElement);
    const scene = new T3.Scene(); scene.fog = new T3.Fog(th.sky[1], 26, 78);
    scene.add(new T3.HemisphereLight(0xffffff, s0.bio === 'lune' ? 0x3a3f70 : 0xb7a88c, s0.bio === 'lune' ? 1.5 : 1.9)); const sun = new T3.DirectionalLight(0xfff0d2, 2); sun.position.set(-5, 9, 8); scene.add(sun);
    const VM = keep(new T3.MeshLambertMaterial({ vertexColors: true })), lam = (c, x) => keep(new T3.MeshLambertMaterial(Object.assign({ color: c }, x))), bas = (c, x) => keep(new T3.MeshBasicMaterial(Object.assign({ color: c }, x)));
    const cam = new T3.PerspectiveCamera(36, 1, 0.5, 140);
    /* ciel et montagnes au loin : ils suivent la caméra, avec un léger décalage */
    const skyT = keep(B.canvasTex(8, 256, g => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, th.sky[0]); l.addColorStop(1, th.sky[1]); g.fillStyle = l; g.fillRect(0, 0, 8, 256); }));
    const sky = new T3.Mesh(keep(new T3.PlaneGeometry(900, 130)), keep(new T3.MeshBasicMaterial({ map: skyT, fog: false, depthWrite: false }))); sky.renderOrder = -3; scene.add(sky);
    const rf = Q.rng(99), ridge = k => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = th.far[k]; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) { const u = x / 1024 * 6.2832; g.lineTo(x, 128 + (k ? 34 : 0) - Math.abs(Math.sin(u * (k ? 3 : 2) + k)) * 62 - Math.sin(u * 5 + 2 * k) * 16 - Math.abs(Math.sin(u * 9)) * 12); } g.lineTo(1024, 256); g.fill();
      if (s0.bio === 'lune' && !k) { g.fillStyle = '#fff'; for (let q = 0; q < 70; q++) g.fillRect(rf() * 1024, rf() * 70, 2, 2); }
      const t = keep(new T3.CanvasTexture(c)); t.wrapS = T3.RepeatWrapping; if ('colorSpace' in t) t.colorSpace = T3.SRGBColorSpace; t.repeat.set(4.2, 1); return t; };
    const far = [0, 1].map(k => { const m = new T3.Mesh(keep(new T3.PlaneGeometry(570, 34)), keep(new T3.MeshBasicMaterial({ map: ridge(k), transparent: true, fog: false, depthWrite: false }))); m.renderOrder = -2 + k * 0.5; scene.add(m); return m; });
    const orb = new T3.Mesh(keep(new T3.CircleGeometry(s0.bio === 'lune' ? 5 : 3.6, 32)), keep(new T3.MeshBasicMaterial({ color: s0.bio === 'lune' ? 0x5aa9ff : 0xfff3c4, fog: false, depthWrite: false }))); orb.renderOrder = -2.5; scene.add(orb);

    /* terrain, par morceaux créés à l'approche */
    const chunks = new Map(), box = S.box, ball = S.lite, cone = S.cone, cyl = S.cyl;
    const signT = new Map(), signTex = t => { if (!signT.has(t)) signT.set(t, keep(B.canvasTex(256, 128, g => { g.fillStyle = '#fff6df'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#7a4a1e'; g.lineWidth = 12; g.strokeRect(6, 6, 244, 116); g.fillStyle = '#4a2a0c'; g.font = '900 74px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 128, 68, 226); }))); return signT.get(t); };
    const signG = keep(new T3.PlaneGeometry(1.9, 0.95)), record = s0.players.length === 1 ? Store.get('quatre_' + s0.bio + s0.tank, 0) : 0;
    const backH = (x, z) => Math.sin(x * 0.11 + z * 0.3) * 0.5 - z * 0.09 + Math.sin(x * 0.043) * 0.8 * Math.min(1, -z / 8);
    function chunk(k) {
      const g = new T3.Group(), rnd = Q.rng(1 + (s0.seed % 1e6) + k * 7919), cols = [], i0 = k * CH; let prev = null;
      for (let i = Math.max(0, i0); i <= Math.min(T.n, i0 + CH); i++) { const gp = T.ob.find(o => o.k === 'g' && i > o.a && i < o.b); if (gp) { if (i === gp.a + 1) { cols.push([gp.a * DX + 0.15, gp.y - 6, 1], [gp.b * DX - 0.15, gp.y - 6, 1]); } } else cols.push([i * DX, T.H[i], 0]); }
      if (k === 0) cols.unshift([-14, T.H[0], 0]); else if (i0 > 0 && cols.length && cols[0][0] > i0 * DX + 0.01) { const gp = T.gapAt(i0 * DX) || T.ob.find(o => o.k === 'g' && i0 >= o.a && i0 <= o.b); if (gp) cols.unshift([i0 * DX, gp.y - 6, 1]); }
      const pos = [], col = [], c = new T3.Color(), zs = [1.9, 1.5, -1.5, -2.2, -6, -13, -26];
      const quad = (a, b, e, f, h) => { c.set(h); [a, b, e, e, b, f].forEach(p => { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }); };
      const inMud = x => T.ob.find(o => o.k === 'm' && x >= o.x - 0.2 && x <= o.x + o.w + 0.2);
      cols.forEach((p, i) => {
        if (prev) {
          const x0 = prev[0], x1 = p[0], alt = Math.floor(x0 / 3) % 2, deep = prev[2] || p[2], y = (q, z) => q[1] + (z < -2 && !q[2] ? backH(q[0], z + 2.2) : z < -2 ? backH(q[0], z + 2.2) : 0);
          for (let j = 0; j < zs.length - 1; j++) { const za = zs[j], zb = zs[j + 1], cc = deep ? th.deep : j === 1 ? (inMud((x0 + x1) / 2) ? 0x5b3a20 : th.track) : j < 3 ? (alt ? th.top : th.topB) : j === 3 ? (alt ? th.topB : th.back) : th.back; quad([x0, y(prev, za), za], [x1, y(p, za), za], [x0, y(prev, zb), zb], [x1, y(p, zb), zb], cc); }
          // coupe du sol, vue de face
          quad([x0, prev[1] - 0.45, 1.9], [x1, p[1] - 0.45, 1.9], [x0, prev[1], 1.9], [x1, p[1], 1.9], deep ? th.deep : th.topB); quad([x0, prev[1] - 1.7, 1.9], [x1, p[1] - 1.7, 1.9], [x0, prev[1] - 0.45, 1.9], [x1, p[1] - 0.45, 1.9], th.dirt); quad([x0, Math.min(prev[1], p[1]) - 16, 1.9], [x1, Math.min(prev[1], p[1]) - 16, 1.9], [x0, prev[1] - 1.7, 1.9], [x1, p[1] - 1.7, 1.9], th.deep);
        }
        prev = p;
      });
      const own = [], geo = new T3.BufferGeometry(); own.push(geo); geo.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new T3.Float32BufferAttribute(col, 3)); geo.computeVertexNormals(); g.add(new T3.Mesh(geo, VM));
      /* décor et rochers : une seule forme par morceau */
      const P = [], x0 = i0 * DX, x1 = (i0 + CH) * DX, gY = (x, z) => T.at(x) + (z < -2 ? backH(x, z + 2.2) : 0), clear = x => !T.ob.some(o => (o.k === 'g' || o.k === 'e') && x > o.x - 2 && x < o.x + o.w + 2);
      T.ob.forEach(o => { if (o.k === 'r' && o.x < x1 && o.x + o.w >= x0) o.p.forEach(([q, r], n) => { const x = o.x + q; if (x < x0 || x >= x1) return; const y = T.at(x) - r * 0.38; [-1, 0, 1].forEach(z => P.push([ball, n % 2 ? th.rock : new T3.Color(th.rock).multiplyScalar(0.88), x, y, z * 0.95, [z, n, z * 2], [r * 1.02, r * 1.02, 0.62]])); }); });
      for (let n = 0; n < 9; n++) {
        const x = x0 + rnd() * CH * DX, z = -4 - rnd() * 16, s = 0.8 + rnd() * 0.8, f = rnd(); if (!clear(x) || x < 0) continue; const y = gY(x, z);
        if (s0.bio === 'foret') { if (f < 0.6) { P.push([cyl, 0x7a4d28, x, y + 0.5 * s, z, null, [0.16 * s, 1.1 * s, 0.16 * s]]); [[1.25, 1.7, 1.5], [1, 1.5, 2.4], [0.7, 1.2, 3.2]].forEach(([w, h, q], j) => P.push([cone, [0x2f7d4a, 0x38905a, 0x46a468][j], x, y + q * s, z, null, [w * s, h * s, w * s]])); } else if (f < 0.85) P.push([cyl, 0x8d5a2b, x, y + 0.7 * s, z, null, [0.18 * s, 1.5 * s, 0.18 * s]], [ball, 0x55b04b, x, y + 2.1 * s, z, null, [1.15 * s, 1.05 * s, 1 * s]], [ball, 0x69c25c, x + 0.6 * s, y + 2.6 * s, z + 0.3, null, 0.7 * s]); else P.push([ball, th.rock, x, y + 0.1, z, [f, x, 0], [0.8 * s, 0.6 * s, 0.7 * s]]); }
        else if (s0.bio === 'desert') { if (f < 0.55) { const h = 2.2 * s; P.push([S.limb, 0x4f9a52, x, y + h * 0.5, z, null, [0.27 * s, h * 0.27, 0.27 * s]], [S.limb, 0x4f9a52, x + 0.55 * s, y + h * 0.62, z, null, [0.16 * s, 0.22 * s, 0.16 * s]], [cyl, 0x4f9a52, x + 0.3 * s, y + h * 0.42, z, [0, 0, 1.57], [0.13 * s, 0.6 * s, 0.13 * s]]); } else if (f < 0.75) P.push([cyl, 0xc9743f, x, y + 1.6 * s, z - 5, null, [2.6 * s, 4.6 * s, 2 * s]], [cyl, 0xdb8a50, x, y + 4.1 * s, z - 5, null, [2.3 * s, 0.7 * s, 1.8 * s]]); else P.push([ball, th.rock, x, y + 0.1, z, [f, x, 0], [0.9 * s, 0.6 * s, 0.7 * s]]); }
        else if (s0.bio === 'neige') { if (f < 0.75) { P.push([cyl, 0x6b4526, x, y + 0.4 * s, z, null, [0.16 * s, 0.9 * s, 0.16 * s]]); [[1.25, 1.6, 1.4], [0.98, 1.4, 2.2]].forEach(([w, h, q]) => P.push([cone, 0x2f7a66, x, y + q * s, z, null, [w * s, h * s, w * s]], [cone, 0xffffff, x, y + (q + 0.28) * s, z, null, [w * 0.72 * s, h * 0.66 * s, w * 0.72 * s]])); P.push([cone, 0xffffff, x, y + 3 * s, z, null, [0.62 * s, 1.1 * s, 0.62 * s]]); } else P.push([ball, 0xffffff, x, y + 0.35 * s, z, null, 0.55 * s], [ball, 0xffffff, x, y + 1.05 * s, z, null, 0.4 * s], [cone, 0xff8a3d, x, y + 1.08 * s, z + 0.45 * s, [1.57, 0, 0], [0.07, 0.4 * s, 0.07]], [cyl, 0x23233a, x, y + 1.5 * s, z, null, [0.28 * s, 0.3 * s, 0.28 * s]]); }
        else if (f < 0.5) P.push([S.ring, 0x9095ac, x, y + 0.05, z, [1.57, 0, 0], [1.3 * s, 1.1 * s, 0.7]], [cyl, 0x74788f, x, y - 0.02, z, null, [1.2 * s, 0.08, 1 * s]]); else P.push([ball, th.rock, x, y + 0.15, z, [f, x, 1], [0.9 * s, 0.75 * s, 0.8 * s]]);
      }
      for (let n = 0; n < 10; n++) { const x = x0 + rnd() * CH * DX, z = 1.62 + rnd() * 0.16, h = 0.16 + rnd() * 0.22; if (x > 1 && clear(x) && s0.bio !== 'lune') P.push([cone, s0.bio === 'neige' ? 0xf4faff : s0.bio === 'desert' ? 0xb79a4e : 0x4f9e3a, x, T.at(x) + h * 0.4, z, [0, 0, (rnd() - 0.5) * 0.5], [0.06, h, 0.05]]); }
      // panneaux tous les 100 m, départ, record
      const sg = (d, t) => { const x = X0 + d; if (x < x0 || x >= x1) return; const y = gY(x, -2.4); P.push([box, 0x7a4a1e, x, y + 0.8, -2.45, null, [0.13, 1.7, 0.1]]); const m = new T3.Mesh(signG, keep(new T3.MeshBasicMaterial({ map: signTex(t) }))); m.position.set(x, y + 1.75, -2.38); g.add(m); };
      sg(0, 'DÉPART'); for (let d = 100; d < 1900; d += 100) sg(d, d + ' m'); if (record > 8) sg(record, '🏆 ' + record + ' m');
      if (P.length) { const w = W.weld(T3, P); own.push(w); g.add(new T3.Mesh(w, VM)); }
      T.ob.forEach(o => { if (o.k !== 'e' || o.x < x0 || o.x >= x1) return; const pg = new T3.BoxGeometry(o.w + 1.2, 1.6, 9); own.push(pg); const m = new T3.Mesh(pg, water); m.position.set(o.x + o.w / 2, Math.min(T.at(o.x), T.at(o.x + o.w)) - 0.98, -2.62); g.add(m); });
      scene.add(g); return { g, own };
    }
    const water = lam(s0.bio === 'lune' ? 0x9b6bff : 0x36a9e8, { transparent: true, opacity: 0.72, emissive: s0.bio === 'lune' ? 0x3a1f7a : 0x0a3a66 });

    /* le 4x4 : tout en une forme, plus les roues ; le conducteur est une tête de personnage */
    const GM = keep(new T3.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false })), tyreG = keep((() => { const l = [[cyl, 0x23252f, 0, 0, 0, [1.5708, 0, 0], [R, 0.36, R]], [cyl, 0xdfe4ec, 0, 0, 0, [1.5708, 0, 0], [R * 0.52, 0.38, R * 0.52]], [cyl, 0x4a4e5c, 0, 0, 0, [1.5708, 0, 0], [R * 0.2, 0.42, R * 0.2]]]; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; l.push([box, 0x15161d, Math.cos(a) * R * 0.97, Math.sin(a) * R * 0.97, 0, [0, 0, a], [0.1, 0.12, 0.38]]); } for (let k = 0; k < 5; k++) { const a = k / 5 * 6.2832; l.push([box, 0x4a4e5c, Math.cos(a) * R * 0.33, Math.sin(a) * R * 0.33, 0, [0, 0, a], [0.17, 0.05, 0.4]]); } return W.weld(T3, l); })());
    function carShape(pl) {
      const c = new T3.Color(pl.color), d = c.clone().multiplyScalar(0.68), li = c.clone().lerp(new T3.Color(0xffffff), 0.35), K = 0x2a2d3a;
      const L = [[box, K, 0, -0.28, 0, null, [1.9, 0.14, 0.95]], [box, c, 0, 0, 0, null, [2.24, 0.36, 1.26]], [box, c, 0.72, 0.22, 0, null, [0.8, 0.14, 1.16]], [box, li, 0.72, 0.3, 0, null, [0.7, 0.03, 0.34]], [box, d, 0, -0.17, 0, null, [2.3, 0.1, 1.32]],
        [box, K, 1.2, -0.08, 0, null, [0.14, 0.24, 1.3]], [box, K, -1.18, -0.08, 0, null, [0.12, 0.2, 1.3]], [box, 0xd9dee8, 1.13, 0.08, 0, null, [0.05, 0.16, 0.6]]];
      [-1, 1].forEach(q => { L.push([cyl, 0xfff6c0, 1.14, 0.1, q * 0.46, [0, 0, 1.5708], [0.1, 0.06, 0.1]], [box, 0xff3b4e, -1.13, 0.08, q * 0.5, null, [0.04, 0.12, 0.14]], [cyl, K, 0.26, 0.55, q * 0.56, [0, 0, 0.32], [0.035, 0.86, 0.035]], [cyl, K, -0.82, 0.58, q * 0.56, null, [0.035, 0.86, 0.035]], [cyl, K, -0.28, 0.98, q * 0.56, [0, 0, 1.5708], [0.035, 1.14, 0.035]]);
        [-AX, AX].forEach(x => L.push([box, d, x, 0.1, q * 0.68, null, [1.0, 0.09, 0.2]])); });
      L.push([box, d, -0.28, 1, 0, null, [1.05, 0.05, 1.05]], [cyl, 0x23252f, -1.27, 0.24, 0, [0, 0, 1.5708], [0.34, 0.17, 0.34]], [cyl, 0xdfe4ec, -1.34, 0.24, 0, [0, 0, 1.5708], [0.15, 0.08, 0.15]], [box, 0xd62839, -0.62, 1.12, 0.22, null, [0.28, 0.24, 0.2]], [box, 0x8d6e4a, -0.15, 1.1, -0.1, null, [0.5, 0.2, 0.5]], [box, K, -0.62, 0.34, 0, null, [0.16, 0.5, 0.9]], [S.limb, c, -0.36, 0.26, 0.05, null, [0.2, 0.13, 0.2]], [S.ring, K, 0.14, 0.36, 0.05, [0, 1.2, 0], [0.15, 0.15, 0.1]]);
      return keep(W.weld(T3, L));
    }
    const cars = s0.players.map(pl => { const body = carShape(pl), head = keep(W.bust(T3, pl.avatar)); return [VM, GM].map(m => {
      const g = new T3.Group(), b = new T3.Mesh(body, m), h = new T3.Mesh(head, m); h.position.set(-0.34, 0.68, 0.05); h.scale.setScalar(0.62); h.rotation.y = 1.05; g.add(b, h);
      const wh = [0, 1, 2, 3].map(k => { const w = new T3.Mesh(tyreG, m); w.position.z = k < 2 ? 0.66 : -0.66; g.add(w); return w; }); g.visible = false; scene.add(g); return { g, wh, h }; }); });
    const shade = s0.players.map(() => { const m = new T3.Mesh(keep(new T3.CircleGeometry(1, 20)), bas(0x000000, { transparent: true, opacity: 0.24, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(1.35, 0.8, 1); m.visible = false; scene.add(m); return m; });
    const hook = new T3.Mesh(keep(new T3.CylinderGeometry(0.035, 0.035, 14, 6)), bas(0x2a2d3a)); hook.visible = false; scene.add(hook);
    /* rondins, caisses, jerricans : réserve d'objets replacés pour chaque vue */
    const logG = keep(W.weld(T3, [[cyl, 0x8a5a30, 0, 0, 0, [1.5708, 0, 0], [0.28, 2.6, 0.28]], [cyl, 0xe2b77c, 0, 0, 0, [1.5708, 0, 0], [0.235, 2.63, 0.235]], [cyl, 0xb98348, 0, 0, 0, [1.5708, 0, 0], [0.12, 2.65, 0.12]], [box, 0x6f4522, 0.2, 0.2, 0.3, [0, 0, 0.8], [0.1, 0.1, 0.9]]])), crG = keep(W.weld(T3, [[box, 0xc98d4c, 0, 0, 0, null, [0.6, 0.6, 2.1]], ...[-1, 1].flatMap(q => [[box, 0x8f5d2a, q * 0.29, 0, 0, null, [0.08, 0.66, 2.16]], [box, 0x8f5d2a, 0, q * 0.29, 0, null, [0.66, 0.08, 2.16]]]), [box, 0x8f5d2a, 0, 0, 0, [0, 0, 0.785], [0.78, 0.07, 2.14]]]));
    const pool = { l: [], c: [] }, get = (k, i) => pool[k][i] || (pool[k][i] = (() => { const m = new T3.Mesh(k === 'l' ? logG : crG, VM); scene.add(m); return m; })());
    const canG = keep(W.weld(T3, [[box, 0xe63946, 0, 0, 0, null, [0.62, 0.78, 0.34]], [box, 0xb3202e, 0, 0, 0.18, [0, 0, 0.8], [0.7, 0.07, 0.04]], [box, 0xb3202e, 0, 0, 0.18, [0, 0, -0.8], [0.7, 0.07, 0.04]], [box, 0xb3202e, -0.08, 0.46, 0, null, [0.34, 0.07, 0.1]], [cyl, 0xffd447, 0.24, 0.46, 0, null, [0.08, 0.16, 0.08]]])), cans = [0, 1, 2].map(() => { const m = new T3.Mesh(canG, VM); scene.add(m); return m; });
    const haloM = bas(0xffe066, { transparent: true, opacity: 0.35, depthWrite: false }), halo = cans.map(() => { const m = new T3.Mesh(keep(new T3.CircleGeometry(0.75, 24)), haloM); scene.add(m); return m; });
    /* poussière, boue, éclaboussures */
    const pt = keep(B.canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 2, 32, 32, 32); r.addColorStop(0, '#ffffffee'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })), puffs = Array.from({ length: 60 }, () => { const p = new T3.Sprite(keep(new T3.SpriteMaterial({ map: pt, transparent: true, depthWrite: false }))); p.visible = false; scene.add(p); return p; }); let pi = 0;
    const puff = (x, y, z, vx, vy, sz, c, life) => { const p = puffs[pi++ % puffs.length]; p.visible = true; p.position.set(x, y, z); p.material.color.set(c); p.userData = { t: performance.now(), life, sz, vx, vy }; };

    const views = []; let VW = 0, VH = 0, last = performance.now(), slow = 0, nf = 0;
    const size = () => { const w = host.clientWidth || 300, h = host.clientHeight || 260; VW = w; VH = h; Rr.setSize(w, h, false); Rr.domElement.style.cssText = 'display:block;width:100%;height:100%'; };
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(size) : null; if (ro) ro.observe(host); size();
    function frame(s, P, rects, who, clock) {
      const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); if (now - last < 400) { slow += now - last; if (++nf === 60) { if (slow / nf > 36 && ratio > 1) { ratio = 1; Rr.setPixelRatio(1); size(); } slow = nf = 0; } } last = now;
      const need = new Set(); who.forEach((i, n) => { const a = rects[n].w / rects[n].h, half = Math.min(62, 19 + a * 11), w = CH * DX; for (let k = Math.max(0, Math.floor((P[i].x + 3 - half) / w)); k <= Math.floor((P[i].x + 3 + half) / w) && k * CH < T.n; k++) need.add(k); });
      need.forEach(k => { if (!chunks.has(k)) chunks.set(k, chunk(k)); }); chunks.forEach((c, k) => { if (![...need].some(q => Math.abs(q - k) <= 1)) { scene.remove(c.g); c.own.forEach(o => o.dispose()); chunks.delete(k); } });
      // voitures
      P.forEach((p, i) => { const c = s.c[i], since = clock - c.wi, wz = c.wi && since < 900, up = wz ? Math.max(0, 1 - since / 800) * 3.2 : 0; cars[i].forEach((o, m) => { o.g.position.set(p.x, p.y + up, m ? -1.7 : 0); o.g.rotation.z = p.a; o.wh.forEach((w, k) => { const q = p.w[k % 2]; w.position.x = k % 2 ? AX : -AX; w.position.y = q[0]; w.rotation.z = q[1] - p.a; }); o.h.rotation.z = Math.sin(now / 90 + i) * 0.03 * Math.min(1, c.v / 4); });
        shade[i].position.set(p.x, T.at(p.x) + 0.04, 0); shade[i].rotation.y = 0; shade[i].material.opacity = 0.26 * U.clamp(1 - (p.y - T.at(p.x) - 1) / 4, 0, 1);
        const v = views[i] || (views[i] = { t: 0 }); if (now - v.t > 55 && who.includes(i)) { v.t = now; const bx = p.x - 0.95 * Math.cos(p.a), by = p.y - 0.85 - 0.95 * Math.sin(p.a);
          if (!c.air && c.z && c.v > 1) for (let q = 0; q < 2; q++) puff(p.x + (Math.random() - 0.5) * 2, p.y - 0.6, 1 - Math.random() * 2, -c.v * 0.2 + Math.random() - 0.5, 1.6 + Math.random() * 1.6, c.z === 'm' ? 0.45 : 0.6, c.z === 'm' ? '#6b4426' : '#bfe8ff', 520); else if (!c.air && c.g && c.v > 0.6) puff(bx, by, 0.7 - Math.random() * 1.4, -1.2, 0.7, 0.75, th.dust, 560);
          if (c.f > 0 && c.g) puff(p.x - 1.25 * Math.cos(p.a), p.y - 0.15 - 1.25 * Math.sin(p.a), 0.45, -1, 0.5, 0.3, '#8d93a5', 380); } });
      puffs.forEach(p => { if (!p.visible) return; const u = p.userData, k = (now - u.t) / u.life; if (k >= 1) { p.visible = false; return; } p.scale.setScalar(u.sz * (0.5 + k)); p.material.opacity = 0.8 * (1 - k); p.position.x += u.vx * dt; p.position.y += u.vy * dt; u.vy -= 4 * dt; });
      Rr.setScissorTest(true);
      who.forEach((i, n) => {
        const r = rects[n], p = P[i], c = s.c[i], v = views[i], asp = r.w / r.h, tan = Math.tan(18 * Math.PI / 180), wide = who.length > 1 ? 11 : 12.5, D = Math.max(wide / 2 / tan / asp, 6.4 / 2 / tan);
        const lead = U.clamp((c.v || 0) * 0.22, 0, 2.2) + wide * 0.16; v.lx = v.lx == null || Math.abs(v.px - p.x) > 3 ? lead : v.lx + (lead - v.lx) * Math.min(1, dt * 2.5); v.cy = v.cy == null || Math.abs(v.cy - p.y) > 9 ? p.y : v.cy + (p.y - v.cy) * Math.min(1, dt * 5); v.px = p.x;
        const cx = p.x + v.lx; cam.aspect = asp; cam.position.set(cx - 1.2, v.cy + 2.3 + D * 0.1, D); cam.lookAt(cx, v.cy + 2 * D * tan * (asp < 1.2 ? 0.15 : 0.1), 0); cam.updateProjectionMatrix();
        sky.position.set(cx, v.cy + 12, -90); far.forEach((m, k) => { m.position.set(cx, v.cy * 0.8 + 4 - k * 3.5, -84 + k * 4); m.material.map.offset.x = cx * (0.0012 + k * 0.0012); }); orb.position.set(cx + 16, v.cy + 19, -86);
        cars.forEach((o, j) => { o[0].g.visible = j === i; o[1].g.visible = j !== i && Math.abs(P[j].x - p.x) < 24; shade[j].visible = j === i; });
        let nl = 0, nc = 0; c.o.forEach(q => { const k = T.ob[Math.floor(q[0] / 10)].k, m = get(k, k === 'l' ? nl++ : nc++); m.visible = true; m.position.set(q[1], q[2], 0); m.rotation.z = q[3]; }); for (let q = nl; q < pool.l.length; q++) pool.l[q].visible = false; for (let q = nc; q < pool.c.length; q++) pool.c[q].visible = false;
        cans.forEach((m, k) => { const x = T.cans[c.k + k], on = x != null && x - p.x < 26; m.visible = halo[k].visible = on; if (on) { m.position.set(x, T.at(x) + 1.15 + Math.sin(now / 280 + k) * 0.12, 0); m.rotation.y = now / 700; halo[k].position.set(x, T.at(x) + 1.15, -0.5); halo[k].scale.setScalar(1 + Math.sin(now / 200) * 0.08); } });
        const wz = c.wi && clock - c.wi < 900; hook.visible = !!wz; if (wz) hook.position.set(p.x, p.y + 8 + Math.max(0, 1 - (clock - c.wi) / 800) * 3.2, 0);
        const y = VH - r.y - r.h; Rr.setViewport(r.x, y, r.w, r.h); Rr.setScissor(r.x, y, r.w, r.h); Rr.clear(); Rr.render(scene, cam);
      });
    }
    return { frame, dispose() { if (ro) ro.disconnect(); chunks.forEach(c => c.own.forEach(o => o.dispose())); chunks.clear(); bin.forEach(d => { try { d.dispose(); } catch (e) { } }); Rr.dispose(); try { Rr.forceContextLoss(); } catch (e) { } Rr.domElement.remove(); } };
  }

  /* ---------- dessin à plat ---------- */
  function make2D(host, s0) {
    const cv = U.h('canvas'), g = cv.getContext('2d'), T = Q.track(s0), th = TH[s0.bio], hex = c => '#' + ('00000' + c.toString(16)).slice(-6); cv.style.cssText = 'display:block;width:100%;height:100%'; host.prepend(cv);
    return {
      dispose() { cv.remove(); },
      frame(s, P, rects, who) {
        const k = Math.min(2, devicePixelRatio || 1), W = Math.round(host.clientWidth * k), H = Math.round(host.clientHeight * k); if (cv.width !== W) cv.width = W; if (cv.height !== H) cv.height = H;
        who.forEach((i, n) => {
          const r = rects[n], p = P[i], z = r.w * k / 12.5, L = p.x - 4, X = x => (x - L) * z, Y = y => r.h * k * 0.55 - (y - p.y) * z;
          g.save(); g.setTransform(1, 0, 0, 1, r.x * k, r.y * k); g.beginPath(); g.rect(0, 0, r.w * k, r.h * k); g.clip(); const l = g.createLinearGradient(0, 0, 0, r.h * k); l.addColorStop(0, th.sky[0]); l.addColorStop(1, th.sky[1]); g.fillStyle = l; g.fillRect(0, 0, r.w * k, r.h * k);
          g.beginPath(); g.moveTo(0, r.h * k); for (let x = L - 1; x < L + 14; x += 0.25) { const q = T.gapAt(x); g.lineTo(X(x), Y(q ? q.y - 5 : T.at(x))); } g.lineTo(r.w * k, r.h * k); g.fillStyle = hex(th.dirt); g.fill(); g.lineWidth = z * 0.22; g.strokeStyle = hex(th.top); g.stroke();
          T.ob.forEach(o => { if (o.x > L + 15 || o.x + o.w < L - 2) return; if (o.k === 'r') o.p.forEach(([q, R0]) => { g.fillStyle = hex(th.rock); g.beginPath(); g.arc(X(o.x + q), Y(T.at(o.x + q) - R0 * 0.38), R0 * z, 0, 7); g.fill(); }); else if (o.k === 'm' || o.k === 'e') { g.fillStyle = o.k === 'm' ? '#5b3a20cc' : '#36a9e8aa'; const y = o.k === 'm' ? 0 : Math.min(T.at(o.x), T.at(o.x + o.w)) - 0.18; for (let x = o.x; x < o.x + o.w; x += 0.25) g.fillRect(X(x), o.k === 'm' ? Y(T.at(x) + 0.08) : Y(y), z * 0.27, o.k === 'm' ? z * 0.35 : Math.max(0, (y - T.at(x)) * z)); } });
          s.c[i].o.forEach(q => { const lg = T.ob[Math.floor(q[0] / 10)].k === 'l'; g.save(); g.translate(X(q[1]), Y(q[2])); g.rotate(-q[3]); g.fillStyle = lg ? '#e2b77c' : '#c98d4c'; g.strokeStyle = '#7a4a1e'; g.lineWidth = z * 0.07; if (lg) { g.beginPath(); g.arc(0, 0, 0.25 * z, 0, 7); g.fill(); g.stroke(); } else { g.fillRect(-0.3 * z, -0.3 * z, 0.6 * z, 0.6 * z); g.strokeRect(-0.3 * z, -0.3 * z, 0.6 * z, 0.6 * z); } g.restore(); });
          g.textAlign = 'center'; g.textBaseline = 'middle'; for (let q = s.c[i].k; q < s.c[i].k + 2; q++) if (T.cans[q] != null) { g.font = z * 0.9 + 'px sans-serif'; g.fillText('⛽', X(T.cans[q]), Y(T.at(T.cans[q]) + 1)); }
          P.map((q, j) => j).sort((a, b) => (a === i) - (b === i)).forEach(j => { const q = P[j]; if (Math.abs(q.x - p.x) > 16) return; g.save(); g.globalAlpha = j === i ? 1 : 0.35; g.translate(X(q.x), Y(q.y)); g.rotate(-q.a); g.fillStyle = s.players[j].color; g.fillRect(-1.12 * z, -0.24 * z, 2.24 * z, 0.48 * z); g.fillRect(-0.8 * z, -1 * z, 1.1 * z, 0.08 * z); g.fillRect(-0.8 * z, -1 * z, 0.08 * z, 0.8 * z); g.font = 0.75 * z + 'px sans-serif'; g.fillStyle = '#000'; g.fillText(s.players[j].avatar, -0.25 * z, -0.55 * z); q.w.forEach((w, m) => { g.fillStyle = '#23252f'; g.beginPath(); g.arc((m ? AX : -AX) * z, -w[0] * z, R * z, 0, 7); g.fill(); g.fillStyle = '#dfe4ec'; g.beginPath(); g.arc((m ? AX : -AX) * z, -w[0] * z, R * z * 0.45, 0, 7); g.fill(); }); g.restore(); });
          g.restore();
        });
      },
    };
  }

  /* positions lissées entre les derniers états reçus */
  function smooth(root) {
    const b = root._buf, T = performance.now() - root._off - root._lag; let j = b.length - 1; while (j > 0 && b[j - 1].t > T) j--;
    const Z = b[j], A = b[Math.max(0, j - 1)], f = Z.t > A.t ? U.clamp((T - A.t) / (Z.t - A.t), 0, 1.3) : 1;
    return Z.c.map((q, i) => { const p = A.c[i]; if (p.wn !== q.wn || Math.abs(p.x - q.x) > 4) return q; return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, a: lerpA(p.a, q.a, f), w: q.w.map((w, k) => [p.w[k][0] + (w[0] - p.w[k][0]) * f, p.w[k][1] + (w[1] - p.w[k][1]) * f]) }; });
  }
  // place des vues dans la zone de jeu
  function layout(n, W, H) { if (n === 1) return [{ x: 0, y: 0, w: W, h: H }]; const cols = n === 4 || W / H > 2.4 ? 2 : 1, rows = Math.ceil(n / cols), g = 4, w = (W - g * (cols - 1)) / cols, h = (H - g * (rows - 1)) / rows; return U.range(n).map(k => ({ x: k % cols * (w + g), y: Math.floor(k / cols) * (h + g), w: n === 3 && cols === 2 && k === 2 ? W : w, h })); }

  window.__QUATRE_RENDER = function render(root, s, v) {
    if (s.noPhys) { root.innerHTML = ''; return; }
    const hs = v.me.filter(i => !s.players[i].bot), who = hs.length ? hs : s.players.map((_, i) => i), B = window.BJ3D, want = B && window.Perso3D && B.canWebGL() && !B.loadThree.failed && !window.__QUATRE_FAIL;
    if (want && !window.THREE) B.loadThree(() => { if (root.isConnected && root._s) { root._key = null; render(root, root._s, root._v); } });
    const use3d = want && !!window.THREE, key = s.gameNo + '|' + s.seed + '|' + who.join() + '|' + hs.join() + '|' + use3d, pn = performance.now(); root._s = s; root._v = v;
    if (root._no !== s.seed) { root._no = s.seed; root._buf = null; }
    if (!root._buf) { root._buf = []; root._off = null; root._gap = 60; }
    const off = pn - s.t; root._off = root._off == null ? off : Math.min(root._off + 0.4, off); root._gap = Math.max(off - root._off, root._gap * 0.985); root._lag = U.clamp(root._gap + 52, 55, 230);
    const l = root._buf[root._buf.length - 1]; if (!l || s.t > l.t) root._buf.push({ t: s.t, c: s.c.map(c => ({ x: c.x, y: c.y, a: c.a, w: c.w, wn: c.wn })) }); if (root._buf.length > 8) root._buf.shift();
    if (root._key !== key) {
      if (root._gl) root._gl.dispose(); root._gl = null; cancelAnimationFrame(root._raf); root.innerHTML = ''; root._key = key;
      const cv = U.h('div.qt-cv'), stage = root._stage = U.h('div.qt-stage.v' + who.length, null, cv); root._hud = who.map(i => { const h = { bar: U.h('i'), d: U.h('b'), msg: U.h('div.qt-msg.hidden') }; h.gauge = U.h('div.qt-fuel', { 'aria-label': 'Réservoir' }, U.h('span', null, '⛽'), U.h('div', null, h.bar)); h.el = U.h('div.qt-hud', { style: { '--pc': s.players[i].color } }, U.h('div.qt-top', null, who.length > 1 || !hs.length ? U.h('span.qt-av', null, s.players[i].avatar) : null, h.gauge, h.d), h.msg); stage.append(h.el); return h; });
      root.append(stage);
      if (hs.length) root.append(U.h('div.qt-pads.n' + hs.length, null, hs.map(p => {
        const pedal = (k, t, ic, cls) => { const b = U.h('button.qt-p.' + cls, { type: 'button', 'aria-label': t }, U.h('span', null, ic), U.h('small', null, t)), held = new Set(), set = on => { b.classList.toggle('on', on); root._v.send(p, { [k]: on ? 1 : 0 }); };
          b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { } held.add(e.pointerId); set(true); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, e => { if (held.delete(e.pointerId) && !held.size) set(false); })); return b; };
        return U.h('div.qt-pad', { style: { '--pc': s.players[p].color } }, hs.length > 1 ? U.h('span.qt-pav', null, s.players[p].avatar) : null, pedal('b', 'Frein', '◀', 'brk'), pedal('g', 'Gaz', '▶', 'gas'));
      })));
      if (window.__qtKey) { document.removeEventListener('keydown', window.__qtKey); document.removeEventListener('keyup', window.__qtKey); }
      if (hs.length) { window.__qtKey = e => { if (!root.isConnected || e.repeat || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); root._v.send(hs[0], { [e.key === 'ArrowRight' ? 'g' : 'b']: e.type === 'keydown' ? 1 : 0 }); }; document.addEventListener('keydown', window.__qtKey); document.addEventListener('keyup', window.__qtKey); }
      let gl; try { gl = root._gl = use3d ? make3D(cv, s) : make2D(cv, s); } catch (e) { console.error(e); window.__QUATRE_FAIL = 1; root._key = null; return render(root, s, v); }
      const loop = () => {
        if (!stage.isConnected || root._key !== key) { gl.dispose(); if (root._gl === gl) root._gl = null; return; }
        const q = root._s, W = cv.clientWidth, H = cv.clientHeight, rects = layout(who.length, W, H), P = smooth(root), clock = q.t + Math.min(400, performance.now() - root._off - q.t);
        if (W > 20 && H > 20) { gl.frame(q, P, rects, who, clock); root._hud.forEach((h, n) => { const r = rects[n]; Object.assign(h.el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); }); }
        root._raf = requestAnimationFrame(loop);
      };
      loop();
    }
    who.forEach((i, n) => {
      const h = root._hud[n], c = s.c[i]; h.d.textContent = c.d + ' m'; h.bar.style.width = c.f + '%'; h.bar.style.background = c.f < 18 ? '#ff3b4e' : c.f < 42 ? '#ffb02e' : '#38d06a'; h.gauge.classList.toggle('low', c.f < 18 && !c.end); h.gauge.classList.toggle('plus', s.t - c.gt < 600 && c.gt > 0);
      const m = s.t < s.startAt ? String(Math.ceil((s.startAt - s.t) / 1000)) : s.t - s.startAt < 700 ? 'Partez !' : c.end ? '⛽ Panne sèche !' : c.gt && s.t - c.gt < 900 ? '+ ⛽' : c.wi && s.t - c.wi < 1500 ? '🪝 ' + { ravin: 'Sorti du ravin', toit: 'Remis sur ses roues', coince: 'Tiré par le treuil' }[c.why] : ''; h.msg.textContent = m; h.msg.classList.toggle('hidden', !m); h.msg.classList.toggle('big', /^\d$/.test(m));
    });
  };
})();
