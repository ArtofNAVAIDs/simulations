# Conventional VOR Simulation (HTML version)

Four files plus the shared indicator, no build step, no libraries. Same structure as the TACAN Azimuth sim.

- Files: `index.html`, `style.css`, `app.js` (simulation), `hsi.js` (generic aircraft indicator, same as `tacan/hsi.js`) and `lessons.js` (guided lessons).
- Test locally: double-click `index.html` (any modern browser).
- Loads the shared `../common/zonebox.js` (labeled orange box in the lessons) and `../common/sim-fit.js` (Full screen button, full-screen fit and the small-screen note).
- Publish: open a pull request. Merging it into `main` makes it live. Raise the `?v=` number of a changed file in `index.html`.

Model: goniometer angle rho; SB1 = sin(rho) on the NW-SE pair, SB2 = -cos(rho) on the NE-SW pair; north loops
strapped right (0 deg), south loops strapped left (180 deg). The field toward azimuth psi is the RF phasor sum
`C e^(j phiC) + C m e^(j phi) [g1 cos(psi - 315) + g2 cos(psi - 45)]` (phiC = -90 deg with the quad piece in,
phi = sideband phase). With no errors this is the limacon `C (1 + m cos(psi - t))`, t = rho - 135, which turns
clockwise. The receiver takes the 30 Hz component of |E| (the variable) and compares it with the reference, which
peaks when the limacon maximum points to magnetic north. The lag is the radial.

Center tile: radiation pattern (default) or block diagram with live RF phasors at each loop (quadrature check).
The pattern drawing exaggerates the sideband pattern and limacon depth 2x (`EXAG`); the numbers are not exaggerated.

Graph tile: detected 30 Hz view (default) or signal path view (carrier feed, sideband feed, signal at the aircraft, detection).
Both views, the pattern clock and the boxes above the graph use `cyclePos()`: degrees from the reference positive crossover.
The signal path view draws fewer RF and subcarrier cycles than reality and a larger frequency swing (`SUB_CYCLES`, `SUB_SWING`, `RF_CYCLES`).

Tuning (top of `app.js`): `SPEEDS`, `DEFAULT_RADIAL`, `ID_EVERY` (ident keying, 7.5 s), `FLAG_MOD`, `EXAG`.
Control ranges and steps are in `CONTROLS`; tooltip definitions are in `TIPS`.
