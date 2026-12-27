/* Le podium de fin en 3D, avec les personnages de La Course aux étoiles (js/persos3d.js).
   Podium3D.mount(hôte, liste, options) ; liste : { avatar, color, name, rank, label, mood } de gauche à droite.
   options : step = secondes entre deux arrivées (du dernier au premier), flat = même hauteur pour tous (équipe, solo), seen = déjà joué.
   Renvoie false si l'appareil ne sait pas faire de 3D : l'appelant garde alors son podium dessiné. */
'use strict';
const Podium3D = {
  can() { const B = window.BJ3D; return !!(B && window.Perso3D && B.canWebGL() && !B.loadThree.failed && !this.failed); },
  /* met la version 3D à la place du podium dessiné dès que three.js est prêt */
  upgrade(flat2d, list, o) {
    if (!this.can()) return flat2d;
    const box = U.h('div.pd-box', null, flat2d), go = () => {
      if (this.failed) return;
      const host = U.h('div.pd3', { role: 'img', 'aria-label': 'Podium : ' + list.slice().sort((a, b) => a.rank - b.rank).map(p => (o.flat ? '' : p.rank + '. ') + p.name).join(', ') });
      try { this.mount(host, list, o); flat2d.replaceWith(host); } catch (e) { console.error(e); this.failed = true; }
    };
    if (window.THREE) go(); else window.BJ3D.loadThree(go);
    return box;
  },
  mount(host, list, o) {
    const T = window.THREE, bin = [], keep = x => (bin.push(x), x), n = list.length;
    const R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    let ratio = Math.min(2, window.devicePixelRatio || 1); R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; host.append(R.domElement);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.5, 60);
    scene.add(new T.HemisphereLight(0xffffff, 0x8d7bd0, 1.5));
    const sun = new T.DirectionalLight(0xfff3dc, 2.1); sun.position.set(2.6, 7, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03;
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 5, bottom: -2, near: 1, far: 18 }); scene.add(sun);
    const mesh = (geo, mat, x, y, z, parent) => { const m = new T.Mesh(keep(geo), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
    const std = (c, p) => keep(new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55 }, p))), gold = std(0xffc93c, { roughness: 0.3, metalness: 0.35, emissive: 0x7a4b00, emissiveIntensity: 0.45 });
    // l'estrade
    const GAP = 1.3, BW = 1.2, wide = n * GAP + 0.5;
    mesh(new T.BoxGeometry(wide, 0.2, 2.1), std(0x35207a), 0, -0.1, 0); mesh(new T.BoxGeometry(wide + 0.06, 0.06, 2.16), gold, 0, -0.17, 0);
    const COL = [0, ['#ffd84f', '#e39a00', '#4a2c00'], ['#dbe6f5', '#8ea6c6', '#1d2f4d'], ['#eeb183', '#b9713c', '#3c1d06'], ['#b9b0e6', '#7a6cc0', '#22184f']];
    // face avant d'une marche : rang, nom et score
    const face = (p, h) => {
      const c = document.createElement('canvas'), W = 256, H = Math.max(64, Math.round(256 * h / BW)); c.width = W; c.height = H;
      const g = c.getContext('2d'), C = COL[Math.min(4, p.rank)], gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, C[0]); gr.addColorStop(1, C[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      g.fillStyle = p.color; g.fillRect(0, 0, W, 12); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = C[2];
      const put = (t, y, size, max) => { let s = size; do { g.font = '900 ' + s + 'px Inter, system-ui, sans-serif'; s -= 2; } while (g.measureText(t).width > W - 18 && s > 20); if (g.measureText(t).width > W - 18) { while (t.length > 3 && g.measureText(t + '…').width > W - 18) t = t.slice(0, -1); t += '…'; } g.fillText(t, W / 2, y); };
      const room = H - 12, rk = !o.flat && room > 130; let y = 12;
      if (rk) { const s = Math.min(120, room - (p.label != null && p.label !== '' ? 104 : 66)); put(String(p.rank), y + s * 0.56, s); y += s * 0.96; }
      const lab = p.label != null && p.label !== '', left = H - y; put(p.name, y + left * (lab ? 0.3 : 0.5), 60); if (lab) put(p.label, y + left * 0.76, 48);
      const t = keep(new T.CanvasTexture(c)); if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
    };
    const HT = [0, 1.6, 1.25, 1, 0.82], last = Math.max(...list.map(p => p.rank)), step = o.step || 0.5;
    // ordre d'arrivée : du dernier au premier ; les ex æquo arrivent ensemble
    const ranks = [...new Set(list.map(p => p.rank))].sort((a, b) => b - a), end = o.seen ? -9 : 0.55 + (ranks.length - 1) * step + 0.6;
    const men = list.map((p, i) => {
      const h = o.flat ? 0.72 : HT[Math.min(4, p.rank)], x = (i - (n - 1) / 2) * GAP, g = new T.Group(); g.position.x = x; scene.add(g);
      const C = COL[Math.min(4, p.rank)], side = std(C[1]), front = keep(new T.MeshStandardMaterial({ map: face(p, h), roughness: 0.6 }));
      const b = mesh(new T.BoxGeometry(BW, h, 1.25), [side, side, std(C[0]), side, front, side], 0, h / 2, 0, g), rug = mesh(new T.BoxGeometry(BW * 0.72, 0.02, 0.8), std(p.color), 0, h + 0.01, 0, g);
      const H = window.Perso3D.make(T, p.avatar, p.color); g.add(H.g); H.g.rotation.y = -x * 0.09;
      let crown = null;
      if (p.mood === 'win' && !o.flat) {
        crown = new T.Group(); const pts = []; for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; pts.push([Math.sin(a) * 0.19, Math.cos(a) * 0.19, a]); }
        mesh(new T.CylinderGeometry(0.21, 0.19, 0.12, 20, 1, true), gold, 0, 0, 0, crown).material.side = T.DoubleSide; const spike = keep(new T.ConeGeometry(0.065, 0.17, 6)); pts.forEach(([a, c]) => { const m = new T.Mesh(spike, gold); m.position.set(a, 0.12, c); crown.add(m); });
        crown.scale.setScalar(1.15); g.add(crown);
      }
      return { p, h, g, b, rug, H, crown, t0: o.seen ? -9 : 0.55 + ranks.indexOf(p.rank) * step, land: 0 };
    });
    // étincelles autour des gagnants
    const spark = keep(new T.OctahedronGeometry(0.055)), glint = []; men.filter(m => m.p.mood === 'win').forEach(m => { for (let k = 0; k < 6; k++) { const s = new T.Mesh(spark, gold); s.visible = false; m.g.add(s); glint.push({ s, m, k }); } });
    // cadrage : tout le monde à l'écran, saut du gagnant compris
    const topY = Math.max(...men.map(m => m.h)) + 2.35; let W = 0, Hh = 0;
    function size() {
      const r = host.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (!w || !h) return false; if (w === W && h === Hh) return true; W = w; Hh = h;
      R.setPixelRatio(ratio); R.setSize(w, h, false); cam.aspect = w / h; const tan = Math.tan(13 * Math.PI / 180), d = Math.max((topY + 0.25) / 2 / tan, (wide + 0.15) / 2 / tan / cam.aspect) + 0.9;
      cam.position.set(0, topY / 2 + 0.75, d); cam.lookAt(0, topY / 2 - 0.13, 0); cam.updateProjectionMatrix(); return true;
    }
    let t = 0, prev = 0, seen = false, born = performance.now(), slow = 0, nf = 0;
    function frame(now) {
      if (!host.isConnected) { if (seen || now - born > 15000) return stop(); return requestAnimationFrame(frame); }
      requestAnimationFrame(frame); seen = true;
      if (!host.offsetParent && getComputedStyle(host).position !== 'fixed' || !size()) { prev = 0; return; }   // caché (« Voir le plateau ») : on attend
      const dt = prev ? Math.min(0.1, (now - prev) / 1000) : 0; if (prev && now - prev < 400) { slow += now - prev; if (++nf === 40) { if (slow / nf > 40) { if (ratio > 1) { ratio = 1; W = 0; } else sun.castShadow = false; } slow = nf = 0; } } prev = now; t += dt;
      men.forEach((m, i) => {
        // la marche sort de l'estrade, puis le personnage tombe du ciel dessus
        const up = U.clamp((t - m.t0 + 0.5) / 0.4, 0, 1), e = 1 - Math.pow(1 - up, 3); m.b.visible = m.rug.visible = up > 0; m.b.scale.y = Math.max(0.01, e); m.b.position.y = m.h * e / 2; m.rug.position.y = m.h * e + 0.01;
        const k = U.clamp((t - m.t0) / 0.5, 0, 1), air = k < 1, since = t - m.t0 - 0.5; m.H.g.visible = t >= m.t0; m.H.g.position.y = m.h + 0.02 + (1 - k * k) * 5;
        const sq = since >= 0 && since < 0.3 ? Math.sin(since / 0.3 * Math.PI) * 0.22 : 0; m.H.g.scale.set(1 + sq * 0.6, 1 - sq, 1 + sq * 0.6);
        const all = t > end, c = (t + i * 0.7) % 7; let mode = 'idle';
        if (air) mode = 'fly'; else if (m.p.mood === 'win') mode = c > 5 ? 'ready' : 'joy'; else if (m.p.mood === 'sad') mode = all ? 'sad' : 'idle'; else mode = all && c < 4.6 ? 'ready' : 'idle';
        m.H.pose(mode, t, dt || 0.016);
        // un tour sur lui-même de temps en temps pour le gagnant
        const spin = m.p.mood === 'win' && !air && c < 0.7 && t > end + 1 ? c / 0.7 * Math.PI * 2 : 0; m.H.g.rotation.y = -m.g.position.x * 0.09 + spin;
        if (m.crown) { const q = U.clamp((t - end) / 0.45, 0, 1), y = m.h + 1.93 + (m.p.avatar === '🐰' || m.p.avatar === '🦄' ? 0.42 : 0.04); m.crown.visible = t > end; m.crown.position.set(0, y + (1 - q * q) * 2 + Math.abs(Math.sin(t * 7)) * 0.3 * (mode === 'joy' ? 1 : 0.1), 0.02); m.crown.rotation.y = t * 1.3; }
      });
      glint.forEach(({ s, m, k }) => { const z = (t * 0.55 + k / 6) % 1, a = k * 2.4 + t * 0.8; s.visible = t > end; s.position.set(Math.cos(a) * 0.62, m.h + 0.2 + z * 1.9, Math.sin(a) * 0.5 + 0.1); s.scale.setScalar(Math.sin(z * Math.PI) * 1.2 + 0.001); s.rotation.set(t * 3, t * 2 + k, 0); });
      R.render(scene, cam);
    }
    function stop() { men.forEach(m => m.H.dispose()); bin.forEach(b => b.dispose()); if (sun.shadow.map) sun.shadow.map.dispose(); R.dispose(); try { R.forceContextLoss(); } catch (e) { } }
    requestAnimationFrame(frame);
    return true;
  },
};
