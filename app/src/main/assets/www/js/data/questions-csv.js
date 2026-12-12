/* Lecture des fichiers de questions (dossier questions/ de l'appli), faciles à compléter dans un tableur :
   colonnes séparées par des points-virgules, une question par ligne, lignes vides ou commençant par # ignorées.

   questions/quiz.csv     (Le Grand Quiz)
     theme;niveau;question;bonne_reponse;mauvaise_1;mauvaise_2;mauvaise_3
     niveau : 1 = enfants, 2 = tout public, 3 = difficile

   questions/exagere.csv  (T'exagères !)
     niveau;question;reponse;explication;type
     niveau : facile ou difficile · reponse : un nombre entier · type : « année » si la réponse est une année, sinon vide

   Utilisé par l'appli et par la vérification automatique (tools/verifier-questions.js). */
'use strict';
(function (root) {
  function splitLine(line) {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (q) { if (ch === '"') { if (line[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && cur.trim() === '') { q = true; cur = ''; }
      else if (ch === ';') { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map(s => s.trim());
  }
  // lignes utiles : [numéro de ligne, colonnes]
  function rows(text, header) {
    const out = [];
    String(text || '').replace(/^﻿/, '').split(/\r?\n/).forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line[0] === '#') return;
      const f = splitLine(line);
      if (header.test(f[0])) return;
      out.push([i + 1, f]);
    });
    return out;
  }
  const LEVELS = { '1': 1, '2': 2, '3': 3, enfants: 1, enfant: 1, facile: 1, 'tout public': 2, moyen: 2, difficile: 3, dur: 3 };
  function quiz(text) {
    const questions = [], errors = [], seen = {};
    rows(text, /^th[eè]me$/i).forEach(([n, f]) => {
      if (f.length !== 7) return errors.push('ligne ' + n + ' : ' + f.length + ' colonnes au lieu de 7 (thème;niveau;question;bonne réponse;3 mauvaises)');
      const [theme, niv, q, ...ans] = f, lvl = LEVELS[niv.toLowerCase()];
      if (!lvl) return errors.push('ligne ' + n + ' : niveau « ' + niv + ' » inconnu (1, 2 ou 3)');
      if (!theme || !q || ans.some(a => !a)) return errors.push('ligne ' + n + ' : une case est vide');
      if (new Set(ans.map(a => a.toLowerCase())).size !== 4) return errors.push('ligne ' + n + ' : deux réponses sont identiques');
      const key = q.toLowerCase();
      if (seen[key]) return errors.push('ligne ' + n + ' : question en double (déjà ligne ' + seen[key] + ')');
      seen[key] = n;
      questions.push([theme, lvl, q, ans[0], ans[1], ans[2], ans[3]]);
    });
    return { questions, errors };
  }
  function exagere(text) {
    const questions = [], errors = [], seen = {};
    rows(text, /^niveau$/i).forEach(([n, f]) => {
      while (f.length < 5) f.push('');
      if (f.length !== 5) return errors.push('ligne ' + n + ' : ' + f.length + ' colonnes au lieu de 5 (niveau;question;réponse;explication;type)');
      const [niv, q, rep, expl, type] = f;
      const lvl = /^(facile|1|enfants?)$/i.test(niv) ? 'facile' : /^(difficile|dur|3|2)$/i.test(niv) ? 'difficile' : null;
      if (!lvl) return errors.push('ligne ' + n + ' : niveau « ' + niv + ' » inconnu (facile ou difficile)');
      const num = rep.replace(/[\s  ]/g, '');
      if (!/^-?\d+$/.test(num)) return errors.push('ligne ' + n + ' : la réponse « ' + rep + ' » doit être un nombre entier');
      if (!q || !expl) return errors.push('ligne ' + n + ' : la question ou l\'explication est vide');
      if (type && !/^(ann[ée]e|an)$/i.test(type)) return errors.push('ligne ' + n + ' : type « ' + type + ' » inconnu (« année » ou vide)');
      const key = q.toLowerCase();
      if (seen[key]) return errors.push('ligne ' + n + ' : question en double (déjà ligne ' + seen[key] + ')');
      seen[key] = n;
      questions.push([q, +num, expl, type ? 'an' : '', lvl]);
    });
    return { questions, errors };
  }
  // lecture d'un fichier de questions : directe dans l'appli Android, téléchargée dans la version web
  const cache = {};
  function readSync(name) {
    try { if (root.AndroidBridge && root.AndroidBridge.readAsset) { const t = root.AndroidBridge.readAsset('questions/' + name); if (t) return t; } } catch (e) { }
    return null;
  }
  function load(name, kind) {
    if (cache[name]) return Promise.resolve(cache[name]);
    const t = readSync(name);
    if (t) return Promise.resolve(use(name, kind, t));
    if (typeof fetch !== 'function') return Promise.resolve(null);
    return fetch('questions/' + name, { cache: 'no-cache' }).then(r => r.ok ? r.text() : '').then(t2 => t2 ? use(name, kind, t2) : null).catch(() => null);
  }
  function use(name, kind, text) {
    const r = (kind === 'quiz' ? quiz : exagere)(text);
    if (r.errors.length && root.console) console.warn('questions/' + name + ' : ' + r.errors.length + ' ligne(s) ignorée(s)', r.errors);
    return (cache[name] = r.questions);
  }
  function get(name, kind) {
    if (!cache[name]) { const t = readSync(name); if (t) use(name, kind, t); }
    return cache[name] || null;
  }
  root.QCSV = { quiz, exagere, load, get, provide: use };
})(typeof window !== 'undefined' ? window : globalThis);
