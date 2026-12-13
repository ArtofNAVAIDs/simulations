/* Generic HSI-style aircraft indicator - Art of Navaids
 * Plain JavaScript, no libraries. Reusable in any sim (TACAN, VOR): it only draws what it is given.
 *
 *   window.drawHSI(ctx, W, H, {
 *     hdg:  aircraft heading, deg (compass card turns so this is under the top index)
 *     brg:  bearing to the station, deg (bearing pointer head; its tail shows the radial). null = no bearing
 *     crs:  selected course, deg (course arrow and CRS window)
 *     dev:  course deviation, deg (+ = course is to the right, bar moves right)
 *     to:   true = TO, false = FROM, null = no TO/FROM arrow
 *     flag: true shows the striped flag (also shown when brg is null)
 *     dme:  text for the DME window ('---' = blank)
 *     devFull: deviation for full scale (second dot), default 10 deg
 *   })
 * The drawing is laid out on a 220 x 220 grid and scaled to fit W x H (canvas units).
 */
(function () {
  'use strict';
  function d2r(d) { return d * Math.PI / 180; }
  function pad3(v) { v = Math.round(((v % 360) + 360) % 360) % 360; return (v < 10 ? '00' : v < 100 ? '0' : '') + v; }
  function drawHSI(ctx, W, H, o) {
    var i, s = Math.min(W, H) / 220, cx = 110, cy = 114, hdg = o.hdg, flag = !!o.flag || o.brg === null || o.brg === undefined;
    var crs = o.crs || 0, devFull = o.devFull || 10;
    var ci = flag || o.to === null || o.to === undefined ? null : { to: o.to, dev: o.dev || 0 };
    ctx.clearRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2 - 110 * s, H / 2 - 110 * s); ctx.scale(s, s);
    function rr(x, y, w, h, rad) { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); }
    function knob(x, y, lbl, lx) {
      var kg = ctx.createRadialGradient(x - 4, y - 4, 2, x, y, 17); kg.addColorStop(0, '#4b5058'); kg.addColorStop(1, '#16191d');
      ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(x, y, 16, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#5d636c'; ctx.lineWidth = 1;
      for (var k = 0; k < 32; k++) { var ka = k * Math.PI / 16; ctx.beginPath(); ctx.moveTo(x + Math.cos(ka) * 13, y + Math.sin(ka) * 13); ctx.lineTo(x + Math.cos(ka) * 16, y + Math.sin(ka) * 16); ctx.stroke(); }
      ctx.fillStyle = '#c9ced6'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, lx, y - 22);
    }
    function win(x, y, val, unit, col) {
      ctx.fillStyle = '#050607'; rr(x, y, 44, 20, 3); ctx.fill(); ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = col; ctx.font = '700 15px ui-monospace, Consolas, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(val, x + 22, y + 10.5);
      ctx.fillStyle = '#c9ced6'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.fillText(unit, x + 22, y + 28);
    }
    // bezel and screws
    var g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#3a3f46'); g.addColorStop(1, '#1d2025');
    ctx.fillStyle = g; rr(2, 2, 216, 216, 18); ctx.fill();
    [[9, 112], [211, 112]].forEach(function (p) {
      ctx.fillStyle = '#0c0e11'; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0] - 2.5, p[1] - 1); ctx.lineTo(p[0] + 2.5, p[1] + 1); ctx.stroke();
    });
    // face
    ctx.fillStyle = '#5b6069'; ctx.beginPath(); ctx.arc(cx, cy, 90, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#0b0d10'; ctx.beginPath(); ctx.arc(cx, cy, 87.5, 0, 2 * Math.PI); ctx.fill();
    // compass card: aircraft heading under the top index
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-d2r(hdg));
    ctx.strokeStyle = '#f2f4f7';
    for (i = 0; i < 360; i += 5) {
      var a = d2r(i), lg = i % 10 === 0, r0 = lg ? 74 : 79;
      ctx.lineWidth = lg ? 2 : 1.2;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); ctx.lineTo(Math.sin(a) * 86, -Math.cos(a) * 86); ctx.stroke();
    }
    var LBL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    ctx.fillStyle = '#f2f4f7'; ctx.font = '700 13px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < 360; i += 30) { ctx.save(); ctx.rotate(d2r(i)); ctx.fillText(LBL[i] || String(i / 10), 0, -64); ctx.restore(); }
    ctx.restore();
    // lubber line (heading index) and fixed 45 degree marks
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(cx, cy - 76); ctx.lineTo(cx - 6, cy - 88); ctx.lineTo(cx + 6, cy - 88); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    [45, 90, 135, 180, 225, 270, 315].forEach(function (m) { var a = d2r(m); ctx.beginPath(); ctx.moveTo(cx + Math.sin(a) * 88, cy - Math.cos(a) * 88); ctx.lineTo(cx + Math.sin(a) * 94, cy - Math.cos(a) * 94); ctx.stroke(); });
    // course arrow, deviation dots and bar, TO/FROM (they turn with the card)
    var CC = '#4fc3f7';
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(d2r(crs - hdg));
    ctx.fillStyle = '#ffffff';
    [-2, -1, 1, 2].forEach(function (k) { ctx.beginPath(); ctx.arc(k * 14, 0, 2.6, 0, 2 * Math.PI); ctx.fill(); });
    ctx.strokeStyle = CC; ctx.fillStyle = CC; ctx.lineWidth = 3.5; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(0, -46); ctx.lineTo(0, -32); ctx.stroke();                 // head shaft
    ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(-6, -46); ctx.lineTo(6, -46); ctx.closePath(); ctx.fill();   // arrowhead
    ctx.beginPath(); ctx.moveTo(0, 32); ctx.lineTo(0, 58); ctx.stroke();                    // tail
    var dx = ci ? Math.max(-1, Math.min(1, ci.dev / devFull)) * 28 : 0;
    ctx.beginPath(); ctx.moveTo(dx, -29); ctx.lineTo(dx, 29); ctx.stroke();                 // deviation bar
    if (ci) {                                                                                // TO / FROM arrow
      ctx.save(); ctx.translate(15, ci.to ? -16 : 16); if (!ci.to) ctx.rotate(Math.PI);
      ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(-5, 3); ctx.lineTo(5, 3); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    // bearing pointer: head at the indicated bearing to the TACAN, tail on the radial; parked when flagged
    var nb = flag ? hdg + 90 : o.brg;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(d2r(nb - hdg));
    [['rgba(0,0,0,.55)', 1.2], ['#ffd23f', 0]].forEach(function (pp) {
      ctx.save(); ctx.translate(pp[1], pp[1]); ctx.fillStyle = pp[0]; ctx.strokeStyle = pp[0];
      ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(7, -68); ctx.lineTo(-7, -68); ctx.closePath(); ctx.fill();   // head
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -68); ctx.lineTo(0, -62); ctx.stroke();
      ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-3.5, 62); ctx.lineTo(-3.5, 84); ctx.moveTo(3.5, 62); ctx.lineTo(3.5, 84); ctx.stroke();  // split tail
      ctx.restore();
    });
    ctx.restore();
    // aircraft symbol (fixed): the nose points to the top index
    ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx, cy - 11); ctx.lineTo(cx, cy + 11); ctx.moveTo(cx - 11, cy - 2); ctx.lineTo(cx + 11, cy - 2); ctx.moveTo(cx - 5, cy + 9); ctx.lineTo(cx + 5, cy + 9); ctx.stroke();
    // flag window
    ctx.save(); rr(cx - 50, cy + 22, 26, 12, 2); ctx.clip();
    ctx.fillStyle = flag ? '#d62728' : '#16191d'; ctx.fillRect(cx - 50, cy + 22, 26, 12);
    if (flag) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; for (i = -14; i < 36; i += 8) { ctx.beginPath(); ctx.moveTo(cx - 50 + i, cy + 34); ctx.lineTo(cx - 50 + i + 12, cy + 22); ctx.stroke(); } }
    ctx.restore();
    ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; rr(cx - 50, cy + 22, 26, 12, 2); ctx.stroke();
    // windows: DME distance left blank (azimuth only), selected course
    win(14, 13, o.dme === undefined ? '---' : o.dme, 'NM', o.dme ? '#ffb347' : '#7a5a14');
    win(162, 13, pad3(crs), 'CRS', '#ffb347');
    knob(22, 198, 'HDG', 22); knob(198, 198, 'CRS', 198);
    ctx.restore();
  }
  window.drawHSI = drawHSI;
})();
