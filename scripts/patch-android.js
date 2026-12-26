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

### .github/workflows/build.yml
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
```[cite: 17]

---

### version.json (في الجذر) و www/version.json
```json
{
  "version": "10.9.4",
  "latestVersion": "10.9.4",
  "title": "يوجد تحديث",
  "message": "تحديث 10.9.4: بحث في مقتطفات الشيوخ، إعدادات وقائمة جديدة، تبديل اللغة، وإصلاح فحص التحديثات.",
  "apkUrl": "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/download/v10.9.4/Noor-Islam-Android.apk",
  "releaseUrl": "https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/tag/v10.9.4",
  "versionCode": 100904
}
```[cite: 6, 7]

---

### native/android/AlarmReceiver.java
```java
package com.noor.islam;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class AlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        if ("watchdog".equals(intent.getStringExtra("kind"))) {
            final PendingResult pending = goAsync();
            Updater.checkAsync(c, pending::finish); // فحص خفيف كل 6 ساعات
        }
        try { handle(c, intent); } catch (Throwable t) { android.util.Log.w("noor", "alarm", t); }
    }

    private void handle(Context c, Intent intent) {
        String kind = intent.getStringExtra("kind");
        if ("watchdog".equals(kind)) { Scheduler.rescheduleAll(c); return; }
        String name = intent.getStringExtra("name");
        String sound = intent.getStringExtra("sound");
        if ("pre".equals(kind)) {
            if (!c.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).getBoolean("pre_on", false)) return;
            notifyPre(c, name);
            java.io.File said = AudioService.sayFile(c, "pre", name);
            if (AudioService.adhanPlaying) return;
            if (said != null) {
                sound = said.getName().replace(".mp3", "");
            } else if (new java.io.File(c.getFilesDir(), "pre_custom.mp3").exists()) {
                sound = "pre_custom";   // يُقرأ وقت التنبيه لا وقت الجدولة
            } else if (sound == null || sound.isEmpty() || "pre_custom".equals(sound)) {
                // لا توجد مقدمة صوتية: استخدم الصوت الممرر من المجدول (قد يكون pre_custom) أو النغمة المدمجة
                if (c.getResources().getIdentifier("pre_reminder", "raw", c.getPackageName()) != 0) sound = "pre_reminder";
                else return;
            }
            // إن كان sound = "pre_custom" من المجدول، نمرره كما هو للخدمة
        }
        if ("salawat".equals(kind)) {
            Scheduler.scheduleSalawat(c);          // الدورة التالية
            sound = Scheduler.salSound(c);
            if (AudioService.adhanPlaying) return;  // لا نقاطع الأذان
        }
        Intent s = new Intent(c, AudioService.class);
        s.putExtra("kind", kind);
        s.putExtra("sound", sound);
        s.putExtra("name", name);
        try {
            ContextCompat.startForegroundService(c, s);
        } catch (Exception e) {
            android.util.Log.w("noor", "service blocked", e);
            notifyFallback(c, kind, name);   // لا نترك التذكير يضيع لو منع النظام تشغيل الخدمة
        }
    }

    private void notifyPre(Context c, String name) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Channels.ensure(c);
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification n = new NotificationCompat.Builder(c, Channels.PRE)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("نور الإسلام")
                .setContentText("باقي " + Scheduler.preMinutes(c) + " دقيقة على أذان " + (name == null ? "" : name))
                .setContentIntent(pi)
                .setAutoCancel(true)
                .build();
        nm.notify((int) (System.currentTimeMillis() % 100000) + 10, n);
    }

    private void notifyFallback(Context c, String kind, String name) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            Channels.ensure(c);
            Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
            PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String text = "adhan".equals(kind) ? ("حان الآن موعد أذان " + (name == null ? "" : name)) : "صلِّ على النبي ﷺ";
            Notification n = new NotificationCompat.Builder(c, Channels.FALLBACK)
                    .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                    .setContentTitle("نور الإسلام").setContentText(text)
                    .setPriority(NotificationCompat.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL)
                    .setContentIntent(pi).setAutoCancel(true).build();
            nm.notify((int) (System.currentTimeMillis() % 100000) + 100, n);
        } catch (Throwable t) { android.util.Log.w("noor", "fallback", t); }
    }
}
```[cite: 8]

---

### native/android/AudioService.java
```java
package com.noor.islam;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import androidx.core.app.NotificationCompat;

