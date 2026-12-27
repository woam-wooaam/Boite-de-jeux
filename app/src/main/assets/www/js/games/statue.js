/* La Statue (id « statue ») — 1 à 4 joueurs : on danse téléphone en main, et quand la musique s'arrête, plus un geste ! */
'use strict';
(function () {
  const LIM = { '1': [2.6, 1.7], '2': [1.7, 1.15], '3': [1.05, .75] };   // secousse, rotation tolérées
  const STILL = { '1': 2300, '2': 1700, '3': 1200 };   // temps d'arrêt toléré pendant la danse, en ms
  const GRACE = 900, FAIL = { '1': .2, '2': .12, '3': .06 };
  function dance(s, now) { s.phase = 'dance'; s.round++; s.no++; s.t = now; s.until = now + 4200 + Math.random() * 4800; s.out = s.players.map(() => ''); s.who = s.tour ? [s.turn] : s.players.map((_, i) => i).filter(i => s.lives[i] > 0); s.bpm = Math.min(168, 118 + s.round * 5); }
  function freeze(s, now) { s.phase = 'freeze'; s.no++; s.t = now; s.until = now + GRACE + 2600 + Math.min(2600, s.round * 220); s.bf = s.players.map((p, i) => p.bot && s.who.includes(i) && Math.random() < (FAIL[s.lvl] || .12) * (1 + s.round * .25) ? now + GRACE + Math.random() * 2400 : 0); }
  const lose = (s, p, why) => { if (s.out[p] || !s.who.includes(p)) return false; s.out[p] = why; s.lives[p]--; if (s.lives[p] <= 0) s.at[p] = s.round; fx(s, 'bad'); return true; };
  function close(s, now) { s.phase = 'res'; s.no++; s.until = now + 2300; s.who.forEach(i => { if (!s.out[i]) s.ok[i]++; }); }
  function finish(s) {
    s.over = true; fx(s, 'win'); if (s.solo) { const k = 'statue_' + s.sens, r = Store.get(k, 0), n = s.ok[0]; s.winners = [0]; s.msg = '<b>' + n + '</b> statue' + (n > 1 ? 's' : '') + ' réussie' + (n > 1 ? 's' : ''); if (n > r && !s.players[0].bot) { Store.set(k, n); s.msg += '<br>🏆 Nouveau record !'; } else s.msg += '<br>Record : ' + r; return; }
    let w = s.lives.map((l, i) => l > 0 ? i : -1).filter(i => i >= 0); if (!w.length) { const m = Math.max(...s.at); w = s.at.map((a, i) => a === m ? i : -1).filter(i => i >= 0); } if (w.length === s.players.length) s.draw = true; else s.winners = w;
  }
  registerGame({
    id: 'statue', name: 'La Statue', emoji: '🗿', color: '#7209b7', tag: 'Danse, puis plus un geste !', seats: { min: 1, max: 4 },
    options: [
      { key: 'sens', label: 'Juge', choices: [['1', 'Gentil'], ['2', 'Normal'], ['3', 'Sévère']], def: '2' },
      { key: 'lives', label: 'Vies', choices: [['1', '1'], ['2', '2'], ['3', '3']], def: '3' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Agités'], ['2', 'Calmes'], ['3', 'De marbre']], def: '2' },
    ],
    rules: '<p>Téléphone bien en main, <b>danse</b> tant que la musique joue 🎶 Il faut bouger <b>sans t\'arrêter</b> : si la barre se vide, tu perds une vie !</p><p>Quand elle s\'arrête, <b>plus un geste</b> : le téléphone sent le moindre mouvement. Tu bouges, ou tu n\'as pas dansé ? Tu perds une vie ❤️. La dernière statue debout gagne.</p><p><b>Sur un seul téléphone</b> : chacun danse à son tour. Sans capteur, frotte l\'écran pour danser et lève le doigt pour te figer.</p><p>⚠️ Tiens bien ton téléphone et fais de la place.</p>',
    init(players, o, now) { now = now || Date.now(); const z = v => players.map(() => v), s = { players, solo: players.length === 1, sens: LIM[o.sens] ? o.sens : '2', lvl: o.lvl || '2', max: +o.lives || 3, lives: z(+o.lives || 3), ok: z(0), at: z(0), round: 0, no: 0, tour: players.length > 1 && !!o.$local && players.filter(p => !p.bot).length > 1, turn: -1, over: false }; s.turn = U.rnd(players.length); s.phase = 'ready'; s.until = now + 2500; s.who = s.tour ? [s.turn] : players.map((_, i) => i); s.out = z(''); s.t = now; return s; },
    active: s => s.tour ? [s.turn] : [], noTurnToast: () => true, noTurnCue: s => !s.tour,
    score: (s, p) => s.over ? s.ok[p] + ' 🗿' : '❤️'.repeat(Math.max(0, s.lives[p])) || '💤', rankOf: (s, p) => s.lives[p] > 0 ? 1e4 + s.lives[p] : s.at[p],
    act(s, p, a, now) { if (s.over || !a || a.n !== s.no) return false; if (s.phase === 'freeze' && a.moved && now - s.t > GRACE * .8) { if (!lose(s, p, 'moved')) return false; if (s.who.every(i => s.out[i])) close(s, now); return true; } if (s.phase === 'freeze' && a.lazy) return lose(s, p, 'lazy'); if (s.phase === 'dance' && a.stop && now - s.t > 1000) { if (!lose(s, p, 'stop')) return false; if (s.who.every(i => s.out[i])) close(s, now); return true; } return false; },
    tick(s, now) {
      if (s.over) return false; let ch = false;
      if (s.phase === 'freeze') { s.players.forEach((p, i) => { if (s.bf[i] && now >= s.bf[i]) { s.bf[i] = 0; ch = lose(s, i, 'moved') || ch; } }); if (s.who.every(i => s.out[i])) { close(s, now); return true; } }
      if (now < s.until) return ch;
      if (s.phase === 'ready') dance(s, now); else if (s.phase === 'dance') freeze(s, now); else if (s.phase === 'freeze') close(s, now);
      else { const al = s.lives.filter(l => l > 0).length; if (s.solo ? !al : al <= 1) finish(s); else if (s.tour) { do s.turn = (s.turn + 1) % s.players.length; while (s.lives[s.turn] <= 0); s.phase = 'ready'; s.no++; s.who = [s.turn]; s.out = s.players.map(() => ''); s.until = now + (s.players[s.turn].bot ? 900 : 4000); } else dance(s, now); }
      return true;
    },
    status: (s, v) => s.over ? '' : s.tour ? turnStatus(s, v) : s.solo ? 'Statues réussies : <b>' + s.ok[0] + '</b>' : 'Manche <b>' + Math.max(1, s.round) + '</b>',
    render(root, s, v) {
      const key = s.gameNo + ''; root._s = s; root._v = v;
      if (root._key !== key) {
        root._key = key; root.innerHTML = ''; const st = root._st = U.h('div.st'); st.innerHTML = '<div class="st-floor"></div><div class="st-ball">🪩</div><div class="st-rays"></div>'; root._f = s.players.map(p => U.h('div.st-man', { style: { '--pc': p.color } }, U.h('div.st-fig', null, U.h('span', null, p.avatar), U.h('i')), U.h('b'))); root._t = U.h('div.st-txt'); root._m = U.h('i'); st.append(U.h('div.st-row', null, root._f), root._t, root._bar = U.h('div.st-bar', null, root._m)); root.append(st);
        const sen = !v.demo && v.me.length && Motion.use(st); let e = 0, touch = 0, lx = 0, ly = 0, beat = -1, nk = -1, sent = -1, lvl = 0, go = 0, pt = 0; st.addEventListener('pointermove', q => { if (q.buttons || q.pointerType === 'touch') { touch += Math.hypot(q.clientX - lx, q.clientY - ly); lx = q.clientX; ly = q.clientY; } }); st.addEventListener('pointerdown', q => { lx = q.clientX; ly = q.clientY; touch += 12; });
        const loop = () => {
          if (!st.isConnected) return; requestAnimationFrame(loop); const s = root._s, v = root._v, now = v.now(), me = v.me.find(i => !s.players[i].bot && s.who.includes(i)); if (nk !== s.no) { if (s.phase === 'dance') { e = 0; go = performance.now() + 700; } nk = s.no; beat = -1; }
          const T0 = performance.now(); if (T0 - pt > 400) go = Math.max(go, T0); pt = T0;   // appli mise de côté : on ne compte pas ce temps-là
          if (s.phase === 'dance') {   // petite musique, calée sur l'heure commune
            const b = Math.floor((now - s.t) / (60000 / s.bpm / 2)); if (b > beat && now < s.until) { beat = b; st.style.setProperty('--bt', b % 2); if (!v.demo && Store.get('sound', true)) { const N = [262, 330, 392, 523, 440, 392, 330, 294], B = [131, 131, 175, 196]; if (b % 2 === 0) Sfx.tone(B[(b >> 3) % 4], .16, 'square', .05); Sfx.tone(N[(b * 3 + (b >> 4)) % 8] * (b % 16 > 11 ? 2 : 1), .11, 'triangle', .1); if (b % 4 === 2) Sfx.tone(1800, .03, 'square', .02); } }
          }
          if (me == null || v.demo || s.out[me]) return; let q = 0, mv = false; const L = LIM[s.sens]; if (sen) { const m = Motion.read(); if (m && m !== root._lm) { root._lm = m; q = Math.max(m.shake / L[0], m.spin / L[1]); if (Math.max(m.shake / LIM[2][0], m.spin / LIM[2][1]) > .8) go = Math.max(go, T0); } else return; } else { q = touch / 14; touch = 0; if (q > .15) go = Math.max(go, T0); } lvl += (q - lvl) * .25;
          if (s.phase === 'dance') {    // il faut danser jusqu'au bout : à l'arrêt, la barre se vide, puis on perd une vie
            const rest = U.clamp(1 - (T0 - go) / STILL[s.sens], 0, 1), low = rest < .6, tx = low ? '👀 Continue de danser !' : '🎶 DANSE !'; e += Math.min(3, q) / 60; root._m.style.width = Math.min(1, e / 1.1, rest) * 100 + '%'; root._m.style.background = low ? '#e63946' : e > 1.1 ? '#59d66b' : '#ffc81e'; if (root._t.textContent !== tx) root._t.textContent = tx;
            if (!rest && sent !== s.no && now < s.until) { sent = s.no; vibrate(200); v.send(me, { n: s.no, stop: 1 }); }
          }
          else if (s.phase === 'freeze') { if (sent !== s.no) { if (e < 1.1) { sent = s.no; v.send(me, { n: s.no, lazy: 1 }); return; } if (now - s.t > GRACE) { mv = q > 1; root._m.style.width = Math.min(100, lvl * 100) + '%'; root._m.style.background = lvl > .6 ? '#e63946' : '#59d66b'; if (mv) { sent = s.no; vibrate(200); v.send(me, { n: s.no, moved: 1 }); } } } }
        }; requestAnimationFrame(loop);
      }
      root._st.className = 'st ' + s.phase; const mine = v.me.some(i => s.who.includes(i) && !s.players[i].bot), T = s.players[s.turn];
      s.players.forEach((p, i) => { const f = root._f[i], in_ = s.who.includes(i); f.className = 'st-man' + (s.lives[i] <= 0 && !s.out[i] ? ' gone' : !in_ ? ' off' : s.out[i] ? ' fell' : ''); f.lastChild.textContent = s.out[i] === 'moved' ? 'A bougé !' : s.out[i] === 'stop' ? 'S\'est arrêté !' : s.out[i] === 'lazy' ? 'Pas dansé !' : s.phase === 'res' && in_ ? '✅' : ''; });
      root._t.textContent = s.phase === 'ready' ? (s.tour ? 'À ' + T.name + ' ! Prends le téléphone' : 'Prenez vos téléphones…') : s.phase === 'dance' ? '🎶 DANSE !' : s.phase === 'freeze' ? '🧊 STATUE !' : s.who.every(i => !s.out[i]) ? '👏 Bravo !' : '😅 Raté…'; root._bar.classList.toggle('hidden', !mine || (s.phase !== 'dance' && s.phase !== 'freeze'));
      if (s.phase !== 'dance' && s.phase !== 'freeze') root._m.style.width = '0'; if (s.phase === 'freeze' && root._fz !== s.no) { root._fz = s.no; if (!v.demo) { Sfx.tone(1400, .25, 'square', .1, 0, -1100); vibrate(60); } }
    },
  });
})();
