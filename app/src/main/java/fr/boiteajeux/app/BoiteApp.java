package fr.boiteajeux.app;

import android.app.Application;

/** Google peut démarrer l'appli seulement pour livrer une notification : tout doit être prêt sans écran. */
public class BoiteApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Invitations.init(this);
    }
}
