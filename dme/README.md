# Distance Measuring Equipment (DME) Simulation (HTML version)

Four files, no build step, no libraries. Same structure as the TACAN Azimuth sim.

- Files: `index.html`, `style.css`, `app.js` (simulation) and `lessons.js` (guided lessons).
- Loads the shared `../common/zonebox.js` (labeled orange box in the lessons) and `../common/sim-fit.js` (Full screen button, full-screen fit and the small-screen note).
- Test locally: double-click `index.html` (any modern browser).
- Publish: open a pull request. Merging it into `main` makes it live. Raise the `?v=` number of a changed file in `index.html`.

Model: the aircraft sends an interrogation pair (X 12 us, Y 36 us apart). It reaches the DME after
slant range x 6.18 us. The transponder waits the reply delay (X 50 us, Y 56 us, first pulse to first
pulse) and replies (X 12 us, Y 30 us apart). The aircraft measures the total time, subtracts the nominal
delay for the mode and divides by 12.36 us per NM. A reply delay error of d us gives d / 12.36 NM of error.
Slant range = sqrt(ground distance^2 + height^2). Channel math: interrogation = 1024 + N MHz; reply is
63 MHz below (X low band, Y high band) or above (X high band, Y low band); VHF pairing for channels
17 to 59 and 70 to 126, Y adds 0.05 MHz.

Sim-only assumptions: the aircraft decoder accepts reply spacing within +/-1 us of nominal
(`DECODE_WIN`); each aircraft tracks at 27 ppps; replies stop at 5400 ppps (`MAX_REPLIES`); other aircraft have fixed pseudo-random distances so AGR
(closest 200, `MAX_REPLIES` / `TRACK_PPPS`) is repeatable; radio line of sight is 1.23 x sqrt(altitude in ft) + 7 NM.

Signal priority: ident, then replies, then squitter. A real Morse dot (0.1 s) is far longer than one sweep, so a
sweep is either all ident (receiver off, 2700 ppps, aircraft on memory) or has no ident. An ident sweep comes
after 30 s and at least `IDENT_MIN_SWEEPS` normal sweeps, or when "Hear" is pressed. Squitter is blanked for
56 us after a decoded interrogation (`SQ_BLANK`).

Search and track view: one row per whole sweep. The range gate moves out (search), stops on a pulse (check),
locks after `NEED_HITS` in a row (track) and holds the distance for `MEM_SWEEPS` sweeps without a reply (memory).
The gate width, these counts and `ROW_SPEEDS` are sim-only; a real search uses far more sweeps.

Step by step: `STEPS`, `eventTimes()` and `caption()` hold the five events and their captions.

Tuning (top of `app.js`): `SPEEDS` (us of real time per second on screen), `DEF` (starting aircraft
position, traffic and channel), `SEARCH_SWEEPS`, `HISTORY`. Control ranges and steps are in `CONTROLS`;
tooltip definitions are in `TIPS`.

Guided lessons: each step's `t` lists what the pulsing orange box points at. `at:<name>|<label>` boxes a
spot drawn on a canvas with the shared labeled box (`../common/zonebox.js`); the places are in `region()` in `app.js`.