/** خدمة أمامية تشغّل صوت الأذان / التذكير حتى لو التطبيق مغلق. */
public class AudioService extends Service {
    static volatile boolean adhanPlaying = false;
    private static final int NID = 4242;
    private MediaPlayer mp;
    private PowerManager.WakeLock wl;
    private AudioManager am;
    private AudioFocusRequest focus;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && "noor.STOP".equals(intent.getAction())) {
            stopAll();
            return START_NOT_STICKY;
        }
        String kind = intent == null ? "adhan" : intent.getStringExtra("kind");
        String sound = intent == null ? null : intent.getStringExtra("sound");
        String name = intent == null ? "" : intent.getStringExtra("name");
        boolean adhan = "adhan".equals(kind);
        try { startFg(kind, adhan, name); } catch (Throwable t) { stopSelf(); return START_NOT_STICKY; }
        stopPlayer();
        int res = sound == null ? 0 : getResources().getIdentifier(sound, "raw", getPackageName());
        java.io.File own = new java.io.File(getFilesDir(), sound + ".mp3");
        // النداء المسجّل بصوت بشري يسبق الأذان، ثم يبدأ الأذان بعد انتهائه
        java.io.File intro = adhan ? sayFile(this, "now", name) : null;
        if (res == 0 && !own.exists()) {
            // الملف المطلوب غير موجود (مثلاً صوت مخصص حُذف): نستخدم صوتاً مدمجاً بدل أن يمرّ الموعد بصمت
            String fb = adhan ? "refaat" : "pre".equals(kind) ? "pre_reminder" : "salawat_n";
            res = getResources().getIdentifier(fb, "raw", getPackageName());
            if (res == 0) { stopAll(); return START_NOT_STICKY; }
        }
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "noor:audio");
            wl.acquire(6 * 60 * 1000L);
            am = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
            focus = new AudioFocusRequest.Builder(adhan ? AudioManager.AUDIOFOCUS_GAIN : AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                    .setAudioAttributes(attrs).build();
            am.requestAudioFocus(focus);
            adhanPlaying = adhan;
            if (intro != null) {
                playIntro(intro, attrs, res, own);
            } else {
                playMain(attrs, res, own);
            }
        } catch (Exception e) {
            stopAll();
        }
        return START_NOT_STICKY;
    }

    static java.io.File sayFile(Context c, String kind, String name) {
        String n = name == null ? "" : name;
        String k = n.equals("الفجر") ? "fajr" : n.equals("الظهر") || n.equals("تجربة الأذان") ? "dhuhr" : n.equals("العصر") ? "asr"
                : n.equals("المغرب") ? "maghrib" : n.equals("العشاء") ? "isha" : null;
        if (k == null) return null;
        java.io.File f = new java.io.File(c.getFilesDir(), "say_" + kind + "_" + k + ".mp3");
        return f.exists() ? f : null;
    }

    private void playIntro(java.io.File intro, AudioAttributes attrs, int res, java.io.File own) {
        try {
            mp = new MediaPlayer();
            mp.setAudioAttributes(attrs);
            mp.setDataSource(intro.getAbsolutePath());
            mp.setOnCompletionListener(m -> { stopPlayer(); startMain(attrs, res, own); });
            mp.setOnErrorListener((m, w, e) -> { stopPlayer(); startMain(attrs, res, own); return true; });
            mp.prepare();
            mp.start();
        } catch (Exception e) {
            stopPlayer();
            startMain(attrs, res, own);
        }
    }

    private void startMain(AudioAttributes attrs, int res, java.io.File own) {
        try { playMain(attrs, res, own); } catch (Exception e) { stopAll(); }
    }

    private void playMain(AudioAttributes attrs, int res, java.io.File own) throws Exception {
            mp = new MediaPlayer();
            mp.setAudioAttributes(attrs);
            if (res == 0) {
                mp.setDataSource(own.getAbsolutePath());
            } else {
                AssetFileDescriptor afd = getResources().openRawResourceFd(res);
            mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            afd.close();
            }
            mp.setOnCompletionListener(m -> stopAll());
            mp.setOnErrorListener((m, w, e) -> { stopAll(); return true; });
            mp.prepare();
            mp.start();
    }

    private void startFg(String kind, boolean adhan, String name) {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        Channels.ensure(this);
        Intent stop = new Intent(this, AudioService.class).setAction("noor.STOP");
        PendingIntent sp = PendingIntent.getService(this, 1, stop, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent op = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String text = adhan ? ("حان الآن موعد أذان " + (name == null ? "" : name)) : "pre".equals(kind) ? ("اقترب موعد أذان " + (name == null ? "" : name)) : "صلِّ على النبي ﷺ";
        Notification n = new NotificationCompat.Builder(this, Channels.forKind(kind))
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("نور الإسلام")
                .setContentText(text)
                .setContentIntent(op)
                .addAction(0, "إيقاف", sp)
                .setOngoing(true)
                .build();
        if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NID, n);
    }

    private void stopPlayer() {
        if (mp != null) { try { mp.stop(); } catch (Exception ignored) {} try { mp.release(); } catch (Exception ignored) {} mp = null; }
    }

    private void stopAll() {
        stopPlayer();
        adhanPlaying = false;
        try { if (am != null && focus != null) am.abandonAudioFocusRequest(focus); } catch (Exception ignored) {}
        try { if (wl != null && wl.isHeld()) wl.release(); } catch (Exception ignored) {}
        stopForeground(true);
        stopSelf();
    }

    @Override public void onDestroy() { stopPlayer(); adhanPlaying = false; super.onDestroy(); }
}
```[cite: 9]

---

### native/android/BootReceiver.java
```java
package com.noor.islam;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        try { Scheduler.rescheduleAll(c); } catch (Throwable ignored) {}
    }
}
```[cite: 10]

---

### native/android/Channels.java
```java
package com.noor.islam;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;

/** قنوات الإشعارات الثلاث: تظهر مفعّلة في إعدادات التطبيق > الإشعارات. */
final class Channels {
    static final String ADHAN = "noor_adhan_v2";
    static final String PRE = "noor_pre_v2";
    static final String SALAWAT = "noor_salawat_v2";
    static final String FALLBACK = "noor_fallback_v2";

    static final String UPDATE = "noor_update_v1";

    private Channels() {}

    static void ensure(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        // 10.9.4: قنوات v2 بأهمية عالية (القنوات القديمة بأهمية افتراضية يحتفظ النظام بإعدادها فتُحذف)
        for (String old : new String[]{"noor_adhan", "noor_pre", "noor_salawat", "noor_fallback"}) { try { nm.deleteNotificationChannel(old); } catch (Exception ignored) {} }
        make(nm, ADHAN, "الأذان", "إشعار وقت الأذان وتشغيل صوته", true);
        make(nm, PRE, "التذكير قبل الأذان", "تنبيه قبل موعد الأذان بعشر دقائق", false);
        NotificationChannel fb = new NotificationChannel(FALLBACK, "تنبيهات احتياطية", NotificationManager.IMPORTANCE_HIGH);
        fb.setDescription("تظهر فقط إذا منع النظام تشغيل الصوت من الخلفية");
        fb.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(fb);
        NotificationChannel up = new NotificationChannel(UPDATE, "تحديثات التطبيق", NotificationManager.IMPORTANCE_DEFAULT);
        up.setDescription("تنبيه عند توفر إصدار جديد");
        nm.createNotificationChannel(up);
        make(nm, SALAWAT, "الصلاة على النبي ﷺ", "تذكير الصلاة على النبي في فترات منتظمة", true);
    }

    private static void make(NotificationManager nm, String id, String name, String desc, boolean silent) {
        NotificationChannel ch = new NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(desc);
        ch.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        ch.enableVibration(!silent);
        if (silent) ch.setSound(null, null); // الصوت يُشغَّل من خدمة الصوت نفسها
        nm.createNotificationChannel(ch);
    }

    static String forKind(String kind) {
        if ("adhan".equals(kind)) return ADHAN;
        if ("pre".equals(kind)) return PRE;
        return SALAWAT;
    }
}
```[cite: 11]

---

### native/android/MainActivity.java
```java
package com.noor.islam;

