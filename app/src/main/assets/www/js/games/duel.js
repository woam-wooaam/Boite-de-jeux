/* Duel au soleil (id « duel ») — 1 à 4 joueurs : téléphone baissé, au signal on dégaine (pistolets à eau !).
   Comme au buzzer, chaque téléphone mesure lui-même son temps à partir de l'heure commune du signal : la latence ne compte pas.
   Sans capteur, ou à plusieurs sur un téléphone : on garde le doigt appuyé, et on le lève au signal. */
'use strict';
(function () {
  const WINDOW = 500, BOT = { '1': [620, 950], '2': [420, 680], '3': [290, 460] };
  function round(s, now) { s.phase = 'arm'; s.round++; s.low = s.players.map(() => false); s.rt = s.players.map(() => null); s.fs = s.players.map(() => false); s.goAt = 0; s.dec = null; s.decide = 0; s.win = -1; s.until = now + 16000; s.bl = s.players.map(p => p.bot ? now + 600 + U.rnd(900) : 0); }
  function wait(s, now) { s.phase = 'wait'; s.goAt = now + 2200 + Math.random() * 4200; if (s.traps && Math.random() < .6) s.dec = now + 1100 + Math.random() * (s.goAt - now - 1900); s.bt = s.players.map((p, i) => { const l = lvRob(s, i), [a, b] = BOT[l] || BOT['2']; return p.bot ? (s.dec && Math.random() < (l === '1' ? .12 : .04) ? s.dec + 250 : s.goAt + a + Math.random() * (b - a)) : 0; }); s.until = 0; }
  function end(s, now) {
    let b = -1; const at = i => s.rt[i] - lvMix(s, i, 160, 0, -80); s.rt.forEach((t, i) => { if (t != null && !s.fs[i] && (b < 0 || at(i) < at(b))) b = i; }); s.phase = 'res'; s.win = b; s.until = now + 3000;
    if (b >= 0) { s.sc[b]++; s.best[b] = Math.min(s.best[b] || 9999, Math.round(s.rt[b])); } fx(s, b >= 0 ? 'splash' : 'bad'); if (s.solo && b >= 0) s.times.push(Math.round(s.rt[0]));
  }
  const ok = s => s.players.map((_, i) => i).filter(i => s.low[i] && !s.fs[i]);

  const hat = c => '<path d="M14 34Q50 48 86 34Q80 28 70 28L64 8Q50 14 36 8L30 28Q20 28 14 34Z" fill="' + c + '" stroke="#3a1c0a" stroke-width="2.5" stroke-linejoin="round"/><path d="M31 27Q50 34 69 27" stroke="#3a1c0a" stroke-width="5" fill="none"/>';
  const gun = '<path d="M0 0H30V8H12L9 20H0Z" fill="#35c9f0" stroke="#0a4f73" stroke-width="2.5" stroke-linejoin="round"/><rect x="29" y="1" width="7" height="6" fill="#ff7b00" stroke="#0a4f73" stroke-width="2"/><rect x="6" y="-9" width="14" height="9" rx="3" fill="#8fe9ff" stroke="#0a4f73" stroke-width="2"/>';
  const man = pl => '<svg viewBox="0 0 120 190"><ellipse cx="50" cy="184" rx="40" ry="6" fill="#0004"/><path d="M36 128V180H22V186H46L50 146L54 186H78V180H64V128Z" fill="#3b5b9a" stroke="#1d2f55" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 140Q22 84 50 82Q78 84 80 140Q50 154 20 140Z" fill="' + pl.color + '" stroke="#3a1c0a" stroke-width="2.5"/><path d="M23 122Q50 134 77 122M22 131Q50 143 78 131" stroke="#fff" stroke-width="4" fill="none" opacity=".75"/><text x="50" y="78" text-anchor="middle" font-size="52">' + pl.avatar + '</text>' + hat('#8a5426') + '<g class="du-arm"><path d="M74 100L84 128" stroke="' + pl.color + '" stroke-width="13" stroke-linecap="round"/><g transform="translate(80 126) rotate(72)">' + gun + '</g></g><g class="du-jet"><path d="M116 98Q150 92 190 104" stroke="#8fe9ff" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M116 98Q150 92 190 104" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></g></svg>';
  const DES = '<svg class="du-bg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice"><rect width="400" height="300" fill="#ff9e4f"/><rect width="400" height="110" fill="#ff7a45"/><circle cx="200" cy="140" r="66" fill="#ffe27a"/><circle cx="200" cy="140" r="86" fill="#ffe27a" opacity=".3"/><path d="M0 170H40V120H96V150H120V170H400V190H0Z" fill="#c65a35"/><path d="M290 170V108H352V136H380V170Z" fill="#b34d2e"/><rect y="168" width="400" height="132" fill="#e8b068"/><path d="M0 200Q100 184 200 202T400 196V214Q300 220 200 214T0 220Z" fill="#d99a50" opacity=".7"/><g fill="#3f8f4f" stroke="#235a30" stroke-width="3"><path d="M40 236V160a9 9 0 0 1 18 0V236ZM40 206H28a8 8 0 0 1-8-8V180a6 6 0 0 1 12 0V194H40ZM58 196H66V176a6 6 0 0 1 12 0V200a8 8 0 0 1-8 8H58Z"/><path d="M352 250V186a8 8 0 0 1 16 0V250Z"/></g></svg>';

  registerGame({
    id: 'duel', name: 'Duel au soleil', emoji: '🤠', color: '#e76f51', tag: 'Dégaine au signal !', seats: { min: 1, max: 4 },
    options: [
      { key: 'target', label: 'Manches à gagner', choices: [['3', '3'], ['5', '5'], ['7', '7']], def: '3' },
      { key: 'traps', label: 'Faux signaux', choices: [['1', 'Oui'], ['0', 'Non']], def: '1' },
      { key: 'lvl', label: 'Robots', choices: [['1', 'Endormis'], ['2', 'Vifs'], ['3', 'Éclairs']], def: '2' },
    ],
    rules: '<p>Bras le long du corps, <b>haut du téléphone vers le sol</b>, comme un pistolet à eau dans son étui. Attends le signal : <b>la cloche et la longue vibration</b> 🔔</p><p>Relève alors le téléphone le plus vite possible ! Trop tôt, tu perds la manche. Méfie-toi du corbeau : un petit bruit court ne compte pas.</p><p><b>À plusieurs sur un téléphone</b>, ou sans capteur : garde le doigt appuyé sur ta zone, et lève-le au signal.</p><p>⚠️ Laisse de la place autour de toi et tiens bien ton téléphone.</p>',
    init(players, o, now) { now = now || Date.now(); const s = { players, net: !o.$local, solo: players.length === 1, target: +o.target || 3, traps: o.traps !== '0', lvl: o.lvl || '2', sc: players.map(() => 0), best: players.map(() => 0), times: [], round: 0, over: false }; round(s, now + 400); return s; },
    active: () => [], score: (s, p) => s.sc[p], rankOf: (s, p) => s.sc[p] * 1e5 - (s.best[p] || 9999),
    act(s, p, a, now) {
      if (s.over || !a || !s.players[p] || a.r !== s.round) return false;
      if (s.phase === 'arm' && a.low != null) { if (s.low[p] === !!a.low) return false; s.low[p] = !!a.low; return true; }
      if (s.phase !== 'wait' && s.phase !== 'go' || !s.low[p] || s.fs[p] || s.rt[p] != null) return false;
      if (a.early) { s.fs[p] = true; fx(s, 'bad'); if (!ok(s).length) end(s, now); return true; }
      if (a.rt != null) { s.rt[p] = U.clamp(+a.rt || 9999, 60, 5000); if (!s.decide) s.decide = now + (s.net ? WINDOW : 60); if (ok(s).every(i => s.rt[i] != null)) end(s, now); return true; }
      return false;
    },
    tick(s, now) {
      if (s.over) return false; let ch = false;
      if (s.phase === 'arm') {
        s.players.forEach((p, i) => { if (p.bot && !s.low[i] && now >= s.bl[i]) { s.low[i] = true; ch = true; } });
        if (s.low.every(Boolean)) { if (!s.all) { s.all = now + 700; ch = true; } else if (now >= s.all) { s.all = 0; wait(s, now); ch = true; } } else { s.all = 0; if (now > s.until) { if (s.low.some((l, i) => l && !s.players[i].bot)) wait(s, now); else s.until = now + 16000; ch = true; } }
        return ch;
      }
      if (s.phase === 'wait' && now >= s.goAt) { s.phase = 'go'; s.until = now + 3500; ch = true; }
      if (s.phase === 'wait' || s.phase === 'go') {
        s.players.forEach((p, i) => { if (p.bot && s.low[i] && !s.fs[i] && s.rt[i] == null && now >= s.bt[i]) { ch = this.act(s, i, s.bt[i] < s.goAt ? { r: s.round, early: 1 } : { r: s.round, rt: s.bt[i] - s.goAt }, now) || ch; } });
        if ((s.phase === 'wait' || s.phase === 'go') && ((s.decide && now >= s.decide) || (s.phase === 'go' && now > s.until))) { end(s, now); ch = true; }
        return ch;
      }
      if (s.phase === 'res' && now >= s.until) {
        const w = s.sc.findIndex(v => v >= s.target);
        if (w >= 0) { s.over = true; s.winners = [w]; if (s.solo) { const m = Math.round(s.times.reduce((a, b) => a + b, 0) / s.times.length), r = Store.get('duel_best', 0), t = Math.min(...s.times); s.msg = 'Moyenne : <b>' + m + ' ms</b><br>Meilleur : ' + t + ' ms'; if (!r || t < r) { Store.set('duel_best', t); s.msg += '<br>🏆 Record !'; } } else s.msg = s.best[w] ? 'Plus rapide dégainé : <b>' + s.best[w] + ' ms</b>' : ''; fx(s, 'win'); }
        else round(s, now); return true;
      }
      return false;
    },
    status: s => s.over ? '' : 'Manche <b>' + s.round + '</b> · premier à <b>' + s.target + '</b>',
    render(root, s, v) {
      const hs = v.me.filter(i => !s.players[i].bot), sen = hs.length === 1 && !v.demo && Motion.can(), key = s.gameNo + '|' + hs.join() + sen; root._s = s; root._v = v;
      if (root._key !== key) {
        root._key = key; root.innerHTML = ''; const st = U.h('div.du'); st.innerHTML = DES; root._men = s.players.map((p, i) => { const e = U.h('div.du-man'); e.innerHTML = man(p); e.append(U.h('b')); return e; }); root._big = U.h('div.du-big'); st.append(U.h('div.du-row', null, root._men), root._big); root._L = {};
        const send = (p, a) => root._v.send(p, Object.assign({ r: root._s.round }, a));
        // suivi local : baissé, levé, et le signal à l'heure exacte
        const track = p => { const L = root._L[p] = { low: false, r: 0, out: 0, set: v => { const s = root._s; if (v === L.low) return; L.low = v; if (s.phase === 'arm') send(p, { low: v }); else if (!v && s.low[p] && L.out !== s.round && (s.phase === 'wait' || s.phase === 'go')) { L.out = s.round; const t = root._v.now() - s.goAt; if (t < 0) send(p, { early: 1 }); else { send(p, { rt: t }); Sfx.play('pew'); vibrate(40); } } } }; return L; };
        if (sen) { Motion.use(st); const L = track(hs[0]); let since = 0; const iv = setInterval(() => { if (!st.isConnected) return clearInterval(iv); const m = Motion.read(); if (!m) return; const n = performance.now(); if (!L.low) { if (m.y < -.55) { if (!since) since = n; else if (n - since > 380) L.set(true); } else since = 0; } else if (m.y > -.22) { since = 0; L.set(false); } }, 16); }
        const pads = hs.length && !sen && !v.demo ? p => { const pl = s.players[p], L = track(p), b = U.h('button.du-pad', { type: 'button', style: { '--pc': pl.color } }, U.h('span', null, pl.avatar), U.h('b', null, 'Garde appuyé')); b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) { } b.classList.add('on'); L.set(true); }); ['pointerup', 'pointercancel'].forEach(n => b.addEventListener(n, () => { b.classList.remove('on'); L.set(false); })); b.addEventListener('contextmenu', e => e.preventDefault()); return b; } : null;
        root.append(pads ? partyLayout(hs, st, pads) : st);
        const beat = () => { if (!st.isConnected) return; requestAnimationFrame(beat); const s = root._s, n = root._v.now(); if (s.phase !== 'wait' && s.phase !== 'go') return;
          if (s.dec && n >= s.dec && root._dk !== s.round) { root._dk = s.round; if (!v.demo && n - s.dec < 400) { Sfx.tone(620, .09, 'sawtooth', .07); Sfx.tone(520, .1, 'sawtooth', .07, .12); vibrate(18); } root._big.textContent = '🐦‍⬛ Croa !'; setTimeout(() => { if (root._s.phase === 'wait') root._big.textContent = '…'; }, 700); }
          if (n >= s.goAt && root._gk !== s.round) { root._gk = s.round; root._big.textContent = '🔔 DÉGAINE !'; st.classList.add('go'); if (!v.demo) { [0, .12, .24].forEach(d => { Sfx.tone(1320, .3, 'square', .12, d); Sfx.tone(1980, .3, 'triangle', .14, d); }); vibrate(450); } } }; requestAnimationFrame(beat); root._st = st;
      }
      if (root._rd !== s.round) { root._rd = s.round; root._st.classList.remove('go'); Object.entries(root._L).forEach(([p, L]) => { if (L.low) root._v.send(+p, { r: s.round, low: true }); }); }
      s.players.forEach((p, i) => { const e = root._men[i]; e.className = 'du-man' + (s.phase === 'res' ? i === s.win ? ' shoot win' : ' wet' : s.rt[i] != null ? ' shoot' : s.fs[i] ? ' wet' : s.low[i] ? ' low' : '') + (i % 2 ? ' flip' : ''); e.lastChild.textContent = s.fs[i] ? 'Trop tôt !' : s.phase === 'res' && s.rt[i] != null ? Math.round(s.rt[i]) + ' ms' : s.phase === 'arm' ? (s.low[i] ? '✅ Prêt' : '…') : ''; });
      if (s.phase === 'arm') root._big.innerHTML = v.demo ? '' : sen ? (s.low[hs[0]] ? 'On attend…' : '📱⬇️ Baisse ton téléphone') : hs.length ? '👇 Gardez le doigt appuyé' : 'Préparez-vous…'; else if (s.phase === 'wait' && root._dk !== s.round) root._big.textContent = '…'; else if (s.phase === 'res') root._big.innerHTML = s.win >= 0 ? '💦 ' + (s.solo ? Math.round(s.rt[0]) + ' ms' : U.esc(s.players[s.win].name) + ' !') : 'Personne !';
    },
  });
})();
