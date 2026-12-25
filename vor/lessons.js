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
      { t: ['#quadBtn', '.graph', '.ind', '#patSwitch'], zone: [{ at: '#indCanvas', box: [35, 59, 11, 10], label: 'Flag', dark: true }], h: 'Take the variable away', p: 'Switch the <b>90° Quad Piece</b> to <b>ON</b>. Both sidebands are still being made, but they now reach the carrier 90° out of RF (radio frequency) phase. The signal at the aircraft stops swelling at 30 Hz, the blue wave goes flat, and the indicator shows its flag. The reference is still perfect, but one signal alone cannot give a radial.</p><p>Press <b>Block diagram</b> above the pattern to see why. Beside each antenna, the blue sideband phasor now stands across the green carrier instead of in line with it. Switch the quad piece back to <b>OFF</b> and they line up again. The next lesson shows how technicians use this.' }
    ] },
    { title: 'The quadrature check', steps: [
      { t: ['#patSwitch', '#blkWrap'], h: 'Carrier and sidebands', p: 'A CVOR needs its sidebands to arrive in RF (radio frequency) phase with its carrier. Technicians verify that with the <b>quadrature check</b>. Use <b>Full screen</b> for this lesson, so you can see the antennas and the switches at the same time.</p><p>Press the button above, then press <b>Block diagram</b>. The transmitter feeds the carrier (green) to all four Alford loop antennas. The goniometer feeds sideband 1 (SB1) to the NW-SE pair and sideband 2 (SB2) to the NE-SW pair.', reset: true },
      { t: ['#rotBtn', 'ctl:rot', '#blkWrap'], zone: [{ at: '#blkWrap svg', box: [26.3, 4, 16.8, 19.6], label: 'NW' }, { at: '#blkWrap svg', box: [82.1, 26.7, 16.8, 19.6], label: 'SE' }], h: 'Read the phasors', p: 'Switch <b>Pattern rotation</b> to <b>OFF</b>, press <b>↺</b> on <b>Step rotation</b>, then press <b>◀</b> nine times, to <b>ρ = 090°</b>. SB1 is now at its largest and SB2 is zero.</p><p>At the <b>NW</b> antenna the sideband (blue) is in line with the carrier (green) and adds to it. The resultant, <b>|E|</b>, is <b>1.30</b>. At the <b>SE</b> antenna the sideband points the other way and subtracts: <b>0.70</b>. Half a turn later the two trade places. That is how the sidebands modulate the carrier in space.' },
      { t: ['ctl:phi', '#blkWrap', '.readouts'], zone: [{ at: '#blkWrap svg', box: [26.3, 4, 16.8, 19.6], label: 'NW' }, { at: '#blkWrap svg', box: [82.1, 26.7, 16.8, 19.6], label: 'SE' }, { at: '#rdErr' }, { at: '#rdVarMod' }], h: 'An error that hides', p: 'Make the sidebands late: on <b>Sideband Phase</b>, shift-click <b>▼</b> once, then press <b>▼</b> five times, to <b>−15°</b>. The blue phasors tilt away from the carrier line.</p><p>Now look at the readings. <b>30 Hz mod</b> only drops from 30.0% to <b>28.9%</b>, which is still in tolerance, and the <b>Radial error</b> is still <b>0.0°</b>. Nothing tells you the phasing is off.' },
      { t: ['#quadBtn', '#blkWrap', '.readouts'], zone: [{ at: '#blkWrap svg', box: [31.4, 52.4, 10.2, 6] }, { at: '#blkWrap svg', box: [26.3, 4, 16.8, 19.6], label: 'NW' }, { at: '#blkWrap svg', box: [82.1, 26.7, 16.8, 19.6], label: 'SE' }, { at: '#rdVarMod' }], h: 'Put the carrier in quadrature', p: 'Switch the <b>90° Quad Piece</b> to <b>ON</b>. It adds a 90° length of line to the carrier feed, so the carrier arrives 90° late. The green phasors turn a quarter of a circle, and the sidebands now stand across the carrier instead of in line with it.</p><p>With perfect phasing both ends of a pair would now be equally strong, and <b>30 Hz mod</b> would read zero. It reads <b>7.4%</b>. That is the 15° error, now easy to see.' },
      { t: ['#sb2Btn', '.anglebar', '#blkWrap', '.readouts'], zone: [{ at: '#blkWrap svg', box: [26.3, 4, 16.8, 19.6], label: 'NW' }, { at: '#blkWrap svg', box: [82.1, 26.7, 16.8, 19.6], label: 'SE' }, { at: '#rdVarMod' }], h: 'One pair at a time', p: 'Each pair is checked on its own. Switch <b>SB2 feed</b> to <b>OFF</b>: SB2 now goes to a dummy load, and only the NW-SE pair radiates a sideband. Shift-click <b>▶</b> beside the radial four times, then press it five times, to put the aircraft on the <b>135° radial (SE)</b>, in line with that pair.</p><p>The <b>NW</b> and <b>SE</b> antennas are not equal, <b>1.12</b> and <b>0.97</b>, and <b>30 Hz mod</b> reads <b>7.4%</b>. Ignore the indicator for now: with one pair off, the pattern does not rotate.' },
      { t: ['ctl:phi', '#blkWrap', '.readouts'], zone: [{ at: '#blkWrap svg', box: [26.3, 4, 16.8, 19.6], label: 'NW' }, { at: '#blkWrap svg', box: [82.1, 26.7, 16.8, 19.6], label: 'SE' }, { at: '#rdVarMod' }], h: 'Adjust for zero', p: 'Press <b>▲</b> on <b>Sideband Phase</b> and watch <b>30 Hz mod</b> fall, to <b>2.5%</b> at −5° and <b>0.0%</b> at <b>0°</b>. The two antennas are now equal, <b>1.04</b> and <b>1.04</b>, and the indicator shows its flag because no 30 Hz variable is left. That is what you want here.</p><p>Go a few degrees past it and the modulation comes back. Return to <b>0°</b>: this pair is phased.' },
      { t: ['#sb1Btn', '#sb2Btn', 'ctl:rot', '.anglebar', '#blkWrap', '.readouts'], zone: [{ at: '#blkWrap svg', box: [82.1, 4, 16.8, 19.6], label: 'NE' }, { at: '#blkWrap svg', box: [26.3, 26.7, 16.8, 19.6], label: 'SW' }, { at: '#rdVarMod' }], h: 'The other pair', p: 'Switch <b>SB2 feed</b> back <b>ON</b> and <b>SB1 feed</b> to <b>OFF</b>. Hold <b>▶</b> on <b>Step rotation</b> until it reads <b>ρ = 180°</b>, where SB2 is at its largest. Then shift-click <b>◀</b> beside the radial nine times, to the <b>045° radial (NE)</b>.</p><p>The <b>NE</b> and <b>SW</b> antennas are equal, <b>1.04</b> and <b>1.04</b>, and <b>30 Hz mod</b> reads <b>0.0%</b>, so this pair is phased too.</p><p>In this sim one adjustment sets both pairs. On a real facility the two sideband lines can age differently, so one pair can be right while the other is off.' },
      { t: ['#quadBtn', '#sb1Btn', '.readouts', '#patSwitch', '#rotBtn'], zone: [{ at: '#rdVarMod' }], h: 'Back to normal', p: 'Switch <b>SB1 feed</b> to <b>ON</b> and the <b>90° Quad Piece</b> to <b>OFF</b>. <b>30 Hz mod</b> returns to <b>30.0%</b> and the flag goes away. Press <b>Radiation pattern</b> and switch <b>Pattern rotation</b> back <b>ON</b> to see the pattern turn again.</p><p>The same 15° error moved the normal reading by about 1%, but the quadrature reading by more than 7%. Near the right phase the normal reading hardly changes, while the quadrature reading drops to zero. That is why sidebands are phased in quadrature.' }
    ] },
    { title: 'Magnetic variation changes', steps: [
      { t: ['.pattern', '.readouts'], zone: [{ at: '#patternCanvas', box: [45.5, 6.6, 9, 6], label: 'Magnetic north' }], h: 'Magnetic variation', p: '<b>True north</b> is the direction to the geographic North Pole, the top of the earth’s spin axis; it is what maps and charts use for their grid. <b>Magnetic north</b> is the direction a compass needle points, toward the earth’s magnetic north pole. The two poles are in different places, and the magnetic pole slowly moves.</p><p>Magnetic variation, sometimes called <b>MAGVAR</b>, is the angle between true north and magnetic north, and it changes slowly over the years. VOR radials are measured in degrees clockwise from magnetic north, so when the variation changes, the facility azimuth has to be realigned to match (aka a MAGVAR change).', reset: true },
      { t: ['#crsAuto', '.ind'], zone: [{ at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }], h: 'Turn course AUTO off', p: 'Press <b>AUTO</b> under the aircraft indicator so it is switched off (no longer navy). The course now stays at <b>270</b>, the bearing to the VOR from the 090° radial, the way a pilot would set it. With the facility correctly aligned, the deviation bar is centered.' },
      { t: ['ctl:align', '.ind', '.readouts'], zone: [{ at: '#indCanvas', box: [33, 46.5, 34, 10], label: 'Deviation bar', dark: true }, { at: '#rdInd' }, { at: '#rdErr' }], h: 'A facility left on the old variation', p: 'Shift-click <b>▼</b> on <b>Azimuth Alignment</b> once, to <b>−5.0°</b>. This stands in for a facility still aligned to the old variation, 5° away from today’s magnetic north. The aircraft is still on the 090° radial, but the receiver measures <b>085°</b>, so the <b>Radial error</b> reads <b>−5.0°</b>. The deviation bar moves off center by one dot (half scale): the pilot would now be flying a course 5° off.' },
      { t: '.graph', zone: [{ at: '#graphCanvas', box: [4, 4, 44, 11], label: 'Lag' }], h: 'On the graph', p: 'The lag, marked by the orange arrow, is now <b>85°</b> instead of 90°: the blue variable has moved 5° closer to the green reference. Azimuth alignment changes the timing between the two 30 Hz signals. The antennas have not moved.' },
      { t: ['#crsAuto', '.anglebar', '.readouts'], zone: [{ at: '#rdErr' }], h: 'The same error all the way around', p: 'Press <b>AUTO</b> to switch course AUTO back on, so the course follows the aircraft around. Then move the aircraft to a few radials, for example <b>180°</b> and <b>315°</b>, and watch the <b>Radial measurement</b> tile. The radial error stays <b>−5.0°</b> everywhere: every radial has moved by the same amount.' },
      { t: ['ctl:align', '.readouts'], zone: [{ at: '#rdErr' }], h: 'Realign the azimuth', p: 'Press <b>▲</b> on <b>Azimuth Alignment</b> back to <b>0.0°</b> (or press <b>↺</b>). The radial error returns to <b>0.0°</b> on every radial.</p><p>On a real facility, a flight inspection confirms the realignment. It also needs a new reference ground check and a new monitor reference radial, so that the monitor watches the new alignment.' },
      { t: ['ctl:bal', '.anglebar', '.readouts'], zone: [{ at: '#rdErr' }], h: 'An error that realigning cannot fix', p: 'Compare that with a different fault. Shift-click <b>▲</b> on <b>SB1 / SB2 Balance</b> once, to <b>+10 %</b>, so the two sideband pairs are no longer equal. On the <b>090° radial</b> the error is <b>−5.7°</b>, on <b>180°</b> it is <b>+5.7°</b>, and on <b>135°</b>, halfway between, it is <b>0.0°</b>.</p><p>This is <b>quadrantal error</b>. It comes from unequal sideband power or phasing between the two pairs, so it has to be fixed there. Realigning would only move the error to other radials. Press <b>Reset all adjustments</b> when done.</p><p>Next en route and terminal sim: <a href="../dme/">Distance Measuring Equipment (DME) Simulation</a>.' }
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
