// Noor Islam — الإصدار يُقرأ من version.json مع تحميل أسرع وحماية من التلف.
package com.noor.islam;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.IntentSender;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.MalformedURLException;
import java.net.URI;
import java.net.URL;
import java.util.HashSet;
import java.util.Set;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** تنزيل APK التحديث من داخل التطبيق والتحقق من سلامته ثم فتح شاشة التثبيت. */
final class Updater {
    private static volatile boolean busy = false;
    private static volatile long lastHandoffMs = 0L; // يمنع فتح المثبّت مرتين متتاليتين
    private static final int BUFFER_SIZE = 512 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 12000;
    private static final int READ_TIMEOUT_MS = 30000;
    private static final int MAX_DOWNLOAD_ATTEMPTS = 5;

    private static final String REPO = "abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.10.0";
    private static final String APK_PREFIX = "https://github.com/" + REPO + "/releases/download/";
    // الاسم الجديد للمستودع إن أعيدت تسميته (القديم يظل يعمل بإعادة التوجيه)
    private static final String APK_PREFIX_RENAMED = "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.5/releases/download/";
    // رابط version.json يبقى على v10.9.4 لتوافق النسخ القديمة
    private static final String APK_PREFIX_OLD = "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/download/";
    private static final String APK_PREFIX_PREV = "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.7/releases/download/";
    private static final String APK_PREFIX_998 = "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.8/releases/download/";
    static final String EXTRA_UPDATE = "noor_update_now";
    private static final int NOTIFY_ID = 100904;

    private Updater() {}

