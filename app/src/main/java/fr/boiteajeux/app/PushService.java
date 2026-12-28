package fr.boiteajeux.app;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/** Message reçu du relais par le service de Google, même appli fermée. */
public class PushService extends FirebaseMessagingService {
    @Override
    public void onMessageReceived(RemoteMessage msg) {
        Map<String, String> d = msg.getData();
        // annonce générale : le relais donne le titre, le texte et la page à ouvrir (« Lucie t'a écrit »)
        if ("note".equals(d.get("t"))) { Invitations.note(this, d.get("go"), d.get("uid"), d.get("title"), d.get("text")); return; }
        if (!"invite".equals(d.get("t"))) return;
        try {
            // téléphone resté éteint : l'invitation n'a plus d'intérêt
            if (System.currentTimeMillis() - msg.getSentTime() > Invitations.LIFE && msg.getSentTime() > 0) return;
        } catch (Exception ignored) { }
        Invitations.show(this, d.get("uid"), d.get("name"), d.get("av"));
    }

    // une nouvelle adresse est redemandée et envoyée au relais à chaque ouverture de l'appli (js/invitations.js)
    @Override
    public void onNewToken(String token) { }
}
