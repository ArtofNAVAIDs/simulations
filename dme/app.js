/* DME Simulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model
 * --------------
 * The aircraft interrogator sends a pulse pair (12 µs apart in X mode, 36 µs in Y mode). It travels
 * to the DME at the speed of light: 6.18 µs per nautical mile one way, 12.36 µs per NM out and back.
 * The transponder waits the reply delay (50 µs X, 56 µs Y, first pulse to first pulse) and sends a
 * reply pair (12 µs X, 30 µs Y). The aircraft measures the total time from its interrogation to the
 * reply, subtracts the nominal reply delay for the mode and divides by 12.36 µs/NM: that is the
 * slant range. A reply delay that is off nominal by d µs gives a distance error of d / 12.36 NM.
 * Time on screen is slowed down by the Animation speed (µs of real time per second on screen).
 */
(function () {
  'use strict';

  // ---- Tunable constants -------------------------------------------------
  var US_PER_NM = 6.18;               // one way; 12.36 µs per NM out and back
  var FT_PER_NM = 6076.12;
  var SPEEDS = [10, 25, 50, 100, 250, 500];   // µs of real time per second on screen
  var SPEED_NOM = 2;                  // 50 µs per second
  var PWR_NOM = 1000, PWR_MAX = 1250; // peak power (W); 1000 W en route is typical
  var TRACK_PPPS = 27, SEARCH_PPPS = 150, MAX_REPLIES = 2700, MAX_AC = 100;
  var DECODE_WIN = 1.0;               // sim: the aircraft decoder accepts reply spacing within ±1 µs of nominal
  var SEARCH_SWEEPS = 1;              // sweeps with a consistent reply before the interrogator goes to track
  var HISTORY = 8;                    // earlier sweeps kept on the graph
  var MODES = { X: { iSp: 12, rSp: 12, delay: 50 }, Y: { iSp: 36, rSp: 30, delay: 56 } };
  var DEF = { gd: 20, alt: 10000, traffic: 10, ch: 17, mode: 'X' };
  var COLORS = { int: '#1A52AD', rep: '#1A9940', res: '#007A81', obs: '#78350F', hi: '#C2410C', ink: '#1b2430', ident: '#7C3AED',
    muted: '#5b6675', grid: '#d5dbe3', navy: '#1F3264', oth: '#7fb0b4', warn: '#b35c00', alarm: '#C62828' };

  var el = function (id) { return document.getElementById(id); };
  function d2r(d) { return d * Math.PI / 180; }
  function sgn(v, dp) { var s = Math.abs(v).toFixed(dp); return (+s === 0 ? '' : v > 0 ? '+' : '−') + s; }
  function fmtFt(v) { return Math.round(v).toLocaleString('en-US') + ' ft'; }
  function nm(v, dp) { return v.toFixed(dp === undefined ? 2 : dp) + ' NM'; }

  // ---- Definitions used for tooltips -------------------------------------
  var TIPS = {
    interrogator: '<b>Interrogator.</b> The DME (Distance Measuring Equipment) unit in the aircraft. It transmits interrogation pulse pairs on one of 126 channels per mode (1025 to 1150 MHz) and measures the time until the reply comes back.',
    interrogation: '<b>Interrogation.</b> A pulse pair sent by the aircraft interrogator: 12 µs between the pulses in X mode, 36 µs in Y mode. The aircraft transmits it omnidirectionally, and it travels to the ground station at the speed of light.',
    transponder: '<b>DME transponder.</b> The ground station. It receives the aircraft interrogation pulses, waits the fixed reply delay, and generates reply pulse pairs on a frequency 63 MHz higher or lower than the interrogation frequency. Single channel: it is assigned one channel.',
    replydelay: '<b>Reply delay.</b> The fixed time the transponder waits after receiving an interrogation before it replies: <b>50.0 µs in X mode, 56.0 µs in Y mode</b>, first pulse to first pulse. The aircraft subtracts it from the total time. In tolerance: 49.8 to 50.2 µs (X), 55.8 to 56.2 µs (Y). Monitor alarm points: 49.4 / 50.6 µs (X), 55.4 / 56.6 µs (Y).',
    reply: '<b>Reply.</b> The pulse pair sent by the ground transponder after the reply delay: 12 µs between the pulses in X mode, 30 µs in Y mode.',
    k1236: '<b>12.36 µs per nautical mile.</b> Radio waves travel one nautical mile in about 6.18 µs. The interrogation goes out and the reply comes back, so every nautical mile of distance adds 12.36 µs to the round-trip time.',
    slant: '<b>Slant range.</b> The straight-line distance from the aircraft to the DME antenna, not the ground distance. Slant range = √(ground distance² + height²). Far from the station the two are almost the same; overhead the station the DME shows the aircraft height.',
    simadj: '<b>Simulation adjustments.</b> Controls for watching the simulation: start, stop, slow down or step the pulses, place the aircraft and set how many other aircraft are using the DME. They are not equipment settings.',
    run: '<b>Pulse animation.</b> Starts and stops the moving pulses. Real pulses cross 20 NM in about 124 µs; here they are slowed down so you can follow them.',
    tstep: '<b>Step time.</b> Steps the animation 5 µs at a time (stops it first); shift-click steps 1 µs. The readout is the time since the aircraft sent its interrogation. ↺ returns to the start of the sweep.',
    gdctl: '<b>Ground distance.</b> Sim only. The distance along the ground from the DME antenna to the point under the aircraft. You can also drag the aircraft in the side view, or use ◀ ▶ above it.',
    altctl: '<b>Altitude.</b> Sim only. Aircraft height above the DME antenna, in feet. Drag the aircraft up or down in the side view. Overhead the station, the DME shows the height (slant range), not zero.',
    traffic: '<b>Other aircraft.</b> Sim only. How many other aircraft are interrogating this DME at the same time, each at about 27 pulse pairs per second (ppps) while tracking. The DME can reply to up to 100 airborne interrogators at a time and limits its replies to 2700 ppps. Watch the squitter drop as the replies rise.',
    channel: '<b>Channel.</b> The DME uses 126 channels in each mode, X and Y (252 in all), from 962 to 1213 MHz in 1 MHz steps. The ground transponder is assigned one channel; the pilot selects the same channel, or tunes the paired VOR or ILS frequency. Channels 1 to 16 and 60 to 69 are not paired with a VOR or ILS frequency.',
    chctl: '<b>Channel number</b>, 1 to 126. Changing it sends the interrogator back to search until it finds the replies on the new channel.',
    modectl: '<b>Mode, X or Y.</b> Two pulse-coding schemes that double the channels from 126 to 252. X mode: interrogation and reply pulse pairs both 12 µs apart, reply delay 50 µs. Y mode: interrogation 36 µs apart, reply 30 µs apart, reply delay 56 µs. Measured second pulse to second pulse, the Y-mode delay is also 50 µs (56 − 36 + 30). X is the default.',
    fint: '<b>Interrogation frequency.</b> The aircraft transmits on it and the DME receives on it (the receive frequency): 1024 MHz + the channel number, 1025 to 1150 MHz in both modes.',
    frep: '<b>Reply frequency.</b> The DME transmits on it and the aircraft receives on it: 63 MHz higher or lower than the interrogation frequency, depending on the mode and band.',
    band: '<b>Band.</b> Low band: channels 1 to 63. High band: channels 64 to 126. In X mode the low band replies 63 MHz lower than the interrogation frequency and the high band 63 MHz higher. Y mode is the opposite.',
    pair: '<b>Paired VHF frequency.</b> Each DME channel from 17 to 59 and 70 to 126 is paired with a VOR or ILS localizer frequency (108.00 to 117.95 MHz), so tuning the VOR or ILS also selects the DME. Y channels add 0.05 MHz. Channels 1 to 16 and 60 to 69 are not paired with a VOR or ILS frequency.',
    xpdr: '<b>Transponder adjustments.</b> Settings of the ground transponder. Equipment agnostic, relative to nominal; orange means moved from nominal and red means past a monitor alarm point. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    c_pwr: '<b>Peak Power.</b> Transponder peak pulse power; 1000 W is typical en route (at least 500 W). Every reply, squitter and ident pulse pair is sent at this power. At 0 W nothing is transmitted, so the aircraft loses its distance.',
    c_delay: '<b>Reply Delay.</b> A real maintenance adjustment. The fixed time between receiving an interrogation and sending the reply (first pulse to first pulse): 50.0 µs in X mode, 56.0 µs in Y mode. The aircraft always subtracts the nominal value, so every 1 µs of error gives 1 ÷ 12.36 = 0.081 NM (about 490 ft) of distance error, at every distance. In tolerance: ±0.2 µs. Monitor alarm points: ±0.6 µs (49.4 / 50.6 µs X, 55.4 / 56.6 µs Y).',
    c_space: '<b>Reply Pulse Spacing.</b> Time between the two pulses of each reply pair: 12.0 µs in X mode, 30.0 µs in Y mode. In tolerance: ±0.2 µs. Monitor alarm points: ±0.4 µs (11.6 / 12.4 µs X, 29.6 / 30.4 µs Y). In this sim the aircraft decoder accepts spacing within ±1 µs of nominal; beyond that it does not recognize the reply and the indicator flags.',
    c_squit: '<b>Squitter rate.</b> The transponder produces just enough squitter to keep its output at 1350 pulse pairs per second (ppps); at least 850 ppps, low alarm at 850. The squitter pulse rate may be different depending on the manufacturer.',
    c_ident: '<b>Identification (ID) On / Off.</b> Every 30 seconds the DME transmits its identification in Morse code. Each ident group is two pulse pairs 100 µs apart, sent 1350 times per second, so the pilot hears a 1350 Hz tone. Dashes are 0.3 seconds and dots 0.1 seconds long. Priority: ident, distance replies, squitter. Switching it off does not flag the indicator, because the distance is still valid. Without the ident, though, the pilot cannot confirm the station and should not use it; technicians remove the ident on purpose during maintenance to signal exactly that.',
    identplay: '<b>Hear ident.</b> Plays an example identifier, TST, in Morse code at 1350 Hz, as a pilot would hear it. Turn your sound on. The sim also keys it silently every 30 seconds; watch for <b>IDENT</b> in the top right corner of the graph.',
    view: '<b>Interrogation and reply</b>, seen from the side. The DME antenna is on the left; the aircraft is at its ground distance and altitude. The <b>blue</b> pulse pair is the aircraft interrogation, the <b>green</b> pair the reply. The rings are the same pulses spreading in every direction, because both antennas are omnidirectional; the faint teal rings are squitter and replies to other aircraft. Drag the aircraft to move it.',
    posbox: 'The aircraft position: ground distance and altitude. Click it to return the aircraft to 20 NM at 10,000 ft.',
    aircraft: '<b>Aircraft.</b> Drag it left and right to change the ground distance, up and down to change the altitude, or use ◀ ▶ and the ← → keys (1 NM steps, shift ×10).',
    station: '<b>DME antenna</b> and ground transponder. The transponder receives the interrogation, waits the reply delay, and replies through the same antenna.',
    vexag: '<b>Height exaggerated.</b> At long ranges the height is drawn taller than true scale so the aircraft stays off the ground. The distances in the readouts are always true.',
    rings: '<b>Squitter and other replies.</b> Pulse pairs the transponder sends that are not for this aircraft: replies to other aircraft and squitter (random filler pulse pairs). They arrive at random times.',
    indicator: '<b>Aircraft DME indicator.</b> Generic DME display, as a pilot sees it. The top window shows the distance in nautical miles (slant range). Below it are the selected channel and the interrogator mode: <b>SRCH</b> (search) or <b>TRK</b> (track). The striped flag shows when there is no usable distance.',
    readouts: 'What the aircraft measures. Distance = (total time measured − reply delay) ÷ 12.36 µs per NM.',
    imode: '<b>Interrogator mode.</b> <b>Search:</b> the aircraft sends 120 to 150 pulse pairs per second (ppps) and looks for the replies that come back at a consistent delay (the stroboscopic process). <b>Track:</b> once it finds them, it drops to 22 to 30 (about 27) ppps.',
    gnd: '<b>Ground distance.</b> Distance along the ground from the DME antenna to the point under the aircraft.',
    hgt: '<b>Height.</b> Aircraft height above the DME antenna, in feet (1 NM = 6,076 ft).',
    travel: '<b>Travel time, out and back.</b> Time for the interrogation to reach the DME plus the time for the reply to come back: slant range × 12.36 µs per NM.',
    total: '<b>Total time measured.</b> From the aircraft interrogation to the reply, first pulse to first pulse: travel time out and back plus the transponder reply delay.',
    sub: '<b>Delay subtracted.</b> The aircraft subtracts the nominal reply delay for the mode, 50 µs X or 56 µs Y (first pulse to first pulse). It cannot know the actual delay of the transponder, so any reply delay error shows up as distance error.',
    indDist: '<b>Indicated distance.</b> (Total time measured − delay subtracted) ÷ 12.36 µs per NM. This is the slant range.',
    err: '<b>Distance error.</b> Indicated distance minus the actual slant range. It comes from reply delay error: (delay error ÷ 12.36) NM, the same at every distance.',
    rates: '<b>Transponder output</b>, in pulse pairs per second (ppps). Every time the DME transmitter fires, for any reason (monitor reply, aircraft reply, squitter, identification), it transmits a pulse pair.',
    rReplies: '<b>Distance replies.</b> Replies to aircraft interrogations, about 27 ppps for each aircraft in track. The DME limits the number of replies to 2700 pulse pair replies per second; more than that causes an unacceptable level of coincidental interrogations and replies.',
    squitter: '<b>Squitter.</b> If the interrogations do not generate enough replies to keep the minimum transmitter rate, the ground transponder generates pulse pairs, called squitter, at random times: just enough to keep 1350 ppps. As more aircraft interrogations are decoded, fewer squitter pulses are generated.',
    rTotal: '<b>Total pulse pairs.</b> Distance replies plus squitter. Normally 1350 ppps; it rises above that only when there are more than 1350 replies per second, up to the 2700 ppps limit.',
    agr: '<b>AGR, Automatic Gain Reduction.</b> If too many aircraft are interrogating, needing more than 2700 replies per second, the DME reduces its receiver sensitivity so that replies are limited to the closest 100 interrogators. AGR also reduces the sensitivity when continuous wave (CW) RF from a faulty aircraft interrogator would otherwise jam the DME.',
    monitor: '<b>Monitor.</b> Measures the transponder output, including reply delay, pulse spacing, transmitter rate (squitter) and power out. It shows <b>Alarm</b> when a value is at or past a monitor alarm point. This sim keeps transmitting in alarm so you can see the effect.',
    graph: '<b>Pulse timeline</b>, in microseconds (µs) from the moment the aircraft sends its interrogation. Top: what the aircraft transmits. Middle: what the DME receives and transmits. Bottom: what the aircraft receives. The trace builds up as time passes; the brown vertical cursor is the present moment.',
    persist: '<b>Keep earlier sweeps.</b> Shows the pulses from the last few interrogations faintly. Squitter and replies to other aircraft land at random times, but the reply to this aircraft always lands at the same time after its interrogation. That is how the aircraft picks out its own reply (the stroboscopic process).',
    zoom: '<b>Reply pulse pair, zoomed.</b> Pulse shapes are Gaussian. Width 3.5 µs, measured at the half-amplitude (50%) points (3.0 to 4.0 µs). Rise and decay time 2.5 µs, from 10% to 90% (1.5 to 3.0 µs). Spacing between the two pulses: 12 µs X, 30 µs Y.',
    intpulse: '<b>Interrogation pulse pair</b> from the aircraft (blue).',
    reppulse: '<b>Reply pulse pair</b> to this aircraft (green).',
    identpulses: '<b>Ident pulses.</b> While the ident is keyed (during each Morse dot or dash), the transponder sends ident groups, two pulse pairs 100 µs apart, 1350 times a second, in place of squitter. Shown in purple.',
    resetall: '<b>Reset all adjustments.</b> Returns every transponder setting to nominal, switches the identification and the animation back on, sets channel 17X, returns the aircraft to 20 NM at 10,000 ft with 10 other aircraft, and restarts the sweep. It is highlighted whenever anything is off nominal, and greyed out when everything is nominal.'
  };
  TIPS.speed = '<b>Animation speed.</b> How many microseconds (µs) of real time pass for each second on screen. At the default 50 µs per second, time runs 20,000 times slower than real life.';

  // ---- State -------------------------------------------------------------
  var CONTROLS = [
    { key: 'pwr', short: 'power', name: 'Peak Power', tip: 'c_pwr', min: 0, max: PWR_MAX, step: 50, nominal: PWR_NOM,
      fmt: function (v) { return v.toFixed(0) + ' W'; }, alarm: function (v) { return v < 500; } },
    { key: 'dDelay', short: 'delay', name: 'Reply Delay', tip: 'c_delay', min: -3, max: 3, step: 0.1, nominal: 0,
      fmt: function (v) { return (MODES[state.mode].delay + v).toFixed(1) + ' µs'; }, alarm: function (v) { return Math.abs(v) > 0.6 - 1e-9; } },
    { key: 'dSpace', short: 'spacing', name: 'Reply Pulse Spacing', tip: 'c_space', min: -3, max: 3, step: 0.1, nominal: 0,
      fmt: function (v) { return (MODES[state.mode].rSp + v).toFixed(1) + ' µs'; }, alarm: function (v) { return Math.abs(v) > 0.4 - 1e-9; } },
    { key: 'squit', short: 'squitter', name: 'Squitter', tip: 'c_squit', min: 0, max: 1500, step: 50, nominal: 1350,
      fmt: function (v) { return v.toFixed(0) + ' ppps'; }, alarm: function (v) { return v < 850; } }
  ];
  function makeTx() {
    var t = { ident: true };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = makeTx();
  var state = { gd: DEF.gd, alt: DEF.alt, traffic: DEF.traffic, ch: DEF.ch, mode: DEF.mode, running: true, speed: SPEED_NOM,
    t: 0, persist: true, zoom: true, search: 0 };

  // Other aircraft: fixed pseudo-random slant ranges (0 to 200 NM), so AGR always drops the same ones
  var OTHERS = (function () { var a = [], s = 12345; for (var i = 0; i < 200; i++) { s = (s * 16807) % 2147483647; a.push(3 + 197 * s / 2147483647); } return a; })();

  // ---- Model -------------------------------------------------------------
  function channelInfo() {
    var n = state.ch, fi = 1024 + n, low = n <= 63, fr;
    if (state.mode === 'X') fr = low ? fi - 63 : fi + 63; else fr = low ? fi + 63 : fi - 63;
    var vhf = null;
    if (n >= 17 && n <= 59) vhf = 108.0 + 0.1 * (n - 17);
    else if (n >= 70) vhf = 112.3 + 0.1 * (n - 70);
    if (vhf !== null && state.mode === 'Y') vhf += 0.05;
    var kind = '';
    if (vhf !== null) kind = vhf < 112 && Math.floor(Math.round(vhf * 100) / 10) % 2 === 1 ? 'ILS localizer' : 'VOR';
    return { fi: fi, fr: fr, low: low, vhf: vhf, kind: kind, name: n + state.mode };
  }
  function compute() {
    var m = MODES[state.mode], h = state.alt / FT_PER_NM, slant = Math.hypot(state.gd, h);
    var r = { m: m, h: h, slant: slant, oneWay: slant * US_PER_NM, delay: m.delay + tx.dDelay, rSp: m.rSp + tx.dSpace, why: '' };
    r.travel = 2 * r.oneWay; r.total = r.travel + r.delay;
    r.los = 1.23 * Math.sqrt(state.alt) + 7;          // radio line of sight, NM (antenna about 30 ft up)
    r.inLos = state.gd <= r.los;
    var closer = 0; for (var i = 0; i < state.traffic; i++) if (OTHERS[i] < slant) closer++;
    r.agr = state.traffic + 1 > MAX_AC;
    r.served = closer < MAX_AC;
    r.pwrOn = tx.pwr > 0;
    r.replyTx = r.pwrOn && r.inLos && r.served;       // the DME replies to this aircraft
    r.decodes = Math.abs(tx.dSpace) <= DECODE_WIN + 1e-9;
    var ac = Math.min(state.traffic + (r.inLos ? 1 : 0), MAX_AC);
    r.replies = r.pwrOn ? Math.min(MAX_REPLIES, ac * TRACK_PPPS) : 0;
    r.squit = r.pwrOn ? Math.max(0, tx.squit - r.replies) : 0;
    r.outTotal = r.replies + r.squit;
    r.short = !r.pwrOn ? 'no reply' : !r.inLos ? 'line of sight' : !r.served ? 'AGR' : !r.decodes ? 'spacing' : '';
    if (!r.pwrOn) r.why = 'no reply: transmitter at 0 W';
    else if (!r.inLos) r.why = 'no reply: below line of sight';
    else if (!r.served) r.why = 'no reply: AGR, not among the closest 100';
    else if (!r.decodes) r.why = 'reply spacing not recognized';
    r.valid = r.replyTx && r.decodes;
    r.locked = r.valid && state.search <= 0;
    r.ind = (r.total - m.delay) / (2 * US_PER_NM);
    r.err = r.ind - slant;
    // sweep length on the graph: a little past the reply
    r.tMax = niceUp(Math.max(r.total + m.rSp + 25, 120) * 1.08);
    r.mon = [];
    CONTROLS.forEach(function (c) { if (c.alarm && c.alarm(tx[c.key])) r.mon.push(c.short); });
    return r;
  }
  function niceUp(v) { var p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; return (f <= 1 ? 1 : f <= 1.5 ? 1.5 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 3 ? 3 : f <= 4 ? 4 : f <= 5 ? 5 : f <= 6 ? 6 : f <= 8 ? 8 : 10) * p; }

  // ---- Random pulses (squitter and replies to other aircraft), one set per sweep ----
  var sweep = { ev: [], n: 0 }, history = [];
  function newSweep(r) {
    var rate = (r.outTotal - (r.replyTx ? TRACK_PPPS : 0)) / 1e6, ev = [], t = -r.oneWay - 40;
    if (rate > 0) while (true) { t += -Math.log(1 - Math.random()) / rate; if (t > r.tMax) break; ev.push(t); }
    sweep = { ev: ev, n: sweep.n + 1 };
  }
  function clearHistory() { history = []; }

  // ---- Canvas helpers ----------------------------------------------------
  var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  function setup(id) {
    var c = el(id), w = c.width, h = c.height;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, ctx: ctx, w: w, h: h };
  }
  function clear(cv) { cv.ctx.clearRect(0, 0, cv.w, cv.h); }
  function text(ctx, s, x, y, o) {
    o = o || {};
    ctx.font = (o.bold ? '700 ' : '') + (o.size || 12) + 'px Arial, Helvetica, sans-serif';
    ctx.fillStyle = o.color || COLORS.ink; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function label(ctx, s, x, y, o) {   // text on a white backing
    o = o || {}; ctx.font = (o.bold ? '700 ' : '') + (o.size || 12) + 'px Arial, Helvetica, sans-serif';
    var w = ctx.measureText(s).width, al = o.align || 'left', lx = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x;
    ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillRect(lx - 3, y - (o.size || 12) + 1, w + 6, (o.size || 12) + 4);
    text(ctx, s, x, y, o);
  }
  var vw = setup('viewCanvas'), ind = setup('indCanvas'), gr = setup('graphCanvas');

  // ---- Side view ---------------------------------------------------------
  var VG = { x0: 58, gy: 392, right: 528, top: 46 };
  var VIEWS = [5, 10, 20, 30, 50, 75, 100, 150, 200, 250];
  var EXAGS = [1, 2, 5, 10, 20, 50];
  var lockedView = null;
  function viewGeom() {
    if (lockedView) return lockedView;
    var need = Math.max(state.gd * 1.1, 5, 1.8 * state.alt / FT_PER_NM), v = VIEWS[VIEWS.length - 1];
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i] >= need) { v = VIEWS[i]; break; }
    // height exaggeration: chosen from the present altitude so the aircraft sits well above the ground
    var sx = (VG.right - VG.x0) / v, ex = 1, hh = Math.max(state.alt, 5000) / FT_PER_NM, room = VG.gy - VG.top - 20;
    EXAGS.forEach(function (e) { if (hh * sx * e <= room * 0.55) ex = e; });
    return { v: v, sx: sx, ex: ex };
  }
  function acPos(g) { return [VG.x0 + state.gd * g.sx, VG.gy - (state.alt / FT_PER_NM) * g.sx * g.ex]; }
  var ANT_H = 26;   // antenna drawn height (px)
  function drawView(r) {
    var ctx = vw.ctx, W = vw.w, H = vw.h, g = viewGeom(), i, x, y; clear(vw);
    var A = acPos(g), S = [VG.x0, VG.gy - ANT_H], t = state.t;
    // sky and ground
    var sky = ctx.createLinearGradient(0, 0, 0, VG.gy); sky.addColorStop(0, '#eef4fb'); sky.addColorStop(1, '#fbfcfe');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, VG.gy);
    ctx.fillStyle = '#e4e8dc'; ctx.fillRect(0, VG.gy, W, H - VG.gy);
    ctx.strokeStyle = '#9aa38f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, VG.gy); ctx.lineTo(W, VG.gy); ctx.stroke();
    // distance scale along the ground
    var stepNM = g.v / 5;
    for (i = 0; i <= 5; i++) {
      x = VG.x0 + i * stepNM * g.sx;
      ctx.strokeStyle = '#9aa38f'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, VG.gy); ctx.lineTo(x, VG.gy + 6); ctx.stroke();
      text(ctx, (i * stepNM).toFixed(stepNM < 1 ? 1 : 0) + (i === 5 ? ' NM' : ''), x, VG.gy + 19, { align: 'center', size: 11, color: COLORS.muted });
    }
    if (g.ex > 1) label(ctx, 'Height drawn ×' + g.ex, W - 10, 20, { align: 'right', size: 11, color: COLORS.muted });

    // the clip keeps rings inside the sky
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, VG.gy); ctx.clip();
    // rings are drawn as circles, scaled along the slant line so a ring reaches the other antenna
    // exactly when the pulse does (also when the height is exaggerated)
    var pxNM = r.slant > 0.05 ? Math.hypot(A[0] - S[0], A[1] - S[1]) / r.slant : g.sx;
    function ring(cx, cy, rNM, col, alpha, lw) {
      if (rNM <= 0) return;
      ctx.strokeStyle = col; ctx.globalAlpha = alpha; ctx.lineWidth = lw || 2;
      ctx.beginPath(); ctx.arc(cx, cy, rNM * pxNM, 0, 2 * Math.PI); ctx.stroke(); ctx.globalAlpha = 1;
    }
    var maxR = 1.6 * Math.hypot(vw.w, vw.h) / pxNM;
    // squitter and other replies: faint rings from the station
    sweep.ev.forEach(function (te) {
      [0, r.m.rSp].forEach(function (off) { var rr = (t - te - off) / US_PER_NM; if (rr > 0 && rr < maxR) ring(S[0], S[1], rr, COLORS.oth, 0.45, 1.5); });
    });
    // interrogation rings from the aircraft
    [0, r.m.iSp].forEach(function (off) { var rr = (t - off) / US_PER_NM; if (rr > 0 && rr < maxR) ring(A[0], A[1], rr, COLORS.int, 0.3, 2); });
    // reply rings from the station
    var tRep = r.oneWay + r.delay;
    if (r.replyTx) [0, r.rSp].forEach(function (off) { var rr = (t - tRep - off) / US_PER_NM; if (rr > 0 && rr < maxR) ring(S[0], S[1], rr, COLORS.rep, 0.3, 2); });
    ctx.restore();

    // right triangle: ground distance, height, slant range
    var foot = [A[0], VG.gy];
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#8a94a3'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(foot[0], foot[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = COLORS.res; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(S[0], S[1]); ctx.lineTo(A[0], A[1]); ctx.stroke();

    // pulses travelling along the slant line (each about 3.5 µs long)
    var L = r.oneWay;
    function along(frac) { return [S[0] + (A[0] - S[0]) * frac, S[1] + (A[1] - S[1]) * frac]; }
    function pulse(tc, fromAircraft, col) {   // tc: time since this pulse left its antenna
      if (tc < 0 || tc > L + 3.5) return;
      var a = Math.max(0, tc - 3.5) / L, b = Math.min(1, tc / L);
      if (fromAircraft) { a = 1 - a; b = 1 - b; }
      var p = along(a), q = along(b), len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (len < 7) { var mid = along((a + b) / 2), ux = (A[0] - S[0]), uy = (A[1] - S[1]), ul = Math.hypot(ux, uy) || 1; p = [mid[0] - 3.5 * ux / ul, mid[1] - 3.5 * uy / ul]; q = [mid[0] + 3.5 * ux / ul, mid[1] + 3.5 * uy / ul]; }
      ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.lineCap = 'butt';
    }
    pulse(t, true, COLORS.int); pulse(t - r.m.iSp, true, COLORS.int);
    if (r.replyTx) { pulse(t - tRep, false, COLORS.rep); pulse(t - tRep - r.rSp, false, COLORS.rep); }

    // labels on the triangle
    var mid = along(0.5), ang = Math.atan2(A[1] - S[1], A[0] - S[0]);
    ctx.save(); ctx.translate(mid[0], mid[1]); if (Math.abs(ang) > Math.PI / 2) ang += Math.PI; ctx.rotate(ang);
    label(ctx, 'Slant range ' + nm(r.slant), 0, -9, { align: 'center', bold: true, size: 12, color: COLORS.res }); ctx.restore();
    if (A[0] - VG.x0 > 90) label(ctx, 'Ground distance ' + nm(state.gd, 1), (VG.x0 + A[0]) / 2, VG.gy - 6, { align: 'center', size: 11, color: COLORS.muted });
    if (VG.gy - A[1] > 30) label(ctx, fmtFt(state.alt), A[0] + (A[0] > W - 90 ? -8 : 8), (A[1] + VG.gy) / 2 + 4, { align: A[0] > W - 90 ? 'right' : 'left', size: 11, color: COLORS.muted });

    // station: shelter and antenna
    ctx.fillStyle = '#d9dee6'; ctx.strokeStyle = '#6b7480'; ctx.lineWidth = 1.2;
    ctx.fillRect(VG.x0 - 40, VG.gy - 18, 26, 18); ctx.strokeRect(VG.x0 - 40, VG.gy - 18, 26, 18);
    text(ctx, 'DME', VG.x0 - 27, VG.gy - 6, { align: 'center', size: 9, bold: true, color: COLORS.navy });
    ctx.strokeStyle = '#6b7480'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(VG.x0, VG.gy); ctx.lineTo(VG.x0, S[1] + 8); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(S[0] - 4, S[1] + 9); ctx.lineTo(S[0] - 3, S[1] - 6); ctx.quadraticCurveTo(S[0], S[1] - 10, S[0] + 3, S[1] - 6); ctx.lineTo(S[0] + 4, S[1] + 9); ctx.closePath(); ctx.fill(); ctx.stroke();

    // the transponder waiting the reply delay: a ring that fills
    var tRx1 = r.oneWay, msg = '';
    if (r.inLos && t >= tRx1) {
      if (!r.replyTx) msg = !r.pwrOn ? 'Transmitter off (0 W): no reply' : 'AGR: not among the closest 100, no reply';
      else if (t < tRep) {
        var f = (t - tRx1) / r.delay;
        ctx.strokeStyle = '#d5dbe3'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(S[0], S[1], 16, 0, 2 * Math.PI); ctx.stroke();
        ctx.strokeStyle = COLORS.hi; ctx.beginPath(); ctx.arc(S[0], S[1], 16, -Math.PI / 2, -Math.PI / 2 + f * 2 * Math.PI); ctx.stroke();
        msg = 'Reply delay: ' + (t - tRx1).toFixed(1) + ' of ' + r.delay.toFixed(1) + ' µs';
      }
    }
    if (!r.inLos && t >= tRx1) msg = 'Below line of sight: the DME does not hear the interrogation';
    if (msg) label(ctx, msg, VG.x0 - 30, S[1] - 26, { size: 12, bold: true, color: msg.indexOf('Reply delay') === 0 ? COLORS.hi : COLORS.alarm });

    // aircraft (side view, nose toward the station)
    drawPlane(ctx, A[0], A[1]);
    var tArr = tRep + r.oneWay;
    if (r.replyTx && t >= tArr && t < tArr + 0.35 * r.tMax) {
      var ok = r.decodes;
      ctx.strokeStyle = ok ? COLORS.rep : COLORS.alarm; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(A[0], A[1], 20, 0, 2 * Math.PI); ctx.stroke();
      var tx2 = ok ? 'Reply received at ' + r.total.toFixed(1) + ' µs' : 'Reply spacing not recognized';
      label(ctx, tx2, Math.min(Math.max(A[0], 110), W - 110), Math.max(A[1] - 28, 60), { align: 'center', bold: true, size: 12, color: ok ? COLORS.rep : COLORS.alarm });
    }
    // clock
    label(ctx, 'Time since interrogation: ' + t.toFixed(1) + ' µs', 8, 18, { size: 12, color: COLORS.muted });
  }
  function drawPlane(ctx, x, y) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = COLORS.obs; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
    // fuselage (nose left), tail fin, wing
    ctx.beginPath(); ctx.moveTo(-17, 0); ctx.quadraticCurveTo(-15, -4, -8, -4); ctx.lineTo(12, -3.5); ctx.lineTo(17, -12); ctx.lineTo(20, -12);
    ctx.lineTo(19, -2); ctx.lineTo(20, 1.5); ctx.lineTo(-8, 3.5); ctx.quadraticCurveTo(-15, 3.5, -17, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(7, 0); ctx.lineTo(2, 7); ctx.lineTo(-1, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E7C9A9'; ctx.beginPath(); ctx.ellipse(-11, -3, 3, 1.6, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.restore();
  }

  // ---- Graph: pulse timeline ---------------------------------------------
  var LANES = [
    { y: 86, name: 'Aircraft transmits', sub: function (ci) { return 'interrogation, ' + ci.fi + ' MHz'; } },
    { y: 166, name: 'DME receives, replies', sub: function () { return 'after the reply delay'; } },
    { y: 246, name: 'Aircraft receives', sub: function (ci) { return 'reply, ' + ci.fr + ' MHz'; } }
  ];
  var PH = 40;          // pulse height (px)
  var SIG = 3.5 / 2.3548;   // Gaussian sigma for a 3.5 µs width at the 50% points
  function drawGraph(r) {
    var ctx = gr.ctx, W = gr.w, H = gr.h, i, x; clear(gr);
    var ci = channelInfo(), x0 = 150, x1 = state.zoom ? W - 262 : W - 16, T = r.tMax, cur = state.t;
    function X(t) { return x0 + (x1 - x0) * t / T; }
    var pxPerUs = (x1 - x0) / T;
    // time grid
    var tick = niceUp(T / 8); if (T / tick < 5) tick /= 2;
    ctx.lineWidth = 1;
    for (var tt = 0; tt <= T + 1e-6; tt += tick) {
      x = X(tt); ctx.strokeStyle = '#e6eaf0'; ctx.beginPath(); ctx.moveTo(x, 44); ctx.lineTo(x, H - 26); ctx.stroke();
      text(ctx, String(+tt.toFixed(1)), x, H - 12, { align: 'center', size: 11, color: COLORS.muted });
    }
    text(ctx, 'µs since the interrogation', x1, H - 1, { align: 'right', size: 10, color: COLORS.muted });
    // lanes
    LANES.forEach(function (ln) {
      ctx.strokeStyle = '#b9c3d0'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, ln.y); ctx.lineTo(x1, ln.y); ctx.stroke();
      text(ctx, ln.name, 10, ln.y - 16, { size: 12, bold: true, color: COLORS.navy });
      text(ctx, ln.sub(ci), 10, ln.y - 2, { size: 11, color: COLORS.muted });
    });
    function gpulse(t0, lane, col, amp, alpha) {   // Gaussian pulse centered 1.75 µs after its start (t0 = 50% leading edge)
      var c = t0 + 1.75, y0 = LANES[lane].y, a = PH * (amp || 1);
      if (c + 4 * SIG < 0 || c - 4 * SIG > T) return;
      ctx.globalAlpha = alpha === undefined ? 1 : alpha; ctx.strokeStyle = col; ctx.fillStyle = col;
      if (pxPerUs * 3.5 < 3) { x = X(c); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 - a); ctx.stroke(); ctx.globalAlpha = 1; return; }
      ctx.beginPath(); ctx.moveTo(X(c - 4 * SIG), y0);
      for (var k = -40; k <= 40; k++) { var tk = c + k * SIG / 10; ctx.lineTo(X(tk), y0 - a * Math.exp(-0.5 * Math.pow((tk - c) / SIG, 2))); }
      ctx.lineTo(X(c + 4 * SIG), y0); ctx.closePath();
      ctx.globalAlpha *= 0.85; ctx.fill(); ctx.globalAlpha = 1;
    }
    function pair(t0, sp, lane, col, amp, alpha) { gpulse(t0, lane, col, amp, alpha); gpulse(t0 + sp, lane, col, amp, alpha); }
    var tRep = r.oneWay + r.delay, tArr = r.total, pw = Math.sqrt(tx.pwr / PWR_NOM);
    // earlier sweeps (faint): the random pulses scatter, this aircraft's reply stacks up
    if (state.persist) history.forEach(function (hs) {
      hs.ev.forEach(function (te) { pair(te, r.m.rSp, 1, COLORS.oth, pw, 0.22); pair(te + r.oneWay, r.m.rSp, 2, COLORS.oth, 0.75 * pw, 0.22); });
      if (hs.rep) pair(tArr, r.rSp, 2, COLORS.rep, 0.75 * pw, 0.22);
    });
    // the present sweep: full color up to the cursor, faint after it
    function pass(fn) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0 - 10, 0, X(cur) - x0 + 10, H); ctx.clip(); fn(); ctx.restore();
    }
    pass(function () {
      pair(0, r.m.iSp, 0, COLORS.int, 1);
      if (r.inLos) pair(r.oneWay, r.m.iSp, 1, COLORS.int, 0.55);
      sweep.ev.forEach(function (te) { pair(te, r.m.rSp, 1, COLORS.oth, pw, 0.8); pair(te + r.oneWay, r.m.rSp, 2, COLORS.oth, 0.75 * pw, 0.8); });
      if (r.replyTx) { pair(tRep, r.rSp, 1, COLORS.rep, pw); pair(tArr, r.rSp, 2, r.decodes ? COLORS.rep : COLORS.alarm, 0.75 * pw); }
      // ident groups while keyed: two pulse pairs 100 µs apart, 1350 groups per second
      if (identState(performance.now()) === 2) {
        for (var tk = 37 - 1e6 / 1350; tk < T; tk += 1e6 / 1350) {
          [0, 100].forEach(function (o) { pair(tk + o, r.m.rSp, 1, COLORS.ident, pw); pair(tk + o + r.oneWay, r.m.rSp, 2, COLORS.ident, 0.75 * pw); });
        }
      }
    });
    // propagation arrows and the timing brackets (once the time has passed them)
    ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
    function arrow(ta, la, tb, lb, col) {
      ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(X(ta), LANES[la].y + 3); ctx.lineTo(X(tb), LANES[lb].y - PH * 0.6 - 3); ctx.stroke();
    }
    if (r.inLos && cur >= r.oneWay) arrow(0, 0, r.oneWay, 1, COLORS.int);
    if (r.replyTx && cur >= tArr) arrow(tRep, 1, tArr, 2, COLORS.rep);
    ctx.setLineDash([]);
    function bracket(ta, tb, y, col, s) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(X(ta), y - 5); ctx.lineTo(X(ta), y + 5); ctx.moveTo(X(ta), y); ctx.lineTo(X(tb), y); ctx.moveTo(X(tb), y - 5); ctx.lineTo(X(tb), y + 5); ctx.stroke();
      var mx = (X(ta) + X(tb)) / 2; ctx.font = '700 11px Arial'; var w = ctx.measureText(s).width;
      mx = Math.max(x0 + w / 2, Math.min(x1 - w / 2, mx));
      label(ctx, s, mx, y + 4, { align: 'center', bold: true, size: 11, color: col });
    }
    if (r.replyTx && cur >= tRep) bracket(r.oneWay, tRep, LANES[1].y + 12, COLORS.hi, 'Reply delay ' + r.delay.toFixed(1) + ' µs');
    if (r.replyTx && r.decodes && cur >= tArr) bracket(0, tArr, LANES[2].y + 12, COLORS.res, 'Total time measured ' + r.total.toFixed(1) + ' µs');
    // the equation
    var eq;
    if (r.replyTx && r.decodes && cur >= tArr) eq = 'Distance = (' + r.total.toFixed(1) + ' µs − ' + r.m.delay.toFixed(1) + ' µs) ÷ 12.36 µs/NM = ' + nm(r.ind);
    else if (r.replyTx && !r.decodes && cur >= tArr) eq = 'Reply pulse spacing ' + r.rSp.toFixed(1) + ' µs is not recognized: no distance';
    else if (!r.replyTx) eq = 'No reply to this aircraft (' + r.why.replace('no reply: ', '') + ')';
    else eq = 'Waiting for the reply…';
    text(ctx, eq, x0, 22, { size: 14, bold: true, color: !r.replyTx || (!r.decodes && cur >= tArr) ? COLORS.alarm : cur >= tArr ? COLORS.res : COLORS.muted });
    // ident label
    var idk = identState(performance.now());
    if (idk) text(ctx, 'IDENT TST (1350 Hz)', x1, 22, { align: 'right', size: 11, bold: true, color: idk === 2 ? COLORS.ident : 'rgba(124,58,237,.4)' });
    // present moment
    x = X(Math.min(cur, T)); ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, H - 26); ctx.stroke();
    if (state.zoom) drawZoom(ctx, W - 246, 34, 236, H - 44, r);
  }
  function drawZoom(ctx, zx, zy, zw, zh, r) {
    ctx.fillStyle = '#f7f9fc'; ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.fillRect(zx, zy, zw, zh); ctx.strokeRect(zx, zy, zw, zh);
    text(ctx, 'Reply pulse pair (zoomed)', zx + 8, zy + 16, { size: 12, bold: true, color: COLORS.navy });
    var sp = r.rSp, t0 = -4, t1 = sp + 7.5, px0 = zx + 12, px1 = zx + zw - 10, yb = zy + zh - 34, A = zh - 86;
    function X(t) { return px0 + (px1 - px0) * (t - t0) / (t1 - t0); }
    function Y(f) { return yb - A * f; }
    // reference levels
    [[0.1, '10%'], [0.5, '50%'], [0.9, '90%']].forEach(function (lv) {
      ctx.strokeStyle = '#c3cbd6'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(px0, Y(lv[0])); ctx.lineTo(px1, Y(lv[0])); ctx.stroke(); ctx.setLineDash([]);
      text(ctx, lv[1], px1, Y(lv[0]) - 2, { align: 'right', size: 9, color: COLORS.muted });
    });
    ctx.strokeStyle = '#8a94a3'; ctx.beginPath(); ctx.moveTo(px0, yb); ctx.lineTo(px1, yb); ctx.stroke();
    var col = r.decodes ? COLORS.rep : COLORS.alarm;
    [1.75, 1.75 + sp].forEach(function (c) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
      for (var k = 0; k <= 120; k++) { var t = c - 4 * SIG + k * 8 * SIG / 120; var f = Math.exp(-0.5 * Math.pow((t - c) / SIG, 2)); if (k) ctx.lineTo(X(t), Y(f)); else ctx.moveTo(X(t), Y(f)); }
      ctx.stroke();
    });
    // width at 50% on the first pulse, rise 10% to 90% marked by its two crossings
    var half = 1.75, a10 = 1.75 - SIG * Math.sqrt(2 * Math.log(10)), a90 = 1.75 - SIG * Math.sqrt(2 * Math.log(10 / 9));
    ctx.strokeStyle = COLORS.navy; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0.5)); ctx.lineTo(X(3.5), Y(0.5)); ctx.stroke();
    text(ctx, 'Width 3.5 µs', X(half), Y(1) - 6, { align: 'center', size: 10, bold: true, color: COLORS.navy });
    ctx.strokeStyle = COLORS.hi; ctx.beginPath(); ctx.moveTo(X(a10), Y(0.1)); ctx.lineTo(X(a10), yb + 8); ctx.moveTo(X(a90), Y(0.9)); ctx.lineTo(X(a90), yb + 8); ctx.stroke();
    text(ctx, 'Rise 2.5 µs', X(a10) - 2, yb + 18, { align: 'left', size: 10, bold: true, color: COLORS.hi });
    // spacing, 50% leading edge to 50% leading edge
    var ys = yb + 28;
    ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(X(0), ys - 4); ctx.lineTo(X(0), ys + 4); ctx.moveTo(X(0), ys); ctx.lineTo(X(sp), ys); ctx.moveTo(X(sp), ys - 4); ctx.lineTo(X(sp), ys + 4); ctx.stroke();
    label(ctx, 'Spacing ' + sp.toFixed(1) + ' µs', (X(0) + X(sp)) / 2 + 20, ys + 4, { align: 'center', size: 11, bold: true, color: col });
  }

  // ---- Aircraft DME indicator --------------------------------------------
  function drawIndicator(r) {
    var ctx = ind.ctx, W = ind.w, H = ind.h; clear(ind);
    var s = Math.min(W / 220, H / 200);
    ctx.save(); ctx.translate(W / 2 - 110 * s, H / 2 - 100 * s); ctx.scale(s, s);
    function rr(x, y, w, h, rad) { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); }
    var g = ctx.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, '#3a3f46'); g.addColorStop(1, '#1d2025');
    ctx.fillStyle = g; rr(2, 2, 216, 196, 16); ctx.fill();
    [[12, 12], [208, 12], [12, 188], [208, 188]].forEach(function (p) {
      ctx.fillStyle = '#0c0e11'; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0] - 2.5, p[1] - 1); ctx.lineTo(p[0] + 2.5, p[1] + 1); ctx.stroke();
    });
    ctx.fillStyle = '#0b0d10'; rr(24, 22, 172, 112, 8); ctx.fill();
    ctx.fillStyle = '#c9ced6'; ctx.font = '700 10px Arial, Helvetica, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('DME', 34, 34);
    // distance window
    var flag = !r.locked;
    ctx.fillStyle = '#050607'; rr(34, 44, 152, 46, 4); ctx.fill(); ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; ctx.stroke();
    var dtxt = flag ? '---' : (r.ind >= 100 ? r.ind.toFixed(0) : r.ind.toFixed(1));
    ctx.fillStyle = flag ? '#7a5a14' : '#ffb347'; ctx.font = '700 32px ui-monospace, Consolas, monospace'; ctx.textAlign = 'right';
    ctx.fillText(dtxt, 152, 68);
    ctx.fillStyle = '#c9ced6'; ctx.font = '700 11px Arial, Helvetica, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('NM', 157, 72);
    // channel and mode
    ctx.fillStyle = '#050607'; rr(34, 100, 64, 24, 3); ctx.fill(); ctx.strokeStyle = '#3a3f46'; ctx.stroke();
    ctx.fillStyle = '#4fc3f7'; ctx.font = '700 14px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center';
    ctx.fillText('CH ' + state.ch + state.mode, 66, 112.5);
    var trk = r.locked, srch = !r.locked && r.valid;
    ctx.fillStyle = '#050607'; rr(104, 100, 44, 24, 3); ctx.fill(); ctx.strokeStyle = '#3a3f46'; ctx.stroke();
    ctx.fillStyle = trk ? '#5ee07a' : srch ? '#ffb347' : '#ffb347'; ctx.font = '700 12px Arial, Helvetica, sans-serif';
    ctx.fillText(trk ? 'TRK' : 'SRCH', 126, 112.5);
    // flag window
    ctx.save(); rr(154, 102, 32, 20, 2); ctx.clip();
    ctx.fillStyle = flag ? '#d62728' : '#16191d'; ctx.fillRect(154, 102, 32, 20);
    if (flag) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; for (var i = -20; i < 40; i += 8) { ctx.beginPath(); ctx.moveTo(154 + i, 122); ctx.lineTo(154 + i + 20, 102); ctx.stroke(); } }
    ctx.restore(); ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; rr(154, 102, 32, 20, 2); ctx.stroke();
    // knobs
    function knob(x, y, lbl) {
      var kg = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 17); kg.addColorStop(0, '#4b5058'); kg.addColorStop(1, '#16191d');
      ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(x, y, 15, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#5d636c'; ctx.lineWidth = 1;
      for (var k = 0; k < 32; k++) { var ka = k * Math.PI / 16; ctx.beginPath(); ctx.moveTo(x + Math.cos(ka) * 12, y + Math.sin(ka) * 12); ctx.lineTo(x + Math.cos(ka) * 15, y + Math.sin(ka) * 15); ctx.stroke(); }
      ctx.fillStyle = '#c9ced6'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(lbl, x, y - 22 + 44);
    }
    knob(60, 160, 'CHAN'); knob(160, 160, 'X / Y');
    ctx.restore();
  }

  // ---- Legends -----------------------------------------------------------
  function sw(cls) { return '<i class="sw ' + cls + '"></i>'; }
  el('viewLegend').innerHTML =
    '<span tabindex="0" data-tip="intpulse">' + sw('int') + 'Interrogation</span>' +
    '<span tabindex="0" data-tip="reppulse">' + sw('rep') + 'Reply</span>' +
    '<span tabindex="0" data-tip="rings">' + sw('oth') + 'Squitter and other replies</span>' +
    '<span tabindex="0" data-tip="slant">' + sw('res') + 'Slant range</span>' +
    '<span tabindex="0" data-tip="aircraft">' + sw('obs') + 'Aircraft</span>' +
    '<span class="muted">Drag the aircraft, or use ◀ ▶ or the ← → keys.</span>';
  el('grLegend').innerHTML =
    '<span tabindex="0" data-tip="intpulse">' + sw('int') + 'Interrogation</span>' +
    '<span tabindex="0" data-tip="reppulse">' + sw('rep') + 'Reply to this aircraft</span>' +
    '<span tabindex="0" data-tip="rings">' + sw('oth') + 'Squitter and replies to other aircraft</span>' +
    '<span tabindex="0" data-tip="identpulses">' + sw('idn') + 'Ident pulses (while keyed)</span>' +
    '<span tabindex="0" data-tip="replydelay">' + sw('hi') + 'Reply delay</span>' +
    '<span tabindex="0" data-tip="total">' + sw('res') + 'Total time measured</span>' +
    '<span tabindex="0" data-tip="graph">' + sw('obs') + 'Present moment</span>';

  // ---- Readouts ----------------------------------------------------------
  function setCell(id, s, cls) { var c = el(id); c.textContent = s; c.className = cls || ''; }
  function updateReadouts(r) {
    el('posText').textContent = 'Aircraft at ' + nm(state.gd, 1) + ', ' + fmtFt(state.alt);
    setCell('rdMode', r.locked ? 'Track, ' + TRACK_PPPS + ' ppps' : 'Search, ' + SEARCH_PPPS + ' ppps', r.locked ? '' : 'warn');
    setCell('rdGnd', nm(state.gd, 1));
    setCell('rdHgt', fmtFt(state.alt));
    setCell('rdSlant', nm(r.slant));
    setCell('rdTravel', r.travel.toFixed(1) + ' µs');
    setCell('rdDelay', r.delay.toFixed(1) + ' µs', Math.abs(tx.dDelay) > 0.6 - 1e-9 ? 'alarm' : Math.abs(tx.dDelay) > 0.2 + 1e-9 ? 'warn' : '');
    setCell('rdTotal', r.valid ? r.total.toFixed(1) + ' µs' : '—');
    setCell('rdSub', r.m.delay.toFixed(1) + ' µs');
    setCell('rdInd', r.locked ? nm(r.ind) : r.valid ? 'Searching…' : 'FLAG (' + r.short + ')', r.locked ? '' : 'warn');
    if (r.locked) {
      var e = r.err, ft = Math.round(e * FT_PER_NM);
      setCell('rdErr', Math.abs(e) < 0.0005 ? '0.00 NM' : sgn(e, 3) + ' NM (' + sgn(ft, 0) + ' ft)', Math.abs(e) >= 0.0005 ? 'warn' : '');
    } else setCell('rdErr', '—');
    setCell('rtRep', r.replies.toFixed(0) + ' ppps');
    setCell('rtSq', r.squit.toFixed(0) + ' ppps', r.squit < 850 && r.replies < 850 && r.pwrOn ? 'warn' : '');
    setCell('rtTot', r.outTotal.toFixed(0) + ' ppps');
    setCell('rtAgr', r.agr ? 'Active (' + (state.traffic + 1) + ' aircraft)' : 'Off', r.agr ? 'warn' : '');
    setCell('rtMon', r.mon.length ? 'Alarm: ' + r.mon.join(', ') : 'Normal', r.mon.length ? 'alarm' : 'ok');
    var ci = channelInfo();
    setCell('chInt', ci.fi + ' MHz');
    setCell('chRep', ci.fr + ' MHz');
    setCell('chBand', (ci.low ? 'Low' : 'High') + ' (reply ' + (ci.fr > ci.fi ? '+' : '−') + '63 MHz)');
    setCell('chVhf', ci.vhf === null ? 'Not paired' : ci.vhf.toFixed(2) + ' MHz (' + ci.kind + ')');
  }

  // ---- Controls ----------------------------------------------------------
  function round(v, step) { var p = Math.max(0, -Math.floor(Math.log10(step))) + 1; return +v.toFixed(p); }
  function holdButton(btn, action) {
    var timer = null, start = 0;
    function stop() { clearTimeout(timer); timer = null; }
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || btn.disabled) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      start = Date.now();
      action(e.shiftKey ? 10 : 1, e.shiftKey);
      timer = setTimeout(function rep() {
        var held = Date.now() - start;
        action(e.shiftKey ? 10 : (held > 2500 ? 5 : 1), e.shiftKey);
        timer = setTimeout(rep, held > 1200 ? 45 : 90);
      }, 400);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, stop); });
    btn.addEventListener('click', function (e) { if (e.detail === 0) action(e.shiftKey ? 10 : 1, e.shiftKey); });
  }
  var host = el('simControls');
  function toggleRow(id, label, tip, get, set) {
    var row = document.createElement('div'); row.className = 'txon';
    row.innerHTML = '<span class="txlbl"><span data-tip="' + tip + '" id="' + id + 'Lbl">' + label + '</span></span>' +
      '<button type="button" role="switch" aria-checked="true" aria-labelledby="' + id + 'Lbl" id="' + id + 'Btn" class="txtoggle on">' +
      '<span class="knob" aria-hidden="true"></span><span class="txt" id="' + id + 'Txt">ON</span></button>';
    host.appendChild(row);
    el(id + 'Btn').addEventListener('click', function () { set(!get()); changed(); });
    return function () {
      var on = get(), b = el(id + 'Btn');
      b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); el(id + 'Txt').textContent = on ? 'ON' : 'OFF';
    };
  }
  function stepRow(key, name, tip, dec, inc, rst, decLbl, incLbl) {
    var row = document.createElement('div'); row.className = 'ctl';
    row.innerHTML =
      '<span class="name"><span data-tip="' + tip + '">' + name + '</span></span>' +
      '<output class="val" id="val-' + key + '" aria-live="polite"></output>' +
      '<div class="btns">' +
      '<button type="button" aria-label="' + (decLbl || 'Decrease ' + name) + '">' + (decLbl ? '◀' : '▼') + '</button>' +
      '<button type="button" aria-label="' + (incLbl || 'Increase ' + name) + '">' + (incLbl ? '▶' : '▲') + '</button>' +
      '<button type="button" class="rst" id="rst-' + key + '" aria-label="Reset ' + name + '" title="Reset ' + name + '">↺</button></div>';
    host.appendChild(row);
    var b = row.querySelectorAll('button');
    holdButton(b[0], dec); holdButton(b[1], inc);
    b[2].addEventListener('click', function () { rst(); changed(); });
    return row;
  }
  // Simulation adjustments
  var updRun = toggleRow('run', 'Pulse animation', 'run', function () { return state.running; }, function (v) { state.running = v; });
  stepRow('speed', 'Animation speed', 'speed',
    function () { state.speed = Math.max(0, state.speed - 1); changed(true); },
    function () { state.speed = Math.min(SPEEDS.length - 1, state.speed + 1); changed(true); },
    function () { state.speed = SPEED_NOM; }, 'Slower', 'Faster');
  function stepT(dir, fine) { state.running = false; state.t = Math.max(0, state.t + dir * (fine ? 1 : 5)); changed(true); }
  stepRow('tstep', 'Step time', 'tstep', function (m, sh) { stepT(-1, sh); }, function (m, sh) { stepT(1, sh); },
    function () { state.t = 0; }, 'Step back', 'Step forward');
  function setGd(v) { state.gd = Math.max(0, Math.min(200, round(v, 0.5))); changed(); }
  function setAlt(v) { state.alt = Math.max(0, Math.min(45000, Math.round(v / 500) * 500)); changed(); }
  stepRow('gd', 'Ground distance', 'gdctl', function (m) { setGd(state.gd - m); }, function (m) { setGd(state.gd + m); }, function () { state.gd = DEF.gd; });
  stepRow('alt', 'Altitude', 'altctl', function (m) { setAlt(state.alt - 500 * m); }, function (m) { setAlt(state.alt + 500 * m); }, function () { state.alt = DEF.alt; });
  stepRow('traffic', 'Other aircraft', 'traffic', function (m) { state.traffic = Math.max(0, state.traffic - m); changed(); },
    function (m) { state.traffic = Math.min(150, state.traffic + m); changed(); }, function () { state.traffic = DEF.traffic; });
  host.lastElementChild.classList.add('nobot');
  // Channel
  host = el('chanControls');
  function goSearch() { state.search = SEARCH_SWEEPS; state.t = 0; }
  stepRow('ch', 'Channel', 'chctl', function (m) { state.ch = Math.max(1, state.ch - m); goSearch(); changed(); },
    function (m) { state.ch = Math.min(126, state.ch + m); goSearch(); changed(); }, function () { state.ch = DEF.ch; goSearch(); }, 'Lower channel', 'Higher channel');
  (function () {
    var row = document.createElement('div'); row.className = 'txon nobot';
    row.innerHTML = '<span class="txlbl"><span data-tip="modectl" id="modeLbl">Mode</span></span>' +
      '<span class="seg" role="group" aria-labelledby="modeLbl" id="modeSeg"><button type="button" id="modeX" aria-pressed="true">X</button><button type="button" id="modeY" aria-pressed="false">Y</button></span>';
    host.appendChild(row);
    ['X', 'Y'].forEach(function (md) { el('mode' + md).addEventListener('click', function () { if (state.mode !== md) { state.mode = md; goSearch(); changed(); } }); });
  })();
  function updMode() {
    el('modeX').setAttribute('aria-pressed', String(state.mode === 'X')); el('modeY').setAttribute('aria-pressed', String(state.mode === 'Y'));
    el('modeSeg').classList.toggle('off', state.mode !== DEF.mode);
  }
  // Transponder adjustments
  host = el('xpdrControls');
  function addCtl(c) {
    function bump(dir, m) { tx[c.key] = round(Math.max(c.min, Math.min(c.max, tx[c.key] + dir * c.step * (m || 1))), c.step); if (c.key === 'pwr' && tx.pwr > 0 && tx.pwr - c.step * (m || 1) <= 0) goSearch(); changed(); }
    stepRow(c.key, c.name, c.tip, function (m) { bump(-1, m); }, function (m) { bump(1, m); }, function () { tx[c.key] = c.nominal; });
  }
  CONTROLS.forEach(addCtl);
  var updIdentTog = toggleRow('ident', 'Identification', 'c_ident', function () { return tx.ident; }, function (v) { tx.ident = v; if (!v) stopIdent(); });
  (function () {   // "Hear ident" button between the label and the switch
    var hb = document.createElement('button'); hb.type = 'button'; hb.id = 'identPlay'; hb.className = 'hearbtn';
    hb.setAttribute('data-tip', 'identplay'); hb.textContent = '▶ Hear';
    el('identBtn').parentNode.insertBefore(hb, el('identBtn'));
    hb.addEventListener('click', function () { if (identPlaying) stopIdent(); else playIdent(); });
  })();
  host.lastElementChild.classList.add('nobot');
  function updIdent() {
    updIdentTog();
    var hb = el('identPlay'); hb.disabled = !tx.ident || tx.pwr <= 0;
    hb.textContent = identPlaying ? '■ Stop' : '▶ Hear';
    hb.setAttribute('aria-label', identPlaying ? 'Stop ident' : 'Hear ident');
  }

  // ---- Ident: Morse code heard at 1350 Hz; dot 0.1 s, dash 0.3 s; keyed every 30 s ----
  var IDENT_CODE = 'TST';
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
    L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
    X: '-..-', Y: '-.--', Z: '--..' };
  var ID_DOT = 100, ID_EVERY = 30000, idEls = [], idLen = 0, idT0 = performance.now() + 2000;
  (function () {
    var t = 0;
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += ID_DOT * 2;
      (MORSE[ch] || '').split('').forEach(function (sym) { var len = sym === '.' ? ID_DOT : ID_DOT * 3; idEls.push([t, t + len]); t += len + ID_DOT; });
    });
    idLen = t;
  })();
  var audioCtx = null, identPlaying = false, identTimer = null, identNodes = [];
  function playIdent() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var t = audioCtx.currentTime + 0.05, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.frequency.value = 1350; osc.type = 'sine'; gain.gain.value = 0;
    osc.connect(gain); gain.connect(audioCtx.destination);
    idEls.forEach(function (e) {
      var a = t + e[0] / 1000, b = t + e[1] / 1000;
      gain.gain.setValueAtTime(0, a); gain.gain.linearRampToValueAtTime(0.25, a + 0.005);
      gain.gain.setValueAtTime(0.25, b - 0.005); gain.gain.linearRampToValueAtTime(0, b);
    });
    var end = t + idLen / 1000;
    osc.start(); osc.stop(end + 0.05);
    identNodes = [osc, gain]; identPlaying = true; idT0 = performance.now() + 50; render();
    identTimer = setTimeout(stopIdent, (end - audioCtx.currentTime + 0.1) * 1000);
  }
  // 0 = not sending, 1 = sending (between elements), 2 = key down
  function identState(now) {
    if (!tx.ident || tx.pwr <= 0 || now < idT0) return 0;
    var ph = (now - idT0) % ID_EVERY; if (ph >= idLen) return 0;
    return idEls.some(function (e) { return ph >= e[0] && ph < e[1]; }) ? 2 : 1;
  }
  function stopIdent() {
    clearTimeout(identTimer);
    identNodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (_) {} });
    identNodes = []; if (identPlaying) { identPlaying = false; render(); }
  }

  // ---- Render ------------------------------------------------------------
  var lastR = null;
  function changed(keepHistory) { if (!keepHistory) clearHistory(); render(); }
  function render() {
    var r = compute(); lastR = r;
    if (state.t > r.tMax) state.t = r.tMax;
    updateReadouts(r);
    updRun(); updIdent(); updMode();
    el('val-speed').textContent = SPEEDS[state.speed] + ' µs / s';
    el('val-speed').classList.toggle('off', state.speed !== SPEED_NOM); el('rst-speed').disabled = state.speed === SPEED_NOM;
    el('val-tstep').textContent = state.t.toFixed(1) + ' µs'; el('rst-tstep').disabled = state.t === 0;
    [['gd', nm(state.gd, 1), DEF.gd], ['alt', fmtFt(state.alt), DEF.alt], ['traffic', String(state.traffic), DEF.traffic], ['ch', state.ch + state.mode, DEF.ch]].forEach(function (a) {
      var key = a[0], moved = state[key] !== a[2];
      el('val-' + key).textContent = a[1]; el('val-' + key).classList.toggle('off', moved); el('rst-' + key).disabled = !moved;
    });
    CONTROLS.forEach(function (c) {
      var v = el('val-' + c.key), moved = Math.abs(tx[c.key] - c.nominal) > 1e-9, al = c.alarm(tx[c.key]);
      v.textContent = c.fmt(tx[c.key]); v.classList.toggle('off', moved && !al); v.classList.toggle('alarm', al); el('rst-' + c.key).disabled = !moved;
    });
    var nom = makeTx(), moved = Object.keys(nom).some(function (k) { return tx[k] !== nom[k]; }) ||
      state.running !== !reduced || state.speed !== SPEED_NOM || state.gd !== DEF.gd || state.alt !== DEF.alt ||
      state.traffic !== DEF.traffic || state.ch !== DEF.ch || state.mode !== DEF.mode;
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    drawView(r); drawGraph(r); drawIndicator(r);
  }

  // ---- Animation ---------------------------------------------------------
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var last = performance.now(), lastId = 0;
  function endSweep(r) {
    history.unshift({ ev: sweep.ev, rep: r.replyTx && r.decodes }); if (history.length > HISTORY) history.length = HISTORY;
    if (r.valid) { if (state.search > 0) state.search--; } else state.search = SEARCH_SWEEPS;
    newSweep(r); state.t = 0;
  }
  function tick(t) {
    var dt = Math.min(100, t - last); last = t;
    if (state.running) {
      var r = lastR || compute();
      state.t += dt / 1000 * SPEEDS[state.speed];
      if (state.t >= r.tMax) endSweep(compute());
      render();
    } else if (identState(t) !== lastId) render();
    lastId = identState(t);
    requestAnimationFrame(tick);
  }
  if (reduced) state.running = false;

  // ---- Aircraft position: buttons, keys, drag ---------------------------
  holdButton(el('distDown'), function (m) { setGd(state.gd - m); });
  holdButton(el('distUp'), function (m) { setGd(state.gd + m); });
  el('distCenter').addEventListener('click', function () { state.gd = DEF.gd; state.alt = DEF.alt; changed(); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tn = e.target.tagName; if (tn === 'SELECT' || tn === 'INPUT') return;
    if (e.key === 'ArrowLeft') { setGd(state.gd - (e.shiftKey ? 10 : 1)); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { setGd(state.gd + (e.shiftKey ? 10 : 1)); e.preventDefault(); }
  });
  (function () {
    var cv = el('viewCanvas'), drag = false;
    function pos(ev) { var b = cv.getBoundingClientRect(); return [(ev.clientX - b.left) * vw.w / b.width, (ev.clientY - b.top) * vw.h / b.height]; }
    function apply(p) {
      var g = viewGeom();
      state.gd = Math.max(0, Math.min(200, Math.round((p[0] - VG.x0) / g.sx * (g.v <= 20 ? 2 : 1)) / (g.v <= 20 ? 2 : 1)));
      state.alt = Math.max(0, Math.min(45000, Math.round((VG.gy - Math.max(p[1], VG.top)) / (g.sx * g.ex) * FT_PER_NM / 500) * 500));
      changed();
    }
    cv.addEventListener('pointerdown', function (ev) {
      var p = pos(ev), a = acPos(viewGeom());
      if (Math.hypot(p[0] - a[0], p[1] - a[1]) > 40) return;
      drag = true; lockedView = viewGeom(); cv.classList.add('dragging');
      try { cv.setPointerCapture(ev.pointerId); } catch (_) {}
      ev.preventDefault();
    });
    cv.addEventListener('pointermove', function (ev) {
      if (drag) { apply(pos(ev)); return; }
      var p = pos(ev), a = acPos(viewGeom()); cv.style.cursor = Math.hypot(p[0] - a[0], p[1] - a[1]) <= 40 ? 'grab' : 'default';
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { if (drag) { drag = false; lockedView = null; cv.classList.remove('dragging'); render(); } }); });
  })();
  el('persistChk').addEventListener('change', function (e) { state.persist = e.target.checked; render(); });
  el('zoomChk').addEventListener('change', function (e) { state.zoom = e.target.checked; render(); });

  // ---- Tooltips (hover, keyboard focus, or tap) --------------------------
  var tipEl = el('tip'), tipOwner = null, tipsOn = true;
  var TIP_ALWAYS = {};   // safety-critical tooltips would go here (always shown)
  try { tipsOn = localStorage.getItem('dmesim.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips();
    try { localStorage.setItem('dmesim.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
  });
  function showTip(target) {
    var key = target.getAttribute('data-tip'); if (!TIPS[key]) return;
    if (!tipsOn && !TIP_ALWAYS[key]) return;
    tipOwner = target; tipEl.innerHTML = TIPS[key]; tipEl.hidden = false;
    var r = target.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8);
    var y = r.bottom + 8; if (y + th > window.innerHeight - 8) y = r.top - th - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tipEl.hidden = true; tipOwner = null; }
  applyTips();
  document.querySelectorAll('[data-tip]').forEach(function (n) {
    if (n.tagName !== 'CANVAS' && !n.hasAttribute('tabindex') && n.tagName !== 'BUTTON') n.setAttribute('tabindex', '0');
  });
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (t) { if (t !== tipOwner) showTip(t); } else if (tipOwner) hideTip();
  });
  document.addEventListener('focusin', function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); if (t) showTip(t); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse') return;
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (t) { if (tipOwner === t) hideTip(); else showTip(t); } else hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });

  // ---- Reset -------------------------------------------------------------
  function resetAll() {
    tx = makeTx();
    state.gd = DEF.gd; state.alt = DEF.alt; state.traffic = DEF.traffic; state.ch = DEF.ch; state.mode = DEF.mode;
    state.speed = SPEED_NOM; state.running = !reduced; state.t = 0; state.search = 0;
    clearHistory(); newSweep(compute());
    window.DmeSim.tx = tx; render();
  }
  el('resetAllBtn').addEventListener('click', resetAll);

  window.DmeSim = { resetAll: resetAll, state: state, tx: tx, compute: compute, render: render };
  newSweep(compute());
  render();
  requestAnimationFrame(tick);
})();
