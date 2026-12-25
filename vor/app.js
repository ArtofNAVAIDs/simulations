/* Conventional VOR Simulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model
 * --------------
 * Goniometer angle rho. Sideband 1 (SB1) = sin(rho) feeds the NW-SE pair, sideband 2 (SB2) = -cos(rho)
 * feeds the NE-SW pair. The north loops are strapped right (radiate in phase with their feed), the south
 * loops strapped left (180 deg), so each pair radiates a figure eight, + toward its north loop.
 * The field toward compass direction psi is the RF phasor sum
 *     E = C e^(j phiC) + C m e^(j phi) [ g1 cos(psi - 315) + g2 cos(psi - 45) ]
 * with g1 = sin(rho), g2 = -cos(rho), phiC = 0 (or -90 deg with the quadrature piece in: the extra line
 * delays the carrier), phi = sideband phase error. With no errors |E| = C (1 + m cos(psi - t)), t = rho - 135: a limacon whose maximum
 * points toward azimuth t and turns clockwise 30 times a second.
 * The receiver amplitude detects |E| and keeps its 30 Hz component (the variable). The 30 Hz reference
 * (FM on the 9960 Hz subcarrier) peaks when the limacon maximum points to magnetic north (t = 0).
 * The variable lags the reference by the radial.
 */
