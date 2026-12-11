/* Guided lessons for the Localizer Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset to nominal" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // target: CSS selector, or "ctl:<key>" for a transmitter control row
  // Order follows transmitter optimization priority: powers, modulations, then phasing.
  var LESSONS = [
    { title: 'Reading the PIR', sf: true, steps: [
      { t: '.lcd', h: 'The DDM display', p: 'The large number is DDM, Difference in Depth of Modulation. It is a unitless index, not a percent. <b>+ with 150</b> means 150 Hz predominates; <b>− with 90</b> means 90 Hz predominates. On centerline it reads 0.000, but the PIR still shows a sign and a tone: at its finer 0.0001 resolution one tone always predominates, however slightly. You record it simply as 0.000, with no sign. The gap in the bar graph below the number marks the DDM too.' },
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.', reset: true },
      { t: '.lcd', h: 'Edge of Course reading', p: 'The PIR now reads <b>−0.155/90</b>. 0.155 DDM is the Edge of Course: the 90 Hz and 150 Hz depths differ by 15.5 percentage points.' },
      { t: 'table.nums', h: 'Tone depths and SDM', p: '90 Hz reads about <b>27.75%</b> and 150 Hz about <b>12.25%</b>. Their sum, SDM, is still <b>40%</b>: DDM does not change SDM.' },
      { t: '.cdi', h: 'The CDI', p: 'The needle is at full scale (the fifth dot, 150 µA). It always points toward the course: here, on the 90 Hz side, it deflects right, telling the pilot to fly right to get back on centerline.' },
      { t: '.anglebar', h: 'Try the other side', p: 'Step to <b>2.5° on the 150 Hz side</b>. The PIR reads <b>+0.155/150</b> and the needle swings the other way.' }
    ] },
    { title: 'Powers: RF Level and Sideband Amplitude', sf: true, steps: [
      { t: '#cwVal', h: 'Nominal width', p: 'Course width reads <b>5.00°</b>: the angle between the two points where DDM reaches 0.155. Localizer course width is tailored: it is set by the runway length (the distance from the localizer to the threshold) and established by flight inspection.', reset: true },
      { t: 'ctl:csbPwr', h: 'RF Level (CSB power)', p: 'Lower <b>RF Level</b> a few steps. The RF level on the PIR drops, but SBO tracks CSB, so DDM and course width hold. Watch <b>Course RF Level</b> in the Monitor: it reads detected voltage, so it prealarms near 86% power and alarms near 81%. Press <b>↺</b> when done.' },
      { t: 'ctl:sboPwr', h: 'More SBO narrows the course', p: 'Press <b>▲</b> on Sideband Amplitude (shift-click steps ×10) to about 130%. Watch the width get narrower and the blue SBO lobes grow in the pattern.' },
      { t: '.lcd', h: 'Off course DDM rises', p: 'Move to 2.5°. DDM is now above 0.155, because more SBO means more DDM for the same angle. Less SBO does the opposite and widens the course. Press <b>↺</b> on Sideband Amplitude when done.' }
    ] },
    { title: 'Modulations: SDM and modulation balance', sf: true, steps: [
      { t: 'ctl:sdm', h: 'SDM', p: 'SDM is always set to 40%. Raise it to 44%: the scope trace grows and the Monitor shows <b>Course SDM ALARM HIGH</b>, but DDM at the Edge of Course stays 0.155. SDM does not move the course. Press <b>↺</b>.', reset: true },
      { t: '.scope', h: 'The balanced CSB', p: 'With <b>Test Input: Course CSB</b>, the scope shows the 90 Hz and 150 Hz tones together, with their mirror image. When the tones are balanced, the inner lobes just touch (kiss) on the center line.' },
      { t: 'ctl:ddm', h: 'Too much 150 Hz', p: 'Press <b>▲</b> on Modulation Balance about 10 times. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes cross over: an <b>over-kissed</b> pattern.' },
      { t: '.lcd', h: 'The course has moved', p: 'At centerline the PIR now reads a 150 Hz DDM: modulation balance shifts the whole course. In the Monitor tile (CAT I), Course Alignment reaches PRE HIGH at 0.010 and ALARM HIGH at 0.013. Course Width rises with it, because the width monitor looks at the 150 Hz side and also sees the alignment error: at 0.013 Width is in PRE HIGH too. Always check alignment first to find the root cause.' },
      { t: 'ctl:ddm', h: 'Too much 90 Hz', p: 'Press <b>▼</b> until the value passes zero toward 90. On the <b>oscilloscope</b> (Test Input: Course CSB), the inner lobes pull apart and leave a gap: an <b>under-kissed</b> pattern. Press <b>↺</b> to return to nominal.' }
    ] },
    { title: 'Phasing: SBO phase', sf: true, steps: [
      { t: '.anglebar', h: 'Move to the Edge of Course', p: 'Press <b>▶</b> until the azimuth box reads <b>2.5° (90 Hz side) · EoC</b>.', reset: true },
      { t: '.lcd', h: 'Note the DDM', p: 'Write down the PIR reading: <b>−0.155/90</b>. This is the reference you compare against while phasing.' },
      { t: 'ctl:sboPhase', h: 'Move the SBO phase', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). The PIR drops to about <b>0.134</b>: only the part of the SBO in phase with the CSB makes DDM. Now try <b>−30°</b>: it drops the same amount.' },
      { t: '#cwVal', h: 'Misphase widens the course', p: 'At ±30° the course width grows to about <b>5.80°</b> and the Monitor shows Course Width ALARM LOW. DDM at the Edge of Course is highest, and the course narrowest, when the SBO is in phase (0° here). That peak is what phasing looks for. Press <b>↺</b> to restore.' }
    ] },
    { title: 'Quadrature', sf: true, steps: [
      { t: '.quad', h: 'Put the SBO in quadrature', p: 'Check <b>Quadrature</b>. The SBO is now 90° from the CSB, so none of it adds to DDM.', reset: true },
      { t: '.anglebar', h: 'DDM is the same everywhere', p: 'Step the observation point anywhere. The PIR stays at the CSB modulation balance (0.000 at nominal), and the Monitor shows Course Width ALARM LOW. The HMI warning shows on the pattern.' },
      { t: '.vectors', h: 'Why', p: 'Only the in-phase part of the SBO is drawn, so the SBO vectors shrink to nothing in quadrature. Uncheck Quadrature when done.' },
      { t: '.config', df: true, h: 'Quadrature in dual frequency', p: 'Now select <b>Dual frequency, 14/10 element array</b> at the top of the page. In dual frequency the clearance signal still produces DDM, so quadrature on the course alone does not read 0.000 everywhere. To check course phasing there, select <b>CLR</b> and set the <b>CLR Transmitter</b> to <b>Off</b>; then select <b>CRS</b> and use Quadrature as above. Turn the CLR back on afterwards (or press <b>Reset all adjustments</b>).' }
    ] },
    { title: 'Capture effect (dual frequency)', steps: [
      { t: '.config', h: 'Select the dual frequency array', p: 'Choose <b>Dual frequency, 14/10 element array</b>. The course (CRS) lobes are narrow; the clearance (CLR) lobes in red and violet are wide.', reset: true },
      { t: '.pattern', h: 'The capture point', p: 'The gold <b>CP</b> lines at ±8° mark where the two carriers are equal. Inside, the receiver is captured by the course; beyond, by the clearance.' },
      { t: '.vectors', h: 'Cross the capture point', p: 'Step out to <b>8°</b> and beyond. The vectors switch to the clearance colors, and the PIR settles near 0.300 DDM.' },
      { t: '#txSwitch', h: 'Adjust only the clearance', p: 'Select <b>CLR</b>, then lower its <b>Sideband Amplitude</b>. Clearance DDM beyond the CP drops, while the course near centerline barely changes.' }
    ] },
    { title: 'HMI, ident and the monitor', sf: true, steps: [
      { t: '#modSel', h: 'Maintenance modulation', p: 'Set <b>Modulation Type</b> to <b>90 Hz</b>. Every azimuth now reads 90 Hz predominating, and the CDI shows a NAV flag.', reset: true },
      { t: '.pattern', h: 'Hazardous Misleading Information', p: 'The red <b>HMI</b> warning appears beside the pattern. Signals like this must not be radiated to aircraft; minimize radiating HMI to the maximum extent possible.' },
      { t: '#identSel', h: 'Ident during maintenance', p: 'The ident is removed whenever maintenance could affect the radiated signal. Press <b>▶ Hear ident</b> to hear I-TST in Morse at 1020 Hz.' },
      { t: '#monTile', h: 'The monitor', p: 'The Monitor tile compares the signal with Category I tolerances. With the 90 Hz modulation type, Course Alignment, Course SDM and Course Width all alarm. Amber is a prealarm, a maintenance alert; red is a hard alarm. Set Modulation Type back to Normal and everything returns to Normal.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var panel = el('lessonPanel'), sel = el('lessonSel'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hl = null;

  LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });

  function target(t) {
    if (t.indexOf('ctl:') === 0) { var v = el('val-' + t.slice(4)); return v && v.closest('.ctl'); }
    var n = document.querySelector(t);
    if (n && (n.tagName === 'SELECT' || n.tagName === 'TD')) n = n.closest('.sel, tr') || n;
    return n;
  }
  function clearHl() { if (hl) hl.classList.remove('lesson-hl'); hl = null; }
  function place() {   // keep the panel off the highlighted element when possible
    panel.classList.remove('left');
    if (!hl || window.innerWidth <= 720) return;
    var a = hl.getBoundingClientRect(), b = panel.getBoundingClientRect();
    if (a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom) panel.classList.add('left');
  }
  function show() {
    var L = LESSONS[cur], s = L.steps[step];
    clearHl();
    var html = '';
    if (step === 0) html += '<p class="ref">' + REF + '</p>';
    var needSf = step === 0 && L.sf && document.querySelector('input[name="array"][value="df"]').checked;
    if (step === 0 && L.sf) html += '<p class="do">This lesson uses the <b>Single frequency</b> array.' + (needSf ? ' Select it at the top of the page.' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    var needDf = s.df && !document.querySelector('input[name="array"][value="df"]').checked;
    if (needDf) html += '<p><button type="button" id="lessonDf">Use dual frequency</button></p>';
    if (needSf || s.reset) html += '<p>' + (needSf ? '<button type="button" id="lessonSf">Use single frequency</button> ' : '') +
      (s.reset ? '<button type="button" id="lessonReset">Reset all adjustments</button>' : '') + '</p>';
    body.innerHTML = html;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.LocalizerSim) window.LocalizerSim.resetAll(); });
    if (needDf) el('lessonDf').addEventListener('click', function () { document.querySelector('input[name="array"][value="df"]').click(); show(); });
    if (needSf) el('lessonSf').addEventListener('click', function () { document.querySelector('input[name="array"][value="sf"]').click(); show(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    hl = target(s.t);
    if (hl) {
      hl.classList.add('lesson-hl');
      var r = hl.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) hl.scrollIntoView({ block: window.innerWidth <= 720 ? 'start' : 'center', behavior: 'smooth' });
    }
    setTimeout(place, 350);
  }
  function open(o) {
    panel.hidden = !o; btn.setAttribute('aria-expanded', String(o));
    if (o) show(); else clearHl();
  }
  btn.addEventListener('click', function () { open(panel.hidden); });
  el('lessonClose').addEventListener('click', function () { open(false); btn.focus(); });
  sel.addEventListener('change', function () { cur = +sel.value; step = 0; show(); });
  el('lessonBack').addEventListener('click', function () { if (step > 0) { step--; show(); } });
  // Confetti when a lesson is completed (no libraries; a calm message instead for reduced motion)
  function celebrate(title) {
    var toast = document.createElement('div'); toast.className = 'lesson-done'; toast.setAttribute('role', 'status');
    toast.textContent = 'Lesson complete: ' + title;
    document.body.appendChild(toast); setTimeout(function () { toast.remove(); }, 2600);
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
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) open(false); });
  window.addEventListener('resize', place);
})();