import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "noor";
    private final Handler ui = new Handler(Looper.getMainLooper());
    private NoorBridge noor;

    /** زر الرجوع / سحب الرجوع: يرجع خطوة داخل التطبيق (JS: window.__noorBack) ولا يُغلق التطبيق إلا من الرئيسية بضغطتين. */
    private final OnBackPressedCallback noorBack = new OnBackPressedCallback(true) {
        @Override
        public void handleOnBackPressed() {
            final WebView wv;
            try { wv = getBridge().getWebView(); } catch (Throwable t) { moveTaskToBack(true); return; }
            if (wv == null) { moveTaskToBack(true); return; }
            try {
                wv.evaluateJavascript("(function(){try{return window.__noorBack?window.__noorBack():'x'}catch(e){return 'x'}})()", value -> {
                    String v = value == null ? "" : value.replace("\"", "");
                    if ("handled".equals(v) || "confirm".equals(v)) return;
                    if ("exit".equals(v)) { moveTaskToBack(true); return; }
                    // الصفحة لم تجهز بعد: نرجع في سجل المتصفح إن وُجد وإلا نخرج للخلفية
                    if (wv.canGoBack()) wv.goBack(); else moveTaskToBack(true);
                });
            } catch (Throwable t) {
                Log.w(TAG, "back", t);
                moveTaskToBack(true);
            }
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        try {
            final Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
            Thread.setDefaultUncaughtExceptionHandler((th, ex) -> {
                String n = th == null ? "" : String.valueOf(th.getName());
                if (n.contains("JavaBridge") || n.startsWith("noor-")) { Log.w(TAG, "swallowed in " + n, ex); return; }
                if (prev != null) prev.uncaughtException(th, ex);
            });
        } catch (Throwable ignored) {}
        super.onCreate(savedInstanceState);
        try {
            WebView wv = getBridge().getWebView();
            noor = new NoorBridge(this);
            PlayerService.web = wv;
            wv.addJavascriptInterface(new NoorBridge.Adhan(noor), "AndroidAdhan");
            wv.addJavascriptInterface(new NoorBridge.Nat(noor), "AndroidNative");
            wv.addJavascriptInterface(new SpeechBridge(this, wv), "AndroidSpeech");
        } catch (Throwable t) { Log.w(TAG, "bridge init", t); }

        try {
            getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, android.webkit.WebResourceRequest request) {
                    try {
                        if (openExternal(request.getUrl())) return true;
                    } catch (Throwable t) { Log.w(TAG, "external link", t); }
                    return super.shouldOverrideUrlLoading(view, request);
                }

                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    try { view.reload(); } catch (Throwable ignored) {}
                    return true;
                }
            });
        } catch (Throwable t) { Log.w(TAG, "webview client", t); }

        try { getOnBackPressedDispatcher().addCallback(this, noorBack); } catch (Throwable t) { Log.w(TAG, "back cb", t); }

        try { Channels.ensure(this); } catch (Throwable t) { Log.w(TAG, "channels", t); }

        new Thread(() -> {
            try { Scheduler.rescheduleAll(getApplicationContext()); } catch (Throwable t) { Log.w(TAG, "reschedule", t); }
        }, "noor-reschedule").start();

        Updater.checkAsync(this, null);
        handleUpdateIntent(getIntent());

        ui.postDelayed(() -> {
            if (isFinishing() || noor == null) return;
            try { noor.askPermissions(false); } catch (Throwable t) { Log.w(TAG, "perms", t); }
        }, 2000);
        ui.postDelayed(() -> {
            if (isFinishing() || noor == null) return;
            try {
                android.content.SharedPreferences sp = getSharedPreferences(Scheduler.PREFS, MODE_PRIVATE);
                if (sp.getBoolean("settings_prompted", false)) return;
                sp.edit().putBoolean("settings_prompted", true).apply();
                noor.askPermissions(true);
            } catch (Throwable t) { Log.w(TAG, "perms2", t); }
        }, 12000);
    }

    @Override
    protected void onNewIntent(android.content.Intent intent) {
        super.onNewIntent(intent);
        handleUpdateIntent(intent);
    }

    private void handleUpdateIntent(android.content.Intent intent) {
        if (intent == null || !intent.getBooleanExtra(Updater.EXTRA_UPDATE, false)) return;
        intent.removeExtra(Updater.EXTRA_UPDATE);
        ui.postDelayed(() -> { if (!isFinishing()) Updater.startLatest(this); }, 1500);
    }

    private boolean openExternal(android.net.Uri u) {
        if (u == null) return false;
        String sch = u.getScheme() == null ? "" : u.getScheme().toLowerCase(java.util.Locale.ROOT);
        String host = u.getHost() == null ? "" : u.getHost().toLowerCase(java.util.Locale.ROOT);
        boolean web = sch.equals("http") || sch.equals("https");
        boolean wa = host.equals("wa.me") || host.equals("api.whatsapp.com") || host.equals("chat.whatsapp.com") || sch.equals("whatsapp");
        if (web && !wa) return false;
        if (sch.equals("file") || sch.equals("capacitor") || sch.equals("data") || sch.equals("blob") || sch.equals("about") || sch.equals("javascript")) return false;
        try {
            android.content.Intent i;
            if (sch.equals("intent")) i = android.content.Intent.parseUri(u.toString(), android.content.Intent.URI_INTENT_SCHEME);
            else i = new android.content.Intent(android.content.Intent.ACTION_VIEW, u);
            i.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Throwable e) {
            try {
                if (wa) {
                    android.net.Uri w = u;
                    if (sch.equals("whatsapp")) w = android.net.Uri.parse("https://wa.me/" + (u.getQueryParameter("phone") == null ? "" : u.getQueryParameter("phone")));
                    startActivity(new android.content.Intent(android.content.Intent.ACTION_VIEW, w).addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK).setPackage(null));
                } else {
                    android.widget.Toast.makeText(this, "لا يوجد تطبيق يفتح هذا الرابط", android.widget.Toast.LENGTH_SHORT).show();
                }
            } catch (Throwable ignored) {}
        }
        return true;
    }

    @Override
    public void onResume() {
        super.onResume();
        try { noorBack.remove(); getOnBackPressedDispatcher().addCallback(this, noorBack); } catch (Throwable t) { Log.w(TAG, "back cb", t); }
        new Thread(() -> { try { Scheduler.scheduleSalawat(getApplicationContext()); } catch (Throwable t) { Log.w(TAG, "resume", t); } }, "noor-resume").start();
    }

    @Override
    public void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        super.onDestroy();
    }
}
```[cite: 12]

---

### native/android/NoorBridge.java
```java
package com.noor.islam;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlarmManager;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.widget.Toast;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** الجسور التي تتوقعها صفحة التطبيق: window.AndroidAdhan و window.AndroidNative */
public class NoorBridge {
    private final Activity act;
    private final Context ctx;

    NoorBridge(Activity a) { act = a; ctx = a.getApplicationContext(); }

    /* ---------- AndroidAdhan ---------- */
    public static class Adhan {
        private final NoorBridge b;
        Adhan(NoorBridge b) { this.b = b; }

        @JavascriptInterface public void schedule(String json) { Scheduler.scheduleAdhan(b.ctx, json); }

        @JavascriptInterface public void stop() {
            Intent s = new Intent(b.ctx, AudioService.class).setAction("noor.STOP");
            try { b.ctx.startService(s); } catch (Exception ignored) {}
        }

        @JavascriptInterface public void test(String voice) { Scheduler.testAdhan(b.ctx, voice); }

