/* 10.10.4: واجهة القبلة (كعبة ثلاثية الأبعاد + دائرة تحديد ومؤشر + صوت وثيم).
   الحساسات والإذن وحساب GPS تبقى في index.html، وهذا الملف يقرأ نتيجتها فقط. بلا مكتبات خارجية فيعمل بلا إنترنت. */
(function () {
  var $ = function (i) { return document.getElementById(i); };
  var ring = $('qibla-ring'), dial = $('qibla-dial'), txt = $('qibla-angle-text');
  if (!ring || !dial || !txt) return;
  var card = ring.parentElement, ls = function (k, v) { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; } };
  var diff = function (a, b) { return ((a - b + 540) % 360) - 180; };
  var css = document.createElement('style');
  css.textContent =
    '#qibla-ring.qp{width:min(300px,76vw);height:min(300px,76vw);margin:28px auto 22px;position:relative;border-radius:50%;border:2px solid var(--qa);background:radial-gradient(circle,var(--q1) 0 46%,var(--q2) 47% 60%,var(--q3) 61% 74%,var(--q2) 75% 100%)!important;box-shadow:0 18px 40px rgba(0,0,0,.45),inset 0 0 28px rgba(0,0,0,.55),0 0 0 9px rgba(127,127,160,.16);transition:box-shadow .3s;--qa:#d4af37;--q1:#2b2416;--q2:#14110b;--q3:#3a3020}' +
    '.qp-night #qibla-ring.qp{--qa:#8ea2ff;--q1:#2c2f6b;--q2:#151a45;--q3:#343d8c}' +
    '.qp-night{background:linear-gradient(180deg,#0b1030,#2a2458)!important}.qp-night h2,.qp-night #qibla-status,.qp-night #qibla-heading-text,.qp-night #qibla-angle-text{color:#e4e8ff!important}' +
    '#qibla-ring.qp::after{content:"";position:absolute;inset:6px;border-radius:50%;background:repeating-conic-gradient(var(--qa) 0 .6deg,transparent .6deg 6deg);-webkit-mask:radial-gradient(closest-side,transparent 92%,#000 93%);mask:radial-gradient(closest-side,transparent 92%,#000 93%);pointer-events:none}' +
    '#qibla-dial span{z-index:2;color:#eee!important}' +
    '#qibla-ring.qp #qibla-needle,#qibla-ring.qp>.rounded-full{display:none}' +
    '.qp-3d{position:absolute;left:19%;top:19%;width:62%;height:62%;border-radius:50%;pointer-events:none;z-index:1}' +
    '.qp-orbit{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none;z-index:4;will-change:transform}' +
    '.qp-halo{transform-origin:0 -100px;animation:qph 1.8s ease-out infinite}@keyframes qph{0%{transform:scale(1);opacity:.8}100%{transform:scale(1.55);opacity:0}}' +
    '@media (prefers-reduced-motion:reduce){.qp-halo{animation:none;opacity:0}}' +
    '.qp-scene{position:absolute;left:50%;top:50%;width:0;height:0;perspective:600px;z-index:1}' +
    '.qp-cube{position:absolute;transform-style:preserve-3d;will-change:transform}' +
    '.qp-cube i{position:absolute;width:84px;height:92px;left:-42px;top:-46px;background:linear-gradient(transparent 17px,#d9b04a 17px 25px,transparent 25px),linear-gradient(120deg,#26221d,#070605)}' +
    '.qp-cube i.door::after{content:"";position:absolute;left:16px;bottom:8px;width:19px;height:40px;background:linear-gradient(#f3d27a,#8a6418)}' +
    '.qp-cube b{position:absolute;width:84px;height:84px;left:-42px;top:-42px;background:#1c1915;transform:translateY(-4px) rotateX(90deg) translateZ(42px)}' +
    '.qp-shadow{position:absolute;left:-55px;top:38px;width:110px;height:26px;border-radius:50%;background:radial-gradient(rgba(0,0,0,.7),transparent 70%)}' +
    '#qibla-ring.qp.qp-ok{border-color:#22c55e!important;box-shadow:0 0 0 9px rgba(34,197,94,.35),0 0 45px #22c55e}' +
    '.qp-bar{display:flex;gap:8px;justify-content:center;margin:10px 0}.qp-bar button{padding:6px 14px;border-radius:12px;border:1px solid #d4af37;color:#d4af37;font-weight:700;font-size:.8rem;cursor:pointer}';
  document.head.appendChild(css);
  ring.classList.add('qp');

  /* ===== دائرة تحديد القبلة + المؤشر (طبقة مستقلة عن حلقة البوصلة) ===== */
  var holder = document.createElement('div');
  holder.innerHTML = '<svg class="qp-orbit" viewBox="-100 -100 200 200" aria-hidden="true" style="display:none">' +
    '<defs><radialGradient id="qpG" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#6ee7b7"/><stop offset=".55" stop-color="#059669"/><stop offset="1" stop-color="#064e3b"/></radialGradient></defs>' +
    '<path d="M0 -86 L6.5 -62 L0 -66 L-6.5 -62 Z" fill="#fff7d6" stroke="#7a5200" stroke-width="1.2" stroke-linejoin="round"/>' +
    '<circle class="qp-halo" cx="0" cy="-100" r="14" fill="none" stroke="#34d399" stroke-width="2"/>' +
    '<circle cx="0" cy="-100" r="14" fill="url(#qpG)" stroke="#fffbeb" stroke-width="2.6"/>' +
    '<g class="qp-icon"><rect x="-6" y="-106" width="12" height="12" rx="1" fill="#0b0a08"/><rect x="-6" y="-103" width="12" height="2.4" fill="#f2c94c"/><rect x="-3.5" y="-99" width="3" height="5" fill="#f2c94c"/></g></svg>';
  var orbit = holder.firstChild, icon = orbit.querySelector('.qp-icon');
  ring.appendChild(orbit);

  /* ===== الكعبة المشرفة: WebGL ===== */
  function makeKaaba(photo) {
    var cv = document.createElement('canvas'); cv.className = 'qp-3d'; cv.setAttribute('aria-hidden', 'true');
    var gl = cv.getContext('webgl', { antialias: true, alpha: true }) || cv.getContext('experimental-webgl');
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec3 p,n;attribute vec2 t;uniform mat4 vp;uniform float yaw;varying vec3 N,W;varying vec2 T;' +
      'void main(){float c=cos(yaw),s=sin(yaw);mat3 r=mat3(c,0.,-s,0.,1.,0.,s,0.,c);W=r*p;N=r*n;T=t;gl_Position=vp*vec4(W,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision mediump float;uniform sampler2D tex;uniform vec3 eye;varying vec3 N,W;varying vec2 T;' +
      'void main(){vec4 k=texture2D(tex,T);if(k.a<.99){gl_FragColor=k;return;}vec3 c=k.rgb,n=normalize(N),l=normalize(vec3(-.45,.75,.6)),v=normalize(eye-W);' +
      'float d=max(dot(n,l),0.),gold=smoothstep(.12,.4,c.r-c.b),sp=pow(max(dot(n,normalize(l+v)),0.),22.);' +
      'vec3 o=c*(vec3(.5,.48,.52)+vec3(.85,.72,.5)*d)+vec3(1.,.82,.42)*sp*(.12+gold*.9);' +
      'o+=vec3(1.,.75,.3)*pow(1.-max(dot(n,v),0.),3.)*.16;gl_FragColor=vec4(o,1.);}'));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);

    function tex(draw) {
      var c = document.createElement('canvas'); c.width = c.height = 512;
      var g = c.getContext('2d'); draw(g);
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return t;
    }
    function doorArt(g) {
      g.fillStyle = GOLD; g.fillRect(92, 222, 124, 236);
      g.fillStyle = '#8b6a22'; g.fillRect(102, 232, 104, 220);
      g.strokeStyle = LIGHT; g.lineWidth = 4;
      for (var y = 242; y < 440; y += 52) { g.strokeRect(112, y, 38, 40); g.strokeRect(158, y, 38, 40); }
      g.fillStyle = LIGHT; g.fillRect(152, 232, 4, 220);
    }
    function flat(col) { return tex(function (g) { g.fillStyle = col; g.fillRect(0, 0, 512, 512); }); }
    var GOLD = '#d8ae47', LIGHT = '#f6dc8a';
    function kiswa(g) { /* قماش أسود بنقش متعرج، والحزام المذهب في الثلث الأعلى */
      g.fillStyle = '#0d0c0b'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 5;
      for (var y = -40; y < 540; y += 34) { g.beginPath(); for (var x = 0; x <= 512; x += 32) g.lineTo(x, y + (x % 64 ? 20 : 0)); g.stroke(); }
      g.fillStyle = '#17130c'; g.fillRect(0, 118, 512, 62);
      g.fillStyle = GOLD; [112, 120, 178, 186].forEach(function (y) { g.fillRect(0, y, 512, 4); });
      g.fillStyle = LIGHT; g.font = 'bold 34px Amiri,"Noto Naskh Arabic",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.fillText('لَا إِلٰهَ إِلَّا اللهُ مُحَمَّدٌ رَسُولُ اللهِ', 256, 152, 490);
      g.strokeStyle = GOLD; g.lineWidth = 4;
      [30, 150, 270, 390].forEach(function (x) { g.strokeRect(x, 202, 92, 40); g.strokeRect(x + 7, 209, 78, 26); });
    }
    var T = {
      side: tex(kiswa),
      door: tex(function (g) { /* باب الكعبة مرتفع عن الأرض وقريب من الحجر الأسود */
        kiswa(g); doorArt(g);
      }),
      roof: tex(function (g) { /* كسوة سوداء بإضاءة ناعمة وخط ذهبي رفيع */
        var r = g.createRadialGradient(200, 190, 20, 256, 256, 380); r.addColorStop(0, '#242125'); r.addColorStop(1, '#09080a');
        g.fillStyle = r; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(216,174,71,.55)'; g.lineWidth = 3; g.strokeRect(22, 22, 468, 468);
      }), shade: tex(function (g) { /* ظل أرضي متدرّج يذوب في الخلفية */
        var r = g.createRadialGradient(256, 256, 70, 256, 256, 256);
        r.addColorStop(0, 'rgba(20,14,4,.5)'); r.addColorStop(.55, 'rgba(70,52,20,.22)'); r.addColorStop(1, 'rgba(120,95,40,0)');
        g.fillStyle = r; g.fillRect(0, 0, 512, 512);
      }), glass: flat('#8f7a48'), marble: tex(function (g) {
        g.fillStyle = '#d9d4c8'; g.fillRect(0, 0, 512, 512);
        g.strokeStyle = 'rgba(110,100,85,.35)'; g.lineWidth = 3;
        for (var r = 60; r < 360; r += 42) { g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
      }),
      gold: flat(GOLD), silver: flat('#cfd3d8'), stone: flat('#1b0f0a')
    };

    if (photo && window.NOOR_KAABA_TEX) T.side2 = flat('#0c0b0c');
    var meshes = [];
    function mesh(data, t) {
      var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      meshes.push({ b: b, n: data.length / 8, t: t });
    }
    function quad(out, a, b, c, d, n) { /* a أسفل يسار ثم عكس عقارب الساعة */
      [[a, 0, 1], [b, 1, 1], [c, 1, 0], [a, 0, 1], [c, 1, 0], [d, 0, 0]].forEach(function (v) {
        out.push(v[0][0], v[0][1], v[0][2], n[0], n[1], n[2], v[1], v[2]);
      });
    }
    /* صندوق حول (cx,cz) بدوران a، و t = خامة لكل وجه: [أمام، يمين، خلف، يسار، سقف] */
    function box(cx, cz, w, y0, y1, d, a, t) {
      var c = Math.cos(a), s = Math.sin(a), P = function (x, y, z) { return [cx + x * c + z * s, y, cz - x * s + z * c]; }, x = w / 2, z = d / 2;
      var f = [
        [P(-x, y0, z), P(x, y0, z), P(x, y1, z), P(-x, y1, z), [s, 0, c]],
        [P(x, y0, z), P(x, y0, -z), P(x, y1, -z), P(x, y1, z), [c, 0, -s]],
        [P(x, y0, -z), P(-x, y0, -z), P(-x, y1, -z), P(x, y1, -z), [-s, 0, -c]],
        [P(-x, y0, -z), P(-x, y0, z), P(-x, y1, z), P(-x, y1, -z), [-c, 0, s]],
        [P(-x, y1, z), P(x, y1, z), P(x, y1, -z), P(-x, y1, -z), [0, 1, 0]]];
      f.forEach(function (q, i) { var o = []; quad(o, q[0], q[1], q[2], q[3], q[4]); mesh(o, t.length ? t[i] : t); });
    }
    var floor = [], R = 1.88;
    for (var i = 0; i < 64; i++) {
      var a0 = i / 64 * 6.2832, a1 = (i + 1) / 64 * 6.2832;
      [[0, 0], [Math.sin(a0), Math.cos(a0)], [Math.sin(a1), Math.cos(a1)]].forEach(function (p) {
        floor.push(p[0] * R, -.8, p[1] * R, 0, 1, 0, .5 + p[0] * .5, .5 + p[1] * .5);
      });
    }
    mesh(floor, T.shade);
    /* الواجهة = الشمال الشرقي (الباب)، +x = الشمال الغربي (الحِجر والميزاب)، الركن الأمامي الأيسر = الحجر الأسود */
    box(0, 0, 1.73, -.8, -.71, 1.99, 0, T.marble);                       // الشاذروان
    box(0, 0, 1.6, -.71, .95, 1.86, 0, [T.door, T.side, T.side2 || T.side, T.side, T.roof]);
    [[0, .93, 1.62, .022], [0, -.93, 1.62, .022], [.8, 0, .022, 1.88], [-.8, 0, .022, 1.88]].forEach(function (e) { box(e[0], e[1], e[2], .93, .965, e[3], 0, T.gold); }); // حواف السطح
    box(-.81, .94, .13, -.53, -.33, .13, .785, T.silver);                // إطار الحجر الأسود
    box(-.86, .99, .06, -.47, -.39, .02, -.785, T.stone);
    box(.95, 0, .34, .93, .98, .09, 0, T.gold);                          // الميزاب
    for (var k = 0; k <= 14; k++) {                                      // حِجر إسماعيل
      var th = k / 14 * Math.PI, hx = .98 + Math.sin(th) * .68, hz = Math.cos(th) * .86;
      box(hx, hz, .11, -.8, -.56, .22, Math.atan2(Math.sin(th) * .86, Math.cos(th) * .68) - Math.PI / 2, T.marble);
    }

    function lathe(cx, cz, rings, t) { /* مجسّم سداسي من حلقات [نصف القطر، الارتفاع] */
      var o = [];
      for (var i = 1; i < rings.length; i++) for (var j = 0; j < 6; j++) {
        var a = j * Math.PI / 3, b = a + Math.PI / 3, m = a + Math.PI / 6, p = rings[i - 1], q = rings[i];
        var P = function (r, an) { return [cx + Math.sin(an) * r[0], r[1], cz + Math.cos(an) * r[0]]; };
        quad(o, P(p, a), P(p, b), P(q, b), P(q, a), [Math.sin(m), .3, Math.cos(m)]);
      }
      mesh(o, t);
    }
    var mx = -.2, mz = 1.5;                                              // مقام إبراهيم أمام جهة الباب
    lathe(mx, mz, [[.11, -.8], [.1, -.75], [0, -.75]], T.marble);
    lathe(mx, mz, [[.062, -.75], [.062, -.6]], T.glass);
    lathe(mx, mz, [[.078, -.6], [.078, -.585], [.055, -.55], [.02, -.52], [.008, -.51], [.008, -.47], [0, -.47]], T.gold);
    for (var h = 0; h < 6; h++) box(mx + Math.sin(h * Math.PI / 3) * .066, mz + Math.cos(h * Math.PI / 3) * .066, .012, -.75, -.6, .012, 0, T.gold);

    function put(t, img, door) { /* واجهة من صورة الكعبة الحقيقية */
      var c = document.createElement('canvas'); c.width = c.height = 512;
      var g = c.getContext('2d'); g.drawImage(img, 0, 0);
      if (door) { g.translate(0, 20); doorArt(g); }
      gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    }
    var P6 = photo && window.NOOR_KAABA_TEX;
    if (P6) {
      P6.forEach(function (src, i) {
        var im = new Image();
        im.onload = function () { if (i) put(T.side, im); else { put(T.door, im, true); put(T.side2, im); } };
        im.src = src;
      });
    }

    var eye = [0, 2.35, 4.9], tgt = [0, -.05, 0];
    function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
    function unit(a) { var l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
    function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
    function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
    var z = unit(sub(eye, tgt)), x = unit(cross([0, 1, 0], z)), y = cross(z, x), f = 1 / Math.tan(.37), nr = 1, fr = 20;
    var V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
    var P = [f, 0, 0, 0, 0, f, 0, 0, 0, 0, (fr + nr) / (nr - fr), -1, 0, 0, 2 * fr * nr / (nr - fr), 0], VP = [];
    for (var col = 0; col < 4; col++) for (var row = 0; row < 4; row++) {
      var sum = 0; for (var m = 0; m < 4; m++) sum += P[m * 4 + row] * V[col * 4 + m]; VP[col * 4 + row] = sum;
    }
    gl.uniformMatrix4fv(gl.getUniformLocation(pr, 'vp'), false, VP);
    gl.uniform3fv(gl.getUniformLocation(pr, 'eye'), eye);
    var uy = gl.getUniformLocation(pr, 'yaw');
    var A = ['p', 'n', 't'].map(function (n) { var l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); return l; });
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return {
      el: cv,
      draw: function (yawDeg) {
        var s = Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1));
        if (!s) return;
        if (cv.width !== s) cv.width = cv.height = s;
        gl.viewport(0, 0, s, s); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(uy, yawDeg * Math.PI / 180);
        meshes.forEach(function (o) {
          gl.bindBuffer(gl.ARRAY_BUFFER, o.b); gl.bindTexture(gl.TEXTURE_2D, o.t);
          gl.vertexAttribPointer(A[0], 3, gl.FLOAT, false, 32, 0);
          gl.vertexAttribPointer(A[1], 3, gl.FLOAT, false, 32, 12);
          gl.vertexAttribPointer(A[2], 2, gl.FLOAT, false, 32, 24);
          gl.drawArrays(gl.TRIANGLES, 0, o.n);
        });
      }
    };
  }

  window.noorMakeKaaba = makeKaaba;

  /* البديل بلا WebGL: مكعب CSS */
  var cube = null, kaaba = null;
  function fallback() {
    if (cube) return;
    if (kaaba) { kaaba.el.remove(); kaaba = null; }
    var sc = document.createElement('div'); sc.className = 'qp-scene'; sc.setAttribute('aria-hidden', 'true');
    sc.innerHTML = '<div class="qp-shadow"></div><div class="qp-cube">' + [0, 90, 180, 270].map(function (a) { return '<i' + (a ? '' : ' class="door"') + ' style="transform:rotateY(' + a + 'deg) translateZ(42px)"></i>'; }).join('') + '<b></b></div>';
    ring.appendChild(sc);
    cube = sc.lastChild;
  }
  /* العرض الافتراضي: صورة عالية الوضوح بحركة خفيفة، والمكعب البديل لو تعذّر تحميلها */
  var css = document.createElement('style');
  css.textContent = '.qp-img{position:absolute;left:19%;top:20%;width:62%;pointer-events:none;filter:drop-shadow(0 8px 9px rgba(0,0,0,.45));animation:qpFloat 5s ease-in-out infinite}' +
    '@keyframes qpFloat{50%{transform:translateY(-4px)}}@media (prefers-reduced-motion:reduce){.qp-img{animation:none}}';
  document.head.appendChild(css);
  var pic = new Image(); pic.className = 'qp-img'; pic.alt = ''; pic.setAttribute('aria-hidden', 'true');
  pic.onerror = function () { pic.remove(); fallback(); wake(); };
  pic.src = './assets/img/kaaba-render.webp';
  ring.appendChild(pic);

  /* ===== قراءة نتيجة index.html ===== */
  function read() {
    var h = /rotate\((-?[\d.]+)deg\)/.exec(dial.style.transform), q = /([\d.]+)\s*°/.exec(txt.textContent);
    return { head: h ? -parseFloat(h[1]) : null, qb: q ? +q[1] : null };
  }

  /* ===== الحركة: lerp بأقصر زاوية، وتتوقف عند مغادرة الصفحة ===== */
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0, prev = 0, shown = null;
  function frame(t) {
    raf = 0;
    if (document.hidden || !card.offsetParent) return;
    var r = read(), k = 1 - Math.exp(-Math.min(100, t - (prev || t - 16)) / 70);
    prev = t;
    var rel = r.qb === null ? null : diff(r.qb, r.head || 0);
    if (rel === null) orbit.style.display = 'none';
    else {
      shown = shown === null ? rel : shown + diff(rel, shown) * k;
      orbit.style.display = '';
      orbit.style.transform = 'rotate(' + shown.toFixed(2) + 'deg)';
      icon.setAttribute('transform', 'rotate(' + (-shown).toFixed(2) + ' 0 -100)');
    }
    var yaw = (shown === null ? 0 : shown) + 32 + (calm ? 0 : Math.sin(t / 1600) * 6);
    if (kaaba) kaaba.draw(yaw); else if (cube) cube.style.transform = 'rotateX(-20deg) rotateY(' + yaw.toFixed(1) + 'deg)';
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf) { prev = 0; raf = requestAnimationFrame(frame); } }
  if (window.IntersectionObserver) new IntersectionObserver(wake).observe(ring);

  /* ===== الصوت والثيم ===== */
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
  var lastTick = null, lastAt = 0, hold = 0, ok = false, rel = 999;
  function off() { clearTimeout(hold); hold = 0; }
  function update() {
    wake();
    var r = read(), head = r.head, qb = r.qb;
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
  document.addEventListener('visibilitychange', function () { if (document.hidden) { off(); ok = false; ring.classList.remove('qp-ok'); } else wake(); });
  paint(); update();
})();
