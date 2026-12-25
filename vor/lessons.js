/* Guided lessons for the Conventional VOR Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one or more parts of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // t: CSS selector or a list of them; "ctl:<key>" is a transmitter control row
  var LESSONS = [
    { title: 'How the receiver finds the radial', steps: [
      { t: '.pattern', h: 'Think of a lighthouse', p: 'Picture a lighthouse at night. A flash that everyone sees at the same instant marks the moment the beam points north. The turning beam then reaches you later, depending on where you are. Time that delay and you know your direction from the lighthouse.</p><p>A CVOR (Conventional Very High Frequency Omnidirectional Range) works the same way. The flash is the <b>30 Hz reference</b>. The turning beam is the <b>30 Hz variable</b>. The delay between them is the <b>radial</b>.</p><p><b>Full screen</b> shows every part at once.', reset: true },
      { t: ['#rotBtn', 'ctl:rot', '.pattern', '#story'], zone: [{ at: '#patternCanvas', box: [1, 2, 98, 92] }, { at: '#story > :nth-child(1)' }], h: 'The flash: the reference', p: 'Switch <b>Pattern rotation</b> to <b>OFF</b>, then press <b>↺</b> on <b>Step rotation</b> so it reads <b>ρ = 135°</b>. The teal arrow, the strong side of the pattern, now points to magnetic north. The outer ring glows green and box 1 lights up: the reference is at its peak, and every aircraft gets it at this same instant.' },
      { t: ['ctl:rot', '.pattern', '#story'], zone: [{ at: '#patternCanvas', box: [1, 2, 98, 92] }, { at: '#story > :nth-child(3)' }], h: 'The beam: the variable', p: 'The aircraft is east of the VOR, on the 090° radial. Hold <b>▶</b> on <b>Step rotation</b> until it reads <b>ρ = 225°</b>. The strong side has turned a quarter of a circle and now points at the aircraft. The signal there is at its strongest, so a blue ring appears and box 3 lights up: this is the variable peak.' },
      { t: ['#story', '.graph', '.readouts'], zone: [{ at: '#graphCanvas', box: [4, 4, 44, 11], label: 'Lag' }, { at: '#rdVar' }, { at: '#rdInd' }], h: 'The delay is the radial', p: 'The variable peaked a quarter turn after the reference. A quarter of 360° is 90°, so the variable <b>lags 90°</b> and the aircraft is on the <b>090° radial</b>. The graph shows the same thing: the blue wave is the green wave moved 90° to the right. The receiver does nothing more than measure that lag.' },
      { t: ['.anglebar', '.graph', '.readouts'], zone: [{ at: '#rdVar' }, { at: '#rdInd' }], h: 'Move the aircraft', p: 'Use <b>◀ ▶</b> beside the radial, or drag the aircraft, to the <b>180° radial (S)</b>. The green wave has not moved, because the reference is the same everywhere. The blue wave has: it now lags 180°. Try the <b>000° radial (N)</b> as well. There the two waves lie on top of each other, because there is no delay.' },
      { t: ['#grSwitch', '#rotBtn', '.graph'], h: 'Where the waves come from', p: 'Press <b>Signal path</b> on the graph and switch <b>Pattern rotation</b> back <b>ON</b>. Follow the vertical line from top to bottom:</p><p>The <b>carrier</b> and the <b>sidebands</b> are two separate feeds. The 9960 Hz FM (frequency modulated) subcarrier amplitude modulates the carrier in the transmitter, and it holds the reference: its cycles bunch together and spread apart. The goniometer supplies the two sidebands separately. One is largest when the other is zero, which is what turns the pattern. The two feeds combine in space. At the <b>aircraft</b>, the carrier swells and shrinks as the pattern turns. The <b>receiver</b> then recovers the two 30 Hz waves and compares them.' },
      { t: ['#quadBtn', '.graph', '.ind'], zone: [{ at: '#indCanvas', box: [35, 59, 11, 10], label: 'Flag', dark: true }], h: 'Take the variable away', p: 'Switch the <b>90° Quad Piece</b> to <b>ON</b>. Both sidebands are still being made, but they now reach the carrier 90° out of RF (radio frequency) phase. The signal at the aircraft stops swelling at 30 Hz, the blue wave goes flat, and the indicator shows its flag. The reference is still perfect, but one signal alone cannot give a radial. Switch the quad piece back to <b>OFF</b>.</p><p>Next en route and terminal sim: <a href="../dme/">Distance Measuring Equipment (DME) Simulation</a>.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var panel = el('lessonPanel'), sel = el('lessonSel'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hls = [];

  LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });

  function target(t) {
    if (t.indexOf('ctl:') === 0) { var v = el('val-' + t.slice(4)); return v && v.closest('.ctl'); }
    var n = document.querySelector(t);
    if (n && n.tagName === 'SELECT') n = n.closest('.sel') || n;
    if (n && n.tagName === 'INPUT') n = n.closest('label') || n;
    if (n && n.classList && n.classList.contains('txtoggle')) n = n.closest('.txon') || n;
    return n;
  }
  function clearHl() { if (window.ZoneBox) ZoneBox.clear(); hls.forEach(function (n) { n.classList.remove('lesson-hl'); }); hls = []; }
  function place() {   // keep the panel off the highlighted elements: use the side that covers the least of them
    panel.classList.remove('left', 'mid');
    if (!hls.length || window.innerWidth <= 720) return;
    function covered() {
      var b = panel.getBoundingClientRect();
      // a tile that holds a labeled zone box counts as just the box
      var see = hls.filter(function (n) { return !n.classList.contains('has-zone'); }).concat([].slice.call(document.querySelectorAll('.zonebox')));
      return see.reduce(function (sum, n) {
        var a = n.getBoundingClientRect();
        return sum + Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      }, 0);
    }
    if (!covered()) return;
    var best = '', least = covered();
    ['left', 'mid'].forEach(function (c) {
      panel.classList.add(c); var v = covered(); panel.classList.remove(c);
      if (v < least) { least = v; best = c; }
    });
    if (best) panel.classList.add(best);
  }
  function show() {
    var L = LESSONS[cur], s = L.steps[step];
    clearHl();
    var html = '';
    if (step === 0) html += '<p class="ref">' + REF + '</p>';
    if (s.reset) html += '<p><button type="button" id="lessonReset">Reset all adjustments</button></p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    body.innerHTML = html; body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.VorSim) window.VorSim.resetAll(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    hls = [].concat(s.t).map(target).filter(Boolean);
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    if (window.ZoneBox) ZoneBox.show(s.zone);
    if (window.ZoneBox) ZoneBox.reveal(hls);
    setTimeout(place, 400); setTimeout(place, 1100);   // again once the scrolling has settled
  }
  function open(o) {
    panel.hidden = !o; btn.setAttribute('aria-expanded', String(o));
    if (o) show(); else clearHl();
  }
  btn.addEventListener('click', function () { open(panel.hidden); });
  el('lessonClose').addEventListener('click', function () { open(false); btn.focus(); });
  sel.addEventListener('change', function () { cur = +sel.value; step = 0; show(); });
  el('lessonBack').addEventListener('click', function () { if (step > 0) { step--; show(); } });

  // Lesson complete: square navy card with a gold trophy and about 3 s of confetti.
  // With reduced motion, a short toast only.
  function celebrate(title) {
    var old = document.querySelector('.lesson-done, .lesson-toast'); if (old) old.remove();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var t = document.createElement('div'); t.className = 'lesson-toast'; t.setAttribute('role', 'status');
      t.textContent = 'Lesson complete: ' + title; document.body.appendChild(t);
      setTimeout(function () { t.remove(); }, 4000);
      return;
    }
    var card = document.createElement('div'); card.className = 'lesson-done'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Lesson complete');
    card.innerHTML = '<button type="button" class="lesson-done-x" aria-label="Close">×</button>' +
      '<svg class="trophy" viewBox="0 0 64 64" width="84" height="84" aria-hidden="true">' +
      '<path d="M18 10h28v14c0 9-6 16-14 16s-14-7-14-16z" fill="#F5B301" stroke="#B8860B" stroke-width="2"/>' +
      '<path d="M18 14H9c0 9 4 14 10 15M46 14h9c0 9-4 14-10 15" fill="none" stroke="#B8860B" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="29" y="39" width="6" height="9" fill="#D99A00"/><rect x="21" y="48" width="22" height="6" rx="1.5" fill="#B8860B"/>' +
      '<rect x="17" y="54" width="30" height="5" rx="1.5" fill="#8a6508"/><path d="M27 18l2 6M25 16h2" stroke="#fff6cf" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<div class="lesson-done-h">Lesson complete</div><div class="lesson-done-t"></div>';
    card.querySelector('.lesson-done-t').textContent = title;
    function closeCard() { card.remove(); document.removeEventListener('keydown', onKey, true); }
    function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); closeCard(); } }
    card.querySelector('.lesson-done-x').addEventListener('click', closeCard);
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(card); card.querySelector('.lesson-done-x').focus();
    var c = document.createElement('canvas'), W = window.innerWidth, H = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
    c.className = 'confetti'; c.width = W * d; c.height = H * d; document.body.appendChild(c);
    var ctx = c.getContext('2d'); ctx.scale(d, d);
    var cols = ['#1A9940', '#1A52AD', '#007A81', '#C2410C', '#F5B301', '#1F3264', '#B8860B'], P = [];
    for (var i = 0; i < 160; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.5, vx: (Math.random() - 0.5) * 2,
      vy: 2 + Math.random() * 3, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3, w: 6 + Math.random() * 6, h: 3 + Math.random() * 4,
      c: cols[i % cols.length] });
    var t0 = performance.now();
    (function frame(t) {
      var age = t - t0; ctx.clearRect(0, 0, W, H); ctx.globalAlpha = Math.max(0, Math.min(1, (3200 - age) / 800));
      P.forEach(function (p) {
        p.x += p.vx + Math.sin((age + p.w * 100) / 400) * 0.6; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      });
      if (age < 3200) requestAnimationFrame(frame); else c.remove();
    })(t0);
  }
  el('lessonNext').addEventListener('click', function () {
    var L = LESSONS[cur];
    if (step === L.steps.length - 1) celebrate(L.title);
    if (step < L.steps.length - 1) step++;
    else if (cur < LESSONS.length - 1) { cur++; step = 0; sel.value = cur; }
    else { open(false); return; }
    show();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('.lesson-done')) open(false); });
  window.addEventListener('resize', place);
})();