(function () {
  'use strict';

  // ---- Tunable constants -------------------------------------------------
  var CYCLE_MS = 1000 / 30;           // one rotation: 33.3 ms
  var SPEEDS = [6, 12, 24];           // seconds per revolution on screen (slow motion), as in the TACAN sim
  var SPEED_NOM = 1;                  // index into SPEEDS (12 s)
  var DEFAULT_RADIAL = 90;            // aircraft starts east of the VOR
  var IDENT_CODE = 'TST';             // example three-letter identifier
  var ID_EVERY = 7500;                // ident keyed about every 7.5 s (4 times every 30 s)
  var FLAG_MOD = 3;                   // below this modulation (%) the receiver has no usable signal: flag
  var EXAG = 2;                       // pattern drawing only: sideband pattern and limacon depth drawn 2x so they are easy to see
  var SUB_CYCLES = 48;                // signal path drawing only: 9960 Hz cycles drawn in one 30 Hz cycle (332 in reality)
  var SUB_SWING = 0.6;                // signal path drawing only: fraction the drawn subcarrier frequency swings at the standard deviation (0.048 in reality)
  var RF_CYCLES = 170;                // signal path drawing only: RF cycles drawn in one 30 Hz cycle (millions in reality)
  var PEAK_WIN = 15;                  // degrees either side of a 30 Hz peak in which the peak markers light up
  var COLORS = { ref: '#1A9940', vari: '#1A52AD', res: '#007A81', obs: '#78350F', hi: '#C2410C', ink: '#1b2430', gold: '#B8860B', ident: '#7C3AED',
    muted: '#5b6675', grid: '#d5dbe3', navy: '#1F3264', ant: '#9aa3ae', warn: '#a05200' };

  var el = function (id) { return document.getElementById(id); };
  function put(n, s) { if (n.textContent !== s) n.textContent = s; }   // leave unchanged readouts alone: they are live regions
  function live(n, on) { var v = on ? 'polite' : 'off'; if (n.getAttribute('aria-live') !== v) n.setAttribute('aria-live', v); }   // a value that keeps moving stays quiet until it stops
  function mod(a, n) { return ((a % n) + n) % n; }
  function d2r(d) { return d * Math.PI / 180; }
  function r2d(r) { return r * 180 / Math.PI; }
  function pad3(v) { v = Math.round(mod(v, 360)) % 360; return (v < 10 ? '00' : v < 100 ? '0' : '') + v; }
  function deg3(v) { return pad3(v) + '°'; }
  function sgn(v, dp) { var s = Math.abs(v).toFixed(dp); return (+s === 0 ? '' : v > 0 ? '+' : '−') + s; }

  // ---- Definitions used for tooltips -------------------------------------
  var SSV = '<table class="ssv"><tr><th>Class</th><th>Altitude (ft above the station)</th><th>Range</th></tr>' +
    '<tr><td>T (Terminal)</td><td>1,000 to 12,000</td><td>25 NM</td></tr>' +
    '<tr><td>L (Low)</td><td>1,000 to 18,000</td><td>40 NM</td></tr>' +
    '<tr><td>H (High)</td><td>1,000 to 14,500<br>14,500 to 18,000<br>18,000 to 45,000<br>45,000 to 60,000</td><td>40 NM<br>100 NM<br>130 NM<br>100 NM</td></tr>' +
    '<tr><td>VL (VOR Low)</td><td>1,000 to 5,000<br>5,000 to 18,000</td><td>40 NM<br>70 NM</td></tr>' +
    '<tr><td>VH (VOR High)</td><td>1,000 to 5,000<br>5,000 to 14,500<br>14,500 to 18,000<br>18,000 to 45,000<br>45,000 to 60,000</td><td>40 NM<br>70 NM<br>100 NM<br>130 NM<br>100 NM</td></tr></table>';
  var TIPS = {
    vor: '<b>CVOR, Conventional VOR (Very High Frequency Omnidirectional Range).</b> Provides navigational signals that enable a pilot with properly equipped aircraft to determine bearing relative to the VOR facility. It operates from 108.00 to 117.95 MHz with 50 kHz channel spacing (108.00 to 111.95 MHz is shared with localizers), and radiates usable course information in all directions. Standard service volumes:' + SSV + 'No coverage in a cone of airspace directly above the facility.',
    limacon: '<b>Limacon.</b> The resultant radiation pattern: the carrier circle plus the rotating sideband figure eight. Where the sideband lobe is in phase with the carrier (+) it adds; where it is 180° out of phase (−) it subtracts. The limacon turns clockwise 30 times a second (one rotation every 33.3 ms), so an aircraft sees the signal strength rise and fall at 30 Hz.',
    reference: '<b>Reference signal.</b> A 9960 Hz subcarrier, frequency modulated ±480 Hz at a 30 Hz rate, amplitude modulated onto the carrier at 30%. It is radiated in phase from all four antennas, so it has the same phase at every azimuth: every aircraft detects the same 30 Hz reference at the same time.',
    variable: '<b>Variable signal.</b> 30 Hz amplitude modulation produced in space (space modulation) by the rotating limacon. The two goniometer sidebands are double sideband, suppressed carrier signals in quadrature (90° apart in audio phase). Its phase depends on the direction from the VOR: it lags the reference by the radial. Nominal depth 30%.',
    transmitter: '<b>RF (radio frequency) transmitter.</b> Produces the carrier, amplitude modulated by the 9960 Hz FM (frequency modulated) subcarrier (the reference), the 1020 Hz identification and voice. It also sends a low-level unmodulated carrier through the phase adjuster to the goniometer.',
    goniometer: '<b>Goniometer.</b> Makes the two sideband-only (suppressed carrier) outputs from the unmodulated carrier: SB1, the "positive sine" (sin ρ), and SB2, the "negative cosine" (−cos ρ). + means the RF is in phase with the carrier, − means 180° out of phase. ρ (rho) is the goniometer angle: ρ = 0° when SB1 is zero and SB2 is at its maximum with negative phase.',
    alford: '<b>Alford loop.</b> A horizontally polarized, broadband loop antenna: four half-wave elements folded so their midsections form a square about ¼ wavelength on a side (each side is a face). The current is maximum at the center of each face. A CVOR has four of them, NW, NE, SE and SW. All four radiate the carrier; SB1 feeds the NW-SE pair and SB2 the NE-SW pair.',
    simadj: '<b>Simulation adjustments.</b> Controls for watching the simulation: start, stop, slow down or step the rotating pattern. They are not equipment settings.',
    txadj: '<b>Transmitter adjustments.</b> The transmitter produces the carrier and its amplitude modulation: the 9960 Hz reference subcarrier, the 1020 Hz identification and voice. Equipment agnostic adjustments, relative to nominal; orange means moved from nominal. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    antadj: '<b>Goniometer and antenna adjustments.</b> These set the sidebands that produce the 30 Hz variable signal in space. <b>Azimuth Alignment, 30 Hz Mod % and Sideband Phase</b> stand for real maintenance adjustments. <b>SB1 / SB2 Balance</b> is sim-only. The <b>90° Quad Piece</b> and the <b>SB1 / SB2 feed</b> switches let you run the quadrature check (sideband phasing) the way technicians do.',
    rotate: '<b>Pattern rotation.</b> Starts and stops the rotating limacon. A real CVOR pattern turns 30 times a second (one rotation every 33.3 ms); here it is slowed down so you can follow it.',
    speed: '<b>Rotation speed.</b> How long one revolution takes on screen. A real revolution takes 33.3 ms (30 revolutions a second).',
    step: '<b>Step rotation.</b> Steps the pattern 5° at a time (stops the rotation first); shift-click steps 1°. The readout is the goniometer angle ρ (rho). ↺ returns to the moment the limacon maximum points to magnetic north (ρ = 135°), where the reference peaks.',
    c_pwr: '<b>Power Out.</b> Carrier power as a percentage of the established value (80 to 120% is in tolerance). The sidebands come from the same transmitter, so the whole pattern grows or shrinks; the modulation depths are ratios, so they and the radial do not change. Set as required to provide coverage for at least 40 NM at IFR (Instrument Flight Rules) minimums; final setting is determined by flight check. At 0% nothing is radiated and the indicator flags.',
    c_refMod: '<b>9960 Hz Mod %.</b> Depth of the amplitude modulation of the carrier by the 9960 Hz subcarrier. Standard 30%, tolerance ±2%. A real maintenance adjustment. It sets the level of the reference subcarrier, not its phase, so the radial does not change; with too little the receiver loses the reference and flags.',
    c_dev: '<b>9960 Hz Deviation.</b> Deviation ratio of the subcarrier: the frequency swing divided by the 30 Hz rate. Standard 16 (±480 Hz, 9480 to 10440 Hz). Tolerance 15.4 to 16.6; monitor alarm below 15 or above 17. A real maintenance adjustment. The receiver FM detector turns this swing into the 30 Hz reference, so its level follows the deviation.',
    c_idMod: '<b>Ident Mod %.</b> Depth of the 1020 Hz identification tone on the carrier. Standard 5%, tolerance 4 to 6%. It may be raised to as much as 8% if flight inspection requires it (then ±1%), using the lowest level that works, so the ident does not interfere with voice.',
    c_ident: '<b>Identification (ID) On / Off.</b> A three- or four-letter station identifier in Morse code: a 1020 Hz tone keyed about every 7.5 seconds (4 times every 30 seconds). When voice ident is on, it replaces every fourth coded ident. Switching it off does not flag the indicator, because the navigation signal is still valid. Without the ident, though, the pilot cannot confirm the station and should not use it; technicians remove the ident on purpose during maintenance to signal exactly that.',
    identplay: '<b>Hear ident.</b> Plays an example identifier, TST, in Morse code at 1020 Hz, as a pilot would hear it. Turn your sound on. The sim also keys it silently about every 7.5 seconds; watch for <b>IDENT</b> in the top right corner of the graph.',
    c_align: '<b>Azimuth Alignment.</b> Shifts the phase of the variable relative to the reference, so every radial changes by the same amount. A real maintenance adjustment: used to set the facility on its established radial (the executive monitor radial must stay within ±1.0°) and for magnetic variation changes (aka MAGVAR changes).',
    c_varMod: '<b>30 Hz Mod %.</b> Sideband level: depth of the 30 Hz variable space modulation. Standard 30%, tolerance ±2%. A real maintenance adjustment (sideband power). Too little and the needle has less to work with; at 0% there is no variable signal and the indicator flags.',
    c_phi: '<b>Sideband Phase (φ, phi).</b> The RF phase of the sidebands relative to the carrier, set by the phase adjuster between the transmitter and the goniometer. A real maintenance adjustment. Normally 0° (in phase), which gives maximum space modulation. Any misphasing reduces the variable modulation to cos φ of normal: 15° only drops 30% to about 29%, which is hard to see, so it is set with the quadrature check instead. At 90° there is no 30 Hz variable at all.',
    c_bal: '<b>SB1 / SB2 Balance.</b> Sim-only. Makes SB2 stronger (+) and SB1 weaker by the same percentage. The two figure eights are no longer equal, the limacon does not turn evenly, and the radial error swings plus and minus around the station (zero on the antenna axes, largest halfway between them).',
    c_quad: '<b>90° Quad Piece.</b> A 90° length of line inserted in the carrier feed for the quadrature check. The sidebands now arrive 90° from the carrier, so when they are properly phased, the opposite loops radiate equal magnitudes and the 30 Hz space modulation is 0%. Any sideband misphasing makes the magnitudes unequal and the modulation returns. Normally OFF (not inserted).',
    c_sb1: '<b>SB1 feed On / Off.</b> OFF = sideband 1 dummy loaded (not radiated). Used during the quadrature check so the NW-SE pair can be checked on its own. With only one sideband on, the variable is not a clean rotation.',
    c_sb2: '<b>SB2 feed On / Off.</b> OFF = sideband 2 dummy loaded (not radiated). Used during the quadrature check so the NE-SW pair can be checked on its own. With only one sideband on, the variable is not a clean rotation.',
    pattern: '<b>Radiation pattern</b>, seen from above with north at the top. The four Alford loops are in the middle. Dashed green circle: the carrier (same in every direction). Blue: the sideband figure eight, + lobe in phase with the carrier, − lobe 180° out of phase. Teal: the resultant limacon. The sideband pattern and the depth of the limacon are drawn twice as deep as they really are, so they are easy to see. It turns clockwise 30 times a second; it is slowed down here. The teal arrow marks the pattern maximum. The outer ring glows green at the reference peak, and a blue ring appears where the signal reaches the aircraft at the variable peak. Drag the aircraft to any of 360 degrees around the VOR.',
    blockdiag: '<b>Block diagram and RF phasors.</b> The CVOR signal path from the transmitter and goniometer, through the stubs and coax bridges, to the four Alford loops. Beside each loop, its RF phasors: carrier (green), sideband (blue) tip to tail, and the resultant (teal). These are RF phasors only: they show how carrier and sideband energy combine in space, not audio phase or azimuth. Counterclockwise is positive (advanced), clockwise negative (delayed).',
    viewpat: '<b>Radiation pattern view.</b> The rotating limacon seen from above, with the aircraft.',
    viewblk: '<b>Block diagram view.</b> The signal path with the coax bridges, stubs, baluns and crossover straps, and live RF phasors at each antenna for the quadrature check.',
    carrier: '<b>Carrier pattern.</b> The carrier, with its reference and ident modulation, is radiated in phase from all four loops, giving a circular pattern: the same strength in every direction.',
    sbpat: '<b>Sideband pattern.</b> SB1 (NW-SE pair) and SB2 (NE-SW pair) each radiate a figure eight. Their sum is one figure eight that turns with the goniometer. The + lobe is in phase with the carrier and adds to it; the − lobe is 180° out of phase and subtracts.',
    antennas: '<b>Four Alford loops</b>, NW, NE, SE and SW. A + or − beside a loop shows the sign of its sideband energy at this instant (+ in phase with the carrier, − opposite).',
    aircraft: '<b>Aircraft</b> (an F-16). Drag it to any of 360 degrees around the VOR, or use ◀ ▶ or the ← → keys (1° steps, shift ×10). Its nose points at the VOR unless you set a heading under the aircraft indicator.',
    north: '<b>Magnetic north</b>, the gold triangle. The reference 30 Hz peaks when the limacon maximum points here, so on the 000° radial the variable and reference are exactly in phase.',
    azbox: 'The aircraft position, as the radial: its azimuth from the VOR. Click it to return the aircraft to east (090°).',
    indicator: '<b>Aircraft indicator</b> (horizontal situation style). The small aircraft symbol in the middle is the nose of the aircraft, and the compass card turns with the heading. The <b>yellow bearing pointer</b> head points to the VOR; its split tail shows the radial. The <b>blue course arrow</b> is the course selected with the OBS (Omni Bearing Selector) or CRS knob; the bar in its middle is the CDI (Course Deviation Indicator), full scale 10°: on a 5-dot CDI each dot is 2°, on this 2-dot display each dot is 5°. The small triangle shows TO or FROM the station. The DME (Distance Measuring Equipment) window is blank: this is a standalone VOR. The striped flag shows when there is no usable signal.',
    crsauto: '<b>AUTO course.</b> On by default in this sim: the course follows the bearing to the VOR, so the deviation bar stays centered with TO. Normally the pilot selects the course with the OBS knob. Press AUTO to switch it off, or step the course with ◀ ▶ (which also switches AUTO off); ↺ turns AUTO back on.',
    hdgctl: '<b>Heading.</b> Turns the aircraft. The compass card turns with it, but the bearing pointer keeps pointing at the VOR, and the CDI does not change: VOR information is heading insensitive. ↺ points the nose back at the VOR (the default).',
    crsctl: '<b>Course (OBS, Omni Bearing Selector).</b> Selects a course. The phase comparator checks the measured radial against it: the deviation bar shows how far off the aircraft is, and TO/FROM whether the course leads toward or away from the VOR. Stepping it switches AUTO off; ↺ turns AUTO back on.',
    audiophasors: '<b>Audio phasors at the aircraft.</b> The reference 30 Hz (green) is the 0° phasor. Each sideband pair adds a 30 Hz variable component: NE at −45°, SE at −135°, SW at −225° and NW at −315°, its length set by how far the aircraft is toward that loop. Their sum is the <b>resultant variable</b> (teal); it lags the reference by the radial. The phasors show what the receiver measures, so alignment, sideband level, sideband phase and the quad piece all change them. Counterclockwise is positive, clockwise is lag.',
    readouts: 'What the receiver measures at the aircraft. The VOR omnicourse is the number of degrees that the detected variable 30 Hz signal lags the detected reference 30 Hz signal. Orange values are outside their monitor alarm limits.',
    radial: '<b>Aircraft position.</b> The radial: the azimuth of the aircraft, its direction from the VOR measured in degrees clockwise from magnetic north. The VOR transmits 360 radials, one for each degree of azimuth.',
    refph: '<b>Reference 30 Hz phase.</b> The 0° reference for the measurement: the 30 Hz detected from the 9960 Hz FM subcarrier. It is the same at every azimuth.',
    varph: '<b>Variable 30 Hz phase.</b> How many degrees the variable 30 Hz (detected from the limacon amplitude) lags the reference.',
    measrad: '<b>Measured radial.</b> The omnicourse: the number of degrees the variable lags the reference. Bearing to the VOR is this plus 180°.',
    err: '<b>Radial error.</b> Measured radial minus the actual aircraft position. The executive monitor radial alarm is ±1.0°; orange beyond that.',
    rdvarmod: '<b>30 Hz (variable) modulation</b> as received: the 30 Hz component of the space modulation. Standard 30%, monitor alarm ±2% (orange outside 28 to 32%).',
    rdrefmod: '<b>9960 Hz (reference) modulation.</b> Standard 30%, monitor alarm ±2% (orange outside 28 to 32%).',
    rddev: '<b>9960 Hz deviation ratio.</b> Standard 16 (±480 Hz). Monitor alarm below 15 or above 17 (orange).',
    graph: 'The detected 30 Hz signals at the aircraft over one 30 Hz cycle (360°, 33.3 ms), starting at the positive crossover of the reference. Green: the reference (from the 9960 Hz FM subcarrier). Blue: the variable (from the limacon amplitude). The orange bracket is how far the variable lags: the radial. The trace builds up as the pattern turns; the vertical line is the present moment. Switch to <b>Signal path</b> to see how the two waves are made.',
    grdet: '<b>Detected 30 Hz view.</b> Only the end of the story: the two 30 Hz waves the receiver compares.',
    grstk: '<b>Signal path view.</b> The same 30 Hz cycle, followed from the VOR to the receiver. The carrier and the sidebands are separate feeds that combine in space. Every row shares one time scale, so the vertical line crosses all of them at the same instant.',
    s_sub: '<b>Carrier (transmitter).</b> The 9960 Hz FM subcarrier amplitude modulates the carrier in the transmitter. The goniometer supplies the sidebands separately. The carrier feeds the top of both coax bridges and carries the reference. The 30 Hz reference tone changes the subcarrier frequency, not its height: the cycles bunch together when the reference is positive (up to 10440 Hz) and spread apart when it is negative (down to 9480 Hz). The real subcarrier has 332 cycles in this time and the frequency changes by only about 5%; here there are fewer cycles and a larger swing so you can see it.',
    s_gon: '<b>Sidebands (goniometer).</b> SB1 (sin ρ) feeds the bottom of coax bridge A and SB2 (−cos ρ) the bottom of bridge B, separate from the carrier. The bridges keep the two feeds isolated, and carrier and sidebands combine in space. The thin lines inside the lobes are the RF. In a + lobe the RF is in phase with the carrier; in a − lobe it is 180° out of phase. One sideband is at its largest when the other is zero.',
    s_air: '<b>Signal at the aircraft.</b> The carrier as it would look on an oscilloscope. The slow swell (teal line) is the 30 Hz variable, made in space by the turning pattern. The fine ripple on top is the 9960 Hz subcarrier. Ident and voice are not drawn, and only a few of the RF and subcarrier cycles are.',
    s_det: '<b>After detection.</b> The receiver separates the two 30 Hz signals. The AM detector and 30 Hz filter recover the variable (blue); the FM detector recovers the reference (green) from the subcarrier. The lag between them is the radial.',
    story: '<b>What to watch for.</b> Each box lights up as it happens. The bar in the middle box fills from the reference peak to the variable peak: that delay, in degrees of the 30 Hz cycle, is the radial.',
    maxarrow: '<b>Pattern maximum.</b> The teal arrow shows where the strong side of the limacon points.',
    envelope: '<b>AM (amplitude modulation) envelope.</b> The raw carrier strength at the aircraft before the 30 Hz filter: what the AM detector sees as the limacon sweeps past. It is drawn as a wide teal band. Normally the blue variable runs right down the middle of it, because the envelope is a clean 30 Hz wave. In the quadrature check it shows mostly 60 Hz (two peaks per cycle), which the 30 Hz filter rejects, so the variable reads 0%.',
    subfreq: '<b>9960 Hz subcarrier frequency</b> (right axis), drawn as a wide green band. At the standard settings the green reference runs down the middle of it, because the reference is that frequency swing. The subcarrier swings 9480 to 10440 Hz (±480 Hz) at a 30 Hz rate; the receiver FM detector turns that swing into the reference. Highest at the reference positive peak.',
    crossover: '<b>Positive crossovers.</b> Where each 30 Hz signal crosses zero going up. Green ring: reference (always at 0°). Blue ring: variable. The distance between them is the radial.',
    resetall: '<b>Reset all adjustments.</b> Returns every transmitter and antenna setting to nominal, switches the ident and both sideband feeds back on and the quad piece out, returns the rotation speed, heading and course AUTO to their defaults, moves the aircraft back to 090°, and restarts the rotation. It is highlighted whenever anything is off nominal, and greyed out when everything is nominal.',
    b_tx: '<b>RF transmitter.</b> Produces the carrier, amplitude modulated by the 9960 Hz ±480 Hz FM subcarrier (30%), the 1020 Hz ident (5%) and voice (30%). It also sends a low-level unmodulated carrier through the phase adjuster to the goniometer.',
    b_phase: '<b>Phase adjust (φ).</b> Sets the RF phase of the goniometer outputs (SB1 and SB2) to match the carrier phase at the antennas. It is the <b>Sideband Phase</b> adjustment in this sim.',
    b_gonio: '<b>Goniometer.</b> Generates the two sideband, suppressed carrier signals: SB1 = sin ρ ("positive sine") and SB2 = −cos ρ ("negative cosine"), 90° apart in audio phase. Their amplitude and sign change at 30 Hz.',
    b_stub: '<b>Stub.</b> A section of coaxial line between the transmitter and the bridge input (carrier, SB1 and SB2). Stubbing gives the final 50 Ω match to the transmission line and reduces the VSWR (voltage standing wave ratio).',
    b_bridge: '<b>Coax bridge.</b> Three legs are 90° and one is 270° at the operating frequency. It routes the carrier to all four loops and a sideband to its pair, matches impedance, and isolates the inputs: sideband energy that reaches the carrier port by the two paths differs by 180° and cancels. Bridge A takes SB1 (NW-SE), bridge B takes SB2 (NE-SW).',
    b_quad: '<b>90° quad piece.</b> Inserted in the carrier feed only for the quadrature check (see the 90° Quad Piece switch).',
    b_dummy: '<b>Dummy load.</b> Takes the place of an antenna feed so that sideband is not radiated. Used during the quadrature check.',
    b_loopN: '<b>North Alford loop, strapped right.</b> The crossover strap connects the feed center conductor to terminal B (right): the loop radiates in phase with the RF on its feed. Below it, the <b>balun</b>: a 180° (half-wave) section of line between terminals A and B that feeds the balanced loop from unbalanced coax and transforms the 1200 Ω loop to 300 Ω.',
    b_loopS: '<b>South Alford loop, strapped left.</b> The crossover strap connects the feed center conductor to terminal A (left): the loop radiates 180° from the RF on its feed. The sideband reaches both loops of a pair in phase, so the strap puts it in opposite phase (radiated oppositely phased); the carrier already arrives 180° shifted, so it radiates in phase. Below it, the <b>balun</b>: 180° of line, 1200 Ω to 300 Ω.',
    b_phasor: '<b>RF phasors at this antenna.</b> Green: carrier. Blue: this loop\'s sideband, drawn tip to tail on the carrier. Teal: the resultant, whose length is the radiated strength toward this loop. Normally the sideband is in line with the carrier (+ adds, − subtracts), so the two loops of a pair are unequal: that is the space modulation. With the 90° quad piece in and the sidebands properly phased, the sideband is at right angles, so both loops have equal magnitudes and the space modulation is 0%.'
  };

  // ---- State -------------------------------------------------------------
  var CONTROLS = [
    { key: 'pwr', name: 'Power Out', tip: 'c_pwr', min: 0, max: 130, step: 5, nominal: 100, grp: 'tx', fmt: function (v) { return v.toFixed(0) + ' %'; } },
    { key: 'refMod', name: '9960 Hz Mod %', tip: 'c_refMod', min: 0, max: 40, step: 0.5, nominal: 30, grp: 'tx', fmt: function (v) { return v.toFixed(1) + ' %'; } },
    { key: 'dev', name: '9960 Hz Deviation', tip: 'c_dev', min: 0, max: 20, step: 0.1, nominal: 16, grp: 'tx', fmt: function (v) { return v.toFixed(1) + ' (±' + Math.round(v * 30) + ' Hz)'; } },
    { key: 'idMod', name: 'Ident Mod %', tip: 'c_idMod', min: 0, max: 10, step: 0.5, nominal: 5, grp: 'tx', fmt: function (v) { return v.toFixed(1) + ' %'; } },
    { key: 'align', name: 'Azimuth Alignment', tip: 'c_align', min: -30, max: 30, step: 0.5, nominal: 0, grp: 'ant', fmt: function (v) { return sgn(v, 1) + '°'; } },
    { key: 'varMod', name: '30 Hz Mod %', tip: 'c_varMod', min: 0, max: 40, step: 0.5, nominal: 30, grp: 'ant', fmt: function (v) { return v.toFixed(1) + ' %'; } },
    { key: 'phi', name: 'Sideband Phase', tip: 'c_phi', min: -180, max: 180, step: 1, nominal: 0, grp: 'ant', fmt: function (v) { return sgn(v, 0) + '°'; } },
    { key: 'bal', name: 'SB1 / SB2 Balance', tip: 'c_bal', min: -30, max: 30, step: 1, nominal: 0, grp: 'ant', fmt: function (v) { return sgn(v, 0) + ' %'; } }
  ];
  function makeTx() {
    var t = { ident: true, quad: false, sb1: true, sb2: true };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = makeTx();
  var state = { hdg: null, crs: 270, crsAuto: true, radial: DEFAULT_RADIAL, rot: 0, running: true, speed: SPEED_NOM,
    view: 'pat', showCar: true, showSb: true, env: false, sub: false, gview: 'det' };

  // ---- Model -------------------------------------------------------------
  function C() { return Math.sqrt(Math.max(0, tx.pwr) / 100); }          // carrier field amplitude
  function gon(rho) {                                                     // goniometer outputs at angle rho
    var b = tx.bal / 100;
    return { g1: tx.sb1 ? Math.sin(d2r(rho)) * (1 - b) : 0, g2: tx.sb2 ? -Math.cos(d2r(rho)) * (1 + b) : 0 };
  }
  // sideband field (real amplitude, before its RF phase) toward psi at rotation t
  function sbField(psi, t) {
    var g = gon(t + 135);
    return C() * tx.varMod / 100 * (g.g1 * Math.cos(d2r(psi - 315)) + g.g2 * Math.cos(d2r(psi - 45)));
  }
  function carPh() { return tx.quad ? -90 : 0; }      // the quad piece is 90 deg of line, so the carrier is late
  // RF phasor sum of carrier and sideband; |E| is what an AM detector sees
  function fieldMag(psi, t) {
    var c = C(), s = sbField(psi, t), pc = d2r(carPh()), ps = d2r(tx.phi);
    return Math.hypot(c * Math.cos(pc) + s * Math.cos(ps), c * Math.sin(pc) + s * Math.sin(ps));
  }
  // The receiver's AM detector and 30 Hz filter: DC level and the 30 Hz component of |E| on radial theta
  function analyze(theta) {
    var N = 180, a0 = 0, a1 = 0, b1 = 0;
    for (var i = 0; i < N; i++) {
      var t = i * 360 / N, e = fieldMag(theta, t);
      a0 += e; a1 += e * Math.cos(d2r(t)); b1 += e * Math.sin(d2r(t));
    }
    a0 /= N; a1 *= 2 / N; b1 *= 2 / N;
    return { dc: a0, m: a0 > 0 ? Math.hypot(a1, b1) / a0 : 0, peak: mod(r2d(Math.atan2(b1, a1)), 360) };
  }
  function compute() {
    var an = analyze(state.radial), on = tx.pwr > 0;
    var r = { varMod: on ? an.m * 100 : 0, refMod: on ? tx.refMod : 0, dev: on ? tx.dev : 0, dc: an.dc, ind: null, why: '' };
    r.refPeak = mod(-tx.align, 360);                 // the reference peaks when the limacon maximum points north (plus alignment)
    r.lag = mod(an.peak - r.refPeak, 360);           // how far the variable lags the reference = the radial
    r.refA = on ? (tx.dev / 16) * (tx.refMod / 30) : 0;   // detected reference level, 1 at nominal
    r.varA = r.varMod / 30;                           // detected variable level, 1 at nominal
    if (!on) r.why = 'no signal';
    else if (tx.refMod < FLAG_MOD || tx.dev < 1) r.why = 'no reference';
    else if (r.varMod < FLAG_MOD) r.why = 'no variable';
    if (!r.why) { r.ind = r.lag; r.err = mod(r.ind - state.radial + 180, 360) - 180; }
    r.trueBrg = mod(state.radial + 180, 360);
    r.brg = r.ind === null ? null : mod(r.ind + 180, 360);
    return r;
  }

  // Position in the 30 Hz cycle, in degrees from the reference positive crossover. Every clock on the page uses this.
  function cyclePos(r) { return mod(state.rot - r.refPeak + 90, 360); }
  function angDiff(a, b) { return Math.abs(mod(a - b + 180, 360) - 180); }
  // Azimuth of the limacon maximum at rotation t, or null when the pattern is not a clean rotating limacon
  function maxAz(t) {
    var k = Math.cos(d2r(tx.phi));
    if (tx.quad || tx.bal || !tx.sb1 || !tx.sb2 || tx.pwr <= 0 || tx.varMod * Math.abs(k) < FLAG_MOD) return null;
    return mod(k > 0 ? t : t + 180, 360);
  }

  // ---- Canvas helpers ----------------------------------------------------
  var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  function setup(id) {
    var c = el(id), w = c.width, h = c.height;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var ctx = c.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, ctx: ctx, w: w, h: h };
  }
  function clear(cv) { cv.ctx.clearRect(0, 0, cv.w, cv.h); }
  function text(ctx, s, x, y, o) {
    o = o || {};
    ctx.font = (o.bold ? '700 ' : '') + (o.size || 12) + 'px Arial, Helvetica, sans-serif';
    ctx.fillStyle = o.color || COLORS.ink; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
    ctx.fillText(s, x, y);
  }
  function arrow(ctx, x0, y0, x1, y1, col, w) {
    var L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.5) return;
    var a = Math.atan2(y1 - y0, x1 - x0), h = Math.min(8, L * 0.45);
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = w || 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - Math.cos(a) * h * 0.8, y1 - Math.sin(a) * h * 0.8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - h * Math.cos(a - 0.45), y1 - h * Math.sin(a - 0.45)); ctx.lineTo(x1 - h * Math.cos(a + 0.45), y1 - h * Math.sin(a + 0.45)); ctx.closePath(); ctx.fill();
  }
  var pat = setup('patternCanvas'), ind = setup('indCanvas'), gr = setup('graphCanvas'), aph = setup('aphCanvas'), stk = setup('stackCanvas');

  // ---- Radiation pattern -------------------------------------------------
  var PC = { x: 280, y: 280, R: 258 };        // ring radius is R x 0.86; aircraft sits just outside it
  function polar(psi, r) { return [PC.x + r * Math.sin(d2r(psi)), PC.y - r * Math.cos(d2r(psi))]; }
  var LOOPS = [{ n: 'NW', a: 315 }, { n: 'NE', a: 45 }, { n: 'SE', a: 135 }, { n: 'SW', a: 225 }];
  function loopSign(name, t) {    // sign of the sideband energy radiated by a loop at rotation t (after its strap)
    var g = gon(t + 135);
    return { NW: g.g1, SE: -g.g1, NE: g.g2, SW: -g.g2 }[name];
  }
  function drawMag(psi, t) { var c = C(); return Math.max(0, c + EXAG * (fieldMag(psi, t) - c)); }
  function drawPattern(r) {
    var ctx = pat.ctx, i, p; clear(pat);
    var scale = PC.R * 0.86 / 2.1, t = state.rot;
    // compass ring
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(PC.x, PC.y, PC.R * 0.86, 0, 2 * Math.PI); ctx.stroke();
    // the reference peak: the whole ring glows, because every azimuth gets it at the same instant
    var cur = cyclePos(r), refNear = r.refA > 0 ? 1 - angDiff(cur, 90) / PEAK_WIN : 0;
    if (refNear > 0) {
      ctx.save(); ctx.globalAlpha = Math.min(1, refNear * 2); ctx.strokeStyle = COLORS.ref; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(PC.x, PC.y, PC.R * 0.86, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
    }
    for (i = 0; i < 360; i += 10) {
      var a = polar(i, PC.R * 0.86), b = polar(i, PC.R * 0.86 - (i % 30 ? 5 : 10));
      ctx.strokeStyle = '#aab4c0'; ctx.lineWidth = i % 90 ? 1 : 2;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    var LBL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    for (i = 0; i < 360; i += 30) {
      p = polar(i, PC.R * 0.86 - 22);
      text(ctx, LBL[i] || String(i), p[0], p[1], { align: 'center', base: 'middle', size: LBL[i] ? 15 : 12, bold: !!LBL[i], color: LBL[i] ? COLORS.navy : COLORS.muted });
    }
    // magnetic north marker
    p = polar(0, PC.R * 0.86 + 4);
    ctx.fillStyle = COLORS.gold; ctx.beginPath(); ctx.moveTo(p[0], p[1] + 2); ctx.lineTo(p[0] - 6, p[1] - 8); ctx.lineTo(p[0] + 6, p[1] - 8); ctx.closePath(); ctx.fill();
    // sideband figure eight (+ lobe solid, - lobe light)
    if (state.showSb) {
      [1, -1].forEach(function (sg) {
        ctx.beginPath();
        var started = false;
        for (var j = 0; j <= 720; j++) {
          var psi = j / 2, s = sbField(psi, t) * sg * EXAG;
          var q = polar(psi, Math.max(0, s) * scale);
          if (started) ctx.lineTo(q[0], q[1]); else { ctx.moveTo(q[0], q[1]); started = true; }
        }
        ctx.closePath();
        ctx.fillStyle = sg > 0 ? 'rgba(26,82,173,.30)' : 'rgba(26,82,173,.08)'; ctx.fill();
        ctx.strokeStyle = COLORS.vari; ctx.lineWidth = 1.5; if (sg < 0) ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
      });
      // + / - labels at the lobe tips
      var mx = 0, mpsi = 0;
      for (i = 0; i < 360; i += 2) { var sv = sbField(i, t); if (Math.abs(sv) > Math.abs(mx)) { mx = sv; mpsi = i; } }
      if (Math.abs(mx) * EXAG * scale > 14) {
        var pl = polar(mx > 0 ? mpsi : mpsi + 180, Math.abs(mx) * EXAG * scale * 0.55), mi = polar(mx > 0 ? mpsi + 180 : mpsi, Math.abs(mx) * EXAG * scale * 0.55);
        text(ctx, '+', pl[0], pl[1], { align: 'center', base: 'middle', bold: true, size: 16, color: COLORS.vari });
        text(ctx, '−', mi[0], mi[1], { align: 'center', base: 'middle', bold: true, size: 16, color: COLORS.vari });
      }
    }
    // carrier circle
    if (state.showCar && C() > 0) {
      ctx.setLineDash([6, 5]); ctx.strokeStyle = COLORS.ref; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(PC.x, PC.y, C() * scale, 0, 2 * Math.PI); ctx.stroke(); ctx.setLineDash([]);
    }
    // resultant limacon
    ctx.beginPath();
    for (i = 0; i <= 720; i++) { var ps = i / 2; p = polar(ps, drawMag(ps, t) * scale); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
    ctx.closePath(); ctx.fillStyle = 'rgba(0,122,129,.16)'; ctx.fill();
    ctx.strokeStyle = COLORS.res; ctx.lineWidth = 2.5; ctx.stroke();
    // arrow to the pattern maximum
    var mz = maxAz(t);
    if (mz !== null) {
      var m0 = polar(mz, 96), m1 = polar(mz, drawMag(mz, t) * scale - 3);
      if (drawMag(mz, t) * scale > 112) arrow(ctx, m0[0], m0[1], m1[0], m1[1], COLORS.res, 2.5);
    }
    // line from the antennas to the aircraft, and the field reaching the aircraft
    p = polar(state.radial, drawMag(state.radial, t) * scale);
    var q2 = polar(state.radial, PC.R * 0.86 - 2);
    ctx.strokeStyle = 'rgba(120,53,15,.5)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(PC.x, PC.y); ctx.lineTo(q2[0], q2[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COLORS.obs; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI); ctx.fill();
    var varNear = r.ind !== null ? 1 - angDiff(cur, 90 + r.lag) / PEAK_WIN : 0;
    if (varNear > 0) {     // the variable peak at the aircraft
      ctx.save(); ctx.globalAlpha = Math.min(1, varNear * 2); ctx.strokeStyle = COLORS.vari; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, 2 * Math.PI); ctx.stroke(); ctx.restore();
    }
    // four Alford loops (drawn much larger than to scale)
    function halo(str, x, y, size, col) {
      ctx.font = '700 ' + size + 'px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y);
      ctx.fillStyle = col; ctx.fillText(str, x, y);
    }
    LOOPS.forEach(function (L) {
      var c = polar(L.a, 20), s = 10;
      ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6b7480'; ctx.lineWidth = 1.6;
      ctx.fillRect(c[0] - s / 2, c[1] - s / 2, s, s); ctx.strokeRect(c[0] - s / 2, c[1] - s / 2, s, s);
      // name and sideband sign together, outside the sideband lobes, with a white outline so nothing hides them
      var lp = polar(L.a, 84), sg = loopSign(L.n, t), show = Math.abs(sg) > 0.15 && tx.varMod > 0;
      halo(L.n, lp[0] - (show ? 7 : 0), lp[1], 12, COLORS.muted);
      if (show) halo(sg > 0 ? '+' : '−', lp[0] + 13, lp[1], 16, COLORS.vari);
    });
    // aircraft
    drawAircraft(ctx, polar(state.radial, PC.R * 0.86 + 30), hdgEff(r));
    // rotation readout
    text(ctx, 'ρ (goniometer) = ' + pad3(t + 135) + '°', 8, 18, { size: 13, color: COLORS.muted });
    text(ctx, 'Time: ' + (cur / 360 * CYCLE_MS).toFixed(1) + ' of ' + CYCLE_MS.toFixed(1) + ' ms', 8, 35, { size: 13, color: COLORS.muted });
    if (tx.quad) text(ctx, 'QUADRATURE CHECK', pat.w - 8, 18, { align: 'right', size: 12, bold: true, color: COLORS.hi });
  }
  // F-16 style planform seen from above, nose up (rotated to the heading)
  var F16 = [[0,-22],[1.2,-17.5],[2.4,-12],[2.9,-6],[3.6,-2],[5,1],[14.2,8.2],[14.2,6.5],[15.4,6.5],[15.4,12.2],[14.2,12.2],[14.2,10.8],
    [4.6,11],[4.3,13.2],[10.2,18.2],[10.2,20.4],[3.4,19.4],[2.3,21.6],[0,22]];
  function drawAircraft(ctx, p, hdg) {
    var i;
    ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(d2r(hdg));
    ctx.beginPath(); ctx.moveTo(F16[0][0], F16[0][1]);
    for (i = 1; i < F16.length; i++) ctx.lineTo(F16[i][0], F16[i][1]);
    for (i = F16.length - 2; i > 0; i--) ctx.lineTo(-F16[i][0], F16[i][1]);
    ctx.closePath();
    ctx.fillStyle = COLORS.obs; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.lineJoin = 'round';
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#E7C9A9'; ctx.beginPath(); ctx.ellipse(0, -10.5, 1.5, 4.2, 0, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(0, 9); ctx.lineTo(0, 20); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(4.4, 3); ctx.lineTo(4.4, 18.5); ctx.moveTo(-4.4, 3); ctx.lineTo(-4.4, 18.5); ctx.stroke();
    ctx.restore();
  }

  // ---- Block diagram with RF phasors (SVG, so every part has a tooltip) ----
  var NS = 'http://www.w3.org/2000/svg';
  var PH = {   // RF phasor boxes beside each loop: x, y of the box, the loop it belongs to
    NW: { x: 150, y: 18 }, NE: { x: 468, y: 18 }, SW: { x: 150, y: 120 }, SE: { x: 468, y: 120 } };
  var ANT = { NW: { x: 272, y: 30 }, NE: { x: 372, y: 30 }, SW: { x: 272, y: 132 }, SE: { x: 372, y: 132 } };
  (function buildBlock() {
    var s = '';
    function box(x, y, w, h, lbl, tip, extra) {
      return '<g data-tip="' + tip + '"' + (extra || '') + '><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="4" fill="#fff" stroke="#1b2430" stroke-width="1.6"/>' +
        lbl.split('|').map(function (l, i, a) { return '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4 + (i - (a.length - 1) / 2) * 13) + '" text-anchor="middle" font-size="11" font-weight="700" fill="#1b2430">' + l + '</text>'; }).join('') + '</g>';
    }
    function line(pts, col, w, dash) { return '<polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="' + (w || 2) + '"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>'; }
    function stub(x, y) { return '<g data-tip="b_stub"><rect x="' + (x - 4) + '" y="' + (y - 14) + '" width="8" height="14" fill="#1b2430"/><text x="' + x + '" y="' + (y - 18) + '" text-anchor="middle" font-size="8.5" fill="#5b6675">STUB</text></g>'; }
    function diamond(cx, cy, lbl, tip) {
      var r = 34;
      return '<g data-tip="' + tip + '"><path d="M' + cx + ' ' + (cy - r) + ' L' + (cx + r) + ' ' + cy + ' L' + cx + ' ' + (cy + r) + ' L' + (cx - r) + ' ' + cy + ' Z" fill="#fff" stroke="#1b2430" stroke-width="1.6"/>' +
        '<text x="' + cx + '" y="' + (cy - 3) + '" text-anchor="middle" font-size="9.5" font-weight="700">COAX</text><text x="' + cx + '" y="' + (cy + 9) + '" text-anchor="middle" font-size="9.5" font-weight="700">BRIDGE ' + lbl + '</text>' +
        '<text x="' + (cx - 26) + '" y="' + (cy - 20) + '" text-anchor="end" font-size="8.5" fill="#5b6675">270°</text><text x="' + (cx + 26) + '" y="' + (cy - 20) + '" font-size="8.5" fill="#5b6675">90°</text>' +
        '<text x="' + (cx - 26) + '" y="' + (cy + 27) + '" text-anchor="end" font-size="8.5" fill="#5b6675">90°</text><text x="' + (cx + 26) + '" y="' + (cy + 27) + '" font-size="8.5" fill="#5b6675">90°</text></g>';
    }
    // feed lines: bridge A (SB1) to NW and SE, bridge B (SB2) to NE and SW; each enters its loop from the side
    var A = { x: 300, y: 300 }, B = { x: 420, y: 300 };
    s += line((A.x - 34) + ',' + A.y + ' 254,' + A.y + ' 254,' + (ANT.NW.y + 20) + ' ' + ANT.NW.x + ',' + (ANT.NW.y + 20), '#1b2430', 1.4);
    s += line((A.x + 34) + ',' + A.y + ' 345,' + A.y + ' 345,240 446,240 446,' + (ANT.SE.y + 20) + ' ' + (ANT.SE.x + 56) + ',' + (ANT.SE.y + 20), '#1b2430', 1.4);
    s += line((B.x + 34) + ',' + B.y + ' 460,' + B.y + ' 460,' + (ANT.NE.y + 20) + ' ' + (ANT.NE.x + 56) + ',' + (ANT.NE.y + 20), '#1b2430', 1.4);
    s += line((B.x - 34) + ',' + B.y + ' 374,' + B.y + ' 374,228 264,228 264,' + (ANT.SW.y + 20) + ' ' + ANT.SW.x + ',' + (ANT.SW.y + 20), '#1b2430', 1.4);
    // transmitter, phase adjust, goniometer
    s += '<g data-tip="b_tx">' + ['9960 Hz|±480 Hz', 'IDENT', 'VOICE'].map(function (l, i) {
      var x = 26 + i * 40;
      return '<line x1="' + x + '" y1="196" x2="' + x + '" y2="226" stroke="#1b2430" stroke-width="1.6"/><path d="M' + (x - 4) + ' 220 L' + x + ' 228 L' + (x + 4) + ' 220 Z" fill="#1b2430"/>' +
        l.split('|').map(function (t, j) { return '<text x="' + x + '" y="' + (176 + j * 11) + '" text-anchor="middle" font-size="8.5" font-weight="700">' + t + '</text>'; }).join('');
    }).join('') + '</g>';
    s += box(10, 228, 110, 42, 'RF|TRANSMITTER', 'b_tx');
    s += line('65,270 65,300', '#1b2430', 1.4);
    s += box(25, 300, 80, 30, 'PHASE|ADJUST', 'b_phase');
    s += '<text id="bPhi" x="110" y="320" font-size="10" fill="#C2410C" font-weight="700"></text>';
    s += line('65,330 65,360', '#1b2430', 1.4);
    s += box(10, 360, 110, 36, 'GONIOMETER', 'b_gonio');
    // carrier feed: transmitter to the top of both bridges (through the quad piece when inserted)
    s += line('120,249 184,249', COLORS.ref, 2.4);
    s += '<g id="bQuad" data-tip="b_quad"><rect x="184" y="241" width="48" height="16" rx="3" fill="#1F3264"/><text x="208" y="252.5" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">90° QUAD</text></g>';
    s += line('184,249 232,249', COLORS.ref, 2.4, null).replace('<polyline', '<polyline id="bQuadBypass"');
    s += line('232,249 240,249 240,256 ' + A.x + ',256 ' + A.x + ',' + (A.y - 34), COLORS.ref, 2.4);
    s += line(A.x + ',256 ' + B.x + ',256 ' + B.x + ',' + (B.y - 34), COLORS.ref, 2.4);
    s += stub(150, 249);
    s += '<text x="150" y="263" text-anchor="middle" font-size="9" fill="#1A9940" font-weight="700">CARRIER</text>';
    // sideband feeds: goniometer to the bottom of the bridges
    s += line('120,372 ' + A.x + ',372 ' + A.x + ',' + (A.y + 34), COLORS.vari, 2.4);
    s += line('120,388 ' + B.x + ',388 ' + B.x + ',' + (B.y + 34), COLORS.vari, 2.4, '7 3');
    s += stub(165, 372); s += stub(205, 388);
    s += '<text x="134" y="368" font-size="9" fill="#1A52AD" font-weight="700">SB1</text><text x="134" y="400" font-size="9" fill="#1A52AD" font-weight="700">SB2</text>';
    s += '<g id="bDummy1" data-tip="b_dummy"><rect x="226" y="364" width="62" height="16" rx="3" fill="#5b6675"/><text x="257" y="375.5" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">DUMMY LOAD</text></g>';
    s += '<g id="bDummy2" data-tip="b_dummy"><rect x="341" y="380" width="62" height="16" rx="3" fill="#5b6675"/><text x="372" y="391.5" text-anchor="middle" font-size="8" font-weight="700" fill="#fff">DUMMY LOAD</text></g>';
    s += diamond(A.x, A.y, 'A', 'b_bridge') + diamond(B.x, B.y, 'B', 'b_bridge');
    s += '<text x="' + (A.x - 6) + '" y="' + (A.y + 48) + '" text-anchor="end" font-size="9" fill="#5b6675">SB1: NW-SE</text>';
    s += '<text x="' + (B.x + 6) + '" y="' + (B.y + 48) + '" font-size="9" fill="#5b6675">SB2: NE-SW</text>';
    // antennas: loop, balun, crossover strap
    Object.keys(ANT).forEach(function (n) {
      var a = ANT[n], north = n.charAt(0) === 'N';
      s += '<g data-tip="' + (north ? 'b_loopN' : 'b_loopS') + '">' +
        '<rect x="' + a.x + '" y="' + a.y + '" width="56" height="40" rx="3" fill="#fff" stroke="#E0A800" stroke-width="2.5"/>' +
        '<text x="' + (a.x + 28) + '" y="' + (a.y + 17) + '" text-anchor="middle" font-size="13" font-weight="700" fill="#8a94a3">' + n + '</text>' +
        '<text x="' + (a.x + 28) + '" y="' + (a.y + 32) + '" text-anchor="middle" font-size="8.5" fill="#1b2430">strap ' + (north ? 'R  0°' : 'L  180°') + '</text>' +
        '<text x="' + (a.x + 28) + '" y="' + (a.y + 52) + '" text-anchor="middle" font-size="8" fill="#5b6675">balun 1200→300 Ω</text></g>';
    });
    s += '<text x="358" y="20" text-anchor="middle" font-size="9" fill="#5b6675" data-tip="b_loopN">ALFORD LOOPS: CROSSOVER STRAP AND BALUN</text>';
    // RF phasor boxes
    Object.keys(PH).forEach(function (n) {
      var b = PH[n];
      s += '<g data-tip="b_phasor"><rect x="' + b.x + '" y="' + b.y + '" width="96" height="88" rx="5" fill="#f7f9fc" stroke="#d5dbe3"/>' +
        '<text x="' + (b.x + 5) + '" y="' + (b.y + 12) + '" font-size="9" font-weight="700" fill="#1F3264">' + n + ' RF</text>' +
        '<text id="ph' + n + 'Mag" x="' + (b.x + 91) + '" y="' + (b.y + 12) + '" text-anchor="end" font-size="9" fill="#007A81" font-weight="700"></text>' +
        '<line x1="' + (b.x + 8) + '" y1="' + (b.y + 40) + '" x2="' + (b.x + 90) + '" y2="' + (b.y + 40) + '" stroke="#d5dbe3"/>' +
        '<line x1="' + (b.x + 30) + '" y1="' + (b.y + 18) + '" x2="' + (b.x + 30) + '" y2="' + (b.y + 84) + '" stroke="#d5dbe3"/>' +
        '<g id="ph' + n + '"></g></g>';
    });
    s += '<text id="bRho" x="4" y="14" font-size="11" fill="#5b6675"></text>';
    s += '<text id="bQuadTxt" x="10" y="440" font-size="12" font-weight="700" fill="#C2410C"></text>';
    el('blkWrap').innerHTML = '<svg viewBox="0 0 570 450" role="img" aria-label="CVOR block diagram with RF phasors at each antenna">' +
      s + '</svg>' +
      '<p class="blknote"><b>Quadrature check:</b> switch the <b>90° Quad Piece</b> ON and one sideband feed OFF (dummy loaded). Properly phased, both loops of the other pair show the same |E| and the 30 Hz space modulation is 0%. Change <b>Sideband Phase</b> and watch the magnitudes split and the modulation return.</p>';
  })();
  function svgArrow(x0, y0, x1, y1, col, w) {
    if (Math.hypot(x1 - x0, y1 - y0) < 0.8) return '';
    var a = Math.atan2(y1 - y0, x1 - x0), h = 6;
    return '<line x1="' + x0.toFixed(1) + '" y1="' + y0.toFixed(1) + '" x2="' + (x1 - Math.cos(a) * h * 0.7).toFixed(1) + '" y2="' + (y1 - Math.sin(a) * h * 0.7).toFixed(1) + '" stroke="' + col + '" stroke-width="' + w + '"/>' +
      '<path d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' L' + (x1 - h * Math.cos(a - 0.45)).toFixed(1) + ' ' + (y1 - h * Math.sin(a - 0.45)).toFixed(1) + ' L' + (x1 - h * Math.cos(a + 0.45)).toFixed(1) + ' ' + (y1 - h * Math.sin(a + 0.45)).toFixed(1) + ' Z" fill="' + col + '"/>';
  }
  function drawBlock() {
    var t = state.rot, c = C(), L = 30, pc = d2r(carPh()), ps = d2r(tx.phi);
    Object.keys(PH).forEach(function (n) {
      var b = PH[n], ox = b.x + 30, oy = b.y + 40;
      var sv = loopSign(n, t) * c * tx.varMod / 100 * 1.6;      // sideband drawn 1.6x so it is easy to see
      var cx = ox + L * c * Math.cos(pc), cy = oy - L * c * Math.sin(pc);
      var sx = cx + L * sv * Math.cos(ps), sy = cy - L * sv * Math.sin(ps);
      el('ph' + n).innerHTML = svgArrow(ox, oy, cx, cy, COLORS.ref, 2.4) + svgArrow(cx, cy, sx, sy, COLORS.vari, 2.4) + svgArrow(ox, oy, sx, sy, COLORS.res, 1.8);
      var s = loopSign(n, t) * c * tx.varMod / 100;
      var mag = Math.hypot(c * Math.cos(pc) + s * Math.cos(ps), c * Math.sin(pc) + s * Math.sin(ps));
      el('ph' + n + 'Mag').textContent = '|E| ' + mag.toFixed(2);
    });
    el('bQuad').style.display = tx.quad ? '' : 'none';
    el('bQuadBypass').style.display = tx.quad ? 'none' : '';
    el('bDummy1').style.display = tx.sb1 ? 'none' : '';
    el('bDummy2').style.display = tx.sb2 ? 'none' : '';
    el('bPhi').textContent = tx.phi ? 'φ ' + sgn(tx.phi, 0) + '°' : '';
    el('bRho').textContent = 'ρ (goniometer) = ' + pad3(t + 135) + '°';
    var r = compute();
    el('bQuadTxt').textContent = tx.quad ? 'QUADRATURE CHECK: 30 Hz space mod at the aircraft ' + r.varMod.toFixed(1) + '%' : '';
  }

  // ---- Graph: detected 30 Hz signals over one cycle -------------------------
  var GM = { l: 46, r: 62, t: 34, b: 42 };
  function drawGraph(r) {
    var ctx = gr.ctx, W = gr.w, H = gr.h, i, x; clear(gr);
    var x0 = GM.l, x1 = W - GM.r, yb = H - GM.b, yt = GM.t, ym = (yt + yb) / 2, amp = (yb - yt) / 2 / 1.45;
    function X(ph) { return x0 + (x1 - x0) * ph / 360; }
    function Y(v) { return ym - v * amp; }
    var cur = cyclePos(r);   // graph starts at the reference positive crossover
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1; ctx.strokeRect(x0, yt, x1 - x0, yb - yt);
    for (i = 0; i <= 360; i += 45) {
      x = X(i); ctx.strokeStyle = '#e3e8ee'; ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
      text(ctx, i + '°', x, yb + 14, { align: 'center', size: 12, color: COLORS.muted });
    }
    text(ctx, '0 ms', x0, yb + 31, { align: 'center', size: 12, color: COLORS.muted });
    text(ctx, (CYCLE_MS / 2).toFixed(1) + ' ms', X(180), yb + 31, { align: 'center', size: 12, color: COLORS.muted });
    text(ctx, CYCLE_MS.toFixed(1) + ' ms', x1, yb + 31, { align: 'center', size: 12, color: COLORS.muted });
    text(ctx, 'degrees of the 30 Hz cycle from the reference positive crossover', X(90), yb + 31, { align: 'center', size: 12, color: COLORS.muted });
    ctx.strokeStyle = '#8a94a3'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(x0, ym); ctx.lineTo(x1, ym); ctx.stroke(); ctx.setLineDash([]);
    ctx.save(); ctx.translate(14, ym); ctx.rotate(-Math.PI / 2);
    text(ctx, 'Detected level', 0, 0, { align: 'center', base: 'middle', size: 12, color: COLORS.muted }); ctx.restore();
    if (state.sub) {
      ctx.save(); ctx.translate(W - 10, ym); ctx.rotate(Math.PI / 2);
      text(ctx, 'Subcarrier (Hz)', 0, 0, { align: 'center', base: 'middle', size: 12, color: COLORS.ref }); ctx.restore();
      [[10440, 1], [9960, 0], [9480, -1]].forEach(function (f) { text(ctx, String(f[0]), x1 + 4, Y(f[1]) + 4, { size: 12, color: COLORS.ref }); });
    }
    function pass(fn) {
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, X(cur) - x0, H); ctx.clip(); fn(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(X(cur), 0, x1 - X(cur), H); ctx.clip(); ctx.globalAlpha = 0.28; fn(); ctx.restore();
    }
    function curve(f, col, w, dash) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      for (var j = 0; j <= 720; j++) { var ph = j / 2; if (j) ctx.lineTo(X(ph), Y(f(ph))); else ctx.moveTo(X(ph), Y(f(ph))); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    pass(function () {
      if (state.sub && r.refMod > 0) curve(function (ph) { return (tx.dev / 16) * Math.sin(d2r(ph)); }, 'rgba(26,153,64,.28)', 13);
      if (state.env && r.dc > 0) curve(function (ph) { return (fieldMag(state.radial, ph + r.refPeak - 90) / r.dc - 1) / 0.30; }, 'rgba(0,122,129,.30)', 13);
      curve(function (ph) { return r.refA * Math.sin(d2r(ph)); }, COLORS.ref, 3);
      curve(function (ph) { return r.varA * Math.sin(d2r(ph - r.lag)); }, COLORS.vari, 3);
    });
    // crossovers and the radial bracket (once the trace has passed them)
    if (r.ind !== null) {
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = COLORS.ref; ctx.beginPath(); ctx.arc(X(0) + 1, ym, 7.5, 0, 2 * Math.PI); ctx.stroke();
      if (cur >= r.lag) {
        x = X(r.lag); ctx.strokeStyle = COLORS.vari; ctx.beginPath(); ctx.arc(x, ym, 7.5, 0, 2 * Math.PI); ctx.stroke();
        var yy = yt - 9;
        ctx.strokeStyle = COLORS.hi; ctx.fillStyle = COLORS.hi; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(x0, yy); ctx.lineTo(x - 2, yy); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x - 8, yy - 4); ctx.lineTo(x - 8, yy + 4); ctx.closePath(); ctx.fill();
        var lbl = 'Variable lags ' + r.lag.toFixed(0) + '° = radial ' + deg3(r.lag), tw = 200, lx = r.lag < 180 ? x + tw / 2 + 4 : (x0 + x) / 2;   // beside a short arrow, on a long one
        ctx.fillStyle = '#fff'; ctx.fillRect(lx - tw / 2, yy - 8, tw, 15);
        text(ctx, lbl, lx, yy + 4, { align: 'center', size: 12, bold: true, color: COLORS.hi });
      }
    } else {
      text(ctx, 'FLAG: ' + r.why, X(180), yt - 6, { align: 'center', size: 12, bold: true, color: '#C62828' });
    }
    var idk = identState(performance.now());
    if (idk) {
      ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(x1 - 128, yt + 3, 125, 17);
      text(ctx, 'IDENT ' + IDENT_CODE + ' (1020 Hz)', x1 - 6, yt + 16, { align: 'right', size: 12, bold: true, color: idk === 2 ? COLORS.ident : 'rgba(124,58,237,.4)' });
    }
    x = X(cur); ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, yt); ctx.lineTo(x, yb); ctx.stroke();
    if (r.refA > 0) dot(ctx, x, Y(r.refA * Math.sin(d2r(cur))), COLORS.ref, angDiff(cur, 90) <= PEAK_WIN);
    if (r.dc > 0) dot(ctx, x, Y(r.varA * Math.sin(d2r(cur - r.lag))), COLORS.vari, r.ind !== null && angDiff(cur, 90 + r.lag) <= PEAK_WIN);
  }

  // marker where the present-moment line crosses a trace; it gains a ring at the peak
  function dot(ctx, x, y, col, big) {
    ctx.fillStyle = col; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
    if (big) { ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 11, 0, 2 * Math.PI); ctx.stroke(); }
  }

  // ---- Graph: signal path view, one 30 Hz cycle from the two feeds (carrier, sidebands) to the receiver ----
  // Every row shares the time scale of the detected view. The rows change only with the adjustments and the
  // aircraft position, so they are drawn once into two buffers (background, traces) and reused while the pattern turns.
  var SM = { l: 196, r: 62 };
  var ROW = {   // y of the middle and half height available to each row
    ref: { y: 50, h: 24 }, sub: { y: 119, h: 22 }, sb1: { y: 189, h: 25 }, sb2: { y: 244, h: 25 }, air: { y: 356, h: 70 }, det: { y: 511, h: 44 } };
  var stkBg = document.createElement('canvas'), stkTr = document.createElement('canvas'), stkKey = '';
  stkBg.width = stkTr.width = stk.c.width; stkBg.height = stkTr.height = stk.c.height;
  function sX(ph) { return SM.l + (stk.w - SM.l - SM.r) * ph / 360; }
  function rhoAt(ph, r) { return ph + r.refPeak + 45; }                   // goniometer angle at cycle position ph
  function sbLevel(n, ph, r) {                                             // sideband level, 1 = nominal peak
    var g = gon(rhoAt(ph, r)); return C() * tx.varMod / 30 * (n === 1 ? g.g1 : g.g2);
  }
  function subWave(ph) {                                                   // subcarrier with exaggerated frequency swing
    return Math.sin(2 * Math.PI * SUB_CYCLES * ph / 360 + SUB_CYCLES * SUB_SWING * (tx.dev / 16) * (1 - Math.cos(d2r(ph))));
  }
  function buildStack(r) {
    var ctx = stkBg.getContext('2d'), x0 = sX(0), x1 = sX(360), yT = 24, yB = 560, i, R0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, stk.w, stk.h);
    // bands that group the rows by where the signal is
    [[24, 152, 'CARRIER', '(transmitter)'], [160, 272, 'SIDEBANDS', '(goniometer)'], [280, 432, 'IN SPACE'], [440, 560, 'RECEIVER']].forEach(function (b) {
      ctx.fillStyle = '#f7f9fc'; ctx.fillRect(4, b[0], x1 - 4, b[1] - b[0]);
      ctx.fillStyle = COLORS.navy; ctx.fillRect(4, b[0], 34, b[1] - b[0]);
      ctx.save(); ctx.translate(21.5, (b[0] + b[1]) / 2); ctx.rotate(-Math.PI / 2);
      text(ctx, b[2], 0, b[3] ? -7 : 0, { align: 'center', base: 'middle', size: 12, bold: true, color: '#ffffff' });
      if (b[3]) text(ctx, b[3], 0, 8, { align: 'center', base: 'middle', size: 12, color: '#ffffff' }); ctx.restore();
    });
    for (i = 0; i <= 360; i += 45) {
      ctx.strokeStyle = '#dde3ea'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sX(i), yT); ctx.lineTo(sX(i), yB); ctx.stroke();
      text(ctx, i + '°', sX(i), yB + 15, { align: 'center', size: 12, color: COLORS.muted });
    }
    ctx.strokeStyle = '#aab4c0'; ctx.setLineDash([4, 4]);
    Object.keys(ROW).forEach(function (k) { ctx.beginPath(); ctx.moveTo(x0, ROW[k].y); ctx.lineTo(x1, ROW[k].y); ctx.stroke(); });
    ctx.setLineDash([]);
    [[0, '0 ms'], [180, (CYCLE_MS / 2).toFixed(1) + ' ms'], [360, CYCLE_MS.toFixed(1) + ' ms']].forEach(function (m) {
      text(ctx, m[1], sX(m[0]), yB + 31, { align: 'center', size: 12, color: COLORS.muted }); });
    text(ctx, 'degrees from the reference positive crossover', sX(90), yB + 31, { align: 'center', size: 12, color: COLORS.muted });
    function label(k, t1, t2, t3, col) {
      R0 = ROW[k]; text(ctx, t1, 46, R0.y - (t3 ? 11 : 4), { size: 13, bold: true, color: col });
      text(ctx, t2, 46, R0.y + (t3 ? 5 : 12), { size: 12, color: COLORS.muted });
      if (t3) text(ctx, t3, 46, R0.y + 20, { size: 12, color: COLORS.muted });
    }
    label('ref', '30 Hz reference tone', 'same for every aircraft', '', COLORS.ref);
    label('sb1', 'Sideband 1: sin ρ', tx.sb1 ? 'NW-SE pair' : 'OFF: dummy loaded', '', COLORS.vari);
    label('sb2', 'Sideband 2: −cos ρ', tx.sb2 ? 'NE-SW pair' : 'OFF: dummy loaded', '', COLORS.vari);
    label('sub', '9960 Hz subcarrier', 'frequency follows the', 'reference tone', COLORS.ref);
    label('air', 'Signal at the aircraft', 'swell = 30 Hz variable', 'ripple = subcarrier', COLORS.res);
    label('det', 'Detected 30 Hz', 'green: reference', 'blue: variable', COLORS.ink);

    ctx = stkTr.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, stk.w, stk.h); ctx.lineJoin = 'round';
    function curve(k, f, col, w, n, dash) {
      var y = ROW[k].y, h = ROW[k].h; n = n || 360;
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.setLineDash(dash || []); ctx.beginPath();
      for (var j = 0; j <= n; j++) { var ph = 360 * j / n, yy = y - h * f(ph); if (j) ctx.lineTo(sX(ph), yy); else ctx.moveTo(sX(ph), yy); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    function rf(ph) { return Math.cos(2 * Math.PI * RF_CYCLES * ph / 360); }
    if (tx.pwr <= 0) return;
    if (tx.dev > 0) curve('ref', function (ph) { return 0.8 * (tx.dev / 16) * Math.sin(d2r(ph)); }, COLORS.ref, 2.5);
    [1, 2].forEach(function (n) {
      var k = 'sb' + n, f = function (ph) { return 0.62 * sbLevel(n, ph, r); };
      if (!tx['sb' + n] || tx.varMod <= 0) return;
      curve(k, function (ph) { return f(ph) * rf(ph); }, 'rgba(26,82,173,.38)', 1, 3400);
      curve(k, f, COLORS.vari, 2.2); curve(k, function (ph) { return -f(ph); }, COLORS.vari, 1.3, 360, [4, 3]);
      for (var q = 0; q < 360; q += 1) {     // + / − at the middle of each lobe
        var a = Math.abs(f(q)), b = Math.abs(f(mod(q - 1, 360))), c = Math.abs(f(mod(q + 1, 360)));
        if (a >= b && a > c && a * ROW[k].h > 7) {
          var lx = Math.min(Math.max(sX(q), sX(0) + 9), sX(360) - 9);
          ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(lx, ROW[k].y, 8, 0, 2 * Math.PI); ctx.fill();
          text(ctx, f(q) > 0 ? '+' : '−', lx, ROW[k].y, { align: 'center', base: 'middle', size: 16, bold: true, color: COLORS.vari });
        }
      }
    });
    if (tx.refMod > 0) {
      curve('sub', function (ph) { return 0.72 * tx.refMod / 30 * subWave(ph); }, COLORS.ref, 1.5, 3400);
      [[0, 0], [90, 1], [180, 0], [270, -1]].forEach(function (f) {
        var lbl = Math.round(9960 + f[1] * tx.dev * 30) + ' Hz', cx = Math.max(sX(f[0]), sX(0) + 32);
        ctx.fillStyle = '#f7f9fc'; ctx.fillRect(cx - 32, ROW.sub.y + 18, 64, 12);
        text(ctx, lbl, cx, ROW.sub.y + 28, { align: 'center', size: 12, bold: f[1] !== 0, color: COLORS.ref });
      });
    }
    var m = tx.refMod / 100, K = 1 / 2.05;     // K keeps the tallest signal inside its row
    function envl(ph) { return fieldMag(state.radial, ph + r.refPeak - 90); }
    function comp(ph) { return Math.max(0, envl(ph) + C() * m * subWave(ph)) * K; }
    curve('air', function (ph) { return comp(ph) * rf(ph); }, 'rgba(0,122,129,.55)', 1, 3400);
    curve('air', comp, 'rgba(0,122,129,.75)', 1, 1700); curve('air', function (ph) { return -comp(ph); }, 'rgba(0,122,129,.75)', 1, 1700);
    curve('air', function (ph) { return envl(ph) * K; }, COLORS.res, 2.8);
    curve('det', function (ph) { return 0.68 * r.refA * Math.sin(d2r(ph)); }, COLORS.ref, 3);
    curve('det', function (ph) { return 0.68 * r.varA * Math.sin(d2r(ph - r.lag)); }, COLORS.vari, 3);
  }
  function drawStack(r) {
    var key = JSON.stringify(tx) + state.radial, ctx = stk.ctx, W = stk.w, H = stk.h, cur = cyclePos(r), x = sX(cur), xp = Math.round(x * dpr);
    if (key !== stkKey) { buildStack(r); stkKey = key; }
    clear(stk);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(stkBg, 0, 0);
    if (xp > 0) ctx.drawImage(stkTr, 0, 0, xp, stk.c.height, 0, 0, xp, stk.c.height);
    ctx.globalAlpha = 0.28; ctx.drawImage(stkTr, xp, 0, stk.c.width - xp, stk.c.height, xp, 0, stk.c.width - xp, stk.c.height);
    ctx.restore();
    // the lag, on the detected row
    var y = ROW.det.y, yy = 452;
    if (r.ind !== null) {
      ctx.lineWidth = 2.5; ctx.strokeStyle = COLORS.ref; ctx.beginPath(); ctx.arc(sX(0) + 1, y, 7.5, 0, 2 * Math.PI); ctx.stroke();
      if (cur >= r.lag) {
        var xl = sX(r.lag), tw = 200, lx = r.lag < 180 ? xl + tw / 2 + 4 : (sX(0) + xl) / 2;   // beside a short arrow, on a long one
        ctx.strokeStyle = COLORS.vari; ctx.beginPath(); ctx.arc(xl, y, 7.5, 0, 2 * Math.PI); ctx.stroke();
        ctx.strokeStyle = COLORS.hi; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sX(0), yy); ctx.lineTo(xl, yy); ctx.stroke();
        ctx.fillStyle = COLORS.hi; ctx.beginPath(); ctx.moveTo(xl, yy); ctx.lineTo(xl - 8, yy - 4); ctx.lineTo(xl - 8, yy + 4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f7f9fc'; ctx.fillRect(lx - tw / 2, yy - 8, tw, 15);
        text(ctx, 'Variable lags ' + r.lag.toFixed(0) + '° = radial ' + deg3(r.lag), lx, yy + 4, { align: 'center', size: 12, bold: true, color: COLORS.hi });
      }
    } else text(ctx, 'FLAG: ' + r.why, sX(180), yy + 4, { align: 'center', size: 13, bold: true, color: '#C62828' });
    // one present-moment line through every row
    ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(x, 20); ctx.lineTo(x, 560); ctx.stroke();
    text(ctx, 'ρ ' + pad3(state.rot + 135) + '°, ' + (cur / 360 * CYCLE_MS).toFixed(1) + ' ms', Math.min(Math.max(x, sX(0) + 48), sX(360) - 30), 14, { align: 'center', size: 13, bold: true, color: COLORS.obs });
    if (tx.pwr <= 0) return;
    var atRef = angDiff(cur, 90) <= PEAK_WIN, atVar = r.ind !== null && angDiff(cur, 90 + r.lag) <= PEAK_WIN;
    if (tx.dev > 0) dot(ctx, x, ROW.ref.y - ROW.ref.h * 0.8 * (tx.dev / 16) * Math.sin(d2r(cur)), COLORS.ref, false);
    [1, 2].forEach(function (n) { if (tx['sb' + n] && tx.varMod > 0) dot(ctx, x, ROW['sb' + n].y - ROW['sb' + n].h * 0.62 * sbLevel(n, cur, r), COLORS.vari, false); });
    dot(ctx, x, ROW.air.y - ROW.air.h * fieldMag(state.radial, state.rot) / 2.05, COLORS.obs, false);
    if (r.refA > 0) dot(ctx, x, y - ROW.det.h * 0.68 * r.refA * Math.sin(d2r(cur)), COLORS.ref, atRef);
    dot(ctx, x, y - ROW.det.h * 0.68 * r.varA * Math.sin(d2r(cur - r.lag)), COLORS.vari, atVar);
  }

  // ---- What to watch for: three boxes that light up as they happen ----
  var storyHtml = '';
  function drawStory(r) {
    var h, cur = cyclePos(r), box = el('story');
    if (r.ind === null) {
      h = '<li class="st-flag"><b>No radial: ' + r.why + '.</b> ' + (r.why === 'no signal' ? 'Nothing is being radiated, so the receiver has nothing to compare.' :
        r.why === 'no reference' ? 'The variable is still there, but without the reference the receiver has no starting point to measure from.' :
        tx.quad && tx.varMod >= FLAG_MOD && (tx.sb1 || tx.sb2) ? 'The quad piece holds the sidebands 90° from the carrier, so the signal does not swell and shrink at 30 Hz.' + (tx.phi === 0 ? ' That is what a good quadrature check looks like.' : '') :
        'The strength at the aircraft no longer swells and shrinks at 30 Hz, so there is nothing to compare with the reference.') + '</li>';
    } else {
      var az = maxAz(r.refPeak), d = +r.lag.toFixed(1), none = d < 0.05 || d > 359.95;
      h = '<li class="st-ref"><b>1. Reference peaks</b> Every aircraft gets it at the same instant' +
        (az === null ? '.' : angDiff(az, 0) < 0.25 ? ', as the pattern maximum passes magnetic north.' : '. The pattern maximum points to ' + deg3(az) + ' here, not magnetic north.') + '</li>' +
        '<li class="st-lag"><b>2. The delay</b> ' + (none ? 'None: both peak together. That is the 000° radial.' :
          d + '° of the cycle (' + (r.lag / 360 * CYCLE_MS).toFixed(1) + ' ms). That is the ' + deg3(r.lag) + ' radial.') + '<i class="bar" aria-hidden="true"><i id="stBar"></i></i></li>' +
        '<li class="st-var"><b>3. Variable peaks</b> ' + (az === null ? 'The 30 Hz variable at the aircraft is at its strongest.' : 'The pattern maximum is pointing at the aircraft, so the signal there is strongest.') + '</li>';
    }
    if (h !== storyHtml) { box.innerHTML = h; storyHtml = h; }
    if (r.ind === null) return;
    var since = mod(cur - 90, 360), li = box.children;
    li[0].classList.toggle('lit', angDiff(cur, 90) <= PEAK_WIN);
    li[1].classList.toggle('lit', since < r.lag);
    li[2].classList.toggle('lit', angDiff(cur, 90 + r.lag) <= PEAK_WIN);
    el('stBar').style.width = (r.lag > 0.05 ? Math.min(1, since / r.lag) * 100 : 100).toFixed(1) + '%';
  }

  // ---- Audio phasors at the aircraft -----------------------------------------
  // The resultant is what the receiver measures (r.lag, r.varA). SB1 (NW-SE) and SB2 (NE-SW) are 90 deg apart in audio
  // phase, so its parts along those two axes are the contributions of the pairs. Azimuth alignment turns both axes.
  function drawAudio(r) {
    var ctx = aph.ctx, W = aph.w, H = aph.h; clear(aph);
    var ox = W / 2 - 8, oy = H / 2, L = 62, th = state.radial;
    ctx.strokeStyle = COLORS.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(ox, oy, L, 0, 2 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ox - L - 6, oy); ctx.lineTo(ox + L + 6, oy); ctx.moveTo(ox, oy - L - 6); ctx.lineTo(ox, oy + L + 6); ctx.stroke();
    function P(a, len) { return [ox + len * L * Math.cos(d2r(a)), oy - len * L * Math.sin(d2r(a))]; }
    function neg(a) { a = Math.round(a); return (a ? '−' : '') + a + '°'; }
    if (r.refA > 0) {
      var pr = P(0, Math.min(1.15, r.refA));
      arrow(ctx, ox, oy, pr[0], pr[1], COLORS.ref, 2.5);
      text(ctx, 'REF 0°', W - 2, oy - 8, { size: 12, bold: true, align: 'right', color: COLORS.ref });
    }
    if (r.ind === null) {
      text(ctx, 'VAR: ' + r.why, W - 4, H - 6, { size: 12, bold: true, align: 'right', color: COLORS.res });
      return;
    }
    // each pair: its share of the resultant, named after the loop the aircraft is toward
    var parts = [];
    [[tx.sb1, 315, 'NW', 'SE'], [tx.sb2, 45, 'NE', 'SW']].forEach(function (q) {
      var axis = q[1] + (tx.align), v = r.varA * Math.cos(d2r(r.lag - axis));
      if (!q[0] || Math.abs(v) < 0.02) return;
      var lagA = mod(v >= 0 ? axis : axis + 180, 360);
      parts.push({ p: P(-lagA, Math.abs(v)), t: P(-lagA, Math.abs(v) + 0.2), v: Math.abs(v), l: (Math.cos(d2r(th - q[1])) >= 0 ? q[2] : q[3]) + ' ' + neg(lagA) });
    });
    ctx.globalAlpha = 0.8;
    parts.forEach(function (q) { arrow(ctx, ox, oy, q.p[0], q.p[1], COLORS.vari, 2); });
    ctx.globalAlpha = 1;
    var res = P(-r.lag, r.varA);
    if (parts.length === 2) {
      ctx.setLineDash([3, 3]); ctx.strokeStyle = 'rgba(26,82,173,.45)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(parts[0].p[0], parts[0].p[1]); ctx.lineTo(res[0], res[1]); ctx.lineTo(parts[1].p[0], parts[1].p[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    arrow(ctx, ox, oy, res[0], res[1], COLORS.res, 3);
    parts.forEach(function (q) {
      if (q.v < 0.25) return;
      var left = q.t[0] < ox; ctx.font = '12px Arial, Helvetica, sans-serif';
      var w = ctx.measureText(q.l).width, x = left ? Math.max(w + 2, q.t[0]) : Math.min(W - w - 2, q.t[0]), y = q.t[1] + (q.t[1] > oy ? 8 : 0);
      ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(left ? x - w - 1 : x - 1, y - 10, w + 2, 13);
      text(ctx, q.l, x, y, { size: 12, align: left ? 'right' : 'left', color: COLORS.vari });
    });
    text(ctx, 'VAR ' + neg(r.lag), W - 4, H - 6, { size: 13, bold: true, align: 'right', color: COLORS.res });
  }

  // ---- Aircraft indicator ------------------------------------------------
  var DEV_FULL = 10;
  function hdgEff(r) { return state.hdg === null ? r.trueBrg : state.hdg; }
  function courseInfo(r) {
    if (r.ind === null) return null;
    var b = r.brg, to = Math.abs(mod(state.crs - b + 180, 360) - 180) < 90;
    var dev = to ? mod(b - state.crs + 180, 360) - 180 : -(mod(b + 180 - state.crs + 180, 360) - 180);
    return { to: to, dev: dev };
  }
  function drawIndicator(r) {
    var ci = courseInfo(r);
    window.drawHSI(ind.ctx, ind.w, ind.h, { hdg: hdgEff(r), brg: r.brg, crs: state.crs, dev: ci ? ci.dev : 0, to: ci ? ci.to : null,
      flag: r.ind === null, dme: '---', devFull: DEV_FULL });
  }

  // ---- Legends -----------------------------------------------------------
  function sw(cls) { return '<i class="sw ' + cls + '"></i>'; }
  el('patLegend').innerHTML =
    '<span tabindex="0" data-tip="limacon">' + sw('res') + 'Resultant (limacon)</span>' +
    '<span tabindex="0" data-tip="maxarrow"><b style="color:#007A81">➔</b> Pattern maximum</span>' +
    '<label class="chk"><input type="checkbox" id="carChk" checked> <span data-tip="carrier">' + sw('car') + 'Carrier</span></label>' +
    '<label class="chk"><input type="checkbox" id="sbChk" checked> <span data-tip="sbpat">' + sw('sbp') + 'Sidebands (+ / −)</span></label>' +
    '<span tabindex="0" data-tip="antennas">' + sw('ant') + 'Alford loops</span>' +
    '<span tabindex="0" data-tip="aircraft">' + sw('obs') + 'Aircraft</span>' +
    '<span tabindex="0" data-tip="north"><b style="color:#B8860B">▼</b> Magnetic north</span>' +
    '<span class="muted">Drag the aircraft, or use ◀ ▶ or the ← → keys.</span>';
  el('blkLegend').innerHTML =
    '<span tabindex="0" data-tip="b_phasor">' + sw('ref30') + 'Carrier</span>' +
    '<span tabindex="0" data-tip="b_phasor">' + sw('var30') + 'Sideband</span>' +
    '<span tabindex="0" data-tip="b_phasor">' + sw('res') + 'Resultant (RF phasor sum)</span>' +
    '<span class="muted">RF phasors only, not audio phase or azimuth. Counterclockwise = advanced. Sideband drawn 1.6× longer for clarity.</span>';
  el('grLegend').innerHTML =
    '<span tabindex="0" data-tip="reference">' + sw('ref30') + 'Reference 30 Hz (from the FM subcarrier)</span>' +
    '<span tabindex="0" data-tip="variable">' + sw('var30') + 'Variable 30 Hz (from the AM)</span>' +
    '<span tabindex="0" data-tip="crossover"><i class="sw" style="width:9px;height:9px;border-radius:50%;background:none;border:2.5px solid #1A52AD;box-sizing:border-box"></i>Positive crossovers</span>' +
    '<span tabindex="0" data-tip="measrad">' + sw('hi') + 'Phase lag = radial</span>' +
    '<span tabindex="0" data-tip="graph">' + sw('obs') + 'Present moment</span>' +
    '<label class="chk"><input type="checkbox" id="envChk"> <span data-tip="envelope"><i class="sw wide env"></i>Show AM envelope</span></label>' +
    '<label class="chk"><input type="checkbox" id="subChk"> <span data-tip="subfreq"><i class="sw wide sub"></i>Show 9960 Hz subcarrier frequency</span></label>';

  el('skLegend').innerHTML =
    '<span tabindex="0" data-tip="s_sub">' + sw('ref30') + 'Carrier (transmitter)</span>' +
    '<span tabindex="0" data-tip="s_gon">' + sw('var30') + 'Sidebands (goniometer)</span>' +
    '<span tabindex="0" data-tip="s_air">' + sw('res') + 'Signal at the aircraft</span>' +
    '<span tabindex="0" data-tip="s_det">' + sw('hi') + 'After detection</span>' +
    '<span tabindex="0" data-tip="graph">' + sw('obs') + 'Present moment</span>' +
    '<span class="muted">Not to scale: far fewer RF and subcarrier cycles are drawn than there really are, and the subcarrier swing is exaggerated.</span>';

  // ---- Readouts ----------------------------------------------------------
  var DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  function compassName(a) { return DIRS[Math.round(mod(a, 360) / 45) % 8]; }
  function setCell(id, txt, warn) { var c = el(id); put(c, txt); c.classList.toggle('warn', !!warn); }
  function updateReadouts(r) {
    put(el('angText'), 'Aircraft on the ' + deg3(state.radial) + ' radial (' + compassName(state.radial) + ')');
    setCell('rdRadial', deg3(state.radial));
    setCell('rdRef', r.refA > 0 ? '0.0°' : '—');
    setCell('rdVar', r.ind === null ? '—' : 'lags ' + r.lag.toFixed(1) + '°');
    setCell('rdInd', r.ind === null ? 'FLAG (' + r.why + ')' : deg3(r.ind), r.ind === null);
    setCell('rdErr', r.ind === null ? '—' : (Math.abs(r.err) < 0.05 ? '0.0°' : sgn(r.err, 1) + '°'), r.ind !== null && Math.abs(r.err) > 1.0);
    setCell('rdVarMod', r.varMod.toFixed(1) + ' %', Math.abs(r.varMod - 30) > 2);
    setCell('rdRefMod', r.refMod.toFixed(1) + ' %', Math.abs(r.refMod - 30) > 2);
    setCell('rdDev', r.dev.toFixed(1) + ' (±' + Math.round(r.dev * 30) + ' Hz)', r.dev < 15 || r.dev > 17);
  }

  // ---- Controls ----------------------------------------------------------
  function round(v, step) { var p = Math.max(0, -Math.floor(Math.log10(step))) + 1; return +v.toFixed(p); }
  function holdButton(btn, action) {
    var timer = null, start = 0;
    function stop() { clearTimeout(timer); timer = null; }
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || btn.disabled) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      start = Date.now();
      action(e.shiftKey ? 10 : 1, e.shiftKey);
      timer = setTimeout(function rep() {
        var held = Date.now() - start;
        action(e.shiftKey ? 10 : (held > 2500 ? 5 : 1), e.shiftKey);
        timer = setTimeout(rep, held > 1200 ? 45 : 90);
      }, 400);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, stop); });
    btn.addEventListener('click', function (e) { if (e.detail === 0) action(e.shiftKey ? 10 : 1, e.shiftKey); });
  }
  var host;
  // nominalOn: the switch position that counts as nominal (the quad piece is nominally OFF)
  function toggleRow(id, label, tip, get, set, nominalOn) {
    if (nominalOn === undefined) nominalOn = true;
    var row = document.createElement('div'); row.className = 'txon';
    row.innerHTML = '<span class="txlbl"><span data-tip="' + tip + '" id="' + id + 'Lbl">' + label + '</span></span>' +
      '<button type="button" role="switch" aria-checked="true" aria-labelledby="' + id + 'Lbl" id="' + id + 'Btn" class="txtoggle on">' +
      '<span class="knob" aria-hidden="true"></span><span class="txt" id="' + id + 'Txt">ON</span></button>';
    host.appendChild(row);
    el(id + 'Btn').addEventListener('click', function () { set(!get()); render(); });
    return function () {
      var on = get(), b = el(id + 'Btn');
      b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); el(id + 'Txt').textContent = on ? 'ON' : 'OFF';
    };
  }
  function stepRow(key, name, tip, dec, inc, rst, decLbl, incLbl) {
    var row = document.createElement('div'); row.className = 'ctl';
    row.innerHTML =
      '<span class="name"><span data-tip="' + tip + '">' + name + '</span></span>' +
      '<output class="val" id="val-' + key + '" aria-live="polite"></output>' +
      '<div class="btns">' +
      '<button type="button" aria-label="' + (decLbl || 'Decrease ' + name) + '">' + (decLbl ? '◀' : '▼') + '</button>' +
      '<button type="button" aria-label="' + (incLbl || 'Increase ' + name) + '">' + (incLbl ? '▶' : '▲') + '</button>' +
      '<button type="button" class="rst" id="rst-' + key + '" aria-label="Reset ' + name + '" title="Reset ' + name + '">↺</button></div>';
    host.appendChild(row);
    var b = row.querySelectorAll('button');
    holdButton(b[0], dec); holdButton(b[1], inc);
    b[2].addEventListener('click', function () { rst(); render(); });
    return row;
  }
  function addCtl(c) {
    function bump(dir, m) { tx[c.key] = round(Math.max(c.min, Math.min(c.max, tx[c.key] + dir * c.step * (m || 1))), c.step); render(); }
    stepRow(c.key, c.name, c.tip, function (m) { bump(-1, m); }, function (m) { bump(1, m); }, function () { tx[c.key] = c.nominal; });
  }
  function ctlOf(k) { return CONTROLS.filter(function (c) { return c.key === k; })[0]; }

  host = el('simControls');
  var updRun = toggleRow('rot', 'Pattern rotation', 'rotate', function () { return state.running; }, function (v) { state.running = v; });
  stepRow('speed', 'Rotation speed', 'speed',
    function () { state.speed = Math.min(SPEEDS.length - 1, state.speed + 1); render(); },
    function () { state.speed = Math.max(0, state.speed - 1); render(); },
    function () { state.speed = SPEED_NOM; }, 'Slower', 'Faster');
  function stepRot(dir, fine) { state.running = false; state.rot = mod(Math.round(state.rot) + dir * (fine ? 1 : 5), 360); render(); }
  stepRow('rot', 'Step rotation', 'step',
    function (m, sh) { stepRot(-1, sh); }, function (m, sh) { stepRot(1, sh); },
    function () { state.rot = 0; }, 'Step back', 'Step forward');
  host.lastElementChild.classList.add('nobot');

  host = el('txControls');
  addCtl(ctlOf('pwr')); addCtl(ctlOf('refMod')); addCtl(ctlOf('dev')); addCtl(ctlOf('idMod'));
  var updIdentTog = toggleRow('ident', 'Identification', 'c_ident', function () { return tx.ident; }, function (v) { tx.ident = v; if (!v) stopIdent(); });
  (function () {   // "Hear ident" button between the label and the switch
    var hb = document.createElement('button'); hb.type = 'button'; hb.id = 'identPlay'; hb.className = 'hearbtn';
    hb.setAttribute('data-tip', 'identplay'); hb.textContent = '▶ Hear';
    el('identBtn').parentNode.insertBefore(hb, el('identBtn'));
    hb.addEventListener('click', function () { if (identPlaying) stopIdent(); else playIdent(); });
  })();
  host.lastElementChild.classList.add('nobot');

  host = el('antControls');
  addCtl(ctlOf('align')); addCtl(ctlOf('varMod')); addCtl(ctlOf('phi')); addCtl(ctlOf('bal'));
  var g = document.createElement('div'); g.className = 'grp'; g.innerHTML = '<span data-tip="c_quad">Quadrature check</span>'; host.appendChild(g);
  var updQuad = toggleRow('quad', '90° Quad Piece', 'c_quad', function () { return tx.quad; }, function (v) { tx.quad = v; }, false);
  var updSb1 = toggleRow('sb1', 'SB1 feed (NW-SE)', 'c_sb1', function () { return tx.sb1; }, function (v) { tx.sb1 = v; });
  var updSb2 = toggleRow('sb2', 'SB2 feed (NE-SW)', 'c_sb2', function () { return tx.sb2; }, function (v) { tx.sb2 = v; });
  host.lastElementChild.classList.add('nobot');

  function updIdent() {
    updIdentTog();
    var hb = el('identPlay'); hb.disabled = !tx.ident || tx.pwr <= 0;
    hb.textContent = identPlaying ? '■ Stop' : '▶ Hear';
    hb.setAttribute('aria-label', identPlaying ? 'Stop ident' : 'Hear ident');
  }
  // ---- Ident audio: Morse code at 1020 Hz ----
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
    L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
    X: '-..-', Y: '-.--', Z: '--..' };
  var audioCtx = null, identPlaying = false, identTimer = null, identNodes = [];
  function playIdent() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var dot = 0.12, t = audioCtx.currentTime + 0.05, lvl = 0.25 * Math.min(1, tx.idMod / 5);
    var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.frequency.value = 1020; osc.type = 'sine'; gain.gain.value = 0;
    osc.connect(gain); gain.connect(audioCtx.destination);
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += dot * 2;
      (MORSE[ch] || '').split('').forEach(function (sym) {
        var len = sym === '.' ? dot : dot * 3;
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(lvl, t + 0.005);
        gain.gain.setValueAtTime(lvl, t + len - 0.005); gain.gain.linearRampToValueAtTime(0, t + len);
        t += len + dot;
      });
    });
    osc.start(); osc.stop(t + 0.05);
    identNodes = [osc, gain]; identPlaying = true; idT0 = performance.now() + 50; render();
    identTimer = setTimeout(stopIdent, (t - audioCtx.currentTime + 0.1) * 1000);
  }
  var ID_DOT = 120, idEls = [], idLen = 0, idT0 = performance.now() + 2000;
  (function () {
    var t = 0;
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += ID_DOT * 2;
      (MORSE[ch] || '').split('').forEach(function (sym) {
        var len = sym === '.' ? ID_DOT : ID_DOT * 3; idEls.push([t, t + len]); t += len + ID_DOT;
      });
    });
    idLen = t;
  })();
  // 0 = not sending, 1 = sending (between elements), 2 = key down
  function identState(now) {
    if (!tx.ident || tx.pwr <= 0 || tx.idMod <= 0 || now < idT0) return 0;
    var ph = (now - idT0) % ID_EVERY; if (ph >= idLen) return 0;
    return idEls.some(function (e) { return ph >= e[0] && ph < e[1]; }) ? 2 : 1;
  }
  function stopIdent() {
    clearTimeout(identTimer);
    identNodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (_) {} });
    identNodes = []; if (identPlaying) { identPlaying = false; render(); }
  }

  // Course and heading controls under the indicator (same as the TACAN sim)
  (function () {
    var box = el('hsiCtl');
    var top = document.createElement('div'); top.className = 'iauto';
    top.innerHTML = '<span class="ilbl"><span data-tip="crsauto">Course</span></span><button type="button" class="ghost" tabindex="-1" aria-hidden="true">◀</button>' +
      '<span class="acell"><button type="button" class="autobtn" id="crsAuto" aria-pressed="true" data-tip="crsauto">AUTO</button></span>' +
      '<button type="button" class="ghost" tabindex="-1" aria-hidden="true">▶</button><button type="button" class="ghost rst" tabindex="-1" aria-hidden="true">↺</button>';
    box.appendChild(top);
    el('crsAuto').addEventListener('click', function () { state.crsAuto = !state.crsAuto; render(); });
    function row(id, lbl, tip, dec, inc, rst) {
      var d = document.createElement('div'); d.className = 'irow';
      d.innerHTML = '<span class="ilbl"><span data-tip="' + tip + '">' + lbl + '</span></span>' +
        '<button type="button" aria-label="' + lbl + ' left">◀</button><output id="' + id + '" aria-live="polite"></output>' +
        '<button type="button" aria-label="' + lbl + ' right">▶</button><button type="button" class="rst" id="' + id + 'Rst" aria-label="Reset ' + lbl + '" title="Reset ' + lbl + '">↺</button>';
      box.appendChild(d);
      var b = d.querySelectorAll('button');
      holdButton(b[0], dec); holdButton(b[1], inc); b[2].addEventListener('click', function () { rst(); render(); });
    }
    function turn(d, m) { var h = state.hdg === null ? compute().trueBrg : state.hdg; state.hdg = mod(Math.round(h) + d * m, 360); render(); }
    function crsStep(d, m) { state.crsAuto = false; state.crs = mod(state.crs + d * m, 360); render(); }
    row('crsVal', 'CRS', 'crsctl', function (m) { crsStep(-1, m); }, function (m) { crsStep(1, m); }, function () { state.crsAuto = true; });
    row('hdgVal', 'HDG', 'hdgctl', function (m) { turn(-1, m); }, function (m) { turn(1, m); }, function () { state.hdg = null; });
  })();

  // ---- View switch -------------------------------------------------------
  function setView(v) {
    state.view = v;
    el('patWrap').hidden = v !== 'pat'; el('patLegend').hidden = v !== 'pat';
    el('blkWrap').hidden = v !== 'blk'; el('blkLegend').hidden = v !== 'blk';
    el('viewPat').setAttribute('aria-pressed', String(v === 'pat')); el('viewBlk').setAttribute('aria-pressed', String(v === 'blk'));
    var t = el('patTitle'); t.textContent = v === 'pat' ? 'Radiation pattern' : 'Block diagram and RF phasors'; t.setAttribute('data-tip', v === 'pat' ? 'pattern' : 'blockdiag');
    render();
  }
  el('viewPat').addEventListener('click', function () { setView('pat'); });
  el('viewBlk').addEventListener('click', function () { setView('blk'); });

  function setGraphView(v) {
    var det = v === 'det'; state.gview = v;
    el('grDetWrap').hidden = el('grLegend').hidden = !det;
    el('grStkWrap').hidden = el('skLegend').hidden = det;
    el('viewDet').setAttribute('aria-pressed', String(det)); el('viewStk').setAttribute('aria-pressed', String(!det));
    var t = el('grTitle'); t.textContent = det ? 'Detected 30 Hz signals at the aircraft' : 'Signal path: VOR to receiver'; t.setAttribute('data-tip', det ? 'graph' : 'grstk');
    render();
  }
  el('viewDet').addEventListener('click', function () { setGraphView('det'); });
  el('viewStk').addEventListener('click', function () { setGraphView('stk'); });

  // ---- Render ------------------------------------------------------------
  function render() {
    var r = compute();
    if (state.crsAuto && r.brg !== null) state.crs = mod(Math.round(r.brg), 360);
    updateReadouts(r);
    updRun(); updIdent(); updQuad(); updSb1(); updSb2();
    put(el('val-speed'), '1 rev / ' + SPEEDS[state.speed] + ' s');
    el('val-speed').classList.toggle('off', state.speed !== SPEED_NOM);
    el('rst-speed').disabled = state.speed === SPEED_NOM;
    live(el('val-rot'), !state.running); put(el('val-rot'), 'ρ = ' + pad3(state.rot + 135) + '°');
    el('rst-rot').disabled = Math.floor(state.rot) === 0 && !state.running;
    CONTROLS.forEach(function (c) {
      var v = el('val-' + c.key), moved = Math.abs(tx[c.key] - c.nominal) > 1e-9;
      put(v, c.fmt(tx[c.key])); v.classList.toggle('off', moved); el('rst-' + c.key).disabled = !moved;
    });
    el('quadBtn').classList.toggle('alt', tx.quad);
    var nom = makeTx(), moved = Object.keys(nom).some(function (k) { return tx[k] !== nom[k]; }) ||
      state.running !== !reduced || !state.crsAuto || state.hdg !== null || state.speed !== SPEED_NOM;
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    if (state.view === 'pat') drawPattern(r); else drawBlock();
    if (state.gview === 'det') drawGraph(r); else drawStack(r);
    drawStory(r);
    drawAudio(r);
    drawIndicator(r);
    put(el('hdgVal'), deg3(hdgEff(r)));
    el('hdgValRst').disabled = state.hdg === null; el('hdgVal').classList.toggle('off', state.hdg !== null);
    put(el('crsVal'), deg3(state.crs)); el('crsValRst').disabled = state.crsAuto; el('crsVal').classList.toggle('off', !state.crsAuto);
    var ab = el('crsAuto'); ab.setAttribute('aria-pressed', String(state.crsAuto)); ab.classList.toggle('on', state.crsAuto);
  }

  // ---- Animation ---------------------------------------------------------
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var last = performance.now(), lastId = 0;
  function tick(t) {
    var dt = Math.min(100, t - last); last = t;
    if (state.running) {
      state.rot = mod(state.rot + dt / (SPEEDS[state.speed] * 1000) * 360, 360);
      render();
    } else if (identState(t) !== lastId) render();
    lastId = identState(t);
    requestAnimationFrame(tick);
  }
  if (reduced) state.running = false;

  // ---- Aircraft position: buttons, keys, drag ---------------------------
  function setRadial(a) { a = mod(Math.round(a), 360); if (a !== state.radial) { state.radial = a; render(); } }
  holdButton(el('angDown'), function (m) { setRadial(state.radial - m); });
  holdButton(el('angUp'), function (m) { setRadial(state.radial + m); });
  el('angCenter').addEventListener('click', function () { setRadial(DEFAULT_RADIAL); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target.tagName; if (t === 'SELECT' || t === 'INPUT') return;
    if (e.target.classList && e.target.classList.contains('lesson-body')) return; // the arrows scroll the lesson text while it has the focus
    if (e.key === 'ArrowLeft') { setRadial(state.radial - (e.shiftKey ? 10 : 1)); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { setRadial(state.radial + (e.shiftKey ? 10 : 1)); e.preventDefault(); }
  });
  (function () {
    var cv = el('patternCanvas'), drag = false;
    function ang(ev) {
      var b = cv.getBoundingClientRect(), x = (ev.clientX - b.left) * pat.w / b.width - PC.x, y = (ev.clientY - b.top) * pat.h / b.height - PC.y;
      return { a: Math.atan2(x, -y) * 180 / Math.PI, r: Math.hypot(x, y) };
    }
    cv.addEventListener('pointerdown', function (ev) {
      var p = ang(ev); if (p.r < 40) return;
      drag = true; cv.classList.add('dragging');
      try { cv.setPointerCapture(ev.pointerId); } catch (_) {}
      setRadial(p.a); ev.preventDefault();
    });
    cv.addEventListener('pointermove', function (ev) { if (drag) setRadial(ang(ev).a); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = false; cv.classList.remove('dragging'); }); });
  })();
  el('carChk').addEventListener('change', function (e) { state.showCar = e.target.checked; render(); });
  el('sbChk').addEventListener('change', function (e) { state.showSb = e.target.checked; render(); });
  el('envChk').addEventListener('change', function (e) { state.env = e.target.checked; render(); });
  el('subChk').addEventListener('change', function (e) { state.sub = e.target.checked; render(); });

  // ---- Tooltips (hover, keyboard focus, or tap) --------------------------
  var tipEl = el('tip'), tipOwner = null, tipsOn = true;
  var TIP_ALWAYS = {};   // safety-critical tooltips would go here (always shown)
  try { tipsOn = localStorage.getItem('vorsim.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips();
    try { localStorage.setItem('vorsim.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
  });
  function showTip(target) {
    var key = target.getAttribute('data-tip'); if (!TIPS[key]) return;
    if (!tipsOn && !TIP_ALWAYS[key]) return;
    tipOwner = target; tipEl.innerHTML = TIPS[key]; tipEl.hidden = false;
    tipEl.classList.toggle('wide', key === 'vor');
    var r = target.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8);
    var y = r.bottom + 8; if (y + th > window.innerHeight - 8) y = r.top - th - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tipEl.hidden = true; tipOwner = null; }
  applyTips();
  document.querySelectorAll('[data-tip]').forEach(function (n) {
    if (n.tagName !== 'CANVAS' && !n.hasAttribute('tabindex') && n.tagName !== 'BUTTON') n.setAttribute('tabindex', '0');
  });
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (t && t.id === 'patternCanvas') t = null;
    if (t) { if (t !== tipOwner) showTip(t); } else if (tipOwner) hideTip();
  });
  document.addEventListener('focusin', function (e) { var t = e.target.closest && e.target.closest('[data-tip]'); if (t) showTip(t); });
  document.addEventListener('focusout', hideTip);
  document.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'mouse') return;
    var t = e.target.closest && e.target.closest('[data-tip]');
    if (t) { if (tipOwner === t) hideTip(); else showTip(t); } else hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });

  // ---- Reset -------------------------------------------------------------
  function resetAll() {
    tx = makeTx(); state.radial = DEFAULT_RADIAL; state.hdg = null; state.crsAuto = true; state.rot = 0; state.speed = SPEED_NOM; state.running = !reduced;
    stopIdent(); window.VorSim.tx = tx; render();
  }
  el('resetAllBtn').addEventListener('click', resetAll);

  window.VorSim = { resetAll: resetAll, state: state, tx: tx, compute: compute, render: render, setView: setView, setGraphView: setGraphView };
  render();
  requestAnimationFrame(tick);
})();
