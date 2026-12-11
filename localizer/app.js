/* Localizer Simulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model (single frequency, 14 element array)
 * ---------------------------------------------------
 * CSB: carrier + 90 Hz and 150 Hz sidebands. Each sideband = SDM/2 (-/+ DDM/2).
 * SBO: sidebands only. 90 Hz SBO at the SBO phase, 150 Hz SBO 180 deg from it.
 *      The SBO field reverses (180 deg) across centerline (null on centerline).
 * In space each tone's CSB and SBO sidebands add as vectors. The receiver only
 * detects the part of a sideband that is in phase with the carrier, so
 * DDM = in-phase 150 - in-phase 90 (PIR convention: negative = 90 Hz predominates).
 * SDM is unaffected by SBO; quadrature SBO (90 deg) gives 0 DDM everywhere.
 */
(function () {
  'use strict';

  // ---- Tunable constants -------------------------------------------------
  var EOC = 2.5;               // Edge of Course (deg): nominal settings give 0.155 DDM here
  var EDGE_DDM = 0.155;        // DDM for full scale CDI (150 uA)
  var FULL_SCALE_UA = 150;
  var FLAG_SDM = 0.35;         // NAV flag below this SDM
  var ANGLE_MAX = 35;          // observation range +/- deg (covers sector 2)
  // CSB RF level vs azimuth: 0 dB on centerline, -6 dB at 6 deg, -21 dB at 35 deg.
  // CSB and SBO field strength vs azimuth (dB), traced from FAA JO 6750.49 Fig 2-6
  // (14 element single frequency array, BW 9.0, CW 4.5). Symmetric about centerline.
  var RF_CURVE = [[0, 0], [1, -0.2], [2, -0.8], [2.5, -1.2], [3, -1.7], [4, -3.0], [5, -4.6], [6, -6.2], [7, -7.8],
                  [8, -9.3], [9, -10.8], [10, -12.2], [11, -13.2], [12, -13.7], [13, -13.7], [14, -13.5], [15, -13.2],
                  [16, -13.0], [17, -13.0], [18, -13.3], [19, -13.8], [20, -14.4], [22, -15.6], [24, -16.8], [26, -17.7],
                  [28, -18.3], [30, -19.0], [32, -20.2], [35, -22.4], [38, -24.6], [40, -25.9], [45, -30], [50, -35]];
  var SBO_CURVE = [[0, -60], [0.25, -27], [0.5, -21.5], [1, -15.5], [2, -10.0], [3, -7.5], [4, -6.2], [4.5, -6.0], [5, -6.1],
                   [6, -6.9], [7, -8.3], [8, -10.2], [9, -12.3], [10, -14.5], [11, -16.3], [12, -17.0], [13, -16.3],
                   [14, -15.0], [15, -14.2], [16, -13.9], [17, -13.9], [18, -14.3], [19, -15.2], [20, -16.4], [22, -18.6],
                   [24, -19.8], [25, -19.9], [26, -19.6], [28, -19.1], [29, -19.0], [30, -19.2], [32, -20.3], [35, -22.6],
                   [38, -25.0], [40, -26.3], [45, -31], [50, -36]];
  var SBO_WIDTH_OFFSET_DB = 20 * Math.log10(4.5 / 5);  // figure is a 4.5 deg course; ours is 5 deg, so less SBO
  // Nominal DDM vs azimuth (mirrored for the 150 Hz side), traced from FAA JO 6750.49 Fig 2-7
  // (same array; plot units are DDM x 1000) and scaled to put 0.155 at our 2.5 deg EoC.
  // Peaks near 7, 17 and 29 deg; low points near 12 and 23.5 deg.
  var FIG27 = [[0, 0], [1, 69], [2, 138], [2.5, 172], [3, 205], [4, 262], [5, 308], [6, 338], [7, 352], [8, 345],
               [9, 322], [10, 297], [11, 277], [12, 268], [13, 276], [14, 300], [15, 330], [16, 352], [17, 362],
               [18, 357], [19, 340], [20, 316], [21, 295], [22, 279], [23, 271], [23.5, 270], [24, 272], [25, 284],
               [26, 307], [27, 333], [28, 354], [29, 366], [30, 364], [31, 350], [32, 330], [33, 309], [34, 290],
               [35, 277], [36, 272], [37, 280], [38, 304], [40, 368], [50, 368]];
  var DDM_CURVE = FIG27.map(function (p) { return [p[0], p[1] / 1000 * (EDGE_DDM / 0.172)]; });
  // ---- Dual frequency (capture effect) 14/10 element array, traced from FAA JO 6750.49 Fig 2-8 / 2-9
  // (BW 9.0, CW 3.0). Field strength in dB relative to the course CSB peak. Symmetric about centerline.
  var CP = 8;                  // capture point (deg): CRS and CLR carriers equal (8.3 deg in the figure, rounded)
  var DF_CRS_CSB = [[0, 0], [1, -0.15], [2, -0.6], [3, -1.4], [4, -2.5], [5, -3.9], [6, -5.6], [7, -7.9], [8, -10.4],
                    [8.5, -11.8], [9, -13.2], [10, -16.5], [11, -21.5], [12, -28], [12.7, -40], [14, -50], [50, -50]];
  var DF_CRS_SBO = [[0, -60], [0.3, -35], [0.7, -25], [1, -20], [1.5, -14.5], [2, -10.5], [2.5, -8], [3, -6], [3.5, -4.5],
                    [4, -3.5], [4.5, -3], [5, -3.2], [6, -4.5], [7, -7], [8, -10.5], [9, -15], [10, -22], [10.8, -35],
                    [11.3, -50], [12, -35], [12.8, -26.5], [13.6, -35], [14.5, -50], [50, -50]];
  var DF_CLR_CSB = [[0, -15], [2, -14.6], [4, -13.4], [6, -11.8], [8, -10.4], [10, -10.0], [12, -10.6], [14, -12], [16, -14],
                    [18, -16], [20, -17.4], [22, -17.8], [25, -17.8], [28, -18.5], [30, -19.2], [33, -20.5], [35, -21.5],
                    [38, -24], [40, -26], [45, -31], [50, -36]];
  var DF_CLR_SBO = [[0, -60], [0.5, -40], [1, -33], [2, -26], [3, -22], [4, -19], [6, -15.5], [8, -13.3], [10, -12.4],
                    [12, -13], [14, -14.5], [16, -16.5], [18, -18.6], [20, -20], [22, -20.4], [25, -20.4], [28, -21],
                    [30, -21.8], [33, -23], [35, -24], [38, -26.5], [40, -28.5], [45, -33], [50, -38]];
  // DDM of each transmitter on its own. The course part follows Fig 2-9, whose course is 3.0 deg wide;
  // its azimuths are stretched x5/3 for our assumed 5 deg course (0.155 DDM at the 2.5 deg EoC).
  // The clearance part keeps the ~0.30 DDM of Fig 2-9.
  var DF_CRS_STRETCH = (2 * EOC) / 3.0;
  var DF_CRS_DDM = [[0, 0], [1, 0.105], [1.5, 0.155], [2, 0.2], [2.5, 0.245], [3, 0.29], [3.5, 0.33], [4, 0.37], [4.4, 0.395],
                    [5, 0.39], [5.7, 0.375], [6.5, 0.4], [7.2, 0.42], [8, 0.43], [9, 0.44], [10, 0.45], [50, 0.45]]
                    .map(function (p) { return [p[0] * DF_CRS_STRETCH, p[1]]; });
  var DF_CLR_DDM = [[0, 0], [2, 0.124], [2.5, 0.155], [4, 0.22], [6, 0.28], [8, 0.30], [9, 0.30], [10, 0.297], [12, 0.305], [15, 0.315],
                    [18, 0.313], [20, 0.31], [23, 0.299], [25, 0.296], [27, 0.298], [30, 0.300], [33, 0.302], [35, 0.301],
                    [37, 0.298], [38, 0.297], [40, 0.32], [50, 0.32]];
  var DF_CRS_SBO_OFFSET_DB = 20 * Math.log10(1 / DF_CRS_STRETCH); // a wider course needs less course SBO
  var SECTOR2 = [10, 35];      // flight inspection sector 2, where low clearance points are found
  // Monitor: Category I standards and tolerances [low alarm, low prealarm, nominal, high prealarm, high alarm].
  // RF level is a detected voltage in % of nominal (power % -> voltage % = 100 * sqrt(P/100)).
  // Width monitors read DDM at a fixed monitor point on the 150 Hz side, so modulation balance shifts them too:
  // course width at the 2.5 deg EoC; clearance width 1 and 2 at 10 and 35 deg, normalized to their table nominals.
  var MON = [
    { id: 'aln', name: 'Course Alignment*', tol: [-0.013, -0.010, 0.000, 0.010, 0.013], dp: 3, sign: true,
      cat: { 1: [-0.013, -0.010, 0.000, 0.010, 0.013], 2: [-0.009, -0.006, 0.000, 0.006, 0.009], 3: [-0.007, -0.004, 0.000, 0.004, 0.007] } },
    { id: 'sdm', name: 'Course SDM', tol: [36.0, 38.0, 40.0, 42.0, 44.0], dp: 1, unit: '%' },
    { id: 'rf', name: 'Course RF Level', tol: [90.0, 92.5, 100.0, 107.5, 110.0], dp: 1, unit: '%' },
    { id: 'wid', name: 'Course Width*', tol: [0.140, 0.144, 0.155, 0.166, 0.170], dp: 3 },
    { id: 'idt', name: 'Ident %', tol: [4.0, 6.0, 8.0, 10.0, 12.0], dp: 1, unit: '%' },
    { id: 'crf', name: 'CLR RF Level', tol: [90.0, 92.5, 100.0, 107.5, 110.0], dp: 1, unit: '%', df: true },
    { id: 'cw1', name: 'CLR Width 1*', tol: [0.300, 0.320, 0.350, 0.380, 0.400], dp: 3, df: true, at: 10 },
    { id: 'cw2', name: 'CLR Width 2*', tol: [0.230, 0.250, 0.275, 0.300, 0.330], dp: 3, df: true, at: 35 }
  ];
  var VEC_DB_SCALE = 1 / 3;    // vectors shrink with 1/3 of the RF level change (subtle, drawn only)
  var PAT_MAX = 50;            // angular extent drawn in the polar plot (real deg)
  var EXAG = 1.25;             // drawing exaggeration of angles in the polar plot
  var S0 = EDGE_DDM / 2;       // nominal SBO sideband (rel. to carrier) at EoC

  var COLORS = { csb: '#1A9940', sbo: '#1A52AD', res: '#007A81', obs: '#78350F', lowclr: '#C2410C', eoc: '#2b2f36',
                 clrCsb: '#E3171F', clrSbo: '#8000FF', clrRes: '#AD409F', cp: '#B8860B',
                 axis: '#8a94a3', ink: '#1b2430', muted: '#5b6675' };

  // Selectable azimuths: every degree from -35 to +35 plus the EoC points
  var AZ = [];
  for (var a = -ANGLE_MAX; a <= ANGLE_MAX; a++) AZ.push(a);
  AZ.push(-EOC, EOC);
  AZ.sort(function (x, y) { return x - y; });

  // ---- Definitions used for tooltips -------------------------------------
  var TIPS = {
    csb: '<b>CSB, Carrier with Sidebands.</b> The RF carrier amplitude modulated equally by 90 Hz and 150 Hz. It is radiated in phase from antenna pairs and is strongest on centerline. It sets the carrier level and SDM.',
    sbo: '<b>SBO, Sidebands Only.</b> 90 Hz and 150 Hz sidebands with the carrier suppressed. It is radiated in opposite phase from antenna pairs, so it has a null on centerline and reverses phase across it. SBO sets course width.',
    ddm: '<b>DDM, Difference in Depth of Modulation.</b> The 150 Hz modulation % minus the 90 Hz modulation %, divided by 100. 0.155 DDM gives full scale (150 µA) CDI deflection.',
    sdm: '<b>SDM, Sum of Depth of Modulation.</b> 90 Hz % plus 150 Hz %. Nominally 40%. SBO does not change SDM.',
    array: '<b>Single frequency, 14 element array.</b> A wide-aperture array. One course transmitter feeds all 14 antennas (7 pairs) with CSB and SBO on a single carrier frequency. The one signal provides both on-course guidance and clearance out to ±35°.',
    arrayDF: '<b>Dual frequency (capture effect), 14/10 element array.</b> A wide-aperture array that radiates two signals. All 14 antennas radiate the course (CRS) CSB and SBO, and 10 of them also radiate a clearance (CLR) CSB and SBO with a wider beam. The course carrier is offset about 4 to 5 kHz above the assigned frequency and the clearance carrier 4 to 5 kHz below, so both pass through the aircraft receiver (about 15 kHz bandwidth). Through capture effect the receiver follows the stronger signal: near centerline the course signal is at least 10 dB stronger, giving smooth guidance because the narrow course beam barely illuminates reflecting objects; at wide angles out to 35° the clearance signal predominates by at least 10 dB and provides strong fly-left/fly-right clearance.',
    eoc: '<b>EoC, Edge of Course.</b> The azimuth where DDM is 0.155 and the CDI reads full scale. Here 2.5°, a tailored width for roughly 8,000 ft from the localizer to threshold (700 ft wide at threshold).',
    txadj: 'Equipment agnostic adjustments. Each value is relative to nominal; orange means it has been moved from nominal. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    c_ddm: '<b>Modulation Balance.</b> The same as DDM, Difference in Depth of Modulation, radiated in the CSB itself. It sets the balance between the 90 Hz and 150 Hz modulation and shifts the course left or right. Another means of shifting the Course is trimming the antenna feed cables in the array.',
    c_sdm: '<b>SDM, Sum of Depth of Modulation.</b> Total CSB modulation, 90 Hz % + 150 Hz %. Changing SDM changes the sideband levels but not the course. This is always set to 40% in the Localizer.',
    c_sboMod: '<b>SBO % Mod.</b> SBO Percent of Modulation. This is always 100%. It is not adjustable in most systems.',
    c_csbPwr: '<b>RF Level.</b> CSB RF Power from the transmitter. This is often around 15W. Changes to CSB output power cause SBO to track in most modern transmitters to maintain the power ratios between the two. This simulation does the same: when RF Level changes, Sideband Amplitude follows by the same percentage, so DDM and course width are maintained.',
    c_sboPwr: '<b>Sideband Amplitude.</b> SBO RF Power from the transmitter. This is often in the milliwatt (mW) range. Changes to SBO output power affect the width of the localizer. More power decreases width. Less power widens the width. Note that when off course (not at centerline), DDM goes up when the width is narrowed and vice versa.',
    c_sboPhase: '<b>SBO Phase.</b> SBO RF phase relative to CSB. 0 degrees is assumed to be at optimum in this simulation. At 0° all of the SBO adds to DDM. At ±90° (quadrature) the SBO adds no DDM anywhere, which is how SBO phasing is checked. Any misphase widens the course.',
    pattern: 'Polar plot of field strength from the antenna array, viewed from above with the antenna at the bottom. The 90 Hz side is on the right, the 150 Hz side on the left.',
    obs: '<b>Observation point.</b> Where the PIR is located. Drag it, or step it 1° at a time from 35° on the 150 Hz side to 35° on the 90 Hz side. The EoC (2.5°) is also a stop. In sector 2 (10° to 35°) the point turns burnt orange at the <b>low clearance point</b>: the azimuth with the lowest DDM (microamps) in that sector on each side, as flight inspection reports it.',
    pir: '<b>PIR, Portable ILS Receiver.</b> The field test receiver used to measure the localizer signal. In DDM mode the large number is the DDM, a <b>unitless index</b> (a ratio from 0 to 1), not a percentage: 0.155 means the 150 Hz and 90 Hz depths differ by 15.5 percentage points (for example 27.75% vs 12.25%). The sign and the predominance window tell you which tone is stronger: <b>+ and 150</b> = 150 Hz predominates (right of course as seen from an approaching aircraft), <b>− and 90</b> = 90 Hz predominates (left of course). Field notation writes this as 0.155/90. On course the PIR still shows a sign and a tone at 0.000, because at its higher 0.0001 resolution one tone always predominates slightly; techs record that reading simply as 0.000. The bar graph under the number has one segment turned off to mark the DDM (center = 0, about 0.016 DDM per segment).',
    azbox: 'The azimuth of the observation point. Click it to return to centerline (0°).',
    ident: '<b>Ident Keying.</b> Identification uses a 1020 Hz tone modulated onto the CSB at 8%, transmitted every 30 seconds. The identifier is the letter I followed by the facility’s three-letter code. Identification uses Morse code to tell pilots the ILS is usable. The identification signal is removed from the Localizer whenever: (1) The facility is involved in maintenance activity that could affect the radiated signal. (2) The facility is being operated in a noncommissioned status. (3) The facility is being operated outside it’s reference parameters. Note: The Glide Slope does not transmit identification. Press ▶ to hear an example ident (sound is off until you press it).',
    modtype: '<b>Modulation Type.</b> <b>Normal</b>: 90 Hz and 150 Hz on both CSB and SBO. <b>90 Hz</b> or <b>150 Hz</b>: only that tone is transmitted (on CSB and SBO), so every azimuth reads that tone predominating and SDM drops to half. <b>RF Only</b>: an unmodulated carrier with no SBO, so DDM and SDM read 0 and the CDI shows a NAV flag. These modes are used for maintenance checks such as measuring each tone on its own or checking RF level.',
    track: '<b>SBO tracks CSB power.</b> In most modern transmitters, adjusting CSB power makes the SBO power follow by the same percentage, so the SBO/CSB power ratio stays fixed and DDM and course width are maintained. Adjusting SBO power by itself still changes the width. Uncheck this to see what happens to DDM and width when CSB power changes alone.',
    moncat: '<b>Equipment category.</b> Selects the Category I, II or III standards and tolerances. Only Course Alignment changes: ±0.010/±0.013 DDM (prealarm/alarm) for CAT I, ±0.006/±0.009 for CAT II and ±0.004/±0.007 for CAT III.',
    monitor: '<b>Monitor.</b> The executive monitor watches the radiated signal against the standards and tolerances for the selected category (CAT I, II or III). A <b>prealarm</b> (amber) is a maintenance alert that a parameter is about to reach a hard <b>alarm</b> (red), which removes the facility from service. Hover a row for its limits. Course Alignment and the widths are in DDM (+ = 150 Hz); RF level is a detected voltage in % of nominal. <b>Width follows alignment:</b> the width monitor looks at the 150 Hz side, so it sees modulation balance too (more 150 Hz reads higher, more 90 Hz lower), so a large alignment error can also cause a width prealarm or alarm. Check Course Alignment first to find the root cause. Clearance rows appear with the dual frequency array.<br><br>* Final tolerance will be established by flight inspection. These values apply to the executive and standby monitors of transmitter one and two.',
    txon: '<b>Transmitter On / Off.</b> Turns the selected transmitter off so it radiates nothing. In dual frequency each transmitter has its own switch: turning the clearance (CLR) off lets you check the course (CRS) signal on its own, for example during quadrature phasing. The monitor alarms when a transmitter is off.',
    resetall: '<b>Reset all adjustments.</b> Returns every transmitter setting (both transmitters in dual frequency) to nominal, turns transmitters back on and moves the observation point to centerline. It is highlighted whenever any setting is off nominal and greyed out when everything is nominal. The array type and monitor category stay as selected.',
    hmi: '<b>Hazardous Misleading Information (HMI).</b> Certain facility maintenance practices (for example, quadrature phasing or checking modulation balance) may require intentionally radiating HMI, but do not produce abnormal cockpit indications. Because pilots have accidentally used these signals despite NOTAMs and disabled Morse code identifiers, technicians should minimize radiating HMI to the maximum extent possible.',
    scope: '<b>Oscilloscope (at Transmitter).</b> The detected audio of the selected transmitter output, as you would see it on a scope at the transmitter test point. It does not depend on the observation point.',
    scopein: '<b>Test Input.</b> <b>Course CSB</b> shows the 90 Hz and 150 Hz tones together, the \u201ckissing pattern\u201d. With modulation balance correct, the inner lobes just touch (kiss) on the center line. Too much 150 Hz makes them cross over (over-kissed); too much 90 Hz leaves a gap (under-kissed). <b>Course SBO</b> shows the sideband-only output; the transmitter adjustments do not change it here. In dual frequency the scope follows the CRS | CLR switch (Clearance CSB / Clearance SBO).',
    clrcsb: '<b>CLR CSB, Clearance Carrier with Sidebands.</b> The clearance transmitter carrier with 90 Hz and 150 Hz modulation, radiated with a wide beam and a dip on centerline so the course signal stays stronger there. Its carrier is offset from the course carrier, so the receiver follows whichever is stronger.',
    clrsbo: '<b>CLR SBO, Clearance Sidebands Only.</b> The clearance sidebands, with a null on centerline. Together with the CLR CSB they give strong fly-left / fly-right DDM (about 0.30 here) out to ±35°.',
    cp: '<b>CP, Capture Point.</b> The azimuth where the course and clearance carriers arrive at equal strength (about 8.3° for this array, rounded to 8° here). Inside it the receiver is captured by the course signal; beyond it the clearance signal takes over. The readings blend smoothly through this point.',
    crsclr: '<b>Transmitter.</b> Choose which transmitter the adjustments apply to: <b>CRS</b>, the course transmitter, or <b>CLR</b>, the clearance transmitter. Each keeps its own settings. The oscilloscope shows the selected transmitter.',
    quad: '<b>Quadrature.</b> Shifts the SBO 90° (here −90°) from the CSB. A system may be placed in quadrature electronically through software or physically with a 90 degree cable (typically around 22" at Localizer frequencies). The method depends on the generation of your system and standard maintenance procedures. In quadrature the SBO adds no DDM anywhere, so the course DDM should read the same at every azimuth. Technicians use this condition to verify the proper phasing relationship between CSB and SBO: when phasing is optimized, any misphase causes the system to widen, because less of the SBO contributes to DDM.',
    mod90: 'Depth of the 90 Hz modulation detected at the observation point.',
    mod150: 'Depth of the 150 Hz modulation detected at the observation point.',
    sdmread: '<b>SDM, Sum of Depth of Modulation</b>, detected at the observation point: 90 Hz % + 150 Hz %.',
    rf: '<b>RF level</b> of the CSB carrier at the observation point relative to centerline at nominal power. It drops off away from centerline, following the 14 element single frequency pattern: about -6 dB at 6°, -13 dB around 12° to 17°, and -22 dB at 35°. In dual frequency it is the course and clearance carriers together.',
    ua: '<b>CDI current.</b> Needle deflection in microamps. 0.155 DDM = 150 µA = full scale (the fifth dot). R/L is the direction the needle moves.',
    width: '<b>Course width.</b> The full angle between the two points where DDM reaches 0.155 (left EoC to right EoC) with the current settings. Localizers use a <b>tailored course width</b>: it is set for each runway so the course is 700 ft wide at the landing threshold (350 ft each side of centerline). The farther the localizer is from the threshold, the narrower the angle. Width = 2 × atan(350 / distance); for 8,000 ft that is 2 × 2.5° = 5.0°.',
    cdi: '<b>CDI, Course Deviation Indicator.</b> The needle points toward the course: it moves right when 90 Hz predominates (aircraft left of course). Full scale (fifth dot) = 0.155 DDM. The red NAV flag appears when SDM is too low.',
    vectors: 'The signals at the observation point, which shrink gently as you move off centerline (drawn compressed so the shapes stay readable; the RF level readout gives the true dB). The left group shows the CSB (green) with the SBO (blue) added to each sideband. Only the part of the SBO in phase with the CSB is drawn, so SBO misphase or quadrature shortens the blue vectors. The right group is the resultant the receiver detects. In dual frequency the course (CRS) vectors are shown inside the ±8° capture point and the clearance (CLR) vectors beyond it, in red and violet with a purple resultant.',
    resultant: '<b>Resultant.</b> The vector sum of CSB and SBO arriving at the observation point, scaled by field strength there. The difference in height between the resultant 150 and 90 Hz sidebands is the DDM. In dual frequency the resultant is what the receiver detects after capture effect, so it matches the PIR.'
  };

  // ---- Controls ----------------------------------------------------------
  // v internal: + = 90 Hz. PIR style: + = 150 Hz predominates, − = 90 Hz predominates.
  // At 0.000 no tone predominates, so the sign and the predominating tone are dropped.
  function isZero(v) { return Math.abs(v) < 0.0005; }
  function fmtPir(v) { var p = -v; return isZero(p) ? '0.000' : (p < 0 ? '−' : '+') + Math.abs(p).toFixed(3); }
  function predOf(v) { return isZero(v) ? '' : v > 0 ? '90' : '150'; }
  // The PIR LCD always shows a sign and a predominating tone, even at 0.000: at 0.0001 resolution
  // something always predominates. In the sim an exact tie (perfect balance) reads as 150 Hz.
  function pirIs90(v) { return v > 1e-7; }   // internal v: + = 90 Hz
  function withPred(v) { var t = predOf(v); return t ? '/' + t : ''; }
  function dB(pct) { var d = 10 * Math.log10(pct / 100); return '(' + (d >= 0 ? '+' : '') + d.toFixed(1) + ' dB)'; }

  // Course transmitter adjustments, in Mark 20 order and naming
  var CONTROLS = [
    { key: 'sdm', name: 'SDM', tip: 'c_sdm', sub: 'Sum of 90 + 150 Hz modulation', min: 20, max: 60, step: 0.5, nominal: 40,
      fmt: function (v) { return v.toFixed(1) + ' %'; } },
    { key: 'ddm', name: 'Modulation Balance', tip: 'c_ddm', sub: 'DDM in the CSB (+ = 150 Hz, − = 90 Hz)', min: -0.100, max: 0.100, step: 0.001, nominal: 0,
      dir: -1, fmt: function (v) { return fmtPir(v) + withPred(v); } },
    { key: 'csbPwr', name: 'RF Level', tip: 'c_csbPwr', sub: 'CSB power, % of nominal', min: 50, max: 150, step: 1, nominal: 100,
      fmt: function (v) { return v.toFixed(0) + ' % ' + dB(v); } },
    { key: 'sboPwr', name: 'Sideband Amplitude', tip: 'c_sboPwr', sub: 'SBO power, % of nominal', min: 0, max: 200, step: 1, nominal: 100,
      fmt: function (v) { return v.toFixed(0) + ' % ' + (v > 0 ? dB(v) : ''); } },
    { key: 'sboPhase', name: 'SBO Phase', tip: 'c_sboPhase', sub: 'SBO relative to CSB', min: -180, max: 180, step: 1, nominal: 0, wrap: true,
      fmt: function (v) { return (v > 0 ? '+' : '') + v.toFixed(0) + '°'; } }
  ];

  // Each transmitter keeps its own settings. Single frequency uses the course (CRS) transmitter only;
  // dual frequency adds the clearance (CLR) transmitter, chosen with the CRS | CLR switch.
  function makeTx() {
    var t = { on: true, quad: false, track: true, sboMod: 100, modType: 'normal' };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = { crs: makeTx(), clr: makeTx() };
  var state = { angle: 0, ident: 'keyed', array: 'sf', edit: 'crs', cat: 1 };
  function isDF() { return state.array === 'df'; }
  function P() { return tx[isDF() ? state.edit : 'crs']; }      // transmitter shown in the controls
  function active() { return isDF() ? [tx.crs, tx.clr] : [tx.crs]; }
  function allNormal() { return active().every(function (t) { return t.on && t.modType === 'normal'; }); }
  function anyHMI() { return active().some(function (t) { return t.on && (t.quad || t.modType !== 'normal'); }); }
  // SBO power actually transmitted. With tracking on, SBO follows CSB power changes so the
  // SBO/CSB power ratio (and therefore DDM and width) is held; t.sboPwr is the SBO setting.
  function sboOn(t) { t = t || P(); return t.on && sboEff(t) > 0 && t.modType !== 'rf'; }
  function sboEff(s) { return s.sboPwr * (s.track ? s.csbPwr / 100 : 1); }

  // ---- Model -------------------------------------------------------------
  function tanh(x) { var e = Math.exp(2 * x); return (e - 1) / (e + 1); }
  // CSB field vs angle (linear, 1 on centerline).
  // Monotone (Fritsch-Carlson) cubic interpolation through [x, y] points, mirrored for negative x
  function monotone(p, odd) {
    var n = p.length, d = [], m = [], i;
    for (i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = (d[i - 1] * d[i] <= 0) ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { var t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return function (theta) {
      var x = Math.abs(theta), k = 0, y;
      if (x >= p[n - 1][0]) y = p[n - 1][1];
      else {
        while (x > p[k + 1][0]) k++;
        var h = p[k + 1][0] - p[k][0], t = (x - p[k][0]) / h, t2 = t * t, t3 = t2 * t;
        y = (2 * t3 - 3 * t2 + 1) * p[k][1] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * p[k + 1][1] + (t3 - t2) * h * m[k + 1];
      }
      return odd && theta < 0 ? -y : y;
    };
  }
  var ddmNominal = monotone(DDM_CURVE, true);
  var rfDbAt = monotone(RF_CURVE, false);
  var sboDbAt = monotone(SBO_CURVE, false);
  var CURVES = {
    sf: { ddm: ddmNominal, db: rfDbAt },
    crs: { ddm: monotone(DF_CRS_DDM, true), db: monotone(DF_CRS_CSB, false), sbo: monotone(DF_CRS_SBO, false) },
    clr: { ddm: monotone(DF_CLR_DDM, true), db: monotone(DF_CLR_CSB, false), sbo: monotone(DF_CLR_SBO, false) }
  };

  // Dual frequency RF level is referenced to both nominal carriers on centerline (reads 0.0 dB there)
  var DF_RF_REF_DB = 10 * Math.log10(1 + Math.pow(10, CURVES.clr.db(0) / 10));

  // One transmitter's signal at azimuth theta
  function txCompute(theta, s, cv) {
    if (!s.on) {   // transmitter off: nothing radiated
      var z = { x: 0, y: 0 }, fd = cv.db(theta);
      return { off: true, Ac: 0, f: Math.pow(10, fd / 20), fieldDb: fd, csb90: 0, csb150: 0, sbo90: z, sbo150: z, comp90: z, comp150: z,
               mod90: 0, mod150: 0, ddm: 0, sdm: 0, S: 0, rfDb: -Infinity, rel90: 0, rel150: 0 };
    }
    var Ac = Math.sqrt(s.csbPwr / 100);                     // carrier (relative)
    // Modulation type: Normal = both tones; 90 Hz / 150 Hz = only that tone, on CSB and SBO;
    // RF Only = unmodulated carrier, no SBO.
    var mt = s.modType || 'normal';
    var k90 = (mt === 'normal' || mt === 'm90') ? 1 : 0, k150 = (mt === 'normal' || mt === 'm150') ? 1 : 0;
    var m90 = k90 * (s.sdm / 100 + s.ddm) / 2, m150 = k150 * (s.sdm / 100 - s.ddm) / 2;
    var S = S0 * (s.sboMod / 100) * Math.sqrt(sboEff(s) / 100) * cv.ddm(theta) / EDGE_DDM; // SBO sideband, signed
    var ph = (s.sboPhase + (s.quad ? -90 : 0)) * Math.PI / 180;
    var csb90 = Ac * m90, csb150 = Ac * m150;
    var sbo90 = { x: k90 * S * Math.sin(ph), y: k90 * S * Math.cos(ph) };  // y = in phase with carrier
    var sbo150 = { x: -k150 * S * Math.sin(ph), y: -k150 * S * Math.cos(ph) };
    var comp90 = { x: sbo90.x, y: csb90 + sbo90.y };
    var comp150 = { x: sbo150.x, y: csb150 + sbo150.y };
    // A tone receiver measures tone amplitude, so a reversed (negative) tone still reads positive.
    var mod90 = Math.abs(comp90.y) / Ac, mod150 = Math.abs(comp150.y) / Ac;
    var fieldDb = cv.db(theta), f = Math.pow(10, fieldDb / 20);
    return { Ac: Ac, f: f, fieldDb: fieldDb, csb90: csb90, csb150: csb150, sbo90: sbo90, sbo150: sbo150,
             comp90: comp90, comp150: comp150, mod90: mod90, mod150: mod150,
             ddm: mod90 - mod150, sdm: mod90 + mod150, S: S, rfDb: 20 * Math.log10(Ac * f),
             rel90: comp90.y / Ac, rel150: comp150.y / Ac };
  }

  // What the receiver detects. Dual frequency uses capture effect: each transmitter's modulation
  // counts in proportion to its share of the received carrier power, so the stronger carrier
  // (course near centerline, clearance beyond the capture point) controls the readings.
  function compute(theta) {
    if (!isDF()) {
      var r = txCompute(theta, tx.crs, CURVES.sf);
      r.kind = 'sf'; r.vt = r; r.vtTx = tx.crs; r.w = 1; return r;
    }
    var a = txCompute(theta, tx.crs, CURVES.crs), b = txCompute(theta, tx.clr, CURVES.clr);
    var Pa = Math.pow(a.Ac * a.f, 2), Pb = Math.pow(b.Ac * b.f, 2), w = (Pa + Pb) > 0 ? Pa / (Pa + Pb) : 1;
    function mix(k) { return w * a[k] + (1 - w) * b[k]; }
    var clr = Math.abs(theta) >= CP;       // vectors switch to the clearance signal at the capture point
    return { kind: clr ? 'clr' : 'crs', w: w, crs: a, clr: b, vt: clr ? b : a, vtTx: clr ? tx.clr : tx.crs,
             mod90: mix('mod90'), mod150: mix('mod150'), ddm: mix('ddm'), sdm: mix('sdm'),
             rel90: mix('rel90'), rel150: mix('rel150'), rfDb: (Pa + Pb) > 0 ? 10 * Math.log10(Pa + Pb) - DF_RF_REF_DB : -Infinity,
             captureDb: 10 * Math.log10(Pa / Pb) };
  }

  // Angle where DDM first reaches the course edge on one side (sign +1 = 90 Hz side)
  // Course width ignores modulation balance: DDM is measured relative to centerline before finding 0.155.
  function edgeAngle(sign) {
    var d0 = compute(0).ddm, prev = 0, step = 0.02;
    for (var t = step; t <= ANGLE_MAX + 1e-9; t += step) {
      var d = (compute(t * sign).ddm - d0) * sign;
      if (d >= EDGE_DDM) {
        var f = (EDGE_DDM - prev) / ((d - prev) || 1);
        return sign * (t - step + f * step);
      }
      prev = d;
    }
    return null;
  }

  // ---- Canvas helpers ----------------------------------------------------
  var dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  function setup(id) {
    var c = document.getElementById(id);
    var w = c.width, h = c.height;
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c: c, ctx: ctx, w: w, h: h };
  }
  function clear(cv) { cv.ctx.clearRect(0, 0, cv.w, cv.h); }
  var LINE = 4; // one line width for every vector
  function arrow(ctx, x0, y0, x1, y1, color) {
    var dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy);
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = LINE; ctx.lineCap = 'round';
    if (len < 0.8) { ctx.beginPath(); ctx.arc(x0, y0, 2.5, 0, 2 * Math.PI); ctx.fill(); return; }
    var head = Math.min(12, len * 0.5), ux = dx / len, uy = dy / len;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * head * 0.7, y1 - uy * head * 0.7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - ux * head - uy * head * 0.5, y1 - uy * head + ux * head * 0.5);
    ctx.lineTo(x1 - ux * head + uy * head * 0.5, y1 - uy * head - ux * head * 0.5);
    ctx.closePath(); ctx.fill();
  }
  function text(ctx, s, x, y, opts) {
    opts = opts || {};
    ctx.font = (opts.bold ? '700 ' : '') + (opts.size || 12) + 'px Arial, Helvetica, sans-serif';
    ctx.fillStyle = opts.color || COLORS.ink; ctx.textAlign = opts.align || 'left'; ctx.textBaseline = opts.base || 'alphabetic';
    ctx.fillText(s, x, y);
  }

  var pat = setup('patternCanvas'), vec = setup('vectorCanvas'), cdi = setup('cdiCanvas'), scp = setup('scopeCanvas');

  // Polar radius on a dB scale: the rim is +2 dB, the antenna is -DB_RANGE dB
  var DB_RANGE = 25, DB_TOP = 2;
  function dbToR(db) { return Math.max(0, (db + DB_RANGE) / (DB_RANGE + DB_TOP)); }

  // Low clearance points: the selectable azimuth with the lowest |DDM| in sector 2 on each side
  function lowClearance() {
    var out = [];
    [-1, 1].forEach(function (sgn) {
      var best = null, bestV = Infinity;
      for (var a = SECTOR2[0]; a <= SECTOR2[1]; a++) {
        var v = Math.abs(compute(a * sgn).ddm);
        if (v < bestV - 1e-9) { bestV = v; best = a * sgn; }
      }
      out.push(best);
    });
    return out;
  }

  // ---- Radiation pattern -------------------------------------------------
  var patGeom = null;
  function drawPattern() {
    var ctx = pat.ctx, W = pat.w, H = pat.h; clear(pat);
    var ox = W / 2, oy = H - 30, R = H - 78;
    patGeom = { ox: ox, oy: oy };
    function pt(theta, r) { var a = theta * EXAG * Math.PI / 180; return [ox + r * Math.sin(a), oy - r * Math.cos(a)]; }

    // azimuth grid
    for (var d = -ANGLE_MAX; d <= ANGLE_MAX; d++) {
      var major = d % 5 === 0;
      if (!major && Math.abs(d) > 10) continue;
      var p = pt(d, R + 10);
      ctx.strokeStyle = d === 0 ? '#bfc7d1' : (major ? '#dde3ea' : '#eef1f5'); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke();
      if (d % 10 === 0 || Math.abs(d) === 35) {
        var q = pt(d, R + 24); text(ctx, Math.abs(d) + '°', q[0], q[1], { align: 'center', base: 'middle', size: 11, color: COLORS.muted });
      }
    }
    // signal strength rings (dB)
    var a0 = -ANGLE_MAX * EXAG * Math.PI / 180 - Math.PI / 2, a1 = ANGLE_MAX * EXAG * Math.PI / 180 - Math.PI / 2;
    [0, -5, -10, -15, -20].forEach(function (db) {
      var rr = Math.max(0, R * dbToR(db));
      ctx.strokeStyle = db === 0 ? '#c3cad4' : '#dde3ea'; ctx.lineWidth = 1; ctx.setLineDash(db === 0 ? [] : [3, 3]);
      ctx.beginPath(); ctx.arc(ox, oy, rr, a0, a1); ctx.stroke(); ctx.setLineDash([]);
      var q = pt(ANGLE_MAX + 1.2, rr);
      text(ctx, db + ' dB', q[0], q[1], { align: 'left', base: 'middle', size: 10, color: COLORS.muted });
    });
    text(ctx, 'Left Side (150)', 12, 22, { size: 14, bold: true });
    text(ctx, 'Right Side (90)', W - 12, 22, { size: 14, bold: true, align: 'right' });

    // Lobes. Clearance (dual frequency) is drawn first so the course stays on top.
    function lobe(dbFn, offDb, color, fill) {   // CSB style: one closed lobe across centerline
      ctx.beginPath();
      for (var t = -PAT_MAX; t <= PAT_MAX + 1e-9; t += 0.25) { var c = pt(t, R * dbToR(dbFn(t) + offDb)); if (t === -PAT_MAX) ctx.moveTo(c[0], c[1]); else ctx.lineTo(c[0], c[1]); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    }
    function sboLobes(dbFn, offDb, color, fill) {  // SBO style: null on centerline, one lobe per side
      [-1, 1].forEach(function (side) {
        ctx.beginPath(); ctx.moveTo(ox, oy);
        for (var t = 0; t <= PAT_MAX + 1e-9; t += 0.25) { var p = pt(t * side, R * dbToR(dbFn(t * side) + offDb)); ctx.lineTo(p[0], p[1]); }
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
        ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
      });
    }
    function csbOff(t) { return 10 * Math.log10(t.csbPwr / 100); }
    function sboOff(t) { return 20 * Math.log10(t.sboMod / 100) + 10 * Math.log10(sboEff(t) / 100); }
    if (isDF()) {
      if (tx.clr.on) lobe(CURVES.clr.db, csbOff(tx.clr), COLORS.clrCsb, 'rgba(227,23,31,0.05)');
      if (sboOn(tx.clr)) sboLobes(CURVES.clr.sbo, sboOff(tx.clr), COLORS.clrSbo, 'rgba(128,0,255,0.05)');
      if (tx.crs.on) lobe(CURVES.crs.db, csbOff(tx.crs), COLORS.csb, 'rgba(26,153,64,0.07)');
      if (sboOn(tx.crs)) sboLobes(CURVES.crs.sbo, DF_CRS_SBO_OFFSET_DB + sboOff(tx.crs), COLORS.sbo, 'rgba(26,82,173,0.07)');
    } else {
      if (tx.crs.on) lobe(rfDbAt, csbOff(tx.crs), COLORS.csb, 'rgba(26,153,64,0.07)');
      if (sboOn(tx.crs)) sboLobes(sboDbAt, SBO_WIDTH_OFFSET_DB + sboOff(tx.crs), COLORS.sbo, 'rgba(26,82,173,0.07)');
    }

    // EoC reference lines
    ctx.setLineDash([7, 5]); ctx.strokeStyle = COLORS.eoc; ctx.lineWidth = 1.8;
    [-EOC, EOC].forEach(function (e) {
      var p = pt(e, R + 6); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke();
    });
    ctx.setLineDash([]);
    var eL = pt(-EOC, R + 18), eR = pt(EOC, R + 18);
    text(ctx, 'EoC', eL[0] - 6, eL[1], { size: 11, bold: true, align: 'right', color: COLORS.eoc });
    text(ctx, 'EoC', eR[0] + 6, eR[1], { size: 11, bold: true, color: COLORS.eoc });

    // Capture point reference lines (dual frequency)
    if (isDF()) {
      ctx.setLineDash([10, 4, 2, 4]); ctx.strokeStyle = COLORS.cp; ctx.lineWidth = 1.8;
      [-CP, CP].forEach(function (e) { var p = pt(e, R + 6); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
      ctx.setLineDash([]);
      var cL = pt(-CP - 1.6, R - 8), cR = pt(CP + 1.6, R - 8);
      text(ctx, 'CP', cL[0], cL[1], { size: 11, bold: true, align: 'center', base: 'middle', color: COLORS.cp });
      text(ctx, 'CP', cR[0], cR[1], { size: 11, bold: true, align: 'center', base: 'middle', color: COLORS.cp });
    }

    // observation point: burnt orange at a low clearance point, gold at the capture point
    var isLow = allNormal() && lowClearance().indexOf(state.angle) >= 0;
    var isCP = isDF() && Math.abs(state.angle) === CP;
    var obsColor = isLow ? COLORS.lowclr : isCP ? COLORS.cp : COLORS.obs;
    var tip = pt(state.angle, R + 2);
    ctx.strokeStyle = obsColor; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
    ctx.fillStyle = obsColor; ctx.beginPath(); ctx.arc(tip[0], tip[1], 9, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
    if (isCP) {   // halo: the receiver switches between transmitters here
      ctx.strokeStyle = COLORS.cp; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(tip[0], tip[1], 15, 0, 2 * Math.PI); ctx.stroke();
    }
    if (isLow || isCP) {   // label along the line
      var lbl = isLow ? 'Low Clearance Point' : 'Capture Point';
      var ang = state.angle * EXAG * Math.PI / 180, mid = pt(state.angle, R * 0.62);
      ctx.save(); ctx.translate(mid[0], mid[1]);
      ctx.rotate(ang - Math.PI / 2 + (state.angle < 0 ? Math.PI : 0));
      var side = state.angle < 0 ? 1 : -1;
      ctx.font = '700 12px Arial, Helvetica, sans-serif';
      var lw = ctx.measureText(lbl).width + 10;
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(-lw / 2, side * 9 - 8, lw, 16);
      text(ctx, lbl, 0, side * 9, { align: 'center', base: 'middle', size: 12, bold: true, color: obsColor });
      ctx.restore();
    }

    // antenna array (14 elements)
    ctx.fillStyle = '#F28C28';
    for (var i = 0; i < 14; i++) ctx.fillRect(ox - 54 + i * 8, oy + 3, 4, 9);
    text(ctx, isDF() ? '14/10 element array' : '14 element array', ox, oy + 26, { align: 'center', size: 11, color: COLORS.muted });
    if (sboOn(tx.crs) && state.angle === 0) text(ctx, 'SBO RF null', ox + 66, oy + 8, { size: 12, bold: true, color: COLORS.sbo, base: 'middle' });
  }

  // Drag the observation point; it snaps to the predefined azimuths
  function nearestAz(theta) {
    var best = AZ[0];
    AZ.forEach(function (a) { if (Math.abs(a - theta) < Math.abs(best - theta)) best = a; });
    return best;
  }
  function pointerAngle(ev) {
    var rect = pat.c.getBoundingClientRect();
    var x = (ev.clientX - rect.left) * pat.w / rect.width, y = (ev.clientY - rect.top) * pat.h / rect.height;
    var ang = Math.atan2(x - patGeom.ox, patGeom.oy - y) * 180 / Math.PI / EXAG;
    return Math.max(-ANGLE_MAX, Math.min(ANGLE_MAX, ang));
  }
  var dragging = false;
  pat.c.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    dragging = true; pat.c.classList.add('dragging');
    try { pat.c.setPointerCapture(e.pointerId); } catch (_) {}
    setAngle(nearestAz(pointerAngle(e)));
  });
  pat.c.addEventListener('pointermove', function (e) { if (dragging) setAngle(nearestAz(pointerAngle(e))); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    pat.c.addEventListener(n, function () { dragging = false; pat.c.classList.remove('dragging'); });
  });

  // ---- Vectors -----------------------------------------------------------
  function drawVectors(r) {
    var ctx = vec.ctx, W = vec.w, H = vec.h; clear(vec);
    var G = 330;               // px per unit sideband amplitude (relative to nominal carrier)
    var CG = 0.45 * G;         // carrier drawn at reduced scale
    var baseY = 228, gap = 78;

    function baseline(x0, x1) { ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, baseY); ctx.lineTo(x1, baseY); ctx.stroke(); }
    function label(x, s1, s2) {
      text(ctx, s1, x, baseY + 18, { align: 'center', bold: true, size: 12 });
      if (s2) text(ctx, s2, x, baseY + 33, { align: 'center', size: 11, color: COLORS.muted });
    }

    // Group 1: CSB 150 | Carrier | CSB 90, with the in-phase SBO stacked on each CSB sideband.
    // Everything is scaled by field strength at the observation point.
    // Dual frequency: course (CRS) vectors inside the capture point, clearance (CLR) vectors beyond it.
    var v = r.vt, clr = r.kind === 'clr';
    var cC = clr ? COLORS.clrCsb : COLORS.csb, cS = clr ? COLORS.clrSbo : COLORS.sbo, cR = clr ? COLORS.clrRes : COLORS.res;
    var pre = r.kind === 'sf' ? '' : (clr ? 'CLR ' : 'CRS ');
    var f = Math.pow(10, v.fieldDb * VEC_DB_SCALE / 20);  // subtle visual shrink off centerline
    var g1 = 165, x150 = g1 - gap, xc = g1, x90 = g1 + gap;
    baseline(g1 - gap - 50, g1 + gap + 50);
    ctx.font = '700 13px Arial, Helvetica, sans-serif';
    var h1 = pre + 'CSB', h2 = pre + 'SBO';
    var wC = ctx.measureText(h1).width, wP = ctx.measureText(' + ').width, wS = ctx.measureText(h2).width, hx = g1 - (wC + wP + wS) / 2;
    text(ctx, h1, hx, 22, { bold: true, size: 13, color: cC });
    text(ctx, ' + ', hx + wC, 22, { bold: true, size: 13 });
    text(ctx, h2, hx + wC + wP, 22, { bold: true, size: 13, color: cS });
    arrow(ctx, xc, baseY, xc, baseY - v.Ac * f * CG, cC);
    var showSbo = sboOn(r.vtTx);
    function sideband(x, csb, sboY, name) {
      var y1 = baseY - csb * f * G;
      arrow(ctx, x, baseY, x, y1, cC);
      // SBO drawn head-to-tail on the CSB sideband, nudged right so both stay visible
      var len = sboY * f * G;
      if (Math.abs(len) > 0.8) arrow(ctx, x + 7, y1, x + 7, y1 - len, cS);
      // floating SBO label that rides with the SBO vector
      if (showSbo) text(ctx, name, x + 16, y1 - len / 2, { base: 'middle', size: 11, bold: true, color: cS });
    }
    sideband(x150, v.csb150, v.sbo150.y, 'SBO 150');
    sideband(x90, v.csb90, v.sbo90.y, 'SBO 90');
    function pct(x) { return v.Ac > 0 ? (x / v.Ac * 100).toFixed(1) + '%' : '—'; }
    label(x150, 'CSB 150', pct(v.csb150));
    label(xc, 'C', 'carrier');
    if (v.off) text(ctx, (pre || 'Course ') + 'transmitter off', g1, 120, { align: 'center', bold: true, size: 14, color: COLORS.muted });
    label(x90, 'CSB 90', pct(v.csb90));

    // separator
    ctx.strokeStyle = '#e3e8ef'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(340, 36); ctx.lineTo(340, H - 20); ctx.stroke();

    // Group 2: Resultant 150 | Resultant carrier | Resultant 90 (scaled by field strength)
    var g2 = 480, rx150 = g2 - gap, rxc = g2, rx90 = g2 + gap;
    baseline(g2 - gap - 50, g2 + gap + 50);
    text(ctx, 'RESULTANT', g2, 22, { align: 'center', bold: true, size: 13, color: cR });
    arrow(ctx, rxc, baseY, rxc, baseY - v.Ac * f * CG, cR);
    // resultant sidebands: what the receiver detects (in dual frequency, after capture effect)
    var t150 = { x: rx150, y: baseY - r.rel150 * v.Ac * f * G };
    var t90 = { x: rx90, y: baseY - r.rel90 * v.Ac * f * G };
    arrow(ctx, rx150, baseY, t150.x, t150.y, cR);
    arrow(ctx, rx90, baseY, t90.x, t90.y, cR);
    label(rx150, '150', (r.mod150 * 100).toFixed(1) + '%');
    label(rxc, 'C', fmtDb(r.rfDb));
    label(rx90, '90', (r.mod90 * 100).toFixed(1) + '%');

    // dashed in-phase lines + DDM between the resultant 150 and 90
    ctx.setLineDash([5, 4]); ctx.lineWidth = 1.2; ctx.strokeStyle = cR;
    [t150.y, t90.y].forEach(function (y) { ctx.beginPath(); ctx.moveTo(rx150 - 40, y); ctx.lineTo(rx90 + 40, y); ctx.stroke(); });
    ctx.setLineDash([]);
    if (Math.abs(t90.y - t150.y) > 3) {
      ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(rx90 + 46, t90.y); ctx.lineTo(rx90 + 46, t150.y); ctx.stroke();
    }
    var ddmTxt = Math.abs(r.ddm).toFixed(3) + withPred(r.ddm) + ' DDM';
    var by = Math.max(46, Math.min(baseY - 30, (t90.y + t150.y) / 2 - 12));
    ctx.font = '700 13px Arial, sans-serif';
    var tw = ctx.measureText(ddmTxt).width + 16;
    ctx.fillStyle = '#e6f2c9'; ctx.strokeStyle = '#1b2430'; ctx.lineWidth = 1.5;
    ctx.fillRect(rx90 + 56, by, tw, 24); ctx.strokeRect(rx90 + 56, by, tw, 24);
    text(ctx, ddmTxt, rx90 + 64, by + 12.5, { base: 'middle', bold: true, size: 13 });
    text(ctx, 'Carrier drawn at reduced scale', W - 10, H - 8, { align: 'right', size: 10, color: COLORS.muted });
  }

  // ---- Oscilloscope (at transmitter), after the original Flash scope -------
  // CSB: 90 + 150 Hz tones (3:5 over one 30 Hz cycle) drawn with its mirror image, so the
  // inner lobes "kiss" at theta = 90/270 deg when the tones are balanced.
  // SBO: |90 - 150| (150 Hz SBO at 180 deg), rectified envelope from the baseline; static.
  var scopeIn = 'csb';
  function sizeScope() {
    var box = scp.c.parentNode, w = Math.max(50, box.clientWidth), h = Math.max(50, box.clientHeight);
    if (w === scp.w && h === scp.h) return false;
    scp.w = w; scp.h = h;
    scp.c.width = Math.round(w * dpr); scp.c.height = Math.round(h * dpr);
    scp.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return true;
  }
  if (window.ResizeObserver) new ResizeObserver(function () { requestAnimationFrame(function () { if (sizeScope()) drawScope(); }); }).observe(scp.c.parentNode);
  function drawScope() {
    sizeScope();
    var ctx = scp.ctx, W = scp.w, H = scp.h; clear(scp);
    var g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
    g.addColorStop(0, '#3f9a9c'); g.addColorStop(1, '#2a5c5f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    var nx = 10, ny = 8, dx = W / nx, dy = H / ny, i, k;
    ctx.strokeStyle = 'rgba(20,40,42,.55)'; ctx.lineWidth = 1;
    for (i = 1; i < nx; i++) { ctx.beginPath(); ctx.moveTo(i * dx, 0); ctx.lineTo(i * dx, H); ctx.stroke(); }
    for (i = 1; i < ny; i++) { ctx.beginPath(); ctx.moveTo(0, i * dy); ctx.lineTo(W, i * dy); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(20,40,42,.8)';
    for (i = 0; i <= nx * 5; i++) { var tx = i * dx / 5; ctx.beginPath(); ctx.moveTo(tx, H / 2 - 4); ctx.lineTo(tx, H / 2 + 4); ctx.stroke(); }
    for (i = 0; i <= ny * 5; i++) { var ty = i * dy / 5; ctx.beginPath(); ctx.moveTo(W / 2 - 4, ty); ctx.lineTo(W / 2 + 4, ty); ctx.stroke(); }
    var D = Math.PI / 180, N = 720, CYC = 540; // 1.5 cycles of the 30 Hz composite across the screen
    ctx.strokeStyle = '#46ff4a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(70,255,74,.6)'; ctx.shadowBlur = 4;
    var note = el('scopeNote');
    if (scopeIn === 'sbo') {
      var base = H - dy * 0.5, full = (H - dy * 1.5) / 1.81;
      ctx.beginPath();
      for (k = 0; k <= N; k++) {
        var th = k / N * CYC * D, v = Math.abs(Math.sin(3 * th) - Math.sin(5 * th));
        var x = k / N * W, y = base - v * full;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
      note.innerHTML = '<b>' + txName() + ' SBO:</b> sidebands only, 150 Hz at 180°.';
    } else {
      var s = P(), mt = s.on ? s.modType : 'rf';
      var k90 = (mt === 'normal' || mt === 'm90') ? 1 : 0, k150 = (mt === 'normal' || mt === 'm150') ? 1 : 0;
      var Ac = Math.sqrt(s.csbPwr / 100);
      var a90 = Ac * k90 * (s.sdm / 100 + s.ddm) / 2 / 0.2, a150 = Ac * k150 * (s.sdm / 100 - s.ddm) / 2 / 0.2;
      var amp = (H / 2) * 0.82 / 1.81;
      for (var sgn = 1; sgn >= -1; sgn -= 2) {
        ctx.beginPath();
        for (k = 0; k <= N; k++) {
          var t = k / N * CYC * D, v2 = a90 * Math.sin(3 * t) + a150 * Math.sin(5 * t);
          var y2 = Math.max(1, Math.min(H - 1, H / 2 - sgn * v2 * amp)), x2 = k / N * W;
          if (k) ctx.lineTo(x2, y2); else ctx.moveTo(x2, y2);
        }
        ctx.stroke();
      }
      var bal = -s.ddm, txt;
      if (!s.on) txt = '<b>Transmitter off:</b> no signal.';
      else if (mt === 'rf') txt = '<b>RF Only:</b> no tones, flat trace.';
      else if (mt !== 'normal') txt = '<b>' + (mt === 'm90' ? '90' : '150') + ' Hz only:</b> one tone, no kiss.';
      else if (Math.abs(bal) < 0.0005) txt = '<b>Balanced:</b> the inner lobes just kiss.';
      else if (bal > 0) txt = '<b>Over-kissed:</b> too much 150 Hz.';
      else txt = '<b>Under-kissed:</b> too much 90 Hz.';
      note.innerHTML = txt;
    }
    ctx.shadowBlur = 0;
  }

  // ---- CDI ---------------------------------------------------------------
  function drawCDI(r) {
    var ctx = cdi.ctx, W = cdi.w, H = cdi.h; clear(cdi);
    var cx = W / 2, cy = H / 2, R = 100, span = 75;
    ctx.fillStyle = '#20252c'; ctx.beginPath(); ctx.arc(cx, cy, R + 6, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#0e1116'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (var i = -5; i <= 5; i++) { if (i) { ctx.beginPath(); ctx.arc(cx + i * span / 5, cy, 3.2, 0, 2 * Math.PI); ctx.fill(); } }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, 2 * Math.PI); ctx.stroke();
    text(ctx, 'LOC', cx - 42, cy - 58, { align: 'center', size: 11, color: '#9fb0c4', bold: true });
    if (r.sdm < FLAG_SDM) {
      ctx.fillStyle = '#d62728'; ctx.fillRect(cx - 64, cy + 30, 46, 20);
      text(ctx, 'NAV', cx - 41, cy + 40, { align: 'center', base: 'middle', size: 12, bold: true, color: '#fff' });
    }
    // white vertical needle: translates sideways and stops exactly on the 5th dot
    var defl = Math.max(-1, Math.min(1, r.ddm / EDGE_DDM));
    var nx = cx + defl * span;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(nx, cy - 78); ctx.lineTo(nx, cy + 78); ctx.stroke();
  }

  // ---- Seven segment digits for the PIR LCD ------------------------------
  var SEG = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g' };
  // Thales 7010 PIR LCD, drawn after the manual's "PIR Displays" figure: annunciators, MODE/FREQ/FCTN
  // window, five large digits with a sign, unit annunciators and the 49-segment bar graph.
  var PIR_INK = '#1c2118', PIR_GHOST = 'rgba(28,33,24,0.07)';
  function segDigit(ch, x, y, w, h, t, skew) {
    var on = ch === ' ' ? '' : (SEG[ch] || ''), m = h / 2, out = [];
    var S = { a: [0, 0, w, 0], b: [w, 0, w, m], c: [w, m, w, h], d: [0, h, w, h], e: [0, m, 0, h], f: [0, 0, 0, m], g: [0, m, w, m] };
    function X(px, py) { return (x + px + skew * (h - py)).toFixed(1); }
    'abcdefg'.split('').forEach(function (k) {
      var q = S[k], g = t * 0.75, hz = q[1] === q[3];
      var x1 = hz ? q[0] + g : q[0], x2 = hz ? q[2] - g : q[2], y1 = hz ? q[1] : q[1] + g, y2 = hz ? q[3] : q[3] - g;
      out.push('<line x1="' + X(x1, y1) + '" y1="' + (y + y1) + '" x2="' + X(x2, y2) + '" y2="' + (y + y2) +
        '" stroke="' + (on.indexOf(k) >= 0 ? PIR_INK : PIR_GHOST) + '" stroke-width="' + t + '" stroke-linecap="round"/>');
    });
    return out.join('');
  }
  function pirSvg(v) {
    var p = -v, is90 = pirIs90(v), digits = Math.abs(p).toFixed(3), o = [];
    function txt(x, y, s, lit, size, anchor) {
      o.push('<text x="' + x + '" y="' + y + '" font-size="' + (size || 11) + '"' + (anchor ? ' text-anchor="' + anchor + '"' : '') +
        ' font-weight="' + (lit ? 700 : 400) + '" fill="' + (lit ? PIR_INK : PIR_GHOST) + '">' + s + '</text>');
    }
    // bezel and glass
    o.push('<rect x="0" y="0" width="480" height="150" rx="10" fill="#2b2e30"/>');
    o.push('<rect x="7" y="7" width="466" height="111" rx="4" fill="#c7cdb9" stroke="#15171a" stroke-width="1.5"/>');
    o.push('<g font-family="Arial, Helvetica, sans-serif">');
    // annunciators: mode block, then function block (LOC and DDM lit)
    var cols = [11, 37, 58, 83];
    [['LOC', 'GS', 'MB', 'VOR'], ['AUD', '', 'MEM', 'SPL']].forEach(function (r, i) {
      r.forEach(function (w, j) { if (w) txt(cols[j], 24 + i * 14, w, w === 'LOC', 10); });
    });
    o.push('<line x1="9" y1="46" x2="113" y2="46" stroke="' + PIR_INK + '" stroke-width="1.2"/>');
    [['DDM', 'CH', 'LVL', 'YR'], ['SDM', 'AF', 'RF', 'M-D'], ['MOD', 'SA', 'THD', 'H:M'], ['DEV', 'AZ', 'REC', 'CALC']].forEach(function (r, i) {
      r.forEach(function (w, j) { txt(cols[j], 61 + i * 14, w, w === 'DDM', 10); });
    });
    o.push('<line x1="115" y1="9" x2="115" y2="116" stroke="' + PIR_INK + '" stroke-width="1.2"/>');
    // MODE / FREQ (predominating tone) / FCTN window
    txt(138, 21, 'MODE', true, 9, 'middle');
    o.push('<rect x="118" y="27" width="40" height="70" rx="2" fill="none" stroke="' + PIR_INK + '" stroke-width="1.2"/>');
    txt(138, 39, 'FREQ', true, 9, 'middle');
    var tone = is90 ? ' 90' : '150';
    for (var i = 0; i < 3; i++) o.push(segDigit(tone[i], 123 + i * 11.5, 55, 7, 20, 2.2, 0.1));
    txt(138, 110, 'FCTN', true, 9, 'middle');
    o.push('<line x1="161" y1="9" x2="161" y2="116" stroke="' + PIR_INK + '" stroke-width="1.2"/><line x1="164" y1="9" x2="164" y2="116" stroke="' + PIR_INK + '" stroke-width="1.2"/>');
    // sign: − = 90 Hz, + = 150 Hz predominates
    o.push('<line x1="171" y1="42" x2="186" y2="42" stroke="' + PIR_INK + '" stroke-width="5" stroke-linecap="round"/>');
    o.push('<line x1="178.5" y1="34" x2="178.5" y2="50" stroke="' + (is90 ? PIR_GHOST : PIR_INK) + '" stroke-width="5" stroke-linecap="round"/>');
    // five large digits with a decimal point after each; DDM uses 0.000, so the fifth stays blank
    var chars = [digits[0], digits[2], digits[3], digits[4], ' '];
    for (i = 0; i < 5; i++) {
      var dx = 196 + i * 41;
      o.push(segDigit(chars[i], dx, 15, 26, 52, 5.2, 0.14));
      if (i < 4) o.push('<circle cx="' + (dx + 32) + '" cy="68" r="3.2" fill="' + (i === 0 ? PIR_INK : PIR_GHOST) + '"/>');
    }
    o.push('<circle cx="' + (196 + 2 * 41 + 35) + '" cy="27" r="2.6" fill="' + PIR_GHOST + '"/>');   // time colon (unused)
    // unit annunciators (none used for DDM)
    [['VOLTS', 'DEG', ''], ['dBm', 'HZ', 'SET'], ['%', 'KHZ', 'BAT'], ['µA', 'MHZ', 'REL']].forEach(function (r, i) {
      txt(423, 22 + i * 13, r[0], false, 9, 'end'); txt(446, 22 + i * 13, r[1], false, 9, 'end'); if (r[2]) txt(470, 22 + i * 13, r[2], false, 9, 'end');
    });
    o.push('</g>');
    // 49-segment bar graph: every segment on except the one at the DDM (≈0.016 DDM each, + = right = 150 Hz)
    var off = 24 + Math.max(-24, Math.min(24, Math.round(p / 0.016)));
    var x0 = 180, pitch = 5.75;
    o.push('<path d="M168 92 L177 83 L177 101 Z" fill="' + PIR_INK + '"/><path d="M471 92 L462 83 L462 101 Z" fill="' + PIR_INK + '"/>');
    for (i = 0; i < 49; i++) {
      var tall = (i - 24) % 5 === 0, sx = x0 + i * pitch;
      o.push('<rect x="' + sx.toFixed(1) + '" y="' + (tall ? 79 : 84) + '" width="3.4" height="' + (tall ? 25 : 16) + '" fill="' + (i === off ? PIR_GHOST : PIR_INK) + '"/>');
    }
    // printed on the case below the glass
    var cx = x0 + 24 * pitch + 1.7;
    o.push('<g fill="#e9ecef" font-family="Arial, Helvetica, sans-serif" font-size="12"><text x="' + (cx - 62) + '" y="139" text-anchor="end">90</text>' +
      '<text x="' + (cx + 62) + '" y="139">150</text></g>');
    o.push('<path d="M' + (cx - 52) + ' 135 H' + (cx + 52) + ' M' + (cx - 46) + ' 130 L' + (cx - 53) + ' 135 L' + (cx - 46) + ' 140 M' + (cx + 46) + ' 130 L' + (cx + 53) + ' 135 L' + (cx + 46) + ' 140" stroke="#e9ecef" stroke-width="1.4" fill="none"/>');
    return o.join('');
  }

  // ---- Readouts ----------------------------------------------------------
  function angleLabel(a) {
    var s = a === 0 ? '0° (Centerline)' : Math.abs(a) + '° (' + (a > 0 ? '90' : '150') + ' Hz side)';
    return Math.abs(a) === EOC ? s + ' · EoC' : s;
  }
  var el = function (id) { return document.getElementById(id); };

  // ---- Monitor (executive monitor, Category I tolerances) ----------------
  function monValues() {
    var cv = isDF() ? CURVES.crs : CURVES.sf, c = tx.crs;
    var c0 = txCompute(0, c, cv);
    // Width monitors sample the 150 Hz side of the signal, so a modulation balance (alignment) error
    // adds to or subtracts from the width reading, as on a real monitor: more 150 Hz reads higher.
    function widthDdm(t, curve, at) { return -txCompute(-at, t, curve).ddm; }
    var v = {
      aln: -c0.ddm,                                                   // PIR sign: + = 150 Hz
      sdm: c0.sdm * 100,
      rf: c.on ? 100 * Math.sqrt(c.csbPwr / 100) : 0,
      wid: widthDdm(c, cv, EOC),
      idt: c.on && state.ident === 'keyed' && c.modType !== 'rf' ? 8.0 : 0.0
    };
    if (isDF()) {
      v.crf = tx.clr.on ? 100 * Math.sqrt(tx.clr.csbPwr / 100) : 0;
      MON.forEach(function (m) {
        if (m.at) v[m.id] = m.tol[2] * widthDdm(tx.clr, CURVES.clr, m.at) / CURVES.clr.ddm(m.at);
      });
    }
    return v;
  }
  function monStatus(m, x) {
    var t = m.tol, e = 1e-9;
    if (x <= t[0] + e) return ['alm', 'ALARM LOW'];
    if (x >= t[4] - e) return ['alm', 'ALARM HIGH'];
    if (x <= t[1] + e) return ['pre', 'PRE LOW'];
    if (x >= t[3] - e) return ['pre', 'PRE HIGH'];
    return ['ok', 'Normal'];
  }
  var monBuilt = '';
  function drawMonitor() {
    MON.forEach(function (m) { if (m.cat) m.tol = m.cat[state.cat]; });
  document.querySelectorAll('.catsw button').forEach(function (b) { var on = +b.getAttribute('data-cat') === state.cat; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    var tb = el('monTable'), key = state.array + state.cat + tipsOn;
    if (monBuilt !== key) {
      monBuilt = key;
      tb.innerHTML = MON.filter(function (m) { return !m.df || isDF(); }).map(function (m) {
        var t = m.tol, f = function (x) { return x.toFixed(m.dp); };
        var lim = 'Alarm ' + f(t[0]) + ' / ' + f(t[4]) + ', prealarm ' + f(t[1]) + ' / ' + f(t[3]) + ', nominal ' + f(t[2]) + (m.unit ? ' ' + m.unit : '');
        return '<tr' + (tipsOn ? ' title="' + m.name.replace('*', '') + ': ' + lim + '"' : '') + '><th>' + m.name + '</th><td id="mv-' + m.id + '"></td><td><span class="mst" id="ms-' + m.id + '"></span></td></tr>';
      }).join('');
    }
    var v = monValues();
    MON.forEach(function (m) {
      if (m.df && !isDF()) return;
      var x = v[m.id], st = monStatus(m, +x.toFixed(m.dp));
      el('mv-' + m.id).textContent = (m.sign && x > 0.0005 ? '+' : '') + (Math.abs(x) < 0.0005 && m.sign ? 0 : x).toFixed(m.dp);
      var s2 = el('ms-' + m.id); s2.className = 'mst ' + st[0]; s2.textContent = st[1];
    });
  }

  function fmtDb(d) { return isFinite(d) ? (d >= 0 ? '+' : '') + d.toFixed(1) + ' dB' : 'no signal'; }

  function txName() { return isDF() && state.edit === 'clr' ? 'Clearance' : 'Course'; }

  // Legends follow the array type (and, for the vectors, which transmitter is shown)
  function sw(cls, style) { return '<i class="sw ' + cls + '"' + (style ? ' style="' + style + '"' : '') + '></i>'; }
  var legendKey = '';
  function drawLegends(r) {
    var key = state.array + r.kind;
    if (key === legendKey) return; legendKey = key;
    var pl = isDF()
      ? '<span tabindex="0" data-tip="csb">' + sw('csb') + 'CRS CSB</span><span tabindex="0" data-tip="sbo">' + sw('sbo') + 'CRS SBO</span>' +
        '<span tabindex="0" data-tip="clrcsb">' + sw('clrcsb') + 'CLR CSB</span><span tabindex="0" data-tip="clrsbo">' + sw('clrsbo') + 'CLR SBO</span>'
      : '<span tabindex="0" data-tip="csb">' + sw('csb') + 'CSB</span><span tabindex="0" data-tip="sbo">' + sw('sbo') + 'SBO</span>';
    pl += '<span tabindex="0" data-tip="obs">' + sw('obs') + 'Observation point</span><span tabindex="0" data-tip="obs">' + sw('lowclr') + 'Low clearance point</span>' +
      '<span tabindex="0" data-tip="eoc">' + sw('eoc') + 'EoC (2.5°)</span>';
    if (isDF()) pl += '<span tabindex="0" data-tip="cp">' + sw('cp') + 'CP, capture point (' + CP + '°)</span>';
    pl += '<span class="muted">Drag the observation point, or use ◀ ▶ or the ← → keys. Click the azimuth box to return to centerline. Angles exaggerated ×1.25; rings show signal strength in dB.</span>';
    el('patLegend').innerHTML = pl;
    var clr = r.kind === 'clr', pre = r.kind === 'sf' ? '' : (clr ? 'CLR ' : 'CRS ');
    el('vecLegend').innerHTML =
      '<span tabindex="0" data-tip="' + (clr ? 'clrcsb' : 'csb') + '">' + sw(clr ? 'clrcsb' : 'csb') + pre + 'CSB</span>' +
      '<span tabindex="0" data-tip="' + (clr ? 'clrsbo' : 'sbo') + '">' + sw(clr ? 'clrsbo' : 'sbo') + pre + 'SBO</span>' +
      '<span tabindex="0" data-tip="resultant">' + sw(clr ? 'clrres' : 'res') + 'Resultant</span>' +
      '<span class="muted">Up = in phase with the carrier. Only the in-phase (vertical) part of a sideband becomes detected modulation.' +
      (isDF() ? ' Course vectors are shown inside the ±' + CP + '° capture point, clearance vectors beyond it.' : '') + '</span>';
  }

  function render() {
    var r = compute(state.angle);
    el('angText').textContent = angleLabel(state.angle);
    el('angDown').disabled = state.angle <= -ANGLE_MAX;
    el('angUp').disabled = state.angle >= ANGLE_MAX;
    var pv = Math.abs(r.ddm).toFixed(3);
    el('ddmVal').textContent = (pirIs90(r.ddm) ? '−' : '+') + pv + ' DDM, ' + (pirIs90(r.ddm) ? '90' : '150') + ' Hz predominates';
    el('pirSvg').innerHTML = pirSvg(r.ddm);
    var p = P();
    el('hmiBadge').hidden = !anyHMI();
    quadBox.checked = p.quad; quadRow.classList.toggle('on', p.quad);
    el('modSel').value = p.modType; modRow.classList.toggle('on', p.modType !== 'normal');
    el('txOnSel').value = p.on ? 'on' : 'off'; txOnRow.classList.toggle('on', !p.on);
    el('txOnLbl').textContent = isDF() ? (state.edit === 'clr' ? 'CLR Transmitter' : 'CRS Transmitter') : 'Course Transmitter';
    // Transmitter switch (dual frequency only) and labels that follow it
    el('txSwitch').hidden = !isDF();
    ['crs', 'clr'].forEach(function (k) { var b = el('tx-' + k); b.setAttribute('aria-pressed', String(state.edit === k)); b.classList.toggle('on', state.edit === k); });
    el('ctlTitle').textContent = isDF() ? 'Transmitter adjustments' : 'Course transmitter adjustments';
    el('optCsb').textContent = txName() + ' CSB'; el('optSbo').textContent = txName() + ' SBO';
    el('identSel').value = state.ident; identRow.classList.toggle('on', state.ident !== 'keyed');
    el('identPlay').disabled = state.ident !== 'keyed' || p.modType === 'rf' || !p.on;
    el('identPlay').textContent = identPlaying ? '■ Stop' : '▶ Hear ident';
    el('identSub').textContent = state.ident === 'keyed' ? IDENT_CODE.split('').join(' ') + ' (1020 Hz, every 30 s)' : 'Ident removed from the CSB';
    el('m90').textContent = (r.mod90 * 100).toFixed(1) + ' %';
    el('m150').textContent = (r.mod150 * 100).toFixed(1) + ' %';
    el('sdmVal').textContent = (r.sdm * 100).toFixed(1) + ' %';
    el('rfVal').textContent = fmtDb(r.rfDb);
    var ua = r.ddm * FULL_SCALE_UA / EDGE_DDM;
    el('uaVal').textContent = (Math.abs(ua) > FULL_SCALE_UA + 0.5 ? '>' : '') + Math.min(FULL_SCALE_UA, Math.abs(ua)).toFixed(0) + ' µA' + (Math.abs(ua) >= 0.5 ? (ua > 0 ? ' R' : ' L') : '');
    var eL = edgeAngle(-1), eR = edgeAngle(1);
    drawMonitor();
    // Reset all: active only when some transmitter setting or the ident differs from nominal
    var nom = makeTx(), moved = state.ident !== 'keyed' || ['crs', 'clr'].some(function (k) {
      return Object.keys(nom).some(function (f) { return typeof nom[f] === 'number' ? Math.abs(tx[k][f] - nom[f]) > 1e-9 : tx[k][f] !== nom[f]; });
    });
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', moved);
    el('cwVal').textContent = !allNormal() ? 'n/a' : (eL !== null && eR !== null) ? (eR - eL).toFixed(2) + '°' : 'beyond ±35°';
    el('cdiNote').textContent = r.sdm < FLAG_SDM
      ? 'NAV flag: SDM below ' + (FLAG_SDM * 100) + ' %.'
      : 'Needle points toward the course. Full scale (5th dot) = 0.155 DDM = 150 µA.';
    CONTROLS.forEach(function (c) {
      var v = el('val-' + c.key), moved = Math.abs(p[c.key] - c.nominal) > 1e-9;
      v.textContent = c.fmt(c.key === 'sboPwr' ? Math.round(sboEff(p) * 10) / 10 : p[c.key]);
      v.classList.toggle('off', moved);
      el('rst-' + c.key).disabled = !moved;
    });
    drawPattern();
    drawLegends(r);
    drawVectors(r);
    drawCDI(r);
    drawScope();
  }

  // ---- Ident audio (Web Audio, 1020 Hz Morse) ----------------------------
  var IDENT_CODE = 'ITST';   // "I" + three-letter facility code (example)
  var MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-',
    L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--',
    X: '-..-', Y: '-.--', Z: '--..' };
  var audioCtx = null, identPlaying = false, identTimer = null, identNodes = [];
  function playIdent() {
    var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    audioCtx = audioCtx || new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    var dot = 0.12, t = audioCtx.currentTime + 0.05;   // about 10 words per minute
    var osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
    osc.frequency.value = 1020; osc.type = 'sine'; gain.gain.value = 0;
    osc.connect(gain); gain.connect(audioCtx.destination);
    IDENT_CODE.split('').forEach(function (ch, ci) {
      if (ci) t += dot * 2;                            // 3 dots between letters (1 already added)
      (MORSE[ch] || '').split('').forEach(function (sym) {
        var len = sym === '.' ? dot : dot * 3;
        gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.25, t + 0.005);
        gain.gain.setValueAtTime(0.25, t + len - 0.005); gain.gain.linearRampToValueAtTime(0, t + len);
        t += len + dot;
      });
    });
    osc.start(); osc.stop(t + 0.05);
    identNodes = [osc, gain]; identPlaying = true; render();
    identTimer = setTimeout(stopIdent, (t - audioCtx.currentTime + 0.1) * 1000);
  }
  function stopIdent() {
    clearTimeout(identTimer);
    identNodes.forEach(function (n) { try { n.stop ? n.stop() : n.disconnect(); } catch (_) {} });
    identNodes = []; if (identPlaying) { identPlaying = false; render(); }
  }

  // ---- Controls with hold-to-repeat --------------------------------------
  function round(v, step) { var p = Math.max(0, -Math.floor(Math.log10(step))) + 1; return +v.toFixed(p); }
  function bump(c, dir, mult) {
    if (c.key === 'sboPwr') {   // buttons step the transmitted SBO power; store it as the setting
      var t = P(), k = t.track ? t.csbPwr / 100 : 1;
      var e = Math.max(c.min, Math.min(c.max, Math.round(sboEff(t)) + dir * c.step * (mult || 1)));
      t.sboPwr = e / k; render(); return;
    }
    var v = P()[c.key] + dir * c.step * (mult || 1);
    if (c.wrap) { while (v > c.max) v -= 360; while (v <= c.min - 1e-9) v += 360; if (Math.abs(v - c.min) < 1e-9) v = c.max; }
    else v = Math.max(c.min, Math.min(c.max, v));
    P()[c.key] = round(v, c.step);
    render();
  }
  function holdButton(btn, action) {
    var timer = null, start = 0;
    function stop() { clearTimeout(timer); timer = null; }
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 || btn.disabled) return;
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      start = Date.now();
      action(e.shiftKey ? 10 : 1);
      timer = setTimeout(function rep() {
        var held = Date.now() - start;
        action(e.shiftKey ? 10 : (held > 2500 ? 5 : 1));
        timer = setTimeout(rep, held > 1200 ? 45 : 90);
      }, 400);
    });
    ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(function (ev) { btn.addEventListener(ev, stop); });
    btn.addEventListener('click', function (e) { if (e.detail === 0) action(e.shiftKey ? 10 : 1); }); // keyboard
  }

  var host = el('controls');
  var txOnRow = document.createElement('div'); txOnRow.className = 'sel txon';
  txOnRow.innerHTML = '<label for="txOnSel"><span data-tip="txon" id="txOnLbl">Course Transmitter</span></label>' +
    '<div class="selrow"><select id="txOnSel"><option value="on">On (radiating)</option><option value="off">Off</option></select></div>';
  host.appendChild(txOnRow);
  el('txOnSel').addEventListener('change', function (e) { P().on = e.target.value === 'on'; if (!P().on && P() === tx.crs) stopIdent(); render(); });
  CONTROLS.forEach(function (c) {
    var row = document.createElement('div'); row.className = 'ctl';
    var d = c.dir || 1;   // DDM: ▲ moves toward 150 (PIR positive), matching the readout sign
    row.innerHTML =
      '<span class="name"><span data-tip="' + c.tip + '">' + c.name + '</span></span>' +
      '<output class="val" id="val-' + c.key + '" aria-live="polite"></output>' +
      '<span class="sub">' + c.sub + '</span>' +
      '<div class="btns">' +
      '<button type="button" aria-label="Decrease ' + c.name + '">▼</button>' +
      '<button type="button" aria-label="Increase ' + c.name + '">▲</button>' +
      '<button type="button" class="rst" id="rst-' + c.key + '" aria-label="Reset ' + c.name + ' to nominal" title="Reset ' + c.name + ' to nominal">↺</button>' +
      '</div>';
    host.appendChild(row);
    var b = row.querySelectorAll('button');
    holdButton(b[0], function (m) { bump(c, -d, m); });
    holdButton(b[1], function (m) { bump(c, d, m); });
    b[2].addEventListener('click', function () { P()[c.key] = c.nominal; render(); });
  });

  if (host.lastElementChild) host.lastElementChild.classList.add('nobot');
  var quadRow = document.createElement('div'); quadRow.className = 'quad';
  quadRow.innerHTML = '<input type="checkbox" id="quadChk"><label for="quadChk"><span data-tip="quad">Quadrature</span> (SBO −90°)</label>';
  host.appendChild(quadRow);
  var quadBox = el('quadChk');
  quadBox.addEventListener('change', function () { P().quad = quadBox.checked; render(); });

  // Ident keying with an optional audio preview (silent until the button is pressed)
  var identRow = document.createElement('div'); identRow.className = 'sel';
  identRow.innerHTML = '<label for="identSel"><span data-tip="ident">Ident Keying</span></label>' +
    '<div class="selrow"><select id="identSel"><option value="keyed">Keyed</option><option value="off">Off</option></select>' +
    '<button type="button" id="identPlay" aria-label="Play the ident tone">▶ Hear ident</button></div>' +
    '<span class="sub" id="identSub"></span>';
  host.appendChild(identRow);
  el('identSel').addEventListener('change', function (e) { state.ident = e.target.value; if (state.ident === 'off') stopIdent(); render(); });
  el('identPlay').addEventListener('click', function () { if (identPlaying) stopIdent(); else playIdent(); });

  // Modulation type
  var modRow = document.createElement('div'); modRow.className = 'sel';
  modRow.innerHTML = '<label for="modSel"><span data-tip="modtype">Modulation Type</span></label>' +
    '<div class="selrow"><select id="modSel"><option value="normal">Normal</option><option value="m90">90 Hz</option>' +
    '<option value="m150">150 Hz</option><option value="rf">RF Only</option></select></div>';
  host.appendChild(modRow);
  el('modSel').addEventListener('change', function (e) { P().modType = e.target.value; render(); });
  el('resetAllBtn').addEventListener('click', function () { stopIdent(); resetAll(); });
  document.querySelectorAll('.catsw button').forEach(function (b) { b.addEventListener('click', function () { state.cat = +b.getAttribute('data-cat'); render(); }); });
  ['crs', 'clr'].forEach(function (k) { el('tx-' + k).addEventListener('click', function () { state.edit = k; render(); }); });

  el('scopeSel').addEventListener('change', function (e) { scopeIn = e.target.value; render(); });
  el('angCenter').addEventListener('click', function () { setAngle(0); });

  function setAngle(a) { if (a !== state.angle) { state.angle = a; render(); } }
  function stepAngle(dir) {
    var i = AZ.indexOf(state.angle);
    if (i < 0) i = AZ.indexOf(nearestAz(state.angle));
    setAngle(AZ[Math.max(0, Math.min(AZ.length - 1, i + dir))]);
  }
  holdButton(el('angDown'), function () { stepAngle(-1); });
  holdButton(el('angUp'), function () { stepAngle(1); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') { stepAngle(-1); e.preventDefault(); }
    else if (e.key === 'ArrowRight') { stepAngle(1); e.preventDefault(); }
  });

  // ---- Tooltips (hover, keyboard focus, or tap) --------------------------
  var tipEl = el('tip'), tipOwner = null;
  // Tooltips can be turned off (remembered on this device). The HMI warning keeps its tooltip,
  // because it explains a safety condition.
  var TIP_ALWAYS = { hmi: true };
  var tipsOn = true;
  try { tipsOn = localStorage.getItem('locsim.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips(); render();
    try { localStorage.setItem('locsim.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
  });
  function showTip(target) {
    var key = target.getAttribute('data-tip'); if (!TIPS[key]) return;
    if (!tipsOn && !TIP_ALWAYS[key]) return;
    tipOwner = target;
    tipEl.innerHTML = TIPS[key]; tipEl.hidden = false;
    var r = target.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    var x = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8);
    var y = r.bottom + 8; if (y + th > window.innerHeight - 8) y = r.top - th - 8;
    tipEl.style.left = x + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { tipEl.hidden = true; tipOwner = null; }
  applyTips();
  document.querySelectorAll('[data-tip]').forEach(function (n) {
    if (n.tagName !== 'CANVAS' && !n.hasAttribute('tabindex')) n.setAttribute('tabindex', '0');
  });
  document.addEventListener('mouseover', function (e) {
    var t = e.target.closest && e.target.closest('[data-tip]');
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

  // Antenna array selector (dual frequency is a preview until the clearance transmitter is modeled)
  document.querySelectorAll('input[name="array"]').forEach(function (rb) {
    rb.addEventListener('change', function () { state.array = rb.value; render(); });
  });

  render();
  function resetAll() {
    tx.crs = makeTx(); tx.clr = makeTx(); state.angle = 0; state.ident = 'keyed'; state.edit = 'crs';
    window.LocalizerSim.tx = tx; render();
  }
  window.LocalizerSim = { monValues: monValues, resetAll: resetAll, state: state, tx: tx, compute: compute, edgeAngle: edgeAngle, lowClearance: lowClearance, render: render };
})();
