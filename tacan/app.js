/* TACAN Simulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model (simplified)
 * ---------------------------
 * The antenna pattern rotates clockwise 15 times a second. Seen from above, the field toward
 * compass direction psi is
 *     F = 1 + m15 cos(psi - rho + e15) + m135 cos(9 (psi - rho + e135))
 * where rho is the direction of the 15 Hz maximum. The North Reference Burst (NRB) is sent when
 * the 15 Hz maximum points east (rho = 90), and an Auxiliary Reference Burst (ARB) every 40 deg
 * of rotation after it, when a 135 Hz maximum points east.
 * The aircraft on radial theta sees F(theta) as the pattern sweeps past: a 15 Hz plus 135 Hz
 * sine wave. Measured from the NRB to the positive-going crossover of the 15 Hz wave, the phase is
 * the bearing to the TACAN (theta + 180), as in the original Flash sim. The 135 Hz crossover,
 * timed from the reference bursts, gives the same bearing within each 40 deg sector (fine);
 * the 15 Hz picks the sector (coarse).
 */
(function () {
  'use strict';

  // ---- Tunable constants -------------------------------------------------
  var REV_MS = 1000 / 15;             // one antenna revolution: 66.67 ms
  var PAIRS_PER_REV = 180;            // 2700 pulse pairs per second / 15 revolutions per second
  var SPEEDS = [6, 12, 24];           // seconds per revolution on screen (slow motion)
  var SPEED_NOM = 1;                  // index into SPEEDS (12 s)
  var EXAG15 = 1.7;                  // pattern drawing only: 15 Hz lobe drawn 1.7x deeper so its directivity is easy to see
  var PWR_NOM = 1000, PWR_MAX = 1250;  // transponder peak power (W); 1000 W is typical
  var DEFAULT_RADIAL = 90;            // aircraft starts east of the TACAN, as in the original sim
  var COLORS = { s15: '#1A9940', s135: '#1A52AD', res: '#007A81', obs: '#78350F', hi: '#C2410C', ink: '#1b2430', nrb: '#B8860B',
    muted: '#5b6675', grid: '#d5dbe3', navy: '#1F3264', ant: '#9aa3ae' };

  var el = function (id) { return document.getElementById(id); };
  function mod(a, n) { return ((a % n) + n) % n; }
  function d2r(d) { return d * Math.PI / 180; }
  function pad3(v) { v = Math.round(mod(v, 360)) % 360; return (v < 10 ? '00' : v < 100 ? '0' : '') + v; }
  function deg3(v) { return pad3(v) + '°'; }
  function sgn(v, dp) { var s = v.toFixed(dp); return (v > 0 ? '+' : v < 0 ? '−' : '') + s.replace('-', ''); }

  // ---- Definitions used for tooltips -------------------------------------
  var TIPS = {
    pattern: '<b>TACAN (Tactical Air Navigation) radiation pattern</b>, seen from above with north at the top. The antenna is in the middle. The pattern rotates clockwise 15 times a second (slowed down here). The large single lobe is the <b>15 Hz</b> pattern (drawn deeper than it really is, so its directivity is easier to see); the nine small lobes on it are the <b>135 Hz</b> pattern. Drag the aircraft to any of 360 degrees around the TACAN.',
    m15: '<b>15 Hz modulation.</b> Produced by the rotating antenna. One large lobe that rotates once per revolution, 15 times a second, so the aircraft sees the pulse amplitudes rise and fall at 15 Hz. Measured from the North Reference Burst, its phase gives the <b>coarse</b> bearing.',
    m135: '<b>135 Hz modulation.</b> Produced by the rotating antenna. Nine smaller lobes on the pattern. Each passes the aircraft once per 40° of rotation, so the aircraft sees 135 Hz. One complete cycle (360 electrical degrees) of the 135 Hz occurs in a 40-degree sector, which makes it nine times more precise than the 15 Hz: it gives the <b>fine</b> bearing.',
    nrb: '<b>NRB, North Reference Burst.</b> A coded group of pulses produced by the transponder and sent once per revolution, when the maximum of the 15 Hz pattern points east. It marks 0° on the graph. The receiver measures the 15 Hz phase from it.',
    arb: '<b>ARB, Auxiliary Reference Bursts.</b> Coded groups of pulses produced by the transponder and sent every 40° of rotation after the NRB, eight per revolution, each when a 135 Hz maximum points east. The receiver measures the 135 Hz phase from them.',
    xpdr: '<b>Transponder adjustments.</b> The transponder produces the pulses, including the North Reference Bursts (NRBs) and Auxiliary Reference Bursts (ARBs). Only its transmit side is shown; the receive side is there for DME (Distance Measuring Equipment), which this simulation does not cover. Equipment agnostic adjustments, relative to nominal; orange means moved from nominal.',
    c_pwr: '<b>Peak Power.</b> Transponder peak pulse power; 1000 W is typical. It sets the strength of every pulse, so the whole radiation pattern and the received signal grow or shrink together. The 15 Hz and 135 Hz modulation depths are ratios, so they and the bearing do not change. At 0 W nothing is radiated and the indicator flags.',
    txadj: '<b>Antenna adjustments.</b> The rotating antenna produces the 15 Hz and 135 Hz modulation. <b>Except for Azimuth Alignment, these adjustments are not available on real equipment.</b> They are here so you can see how each part of the signal affects bearing. Equipment agnostic adjustments. Each value is relative to nominal; orange means it has been moved from nominal. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    rotate: '<b>Antenna rotation.</b> Starts and stops the rotating pattern. A real TACAN turns 15 times a second; here it is slowed down so you can follow it.',
    speed: '<b>Rotation speed.</b> How long one revolution takes on screen. A real revolution takes 66.67 ms (15 revolutions a second).',
    step: '<b>Step rotation.</b> Steps the pattern 5° at a time (stops the rotation first); shift-click steps 1°. The readout is how far the pattern has turned since the North Reference Burst (NRB), in degrees and real time. ↺ returns to the NRB.',
    modsel: '<b>Modulation.</b> Not available on real equipment. Selects which pattern is radiated: <b>Normal 15/135 Hz</b>, <b>15 Hz only</b>, or <b>135 Hz only</b>.',
    c_m15: '<b>15 Hz Mod %.</b> Not available on real equipment. Depth of the 15 Hz amplitude modulation on the pulses. At 0% there is no 15 Hz to measure, so there is no coarse bearing.',
    c_m135: '<b>135 Hz Mod %.</b> Not available on real equipment. Depth of the 135 Hz amplitude modulation on the pulses. At 0% there is no 135 Hz to measure, so only the coarse (15 Hz) bearing is available.',
    c_nrb: '<b>North Reference Burst (NRB) On / Off.</b> Produced by the transponder. Without the NRB the receiver has no starting point for the 15 Hz phase, so it cannot measure bearing. The indicator flag shows.',
    c_arb: '<b>Auxiliary Reference Bursts (ARBs) On / Off.</b> Produced by the transponder. In this sim the fine (135 Hz) measurement is timed from the reference bursts every 40°. With the ARBs off the receiver uses the coarse 15 Hz bearing only.',
    c_align: '<b>Azimuth Alignment.</b> Rotates (aligns) the whole azimuth, 15 Hz and 135 Hz together, relative to the reference bursts, so every bearing changes by the same amount. This is the one antenna adjustment available on real equipment. It is needed for initial commissioning and for magnetic variation changes.',
    c_e15: '<b>15 Hz Phase.</b> Not available on real equipment. Shifts the 15 Hz pattern relative to the North Reference Burst (NRB). On its own, a coarse error up to about ±20° is corrected by the fine 135 Hz measurement. Beyond that the receiver picks the wrong 40° sector and the bearing jumps by 40°.',
    c_e135: '<b>135 Hz Phase.</b> Not available on real equipment. Shifts the 135 Hz pattern relative to the reference bursts, shown in bearing degrees (1° of bearing = 9 electrical degrees of 135 Hz). Any fine error shows directly in the indicated bearing.',
    azbox: 'The aircraft position, as the radial: its azimuth from the TACAN. Click it to return the aircraft to east (090°).',
    aircraft: '<b>Aircraft.</b> Drag it to any of 360 degrees around the TACAN, or use ◀ ▶ or the ← → keys (1° steps, shift ×10). Its nose always points at the TACAN.',
    antenna: '<b>TACAN antenna</b> at the center of the pattern. It rotates and produces the 15 Hz and 135 Hz modulation of the pulses from the transponder. The NRBs and ARBs come from the transponder.',
    transponder: '<b>Transponder.</b> The TACAN transmitter-receiver. It produces the pulses, including the North Reference Bursts (NRBs) and Auxiliary Reference Bursts (ARBs). The rotating antenna then produces the 15 Hz and 135 Hz amplitude modulation on them. Azimuth is the highest priority in the TACAN pulse train, often abbreviated AIDS: Azimuth (the reference bursts), ID (identification), Distance (DME replies), and Squitter.',
    east: '<b>Reference direction (east), the navy triangle.</b> The reference bursts are sent each time a maximum of the pattern points east: the North Reference Burst (NRB) for the 15 Hz maximum, the Auxiliary Reference Bursts (ARBs) for the 135 Hz maxima. This is why the bursts mark the start of each measurement.',
    indicator: '<b>Aircraft indicator.</b> The aircraft indicator represents what a pilot sees. The small cross in the middle represents the nose of the aircraft. The compass rotates, remaining aligned to magnetic north, depending on the aircraft position. The needle and the window at top left show the indicated bearing to the TACAN. With no usable bearing the striped flag shows.',
    readouts: 'What the receiver measures at the aircraft. Phases are measured from the reference bursts to the positive crossover of each sine wave.',
    radial: '<b>Aircraft position.</b> The radial: the azimuth of the aircraft, its direction from the TACAN measured in degrees clockwise from magnetic north. Azimuth is what the TACAN signal carries.',
    trueBrg: '<b>Bearing to the TACAN.</b> The direction of the TACAN with respect to the aircraft, measured in degrees clockwise from magnetic north. <b>Azimuth and bearing differ in direction:</b> azimuth (the radial) is measured from the TACAN out to the aircraft, and is what the station signal carries; bearing is measured from the aircraft to the TACAN, and is what the aircraft indicator shows. Bearing = azimuth ± 180°.',
    coarse: '<b>15 Hz phase (coarse).</b> Measured from the North Reference Burst (NRB) to the positive crossover of the 15 Hz sine wave. On its own it gives the bearing, but not precisely.',
    fine: '<b>135 Hz phase (fine).</b> Measured from the most recent reference burst to the positive crossover of the 135 Hz sine wave: a value from 0° to 40° within the sector.',
    indBrg: '<b>Indicated bearing.</b> The coarse bearing picks the 40° sector; the fine bearing gives the position within it.',
    err: '<b>Bearing error.</b> Indicated bearing minus the actual bearing to the TACAN.',
    graph: 'The demodulated TACAN signal as the aircraft receives it over one antenna revolution (360°, 66.67 ms). The graph is broken into nine 40-degree sectors. The far left is the North Reference Burst (NRB), and an Auxiliary Reference Burst (ARB) occurs every 40 degrees. The bursts come from the transponder; the amplitude changes come from the rotating antenna. The trace builds up as the pattern turns; the vertical cursor is the present moment.',
    pulses: '<b>RF (radio frequency) pulses.</b> TACAN radiates pulse pairs, each pulse about 3.5 µs wide. Their amplitudes follow the rotating pattern, so after detection the receiver sees the 15 Hz and 135 Hz sine wave. Shown here: one line per pulse pair, 180 per revolution (2,700 per second); the North Reference Burst in gold and the Auxiliary Reference Bursts in navy. Azimuth is the highest priority in the TACAN pulse train, often abbreviated AIDS: Azimuth (the reference bursts), ID (identification), Distance (DME replies), and Squitter. Only the azimuth part is shown here.',
    parts: 'Draws the 15 Hz (green) and 135 Hz (blue) parts of the signal separately, each around the average level.',
    crossover: '<b>Positive crossover.</b> Where the sine wave crosses the average level going up. The phase from the reference burst to this point is the bearing.',
    resetall: '<b>Reset all adjustments.</b> Returns every transponder and antenna setting to nominal, moves the aircraft back to 090°, and restarts the rotation from the North Reference Burst (NRB). It is highlighted whenever any transponder or antenna setting is off nominal and greyed out when everything is nominal.'
  };

  // ---- State -------------------------------------------------------------
  var CONTROLS = [
    { key: 'pwr', name: 'Peak Power', tip: 'c_pwr', min: 0, max: PWR_MAX, step: 50, nominal: PWR_NOM, xpdr: true,
      fmt: function (v) { return v.toFixed(0) + ' W' + (v > 0 ? ' (' + (v >= PWR_NOM ? '+' : '') + (10 * Math.log10(v / PWR_NOM)).toFixed(1) + ' dB)' : ''); } },
    { key: 'm15', name: '15 Hz Mod %', tip: 'c_m15', min: 0, max: 40, step: 1, nominal: 21, fmt: function (v) { return v.toFixed(0) + ' %'; } },
    { key: 'm135', name: '135 Hz Mod %', tip: 'c_m135', min: 0, max: 40, step: 1, nominal: 21, fmt: function (v) { return v.toFixed(0) + ' %'; } },
    { key: 'align', name: 'Azimuth Alignment', tip: 'c_align', min: -30, max: 30, step: 0.5, nominal: 0, fmt: function (v) { return sgn(v, 1) + '°'; } },
    { key: 'e15', name: '15 Hz Phase', tip: 'c_e15', min: -60, max: 60, step: 1, nominal: 0, fmt: function (v) { return sgn(v, 0) + '°'; } },
    { key: 'e135', name: '135 Hz Phase', tip: 'c_e135', min: -20, max: 20, step: 0.5, nominal: 0, fmt: function (v) { return sgn(v, 1) + '°'; } }
  ];
  function makeTx() {
    var t = { mode: 'normal', nrb: true, arb: true };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = makeTx();
  var state = { radial: DEFAULT_RADIAL, rot: 0, running: true, speed: SPEED_NOM, pulses: true, parts: false };

  // ---- Model -------------------------------------------------------------
  function depths() {
    return { a15: tx.mode === 'm135' ? 0 : tx.m15 / 100, a135: tx.mode === 'm15' ? 0 : tx.m135 / 100 };
  }
  // Field toward compass direction psi when the pattern has turned rot degrees since the NRB
  function field(psi, rot, d) {
    var rho = rot + 90;
    return amp() * (1 + d.a15 * Math.cos(d2r(psi - rho + E15())) + d.a135 * Math.cos(d2r(9 * (psi - rho + E135()))));
  }
  // Azimuth Alignment rotates 15 Hz and 135 Hz together; the phase controls shift each one on its own
  function E15() { return tx.align + tx.e15; }
  function E135() { return tx.align + tx.e135; }
  // Peak power scales every pulse: field strength goes with the square root of power
  function amp() { return Math.sqrt(tx.pwr / PWR_NOM); }
  function compute() {
    var d = depths(), B = mod(state.radial + 180, 360);
    var has15 = d.a15 > 0, has135 = d.a135 > 0;
    var r = { d: d, trueBrg: B, coarse: null, fine: null, ind: null, why: '' };
    if (tx.pwr <= 0) { has15 = has135 = false; }
    if (has15 && tx.nrb) r.coarse = mod(B + E15(), 360);
    if (has135 && tx.arb && tx.nrb) r.fine = mod(B + E135(), 40);
    if (r.coarse === null) {
      r.why = tx.pwr <= 0 ? 'no signal' : !tx.nrb ? 'no NRB' : 'no 15 Hz';
    } else if (r.fine !== null) {
      var k = Math.round((r.coarse - r.fine) / 40);
      r.ind = mod(r.fine + 40 * k, 360);
    } else r.ind = r.coarse;
    if (r.ind !== null) { r.err = mod(r.ind - B + 180, 360) - 180; }
    return r;
  }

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
  var pat = setup('patternCanvas'), ind = setup('indCanvas'), gr = setup('graphCanvas');

  // ---- Radiation pattern -------------------------------------------------
  var PC = { x: 280, y: 225, R: 215 };        // ring radius is R x 0.86; aircraft sits just outside it
  function polar(psi, r) { return [PC.x + r * Math.sin(d2r(psi)), PC.y - r * Math.cos(d2r(psi))]; }
  var burstFlash = { kind: '', until: 0 };
  function drawPattern(r, now) {
    var ctx = pat.ctx, i, p; clear(pat);
    var d = r.d, dd = { a15: d.a15 * EXAG15, a135: d.a135 }, scale = PC.R * 0.86 / (1.85 * Math.sqrt(PWR_MAX / PWR_NOM));   // fixed scale: the pattern grows with modulation depth
    // compass ring
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
    [1].forEach(function (f) { ctx.beginPath(); ctx.arc(PC.x, PC.y, PC.R * f * 0.86, 0, 2 * Math.PI); ctx.stroke(); });
    for (i = 0; i < 360; i += 10) {
      var a = polar(i, PC.R * 0.86), b = polar(i, PC.R * 0.86 - (i % 30 ? 5 : 10));
      ctx.strokeStyle = '#aab4c0'; ctx.lineWidth = i % 90 ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    var LBL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    for (i = 0; i < 360; i += 30) {
      p = polar(i, PC.R * 0.86 - 22);
      text(ctx, LBL[i] || String(i), p[0], p[1], { align: 'center', base: 'middle', size: LBL[i] ? 14 : 11, bold: !!LBL[i], color: LBL[i] ? COLORS.navy : COLORS.muted });
    }
    // east reference marker
    p = polar(90, PC.R * 0.86 + 8);
    ctx.fillStyle = COLORS.navy; ctx.beginPath(); ctx.moveTo(p[0] - 2, p[1]); ctx.lineTo(p[0] + 8, p[1] - 6); ctx.lineTo(p[0] + 8, p[1] + 6); ctx.closePath(); ctx.fill();
    // 15 Hz part alone (optional)
    if (state.parts && d.a15 > 0) {
      ctx.setLineDash([6, 5]); ctx.strokeStyle = COLORS.s15; ctx.lineWidth = 2; ctx.beginPath();
      for (i = 0; i <= 360; i += 2) {
        var f15 = amp() * (1 + dd.a15 * Math.cos(d2r(i - state.rot - 90 + E15())));
        p = polar(i, f15 * scale); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
      }
      ctx.stroke(); ctx.setLineDash([]);
    }
    // composite pattern
    ctx.beginPath();
    for (i = 0; i <= 720; i++) {
      var psi = i / 2; p = polar(psi, field(psi, state.rot, dd) * scale);
      if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]);
    }
    ctx.closePath(); ctx.fillStyle = 'rgba(0,122,129,.22)'; ctx.fill();
    ctx.strokeStyle = COLORS.res; ctx.lineWidth = 2.5; ctx.stroke();
    // line from antenna to aircraft, and the field reaching the aircraft
    var fa = field(state.radial, state.rot, dd) * scale;
    p = polar(state.radial, fa);
    ctx.strokeStyle = 'rgba(120,53,15,.5)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5;
    var q = polar(state.radial, PC.R * 0.86 - 2);
    ctx.beginPath(); ctx.moveTo(PC.x, PC.y); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COLORS.obs; ctx.beginPath(); ctx.arc(p[0], p[1], 4.5, 0, 2 * Math.PI); ctx.fill();
    // antenna
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6b7480'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(PC.x, PC.y, 9, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.ant; ctx.beginPath(); ctx.arc(PC.x, PC.y, 4, 0, 2 * Math.PI); ctx.fill();
    // reference burst flash
    if (now < burstFlash.until) {
      var k = (burstFlash.until - now) / 350;
      var bc = burstFlash.kind === 'NRB' ? '184,134,11' : '31,50,100';
      ctx.strokeStyle = 'rgba(' + bc + ',' + (0.85 * k).toFixed(2) + ')'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(PC.x, PC.y, 16 + (1 - k) * 30, 0, 2 * Math.PI); ctx.stroke();
      text(ctx, burstFlash.kind, PC.x + 60, PC.y - 14, { bold: true, size: 15, color: burstFlash.kind === 'NRB' ? COLORS.nrb : COLORS.navy, align: 'center' });
    }
    // aircraft
    drawAircraft(ctx, polar(state.radial, PC.R * 0.86 + 22), state.radial + 180);
    // rotation readout
    text(ctx, 'Rotation: NRB + ' + Math.floor(state.rot) + '°', 8, 18, { size: 12, color: COLORS.muted });
    text(ctx, (state.rot / 360 * REV_MS).toFixed(1) + ' ms', 8, 34, { size: 12, color: COLORS.muted });
  }
  function drawAircraft(ctx, p, hdg) {
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(d2r(hdg));
    ctx.fillStyle = COLORS.obs; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -17); ctx.lineTo(2.6, -10); ctx.lineTo(2.6, -3); ctx.lineTo(16, 4); ctx.lineTo(16, 7); ctx.lineTo(2.6, 3.5);
    ctx.lineTo(2.2, 11); ctx.lineTo(7, 15); ctx.lineTo(7, 17); ctx.lineTo(0, 15.5); ctx.lineTo(-7, 17); ctx.lineTo(-7, 15);
    ctx.lineTo(-2.2, 11); ctx.lineTo(-2.6, 3.5); ctx.lineTo(-16, 7); ctx.lineTo(-16, 4); ctx.lineTo(-2.6, -3); ctx.lineTo(-2.6, -10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // ---- Graph: demodulated signal over one revolution ---------------------
  var GM = { l: 46, r: 16, t: 40, b: 40 };
  function drawGraph(r) {
    var ctx = gr.ctx, W = gr.w, H = gr.h, i, x, y; clear(gr);
    var d = r.d, x0 = GM.l, x1 = W - GM.r, yb = H - GM.b, yt = GM.t;
    var top = 1.85 * Math.sqrt(PWR_MAX / PWR_NOM), bot = 0, k = amp();   // fixed amplitude scale
    function X(ph) { return x0 + (x1 - x0) * ph / 360; }
    function Y(a) { return yb - (yb - yt) * (a - bot) / (top - bot); }
    function A(ph) { return field(state.radial, ph, d); }
    var cur = state.rot;
    // grid: nine 40 degree sectors
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
    ctx.strokeRect(x0, yt, x1 - x0, yb - yt);
    for (i = 0; i <= 360; i += 40) {
      x = X(i); ctx.strokeStyle = i % 360 ? '#c3cbd6' : COLORS.grid; ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
      text(ctx, String(i), x, yb + 14, { align: 'center', size: 11, color: COLORS.muted });
      if (i < 360) {
        var isN = i === 0, on = isN ? tx.nrb : tx.arb;
        text(ctx, isN ? 'NRB' : 'ARB', x, yt - 22, { align: 'center', size: 11, bold: true, color: on ? (isN ? COLORS.nrb : COLORS.navy) : '#b9c3d0' });
      }
    }
    text(ctx, '0 ms', x0, yb + 28, { align: 'center', size: 10, color: COLORS.muted });
    text(ctx, (REV_MS / 2).toFixed(1) + ' ms', X(180), yb + 28, { align: 'center', size: 10, color: COLORS.muted });
    text(ctx, REV_MS.toFixed(2) + ' ms', x1, yb + 28, { align: 'right', size: 10, color: COLORS.muted });
    text(ctx, 'degrees of rotation from the NRB', X(100), yb + 28, { align: 'center', size: 10, color: COLORS.muted });
    // average level (the "0 degree horizontal line")
    ctx.strokeStyle = '#8a94a3'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x0, Y(k)); ctx.lineTo(x1, Y(k)); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(14, (yt + yb) / 2); ctx.rotate(-Math.PI / 2);
    text(ctx, 'Amplitude', 0, 0, { align: 'center', base: 'middle', size: 11, color: COLORS.muted }); ctx.restore();
    // everything after the cursor is the previous revolution: drawn faded
    function pass(fn) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, X(cur) - x0, H); ctx.clip(); fn(1); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(X(cur), 0, x1 - X(cur), H); ctx.clip(); ctx.globalAlpha = 0.28; fn(0); ctx.restore();
    }
    pass(function () {
      // pulses and reference bursts
      if (state.pulses) {
        ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,122,129,.45)';
        for (i = 0; i < PAIRS_PER_REV; i++) {
          var ph = (i + 0.5) * 360 / PAIRS_PER_REV; x = X(ph);
          ctx.beginPath(); ctx.moveTo(x, Y(bot)); ctx.lineTo(x, Y(A(ph))); ctx.stroke();
        }
      }
      for (i = 0; i < 360; i += 40) {
        if (!(i === 0 ? tx.nrb : tx.arb)) continue;
        x = X(i); var w = i === 0 ? 7 : 4;
        ctx.fillStyle = i === 0 ? COLORS.nrb : COLORS.navy; ctx.fillRect(x - w / 2 + (i === 0 ? w / 2 : 0), Y(A(i)), w, Y(bot) - Y(A(i)));
      }
      // parts
      if (state.parts) {
        [[d.a15, 1, E15(), COLORS.s15], [d.a135, 9, E135(), COLORS.s135]].forEach(function (pp) {
          if (!pp[0]) return;
          ctx.strokeStyle = pp[3]; ctx.lineWidth = 2; ctx.setLineDash([6, 4]); ctx.beginPath();
          for (var j = 0; j <= 720; j++) {
            var ph = j / 2, a = k * (1 + pp[0] * Math.cos(d2r(pp[1] * (state.radial - ph - 90 + pp[2]))));
            if (j) ctx.lineTo(X(ph), Y(a)); else ctx.moveTo(X(ph), Y(a));
          }
          ctx.stroke(); ctx.setLineDash([]);
        });
      }
      // composite (the demodulated signal)
      ctx.strokeStyle = COLORS.res; ctx.lineWidth = 3; ctx.beginPath();
      for (i = 0; i <= 720; i++) { var ph2 = i / 2; if (i) ctx.lineTo(X(ph2), Y(A(ph2))); else ctx.moveTo(X(ph2), Y(A(ph2))); }
      ctx.stroke();
    });
    // crossovers and the bearing bracket (only once the trace has passed them)
    if (r.coarse !== null && cur >= r.coarse) {
      x = X(r.coarse); ctx.strokeStyle = COLORS.s15; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = COLORS.s15; ctx.beginPath(); ctx.arc(x, Y(k), 4.5, 0, 2 * Math.PI); ctx.fill();
    }
    if (r.ind !== null && r.fine !== null && cur >= r.ind) {
      x = X(r.ind); ctx.fillStyle = COLORS.s135; ctx.beginPath(); ctx.arc(x, Y(k), 4.5, 0, 2 * Math.PI); ctx.fill();
      var sx = X(Math.floor(r.ind / 40) * 40);
      ctx.strokeStyle = COLORS.s135; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, yb - 8); ctx.lineTo(x, yb - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx, yb - 13); ctx.lineTo(sx, yb - 3); ctx.stroke();
      text(ctx, r.fine.toFixed(0) + '°', (sx + x) / 2, yb - 12, { align: 'center', size: 11, bold: true, color: COLORS.s135 });
    }
    if (r.ind !== null && cur >= r.ind) {
      x = X(r.ind); var yy = yt - 9;
      ctx.strokeStyle = COLORS.hi; ctx.fillStyle = COLORS.hi; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x - 2, yy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - 8, yy - 4); ctx.lineTo(x - 8, yy + 4); ctx.closePath(); ctx.fill();
      var lbl = 'Bearing ' + deg3(r.ind), tw = 90, lx = Math.min(Math.max(x0 + tw / 2, (x0 + x) / 2), x1 - tw / 2);
      ctx.fillStyle = '#fff'; ctx.fillRect(lx - tw / 2, yy - 8, tw, 15);
      text(ctx, lbl, lx, yy + 4, { align: 'center', size: 12, bold: true, color: COLORS.hi });
    }
    // cursor (the present moment)
    x = X(cur); ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
  }

  // ---- Aircraft indicator ------------------------------------------------
  // A generic bearing indicator: square bezel and screws, compass card turned to the aircraft
  // heading (nose always on the TACAN), a bearing needle, a striped flag window and a knob.
  function drawIndicator(r) {
    var ctx = ind.ctx, W = ind.w, H = ind.h, i; clear(ind);
    var s = Math.min(W, H) / 220, c = 110, hdg = r.trueBrg;
    ctx.save(); ctx.translate(W / 2 - 110 * s, H / 2 - 110 * s); ctx.scale(s, s);
    function rr(x, y, w, h, rad) { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); }
    var g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#3a3f46'); g.addColorStop(1, '#1d2025');
    ctx.fillStyle = g; rr(2, 2, 216, 216, 18); ctx.fill();
    [[202, 18], [202, 202]].forEach(function (p) {
      ctx.fillStyle = '#0c0e11'; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0] - 3, p[1]); ctx.lineTo(p[0] + 3, p[1]); ctx.stroke();
    });
    ctx.fillStyle = '#5b6069'; ctx.beginPath(); ctx.arc(c, c, 99, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#0b0d10'; ctx.beginPath(); ctx.arc(c, c, 96, 0, 2 * Math.PI); ctx.fill();
    // compass card: heading under the top index
    ctx.save(); ctx.translate(c, c); ctx.rotate(-d2r(hdg));
    ctx.strokeStyle = '#f2f4f7';
    for (i = 0; i < 360; i += 5) {
      var a = d2r(i), lg = i % 10 === 0, r0 = lg ? 82 : 87;
      ctx.lineWidth = lg ? 2 : 1.3;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); ctx.lineTo(Math.sin(a) * 94, -Math.cos(a) * 94); ctx.stroke();
    }
    var LBL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    ctx.fillStyle = '#f2f4f7'; ctx.font = '700 14px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < 360; i += 30) { ctx.save(); ctx.rotate(d2r(i)); ctx.fillText(LBL[i] || String(i / 10), 0, -71); ctx.restore(); }
    ctx.restore();
    // lubber line (heading index)
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(c, 18); ctx.lineTo(c - 6, 8); ctx.lineTo(c + 6, 8); ctx.closePath(); ctx.fill();
    // flag window: black when stowed, red and white stripes in view
    var flag = r.ind === null;
    ctx.save(); rr(c + 30, c + 30, 30, 13, 2); ctx.clip();
    ctx.fillStyle = flag ? '#d62728' : '#16191d'; ctx.fillRect(c + 30, c + 30, 30, 13);
    if (flag) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; for (i = -14; i < 40; i += 8) { ctx.beginPath(); ctx.moveTo(c + 30 + i, c + 43); ctx.lineTo(c + 30 + i + 13, c + 30); ctx.stroke(); } }
    ctx.restore();
    ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; rr(c + 30, c + 30, 30, 13, 2); ctx.stroke();
    // bearing needle (head at the indicated bearing, tail opposite); parked at 90 deg right when flagged
    var nb = flag ? hdg + 90 : r.ind, na = d2r(nb - hdg);
    ctx.save(); ctx.translate(c, c); ctx.rotate(na);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.translate(1.5, 1.5);
    needle(); ctx.translate(-1.5, -1.5);
    ctx.fillStyle = '#ffd23f'; needle();
    ctx.restore();
    function needle() {
      ctx.beginPath(); ctx.moveTo(0, -78); ctx.lineTo(7, -60); ctx.lineTo(2.2, -60); ctx.lineTo(2.2, 60); ctx.lineTo(8, 74); ctx.lineTo(-8, 74);
      ctx.lineTo(-2.2, 60); ctx.lineTo(-2.2, -60); ctx.lineTo(-7, -60); ctx.closePath(); ctx.fill();
    }
    // small cross: the nose of the aircraft
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(c, c - 14); ctx.lineTo(c, c + 16); ctx.moveTo(c - 9, c - 4); ctx.lineTo(c + 9, c - 4); ctx.stroke();
    // digital bearing window
    ctx.fillStyle = '#050607'; rr(5, 5, 42, 20, 3); ctx.fill(); ctx.strokeStyle = '#3a3f46'; ctx.stroke();
    ctx.fillStyle = flag ? '#5a1414' : '#ff3b30'; ctx.font = '700 17px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(flag ? '---' : pad3(r.ind), 26, 15.5);
    // knob
    var kg = ctx.createRadialGradient(20, 196, 2, 24, 196, 20); kg.addColorStop(0, '#4b5058'); kg.addColorStop(1, '#16191d');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(24, 196, 19, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = '#5d636c'; ctx.lineWidth = 1;
    for (i = 0; i < 36; i++) { var ka = i * Math.PI / 18; ctx.beginPath(); ctx.moveTo(24 + Math.cos(ka) * 16, 196 + Math.sin(ka) * 16); ctx.lineTo(24 + Math.cos(ka) * 19, 196 + Math.sin(ka) * 19); ctx.stroke(); }
    ctx.restore();
  }

  // Hover target over the east reference marker on the pattern (canvas drawings have no tooltips of their own)
  (function () {
    var m = polar(90, PC.R * 0.86 + 11), t = document.createElement('span');
    t.className = 'refmark'; t.setAttribute('data-tip', 'east'); t.setAttribute('aria-label', 'Reference direction (east)');
    t.style.left = (m[0] / pat.w * 100) + '%'; t.style.top = (m[1] / pat.h * 100) + '%';
    el('patternCanvas').parentNode.appendChild(t);
  })();
  // ---- Legends -----------------------------------------------------------
  function sw(cls) { return '<i class="sw ' + cls + '"></i>'; }
  el('patLegend').innerHTML =
    '<span tabindex="0" data-tip="pattern">' + sw('res') + 'Pattern (15 + 135 Hz)</span>' +
    '<span tabindex="0" data-tip="m15" id="lg15">' + sw('s15') + '15 Hz part</span>' +
    '<span tabindex="0" data-tip="antenna">' + sw('ant') + 'TACAN antenna</span>' +
    '<span tabindex="0" data-tip="aircraft">' + sw('obs') + 'Aircraft</span>' +
    '<span tabindex="0" data-tip="east">◀ Reference direction (east)</span>' +
    '<span class="muted">Drag the aircraft, or use ◀ ▶ or the ← → keys. Click the radial box to return to 090°.</span>';
  el('grLegend').innerHTML =
    '<span tabindex="0" data-tip="graph">' + sw('res') + 'Demodulated signal</span>' +
    '<span tabindex="0" data-tip="nrb">' + sw('ref nrb') + 'North Reference Burst (NRB)</span>' +
    '<span tabindex="0" data-tip="arb">' + sw('ref') + 'Auxiliary Reference Bursts (ARBs)</span>' +
    '<span tabindex="0" data-tip="crossover"><i class="sw s15" style="width:9px;height:9px;border-radius:50%"></i>15 Hz positive crossover</span>' +
    '<span tabindex="0" data-tip="fine"><i class="sw s135" style="width:9px;height:9px;border-radius:50%"></i>135 Hz positive crossover</span>' +
    '<span tabindex="0" data-tip="indBrg">' + sw('hi') + 'Bearing (from the NRB)</span>' +
    '<span tabindex="0" data-tip="graph">' + sw('obs') + 'Present moment</span>';

  // ---- Readouts ----------------------------------------------------------
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function compassName(a) { return DIRS[Math.round(mod(a, 360) / 45) % 8]; }
  function updateReadouts(r) {
    el('angText').textContent = 'Aircraft on the ' + deg3(state.radial) + ' radial (' + compassName(state.radial) + ')';
    el('rdRadial').textContent = deg3(state.radial);
    el('rdTrue').textContent = deg3(r.trueBrg);
    el('rdCoarse').textContent = r.coarse === null ? '—' : deg3(r.coarse);
    el('rdFine').textContent = r.fine === null ? '—' : r.fine.toFixed(1) + '°';
    el('rdInd').textContent = r.ind === null ? 'FLAG (' + r.why + ')' : deg3(r.ind);
    el('rdInd').classList.toggle('warn', r.ind === null);
    var e = el('rdErr');
    e.textContent = r.ind === null ? '—' : (Math.abs(r.err) < 0.05 ? '0.0°' : sgn(r.err, 1) + '°');
    e.classList.toggle('warn', r.ind !== null && Math.abs(r.err) >= 0.5);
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
  var host = el('antControls');
  function toggleRow(id, label, tip, get, set) {
    var row = document.createElement('div'); row.className = 'txon';
    row.innerHTML = '<span class="txlbl"><span data-tip="' + tip + '" id="' + id + 'Lbl">' + label + '</span></span>' +
      '<button type="button" role="switch" aria-checked="true" aria-labelledby="' + id + 'Lbl" id="' + id + 'Btn" class="txtoggle on">' +
      '<span class="knob" aria-hidden="true"></span><span class="txt" id="' + id + 'Txt">ON</span></button>';
    host.appendChild(row);
    el(id + 'Btn').addEventListener('click', function () { set(!get()); render(); });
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
    b[2].addEventListener('click', function () { rst(); render(); });
    return row;
  }
  var updRun = toggleRow('rot', 'Antenna rotation', 'rotate', function () { return state.running; }, function (v) { state.running = v; });
  stepRow('speed', 'Rotation speed', 'speed',
    function () { state.speed = Math.min(SPEEDS.length - 1, state.speed + 1); render(); },
    function () { state.speed = Math.max(0, state.speed - 1); render(); },
    function () { state.speed = SPEED_NOM; }, 'Slower', 'Faster');
  function stepRot(dir, fine) { state.running = false; state.rot = mod(Math.round(state.rot) + dir * (fine ? 1 : 5), 360); checkBursts(-1); render(); }
  stepRow('rot', 'Step rotation', 'step',
    function (m, sh) { stepRot(-1, sh); }, function (m, sh) { stepRot(1, sh); },
    function () { state.rot = 0; }, 'Step back', 'Step forward');
  addCtl(CONTROLS.filter(function (c) { return c.key === 'align'; })[0]);
  var modRow = document.createElement('div'); modRow.className = 'sel';
  modRow.innerHTML = '<label for="modSel"><span data-tip="modsel">Modulation</span></label>' +
    '<select id="modSel"><option value="normal">Normal 15/135 Hz</option><option value="m15">15 Hz only</option><option value="m135">135 Hz only</option></select>';
  host.appendChild(modRow);
  el('modSel').addEventListener('change', function (e) { tx.mode = e.target.value; render(); });
  CONTROLS.filter(function (c) { return !c.xpdr && c.key !== 'align'; }).forEach(addCtl);
  host.lastElementChild.classList.add('nobot');
  host = el('xpdrControls');
  CONTROLS.filter(function (c) { return c.xpdr; }).forEach(addCtl);
  var updNrb = toggleRow('nrb', 'North Reference Burst', 'c_nrb', function () { return tx.nrb; }, function (v) { tx.nrb = v; });
  var updArb = toggleRow('arb', 'Auxiliary Reference Bursts', 'c_arb', function () { return tx.arb; }, function (v) { tx.arb = v; });
  host.lastElementChild.classList.add('nobot');
  function addCtl(c) {
    function bump(dir, m) { tx[c.key] = round(Math.max(c.min, Math.min(c.max, tx[c.key] + dir * c.step * (m || 1))), c.step); render(); }
    stepRow(c.key, c.name, c.tip, function (m) { bump(-1, m); }, function (m) { bump(1, m); }, function () { tx[c.key] = c.nominal; });
  }

  // ---- Render ------------------------------------------------------------
  function render(now) {
    now = now || performance.now();
    var r = compute();
    updateReadouts(r);
    updRun(); updNrb(); updArb();
    el('val-speed').textContent = '1 rev / ' + SPEEDS[state.speed] + ' s';
    el('val-speed').classList.toggle('off', state.speed !== SPEED_NOM);
    el('rst-speed').disabled = state.speed === SPEED_NOM;
    el('val-rot').textContent = 'NRB + ' + Math.floor(state.rot) + '°';
    el('rst-rot').disabled = Math.floor(state.rot) === 0 && !state.running ? true : false;
    el('modSel').value = tx.mode; modRow.classList.toggle('on', tx.mode !== 'normal');
    CONTROLS.forEach(function (c) {
      var v = el('val-' + c.key), moved = Math.abs(tx[c.key] - c.nominal) > 1e-9;
      v.textContent = c.fmt(tx[c.key]); v.classList.toggle('off', moved); el('rst-' + c.key).disabled = !moved;
    });
    var nom = makeTx(), moved = Object.keys(nom).some(function (k) { return tx[k] !== nom[k]; });
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    el('lg15').style.display = state.parts ? '' : 'none';
    drawPattern(r, now);
    drawGraph(r);
    drawIndicator(r);
  }

  // ---- Animation ---------------------------------------------------------
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function checkBursts(prev) {
    // flash when the pattern passes a reference burst (prev < burst <= now)
    var now = performance.now();
    if (prev < 0) return;
    for (var b = 0; b <= 360; b += 40) {
      var hit = prev <= state.rot ? (prev < b && b <= state.rot) : (prev < b || b <= state.rot);
      if (hit && (b % 360 === 0 ? tx.nrb : tx.arb)) { burstFlash = { kind: b % 360 === 0 ? 'NRB' : 'ARB', until: now + 350 }; }
    }
  }
  var last = performance.now();
  function tick(t) {
    var dt = Math.min(100, t - last); last = t;
    if (state.running) {
      var prev = state.rot;
      state.rot = mod(state.rot + dt / (SPEEDS[state.speed] * 1000) * 360, 360);
      checkBursts(prev);
      render(t);
    } else if (t < burstFlash.until + 50) render(t);
    requestAnimationFrame(tick);
  }
  if (reduced) state.running = false;

  // ---- Aircraft position: buttons, keys, drag ---------------------------
  function setRadial(a) { a = mod(Math.round(a), 360); if (a !== state.radial) { state.radial = a; render(); } }
  holdButton(el('angDown'), function (m) { setRadial(state.radial - m); });
  holdButton(el('angUp'), function (m) { setRadial(state.radial + m); });
  el('angCenter').addEventListener('click', function () { setRadial(DEFAULT_RADIAL); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target.tagName; if (t === 'SELECT' || t === 'INPUT') return;
    if (e.key === 'ArrowLeft') { setRadial(state.radial - (e.shiftKey ? 10 : 1)); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { setRadial(state.radial + (e.shiftKey ? 10 : 1)); e.preventDefault(); }
  });
  (function () {
    var cv = el('patternCanvas'), drag = false;
    function ang(ev) {
      var b = cv.getBoundingClientRect(), x = (ev.clientX - b.left) * pat.w / b.width - PC.x, y = (ev.clientY - b.top) * pat.h / b.height - PC.y;
      return { a: Math.atan2(x, -y) * 180 / Math.PI, r: Math.hypot(x, y) };
    }
    cv.addEventListener('pointerdown', function (ev) {
      var p = ang(ev); if (p.r < 40) return;
      drag = true; cv.classList.add('dragging');
      try { cv.setPointerCapture(ev.pointerId); } catch (_) {}
      setRadial(p.a); ev.preventDefault();
    });
    cv.addEventListener('pointermove', function (ev) { if (drag) setRadial(ang(ev).a); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = false; cv.classList.remove('dragging'); }); });
  })();
  el('pulseChk').addEventListener('change', function (e) { state.pulses = e.target.checked; render(); });
  el('partsChk').addEventListener('change', function (e) { state.parts = e.target.checked; render(); });

  // ---- Tooltips (hover, keyboard focus, or tap) --------------------------
  var tipEl = el('tip'), tipOwner = null, tipsOn = true;
  var TIP_ALWAYS = {};   // safety-critical tooltips would go here (always shown)
  try { tipsOn = localStorage.getItem('tacansim.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips();
    try { localStorage.setItem('tacansim.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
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
    if (t && t.id === 'patternCanvas') t = null;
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
    tx = makeTx(); state.radial = DEFAULT_RADIAL; state.rot = 0; state.speed = SPEED_NOM; state.running = !reduced;
    window.TacanSim.tx = tx; render();
  }
  el('resetAllBtn').addEventListener('click', resetAll);

  window.TacanSim = { resetAll: resetAll, state: state, tx: tx, compute: compute, render: render };
  render();
  requestAnimationFrame(tick);
})();
