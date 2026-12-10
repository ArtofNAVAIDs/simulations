# Localizer Simulation (HTML version)

Three files: `index.html`, `style.css`, `app.js`. No build step, no libraries.

- Test locally: double-click `index.html` (any modern browser).
- Publish: copy the three files into the `localizer/` folder of the GitHub Pages repo (replacing the old Flash page), commit and push in GitHub Desktop.

Defaults: single frequency 14 element array, observation point ±35° (1° steps plus the ±2.5° EoC), EoC 2.5°.
Colors: CSB #1A9940, SBO #1A52AD, resultant #007A81.

Tuning (top of `app.js`): `EOC`, `EDGE_DDM`, `ANGLE_MAX`, `RF_CURVE` (RF level vs azimuth), `DDM_CURVE` (nominal DDM vs azimuth), `VEC_DB_SCALE` (vector shrink), `DB_RANGE` (polar dB scale), `EXAG` (polar drawing), `FLAG_SDM`.
Control ranges and steps are in `CONTROLS`; tooltip definitions are in `TIPS`.
