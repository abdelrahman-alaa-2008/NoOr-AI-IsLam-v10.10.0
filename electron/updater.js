// فحص تحديثات ويندوز وتنزيل المثبّت من إصدارات المستودع (Electron 22).
const { app, net, shell, Notification, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const REPO = 'abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.10.6';
let busy = false, notified = '';

const code = (v) => { const p = String(v).replace(/^v/, '').split('.').map(Number); return p[0] * 10000 + p[1] * 100 + p[2]; };

function open(url) {
  return new Promise((resolve, reject) => {
    const req = net.request({ url, cache: 'no-store' });
    req.setHeader('User-Agent', 'NoorIslam-Desktop');
    const timer = setTimeout(() => { req.abort(); reject(new Error('timeout')); }, 30000);
    req.on('response', (res) => { clearTimeout(timer); if (res.statusCode === 200) resolve(res); else reject(new Error('HTTP ' + res.statusCode)); });
    req.on('error', (e) => { clearTimeout(timer); reject(e); });
    req.end();
  });
}

async function release(tag) {
  const res = await open(`https://api.github.com/repos/${REPO}/releases/tags/${tag}-windows`);
  const body = await new Promise((ok, no) => { const a = []; res.on('data', (d) => a.push(d)); res.on('end', () => ok(Buffer.concat(a))); res.on('error', no); });
  return JSON.parse(body.toString('utf8'));
}

// نفس مصدر باقي المنصات: version.json، وReleases API احتياطاً
async function latestCode() {
  try {
    const res = await open(`https://raw.githubusercontent.com/${REPO}/main/version.json?t=${Date.now()}`);
    const body = await new Promise((ok, no) => { const a = []; res.on('data', (d) => a.push(d)); res.on('end', () => ok(Buffer.concat(a))); res.on('error', no); });
    const j = JSON.parse(body.toString('utf8'));
    return { code: Number(j.versionCode) || code(j.version), tag: 'v' + j.version, exe: j.windowsExeUrl, page: j.windowsReleaseUrl };
  } catch (e) {
    // احتياطاً: أحدث إصدار وسمه ينتهي بـ -windows (وليس /releases/latest)
    const res = await open(`https://api.github.com/repos/${REPO}/releases?per_page=30`);
    const body = await new Promise((ok, no) => { const a = []; res.on('data', (d) => a.push(d)); res.on('end', () => ok(Buffer.concat(a))); res.on('error', no); });
    const rel = JSON.parse(body.toString('utf8')).find((r) => /^v[\d.]+-windows$/.test(r.tag_name));
    if (!rel) throw new Error('no windows release');
    const tag = rel.tag_name.replace('-windows', '');
    return { code: code(tag), tag };
  }
}

async function download(asset, win) {
  const file = path.join(app.getPath('temp'), path.basename(asset.name));
  const res = await open(asset.browser_download_url);
  const out = fs.createWriteStream(file), hash = crypto.createHash('sha256');
  let got = 0;
  await new Promise((ok, no) => {
    let stall;
    const watch = () => { clearTimeout(stall); stall = setTimeout(() => no(new Error('stalled')), 60000); };
    watch();
    out.on('error', no);
    res.on('data', (d) => { watch(); got += d.length; hash.update(d); out.write(d); if (win && !win.isDestroyed()) win.setProgressBar(got / asset.size); });
    res.on('end', () => { clearTimeout(stall); out.end(ok); });
    res.on('error', no);
    res.on('aborted', () => no(new Error('aborted')));
  });
  if (got !== asset.size) throw new Error('incomplete download');
  if (asset.digest && asset.digest !== 'sha256:' + hash.digest('hex')) throw new Error('checksum mismatch');
  return file;
}

async function install(getWin) {
  if (busy) return { ok: true, message: 'التنزيل جارٍ...' };
  busy = true;
  try {
    const info = await latestCode();
    if (info.code <= code(app.getVersion())) return { ok: false, message: 'أنت على أحدث إصدار' };
    const page = info.page || `https://github.com/${REPO}/releases/tag/${info.tag}-windows`;
    let asset;
    try {
      const rel = await release(info.tag); // للحجم والبصمة
      asset = rel.assets.find((a) => a.browser_download_url === info.exe) || rel.assets.find((a) => /setup.*\.exe$/i.test(a.name));
    } catch (e) { console.warn('[noor] windows release', e.message); }
    if (process.platform !== 'win32') { shell.openExternal(page); return { ok: false, message: 'فُتحت صفحة الإصدار' }; }
    if (!asset) {
      // تعذّر GitHub API (حد الطلبات مثلاً): رابط مثبّت ويندوز المباشر من version.json
      shell.openExternal(info.exe || page);
      return { ok: false, message: info.exe ? 'بدأ تنزيل المثبّت في المتصفح' : 'فُتحت صفحة الإصدار' };
    }
    const err = await shell.openPath(await download(asset, getWin()));
    if (err) throw new Error(err);
    setTimeout(() => app.quit(), 1500); // يحرّر الملفات للمثبّت
    return { ok: true, message: 'يفتح المثبّت الآن...' };
  } catch (e) {
    return { ok: false, message: 'تعذّر التنزيل: ' + e.message };
  } finally {
    busy = false;
    const w = getWin();
    if (w && !w.isDestroyed()) w.setProgressBar(-1);
  }
}

module.exports = function startUpdater(getWin) {
  ipcMain.handle('noor:installUpdate', () => install(getWin));
  const check = async () => {
    try {
      const rel = await latestCode();
      if (rel.code <= code(app.getVersion()) || notified === rel.tag || !Notification.isSupported()) return;
      notified = rel.tag;
      const n = new Notification({ title: 'يوجد تحديث ' + rel.tag, body: 'اضغط هنا: حدّث الآن' });
      n.on('click', () => install(getWin));
      n.show();
    } catch (e) { console.warn('[noor] update check', e.message); }
  };
  check();
  setInterval(check, 6 * 3600000);
};
