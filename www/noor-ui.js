(function () {
  function hideSheikhImages() {
    var ids = ['active-sheikh-img', 'ibt-sheikh-img'];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) {
        el.style.display = 'none';
        el.setAttribute('aria-hidden', 'true');
      }
    });
  }

  function injectSalawatBanner() {
    var bell = document.getElementById('nv-hbell');
    if (!bell || document.getElementById('noor-salawat-banner')) return false;

    var banner = document.createElement('div');
    banner.id = 'noor-salawat-banner';
    banner.setAttribute('role', 'status');
    banner.style.cssText = [
      'position:fixed',
      'top:64px',
      'right:16px',
      'z-index:9999',
      'background:#122620',
      'color:#f4e7c5',
      'border:1px solid rgba(212,175,55,0.45)',
      'border-radius:10px',
      'padding:8px 12px',
      'font-size:13px',
      'box-shadow:0 8px 24px rgba(0,0,0,0.28)',
      'cursor:pointer'
    ].join(';');
    banner.textContent = 'اللهم صلِّ وسلم على نبينا محمد';
    banner.addEventListener('click', function () {
      banner.remove();
    });

    document.body.appendChild(banner);
    setTimeout(function () {
      if (banner && banner.parentNode) banner.remove();
    }, 6000);
    return true;
  }

  var attempts = 0;
  var maxAttempts = 40; // ~12 ثانية كحد أقصى
  var timer = setInterval(function () {
    attempts += 1;
    hideSheikhImages();
    var done = injectSalawatBanner();
    if (done || attempts >= maxAttempts) {
      clearInterval(timer);
    }
  }, 300);

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hideSheikhImages);
  } else {
    hideSheikhImages();
  }
})();
