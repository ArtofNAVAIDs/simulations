/* Fly the ILS: the finer "32-bit" look.
   Same scene and same camera as the 16-bit picture in app.js, drawn with smooth color.
   The outside view is drawn by the graphics card (WebGL). The panel is drawn as shapes on a 2D canvas.
   All positions are in the game's 480 x 300 screen units. */
(function () {
  'use strict';

  // ---- Shaders --------------------------------------------------------------
  var QUAD_VS = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

  function common(k) {
    return [
      'precision highp float;',
      '#define HZ ' + k.HZ.toFixed(1), '#define VIEW ' + k.VIEW.toFixed(1), '#define FOCAL ' + k.FOCAL.toFixed(1),
      'uniform float uS, uH, uTime, uCov, uBelow, uFog, uDark;', // uS = drawn pixels per screen unit, uH = eye height (ft)
      'uniform vec2 uRoll, uPitch, uYaw, uEye;',                 // cosine and sine pairs, and position (ft)
      'uniform sampler2D uNoise, uPuff, uNum;',
      'const vec3 HAZE = vec3(0.775, 0.880, 0.945), GLOOM = vec3(0.665, 0.705, 0.750);',
      'vec3 ray() {', // forward, right, up
      '  float u = gl_FragCoord.x / uS - 240.0, v = VIEW - gl_FragCoord.y / uS - HZ;',
      '  float a = u * uRoll.x + v * uRoll.y, b = -u * uRoll.y + v * uRoll.x;',
      '  return vec3(FOCAL * uPitch.x + b * uPitch.y, a, FOCAL * uPitch.y - b * uPitch.x);',
      '}',
      'vec2 place(vec2 h) { return uEye + vec2(h.x * uYaw.x - h.y * uYaw.y, h.x * uYaw.y + h.y * uYaw.x); }',
      'float noise(vec2 p) { return texture2D(uNoise, p / 256.0).r; }',
      'float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
      'float band(float x, float a, float b, float w) { return clamp((min(x + 0.5 * w, b) - max(x - 0.5 * w, a)) / w, 0.0, 1.0); }',
      'float half1(float q) { return floor(q) * 0.5 + min(fract(q), 0.5); }',
      'float stripes(float x, float p, float w) { return clamp((half1((x + 0.5 * w) / p) - half1((x - 0.5 * w) / p)) * p / w, 0.0, 1.0); }',
      ''].join('\n');
  }

  // Sky, distant trees, fields, runway
  var LAND_FS = [
    'void crop(vec2 c, out vec3 a, out vec3 b) {',
    '  float h = hash(c);',
    '  if (h < 0.30) { a = vec3(0.205, 0.440, 0.185); b = vec3(0.290, 0.545, 0.235); }',       // corn
    '  else if (h < 0.55) { a = vec3(0.325, 0.590, 0.235); b = vec3(0.400, 0.670, 0.285); }',  // beans
    '  else if (h < 0.66) { a = vec3(0.470, 0.680, 0.300); b = vec3(0.540, 0.740, 0.345); }',  // hay
    '  else if (h < 0.83) { a = vec3(0.770, 0.635, 0.280); b = vec3(0.880, 0.765, 0.390); }',  // wheat
    '  else if (h < 0.90) { a = vec3(0.440, 0.330, 0.215); b = vec3(0.545, 0.425, 0.285); }',  // bare soil
    '  else { a = vec3(0.335, 0.560, 0.245); b = vec3(0.475, 0.665, 0.310); }',                // pasture
    '}',
    // fx and fy: feet covered by one pixel along x and along y
    'vec3 field(vec2 P, float fx, float fy) {',
    '  vec2 s = P + vec2(66000.0, 66400.0), c = vec2(floor(s.x / 1320.0), floor(s.y / 660.0)), q = vec2(mod(s.x, 1320.0), mod(s.y, 660.0));',
    '  float h = hash(c), h2 = hash(c + 17.3), h3 = hash(c + 41.7), m = noise(P / 9.0), big = noise(P / 47.0 + 30.0);',
    '  vec3 a, b, a2, b2; crop(c, a, b);',
    '  float r = h2 < 0.5 ? q.x : q.y, rw = h2 < 0.5 ? fx : fy;',
    '  float rows = mix(0.5, stripes(r, 34.0, rw), 1.0 - smoothstep(9.0, 20.0, rw)), wide = mix(0.5, stripes(r + 60.0, 220.0, rw), 1.0 - smoothstep(60.0, 140.0, rw));',
    '  if (h >= 0.90) { rows = m; wide = big; }',
    '  vec3 col = mix(a, b, clamp(0.12 + 0.34 * rows + 0.30 * wide + 0.42 * (big - 0.3), 0.0, 1.0));',
    '  col *= 0.90 + 0.22 * m + 0.07 * h3;',
    // blend into the next field across one pixel, so far edges stay smooth
    '  vec2 side = vec2(q.x < 660.0 ? -1.0 : 1.0, q.y < 330.0 ? -1.0 : 1.0), gap = vec2(min(q.x, 1320.0 - q.x), min(q.y, 660.0 - q.y));',
    '  crop(c + vec2(side.x, 0.0), a2, b2); col = mix(col, mix(a2, b2, 0.45), clamp(0.5 - gap.x / fx, 0.0, 0.5));',
    '  crop(c + vec2(0.0, side.y), a2, b2); col = mix(col, mix(a2, b2, 0.45), clamp(0.5 - gap.y / fy, 0.0, 0.5));',
    '  col = mix(col, vec3(0.420, 0.580, 0.270), 0.75 * smoothstep(700.0, 2600.0, max(fx, fy)));',
    // hedges along some field edges
    '  float keep = step(0.36, h3), edge = max(band(q.x, 0.0, 26.0, fx) * (1.0 - smoothstep(60.0, 220.0, fx)), band(q.y, 0.0, 20.0, fy) * (1.0 - smoothstep(60.0, 220.0, fy)));',
    '  float bush = clamp(0.55 + 0.9 * noise(P / 2.2), 0.0, 1.0);',
    '  col = mix(col, vec3(0.135, 0.315, 0.165) * (0.75 + 0.5 * m), edge * keep * bush);',
    // gravel roads on the section lines, with pale verges
    '  vec2 g = vec2(mod(s.x + 60.0, 2640.0), mod(s.y + 60.0, 2640.0));',
    '  float fadeX = 1.0 - smoothstep(300.0, 900.0, fx), fadeY = 1.0 - smoothstep(300.0, 900.0, fy);',
    '  float verge = max(band(g.x, 28.0, 92.0, fx) * fadeX, band(g.y, 28.0, 92.0, fy) * fadeY), road = max(band(g.x, 46.0, 74.0, fx) * fadeX, band(g.y, 46.0, 74.0, fy) * fadeY);',
    '  col = mix(col, vec3(0.440, 0.600, 0.290), verge * 0.8);',
    '  col = mix(col, vec3(0.800, 0.725, 0.575) * (0.92 + 0.14 * m), road);',
    // blades and clods, only close up
    '  float fine = max(fx, fy);',
    '  col *= 1.0 + 0.34 * (noise(P * 5.0) - 0.5) * (1.0 - smoothstep(0.15, 0.9, fine)) + 0.22 * (noise(P * 1.3) - 0.5) * (1.0 - smoothstep(0.6, 3.0, fine));',
    '  return col;',
    '}',
    'vec3 airport(vec2 P, float d, float w, vec3 outside) {',
    '  float X = P.x, Y = P.y, a = abs(Y);',
    '  float lot = band(X, -900.0, 5700.0, d) * band(a, -1.0, 700.0, w);',
    '  if (lot <= 0.0) return outside;',
    '  float m = noise(P / 4.0), fine = noise(P * 0.9), near = 1.0 - smoothstep(1.0, 5.0, w), close = 1.0 - smoothstep(0.15, 0.9, max(w, d));',
    // mowed both ways, like a ball field
    '  float mow = 0.55 * mix(0.5, stripes(X + 60000.0, 180.0, d), 1.0 - smoothstep(80.0, 160.0, d)) + 0.45 * mix(0.5, stripes(Y + 60000.0, 120.0, w), 1.0 - smoothstep(50.0, 110.0, w));',
    '  vec3 grass = mix(vec3(0.335, 0.600, 0.265), vec3(0.420, 0.685, 0.320), mow);',
    '  grass *= 0.92 + 0.16 * m + 0.16 * near * (fine - 0.5) + 0.34 * close * (noise(P * 5.0) - 0.5);',
    '  vec3 tar = vec3(0.385, 0.400, 0.440) * (0.93 + 0.14 * m + 0.10 * near * (fine - 0.5) + 0.22 * close * (noise(P * 7.0) - 0.5));',
    '  vec3 slab = vec3(0.640, 0.650, 0.655) * (0.95 + 0.10 * m);',
    '  slab *= 1.0 - 0.16 * near * max(band(mod(X, 60.0), 0.0, 1.5, w), band(mod(Y, 60.0), 0.0, 1.5, w));',
    '  vec3 col = grass;',
    // apron, parallel taxiway and connectors
    '  col = mix(col, slab, band(X, 1150.0, 2500.0, d) * band(Y, 380.0, 640.0, w));',
    '  float link = band(X, 0.0, 60.0, d) + band(X, 2400.0, 2460.0, d) + band(X, 4940.0, 5000.0, d);',
    '  float taxi = max(band(X, 0.0, 5000.0, d) * band(Y, 330.0, 380.0, w), link * band(Y, 75.0, 331.0, w));',
    '  col = mix(col, tar * 1.06, taxi);',
    '  float yellow = max(band(X, 0.0, 5000.0, d) * band(Y, 353.8, 356.2, w), (band(X, 29.0, 31.0, d) + band(X, 2429.0, 2431.0, d)) * band(Y, 90.0, 354.0, w));',
    '  col = mix(col, vec3(0.930, 0.750, 0.200), yellow * 0.9);',
    // runway
    '  float rw = band(X, 0.0, 5000.0, d) * band(Y, -75.0, 75.0, w);',
    '  vec3 run = tar * 0.97;',
    '  run *= 1.0 - 0.05 * near * step(0.5, fract(Y / 25.0));',
    '  float rubber = smoothstep(500.0, 1100.0, X) * (1.0 - smoothstep(2000.0, 3000.0, X)) * (1.0 - smoothstep(16.0, 46.0, a));',
    '  run *= 1.0 - 0.42 * rubber * (0.45 + 0.75 * noise(vec2(X / 60.0, Y * 1.6)));',
    '  float mark = band(a, 71.0, 74.2, w);',
    '  float ends = band(X, 20.0, 170.0, d) + band(X, 4830.0, 4980.0, d);',
    '  mark += ends * band(a, 5.8, 69.6, w) * stripes(a - 5.8, 11.6, w);',
    '  mark += band(X, 1000.0, 1150.0, d) * band(a, 34.0, 62.0, w);',
    '  mark += band(X, 500.0, 575.0, d) * (band(a, 34.0, 40.0, w) + band(a, 45.0, 51.0, w) + band(a, 56.0, 62.0, w));',
    '  mark += band(X, 1500.0, 1575.0, d) * (band(a, 34.0, 40.0, w) + band(a, 45.0, 51.0, w)) + band(X, 2000.0, 2075.0, d) * band(a, 34.0, 40.0, w);',
    '  mark += band(X, 320.0, 4720.0, d) * band(a, -2.0, 1.8, w) * band(mod(X, 200.0), 0.0, 120.0, d);',
    '  if (X > 180.0 && X < 340.0 && a < 32.0) {', // runway number, averaged along the view so it stays readable from far out
    '    float n = 0.0;',
    '    for (int i = 0; i < 8; i++) n += texture2D(uNum, clamp(vec2((Y + 30.0) / 60.0, (X + d * (float(i) / 8.0 - 0.4375) - 222.0) / 78.0), 0.0, 1.0)).a;',
    '    mark += mix(n / 8.0, 0.3, smoothstep(2.0, 5.0, w));',
    '  }',
    '  run = mix(run, vec3(0.940, 0.940, 0.910) * (0.86 + 0.18 * m), clamp(mark, 0.0, 1.0) * (1.0 - 0.35 * rubber));',
    '  run = mix(run, vec3(0.600, 0.620, 0.660), smoothstep(6.0, 22.0, w) * 0.55);', // paler far away, so it stands out
    '  col = mix(col, vec3(0.560, 0.545, 0.480), band(X, -12.0, 5012.0, d) * band(Y, -84.0, 84.0, w));',
    '  col = mix(col, run, rw);',
    '  return mix(outside, col, lot);',
    '}',
    'void main() {',
    '  vec3 r = ray(), col;',
    '  float flat1 = length(r.xy), el = r.z / flat1 * FOCAL;', // screen units above the horizon
    '  float pan = (atan(r.y, r.x) + atan(uYaw.y, uYaw.x)) * FOCAL, grain = (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;',
    // sky
    '  float k = clamp(el / 92.0, 0.0, 1.0);',
    '  vec3 sky = mix(mix(HAZE, vec3(0.500, 0.755, 0.940), smoothstep(0.0, 0.42, k)), vec3(0.185, 0.470, 0.815), smoothstep(0.28, 1.0, k));',
    '  sky += vec3(0.10, 0.075, 0.03) * exp(-length(vec2(pan + 250.0, el - 95.0)) / 150.0);', // sun off to the upper left
    '  float wisp = noise(vec2(pan * 0.16, el * 1.3 + 40.0)) * noise(vec2(pan * 0.05 + 80.0, el * 0.6));',
    '  sky = mix(sky, vec3(0.97, 0.985, 1.0), smoothstep(0.30, 0.75, wisp) * 0.30 * smoothstep(18.0, 60.0, el));',
    '  vec4 puff = texture2D(uPuff, vec2(pan / 1024.0, clamp(el / 128.0, 0.003, 0.997)));',
    '  sky = sky * (1.0 - puff.a) + mix(puff.rgb, HAZE * puff.a, 0.30 * (1.0 - smoothstep(8.0, 45.0, el)));',
    // far hills and the tree line
    '  float hill = 0.4 + 5.2 * noise(vec2(pan * 0.16 + 11.0, 7.0)), trees = 0.5 + 1.5 * noise(vec2(pan * 1.7, 90.0)) + 1.6 * noise(vec2(pan * 0.22, 150.0));',
    '  float soft = 0.7 / uS;',
    '  sky = mix(sky, vec3(0.650, 0.785, 0.860), 0.85 * (1.0 - smoothstep(hill - soft, hill + soft, el)));',
    '  sky = mix(sky, mix(vec3(0.480, 0.655, 0.655), vec3(0.560, 0.720, 0.735), noise(vec2(pan * 0.6, 33.0))), 0.92 * (1.0 - smoothstep(trees - soft, trees + soft, el)));',
    // underside of the cloud layer
    '  float tb = (CEIL - uH) / max(r.z, 0.01);',
    '  vec2 C = place(r.xy * tb);',
    '  float cn = 0.60 * noise(C / 26.0) + 0.28 * noise(C / 8.0 + 50.0) + 0.12 * noise(C / 2.6);',
    '  vec3 roof = mix(vec3(0.885, 0.905, 0.925), vec3(0.610, 0.655, 0.705), smoothstep(0.25, 0.80, cn));',
    '  roof = mix(roof, GLOOM, clamp(1.0 - exp(-tb * flat1 / 5200.0), 0.0, 1.0));',
    '  sky = mix(sky, roof, uBelow);',
    '  col = sky;',
    '  if (r.z < 0.0) {',
    '    float t = uH / max(-r.z, 0.35), far = r.x * t, w = max(t / uS, 0.02), d = max(far * w / uH, w);',
    '    vec2 P = place(r.xy * t);',
    '    vec2 e = normalize(P - uEye); e *= e;',
    '    float fx = sqrt(e.x * d * d + e.y * w * w), fy = sqrt(e.y * d * d + e.x * w * w);',
    '    vec3 g = airport(P, fx, fy, field(P, fx, fy));',
    '    float shade = smoothstep(0.50, 0.72, noise(P / 95.0 + vec2(uTime * 0.12, 40.0)));', // cloud shadows
    '    g *= 1.0 - 0.20 * shade * (1.0 - uBelow);',
    '    g = mix(g * vec3(1.05, 1.03, 0.96), mix(g, vec3(dot(g, vec3(0.33))), 0.30) * vec3(0.80, 0.86, 0.90), uBelow);',
    '    float haze = mix(1.0 - exp(-far / 21000.0), 1.0 - exp(-pow(far / 5200.0, 1.25)), uBelow);',
    '    vec3 land = mix(g, mix(vec3(0.690, 0.820, 0.855), GLOOM, uBelow), haze);',
    '    col = mix(land, mix(vec3(0.500, 0.675, 0.680), GLOOM, uBelow), smoothstep(-1.6, 0.0, r.z));',
    '  }',
    '  gl_FragColor = vec4(col + grain, 1.0);',
    '}'].join('\n');

  // Top of the cloud layer, seen from above
  var DECK_FS = [
    'void main() {',
    '  vec3 r = ray();',
    '  if (r.z > -0.3) { gl_FragColor = vec4(0.0); return; }',
    '  float t = (uH - DECK + 22.0) / -r.z, far = r.x * t;',
    '  vec2 P = place(r.xy * t);',
    '  float here = clamp(uCov * 2.3 - clamp(0.75 - P.y / 9000.0 - (P.x + 3000.0) / 40000.0, 0.0, 1.25), 0.0, 1.0);',
    '  float n = noise(P / 26.0) * 0.66 + noise(P / 7.0 + vec2(90.0, 0.0)) * 0.26 + noise(P / 2.4) * 0.08;',
    '  float sun = noise(P / 26.0 + vec2(-3.5, 3.5)) * 0.66 + noise(P / 7.0 + vec2(87.0, 3.0)) * 0.26 + noise(P / 2.4) * 0.08;',
    '  float edge = 1.02 - here * 1.12, a = smoothstep(edge - 0.05, edge + 0.07, n) * step(0.001, here);',
    '  float lit = clamp(0.52 + (n - sun) * 2.6 + (n - 0.5) * 0.75, 0.0, 1.0);',
    '  vec3 col = mix(vec3(0.700, 0.775, 0.870), vec3(1.0, 1.0, 1.0), lit);',
    '  col = mix(col, vec3(0.945, 0.965, 0.985), 1.0 - exp(-far / 9000.0));',
    '  gl_FragColor = vec4(col, 1.0) * a;',
    '}'].join('\n');

  // Inside the cloud
  var MURK_FS = [
    'float layer(vec2 q, float a, float seed) {',
    '  float z = 1.6 - a;',
    '  return noise(q * z + vec2(128.0 + seed * 57.0, 60.0)) * 0.72 + noise(q * z * 2.7 + vec2(seed * 31.0, 10.0)) * 0.28;',
    '}',
    'void main() {',
    '  vec2 p = vec2(gl_FragCoord.x / uS - 240.0, VIEW - gl_FragCoord.y / uS - 95.0);',
    '  vec2 q = vec2(p.x * uRoll.x + p.y * uRoll.y, -p.x * uRoll.y + p.y * uRoll.x) * 0.34;',
    '  float t = uTime * 0.55, a = fract(t), b = fract(t + 0.5), wa = 1.0 - abs(a * 2.0 - 1.0);',
    '  float n = layer(q, a, floor(t)) * wa + layer(q + 40.0, b, floor(t + 0.5) + 0.37) * (1.0 - wa);',
    '  vec3 col = mix(vec3(0.905, 0.925, 0.940), vec3(0.735, 0.775, 0.815), clamp(0.10 + uDark * 0.42 + (0.55 - n) * 1.25, 0.0, 1.0));',
    '  col += (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 160.0;',
    '  float al = clamp(uFog * 1.7 - (1.0 - uFog) * (1.15 - n) * 1.5, 0.0, 1.0);', // patchy on the way in and out
    '  gl_FragColor = vec4(col, 1.0) * (uFog >= 1.0 ? 1.0 : al);',
    '}'].join('\n');

  // Trees, barns, lamps and cloud billows: flat pictures that face the pilot
  var CARD_VS = [
    'attribute vec4 pos; attribute vec4 tint; attribute vec2 fx;', // pos = x y u v, fx = haze, solidity
    'varying vec2 uv; varying vec4 vt; varying vec2 vf;',
    'void main() { gl_Position = vec4(pos.x / 240.0 - 1.0, 1.0 - pos.y / VIEWH, 0.0, 1.0); uv = pos.zw; vt = tint; vf = fx; }'].join('\n');
  var CARD_FS = [
    'precision highp float;', // phones need it to find their way around a sheet this size
    'uniform sampler2D uAtlas; uniform vec3 uHaze; varying vec2 uv; varying vec4 vt; varying vec2 vf;',
    'void main() {',
    '  vec4 c = texture2D(uAtlas, uv);',
    '  vec3 col = mix(c.rgb * vt.rgb, uHaze * c.a, vf.x);',
    '  gl_FragColor = vec4(col, c.a * vf.y) * vt.a;',
    '}'].join('\n');

  // ---- Pictures painted once at the start --------------------------------------
  function rnd(a, b) { return a + Math.random() * (b - a); }

  // Heaped-up cloud: many lit balls, then roughened with noise. Writes into an RGBA image, colors already multiplied by alpha.
  var rough = null; // the game's 256 x 256 noise
  function grit(x, y) { return rough[(Math.floor(y) & 255) * 256 + (Math.floor(x) & 255)] - 0.5; }
  function heap(img, x0, y0, w, h, balls, base, wild) {
    var depth = new Float32Array(w * h).fill(-1e9), lum = new Float32Array(w * h), al = new Float32Array(w * h), W = img.width, i, x, y;
    balls.forEach(function (b) {
      var bx = b[0], by = b[1], r = b[2];
      for (y = Math.max(0, by - r | 0); y < Math.min(h, by + r); y++) for (x = Math.max(0, bx - r | 0); x < Math.min(w, bx + r); x++) {
        var dx = (x + 0.5 - bx) / r, dy = (y + 0.5 - by) / r, q = dx * dx + dy * dy;
        if (q >= 1) continue;
        i = y * w + x;
        var z = by + r * Math.sqrt(1 - q), a = Math.min(1, (1 - q) * r / 6);
        if (a > al[i]) al[i] = a;
        if (z > depth[i]) {
          var l = 0.74 - dx * 0.24 - dy * 0.38 - 0.20 * (y / h), soft = Math.min(1, (z - depth[i]) / (r * 0.45 + 3)) * Math.min(1, a + 0.1);
          lum[i] = depth[i] < -1e8 ? l : lum[i] + (l - lum[i]) * soft; depth[i] = z;
        }
      }
    });
    var ox = rnd(0, 256), oy = rnd(0, 256);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var big = grit(x * 0.7 + ox, y * 0.7 + oy), tiny = grit(x * 2.3 + oy, y * 2.3 + ox);
      var sx = x + (big * 17 + tiny * 8) * wild | 0, sy = y + (grit(x * 0.7 + oy + 90, y * 0.7 + ox) * 17 + grit(x * 2.3 + 60, y * 2.3 + 170) * 8) * wild | 0;
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
      i = sy * w + sx;
      if (!al[i]) continue;
      var rim = Math.min(1, x / 6, y / 6, (w - x) / 6), a2 = al[i] * Math.min(1, (h - y) / base) * rim, k = Math.max(0, Math.min(1, lum[i] + (big + tiny) * 0.16)), o = ((y0 + y) * W + (x0 + x) % W) * 4;
      if (a2 * 255 < img.data[o + 3]) continue;
      k = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
      img.data[o] = (160 + 98 * k) * a2; img.data[o + 1] = (178 + 79 * k) * a2; img.data[o + 2] = (205 + 51 * k) * a2; img.data[o + 3] = 255 * a2;
    }
  }
  function lumps(w, h, count, small) {
    var out = [], i, j;
    for (i = 0; i < count; i++) {
      var bx = rnd(w * 0.08, w * 0.92), mid = 1 - Math.pow(Math.abs(bx - w / 2) / (w / 2), 1.7), r = Math.min(h * (0.11 + mid * rnd(0.12, 0.28)), bx, w - bx);
      var by = Math.max(r + h * 0.05, h * 0.95 - Math.random() * mid * (h * 0.84 - r));
      out.push([bx, by, r]);
      for (j = 0; j < small; j++) {
        var t = rnd(-3.0, -0.15), rr = r * rnd(0.2, 0.46), cx = bx + Math.cos(t) * r * 0.82, cy = by + Math.sin(t) * r * 0.82;
        if (cx > rr && cx < w - rr && cy > rr) out.push([cx, cy, rr]);
      }
    }
    return out;
  }

  // Picture sheet: name -> [x, y, w, h] on a 2048 x 1024 canvas, plus real width in feet
  var CELLS = {
    tree1: [8, 8, 240, 270, 46], tree2: [264, 8, 240, 270, 42], tree3: [520, 8, 150, 270, 26],
    barn: [690, 8, 360, 250, 96], house: [1070, 8, 260, 200, 60], hangar: [1350, 8, 380, 170, 118], tower: [1750, 8, 170, 340, 52],
    silo: [8, 300, 190, 500, 27], corn: [220, 300, 200, 360, 7], balloon: [440, 300, 220, 320, 95], sock: [690, 280, 220, 220, 24], plane: [930, 280, 300, 130, 34],
    glow: [1250, 280, 128, 128, 1], shadow: [1400, 280, 160, 80, 1],
    bill0: [4, 814, 500, 206, 1], bill1: [516, 814, 500, 206, 1], bill2: [1028, 814, 500, 206, 1], bill3: [1540, 814, 500, 206, 1]
  };

  function paintSheet() {
    var c = document.createElement('canvas'); c.width = 2048; c.height = 1024;
    var g = c.getContext('2d');
    function cell(name, fn) { var b = CELLS[name]; g.save(); g.translate(b[0], b[1]); fn(b[2], b[3]); g.restore(); }
    function poly(pts, fill) { g.beginPath(); pts.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); g.fillStyle = fill; g.fill(); }
    function ramp(x0, y0, x1, y1, stops) { var q = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s, i) { q.addColorStop(s[1] === undefined ? i / (stops.length - 1) : s[1], s[0]); }); return q; }

    function leafy(w, h, cx, cy, rx, ry, hue) {
      g.fillStyle = ramp(w * 0.42, 0, w * 0.6, 0, [['#7a5a3a'], ['#4a3422']]);
      poly([[w * 0.46, h], [w * 0.475, cy], [w * 0.545, cy], [w * 0.57, h]], g.fillStyle);
      [['#1f4a24', 1.0, 0, 0], ['#2f6b30', 0.93, -0.05, -0.05], ['#458a3a', 0.78, -0.14, -0.15], ['#67a84a', 0.55, -0.24, -0.28], ['#8cc460', 0.32, -0.32, -0.42]].forEach(function (l, n) {
        g.fillStyle = l[0];
        for (var i = 0; i < 90; i++) {
          var a = rnd(0, 6.283), q = Math.sqrt(Math.random()) * l[1], r = rnd(0.07, 0.17) * rx * (n > 2 ? 0.62 : 1);
          g.globalAlpha = n ? 0.55 : 1;
          g.beginPath(); g.arc(cx + (Math.cos(a) * q * 0.88 + l[2]) * rx * 0.92, cy + (Math.sin(a) * q * 0.88 + l[3]) * ry * 0.92, r, 0, 6.283); g.fill();
        }
      });
      g.globalAlpha = 1;
    }
    cell('tree1', function (w, h) { leafy(w, h, w / 2, h * 0.42, w * 0.42, h * 0.36); });
    cell('tree2', function (w, h) { leafy(w, h, w / 2, h * 0.44, w * 0.36, h * 0.38); });
    cell('tree3', function (w, h) { // spruce
      g.fillStyle = '#4a3422'; g.fillRect(w * 0.46, h * 0.88, w * 0.08, h * 0.12);
      for (var i = 0; i < 11; i++) {
        var y = h * (0.02 + i * 0.079), s = w * (0.07 + i * 0.038);
        poly([[w / 2, y], [w / 2 + s, y + h * 0.15], [w / 2 - s, y + h * 0.15]], ramp(w / 2 - s, 0, w / 2 + s, 0, [['#4f8a55'], ['#2f6640'], ['#1c4229']]));
      }
    });
    cell('barn', function (w, h) { // front with a gambrel roof, side wall running off to the right
      var b = h - 4;
      poly([[150, 84], [352, 96], [352, b - 12], [150, b]], ramp(150, 0, 352, 0, [['#8a2620'], ['#6e1d19']]));
      for (var i = 0; i < 20; i++) { g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(156 + i * 10, 90, 1.5, b - 96 - i * 0.6); }
      g.fillStyle = '#f0ede4'; [185, 240, 295].forEach(function (x) { g.fillRect(x, 146, 22, 30); g.fillStyle = '#3c4a58'; g.fillRect(x + 3, 149, 16, 24); g.fillStyle = '#f0ede4'; });
      poly([[78, 8], [286, 26], [334, 62], [358, 104], [156, 92], [128, 44]], ramp(0, 8, 0, 104, [['#e4e9ee'], ['#b9c3cd'], ['#8d99a5']]));
      for (i = 0; i < 14; i++) { g.strokeStyle = 'rgba(70,84,98,.25)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(90 + i * 14.5, 10 + i * 1.2); g.lineTo(134 + i * 14.5, 45 + i * 1.3); g.lineTo(162 + i * 14.3, 92 + i * 0.8); g.stroke(); }
      poly([[78, 12], [124, 46], [150, 90], [150, b], [6, b], [6, 90], [32, 46]], ramp(6, 0, 150, 0, [['#d04438'], ['#b5332b'], ['#a22c25']]));
      for (i = 0; i < 17; i++) { g.fillStyle = 'rgba(60,0,0,.16)'; g.fillRect(12 + i * 8.4, 92, 1.4, b - 92); }
      g.strokeStyle = '#f4f1e8'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); g.moveTo(5, 92); g.lineTo(31, 47); g.lineTo(78, 12); g.lineTo(125, 47); g.lineTo(151, 92); g.stroke();
      g.fillStyle = '#7d211c'; g.fillRect(44, 146, 68, b - 146); g.lineWidth = 5; g.strokeRect(44, 146, 68, b - 147); g.lineWidth = 4; g.beginPath(); g.moveTo(44, 146); g.lineTo(112, b); g.moveTo(112, 146); g.lineTo(44, b); g.moveTo(78, 146); g.lineTo(78, b); g.stroke();
      g.fillStyle = '#2c3440'; g.fillRect(64, 60, 28, 34); g.lineWidth = 4; g.strokeRect(64, 60, 28, 34);
    });
    cell('house', function (w, h) {
      var b = h - 3;
      poly([[104, 78], [250, 84], [250, b - 6], [104, b]], ramp(104, 0, 250, 0, [['#dfe3e6'], ['#c3cad0']]));
      poly([[54, 14], [214, 26], [258, 92], [108, 84]], ramp(0, 14, 0, 92, [['#6b7280'], ['#4b515e']]));
      poly([[54, 18], [104, 82], [104, b], [8, b], [8, 82]], '#f7f6f1');
      g.strokeStyle = '#565d6a'; g.lineWidth = 6; g.beginPath(); g.moveTo(2, 90); g.lineTo(54, 16); g.lineTo(108, 88); g.stroke();
      g.fillStyle = '#4a6a86'; [[24, 104], [68, 104], [46, 58], [134, 108], [172, 109], [212, 110], [24, 152]].forEach(function (p) { g.fillRect(p[0], p[1], 17, 25); });
      g.fillStyle = '#7a4a34'; g.fillRect(66, 150, 22, b - 150); g.fillStyle = '#9a5a44'; g.fillRect(168, 6, 16, 28);
      g.fillStyle = 'rgba(40,90,40,.9)'; for (var i = 0; i < 16; i++) { g.beginPath(); g.arc(112 + i * 9, b - 3, rnd(7, 13), 0, 6.283); g.fill(); }
      g.clearRect(0, h - 1, w, 6);
    });
    cell('hangar', function (w, h) {
      var b = h - 3;
      g.beginPath(); g.moveTo(6, b); g.lineTo(6, 74); g.quadraticCurveTo(w / 2, -34, w - 6, 74); g.lineTo(w - 6, b); g.closePath(); g.fillStyle = ramp(0, 10, 0, b, [['#eef2f6'], ['#c4cfda'], ['#a9b6c4']]); g.fill();
      g.strokeStyle = '#8796a6'; g.lineWidth = 5; g.beginPath(); g.moveTo(5, 76); g.quadraticCurveTo(w / 2, -34, w - 5, 76); g.stroke();
      for (var i = 0; i < 6; i++) { g.fillStyle = ramp(44 + i * 49, 0, 92 + i * 49, 0, [['#93a4b5'], ['#73859a']]); g.fillRect(44 + i * 49, 72, 46, b - 72); g.fillStyle = '#cfe0ec'; g.fillRect(52 + i * 49, 82, 30, 13); }
    });
    cell('tower', function (w, h) {
      g.strokeStyle = '#8c99a8'; g.lineWidth = 6;
      [[0.24, 0.1], [0.42, 0.36], [0.58, 0.64], [0.76, 0.9]].forEach(function (p) { g.beginPath(); g.moveTo(w * p[0], h * 0.4); g.lineTo(w * p[1], h); g.stroke(); });
      g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.17, h * 0.7); g.lineTo(w * 0.83, h * 0.7); g.moveTo(w * 0.22, h * 0.47); g.lineTo(w * 0.86, h * 0.86); g.moveTo(w * 0.78, h * 0.47); g.lineTo(w * 0.14, h * 0.86); g.stroke();
      g.fillStyle = '#9aa8b6'; g.fillRect(w * 0.47, h * 0.4, w * 0.06, h * 0.6);
      var q = g.createRadialGradient(w * 0.36, h * 0.13, 6, w / 2, h * 0.24, w * 0.52); q.addColorStop(0, '#ffffff'); q.addColorStop(0.55, '#d3dce6'); q.addColorStop(1, '#8798aa');
      g.fillStyle = q; g.beginPath(); g.ellipse(w / 2, h * 0.24, w * 0.46, h * 0.21, 0, 0, 6.283); g.fill();
      g.save(); g.clip(); g.fillStyle = '#1F3264'; g.fillRect(0, h * 0.21, w, h * 0.075); g.restore();
    });
    cell('silo', function (w, h) {
      var body = ramp(6, 0, w - 6, 0, [['#c5ced8', 0], ['#ffffff', 0.24], ['#d3dbe4', 0.5], ['#8996a5', 0.9], ['#a5b1be', 1]]);
      g.fillStyle = body; g.fillRect(8, 76, w - 16, h - 80);
      for (var i = 0; i < 13; i++) { g.fillStyle = 'rgba(66,80,96,.30)'; g.fillRect(8, 104 + i * 32, w - 16, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(8, 107 + i * 32, w - 16, 2); }
      g.beginPath(); g.moveTo(4, 80); g.quadraticCurveTo(w * 0.1, 10, w / 2, 6); g.quadraticCurveTo(w * 0.9, 10, w - 4, 80); g.closePath(); g.fillStyle = ramp(6, 0, w - 6, 0, [['#a9b5c2', 0], ['#eef3f8', 0.3], ['#76859a', 1]]); g.fill();
      g.fillStyle = 'rgba(60,74,92,.8)'; g.fillRect(w * 0.70, 80, 4, h - 84); g.fillRect(w * 0.78, 80, 4, h - 84); for (i = 0; i < 40; i++) g.fillRect(w * 0.70, 86 + i * 10.4, w * 0.09, 2);
    });
    cell('corn', function (w, h) {
      var m = w / 2; g.lineCap = 'round';
      g.strokeStyle = ramp(m - 8, 0, m + 8, 0, [['#7cb850'], ['#3f7a30']]); g.lineWidth = 12; g.beginPath(); g.moveTo(m, h); g.lineTo(m + 2, 60); g.stroke();
      for (var i = 0; i < 9; i++) {
        var y = h - 26 - i * 31, s = i % 2 ? 1 : -1, l = 88 - Math.abs(i - 4) * 5;
        g.beginPath(); g.moveTo(m, y); g.quadraticCurveTo(m + s * l * 0.5, y - 66, m + s * l, y - 6); g.quadraticCurveTo(m + s * l * 0.5, y - 42, m, y + 14); g.closePath();
        g.fillStyle = ramp(m, 0, m + s * l, 0, s < 0 ? [['#4f9638'], ['#8bcb58']] : [['#3a7a2c'], ['#5da544']]); g.fill();
        g.strokeStyle = 'rgba(200,235,150,.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(m, y + 4); g.quadraticCurveTo(m + s * l * 0.5, y - 54, m + s * l, y - 6); g.stroke();
      }
      g.save(); g.translate(m + 18, h * 0.52); g.rotate(0.32); g.fillStyle = ramp(-14, 0, 14, 0, [['#ffe27a'], ['#e0a526']]); g.beginPath(); g.ellipse(0, 0, 14, 40, 0, 0, 6.283); g.fill();
      g.fillStyle = 'rgba(160,100,0,.35)'; for (i = -5; i < 6; i++) for (var j = -1; j < 2; j++) g.fillRect(j * 8 - 1, i * 6.5, 2, 4);
      g.fillStyle = '#6fae48'; g.beginPath(); g.moveTo(-16, 42); g.quadraticCurveTo(-20, 4, -8, -8); g.quadraticCurveTo(-4, 20, 0, 42); g.closePath(); g.fill(); g.restore();
      g.strokeStyle = '#e6c768'; g.lineWidth = 4; for (i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(m + 2, 64); g.quadraticCurveTo(m + i * 5, 34, m + i * 9, 10 + Math.abs(i) * 6); g.stroke(); }
    });
    cell('balloon', function (w, h) {
      var m = w / 2, r = w * 0.47, cols = ['#d8372c', '#ffd447', '#2f7fd6', '#fff6d8'], i;
      function gore(a, b) { // envelope between two longitudes, -1..1
        g.beginPath(); g.moveTo(m, 6); g.bezierCurveTo(m + a * r * 1.35, 10, m + a * r * 1.35, 150, m + a * 16, 250); g.lineTo(m + b * 16, 250); g.bezierCurveTo(m + b * r * 1.35, 150, m + b * r * 1.35, 10, m, 6); g.closePath();
      }
      for (i = 0; i < 10; i++) { gore(Math.sin((i - 5) / 10 * Math.PI), Math.sin((i - 4) / 10 * Math.PI)); g.fillStyle = cols[i % 4]; g.fill(); }
      gore(-1, 1); g.fillStyle = ramp(m - r, 0, m + r, 0, [['rgba(255,255,255,.34)', 0], ['rgba(255,255,255,.05)', 0.45], ['rgba(20,20,60,.42)', 1]]); g.fill();
      g.strokeStyle = '#5a4a3a'; g.lineWidth = 2; [-14, 14].forEach(function (x) { g.beginPath(); g.moveTo(m + x, 250); g.lineTo(m + x * 0.9, 284); g.stroke(); });
      g.fillStyle = ramp(m - 16, 0, m + 16, 0, [['#b07a44'], ['#6f4824']]); g.fillRect(m - 16, 282, 32, 26);
    });
    cell('sock', function (w, h) { // blowing to the right
      g.fillStyle = ramp(26, 0, 34, 0, [['#f2f5f8'], ['#8c98a6']]); g.fillRect(26, 14, 8, h - 14);
      for (var i = 0; i < 5; i++) { var a = 34 + i * 34, b = a + 34, t = 24 - i * 3.4, u = 24 - (i + 1) * 3.4, y = 40 + i * 5, z = y + 5; poly([[a, y - t], [b, z - u], [b, z + u], [a, y + t]], i % 2 ? '#fff4e0' : ramp(0, y - t, 0, y + t, [['#ff9a3c'], ['#e35a10']])); }
    });
    cell('plane', function (w, h) { // small parked high-wing airplane, side on
      var b = h - 10;
      g.fillStyle = '#39424e'; [[84, b], [120, b]].forEach(function (p) { g.beginPath(); g.arc(p[0], p[1], 9, 0, 6.283); g.fill(); });
      g.strokeStyle = '#a5b0bc'; g.lineWidth = 5; g.beginPath(); g.moveTo(84, b); g.lineTo(80, b - 22); g.moveTo(120, b); g.lineTo(112, b - 26); g.stroke();
      g.beginPath(); g.moveTo(42, b - 40); g.quadraticCurveTo(52, b - 60, 86, b - 62); g.lineTo(108, b - 84); g.lineTo(158, b - 84); g.quadraticCurveTo(210, b - 60, 288, b - 56); g.lineTo(288, b - 44); g.quadraticCurveTo(190, b - 16, 96, b - 18); g.quadraticCurveTo(46, b - 20, 42, b - 40); g.closePath(); g.fillStyle = ramp(0, b - 84, 0, b - 16, [['#ffffff'], ['#e9edf2'], ['#aab5c1']]); g.fill();
      poly([[46, b - 42], [288, b - 54], [288, b - 48], [50, b - 32]], '#1F3264');
      poly([[94, b - 64], [111, b - 80], [154, b - 80], [168, b - 64]], '#4a6a86');
      poly([[248, b - 54], [270, b - 98], [292, b - 98], [290, b - 48]], ramp(0, b - 98, 0, b - 48, [['#1F3264'], ['#dfe4ea']]));
      g.fillStyle = '#f4f7fa'; g.beginPath(); g.ellipse(130, b - 86, 44, 5, 0, 0, 6.283); g.fill();
      g.fillStyle = '#2c333d'; g.fillRect(36, b - 68, 4, 56);
    });
    cell('glow', function (w) {
      var q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.16, 'rgba(255,255,255,1)'); q.addColorStop(0.27, 'rgba(255,255,255,.42)'); q.addColorStop(0.55, 'rgba(255,255,255,.12)'); q.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = q; g.fillRect(0, 0, w, w);
    });
    cell('shadow', function (w, h) {
      g.scale(1, h / w); var q = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      q.addColorStop(0, 'rgba(8,28,16,.62)'); q.addColorStop(0.55, 'rgba(8,28,16,.42)'); q.addColorStop(1, 'rgba(8,28,16,0)'); g.fillStyle = q; g.fillRect(0, 0, w, w);
    });

    // The canvas holds plain colors. The cloud heaps are written straight in, multiplied by alpha.
    var img = g.getImageData(0, 0, c.width, c.height), px = img.data;
    for (var i = 0; i < px.length; i += 4) if (px[i + 3] < 255) { var a = px[i + 3] / 255; px[i] *= a; px[i + 1] *= a; px[i + 2] *= a; }
    ['bill0', 'bill1', 'bill2', 'bill3'].forEach(function (n) { var b = CELLS[n]; heap(img, b[0], b[1], b[2], b[3], lumps(b[2], b[3], 24, 9), 34, 1); });
    return img;
  }

  function paintPuffs() { // fair weather clouds around the horizon, 2 pixels per screen unit
    var img = { width: 2048, height: 256, data: new Uint8ClampedArray(2048 * 256 * 4) }, i;
    for (i = 0; i < 15; i++) {
      var w = rnd(70, 210) | 0, h = w * rnd(0.26, 0.36) | 0, up = rnd(22, 128) | 0;
      heap(img, i * 136 + rnd(0, 40) | 0, 256 - up - h, w, h, lumps(w, h, 14, 6), 6, 0.45);
    }
    return img;
  }

  // ---- The look itself --------------------------------------------------------
  window.FlyLook32 = function (kit) {
    rough = kit.noise;
    var W = kit.W, H = kit.H, VIEW = kit.VIEW, FOCAL = kit.FOCAL, G = kit.G, cam = kit.cam, clamp = kit.clamp, project = kit.project, calm = kit.calm;
    var world = document.createElement('canvas'), gl = null, scale = 0, lost = false;
    try { gl = world.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: !kit.force }); } catch (e) { gl = null; }
    if (!gl) return null;
    world.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; });

    function program(vs, fs) {
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(function (s) {
        var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o);
        if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) || 'shader');
        gl.attachShader(p, o);
      });
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'link');
      var names = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < n; i++) { var u = gl.getActiveUniform(p, i).name; names[u] = gl.getUniformLocation(p, u); }
      return { p: p, u: names };
    }
    function texture(unit, w, h, data, repeat, format) {
      var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      return t;
    }
    var land, deck, murk, cards, quad, batch;
    try {
      var head = common(kit);
      land = program(QUAD_VS, head + '#define CEIL ' + (kit.CLOUD_BASE + 45).toFixed(1) + '\n' + LAND_FS);
      deck = program(QUAD_VS, head + '#define DECK ' + kit.CLOUD_TOP.toFixed(1) + '\n' + DECK_FS);
      murk = program(QUAD_VS, head + MURK_FS);
      cards = program('#define VIEWH ' + (VIEW / 2).toFixed(1) + '\n' + CARD_VS, CARD_FS);
      texture(0, 256, 256, new Uint8Array(Array.prototype.map.call(kit.noise, function (v) { return v * 255; })), 2, gl.LUMINANCE);
      var pf = paintPuffs(); texture(1, 2048, 256, flip(pf), 1, gl.RGBA);
      var sheet = paintSheet(); texture(2, 2048, 1024, new Uint8Array(sheet.data.buffer), 0, gl.RGBA);
      texture(3, 128, 128, number(), 0, gl.RGBA); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    } catch (e) { if (window.console) console.warn('32-bit look unavailable: ' + e.message); return null; }

    function flip(img) { // first row at the bottom
      var w = img.width * 4, out = new Uint8Array(img.data.length);
      for (var y = 0; y < img.height; y++) out.set(img.data.subarray(y * w, y * w + w), (img.height - 1 - y) * w);
      return out;
    }
    function number() { // runway number
      var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d');
      g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineJoin = 'miter';
      g.beginPath(); g.moveTo(10, 26); g.lineTo(18, 12); g.lineTo(46, 12); g.lineTo(52, 24); g.lineTo(52, 46); g.lineTo(12, 116); g.lineTo(58, 116); g.stroke();
      g.beginPath(); g.moveTo(72, 12); g.lineTo(116, 12); g.lineTo(90, 124); g.stroke();
      return flip(g.getImageData(0, 0, 128, 128));
    }

    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    batch = gl.createBuffer();
    var MAX = 1600, verts = new Float32Array(MAX * 60), count = 0;

    function sizeWorld(k) { // pixels per screen unit
      k = clamp(k, 1, 3);
      if (Math.abs(k - scale) < 0.01) return;
      scale = k; world.width = Math.round(W * k); world.height = Math.round(VIEW * k);
    }

    function full(pr, s, w) {
      gl.useProgram(pr.p); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr.p, 0, 'p');
      var at = gl.getAttribLocation(pr.p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      var u = pr.u;
      gl.uniform1f(u.uS, world.width / W); gl.uniform1f(u.uH, cam.h); gl.uniform1f(u.uTime, calm ? 0 : s.t);
      gl.uniform1f(u.uCov, w.cov); gl.uniform1f(u.uBelow, w.below ? 1 : 0); gl.uniform1f(u.uFog, w.fog);
      gl.uniform1f(u.uDark, clamp((kit.CLOUD_TOP - s.h) / (kit.CLOUD_TOP - kit.CLOUD_BASE), 0, 1) * 1.3);
      gl.uniform2f(u.uRoll, cam.c, cam.s); gl.uniform2f(u.uPitch, cam.ct, cam.st); gl.uniform2f(u.uYaw, cam.cp, cam.sp); gl.uniform2f(u.uEye, cam.x, cam.y);
      gl.uniform1i(u.uNoise, 0); gl.uniform1i(u.uPuff, 1); gl.uniform1i(u.uNum, 3);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // One picture: four corners in screen units, tint, haze 0..1, solid 1 (picture) or 0 (light added on top)
    function push(name, q, r, g, b, a, haze, solid, mirror) {
      if (count >= MAX) flush();
      var c = CELLS[name], u0 = c[0] / 2048, v0 = c[1] / 1024, u1 = (c[0] + c[2]) / 2048, v1 = (c[1] + c[3]) / 1024, o = count * 60, t;
      if (mirror) { t = u0; u0 = u1; u1 = t; }
      var p = [q[0], q[1], u0, v0, q[2], q[3], u1, v0, q[4], q[5], u1, v1, q[6], q[7], u0, v1], order = [0, 1, 2, 0, 2, 3];
      for (var i = 0; i < 6; i++) {
        var k = order[i] * 4;
        verts[o++] = p[k]; verts[o++] = p[k + 1]; verts[o++] = p[k + 2]; verts[o++] = p[k + 3];
        verts[o++] = r; verts[o++] = g; verts[o++] = b; verts[o++] = a; verts[o++] = haze; verts[o++] = solid;
      }
      count++;
    }
    function flush() {
      if (!count) return;
      gl.useProgram(cards.p); gl.bindBuffer(gl.ARRAY_BUFFER, batch); gl.bufferData(gl.ARRAY_BUFFER, verts.subarray(0, count * 60), gl.DYNAMIC_DRAW);
      [['pos', 4, 0], ['tint', 4, 16], ['fx', 2, 32]].forEach(function (a) { var at = gl.getAttribLocation(cards.p, a[0]); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, a[1], gl.FLOAT, false, 40, a[2]); });
      gl.uniform1i(cards.u.uAtlas, 2); gl.uniform3f(cards.u.uHaze, haze[0], haze[1], haze[2]);
      gl.drawArrays(gl.TRIANGLES, 0, count * 6);
      [['pos'], ['tint'], ['fx']].forEach(function (a) { gl.disableVertexAttribArray(gl.getAttribLocation(cards.p, a[0])); });
      count = 0;
    }
    var haze = [1, 1, 1];

    // Upright picture standing at a projected point
    function stand(p, w, h) {
      var c = cam.c, n = cam.s, ax = w / 2 * c, ay = w / 2 * n, bx = h * n, by = -h * c;
      return [p.x - ax + bx, p.y - ay + by, p.x + ax + bx, p.y + ay + by, p.x + ax, p.y + ay, p.x - ax, p.y - ay];
    }

    var extras = [];
    [[1380, 452], [1610, 470], [1850, 448], [2080, 466]].forEach(function (p) { extras.push({ k: 'plane', x: p[0], y: p[1], z: 0 }); });
    var TREES = ['tree1', 'tree2', 'tree1', 'tree3', 'tree2'];

    function things(s, below) {
      var reach = below ? 9000 : 24000, list = [], all = kit.things.concat(extras, s.props), t = below ? 0.78 : 1, i;
      for (i = 0; i < all.length; i++) {
        var o = all[i], p = project(o.x, o.y, o.z);
        if (!p || p.d > reach || p.x < -260 || p.x > W + 260) continue;
        var name = o.k === 'tree' ? TREES[i % 5] : o.k, cell = CELLS[name], w = cell[4] * p.k, h = w * cell[3] / cell[2];
        if (w < 0.7 || w > 900) continue;
        list.push({ p: p, o: o, n: name, w: w, h: h, z: below ? 1 - Math.exp(-Math.pow(p.d / 5200, 1.25)) : 1 - Math.exp(-p.d / 21000) });
      }
      list.sort(function (a, b) { return b.p.d - a.p.d; });
      list.forEach(function (e) { // shadows on the ground, sun at the upper left
        if (e.o.z || e.w < 2 || e.n === 'sock' || e.p.d > 9000) return;
        var r = CELLS[e.n][4] * (e.n === 'corn' ? 0.36 : 0.62), cx = e.o.x - r * 0.2, cy = e.o.y + r * 0.5, a = project(cx + r, cy - r, 0), b = project(cx + r, cy + r, 0), c = project(cx - r, cy + r, 0), d = project(cx - r, cy - r, 0);
        if (a && b && c && d) push('shadow', [a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y], 1, 1, 1, (below ? 0.45 : 0.95) * (1 - e.z), 0, 1);
      });
      list.forEach(function (e) { push(e.n, stand(e.p, e.w, e.h), t, t * 1.02, t * 1.05, 1, e.z, 1, e.n === 'sock' ? s.wind < 0 : false); });
    }

    function lamp(X, Y, Z, r, g, b, feet, reach, floor) {
      var p = project(X, Y, Z);
      if (!p || p.y > VIEW + 20 || p.y < -20 || p.d > reach) return;
      var n = clamp(feet * p.k, floor || 1, 5) * 2.6, thin = reach < 1e6 ? 1 - p.d / reach : 1;
      if (reach < 1e6) n *= 2.1;
      var q = [p.x - n, p.y - n, p.x + n, p.y - n, p.x + n, p.y + n, p.x - n, p.y + n];
      var red = r - g > 0.5;
      push('glow', q, r, g, b, 0.45 + 0.55 * thin, 0, red ? 1 : 0.55);
      if (thin > 0.35) { n *= red ? 0.34 : 0.42; push('glow', [p.x - n, p.y - n, p.x + n, p.y - n, p.x + n, p.y + n, p.x - n, p.y + n], 1, red ? 0.62 : 1, red ? 0.5 : 1, 0.8 * thin, 0, 0); }
    }
    function lights(s, below, reach) {
      var X, k, size = below ? 3.4 : 2.4;
      reach = reach || 1e9;
      if (below) {
        for (X = 0; X <= kit.RUNWAY_LEN; X += 200) { lamp(X, -80, 2, 1, 0.93, 0.68, size, reach, 0.55); lamp(X, 80, 2, 1, 0.93, 0.68, size, reach, 0.55); }
        for (k = -70; k <= 70; k += 10) lamp(-6, k, 2, 0.22, 1, 0.45, size * 0.8, reach, 0.5);
      }
      for (X = -200; X >= -1400; X -= below ? 200 : 400) for (k = -2; k <= 2; k++) if (below || !k) lamp(X, k * (X === -1000 ? 16 : 5), 3, 1, 0.98, 0.9, below ? 3 : 2, reach, 0.6);
      if (!calm) { var n = Math.floor(s.t * 14) % 8; if (n < 5) lamp(-2400 + n * 200, 0, 5, 0.95, 0.98, 1, below ? 9 : 26, reach, 1.1); }
      var ang = Math.atan2(s.h, kit.AIM_X - s.x) * 180 / Math.PI;
      if (s.x < kit.AIM_X) [2.5, 2.83, 3.17, 3.5].forEach(function (a, i) { var up = ang > a; lamp(kit.AIM_X, -230 + i * 34, 4, 1, up ? 1 : 0.10, up ? 0.96 : 0.06, below ? 6 : 10, reach, 0.8); });
    }

    function billows(cov) {
      var m = kit.mounds, i;
      for (i = 0; i < m.length; i++) {
        var o = m[i], here = kit.deckHere(o.x, o.y, cov); if (here < 0.3) continue;
        var p = project(o.x, o.y, kit.CLOUD_TOP - 40);
        if (!p || p.d < 420 || p.d > 17000) continue;
        var grow = clamp((here - 0.3) * 2, 0, 1), w = o.feet * p.k * (0.45 + 0.55 * grow);
        if (w < 2 || p.x < -w || p.x > W + w) continue;
        push('bill' + o.n, stand(p, w, w * 0.30), 1, 1, 1, clamp((p.d - 420) / 620, 0, 1) * grow, clamp(1 - Math.exp(-p.d / 9000), 0, 0.85), 1, i & 1);
      }
    }

    function drawWorld(s, w) {
      gl.viewport(0, 0, world.width, world.height);
      gl.disable(gl.BLEND);
      if (w.fog < 1) {
        full(land, s, w);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        haze = w.below ? [0.665, 0.705, 0.750] : [0.775, 0.880, 0.945];
        things(s, w.below); lights(s, w.below); flush();
        if (w.cov > 0 && s.h > kit.CLOUD_TOP) { full(deck, s, w); haze = [0.945, 0.965, 0.985]; billows(w.cov); flush(); }
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (w.fog > 0) full(murk, s, w);
      if (w.below && w.fog > 0 && s.h < kit.CLOUD_BASE + 75) { lights(s, true, 700 + (kit.CLOUD_BASE + 75 - s.h) * 28); flush(); }
    }

    // ---- Panel, painted as smooth shapes ---------------------------------------
    var plate = document.createElement('canvas'), glass = document.createElement('canvas'), card = document.createElement('canvas'), plateK = 0;
    var SANS = '"B612", "Trebuchet MS", Arial, sans-serif', RAD = Math.PI / 180;
    function at(cx, cy, r, deg) { return [cx + r * Math.sin(deg * RAD), cy - r * Math.cos(deg * RAD)]; }
    function grad(g, x0, y0, x1, y1, list) { var q = g.createLinearGradient(x0, y0, x1, y1); list.forEach(function (c, i) { q.addColorStop(i / (list.length - 1), c); }); return q; }
    function ball(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fillStyle = fill; g.fill(); }
    function stroke(g, x0, y0, x1, y1, color, w) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = color; g.lineWidth = w; g.stroke(); }
    function label(g, t, x, y, size, color, bold) { g.font = (bold ? '700 ' : '400 ') + size + 'px ' + SANS; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(t, x, y + size * 0.06); }
    function shield(x) { var d = Math.abs(x - 240) / 240; return 168 + 15 * d * d; }
    function shieldPath(g, drop) { g.beginPath(); g.moveTo(0, H); g.lineTo(0, shield(0) + drop); for (var x = 0; x <= W; x += 8) g.lineTo(x, shield(x) + drop); g.lineTo(W, H); g.closePath(); }

    function dial(g, d) {
      var x = d[0], y = d[1], r = d[2];
      g.save(); g.shadowColor = 'rgba(50,32,8,.55)'; g.shadowBlur = 5 * plateK; g.shadowOffsetX = 1.2 * plateK; g.shadowOffsetY = 2.6 * plateK; ball(g, x, y, r + 4.4, '#343b47'); g.restore();
      ball(g, x, y, r + 4.4, grad(g, x - r, y - r, x + r, y + r, ['#98a3b3', '#4c5563', '#262c36', '#5b6574']));
      ball(g, x, y, r + 2.6, grad(g, x - r, y - r, x + r, y + r, ['#1d222b', '#39414d', '#8a95a5']));
      ball(g, x, y, r + 1.1, '#07090d');
      var q = g.createRadialGradient(x, y - r * 0.3, r * 0.1, x, y, r); q.addColorStop(0, '#20262f'); q.addColorStop(1, '#0d1016'); ball(g, x, y, r + 0.2, q);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        var o = (r + 4) * 0.83, a = x + c[0] * o, b = y + c[1] * o;
        ball(g, a + 0.5, b + 0.8, 2.5, 'rgba(60,40,10,.45)'); ball(g, a, b, 2.3, grad(g, a - 2, b - 2, a + 2, b + 2, ['#f0f3f6', '#7f8894'])); stroke(g, a - 1.4, b - 1, a + 1.4, b + 1, '#3a414b', 0.7);
      });
    }

    function paintPanel(k) {
      plateK = k; plate.width = glass.width = Math.round(W * k); plate.height = glass.height = Math.round(H * k);
      var g = plate.getContext('2d'), i, d, p, q, x, y; g.setTransform(k, 0, 0, k, 0, 0); g.lineCap = 'butt';
      // nose of the airplane
      g.save(); g.beginPath(); g.moveTo(118, 188); g.bezierCurveTo(122, 164, 168, 150, 240, 150); g.bezierCurveTo(312, 150, 358, 164, 362, 188); g.closePath();
      g.fillStyle = grad(g, 120, 0, 360, 0, ['#cfd6de', '#ffffff', '#f3f5f8', '#d5dce4', '#9aa6b4']); g.fill(); g.clip();
      g.fillStyle = grad(g, 0, 150, 0, 186, ['rgba(255,255,255,.75)', 'rgba(255,255,255,0)', 'rgba(40,52,70,.38)']); g.fillRect(100, 148, 280, 42);
      [[-15, 15, '#ffd447'], [-10, 10, '#1F3264']].forEach(function (b) { g.beginPath(); g.moveTo(240 + b[0] * 0.82, 148); g.lineTo(240 + b[1] * 0.82, 148); g.lineTo(240 + b[1] * 1.2, 190); g.lineTo(240 + b[0] * 1.2, 190); g.closePath(); g.fillStyle = b[2]; g.fill(); });
      g.fillStyle = grad(g, 0, 149, 0, 160, ['rgba(255,255,255,.55)', 'rgba(255,255,255,0)']); g.fillRect(100, 148, 280, 14);
      g.strokeStyle = 'rgba(60,74,94,.35)'; g.lineWidth = 0.6; [[176, 152, 160, 186], [304, 152, 320, 186]].forEach(function (l) { g.beginPath(); g.moveTo(l[0], l[1]); g.quadraticCurveTo(l[0] + (l[2] - l[0]) * 0.3, 168, l[2], l[3]); g.stroke(); });
      g.restore();
      // instrument panel
      shieldPath(g, 0); g.fillStyle = grad(g, 0, 176, 0, H, ['#a8946c', '#cdb98f', '#cbb78d', '#b9a57b']); g.fill();
      g.save(); g.clip(); var seed = 7;
      for (i = 0; i < 2600; i++) { seed = seed * 16807 % 2147483647; x = seed % 4800 / 10; seed = seed * 16807 % 2147483647; y = 176 + seed % 1240 / 10; g.fillStyle = i % 2 ? 'rgba(255,246,214,.10)' : 'rgba(84,62,24,.09)'; g.fillRect(x, y, 0.8, 0.8); }
      g.fillStyle = grad(g, 0, H - 8, 0, H, ['rgba(80,60,28,0)', 'rgba(80,60,28,.5)']); g.fillRect(0, H - 8, W, 8);
      g.restore();
      [[85, 86.5], [394, 395.5]].forEach(function (s) { stroke(g, s[0], 200, s[0], H, 'rgba(90,68,32,.28)', 0.8); stroke(g, s[1], 200, s[1], H, 'rgba(255,248,220,.35)', 0.7); });
      // padded glareshield
      g.save(); g.shadowColor = 'rgba(40,24,4,.6)'; g.shadowBlur = 7 * k; g.shadowOffsetY = 3 * k;
      g.beginPath(); for (x = 0; x <= W; x += 6) g.lineTo(x, shield(x)); for (x = W; x >= 0; x -= 6) g.lineTo(x, shield(x) + 10); g.closePath(); g.fillStyle = '#26221f'; g.fill(); g.restore();
      for (i = 0; i < 10; i++) { g.beginPath(); for (x = 0; x <= W; x += 6) g.lineTo(x, shield(x) + i + 0.5); g.strokeStyle = ['#6d655d', '#4c4640', '#3d3833', '#332e2a', '#2d2925', '#292522', '#25211e', '#211e1b', '#1c1917', '#171412'][i]; g.lineWidth = 1.2; g.stroke(); }
      g.setLineDash([2.2, 1.8]); g.beginPath(); for (x = 0; x <= W; x += 6) g.lineTo(x, shield(x) + 3); g.strokeStyle = 'rgba(214,196,160,.35)'; g.lineWidth = 0.6; g.stroke(); g.setLineDash([]);
      // window frame
      function pane(m) { var r = 30 - m; g.moveTo(7 + m + r, 16 + m); g.lineTo(W - 7 - m - r, 16 + m); g.arcTo(W - 7 - m, 16 + m, W - 7 - m, 16 + m + r, r); g.lineTo(W - 7 - m, 192); g.lineTo(7 + m, 192); g.lineTo(7 + m, 16 + m + r); g.arcTo(7 + m, 16 + m, 7 + m + r, 16 + m, r); g.closePath(); }
      g.save(); g.beginPath(); g.moveTo(0, 0); for (x = 0; x <= W; x += 6) g.lineTo(x, x === 0 ? shield(0) : shield(x)); g.lineTo(W, 0); g.closePath(); g.clip();
      g.beginPath(); g.rect(0, 0, W, 194); pane(0); g.fillStyle = grad(g, 0, 0, 0, 190, ['#3a3531', '#2b2724', '#2f2b27', '#262220']); g.fill('evenodd');
      g.beginPath(); pane(0); g.strokeStyle = '#0f0d0c'; g.lineWidth = 2.6; g.stroke(); g.beginPath(); pane(-1.2); g.strokeStyle = 'rgba(190,170,136,.55)'; g.lineWidth = 0.7; g.stroke();
      g.restore();
      // dials
      for (var n in G) dial(g, G[n]);
      // airspeed
      d = G.spd;
      function arc(a, b, r, c, w) { g.beginPath(); g.arc(d[0], d[1], r, (kit.spdDeg(a) - 90) * RAD, (kit.spdDeg(b) - 90) * RAD); g.strokeStyle = c; g.lineWidth = w; g.stroke(); }
      arc(47, 107, 35.8, '#35c25a', 2.4); arc(107, 141, 35.8, '#ffc52e', 2.4); arc(41, 85, 33.4, '#f4f6f8', 1.6);
      for (i = 40; i <= 160; i += 5) { p = at(d[0], d[1], 37, kit.spdDeg(i)); q = at(d[0], d[1], i % 20 ? i % 10 ? 34.6 : 32.6 : 30.6, kit.spdDeg(i)); stroke(g, p[0], p[1], q[0], q[1], '#f4f6f8', i % 10 ? 0.6 : 1.1); if (i % 20 === 0) { p = at(d[0], d[1], 24.5, kit.spdDeg(i)); label(g, String(i), p[0], p[1], 6.6, '#f4f6f8', true); } }
      p = at(d[0], d[1], 37.4, kit.spdDeg(141)); q = at(d[0], d[1], 30, kit.spdDeg(141)); stroke(g, p[0], p[1], q[0], q[1], '#ff3b30', 1.8);
      label(g, 'AIRSPEED', d[0], d[1] - 12, 3.9, '#aab4c2'); label(g, 'KNOTS', d[0], d[1] + 11.5, 3.9, '#aab4c2');
      // altimeter
      d = G.alt;
      for (i = 0; i < 50; i++) { p = at(d[0], d[1], 37, i * 7.2); q = at(d[0], d[1], i % 5 ? 34.4 : 31.4, i * 7.2); stroke(g, p[0], p[1], q[0], q[1], '#f4f6f8', i % 5 ? 0.6 : 1.2); }
      for (i = 0; i < 10; i++) { p = at(d[0], d[1], 25.8, i * 36); label(g, String(i), p[0], p[1], 7.6, '#f4f6f8', true); }
      label(g, 'ALT', d[0], d[1] - 12, 4.2, '#aab4c2'); label(g, '100 FEET', d[0], d[1] + 12, 3.7, '#aab4c2');
      // course and glide path
      d = G.cdi;
      for (i = 0; i < 72; i++) { p = at(d[0], d[1], 53.6, i * 5); q = at(d[0], d[1], i % 2 ? 51 : 49, i * 5); stroke(g, p[0], p[1], q[0], q[1], i % 6 ? '#8c97a8' : '#f4f6f8', i % 2 ? 0.5 : 0.9); }
      ['27', '30', '33', 'N', '3', '6', '9', '12', '15', 'S', '21', '24'].forEach(function (t, i) { p = at(d[0], d[1], 44, i * 30); g.save(); g.translate(p[0], p[1]); g.rotate(i * 30 * RAD); label(g, t, 0, 0, i ? 6 : 7, i ? '#c2cbd8' : '#ffc23c', true); g.restore(); });
      g.beginPath(); g.moveTo(d[0] - 3.6, d[1] - 57.4); g.lineTo(d[0] + 3.6, d[1] - 57.4); g.lineTo(d[0], d[1] - 51.6); g.closePath(); g.fillStyle = '#ffc23c'; g.fill();
      ball(g, d[0], d[1], 38.6, grad(g, 0, d[1] - 38, 0, d[1] + 38, ['#000000', '#1b2029'])); q = g.createRadialGradient(d[0], d[1] - 8, 4, d[0], d[1], 38); q.addColorStop(0, '#161b23'); q.addColorStop(1, '#0a0c11'); ball(g, d[0], d[1], 37.8, q);
      for (i = 1; i <= 5; i++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) { ball(g, d[0] + v[0] * i * 7, d[1] + v[1] * i * 7, 1.15, '#aeb8c6'); });
      g.beginPath(); g.arc(d[0], d[1], 4.8, 0, 6.2832); g.strokeStyle = '#f4f6f8'; g.lineWidth = 1; g.stroke();
      // marker lamps, radio
      [116, 132, 148].forEach(function (x) { ball(g, x + 0.4, 192.8, 6.6, 'rgba(60,40,10,.4)'); ball(g, x, 192, 6.3, grad(g, x - 5, 187, x + 5, 197, ['#aab4c0', '#4b5360', '#7a8492'])); ball(g, x, 192, 4.9, '#0a0c10'); });
      g.fillStyle = 'rgba(60,40,10,.4)'; g.fillRect(326.6, 186.2, 44, 14); g.fillStyle = grad(g, 0, 185, 0, 199, ['#8d97a5', '#3c434e']); g.fillRect(326, 185, 44, 14); g.fillStyle = '#0a0706'; g.fillRect(327.4, 186.4, 41.2, 11.2);
      g.save(); g.shadowColor = '#ff8a1e'; g.shadowBlur = 3 * k; label(g, '110.30', 348, 192, 8.6, '#ffb04a', true); g.restore();

      // reflections on the glass, drawn over the needles
      g = glass.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0);
      for (n in G) {
        d = G[n]; g.save(); g.beginPath(); g.arc(d[0], d[1], d[2] + 0.6, 0, 6.2832); g.clip();
        g.beginPath(); g.ellipse(d[0] - d[2] * 0.25, d[1] - d[2] * 0.95, d[2] * 1.25, d[2] * 0.85, -0.25, 0, 6.2832); g.fillStyle = grad(g, 0, d[1] - d[2], 0, d[1] - d[2] * 0.1, ['rgba(255,255,255,.17)', 'rgba(255,255,255,.02)']); g.fill();
        g.beginPath(); g.arc(d[0], d[1], d[2] + 0.2, 0, 6.2832); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 1.6; g.stroke(); g.restore();
      }
      // turning compass card for the heading indicator
      card.width = card.height = Math.round(80 * k); g = card.getContext('2d'); g.setTransform(k, 0, 0, k, 40 * k, 40 * k);
      for (i = 0; i < 72; i++) { p = at(0, 0, 37, i * 5); q = at(0, 0, i % 2 ? 34.6 : 31.6, i * 5); stroke(g, p[0], p[1], q[0], q[1], '#f4f6f8', i % 2 ? 0.6 : 1.1); }
      ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach(function (t, i) { g.save(); g.rotate(i * 30 * RAD); label(g, t, 0, -25.4, i % 3 ? 6.4 : 7.6, i % 3 ? '#f4f6f8' : '#ffd98a', true); g.restore(); });
    }

    function hand(g, x, y, deg, len, w, tail) { // tapered pointer with a soft shadow
      for (var n = 0; n < 2; n++) {
        g.save(); g.translate(x + (n ? 0 : 0.9), y + (n ? 0 : 1.3)); g.rotate(deg * RAD);
        g.beginPath(); g.moveTo(-w / 2, tail); g.lineTo(-w / 2, -len + w * 1.6); g.lineTo(0, -len); g.lineTo(w / 2, -len + w * 1.6); g.lineTo(w / 2, tail); g.closePath(); g.fillStyle = n ? '#f8fafc' : 'rgba(0,0,0,.45)'; g.fill(); g.restore();
      }
    }
    function hub(g, d) { ball(g, d[0], d[1], 3.2, grad(g, d[0] - 3, d[1] - 3, d[0] + 3, d[1] + 3, ['#8b95a4', '#2a3039'])); }

    function drawPanel(g, s) {
      g.drawImage(plate, 0, 0, W, H);
      var d, i, a;
      // marker lamps
      [['O', 116, '#16305e', '#6db4ff'], ['M', 132, '#5a3a08', '#ffb52e'], ['I', 148, '#4c525c', '#ffffff']].forEach(function (m) {
        var lit = m[0] === 'M' && kit.markerLit(s), q = g.createRadialGradient(m[1] - 1.4, 190.4, 0.3, m[1], 192, 4.6);
        if (lit) { var h = g.createRadialGradient(m[1], 192, 2, m[1], 192, 15); h.addColorStop(0, 'rgba(255,190,70,.75)'); h.addColorStop(1, 'rgba(255,170,40,0)'); g.fillStyle = h; g.fillRect(m[1] - 15, 177, 30, 30); }
        q.addColorStop(0, lit ? '#fff3cf' : 'rgba(255,255,255,.75)'); q.addColorStop(0.35, lit ? m[3] : m[2]); q.addColorStop(1, lit ? m[3] : '#05070a'); ball(g, m[1], 192, 4.5, q);
        label(g, m[0], m[1], 192.2, 5, lit ? '#3a2200' : 'rgba(235,240,248,.78)', true);
      });
      // airspeed
      d = G.spd; hand(g, d[0], d[1], kit.spdDeg(kit.airspeed(s)), 31, 2, 7); hub(g, d);
      // attitude
      d = G.att; g.save(); g.beginPath(); g.arc(d[0], d[1], 37.2, 0, 6.2832); g.clip(); g.translate(d[0], d[1]); g.rotate(-s.bank * RAD);
      var pit = clamp(s.pitch, -8, 8) * 2.2;
      g.fillStyle = grad(g, 0, pit - 50, 0, pit, ['#1f63b4', '#6db3ea']); g.fillRect(-60, pit - 110, 120, 110); g.fillStyle = grad(g, 0, pit, 0, pit + 50, ['#a06c3c', '#5e3a1c']); g.fillRect(-60, pit, 120, 110);
      stroke(g, -60, pit, 60, pit, '#ffffff', 1.3);
      [[10, 8], [20, 12]].forEach(function (l) { [-1, 1].forEach(function (z) { stroke(g, -l[1], pit + z * l[0], l[1], pit + z * l[0], 'rgba(255,255,255,.92)', 0.9); stroke(g, -l[1] / 2, pit + z * (l[0] - 5), l[1] / 2, pit + z * (l[0] - 5), 'rgba(255,255,255,.6)', 0.6); }); });
      g.beginPath(); g.arc(0, 0, 34.6, Math.PI, 0); g.strokeStyle = 'rgba(8,24,48,.35)'; g.lineWidth = 5.4; g.stroke();
      [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60].forEach(function (b) { var p = at(0, 0, 37, b), q = at(0, 0, b % 30 ? 34 : 32, b); stroke(g, p[0], p[1], q[0], q[1], '#ffffff', b % 30 ? 0.8 : 1.3); });
      g.restore();
      g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(d[0], d[1] - 31.4); g.lineTo(d[0] - 2.7, d[1] - 26.6); g.lineTo(d[0] + 2.7, d[1] - 26.6); g.closePath(); g.fill();
      [['rgba(0,0,0,.45)', 1], ['#ffb52e', 0]].forEach(function (c) { var o = c[1]; g.strokeStyle = c[0]; g.lineWidth = 2.3; g.beginPath(); g.moveTo(d[0] - 20, d[1] + o); g.lineTo(d[0] - 8, d[1] + o); g.lineTo(d[0] - 5, d[1] + 3.4 + o); g.moveTo(d[0] + 20, d[1] + o); g.lineTo(d[0] + 8, d[1] + o); g.lineTo(d[0] + 5, d[1] + 3.4 + o); g.stroke(); ball(g, d[0], d[1] + o, 1.7, c[0]); });
      // course and glide path needles
      d = G.cdi; var flag = s.x > kit.AIM_X - 60, nx = s.loc * 35, ny = flag ? 0 : -s.gs * 35, hy = Math.sqrt(37.6 * 37.6 - nx * nx) - 0.6, hx = Math.sqrt(37.6 * 37.6 - ny * ny) - 0.6;
      stroke(g, d[0] - hx + 1, d[1] + ny + 1.5, d[0] + hx, d[1] + ny + 1.5, 'rgba(0,0,0,.5)', 2.6); stroke(g, d[0] + nx + 1.3, d[1] - hy, d[0] + nx + 1.3, d[1] + hy, 'rgba(0,0,0,.5)', 2.6);
      stroke(g, d[0] - hx, d[1] + ny, d[0] + hx, d[1] + ny, '#ffffff', 2.5); stroke(g, d[0] + nx, d[1] - hy, d[0] + nx, d[1] + hy, '#ffffff', 2.5);
      if (flag) { g.fillStyle = '#ffffff'; g.fillRect(d[0] + 12.6, d[1] - 19, 17, 11); g.fillStyle = '#c8202a'; g.fillRect(d[0] + 13.5, d[1] - 18.1, 15.2, 9.2); label(g, 'GS', d[0] + 21.1, d[1] - 13.4, 6.6, '#ffffff', true); }
      // altimeter
      d = G.alt; var ft = s.h + kit.FIELD_ELEV; hand(g, d[0], d[1], ft / 10000 * 360, 18, 3.8, 5); hand(g, d[0], d[1], ft / 1000 * 360, 32, 2, 7); hub(g, d);
      // heading
      d = G.hdg; g.save(); g.translate(d[0], d[1]); g.rotate(-(kit.RUNWAY_HDG + s.hdg) * RAD); g.drawImage(card, -40, -40, 80, 80); g.restore();
      g.fillStyle = '#ffb52e'; g.beginPath(); g.moveTo(d[0], d[1] - 31); g.lineTo(d[0] - 2.8, d[1] - 37.6); g.lineTo(d[0] + 2.8, d[1] - 37.6); g.closePath(); g.fill();
      g.strokeStyle = '#ffb52e'; g.lineWidth = 1.7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(d[0], d[1] - 14); g.lineTo(d[0], d[1] + 12); g.moveTo(d[0] - 12, d[1] - 3); g.lineTo(d[0] + 12, d[1] - 3); g.moveTo(d[0] - 5, d[1] + 10); g.lineTo(d[0] + 5, d[1] + 10); g.stroke();
      g.drawImage(glass, 0, 0, W, H);
    }

    // ---- Things on the windscreen -------------------------------------------------
    function smoke(g, s) {
      var t = s.end; if (t > 1.5) return;
      for (var i = 0; i < 30; i++) {
        var side = i % 2 ? 1 : -1, r = 7 + i % 5 * 2 + t * 24, x = 240 + side * (212 + i % 7 * 8 - t * 26), y = 182 - (i % 6) * 6 * t - 18 * t, q = g.createRadialGradient(x, y, 0, x, y, r), a = 0.34 * (1 - t / 1.5);
        q.addColorStop(0, 'rgba(236,240,244,' + a + ')'); q.addColorStop(1, 'rgba(214,222,230,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    function crash(g, s) {
      var t = s.end, rays = kit.cracks(s), i, j;
      function path(off) {
        g.beginPath();
        for (i = 0; i < rays.length; i++) for (j = 1; j < rays[i].length; j++) {
          var a = rays[i][j - 1], b = rays[i][j], c = rays[(i + 1) % rays.length][j];
          g.moveTo(a[0] + off, a[1] + off); g.lineTo(b[0] + off, b[1] + off);
          if (j < 5 && (i * 5 + j * 3) % 7 < 5) { g.moveTo(b[0] + off, b[1] + off); g.lineTo(c[0] + off, c[1] + off); }
        }
      }
      g.save(); g.beginPath(); g.rect(0, 0, W, VIEW + 8); g.clip(); g.lineJoin = 'round'; // the panel covers the lower edge
      for (i = 0; i < rays.length; i++) for (j = 1; j < 5; j++) if ((i * 3 + j * 5) % 4 === 0) { // panes that catch the light
        var a = rays[i], b = rays[(i + 1) % rays.length]; g.beginPath(); g.moveTo(a[j - 1][0], a[j - 1][1]); g.lineTo(a[j][0], a[j][1]); g.lineTo(b[j][0], b[j][1]); g.lineTo(b[j - 1][0], b[j - 1][1]); g.closePath(); g.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.10 * ((i + j) % 3) / 2) + ')'; g.fill();
      }
      path(0.8); g.strokeStyle = 'rgba(10,16,26,.55)'; g.lineWidth = 1; g.stroke(); path(0); g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 0.8; g.stroke();
      ball(g, rays[0][0][0], rays[0][0][1], 3, 'rgba(255,255,255,.7)');
      if (!calm) for (i = 0; i < 90; i++) { // dirt and leaves
        var vx = Math.sin(i * 12.9 + s.ph[4]) * 230, vy = -90 - (i * 37 % 170), x = 240 + vx * t, y = 175 + vy * t + 210 * t * t;
        g.save(); g.translate(x, y); g.rotate(i + t * (i % 7 - 3) * 3); g.fillStyle = ['#4f9638', '#e8b93a', '#7a5836', '#3a7a2c', '#a98050'][i % 5]; g.beginPath(); g.ellipse(0, 0, 1.6 + i % 3, 0.8 + i % 2 * 0.5, 0, 0, 6.2832); g.fill(); g.restore();
      }
      if (t < 0.16 && !calm) { g.fillStyle = 'rgba(255,255,255,' + (1 - t / 0.16) + ')'; g.fillRect(0, 0, W, VIEW + 8); }
      g.restore();
    }
    function pointer(g, b) { // brackets around the far runway
      g.strokeStyle = 'rgba(20,30,60,.6)'; g.lineWidth = 2.2;
      for (var n = 0; n < 2; n++) {
        g.beginPath();
        [[-1, b.top, 1], [1, b.top, 1], [-1, b.bottom, -1], [1, b.bottom, -1]].forEach(function (k) { var x = b.x + k[0] * b.w; g.moveTo(x - k[0] * 6, k[1]); g.lineTo(x, k[1]); g.lineTo(x, k[1] + k[2] * 5); });
        g.stroke(); g.strokeStyle = '#ffd447'; g.lineWidth = 1.1;
      }
    }

    var quality = 1;
    function draw(ctx, s, w, mark, shake) {
      if (lost) return false;
      var c = ctx.canvas, k = c.width / W;
      if (Math.abs(k - plateK) > 0.01) paintPanel(k);
      sizeWorld(Math.max(1, Math.min(k, 3) * quality));
      drawWorld(s, w);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
      if (shake[0] || shake[1]) { ctx.fillStyle = '#0c0f16'; ctx.fillRect(0, 0, c.width, c.height); }
      ctx.setTransform(k, 0, 0, k, shake[0] * k, shake[1] * k);
      ctx.drawImage(world, 0, 0, W, VIEW);
      if (mark) pointer(ctx, mark);
      if (s.stage === 'rollout') smoke(ctx, s);
      if (s.stage === 'crashed') crash(ctx, s);
      drawPanel(ctx, s);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      return true;
    }

    // Small course indicators for the instructions
    function mini(c, loc, gs) {
      c.width = c.height = 232; var g = c.getContext('2d'), i; g.setTransform(4, 0, 0, 4, 116, 116);
      ball(g, 0, 0, 28, grad(g, -20, -20, 20, 20, ['#98a3b3', '#4c5563', '#262c36', '#5b6574'])); ball(g, 0, 0, 26, '#07090d');
      var q = g.createRadialGradient(0, -6, 2, 0, 0, 26); q.addColorStop(0, '#1b212a'); q.addColorStop(1, '#0a0c11'); ball(g, 0, 0, 25.4, q);
      for (i = 1; i <= 4; i++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { ball(g, d[0] * i * 5, d[1] * i * 5, 0.8, '#aeb8c6'); });
      g.beginPath(); g.arc(0, 0, 3.8, 0, 6.2832); g.strokeStyle = '#f4f6f8'; g.lineWidth = 0.8; g.stroke();
      var nx = loc * 20, ny = -gs * 20, hy = Math.sqrt(625 - nx * nx) - 0.8, hx = Math.sqrt(625 - ny * ny) - 0.8;
      stroke(g, -hx, ny, hx, ny, gs ? '#ffd447' : '#ffffff', 1.9); stroke(g, nx, -hy, nx, hy, loc ? '#ffd447' : '#ffffff', 1.9);
      g.fillStyle = '#ffd447'; g.beginPath();
      if (loc) { g.moveTo(5.4, -3.4); g.lineTo(9.6, 0); g.lineTo(5.4, 3.4); } if (gs) { g.moveTo(-3.4, -5.4); g.lineTo(0, -9.6); g.lineTo(3.4, -5.4); }
      g.fill();
    }

    return { draw: draw, mini: mini, repaint: function () { plateK = 0; }, soften: function () { if (scale <= 1) return false; quality *= 0.7; return true; }, sharpen: function () { quality = 1; }, world: world };
  };
})();
