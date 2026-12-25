# Localizer Simulation (HTML version)

Four files, no build step, no libraries.

- Files: `index.html`, `style.css`, `app.js` (simulation) and `lessons.js` (guided lessons).
- Test locally: double-click `index.html` (any modern browser).
- Loads the shared `../common/zonebox.js` (labeled orange box in the lessons) and `../common/sim-fit.js` (Full screen button, full-screen fit and the small-screen note).
- Publish: open a pull request. Merging it into `main` makes it live. Raise the `?v=` number of a changed file in `index.html`.

Defaults: single frequency 14 element array, observation point ±35° (1° steps plus the ±2.5° EoC), EoC 2.5°.
Colors: CSB #1A9940, SBO #1A52AD, resultant #007A81. Clearance (dual frequency): CSB #E3171F, SBO #8000FF, resultant #AD409F.

Dual frequency 14/10: patterns and DDM in the `DF_*` arrays, capture point `CP` = 8°.
The receiver blends the two transmitters by their share of carrier power (capture effect). The course DDM curve (for a 3.0° course) is stretched ×5/3 in azimuth (`DF_CRS_STRETCH`) for a 5° course.

Tuning (top of `app.js`): `EOC`, `EDGE_DDM`, `ANGLE_MAX`, `RF_CURVE` (RF level vs azimuth), `DDM_CURVE` (nominal DDM vs azimuth), `VEC_DB_SCALE` (phasor shrink), `DB_RANGE` (polar dB scale), `EXAG` (polar drawing), `FLAG_SDM`.
Control ranges and steps are in `CONTROLS`; tooltip definitions are in `TIPS`.

Guided lessons: edit the `LESSONS` list in `lessons.js` (each step has a target selector, a heading and text, plus an optional `zone`: a labeled pulsing orange box around one spot, drawn by `../common/zonebox.js`).
Monitor: Category I tolerances in the `MON` table at the top of `app.js` (RF level as voltage %, widths as DDM at fixed monitor points).