        @JavascriptInterface public boolean saveVoice(String id, String base64) {
            if (id == null || !id.matches("custom_[0-9]+|salawat_custom|pre_custom|say_(pre|now)_(fajr|dhuhr|asr|maghrib|isha)")) return false;
            if (base64 == null || base64.isEmpty()) {
                //noinspection ResultOfMethodCallIgnored
                new File(b.ctx.getFilesDir(), id + ".mp3").delete();
                return true;
            }
            try (FileOutputStream out = new FileOutputStream(new File(b.ctx.getFilesDir(), id + ".mp3"))) {
                out.write(android.util.Base64.decode(base64, android.util.Base64.DEFAULT));
                return true;
            } catch (Exception e) { return false; }
        }

        @JavascriptInterface public void download(String id, String name) {
            try {
                int res = b.ctx.getResources().getIdentifier(id, "raw", b.ctx.getPackageName());
                if (res == 0) return;

                Uri mediaUri = null;
                OutputStream out;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    v.put(MediaStore.Downloads.MIME_TYPE, "audio/mpeg");
                    v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    mediaUri = b.ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    if (mediaUri == null) throw new IllegalStateException("null media uri");
                    out = b.ctx.getContentResolver().openOutputStream(mediaUri);
                } else {
                    File dir = b.ctx.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    if (dir == null || (!dir.exists() && !dir.mkdirs())) throw new IllegalStateException("no download dir");
                    out = new FileOutputStream(new File(dir, name));
                }

                if (out == null) throw new IllegalStateException("null output stream");

                try (InputStream in = b.ctx.getResources().openRawResource(res); OutputStream target = out) {
                    byte[] buf = new byte[16384];
                    int r;
                    while ((r = in.read(buf)) > 0) {
                        target.write(buf, 0, r);
                    }
                    target.flush();
                }

                final String msg = "تم الحفظ في التنزيلات";
                b.act.runOnUiThread(() -> Toast.makeText(b.ctx, msg, Toast.LENGTH_SHORT).show());
            } catch (Exception e) {
                b.act.runOnUiThread(() -> Toast.makeText(b.ctx, "تعذّر الحفظ", Toast.LENGTH_SHORT).show());
            }
        }
    }

    /* ---------- AndroidNative ---------- */
    public static class Nat {
        private final NoorBridge b;
        Nat(NoorBridge b) { this.b = b; }

        @JavascriptInterface public void mediaUpdate(String title, String artist, boolean playing) {
            try { ContextCompat.startForegroundService(b.ctx, new Intent(b.ctx, PlayerService.class).putExtra("title", title).putExtra("artist", artist).putExtra("playing", playing)); }
            catch (Exception e) { android.util.Log.w("noor", "player", e); }
        }

        @JavascriptInterface public void mediaClear() { b.ctx.stopService(new Intent(b.ctx, PlayerService.class)); }

        @JavascriptInterface public void setReminderMinutes(int mins) { Scheduler.setSalawatMinutes(b.ctx, mins); }

        @JavascriptInterface public void setPreReminder(boolean on) {
            b.ctx.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).edit().putBoolean("pre_on", on).apply();
        }

        @JavascriptInterface public void setPreMinutes(int mins) {
            b.ctx.getSharedPreferences(Scheduler.PREFS, Context.MODE_PRIVATE).edit().putInt("pre_min", Math.max(1, Math.min(60, mins))).apply();
        }

        @JavascriptInterface public void updateWidget(String json) { /* لا يوجد ودجت */ }

        @JavascriptInterface public void requestAllPerms() { b.act.runOnUiThread(() -> b.askPermissions(true)); }

        /* حالة الصلاحيات (لمركز الصلاحيات) */
        @JavascriptInterface public boolean hasNotificationPermission() {
            try { return NotificationManagerCompat.from(b.ctx).areNotificationsEnabled(); } catch (Exception e) { return true; }
        }
        @JavascriptInterface public boolean hasLocationPermission() {
            return ContextCompat.checkSelfPermission(b.ctx, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(b.ctx, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }
        @JavascriptInterface public boolean canScheduleExactAlarms() {
            if (Build.VERSION.SDK_INT < 31) return true;
            try { return ((AlarmManager) b.ctx.getSystemService(Context.ALARM_SERVICE)).canScheduleExactAlarms(); } catch (Exception e) { return true; }
        }
        @JavascriptInterface public boolean isIgnoringBatteryOptimizations() {
            try { return ((PowerManager) b.ctx.getSystemService(Context.POWER_SERVICE)).isIgnoringBatteryOptimizations(b.ctx.getPackageName()); } catch (Exception e) { return true; }
        }
        @JavascriptInterface public boolean isBackgroundRestricted() {
            if (Build.VERSION.SDK_INT < 28) return false;
            try { return ((ActivityManager) b.ctx.getSystemService(Context.ACTIVITY_SERVICE)).isBackgroundRestricted(); } catch (Exception e) { return false; }
        }

        /* طلب الصلاحيات */
        @JavascriptInterface public void requestNotificationPermission() {
            b.act.runOnUiThread(() -> {
                try {
                    if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(b.act, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                        ActivityCompat.requestPermissions(b.act, new String[]{Manifest.permission.POST_NOTIFICATIONS}, 78);
                    else if (!hasNotificationPermission()) b.openSettings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, b.act.getPackageName()));
                } catch (Exception ignored) {}
            });
        }
        @JavascriptInterface public void requestLocationPermission() {
            b.act.runOnUiThread(() -> { try {
                if (!hasLocationPermission()) ActivityCompat.requestPermissions(b.act, new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, 79);
            } catch (Exception ignored) {} });
        }
        @JavascriptInterface public void requestExactAlarmPermission() {
            if (Build.VERSION.SDK_INT >= 31) b.openSettings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).setData(Uri.parse("package:" + b.act.getPackageName())));
        }
        @JavascriptInterface public void requestIgnoreBatteryOptimizations() {
            b.openSettings(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).setData(Uri.parse("package:" + b.act.getPackageName())));
        }
        @JavascriptInterface public void openAppSettings() {
            b.openSettings(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.parse("package:" + b.act.getPackageName())));
        }
        @JavascriptInterface public String deviceBrand() { return (Build.MANUFACTURER == null ? "" : Build.MANUFACTURER).toLowerCase(java.util.Locale.ROOT); }

        /** يفتح شاشة «التشغيل التلقائي / الحماية من الإغلاق» الخاصة بالشركة المصنّعة (شاومي، هواوي، أوبو، فيفو، سامسونج...). */
        @JavascriptInterface public boolean openAutoStart() {
            final String[][] targets = {
                {"com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"},
                {"com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity"},
                {"com.coloros.safecenter", "com.coloros.safecenter.startupapp.StartupAppListActivity"},
                {"com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity"},
                {"com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"},
                {"com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"},
                {"com.samsung.android.lool", "com.samsung.android.sm.ui.battery.BatteryActivity"},
                {"com.transsion.phonemaster", "com.cyin.himgr.autostart.AutoStartActivity"},
                {"com.asus.mobilemanager", "com.asus.mobilemanager.powersaver.PowerSaverSettings"},
                {"com.letv.android.letvsafe", "com.letv.android.letvsafe.AutobootManageActivity"},
                {"com.hihonor.systemmanager", "com.hihonor.systemmanager.startupmgr.ui.StartupNormalAppListActivity"}
            };
            for (String[] t : targets) {
                try {
                    Intent i = new Intent().setComponent(new android.content.ComponentName(t[0], t[1])).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    if (b.ctx.getPackageManager().resolveActivity(i, 0) == null) continue;
                    b.ctx.startActivity(i);
                    return true;
                } catch (Exception ignored) {}
            }
            try {
                String br = (Build.MANUFACTURER == null ? "" : Build.MANUFACTURER).toLowerCase(java.util.Locale.ROOT);
                if (br.contains("infinix") || br.contains("tecno") || br.contains("itel") || br.contains("transsion")) {
                    for (String pk : new String[]{"com.transsion.phonemaster", "com.transsion.powerguard"}) {
                        Intent li = b.ctx.getPackageManager().getLaunchIntentForPackage(pk);
                        if (li != null) { li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); b.ctx.startActivity(li); return true; }
                    }
                }
            } catch (Exception ignored) {}
            openAppSettings();
            return false;
        }
        @JavascriptInterface public void testSalawat() { Scheduler.testSalawat(b.ctx); }
        @JavascriptInterface public void installUpdate(String url) { Updater.start(b.act, url); }
        @JavascriptInterface public boolean canInstallPackages() { return Updater.canInstall(b.act); }

        /* تنزيل سورة كاملة من جهة النظام */
        private final java.util.concurrent.ConcurrentHashMap<Integer, double[]> dls = new java.util.concurrent.ConcurrentHashMap<>();
        private final java.util.concurrent.atomic.AtomicInteger dlSeq = new java.util.concurrent.atomic.AtomicInteger(0);

        @JavascriptInterface public int startDownload(final String name, final String urlsJson, final boolean optionalFirst, final boolean concat) {
            try {
                final org.json.JSONArray arr = new org.json.JSONArray(urlsJson);
                if (arr.length() == 0) return -1;
                final int sid = beginSave(name, "audio/mpeg");
                if (sid <= 0) return -1;
                final int id = dlSeq.incrementAndGet();
                final double[] st = new double[]{0, 0};
                dls.put(id, st);
                new Thread(() -> {
                    boolean ok = false;
                    try {
                        final int n = arr.length();
                        OutputStream out;
                        synchronized (Nat.this) { Object[] sv = saves.get(sid); out = (OutputStream) sv[0]; }
                        for (int i = 0; i < n; i++) {
                            if (st[0] == 3) break;
                            boolean got = false; Exception last = null;
                            for (int k = 0; k < 3 && !got && st[0] != 3; k++) {
                                try { fetchTo(arr.getString(i), out, concat && i > 0, concat, st, i, n); got = true; }
                                catch (Exception e) { last = e; try { Thread.sleep(400L * (k + 1)); } catch (InterruptedException ie) {} }
                            }
                            if (!got) { if (i == 0 && optionalFirst) continue; throw last != null ? last : new Exception("fail"); }
                            st[1] = (i + 1) / (double) n;
                        }
                        ok = st[0] != 3;
                    } catch (Throwable t) { ok = false; }
                    boolean saved = endSave(sid, ok);
                    st[0] = st[0] == 3 ? 3 : (ok && saved ? 1 : 2);
                }, "noor-dl-" + id).start();
                return id;
            } catch (Throwable t) { return -1; }
        }

        private void fetchTo(String url, OutputStream out, boolean stripHead, boolean concat, double[] st, int idx, int n) throws Exception {
            java.net.HttpURLConnection c = null;
            try {
                c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(15000);
                c.setReadTimeout(30000);
                c.setInstanceFollowRedirects(true);
                c.setRequestProperty("User-Agent", "NoorIslam/10.9.4");
                if (c.getResponseCode() / 100 != 2) throw new java.io.IOException("http " + c.getResponseCode());
                long total = c.getContentLengthLong();
                InputStream in = new java.io.BufferedInputStream(c.getInputStream(), 65536);
                if (concat) {
                    java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[16384];
                    int r;
                    while ((r = in.read(buf)) > 0) {
                        if (st[0] == 3) throw new java.io.IOException("stopped");
                        bo.write(buf, 0, r);
                    }
                    byte[] d = bo.toByteArray();
                    int s = 0, e = d.length;
                    if (d.length > 10 && d[0] == 'I' && d[1] == 'D' && d[2] == '3') {
                        s = 10 + (((d[6] & 127) << 21) | ((d[7] & 127) << 14) | ((d[8] & 127) << 7) | (d[9] & 127));
                    }
                    if (e > 128 && d[e - 128] == 'T' && d[e - 127] == 'A' && d[e - 126] == 'G') e -= 128;
                    if (s >= e) throw new java.io.IOException("empty");
                    out.write(d, s, e - s);
                } else {
                    byte[] buf = new byte[65536];
                    int r;
                    long got = 0;
                    while ((r = in.read(buf)) > 0) {
                        if (st[0] == 3) throw new java.io.IOException("stopped");
                        out.write(buf, 0, r);
                        got += r;
                        if (total > 0) st[1] = Math.min(0.99, got / (double) total);
                    }
                    if (got == 0) throw new java.io.IOException("empty");
                }
            } finally {
                if (c != null) c.disconnect();
            }
        }

        @JavascriptInterface public String downloadStatus(int id) {
            double[] st = dls.get(id);
            if (st == null) return "{\"s\":2,\"p\":0}";
            if (st[0] != 0) dls.remove(id);
            return "{\"s\":" + (int) st[0] + ",\"p\":" + st[1] + "}";
        }

        @JavascriptInterface public void cancelDownload(int id) { double[] st = dls.get(id); if (st != null) st[0] = 3; }

        /* حفظ ملف كبير في التنزيلات على دفعات */
        private final java.util.HashMap<Integer, Object[]> saves = new java.util.HashMap<>();
        private int saveSeq = 0;

        @JavascriptInterface public synchronized int beginSave(String name, String mime) {
            try {
                String safe = (name == null || name.trim().isEmpty() ? "noor.mp3" : name).replaceAll("[\\\\/:*?\"<>|]", "_");
                ContentValues v = new ContentValues();
                v.put(MediaStore.Downloads.DISPLAY_NAME, safe);
                v.put(MediaStore.Downloads.MIME_TYPE, mime == null ? "audio/mpeg" : mime);
                v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                v.put(MediaStore.Downloads.IS_PENDING, 1);
                Uri u = b.ctx.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (u == null) return -1;
                OutputStream out = b.ctx.getContentResolver().openOutputStream(u);
                if (out == null) return -1;
                int id = ++saveSeq;
                saves.put(id, new Object[]{new java.io.BufferedOutputStream(out, 65536), u});
                return id;
            } catch (Throwable e) { return -1; }
        }

        @JavascriptInterface public synchronized boolean appendSave(int id, String base64) {
            Object[] s = saves.get(id);
            if (s == null) return false;
            try {
                ((OutputStream) s[0]).write(android.util.Base64.decode(base64, android.util.Base64.DEFAULT));
                return true;
            } catch (Throwable e) { return false; }
        }

        @JavascriptInterface public synchronized boolean endSave(int id, boolean ok) {
            Object[] s = saves.remove(id);
            if (s == null) return false;
            boolean done = false;
            try { ((OutputStream) s[0]).close(); done = ok; } catch (Throwable ignored) {}
            try {
                Uri u = (Uri) s[1];
                if (done) {
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.Downloads.IS_PENDING, 0);
                    b.ctx.getContentResolver().update(u, v, null, null);
                } else {
                    b.ctx.getContentResolver().delete(u, null, null);
                }
            } catch (Throwable ignored) {}
            final String msg = done ? "تم حفظ السورة كاملة في التنزيلات" : "تعذّر حفظ السورة";
            b.act.runOnUiThread(() -> Toast.makeText(b.ctx, msg, Toast.LENGTH_LONG).show());
            return done;
        }
    }

    void openSettings(Intent i) {
        act.runOnUiThread(() -> { try { act.startActivity(i); } catch (Exception e) {
            try { act.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).setData(Uri.parse("package:" + act.getPackageName()))); } catch (Exception ignored) {} } });
    }

    void askPermissions(boolean full) {
        try {
            java.util.ArrayList<String> need = new java.util.ArrayList<>();
            if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(act, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                need.add(Manifest.permission.POST_NOTIFICATIONS);
            if (ContextCompat.checkSelfPermission(act, Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED)
                need.add(Manifest.permission.ACCESS_FINE_LOCATION);
            if (!need.isEmpty()) ActivityCompat.requestPermissions(act, need.toArray(new String[0]), 77);
            if (!full) return;
            if (Build.VERSION.SDK_INT >= 31) {
                android.app.AlarmManager am = (android.app.AlarmManager) act.getSystemService(Context.ALARM_SERVICE);
                if (!am.canScheduleExactAlarms()) {
                    try { act.startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM).setData(Uri.parse("package:" + act.getPackageName()))); } catch (Exception ignored) {}
                }
            }
            PowerManager pm = (PowerManager) act.getSystemService(Context.POWER_SERVICE);
            if (!pm.isIgnoringBatteryOptimizations(act.getPackageName())) {
                try { act.startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).setData(Uri.parse("package:" + act.getPackageName()))); } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {}
    }
}
```[cite: 13]

---

### native/android/PlayerService.java
```java
package com.noor.islam;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.drawable.Icon;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.IBinder;
import android.webkit.WebView;

