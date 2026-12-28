/* نور الإسلام 10.9.8: تنبيهات الصيام، أقرب مسجد، الصلوات الفائتة، الأربعين النووية */
(function () {
  var LEAD = 30, SAHUR = 45; // دقائق قبل الفجر
  var get = function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } };
  var set = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  function el(tag, text, cls) { var e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; return e; }
  function panel(id, title) {
    var s = el('section', '', 'tab-panel'); s.id = 'tab-' + id;
    var box = el('div', '', 'nx-box'); box.appendChild(el('h2', title)); s.appendChild(box);
    document.querySelector('main').appendChild(s); return box;
  }

  var D = window.NOOR_G1098 || {};
  function sections(box, list) {
    (list || []).forEach(function (g) {
      var d = el('details'); d.appendChild(el('summary', g[0]));
      g[1].forEach(function (p) { d.appendChild(el('p', p, 'nx-text')); }); box.appendChild(d);
    });
  }

  /* ---------- الصيام ---------- */
  function hijri(date) {
    var d = new Date(date); d.setDate(d.getDate() + (parseInt(localStorage.getItem('noor_hijri_adj'), 10) || 0));
    var o = {};
    new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' }).formatToParts(d)
      .forEach(function (p) { o[p.type] = parseInt(p.value, 10); });
    return o;
  }
  function fastKind(date) {
    var h = hijri(date), w = date.getDay();
    if ((h.month === 10 && h.day === 1) || (h.month === 12 && h.day >= 10 && h.day <= 13)) return ''; // العيدان وأيام التشريق: لا تنبيه
    if (h.month === 9) return 'رمضان';
    if (h.month === 12 && h.day === 9) return 'يوم عرفة';
    if (h.month === 1 && h.day === 10) return 'عاشوراء';
    if (h.month === 1 && h.day === 9) return 'تاسوعاء';
    if (h.day >= 13 && h.day <= 15) return 'الأيام البيض';
    return w === 1 ? 'الاثنين' : w === 4 ? 'الخميس' : '';
  }
  function fajr(date) {
    var A = window.NoorAdhan; if (!A || !A.calc || !A.cfg) return null;
    var c = A.cfg(), t = A.calc(date, c.lat, c.lon, c.method, c.asr).fajr;
    return t ? +t + ((c.off && c.off.fajr) || 0) * 60000 : null;
  }
  function plan() {
    var on = get('nx_fast', false), sahur = get('nx_sahur', false), out = [], now = Date.now(), base = new Date();
    for (var i = 0; i <= 45 && out.length < 10; i++) {
      var day = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i, 12), kind = fastKind(day);
      if (!kind) continue;
      var prev = new Date(day); prev.setDate(prev.getDate() - 1);
      var a = fajr(prev), b = fajr(day);
      if (on && kind !== 'رمضان' && a && a - LEAD * 60000 > now) out.push({ at: a - LEAD * 60000, body: 'تذكير: غداً صيام ' + kind + '. انوِ الصيام واستعد للسحور.' });
      if (sahur && b && b - SAHUR * 60000 > now) out.push({ at: b - SAHUR * 60000, body: 'وقت السحور — باقي ' + SAHUR + ' دقيقة على الفجر (' + kind + ').' });
    }
    return out.sort(function (x, y) { return x.at - y.at; });
  }
  var timers = [], seq = Promise.resolve();
  function schedule() { seq = seq.then(doSchedule).catch(function (e) { console.warn('noor fasting', e); }); }
  async function doSchedule() {
    timers.forEach(clearTimeout); timers = [];
    var list = plan(), C = window.Capacitor, native = C && C.isNativePlatform && C.isNativePlatform(), ln = native && C.Plugins && C.Plugins.LocalNotifications;
    if (ln) {
      var pend = await ln.getPending();
      var mine = (pend.notifications || []).filter(function (n) { return n.id >= 8100 && n.id < 8200; });
      if (mine.length) await ln.cancel({ notifications: mine.map(function (n) { return { id: n.id }; }) });
      if ((await ln.checkPermissions()).display !== 'granted' || !list.length) return;
      await ln.schedule({ notifications: list.map(function (n, i) { return { id: 8100 + i, title: 'نور الإسلام', body: n.body, schedule: { at: new Date(n.at), allowWhileIdle: true } }; }) });
      return;
    }
    // المتصفح وويندوز: يعمل والتطبيق مفتوح فقط
    list.forEach(function (n) {
      var wait = n.at - Date.now();
      if (wait < 2147000000) timers.push(setTimeout(function () { window.NoorBG && window.NoorBG.notify('نور الإسلام', n.body, 'fast'); }, wait));
    });
  }
  function fastPage() {
    var box = panel('x-fast', 'تنبيهات الصيام والسحور');
    box.appendChild(el('p', 'الاثنين والخميس والأيام البيض ورمضان وتاسوعاء وعاشوراء وعرفة. التاريخ الهجري حسابي (أم القرى)، ويمكن تعديله من الإعدادات لمطابقة الرؤية. الفجر يُحسب حسب موقعك في إعدادات الأذان.'));
    var status = el('p', '', 'nx-note'), next = el('ul');
    function paint() {
      next.textContent = '';
      plan().slice(0, 6).forEach(function (n) { next.appendChild(el('li', new Date(n.at).toLocaleString('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }) + ' — ' + n.body)); });
    }
    [['nx_fast', 'تذكيري قبل يوم الصيام (قبل فجر اليوم السابق بـ' + LEAD + ' دقيقة)'], ['nx_sahur', 'تنبيه السحور (قبل الفجر بـ' + SAHUR + ' دقيقة)']].forEach(function (o) {
      var l = el('label'), c = el('input'); c.type = 'checkbox'; c.checked = get(o[0], false);
      c.onchange = async function () {
        set(o[0], c.checked);
        if (c.checked && window.NoorBG) {
          var st = await window.NoorBG.requestNotif(), C = window.Capacitor;
          if (C && C.isNativePlatform && C.isNativePlatform() && C.Plugins.LocalNotifications) st = (await C.Plugins.LocalNotifications.requestPermissions()).display;
          status.textContent = st === 'granted' ? '' : 'اسمح بالإشعارات من إعدادات الجهاز حتى يصلك التنبيه.';
        }
        schedule(); paint();
      };
      l.appendChild(c); l.appendChild(el('span', o[1])); box.appendChild(l);
    });
    box.appendChild(status); box.appendChild(next); paint(); sections(box, D.fast);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { schedule(); paint(); } });
  }

  /* ---------- أقرب مسجد ---------- */
  function mosquePage() {
    var box = panel('x-mosque', 'أقرب مسجد');
    box.appendChild(el('p', 'تفتح خرائط جوجل وتعرض النتائج حول موقعك. تحتاج إنترنت. المفضلة محفوظة على جهازك فقط.'));
    var sel = el('select'), msg = el('p', '', 'nx-note'), list = el('div'), pos = null;
    sel.setAttribute('aria-label', 'نوع البحث');
    ['مسجد', 'مسجد جامع', 'مصلى نساء', 'دار تحفيظ قرآن'].forEach(function (t) { var o = el('option', t); o.value = t; sel.appendChild(o); });
    function open(u) { window.open(u, '_blank', 'noopener'); }
    function locate(ok) {
      if (window.isSecureContext === false || location.protocol === 'file:') return msg.textContent = 'تحديد الموقع يتطلب HTTPS أو localhost.';
      if (!navigator.geolocation) return msg.textContent = 'هذا المتصفح لا يدعم تحديد الموقع.';
      msg.textContent = 'جاري تحديد موقعك…';
      navigator.geolocation.getCurrentPosition(function (p) { pos = p.coords; msg.textContent = 'تم تحديد موقعك (دقة تقريبية ' + Math.round(p.coords.accuracy) + ' م).'; ok(); },
        function (e) { msg.textContent = e.code === 1 ? 'صلاحية الموقع مرفوضة. فعّلها من إعدادات الجهاز أو المتصفح.' : e.code === 3 ? 'انتهت المهلة. فعّل GPS وحاول في مكان مكشوف.' : 'تعذّر تحديد الموقع.'; },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    }
    var near = el('button', 'ابحث قرب موقعي', 'nx-btn'), any = el('button', 'افتح الخرائط بدون تحديد', 'nx-btn');
    near.onclick = function () { locate(function () { var u = 'https://www.google.com/maps/search/' + encodeURIComponent(sel.value) + '/@' + pos.latitude + ',' + pos.longitude + ',16z'; var a = el('a', 'اعرض النتائج ↗', 'nx-btn'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; msg.appendChild(document.createTextNode(' ')); msg.appendChild(a); }); };
    any.onclick = function () { open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(sel.value + ' قريب')); };
    var name = el('input'); name.type = 'text'; name.placeholder = 'اسم المسجد (احفظه وأنت عنده)'; name.maxLength = 60; name.style.cssText = 'width:100%;padding:10px;border-radius:12px;color:#111;background:#fff';
    var save = el('button', '⭐ احفظ موقعي الحالي كمسجد مفضل', 'nx-btn');
    function paint() {
      list.textContent = '';
      var f = get('nx_mosques', []);
      if (!f.length) return list.appendChild(el('p', 'لا توجد مساجد محفوظة.'));
      f.forEach(function (m, i) {
        var row = el('div', '', 'nx-row'), a = el('a', 'الاتجاهات ↗', 'nx-btn'), del = el('button', '🗑️', 'nx-btn');
        a.href = 'https://www.google.com/maps/dir/?api=1&destination=' + m.lat + ',' + m.lon; a.target = '_blank'; a.rel = 'noopener';
        del.setAttribute('aria-label', 'حذف ' + m.n);
        del.onclick = async function () { if (!(await noorConfirm('حذف «' + m.n + '» من المفضلة'))) return; f.splice(i, 1); set('nx_mosques', f); paint(); };
        [el('b', m.n), a, del].forEach(function (x) { row.appendChild(x); }); list.appendChild(row);
      });
    }
    save.onclick = function () {
      var n = name.value.trim(); if (!n) return msg.textContent = 'اكتب اسم المسجد أولاً.';
      locate(function () { var f = get('nx_mosques', []); f.push({ n: n, lat: pos.latitude, lon: pos.longitude }); set('nx_mosques', f); name.value = ''; msg.textContent = 'تم الحفظ.'; paint(); });
    };
    [sel, near, any, msg, name, save, el('h3', 'مساجدي المفضلة'), list].forEach(function (x) { box.appendChild(x); }); paint();
  }

  /* ---------- الصلوات الفائتة ---------- */
  function qadaPage() {
    var box = panel('x-qada', 'الصلوات الفائتة'), data = get('nx_qada', {}), total = el('p', '', 'nx-note');
    var st = get('nx_qada_stat', { done: 0, log: {}, rate: 5 }), prog = el('p', '', 'nx-note'), bar = el('progress'), inputs = {};
    bar.style.width = '100%'; bar.max = 100;
    function left() { return Object.keys(data).reduce(function (s, k) { return s + (data[k] || 0); }, 0); }
    function sum() {
      var l = left(), all = l + st.done, today = st.log[new Date().toLocaleDateString('en-CA')] || 0;
      total.textContent = 'المتبقي عليك: ' + l + ' صلاة';
      bar.value = all ? st.done * 100 / all : 0;
      prog.textContent = 'قضيت ' + st.done + ' (اليوم ' + today + ')' + (l && st.rate ? ' — بمعدل ' + st.rate + ' يومياً تنتهي خلال ' + Math.ceil(l / st.rate) + ' يوماً' : '');
    }
    [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']].forEach(function (p) {
      var row = el('div', '', 'nx-row'), n = el('input'); n.type = 'number'; n.min = '0'; n.inputMode = 'numeric'; n.value = data[p[0]] || 0; n.setAttribute('aria-label', 'عدد فوائت ' + p[1]);
      function put(v) { v = Math.max(0, parseInt(v, 10) || 0); data[p[0]] = v; n.value = v; set('nx_qada', data); sum(); }
      var done = el('button', 'قضيت واحدة', 'nx-btn'), add = el('button', '+ فائتة', 'nx-btn');
      inputs[p[0]] = put;
      done.onclick = function () {
        if (!data[p[0]]) return;
        var k = new Date().toLocaleDateString('en-CA'); st.done++; st.log[k] = (st.log[k] || 0) + 1; set('nx_qada_stat', st); put(data[p[0]] - 1);
      }; add.onclick = function () { put((data[p[0]] || 0) + 1); }; n.onchange = function () { put(n.value); };
      [el('b', p[1]), n, done, add].forEach(function (x) { row.appendChild(x); }); box.appendChild(row);
    });
    [total, bar, prog].forEach(function (x) { box.appendChild(x); });
    function num(label, val) { var l = el('label'), i = el('input'); i.type = 'number'; i.min = '0'; i.value = val; i.inputMode = 'numeric'; i.style.cssText = 'width:5rem;padding:6px;border-radius:10px;color:#111;background:#fff'; l.appendChild(el('span', label)); l.appendChild(i); box.appendChild(l); return i; }
    var rate = num('خطتي: عدد الصلوات المقضية يومياً', st.rate);
    rate.onchange = function () { st.rate = Math.max(0, parseInt(rate.value, 10) || 0); set('nx_qada_stat', st); sum(); };
    box.appendChild(el('h3', 'حاسبة الفوائت (للتقدير)'));
    var y = num('سنوات', 0), m = num('أشهر', 0), d = num('أيام', 0), calc = el('button', 'أضف المدة إلى الصلوات الخمس', 'nx-btn');
    calc.onclick = function () {
      var days = Math.round((+y.value || 0) * 354 + (+m.value || 0) * 29.5 + (+d.value || 0));
      if (days <= 0 || !confirm('إضافة ' + days + ' صلاة لكل فرض من الخمسة؟ (المرأة تطرح أيام الحيض قبل الإدخال)')) return;
      Object.keys(inputs).forEach(function (k) { inputs[k]((data[k] || 0) + days); }); y.value = m.value = d.value = 0;
    };
    box.appendChild(calc); sum(); sections(box, D.qada);
  }

  /* ---------- الأربعين النووية ---------- */
  function nawawiPage() {
    var box = panel('x-nawawi', 'الأربعين النووية'), done = get('nx_nawawi', {}), count = el('p', '', 'nx-note');
    var list = window.NOOR_NAWAWI || [];
    function paint() { count.textContent = 'حفظت ' + Object.keys(done).length + ' من ' + list.length; }
    box.appendChild(count);
    list.forEach(function (t, i) {
      var d = el('details'), l = el('label'), c = el('input');
      d.appendChild(el('summary', 'الحديث ' + (i + 1))); d.appendChild(el('p', t, 'nx-hadith'));
      var sh = (window.NOOR_NAWAWI_SHARH || [])[i]; if (sh) d.appendChild(el('p', 'المعنى باختصار: ' + sh, 'nx-text'));
      c.type = 'checkbox'; c.checked = !!done[i];
      c.onchange = function () { if (c.checked) done[i] = 1; else delete done[i]; set('nx_nawawi', done); paint(); };
      l.appendChild(c); l.appendChild(el('span', 'حفظته')); d.appendChild(l); box.appendChild(d);
    });
    paint();
  }

  /* ---------- أحاديث الصلاة والجنازة ---------- */
  function hadithPage(id, title, groups) {
    var box = panel(id, title), G = window.NOOR_GUIDES || {};
    box.appendChild(el('p', 'ملخص عملي للأحكام ثم نصوص الأحاديث من الصحيحين. عند الخلاف أو في النوازل راجع أهل العلم.'));
    sections(box, D[id.slice(2)]);
    box.appendChild(el('h3', 'نصوص الأحاديث'));
    groups.forEach(function (g) {
      if (g[1]) box.appendChild(el('h3', g[1]));
      (G[g[0]] || []).forEach(function (h) {
        var d = el('details'); d.appendChild(el('summary', h.t)); d.appendChild(el('p', h.x, 'nx-hadith')); d.appendChild(el('small', h.r)); box.appendChild(d);
      });
    });
  }

  /* ---------- كتب: السيرة وأسباب النزول ---------- */
  function bookPage(id, title, file, name, note) {
    var box = panel(id, title), sel = el('select'), body = el('div'), msg = el('p', '', 'nx-note'), started = false;
    var prev = el('button', 'السابق', 'nx-btn'), next = el('button', 'التالي', 'nx-btn'), nav = el('div', '', 'nx-row');
    sel.setAttribute('aria-label', 'اختر الباب'); nav.appendChild(prev); nav.appendChild(next);
    [el('p', note), msg, sel, body, nav].forEach(function (x) { box.appendChild(x); });
    function show(i) {
      var b = window[name]; i = Math.max(0, Math.min(b.length - 1, i)); sel.value = i; set('nx_pos_' + id, i); body.textContent = '';
      b[i][1].forEach(function (p) { body.appendChild(p.charAt(0) === '§' ? el('h3', p.slice(1)) : el('p', p, 'nx-hadith')); });
    }
    function ready() {
      msg.textContent = '';
      window[name].forEach(function (c, i) { var o = el('option', c[0]); o.value = i; sel.appendChild(o); });
      show(get('nx_pos_' + id, 0));
    }
    sel.onchange = function () { show(+sel.value); };
    prev.onclick = function () { if (window[name]) { show(+sel.value - 1); box.scrollIntoView(); } };
    next.onclick = function () { if (window[name]) { show(+sel.value + 1); box.scrollIntoView(); } };
    // الكتاب كبير: يُحمَّل عند أول فتح للصفحة فقط
    new MutationObserver(function () {
      var s = box.parentNode;
      if (started || !s.offsetParent) return;
      started = true; msg.textContent = 'جاري التحميل…';
      var sc = el('script'); sc.src = file; sc.onload = ready;
      sc.onerror = function () { started = false; sc.remove(); msg.textContent = 'تعذّر تحميل الكتاب. أعد فتح الصفحة.'; };
      document.body.appendChild(sc);
    }).observe(box.parentNode, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  function init() {
    document.head.appendChild(el('style', '.nx-box{max-width:42rem;margin:0 auto;display:grid;gap:12px;padding:18px;border-radius:22px;background:var(--nv-card,#0f172a);color:var(--nv-text,#f8fafc);border:1px solid var(--nv-line,#d97706);text-align:start}.nx-box h2{font:800 1.4rem Cairo,sans-serif;text-align:center}.nx-box label,.nx-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center;font-weight:700}.nx-row b{min-width:4rem}.nx-row input{width:5rem;padding:6px;border-radius:10px;text-align:center;color:#111;background:#fff}.nx-btn{display:inline-block;text-align:center;padding:9px 14px;border-radius:12px;font-weight:800;background:#0b8a5e;color:#fff}.nx-box details{border:1px solid var(--nv-line2,#334155);border-radius:14px;padding:10px}.nx-box summary{font-weight:800;cursor:pointer}.nx-hadith{font:700 1.15rem/2.2 Amiri,serif;margin:10px 0}.nx-note{font-weight:800}.nx-text{font:600 1rem/2 Cairo,sans-serif;margin:8px 0}.nx-box select{width:100%;padding:10px;border-radius:12px;color:#111;background:#fff;font-weight:700}.nx-box h3{font-weight:800;font-size:1.1rem}'));
    fastPage(); mosquePage(); qadaPage(); nawawiPage();
    hadithPage('x-salah', 'دليل الصلاة وسجود السهو', [['prayer', 'الوضوء والصلاة'], ['sahw', 'سجود السهو']]);
    hadithPage('x-janaza', 'أحكام الجنازة من السنة', [['janaza', '']]);
    bookPage('x-sira', 'السيرة النبوية لابن هشام', 'sira-ibn-hisham.js', 'NOOR_SIRA', 'سيرة ابن هشام (ت 213هـ) عن ابن إسحاق. كتاب تراثي فيه روايات تتفاوت في الصحة. النص من مدونة OpenITI (ترخيص CC BY-NC-SA 4.0).');
    var sb = document.getElementById('tab-x-sira').firstChild, mk = el('div');
    mk.appendChild(el('h3', 'محطات السيرة مرتبة زمنياً')); sections(mk, D.sira); mk.appendChild(el('h3', 'الكتاب كاملاً')); sb.insertBefore(mk, sb.children[1]);
    bookPage('x-asbab', 'أسباب النزول', 'asbab-wahidi.js', 'NOOR_ASBAB', 'أسباب نزول القرآن للواحدي (ت 468هـ). ليست كل رواياته صحيحة، فراجع أهل العلم قبل الاستدلال. النص من مدونة OpenITI (ترخيص CC BY-NC-SA 4.0).');
    var ab = document.getElementById('tab-x-asbab').firstChild, idx = el('div'), q = el('input'), res = el('div');
    q.type = 'search'; q.placeholder = 'ابحث باسم السورة (مثال: البقرة)'; q.style.cssText = 'width:100%;padding:10px;border-radius:12px;color:#111;background:#fff';
    function show() {
      res.textContent = '';
      (window.NOOR_ASBAB_TOP || []).filter(function (a) { return !q.value.trim() || a[0].indexOf(q.value.trim()) >= 0; })
        .forEach(function (a) { var d = el('details'); d.appendChild(el('summary', a[0])); d.appendChild(el('p', a[1], 'nx-text')); d.appendChild(el('small', 'المرجع: ' + a[2])); res.appendChild(d); });
    }
    q.oninput = show; show();
    [el('h3', 'أشهر أسباب النزول بالسورة والآية'), q, res, el('h3', 'كتاب الواحدي كاملاً')].forEach(function (x) { idx.appendChild(x); });
    ab.insertBefore(idx, ab.children[1]);
    setTimeout(schedule, 3000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
