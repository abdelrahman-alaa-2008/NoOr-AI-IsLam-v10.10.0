/* 10.10.3: بانر التذكير + إخفاء صور الشيوخ */
(function () {
  var css = document.createElement('style');
  css.textContent = '.nv-bdg{direction:ltr!important;unicode-bidi:isolate}' +
    '#noor-salban{position:fixed;z-index:2147483000;max-width:240px;padding:9px 14px;border-radius:12px;background:linear-gradient(160deg,#0f5a45,#022c22);color:#fde68a;border:1px solid #d4af37;box-shadow:0 10px 24px rgba(0,0,0,.4);font:700 13px Cairo,sans-serif;direction:rtl;text-align:center;pointer-events:none;animation:nsb 7s linear forwards}' +
    '#noor-salban i{position:absolute;top:-7px;width:12px;height:12px;background:#0f5a45;border-left:1px solid #d4af37;border-top:1px solid #d4af37;transform:rotate(45deg)}' +
    '@keyframes nsb{0%{opacity:0;translate:0 -8px}12%,86%{opacity:1;translate:0 0}100%{opacity:0;translate:0 -8px}}';
  document.head.appendChild(css);
  var box, timer;
  function banner() {
    var bell = document.getElementById('nv-hbell'); if (!bell) return;
    if (box) box.remove(); clearTimeout(timer);
    box = document.createElement('div'); box.id = 'noor-salban'; box.setAttribute('role', 'status');
    box.innerHTML = '<i></i>فعل الآن تذكير صلى على النبي';
    document.body.appendChild(box);
    var r = bell.getBoundingClientRect(), w = box.offsetWidth, c = r.left + r.width / 2;
    var x = Math.max(8, Math.min(innerWidth - w - 8, c - w / 2));
    box.style.left = x + 'px'; box.style.top = (r.bottom + 10) + 'px';
    box.firstChild.style.left = Math.max(8, Math.min(w - 20, c - x - 6)) + 'px';
    timer = setTimeout(function () { box.remove(); box = null; }, 7000);
  }
  /* مرة واحدة عند فتح التطبيق، بعد أن يصبح الجرس ظاهراً (بعد شاشة البداية أو نافذة الاسم) */
  var wait = setInterval(function () {
    var bell = document.getElementById('nv-hbell'); if (!bell || document.hidden) return;
    var r = bell.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!r.width || !top || !bell.contains(top)) return;
    clearInterval(wait); banner();
  }, 300);
  /* إخفاء صورة الشيخ وإطارها في صفحتي التفاصيل */
  ['active-sheikh-img', 'ibt-sheikh-img'].forEach(function (id) {
    var n = document.getElementById(id); if (!n) return;
    var p = n.parentElement; (p && !p.textContent.trim() ? p : n).style.setProperty('display', 'none', 'important');
  });
})();