/** إشعار التحكم بالتلاوة في شريط الإشعارات */
public class PlayerService extends Service {
    static volatile WebView web;
    private static final String CH = "noor_player";
    private MediaSession session;

    private static void js(final String cmd) {
        final WebView w = web;
        if (w != null) w.post(() -> w.evaluateJavascript("window.noorMedia&&window.noorMedia('" + cmd + "')", null));
    }

    @Override public void onCreate() {
        super.onCreate();
        NotificationManager nm = getSystemService(NotificationManager.class);
        if (android.os.Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CH, "مشغل التلاوة", NotificationManager.IMPORTANCE_LOW));
        session = new MediaSession(this, "noor");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { js("play"); }
            @Override public void onPause() { js("pause"); }
            @Override public void onSkipToNext() { js("next"); }
            @Override public void onSkipToPrevious() { js("prev"); }
            @Override public void onStop() { close(); }
            @Override public void onCustomAction(String action, android.os.Bundle extras) { close(); }
        });
        session.setActive(true);
    }

    private void close() { js("stop"); stopForeground(true); stopSelf(); }

    private Notification.Action action(int icon, String label, String cmd) {
        PendingIntent pi = PendingIntent.getService(this, cmd.hashCode(), new Intent(this, PlayerService.class).setAction(cmd),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new Notification.Action.Builder(Icon.createWithResource(this, icon), label, pi).build();
    }

    @Override public int onStartCommand(Intent i, int flags, int startId) {
        String cmd = i == null ? null : i.getAction();
        if (cmd != null) {
            if ("stop".equals(cmd)) close(); else js(cmd);
            return START_NOT_STICKY;
        }
        if (i == null) { stopSelf(); return START_NOT_STICKY; }
        String title = i.getStringExtra("title"), artist = i.getStringExtra("artist");
        boolean playing = i.getBooleanExtra("playing", true);
        session.setMetadata(new MediaMetadata.Builder()
                .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                .putString(MediaMetadata.METADATA_KEY_ARTIST, artist).build());
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_STOP)
                .addCustomAction("close", "إغلاق", android.R.drawable.ic_menu_close_clear_cancel)
                .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, PlaybackState.PLAYBACK_POSITION_UNKNOWN, 1f)
                .build());
        Intent open = getPackageManager().getLaunchIntentForPackage(getPackageName());
        Notification.Builder nb = android.os.Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
        Notification n = nb
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title)
                .setContentText(artist)
                .setContentIntent(PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOngoing(playing)
                .addAction(action(android.R.drawable.ic_media_previous, "السابق", "prev"))
                .addAction(action(playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                        playing ? "إيقاف مؤقت" : "تشغيل", playing ? "pause" : "play"))
                .addAction(action(android.R.drawable.ic_media_next, "التالي", "next"))
                .addAction(action(android.R.drawable.ic_menu_close_clear_cancel, "إغلاق", "stop"))
                .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0, 1, 2))
                .build();
        if (android.os.Build.VERSION.SDK_INT >= 29) startForeground(7777, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(7777, n);
        return START_NOT_STICKY;
    }

    @Override public void onDestroy() { if (session != null) session.release(); super.onDestroy(); }
    @Override public IBinder onBind(Intent i) { return null; }
}
```[cite: 14]

---

### native/android/Scheduler.java
```java
package com.noor.islam;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

