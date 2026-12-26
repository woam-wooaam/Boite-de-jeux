/* La Course aux étoiles : les animations 3D des événements de l'île.
   Chaque événement construit ses acteurs une fois, puis une fonction les anime :
   k va de 0 à 1 pendant l'annonce ; a = secondes écoulées depuis l'effet (négatif avant).
   out : ce que l'animation demande au plateau (pions soulevés, caméra, étoile, secousses). */
'use strict';
window.__AV_EV = function (X) {
  const { T, scene, emojiTex, canvasTex, N, V, top, pawns, spit, star, ship, th } = X, A = window.__AV;
  const TAU = Math.PI * 2, sm = (k, a, b) => { const x = Math.min(1, Math.max(0, (k - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
  let cur = null, bin = [];
  const own = o => (bin.push(o), o);
  const mat = (c, x) => own(new T.MeshStandardMaterial(Object.assign({ color: c, roughness: .7 }, x || {})));
  const glow = (c, o) => own(new T.MeshBasicMaterial({ color: c, transparent: o != null, opacity: o == null ? 1 : o, depthWrite: o == null, side: T.DoubleSide }));
  const add = (g, geo, m, x, y, z) => { const o = new T.Mesh(own(geo), m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = !m.transparent; g.add(o); return o; };
  const Sp = (r, a) => new T.SphereGeometry(r, a || 14, Math.round((a || 14) * .7)), Cy = (a, b, h, n) => new T.CylinderGeometry(a, b, h, n || 14), Co = (r, h, n) => new T.ConeGeometry(r, h, n || 12), Bx = (a, b, c) => new T.BoxGeometry(a, b, c), To = (r, t, n) => new T.TorusGeometry(r, t, 8, n || 24);
  const face = (g, e, s, x, y, z) => { const o = new T.Sprite(own(new T.SpriteMaterial({ map: emojiTex(e), transparent: true }))); o.scale.setScalar(s); o.position.set(x || 0, y || 0, z || 0); g.add(o); return o; };
  const cell = i => ({ x: N[i].x, y: top(N[i]) + .1, z: N[i].z });
  const DM = new T.Object3D(), swarm = (g, geo, m, n) => { const im = new T.InstancedMesh(own(geo), m, n); im.frustumCulled = false; im.castShadow = !m.transparent; g.add(im); im.put = (i, x, y, z, s, rx, ry) => { DM.position.set(x, y, z); DM.rotation.set(rx || 0, ry || 0, 0); DM.scale.setScalar(Math.max(.0001, s)); DM.updateMatrix(); im.setMatrixAt(i, DM.matrix); im.instanceMatrix.needsUpdate = true; }; return im; };
  const once = (C, k, fn) => { if (!C.did[k]) { C.did[k] = 1; fn(); } };
  const burst = (n, x, y, z, e, up) => { for (let i = 0; i < n; i++) spit(x, y, z, e, up); };
  const look = (out, c, d) => { out.cam = { x: c.x, y: c.y + 1, z: c.z, d: d || 1 }; };

  const MAKE = {
    /* un coffre sort du sable, tremble puis s'ouvre */
    coffre(g, ev) {
      const c = cell(ev.from[ev.p]), wood = mat(0x9a5b28), gold = mat(0xffc928, { metalness: .4, roughness: .35, emissive: 0x7a4a00 }), box = new T.Group(); g.add(box);
      add(box, Bx(1.25, .6, .8), wood, 0, .3, 0); [-.5, 0, .5].forEach(x => add(box, Bx(.12, .66, .86), gold, x, .31, 0));
      const lid = new T.Group(); lid.position.set(0, .6, -.4); box.add(lid); const l = add(lid, new T.CylinderGeometry(.4, .4, 1.25, 16, 1, false, 0, Math.PI), wood, 0, 0, .4); l.rotation.set(0, 0, Math.PI / 2); [-.5, 0, .5].forEach(x => { const q = add(lid, new T.CylinderGeometry(.44, .44, .12, 16, 1, false, 0, Math.PI), gold, x, 0, .4); q.rotation.z = Math.PI / 2; });
      add(box, Bx(.26, .3, .1), gold, 0, .55, .44); const pile = add(box, Sp(.5), gold, 0, .5, 0); pile.scale.set(1.05, .45, .65);
      const ray = add(box, Co(1.3, 3, 20), glow(0xfff0a0, .35), 0, 2, 0); ray.rotation.x = Math.PI;
      return (k, a, t, out, C) => {
        const up = sm(k, 0, .35), sh = k > .35 && k < .62 ? Math.sin(t * 60) * .06 : 0; box.position.set(c.x + 1.7 + sh, mix(-1.3, -.02, up), c.z + 1.2); box.rotation.set(0, -.45, sh); box.scale.setScalar(1.1);
        const o = sm(k, .62, .78); lid.rotation.x = -o * 1.9; ray.visible = o > .1; ray.material.opacity = .3 * o * (.8 + .2 * Math.sin(t * 9)); if (o > .5) once(C, 1, () => burst(10, box.position.x, 1.2, box.position.z, '🪙', 4)); look(out, { x: c.x + .8, y: c.y, z: c.z + .6 }, .72);
      };
    },
    /* la vague : un rouleau qui balaie toute l'île ; les pions flottent à son passage */
    vague(g) {
      const s = new T.Shape(); s.moveTo(-5, 0); s.quadraticCurveTo(-1.6, .5, -.4, 3); s.quadraticCurveTo(.5, 4.1, 1.9, 2.9); s.quadraticCurveTo(.5, 2.9, .55, 1.6); s.quadraticCurveTo(.7, .5, 1.7, 0); s.lineTo(-5, 0);
      const w = new T.Group(); g.add(w); const m = add(w, new T.ExtrudeGeometry(s, { depth: 44, bevelEnabled: false, curveSegments: 10 }), mat(th.wave[0], { roughness: .3, side: T.DoubleSide }), 0, 0, 0); m.rotation.y = -Math.PI / 2; m.position.x = 24;
      const light = add(w, new T.ExtrudeGeometry(s, { depth: 44, bevelEnabled: false, curveSegments: 8 }), mat(th.wave[1], { roughness: .3, side: T.DoubleSide }), 24, -.2, .25); light.rotation.y = -Math.PI / 2; light.scale.y = .72;
      const foam = swarm(w, Sp(.5, 8), mat(th.wave[2], { roughness: 1, emissive: th.wave[1], emissiveIntensity: .3 }), 240);
      return (k, a, t, out) => {
        const z = mix(-22, 17, k), h = sm(k, 0, .16) * (1 - sm(k, .86, 1)); w.position.set(0, -.5, z); w.scale.y = Math.max(.01, h * 1.45); w.visible = a < .2;
        for (let i = 0; i < 240; i++) { const r = (i * 73 % 97) / 97, u = (i * 41 % 89) / 89; if (i < 150) foam.put(i, -20 + i / 150 * 44 + r * .5, 3 + (u - .4) * .55 + Math.sin(t * 6 + i) * .1, 1.55 + (r - .5) * 1.1, .55 + u * .75 + .15 * Math.sin(i * 3.1 + t * 5)); else foam.put(i, -20 + (i - 150) / 90 * 44 + r, .05 + Math.abs(Math.sin(t * 6 + i)) * .35, 1.9 + u * 1.3, .5 + r * .7); }
        pawns.forEach((P, i) => { const d = Math.abs(P.z - z); if (d < 3.6) { out.lift[i] = Math.cos(d / 3.6 * Math.PI / 2) * 2.4 * h; out.tilt[i] = Math.sin(t * 8 + i) * .5; } });
        out.cam = { x: 1, y: 1, z: mix(-3, 2, k), d: 2.1, h: .62 }; if (k > .3 && k < .9 && Math.random() < .25) spit((Math.random() - .5) * 20, 3.5 * h, z + 1.5, '💦', 3);
      };
    },
    /* une trombe d'eau emporte l'étoile, qui retombe ailleurs */
    maree(g, ev) {
      const c = cell(ev.star), rings = [0, 1, 2, 3, 4, 5, 6, 7].map(i => { const o = add(g, To(.55 + i * .13, .15), mat(i % 2 ? th.wave[1] : th.wave[0], { transparent: true, opacity: .85 })); o.rotation.x = Math.PI / 2; return o; });
      const foam = swarm(g, Sp(.22, 8), mat(0xffffff), 18);
      return (k, a, t, out, C, s) => {
        const up = sm(k, .3, 1), h = sm(k, 0, .35) * (a > 0 ? 1 - sm(a, 0, .5) : 1);
        rings.forEach((o, i) => { o.visible = h > .02; o.position.set(c.x + Math.sin(t * 6 + i * .8) * .16, c.y + (.2 + i * .55) * h + up * 3 * (i / 8), c.z + Math.cos(t * 6 + i * .8) * .16); o.scale.setScalar(Math.max(.01, h)); });
        for (let i = 0; i < 18; i++) { const q = i / 18 * TAU + t * 3; foam.put(i, c.x + Math.cos(q) * 1.1, c.y + .1 + Math.abs(Math.sin(t * 8 + i)) * .6 * h, c.z + Math.sin(q) * 1.1, h * (a > 0 ? 0 : 1)); }
        if (a <= 0) { out.star = up * 11; look(out, { x: c.x, y: c.y + up * 2.5, z: c.z }, 1); }
        else { const f = Math.max(0, a - .55), y = f <= 0 ? 12 : f < .55 ? 12 * (1 - (f / .55) ** 2) : Math.abs(Math.sin((f - .55) * 7)) * 1.4 * Math.exp(-(f - .55) * 3); out.star = y; if (f > .55) once(C, 1, () => { burst(9, N[s.star].x, 1, N[s.star].z, '✨', 3); out.shake = .25; }); }
      };
    },
    /* tornade : elle arrive, aspire le pion et l'accompagne jusqu'au bout */
    vent(g, ev) {
      const c = cell(ev.from[ev.p]), P = pawns[ev.p], rings = Array.from({ length: 11 }, (_, i) => { const o = add(g, To(.3 + i * .16, .1 + i * .012, 20), mat(i % 2 ? 0xe9eef5 : 0xa9b7c9, { transparent: true, opacity: .8 })); o.rotation.x = Math.PI / 2; return o; });
      const bits = [0, 1, 2, 3].map(i => face(g, ['🍃', '🥥', '🍃', '🐚'][i], .5)); let x = c.x + 10, z = c.z - 4;
      return (k, a, t, out) => {
        const q = sm(k, 0, .6); if (a <= 0) { x = mix(c.x + 10, c.x, q) + Math.sin(t * 3) * (1 - q) * 1.5; z = mix(c.z - 5, c.z, q); } else { x += (P.x - x) * .3; z += (P.z - z) * .3; }
        const s = a > 1.2 ? 1 - sm(a, 1.2, 1.9) : 1; rings.forEach((o, i) => { o.position.set(x + Math.sin(t * 9 + i * .55) * .09 * i, .15 + i * .42 * s, z + Math.cos(t * 9 + i * .55) * .09 * i); o.scale.setScalar(Math.max(.01, s)); });
        bits.forEach((b, i) => { const w = t * 7 + i * 1.6, r = 1.1 + i * .2; b.position.set(x + Math.cos(w) * r * s, 1 + i * .8 * s, z + Math.sin(w) * r * s); b.visible = s > .3; });
        if (a <= 0) { const u = sm(k, .6, 1); out.lift[ev.p] = u * 2.6; out.spin[ev.p] = u * t * 14; out.tilt[ev.p] = u * .4; look(out, c, 1.05); } else if (a < 1.1) { out.spin[ev.p] = t * 14; }
      };
    },
    /* perroquet : il plane jusqu'au dernier et lâche une bourse */
    perroquet(g, ev) {
      const P = pawns[ev.who], b = new T.Group(); g.add(b); const red = mat(0xe5383b), blue = mat(0x1d6fe0), yel = mat(0xffc928);
      add(b, Sp(.42), red, 0, 0, 0).scale.set(.85, .9, 1.25); add(b, Sp(.32), red, 0, .42, .42); add(b, Sp(.17, 10), mat(0xffffff), 0, .42, .62).scale.set(1.5, 1, .7); const bk = add(b, Co(.15, .34, 10), mat(0x2b2d42), 0, .36, .8); bk.rotation.x = 1.9;
      [-1, 1].forEach(q => add(b, Sp(.055, 8), mat(0x111111), q * .2, .5, .64)); add(b, Bx(.26, .06, .8), blue, 0, -.05, -.8).rotation.x = .25; add(b, Bx(.12, .06, .95), yel, 0, -.02, -.85).rotation.x = .25;
      const wings = [-1, 1].map(q => { const w = new T.Group(); w.position.set(q * .3, .12, 0); b.add(w); add(w, Sp(.5), blue, q * .55, 0, 0).scale.set(1.25, .12, .62); add(w, Sp(.4), yel, q * .5, .04, .1).scale.set(1, .12, .4); return w; });
      const bag = face(g, '💰', .75); b.scale.setScalar(1.25); let px = 0, pz = 0;
      return (k, a, t, out, C) => {
        const go = sm(k, 0, .62), off = a > .4 ? sm(a, .4, 2.2) : 0, turn = (1 - go) * 3.4, r = (1 - go) * 7 + off * 11, x = P.x + Math.sin(turn + off * 2) * r, z = P.z + .1 - Math.cos(turn + off * 2) * r * .8 + .001, y = P.y + mix(6, 2.7, go) + off * 6 + Math.sin(t * 5) * .1;
        b.position.set(x, y, z); if (Math.hypot(x - px, z - pz) > .01) b.rotation.y = Math.atan2(x - px, z - pz); else b.rotation.y += (.5 - b.rotation.y) * .1; px = x; pz = z;
        const fl = Math.sin(t * 20) * .7; wings[0].rotation.z = -fl; wings[1].rotation.z = fl;
        const dr = sm(k, .74, .98); bag.position.set(x, dr > 0 ? mix(y - .8, P.y + 1.2, dr * dr) : y - .8, z + .15); bag.visible = a <= 0; look(out, P, .82); if (a > 0) once(C, 1, () => burst(5, P.x, P.y + 1.3, P.z, '✨', 2));
      };
    },
    /* éruption : colonne de fumée et bombes de lave */
    volcan(g, ev) {
      const lava = mat(th.lava, { emissive: th.glow, emissiveIntensity: 1.2 }), rock = mat(th.rock, { flatShading: true }), B = Array.from({ length: 18 }, (_, i) => {
        const o = add(g, i % 3 ? Sp(.2 + (i % 4) * .05, 8) : new T.DodecahedronGeometry(.3), i % 3 ? lava : rock); const h = ev.hit[i % 6 === 0 ? i / 6 : 99], q = i * 2.4, r = 4 + (i * 37 % 10) * .55; return { o, x: h != null ? pawns[h].x : V.x + Math.cos(q) * r, z: h != null ? pawns[h].z : V.z + Math.sin(q) * r, y: h != null ? pawns[h].y + 1 : .1, d: .42 + i * .028, h: 4 + i % 4 };
      });
      const col = add(g, new T.CylinderGeometry(.75, .5, 5, 14, 1, true), mat(th.lava, { emissive: th.glow, emissiveIntensity: 1.2, transparent: true, opacity: .85, side: T.DoubleSide }), V.x, V.h + 2, V.z), smoke = swarm(g, Sp(.9, 8), mat(th.snow ? 0xffffff : th.dark ? 0x3d8f6a : th.tree === 'sucette' ? 0xffc4dd : 0x5b4a48, { transparent: true, opacity: .75 }), 14);
      return (k, a, t, out, C) => {
        const on = sm(k, .38, .5) * (a > 0 ? 1 - sm(a, 0, .9) : 1); out.shake = k < .38 ? .12 + k * .4 : on * .35; out.hot = on;
        col.scale.set(1 + Math.sin(t * 24) * .1, Math.max(.01, on * (.8 + .2 * Math.sin(t * 17))), 1); col.position.y = V.h + 2.5 * on;
        for (let i = 0; i < 14; i++) { const q = (t * .5 + i / 14) % 1; smoke.put(i, V.x + Math.sin(i * 2 + t) * (.4 + q * 1.4), V.h + .6 + q * 6, V.z + Math.cos(i * 3) * q * 1.4, (.35 + q * 1.3) * Math.max(on, sm(k, .05, .35) * .7) * (1 - q * .6)); }
        if (on > .4) once(C, 1, () => burst(8, V.x, V.h, V.z, th.spit, 6));
        B.forEach((b, i) => { const f = ((k * 3200 + Math.max(0, a) * 1000) / 3200 - b.d) / .42; b.o.visible = f > 0 && f < 1.15; if (f > 1) once(C, 'b' + i, () => burst(2, b.x, b.y, b.z, i % 3 ? th.spit : '💥', 1.6)); const q = Math.min(1, Math.max(0, f)); b.o.position.set(mix(V.x, b.x, q), mix(V.h + .3, b.y, q) + Math.sin(q * Math.PI) * b.h, mix(V.z, b.z, q)); b.o.rotation.set(t * 5, t * 4, 0); });
        look(out, { x: V.x, y: 1.4, z: V.z + .6 }, 1.45);
      };
    },
    /* nuage doré : il pleut des pièces */
    pluie(g, ev) {
      const c = cell(ev.from[ev.p]), cl = new T.Group(); g.add(cl); const w = mat(0xfff3c4, { emissive: 0xc98f00, emissiveIntensity: .25 }); [[0, 0, 1], [1.1, -.1, .8], [-1.1, -.1, .85], [.5, .5, .8], [-.5, .45, .75], [1.9, -.25, .5], [-1.9, -.25, .55]].forEach(([x, y, r]) => add(cl, Sp(r), w, x, y, 0).scale.z = .8);
      const co = swarm(g, Cy(.2, .2, .05, 14), mat(0xffc928, { metalness: .4, roughness: .35, emissive: 0x8a5a00 }), 60);
      return (k, a, t, out) => {
        const q = sm(k, 0, .3), off = a > .3 ? sm(a, .3, 1.8) : 0, x = c.x + mix(-9, 0, q) + off * 12; cl.position.set(x, c.y + 4.6 + Math.sin(t * 2) * .1, c.z - .8); const on = k > .28 && a < .4;
        for (let i = 0; i < 60; i++) { const f = (t * 1.1 + i * .618) % 1; co.put(i, x + Math.sin(i * 12.9) * 2.6, c.y + 4.2 * (1 - f * f), c.z - .8 + Math.sin(i * 7.7) * 2.2, on ? 1 : 0, t * 6 + i, i); }
        out.lift[ev.p] = on ? Math.abs(Math.sin(t * 7)) * .3 : 0; look(out, { x: c.x, y: c.y + 1, z: c.z }, 1.05);
      };
    },
    /* séisme : fissures, rochers qui sautent */
    seisme(g, ev) {
      const c = cell(ev.from[ev.p]), tex = own(canvasTex(256, 256, q => { q.strokeStyle = '#2a1710'; q.lineCap = 'round'; for (let k = 0; k < 7; k++) { let a = k / 7 * 6.28 + .3, x = 128, y = 128; q.lineWidth = 11; for (let j = 0; j < 7; j++) { q.beginPath(); q.moveTo(x, y); a += (k * 7 + j * 5) % 3 * .5 - .5; x += Math.cos(a) * 19; y += Math.sin(a) * 19; q.lineTo(x, y); q.stroke(); q.lineWidth *= .74; } } }));
      const cr = [[c.x, c.z, 9], [c.x + 6, c.z - 4, 7], [c.x - 6, c.z - 3, 7]].map(([x, z, r]) => { const o = add(g, new T.PlaneGeometry(r, r), own(new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })), x, .17, z); o.rotation.x = -Math.PI / 2; return o; });
      const st = swarm(g, new T.DodecahedronGeometry(.28), mat(0x8d7f78, { flatShading: true }), 26);
      return (k, a, t, out) => {
        const on = sm(k, .05, .2) * (a > 0 ? 1 - sm(a, 0, .6) : 1); out.shake = on * .55; cr.forEach((o, i) => { o.scale.setScalar(Math.max(.01, sm(k, .1 + i * .15, .5 + i * .15))); o.material.opacity = a > 1 ? 1 - sm(a, 1, 2.4) : 1; });
        for (let i = 0; i < 26; i++) { const q = i * 2.4, r = 1.8 + (i * 31 % 10) * .55; st.put(i, c.x + Math.cos(q) * r, .1 + Math.abs(Math.sin(t * 9 + i)) * .8 * on, c.z + Math.sin(q) * r, a > 1 ? 1 - sm(a, 1, 2) : sm(k, .05, .25), t * 3 * on + i, i); }
        pawns.forEach((P, i) => { out.lift[i] = Math.abs(Math.sin(t * 13 + i)) * .35 * on; out.tilt[i] = Math.sin(t * 17 + i * 2) * .3 * on; }); look(out, c, 1.15);
      };
    },
    /* kraken : des tentacules entourent le plus riche */
    kraken(g, ev) {
      const P = pawns[ev.who], c = cell(ev.from[ev.who]), S = 13, L = 6, skin = mat(0x8a3ffc, { roughness: .45 }), body = swarm(g, Sp(.3, 10), skin, S * L), suck = swarm(g, Sp(.13, 8), mat(0xffb3d9), S * L);
      const hd = new T.Group(); g.add(hd); add(hd, Sp(1.05, 20), skin).scale.set(1, 1.2, .9); [-1, 1].forEach(q => { add(hd, Sp(.3, 12), mat(0xffffff), q * .4, .15, .75); add(hd, Sp(.15, 10), mat(0x15101f), q * .37, .13, 1.0); add(hd, Bx(.5, .1, .12), skin, q * .42, .47, .92).rotation.z = q * .35; });
      return (k, a, t, out, C) => {
        const up = sm(k, .05, .45) * (a > 0 ? 1 - sm(a, .5, 1.4) : 1), hug = sm(k, .6, .85);
        for (let j = 0; j < L; j++) { const q = j / L * TAU + .5; for (let i = 0; i < S; i++) { const f = i / (S - 1), n = j * S + i, r = 1.75 - f * f * (.35 + hug * .95) + Math.sin(t * 3 + i * .45 + j) * .14 * f, w = q + Math.sin(t * 2.3 + j + i * .3) * .28 * f + hug * f * .9, y = c.y - 2.9 + up * 2.9 + i * .235 * up, z = 1 - f * .72; body.put(n, c.x + Math.cos(w) * r, y, c.z + Math.sin(w) * r, z * up); suck.put(n, c.x + Math.cos(w) * (r - .24 * z), y, c.z + Math.sin(w) * (r - .24 * z), z * up); } }
        hd.position.set(c.x, c.y - 1.8 + up * 2.6 + Math.sin(t * 2) * .08, c.z - 2.7); hd.visible = up > .02;
        if (a <= 0) { out.lift[ev.who] = hug * .7; out.tilt[ev.who] = hug * Math.sin(t * 20) * .3; } else once(C, 1, () => burst(6, P.x, P.y + 1.3, P.z, '💸', 3)); out.shake = up * .08; look(out, { x: c.x, y: c.y + .2, z: c.z - .5 }, .95);
      };
    },
    /* tortue : le pion monte dessus et avance vers l'étoile */
    tortue(g, ev) {
      const c = cell(ev.from[ev.p]), P = pawns[ev.p], b = new T.Group(); g.add(b); const skin = mat(0x9ad36a), sh = mat(0x2f8f4e), dk = mat(0x1f6b39), dome = add(b, new T.SphereGeometry(.85, 20, 10, 0, TAU, 0, Math.PI / 2), sh, 0, .28, 0); dome.scale.y = .75; add(b, Cy(.92, .92, .14, 24), mat(0xe9d8a6), 0, .26, 0);
      [[0, 0, .3], [.45, 0, .2], [-.45, 0, .2], [0, .45, .2], [0, -.45, .2]].forEach(([x, z, r]) => { const o = add(b, Sp(r, 10), dk, x, .28 + .64 * Math.sqrt(1 - (x * x + z * z) / .75) * .95, z); o.scale.y = .25; });
      const head = add(b, Sp(.32), skin, 0, .42, 1.12); [-1, 1].forEach(q => { add(b, Sp(.09, 8), mat(0xffffff), q * .17, .55, 1.36); add(b, Sp(.05, 8), mat(0x111111), q * .17, .55, 1.43); });
      const legs = [[.8, .55], [-.8, .55], [.75, -.6], [-.75, -.6]].map(([x, z]) => { const l = add(b, Sp(.32, 10), skin, x, .16, z); l.scale.set(1.1, .35, .6); return l; }); let px = 0, pz = 0, ya = 0;
      return (k, a, t, out) => {
        const q = sm(k, 0, .62), on = sm(k, .7, .9), off = a > 2.1 ? sm(a, 2.1, 2.7) : 0, x = a > 0 ? P.x : mix(c.x - 6.5, c.x, q), z = a > 0 ? P.z : mix(c.z + 2.5, c.z, q), y = (a > 0 ? P.y : mix(.1, c.y, q)) - off * 1.2, d = Math.hypot(x - px, z - pz);
        if (d > .012) { let e = Math.atan2(x - px, z - pz) - ya; e = Math.atan2(Math.sin(e), Math.cos(e)); ya += e * .25; } px = x; pz = z; b.position.set(x, y, z); b.rotation.y = ya; head.position.y = .42 + Math.sin(t * 5) * .05; legs.forEach((l, i) => { l.rotation.y = Math.sin(t * 11 + (i % 3 ? 2 : 0)) * .5; });
        out.lift[ev.p] = a > 0 ? .85 * (1 - off) : on * .85; look(out, a > 0 ? P : c, .95);
      };
    },
    /* bouteille à la mer : le bouchon saute, l'objet apparaît */
    bouteille(g, ev) {
      const c = cell(ev.from[ev.p]), b = new T.Group(); g.add(b); const gl = mat(0x3fbf7f, { transparent: true, opacity: .6, roughness: .15 }); add(b, Cy(.38, .38, .9, 18), gl, 0, .45, 0); add(b, Cy(.13, .38, .3, 18), gl, 0, 1.05, 0); add(b, Cy(.13, .13, .35, 14), gl, 0, 1.35, 0); const pa = add(b, Cy(.17, .17, .7, 10), mat(0xfff3d0), 0, .45, 0); pa.rotation.z = .25;
      const cork = add(g, Cy(.13, .11, .24, 12), mat(0xb5793f)), wv = [0, 1, 2].map(i => { const o = add(g, To(.75 + i * .4, .1), mat(0x7fd8f7, { transparent: true, opacity: .7 })); o.rotation.x = Math.PI / 2; return o; }), it = face(g, A.ITEMS[ev.it].e, .01), X0 = c.x + 1.6, Z0 = c.z + 1.2;
      return (k, a, t, out, C) => {
        const q = sm(k, 0, .45), pop = sm(k, .62, .72), x = mix(X0 + 6, X0, q), y = .15 + Math.sin(t * 4) * .1 * (1 - q), wob = k > .45 && k < .62 ? Math.sin(t * 50) * .12 : 0; b.position.set(x, y, Z0); b.rotation.z = mix(1.3, 0, sm(k, .3, .5)) + wob; b.scale.setScalar(1.15);
        wv.forEach((o, i) => { o.position.set(x, .12, Z0); o.scale.setScalar(1 + Math.sin(t * 5 + i) * .08); o.material.opacity = .7 * (1 - sm(k, .5, .75)); }); const f = Math.max(0, k - .62) * 2.6; cork.position.set(x + f * 1.6 - Math.sin(b.rotation.z) * 1.8, y + 1.8 * Math.cos(b.rotation.z) + f * 7 - f * f * 9, Z0); cork.rotation.set(f * 15, 0, b.rotation.z); cork.visible = cork.position.y > 0;
        if (pop > .1) once(C, 1, () => burst(7, x, 2, Z0, '✨', 3)); const u = sm(k, .66, 1); it.scale.setScalar(.01 + u * 1.35); it.position.set(x, y + 1.7 + u * 1.1 + Math.sin(t * 3) * .08, Z0 + .1); it.visible = u > 0; look(out, { x: c.x + .8, y: c.y + .3, z: c.z + .5 }, .75);
      };
    },
    /* canon : le bateau pirate tire, le boulet retombe sur sa cible */
    canon(g, ev) {
      const c = cell(ev.from[ev.who]), S = ship.position, gun = new T.Group(); g.add(gun); const iron = mat(0x2b2d42, { metalness: .5, roughness: .4 }), a0 = Math.atan2(c.x - S.x, c.z - S.z), ba = add(gun, Cy(.24, .34, 1.7, 14), iron, 0, .3, .5); ba.rotation.x = 1.05; add(gun, Sp(.36), iron, 0, 0, -.2); const muz = [S.x + Math.sin(a0) * 1.9, 2.4, S.z + Math.cos(a0) * 1.9];
      gun.position.set(S.x + Math.sin(a0) * .8, 1.75, S.z + Math.cos(a0) * .8); gun.rotation.y = a0; const ball = add(g, Sp(.36), mat(th.ball, th.dark ? { emissive: th.ball } : {})), aim = face(g, '🎯', 1.1), sh = add(g, new T.CircleGeometry(.8, 20), glow(0x000000, .3), c.x, c.y + .14, c.z); sh.rotation.x = -Math.PI / 2;
      return (k, a, t, out, C) => {
        const f = Math.min(1, Math.max(0, (k - .34) / .66)); gun.scale.setScalar(1 + (k < .34 ? Math.max(0, Math.sin(k * 40)) * .06 : 0)); if (k > .34) once(C, 1, () => { burst(7, muz[0], muz[1], muz[2], '💨', 1.5); burst(3, muz[0], muz[1], muz[2], '🔥', 1); if (X.sound) X.sound('boom'); });
        ball.visible = f > 0 && a <= 0; ball.position.set(mix(muz[0], c.x, f), mix(muz[1], c.y + 1, f) + Math.sin(f * Math.PI) * 6, mix(muz[2], c.z, f)); aim.visible = a <= 0; aim.position.set(c.x, c.y + 2.5 + Math.sin(t * 6) * .12, c.z); aim.scale.setScalar(1 + Math.sin(t * 9) * .12); sh.scale.setScalar(.2 + f); sh.visible = a <= 0 && f > .2;
        if (a > 0) once(C, 2, () => { burst(8, c.x, c.y + .8, c.z, '💥', 3); burst(5, c.x, c.y + .5, c.z, '💨', 2); }); out.shake = a > 0 ? .6 * (1 - sm(a, 0, .6)) : 0;
        if (k < .42) look(out, { x: S.x - 1, y: 1.2, z: S.z + .5 }, 1.25); else if (a < .5) look(out, c, 1.1); else out.free = 1;
      };
    },
    /* soucoupe : elle aspire un pion et l'échange avec un autre */
    ovni(g, ev) {
      const c = cell(ev.from[ev.who]), u = new T.Group(); g.add(u); const steel = mat(0xc9d3e6, { metalness: .55, roughness: .3 }); add(u, Sp(1.5, 26), steel).scale.y = .24; add(u, Cy(.95, 1.2, .25, 26), mat(0x7b86a8, { metalness: .5 }), 0, .28, 0); add(u, new T.SphereGeometry(.72, 20, 12, 0, TAU, 0, Math.PI / 2), mat(0x7ff0ff, { transparent: true, opacity: .55, roughness: .1 }), 0, .38, 0); face(u, '👽', .75, 0, .72, 0);
      const li = Array.from({ length: 10 }, (_, i) => add(u, Sp(.12, 8), glow([0xff5d8f, 0xffd447, 0x59d66b, 0x35c9f0][i % 4]), Math.cos(i / 10 * TAU) * 1.36, -.06, Math.sin(i / 10 * TAU) * 1.36)), bm = add(g, new T.CylinderGeometry(.5, 1.2, 4.2, 22, 1, true), glow(0xa8ffdf, .35));
      return (k, a, t, out) => {
        const q = sm(k, 0, .4), off = a > .5 ? sm(a, .5, 1.6) : 0, x = mix(c.x - 10, c.x, q) + off * 14, y = c.y + mix(8, 4.4, q) + off * 7, on = sm(k, .42, .55) * (a > 0 ? 1 - sm(a, 0, .4) : 1); u.position.set(x, y + Math.sin(t * 3) * .1, c.z); u.rotation.set(0, t * 1.6, (1 - q) * .3 - off * .4); li.forEach((l, i) => l.scale.setScalar(Math.floor(t * 9 + i) % 2 ? 1.25 : .7));
        bm.visible = on > .02; bm.position.set(c.x, c.y + 2.15, c.z); bm.material.opacity = on * (.3 + .08 * Math.sin(t * 20)); if (a <= 0) { const z = sm(k, .55, 1); out.lift[ev.who] = z * 2.8; out.spin[ev.who] = z * t * 6; look(out, { x: c.x, y: c.y + 1, z: c.z }, 1.05); }
      };
    },
    /* singe : il bondit sur un sac, puis file donner l'objet à un autre */
    singe(g, ev) {
      const V1 = pawns[ev.who], m = new T.Group(); g.add(m); const br = mat(0x7a4a26), sk = mat(0xe8b98a); add(m, Sp(.36), br, 0, .5, 0).scale.y = 1.1; add(m, Sp(.24), sk, 0, .5, .17); add(m, Sp(.38), br, 0, 1.15, 0); face(m, '🐵', 1, 0, 1.2, .5);
      const arms = [-1, 1].map(q => { const p = new T.Group(); p.position.set(q * .32, .75, 0); m.add(p); add(p, new T.CapsuleGeometry(.09, .5, 4, 8), br, 0, -.28, 0); return p; }); [-1, 1].forEach(q => add(m, Sp(.16, 10), br, q * .2, .1, .08)); const tail = add(m, new T.TorusGeometry(.32, .06, 8, 18, 4.4), br, 0, .6, -.42); tail.rotation.y = Math.PI / 2;
      const it = face(g, A.ITEMS[ev.it].e, .75), A0 = [V1.x + 7, V1.y, V1.z + 3], hop = (p, q, k, n) => { const f = k * n, h = Math.abs(Math.sin(f * Math.PI)); return [mix(p[0], q[0], k), mix(p[1], q[1], k) + h * 1.2, mix(p[2], q[2], k)]; };
      return (k, a, t, out) => {
        const T1 = ev.to != null ? pawns[ev.to] : null, v = [V1.x + .95, V1.y, V1.z + .4], e = T1 ? [T1.x + .95, T1.y, T1.z + .4] : [V1.x + 9, V1.y, V1.z + 5]; let p;
        if (a <= 0) p = hop(A0, v, sm(k, 0, .55), 4); else { const f = sm(a, .1, 1.3); p = hop(v, e, f, 5); if (a > 1.7) p = hop(e, [e[0] + 8, e[1], e[2] + 4], sm(a, 1.7, 2.8), 4); } m.position.set(p[0], p[1], p[2]);
        const dig = k > .55 && a <= 0; arms.forEach((o, i) => { o.rotation.x = dig ? -1.6 + Math.sin(t * 22 + i * 3) * .5 : -2.7 + Math.sin(t * 9) * .2; o.rotation.z = (i ? -1 : 1) * -.35; }); m.rotation.y = dig ? -.7 : Math.sin(t * 3) * .3; out.tilt[ev.who] = dig ? Math.sin(t * 22) * .2 : 0;
        const got = k > .85 || a > 0; it.visible = got && !(a > 1.7 && T1 && a > 2.2); if (a > 1.35 && T1) it.position.set(T1.x, T1.y + 2 + Math.sin(t * 4) * .1, T1.z); else it.position.set(p[0], p[1] + 2.05, p[2]); if (a <= 0) look(out, V1, .82);
      };
    },
    /* étoile filante : elle vient frapper l'étoile, en soldes jusqu'au prochain achat */
    soldes(g, ev) {
      const c = cell(ev.star), o = add(g, new T.OctahedronGeometry(.45), mat(0xfff3a0, { emissive: 0xffd000, emissiveIntensity: 1.2 })), tr = swarm(g, Sp(.3, 8), glow(0xfff0a0, .6), 26), a0 = [c.x - 13, 13, c.z - 9];
      return (k, a, t, out, C) => {
        const f = sm(k, .12, .82), pt = q => [mix(a0[0], c.x, q), mix(a0[1], c.y + 1.9, q * q), mix(a0[2], c.z, q)], p = pt(f); o.position.set(p[0], p[1], p[2]); o.rotation.set(t * 8, t * 6, 0); o.visible = f < 1; for (let i = 0; i < 26; i++) { const q = f - i * .013, z = q > 0 && f < 1 ? pt(q) : p; tr.put(i, z[0], z[1], z[2], q > 0 && f < 1 ? 1 - i / 26 : 0); }
        if (f >= 1) once(C, 1, () => { burst(12, c.x, c.y + 1.8, c.z, '✨', 3); out.shake = .3; }); out.grow = 1 + (f >= 1 ? .5 * Math.exp(-(k - .82) * 9 - Math.max(0, a) * 3) : 0); look(out, { x: c.x, y: c.y + 1.4 * (1 - f) + .3, z: c.z }, mix(1.4, .95, f));
      };
    },
  };

  function clear() { if (!cur) return; scene.remove(cur.g); bin.forEach(d => { try { d.dispose(); } catch (e) { } }); bin = []; cur = null; }
  const NONE = { lift: {}, spin: {}, tilt: {} };
  return {
    // à chaque image ; now : horloge de la partie
    frame(s, now, t) {
      const ev = s.ev; if (!ev || !ev.k || !MAKE[ev.k] || (s.phase !== 'event' && s.phase !== 'tile')) { clear(); return NONE; }
      if (!cur || cur.id !== ev.id) { clear(); const g = new T.Group(); scene.add(g); cur = { id: ev.id, g, did: {}, run: null }; cur.run = MAKE[ev.k](g, ev); }
      const x = (now - ev.at) / ev.ms, a = (now - ev.at - ev.ms) / 1000, out = { lift: {}, spin: {}, tilt: {}, k: ev.k, on: s.phase === 'event' };
      // l'effet n'est pas encore arrivé (réseau) : on attend au bout de l'annonce
      cur.run(Math.min(1, Math.max(0, x)), s.phase === 'event' ? Math.min(0, a) : Math.max(.001, a), t, out, cur, s); return out;
    },
    clear,
  };
};
