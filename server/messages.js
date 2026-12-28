/* Messagerie entre amis : petits messages texte, gardés sur ce serveur.
   Une conversation garde 100 messages au plus, pendant 30 jours. Rien n'est écrit dans les journaux.
   conv = { n : dernier numéro, m : [{ i, f : auteur, x : texte, t : date }], r : { uid : lu jusqu'à }, c : { uid : effacé jusqu'à } } */
'use strict';
const fs = require('fs');
const path = require('path');
const MAX = 100, DAYS = 30, LEN = 300;

module.exports = function (dir) {
  const convs = new Map(), FILE = dir && path.join(dir, 'messages.json'), key = (a, b) => a < b ? a + '|' + b : b + '|' + a;
  if (FILE) try { Object.entries(JSON.parse(fs.readFileSync(FILE, 'utf8')).convs || {}).forEach(([k, c]) => convs.set(k, c)); } catch (e) { if (e.code !== 'ENOENT') console.error('Messages illisibles :', e.message); }
  let timer = null;
  function save() {
    if (!FILE || timer) return;
    timer = setTimeout(() => {
      timer = null; const tmp = FILE + '.tmp';
      try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(tmp, JSON.stringify({ v: 1, convs: Object.fromEntries(convs) }), { mode: 0o600 }); fs.renameSync(tmp, FILE); } catch (e) { console.error('Messages non enregistrés :', e.message); }
    }, 1500);
  }
  function purge() { const old = Date.now() - DAYS * 86400000; let ch = false; for (const [k, c] of convs) { const n = c.m.length; c.m = c.m.filter(m => m.t > old); if (c.m.length !== n) ch = true; if (!c.m.length) { convs.delete(k); ch = true; } } if (ch) save(); }
  purge(); setInterval(purge, 3600000).unref();

  // texte simple : pas de caractères de contrôle ni de marques invisibles qui retournent le texte, 4 lignes au plus
  const clean = s => typeof s !== 'string' ? '' : [...s.slice(0, LEN * 4).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').replace(/\n{2,}/g, '\n').split('\n').slice(0, 4).join('\n').trim()].slice(0, LEN).join('');
  const seenOf = (c, u) => Math.max(c.r[u] || 0, c.c[u] || 0);
  return {
    clean,
    add(from, to, x) {
      const k = key(from, to); let c = convs.get(k); if (!c) convs.set(k, c = { n: 0, m: [], r: {}, c: {} });
      const m = { i: ++c.n, f: from, x, t: Date.now() }; c.m.push(m); if (c.m.length > MAX) c.m.splice(0, c.m.length - MAX); c.r[from] = m.i; save(); return m;
    },
    list(me, other) { const c = convs.get(key(me, other)); return c ? c.m.filter(m => m.i > (c.c[me] || 0)) : []; },
    unread(me, other) { const c = convs.get(key(me, other)); if (!c) return 0; const r = seenOf(c, me); return c.m.filter(m => m.f !== me && m.i > r).length; },
    seen(me, other) { const c = convs.get(key(me, other)); if (c && seenOf(c, me) < c.n) { c.r[me] = c.n; save(); } },
    // chacun efface pour soi ; quand les deux l'ont fait, plus rien ne reste
    clear(me, other) { const k = key(me, other), c = convs.get(k); if (!c) return; c.c[me] = c.n; if ((c.c[other] || 0) >= c.n) convs.delete(k); save(); },
    drop(a, b) { if (convs.delete(key(a, b))) save(); },
  };
};
module.exports.LEN = LEN;
