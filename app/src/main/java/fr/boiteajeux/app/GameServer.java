package fr.boiteajeux.app;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Petit serveur HTTP + WebSocket sans dépendance, lancé par le téléphone hôte.
 *
 * - HTTP : sert les fichiers du jeu (pour qu'un appareil sans l'app puisse jouer dans son navigateur).
 * - WebSocket /ws : relais entre la page de l'hôte (role=host&key=...) et les invités.
 *
 * Protocole (texte) :
 *   hôte -> serveur : "A<json>" à tous, "T<id>|<json>" à un invité, "K<id>" expulser
 *   serveur -> hôte : "J<id>" arrivée, "L<id>" départ, "M<id>|<json>" message d'un invité
 *   invité <-> serveur : JSON brut
 */
public class GameServer {

    public interface Assets {
        InputStream open(String path) throws IOException;
    }

    private static final String WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11";
    private static final int MAX_FRAME = 4 * 1024 * 1024;

    private final Assets assets;
    private final String key;
    private ServerSocket serverSocket;
    private volatile boolean running;
    private volatile Conn host;
    private final Map<Integer, Conn> clients = new ConcurrentHashMap<>();
    private final AtomicInteger ids = new AtomicInteger(1);

    public GameServer(Assets assets, String key) {
        this.assets = assets;
        this.key = key;
    }

    /** Démarre sur le premier port libre à partir de preferredPort. Retourne le port. */
    public synchronized int start(int preferredPort) throws IOException {
        IOException last = null;
        for (int p = preferredPort; p < preferredPort + 20; p++) {
            try {
                ServerSocket ss = new ServerSocket();
                ss.setReuseAddress(true);
                ss.bind(new InetSocketAddress(p));
                serverSocket = ss;
                break;
            } catch (IOException e) {
                last = e;
            }
        }
        if (serverSocket == null) throw last != null ? last : new IOException("aucun port libre");
        running = true;
        Thread t = new Thread(this::acceptLoop, "bj-accept");
        t.setDaemon(true);
        t.start();
        return serverSocket.getLocalPort();
    }

    public int getPort() {
        return serverSocket != null ? serverSocket.getLocalPort() : -1;
    }

