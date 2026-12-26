// Noor Islam 10.9.4 — الإصدار يُقرأ من version.json (لا رقم ثابت هنا) مع تنزيل سريع وتحقق صارم من سلامة APK.
package com.noor.islam;

import android.app.Activity;
import java.util.Set;
import java.util.HashSet;
import java.io.ByteArrayOutputStream;
import org.json.JSONObject;
import org.json.JSONArray;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.app.NotificationCompat;
import android.widget.Toast;
import android.content.pm.Signature;
import android.content.SharedPreferences;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.MalformedURLException;
import java.net.URI;
import java.net.URL;
import java.util.Enumeration;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** تنزيل APK التحديث من داخل التطبيق والتحقق من سلامته ثم فتح شاشة التثبيت. */
final class Updater {
    private static volatile boolean busy = false;
    private static final int BUFFER_SIZE = 512 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 45000;
    private static final int MAX_DOWNLOAD_ATTEMPTS = 5;

    private static final String REPO = "abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4";
    private static final String APK_PREFIX = "https://github.com/" + REPO + "/releases/download/";
    static final String EXTRA_UPDATE = "noor_update_now";
    private static final int NOTIFY_ID = 100904;

    private Updater() {}

    static final class Release {
        final String version, apkUrl; final long code;
        Release(String version, long code, String apkUrl) { this.version = version; this.code = code; this.apkUrl = apkUrl; }
    }

    /** يقرأ version.json من main ثم Releases API احتياطاً. يُستدعى خارج خيط الواجهة فقط. */
    static Release fetchLatest() throws Exception {
        try {
            JSONObject j = new JSONObject(httpText("https://raw.githubusercontent.com/" + REPO + "/main/version.json?t=" + System.currentTimeMillis()));
            return new Release(j.getString("version"), j.getLong("versionCode"), j.getString("apkUrl"));
        } catch (Exception first) {
            JSONObject j = new JSONObject(httpText("https://api.github.com/repos/" + REPO + "/releases/latest"));
            String v = j.getString("tag_name").replaceFirst("^v", "");
            String[] p = v.split("\\.");
            long code = Integer.parseInt(p[0]) * 10000L + Integer.parseInt(p[1]) * 100L + Integer.parseInt(p[2]);
            JSONArray assets = j.getJSONArray("assets");
            for (int i = 0; i < assets.length(); i++) {
                JSONObject a = assets.getJSONObject(i);
                if ("Noor-Islam-Android.apk".equals(a.getString("name"))) return new Release(v, code, a.getString("browser_download_url"));
            }
            throw first;
        }
    }

    private static String httpText(String url) throws Exception {
        HttpURLConnection c = openHttp(new URL(url));
        c.setUseCaches(false);
        c.setConnectTimeout(6000);
        c.setReadTimeout(8000);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setRequestProperty("User-Agent", "NoorIslam-Android");
        try (InputStream in = new BufferedInputStream(c.getInputStream(), 16384); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[16384];
            int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
            return out.toString("UTF-8");
        } finally {
            c.disconnect();
        }
    }

    private static long installedCode(Context c) throws Exception {
        PackageInfo p = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    /** فحص صامت: إشعار «حدّث الآن» عند وجود إصدار أحدث (مرة واحدة يومياً لكل إصدار). */
    static void checkAsync(Context context, final Runnable done) {
        final Context c = context.getApplicationContext();
        new Thread(() -> {
            try {
                Release r = fetchLatest();
                if (r.code > installedCode(c)) notifyUpdate(c, r);
            } catch (Throwable t) {
                android.util.Log.w("noor", "update check", t);
            } finally {
                if (done != null) done.run();
            }
        }, "noor-update-check").start();
    }

    private static void notifyUpdate(Context c, Release r) {
        if (!NotificationManagerCompat.from(c).areNotificationsEnabled()) return;
        SharedPreferences sp = c.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE);
        String key = r.code + ":" + (System.currentTimeMillis() / 86400000L);
        if (key.equals(sp.getString("update_notified", ""))) return;
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (open == null) return;
        open.putExtra(EXTRA_UPDATE, true);
        open.addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, NOTIFY_ID, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Channels.ensure(c);
        try {
            NotificationManagerCompat.from(c).notify(NOTIFY_ID, new NotificationCompat.Builder(c, Channels.UPDATE)
                    .setSmallIcon(android.R.drawable.stat_sys_download_done)
                    .setContentTitle("يوجد تحديث " + r.version)
                    .setContentText("اضغط «حدّث الآن» للتنزيل والتثبيت فوق نسختك الحالية")
                    .setContentIntent(pi)
                    .addAction(android.R.drawable.stat_sys_download, "حدّث الآن", pi)
                    .setAutoCancel(true)
                    .build());
            sp.edit().putString("update_notified", key).apply();
        } catch (SecurityException e) {
            android.util.Log.w("noor", "notify", e);
        }
    }

