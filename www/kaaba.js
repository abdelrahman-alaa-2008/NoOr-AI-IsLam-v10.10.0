/* 10.10.4: شاشة «تعرّف على الكعبة» (تعمل دون إنترنت). */
(function () {
  'use strict';
  /* [الاسم، الشرح، x، y على المخطط، زاوية المجسّم] */
  var PARTS = [
    ['الحجر الأسود', 'في الركن الشرقي، ومنه يبدأ الطواف وينتهي. السنّة استلامه وتقبيله إن تيسّر دون مزاحمة، وإلا فالإشارة إليه.', 70, 230, -4],
    ['الملتزم', 'ما بين الحجر الأسود وباب الكعبة. قال ابن عباس رضي الله عنهما: «هذا الملتزم بين الركن والباب»، ويُستحب الدعاء عنده.', 96, 230, -12],
    ['باب الكعبة', 'في الجدار الشمالي الشرقي، مرتفع عن أرض المطاف نحو مترين، ومكسوّ بالذهب.', 126, 230, -27],
    ['الركن العراقي', 'الركن الشمالي، منسوب إلى جهة العراق. يقع الباب بينه وبين ركن الحجر الأسود.', 230, 230, -86],
    ['ميزاب الرحمة', 'مصرف ماء المطر من سطح الكعبة، في أعلى الجدار المطل على حجر إسماعيل، ومصفّح بالذهب.', 232, 150, -115],
    ['حِجر إسماعيل (الحطيم)', 'الجدار القصير نصف الدائري بين الركنين العراقي والشامي. جزء منه من الكعبة، لذلك يكون الطواف من ورائه.', 298, 150, -135],
    ['الركن الشامي', 'الركن الغربي، منسوب إلى جهة الشام.', 230, 70, 176],
    ['الركن اليماني', 'الركن الجنوبي، منسوب إلى جهة اليمن. السنّة استلامه باليد إن تيسّر، دون تقبيل.', 70, 70, 94],
    ['الشاذروان', 'الجزء المائل من الرخام الملاصق لأسفل جدار الكعبة، يدعم قاعدتها ويحميها.', 150, 62, 135],
    ['مقام إبراهيم', 'الحجر الذي قام عليه إبراهيم عليه السلام عند رفع البناء، وهو أمام جهة الباب. قال تعالى: ﴿وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى﴾ [البقرة: ١٢٥].', 140, 288, -45],
    ['الكسوة والحزام', 'ثوب من الحرير الطبيعي الأسود ارتفاعه ١٤ مترًا، وفي ثلثه الأعلى حزام عرضه ٩٥ سم وطوله ٤٧ مترًا من ١٦ قطعة. يُستبدل مطلع العام الهجري.', 195, 105, -10],
    ['السطح', 'سطح مستوٍ يحيط به جدار قصير، وتُصرَّف مياهه عبر الميزاب.', 150, 150, -90]
  ];
  var CSS = '#kb{position:fixed;inset:0;z-index:2147482000;overflow:auto;background:#fbf8ef;color:#1d2a22;direction:rtl;padding:env(safe-area-inset-top,0) 0 env(safe-area-inset-bottom,0)}' +
    'html.dark #kb{background:#07160f;color:#f3ead2}#kb .in{max-width:640px;margin:auto;padding:0 14px calc(56px + env(safe-area-inset-bottom,0px))}' +
    '#kb header{position:sticky;top:0;display:flex;justify-content:space-between;align-items:center;padding:12px 0;background:inherit;z-index:2}#kb header{background:#fbf8ef}html.dark #kb header{background:#07160f}' +
    '#kb h2{margin:0;font:700 1.6rem Amiri,serif;color:#8a6a14}html.dark #kb h2,html.dark #kb h3{color:#e6c35c}#kb h3{margin:22px 0 8px;font-size:1.05rem;font-weight:700}' +
    '#kb button{font:inherit;color:inherit;cursor:pointer}#kb .x{border:1px solid #b8952f;background:none;border-radius:50%;width:40px;height:40px}' +
    '#kb .kb-stage{position:relative;width:100%;max-width:400px;aspect-ratio:748/710;margin:auto;touch-action:pan-y;cursor:grab;user-select:none;-webkit-user-select:none;filter:drop-shadow(0 14px 14px rgba(0,0,0,.3))}#kb .kb-stage>*{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}#kb .kb-ph{display:block;width:100%;max-width:380px;aspect-ratio:1;margin:auto;object-fit:contain}' +
    '#kb svg{width:100%;max-width:360px;height:auto;aspect-ratio:292/300;max-height:calc(100vh - 150px);display:block;margin:0 auto 12px;scroll-margin-top:72px}#kb svg text{fill:currentColor;font-size:12px}#kb g.pt{cursor:pointer}#kb g.pt circle{fill:#b8952f}#kb g.pt text{fill:#fff;font-weight:700}#kb g.pt.on circle{fill:#0f9d67;r:13px}' +
    '#kb ol{list-style:none;margin:0;padding:0}#kb li button{width:100%;text-align:right;background:none;border:0;border-bottom:1px solid rgba(184,149,47,.3);padding:10px 4px}#kb li b{display:block}#kb li span{font-size:.92rem;line-height:1.8;opacity:.9}#kb li.on button{background:rgba(15,157,103,.14)}' +
    '#kb [hidden]{display:none}#kb .tg{display:block;margin:10px auto 0;background:none;border:1px solid #b8952f;border-radius:20px;padding:6px 18px}' +
    '#kb figure{margin:0}#kb figure img{width:100%;border-radius:14px}#kb small{display:block;opacity:.75;line-height:1.8;margin-top:6px}';
  var ar = function (n) { return String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  var el, model, pic, raf = 0, yaw = 0, goal = 0, spin = false, vel = 0, drawn = null, dragging = false;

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
  /* عند زاوية الصفر تظهر الصورة الأصلية نفسها، وعند التدوير يظهر المجسّم المبني منها */
  function paint() {
    if (drawn !== null && Math.abs(yaw - drawn) < .05) return; /* لا إعادة رسم والمجسّم ساكن */
    drawn = yaw;
    var still = !model || Math.abs(((yaw % 360) + 540) % 360 - 180) < .4;
    pic.style.visibility = still ? 'visible' : 'hidden';
    if (model) { model.el.style.visibility = still ? 'hidden' : 'visible'; if (!still) model.draw(yaw); }
  }
  function frame(now) {
    if (!el.isConnected) { raf = 0; return; }
    if (spin) goal += .5;
    if (!dragging && vel) { goal += vel; vel *= .92; if (Math.abs(vel) < .08) vel = 0; }
    yaw += (((goal - yaw + 540) % 360 + 360) % 360 - 180) * .18;
    if (!document.hidden) paint();
    raf = requestAnimationFrame(frame);
  }
  function setSpin(on) {
    spin = on; vel = 0; var b = el.querySelector('.tg');
    if (b) b.textContent = on ? 'إيقاف التدوير' : 'تدوير المجسّم';
  }
  function photo() { var i = new Image(); i.className = 'kb-ph'; i.src = './assets/img/kaaba.webp'; i.alt = 'الكعبة المشرفة'; return i; }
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
      if (e.target.closest('.tg')) { setSpin(!spin); return; }
      var t = e.target.closest('[data-i]');
      if (t) { setSpin(false); pick(+t.getAttribute('data-i')); if (t.tagName !== 'LI') el.querySelectorAll('li')[+t.getAttribute('data-i')].scrollIntoView({ block: 'nearest' }); else el.scrollTo({ top: 0, behavior: 'smooth' }); }
    });
    var box = el.querySelector('#kb-m'), stage = document.createElement('div');
    stage.className = 'kb-stage'; stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', 'مجسّم الكعبة المشرفة');
    pic = new Image(); pic.alt = ''; pic.src = './assets/img/kaaba-render.webp';
    stage.appendChild(pic); box.appendChild(stage);
    try { model = window.noorMakeKaabaPhoto && window.noorMakeKaabaPhoto(function () { drawn = null; }); } catch (e) { model = null; }
    if (!model) return;
    stage.appendChild(model.el); model.el.style.visibility = 'hidden';
    box.insertAdjacentHTML('beforeend', '<button type="button" class="tg">تدوير المجسّم</button>');
    /* سحبة بعرض المجسّم = دورة كاملة 360°، مع استمرار خفيف بعد رفع الإصبع */
    var x = null, t = 0;
    stage.onpointerdown = function (e) { x = e.clientX; t = e.timeStamp; dragging = true; setSpin(false); stage.setPointerCapture(e.pointerId); };
    stage.onpointermove = function (e) {
      if (x === null) return;
      var step = (e.clientX - x) * 360 / (stage.clientWidth || 360);
      goal += step; yaw = goal; vel = Math.max(-12, Math.min(12, step)); x = e.clientX; t = e.timeStamp;
    };
    stage.onpointerup = function (e) { if (e.timeStamp - t > 80) vel = 0; x = null; dragging = false; };
    stage.onpointercancel = stage.onlostpointercapture = function () { x = null; dragging = false; };
    model.el.addEventListener('webglcontextlost', function () { model.el.remove(); model = null; drawn = null; box.querySelector('.tg').remove(); });
  }
  window.openKaaba = function () {
    if (!el) build();
    document.body.appendChild(el); el.scrollTop = 0;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && el) el.remove(); });
})();
