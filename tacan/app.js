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
  var PWR_NOM = 3500, PWR_MAX = 4500;  // transponder peak power (W); 3500 W is typical
  var DEFAULT_RADIAL = 90;            // aircraft starts east of the TACAN, as in the original sim
  var COLORS = { s15: '#1A9940', s135: '#1A52AD', res: '#007A81', obs: '#78350F', hi: '#C2410C', ink: '#1b2430', nrb: '#B8860B', ident: '#7C3AED',
    muted: '#5b6675', grid: '#d5dbe3', navy: '#1F3264', ant: '#9aa3ae' };

  var el = function (id) { return document.getElementById(id); };
  function put(n, s) { if (n.textContent !== s) n.textContent = s; }   // leave unchanged readouts alone: they are live regions
  function live(n, on) { var v = on ? 'polite' : 'off'; if (n.getAttribute('aria-live') !== v) n.setAttribute('aria-live', v); }   // a value that keeps moving stays quiet until it stops
  function mod(a, n) { return ((a % n) + n) % n; }
  function d2r(d) { return d * Math.PI / 180; }
  function pad3(v) { v = Math.round(mod(v, 360)) % 360; return (v < 10 ? '00' : v < 100 ? '0' : '') + v; }
  function deg3(v) { return pad3(v) + '°'; }
  function sgn(v, dp) { var s = v.toFixed(dp); return (v > 0 ? '+' : v < 0 ? '−' : '') + s.replace('-', ''); }

  // ---- Definitions used for tooltips -------------------------------------
  var TIPS = {
    crsauto: '<b>AUTO course.</b> On by default in this sim: while AUTO is active (navy), the course follows the bearing to the TACAN, so the deviation bar stays centered with TO. Normally the course is chosen manually with the CRS knob. Press AUTO to switch it off, or step the course with ◀ ▶ (which also switches AUTO off); ↺ turns AUTO back on.',
    hdgctl: '<b>Heading.</b> Turns the aircraft. The compass card turns with it, but the bearing pointer keeps pointing at the TACAN: bearing does not depend on heading. ↺ points the nose back at the TACAN (the default).',
    crsctl: '<b>Course.</b> Selects a course, as with the CRS knob (normally chosen manually). The deviation bar shows how far the aircraft is from it, full scale at the second dot, and TO/FROM shows whether that course leads toward or away from the TACAN. Stepping it switches AUTO off; ↺ turns AUTO back on.',
    pattern: '<b>TACAN (Tactical Air Navigation) radiation pattern</b>, seen from above with north at the top. The antenna is in the middle. The pattern rotates clockwise 15 times a second, which is 900 RPM (revolutions per minute); it is slowed down here. The large single lobe is the <b>15 Hz</b> pattern (drawn deeper than it really is, so its directivity is easier to see); the nine small lobes on it are the <b>135 Hz</b> pattern. Drag the aircraft to any of 360 degrees around the TACAN.',
    m15: '<b>15 Hz modulation.</b> Produced by the rotating antenna. One large lobe that rotates once per revolution, 15 times a second (900 RPM, revolutions per minute), so the aircraft sees the pulse amplitudes rise and fall at 15 Hz. Measured from the North Reference Burst, its phase gives the <b>coarse</b> bearing.',
    m135: '<b>135 Hz modulation.</b> Produced by the rotating antenna. Nine smaller lobes on the pattern. Each passes the aircraft once per 40° of rotation, so the aircraft sees 135 Hz. One complete cycle (360 electrical degrees) of the 135 Hz occurs in a 40-degree sector, which makes it nine times more precise than the 15 Hz: it gives the <b>fine</b> bearing.',
    nrb: '<b>NRB, North Reference Burst.</b> A coded group of pulses produced by the transponder and sent once per revolution, when the maximum of the 15 Hz pattern points east. It marks 0° on the graph. The receiver measures the 15 Hz phase from it.',
    arb: '<b>ARB, Auxiliary Reference Bursts.</b> Coded groups of pulses produced by the transponder and sent every 40° of rotation after the NRB, eight per revolution, each when a 135 Hz maximum points east. The receiver measures the 135 Hz phase from them.',
    xpdr: '<b>Transponder adjustments.</b> The transponder produces the pulses, including the North Reference Bursts (NRBs) and Auxiliary Reference Bursts (ARBs), and the identification. Only its transmit side is shown; the receive side is there for DME (Distance Measuring Equipment), which this simulation does not cover. Equipment agnostic adjustments, relative to nominal; orange means moved from nominal.',
    c_pwr: '<b>Peak Power.</b> Transponder peak pulse power; 3500 W is typical. It sets the strength of every pulse, so the whole radiation pattern and the received signal grow or shrink together. The 15 Hz and 135 Hz modulation depths are ratios, so they and the bearing do not change. At 0 W nothing is radiated and the indicator flags.',
    simadj: '<b>Simulation adjustments.</b> Controls for watching the simulation: start, stop, slow down or step the rotating pattern. They are not equipment settings.',
    txadj: '<b>Antenna adjustments.</b> The rotating antenna produces the 15 Hz and 135 Hz modulation. <b>Except for Azimuth Alignment, these adjustments are not available on real equipment.</b> They are here so you can see how each part of the signal affects bearing. Equipment agnostic adjustments. Each value is relative to nominal; orange means it has been moved from nominal. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    rotate: '<b>Antenna rotation.</b> Starts and stops the rotating pattern. A real TACAN turns 15 times a second (900 RPM, revolutions per minute); here it is slowed down so you can follow it.',
    speed: '<b>Rotation speed.</b> How long one revolution takes on screen. A real revolution takes 66.67 ms (15 revolutions a second).',
    step: '<b>Step rotation.</b> Steps the pattern 5° at a time (stops the rotation first); shift-click steps 1°. The readout is how far the pattern has turned since the North Reference Burst (NRB), in degrees and real time. ↺ returns to the NRB.',
    c_on15: '<b>15 Hz Modulation On / Off.</b> Not available on real equipment. Switch it off to see the 135 Hz on its own. Without the 15 Hz there is no coarse bearing, so the indicator flags.',
    c_on135: '<b>135 Hz Modulation On / Off.</b> Not available on real equipment. Switch it off to see the 15 Hz on its own. The receiver then uses the coarse 15 Hz bearing only.',
    c_m15: '<b>15 Hz Mod %.</b> Not available on real equipment. Depth of the 15 Hz amplitude modulation on the pulses. At 0% there is no 15 Hz to measure, so there is no coarse bearing.',
    c_m135: '<b>135 Hz Mod %.</b> Not available on real equipment. Depth of the 135 Hz amplitude modulation on the pulses. At 0% there is no 135 Hz to measure, so only the coarse (15 Hz) bearing is available.',
    c_nrb: '<b>North Reference Burst (NRB) On / Off.</b> Produced by the transponder. Without the NRB the receiver has no starting point for the 15 Hz phase, so it cannot measure bearing. The indicator flag shows.',
    c_ident: '<b>Identification (ID) On / Off.</b> Produced by the transponder. The station identifier is sent in Morse code so pilots can confirm they are tuned to the right TACAN. In the AIDS priority (Azimuth, ID, Distance, Squitter) it comes second, so it never interrupts the azimuth reference bursts. The ident is sent every 30 seconds as pulse pairs at 1350 per second, so the pilot hears it as a 1350 Hz tone keyed in Morse code. Switching it off does not flag the indicator, because the azimuth signal is still valid and the needle keeps working. Without the ident, though, the pilot cannot confirm the station and should not use it; technicians remove the ident on purpose during maintenance to signal exactly that.',
    otherpulses: '<b>Distance replies and squitter.</b> The thin pulse lines between the reference bursts. Distance replies are the transponder\'s answers to aircraft DME (Distance Measuring Equipment) interrogations; this simulation does not simulate them. <b>Squitter</b> is random filler pulse pairs the transponder adds when there are not enough distance replies, keeping the pulse rate near a constant 2,700 pairs per second so aircraft receivers can keep their gain set. A DME on its own keeps 1,350. All of them carry the 15 Hz and 135 Hz modulation from the rotating antenna.',
    identpulses: '<b>Ident pulses.</b> While the ident is keyed (during each Morse dot or dash), the transponder sends evenly spaced ident pulse pairs at 1350 per second, about 90 per revolution, in place of other pulses. They are amplitude modulated by the rotating antenna like every other pulse. The reference bursts (NRB and ARBs) are never interrupted. Shown in purple when <b>Show radio frequency (RF) pulses</b> is checked.',
    identplay: '<b>Hear ident.</b> Plays an example identifier, TST, in Morse code at 1350 Hz, as a pilot would hear it. Turn your sound on. The sim also keys it silently every 30 seconds; watch for <b>IDENT</b> in the top right corner of the graph.',
    c_arb: '<b>Auxiliary Reference Bursts (ARBs) On / Off.</b> Produced by the transponder. In this sim the fine (135 Hz) measurement is timed from the reference bursts every 40°. With the ARBs off the receiver uses the coarse 15 Hz bearing only.',
    c_align: '<b>Azimuth Alignment.</b> Rotates (aligns) the whole azimuth, 15 Hz and 135 Hz together, relative to the reference bursts, so every bearing changes by the same amount. This is the one antenna adjustment available on real equipment. It is needed for initial commissioning and for magnetic variation changes (aka MAGVAR changes). Magnetic variation is the angle between true north (the geographic North Pole) and magnetic north (where a compass points), and it changes slowly over the years.',
    c_e15: '<b>15 Hz Phase.</b> Not available on real equipment. Shifts the 15 Hz pattern relative to the North Reference Burst (NRB). On its own, a coarse error up to about ±20° is corrected by the fine 135 Hz measurement. Beyond that the receiver picks the wrong 40° sector and the bearing jumps by 40°.',
    c_e135: '<b>135 Hz Phase.</b> Not available on real equipment. Shifts the 135 Hz pattern relative to the reference bursts, shown in bearing degrees (1° of bearing = 9 electrical degrees of 135 Hz). Any fine error shows directly in the indicated bearing.',
    azbox: 'The aircraft position, as the radial: its azimuth from the TACAN. Click it to return the aircraft to east (090°).',
    aircraft: '<b>Aircraft</b> (an F-16). Drag it to any of 360 degrees around the TACAN, or use ◀ ▶ or the ← → keys (1° steps, shift ×10). Its nose points at the TACAN unless you set a heading under the aircraft indicator.',
    antenna: '<b>TACAN antenna</b> at the center of the pattern. It rotates and produces the 15 Hz and 135 Hz modulation of the pulses from the transponder. The NRBs and ARBs come from the transponder.',
    transponder: '<b>Transponder.</b> The TACAN transmitter-receiver. It produces the pulses, including the North Reference Bursts (NRBs) and Auxiliary Reference Bursts (ARBs). The rotating antenna then produces the 15 Hz and 135 Hz amplitude modulation on them. Azimuth is the highest priority in the TACAN pulse train, often abbreviated AIDS: Azimuth (the reference bursts), ID (identification), Distance (DME replies), and Squitter.',
    east: '<b>Reference direction (east), the gold triangle.</b> The reference bursts are sent each time a maximum of the pattern points east: the North Reference Burst (NRB) for the 15 Hz maximum, the Auxiliary Reference Bursts (ARBs) for the 135 Hz maxima. This is why the bursts mark the start of each measurement. The triangle is gold, like the NRB, because the NRB is sent when the 15 Hz maximum points this way.',
    indicator: '<b>Aircraft indicator</b> (horizontal situation style). The aircraft indicator represents what a pilot sees. The small aircraft symbol in the middle represents the nose of the aircraft, and the compass card turns with the aircraft heading. The <b>yellow bearing pointer</b> head points to the TACAN (bearing); its split tail shows the radial the aircraft is on. The <b>blue course arrow</b> is the selected course (CRS window); the bar in its middle shows deviation from that course, full scale at the second dot (10° in this sim), and the small triangle shows TO or FROM the station. The DME (Distance Measuring Equipment) window is blank because this simulation covers azimuth only. The striped flag shows when there is no usable bearing.',
    readouts: 'What the receiver measures at the aircraft. Phases are measured from the reference bursts to the positive crossover of each component: the 15 Hz and the 135 Hz.',
    radial: '<b>Aircraft position.</b> The radial: the azimuth of the aircraft, its direction from the TACAN measured in degrees clockwise from magnetic north. Azimuth is what the TACAN signal carries.',
    trueBrg: '<b>Bearing to the TACAN.</b> The direction of the TACAN with respect to the aircraft, measured in degrees clockwise from magnetic north. <b>Azimuth and bearing differ in direction:</b> azimuth (the radial) is measured from the TACAN out to the aircraft, and is what the station signal carries; bearing is measured from the aircraft to the TACAN, and is what the aircraft indicator shows. Bearing = azimuth ± 180°.',
    coarse: '<b>15 Hz phase (coarse).</b> Measured from the North Reference Burst (NRB) to the positive crossover of the 15 Hz sine wave. On its own it gives the bearing, but not precisely.',
    fine: '<b>135 Hz phase (fine).</b> Measured from the most recent reference burst to the positive crossover of the 135 Hz sine wave: a value from 0° to 40° within the sector.',
    indBrg: '<b>Indicated bearing.</b> The coarse bearing picks the 40° sector; the fine bearing gives the position within it.',
    err: '<b>Bearing error.</b> Indicated bearing minus the actual bearing to the TACAN.',
    graph: 'The demodulated TACAN signal as the aircraft receives it over one antenna revolution (360°, 66.67 ms). The graph is broken into nine 40-degree sectors. The far left is the North Reference Burst (NRB), and an Auxiliary Reference Burst (ARB) occurs every 40 degrees. The bursts come from the transponder; the amplitude changes come from the rotating antenna. The trace builds up as the pattern turns; the vertical cursor is the present moment.',
    pulses: '<b>RF (radio frequency) pulses.</b> TACAN radiates pulse pairs, each pulse about 3.5 µs wide. Their amplitudes follow the rotating pattern, so after detection the receiver sees the 15 Hz and 135 Hz sine wave. Shown here: one line per pulse pair, 180 per revolution (2,700 per second); the North Reference Burst in gold and the Auxiliary Reference Bursts in navy. Azimuth is the highest priority in the TACAN pulse train, often abbreviated AIDS: Azimuth (the reference bursts), ID (identification), Distance (DME replies), and Squitter. The reference bursts and the ident are shown here; the other pulses stand for distance replies (not simulated) and squitter.',
    crossover: '<b>15 Hz positive crossover</b> (green ring). Where the 15 Hz component of the signal crosses the average level going up. The composite wave can cross earlier because of the 135 Hz ripple, so the receiver uses the 15 Hz component. The phase from the North Reference Burst (NRB) to this point is the coarse bearing.',
    resetall: '<b>Reset all adjustments.</b> Returns every transponder and antenna setting to nominal, switches every ON/OFF switch back on (antenna rotation, reference bursts, identification, 15 Hz and 135 Hz modulation, and course AUTO), returns the rotation speed and heading to their defaults, moves the aircraft back to 090°, and restarts the rotation from the North Reference Burst (NRB). It is highlighted whenever anything is off nominal or switched off, and greyed out when everything is nominal.'
  };

  // ---- State -------------------------------------------------------------
  var CONTROLS = [
    { key: 'pwr', name: 'Peak Power', tip: 'c_pwr', min: 0, max: PWR_MAX, step: 100, nominal: PWR_NOM, xpdr: true,
      fmt: function (v) { return v.toFixed(0) + ' W' + (v > 0 ? ' (' + (v >= PWR_NOM ? '+' : '') + (10 * Math.log10(v / PWR_NOM)).toFixed(1) + ' dB)' : ''); } },
    { key: 'm15', name: '15 Hz Mod %', tip: 'c_m15', min: 0, max: 40, step: 1, nominal: 21, fmt: function (v) { return v.toFixed(0) + ' %'; } },
    { key: 'm135', name: '135 Hz Mod %', tip: 'c_m135', min: 0, max: 40, step: 1, nominal: 21, fmt: function (v) { return v.toFixed(0) + ' %'; } },
    { key: 'align', name: 'Azimuth Alignment', tip: 'c_align', min: -30, max: 30, step: 0.5, nominal: 0, fmt: function (v) { return sgn(v, 1) + '°'; } },
    { key: 'e15', name: '15 Hz Phase', tip: 'c_e15', min: -60, max: 60, step: 1, nominal: 0, fmt: function (v) { return sgn(v, 0) + '°'; } },
    { key: 'e135', name: '135 Hz Phase', tip: 'c_e135', min: -20, max: 20, step: 0.5, nominal: 0, fmt: function (v) { return sgn(v, 1) + '°'; } }
  ];
  function makeTx() {
    var t = { on15: true, on135: true, nrb: true, arb: true, ident: true };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = makeTx();
  var state = { hdg: null, crs: 270, crsAuto: true, radial: DEFAULT_RADIAL, rot: 0, running: true, speed: SPEED_NOM, pulses: true, parts: false };

  // ---- Model -------------------------------------------------------------
  function depths() {
    return { a15: tx.on15 ? tx.m15 / 100 : 0, a135: tx.on135 ? tx.m135 / 100 : 0 };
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
    ctx.fillStyle = COLORS.nrb; ctx.beginPath(); ctx.moveTo(p[0] - 2, p[1]); ctx.lineTo(p[0] + 8, p[1] - 6); ctx.lineTo(p[0] + 8, p[1] + 6); ctx.closePath(); ctx.fill();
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
    drawAircraft(ctx, polar(state.radial, PC.R * 0.86 + 30), hdgEff(r));
    // rotation readout
    text(ctx, 'Time since NRB: ' + (state.rot / 360 * REV_MS).toFixed(1) + ' ms', 8, 18, { size: 12, color: COLORS.muted });
  }
  // F-16 style planform seen from above, nose up (rotated to the heading)
  var F16 = [[0,-22],[1.2,-17.5],[2.4,-12],[2.9,-6],[3.6,-2],[5,1],[14.2,8.2],[14.2,6.5],[15.4,6.5],[15.4,12.2],[14.2,12.2],[14.2,10.8],
    [4.6,11],[4.3,13.2],[10.2,18.2],[10.2,20.4],[3.4,19.4],[2.3,21.6],[0,22]];
  function drawAircraft(ctx, p, hdg) {
    var i;
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(d2r(hdg));
    ctx.beginPath(); ctx.moveTo(F16[0][0], F16[0][1]);
    for (i = 1; i < F16.length; i++) ctx.lineTo(F16[i][0], F16[i][1]);
    for (i = F16.length - 2; i > 0; i--) ctx.lineTo(-F16[i][0], F16[i][1]);
    ctx.closePath();
    ctx.fillStyle = COLORS.obs; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
    ctx.fill(); ctx.stroke();
    // canopy, vertical tail and wing/stab panel lines
    ctx.fillStyle = '#E7C9A9'; ctx.beginPath(); ctx.ellipse(0, -10.5, 1.5, 4.2, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4.4, 3); ctx.lineTo(4.4, 18.5); ctx.moveTo(-4.4, 3); ctx.lineTo(-4.4, 18.5); ctx.stroke();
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
        // while the ident is keyed (key down), evenly spaced ident pulse pairs at 1350 per second
        // (90 per revolution) take the place of other pulses; the reference bursts are unchanged
        if (identState(performance.now()) === 2) {
          ctx.save(); ctx.lineWidth = 1.6; ctx.strokeStyle = COLORS.ident;
          for (i = 0; i < PAIRS_PER_REV; i += 2) {
            ph = (i + 0.5) * 360 / PAIRS_PER_REV; x = X(ph);
            ctx.beginPath(); ctx.moveTo(x, Y(bot)); ctx.lineTo(x, Y(A(ph))); ctx.stroke();
          }
          ctx.restore(); ctx.strokeStyle = 'rgba(0,122,129,.45)'; ctx.lineWidth = 1;
        }
      }
      for (i = 0; i < 360; i += 40) {
        if (!(i === 0 ? tx.nrb : tx.arb)) continue;
        x = X(i); var w = 4;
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
    }
    if (r.ind !== null && r.fine !== null && cur >= r.ind) {
      x = X(r.ind); ctx.fillStyle = COLORS.s135; ctx.beginPath(); ctx.arc(x, Y(k), 4.5, 0, 2 * Math.PI); ctx.fill();
      var sx = X(Math.floor(r.ind / 40) * 40);
      ctx.strokeStyle = COLORS.s135; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, yb - 8); ctx.lineTo(x, yb - 8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(sx, yb - 13); ctx.lineTo(sx, yb - 3); ctx.stroke();
      text(ctx, r.fine.toFixed(0) + '°', (sx + x) / 2, yb - 12, { align: 'center', size: 11, bold: true, color: COLORS.s135 });
    }
    // 15 Hz crossover as a ring, drawn after the blue dot so it stays visible when the two coincide
    if (r.coarse !== null && cur >= r.coarse) {
      x = X(r.coarse); ctx.strokeStyle = COLORS.s15; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(x, Y(k), 7.5, 0, 2 * Math.PI); ctx.stroke();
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
    // ident: sent every 30 s; shown while it is keyed (dim between Morse elements)
    var idk = identState(performance.now());
    if (idk) {
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(x1 - 128, yt + 3, 125, 17);
      text(ctx, 'IDENT ' + IDENT_CODE + ' (1350 Hz)', x1 - 6, yt + 16, { align: 'right', size: 11, bold: true, color: idk === 2 ? COLORS.ident : 'rgba(124,58,237,.4)' });
    }
    // cursor (the present moment)
    x = X(cur); ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
  }

  // ---- Aircraft indicator ------------------------------------------------
  // A generic horizontal situation style indicator: square bezel, compass card turned to the aircraft
  // heading, a bearing pointer (head = bearing to the TACAN, tail = radial), a course arrow with a
  // deviation bar and TO/FROM arrow, a DME window left blank (azimuth only), a course window,
  // a striped flag window, and heading and course knobs.
  var DEV_FULL = 10;   // course deviation for full scale (second dot), degrees
  function hdgEff(r) { return state.hdg === null ? r.trueBrg : state.hdg; }
  function courseInfo(r) {
    if (r.ind === null) return null;
    var to = Math.abs(mod(state.crs - r.ind + 180, 360) - 180) < 90;
    var dev = to ? mod(r.ind - state.crs + 180, 360) - 180 : -(mod(r.ind + 180 - state.crs + 180, 360) - 180);
    return { to: to, dev: dev };
  }
  function drawIndicator(r) {
    var ci = courseInfo(r);
    window.drawHSI(ind.ctx, ind.w, ind.h, { hdg: hdgEff(r), brg: r.ind, crs: state.crs, dev: ci ? ci.dev : 0, to: ci ? ci.to : null,
      flag: r.ind === null, dme: '---', devFull: DEV_FULL });
  }

  // ---- Legends -----------------------------------------------------------
  function sw(cls) { return '<i class="sw ' + cls + '"></i>'; }
  el('patLegend').innerHTML =
    '<span tabindex="0" data-tip="pattern">' + sw('res') + 'Pattern (15 + 135 Hz)</span>' +
    '<span tabindex="0" data-tip="m15" id="lg15">' + sw('s15') + '15 Hz part</span>' +
    '<span tabindex="0" data-tip="antenna">' + sw('ant') + 'TACAN antenna</span>' +
    '<span tabindex="0" data-tip="aircraft">' + sw('obs') + 'Aircraft</span>' +
    '<span tabindex="0" data-tip="east"><b style="color:#B8860B">◀</b> Reference direction (east)</span>' +
    '<span class="muted">Drag the aircraft, or use ◀ ▶ or the ← → keys. Click the radial box to return to 090°.</span>';
  el('grLegend').innerHTML =
    '<span tabindex="0" data-tip="graph">' + sw('res') + 'Demodulated signal</span>' +
    '<span tabindex="0" data-tip="nrb">' + sw('ref nrb') + 'North Reference Burst (NRB)</span>' +
    '<span tabindex="0" data-tip="arb">' + sw('ref') + 'Auxiliary Reference Bursts (ARBs)</span>' +
    '<span tabindex="0" data-tip="crossover"><i class="sw" style="width:9px;height:9px;border-radius:50%;background:none;border:2.5px solid #1A9940;box-sizing:border-box"></i>15 Hz positive crossover</span>' +
    '<span tabindex="0" data-tip="fine"><i class="sw s135" style="width:9px;height:9px;border-radius:50%"></i>135 Hz positive crossover</span>' +
    '<span tabindex="0" data-tip="indBrg">' + sw('hi') + 'Bearing (from the NRB)</span>' +
    '<span tabindex="0" data-tip="graph">' + sw('obs') + 'Present moment</span>' +
    '<span tabindex="0" data-tip="otherpulses"><i class="sw ref" style="background:rgba(0,122,129,.55);width:2px"></i>Distance replies (not simulated) and squitter</span>' +
    '<span tabindex="0" data-tip="identpulses"><i class="sw ref" style="background:#7C3AED;width:3px"></i>Ident pulses (while keyed)</span>';

  // ---- Readouts ----------------------------------------------------------
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function compassName(a) { return DIRS[Math.round(mod(a, 360) / 45) % 8]; }
  function updateReadouts(r) {
    put(el('angText'), 'Aircraft on the ' + deg3(state.radial) + ' radial (' + compassName(state.radial) + ')');
    put(el('rdRadial'), deg3(state.radial));
    put(el('rdTrue'), deg3(r.trueBrg));
    put(el('rdCoarse'), r.coarse === null ? '—' : deg3(r.coarse));
    put(el('rdFine'), r.fine === null ? '—' : r.fine.toFixed(1) + '°');
    put(el('rdInd'), r.ind === null ? 'FLAG (' + r.why + ')' : deg3(r.ind));
    el('rdInd').classList.toggle('warn', r.ind === null);
    var e = el('rdErr');
    put(e, r.ind === null ? '—' : (Math.abs(r.err) < 0.05 ? '0.0°' : sgn(r.err, 1) + '°'));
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
  host = el('simControls');
  var updRun = toggleRow('rot', 'Antenna rotation', 'rotate', function () { return state.running; }, function (v) { state.running = v; });
  stepRow('speed', 'Rotation speed', 'speed',
    function () { state.speed = Math.min(SPEEDS.length - 1, state.speed + 1); render(); },
    function () { state.speed = Math.max(0, state.speed - 1); render(); },
    function () { state.speed = SPEED_NOM; }, 'Slower', 'Faster');
  function stepRot(dir, fine) { state.running = false; state.rot = mod(Math.round(state.rot) + dir * (fine ? 1 : 5), 360); checkBursts(-1); render(); }
  stepRow('rot', 'Step rotation', 'step',
    function (m, sh) { stepRot(-1, sh); }, function (m, sh) { stepRot(1, sh); },
    function () { state.rot = 0; }, 'Step back', 'Step forward');
  host.lastElementChild.classList.add('nobot');
  host = el('antControls');
  addCtl(CONTROLS.filter(function (c) { return c.key === 'align'; })[0]);
  function ctlOf(k) { return CONTROLS.filter(function (c) { return c.key === k; })[0]; }
  // grouped by frequency: on/off, depth, phase
  var updOn15 = toggleRow('on15', '15 Hz Modulation', 'c_on15', function () { return tx.on15; }, function (v) { tx.on15 = v; });
  addCtl(ctlOf('m15')); addCtl(ctlOf('e15'));
  var updOn135 = toggleRow('on135', '135 Hz Modulation', 'c_on135', function () { return tx.on135; }, function (v) { tx.on135 = v; });
  addCtl(ctlOf('m135')); addCtl(ctlOf('e135'));
  host.lastElementChild.classList.add('nobot');
  host = el('xpdrControls');
  CONTROLS.filter(function (c) { return c.xpdr; }).forEach(addCtl);
  var updNrb = toggleRow('nrb', 'North Reference Burst', 'c_nrb', function () { return tx.nrb; }, function (v) { tx.nrb = v; });
  var updArb = toggleRow('arb', 'Auxiliary Reference Bursts', 'c_arb', function () { return tx.arb; }, function (v) { tx.arb = v; });
  var updIdentTog = toggleRow('ident', 'Identification', 'c_ident', function () { return tx.ident; }, function (v) { tx.ident = v; if (!v) stopIdent(); });
  (function () {   // "Hear ident" button between the label and the switch
    var hb = document.createElement('button'); hb.type = 'button'; hb.id = 'identPlay'; hb.className = 'hearbtn';
    hb.setAttribute('data-tip', 'identplay'); hb.textContent = '▶ Hear';
    el('identBtn').parentNode.insertBefore(hb, el('identBtn'));
    hb.addEventListener('click', function () { if (identPlaying) stopIdent(); else playIdent(); });
  })();
  function updIdent() {
    updIdentTog();
    var hb = el('identPlay'); hb.disabled = !tx.ident || tx.pwr <= 0;
    hb.textContent = identPlaying ? '■ Stop' : '▶ Hear';
    hb.setAttribute('aria-label', identPlaying ? 'Stop ident' : 'Hear ident');
  }
  // ---- Ident audio: Morse code heard at 1350 Hz (the ident pulse pairs are sent at 1350 per second) ----
  var IDENT_CODE = 'TST';   // example three-letter identifier
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
    L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
    X: '-..-', Y: '-.--', Z: '--..' };
  var audioCtx = null, identPlaying = false, identTimer = null, identNodes = [];
  function playIdent() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var dot = 0.12, t = audioCtx.currentTime + 0.05;   // about 10 words per minute
    var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.frequency.value = 1350; osc.type = 'sine'; gain.gain.value = 0;
    osc.connect(gain); gain.connect(audioCtx.destination);
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += dot * 2;                            // 3 dots between letters (1 already added)
      (MORSE[ch] || '').split('').forEach(function (sym) {
        var len = sym === '.' ? dot : dot * 3;
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.25, t + 0.005);
        gain.gain.setValueAtTime(0.25, t + len - 0.005); gain.gain.linearRampToValueAtTime(0, t + len);
        t += len + dot;
      });
    });
    osc.start(); osc.stop(t + 0.05);
    identNodes = [osc, gain]; identPlaying = true; idT0 = performance.now() + 50; render();
    identTimer = setTimeout(stopIdent, (t - audioCtx.currentTime + 0.1) * 1000);
  }
  // Automatic keying every 30 s (silent); "Hear" restarts the cycle so the label follows the sound.
  var ID_DOT = 120, ID_EVERY = 30000, idEls = [], idLen = 0, idT0 = performance.now() + 2000;
  (function () {
    var t = 0;
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += ID_DOT * 2;
      (MORSE[ch] || '').split('').forEach(function (sym) {
        var len = sym === '.' ? ID_DOT : ID_DOT * 3; idEls.push([t, t + len]); t += len + ID_DOT;
      });
    });
    idLen = t;
  })();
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
  host.lastElementChild.classList.add('nobot');
  function addCtl(c) {
    function bump(dir, m) { tx[c.key] = round(Math.max(c.min, Math.min(c.max, tx[c.key] + dir * c.step * (m || 1))), c.step); render(); }
    stepRow(c.key, c.name, c.tip, function (m) { bump(-1, m); }, function (m) { bump(1, m); }, function () { tx[c.key] = c.nominal; });
  }

  // Course and heading controls under the indicator. AUTO (on by default) keeps the course on the
  // bearing to the TACAN; stepping the course by hand switches AUTO off.
  (function () {
    var box = el('hsiCtl');
    var top = document.createElement('div'); top.className = 'iauto';
    // same columns as the CRS row (hidden spacer buttons), so AUTO sits centered over the CRS value
    top.innerHTML = '<span class="ilbl"><span data-tip="crsauto">Course</span></span><button type="button" class="ghost" tabindex="-1" aria-hidden="true">◀</button>' +
      '<span class="acell"><button type="button" class="autobtn" id="crsAuto" aria-pressed="true" data-tip="crsauto">AUTO</button></span>' +
      '<button type="button" class="ghost" tabindex="-1" aria-hidden="true">▶</button><button type="button" class="ghost rst" tabindex="-1" aria-hidden="true">↺</button>';
    box.appendChild(top);
    el('crsAuto').addEventListener('click', function () { state.crsAuto = !state.crsAuto; render(); });
    function row(id, lbl, tip, dec, inc, rst) {
      var d = document.createElement('div'); d.className = 'irow';
      d.innerHTML = '<span class="ilbl"><span data-tip="' + tip + '">' + lbl + '</span></span>' +
        '<button type="button" aria-label="' + lbl + ' left">◀</button><output id="' + id + '" aria-live="polite"></output>' +
        '<button type="button" aria-label="' + lbl + ' right">▶</button><button type="button" class="rst" id="' + id + 'Rst" aria-label="Reset ' + lbl + '" title="Reset ' + lbl + '">↺</button>';
      box.appendChild(d);
      var b = d.querySelectorAll('button');
      holdButton(b[0], dec); holdButton(b[1], inc); b[2].addEventListener('click', function () { rst(); render(); });
    }
    function turn(d, m) { var h = state.hdg === null ? compute().trueBrg : state.hdg; state.hdg = mod(Math.round(h) + d * m, 360); render(); }
    function crsStep(d, m) { state.crsAuto = false; state.crs = mod(state.crs + d * m, 360); render(); }
    row('crsVal', 'CRS', 'crsctl', function (m) { crsStep(-1, m); }, function (m) { crsStep(1, m); }, function () { state.crsAuto = true; });
    row('hdgVal', 'HDG', 'hdgctl', function (m) { turn(-1, m); }, function (m) { turn(1, m); }, function () { state.hdg = null; });
  })();

  // ---- Render ------------------------------------------------------------
  function render(now) {
    now = now || performance.now();
    var r = compute();
    if (state.crsAuto && r.ind !== null) state.crs = mod(Math.round(r.ind), 360);
    updateReadouts(r);
    updRun(); updNrb(); updArb(); updIdent(); updOn15(); updOn135();
    put(el('val-speed'), '1 rev / ' + SPEEDS[state.speed] + ' s');
    el('val-speed').classList.toggle('off', state.speed !== SPEED_NOM);
    el('rst-speed').disabled = state.speed === SPEED_NOM;
    live(el('val-rot'), !state.running); put(el('val-rot'), 'NRB + ' + Math.floor(state.rot) + '°');
    el('rst-rot').disabled = Math.floor(state.rot) === 0 && !state.running ? true : false;
    CONTROLS.forEach(function (c) {
      var v = el('val-' + c.key), moved = Math.abs(tx[c.key] - c.nominal) > 1e-9;
      put(v, c.fmt(tx[c.key])); v.classList.toggle('off', moved); el('rst-' + c.key).disabled = !moved;
    });
    var nom = makeTx(), moved = Object.keys(nom).some(function (k) { return tx[k] !== nom[k]; }) ||
      state.running !== !reduced || !state.crsAuto || state.hdg !== null || state.speed !== SPEED_NOM;
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    el('lg15').style.display = state.parts ? '' : 'none';
    drawPattern(r, now);
    drawGraph(r);
    drawIndicator(r);
    put(el('hdgVal'), deg3(hdgEff(r)));
    el('hdgValRst').disabled = state.hdg === null; el('hdgVal').classList.toggle('off', state.hdg !== null);
    put(el('crsVal'), deg3(state.crs)); el('crsValRst').disabled = state.crsAuto; el('crsVal').classList.toggle('off', !state.crsAuto);
    var ab = el('crsAuto'); ab.setAttribute('aria-pressed', String(state.crsAuto)); ab.classList.toggle('on', state.crsAuto);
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
  var lastId = 0;
  function tick(t) {
    var dt = Math.min(100, t - last); last = t;
    if (state.running) {
      var prev = state.rot;
      state.rot = mod(state.rot + dt / (SPEEDS[state.speed] * 1000) * 360, 360);
      checkBursts(prev);
      render(t);
    } else if (t < burstFlash.until + 50 || identState(t) !== lastId) render(t);
    lastId = identState(t);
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
    if (e.target.classList && e.target.classList.contains('lesson-body')) return; // the arrows scroll the lesson text while it has the focus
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
    tx = makeTx(); state.radial = DEFAULT_RADIAL; state.hdg = null; state.crsAuto = true; state.rot = 0; state.speed = SPEED_NOM; state.running = !reduced;
    window.TacanSim.tx = tx; render();
  }
  el('resetAllBtn').addEventListener('click', resetAll);

  window.TacanSim = { resetAll: resetAll, state: state, tx: tx, compute: compute, render: render };
  render();
  requestAnimationFrame(tick);
})();
