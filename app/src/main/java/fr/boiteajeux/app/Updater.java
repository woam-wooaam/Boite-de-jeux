package fr.boiteajeux.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Mises à jour depuis les releases GitHub du dépôt (BuildConfig.UPDATE_REPO).
 * Chaque release s'appelle vX.Y.Z+N : X.Y.Z = version SemVer, N = versionCode (métadonnée de build SemVer).
 * Le +N doit rester à la fin : toutes les applis déjà installées s'en servent pour détecter une mise à jour. L'APK est téléchargé puis installé
 * avec PackageInstaller (Android demande confirmation à l'utilisateur).
 */
public class Updater {

    public interface Js {
        void run(String code);
    }

    static final String ACTION_INSTALL = "fr.boiteajeux.app.INSTALL_STATUS";

    private final Activity act;
    private final Js js;
    private volatile String apkUrl;
    private volatile long apkSize;
    private volatile boolean busy;

    public Updater(Activity act, Js js) {
        this.act = act;
        this.js = js;
    }

    // ------------------------------------------------------------ vérification

    public void check() {
        new Thread(() -> {
            JSONObject out = new JSONObject();
            try {
                out.put("current", BuildConfig.VERSION_NAME);
                out.put("currentCode", BuildConfig.VERSION_CODE);
                HttpURLConnection c = open("https://api.github.com/repos/" + BuildConfig.UPDATE_REPO + "/releases/latest");
                c.setRequestProperty("Accept", "application/vnd.github+json");
                int code = c.getResponseCode();
                if (code == 404) throw new IOException("aucune version publiée (ou dépôt privé)");
                if (code != 200) throw new IOException("GitHub a répondu " + code);
                JSONObject rel = new JSONObject(readText(c.getInputStream()));
                String tag = rel.optString("tag_name", "");
                int latest = codeFromTag(tag);
                String url = null;
                long size = 0;
                JSONArray assets = rel.optJSONArray("assets");
                if (assets != null) {
                    for (int i = 0; i < assets.length(); i++) {
                        JSONObject a = assets.getJSONObject(i);
                        if (a.optString("name", "").toLowerCase().endsWith(".apk")) {
                            url = a.optString("browser_download_url", null);
                            size = a.optLong("size", 0);
                            break;
                        }
                    }
                }
                apkUrl = url;
                apkSize = size;
                out.put("latest", tag.replaceFirst("^v", "").replaceFirst("\\+.*$", ""));
                out.put("latestCode", latest);
                out.put("notes", rel.optString("body", ""));
                out.put("size", size);
                out.put("available", url != null && latest > BuildConfig.VERSION_CODE);
            } catch (Exception e) {
                try { out.put("error", String.valueOf(e.getMessage())); } catch (Exception ignored) { }
            }
            js.run("window.__onUpdate && window.__onUpdate(" + JSONObject.quote(out.toString()) + ")");
        }, "bj-update-check").start();
    }

    /** "v1.2.0+97" -> 97 (et l'ancien format "v1.0.12" -> 12) */
    static int codeFromTag(String tag) {
        String digits = tag.replaceAll(".*?(\\d+)$", "$1");
        try { return Integer.parseInt(digits); } catch (NumberFormatException e) { return -1; }
    }

    // ------------------------------------------------- téléchargement + install

    public void downloadAndInstall() {
        if (busy) return;
        final String url = apkUrl;
        if (url == null) { state("error", "Vérifie d'abord les mises à jour."); return; }
        if (Build.VERSION.SDK_INT >= 26 && !act.getPackageManager().canRequestPackageInstalls()) {
            state("permission", "Autorise « Boîte à Jeux » à installer des applis, reviens puis appuie à nouveau sur Mettre à jour.");
            act.runOnUiThread(() -> {
                try {
                    act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName())));
                } catch (Exception e) {
                    // certaines télés n'ont pas cet écran : on ouvre les réglages et on indique le chemin
                    state("permission", "Dans les réglages : Applis ▸ Sécurité et restrictions ▸ Sources inconnues, autorise « Boîte à Jeux », puis reviens appuyer sur Mettre à jour.");
                    try { act.startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (Exception ignored) { }
                }
            });
            return;
        }
        busy = true;
        new Thread(() -> {
            File f = new File(act.getCacheDir(), "update.apk");
            try {
                download(url, f);
                verify(f);
                state("installing", "Installation…");
                install(f);
            } catch (Exception e) {
                state("error", "Échec : " + e.getMessage());
            } finally {
                busy = false;
            }
        }, "bj-update-dl").start();
    }

    private void download(String url, File dest) throws IOException {
        HttpURLConnection c = open(url);
        int code = c.getResponseCode();
        if (code != 200) throw new IOException("téléchargement impossible (" + code + ")");
        long total = c.getContentLengthLong() > 0 ? c.getContentLengthLong() : apkSize;
        long done = 0;
        int lastPct = -1;
        try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(dest)) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                done += n;
                int pct = total > 0 ? (int) (done * 100 / total) : -1;
                if (pct != lastPct && (pct - lastPct >= 2 || pct == 100)) {
                    lastPct = pct;
                    js.run("window.__onUpdateProgress && window.__onUpdateProgress(" + pct + ")");
                }
            }
        }
    }

    @SuppressWarnings("deprecation")
    private void verify(File f) throws IOException {
        PackageInfo pi = act.getPackageManager().getPackageArchiveInfo(f.getAbsolutePath(), 0);
        if (pi == null) throw new IOException("fichier APK invalide");
        if (!act.getPackageName().equals(pi.packageName)) throw new IOException("ce n'est pas la Boîte à Jeux");
        long vc = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
        if (vc <= BuildConfig.VERSION_CODE) throw new IOException("version pas plus récente");
    }

    private void install(File f) throws IOException {
        PackageInstaller pi = act.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(act.getPackageName());
        int id = pi.createSession(params);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (OutputStream out = s.openWrite("base.apk", 0, f.length()); InputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            Intent i = new Intent(act, MainActivity.class).setAction(ACTION_INSTALL);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent p = PendingIntent.getActivity(act, 4242, i, flags);
            s.commit(p.getIntentSender());
        }
    }

    /** Résultat renvoyé par PackageInstaller (via onNewIntent de MainActivity). */
    @SuppressWarnings("deprecation")
    public boolean onIntent(Intent intent) {
        if (intent == null || !ACTION_INSTALL.equals(intent.getAction())) return false;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = Build.VERSION.SDK_INT >= 33
                    ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class)
                    : intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                act.startActivity(confirm);
            }
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            state("done", "Mise à jour installée !");
        } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) {
            state("error", "Installation annulée.");
        } else {
            String msg = intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE);
            if (Build.VERSION.SDK_INT < 26 && status == PackageInstaller.STATUS_FAILURE_BLOCKED)
                msg = "active « Sources inconnues » dans Réglages ▸ Sécurité, puis réessaie.";
            if (status == PackageInstaller.STATUS_FAILURE_CONFLICT || status == PackageInstaller.STATUS_FAILURE_INCOMPATIBLE)
                msg = "signature différente : désinstalle l'ancienne version une fois, puis installe la nouvelle depuis GitHub.";
            state("error", "Échec de l'installation : " + (msg != null ? msg : "erreur " + status));
        }
        return true;
    }

    // ------------------------------------------------------------------ outils

    private void state(String st, String msg) {
        try {
            JSONObject o = new JSONObject();
            o.put("state", st);
            o.put("msg", msg);
            js.run("window.__onUpdateState && window.__onUpdateState(" + JSONObject.quote(o.toString()) + ")");
        } catch (Exception ignored) { }
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(10000);
        c.setReadTimeout(20000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "BoiteAJeux/" + BuildConfig.VERSION_NAME);
        return c;
    }

    private static String readText(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }
}