/** يجدول تنبيهات الأذان والتذكيرات عبر AlarmManager حتى تعمل والتطبيق مغلق. */
final class Scheduler {
    static final String PREFS = "noor_native";
    static final int PRE_MINUTES = 10;           // القيمة الافتراضية لتنبيه ما قبل الأذان
    static int preMinutes(Context c) { return Math.max(1, Math.min(60, c.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getInt("pre_min", PRE_MINUTES))); }
    private static final int ADHAN_BASE = 1000;  // 1000..1999
    private static final int PRE_BASE = 2000;    // 2000..2999
    private static final int SALAWAT_CODE = 3000;   // قديم: يُلغى فقط للتوافق مع الإصدارات السابقة
    private static final int SAL_BASE = 5000;       // 5000..5119 دفعة تنبيهات الصلاة على النبي
    private static final int SAL_MAX = 12;
    private static final int TEST_CODE = 3001;

    private Scheduler() {}

    /** نغمة التذكير: ملف رفعه المستخدم إن وُجد، وإلا النغمة المدمجة. */
    static String salSound(Context c) { return new java.io.File(c.getFilesDir(), "salawat_custom.mp3").exists() ? "salawat_custom" : "salawat_n"; }

    /** نغمة تنبيه ما قبل الصلاة: ملف رفعه المستخدم إن وُجد، وإلا النغمة المدمجة. */
    static String preSound(Context c) { return new java.io.File(c.getFilesDir(), "pre_custom.mp3").exists() ? "pre_custom" : "pre_reminder"; }

