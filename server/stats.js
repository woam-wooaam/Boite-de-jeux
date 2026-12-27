/* La Boîte à Jeux — comptage des joueurs.
   Chaque appli envoie, par jour : un numéro tiré au hasard, le nombre de parties, le nombre de personnes autour du
   téléphone et les jeux lancés. Ni nom, ni adresse IP, ni position ne sont enregistrés ; du numéro, seule l'empreinte est gardée.
   Page : GET /stats?cle=…  (la clé est créée au premier lancement et affichée dans les journaux). */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const MAX_BODY = 16 * 1024, MAX_DEV = 20000, MAX_GAMES = 120, LATE = 45, PER_MIN = 30;
const DAY = 864e5;
const pad = (n) => String(n).padStart(2, '0');
const dayOf = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const plus = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d) => plus(d, -((d.getDay() + 6) % 7));
const int = (v, a, b) => Math.max(a, Math.min(b, Math.floor(+v) || 0));

// noms affichés : lus dans les fichiers des jeux servis par le relais
function gameNames(www) {
  const N = Object.create(null); if (!www) return N;
  try {
    const dir = path.join(www, 'js', 'games');
    fs.readdirSync(dir).filter(f => f.endsWith('.js')).forEach(f => {
      const id = f.slice(0, -3), src = fs.readFileSync(path.join(dir, f), 'utf8'), at = src.indexOf("id: '" + id + "'");
      const nm = at >= 0 && /\bname: (?:'((?:[^'\\]|\\.)*)'|"([^"]*)")/.exec(src.slice(at, at + 400));
      if (nm) N[id] = (nm[1] || nm[2]).replace(/\\(.)/g, '$1').replace(/&/g, 'et').replace(/[<>]/g, '');
    });
  } catch (e) { }
  return N;
}

