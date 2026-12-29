(function () {
  var ALIGN_THRESHOLD_DEG = 3;
  var VIBRATE_COOLDOWN_MS = 600;
  var lastVibrateAt = 0;
  var audioCtx = null;
  var audioUnlocked = false;

  function unlockAudio() {
    if (audioUnlocked) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      audioUnlocked = true;
    } catch (_) {}
  }

  function playAlignTone() {
    if (!audioUnlocked || !audioCtx) return;
    try {
      var now = audioCtx.currentTime;
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } catch (_) {}
  }

  function triggerAlignFeedback(diffDeg) {
    var aligned = Math.abs(diffDeg) <= ALIGN_THRESHOLD_DEG;
    if (!aligned) return;

    var now = Date.now();
    if (now - lastVibrateAt >= VIBRATE_COOLDOWN_MS) {
      lastVibrateAt = now;
      if (navigator.vibrate) {
        try { navigator.vibrate(45); } catch (_) {}
      }
      playAlignTone();
    }
  }

  function mountQibla3D() {
    var host = document.getElementById('qibla-3d-stage') || document.querySelector('[data-qibla-3d]');
    if (!host || host.dataset.noor3dMounted === '1') return;
    host.dataset.noor3dMounted = '1';

    var isNight = document.documentElement.classList.contains('dark') ||
      document.body.classList.contains('night-theme');

    var scene = document.createElement('div');
    scene.className = 'noor-qibla-scene';
    scene.style.cssText = [
      'position:relative',
      'width:220px',
      'height:220px',
      'margin:0 auto',
      'perspective:800px',
      'display:flex',
      'align-items:center',
      'justify-content:center'
    ].join(';');

    var ring = document.createElement('div');
    ring.className = 'noor-qibla-ring';
    ring.style.cssText = [
      'position:absolute',
      'inset:8px',
      'border-radius:50%',
      isNight ? 'border:2px solid rgba(244,231,197,0.35)' : 'border:2px solid rgba(180,140,45,0.45)',
      'pointer-events:none'
    ].join(';');

    var pointer = document.createElement('div');
    pointer.className = 'noor-qibla-pointer';
    pointer.style.cssText = [
      'position:absolute',
      'top:6px',
      'width:0',
      'height:0',
      'border-left:9px solid transparent',
      'border-right:9px solid transparent',
      'border-bottom:18px solid #d4af37',
      'transform-origin:50% 104px',
      'pointer-events:none'
    ].join(';');

    var cube = document.createElement('div');
    cube.className = 'noor-qibla-cube';
    cube.style.cssText = [
      'width:64px',
      'height:64px',
      'border-radius:10px',
      'background:linear-gradient(145deg,#1d2226,#0c0f12)',
      'border:2px solid #d4af37',
      'box-shadow:0 12px 28px rgba(0,0,0,0.35)',
      'transform-style:preserve-3d',
      'transition:transform 140ms ease-out'
    ].join(';');

    scene.appendChild(ring);
    scene.appendChild(pointer);
    scene.appendChild(cube);
    host.innerHTML = '';
    host.appendChild(scene);

    window.addEventListener('noor:qibla-update', function (ev) {
      var detail = (ev && ev.detail) || {};
      var heading = Number(detail.heading || 0);
      var qibla = Number(detail.qibla || 0);
      var diff = ((qibla - heading + 540) % 360) - 180;

      pointer.style.transform = 'rotate(' + diff.toFixed(1) + 'deg)';
      cube.style.transform = 'rotateY(' + (diff * 0.65).toFixed(1) + 'deg) rotateX(14deg)';
      triggerAlignFeedback(diff);
    });
  }

  document.addEventListener('pointerdown', unlockAudio, { passive: true });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountQibla3D);
  } else {
    mountQibla3D();
  }
})();
