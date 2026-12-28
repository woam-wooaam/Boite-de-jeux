/* Bombes : le terrain en 3D (three.js) — décor, personnages articulés, caisses qui éclatent, explosions.
   __BO3D(hôte, état, { yaw, mir, me }) → { frame(root), dispose() }. mir : terrain en miroir, pour garder son coin en bas à droite. */
'use strict';
window.__BO3D = function (host, s0, view) {
  const { W, H, FUSE, FLAME, SHRINK_AT, ITEMS, idx, blastCells } = window.__BO, { canvasTex, emojiTex } = window.BJ3D;
  const T3 = THREE, fete = s0.deco === 'fete', PI = Math.PI, gx = x => x - W / 2 + 0.5, gz = y => y - H / 2 + 0.5, bin = [], keep = o => (bin.push(o), o);
  const S = Perso3D.shapes(T3), weld = parts => keep(Perso3D.weld(T3, parts)), rnd = Math.random;
  const renderer = new T3.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T3.PCFSoftShadowMap; host.append(renderer.domElement);
  const scene = new T3.Scene(), world = new T3.Group(); world.rotation.y = view.yaw || 0; if (view.mir) world.scale.x = -1; scene.add(world);
  scene.background = new T3.Color(fete ? 0x5b2a9d : 0x4f9e3c);
  const cam = new T3.PerspectiveCamera(17, 1, 1, 160), look = new T3.Vector3(0, 0, 0), camPos = new T3.Vector3(), EL = s0.players && view.me.length === 1 && Math.abs(view.yaw) === PI / 2 ? 1.14 : 1.04, UP = new T3.Vector3(0, 1, 0);
  // caméra au plus près, tout le terrain dans l'image et bien centré
  function fit() {
    const pts = []; [-W / 2 - 0.5, W / 2 + 0.5].forEach(x => [-H / 2 - 0.5, H / 2 + 0.5].forEach(z => [0, 0.9].forEach(y => pts.push(new T3.Vector3(x, y, z).applyAxisAngle(UP, view.yaw || 0)))));
    let lo = 12, hi = 95, oz = 0; const put = d => { look.set(0, 0, oz); cam.position.set(0, Math.sin(EL) * d, Math.cos(EL) * d + oz); cam.lookAt(look); cam.updateMatrixWorld(); };
    const span = () => { let a = 9, b = -9, x = 0; pts.forEach(p => { const v = p.clone().project(cam); a = Math.min(a, v.y); b = Math.max(b, v.y); x = Math.max(x, Math.abs(v.x)); }); return [a, b, x]; };
    for (let k = 0; k < 26; k++) { const d = (lo + hi) / 2; put(d); let r = span(); for (let j = 0; j < 3; j++) { oz -= (r[0] + r[1]) / 2 * d * 0.15; put(d); r = span(); } if (r[2] <= 0.985 && r[1] - r[0] <= 1.96) hi = d; else lo = d; }
    put(hi); camPos.copy(cam.position);
  }
  scene.add(new T3.HemisphereLight(fete ? 0xfff0fa : 0xf4fbff, fete ? 0x8a5bd0 : 0x6fa356, 1.45));
  const sun = new T3.DirectionalLight(0xfff0d2, 2.5); sun.position.set(-6, 13, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 34 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun);
  const std = (c, o) => keep(new T3.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.8 }, o))), basic = o => keep(new T3.MeshBasicMaterial(o)), vc = std(0xffffff, { vertexColors: true });
  const add = (geo, mat, x, y, z, par) => { const m = new T3.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (par || world).add(m); return m; };

  /* ---------- sol, bordure, alentours ---------- */
  const PX = 48, floorTex = keep(canvasTex(W * PX, H * PX, g => {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const o = (x + y) % 2, X = x * PX, Y = y * PX; g.fillStyle = fete ? (o ? '#ffe9c9' : '#ffd3dd') : (o ? '#a9de6b' : '#97d15a'); g.fillRect(X, Y, PX, PX);
      if (!fete) for (let k = 0; k < 5; k++) { const a = X + 5 + rnd() * 36, b = Y + 8 + rnd() * 34; g.strokeStyle = rnd() < 0.5 ? '#c4ee8c' : '#82bf49'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, b); g.lineTo(a - 2, b - 5); g.moveTo(a, b); g.lineTo(a + 3, b - 4); g.stroke(); }
      else { g.strokeStyle = '#ffffff90'; g.lineWidth = 2; g.strokeRect(X + 5, Y + 5, PX - 10, PX - 10); }
    }
  }));
  const floor = add(keep(new T3.PlaneGeometry(W, H)), std(0xffffff, { map: floorTex, roughness: 1 }), 0, 0, 0); floor.rotation.x = -PI / 2; floor.castShadow = false;
  const out = add(keep(new T3.PlaneGeometry(60, 60)), std(fete ? 0x6b35b5 : 0x5fb047, { roughness: 1 }), 0, -0.06, 0); out.rotation.x = -PI / 2; out.castShadow = false;
  const C8 = keep(new T3.CylinderGeometry(1, 1, 1, 9)), K8 = keep(new T3.ConeGeometry(1, 1, 12));
  const rim = [], RC = fete ? [0xff5d8f, 0xfff4e0] : [0xe9dcc3, 0xd8c7a6];
  for (let k = 0; k < W + 1; k++) [-1, 1].forEach(q => rim.push([S.box, RC[k % 2], k - W / 2, 0.14, q * (H / 2 + 0.21), null, [0.96, 0.4, 0.42]]));
  for (let k = 0; k < H; k++) [-1, 1].forEach(q => rim.push([S.box, RC[(k + 1) % 2], q * (W / 2 + 0.21), 0.14, k - H / 2 + 0.5, null, [0.42, 0.4, 0.96]]));
  [-1, 1].forEach(a => [-1, 1].forEach(b => { rim.push([C8, fete ? 0xffc928 : 0xc9b48c, a * (W / 2 + 0.21), 0.24, b * (H / 2 + 0.21), null, [0.36, 0.62, 0.36]], [S.lite, fete ? 0xffffff : 0x58b04a, a * (W / 2 + 0.21), 0.66, b * (H / 2 + 0.21), null, 0.31]); }));
  add(weld(rim), vc, 0, 0, 0);
  const deco = []; for (let k = 0; k < 240; k++) {
    const x = (rnd() - 0.5) * 30, z = (rnd() - 0.5) * 30; if (Math.abs(x) < W / 2 + 1.1 && Math.abs(z) < H / 2 + 1.1) continue; const r = 0.7 + rnd() * 0.5;
    if (fete) { const c = [0xff5d8f, 0xffc928, 0x3ec1ff, 0x5fe08c][k % 4]; if (k % 3 || k > 120) deco.push([S.lite, c, x, 0.02, z, null, [0.2, 0.05, 0.2]]); else deco.push([C8, 0xffffff, x, 0.5, z, null, [0.03, 1, 0.03]], [S.lite, c, x, 1.25, z, null, [0.34, 0.42, 0.34]]); }
    else if (k % 4 === 0) deco.push([C8, 0x4a9438, x + 0.35, -0.05, z - 0.2, null, [0.62 * r, 0.02, 0.5 * r]], [C8, 0x8a5a34, x, 0.25, z, null, [0.13, 0.5, 0.13]], [S.lite, 0x3f9142, x, 0.8 * r, z, null, [0.6 * r, 0.55 * r, 0.6 * r]], [S.lite, 0x57ac4c, x - 0.12, 1.2 * r, z - 0.05, null, [0.42 * r, 0.4 * r, 0.42 * r]]);
    else if (k % 4 === 1) deco.push([S.lite, 0xb9b4a8, x, 0.05, z, null, [0.3 * r, 0.2 * r, 0.25 * r]]);
    else deco.push([S.lite, [0xffffff, 0xffd84d, 0xff8fb1][k % 3], x, 0.05, z, null, [0.1, 0.07, 0.1]], [S.lite, 0x7fcf5a, x + 0.2, 0, z, null, [0.24, 0.12, 0.2]]);
  }
  add(weld(deco), vc, 0, 0, 0).castShadow = false;

  /* ---------- pièces du terrain ---------- */
  const beam = (c, x, y, z, a, b, d, r) => [S.box, c, x, y, z, r || null, [a, b, d]], G = {};
  // colonne : tente rayée (fête) ou pierre moussue (jardin)
  const walls = fete ? [0, 1].map(v => weld([[C8, 0xfff4e0, 0, 0.17, 0, null, [0.44, 0.34, 0.44]], [C8, v ? 0x3a86ff : 0xe63950, 0, 0.36, 0, null, [0.48, 0.09, 0.48]], ...[0, 1, 2, 3].map(k => [K8, k % 2 ? 0xffffff : v ? 0x3a86ff : 0xe63950, 0, 0.4 + 0.33 - k * 0.0 + k * 0.1, 0, null, [0.46 - k * 0.105, 0.66 - k * 0.12, 0.46 - k * 0.105]]), [S.lite, 0xffc928, 0, 1.18, 0, null, 0.075]]))
    : [0, 1, 2].map(v => weld([[S.box, 0xa9a69c, 0, 0.29, 0, null, [0.86, 0.6, 0.86]], [S.box, 0xc9c5b8, 0, 0.6, 0, null, [0.94, 0.14, 0.94]], [S.box, 0x8f8c84, 0, 0.05, 0, null, [0.94, 0.12, 0.94]], beam(0x918e85, 0, 0.32, 0.432, 0.86, 0.025, 0.01), beam(0x918e85, 0.12, 0.2, 0.432, 0.025, 0.22, 0.01), beam(0x918e85, 0.432, 0.32, 0, 0.01, 0.025, 0.86),
      [S.lite, 0x5cb84a, -0.06 + v * 0.05, 0.68, 0, null, [0.4, 0.13, 0.36]], [S.lite, 0x79cf5c, 0.12 - v * 0.1, 0.74, 0.1, null, [0.24, 0.12, 0.22]], ...(v ? [[S.lite, v > 1 ? 0xffffff : 0xff8fb1, 0.12, 0.86, 0.06, null, [0.085, 0.05, 0.085]], [S.lite, 0xffd84d, 0.12, 0.89, 0.06, null, 0.036]] : [])]));
  // caisse en bois, ou paquet cadeau
  const crate = fete ? [0, 1, 2].map(v => { const c = [0x3a86ff, 0x9b5de5, 0x20c997][v], r = 0xffd23f; return weld([[S.box, c, 0, 0.36, 0, null, [0.8, 0.72, 0.8]], [S.box, new T3.Color(c).lerp(new T3.Color(0xffffff), 0.12), 0, 0.68, 0, null, [0.88, 0.16, 0.88]], beam(r, 0, 0.385, 0, 0.17, 0.77, 0.9), beam(r, 0, 0.385, 0, 0.9, 0.77, 0.17), [S.lite, r, -0.13, 0.84, 0, [0, 0, 0.5], [0.16, 0.08, 0.1]], [S.lite, r, 0.13, 0.84, 0, [0, 0, -0.5], [0.16, 0.08, 0.1]]]); })
    : [0, 1].map(v => { const l = v ? 0xe2a45c : 0xeab268, m = v ? 0xc98743 : 0xd2934d, P = [[S.box, m, 0, 0.4, 0, null, [0.78, 0.74, 0.78]]]; [-1, 1].forEach(a => { [-1, 1].forEach(b => P.push(beam(l, a * 0.38, 0.41, b * 0.38, 0.14, 0.82, 0.14), beam(l, 0, 0.41 + a * 0.34, b * 0.38, 0.82, 0.14, 0.13), beam(l, a * 0.38, 0.41 + b * 0.34, 0, 0.13, 0.14, 0.82))); P.push(beam(l, 0, 0.41, a * 0.395, 0.86, 0.12, 0.06, [0, 0, a * 0.75])); });
      P.push(beam(l, 0, 0.785, 0, 0.94, 0.05, 0.12, [0, v ? 0.78 : -0.78, 0]), beam(0xa96a31, -0.13, 0.773, 0, 0.02, 0.01, 0.6), beam(0xa96a31, 0.13, 0.773, 0, 0.02, 0.01, 0.6)); [-1, 1].forEach(a => [-1, 1].forEach(b => P.push([S.box, 0x6b4a2c, a * 0.38, 0.825, b * 0.38, null, [0.05, 0.02, 0.05]]))); return weld(P); });
  G.stone = weld([[S.box, 0x8b93a7, 0, 0.44, 0, null, [0.97, 0.88, 0.97]], [S.box, 0xa9b1c4, 0, 0.88, 0, null, [0.86, 0.08, 0.86]], [S.box, 0x757d92, 0, 0.93, 0, [0, 0.78, 0], [0.5, 0.02, 0.09]], [S.box, 0x757d92, 0, 0.93, 0, [0, -0.78, 0], [0.5, 0.02, 0.09]]]);
  const TOK = { B: 0xffc928, F: 0xff7b2e, S: 0xff6fae, P: 0x25b5e8 }, token = {}; Object.keys(TOK).forEach(k => { token[k] = weld([[S.cyl, 0xffffff, 0, 0.06, 0, null, [0.42, 0.1, 0.42]], [S.cyl, TOK[k], 0, 0.1, 0, null, [0.37, 0.09, 0.37]]]); });
  G.ball = keep(new T3.SphereGeometry(0.33, 18, 12)); G.top = weld([[S.cyl, 0x596073, 0.13, 0.63, 0, [0, 0, -0.42], [0.11, 0.1, 0.11]], [S.limb, 0xd9b98a, 0.2, 0.74, 0, [0, 0, -0.6], [0.03, 0.05, 0.03]]]);
  G.fire = [0, 1, 2].map(() => { const P = [[S.lite, 0xf2430f, 0, 0.14, 0, null, [0.52, 0.34, 0.52]]]; for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2 + rnd(), r = 0.27; P.push([S.lite, k % 2 ? 0xff5a14 : 0xff7a1a, Math.cos(a) * r, 0.2 + rnd() * 0.16, Math.sin(a) * r, null, 0.22 + rnd() * 0.08]); } for (let k = 0; k < 4; k++) { const a = k / 4 * PI * 2 + rnd(); P.push([S.lite, 0xffb21f, Math.cos(a) * 0.15, 0.42 + rnd() * 0.1, Math.sin(a) * 0.15, null, 0.2]); } P.push([S.lite, 0xffe45c, 0, 0.55, 0, null, [0.2, 0.17, 0.2]], [S.lite, 0xfffbe0, 0, 0.68, 0, null, [0.1, 0.09, 0.1]]); return weld(P); });
  const fireM = basic({ vertexColors: true }), plane = keep(new T3.PlaneGeometry(1, 1)), ringG = keep(new T3.RingGeometry(0.34, 0.45, 32)), waveG = keep(new T3.RingGeometry(0.8, 1, 40));
  const spr = (map, o) => new T3.Sprite(keep(new T3.SpriteMaterial(Object.assign({ map, transparent: true, depthWrite: false }, o))));
  const glowT = keep(canvasTex(64, 64, g => { const r = g.createRadialGradient(32, 32, 1, 32, 32, 32); r.addColorStop(0, '#ffffff'); r.addColorStop(0.3, '#ffd86bdd'); r.addColorStop(1, '#ff7a1a00'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }));

  const cells = new Array(W * H).fill(null), cellCh = new Array(W * H).fill('');
  function build(i, c, now) {
    const x = gx(i % W), z = gz((i / W) | 0); let o = null;
    if (c === '#') o = add(walls[(i * 7) % walls.length], vc, x, 0, z);
    else if (c === 'b') { o = add(crate[(i * 5) % crate.length], vc, x, 0, z); o.rotation.y = fete ? 0 : (i % 3 - 1) * 0.05; }
    else if (c === 'X') { o = add(G.stone, vc, x, 0, z); o.userData.drop = now; }
    else if (ITEMS[c]) { o = new T3.Group(); o.position.set(x, 0, z); const t = add(token[c], vc, 0, 0, 0, o), e = spr(emojiTex(ITEMS[c])); e.scale.set(0.74, 0.74, 1); e.position.y = 0.52; o.add(e); o.userData = { e, t, born: now }; world.add(o); }
    return o;
  }

  /* ---------- éclats, fumée, ondes ---------- */
  const bits = [], chipM = [fete ? 0x3a86ff : 0xe2a45c, fete ? 0xffd23f : 0xb97a3a].map(c => std(c)), smokeM = std(0xf3f0ea, { roughness: 1 }), chipG = keep(new T3.BoxGeometry(0.3, 0.07, 0.12)), puffG = keep(new T3.SphereGeometry(0.2, 9, 7)), waves = [];
  function bit(kind, x, y, z, sp) {
    let b = bits.find(q => !q.on && q.kind === kind); if (!b) { if (bits.length > 130) return; b = { kind, m: add(kind ? puffG : chipG, kind ? smokeM : chipM[bits.length % 2], 0, 0, 0) }; b.m.castShadow = !kind; bits.push(b); }
    const a = rnd() * PI * 2, v = sp * (0.4 + rnd() * 0.8); b.on = 1; b.t = 0; b.life = kind ? 0.5 + rnd() * 0.45 : 0.7 + rnd() * 0.4; b.m.visible = true; b.m.position.set(x + Math.cos(a) * 0.15, y, z + Math.sin(a) * 0.15); b.v = [Math.cos(a) * v, kind ? 0.9 + rnd() : 3 + rnd() * 2.6, Math.sin(a) * v]; b.s = kind ? 0.8 + rnd() * 0.9 : 0.8 + rnd() * 0.7;
  }
  function wave(x, z) { let w = waves.find(q => !q.on); if (!w) { const m = new T3.Mesh(waveG, basic({ color: 0xffffff, transparent: true, depthWrite: false, side: T3.DoubleSide })), f = spr(glowT, { blending: T3.AdditiveBlending }); m.rotation.x = -PI / 2; world.add(m, f); waves.push(w = { m, f }); } w.on = 1; w.t = 0; w.m.position.set(x, 0.06, z); w.f.position.set(x, 0.7, z); }
  function puffs(dt) {
    bits.forEach(b => { if (!b.on) return; b.t += dt; const k = b.t / b.life; if (k >= 1) { b.on = 0; b.m.visible = false; return; } const p = b.m.position; p.x += b.v[0] * dt; p.z += b.v[2] * dt; p.y += b.v[1] * dt; if (b.kind) { b.v[0] *= 0.95; b.v[2] *= 0.95; b.m.scale.setScalar(b.s * Math.sin(Math.min(1, k * 1.15 + 0.12) * PI)); } else { b.v[1] -= 13 * dt; if (p.y < 0.06) { p.y = 0.06; b.v[1] *= -0.35; b.v[0] *= 0.6; b.v[2] *= 0.6; } b.m.rotation.x += dt * 9; b.m.rotation.z += dt * 7; b.m.scale.setScalar(b.s * Math.min(1, (1 - k) * 3)); } });
    waves.forEach(w => { if (!w.on) return; w.t += dt; const k = w.t / 0.42; w.m.visible = w.f.visible = k < 1; if (k >= 1) { w.on = 0; return; } w.m.scale.setScalar(0.4 + k * 2.2); w.m.material.opacity = 0.85 * (1 - k); w.f.scale.setScalar(2.5 + k * 2.5); w.f.material.opacity = 1 - k; });
  }

  /* ---------- bombes, flammes, cases menacées ---------- */
  const bombs = new Map(), flames = new Map(), marks = [];
  function bombMesh() {
    const g = new T3.Group(), mat = std(0x2a2f45, { roughness: 0.22, metalness: 0.15 }), b = new T3.Group(); const m = add(G.ball, mat, 0, 0.34, 0, b); m.castShadow = true; add(G.top, vc, 0, 0, 0, b);
    const hi = add(keep(new T3.SphereGeometry(0.07, 8, 6)), basic({ color: 0xffffff }), -0.13, 0.56, 0.16, b); hi.castShadow = false; hi.scale.set(1.3, 0.8, 1); const sp = spr(glowT, { blending: T3.AdditiveBlending }); sp.position.set(0.25, 0.84, 0); g.add(b, sp); g.userData = { b, mat, sp }; return g;
  }
  const beat = (g, now, fast) => { const u = g.userData, k = Math.sin(now / (fast ? 45 : 130)); u.b.scale.set(1 + k * 0.08, 1 - k * 0.08, 1 + k * 0.08); u.mat.emissive.setRGB(fast ? 0.45 + 0.45 * k : 0, 0, 0); u.sp.scale.setScalar(0.34 + rnd() * (fast ? 0.42 : 0.24)); };
  const warnM = basic({ color: 0xff3b30, transparent: true, depthWrite: false }), soonM = basic({ color: 0xff3b30, transparent: true, depthWrite: false });
  function danger(s, T) {
    const D = new Map(); if (s.mode !== 'patate') s.bombs.forEach(b => blastCells(s, b).forEach(i => { if (s.g[i] !== 'b') D.set(i, Math.min(D.has(i) ? D.get(i) : 1e15, b.t)); }));
    let n = 0; D.forEach((t, i) => { let m = marks[n]; if (!m) { m = new T3.Mesh(plane, warnM); m.rotation.x = -PI / 2; m.scale.setScalar(0.9); world.add(m); marks.push(m); } n++; m.visible = true; m.position.set(gx(i % W), 0.025, gz((i / W) | 0)); m.material = t - T < 900 ? soonM : warnM; }); for (; n < marks.length; n++) marks[n].visible = false;
  }

  /* ---------- joueurs ---------- */
  const arrowT = keep(canvasTex(64, 64, g => { g.fillStyle = '#fff'; g.strokeStyle = '#1b1240'; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(8, 14); g.lineTo(56, 14); g.lineTo(32, 54); g.closePath(); g.fill(); g.stroke(); }));
  const ghostM = basic({ colorWrite: false, depthWrite: false });
  const players = s0.players.map((pl, p) => {
    const g = new T3.Group(), P = Perso3D.make(T3, pl.avatar, pl.color), mine = view.me.includes(p); P.g.scale.setScalar(0.94); g.add(P.g); P.g.traverse(m => { m.castShadow = m.receiveShadow = false; });   // l'ombre vient d'une forme simple, bien plus légère
    const om = new T3.Mesh(S.lite, ghostM); om.castShadow = true; om.scale.set(0.34, 0.62, 0.34); om.position.y = 0.7; g.add(om); world.add(g);
    const ring = new T3.Mesh(ringG, basic({ color: s0.teams ? (p % 2 ? 0xffffff : 0x1b1240) : pl.color, transparent: true, opacity: 0.95, depthWrite: false })); ring.rotation.x = -PI / 2; ring.position.y = 0.035; g.add(ring);
    const sh = new T3.Mesh(S.ball, keep(new T3.MeshStandardMaterial({ color: 0x6fdcff, transparent: true, opacity: 0.3, roughness: 0.1, emissive: 0x1a7ba8, depthWrite: false }))); sh.scale.set(0.64, 0.86, 0.64); sh.position.y = 0.8; g.add(sh);
    const hot = bombMesh(); hot.scale.setScalar(0.85); hot.position.y = 1.62; hot.visible = false; g.add(hot); const arrow = mine ? spr(arrowT, { depthTest: false }) : null; if (arrow) { arrow.scale.set(0.5, 0.5, 1); g.add(arrow); }
    return { g, P, ring, om, sh, hot, arrow, mine, yaw: 0, walk: 0, last: null };
  });

  let shake = 0, t0 = performance.now(), first = true;
  function resize() { const w = host.clientWidth || 300, h = host.clientHeight || 260; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); fit(); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; }
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null; if (ro) ro.observe(host); resize();

  // téléphone à la peine : image un peu moins fine, puis sans ombres
  let q0 = 0, qn = 0, qs = 0;
  function slow(now) { if (qs > 1 || document.hidden) return; if (!q0 || now - q0 > 6000) { q0 = now; qn = 0; return; } if (++qn < 70) return; const ms = (now - q0) / qn; q0 = 0; if (ms < 27) return; if (!qs++) { renderer.setPixelRatio(1); resize(); } else { renderer.shadowMap.enabled = false; vc.needsUpdate = floor.material.needsUpdate = out.material.needsUpdate = true; } }
  function frame(root) {
    slow(performance.now());
    const s = root._s, now = performance.now(), dt = Math.min(0.05, (now - t0) / 1000), T = s.t + (now - root._at), f = U.clamp((now - root._at) / 55, 0, 1); t0 = now;
    for (let i = 0; i < W * H; i++) {
      const c = s.g[i];
      if (c !== cellCh[i]) { const x = gx(i % W), z = gz((i / W) | 0); if (cells[i]) world.remove(cells[i]); if (cellCh[i] === 'b' && c !== 'X' && !first && s.fl.length) { for (let k = 0; k < 6; k++) bit(0, x, 0.4, z, 1.7); bit(1, x, 0.4, z, 0.6); } cells[i] = build(i, c, now); cellCh[i] = c; }
      const o = cells[i], u = o && o.userData; if (!u) continue;
      if (u.e) { const k = Math.min(1, (now - u.born) / 260); u.e.position.y = 0.52 + Math.sin(now / 260 + i) * 0.07; o.scale.setScalar(k < 1 ? k * (1.6 - 0.6 * k) : 1); }
      if (u.drop != null) { const k = U.clamp((now - u.drop) / 260, 0, 1); o.position.y = (1 - k * k) * 5; if (k >= 1) { u.drop = null; shake = Math.max(shake, 0.07); if (!first) bit(1, o.position.x, 0.1, o.position.z, 1); } }
    }
    const seen = new Set();
    s.bombs.forEach(b => {
      const k = b.x + ',' + b.y + ',' + b.at; seen.add(k); let m = bombs.get(k); if (!m) { m = bombMesh(); m.position.set(gx(b.x), 0, gz(b.y)); world.add(m); bombs.set(k, m); m.userData.born = now; }
      beat(m, now, b.t - T < 900); const pop = U.clamp((now - m.userData.born) / 180, 0, 1); m.scale.setScalar(pop < 1 ? pop * (1.7 - 0.7 * pop) * 1.08 : 1.08);
    });
    bombs.forEach((m, k) => { if (seen.has(k)) return; world.remove(m); bombs.delete(k); if (cellCh[idx(...k.split(',').map(Number))] === 'X') return; shake = Math.max(shake, 0.2); wave(m.position.x, m.position.z); for (let j = 0; j < 6; j++) bit(1, m.position.x, 0.4, m.position.z, 2.2); });
    danger(s, T); warnM.opacity = 0.42 + 0.1 * Math.sin(now / 200); soonM.opacity = 0.68 + 0.27 * Math.sin(now / 55);
    const fs = new Set();
    s.fl.forEach(([i, until]) => {
      fs.add(i); let m = flames.get(i); if (!m) { m = new T3.Mesh(G.fire[i % 3], fireM); m.position.set(gx(i % W), 0, gz((i / W) | 0)); m.rotation.y = rnd() * 6; world.add(m); flames.set(i, m); m.userData.born = now; }
      const k = U.clamp((until - T) / FLAME, 0, 1), a = Math.min(1, (now - m.userData.born) / 90), q = a * Math.min(1, k * 2.6), j = Math.sin(now / 38 + i) * 0.07; m.scale.set((1.2 + j) * (0.55 + 0.45 * q), Math.max(0.03, q * (1.08 - j * 2)), (1.2 - j) * (0.55 + 0.45 * q));
    });
    flames.forEach((m, i) => { if (!fs.has(i)) { world.remove(m); flames.delete(i); if (rnd() < 0.5) bit(1, m.position.x, 0.25, m.position.z, 0.3); } });
    s.pl.forEach((q, p) => {
      const P = players[p]; if (!P) return; let x = q.x, y = q.y; const a = root._prev && root._prev[p], jump = P.last && Math.hypot(P.last[0] - gx(x - 0.5), P.last[1] - gz(y - 0.5)) > 2;
      if (a && Math.hypot(a[0] - x, a[1] - y) < 1) { x = a[0] + (x - a[0]) * f; y = a[1] + (y - a[1]) * f; }
      const wx = gx(x - 0.5), wz = gz(y - 0.5), dead = !q.alive, since = dead ? now - (P.dead || (P.dead = now)) : 0; if (!dead) P.dead = 0; P.g.visible = !dead || since < 1100; if (!P.g.visible) { P.last = null; return; }
      const dx = P.last ? wx - P.last[0] : 0, dz = P.last ? wz - P.last[1] : 0, moved = jump ? 0 : Math.hypot(dx, dz), go = q.mv && Math.hypot(q.mv[0], q.mv[1]) > 0.2; P.last = [wx, wz]; P.g.position.set(wx, 0, wz);
      // le personnage regarde là où il va ; contre un mur, là où on appuie
      if (moved > 0.0015) { P.yaw = Math.atan2(dx, dz); P.walk += moved * 7.5; P.mt = now; } else if (go && P.mine && !dead) P.yaw = Math.atan2(q.mv[0], q.mv[1]); else if (!P.mt) P.yaw = -(view.yaw || 0) * (view.mir ? -1 : 1);
      const g = P.P.g, d = Math.atan2(Math.sin(P.yaw - g.rotation.y), Math.cos(P.yaw - g.rotation.y)); g.rotation.y += d * (1 - Math.exp(-dt * 20)); const walking = now - (P.mt || -1e9) < 110, win = s.roundEnd && !dead;
      if (dead) { const k = since / 1100; P.P.pose('fly', now / 1000, dt); g.position.y = Math.sin(Math.min(1, k) * PI * 0.62) * 2.4; g.rotation.y += dt * 13; g.scale.setScalar(0.94 * (1 - k * k * k)); }
      else { g.position.y = 0; g.scale.setScalar(0.94); P.P.pose(win ? 'joy' : walking ? 'walk' : s.t < s.roundStart ? 'ready' : 'idle', now / 1000, dt, walking && !win ? P.walk : undefined); }
      g.visible = !(q.inv > s.t && Math.floor(now / 90) % 2); P.ring.visible = P.om.visible = !dead; P.sh.visible = !!q.shield && !dead;
      if (P.arrow) { P.arrow.visible = !dead && T < s.roundStart + 2500; P.arrow.position.y = 2.25 + Math.abs(Math.sin(now / 220)) * 0.25; }
      const hot = s.mode === 'patate' && s.hot === p && !dead && T < s.hotT; P.hot.visible = hot; if (hot) beat(P.hot, now, s.hotT - T < 3000);
    });
    puffs(dt); first = false; shake *= Math.exp(-dt * 9);
    cam.position.set(camPos.x + (rnd() - 0.5) * shake, camPos.y + (rnd() - 0.5) * shake, camPos.z); cam.lookAt(look); renderer.render(scene, cam);
  }
  function dispose() { if (ro) ro.disconnect(); players.forEach(P => P.P.dispose()); bin.forEach(d => { try { d.dispose(); } catch (e) { } }); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { } renderer.domElement.remove(); }
  return { frame, dispose };
};
