/* Guided lessons for the TACAN Azimuth Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one or more parts of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 * Lessons 1 and 2 follow the lesson built into the original TACAN Flash simulation.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // Box for the zone lists below: follows the 15 Hz positive crossover (the green ring) along the graph.
  function crossover() {
    var deg = parseFloat(document.getElementById('rdCoarse').textContent);
    return isNaN(deg) ? null : { at: '#graphCanvas', box: [4.7 + 93.7 * deg / 360 - 2, 39, 4, 23], label: '15 Hz crossover' };
  }

  // t: CSS selector or a list of them; "ctl:<key>" is a transmitter control row
  var LESSONS = [
    { title: 'Getting to know the sim', steps: [
      { t: '.sim', h: 'Welcome', p: 'This simulation provides a visual indication of how bearing is determined by an aircraft receiver from the TACAN azimuth signal.</p><p>The transponder produces the pulses, including the North Reference Bursts (NRBs) and Auxiliary Reference Bursts (ARBs). The rotating TACAN (Tactical Air Navigation) antenna produces the 15 Hz and 135 Hz modulation on them. This simulation covers azimuth only. For distance, see the <a href="../dme/">DME (Distance Measuring Equipment) simulation</a>.</p><p><b>Full screen</b> shows every part at once.', reset: true },
      { t: ['.simadj', '.xpdr', '.controls'], h: 'Controls', p: 'Controls in the <b>Simulation adjustments</b> and <b>Antenna adjustments</b> tiles control the rotation and modulation of the radiating pattern. The <b>Transponder adjustments</b> tile holds the peak power and the reference bursts. Except for <b>Azimuth Alignment</b>, the antenna adjustments are not available in real life; they are here to show how each part of the signal affects bearing. On real equipment you can only rotate (align) the azimuth, which is needed for initial commissioning and for magnetic variation (MAGVAR) changes. <b>Antenna rotation</b> starts and stops the pattern, and <b>Step rotation</b> steps it back and forward. The <b>15 Hz Modulation</b> and <b>135 Hz Modulation</b> switches allow one of three patterns to be displayed: normal 15 and 135 Hz, 15 Hz only, and 135 Hz only.' },
      { t: '.pattern', h: 'Radiation pattern', p: 'The rotating pattern represents the TACAN pattern. The aircraft can be moved to any of 360 degrees around the pattern by left clicking and dragging it, or with <b>◀ ▶</b>.' },
      { t: '.graph', zone: [{ at: '#graphCanvas', box: [2.8, 3, 4, 84], label: 'NRB' }, { at: '#graphCanvas', box: [13.2, 3, 4, 84], label: 'ARB' }], h: 'Graph', p: 'The graph represents the demodulated TACAN signal as the aircraft receives it. Notice how the sine wave changes depending on aircraft position. The graph is broken into nine 40-degree sectors. The far left of the graph represents the North Reference Burst (NRB) and an Auxiliary Reference Burst (ARB) occurs every 40 degrees. The total length of the graph represents 360 degrees or one complete antenna revolution.' },
      { t: '.ind', zone: [{ at: '#indCanvas', box: [43, 46, 14, 12], label: 'Aircraft', dark: true }], h: 'Aircraft indicator', p: 'The aircraft indicator represents what a pilot sees. The small aircraft symbol in the middle represents the nose of the aircraft. The compass rotates, remaining aligned to magnetic north, depending on the aircraft position. Move the aircraft and watch the compass!' },
      { t: '.ind', zone: [{ at: '#indCanvas', box: [44, 16.5, 12, 13], label: 'Bearing pointer', dark: true }, { at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }], h: 'Reading the indicator', p: 'The <b>yellow bearing pointer</b> head points to the TACAN: it shows the bearing. Its split tail, on the opposite side of the compass, shows the radial the aircraft is on. The <b>blue course arrow</b> is the course selected in the <b>CRS</b> window. The bar in its middle is the <b>deviation bar</b>: it shows how far the aircraft is from that course, full scale at the second dot (10° in this simulation). The small triangle shows whether the selected course leads <b>TO</b> or <b>FROM</b> the TACAN. The DME (Distance Measuring Equipment) window is blank because this simulation covers azimuth only, and the striped flag appears when there is no usable bearing.' },
      { t: ['#crsAuto', '.ind'], zone: [{ at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }], h: 'Course: AUTO and real life', p: 'In this simulation <b>AUTO</b> is on by default, so the course follows the bearing and the deviation bar stays centered wherever the aircraft is. That makes it easy to watch the bearing change. In the real world the pilot selects a single course with the CRS knob and then flies the aircraft to keep the deviation bar centered: if the bar moves off center, the aircraft has drifted off that course.</p><p>Press <b>AUTO</b> to switch it off, then move the aircraft a few degrees: the course stays where it is and the deviation bar moves off center. Press <b>AUTO</b> again to switch it back on.' },
      { t: ['#pulseChk', '.graph'], h: 'The pulses', p: 'For simplicity, this simulation only shows the composite sine wave which results from amplitude demodulating the pulsed RF (radio frequency) signal. Make sure <b>Show radio frequency (RF) pulses</b> is checked on the graph to see the pulses that carry it: their amplitudes follow the rotating pattern.</p><p>Azimuth is the highest priority in the TACAN pulse train, often abbreviated AIDS: Azimuth (the reference bursts), ID (identification), Distance (DME replies), and Squitter. This simulation covers the azimuth and ID parts; the thin lines between the bursts stand for the other two.' }
    ] },
    { title: 'How the receiver finds bearing', steps: [
      { t: ['#on135Btn', '.graph'], h: '15 Hz only', p: 'Switch <b>135 Hz Modulation</b> to <b>OFF</b> for 15 Hz only. The result on the graph is a demodulated 15 Hz sine wave. Notice the radiation pattern maximum RF as it reaches the aircraft is displayed as maximum on the graph. No matter where the aircraft is positioned around the TACAN it demodulates the signal into a sine wave.', reset: true },
      { t: ['.anglebar', '.ind'], zone: [{ at: '#indCanvas', box: [44, 16.5, 12, 13], label: 'Bearing', dark: true }], h: 'Bearing vs Azimuth', p: '<b>Azimuth</b> and <b>bearing</b> describe the same line between the TACAN and the aircraft, seen from opposite ends. Both are measured in degrees clockwise from magnetic north.</p><p><b>Azimuth</b> (the radial) is measured from the TACAN out to the aircraft. It is what the TACAN signal carries. <b>Bearing</b> is measured from the aircraft to the TACAN. It is what the aircraft indicator shows. The two are always 180° apart.</p><p>Try it: press <b>◀ ▶</b> (shift-click steps 10°) or drag the aircraft until the box reads <b>Aircraft on the 270° radial (W)</b>. The aircraft is west of the TACAN, so its azimuth is 270°. The TACAN is due east of the aircraft, so its bearing is 090°.' },
      { t: '.graph', zone: [crossover], h: 'The graph agrees', p: 'If more evidence is needed, look at the graph showing the demodulated sine wave. The aircraft receiver sees the rotating pattern as a sine wave. Upon transmission of the NRB, the phase of the sine wave is measured from the NRB to its <b>positive crossover</b>: where it crosses the dashed average line going up. The <b>green ring</b> marks that point once the trace has passed it. The graph always shows the NRB at the far left. Measuring the phase from the NRB to the positive crossover yields 90 degrees, a quarter of the way along the graph. This is the aircraft bearing.' },
      { t: ['#rotBtn', '.graph', '.readouts'], zone: [crossover, { at: '#rdCoarse' }], h: 'The positive crossover gives bearing', p: 'This is how the receiver makes its determination of bearing. Switch <b>Antenna rotation</b> to <b>OFF</b> when the trace is near the end of the graph, or use <b>Step rotation</b>. The <b>green ring</b> is the positive crossover of the 15 Hz sine wave: where it crosses the dashed average line going up. The phase from the North Reference Burst (NRB) to it is the <b>15 Hz phase (coarse)</b>.' },
      { t: ['#on135Btn', '.graph'], h: 'Adding the 135 Hz', p: 'The 135 Hz modulation is added to give a more precise measurement of bearing. Switch <b>135 Hz Modulation</b> back <b>ON</b>. The pattern is now modulated by 15 and 135 Hz. The 135 Hz is measured the same way as the 15 Hz. One complete cycle (360 degrees) of the 135 Hz modulation occurs in a 40-degree sector. Instead of using the dashed average line as the positive crossover, the 135 Hz modulation uses the 15 Hz modulation as the reference.</p><p>The 135 Hz ripple can make the wave cross the dashed average line earlier, so keep looking for the <b>green ring</b>: it still marks the 15 Hz positive crossover.' },
      { t: ['.graph', '.readouts'], zone: [crossover, { at: '#rdCoarse' }, { at: '#rdFine' }, { at: '#rdInd' }], h: 'Coarse and fine together', p: 'The <b>blue dot</b> is the positive crossover of the 135 Hz sine wave nearest the green ring. The blue bracket is its phase from the reference burst at the start of that 40° sector: the <b>135 Hz phase (fine)</b>. The coarse phase picks the sector, the fine phase gives the position within it, and together they give the <b>indicated bearing</b>, shown by the orange arrow from the NRB. Switch the rotation back <b>ON</b> when done.' },
      { t: ['.anglebar', '.ind', '.graph'], zone: [crossover], h: 'A second example', p: 'A second example will reinforce this concept. Move the aircraft to the <b>031° radial (NE)</b>. The aircraft is heading southwest. The aircraft indicator now displays bearing as 211 degrees. The graph and sine wave also support this measurement. Measuring the phase from the NRB to the 15 Hz positive crossover (the green ring) yields 211 degrees as shown on the graph.' },
      { t: ['.anglebar', '.ind', '.graph'], zone: [crossover], h: 'A third example', p: 'To further demonstrate the concepts of bearing, move the aircraft to the <b>198° radial (S)</b>. The aircraft is heading northeast. The aircraft indicator displays a bearing of 018 degrees. The graph again measures phase from the NRB to the 15 Hz positive crossover (the green ring). The phase and therefore the bearing is 018 degrees as displayed on the graph.' }
    ] },
    { title: 'Reference bursts and phase errors', steps: [
      { t: '.readouts', zone: [{ at: '#rdCoarse' }, { at: '#rdFine' }], h: 'Coarse and fine', p: 'The <b>Bearing measurement</b> tile shows both measurements. The 15 Hz phase, measured from the North Reference Burst (NRB), gives the coarse bearing. The 135 Hz phase, measured from the reference burst (NRB or Auxiliary Reference Burst, ARB) at the start of each 40° sector, gives the fine bearing within that sector. The coarse bearing picks the sector.', reset: true },
      { t: ['#nrbBtn', '.ind'], zone: [{ at: '#indCanvas', box: [25, 58, 16, 9], label: 'Flag', dark: true }], h: 'No North Reference Burst', p: 'Switch the <b>North Reference Burst</b> to <b>OFF</b>. With no starting point for the phase measurement, the receiver cannot find bearing and the striped flag shows on the indicator. Switch it back <b>ON</b>.' },
      { t: ['#arbBtn', '.readouts'], zone: [{ at: '#rdFine' }], h: 'No Auxiliary Reference Bursts', p: 'Switch the <b>Auxiliary Reference Bursts</b> to <b>OFF</b> and watch the <b>135 Hz phase (fine)</b> turn to a dash. In this sim the receiver then uses the coarse 15 Hz bearing only. Switch them back <b>ON</b>.' },
      { t: ['ctl:e135', '.readouts'], zone: [{ at: '#rdErr' }], h: 'A fine error', p: 'Raise <b>135 Hz Phase</b> to <b>+2.0°</b>. The indicated bearing and the needle move 2° and the bearing error reads +2.0°: a fine error shows directly. Press <b>↺</b>.' },
      { t: ['ctl:e15', '.readouts'], zone: [{ at: '#rdCoarse' }, { at: '#rdInd' }], h: 'A coarse error', p: 'Raise <b>15 Hz Phase</b> a few degrees at a time. Up to about +20° the coarse phase changes but the indicated bearing does not: the fine measurement still lands in the right 40° sector. Keep going past +20°: the receiver picks the next sector and the bearing jumps by 40°. Press <b>↺</b> when done.' }
    ] },
    { title: 'Magnetic variation changes', steps: [
      { t: ['.anglebar', '.readouts'], h: 'Magnetic variation', p: '<b>True north</b> is the direction to the geographic North Pole, the top of the earth’s spin axis; it is what maps and charts use for their grid. <b>Magnetic north</b> is the direction a compass needle points, toward the earth’s magnetic north pole. The two poles are in different places, and the magnetic pole slowly moves.</p><p>Magnetic variation, sometimes called <b>MAGVAR</b>, is the angle between true north and magnetic north, and it changes slowly over the years. TACAN azimuth is measured in degrees clockwise from magnetic north, so when the variation changes, the facility azimuth has to be realigned to match (aka a MAGVAR change).', reset: true },
      { t: ['#crsAuto', '.ind'], zone: [{ at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }], h: 'Turn course AUTO off', p: 'Press <b>AUTO</b> under the aircraft indicator so it is switched off (no longer navy). The course now stays at <b>270</b>, the bearing to the TACAN from the 090° radial, the way a pilot would set it. With the facility correctly aligned, the deviation bar is centered.' },
      { t: ['ctl:align', '.ind', '.readouts'], zone: [{ at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }, { at: '#rdErr' }], h: 'A facility left on the old variation', p: 'Shift-click <b>▼</b> on <b>Azimuth Alignment</b> once, to <b>−5.0°</b>. This stands in for a facility still aligned to the old variation, 5° away from today’s magnetic north. The <b>Bearing error</b> now reads <b>−5.0°</b>, the bearing pointer sits 5° off the nose, and the deviation bar moves off center by one dot (half scale): the pilot would now be flying a course 5° off.' },
      { t: ['#crsAuto', '.anglebar', '.readouts'], zone: [{ at: '#rdErr' }], h: 'The same error all the way around', p: 'Press <b>AUTO</b> to switch course AUTO back on, so the course follows the aircraft around. Then move the aircraft to a few radials, for example <b>180°</b> and <b>031°</b>, and watch the <b>Bearing measurement</b> tile. The bearing error stays <b>−5.0°</b> everywhere: the whole azimuth is rotated. Both the <b>15 Hz phase (coarse)</b> and the <b>135 Hz phase (fine)</b> moved by the same 5°, so the receiver never picks the wrong 40° sector.' },
      { t: '.graph', zone: [crossover], h: 'On the graph', p: 'On the graph, the positive crossovers have moved 5° relative to the North Reference Burst (NRB) and the Auxiliary Reference Bursts (ARBs). The bursts themselves have not moved: they come from the transponder, and the alignment rotates the azimuth relative to them.' },
      { t: ['ctl:align', '.readouts'], zone: [{ at: '#rdErr' }], h: 'Realign the azimuth', p: 'Press <b>▲</b> on <b>Azimuth Alignment</b> back to <b>0.0°</b> (or press <b>↺</b>). The bearing error returns to <b>0.0°</b> on every radial. On real equipment, rotating (aligning) the azimuth is the one antenna adjustment available, and it is used for initial commissioning and for magnetic variation changes (aka MAGVAR changes).</p><p>That was the last of the en route and terminal sims. The Instrument Landing System (ILS) sims start with the <a href="../localizer/">Localizer Simulation</a>.' }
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
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.TacanSim) window.TacanSim.resetAll(); });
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
  sel.addEventListener('change', function () { cur = +sel.value; step = 0; show(); });
  el('lessonBack').addEventListener('click', function () { if (step > 0) { step--; show(); if (step === 0) el('lessonNext').focus(); } });   // Back switches off at the first step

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
    function closeCard() {
      var a = document.activeElement, back = card.isConnected && (card.contains(a) || a === document.body);
      card.remove(); document.removeEventListener('keydown', onKey, true);
      if (back) (panel.hidden ? btn : el('lessonNext')).focus();   // closing the card would drop the focus
    }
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
