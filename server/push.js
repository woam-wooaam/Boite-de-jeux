/* Notifications d'invitation (service de Google, « Firebase Cloud Messaging »), sans dépendance.
   Tout vient de deux fichiers .json déposés dans le dossier firebase/ :
     - google-services.json : l'identité du projet, transmise aux applis (elle n'est pas secrète) ;
     - la clé du compte de service : SECRÈTE, elle ne quitte jamais ce serveur et n'est jamais affichée. */
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const PKG = 'fr.boiteajeux.app';
const b64 = (x) => Buffer.from(x).toString('base64url');

module.exports = function (dir) {
  let app = null, key = null, bearer = null, until = 0, wait = null;
  try {
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.json'))) {
      let j; try { j = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { console.error('Notifications : ' + f + ' illisible (' + (e.code || 'JSON invalide') + ')'); continue; }
      if (j.type === 'service_account' && j.private_key && j.client_email && j.project_id) key = j;
      else if (j.project_info && Array.isArray(j.client)) {
        const c = j.client.find(c => c.client_info && c.client_info.android_client_info && c.client_info.android_client_info.package_name === PKG);
        if (!c) { console.error('Notifications : ' + f + ' ne contient pas l\'appli ' + PKG); continue; }
        app = { apiKey: c.api_key[0].current_key, appId: c.client_info.mobilesdk_app_id, projectId: j.project_info.project_id, sender: String(j.project_info.project_number) };
      }
    }
  } catch (e) { if (e.code !== 'ENOENT') console.error('Notifications : dossier illisible (' + e.code + ')'); }
  if (app && key && app.projectId !== key.project_id) { console.error('Notifications : les deux fichiers viennent de projets différents'); app = null; }
  const ready = !!(app && key);
  console.log('Notifications : ' + (ready ? 'actives (projet ' + app.projectId + ')' : 'inactives (' + (!app && !key ? 'aucun fichier dans firebase/' : !key ? 'clé du compte de service absente' : 'google-services.json absent') + ')'));

  async function auth() {
    if (bearer && Date.now() < until) return bearer;
    if (wait) return wait;
    wait = (async () => {
      const t = Math.floor(Date.now() / 1000), aud = key.token_uri || 'https://oauth2.googleapis.com/token';
      const body = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud, iat: t, exp: t + 3600 }));
      const jwt = body + '.' + crypto.sign('RSA-SHA256', Buffer.from(body), key.private_key).toString('base64url');
      const r = await fetch(aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }), signal: AbortSignal.timeout(8000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.access_token) throw new Error('clé refusée par Google (' + r.status + ' ' + (j.error || '') + ')');
      bearer = j.access_token; until = Date.now() + ((+j.expires_in || 3600) - 300) * 1000; return bearer;
    })();
    try { return await wait; } finally { wait = null; }
  }

  // renvoie 'ok', 'parti' (ce téléphone ne reçoit plus rien : adresse à oublier) ou 'raté'
  async function send(token, data, ttl) {
    if (!ready) return 'raté';
    try {
      const r = await fetch((process.env.FCM_URL || 'https://fcm.googleapis.com') + '/v1/projects/' + encodeURIComponent(key.project_id) + '/messages:send', {
        method: 'POST', headers: { authorization: 'Bearer ' + await auth(), 'content-type': 'application/json' }, signal: AbortSignal.timeout(8000),
        body: JSON.stringify({ message: { token, data, android: { priority: 'HIGH', ttl: (ttl || 1800) + 's' } } }),
      });
      if (r.ok) return 'ok';
      const j = await r.json().catch(() => ({})), code = ((((j.error || {}).details || []).find(d => d.errorCode) || {}).errorCode) || (j.error || {}).status || r.status;
      if (r.status === 401) bearer = null;
      console.error('Notification non envoyée : ' + code);
      return code === 'UNREGISTERED' || code === 'SENDER_ID_MISMATCH' ? 'parti' : 'raté';
    } catch (e) { console.error('Notification non envoyée : ' + e.message); return 'raté'; }
  }
  return { ready, app: ready ? app : null, send };
};
