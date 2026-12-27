/* Icônes « dessinées au feutre » des jeux (menus style cahier d'écolier).
   R = feutre rouge, G = feutre vert, Y = surligneur jaune ; le reste est à l'encre bleue. */
'use strict';
const ICONS = (function () {
  const P = {
    morpion: '<path d="M9 3v18M15 3v18M3 9h18M3 15h18"/><path d="M4.5 4.5l3 3M7.5 4.5l-3 3M10.5 10.5l3 3M13.5 10.5l-3 3" stroke="R"/><circle cx="18" cy="18" r="1.8" stroke="G"/><circle cx="12" cy="6" r="1.8" stroke="G"/>',
    puissance4: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2" stroke="R"/><circle cx="16" cy="9" r="2"/><circle cx="8" cy="15" r="2" fill="Y"/><circle cx="16" cy="15" r="2" stroke="R" fill="P"/>',
    othello: '<circle cx="8" cy="12" r="5" fill="I"/><circle cx="16" cy="12" r="5"/><path d="M14 5.5c2-1 4 0 5 1.5" stroke="R"/><path d="M19 4.5l.2 2.2-2.1.2" stroke="R"/>',
    pointillo: '<rect x="3" y="4" width="9" height="12" rx="1.5" transform="rotate(-6 7.5 10)"/><rect x="12" y="8" width="9" height="12" rx="1.5" transform="rotate(6 16.5 14)" stroke="R"/><circle cx="6" cy="8" r=".9" fill="I"/><circle cx="9" cy="12" r=".9" fill="I"/><circle cx="15" cy="12" r=".9" fill="R"/><circle cx="18" cy="16" r=".9" fill="R"/><circle cx="16.5" cy="14" r=".9" fill="R"/>',
    bataille: '<path d="M3 15h18l-3 5H6z"/><path d="M12 15V4l6 7h-6" stroke="R"/><path d="M2 22c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1" stroke="B"/>',
    dobble: '<circle cx="12" cy="12" r="9"/><circle cx="9" cy="9.5" r="1.8" stroke="R"/><path d="M13 7.5h3.5V11H13z" stroke="G"/><path d="M8 16l2-3 2 3z"/><path d="M14 14.5l2.5 2.5M16.5 14.5L14 17" stroke="R"/>',
    buzzer: '<ellipse cx="12" cy="18" rx="8" ry="2.5"/><path d="M6 17.5v-3a6 4 0 0 1 12 0v3" stroke="R" fill="P"/><path d="M12 3v3M5.5 5.5l2 2M18.5 5.5l-2 2" stroke="Y2"/>',
    taupe: '<path d="M3 20c2-5 16-5 18 0z"/><path d="M7 17c0-6 10-6 10 0" fill="W"/><circle cx="10" cy="13" r=".9" fill="I"/><circle cx="14" cy="13" r=".9" fill="I"/><ellipse cx="12" cy="15" rx="1.4" ry="1" fill="R" stroke="R"/><path d="M8 7l1.5 1.5M16 7l-1.5 1.5M12 5v2" stroke="Y2"/>',
    corde: '<path d="M2 12c3-2 5 2 8 0s5-2 8 0 3 1 4 0"/><path d="M12 9v6" stroke="R" stroke-width="2.6"/><circle cx="3" cy="12" r="1.6" fill="G" stroke="G"/><circle cx="21" cy="12" r="1.6" fill="B" stroke="B"/>',
    calcul: '<path d="M4 7h6M7 4v6"/><path d="M14 7h6" stroke="R"/><path d="M4.5 15.5l5 5M9.5 15.5l-5 5" stroke="G"/><path d="M14 18h6"/><circle cx="17" cy="15.3" r=".8" fill="I"/><circle cx="17" cy="20.7" r=".8" fill="I"/>',
    peinture: '<rect x="4" y="3" width="13" height="6" rx="1.5" stroke="R" fill="P"/><path d="M17 6h3v5h-8v3"/><rect x="10.5" y="14" width="3" height="7" rx="1"/><path d="M5 12c0 2 2 2 2 4s-2 2-2 4" stroke="R"/>',
    toupies: '<path d="M12 3l7 8-7 10-7-10z"/><path d="M5 11h14" stroke="R"/><path d="M3 18c2 1.5 4 1.5 5 1M16 19c1.5.5 3.5 0 5-1" stroke="G"/>',
    hockey: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M3 12h18" stroke="B"/><circle cx="12" cy="7" r="2.8" stroke="R"/><circle cx="12" cy="7" r=".8" fill="R"/><circle cx="14" cy="16" r="1.6" fill="I"/>',
    golf: '<path d="M8 20V3l9 4-9 4" stroke="R"/><ellipse cx="12" cy="20.5" rx="8" ry="1.5" stroke="G"/><circle cx="17" cy="17.5" r="1.2"/>',
    quiz: '<rect x="3" y="2" width="18" height="11" rx="2"/><path d="M10.5 5.5a1.6 1.6 0 1 1 2 1.6c-.6.3-.8.6-.8 1.3" stroke="Y2"/><path d="M11.7 10.6v.1" stroke="Y2"/><path d="M4 21h4M10 21h4M16 21h4" stroke="R"/><path d="M6 17v2M18 17v2" stroke="B"/>',
    gravity: '<path d="M3 3h18M3 21h18"/><path d="M9 8v8M6.5 10.5L9 8l2.5 2.5" stroke="R"/><path d="M15 16V8M12.5 13.5L15 16l2.5-2.5" stroke="G"/>',
    cuisine: '<path d="M7 14c-3 0-4-3-3-5s4-2 5-1c0-3 6-3 6 0 1-1 4-1 5 1s0 5-3 5"/><path d="M7 14v6h10v-6"/><path d="M9 17h6" stroke="R"/>',
    aventure: '<path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5-5.9-3.2-5.9 3.2 1.3-6.5L2.500 9.300l6.600-.8z" fill="Y" stroke="Y2"/>',
    bombes: '<circle cx="11" cy="14" r="7" fill="I"/><path d="M15 8l2-2.5" stroke-width="2.4"/><path d="M18 3.5l1 1M20.5 6l-1.2.3M17 2l.2 1.2" stroke="Y2"/><circle cx="8.5" cy="11.5" r="1.6" stroke="none" fill="#fff8"/>',
    poulet: '<path d="M5 13c0-4 3-6 6-5l2-3c3-1 5 1 4.5 4l-1 6c-1 4-4 5-6.5 5-3 0-5-3-5-7z" fill="W"/><path d="M17.5 8l4 1-4 2z" fill="Y2"/><path d="M12.5 4.5c0-2 2-2.5 3-1" stroke="R"/><circle cx="15" cy="8" r=".9" fill="I"/><path d="M9 20v2.5M12.5 19.5V22" stroke="O"/>',
    couleurs: '<rect x="2.5" y="6" width="19" height="14" rx="3" fill="W"/><path d="M8 6l1.5-2.5h5L16 6"/><circle cx="12" cy="13" r="4.8" fill="R"/><path d="M12 8.2a4.8 4.8 0 0 1 4.2 7.2L12 13z" fill="Y2"/><path d="M16.2 15.4a4.8 4.8 0 0 1-8.4 0L12 13z" fill="B"/>',
    front: '<circle cx="12" cy="14" r="7.5" fill="Y2"/><rect x="4" y="3" width="16" height="8" rx="2" fill="B"/><path d="M8 7h8" stroke="W"/><circle cx="9.5" cy="14.5" r=".9" fill="I"/><circle cx="14.5" cy="14.5" r=".9" fill="I"/><path d="M9.5 18c1.5 1 3.5 1 5 0"/>',
    patate: '<path d="M12 6c5 0 8 3.5 7.5 8S16 21 11.5 21 4 18 4.5 13.5 7.5 6 12 6z" fill="O"/><path d="M13 6c0-2 2-2 2.5-4"/><circle cx="16" cy="2.5" r="1.3" fill="R"/><circle cx="9.5" cy="12.5" r="1" fill="I"/><circle cx="14.5" cy="12.5" r="1" fill="I"/><path d="M9.5 17c1.5-1.2 3.5-1.2 5 0"/>',
    laby: '<rect x="3" y="3" width="18" height="18" rx="3" fill="O"/><path d="M8 3v8M13 8v13M17 3v9M8 15h5"/><circle cx="17" cy="17" r="2.2" fill="W"/>',
    coffre: '<rect x="3" y="3" width="18" height="18" rx="3" fill="B"/><circle cx="12" cy="12" r="5.5" fill="W"/><path d="M12 12V8.5M12 12l3 2" stroke="R"/>',
    duel: '<path d="M2 14c5 3 15 3 20 0-1-1.5-3-2-5-2l-1.5-6c-2.5 1.5-4.5 1.5-7 0L7 12c-2 0-4 .5-5 2z" fill="O"/><path d="M7.5 12c3 1 6 1 9 0" stroke="R"/>',
    statue: '<circle cx="12" cy="6" r="3.5" fill="W"/><path d="M8 11h8l1 7H7z" fill="W"/><path d="M5 21h14M16 11l4-4M8 11l-4 3"/>',
    jam: '<rect x="3" y="3" width="7" height="12" rx="2" fill="R"/><rect x="12" y="3" width="9" height="6" rx="2" fill="B"/><rect x="12" y="11" width="9" height="6" rx="2" fill="Y2"/><path d="M6.5 11V7M5 8.5l1.5-1.5 1.5 1.5M15 6h3.5M15 14h3.5" stroke="W"/><path d="M3 20.5h18" stroke-dasharray="3 2"/>',
    quatre: '<path d="M3 15v-3.500h3l1.500-4.500h6.500l2 4.500h4.500V15z" fill="Y"/><path d="M9 11.500V8.500h4.200l1.200 3z" fill="W"/><circle cx="7.500" cy="16.200" r="3" fill="I"/><circle cx="16.700" cy="16.200" r="3" fill="I"/><path d="M1.500 21l5-.8 5 1 5-1.200 6 .8"/>',
    course: '<path d="M3 15.5c0-2 1-3 3-3.3L8.5 8h6l2.5 4c2.5 .3 4 1.3 4 3.5v1.5H3z" fill="R"/><path d="M10 9.700h3.600l1.300 2.300H8.700z" fill="W"/><circle cx="7.500" cy="17" r="2.200" fill="I"/><circle cx="16.500" cy="17" r="2.200" fill="I"/><path d="M1.500 9h3M1 12h2" stroke="Y2"/>',
    simon: '<circle cx="8" cy="8.5" r="2.6" fill="G"/><circle cx="16" cy="8.5" r="2.6" fill="G"/><path d="M4 14c0-5 4-6 8-6s8 1 8 6-4 6-8 6-8-1-8-6z" fill="G"/><ellipse cx="12" cy="15" rx="3.4" ry="2.6" fill="R"/><circle cx="8" cy="8.5" r=".7" fill="I"/><circle cx="16" cy="8.5" r=".7" fill="I"/><path d="M20 5V2l2 .8"/>',
    brique: '<rect x="3" y="4" width="5" height="3" fill="R"/><rect x="9.5" y="4" width="5" height="3" fill="Y2"/><rect x="16" y="4" width="5" height="3" fill="G"/><rect x="6" y="8.5" width="5" height="3" fill="B"/><rect x="13" y="8.5" width="5" height="3" fill="R"/><circle cx="14" cy="15" r="1.8" fill="I"/><rect x="8" y="19" width="9" height="2" rx="1" fill="I"/>',
    snake: '<path d="M4 18c0-3 3-3 5-3s5 0 5-3-3-3-5-3-3-2-3-3 1-3 4-3h6" stroke="G" stroke-width="2.4"/><circle cx="19" cy="3" r="1.2" fill="G" stroke="G"/><circle cx="6" cy="21" r="1.2" stroke="R"/>',
    points: '<circle cx="5" cy="5" r="1" fill="I"/><circle cx="12" cy="5" r="1" fill="I"/><circle cx="19" cy="5" r="1" fill="I"/><circle cx="5" cy="12" r="1" fill="I"/><circle cx="12" cy="12" r="1" fill="I"/><circle cx="19" cy="12" r="1" fill="I"/><circle cx="5" cy="19" r="1" fill="I"/><circle cx="12" cy="19" r="1" fill="I"/><circle cx="19" cy="19" r="1" fill="I"/><path d="M5 5h7v7H5z" stroke="R" fill="P"/><path d="M12 12h7M19 12v7"/>',
    memory: '<rect x="3" y="5" width="10" height="14" rx="2" transform="rotate(-8 8 12)"/><rect x="11" y="5" width="10" height="14" rx="2" transform="rotate(8 16 12)" stroke="R"/><path d="M15 10.5a1.6 1.6 0 1 1 1.8 1.6V13.5" stroke="R"/>',
    pendu: '<path d="M3 21h10M6 21V3h9v3"/><circle cx="15" cy="8.5" r="2.2" stroke="R"/><path d="M15 11v5M15 13l-2 2M15 13l2 2M15 16l-2 3M15 16l2 3" stroke="R"/>',
    mots: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="L2"/><path d="M6 6l6 6 6-6M12 12l0 6" stroke="R" stroke-width="2.4"/><circle cx="6" cy="6" r="1.4" fill="R" stroke="R"/>',
    motmystere: '<rect x="2.5" y="7" width="5" height="5" rx=".6" fill="R" stroke="R"/><rect x="9.5" y="7" width="5" height="5" rx=".6"/><circle cx="19" cy="9.5" r="2.5" fill="Y" stroke="Y2"/><path d="M3 16h18"/><path d="M3 19h12" stroke="G"/>',
    tourinf: '<path d="M3 21h18"/><path d="M5 18h12v-3H5z" stroke="R"/><path d="M7 15v-3h3v-3h3v6" stroke="G"/><rect x="12.5" y="4" width="6" height="6" transform="rotate(18 15.5 7)" stroke="Y2"/>',
    petitbac: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M4 8h16M10 3v18"/><path d="M6 5.5h2" stroke="R"/><path d="M12.5 12.5l4.5-4.5 1.5 1.5-4.5 4.5-2 .5z" stroke="G"/><path d="M6 11h2M6 14h2M6 17h2" stroke="R"/>',
    dessine: '<path d="M4 20l1.2-4.4L15.6 5.2a2 2 0 0 1 2.9 2.9L8.1 18.5z"/><path d="M14 6.8l2.9 2.9" stroke="R"/><path d="M3 21c3-1 6 1 9-1s5-2 9-1" stroke="G"/><circle cx="19" cy="4" r="1.3" fill="Y" stroke="Y2"/>',
    exagere: '<path d="M4 5h16v10H11l-5 4v-4H4z"/><path d="M10 8v3" stroke="R" stroke-width="2.4"/><circle cx="10" cy="13" r=".6" fill="R" stroke="R"/><path d="M14 8.5a1.6 1.6 0 1 1 1.6 1.6v1" stroke="G"/>',
    mastermind: '<rect x="3" y="8" width="18" height="8" rx="2"/><circle cx="7" cy="12" r="1.6" stroke="R"/><circle cx="11" cy="12" r="1.6" fill="Y"/><circle cx="15" cy="12" r="1.6" stroke="G"/><circle cx="19" cy="12" r=".9" fill="I"/><path d="M6 5h2M10 5h2M14 5h2" stroke="G"/>',
    yams: '<rect x="3" y="7" width="10" height="10" rx="2" transform="rotate(-10 8 12)"/><rect x="12" y="9" width="9" height="9" rx="2" transform="rotate(12 16.5 13.5)" stroke="R"/><circle cx="6" cy="10" r=".9" fill="I"/><circle cx="10" cy="14" r=".9" fill="I"/><circle cx="8" cy="12" r=".9" fill="I"/><circle cx="15" cy="12" r=".9" fill="R"/><circle cx="18" cy="15.5" r=".9" fill="R"/>',
    colorama: '<rect x="4" y="6" width="8" height="13" rx="1.5" transform="rotate(-15 8 12.5)" stroke="R"/><rect x="8" y="5" width="8" height="13" rx="1.5" stroke="G"/><rect x="12" y="6" width="8" height="13" rx="1.5" transform="rotate(15 16 12.5)" stroke="B" fill="W"/><circle cx="16" cy="12.5" r="2" fill="Y"/>',
    pirates: '<path d="M5 9.500C5 5 8 2.500 12 2.500S19 5 19 9.500c0 2-1 3.500-2.500 4.500v3h-9v-3C6 13 5 11.500 5 9.500z" fill="W"/><circle cx="9.200" cy="9.500" r="1.700" fill="I"/><circle cx="14.800" cy="9.500" r="1.700" fill="I"/><path d="M10.500 14.500V17M13.500 14.500V17"/><path d="M4 17.500l16 4.500M20 17.500L4 22" stroke="R"/>',
    rami: '<rect x="4" y="6" width="9" height="13" rx="1.5" transform="rotate(-12 8.5 12.5)"/><rect x="10.5" y="5.5" width="9" height="13" rx="1.5" transform="rotate(10 15 12)" fill="W"/><path d="M15.2 14.8c-2.6-1.9-3-3-2.5-3.9.6-1 2-.8 2.6.3.7-1.1 2.1-1.2 2.6-.2.5 1 0 2.100-2.7 3.800z" stroke="R" fill="R"/>',
    trios: '<rect x="3" y="5" width="7" height="10" rx="1.5"/><rect x="8.5" y="8" width="7" height="10" rx="1.5" fill="W"/><rect x="14" y="11" width="7" height="10" rx="1.5" fill="W" stroke="R"/><path d="M17.5 14.5v3.5" stroke="R"/><path d="M16.5 15l1-.8" stroke="R"/>',
    dames: '<rect x="3" y="3" width="18" height="18"/><path d="M3 3h6v6H3zM15 3h6v6h-6zM9 9h6v6H9zM3 15h6v6H3zM15 15h6v6h-6z" fill="L"/><circle cx="12" cy="18" r="2.2" stroke="R" fill="W"/><circle cx="12" cy="6" r="2.2" fill="I"/>',
    chinoises: '<path d="M12 2l2.9 5h5.8l-2.9 5 2.9 5h-5.8L12 22l-2.9-5H3.3l2.9-5-2.9-5h5.8z"/><circle cx="12" cy="6" r=".9" fill="R" stroke="R"/><circle cx="12" cy="18" r=".9" fill="G" stroke="G"/><circle cx="7" cy="9" r=".9" fill="I"/><circle cx="17" cy="15" r=".9" fill="B" stroke="B"/>',
    halma: '<rect x="3" y="3" width="18" height="18"/><path d="M3 9h6V3" stroke="R"/><path d="M21 15h-6v6" stroke="G"/><circle cx="5" cy="5" r=".9" fill="R" stroke="R"/><circle cx="7.5" cy="5" r=".9" fill="R" stroke="R"/><circle cx="5" cy="7.5" r=".9" fill="R" stroke="R"/><circle cx="19" cy="19" r=".9" fill="G" stroke="G"/><circle cx="16.5" cy="19" r=".9" fill="G" stroke="G"/><circle cx="19" cy="16.5" r=".9" fill="G" stroke="G"/>',
    quoridor: '<rect x="3" y="3" width="18" height="18" rx="1"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="L2"/><path d="M6 12h6" stroke="R" stroke-width="2.6"/><path d="M15 15v6" stroke="R" stroke-width="2.6"/><circle cx="12" cy="18" r="1.8" fill="G" stroke="G"/>',
    chevaux: '<path d="M7 21h10M8 21l1-4h6l1 4"/><path d="M9 17c-1-3 0-6 2-8l-1-3 3 1c3 1 5 4 4 7l-2 3" stroke="R"/><circle cx="13" cy="9.5" r=".7" fill="R" stroke="R"/>',
    echelles: '<path d="M6 3v18M12 3v18M6 7h6M6 12h6M6 17h6"/><path d="M19 3c-3 2 2 5-1 8s1 5-2 8c-1 1-2 2-3 2" stroke="G" stroke-width="2.2"/><circle cx="19" cy="3" r="1" fill="G" stroke="G"/>',
  };
  const COL = { R: '#e0413a', G: '#2f9e44', B: '#3b82c4', Y: '#ffe066', Y2: '#f2b100', P: '#ffd8d6', W: '#fff', I: '#23307a', L: '#c9d6f0', L2: '#9fb3e0' };
  const cache = {};
  function svg(id, size) {
    const k = id + ':' + (size || 40);
    if (cache[k]) return cache[k];
    const body = (P[id] || '<circle cx="12" cy="12" r="8"/><path d="M12 8v5M12 16v.1" stroke="R"/>')
      .replace(/(stroke|fill)="(R|G|B|Y2|Y|P|W|I|L2|L)"/g, (m, a, c) => a + '="' + COL[c] + '"');
    return (cache[k] = '<svg width="' + (size || 40) + '" height="' + (size || 40) + '" viewBox="0 0 24 24" fill="none" stroke="#23307a" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>');
  }
  function el(id, size) { const s = document.createElement('span'); s.className = 'gicon'; s.innerHTML = svg(id, size); return s; }
  // familles de jeux pour les filtres
  const CAT = {
    reflexion: ['laby', 'coffre', 'jam', 'simon', 'motmystere', 'petitbac', 'quiz', 'mots', 'morpion', 'puissance4', 'othello', 'pointillo', 'bataille', 'points', 'memory', 'pendu', 'mastermind', 'dames', 'chinoises', 'halma', 'quoridor'],
    rapide: ['poulet', 'couleurs', 'duel', 'statue', 'course', 'brique', 'bombes', 'tourinf', 'dobble', 'buzzer', 'taupe', 'corde', 'calcul', 'peinture', 'toupies', 'hockey', 'gravity', 'cuisine', 'snake', 'golf'],
    fete: ['poulet', 'couleurs', 'front', 'patate', 'duel', 'statue', 'simon', 'motmystere', 'tourinf', 'petitbac', 'dessine', 'quiz', 'mots', 'exagere', 'yams', 'pirates', 'rami', 'colorama', 'trios', 'chevaux', 'echelles', 'pendu', 'golf'],
  };
  return { svg, el, CAT };
})();
if (typeof window !== 'undefined') window.ICONS = ICONS;