    private static PendingIntent pi(Context c, int code, String kind, String sound, String name) {
        Intent i = new Intent(c, AlarmReceiver.class);
        i.setAction("noor." + kind + "." + code);
        i.putExtra("kind", kind);
        i.putExtra("sound", sound);
        i.putExtra("name", name);
        return PendingIntent.getBroadcast(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static PendingIntent showApp(Context c) {
        Intent i = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        return PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private static void setExact(AlarmManager am, long at, PendingIntent p) {
        if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        } else {
            am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p);
        }
    }

    static void scheduleAdhan(Context c, String json) { try { scheduleAdhan0(c, json); } catch (Throwable e) { android.util.Log.w("noor", "scheduleAdhan", e); } }
    private static void scheduleAdhan0(Context c, String json) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        cancelAdhan(c);
        int n = 0;
        try {
            JSONArray arr = new JSONArray(json == null ? "[]" : json);
            long now = System.currentTimeMillis();
            for (int i = 0; i < arr.length() && i < 150; i++) {   // ٣٠ يوماً × ٥ صلوات؛ كل موعد = تنبيهان، وحد أندرويد 500 تنبيه
              try {
                JSONObject o = arr.getJSONObject(i);
                long at = o.getLong("at");
                if (at <= now) continue;
                String sound = o.optString("sound", "refaat");
                String name = o.optString("name", "");
                am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, ADHAN_BASE + i, "adhan", sound, name));
                long pre = at - preMinutes(c) * 60000L;
                if (pre > now) am.setAlarmClock(new AlarmManager.AlarmClockInfo(pre, showApp(c)), pi(c, PRE_BASE + i, "pre", preSound(c), name));
                n = i + 1;
              } catch (Exception skip) { n = i + 1; }
            }
        } catch (Exception ignored) {}
        sp.edit().putString("adhan_json", json == null ? "[]" : json).putInt("adhan_n", n).apply();
    }

    static void cancelAdhan(Context c) { try { cancelAdhan0(c); } catch (Throwable e) { android.util.Log.w("noor", "cancelAdhan", e); } }
    private static void cancelAdhan0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        int n = sp.getInt("adhan_n", 0);
        for (int i = 0; i < n; i++) {
            am.cancel(pi(c, ADHAN_BASE + i, "adhan", "", ""));
            am.cancel(pi(c, PRE_BASE + i, "pre", "", ""));
        }
        sp.edit().putInt("adhan_n", 0).apply();
    }

    static void scheduleSalawat(Context c) { try { scheduleSalawat0(c); } catch (Throwable e) { android.util.Log.w("noor", "scheduleSalawat", e); } }
    private static synchronized void scheduleSalawat0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        cancelSalawat(c, am, sp);
        int mins = sp.getInt("sal_min", 0);
        if (mins <= 0) return;
        long step = mins * 60000L;
        long now = System.currentTimeMillis();
        long anchor = sp.getLong("sal_anchor", 0);
        if (anchor <= 0 || anchor > now) { anchor = now; sp.edit().putLong("sal_anchor", anchor).apply(); }
        long first = anchor + ((now - anchor) / step + 1) * step;     // أول موعد قادم على الشبكة الثابتة
        int count = (int) Math.max(4, Math.min(SAL_MAX, (48L * 60L) / mins));
        for (int i = 0; i < count; i++) {
            long at = first + i * step;
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, SAL_BASE + i, "salawat", salSound(c), "صلِّ على النبي ﷺ"));
        }
        sp.edit().putInt("sal_n", count).apply();
    }

    private static void cancelSalawat(Context c, AlarmManager am, SharedPreferences sp) {
        int n = Math.max(sp.getInt("sal_n", 0), SAL_MAX);
        for (int i = 0; i < n; i++) am.cancel(pi(c, SAL_BASE + i, "salawat", "", ""));
        am.cancel(pi(c, SALAWAT_CODE, "salawat", "", ""));   // تنبيه الإصدار القديم إن كان معلّقاً
        sp.edit().putInt("sal_n", 0).apply();
    }

    static void setSalawatMinutes(Context c, int mins) { try { setSalawatMinutes0(c, mins); } catch (Throwable e) { android.util.Log.w("noor", "setSalawatMinutes", e); } }
    private static void setSalawatMinutes0(Context c, int mins) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        boolean changed = sp.getInt("sal_min", -1) != Math.max(0, mins);
        SharedPreferences.Editor ed = sp.edit().putInt("sal_min", Math.max(0, mins));
        if (changed) ed.remove("sal_anchor");          // تغيير المدة أو التفعيل يبدأ العدّ من الآن
        ed.apply();
        scheduleSalawat(c);
        scheduleWatchdog(c);
    }

    static void testAdhan(Context c, String voice) { try { testAdhan0(c, voice); } catch (Throwable e) { android.util.Log.w("noor", "testAdhan", e); } }
    private static void testAdhan0(Context c, String voice) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long at = System.currentTimeMillis() + 10000;
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, TEST_CODE, "adhan", voice, "تجربة الأذان"));
    }

    static void testSalawat(Context c) { try { testSalawat0(c); } catch (Throwable e) { android.util.Log.w("noor", "testSalawat", e); } }
    private static void testSalawat0(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        long at = System.currentTimeMillis() + 3000;
        am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, showApp(c)), pi(c, TEST_CODE + 1, "test", salSound(c), "صلِّ على النبي ﷺ"));
    }

    static void rescheduleAll(Context c) { try { rescheduleAll0(c); } catch (Throwable e) { android.util.Log.w("noor", "rescheduleAll", e); } }
    private static void rescheduleAll0(Context c) {
        SharedPreferences sp = c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        scheduleAdhan(c, sp.getString("adhan_json", "[]"));
        scheduleSalawat(c);
        scheduleWatchdog(c);
    }

    /** حارس يعيد ملء الجدول كل ٦ ساعات لو انقطعت سلسلة التنبيهات. */
    static void scheduleWatchdog(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 6 * 3600000L, pi(c, 999001, "watchdog", "", ""));
    }
}
```[cite: 15]

---

### native/android/SpeechBridge.java
```java
package com.noor.islam;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;

