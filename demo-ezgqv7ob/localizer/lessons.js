/* Guided lessons for the Localizer Simulation.
 * LMS build: lessons live in a persistent left navigation pane (#courseNav), one step at a time. Each step points at (highlights) one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset to nominal" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // target: CSS selector, or "ctl:<key>" for a transmitter control row
  // Order follows transmitter optimization priority: powers, modulations, then phasing.
  var LESSONS = [
    { title: 'Introduction: using this simulation', noref: true, steps: [
      { t: '.prog', h: 'Welcome', p: 'This course pairs a live localizer simulation with short guided lessons. Each lesson walks you through the sim one step at a time: read the step here, make the adjustment it describes, and watch the <b>highlighted</b> part of the page. Use <b>Next ▶</b> and <b>◀ Back</b> below, or pick any lesson in the list. Finishing the last step of a lesson marks it complete with a ✓, and your progress is saved to the course, so you can leave and come back. The course is complete when every lesson is finished.' },
      { t: '#fullscreenBtn', h: 'Use full screen', p: 'Press <b>Full screen</b> (top right of the sim) to give it the whole screen; press it again or press <b>Esc</b> to exit. If you need more room for the sim itself, <b>Hide lessons</b> folds this pane into a narrow strip of lesson numbers; press <b>⟩⟩</b> or any number to bring it back.' },
      { t: '.controls', h: 'Transmitter adjustments', p: 'The controls are equipment agnostic: each one is relative to nominal, not a setting on a particular transmitter. Press <b>▲</b> or <b>▼</b> to step a value, hold it to keep stepping, or shift-click to step ×10. A value turns <b>orange</b> when it has been moved from nominal, <b>↺</b> returns that one setting to nominal, and <b>Reset all adjustments</b> at the top returns everything (including the observation point) to normal.' },
      { t: '.anglebar', h: 'The observation point', p: 'The readouts on the right show what a receiver sees at the observation point. Move it with <b>◀ ▶</b>, by dragging the point on the pattern, or with the <b>← →</b> arrow keys. Click the azimuth box to return to centerline.' },
      { t: '.hdrbtns', h: 'Keyboard and accessibility', p: 'Everything works from the keyboard: <b>Tab</b> moves between controls, <b>Enter</b> or <b>Space</b> presses the focused button, <b>Shift+Enter</b> steps ×10, <b>← →</b> move the observation point, and <b>Esc</b> exits full screen or closes a message. Underlined terms show a definition when you hover over them or tab to them; <b>Tooltips: On/Off</b> turns them off once you know them. Key readouts are announced to screen readers, and animations calm down if your computer is set to reduce motion.' },
      { t: '.lesson-body', h: 'Ready', p: 'That is all you need. Press <b>Finish lesson ▶</b> to complete this introduction and start <b>Reading the PIR</b>.' }
    ] },
    { title: 'Reading the PIR', sf: true, steps: [
      { t: '.lcd', h: 'The DDM display', p: 'The PIR can read DDM, SDM, 90 Hz only, 150 Hz only, and RF level. The large number is set to DDM, Difference in Depth of Modulation, as the primary function, and the <b>FCTN</b> key steps through the others. It is a unitless index, not a percent. <b>+ with 150</b> means 150 Hz predominates; <b>− with 90</b> means 90 Hz predominates. On centerline it reads 0.000, but not always in the real world: at its finer 0.0001 resolution one tone almost always predominates, however slightly. We record DDM to 3 places past the decimal.' },
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.' },
      { t: '.lcd', h: 'Edge of Course reading', p: 'The PIR now reads <b>−0.155/90</b>. 0.155 DDM is the Edge of Course: the 90 Hz and 150 Hz depths differ by 15.5 percentage points.' },
      { t: ['#pirFctn', '.lcd'], h: 'Tone depths and SDM', p: 'Press <b>FCTN</b> to step through the PIR functions. <b>MOD</b> with 90 in the FREQ window reads about <b>27.75%</b>, and with 150 about <b>12.25%</b>. Their sum, <b>SDM</b>, is still <b>40%</b>: changing the modulation balance or DDM at the transmitters does not change the total modulation between the two tones, known as SDM or Sum of Depth of Modulation. <b>LVL</b> is the RF level. Keep pressing FCTN until the display reads <b>DDM</b> again.' },
      { t: '.cdi', h: 'The CDI', p: 'The needle is at full scale (the fifth dot, 150 µA). It always points toward the course from the pilot’s perspective: here, on the 90 Hz side, it deflects right, telling the pilot to fly right to get back on centerline. At the bottom is the course width. Each facility has a <b>Commissioned Width</b> that the localizer should be set to by way of SBO power (Sideband Amplitude); <b>Actual Width</b> below it shows the width with the current settings.' },
      { t: '.anglebar', h: 'Try the other side', p: 'Step to <b>2.5° on the 150 Hz side</b>. The PIR reads <b>+0.155/150</b> and the needle swings the other way.' }
    ] },
    { title: 'Powers: RF Level and Sideband Amplitude', sf: true, steps: [
      { t: '#cwVal', h: 'Nominal width', p: '<b>Actual Width</b> reads <b>5.00°</b>, matching the Commissioned Width: the angle between the two points where DDM reaches 0.155. Localizer course width is tailored: it is set by the runway length (the distance from the localizer to the threshold) and established by flight inspection.', reset: true },
      { t: 'ctl:csbPwr', h: 'RF Level (CSB power)', p: 'First press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>. Now lower <b>RF Level</b> a few steps and press <b>FCTN</b> until the PIR shows <b>LVL</b>. The RF level drops, but SBO tracks CSB, so the CDI needle and course width hold. Watch <b>Course RF Level</b> in the Monitor. It reads detected voltage, not power: it reaches <b>PRE LOW at 92.5</b> (85% on the RF Level control) and <b>ALARM LOW at 90.0</b> (81%). When done, press <b>Reset all adjustments</b> above.', reset: true },
      { t: ['ctl:sboPwr', '#cwVal'], h: 'More SBO narrows the course', p: 'Press <b>▲</b> on Sideband Amplitude (shift-click steps ×10) to about 130%. Watch the <b>Actual Width</b> get narrower and the blue SBO lobes grow in the pattern.' },
      { t: '.lcd', h: 'Off course DDM rises', p: 'Move to 2.5° Edge of Course on either side. DDM is now above 0.155, because more SBO means more DDM for the same angle. Less SBO does the opposite and widens the course. Press <b>↺</b> on Sideband Amplitude when done.' }
    ] },
    { title: 'Modulations: SDM and modulation balance', sf: true, steps: [
      { t: 'ctl:sdm', h: 'SDM', p: 'SDM is always set to 40% on the Localizer. Raise it to 44%: the scope trace grows and the Monitor shows <b>Course SDM ALARM HIGH</b>, but DDM at the Edge of Course stays 0.155. SDM does not move the course. Press <b>↺</b>.', reset: true },
      { t: '.scope', h: 'The balanced CSB', p: 'With <b>Test Input: Course CSB</b>, the scope shows the 90 Hz and 150 Hz tones together, with their mirror image. When the tones are balanced, the inner lobes just touch (kiss) on the center line.' },
      { t: 'ctl:ddm', h: 'Too much 150 Hz', p: 'Press <b>▲</b> on Modulation Balance 15 times, to +0.015 DDM. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes cross over: an <b>over-kissed</b> pattern.' },
      { t: '.lcd', h: 'The course has moved', p: 'At centerline the PIR now reads 0.015 DDM with 150: modulation balance shifts the whole course. In the Monitor tile (CAT I), Course Alignment shows ALARM HIGH; it passed PRE HIGH at 0.010 and went into alarm at 0.013. Course Width rises with it, because the width monitor looks at the 150 Hz side and also sees the alignment error. Always check alignment to see if that is the root cause.' },
      { t: 'ctl:ddm', h: 'Too much 90 Hz', p: 'Press <b>▼</b> until the value passes zero toward 90. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes pull apart and leave a gap: an <b>under-kissed</b> pattern. Press <b>↺</b> to return to nominal.' }
    ] },
    { title: 'Phasing: SBO phase', sf: true, steps: [
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.', reset: true },
      { t: '.lcd', h: 'Note the DDM', p: 'Note the DDM reading on the PIR: <b>−0.155/90</b>. We will see in the next step how phasing also affects the width.' },
      { t: 'ctl:sboPhase', h: 'Move the SBO phase', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). The PIR drops to about <b>0.134</b>: only the part of the SBO in phase with the CSB makes DDM. Now try <b>−30°</b>: it drops the same amount.' },
      { t: '#cwVal', h: 'Misphase widens the course', p: 'At ±30° the course width grows to about <b>5.80°</b> and the Monitor shows Course Width ALARM LOW. DDM at the Edge of Course is lower - as if SBO power was reduced, but in fact it is due to misphasing of the SBO. This is one reason SBO phasing optimization is important. It helps us reduce the amount of SBO required to achieve our desired width. With less power, there are less reflections off of buildings, hangars, and aircraft around the airport too. These reflections are also known as multipath, which causes a rough course centerline. Press <b>↺</b> to restore.' }
    ] },
    { title: 'Quadrature', sf: true, steps: [
      { t: '.quad', h: 'Put the SBO in quadrature', p: 'Check <b>Quadrature</b>. The SBO is now 90° from the CSB, so none of it adds to DDM.', reset: true },
      { t: ['.anglebar', '.vectors'], h: 'DDM is the same everywhere', p: 'Step the observation point anywhere. The PIR stays at the CSB modulation balance (0.000). Of course, this is assuming that SBO is optimally phased with the CSB. Note this condition produces HMI or Hazardous Misleading Information. Now compare the <b>CSB and SBO phasors</b> before and after quadrature. Move to <b>2.5° (90 Hz side) · EoC</b> and uncheck <b>Quadrature</b>: the blue SBO 90 adds to the CSB 90, the SBO 150 subtracts from the CSB 150, and the 90 Hz resultant is larger. Check <b>Quadrature</b> again: the SBO phasors disappear and the 90 Hz and 150 Hz resultants are equal.' },
      { t: '.vectors', h: 'Why', p: 'Only the in-phase part of the SBO is drawn, so the SBO phasors shrink to nothing in quadrature. Uncheck Quadrature when done.' },
      { t: '.config', df: true, h: 'Quadrature in dual frequency', p: 'Now select <b>Dual frequency, 14/10 element array</b> at the top of the page. In dual frequency the clearance signal still produces DDM, so quadrature on the course alone does not read 0.000 everywhere. To check course phasing there, select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>; then select <b>CRS</b> and use Quadrature as above. Turn the CLR back on afterwards (or press <b>Reset all adjustments</b>).' }
    ] },
    { title: 'Capture effect (dual frequency)', steps: [
      { t: '.config', h: 'Select the dual frequency array', p: 'Choose <b>Dual frequency, 14/10 element array</b>. The course (CRS) lobes are narrower than in a single frequency system; the clearance (CLR) lobes in red and violet are wide, providing additional coverage and ensuring full scale deflection of the CDI. Dual frequency systems are used at congested airports where objects around the localizer could cause interfering reflections of the course signal. The dual frequency array addresses this by narrowing the course CSB, which is the main signal an aircraft receives on approach (because of the capture effect). The CLR fills in the off course areas. Because the CRS and CLR are 8 kHz apart, the CLR won\'t interfere with the CRS: only the stronger signal in the aircraft receiver provides needle deflection.', reset: true },
      { t: '.pattern', h: 'The capture point', p: 'The gold <b>CP</b> lines at ±8° mark where the two carriers are equal. Inside, the receiver is captured by the course; beyond, by the clearance.' },
      { t: '.vectors', h: 'Cross the capture point', p: 'Step out to <b>8°</b> and beyond. The phasors switch to the clearance colors, and the PIR settles near 0.300 DDM.' },
      { t: '#txSwitch', h: 'Adjust only the clearance', p: 'Select <b>CLR</b>, then lower its <b>Sideband Amplitude</b>. Clearance DDM beyond the CP drops, while the course near centerline barely changes.' }
    ] },
    { title: 'HMI, ident and the monitor', sf: true, steps: [
      { t: '#modSel', h: 'Maintenance modulation', p: 'Set <b>Modulation Type</b> to <b>RF Only</b>. The 90 Hz, 150 Hz and ident modulations are all turned off, leaving an unmodulated carrier. SDM drops to 0%, and the CDI shows a NAV flag because there is not enough SDM for the receiver. Try <b>90 Hz</b> and <b>150 Hz</b> too: with one tone, SDM drops to about 20% and the CDI flags again.', reset: true },
      { t: ['#modSel', '.pattern'], h: 'Hazardous Misleading Information', p: 'Set <b>Modulation Type</b> to <b>CSB Only</b>. The SBO is removed, but the CSB keeps both tones and the ident at 40% SDM. There is no flag, but every azimuth reads 0.000: the CDI shows on course wherever the aircraft is. Normally, to transmit HMI the Executive Monitor would need to be bypassed to prevent a transmitter shutdown. In this example, the red <b>HMI</b> warning pops up for your awareness, but nothing on the system will remind you of that fact in the real world. Signals like this should be minimized to the maximum extent possible.' },
      { t: '#identSel', h: 'Ident during maintenance', p: 'The ident is removed whenever maintenance could affect the radiated signal. Press <b>▶ Hear ident</b> to hear I-TST in Morse at 1020 Hz.' },
      { t: '#monTile', h: 'The monitor', p: 'The system can monitor the on-air and standby transmitters, if equipped. Many systems also have two monitors for parallel monitoring. The monitor compares the signal with Category I, II or III tolerances, depending on how the facility was commissioned and flight inspected.</p><p>As a technician, adjusting monitor alarm limits appropriately is important for ensuring timely shutdowns in the event of equipment malfunctions. Set <b>Modulation Type</b> back to <b>Normal</b> when done.' }
    ] },
    { title: 'Derived centerline', sf: true, steps: [
      { t: '.nullctl', h: 'A course that is off centerline', p: 'Flight inspection announces the average course alignment in microamps, and ground personnel derive the reference that puts the course on runway centerline (JO 6750.49, paragraph 5-15). For derivation, 0.001 DDM equals 1 µA. To create an alignment error, press <b>▶</b> on <b>Shift RF Null</b> until it reads <b>13 in 90 side</b>. The whole course moves toward the 90 Hz side: right on the pattern, which is the approaching aircraft\'s left.', reset: true },
      { t: '.lcd', h: 'Read centerline', p: 'With the observation point on centerline, the PIR reads about <b>0.002/150</b>: runway centerline is now on the 150 Hz side of the radiated course. Flight inspection would announce this as an alignment of about <b>2 µA left</b>.' },
      { t: 'ctl:ddm', h: 'Note the feedline reading', p: 'In this sim, <b>Modulation Balance</b> stands in for the carrier feedline DDM (the PIR on the carrier thru-line, or the BITE mod balance). Note its reading: <b>0.000</b>.' },
      { t: ['ctl:ddm', '.lcd'], h: 'Derive the new alignment', p: 'A course found left needs more 90 Hz (Example one in 5-15). Press <b>▼</b> on Modulation Balance twice, to <b>0.002/90</b>: a shift of 0.002 toward 90 from the reading you noted. The PIR on centerline now reads <b>0.000</b>, and the CDI needle centers.' },
      { t: '#monTile', h: 'Record the reference', p: 'This feedline value is the derived centerline: the new normal course alignment reference. Document it on the Localizer Flight Inspection Data Worksheet, and set the course shift alarms symmetrically around it. A course announced right works the same way with 150 Hz (Example two). Announcements of 3 µA or less do not require an adjustment during a monitor flight inspection. A new reference is derived when facility history shows a trend off centerline, and is required beyond ±3 µA. Alignment derivation does not apply to the clearance transmitter. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Putting it all together: troubleshooting', sf: true, steps: [
      { t: '#troubleBtn', h: 'A hidden fault', p: 'Now use everything from the earlier lessons. Press <b>Troubleshoot</b>. The sim resets and hides one random fault in the transmitter or antenna system. The controls still show their settings, not the fault, so you have to find it from the readings. A Troubleshoot panel opens at the bottom right; keep this lesson open beside it.' },
      { t: ['.anglebar', '.lcd'], h: 'Start with a ground check', p: 'Read the PIR on <b>centerline</b> and at <b>2.5° Edge of Course</b> on both sides. Nominal is <b>0.000</b> on centerline and <b>0.155</b> at each Edge of Course. Press <b>FCTN</b> to check SDM and RF level too.' },
      { t: ['#monTile', '.scope'], h: 'Read the clues', p: '<b>Centerline off</b>: modulation balance or a shifted RF null; the oscilloscope tells them apart (balanced lobes just kiss). <b>Width off</b> with normal RF level and SDM: sideband power or SBO phase; a quadrature check points to phasing. <b>SDM off</b>: SDM. <b>RF level off</b> while DDM holds: RF level. The Monitor shows which parameters are out of tolerance.' },
      { t: '#troublePanel', h: 'Fix it and check', p: 'Correct the fault with the controls, then press <b>Check my fix</b>. <b>Reveal</b> shows the answer, and <b>New fault</b> gives you another. Try a few. On a real facility, find and correct the root cause rather than adjusting around it, and consult 2nd level support if you are unsure. Close the Troubleshoot panel with <b>✕</b> when you are done; that removes the fault and resets the sim.' }
    ] },
    { title: 'Summary', noref: true, steps: [
      { t: '.prog', h: 'What you covered', p: 'You read the PIR and CDI, set course width with RF Level and Sideband Amplitude, balanced SDM and modulation, optimized SBO phase and checked it in quadrature, saw the capture effect of a dual frequency system, covered HMI, ident and the monitor, derived a new centerline, and put it all together troubleshooting a hidden fault. Every lesson with a ✓ is saved to the course.' },
      { t: ['#fullscreenBtn', '.hdrbtns'], h: 'Using the sim on your own', p: 'The sim stays open for practice. <b>Full screen</b> gives it the whole screen (<b>Esc</b> exits), and <b>Hide lessons</b> gives it more width. From the keyboard: <b>Tab</b> between controls, <b>Enter</b> or <b>Space</b> to press, <b>Shift+Enter</b> for ×10 steps, <b>← →</b> to move the observation point, <b>Esc</b> to exit full screen. Turn <b>Tooltips</b> back on any time for definitions, and use <b>Reset all adjustments</b> to start fresh.' },
      { t: '.lesson-body', h: 'Course complete', p: 'Press <b>Finish ✓</b> to complete the summary. When every lesson shows a ✓, the course is marked complete. You can come back to any lesson from the list at any time.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var shell = el('shell'), list = el('lessonList'), rail = el('railList'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hls = [];
  var done = LESSONS.map(function () { return false; });
  var CHECK = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1A7F37"/><path d="M6.8 12.4l3.3 3.3 7-7.2" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function target(t) {
    if (t.indexOf('ctl:') === 0) { var v = el('val-' + t.slice(4)); return v && v.closest('.ctl'); }
    var n = document.querySelector(t);
    if (n && (n.tagName === 'SELECT' || n.tagName === 'TD')) n = n.closest('.sel, tr') || n;
    return n;
  }
  function clearHl() { hls.forEach(function (n) { n.classList.remove('lesson-hl'); }); hls = []; }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function bullet(i) {
    if (done[i]) return '<span class="nb done" aria-hidden="true">' + CHECK + '</span>';
    return '<span class="nb' + (i === cur ? ' current' : '') + '" aria-hidden="true">' + (i + 1) + '</span>';
  }

  // ---- Lesson list, progress bar and collapsed rail ----
  function renderNav() {
    var n = done.filter(Boolean).length, total = LESSONS.length;
    list.innerHTML = LESSONS.map(function (l, i) {
      var st = i === cur ? 'In progress · step ' + (step + 1) + ' of ' + l.steps.length : (done[i] ? 'Complete' : l.steps.length + ' steps');
      if (i === cur && done[i]) st = 'Complete · reviewing step ' + (step + 1) + ' of ' + l.steps.length;
      return '<li class="' + (i === cur ? 'current' : '') + (done[i] ? ' done' : '') + '"><button type="button" data-i="' + i + '"' +
        (i === cur ? ' aria-current="step"' : '') + '>' + bullet(i) + '<span class="lt">' + esc(l.title) + '</span><span class="ls">' + st +
        '</span><span class="sr">' + (done[i] ? ' (complete)' : '') + '</span></button></li>';
    }).join('');
    rail.innerHTML = LESSONS.map(function (l, i) {
      return '<button type="button" data-i="' + i + '" class="railbtn' + (i === cur ? ' current' : '') + '" title="' + esc(l.title) + '" aria-label="Lesson ' + (i + 1) + ': ' + esc(l.title) + (done[i] ? ' (complete)' : '') + '">' + bullet(i) + '</button>';
    }).join('');
    el('progText').textContent = n === total ? 'All ' + total + ' lessons complete' : n + ' of ' + total + ' lessons complete';
    el('progText').classList.toggle('done', n === total);
    el('progBar').style.width = Math.round(100 * n / total) + '%';
    el('progBar').parentNode.setAttribute('aria-valuenow', String(n)); el('progBar').parentNode.setAttribute('aria-valuemax', String(total));
    el('railProg').textContent = n + '/' + total;
  }
  function pick(e) {
    var b = e.target.closest('button[data-i]'); if (!b) return;
    cur = +b.getAttribute('data-i'); step = 0; show();
    if (shell.classList.contains('collapsed')) setOpen(true);
  }
  list.addEventListener('click', pick); rail.addEventListener('click', pick);

  // ---- Current step card ----
  function show() {
    var L = LESSONS[cur], s = L.steps[step];
    clearHl();
    var html = '';
    if (step === 0 && !L.noref) html += '<p class="ref">' + REF + '</p>';
    var needSf = step === 0 && L.sf && document.querySelector('input[name="array"][value="df"]').checked;
    if (step === 0 && L.sf) html += '<p class="do">This lesson uses the <b>Single frequency</b> array.' + (needSf ? ' Select it at the top of the page.' : '') + '</p>';
    if (needSf || s.reset) html += '<p>' + (needSf ? '<button type="button" id="lessonSf">Use single frequency</button> ' : '') +
      (s.reset ? '<button type="button" id="lessonReset">Reset all adjustments</button>' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    var needDf = s.df && !document.querySelector('input[name="array"][value="df"]').checked;
    if (needDf) html += '<p><button type="button" id="lessonDf">Use dual frequency</button></p>';
    body.innerHTML = html;
    body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.LocalizerSim) window.LocalizerSim.resetAll(); });
    if (needDf) el('lessonDf').addEventListener('click', function () { document.querySelector('input[name="array"][value="df"]').click(); show(); });
    if (needSf) el('lessonSf').addEventListener('click', function () { document.querySelector('input[name="array"][value="sf"]').click(); show(); });
    el('lessonMeta').textContent = 'Lesson ' + (cur + 1) + ' · Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonDots').innerHTML = L.steps.map(function (_, j) { return '<i class="' + (j < step ? 'past' : (j === step ? 'on' : '')) + '"></i>'; }).join('');
    el('lessonBack').disabled = step === 0 && cur === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Finish lesson ▶' : 'Finish ✓') : 'Next ▶';
    hls = [].concat(s.t).map(target).filter(Boolean);
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    var hl = hls[0], box = document.querySelector('.content');
    if (hl && box) {
      var r = hl.getBoundingClientRect(), b = box.getBoundingClientRect();
      if (r.top < b.top || r.bottom > b.bottom) hl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
    renderNav();
  }

  // ---- Show / hide the pane (collapses to a numbered rail) ----
  function setOpen(o) {
    shell.classList.toggle('collapsed', !o);
    btn.setAttribute('aria-expanded', String(o));
    btn.textContent = o ? 'Hide lessons' : 'Guided lessons';
    window.dispatchEvent(new Event('resize'));   // re-fit the sim to the new width
  }
  btn.addEventListener('click', function () { setOpen(shell.classList.contains('collapsed')); });
  el('navCollapse').addEventListener('click', function () { setOpen(false); btn.focus(); });
  el('navExpand').addEventListener('click', function () { setOpen(true); });

  el('lessonBack').addEventListener('click', function () {
    if (step > 0) step--;
    else if (cur > 0) { cur--; step = LESSONS[cur].steps.length - 1; }
    show();
  });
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
    function closeCard() { card.remove(); document.removeEventListener('keydown', onKey); }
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
  function complete(i) {
    var first = !done[i];
    done[i] = true;
    if (first) window.dispatchEvent(new CustomEvent('lessoncomplete', { detail: { index: i, title: LESSONS[i].title } }));
  }
  el('lessonNext').addEventListener('click', function () {
    var L = LESSONS[cur];
    if (step < L.steps.length - 1) { step++; show(); return; }
    complete(cur); celebrate(L.title);
    var next = -1;   // next unfinished lesson after this one, then from the top
    for (var k = 1; k <= LESSONS.length; k++) { var j = (cur + k) % LESSONS.length; if (!done[j]) { next = j; break; } }
    if (next >= 0) { cur = next; step = 0; }
    show();
  });

  // Used by scorm.js to restore saved progress
  window.LessonNav = {
    count: LESSONS.length,
    titles: LESSONS.map(function (l) { return l.title; }),
    restore: function (arr) {
      arr.forEach(function (d, i) { if (i < done.length) done[i] = !!d; });
      var first = done.indexOf(false); cur = first < 0 ? 0 : first; step = 0; show();
    },
    done: function () { return done.slice(); }
  };
  show();
})();
