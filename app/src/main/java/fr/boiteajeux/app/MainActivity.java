package fr.boiteajeux.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ActivityInfo;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.graphics.Color;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.UUID;

public class MainActivity extends Activity {

    private static final int PORT = 47777;

    private WebView web;
    private FrameLayout root;
    private GameServer server;
    private NsdHelper nsd;
    private Updater updater;
    private WebBundle bundle;
    private volatile boolean booted, visible;
    private TiltSensor tilt;
    private final MicLevel mic = new MicLevel();
    private final ColorCamera camera = new ColorCamera();
    private String invite = "";   // ami dont on vient de toucher l'invitation
    private String project = "";
    private String go = "";       // page à ouvrir après avoir touché une annonce
    private boolean tv;   // Android TV / Google TV : l'appli sert d'écran télé

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        w.setStatusBarColor(Color.parseColor("#2b1d5c"));
        w.setNavigationBarColor(Color.parseColor("#1b1240"));

        tv = isTelevision();
        if (tv) setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);

        nsd = new NsdHelper(this);
        android.content.SharedPreferences sp = getSharedPreferences("jeux", MODE_PRIVATE);
        bundle = new WebBundle(getFilesDir(), new WebBundle.Prefs() {
            @Override public int get(String k) { return sp.getInt(k, 0); }
            @SuppressLint("ApplySharedPref") @Override public void set(String k, int v) { sp.edit().putInt(k, v).commit(); }
        }, BuildConfig.VERSION_CODE, BuildConfig.VERSION_NAME, BuildConfig.NATIVE_LEVEL);
        updater = new Updater(this, bundle, this::js);
        if (BuildConfig.TEST_BUILD) WebView.setWebContentsDebuggingEnabled(true);

        root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#2b1d5c"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#2b1d5c"));
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // marges pour l'encoche / le clavier (affichage bord à bord)
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
            } else {
                v.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(), insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        tilt = new TiltSensor(this);
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        loadGames();
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.requestFocus();
        hideBars();
        updater.onIntent(getIntent());
        if (savedInstanceState == null) onInvite(getIntent());
    }

    /** Charge les jeux : la version téléchargée si elle est plus récente, sinon ceux de l'appli. */
    private void loadGames() {
        bundle.select(BuildConfig.VERSION_NAME);
        booted = false;
        web.loadUrl(bundle.downloaded() ? android.net.Uri.fromFile(bundle.file("index.html")).toString() : "file:///android_asset/www/index.html");
        if (bundle.downloaded()) watchBoot(bundle.code(), 0);
    }

    /** Les jeux téléchargés doivent afficher le menu en moins de 25 s (appli à l'écran), sinon retour à ceux d'origine. */
    private void watchBoot(int code, int seconds) {
        root.postDelayed(() -> {
            if (booted || isFinishing() || isDestroyed() || !bundle.downloaded() || bundle.code() != code) return;
            int s = seconds + (visible ? 1 : 0);
            if (s < 25) { watchBoot(code, s); return; }
            bundle.fail();
            loadGames();
        }, 1000);
    }

    /** Un fichier des jeux : téléchargé s'il y en a, sinon celui de l'appli. */
    private java.io.InputStream openGame(String path) throws java.io.IOException {
        java.io.File f = bundle.file(path);
        return f != null ? new java.io.FileInputStream(f) : getAssets().open("www/" + path);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        updater.onIntent(intent);
        onInvite(intent);
    }

    /** Ouverture par une notification d'invitation : la page rejoindra le salon de cet ami dès qu'elle est connectée. */
    private void onInvite(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String uid = i.getStringExtra(Invitations.EXTRA);
        if (BuildConfig.TEST_BUILD && i.hasExtra("essai")) { Invitations.show(this, i.getStringExtra("essai"), "Lucie", "🐻"); return; }
        String g = i.getStringExtra(Invitations.GO);
        if (BuildConfig.TEST_BUILD && i.hasExtra("essaiNote")) { Invitations.note(this, "msg", i.getStringExtra("essaiNote"), "💬 Lucie t'a écrit", "Touche pour lire."); return; }
        if (Invitations.goodGo(g)) {
            i.removeExtra(Invitations.GO);
            synchronized (this) { go = g; }
            Invitations.clear(this, g);
            js("window.__go && window.__go()");
            return;
        }
        if (!Invitations.goodUid(uid)) return;
        i.removeExtra(Invitations.EXTRA);
        synchronized (this) { invite = uid; }
        Invitations.clear(this);
        js("window.__invite && window.__invite()");
    }

    /** Réponse à pushStart, dans window.__push({ ok, token, err }). */
    private void pushAnswer(String token, String err) {
        JSONObject o = new JSONObject();
        try { o.put("ok", token != null); if (token != null) o.put("token", token); if (err != null) o.put("err", err); } catch (Exception ignored) { }
        js("window.__push && window.__push(" + JSONObject.quote(o.toString()) + ")");
    }

    private boolean isTelevision() {
        android.app.UiModeManager m = (android.app.UiModeManager) getSystemService(Context.UI_MODE_SERVICE);
        return (m != null && m.getCurrentModeType() == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION)
                || getPackageManager().hasSystemFeature("android.software.leanback");
    }

    private void hideBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.systemBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideBars();
            if (tv) web.requestFocus();   // les touches de la télécommande doivent arriver à la page
        }
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__back ? window.__back() : false)", v -> {
            if (!"true".equals(v)) finish();
        });
    }

    @Override
    protected void onPause() {
        super.onPause();
        visible = false;
        tilt.pause();
        mic.pause();
        camera.pause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        tilt.resume();
        mic.resume();
        camera.resume();
    }

    private static String permission(String kind) {
        return "mic".equals(kind) ? android.Manifest.permission.RECORD_AUDIO : "cam".equals(kind) ? android.Manifest.permission.CAMERA
                : "notif".equals(kind) && Build.VERSION.SDK_INT >= 33 ? "android.permission.POST_NOTIFICATIONS" : null;
    }

    /** ok : accordée ; ask : à demander ; blocked : à changer dans les réglages ; none : absent de cet appareil. */
    private String permState(String kind) {
        if ("notif".equals(kind) && Invitations.allowed(this)) return "ok";
        final String p = permission(kind);
        if (p == null) return "blocked";   // notifications coupées dans les réglages, avant Android 13
        if (checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED) return "notif".equals(kind) ? "blocked" : "ok";
        boolean refused = getSharedPreferences("autorisations", MODE_PRIVATE).getBoolean(p, false);
        return refused && !shouldShowRequestPermissionRationale(p) ? "blocked" : "ask";
    }

    private void answer(String kind, boolean ok) {
        js("window.__perm && window.__perm('" + kind + "'," + ok + ")");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] names, int[] res) {
        super.onRequestPermissionsResult(code, names, res);
        // refusée : si Android ne la proposera plus, la page des autorisations enverra vers les réglages
        for (int i = 0; i < names.length && i < res.length; i++)
            if (res[i] != android.content.pm.PackageManager.PERMISSION_GRANTED) getSharedPreferences("autorisations", MODE_PRIVATE).edit().putBoolean(names[i], true).apply();
        if (code == 74) answer("notif", Invitations.allowed(this));
        if (code == 73) {
            if (Invitations.allowed(this)) Invitations.enable(getApplicationContext(), project, this::pushAnswer);
            else pushAnswer(null, "refus");
        }
        if (code == 71 || code == 72) answer(code == 71 ? "mic" : "cam", res.length > 0 && res[0] == android.content.pm.PackageManager.PERMISSION_GRANTED);
    }

    @Override
    protected void onDestroy() {
        tilt.stop();
        mic.stop();
        camera.stop();
        stopHosting();
        nsd.stopDiscovery();
        web.destroy();
        super.onDestroy();
    }

    private synchronized void stopHosting() {
        nsd.unregister();
        if (server != null) {
            server.stop();
            server = null;
        }
    }

    private void js(String code) {
        runOnUiThread(() -> web.evaluateJavascript(code, null));
    }

    /** Adresse IPv4 locale (WiFi ou point d'accès). */
    static String localIp() {
        java.util.List<String> l = localIps();
        return l.isEmpty() ? "127.0.0.1" : l.get(0);
    }

    /** Adresses IPv4 locales, la plus probable en premier (WiFi / point d'accès avant le reste). */
    static java.util.List<String> localIps() {
        final java.util.Map<String, Integer> sc = new java.util.HashMap<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String n = ni.getName().toLowerCase();
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    int score = 0;
                    if (a.isSiteLocalAddress()) score += 2;
                    if (n.startsWith("wlan")) score += 4;
                    if (n.startsWith("ap") || n.startsWith("swlan") || n.contains("softap")) score += 3;
                    if (n.startsWith("rmnet") || n.startsWith("ccmni") || n.startsWith("tun") || n.startsWith("v4-") || n.startsWith("dummy")) score -= 5;
                    if (score >= 0) sc.put(a.getHostAddress(), score);
                }
            }
        } catch (Exception ignored) { }
        java.util.List<String> l = new java.util.ArrayList<>(sc.keySet());
        Collections.sort(l, (x, y) -> sc.get(y) - sc.get(x));
        return l;
    }

    /** Fonctions appelées depuis le JavaScript (window.AndroidBridge). */
    public class Bridge {

        @JavascriptInterface
        public String startHost(String roomName) {
            JSONObject r = new JSONObject();
            try {
                synchronized (MainActivity.this) {
                    stopHosting();
                    String key = UUID.randomUUID().toString();
                    server = new GameServer(MainActivity.this::openGame, key);
                    int port = server.start(PORT);
                    nsd.register(roomName == null || roomName.isEmpty() ? "Salon" : roomName, port);
                    r.put("ok", true);
                    r.put("ip", localIp());
                    r.put("ips", new org.json.JSONArray(localIps()));
                    r.put("port", port);
                    r.put("key", key);
                }
            } catch (Exception e) {
                try { r.put("ok", false); r.put("err", String.valueOf(e.getMessage())); } catch (Exception ignored) { }
            }
            return r.toString();
        }

        @JavascriptInterface
        public void stopHost() {
            stopHosting();
        }

        @JavascriptInterface
        public String getRepo() {
            return BuildConfig.UPDATE_REPO;
        }

        // fichiers de données lisibles par la page (ex. questions/quiz.csv) ; rien d'autre
        @JavascriptInterface
        public String readAsset(String name) {
            if (name == null || !name.matches("questions/[A-Za-z0-9_-]+\\.csv")) return "";
            try (java.io.InputStream in = openGame(name)) {
                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return out.toString("UTF-8");
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public String getVersion() {
            return bundle.version();
        }

        /** La page a démarré : les jeux téléchargés sont bons. */
        @JavascriptInterface
        public void bootOk() {
            booted = true;
            bundle.ok();
        }

        /** Télécharge les jeux seuls, sans installation ; réponse dans window.__onWebUpdate. */
        @JavascriptInterface
        public void fetchWeb() {
            updater.fetchWeb();
        }

        /** Passe tout de suite aux jeux téléchargés (la page est rechargée). */
        @JavascriptInterface
        public void applyWeb() {
            if (bundle.ready() == 0) return;
            stopHosting();
            runOnUiThread(MainActivity.this::loadGames);
        }

        /** Copie de secours des réglages (prénom, records, amis) dans le stockage privé de l'appli. */
        @JavascriptInterface
        public void saveStore(String json) {
            if (json == null || json.length() > 4000000) return;
            synchronized (bundle) {
                java.io.File t = new java.io.File(getFilesDir(), "reglages.tmp");
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(t)) {
                    o.write(json.getBytes(java.nio.charset.StandardCharsets.UTF_8));
                    o.getFD().sync();
                } catch (Exception e) { return; }
                t.renameTo(new java.io.File(getFilesDir(), "reglages.json"));
            }
        }

        @JavascriptInterface
        public String loadStore() {
            try (java.io.InputStream in = new java.io.FileInputStream(new java.io.File(getFilesDir(), "reglages.json"))) {
                return WebBundle.text(in);
            } catch (Exception e) {
                return "";
            }
        }

        @JavascriptInterface
        public void checkUpdate() {
            updater.check();
        }

        @JavascriptInterface
        public void downloadUpdate() {
            updater.downloadAndInstall();
        }

        @JavascriptInterface
        public String getIp() {
            return localIp();
        }

        @JavascriptInterface
        public void startDiscovery() {
            nsd.discover(new NsdHelper.Listener() {
                @Override public void onFound(String name, String host, int port) {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("name", name);
                        o.put("host", host);
                        o.put("port", port);
                        js("window.__onRoomFound && window.__onRoomFound(" + JSONObject.quote(o.toString()) + ")");
                    } catch (Exception ignored) { }
                }

                @Override public void onLost(String name) {
                    js("window.__onRoomLost && window.__onRoomLost(" + JSONObject.quote(name) + ")");
                }
            });
        }

        @JavascriptInterface
        public void stopDiscovery() {
            nsd.stopDiscovery();
        }

        /** Invité : faire passer tout le trafic de l'appli par le WiFi (utile sur un point d'accès sans internet,
         *  sinon Android envoie les connexions vers les données mobiles). false = revenir au réseau par défaut. */
        @JavascriptInterface
        public void useWifi(boolean on) {
            try {
                ConnectivityManager cm = (ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                if (cm == null) return;
                if (!on) { cm.bindProcessToNetwork(null); return; }
                for (Network n : cm.getAllNetworks()) {
                    NetworkCapabilities c = cm.getNetworkCapabilities(n);
                    if (c != null && c.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) { cm.bindProcessToNetwork(n); return; }
                }
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public boolean isTv() { return tv; }

        @JavascriptInterface
        public void setOrientation(String mode) {
            if (tv) return;
            // « lock » : garder le sens actuel (course au volant : l'écran ne doit pas basculer quand on penche)
            final int o = "lock".equals(mode) ? ActivityInfo.SCREEN_ORIENTATION_LOCKED : "landscape".equals(mode) ? ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE : ActivityInfo.SCREEN_ORIENTATION_PORTRAIT;
            runOnUiThread(() -> { if (getRequestedOrientation() != o) setRequestedOrientation(o); });
        }

        /** Inclinaison du téléphone (voir TiltSensor). */
        @JavascriptInterface
        public boolean hasTilt() { return !tv && tilt.available(); }

        @JavascriptInterface
        public void startTilt() { tilt.start(); }

        @JavascriptInterface
        public void stopTilt() { tilt.stop(); }

        /** Degrés, positif vers la droite ; 999 tant qu'il n'y a pas de mesure. */
        @JavascriptInterface
        public float getTilt() { return tilt.angle(); }

        /** Gravité, secousse, rotation (voir TiltSensor.motion). */
        @JavascriptInterface
        public String getMotion() { return tilt.motion(); }

        @JavascriptInterface
        public boolean hasMic() { return !tv && getPackageManager().hasSystemFeature("android.hardware.microphone"); }

        @JavascriptInterface
        public boolean hasCam() { return !tv && ColorCamera.available(); }

        /** Demande l'autorisation « mic » ou « cam » ; la réponse arrive dans window.__perm(genre, accordée). */
        @JavascriptInterface
        public void askPerm(String kind) {
            final String p = permission(kind);
            if ("notif".equals(kind) && (p == null || Invitations.allowed(MainActivity.this))) { answer(kind, Invitations.allowed(MainActivity.this)); return; }
            if (p == null) return;
            if (checkSelfPermission(p) == android.content.pm.PackageManager.PERMISSION_GRANTED) { answer(kind, true); return; }
            runOnUiThread(() -> requestPermissions(new String[]{p}, "mic".equals(kind) ? 71 : "cam".equals(kind) ? 72 : 74));
        }

        /** Où en est chaque autorisation, sans rien demander : { notif, mic, cam, install }. */
        @JavascriptInterface
        public String permState() {
            JSONObject o = new JSONObject();
            try {
                o.put("notif", tv ? "none" : MainActivity.this.permState("notif"));
                o.put("mic", hasMic() ? MainActivity.this.permState("mic") : "none");
                o.put("cam", hasCam() ? MainActivity.this.permState("cam") : "none");
                o.put("install", Build.VERSION.SDK_INT < 26 ? "none" : getPackageManager().canRequestPackageInstalls() ? "ok" : "ask");
            } catch (Exception ignored) { }
            return o.toString();
        }

        /** Ouvre la page des réglages Android qui correspond. */
        @JavascriptInterface
        public void permSettings(String kind) {
            if ("notif".equals(kind)) { pushSettings(); return; }
            android.net.Uri me = android.net.Uri.parse("package:" + getPackageName());
            try {
                startActivity(new Intent("install".equals(kind) && Build.VERSION.SDK_INT >= 26 ? android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES : android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, me).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception e) {
                try { startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception ignored) { }
            }
        }

        @JavascriptInterface
        public void startMic() { if (checkSelfPermission(permission("mic")) == android.content.pm.PackageManager.PERMISSION_GRANTED) mic.start(); }

        @JavascriptInterface
        public void stopMic() { mic.stop(); }

        @JavascriptInterface
        public float getMic() { return mic.level(); }

        @JavascriptInterface
        public void startCam() { runOnUiThread(() -> { if (checkSelfPermission(permission("cam")) == android.content.pm.PackageManager.PERMISSION_GRANTED) camera.start(); }); }

        @JavascriptInterface
        public void stopCam() { runOnUiThread(camera::stop); }

        @JavascriptInterface
        public String getCam() { return camera.take(); }

        /** Recevoir les invitations appli fermée. project : identité du projet Google (JSON, donnée par le relais) ; ask : demander l'autorisation si besoin. */
        @JavascriptInterface
        public void pushStart(String p, boolean ask) {
            if (tv || p == null || p.length() > 2000) { pushAnswer(null, "projet"); return; }
            project = p;
            if (Invitations.allowed(MainActivity.this)) { Invitations.enable(getApplicationContext(), p, MainActivity.this::pushAnswer); return; }
            if (ask && Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != android.content.pm.PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 73));
            else pushAnswer(null, "refus");
        }

        @JavascriptInterface
        public void pushStop() { Invitations.disable(getApplicationContext()); }

        /** Réglages Android des notifications de l'appli (autorisation déjà refusée). */
        @JavascriptInterface
        public void pushSettings() {
            try {
                Intent i = Build.VERSION.SDK_INT >= 26
                        ? new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())
                        : new Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getPackageName()));
                startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } catch (Exception ignored) { }
        }

        /** Ami dont l'invitation vient d'être touchée, une seule fois ; vide sinon. */
        @JavascriptInterface
        public String takeInvite() {
            synchronized (MainActivity.this) { String u = invite; invite = ""; return u; }
        }

        /** Page demandée par une annonce touchée (« msg:identifiant »), une seule fois ; vide sinon. */
        @JavascriptInterface
        public String takeGo() {
            synchronized (MainActivity.this) { String g = go; go = ""; return g; }
        }

        @JavascriptInterface
        public void clearNote(String tag) { if (Invitations.goodGo(tag)) Invitations.clear(MainActivity.this, tag); }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(Math.max(10, ms), VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(ms);
            } catch (Exception ignored) { }
        }
    }
}
