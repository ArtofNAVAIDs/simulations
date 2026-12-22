/* Fly the ILS: flying by tilting a phone or tablet.
   The tilt presses the same four keys as the arrows, so the flight, its recording and the leaderboard need nothing new.
   A key is only ever on or off. A small tilt taps it in quick pulses, and the airplane answers slowly enough
   to smooth them into a gentle bank or climb. */
(function () {
  'use strict';

  // ---- Tunable numbers. Angles are degrees of tilt ----------------------------
  var FEELS = { On: [22, 15], Quick: [14, 10], Gentle: [32, 22] }; // tilt for a full turn, and for a full climb or descent
  var REST = [2, 3];           // tilt that does nothing yet: turning, climbing
  var LOOK_BACK = 400;         // milliseconds before the start. How far the phone was tipped up then is level flight
  var PULSE = 3;               // steps of the flight in one pulse
  var BANK = 18, BANK_LAG = 0.3; // the airplane's full bank and how slowly it gets there, as in flight.js

  var Flight = window.FlightModel, DT = Flight.DT, RAD = Flight.RAD, clamp = Flight.clamp;
  var Sensor = window.DeviceOrientationEvent, touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  var feel = 'On', trail = [], works = false, count = 0, level = null; // trail: the last readings
  var turn = { now: 0, key: 0, owed: 0 }, climb = { now: 0, key: 0, owed: 0 }; // now: -1 to 1, right and up are positive

  var tilt = window.FlyTilt = {
    possible: !!(touch && Sensor), // browsers only offer the sensor over https
    feels: Object.keys(FEELS),
    bank: 0                        // the bank to show, without the pulses
  };

  function read(e) {
    if (e.beta === null || e.gamma === null) return; // no sensor
    works = true;
    trail.push({ at: performance.now(), b: e.beta * RAD, g: e.gamma * RAD });
    if (trail.length > 40) trail.shift();
  }

  // Whether the sensor may be used without asking. iPhones always ask, other phones may too.
  tilt.allowed = function () {
    if (!Sensor.requestPermission) return Promise.resolve(true);
    return Promise.resolve().then(function () {
      return Promise.all(['accelerometer', 'gyroscope'].map(function (name) { return navigator.permissions.query({ name: name }); }));
    }).then(function (all) { return all.every(function (p) { return p.state === 'granted'; }); }, function () { return false; });
  };
  // Starts the sensor, and asks if need be, which only works right after a tap.
  // The answer is empty once there is a reading. Otherwise it says why there is none.
  tilt.listen = function () {
    return (Sensor.requestPermission ? Sensor.requestPermission() : Promise.resolve('granted')).then(function (answer) {
      if (answer !== 'granted') return 'not allowed';
      addEventListener('deviceorientation', read);
      return new Promise(function (done) {
        var tries = 0;
        (function look() { if (works || ++tries > 15) done(works ? '' : 'not available'); else setTimeout(look, 100); })();
      });
    }, function () { return 'not allowed'; });
  };
  tilt.stop = function () { removeEventListener('deviceorientation', read); trail = []; };
  tilt.setFeel = function (name) { feel = name; };

  // At the start of a flight, and after a pause
  tilt.level = function (bank) {
    var since = performance.now() - LOOK_BACK, last = trail.filter(function (r) { return r.at > since; });
    if (!last.length) last = trail.slice(-1); // a phone that lies still sends nothing new
    var tips = last.map(function (r) { return pose(r)[1]; });
    level = tips.length ? tips[0] + tips.reduce(function (sum, t) { return sum + wrap(t - tips[0]); }, 0) / tips.length : null;
    tilt.bank = bank || 0;
    [turn, climb].forEach(function (a) { a.now = a.key = a.owed = 0; });
  };

  function wrap(d) { return ((d + 540) % 360 + 360) % 360 - 180; }

  // Two angles, however the screen is turned: how far the right edge is below the left one,
  // and how far the screen is tipped up from lying flat (90 is upright, more leans toward the player).
  function pose(r) {
    var a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * RAD;
    var x = -Math.cos(r.b) * Math.sin(r.g), y = Math.sin(r.b), z = Math.cos(r.b) * Math.cos(r.g); // which way is up, seen from the phone
    var right = x * Math.cos(a) - y * Math.sin(a), top = x * Math.sin(a) + y * Math.cos(a);
    return [Math.asin(clamp(-right, -1, 1)) / RAD, Math.atan2(top, z) / RAD];
  }

  function amount(d, i) { var a = clamp((Math.abs(d) - REST[i]) / (FEELS[feel][i] - REST[i]), 0, 1); return d < 0 ? -a : a; }
  function pulse(axis, now) {
    axis.now = now; axis.owed += now;
    axis.key = axis.owed > 0.5 ? 1 : axis.owed < -0.5 ? -1 : 0;
    axis.owed -= axis.key;
  }

  function sense() {
    if (!trail.length) return;
    var held = pose(trail[trail.length - 1]);
    if (level === null) level = held[1];
    pulse(turn, amount(held[0], 0));
    pulse(climb, amount(wrap(held[1] - level), 1));
  }

  // The keys for one step of the flight. An arrow that is pressed wins over the tilt.
  tilt.hold = function (pressed, s) {
    if (count++ % PULSE === 0) sense();
    var sides = pressed.l || pressed.r, ups = pressed.u || pressed.d;
    var flying = s.stage === 'clear' || s.stage === 'cloud' || s.stage === 'visual';
    var want = flying ? (sides ? (pressed.r ? 1 : 0) - (pressed.l ? 1 : 0) : turn.now) * BANK : s.bank;
    tilt.bank += (want - tilt.bank) * (1 - Math.exp(-DT / (flying ? BANK_LAG : 0.1)));
    return {
      l: sides ? pressed.l : turn.key < 0, r: sides ? pressed.r : turn.key > 0,
      u: ups ? pressed.u : climb.key > 0, d: ups ? pressed.d : climb.key < 0
    };
  };
})();
