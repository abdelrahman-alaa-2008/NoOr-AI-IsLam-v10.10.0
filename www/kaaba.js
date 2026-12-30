/* 10.10.4: شاشة «تعرّف على الكعبة» (تعمل دون إنترنت). */
(function () {
  'use strict';
  /* [الاسم، الشرح، x، y على المخطط، زاوية المجسّم] */
  var PARTS = [
    ['الحجر الأسود', 'في الركن الشرقي، ومنه يبدأ الطواف وينتهي. السنّة استلامه وتقبيله إن تيسّر دون مزاحمة، وإلا فالإشارة إليه.', 70, 230, 41],
    ['الملتزم', 'ما بين الحجر الأسود وباب الكعبة. قال ابن عباس رضي الله عنهما: «هذا الملتزم بين الركن والباب»، ويُستحب الدعاء عنده.', 96, 230, 33],
    ['باب الكعبة', 'في الجدار الشمالي الشرقي، مرتفع عن أرض المطاف نحو مترين، ومكسوّ بالذهب.', 126, 230, 18],
    ['الركن العراقي', 'الركن الشمالي، منسوب إلى جهة العراق. يقع الباب بينه وبين ركن الحجر الأسود.', 230, 230, -41],
    ['ميزاب الرحمة', 'مصرف ماء المطر من سطح الكعبة، في أعلى الجدار المطل على حجر إسماعيل، ومصفّح بالذهب.', 232, 150, -70],
    ['حِجر إسماعيل (الحطيم)', 'الجدار القصير نصف الدائري بين الركنين العراقي والشامي. جزء منه من الكعبة، لذلك يكون الطواف من ورائه.', 298, 150, -90],
    ['الركن الشامي', 'الركن الغربي، منسوب إلى جهة الشام.', 230, 70, -139],
    ['الركن اليماني', 'الركن الجنوبي، منسوب إلى جهة اليمن. السنّة استلامه باليد إن تيسّر، دون تقبيل.', 70, 70, 139],
    ['الشاذروان', 'الجزء المائل من الرخام الملاصق لأسفل جدار الكعبة، يدعم قاعدتها ويحميها.', 150, 62, 180],
    ['مقام إبراهيم', 'الحجر الذي قام عليه إبراهيم عليه السلام عند رفع البناء، وهو أمام جهة الباب. قال تعالى: ﴿وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى﴾ [البقرة: ١٢٥].', 140, 288, 0],
    ['الكسوة والحزام', 'ثوب من الحرير الطبيعي الأسود ارتفاعه ١٤ مترًا، وفي ثلثه الأعلى حزام عرضه ٩٥ سم وطوله ٤٧ مترًا من ١٦ قطعة. يُستبدل مطلع العام الهجري.', 195, 105, 35],
    ['السطح', 'سطح مستوٍ يحيط به جدار قصير، وتُصرَّف مياهه عبر الميزاب.', 150, 150, -45]
  ];
  var CSS = '#kb{position:fixed;inset:0;z-index:2147482000;overflow:auto;background:#fbf8ef;color:#1d2a22;direction:rtl;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}' +
    'html.dark #kb{background:#07160f;color:#f3ead2}#kb .in{max-width:640px;margin:auto;padding:0 14px calc(56px + env(safe-area-inset-bottom,0px))}' +
    '#kb header{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;padding:12px 0;background:inherit;z-index:2}#kb header{background:#fbf8ef}html.dark #kb header{background:#07160f}' +
    '#kb h2{margin:0;font:700 1.6rem Amiri,serif;color:#8a6a14}html.dark #kb h2,html.dark #kb h3{color:#e6c35c}#kb h3{margin:22px 0 8px;font-size:1.05rem;font-weight:700}' +
    '#kb button{font:inherit;color:inherit;cursor:pointer}#kb .x{border:1px solid #b8952f;background:none;border-radius:50%;width:40px;height:40px}' +
    '#kb .kb-3d,#kb .kb-ph{display:block;width:100%;max-width:380px;aspect-ratio:1;margin:auto;touch-action:pan-y;object-fit:contain}' +
    '#kb svg{width:100%;max-width:360px;height:auto;aspect-ratio:292/300;max-height:calc(100vh - 150px);display:block;margin:0 auto 12px;scroll-margin-top:72px}#kb svg text{fill:currentColor;font-size:12px}#kb g.pt{cursor:pointer}#kb g.pt circle{fill:#b8952f}#kb g.pt text{fill:#fff;font-weight:700}#kb g.pt.on circle{fill:#0f9d67;r:13px}' +
    '#kb ol{list-style:none;margin:0;padding:0}#kb li button{width:100%;text-align:right;background:none;border:0;border-bottom:1px solid rgba(184,149,47,.3);padding:10px 4px}#kb li b{display:block}#kb li span{font-size:.92rem;line-height:1.8;opacity:.9}#kb li.on button{background:rgba(15,157,103,.14)}' +
    '#kb .kb-float{animation:kbFloat 5s ease-in-out infinite;filter:drop-shadow(0 14px 14px rgba(0,0,0,.35))}#kb [hidden]{display:none}@keyframes kbFloat{50%{transform:translateY(-5px)}}@media (prefers-reduced-motion:reduce){#kb .kb-float{animation:none}}#kb .tg{display:block;margin:10px auto 0;background:none;border:1px solid #b8952f;border-radius:20px;padding:6px 18px}' +
    '#kb figure{margin:0}#kb figure img{width:100%;border-radius:14px}#kb small{display:block;opacity:.75;line-height:1.8;margin-top:6px}';
  var ar = function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  var el, model, raf = 0, yaw = 25, goal = 25;

  function plan() {
    return '<svg viewBox="40 36 292 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="مخطط الكعبة من أعلى">' +
      '<rect x="62" y="62" width="176" height="176" fill="none" stroke="#b8952f" stroke-width="4" stroke-dasharray="2 3"/>' +
      '<rect x="70" y="70" width="160" height="160" fill="#14110d" stroke="#d4af37" stroke-width="3"/>' +
      '<path d="M234 72C318 80 318 220 234 228" fill="none" stroke="#c9c2b0" stroke-width="11"/>' +
      '<path d="M108 232h36" stroke="#f1d77a" stroke-width="7"/><rect x="128" y="276" width="24" height="24" rx="5" fill="none" stroke="#d4af37" stroke-width="3"/>' +
      '<text x="170" y="316" text-anchor="middle">جهة الباب (الشمال الشرقي)</text>' +
      PARTS.map(function (p, i) { return '<g class="pt" data-i="' + i + '"><circle cx="' + p[2] + '" cy="' + p[3] + '" r="11"/><text x="' + p[2] + '" y="' + (p[3] + 4) + '" text-anchor="middle">' + ar(i + 1) + '</text></g>'; }).join('') + '</svg>';
  }
  function pick(i) {
    goal = PARTS[i][4];
    el.querySelectorAll('[data-i]').forEach(function (n) { n.classList.toggle('on', +n.getAttribute('data-i') === i); });
  }
  function frame() {
    if (!el.isConnected) { raf = 0; return; }
    yaw += (((goal - yaw + 540) % 360) - 180) * .12;
    if (model && !document.hidden) model.draw(yaw);
    raf = requestAnimationFrame(frame);
  }
  function photo() { var i = new Image(); i.className = 'kb-ph'; i.src = './assets/img/kaaba.webp'; i.alt = 'الكعبة المشرفة'; return i; }
  function render() {
    var i = new Image(); i.className = 'kb-ph kb-float'; i.alt = 'مجسّم الكعبة المشرفة';
    i.onerror = function () { i.onerror = null; i.src = './assets/img/kaaba.webp'; };
    i.src = './assets/img/kaaba-render.webp'; return i;
  }
  function show3d(on) { /* false: الصورة، true: المجسّم القابل للتدوير */
    if (!model) return;
    el.querySelector('.kb-float').hidden = on; model.el.style.display = on ? 'block' : 'none';
    el.querySelector('.tg').textContent = on ? 'عرض الصورة' : 'تدوير المجسّم';
  }
  function build() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    el = document.createElement('div'); el.id = 'kb'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'تعرّف على الكعبة');
    el.innerHTML = '<div class="in"><header><h2>تعرّف على الكعبة</h2><button type="button" class="x" aria-label="إغلاق">✕</button></header>' +
      '<div id="kb-m"></div><small>اسحب المجسّم لتدويره، أو اضغط أي جزء لتراه. المجسّم والمخطط تقريبيان للتعليم، والكتابة على الحزام في الصورة زخرفية وليست نصًّا قرآنيًّا يُقرأ.</small>' +
      '<h3>نبذة</h3><p>الكعبة المشرفة بيت الله الحرام وقبلة المسلمين، رفع قواعدها إبراهيم وإسماعيل عليهما السلام. ارتفاعها نحو ١٥ مترًا، وأركانها الأربعة تتجه نحو الجهات الأصلية.</p>' +
      '<h3>أقسام الكعبة على المخطط</h3>' + plan() +
      '<ol>' + PARTS.map(function (p, i) { return '<li data-i="' + i + '"><button type="button"><b>' + ar(i + 1) + '. ' + p[0] + '</b><span>' + p[1] + '</span></button></li>'; }).join('') + '</ol>' +
      '<h3>صورة الكعبة</h3><figure></figure>' +
      '<small>المصادر: دليل وزارة الحج والعمرة (AR-104)، إسلام أون لاين «عمارة الكعبة المشرفة عبر العصور»، الشرق الأوسط «الملتزم والشاذروان»، وصحيفة عكاظ عن كسوة ١٤٤٨هـ.</small></div>';
    el.querySelector('figure').appendChild(photo());
    el.addEventListener('click', function (e) {
      if (e.target.closest('.x')) { el.remove(); return; }
      if (e.target.closest('.tg')) { show3d(model.el.style.display === 'none'); return; }
      var t = e.target.closest('[data-i]');
      if (t) { show3d(true); pick(+t.getAttribute('data-i')); if (t.tagName !== 'LI') el.querySelectorAll('li')[+t.getAttribute('data-i')].scrollIntoView({ block: 'nearest' }); else el.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
    var box = el.querySelector('#kb-m');
    try { model = window.noorMakeKaaba && window.noorMakeKaaba(true); } catch (e) { model = null; }
    box.appendChild(render());
    if (!model) return;
    var cv = model.el, x = null; cv.className = 'kb-3d'; box.appendChild(cv);
    box.insertAdjacentHTML('beforeend', '<button type="button" class="tg"></button>'); show3d(false);
    cv.onpointerdown = function (e) { x = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = function (e) { if (x !== null) { goal += (e.clientX - x) * .6; x = e.clientX; } };
    cv.onpointerup = cv.onpointercancel = function () { x = null; };
    cv.addEventListener('webglcontextlost', function () { show3d(false); model = null; cv.remove(); box.querySelector('.tg').remove(); });
  }
  window.openKaaba = function () {
    if (!el) build();
    document.body.appendChild(el); el.scrollTop = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && el) el.remove(); });
})();
