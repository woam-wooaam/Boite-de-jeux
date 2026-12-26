/* Yams (Yahtzee) — 1 à 4 joueurs */
'use strict';
(function () {
  const CATS = [
    ['u1', 'As'], ['u2', 'Deux'], ['u3', 'Trois'], ['u4', 'Quatre'], ['u5', 'Cinq'], ['u6', 'Six'],
    ['brelan', 'Brelan'], ['carre', 'Carré'], ['full', 'Full'], ['ps', 'Petite suite'], ['gs', 'Grande suite'], ['yams', 'Yams !'], ['chance', 'Chance'],
  ];
  const HINT = { brelan: '3 pareils : total', carre: '4 pareils : total', full: '3 + 2 : 25', ps: '4 à la suite : 30', gs: '5 à la suite : 40', yams: '5 pareils : 50', chance: 'total des dés' };
  // valeur moyenne visée par case (pour le robot)
  const AIM = { u1: 2, u2: 5, u3: 8, u4: 11, u5: 14, u6: 17, brelan: 16, carre: 8, full: 12, ps: 16, gs: 10, yams: 4, chance: 21 };
  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function counts(d) { const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => c[v]++); return c; }
  function hasRun(d, len) { const set = new Set(d); for (let a = 1; a + len - 1 <= 6; a++) { let ok = true; for (let k = 0; k < len; k++) if (!set.has(a + k)) ok = false; if (ok) return true; } return false; }
  function value(cat, d) {
    const c = counts(d), sum = d.reduce((a, b) => a + b, 0), mx = Math.max(...c);
    if (cat[0] === 'u' && cat.length === 2) { const n = +cat[1]; return c[n] * n; }
    switch (cat) {
      case 'brelan': return mx >= 3 ? sum : 0;
      case 'carre': return mx >= 4 ? sum : 0;
      case 'full': return (c.includes(3) && c.includes(2)) ? 25 : 0;
      case 'ps': return hasRun(d, 4) ? 30 : 0;
      case 'gs': return hasRun(d, 5) ? 40 : 0;
      case 'yams': return mx === 5 ? 50 : 0;
      case 'chance': return sum;
    }
    return 0;
  }
  function upper(sh) { let t = 0; for (let n = 1; n <= 6; n++) t += sh['u' + n] || 0; return t; }
  function total(sh) { let t = 0; for (const [k] of CATS) t += sh[k] || 0; return t + (upper(sh) >= 63 ? 35 : 0); }

  function bestCat(sh, d) {
    let best = null, bs = -1e9;
    for (const [k] of CATS) {
      if (sh[k] != null) continue;
      const sc = value(k, d) - AIM[k] + (k === 'yams' && value(k, d) ? 100 : 0);
      if (sc > bs) { bs = sc; best = k; }
    }
    return { cat: best, gain: bs };
  }
  function wantHold(sh, d) {
    const c = counts(d);
    // suites
    if ((sh.gs == null || sh.ps == null)) {
      for (const run of [[1, 2, 3, 4, 5], [2, 3, 4, 5, 6], [1, 2, 3, 4], [2, 3, 4, 5], [3, 4, 5, 6]]) {
        if (run.every(v => d.includes(v)) && (run.length === 4 || sh.gs == null)) {
          const used = new Set(); return d.map((v, i) => { if (run.includes(v) && !used.has(v)) { used.add(v); return true; } return false; });
        }
      }
    }
    let bv = 6, bc = 0;
    for (let v = 6; v >= 1; v--) if (c[v] > bc) { bc = c[v]; bv = v; }
    if (bc === 1) bv = 6;
    return d.map(v => v === bv);
  }

  function nextPlayer(s) {
    s.turn = (s.turn + 1) % s.players.length;
    s.rolls = 0; s.held = [false, false, false, false, false];
    if (s.turn === 0) s.round++;
  }

  function die(v, opts) {
    // même dé 3D que les autres jeux ; il roule seulement quand il vient d'être lancé
    const el = U.h('button.yz-die' + (opts.held ? '.held' : '') + (v ? '' : '.blank'), { disabled: !opts.click, onclick: opts.click, 'aria-label': v ? 'Dé ' + v + (opts.held ? ', gardé' : '') : 'Dé' });
    el.append(makeDie(v || 1));
    return el;
  }

  registerGame({
    id: 'yams', name: 'Yams', emoji: '🎲', color: '#06d6a0',
    tag: 'Dés, combinaisons et calcul', seats: { min: 1, max: 4 },
    options: [],
    rules: '<p>📱 Avec un téléphone chacun, <b>secoue-le</b> pour lancer !</p><p>À ton tour : lance les 5 dés jusqu\'à <b>3 fois</b>. Touche un dé pour le <b>garder</b> 🔒 entre deux lancers.</p><p>Puis choisis une case de ta feuille de score (chaque case une seule fois) :</p><p>• <b>1 à 6</b> : total des dés de ce chiffre. Si la partie haute fait 63 ou plus : <b>+35</b> de bonus.<br>• Brelan / Carré : 3 ou 4 dés pareils → total des dés<br>• Full (3+2) : 25 · Petite suite (4) : 30 · Grande suite (5) : 40<br>• <b>Yams</b> (5 pareils) : 50 · Chance : total des dés</p><p><b>Rien ne rentre ?</b> Choisis quand même une case : elle est barrée et vaut <b>0</b>.</p><p>Après 13 tours, le plus gros total gagne.</p>',
    init(players) {
      return { players, dice: [0, 0, 0, 0, 0], held: [false, false, false, false, false], rolls: 0, turn: 0, round: 1, sheets: players.map(() => ({})), rollSeq: 0, lastScore: null, over: false };
    },
    waiting: s => [s.turn],
    botDelay: 650,
    score: (s, p) => total(s.sheets[p]),
    act(s, p, a) {
      if (s.over || p !== s.turn || !a) return false;
      if (a.roll) {
        if (s.rolls >= 3) return false;
        s.dice = s.dice.map((v, i) => (s.held[i] && s.rolls > 0) ? v : 1 + U.rnd(6));
        s.rolls++; s.rollSeq++; s.lastScore = null; fx(s, 'dice');
        return true;
      }
      if (a.hold != null) {
        if (s.rolls === 0 || s.rolls >= 3 || a.hold < 0 || a.hold > 4) return false;
        s.held[a.hold] = !s.held[a.hold]; fx(s, 'tap'); return true;
      }
      if (a.cat) {
        const sh = s.sheets[p];
        if (s.rolls === 0 || sh[a.cat] != null || !CATS.some(c => c[0] === a.cat)) return false;
        const val = value(a.cat, s.dice);
        sh[a.cat] = val; s.lastScore = { p, cat: a.cat, val };
        fx(s, a.cat === 'yams' && val ? 'win' : val ? 'good' : 'flip');
        if (s.sheets.every(x => CATS.every(([k]) => x[k] != null))) {
          s.over = true;
          const tots = s.sheets.map(total), best = Math.max(...tots);
          const w = s.players.map((_, i) => i).filter(i => tots[i] === best);
          if (w.length > 1) s.draw = true; else s.winners = w;
          if (s.players.length === 1) { s.winners = [0]; s.draw = false; s.msg = 'Score final : <b>' + tots[0] + '</b> points'; }
        } else nextPlayer(s);
        return true;
      }
      return false;
    },
    bot(s, p) {
      const sh = s.sheets[p];
      if (s.rolls === 0) return { roll: 1 };
      const b = bestCat(sh, s.dice);
      const good = ['yams', 'gs', 'full'].includes(b.cat) && value(b.cat, s.dice) > 0;
      if (s.rolls >= 3 || good) return { cat: b.cat };
      const want = wantHold(sh, s.dice);
      for (let i = 0; i < 5; i++) if (want[i] !== s.held[i]) return { hold: i };
      return { roll: 1 };
    },
    status(s, v) {
      if (s.over) return '';
      let ex = '· tour ' + Math.min(13, s.round) + '/13';
      if (s.lastScore && s.lastScore.p !== s.turn) {
        const L = s.lastScore, lab = CATS.find(c => c[0] === L.cat)[1];
        ex = '· ' + U.esc(s.players[L.p].name) + ' : ' + lab + ' = <b>' + L.val + '</b>';
      }
      return turnStatus(s, v, ex);
    },
    render(root, s, v) {
      root.innerHTML = '';
      const my = canPlay(s, v, s.turn);
      const anim = root._seq !== s.rollSeq; root._seq = s.rollSeq;
      const row = U.h('div.yz-dice');
      s.dice.forEach((d, i) => row.append(die(d, {
        held: s.held[i] && s.rolls > 0,
        click: my && s.rolls > 0 && s.rolls < 3 ? () => v.send(s.turn, { hold: i }) : null,
      })));
      const rollBtn = U.h('button.btn.yz-roll', { disabled: !my || s.rolls >= 3, onclick: () => v.send(s.turn, { roll: 1 }) },
        s.rolls === 0 ? '🎲 Lancer les dés' : s.rolls < 3 ? '🎲 Relancer (' + (3 - s.rolls) + ')' : 'Choisis une case ⬇️');
      if (my) Motion.shake(rollBtn, s, v);
      // dernier lancer : dire clairement qu'on peut (ou qu'il faut) mettre 0 quelque part
      const last = my && s.rolls >= 3, open = CATS.filter(([k]) => s.sheets[s.turn][k] == null);
      const nul = last && open.every(([k]) => !value(k, s.dice)), zero = last && open.some(([k]) => !value(k, s.dice));
      const felt = U.h('div.yz-felt', null, row, U.h('div.yz-hint' + (nul ? '.nul' : '') + (last && anim ? '.late' : ''), null,
        nul ? '😬 Rien ne rentre : mets 0 dans une case' : zero ? '🟨 des points · 🟥 tu mets 0' : s.rolls > 0 && !last && my ? 'Touche les dés à garder 🔒' : ''), rollBtn);
      root.append(felt);
      if (anim && s.rolls > 0) { const free = U.range(5).filter(i => !(s.held[i] && s.rolls > 1)); if (free.length) Dice.cup(felt, free.map(i => row.children[i]), free.map(i => s.dice[i])); }

      // une feuille à la fois, sur deux colonnes : tout tient sur l'écran. On peut toucher un joueur pour voir la sienne.
      if (root._turn !== s.turn || root._no !== s.gameNo) { root._turn = s.turn; root._no = s.gameNo; root._see = s.turn; }
      const see = s.over && s.winners && s.winners.length ? (root._over = root._over == null ? s.winners[0] : root._over) : root._see;
      const sh = s.sheets[see], mine = see === s.turn && !s.over;
      const cell = ([k, lab]) => {
        const val = sh[k], b = U.h('b');
        const row = U.h('button.yz-c', { type: 'button', disabled: true }, U.h('span', null, lab, HINT[k] ? U.h('small', null, HINT[k]) : null), b);
        if (val != null) { b.textContent = val; row.classList.add('done'); if (!val) row.classList.add('nil'); if (s.lastScore && s.lastScore.p === see && s.lastScore.cat === k) row.classList.add('just'); }
        else if (mine && s.rolls > 0) {
          const pot = value(k, s.dice); b.textContent = pot; row.classList.add('pot'); if (pot) row.classList.add('some');
          if (last && !pot) { row.classList.add('zero'); b.textContent = nul && innerWidth >= 380 ? 'Mettre 0' : '✕ 0'; row.setAttribute('aria-label', lab + ' : mettre 0'); }
          if (my) { row.classList.add('pick'); row.disabled = false; row.onclick = () => v.send(s.turn, { cat: k }); }
        }
        return row;
      };
      const up = upper(sh);
      root.append(U.h('div.yz-sheet' + (anim && s.rolls > 0 ? '.wait' : ''), { style: { '--pc': s.players[see].color } },
        U.h('div.yz-top', null, U.h('span', null, 'Feuille de ' + s.players[see].name), U.h('b', null, 'Total ' + total(sh))),
        U.h('div.yz-cols', null,
          U.h('div.yz-col', null, CATS.slice(0, 6).map(cell), U.h('div.yz-c.bonus', null, U.h('span', null, 'Bonus', U.h('small', null, '63 points : +35')), U.h('b', null, up >= 63 ? '+35' : up + '/63'))),
          U.h('div.yz-col', null, CATS.slice(6).map(cell))),
        s.players.length > 1 ? U.h('div.yz-tabs', null, s.players.map((p, i) => U.h('button.yz-tab' + (i === see ? '.sel' : ''), { type: 'button', style: { '--pc': p.color }, 'aria-label': 'Feuille de ' + p.name, onclick: () => { root._see = root._over = i; this.render(root, s, v); } }, p.avatar, U.h('b', null, String(total(s.sheets[i])))))) : null));
    },
  });
})();
