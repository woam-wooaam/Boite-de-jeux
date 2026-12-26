package fr.boiteajeux.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.view.Surface;
import android.view.WindowManager;

import java.util.Locale;

/** Mouvements du téléphone pour les jeux : inclinaison, secousses, rotation.
 *  Repère de l'écran tel qu'il est tourné : x vers la droite, y vers le haut, z vers le joueur. */
class TiltSensor implements SensorEventListener {
    static final float NONE = 999f;

    private final SensorManager manager;
    private final WindowManager windows;
    private final Sensor gravity, accel, gyro;
    private final boolean raw;             // pas de capteur « gravité » : on lisse l'accéléromètre
    private final float[] g = new float[3];
    private boolean primed, wanted, running;
    private volatile float angle = NONE;
    private volatile float gx, gy, gz;     // direction du haut, en g
    private float shake, spin;             // maximum depuis la dernière lecture
    private double yaw;                    // rotation à plat cumulée, en degrés, sens horaire positif
    private long lastGyro;

    @SuppressWarnings("deprecation")
    TiltSensor(Context c) {
        manager = (SensorManager) c.getSystemService(Context.SENSOR_SERVICE);
        windows = (WindowManager) c.getSystemService(Context.WINDOW_SERVICE);
        gravity = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_GRAVITY);
        accel = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        gyro = manager == null ? null : manager.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        raw = gravity == null;
    }

    boolean available() { return gravity != null || accel != null; }

    /** Inclinaison façon volant, en degrés : positif vers la droite. */
    float angle() { return angle; }

    /** « gx,gy,gz,secousse,rotation,cap,gyro » ; vide tant qu'il n'y a pas de mesure. */
    String motion() {
        if (angle == NONE) return "";
        float sh, sp; double y;
        synchronized (g) { sh = shake; sp = spin; y = yaw; shake = 0; spin = 0; }
        return String.format(Locale.US, "%.3f,%.3f,%.3f,%.2f,%.2f,%.1f,%d", gx, gy, gz, sh, sp, y, gyro != null ? 1 : 0);
    }

    synchronized void start() { wanted = true; register(); }

    synchronized void stop() { wanted = false; unregister(); }

    /** L'appli passe en arrière-plan, puis revient. */
    synchronized void pause() { unregister(); }

    synchronized void resume() { if (wanted) register(); }

    private void register() {
        if (running || !available()) return;
        primed = false; lastGyro = 0;
        for (Sensor s : new Sensor[]{gravity, accel, gyro}) {
            if (s != null) running |= manager.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME);
        }
    }

    private void unregister() {
        if (running) manager.unregisterListener(this);
        running = false;
        angle = NONE;
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onSensorChanged(SensorEvent e) {
        float[] v = e.values;
        int type = e.sensor.getType();
        if (type == Sensor.TYPE_GYROSCOPE) {
            float n = (float) Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
            synchronized (g) {
                spin = Math.max(spin, n);
                if (lastGyro != 0) yaw -= Math.toDegrees(v[2]) * (e.timestamp - lastGyro) * 1e-9;
            }
            lastGyro = e.timestamp;
            return;
        }
        if (type == Sensor.TYPE_ACCELEROMETER) {
            if (primed) {
                float a = v[0] - g[0], b = v[1] - g[1], c = v[2] - g[2];
                synchronized (g) { shake = Math.max(shake, (float) Math.sqrt(a * a + b * b + c * c)); }
            }
            if (!raw) return;
        }
        float k = raw && primed ? 0.15f : 1f;
        for (int i = 0; i < 3; i++) g[i] += (v[i] - g[i]) * k;
        primed = true;
        float n = (float) Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]);
        if (n < 1) return;
        float x, y;   // selon le sens où l'écran est tourné
        switch (windows.getDefaultDisplay().getRotation()) {
            case Surface.ROTATION_90: x = -g[1]; y = g[0]; break;
            case Surface.ROTATION_180: x = -g[0]; y = -g[1]; break;
            case Surface.ROTATION_270: x = g[1]; y = -g[0]; break;
            default: x = g[0]; y = g[1];
        }
        gx = x / n; gy = y / n; gz = g[2] / n;
        angle = (float) Math.toDegrees(Math.asin(Math.max(-1, Math.min(1, -gx))));
    }

    @Override
    public void onAccuracyChanged(Sensor s, int accuracy) { }
}
