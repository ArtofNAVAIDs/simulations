/* Guided lessons for the Glide Slope Simulation.
 * LMS build: lessons live in a persistent left navigation pane (#courseNav), one step at a time. Each step points at (highlights) one part of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data, JO 6750.49 and approved maintenance procedures before making any adjustment.';

  // target: CSS selector, or "ctl:<key>" for a control row (antenna heights are hL, hM, hU)
  // nr: true = the lesson uses the null reference array. ce: true on a step = that step uses capture effect.
  // noref: true = no simulation-only note on the first step.
  var LESSONS = [
    { title: 'Introduction: using this simulation', noref: true, steps: [
      { t: '.prog', h: 'Welcome', p: 'This course pairs a live glide slope simulation with short guided lessons. Each lesson walks you through the sim one step at a time: read the step here, make the adjustment it describes, and watch the <b>highlighted</b> part of the page. Use <b>Next ▶</b> and <b>◀ Back</b> below, or pick any lesson in the list. Finishing the last step of a lesson marks it complete with a ✓, and your progress is saved to the course, so you can leave and come back. The course is complete when every lesson is finished.' },
      { t: '#fullscreenBtn', h: 'Use full screen', p: 'Press <b>Full screen</b> (top right of the sim) to give it the whole screen; press it again or press <b>Esc</b> to exit. If you need more room for the sim itself, <b>Hide lessons</b> folds this pane into a narrow strip of lesson numbers; press <b>⟩⟩</b> or any number to bring it back.' },
      { t: '.config', h: 'Choose the array', p: 'The glide slope array is chosen at the top: <b>Null reference</b>, <b>Sideband reference</b> or <b>Capture effect</b>. Each lesson tells you which array it uses and gives you a button to select it.' },
      { t: '.controls', h: 'Transmitter adjustments', p: 'The controls are equipment agnostic: each one is relative to nominal, not a setting on a particular transmitter. Press <b>▲</b> or <b>▼</b> to step a value, hold it to keep stepping, or shift-click to step ×10. A value turns <b>orange</b> when it has been moved from nominal, <b>↺</b> returns that one setting to nominal, and <b>Reset all adjustments</b> at the top returns everything (including the observation point) to normal.' },
      { t: '.antadj', h: 'Antenna adjustments', p: 'The buttons at the top of this tile switch between antenna <b>Heights</b>, antenna <b>Phasers</b> and the <b>Distribution</b> unit. They work the same way as the transmitter controls. Heights are listed highest antenna first, as they sit on the mast.' },
      { t: '.anglebar', h: 'The observation point', p: 'The aircraft CDI and flight check readings show what a receiver sees at the observation point, an elevation angle above the ground. Move it with <b>▼ ▲</b>, by dragging the point on the pattern, or with the <b>↓ ↑</b> arrow keys. Click the angle box to return to the path angle.' },
      { t: '.rightcol', h: 'The readouts', p: '<b>Aircraft CDI and flight check</b> shows the needle in microamps and the numbers flight inspection reports. The <b>Monitor</b> shows the integral monitor against Category I limits. The <b>PIR</b> sits on the ground at the far field phasing point.' },
      { t: '.hdrbtns', h: 'Keyboard and accessibility', p: 'Everything works from the keyboard: <b>Tab</b> moves between controls, <b>Enter</b> or <b>Space</b> presses the focused button, <b>Shift+Enter</b> steps ×10, <b>↓ ↑</b> move the observation point, and <b>Esc</b> exits full screen or closes a message. Underlined terms show a definition when you hover over them or tab to them; <b>Tooltips: On/Off</b> turns them off once you know them. Key readouts are announced to screen readers, and animations calm down if your computer is set to reduce motion.' },
      { t: '.lesson-body', h: 'Ready', p: 'That is all you need. Press <b>Finish lesson ▶</b> to complete this introduction and start <b>Measuring the Glide Slope</b>.' }
    ] },
    { title: 'Measuring the Glide Slope', nr: true, steps: [
      { t: '.cdi', h: 'Microamps in the air', p: 'In the air there is no PIR. The aircraft CDI and flight inspection work in <b>microamps (µA)</b> of needle current. On the path the needle is centered (0 µA). <b>75 µA</b> is half scale and marks the edges of the path width; <b>150 µA</b> is full scale.', reset: true },
      { t: '.anglebar', h: 'Move below the path', p: 'Press <b>▼</b> until the angle box reads <b>2.65° (Below, 150) · 75 µA</b>.' },
      { t: ['.cdi', '#uaVal'], h: 'The lower 75 µA point', p: '<b>CDI current</b> reads <b>75 µA U</b>: the needle is half way up, telling the pilot to fly up. This is the bottom edge of the path width.' },
      { t: ['#paVal', '#cwVal', '#symVal'], h: 'What flight check reports', p: 'Below the CDI are the numbers flight inspection reports: the <b>Path Angle</b> (compared with the <b>Commissioned Angle</b>), the <b>Envelope Width</b> between the two 75 µA points (0.70° on every glide slope), and <b>Symmetry</b>, the lower half of the width as a percent of the whole.' },
      { t: '#sbpVal', h: 'Structure below path', p: '<b>SBP</b> is the highest angle below the path where the fly-up signal reaches <b>190 µA</b>, more than full scale. Nominal here is about <b>2.08°</b>, 69% of the path angle. It shows that an aircraft well below the path gets a strong fly-up signal. Step down to <b>2.05°</b>: CDI current reads about <b>196 µA U</b>, just past the 190 µA point. The needle stops at full scale, but the current keeps rising.' },
      { t: '.anglebar', h: 'Try above the path', p: 'Step up to <b>3.35° (Above, 90) · 75 µA</b>. CDI current reads <b>75 µA D</b> and the needle drops below center: fly down.' }
    ] },
    { title: 'Path envelope and path sector', nr: true, steps: [
      { t: '.pattern', h: 'Two different widths', p: 'Two widths are easy to mix up. The <b>path sector</b> (light purple wedge, dash-dot lines) runs from full-scale fly-up to full-scale fly-down, <b>150 µA</b> each side. The <b>path envelope</b> (darker wedge, dotted lines) runs between the two <b>75 µA</b> points.', reset: true },
      { t: ['#cwVal', '#secVal'], h: 'What flight inspection reports', p: 'The <b>Envelope Width</b> reads <b>0.70°</b>: this is what flight inspection means by \u201cwidth\u201d, and it is standard for all glide slopes. The <b>Sector Width</b> is about <b>1.4°</b>, twice as wide. It is not reported. Flight inspection uses the 75 µA points because they are more linear and repeatable.' },
      { t: ['.anglebar', '#uaVal'], h: 'Find the sector edge', p: 'Step down to <b>2.30°</b>. CDI current is about <b>150 µA U</b>: full-scale fly-up, the bottom of the path sector. The bottom of the envelope is at <b>2.65°</b> (75 µA). Sideband power sets both widths: you will change it in the next lesson.' }
    ] },
    { title: 'Power: RF level and sideband amplitude', nr: true, steps: [
      { t: ['ctl:csbPwr', 'ctl:sboPwr', '#monTile'], h: 'RF level', p: 'Press <b>▼</b> on <b>RF Level</b> to <b>80%</b> (shift-click steps ×10). Sideband Amplitude follows it to 80%: like most modern transmitters, the SBO tracks the CSB to keep the power ratio, so the path angle, the width and the CDI do not change. The Monitor <b>RF Level</b> reads <b>89.4</b> (detected voltage for 80% power) and alarms low. Press <b>↺</b> on RF Level.', reset: true },
      { t: '#cwVal', h: 'Width', p: '<b>Envelope Width</b> reads <b>0.70°</b>, the standard width for every glide slope: the angle between the two 75 µA points.' },
      { t: ['ctl:sboPwr', '#cwVal'], h: 'More SBO narrows the path', p: 'Press <b>▲</b> on Sideband Amplitude (shift-click steps ×10) to <b>130%</b>. The Envelope Width drops to about <b>0.61°</b>, the Sector Width to about <b>1.24°</b>, and the blue SBO lobes grow. The path angle does not move.' },
      { t: ['.anglebar', '#uaVal'], h: 'More current at the old 75 µA point', p: 'Move to <b>2.65° (Below, 150)</b>. CDI current is now about <b>86 µA</b>: more SBO means more DDM for the same angle, so the needle is more sensitive and SBP rises to about 2.20°. In the Monitor, <b>Path Width</b> (nominally 0.175/150) reads high and alarms at 125% sideband power. Less SBO does the opposite and widens the path. Press <b>↺</b> on Sideband Amplitude when done.' }
    ] },
    { title: 'Modulations: SDM and modulation balance', nr: true, steps: [
      { t: 'ctl:sdm', h: 'SDM', p: 'SDM is set to 80% on the glide slope. Raise it to <b>84%</b>: the scope trace grows and the Monitor shows <b>SDM ALARM HIGH</b>, but the path angle stays 3.00°. Press <b>↺</b>.', reset: true },
      { t: '.scope', h: 'The balanced CSB', p: 'With <b>Test Input: Course CSB</b>, the scope shows the 90 Hz and 150 Hz tones together with their mirror image. When the tones are balanced, the inner lobes just touch (kiss) on the center line.' },
      { t: 'ctl:ddm', h: 'Too much 150 Hz', p: 'Press <b>▲</b> on Modulation Balance 15 times, to <b>+0.015/150</b>. The scope shows an <b>over-kissed</b> pattern.' },
      { t: ['#paVal', '#monTile'], h: 'The path has moved up', p: 'The <b>Path Angle</b> rises to about <b>3.06°</b>: with extra 150 Hz everywhere, the aircraft must be higher before the tones balance. In the Monitor, Path Angle reads +0.015 (alarm at 0.025), and Path Width rises by the same 0.015, because the width monitor also sees the CSB modulation balance. Always check the path angle first to find the root cause.' },
      { t: 'ctl:ddm', h: 'Too much 90 Hz', p: 'Press <b>▼</b> until the value passes zero toward 90. The scope shows a gap between the inner lobes (<b>under-kissed</b>) and the path angle drops. Press <b>↺</b> to return to nominal.' }
    ] },
    { title: 'Phasing: SBO phase', nr: true, steps: [
      { t: '.anglebar', h: 'Move to the lower 75 µA point', p: 'Press <b>▼</b> until the angle box reads <b>2.65° (Below, 150) · 75 µA</b>. CDI current reads <b>75 µA U</b>.', reset: true },
      { t: 'ctl:sboPhase', h: 'Move the SBO phase', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). CDI current drops to about <b>65 µA</b> and SBP drops to about 1.93°: only the part of the SBO in phase with the CSB makes DDM. Try <b>−30°</b>: it drops the same amount.' },
      { t: '#cwVal', h: 'Misphase widens the path', p: 'At ±30° the width grows to about <b>0.81°</b> and the Monitor Path Width drops to about 0.152 (PRE LOW). A misphased glide slope needs more sideband power to get a normal 0.70° width, and more power means more energy reflected from terrain and objects. Flight inspection advances and delays the SBO on purpose in the dephase run (lesson 8). Press <b>↺</b> to restore.' }
    ] },
    { title: 'Quadrature and far field phasing', nr: true, steps: [
      { t: '.quad', h: 'Put the SBO in quadrature', p: 'Check <b>Quadrature</b>. The SBO is now 90° from the CSB, so none of it adds to DDM. This condition produces <b>HMI</b>, Hazardous Misleading Information: the needle is centered at every angle. On a real facility it is only done with the facility out of service.', reset: true },
      { t: ['.anglebar', '#uaVal'], h: 'The needle is centered everywhere', p: 'Step the observation point up and down. CDI current stays near <b>0 µA</b>, and the blue SBO phasors disappear.' },
      { t: ['.pattern', '.lcd'], h: 'The far field phasing point', p: 'The <b>PIR</b> sits on the ground at the <b>far field phasing point</b>, on the extended centerline in front of the mast. With normal radiation it reads a large 150 Hz value. In quadrature it reads only the CSB and the small part of the SBO that is still in phase with it.' },
      { t: ['#ffRef', '#ffNote'], h: 'The facility reference', p: 'The PIR reads <b>0.004/150</b>, matching the facility <b>reference</b>. The reference and its limits were set during the flight check SBO advance and delay run, when phasing was optimized to the CSB. The limits are the PIR readings with the SBO advanced and delayed by the phasing tolerance.' },
      { t: ['ctl:sboPhase', '.lcd'], h: 'A phasing error', p: 'With Quadrature still checked, press <b>▲</b> on SBO Phase to <b>+10°</b>. The PIR moves to about <b>0.086/150</b>, outside the limits: the phasing is off. Press <b>↺</b> to restore it, then uncheck Quadrature. Capture effect far field phasing is in lesson 13.' }
    ] },
    { title: 'Dephase runs (null reference)', nr: true, steps: [
      { t: ['#cwVal', '#symVal'], h: 'Flight inspection dephase', p: 'During flight inspection the SBO is advanced and then delayed <b>30°</b> from its normal phase, and the width is measured each time. On a null reference system the SBO phase is a transmitter function: use <b>SBO Phase</b> in Transmitter adjustments. Nominal <b>Envelope Width</b> is <b>0.70°</b>.', reset: true },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'Advance the SBO 30°', p: 'Press <b>▲</b> on SBO Phase to <b>+30°</b> (shift-click steps ×10). The width grows to about <b>0.81°</b>: only the part of the SBO in phase with the CSB makes DDM, so the path gets wider.' },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'Delay the SBO 30°', p: 'Now press <b>▼</b> to <b>−30°</b>. The width is again about <b>0.81°</b>. Equal widths for equal advance and delay (a symmetrical dephase) mean the CSB and SBO are phased properly. Press <b>↺</b> on SBO Phase.' },
      { t: ['ctl:sboPhase', '#cwVal'], h: 'A misphased system', p: 'Set SBO Phase to <b>+10°</b>, as if the system had drifted 10° out of phase. The width barely moves (about <b>0.71°</b>), so a normal check would not catch it. Now dephase from there: <b>+40°</b> (a 30° advance) gives about <b>0.92°</b>, but <b>−20°</b> (a 30° delay) gives only about <b>0.75°</b>. Unequal widths, an unsymmetrical dephase, tell you the phasing needs attention. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Antenna heights and path angle', nr: true, steps: [
      { t: '.pattern', h: 'The image array', p: 'The glide slope uses the ground in front of the mast as part of the antenna. Each antenna and its reflection (its image) form lobes in elevation. The lower antenna (about 14 ft) carries the CSB, with its maximum near 3°; the upper antenna (about 28 ft) carries the SBO, with a null at 3°.', reset: true },
      { t: 'ctl:hU', h: 'Raise the upper antenna', p: 'Press <b>▲</b> on <b>Upper antenna height</b> to <b>+12 in</b> (shift-click steps ×10). Raising an antenna lowers its nulls, so the SBO null, and the <b>Path Angle</b>, drop to about <b>2.90°</b>. The Monitor stays <b>Normal</b>: it samples the signals at the antennas, so it cannot see an antenna that has moved. Height errors and ground plane changes show up on flight inspection, not on the monitor or at the far field phasing point.' },
      { t: ['ctl:hL', '#symVal'], h: 'The lower antenna and symmetry', p: 'Press <b>↺</b> on the upper antenna, then raise the <b>Lower antenna height</b> <b>24 in</b>. The path angle stays at 3.00°: in a null reference system it is set by the SBO (upper) antenna. What changes is <b>Symmetry</b>, to about <b>52%</b>. Symmetry is the lower half of the path width (from the lower 75 µA point up to the path angle) as a percent of the whole width: <b>50%</b> means the 75 µA points sit equally above and below the path. The lower (CSB) antenna shapes the CSB around the path, so its height sets symmetry. Press <b>↺</b> when done.' }
    ] },
    { title: 'False paths and reverse sensing', nr: true, steps: [
      { t: '.scalesw', h: 'Open up the view', p: 'Press <b>12°</b> on the <b>Scale</b> switch. The plot now reaches 13° (angles exaggerated ×6 instead of ×12), so you can see the lobes above the ones around the path.', reset: true },
      { t: '.pattern', h: 'More lobes, more nulls', p: 'The SBO (blue) has a null at the path angle, <b>3°</b>, and again at <b>6°</b> and <b>9°</b>. At 6° the CSB (green) has a null too, so there is almost no signal there: fly the aircraft to <b>6.00°</b> and the CDI shows the <b>GS flag</b>. At 9° the CSB is strong again: an SBO null with a strong carrier looks like a path to the receiver. That is a <b>false path</b>.' },
      { t: ['.anglebar', '#uaVal'], h: 'Climb toward it', p: 'Press and hold <b>▲</b> to <b>8.50°</b>. CDI current reads about <b>112 µA D</b>: fly down, the same sense as just above the real path.' },
      { t: ['.anglebar', '#uaVal'], h: 'The false path', p: 'Step up to <b>9.00°</b>. CDI current reads about <b>7 µA</b>, nearly centered. The needle looks like an on path indication, but the aircraft is at 9°, three times the path angle.' },
      { t: ['.anglebar', '#uaVal'], h: 'Reverse sensing', p: 'Step up to <b>9.50°</b>. CDI current reads about <b>98 µA U</b> and the angle box shows <b>(Above, 150)</b>: above the false path the needle says fly up. The sense is reversed, and following the needle on either side drives the aircraft away from the false path, not onto it.' },
      { t: '.pattern', h: 'Why it matters', p: 'An approach is flown from below, so the pilot meets the real path first, and between the path and about <b>8.25°</b> the needle gives full fly-down. Flight inspection checks the clearances above and below the path. Press <b>6°</b> on the Scale switch and <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Array types and capture effect', steps: [
      { t: '.config', h: 'Sideband reference', p: 'Choose <b>Sideband reference</b>. The antennas drop to about 7 ft and 21 ft. The SBO feeds both antennas 180° apart, so its two patterns cancel at the path angle. The lower antennas need less ground plane in front of the mast.', reset: true },
      { t: '.config', h: 'Capture effect', p: 'Choose <b>Capture effect</b>. Three antennas at about 14, 28 and 42 ft shape the course CSB and SBO so very little energy goes below about 1°, where uneven terrain would reflect it. The red clearance pattern fills in those low angles.' },
      { t: '.pattern', h: 'The capture point', p: 'The gold <b>CP</b> line at 1.7° marks where the course and clearance carriers are equal. Above it the receiver is captured by the course; below it by the clearance, which carries 150 Hz only for a strong fly-up signal.' },
      { t: '.vectors', h: 'Cross the capture point', p: 'Step down below <b>1.7°</b>. The phasors switch to the clearance (red), and CDI current reads several hundred µA fly-up (about <b>575 µA U</b> at 1.50°), far past full scale.' },
      { t: '#txSwitch', h: 'The clearance transmitter', p: 'Select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>. Below 1.7° the fly-up signal now comes only from the weak course signal. Turn it back on (or press <b>Reset all adjustments</b>).' }
    ] },
    { title: 'Distribution unit (APCU / DU)', steps: [
      { t: ['.config', '#antv-d'], h: 'The distribution unit', p: 'Choose <b>Sideband reference</b>, then press <b>Distribution</b> in Antenna adjustments. The distribution unit splits the SBO equally between the lower and upper antennas, 180° apart, and sends the CSB to the lower antenna only. Most are fixed at the factory; here the ratios are adjustable, as on systems with power dividers, so you can see what each one does.', reset: true },
      { t: ['ctl:dsboLU', '#paVal', '#monTile'], h: 'An unequal SBO split', p: 'Raise <b>SBO L:U</b> to <b>1.0 dB</b>. With unequal SBO the sideband null moves: the <b>Path Angle</b> drops to about <b>2.88°</b> and the Monitor Path Angle alarms. Unlike an antenna height error, the integral monitor sees this, because it samples the signals at the antennas. Sideband reference systems are the most sensitive to this. Press <b>↺</b> when done.' },
      { t: ['.config', 'ctl:dcsbLM'], ce: true, h: 'Capture effect ratios', p: 'On a capture effect system the DU sets three ratios: CSB lower to middle 4:1 (6 dB), SBO middle to upper 4:1 (6 dB), and SBO lower to upper 1:1 (0 dB). Phase is not adjusted in the DU, only with the antenna phasers. Try each ratio and watch the path angle, the widths and the CP line. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Capture effect: far field phasing and dephase runs', steps: [
      { t: ['.config', '#ffCfgRow'], ce: true, reset: true, h: 'Far field phasing: Lower to middle', p: 'A capture effect glide slope is far field phased one antenna pair at a time, with the clearance off. Choose <b>Capture effect</b> (or press the button below). Select <b>CLR</b> and switch the <b>CLR Transmitter</b> to <b>OFF</b>, then select <b>CRS</b> again, check <b>Quadrature</b>, then set <b>Phasing pair</b> to <b>Lower to middle</b>: CSB goes to the lower antenna only, SBO to the middle antenna, and the upper antenna is dummy loaded. The PIR reads <b>0.004/150</b>, this pair\'s reference.' },
      { t: ['ctl:pL', '.lcd'], ce: true, h: 'The lower antenna phaser', p: 'CSB to SBO phase is set at the transmitter, at the <b>middle antenna thruline</b> (adjusted for 0.000 DDM), so in the field the <b>Lower antenna phaser</b> is adjusted for the PIR reference. Press <b>▲</b> on it to <b>+10°</b>: the PIR moves outside the limits. Press <b>↺</b> to bring it back to the reference.' },
      { t: ['#ffCfgRow', 'ctl:pU', '.lcd'], ce: true, h: 'Lower to upper', p: 'Set <b>Phasing pair</b> to <b>Lower to upper</b>: CSB to the lower, SBO to the upper, middle dummy loaded. This pair has its own reference, <b>0.014/150</b>: the two references usually differ. The <b>Upper antenna phaser</b> is adjusted for it. The middle antenna phaser is not used for far field phasing. Press <b>Reset all adjustments</b> before the dephase runs.' },
      { t: '#cwVal', ce: true, reset: true, h: 'Flight inspection dephase', p: 'During flight inspection the <b>middle antenna phaser</b> is advanced and delayed by the same amount to confirm the capture effect system is phased properly. <b>Envelope Width</b> reads <b>0.70°</b>.', reset: true },
      { t: ['ctl:pM', '#cwVal'], ce: true, h: 'Advance the middle antenna', p: 'Press <b>▲</b> on <b>Middle antenna phaser</b> to <b>+20°</b> (shift-click steps ×10). The width grows to about <b>0.76°</b>.' },
      { t: ['ctl:pM', '#cwVal'], ce: true, h: 'Delay the middle antenna', p: 'Now press <b>▼</b> to <b>−20°</b>. The width is again about <b>0.76°</b>. Equal changes for equal advance and delay (a symmetrical dephase) mean the system is phased properly. Press <b>↺</b> on the middle phaser.' },
      { t: ['ctl:pL', 'ctl:pM', '#cwVal'], ce: true, h: 'A misphased system', p: 'Set the <b>Lower antenna phaser</b> to <b>+15°</b>, then repeat: middle phaser <b>+20°</b> gives about <b>0.70°</b>, but <b>−20°</b> gives about <b>1.24°</b>. An unsymmetrical dephase tells you the far field phasing needs attention. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Putting it all together: troubleshooting', nr: true, steps: [
      { t: '#troubleBtn', h: 'A hidden fault', p: 'Now use everything from the earlier lessons. Press <b>Troubleshoot</b>. The sim switches to the null reference array, resets, and hides one random fault in the transmitter or antenna system. The controls still show their settings, not the fault, so you have to find it from the readings. A Troubleshoot panel opens at the bottom right; keep this lesson open beside it.' },
      { t: ['.cdi', '#monTile'], h: 'Start with the readings', p: 'Compare the flight check readings with nominal: <b>Path Angle</b> with the Commissioned Angle (3.00°), <b>Envelope Width</b> 0.70°, <b>Symmetry</b> 50% and <b>SBP</b> about 2.08°. Then read the <b>Monitor</b>: which parameters are off?' },
      { t: ['#monTile', '.scope', '.lcd'], h: 'Read the clues', p: '<b>Path angle off and the Monitor Path Angle off</b>: modulation balance; the oscilloscope shows it (balanced lobes just kiss). <b>Path angle off but the Monitor Normal</b>: the upper antenna height, which the monitor cannot see. <b>Symmetry off with the Monitor Normal</b>: the lower antenna height. <b>Width off</b> with normal RF level and SDM: sideband power or SBO phase; far field phasing in quadrature points to phasing. <b>SDM off</b>: SDM. <b>RF level off</b> while the path holds: RF level.' },
      { t: '#troublePanel', h: 'Fix it and check', p: 'Correct the fault with the controls, then press <b>Check my fix</b>. <b>Reveal</b> shows the answer, and <b>New fault</b> gives you another. Try a few. On a real facility, find and correct the root cause rather than adjusting around it, and consult 2nd level support if you are unsure. Close the Troubleshoot panel with <b>✕</b> when you are done; that removes the fault and resets the sim.' }
    ] },
    { title: 'Summary', noref: true, steps: [
      { t: '.prog', h: 'What you covered', p: 'You measured the glide slope in microamps, told the path envelope from the path sector, set the width with sideband power, balanced SDM and modulation, phased the SBO and checked it in quadrature at the far field phasing point, flew dephase runs, saw how antenna heights set the path angle and symmetry, found a false path and reverse sensing, compared the three array types and the distribution unit, phased a capture effect system, and put it all together troubleshooting a hidden fault. Every lesson with a ✓ is saved to the course.' },
      { t: ['#fullscreenBtn', '.hdrbtns'], h: 'Using the sim on your own', p: 'The sim stays open for practice. <b>Full screen</b> gives it the whole screen (<b>Esc</b> exits), and <b>Hide lessons</b> gives it more width. From the keyboard: <b>Tab</b> between controls, <b>Enter</b> or <b>Space</b> to press, <b>Shift+Enter</b> for ×10 steps, <b>↓ ↑</b> to move the observation point, <b>Esc</b> to exit full screen. Turn <b>Tooltips</b> back on any time for definitions, and use <b>Reset all adjustments</b> to start fresh.' },
      { t: '.lesson-body', h: 'Course complete', p: 'Press <b>Finish ✓</b> to complete the summary. When every lesson shows a ✓, the course is marked complete. You can come back to any lesson from the list at any time.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var shell = el('shell'), list = el('lessonList'), rail = el('railList'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, hls = [];
  var done = LESSONS.map(function () { return false; });
  var CHECK = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1A7F37"/><path d="M6.8 12.4l3.3 3.3 7-7.2" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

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
  // Targets that touch or overlap (such as neighboring readout rows) are circled together in one box,
  // drawn inside the scrolling sim area so it scrolls with the sim.
  var boxes = [], area = document.querySelector('.content');
  function groupBoxes() {
    var items = hls.filter(function (n) { return n.offsetParent !== null; })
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
    var a = area.getBoundingClientRect();
    d.style.left = (g.left - a.left + area.scrollLeft - 6) + 'px'; d.style.top = (g.top - a.top + area.scrollTop - 6) + 'px';
    d.style.width = (g.right - g.left + 12) + 'px'; d.style.height = (g.bottom - g.top + 12) + 'px';
  }
  function drawBoxes() {
    boxes.forEach(function (b) { b.remove(); }); boxes = [];
    hls.forEach(function (n) { n.classList.add('lesson-hl'); });
    groupBoxes().forEach(function (g) {
      g.items.forEach(function (n) { n.classList.remove('lesson-hl'); });
      var d = document.createElement('div'); d.className = 'lesson-hlbox'; placeBox(d, g);
      area.appendChild(d); boxes.push(d);
    });
  }
  setInterval(function () {   // follow layout changes (sim scaling, tiles resizing) while a merged box is showing
    if (!boxes.length) return;
    var gs = groupBoxes();
    if (gs.length !== boxes.length) { drawBoxes(); return; }
    gs.forEach(function (g, i) { placeBox(boxes[i], g); });
  }, 300);
  window.addEventListener('resize', function () { if (boxes.length) setTimeout(drawBoxes, 50); });
  function clearHl() { hls.forEach(function (n) { n.classList.remove('lesson-hl'); }); boxes.forEach(function (b) { b.remove(); }); boxes = []; hls = []; }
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
    var needSf = step === 0 && L.nr && !document.querySelector('input[name="array"][value="nr"]').checked;
    if (step === 0 && L.nr) html += '<p class="do">This lesson uses the <b>Null reference</b> array.' + (needSf ? ' Select it at the top of the page.' : '') + '</p>';
    // Setup buttons come before the step text: Reset also returns the observation point to the path angle
    if (needSf || s.reset) html += '<p>' + (needSf ? '<button type="button" id="lessonSf">Use null reference</button> ' : '') +
      (s.reset ? '<button type="button" id="lessonReset">Reset all adjustments</button>' : '') + '</p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    var needDf = s.ce && !document.querySelector('input[name="array"][value="ce"]').checked;
    if (needDf) html += '<p><button type="button" id="lessonDf">Use capture effect</button></p>';
    body.innerHTML = html;
    body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.GlideSlopeSim) window.GlideSlopeSim.resetAll(); });
    if (needDf) el('lessonDf').addEventListener('click', function () { document.querySelector('input[name="array"][value="ce"]').click(); show(); });
    if (needSf) el('lessonSf').addEventListener('click', function () { document.querySelector('input[name="array"][value="nr"]').click(); show(); });
    el('lessonMeta').textContent = 'Lesson ' + (cur + 1) + ' · Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonDots').innerHTML = L.steps.map(function (_, j) { return '<i class="' + (j < step ? 'past' : (j === step ? 'on' : '')) + '"></i>'; }).join('');
    el('lessonBack').disabled = step === 0 && cur === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Finish lesson ▶' : 'Finish ✓') : 'Next ▶';
    // t may be one target or a list; the first one is scrolled into view
    hls = [].concat(s.t).map(target).filter(Boolean);
    drawBoxes();
    var hl = hls[0], box = area;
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