module.exports = function makeStats(dir, www) {
  const NAMES = gameNames(www);
  const FILE = dir && path.join(dir, 'stats.json');
  // days : jour -> { d: { empreinte: [parties, personnes] }, g: { jeu: lancements } } ; years : bilans des années dont le détail est effacé
  let S = { v: 1, key: '', days: {}, years: {} }, timer = null, broken = false;
  if (FILE) {
    try { S = Object.assign(S, JSON.parse(fs.readFileSync(FILE, 'utf8'))); }
    catch (e) { if (e.code !== 'ENOENT') { broken = true; console.error('Statistiques illisibles, fichier laissé intact :', e.message); } }
  }
  function save() {
    timer = null; if (!FILE || broken) return;
    try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(FILE + '.tmp', JSON.stringify(S), { mode: 0o600 }); fs.renameSync(FILE + '.tmp', FILE); }
    catch (e) { console.error('Statistiques non enregistrées :', e.message); }
  }
  const saveSoon = () => { if (!timer) timer = setTimeout(save, 2000); };
  if (!S.key) { S.key = crypto.randomBytes(12).toString('hex'); save(); }

  // joueurs, téléphones et parties sur une période : un même téléphone n'y compte qu'une fois
  function sum(keep) {
    const dev = new Map(), g = {}; let games = 0;
    for (const k in S.days) {
      if (!keep(k)) continue;
      const D = S.days[k];
      for (const id in D.d) { games += D.d[id][0]; dev.set(id, Math.max(dev.get(id) || 1, D.d[id][1])); }
      for (const n in D.g) g[n] = (g[n] || 0) + D.g[n];
    }
    let people = 0; dev.forEach(h => { people += h; });
    return { people, phones: dev.size, games, g };
  }
  // le détail par téléphone est gardé pour l'année en cours et la précédente, ensuite seul le bilan annuel reste
  function purge(now) {
    const lim = String(now.getFullYear() - 1), old = new Set(Object.keys(S.days).map(k => k.slice(0, 4)).filter(y => y < lim));
    old.forEach(y => {
      const r = sum(k => k.startsWith(y)); S.years[y] = { people: r.people, phones: r.phones, games: r.games };
      Object.keys(S.days).forEach(k => { if (k.startsWith(y)) delete S.days[k]; });
    });
  }
  function add(o, now) {
    if (!o || typeof o.id !== 'string' || !/^[0-9a-f]{32}$/.test(o.id) || !o.days || typeof o.days !== 'object') return false;
    const id = crypto.createHash('sha256').update(o.id).digest('hex').slice(0, 20);
    let ok = false;
    Object.keys(o.days).slice(0, 60).forEach(k => {
      if (!/^20\d\d-\d\d-\d\d$/.test(k) || dayOf(parse(k)) !== k) return;
      const age = (now - parse(k)) / DAY; if (age > LATE || age < -1.6) return;
      const q = o.days[k], p = int(q && q.p, 0, 500); if (!p) return;
      const D = S.days[k] || (S.days[k] = { d: {}, g: {} }), old = D.d[id];
      if (!old && Object.keys(D.d).length >= MAX_DEV) return;
      D.d[id] = [Math.min(5000, (old ? old[0] : 0) + p), Math.max(old ? old[1] : 1, int(q.h, 1, 4))];
      Object.keys(q.g && typeof q.g === 'object' ? q.g : {}).slice(0, MAX_GAMES).forEach(n => {
        if (!/^[a-z][a-z0-9]{1,15}$/.test(n) || (!Object.prototype.hasOwnProperty.call(D.g, n) && Object.keys(D.g).length >= MAX_GAMES)) return;
        D.g[n] = (Object.prototype.hasOwnProperty.call(D.g, n) ? D.g[n] : 0) + int(q.g[n], 0, 500);
      });
      ok = true;
    });
    if (ok) { purge(now); saveSoon(); }
    return true;
  }
  function report(now) {
    const MO = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], JO = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
    const noon = parse(dayOf(now)), jour = [], semaine = [], mois = [], annee = [];
    const row = (label, r) => ({ label, people: r.people, phones: r.phones, games: r.games });
    for (let i = 13; i >= 0; i--) { const d = plus(noon, -i), k = dayOf(d); jour.push(row(JO[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()], sum(x => x === k))); }
    for (let i = 11; i >= 0; i--) { const a = plus(monday(noon), -7 * i), b = plus(a, 6), ka = dayOf(a), kb = dayOf(b); semaine.push(row(a.getDate() + ' ' + MO[a.getMonth()] + ' – ' + b.getDate() + ' ' + MO[b.getMonth()], sum(x => x >= ka && x <= kb))); }
    for (let i = 11; i >= 0; i--) { const a = new Date(noon.getFullYear(), noon.getMonth() - i, 1, 12), k = dayOf(a).slice(0, 7); mois.push(row(MO[a.getMonth()] + ' ' + a.getFullYear(), sum(x => x.startsWith(k)))); }
    const ys = new Set([String(noon.getFullYear()), ...Object.keys(S.years), ...Object.keys(S.days).map(k => k.slice(0, 4))]);
    [...ys].sort().forEach(y => { const f = S.years[y]; annee.push(row(y, f || sum(k => k.startsWith(y)))); });
    const from = dayOf(plus(noon, -29)), g = sum(k => k >= from).g;
    return { jour, semaine, mois, annee, jeux: Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([n, v]) => [NAMES[n] || n, v]) };
  }

  const hits = new Map(); let hitsAt = 0;   // anti-abus, en mémoire seulement
  function tooMany(req) {
    const t = Date.now(); if (t - hitsAt > 60000) { hits.clear(); hitsAt = t; }
    const ip = String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.socket.remoteAddress, n = (hits.get(ip) || 0) + 1;
    hits.set(ip, n); return n > PER_MIN;
  }
  const same = (a) => { const h = (x) => crypto.createHash('sha256').update(String(x)).digest(); return crypto.timingSafeEqual(h(a), h(S.key)); };
  // renvoie true si la requête est pour nous
  function handle(req, res, url) {
    if (url === '/compte') {
      const end = (c) => { res.writeHead(c, { 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(); };
      if (req.method !== 'POST') { end(405); return true; }
      if (tooMany(req)) { req.resume(); end(429); return true; }
      let body = '', big = false;
      req.setEncoding('utf8');
      req.on('data', c => { if (big) return; body += c; if (body.length > MAX_BODY) { big = true; body = ''; end(413); } });
      req.on('end', () => { if (big) return; let ok = false; try { ok = add(JSON.parse(body), new Date()); } catch (e) { } end(ok ? 204 : 400); });
      req.on('error', () => { });
      return true;
    }
    if (url === '/stats' || url === '/stats/') {
      const key = new URLSearchParams((req.url.split('?')[1] || '')).get('cle') || '';
      if (req.method !== 'GET' || tooMany(req) || !same(key)) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('Page introuvable\n'); return true; }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-robots-tag': 'noindex' });
      res.end(page(report(new Date()))); return true;
    }
    return false;
  }
  return { handle, add, report, save, key: () => S.key, names: NAMES, data: () => S };
};

