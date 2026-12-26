package fr.boiteajeux.app;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;

/** Volume sonore du micro (0 à 100). Le son est mesuré puis jeté : rien n'est enregistré ni envoyé. */
class MicLevel {
    private static final int RATE = 16000;

    private volatile boolean wanted, running;
    private volatile float peak;
    private Thread thread;

    synchronized void start() { wanted = true; open(); }

    synchronized void stop() { wanted = false; running = false; thread = null; }

    synchronized void pause() { running = false; thread = null; }

    synchronized void resume() { if (wanted) open(); }

    /** Volume le plus fort depuis la dernière lecture, en décibels ramenés entre 0 et 100. */
    float level() { float p = peak; peak = 0; return p; }

    @SuppressLint("MissingPermission")   // l'autorisation est demandée avant (MainActivity.askPerm)
    private void open() {
        if (running) return;
        running = true;
        thread = new Thread(() -> {
            Thread me = Thread.currentThread();
            AudioRecord rec = null;
            try {
                int min = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                // « reconnaissance vocale » : sans correction automatique du volume
                rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, Math.max(min, 3200));
                if (rec.getState() != AudioRecord.STATE_INITIALIZED) return;
                rec.startRecording();
                short[] b = new short[400];   // 25 ms
                while (running && thread == me) {
                    int n = rec.read(b, 0, b.length);
                    if (n <= 0) break;
                    double sum = 0;
                    for (int i = 0; i < n; i++) sum += b[i] * (double) b[i];
                    double db = 20 * Math.log10(Math.max(1, Math.sqrt(sum / n)));   // 0 à 90
                    peak = Math.max(peak, (float) Math.min(100, db * 100 / 90));
                }
            } catch (Exception ignored) {
            } finally {
                if (rec != null) { try { rec.stop(); } catch (Exception ignored) { } rec.release(); }
                if (thread == me) running = false;
            }
        }, "micro");
        thread.start();
    }
}
