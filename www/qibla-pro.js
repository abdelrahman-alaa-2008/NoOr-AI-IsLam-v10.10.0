/* 10.10.3: واجهة القبلة (مجسم وصوت). الحساسات والإذن والحساب تبقى في index.html، وهذا الملف يقرأ نتيجتها فقط */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var ring = $('qibla-ring'), dial = $('qibla-dial'), txt = $('qibla-angle-text');
  if (!ring || !dial || !txt) return;
  var card = ring.parentElement, ls = function (k, v) { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  var css = document.createElement('style');
  css.textContent =
    '#qibla-ring.qp{width:min(300px,80vw);height:min(300px,80vw);margin-left:auto;margin-right:auto;position:relative;border-radius:50%;border:2px solid var(--qa);background:radial-gradient(circle,var(--q1) 0 46%,var(--q2) 47% 60%,var(--q3) 61% 74%,var(--q2) 75% 100%)!important;box-shadow:0 18px 40px rgba(0,0,0,.45),inset 0 0 28px rgba(0,0,0,.55),0 0 0 9px rgba(127,127,160,.16);transition:box-shadow .3s;--qa:#d4af37;--q1:#2b2416;--q2:#14110b;--q3:#3a3020}' +
    '.qp-night #qibla-ring.qp{--qa:#8ea2ff;--q1:#2c2f6b;--q2:#151a45;--q3:#343d8c}' +
    '.qp-night{background:linear-gradient(180deg,#0b1030,#2a2458)!important}.qp-night #qibla-status,.qp-night #qibla-heading-text,.qp-night #qibla-angle-text{color:#e4e8ff!important}' +
    '#qibla-ring.qp::after{content:"";position:absolute;inset:6px;border-radius:50%;background:repeating-conic-gradient(var(--qa) 0 .6deg,transparent .6deg 6deg);-webkit-mask:radial-gradient(closest-side,transparent 92%,#000 93%);mask:radial-gradient(closest-side,transparent 92%,#000 93%);pointer-events:none}' +
    '#qibla-dial span{z-index:2;color:#eee!important}' +
    '#qibla-ring.qp #qibla-needle{position:absolute;inset:auto;left:50%;top:0;bottom:auto;width:4px;height:50%;background:transparent!important;transform-origin:50% 100%;z-index:3}' +
    '#qibla-ring.qp #qibla-needle::before{content:"";position:absolute;top:2px;left:-9px;width:22px;height:22px;border-radius:50%;background:var(--qa);border:5px solid #111;box-sizing:border-box;box-shadow:0 0 10px var(--qa)}' +
    '#qibla-ring.qp #qibla-needle::after{display:none}#qibla-ring.qp>.rounded-full{display:none}' +
    '.qp-scene{position:absolute;left:50%;top:50%;width:0;height:0;perspective:600px;z-index:1}' +
    '.qp-cube{position:absolute;transform-style:preserve-3d;will-change:transform}' +
    '.qp-cube i{position:absolute;width:84px;height:92px;left:-42px;top:-46px;background:linear-gradient(transparent 17px,#d9b04a 17px 25px,transparent 25px),linear-gradient(120deg,#26221d,#070605)}' +
    '.qp-cube i.door::after{content:"";position:absolute;right:16px;bottom:8px;width:19px;height:40px;background:linear-gradient(#f3d27a,#8a6418)}' +
    '.qp-cube b{position:absolute;width:84px;height:84px;left:-42px;top:-42px;background:#1c1915;transform:translateY(-4px) rotateX(90deg) translateZ(42px)}' +
    '.qp-shadow{position:absolute;left:-55px;top:38px;width:110px;height:26px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.7),transparent 70%)}' +
    '#qibla-ring.qp.qp-ok{border-color:#22c55e!important;box-shadow:0 0 0 9px rgba(34,197,94,.35),0 0 45px #22c55e}' +
    '.qp-bar{display:flex;gap:8px;justify-content:center;margin:10px 0}.qp-bar button{padding:6px 14px;border-radius:12px;border:1px solid #d4af37;color:#d4af37;font-weight:700;font-size:.8rem;cursor:pointer}';
  document.head.appendChild(css);
  ring.classList.add('qp');
  var sc = document.createElement('div'); sc.className = 'qp-scene'; sc.setAttribute('aria-hidden', 'true');
  sc.innerHTML = '<div class="qp-shadow"></div><div class="qp-cube">' + [0, 90, 180, 270].map(function (a) { return '<i' + (a ? '' : ' class="door"') + ' style="transform:rotateY(' + a + 'deg) translateZ(42px)"></i>'; }).join('') + '<b></b></div>';
  ring.appendChild(sc);
  var cube = sc.lastChild;

  var muted = ls('noor_qibla_mute') === '1', night = ls('noor_qibla_theme') === 'night', ac = null;
  var bar = document.createElement('div'); bar.className = 'qp-bar';
  bar.innerHTML = '<button type="button"></button><button type="button"></button>';
  card.insertBefore(bar, ring);
  var mb = bar.children[0], tb = bar.children[1];
  function paint() { mb.textContent = muted ? '🔇 الصوت مكتوم' : '🔊 الصوت يعمل'; tb.textContent = night ? '✨ الثيم الذهبي' : '🌙 الثيم الليلي'; card.classList.toggle('qp-night', night); }
  mb.onclick = function () { muted = !muted; ls('noor_qibla_mute', muted ? '1' : '0'); paint(); };
  tb.onclick = function () { night = !night; ls('noor_qibla_theme', night ? 'night' : 'gold'); paint(); };
  /* المتصفح لا يسمح بالصوت إلا بعد لمسة */
  document.addEventListener('pointerdown', function () {
    if (!card.offsetParent) return;
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) {}
  }, true);
  function tone(f, at, len, vol) {
    if (muted || !ac || ac.state !== 'running') return;
    var o = ac.createOscillator(), v = ac.createGain(), s = ac.currentTime + at;
    o.frequency.value = f; v.gain.setValueAtTime(vol, s); v.gain.exponentialRampToValueAtTime(.0001, s + len);
    o.connect(v); v.connect(ac.destination); o.start(s); o.stop(s + len);
  }
  var diff = function (a, b) { return ((a - b + 540) % 360) - 180; };
  var lastTick = null, lastAt = 0, hold = 0, ok = false, rel = 999;
  function off() { clearTimeout(hold); hold = 0; }
  function update() {
    var h = /rotate\((-?[\d.]+)deg\)/.exec(dial.style.transform), q = /([\d.]+)\s*°/.exec(txt.textContent);
    var head = h ? -parseFloat(h[1]) : null, qb = q ? +q[1] : null;
    cube.style.transform = 'rotateX(-20deg) rotateY(' + (qb === null ? -30 : diff(qb, head || 0) - 30) + 'deg)';
    if (head === null || qb === null || !card.offsetParent || document.hidden) return;
    var now = Date.now();
    if (lastTick === null) lastTick = head;
    else if (Math.abs(diff(head, lastTick)) >= 5 && now - lastAt > 120) { tone(1400, 0, .03, .04); lastTick = head; lastAt = now; }
    rel = Math.abs(diff(qb, head));
    if (rel <= 3) {
      if (!ok && !hold) hold = setTimeout(function () {
        hold = 0; if (rel > 3 || !card.offsetParent || document.hidden) return;
        ok = true; ring.classList.add('qp-ok'); tone(880, 0, .25, .2); tone(1320, .18, .4, .2);
        if (navigator.vibrate) { try { navigator.vibrate([60, 40, 60]); } catch (e) {} }
      }, 600);
    } else { off(); if (ok && rel > 6) { ok = false; ring.classList.remove('qp-ok'); } }
  }
  var mo = new MutationObserver(update);
  mo.observe(dial, { attributes: true, attributeFilter: ['style'] });
  mo.observe(txt, { childList: true, characterData: true, subtree: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { off(); ok = false; ring.classList.remove('qp-ok'); } });
  paint(); update();
})();
