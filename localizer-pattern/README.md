# Localizer RF Pattern Development (HTML version)

Replaces the Flash `Localizer_Antenna_Pattern.swf`. Folder name stays `localizer-pattern/` so existing links keep working.
Same design scheme as `../localizer/`.

What it shows: one antenna pair of the 14 element single frequency LPDA array radiating RF only (CW, no modulation).
- CSB RF only | SBO RF only: the pair fed 0°/0° (in phase) or 0°/180° (out of phase).
- Pair slider 1-7 plus **All** (all 7 pairs at their distribution amplitudes: the composite array pattern; also click an antenna or a distribution table column).
- Pattern Polar | Rectangular switch. Rectangular is a dB chart, ±40°, 0 to −30 dB.
- Observation point A (drag it on the plot), optional point B, with left antenna, right antenna and resultant shown as waves or as phasors (Waves | Phasors switch in each point panel; the RF page only).
- Distribution table, optional "Scale by distribution amplitude".

The CSB + SBO with modulation view lives in `../localizer-space-modulation/`.
Both pages share the same `app.js` and `style.css` (copies in each folder); `<body data-mode="rf">` or `"mod"` picks the mode.
If you change one copy, copy it to the other folder too, or let them diverge on purpose.
Diverged on purpose (Dec 12): the RF copy has the Waves | Phasors view (`drawPhasorTile`, `state.view`), guarded by MODE === "rf" so it is safe to copy across.

Tuning (top of `app.js`): `FREQ_MHZ` (110 MHz, λ ≈ 107.3 in), `HALF` (antenna distance from centerline, inches),
`CSB_AMP`, `SBO_AMP`, `ELEMENT_EXP` (element pattern cos^n). Composite SBO is scaled (`NORM`) so its ±5° peak meets the CSB. Tooltip text is in `TIPS`.
Bump the `?v=` number on the `app.js` and `style.css` links in `index.html` after each change so browsers reload them.

## 14/10 dual frequency (optional)
The "Single frequency | 14/10 dual frequency" switch at the top swaps in the dual frequency 14 element array (course + clearance on the same antennas, spacings 32.25 to 595.0 in from centerline). A Carrier switch picks Course or Clearance. Why 14/10: all 14 antennas radiate the course, only the inner 10 radiate the clearance. Clearance is drawn red (CSB) and violet (SBO), as in the Localizer sim. The lessons stay single frequency.

## Guided lesson
`lessons.js` + `lessons.css` (same panel as `../localizer/`) add a "Guided lesson" button; the lesson set is picked by `data-mode`. The same `lessons.js` is used in `../localizer-space-modulation/`: keep both copies identical.
