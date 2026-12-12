#!/usr/bin/env node
/* Vérifie les fichiers de questions (lancé automatiquement avant chaque construction de l'APK).
   Usage : node tools/verifier-questions.js */
'use strict';
const fs = require('fs'), path = require('path');
const DIR = 'app/src/main/assets/www/questions/';
require(path.join(__dirname, '../app/src/main/assets/www/js/data/questions-csv.js'));
const Q = globalThis.QCSV;
const gh = !!process.env.GITHUB_ACTIONS;
let bad = 0;
const report = (file, msg) => { bad++; const m = /^ligne (\d+)/.exec(msg); console.log((gh ? '::error file=' + DIR + file + (m ? ',line=' + m[1] : '') + '::' : '  ERREUR ') + msg); };
const read = f => fs.readFileSync(path.join(__dirname, '..', DIR, f), 'utf8');

// Le Grand Quiz
{
  const { questions, errors } = Q.quiz(read('quiz.csv'));
  const lv = [1, 2, 3].map(l => questions.filter(q => q[1] === l).length), th = {};
  questions.forEach(q => { th[q[0]] = (th[q[0]] || 0) + 1; });
  console.log('quiz.csv : ' + questions.length + ' questions (' + lv[0] + ' enfants, ' + lv[1] + ' tout public, ' + lv[2] + ' difficiles)');
  console.log('  thèmes : ' + Object.entries(th).sort((a, b) => b[1] - a[1]).map(([t, n]) => t + ' ' + n).join(', '));
  errors.forEach(e => report('quiz.csv', e));
  [['enfants', lv[0]], ['difficiles', lv[1] + lv[2]]].forEach(([k, n]) => { if (n < 40) report('quiz.csv', 'seulement ' + n + ' questions « ' + k + ' » (40 minimum pour la mort subite)'); });
}
// T'exagères !
{
  const { questions, errors } = Q.exagere(read('exagere.csv'));
  const f = questions.filter(q => q[4] === 'facile').length;
  console.log('exagere.csv : ' + questions.length + ' questions (' + f + ' faciles, ' + (questions.length - f) + ' difficiles, ' + questions.filter(q => q[3] === 'an').length + ' années)');
  errors.forEach(e => report('exagere.csv', e));
  if (f < 17 || questions.length - f < 17) report('exagere.csv', 'il faut au moins 17 questions faciles et 17 difficiles (partie de 15 manches)');
}
process.exit(bad ? 1 : 0);
