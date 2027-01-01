#!/usr/bin/env python3
"""فحص ما قبل النشر. --online يتأكد أن APK المذكور في version.json منشور فعلاً."""
import hashlib
import json
import re
import subprocess
import sys
import urllib.request


def fail(m):
    print('::error::' + m)
    sys.exit(1)


def read(p):
    with open(p, encoding='utf-8') as f:
        return f.read()


files = subprocess.run(['git', 'ls-files'], capture_output=True, text=True).stdout.splitlines()
bad = [
    f for f in files
    if re.search(r'\.(jks|keystore|p12|pfx|pem|key|apk|aab|part)$|(^|/)\.env($|\.)', f, re.I)
]
if bad:
    fail('sensitive or build files are tracked: ' + ', '.join(bad))

v = json.loads(read('version.json'))
if json.loads(read('www/version.json')) != v:
    fail('version.json and www/version.json differ')

ver, code = v['version'], int(v['versionCode'])
parts = list(map(int, ver.split('.')))
if len(parts) != 3:
    fail('version must be MAJOR.MINOR.PATCH')
a, b, c = parts
if code != a * 10000 + b * 100 + c:
    fail('versionCode does not match version')

if json.loads(read('package.json'))['version'] != ver:
    fail('package.json version differs')

g = read('scripts/patch-android.js')
if not re.search(rf'\bversionCode\s+{code}\b', g) or f'versionName "{ver}"' not in g:
    fail('patch-android.js version differs')

if json.loads(read('capacitor.config.json'))['appId'] != 'com.noor.islam':
    fail('wrong appId')

repos = [
    'NoOr-AI-IsLam-v10.10.4',
    'NoOr-AI-IsLam-v10.9.4',
    'NoOr-AI-IsLam-v10.9.5',
    f'NoOr-AI-IsLam-v{ver}',
]
tags = [f'v{ver}-android', f'v{ver}']
allowed_urls = {
    f'https://github.com/abdelrahman-alaa-2008/{repo}/releases/download/{tag}/Noor-Islam-Android.apk'
    for repo in repos
    for tag in tags
}

sha = v.get('apkSha256', '').strip()
if sha and not re.fullmatch(r'[0-9a-fA-F]{64}', sha):
    fail('apkSha256 must be empty or 64 hex characters')

url = v.get('apkUrl', '').strip()
if '/NoOr-AI-IsLam-v10.9.5/' not in url:
    fail('apkUrl must use the v10.9.5 repository name for old installed apps')
if url not in allowed_urls:
    fail('apkUrl must match an allowed release URL, got: ' + url)

if '--online' in sys.argv:
    try:
        req = urllib.request.Request(url, headers={'User-Agent': 'NoorIslam-ReleaseCheck'})
        h = hashlib.sha256()
        header = bytearray()
        with urllib.request.urlopen(req, timeout=120) as r:
            while True:
                chunk = r.read(256 * 1024)
                if not chunk:
                    break
                if len(header) < 4:
                    need = 4 - len(header)
                    header.extend(chunk[:need])
                h.update(chunk)
        if bytes(header) != b'PK\x03\x04':
            fail('apkUrl does not return an APK')
        digest = h.hexdigest()
        if v.get('apkSha256', '').strip().lower() != digest:
            fail('apkSha256 must be ' + digest)
    except OSError as e:
        fail(f'APK is not published yet: {e}')

print('release check OK', ver, code)
