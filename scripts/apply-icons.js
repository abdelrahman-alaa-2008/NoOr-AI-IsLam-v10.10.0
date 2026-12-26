// نور الإسلام 10.9.4 — يطبّق أيقونات أندرويد الرسمية (عادية + متكيّفة بكل الكثافات)
const fs = require('fs');
const path = require('path');

const SRC = 'native/android-res';
const RES = 'android/app/src/main/res';

if (!fs.existsSync(RES)) {
  console.log('android res missing — skip');
  process.exit(0);
}
if (!fs.existsSync(SRC)) {
  console.log('native/android-res missing — skip');
  process.exit(0);
}

for (const d of fs.readdirSync(RES)) {
  if (!d.startsWith('mipmap')) continue;
  const dirPath = path.join(RES, d);
  if (!fs.statSync(dirPath).isDirectory()) continue;
  for (const f of fs.readdirSync(dirPath)) {
    if (/^ic_launcher(_round|_foreground|_background)?\.(webp|png|xml)$/.test(f)) {
      fs.unlinkSync(path.join(dirPath, f));
    }
  }
}

let n = 0;
function copyDirRecursive(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir)) {
    const srcEntry = path.join(srcDir, entry);
    const dstEntry = path.join(dstDir, entry);
    const st = fs.statSync(srcEntry);
    if (st.isDirectory()) {
      copyDirRecursive(srcEntry, dstEntry);
    } else if (st.isFile()) {
      fs.copyFileSync(srcEntry, dstEntry);
      n++;
    }
  }
}

for (const d of fs.readdirSync(SRC)) {
  if (!d.startsWith('mipmap')) continue;
  const dir = path.join(SRC, d);
  if (fs.statSync(dir).isDirectory()) {
    copyDirRecursive(dir, path.join(RES, d));
  }
}

const ps = path.join(SRC, 'ic_launcher-playstore.png');
if (fs.existsSync(ps)) {
  fs.mkdirSync('android/app/src/main', { recursive: true });
  fs.copyFileSync(ps, 'android/app/src/main/ic_launcher-playstore.png');
}

console.log('android icons applied:', n, 'files');