    static final class Release {
        final String version, apkUrl;
        final long code;
        Release(String version, long code, String apkUrl) {
            this.version = version;
            this.code = code;
            this.apkUrl = apkUrl;
        }
    }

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
                if ("Noor-Islam-Android.apk".equals(a.getString("name"))) {
                    return new Release(v, code, a.getString("browser_download_url"));
                }
            }
            throw first;
        }
    }

    private static String httpText(String url) throws Exception {
        HttpURLConnection c = openHttp(new URL(url));
        c.setInstanceFollowRedirects(true);
        c.setUseCaches(false);
        c.setConnectTimeout(6000);
        c.setReadTimeout(8000);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setRequestProperty("User-Agent", "NoorIslam-Android");
        try (InputStream in = new BufferedInputStream(c.getInputStream(), 16 * 1024);
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[16 * 1024];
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

    static void checkAsync(Context context, final Runnable done) {
        final Context c = context.getApplicationContext();
        new Thread(() -> {
            try {
                Release r = fetchLatest();
                if (r.code > installedCode(c)) notifyUpdate(c, r);
                else NotificationManagerCompat.from(c).cancel(NOTIFY_ID);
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
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(c, NOTIFY_ID, open, piFlags);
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
        if (busy || android.os.SystemClock.elapsedRealtime() - lastHandoffMs < 15000L) return;
        if (url == null || !(url.startsWith(APK_PREFIX) || url.startsWith(APK_PREFIX_RENAMED) || url.startsWith(APK_PREFIX_OLD) || url.startsWith(APK_PREFIX_PREV) || url.startsWith(APK_PREFIX_998))) {
            js(a, "error", 0);
            toast(a, "رابط التحديث غير صالح");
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
            File out = new File(dir, "Noor-Islam-" + Integer.toHexString(url.hashCode()) + ".apk");
            try {
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new RuntimeException("cannot create updates dir");
                }

                File[] old = dir.listFiles();
                if (old != null) {
                    for (File f : old) {
                        if (!f.equals(tempOut) && !f.equals(out)
                                && System.currentTimeMillis() - f.lastModified() > 3600000L) deleteIfExists(f);
                    }
                }

                if (isValidApk(a, out) && sameSigner(a, out)
                        && url.equals(a.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).getString("apk_url", ""))) {
                    js(a, "installing", 100);
                    installApk(a, out);
                    return;
                }

                boolean downloadedOk = isValidApk(a, tempOut);
                for (int attempt = 1; attempt <= MAX_DOWNLOAD_ATTEMPTS && !downloadedOk; attempt++) {
                    try {
                        if (attempt > 1) Thread.sleep(Math.min(6000L, 1000L * attempt));
                        downloadResumable(a, url, tempOut);
                        downloadedOk = isValidApk(a, tempOut);
                        if (!downloadedOk) deleteIfExists(tempOut);
                    } catch (Throwable attemptErr) {
                        android.util.Log.w("noor", "download attempt " + attempt + " failed", attemptErr);
                    }
                }
                if (!downloadedOk) {
                    js(a, "bad_apk", 0);
                    toast(a, "ملف التحديث غير مكتمل أو غير صالح");
                    return;
                }
                if (!sameSigner(a, tempOut)) {
                    deleteIfExists(tempOut);
                    js(a, "bad_signature", 0);
                    toast(a, "توقيع التحديث لا يطابق النسخة المثبتة — لم يُثبَّت");
                    return;
                }

                deleteIfExists(out);
                if (!moveFile(tempOut, out)) {
                    throw new RuntimeException("failed to move apk into place");
                }

                a.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).edit().putString("apk_url", url).apply();
                js(a, "installing", 100);
                installApk(a, out);
            } catch (Throwable t) {
                android.util.Log.w("noor", "update failed", t);
                js(a, "error", 0);
                toast(a, "تعذّر فتح شاشة التثبيت: " + t.getMessage());
            } finally {
                busy = false;
            }
        }, "noor-update").start();
    }

    private static void installApk(Activity a, File out) {
        lastHandoffMs = android.os.SystemClock.elapsedRealtime();
        try {
            installWithIntent(a, out);
        } catch (Throwable intentErr) {
            android.util.Log.w("noor", "ACTION_VIEW install failed, trying PackageInstaller session", intentErr);
            try {
                installWithSession(a, out);
            } catch (Throwable sessionErr) {
                android.util.Log.e("noor", "PackageInstaller session failed", sessionErr);
                toast(a, "تعذّر تثبيت الحزمة: " + sessionErr.getMessage());
            }
        }
    }

    private static void installWithIntent(Activity a, File out) {
        String authority = a.getPackageName() + ".noorfp";
        Uri uri = FileProvider.getUriForFile(a, authority, out);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        i.setClipData(ClipData.newRawUri("apk", uri));
        try {
            for (ResolveInfo ri : a.getPackageManager().queryIntentActivities(i, PackageManager.MATCH_DEFAULT_ONLY)) {
                a.grantUriPermission(ri.activityInfo.packageName, uri, Intent.FLAG_GRANT_READ_URI_PERMISSION);
            }
        } catch (Throwable ignored) {}
        a.startActivity(i);
    }

    private static void installWithSession(Activity a, File out) throws Exception {
        PackageInstaller installer = a.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(a.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        }
        int sessionId = installer.createSession(params);
        PackageInstaller.Session session = installer.openSession(sessionId);
        try (InputStream in = new BufferedInputStream(new FileInputStream(out), BUFFER_SIZE);
             OutputStream os = new BufferedOutputStream(session.openWrite("Noor-Islam-update.apk", 0, out.length()), BUFFER_SIZE)) {
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
            os.flush();
            session.fsync(os);
        }
        Intent callback = new Intent(a, MainActivity.class);
        callback.setAction("com.noor.islam.INSTALL_RESULT");
        PendingIntent pi = PendingIntent.getActivity(
                a,
                sessionId,
                callback,
                PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)
        );
        IntentSender statusReceiver = pi.getIntentSender();
        session.commit(statusReceiver);
        session.close();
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
        c.setRequestProperty("User-Agent", "NoorIslam-Android");
        c.setRequestProperty("Accept", "application/octet-stream");
        c.setRequestProperty("Accept-Encoding", "identity");
        if (existing > 0) {
            c.setRequestProperty("Range", "bytes=" + existing + "-");
        }

        try {
            int code = c.getResponseCode();
            String type = c.getContentType();
            if (type != null && type.toLowerCase(java.util.Locale.ROOT).startsWith("text/")) {
                throw new RuntimeException("not an apk: " + type); // صفحة خطأ بدل الملف
            }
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
            long lastUiMs = 0L;
            try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
                 FileOutputStream fos = new FileOutputStream(out, append)) {
                byte[] buf = new byte[BUFFER_SIZE];
                int n;
                while ((n = in.read(buf)) > 0) {
                    fos.write(buf, 0, n);
                    got += n;
                    int pct = total > 0 ? (int) Math.min(99L, (got * 100L) / total) : -1;
                    long now = android.os.SystemClock.elapsedRealtime();
                    if (pct >= 0 && (pct - lastPct >= 2 || pct >= 99) && (now - lastUiMs >= 500L || pct >= 99)) {
                        lastPct = pct;
                        lastUiMs = now;
                        js(a, "downloading", pct);
                    }
                }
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
            }
            if (!hasManifest) return false;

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
        try (FileInputStream in = new FileInputStream(src); FileOutputStream out = new FileOutputStream(dst)) {
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
            }
            out.flush();
            out.getFD().sync();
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
        Set<String> current = signers(pm.getPackageInfo(c.getPackageName(), flags));
        return !fresh.isEmpty() && fresh.equals(current);
    }

    private static void deleteIfExists(File f) {
        if (f != null && f.exists()) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    private static void toast(final Activity a, final String msg) {
        a.runOnUiThread(() -> {
            try { Toast.makeText(a, msg, Toast.LENGTH_LONG).show(); } catch (Throwable ignored) {}
        });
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
