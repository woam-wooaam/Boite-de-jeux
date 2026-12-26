/* La Course aux étoiles : les plateaux.
   Un plateau = une boucle de cases, des routes en plus, un relief qui entre en éruption, un vaisseau qui tire, un thème.
   Les noms de zones (plage, volcan, jungle, bateau) sont ceux du moteur ; « zones » donne le nom affiché. */
'use strict';
(function () {
  // courbe lissée passant par des points, découpée en n cases régulières (extrémités exclues ; fermée : la boucle entière)
  function along(pts, n, closed) {
    const m = pts.length, P = i => closed ? pts[(i + m) % m] : pts[Math.max(0, Math.min(m - 1, i))], fine = [], last = closed ? m : m - 1;
    for (let i = 0; i < last; i++) for (let k = 0; k < 24; k++) {
      const t = k / 24, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
      fine.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    fine.push(P(last));
    const len = [0]; for (let i = 1; i < fine.length; i++) len.push(len[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
    const out = [], L = len[len.length - 1];
    for (let k = closed ? 0 : 1; k < n + (closed ? 0 : 1); k++) { const w = L * k / (closed ? n : n + 1); let i = 1; while (len[i] < w) i++; const f = (w - len[i - 1]) / (len[i] - len[i - 1] || 1); out.push([0, 1].map(j => fine[i - 1][j] + (fine[i][j] - fine[i - 1][j]) * f)); }
    return out;
  }
  const oval = Array.from({ length: 28 }, (_, i) => [11.5 * Math.cos(i / 28 * Math.PI * 2), 8.5 * Math.sin(i / 28 * Math.PI * 2)]);
  const heart = Array.from({ length: 40 }, (_, i) => { const t = i / 40 * Math.PI * 2; return [12.6 * Math.sin(t) ** 3, 1.2 - 0.74 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });

  /* b : bonus, r : malus, q : événement, i : objet offert, s : boutique, d : duel, v : voleur
     vol : relief (centre, rayon au sol, rayon du sommet, hauteur) · ship : vaisseau · roads : [départ, arrivée, points de passage, cases, zone] */
  const DEFS = {
    ile: {
      name: 'L\'Île au trésor', s: 'Île', e: '🏝️', ring: oval, types: 'ibqvbrqsbdrbqibqbrvbqsrdbbqb', start: 8, sites: [2, 11, 19, 26, 30, 37, 44],
      vol: { x: -0.5, z: -1.5, r: 4.5, top: 1.1, h: 4 }, ship: { x: 16.2, z: -5.6, ry: 0.25 },
      roads: [[4, 14, [[3, 3.4], [-1, 1.5], [-6, 1.6]], 'rqrrqr', 'volcan'], [16, 22, [[-13.4, -7], [-10, -11.2], [-4.5, -12.4], [0.5, -11.4]], 'bqdbiqb', 'jungle'], [24, 1, [[10.5, -10.8], [15.5, -11.2], [20, -8], [20.4, -3.4], [16.5, 0.4]], 'bqibbqb', 'bateau']],
      zones: { plage: ['🏖️', 'Plage'], volcan: ['🌋', 'Volcan'], jungle: ['🌴', 'Jungle'], bateau: ['🏴‍☠️', 'Bateau'] }, txt: {},
      th: { sky: 0x8fdcff, sea: '#1ba3d6', foam: 0xe6fbff, sand: 0xf6dc9a, grass: 0x7fce5a, rock: 0x7a5548, rim: 0x5d4037, lava: 0xff6a00, glow: 0xff4800, path: 0xfff3d0, plank: 0xa86b3c, post: 0x7a4a22, stone: 0x8d6e63, edge: 0xffffff, bush: [0x4caf50], cliff: 0x90a4ae, awn: '#e5383b', hull: 0x8b5a2b, deck: 0x5c3a1e, sail: ['#f8f4e6'], flag: '🏴‍☠️', wave: [0x1583c4, 0x4fc3ef, 0xffffff], spit: '🔥', ball: 0x2b2d42, tree: 'palm' },
    },
    neige: {
      name: 'Le Mont Givré', s: 'Neige', e: '⛄', ring: [[12.5, 0], [10.5, 6.5], [4.5, 8.6], [-2, 7], [-8, 8.4], [-13, 4], [-12.4, -3], [-7, -7.4], [0, -6.6], [6, -8.8], [11.6, -6]], types: 'bqbrvbisbbqdrbqbrisbqvbrdqbbqb', start: 8, sites: [3, 12, 17, 24, 32, 38, 46],
      vol: { x: 0, z: -0.3, r: 4.6, top: 0.8, h: 5 }, ship: { x: -10.6, z: 14.8, ry: 1.75 },
      roads: [[3, 16, [[5.4, 3.6], [1, 3.1], [-4.4, 2.6], [-8.4, 0.6]], 'rqrrqir', 'volcan'], [10, 15, [[-4, 13], [-8, 18.6], [-15, 17.6], [-18.6, 12], [-17.8, 7]], 'bqbibqdbi', 'bateau'], [20, 28, [[-4.6, -12.2], [1.6, -14.4], [9, -14.2], [15.4, -11]], 'qbidbqbb', 'jungle']],
      zones: { plage: ['⛄', 'Plaine'], volcan: ['🏔️', 'Mont Givré'], jungle: ['🌲', 'Forêt'], bateau: ['❄️', 'Lac gelé'] },
      txt: { vague: { e: '❄️', t: 'Une avalanche dévale la montagne !', r: 'Tout le monde est enneigé' }, volcan: { e: '💨', t: 'Le geyser gronde…', r: 'Geyser glacé !', n: 'Personne sur le mont' }, canon: { e: '💣', t: 'Les Vikings visent quelqu\'un…' }, coffre: { t: 'Qu\'est-ce qui brille dans la neige ?' }, maree: { t: 'Le blizzard emporte l\'étoile…' }, bouteille: { t: 'Une bouteille prise dans la glace !' }, tortue: { t: 'Une tortue des neiges te propose un tour !' } },
      th: { sky: 0xcfe6f7, sea: '#4d8fc4', foam: 0xffffff, sand: 0xe4f0f9, grass: 0xf8fcff, rock: 0x8ba3bd, rim: 0xffffff, lava: 0x7fe6ff, glow: 0x1aa6dd, path: 0xb9d4e8, plank: 0xbfe6f7, post: 0x7fb6d6, stone: 0x9db4c9, edge: 0x5b8fc0, bush: [0xffffff, 0xe3f1fb], cliff: 0xa8dcf2, awn: '#2f7df6', hull: 0x7a3b2a, deck: 0x4a2418, sail: ['#f8f4e6', '#d62839'], flag: '🛡️', wave: [0xbcd9ee, 0xe8f4fc, 0xffffff], spit: '❄️', ball: 0xf2f9ff, tree: 'sapin', snow: 1 },
    },
    bonbons: {
      name: 'Le Royaume des bonbons', s: 'Bonbon', e: '🍭', ring: heart, types: 'bqbvbqrbsbiqbrdbbqbrvbqbsrqbibdq', start: 16, sites: [3, 12, 20, 27, 34, 41, 49],
      vol: { x: 0, z: 3.3, r: 4.3, top: 1.2, h: 3.6 }, ship: { x: 17.2, z: -4.2, ry: 0.1 },
      roads: [[9, 23, [[6.8, 3.7], [0, 6], [-6.8, 3.7]], 'rqrqir', 'volcan'], [4, 11, [[15, -11.4], [20.4, -9.6], [22, -3.6], [19.4, 2.4], [13.6, 5.4]], 'bqibbdqbi', 'bateau'], [23, 28, [[-13.4, 7.6], [-18.6, 6.6], [-21, 0.6], [-19.4, -5.8], [-14.6, -9.6]], 'qbibqdbbq', 'jungle']],
      zones: { plage: ['🍭', 'Allée sucrée'], volcan: ['🍫', 'Mont Chocolat'], jungle: ['🍰', 'Forêt-gâteau'], bateau: ['🍪', 'Pont gaufrette'] },
      txt: { vague: { e: '🍓', t: 'Une vague de sirop arrive !', r: 'Tout le monde est collant' }, volcan: { e: '🍫', t: 'Le volcan de chocolat gronde…', r: 'Éruption de chocolat !', n: 'Personne sur le mont' }, canon: { e: '🍬', t: 'Le galion en biscuit vise quelqu\'un…' }, coffre: { t: 'Qu\'est-ce qui brille dans le sucre ?' }, maree: { t: 'Le sirop emporte l\'étoile…' }, bouteille: { t: 'Une bouteille de limonade !' } },
      th: { sky: 0xffd9ec, sea: '#ff8fc4', foam: 0xfff0f8, sand: 0xffe0b8, grass: 0xc9f2d2, rock: 0x6b3f2a, rim: 0xfff3e2, lava: 0xff5fa8, glow: 0xe0207c, path: 0xfffaf0, plank: 0xe8b469, post: 0xc98a3e, stone: 0x8a5638, edge: 0xffffff, bush: [0xff7eb6, 0x8fd6ff, 0xffd447, 0xb79bff, 0x7ee0a1], cliff: 0xd9a066, awn: '#ff5fa8', hull: 0xb5763a, deck: 0x7a4a22, sail: ['#fffaf0', '#ff9ecb'], flag: '🍬', wave: [0xe84393, 0xff8fc4, 0xfff0f8], spit: '🍫', ball: 0xff5fa8, tree: 'sucette' },
    },
    espace: {
      name: 'La Base lunaire', s: 'Espace', e: '🚀', ring: [[0, 9], [-8, 8.2], [-13, 2.4], [-10, -4.8], [-4, -8.4], [4, -8.4], [10, -4.8], [13, 2.4], [8, 8.2]], types: 'bbqsbrvbqbdrbiqbbrqvbsdqbriqb', start: 0, sites: [2, 9, 16, 24, 32, 38, 47],
      vol: { x: 0, z: -1.2, r: 4.6, top: 1.5, h: 3.2 }, ship: { x: 18.2, z: 3.4, ry: 0 },
      roads: [[8, 21, [[-7, 3], [0, 2.3], [7, 3]], 'rqrirqr', 'volcan'], [11, 18, [[-14.6, -9.4], [-9.6, -14.4], [-1, -16], [7.6, -14.6], [12, -10]], 'bqibdbqbbiq', 'jungle'], [21, 26, [[17.8, -2.6], [23, 0], [23.4, 6], [18.6, 10], [13, 10]], 'bqbidqbb', 'bateau']],
      zones: { plage: ['🌙', 'Base lunaire'], volcan: ['☄️', 'Cratère'], jungle: ['👾', 'Colonie'], bateau: ['🚀', 'Station'] },
      txt: { vague: { e: '☀️', t: 'Une tempête solaire arrive !', r: 'Tout le monde est grillé' }, volcan: { e: '☄️', t: 'Le cratère gronde…', r: 'Lave verte !', n: 'Personne dans le cratère' }, canon: { e: '🚀', t: 'La fusée vise quelqu\'un…' }, coffre: { t: 'Qu\'est-ce qui brille dans la poussière ?' }, maree: { t: 'Un trou noir aspire l\'étoile…' }, bouteille: { t: 'Une capsule tombe du ciel !' }, perroquet: { t: 'Un perroquet de l\'espace !' }, tortue: { t: 'Une tortue de l\'espace te propose un tour !' }, seisme: { t: 'La lune tremble !' } },
      th: { dark: 1, sky: 0x14133a, sea: '#14133a', foam: 0x8d7bff, sand: 0xa9a4c9, grass: 0x7f76b8, rock: 0x4b4180, rim: 0x352d63, lava: 0x5dffa0, glow: 0x12c060, path: 0xe4e0ff, plank: 0xb9c3da, post: 0x6d78a0, stone: 0x5d5296, edge: 0xffffff, bush: [0x35e0d0, 0xff6ad5, 0xffd447], cliff: 0x6d649c, awn: '#7b5cff', hull: 0xe8ecf7, deck: 0xe5383b, sail: ['#ffffff'], flag: '🛰️', wave: [0xff7a18, 0xffc94d, 0xfff3b0], spit: '✨', ball: 0x5dffa0, tree: 'champi', stars: 1 },
    },
  };
  const cache = {};
  function get(id) {
    if (!DEFS[id]) id = 'ile'; if (cache[id]) return cache[id];
    const D = DEFS[id], V = D.vol, n = D.types.length, N = [], hill = (x, z) => { const r = Math.hypot(x - V.x, z - V.z); return r >= V.r ? 0 : V.h * Math.min(1, (V.r - r) / (V.r - V.top)); };
    (id === 'ile' ? oval : along(D.ring, n, true)).forEach((c, i) => N.push({ x: c[0], z: c[1], y: 0, t: D.types[i], next: [(i + 1) % n], zone: 'plage' }));
    D.roads.forEach(([from, to, mid, types, zone]) => {
      const cells = along([[N[from].x, N[from].z], ...mid, [N[to].x, N[to].z]], types.length), base = N.length;
      cells.forEach((c, k) => N.push({ x: c[0], z: c[1], y: zone === 'volcan' ? hill(c[0], c[1]) : 0, t: types[k], next: [k === cells.length - 1 ? to : base + k + 1], zone })); N[from].next.push(base);
    });
    const PREV = N.map((_, i) => { const l = N.map((q, j) => j).filter(j => N[j].next.includes(i)); const q = l.find(j => N[j].zone === N[i].zone); return q == null ? l[0] : q; });
    /* rivage : l'île au trésor a le sien ; ailleurs il suit les cases posées au sol */
    let shore;
    if (id === 'ile') shore = a => { const e = 1 / Math.hypot(Math.cos(a) / 14, Math.sin(a) / 11.2); let d = Math.abs(a - 4.1); if (d > Math.PI) d = 2 * Math.PI - d; return e + 5 * Math.exp(-d * d / 0.42) + Math.sin(a * 7) * 0.25; };
    else {
      const K = 180, land = N.filter(q => q.zone !== 'bateau').map(q => [Math.atan2(q.z, q.x), Math.hypot(q.x, q.z) + 2.7]); let R = Array.from({ length: K }, (_, i) => { const a = i / K * Math.PI * 2; return Math.max(...land.map(([b, r]) => { const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); return d > 0.62 ? 7 : r * Math.cos(d * 0.75); })); });
      for (let q = 0; q < 14; q++) R = R.map((r, i) => (R[(i + K - 1) % K] + 2 * r + R[(i + 1) % K]) / 4);
      shore = a => { const w = ((a / (Math.PI * 2)) % 1 + 1) % 1 * K, i = Math.floor(w) % K, f = w - Math.floor(w); return R[i] * (1 - f) + R[(i + 1) % K] * f + Math.sin(a * 7) * 0.2; };
    }
    const xs = N.map(q => q.x), zs = N.map(q => q.z), box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }, cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2;
    return (cache[id] = Object.assign({ id, N, PREV, hill, shore, box, view: id === 'ile' ? { x: 2.5, z: -2.5, w: 20.5, h: 15.5 } : { x: cx, z: cz, w: (box.x1 - box.x0) / 2 + 3.6, h: (box.z1 - box.z0) / 2 + 4.6 } }, D));
  }
  window.__AV_MAPS = { get, ids: Object.keys(DEFS), DEFS };
})();
