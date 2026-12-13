# TACAN Azimuth Simulation (HTML version)

Four files, no build step, no libraries. Same structure as the Localizer and Glide Slope sims.

- Files: `index.html`, `style.css`, `app.js` (simulation) and `lessons.js` (guided lessons).
- Test locally: double-click `index.html` (any modern browser).
- Publish: commit and push in GitHub Desktop. The old Flash page (Ruffle) is `index_backup.html`; `TACAN.swf` and `ruffle/` can be deleted once this is final.

Model (simplified): the pattern rotates clockwise; field toward compass direction psi is
`1 + m15 cos(psi - rho + e15) + m135 cos(9 (psi - rho + e135))`, rho = direction of the 15 Hz maximum.
NRB when the 15 Hz maximum points east, ARBs every 40 deg after it. Phase from the NRB to the positive
crossover of the 15 Hz wave = bearing to the TACAN (radial + 180), as in the original Flash sim.
Coarse (15 Hz) picks the 40 deg sector, fine (135 Hz) gives the bearing within it, so a 15 Hz phase
error beyond 20 deg gives a 40 deg bearing error.

Tuning (top of `app.js`): `SPEEDS` (seconds per revolution on screen), `DEFAULT_RADIAL`, `PAIRS_PER_REV`.
Control ranges and steps are in `CONTROLS`; tooltip definitions are in `TIPS`.
Guided lessons: `LESSONS` in `lessons.js` (lesson 1 follows the original Flash lesson).
