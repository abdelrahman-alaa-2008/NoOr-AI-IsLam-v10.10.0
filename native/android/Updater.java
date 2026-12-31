// Noor Islam — الإصدار يُقرأ من version.json مع تحميل أسرع وحماية من التلف.
package com.noor.islam;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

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
import java.util.Arrays;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicLong;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

/** تنزيل APK التحديث من داخل التطبيق والتحقق من سلامته ثم فتح شاشة التثبيت. */
final class Updater {
    private static volatile boolean busy = false;
    private static volatile long lastHandoffMs = 0L;
    private static final int BUFFER_SIZE = 256 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 20000;
    private static final int READ_TIMEOUT_MS = 60000;
    private static final int MAX_DOWNLOAD_ATTEMPTS = 5;
    private static final int DOWNLOAD_PARTS = 6;
    private static final int PART_ATTEMPTS = 3;
    private static final long MIN_CHUNKED_SIZE = 4L * 1024L * 1024L;

    private static final String REPO = "abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.10.3";
    static final String EXTRA_UPDATE = "noor_update_now";
    private static final int NOTIFY_ID = 100904;

    private Updater() {}

    static final class Release {
        final String version, apkUrl;
        final long code;
        String sha256 = ""; // اختياري من version.json
        Release(String version, long code, String apkUrl) {
            this.version = version;
            this.code = code;
            this.apkUrl = apkUrl;
        }
    }

