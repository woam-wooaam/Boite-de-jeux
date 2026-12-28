/* Musique des plateaux de La Course aux étoiles : airs originaux, joués note à note par l'appli (aucun fichier).
   Un seul appareil la joue : la télé si elle est là, sinon le téléphone de l'hôte ; en ligne, chacun est chez soi. */
'use strict';
const Musique = (function () {
  const _ = null;
  // accords : demi-tons au-dessus du do
  const C = [0, 4, 7], Dm = [2, 5, 9], D = [2, 6, 9], Em = [4, 7, 11], E = [4, 8, 11], F = [5, 9, 12], G = [7, 11, 14], Gm = [7, 10, 14], Am = [9, 12, 16], Bb = [10, 14, 17], Bm = [11, 14, 18], B = [11, 15, 18], C7 = [0, 4, 10], Cm = [0, 3, 7], Ab = [8, 12, 15];
  /* e : durée d'une croche (s) · n : croches par mesure · p : parties [mélodie [note, durée]…, accords par mesure]
     bas, acc, tam, cha : rythmes de la basse, des accords, du tambour et du shaker, une lettre par croche */
  const AIRS = {
    ile: { e: 0.2, n: 8, son: 'marimba', bas: 'x..x..x.', acc: '.x.x.x.x', tam: 'x..x..x.', cha: 'xxxxxxxx', p: [
      [[[4, 1], [7, 2], [4, 1], [9, 2], [7, 2], [5, 1], [9, 2], [5, 1], [12, 2], [9, 2], [7, 1], [11, 2], [7, 1], [14, 2], [11, 1], [7, 1], [12, 3], [7, 1], [4, 2], [_, 2], [4, 1], [7, 2], [4, 1], [9, 2], [7, 2], [9, 2], [12, 1], [9, 1], [7, 2], [4, 2], [5, 1], [9, 1], [7, 2], [5, 1], [4, 1], [2, 2], [0, 4], [_, 4]], [C, F, G, C, C, Am, G, C]],
      [[[9, 2], [12, 2], [14, 1], [12, 1], [9, 2], [7, 2], [12, 2], [7, 1], [4, 1], [7, 2], [11, 2], [14, 2], [11, 1], [7, 1], [5, 2], [4, 3], [7, 1], [12, 4], [9, 1], [9, 1], [12, 2], [9, 1], [5, 1], [9, 2], [7, 1], [7, 1], [12, 2], [7, 1], [4, 1], [0, 2], [2, 2], [6, 2], [9, 2], [6, 1], [2, 1], [7, 4], [_, 4]], [F, C, G, C, F, C, D, G]]] },
    neige: { e: 0.24, n: 6, son: 'boite', bas: 'x.....', acc: '..x.x.', tam: '......', cha: '..x.x.', p: [
      [[[11, 2], [14, 2], [19, 2], [18, 3], [14, 1], [9, 2], [11, 2], [16, 2], [19, 2], [16, 4], [12, 2], [11, 2], [14, 2], [19, 2], [21, 2], [18, 2], [14, 2], [12, 2], [16, 1], [14, 1], [9, 2], [7, 6]], [G, D, Em, C, G, D, D, G]],
      [[[19, 3], [18, 1], [16, 2], [14, 4], [11, 2], [12, 2], [16, 2], [19, 2], [14, 6], [12, 1], [16, 1], [21, 2], [19, 2], [18, 2], [14, 2], [9, 2], [11, 2], [14, 2], [11, 2], [9, 4], [_, 2]], [Em, Bm, C, G, Am, D, G, D]]] },
    bonbons: { e: 0.17, n: 8, son: 'pique', bas: 'x...x...', acc: '..x...x.', tam: 'x...x...', cha: '..x...x.', p: [
      [[[5, 1], [9, 1], [12, 1], [9, 1], [17, 2], [12, 2], [16, 1], [12, 1], [10, 1], [7, 1], [12, 2], [_, 2], [10, 1], [12, 1], [14, 1], [10, 1], [17, 2], [14, 2], [12, 1], [9, 1], [5, 1], [9, 1], [12, 4], [5, 1], [9, 1], [12, 1], [9, 1], [17, 2], [12, 2], [14, 1], [17, 1], [14, 1], [10, 1], [14, 2], [10, 2], [7, 1], [10, 1], [12, 1], [16, 1], [12, 1], [10, 1], [7, 2], [5, 2], [9, 2], [5, 4]], [F, C7, Bb, F, F, Bb, C7, F]],
      [[[14, 2], [17, 1], [14, 1], [21, 2], [17, 2], [16, 2], [12, 1], [16, 1], [19, 4], [14, 1], [10, 1], [14, 1], [17, 1], [22, 2], [17, 2], [21, 3], [17, 1], [12, 4], [10, 1], [14, 1], [19, 2], [17, 1], [14, 1], [10, 2], [9, 1], [12, 1], [17, 2], [12, 1], [9, 1], [5, 2], [7, 2], [10, 2], [12, 2], [16, 2], [17, 4], [_, 4]], [Dm, C, Bb, F, Gm, F, C7, F]]] },
    espace: { e: 0.26, n: 8, son: 'nappe', bas: 'x...x...', acc: 'arpege', tam: '........', cha: '....x...', p: [
      [[[9, 3], [12, 3], [16, 2], [17, 4], [16, 2], [12, 2], [7, 3], [12, 3], [16, 2], [14, 6], [11, 2], [16, 3], [14, 3], [12, 2], [9, 4], [12, 2], [17, 2], [14, 2], [11, 2], [7, 2], [11, 2], [9, 8]], [Am, F, C, G, Am, F, G, Am]],
      [[[17, 3], [14, 3], [9, 2], [16, 4], [12, 4], [12, 2], [17, 2], [21, 4], [19, 4], [16, 4], [17, 2], [21, 2], [17, 2], [14, 2], [16, 6], [12, 2], [11, 3], [8, 3], [11, 2], [9, 8]], [Dm, Am, F, C, Dm, Am, E, Am]]] },
    mini: { e: 0.14, n: 8, son: 'pique', bas: 'x..xx.x.', acc: '..x...x.', tam: 'x...x...', cha: 'xxxxxxxx', p: [
      [[[4, 2], [7, 1], [9, 1], [11, 2], [9, 1], [7, 1], [4, 2], [_, 1], [7, 1], [9, 2], [7, 2], [2, 2], [6, 1], [9, 1], [14, 2], [9, 2], [0, 2], [4, 1], [7, 1], [12, 2], [11, 2], [4, 2], [7, 1], [9, 1], [11, 2], [9, 1], [7, 1], [11, 1], [9, 1], [7, 1], [9, 1], [11, 2], [14, 2], [12, 2], [11, 2], [9, 2], [7, 2], [6, 2], [9, 2], [11, 4]], [Em, Em, D, C, Em, Em, C, B]]] },
    suspense: { e: 0.19, n: 8, son: 'nappe', bas: 'x.x.x.x.', acc: '........', tam: 'xxxxxxxx', cha: '........', p: [
      [[[12, 6], [_, 2], [15, 6], [_, 2], [12, 6], [_, 2], [11, 8]], [Cm, Ab, Cm, G]]] },
    fete: { e: 0.17, n: 8, son: 'cuivre', bas: 'x...x...', acc: '..x...x.', tam: 'x.xxx.x.', cha: 'xxxxxxxx', p: [
      [[[0, 2], [4, 1], [7, 1], [12, 4], [9, 2], [12, 1], [9, 1], [17, 4], [14, 2], [11, 1], [14, 1], [19, 4], [16, 2], [14, 2], [12, 4], [16, 1], [17, 1], [19, 2], [16, 2], [12, 2], [17, 2], [14, 2], [9, 2], [12, 2], [14, 1], [16, 1], [17, 2], [14, 2], [11, 2], [12, 6], [_, 2]], [C, F, G, C, C, F, G, C]]] },
  };
  Object.values(AIRS).forEach(a => { a.q = a.p.map(([m, ac]) => { const r = Array(ac.length * a.n).fill(null); let i = 0; m.forEach(([n, d]) => { if (n != null) r[i] = [n, d]; i += d; }); return [r, ac]; }); });
  const hz = n => 261.63 * Math.pow(2, n / 12);
  let el = null, want = null, tm = 0, out = null, air = null, step = 0, next = 0, buf = null;

  function note(t, f, d, type, vol, o) {
    o = o || {}; const c = Sfx.ctx, g = c.createGain(), a = c.createOscillator(); a.type = type; a.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + (o.att || 0.008)); if (o.tenu) g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let into = g; if (o.cut) { into = c.createBiquadFilter(); into.type = 'lowpass'; into.frequency.value = o.cut; into.connect(g); }
    a.connect(into); a.start(t); a.stop(t + d + 0.02); if (o.duo) { const b = c.createOscillator(); b.type = type; b.frequency.value = f; b.detune.value = o.duo; b.connect(into); b.start(t); b.stop(t + d + 0.02); } g.connect(out);
  }
  const SON = {
    marimba: (t, n, d) => { note(t, hz(n + 12), 0.32, 'sine', 0.13); note(t, hz(n + 24), 0.09, 'triangle', 0.035); },
    boite: (t, n, d) => { note(t, hz(n + 12), 0.9, 'sine', 0.075); note(t, hz(n + 31), 0.25, 'sine', 0.014); },
    pique: (t, n, d) => note(t, hz(n), Math.min(0.2, d), 'square', 0.036, { cut: 2600 }),
    nappe: (t, n, d) => note(t, hz(n), d * 1.15, 'triangle', 0.075, { att: 0.09, tenu: 1, duo: 9 }),
    cuivre: (t, n, d) => note(t, hz(n), d * 0.95, 'sawtooth', 0.045, { att: 0.02, tenu: 1, cut: 2200, duo: 8 }),
  };
  function hit(t, d, type, f, vol) { const c = Sfx.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = buf; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); n.connect(b); b.connect(g); g.connect(out); n.start(t, Math.random() * 0.7); n.stop(t + d + 0.02); }
  function play(a, i, t, e) {
    const L = a.q.reduce((x, p) => x + p[0].length, 0) * (a.q.length > 1 ? 1 : 1); let k = i % L, p = 0; while (k >= a.q[p][0].length) { k -= a.q[p][0].length; p++; }
    const [mel, ch] = a.q[p], b = k % a.n, h = ch[Math.floor(k / a.n)], q = mel[k];
    if (q) SON[a.son](t, q[0], q[1] * e);
    if (a.bas[b] === 'x') note(t, hz((b >= a.n / 2 && a.son !== 'nappe' ? h[2] - 12 : h[0]) - 24 + (h[0] < 5 ? 12 : 0) - (b >= a.n / 2 && h[0] < 5 ? 12 : 0)), Math.min(0.5, e * 2.6), 'triangle', 0.12);
    if (a.acc === 'arpege') note(t, hz(h[[0, 1, 2, 1][b % 4]] + 12), 0.45, 'sine', 0.028); else if (a.acc[b] === 'x') h.forEach(n => note(t, hz(n), e * 0.8, 'triangle', 0.022));
    if (a.tam[b] === 'x') hit(t, 0.1, 'lowpass', b ? 230 : 170, a === AIRS.suspense ? 0.16 : 0.42); if (a.cha[b] === 'x') hit(t, 0.035, 'highpass', 6500, b % 2 ? 0.014 : 0.026);
  }
  function hush() { if (out && Sfx.ctx) { const o = out; out = null; o.gain.cancelScheduledValues(0); o.gain.setTargetAtTime(0.0001, Sfx.ctx.currentTime, 0.1); setTimeout(() => o.disconnect(), 700); } air = null; next = 0; }
  function tick() {
    if (!el || !el.isConnected) return stop();
    let w = null; try { w = document.hidden || !Store.get('sound', true) ? null : want(); } catch (e) { }
    if (!w || !AIRS[w.air]) return hush();
    if (!Sfx.ensure() || Sfx.ctx.state !== 'running') return;   // il faut un premier toucher
    const c = Sfx.ctx, now = c.currentTime;
    if (!buf) { buf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (air !== w.air) { hush(); air = w.air; step = 0; out = c.createGain(); out.gain.value = 0.0001; out.connect(c.destination); next = now + 0.15; }
    out.gain.setTargetAtTime(w.vol || 0.7, now, 0.25); const a = AIRS[air], e = a.e / (w.vite || 1); if (next < now - 0.5) next = now + 0.05;
    while (next < now + 0.32) { play(a, step++, next, e); next += e; }
  }
  function stop() { clearInterval(tm); tm = 0; el = null; hush(); }
  // fn() → { air, vite, vol } ou null ; la musique s'arrête quand l'écran `screen` disparaît
  function start(screen, fn) { want = fn; if (el === screen && tm) return; stop(); el = screen; want = fn; tm = setInterval(tick, 80); }
  return { start, stop, AIRS, get air() { return air; }, get out() { return out; } };
})();
