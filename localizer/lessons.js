/* Guided lessons for the Localizer Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // Boxes for the zone lists below. The capture point lines are only drawn for the dual frequency array.
  function cp(box, label) {
    return function () { return document.querySelector('input[name="array"][value="df"]').checked ? { at: '#patternCanvas', box: box, label: label } : null; };
  }

  // target: CSS selector, or "ctl:<key>" for a transmitter control row
  // Order follows transmitter optimization priority: powers, modulations, then phasing.
  var LESSONS = [
    { title: 'Reading the PIR', sf: true, steps: [
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'The DDM display', p: 'The PIR (Portable ILS Receiver) can read DDM, SDM, 90 Hz only, 150 Hz only, and RF level. The large number is set to DDM, Difference in Depth of Modulation, as the primary function, and the <b>FCTN</b> key steps through the others. It is a unitless index, not a percent. <b>+ with 150</b> means 150 Hz predominates; <b>− with 90</b> means 90 Hz predominates. On centerline it reads 0.000, but not always in the real world: at its finer 0.0001 resolution one tone almost always predominates, however slightly. We record DDM to 3 places past the decimal.</p><p><b>Full screen</b> shows every part at once.' },
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.' },
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Edge of Course reading', p: 'The PIR now reads <b>−0.155/90</b>. 0.155 DDM is the Edge of Course: the 90 Hz and 150 Hz depths differ by 15.5 percentage points.' },
      { t: ['#pirFctn', '.lcd'], zone: [{ at: '#pirLcd', box: [17, 18, 15, 64], label: 'FREQ', dark: true }], h: 'Tone depths and SDM', p: 'Press <b>FCTN</b> to step through the PIR functions. <b>MOD</b> with 90 in the FREQ window reads about <b>27.75%</b>, and with 150 about <b>12.25%</b>. Their sum, <b>SDM</b>, is still <b>40%</b>: changing the modulation balance or DDM at the transmitters does not change the total modulation between the two tones, known as SDM or Sum of Depth of Modulation. <b>LVL</b> is the RF level. Keep pressing FCTN until the display reads <b>DDM</b> again.' },
      { t: '.cdi', zone: [{ at: '#cdiCanvas', box: [22, 45, 56, 10], label: 'Scale', dark: true }, { at: '#cwVal' }], h: 'The CDI', p: 'The CDI (Course Deviation Indicator) needle is at full scale (the fifth dot, 150 µA). It always points toward the course from the pilot’s perspective: here, on the 90 Hz side, it deflects right, telling the pilot to fly right to get back on centerline. At the bottom is the course width. Each facility has a <b>Commissioned Width</b> that the localizer should be set to by way of SBO power (Sideband Amplitude); <b>Actual Width</b> below it shows the width with the current settings.' },
      { t: '.anglebar', h: 'Try the other side', p: 'Step to <b>2.5° on the 150 Hz side</b>. The PIR reads <b>+0.155/150</b> and the needle swings the other way.' }
    ] },
    { title: 'Powers: RF Level and Sideband Amplitude', sf: true, steps: [
      { t: '#cwVal', h: 'Nominal width', p: '<b>Actual Width</b> reads <b>5.00°</b>, matching the Commissioned Width: the angle between the two points where DDM reaches 0.155. Localizer course width is tailored: it is set by the runway length (the distance from the localizer to the threshold) and established by flight inspection.', reset: true },
      { t: 'ctl:csbPwr', zone: [{ at: '#mv-rf' }], h: 'RF Level (CSB power)', p: 'First press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>. Now lower <b>RF Level</b> a few steps and press <b>FCTN</b> until the PIR shows <b>LVL</b>. The RF level drops, but SBO tracks CSB, so the CDI needle and course width hold. Watch <b>Course RF Level</b> in the Monitor. It reads detected voltage, not power: it reaches <b>PRE LOW at 92.5</b> (85% on the RF Level control) and <b>ALARM LOW at 90.0</b> (81%). When done, press <b>Reset all adjustments</b> above.', reset: true },
      { t: ['ctl:sboPwr', '#cwVal'], h: 'More SBO narrows the course', p: 'Press <b>▲</b> on Sideband Amplitude (shift-click steps ×10) to about 130%. Watch the <b>Actual Width</b> get narrower and the blue SBO lobes grow in the pattern.' },
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Off course DDM rises', p: 'Move to 2.5° Edge of Course on either side. DDM is now above 0.155, because more SBO means more DDM for the same angle. Less SBO does the opposite and widens the course. Press <b>↺</b> on Sideband Amplitude when done.' }
    ] },
    { title: 'Modulations: SDM and modulation balance', sf: true, steps: [
      { t: 'ctl:sdm', zone: [{ at: '#mv-sdm' }], h: 'SDM', p: 'SDM is always set to 40% on the Localizer. Raise it to 44%: the scope trace grows and the Monitor shows <b>Course SDM ALARM HIGH</b>, but DDM at the Edge of Course stays 0.155. SDM does not move the course. Press <b>↺</b>.', reset: true },
      { t: '.scope', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'The balanced CSB', p: 'With <b>Test Input: Course CSB</b>, the scope shows the 90 Hz and 150 Hz tones together, with their mirror image. When the tones are balanced, the inner lobes just touch (kiss) on the center line.' },
      { t: 'ctl:ddm', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'Too much 150 Hz', p: 'Press <b>▲</b> on Modulation Balance 15 times, to +0.015 DDM. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes cross over: an <b>over-kissed</b> pattern.' },
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }, { at: '#mv-aln' }], h: 'The course has moved', p: 'At centerline the PIR now reads 0.015 DDM with 150: modulation balance shifts the whole course. In the Monitor tile (CAT I), Course Alignment shows ALARM HIGH; it passed PRE HIGH at 0.010 and went into alarm at 0.013. Course Width rises with it, because the width monitor looks at the 150 Hz side and also sees the alignment error. Always check alignment to see if that is the root cause.' },
      { t: 'ctl:ddm', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'Too much 90 Hz', p: 'Press <b>▼</b> until the value passes zero toward 90. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes pull apart and leave a gap: an <b>under-kissed</b> pattern. Press <b>↺</b> to return to nominal.' }
    ] },
    { title: 'Phasing: SBO phase', sf: true, steps: [
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.', reset: true },
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Note the DDM', p: 'Note the DDM reading on the PIR: <b>−0.155/90</b>. We will see in the next step how phasing also affects the width.' },
      { t: 'ctl:sboPhase', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Move the SBO phase', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). The PIR drops to about <b>0.134</b>: only the part of the SBO in phase with the CSB makes DDM. Now try <b>−30°</b>: it drops the same amount.' },
      { t: '#cwVal', zone: [{ at: '#cwVal' }, { at: '#mv-wid' }], h: 'Misphase widens the course', p: 'At ±30° the course width grows to about <b>5.80°</b> and the Monitor shows Course Width ALARM LOW. DDM at the Edge of Course is lower - as if SBO power was reduced, but in fact it is due to misphasing of the SBO. This is one reason SBO phasing optimization is important. It helps us reduce the amount of SBO required to achieve our desired width. With less power, there are fewer reflections off of buildings, hangars, and aircraft around the airport too. These reflections are also known as multipath, which causes a rough course centerline. Press <b>↺</b> to restore.' }
    ] },
    { title: 'Quadrature', sf: true, steps: [
      { t: '.quad', h: 'Put the SBO in quadrature', p: 'Check <b>Quadrature</b>. The SBO is now 90° from normal, so none of it adds to DDM.', reset: true },
      { t: ['.anglebar', '.vectors'], zone: [{ at: '#vectorCanvas', box: [6, 20, 36, 72], label: 'CSB and SBO' }, { at: '#vectorCanvas', box: [80, 41, 12.5, 16], label: 'DDM' }], h: 'DDM is the same everywhere', p: 'Step the observation point anywhere. The PIR stays at the CSB modulation balance (0.000). Of course, this is assuming that SBO is optimally phased with the CSB. Note this condition produces HMI or Hazardous Misleading Information. Now compare the <b>CSB and SBO phasors</b> before and after quadrature. Move to <b>2.5° (90 Hz side) · EoC</b> and uncheck <b>Quadrature</b>: the blue SBO 90 adds to the CSB 90, the SBO 150 subtracts from the CSB 150, and the 90 Hz resultant is larger. Check <b>Quadrature</b> again: the SBO phasors disappear and the 90 Hz and 150 Hz resultants are equal.' },
      { t: '.vectors', zone: [{ at: '#vectorCanvas', box: [6, 20, 36, 72], label: 'CSB and SBO' }], h: 'Why', p: 'Only the in-phase part of the SBO is drawn, so the SBO phasors shrink to nothing in quadrature. Uncheck Quadrature when done.' },
      { t: '.config', df: true, h: 'Quadrature in dual frequency', p: 'Now select <b>Dual frequency, 14/10 element array</b> at the top of the page. In dual frequency the clearance signal still produces DDM, so quadrature on the course alone does not read 0.000 everywhere. To check course phasing there, select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>; then select <b>CRS</b> and use Quadrature as above. Turn the CLR back on afterwards (or press <b>Reset all adjustments</b>).' }
    ] },
    { title: 'Capture effect (dual frequency)', steps: [
      { t: '.config', h: 'Select the dual frequency array', p: 'Choose <b>Dual frequency, 14/10 element array</b>. The course (CRS) lobes are narrower than in a single frequency system; the clearance (CLR) lobes in red and violet are wide, providing additional coverage and ensuring full scale deflection of the CDI. Dual frequency systems are used at congested airports where objects around the localizer could cause interfering reflections of the course signal. The dual frequency array addresses this by narrowing the course CSB, which is the main signal an aircraft receives on approach (because of the capture effect). The CLR fills in the off course areas. Because the CRS and CLR are 8 kHz apart, the CLR won\'t interfere with the CRS: only the stronger signal in the aircraft receiver provides needle deflection.', reset: true },
      { t: '.pattern', zone: [cp([33, 11, 7, 8], 'CP'), cp([60, 11, 7, 8], 'CP')], h: 'The capture point', p: 'The gold <b>CP</b> lines at ±8° mark where the two carriers are equal. Inside, the receiver is captured by the course; beyond, by the clearance.' },
      { t: '.vectors', zone: [{ at: '#vectorCanvas', box: [6, 20, 36, 72], label: 'CSB and SBO' }], h: 'Cross the capture point', p: 'Step out to <b>8°</b> and beyond. The phasors switch to the clearance colors, and the PIR settles near 0.300 DDM.' },
      { t: '#txSwitch', h: 'Adjust only the clearance', p: 'Select <b>CLR</b>, then lower its <b>Sideband Amplitude</b>. Clearance DDM beyond the CP drops, while the course near centerline barely changes.' }
    ] },
    { title: 'HMI, ident and the monitor', sf: true, steps: [
      { t: '#modSel', zone: [{ at: '#cdiCanvas', box: [25, 58, 26, 11], label: 'Flag', dark: true }], h: 'Maintenance modulation', p: 'Set <b>Modulation Type</b> to <b>RF Only</b>. The 90 Hz, 150 Hz and ident modulations are all turned off, leaving an unmodulated carrier. SDM drops to 0%, and the CDI shows a NAV flag because there is not enough SDM for the receiver. Try <b>90 Hz</b> and <b>150 Hz</b> too: with one tone, SDM drops to about 20% and the CDI flags again.', reset: true },
      { t: ['#modSel', '.pattern'], zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Hazardous Misleading Information', p: 'Set <b>Modulation Type</b> to <b>CSB Only</b>. The SBO is removed, but the CSB keeps both tones and the ident at 40% SDM. There is no flag, but every azimuth reads 0.000: the CDI shows on course wherever the aircraft is. Normally, to transmit HMI the Executive Monitor would need to be bypassed to prevent a transmitter shutdown. In this example, the red <b>HMI</b> warning pops up for your awareness, but nothing on the system will remind you of that fact in the real world. Signals like this should be minimized to the maximum extent possible.' },
      { t: '#identSel', h: 'Ident during maintenance', p: 'The ident is removed whenever maintenance could affect the radiated signal. Press <b>▶ Hear ident</b> to hear I-TST in Morse at 1020 Hz.' },
      { t: '#monTile', zone: [{ at: '#monTable', box: [69, 0, 31, 100], label: 'Status' }], h: 'The monitor', p: 'The system can monitor the on-air and standby transmitters, if equipped. Many systems also have two monitors for parallel monitoring. The monitor compares the signal with Category I, II or III tolerances, depending on how the facility was commissioned and flight inspected.</p><p>As a technician, adjusting monitor alarm limits appropriately is important for ensuring timely shutdowns in the event of equipment malfunctions. Set <b>Modulation Type</b> back to <b>Normal</b> when done.' }
    ] },
    { title: 'Derived centerline', sf: true, steps: [
      { t: '.nullctl', h: 'A course that is off centerline', p: 'Flight inspection announces the average course alignment in microamps, and ground personnel derive the reference that puts the course on runway centerline. For derivation, 0.001 DDM equals 1 µA. To create an alignment error, press <b>▶</b> on <b>Shift RF Null</b> until it reads <b>13 in 90 side</b>. The whole course moves toward the 90 Hz side: right on the pattern, which is the approaching aircraft\'s left.', reset: true },
      { t: '.lcd', zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Read centerline', p: 'With the observation point on centerline, the PIR reads about <b>0.002/150</b>: runway centerline is now on the 150 Hz side of the radiated course. Flight inspection would announce this as an alignment of about <b>2 µA left</b>.' },
      { t: 'ctl:ddm', h: 'Note the feedline reading', p: 'In this sim, <b>Modulation Balance</b> stands in for the carrier feedline DDM (the PIR on the carrier thru-line, or the BITE mod balance). Note its reading: <b>0.000</b>.' },
      { t: ['ctl:ddm', '.lcd'], zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Derive the new alignment', p: 'A course found left needs more 90 Hz. Press <b>▼</b> on Modulation Balance twice, to <b>0.002/90</b>: a shift of 0.002 toward 90 from the reading you noted. The PIR on centerline now reads <b>0.000</b>, and the CDI needle centers.' },
      { t: '#monTile', zone: [{ at: '#mv-aln' }], h: 'Record the reference', p: 'This feedline value is the derived centerline: the new normal course alignment reference. Document it on the Localizer Flight Inspection Data Worksheet, and set the course shift alarms symmetrically around it. A course announced right works the same way with 150 Hz. Announcements of 3 µA or less do not require an adjustment during a monitor flight inspection. A new reference is derived when facility history shows a trend off centerline, and is required beyond ±3 µA. Alignment derivation does not apply to the clearance transmitter. Press <b>Reset all adjustments</b> when done.</p><p>Deeper dive: <a href="../localizer-pattern/">RF Pattern Development</a>, then <a href="../localizer-space-modulation/">Space Modulation</a>. Next ILS sim: <a href="../glideslope/">Glide Slope</a>.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var panel = el('lessonPanel'), sel = el('lessonSel'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hl = null, hls = [];

  LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });

  function target(t) {
    if (t.indexOf('ctl:') === 0) { var v = el('val-' + t.slice(4)); return v && v.closest('.ctl'); }
    var n = document.querySelector(t);
    if (n && (n.tagName === 'SELECT' || n.tagName === 'TD')) n = n.closest('.sel, tr') || n;
    return n;
  }
  function clearHl() { if (window.ZoneBox) ZoneBox.clear(); hls.forEach(function (n) { n.classList.remove('lesson-hl'); }); hls = []; hl = null; }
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
    var needSf = step === 0 && L.sf && document.querySelector('input[name="array"][value="df"]').checked;
    if (step === 0 && L.sf) html += '<p class="do">This lesson uses the <b>Single frequency</b> array.' + (needSf ? ' Select it at the top of the page.' : '') + '</p>';
    // Setup buttons come before the step text: Reset also returns the observation point to centerline
    if (needSf || s.reset) html += '<p>' + (needSf ? '<button type="button" id="lessonSf">Use single frequency</button> ' : '') +
      (s.reset ? '<button type="button" id="lessonReset">Reset all adjustments</button>' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    var needDf = s.df && !document.querySelector('input[name="array"][value="df"]').checked;
    if (needDf) html += '<p><button type="button" id="lessonDf">Use dual frequency</button></p>';
    body.innerHTML = html; body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.LocalizerSim) window.LocalizerSim.resetAll(); });
    if (needDf) el('lessonDf').addEventListener('click', function () { document.querySelector('input[name="array"][value="df"]').click(); show(); el('lessonNext').focus(); });
    if (needSf) el('lessonSf').addEventListener('click', function () { document.querySelector('input[name="array"][value="sf"]').click(); show(); el('lessonNext').focus(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    // t may be one target or a list; ZoneBox.reveal scrolls to all of them, the first one before the rest
    hls = [].concat(s.t).map(target).filter(Boolean); hl = hls[0] || null;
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
  // Confetti when a lesson is completed (no libraries; a calm message instead for reduced motion)
  function celebrate(title) {
    // Square "Lesson complete" card with a trophy; stays up until the student closes it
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
    else if (cur < LESSONS.length - 1) { cur++; step = 0; sel.value = cur; }
    else { open(false); return; }
    show();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('.lesson-done')) open(false); });
  window.addEventListener('resize', place);
})();
