# Glide Slope Simulation (HTML version)

Four files, no build step, no libraries. Same structure as the localizer sim.

- Files: `index.html`, `style.css`, `app.js` (simulation) and `lessons.js` (guided lessons).
- Test locally: double-click `index.html` (any modern browser).
- Loads the shared `../common/zonebox.js` (labeled orange box in the lessons) and `../common/sim-fit.js` (Full screen button, full-screen fit and the small-screen note).
- Publish: open a pull request. Merging it into `main` makes it live. Raise the `?v=` number of a changed file in `index.html`.

Model: image arrays above a flat, perfectly reflecting ground plane. Each antenna radiates sin(k h sin(theta)).
- Null reference: CSB lower (h), SBO upper (2h).
- Sideband reference: CSB lower (h/2), SBO lower and upper (3h/2), 180 deg apart.
- Capture effect: h, 2h, 3h. CSB lower 1 : middle 0.5 at 180 deg; SBO lower 0.5 (180) : middle 1 : upper 0.5 (180);
  clearance (150 Hz only, own carrier) lower 1 : upper 1. Same feeds as the original Flash sim.

Tuning (top of `app.js`): `PATH` (3.00 deg), `WIDTH` (0.70 deg between the 75 uA points), `FREQ_MHZ`, `CP_NOM` (capture point),
`CLR_MOD_NOM`, `FLAG_SDM`, `OBS_MIN/OBS_STEP`, `SCALES` (the 6, 9 and 12 deg pattern scales: extent and angle exaggeration; OBS_MAX follows the scale). SBO gain is calibrated at load so the nominal width is `WIDTH`.
Monitor limits: `MON` table at the top of `app.js` (alarm points from the GS standards; prealarms are teaching values).
Tooltip definitions: `TIPS`. Guided lessons: `LESSONS` in `lessons.js`.
