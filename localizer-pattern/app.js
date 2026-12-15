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
 * Each LPDA element has a simple cos(theta) pattern.
 * CSB + SBO: both radiate together. The SBO is fed 90 deg (quadrature) from the CSB
 * at the feedpoint. The out-of-phase pair adds its own 90 deg in space (j*sin), so at
 * the observation point the SBO lands in line with (or against) the CSB carrier.
 * Fed in phase (0 deg), the SBO would arrive 90 deg from the carrier instead.
 */
(function () {
  'use strict';
  // Shared by two pages: data-mode="rf" (RF Pattern Development: CSB / SBO RF only) and
  // data-mode="mod" (Space Modulation: CSB + SBO with 90/150 Hz modulation).
  var MODE = document.body.getAttribute('data-mode') === 'mod' ? 'mod' : 'rf';
  // Public site: no FAA order references. For the FAA SCORM build set <body data-build="faa">.
  var FAA = document.body.getAttribute('data-build') === 'faa';
  var REF = 'JO 6750.49B Fig. 2-11';   // shown only when FAA; the public build names no chart
  Array.prototype.forEach.call(document.querySelectorAll('[data-ref]'), function (el) { el.textContent = REF; });

  // ---- Fixed values ------------------------------------------------------
  var FREQ_MHZ = 110.0;                                   // carrier used for all spacings
  var LAMBDA_IN = 299792458 / (FREQ_MHZ * 1e6) / 0.0254;  // wavelength in inches (about 107.3)
  var ANGLE_MAX = 90;                                     // plot covers +/-90 deg
  var ELEMENT_EXP = 4;                                    // element pattern cos(theta)^n; 4 fits the JO 6750.49B Fig 2-11 chart (LPDA elements are directive)
  var SBO_LEVEL = 0.5;                                    // SBO field relative to CSB in CSB + SBO mode (drawing only)

  // Distance of each antenna from centerline, inches (14 element LPDA array figure).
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
  // (L 0, R 180), the same for both carriers (matches the Space Modulation page).
  var DUAL_HALF = [32.25, 116.5, 211.0, 305.5, 400.0, 494.5, 595.0];
  var ARRAYS = {
    single: { half: HALF.map(function (h) { return h[0] + h[1] / h[2]; }), csb: CSB_AMP, sbo: SBO_AMP },
    course: { half: DUAL_HALF, csb: [0.8535, 1.0000, 0.7751, 0.4443, 0.2219, 0.0344, 0], sbo: [0.1220, 0.5970, 0.9500, 1.0000, 0.8465, 0.6050, 0.3070] },
    clear:  { half: DUAL_HALF, csb: [1.0000, -0.1440, 0, -0.2700, -0.0786, 0, 0], sbo: [1.0000, 0.5000, 0.2800, 0.1800, -0.0500, 0, 0] }
  };
  function sysKey() { return !state.dual ? 'single' : state.sys === 'clear' ? 'clear' : 'course'; }
  function arrD() { return ARRAYS[sysKey()]; }
  function halfIn(p) { return arrD().half[p - 1]; }
  function halfTxt(p) { if (sysKey() === 'single') { var h = HALF[p - 1]; return h[0] + ' ' + h[1] + '/' + h[2] + ' in'; } return (Math.round(halfIn(p) * 100) / 100) + ' in'; }
  function spacingIn(p) { return 2 * halfIn(p); }
  function ampOf(p, feed) { return arrD()[feed === 'sbo' ? 'sbo' : 'csb'][p - 1]; }
  function sysName() { return { single: '', course: 'Course', clear: 'Clearance' }[sysKey()]; }
  var ALL = 8;   // pair slider position 8: all 7 pairs radiating together (composite)
  function isAll(p) { return (p || state.pair) === ALL; }
  // per system: csb = 1 / peak of the composite CSB (CSB peak = 1), sbo = composite SBO scale, set below so the SBO peak meets the CSB there
  var NORM = { single: { csb: 1, sbo: 1 }, course: { csb: 1, sbo: 1 }, clear: { csb: 1, sbo: 1 } };
  function nrm() { return NORM[sysKey()]; }

  // ---- State -------------------------------------------------------------
  var DEFAULTS = { feed: MODE === 'mod' ? 'both' : 'csb', pair: 1, obs: [0, 25], ampScale: false, quad: true, phaObs: 0, showB: false, view: 'waves', scale: 'lin', dual: false, sys: 'course' };
  var state = { feed: DEFAULTS.feed, pair: DEFAULTS.pair, obs: DEFAULTS.obs.slice(), ampScale: false, animate: true, quad: true, phaObs: 0, showB: false, view: 'waves', scale: 'lin', dual: false, sys: 'course' };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion) state.animate = false;

  // ---- Physics -----------------------------------------------------------
  var D2R = Math.PI / 180;
  function element(theta) { var c = Math.cos(theta * D2R); return c <= 0 ? 0 : Math.pow(c, ELEMENT_EXP); }
  function both() { return state.feed === 'both'; }
  function sboQ() { return both() && state.quad ? 90 : 0; }
  // feed phase of each antenna (deg). In CSB + SBO mode the SBO is offset by the quadrature setting.
  function feedPhase(kind, side) { return kind === 'csb' ? 0 : sboQ() + (side === 'R' ? 180 : 0); }
  // 14/10: a pair with a blank cell in the distribution is not fed for that signal
  function unfed(p, kind) { p = p || state.pair; return state.dual && p !== ALL && ampOf(p, kind || state.feed) === 0; }
  function level(kind, p) { if (unfed(p, kind)) return 0; var l = state.ampScale ? ampOf(p, kind) : 1; return kind === 'sbo' && both() ? l * SBO_LEVEL : l; }
  // Signals at azimuth theta: amplitude and phase (deg) of each antenna and the resultant.
  // Antenna amplitudes are 0.5 each (unscaled) so a perfect add gives 1.0.
  // feedPt true: at the feedpoint (no path difference, no element pattern).
  function field(theta, kind, p, feedPt) {
    p = p || state.pair;
    if (isAll(p)) return fieldAll(theta, kind, feedPt);
    var d = spacingIn(p), psi = feedPt ? 0 : 360 * d * Math.sin(theta * D2R) / LAMBDA_IN;
    var a = 0.5 * (feedPt ? 1 : element(theta)) * level(kind, p);
    var phL = feedPhase(kind, 'L') - psi / 2, phR = feedPhase(kind, 'R') + psi / 2;
    var re = a * (Math.cos(phL * D2R) + Math.cos(phR * D2R)), im = a * (Math.sin(phL * D2R) + Math.sin(phR * D2R));
    // signed array factor: + = same phase as the centerline/right-side reference, - = reversed 180 deg
    var af = kind === 'sbo' ? Math.sin(psi / 2 * D2R) : Math.cos(psi / 2 * D2R);
    return { psi: psi, path: d * Math.sin(theta * D2R), a: a, aL: a, aR: a, phL: phL, phR: phR, re: re, im: im,
             res: Math.hypot(re, im), phRes: Math.atan2(im, re) / D2R, signed: 2 * a * af };
  }
  // resultant color: the RF page draws it in the pattern color (CSB green, SBO blue)
  function resCol() { return MODE === 'rf' && !both() ? COLORS[state.feed] : COLORS.res; }
  // All 7 pairs at their distribution amplitudes. Each side (7 antennas) is summed to one phasor.
  // Normalized so the CSB on centerline is 1.0 (each side 0.5), the same scale as one pair.
  function fieldAll(theta, kind, feedPt) {
    var e = feedPt ? 1 : element(theta), s = feedPt ? 0 : Math.sin(theta * D2R), k = 0.5 * nrm().csb * e * (kind === 'sbo' ? nrm().sbo : 1);
    var L = [0, 0], R = [0, 0], antsL = [], antsR = [];
    for (var p = 1; p <= 7; p++) {
      var psi = 360 * spacingIn(p) * s / LAMBDA_IN, m = k * ampOf(p, kind);
      var l = [m, FEED[kind].L - psi / 2], r = [m, FEED[kind].R + psi / 2];
      antsL.push(l); antsR.push(r);
      L = cadd(L, cx(l[0], l[1])); R = cadd(R, cx(r[0], r[1]));
    }
    var re = L[0] + R[0], im = L[1] + R[1];
    // signed: CSB sums along 0 deg, SBO along -90 deg (the same reference as one pair)
    return { psi: null, path: null, a: cmag(L), aL: cmag(L), aR: cmag(R), phL: cang(L), phR: cang(R), re: re, im: im,
             res: Math.hypot(re, im), phRes: Math.atan2(im, re) / D2R, signed: kind === 'sbo' ? -im : re, antsL: antsL, antsR: antsR };
  }
  function signals(theta, p) { return field(theta, both() ? 'csb' : state.feed, p); }
  // ---- CSB + SBO with 90/150 Hz modulation -----------------------------------
  // Each sideband pair (upper + lower) of a tone is drawn as one vector, as in the classic diagrams.
  // CSB: carrier plus 90 and 150 Hz sidebands in phase with it (CSB_MOD each, SDM 40%).
  // SBO: 90 and 150 Hz sidebands only, fed in quadrature with the CSB (+/-90 deg) and
  //      180 deg apart from each other; the right antenna is 180 deg from the left.
  var CSB_MOD = 0.20;   // depth of each tone in the CSB
  var SBO_SB = 0.10;    // SBO sideband vector per tone, relative to the CSB carrier (fixed teaching value)
  function cx(m, deg) { return [m * Math.cos(deg * D2R), m * Math.sin(deg * D2R)]; }
  function cadd(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function cmag(a) { return Math.hypot(a[0], a[1]); }
  function cang(a) { return Math.atan2(a[1], a[0]) / D2R; }
  (function () {   // per carrier: CSB peak = 1, and composite SBO peak equal to the CSB at that angle
    var sd = state.dual, ss = state.sys;
    [['single', false], ['course', true], ['clear', true]].forEach(function (c) {
      state.dual = c[1]; state.sys = c[0] === 'clear' ? 'clear' : 'course';
      var n = NORM[c[0]], best = 0, at = 5, t, v;
      n.csb = 1; n.sbo = 1;
      for (t = 0; t <= 60; t += 0.05) { v = fieldAll(t, 'csb').res; if (v > best) best = v; }
      n.csb = best > 0 ? 1 / best : 1; best = 0;
      for (t = 0.5; t <= (c[0] === 'clear' ? 40 : 15); t += 0.05) { v = Math.abs(fieldAll(t, 'sbo').signed); if (v > best) { best = v; at = t; } }
      n.sbo = best > 0 ? Math.abs(fieldAll(at, 'csb').signed) / best : 1;
    });
    state.dual = sd; state.sys = ss;
  })();
  // vectors for one antenna: [amplitude, phase deg]. feedPt: no path difference and no element pattern.
  function antVecs(theta, side, feedPt) {
    var p = state.pair, psi = feedPt ? 0 : 360 * spacingIn(p) * Math.sin(theta * D2R) / LAMBDA_IN;
    var e = feedPt ? 1 : element(theta), rot = side === 'L' ? -psi / 2 : psi / 2;
    var cA = 0.5 * e * (state.ampScale ? ampOf(p, 'csb') : 1), sA = 0.5 * e * SBO_SB * (state.ampScale ? ampOf(p, 'sbo') : 1);
    var q = state.quad ? 90 : 0, s90 = (side === 'L' ? q : q + 180);
    return { rot: rot, car: [cA, rot], c90: [cA * CSB_MOD, rot], c150: [cA * CSB_MOD, rot],
             s90: [sA, s90 + rot], s150: [sA, s90 + 180 + rot] };
  }
  function modAt(theta) {
    var L = antVecs(theta, 'L'), Rr = antVecs(theta, 'R');
    function sum(keys) { var z = [0, 0]; [L, Rr].forEach(function (a) { keys.forEach(function (k) { z = cadd(z, cx(a[k][0], a[k][1])); }); }); return z; }
    var C = sum(['car']), S90 = sum(['c90', 's90']), S150 = sum(['c150', 's150']), c2 = C[0] * C[0] + C[1] * C[1];
    function depth(S) { return c2 < 1e-10 ? [0, 0] : [(S[0] * C[0] + S[1] * C[1]) / c2, (S[1] * C[0] - S[0] * C[1]) / c2]; }
    var d90 = depth(S90), d150 = depth(S150);
    var full = 2 * 0.5 * (state.ampScale ? ampOf(state.pair, 'csb') : 1);
    return { L: L, R: Rr, C: C, S90: S90, S150: S150, m90: d90[0], m150: d150[0], q90: d90[1], q150: d150[1],
             ddm: d150[0] - d90[0], sdm: d90[0] + d150[0], car: cmag(C) / full, noCar: cmag(C) / full < 0.02 };
  }
  function fmtDdm(v) { var a = Math.abs(v); return a < 0.0005 ? '0.000' : a.toFixed(3) + (v < 0 ? ' 90' : ' 150'); }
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

  var pat = setup('patternCanvas'), arr = setup('arrayCanvas'), pha = document.getElementById('phasorCanvas') ? setup('phasorCanvas') : null;

  // ---- Radiation pattern -------------------------------------------------
  var geom = null;
  // relative field of a pattern as a fraction of its reference: 1.0 = one pair at full strength, or the composite CSB on course
  function fullOf(kind) { return isAll() ? 1 : level(kind, state.pair); }
  var DB_MIN = -30, DB_AZ = 40;
  function toDb(v) { return v <= 0 ? DB_MIN : Math.max(DB_MIN, 20 * Math.log10(v)); }
  // dB view: a rectangular chart like JO 6750.49B Fig 2-11, +/-40 deg, 0 to -30 dB
  function drawPatternDb() {
    var ctx = pat.ctx, W = pat.w, H = pat.h;
    var x0 = 46, x1 = W - 16, y0 = 30, y1 = H - 36;
    geom = { db: true, x0: x0, x1: x1 };
    function X(az) { return x0 + (az + DB_AZ) / (2 * DB_AZ) * (x1 - x0); }
    function Y(db) { return y0 + db / DB_MIN * (y1 - y0); }
    ctx.lineWidth = 1;
    for (var a = -DB_AZ; a <= DB_AZ; a += 5) {
      ctx.strokeStyle = a === 0 ? COLORS.gridDark : COLORS.grid; ctx.beginPath(); ctx.moveTo(X(a), y0); ctx.lineTo(X(a), y1); ctx.stroke();
      if (a % 10 === 0) text(ctx, Math.abs(a) + '°', X(a), y1 + 6, { align: 'center', base: 'top', size: 11, color: COLORS.muted });
    }
    for (var d = 0; d >= DB_MIN; d -= 5) {
      ctx.strokeStyle = d === 0 ? '#c3cad4' : COLORS.grid; ctx.beginPath(); ctx.moveTo(x0, Y(d)); ctx.lineTo(x1, Y(d)); ctx.stroke();
      text(ctx, d + ' dB', x0 - 6, Y(d), { align: 'right', base: 'middle', size: 11, color: COLORS.muted });
    }
    text(ctx, 'Left Side (150)', x0 + 4, 18, { size: 13, bold: true });
    text(ctx, 'Right Side (90)', x1 - 4, 18, { size: 13, bold: true, align: 'right' });
    text(ctx, 'Azimuth', (x0 + x1) / 2, y1 + 21, { align: 'center', base: 'top', size: 11, color: COLORS.muted });
    var kinds = both() ? ['csb', 'sbo'] : [state.feed];
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0 - 2, x1 - x0, y1 - y0 + 4); ctx.clip();
    kinds.forEach(function (kind) {
      var col = COLORS[kind], full = fullOf(kind), pts = [], prev = null;
      for (var t = -DB_AZ; t <= DB_AZ + 1e-9; t += 0.1) {
        var sg = field(t, kind).signed; pts.push([X(t), Y(toDb(Math.abs(sg) / full)), sg >= 0]);
      }
      ctx.beginPath(); ctx.moveTo(pts[0][0], y1); pts.forEach(function (q) { ctx.lineTo(q[0], q[1]); }); ctx.lineTo(pts[pts.length - 1][0], y1); ctx.closePath();
      ctx.fillStyle = hexA(col, 0.10); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
      var i = 0;
      while (i < pts.length - 1) {   // solid where the field is + phase, dashed where it is - phase
        var sgn0 = pts[i][2], j = i;
        ctx.setLineDash(sgn0 ? [] : [6, 4]); ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1]);
        while (j < pts.length - 1 && pts[j + 1][2] === sgn0) { j++; ctx.lineTo(pts[j][0], pts[j][1]); }
        if (j < pts.length - 1) { j++; ctx.lineTo(pts[j][0], pts[j][1]); }
        ctx.stroke(); i = j;
      }
      ctx.setLineDash([]);
    });
    ctx.restore();
    state.obs.forEach(function (az, i) {
      if (i && !state.showB) return;
      var c = i ? COLORS.obsB : COLORS.obsA, out = Math.abs(az) > DB_AZ, x = X(Math.max(-DB_AZ, Math.min(DB_AZ, az))), dr = state.showB ? 10 : 12;
      ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.setLineDash(out ? [4, 4] : []);
      ctx.beginPath(); ctx.moveTo(x, y0 - 2); ctx.lineTo(x, y1); ctx.stroke(); ctx.setLineDash([]);
      if (!out) kinds.forEach(function (kind) {
        var y = Y(toDb(Math.abs(field(az, kind).signed) / fullOf(kind)));
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 2 * Math.PI); ctx.fill(); ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
      });
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y0 - 2, dr, 0, 2 * Math.PI); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, i ? 'B' : 'A', x, y0 - 1, { align: 'center', base: 'middle', size: 12, bold: true, color: '#fff' });
    });
  }
  function drawPattern() {
    var ctx = pat.ctx, W = pat.w, H = pat.h; clear(pat);
    if (state.scale === 'db') { drawPatternDb(); return notFedNote(); }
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
    kinds.forEach(function (kind) {
    var col = COLORS[kind];
    var step = 0.05, lobe = [], sign = null;
    function flush() {
      if (lobe.length < 2) { lobe = []; return; }
      ctx.beginPath(); ctx.moveTo(ox, oy);
      lobe.forEach(function (c) { ctx.lineTo(c[0], c[1]); });
      ctx.closePath();
      ctx.fillStyle = hexA(col, sign ? 0.22 : 0.07); ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
      ctx.setLineDash(sign ? [] : [6, 4]); ctx.stroke(); ctx.setLineDash([]);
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
    if (state.feed !== 'csb' && !unfed()) text(ctx, 'SBO null on centerline', ox + 20, oy + 7, { size: 11, bold: true, color: COLORS.sbo, base: 'middle' });

    // observation points
    state.obs.forEach(function (az, i) {
      if (i && !state.showB) return;
      var c = i ? COLORS.obsB : COLORS.obsA, tip = pt(az, R), sg = signals(az), dr = state.showB ? 11 : 14;
      ctx.strokeStyle = c; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
      kinds.forEach(function (kind) {   // where the line meets each pattern
        var on = pt(az, R * field(az, kind).res);
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(on[0], on[1], 4.5, 0, 2 * Math.PI); ctx.fill();
        ctx.strokeStyle = c; ctx.lineWidth = 2.5; ctx.stroke();
      });
      ctx.fillStyle = c; ctx.beginPath(); ctx.arc(tip[0], tip[1], dr, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
      text(ctx, i ? 'B' : 'A', tip[0], tip[1] + 1, { align: 'center', base: 'middle', size: state.showB ? 12 : 14, bold: true, color: '#fff' });
    });

    // antenna pair (or the whole array) marker at the origin
    ctx.fillStyle = COLORS.array;
    if (isAll()) ctx.fillRect(ox - 16, oy + 5, 32, 5); else { ctx.fillRect(ox - 12, oy + 3, 5, 9); ctx.fillRect(ox + 7, oy + 3, 5, 9); }
    notFedNote();
  }

  // ---- Array to scale ----------------------------------------------------
  var arrGeom = [];
  function notFedNote() {
    if (!unfed()) return;
    var ctx = pat.ctx, W = pat.w, H = pat.h, msg = 'Pair ' + state.pair + ' is not fed for the ' + sysName().toLowerCase() + ' ' + state.feed.toUpperCase();
    ctx.font = '700 15px Arial, Helvetica, sans-serif'; var tw = ctx.measureText(msg).width;
    ctx.fillStyle = 'rgba(255,255,255,0.92)'; ctx.fillRect(W / 2 - tw / 2 - 14, H / 2 - 30, tw + 28, 36);
    ctx.strokeStyle = COLORS.gridDark; ctx.lineWidth = 1; ctx.strokeRect(W / 2 - tw / 2 - 14, H / 2 - 30, tw + 28, 36);
    text(ctx, msg, W / 2, H / 2 - 12, { align: 'center', base: 'middle', size: 15, bold: true, color: COLORS.ink });
  }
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
        var x = cx + side * halfIn(p) * scale, on = (p === state.pair && !unfed(p)) || (isAll() && ampOf(p, state.feed) !== 0);
        if (p === state.pair && unfed(p)) {   // selected but not fed: dashed outline and a note
          ctx.strokeStyle = COLORS.muted; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(x - 9, ty); ctx.lineTo(x + 9, ty); ctx.lineTo(x, ty + 20); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
          text(ctx, 'not fed', x, ty + 42, { align: 'center', size: 11, bold: true, color: COLORS.muted });
        }
        arrGeom.push({ x: x, pair: p });
        // RF page: the active antennas take the colors of their own waves and vectors
        var ac = on && MODE === 'rf' && !both() ? (side < 0 ? COLORS.left : COLORS.right) : col;
        // all pairs: the fill shows each antenna's share of the distribution
        ctx.fillStyle = on ? (isAll() ? hexA(ac, 0.2 + 0.8 * Math.abs(ampOf(p, state.feed))) : ac) : '#fff'; ctx.strokeStyle = on ? ac : COLORS.idle; ctx.lineWidth = on ? 2 : 1.5;
        ctx.beginPath(); ctx.moveTo(x - 9, ty); ctx.lineTo(x + 9, ty); ctx.lineTo(x, ty + 20); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, ty + 20); ctx.lineTo(x, ty + 30); ctx.stroke();
        text(ctx, p + (side < 0 ? 'L' : 'R'), x, ty - 6, { align: 'center', size: 11, bold: on, color: on ? COLORS.ink : COLORS.muted });
        if (on) {
          var sd = side < 0 ? 'L' : 'R';
          if (both()) {
            var lx = x - side * 10, al = side < 0 ? 'right' : 'left';   // anchor toward the centerline so pair 1 labels don't collide
            var q = state.quad ? 90 : 0, s90 = wrap(sd === 'L' ? q : q + 180), s150 = wrap(s90 + 180);
            text(ctx, 'CSB 0°', lx, ty + 42, { align: al, size: 11, bold: true, color: COLORS.csb });
            text(ctx, 'SBO90 ' + s90 + '°', lx, ty + 55, { align: al, size: 11, bold: true, color: COLORS.sbo });
            text(ctx, 'SBO150 ' + s150 + '°', lx, ty + 68, { align: al, size: 11, bold: true, color: COLORS.sbo });
          } else text(ctx, (feedPhase(state.feed, sd) + (ampOf(p, state.feed) < 0 ? 180 : 0)) % 360 + '°', x, ty + 42, { align: 'center', size: 11, bold: true, color: ac });
        }
      });
    }
    // dimension lines from centerline to the active pair
    var pp = isAll() ? 7 : state.pair, y = ty + (both() ? 90 : 66), xs = halfIn(pp) * scale;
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
      ctx.font = '12px Arial'; var tw = ctx.measureText(halfTxt(pp)).width;
      if (!narrow) { ctx.fillStyle = '#fff'; ctx.fillRect(lx - tw / 2 - 3, y - 8, tw + 6, 16); }
      text(ctx, halfTxt(pp), lx, y, { align: narrow ? (side < 0 ? 'right' : 'left') : 'center', base: 'middle', size: 12 });
    });
    text(ctx, (isAll() ? 'All 7 pairs · array width (7L to 7R) ' : 'Pair spacing ') + fmtIn(spacingIn(pp)) + ' = ' + (spacingIn(pp) / LAMBDA_IN).toFixed(2) + ' λ', cx, y + 26,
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
      (MODE === 'rf' ? '<div class="txsw viewsw" role="group" aria-label="Show signals at point ' + L + ' as" data-tip="sigview">' +
        '<button type="button" data-view="waves" aria-pressed="true">Waves</button><button type="button" data-view="phasors" aria-pressed="false">Phasors</button></div>' : '') +
      '<canvas class="wave" width="262" height="150" role="img" aria-label="Signals from the left antenna, the right antenna and their resultant at point ' + L + '"></canvas>' +
      (i ? '' : '<label class="chk animchk" data-tip="animate"><input type="checkbox" id="animate" checked> Animate RF signals</label>') +
      '<table class="nums">' +
      '<tr><th><span data-tip="pathdiff">Path difference</span></th><td class="v-path"></td></tr>' +
      '<tr><th><span class="l-ph" data-tip="phasediff">Phase R vs L</span></th><td class="v-ph"></td></tr>' +
      '<tr><th><span class="l-res" data-tip="resultant">Resultant</span></th><td class="v-res"></td></tr>' +
      '<tr class="r-q" hidden><th><span class="l-q" data-tip="sdm">SDM</span></th><td class="v-q"></td></tr>' +
      '</table>';
    var b = sec.querySelectorAll('.anglebar button');
    sec.querySelectorAll('.viewsw button').forEach(function (v) {
      v.addEventListener('click', function () { state.view = v.getAttribute('data-view'); hideTip(); render(); });
    });
    b[0].addEventListener('click', function () { setObs(i, state.obs[i] - 1); });
    b[2].addEventListener('click', function () { setObs(i, state.obs[i] + 1); });
    b[1].addEventListener('click', function () { setObs(i, 0); });
    return { sec: sec, label: b[1], views: sec.querySelectorAll('.viewsw button'), wave: setup(sec.querySelector('canvas')), path: sec.querySelector('.v-path'),
             ph: sec.querySelector('.v-ph'), res: sec.querySelector('.v-res'), lph: sec.querySelector('.l-ph'),
             lres: sec.querySelector('.l-res'), rq: sec.querySelector('.r-q'), q: sec.querySelector('.v-q'), qlab: sec.querySelector('.l-q') };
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
    if (state.view === 'phasors') return drawPhasorTile(t, sg);
    var lanes = [[isAll() ? 'Left side (7 antennas)' : 'Left antenna', COLORS.left, sg.aL, sg.phL],
                 [isAll() ? 'Right side (7 antennas)' : 'Right antenna', COLORS.right, sg.aR, sg.phR], ['Resultant', resCol(), sg.res, sg.phRes]];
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
  // the same three signals as phasors: L and R from the origin, R again tip to tail on L, and their sum.
  // Frozen in time: 0 deg (to the right) is the carrier phase at the array center. Counterclockwise = phase lead.
  function drawPhasorTile(t, sg) {
    var ctx = t.wave.ctx, W = t.wave.w, H = t.wave.h, top = 20;
    var U = Math.min(W / 2 - 12, (H - top) / 2 - 8), ox = W / 2, oy = top + (H - top) / 2;
    // rings: one antenna at full strength (0.5) and the largest possible resultant (1.0)
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
    [0.5, 1].forEach(function (r) { ctx.setLineDash(r < 1 ? [3, 3] : []); ctx.beginPath(); ctx.arc(ox, oy, U * r, 0, 2 * Math.PI); ctx.stroke(); });
    ctx.setLineDash([]);
    refAxis(ctx, ox, oy, U + 6);
    ctx.strokeStyle = COLORS.grid; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(ox, oy - U - 4); ctx.lineTo(ox, oy + U + 4); ctx.stroke(); ctx.setLineDash([]);
    text(ctx, '0°', ox + U + 2, oy - 4, { size: 9, color: COLORS.muted, align: 'right' });
    var small = H < 200, lw = small ? 2 : 2.5;
    // resultant underneath so the L and R arrows stay visible on top of it
    var rc = resCol();
    if (sg.res > 0.004) vec(ctx, ox, oy, sg.res, sg.phRes, U, rc, { w: small ? 4 : 5 });
    else { ctx.fillStyle = rc; ctx.beginPath(); ctx.arc(ox, oy, 4, 0, 2 * Math.PI); ctx.fill(); text(ctx, 'null', ox, oy - 12, { size: 10, bold: true, color: rc, align: 'center' }); }
    var close = Math.abs(wrap(sg.phR - sg.phL)) < 25 && Math.abs(sg.aL - sg.aR) < 0.05;   // L and R on top of each other: one shared label beside them
    if (sg.antsL) {   // all pairs: every antenna's phasor tip to tail, the 7 left ones then the 7 right ones
      var px = ox, py = oy;
      sg.antsL.concat(sg.antsR).forEach(function (a, j) {
        var q = vec(ctx, px, py, a[0], a[1], U, hexA(j < 7 ? COLORS.left : COLORS.right, 0.55), { w: 1.3, dash: j >= 7 });
        px = q[0]; py = q[1];
      });
    }
    vec(ctx, ox, oy, sg.aR, sg.phR, U, COLORS.right, { w: lw, label: close ? '' : 'R' });
    var tipL = vec(ctx, ox, oy, sg.aL, sg.phL, U, COLORS.left, { w: close ? lw - 0.8 : lw, label: close ? '' : 'L' });
    if (!sg.antsL) vec(ctx, tipL[0], tipL[1], sg.aR, sg.phR, U, hexA(COLORS.right, 0.6), { w: 1.6, dash: true });   // R moved tip to tail
    if (close) {
      var m = (sg.phL + sg.phR) / 2 + 90, mx = ox + U * sg.a * 0.5 * Math.cos(((sg.phL + sg.phR) / 2) * D2R) + 13 * Math.cos(m * D2R),
          my = oy - U * sg.a * 0.5 * Math.sin(((sg.phL + sg.phR) / 2) * D2R) - 13 * Math.sin(m * D2R);
      text(ctx, 'L', mx - 1, my, { size: 11, bold: true, color: COLORS.left, align: 'right', base: 'middle' });
      text(ctx, '+R', mx - 1, my, { size: 11, bold: true, color: COLORS.right, align: 'left', base: 'middle' });
    }
    ctx.beginPath(); ctx.arc(ox, oy, 2.5, 0, 2 * Math.PI); ctx.fillStyle = COLORS.ink; ctx.fill();
    // key across the top, colors as in the wave view
    var x = 4;
    [[isAll() ? 'Left side' : 'Left antenna', COLORS.left], [isAll() ? 'Right side' : 'Right antenna', COLORS.right], ['Resultant', rc]].forEach(function (k) {
      text(ctx, k[0], x, 4, { size: 10, bold: true, color: k[1], base: 'top' });
      ctx.font = '700 10px Arial'; x += ctx.measureText(k[0]).width + 12;
    });
  }
  // detected audio at the point: the 90 Hz and 150 Hz tones at their depths, and the two together
  function drawAudio(t, md) {
    var ctx = t.wave.ctx, W = t.wave.w, H = t.wave.h; clear(t.wave);
    var lh = H / 3, x0 = 4, x1 = W - 4, amp = lh / 2 - 6, k = md.noCar ? 0 : 1;
    var lanes = [['90 Hz', '#B45309', [[md.m90, 90]]], ['150 Hz', '#7C3AED', [[md.m150, 150]]], ['Detected (90 + 150)', COLORS.res, [[md.m90, 90], [md.m150, 150]]]];
    lanes.forEach(function (ln, j) {
      var yc = lh * j + lh / 2 + 4;
      ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yc); ctx.lineTo(x1, yc); ctx.stroke();
      if (j) { ctx.strokeStyle = '#eef1f5'; ctx.beginPath(); ctx.moveTo(0, lh * j + 4); ctx.lineTo(W, lh * j + 4); ctx.stroke(); }
      ctx.strokeStyle = ln[1]; ctx.lineWidth = j === 2 ? 2.4 : 2; ctx.beginPath();
      for (var x = x0; x <= x1; x++) {
        var tt = (x - x0) / (x1 - x0), v = 0;
        ln[2].forEach(function (tone) { v += tone[0] * Math.sin((tt * 360 * 3 * tone[1] / 90 - tPhase * tone[1] / 90) * D2R); });
        var y = yc - amp * k * v / 0.5;   // 50% depth fills the lane
        if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.font = '700 10px Arial'; var tw = ctx.measureText(ln[0]).width;
      ctx.fillStyle = 'rgba(251,252,253,0.85)'; ctx.fillRect(4, lh * j + 6, tw + 6, 13);
      text(ctx, ln[0], 7, lh * j + 7, { size: 10, bold: true, color: ln[1], base: 'top' });
    });
  }
  function drawTiles() {
    tiles.forEach(function (t, i) {
      if (i && !state.showB) return;
      var az = state.obs[i], sg = signals(az);
      t.label.textContent = azLabel(az);
      if (isAll()) {   // every pair has its own path difference: show the range, inner pair to outer pair
        var sn = Math.abs(Math.sin(az * D2R));
        t.path.textContent = sn < 1e-6 ? '0 in (equal)' : (spacingIn(1) * sn / LAMBDA_IN).toFixed(2) + ' to ' + (spacingIn(7) * sn / LAMBDA_IN).toFixed(2) + ' λ';
        t.path.title = sn < 1e-6 ? '' : 'Pair 1 to pair 7; ' + (az > 0 ? 'right' : 'left') + ' antennas closer';
      } else {
      var pl = sg.path / LAMBDA_IN;
      t.path.textContent = Math.abs(sg.path) < 0.05 ? '0 in (equal)' : Math.abs(sg.path).toFixed(1) + ' in = ' + Math.abs(pl).toFixed(2) + ' λ';
      t.path.title = Math.abs(sg.path) < 0.05 ? '' : (sg.path > 0 ? 'Right' : 'Left') + ' antenna is closer';
      }
      t.rq.hidden = !both();
      if (both()) {
        var md = modAt(az);
        t.lph.textContent = '90 / 150 Hz depth'; t.lph.setAttribute('data-tip', 'depths');
        t.lres.textContent = 'DDM'; t.lres.setAttribute('data-tip', 'ddm');
        t.qlab.textContent = 'SDM';
        if (md.noCar) { t.ph.textContent = 'no carrier'; t.res.textContent = '— (CSB null)'; t.q.textContent = '—'; }
        else {
          t.ph.textContent = (md.m90 * 100).toFixed(1) + '% / ' + (md.m150 * 100).toFixed(1) + '%';
          t.res.textContent = fmtDdm(md.ddm);
          t.q.textContent = (md.sdm * 100).toFixed(1) + '%';
        }
        drawWave(t, sg, md);
        return;
      }
      t.lph.textContent = 'Phase R vs L'; t.lph.setAttribute('data-tip', 'phasediff');
      t.lres.textContent = 'Resultant'; t.lres.setAttribute('data-tip', 'resultant');
      t.ph.textContent = sgn(Math.round(wrap(sg.phR - sg.phL)), 0) + '°';
      if (unfed()) { t.ph.textContent = '—'; t.res.textContent = 'not fed'; drawWave(t, sg); return; }
      var full = fullOf(state.feed);
      var pct = full > 0 ? sg.res / full * 100 : 0;
      t.res.textContent = pct < 0.5 ? 'null (0%)' : (pct < 9.5 ? pct.toFixed(1) : pct.toFixed(0)) + '% ' + (pct >= 99.5 ? '(max)' : '(' + (20 * Math.log10(pct / 100)).toFixed(1) + ' dB)');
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
    var ctx = pha.ctx, W = pha.w, H = pha.h; clear(pha);
    if (!state.showB) state.phaObs = 0;
    var az = state.obs[state.phaObs], cw = W / 4, U = 150, US = U * 3.5, P = state.phaObs ? 'B' : 'A';
    var md = modAt(az);
    var titles = ['1. At the feedpoint', '2. At point ' + P + ' (' + azLabel(az) + ')', '3. Superposition of vectors', '4. Resultants at point ' + P];
    for (var i = 0; i < 4; i++) {
      text(ctx, titles[i], cw * i + 12, 18, { size: 13, bold: true, color: '#1F3264', base: 'middle' });
      if (i) { ctx.strokeStyle = '#d5dbe3'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cw * i, 8); ctx.lineTo(cw * i, H - 8); ctx.stroke(); }
    }
    // 1 + 2: each antenna's carrier, with the 150 Hz sidebands above and the 90 Hz sidebands below
    var yA = { L: 118, R: 288 };
    [0, 1].forEach(function (stage) {
      ['L', 'R'].forEach(function (sd) {
        var v = stage ? md[sd] : antVecs(az, sd, true), y = yA[sd], x0 = cw * stage + cw / 2, dash = sd === 'L';
        text(ctx, sd === 'L' ? 'Left antenna' : 'Right antenna', cw * stage + 12, y - 78, { size: 11, bold: true, color: sd === 'L' ? COLORS.left : COLORS.right });
        refAxis(ctx, x0, y, 120);
        vec(ctx, x0, y, v.car[0], v.car[1], U, COLORS.csb, { dash: dash, w: 3, label: sd + ' carrier' });
        [['150', y - 44, 'c150', 's150'], ['90', y + 44, 'c90', 's90']].forEach(function (g) {
          var gx = x0, tip = vec(ctx, gx, g[1], v[g[2]][0], v[g[2]][1], US, COLORS.csb, { dash: dash, w: 2 });
          var t2 = vec(ctx, tip[0], tip[1], v[g[3]][0], v[g[3]][1], US, COLORS.sbo, { dash: dash, w: 2 });
          text(ctx, sd + ' ' + g[0], cw * stage + 12, g[1], { size: 10, bold: true, color: COLORS.muted, base: 'middle' });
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
    } else {
      var y150 = 92, yc = 150, y90 = 208;
      vec(ctx, x4, yc, 1, 0, Math.min(250, U * md.car * 1.0 + 60), COLORS.res, { w: 3.5 });
      text(ctx, 'Resultant carrier', x4 + 4, yc - 12, { size: 11, bold: true, color: COLORS.res });
      [[md.m150, md.q150, y150, 'Resultant 150'], [md.m90, md.q90, y90, 'Resultant 90']].forEach(function (r) {
        var tip = vec(ctx, x4, r[2], r[0], 0, LM, COLORS.res, { w: 3 });
        if (Math.abs(r[1]) > 0.005) vec(ctx, tip[0], tip[1], r[1], 90, LM, '#9aa3ad', { w: 1.5, dash: true });
        text(ctx, r[3], x4 + 4, r[2] + 16, { size: 11, bold: true, color: COLORS.res });
      });
      var a = x4 + md.m150 * LM, b = x4 + md.m90 * LM;
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.5;
      [a, b].forEach(function (x) { ctx.beginPath(); ctx.moveTo(x, y150 - 22); ctx.lineTo(x, y90 + 8); ctx.stroke(); });
      if (Math.abs(a - b) > 4) {
        var yb = y150 - 16, lo = Math.min(a, b), hi = Math.max(a, b);
        ctx.beginPath(); ctx.moveTo(lo, yb); ctx.lineTo(hi, yb); ctx.stroke();
        [[lo, 1], [hi, -1]].forEach(function (e) { ctx.fillStyle = COLORS.ink; ctx.beginPath(); ctx.moveTo(e[0], yb); ctx.lineTo(e[0] + e[1] * 7, yb - 4); ctx.lineTo(e[0] + e[1] * 7, yb + 4); ctx.closePath(); ctx.fill(); });
        text(ctx, 'DDM', (lo + hi) / 2, yb - 9, { size: 11, bold: true, align: 'center' });
      }
      var pred = Math.abs(md.ddm) < 0.0005 ? 'No tone predominant' : (md.ddm < 0 ? '90 Hz predominant' : '150 Hz predominant');
      var lines = ['90 Hz ' + (md.m90 * 100).toFixed(1) + '%   150 Hz ' + (md.m150 * 100).toFixed(1) + '%', 'DDM ' + fmtDdm(md.ddm) + ' · ' + pred, 'SDM ' + (md.sdm * 100).toFixed(1) + '%'];
      lines.forEach(function (l, j) { text(ctx, l, cw * 3 + 12, 262 + j * 18, { size: 12, bold: j === 1, color: COLORS.ink }); });
      if (md.C[0] < 0 && state.quad) text(ctx, 'Carrier is in a reversed (−) CSB lobe here,', cw * 3 + 12, 262 + 3 * 18, { size: 11, color: '#b35c00' }),
        text(ctx, 'so the predominant tone flips.', cw * 3 + 12, 262 + 4 * 18 - 4, { size: 11, color: '#b35c00' });
      else if (Math.abs(md.q90) > 0.005) text(ctx, 'Grey dashed: quadrature part, not detected.', cw * 3 + 12, 262 + 3 * 18, { size: 11, color: COLORS.muted });
    }
    text(ctx, state.quad ? 'Normal: SBO fed 90° from CSB, space adds 90°.' : 'Quadrature: SBO stays 90° off the carrier.', cw * 3 + 12, H - 16,
         { size: 11, bold: true, color: state.quad ? COLORS.csb : '#b35c00' });
  }

  // ---- Distribution table -----------------------------------------------
  var COLS = ['7L', '6L', '5L', '4L', '3L', '2L', '1L', '1R', '2R', '3R', '4R', '5R', '6R', '7R'];
  function colPair(c) { return +c.charAt(0); }
  function buildTable() {
    var tb = el('distTable'), h = '<thead><tr><th class="rowh"></th>';
    COLS.forEach(function (c) { h += '<th data-pair="' + colPair(c) + '">' + c + '</th>'; });
    h += '</tr></thead><tbody>';
    var sn = state.dual ? sysName() + ' ' : '';
    [['csb', sn + 'CSB distribution'], ['sbo', sn + 'SBO distribution']].forEach(function (g) {
      h += '<tr class="grp ' + g[0] + 'g"><th colspan="15">' + g[1] + '</th></tr>';
      h += '<tr data-feed="' + g[0] + '"><th class="rowh">Amp</th>';
      COLS.forEach(function (c) { var a = ampOf(colPair(c), g[0]); h += '<td data-pair="' + colPair(c) + '">' + (a === 0 ? '—' : Math.abs(a).toFixed(3)) + '</td>'; });
      h += '</tr><tr data-feed="' + g[0] + '"><th class="rowh">Phase</th>';
      COLS.forEach(function (c) { var a = ampOf(colPair(c), g[0]); h += '<td data-pair="' + colPair(c) + '">' + (a === 0 ? '' : (FEED[g[0]][c.charAt(1)] + (a < 0 ? 180 : 0)) % 360 + '°') + '</td>'; });
      h += '</tr>';
    });
    tb.innerHTML = h + '</tbody>';
    tableSys = sysKey();
    var hn = el('distNote'); if (hn) hn.textContent = state.dual ? 'the 14/10 dual frequency array (' + sysName().toLowerCase() + ' carrier). SBO phases use this sim’s reference: left 0°, right 180°.' : 'the 14 element LPDA array (single frequency).';
    if (tableWired) return; tableWired = true;
    tb.addEventListener('click', function (e) {
      var cell = e.target.closest('[data-pair]'); if (!cell) return;
      var row = cell.parentNode;
      if (row.getAttribute('data-feed') && !both()) state.feed = row.getAttribute('data-feed');
      setPair(+cell.getAttribute('data-pair'));
    });
  }
  var tableSys = null, tableWired = false;
  function updateTable() {
    if (tableSys !== sysKey()) buildTable();
    var tb = el('distTable');
    tb.querySelectorAll('[data-pair]').forEach(function (n) { n.classList.toggle('col-on', isAll() || +n.getAttribute('data-pair') === state.pair); });
    tb.querySelectorAll('tr[data-feed]').forEach(function (r) { r.classList.toggle('feedrow', both() || r.getAttribute('data-feed') === state.feed); });
  }

  // ---- Render ------------------------------------------------------------
  function render() {
    var p = state.pair;
    el('pairSlider').value = p;
    var pmax = +el('pairSlider').max || 7;
    el('pairName').textContent = isAll() ? 'All 7 pairs · 14 antennas' : 'Pair ' + p + ' · ' + p + 'L / ' + p + 'R';
    el('pairDown').disabled = p <= 1; el('pairUp').disabled = p >= pmax;
    [['scale-lin', state.scale === 'lin'], ['scale-db', state.scale === 'db']].forEach(function (q) {
      var b = el(q[0]); if (!b) return; b.classList.toggle('on', q[1]); b.setAttribute('aria-pressed', String(q[1]));
    });
    ['csb', 'sbo', 'both'].forEach(function (k) { var b = el('feed-' + k), on = state.feed === k; if (!b) return; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    [['quad-90', state.quad], ['quad-0', !state.quad], ['pha-0', state.phaObs === 0], ['pha-1', state.phaObs === 1],
     ['arr-1', !state.dual], ['arr-2', state.dual], ['sys-course', state.sys === 'course'], ['sys-clear', state.sys === 'clear']].forEach(function (q) {
      var b = el(q[0]); if (!b) return; b.classList.toggle('on', q[1]); b.setAttribute('aria-pressed', String(q[1]));
    });
    document.body.classList.toggle('clr', sysKey() === 'clear');
    if (el('arrName')) el('arrName').textContent = state.dual ? '14/10 array: 14 antennas course, 10 clearance' : '14 element array';
    show('quadRow', both()); show('phasorPanel', both()); show('sysRow', state.dual);
    ['lobeRow', 'ampRow', 'phRow'].forEach(function (id) { show(id, !both()); });   // CSB and SBO each have their own values
    if (!state.showB) state.phaObs = 0;
    tiles[1].sec.hidden = !state.showB;
    tiles.forEach(function (t, i) {
      t.views.forEach(function (v) { var on = v.getAttribute('data-view') === state.view; v.classList.toggle('on', on); v.setAttribute('aria-pressed', String(on)); });
      t.wave.c.setAttribute('aria-label', (state.view === 'phasors' ? 'Phasors' : 'Waves') + ' of the left antenna, the right antenna and their resultant at point ' + (i ? 'B' : 'A'));
    });
    var osw = document.querySelector('.obssw'); if (osw) osw.hidden = !state.showB;
    var hh = state.showB ? (state.view === 'phasors' && MODE === 'rf' ? 196 : 150) : 270;
    sizeWave(tiles[0], hh); sizeWave(tiles[1], hh);
    var ab = el('addB'); ab.textContent = state.showB ? '✕ Remove point B' : '＋ Add observation point B'; ab.setAttribute('aria-pressed', String(state.showB));
    if (isAll()) {
      el('halfVal').textContent = Math.round(halfIn(1)) + '–' + Math.round(halfIn(7)) + ' in';
      el('fullVal').textContent = Math.round(spacingIn(1)) + '–' + Math.round(spacingIn(7)) + ' in';
      el('lamVal').textContent = (spacingIn(1) / LAMBDA_IN).toFixed(1) + '–' + (spacingIn(7) / LAMBDA_IN).toFixed(1) + ' λ';
    } else {
    el('halfVal').textContent = halfTxt(p);
    el('fullVal').textContent = fmtIn(spacingIn(p));
    el('lamVal').textContent = (spacingIn(p) / LAMBDA_IN).toFixed(2) + ' λ';
    }
    if (!both()) el('lobeVal').textContent = unfed() ? '— (not fed)' : lobeCount(p);
    var ph = el('pat-h').querySelector('span'); if (ph) ph.textContent = state.scale === 'db' ? 'Radiation pattern (RF, rectangular)' : 'Radiation pattern (RF, viewed from above)';
    if (el('ampVal')) el('ampVal').textContent = isAll() ? 'table below' : both() ? ampOf(p, 'csb').toFixed(3) + ' / ' + ampOf(p, 'sbo').toFixed(3) : (ampOf(p, state.feed) === 0 ? '— (not fed)' : Math.abs(ampOf(p, state.feed)).toFixed(3));
    if (el('phVal')) el('phVal').textContent = both() ? 'SBO90 ' + wrap(state.quad ? 90 : 0) + '° / ' + wrap(state.quad ? 270 : 180) + '°'
                                     : unfed() ? '—' : (function () { var r = ampOf(p, state.feed) < 0 ? 180 : 0; return (feedPhase(state.feed, 'L') + r) % 360 + '° / ' + (feedPhase(state.feed, 'R') + r) % 360 + '°'; })();
    el('ampScale').checked = state.ampScale || isAll(); el('ampScale').disabled = isAll();
    el('ampScale').closest('label').classList.toggle('off', isAll()); el('animate').checked = state.animate;
    var lg = '';
    (both() ? ['csb', 'sbo'] : [state.feed]).forEach(function (k) {
      var col = COLORS[k], n = both() ? k.toUpperCase() + ' ' : '';
      lg += '<span><i class="sw fill" style="background:' + hexA(col, 0.22) + ';border-color:' + col + '"></i><span data-tip="lobephase">' + n + '+ phase lobe</span></span>' +
            '<span><i class="sw fill" style="background:' + hexA(col, 0.07) + ';border-color:' + col + ';border-style:dashed"></i><span data-tip="lobephase">' + n + '− phase lobe</span></span>';
    });
    el('patLegend').innerHTML = lg +
      '<span class="muted">' + (state.scale === 'db' ? 'Relative field in dB, 0 dB = ' + (isAll() ? (sysKey() === 'clear' ? 'clearance CSB peak' : 'CSB on course') : 'both antennas adding fully') + '.' : 'Rings: relative field 25%, 50%, 75%, 100%.') +
      (isAll() && state.feed === 'sbo' ? ' SBO shown at its level relative to the CSB.' : '') + (both() ? ' Patterns are the RF of each; SBO drawn at 50% of CSB.' : '') + (state.showB ? ' Drag A or B around the plot.' : ' Drag A around the plot.') + '</span>';
    var moved = state.dual || state.sys !== DEFAULTS.sys || state.feed !== DEFAULTS.feed || state.pair !== DEFAULTS.pair || state.ampScale || !state.quad || state.showB || state.view !== DEFAULTS.view || state.scale !== DEFAULTS.scale ||
                state.obs[0] !== DEFAULTS.obs[0] || state.obs[1] !== DEFAULTS.obs[1];
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    drawPattern(); drawArray(); drawTiles(); updateTable(); if (both() && pha) drawPhasors();
  }

  function show(id, on) { var n = el(id); if (n) n.hidden = !on; }
  function onClick(id, fn) { var n = el(id); if (n) n.addEventListener('click', fn); }
  function setPair(p) { state.pair = Math.max(1, Math.min(+el('pairSlider').max || 7, p)); render(); }
  function setObs(i, a) { a = Math.max(-ANGLE_MAX, Math.min(ANGLE_MAX, Math.round(a * 2) / 2)); if (a !== state.obs[i]) { state.obs[i] = a; render(); } }

  // ---- Input -------------------------------------------------------------
  onClick('feed-csb', function () { state.feed = 'csb'; render(); });
  onClick('arr-1', function () { state.dual = false; render(); });
  onClick('arr-2', function () { state.dual = true; render(); });
  onClick('sys-course', function () { state.sys = 'course'; render(); });
  onClick('sys-clear', function () { state.sys = 'clear'; render(); });
  onClick('feed-sbo', function () { state.feed = 'sbo'; render(); });
  onClick('feed-both', function () { state.feed = 'both'; render(); });
  onClick('scale-lin', function () { state.scale = 'lin'; render(); });
  onClick('scale-db', function () { state.scale = 'db'; render(); });
  onClick('quad-90', function () { state.quad = true; render(); });
  onClick('quad-0', function () { state.quad = false; render(); });
  el('addB').addEventListener('click', function () { state.showB = !state.showB; hideTip(); render(); });
  onClick('pha-0', function () { state.phaObs = 0; render(); });
  onClick('pha-1', function () { state.phaObs = 1; render(); });
  el('pairSlider').addEventListener('input', function (e) { setPair(+e.target.value); });
  el('pairDown').addEventListener('click', function () { setPair(state.pair - 1); });
  el('pairUp').addEventListener('click', function () { setPair(state.pair + 1); });
  el('ampScale').addEventListener('change', function (e) { state.ampScale = e.target.checked; render(); });
  el('animate').addEventListener('change', function (e) { state.animate = e.target.checked; if (state.animate) loop(); });
  el('resetAllBtn').addEventListener('click', function () {
    state.dual = false; state.sys = DEFAULTS.sys; state.feed = DEFAULTS.feed; state.pair = DEFAULTS.pair; state.obs = DEFAULTS.obs.slice(); state.ampScale = false; state.quad = true; state.phaObs = 0; state.showB = false; state.view = DEFAULTS.view; state.scale = DEFAULTS.scale; render();
  });

  // drag observation points on the pattern
  function canvasXY(cv, ev) { var r = cv.c.getBoundingClientRect(); return [(ev.clientX - r.left) * cv.w / r.width, (ev.clientY - r.top) * cv.h / r.height]; }
  function pointerAz(ev) {
    var xy = canvasXY(pat, ev);
    if (geom.db) return Math.max(-DB_AZ, Math.min(DB_AZ, ((xy[0] - geom.x0) / (geom.x1 - geom.x0) * 2 - 1) * DB_AZ));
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
    if (best && bd < 22) setPair(best.pair);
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
    pairsel: '<b>Active pair.</b> Only one pair radiates at a time. Pair 1 (1L/1R) is the innermost pair and pair 7 (7L/7R) the outermost. Wider spacing means more, narrower lobes. The last position, <b>All</b>, turns on all 7 pairs (14 antennas) at their amplitudes from the distribution table: the composite pattern of the whole array. You can also click an antenna in the array drawing or a column in the distribution table.',
    freq: '<b>Carrier frequency.</b> Fixed at 110.00 MHz, a wavelength (λ) of about 107.3 in. At this frequency the single frequency pairs are 0.6, 2.1, 3.6, 5.1, 6.6, 8.1 and 9.6 λ apart: each pair is 1.5 λ wider than the one inside it. The 14/10 dual frequency array is wider: 0.6, 2.2, 3.9, 5.7, 7.5, 9.2 and 11.1 λ. Its course and clearance carriers are only a few kHz apart, so both use the same wavelength here.',
    dualfreq: '<b>Single frequency or 14/10 dual frequency.</b> <b>Single frequency</b>: one transmitter feeds the 14 antennas. <b>14/10 dual frequency</b>: two transmitters a few kHz apart share the same 14 antennas, each with its own distribution. The <b>course</b> carrier forms the narrow, accurate course. The <b>clearance</b> carrier fills the wide sector beyond it (to about ±35°) and is weak on centerline. Why 14/10: all 14 antennas radiate the course, but only the inner 10 (pairs 1 to 5) radiate the clearance. Clearance patterns and phasors are drawn red (CSB) and violet (SBO). The lessons use the single frequency array; 14/10 is modeled for anyone who wants to explore it.',
    syssel: '<b>Carrier.</b> In a 14/10 dual frequency array the antennas radiate two signals, each with its own distribution. <b>Course</b>: a narrow CSB beam with the SBO peaks close in. <b>Clearance</b>: a broad CSB that is weak on centerline (the outer pairs are fed 180° to cut it there) and strongest about 10° to 30° out, with a wide SBO. To see how a receiver combines the two, use Course + Clearance in Localizer Space Modulation.',
    spacing: '<b>Spacing.</b> From the 14 element LPDA array figure: each antenna’s distance from the array centerline, in inches. The pair spacing is twice that.',
    lambda: '<b>Spacing in wavelengths.</b> Pair spacing divided by the wavelength (about 107.3 in at 110 MHz). The pattern depends only on this ratio: the larger it is, the more lobes the pair produces.',
    lobes: '<b>Lobes.</b> The number of lobes this pair produces between 90° left and 90° right. A pair about n wavelengths apart has roughly 2n lobes across the front.',
    dist: '<b>Distribution.</b> The relative amplitude and phase each antenna is fed for CSB and SBO. CSB is strongest in the center pairs and tapered toward the outside. Every SBO pair is fed 0° left and 180° right.',
    ampscale: '<b>Scale by distribution amplitude.</b> Off: every pair is drawn full size so its shape is easy to see. On: the pattern and signals are scaled by the pair’s amplitude from the distribution table, so the outer CSB pairs become small (0.060 for pairs 6 and 7). With All pairs the distribution is always used.',
    animate: '<b>Animate RF signals.</b> Moves the carrier waves in the observation point panels, slowed far below the real 110 MHz so you can follow the peaks.',
    pattern: '<b>Radiation pattern.</b> The relative field strength of the active pair in every direction, viewed from above with the array at the bottom center and the runway straight ahead. The rings are linear: 100% is the two antennas adding perfectly (with All pairs, the CSB on course). Switch to <b>dB</b> for a rectangular chart' + (FAA ? ' like ' + REF : '') + ': relative field in decibels from 40° left to 40° right, down to −30 dB.',
    scale: '<b>Polar or Rectangular.</b> <b>Polar</b>: the field strength around the array as seen from above, on a linear scale (the rings are 25%, 50%, 75% and 100%). <b>Rectangular</b>: the same field plotted against azimuth in decibels (dB), 0 dB at the top' + (FAA ? ', the way ' + REF + ' shows the 14 element array' : '') + '. Small sidelobes and the narrow composite course are easier to read there. You can drag A or B on either view.',
    lobephase: '<b>Lobe phase.</b> Next to each null the field reverses phase by 180°. Solid lobes are in phase with the main CSB lobe (or the right SBO lobe); dashed lobes are reversed. For SBO the two lobes beside centerline are opposite in phase, which is what tells the receiver which side it is on once modulation is added.',
    obsA: '<b>Observation point A.</b> A receiver far from the array. Drag A on the pattern or step it with ◀ ▶ (drag moves in 0.5° steps).',
    addb: 'Add a second observation point (B) to compare two azimuths side by side. Remove it to go back to one larger point.',
    obsB: '<b>Observation point B.</b> A second receiver so you can compare two azimuths. Drag B on the pattern or step it with ◀ ▶.',
    sigview: '<b>Waves or phasors.</b> Two ways to show the same three signals. <b>Waves</b>: each signal as a sinewave over time. <b>Phasors</b>: each signal as a phasor (rotating vector), an arrow whose length is the amplitude and whose angle is the phase, frozen in time; counterclockwise is a phase lead. 0° (to the right) is the carrier phase at the array center. The dashed arrow is the right antenna’s phasor moved tip to tail onto the left’s: where it ends is the resultant. Inner ring: one antenna at full strength; outer ring: the largest possible resultant, both in phase.',
    azbox: 'The azimuth of the observation point. Click it to return to centerline (0°).',
    pathdiff: '<b>Path difference.</b> How much closer one antenna is to the observation point than the other: spacing × sin(azimuth). One wavelength of path difference is a 360° phase shift.',
    phasediff: '<b>Phase R vs L.</b> How far the right antenna’s signal leads (+) or lags (−) the left antenna’s signal at the observation point: the path difference in degrees plus the feed phase difference (0° CSB, 180° SBO). Near 0° the signals add; near ±180° they cancel.',
    resultant: '<b>Resultant.</b> The sum of the two antenna signals at the observation point, as a percentage of the pair’s maximum (both signals in phase, on boresight), and in dB. With All pairs: a percentage of the CSB on course, and the left and right sides are the sums of their 7 antennas.',
    resetall: '<b>Reset all.</b> Back to ' + (MODE === 'mod' ? 'SBO feed Normal, ' : 'CSB, ') + 'pair 1, one observation point on centerline, unscaled' + (MODE === 'rf' ? ', waves.' : '.'),
    quadfeed: '<b>SBO feed vs CSB.</b> The phase of the SBO sidebands relative to the CSB where they enter the antennas. <b>Normal (90°)</b> is how a localizer runs: the SBO is fed 90° from the CSB, an out-of-phase pair adds its own 90° in space, so at the observation point the SBO sidebands land in line with the carrier, adding to one tone and taking from the other, and DDM appears off centerline. <b>Quadrature (0°)</b> is what techs call putting the system in quad: it shifts the SBO 90° from normal, which here leaves it in phase with the CSB at the feedpoint. In space it then arrives 90° from the carrier everywhere, the receiver ignores it and DDM stays 0.<br><br>Yes, you put the system in quad by taking the SBO out of quadrature at the feedpoint. You do this with a quadrature line section or electronically through the transmitter. It is not a well known concept, because manuals do not discuss the phase relationship between CSB and SBO in the array. Studying the phasor diagram below should help you understand it.',
    phasors: '<b>Phasors.</b> Each arrow is a signal: its length is the amplitude and its angle the phase relative to the carrier. Each sideband vector stands for the upper and lower sideband pair of that tone. 1: what each antenna is fed: carrier and CSB sidebands in phase (0°), SBO sidebands in quadrature (±90°). 2: at the observation point the farther antenna’s vectors are delayed (rotated clockwise) and the closer antenna’s advanced (counterclockwise). 3: all the 150 Hz vectors add tip to tail, the carriers add, and all the 90 Hz vectors add. 4: the receiver measures each tone’s resultant in line with the resultant carrier; the difference is the DDM.',
    depths: '<b>90 Hz and 150 Hz depth of modulation</b> detected at the point. The receiver measures only the part of each sideband vector that lines up with the carrier, as a % of the carrier. Both are 20% on centerline.',
    ddm: '<b>DDM, Difference in Depth of Modulation.</b> 150 Hz depth minus 90 Hz depth, shown PIR style with the predominant tone (0.155 90 means 90 Hz is 15.5 points deeper). For a single pair it grows with the SBO to CSB ratio, which here is a fixed teaching value; the full array shapes the real course.',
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

  buildTable();
  render();
  document.querySelectorAll('span[data-tip],abbr[data-tip]').forEach(function (n) { if (!n.hasAttribute('tabindex')) n.setAttribute('tabindex', '0'); });
  if (state.animate) loop();
  window.LocPatternSim = { state: state, signals: signals, render: render, LAMBDA_IN: LAMBDA_IN };
})();
