package fr.boiteajeux.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;

import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;

import org.json.JSONObject;

/**
 * Invitations d'amis reçues appli fermée (service de notification de Google).
 * Rien n'est activé tant que le joueur ne l'a pas demandé. L'identité du projet Google vient du relais :
 * elle est gardée sur le téléphone, et l'appli n'a pas besoin d'être recompilée pour en changer.
 */
final class Invitations {
    static final String CHANNEL = "invitations";
    static final String EXTRA = "invite";
    static final String MESSAGES = "messages";
    static final String GO = "go";   // « msg:identifiant » : page à ouvrir
    static final long LIFE = 30 * 60 * 1000L;   // une invitation reste affichée une demi-heure

    interface Result { void done(String token, String error); }

    private Invitations() { }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("invitations", Context.MODE_PRIVATE);
    }

    /** Prépare le service si le joueur l'a déjà activé. */
    static synchronized boolean init(Context c) {
        try {
            if (!FirebaseApp.getApps(c).isEmpty()) return true;
            String s = prefs(c).getString("projet", "");
            if (s.isEmpty()) return false;
            JSONObject o = new JSONObject(s);
            FirebaseApp.initializeApp(c, new FirebaseOptions.Builder()
                    .setApiKey(o.getString("apiKey")).setApplicationId(o.getString("appId"))
                    .setProjectId(o.getString("projectId")).setGcmSenderId(o.getString("sender")).build());
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    static boolean allowed(Context c) { return allowed(c, CHANNEL); }

    private static boolean allowed(Context c, String channel) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) return false;
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (m == null || !m.areNotificationsEnabled()) return false;
        if (Build.VERSION.SDK_INT < 26) return true;
        NotificationChannel ch = m.getNotificationChannel(channel);
        return ch == null || ch.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    /** Active la réception et demande l'adresse de ce téléphone à Google. */
    static void enable(Context c, String project, Result r) {
        try {
            String old = prefs(c).getString("projet", "");
            if (!old.equals(project)) {
                prefs(c).edit().putString("projet", project).apply();
                for (FirebaseApp a : FirebaseApp.getApps(c)) a.delete();
            }
            if (!init(c)) { r.done(null, "projet"); return; }
            FirebaseMessaging f = FirebaseMessaging.getInstance();
            f.setAutoInitEnabled(true);
            f.getToken().addOnCompleteListener(t -> {
                if (t.isSuccessful() && t.getResult() != null) r.done(t.getResult(), null);
                else r.done(null, "google");
            });
        } catch (Exception e) {
            r.done(null, "google");
        }
    }

    static void disable(Context c) {
        try {
            if (init(c)) {
                FirebaseMessaging f = FirebaseMessaging.getInstance();
                f.setAutoInitEnabled(false);
                f.deleteToken();
            }
        } catch (Exception ignored) { }
        prefs(c).edit().remove("projet").apply();
    }

    static boolean goodUid(String u) {
        return u != null && u.matches("[0-9a-f]{12}");
    }

    private static String clean(String s, int max) {
        if (s == null) return "";
        s = s.replaceAll("\\p{Cntrl}", "").trim();
        return s.length() > max ? s.substring(0, max) : s;
    }

    /** Affiche « Lucie t'invite à jouer ! ». */
    static void show(Context c, String uid, String name, String avatar) {
        if (!goodUid(uid)) return;
        name = clean(name, 16);
        post(c, CHANNEL, uid, new Intent(c, MainActivity.class).putExtra(EXTRA, uid), LIFE,
                (clean(avatar, 8) + " " + (name.isEmpty() ? "Un ami" : name) + " t'invite à jouer !").trim(), "Touche pour rejoindre son salon.");
    }

    static boolean goodGo(String g) {
        return g != null && g.matches("[a-z]{2,8}:[0-9a-f]{12}");
    }

    /** Annonce du relais, par exemple « Lucie t'a écrit ». */
    static void note(Context c, String go, String uid, String title, String text) {
        String g = go + ":" + uid;
        title = clean(title, 60);
        if (!goodGo(g) || title.isEmpty()) return;
        post(c, MESSAGES, g, new Intent(c, MainActivity.class).putExtra(GO, g), 24 * 60 * 60 * 1000L, title, clean(text, 120));
    }

    @SuppressWarnings("deprecation")
    private static void post(Context c, String channel, String tag, Intent i, long life, String title, String text) {
        if (!allowed(c, channel)) return;
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b;
        if (Build.VERSION.SDK_INT >= 26) {
            boolean inv = CHANNEL.equals(channel);
            NotificationChannel ch = new NotificationChannel(channel, inv ? "Invitations à jouer" : "Messages", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription(inv ? "Quand un ami t'invite et que l'appli est fermée" : "Quand un ami t'écrit et que l'appli est fermée");
            ch.enableVibration(true);
            m.createNotificationChannel(ch);
            b = new Notification.Builder(c, channel).setTimeoutAfter(life);
        } else {
            b = new Notification.Builder(c).setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        }
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        PendingIntent p = PendingIntent.getActivity(c, tag.hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        b.setSmallIcon(R.drawable.ic_notif).setColor(0xFF4B2C91)
                .setContentTitle(title)
                .setContentText(text)
                .setContentIntent(p).setAutoCancel(true).setCategory(Notification.CATEGORY_SOCIAL)
                .setVisibility(Notification.VISIBILITY_PRIVATE);
        m.notify(tag, 1, b.build());
    }

    /** Conversation ouverte : sa notification ne sert plus. */
    static void clear(Context c, String tag) {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (m != null) m.cancel(tag, 1);
    }

    /** L'appli est ouverte depuis une invitation : les autres notifications ne servent plus. */
    static void clear(Context c) {
        NotificationManager m = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (m != null) m.cancelAll();
    }
}
