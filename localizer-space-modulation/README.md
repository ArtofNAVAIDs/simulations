# Localizer Space Modulation (HTML version)

Spun off from `../localizer-pattern/` (Localizer RF Pattern Development). Same design scheme as `../localizer/`.

What it shows: the whole 14 element array radiating CSB and SBO with 90 Hz and 150 Hz sidebands. Always the full array: the pair selector is hidden (`DEFAULTS.pair = ALL` when MODE is mod; the markup stays because app.js reads its ids). Single pairs live on the RF Pattern Development page.
- SBO feed vs CSB: Normal (SBO 90° from CSB) or Quadrature (what techs call putting the system in quad).
- Pattern: CSB and SBO RF patterns together, Polar by default (Rectangular switch: dB chart).
- Observation point A (optional B): the detected audio, depths, DDM, SDM and receiver status. A depth below zero shows a dash.
- Phasor panel: at the feedpoint, at the point (path delay/advance), phasor addition, resultants with DDM.

Shares `app.js` / `style.css` with `../localizer-pattern/`; `<body data-mode="mod">` selects this mode.
Tuning (top of `app.js`): `CSB_MOD` (20% per tone), `SBO_SB` (SBO sideband per tone vs carrier, teaching value), `SBO_LEVEL`.
Colors: resultants are dark navy (#10205A) on this page, not the teal of the other sims, so they stand apart from the cyan right antenna. Past 50% depth the detected wave is cut at dashed lines and marked "Off scale".
Bump the `?v=` number on the `app.js` and `style.css` links in `index.html` after each change.

## 14/10 dual frequency (optional)
The "Single frequency | 14/10 dual frequency" switch at the top swaps in the dual frequency 14 element array (course + clearance on the same antennas, spacings 32.25 to 595.0 in from centerline). A Carrier switch picks Course or Clearance; the clearance is drawn 10 dB below the course (CSB peak at −10 dB). Why 14/10: all 14 antennas radiate the course, only the inner 10 radiate the clearance. Clearance is drawn red (CSB) and violet (SBO), as in the Localizer sim. The lessons stay single frequency.

## Guided lesson
`lessons.js` + `lessons.css` (same panel as `../localizer/`) add a "Guided lesson" button; the lesson set is picked by `data-mode`.
