/* Fly the ILS: the flight itself. The airplane, the wind, the needles and the points.
   The game and the leaderboard server both run this file, so the server can fly an approach again
   from the keys pressed and work out its points. When a change here alters a flight or its points,
   raise VERSION and update the server too (see leaderboard-server/README.md).
   World axes: X = feet past the runway threshold (negative = still on approach),
   Y = feet right of centerline, H = feet above the runway.
   Needles point toward the course: right of course, the course needle sits left. */
(function (root) {
  'use strict';
  var VERSION = 1;

  // ---- Tunable numbers ------------------------------------------------------
  var SPEED = 152;             // ground speed, ft/s (90 knots)
  var PATH_DEG = 3;            // glide path angle, degrees
  var AIM_X = 1000;            // glide path origin, ft past the threshold
  var START_X = -11400;        // starting point, ft
  var LOC_X = 6000;            // localizer antenna, ft past the threshold
  var LOC_FULL = 3;            // course needle full scale, degrees off course
  var GS_FULL = 0.7;           // glide path needle full scale, degrees off path
  var CLOUD_TOP = 360;         // ft above the runway
  var CLOUD_BASE = 110;        // ft above the runway
  var FULL_SCALE_LIMIT = 5;    // seconds at full scale before the approach fails
  var FULL_POINTS = 0.04, NO_POINTS = 0.65; // needle deflection that earns full points, and none
  var BANK_MAX = 18;           // degrees of bank while a turn key is held
  var CLIMB_MAX = 3.2;         // degrees of path change while up or down is held
  var HEADING_HELP = 9;        // seconds for heading to ease back to runway heading
  var WIND_STEADY = 7;         // largest steady crosswind, ft/s
  var MARKER_X = -2900;        // middle marker, ft (glide path is about 200 ft high here)
  var MARKER_HALF = 450;       // how far each side of it the marker sounds, ft
  var FLARE_H = 28;            // height where the automatic flare starts, ft
  var LAND_HALF = 68;          // farthest off centerline that still lands, ft
  var LAND_MAX_X = 3600;       // farthest down the runway that still lands, ft
  var PTS_CLEAR = 2000, PTS_CLOUD = 5000, PTS_LAND = 3000;

  var DT = 1 / 60;             // seconds in one step of a flight
  var STEPS_MAX = 7200;        // a flight is over long before this (two minutes)
  var RAD = Math.PI / 180, TAN_PATH = Math.tan(PATH_DEG * RAD);

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---- Flight model ---------------------------------------------------------
  // rand gives numbers from 0 to 1. A seeded one sets up the same flight every time.
  function newFlight(rand) {
    rand = rand || Math.random;
    var side = rand() < 0.5 ? -1 : 1, p = [];
    for (var i = 0; i < 6; i++) p.push(rand() * 6.283);
    return {
      t: 0, x: START_X, y: side * (90 + rand() * 110),
      h: (AIM_X - START_X) * TAN_PATH + (rand() * 50 - 25),
      hdg: 0, bank: 0, climb: 0, pitch: 0, speed: SPEED,
      wind: (rand() < 0.5 ? -1 : 1) * WIND_STEADY * (0.55 + rand() * 0.45), ph: p,
      loc: 0, gs: 0, full: 0, stage: 'clear', // clear, cloud, visual, then rollout, or lost and crashed
      pClear: 0, pCloud: 0, pLand: 0, end: 0, why: '', fall: 0, landed: null, marker: false, props: [], events: []
    };
  }

  function needles(s) {
    s.loc = clamp(-Math.atan2(s.y, LOC_X - s.x) / RAD / LOC_FULL, -1, 1);
    var d = AIM_X - s.x;
    s.gs = d > 60 ? clamp((PATH_DEG - Math.atan2(s.h, d) / RAD) / GS_FULL, -1, 1) : s.gs;
  }

  function quality(s) {
    function q(v) { return clamp(1 - (Math.abs(v) - FULL_POINTS) / (NO_POINTS - FULL_POINTS), 0, 1); }
    return (q(s.loc) + q(s.gs)) / 2;
  }

  // Clear and cloud stages, in ft flown, on a perfect approach
  var CLEAR_FT = AIM_X - START_X - CLOUD_TOP / TAN_PATH, CLOUD_FT = (CLOUD_TOP - CLOUD_BASE) / TAN_PATH;

  function crash(s, why) { s.stage = 'crashed'; s.why = why; s.end = 0; s.events.push('crash'); }
  // Too far off for too long: the airplane goes down on its own, then crashes
  function lose(s, why, into) {
    s.stage = 'lost'; s.why = why; s.end = 0; s.fall = Math.max(70, s.h / 1.7); s.events.push('lost');
    var x = s.x + SPEED * s.h / s.fall, i;
    if (into === 'silo') s.props = [{ k: 'silo', x: x + 135, y: s.y - 6, z: 0 }, { k: 'silo', x: x + 150, y: s.y + 30, z: 0 }, { k: 'barn', x: x + 215, y: s.y - 70, z: 0 }];
    if (into === 'corn') for (i = 0; i < 48; i++) s.props.push({ k: 'corn', x: x + 48 + (i % 3) * 22, y: s.y + (i / 3 | 0) * 9 - 70 + (i % 3) * 3, z: 0 });
  }

  // One step of dt seconds. keys: {l, r, u, d} booleans, u = nose up.
  function step(s, k, dt) {
    s.t += dt;
    if (s.stage === 'crashed') { s.end += dt; return; }
    var g = s.ph, gust = clamp(s.t / 5, 0, 1);
    var turn = (k.r ? 1 : 0) - (k.l ? 1 : 0), vert = (k.u ? 1 : 0) - (k.d ? 1 : 0);

    if (s.stage === 'lost') {
      s.end += dt;
      var late = s.h < s.fall * 0.5; // the nose comes up just before impact, too late
      s.bank += ((s.loc > 0 ? -1 : 1) * (late ? 5 : 26) - s.bank) * dt * (late ? 5 : 2.2); s.pitch += ((late ? -1 : -13) - s.pitch) * dt * (late ? 5 : 2.6);
      s.x += SPEED * dt; s.h -= s.fall * dt; needles(s);
      if (s.h <= 0) { s.h = 0; crash(s, s.why); }
      return;
    }
    if (s.stage === 'rollout') {
      s.end += dt;
      s.speed = Math.max(0, s.speed - 26 * dt);
      s.bank *= Math.exp(-dt * 6); s.hdg *= Math.exp(-dt * 1.5); s.pitch *= Math.exp(-dt * 2);
      s.x += s.speed * dt;
      s.y += s.speed * Math.sin(s.hdg * RAD) * dt;
      needles(s);
      return;
    }

    s.bank += (turn * BANK_MAX - s.bank) * (1 - Math.exp(-dt / 0.3));
    s.hdg += Math.tan(s.bank * RAD) * 32.2 / SPEED / RAD * dt;
    if (!turn) s.hdg -= s.hdg * dt / HEADING_HELP;
    s.climb += (vert * CLIMB_MAX - s.climb) * (1 - Math.exp(-dt / 0.45));

    var wy = gust * (s.wind + 3 * Math.sin(s.t * 0.31 + g[0]) + 2 * Math.sin(s.t * 0.83 + g[1]));
    var wz = gust * (2.4 * Math.sin(s.t * 0.23 + g[2]) + 1.8 * Math.sin(s.t * 0.61 + g[3]));
    if (s.h < CLOUD_BASE) { wy *= 0.6; wz *= 0.4; }
    var sink = SPEED * Math.sin((s.climb - PATH_DEG) * RAD) + wz;
    var flaring = s.h < FLARE_H && s.x > -150;
    if (flaring) {
      sink = Math.min(sink, -2.2 - 6 * clamp(s.h / FLARE_H, 0, 1));
      sink = Math.max(sink, -3 - 6 * clamp(s.h / FLARE_H, 0, 1));
    }
    s.pitch += ((flaring ? 3.5 : s.climb) - s.pitch) * (1 - Math.exp(-dt / 0.5));
    var ft = SPEED * Math.cos(s.hdg * RAD) * dt;
    s.x += ft;
    s.y += (SPEED * Math.sin(s.hdg * RAD) + wy) * dt;
    s.h += sink * dt;
    needles(s);

    if (!s.marker && Math.abs(s.x - MARKER_X) < MARKER_HALF) { s.marker = true; s.events.push('marker'); }
    if (s.stage === 'clear' && s.h < CLOUD_TOP) { s.stage = 'cloud'; s.events.push('cloud'); }
    if (s.stage === 'cloud' && s.h < CLOUD_BASE) { s.stage = 'visual'; s.full = 0; s.events.push('visual'); }
    if (s.stage === 'clear') s.pClear = Math.min(PTS_CLEAR, s.pClear + quality(s) * PTS_CLEAR * ft / CLEAR_FT);
    if (s.stage === 'cloud') s.pCloud = Math.min(PTS_CLOUD, s.pCloud + quality(s) * PTS_CLOUD * ft / CLOUD_FT);
    if (s.stage !== 'visual') {
      if (Math.abs(s.loc) >= 1 || Math.abs(s.gs) >= 1) s.full += dt; else s.full = Math.max(0, s.full - dt * 2);
      if (s.full >= FULL_SCALE_LIMIT) {
        if (Math.abs(s.loc) >= 1) return lose(s, 'You drifted full scale off course and found a grain silo.', 'silo');
        return lose(s, s.gs < 0 ? 'You stayed full scale high. Gravity took care of the rest.' : 'You sank full scale below the glide path. The corn got you.', 'corn');
      }
    }
    if (s.x > LAND_MAX_X && s.h > 0) return lose(s, 'You floated past the landing zone and ran out of runway.');
    if (s.h <= 0) {
      s.h = 0;
      if (s.x < 0) return crash(s, 'You came down short of the runway. The corn got you.');
      if (Math.abs(s.y) > LAND_HALF) return crash(s, 'You missed the runway to the ' + (s.y < 0 ? 'left' : 'right') + '.');
      var center = clamp(1 - (Math.abs(s.y) - 6) / LAND_HALF, 0, 1), zone = clamp(1 - (Math.abs(s.x - 1700) - 500) / 1500, 0, 1);
      s.pLand = PTS_LAND * (center * 0.6 + zone * 0.4);
      s.landed = { off: s.y };
      s.stage = 'rollout'; s.end = 0; s.events.push('touchdown');
    }
  }

  function points(s) { return Math.round((s.pClear + s.pCloud + s.pLand) / 10) * 10; }

  // ---- Flying an approach again ----------------------------------------------
  // Random numbers that depend only on the seed (any text)
  function seeded(seed) {
    var h = 2166136261, i;
    for (i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return function () {
      h = h + 0x6D2B79F5 | 0;
      var t = Math.imul(h ^ h >>> 15, 1 | h);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  // A recording is a list of [keys held, steps]. Keys: left 1, right 2, climb 4, descend 8, added up.
  function record(tape, k) {
    var held = (k.l ? 1 : 0) + (k.r ? 2 : 0) + (k.u ? 4 : 0) + (k.d ? 8 : 0), last = tape[tape.length - 1];
    if (last && last[0] === held) last[1]++; else tape.push([held, 1]);
  }
  // As text: one character for the keys, then the steps in base 36, such as "01c,2f,0a3"
  function pack(tape) { return tape.map(function (r) { return r[0].toString(16) + r[1].toString(36); }).join(','); }
  function refly(seed, text) {
    var s = newFlight(seeded(seed)), runs = text.split(','), total = 0;
    for (var i = 0; i < runs.length; i++) {
      var held = parseInt(runs[i].charAt(0), 16), k = { l: !!(held & 1), r: !!(held & 2), u: !!(held & 4), d: !!(held & 8) };
      for (var n = parseInt(runs[i].slice(1), 36); n > 0; n--) {
        if (s.landed || s.stage === 'crashed' || ++total > STEPS_MAX) return s;
        step(s, k, DT); s.events.length = 0;
      }
    }
    return s;
  }

  root.FlightModel = {
    VERSION: VERSION, DT: DT, SPEED: SPEED, AIM_X: AIM_X, TAN_PATH: TAN_PATH, RAD: RAD, CLOUD_TOP: CLOUD_TOP, CLOUD_BASE: CLOUD_BASE,
    FULL_SCALE_LIMIT: FULL_SCALE_LIMIT, MARKER_X: MARKER_X, MARKER_HALF: MARKER_HALF, MAX_POINTS: PTS_CLEAR + PTS_CLOUD + PTS_LAND,
    clamp: clamp, newFlight: newFlight, needles: needles, quality: quality, step: step, points: points,
    seeded: seeded, record: record, pack: pack, refly: refly
  };
})(typeof self !== 'undefined' ? self : globalThis);
