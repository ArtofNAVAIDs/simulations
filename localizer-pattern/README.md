# Localizer Array Phasor Lab (HTML version)

Folder name stays `localizer-pattern/` so existing links keep working.

Replaces the Flash `Localizer_Antenna_Pattern.swf`. Three files, no build step, no libraries.
Same design scheme as `../localizer/`.

- Files: `index.html`, `style.css`, `app.js`. The old Ruffle page is kept as `index_backup.html`.
- Test locally: double-click `index.html` (any modern browser).
- Publish: commit and push in GitHub Desktop.

What it shows: one antenna pair of the 14 element single frequency LPDA array.
- CSB RF only | SBO RF only: CW pattern with the pair fed 0°/0° (in phase) or 0°/180° (out of phase).
- CSB + SBO with modulation: carrier, 90 Hz and 150 Hz sidebands. SBO fed in quadrature (90°, or 0° to show why).
  Phasor panel: feedpoint, at the point (path delay/advance), superposition, resultants with DDM/SDM.
- Pair slider 1-7 (also click an antenna or a distribution table column).
- Two draggable observation points (A, B) with left antenna, right antenna and resultant waves, path difference, phase and resultant level.
- Distribution table (amplitude and phase), with optional "Scale by distribution amplitude".

Tuning (top of `app.js`): `FREQ_MHZ` (110 MHz, λ ≈ 107.3 in), `HALF` (antenna distance from centerline in inches,
from the 14 element LPDA figure), `CSB_AMP`, `SBO_AMP`, `ELEMENT_EXP` (element pattern cos^n), `CSB_MOD` (20% per tone), `SBO_SB` (SBO sideband per tone vs carrier, teaching value). Tooltip text is in `TIPS`.
Colors: CSB #1A9940, SBO #1A52AD, resultant #007A81, left antenna #C2410C, right antenna #7C3AED, point A #78350F, point B #B8860B.
