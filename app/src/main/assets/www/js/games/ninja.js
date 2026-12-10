/* Ninja Grimpe — 1 à 4 joueurs sur la même tour (inspiré de NinJump).
   Les ninjas grimpent tout seuls ; toucher = sauter sur l'autre mur. En l'air on tranche les ennemis,
   collé au mur on se les prend. Sauter sur un autre ninja lui donne un coup de pied qui le fait glisser.
   Modes : dernier debout, ou meilleur score en 90 s (on retombe et on repart). */
'use strict';
(function () {
  const W = 100, WT = 9, NW = 7, NH = 9, XL = WT + NW / 2, XR = W - WT - NW / 2;
  const VH = 170, CHK = 90, DT = 1 / 60, JT = 0.3, DUR = 90;
  const BASE = [38, 48, 58, 68];                          // hauteur moyenne de chaque ninja dans l'écran
  // elle ondule lentement : les ninjas se croisent de temps en temps (c'est là qu'on peut se donner des coups de pied)
  const baseOf = (s, i) => BASE[i] + (s.multi ? 6 * Math.sin(s.t * 0.33 + i * 1.9) : 0);
  const speedAt = (cam) => 30 + 42 * (1 - Math.exp(-cam / 6000));
  const ITEMS = ['shield', 'shield', 'magnet', 'slow', 'smoke', 'banana', 'star'];
  const ICON = { shield: '🛡️', magnet: '🧲', slow: '⏳', smoke: '💨', banana: '🍌', star: '⭐' };
  const THEMES = ['ville', 'bambous', 'chateau', 'nuages'];
  const THEME_NAME = { ville: 'Ville de nuit', bambous: 'Forêt de bambous', chateau: 'Château', nuages: 'Temple des nuages' };
  const BAND = 2500;                                      // un décor tous les 250 m

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const wallX = (side) => side ? W - WT : WT;              // face du mur

  /* ---------- un morceau de tour (même graine = même tour pour tout le monde) ---------- */
  const CACHE = {};
  function chunk(seed, k, multi) {
    const key = seed + ':' + k + ':' + (multi ? 1 : 0);
    if (CACHE[key]) return CACHE[key];
    const r = rng(seed * 7919 + k * 104729), y0 = k * CHK, d = Math.min(1, k / 55);
    const P = { hz: [], mobs: [], coins: [], items: [] };
    if (k >= 2) {
      const v = speedAt(y0), M = v * 0.36 + NH + 8;      // place pour changer de mur entre deux pièges opposés
      let y = y0 + M / 2, last = -1, lastEnd = y;
      const nHz = 1 + Math.floor(r() * (1.4 + d * 2.2));
      for (let i = 0; i < nHz; i++) {
        const side = last < 0 ? (r() < 0.5 ? 0 : 1) : (r() < 0.65 ? 1 - last : last);
        const start = Math.max(y, last < 0 ? y : side === last ? lastEnd + 10 : lastEnd + M);
        const t = r(), dd = d;
        let hz;
        if (t < 0.3) hz = { k: 'ledge', h: 8 + r() * 8, w: 15 };
        else if (t < 0.5) hz = { k: 'spike', h: 14 + r() * (10 + 14 * dd), w: 5 };
        else if (t < 0.62 && dd > 0.1) hz = { k: 'win', h: 14, w: 13, per: 2.4 - dd * 0.6, off: r() * 3 };
        else if (t < 0.74 && dd > 0.25) hz = { k: 'laser', h: 2.2, w: 34, per: 2 - dd * 0.4, off: r() * 3 };
        else if (t < 0.84 && dd > 0.15) hz = { k: 'shooter', h: 10, w: 8, per: 2.2 - dd * 0.6, off: r() * 2 };
        else hz = { k: 'oil', h: 22 + r() * 18, w: 3 };
        hz.side = side; hz.y = start;
        if (start + hz.h > y0 + CHK - M / 2) break;
        P.hz.push(hz); last = side; lastEnd = start + hz.h; y = start;
      }
      // ennemis : ils apparaissent en haut de l'écran quand on arrive à leur hauteur
      const nM = Math.floor(r() * (0.8 + d * 2.4));
      for (let i = 0; i < nM; i++) {
        const t = r(), side = r() < 0.5 ? 0 : 1, y = y0 + r() * CHK;
        P.mobs.push({ k: t < 0.4 ? 'bird' : t < 0.75 ? 'sq' : 'pot', side, y, sp: r() });
      }
      // pièces en arc au milieu, et parfois une boîte bonus
      if (r() < 0.55) { const cy = y0 + 10 + r() * (CHK - 30), dir = r() < 0.5 ? 1 : -1; for (let i = 0; i < 5; i++) P.coins.push({ x: 50 + dir * (i - 2) * 9, y: cy + Math.sin(i / 4 * Math.PI) * 8 + i * 2 }); }
      if (r() < 0.22 + d * 0.1) {
        let t = ITEMS[Math.floor(r() * ITEMS.length)];
        if (!multi && (t === 'smoke' || t === 'banana' || t === 'star')) t = 'shield';
        P.items.push({ t, x: 35 + r() * 30, y: y0 + 10 + r() * (CHK - 20) });
      }
    }
    return (CACHE[key] = P);
  }
  const winOpen = (hz, t) => ((t + hz.off) % hz.per) / hz.per < 0.45;
  const laserOn = (hz, t) => ((t + hz.off) % hz.per) / hz.per < 0.5;
  // rectangle dangereux d'un piège fixe (null si inactif) — oil n'est pas dangereux
  function hzRect(hz, t) {
    if (hz.k === 'oil') return null;
    if (hz.k === 'win' && !winOpen(hz, t)) return null;
    if (hz.k === 'laser' && !laserOn(hz, t)) return null;
    const x = hz.side ? W - WT - hz.w : WT;
    return [x, hz.y, hz.w, hz.h];
  }
  const ov = (ax, ay, aw, ah, bx, by, bw, bh) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  function ninjaRect(n) { return [n.x - NW / 2 + 0.8, n.h + 0.8, NW - 1.6, NH - 1.6]; }
  function chunksNear(s, y0, y1) { const out = []; for (let k = Math.floor(y0 / CHK); k <= Math.floor(y1 / CHK); k++) if (k >= 0) out.push([k, chunk(s.seed, k, s.multi)]); return out; }

  /* ---------- les ninjas ---------- */
  function newNinja(i) { return { side: i % 2, air: -1, from: 0, to: 0, jt: JT, x: i % 2 ? XR : XL, h: BASE[i], alive: true, stun: 0, inv: 0, shield: 0, dash: 0, wings: 0, magnet: 0, smoke: 0, banana: 0, q: 0, oilAt: 0, sl: { bird: 0, sq: 0 }, score: 0, best: 0, falls: 0, kicks: 0, slices: 0, coins: 0, respawn: 0, dead: 0, fx: null }; }
  function startJump(s, n) {
    n.air = 0; n.from = n.side; n.to = 1 - n.side; n.jt = n.banana ? JT * 1.8 : JT; n.wob = n.banana ? 1 : 0; n.banana = 0; n.q = 0;
  }
  function slice(s, i, m) {
    const n = s.ninjas[i];
    m.dead = 1; n.slices++; addPts(s, i, 10); s.ev = { k: 'slice', x: m.x, y: m.y, n: (s.ev ? s.ev.n : 0) + 1 }; fx(s, 'pew');
    if (m.k === 'bird' || m.k === 'sq') { n.sl[m.k]++; if (n.sl[m.k] >= 3) { n.sl[m.k] = 0; if (m.k === 'sq') n.dash = s.t + 3; else n.wings = s.t + 4; fx(s, 'crown'); } }
    if (m.k === 'shuri') { s.mobs.forEach(o => { if (Math.abs(o.y - n.h) < 70) o.dead = 1; }); s.torn = { x: n.x, y: n.h, n: (s.torn ? s.torn.n : 0) + 1 }; n.inv = Math.max(n.inv, s.t + 1); fx(s, 'go'); }
  }
  function addPts(s, i, p) { s.ninjas[i].score = Math.max(0, s.ninjas[i].score + p); }
  function hit(s, i, why) {
    const n = s.ninjas[i];
    if (n.inv > s.t || n.dash > s.t || n.wings > s.t || !n.alive) return;
    if (n.shield) { n.shield = 0; n.inv = s.t + 1.2; fx(s, 'flip'); s.ev = { k: 'shield', x: n.x, y: n.h, n: (s.ev ? s.ev.n : 0) + 1 }; return; }
    fall(s, i, why);
  }
  function fall(s, i, why) {
    const n = s.ninjas[i];
    n.alive = false; n.dead = s.t; n.why = why; n.falls++; n.fx = { x: n.x, h: n.h, t: s.t };
    fx(s, 'boom');
    if (s.mode === 'score') { n.respawn = s.t + 2; addPts(s, i, -10); }
    else s.players[i].out = true;
  }
  function respawn(s, i) {
    const n = s.ninjas[i];
    Object.assign(n, { alive: true, air: -1, side: i % 2, x: i % 2 ? XR : XL, h: s.cam + baseOf(s, i), stun: 0, inv: s.t + 1.6, respawn: 0, q: 0 });
  }

  // un pas du monde (partagé) : caméra, apparitions, ennemis
  function worldStep(s) {
    const slow = s.slowUntil > s.t ? 0.55 : 1;
    s.v = speedAt(s.cam) * slow;
    s.cam += s.v * DT; s.t += DT;
    const top = s.cam + VH + 6;
    chunksNear(s, s.cam - 20, top + 4).forEach(([k, P]) => {
      P.mobs.forEach((m, j) => {
        const id = k + ':' + j;
        if (s.spawned[id] || m.y > top) return;
        s.spawned[id] = 1;
        const d = Math.min(1, k / 55);
        const vs = m.k === 'bird' ? 8 + 10 * d : m.k === 'sq' ? 18 + 16 * d + m.sp * 6 : 40 + 22 * d;
        // équité : là où il croisera les ninjas, il faut pouvoir se réfugier sur l'autre mur
        const blocked = (side) => s.ninjas.some((n, i) => {
          if (!n.alive) return false;
          const base = n.h - s.cam, tm = (top - s.cam - base) / (s.v + vs), hm = s.cam + base + s.v * tm, M = NH + s.v * 0.4 + 4;
          return chunksNear(s, hm - 40, hm + 40).some(([, Q]) => Q.hz.some(hz => hz.k !== 'oil' && hz.side === side && hz.y < hm + NH + M && hz.y + hz.h > hm - M));
        });
        let side = m.side;
        if (m.k === 'bird') { if (blocked(0) || blocked(1)) return; }
        else if (blocked(1 - side)) { side = 1 - side; if (blocked(1 - side)) return; }
        const x = m.k === 'bird' ? (side ? W - WT - 4 : WT + 4) : (side ? W - WT - 3 : WT + 3);
        const mob = { id, k: m.k, side, x, y: top, vx: 0, vy: 0, w: 6, h: 5 };
        if (m.k === 'bird') { mob.vx = (side ? -1 : 1) * (24 + 12 * d + m.sp * 6); mob.vy = -vs; mob.w = 7; }
        else if (m.k === 'sq') mob.vy = -vs;
        else { mob.vy = -vs; mob.w = 5; }
        s.mobs.push(mob);
      });
      P.hz.forEach((hz, j) => {
        if (hz.k !== 'shooter' || hz.y > top - 4 || hz.y < s.cam + 70) return;   // il tire quand il est haut dans l'écran
        const id = k + ':' + j, nth = Math.floor((s.t + hz.off) / hz.per);
        if (s.shot[id] === nth) return;
        // shuriken lancé en biais vers le bas, vers le mur d'en face
        if (s.shot[id] != null) s.mobs.push({ id: id + ':' + nth, k: 'shuri', side: hz.side, x: hz.side ? W - WT - hz.w : WT + hz.w, y: hz.y + 3, vx: (hz.side ? -1 : 1) * 56, vy: -30, w: 4.5, h: 4.5 });
        s.shot[id] = nth;
      });
    });
    s.mobs.forEach(m => { m.x += m.vx * DT; m.y += m.vy * DT; });
    // oiseaux et shurikens traversent une seule fois puis disparaissent dans le mur d'en face
    s.mobs = s.mobs.filter(m => !m.dead && m.y > s.cam - 12 && (m.vx === 0 || (m.vx > 0 ? m.x < W - WT + 2 : m.x > WT - 2)));
  }

  function ninjaStep(s, i) {
    const n = s.ninjas[i], pl = s.players[i];
    if (!n.alive) { if (s.mode === 'score' && n.respawn && s.t >= n.respawn && !s.over) respawn(s, i); return; }
    const target = s.cam + baseOf(s, i) + (n.dash > s.t ? 34 : 0) + (n.wings > s.t ? 18 : 0);
    if (n.stun > s.t) n.h += s.v * 0.25 * DT;          // il glisse : le monde le dépasse
    else if (n.h < target) n.h = Math.min(target, n.h + (s.v + 24) * DT);
    else n.h = Math.max(target, n.h - 12 * DT);
    if (n.wings > s.t) { n.air = -1; n.x += (50 - n.x) * Math.min(1, DT * 6); }
    else if (n.air >= 0) {
      n.air += DT / n.jt;
      const e = n.air < 1 ? (1 - Math.cos(Math.PI * n.air)) / 2 : 1;
      const a = n.from ? XR : XL, b = n.to ? XR : XL;
      n.x = a + (b - a) * e + (n.wob ? Math.sin(n.air * 14) * 5 : 0);
      if (n.air >= 1) {
        n.air = -1; n.side = n.to; n.x = n.side ? XR : XL;
        if (onOil(s, n)) n.oilAt = s.t + 0.18;
        if (n.q) startJump(s, n);
      }
    } else {
      // fin des ailes : retour au mur le plus proche
      if (Math.abs(n.x - (n.side ? XR : XL)) > 1) { const tgt = n.x < 50 ? 0 : 1; n.from = 1 - tgt; n.to = tgt; n.air = 0.5; n.jt = JT; n.wob = 0; }
      if (n.oilAt && s.t >= n.oilAt) { n.oilAt = 0; if (onOil(s, n)) startJump(s, n); }
    }
    const R = ninjaRect(n), flying = n.air >= 0 || n.dash > s.t || n.wings > s.t;
    // pièges fixes
    for (const [, P] of chunksNear(s, n.h - 30, n.h + 30)) {
      for (const hz of P.hz) {
        const rr = hzRect(hz, s.t); if (!rr) continue;
        if (ov(R[0], R[1], R[2], R[3], rr[0], rr[1], rr[2], rr[3])) { hit(s, i, hz.k); if (!n.alive) return; }
      }
      // pièces et bonus
      P.coins.forEach((c, j) => {
        const id = 'c' + Math.floor(c.y / CHK) + ':' + j + ':' + c.x;
        if (s.gone[id]) return;
        let cx = c.x, cy = c.y;
        if (n.magnet > s.t && Math.hypot(cx - n.x, cy - (n.h + NH / 2)) < 34) { cx = n.x; cy = n.h + NH / 2; }
        if (Math.abs(cx - n.x) < 5 && Math.abs(cy - (n.h + NH / 2)) < 6.5) { s.gone[id] = 1; n.coins++; addPts(s, i, 5); fx(s, 'eat'); }
      });
      P.items.forEach((it, j) => {
        const id = 'i' + Math.floor(it.y / CHK) + ':' + j;
        if (s.gone[id]) return;
        if (Math.abs(it.x - n.x) < 6.5 && Math.abs(it.y - (n.h + NH / 2)) < 7.5) { s.gone[id] = 1; useItem(s, i, it.t); }
      });
    }
    // ennemis : tranchés en l'air, mortels au mur
    for (const m of s.mobs) {
      if (m.dead || !ov(R[0], R[1], R[2], R[3], m.x - m.w / 2, m.y - m.h / 2, m.w, m.h)) continue;
      if (flying) slice(s, i, m); else { m.dead = 1; hit(s, i, m.k); if (!n.alive) return; }
    }
    if (n.h < s.cam - 6) { fall(s, i, 'chute'); return; }
    const m = Math.floor((n.h - BASE[0]) / 10); if (m > n.best) n.best = m;
    // mode score : 1 point par mètre grimpé en course (pas pendant qu'on est tombé)
    if (s.mode === 'score' && n.stun <= s.t) { n.acc = (n.acc || 0) + s.v * DT; while (n.acc >= 10) { n.acc -= 10; addPts(s, i, 1); } }
    void pl;
  }
  function onOil(s, n) {
    for (const [, P] of chunksNear(s, n.h - 10, n.h + 10)) for (const hz of P.hz) if (hz.k === 'oil' && hz.side === n.side && n.h + NH > hz.y && n.h < hz.y + hz.h) return true;
    return false;
  }
  function useItem(s, i, t) {
    const n = s.ninjas[i];
    s.ev = { k: 'item', t, x: n.x, y: n.h, p: i, n: (s.ev ? s.ev.n : 0) + 1 };
    fx(s, 'crown');
    if (t === 'shield') n.shield = 1;
    else if (t === 'magnet') n.magnet = s.t + 7;
    else if (t === 'slow') s.slowUntil = s.t + 4;
    else {
      const others = s.ninjas.map((o, j) => j).filter(j => j !== i && s.ninjas[j].alive);
      if (!others.length) { n.shield = 1; return; }
      if (t === 'smoke') others.forEach(j => { s.ninjas[j].smoke = s.t + 3; });
      else if (t === 'banana') others.forEach(j => { s.ninjas[j].banana = 1; });
      else if (t === 'star') {
        const lead = others.reduce((a, b) => (s.ninjas[b].score > s.ninjas[a].score || (s.mode !== 'score' && s.ninjas[b].best > s.ninjas[a].best)) ? b : a);
        const L = s.ninjas[lead];
        s.mobs.push({ id: 'st' + s.t, k: 'shuri', big: 1, side: L.side ? 0 : 1, x: L.side ? WT + 3 : W - WT - 3, y: L.h + 55, vx: (L.side ? 1 : -1) * 70, vy: 0, w: 6.5, h: 6.5 });
      }
      s.att = { t, from: i, to: others, n: (s.att ? s.att.n : 0) + 1 };
    }
  }
  // coups de pied entre ninjas
  function kicks(s) {
    const N = s.ninjas;
    for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++) {
      const A = N[a], B = N[b];
      if (!A.alive || !B.alive) continue;
      const key = a + '-' + b; if (s.kcd[key] > s.t || s.t < 3) continue;   // pas de coups de pied les 3 premières secondes
      const ra = ninjaRect(A), rb = ninjaRect(B);
      if (!ov(ra[0] - 1, ra[1] - 1.5, ra[2] + 2, ra[3] + 3, rb[0] - 1, rb[1] - 1.5, rb[2] + 2, rb[3] + 3)) continue;   // zone de coup de pied un peu plus haute que le ninja
      // on ne frappe que celui vers qui on saute (pas celui qu'on quitte)
      const aAir = A.air >= 0 && (B.air >= 0 || (B.side === A.to && A.air > 0.45)), bAir = B.air >= 0 && (A.air >= 0 || (A.side === B.to && B.air > 0.45));
      if (!aAir && !bAir) continue;
      s.kcd[key] = s.t + 0.6;
      if (aAir && bAir) {
        // choc en plein vol : chacun repart vers son mur
        [A, B].forEach(n => { const f = n.from; n.from = n.to; n.to = f; n.air = 1 - n.air; n.inv = Math.max(n.inv, s.t + 0.7); });
        s.ev = { k: 'clash', x: (A.x + B.x) / 2, y: (A.h + B.h) / 2, n: (s.ev ? s.ev.n : 0) + 1 }; fx(s, 'flip');
      } else {
        const kicker = aAir ? a : b, vic = aAir ? b : a, V = N[vic];
        if (V.kickSafe > s.t) continue;                          // il vient d'en recevoir un : protégé un instant
        s.kcd[key] = s.t + 2;
        N[kicker].kicks++; addPts(s, kicker, 15);
        s.ev = { k: 'kick', x: V.x, y: V.h + NH / 2, p: kicker, q: vic, n: (s.ev ? s.ev.n : 0) + 1 };
        if (V.shield) { V.shield = 0; V.inv = s.t + 1; fx(s, 'flip'); continue; }
        if (V.inv > s.t || V.dash > s.t || V.wings > s.t) continue;
        // éjecté vers l'autre mur (d'où vient l'attaquant), en vol qui tangue
        V.stun = s.t + 0.2; V.kickSafe = s.t + 1.6; V.q = 0; V.inv = Math.max(V.inv, s.t + 0.3);
        V.from = V.side; V.to = 1 - V.side; V.air = 0; V.jt = JT * 1.35; V.wob = 1;
        fx(s, 'boom');
      }
    }
  }

  /* ---------- robots : ils simulent « rester » et « sauter maintenant » ---------- */
  const BOT = {
    '1': { think: 0.26, hz: 0.75, err: 0.05, greed: 0.15, react: 0.22, daze: 0.14, dz: 0.8 },
    '2': { think: 0.12, hz: 1.0, err: 0.015, greed: 0.4, react: 0.15, daze: 0.3, dz: 1.0 },
    '3': { think: 0.05, hz: 1.3, err: 0.003, greed: 0.55, react: 0.1, daze: 0.05, dz: 0.8 },
  };
  function danger(s, n, x, h, flying, t) {
    const R = [x - NW / 2 + 0.6, h + 0.6, NW - 1.2, NH - 1.2];
    if (!(n.inv > t || n.dash > t || n.wings > t)) {
      for (const [, P] of chunksNear(s, h - 30, h + 30)) for (const hz of P.hz) { const rr = hzRect(hz, t); if (rr && ov(R[0], R[1], R[2], R[3], rr[0] - 1, rr[1] - 1.5, rr[2] + 2, rr[3] + 3)) return 2; }
    }
    for (const m of s.mobs) {
      const dt = t - s.t, mx = m.x + m.vx * dt, my = m.y + m.vy * dt;
      if (ov(R[0], R[1], R[2], R[3], mx - m.w / 2 - 1, my - m.h / 2 - 1.5, m.w + 2, m.h + 3)) return flying ? -1 : 2;
    }
    return 0;
  }
  function simBot(s, i, jumpNow, horizon) {
    const n = s.ninjas[i], L = BOT[s.lvl] || BOT['2'];
    let side = n.side, air = jumpNow ? 0 : -1, from = side, to = 1 - side, jt = n.banana && jumpNow ? JT * 1.8 : JT;
    let cam = s.cam, h = n.h, t = s.t, reward = 0, reflex = null;
    const step = DT * 2, base = baseOf(s, i);
    for (let k = 0; t < s.t + horizon; k++) {
      const v = speedAt(cam) * (s.slowUntil > t ? 0.55 : 1);
      cam += v * step; t += step; h = Math.max(h, cam + base - 40); if (h < cam + base) h = Math.min(cam + base, h + (v + 24) * step);
      let x;
      if (air >= 0) {
        air += step / jt; const e = air < 1 ? (1 - Math.cos(Math.PI * air)) / 2 : 1;
        x = (from ? XR : XL) + ((to ? XR : XL) - (from ? XR : XL)) * e;
        if (air >= 1) { air = -1; side = to; }
      } else {
        x = side ? XR : XL;
        // réflexe : si ça va taper sur ce mur dans un instant, on saute
        if (danger(s, n, x, h, false, t + L.react) === 2 || danger(s, n, x, h, false, t + 0.08) === 2) { air = 0; from = side; to = 1 - side; jt = JT; if (reflex == null) reflex = t - s.t; }
      }
      const dg = danger(s, n, x, h, air >= 0, t);
      if (dg === 2) return { die: t - s.t, reward, reflex };
      if (dg === -1) reward += 10;
      if (h < cam - 6) return { die: t - s.t, reward, reflex };
      // pièces et bonus sur le chemin
      if (air >= 0) for (const [, P] of chunksNear(s, h - 8, h + 14)) {
        P.coins.forEach(c => { if (Math.abs(c.x - x) < 5 && Math.abs(c.y - h - NH / 2) < 6.5) reward += 3; });
        P.items.forEach(it => { if (Math.abs(it.x - x) < 6.5 && Math.abs(it.y - h - NH / 2) < 7.5) reward += 12; });
      }
    }
    return { die: Infinity, reward, reflex };
  }
  function botThink(s, i) {
    const n = s.ninjas[i], L = BOT[s.lvl] || BOT['2'];
    if (!n.alive || n.air >= 0 || n.stun > s.t || n.wings > s.t) return;
    if (n.think && s.t < n.think) return;
    n.think = s.t + L.think * (0.7 + Math.random() * 0.6);
    // moment d'inattention : le robot ne réagit pas pendant un instant
    if (Math.random() < L.daze * L.think) { n.think = s.t + L.dz * (0.6 + Math.random() * 0.6); return; }
    const stay = simBot(s, i, false, L.hz), jump = simBot(s, i, true, L.hz);
    let go = false;
    if (jump.die > stay.die + 0.05) go = true;                                   // rester = se faire toucher plus tôt
    // rester n'est sûr que si on saute au dernier moment : c'est maintenant (avant la prochaine réflexion)
    else if (stay.reflex != null && stay.reflex < L.think * 1.6 + 0.05 && jump.die >= stay.die) go = true;
    else if (stay.die === Infinity && jump.die === Infinity && jump.reward > 6 && Math.random() < L.greed) go = true;
    // un adversaire en face, à la même hauteur : coup de pied !
    if (!go && stay.die === Infinity && jump.die === Infinity && Math.random() < L.greed * 0.3) {
      const opp = s.ninjas.find((o, j) => j !== i && o.alive && o.air < 0 && o.side !== n.side && !(o.kickSafe > s.t) && Math.abs(o.h - n.h) < 8);
      if (opp) go = true;
    }
    // les robots se trompent parfois, mais seulement quand ce n'est pas mortel (sauf les apprentis, de temps en temps)
    if (Math.random() < L.err && ((stay.die === Infinity && jump.die === Infinity) || (s.lvl === '1' && Math.random() < 0.25))) go = !go;
    if (go) startJump(s, n);
  }

  registerGame({
    id: 'ninja', name: 'Ninja Grimpe', emoji: '🥷', color: '#e63946',
    tag: 'Saute de mur en mur, tranche, pousse les autres !', seats: { min: 1, max: 4 },
    options: [
      { key: 'mode', label: 'But', choices: [['last', 'Dernier debout'], ['score', 'Meilleur score (90 s)']], def: 'last' },
      { key: 'lvl', label: 'Force des robots', choices: [['1', 'Apprentis'], ['2', 'Ninjas'], ['3', 'Maîtres']], def: '2' },
    ],
    rules: '<p>Ton ninja grimpe tout seul. <b>Touche l\'écran</b> pour sauter sur l\'autre mur.</p>' +
      '<p>Collé au mur, tout te fait tomber : balcons, pics, volets qui s\'ouvrent, lasers qui clignotent… et les ennemis (🐦 oiseaux, 🐿️ écureuils, 🪴 pots qui tombent, ✴️ shurikens des ninjas embusqués). <b>En plein saut, tu les tranches !</b> Le mur huilé (noir brillant) te fait glisser : tu ressautes tout seul.</p>' +
      '<p>Tranche 3 écureuils → <b>sprint</b> invincible. 3 oiseaux → <b>ailes</b>. Un shuriken → <b>tourbillon</b> qui nettoie tout.</p>' +
      '<p>Bonus : 🛡️ bouclier, 🧲 aimant à pièces, ⏳ ralenti. Contre les autres : 💨 fumée, 🍌 peau de banane (leur prochain saut part de travers), ⭐ grand shuriken lancé sur le premier.</p>' +
      '<p>🦶 <b>Saute sur un autre ninja</b> pour lui donner un coup de pied : il est éjecté vers l\'autre mur en tanguant (+15 points). Deux ninjas qui se croisent en plein vol rebondissent chacun vers leur mur.</p>' +
      '<p><b>Dernier debout</b> : une chute et c\'est fini. <b>Meilleur score</b> : 90 s, on repart après chaque chute (−10) ; 1 point par mètre, 10 par ennemi, 5 par pièce, 15 par coup de pied.</p>',
    init(players, o, now) {
      const seed = 1 + U.rnd(1e6);
      return {
        players, seed, multi: players.length > 1, mode: players.length > 1 ? (o.mode || 'last') : 'last', lvl: o.lvl || '2',
        ninjas: players.map((_, i) => newNinja(i)), cam: 0, v: speedAt(0), t: 0, startAt: now + 3200, cd: 4,
        mobs: [], spawned: {}, shot: {}, gone: {}, kcd: {}, slowUntil: 0, solo: players.length === 1, over: false,
      };
    },
    score: (s, p) => s.mode === 'score' ? s.ninjas[p].score : s.ninjas[p].best + ' m',
    active: s => s.ninjas.map((n, i) => n.alive ? i : -1).filter(i => i >= 0),
    noTurnCue: () => true,                                  // temps réel : pas de « à ton tour »
    act(s, p, a, now) {
      const n = s.ninjas[p];
      if (!n || !n.alive || s.over || now < s.startAt || !a || !a.jump) return false;
      if (n.stun > s.t || n.wings > s.t) return false;
      if (n.air >= 0) { n.q = 1; return false; }
      startJump(s, n); fx(s, 'flip');
      return false;
    },
    tick(s, now) {
      if (now < s.startAt) { const cd = Math.ceil((s.startAt - now) / 1000); if (cd !== s.cd) { s.cd = cd; fx(s, 'count'); return true; } return false; }
      if (s.cd !== 0) { s.cd = 0; fx(s, 'go'); }
      for (let k = 0; k < 3; k++) {
        if (s.over) break;
        worldStep(s);
        s.players.forEach((pl, i) => { if (pl.bot) botThink(s, i); ninjaStep(s, i); });
        kicks(s);
        // chunks passés : on fait le ménage
        if (k === 0) { const lim = Math.floor((s.cam - 60) / CHK); for (const id in s.gone) if (+id.slice(1).split(':')[0] < lim) delete s.gone[id]; for (const id in s.spawned) if (+id.split(':')[0] < lim) delete s.spawned[id]; for (const id in s.shot) if (+id.split(':')[0] < lim) delete s.shot[id]; }
        const alive = s.ninjas.map((n, i) => n.alive ? i : -1).filter(i => i >= 0);
        if (s.mode === 'score') {
          if (s.t >= DUR) {
            s.over = true; const best = Math.max(...s.ninjas.map(n => n.score));
            const w = s.ninjas.map((n, i) => n.score === best ? i : -1).filter(i => i >= 0);
            if (w.length > 1) s.draw = true; else s.winners = w;
          }
        } else if (s.solo ? !alive.length : alive.length <= 1) {
          // en multi, on laisse le dernier finir sa chute avant de conclure
          s.over = true;
          if (s.solo) { s.winners = [0]; const m = s.ninjas[0].best, rec = Math.max(m, Store.get('ninja_best', 0)); Store.set('ninja_best', rec); s.msg = 'Hauteur : <b>' + m + ' m</b> · record : ' + rec + ' m'; }
          else if (alive.length) s.winners = alive;
          else { const m = Math.max(...s.ninjas.map(n => n.best)); s.winners = s.ninjas.map((n, i) => n.best === m ? i : -1).filter(i => i >= 0); }
        }
        if (s.over && !s.msg) s.msg = s.ninjas.map((n, i) => s.players[i].avatar + ' ' + (s.mode === 'score' ? n.score + ' pts' : n.best + ' m') + ' · 🗡️' + n.slices + ' 🦶' + n.kicks).join('<br>');
      }
      return true;
    },
    status(s) {
      if (s.over) return '';
      if (s.cd > 0) return '⏱️ Prêts ? <b>' + s.cd + '</b>';
      const th = THEMES[Math.floor(s.cam / BAND) % THEMES.length];
      return (s.mode === 'score' ? '⏱️ <b>' + Math.max(0, Math.ceil(DUR - s.t)) + ' s</b> · ' : '') + '🏯 ' + THEME_NAME[th] + (s.slowUntil > s.t ? ' · ⏳ ralenti' : '');
    },
    render(root, s, v) { ninjaRender(root, s, v); },
  });

  /* ======================= RENDU ======================= */
  const PAL = {
    ville: { sky: ['#0b1d3a', '#24427a'], wall: '#6b3a2a', wall2: '#82493a', mort: '#4a271c', far: '#12264a', near: '#1b3463' },
    bambous: { sky: ['#bfe8cf', '#5fb98a'], wall: '#7a9a3c', wall2: '#8fb24a', mort: '#4f6a22', far: '#78c497', near: '#3f8f5f' },
    chateau: { sky: ['#ffb36b', '#ff6f61'], wall: '#e9d8a6', wall2: '#f3e6bf', mort: '#7f4f24', far: '#c9584e', near: '#8f2f2f' },
    nuages: { sky: ['#a2d2ff', '#e8f4ff'], wall: '#d9e2ef', wall2: '#eef3fa', mort: '#a9b8cc', far: '#ffffff', near: '#cfe3fb' },
  };
  const hash = (a) => { a = Math.imul(a ^ 61, 0x27d4eb2d) ^ (a >>> 15); return ((a ^ (a >>> 13)) >>> 0) / 4294967296; };
  function emo(ctx, e, x, y, size) { ctx.font = size + 'px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#000'; ctx.fillText(e, x, y); }

  function ninjaRender(root, s, v) {
    const humans = v.me.filter(i => !s.players[i].bot);
    root._s = s; root._t = performance.now();
    const key = s.gameNo + '|' + humans.join(',');
    if (root._key !== key) {
      root._key = key; root.innerHTML = ''; root._fx = []; root._seen = {};
      const cv = U.h('canvas.py-cv.nj-cv', { width: 600, height: 960 });
      root._count = U.h('div.db-count.hidden');
      root._smoke = U.h('div.nj-smoke.hidden');
      root._att = U.h('div.nj-att.hidden');
      const mid = U.h('div.nj-mid', null, cv, root._smoke, root._att, root._count);
      if (humans.length === 1) U.tap(mid, () => v.send(humans[0], { jump: 1 }));
      root.append(partyLayout(humans.length > 1 ? humans : [], mid, p => partyBtn(s, p, '🥷 Saute !', () => v.send(p, { jump: 1 }))));
      if (humans.length === 1) root.append(U.h('div.gr-hint', null, '👆 Touche l\'écran pour sauter d\'un mur à l\'autre'));
      const ctx = cv.getContext('2d');
      const loop = () => {
        if (!cv.isConnected || root._key !== key) return;
        drawFrame(root, cv, ctx, mid, humans);
        root._raf = requestAnimationFrame(loop);
      };
      cancelAnimationFrame(root._raf); loop();
    }
    root._count.textContent = s.cd > 0 ? String(s.cd) : '';
    root._count.classList.toggle('hidden', !(s.cd > 0));
    // effets à afficher une fois
    const seen = root._seen;
    if (s.ev && s.ev.n !== seen.ev) { seen.ev = s.ev.n; root._fx.push(Object.assign({ at: performance.now() }, s.ev)); }
    if (s.torn && s.torn.n !== seen.torn) { seen.torn = s.torn.n; root._fx.push({ k: 'torn', x: s.torn.x, y: s.torn.y, at: performance.now() }); }
    if (s.att && s.att.n !== seen.att) {
      seen.att = s.att.n;
      const from = s.players[s.att.from], me = humans.filter(i => s.att.to.includes(i));
      if (me.length || !humans.length) {
        root._att.textContent = { smoke: '💨 Fumée de ' + from.name + ' !', banana: '🍌 ' + from.name + ' : ton prochain saut part de travers !', star: '⭐ ' + from.name + ' lance un grand shuriken !' }[s.att.t];
        root._att.classList.remove('hidden'); clearTimeout(root._attT); root._attT = setTimeout(() => root._att.classList.add('hidden'), 2200);
        if (me.length) vibrate(120);
      }
    }
    // fumée : seulement sur l'écran de celui qui la subit (seul humain sur ce téléphone)
    const smoked = humans.length === 1 && s.ninjas[humans[0]].smoke > s.t;
    root._smoke.classList.toggle('hidden', !smoked);
  }

  function drawFrame(root, cv, ctx, mid, humans) {
    const st = root._s, live = st.cd === 0 && !st.over;
    const dt = live ? Math.min(0.1, (performance.now() - root._t) / 1000) : 0;
    const box = mid.getBoundingClientRect();
    const Wc = 600, Hc = Math.round(U.clamp(600 * box.height / Math.max(1, box.width), 600, 1400));
    if (cv.width !== Wc || cv.height !== Hc) { cv.width = Wc; cv.height = Hc; }
    // échelle : toute la largeur, sans montrer plus haut que la zone d'apparition
    const sc = Math.max(Wc / W, Hc / (VH + 2)), offX = (Wc - W * sc) / 2;
    const viewH = Hc / sc, cam = st.cam + st.v * dt;
    const X = (x) => offX + x * sc, Y = (y) => Hc - (y - cam) * sc;
    const T = performance.now() / 1000;
    const band = Math.floor(cam / BAND), th = THEMES[band % THEMES.length], p = PAL[th];
    // ciel (fondu entre deux décors)
    const nextTh = THEMES[(band + 1) % THEMES.length], mix = U.clamp(((cam % BAND) - (BAND - 260)) / 260, 0, 1);
    const sky = (pp) => { const g = ctx.createLinearGradient(0, 0, 0, Hc); g.addColorStop(0, pp.sky[0]); g.addColorStop(1, pp.sky[1]); return g; };
    ctx.globalAlpha = 1; ctx.fillStyle = sky(p); ctx.fillRect(0, 0, Wc, Hc);
    if (mix > 0) { ctx.globalAlpha = mix; ctx.fillStyle = sky(PAL[nextTh]); ctx.fillRect(0, 0, Wc, Hc); ctx.globalAlpha = 1; }
    drawBackdrop(ctx, th, p, cam, Wc, Hc, sc, T);
    // murs
    const wallTex = (side) => {
      const x0 = side ? X(W - WT) : X(0) - 40, w = WT * sc + 40;
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, w, Hc); ctx.clip();
      ctx.fillStyle = p.wall; ctx.fillRect(x0, 0, w, Hc);
      const bh = 6 * sc, o = ((cam * sc) % (bh * 2) + bh * 2) % (bh * 2);
      ctx.fillStyle = p.wall2;
      for (let yy = Hc + o - bh * 2; yy > -bh * 2; yy -= bh) {
        const row = Math.round((Hc + o - yy) / bh);
        for (let xx = x0 + (row % 2 ? 0 : bh * 0.9); xx < x0 + w; xx += bh * 1.8) ctx.fillRect(xx + 2, yy + 2, bh * 1.8 - 4, bh - 4);
      }
      ctx.restore();
      ctx.fillStyle = '#00000030'; ctx.fillRect(side ? X(W - WT) : X(WT) - 6, 0, 6, Hc);
      ctx.fillStyle = '#ffffff22'; ctx.fillRect(side ? X(W - WT) : X(WT) - 3, 0, 3, Hc);
    };
    wallTex(0); wallTex(1);
    const ks = chunksNear(st, cam - 15, cam + viewH + 10);
    // pièges
    ks.forEach(([, P]) => P.hz.forEach(hz => drawHazard(ctx, hz, st.t + dt, X, Y, sc, T, p)));
    // pièces et bonus
    ks.forEach(([k, P]) => {
      P.coins.forEach((c, j) => {
        if (st.gone['c' + Math.floor(c.y / CHK) + ':' + j + ':' + c.x]) return;
        const x = X(c.x), y = Y(c.y), r = 2.2 * sc, sq = Math.abs(Math.cos(T * 3 + j));
        ctx.fillStyle = '#b8860b'; ctx.beginPath(); ctx.ellipse(x, y, r * sq + 1, r, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, r * sq - 2), r - 2, 0, 0, 7); ctx.fill();
      });
      P.items.forEach((it, j) => {
        if (st.gone['i' + Math.floor(it.y / CHK) + ':' + j]) return;
        const x = X(it.x), y = Y(it.y) + Math.sin(T * 3 + j) * 4, r = 4.6 * sc;
        ctx.fillStyle = '#ffffffcc'; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
        ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 3; ctx.stroke();
        emo(ctx, ICON[it.t], x, y + 1, r * 1.3);
      });
      void k;
    });
    // ennemis
    st.mobs.forEach(m => {
      const x = X(m.x + m.vx * dt), y = Y(m.y + m.vy * dt);
      if (m.k === 'shuri') {
        const r = m.w / 2 * sc * 1.3;
        ctx.save(); ctx.translate(x, y); ctx.rotate(T * 14);
        ctx.fillStyle = m.big ? '#ffd60a' : '#adb5bd'; ctx.strokeStyle = '#212529'; ctx.lineWidth = 2;
        ctx.beginPath(); for (let a = 0; a < 8; a++) { const rr = a % 2 ? r * 0.35 : r; ctx.lineTo(Math.cos(a * Math.PI / 4) * rr, Math.sin(a * Math.PI / 4) * rr); } ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, 7); ctx.fill();
        ctx.restore();
      } else {
        ctx.save(); ctx.translate(x, y);
        if (m.k === 'bird' && m.vx < 0) ctx.scale(-1, 1);
        if (m.k === 'sq') ctx.rotate(m.side ? -Math.PI / 2 : Math.PI / 2);
        emo(ctx, { bird: '🐦', sq: '🐿️', pot: '🪴' }[m.k], 0, 0, (m.k === 'pot' ? 6 : 7) * sc);
        ctx.restore();
      }
    });
    // ninjas
    st.ninjas.forEach((n, i) => {
      if (!n.alive) return;
      const pl = st.players[i];
      let x = n.x, h = n.h + (live && n.stun <= st.t ? st.v * dt : 0);
      if (n.air >= 0 && live) {
        const a2 = Math.min(1, n.air + dt / n.jt), e = (1 - Math.cos(Math.PI * a2)) / 2;
        x = (n.from ? XR : XL) + ((n.to ? XR : XL) - (n.from ? XR : XL)) * e + (n.wob ? Math.sin(a2 * 14) * 5 : 0);
      }
      const yS = Y(h + NH / 2), xS = X(x);
      // fumée autour des ninjas touchés (visible par tous)
      if (n.smoke > st.t) { for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(200,200,210,0.55)'; ctx.beginPath(); ctx.arc(xS + Math.sin(T * 2 + k) * 14, yS - 10 * sc + Math.cos(T * 1.7 + k * 2) * 10, 9 * sc, 0, 7); ctx.fill(); } }
      if (n.dash > st.t) { ctx.fillStyle = 'rgba(255,159,28,0.5)'; for (let k = 1; k < 6; k++) { ctx.beginPath(); ctx.arc(xS, yS + k * 3 * sc, (5 - k * 0.7) * sc, 0, 7); ctx.fill(); } }
      drawNinja(ctx, xS, yS, sc, pl.color, n, T, st);
      if (n.shield || n.inv > st.t) { ctx.strokeStyle = n.shield ? 'rgba(76,201,240,0.9)' : 'rgba(255,255,255,' + (0.5 + 0.5 * Math.sin(T * 20)) + ')'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(xS, yS, 7 * sc, 0, 7); ctx.stroke(); }
      if (n.magnet > st.t) { ctx.strokeStyle = 'rgba(255,77,109,0.5)'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(xS, yS, (12 + Math.sin(T * 6) * 2) * sc, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      if (n.banana) emo(ctx, '🍌', xS + 6 * sc, yS - 7 * sc, 4 * sc);
      if (humans.includes(i) && humans.length > 1) { ctx.fillStyle = pl.color; ctx.font = 'bold ' + (3.2 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(pl.avatar, xS, yS - 8.5 * sc); }
    });
    // ninjas qui tombent
    st.ninjas.forEach((n, i) => {
      if (n.alive || !n.fx) return;
      const k = st.t + dt - n.fx.t; if (k > 1.6) return;
      const xS = X(n.fx.x + (n.fx.x < 50 ? 1 : -1) * k * 20), yS = Y(n.fx.h + NH / 2 - k * k * 90 + k * 20);
      ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k / 1.6); ctx.translate(xS, yS); ctx.rotate(k * 8); drawNinja(ctx, 0, 0, sc, st.players[i].color, { air: 0, side: 0, from: 0, to: 1 }, T, st, true); ctx.restore();
    });
    // effets
    const now = performance.now();
    root._fx = root._fx.filter(f => now - f.at < 900);
    root._fx.forEach(f => {
      const k = (now - f.at) / 900, x = X(f.x), y = Y(f.y);
      ctx.globalAlpha = 1 - k;
      if (f.k === 'slice') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 6 * sc * (0.5 + k), -0.8, 1.2); ctx.stroke(); for (let a = 0; a < 6; a++) { ctx.fillStyle = '#ffd60a'; ctx.beginPath(); ctx.arc(x + Math.cos(a) * 12 * sc * k, y + Math.sin(a) * 12 * sc * k, 3, 0, 7); ctx.fill(); } }
      else if (f.k === 'kick') { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#e63946'; ctx.lineWidth = 3; ctx.font = 'bold ' + (5 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.strokeText('PAF !', x, y - k * 30); ctx.fillText('PAF !', x, y - k * 30); }
      else if (f.k === 'clash') { ctx.fillStyle = '#ffd60a'; for (let a = 0; a < 8; a++) { ctx.beginPath(); ctx.arc(x + Math.cos(a * 0.78) * 14 * sc * k, y + Math.sin(a * 0.78) * 14 * sc * k, 4, 0, 7); ctx.fill(); } }
      else if (f.k === 'torn') { ctx.strokeStyle = '#4cc9f0'; ctx.lineWidth = 5; for (let r = 0; r < 3; r++) { ctx.beginPath(); ctx.arc(x, y, (10 + r * 12 + k * 60) * sc / 2, T * 8 + r, T * 8 + r + 4); ctx.stroke(); } }
      else if (f.k === 'item' || f.k === 'shield') { ctx.font = 'bold ' + (4.2 * sc) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 3; const t = f.k === 'shield' ? '🛡️ Protégé !' : { shield: '🛡️ Bouclier', magnet: '🧲 Aimant', slow: '⏳ Ralenti', smoke: '💨 Fumée !', banana: '🍌 Banane !', star: '⭐ Shuriken !' }[f.t]; ctx.strokeText(t, x, y - 10 * sc - k * 30); ctx.fillText(t, x, y - 10 * sc - k * 30); }
      ctx.globalAlpha = 1;
    });
    if (st.slowUntil > st.t) { ctx.fillStyle = 'rgba(120,180,255,0.12)'; ctx.fillRect(0, 0, Wc, Hc); }
    // hauteur
    const lead = Math.max(...st.ninjas.map(n => n.best));
    ctx.fillStyle = '#00000066'; ctx.fillRect(Wc - 150, 12, 138, 44);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 28px sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(lead + ' m', Wc - 22, 35);
    // nouveau décor
    if ((cam % BAND) < 140 && cam > BAND / 2) { ctx.globalAlpha = 1 - (cam % BAND) / 140; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#000'; ctx.lineWidth = 5; ctx.font = 'bold 46px sans-serif'; ctx.textAlign = 'center'; ctx.strokeText(THEME_NAME[th], Wc / 2, Hc * 0.3); ctx.fillText(THEME_NAME[th], Wc / 2, Hc * 0.3); ctx.globalAlpha = 1; }
  }

  function drawBackdrop(ctx, th, p, cam, Wc, Hc, sc, T) {
    // deux plans en parallaxe, dessinés par motifs répétés
    const layer = (speed, color, kind, seedK) => {
      const span = 140 * sc, o = (cam * speed * sc) % span;
      for (let k = -1; k < Hc / span + 2; k++) {
        const idx = Math.floor((cam * speed * sc) / span) - k + 1000 * seedK, yb = Hc + o - k * span;
        const r1 = hash(idx), r2 = hash(idx + 77);
        ctx.fillStyle = color;
        if (kind === 'city') {
          for (let b = 0; b < 3; b++) { const bx = (r1 * 0.7 + b * 0.33) % 1 * Wc, bw = 50 + hash(idx + b) * 60, bh = span * (0.5 + hash(idx * 3 + b) * 0.6); ctx.fillRect(bx, yb - bh, bw, bh); ctx.fillStyle = 'rgba(255,214,10,0.35)'; for (let wy = yb - bh + 10; wy < yb - 10; wy += 18) for (let wx = bx + 8; wx < bx + bw - 8; wx += 16) if (hash(wx * 7 + wy) < 0.4) ctx.fillRect(wx, wy, 7, 9); ctx.fillStyle = color; }
        } else if (kind === 'bamboo') {
          for (let b = 0; b < 4; b++) { const bx = ((r1 + b * 0.27) % 1) * Wc; ctx.fillRect(bx, yb - span, 12, span + 2); ctx.fillStyle = 'rgba(0,0,0,0.15)'; for (let yy = yb - span; yy < yb; yy += 36) ctx.fillRect(bx - 1, yy, 14, 4); ctx.fillStyle = color; }
        } else if (kind === 'castle') {
          const bx = r1 * (Wc - 160), by = yb - span * 0.4;
          ctx.fillRect(bx + 30, by, 100, span * 0.4); ctx.beginPath(); ctx.moveTo(bx, by + 10); ctx.lineTo(bx + 80, by - 40); ctx.lineTo(bx + 160, by + 10); ctx.fill();
          ctx.beginPath(); ctx.arc(r2 * Wc, yb - span * 0.8, 3, 0, 7); ctx.fill();
        } else {
          for (let b = 0; b < 2; b++) { const bx = ((r1 + b * 0.5) % 1) * Wc, by = yb - span * hash(idx + b * 9); for (let c = 0; c < 4; c++) { ctx.beginPath(); ctx.arc(bx + c * 26, by + Math.sin(c) * 8, 22 + c % 2 * 8, 0, 7); ctx.fill(); } }
        }
      }
    };
    const kind = { ville: 'city', bambous: 'bamboo', chateau: 'castle', nuages: 'cloud' }[th];
    if (th === 'ville') { ctx.fillStyle = 'rgba(255,255,255,0.7)'; for (let k = 0; k < 40; k++) { const x = hash(k) * Wc, y = ((hash(k + 99) * Hc + cam * 0.05 * sc) % Hc); ctx.fillRect(x, y, 2, 2); } ctx.fillStyle = '#fdf0c4'; ctx.beginPath(); ctx.arc(Wc * 0.72, Hc * 0.18, 34, 0, 7); ctx.fill(); }
    if (th === 'chateau') { ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.beginPath(); ctx.arc(Wc * 0.3, Hc * 0.25, 60, 0, 7); ctx.fill(); }
    layer(0.12, p.far, kind, 1);
    layer(0.3, p.near, kind, 2);
  }

  function drawHazard(ctx, hz, t, X, Y, sc, T, p) {
    const x = hz.side ? W - WT - hz.w : WT, top = Y(hz.y + hz.h), bot = Y(hz.y), xs = X(x), ws = hz.w * sc, hs = bot - top;
    if (bot < -40 || top > ctx.canvas.height + 40) return;
    if (hz.k === 'ledge') {
      // balcon avec petit toit
      ctx.fillStyle = '#00000030'; ctx.fillRect(xs + (hz.side ? -4 : 4), top + 6, ws, hs);
      ctx.fillStyle = '#8d5524'; ctx.fillRect(xs, top + hs * 0.35, ws, hs * 0.65);
      ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.moveTo(xs - (hz.side ? 6 : 0), top + hs * 0.4); ctx.lineTo(xs + ws / 2, top); ctx.lineTo(xs + ws + (hz.side ? 0 : 6), top + hs * 0.4); ctx.fill();
      ctx.strokeStyle = '#5a3414'; ctx.lineWidth = 2; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(xs + ws * k / 4, top + hs * 0.45); ctx.lineTo(xs + ws * k / 4, bot); ctx.stroke(); }
    } else if (hz.k === 'spike') {
      ctx.fillStyle = '#495057'; ctx.fillRect(hz.side ? xs + ws - 6 : xs, top, 6, hs);
      ctx.fillStyle = '#dee2e6'; ctx.strokeStyle = '#343a40'; ctx.lineWidth = 1.5;
      for (let yy = top; yy < bot - 2; yy += 3.6 * sc) { ctx.beginPath(); const bx = hz.side ? xs + ws : xs; ctx.moveTo(bx, yy); ctx.lineTo(bx + (hz.side ? -ws : ws) * 1.1, yy + 1.8 * sc); ctx.lineTo(bx, yy + 3.6 * sc); ctx.fill(); ctx.stroke(); }
    } else if (hz.k === 'win') {
      const open = winOpen(hz, t);
      ctx.fillStyle = '#3a2a1a'; ctx.fillRect(hz.side ? X(W - WT) - 2 : X(WT) - ws * 0.1, top, ws * 0.1 + 2, hs);
      ctx.fillStyle = open ? '#ffd166' : '#6f4518';
      if (open) { ctx.fillRect(xs, top, ws, hs); ctx.fillStyle = '#6f4518'; ctx.fillRect(xs, top, ws, 4); ctx.fillRect(xs, bot - 4, ws, 4); emo(ctx, '😠', xs + ws / 2, top + hs / 2, hs * 0.6); }
      else { const wx = hz.side ? X(W - WT) - 10 : X(WT); ctx.fillRect(wx, top, 10, hs); ctx.fillStyle = '#ffd16644'; ctx.fillRect(wx + 3, top + 4, 4, hs - 8); }
      // avertissement juste avant l'ouverture
      const ph = ((t + hz.off) % hz.per) / hz.per;
      if (!open && ph > 0.85) emo(ctx, '❗', hz.side ? X(W - WT) - 18 : X(WT) + 18, top + hs / 2, 18);
    } else if (hz.k === 'laser') {
      const on = laserOn(hz, t), ph = ((t + hz.off) % hz.per) / hz.per;
      const ex = hz.side ? X(W - WT) : X(WT), y = (top + bot) / 2;
      ctx.fillStyle = '#343a40'; ctx.fillRect(hz.side ? ex - 10 : ex, y - 9, 10, 18);
      if (on) { ctx.strokeStyle = 'rgba(255,0,84,0.45)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(ex, y); ctx.lineTo(ex + (hz.side ? -ws : ws), y); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
      else if (ph > 0.85) { ctx.strokeStyle = 'rgba(255,0,84,0.35)'; ctx.setLineDash([6, 8]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ex, y); ctx.lineTo(ex + (hz.side ? -ws : ws), y); ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = on ? '#ff0054' : '#6c757d'; ctx.beginPath(); ctx.arc(hz.side ? ex - 5 : ex + 5, y, 4, 0, 7); ctx.fill();
    } else if (hz.k === 'shooter') {
      ctx.fillStyle = '#5a3414'; ctx.fillRect(xs, bot - 6, ws, 6);
      ctx.save(); ctx.translate(xs + ws / 2, top + hs / 2 - 2); if (hz.side) ctx.scale(-1, 1); emo(ctx, '🥷', 0, 0, hs * 1.05); ctx.restore();
    } else if (hz.k === 'oil') {
      const ex = hz.side ? X(W - WT) - 7 : X(WT);
      const g = ctx.createLinearGradient(ex, 0, ex + 7, 0); g.addColorStop(0, '#111'); g.addColorStop(0.5, '#3a3a4a'); g.addColorStop(1, '#111');
      ctx.fillStyle = g; ctx.fillRect(ex, top, 7, hs);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 3; k++) ctx.fillRect(ex + 2, top + ((T * 40 + k * 40) % Math.max(1, hs)), 2, 10);
    }
    void p;
  }

  function drawNinja(ctx, x, y, sc, color, n, T, st, falling) {
    const u = sc * 1.9 * 0.5;              // dessiné plus grand que la zone de collision
    const flying = n.air >= 0, wing = st && n.wings > st.t;
    ctx.save(); ctx.translate(x, y);
    if (flying && !falling && !wing) {
      // saut : roulé en boule qui tourne
      const dir = n.to ? 1 : -1, a = Math.min(1, n.air);
      ctx.rotate(dir * a * Math.PI * 2);
      ctx.fillStyle = '#1d1d24'; ctx.beginPath(); ctx.arc(0, 0, 5.2 * u, 0, 7); ctx.fill();
      ctx.fillStyle = color; ctx.fillRect(-5.2 * u, -1 * u, 10.4 * u, 2 * u);
      ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.ellipse(1.8 * u, -2.4 * u, 2.6 * u, 1.3 * u, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(1 * u, -2.5 * u, 0.8 * u, 0, 7); ctx.arc(2.8 * u, -2.5 * u, 0.8 * u, 0, 7); ctx.fill();
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(1.3 * u, -2.5 * u, 0.4 * u, 0, 7); ctx.arc(3.1 * u, -2.5 * u, 0.4 * u, 0, 7); ctx.fill();
      // éclair du sabre
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.arc(0, 0, 7.5 * u, -0.6, 0.9); ctx.stroke();
      ctx.restore(); return;
    }
    if (!falling && !wing) ctx.scale(n.side ? -1 : 1, 1);   // collé au mur (le mur est à gauche du dessin)
    const t = T * 10;
    // bandeau qui flotte
    ctx.strokeStyle = color; ctx.lineWidth = 1.1 * u; ctx.lineCap = 'round';
    [0, 1].forEach(k => {
      ctx.beginPath(); ctx.moveTo(-2.5 * u, -5.6 * u);
      for (let j = 1; j <= 4; j++) ctx.lineTo(-2.5 * u - j * 1.4 * u, -5.6 * u + j * (0.9 + k * 0.6) * u + Math.sin(t + j + k) * 0.6 * u);
      ctx.stroke();
    });
    if (wing) { ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.strokeStyle = '#adb5bd'; ctx.lineWidth = 0.4 * u; [-1, 1].forEach(sd => { ctx.beginPath(); ctx.ellipse(sd * 5 * u, -1 * u, 4.2 * u, (1.8 + Math.sin(T * 18) * 1.2) * u, sd * 0.5, 0, 7); ctx.fill(); ctx.stroke(); }); }
    // jambes et bras contre le mur
    ctx.fillStyle = '#1d1d24';
    ctx.beginPath(); ctx.ellipse(-2.6 * u, 4.4 * u, 1.7 * u, 1 * u, 0.3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2.4 * u, 1.6 * u + Math.sin(t) * 0.4 * u, 1.5 * u, 0.9 * u, -0.3, 0, 7); ctx.fill();
    // corps
    ctx.beginPath(); ctx.ellipse(0, 2.2 * u, 3 * u, 3.4 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(-3 * u, 2.2 * u, 6 * u, 1.1 * u);
    // sabre dans le dos
    ctx.strokeStyle = '#ced4da'; ctx.lineWidth = 0.8 * u; ctx.beginPath(); ctx.moveTo(-2 * u, 5 * u); ctx.lineTo(3.4 * u, -4 * u); ctx.stroke();
    ctx.strokeStyle = '#6f4518'; ctx.lineWidth = 1.1 * u; ctx.beginPath(); ctx.moveTo(-2 * u, 5 * u); ctx.lineTo(-1 * u, 3.3 * u); ctx.stroke();
    // tête (grosse, style chibi)
    ctx.fillStyle = '#1d1d24'; ctx.beginPath(); ctx.arc(0.4 * u, -3.4 * u, 3.6 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.ellipse(1.4 * u, -3.4 * u, 2.6 * u, 1.35 * u, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0.6 * u, -3.5 * u, 0.85 * u, 0, 7); ctx.arc(2.5 * u, -3.5 * u, 0.85 * u, 0, 7); ctx.fill();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(0.9 * u, -3.4 * u, 0.42 * u, 0, 7); ctx.arc(2.8 * u, -3.4 * u, 0.42 * u, 0, 7); ctx.fill();
    ctx.fillStyle = color; ctx.fillRect(-3.1 * u, -6.1 * u, 7 * u, 1.2 * u);
    ctx.restore();
  }

  if (typeof window !== 'undefined') window.__NINJA = { chunk, speedAt, BOT };
})();
