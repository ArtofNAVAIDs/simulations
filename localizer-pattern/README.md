# Localizer RF Pattern Development (HTML version)

Replaces the Flash `Localizer_Antenna_Pattern.swf`. Folder name stays `localizer-pattern/` so existing links keep working.
Same design scheme as `../localizer/`. The old Ruffle page is kept as `index_backup.html`.

What it shows: one antenna pair of the 14 element single frequency LPDA array radiating RF only (CW, no modulation).
- CSB RF only | SBO RF only: the pair fed 0°/0° (in phase) or 0°/180° (out of phase).
- Pair slider 1-7 plus **All** (all 7 pairs at their distribution amplitudes: the composite array pattern; also click an antenna or a distribution table column).
- Pattern Linear | dB switch. dB is a rectangular chart, ±40°, 0 to −30 dB, like JO 6750.49B Fig 2-11.
- Observation point A (drag it on the plot), optional point B, with left antenna, right antenna and resultant shown as waves or as phasors (Waves | Phasors switch in each point panel; the RF page only).
- Distribution table, optional "Scale by distribution amplitude".

The CSB + SBO with modulation view lives in `../localizer-space-modulation/`.
Both pages share the same `app.js` and `style.css` (copies in each folder); `<body data-mode="rf">` or `"mod"` picks the mode.
If you change one copy, copy it to the other folder too, or let them diverge on purpose.
Diverged on purpose (Dec 12): the RF copy has the Waves | Phasors view (`drawPhasorTile`, `state.view`), guarded by MODE === "rf" so it is safe to copy across.

Tuning (top of `app.js`): `FREQ_MHZ` (110 MHz, λ ≈ 107.3 in), `HALF` (antenna distance from centerline, inches),
`CSB_AMP`, `SBO_AMP`, `ELEMENT_EXP` (element pattern cos^n; 4 fits the JO 6750.49B Fig 2-11 chart). Composite SBO is scaled (`SBO_K`) so its ±5° peak meets the CSB, as in that chart. Tooltip text is in `TIPS`.
Bump the `?v=` number on the `app.js` and `style.css` links in `index.html` after each change so browsers reload them.
