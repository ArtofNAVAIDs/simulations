# TACAN Azimuth Simulation (HTML version)

Four files plus the shared indicator, no build step, no libraries. Same structure as the Localizer and Glide Slope sims.

- Files: `index.html`, `style.css`, `app.js` (simulation), `hsi.js` (generic aircraft indicator, same as `vor/hsi.js`) and `lessons.js` (guided lessons).
- Test locally: double-click `index.html` (any modern browser).
- Loads the shared `../common/zonebox.js` (labeled orange box in the lessons) and `../common/sim-fit.js` (Full screen button, full-screen fit and the small-screen note).
- Publish: open a pull request. Merging it into `main` makes it live. Raise the `?v=` number of a changed file in `index.html`.

Model (simplified): the pattern rotates clockwise; field toward compass direction psi is
`1 + m15 cos(psi - rho + e15) + m135 cos(9 (psi - rho + e135))`, rho = direction of the 15 Hz maximum.
NRB when the 15 Hz maximum points east, ARBs every 40 deg after it. Phase from the NRB to the positive
crossover of the 15 Hz wave = bearing to the TACAN (radial + 180), as in the original Flash sim.
Coarse (15 Hz) picks the 40 deg sector, fine (135 Hz) gives the bearing within it, so a 15 Hz phase
error beyond 20 deg gives a 40 deg bearing error.

Tuning (top of `app.js`): `SPEEDS` (seconds per revolution on screen), `DEFAULT_RADIAL`, `PAIRS_PER_REV`.
Control ranges and steps are in `CONTROLS`; tooltip definitions are in `TIPS`.
Guided lessons: `LESSONS` in `lessons.js` (lessons 1 and 2 follow the original Flash lesson).
