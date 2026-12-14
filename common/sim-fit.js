/* Art of NAVAIDs - shared screen fit for the simulations.
   1) Fit in full screen only: normally the page shows at its native size. In full screen
      (desktop widths) the page lays out at its full design size and is scaled down, or up on
      large screens (up to MAX_SCALE), so every panel fills the screen. Below MIN_SCALE the page
      stays at MIN_SCALE and scrolls. At or below the sims' 1100px breakpoint no scaling is done.
      On screens big enough to scale up, canvases get a 2x pixel buffer so they stay sharp.
   2) Full screen button in the header (browser Fullscreen API; Esc exits). In full screen
      the introductory text (.top .lede) is hidden; the title bar and buttons stay.
   Include once, after the page content and before the sim's own scripts:
     <script src="../common/sim-fit.js?v=..."></script>                                  */
(function () {
  'use strict';
  var DESIGN_W = 1352;   // .sim max-width 1320 + 16px padding on each side
  var BREAKPOINT = 1100; // sims switch to their tablet layout at max-width:1100px
  var MIN_SCALE = 0.6;   // smallest scale before the page scrolls instead
  var MAX_SCALE = 2;     // largest scale-up in full screen
  var body = document.body;

  // The sims size their canvas buffers from devicePixelRatio once, when they load (this file
  // runs first). If full screen may scale the page up, report at least 2 so canvases stay crisp.
  try {
    var realDpr = window.devicePixelRatio || 1;
    if (realDpr < 2 && Math.max(screen.width, screen.height) * realDpr > DESIGN_W * 1.15) {
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: function () { return 2; } });
    }
  } catch (e) {}

  // CSS kept here so each sim only needs one extra line.
  var css = document.createElement('style');
  css.textContent =
    '.fit-outer{position:relative}' +
    '.fit-outer.on{overflow:hidden}' +
    '.fit-stage{position:relative}' +
    '.fit-outer.on .fit-stage{transform-origin:0 0}' +
    '.fsbtn{display:inline-flex;align-items:center;gap:6px;font-weight:600}' +
    '.fsbtn svg{flex:none}' +
    '.fsbtn[hidden]{display:none}' +
    'html.fit-full .top .lede{display:none}' +
    '@media (max-width:820px){.fsbtn{display:none}}';
  document.head.appendChild(css);

  // Wrap the page content (not the fixed tooltip, lesson panel or scripts) in a stage.
  var outer = document.createElement('div'); outer.className = 'fit-outer';
  var stage = document.createElement('div'); stage.className = 'fit-stage';
  outer.appendChild(stage);
  var kids = Array.prototype.slice.call(body.children);
  var first = null;
  kids.forEach(function (n) {
    if (n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.hasAttribute('data-fit-skip')) return;
    if (getComputedStyle(n).position === 'fixed') return;
    if (!first) { first = n; body.insertBefore(outer, n); }
    stage.appendChild(n);
  });
  if (!first) return;
  var target = stage.querySelector('main') || stage;

  function isFull() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  var cur = { on: null, s: 0, w: 0, h: 0 };
  function fit() {
    var vw = document.documentElement.clientWidth, vh = window.innerHeight;
    if (vw <= BREAKPOINT || !isFull()) {
      if (cur.on !== false) {
        outer.classList.remove('on');
        stage.style.width = ''; stage.style.transform = ''; outer.style.height = '';
        cur = { on: false, s: 0, w: 0, h: 0 };
      }
      return;
    }
    // Lay out at least at the design width, then measure down to the bottom of the sim.
    var sw = Math.min(MAX_SCALE, vw / DESIGN_W);
    var w = Math.ceil(vw / sw);
    outer.classList.add('on');
    stage.style.width = w + 'px';
    var simBottom = target.offsetTop + target.offsetHeight;
    var s = Math.max(MIN_SCALE, Math.min(sw, vh / simBottom));
    w = Math.ceil(vw / s);
    if (stage.style.width !== w + 'px') stage.style.width = w + 'px';
    var h = Math.ceil(stage.offsetHeight * s);
    if (cur.on && Math.abs(cur.s - s) < 1e-4 && cur.w === w && cur.h === h) return;
    stage.style.transform = s !== 1 ? 'scale(' + s + ')' : '';
    outer.style.height = h + 'px';
    cur = { on: true, s: s, w: w, h: h };
  }

  var queued = false;
  function refit() {
    if (queued) return; queued = true;
    requestAnimationFrame(function () { queued = false; fit(); fit(); }); // 2nd pass: scrollbar may come or go
  }
  window.addEventListener('resize', refit);
  if (window.ResizeObserver) new ResizeObserver(refit).observe(stage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(refit);
  window.addEventListener('load', refit);
  fit();

  // ---- Full screen button ----------------------------------------------------
  var de = document.documentElement;
  var req = de.requestFullscreen || de.webkitRequestFullscreen;
  var enabled = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  var bar = stage.querySelector('.hdrbtns');
  if (!bar || !req || !enabled) return;
  var ICON_IN = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9"/></svg>';
  var ICON_OUT = '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 1v4H1M13 5H9V1M9 13V9h4M1 9h4v4"/></svg>';
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'fsbtn'; btn.id = 'fullscreenBtn';
  bar.appendChild(btn);
  function label() {
    var f = isFull();
    de.classList.toggle('fit-full', f);
    btn.innerHTML = (f ? ICON_OUT : ICON_IN) + '<span>' + (f ? 'Exit full screen' : 'Full screen') + '</span>';
    btn.setAttribute('aria-pressed', f ? 'true' : 'false');
    btn.title = f ? 'Exit full screen (Esc)' : 'Show the simulation full screen (Esc exits)';
  }
  btn.addEventListener('click', function () {
    if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    else {
      var p = req.call(de);
      if (p && p.catch) p.catch(function () {});
    }
  });
  document.addEventListener('fullscreenchange', function () { label(); refit(); });
  document.addEventListener('webkitfullscreenchange', function () { label(); refit(); });
  label();
})();