    public synchronized void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) { }
        Conn h = host;
        if (h != null) h.close();
        for (Conn c : clients.values()) c.close();
        clients.clear();
        host = null;
    }

    private void acceptLoop() {
        while (running) {
            try {
                final Socket s = serverSocket.accept();
                Thread t = new Thread(() -> handle(s), "bj-conn");
                t.setDaemon(true);
                t.start();
            } catch (IOException e) {
                if (!running) return;
            }
        }
    }

    // ------------------------------------------------------------------ HTTP

    private void handle(Socket s) {
        try {
            s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            String head = readHead(in);
            if (head == null) { s.close(); return; }
            String[] lines = head.split("\r\n");
            String[] req = lines[0].split(" ");
            if (req.length < 2) { s.close(); return; }
            Map<String, String> headers = new HashMap<>();
            for (int i = 1; i < lines.length; i++) {
                int c = lines[i].indexOf(':');
                if (c > 0) headers.put(lines[i].substring(0, c).trim().toLowerCase(Locale.ROOT), lines[i].substring(c + 1).trim());
            }
            String target = req[1];
            String path = target, query = "";
            int q = target.indexOf('?');
            if (q >= 0) { path = target.substring(0, q); query = target.substring(q + 1); }

            String upgrade = headers.get("upgrade");
            if (upgrade != null && upgrade.equalsIgnoreCase("websocket") && path.equals("/ws")) {
                websocket(s, in, headers, parseQuery(query));
            } else {
                serveFile(s, path);
            }
        } catch (Exception e) {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    private static String readHead(InputStream in) throws IOException {
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        int state = 0;
        while (buf.size() < 16384) {
            int b = in.read();
            if (b < 0) return null;
            buf.write(b);
            if ((state == 0 || state == 2) && b == '\r') state++;
            else if ((state == 1 || state == 3) && b == '\n') state++;
            else state = (b == '\r') ? 1 : 0;
            if (state == 4) return new String(buf.toByteArray(), StandardCharsets.ISO_8859_1);
        }
        return null;
    }

    private static Map<String, String> parseQuery(String q) {
        Map<String, String> m = new HashMap<>();
        for (String part : q.split("&")) {
            int e = part.indexOf('=');
            try {
                if (e > 0) m.put(URLDecoder.decode(part.substring(0, e), "UTF-8"), URLDecoder.decode(part.substring(e + 1), "UTF-8"));
            } catch (Exception ignored) { }
        }
        return m;
    }

    private void serveFile(Socket s, String path) throws IOException {
        OutputStream out = s.getOutputStream();
        try {
            path = URLDecoder.decode(path, "UTF-8");
            if (path.equals("/") || path.isEmpty()) path = "/index.html";
            if (path.contains("..")) throw new IOException("chemin interdit");
            byte[] body;
            try (InputStream f = assets.open(path.substring(1))) {
                body = readAll(f);
            }
            String hdr = "HTTP/1.1 200 OK\r\nContent-Type: " + mime(path) + "\r\nContent-Length: " + body.length
                    + "\r\nCache-Control: no-cache\r\nConnection: close\r\n\r\n";
            out.write(hdr.getBytes(StandardCharsets.ISO_8859_1));
            out.write(body);
        } catch (IOException e) {
            byte[] body = "404".getBytes(StandardCharsets.UTF_8);
            out.write(("HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: " + body.length + "\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
            out.write(body);
        }
        out.flush();
        s.close();
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        return b.toByteArray();
    }

    private static String mime(String p) {
        String l = p.toLowerCase(Locale.ROOT);
        if (l.endsWith(".html")) return "text/html; charset=utf-8";
        if (l.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (l.endsWith(".css")) return "text/css; charset=utf-8";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".json")) return "application/json";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------- WebSocket

    private void websocket(Socket s, InputStream in, Map<String, String> headers, Map<String, String> query) throws Exception {
        String wsKey = headers.get("sec-websocket-key");
        if (wsKey == null) { s.close(); return; }
        MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
        String accept = base64(sha1.digest((wsKey.trim() + WS_GUID).getBytes(StandardCharsets.ISO_8859_1)));
        OutputStream out = s.getOutputStream();
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n").getBytes(StandardCharsets.ISO_8859_1));
        out.flush();

        boolean isHost = "host".equals(query.get("role")) && key.equals(query.get("key"));
        Conn c = new Conn(s, out, isHost ? 0 : ids.getAndIncrement(), isHost);
        if (isHost) {
            Conn old = host;
            host = c;
            if (old != null) old.close();
        } else {
            clients.put(c.id, c);
            Conn h = host;
            if (h != null) h.send("J" + c.id);
        }
        try {
            while (running) {
                String msg = readMessage(in, c);
                if (msg == null) break;
                if (c.isHost) fromHost(msg);
                else {
                    Conn h = host;
                    if (h != null) h.send("M" + c.id + "|" + msg);
                }
            }
        } catch (IOException ignored) {
        } finally {
            c.close();
            if (c.isHost) {
                if (host == c) {
                    host = null;
                    for (Conn cl : clients.values()) cl.close();
                    clients.clear();
                }
            } else if (clients.remove(c.id) != null) {
                Conn h = host;
                if (h != null) h.send("L" + c.id);
            }
        }
    }

    /** Base64 standard (java.util.Base64 n'existe qu'à partir d'Android 8). */
    static String base64(byte[] in) {
        final char[] T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();
        StringBuilder sb = new StringBuilder((in.length + 2) / 3 * 4);
        for (int i = 0; i < in.length; i += 3) {
            int b0 = in[i] & 0xff, b1 = i + 1 < in.length ? in[i + 1] & 0xff : 0, b2 = i + 2 < in.length ? in[i + 2] & 0xff : 0;
            int n = (b0 << 16) | (b1 << 8) | b2;
            sb.append(T[(n >> 18) & 63]).append(T[(n >> 12) & 63]);
            sb.append(i + 1 < in.length ? T[(n >> 6) & 63] : '=');
            sb.append(i + 2 < in.length ? T[n & 63] : '=');
        }
        return sb.toString();
    }

    private void fromHost(String msg) {
        if (msg.isEmpty()) return;
        char t = msg.charAt(0);
        if (t == 'A') {
            String body = msg.substring(1);
            for (Conn c : clients.values()) c.send(body);
        } else if (t == 'T') {
            int bar = msg.indexOf('|');
            if (bar < 0) return;
            try {
                Conn c = clients.get(Integer.parseInt(msg.substring(1, bar)));
                if (c != null) c.send(msg.substring(bar + 1));
            } catch (NumberFormatException ignored) { }
        } else if (t == 'K') {
            try {
                Conn c = clients.get(Integer.parseInt(msg.substring(1)));
                if (c != null) c.close();
            } catch (NumberFormatException ignored) { }
        }
    }

    /** Lit un message texte complet (gère fragments, ping, close). null = fermeture. */
    private static String readMessage(InputStream in, Conn c) throws IOException {
        ByteArrayOutputStream msg = new ByteArrayOutputStream();
        while (true) {
            int b0 = in.read();
            if (b0 < 0) return null;
            int b1 = in.read();
            if (b1 < 0) return null;
            boolean fin = (b0 & 0x80) != 0;
            int op = b0 & 0x0F;
            boolean masked = (b1 & 0x80) != 0;
            long len = b1 & 0x7F;
            if (len == 126) len = ((long) readByte(in) << 8) | readByte(in);
            else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | readByte(in); }
            if (len > MAX_FRAME || len < 0) return null;
            byte[] mask = new byte[4];
            if (masked) readFully(in, mask);
            byte[] data = new byte[(int) len];
            readFully(in, data);
            if (masked) for (int i = 0; i < data.length; i++) data[i] ^= mask[i & 3];
            switch (op) {
                case 0x8: return null;                       // close
                case 0x9: c.sendRaw(0x8A, data); continue;   // ping -> pong
                case 0xA: continue;                          // pong
                case 0x1: case 0x2: case 0x0:
                    msg.write(data, 0, data.length);
                    if (msg.size() > MAX_FRAME) return null;
                    if (fin) return new String(msg.toByteArray(), StandardCharsets.UTF_8);
                    continue;
                default: return null;
            }
        }
    }

    private static int readByte(InputStream in) throws IOException {
        int b = in.read();
        if (b < 0) throw new EOFException();
        return b;
    }

    private static void readFully(InputStream in, byte[] buf) throws IOException {
        int off = 0;
        while (off < buf.length) {
            int n = in.read(buf, off, buf.length - off);
            if (n < 0) throw new EOFException();
            off += n;
        }
    }

    /** Une connexion WebSocket : file d'envoi + thread d'écriture (ping toutes les 10 s). */
    private static final class Conn {
        final Socket socket;
        final OutputStream out;
        final int id;
        final boolean isHost;
        final BlockingQueue<byte[]> queue = new LinkedBlockingQueue<>();
        volatile boolean closed;
        private static final byte[] CLOSE = new byte[0];

        Conn(Socket socket, OutputStream out, int id, boolean isHost) {
            this.socket = socket;
            this.out = out;
            this.id = id;
            this.isHost = isHost;
            Thread w = new Thread(this::writeLoop, "bj-write-" + id);
            w.setDaemon(true);
            w.start();
        }

        void send(String text) {
            if (!closed) queue.offer(frame(0x81, text.getBytes(StandardCharsets.UTF_8)));
        }

        void sendRaw(int opByte, byte[] payload) {
            if (!closed) queue.offer(frame(opByte, payload));
        }

        static byte[] frame(int opByte, byte[] p) {
            int n = p.length;
            int hl = n < 126 ? 2 : (n < 65536 ? 4 : 10);
            byte[] f = new byte[hl + n];
            f[0] = (byte) opByte;
            if (n < 126) f[1] = (byte) n;
            else if (n < 65536) { f[1] = 126; f[2] = (byte) (n >> 8); f[3] = (byte) n; }
            else { f[1] = 127; for (int i = 0; i < 8; i++) f[2 + i] = (byte) ((long) n >> (56 - 8 * i)); }
            System.arraycopy(p, 0, f, hl, n);
            return f;
        }

        private void writeLoop() {
            try {
                while (!closed) {
                    byte[] f = queue.poll(10, TimeUnit.SECONDS);
                    if (f == CLOSE) break;
                    if (f == null) f = frame(0x89, new byte[0]); // ping de maintien
                    out.write(f);
                    // regrouper ce qui attend déjà
                    byte[] more;
                    while ((more = queue.poll()) != null) {
                        if (more == CLOSE) { closed = true; break; }
                        out.write(more);
                    }
                    out.flush();
                }
            } catch (Exception ignored) {
            } finally {
                closed = true;
                try { out.write(frame(0x88, new byte[0])); out.flush(); } catch (Exception ignored) { }
                try { socket.close(); } catch (IOException ignored) { }
            }
        }

        void close() {
            if (closed) return;
            closed = true;
            queue.offer(CLOSE);
            // le thread d'écriture ferme la socket ; on la ferme aussi pour débloquer la lecture
            new Thread(() -> {
                try { Thread.sleep(300); } catch (InterruptedException ignored) { }
                try { socket.close(); } catch (IOException ignored) { }
            }).start();
        }
    }
}
