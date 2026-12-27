/* Plis de pirates : la fin de manche en 3D, avec les personnages de La Course aux étoiles (js/persos3d.js).
   Annonce tenue : le coffre s'ouvre et on saute de joie. Ratée : on avance sur la planche, et plouf.
   Ponton.mount(hôte, liste, horloge) ; liste : { avatar, color, ok, miss } de gauche à droite ; horloge() : secondes depuis le début de la scène. */
'use strict';
const Ponton = {
  SPLASH: 2.1,
  can() { const B = window.BJ3D; return !!(B && window.Perso3D && B.canWebGL() && !B.loadThree.failed && !this.failed); },
  load() { if (this.can() && !window.THREE) window.BJ3D.loadThree(() => { }); },
  mount(host, list, clock) {
    const T = window.THREE, bin = [], keep = x => (bin.push(x), x), n = list.length, GAP = 1.38, DY = 1.2, BIG = 1.12, wide = n * GAP + 0.4;
    const R = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' }); let ratio = Math.min(2, window.devicePixelRatio || 1);
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; host.append(R.domElement);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 0.5, 60);
    const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = keep(new T.CanvasTexture(c)); if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
    // ciel de nuit
    scene.background = tex(512, 256, (g, w, h) => {
      const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#0b1740'); k.addColorStop(0.55, '#2c4f8f'); k.addColorStop(1, '#5a86b8'); g.fillStyle = k; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { g.globalAlpha = 0.25 + (i * 37 % 10) / 14; g.beginPath(); g.arc(i * 97 % w, i * 53 % 130, 0.6 + (i % 3) * 0.4, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    });
    const moon = new T.Mesh(keep(new T.CircleGeometry(0.6, 32)), keep(new T.MeshBasicMaterial({ color: 0xffefb8 }))); moon.position.set(wide * 0.5 + 1.15, 3.2, -7); scene.add(moon);
    scene.add(new T.HemisphereLight(0xcfe0ff, 0x5a4a6a, 1.55));
    const sun = new T.DirectionalLight(0xffe6bd, 2.3); sun.position.set(3.5, 7.5, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -4, near: 1, far: 20 }); scene.add(sun);
    const std = (c, p) => keep(new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, p)));
    const mesh = (geo, mat, x, y, z, par) => { const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (par || scene).add(m); return m; };
    // bois : planches et veines
    const wood = (a, b, k) => tex(256, 256, (g, w, h) => { for (let i = 0; i < k; i++) { const x = i * w / k; g.fillStyle = i % 2 ? a : b; g.fillRect(x, 0, w / k, h); g.strokeStyle = '#0003'; g.lineWidth = 1; for (let j = 0; j < 5; j++) { const q = x + (j + 0.7) * w / k / 5.5; g.beginPath(); g.moveTo(q, 0); g.bezierCurveTo(q + 4, h * 0.3, q - 4, h * 0.6, q + 2, h); g.stroke(); } g.fillStyle = '#0007'; g.fillRect(x, 0, 2.5, h); g.fillStyle = '#ffffff22'; g.fillRect(x + 2.5, 0, 1.5, h); g.fillStyle = '#2a1608'; [14, h - 14].forEach(y => { g.beginPath(); g.arc(x + w / k / 2, y, 2.4, 0, 7); g.fill(); }); } });
    const deckT = wood('#b57a46', '#a66c3a', 6); deckT.wrapS = T.RepeatWrapping; deckT.repeat.set(n * 0.7, 1);
    const deck = keep(new T.MeshStandardMaterial({ map: deckT, roughness: 0.8 })), dark = std(0x6b4021), gold = std(0xffc93c, { roughness: 0.3, metalness: 0.4, emissive: 0x7a4b00, emissiveIntensity: 0.45 }), plankM = keep(new T.MeshStandardMaterial({ map: wood('#d29a5c', '#d29a5c', 1), roughness: 0.75 }));
    mesh(new T.BoxGeometry(wide, 0.16, 2.3), [dark, dark, deck, dark, dark, dark], 0, DY - 0.08, -1.15); mesh(new T.BoxGeometry(wide + 0.1, 0.22, 0.16), dark, 0, DY - 0.24, 0);
    const post = keep(new T.CylinderGeometry(0.13, 0.15, 3.4, 10)), cap = keep(new T.CylinderGeometry(0.17, 0.17, 0.1, 10)), rope = std(0xe0c48a);
    for (let i = 0; i <= n; i++) { const x = (i - n / 2) * GAP; mesh(post, dark, x, DY - 1.25, 0.04); mesh(cap, gold, x, DY + 0.48, 0.04); const c = mesh(new T.TorusGeometry(0.155, 0.035, 6, 14), rope, x, DY + 0.28, 0.04); c.rotation.x = Math.PI / 2; }
    // lanternes aux deux bouts
    const lamps = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * (wide / 2 - 0.12), DY, -2); scene.add(g); mesh(new T.CylinderGeometry(0.05, 0.07, 1.9, 8), dark, 0, 0.95, 0, g); mesh(new T.CylinderGeometry(0.15, 0.13, 0.34, 8), std(0xffd66b, { emissive: 0xffa62b, emissiveIntensity: 1.7 }), 0, 1.98, 0, g).castShadow = false; mesh(new T.ConeGeometry(0.22, 0.18, 8), dark, 0, 2.23, 0, g); return g; });
    const lamp = new T.PointLight(0xffb052, 9, 7, 1.6); lamp.position.set(-wide / 2 + 0.3, DY + 2.2, -1.2); scene.add(lamp);
    // la mer
    const sg = keep(new T.PlaneGeometry(26, 13, 44, 20)); sg.rotateX(-Math.PI / 2); const sp = sg.attributes.position, sx = sp.array.slice(), sea = new T.Mesh(sg, keep(new T.MeshStandardMaterial({ color: 0x1f86b4, roughness: 0.35, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.86 }))); sea.position.z = 0.6; sea.receiveShadow = true; scene.add(sea);
    const bed = new T.Mesh(keep(new T.PlaneGeometry(40, 30)), keep(new T.MeshBasicMaterial({ color: 0x0c3a5e }))); bed.rotation.x = -Math.PI / 2; bed.position.y = -2.4; scene.add(bed);
    const lvl = (x, z, t) => Math.sin(x * 0.9 + t * 1.5) * 0.09 + Math.sin(z * 1.3 - t * 1.9 + x * 0.4) * 0.07;
    const coin = keep(new T.CylinderGeometry(0.085, 0.085, 0.028, 14)), drop = keep(new T.IcosahedronGeometry(0.075, 0)), foam = std(0xe9fbff, { roughness: 0.2, emissive: 0x7fc4e0, emissiveIntensity: 0.4 }), red = std(0x8e4a22), M4 = new T.Object3D();
    const men = list.map((p, i) => {
      const x = (i - (n - 1) / 2) * GAP, g = new T.Group(); g.position.x = x; scene.add(g); const H = window.Perso3D.make(T, p.avatar, p.color); g.add(H.g); H.g.scale.setScalar(BIG); const m = { p, x, g, H, i };
      if (p.ok) {
        const c = m.chest = new T.Group(); c.position.set(0, DY, -0.34); c.scale.setScalar(0.86); g.add(c);
        mesh(new T.BoxGeometry(0.92, 0.36, 0.52), red, 0, 0.18, 0, c); [-0.33, 0.33].forEach(q => mesh(new T.BoxGeometry(0.09, 0.38, 0.55), gold, q, 0.18, 0, c)); mesh(new T.BoxGeometry(0.95, 0.06, 0.55), gold, 0, 0.36, 0, c); mesh(new T.BoxGeometry(0.15, 0.17, 0.05), gold, 0, 0.3, 0.28, c);
        const l = m.lid = new T.Group(); l.position.set(0, 0.39, -0.26); c.add(l); const arc = r => { const q = new T.CylinderGeometry(r, r, 1, 16, 1, false, 0, Math.PI); q.rotateZ(Math.PI / 2); return q; };
        const top = mesh(arc(0.26), red, 0, 0, 0.26, l); top.scale.set(0.92, 0.95, 1); [-0.33, 0.33].forEach(q => { const b = mesh(arc(0.275), gold, q, 0, 0.26, l); b.scale.set(0.09, 0.95, 1); });
        mesh(new T.BoxGeometry(0.93, 0.045, 0.53), gold, 0, 0.01, 0.26, l); mesh(new T.BoxGeometry(0.78, 0.05, 0.4), std(0x4a1f12), 0, -0.004, 0.26, l);
        m.heap = mesh(new T.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 0.33, 0, c); m.heap.scale.set(1.1, 0.55, 0.62);
        m.glow = new T.PointLight(0xffd04a, 0, 3, 1.5); m.glow.position.set(0, 0.8, 0.3); c.add(m.glow);
        m.coins = new T.InstancedMesh(coin, gold, 18); m.coins.frustumCulled = false; g.add(m.coins);
      } else {
        const k = mesh(new T.BoxGeometry(0.62, 0.07, 1.9), plankM, 0, DY + 0.03, 0.75, g); m.plank = k;
        m.drops = new T.InstancedMesh(drop, foam, 22); m.drops.frustumCulled = false; m.drops.visible = false; g.add(m.drops);
        m.rings = [0, 1].map(() => { const r = new T.Mesh(keep(new T.RingGeometry(0.42, 0.5, 28)), keep(new T.MeshBasicMaterial({ color: 0xe9fbff, transparent: true, opacity: 0, depthWrite: false }))); r.rotation.x = -Math.PI / 2; g.add(r); return r; });
        if (p.miss > 1) { const f = m.fin = mesh(new T.ConeGeometry(0.2, 0.5, 4), std(0x4a5a70), 0, 0, 0, g); f.scale.z = 0.3; f.visible = false; }
      }
      return m;
    });
    let W = 0, Hh = 0;
    function size() {
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false; if (w === W && h === Hh) return true; W = w; Hh = h;
      R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; const tan = Math.tan(15 * Math.PI / 180), d = Math.max(2.12 / tan, (wide + 0.05) / 2 / tan / cam.aspect) + 0.75;
      cam.position.set(0, 1.35 + d * 0.27, d * 0.96); cam.lookAt(0, 1.62, 0); cam.updateProjectionMatrix(); return true;
    }
    const FZ = 1.95, S = Ponton.SPLASH, ease = k => k * k * (3 - 2 * k), q01 = (t, a, b) => U.clamp((t - a) / (b - a), 0, 1);
    function step(t, dt) {
      const a = sp.array; for (let k = 0; k < a.length; k += 3) a[k + 1] = lvl(sx[k], sx[k + 2] + 0.6, t); sp.needsUpdate = true;
      lamps.forEach((l, k) => { l.rotation.z = Math.sin(t * 1.1 + k) * 0.025; });
      men.forEach(m => {
        const H = m.H, g = H.g;
        if (m.p.ok) {
          const o = q01(t, 0.55, 0.95), lift = o >= 1 ? 1 : ease(o) * 1.12; g.position.set(0, DY, -1.2); g.rotation.set(0, -m.x * 0.08 + (t > 3.4 && (t + m.i) % 6 < 0.7 ? (t + m.i) % 6 / 0.7 * Math.PI * 2 : 0), 0);
          H.pose(t < 0.7 ? 'idle' : 'joy', t + m.i * 0.13, dt); m.lid.rotation.x = -lift * 1.75; m.heap.visible = o > 0.05; m.glow.intensity = o * (5 + Math.sin(t * 9) * 1.2);
          for (let k = 0; k < 18; k++) { const u = (t - 0.75 - k * 0.075) / 1.05, r = Math.floor(u / 1.35), v = u < 0 || r > 1 ? -1 : u - r * 1.35, an = k * 2.4, ok = v >= 0 && v < 1; M4.position.set(Math.cos(an) * 0.62 * v, DY + 0.45 + v * 3.4 - v * v * 3.8, -0.42 + Math.sin(an) * 0.4 * v + v * 0.25); M4.rotation.set(t * 9 + k, k, t * 6); M4.scale.setScalar(ok ? 1 : 0.0001); M4.updateMatrix(); m.coins.setMatrixAt(k, M4.matrix); } m.coins.instanceMatrix.needsUpdate = true;
        } else {
          const y0 = DY + 0.07, w = q01(t, 0.35, 1.25), f = q01(t, S - 0.5, S), back = t > S + 0.55, sea = lvl(m.x, FZ, t); let bend = 0;
          if (!back) {
            const jmp = f * (1 - f) * 1.3; g.position.set(0, y0 + jmp - f * f * 3.1 + (w >= 1 && !f ? Math.abs(Math.sin(t * 13)) * 0.03 : 0), -1.2 + w * 2.55 + f * (FZ - 1.35)); g.rotation.set(f * 1.5, 0, 0); g.visible = t < S + 0.03; bend = w * (1 - f);
            if (f > 0) H.pose('fly', t, dt); else if (w > 0 && w < 1) H.pose('walk', t, dt); else H.pose(w >= 1 ? 'dizzy' : 'sad', t, dt);
          } else { const u = q01(t, S + 0.55, S + 0.95); g.visible = true; g.position.set(0, -2.3 + ease(u) * 1.55 + sea, FZ); g.rotation.set(Math.sin(t * 1.7) * 0.06, Math.sin(t * 0.8 + m.i) * 0.25, Math.sin(t * 2.1) * 0.08); H.pose((t + m.i) % 5 < 2.4 ? 'fly' : 'dizzy', t, dt); }
          m.plank.rotation.x = bend * 0.07 + (t > S - 0.5 ? Math.exp(-(t - S + 0.5) * 3) * Math.sin((t - S + 0.5) * 24) * 0.1 : 0);
          const z = t - S; m.drops.visible = z > 0 && z < 1.1;
          if (m.drops.visible) { for (let k = 0; k < 22; k++) { const an = k * 2.4, sp_ = 0.7 + (k * 7 % 5) * 0.24, vy = 3.2 + (k * 11 % 7) * 0.42; M4.position.set(Math.cos(an) * sp_ * z, vy * z - 5.4 * z * z, FZ + Math.sin(an) * sp_ * z); M4.rotation.set(k, t * 5, 0); M4.scale.setScalar(M4.position.y < -0.1 ? 0.0001 : 1.5 - z * 0.7); M4.updateMatrix(); m.drops.setMatrixAt(k, M4.matrix); } m.drops.instanceMatrix.needsUpdate = true; }
          m.rings.forEach((r, k) => { const c = z < 0 ? -1 : (z / 1.5 + k * 0.5) % 1; r.position.set(0, 0.16, FZ); r.scale.setScalar(0.8 + Math.max(0, c) * 1.6); r.material.opacity = c < 0 ? 0 : (1 - c) * 0.6; });
          if (m.fin) { const u = t - S - 1.2, an = t * 1.5; m.fin.visible = u > 0; m.fin.position.set(Math.cos(an) * 0.66, -0.35 + Math.min(1, Math.max(0, u)) * 0.5 + sea, FZ + Math.sin(an) * 0.5); m.fin.rotation.y = -an; }
        }
      });
    }
    let prev = 0, seen = false, born = performance.now(), slow = 0, nf = 0;
    function frame(now) {
      if (!host.isConnected) { if (seen || now - born > 15000) return stop(); return requestAnimationFrame(frame); }
      requestAnimationFrame(frame); seen = true; if (!size()) { prev = 0; return; }
      if (prev && now - prev < 400) { slow += now - prev; if (++nf === 40) { if (slow / nf > 40) { if (ratio > 1) { ratio = 1; W = 0; } else sun.castShadow = false; } slow = nf = 0; } }
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0.016; prev = now; step(clock(), dt || 0.016); R.render(scene, cam);
    }
    function stop() { men.forEach(m => { m.H.dispose(); if (m.coins) m.coins.dispose(); if (m.drops) m.drops.dispose(); }); bin.forEach(b => b.dispose()); if (sun.shadow.map) sun.shadow.map.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { } }
    requestAnimationFrame(frame);
  },
};
