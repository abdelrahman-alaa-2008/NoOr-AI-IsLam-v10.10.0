/* Noor Islam 10.9.6: البحث في المقتطفات، الإعدادات والقائمة، اللغة، أثر الضغط */
(function () {
  'use strict';
  var REPO = 'abdelrahman-alaa-2008/NoOr-AI-IsLam-v10.10.6';
  var $ = function (id) { return document.getElementById(id); };
  function el(tag, attrs, text) { var e = document.createElement(tag); for (var k in attrs) e.setAttribute(k, attrs[k]); if (text) e.textContent = text; return e; }
  function get(url) {
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 12000);
    return fetch(url, { cache: 'no-store', signal: c.signal }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).finally(function () { clearTimeout(t); });
  }
  window.noorFetchRelease = function () {
    return get('https://raw.githubusercontent.com/' + REPO + '/main/version.json?t=' + Date.now()).catch(function () {
      return get('https://api.github.com/repos/' + REPO + '/releases?per_page=30').then(function (list) {
        var j = list.filter(function (r) { return /^v\d+\.\d+\.\d+-android$/.test(r.tag_name); })[0];
        if (!j) throw new Error('لا يوجد إصدار أندرويد');
        var v = String(j.tag_name).replace(/^v|-android$/g, ''), p = v.split('.').map(Number);
        var apk = (j.assets || []).filter(function (a) { return a.name === 'Noor-Islam-Android.apk'; })[0];
        if (!apk) throw new Error('لا يوجد APK في آخر إصدار');
        return { version: v, latestVersion: v, versionCode: p[0] * 10000 + p[1] * 100 + p[2], apkUrl: apk.browser_download_url, releaseUrl: j.html_url };
      });
    });
  };

  /* ---------- قائمة القراء ---------- */
  // مطابقة مع نسخة محفوظة من فهرس MP3Quran؛ scripts/check-reciters.js يفحص الروابط الحية عند البناء
  var all = function () { var a = []; for (var i = 1; i <= 114; i++) a.push(i); return a; };
  var FIX = {
    ibrahim_akhdar: ['https://server6.mp3quran.net/akdr/'],
    akram_alaqmi: ['https://server9.mp3quran.net/akrm/'],
    majed_anazi: ['https://server8.mp3quran.net/majd_onazi/', '1,13,14,17-19,30-32,34,43-45,49-51,53,55,56,59,60,67-114'],
    ibrahim_jibreen: ['https://server6.mp3quran.net/jbreen/', '1,3,4,7,8,10,12-21,23,25,27,31-34,36-40,44-114'],
    khalid_jalil: ['https://server10.mp3quran.net/jleel/'],
    waleed_alyemeni: ['https://server6.mp3quran.net/wdee3/'],
    khalifa_taniji: ['https://server12.mp3quran.net/tnjy/'],
    refat: ['https://server14.mp3quran.net/refat/', '1,2,10-12,17-20,48,54-56,69,72,73,75-79,81-83,85-89,96,98,100']
  };
  // صابر عبد الحكم مخفي: رابطه القديم على cdn.mp3quran.net لا يطابق نمط خوادم الفهرس، واسمه لم يظهر في الجزء
  // الذي أمكن قراءته من الفهرس، ولم يتيسر فحص حي. أعده فقط بعد نجاح فتح ملف 001.mp3 من خادم مؤكد.
  var HIDE = { saber_abdulhakam: 1 };
  // مصاحف كاملة (114 سورة، حفص، مرتل) حسب نسخة محفوظة من فهرس MP3Quran. تظهر في قائمة القراء والمصحف الشريف.
  var ADD = [
    ['مصطفى اللاهوني', 6, 'lahoni/'], ['مصطفى رعد العزاوي', 8, 'ra3ad/'], ['ماهر شخاشيرو', 10, 'shaksh/'], ['معيض الحارثي', 8, 'harthi/'],
    ['محمد عثمان خان', 6, 'khan/'], ['محمد صالح عالم شاه', 12, 'shah/'], ['خالد عبدالكافي', 11, 'kafi/'], ['محمد عبدالكريم', 12, 'm_krm/'],
    ['بيشه وا قادر الكردي', 16, 'peshawa/Rewayat-Hafs-A-n-Assem/'], ['نذير المالكي', 16, 'nathier/Rewayat-Hafs-A-n-Assem/'],
    ['مفتاح السلطني', 14, 'muftah_sultany/Rewayat-Hafs-A-n-Assem/'], ['أحمد ديبان', 16, 'deban/Rewayat-Hafs-A-n-Assem/'],
    ['ياسر سلامة', 12, 'salamah/Rewayat-Hafs-A-n-Assem/'], ['أكرم العلاقمي', 9, 'akrm/']
  ].map(function (r) {
    var url = 'https://server' + r[1] + '.mp3quran.net/' + r[2];
    return { id: 'n4_' + r[2].split('/')[0].toLowerCase(), name: 'الشيخ ' + r[0], bio: 'المصحف المرتل برواية حفص عن عاصم (114 سورة)', localImg: '', noPhoto: true,
      moshafs: [{ label: 'المصحف المرتل', type: 'murattal', server: url, desc: 'المصحف المرتل (114 سورة) — MP3Quran' }] };
  });
  function range(t) { var o = []; t.split(',').forEach(function (p) { var r = p.split('-'); for (var i = +r[0]; i <= +(r[1] || r[0]); i++) o.push(i); }); return o; }
  function fix(sh) {
    var f = FIX[sh.id]; if (!f || sh._n4) return; sh._n4 = 1;
    var list = f[1] ? range(f[1]) : all(), label = 'المصحف المرتل';
    sh.moshafs = [{ label: label, type: 'murattal', server: f[0], allowed: f[1] ? list : undefined, desc: label + ' (' + list.length + ' سورة) — MP3Quran' }];
    sh.bio = label + ' برواية حفص عن عاصم (' + list.length + ' سورة)';
    delete sh.ayahEditions_mujawwad;
  }
  var saeed = function (s) { return s.id === 'saeed' || /سيد سعيد/.test(s.name || ''); };
  function rank(s) {
    var t = (s.moshafs || []).map(function (m) { return m.type; }), mr = t.indexOf('murattal') >= 0, mj = t.indexOf('mujawwad') >= 0;
    return mr && mj ? 0 : mr ? 1 : 2; // مجود فقط (مثل السيد سعيد) في آخر القائمة
  }
  /* صوت واحد لكل شيخ: لا يظهر نفس الخادم أو نفس الملف تحت شيخين */
  var bare = function (x) { return String(x || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/^\s*الشيخ\s+/, '').replace(/\s+/g, ' ').trim(); };
  var arch = function (m) { return /archive\.org/.test(m.server); };
  var urlsOf = function (m) { var o = []; Object.keys(m.files || {}).forEach(function (k) { o = o.concat(m.files[k].urls); }); return o; };
  var itemOf = function (u) { return u.split('/cors/')[1].split('/')[0]; };
  function oneVoice(list) {
    list = list.filter(function (s) { return bare(s.name) !== 'علي محمود'; });
    var items = {}, used = {};
    list.forEach(function (s) { (s.moshafs || []).forEach(function (m) { if (arch(m)) urlsOf(m).forEach(function (u) { var id = itemOf(u); (items[id] = items[id] || {})[bare(s.name)] = 1; }); }); });
    return list.map(function (s) {
      var changed = false, ms = [];
      (s.moshafs || []).forEach(function (m) {
        if (!arch(m)) {
          var k = m.server.toLowerCase().replace(/^https?:\/\//, '').replace(/\/+/g, '/').replace(/\/$/, '');
          if (used[k] && used[k] !== bare(s.name)) { changed = true; return; }
          used[k] = bare(s.name); ms.push(m); return;
        }
        var files = {}, n = 0, cut = false;
        Object.keys(m.files || {}).forEach(function (k) {
          /* تسجيل منسوب لأكثر من شيخ: لا نعرف صاحبه فنحذفه من الجميع */
          var u = m.files[k].urls.filter(function (x) { return Object.keys(items[itemOf(x)]).length === 1; });
          if (u.length !== m.files[k].urls.length) cut = true;
          if (u.length) { files[k] = { full: m.files[k].full, urls: u }; n++; }
        });
        if (cut) changed = true;
        if (n) ms.push(cut ? Object.assign({}, m, { files: files, allowed: Object.keys(files).map(Number) }) : m);
      });
      return changed ? Object.assign({}, s, { moshafs: ms }) : s;
    });
  }
  window.noorSheikhs = function (list) {
    list.forEach(fix);
    var servers = {};
    list.forEach(function (s) { if (!HIDE[s.id]) (s.moshafs || []).forEach(function (m) { servers[m.server] = 1; }); });
    list = list.concat(ADD.filter(function (a) { return !servers[a.moshafs[0].server]; }));
    return oneVoice(list).filter(function (s) { return saeed(s) || String(s.id).indexOf('my_') === 0 || (!HIDE[s.id] && s.moshafs && s.moshafs.length); })
      .sort(function (a, b) { return rank(a) - rank(b); });
  };

  var css = '*{-webkit-tap-highlight-color:transparent}' +
    'button,[role=button],.nv-tile{transition:transform .12s ease,opacity .12s ease!important}' +
    'button:active:not(:disabled),[role=button]:active,.nv-tile:active{transform:scale(.985)!important;opacity:.88;box-shadow:none!important;filter:none!important;animation:none!important}' +
    'button:focus-visible{outline:2px solid #fbbf24;outline-offset:2px;box-shadow:none!important}' +
    '@media (prefers-reduced-motion:reduce){button,[role=button],.nv-tile{transition:none!important}button:active,.nv-tile:active{transform:none!important}}' +
    /* قائمة القراء فقط — المصحف المستقل لا يتأثر */
    '#mushaf-card,#sync-mode-badge,#noor-player-box [onclick^="scrollToActiveAyah"],.noor-track-mini,#q-full,#tab-quran .noor-qbar,#tab-quran .noor-track-btn{display:none!important}' +
    '.n4-s button,.n4-s input,.n4-s select{background:#022c22;color:#fde68a;border:1px solid #fbbf2466;border-radius:10px;padding:10px;font:inherit;font-weight:700}'+
    '.n4-s{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}.n4-s input{flex:1;min-width:200px}.n4-s .res{width:100%;display:grid;gap:4px;max-height:40vh;overflow:auto;text-align:right}.n4-s .msg{width:100%;font-size:13px}';

  /* ---------- اللغة: أسماء الواجهة فقط. النص القرآني والتفسير لا يُترجمان ---------- */
  var EN = { 'الرئيسية': 'Home', 'قائمة القراء': 'Reciters', 'الابتهالات': 'Ibtihalat', 'الأحاديث': 'Hadith', 'الأذكار': 'Adhkar', 'الرقية': 'Ruqyah', 'الورد اليومي': 'Daily Wird', 'السبحة': 'Tasbih', 'أسماء الله': 'Names of Allah', 'المواقيت': 'Prayer Times', 'القبلة': 'Qibla', 'التفسير': 'Tafsir', 'المزايا': 'Features', 'الإعدادات': 'Settings', 'القائمة': 'Menu', 'فحص التحديثات': 'Check for updates', 'مسح الكاش وإعادة التحميل': 'Clear cache and reload', 'تقليل الحركة': 'Reduce motion', 'إغلاق': 'Close', 'تشغيل الصوت': 'Play audio', 'مشاركة الآية': 'Share verse', 'مشاركة الدعاء': 'Share dua', 'متابعة من آخر علامة': 'Resume from bookmark', 'تنزيل السورة MP3': 'Download surah MP3' };
  [['المنصة الإيمانية الشاملة', 'The complete faith platform'], ['آية اليوم', 'Verse of the day'], ['دعاء مأثور', 'Daily dua'], ['أقسام المنصة', 'Sections'], ['القارئ', 'Reciter'], ['التواصل معنا', 'Contact us'], ['أوفلاين وأونلاين', 'Offline & online'], ['دليل المسلم', 'Muslim guide'], ['مقتطفات الشيوخ', 'Reciter clips'], ['المصحف الشريف', 'Holy Mushaf'], ['الإشعارات', 'Notifications'], ['تغيير القارئ', 'Change reciter'], ['القراء والمصاحف', 'Reciters & mushafs'], ['بث مباشر 24/7', 'Live 24/7'], ['المصحف المرتل', 'Murattal'], ['المصحف المجود', 'Mujawwad'], ['المصحف المعلّم', 'Teaching mushaf'], ['إيقاف', 'Pause'], ['تشغيل', 'Play'], ['السابق', 'Previous'], ['التالي', 'Next'], ['حفظ', 'Save'], ['إلغاء', 'Cancel'], ['مشاركة', 'Share'], ['نسخ', 'Copy'], ['بحث', 'Search'], ['الكل', 'All'], ['الفجر', 'Fajr'], ['الشروق', 'Sunrise'], ['الظهر', 'Dhuhr'], ['العصر', 'Asr'], ['المغرب', 'Maghrib'], ['العشاء', 'Isha']].forEach(function (p) { EN[p[0]] = p[1]; });
  "تحديث صورة الشيخ=Update sheikh photo|رفع صورة حديثة من جهازك:=Upload a photo:|لصق رابط صورة مباشر (URL):=Paste an image URL:|استعادة الصورة الأصلية=Restore original photo|نور الإسلام=Noor Islam|۞ المنصة الإيمانية الشاملة ۞=۞ The complete faith platform ۞|🕌 الأذان=🕌 Adhan|📻 الإذاعات=📻 Radios|🧭 دليل المسلم=🧭 Muslim guide|✨ المزايا=✨ Features|📶 أوفلاين وأونلاين=📶 Offline & online|مواقيت الصلاة=Prayer times|اتجاه القبلة=Qibla|موسوعة الأذكار=Adhkar library|السبحة الإلكترونية=Digital tasbih|الأحاديث النبوية=Prophetic hadith|الرقية الشرعية=Ruqyah|أسماء الله الحسنى=Names of Allah|الابتهالات والتواشيح=Ibtihalat & tawashih|🌙 المظهر الداكن=🌙 Dark mode|تشغيل الذكر=Play dhikr|أهلاً بك=Welcome|المصحف كامل=Full mushaf|استمع إلى قارئك المفضل=Listen to your reciter|الأذكار والورد=Adhkar & wird|السبحة الذكية=Smart tasbih|عداد التسبيح=Tasbih counter|السنة المطهّرة=The Sunnah|آيات بأصوات الشيوخ=Verses by reciters|البوصلة الدقيقة=Precise compass|الوقاية والشفاء=Protection & healing|البث الإذاعي المباشر=Live radio|إذاعة القرآن الكريم=Quran radio|مركز المزايا=Feature hub|أدوات إسلامية=Islamic tools|المعاني والفضائل=Meanings & virtues|إعادة المحاولة=Retry|متابعة من آخر علامة 🔖=Resume from bookmark 🔖|قسم الابتهالات المستقل=Ibtihalat section|إعادة المحاولة / مصدر آخر=Retry / other source|➕ إضافة شيخ من عندي=➕ Add a reciter|⭐ الشيوخ اللي ضفتهم=⭐ My reciters|تحميل السورة الحالية=Download current surah|تحميل المصحف كامل (114 سورة)=Download all 114 surahs|حذف المحمّل=Delete downloads|مكتبة الابتهالات والتواشيح الدينية=Ibtihalat library|العودة لقائمة المبتهلين=Back to munshids|عرض كامل المكتبة=Show full library|تنزيل الابتهال MP3=Download MP3|موسوعة الأحاديث النبوية الصحيحة=Authentic hadith library|موسوعة الأذكار اليومية الشاملة=Daily adhkar library|إعادة تعيين القسم=Reset section|إذاعة الرقية الشرعية المباشرة=Live ruqyah radio|تشغيل / إعادة المحاولة=Play / retry|دليل آيات وأدعية الرقية المأثورة=Ruqyah verses and duas|إضافة=Add|المسبحة الإلكترونية الذكية=Smart tasbih|سبّح=Count|تصفير العداد=Reset counter|صوت النقر=Click sound|أسماء الله الحسنى (99)=99 Names of Allah|📍 تلقائي حسب موقعي=📍 Automatic by location|اتجاه القبلة الشريفة=Qibla direction|تحديد الموقع (GPS)=Locate (GPS)|تفعيل البوصلة الحية (للهواتف)=Enable live compass|قراءة المصحف بالصفحة والجزء=Read by page and juz|التفسير الميسر=Simplified tafsir|البحث في القرآن=Search the Quran|مساعد الحفظ والتكرار=Memorization helper|تنزيل السور والاستماع بدون إنترنت=Offline surah downloads|خطة ختم القرآن=Khatma plan|أدعية من القرآن الكريم=Quranic duas|قصص الأنبياء في القرآن=Stories of the prophets|المناسبات والعد التنازلي=Occasions countdown|التقويم الهجري وأيام الصيام=Hijri calendar & fasting|محول التاريخ إلى هجري=Hijri date converter|حاسبة زكاة المال=Zakat calculator|متابعة قضاء الصلوات والصيام=Make-up prayers & fasts|سجل صلوات الأسبوع=Weekly prayer log|تنبيه عند دخول وقت الصلاة=Prayer time alert|مسابقة إسلامية=Islamic quiz|مفكرة التدبر=Reflection notes|القراء المفضلون=Favorite reciters|إعدادات المشغل=Player settings|تكبير الخط لسهولة القراءة=Larger text|إحصائياتي=My stats|نسخة احتياطية من بياناتك=Back up your data|تثبيت التطبيق (أندرويد وويندوز)=Install the app (Android & Windows)|مكتبة الأدعية (76)=Dua library (76)|مؤقت النوم للصوت=Sleep timer|نمط الجهاز والسيرفرات=Device mode & servers|آية عشوائية للتدبر=Random verse|خطوات الوضوء=Wudu steps|كيفية الصلاة=How to pray|عداد الاستغفار=Istighfar counter|متابعة صيام رمضان=Ramadan fasting tracker|إبقاء الشاشة مضاءة=Keep screen on|شارك التطبيق=Share the app|سنن اليوم=Today's sunnahs|أدعية المواقف اليومية=Everyday duas|مكتبة الأذكار=Adhkar library|آية الكرسي والمعوذات=Ayat al-Kursi & Mu'awwidhat|فضائل الأيام والمواسم=Virtues of days and seasons|أركان الإسلام والإيمان=Pillars of Islam and faith|حاسبة زكاة الفطر=Zakat al-Fitr calculator|الأيام البيض القادمة=Upcoming white days|مسبحة بأذكار وأهداف=Tasbih with goals|سجل صدقاتي=Charity log|دفتر الشكر والحمد=Gratitude journal|متابعة أجزاء القرآن=Juz tracker|حديث عشوائي=Random hadith|المظهر والتصميم=Appearance|التوبة=Repentance|حاسبة الفدية والكفارات=Fidya & kaffara calculator|الثلث الأخير من الليل (قيام الليل)=Last third of the night|حاسبة زكاة الزروع والثمار=Crop zakat calculator|حاسبة زكاة الذهب والفضة=Gold & silver zakat|دليل الوضوء والغسل خطوة بخطوة=Wudu and ghusl guide|دليل عدد ركعات الصلوات والسنن=Rak'ahs guide|← كل المزايا=← All features|📻 الإذاعات الإسلامية المباشرة=📻 Live Islamic radios|▶ تشغيل=▶ Play|🔁 مصدر آخر=🔁 Other source|🔔 فعّل الأذان=🔔 Enable adhan|الموقع وطريقة الحساب=Location & method|📍 حدّد موقعي بدقة=📍 Locate me|مواقيت اليوم=Today's times|☀️ الشروق=☀️ Sunrise|⏰ تنبيه قبل دخول الصلاة=⏰ Pre-prayer alert|استخدام الافتراضية=Use default|المظهر=Appearance|الأذان=Adhan|الإذاعات=Radios|الورد اليومي=Daily wird|المزيد=More|القرآن=Quran".split('|').forEach(function (p) { var i = p.indexOf('='); EN[p.slice(0, i)] = p.slice(i + 1); });
  var lang = 'ar'; try { if (localStorage.getItem('noor_lang') === 'en') lang = 'en'; } catch (e) {}
  var AR = {}; Object.keys(EN).forEach(function (k) { AR[EN[k]] = k; });
  var SKIP = '#noor-pages,.mq-tf-ayah,.sheikh-name,#mushaf-card,#surah-verses,#tab-mushaf,#ms-text,.mq-modal,.cl-txt,script,style';
  function translate(root) {
    var map = lang === 'en' ? EN : AR, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) {
      var k = n.nodeValue.trim();
      if (k && Object.prototype.hasOwnProperty.call(map, k) && !(n.parentElement && n.parentElement.closest(SKIP))) n.nodeValue = n.nodeValue.replace(k, map[k]);
    }
  }
  function setLang(l) {
    lang = l; try { localStorage.setItem('noor_lang', l); } catch (e) {}
    document.documentElement.lang = l; document.documentElement.dir = l === 'en' ? 'ltr' : 'rtl'; translate(document.body);
    if (!watcher && window.MutationObserver) {
      watcher = new MutationObserver(function (ms) { if (lang === 'en') ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) translate(n); else if (n.parentElement) translate(n.parentElement); }); }); });
      watcher.observe(document.body, { childList: true, subtree: true });
    }
  }
  var watcher = null;
  window.__noorToast = function () {};

  /* ---------- قسم التحديث واللغة داخل الإعدادات ---------- */
  window.n4Extras = function (sec) {
    if (!sec) return;
    sec.textContent = '';
    var row = el('div', { class: 'nv-pills' }), status = el('p', { id: 'n4-status', 'aria-live': 'polite' });
    var up = el('button', { type: 'button', class: 'nv-pill', id: 'n4-upd' }, 'فحص التحديثات');
    var lg = el('button', { type: 'button', class: 'nv-pill', id: 'n4-lang' }, lang === 'ar' ? 'English' : 'العربية');
    up.onclick = function () { window.__noorToast = function (t) { status.textContent = t; }; window.checkForAppUpdate(); };
    lg.onclick = function () { setLang(lang === 'ar' ? 'en' : 'ar'); window.n4Extras(sec); };
    row.appendChild(up); row.appendChild(lg); sec.appendChild(row); sec.appendChild(status); translate(sec);
  };

  /* ---------- البحث في المقتطفات ---------- */
  // مقارنة على هيكل الحروف: بلا تشكيل ولا ألفات، حتى يطابق الرسم العثماني الكتابة العادية
  function norm(s) {
    return String(s).replace(/\[[a-z](?::\d+)?\[([^\]]*)\]/g, '$1').replace(/و\u0670/g, 'ا').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[اأإآٱء]/g, '').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/[^\u0621-\u064A0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  var SN = 'الفاتحة البقرة آل_عمران النساء المائدة الأنعام الأعراف الأنفال التوبة يونس هود يوسف الرعد إبراهيم الحجر النحل الإسراء الكهف مريم طه الأنبياء الحج المؤمنون النور الفرقان الشعراء النمل القصص العنكبوت الروم لقمان السجدة الأحزاب سبأ فاطر يس الصافات ص الزمر غافر فصلت الشورى الزخرف الدخان الجاثية الأحقاف محمد الفتح الحجرات ق الذاريات الطور النجم القمر الرحمن الواقعة الحديد المجادلة الحشر الممتحنة الصف الجمعة المنافقون التغابن الطلاق التحريم الملك القلم الحاقة المعارج نوح الجن المزمل المدثر القيامة الإنسان المرسلات النبأ النازعات عبس التكوير الانفطار المطففين الانشقاق البروج الطارق الأعلى الغاشية الفجر البلد الشمس الليل الضحى الشرح التين العلق القدر البينة الزلزلة العاديات القارعة التكاثر العصر الهمزة الفيل قريش الماعون الكوثر الكافرون النصر المسد الإخلاص الفلق الناس'.split(' ').map(function (x) { return x.replace('_', ' '); });
  var index = null;
  function load() {
    if (index) return Promise.resolve(index);
    return window.NoorTJ.load().then(function (d) {
      index = [];
      d.texts.forEach(function (t, s) { t.forEach(function (x, a) { index.push({ s: s + 1, a: a + 1, t: x.replace(/\[[a-z](?::\d+)?\[([^\]]*)\]/g, '$1'), n: norm(x) }); }); });
      return index;
    });
  }
  function find(q) {
    q = q.replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).trim();
    var m = /^(.*?)[\s:،-]*(\d+)$/.exec(q), one = /^(\d+)\s*[:\s]\s*(\d+)$/.exec(q), n = norm(q);
    var sura = function (name) { var k = norm(name.replace(/^سورة\s+/, '')); for (var i = 0; i < 114; i++) if (norm(SN[i]) === k) return i + 1; return 0; };
    if (one) return index.filter(function (v) { return v.s === +one[1] && v.a === +one[2]; });
    if (m && sura(m[1])) return index.filter(function (v) { return v.s === sura(m[1]) && v.a === +m[2]; });
    if (sura(q)) return index.filter(function (v) { return v.s === sura(q); });
    if (n.length < 2) return [];
    var r = inside(n, key); if (!r.length) r = inside(n, loose); // من أي موضع في الآية، ولو امتد الكلام للآية التالية
    return r.length ? r : match(q);
  }
  // مفتاح البحث: بلا مسافات ولا حروف مكررة (يا أيها / يأيها ، الليل / اليل)
  function key(n) { return n.replace(/ /g, '').replace(/(.)\1+/g, '$1'); }
  function loose(n) { return key(n.replace(/[وي]/g, '')); }
  var joined = {};
  function inside(n, f) {
    var k = f(n); if (k.length < 3) return [];
    var J = joined[f.name] || (joined[f.name] = build(f)), out = [];
    J.forEach(function (s) {
      for (var at = s.text.indexOf(k); at >= 0 && out.length < 60; at = s.text.indexOf(k, at + k.length)) {
        var i = s.start.length - 1; while (s.start[i] > at) i--;
        if (out.indexOf(s.ay[i]) < 0) out.push(s.ay[i]);
      }
    });
    return out;
  }
  function build(f) {
    var J = [];
    index.forEach(function (v) {
      var s = J[v.s - 1] || (J[v.s - 1] = { text: '', start: [], ay: [] });
      s.start.push(s.text.length); s.ay.push(v); s.text += f(v.n);
    });
    return J;
  }
  function ocr(file, say) {
    if (navigator.onLine === false) return Promise.reject(new Error('البحث بالصورة يحتاج اتصالاً بالإنترنت'));
    say('جاري قراءة الصورة (أول مرة قد تستغرق وقتاً)…');
    var ready = window.Tesseract ? Promise.resolve() : new Promise(function (ok, no) { var s = el('script', { src: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js' }); s.onload = ok; s.onerror = function () { s.remove(); no(new Error('تعذّر تحميل أداة قراءة الصور')); }; document.head.appendChild(s); });
    return ready.then(function () { return window.Tesseract.recognize(file, 'ara'); }).then(function (r) { return r.data.text; });
  }
  function match(text) { // ترتيب الآيات بعدد ثلاثيات الكلمات/الحروف المشتركة
    var n = norm(text).replace(/\d/g, ''), words = n.split(' ').filter(function (w) { return w.length > 1; });
    if (words.length < 2) return [];
    return index.map(function (v) {
      var t = ' ' + v.n + ' ', hit = 0, total = v.n.split(' ').length;
      words.forEach(function (w) { if (t.indexOf(' ' + w + ' ') >= 0) hit++; });
      return { v: v, hit: hit, score: hit / Math.max(total, 4) };
    }).filter(function (x) { return x.hit >= 2 && x.score >= 0.35; }).sort(function (a, b) { return b.score - a.score || b.hit - a.hit; }).slice(0, 10).map(function (x) { return x.v; });
  }
  window.noorClipSearch = function (root, C, play) {
    var box = el('div', { class: 'n4-s' }), q = el('input', { type: 'search', placeholder: 'بحث: نص الآية أو اسم السورة ورقم الآية', 'aria-label': 'بحث' });
    var pick = el('button', { type: 'button' }, '📷 بحث بالصورة'), file = el('input', { type: 'file', accept: 'image/*', hidden: '' });
    var msg = el('div', { class: 'msg', 'aria-live': 'polite' }), res = el('div', { class: 'res' });
    [q, pick, file, msg, res].forEach(function (e) { box.appendChild(e); });
    root.querySelector('.cl-main').prepend(box);
    var say = function (t) { msg.textContent = t; };
    function show(list) {
      res.textContent = '';
      list.slice(0, 30).forEach(function (v) {
        var b = el('button', { type: 'button' }, SN[v.s - 1] + ' ' + v.a + ' — ' + v.t);
        b.onclick = function (e) {
          e.stopPropagation();
          var to = window.noorRukuEnd ? window.noorRukuEnd(v.s, v.a) : v.a;
          var i = C.findIndex(function (c) { return c[1] === v.s && c[2] === v.a && c[3] === to; });
          if (i < 0) { i = C.push(['سورة ' + SN[v.s - 1], v.s, v.a, to]) - 1; var sel = root.querySelector('#cl-sel'); sel.add(new Option(C[i][0] + ' (' + v.s + ':' + v.a + (to !== v.a ? '-' + to : '') + ')', i)); }
          res.textContent = ''; play(i);
        };
        res.appendChild(b);
      });
    }
    var timer;
    q.oninput = function () { clearTimeout(timer); timer = setTimeout(function () { if (!q.value.trim()) { show([]); say(''); return; } load().then(function () { var l = find(q.value); show(l); say(l.length ? 'النتائج: ' + l.length : 'لا توجد نتائج'); }); }, 200); };
    pick.onclick = function (e) { e.stopPropagation(); file.click(); };
    file.onchange = function () {
      var f = file.files[0]; if (!f) return; file.value = '';
      load().then(function () { return ocr(f, say); }).then(function (t) { var l = match(t); show(l); say(l.length ? 'أقرب الآيات — تأكد قبل التشغيل:' : 'الصورة غير واضحة. صوّر الآية عن قرب بإضاءة جيدة، أو اكتب جزءاً منها.'); }).catch(function (e) { say(e.message || 'تعذّر قراءة الصورة'); });
    };
  };

  if (navigator.serviceWorker && navigator.serviceWorker.controller) {
    var reloaded = false; // تحديث فوري للواجهة عند استلام عامل خدمة جديد
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      /* 10.10.0: لا إعادة تحميل أثناء الاستخدام: فقط عند مغادرة الصفحة وبدون صوت يعمل */
      document.addEventListener('visibilitychange', function () {
        if (reloaded || !document.hidden) return;
        if ([].some.call(document.querySelectorAll('audio'), function (a) { return !a.paused; })) return;
        reloaded = true; location.reload();
      });
    });
  }
  /* ---------- بحث الابتهالات: كل المبتهلين أو واحد ---------- */
  function plain(t) { return String(t || '').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase().trim(); }
  var IBT_STORE = 'noor_ibt_lib';
  function stored() { try { return JSON.parse(localStorage.getItem(IBT_STORE) || '[]'); } catch (e) { return []; } }
  function remember(list) {
    var seen = {}, all = list.concat(stored()).filter(function (t) { if (seen[t.identifier]) return false; seen[t.identifier] = 1; return true; });
    try { localStorage.setItem(IBT_STORE, JSON.stringify(all.slice(0, 400))); } catch (e) {}
  }
  function words(t) { return plain(t).replace(/ء/g, '').replace(/[^\u0621-\u064A0-9a-z ]/g, ' ').split(/\s+/).filter(Boolean); }
  function has(hay, list) { var h = words(hay).join(' '), g = h.replace(/ /g, ''); return list.every(function (w) { return h.indexOf(w) >= 0 || (w.length > 2 && g.indexOf(w) >= 0); }); }
  window.noorIbtSearch = function () {
    var api = window.__noorIbt, tab = $('tab-ibtihalat');
    if (!api || !tab || $('n4-ibt')) return;
    var wrap = el('div', { id: 'n4-ibt' });
    var who = el('select', { 'aria-label': 'المبتهل' });
    who.add(new Option('كل المبتهلين', ''));
    api.db.forEach(function (m) { who.add(new Option(m.name, m.id)); });
    function section(title, hint) {
      var box = el('div', { class: 'n4-s' }), q = el('input', { type: 'search', placeholder: hint, 'aria-label': title });
      var go = el('button', { type: 'button' }, 'ابحث'), msg = el('div', { class: 'msg', 'aria-live': 'polite' }), res = el('div', { class: 'res' });
      [el('b', { class: 'msg' }, title), q, go, msg, res].forEach(function (e) { box.appendChild(e); });
      return { box: box, q: q, go: go, msg: msg, res: res };
    }
    var head = el('div', { class: 'n4-s' }); head.appendChild(who);
    var loc = section('🔎 بحث داخل التطبيق', 'اسم الابتهال أو المبتهل أو جزء من النص');
    var net = section('🌐 بحث من الإنترنت', 'اسم أو مقطع من الأبيات');
    [head, loc.box, net.box].forEach(function (e) { wrap.appendChild(e); });
    tab.prepend(wrap);

    var mubtahilOf = function (creator) {
      var c = words(creator).join(' ');
      return api.db.filter(function (m) { var w = words(m.name.replace(/^الشيخ\s+/, '')); return w.every(function (x) { return c.indexOf(x) >= 0; }); })[0] || null;
    };
    function row(sec, title, who2, source, onPlay) {
      var b = el('button', { type: 'button' }, '▶ ' + title + ' — ' + who2 + ' · ' + source);
      b.onclick = onPlay; sec.res.appendChild(b);
    }
    function playTrack(sec, t, m) { sec.msg.textContent = 'تم اختيار: ' + t.title; api.play(t, m); }

    /* ---- المحلي: بلا أي طلب شبكة ---- */
    function local() {
      var w = words(loc.q.value); loc.res.textContent = ''; loc.msg.textContent = '';
      if (!w.length) return 0;
      var n = 0, seen = {};
      var add = function (title, m, creator, source, fn) {
        var key = words(title).join('') + (m ? m.id : creator);
        if (seen[key] || n >= 60 || (who.value && (!m || m.id !== who.value))) return;
        seen[key] = 1; n++; row(loc, title, m ? m.name : creator, source, fn);
      };
      api.db.forEach(function (m) {
        (m.famousWorks || []).forEach(function (f) {
          var verses = api.verses.filter(function (v) { return v.keys.some(function (k) { return has(f.title, words(k)); }); });
          var hay = [f.title, f.query, m.name].concat(verses.map(function (v) { return v.title + ' ' + v.note + ' ' + v.lines.join(' '); })).join(' ');
          if (has(hay, w)) add(f.title, m, '', 'محلي (التشغيل يحتاج إنترنت)', function () { window.openMubtahil(m.id, f.query); });
        });
      });
      var cached = stored();
      Object.keys(api.state.ibtihalatCache).forEach(function (k) { cached = cached.concat(api.state.ibtihalatCache[k]); });
      cached.filter(function (t) { return t && window.noorIbtOk && window.noorIbtOk(t.title, '', t.creator, t.description, t.identifier); }).forEach(function (t) {
        var m = mubtahilOf(t.creator);
        if (has([t.title, t.creator, t.description || '', m ? m.name : ''].join(' '), w)) add(t.title, m, t.creator, 'محلي', function () { playTrack(loc, t, m); });
      });
      api.verses.forEach(function (v) {
        if (!who.value && has(v.title + ' ' + v.lines.join(' '), w)) add(v.title, null, 'المبتهل غير محدد', 'نص محلي — يبحث عن تسجيل أونلاين', function () { net.q.value = v.title; online(); });
      });
      loc.msg.textContent = n ? 'النتائج: ' + n : 'لا توجد نتائج داخل التطبيق.';
      return n;
    }

    /* ---- الإنترنت: واجهة archive.org الحية ---- */
    var seq = 0;
    function ask(q) {
      var url = 'https://archive.org/advancedsearch.php?q=' + encodeURIComponent(q) + '&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=description&fl[]=subject&sort[]=downloads+desc&rows=40&output=json';
      return get(url).then(function (j) { return (j.response && j.response.docs) || []; });
    }
    function online() {
      var raw = net.q.value.replace(/["\\():\[\]{}^~*?!+\-\/]/g, ' ').replace(/\s+/g, ' ').trim(), my = ++seq;
      var chosen = api.db.filter(function (m) { return m.id === who.value; })[0];
      net.res.textContent = '';
      if (!raw && !chosen) { net.msg.textContent = 'اكتب كلمة أو مقطعاً للبحث.'; return; }
      if (navigator.onLine === false) { net.msg.textContent = 'لا يوجد اتصال بالإنترنت.'; return; }
      net.msg.textContent = 'جاري البحث في archive.org…';
      var bare = raw.replace(/[\u064B-\u065F\u0670]/g, '');
      var forms = [bare, bare.replace(/[أإآ]/g, 'ا')].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      var fields = function (expr) { return '(title:' + expr + ' OR description:' + expr + ' OR creator:' + expr + ' OR subject:' + expr + ')'; };
      var scope = chosen ? '(creator:("' + chosen.name.replace(/^الشيخ\s+/, '') + '") OR title:("' + chosen.name.replace(/^الشيخ\s+/, '') + '"))'
        : '(' + fields('(ابتهال OR ابتهالات OR تواشيح OR مناجاة)') + ' OR creator:(' + api.db.map(function (m) { return '"' + m.name.replace(/^الشيخ\s+/, '') + '"'; }).join(' OR ') + '))';
      var tail = ' AND ' + scope + ' AND mediatype:(audio)';
      var queries = forms.length ? [
        '(' + forms.map(function (f) { return fields('("' + f + '")'); }).join(' OR ') + ')' + tail,
        fields('(' + forms[forms.length - 1].split(' ').join(' AND ') + ')') + tail
      ] : [scope + ' AND mediatype:(audio)'];
      // مقطع معروف من نص مرفق: نبحث أيضاً بعنوان الابتهال
      var w = words(raw);
      if (w.length > 1) api.verses.forEach(function (v) { if (has(v.lines.join(' '), w)) queries.push(fields('("' + words(v.title).join(' ') + '")') + tail); });
      Promise.all(queries.map(function (q) { return ask(q).then(function (d) { return d; }, function () { return null; }); })).then(function (sets) {
        if (my !== seq) return;
        if (sets.every(function (x) { return x === null; })) { net.msg.textContent = 'تعذّر الوصول إلى archive.org، حاول لاحقاً.'; return; }
        var seen = {}, found = [];
        sets.forEach(function (d) { (d || []).forEach(function (x) {
          if (seen[x.identifier]) return; seen[x.identifier] = 1;
          var str = function (v) { return Array.isArray(v) ? v.join(' ') : String(v || ''); };
          var title = str(x.title) || x.identifier;
          if (!window.noorIbtOk || !window.noorIbtOk(title, x.subject, x.creator, x.description, x.identifier)) return;
          found.push({ identifier: x.identifier, title: title, creator: str(x.creator) || 'غير مذكور', description: str(x.description).replace(/<[^>]*>/g, ' ').slice(0, 300) });
        }); });
        remember(found);
        found.slice(0, 60).forEach(function (t) { var m = mubtahilOf(t.creator + ' ' + t.title); row(net, t.title, m ? m.name : t.creator, 'إنترنت', function () { playTrack(net, t, m); }); });
        net.msg.textContent = found.length ? 'النتائج: ' + found.length : 'لا توجد نتائج على الإنترنت.';
      });
    }
    var t1, t2;
    loc.q.oninput = function () {
      clearTimeout(t1); clearTimeout(t2);
      t1 = setTimeout(function () {
        if (local() === 0 && words(loc.q.value).join('').length > 3) t2 = setTimeout(function () { net.q.value = loc.q.value; online(); }, 900);
      }, 200);
    };
    loc.go.onclick = local;
    net.go.onclick = online;
    net.q.onkeydown = function (e) { if (e.key === 'Enter') online(); };
    who.onchange = function () { local(); if (net.q.value) online(); };
  };

  function init() {
    document.head.appendChild(el('style', {}, css));
    try { if (localStorage.getItem('noor_reduce') === '1') document.head.appendChild(el('style', { id: 'n4-rm' }, '*{animation:none!important;transition:none!important}')); } catch (e) {}
    if (lang === 'en') setTimeout(function () { setLang('en'); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---------- زر البث الرسمي عند تعذّر التشغيل ---------- */
(function () {
  function start() {
    var a = document.getElementById('main-radio-audio'), st = document.getElementById('radio-state');
    if (!a || !st || document.getElementById('n4-official')) return;
    var off = document.createElement('button');
    off.type = 'button'; off.id = 'n4-official'; off.textContent = 'فتح البث الرسمي ↗'; off.hidden = true;
    off.className = 'px-3 py-1.5 rounded-lg bg-white/10 text-white text-xs font-bold m-1';
    st.after(off);
    a.addEventListener('noor-live-failed', function () { var l = document.getElementById('radio-official'); off.hidden = !l || l.style.display === 'none'; });
    a.addEventListener('playing', function () { off.hidden = true; });
    document.getElementById('radio-picker').addEventListener('change', function () { off.hidden = true; });
    off.onclick = function () { var l = document.getElementById('radio-official'); if (l) window.open(l.href, '_blank', 'noopener'); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
