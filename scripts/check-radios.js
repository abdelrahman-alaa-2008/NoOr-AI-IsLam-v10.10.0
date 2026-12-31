// يفحص روابط البث الإذاعي فعلياً (GET بنطاق صغير) ويكتب جدولاً في ملخص GitHub Actions.
// STRICT=1 + FAIL_ON_DEAD=1 => يوقف الخطوة فقط إذا طُلب ذلك صراحةً. (10.9.6: يقرأ القائمة الجديدة QRP_STREAMS + sq:* من www/radios.js)
const fs = require('fs');
global.window = {};
require('../www/radios.js');
const R = window.NOOR_RADIOS;
const stations = new Map();
for (const k of Object.keys(R.streams)) stations.set('QRP_' + k.toUpperCase(), R.streams[k]);
for (const [n, slug] of R.reciters) stations.set(n, [`https://qurango.net/radio/${slug}`, `https://backup.qurango.net/radio/${slug}`]);
const sqs = [].concat(...R.stations.map((s) => s.slice(1))).filter((u) => u.startsWith('sq:')).map((u) => u.slice(3));
async function sqResolve(slug) {
  try {
    const r = await fetch('https://surahquran.com/' + slug + '.html', { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const t = await r.text();
    const bad = /surahquran\.com|pinimg|wikipedia|googleapis|gstatic|\.(png|jpe?g|svg|webp|css|js)(\?|$)/i;
    const all = (t.match(/https?:\/\/[^\s"'<>)\]\\]+/g) || []).filter((x) => !bad.test(x) && !/qurango\.net|mp3quran\.net|8s5u5tpdtwzuv|0tpy1h0kxtzuv|infomaniak\.ch\/coran/i.test(x));
    return all.find((x) => /radiojar\.com|qurango\.net/i.test(x)) || all.find((x) => /\.(mp3|aac|m3u8)(\?|$)|\/(stream|live|listen|radio)[\/?]|:\d{4}\/?/i.test(x)) || null;
  } catch (e) { return null; }
}
async function probe(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  const t0 = Date.now();
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Range: 'bytes=0-4095', 'User-Agent': 'Mozilla/5.0', 'Icy-MetaData': '0' } });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    let bytes = 0;
    if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); bytes = value ? value.length : 0; try { await rd.cancel(); } catch (e) {} }
    return { final: r.url, ok: r.status < 400 && bytes > 0 && /audio|mpeg|aac|ogg|octet-stream|mpegurl/.test(ct), status: r.status, ct, ms: Date.now() - t0 };
  } catch (e) { return { ok: false, status: 0, ct: String(e.name || e.message), ms: Date.now() - t0 }; }
  finally { clearTimeout(t); }
}
(async () => {
  for (const slug of sqs) { const u = await sqResolve(slug); stations.set('sq:' + slug, u ? [u] : []); }
  const rows = ['| الإذاعة | الرابط | النتيجة | HTTP | النوع | ms |', '|---|---|---|---|---|---|'];
  const dead = [];
  for (const [name, urls] of stations) {
    if (!urls.length) { rows.push(`| ${name} | (لم يُستخرج رابط من الصفحة) | ❌ غير مؤكَّد | - | - | - |`); dead.push(name); continue; }
    const res = await Promise.all(urls.map(probe));
    res.forEach((r, i) => rows.push(`| ${name} | ${urls[i]}${r.final && r.final !== urls[i] ? ' ← ' + r.final : ''} | ${r.ok ? '✅ حي' : '❌ لا يعمل'} | ${r.status} | ${r.ct} | ${r.ms} |`));
    if (!res.some((r) => r.ok)) dead.push(name);
  }
  const out = rows.join('\n') + `\n\nإذاعات بلا أي مصدر حي: ${dead.length ? dead.join(', ') : 'لا يوجد'}\n`;
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## فحص الإذاعات\n' + out);
  if (process.env.STRICT === '1' && process.env.FAIL_ON_DEAD === '1' && dead.length) process.exit(1);
})();
