/* La Boîte à Jeux — premier fichier chargé.
   1. Note toute erreur survenue pendant le démarrage : l'appli Android revient alors à ses jeux d'origine (voir WebBundle.java).
   2. Copie de secours des réglages dans l'appli : si la mémoire de la page est vide, on la remet (prénom, records, amis). */
'use strict';
window.addEventListener('error', () => { if (!window.__booted) window.__bootErr = true; }, true);
const Sauvegarde = {
  B: window.AndroidBridge || null,
  restore() {
    if (!this.B || !this.B.loadStore) return;
    try {
      if (localStorage.getItem('bj_name') != null) return;
      const o = JSON.parse(this.B.loadStore() || '{}');
      Object.keys(o).forEach(k => { if (k.indexOf('bj_') === 0 && localStorage.getItem(k) == null) localStorage.setItem(k, o[k]); });
    } catch (e) { }
  },
  save() {
    if (!this.B || !this.B.saveStore) return;
    try {
      if (localStorage.getItem('bj_name') == null) return;   // rien d'utile : ne pas écraser une bonne copie
      const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.indexOf('bj_') === 0) o[k] = localStorage.getItem(k); }
      this.B.saveStore(JSON.stringify(o));
    } catch (e) { }
  },
};
Sauvegarde.restore();
document.addEventListener('visibilitychange', () => { if (document.hidden) Sauvegarde.save(); });
