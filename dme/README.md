# Distance Measuring Equipment (DME) Simulation (HTML version)

Four files, no build step, no libraries. Same structure as the TACAN Azimuth sim.

- Files: `index.html`, `style.css`, `app.js` (simulation) and `lessons.js` (guided lessons, placeholder for now).
- Loads the shared `../common/sim-fit.js` (Full screen button and full-screen fit).
- Test locally: double-click `index.html` (any modern browser).
- Publish: commit and push in GitHub Desktop.

Model: the aircraft sends an interrogation pair (X 12 us, Y 36 us apart). It reaches the DME after
slant range x 6.18 us. The transponder waits the reply delay (X 50 us, Y 56 us, first pulse to first
pulse) and replies (X 12 us, Y 30 us apart). The aircraft measures the total time, subtracts the nominal
delay for the mode and divides by 12.36 us per NM. A reply delay error of d us gives d / 12.36 NM of error.
Slant range = sqrt(ground distance^2 + height^2). Channel math: interrogation = 1024 + N MHz; reply is
63 MHz below (X low band, Y high band) or above (X high band, Y low band); VHF pairing for channels
17 to 59 and 70 to 126, Y adds 0.05 MHz.

Sim-only assumptions: the aircraft decoder accepts reply spacing within +/-1 us of nominal
(`DECODE_WIN`); each aircraft tracks at 27 ppps; other aircraft have fixed pseudo-random distances so AGR
(closest 100) is repeatable; radio line of sight is 1.23 x sqrt(altitude in ft) + 7 NM.

Tuning (top of `app.js`): `SPEEDS` (us of real time per second on screen), `DEF` (starting aircraft
position, traffic and channel), `SEARCH_SWEEPS`, `HISTORY`. Control ranges and steps are in `CONTROLS`;
tooltip definitions are in `TIPS`.
