package fr.boiteajeux.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;
import android.view.WindowManager;

/** Inclinaison du téléphone façon volant, en degrés : positif = vers la droite, 0 = droit.
 *  Marche téléphone debout (on le tourne comme un volant) ou à plat (on penche un côté). */
class TiltSensor implements SensorEventListener {
    static final float NONE = 999f;

    private final SensorManager manager;
    private final WindowManager windows;
    private final Sensor sensor;
    private final boolean raw;             // accéléromètre seul : il faut lisser
    private final float[] g = new float[3];
    private boolean primed, wanted, running;
    private volatile float angle = NONE;

    @SuppressWarnings("deprecation")
    TiltSensor(Context c) {
        manager = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        windows = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        // « gravité » : gyroscope et accéléromètre déjà combinés par Android
        Sensor s = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_GRAVITY);
        raw = s == null;
        sensor = s != null || manager == null ? s : manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
    }

    boolean available() { return sensor != null; }

    float angle() { return angle; }

    synchronized void start() { wanted = true; register(); }

    synchronized void stop() { wanted = false; unregister(); }

    /** L'appli passe en arrière-plan, puis revient. */
    synchronized void pause() { unregister(); }

    synchronized void resume() { if (wanted) register(); }

    private void register() {
        if (running || sensor == null) return;
        primed = false;
        running = manager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME);
    }

    private void unregister() {
        if (running) manager.unregisterListener(this);
        running = false;
        angle = NONE;
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onSensorChanged(SensorEvent e) {
        float k = raw && primed ? 0.2f : 1f;
        for (int i = 0; i < 3; i++) g[i] += (e.values[i] - g[i]) * k;
        primed = true;
        double n = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
        if (n < 1) return;
        float x;   // composante vers la droite de l'écran, selon le sens où il est tourné
        switch (windows.getDefaultDisplay().getRotation()) {
            case Surface.ROTATION_90: x = -g[1]; break;
            case Surface.ROTATION_180: x = -g[0]; break;
            case Surface.ROTATION_270: x = g[1]; break;
            default: x = g[0];
        }
        angle = (float) Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, -x / n))));
    }

    @Override
    public void onAccuracyChanged(Sensor s, int accuracy) { }
}