    static Release fetchLatest() throws Exception {
        try {
            JSONObject j = new JSONObject(httpText("https://raw.githubusercontent.com/" + REPO + "/main/version.json?t=" + System.currentTimeMillis()));
            Release r = new Release(j.getString("version"), j.getLong("versionCode"), j.getString("apkUrl").trim());
            r.sha256 = j.optString("apkSha256", "").trim();
            return r;
        } catch (Exception first) {
            JSONArray releases = new JSONArray(httpText("https://api.github.com/repos/" + REPO + "/releases?per_page=30"));
            for (int r = 0; r < releases.length(); r++) {
                JSONObject rel = releases.getJSONObject(r);
                String tag = rel.getString("tag_name");
                if (!tag.matches("v\\d+\\.\\d+\\.\\d+-android")) continue;
                String v = tag.substring(1, tag.indexOf('-'));
                String[] p = v.split("\\.");
                long code = Integer.parseInt(p[0]) * 10000L + Integer.parseInt(p[1]) * 100L + Integer.parseInt(p[2]);
                JSONArray assets = rel.getJSONArray("assets");
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.getJSONObject(i);
                    if ("Noor-Islam-Android.apk".equals(a.getString("name"))) {
                        return new Release(v, code, a.getString("browser_download_url"));
                    }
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

    // كل أسماء المستودع القديمة والجديدة (GitHub يعيد توجيهها)، بلا حساسية لحالة الأحرف
    private static final java.util.regex.Pattern ALLOWED_APK = java.util.regex.Pattern.compile(
            "^https://github\\.com/abdelrahman-alaa-2008/noor-ai-islam-v\\d+\\.\\d+\\.\\d+/releases/download/[^/?#]+/noor-islam-android\\.apk$",
            java.util.regex.Pattern.CASE_INSENSITIVE);

    private static boolean isAllowedApkUrl(String url) {
        return url != null && ALLOWED_APK.matcher(url.trim()).matches();
    }

    static void start(final Activity a, final String rawUrl) {
        if (busy || android.os.SystemClock.elapsedRealtime() - lastHandoffMs < 15000L) return;
        final String url = rawUrl == null ? null : rawUrl.trim();
        if (!isAllowedApkUrl(url)) {
            android.util.Log.w("noor", "rejected apk url: " + url);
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

                final Expected exp = expected(url);
                if (isValidApk(a, out) && sameSigner(a, out) && matches(out, exp)
                        && url.equals(a.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).getString("apk_url", ""))) {
                    js(a, "installing", 100);
                    installApk(a, out);
                    return;
                }

                boolean downloadedOk = isValidApk(a, tempOut) && matches(tempOut, exp);
                for (int attempt = 1; attempt <= MAX_DOWNLOAD_ATTEMPTS && !downloadedOk; attempt++) {
                    try {
                        if (attempt > 1) Thread.sleep(Math.min(6000L, 1000L * attempt));
                        downloadResumable(a, url, tempOut);
                        downloadedOk = isValidApk(a, tempOut) && matches(tempOut, exp);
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

    /** ما يجب أن يطابقه الملف: الحجم والبصمة من GitHub، وبصمة version.json إن ذُكرت لنفس الرابط. */
    private static final class Expected {
        String sha = "";
        long size = -1L;
    }

    private static Expected expected(String url) {
        Expected e = new Expected();
        try {
            Release r = fetchLatest();
            if (url.equals(r.apkUrl)) e.sha = r.sha256;
        } catch (Exception x) {
            android.util.Log.w("noor", "no version.json", x);
        }
        try {
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("/releases/download/([^/]+)/").matcher(url);
            if (m.find()) {
                JSONArray assets = new JSONObject(httpText("https://api.github.com/repos/" + REPO + "/releases/tags/" + m.group(1)))
                        .getJSONArray("assets");
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject as = assets.getJSONObject(i);
                    if (!"Noor-Islam-Android.apk".equals(as.getString("name"))) continue;
                    e.size = as.optLong("size", -1L);
                    String digest = as.optString("digest", "");
                    if (e.sha.isEmpty() && digest.startsWith("sha256:")) e.sha = digest.substring(7);
                }
            }
        } catch (Exception x) {
            android.util.Log.w("noor", "no release info", x);
        }
        return e;
    }

    private static boolean matches(File f, Expected e) {
        if (e.size > 0 && f.length() != e.size) return false;
        return matchesSha256(f, e.sha);
    }

    /** لا نقبل إلا ملف APK أو بيانات ثنائية: صفحة HTML أو JSON لا تُحفظ مكان التطبيق. */
    private static boolean isApkType(String type) {
        if (type == null) return false;
        String t = type.toLowerCase(Locale.ROOT);
        return t.startsWith("application/vnd.android.package-archive")
                || t.startsWith("application/octet-stream")
                || t.startsWith("binary/octet-stream");
    }

    /** يفتح الرابط في المتصفح بطلب صريح من المستخدم بعد فشل التنزيل الداخلي. */
    static void openDirect(Activity a, String url) {
        if (!isAllowedApkUrl(url)) return;
        try {
            Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url.trim()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            a.startActivity(i);
        } catch (Throwable t) {
            android.util.Log.w("noor", "open browser", t);
            toast(a, "تعذّر فتح المتصفح");
        }
    }

    private static boolean matchesSha256(File f, String expected) {
        if (expected.isEmpty()) return true;
        try (InputStream in = new FileInputStream(f)) {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            StringBuilder hex = new StringBuilder();
            for (byte b : md.digest()) hex.append(String.format(Locale.ROOT, "%02x", b & 0xff));
            boolean same = hex.toString().equalsIgnoreCase(expected);
            if (!same) android.util.Log.w("noor", "apk sha256 mismatch: " + hex);
            return same;
        } catch (Exception e) {
            android.util.Log.w("noor", "sha256", e);
            return false;
        }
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
        PackageInstaller.Session session = null;
        try {
            session = installer.openSession(sessionId);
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
            session.commit(pi.getIntentSender());
        } finally {
            if (session != null) {
                try { session.close(); } catch (Throwable ignored) {}
            }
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

    private static long probeContentLength(URL target, URL[] resolved) {
        HttpURLConnection c = null;
        try {
            c = openHttp(target);
            c.setRequestMethod("HEAD");
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(CONNECT_TIMEOUT_MS);
            c.setReadTimeout(15000);
            c.setRequestProperty("User-Agent", "NoorIslam-Android");
            c.setRequestProperty("Accept", "application/octet-stream");
            int code = c.getResponseCode();
            if (code / 100 != 2 || !isApkType(c.getContentType())) return -1L;
            resolved[0] = c.getURL(); // رابط الخادم النهائي: يوفّر إعادة التوجيه على كل جزء
            String acceptRanges = c.getHeaderField("Accept-Ranges");
            if (acceptRanges != null && acceptRanges.toLowerCase(Locale.ROOT).contains("none")) {
                return -1L;
            }
            return c.getContentLengthLong();
        } catch (Throwable ignored) {
            return -1L;
        } finally {
            if (c != null) c.disconnect();
        }
    }

    private static void downloadResumable(Activity a, String urlStr, File out) throws Exception {
        URL target = toUrl(urlStr);
        if (target == null) throw new MalformedURLException("invalid url");

        URL[] resolved = { target };
        long total = probeContentLength(target, resolved);
        if (total >= MIN_CHUNKED_SIZE && tryDownloadParallel(a, resolved[0], out, total)) {
            js(a, "downloading", 99);
            return;
        }

        downloadSingleStream(a, target, out, total);
    }

    private static boolean tryDownloadParallel(Activity a, URL target, File out, long total) {
        File parent = out.getParentFile();
        if (parent == null) return false;
        File mergedTemp = new File(parent, out.getName() + ".merged");
        File[] parts = new File[DOWNLOAD_PARTS];
        long[] starts = new long[DOWNLOAD_PARTS];
        long[] ends = new long[DOWNLOAD_PARTS];
        long chunk = total / DOWNLOAD_PARTS;

        for (int i = 0; i < DOWNLOAD_PARTS; i++) {
            starts[i] = i * chunk;
            ends[i] = (i == DOWNLOAD_PARTS - 1) ? (total - 1L) : ((i + 1) * chunk - 1L);
            parts[i] = new File(parent, out.getName() + "." + total + ".p" + i);
        }

        final AtomicLong downloaded = new AtomicLong(0L);
        final AtomicBoolean failed = new AtomicBoolean(false);
        final Object uiLock = new Object();
        final long[] lastUi = {0L};
        final int[] lastPct = {-1};

        Thread[] workers = new Thread[DOWNLOAD_PARTS];
        for (int i = 0; i < DOWNLOAD_PARTS; i++) {
            final int idx = i;
            workers[i] = new Thread(() -> {
                long start = starts[idx];
                long end = ends[idx];
                long expected = end - start + 1L;
                if (parts[idx].length() > expected) deleteIfExists(parts[idx]);
                downloaded.addAndGet(parts[idx].length()); // ما نزل سابقاً يُحسب في النسبة

                // كل جزء يعيد محاولته وحده ويكمل من حيث توقف، بدل إعادة الملف كله
                for (int attempt = 1; attempt <= PART_ATTEMPTS && !failed.get(); attempt++) {
                    long partGot = parts[idx].length();
                    if (partGot == expected) return;
                    HttpURLConnection c = null;
                    try {
                        if (attempt > 1) Thread.sleep(1000L * attempt);
                        c = openHttp(target);
                        c.setInstanceFollowRedirects(true);
                        c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                        c.setReadTimeout(READ_TIMEOUT_MS);
                        c.setRequestProperty("User-Agent", "NoorIslam-Android");
                        c.setRequestProperty("Accept", "application/octet-stream");
                        c.setRequestProperty("Accept-Encoding", "identity");
                        c.setRequestProperty("Range", "bytes=" + (start + partGot) + "-" + end);

                        // نقبل 206 فقط وبنفس نقطة البداية المطلوبة، وإلا يتلف الملف
                        String range = c.getResponseCode() == HttpURLConnection.HTTP_PARTIAL
                                ? c.getHeaderField("Content-Range") : null;
                        if (range == null || !range.startsWith("bytes " + (start + partGot) + "-")
                                || !isApkType(c.getContentType())) continue;

                        try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
                             FileOutputStream fos = new FileOutputStream(parts[idx], true)) {
                            byte[] buf = new byte[BUFFER_SIZE];
                            int n;
                            while (!failed.get() && partGot < expected && (n = in.read(buf)) > 0) {
                                int toWrite = (int) Math.min(expected - partGot, n);
                                fos.write(buf, 0, toWrite);
                                partGot += toWrite;
                                long sum = downloaded.addAndGet(toWrite);
                                int pct = (int) Math.min(99L, (sum * 100L) / total);
                                long now = android.os.SystemClock.elapsedRealtime();
                                synchronized (uiLock) {
                                    if (pct > lastPct[0] && (now - lastUi[0] >= 500L || pct >= 99)) {
                                        lastPct[0] = pct;
                                        lastUi[0] = now;
                                        js(a, "downloading", pct);
                                    }
                                }
                            }
                            fos.getFD().sync();
                        }
                    } catch (Throwable t) {
                        android.util.Log.w("noor", "part " + idx + " attempt " + attempt, t);
                    } finally {
                        if (c != null) c.disconnect();
                    }
                }
                if (parts[idx].length() != expected) failed.set(true);
            }, "noor-dl-" + i);
            workers[i].start();
        }

        for (Thread w : workers) {
            try { w.join(); } catch (InterruptedException ignored) { failed.set(true); }
        }
        if (failed.get()) {
            deleteIfExists(mergedTemp);
            return false;
        }

        try (FileOutputStream fos = new FileOutputStream(mergedTemp, false)) {
            byte[] buf = new byte[BUFFER_SIZE];
            long written = 0L;
            for (File p : parts) {
                if (!p.exists()) {
                    deleteIfExists(mergedTemp);
                    return false;
                }
                try (InputStream in = new BufferedInputStream(new FileInputStream(p), BUFFER_SIZE)) {
                    int n;
                    while ((n = in.read(buf)) > 0) {
                        fos.write(buf, 0, n);
                        written += n;
                    }
                }
            }
            fos.getFD().sync();
            if (written != total) {
                deleteIfExists(mergedTemp);
                return false;
            }
        } catch (Throwable t) {
            deleteIfExists(mergedTemp);
            return false;
        }

        deleteIfExists(out);
        if (!moveFile(mergedTemp, out)) {
            deleteIfExists(mergedTemp);
            return false;
        }
        for (File p : parts) deleteIfExists(p);
        return true;
    }

    private static void downloadSingleStream(Activity a, URL target, File out, long probedTotal) throws Exception {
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
            if (code != 416 && !isApkType(type)) {
                throw new RuntimeException("not an apk: " + type);
            }
            boolean append = false;
            long total = probedTotal;
            long got = 0L;

            if (code == 416) {
                if (existing > 0 && isValidApk(a, out)) {
                    js(a, "downloading", 99);
                    return;
                }
                deleteIfExists(out);
                existing = 0L;
                c.disconnect();
                c = openHttp(target);
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(CONNECT_TIMEOUT_MS);
                c.setReadTimeout(READ_TIMEOUT_MS);
                c.setRequestProperty("User-Agent", "NoorIslam-Android");
                c.setRequestProperty("Accept", "application/octet-stream");
                c.setRequestProperty("Accept-Encoding", "identity");
                code = c.getResponseCode();
                type = c.getContentType();
                if (!isApkType(type)) {
                    throw new RuntimeException("not an apk: " + type);
                }
            }

            if (code == HttpURLConnection.HTTP_PARTIAL && existing > 0) {
                append = true;
                got = existing;
                long rem = c.getContentLengthLong();
                if (rem > 0) total = existing + rem;
            } else if (code == HttpURLConnection.HTTP_OK) {
                append = false;
                got = 0L;
                long len = c.getContentLengthLong();
                if (len > 0) total = len;
            } else {
                throw new RuntimeException("unexpected HTTP status: " + code);
            }

            File parent = out.getParentFile();
            if (parent != null && !parent.exists() && !parent.mkdirs()) {
                throw new RuntimeException("cannot create output dir");
            }

            long lastUi = 0L;
            int lastPct = -1;
            try (InputStream in = new BufferedInputStream(c.getInputStream(), BUFFER_SIZE);
                 FileOutputStream fos = new FileOutputStream(out, append)) {
                byte[] buf = new byte[BUFFER_SIZE];
                int n;
                while ((n = in.read(buf)) > 0) {
                    fos.write(buf, 0, n);
                    got += n;
                    if (total > 0) {
                        int pct = (int) Math.min(99L, (got * 100L) / total);
                        long now = android.os.SystemClock.elapsedRealtime();
                        if ((pct - lastPct >= 2 || pct >= 99) && (now - lastUi >= 500L || pct >= 99)) {
                            lastPct = pct;
                            lastUi = now;
                            js(a, "downloading", pct);
                        }
                    }
                }
                fos.getFD().sync();
            }
            // انقطاع هادئ: نُبقي الملف الجزئي ليُستأنف في المحاولة التالية
            if (total > 0 && got < total) throw new RuntimeException("incomplete download " + got + "/" + total);
            js(a, "downloading", 99);
        } finally {
            c.disconnect();
        }
    }

    private static boolean isValidApk(Context ctx, File f) {
        if (f == null || !f.exists() || f.length() < 1024L) return false;
        try (ZipFile zf = new ZipFile(f)) {
            ZipEntry manifest = zf.getEntry("AndroidManifest.xml");
            if (manifest == null) return false;
            PackageManager pm = ctx.getPackageManager();
            PackageInfo info = pm.getPackageArchiveInfo(f.getAbsolutePath(), 0);
            if (info == null || !ctx.getPackageName().equals(info.packageName)) return false;
            PackageInfo cur = pm.getPackageInfo(ctx.getPackageName(), 0);
            long newCode = Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
            long curCode = Build.VERSION.SDK_INT >= 28 ? cur.getLongVersionCode() : cur.versionCode;
            return newCode > curCode;
        } catch (Throwable t) {
            return false;
        }
    }

    private static boolean sameSigner(Context ctx, File apk) {
        try {
            PackageManager pm = ctx.getPackageManager();
            PackageInfo installed = pm.getPackageInfo(
                    ctx.getPackageName(),
                    Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES
            );
            PackageInfo archive = pm.getPackageArchiveInfo(
                    apk.getAbsolutePath(),
                    Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES
            );
            if (installed == null || archive == null) return false;

            Set<byte[]> installedHashes = extractSignerDigests(installed);
            Set<byte[]> archiveHashes = extractSignerDigests(archive);
            if (archiveHashes.isEmpty()) {
                // بعض أجهزة أندرويد 9+ لا تقرأ signingInfo من ملف غير مثبّت
                PackageInfo legacy = pm.getPackageArchiveInfo(apk.getAbsolutePath(), PackageManager.GET_SIGNATURES);
                if (legacy != null && legacy.signatures != null) {
                    java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
                    for (Signature s : legacy.signatures) archiveHashes.add(md.digest(s.toByteArray()));
                }
            }
            if (installedHashes.isEmpty() || archiveHashes.isEmpty()) return false;

            for (byte[] ah : archiveHashes) {
                for (byte[] ih : installedHashes) {
                    if (Arrays.equals(ah, ih)) return true;
                }
            }
            return false;
        } catch (Throwable t) {
            return false;
        }
    }

    private static Set<byte[]> extractSignerDigests(PackageInfo pi) {
        Set<byte[]> out = new HashSet<>();
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            if (Build.VERSION.SDK_INT >= 28 && pi.signingInfo != null) {
                Signature[] sigs = pi.signingInfo.getApkContentsSigners();
                if (sigs == null || sigs.length == 0) sigs = pi.signingInfo.getSigningCertificateHistory();
                if (sigs != null) {
                    for (Signature s : sigs) out.add(md.digest(s.toByteArray()));
                }
            } else if (pi.signatures != null) {
                for (Signature s : pi.signatures) out.add(md.digest(s.toByteArray()));
            }
        } catch (Throwable ignored) {}
        return out;
    }

    private static boolean moveFile(File src, File dst) {
        if (src.renameTo(dst)) return true;
        try (InputStream in = new BufferedInputStream(new FileInputStream(src), BUFFER_SIZE);
             OutputStream out = new BufferedOutputStream(new FileOutputStream(dst, false), BUFFER_SIZE)) {
            byte[] buf = new byte[BUFFER_SIZE];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            out.flush();
            deleteIfExists(src);
            return true;
        } catch (Throwable t) {
            deleteIfExists(dst);
            return false;
        }
    }

    private static void deleteIfExists(File f) {
        if (f != null && f.exists()) {
            //noinspection ResultOfMethodCallIgnored
            f.delete();
        }
    }

    private static WebView findWebView(Activity a) {
        if (a == null) return null;
        if (a instanceof BridgeActivity) {
            Bridge bridge = ((BridgeActivity) a).getBridge();
            if (bridge != null && bridge.getWebView() != null) {
                return bridge.getWebView();
            }
        }
        View root = a.findViewById(android.R.id.content);
        if (root instanceof ViewGroup) {
            return findWebViewRecursive((ViewGroup) root);
        }
        return null;
    }

    private static WebView findWebViewRecursive(ViewGroup group) {
        for (int i = 0; i < group.getChildCount(); i++) {
            View child = group.getChildAt(i);
            if (child instanceof WebView) return (WebView) child;
            if (child instanceof ViewGroup) {
                WebView found = findWebViewRecursive((ViewGroup) child);
                if (found != null) return found;
            }
        }
        return null;
    }

    private static void js(Activity a, String state, int pct) {
        if (a == null) return;
        a.runOnUiThread(() -> {
            try {
                WebView wv = findWebView(a);
                if (wv == null) return;
                String escaped = state.replace("\\", "\\\\").replace("'", "\\'");
                wv.evaluateJavascript("window.__noorUpd&&window.__noorUpd('" + escaped + "'," + pct + ");", null);
            } catch (Throwable ignored) {}
        });
    }

    private static void toast(Activity a, String msg) {
        if (a == null) return;
        a.runOnUiThread(() -> {
            try {
                Toast.makeText(a, msg, Toast.LENGTH_LONG).show();
            } catch (Throwable ignored) {}
        });
    }
}
