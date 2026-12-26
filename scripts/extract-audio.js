// ينسخ أصوات الأذان من www/audio والصلاة على النبي من www/index.html إلى res/raw
const fs = require('fs');
const path = require('path');

const out = 'android/app/src/main/res/raw';
fs.mkdirSync(out, { recursive: true });

function sanitizeRawName(filename) {
  const ext = path.extname(filename).toLowerCase();
  const base = path
    .basename(filename, ext)
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '');
  return (base || 'audio_item') + ext;
}

const audioDir = 'www/audio';
let copiedAudio = 0;
if (fs.existsSync(audioDir)) {
  for (const f of fs.readdirSync(audioDir)) {
    if (f.startsWith('tauba_')) continue;
    const srcFile = path.join(audioDir, f);
    if (!fs.statSync(srcFile).isFile()) continue;
    const safeName = sanitizeRawName(f);
    fs.copyFileSync(srcFile, path.join(out, safeName));
    copiedAudio++;
  }
}

const indexPath = 'www/index.html';
let writtenSalawat = 0;
if (fs.existsSync(indexPath)) {
  const html = fs.readFileSync(indexPath, 'utf8');
  const m = html.match(/window\.NOOR_SND=(\{[\s\S]*?\});?\s*<\/script>/);
  if (m && m[1]) {
    try {
      const snd = JSON.parse(m[1].replace(/;$/, ''));
      for (const k of Object.keys(snd)) {
        const val = snd[k];
        if (!val || typeof val !== 'string') continue;
        const safeKey = k.toLowerCase().replace(/[^a-z0-9_]/g, '_');
        const buf = Buffer.from(val, 'base64');
        if (buf.length > 0) {
          fs.writeFileSync(path.join(out, 'salawat_' + safeKey + '.mp3'), buf);
          writtenSalawat++;
        }
      }
    } catch (err) {
      console.warn('extract-audio: failed to parse NOOR_SND:', err.message);
    }
  }
}

console.log(`audio ok: copied=${copiedAudio}, salawat=${writtenSalawat}, total=${fs.readdirSync(out).length}`);
