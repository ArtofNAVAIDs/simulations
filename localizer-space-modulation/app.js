/* Localizer RF Pattern Development and Localizer Space Modulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model
 * --------------
 * One antenna pair of the 14 element single frequency LPDA array radiates an
 * unmodulated carrier (CW). The two antennas sit at -d/2 and +d/2 from centerline.
 * At azimuth theta (far field, + = right) the right antenna's path is shorter by
 * d*sin(theta), so its signal arrives with a phase lead of psi = 360 * d*sin(theta)/lambda.
 *   CSB feed: L 0 deg, R 0 deg   -> field = 2a*cos(psi/2)  (max on centerline)
 *   SBO feed: L 0 deg, R 180 deg -> field = 2a*sin(psi/2)  (null on centerline,
 *             phase reverses across centerline)
 * Each LPDA element has a cos(theta)^4 pattern (ELEMENT_EXP).
 * CSB + SBO: both radiate together. The SBO is fed 90 deg from the CSB at the feedpoint
 * (the normal condition). Off course the left and right SBO phasors each tilt toward the
 * carrier, so their sum lands in line with (or against) the CSB carrier.
 * In quad (shifted 90 deg from normal) the sum arrives 90 deg from the carrier instead.
 */
(function () {
  'use strict';
  // Shared by two pages: data-mode="rf" (RF Pattern Development: CSB / SBO RF only) and
  // data-mode="mod" (Space Modulation: CSB + SBO with 90/150 Hz modulation).
  var MODE = document.body.getAttribute('data-mode') === 'mod' ? 'mod' : 'rf';

  // ---- Fixed values ------------------------------------------------------
  var FREQ_MHZ = 110.0;                                   // carrier used for all spacings
  var LAMBDA_IN = 299792458 / (FREQ_MHZ * 1e6) / 0.0254;  // wavelength in inches (about 107.3)
  var ANGLE_MAX = 90;                                     // plot covers +/-90 deg
  var ELEMENT_EXP = 4;                                    // element pattern cos(theta)^n; n = 4 (same as the RF page)
  var SBO_LEVEL = 0.5;                                    // SBO field relative to CSB in CSB + SBO mode (drawing only)

  // Distance of each antenna from centerline, inches (14 element LPDA array).
  // [whole, numerator, denominator]
  var HALF = [[32, 7, 32], [112, 11, 16], [193, 5, 32], [273, 5, 8], [354, 3, 32], [434, 9, 16], [515, 1, 32]];
  // Distribution (pair n uses index n-1; L and R amplitudes are equal)
  var CSB_AMP = [1.000, 0.394, 0.394, 0.212, 0.212, 0.060, 0.060];
  var SBO_AMP = [1.000, 0.759, 0.414, 0.586, 0.276, 0.379, 0.138];
  var FEED = { csb: { L: 0, R: 0 }, sbo: { L: 0, R: 180 } };

  var COLORS = { csb: '#1A9940', sbo: '#1A52AD', res: '#007A81', left: '#B45309', right: '#0891B2',
                 obsA: '#78350F', obsB: '#B8860B', array: '#F28C28', ink: '#1b2430', muted: '#5b6675',
                 grid: '#dde3ea', gridDark: '#bfc7d1', idle: '#b9c3d0' };
  // 14/10 clearance colors, as in the Localizer sim: CSB red, SBO violet, resultant purple.
  // COLORS.csb / .sbo / .res follow the carrier being drawn, so everything clearance takes these.
  var BASE = { csb: COLORS.csb, sbo: COLORS.sbo, res: COLORS.res }, CLR = { csb: '#E3171F', sbo: '#8000FF', res: '#AD409F' };
  ['csb', 'sbo', 'res'].forEach(function (k) {
    Object.defineProperty(COLORS, k, { get: function () { return state && state.dual && sysKey() === 'clear' ? CLR[k] : BASE[k]; } });
  });

  // Dual frequency 14 element array (course + clearance on the same antennas). Distances from centerline
  // in inches. Signed amplitudes: a negative CSB is fed 180 deg; a negative SBO has its left/right phases
  // swapped. The SBO phases (L 180, R 0 for the course) are taken 180 deg round to this sim's SBO reference
  // (L 0, R 180), which keeps 90 Hz on the right for both carriers.
  var DUAL_HALF = [32.25, 116.5, 211.0, 305.5, 400.0, 494.5, 595.0];
  var ARRAYS = {
    single: { half: HALF.map(function (h) { return h[0] + h[1] / h[2]; }), csb: CSB_AMP, sbo: SBO_AMP },
    course: { half: DUAL_HALF, csb: [0.8535, 1.0000, 0.7751, 0.4443, 0.2219, 0.0344, 0], sbo: [0.1220, 0.5970, 0.9500, 1.0000, 0.8465, 0.6050, 0.3070] },
    clear:  { half: DUAL_HALF, csb: [1.0000, -0.1440, 0, -0.2700, -0.0786, 0, 0], sbo: [1.0000, 0.5000, 0.2800, 0.1800, -0.0500, 0, 0] }
  };
  var CL_DB_DOWN = Math.pow(10, -10 / 20);   // clearance CSB peak 10 dB below the course CSB peak
  var CL_LEVEL = 1;   // clearance vs course amplitude: both distributions taken on one scale
  var DET = 'linear'; // receiver detector for course + clearance: 'linear' (envelope, capture effect) or 'square' (power weighted)
  var SYSO = null;    // carrier override while one system is drawn or calculated
  function sysKey() { return !state.dual ? 'single' : SYSO || (state.sys === 'clear' ? 'clear' : 'course'); }
  function withSys(k, fn) { var o = SYSO; SYSO = k; try { return fn(); } finally { SYSO = o; } }
  function arrD() { return ARRAYS[sysKey()]; }
  function both2() { return state.dual && state.sys === 'both'; }   // course and clearance radiating together
  function halfIn(p) { return arrD().half[p - 1]; }
  function halfTxt(p) { if (sysKey() === 'single') { var h = HALF[p - 1]; return h[0] + ' ' + h[1] + '/' + h[2] + ' in'; } return (Math.round(halfIn(p) * 100) / 100) + ' in'; }
  function spacingIn(p) { return 2 * halfIn(p); }
  function ampOf(p, feed) { return arrD()[feed === 'sbo' ? 'sbo' : 'csb'][p - 1]; }
  function sysName(k) { return { single: '', course: 'Course', clear: 'Clearance' }[k || sysKey()]; }
  // "All pairs": position 8 on the pair slider, every antenna radiating with its distribution amplitude
  var ALL = 8;
  function isAll(p) { return (p || state.pair) === ALL; }
  // per system: csb = 1 / peak of the composite CSB (so the CSB peak is 1), sbo = composite SBO scale, g = SBO sideband gain
  var NORM = { single: { csb: 1, sbo: 1, g: 1 }, course: { csb: 1, sbo: 1, g: 1 }, clear: { csb: 1, sbo: 1, g: 1 } };
  function nrm() { return NORM[sysKey()]; }
  var BOTH_SCALE = 1;   // clearance field on the course scale (course + clearance view)

  // ---- State -------------------------------------------------------------
  // Space modulation always shows the whole array (by design): no single pair selection on that page
  var DEFAULTS = { feed: MODE === 'mod' ? 'both' : 'csb', pair: MODE === 'mod' ? ALL : 1, obs: [0, 25], ampScale: false, quad: true, phaObs: 0, showB: false, view: 'polar', dual: false, sys: 'course' };
  var state = { feed: DEFAULTS.feed, pair: DEFAULTS.pair, obs: DEFAULTS.obs.slice(), ampScale: false, animate: true, quad: true, phaObs: 0, showB: false, view: DEFAULTS.view, dual: false, sys: 'course' };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) state.animate = false;

  // ---- Physics -----------------------------------------------------------
  var D2R = Math.PI / 180;
  function element(theta) { var c = Math.cos(theta * D2R); return c <= 0 ? 0 : Math.pow(c, ELEMENT_EXP); }
  function both() { return state.feed === 'both'; }
  function sboQ() { return both() && state.quad ? 90 : 0; }
  // feed phase of each antenna (deg). In CSB + SBO mode the SBO is offset by the quadrature setting.
  function feedPhase(kind, side) { return kind === 'csb' ? 0 : sboQ() + (side === 'R' ? 180 : 0); }
  function level(kind, p) { var l = state.ampScale ? ampOf(p, kind) : 1; return kind === 'sbo' && both() ? l * SBO_LEVEL : l; }
  // Signals at azimuth theta: amplitude and phase (deg) of each antenna and the resultant.
  // Antenna amplitudes are 0.5 each (unscaled) so a perfect add gives 1.0.
  // feedPt true: at the feedpoint (no path difference, no element pattern).
  function field(theta, kind, p, feedPt) {
    p = p || state.pair;
    if (p === ALL) return fieldAll(theta, kind);
    var d = spacingIn(p), psi = feedPt ? 0 : 360 * d * Math.sin(theta * D2R) / LAMBDA_IN;
    var a = 0.5 * (feedPt ? 1 : element(theta)) * level(kind, p);
    var phL = feedPhase(kind, 'L') - psi / 2, phR = feedPhase(kind, 'R') + psi / 2;
    var re = a * (Math.cos(phL * D2R) + Math.cos(phR * D2R)), im = a * (Math.sin(phL * D2R) + Math.sin(phR * D2R));
    // signed array factor: + = same phase as the centerline/right-side reference, - = reversed 180 deg
    var af = kind === 'sbo' ? Math.sin(psi / 2 * D2R) : Math.cos(psi / 2 * D2R);
    return { psi: psi, path: d * Math.sin(theta * D2R), a: a, phL: phL, phR: phR, re: re, im: im,
             res: Math.hypot(re, im), phRes: Math.atan2(im, re) / D2R, signed: 2 * a * af };
  }
  // All pairs: sum every antenna. Left side sum_n amp_n e^{j(feed_L - psi_n/2)}, right side mirrors it.
  // CSB normalized to 1 on course; SBO scaled so its peak (about +/-5 deg) equals the CSB there, as in the chart.
  function fieldAll(theta, kind) {
    var e = element(theta), re = 0, im = 0, sg = 0;
    for (var i = 1; i <= 7; i++) {
      var psi = 360 * spacingIn(i) * Math.sin(theta * D2R) / LAMBDA_IN, a = 0.5 * e * ampOf(i, kind);
      var phL = feedPhase(kind, 'L') - psi / 2, phR = feedPhase(kind, 'R') + psi / 2;
      re += a * (Math.cos(phL * D2R) + Math.cos(phR * D2R)); im += a * (Math.sin(phL * D2R) + Math.sin(phR * D2R));
      sg += 2 * a * (kind === 'sbo' ? Math.sin(psi / 2 * D2R) : Math.cos(psi / 2 * D2R));
    }
    var n = nrm(), k = (kind === 'sbo' ? n.sbo : n.csb) * (sysKey() === 'clear' ? BOTH_SCALE : 1);
    return { psi: 0, path: 0, a: 0, phL: 0, phR: 0, re: re * k, im: im * k, res: Math.hypot(re, im) * k,
             phRes: Math.atan2(im, re) / D2R, signed: sg * k, all: true };
  }
  function signals(theta, p) { return field(theta, both() ? 'csb' : state.feed, p); }
  // ---- CSB + SBO with 90/150 Hz modulation -----------------------------------
  // Each sideband pair (upper + lower) of a tone is drawn as one phasor, as in the classic diagrams.
  // CSB: carrier plus 90 and 150 Hz sidebands in phase with it (CSB_MOD each, SDM 40%).
  // SBO: 90 and 150 Hz sidebands only, fed 90 deg from the CSB (+/-90 deg, the normal condition) and
  //      180 deg apart from each other; the right antenna is 180 deg from the left.
  var CSB_MOD = 0.20;   // depth of each tone in the CSB
  var SBO_SB = 0.10;    // SBO sideband phasor per tone, relative to the CSB carrier (fixed teaching value)
  function cx(m, deg) { return [m * Math.cos(deg * D2R), m * Math.sin(deg * D2R)]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cmag(a) { return Math.hypot(a[0], a[1]); }
  function cang(a) { return Math.atan2(a[1], a[0]) / D2R; }
  // phasors for one antenna: [amplitude, phase deg]. feedPt: no path difference and no element pattern.
  var VKEYS = ['car', 'c90', 'c150', 's90', 's150'];
  function antVecs(theta, side, feedPt) {
    if (!isAll()) return pairVecs(theta, side, feedPt, state.pair, false);
    // All pairs: the phasors of all 7 antennas on this side, summed
    var z = {};
    VKEYS.forEach(function (k) { z[k] = [0, 0]; });
    for (var i = 1; i <= 7; i++) {
      var v = pairVecs(theta, side, feedPt, i, true);
      VKEYS.forEach(function (k) { z[k] = cadd(z[k], cx(v[k][0], v[k][1])); });
    }
    var out = { rot: cmag(z.car) > 1e-9 ? cang(z.car) : 0 };
    VKEYS.forEach(function (k) { out[k] = [cmag(z[k]), cang(z[k])]; });
    return out;
  }
  function pairVecs(theta, side, feedPt, p, comp) {
    var psi = feedPt ? 0 : 360 * spacingIn(p) * Math.sin(theta * D2R) / LAMBDA_IN;
    var e = feedPt ? 1 : element(theta), rot = side === 'L' ? -psi / 2 : psi / 2;
    // All pairs: sideband gain nrm().g is calibrated below so DDM is 0.155 at 2 deg (4 deg course width)
    var cA = comp ? 0.5 * e * ampOf(p, 'csb') * nrm().csb : 0.5 * e * (state.ampScale ? ampOf(p, 'csb') : 1);
    var sA = comp ? 0.5 * e * SBO_SB * nrm().g * ampOf(p, 'sbo') * nrm().csb : 0.5 * e * SBO_SB * (state.ampScale ? ampOf(p, 'sbo') : 1);
    var q = state.quad ? 90 : 0, s90 = (side === 'L' ? q : q + 180);
    return { rot: rot, car: [cA, rot], c90: [cA * CSB_MOD, rot], c150: [cA * CSB_MOD, rot],
             s90: [sA, s90 + rot], s150: [sA, s90 + 180 + rot] };
  }
  // Course + clearance: the receiver gets both carriers a few kHz apart. Its detector output is the
  // envelope averaged over their beat; each carrier's tones come through in proportion to its weight.
  // Linear (envelope) detector: the stronger carrier captures the DDM, the weaker one pulls it only a little.
  function detWeights(E1, E2) {
    if (DET === 'square') return [E1 * E1, E2 * E2];
    var w1 = 0, w2 = 0, N = 72;
    for (var i = 0; i < N; i++) {
      var ph = (i + 0.5) / N * 2 * Math.PI, c = Math.cos(ph), m = Math.hypot(E1 + E2 * c, E2 * Math.sin(ph));
      if (m < 1e-12) continue;
      w1 += (E1 + E2 * c) / m; w2 += (E2 + E1 * c) / m;
    }
    return [w1 * E1 / N, w2 * E2 / N];
  }
  function modAt(theta) {
    if (!both2()) return modAtSys(theta);
    var c = withSys('course', function () { return modAtSys(theta); }), l = withSys('clear', function () { return modAtSys(theta); });
    var E1 = c.car, E2 = l.car * BOTH_SCALE, w = detWeights(E1, E2), s = w[0] + w[1], f1 = s > 1e-12 ? w[0] / s : 1, f2 = 1 - f1;
    var main = E2 > E1 ? l : c, md = {};
    for (var k in main) md[k] = main[k];
    md.main = main; md.sys = E2 > E1 ? 'clear' : 'course'; md.course = c; md.clear = l; md.E1 = E1; md.E2 = E2; md.share = f1;
    md.m90 = f1 * c.m90 + f2 * l.m90; md.m150 = f1 * c.m150 + f2 * l.m150; md.q90 = f1 * c.q90 + f2 * l.q90; md.q150 = f1 * c.q150 + f2 * l.q150;
    var raw = md.m150 - md.m90, car = DET === 'square' ? Math.hypot(E1, E2) : s;
    md.ddmRaw = raw; md.ddm = Math.max(-DDM_MAX, Math.min(DDM_MAX, raw)); md.sat = Math.abs(raw) > DDM_MAX;
    md.sdm = md.m90 + md.m150; md.car = car; md.noCar = car < 0.02; md.low = car < LOW_SIG;
    return md;
  }
  function modAtSys(theta) {
    var L = antVecs(theta, 'L'), Rr = antVecs(theta, 'R');
    function sum(keys) { var z = [0, 0]; [L, Rr].forEach(function (a) { keys.forEach(function (k) { z = cadd(z, cx(a[k][0], a[k][1])); }); }); return z; }
    var C = sum(['car']), S90 = sum(['c90', 's90']), S150 = sum(['c150', 's150']), c2 = C[0] * C[0] + C[1] * C[1];
    function depth(S) { return c2 < 1e-10 ? [0, 0] : [(S[0] * C[0] + S[1] * C[1]) / c2, (S[1] * C[0] - S[0] * C[1]) / c2]; }
    var d90 = depth(S90), d150 = depth(S150);
    var full = isAll() ? 1 : 2 * 0.5 * (state.ampScale ? ampOf(state.pair, 'csb') : 1);
    var raw = d150[0] - d90[0], car = cmag(C) / full;
    // The receiver's DDM indication stops at DDM_MAX (hard stop). The flag comes from low signal, not from DDM.
    return { L: L, R: Rr, C: C, S90: S90, S150: S150, m90: d90[0], m150: d150[0], q90: d90[1], q150: d150[1],
             ddm: Math.max(-DDM_MAX, Math.min(DDM_MAX, raw)), ddmRaw: raw, sat: Math.abs(raw) > DDM_MAX,
             sdm: d90[0] + d150[0], car: car, noCar: car < 0.02, low: car < LOW_SIG };
  }
  var DDM_MAX = 0.400;   // hard stop on the displayed DDM
  var LOW_SIG = 0.10;    // carrier below 10% (-20 dB) of the pair's centerline level: low signal, receiver flag
  function fmtDdm(v, sat) { var a = Math.abs(v); return a < 0.0005 ? '0.000' : (sat ? '≥' : '') + a.toFixed(3) + (v < 0 ? ' 90' : ' 150'); }
  function fmtDepth(v) { return v < -0.00005 ? '—' : Math.abs(v * 100).toFixed(2) + '%'; }   // below zero: no depth to read
  function rxStatus(md) {
    if (md.noCar || md.low) return ['Flag: low signal', 'flag'];
    if (md.sat) return ['DDM at limit', 'warn'];
    return ['Valid', 'ok'];
  }
  (function calibrateAll() {
    var sp = state.pair, sq = state.quad, sf = state.feed, sd = state.dual, ss = state.sys;
    state.pair = ALL; state.quad = true; state.feed = 'both';
    [['single', false], ['course', true], ['clear', true]].forEach(function (c) {
      state.dual = c[1]; state.sys = c[0] === 'clear' ? 'clear' : 'course';
      var n = NORM[c[0]], pk = 0, pa = 5, t, v;
      n.csb = 1; n.sbo = 1; n.g = 1;
      for (t = 0; t <= 60; t += 0.05) { v = fieldAll(t, 'csb').res; if (v > pk) pk = v; }
      n.csb = pk > 0 ? 1 / pk : 1; pk = 0;
      for (t = 0.5; t <= (c[0] === 'clear' ? 40 : 15); t += 0.05) { v = Math.abs(fieldAll(t, 'sbo').signed); if (v > pk) { pk = v; pa = t; } }
      n.sbo = pk > 0 ? fieldAll(pa, 'csb').res / pk : 1;
      var d = Math.abs(modAtSys(2).ddmRaw); n.g = d > 1e-9 ? 0.155 / d : 1;   // clearance too: DDM 0.155 at 2 deg on its own
    });
    // Clearance shown 10 dB below the course (clearance CSB peak at -10 dB re the course CSB peak).
    // Course + Clearance (receiver capture) is still in the code but has no button; with it the figure scale was CL_LEVEL * NORM.course.csb / NORM.clear.csb.
    BOTH_SCALE = CL_DB_DOWN;
    state.pair = sp; state.quad = sq; state.feed = sf; state.dual = sd; state.sys = ss;
  })();
  function lobeCount(p) {   // count sign changes of the array factor over +/-90 deg
    var n = 1, prev = null;
    for (var t = -89.95; t <= 89.95; t += 0.05) {
      var s = signals(t, p).signed; if (Math.abs(s) < 1e-9) continue;
      var sg = s > 0; if (prev !== null && sg !== prev) n++; prev = sg;
    }
    return n;
  }
  function wrap(deg) { deg = ((deg + 180) % 360 + 360) % 360 - 180; return Math.abs(deg + 180) < 1e-9 ? 180 : deg; }

  // ---- Canvas helpers ----------------------------------------------------
  var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  function setup(c) {
    if (typeof c === 'string') c = document.getElementById(c);
    var w = c.width, h = c.height;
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
  function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function el(id) { return document.getElementById(id); }
  function put(n, s) { if (n.textContent !== s) n.textContent = s; }   // leave unchanged readouts alone: they are live regions

  var pat = setup('patternCanvas'), arr = setup('arrayCanvas'), pha = document.getElementById('phasorCanvas') ? setup('phasorCanvas') : null;

  // ---- Radiation pattern -------------------------------------------------
  var geom = null;
  // dB chart: signal strength in dB vs azimuth
  function drawPatternDb() {
    var ctx = pat.ctx, W = pat.w, H = pat.h; clear(pat);
    var AZ = isAll() ? 40 : 90, DBMIN = -30, L = 46, Rx = W - 14, T = 34, B = H - 38;
    var dAz = isAll() ? 5 : 15;
    geom = { db: true, x0: L, x1: Rx, az: AZ };
    function X(a) { return L + (a + AZ) / (2 * AZ) * (Rx - L); }
    function Y(db) { return T + Math.min(-DBMIN, Math.max(0, -db)) / -DBMIN * (B - T); }
    ctx.lineWidth = 1;
    for (var a = -AZ; a <= AZ + 1e-9; a += dAz) {
      ctx.strokeStyle = a === 0 ? COLORS.gridDark : COLORS.grid; ctx.beginPath(); ctx.moveTo(X(a), T); ctx.lineTo(X(a), B); ctx.stroke();
      text(ctx, a, X(a), B + 14, { align: 'center', size: 11, color: COLORS.muted });
    }
    for (var db = 0; db >= DBMIN; db -= 5) {
      ctx.strokeStyle = db === 0 ? COLORS.gridDark : COLORS.grid; ctx.beginPath(); ctx.moveTo(L, Y(db)); ctx.lineTo(Rx, Y(db)); ctx.stroke();
      text(ctx, db, L - 6, Y(db), { align: 'right', base: 'middle', size: 11, color: COLORS.muted });
    }
    text(ctx, 'Azimuth (degrees)', (L + Rx) / 2, H - 6, { align: 'center', size: 11, bold: true, color: COLORS.muted });
    ctx.save(); ctx.translate(12, (T + B) / 2); ctx.rotate(-Math.PI / 2);
    text(ctx, 'Signal strength (dB)', 0, 0, { align: 'center', base: 'middle', size: 11, bold: true, color: COLORS.muted }); ctx.restore();
    text(ctx, 'Left Side (150)', L, 18, { size: 13, bold: true });
    text(ctx, 'Right Side (90)', Rx, 18, { size: 13, bold: true, align: 'right' });
    function dbOf(r) { return 20 * Math.log10(Math.max(r, 1e-6)); }
    var kinds = both() ? ['csb', 'sbo'] : [state.feed];
    ctx.save(); ctx.beginPath(); ctx.rect(L, T - 2, Rx - L, B - T + 2); ctx.clip();
    function curves(faint) {
      kinds.forEach(function (kind) {
        ctx.strokeStyle = faint ? hexA(COLORS[kind], 0.8) : COLORS[kind]; ctx.lineWidth = faint ? 2 : 2.4; ctx.lineJoin = 'round';
        ctx.setLineDash(faint ? (kind === 'sbo' ? [7, 3, 2, 3] : [2, 3]) : kind === 'sbo' && both() ? [8, 5] : []);
        ctx.beginPath();
        for (var t = -AZ, first = true; t <= AZ + 1e-9; t += 0.1, first = false) {
          var y = Y(dbOf(field(t, kind).res));
          if (first) ctx.moveTo(X(t), y); else ctx.lineTo(X(t), y);
        }
        ctx.stroke(); ctx.setLineDash([]);
      });
    }
    if (both2()) { withSys('clear', function () { curves(true); }); withSys('course', function () { curves(false); }); } else curves(false);
    ctx.restore();
    state.obs.forEach(function (az, i) {
      if (i && !state.showB) return;
      var c = i ? COLORS.obsB : COLORS.obsA, x = X(Math.max(-AZ, Math.min(AZ, az))), off = Math.abs(az) > AZ, dr = 10;
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.setLineDash(off ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(x, T + dr); ctx.lineTo(x, B); ctx.stroke(); ctx.setLineDash([]);
      if (!off) (both2() ? ['course', 'clear'] : [null]).forEach(function (sk) { withSys(sk, function () { kinds.forEach(function (kind) {
        var y = Y(dbOf(field(az, kind).res));
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, sk === 'clear' ? 3.5 : 4.5, 0, 2 * Math.PI); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = sk === 'clear' ? 2 : 2.5; ctx.stroke();
      }); }); });
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, T + dr - 4, dr, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, i ? 'B' : 'A', x, T + dr - 3, { align: 'center', base: 'middle', size: 12, bold: true, color: '#fff' });
      if (off) text(ctx, (az < 0 ? '◀ ' : '') + Math.abs(az) + '°' + (az > 0 ? ' ▶' : ''), x + (az < 0 ? 14 : -14), T + dr - 3, { align: az < 0 ? 'left' : 'right', base: 'middle', size: 11, bold: true, color: c });
    });
  }
  function drawPattern() {
    if (state.view === 'db') return drawPatternDb();
    var ctx = pat.ctx, W = pat.w, H = pat.h; clear(pat);
    var ox = W / 2, oy = H - 14, R = Math.min(W / 2 - 46, H - 50);
    geom = { ox: ox, oy: oy, R: R };
    function pt(theta, r) { var a = theta * D2R; return [ox + r * Math.sin(a), oy - r * Math.cos(a)]; }
    // grid: azimuth spokes and relative field rings
    for (var d = -90; d <= 90; d += 10) {
      var p = pt(d, R);
      ctx.strokeStyle = d === 0 ? COLORS.gridDark : COLORS.grid; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke();
      var q = pt(d, R + 14); text(ctx, Math.abs(d) + '°', q[0], q[1], { align: 'center', base: 'middle', size: 11, color: COLORS.muted });
    }
    [0.25, 0.5, 0.75, 1].forEach(function (f) {
      ctx.strokeStyle = f === 1 ? '#c3cad4' : COLORS.grid; ctx.setLineDash(f === 1 ? [] : [3, 3]);
      ctx.beginPath(); ctx.arc(ox, oy, R * f, Math.PI, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
    });
    text(ctx, 'Left Side (150)', 10, 18, { size: 13, bold: true });
    text(ctx, 'Right Side (90)', W - 10, 18, { size: 13, bold: true, align: 'right' });

    // lobes: split where the field changes sign; + lobes darker, - lobes lighter and dashed
    var kinds = both() ? ['csb', 'sbo'] : [state.feed];
    function lobes(faint) {
    kinds.forEach(function (kind) {
    var col = COLORS[kind];
    var step = 0.05, lobe = [], sign = null;
    function flush() {
      if (lobe.length < 2) { lobe = []; return; }
      ctx.beginPath(); ctx.moveTo(ox, oy);
      lobe.forEach(function (c) { ctx.lineTo(c[0], c[1]); });
      ctx.closePath();
      if (!faint) { ctx.fillStyle = hexA(col, sign ? 0.22 : 0.07); ctx.fill(); }
      ctx.strokeStyle = faint ? hexA(col, 0.85) : col; ctx.lineWidth = faint ? 1.8 : 2.2; ctx.lineJoin = 'round';
      ctx.setLineDash(faint ? (kind === 'sbo' ? [7, 3, 2, 3] : [2, 3]) : sign ? [] : [6, 4]); ctx.stroke(); ctx.setLineDash([]);
      lobe = [];
    }
    for (var t = -ANGLE_MAX; t <= ANGLE_MAX + 1e-9; t += step) {
      var s = field(t, kind).signed, sg = s >= 0;
      if (sign !== null && sg !== sign && Math.abs(s) > 1e-12) { lobe.push([ox, oy]); flush(); }
      if (Math.abs(s) > 1e-12) sign = sg;
      lobe.push(pt(t, R * Math.abs(s)));
    }
    flush();
    });
    }
    if (both2()) { withSys('clear', function () { lobes(true); }); withSys('course', function () { lobes(false); }); } else lobes(false);
    if (state.feed !== 'csb') text(ctx, 'SBO null on centerline', ox + 20, oy + 7, { size: 11, bold: true, color: COLORS.sbo, base: 'middle' });

    // observation points
    state.obs.forEach(function (az, i) {
      if (i && !state.showB) return;
      var c = i ? COLORS.obsB : COLORS.obsA, tip = pt(az, R), sg = signals(az), dr = state.showB ? 11 : 14;
      ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      (both2() ? ['course', 'clear'] : [null]).forEach(function (sk) { withSys(sk, function () { kinds.forEach(function (kind) {   // where the line meets each pattern
        var on = pt(az, R * field(az, kind).res);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(on[0], on[1], sk === 'clear' ? 3.5 : 4.5, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = sk === 'clear' ? 2 : 2.5; ctx.stroke();
      }); }); });
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tip[0], tip[1], dr, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, i ? 'B' : 'A', tip[0], tip[1] + 1, { align: 'center', base: 'middle', size: state.showB ? 12 : 14, bold: true, color: '#fff' });
    });

    // antenna pair marker at the origin
    ctx.fillStyle = COLORS.array;
    ctx.fillRect(ox - 12, oy + 3, 5, 9); ctx.fillRect(ox + 7, oy + 3, 5, 9);
  }

  // ---- Array to scale ----------------------------------------------------
  var arrGeom = [];
  function drawArray() {
    var ctx = arr.ctx, W = arr.w, H = arr.h; clear(arr);
    var cx = W / 2, span = W - 70, scale = span / (2 * halfIn(7)), ty = 34, col = both() ? COLORS.res : COLORS[state.feed];
    arrGeom = [];
    // centerline
    ctx.strokeStyle = COLORS.gridDark; ctx.setLineDash([6, 3, 2, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx, 10); ctx.lineTo(cx, H - 6); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, '℄', cx, 10, { align: 'center', size: 12, color: COLORS.muted, base: 'top' });
    for (var p = 1; p <= 7; p++) {
      [-1, 1].forEach(function (side) {
        var x = cx + side * halfIn(p) * scale, on = isAll() ? ampOf(p, 'csb') !== 0 || ampOf(p, 'sbo') !== 0 : p === state.pair;
        arrGeom.push({ x: x, pair: p });
        var ac = both() ? (side < 0 ? COLORS.left : COLORS.right) : col;   // active L amber, R cyan, as in the phasors
        ctx.fillStyle = on ? ac : '#fff'; ctx.strokeStyle = on ? ac : COLORS.idle; ctx.lineWidth = on ? 2 : 1.5;
        ctx.beginPath(); ctx.moveTo(x - 9, ty); ctx.lineTo(x + 9, ty); ctx.lineTo(x, ty + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, ty + 20); ctx.lineTo(x, ty + 30); ctx.stroke();
        text(ctx, p + (side < 0 ? 'L' : 'R'), x, ty - 6, { align: 'center', size: 11, bold: on, color: on ? COLORS.ink : COLORS.muted });
        if (on && !isAll()) {
          var sd = side < 0 ? 'L' : 'R';
          if (both()) {
            var lx = x - side * 10, al = side < 0 ? 'right' : 'left';   // anchor toward the centerline so pair 1 labels don't collide
            var q = (state.quad ? 90 : 0) + (ampOf(p, 'sbo') < 0 ? 180 : 0), s90 = wrap(sd === 'L' ? q : q + 180), s150 = wrap(s90 + 180);
            text(ctx, 'CSB ' + (ampOf(p, 'csb') < 0 ? 180 : 0) + '°', lx, ty + 42, { align: al, size: 11, bold: true, color: COLORS.csb });
            text(ctx, 'SBO90 ' + s90 + '°', lx, ty + 55, { align: al, size: 11, bold: true, color: COLORS.sbo });
            text(ctx, 'SBO150 ' + s150 + '°', lx, ty + 68, { align: al, size: 11, bold: true, color: COLORS.sbo });
          } else text(ctx, feedPhase(state.feed, sd) + '°', x, ty + 42, { align: 'center', size: 11, bold: true, color: col });
        }
      });
    }
    if (isAll()) {
      var nOn = arrGeom.filter(function (g) { return ampOf(g.pair, 'csb') !== 0 || ampOf(g.pair, 'sbo') !== 0; }).length;
      text(ctx, both2() ? 'Course and clearance radiate together, each fed per its own distribution'
                        : (nOn === 14 ? 'All 14 antennas radiate' : nOn + ' of 14 antennas radiate') + (state.dual ? ' the ' + sysName().toLowerCase() : '') + ', fed per the amplitude and phase distribution',
           cx, ty + 50, { align: 'center', size: 12, bold: true, color: '#1F3264' });
      var lines = both2() ? ['course', 'clear'] : [null], yy = ty + 68;
      lines.forEach(function (sk) { withSys(sk, function () {
        var nc = [], ns = [];
        for (var i = 1; i <= 7; i++) { if (ampOf(i, 'csb') < 0) nc.push(i); if (ampOf(i, 'sbo') < 0) ns.push(i); }
        text(ctx, (sk ? sysName() + ': ' : '') + 'CSB 0°' + (nc.length ? ' (180° on pairs ' + nc.join(', ') + ')' : ' on every antenna') + ' · SBO ' + (state.quad ? '+90° left, −90° right' : '0° left, 180° right') +
             (ns.length ? ' (reversed on pair ' + ns.join(', ') + ')' : ''), cx, yy, { align: 'center', size: 11, bold: true, color: COLORS.sbo });
        yy += 16;
      }); });
      var ap = spacingIn(7);
      text(ctx, 'Aperture (7L to 7R) ' + fmtIn(ap) + ' = ' + (ap / LAMBDA_IN).toFixed(2) + ' λ', cx, yy + 8, { align: 'center', size: 12, color: COLORS.ink });
      return;
    }
    // dimension lines from centerline to the active pair
    var y = ty + (both() ? 90 : 66), xs = halfIn(state.pair) * scale;
    ctx.strokeStyle = COLORS.ink; ctx.fillStyle = COLORS.ink; ctx.lineWidth = 1.2;
    [-1, 1].forEach(function (side) {
      var x1 = cx + side * xs;
      ctx.beginPath(); ctx.moveTo(cx, y); ctx.lineTo(x1, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x1 - side * 7, y - 4); ctx.lineTo(x1 - side * 7, y + 4); ctx.closePath(); ctx.fill();
      ctx.setLineDash([2, 3]); ctx.strokeStyle = COLORS.idle;
      ctx.beginPath(); ctx.moveTo(x1, ty + 30); ctx.lineTo(x1, y + 4); ctx.stroke(); ctx.setLineDash([]); ctx.strokeStyle = COLORS.ink;
    });
    var narrow = xs < 70;
    [-1, 1].forEach(function (side) {
      var lx = narrow ? cx + side * (xs + 8) : cx + side * xs / 2;
      ctx.font = '12px Arial'; var tw = ctx.measureText(halfTxt(state.pair)).width;
      if (!narrow) { ctx.fillStyle = '#fff'; ctx.fillRect(lx - tw / 2 - 3, y - 8, tw + 6, 16); }
      text(ctx, halfTxt(state.pair), lx, y, { align: narrow ? (side < 0 ? 'right' : 'left') : 'center', base: 'middle', size: 12 });
    });
    text(ctx, 'Pair spacing ' + fmtIn(spacingIn(state.pair)) + ' = ' + (spacingIn(state.pair) / LAMBDA_IN).toFixed(2) + ' λ', cx, y + 26,
         { align: 'center', size: 12, bold: true, color: '#1F3264' });
  }
  function fmtIn(v) { return v.toFixed(1) + ' in (' + (v / 12).toFixed(1) + ' ft)'; }

  // ---- Observation point tiles --------------------------------------------
  var OBS_TIPS = ['obsA', 'obsB'];
  var tiles = ['obsA', 'obsB'].map(function (id, i) {
    var sec = el(id), c = i ? COLORS.obsB : COLORS.obsA, L = i ? 'B' : 'A';
    sec.innerHTML =
      '<h2 id="' + id + '-h"><span class="dot" style="background:' + c + '">' + L + '</span><span data-tip="' + OBS_TIPS[i] + '">Observation point ' + L + '</span></h2>' +
      '<div class="anglebar"><button type="button" class="step" aria-label="Move point ' + L + ' 1 degree left">◀</button>' +
      '<button type="button" class="anglelabel" data-tip="azbox" aria-live="polite"></button>' +
      '<button type="button" class="step" aria-label="Move point ' + L + ' 1 degree right">▶</button></div>' +
      '<canvas class="wave" width="262" height="150" role="img" aria-label="Signals from the left antenna, the right antenna and their resultant at point ' + L + '"></canvas>' +
      (i ? '' : '<label class="chk animchk" data-tip="animate"><input type="checkbox" id="animate" checked> Animate RF signals</label>') +
      '<table class="nums">' +
      '<tr><th><span data-tip="pathdiff">Path difference</span></th><td class="v-path"></td></tr>' +
      '<tr><th><span class="l-ph" data-tip="phasediff">Phase R vs L</span></th><td class="v-ph"></td></tr>' +
      '<tr><th><span class="l-res" data-tip="resultant">Resultant</span></th><td class="v-res"></td></tr>' +
      '<tr class="r-q" hidden><th><span class="l-q" data-tip="sdm">SDM</span></th><td class="v-q"></td></tr>' +
      '<tr class="r-cc" hidden><th><span data-tip="ddmcc">DDM course / clr</span></th><td class="v-cc"></td></tr>' +
      '<tr class="r-cap" hidden><th><span data-tip="capture">Clearance vs course</span></th><td class="v-cap"></td></tr>' +
      '<tr class="r-rx" hidden><th><span data-tip="rxflag">Receiver</span></th><td class="v-rx"></td></tr>' +
      '</table>';
    var b = sec.querySelectorAll('button');
    b[0].addEventListener('click', function () { setObs(i, state.obs[i] - 1); });
    b[2].addEventListener('click', function () { setObs(i, state.obs[i] + 1); });
    b[1].addEventListener('click', function () { setObs(i, 0); });
    return { sec: sec, label: b[1], wave: setup(sec.querySelector('canvas')), path: sec.querySelector('.v-path'),
             ph: sec.querySelector('.v-ph'), res: sec.querySelector('.v-res'), lph: sec.querySelector('.l-ph'),
             lres: sec.querySelector('.l-res'), rq: sec.querySelector('.r-q'), rrx: sec.querySelector('.r-rx'), rx: sec.querySelector('.v-rx'), rcc: sec.querySelector('.r-cc'), cc: sec.querySelector('.v-cc'), rcap: sec.querySelector('.r-cap'), cap: sec.querySelector('.v-cap'), q: sec.querySelector('.v-q'), qlab: sec.querySelector('.l-q') };
  });
  // the wave canvas is taller when point A is on its own
  function sizeWave(t, h) {
    if (t.wave.h === h) return;
    var c = t.wave.c; c.width = Math.round(262 * dpr); c.height = Math.round(h * dpr);
    t.wave.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); t.wave.h = h;
  }
  function azLabel(a) { return a === 0 ? '0° (Centerline)' : Math.abs(a).toFixed(Number.isInteger(a) ? 0 : 1) + '° ' + (a < 0 ? 'Left' : 'Right'); }
  function sgn(v, dp) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(dp); }

  var tPhase = 0;   // animation phase of the carrier, deg
  function drawWave(t, sg, cb) {
    var ctx = t.wave.ctx, W = t.wave.w, H = t.wave.h; clear(t.wave);
    if (cb) return drawAudio(t, cb);
    var lanes = [['Left antenna', COLORS.left, sg.a, sg.phL], ['Right antenna', COLORS.right, sg.a, sg.phR], ['Resultant', COLORS.res, sg.res, sg.phRes]];
    var gain = 1;
    var lh = H / 3, x0 = 4, x1 = W - 4, amp = lh / 2 - 6, cycles = 2;
    lanes.forEach(function (ln, k) {
      var yc = lh * k + lh / 2 + 4;
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yc); ctx.lineTo(x1, yc); ctx.stroke();
      if (k) { ctx.strokeStyle = '#eef1f5'; ctx.beginPath(); ctx.moveTo(0, lh * k + 4); ctx.lineTo(W, lh * k + 4); ctx.stroke(); }
      ctx.strokeStyle = ln[1]; ctx.lineWidth = k === 2 ? 2.6 : 2; ctx.beginPath();
      for (var x = x0; x <= x1; x++) {
        var ph = (x - x0) / (x1 - x0) * 360 * cycles - tPhase + ln[3];
        var y = yc - amp * gain * ln[2] * Math.sin(ph * D2R);   // one antenna (0.5) fills half the lane, a full resultant (1.0) all of it
        if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.font = '700 10px Arial'; var tw = ctx.measureText(ln[0]).width;
      ctx.fillStyle = 'rgba(251,252,253,0.85)'; ctx.fillRect(4, lh * k + 6, tw + 6, 13);
      text(ctx, ln[0], 7, lh * k + 7, { size: 10, bold: true, color: ln[1], base: 'top' });
    });
  }
  // detected audio at the point: the 90 Hz and 150 Hz tones at their depths, and the two together
  function drawAudio(t, md) {
    var ctx = t.wave.ctx, W = t.wave.w, H = t.wave.h; clear(t.wave);
    var lh = H, x0 = 4, x1 = W - 4, amp = lh / 2 - 16, k = md.noCar ? 0 : 1;   // only the composite detected audio
    var lanes = [['Detected (90 + 150 Hz)', COLORS.res, [[md.m90, 90], [md.m150, 150]]]];
    lanes.forEach(function (ln, j) {
      var yc = lh * j + lh / 2 + 4;
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yc); ctx.lineTo(x1, yc); ctx.stroke();
      if (j) { ctx.strokeStyle = '#eef1f5'; ctx.beginPath(); ctx.moveTo(0, lh * j + 4); ctx.lineTo(W, lh * j + 4); ctx.stroke(); }
      // near a CSB null the depths can outgrow the scale: the wave is cut at the 50% lines, with a note
      var half = amp + 1, off = false;   // clear of the labels at the top
      ctx.save(); ctx.beginPath(); ctx.rect(0, yc - half, W, 2 * half); ctx.clip();
      ctx.strokeStyle = ln[1]; ctx.lineWidth = 2.4; ctx.beginPath();
      for (var x = x0; x <= x1; x++) {
        var tt = (x - x0) / (x1 - x0), v = 0;
        ln[2].forEach(function (tone) { v += tone[0] * Math.sin((tt * 360 * 3 * tone[1] / 90 - tPhase * tone[1] / 90) * D2R); });
        var y = yc - amp * k * v / 0.5;   // 50% depth fills the lane
        if (Math.abs(y - yc) > half) off = true;
        if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.restore();
      if (off) {
        ctx.strokeStyle = COLORS.muted; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
        [yc - half, yc + half].forEach(function (e) { ctx.beginPath(); ctx.moveTo(x0, e); ctx.lineTo(x1, e); ctx.stroke(); });
        ctx.setLineDash([]);
        ctx.font = '700 10px Arial'; var ow = ctx.measureText('Off scale').width;
        ctx.fillStyle = 'rgba(251,252,253,0.85)'; ctx.fillRect(W - ow - 10, lh * j + 6, ow + 6, 13);
        text(ctx, 'Off scale', W - 7, lh * j + 7, { size: 10, bold: true, color: COLORS.muted, align: 'right', base: 'top' });
      }
      ctx.font = '700 10px Arial'; var tw = ctx.measureText(ln[0]).width;
      ctx.fillStyle = 'rgba(251,252,253,0.85)'; ctx.fillRect(4, lh * j + 6, tw + 6, 13);
      text(ctx, ln[0], 7, lh * j + 7, { size: 10, bold: true, color: ln[1], base: 'top' });
    });
  }
  function drawTiles() {
    tiles.forEach(function (t, i) {
      if (i && !state.showB) return;
      var az = state.obs[i], sg = signals(az);
      put(t.label, azLabel(az));
      var pl = sg.path / LAMBDA_IN;
      t.path.textContent = isAll() ? 'one per pair (14 ant.)' : Math.abs(sg.path) < 0.05 ? '0 in (equal)' : Math.abs(sg.path).toFixed(1) + ' in = ' + Math.abs(pl).toFixed(2) + ' λ';
      t.path.title = isAll() || Math.abs(sg.path) < 0.05 ? '' : (sg.path > 0 ? 'Right' : 'Left') + ' antenna is closer';
      t.rq.hidden = !both(); t.rrx.hidden = !both(); t.rcc.hidden = t.rcap.hidden = !(both() && both2());
      if (both()) {
        var md = modAt(az);
        t.lph.textContent = '90 / 150 Hz depth'; t.lph.setAttribute('data-tip', 'depths');
        t.lres.textContent = both2() ? 'Receiver DDM' : 'DDM'; t.lres.setAttribute('data-tip', 'ddm');
        if (both2()) {
          t.cc.textContent = (md.course.noCar ? '—' : fmtDdm(md.course.ddmRaw)) + ' / ' + (md.clear.noCar ? '—' : fmtDdm(md.clear.ddmRaw));
          var rdb = 20 * Math.log10(Math.max(md.E2, 1e-6) / Math.max(md.E1, 1e-6));
          t.cap.textContent = sgn(rdb, 1) + ' dB (' + (md.sys === 'clear' ? 'clr' : 'course') + ' wins)';
        }
        t.qlab.textContent = 'SDM';
        if (md.noCar) { t.ph.textContent = 'no carrier'; t.res.textContent = '— (CSB null)'; t.q.textContent = '—'; }
        else {
          t.ph.textContent = fmtDepth(md.m90) + ' / ' + fmtDepth(md.m150);
          t.res.textContent = fmtDdm(md.ddm, md.sat);
          t.q.textContent = (md.sdm * 100).toFixed(1) + '%';
        }
        var rs = rxStatus(md); t.rx.textContent = rs[0]; t.rx.className = 'v-rx rx-' + rs[1];
        drawWave(t, sg, md);
        return;
      }
      t.lph.textContent = 'Phase R vs L'; t.lph.setAttribute('data-tip', 'phasediff');
      t.lres.textContent = 'Resultant'; t.lres.setAttribute('data-tip', 'resultant');
      t.ph.textContent = sgn(Math.round(wrap(sg.phR - sg.phL)), 0) + '°';
      var full = level(state.feed, state.pair);
      var pct = full > 0 ? sg.res / full * 100 : 0;
      t.res.textContent = pct < 0.5 ? 'null (0%)' : pct.toFixed(0) + '% ' + (pct >= 99.5 ? '(max)' : '(' + (20 * Math.log10(pct / 100)).toFixed(1) + ' dB)');
      drawWave(t, sg);
    });
  }

  // ---- Phasors (CSB + SBO mode) -------------------------------------------
  // Angles are counterclockwise positive (phase advance), 0 deg = CSB at the feedpoint, to the right.
  function vec(ctx, x0, y0, amp, deg, U, color, o) {
    o = o || {};
    var x1 = x0 + U * amp * Math.cos(deg * D2R), y1 = y0 - U * amp * Math.sin(deg * D2R);
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), lw = o.w || 2.5;
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    if (len < 1.5) { ctx.beginPath(); ctx.arc(x0, y0, 3, 0, 2 * Math.PI); ctx.fill(); return [x1, y1]; }
    var head = Math.min(11 + lw, len * 0.45), ux = dx / len, uy = dy / len;
    ctx.setLineDash(o.dash ? [6, 4] : []);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * head * 0.7, y1 - uy * head * 0.7); ctx.stroke(); ctx.setLineDash([]);
    ctx.beginPath(); ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * head - uy * head * 0.45, y1 - uy * head + ux * head * 0.45);
    ctx.lineTo(x1 - ux * head + uy * head * 0.45, y1 - uy * head - ux * head * 0.45);
    ctx.closePath(); ctx.fill();
    if (o.label) {
      var lx = x1 + 6 * Math.cos(deg * D2R), ly = y1 - 6 * Math.sin(deg * D2R);
      text(ctx, o.label, lx, ly, { size: 11, bold: true, color: color, align: Math.cos(deg * D2R) < -0.3 ? 'right' : 'left', base: 'middle' });
    }
    return [x1, y1];
  }
  function refAxis(ctx, x, y, len) {
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x + len, y); ctx.stroke(); ctx.setLineDash([]);
  }
  function rotArc(ctx, x, y, r, from, deg, color) {   // arc from angle 'from' through 'deg' (wrapped), arrow at the end
    var w = wrap(deg); if (Math.abs(w) < 2) return;
    var a0 = -from * D2R, a = -(from + w) * D2R;
    ctx.strokeStyle = color; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, a0, a, w > 0); ctx.stroke();
    var ex = x + r * Math.cos(a), ey = y + r * Math.sin(a);
    var dx = w > 0 ? Math.sin(a) : -Math.sin(a), dy = w > 0 ? -Math.cos(a) : Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(ex + dx * 5, ey + dy * 5);
    ctx.lineTo(ex - dx * 4 + nx * 4, ey - dy * 4 + ny * 4); ctx.lineTo(ex - dx * 4 - nx * 4, ey - dy * 4 - ny * 4); ctx.closePath(); ctx.fill();
  }
  function degTxt(v) { return sgn(Math.round(v), 0) + '°'; }
  function drawPhasors() {
    if (!state.showB) state.phaObs = 0;
    var rx = modAt(state.obs[state.phaObs]);
    var ph = el('phaSys');
    if (ph) ph.textContent = rx.main ? ' · ' + (rx.sys === 'clear' ? 'clearance' : 'course') + ' carrier, the stronger at point ' + (state.phaObs ? 'B' : 'A') : state.dual ? ' · ' + sysName().toLowerCase() + ' carrier' : '';
    if (rx.main) withSys(rx.sys, function () { drawPhasorsFor(rx.main, rx); }); else drawPhasorsFor(rx, null);
  }
  function drawPhasorsFor(md, rx) {
    var ctx = pha.ctx, W = pha.w, H = pha.h; clear(pha);
    var az = state.obs[state.phaObs], cw = W / 4, U = 150, US = U * (isAll() ? 2 : 3.5), P = state.phaObs ? 'B' : 'A';
    var titles = ['1. At the feedpoint', '2. At point ' + P + ' (' + azLabel(az) + ')', '3. Phasor addition at point ' + P, '4. Resultants at point ' + P];
    for (var i = 0; i < 4; i++) {
      text(ctx, titles[i], cw * i + 12, 18, { size: 13, bold: true, color: '#1F3264', base: 'middle' });
      if (i) { ctx.strokeStyle = '#d5dbe3'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cw * i, 8); ctx.lineTo(cw * i, H - 8); ctx.stroke(); }
    }
    // 1 + 2: each antenna's carrier, with the 150 Hz sidebands above and the 90 Hz sidebands below
    var yA = { L: 118, R: 288 };
    [0, 1].forEach(function (stage) {
      ['L', 'R'].forEach(function (sd) {
        var v = stage ? md[sd] : antVecs(az, sd, true), y = yA[sd], x0 = cw * stage + cw / 2, dash = sd === 'L';
        text(ctx, isAll() ? (sd === 'L' ? 'Left side, 7 antennas summed' : 'Right side, 7 antennas summed') : (sd === 'L' ? 'Left antenna' : 'Right antenna'), cw * stage + 12, y - 78, { size: 11, bold: true, color: sd === 'L' ? COLORS.left : COLORS.right });
        refAxis(ctx, x0, y, 120);
        vec(ctx, x0, y, v.car[0], v.car[1], U, COLORS.csb, { dash: dash, w: 3, label: sd + (stage ? ' carrier' : ' Carrier') });
        [['150', y - 44, 'c150', 's150'], ['90', y + 44, 'c90', 's90']].forEach(function (g) {
          var gx = x0, tip = vec(ctx, gx, g[1], v[g[2]][0], v[g[2]][1], US, COLORS.csb, { dash: dash, w: 2 });
          var t2 = vec(ctx, tip[0], tip[1], v[g[3]][0], v[g[3]][1], US, COLORS.sbo, { dash: dash, w: 2 });
          if (stage) { text(ctx, sd + ' ' + g[0], cw * stage + 12, g[1], { size: 10, bold: true, color: COLORS.muted, base: 'middle' }); return; }
          // feedpoint: label every phasor, CSB sideband to the left of its tail, SBO sideband beside it
          text(ctx, sd + ' CSB ' + g[0], gx - 8, g[1], { size: 11, bold: true, color: COLORS.csb, align: 'right', base: 'middle' });
          var sl = sd + ' SBO ' + g[0], vert = Math.abs(Math.sin(v[g[3]][1] * D2R)) > 0.5;
          if (vert) {   // vertical label reading top to bottom, kept on the side away from the carrier
            ctx.save(); ctx.translate(Math.max(tip[0], t2[0]) + 9, g[1] + (g[0] === '150' ? -4 : 4)); ctx.rotate(Math.PI / 2);
            text(ctx, sl, 0, 0, { size: 11, bold: true, color: COLORS.sbo, align: 'center', base: 'middle' }); ctx.restore();
          } else text(ctx, sl, Math.max(tip[0], t2[0]) + 6, g[1], { size: 11, bold: true, color: COLORS.sbo, base: 'middle' });
        });
        if (stage) {
          var sh = v.rot;
          if (Math.abs(sh) >= 0.5) {
            rotArc(ctx, x0, y, 30, 0, sh, '#1b2430');
            text(ctx, (sh < 0 ? 'phase delay ' : 'phase advance ') + Math.abs(Math.round(sh)) + '°', cw * stage + cw - 10, y - 78, { size: 11, bold: true, color: COLORS.ink, align: 'right' });
          } else text(ctx, 'no path difference', cw * stage + cw - 10, y - 78, { size: 11, color: COLORS.muted, align: 'right' });
        }
      });
    });
    // 3: tip to tail, left (dashed) then right (solid); thick teal = resultant
    var x3 = cw * 2 + cw / 2;
    [['150 Hz', 100, ['c150', 's150'], US * 0.85], ['Carrier', 210, ['car'], U * 0.9], ['90 Hz', 320, ['c90', 's90'], US * 0.85]].forEach(function (g) {
      var y = g[1], pos = [x3, y], tot = [0, 0];
      text(ctx, g[0], cw * 2 + 12, y - 40, { size: 11, bold: true, color: COLORS.muted });
      refAxis(ctx, x3, y, 140);
      ['L', 'R'].forEach(function (sd) {
        g[2].forEach(function (k) {
          var v = md[sd][k];
          pos = vec(ctx, pos[0], pos[1], v[0], v[1], g[3], k.charAt(0) === 's' ? COLORS.sbo : COLORS.csb, { dash: sd === 'L', w: 1.8 });
          tot = cadd(tot, cx(v[0], v[1]));
        });
      });
      vec(ctx, x3, y, cmag(tot), cang(tot), g[3], COLORS.res, { w: 4 });
    });
    // 4: resultants referenced to the carrier; the receiver detects the in-line part of each tone
    var x4 = cw * 3 + 24, LM = 420;   // pixels per 100% depth
    if (md.noCar) {
      text(ctx, 'No carrier here (CSB null).', x4, 120, { size: 12, bold: true });
      text(ctx, 'Nothing for the receiver to detect.', x4, 140, { size: 12 });
      text(ctx, '⚑ Receiver flags: low signal', x4, 170, { size: 12, bold: true, color: '#B91C1C' });
    } else {
      var y150 = 104, yc = 160, y90 = 216;
      text(ctx, 'The carrier is the ruler: the detector reads only', x4 - 12, 38, { size: 11, color: COLORS.muted });
      text(ctx, 'how far each tone reaches along it (●).', x4 - 12, 52, { size: 11, color: COLORS.muted });
      vec(ctx, x4, yc, 1, 0, Math.min(250, U * md.car * 1.0 + 60), COLORS.res, { w: 3.5 });
      text(ctx, 'Resultant carrier', x4 + 4, yc - 12, { size: 11, bold: true, color: COLORS.res });
      var CAP = 0.62, QCAP = 0.08;   // longest depth / tilt that fits the column; more is drawn at the edge
      function capd(v) { return Math.max(-0.04, Math.min(CAP, v)); }   // negative depths stay inside this column
      var a = x4 + capd(md.m150) * LM, b = x4 + capd(md.m90) * LM;
      ctx.strokeStyle = '#c3cad3'; ctx.lineWidth = 1; ctx.setLineDash([2, 3]);   // light guides from the detected marks up to the DDM bracket
      [a, b].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, y150 - 22); ctx.lineTo(x, y90 + 8); ctx.stroke(); });
      ctx.setLineDash([]); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.5;
      [[md.m150, md.q150, y150, 'Resultant 150'], [md.m90, md.q90, y90, 'Resultant 90']].forEach(function (r) {
        var dx = capd(r[0]), dy = Math.max(-QCAP, Math.min(QCAP, r[1])), lx = x4 + dx * LM;
        refAxis(ctx, x4 + 130, r[2], 130);   // the carrier direction in this row
        // the real (tilted) tone resultant, then a drop line to where it lands on the carrier
        var tip = vec(ctx, x4, r[2], Math.hypot(dx, dy), Math.atan2(dy, dx) / D2R, LM, COLORS.res, { w: 3 });
        if (Math.abs(tip[1] - r[2]) > 2) {
          ctx.strokeStyle = '#5b6675'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(tip[0], tip[1]); ctx.lineTo(lx, r[2]); ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.fillStyle = COLORS.ink; ctx.beginPath(); ctx.arc(lx, r[2], 4, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
        text(ctx, r[3], x4 + 262, r[2] + (dy > 0.005 ? 14 : -10), { size: 11, bold: true, color: COLORS.res, align: 'right' });
      });
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.5;
      if (Math.abs(a - b) > 4) {
        var yb = y150 - 16, lo = Math.min(a, b), hi = Math.max(a, b);
        ctx.beginPath(); ctx.moveTo(lo, yb); ctx.lineTo(hi, yb); ctx.stroke();
        [[lo, 1], [hi, -1]].forEach(function (e) { ctx.fillStyle = COLORS.ink; ctx.beginPath(); ctx.moveTo(e[0], yb); ctx.lineTo(e[0] + e[1] * 7, yb - 4); ctx.lineTo(e[0] + e[1] * 7, yb + 4); ctx.closePath(); ctx.fill(); });
        text(ctx, 'DDM', (lo + hi) / 2, yb - 9, { size: 11, bold: true, align: 'center' });
      }
      var pred = Math.abs(md.ddm) < 0.0005 ? 'No tone predominant' : (md.ddm < 0 ? '90 Hz predominant' : '150 Hz predominant');
      var lines = ['90 Hz ' + fmtDepth(md.m90) + '   150 Hz ' + fmtDepth(md.m150), 'DDM ' + fmtDdm(md.ddm, md.sat) + ' · ' + pred, 'SDM ' + (md.sdm * 100).toFixed(1) + '%'];
      if (rx) lines[2] = 'Receiver, both carriers: DDM ' + (rx.noCar ? '—' : fmtDdm(rx.ddm, rx.sat));
      lines.forEach(function (l, j) { text(ctx, l, cw * 3 + 12, 262 + j * 18, { size: 12, bold: j === 1, color: COLORS.ink }); });
      if (md.C[0] < 0 && state.quad) text(ctx, 'Carrier is in a reversed (−) CSB lobe here,', cw * 3 + 12, 262 + 3 * 18, { size: 11, color: '#a05200' }),
        text(ctx, 'so the predominant tone flips.', cw * 3 + 12, 262 + 4 * 18 - 4, { size: 11, color: '#a05200' });
      else if (Math.abs(md.q90) > 0.005) text(ctx, state.quad ? 'The tilt (quadrature part) is not detected.' : 'Tilted, but both land on the same spot: DDM 0.', cw * 3 + 12, 262 + 3 * 18, { size: 11, color: state.quad ? COLORS.muted : '#a05200', bold: !state.quad });
      if (md.low) text(ctx, '⚑ Low signal (' + (20 * Math.log10(Math.max(md.car, 1e-4))).toFixed(0) + ' dB): receiver flags', cw * 3 + 12, 262 + 5 * 18 - 4, { size: 11, bold: true, color: '#B91C1C' });
      else if (md.sat) text(ctx, 'DDM indication stops at 0.400 (real ' + Math.abs(md.ddmRaw).toFixed(3) + ')', cw * 3 + 12, 262 + 5 * 18 - 4, { size: 11, bold: true, color: '#a05200' });
    }
    (state.quad ? ['Normal: SBO fed ±90°. Off course each SBO tilts', 'toward the carrier, so their sum lands in line with it.'] : ['Quadrature: SBO stays 90° off the carrier.']).forEach(function (l, j, all) {
      text(ctx, l, cw * 3 + 12, H - 16 - (all.length - 1 - j) * 14, { size: 11, bold: true, color: state.quad ? COLORS.csb : '#a05200' });
    });
  }

  // ---- Render ------------------------------------------------------------
  function render() {
    var p = state.pair;
    el('pairSlider').value = p;
    put(el('pairName'), isAll() ? 'All pairs · 7L to 7R, 14 antennas' : 'Pair ' + p + ' · ' + p + 'L / ' + p + 'R');
    el('pairDown').disabled = p <= 1; el('pairUp').disabled = p >= ALL;
    ['csb', 'sbo', 'both'].forEach(function (k) { var b = el('feed-' + k), on = state.feed === k; if (!b) return; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [['quad-90', state.quad], ['quad-0', !state.quad], ['pha-0', state.phaObs === 0], ['pha-1', state.phaObs === 1],
     ['arr-1', !state.dual], ['arr-2', state.dual], ['sys-course', state.sys === 'course'], ['sys-clear', state.sys === 'clear'], ['sys-both', state.sys === 'both']].forEach(function (q) {
      var b = el(q[0]); if (!b) return; b.classList.toggle('on', q[1]); b.setAttribute('aria-pressed', String(q[1]));
    });
    document.body.classList.toggle('clr', sysKey() === 'clear');
    if (el('arrName')) el('arrName').textContent = state.dual ? '14/10 array: 14 antennas course, 10 clearance' : '14 element array';
    show('quadRow', both()); show('phasorPanel', both()); show('sysRow', state.dual);
    ['lobeRow', 'ampRow', 'phRow'].forEach(function (id) { show(id, !both()); });   // CSB and SBO each have their own values
    if (!state.showB) state.phaObs = 0;
    tiles[1].sec.hidden = !state.showB;
    var osw = document.querySelector('.obssw'); if (osw) osw.hidden = !state.showB;
    if (el('phaAz')) {
      var pi = state.showB ? state.phaObs : 0, pc = pi ? COLORS.obsB : COLORS.obsA;
      el('phaAz').value = state.obs[pi]; el('phaAzVal').textContent = azLabel(state.obs[pi]);
      el('phaDot').textContent = pi ? 'B' : 'A'; el('phaDot').style.background = pc;
      el('phaAzDown').disabled = state.obs[pi] <= -ANGLE_MAX; el('phaAzUp').disabled = state.obs[pi] >= ANGLE_MAX;
    }
    sizeWave(tiles[0], state.showB ? 150 : 270);
    var ab = el('addB'); ab.textContent = state.showB ? '✕ Remove point B' : '＋ Add observation point B'; ab.setAttribute('aria-pressed', String(state.showB));
    var all = isAll();
    el('halfVal').textContent = all ? halfIn(1).toFixed(1) + ' to ' + halfIn(7).toFixed(1) + ' in' : halfTxt(p);
    el('fullVal').textContent = all ? spacingIn(1).toFixed(1) + ' to ' + spacingIn(7).toFixed(1) + ' in' : fmtIn(spacingIn(p));
    el('lamVal').textContent = all ? (spacingIn(1) / LAMBDA_IN).toFixed(2) + ' to ' + (spacingIn(7) / LAMBDA_IN).toFixed(2) + ' λ' : (spacingIn(p) / LAMBDA_IN).toFixed(2) + ' λ';
    // distribution of the carrier shown (course + clearance: both, course first)
    var dsys = both2() ? ['course', 'clear'] : [null];
    function dist(fn) { return dsys.map(function (sk) { return (sk ? (sk === 'clear' ? 'CL ' : 'C ') : '') + withSys(sk, fn); }).join('\n'); }
    function ampRange(kind) {
      var a = arrD()[kind].filter(function (v) { return v !== 0; });
      return a.length ? Math.abs(a[0]).toFixed(3) + ' → ' + Math.abs(a[a.length - 1]).toFixed(3) : '—';
    }
    function mixed(kind) { return arrD()[kind].some(function (v) { return v < 0; }); }
    el('csbAmpVal').textContent = dist(function () { return all ? ampRange('csb') : Math.abs(ampOf(p, 'csb')).toFixed(3); });
    el('csbPhVal').textContent = dist(function () { return all ? (mixed('csb') ? '0° or 180°' : '0° / 0°') : ampOf(p, 'csb') === 0 ? '—' : ampOf(p, 'csb') < 0 ? '180° / 180°' : '0° / 0°'; });
    el('sboAmpVal').textContent = dist(function () { return all ? ampRange('sbo') : Math.abs(ampOf(p, 'sbo')).toFixed(3); });
    el('sboPhVal').textContent = dist(function () {
      var rev = all ? false : ampOf(p, 'sbo') < 0;
      if (!all && ampOf(p, 'sbo') === 0) return '—';
      return (state.quad ? (rev ? '−90° / +90°' : '+90° / −90°') : (rev ? '180° / 0°' : '0° / 180°')) + (all && mixed('sbo') ? ' (pair ' + [1, 2, 3, 4, 5, 6, 7].filter(function (i) { return ampOf(i, 'sbo') < 0; }).join(', ') + ' rev.)' : '');
    });
    el('distHead').textContent = (all ? 'Distribution, pair 1 → pair 7' : 'Pair distribution') + (both2() ? ', course | clearance' : state.dual ? ', ' + sysName().toLowerCase() : '');
    el('ampScale').disabled = all; el('ampScale').parentNode.classList.toggle('off', all);
    [['pv-polar', state.view === 'polar'], ['pv-db', state.view === 'db']].forEach(function (q) { var b = el(q[0]); b.classList.toggle('on', q[1]); b.setAttribute('aria-pressed', String(q[1])); });
    if (!both()) el('lobeVal').textContent = lobeCount(p);
    if (el('ampVal')) el('ampVal').textContent = both() ? ampOf(p, 'csb').toFixed(3) + ' / ' + ampOf(p, 'sbo').toFixed(3) : ampOf(p, state.feed).toFixed(3);
    if (el('phVal')) el('phVal').textContent = both() ? 'SBO90 ' + wrap(state.quad ? 90 : 0) + '° / ' + wrap(state.quad ? 270 : 180) + '°'
                                     : feedPhase(state.feed, 'L') + '° / ' + feedPhase(state.feed, 'R') + '°';
    el('ampScale').checked = state.ampScale; el('animate').checked = state.animate;
    var lg = '';
    (both() ? ['csb', 'sbo'] : [state.feed]).forEach(function (k) {
      var col = COLORS[k], n = both() ? k.toUpperCase() + ' ' : '';
      lg += '<span><i class="sw fill" style="background:' + hexA(col, 0.22) + ';border-color:' + col + '"></i><span data-tip="lobephase">' + n + '+ phase lobe</span></span>' +
            '<span><i class="sw fill" style="background:' + hexA(col, 0.07) + ';border-color:' + col + ';border-style:dashed"></i><span data-tip="lobephase">' + n + '− phase lobe</span></span>';
    });
    if (both2()) lg += '<span><i class="sw" style="border-top:3px dotted ' + CLR.csb + ';height:0;width:22px"></i><span data-tip="syssel">Clearance CSB</span></span>' +
                       '<span><i class="sw" style="border-top:3px dotted ' + CLR.sbo + ';height:0;width:22px"></i><span data-tip="syssel">Clearance SBO</span></span>';
    var sboNote = isAll() ? ' SBO scaled so its peak meets the CSB.' : ' Patterns are the RF of each; SBO drawn at 50% of CSB.';
    if (state.view === 'db') lg = '<span><i class="sw" style="border-top:3px solid ' + COLORS.csb + ';height:0;width:22px"></i>' + (both2() ? 'Course CSB' : 'CSB') + '</span>' +
                                  '<span><i class="sw" style="border-top:3px dashed ' + COLORS.sbo + ';height:0;width:22px"></i>' + (both2() ? 'Course SBO' : 'SBO') + '</span>' +
                                  (both2() ? '<span><i class="sw" style="border-top:3px dotted ' + CLR.csb + ';height:0;width:22px"></i>Clearance CSB</span>' +
                                             '<span><i class="sw" style="border-top:3px dotted ' + CLR.sbo + ';height:0;width:22px"></i>Clearance SBO</span>' : '');
    el('patLegend').innerHTML = lg +
      '<span class="muted">' + (state.view === 'db' ? 'dB relative to the ' + (state.dual ? 'course ' : '') + 'CSB peak.' : 'Rings: relative field 25%, 50%, 75%, 100%.') + (both() ? sboNote : '') + (state.showB ? ' Drag A or B around the plot.' : ' Drag A around the plot.') + '</span>';
    var moved = state.dual || state.sys !== DEFAULTS.sys || state.feed !== DEFAULTS.feed || state.pair !== DEFAULTS.pair || state.view !== DEFAULTS.view || state.ampScale || !state.quad || state.showB ||
                state.obs[0] !== DEFAULTS.obs[0] || state.obs[1] !== DEFAULTS.obs[1];
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    var sh = el('sbScale'); if (sh) sh.textContent = isAll() ? '2×' : '3.5×';
    drawPattern(); drawArray(); drawTiles(); if (both() && pha) drawPhasors();
  }

  function show(id, on) { var n = el(id); if (n) n.hidden = !on; }
  function onClick(id, fn) { var n = el(id); if (n) n.addEventListener('click', fn); }
  function setPair(p) {
    p = Math.max(1, Math.min(ALL, p));
    if (p !== ALL && state.sys === 'both') state.sys = 'course';   // course + clearance is shown with the whole array
    // (no automatic switch of the pattern view: both sims open on Polar)
    state.pair = p; render();
  }
  function setObs(i, a) { a = Math.max(-ANGLE_MAX, Math.min(ANGLE_MAX, Math.round(a * 2) / 2)); if (a !== state.obs[i]) { state.obs[i] = a; render(); } }

  // ---- Input -------------------------------------------------------------
  onClick('feed-csb', function () { state.feed = 'csb'; render(); });
  onClick('feed-sbo', function () { state.feed = 'sbo'; render(); });
  onClick('feed-both', function () { state.feed = 'both'; render(); });
  onClick('quad-90', function () { state.quad = true; render(); });
  onClick('arr-1', function () { state.dual = false; render(); });
  onClick('arr-2', function () { state.dual = true; render(); });
  onClick('sys-course', function () { state.sys = 'course'; render(); });
  onClick('sys-clear', function () { state.sys = 'clear'; render(); });
  onClick('sys-both', function () { state.sys = 'both'; if (!isAll()) setPair(ALL); else render(); });
  onClick('quad-0', function () { state.quad = false; render(); });
  el('addB').addEventListener('click', function () { state.showB = !state.showB; hideTip(); render(); });
  // azimuth slider in the phasors header drives the point shown there
  var phaAz = el('phaAz');
  if (phaAz) {
    phaAz.addEventListener('input', function () { setObs(state.phaObs, +phaAz.value); });
    onClick('phaAzDown', function () { setObs(state.phaObs, state.obs[state.phaObs] - 1); });
    onClick('phaAzUp', function () { setObs(state.phaObs, state.obs[state.phaObs] + 1); });
    onClick('phaAzVal', function () { setObs(state.phaObs, 0); });
  }
  onClick('pv-polar', function () { state.view = 'polar'; render(); });
  onClick('pv-db', function () { state.view = 'db'; render(); });
  onClick('pha-0', function () { state.phaObs = 0; render(); });
  onClick('pha-1', function () { state.phaObs = 1; render(); });
  el('pairSlider').addEventListener('input', function (e) { setPair(+e.target.value); });
  el('pairDown').addEventListener('click', function () { setPair(state.pair - 1); });
  el('pairUp').addEventListener('click', function () { setPair(state.pair + 1); });
  el('ampScale').addEventListener('change', function (e) { state.ampScale = e.target.checked; render(); });
  el('animate').addEventListener('change', function (e) { state.animate = e.target.checked; if (state.animate) loop(); });
  el('resetAllBtn').addEventListener('click', function () {
    state.dual = false; state.sys = DEFAULTS.sys; state.feed = DEFAULTS.feed; state.pair = DEFAULTS.pair; state.obs = DEFAULTS.obs.slice(); state.ampScale = false; state.quad = true; state.view = DEFAULTS.view; state.phaObs = 0; state.showB = false; render();
  });

  // drag observation points on the pattern
  function canvasXY(cv, ev) { var r = cv.c.getBoundingClientRect(); return [(ev.clientX - r.left) * cv.w / r.width, (ev.clientY - r.top) * cv.h / r.height]; }
  function pointerAz(ev) {
    var xy = canvasXY(pat, ev);
    if (geom.db) return -geom.az + (xy[0] - geom.x0) / (geom.x1 - geom.x0) * 2 * geom.az;
    var dx = xy[0] - geom.ox, dy = geom.oy - xy[1];
    if (dy < 0) dy = 0;
    return Math.atan2(dx, dy) / D2R;
  }
  var dragIdx = -1;
  pat.c.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    var az = pointerAz(e);
    // grab the nearer point (by angle); ties go to the point that is not on centerline
    dragIdx = !state.showB || Math.abs(az - state.obs[0]) <= Math.abs(az - state.obs[1]) ? 0 : 1;
    pat.c.classList.add('dragging');
    try { pat.c.setPointerCapture(e.pointerId); } catch (_) {}
    setObs(dragIdx, az); e.preventDefault();
  });
  pat.c.addEventListener('pointermove', function (e) { if (dragIdx >= 0) setObs(dragIdx, pointerAz(e)); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    pat.c.addEventListener(n, function () { dragIdx = -1; pat.c.classList.remove('dragging'); });
  });
  // click an antenna to select its pair
  arr.c.addEventListener('click', function (e) {
    var xy = canvasXY(arr, e), best = null, bd = 1e9;
    arrGeom.forEach(function (g) { var d = Math.abs(g.x - xy[0]); if (d < bd) { bd = d; best = g; } });
    if (best && bd < 22 && MODE !== 'mod') setPair(best.pair);
  });

  // animation of the carrier (slowed right down so it can be followed by eye)
  var last = 0, running = false;
  function loop() {
    if (running) return; running = true;
    requestAnimationFrame(function frame(ts) {
      if (!state.animate) { running = false; return; }
      if (last) tPhase = (tPhase + (ts - last) * 0.18) % 1080;   // 1080 = 3 x 360: a whole number of cycles for the 90 Hz (x1) and 150 Hz (x5/3) tones, so the wrap is seamless   // about half a cycle per second
      last = ts; drawTiles(); requestAnimationFrame(frame);
    });
  }

  // ---- Tooltips ----------------------------------------------------------
  var TIPS = {
    pair: '<b>Antenna pair.</b> Two antennas the same distance either side of the array centerline (1L and 1R, 2L and 2R, and so on). The 14 element array is 7 pairs. Each pair is fed CSB in phase (SIP, Signal In Phase) and SBO out of phase (SOP, Signal Out of Phase), and the array pattern is the sum of all 7 pair patterns.',
    csb: '<b>CSB, Carrier with Sidebands.</b> Fed to both antennas of a pair <b>in phase</b> (0° and 0°). The two signals add on centerline, so the CSB pattern is strongest there.',
    sbo: '<b>SBO, Sidebands Only.</b> Fed to the antennas of a pair <b>180° out of phase</b> (0° and 180°). The two signals cancel on centerline, so the SBO pattern has a null there and its phase reverses from one side to the other.',
    feed: '<b>Feed.</b> Choose how the active pair is fed. <b>CSB</b>: both antennas in phase (0° and 0°). <b>SBO</b>: the right antenna 180° from the left. RF only: the pair radiates an unmodulated carrier (CW), so only the RF phase relationship matters.',
    pairsel: '<b>Active pair.</b> Pair 1 (1L/1R) is the innermost pair and pair 7 (7L/7R) the outermost; wider spacing means more, narrower lobes. Pairs 1 to 7 radiate one at a time. <b>All</b> turns on all 14 antennas, each fed per the distribution, and gives the real course: a CSB beam on centerline and SBO peaks at about ±5°. You can also click an antenna in the array drawing.',
    freq: '<b>Carrier frequency.</b> Fixed at 110.00 MHz, a wavelength (λ) of about 107.3 in. At this frequency the single frequency pairs are 0.6, 2.1, 3.6, 5.1, 6.6, 8.1 and 9.6 λ apart: each pair is 1.5 λ wider than the one inside it. The 14/10 dual frequency array is wider: 0.6, 2.2, 3.9, 5.7, 7.5, 9.2 and 11.1 λ. Its course and clearance carriers are only a few kHz apart, so both use the same wavelength here.',
    dualfreq: '<b>Single frequency or 14/10 dual frequency.</b> <b>Single frequency</b>: one transmitter feeds the 14 antennas. <b>14/10 dual frequency</b>: two transmitters a few kHz apart share the same 14 antennas, each with its own distribution. The <b>course</b> carrier forms the narrow, accurate course. The <b>clearance</b> carrier fills the wide sector beyond it (to about ±35°) with a strong fly-left or fly-right DDM, and is weak on centerline. Why 14/10: all 14 antennas radiate the course, but only the inner 10 (pairs 1 to 5) radiate the clearance. Clearance patterns and phasors are drawn red (CSB) and violet (SBO). The lessons use the single frequency array; 14/10 is modeled for anyone who wants to explore it.',
    syssel: '<b>Carrier.</b> In a 14/10 dual frequency array the antennas radiate two signals. <b>Course</b>: a narrow CSB beam with the SBO peaks close in. <b>Clearance</b>: a broad signal that is weak on centerline and strongest about 10° to 30° out, drawn here 10 dB below the course (its CSB peak at −10 dB) in red (CSB) and violet (SBO). The receiver follows whichever carrier is stronger: the course near centerline, the clearance farther out.',
    ddmcc: '<b>DDM of each carrier on its own</b>, course / clearance, before the receiver combines them.',
    capture: '<b>Clearance vs course.</b> How strong the clearance carrier is compared with the course carrier at this point, in dB. The receiver detects both, and the stronger one captures it: its DDM comes through almost unchanged while the weaker carrier only pulls the reading a little. This is why the clearance is kept well below the course near centerline.',
    spacing: '<b>Spacing.</b> Each antenna’s distance from the array centerline, in inches. The pair spacing is twice that.',
    lambda: '<b>Spacing in wavelengths.</b> Pair spacing divided by the wavelength (about 107.3 in at 110 MHz). The pattern depends only on this ratio: the larger it is, the more lobes the pair produces.',
    lobes: '<b>Lobes.</b> The number of lobes this pair produces between 90° left and 90° right. A pair about n wavelengths apart has roughly 2n lobes across the front.',
    dist: '<b>Distribution.</b> The relative amplitude and phase of the CSB and SBO fed to each pair, from pair 1 at the center to pair 7 on the outside. Left and right get the same amplitude. The CSB is strongest in the center pairs and tapers toward the outside.',
    sbophase: '<b>SBO phase, left / right.</b> The SBO sideband phase at each antenna relative to the CSB. The right antenna is always 180° from the left. <b>Normal</b>: +90° / −90°, fed 90° from the CSB. <b>Quadrature</b> (in quad): 0° / 180°, shifted 90° from normal and in phase with the CSB.',
    rxflag: '<b>Receiver.</b> What a localizer receiver would show here. The deviation needle is driven by DDM and pegs full scale near 0.155 DDM; this sim stops the DDM readout at 0.400. DDM alone does not flag the receiver. The flag (warning) comes from the signal itself: too little carrier (low RF level, such as near a CSB null) or too little total modulation (low SDM). Here the flag shows when the carrier falls below 10% (−20 dB) of its peak level, a teaching threshold; a real receiver flags on absolute signal strength.',
    ampscale: '<b>Scale by distribution amplitude.</b> Off: every pair is drawn full size so its shape is easy to see. On: the pattern and signals are scaled by the pair’s distribution amplitude (shown in this tile), so the outer CSB pairs become small (0.060 for pairs 6 and 7).',
    animate: '<b>Animate RF signals.</b> Moves the carrier waves in the observation point panels, slowed far below the real 110 MHz so you can follow the peaks.',
    pattern: '<b>Radiation pattern.</b> The relative field strength of the whole array in every direction, viewed from above with the array at the bottom center and the runway straight ahead. The rings are linear: 100% is the peak of the CSB pattern, and the SBO is scaled so its peak meets the CSB.',
    lobephase: '<b>Lobe phase.</b> Next to each null the field reverses phase by 180°. Solid lobes are in phase with the main CSB lobe (or the right SBO lobe); dashed lobes are reversed. For SBO the two lobes beside centerline are opposite in phase, which is what tells the receiver which side it is on once modulation is added.',
    obsA: '<b>Observation point A.</b> A receiver far from the array. Drag A on the pattern or step it with ◀ ▶ (drag moves in 0.5° steps).',
    addb: 'Add a second observation point (B) to compare two azimuths side by side. Remove it to go back to one larger point.',
    obsB: '<b>Observation point B.</b> A second receiver so you can compare two azimuths. Drag B on the pattern or step it with ◀ ▶.',
    phaaz: '<b>Azimuth.</b> Swing the observation point shown in the phasors (A, or B when selected) without scrolling up to its tile. Same as dragging the point on the plot. Arrow keys step 0.5°; click the readout to return to centerline.',
    patview: '<b>Polar or Rectangular.</b> <b>Polar</b>: the field strength around the array as seen from above, on a linear scale (the rings are 25%, 50%, 75% and 100%). <b>Rectangular</b>: the same field plotted against azimuth in decibels (dB), 0 dB at the top. Small sidelobes and the narrow composite course are easier to read there. You can drag A or B on either view.',
    azbox: 'The azimuth of the observation point. Click it to return to centerline (0°).',
    pathdiff: '<b>Path difference.</b> How much closer one antenna is to the observation point than the other: spacing × sin(azimuth). One wavelength of path difference is a 360° phase shift.',
    phasediff: '<b>Phase R vs L.</b> How far the right antenna’s signal leads (+) or lags (−) the left antenna’s signal at the observation point: the path difference in degrees plus the feed phase difference (0° CSB, 180° SBO). Near 0° the signals add; near ±180° they cancel.',
    resultant: '<b>Resultant.</b> The sum of the two antenna signals at the observation point, as a percentage of the pair’s maximum (both signals in phase, on boresight), and in dB.',
    resetall: '<b>Reset all adjustments.</b> Back to the single frequency array, SBO feed Normal, the Polar view and one observation point on centerline.',
    quadfeed: '<b>SBO feed vs CSB.</b> The phase of the SBO sidebands relative to the CSB where they enter the antennas. <b>Normal (90°)</b> is how a localizer runs: the SBO is fed 90° from the CSB. Off course, the left and right SBO phasors each tilt toward the carrier, so their sum lands in line with it. It adds to one tone and takes from the other, and DDM appears off centerline. <b>Quadrature (0°)</b> is what techs call putting the system in quad: it shifts the SBO 90° from normal, which here leaves it in phase with the CSB at the feedpoint. In space it then arrives 90° from the carrier everywhere, the receiver ignores it and DDM stays 0.<br><br>Yes, you put the system in quad by taking the SBO out of quadrature at the feedpoint. You do this with a quadrature line section or electronically through the transmitter. It is not a well known concept, because manuals do not discuss the phase relationship between CSB and SBO in the array. Studying the phasor diagram below should help you understand it.',
    phasors: '<b>Phasors.</b> Each arrow is a signal: its length is the amplitude and its angle the phase relative to the carrier. Each sideband phasor stands for the upper and lower sideband pair of that tone. 1: what each antenna is fed: carrier and CSB sidebands in phase (0°), SBO sidebands 90° from them (±90°). 2: at the observation point the farther antenna’s phasors are delayed (rotated clockwise) and the closer antenna’s advanced (counterclockwise). 3: all the 150 Hz phasors add tip to tail, the carriers add, and all the 90 Hz phasors add. 4: the receiver measures each tone’s resultant in line with the resultant carrier; the difference is the DDM.',
    depths: '<b>90 Hz and 150 Hz depth of modulation</b> detected at the point. The receiver measures only the part of each sideband phasor that lines up with the carrier, as a % of the carrier. Both are 20% on centerline. Past the DDM limit one of them shows a dash: there the SBO takes away more of that tone than the CSB has.',
    ddm: '<b>DDM, Difference in Depth of Modulation.</b> 150 Hz depth minus 90 Hz depth, shown Portable ILS Receiver (PIR) style with the predominant tone (0.155 90 means 90 Hz is 15.5 points deeper). It grows with the SBO to CSB ratio, which here is set for 0.155 at 2°, a 4° course.',
    sdm: '<b>SDM, Sum of Depth of Modulation.</b> 90 Hz depth plus 150 Hz depth. It stays 40% because the SBO adds to one tone exactly what it takes from the other.'
  };
  var tipEl = el('tip'), tipOwner = null, tipsOn = true;
  try { tipsOn = localStorage.getItem('locpat.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips();
    try { localStorage.setItem('locpat.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
  });
  function showTip(target) {
    var key = target.getAttribute('data-tip'); if (!TIPS[key] || !tipsOn) return;
    tipOwner = target; tipEl.innerHTML = TIPS[key]; tipEl.hidden = false;
    var r = target.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8);
    var y = r.bottom + 8; if (y + th > window.innerHeight - 8) y = r.top - th - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tipEl.hidden = true; tipOwner = null; }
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
  applyTips();

  render();
  document.querySelectorAll('span[data-tip],abbr[data-tip]').forEach(function (n) { if (!n.hasAttribute('tabindex')) n.setAttribute('tabindex', '0'); });
  if (state.animate) loop();
  window.LocPatternSim = { state: state, signals: signals, render: render, LAMBDA_IN: LAMBDA_IN };
})();
