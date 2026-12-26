package fr.boiteajeux.app;

import android.graphics.ImageFormat;
import android.graphics.Rect;
import android.graphics.SurfaceTexture;
import android.graphics.YuvImage;
import android.hardware.Camera;
import android.os.SystemClock;
import android.util.Base64;

import java.io.ByteArrayOutputStream;
import java.util.List;

/** Appareil photo arrière pour la Chasse aux couleurs : petite image et couleur du centre.
 *  Les images restent en mémoire le temps d'être affichées : rien n'est enregistré ni envoyé. */
@SuppressWarnings("deprecation")   // l'ancienne API suffit et marche sur tous les téléphones visés
class ColorCamera {
    private Camera cam;
    private SurfaceTexture texture;
    private boolean wanted;
    private long last;
    private volatile String frame = "";

    static boolean available() {
        try { return Camera.getNumberOfCameras() > 0; } catch (Exception e) { return false; }
    }

    /** « r,v,b,rotation,jpeg en base64 », ou vide s'il n'y a pas de nouvelle image. */
    String take() { String f = frame; frame = ""; return f; }

    synchronized void start() { wanted = true; open(); }

    synchronized void stop() { wanted = false; close(); }

    synchronized void pause() { close(); }

    synchronized void resume() { if (wanted) open(); }

    private void open() {
        if (cam != null) return;
        try {
            int id = 0;
            Camera.CameraInfo info = new Camera.CameraInfo();
            for (int i = 0; i < Camera.getNumberOfCameras(); i++) {
                Camera.getCameraInfo(i, info);
                if (info.facing == Camera.CameraInfo.CAMERA_FACING_BACK) { id = i; break; }
            }
            Camera.getCameraInfo(id, info);
            final int rot = info.facing == Camera.CameraInfo.CAMERA_FACING_BACK ? info.orientation : (360 - info.orientation) % 360;
            cam = Camera.open(id);
            Camera.Parameters p = cam.getParameters();
            Camera.Size best = null;
            for (Camera.Size s : p.getSupportedPreviewSizes()) {   // la plus petite d'au moins 320 de large
                if (s.width >= 320 && (best == null || s.width * s.height < best.width * best.height)) best = s;
            }
            if (best != null) p.setPreviewSize(best.width, best.height);
            p.setPreviewFormat(ImageFormat.NV21);
            List<String> f = p.getSupportedFocusModes();
            if (f != null && f.contains(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE)) p.setFocusMode(Camera.Parameters.FOCUS_MODE_CONTINUOUS_PICTURE);
            cam.setParameters(p);
            final Camera.Size size = cam.getParameters().getPreviewSize();
            final int w = size.width, h = size.height;
            texture = new SurfaceTexture(10);
            cam.setPreviewTexture(texture);
            cam.addCallbackBuffer(new byte[w * h * 3 / 2]);
            cam.setPreviewCallbackWithBuffer((data, c) -> {
                long now = SystemClock.elapsedRealtime();
                if (now - last >= 85) { last = now; frame = encode(data, w, h, rot); }
                c.addCallbackBuffer(data);
            });
            cam.startPreview();
        } catch (Exception e) {
            close();
        }
    }

    private static String encode(byte[] d, int w, int h, int rot) {
        int half = Math.min(w, h) / 14, cx = w / 2, cy = h / 2, n = 0;   // petit carré au centre
        long r = 0, g = 0, b = 0;
        for (int y = cy - half; y < cy + half; y += 2) {
            for (int x = cx - half; x < cx + half; x += 2) {
                int uv = w * h + (y >> 1) * w + (x & ~1);
                float l = d[y * w + x] & 255, v = (d[uv] & 255) - 128, u = (d[uv + 1] & 255) - 128;
                r += clamp(l + 1.402f * v); g += clamp(l - 0.344f * u - 0.714f * v); b += clamp(l + 1.772f * u);
                n++;
            }
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        new YuvImage(d, ImageFormat.NV21, w, h, null).compressToJpeg(new Rect(0, 0, w, h), 60, out);
        n = Math.max(1, n);
        return r / n + "," + g / n + "," + b / n + "," + rot + "," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    private static int clamp(float v) { return v < 0 ? 0 : v > 255 ? 255 : (int) v; }

    private void close() {
        if (cam != null) {
            try { cam.setPreviewCallbackWithBuffer(null); cam.stopPreview(); } catch (Exception ignored) { }
            cam.release();
            cam = null;
        }
        if (texture != null) { texture.release(); texture = null; }
        frame = "";
    }
}
