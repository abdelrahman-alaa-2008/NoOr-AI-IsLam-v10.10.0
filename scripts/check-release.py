#!/usr/bin/env python3
"""فحص ما قبل النشر. --online يتأكد أن APK المذكور في version.json منشور فعلاً."""
import hashlib, json, re, subprocess, sys, urllib.request

def fail(m): print('::error::' + m); sys.exit(1)
def read(p): return open(p, encoding='utf-8').read()

files = subprocess.run(['git', 'ls-files'], capture_output=True, text=True).stdout.splitlines()
bad = [f for f in files if re.search(r'\.(jks|keystore|p12|pfx|pem|key|apk|aab|part)$|(^|/)\.env($|\.)', f, re.I)]
if bad: fail('sensitive or build files are tracked: ' + ', '.join(bad))

v = json.loads(read('version.json'))
if json.loads(read('www/version.json')) != v: fail('version.json and www/version.json differ')
ver, code = v['version'], v['versionCode']
a, b, c = map(int, ver.split('.'))
if code != a * 10000 + b * 100 + c: fail('versionCode does not match version')
if json.loads(read('package.json'))['version'] != ver: fail('package.json version differs')
g = read('scripts/patch-android.js')
if f"versionCode {code}'" not in g or f'versionName "{ver}"' not in g: fail('patch-android.js version differs')
if json.loads(read('capacitor.config.json'))['appId'] != 'com.noor.islam': fail('wrong appId')

allowed_urls = {
    f'https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/download/v{ver}-android/Noor-Islam-Android.apk',
    f'https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v{ver}/releases/download/v{ver}-android/Noor-Islam-Android.apk',
    f'https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v{ver}/releases/download/v{ver}/Noor-Islam-Android.apk',
    f'https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/download/v{ver}/Noor-Islam-Android.apk',
}
url = v.get('apkUrl', '')
# النسخ المثبتة (10.9.4 – 10.10.3) لا تقبل كلها إلا رابطاً باسم v10.9.4 (GitHub يحوّله للمستودع الحالي)
if not url.startswith('https://github.com/abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.9.4/releases/download/'):
    fail('apkUrl must use the v10.9.4 repository name, old installed apps reject anything else')
if url not in allowed_urls:
    fail('apkUrl must match current or allowed release URL, got: ' + url)

if '--online' in sys.argv:
    try:
        with urllib.request.urlopen(url, timeout=60) as r:
            data = r.read()
        if data[:4] != b'PK\x03\x04': fail('apkUrl does not return an APK')
        digest = hashlib.sha256(data).hexdigest()
        if v.get('apkSha256', '').lower() != digest: fail('apkSha256 must be ' + digest)
    except OSError as e:
        fail(f'APK is not published yet: {e}')
print('release check OK', ver, code)
