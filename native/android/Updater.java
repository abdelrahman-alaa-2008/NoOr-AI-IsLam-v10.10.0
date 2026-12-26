// Noor Islam 10.9.4 — الإصدار يُقرأ من version.json (لا رقم ثابت هنا) وسرعة التحميل الداخلي دون تغيير.
package com.noor.islam;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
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
    private static final int BUFFER_SIZE = 512 * 1024;
    private static final int CONNECT_TIMEOUT_MS = 30000;
    private static final int READ_TIMEOUT_MS = 60000;
    private static final int MAX_DOWNLOAD_ATTEMPTS = 5;

    private static final String REPO = "abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4";
    private static final String APK_PREFIX = "https://github.com/" + REPO + "/releases/download/";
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
        c.setUseCaches(false);
        c.setConnectTimeout(4000);
        c.setReadTimeout(4000);
        c.setRequestProperty("Cache-Control", "no-cache");
        c.setRequestProperty("User-Agent", "NoorIslam-Android");
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[8192];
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
            js(a, "error", 0);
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
            try {
                if (!dir.exists() && !dir.mkdirs()) {
                    throw new RuntimeException("cannot create updates dir");
                }
                deleteIfExists(out);

                File[] old = dir.listFiles();
                if (old != null) {
                    for (File f : old) {
                        if (!f.equals(tempOut)) deleteIfExists(f);
                    }
                }

                boolean downloadedOk = false;
                for (int attempt = 1; attempt <= MAX_DOWNLOAD_ATTEMPTS && !downloadedOk; attempt++) {
                    try {
                        if (attempt > 1) Thread.sleep(Math.min(8000L, 1500L * attempt));
                        downloadResumable(a, url, tempOut);
                        downloadedOk = isValidApk(a, tempOut);
                        if (!downloadedOk) deleteIfExists(tempOut);
                    } catch (Throwable attemptErr) {
                        android.util.Log.w("noor", "download attempt " + attempt + " failed", attemptErr);
                    }
                }
                if (!downloadedOk) {
                    js(a, "bad_apk", 0);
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
            try (InputStream in = new FileInputStream(apk); OutputStream os = session.openWrite("noor-update.apk", 0, apk.length())) {
                byte[] buf = new byte[BUFFER_SIZE];
                int n;
                while ((n = in.read(buf)) > 0) {
                    os.write(buf, 0, n);
                }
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
            try (InputStream in = c.getInputStream(); FileOutputStream os = new FileOutputStream(out, append)) {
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
```[cite: 2]

---

### `scripts/patch-android.js`
```javascript
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const mf = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(mf, 'utf8');

const perms = [
  'INTERNET',
  'ACCESS_NETWORK_STATE',
  'RECORD_AUDIO',
  'MODIFY_AUDIO_SETTINGS',
  'CAMERA',
  'POST_NOTIFICATIONS',
  'ACCESS_FINE_LOCATION',
  'ACCESS_COARSE_LOCATION',
  'VIBRATE',
  'WAKE_LOCK',
  'FOREGROUND_SERVICE',
  'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'SCHEDULE_EXACT_ALARM',
  'USE_EXACT_ALARM',
  'RECEIVE_BOOT_COMPLETED',
  'READ_EXTERNAL_STORAGE',
  'WRITE_EXTERNAL_STORAGE'
];

const add = perms
  .filter((p) => !x.includes(`android.permission.${p}"`))
  .map((p) => {
    if (p === 'READ_EXTERNAL_STORAGE') {
      return `    <uses-permission android:name="android.permission.${p}" android:maxSdkVersion="32" />`;
    }
    if (p === 'WRITE_EXTERNAL_STORAGE') {
      return `    <uses-permission android:name="android.permission.${p}" android:maxSdkVersion="28" />`;
    }
    return `    <uses-permission android:name="android.permission.${p}" />`;
  })
  .join('\n');

const features = [
  'android.hardware.microphone',
  'android.hardware.camera',
  'android.hardware.location.gps',
  'android.hardware.sensor.compass'
]
  .filter((f) => !x.includes(`android:name="${f}"`))
  .map((f) => `    <uses-feature android:name="${f}" android:required="false" />`)
  .join('\n');

{
  const block = [add, features].filter(Boolean).join('\n');
  if (block && x.includes('</manifest>')) {
    x = x.replace('</manifest>', `${block}\n</manifest>`);
  }
}

if (x.includes('<application') && !x.includes('android:largeHeap="true"')) {
  x = x.replace('<application', '<application android:largeHeap="true"');
}

fs.writeFileSync(mf, x);

const vg = 'android/variables.gradle';
if (fs.existsSync(vg)) {
  let v = fs.readFileSync(vg, 'utf8');
  v = v.replace(/minSdkVersion = \d+/, 'minSdkVersion = 23');
  fs.writeFileSync(vg, v);
}

// ===== رقم الإصدار المعتمد (يظهر في معلومات التطبيق) =====
{
  const bg = 'android/app/build.gradle';
  let g = fs.readFileSync(bg, 'utf8');
  g = g
    .replace(/versionCode\s+\d+/, 'versionCode 100904')
    .replace(/versionName\s+"[^"]*"/, 'versionName "10.9.4"');
  fs.writeFileSync(bg, g);
  if (!/versionName "10\.9\.4"/.test(g) || !/versionCode 100904/.test(g)) {
    throw new Error('تعذّر ضبط رقم الإصدار في build.gradle');
  }
  console.log('android version -> 10.9.4 (100904)');
}

console.log('android patched');

// ===== الطبقة الأصلية: الأذان والتذكيرات في الخلفية =====
{
  const src = 'native/android';
  const dst = 'android/app/src/main/java/com/noor/islam';
  fs.mkdirSync(dst, { recursive: true });

  if (fs.existsSync(src)) {
    for (const f of fs.readdirSync(src)) {
      const fullSrc = path.join(src, f);
      if (fs.statSync(fullSrc).isFile()) {
        fs.copyFileSync(fullSrc, path.join(dst, f));
      }
    }
  }

  let m = fs.readFileSync(mf, 'utf8');

  if (!m.includes('REQUEST_IGNORE_BATTERY_OPTIMIZATIONS') && m.includes('</manifest>')) {
    m = m.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />\n</manifest>'
    );
  }

  if (!m.includes('.AlarmReceiver') && m.includes('</application>')) {
    m = m.replace(
      '</application>',
      '    <receiver android:name=".AlarmReceiver" android:exported="false" />\n' +
        '    <receiver android:name=".BootReceiver" android:exported="true"><intent-filter>' +
        '<action android:name="android.intent.action.BOOT_COMPLETED" />' +
        '<action android:name="android.intent.action.MY_PACKAGE_REPLACED" />' +
        '<action android:name="android.intent.action.TIME_SET" />' +
        '<action android:name="android.intent.action.TIMEZONE_CHANGED" />' +
        '<action android:name="android.intent.action.QUICKBOOT_POWERON" /></intent-filter></receiver>\n' +
        '    <service android:name=".AudioService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n' +
        '</application>'
    );
  }

  if (!m.includes('.PlayerService') && m.includes('</application>')) {
    m = m.replace(
      '</application>',
      '    <service android:name=".PlayerService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n' +
        '</application>'
    );
  }

  // ===== تحديث التطبيق من داخله: إذن التثبيت + FileProvider =====
  if (!m.includes('REQUEST_INSTALL_PACKAGES') && m.includes('</manifest>')) {
    m = m.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n</manifest>'
    );
  }

  // إزالة أي تعريف سابق متعارض لـ FileProvider خاص بالتحديث قبل الإضافة
  m = m.replace(
    /\s*<provider[^>]*FileProvider[^>]*(?:\/>|>[\s\S]*?<\/provider>)/g,
    (match) => (match.includes('noorfp') ? '' : match)
  );

  const fpAuthority = 'com.noor.islam.noorfp';
  if (m.includes('</application>')) {
    m = m.replace(
      '</application>',
      `    <provider android:name="androidx.core.content.FileProvider" android:authorities="${fpAuthority}" android:exported="false" android:grantUriPermissions="true">` +
        `<meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/noor_file_paths" /></provider>\n</application>`
    );
  }

  fs.mkdirSync('android/app/src/main/res/xml', { recursive: true });
  fs.writeFileSync(
    'android/app/src/main/res/xml/noor_file_paths.xml',
    '<?xml version="1.0" encoding="utf-8"?>\n<paths><external-files-path name="updates" path="updates/" /></paths>\n'
  );

  // 10.8.8: كتلة <queries> واحدة فقط — تُدمج الاستعلامات الناقصة داخل الكتلة الموجودة بدل إنشاء كتلة جديدة
  {
    const wanted = [
      ['RecognitionService', '        <intent><action android:name="android.speech.RecognitionService" /></intent>'],
      ['vnd.android.package-archive', '        <intent><action android:name="android.intent.action.VIEW" /><data android:mimeType="application/vnd.android.package-archive" /></intent>']
    ].filter(([key]) => !m.includes(key)).map(([, line]) => line);
    if (wanted.length > 0) {
      if (/<queries>/.test(m)) {
        m = m.replace('</queries>', `${wanted.join('\n')}\n    </queries>`);
      } else if (m.includes('</manifest>')) {
        m = m.replace('</manifest>', `    <queries>\n${wanted.join('\n')}\n    </queries>\n</manifest>`);
      }
    }
  }

  fs.writeFileSync(mf, m);

  // 10.8.8: فحص نهائي — أي تكرار في المانيفست يوقف البناء بدل أن يفشل لاحقاً في Gradle
  {
    const count = (re) => (m.match(re) || []).length;
    const checks = [
      ['<queries> blocks', count(/<queries>/g), 1],
      ['noorfp providers', count(/android:authorities="com\.noor\.islam\.noorfp"/g), 1],
      ['AlarmReceiver', count(/android:name="\.AlarmReceiver"/g), 1],
      ['BootReceiver', count(/android:name="\.BootReceiver"/g), 1],
      ['AudioService', count(/android:name="\.AudioService"/g), 1],
      ['PlayerService', count(/android:name="\.PlayerService"/g), 1],
      ['REQUEST_INSTALL_PACKAGES', count(/android\.permission\.REQUEST_INSTALL_PACKAGES"/g), 1],
      ['REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', count(/android\.permission\.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"/g), 1],
      ['largeHeap', count(/android:largeHeap="true"/g), 1]
    ];
    const bad = checks.filter(([, got, want]) => got !== want);
    if (bad.length) {
      throw new Error('AndroidManifest conflict: ' + bad.map(([n, g, w]) => `${n}=${g} (expected ${w})`).join(', '));
    }
    const permNames = (m.match(/<uses-permission[^>]*android:name="([^"]+)"/g) || []).map((t) => t.match(/android:name="([^"]+)"/)[1]);
    const dup = permNames.filter((n, i) => permNames.indexOf(n) !== i);
    if (dup.length) throw new Error('Duplicate permissions: ' + [...new Set(dup)].join(', '));
    console.log('manifest validated (no duplicates)');
  }

  if (fs.existsSync('scripts/extract-audio.js')) {
    execSync('node scripts/extract-audio.js', { stdio: 'inherit' });
  }

  if (fs.existsSync('native/raw/pre_reminder.mp3')) {
    fs.mkdirSync('android/app/src/main/res/raw', { recursive: true });
    fs.copyFileSync('native/raw/pre_reminder.mp3', 'android/app/src/main/res/raw/pre_reminder.mp3');
  }

  console.log('native adhan layer installed');
}
```[cite: 3]

---

### `.github/workflows/build.yml`
```yaml
name: Build all platforms

on:
  push:
    tags: ['v*']
  workflow_dispatch:
    inputs:
      release_tag:
        description: 'Release tag to publish (e.g. v10.9.4)'
        required: false
        default: 'v10.9.4'

permissions:
  contents: write

jobs:
  android:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 20
      - uses: actions/setup-java@v5
        with:
          distribution: temurin
          java-version: 17
      - run: npm install --no-audit --no-fund
      - run: npm run vendor
      - run: npx cap add android
      - run: node scripts/patch-android.js
      - run: npx capacitor-assets generate --android
      - run: node scripts/apply-icons.js
      - run: npx cap sync android
      - uses: actions/cache@v5
        with:
          path: |
            ~/.gradle/caches
            ~/.gradle/wrapper
          key: ${{ runner.os }}-gradle-${{ hashFiles('android/gradle/wrapper/gradle-wrapper.properties', 'android/build.gradle', 'android/app/build.gradle') }}
          restore-keys: |
            ${{ runner.os }}-gradle-
      - name: Restore fixed signing key (same signature on every build, so updates install over the old app)
        env:
          KS: ${{ secrets.KEYSTORE_BASE64 }}
        run: |
          mkdir -p ~/.android
          if [ -n "$KS" ]; then
            echo "$KS" | base64 -d > ~/.android/release.keystore
            echo "fixed keystore restored"
          elif [[ "$GITHUB_REF" == refs/tags/v* || "$GITHUB_EVENT_NAME" == workflow_dispatch ]]; then
            echo "::error::KEYSTORE_BASE64 secret is missing - refusing to publish a release with a random signature (updates would fail to install)"
            exit 1
          else
            echo "::warning::KEYSTORE_BASE64 secret is missing - the APK signature will change on every build"
          fi
      - run: cd android && chmod +x gradlew && ./gradlew assembleDebug --no-daemon
      - name: Sign and align APK with fixed release keystore
        env:
          KS_PASS: ${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: ${{ secrets.KEY_ALIAS }}
          KEY_PASS: ${{ secrets.KEY_PASSWORD }}
        run: |
          if [ -f ~/.android/release.keystore ]; then
            BUILD_TOOLS=$(find "$ANDROID_HOME/build-tools" -maxdepth 1 -mindepth 1 | sort -V | tail -n 1)
            "$BUILD_TOOLS/zipalign" -p -f 4 android/app/build/outputs/apk/debug/app-debug.apk aligned.apk
            "$BUILD_TOOLS/apksigner" sign \
              --ks ~/.android/release.keystore \
              --ks-key-alias "$KEY_ALIAS" \
              --ks-pass "env:KS_PASS" \
              --key-pass "env:KEY_PASS" \
              --out Noor-Islam-Android.apk \
              aligned.apk
          else
            cp android/app/build/outputs/apk/debug/app-debug.apk Noor-Islam-Android.apk
          fi
      - name: Verify APK (signature, package, versionCode)
        run: |
          BUILD_TOOLS=$(find "$ANDROID_HOME/build-tools" -maxdepth 1 -mindepth 1 | sort -V | tail -n 1)
          "$BUILD_TOOLS/apksigner" verify --verbose --print-certs Noor-Islam-Android.apk | tee verify.txt
          "$BUILD_TOOLS/aapt" dump badging Noor-Islam-Android.apk | head -1 | tee badging.txt
          grep -q "name='com.noor.islam'" badging.txt
          TAG_REF="${{ github.event_name == 'workflow_dispatch' && inputs.release_tag || github.ref_name }}"
          TAG_VER="${TAG_REF#v}"
          if [[ "$TAG_VER" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            IFS='.' read -r MAJ MIN PAT <<< "$TAG_VER"
            EXPECTED_CODE=$((MAJ * 10000 + MIN * 100 + PAT))
            grep -q "versionName='${TAG_VER}'" badging.txt
            grep -q "versionCode='${EXPECTED_CODE}'" badging.txt
          else
            grep -q "versionCode='100904'" badging.txt
            grep -q "versionName='10.9.4'" badging.txt
          fi
          grep -q "certificate SHA-256" verify.txt
          echo "### APK" >> "$GITHUB_STEP_SUMMARY"
          { cat badging.txt; grep -E "Verified using|certificate SHA-256" verify.txt; } >> "$GITHUB_STEP_SUMMARY"
      - name: Check reciter servers (report only)
        continue-on-error: true
        timeout-minutes: 3
        run: node scripts/check-reciters.js
      - name: Check radio streams (real probe, non-blocking report)
        continue-on-error: true
        timeout-minutes: 5
        env:
          STRICT: '1'
        run: node scripts/check-radios.js
      - uses: actions/upload-artifact@v7
        with:
          name: android-apk
          path: Noor-Islam-Android.apk

  ios:
    runs-on: macos-latest
    timeout-minutes: 25
    continue-on-error: true
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: 20
      - uses: actions/cache@v5
        with:
          path: |
            ~/.npm
            ~/Library/Caches/CocoaPods
            ios/App/Pods
          key: ${{ runner.os }}-ios-deps-${{ hashFiles('package.json', 'ios/App/Podfile.lock') }}
          restore-keys: |
            ${{ runner.os }}-ios-deps-
      - run: npm install --no-audit --no-fund
      - run: npm run vendor
      - name: Add or sync iOS platform
        run: |
          rm -rf ios
          npx cap add ios
          npx capacitor-assets generate --ios
          npx cap sync ios
          if [ -d "ios/App" ] && [ -f "ios/App/Podfile" ]; then
            pod install --project-directory=ios/App
          fi
      - run: bash scripts/ios-icons.sh
      - run: bash scripts/patch-ios.sh
      - name: Build unsigned IPA
        run: |
          cd ios/App
          xcodebuild -workspace App.xcworkspace -scheme App -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO CODE_SIGNIDENTITY="" build
          mkdir -p Payload && cp -R build/Build/Products/Release-iphoneos/App.app Payload/
          zip -qry ../../Noor-Islam-iOS-unsigned.ipa Payload
      - run: bash scripts/verify-ipa.sh
      - uses: actions/upload-artifact@v7
        with:
          name: ios-ipa
          path: Noor-Islam-iOS-unsigned.ipa

  windows:
    runs-on: windows-latest
    timeout-minutes: 40
    continue-on-error: true
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 1
      - uses: actions/setup-node@v7
        with:
          node-version: 20
      - run: npm install --no-audit --no-fund
      - run: npm run vendor
      - run: npm run dist:win
      - uses: actions/upload-artifact@v7
        with:
          name: windows-dist
          path: dist/*.exe

  release:
    if: ${{ !cancelled() && needs.android.result == 'success' && (startsWith(github.ref, 'refs/tags/v') || github.event_name == 'workflow_dispatch') }}
    needs: [android]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 1
      - uses: actions/download-artifact@v8
        with:
          name: android-apk
          path: out
      - name: Publish GitHub Release (Android)
        env:
          GH_TOKEN: ${{ github.token }}
          REPO: ${{ github.repository }}
          RELEASE_TAG: ${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || (inputs.release_tag || 'v10.9.4') }}
        run: |
          if gh release view "$RELEASE_TAG" -R "$REPO" >/dev/null 2>&1; then
            gh release upload "$RELEASE_TAG" out/* -R "$REPO" --clobber
          else
            gh release create "$RELEASE_TAG" out/* -R "$REPO" --title "$RELEASE_TAG" --target "$GITHUB_SHA" --generate-notes
          fi

  release-extras:
    if: ${{ !cancelled() && needs.release.result == 'success' && (needs.ios.result == 'success' || needs.windows.result == 'success') }}
    needs: [release, ios, windows]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          fetch-depth: 1
      - uses: actions/download-artifact@v8
        if: needs.ios.result == 'success'
        continue-on-error: true
        with:
          name: ios-ipa
          path: out
      - uses: actions/download-artifact@v8
        if: needs.windows.result == 'success'
        continue-on-error: true
        with:
          name: windows-dist
          path: out
      - name: Upload iOS / Windows assets to the same Release
        env:
          GH_TOKEN: ${{ github.token }}
          REPO: ${{ github.repository }}
          RELEASE_TAG: ${{ startsWith(github.ref, 'refs/tags/') && github.ref_name || (inputs.release_tag || 'v10.9.4') }}
        run: |
          if ls out/* >/dev/null 2>&1; then
            gh release upload "$RELEASE_TAG" out/* -R "$REPO" --clobber
          else
            echo "no extra assets to upload"
          fi
