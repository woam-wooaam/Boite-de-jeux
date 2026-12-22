/* La Boîte à Jeux — décors : personnages, podium de fin et morceaux de dessin partagés par les jeux */
'use strict';
const Decor = {
  // dessin SVG à partir d'un texte (jamais de texte de joueur dedans sans U.esc)
  svg(box, inner, cls, attrs) {
    const d = document.createElement('div');
    d.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box + '" class="' + (cls || '') + '" ' + (attrs || '') + ' aria-hidden="true">' + inner + '</svg>';
    return d.firstChild;
  },
  emoji: (x, y, size, e) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="middle">' + U.esc(e) + '</text>',
  line: (d, c, w, extra) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" ' + (extra || '') + '/>',
  // petit personnage : tête = avatar, corps = couleur du joueur ; pieds en (0,0). bras : up (en l'air), down, clap
  hero(p, arms) {
    const c = p.color, L = Decor.line;
    const A = arms === 'up' ? L('M-11 -36L-27 -62', c, 10) + L('M11 -36L27 -62', c, 10) + '<circle cx="-28" cy="-64" r="6" fill="#fff"/><circle cx="28" cy="-64" r="6" fill="#fff"/>'
      : arms === 'clap' ? '<g class="hr-cl">' + L('M-13 -36L-17 -22L-4 -24', c, 8) + '<circle cx="-3" cy="-25" r="5" fill="#fff"/></g><g class="hr-cr">' + L('M13 -36L17 -22L4 -24', c, 8) + '<circle cx="3" cy="-25" r="5" fill="#fff"/></g>'
      : L('M-12 -36L-23 -17', c, 9) + L('M12 -36L23 -17', c, 9);
    return (arms === 'clap' ? '' : A) + '<rect x="-17" y="-46" width="34" height="41" rx="14" fill="' + c + '"/><rect x="-17" y="-22" width="34" height="17" rx="10" fill="#0002"/>' +
      '<ellipse cx="-9" cy="-3" rx="10" ry="6.5" fill="#2a2036"/><ellipse cx="9" cy="-3" rx="10" ry="6.5" fill="#2a2036"/>' + (arms === 'clap' ? A : '') + Decor.emoji(0, -44, 46, p.avatar);
  },
  heroEl: (p, arms, cls) => Decor.svg('-36 -98 72 98', Decor.hero(p, arms), 'hr ' + (cls || '')),
  cloud: (x, y, k) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')" fill="#fff" opacity=".9"><ellipse rx="34" ry="13"/><circle cx="-10" cy="-9" r="14"/><circle cx="12" cy="-6" r="11"/></g>',
};

/* Podium de fin de partie. places(g, s) : rang de chaque joueur (1 = meilleur, ex æquo possibles) */
Decor.places = function (g, s) {
  const w = s.winners || [];
  const val = i => { const v = g.rankOf ? g.rankOf(s, i) : g.score ? parseFloat(g.score(s, i)) : 0; return isFinite(v) ? (g.lowWins ? -v : v) : -1e9; };
  const key = i => [w.includes(i) ? 1 : 0, s.players[i].resigned ? 0 : 1, w.includes(i) ? 0 : val(i)];
  const cmp = (a, b) => { const x = key(a), y = key(b); for (let k = 0; k < 3; k++) if (x[k] !== y[k]) return y[k] - x[k]; return 0; };
  return s.players.map((_, i) => 1 + s.players.filter((_, j) => cmp(j, i) < 0).length);
};
Decor.podium = function (g, s) {
  const coop = !!(g.coop && g.coop(s)), solo = s.players.length === 1, won = !!(s.winners || []).length;
  const rk = coop || solo ? s.players.map(() => 1) : Decor.places(g, s);
  const order = s.players.map((_, i) => i).sort((a, b) => rk[a] - rk[b] || a - b);
  const slots = order.length > 2 ? [order[1], order[0], ...order.slice(2)] : order.length === 2 ? [order[1], order[0]] : order;
  const cheer = i => rk[i] === 1 && (won || s.draw);
  return U.h('div.op-steps.n' + slots.length, null, slots.map(i => {
    const p = s.players[i], sc = g.score ? g.score(s, i) : null, r = rk[i], up = cheer(i);
    return U.h('div.op-st.r' + r + (up ? '.up' : ''), { style: { '--pc': p.color } },
      up && !coop && !solo ? U.h('span.op-crown', null, '👑') : null,
      Decor.heroEl(p, up ? 'up' : r === 2 && !solo && !coop ? 'down' : solo || coop ? 'down' : 'clap'),
      U.h('b.op-name', null, p.name + (p.resigned ? ' 🏳️' : '')),
      U.h('div.op-bl', null, coop || solo ? null : U.h('b', null, String(r)), sc == null || sc === '' ? null : U.h('small', null, String(sc))));
  }));
};
