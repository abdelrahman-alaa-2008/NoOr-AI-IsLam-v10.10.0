/* 10.10.4: اهتزاز خفيف عند اللمس (متوسط افتراضياً، وعلى أندرويد بمحرك الهاتف مباشرة). أندرويد وiOS عبر @capacitor/haptics، ومتصفح أندرويد عبر navigator.vibrate. */
(function () {
  'use strict';
  var KEY = 'noor_haptic', LV = [['off', 'إيقاف'], ['light', 'خفيف'], ['medium', 'متوسط'], ['strong', 'قوي']];
  var MS = { light: 15, medium: 30, strong: 60 };
  var get = function () { try { var v = localStorage.getItem(KEY); return v === 'off' || MS[v] ? v : 'medium'; } catch (e) { return 'medium'; } };
  var plugin = function () { var c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() && c.Plugins && c.Plugins.Haptics; };
  var iosWeb = !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) && !navigator.vibrate;
  function buzz(level) {
    if (!MS[level]) return;
    try {
      /* أندرويد: تأثيرات الاهتزاز الأصلية في الهاتف نفسه */
      var AN = window.AndroidNative;
      if (AN && typeof AN.haptic === 'function' && AN.haptic(level)) return;
      var h = plugin(), p;
      if (h) p = window.Capacitor.getPlatform() === 'ios' ? h.impact({ style: { light: 'LIGHT', medium: 'MEDIUM', strong: 'HEAVY' }[level] }) : h.vibrate({ duration: MS[level] });
      else if (navigator.vibrate) navigator.vibrate(MS[level]);
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  var css = document.createElement('style');
  css.textContent = '.nv-pill[data-hap][aria-pressed="true"]{background:#0f7a52!important;color:#fff!important;border-color:#0f7a52!important}';
  document.head.appendChild(css);
  window.noorHapticsHTML = function () {
    var cur = get();
    return '<p style="margin-top:12px">الاهتزاز عند اللمس</p><div class="nv-pills" role="group" aria-label="الاهتزاز عند اللمس">' +
      LV.map(function (l) { return '<button type="button" class="nv-pill" data-hap="' + l[0] + '" aria-pressed="' + (l[0] === cur) + '">' + l[1] + '</button>'; }).join('') + '</div>' +
      (iosWeb ? '<p>متصفح هذا الجهاز لا يدعم الاهتزاز.</p>' : '');
  };
  /* capture: يعمل حتى لو أوقف العنصر انتشار الحدث */
  document.addEventListener('click', function (e) {
    if (!e.isTrusted || !e.target.closest) return;
    var el = e.target.closest('button,a,[role="button"],summary,label,input[type="checkbox"],input[type="radio"]');
    if (!el || el.disabled) return;
    var pick = el.getAttribute('data-hap');
    if (pick) {
      try { localStorage.setItem(KEY, pick); } catch (x) {}
      el.parentNode.querySelectorAll('[data-hap]').forEach(function (b) { b.setAttribute('aria-pressed', b === el); });
    }
    buzz(get());
  }, true);
})();
