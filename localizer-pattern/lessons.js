/* Guided lessons for the Localizer RF Pattern Development and Localizer Space Modulation sims.
 * Same panel as the Localizer Simulation: one step at a time, each step highlights one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * Self-contained: builds its own button and panel, so index.html only needs lessons.css and this script.
 * <body data-mode="rf"> or "mod" picks the lesson set. Lessons use the single frequency array.
 */
(function () {
  'use strict';
  var MODE = document.body.getAttribute('data-mode') === 'mod' ? 'mod' : 'rf';

  // t: CSS selector or a list of them (all are scrolled into view, the first one before the rest)
  var SETS = {
    rf: [
      { title: 'How the RF pattern develops', steps: [
        { t: ['#feedSwitch', '.pairsel', '#obsA .anglebar'], h: 'Start with one pair', p: 'Press <b>CSB</b>, set <b>Active pair</b> to <b>1</b>, and click the angle box in Observation point A to put the point on the centerline (0°). <b>Full screen</b> shows every part at once.' },
        { t: '#obsA', zone: [{ at: '#obsA .v-res' }], h: 'On the centerline', p: 'Both antennas are the same distance from point A, so their signals arrive in step. The left (amber) and right (cyan) waves line up and the resultant is twice as big. Switch to <b>Phasors</b>: the two arrows point the same way and stack tip to tail. If waves feel more natural, switch back to <b>Waves</b> any time: every step works in either view.' },
        { t: ['#obsA .anglebar', '.patwrap'], zone: [{ at: '#obsA .v-path' }, { at: '#obsA .v-ph' }], h: 'Move off course', p: 'Press <b>▶</b> a few times, or drag point A on the pattern. One antenna is now farther away than the other, so its signal arrives later. The path difference becomes a phase difference: the waves slide out of step (the phasors open up) and the resultant shrinks. Where they are fully out of step (phasors pointing opposite) the resultant is zero, a <b>null</b> in the pattern.' },
        { t: ['#feedSwitch', '#obsA'], zone: [{ at: '#obsA .v-res' }], h: 'Feed the pair out of phase: SBO', p: 'Press <b>SBO</b> and return point A to 0°. The right antenna is fed 180° from the left, so on the centerline the two signals are opposite and cancel: the SBO has a null on course. Move point A to the right, then to the left. The resultant is a lobe on each side, and it flips 180° as the point crosses the centerline: the resultant wave turns upside down (in Phasors, the arrow reverses). That flip is what will let the receiver tell left from right.' },
        { t: ['.pairsel', '.patwrap'], zone: [{ at: '#arrayCanvas', box: [34, 62, 32, 14], label: 'Spacing' }], h: 'Widen the pair', p: 'Press <b>▶</b> beside Active pair to step from pair 1 to pair 7, in SBO and then in CSB. Watch <b>Spacing in λ</b>: the wider the pair in wavelengths, the narrower the lobes and the more of them.' },
        { t: ['.pairsel', '.patwrap'], h: 'All pairs together', p: 'Move the pair slider to <b>All</b>. Every pair adds its own pattern, weighted by the distribution. The CSB becomes one main lobe on course, much narrower than pair 1 alone; the SBO keeps its null on course and peaks near ±5°, where it meets the CSB. Switch to <b>Rectangular</b> to see the small side lobes. For what happens when the tones are added, open <a href="../localizer-space-modulation/">Localizer Space Modulation</a>.' }
      ] }
    ],
    mod: [
      { title: 'Space modulation and DDM', steps: [
        { t: ['#quadRow', '#obsA .anglebar'], h: 'Start on the centerline', p: 'Set <b>SBO feed vs CSB</b> to <b>Normal</b>, and click the angle box in Observation point A to put the point on the centerline (0°). The next steps walk through the four phasor panels, left to right. <b>Full screen</b> shows every part at once.' },
        { t: 'pha:0', h: 'Panel 1 · At the feedpoint', p: 'What each side of the array is fed. The CSB (green) is a carrier with its 90 Hz and 150 Hz sidebands in line with it. The SBO (blue) is sidebands only, fed 90° from the carrier, with the left and right sides opposite. This is the normal condition. Putting the system in quad shifts the SBO 90° from here. Nothing here says fly left or fly right yet: the signal hasn’t left the antenna.' },
        { t: 'pha:1', h: 'Panel 2 · At point A, on the centerline', p: 'Both sides are the same distance from point A, so nothing rotates: “no path difference.” Each side arrives exactly as it was fed.' },
        { t: 'pha:2', h: 'Panel 3 · Phasor addition, on the centerline', p: 'The left and right phasors add tip to tail. The two carriers add. The left and right SBO point opposite ways and cancel, so each tone is the CSB alone.' },
        { t: ['pha:3', '#obsA'], zone: [{ at: '#phasorCanvas', box: [75.3, 61, 18, 15], label: 'DDM' }, { at: '#obsA .v-res' }], h: 'Panel 4 · Resultants, on the centerline', p: 'The carrier is the ruler: the receiver reads how far each tone reaches along the carrier (●). 90 Hz and 150 Hz reach the same distance, so the depths are equal and DDM reads <b>0.000</b>.' },
        { t: ['.phaaz', 'pha:1'], h: 'Move to the 90 Hz side · Panel 2', p: 'Drag the <b>Azimuth</b> slider to <b>2° Right</b>, the 90 Hz side. The left side of the array is now farther away, so everything it sends is delayed 17° (turned clockwise). The right side is closer, so everything it sends is advanced 17° (turned counterclockwise). The carrier turns too, along with the sidebands.' },
        { t: 'pha:2', h: 'On the 90 Hz side · Panel 3', p: 'The two carriers turned slightly, but in opposite ways, so their sum still lies on the reference line. The SBO phasors turned the same 17°. Fed at ±90°, each now tilts toward the carrier axis, so the left and right SBO no longer cancel: their small sum lands in line with the carrier. On the 90 Hz it adds to the CSB sideband; on the 150 Hz it subtracts.' },
        { t: ['pha:3', '#obsA'], zone: [{ at: '#phasorCanvas', box: [75.3, 61, 18, 15], label: 'DDM' }, { at: '#obsA .v-res' }], h: 'On the 90 Hz side · Panel 4', p: 'Measured along the carrier, the 90 Hz now reaches farther than the 150 Hz (27.75% against 12.25%). DDM reads <b>0.155</b> with <b>90</b>: the edge of the course, and the needle says fly right. This array is set for a 4° course. The Localizer sim uses 5°.' },
        { t: ['.phaaz', 'pha:2', 'pha:3'], zone: [{ at: '#phasorCanvas', box: [75.3, 61, 18, 15], label: 'DDM' }], h: 'Move to the 150 Hz side', p: 'Drag the slider to <b>2° Left</b>, the 150 Hz side. Everything turns the other way, so in Panel 3 the SBO adds to the 150 Hz and subtracts from the 90 Hz. Panel 4 shows DDM 0.155 with <b>150</b>: the needle says fly left. The same signals leave the antennas; what you receive depends on where you are.' },
        { t: ['#obsA', '.patwrap'], zone: [{ at: '#obsA .v-rx' }], h: 'Beyond the course edge', p: 'Step point A farther out with <b>◀</b>. DDM keeps growing with angle. Keep going: the <b>Receiver</b> row shows when DDM is at its limit, and far out, when the signal is too weak to use.</p><p>Next ILS sim: <a href="../glideslope/">Glide Slope Simulation</a>.' }
      ] }
    ]
  };
  var LESSONS = SETS[MODE];

  var el = function (id) { return document.getElementById(id); };
  // build the button and the panel
  var hdr = document.querySelector('.hdrbtns');
  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'lessonbtn'; btn.id = 'lessonBtn'; btn.textContent = 'Guided lesson';
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'lessonPanel');
  var tb = el('tipBtn'); if (tb && tb.parentNode === hdr) hdr.insertBefore(btn, tb.nextSibling); else if (hdr) hdr.insertBefore(btn, hdr.firstChild); else document.body.appendChild(btn);
  var panel = document.createElement('aside');
  panel.className = 'lesson'; panel.id = 'lessonPanel'; panel.hidden = true; panel.setAttribute('aria-label', 'Guided lesson');
  // one lesson: a plain title; more than one: a dropdown to pick from
  panel.innerHTML = '<div class="lesson-head">' + (LESSONS.length > 1 ? '<select id="lessonSel" aria-label="Choose a lesson"></select>' : '<span class="lesson-title" id="lessonTitle"></span>') +
    '<button type="button" class="lesson-x" id="lessonClose" aria-label="Close lesson">✕</button></div>' +
    '<div class="lesson-body" id="lessonBody" tabindex="0" role="group" aria-label="Lesson text" aria-live="polite"></div>' +
    '<div class="lesson-foot"><button type="button" id="lessonBack">◀ Back</button><span id="lessonCount"></span>' +
    '<button type="button" id="lessonNext">Next ▶</button></div>';
  document.body.appendChild(panel);
  var sel = el('lessonSel'), body = el('lessonBody');
  var cur = 0, step = 0, hls = [];

  if (sel) {
    LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });
    sel.addEventListener('change', function () { cur = +sel.value; step = 0; show(); });
  } else el('lessonTitle').textContent = LESSONS[0].title;

  // "pha:N" outlines panel N (0 to 3) of the phasor canvas with an overlay box
  function phaPanel(i) {
    var c = el('phasorCanvas'); if (!c || c.closest('[hidden]')) return null;
    var o = document.createElement('div'); o.className = 'lesson-ovl'; o.setAttribute('data-pha', i); o.setAttribute('aria-hidden', 'true');
    document.body.appendChild(o); posOvl(o); return o;
  }
  function posOvl(o) {
    var r = el('phasorCanvas').getBoundingClientRect(), w = r.width / 4, i = +o.getAttribute('data-pha');
    o.style.left = (r.left + window.scrollX + i * w + 4) + 'px'; o.style.top = (r.top + window.scrollY + 4) + 'px';
    o.style.width = (w - 8) + 'px'; o.style.height = (r.height - 8) + 'px';
  }
  function target(t) {
    if (t.indexOf('pha:') === 0) return phaPanel(+t.slice(4));
    var n = document.querySelector(t);
    return n && !n.closest('[hidden]') ? n : null;
  }
  function clearHl() { if (window.ZoneBox) ZoneBox.clear(); hls.forEach(function (n) { if (n.classList.contains('lesson-ovl')) n.remove(); else n.classList.remove('lesson-hl'); }); hls = []; }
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
  function dualOn() { var b = el('arr-2'); return b && b.getAttribute('aria-pressed') === 'true'; }
  function show() {
    var L = LESSONS[cur], s = L.steps[step];
    clearHl();
    var html = '';
    if (step === 0) html += '<p class="do">This lesson uses the <b>Single frequency</b> array.' + (dualOn() ? ' <button type="button" id="lessonSf">Use single frequency</button>' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    body.innerHTML = html; body.scrollTop = 0;
    if (el('lessonSf')) el('lessonSf').addEventListener('click', function () { el('arr-1').click(); show(); el('lessonNext').focus(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    hls = [].concat(s.t).map(target).filter(Boolean);
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    if (window.ZoneBox) ZoneBox.show(s.zone);
    if (window.ZoneBox) ZoneBox.reveal(hls);
    setTimeout(place, 400); setTimeout(place, 1100);   // again once the scrolling has settled
  }
  panel.tabIndex = -1;
  function open(o) {
    var inside = panel.contains(document.activeElement);
    panel.hidden = !o; btn.setAttribute('aria-expanded', String(o));
    if (o) { show(); panel.focus({ preventScroll: true }); }   // the panel is last on the page: bring the keyboard to it
    else { clearHl(); if (inside) btn.focus(); }
  }
  btn.addEventListener('click', function () { open(panel.hidden); });
  el('lessonClose').addEventListener('click', function () { open(false); btn.focus(); });
  el('lessonBack').addEventListener('click', function () { if (step > 0) { step--; show(); if (step === 0) el('lessonNext').focus(); } });   // Back switches off at the first step
  function celebrate(title) {   // "Lesson complete" card with a trophy and confetti, as in the Localizer Simulation
    var old = document.querySelector('.lesson-done'); if (old) old.remove();
    var card = document.createElement('div'); card.className = 'lesson-done'; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Lesson complete');
    card.innerHTML = '<button type="button" class="lesson-done-x" aria-label="Close">×</button>' +
      '<svg class="trophy" viewBox="0 0 64 64" width="84" height="84" aria-hidden="true">' +
      '<path d="M18 10h28v14c0 9-6 16-14 16s-14-7-14-16z" fill="#F5B301" stroke="#B8860B" stroke-width="2"/>' +
      '<path d="M18 14H9c0 9 4 14 10 15M46 14h9c0 9-4 14-10 15" fill="none" stroke="#B8860B" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="29" y="39" width="6" height="9" fill="#D99A00"/><rect x="21" y="48" width="22" height="6" rx="1.5" fill="#B8860B"/>' +
      '<rect x="17" y="54" width="30" height="5" rx="1.5" fill="#8a6508"/><path d="M27 18l2 6M25 16h2" stroke="#fff6cf" stroke-width="2" stroke-linecap="round"/></svg>' +
      '<div class="lesson-done-h">Lesson complete</div><div class="lesson-done-t"></div>';
    card.querySelector('.lesson-done-t').textContent = title;
    function closeCard() {
      var a = document.activeElement, back = card.isConnected && (card.contains(a) || a === document.body);
      card.remove(); document.removeEventListener('keydown', onKey);
      if (back) (panel.hidden ? btn : el('lessonNext')).focus();   // closing the card would drop the focus
    }
    function onKey(e) { if (e.key === 'Escape') closeCard(); }
    card.querySelector('.lesson-done-x').addEventListener('click', closeCard);
    document.addEventListener('keydown', onKey);
    document.body.appendChild(card); card.querySelector('.lesson-done-x').focus();
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var c = document.createElement('canvas'), W = window.innerWidth, H = window.innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
    c.className = 'confetti'; c.width = W * d; c.height = H * d; document.body.appendChild(c);
    var ctx = c.getContext('2d'); ctx.scale(d, d);
    var cols = ['#1A9940', '#1A52AD', '#007A81', '#E3171F', '#8000FF', '#F28C28', '#B8860B'], P = [];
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
    else if (cur < LESSONS.length - 1) { cur++; step = 0; if (sel) sel.value = cur; }
    else { open(false); return; }
    show();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('.lesson-done')) open(false); });
  window.addEventListener('resize', function () { hls.forEach(function (n) { if (n.classList.contains('lesson-ovl')) posOvl(n); }); place(); });
})();