    /** إجراء «حدّث الآن» القادم من الإشعار. */
    static void startLatest(final Activity a) {
        new Thread(() -> {
            try {
                Release r = fetchLatest();
                if (r.code > installedCode(a)) a.runOnUiThread(() -> start(a, r.apkUrl));
            } catch (Throwable t) {
                android.util.Log.w("noor", "start latest", t);
                a.runOnUiThread(() -> Toast.makeText(a, "تعذّر الوصول إلى التحديث، حاول لاحقاً", Toast.LENGTH_LONG).show());
            }
        }, "noor-update-latest").start();
    }

    static boolean canInstall(Activity a) {
        return Build.VERSION.SDK_INT < 26 || a.getPackageManager().canRequestPackageInstalls();
    }

    static void openInstallPermission(Activity a) {
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + a.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Throwable t) {
            android.util.Log.w("noor", "install perm", t);
        }
    }

    static void start(final Activity a, final String url) {
        if (busy) return;
        if (url == null || !url.startsWith(APK_PREFIX)) {
            android.util.Log.w("noor", "invalid apk url prefix: " + url);
            js(a, "download_failed", 0);
            return;
        }
        if (!canInstall(a)) {
            js(a, "need_permission", 0);
            openInstallPermission(a);
            return;
        }
        busy = true;
        new Thread(() -> {
            File dir = new File(a.getExternalFilesDir(null), "updates");
            File tempOut = new File(dir, "update-" + Integer.toHexString(url.hashCode()) + ".apk.part");
            File out = new File(dir, "Noor-Islam-update.apk");
            String failState = "download_failed";
            try {
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new RuntimeException("cannot create updates dir");
                }
                deleteIfExists(out);

                File[] old = dir.listFiles();
                if (old != null) for (File f : old) if (!f.equals(tempOut)) deleteIfExists(f);

                boolean downloadedOk = false;
                for (int attempt = 1; attempt <= MAX_DOWNLOAD_ATTEMPTS && !downloadedOk; attempt++) {
                    try {
                        if (attempt > 1) Thread.sleep(Math.min(5000L, 1000L * attempt));
                        downloadResumable(a, url, tempOut);
                        if (isValidApk(a, tempOut)) {
                            downloadedOk = true;
                        } else {
                            failState = "bad_apk";
                            android.util.Log.w("noor", "apk invalid on attempt " + attempt + ", size=" + tempOut.length());
                            deleteIfExists(tempOut);
                        }
                    } catch (Throwable attemptErr) {
                        failState = "download_failed";
                        android.util.Log.w("noor", "download attempt " + attempt + " failed", attemptErr);
                    }
                }
                if (!downloadedOk) {
                    js(a, failState, 0);
                    return;
                }
                if (!sameSigner(a, tempOut)) {
                    deleteIfExists(tempOut);
                    js(a, "bad_signature", 0);
                    a.runOnUiThread(() -> Toast.makeText(a, "توقيع التحديث لا يطابق النسخة المثبتة — لم يُثبَّت", Toast.LENGTH_LONG).show());
                    return;
                }

                if (!moveFile(tempOut, out)) {
                    throw new RuntimeException("failed to move apk into place");
                }

                js(a, "installing", 100);
                try {
                    installWithSession(a, out);
                } catch (Throwable st) {
                    android.util.Log.w("noor", "session install failed, falling back to intent", st);
                    installWithIntent(a, out);
                }
            } catch (Throwable t) {
                android.util.Log.w("noor", "update failed", t);
                js(a, "error", 0);
            } finally {
                busy = false;
            }
        }, "noor-update").start();
    }

    private static void installWithIntent(Activity a, File out) {
        Uri uri = FileProvider.getUriForFile(a, a.getPackageName() + ".noorfp", out);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            for (ResolveInfo ri : a.getPackageManager().queryIntentActivities(i, PackageManager.MATCH_DEFAULT_ONLY)) {
                a.grantUriPermission(ri.activityInfo.packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        } catch (Throwable ignored) {}
        a.startActivity(i);
    }

    private static void installWithSession(final Activity a, final File apk) throws Exception {
        final Context app = a.getApplicationContext();
        final PackageInstaller pi = app.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app.getPackageName());
        params.setSize(apk.length());
        final int sessionId = pi.createSession(params);
        final String action = app.getPackageName() + ".NOOR_INSTALL_RESULT";

        BroadcastReceiver receiver = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent intent) {
                int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (confirm != null) {
                        confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { c.startActivity(confirm); } catch (Throwable t) { android.util.Log.w("noor", "confirm start", t); }
                    }
                    return;
                }
                try { c.unregisterReceiver(this); } catch (Throwable ignored) {}
                if (status != PackageInstaller.STATUS_SUCCESS) {
                    android.util.Log.w("noor", "install status " + status + ": " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                    if (status != PackageInstaller.STATUS_FAILURE_ABORTED) {
                        try { installWithIntent(a, apk); return; } catch (Throwable t) { android.util.Log.w("noor", "intent fallback", t); }
                    }
                    js(a, "error", 0);
                }
            }
        };
        IntentFilter filter = new IntentFilter(action);
        if (Build.VERSION.SDK_INT >= 33) {
            app.registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            app.registerReceiver(receiver, filter);
        }

        PackageInstaller.Session session = pi.openSession(sessionId);
        try {
            try (InputStream in = new BufferedInputStream(new FileInputStream(apk), BUFFER_SIZE);
                 OutputStream os = new BufferedOutputStream(session.openWrite("noor-update.apk", 0, apk.length()), BUFFER_SIZE)) {
                byte[] buf = new byte[BUFFER_SIZE];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                }
                os.flush();
                session.fsync(os);
            }
            Intent cb = new Intent(action).setPackage(app.getPackageName());
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pend = PendingIntent.getBroadcast(app, sessionId, cb, flags);
            session.commit(pend.getIntentSender());
        } catch (Throwable t) {
            try { session.abandon(); } catch (Throwable ignored) {}
            try { app.unregisterReceiver(receiver); } catch (Throwable ignored) {}
            throw t instanceof Exception ? (Exception) t : new RuntimeException(t);
        } finally {
            try { session.close(); } catch (Throwable ignored) {}
        }
    }

    private static HttpURLConnection openHttp(URL url) throws Exception {
        return (HttpURLConnection) url.openConnection();
    }

    private static URL toUrl(String urlStr) {
        try {
            return URI.create(urlStr).toURL();
        } catch (MalformedURLException | IllegalArgumentException e) {
            return null;
        }
    }

    private static void downloadResumable(Activity a, String urlStr, File out) throws Exception {
        URL target = toUrl(urlStr);
        if (target == null) throw new MalformedURLException("invalid url");

        long existing = out.exists() ? out.length() : 0L;
        HttpURLConnection c = openHttp(target);
        c.setInstanceFollowRedirects(true);
        c.setConnectTimeout(CONNECT_TIMEOUT_MS);
        c.setReadTimeout(READ_TIMEOUT_MS);
        c.setRequestProperty("User-Agent", "Mozilla/5.0");
        c.setRequestProperty("Accept-Encoding", "identity");
        if (existing > 0) {
            c.setRequestProperty("Range", "bytes=" + existing + "-");
        }

        try {
            int code = c.getResponseCode();
            boolean append = false;
            long total = -1L;
            long got = 0L;

            if (code == 416 && existing > 0) {
                if (isValidApk(a, out)) return;
                deleteIfExists(out);
                throw new RuntimeException("stale partial file");
            }

            if (code == HttpURLConnection.HTTP_PARTIAL && existing > 0) {
                append = true;
                got = existing;
                String cr = c.getHeaderField("Content-Range");
                if (cr != null && cr.contains("/")) {
                    try {
                        total = Long.parseLong(cr.substring(cr.indexOf('/') + 1).trim());
                    } catch (NumberFormatException ignored) {}
                }
            } else if (code / 100 == 2) {
                append = false;
                existing = 0L;
                long len = c.getContentLengthLong();
                total = len > 0 ? len : -1L;
            } else {
                throw new RuntimeException("http " + code);
            }

            int lastPct = -1;
            try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
                 FileOutputStream fos = new FileOutputStream(out, append);
                 BufferedOutputStream os = new BufferedOutputStream(fos, BUFFER_SIZE)) {
                byte[] buf = new byte[BUFFER_SIZE];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                    got += n;
                    int pct = total > 0 ? (int) Math.min(99L, (got * 100L) / total) : -1;
                    if (pct > lastPct) {
                        lastPct = pct;
                        js(a, "downloading", pct);
                    }
                }
                os.flush();
                fos.getFD().sync();
            }

            if (total > 0 && got != total) {
                throw new RuntimeException("incomplete download " + got + "/" + total);
            }
            if (total > 0) {
                js(a, "downloading", 99);
            }
        } finally {
            c.disconnect();
        }
    }

    private static boolean isValidApk(Activity a, File f) {
        try {
            if (f == null || !f.exists() || f.length() < 1_000_000) return false;
            boolean hasManifest = false;
            try (ZipFile z = new ZipFile(f)) {
                ZipEntry manifest = z.getEntry("AndroidManifest.xml");
                hasManifest = manifest != null;
                if (!hasManifest) return false;
                Enumeration<? extends ZipEntry> entries = z.entries();
                while (entries.hasMoreElements()) {
                    ZipEntry ze = entries.nextElement();
                    if (ze.isDirectory()) continue;
                    try (InputStream es = z.getInputStream(ze)) {
                        byte[] probe = new byte[4096];
                        while (es.read(probe) > 0) { /* تحقق من سلامة ضغط الإدخال */ }
                    }
                }
            }

            PackageInfo pi = a.getPackageManager().getPackageArchiveInfo(f.getAbsolutePath(), 0);
            if (pi == null || !a.getPackageName().equals(pi.packageName)) return false;

            long newCode = Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            PackageInfo cur = a.getPackageManager().getPackageInfo(a.getPackageName(), 0);
            long curCode = Build.VERSION.SDK_INT >= 28 ? cur.getLongVersionCode() : cur.versionCode;
            if (newCode <= curCode) {
                android.util.Log.w("noor", "update versionCode not newer: " + newCode + " <= " + curCode);
                return false;
            }
            return true;
        } catch (Throwable t) {
            android.util.Log.w("noor", "apk validation failed", t);
            return false;
        }
    }

    private static boolean moveFile(File src, File dst) {
        if (src.renameTo(dst)) return true;
        try (FileInputStream fis = new FileInputStream(src);
             BufferedInputStream in = new BufferedInputStream(fis, BUFFER_SIZE);
             FileOutputStream fos = new FileOutputStream(dst);
             BufferedOutputStream out = new BufferedOutputStream(fos, BUFFER_SIZE)) {
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            out.flush();
            fos.getFD().sync();
            deleteIfExists(src);
            return true;
        } catch (Throwable t) {
            android.util.Log.w("noor", "copy fallback failed", t);
            deleteIfExists(dst);
            return false;
        }
    }

    private static Set<String> signers(PackageInfo p) {
        Set<String> out = new HashSet<>();
        if (p == null) return out;
        Signature[] sigs = null;
        if (Build.VERSION.SDK_INT >= 28 && p.signingInfo != null) sigs = p.signingInfo.getApkContentsSigners();
        if (sigs == null) sigs = p.signatures;
        if (sigs != null) for (Signature x : sigs) out.add(x.toCharsString());
        return out;
    }

    @SuppressWarnings("deprecation")
    private static boolean sameSigner(Context c, File apk) throws Exception {
        int flags = PackageManager.GET_SIGNATURES;
        if (Build.VERSION.SDK_INT >= 28) flags |= PackageManager.GET_SIGNING_CERTIFICATES;
        PackageManager pm = c.getPackageManager();
        Set<String> fresh = signers(pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags));
        return fresh.isEmpty() || fresh.equals(signers(pm.getPackageInfo(c.getPackageName(), flags)));
    }

    private static void deleteIfExists(File f) {
        if (f != null && f.exists()) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    private static void js(final Activity a, final String state, final int pct) {
        a.runOnUiThread(() -> {
            try {
                if (a instanceof com.getcapacitor.BridgeActivity) {
                    WebView wv = ((com.getcapacitor.BridgeActivity) a).getBridge().getWebView();
                    wv.evaluateJavascript("window.__noorUpd&&window.__noorUpd('" + state + "'," + pct + ")", null);
                }
            } catch (Throwable ignored) {}
        });
    }
}
