/* LMS build: screen fit for the sim area beside the lesson pane.
   The sim lays out at its full design width (1352px) and is scaled down to fit the space
   to the right of the lesson pane, width and height (never scaled up). Below MIN_SCALE it
   stays at MIN_SCALE and the sim area scrolls. Also adds a Full screen button to the header row. */
(function () {
  'use strict';
  var DESIGN_W = 1352, MIN_SCALE = 0.55;
  var box = document.querySelector('.content'), stage = document.getElementById('stage');
  var main = stage && stage.querySelector('main');
  if (!box || !stage || !main) return;
  function fit() {
    var w = box.clientWidth, h = box.clientHeight;
    stage.style.transform = ''; stage.style.marginBottom = ''; stage.style.width = DESIGN_W + 'px';
    var k = Math.min(1, w / DESIGN_W);
    stage.style.width = Math.floor(w / k) + 'px';
    var bottom = main.offsetTop + main.offsetHeight + 8;
    k = Math.max(MIN_SCALE, Math.min(k, h / bottom));
    var sw = Math.floor(w / k);
    stage.style.width = sw + 'px';
    stage.style.transform = k < 1 ? 'scale(' + k + ')' : '';
    stage.style.marginBottom = -Math.floor(stage.offsetHeight * (1 - k)) + 'px';   // transform does not shrink the layout box
  }
  var queued = false;
  function refit() { if (queued) return; queued = true; requestAnimationFrame(function () { queued = false; fit(); fit(); }); }
  window.addEventListener('resize', refit);
  window.addEventListener('load', refit);
  if (window.ResizeObserver) new ResizeObserver(refit).observe(box);
  fit();

  // ---- Full screen button + launch prompt ----
  // Browsers only allow full screen from a click, so the sim can't go full screen by itself at launch.
  // A short launch prompt asks for that one click. Inside an LMS frame that does not allow full screen,
  // the button explains the alternatives instead.
  var de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen;
  var enabled = !!(req && (document.fullscreenEnabled || document.webkitFullscreenEnabled));
  var bar = document.querySelector('.hdrbtns');
  var ICON_IN = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9"/></svg>';
  var ICON_OUT = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 1v4H1M13 5H9V1M9 13V9h4M1 9h4v4"/></svg>';
  var NO_FS = 'Full screen is blocked in this window. For more room, press Hide lessons, zoom the browser out (Ctrl and minus), or press F11 for the browser\'s own full screen.';
  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function goFull() {
    if (!enabled) return false;
    try { var p = req.call(de); if (p && p.catch) p.catch(function () {}); return true; } catch (_) { return false; }
  }
  if (bar) {
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fsbtn lessonbtn'; btn.id = 'fullscreenBtn';
    bar.appendChild(btn);
    var label = function () {
      var f = isFull();
      btn.innerHTML = (f ? ICON_OUT : ICON_IN) + '<span>' + (f ? 'Exit full screen' : 'Full screen') + '</span>';
      btn.setAttribute('aria-pressed', f ? 'true' : 'false');
      btn.title = !enabled ? NO_FS : (f ? 'Exit full screen (Esc)' : 'Show the simulation full screen (Esc exits)');
    };
    btn.addEventListener('click', function () {
      if (!enabled) { showPrompt(true); return; }
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else goFull();
    });
    document.addEventListener('fullscreenchange', function () { label(); refit(); });
    document.addEventListener('webkitfullscreenchange', function () { label(); refit(); });
    label();
  }

  function showPrompt(blockedOnly) {
    var old = document.getElementById('launchPrompt'); if (old) old.remove();
    var ov = document.createElement('div'); ov.id = 'launchPrompt'; ov.className = 'launch';
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'launchH');
    ov.innerHTML = '<div class="launch-card">' +
      (blockedOnly ? '<h2 id="launchH">Full screen is not available here</h2><p>' + NO_FS + '</p>' +
        '<div class="launch-btns"><button type="button" class="primary" data-a="close">OK</button></div>'
      : '<h2 id="launchH">Glide Slope Simulation</h2>' +
        (enabled ? '<p>For the best view, run the simulation <b>full screen</b>.</p><p class="small">Press <b>Esc</b> any time to exit full screen. The Full screen button at the top of the sim switches it back on.</p>' +
          '<div class="launch-btns"><button type="button" class="primary" data-a="full">' + ICON_IN + ' Start full screen</button><button type="button" data-a="close">Continue in this window</button></div>'
        : '<p>' + NO_FS + '</p><div class="launch-btns"><button type="button" class="primary" data-a="close">Start</button></div>')) +
      '</div>';
    function close() { ov.remove(); document.removeEventListener('keydown', onKey, true); var n = document.getElementById('lessonNext'); if (n) n.focus(); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    ov.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-a]'); if (!b) return;
      if (b.getAttribute('data-a') === 'full') goFull();
      close();
    });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
    ov.querySelector('.primary').focus();
  }
  showPrompt(false);
})();
