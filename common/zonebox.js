/* Art of NAVAIDs - labeled pulsing orange box for guided lessons.
   Draws the eye to one spot inside a tile: part of a canvas, a display line or a table row.
   Include once, before the sim's lessons.js:
     <script src="../common/zonebox.js?v=..."></script>
   In a lesson step:
     zone: [{ at: '#scopeCanvas', box: [40, 35, 20, 30], label: 'Inner lobes' }]
       at     CSS selector of the element that holds the spot; a table cell means its whole row
       box    [left, top, width, height] in PERCENT of that element (leave out to box all of it)
       label  short name shown on the orange tab (optional)
       dark   true on a dark display (scope, CDI, LCD): adds a dark edge so the orange stands out
     An entry can also be a function that returns such an object, or null to hide the box. It is
     asked again 10 times a second, so the box can follow something that moves.
   In lessons.js: ZoneBox.show(step.zone) after the step's targets get .lesson-hl, ZoneBox.clear() when
   the step or the panel closes. While a box shows, the tile around it loses its plain orange outline.
   ZoneBox.reveal(list of the step's elements) then scrolls so that every boxed part shows. If they are too
   far apart for the window, the first one stays whole and the others show as far as they can.
   The box ignores the mouse, is hidden from screen readers (the step text must name the spot), and
   does not pulse when the person has asked for reduced motion.                                      */
(function () {
  'use strict';
  var css = document.createElement('style');
  css.textContent =
    '.zonebox{position:absolute;z-index:38;pointer-events:none;box-sizing:border-box;border:3px solid #F28C28;border-radius:4px;' +
    'animation:zonepulse 1.6s ease-in-out infinite}' +
    '.zonebox.dark{box-shadow:0 0 0 2px rgba(0,0,0,.45),inset 0 0 0 1px rgba(0,0,0,.4)}' +
    '.zonebox span{position:absolute;left:-3px;top:-3px;transform:translateY(-100%);background:#F28C28;color:#1b2430;' +
    'font:700 .72rem Arial,sans-serif;padding:1px 6px;border-radius:4px 4px 0 0;white-space:nowrap}' +
    '.zonebox span:empty{display:none}' +
    '@keyframes zonepulse{50%{border-color:rgba(242,140,40,.45)}}' +
    '.lesson-hl.has-zone{outline:none !important;animation:none}' +
    '@media (prefers-reduced-motion:reduce){.zonebox{animation:none}}';
  document.head.appendChild(css);

  var zones = [], boxes = [], spots = [], timer = null;   // spots: the element each box is on, or null
  // Some layouts scroll the sim inside .content; the web sims scroll the whole page
  var area = document.querySelector('.content');

  function put(d, z) {
    var n = z && (typeof z.at === 'string' ? document.querySelector(z.at) : z.at);
    if (n && n.tagName === 'TD') n = n.closest('tr');
    var r = n && n.getBoundingClientRect();
    if (!r || !r.width || !r.height) { d.style.display = 'none'; return null; }
    var b = z.box || [0, 0, 100, 100], ox = window.scrollX, oy = window.scrollY;
    if (area) { var a = area.getBoundingClientRect(); ox = area.scrollLeft - a.left; oy = area.scrollTop - a.top; }
    var pad = n.tagName === 'TR' ? 3 : 0;   // keep the border off the row's text
    d.style.display = ''; d.classList.toggle('dark', !!z.dark);
    d.style.left = (r.left + ox + r.width * b[0] / 100 - pad) + 'px'; d.style.top = (r.top + oy + r.height * b[1] / 100 - pad) + 'px';
    d.style.width = (r.width * b[2] / 100 + 2 * pad) + 'px'; d.style.height = (r.height * b[3] / 100 + 2 * pad) + 'px';
    if (d.firstChild.textContent !== (z.label || '')) d.firstChild.textContent = z.label || '';
    return n;
  }
  function update() {
    spots = zones.map(function (z, i) { return put(boxes[i], typeof z === 'function' ? z() : z); });
    var on = spots.filter(Boolean);
    document.querySelectorAll('.lesson-hl').forEach(function (h) {
      h.classList.toggle('has-zone', on.some(function (n) { return h.contains(n); }));
    });
  }
  function clear() {
    clearInterval(timer); timer = null;
    boxes.forEach(function (d) { d.remove(); }); boxes = []; zones = []; spots = [];
    document.querySelectorAll('.has-zone').forEach(function (n) { n.classList.remove('has-zone'); });
  }
  function show(list) {
    clear();
    if (!list || !list.length) return;
    zones = list;
    boxes = list.map(function () {
      var d = document.createElement('div'); d.className = 'zonebox'; d.setAttribute('aria-hidden', 'true');
      d.appendChild(document.createElement('span')); (area || document.body).appendChild(d); return d;
    });
    update(); timer = setInterval(update, 100);
  }
  function reveal(list) {
    var view = area ? area.getBoundingClientRect() : { top: 0 }, GAP = 10, rs = [], used = [];
    var H = (area ? area.clientHeight : window.innerHeight) * (window.innerWidth <= 720 ? 0.6 : 1);   // on a phone the lesson panel covers the lower part
    function add(n) {
      var r = n.getBoundingClientRect(); if (!r.width || !r.height) return;
      var label = boxes.indexOf(n) >= 0 && n.textContent ? 20 : 0;   // the name tab sits on top of the box
      rs.push({ top: r.top - view.top - label, bottom: r.bottom - view.top });
    }
    (list || []).forEach(function (h) {   // a tile that holds boxes counts as just the boxes
      var mine = boxes.filter(function (d, i) { return spots[i] && h.contains(spots[i]); });
      (mine.length ? mine : [h]).forEach(add); used = used.concat(mine);
    });
    boxes.forEach(function (d) { if (used.indexOf(d) < 0) add(d); });
    if (!rs.length) return;
    var top = Math.min.apply(null, rs.map(function (r) { return r.top; })), bottom = Math.max.apply(null, rs.map(function (r) { return r.bottom; }));
    var by = 0;   // all in view: scrolling by 0 still stops a scroll left running by the step before
    if (top < GAP || bottom > H - GAP) {
      by = Math.max((top + bottom - H) / 2, rs[0].bottom + GAP - H);   // center them all, but keep the first one whole
      by = Math.min(by, rs[0].top - GAP);
    }
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    (area || window).scrollBy({ top: by, behavior: calm ? 'auto' : 'smooth' });
  }
  window.ZoneBox = { show: show, clear: clear, reveal: reveal };
})();