public class SpeechBridge {
    private static final int REQ_RECORD_AUDIO = 9108;

    private final Activity act;
    private final WebView webView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private boolean listening = false;
    private String lastLang = "ar-SA";

    public SpeechBridge(Activity activity, WebView wv) {
        this.act = activity;
        this.webView = wv;
    }

    @JavascriptInterface
    public boolean isAvailable() {
        try {
            return SpeechRecognizer.isRecognitionAvailable(act.getApplicationContext());
        } catch (Throwable ignored) {
            return false;
        }
    }

    @JavascriptInterface
    public boolean hasAudioPermission() {
        return ContextCompat.checkSelfPermission(act.getApplicationContext(), Manifest.permission.RECORD_AUDIO)
                == PackageManager.PERMISSION_GRANTED;
    }

    @JavascriptInterface
    public void requestAudioPermission() {
        mainHandler.post(() -> {
            try {
                if (!hasAudioPermission()) {
                    ActivityCompat.requestPermissions(act, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                }
            } catch (Throwable ignored) {}
        });
    }

    @JavascriptInterface
    public void start(String lang) {
        final String targetLang = (lang == null || lang.trim().isEmpty()) ? "ar-SA" : lang.trim();
        lastLang = targetLang;
        mainHandler.post(() -> {
            if (!hasAudioPermission()) {
                ActivityCompat.requestPermissions(act, new String[]{Manifest.permission.RECORD_AUDIO}, REQ_RECORD_AUDIO);
                emitError("permission_required", "يرجى السماح بصلاحية الميكروفون أولاً");
                return;
            }
            if (!SpeechRecognizer.isRecognitionAvailable(act.getApplicationContext())) {
                emitError("unavailable", "خدمة التعرّف الصوتي غير متاحة على الجهاز");
                return;
            }
            stopInternal(true);
            try {
                recognizer = SpeechRecognizer.createSpeechRecognizer(act.getApplicationContext());
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override
                    public void onReadyForSpeech(Bundle params) {
                        listening = true;
                        emitEvent("ready", "");
                    }

                    @Override
                    public void onBeginningOfSpeech() {
                        listening = true;
                        emitEvent("start", "");
                    }

                    @Override
                    public void onRmsChanged(float rmsdB) {}

                    @Override
                    public void onBufferReceived(byte[] buffer) {}

                    @Override
                    public void onEndOfSpeech() {
                        listening = false;
                        emitEvent("end", "");
                    }

                    @Override
                    public void onError(int error) {
                        listening = false;
                        emitError(mapSpeechError(error), "تعذّر إتمام التعرّف الصوتي (رمز " + error + ")");
                    }

                    @Override
                    public void onResults(Bundle results) {
                        listening = false;
                        emitResults(results, true);
                    }

                    @Override
                    public void onPartialResults(Bundle partialResults) {
                        emitResults(partialResults, false);
                    }

                    @Override
                    public void onEvent(int eventType, Bundle params) {}
                });

                Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, targetLang);
                intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, targetLang);
                intent.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
                intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
                intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5);

                recognizer.startListening(intent);
            } catch (Throwable t) {
                listening = false;
                emitError("start_failed", t.getMessage() == null ? "تعذّر تشغيل الميكروفون" : t.getMessage());
            }
        });
    }

    @JavascriptInterface
    public void stop() {
        mainHandler.post(() -> stopInternal(false));
    }

    @JavascriptInterface
    public void abort() {
        mainHandler.post(() -> stopInternal(false));
    }

    @JavascriptInterface
    public boolean isListening() {
        return listening;
    }

    @JavascriptInterface
    public String getLanguage() {
        return lastLang;
    }

    private void stopInternal(boolean silent) {
        listening = false;
        if (recognizer != null) {
            try { recognizer.stopListening(); } catch (Throwable ignored) {}
            try { recognizer.cancel(); } catch (Throwable ignored) {}
            try { recognizer.destroy(); } catch (Throwable ignored) {}
            recognizer = null;
        }
        if (!silent) {
            emitEvent("stop", "");
        }
    }

    private void emitResults(Bundle bundle, boolean isFinal) {
        if (bundle == null) return;
        ArrayList<String> matches = bundle.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) return;
        try {
            JSONArray arr = new JSONArray();
            for (String m : matches) {
                if (m != null) arr.put(m);
            }
            JSONObject payload = new JSONObject();
            payload.put("transcript", matches.get(0));
            payload.put("isFinal", isFinal);
            payload.put("alternatives", arr);
            String js = "window.dispatchEvent(new CustomEvent('noorSpeechResult', { detail: " + payload.toString() + " }));";
            evalJs(js);
        } catch (Throwable ignored) {}
    }

    private void emitError(String code, String message) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("code", code);
            payload.put("message", message);
            String js = "window.dispatchEvent(new CustomEvent('noorSpeechError', { detail: " + payload.toString() + " }));";
            evalJs(js);
        } catch (Throwable ignored) {}
    }

    private void emitEvent(String type, String value) {
        try {
            JSONObject payload = new JSONObject();
            payload.put("type", type);
            payload.put("value", value);
            String js = "window.dispatchEvent(new CustomEvent('noorSpeechState', { detail: " + payload.toString() + " }));";
            evalJs(js);
        } catch (Throwable ignored) {}
    }

    private void evalJs(final String script) {
        if (webView == null) return;
        mainHandler.post(() -> {
            try {
                webView.evaluateJavascript(script, null);
            } catch (Throwable ignored) {}
        });
    }

    private String mapSpeechError(int err) {
        switch (err) {
            case SpeechRecognizer.ERROR_AUDIO: return "audio";
            case SpeechRecognizer.ERROR_CLIENT: return "client";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: return "permission";
            case SpeechRecognizer.ERROR_NETWORK: return "network";
            case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: return "network_timeout";
            case SpeechRecognizer.ERROR_NO_MATCH: return "no_match";
            case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: return "busy";
            case SpeechRecognizer.ERROR_SERVER: return "server";
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: return "speech_timeout";
            default: return "unknown_" + err;
        }
    }
}
