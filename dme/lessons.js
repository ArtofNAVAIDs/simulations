/* Guided lessons for the DME Simulation.
 * A slim panel, one step at a time. Each step points at (highlights) one or more parts of the page.
 * Lessons never change the simulation by themselves; the student makes every adjustment.
 * The only exception is the "Reset all adjustments" button that the student presses.
 */
(function () {
  'use strict';
  var REF = 'Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures before making any adjustment.';

  // t: what the pulsing orange box points at, one or a list: a CSS selector, "ctl:<key>" for a control row,
  // or "at:<name>|<label>" for a spot drawn on a canvas
  // (see region() in app.js), which gets the shared labeled box from ../common/zonebox.js. Readout cells box their whole row.
  var LESSONS = [
    { title: 'Measuring one distance', steps: [
      { t: '.pattern', h: 'Think of an echo', p: 'Shout toward a canyon wall and time the echo. The longer it takes, the farther away the wall is.</p><p>DME (Distance Measuring Equipment) works the same way, with one difference: the wall is a transponder, and it waits a fixed time before it answers. This lesson follows one question and one answer. Press the button above to start from nominal. <b>Full screen</b> shows every part at once.', reset: true },
      { t: ['chip:1', 'at:aircraft|Aircraft'], h: 'The aircraft asks', p: 'Press <b>1 Aircraft asks</b>. The aircraft sends an <b>interrogation</b>: two pulses, 12 µs apart (blue). Its clock starts on the first pulse.' },
      { t: ['chip:2', 'at:station|DME'], h: 'The DME checks', p: 'Press <b>2 DME checks</b>. The pair took about <b>124 µs</b> to cross 20 NM. The DME checks that the two pulses are 12 µs apart. With the wrong spacing, it would not answer.' },
      { t: ['chip:3', 'at:delay|Reply delay'], h: 'The DME waits', p: 'Press <b>3 DME waits</b>. The DME does not answer at once. The reply (green) goes out <b>50 µs</b> after the first pulse arrived. This is the <b>reply delay</b>. The reply also uses a different frequency: 978 MHz instead of 1041 MHz.' },
      { t: ['chip:4', 'at:total|Total time'], h: 'The reply arrives', p: 'Press <b>4 Reply arrives</b>. The clock stops on the first pulse of the reply, at <b>298.04 µs</b>. That is the trip out, the wait and the trip back, all together.' },
      { t: ['chip:5', 'at:eq|Distance', '.ind'], h: 'Find the distance', p: 'Press <b>5 Find distance</b>. Take away the 50 µs wait and <b>248.04 µs</b> of travel is left. Every nautical mile costs 12.36 µs, out and back, so 248.04 ÷ 12.36 = <b>20.07 NM</b>. The indicator shows <b>20.1</b>.' },
      { t: ['ctl:gd', '#rdGnd', '#rdHgt', '#rdSlant', '.ind'], h: 'Slant range, not ground distance', p: 'The aircraft is 20.0 NM away along the ground but reads 20.07 NM, because DME measures the straight line up to the aircraft.</p><p>Shift-click <b>▼</b> on <b>Ground distance</b> twice, to <b>0.0 NM</b>. The aircraft is now right overhead, and the indicator shows <b>1.6 NM</b>, not zero. That is its height, 10,000 ft. Press <b>↺</b> to go back to 20 NM.' }
    ] },
    { title: 'Reply delay error', steps: [
      { t: 'at:delaypane|Reply delay close-up', h: 'Why the delay matters', p: 'The aircraft always takes away 50 µs in X mode. It has no way of knowing how long the DME really waited, so any error in the reply delay becomes a distance error.</p><p>The close-up shows the delay, measured between the 50% points of the first pulses. On the scale below it, green is in tolerance and red is alarm.', reset: true },
      { t: ['ctl:dDelay', 'at:delaypane|Reply delay close-up', '#rdErr'], h: 'Still in tolerance', p: 'Press <b>▲</b> on <b>Reply Delay</b> twice, to <b>50.2 µs</b>. The marker is at the edge of the green band. Every aircraft now reads <b>98 ft</b> too far.' },
      { t: ['ctl:dDelay', 'at:delaypane|Reply delay close-up', '#rtMon'], h: 'Out of tolerance, no alarm', p: 'Go up to <b>50.5 µs</b>. The delay is out of tolerance and aircraft read <b>246 ft</b> too far, but the monitor still says <b>Normal</b>. Between the tolerance and the alarm point, only a measurement will show the problem.' },
      { t: ['ctl:dDelay', 'at:delaypane|Reply delay close-up', '#rtMon'], h: 'The monitor alarms', p: 'Press <b>▲</b> once more, to <b>50.6 µs</b>. This is the monitor alarm point, and the monitor shows <b>Alarm: delay</b>. The error is <b>295 ft</b>.' },
      { t: ['ctl:dDelay', '#rdInd', '#rdErr'], h: 'A number to remember', p: 'Go up to <b>51.0 µs</b>, one full microsecond late. The indicated distance is now <b>20.15 NM</b>, and the error is <b>492 ft</b>. As a rule of thumb, 1 µs of delay error is about 490 ft, or 0.08 NM.' },
      { t: ['ctl:gd', '#rdInd', '#rdErr'], h: 'The same at every distance', p: 'Shift-click <b>▲</b> on <b>Ground distance</b> four times, to <b>60.0 NM</b>. The distance changes, but the error is still <b>492 ft</b>. The wait is the same for every aircraft, near or far, so they all read wrong by the same amount.' },
      { t: ['ctl:dDelay', 'at:delaypane|Reply delay close-up', '#rdErr'], h: 'Too early', p: 'Now bring <b>Reply Delay</b> down to <b>49.4 µs</b>. The reply leaves too early, so aircraft read <b>295 ft</b> too near, and the monitor alarms again. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Search and track', steps: [
      { t: '.viewseg', h: 'Whose reply is it?', p: 'The aircraft hears every pulse pair the DME sends: its own replies, replies to other aircraft, and squitter. They all look alike. How does it find its own?</p><p>Press the button above, then press <b>Search and track</b>.', reset: true },
      { t: 'at:rows|One row = one sweep', h: 'One row for each sweep', p: 'Each row starts at the moment our aircraft sends an interrogation, and the newest row is at the bottom. Let a few rows build up. The teal pulses land in a different place every time, because every aircraft varies the timing of its interrogations a little. This is called <b>jitter</b>.' },
      { t: 'at:column|Our reply', h: 'Our reply lines up', p: 'The green pulses always land at the same time, about <b>298 µs</b> after our interrogation, so they form a straight column. That is the whole trick: our own reply is the one that keeps coming back at the same time.' },
      { t: ['#againBtn', 'at:gate|Range gate', '#rdMode'], h: 'The range gate searches', p: 'The aircraft cannot see the column at once. It checks one short window of time, the <b>range gate</b>. Press <b>New search</b> and watch the gate step outward from 0 NM. To find the reply quickly, the aircraft sends up to 150 pairs a second.' },
      { t: ['#nextEvt', '#stateChips', 'at:gatepane|Gate status'], h: 'Catch, then check', p: 'Press <b>Next event</b> until <b>Check</b> lights up. Something landed in the gate, so the gate stays put. If it was a random pulse, the next sweep has nothing there and the gate moves on.</p><p>Keep pressing until <b>Track</b> lights up. In this sim that takes five matching sweeps in a row.' },
      { t: ['#rdMode', '#rdInd', 'at:gate|Range gate'], h: 'Tracking', p: 'The gate is locked on our reply. The indicator changes to <b>TRK</b> and the distance appears, <b>20.07 NM</b>. The aircraft drops to about <b>27 pairs a second</b>. That leaves the DME more time to answer everyone else.' },
      { t: ['#nextEvt', '#rdMode', '#rdInd', 'at:gatepane|Gate status'], h: 'Memory', p: 'Press <b>Next event</b>. The DME sends its ident, so our replies stop. The distance does not drop out, because the aircraft holds it on <b>memory</b>. The same thing helps when a steep bank blocks the antenna for a moment. Press <b>Next event</b> again: the reply returns and tracking goes on.' },
      { t: ['ctl:pwr', '#nextEvt', '#rdInd'], h: 'When the reply does not return', p: 'Shift-click <b>▼</b> on <b>Peak Power</b> twice, to <b>0 W</b>, then press <b>Next event</b>. The aircraft goes on memory. Press <b>Next event</b> again: memory runs out, the flag shows, and the search starts over from 0 NM. Press <b>Reset all adjustments</b> when done.' }
    ] },
    { title: 'Ident and squitter priority', steps: [
      { t: '.rates', h: 'Three jobs, one transmitter', p: 'The DME sends three kinds of pulse pairs with one transmitter, so it needs an order of priority:</p><p><b>1.</b> Identification<br><b>2.</b> Distance replies<br><b>3.</b> Squitter, which fills in whatever is left', reset: true },
      { t: ['ctl:traffic', '#rtRep', '#rtSq', '#rtTot'], h: 'Squitter fills the gaps', p: 'Shift-click <b>▼</b> on <b>Other aircraft</b> once, to <b>0</b>. Only our aircraft is asking, so there are <b>27</b> replies a second and <b>1323</b> squitter pairs. Now shift-click <b>▲</b> four times, to <b>40</b>. Replies rise to <b>1107</b> and squitter falls to <b>243</b>. The total stays at <b>1350</b>.' },
      { t: ['ctl:traffic', '#rtSq', '#rtTot'], h: 'No room for squitter', p: 'Go up to <b>60</b> aircraft. Replies alone are now <b>1647</b> a second, more than 1350, so squitter drops to <b>0</b>. Replies come before squitter.' },
      { t: ['ctl:traffic', '#rtTot', '#rtAgr'], h: 'Too many aircraft', p: 'Hold <b>Shift</b> and hold down <b>▲</b> until it reads <b>210</b> or more. In this sim the DME stops at <b>5400</b> replies a second. <b>AGR</b> (Automatic Gain Reduction) turns the receiver down, so only the closest 200 aircraft are answered. Press <b>↺</b> on Other aircraft.' },
      { t: ['chip:3', 'at:delay|Reply delay'], h: 'Squitter stays off the reply', p: 'Press <b>3 DME waits</b>. Once the DME has accepted an interrogation, it blanks squitter for about <b>56 µs</b>. That is why no teal pulse ever lands between the interrogation and its reply.' },
      { t: ['#identPlay', '#rtId', '#rtRep', '#rtSq', '#rtTot', '#rdMode'], h: 'Ident comes first', p: 'Turn your sound on and press <b>▶ Hear</b>, then press <b>2 DME checks</b> under the side view. While the ident is keyed it replaces everything else: <b>2700</b> ident pulse pairs a second, no replies and no squitter. The aircraft holds its distance on memory.' },
      { t: ['#identBtn', '#rdInd'], h: 'No ident', p: 'Switch <b>Identification</b> to <b>OFF</b>. There is no flag, because the distance is still good. But without the ident the pilot cannot confirm the station and should not use it. Technicians remove the ident on purpose during maintenance to signal exactly that. Switch it back <b>ON</b>.</p><p>Next en route and terminal sim: <a href="../tacan/">TACAN Azimuth Simulation</a>, which builds on both the VOR and the DME.' }
    ] }
  ];
  var el = function (id) { return document.getElementById(id); };
  var panel = el('lessonPanel'), sel = el('lessonSel'), body = el('lessonBody'), btn = el('lessonBtn');
  var cur = 0, step = 0, boxes = [];

  LESSONS.forEach(function (l, i) { var o = document.createElement('option'); o.value = i; o.textContent = (i + 1) + '. ' + l.title; sel.appendChild(o); });

  // The pulsing orange boxes. A spot on a canvas gets the shared labeled box (ZoneBox). Every other target
  // gets a plain one; neighbors in the same column share it.
  function rectOf(t) {   // where a target is on screen now, or null while it is not showing
    var n, b, c, k;
    if (t.indexOf('at:') === 0) {
      c = window.DmeSim && window.DmeSim.region(t.slice(3).split('|')[0]); if (!c) return null;
      n = el(c[0]); b = n.getBoundingClientRect(); k = b.width / (parseFloat(n.getAttribute('data-w')) || b.width);
      return { left: b.left + c[1] * k, top: b.top + c[2] * k, right: b.left + (c[1] + c[3]) * k, bottom: b.top + (c[2] + c[4]) * k };
    }
    if (t.indexOf('ctl:') === 0) { n = el('val-' + t.slice(4)); n = n && n.closest('.ctl'); }
    else if (t.indexOf('chip:') === 0) n = el('stepChips').children[+t.slice(5) - 1];
    else n = document.querySelector(t);
    if (n && n.tagName === 'TD') n = n.closest('tr');
    if (n && n.classList.contains('txtoggle')) n = n.closest('.txon');
    if (!n || n.offsetParent === null) return null;
    b = n.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
  }
  function targets() { return [].concat(LESSONS[cur].steps[step].t); }
  function isSpot(t) { return t.indexOf('at:') === 0; }
  function zoneOf(t) {   // the same spot for ZoneBox: percent of the canvas, asked again 10 times a second
    var name = t.slice(3).split('|');
    return function () {
      var c = window.DmeSim && window.DmeSim.region(name[0]); if (!c) return null;
      var n = el(c[0]), w = +n.getAttribute('data-w'), h = +n.getAttribute('data-h');
      return { at: n, box: [100 * c[1] / w, 100 * c[2] / h, 100 * c[3] / w, 100 * c[4] / h], label: name[1] };
    };
  }
  function rects(list) {
    var out = [];
    (list || targets()).map(rectOf).filter(Boolean).sort(function (a, b) { return a.top - b.top; }).forEach(function (r) {
      var g = out.filter(function (g) { return r.left < g.right && r.right > g.left && r.top <= g.bottom + 8 && Math.abs(r.left - g.left) < 12; })[0];
      if (g) { g.left = Math.min(g.left, r.left); g.right = Math.max(g.right, r.right); g.bottom = Math.max(g.bottom, r.bottom); } else out.push(r);
    });
    return out;
  }
  function drawBoxes() {
    var rs = panel.hidden ? [] : rects(targets().filter(function (t) { return !isSpot(t); }));
    while (boxes.length > rs.length) boxes.pop().remove();
    rs.forEach(function (r, i) {
      var d = boxes[i];
      if (!d) { d = document.createElement('div'); d.className = 'lesson-hlbox'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); boxes.push(d); }
      var v = [r.left + window.scrollX - 6, r.top + window.scrollY - 6, r.right - r.left + 12, r.bottom - r.top + 12].map(Math.round).join(',');
      if (d.getAttribute('data-r') === v) return;
      d.setAttribute('data-r', v); v = v.split(',');
      d.style.left = v[0] + 'px'; d.style.top = v[1] + 'px'; d.style.width = v[2] + 'px'; d.style.height = v[3] + 'px';
    });
  }
  setInterval(function () { if (!panel.hidden || boxes.length) drawBoxes(); }, 100);   // follow layout and signal changes
  function place() {   // keep the panel off the boxed parts: use the side that covers the least of them
    panel.classList.remove('left', 'mid');
    var rs = rects(); if (panel.hidden || !rs.length || window.innerWidth <= 720) return;
    function covered() {
      var b = panel.getBoundingClientRect();
      return rs.reduce(function (sum, a) {
        return sum + Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
      }, 0);
    }
    var best = '', least = covered(); if (!least) return;
    ['left', 'mid'].forEach(function (c) {
      panel.classList.add(c); var v = covered(); panel.classList.remove(c);
      if (v < least) { least = v; best = c; }
    });
    if (best) panel.classList.add(best);
  }
  function reveal() {   // scroll so every boxed part shows if they fit, otherwise the first one
    var rs = rects(); if (!rs.length) return;
    var top = Math.min.apply(null, rs.map(function (r) { return r.top; })), bot = Math.max.apply(null, rs.map(function (r) { return r.bottom; })), H = window.innerHeight;
    if (window.innerWidth <= 720) H *= 0.6;   // on a phone the panel covers the lower part
    if (bot - top > H - 24) { var f = rectOf(targets()[0]) || rs[0]; top = f.top; bot = f.bottom; }
    if (top >= 8 && bot <= H - 8) return;
    var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: (top + bot) / 2 - H / 2, behavior: calm ? 'auto' : 'smooth' });
  }
  function show() {
    var L = LESSONS[cur], s = L.steps[step];
    var html = '';
    if (step === 0) html += '<p class="ref">' + REF + '</p>';
    if (s.reset) html += '<p><button type="button" id="lessonReset">Reset all adjustments</button></p>';
    html += '<h3>' + s.h + '</h3><p>' + s.p + '</p>';
    body.innerHTML = html; body.scrollTop = 0;
    if (s.reset) el('lessonReset').addEventListener('click', function () { if (window.DmeSim) window.DmeSim.lessonReset(); });
    el('lessonCount').textContent = 'Step ' + (step + 1) + ' of ' + L.steps.length;
    el('lessonBack').disabled = step === 0;
    el('lessonNext').textContent = step === L.steps.length - 1 ? (cur < LESSONS.length - 1 ? 'Next lesson ▶' : 'Finish') : 'Next ▶';
    drawBoxes(); window.ZoneBox.show(targets().filter(isSpot).map(zoneOf)); reveal();
    setTimeout(place, 400); setTimeout(place, 1100);   // again once the scrolling has settled
  }
  panel.tabIndex = -1;
  function open(o) {
    var inside = panel.contains(document.activeElement);
    panel.hidden = !o; btn.setAttribute('aria-expanded', String(o));
    if (o) { show(); panel.focus({ preventScroll: true }); }   // the panel is last on the page: bring the keyboard to it
    else { drawBoxes(); window.ZoneBox.clear(); if (inside) btn.focus(); }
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
