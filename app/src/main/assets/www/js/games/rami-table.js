/* Rami : la table en 3D, avec les personnages de La Course aux étoiles assis autour (js/persos3d.js).
   RamiTable.mount(hôte, joueurs, lire) → { place(ordre), alive }
   lire() : { turn, n: [cartes en main], mood: [humeur ou ''] } ; place(ordre) assied les joueurs de gauche à droite et renvoie où poser leurs étiquettes. */
'use strict';
const RamiTable = {
  can() { const B = window.BJ3D; return !!(B && window.Perso3D && B.canWebGL() && !B.loadThree.failed && !this.failed); },
  mount(host, list, read) {
    const T = window.THREE, bin = [], keep = x => (bin.push(x), x), PI = Math.PI, S = window.Perso3D.shapes(T), weld = p => window.Perso3D.weld(T, p);
    const R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }); let ratio = Math.min(2, window.devicePixelRatio || 1);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; host.append(R.domElement);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(28, 1, 0.5, 60);
    const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; return t; };
    // un salon feutré : mur lambrissé et lumières chaudes
    scene.background = new T.Color(0x3a1c2e);
    scene.add(new T.HemisphereLight(0xfff1de, 0x6a4a58, 1.7)); const sun = new T.DirectionalLight(0xffe4bd, 2.4); sun.position.set(-2.5, 8, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.001; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -6, near: 1, far: 20 }); scene.add(sun);
    const vc = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 })), add = (geo, mat, x, y, z, p) => { const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (p || scene).add(m); return m; };
    const wall = [[S.box, 0x7b3148, 0, 2.4, -4.6, null, [24, 7, 0.1]], [S.box, 0x5a2a1c, 0, 0.5, -4.5, null, [24, 1.9, 0.12]], [S.box, 0x8a4a2c, 0, 1.5, -4.44, null, [24, 0.12, 0.2]], [S.box, 0x4a2417, 0, -0.05, 0, null, [24, 0.1, 12]]];
    for (let k = -8; k <= 8; k++) wall.push([S.box, 0x8f3d56, k * 1.1, 3.8, -4.54, null, [0.36, 4.5, 0.02]], [S.box, 0x6b3524, k * 1.1, 0.75, -4.43, null, [0.8, 0.95, 0.04]]);
    [-1, 1].forEach(q => wall.push([S.box, 0xd9a441, q * 1.35, 2.75, -4.4, null, [1.05, 0.8, 0.08]], [S.box, q > 0 ? 0x3f7f8f : 0x4f8f5a, q * 1.35, 2.75, -4.35, null, [0.86, 0.61, 0.04]]));
    add(weld(wall), vc, 0, 0, 0).castShadow = false;
    // la table : bois, tapis vert, filet doré ; elle vient jusqu'au joueur
    const RX = 2.15, RZ = 3.1, CZ = 1.9, TY = 0.86, cyl = keep(new T.CylinderGeometry(1, 1, 1, 72));
    const felt = tex(512, 512, (g, w) => { const k = g.createRadialGradient(w / 2, w * 0.42, 20, w / 2, w / 2, w / 2); k.addColorStop(0, '#2fae6c'); k.addColorStop(0.7, '#1b8450'); k.addColorStop(1, '#0f5c36'); g.fillStyle = k; g.fillRect(0, 0, w, w); for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? '#ffffff0a' : '#0000000c'; g.fillRect(i * 97 % w + i % 7, i * 53 % w, 2, 2); } g.strokeStyle = '#ffd76a'; g.lineWidth = 4; g.beginPath(); g.arc(w / 2, w / 2, w * 0.445, 0, 7); g.stroke(); });
    const wood = keep(new T.MeshStandardMaterial({ color: 0x8a4b22, roughness: 0.45 })), top = keep(new T.MeshStandardMaterial({ map: felt, roughness: 0.95 }));
    const rim = add(cyl, wood, 0, TY - 0.07, CZ); rim.scale.set(RX + 0.2, 0.17, RZ + 0.2); const cloth = add(keep(new T.CircleGeometry(1, 72)), top, 0, TY + 0.02, CZ); cloth.rotation.x = -PI / 2; cloth.scale.set(RX, RZ, 1); cloth.castShadow = false;
    const foot = add(cyl, wood, 0, 0.35, CZ); foot.scale.set(0.8, 0.8, 0.8);

    const fanOf = k => { const P = []; for (let i = 0; i < k; i++) { const a = (i - (k - 1) / 2) * Math.min(0.15, 1.5 / k), x = -Math.sin(-a) * 0.5, y = Math.cos(a) * 0.5 - 0.5, z = i * 0.006, r = [0, 0, -a]; P.push([S.box, 0xffffff, x, y, z, r, [0.27, 0.39, 0.004]], [S.box, 0x2f55b0, x, y, z + 0.0025, r, [0.225, 0.345, 0.004]], [S.box, 0x6f93e6, x, y, z + 0.004, r, [0.09, 0.14, 0.004]]); } return weld(P); };
    const chairG = keep(weld([[S.box, 0x6b3419, 0, 0.95, -0.36, null, [0.92, 1.1, 0.1]], [S.box, 0xb8283f, 0, 1, -0.3, null, [0.74, 0.86, 0.06]], [S.lite, 0xd9a441, -0.44, 1.54, -0.36, null, 0.075], [S.lite, 0xd9a441, 0.44, 1.54, -0.36, null, 0.075]])), glowG = keep(new T.CircleGeometry(0.62, 30));
    const men = list.map((p, i) => {
      const g = new T.Group(), H = window.Perso3D.make(T, p.avatar, p.color); scene.add(g); g.add(H.g); const c = new T.Mesh(chairG, vc); c.castShadow = c.receiveShadow = true; g.add(c);
      const fan = new T.Mesh(new T.BufferGeometry(), vc); fan.position.set(0, 1.24, 0.5); fan.rotation.x = -0.22; fan.castShadow = true; g.add(fan);
      const glow = new T.Mesh(glowG, keep(new T.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0, depthWrite: false }))); glow.rotation.x = -PI / 2; scene.add(glow);
      return { i, g, H, fan, glow, k: -1, g3: null };
    });
    const ANG = [[], [0], [-0.72, 0.72], [-0.98, 0, 0.98], [-1.12, -0.4, 0.4, 1.12]];
    let W = 0, HH = 0, order = [], tags = [], dead = false;
    function fit() {
      const n = order.length || 1, A = ANG[n], xs = Math.max(...A.map(a => Math.abs(Math.sin(a)))) * (RX + 0.42) + 0.62, tan = Math.tan(14 * PI / 180), PITCH = 0.6;
      const d = Math.max(Math.max(xs, 1.7) / tan / cam.aspect + (n > 2 ? 0.9 : 0), 2.05 / tan / (HH < 260 ? 0.86 : 0.8));
      const f = new T.Vector3(0, -Math.sin(PITCH), -Math.cos(PITCH)), up = new T.Vector3(0, Math.cos(PITCH), -Math.sin(PITCH)), pos = new T.Vector3(0, 1.2, -1).addScaledVector(f, -d); cam.up.set(0, 1, 0);
      const heads = A.map(a => new T.Vector3(Math.sin(a) * (RX + 0.42), 2.02, CZ - Math.cos(a) * (RZ + 0.42)));
      for (let k = 0; k < 6; k++) { cam.position.copy(pos); cam.lookAt(pos.clone().add(f)); cam.updateMatrixWorld(); const y = Math.max(...heads.map(h => h.clone().project(cam).y)); pos.addScaledVector(up, (y - 0.95) * d * tan); }
      cam.position.copy(pos); cam.lookAt(pos.clone().add(f)); cam.updateMatrixWorld();
      tags = A.map(a => { const v = new T.Vector3(Math.sin(a) * (RX - 0.05), TY, CZ - Math.cos(a) * (RZ - 0.05)).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * HH]; });
    }
    function size() {
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false; if (w === W && h === HH) return true; W = w; HH = h; R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); if (api.onsize) api.onsize(); return true;
    }
    function place(o) {
      if (o.join() !== order.join()) { order = o.slice(); W = 0; const A = ANG[o.length] || []; men.forEach(m => { m.at = order.indexOf(m.i); m.g.visible = m.glow.visible = m.at >= 0; if (m.at < 0) return; const a = A[m.at]; m.g.position.set(Math.sin(a) * (RX + 0.42), 0, CZ - Math.cos(a) * (RZ + 0.42)); m.g.rotation.y = -a * 0.72; m.glow.position.set(Math.sin(a) * (RX - 0.05), TY + 0.03, CZ - Math.cos(a) * (RZ - 0.05)); }); }
      size(); return tags;
    }
    let prev = 0, born = performance.now(), nf = 0, slow = 0, odd = 0;
    function frame(now) {
      if (dead) return; if (!host.isConnected) { if (now - (prev || born) > 1500) return stop(); return requestAnimationFrame(frame); }
      requestAnimationFrame(frame); if (++odd % 2 && prev && now - prev < 24) return;   // 30 images par seconde suffisent ici
      if (!size()) { prev = now; return; }
      if (prev && now - prev < 400) { slow += now - prev; if (++nf === 40) { if (slow / nf > 55) { if (ratio > 1) { ratio = 1; W = 0; } else sun.castShadow = false; } slow = nf = 0; } }
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0.016, t = now / 1000, s = read(); prev = now;
      men.forEach(m => {
        if (m.at < 0) return; const k = Math.min(14, s.n[m.i]), on = s.turn === m.i; if (k !== m.k) { m.k = k; m.fan.geometry.dispose(); m.fan.geometry = k ? fanOf(k) : new T.BufferGeometry(); m.fan.visible = k > 0; }
        const mood = s.mood[m.i]; m.H.pose(mood || 'idle', t + m.i * 0.7, dt); m.g.position.y = mood === 'joy' ? Math.abs(Math.sin(t * 7)) * 0.12 : 0; m.fan.position.y = 1.24 + (on ? Math.sin(t * 3) * 0.03 : 0); m.fan.rotation.z = Math.sin(t * 0.9 + m.i) * 0.03; m.glow.material.opacity = on ? 0.4 + Math.sin(t * 4) * 0.15 : 0;
      });
      R.render(scene, cam);
    }
    function stop() { dead = true; api.alive = false; men.forEach(m => { m.H.dispose(); m.fan.geometry.dispose(); }); bin.forEach(b => b.dispose()); if (sun.shadow.map) sun.shadow.map.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { } R.domElement.remove(); }
    const api = { place, alive: true, onsize: null, get tags() { return tags; } }; requestAnimationFrame(frame); return api;
  },
};
