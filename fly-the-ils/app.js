/* Fly the ILS: a just-for-fun approach game.
   This file has the picture (the 16-bit look), the sound, the controls and the cards. The flight is in flight.js. */
(function () {
  'use strict';

  // The flight itself is in flight.js
  var Flight = window.FlightModel, newFlight = Flight.newFlight, needles = Flight.needles, quality = Flight.quality, step = Flight.step, points = Flight.points;
  var SPEED = Flight.SPEED, AIM_X = Flight.AIM_X, TAN_PATH = Flight.TAN_PATH, CLOUD_TOP = Flight.CLOUD_TOP, CLOUD_BASE = Flight.CLOUD_BASE;
  var FULL_SCALE_LIMIT = Flight.FULL_SCALE_LIMIT, MARKER_X = Flight.MARKER_X, MARKER_HALF = Flight.MARKER_HALF;
  var DT = Flight.DT, RAD = Flight.RAD, clamp = Flight.clamp;

  // ---- Tunable numbers for the picture and the hints -------------------------
  var RUNWAY_LEN = 5000;       // ft
  var RUNWAY_HALF = 75;        // half the runway width, ft
  var CLOUD_ROLL_IN = [12, 27]; // seconds: clouds start to arrive, fully closed in
  var WARN_AT = 0.5;           // needle deflection (1 = full scale) that shows a hint
  var TURN_TIME = 0.9;         // seconds to turn a phone sideways in your hands before the flight begins
  var FIELD_ELEV = 700;        // ft, shown on the altimeter
  var RUNWAY_HDG = 270;        // degrees
  var STORE = 'aon-fly-the-ils-scores', STORE_ME = 'aon-fly-the-ils-initials', STORE_PREF = 'aon-fly-the-ils-settings';

  var W = 480, H = 300, VIEW = 184, HZ = 74, FOCAL = 560;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(id) { return document.getElementById(id); }

  // Middle marker keying: alternating dash and dot. Returns true while the lamp is lit.
  var MARK = [[0, 0.38], [0.5, 0.62]], MARK_LEN = 0.74;
  function markerLit(s) {
    if (Math.abs(s.x - MARKER_X) >= MARKER_HALF) return false;
    var t = ((s.x - MARKER_X + MARKER_HALF) / SPEED) % MARK_LEN;
    return t < MARK[0][1] || (t > MARK[1][0] && t < MARK[1][1]);
  }

  // Hands-off pilot for the title screen
  function autopilot(s) {
    var close = clamp((AIM_X - s.x) / 12000, 0.12, 1);
    var want = clamp(-s.y * 0.035 / Math.sqrt(close) - s.wind * 0.3, -9, 9), e = want - s.hdg - s.bank * 0.12;
    var dh = (AIM_X - s.x) * TAN_PATH - s.h;
    return { l: e < -0.8, r: e > 0.8, u: dh > 6, d: dh < -6 };
  }

  // ---- Pixels: palette, noise, sprites ----------------------------------------
  var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(function (v) { return (v + 0.5) / 16; });
  function rgb(r, g, b) { // rounded to 5 bits per channel
    function q(v) { v = clamp(Math.round(v), 0, 255) & 0xf8; return v | v >> 5; }
    return (0xff000000 | q(b) << 16 | q(g) << 8 | q(r)) >>> 0;
  }
  function hex(h) { var n = parseInt(h, 16); return rgb(n >> 16, n >> 8 & 255, n & 255); }
  function mix(c, d, t) {
    return rgb((c & 255) * (1 - t) + (d & 255) * t, (c >> 8 & 255) * (1 - t) + (d >> 8 & 255) * t, (c >> 16 & 255) * (1 - t) + (d >> 16 & 255) * t);
  }

  var GROUND = ['3f8a3a', '4f9d3f', '5fab3c', '74b34a', 'd9b64e', 'c9a040', '8f6b42', '7d5c38', // crops: 4 greens, 2 wheat, 2 soil
    '67b84f', '5cab47',   // 8, 9 mowed grass
    'c9b58a',             // 10 gravel road
    '5b5f6b', '666a76',   // 11, 12 asphalt
    'f4f4ea',             // 13 paint
    '2f6b34',             // 14 hedge
    '8b8f98'].map(hex);   // 15 runway seen from far away
  var HAZE = hex('b9d8ec'), GLOOM = hex('a9b3bf'), LV = 8;
  var TAB_SUN = new Uint32Array(GROUND.length * LV), TAB_GLOOM = new Uint32Array(GROUND.length * LV);
  GROUND.forEach(function (c, i) {
    for (var l = 0; l < LV; l++) {
      TAB_SUN[i * LV + l] = mix(c, HAZE, l / LV);
      TAB_GLOOM[i * LV + l] = mix(mix(c, hex('4d5a66'), 0.35), GLOOM, l / (LV - 1));
    }
  });
  var SKY = ['bfe0f2', '9fd0f0', '7fbdec', '62a8e6', '4a92dc', '3a7fce'].map(hex);
  var CLOUD = ['ffffff', 'eef3f8', 'd5e0ec', 'b4c4d8'].map(hex);
  var MURK = ['dfe5ea', 'd3dae1', 'c6ced7', 'b8c2cc'].map(hex);

  var N = 256, NOISE = (function () {
    var out = new Float32Array(N * N), lo = 9, hi = -9;
    [[8, 1], [16, 0.55], [32, 0.3], [64, 0.15]].forEach(function (o) {
      var n = o[0], g = [], i, x, y;
      for (i = 0; i < n * n; i++) g.push(Math.random());
      for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
        var fx = x * n / N, fy = y * n / N, ix = fx | 0, iy = fy | 0, a = fx - ix, b = fy - iy;
        a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b);
        var jx = (ix + 1) % n, jy = (iy + 1) % n;
        out[y * N + x] += o[1] * ((g[iy * n + ix] * (1 - a) + g[iy * n + jx] * a) * (1 - b) + (g[jy * n + ix] * (1 - a) + g[jy * n + jx] * a) * b);
      }
    });
    out.forEach(function (v) { lo = Math.min(lo, v); hi = Math.max(hi, v); });
    return out.map(function (v) { return (v - lo) / (hi - lo); });
  })();
  function noise(x, y) { return NOISE[(Math.floor(y) & 255) * N + (Math.floor(x) & 255)]; }

  // Fair weather clouds around the horizon: 0 = sky, 1..3 = shade
  var PUFF_W = 1024, PUFF_H = 70, PUFFS = new Uint8Array(PUFF_W * PUFF_H);
  (function () {
    for (var c = 0; c < 15; c++) {
      var cx = c * 68 + Math.random() * 40, base = 14 + Math.random() * 38, big = 0.5 + Math.random() * 0.7;
      for (var b = 0; b < 7; b++) {
        var bx = cx + (b - 3) * 7 * big, r = (9 - Math.abs(b - 3) * 1.7 + Math.random() * 3) * big;
        for (var y = 0; y < r * 1.2; y++) for (var x = -r; x <= r; x++) {
          var yy = Math.round(base + y);
          if (yy >= PUFF_H || x * x + y * y * 0.8 > r * r) continue;
          var i = yy * PUFF_W + (Math.round(bx + x) & (PUFF_W - 1));
          PUFFS[i] = Math.max(PUFFS[i], y < 2 * big + 1 ? 1 : (y / r + x / r * -0.4 > 0.45 ? 3 : 2));
        }
      }
    }
  })();

  function sprite(w, h, feet, fn) {
    var d = new Uint32Array(w * h);
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) { var c = fn(x, y); if (c) d[y * w + x] = hex(c); }
    return { w: w, h: h, feet: feet, d: d };
  }
  var SPR = {
    tree: sprite(14, 16, 44, function (x, y) {
      if (y > 12) return x > 5 && x < 8 ? '5b4028' : 0;
      var dx = x - 6.5, dy = y - 6.3, r = dx * dx + dy * dy + ((x * 7 + y * 5) % 4) * 2;
      return r > 46 ? 0 : dx + dy < -4 ? '6fb34a' : dx + dy < 3 ? '3f8a3a' : '2a6432';
    }),
    barn: sprite(26, 20, 70, function (x, y) {
      var top = Math.abs(x - 12.5) * 0.65;
      if (y < top) return 0;
      if (y < top + 2.5) return 'd8dce2';
      if (x < 1 || x > 24) return 0;
      if (y > 10 && x > 7 && x < 17) return x === 8 || x === 16 || y === 11 || x - 8 === y - 11 || 16 - x === y - 11 ? 'f4f4ea' : '8a2420'; // door
      return x % 4 ? 'b5332b' : '9a2a24';
    }),
    silo: sprite(9, 24, 26, function (x, y) {
      if (y < 4) return Math.abs(x - 4) <= y + 0.5 ? 'c3cbd6' : 0;
      return y % 5 === 0 ? '9aa5b4' : x < 3 ? 'e6ebf0' : x < 6 ? 'c3cbd6' : '94a0b0';
    }),
    house: sprite(16, 12, 42, function (x, y) {
      var top = Math.abs(x - 7.5) * 0.7;
      if (y < top) return 0;
      if (y < top + 2) return '5a5f6e';
      if (x < 1 || x > 14) return 0;
      return (x === 4 || x === 11) && y > 6 && y < 10 ? '4a6f96' : 'f4f4ea';
    }),
    tower: sprite(18, 36, 50, function (x, y) {
      var dx = x - 8.5, dy = (y - 8) * 1.15;
      if (y < 17 && dx * dx + dy * dy < 76) return y > 6 && y < 10 ? '1F3264' : dx < -2 ? 'f7f9fc' : dx < 4 ? 'd5dbe3' : 'a9b5c4';
      return y > 14 && (x === 3 || x === 14 || x === 8 || x === 9 || (y === 24 && x > 3 && x < 14)) ? 'a9b5c4' : 0;
    }),
    hangar: sprite(30, 13, 110, function (x, y) {
      var dx = (x - 14.5) / 15;
      if (y < 7 - 7 * Math.sqrt(1 - dx * dx * 0.95)) return 0;
      return y > 5 && x > 4 && x < 25 ? (x % 5 === 4 ? '56657a' : '71829a') : y < 3 ? 'dbe3ec' : 'b3c0d0';
    })
  };
  SPR.balloon = sprite(18, 26, 95, function (x, y) {
    var dx = x - 8.5, dy = y - 8.5;
    if (y > 21) return x > 6 && x < 11 ? '8f5a2c' : 0;
    if (y > 17) return x === 6 || x === 11 ? '6b5a48' : 0;
    if (y > 8 ? Math.abs(dx) > 8.8 - (y - 8) * 0.62 : dx * dx + dy * dy > 76) return 0;
    return ['e23b2e', 'ffd447', '2f7fd6', 'ffd447', 'e23b2e', 'fff6d8'][((dx * (y > 8 ? 1 + (y - 8) * 0.09 : 1) + 12) / 3.2 | 0) % 6];
  });
  SPR.corn = sprite(13, 24, 6, function (x, y) {
    var dx = x - 6;
    if (y < 5) return (dx === 0 || (y < 3 && Math.abs(dx) === 2 - y % 2)) ? 'e8c65a' : 0; // tassel
    if (dx === 0 || dx === 1) return '4f8f35';
    if (y > 10 && y < 16 && dx > 1 && dx < 4) return x % 2 ? 'ffd447' : 'e8b93a'; // ear
    var leaf = (y + (dx < 0 ? 0 : 4)) % 8, d = Math.abs(dx);
    return leaf === (d < 4 ? 5 - d : d - 3) || leaf === (d < 4 ? 6 - d : d - 2) ? (dx < 0 ? '5fab3c' : '3f8a3a') : 0;
  });
  function sock(dir) {
    return sprite(16, 16, 22, function (x, y) {
      var a = dir > 0 ? x : 15 - x;
      if (a === 3) return 'd5dbe3';
      return a > 3 && a < 15 && Math.abs(y - 3 - (a - 3) * 0.12) < 2.8 - (a - 3) * 0.12 ? ((a / 3 | 0) % 2 ? 'ff7a1a' : 'fff6d8') : 0;
    });
  }
  var SOCK_L = sock(-1), SOCK_R = sock(1);
  var THINGS = [];
  (function () {
    function add(k, x, y, z) { THINGS.push({ k: k, s: SPR[k], x: x, y: y, z: z || 0 }); }
    var i, j;
    for (i = 0; i < 42; i++) {
      var side = i % 2 ? 1 : -1, tx = -11000 + i * 470 + Math.random() * 300, ty = side * (520 + Math.random() * Math.random() * 3800);
      for (j = 0; j < 3 + (i % 4); j++) add('tree', tx + Math.random() * 260, ty + j * 38 * side);
    }
    [[-8300, 900], [-5600, -1150], [-2900, 1050], [-700, -1500], [3500, -1300], [8200, 1500]].forEach(function (f) {
      add('barn', f[0], f[1]); add('silo', f[0] + 20, f[1] + 60); add('silo', f[0] + 30, f[1] + 92); add('house', f[0] + 200, f[1] - 110);
    });
    for (i = 0; i < 5; i++) add('hangar', 1300 + i * 230, 560);
    add('tower', 9500, -2300); add('balloon', -5900, -1500, 560);
    for (i = 0; i < 16; i++) add(i % 3 ? 'house' : 'tree', 9300 + Math.random() * 900, -3100 + i * 120);
  })();

  // 3 x 5 lettering for the gauges
  var FONT = { 0: '75557', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 5: '74717', 6: '74757', 7: '71111', 8: '75757', 9: '75717',
    '.': '00002', '-': '00700', U: '55557', Y: '55222', A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', G: '34553', I: '72227', K: '55655', L: '44447', M: '57755', N: '65555', O: '25552', P: '65644', R: '65655', S: '34216', T: '72222', V: '55552', W: '55775', F: '74644' };

  // ---- Screen ---------------------------------------------------------------
  var canvas = $('screen'), ctx = canvas.getContext('2d');
  var low = document.createElement('canvas'); low.width = W; low.height = H;
  var lctx = low.getContext('2d'), image = lctx.createImageData(W, H), fb = new Uint32Array(image.data.buffer);

  function dot(x, y, c) { x |= 0; y |= 0; if (x >= 0 && x < W && y >= 0 && y < H) fb[y * W + x] = c; }
  function box(x, y, w, h, c) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) dot(x + i, y + j, c); }
  function disc(cx, cy, r, c) {
    for (var y = -r; y <= r; y++) for (var x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) dot(cx + x, cy + y, c);
  }
  function line(x0, y0, x1, y1, c, thick) {
    var n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
    for (var i = 0; i <= n; i++) {
      var x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n);
      for (var k = 0; k < (thick || 1); k++) { var o = k - ((thick || 1) >> 1); if (steep) dot(x + o, y, c); else dot(x, y + o, c); }
    }
  }
  function text(str, cx, cy, c, size) {
    str = String(str); size = size || 1;
    var x0 = Math.round(cx - (str.length * 4 - 1) * size / 2), y0 = Math.round(cy - 2.5 * size);
    for (var i = 0; i < str.length; i++) {
      var g = FONT[str[i]]; if (!g) continue;
      for (var r = 0; r < 5; r++) for (var b = 0; b < 3; b++) if (+g[r] & (4 >> b)) box(x0 + (i * 4 + b) * size, y0 + r * size, size, size, c);
    }
  }
  function polar(cx, cy, r, deg) { return [cx + r * Math.sin(deg * RAD), cy - r * Math.cos(deg * RAD)]; }

  // Camera for this frame
  var cam = {};
  function aim(s) {
    var roll = -s.bank * RAD, th = s.pitch * 0.9 * RAD, psi = s.hdg * RAD;
    cam.c = Math.cos(roll); cam.s = Math.sin(roll);
    cam.ct = Math.cos(th); cam.st = Math.sin(th);
    cam.cp = Math.cos(psi); cam.sp = Math.sin(psi); cam.psi = psi;
    cam.x = s.x; cam.y = s.y; cam.h = s.h + 6;
  }
  function project(X, Y, Z) {
    var dx = X - cam.x, dy = Y - cam.y, al = dx * cam.cp + dy * cam.sp, sd = -dx * cam.sp + dy * cam.cp, up = Z - cam.h;
    var f = al * cam.ct + up * cam.st, w = -al * cam.st + up * cam.ct;
    if (f < 8) return null;
    var u = FOCAL * sd / f, v = -FOCAL * w / f;
    return { x: 240 + u * cam.c - v * cam.s, y: HZ + u * cam.s + v * cam.c, k: FOCAL / f, d: f };
  }

  // foot = feet per pixel sideways, deep = feet per pixel along the view
  function groundAt(X, Y, foot, deep) {
    var a = Y < 0 ? -Y : Y;
    if (a < 700 && X > -900 && X < 5700) {
      if (a < RUNWAY_HALF && X > 0 && X < RUNWAY_LEN) {
        if (foot > 7) return a > 55 ? 13 : 15;
        if (a > 70) return 13;
        if (X < 170) return X > 20 && a > 6 && ((a - 6) / 5.8 & 1) === 0 ? 13 : 11;
        if (X > 230 && X < 300) { // runway number
          var row = 4 - ((X - 230) / 14 | 0), col = (Y + 28) / 8 | 0;
          if (Y > -28 && Y < 28 && col !== 3) {
            var g = col < 3 ? FONT[2] : FONT[7], b = col < 3 ? col : col - 4;
            if (+g[row] & (4 >> b)) return 13;
          }
          return 11;
        }
        if (X > AIM_X && X < AIM_X + 150 && a > 34 && a < 62) return 13;
        if (X > 500 && X < 575 && a > 34 && a < 62 && ((a - 34) / 5 & 1) === 0) return 13;
        if (a < 2.5 && X > 320 && X % 200 < 120) return 13;
        return a < 40 && X > 600 && X < 2600 ? 11 : 12;
      }
      if (Y > 330 && Y < 380 && X > 0 && X < RUNWAY_LEN) return foot < 4 && Y > 353 && Y < 357 ? 4 : 12;
      if (Y >= 75 && Y <= 330 && ((X > 0 && X < 60) || (X > 2400 && X < 2460) || (X > 4940 && X < 5000))) return 12;
      if (Y >= 380 && Y < 640 && X > 1150 && X < 2500) return 11;
      return ((X + 60000) / 90 & 1) ? 8 : 9;
    }
    var sx = X + 66000, sy = Y + 66400, mx = sx % 2640, my = sy % 2640;
    if ((deep < 500 && mx < 34 + deep) || my < 34 + foot) return 10;
    var cx = sx / 1320 | 0, cy = sy / 660 | 0, hash = (cx * 73856093 ^ cy * 19349663) >>> 3;
    var px = sx % 1320, py = sy % 660;
    if (hash % 3 && ((deep < 60 && px < 26) || (foot < 30 && py < 20 + foot))) return 14;
    var kind = hash % 9, base = kind < 5 ? (hash >> 4) % 3 : kind < 7 ? 4 : kind < 8 ? 6 : 2;
    var rows = hash & 64 ? px : py, size = hash & 64 ? deep : foot;
    return (size < 11 && (rows / 22 & 1)) || (size >= 11 && size < 80 && (rows / 132 & 1)) ? base + 1 : base;
  }

  function cover(s) { return clamp((s.t - CLOUD_ROLL_IN[0]) / (CLOUD_ROLL_IN[1] - CLOUD_ROLL_IN[0]), 0, 1); }

  function weather(s) { // cloud cover 0..1, under the layer or not, and how much fog is on the windscreen
    var cov = cover(s), fog = 0;
    if (cov > 0) {
      if (s.h > CLOUD_TOP) fog = clamp((CLOUD_TOP + 35 - s.h) / 35, 0, 1) * cov;
      else if (s.h > CLOUD_BASE + 15) fog = cov;
      else fog = clamp((s.h - CLOUD_BASE + 15) / 30, 0, 1) * cov;
    }
    return { cov: cov, below: s.h < (CLOUD_TOP + CLOUD_BASE) / 2 && cov >= 1, fog: fog };
  }

  function drawWorld(s, w) {
    var cov = w.cov, below = w.below, fog = w.fog, tab = below ? TAB_GLOOM : TAB_SUN, x, y, i = 0;
    var ch = cam.h, hazeRange = below ? 1 / 7500 : 1 / 34000;
    if (fog < 1) {
      for (y = 0; y < VIEW; y++) for (x = 0; x < W; x++, i++) {
        var u = x - 240, v = y - HZ, u2 = u * cam.c + v * cam.s, v2 = -u * cam.s + v * cam.c;
        var fw = FOCAL * cam.ct + v2 * cam.st, up = FOCAL * cam.st - v2 * cam.ct, by = BAYER[(y & 3) << 2 | x & 3];
        if (up < -0.8) {
          var t = -ch / up, al = t * fw, sd = t * u2, foot = t;
          var id = groundAt(cam.x + al * cam.cp - sd * cam.sp, cam.y + al * cam.sp + sd * cam.cp, foot, al * foot / ch);
          var lv = al * hazeRange * LV + by; if (lv > LV - 1) lv = LV - 1;
          fb[i] = tab[id * LV + (lv | 0)];
        } else if (below) {
          if (up < 2.5) fb[i] = GLOOM;
          else {
            var tb = (CLOUD_BASE + 45 - ch) / up, ab = tb * fw, sb = tb * u2;
            var nb = ab > 9000 ? 0.5 : noise((cam.x + ab) / 22, (cam.y + sb) / 22);
            fb[i] = ab * hazeRange + by * 0.3 > 0.9 ? GLOOM : MURK[clamp(nb * 3 + by | 0, 0, 3)];
          }
        } else {
          var pan = Math.round(u2 + cam.psi * FOCAL) & (PUFF_W - 1), el = up | 0;
          if (up < 2.5 + ((pan * 7 & 15) > 9 ? 1 : 0)) fb[i] = mixTree;
          else {
            var pf = el < PUFF_H ? PUFFS[el * PUFF_W + pan] : 0;
            fb[i] = pf ? (pf === 3 ? CLOUD[0] : pf === 2 ? CLOUD[1] : CLOUD[2]) : SKY[clamp(up / 17 + by | 0, 0, 5)];
          }
        }
      }
      windsock.s = s.wind < 0 ? SOCK_L : SOCK_R;
      drawThings(below, s.props);
      drawLights(s, below);
      if (cov > 0 && s.h > CLOUD_TOP) drawDeck(cov);
    }
    if (fog > 0) drawMurk(s, fog);
    if (below && fog > 0 && s.h < CLOUD_BASE + 75) drawLights(s, true, 700 + (CLOUD_BASE + 75 - s.h) * 28); // lights glow through the murk
  }
  var mixTree = mix(hex('2f6b54'), HAZE, 0.58);

  var windsock = { k: 'sock', s: SOCK_R, x: 750, y: 190, z: 0 };
  THINGS.push(windsock);
  function drawThings(below, props) {
    var list = [];
    THINGS.concat(props.map(function (o) { return { s: SPR[o.k], x: o.x, y: o.y, z: o.z }; })).forEach(function (o) {
      var p = project(o.x, o.y, o.z);
      if (p && p.d < (below ? 5500 : 17000) && p.x > -200 && p.x < W + 200) list.push([p, o.s]);
    });
    list.sort(function (a, b) { return b[0].d - a[0].d; });
    list.forEach(function (e) {
      var p = e[0], s = e[1], w = s.feet * p.k, z = w / s.w, h = s.h * z;
      if (w < 1.5 || w > 400) return;
      var haze = below ? clamp(p.d / 7500, 0, 1) : clamp(p.d / 34000, 0, 1), hc = below ? GLOOM : HAZE, r = Math.ceil(h * 0.35);
      for (var y = Math.max(0, Math.floor(p.y - h)); y <= Math.min(VIEW - 1, p.y + r); y++) {
        for (var x = Math.max(0, Math.floor(p.x - w / 2 - r)); x <= Math.min(W - 1, p.x + w / 2 + r); x++) {
          var dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, a = (dx * cam.c + dy * cam.s) / z + s.w / 2, b = (-dx * cam.s + dy * cam.c) / z + s.h;
          if (a < 0 || b < 0 || a >= s.w || b >= s.h) continue;
          var c = s.d[(b | 0) * s.w + (a | 0)];
          if (c) fb[y * W + x] = haze > BAYER[(y & 3) << 2 | x & 3] ? hc : c;
        }
      }
    });
  }

  var WHITE = hex('ffffff'), RED = hex('f03a2e'), GREEN = hex('3fe06a'), AMBER = hex('ffc23c'), WARM = hex('fff3b8');
  function lamp(X, Y, Z, c, feet, reach) {
    var p = project(X, Y, Z);
    if (!p || p.y >= VIEW || p.y < 0 || p.d > reach) return;
    var n = clamp(Math.round(feet * p.k), 1, 5), x = Math.round(p.x - n / 2), y = Math.round(p.y - n / 2);
    if (reach < 1e6) { // seen through cloud: a dithered glow
      var r = n + 3, thin = p.d / reach;
      for (var j = -r; j <= r; j++) for (var i = -r; i <= r; i++) {
        var q = (i * i + j * j) / (r * r), xx = Math.round(p.x) + i, yy = Math.round(p.y) + j;
        if (q < 1 && yy < VIEW && BAYER[(yy & 3) << 2 | xx & 3] > 0.35 + q * 0.6 + thin * 0.4) dot(xx, yy, c);
      }
      if (thin > 0.75) return;
    }
    box(x, y, n, n, c);
  }
  // reach = how far the lights can be seen, ft
  function drawLights(s, below, reach) {
    var X, k, size = below ? 5 : 3;
    reach = reach || 1e9;
    if (below) {
      for (X = 0; X <= RUNWAY_LEN; X += 200) { lamp(X, -80, 2, WARM, size, reach); lamp(X, 80, 2, WARM, size, reach); }
      for (k = -70; k <= 70; k += 20) lamp(-6, k, 2, GREEN, size, reach);
    }
    // approach lights: steady bars, then a string of flashers farther out
    for (X = -200; X >= -1400; X -= below ? 200 : 400) for (k = -2; k <= 2; k++) if (below || !k) lamp(X, k * (X === -1000 ? 16 : 5), 3, WHITE, below ? 4 : 2, reach);
    if (!calm) { var n = Math.floor(s.t * 14) % 8; if (n < 5) lamp(-2400 + n * 200, 0, 5, WHITE, below ? 12 : 30, reach); }
    var ang = Math.atan2(s.h, AIM_X - s.x) / RAD; // four path lights beside the runway, white when above their angle
    if (s.x < AIM_X) [2.5, 2.83, 3.17, 3.5].forEach(function (a, i) { lamp(AIM_X, -230 + i * 34, 4, ang > a ? WHITE : RED, below ? 9 : 14, reach); });
  }

  // Top of the cloud layer, seen from above. It arrives from the far right and closes over the field.
  function deckHere(X, Y, cov) { return clamp(cov * 2.3 - clamp(0.75 - Y / 9000 - (X + 3000) / 40000, 0, 1.25), 0, 1); }

  // Billows: lumpy mounds, stored as brightness 0..1 (-1 = empty)
  var BILLOWS = [0, 1, 2, 3].map(function () {
    var w = 192, h = 84, d = new Float32Array(w * h).fill(-1), top = new Float32Array(w * h).fill(-1), i;
    for (i = 0; i < 26; i++) {
      var bx = 10 + Math.random() * (w - 20), mid = 1 - Math.pow(Math.abs(bx - w / 2) / (w / 2), 1.7), r = Math.min(9 + mid * (13 + Math.random() * 13), bx, w - bx);
      var by = h - 4 - Math.random() * mid * (h - 14 - r);
      if (by - r < 1) by = r + 1;
      for (var y = Math.max(0, by - r | 0); y < Math.min(h, by + r); y++) for (var x = Math.max(0, bx - r | 0); x < Math.min(w, bx + r); x++) {
        var dx = (x + 0.5 - bx) / r, dy = (y + 0.5 - by) / r, q = dx * dx + dy * dy, z = by + r * Math.sqrt(1 - q); // lower balls sit in front
        if (q > 1 || z < top[y * w + x]) continue;
        top[y * w + x] = z;
        d[y * w + x] = clamp(0.66 - dx * 0.26 - dy * 0.42 - 0.2 * (y / h), 0, 1);
      }
    }
    return { w: w, h: h, d: d };
  });
  var MOUNDS = [];
  for (var gx = 9000; gx > -12500; gx -= 430) for (var gy = -5200; gy < 5200; gy += 520) {
    MOUNDS.push({ x: gx + Math.random() * 380, y: gy + Math.random() * 480, n: Math.random() * 4 | 0, feet: 330 + Math.random() * 420 });
  }
  MOUNDS.sort(function (a, b) { return b.x - a.x; });

  function drawDeck(cov) {
    var gap = cam.h - CLOUD_TOP + 22, i = 0, y, x;
    for (y = 0; y < VIEW; y++) for (x = 0; x < W; x++, i++) {
      var u = x - 240, v = y - HZ, u2 = u * cam.c + v * cam.s, v2 = -u * cam.s + v * cam.c;
      var up = FOCAL * cam.st - v2 * cam.ct;
      if (up > -0.8) continue;
      var t = -gap / up, al = t * (FOCAL * cam.ct + v2 * cam.st), sd = t * u2;
      var X = cam.x + al * cam.cp - sd * cam.sp, Y = cam.y + al * cam.sp + sd * cam.cp, here = deckHere(X, Y, cov);
      if (here <= 0) continue;
      var n = noise(X / 26, Y / 26) * 0.7 + noise(X / 7 + 90, Y / 7) * 0.3, by = BAYER[(y & 3) << 2 | x & 3];
      if (n < 1.02 - here * 1.1) continue;
      fb[i] = CLOUD[clamp(3.5 - n * 2.8 - clamp(al / 14000, 0, 1) + by * 0.9 | 0, 0, 3)];
    }
    MOUNDS.forEach(function (m) {
      var here = deckHere(m.x, m.y, cov); if (here < 0.35) return;
      var p = project(m.x, m.y, CLOUD_TOP - 40);
      if (!p || p.d < 480 || p.d > 15000) return;
      var b = BILLOWS[m.n], w = m.feet * p.k * clamp((here - 0.35) * 2.2, 0, 1), z = w / b.w, h = b.h * z * 0.55, zy = z * 0.55;
      if (w < 3 || p.x < -w || p.x > W + w) return;
      var r = Math.ceil(w * 0.18), pale = clamp(p.d / 15000, 0, 0.8), solid = (p.d - 480) / 620; // near ones melt away
      var x0 = Math.max(7, Math.floor(p.x - w / 2)), x1 = Math.min(W - 8, p.x + w / 2), da = cam.c / z, dc = -cam.s / zy;
      for (var yy = Math.max(16, Math.floor(p.y - h - r)), y1 = Math.min(VIEW - 1, p.y + r); yy <= y1; yy++) {
        var dx = x0 + 0.5 - p.x, dy = yy + 0.5 - p.y, a = (dx * cam.c + dy * cam.s) / z + b.w / 2, c = (-dx * cam.s + dy * cam.c) / zy + b.h, br = (yy & 3) << 2;
        for (var xx = x0, at = yy * W + x0; xx <= x1; xx++, at++, a += da, c += dc) {
          if (a < 0 || c < 0 || a >= b.w || c >= b.h) continue;
          var l = b.d[(c | 0) * b.w + (a | 0)], bay = BAYER[br | xx & 3];
          if (l < 0 || bay > solid) continue;
          l += (0.78 - l) * pale;
          var k = (1 - l) * 4.6 + bay * 0.9 - 0.6 | 0;
          fb[at] = CLOUD[k < 0 ? 0 : k > 3 ? 3 : k];
        }
      }
    });
  }

  // Inside the cloud: streaming murk, dithered in and out
  function drawMurk(s, fog) {
    var i = 0, t = calm ? 0 : s.t * 0.55, a = t % 1, b = (t + 0.5) % 1, za = 1.6 - a, zb = 1.6 - b, wa = 1 - Math.abs(a * 2 - 1), wb = 1 - wa;
    var oa = Math.floor(t) * 57, ob = Math.floor(t + 0.5) * 91, dark = clamp((CLOUD_TOP - s.h) / (CLOUD_TOP - CLOUD_BASE), 0, 1) * 1.3;
    for (var y = 0; y < VIEW; y++) for (var x = 0; x < W; x++, i++) {
      var by = BAYER[(y & 3) << 2 | x & 3];
      if (fog < 1 && by > fog) continue;
      var u = x - 240, v = y - 95, u2 = (u * cam.c + v * cam.s) * 0.34, v2 = (-u * cam.s + v * cam.c) * 0.34;
      var n = noise(u2 * za + 128 + oa, v2 * za + 60) * wa + noise(u2 * zb + 40 + ob, v2 * zb + 200) * wb;
      fb[i] = MURK[clamp((0.75 - n) * 3.4 + dark + by * 0.8 | 0, 0, 3)];
    }
  }

  // ---- Instrument panel -----------------------------------------------------
  var G = { spd: [46, 244, 38], att: [132, 244, 38], cdi: [240, 238, 55], alt: [348, 244, 38], hdg: [434, 244, 38] };
  var INK = hex('0c0f16'), FACE = hex('151a24'), DIM = hex('8894a8'), RIM = hex('4b5466'), RIM2 = hex('8b96a8'), PANEL = hex('c8b48c'), PANEL2 = hex('bda880'), PANEL3 = hex('a08c66');
  var panel = null;

  function shieldTop(x) { var d = Math.abs(x - 240) / 240; return Math.round(168 + 15 * d * d); }

  function buildPanel() {
    var keep = fb; fb = new Uint32Array(W * H);
    var x, y, k, p, q, g;
    // nose of the airplane
    for (x = 120; x < 360; x++) {
      var d = (x - 240) / 120, top = Math.round(170 - 20 * Math.sqrt(1 - d * d));
      for (y = top; y < 185; y++) dot(x, y, y < top + 2 ? WHITE : Math.abs(x - 240) < 9 ? hex('1F3264') : Math.abs(x - 240) < 13 ? hex('ffd447') : d < -0.3 ? hex('f4f4ea') : d < 0.4 ? hex('dfe3e8') : hex('b9c1cc'));
    }
    for (x = 0; x < W; x++) {
      var t0 = shieldTop(x);
      for (y = t0; y < H; y++) {
        dot(x, y, y < t0 + 1 ? hex('5a5148') : y < t0 + 9 ? ((x * 5 + y * 3) % 7 ? hex('2c2826') : hex('38322e')) : y < t0 + 11 ? hex('6c5c42') : (x * 13 + y * 29 + (x * y >> 3)) % 11 ? PANEL : PANEL2);
      }
    }
    box(0, H - 3, W, 3, PANEL3);
    // window frame
    for (y = 0; y < 190; y++) for (x = 0; x < W; x++) {
      if (y >= shieldTop(x)) continue;
      var ex = Math.min(x, W - 1 - x), in1 = Math.min(ex - 7, y - 16); // how far inside the frame, px
      if (ex < 37 && y < 46) in1 = 30 - Math.sqrt((37 - ex) * (37 - ex) + (46 - y) * (46 - y));
      if (in1 < 0) dot(x, y, in1 >= -1 ? hex('6c5c42') : (x * 5 + y * 3) % 7 ? hex('2c2826') : hex('342f2b'));
    }
    // marker lamps and the navigation radio
    [['O', 116], ['M', 132], ['I', 148]].forEach(function (m) { disc(m[1], 192, 6, RIM); disc(m[1], 192, 5, INK); });
    box(326, 185, 44, 14, RIM); box(327, 186, 42, 12, INK); text('110.30', 348, 192, AMBER);
    for (var name in G) {
      g = G[name];
      disc(g[0] + 1, g[1] + 2, g[2] + 5, PANEL3); disc(g[0], g[1], g[2] + 4, RIM); disc(g[0], g[1], g[2] + 2, RIM2); disc(g[0], g[1], g[2] + 1, INK); disc(g[0], g[1], g[2], FACE);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        var o = Math.round((g[2] + 4) * 0.83); x = g[0] + c[0] * o; y = g[1] + c[1] * o; disc(x, y, 2, PANEL3); dot(x, y, INK); dot(x - 1, y - 1, WHITE);
      });
    }
    // airspeed: 40 to 160 knots over 300 degrees
    g = G.spd;
    function arc(a, b, r, c, w) { for (var s = a; s <= b; s += 0.4) for (var j = 0; j < w; j++) { p = polar(g[0], g[1], r - j, spdDeg(s)); dot(Math.round(p[0]), Math.round(p[1]), c); } }
    arc(47, 107, 36, hex('3fbf5a'), 2); arc(107, 141, 36, AMBER, 2); arc(41, 85, 33, WHITE, 1); arc(140, 142, 36, RED, 5);
    for (k = 40; k <= 160; k += 10) { p = polar(g[0], g[1], 36, spdDeg(k)); q = polar(g[0], g[1], k % 20 ? 33 : 30, spdDeg(k)); line(p[0], p[1], q[0], q[1], WHITE); if (k % 20 === 0) { p = polar(g[0], g[1], 24, spdDeg(k)); text(k, p[0], p[1], WHITE); } }
    text('KNOTS', g[0], g[1] + 12, DIM);
    // altimeter
    g = G.alt;
    for (k = 0; k < 50; k++) { p = polar(g[0], g[1], 36, k * 7.2); q = polar(g[0], g[1], k % 5 ? 34 : 31, k * 7.2); line(p[0], p[1], q[0], q[1], k % 5 ? DIM : WHITE); }
    for (k = 0; k < 10; k++) { p = polar(g[0], g[1], 26, k * 36); text(k, p[0], p[1], WHITE); }
    text('ALT', g[0], g[1] - 11, DIM); text('FEET', g[0], g[1] + 12, DIM);
    // course and glide path indicator
    g = G.cdi;
    for (k = 0; k < 72; k++) { p = polar(g[0], g[1], 53, k * 5); q = polar(g[0], g[1], k % 2 ? 51 : 49, k * 5); line(p[0], p[1], q[0], q[1], k % 6 ? DIM : WHITE); }
    ['27', '30', '33', 'N', '3', '6', '9', '12', '15', 'S', '21', '24'].forEach(function (s, i) { p = polar(g[0], g[1], 44, i * 30); text(s, Math.round(p[0]), Math.round(p[1]), i ? DIM : AMBER); });
    for (k = -3; k <= 3; k++) box(g[0] - Math.abs(k), g[1] - 55 + (3 - Math.abs(k)) - 3, Math.abs(k) * 2 + 1, 1, AMBER);
    disc(g[0], g[1], 38, INK);
    for (k = 1; k <= 5; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { disc(g[0] + d[0] * k * 7, g[1] + d[1] * k * 7, 1, DIM); });
    for (k = -5; k <= 5; k++) for (y = -5; y <= 5; y++) { var r2 = k * k + y * y; if (r2 >= 18 && r2 <= 30) dot(g[0] + k, g[1] + y, WHITE); }
    panel = fb; fb = keep;
  }
  function spdDeg(k) { return (k - 40) * 2.5 + 30; }
  function airspeed(s) { return clamp(s.speed / 1.688 - s.climb * 1.2 * (s.stage === 'rollout' ? 0 : 1) + (s.stage === 'lost' ? s.end * 28 : 0), 40, 160); } // knots

  function drawPanel(s) {
    var i, x, y, g, p, q, k;
    for (i = 0; i < W * H; i++) if (panel[i]) fb[i] = panel[i];

    // marker lamps
    [['O', 116, '1d3a6e', '6db4ff'], ['M', 132, '6b4710', 'ffb52e'], ['I', 148, '4a4f58', 'ffffff']].forEach(function (m) {
      var lit = m[0] === 'M' && markerLit(s);
      disc(m[1], 192, 4, hex(m[lit ? 3 : 2])); text(m[0], m[1], 192, lit ? INK : DIM);
    });

    // airspeed
    g = G.spd;
    p = polar(g[0], g[1], 30, spdDeg(airspeed(s)));
    line(g[0], g[1], p[0], p[1], WHITE, 2); disc(g[0], g[1], 3, RIM);

    // attitude
    g = G.att;
    var a = -s.bank * RAD, c = Math.cos(a), sn = Math.sin(a), pit = clamp(s.pitch, -8, 8) * 2.2;
    var BLUE = hex('3f8fdc'), BROWN = hex('8a5a30');
    for (y = -36; y <= 36; y++) for (x = -36; x <= 36; x++) {
      if (x * x + y * y > 36 * 36) continue;
      var u = x * c + y * sn, v = -x * sn + y * c - pit, m = Math.abs(v);
      dot(g[0] + x, g[1] + y, m < 0.8 ? WHITE : (Math.abs(m - 10) < 0.6 && Math.abs(u) < 8) || (Math.abs(m - 20) < 0.6 && Math.abs(u) < 12) ? WHITE : v < 0 ? BLUE : BROWN);
    }
    [-60, -30, -20, -10, 0, 10, 20, 30, 60].forEach(function (b) { p = polar(g[0], g[1], 36, b - s.bank); q = polar(g[0], g[1], 32, b - s.bank); line(p[0], p[1], q[0], q[1], WHITE); });
    box(g[0] - 1, g[1] - 31, 3, 2, AMBER); dot(g[0], g[1] - 32, AMBER);
    box(g[0] - 18, g[1], 12, 2, AMBER); box(g[0] + 7, g[1], 12, 2, AMBER); box(g[0] - 1, g[1] - 1, 3, 3, AMBER);

    // course and glide path needles
    g = G.cdi;
    var flag = s.x > AIM_X - 60, nx = Math.round(s.loc * 35), ny = flag ? 0 : Math.round(-s.gs * 35);
    var hy = Math.round(Math.sqrt(38 * 38 - nx * nx)) - 1, hx = Math.round(Math.sqrt(38 * 38 - ny * ny)) - 1;
    box(g[0] + nx - 1, g[1] - hy, 3, hy * 2 + 1, WHITE);
    box(g[0] - hx, g[1] + ny - 1, hx * 2 + 1, 3, WHITE);
    if (flag) { box(g[0] + 13, g[1] - 19, 17, 11, WHITE); box(g[0] + 14, g[1] - 18, 15, 9, hex('c8202a')); text('GS', g[0] + 21.5, g[1] - 13, WHITE); }

    // altimeter
    g = G.alt;
    var ft = s.h + FIELD_ELEV;
    p = polar(g[0], g[1], 17, ft / 10000 * 360); line(g[0], g[1], p[0], p[1], WHITE, 4);
    p = polar(g[0], g[1], 31, ft / 1000 * 360); line(g[0], g[1], p[0], p[1], WHITE, 2); disc(g[0], g[1], 3, RIM);

    // heading
    g = G.hdg;
    var hd = RUNWAY_HDG + s.hdg;
    for (k = 0; k < 72; k++) { p = polar(g[0], g[1], 36, k * 5 - hd); q = polar(g[0], g[1], k % 2 ? 34 : 31, k * 5 - hd); line(p[0], p[1], q[0], q[1], k % 2 ? DIM : WHITE); }
    ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach(function (t, i) { p = polar(g[0], g[1], 25, i * 30 - hd); text(t, Math.round(p[0]), Math.round(p[1]), WHITE); });
    line(g[0], g[1] - 37, g[0], g[1] - 30, AMBER, 1);
    line(g[0], g[1] - 13, g[0], g[1] + 11, AMBER, 2); line(g[0] - 11, g[1], g[0] + 11, g[1], AMBER, 2); line(g[0] - 5, g[1] + 10, g[0] + 5, g[1] + 10, AMBER, 1);
  }

  // Small course indicators for the instructions
  function miniGauge(id, loc, gs) {
    var keep = fb, c = $(id), n = 58, m = n / 2, x, y, k; fb = new Uint32Array(W * H);
    disc(m, m, 28, RIM); disc(m, m, 26, INK);
    for (k = 1; k <= 4; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { box(m + d[0] * k * 5, m + d[1] * k * 5, 1, 1, DIM); });
    for (k = -4; k <= 4; k++) for (y = -4; y <= 4; y++) { var r = k * k + y * y; if (r >= 10 && r <= 18) dot(m + k, m + y, WHITE); }
    var nx = loc * 20, ny = -gs * 20, hy = Math.round(Math.sqrt(625 - nx * nx)) - 1, hx = Math.round(Math.sqrt(625 - ny * ny)) - 1;
    var hot = hex('ffd447');
    box(m - hx, m + ny - 1, hx * 2 + 1, 2, gs ? hot : WHITE);
    box(m + nx - 1, m - hy, 2, hy * 2 + 1, loc ? hot : WHITE);
    if (loc) for (k = 0; k < 4; k++) box(m + 5 + k, m - 3 + k, 1, 7 - k * 2, hot); // arrow toward the needle
    if (gs) for (k = 0; k < 4; k++) box(m - 3 + k, m - 6 - k, 7 - k * 2, 1, hot);
    c.width = c.height = n;
    var im = new ImageData(n, n), out = new Uint32Array(im.data.buffer);
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) out[y * n + x] = fb[y * W + x];
    c.getContext('2d').putImageData(im, 0, 0);
    fb = keep;
  }

  // Crash: cracked glass and flying corn
  var RAYS = 13;
  function cracks(s) { // one list of points per crack, from the middle out
    var cx = 205, cy = 88, pts = [];
    for (var i = 0; i < RAYS; i++) {
      var ang = i / RAYS * 6.283 + Math.sin(i * 5 + s.ph[4]) * 0.17, ray = [[cx, cy]];
      for (var j = 1; j < 7; j++) {
        var len = j * j * 5 + j * 7 + (i * 13 + j * 7) % 9, bend = ang + Math.sin(i * 7 + j * 3 + s.ph[5]) * 0.05;
        ray.push([cx + Math.cos(bend) * len * 1.25, cy + Math.sin(bend) * len]);
      }
      pts.push(ray);
    }
    return pts;
  }
  function drawCrash(s) {
    var t = s.end, pts = cracks(s), i, j;
    if (t < 0.12 && !calm) { for (i = 0; i < W * VIEW; i++) fb[i] = WHITE; }
    function crack(p, q, c) { if (p[1] < 164 && q[1] < 164) line(p[0], p[1], q[0], q[1], c); }
    for (i = 0; i < RAYS; i++) for (j = 1; j < 7; j++) {
      crack([pts[i][j - 1][0] + 1, pts[i][j - 1][1] + 1], [pts[i][j][0] + 1, pts[i][j][1] + 1], INK);
      crack(pts[i][j - 1], pts[i][j], WHITE);
      if (j < 5 && (i * 5 + j * 3) % 7 < 5) crack(pts[i][j], pts[(i + 1) % RAYS][j], j < 3 ? WHITE : CLOUD[2]);
    }
    if (!calm) for (i = 0; i < 70; i++) {
      var vx = Math.sin(i * 12.9 + s.ph[4]) * 230, vy = -90 - (i * 37 % 170), px = 240 + vx * t, py = 175 + vy * t + 210 * t * t;
      if (py < VIEW) box(Math.round(px), Math.round(py), 2 + i % 3, 2 + i % 2, [GROUND[1], GROUND[4], GROUND[6], GROUND[0]][i % 4]);
    }
  }

  function farRunway() { // where to point it out
    var a = project(RUNWAY_LEN, 0, 0), b = project(-200, 0, 0);
    return a && b ? { x: (a.x + b.x) / 2, top: a.y - 6, bottom: b.y + 5, w: 15 } : null;
  }
  function pointOut(m) { // brackets around it
    var x = Math.round(m.x), t = Math.round(m.top), d = Math.round(m.bottom), w = m.w, c = hex('ffd447');
    [[-1, t, 1], [1, t, 1], [-1, d, -1], [1, d, -1]].forEach(function (k) {
      box(k[0] < 0 ? x - w : x + w - 5, k[1], 6, 1, c); box(x + k[0] * w, k[2] > 0 ? k[1] : k[1] - 4, 1, 5, c);
    });
  }

  function drawSmoke(s) { // tire smoke curling past the side windows at touchdown
    var t = s.end; if (t > 1.1) return;
    for (var i = 0; i < 26; i++) {
      var side = i % 2 ? 1 : -1, r = 3 + i % 5 + t * 10, x = 240 + side * (205 + i % 7 * 8 - t * 20), y = 178 - (i % 6) * 5 * t - 14 * t;
      for (var yy = -r | 0; yy <= r; yy++) for (var xx = -r | 0; xx <= r; xx++) {
        var X = Math.round(x + xx), Y = Math.round(y + yy);
        if (Y < VIEW && xx * xx + yy * yy < r * r && BAYER[(Y & 3) << 2 | X & 3] > 0.25 + t * 0.7) dot(X, Y, CLOUD[1 + i % 3]);
      }
    }
  }

  function shake(s) { // bumps, in screen units
    if (calm) return [0, 0];
    if (s.stage === 'crashed' && s.end < 0.7) return [Math.sin(s.end * 90) * 7 * (1 - s.end / 0.7), Math.cos(s.end * 71) * 7 * (1 - s.end / 0.7)];
    if (s.stage === 'rollout' && s.end < 0.35) return [0, Math.sin(s.end * 60) * 3];
    return [0, s.stage === 'cloud' && Math.sin(s.t * 23) * Math.sin(s.t * 2.1) > 0.8 ? 1 : 0];
  }

  function draw(s) {
    aim(s);
    var w = weather(s), o = shake(s), k = canvas.width / W, tag = $('tag');
    var mark = mode === 'play' && s.stage === 'clear' && s.t < 7 && (calm || s.t % 0.9 < 0.68) ? farRunway() : null;
    tag.hidden = !mark;
    if (mark) { tag.style.left = mark.x / W * 100 + '%'; tag.style.top = (mark.top - 2) / H * 100 + '%'; }
    if (fine) { if (fine.draw(ctx, s, w, mark, o)) return; look32 = null; setLook(false); } // the graphics card dropped out
    drawWorld(s, w);
    if (mark) pointOut(mark);
    if (s.stage === 'rollout') drawSmoke(s);
    if (s.stage === 'crashed') drawCrash(s);
    drawPanel(s);
    lctx.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (o[0] || o[1]) { ctx.fillStyle = '#0c0f16'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    ctx.drawImage(low, Math.round(o[0]) * k, Math.round(o[1]) * k, canvas.width, canvas.height);
  }

  // The finer look lives in look32.js. It needs WebGL; without it the game stays 16-bit.
  var look32 = null, fine = null;
  function setLook(on, force) {
    if (on && !look32 && window.FlyLook32) {
      look32 = FlyLook32({ W: W, H: H, VIEW: VIEW, HZ: HZ, FOCAL: FOCAL, CLOUD_TOP: CLOUD_TOP, CLOUD_BASE: CLOUD_BASE, AIM_X: AIM_X, RUNWAY_LEN: RUNWAY_LEN, RUNWAY_HDG: RUNWAY_HDG, FIELD_ELEV: FIELD_ELEV,
        G: G, cam: cam, noise: NOISE, things: THINGS, mounds: MOUNDS, calm: calm, force: force,
        clamp: clamp, project: project, deckHere: deckHere, markerLit: markerLit, airspeed: airspeed, spdDeg: spdDeg, cracks: cracks });
    }
    fine = on ? look32 : null;
    $('cabinet').classList.toggle('fine', !!fine);
    $('lookBtn').textContent = 'Graphics: ' + (fine ? '32-bit' : '16-bit');
    [['how1', 0.6, 0], ['how2', 0, 0.6], ['how3', 0, 0]].forEach(function (g) { if (fine) fine.mini($(g[0]), g[1], g[2]); else miniGauge(g[0], g[1], g[2]); });
    sizeCanvas();
  }

  function sizeCanvas() { // 16-bit: whole-number upscale, so every pixel stays square and even
    var wide = canvas.clientWidth || Math.min(innerWidth, innerHeight * W / H); // on a phone held sideways, a card takes its place
    var k = wide * (window.devicePixelRatio || 1) / W;
    k = fine ? clamp(k, 1, 4) : clamp(Math.ceil(k), 1, 6);
    var w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width === w && canvas.height === h) return;
    canvas.width = w; canvas.height = h;
    if (fine) { fine.sharpen(); newPace(); }
    draw(flight);
  }

  // If the finer look can't keep up, draw the view at lower resolution. If that isn't enough, go back to 16-bit.
  var pace;
  function newPace() { pace = { times: [], was: 0, steps: 0, skip: 30 }; } // the first frames are always uneven, so they don't count
  newPace();
  function watchPace(secs) {
    if (!fine || pace.steps < 0 || pace.skip-- > 0 || pace.times.push(secs) < 24) return;
    var mid = pace.times.sort(function (a, b) { return a - b; })[12], helped = !pace.steps || mid < pace.was * 0.87;
    pace.times = []; pace.was = mid;
    if (mid < 1 / 45) return;
    if (helped && fine.soften()) { pace.steps++; return; }
    if (mid > 1 / 24) setLook(false);
    else if (pace.steps === 1) fine.sharpen(); // resolution made no difference, so this screen simply runs at this rate
    pace.steps = -1;
  }

  // ---- Sound ----------------------------------------------------------------
  var snd = { on: true, ac: null, live: [] }, ENGINE = [58, 87.5, 116.6]; // engine tones, Hz
  function initSound() {
    if (snd.ac) { if (snd.ac.state === 'suspended') snd.ac.resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      var ac = snd.ac = new AC(), len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      snd.buf = buf;
      snd.master = ac.createGain(); snd.master.gain.value = snd.on ? 0.8 : 0; snd.master.connect(ac.destination);
      snd.engine = ac.createGain(); snd.engine.gain.value = 0;
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 480; lp.connect(snd.engine); snd.engine.connect(snd.master);
      snd.osc = ENGINE.map(function (f, j) { var o = ac.createOscillator(); o.type = j ? 'square' : 'sawtooth'; o.frequency.value = f; var g = ac.createGain(); g.gain.value = j ? 0.18 : 0.5; o.connect(g); g.connect(lp); o.start(); return o; });
      snd.wind = ac.createGain(); snd.wind.gain.value = 0;
      var n = ac.createBufferSource(), bp = ac.createBiquadFilter(); n.buffer = buf; n.loop = true; bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
      n.connect(bp); bp.connect(snd.wind); snd.wind.connect(snd.master); n.start();
    } catch (e) { snd.ac = null; }
  }
  function level(node, v, tc) { if (snd.ac) node.gain.setTargetAtTime(v, snd.ac.currentTime, tc || 0.3); }
  function track(n) { snd.live.push(n); n.onended = function () { snd.live = snd.live.filter(function (m) { return m !== n; }); }; }
  function silence() { snd.live.splice(0).forEach(function (n) { try { n.stop(); } catch (e) { /* already done */ } }); }
  function tone(freq, at, dur, vol, type) {
    if (!snd.ac) return;
    var o = snd.ac.createOscillator(), g = snd.ac.createGain(), t = snd.ac.currentTime + at;
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.setValueAtTime(vol, t + dur - 0.01); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g); g.connect(snd.master); o.start(t); o.stop(t + dur + 0.02); track(o);
    return o;
  }
  function burst(at, dur, f0, f1, vol, q, type) {
    if (!snd.ac) return;
    var n = snd.ac.createBufferSource(), b = snd.ac.createBiquadFilter(), g = snd.ac.createGain(), t = snd.ac.currentTime + at;
    n.buffer = snd.buf; b.type = type || 'bandpass'; b.Q.value = q || 1;
    b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    n.connect(b); b.connect(g); g.connect(snd.master); n.start(t, Math.random()); n.stop(t + dur); track(n);
  }
  function ident() { // station identifier in Morse, 1020 Hz
    var t = 0.6;
    ['..', '.-', '---', '-.'].forEach(function (c) {
      c.split('').forEach(function (e) { var d = e === '-' ? 0.27 : 0.09; tone(1020, t, d, 0.075); t += d + 0.09; });
      t += 0.2;
    });
  }
  function screech() { // two tires, one after the other: wobbling squeal plus rubber noise
    if (!snd.ac) return;
    var ac = snd.ac;
    [0, 0.17].forEach(function (at, i) {
      var t = ac.currentTime + at, band = ac.createBiquadFilter(), g = ac.createGain(), shake = ac.createBufferSource(), low = ac.createBiquadFilter(), depth = ac.createGain();
      band.type = 'bandpass'; band.frequency.value = 2300 - i * 250; band.Q.value = 1.4;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.012); g.gain.setValueAtTime(0.5, t + 0.16); g.gain.exponentialRampToValueAtTime(0.002, t + 0.52);
      shake.buffer = snd.buf; low.type = 'lowpass'; low.frequency.value = 70; depth.gain.value = 1500; // pitch jitter, Hz
      shake.connect(low); low.connect(depth); band.connect(g); g.connect(snd.master);
      [1, 1.047, 2.02].forEach(function (k, j) {
        var o = ac.createOscillator(), v = ac.createGain(), f = (1680 - i * 170) * k;
        o.type = 'sawtooth'; v.gain.value = j === 2 ? 0.25 : 0.5;
        o.frequency.setValueAtTime(f * 1.12, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.52);
        depth.connect(o.frequency); o.connect(v); v.connect(band); o.start(t); o.stop(t + 0.55); track(o);
      });
      shake.start(t, Math.random()); shake.stop(t + 0.55);
      burst(at, 0.4, 2600 - i * 250, 1300, 0.9, 3);
    });
    burst(0, 0.25, 160, 60, 1.2, 1, 'lowpass');
  }
  function marker() { // middle marker: 1300 Hz, alternating dash and dot
    var total = 2 * MARKER_HALF / SPEED;
    for (var t = 0; t < total; t += MARK_LEN) MARK.forEach(function (m) { if (t + m[1] < total) tone(1300, t + m[0], m[1] - m[0], 0.1); });
  }
  function whistle() { // going down
    if (!snd.ac) return;
    var o = tone(1150, 0, 1.65, 0.1, 'square'), t = snd.ac.currentTime;
    o.frequency.setValueAtTime(1150, t); o.frequency.exponentialRampToValueAtTime(230, t + 1.65);
  }
  function rev(k) { if (snd.ac) snd.osc.forEach(function (o, i) { o.frequency.setTargetAtTime(ENGINE[i] * k, snd.ac.currentTime, 0.25); }); }
  function boom() { burst(0, 1.3, 900, 60, 2.2, 0.7, 'lowpass'); burst(0.05, 0.5, 4200, 1800, 0.7, 1); [330, 262, 208, 156].forEach(function (f, i) { tone(f, 0.75 + i * 0.17, 0.15, 0.12, 'square'); }); }
  function fanfare() { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * 0.12, i === 3 ? 0.4 : 0.11, 0.14, 'square'); }); }

  // ---- High scores ----------------------------------------------------------
  // The ten best saved in this browser. The shared leaderboard, if there is one, is net (leaderboard.js).
  var net = window.FlyBoard, memory = [];
  function loadScores() {
    try {
      var v = JSON.parse(localStorage.getItem(STORE) || '[]');
      if (Array.isArray(v)) memory = v.filter(function (e) { return e && typeof e.who === 'string' && isFinite(e.pts); });
    } catch (e) { /* storage blocked: scores last until the page closes */ }
    return memory;
  }
  function qualifies(p) { var b = loadScores(); return p > 0 && (b.length < 10 || p > b[b.length - 1].pts); }
  function addScore(who, pts) {
    var b = loadScores().slice(), e = { who: who, pts: pts };
    b.push(e); b.sort(function (a, c) { return c.pts - a.pts; }); memory = b.slice(0, 10);
    try { localStorage.setItem(STORE, JSON.stringify(memory)); localStorage.setItem(STORE_ME, who); } catch (x) { /* see above */ }
    return e;
  }
  function comma(n) { return Number(n).toLocaleString('en-US'); }
  function shortDay(day) { // "Dec 22", or "Dec 2025" once the year is over
    var d = new Date(day + 'T00:00:00Z'), now = d.getUTCFullYear() === new Date().getUTCFullYear();
    return d.toLocaleDateString('en-US', now ? { month: 'short', day: 'numeric', timeZone: 'UTC' } : { month: 'short', year: 'numeric', timeZone: 'UTC' });
  }

  // The card shows one list at a time: everyone's, or the one saved here
  var all = false, unsent = '', HERE = 'Saved in this browser only.', NO_ANSWER = "Couldn't reach the leaderboard. ";
  var LATER = NO_ANSWER + 'The game tries again each time you play.';
  function drawBoard(list, mark, empty) { // list: rows of text. mark: which row to light up
    var ol = $('board'); ol.textContent = ''; ol.className = 'board' + (all ? ' dated' : '') + (list.length > 5 ? ' long' : '');
    if (!list.length) { var li = document.createElement('li'); li.className = 'none'; li.textContent = empty || 'No scores yet. Be the first.'; ol.appendChild(li); }
    list.forEach(function (row, i) {
      var li = document.createElement('li'); if (i === mark) li.className = 'new';
      [i + 1].concat(row).forEach(function (t) { var s = document.createElement('span'); s.textContent = t; li.appendChild(s); });
      ol.appendChild(li);
    });
  }
  function drawCard(isAll, head, note, button) {
    all = isAll; $('scoresH').textContent = head; $('boardNote').textContent = note;
    $('boardBtn').hidden = !net; $('boardBtn').disabled = false; $('boardBtn').textContent = button;
  }
  function toBeat() { return net && net.board && net.board.length === 10 ? " Everyone's top ten starts at " + comma(net.board[9].points) + '.' : ''; }
  function showMine(mine, note) {
    unsent = '';
    drawCard(false, net ? 'My scores' : 'High scores', note || HERE + toBeat(), "Everyone's scores");
    drawBoard(memory.map(function (e) { return [e.who.slice(0, 3), comma(e.pts)]; }), memory.indexOf(mine));
  }
  function showAll(place) {
    unsent = '';
    drawCard(true, 'High scores', "Everyone's ten best flights.", 'My scores');
    drawBoard((net.board || []).map(function (e) { return [e.who, comma(e.points), shortDay(e.day)]; }), place - 1, net.board ? '' : 'Loading…');
  }
  function openScores() {
    loadScores();
    if (!net) showMine(); else {
      showAll();
      net.load().then(function () { if (all) showAll(); }, function () { if (all && !net.board) showMine(null, NO_ANSWER + HERE); });
    }
    show('scores');
  }

  function savePrefs() { try { localStorage.setItem(STORE_PREF, JSON.stringify({ sound: snd.on, upClimbs: upClimbs, look: want32 ? 32 : 16 })); } catch (e) { /* storage blocked */ } }
  function climbKey() { return upClimbs ? '▲' : '▼'; }
  function sinkKey() { return upClimbs ? '▼' : '▲'; }
  function drawPrefs() {
    $('soundBtn').textContent = 'Sound: ' + (snd.on ? 'On' : 'Off'); $('soundBtn').setAttribute('aria-pressed', snd.on);
    $('yokeBtn').textContent = 'Climb key: ' + climbKey(); $('yokeBtn').setAttribute('aria-pressed', upClimbs);
    $('climbKey').textContent = climbKey();
    $('keysHow').textContent = upClimbs ? 'The ▲ arrow climbs and the ▼ arrow descends.' : 'The arrows work like a yoke: ▼ pulls back to climb, ▲ pushes forward to descend.';
    [['up', upClimbs], ['down', !upClimbs]].forEach(function (e) {
      var b = document.querySelector('[data-dir=' + e[0] + ']'), word = e[1] ? 'Climb' : 'Descend';
      b.querySelector('small').textContent = word; b.setAttribute('aria-label', word);
    });
  }

  // Initials: type, or use the arrows
  var ini = { on: false, top: false, at: 0, v: ['A', 'A', 'A'], ready: 0 };
  function drawSlots() {
    [].forEach.call($('slots').children, function (d, i) { d.className = i === ini.at ? 'on' : ''; d.children[1].textContent = ini.v[i]; });
  }
  function spin(i, by) { ini.at = i; ini.v[i] = String.fromCharCode((ini.v[i].charCodeAt(0) - 65 + by + 26) % 26 + 65); drawSlots(); }
  [0, 1, 2].forEach(function (i) {
    var d = document.createElement('div');
    [['▲', 1, 'Next letter'], null, ['▼', -1, 'Previous letter']].forEach(function (b) {
      var e = document.createElement(b ? 'button' : 'b');
      if (b) { e.type = 'button'; e.textContent = b[0]; e.setAttribute('aria-label', b[2] + ', initial ' + (i + 1)); e.onclick = function () { spin(i, b[1]); }; }
      d.appendChild(e);
    });
    $('slots').appendChild(d);
  });
  function askInitials(text) {
    ini.on = true; ini.at = 0; $('iniMsg').textContent = text;
    $('saveBtn').disabled = false; $('saveBtn').textContent = 'Save score'; drawSlots();
  }
  function initialsKey(e) {
    if (performance.now() < ini.ready || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key, onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (/^[a-z]$/i.test(k)) { ini.v[ini.at] = k.toUpperCase(); ini.at = Math.min(2, ini.at + 1); drawSlots(); }
    else if (k === 'ArrowUp') spin(ini.at, 1);
    else if (k === 'ArrowDown') spin(ini.at, -1);
    else if (k === 'ArrowLeft' || k === 'Backspace') { ini.at = Math.max(0, ini.at - 1); drawSlots(); }
    else if (k === 'ArrowRight') { ini.at = Math.min(2, ini.at + 1); drawSlots(); }
    else if (k === 'Enter' && !onButton) save();
    else return;
    e.preventDefault();
  }
  function save() {
    var who = ini.v.join('');
    ini.on = false;
    if (ini.top) return send(who);
    var late = net && !net.ready();
    if (late) net.enter(who, points(flight)).catch(function () { /* it tries again later */ });
    showMine(addScore(who, points(flight)), late ? LATER : '');
    show('scores');
  }
  // To the shared leaderboard. Whatever happens there, the score is saved in this browser too.
  function send(who) {
    var f = flight, b = unsent ? $('boardBtn') : $('saveBtn');
    b.disabled = true; b.textContent = 'Sending…';
    function keep() { return f.kept = f.kept || addScore(who, points(f)); }
    function here() { return f === flight && mode === 'over'; } // false once the player flies again
    net.enter(who, points(f)).then(function (r) {
      if (r.error === 'initials' && here()) { askInitials("Those initials aren't allowed. Please pick others."); return show('result'); }
      if (r.error) throw r;
      keep();
      if (!here()) return;
      if (r.place) showAll(r.place); else showMine(f.kept, 'Someone else took that place first. ' + HERE);
      show('scores');
    }).catch(function (x) {
      keep();
      if (!here()) return;
      var refused = x && x.error && x.error !== 'busy' && x.error !== 'server';
      showMine(f.kept, refused ? "The leaderboard couldn't check this flight. " + HERE : LATER);
      if (!refused) { unsent = who; $('boardBtn').textContent = 'Send again'; }
      show('scores');
    });
  }

  // ---- Game flow --------------------------------------------------------------
  var mode = 'title', flight = newFlight(), keys = { l: false, r: false, u: false, d: false };
  var upClimbs = false; // false: the down arrow climbs, like pulling back on a yoke
  var want32 = true;    // the finer look, unless the player picked 16-bit
  var last = 0, acc = 0, msgUntil = 0, beepAt = 0;
  var CARDS = ['title', 'scores', 'result', 'paused'];

  function show(id) {
    var aloft = !id || id === 'paused';
    CARDS.forEach(function (c) { $(c).hidden = c !== id; });
    cab.classList.toggle('flying', !id); cab.classList.toggle('aloft', aloft);
    [].forEach.call(document.querySelectorAll('.brandbar,.foot'), function (e) { e.inert = aloft && media(TOUCH); }); // the cockpit covers them
    $('hud').hidden = !aloft;
    $('pauseBtn').disabled = !(mode === 'play' && !id); $('restartBtn').disabled = mode === 'title';
    if ((id === 'result' || id === 'scores') && media(PHONE)) { cab.scrollIntoView(); cab.scrollTop = 0; } // the whole card, rather than the page's heading
    var b = id && $(id).querySelector('.go');
    if (b && !(id === 'result' && ini.on)) b.focus({ preventScroll: true });
    else if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }
  function release() { keys.l = keys.r = keys.u = keys.d = false; [].forEach.call(document.querySelectorAll('.pads .on'), function (b) { b.classList.remove('on'); }); }
  function say(t, secs) { $('hudMsg').textContent = t; msgUntil = flight.t + secs; }

  function start() {
    initSound(); silence(); release();
    flight = newFlight(net && net.takeoff()); mode = 'play'; acc = 0; ini.on = false; beepAt = 0; warned = false;
    show(null); awake(true); fillPhone();
    if (snd.ac) { rev(1); level(snd.engine, 0.3); level(snd.wind, 0.05); ident(); }
    say('Your airplane! Keep both needles centered.', 6);
  }
  function title() { mode = 'title'; flight = newFlight(); silence(); if (snd.ac) snd.ac.resume(); hush(); show('title'); if (byStart) document.exitFullscreen(); }
  function hush() { if (snd.ac) { level(snd.engine, 0, 0.15); level(snd.wind, 0, 0.15); } }
  function pause() { if (mode !== 'play') return; mode = 'paused'; release(); awake(false); if (snd.ac) snd.ac.suspend(); show('paused'); }
  function resume() { mode = 'play'; show(null); awake(true); fillPhone(); if (snd.ac) snd.ac.resume(); }

  // Keeps a phone's screen from going dark during a flight
  var lit = null;
  function awake(on) {
    if (lit) { lit.release(); lit = null; }
    if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { if (mode === 'play' && !lit) lit = l; else l.release(); }, function () { /* fine without */ });
  }

  // ---- Full screen ------------------------------------------------------------
  // On a phone, Start hides the browser's own bars and holds the screen sideways, so it can't flip when the phone turns.
  // Browsers that don't allow it (iPhones) still get a cockpit that fills the window, see style.css.
  var TOUCH = '(pointer:coarse)', PHONE = TOUCH + ' and (max-width:620px),' + TOUCH + ' and (max-height:520px) and (min-aspect-ratio:17/10)'; // as in style.css
  var cab = $('cabinet'), goFull = cab.requestFullscreen || cab.webkitRequestFullscreen, turns = window.screen.orientation;
  var byStart = false;       // Start went full screen, so Quit leaves it again
  var inPage = false;        // the player left full screen with the button, so Start doesn't bring it back
  var settled = true;        // false while the screen is still changing. The flight waits
  function media(q) { return !!window.matchMedia && matchMedia(q).matches; }
  function turnYourself() { $('sideways').hidden = false; }
  function enterFull() { // the promise is kept once the screen has changed. It says whether the screen is held sideways
    var p;
    try { p = goFull.call(cab, { navigationUI: 'hide' }); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function () {
      return media(PHONE) && Promise.resolve().then(function () { return turns.lock('landscape'); }).then(function () { return true; }, turnYourself);
    }, function (e) { $('fullBtn').hidden = true; turnYourself(); throw e; });
  }
  function fillPhone() {
    if (!goFull || inPage || document.fullscreenElement || !media(PHONE)) return;
    var upright = innerHeight > innerWidth;
    function go() { if (!settled) { settled = true; newPace(); } }
    settled = false;
    enterFull().then(function (held) { byStart = true; setTimeout(go, held && upright ? TURN_TIME * 1000 : 0); }, go);
    setTimeout(go, 4000); // whatever the browser does
  }
  document.addEventListener('fullscreenchange', function () {
    var full = !!document.fullscreenElement;
    $('fullBtn').textContent = full ? 'Exit full screen' : 'Full screen';
    if (!full) { byStart = false; if (media(PHONE)) pause(); }
  });
  // Where the screen can still flip, the buttons move with it
  var flip = window.matchMedia && matchMedia('(orientation:portrait)');
  if (flip && flip.addEventListener) flip.addEventListener('change', function () { if (settled && flight.t > 5 && media(PHONE)) pause(); });

  function finish() {
    var s = flight, won = s.stage === 'rollout', p = points(s);
    mode = 'over'; hush(); release(); awake(false);
    $('resultH').textContent = won ? (p >= 9000 ? 'Greaser!' : p >= 7500 ? 'Nice landing' : p >= 5500 ? 'You made it' : 'Rough, but down') : 'Crashed';
    if (won) {
      var off = Math.round(Math.abs(s.landed.off));
      $('resultText').textContent = off < 3 ? 'Right on the centerline.' : 'Touched down ' + off + ' feet ' + (s.landed.off < 0 ? 'left' : 'right') + ' of centerline.';
    } else $('resultText').textContent = s.why + ' No points this time. Try again.';
    $('resultPoints').hidden = !won;
    [['ptTotal', p], ['ptClear', s.pClear], ['ptCloud', s.pCloud], ['ptLand', s.pLand]].forEach(function (e) { $(e[0]).textContent = Math.round(e[1]).toLocaleString('en-US'); });
    ini.top = won && !!net && net.makes(p); ini.ready = performance.now() + 700;
    try { var me = localStorage.getItem(STORE_ME); if (/^[A-Z]{3}$/.test(me)) ini.v = me.split(''); } catch (e) { /* storage blocked */ }
    if (ini.top) askInitials('You made the top ten! Enter your initials for everyone to see.');
    else if (won && qualifies(p)) askInitials(!net ? 'New high score. Enter your initials.' : "That's one of your ten best. Enter your initials" + (net.ready() ? '.' : ' for everyone to see.'));
    else if (won) $('resultText').textContent += toBeat();
    $('initials').hidden = $('saveBtn').hidden = !ini.on; $('result').classList.toggle('asks', ini.on); $('againBtn').className = ini.on ? '' : 'go';
    if (won) fanfare();
    show('result');
  }

  var warned = false;
  // Hints name the move and show the key to hold
  function turnHint(s) { return s.loc > 0 ? 'Turn right ▶' : 'Turn left ◀'; }
  function climbHint(s) { return s.gs > 0 ? 'Climb ' + climbKey() : 'Descend ' + sinkKey(); }
  function hud() {
    var s = flight, w = '';
    $('hudScore').textContent = points(s).toLocaleString('en-US');
    $('hudScore').className = (s.stage === 'clear' || s.stage === 'cloud') && quality(s) > 0.9 ? 'hot' : '';
    $('hudDist').textContent = s.x < 0 ? (-s.x / 6076).toFixed(1) + ' NM to runway' : 'Over the runway';
    if (s.stage !== 'lost') rev(1 + s.climb * 0.03 - (s.stage === 'rollout' ? 0.35 * Math.min(1, s.end) : 0));
    if (!warned && s.t > CLOUD_ROLL_IN[0] + 2 && s.stage === 'clear') { warned = true; say('Clouds rolling in', 5); }
    if (s.t > msgUntil && $('hudMsg').textContent) $('hudMsg').textContent = '';
    if (s.stage === 'lost') w = 'Terrain! Pull up!';
    if (s.stage === 'clear' || s.stage === 'cloud') {
      if (s.full > 0.3) w = 'Full scale! ' + (Math.abs(s.loc) >= 1 ? turnHint(s) : climbHint(s)) + ' ' + Math.max(1, Math.ceil(FULL_SCALE_LIMIT - s.full));
      else {
        var a = [];
        if (Math.abs(s.gs) > WARN_AT) a.push(climbHint(s));
        if (Math.abs(s.loc) > WARN_AT) a.push(turnHint(s));
        w = a.join('   ');
      }
      if (s.full > 0.3 && s.t > beepAt) { tone(880, 0, 0.09, 0.12, 'square'); beepAt = s.t + 0.5; }
    }
    if ($('hudWarn').textContent !== w) $('hudWarn').textContent = w;
  }

  function events() {
    flight.events.splice(0).forEach(function (e) {
      if (mode !== 'play') return;
      if (e === 'cloud') { say('In the clouds. Trust the needles.', 6); if (snd.ac) level(snd.wind, 0.22, 0.8); }
      if (e === 'visual') { say('Runway in sight. Line up and land!', 5); if (snd.ac) level(snd.wind, 0.08, 0.5); }
      if (e === 'marker') { marker(); if (flight.t > msgUntil) say('Middle marker', 3); }
      if (e === 'lost') { say('', 0); silence(); whistle(); rev(1.5); }
      if (e === 'touchdown') { say('Touchdown!', 3); $('hudWarn').textContent = ''; screech(); level(snd.engine || {}, 0.12, 0.6); }
      if (e === 'crash') { say('', 0); $('hudWarn').textContent = ''; silence(); boom(); hush(); }
    });
  }

  function advance(secs) {
    acc += Math.min(secs, 0.25);
    while (acc >= DT) {
      acc -= DT;
      if (net && mode === 'play') net.record(keys);
      step(flight, mode === 'title' ? autopilot(flight) : keys, DT);
    }
    events();
    if (mode === 'title') { if (flight.end > 3) flight = newFlight(); return; }
    hud();
    if ((flight.stage === 'crashed' && flight.end > 1.9) || (flight.stage === 'rollout' && flight.end > 3.6)) finish();
  }
  function frame(now) {
    var secs = (now - last) / 1000; last = now;
    if (mode === 'play' && !settled) draw(flight);
    else if (mode === 'play' || (mode === 'title' && !calm)) { advance(secs); draw(flight); watchPace(secs); }
    requestAnimationFrame(frame);
  }

  // ---- Input ------------------------------------------------------------------
  var MAP = { ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd', KeyA: 'l', KeyD: 'r', KeyW: 'u', KeyS: 'd' };
  // keys.u means climb and keys.d means descend, whichever arrow does it
  function mapped(c) { return upClimbs ? c : c === 'u' ? 'd' : c === 'd' ? 'u' : c; }
  function control(e) { return mapped(MAP[e.code] || MAP[e.key]); }
  addEventListener('keydown', function (e) {
    if (mode === 'over' && ini.on) return initialsKey(e);
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.key === 'r' || e.key === 'R') && mode !== 'title') { if (!e.repeat) start(); return; }
    if (mode === 'play') {
      var c = control(e);
      if (c) { keys[c] = true; e.preventDefault(); }
      else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') pause();
    } else if (mode === 'paused' && !e.repeat && (e.key === 'p' || e.key === 'P')) resume();
  });
  addEventListener('keyup', function (e) { var c = control(e); if (c) keys[c] = false; });
  addEventListener('blur', function () { if (settled) pause(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); });

  [].forEach.call(document.querySelectorAll('[data-dir]'), function (b) {
    var held = null; // on-screen arrows follow the same rule as the keys
    function up() { if (held) keys[held] = false; held = null; b.classList.remove('on'); }
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (mode !== 'play') return; held = mapped(b.getAttribute('data-dir')[0]); keys[held] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, up); });
    b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

  $('startBtn').onclick = $('scoresPlay').onclick = $('againBtn').onclick = $('restartBtn').onclick = $('pausedRestart').onclick = start;
  $('scoresBtn').onclick = openScores;
  $('boardBtn').onclick = function () { if (unsent) send(unsent); else if (all) showMine(); else openScores(); };
  $('scoresBack').onclick = $('quitBtn').onclick = title;
  $('saveBtn').onclick = save;
  $('resumeBtn').onclick = resume; $('pauseBtn').onclick = pause;
  $('soundBtn').onclick = function () {
    snd.on = !snd.on; if (snd.ac) snd.master.gain.value = snd.on ? 0.8 : 0;
    drawPrefs(); savePrefs(); this.blur();
  };
  $('yokeBtn').onclick = function () { upClimbs = !upClimbs; release(); drawPrefs(); savePrefs(); this.blur(); };
  $('lookBtn').onclick = function () {
    want32 = !fine; newPace();
    if (look32) look32.sharpen();
    setLook(want32, true); savePrefs(); draw(flight); this.blur();
    if (want32 && !fine) { this.disabled = true; this.textContent = 'Graphics: 16-bit only'; }
  };
  if (!goFull) $('fullBtn').hidden = true;
  if (!goFull || !turns || !turns.lock) turnYourself();
  $('fullBtn').onclick = function () {
    this.blur();
    inPage = !!document.fullscreenElement;
    if (inPage) document.exitFullscreen(); else enterFull().catch(function () { /* the button is gone now */ });
  };

  try {
    var pref = JSON.parse(localStorage.getItem(STORE_PREF) || '{}');
    if (pref.sound === false) snd.on = false;
    if (pref.upClimbs === true) upClimbs = true;
    if (pref.look === 16) want32 = false;
  } catch (e) { /* storage blocked */ }
  buildPanel(); drawPrefs(); loadScores();
  $('maxPts').textContent = Flight.MAX_POINTS.toLocaleString('en-US');
  setLook(want32);
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('400 12px B612'), document.fonts.load('700 12px B612')]).then(function () { if (look32) { look32.repaint(); draw(flight); } }, function () { /* keeps the fallback lettering */ });
  if (window.ResizeObserver) new ResizeObserver(sizeCanvas).observe(canvas); else addEventListener('resize', sizeCanvas);
  $('cabinet').removeAttribute('aria-busy'); // everything works now, so show it
  show('title'); draw(flight); sizeCanvas();
  requestAnimationFrame(function (t) { last = t; frame(t); });

  // For testing from the console, on a local copy. On the public site it would make scores too easy to fake.
  if (!net || /^(localhost)?$/.test(location.hostname)) window.FlyILS = { newFlight: newFlight, step: step, points: points, autopilot: autopilot, draw: draw, start: start,
    get look() { return fine; }, setLook: setLook,
    get flight() { return flight; }, set flight(f) { flight = f; }, get mode() { return mode; }, get keys() { return keys; }, needles: needles,
    sounds: { init: initSound, state: snd, ident: ident, screech: screech, boom: boom, fanfare: fanfare, marker: marker, whistle: whistle }, advance: function (n) { while (n > 0 && mode === 'play') { advance(0.05); n -= 0.05; } draw(flight); } };
})();
