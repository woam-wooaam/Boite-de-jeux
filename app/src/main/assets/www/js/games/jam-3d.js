/* Embouteillage — vue 3D. Chaque voiture et chaque passager est fusionné en une seule forme (peu de dessins à faire),
   et l'image n'est recalculée que lorsque quelque chose bouge. Une seule scène WebGL par partie, réutilisée d'un niveau à l'autre. */
'use strict';
(function () {
  const J = window.__JAM, { COL, DX, DY, SEATS } = J, RD = .95, YR = .07;
  const SK = ['#ffd9b3', '#f0b98a', '#c98a5a', '#8a5a3a'], HR = ['#3b2413', '#7a4a1e', '#1b1b2f', '#d99a2b', '#8c2f1b'];
  const THEMES = ['ville', 'jouet', 'nuit'];
  const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2, turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;

  class Stage {
    constructor() {
      const T = this.T = window.THREE, R = this.R = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
      this.el = R.domElement; this.el.className = 'jm-gl'; this.cache = new Map(); this.mats = [];
      this.S = new T.Scene(); this.cam = new T.PerspectiveCamera(30, 1, .5, 140);
      this.hemi = new T.HemisphereLight(0xffffff, 0x9ab0c8, 1.35); this.sun = new T.DirectionalLight(0xfff1d6, 2.15); const sh = this.sun.shadow; this.sun.position.set(-6, 15, 7); this.sun.castShadow = true; sh.mapSize.set(1536, 1536); Object.assign(sh.camera, { left: -10, right: 10, top: 12, bottom: -11, near: 1, far: 40 }); sh.bias = -.0006; sh.normalBias = .02; this.S.add(this.hemi, this.sun);
      this.world = new T.Group(); this.S.add(this.world); this.anims = []; this.dirty = 2; this.tap = null;
      this.sp = {}; this.puffs = [];
      this.el.addEventListener('pointerdown', e => { if (!this.lot || !this.lot.o.tap) return; e.preventDefault(); const i = this.lot.pick(e.clientX, e.clientY); if (i >= 0) this.lot.o.tap(i); });
      let was = false; const loop = () => {
        if (this.dead) return; if (this.el.isConnected) was = true; else if (was) return this.dispose();
        requestAnimationFrame(loop); if (!this.lot) return; const now = performance.now();
        this.fit(); if (this.lot.idle(now)) this.dirty = Math.max(this.dirty, 1);
        if (this.anims.length) { const list = this.anims; this.anims = []; const left = list.filter(a => { const t = (now - a.t0) / a.ms; if (t < 0) return true; a.f(Math.min(1, t)); if (t >= 1) { if (a.end) a.end(); return false; } return true; }); this.anims = left.concat(this.anims); this.dirty = 2; }   // une animation peut en lancer d'autres
        if (this.dirty > 0) { this.dirty--; R.shadowMap.needsUpdate = true; R.render(this.S, this.cam); }
      }; requestAnimationFrame(loop);
    }
    anim(ms, f, end, wait) { this.anims.push({ t0: performance.now() + (wait || 0), ms, f, end }); this.dirty = 2; }
    mat(k, mk) { let m = this.cache.get('m' + k); if (!m) this.cache.set('m' + k, m = mk()); return m; }
    get lit() { return this.mat('lit', () => { const T = this.T, c = document.createElement('canvas'); c.width = 64; c.height = 32; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 32); [[0, '#ffffff'], [.45, '#bfe3ff'], [.55, '#e8d8c0'], [1, '#7a8aa0']].forEach(q => l.addColorStop(...q)); g.fillStyle = l; g.fillRect(0, 0, 64, 32); const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.colorSpace = T.SRGBColorSpace; return new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, envMap: t, envMapIntensity: .3 }); }); }
    get flat() { return this.mat('flat', () => new this.T.MeshLambertMaterial({ vertexColors: true })); }
    get glow() { return this.mat('glow', () => new this.T.MeshBasicMaterial({ vertexColors: true })); }
    geo(k, mk) { let g = this.cache.get(k); if (!g) this.cache.set(k, g = mk()); return g; }
    /* sac de formes : on y jette des morceaux colorés, il en sort une seule géométrie */
    bag() {
      const T = this.T, pos = [], nor = [], col = [], M = new T.Matrix4(), v = new T.Vector3(), C = new T.Color();
      return {
        add(g, color, x, y, z, o) {
          o = o || {}; const s = o.s || 1; M.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new T.Vector3(s * (o.sx || 1), s * (o.sy || 1), s * (o.sz || 1)));
          const P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count; C.set(color);
          for (let q = 0; q < n; q++) { const k = I ? I.getX(q) : q; v.fromBufferAttribute(P, k).applyMatrix4(M); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(N, k).transformDirection(M); nor.push(v.x, v.y, v.z); col.push(C.r, C.g, C.b); } return this;
        },
        out() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g; },
      };
    }
    slab(w, d, h, r, b, seg) { return this.geo(['sl', w, d, h, r, b].join(), () => { const T = this.T, W = w - 2 * b, H = d - 2 * b, q = Math.max(.01, r - b), s = new T.Shape(); s.moveTo(-W / 2 + q, -H / 2); s.lineTo(W / 2 - q, -H / 2); s.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + q); s.lineTo(W / 2, H / 2 - q); s.quadraticCurveTo(W / 2, H / 2, W / 2 - q, H / 2); s.lineTo(-W / 2 + q, H / 2); s.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - q); s.lineTo(-W / 2, -H / 2 + q); s.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + q, -H / 2); const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: seg || 3, curveSegments: 5 }); g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return g; }); }
    prim(k) { const T = this.T; return this.geo('p' + k, () => ({ wheel: () => new T.CylinderGeometry(.17, .17, .13, 14).rotateX(Math.PI / 2), hub: () => new T.CylinderGeometry(.09, .09, .14, 10).rotateX(Math.PI / 2), box: () => new T.BoxGeometry(1, 1, 1), ball: () => new T.SphereGeometry(1, 12, 9), cyl: () => new T.CylinderGeometry(1, 1, 1, 10), cap: () => new T.CapsuleGeometry(.21, .26, 4, 12), head: () => new T.SphereGeometry(.235, 14, 11), hair: () => new T.SphereGeometry(.25, 14, 8, 0, 6.3, 0, 1.45), smile: () => new T.TorusGeometry(.07, .014, 5, 8, Math.PI), arrow: () => { const s = new T.Shape(); [[-.34, -.075], [.04, -.075], [.04, -.2], [.36, 0], [.04, .2], [.04, .075], [-.34, .075]].forEach((p, q) => q ? s.lineTo(...p) : s.moveTo(...p)); const g = new T.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .02, bevelThickness: .015, bevelSegments: 1 }); g.rotateX(-Math.PI / 2); return g; } })[k]()); }
    // géométrie d'une voiture : fermée (flèche sur le toit) ou ouverte (sièges visibles)
    carGeo(c, l, open) {
      return this.geo(['car', c, l, open].join(), () => {
        const A = this.bag(), G = this.bag(), len = l - .16, big = l === 3, col = COL[c][0], dk = COL[c][1], box = this.prim('box'), cl = big ? len - .62 : len - .86, cx = -(len - cl) / 2 + .12, glass = '#24487e';
        A.add(this.slab(len, .8, .3, .2, .08), col, 0, .12, 0); A.add(this.slab(len + .02, .84, .1, .2, .04), '#2a2e42', 0, .1, 0);
        if (!open) { A.add(this.slab(cl, .68, .3, .17, .09), glass, cx, .38, 0); A.add(this.slab(cl - .12, .66, .1, .16, .045), col, cx, .63, 0); (big ? [-.3, 0, .3] : [0]).forEach(k => A.add(box, col, cx + k * cl, .5, 0, { sx: .06, sy: .24, sz: .69 })); G.add(this.prim('arrow'), '#ffffff', cx, .735, 0, { sx: big ? 1.4 : 1.05, sz: 1.2 }); }
        else { A.add(this.slab(cl, .66, .03, .15, .012), '#3a2f52', cx, .41, 0); [-1, 1].forEach(s => A.add(box, dk, cx, .47, s * .33, { sx: cl, sy: .12, sz: .05 })); A.add(box, glass, cx + cl / 2, .52, 0, { sx: .05, sy: .2, sz: .62 }); this.seats(l).forEach(p => A.add(this.slab(.24, .24, .12, .06, .03), '#77689a', p[0], .42, p[1])); }
        [[len / 2 - .34, 1], [-len / 2 + .34, 1], [len / 2 - .34, -1], [-len / 2 + .34, -1]].forEach(([x, s]) => { A.add(this.prim('wheel'), '#1d2030', x, .17, s * .38); A.add(this.prim('hub'), '#e8ecf4', x, .17, s * .385); });
        [-1, 1].forEach(s => { G.add(this.prim('ball'), '#fff6c4', len / 2 - .03, .3, s * .25, { s: .085 }); G.add(box, '#ff3b4e', -len / 2 + .005, .3, s * .26, { sx: .04, sy: .08, sz: .16 }); });
        return [A.out(), G.out()];
      });
    }
    seats(l) { const len = l - .16, cl = l === 3 ? len - .62 : len - .86, cx = -(len - cl) / 2 + .12, N = SEATS[l], r = (N >> 1) - 1; return U.range(N).map(k => [cx + cl / 2 - .27 - (k >> 1) * (cl - .42) / r, k % 2 ? .17 : -.17]); }
    car(c, l, open) { const g = new this.T.Group(), [a, b] = this.carGeo(c, l, open), m = new this.T.Mesh(a, this.lit), n = new this.T.Mesh(b, this.glow); m.castShadow = m.receiveShadow = true; g.add(m, n); g.userData = { c, l, body: m, lamp: n }; return g; }
    open(g, on) { const u = g.userData, [a, b] = this.carGeo(u.c, u.l, on); u.body.geometry = a; u.lamp.geometry = b; this.dirty = 2; }
    man(c, k) {
      const v = k * 7 % 20, g = this.geo('man' + c + '.' + v, () => { const A = this.bag(), sk = SK[v % 4], hr = HR[v * 3 % 5]; A.add(this.prim('cap'), COL[c][0], 0, .36, 0).add(this.prim('head'), sk, 0, .86, 0).add(this.prim('hair'), hr, 0, .89, -.02, { rx: -.28 }); if (v % 4 === 1) A.add(this.prim('ball'), hr, 0, 1.12, -.12, { s: .1 }); if (v % 5 === 2) A.add(this.prim('cyl'), COL[c][1], 0, 1.03, .06, { sx: .3, sy: .03, sz: .34 }); [-1, 1].forEach(q => A.add(this.prim('ball'), '#1b1b2f', q * .085, .88, .215, { s: .034 })); A.add(this.prim('smile'), '#8a2f2f', 0, .81, .21, { rz: Math.PI }); return A.out(); });
      const m = new this.T.Mesh(g, this.flat); m.castShadow = true; m.scale.setScalar(.92); return m;
    }
    sprite(k, paint, s) { const T = this.T, o = new T.Sprite(this.mat('s' + k, () => { const c = document.createElement('canvas'); c.width = c.height = 256; paint(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.SpriteMaterial({ map: t, transparent: true, depthTest: false }); })); o.scale.setScalar(s); o.renderOrder = 9; return o; }
    puff(x, z) { const o = this.sprite('puff', g => { const r = g.createRadialGradient(128, 128, 8, 128, 128, 120); r.addColorStop(0, '#ffffffdd'); r.addColorStop(1, '#ffffff00'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }, .1); o.position.set(x, .25, z); this.world.add(o); this.anim(480, t => { o.scale.setScalar((.3 + t * .7) * (1 - t * t)); o.position.y = .25 + t * .5; }, () => o.removeFromParent()); }

    /* caméra : au plus près, avec toute la file et tout le parking dans l'image */
    fit() {
      const w = this.el.parentNode ? this.el.parentNode.clientWidth : 0, h = this.el.parentNode ? this.el.parentNode.clientHeight : 0, k = w + 'x' + h + '.' + this.lot.id; if (!w || !h || this.fk === k) return; this.fk = k; this.dirty = 2;
      this.R.setSize(w, h, false); const cam = this.cam, L = this.lot, e = 1.08, V = this.T.Vector3; cam.aspect = w / h; cam.updateProjectionMatrix();
      const a = L.W / 2 + RD + .15, z1 = L.H / 2 + RD + .1, pts = [[-a, z1], [a, z1], [-a, L.QZ - .5], [a, L.QZ - .5], [-L.qx - .2, L.QZ + .55], [L.qx + .2, L.QZ + .55]].map(p => new V(p[0], 0, p[1])).concat([new V(0, 2.5, L.QZ - .9)]);
      let lo = 8, hi = 90, best = null; const put = (d, cz) => { cam.position.set(0, Math.sin(e) * d, cz + Math.cos(e) * d); cam.lookAt(0, 0, cz); cam.updateMatrixWorld(); };
      for (let q = 0; q < 20; q++) { const d = (lo + hi) / 2; let ok = false; for (let cz = -4.5; cz <= 1.5; cz += .15) { put(d, cz); if (pts.every(p => { const v = p.clone().project(cam); return Math.abs(v.x) < .985 && v.y < .985 && v.y > -.985; })) { ok = true; let t = -9, b = 9; pts.forEach(p => { const y = p.clone().project(cam).y; t = Math.max(t, y); b = Math.min(b, y); }); const off = Math.abs(t + b); if (!best || best.d > d + .01 || off < best.off) best = { d, cz, off }; } } if (ok) hi = d; else lo = d; }
      if (best) put(best.d, best.cz);
    }
    clear() { this.anims = []; this.world.traverse(o => { if (o.userData.own) { o.geometry.dispose(); [].concat(o.material).forEach(m => { if (m.userData.own) { if (m.map) m.map.dispose(); m.dispose(); } }); } if (o.isInstancedMesh) o.dispose(); }); this.world.clear(); }
    dispose() { this.dead = true; this.clear(); this.cache.forEach(g => [].concat(g).forEach(o => { if (o.map) o.map.dispose(); if (o.envMap) o.envMap.dispose(); if (o.dispose) o.dispose(); })); this.R.dispose(); try { this.R.forceContextLoss(); } catch (e) { } this.el.remove(); }
  }

  class Lot3 {
    constructor(stage, b, theme, opt) {
      const st = this.st = stage, T = st.T, L = this.L = b.L; this.o = opt; this.id = b.id; this.d3 = true; this.W = L.W; this.H = L.H; this.th = theme; st.clear(); st.lot = this; st.fk = null;
      this.CX = L.W / 2; this.CZ = L.H / 2; this.SZ = -this.CZ - RD - 1.75; this.QZ = this.SZ - 2.3; this.AZ = -this.CZ - RD * .5;
      this.per = Math.max(9, Math.min(13, Math.floor((L.W + 2 * RD + 1.2) / .8))); this.qx = (this.per - 1) * .4; this.V = this.per * 2;
      this.decor(theme); this.gs = new T.Group(); st.world.add(this.gs); this.n = 0; this.pax = new Map(); this.first = true;
      this.cars = L.cars.map((c, i) => { const g = st.car(c.c, c.l, false), h = this.home(i); g.position.set(h.x, YR, h.z); g.rotation.y = h.r; st.world.add(g); return { g, st: 1, n: 0, h, men: [] }; });
      this.ring = new T.Mesh(st.geo('ring', () => new T.TorusGeometry(.4, .05, 8, 28).rotateX(Math.PI / 2)), st.mat('ring', () => new T.MeshBasicMaterial({ color: '#ffb300' }))); this.ring.position.set(-this.qx, .24, this.QZ + .55); st.world.add(this.ring);
      this.cars.forEach((o, i) => { if (b.lot[i] !== 1) return; o.g.position.y = 9; o.g.visible = false; st.anim(330, t => { o.g.visible = true; o.g.position.y = YR + 6 * (1 - t) ** 2 + (t > .8 ? Math.sin((t - .8) * 15.7) * .08 : 0); }, () => { o.g.position.y = YR; }, 30 + i * 14); });
      this.nextHop = performance.now() + 900; st.dirty = 2;
    }
    home(i) { const c = this.L.cars[i], k = (c.l - 1) / 2; return { x: c.x + .5 + DX[c.d] * k - this.CX, z: c.y + .5 + DY[c.d] * k - this.CZ, r: -c.d * Math.PI / 2 }; }
    slot(k) { return (k - (this.n - 1) / 2) * Math.min(1.62, 9.4 / this.n); }
    place(k) { const p = this.per; return k < p ? [-this.qx + k * .8, this.QZ + .55] : [this.qx - (k - p) * .8, this.QZ - .5]; }

    decor(th) {
      const st = this.st, T = st.T, w = st.world, W = this.W, H = this.H, night = th === 'nuit', A = st.bag(), G = st.bag(), box = st.prim('box'), ball = st.prim('ball'), cyl = st.prim('cyl'), CX = this.CX, CZ = this.CZ;
      st.S.background = new T.Color(night ? '#171b45' : th === 'ville' ? '#8fcf78' : '#86d06c'); st.hemi.color.set(night ? 0xb4bdff : 0xffffff); st.hemi.groundColor.set(night ? 0x5a4a9a : 0x9ab0c8); st.hemi.intensity = night ? 2.1 : 1.35; st.sun.color.set(night ? 0xd6ccff : 0xfff1d6); st.sun.intensity = night ? 1.7 : 2.15;
      const road = night ? '#333a70' : '#6a7088', line = night ? '#2de2e6' : '#ffffff', B = (x, y, z, sx, sy, sz, c, g) => (g || A).add(box, c, x, y, z, { sx, sy, sz });
      B(0, -.32, 0, 90, .2, 90, night ? '#232960' : th === 'ville' ? '#84cb6a' : '#7ccf66'); A.add(st.slab(W + 2 * RD + .7, H + 2 * RD + .7, .24, .9, .06), road, 0, -.24, 0); A.add(st.slab(W + .16, H + .16, .07, .2, .03), night ? '#454c92' : '#979eb8', 0, 0, 0);
      for (let x = 0; x < W; x++) for (let z = 0; z < H; z++) if ((x + z) % 2) B(x - CX + .5, .068, z - CZ + .5, 1, .012, 1, night ? '#515aa6' : '#a4abc4');
      for (let k = -CX - .3; k < CX + .3; k += .62) [-1, 1].forEach(s => B(k + .1, .006, s * (CZ + RD * .55), .32, .012, .05, line, G)); for (let k = -CZ - .3; k < CZ + .3; k += .62) [-1, 1].forEach(s => B(s * (CX + RD * .55), .006, k + .1, .05, .012, .32, line, G));
      B(0, -.12, this.SZ, 60, .24, 3.2, road); B(0, 0, this.QZ, 60, .4, 2.7, night ? '#5a4d9e' : '#f0e2c6'); B(0, .19, this.QZ + 1.32, 60, .06, .1, night ? '#ff3ea5' : '#d8c49c', night ? G : A);
      const E = CX + RD + 1.15, tree = (x, z, s) => { A.add(cyl, night ? '#4a3a6a' : '#8d5a2b', x, .2 * s, z, { sx: .13 * s, sy: .8 * s, sz: .13 * s }); [[0, 1, 0, .62], [.3, 1.25, .12, .42], [-.28, 1.2, -.1, .42], [0, 1.55, 0, .4]].forEach(([a, b, c, r], k) => A.add(ball, night ? ['#7a4fe0', '#8d63ee'][k % 2] : ['#43ad52', '#55c062'][k % 2], x + a * s, b * s, z + c * s, { s: r * s })); };
      [-1, 1].forEach(q => { for (let k = 0; k < 6; k++) tree(q * (E + (k % 2) * .5 + (k > 3 ? 2.4 : 0)), CZ + .6 - (k % 4) * (H / 3.6) + (q > 0 ? .8 : 0), .75 + (k * 7 % 4) * .08); });
      [-1, 1].forEach(q => { const x = q * (E - .25), z = q * 1.6; A.add(cyl, '#5a6080', x, .9, z, { sx: .05, sy: 2, sz: .05 }); G.add(ball, '#fff2b0', x, 1.95, z, { s: .17 }); if (night) { const l = new T.PointLight('#ffd98a', 10, 6); l.position.set(x * .92, 1.9, z); w.add(l); } });
      if (th === 'jouet') {   // pelouse, champignons et fleurs derrière la file
        for (let k = 0; k < 26; k++) { const x = -12 + k * .96, z = this.QZ - 1.75 - (k * 5 % 4) * .5, c = ['#ff5d8f', '#ffc81e', '#ffffff', '#9b6bff'][k % 4]; A.add(cyl, '#2f8f3a', x, .05, z, { sx: .025, sy: .5, sz: .025 }); A.add(ball, c, x, .34, z, { s: .16 }); A.add(ball, '#8a5a00', x, .4, z + .07, { s: .07 }); }
        [[-6.5, 1.2], [-3.4, .9], [1.2, 1.1], [4.4, .8], [7.4, 1.2], [-10, 1], [11, 1]].forEach(([x, s]) => { const z = this.QZ - 3.3; A.add(cyl, '#fff3df', x, .3 * s, z, { sx: .28 * s, sy: .8 * s, sz: .28 * s }); A.add(ball, '#ff5a6a', x, .8 * s, z, { sx: .8 * s, sy: .55 * s, sz: .8 * s }); [[.3, .5], [-.35, .45], [0, .62]].forEach(([a, b]) => A.add(ball, '#ffffff', x + a * s, (.75 + b * .8) * s, z + .35 * s, { s: .12 * s })); });
      } else {
        const bz = this.QZ - 2.55, cols = night ? ['#352c78', '#2a3a86', '#45307f', '#2d3f8f', '#3a2c7a'] : ['#ff9f80', '#ffd27a', '#8fc7ff', '#c9a7ff', '#8fe0c0'];
        cols.forEach((c, k) => {   // cinq façades, répétées de chaque côté
          const cv = document.createElement('canvas'); cv.width = 128; cv.height = 192; const g = cv.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 128, 192); for (let y = 0; y < 5; y++) for (let q = 0; q < 3; q++) { const on = (k + y * 2 + q * (y + 1)) % 3; g.fillStyle = night ? (on ? '#ffe27a' : '#1d2050') : '#fff'; g.fillRect(12 + q * 38, 14 + y * 36, 28, 24); if (!night) { g.fillStyle = '#6fb2e6'; g.fillRect(15 + q * 38, 17 + y * 36, 22, 18); g.fillStyle = '#ffffff90'; g.fillRect(17 + q * 38, 19 + y * 36, 5, 14); } }
          const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = night ? new T.MeshBasicMaterial({ map: t }) : new T.MeshLambertMaterial({ map: t }); m.userData.own = 1; const h = [2.6, 3.4, 2.3, 3.1, 2.5][k];
          [-2, -1, 0, 1, 2].forEach(r => { const x = (k - 2) * 2.6 + r * 13; if (Math.abs(x) > 22) return; const o = new T.Mesh(new T.BoxGeometry(2.3, h, 1.8), m); o.userData.own = r === -2 || k ? 1 : 1; o.position.set(x, h / 2 - .2, bz); w.add(o); A.add(st.slab(2.5, 2, .18, .12, .05), night ? '#3a2f80' : '#ffffff', x, h - .2, bz); if (night) B(x, h - .06, bz + 1.02, 2.4, .08, .05, k % 2 ? '#ff3ea5' : '#2de2e6', G); });
        });
        const ax = Math.min(3.4, this.qx - .9); A.add(box, night ? '#2de2e6' : '#ff7b00', ax, 1.9, this.QZ - 1.3, { sx: 2.6, sy: .1, sz: .9 }); [-1.2, 1.2].forEach(q => A.add(cyl, '#5a6080', ax + q, .95, this.QZ - 1.6, { sx: .05, sy: 1.9, sz: .05 }));
        if (!night) [-1, 1].forEach(q => { const x = q * (E - .3), z = q * -2.6; A.add(cyl, '#e63946', x, .1, z, { sx: .18, sy: .6, sz: .18 }); A.add(ball, '#e63946', x, .42, z, { s: .19 }); });
      }
      const a = new T.Mesh(A.out(), st.flat), g = new T.Mesh(G.out(), st.glow); a.userData.own = g.userData.own = 1; a.receiveShadow = a.castShadow = true; w.add(a, g);
      // les matériaux partagés ne sont pas jetés entre deux niveaux
    }
    slots(n, base) {
      const st = this.st, T = st.T, A = st.bag(), G = st.bag(), box = st.prim('box'), night = this.th === 'nuit'; this.gs.traverse(o => { if (o.geometry && o.userData.own) o.geometry.dispose(); }); this.gs.clear(); this.n = n; const sw = Math.min(1.36, 9.4 / n - .2);
      for (let k = 0; k < n; k++) { const x = this.slot(k), c = k >= base ? '#ffd447' : night ? '#2de2e6' : '#ffffff'; A.add(box, night ? '#22264f' : '#454b66', x, .015, this.SZ, { sx: sw, sy: .04, sz: 2.9 }); [[-sw / 2, 0, .06, 2.9], [sw / 2, 0, .06, 2.9], [0, -1.45, sw, .06]].forEach(([a, b, q, r]) => G.add(box, c, x + a, .05, this.SZ + b, { sx: q, sy: .02, sz: r })); const P = st.mat('P', () => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#ffffff70'; g.font = '900 56px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 32, 36); return new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true }); }), m = new T.Mesh(st.geo('Pg', () => new T.PlaneGeometry(.7, .7).rotateX(-Math.PI / 2)), P); m.position.set(x, .06, this.SZ); this.gs.add(m); }
      const a = new T.Mesh(A.out(), st.flat), g = new T.Mesh(G.out(), st.glow); a.userData.own = g.userData.own = 1; a.receiveShadow = true; this.gs.add(a, g);
    }
    pick(px, py) {   // la voiture la plus proche du doigt
      const st = this.st, r = st.el.getBoundingClientRect(), v = new st.T.Vector3((px - r.left) / r.width * 2 - 1, 1 - (py - r.top) / r.height * 2, .5).unproject(st.cam), o = st.cam.position; v.sub(o); const t = (.45 - o.y) / v.y, x = o.x + v.x * t, z = o.z + v.z * t; let b = -1, bd = .78;
      this.cars.forEach((q, i) => { if (q.st !== 1) return; const c = this.L.cars[i], h = (c.l - 1) / 2, ux = DX[c.d], uz = DY[c.d], a = U.clamp((x - q.h.x) * ux + (z - q.h.z) * uz, -h, h), d = Math.hypot(x - q.h.x - ux * a, z - q.h.z - uz * a); if (d < bd) { bd = d; b = i; } }); return b;
    }
    path(i, k) {
      const c = this.L.cars[i], h = this.cars[i].h, X = this.CX + RD * .5, u = this.AZ, d = -u, tx = this.slot(k), P = [[h.x, h.z]]; if (c.d === 0) P.push([X, h.z]); else if (c.d === 2) P.push([-X, h.z]); else P.push([h.x, c.d === 3 ? u : d]);
      let p = P[1]; if (c.d === 1) { P.push([tx < 0 ? -X : X, d]); p = P[2]; } if (p[1] !== u) P.push([p[0], u]); P.push([tx, u], [tx, this.SZ]); return P;
    }
    // suit un trajet : virages coupés, le nez pointe vers l'avant
    follow(o, P, ms, end) {
      const Q = P.filter((p, k) => !k || Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]) > .05), L = [0]; for (let k = 1; k < Q.length; k++) L.push(L[k - 1] + Math.hypot(Q[k][0] - Q[k - 1][0], Q[k][1] - Q[k - 1][1])); const T = L[L.length - 1], raw = s => { s = U.clamp(s, 0, T); let k = 1; while (k < Q.length - 1 && L[k] < s) k++; const f = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); return [Q[k - 1][0] + (Q[k][0] - Q[k - 1][0]) * f, Q[k - 1][1] + (Q[k][1] - Q[k - 1][1]) * f]; };
      const pos = s => { let x = 0, z = 0; for (let q = -2; q <= 2; q++) { const p = raw(U.clamp(s + q * .2, Math.max(0, 2 * s - T), Math.min(T, 2 * s))); x += p[0]; z += p[1]; } return [x / 5, z / 5]; }; let pf = 0;
      this.st.anim(ms, t => { const s = ease(t) * T, a = pos(Math.max(0, s - .3)), b = pos(Math.min(T, s + .3)), p = pos(s); o.g.position.set(p[0], YR, p[1]); o.g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]); if (t - pf > .13) { pf = t; this.st.puff(p[0] - (b[0] - a[0]) * 1.4, p[1] - (b[1] - a[1]) * 1.4); } }, end);
    }
    bump(i) {
      const st = this.st, o = this.cars[i], c = this.L.cars[i]; if (o.busy) return; let n = 0, hit = -1; for (let x = c.x + DX[c.d] * c.l, y = c.y + DY[c.d] * c.l; hit < 0 && n < 12; x += DX[c.d], y += DY[c.d], n++) hit = this.L.cars.findIndex((q, j) => this.cars[j].st === 1 && J.cells(q).some(p => p[0] === x && p[1] === y));
      const m = Math.max(0, n - 1) + .13, a = 90 + m * 55; o.busy = 1; const X = DX[c.d], Z = DY[c.d];
      st.anim(a, t => { o.g.position.set(o.h.x + X * m * t * t, YR, o.h.z + Z * m * t * t); }, () => {
        const fx = o.h.x + X * (m + c.l / 2 - .05), fz = o.h.z + Z * (m + c.l / 2 - .05);
        const star = st.sprite('star', g => { g.translate(128, 128); const s = (R, r, col, ln) => { g.beginPath(); for (let k = 0; k < 18; k++) { const q = k % 2 ? r : R, w = k / 18 * 6.283; g.lineTo(Math.cos(w) * q, Math.sin(w) * q); } g.closePath(); if (ln) { g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.stroke(); } g.fillStyle = col; g.fill(); }; s(112, 56, '#ffc81e', 1); s(66, 30, '#ff5a1f'); }, .1), tut = st.sprite('tut', g => { g.fillStyle = '#fff'; g.strokeStyle = '#17305e'; g.lineWidth = 9; g.beginPath(); if (g.roundRect) g.roundRect(14, 60, 228, 96, 44); else g.rect(14, 60, 228, 96); g.fill(); g.stroke(); g.beginPath(); g.moveTo(90, 152); g.lineTo(82, 196); g.lineTo(130, 152); g.fill(); g.stroke(); g.fillRect(86, 142, 48, 12); g.fillStyle = '#17305e'; g.font = '900 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Tut !', 128, 110); }, .1);
        star.position.set(fx, .6, fz); tut.position.set(U.clamp(o.h.x + .5, -this.CX + .6, this.CX - .4), 1.6, o.h.z - .6); st.world.add(star, tut); st.anim(620, t => { const k = t < .2 ? t * 5 : 1; star.scale.setScalar(t < .45 ? k : .001); tut.scale.setScalar(1.7 * k * (t > .85 ? (1 - t) / .15 + .001 : 1)); }, () => { star.removeFromParent(); tut.removeFromParent(); });
        if (hit >= 0 && this.cars[hit].st === 1) { const q = this.cars[hit]; st.anim(260, t => { q.g.rotation.z = Math.sin(t * 19) * .07 * (1 - t); if (!q.busy) { q.g.position.x = q.h.x + X * .07 * Math.sin(t * 3.1); q.g.position.z = q.h.z + Z * .07 * Math.sin(t * 3.1); } }, () => { q.g.rotation.z = 0; if (q.st === 1 && !q.busy) q.g.position.set(q.h.x, YR, q.h.z); }); }
        st.anim(a + 90, t => { if (o.st !== 1) return; const k = 1 - ease(t); o.g.position.set(o.h.x + X * m * k, YR, o.h.z + Z * m * k); }, () => { o.busy = 0; });
      });
    }
    refuse() { this.st.anim(360, t => { this.gs.position.x = Math.sin(t * 25) * .16 * (1 - t); }, () => { this.gs.position.x = 0; }); }
    idle(now) {   // petits mouvements même quand rien ne se passe
      let on = false; const f = this.front; if (f && f.parent && now > this.nextHop) { const t = (now - this.nextHop) / 420; if (t < 1) { f.position.y = .2 + Math.abs(Math.sin(t * 6.283)) * .16; this.ring.scale.setScalar(1 + Math.sin(t * 3.1) * .15); } else { f.position.y = .2; this.ring.scale.setScalar(1); this.nextHop = now + 1500; } on = true; }
      if (this.hi >= 0 && this.cars[this.hi].st === 1 && !this.cars[this.hi].busy) { const g = this.cars[this.hi].g, k = Math.abs(Math.sin(now / 230)); g.scale.setScalar(1 + k * .09); g.position.y = YR + k * .28; on = true; }
      if (this.jam) { this.cars.forEach((o, i) => { if (o.st === 2 && !o.run) o.g.rotation.z = Math.sin(now / 28 + i) * .035; }); on = true; }
      return on;
    }
    update(b, snd) {
      const st = this.st, t0 = this.first; this.first = false; if (this.n !== b.sl.length) { this.slots(b.sl.length, this.L.S); b.sl.forEach((i, k) => { if (i >= 0 && this.cars[i].st === 2 && !this.cars[i].run) this.cars[i].g.position.x = this.slot(k); }); }
      const J0 = !!b.jam; if (this.jam && !J0) this.cars.forEach(o => { o.g.rotation.z = 0; }); this.jam = J0;
      b.lot.forEach((v, i) => {
        const o = this.cars[i], k = b.sl.indexOf(i), c = this.L.cars[i];
        if (v === 0 && o.st === 1 && k >= 0) {
          o.st = 2; o.k = k; o.g.scale.setScalar(1); o.busy = 0; const end = () => { o.run = 0; o.g.position.set(this.slot(k), YR - .03, this.SZ); o.g.rotation.y = Math.PI / 2; st.open(o.g, true); };
          if (t0) end(); else { o.run = 1; this.follow(o, this.path(i, k), J.ARR - 60, end); if (snd) Sfx.play('move'); }
        }
        if (v === 2 && o.st !== 3) {
          const was = o.st; o.st = 3; if (t0 || was === 1) { o.g.removeFromParent(); return; } const x = o.g.position.x, sg = x < 0 ? -1 : 1; let pf = 0;
          st.anim(760, t => { const a = Math.min(1, t / .34), q = t < .34 ? 0 : (t - .34) / .66; o.g.position.set(x + sg * 15 * q * q, YR - .03, this.SZ + (this.AZ - this.SZ) * ease(a)); o.g.rotation.y = turn(Math.PI / 2, sg > 0 ? 0 : Math.PI, U.clamp((t - .24) / .3, 0, 1)); if (t - pf > .1) { pf = t; st.puff(o.g.position.x - sg * 1.2, o.g.position.z); } }, () => o.g.removeFromParent());
          if (snd) { Sfx.tone(660, .1, 'triangle', .1); Sfx.tone(880, .12, 'triangle', .1, .08); }
        }
        if (b.n[i] !== o.n) { const s = st.seats(c.l); for (let q = o.n; q < b.n[i]; q++) this.sit(o, s[q], c.c, t0 ? null : [...this.pax.keys()][q - o.n], i * 5 + q); o.n = b.n[i]; }
      });
      // la file avance
      const L = this.L; if (this.qi == null) this.qi = b.qi; for (let k = this.qi; k < b.qi; k++) { const e = this.pax.get(k); if (e) { this.pax.delete(k); e.removeFromParent(); } } if (b.qi !== this.qi && snd && b.last != null) Sfx.tone(440 + (b.n[b.last] || 0) * 70, .06, 'triangle', .09); this.qi = b.qi;
      for (let k = b.qi; k < Math.min(L.q.length, b.qi + this.V); k++) {
        let e = this.pax.get(k); const p = this.place(k - b.qi), q = [...p]; if (!e) { e = st.man(+L.q[k], k); st.world.add(e); this.pax.set(k, e); if (t0) e.position.set(p[0], .2, p[1]); else e.position.set(p[0] - (this.per * 2 > 0 ? .8 : 0), .2, p[1]); e.userData.p = t0 ? q : null; }
        const w = e.userData.p; if (!w || w[0] !== q[0] || w[1] !== q[1]) { e.userData.p = q; const x = e.position.x, z = e.position.z, id = e.userData.a = (e.userData.a || 0) + 1; st.anim(150, t => { if (e.userData.a !== id) return; e.position.set(x + (q[0] - x) * t, .2 + Math.sin(t * 3.14) * .07, z + (q[1] - z) * t); }); }
        if (k === b.qi) this.front = e;
      }
      this.ring.visible = b.qi < L.q.length; this.more = Math.max(0, L.q.length - b.qi - this.V);
      const hi = b.hint && b.hint.i >= 0 ? b.hint.i : -1; if (this.hi !== hi) { const o = this.cars[this.hi]; if (o && o.st === 1) { o.g.scale.setScalar(1); o.g.position.y = YR; } this.hi = hi; }
      if (b.done && !this.party) { this.party = 1; if (!t0) this.fete(); }
      st.dirty = 2;
    }
    // un passager court jusqu'à son siège
    sit(o, s, c, key, k) {
      const st = this.st, m = st.man(c, key == null ? k : key), src = key != null && this.pax.get(key), to = new st.T.Vector3(o.g.position.x + s[1], .3, this.SZ - s[0]), from = src ? src.position.clone() : new st.T.Vector3(-this.qx, .2, this.QZ + .55), sc = .62;
      const seat = () => { m.removeFromParent(); m.scale.setScalar(sc); m.position.set(s[0], .33, s[1]); m.rotation.set(0, Math.PI / 2, 0); o.g.add(m); st.dirty = 2; };
      if (key == null) return seat(); st.world.add(m); m.position.copy(from); const an = Math.atan2(to.x - from.x, to.z - from.z);
      st.anim(300, t => { m.position.lerpVectors(from, to, t); m.position.y += Math.abs(Math.sin(t * 9.4)) * .14 + (t > .7 ? Math.sin((t - .7) / .3 * 3.14) * .5 : 0); m.rotation.set(.18, an, Math.sin(t * 28) * .16); m.scale.setScalar(.92 + (sc - .92) * t); }, seat);
    }
    /* parking vidé : tour d'honneur et confettis */
    fete() {
      const st = this.st, T = st.T, g = new T.Group(), used = [...new Set(this.L.cars.map(c => c.c))].slice(0, 3), R = Math.min(this.W, this.H) * .34, N = 150; st.world.add(g);
      const cs = used.map((c, k) => { const v = st.car(c, 2, true); st.seats(2).forEach((s, q) => { const m = st.man(c, k * 5 + q); m.scale.setScalar(.62); m.position.set(s[0], .33, s[1]); m.rotation.y = Math.PI / 2; v.add(m); }); v.scale.setScalar(1.1); g.add(v); return v; });
      const im = new T.InstancedMesh(st.geo('conf', () => new T.PlaneGeometry(.17, .11)), st.mat('conf', () => new T.MeshBasicMaterial({ side: T.DoubleSide })), N); im.frustumCulled = false; const D = U.range(N).map(k => ({ x: (Math.random() - .5) * 4, z: (Math.random() - .5) * 3, vx: (Math.random() - .5) * 8, vz: (Math.random() - .5) * 9, vy: 7 + Math.random() * 6, r: Math.random() * 6 })); D.forEach((d, k) => im.setColorAt(k, new T.Color(COL[k % 7][0]))); g.add(im);
      const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V1 = new T.Vector3(), one = new T.Vector3(1, 1, 1);
      st.anim(2600, t => { const s = t * 2.6; cs.forEach((v, k) => { const a = s * 3.1 + k * 6.283 / cs.length, gr = Math.min(1, s * 4); v.position.set(Math.cos(a) * R, YR + Math.abs(Math.sin(s * 9 + k)) * .12, Math.sin(a) * R); v.rotation.y = -a - Math.PI / 2; v.scale.setScalar(1.1 * gr); }); D.forEach((d, k) => { const y = Math.max(.1, .5 + d.vy * s - 6.5 * s * s); E.set(d.r + s * 7, d.r * 2, s * 5 + k); M.compose(V1.set(d.x + d.vx * Math.min(s, 1.4) * .6, y, d.z + d.vz * Math.min(s, 1.4) * .6), Q.setFromEuler(E), one); im.setMatrixAt(k, M); }); im.instanceMatrix.needsUpdate = true; });
    }
  }
  window.__JAM3D = { Stage, Lot3, THEMES };
})();
