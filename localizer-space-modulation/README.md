# Localizer Space Modulation (HTML version)

Spun off from `../localizer-pattern/` (Localizer RF Pattern Development). Same design scheme as `../localizer/`.

What it shows: one antenna pair radiating CSB and SBO with 90 Hz and 150 Hz sidebands.
- SBO feed vs CSB: Normal (SBO 90° from CSB) or Quadrature (what techs call putting the system in quad).
- Pattern: CSB and SBO RF patterns together (SBO drawn at 50% of CSB).
- Observation point A (optional B): 90 Hz, 150 Hz and detected audio, depths, DDM, SDM.
- Phasor panel: at the feedpoint, at the point (path delay/advance), superposition, resultants with DDM.

Shares `app.js` / `style.css` with `../localizer-pattern/`; `<body data-mode="mod">` selects this mode.
Tuning (top of `app.js`): `CSB_MOD` (20% per tone), `SBO_SB` (SBO sideband per tone vs carrier, teaching value), `SBO_LEVEL`.
Bump the `?v=` number on the `app.js` and `style.css` links in `index.html` after each change.
