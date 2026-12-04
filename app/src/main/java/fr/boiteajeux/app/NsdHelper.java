package fr.boiteajeux.app;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.util.ArrayDeque;
import java.util.Deque;

/** Annonce et découverte des salons sur le WiFi local (mDNS / DNS-SD). */
public class NsdHelper {

    public interface Listener {
        void onFound(String name, String host, int port);
        void onLost(String name);
    }

    static final String TYPE = "_boiteajeux._tcp.";

    private final NsdManager nsd;
    private final WifiManager wifi;
    private NsdManager.RegistrationListener regListener;
    private NsdManager.DiscoveryListener discListener;
    private WifiManager.MulticastLock lock;
    private Listener listener;
    private final Deque<NsdServiceInfo> toResolve = new ArrayDeque<>();
    private boolean resolving;

    public NsdHelper(Context ctx) {
        nsd = (NsdManager) ctx.getSystemService(Context.NSD_SERVICE);
        wifi = (WifiManager) ctx.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
    }

    // ---------------------------------------------------------------- annonce

    public synchronized void register(String name, int port) {
        unregister();
        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceName(name);
        info.setServiceType(TYPE);
        info.setPort(port);
        regListener = new NsdManager.RegistrationListener() {
            @Override public void onServiceRegistered(NsdServiceInfo i) { }
            @Override public void onRegistrationFailed(NsdServiceInfo i, int err) { }
            @Override public void onServiceUnregistered(NsdServiceInfo i) { }
            @Override public void onUnregistrationFailed(NsdServiceInfo i, int err) { }
        };
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, regListener);
        } catch (Exception e) {
            regListener = null;
        }
    }

    public synchronized void unregister() {
        if (regListener != null) {
            try { nsd.unregisterService(regListener); } catch (Exception ignored) { }
            regListener = null;
        }
    }

    // ------------------------------------------------------------- découverte

    public synchronized void discover(Listener l) {
        stopDiscovery();
        listener = l;
        try {
            if (wifi != null) {
                lock = wifi.createMulticastLock("boiteajeux");
                lock.setReferenceCounted(false);
                lock.acquire();
            }
        } catch (Exception ignored) { }
        discListener = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) { }
            @Override public void onDiscoveryStopped(String type) { }
            @Override public void onStartDiscoveryFailed(String type, int err) { }
            @Override public void onStopDiscoveryFailed(String type, int err) { }

            @Override public void onServiceFound(NsdServiceInfo info) {
                if (info.getServiceType() != null && info.getServiceType().contains("_boiteajeux")) queueResolve(info);
            }

            @Override public void onServiceLost(NsdServiceInfo info) {
                Listener li = listener;
                if (li != null) li.onLost(info.getServiceName());
            }
        };
        try {
            nsd.discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, discListener);
        } catch (Exception e) {
            discListener = null;
        }
    }

    public synchronized void stopDiscovery() {
        listener = null;
        if (discListener != null) {
            try { nsd.stopServiceDiscovery(discListener); } catch (Exception ignored) { }
            discListener = null;
        }
        synchronized (toResolve) { toResolve.clear(); resolving = false; }
        if (lock != null) {
            try { lock.release(); } catch (Exception ignored) { }
            lock = null;
        }
    }

    // Android ne résout qu'un service à la fois : file d'attente
    private void queueResolve(NsdServiceInfo info) {
        synchronized (toResolve) {
            toResolve.add(info);
            if (resolving) return;
            resolving = true;
        }
        resolveNext();
    }

    @SuppressWarnings("deprecation")
    private void resolveNext() {
        NsdServiceInfo next;
        synchronized (toResolve) {
            next = toResolve.poll();
            if (next == null) { resolving = false; return; }
        }
        try {
            nsd.resolveService(next, new NsdManager.ResolveListener() {
                @Override public void onResolveFailed(NsdServiceInfo i, int err) { resolveNext(); }

                @Override public void onServiceResolved(NsdServiceInfo i) {
                    InetAddress a = i.getHost();
                    Listener li = listener;
                    if (a != null && li != null) {
                        String host = a.getHostAddress();
                        if (a instanceof Inet4Address || host.indexOf(':') < 0) li.onFound(i.getServiceName(), host, i.getPort());
                    }
                    resolveNext();
                }
            });
        } catch (Exception e) {
            resolveNext();
        }
    }
}