function page(R) {
  const last = (k) => R[k][R[k].length - 1];
  const s = (n, w) => n + ' ' + w + (n > 1 ? 's' : '');
  const card = (k, t) => { const r = last(k); return `<button data-k="${k}"><span>${t}</span><b>${r.people}</b><small>${r.people > 1 ? 'joueurs' : 'joueur'}</small><small>${s(r.phones, 'téléphone')} · ${s(r.games, 'partie')}</small></button>`; };
  const maxG = Math.max(1, ...R.jeux.map(x => x[1]));
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Joueurs · La Boîte à Jeux</title><style>
*{box-sizing:border-box}body{margin:0;background:#1f1440;color:#fff;font:16px/1.4 system-ui,sans-serif}main{max-width:720px;margin:0 auto;padding:20px 14px 40px}h1{font-size:24px;margin:0 0 14px}h2{font-size:18px;margin:26px 0 10px}
.c{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}@media(max-width:600px){.c{grid-template-columns:1fr 1fr}}button{font:inherit;color:inherit;text-align:left;background:#33235f;border:2px solid transparent;border-radius:16px;padding:12px 14px;cursor:pointer}button.on{border-color:#ffbe0b}button span,button small{display:block;color:#c9bdf0;font-size:13px}button b{font-size:34px;line-height:1.1}
.r{display:grid;grid-template-columns:128px 1fr 44px;gap:10px;align-items:center;font-size:14px;padding:4px 0}.r i{display:block;height:16px;border-radius:0 4px 4px 0;background:#8f7bff;min-width:2px}.r em{font-style:normal;font-weight:700}.r.z i{background:#4a3a7c}.r small{grid-column:2/4;color:#c9bdf0;font-size:12px;margin-top:-4px}p{color:#c9bdf0;font-size:13px}</style></head><body><main>
<h1>Combien de joueurs ?</h1><div class="c">${card('jour', 'Aujourd’hui')}${card('semaine', 'Cette semaine')}${card('mois', 'Ce mois-ci')}${card('annee', 'Cette année')}</div>
<h2 id="t"></h2><div id="l"></div><h2>Jeux les plus lancés (30 jours)</h2>${R.jeux.length ? R.jeux.map(([n, v]) => `<div class="r"><span>${n}</span><i style="width:${Math.round(v / maxG * 100)}%"></i><em>${v}</em></div>`).join('') : '<p>Aucune partie comptée pour l’instant.</p>'}
<p>Joueurs = personnes autour de chaque téléphone (hors robots). Un téléphone ne compte qu’une fois par période. Une partie jouée sans internet est comptée à la connexion suivante.</p></main>
<script>const R=${JSON.stringify({ jour: R.jour, semaine: R.semaine, mois: R.mois, annee: R.annee })},T={jour:'Joueurs par jour',semaine:'Joueurs par semaine',mois:'Joueurs par mois',annee:'Joueurs par année'};
function show(k){document.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.k===k));t.textContent=T[k];const m=Math.max(1,...R[k].map(r=>r.people));l.innerHTML=R[k].slice().reverse().map(r=>'<div class="r'+(r.people?'':' z')+'"><span>'+r.label+'</span><i style="width:'+Math.round(r.people/m*100)+'%"></i><em>'+r.people+'</em>'+(r.people?'<small>'+r.phones+' tél. · '+r.games+' partie'+(r.games>1?'s':'')+'</small>':'')+'</div>').join('')}
const t=document.getElementById('t'),l=document.getElementById('l');document.querySelectorAll('button').forEach(b=>b.onclick=()=>show(b.dataset.k));show('jour')</script></body></html>`;
}
