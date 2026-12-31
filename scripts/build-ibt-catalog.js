#!/usr/bin/env node
/* يولّد www/ibt-catalog.js (قوائم تسجيلات كل شيخ) ليُضمَّن في التطبيق.
   يستعمل نفس قاعدة الشيوخ ونفس فلاتر index.html. لا يُفشل البناء عند تعطل archive.org. */
const fs = require('fs');
const html = fs.readFileSync('www/index.html', 'utf8').replace(/\r/g, '');
function cut(from, to) {
  const a = html.indexOf(from), b = a < 0 ? -1 : html.indexOf(to, a);
  if (b < 0) throw new Error('marker not found: ' + from);
  return html.slice(a, b + to.length);
}
function before(from, next) { const s = cut(from, next); return s.slice(0, -next.length); }
const code = [
  before('const IBT_NORM', 'window.noorIbtOk = noorIbtOk;'),
  cut('function normalizeArabicText', '\n        }'),
  cut('const MUBTAHILIN_DB = [', '\n        ];'),
  cut('const IBT_EXTRA_FULL', '];'),
  cut('(function addMoreMubtahilin', '})();'),
  before('function filterStrictIbtihalTracks', 'window.openMubtahil = async'),
  before('async function fetchAllForMubtahil', '// مبتهلون وقراء إضافيون'),
  'return { db: MUBTAHILIN_DB, all: fetchAllForMubtahil };'
].join('\n');
const fetchT = (u) => fetch(u, { signal: AbortSignal.timeout(8000) });
const store = { getItem: () => null, setItem: () => {} };
const api = new Function('state', 'localStorage', 'fetchT', code)({ ibtihalatCache: {} }, store, fetchT);

if (process.argv.includes('--check')) { console.log('sheikhs:', api.db.length); process.exit(0); }
(async () => {
  let old = {};
  try { old = JSON.parse(fs.readFileSync('www/ibt-catalog.js', 'utf8').replace(/^[^=]*=|;\s*$/g, '')); } catch (e) {}
  const out = {};
  const CONCURRENCY = 4;
  let idx = 0;
  async function worker() {
    while (idx < api.db.length) {
      const m = api.db[idx++];
      let list = [];
      try {
        list = await Promise.race([
          api.all(m),
          new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))
        ]);
      } catch (e) { console.warn(m.id, e.message); }
      out[m.id] = Array.isArray(list) && list.length ? list : (old[m.id] || []);
      console.log(m.id, out[m.id].length);
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  fs.writeFileSync('www/ibt-catalog.js', 'window.NOOR_IBT_CATALOG=' + JSON.stringify(out) + ';\n');
})();
