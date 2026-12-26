// يقارن خوادم القراء في الكود بفهرس MP3Quran الحي ويطبع غير المطابق (تقرير، لا يوقف البناء).
const fs = require('fs');
const src = fs.readFileSync('www/index.html', 'utf8') + fs.readFileSync('www/noor-1094.js', 'utf8');
const mine = [...new Set(src.match(/https:\/\/(?:server\d+\.mp3quran\.net|cdn\.mp3quran\.net)\/[A-Za-z0-9_\-\/]+\//g) || [])];
(async () => {
  const j = await (await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar')).json();
  const live = new Set(j.reciters.flatMap((r) => r.moshaf.map((m) => m.server.replace(/([^:])\/\//g, '$1/'))));
  for (const m of src.matchAll(/\['[^'\n]+', (\d+), '([A-Za-z0-9_\-\/]+\/)'\]/g)) mine.push(`https://server${m[1]}.mp3quran.net/${m[2]}`);
  const bad = mine.filter((u) => !live.has(u));
  const out = `القراء: ${mine.length - bad.length} رابطاً مطابقاً، ${bad.length} غير موجود في الفهرس:\n${bad.join('\n')}\n`;
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## فحص القراء\n' + out);
})().catch((e) => console.log('تعذّر الفحص:', e.message));
