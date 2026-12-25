/* Guided lessons for the Glide Slope Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // Box for the zone lists below. The capture point line is only drawn for the capture effect array.
  function cp(box, label) {
    return function () { return document.querySelector('input[name="array"][value="ce"]').checked ? { at: '#patternCanvas', box: box, label: label } : null; };
  }

  // target: CSS selector, or "ctl:<key>" for a control row (antenna heights are hL, hM, hU)
  // nr: true = the lesson uses the null reference array. ce: true on a step = that step uses capture effect.
  var LESSONS = [
    { title: 'Measuring the Glide Slope', nr: true, steps: [
      { t: '.cdi', zone: [{ at: '#cdiCanvas', box: [44, 24, 12, 51], label: 'Scale', dark: true }], h: 'Microamps in the air', p: 'In the air there is no PIR. The aircraft CDI and flight inspection work in <b>microamps (µA)</b> of needle current. On the path the needle is centered (0 µA). <b>75 µA</b> is half scale and marks the edges of the path width; <b>150 µA</b> is full scale. <b>Full screen</b> shows every part at once.', reset: true },
      { t: '.anglebar', h: 'Move below the path', p: 'Press <b>▼</b> until the angle box reads <b>2.65° (Below, 150) · 75 µA</b>.' },
      { t: ['.cdi', '#uaVal'], zone: [{ at: '#cdiCanvas', box: [44, 24, 12, 51], label: 'Scale', dark: true }, { at: '#uaVal' }], h: 'The lower 75 µA point', p: '<b>CDI current</b> reads <b>75 µA U</b>: the needle is half way up, telling the pilot to fly up. This is the bottom edge of the path width.' },
      { t: ['#paVal', '#cwVal', '#symVal'], h: 'What flight check reports', p: 'Below the CDI are the numbers flight inspection reports: the <b>Path Angle</b> (compared with the <b>Commissioned Angle</b>), the <b>Envelope Width</b> between the two 75 µA points, and <b>Symmetry</b>, the upper (90 Hz) half of the width as a percent of the whole.' },
      { t: '#sbpVal', h: 'Structure below path', p: '<b>SBP</b> is the highest angle below the path where the fly-up signal reaches <b>190 µA</b>, more than full scale. Nominal here is about <b>2.08°</b>, 69% of the path angle. It shows that an aircraft well below the path gets a strong fly-up signal. Step down to <b>2.05°</b>: CDI current reads about <b>196 µA U</b>, just past the 190 µA point. The needle stops at full scale, but the current keeps rising.' },
      { t: '.anglebar', h: 'Try above the path', p: 'Step up to <b>3.35° (Above, 90) · 75 µA</b>. CDI current reads <b>75 µA D</b> and the needle drops below center: fly down.' }
    ] },
    { title: 'Path envelope and path sector', nr: true, steps: [
      { t: '.pattern', zone: [{ at: '#patternCanvas', box: [64, 30, 19, 27], label: 'Sector and envelope' }], h: 'Two different widths', p: 'Two widths are easy to mix up. The <b>path sector</b> (light purple wedge, dash-dot lines) runs from full-scale fly-up to full-scale fly-down, <b>150 µA</b> each side. The <b>path envelope</b> (darker wedge, dotted lines) runs between the two <b>75 µA</b> points.', reset: true },
      { t: ['#cwVal', '#secVal'], h: 'What flight inspection reports', p: 'The <b>Envelope Width</b> reads <b>0.70°</b>: this is what flight inspection means by \u201cwidth\u201d, and it is standard for all glide slopes. The <b>Sector Width</b> is about <b>1.4°</b>, twice as wide. It is not reported. Flight inspection uses the 75 µA points because they are more linear and repeatable.' },
      { t: ['.anglebar', '#uaVal'], h: 'Find the sector edge', p: 'Step down to <b>2.30°</b>. CDI current is about <b>150 µA U</b>: full-scale fly-up, the bottom of the path sector. The bottom of the envelope is at <b>2.65°</b> (75 µA). Sideband power sets both widths: you will change it in the next lesson.' }
    ] },
    { title: 'Power: RF level and sideband amplitude', nr: true, steps: [
      { t: ['ctl:csbPwr', 'ctl:sboPwr', '#monTile'], zone: [{ at: '#mv-rf' }], h: 'RF level', p: 'Press <b>▼</b> on <b>RF Level</b> to <b>80%</b> (shift-click steps ×10). Sideband Amplitude follows it to 80%: like most modern transmitters, the SBO tracks the CSB to keep the power ratio, so the path angle, the width and the CDI do not change. The Monitor <b>RF Level</b> reads <b>89.4</b> (detected voltage for 80% power) and alarms low. Press <b>↺</b> on RF Level.', reset: true },
      { t: '#cwVal', h: 'Width', p: '<b>Envelope Width</b> reads <b>0.70°</b>, the standard width from lesson 2.' },
      { t: ['ctl:sboPwr', '#cwVal'], h: 'More SBO narrows the path', p: 'Press <b>▲</b> on Sideband Amplitude (shift-click steps ×10) to <b>130%</b>. The Envelope Width drops to about <b>0.61°</b>, the Sector Width to about <b>1.24°</b>, and the blue SBO lobes grow. The path angle does not move.' },
      { t: ['.anglebar', '#uaVal'], zone: [{ at: '#uaVal' }, { at: '#mv-wid' }], h: 'More current at the old 75 µA point', p: 'Move to <b>2.65° (Below, 150)</b>. CDI current is now about <b>86 µA</b>: more SBO means more DDM for the same angle, so the needle is more sensitive and SBP rises to about 2.20°. In the Monitor, <b>Path Width</b> (nominally 0.175/150) reads high and alarms at 125% sideband power. Less SBO does the opposite and widens the path. Press <b>↺</b> on Sideband Amplitude when done.' }
    ] },
    { title: 'Modulations: SDM and modulation balance', nr: true, steps: [
      { t: 'ctl:sdm', zone: [{ at: '#mv-sdm' }], h: 'SDM', p: 'SDM is set to 80% on the glide slope. Raise it to <b>84%</b>: the scope trace grows and the Monitor shows <b>SDM ALARM HIGH</b>, but the path angle stays 3.00°. Press <b>↺</b>.', reset: true },
      { t: '.scope', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'The balanced CSB', p: 'With <b>Test Input: Course CSB</b>, the scope shows the 90 Hz and 150 Hz tones together with their mirror image. When the tones are balanced, the inner lobes just touch (kiss) on the center line.' },
      { t: 'ctl:ddm', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'Too much 150 Hz', p: 'Press <b>▲</b> on Modulation Balance 15 times, to <b>+0.015/150</b>. The scope shows an <b>over-kissed</b> pattern.' },
      { t: ['#paVal', '#monTile'], zone: [{ at: '#paVal' }, { at: '#mv-aln' }], h: 'The path has moved up', p: 'The <b>Path Angle</b> rises to about <b>3.06°</b>: with extra 150 Hz everywhere, the aircraft must be higher before the tones balance. In the Monitor, Path Angle reads +0.015 (alarm at 0.025), and Path Width rises by the same 0.015, because the width monitor also sees the CSB modulation balance. Always check the path angle first to find the root cause.' },
      { t: 'ctl:ddm', zone: [{ at: '#scopeCanvas', box: [34, 30, 32, 40], label: 'Inner lobes', dark: true }], h: 'Too much 90 Hz', p: 'Press <b>▼</b> until the value passes zero toward 90. The scope shows a gap between the inner lobes (<b>under-kissed</b>) and the path angle drops. Press <b>↺</b> to return to nominal.' }
    ] },
    { title: 'Phasing: SBO phase', nr: true, steps: [
      { t: '.anglebar', h: 'Move to the lower 75 µA point', p: 'Press <b>▼</b> until the angle box reads <b>2.65° (Below, 150) · 75 µA</b>. CDI current reads <b>75 µA U</b>.', reset: true },
      { t: 'ctl:sboPhase', h: 'Move the SBO phase', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). CDI current drops to about <b>65 µA</b> and SBP drops to about 1.93°: only the part of the SBO in phase with the CSB makes DDM. Try <b>−30°</b>: it drops the same amount.' },
      { t: '#cwVal', zone: [{ at: '#cwVal' }, { at: '#mv-wid' }], h: 'Misphase widens the path', p: 'At ±30° the width grows to about <b>0.81°</b> and the Monitor Path Width drops to about 0.152 (PRE LOW). A misphased glide slope needs more sideband power to get a normal 0.70° width, and more power means more energy reflected from terrain and objects. Flight inspection advances and delays the SBO on purpose in the dephase run (lesson 7). Press <b>↺</b> to restore.' }
    ] },
    { title: 'Quadrature and far field phasing', nr: true, steps: [
      { t: '.quad', h: 'Put the SBO in quadrature', p: 'Check <b>Quadrature</b>. The SBO is now 90° from normal, so none of it adds to DDM. This condition produces <b>HMI</b>, Hazardous Misleading Information: the needle is centered at every angle. On a real facility it is only done with the facility out of service.', reset: true },
      { t: ['.anglebar', '#uaVal'], h: 'The needle is centered everywhere', p: 'Step the observation point up and down. CDI current stays near <b>0 µA</b>, and the blue SBO phasors disappear.' },
      { t: ['.pattern', '.lcd'], zone: [{ at: '#patternCanvas', box: [75, 82, 24, 11], label: 'PIR' }, { at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'The far field phasing point', p: 'The <b>PIR</b> sits on the ground at the <b>far field phasing point</b>, on the extended centerline in front of the mast. With normal radiation it reads a large 150 Hz value. In quadrature it reads only the CSB and the small part of the SBO that is still in phase with it.' },
      { t: ['#ffRef', '#ffNote'], h: 'The facility reference', p: 'The PIR reads <b>0.004/150</b>, matching the facility <b>reference</b>. The reference and its limits were set during the flight check SBO advance and delay run, when phasing was optimized to the CSB. The limits are the PIR readings with the SBO advanced and delayed by the phasing tolerance.' },
      { t: ['ctl:sboPhase', '.lcd'], zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'A phasing error', p: 'With Quadrature still checked, press <b>▲</b> on SBO Phase to <b>+10°</b>. The PIR moves to about <b>0.086/150</b>, outside the limits: the phasing is off. Press <b>↺</b> to restore it, then uncheck Quadrature. Capture effect far field phasing is in lesson 12.' }
    ] },
    { title: 'Dephase runs (null reference)', nr: true, steps: [
      { t: ['#cwVal', '#symVal'], h: 'Flight inspection dephase', p: 'During flight inspection the SBO is advanced and then delayed <b>30°</b> from its normal phase, and the width is measured each time. On a null reference system the SBO phase is a transmitter function: use <b>SBO Phase</b> in Transmitter adjustments. Nominal <b>Envelope Width</b> is <b>0.70°</b>.', reset: true },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'Advance the SBO 30°', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). The width grows to about <b>0.81°</b>: only the part of the SBO in phase with the CSB makes DDM, so the path gets wider.' },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'Delay the SBO 30°', p: 'Now press <b>▼</b> to <b>−30°</b>. The width is again about <b>0.81°</b>. Equal widths for equal advance and delay (a symmetrical dephase) mean the CSB and SBO are phased properly. Press <b>↺</b> on SBO Phase.' },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'A misphased system', p: 'Set SBO Phase to <b>+10°</b>, as if the system had drifted 10° out of phase. The width barely moves (about <b>0.71°</b>), so a normal check would not catch it. Now dephase from there: <b>+40°</b> (a 30° advance) gives about <b>0.92°</b>, but <b>−20°</b> (a 30° delay) gives only about <b>0.75°</b>. Unequal widths, an unsymmetrical dephase, tell you the phasing needs attention. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Antenna heights and path angle', nr: true, steps: [
      { t: '.pattern', zone: [{ at: '#patternCanvas', box: [2, 77, 10, 12], label: 'Antennas' }], h: 'The image array', p: 'The glide slope uses the ground in front of the mast as part of the antenna. Each antenna and its reflection (its image) form lobes in elevation. The lower antenna (about 14 ft) carries the CSB, with its maximum near 3°; the upper antenna (about 28 ft) carries the SBO, with a null at 3°.', reset: true },
      { t: 'ctl:hU', h: 'Raise the upper antenna', p: 'Press <b>▲</b> on <b>Upper antenna height</b> to <b>+12 in</b> (shift-click steps ×10). Raising an antenna lowers its nulls, so the SBO null, and the <b>Path Angle</b>, drop to about <b>2.90°</b>. The Monitor stays <b>Normal</b>: it samples the signals at the antennas, so it cannot see an antenna that has moved. Height errors and ground plane changes show up on flight inspection, not on the monitor or at the far field phasing point.' },
      { t: ['ctl:hL', '#symVal'], h: 'The lower antenna and symmetry', p: 'Press <b>↺</b> on the upper antenna, then raise the <b>Lower antenna height</b> <b>24 in</b>. The path angle stays at 3.00°: in a null reference system it is set by the SBO (upper) antenna. What changes is <b>Symmetry</b>, to about <b>48%</b>. Symmetry is the upper (90 Hz) half of the path width (from the path angle up to the upper 75 µA point) as a percent of the whole width: <b>50%</b> means the 75 µA points sit equally above and below the path. The lower (CSB) antenna shapes the CSB around the path, so its height sets symmetry. Press <b>↺</b> when done.' }
    ] },
    { title: 'False paths and reverse sensing', nr: true, steps: [
      { t: '.scalesw', h: 'Open up the view', p: 'Press <b>12°</b> on the <b>Scale</b> switch. The plot now reaches 13° (angles exaggerated ×6 instead of ×12), so you can see the lobes above the ones around the path.', reset: true },
      { t: '.pattern', h: 'More lobes, more nulls', p: 'The SBO (blue) has a null at the path angle, <b>3°</b>, and again at <b>6°</b> and <b>9°</b>. At 6° the CSB (green) has a null too, so there is almost no signal there: fly the aircraft to <b>6.00°</b> and the CDI shows the <b>GS flag</b>. At 9° the CSB is strong again: an SBO null with a strong carrier looks like a path to the receiver. That is a <b>false path</b>.' },
      { t: ['.anglebar', '#uaVal'], h: 'Climb toward it', p: 'Press and hold <b>▲</b> to <b>8.50°</b>. CDI current reads about <b>112 µA D</b>: fly down, the same sense as just above the real path.' },
      { t: ['.anglebar', '#uaVal'], h: 'The false path', p: 'Step up to <b>9.00°</b>. CDI current reads about <b>7 µA</b>, nearly centered. The needle looks like an on path indication, but the aircraft is at 9°, three times the path angle.' },
      { t: ['.anglebar', '#uaVal'], h: 'Reverse sensing', p: 'Step up to <b>9.50°</b>. CDI current reads about <b>98 µA U</b> and the angle box shows <b>(Above, 150)</b>: above the false path the needle says fly up. The sense is reversed, and following the needle on either side drives the aircraft away from the false path, not onto it.' },
      { t: '.pattern', h: 'Why it matters', p: 'An approach is flown from below, so the pilot meets the real path first, and between the path and about <b>8.25°</b> the needle gives full fly-down, apart from the GS flag at 6°. Flight inspection checks the clearances above and below the path. Press <b>6°</b> on the Scale switch and <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Array types and capture effect', steps: [
      { t: '.config', h: 'Sideband reference', p: 'Choose <b>Sideband reference</b>. The antennas drop to about 7 ft and 21 ft. The SBO feeds both antennas 180° apart, so its two patterns cancel at the path angle. The lower antennas need less ground plane in front of the mast.', reset: true },
      { t: '.config', h: 'Capture effect', p: 'Choose <b>Capture effect</b>. Three antennas at about 14, 28 and 42 ft shape the course CSB and SBO so very little energy goes below about 1°, where uneven terrain would reflect it. The red clearance pattern fills in those low angles.' },
      { t: '.pattern', zone: [cp([86, 57, 13.5, 8], 'CP')], h: 'The capture point', p: 'The gold <b>CP</b> line at 1.7° marks where the course and clearance carriers are equal. Above it the receiver is captured by the course; below it by the clearance, which carries 150 Hz only for a strong fly-up signal.' },
      { t: '.vectors', zone: [{ at: '#vectorCanvas', box: [6, 4, 36, 92], label: 'CSB and SBO' }], h: 'Cross the capture point', p: 'Step down below <b>1.7°</b>. The phasors switch to the clearance (red), and CDI current reads several hundred µA fly-up (about <b>575 µA U</b> at 1.50°), far past full scale.' },
      { t: '#txSwitch', h: 'The clearance transmitter', p: 'Select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>. Below 1.7° the fly-up signal now comes only from the weak course signal. The red <b>HMI</b> warning appears, because only one of the two signals is on the air. On a real system the monitor would have to be bypassed for that. Turn it back on (or press <b>Reset all adjustments</b>).' }
    ] },
    { title: 'Distribution Unit (DU) or Amplitude and Phase Control Unit (APCU)', steps: [
      { t: ['.config', '#antv-d'], h: 'The distribution unit', p: 'Choose <b>Sideband reference</b>, then press <b>Distribution</b> in Antenna adjustments. The distribution unit splits the SBO equally between the lower and upper antennas, 180° apart, and sends the CSB to the lower antenna only. Most are fixed at the factory; here the ratios are adjustable, as on systems with power dividers, so you can see what each one does.', reset: true },
      { t: ['ctl:dsboLU', '#paVal', '#monTile'], zone: [{ at: '#paVal' }, { at: '#mv-aln' }], h: 'An unequal SBO split', p: 'Raise <b>SBO L:U</b> to <b>1.0 dB</b>. With unequal SBO the sideband null moves: the <b>Path Angle</b> drops to about <b>2.88°</b> and the Monitor Path Angle alarms. Unlike an antenna height error, the executive monitor sees this, because it samples the signals at the antennas. Sideband reference systems are the most sensitive to this. Press <b>↺</b> when done.' },
      { t: ['.config', 'ctl:dcsbLM'], ce: true, h: 'Capture effect ratios', p: 'On a capture effect system the DU sets three ratios: CSB lower to middle 4:1 (6 dB), SBO middle to upper 4:1 (6 dB), and SBO lower to upper 1:1 (0 dB). Phase is not adjusted in the DU, only with the antenna phasers. Try each ratio and watch the path angle, the widths and the CP line. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Capture effect: far field phasing and dephase runs', steps: [
      { t: ['.config', '#txSwitch'], ce: true, reset: true, h: 'Far field phasing: clearance off', p: 'A capture effect glide slope is far field phased one antenna pair at a time, with the clearance off. Choose <b>Capture effect</b> (or press the button below). Select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>, then select <b>CRS</b> again. The red <b>HMI</b> warning is expected: only the course transmitter is on the air.' },
      { t: ['.quad', '#ffCfgRow', '.lcd'], ce: true, zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Lower to middle', p: 'Check <b>Quadrature</b>, then set <b>Phasing pair</b> to <b>Lower to middle</b>: CSB goes to the lower antenna only, SBO to the middle antenna, and the upper antenna is dummy loaded. The PIR reads <b>0.004/150</b>, this pair\'s reference.' },
      { t: ['ctl:pL', '.lcd'], ce: true, zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'The lower antenna phaser', p: 'CSB to SBO phase is set at the transmitter, at the <b>middle antenna thruline</b> (adjusted for 0.000 DDM), so in the field the <b>Lower antenna phaser</b> is adjusted for the PIR reference. Press <b>▲</b> on it to <b>+10°</b>: the PIR moves outside the limits. Press <b>↺</b> to bring it back to the reference.' },
      { t: ['#ffCfgRow', 'ctl:pU', '.lcd'], ce: true, zone: [{ at: '#pirLcd', box: [33, 0, 53, 100], label: 'DDM', dark: true }], h: 'Lower to upper', p: 'Set <b>Phasing pair</b> to <b>Lower to upper</b>: CSB to the lower, SBO to the upper, middle dummy loaded. This pair has its own reference, <b>0.014/150</b>: the two references usually differ. The <b>Upper antenna phaser</b> is adjusted for it. The middle antenna phaser is not used for far field phasing. Press <b>Reset all adjustments</b> before the dephase runs.' },
      { t: '#cwVal', ce: true, reset: true, h: 'Flight inspection dephase', p: 'During flight inspection the <b>middle antenna phaser</b> is advanced and delayed by the same amount to confirm the capture effect system is phased properly. <b>Envelope Width</b> reads <b>0.70°</b>.', reset: true },
      { t: ['ctl:pM', '#cwVal'], ce: true, h: 'Advance the middle antenna', p: 'Press <b>▲</b> on <b>Middle antenna phaser</b> to <b>+20°</b> (shift-click steps ×10). The width grows to about <b>0.76°</b>.' },
      { t: ['ctl:pM', '#cwVal'], ce: true, h: 'Delay the middle antenna', p: 'Now press <b>▼</b> to <b>−20°</b>. The width is again about <b>0.76°</b>. Equal changes for equal advance and delay (a symmetrical dephase) mean the system is phased properly. Press <b>↺</b> on the middle phaser.' },
      { t: ['ctl:pL', 'ctl:pM', '#cwVal'], ce: true, h: 'A misphased system', p: 'Set the <b>Lower antenna phaser</b> to <b>+15°</b>, then repeat: middle phaser <b>+20°</b> gives about <b>0.70°</b>, but <b>−20°</b> gives about <b>1.24°</b>. An unsymmetrical dephase tells you the far field phasing needs attention. Press <b>Reset all adjustments</b> when done.</p><p>That was the last of the ILS sims. The en route and terminal sims start with the <a href="../vor/">Conventional VOR Simulation</a>.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var panel = el('lessonPanel'), sel = el('lessonSel'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hl = null, hls = [];

  LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });

  function target(t) {
    if (t.indexOf('ctl:') === 0) {
      var k = t.slice(4), v = el('val-' + k), G = window.GlideSlopeSim;
      // antenna heights and phasers share one section: show the set the step points at (view only, not a sim change)
      if (G && G.setAntView && /^([hp][LMU]|d(csbLM|sboMU|sboLU))$/.test(k) && v && v.closest('.ctl').hidden) G.setAntView(k[0]);
      return v && v.closest('.ctl');
    }
    var n = document.querySelector(t);
    if (n && (n.tagName === 'SELECT' || n.tagName === 'TD')) n = n.closest('.sel, tr') || n;
    return n;
  }
  // Targets that touch or overlap (such as neighboring readout rows) are circled together in one box
  var boxes = [];
  function groupBoxes() {
    // a tile that holds a labeled zone box has no outline of its own
    var items = hls.filter(function (n) { return n.offsetParent !== null && !n.classList.contains('has-zone'); })
      .map(function (n) { return { n: n, r: n.getBoundingClientRect() }; })
      .sort(function (a, b) { return a.r.top - b.r.top; });
    var groups = [];
    items.forEach(function (it) {
      var g = groups.filter(function (g) { return it.r.left < g.right && it.r.right > g.left && it.r.top <= g.bottom + 8; })[0];
      if (g) { g.items.push(it.n); g.left = Math.min(g.left, it.r.left); g.right = Math.max(g.right, it.r.right); g.bottom = Math.max(g.bottom, it.r.bottom); }
      else groups.push({ items: [it.n], left: it.r.left, right: it.r.right, top: it.r.top, bottom: it.r.bottom });
    });
    return groups.filter(function (g) { return g.items.length > 1; });
  }
  function placeBox(d, g) {
    d.style.left = (g.left + window.scrollX - 6) + 'px'; d.style.top = (g.top + window.scrollY - 6) + 'px';
    d.style.width = (g.right - g.left + 12) + 'px'; d.style.height = (g.bottom - g.top + 12) + 'px';
  }
  function drawBoxes() {
    boxes.forEach(function (b) { b.remove(); }); boxes = [];
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    groupBoxes().forEach(function (g) {
      g.items.forEach(function (n) { n.classList.remove('lesson-hl'); });
      var d = document.createElement('div'); d.className = 'lesson-hlbox'; placeBox(d, g);
      document.body.appendChild(d); boxes.push(d);
    });
  }
  setInterval(function () {   // follow layout changes while a merged box is showing
    if (!boxes.length) return;
    var gs = groupBoxes();
    if (gs.length !== boxes.length) { drawBoxes(); return; }
    gs.forEach(function (g, i) { placeBox(boxes[i], g); });
  }, 300);
  function clearHl() { if (window.ZoneBox) ZoneBox.clear(); hls.forEach(function (n) { n.classList.remove('lesson-hl'); }); boxes.forEach(function (b) { b.remove(); }); boxes = []; hls = []; hl = null; }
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
    var needSf = step === 0 && L.nr && !document.querySelector('input[name="array"][value="nr"]').checked;
    if (step === 0 && L.nr) html += '<p class="do">This lesson uses the <b>Null reference</b> array.' + (needSf ? ' Select it at the top of the page.' : '') + '</p>';
    // Setup buttons come before the step text: Reset also returns the observation point to centerline
    if (needSf || s.reset) html += '<p>' + (needSf ? '<button type="button" id="lessonSf">Use null reference</button> ' : '') +
      (s.reset ? '<button type="button" id="lessonReset">Reset all adjustments</button>' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    var needDf = s.ce && !document.querySelector('input[name="array"][value="ce"]').checked;
    if (needDf) html += '<p><button type="button" id="lessonDf">Use capture effect</button></p>';
    body.innerHTML = html; body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.GlideSlopeSim) window.GlideSlopeSim.resetAll(); });
    if (needDf) el('lessonDf').addEventListener('click', function () { document.querySelector('input[name="array"][value="ce"]').click(); show(); el('lessonNext').focus(); });
    if (needSf) el('lessonSf').addEventListener('click', function () { document.querySelector('input[name="array"][value="nr"]').click(); show(); el('lessonNext').focus(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    // t may be one target or a list; ZoneBox.reveal scrolls to all of them, the first one before the rest
    hls = [].concat(s.t).map(target).filter(Boolean); hl = hls[0] || null;
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    if (window.ZoneBox) ZoneBox.show(s.zone);
    drawBoxes();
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
  window.addEventListener('resize', function () { place(); if (boxes.length) drawBoxes(); });
})();
