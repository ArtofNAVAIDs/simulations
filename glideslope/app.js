/* Glide Slope Simulation - Art of Navaids
 * Plain JavaScript, no libraries. Works offline and on GitHub Pages.
 *
 * Teaching model (image arrays)
 * -----------------------------
 * Each antenna sits at height h above a flat, perfectly reflecting ground plane. With its
 * image (oppositely phased, h below ground) it radiates sin(k h sin(theta)) in elevation.
 * Null reference:     CSB on the lower antenna (h), SBO on the upper antenna (2h).
 * Sideband reference: CSB on the lower antenna (h/2), SBO on the lower and upper (3h/2)
 *                     antennas, 180 deg apart.
 * Capture effect:     antennas at h, 2h, 3h. Course CSB lower 1 : middle 0.5 (180 deg),
 *                     SBO lower 0.5 (180) : middle 1 : upper 0.5 (180), clearance (150 Hz only,
 *                     own carrier) lower 1 : upper 1. These feeds match the original Flash sim.
 * h = lambda / (4 sin(path angle)). The SBO pattern has a null (and reverses phase) at the path.
 * In space each tone's CSB and SBO sidebands add as phasors. The receiver only detects the part
 * of a sideband that is in phase with the carrier, so DDM = in-phase 150 - in-phase 90.
 * Internal sign: + = 90 Hz predominates (above path). PIR sign: + = 150 Hz (below path).
 */
(function () {
  'use strict';

  // ---- Tunable constants ------------------------------------------------
  var PATH = 3.00;             // commissioned path angle (deg)
  var WIDTH = 0.70;            // commissioned path width (deg), between the two 75 uA points
  var HALF = WIDTH / 2;
  var EDGE_DDM = 0.0875;       // 75 uA (half of full scale)
  var SBP_DDM = 0.175 * 190 / 150;   // structure below path: 190 uA of fly-up
  var FULL_DDM = 0.175;        // 150 uA, full scale CDI
  var FULL_SCALE_UA = 150;
  var NOM_SDM = 80;            // GS SDM is 80% (40% of each tone)
  var FLAG_SDM = 0.70;         // GS flag below this SDM (teaching value)
  var FLAG_DB = -30;           // GS flag where the carrier is this far below its on path level (dB): a CSB null (teaching value)
  var FREQ_MHZ = 333.0;        // example GS frequency (329.3 to 335.0 MHz band)
  var LAMBDA_FT = 983.571056 / FREQ_MHZ;
  var D2R = Math.PI / 180;
  var H1 = LAMBDA_FT / (4 * Math.sin(PATH * D2R));   // quarter wave height for the path angle (ft)
  var CP_NOM = 1.7;            // capture effect: capture point (deg) where course and clearance carriers are equal
  var CLR_MOD_NOM = 80;        // capture effect: clearance SDM (%), 150 Hz only
  var OBS_MIN = 0.10, OBS_MAX = 5.40, OBS_STEP = 0.05;   // observation point range and step (deg); OBS_MAX follows the pattern scale
  var H_MAX_IN = 48;           // antenna height adjustment range (inches)
  // Far field phasing point: PIR on the ground on the extended centerline (between threshold and middle
  // marker), antenna at head height. Seen from the mast it is at a very low elevation angle.
  var FF_ANGLE = 0.30;         // elevation of the far field phasing point (deg)
  var FF_SITE = -0.004;        // site effect on the far field reading (internal sign, - = 150): terrain, proximity
  var FF_TOL_DEG = 5;          // CSB/SBO phasing operating tolerance (deg) used to set the DDM limits
  // Monitor (integral monitor): [low alarm, low prealarm, nominal, high prealarm, high alarm].
  // Alarm points follow the glide slope standards; prealarms (and the RF high alarm) are teaching values.
  // The monitor combining network works from antenna samples, so it sees the transmitter signals but not
  // antenna heights or the ground plane. Path detector: CSB only (DDM = modulation balance, SDM, RF level).
  // Width detector: SBO + CSB combined at a fixed ratio, set for WIDTH_MON (0.175/150 typical, 0.240 on some
  // older systems). It follows the SBO/CSB amplitude ratio, SBO phase and the CSB modulation balance.
  // Width alarms: narrow at 125% SBO power (x1.118), wide where the path width reaches 0.85 deg
  // (SBO power x(0.70/0.85)^2, DDM x0.824). RF alarm at 80% power = 89.4% detected voltage.
  // Capture effect: course/clearance power ratio alarms at 90% / 110%, clearance SDM at 75%.
  var WIDTH_MON = 0.175;
  var MON = [
    { id: 'aln', name: 'Path Angle*', tol: [-0.025, -0.020, 0.000, 0.020, 0.025], dp: 3, sign: true },
    { id: 'wid', name: 'Path Width*', tol: [0.144, 0.152, WIDTH_MON, 0.188, 0.196], dp: 3 },
    { id: 'sdm', name: 'SDM', tol: [76.0, 77.0, 80.0, 83.0, 84.0], dp: 1, unit: '%' },
    { id: 'rf', name: 'RF Level', tol: [89.4, 92.5, 100.0, 107.5, 110.0], dp: 1, unit: '%' },
    { id: 'crt', name: 'CRS/CLR Ratio', tol: [90.0, 93.0, 100.0, 107.0, 110.0], dp: 1, unit: '%', ce: true },
    { id: 'cmod', name: 'CLR SDM', tol: [75.0, 77.0, 80.0, 83.0, 85.0], dp: 1, unit: '%', ce: true }
  ];
  var VEC_DB_SCALE = 1 / 3;    // phasors shrink with 1/3 of the RF level change (subtle, drawn only)
  var EXAG = 12;               // elevation angles are drawn xEXAG in the pattern (set by the pattern scale)
  var PAT_MAX = 6.5;           // elevation extent drawn in the pattern (real deg) (set by the pattern scale)
  var CAL_MAX = 6.5;           // elevation range used to calibrate the drawing scale (the patterns repeat above it)
  // Pattern scales: 6 deg shows the path detail; 9 and 12 deg show the higher lobes and false paths.
  // All three draw over the same 78 deg of canvas. The aircraft needs about 13 drawn degrees of room at the top.
  var SCALES = { 6: { max: 6.5, exag: 12 }, 9: { max: 9.75, exag: 8 }, 12: { max: 13, exag: 6 } };
  var patScale = 6;

  var PLANE = new Image(); PLANE.src = 'images/aircraft.png';
  var COLORS = { csb: '#1A9940', sbo: '#1A52AD', res: '#007A81', obs: '#78350F', eoc: '#2b2f36',
                 clrCsb: '#E3171F', clrRes: '#AD409F', cp: '#B8860B', sector: '#7C3AED', ant: '#F28C28', sbp: '#C2410C',
                 axis: '#8a94a3', ink: '#1b2430', muted: '#5b6675' };

  // ---- Antenna arrays -----------------------------------------------------
  // hr: height in units of H1. Feeds: [amplitude, phase deg] per antenna.
  var ARRAYS = {
    nr: { name: 'Null reference', ants: [{ id: 'L', name: 'Lower', hr: 1 }, { id: 'U', name: 'Upper', hr: 2 }],
          csb: [[1, 0], [0, 0]], sbo: [[0, 0], [1, 0]] },
    sbr: { name: 'Sideband reference', ants: [{ id: 'L', name: 'Lower', hr: 0.5 }, { id: 'U', name: 'Upper', hr: 1.5 }],
           csb: [[1, 0], [0, 0]], sbo: [[1, 180], [1, 0]], phasers: ['U'] },
    ce: { name: 'Capture effect', ants: [{ id: 'L', name: 'Lower', hr: 1 }, { id: 'M', name: 'Middle', hr: 2 }, { id: 'U', name: 'Upper', hr: 3 }],
          csb: [[1, 0], [0.5, 180], [0, 0]], sbo: [[0.5, 180], [1, 0], [0.5, 180]], clr: [[1, 0], [0, 0], [1, 0]], phasers: ['L', 'M', 'U'] }
  };

  // Selectable elevation angles
  var AZ = [];
  function buildAz() {
    AZ = [];
    for (var a = Math.round(OBS_MIN / OBS_STEP); a <= Math.round(OBS_MAX / OBS_STEP); a++) AZ.push(+(a * OBS_STEP).toFixed(2));
    [PATH - HALF, PATH + HALF].forEach(function (v) { v = +v.toFixed(2); if (AZ.indexOf(v) < 0) AZ.push(v); });
    AZ.sort(function (x, y) { return x - y; });
  }
  buildAz();

  // ---- Definitions used for tooltips -------------------------------------
  var TIPS = {
    csb: '<b>CSB, Carrier with Sidebands.</b> The RF carrier amplitude modulated equally by 90 Hz and 150 Hz (40% each, 80% SDM). Its elevation pattern, formed with the ground reflection, has its maximum near the path angle in a null reference system. It sets the carrier level and SDM.',
    sbo: '<b>SBO, Sidebands Only.</b> 90 Hz and 150 Hz sidebands with the carrier suppressed. With the ground reflection its elevation pattern has a <b>null at the path angle</b> and reverses phase across it, so it adds 150 Hz below the path and 90 Hz above it. SBO sets path width.',
    ddm: '<b>DDM, Difference in Depth of Modulation.</b> The 150 Hz modulation % minus the 90 Hz modulation %, divided by 100. A unitless index, not a percent. On the glide slope 0.0875 DDM gives 75 µA (half scale) and 0.175 DDM full scale (150 µA). 150 Hz predominates below the path, 90 Hz above.',
    arrayNR: '<b>Null reference.</b> Two antennas on the mast. CSB feeds the lower antenna, about 14 ft (a quarter wavelength for a 3° path); SBO feeds the upper antenna at twice that height, about 28 ft (height ratio 2:1). The upper antenna height sets the SBO null, and so the path angle. It needs a long, smooth ground plane (about 1,500 to 2,000 ft) in front of the mast.',
    arraySBR: '<b>Sideband reference.</b> Two antennas at about 7 ft and 21 ft (height ratio 3:1). CSB feeds the lower antenna; SBO feeds both antennas, 180° apart, so the two SBO patterns cancel at the path angle. The lower heights need a shorter ground plane (about 800 ft), for sites where the terrain falls away.',
    arrayCE: '<b>Capture effect.</b> Three antennas at about 14, 28 and 42 ft (height ratio 3:2:1). The course CSB and SBO patterns are shaped to put very little energy below about 1° elevation, so rough terrain and obstacles in front of the array reflect less. A separate <b>clearance</b> transmitter, on a carrier about 8 kHz away from the course carrier and modulated by 150 Hz only, fills in strong fly-up guidance at low angles. The receiver is captured by the stronger carrier: clearance below the capture point (about 1.7°), course above it.',
    du: '<b>Distribution Unit (DU) or Amplitude and Phase Control Unit (APCU).</b> Splits the CSB and SBO from the transmitter among the antennas at set power ratios. Most are fixed at the factory and cannot be adjusted in the field; some solid state systems have adjustable power dividers. Here the ratios are adjustable so you can see what each one does. Sideband reference: SBO split equally (0 dB) and 180° apart between the lower and upper antennas, CSB to the lower only. Capture effect: CSB lower to middle 4:1 (6 dB), SBO middle to upper 4:1 (6 dB), SBO lower to upper 1:1 (0 dB). Phase is set with the antenna phasers, not in the DU.',
    du_csbLM: '<b>CSB Lower:Middle power ratio</b> (capture effect). Nominal 4:1 (6 dB). It shapes the course carrier and changes the path angle and the capture point.',
    du_sboMU: '<b>SBO Middle:Upper power ratio</b> (capture effect). Nominal 4:1 (6 dB). It shapes the sideband pattern and changes the path angle and width.',
    du_sboLU: '<b>SBO Lower:Upper power ratio.</b> Nominal 1:1 (0 dB). In a sideband reference system the two SBO signals must be equal for the SBO null, and the path, to sit at the path angle: an unequal split moves the path and makes it unsymmetrical.',
    sector: '<b>Path sector width.</b> The angle between full-scale fly-up and full-scale fly-down (150 µA, 0.175 DDM). It is standardized at 1.4°, but flight inspection does not report it.',
    antadj: 'Antenna adjustments, shared by the course and clearance transmitters. Antenna heights are in inches relative to nominal. Capture effect also has an antenna phaser in each feedline. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    txadj: 'Equipment agnostic adjustments. Each value is relative to nominal; orange means it has been moved from nominal. Click or hold ▲▼ to change a value (shift-click steps ×10); ↺ returns that setting to nominal.',
    c_ddm: '<b>Modulation Balance.</b> The same as DDM, Difference in Depth of Modulation, radiated in the CSB itself. It adds the same DDM at every angle, so it moves the path angle up (more 150 Hz) or down (more 90 Hz) without changing the antenna heights.',
    c_sdm: '<b>SDM, Sum of Depth of Modulation.</b> Total CSB modulation, 90 Hz % + 150 Hz %. On the glide slope it is set to 80%. Changing SDM changes the sideband levels but not the path angle.',
    c_csbPwr: '<b>RF Level.</b> CSB RF power from the course transmitter. Changes to CSB output power cause SBO to track in most modern transmitters to maintain the power ratio between the two. This simulation does the same: when RF Level changes, Sideband Amplitude follows by the same percentage, so DDM, path angle and width are maintained.',
    c_clrPwr: '<b>RF Level.</b> Clearance (CLR) RF power. The clearance carrier is much weaker than the course carrier near the path; lowering it lets the course signal capture the receiver at lower angles, raising it moves the capture point up.',
    c_sboPwr: '<b>Sideband Amplitude.</b> SBO RF power from the transmitter, often in the milliwatt range. More SBO makes DDM grow faster away from the path, so the path gets <b>narrower</b>; less SBO widens it. The path angle itself does not move.',
    c_sboPhase: '<b>SBO Phase.</b> SBO RF phase relative to CSB. 0° is optimum in this simulation. Only the part of the SBO in phase with the CSB makes DDM, so any misphase widens the path. At ±90° (quadrature) the SBO adds no DDM anywhere.',
    c_clrMod: '<b>CLR 150 Hz Modulation.</b> The clearance signal carries 150 Hz only (fly-up). Its depth (the clearance SDM, nominally 80%) is the DDM the receiver reads where the clearance carrier captures it: 0.800 fly-up, which pegs the needle.',
    h_L: '<b>Lower antenna height</b>, relative to nominal. Raising an image array antenna lowers its nulls and lobes; lowering it raises them. In a null reference system the lower (CSB) antenna height mainly changes the CSB level near the path.',
    h_M: '<b>Middle antenna height</b>, relative to nominal (capture effect). The middle antenna carries course CSB and most of the SBO.',
    h_U: '<b>Upper antenna height</b>, relative to nominal. In a null reference system the upper (SBO) antenna sets the SBO null: raise it and the path angle drops, lower it and the path angle rises.',
    patscale: '<b>Pattern scale.</b> How far up the elevation plot reaches. <b>6°</b> shows the path and the lobes around it in the most detail. <b>9°</b> and <b>12°</b> show the higher lobes and the nulls above them, where false paths form. The aircraft can be flown up through the larger scales too.',
    pattern: 'Elevation pattern of field strength from the antenna mast and its ground reflection, seen from the side, with the mast at the bottom left. Angles are exaggerated (×12 at the 6° scale) so the shapes are readable. 150 Hz predominates below the path, 90 Hz above it.',
    obs: '<b>Observation point.</b> The aircraft position, as seen from the antenna mast. The CDI and the flight check readings are taken here. Drag it, or step it 0.05° at a time from 0.10° to 5.40° elevation (higher on the 9° and 12° scales). The path angle and the two 75 µA points are also stops.',
    pir: '<b>PIR, Portable ILS Receiver, at the far field phasing point.</b> On a glide slope the PIR is a ground tool: nobody reads DDM in the air, where flight inspection works in microamps. Its main job is <b>far field phasing</b>. The PIR sits on the ground on the extended centerline (between the threshold and the middle marker) with a directional antenna at head height, facing the mast. With the SBO in <b>quadrature</b>, the DDM it reads depends on CSB/SBO phasing, and is compared with the facility reference that was set up right after the reference flight inspection (the SBO advance and delay runs that confirmed phasing is optimum). <b>+ and 150</b> = 150 Hz predominates, <b>− and 90</b> = 90 Hz predominates. Field notation writes this as 0.004/150.',
    ffref: '<b>Far field phasing reference.</b> The DDM read at this point in quadrature when phasing was optimum, and the DDM limits found by advancing and delaying the SBO by the ' + FF_TOL_DEG + '° operating tolerance. A reading inside the limits means CSB/SBO phasing is within tolerance; no need to move the phasing to prove it. References must be set again whenever phasing is optimized with flight inspection, or the CSB:SBO power ratio changes.',
    ffcfg: '<b>Far field phasing pair (capture effect).</b> A capture effect glide slope is far field phased one antenna pair at a time, with the clearance transmitter off. <b>Lower to middle:</b> CSB to the lower antenna only, SBO to the middle, upper dummy loaded; the <b>lower antenna phaser</b> is adjusted for the PIR reference. <b>Lower to upper:</b> CSB to the lower, SBO to the upper, middle dummy loaded; the <b>upper antenna phaser</b> is adjusted for the PIR reference. The two references usually differ. CSB to SBO phase is set at the transmitter, at the middle antenna thruline (0.000 DDM), not here. Restore the facility to normal afterwards.',
    p_L: '<b>Lower antenna phaser.</b> A line stretcher (trombone) in the lower antenna feedline. It is set by far field phasing in the Lower to middle configuration. + = advance (electrically shorter).',
    p_M: '<b>Middle antenna phaser.</b> A line stretcher (trombone) in the middle antenna feedline. It is not used for far field phasing. It is used during flight inspection dephase runs: equal advance and delay of the middle antenna should change the path symmetrically, which confirms the system is phased properly. + = advance (electrically shorter).',
    p_U: '<b>Upper antenna phaser.</b> A line stretcher (trombone) in the upper antenna feedline. It is set by far field phasing in the Lower to upper configuration, after the lower antenna phaser. + = advance (electrically shorter).',
    azbox: 'The elevation angle of the observation point. Click it to return to the path angle.',
    modtype: '<b>Modulation Type.</b> <b>Normal</b>: 90 Hz and 150 Hz on both CSB and SBO. <b>90 Hz</b> or <b>150 Hz</b>: only that tone is transmitted (on CSB and SBO), so every angle reads that tone predominating and SDM drops to half. <b>RF Only</b>: an unmodulated carrier, so SDM reads 0 and the CDI shows a GS flag. <b>CSB Only</b>: the SBO is removed; the CSB keeps both tones at its SDM, so DDM reads the CSB modulation balance (0.000) at every angle with no flag. This is HMI. These modes are used for maintenance checks such as measuring each tone on its own or checking RF level.',
    fctn: '<b>FCTN key.</b> Steps the PIR through the functions available in GS mode: <b>DDM</b>, <b>SDM</b>, <b>MOD</b> at 90 Hz, <b>MOD</b> at 150 Hz, and <b>LVL</b> (RF level, dB relative to nominal on path; low here because the phasing point is near the ground). The FREQ window shows the tone being read; in DDM and SDM it shows the predominating tone. You can also click the display.',
    monitor: '<b>Monitor.</b> The executive monitor watches the radiated signal against the standards and tolerances. A <b>prealarm</b> (amber) is a maintenance alert that a parameter is about to reach a hard <b>alarm</b> (red), which removes the facility from service. Hover a row for its limits. It works from samples taken at the antennas, so it sees the transmitter signals, but not antenna heights or the ground plane in front of the mast. <b>Path Angle</b> is the DDM of the CSB alone (+ = 150 Hz): it alarms when the modulation balance shifts 0.025 DDM. <b>Path Width</b> combines SBO and CSB at a fixed ratio, set to read 0.175/150 at the commissioned width (some older systems use 0.240). It rises when the path narrows and drops when it widens: it alarms narrow at 125% sideband power and wide where the path width would reach 0.85°. It also sees SBO phase and the CSB modulation balance. RF level is a detected voltage in % of nominal (alarm at 80% power). With the capture effect array the course to clearance power ratio alarms at 90% and 110%, and the clearance SDM at 75%. The width monitor looks at the 150 Hz side, so a path angle error also moves the width reading. Check Path Angle first to find the root cause.<br><br>* Final tolerance will be established by flight inspection.',
    monph: '<b>Category I limits.</b> Alarm points are the Category I glide slope monitor standards: path angle at a 0.025 DDM shift in modulation balance, width narrow at 125% of normal sideband power, SDM 76% and 84%, and RF level at 80% of normal power. Capture effect adds the course/clearance RF ratio at 90% and 110% and the clearance SDM at 75%. The wide width alarm is set by flight inspection (here where the width reaches 0.85°). Prealarms are set locally between normal and alarm: the values shown are typical, and the high RF alarm is a teaching value.',
    txon: '<b>Transmitter On / Off.</b> Turns the selected transmitter off so it radiates nothing. With the capture effect array each transmitter has its own switch: turning the clearance (CLR) off lets you check the course (CRS) signal on its own, for example during quadrature phasing. The monitor alarms when a transmitter is off.',
    resetall: '<b>Reset all adjustments.</b> Returns every transmitter setting and antenna height to nominal, turns transmitters back on and moves the observation point to the path angle. It is highlighted whenever any setting is off nominal and greyed out when everything is nominal. The array type stays as selected.',
    trouble: '<b>Troubleshoot.</b> Switches to the null reference array and puts a random hidden fault into the transmitter or antenna system. Find it with the Monitor, flight check readings, far field phasing (PIR), CDI, oscilloscope and phasors, correct it with the controls, then press Check my fix. Closing the panel removes the fault and resets the sim.',
    hmi: '<b>Hazardous Misleading Information (HMI).</b> Certain facility maintenance practices (for example, quadrature phasing or checking modulation balance) may require intentionally radiating HMI, but do not produce abnormal cockpit indications. Because pilots have accidentally used these signals despite NOTAMs, technicians should minimize radiating HMI to the maximum extent possible.<br><br>In a capture effect system, radiating only the course or only the clearance is HMI too. The executive monitor would have to be bypassed for any of these signals to stay on the air.',
    scope: '<b>Oscilloscope (at Transmitter).</b> The detected audio of the selected transmitter output, as you would see it on a scope at the transmitter test point. It does not depend on the observation point.',
    scopein: '<b>Test Input.</b> <b>Course CSB</b> shows the 90 Hz and 150 Hz tones together, the “kissing pattern”. With modulation balance correct, the inner lobes just touch (kiss) on the center line. Too much 150 Hz makes them cross over (over-kissed); too much 90 Hz leaves a gap (under-kissed). <b>Course SBO</b> shows the sideband-only output. With the capture effect array the scope follows the CRS | CLR switch.',
    clrcsb: '<b>CLR, Clearance signal.</b> A separate carrier modulated by 150 Hz only, fed to the lower and upper antennas. Its pattern is strong at low angles and has a null near the path angle, so it gives fly-up guidance below the capture point and does not disturb the course near the path.',
    cp: '<b>CP, Capture Point.</b> The elevation angle where the course and clearance carriers arrive at equal strength (about 1.7° here). Below it the receiver is captured by the clearance signal; above it by the course. The readings blend smoothly through this point.',
    crsclr: '<b>Transmitter.</b> Choose which transmitter the adjustments apply to: <b>CRS</b>, the course transmitter, or <b>CLR</b>, the clearance transmitter. Each keeps its own settings. The oscilloscope shows the selected transmitter.',
    quad: '<b>Quadrature.</b> Shifts the SBO 90° from normal (here −90°), electronically or with a 90° cable, depending on the system. In quadrature the SBO adds no DDM anywhere, so DDM reads the CSB modulation balance at every angle. Technicians use this condition to verify the phasing between CSB and SBO: when phasing is optimized, any misphase widens the path, because less of the SBO contributes to DDM.',
    ua: '<b>CDI current</b> at the observation point. Flight inspection works in microamps: 75 µA at the edges of the path width, 190 µA for structure below path. Glide slope needle deflection in microamps. 0.0875 DDM = 75 µA, 0.175 DDM = 150 µA = full scale. The needle stops at full scale, but the current is shown past it so you can find the 190 µA point. U/D is the direction the needle moves (up = fly up).',
    commangle: '<b>Commissioned angle.</b> The path angle this facility was commissioned at, set for the runway and site. It is often 3.00°, but not always. Flight inspection compares the measured path angle with it. (The width needs no commissioned value: it is 0.70° for every glide slope.)',
    angle: '<b>Path angle.</b> The elevation angle where DDM is 0.000 with the current settings. Antenna heights set it. Modulation balance can move it, and so can a misphased upper antenna.',
    width: '<b>Path envelope width</b>, what flight inspection reports as \u201cwidth\u201d. The angle between the two 75 µA points (0.0875 DDM): the lower point (150 Hz) below the path and the upper point (90 Hz) above it. Standard 0.70° for all glide slopes. Sideband Amplitude sets it. Do not confuse it with the path sector (150 µA to 150 µA, 1.4°), which is twice as wide and is not reported.',
    sym: '<b>Symmetry.</b> The upper (90 Hz) half of the path width, from the path angle to the upper 75 µA point, as a percent of the full width. 50% means the two halves are equal.',
    cdi: '<b>CDI, Course Deviation Indicator.</b> The horizontal glide slope needle points toward the path: it moves <b>up</b> when 150 Hz predominates (aircraft below path, fly up) and <b>down</b> when 90 Hz predominates (above path, fly down). Full scale (fifth dot) = 0.175 DDM. The vertical localizer needle stays centered in this sim. The red and white GS flag appears when SDM is too low for a usable signal (about 70% in this sim).',
    vectors: 'The signals at the observation point, drawn as phasors, which shrink gently as the field gets weaker (drawn compressed so the shapes stay readable; the RF level readout gives the true dB). The left group shows the CSB (green) with the SBO (blue) added to each sideband. Only the part of the SBO in phase with the CSB is drawn, so SBO misphase or quadrature shortens the blue phasors. The right group is the resultant the receiver detects. With the capture effect array the clearance phasors (red) are shown wherever the clearance carrier is the stronger.',
    resultant: '<b>Resultant.</b> The phasor sum of CSB and SBO arriving at the observation point, scaled by field strength there. The difference in height between the resultant 150 and 90 Hz sidebands is the DDM. With the capture effect array the resultant is what the receiver detects after capture effect, so it matches the PIR.',
    pathangle: '<b>Path angle.</b> The dashed line where the DDM is 0.000 (90 Hz and 150 Hz equal), as radiated with the current settings. It moves as you adjust the transmitter or the antenna heights. It is not drawn in maintenance modulation types (90 Hz, 150 Hz, CSB Only, RF Only).',
    envelope: '<b>Path envelope.</b> The dotted lines at the two 75 µA points (0.0875 DDM), with the shaded wedge between them: 150 Hz below the path, 90 Hz above it. The angle between them is the path width that flight inspection reports, standard 0.70°. It moves as you adjust the transmitter or the antenna heights, and is not drawn in maintenance modulation types (90 Hz, 150 Hz, CSB Only, RF Only).',
    sbp: '<b>SBP, Structure Below Path.</b> The highest angle below the path where the fly-up signal reaches 190 µA (0.222 DDM), as flight inspection measures it. It shows that aircraft below the path get a strong fly-up signal to clear obstacles. A typical value is about 70% of the path angle (about 2.1° for a 3.00° path); it must stay well above 30% of the path angle. A misphased or wide glide slope lowers it.'
  };

  // ---- Formatting --------------------------------------------------------
  // v internal: + = 90 Hz. PIR style: + = 150 Hz predominates, − = 90 Hz predominates.
  function isZero(v) { return Math.abs(v) < 0.0005; }
  function fmtPir(v) { var p = -v; return isZero(p) ? '0.000' : (p < 0 ? '−' : '+') + Math.abs(p).toFixed(3); }
  function predOf(v) { return isZero(v) ? '' : v > 0 ? '90' : '150'; }
  function pirIs90(v) { return v > 1e-7; }
  function withPred(v) { var t = predOf(v); return t ? '/' + t : ''; }
  function dB(pct) { var d = 10 * Math.log10(pct / 100); return '(' + (d >= 0 ? '+' : '') + d.toFixed(1) + ' dB)'; }
  function fmtIn(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(0) + ' in'; }

  // Transmitter adjustments. who: crs (course only), clr (clearance only), both.
  var CONTROLS = [
    { key: 'sdm', name: 'SDM', tip: 'c_sdm', who: 'crs', min: 50, max: 100, step: 0.5, nominal: NOM_SDM,
      fmt: function (v) { return v.toFixed(1) + ' %'; } },
    { key: 'ddm', name: 'Modulation Balance', tip: 'c_ddm', who: 'crs', min: -0.100, max: 0.100, step: 0.001, nominal: 0,
      dir: -1, fmt: function (v) { return fmtPir(v) + withPred(v); } },
    { key: 'csbPwr', name: 'RF Level', tip: 'c_csbPwr', who: 'both', min: 50, max: 150, step: 1, nominal: 100,
      fmt: function (v) { return v.toFixed(0) + ' % ' + dB(v); } },
    { key: 'sboPwr', name: 'Sideband Amplitude', tip: 'c_sboPwr', who: 'crs', min: 0, max: 200, step: 1, nominal: 100,
      fmt: function (v) { return v.toFixed(0) + ' % ' + (v > 0 ? dB(v) : ''); } },
    { key: 'sboPhase', name: 'SBO Phase', tip: 'c_sboPhase', who: 'crs', min: -180, max: 180, step: 1, nominal: 0, wrap: true,
      fmt: function (v) { return (v > 0 ? '+' : '') + v.toFixed(0) + '°'; } },
    { key: 'clrMod', name: 'CLR SDM (150 Hz)', tip: 'c_clrMod', who: 'clr', min: 50, max: 100, step: 0.5, nominal: CLR_MOD_NOM,
      fmt: function (v) { return v.toFixed(1) + ' %'; } }
  ];
  // Antenna height adjustments (inches relative to nominal), shown for the antennas of the selected array
  var HCTL = [
    { id: 'U', name: 'Upper antenna height', tip: 'h_U' },
    { id: 'M', name: 'Middle antenna height', tip: 'h_M' },
    { id: 'L', name: 'Lower antenna height', tip: 'h_L' }
  ];

  // Capture effect antenna phasers (degrees, + = advance) in the middle and upper antenna feedlines
  var PCTL = [
    { id: 'U', name: 'Upper antenna phaser', tip: 'p_U' },
    { id: 'M', name: 'Middle antenna phaser', tip: 'p_M' },
    { id: 'L', name: 'Lower antenna phaser', tip: 'p_L' }
  ];
  var PH_MAX = 90;

  function makeTx() {
    var t = { on: true, quad: false, track: true, modType: 'normal' };
    CONTROLS.forEach(function (c) { t[c.key] = c.nominal; });
    return t;
  }
  var tx = { crs: makeTx(), clr: makeTx() };
  var MONV = false;   // true while computing what the integral monitor sees
  var state = { du: { adj: true, csbLM: 0, sboMU: 0, sboLU: 0 }, angle: PATH, array: 'nr', edit: 'crs', fctn: 0, dh: { L: 0, M: 0, U: 0 }, ph: { L: 0, M: 0, U: 0 }, ffcfg: false, antView: 'h' };
  // Troubleshoot mode: a hidden fault in the course transmitter or antenna system. The controls keep
  // showing their settings; E(t) gives the settings the course transmitter actually radiates.
  var fault = null;
  function E(t) {
    if (!fault || t !== tx.crs) return t;
    var e = {}; for (var k in t) e[k] = t[k];
    if (fault.type === 'ddm') e.ddm += fault.d;
    else if (fault.type === 'phase') e.sboPhase += fault.d;
    else if (fault.type === 'sdm') e.sdm += fault.d;
    else if (fault.type === 'sbo') e.sboPwr *= fault.d;
    else if (fault.type === 'csb') e.csbPwr *= fault.d;
    return e;
  }
  function dhEff(id) { return state.dh[id] + (fault && fault.type === 'height' && fault.ant === id ? fault.d : 0); }
  function isCE() { return state.array === 'ce'; }
  function ARR() { return ARRAYS[state.array]; }
  function P() { return tx[isCE() ? state.edit : 'crs']; }      // transmitter shown in the controls
  function hasPath() { return tx.crs.on && tx.crs.modType === 'normal'; }   // the course transmitter makes the path, with or without the clearance
  // HMI: quadrature or CSB Only, or only one of the two capture effect transmitters on
  function anyHMI() { return (tx.crs.on && (tx.crs.quad || tx.crs.modType === 'csb')) || (isCE() && tx.crs.on !== tx.clr.on); }
  function sboEff(s) { return s.sboPwr * (s.track ? s.csbPwr / 100 : 1); }
  function sboOn(t) { t = t || tx.crs; return t === tx.crs && t.on && sboEff(t) > 0 && t.modType !== 'rf' && t.modType !== 'csb'; }

  // ---- Model -------------------------------------------------------------
  function cmul(a, b) { return { re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re }; }
  function cdiv(a, b) { var d = b.re * b.re + b.im * b.im; return d < 1e-18 ? { re: 0, im: 0 } : { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; }
  function cabs(a) { return Math.hypot(a.re, a.im); }
  function polar(m, deg) { return { re: m * Math.cos(deg * D2R), im: m * Math.sin(deg * D2R) }; }

  // Pattern of one signal (feeds) from an array at elevation theta. nominal = ignore height adjustments.
  function pat(arr, feeds, theta, nominal) {
    var u = Math.sin(theta * D2R) / Math.sin(PATH * D2R), re = 0, im = 0;
    arr.ants.forEach(function (an, i) {
      var f = feeds[i]; if (!f || !f[0]) return;
      var hr = an.hr + (nominal || MONV ? 0 : dhEff(an.id) / 12 / H1);   // the integral monitor does not see antenna heights
      var e = Math.sin(Math.PI / 2 * hr * u);          // antenna + its image above a perfect ground plane
      var ph = f[1] + (nominal || !arr.phasers || arr.phasers.indexOf(an.id) < 0 ? 0 : (state.ph[an.id] || 0));   // antenna feedline phasers
      re += f[0] * e * Math.cos(ph * D2R); im += f[0] * e * Math.sin(ph * D2R);
    });
    return { re: re, im: im };
  }

  // Normalization: CSB field = 1 on path at nominal heights; SBO gain KS calibrated for the commissioned
  // width; CE clearance gain KL puts the capture point at CP_NOM.
  var NC = {}, KS = {}, SBO_DRAW = {}, RIMS = {}, KL = 0;
  Object.keys(ARRAYS).forEach(function (k) { NC[k] = cabs(pat(ARRAYS[k], ARRAYS[k].csb, PATH, true)); KS[k] = 0.25; });

  // One transmitter's signal at elevation theta
  // Capture effect far field phasing configurations (null reference pairs): clearance off, CSB in the
  // lower antenna only, SBO in the middle (LM) or upper (LU) antenna; the third antenna dummy loaded.
  var CE_FF = {
    LM: { ants: ARRAYS.ce.ants, phasers: ['L', 'M', 'U'], dummy: 'U', adj: 'L', site: 0, csb: [[1, 0], [0, 0], [0, 0]], sbo: [[0, 0], [1, 0], [0, 0]], clr: [[0, 0], [0, 0], [0, 0]] },
    LU: { ants: ARRAYS.ce.ants, phasers: ['L', 'M', 'U'], dummy: 'M', adj: 'U', site: -0.010, csb: [[1, 0], [0, 0], [0, 0]], sbo: [[0, 0], [0, 0], [0.5, 180]], clr: [[0, 0], [0, 0], [0, 0]] }
  };
  // Distribution unit (APCU / DU) power ratios, as dB away from nominal. Total power to each signal is kept.
  var DUCTL = {
    sbr: [{ k: 'sboLU', name: 'SBO Lower:Upper', nom: 0 }],
    ce: [{ k: 'csbLM', name: 'CSB Lower:Middle', nom: 6 }, { k: 'sboMU', name: 'SBO Middle:Upper', nom: 6 }, { k: 'sboLU', name: 'SBO Lower:Upper', nom: 0 }]
  };
  var DU_MAX = 3;
  var duCache = { key: '', arr: null };
  function duMoved() { return !!(state.du.csbLM || state.du.sboMU || state.du.sboLU); }
  function duArr(k) {
    var base = ARRAYS[k], d = state.du;
    if (k === 'nr' || !duMoved()) return base;
    var key = k + d.csbLM + '/' + d.sboMU + '/' + d.sboLU;
    if (duCache.key === key) return duCache.arr;
    function db(x) { return Math.pow(10, x / 10); }
    var a = { ants: base.ants, phasers: base.phasers, clr: base.clr };
    if (k === 'sbr') {
      var b = db(d.sboLU), U = 2 / (1 + b);
      a.csb = base.csb; a.sbo = [[Math.sqrt(b * U), 180], [Math.sqrt(U), 0]];
    } else {
      var R = 4 * db(d.csbLM), Lc = 1.25 * R / (1 + R), Mc = 1.25 / (1 + R);
      a.csb = [[Math.sqrt(Lc), 0], [Math.sqrt(Mc), 180], [0, 0]];
      var am = 4 * db(d.sboMU), bl = db(d.sboLU), Us = 1.5 / (1 + am + bl);
      a.sbo = [[Math.sqrt(bl * Us), 180], [Math.sqrt(am * Us), 0], [Math.sqrt(Us), 180]];
    }
    duCache = { key: key, arr: a };
    return a;
  }
  function effArr(k) { k = k || state.array; return k === 'ce' && state.ffcfg ? CE_FF[state.ffcfg] : duArr(k); }
  function ffKey() { return isCE() ? (state.ffcfg ? 'ce' + state.ffcfg : null) : state.array; }
  function txCompute(theta, s, which, arrKey) {
    var arr = effArr(arrKey), nc = NC[arrKey || state.array], ks = KS[arrKey || state.array];
    s = E(s);
    var z = { x: 0, y: 0 };
    if (which === 'clr') {
      var cl = pat(arr, arr.clr, theta), fl = KL * cabs(cl) / nc;
      var fdl = 20 * Math.log10(Math.max(fl, 1e-6));
      if (!s.on) return { off: true, clr: true, Ac: 0, f: fl, fieldDb: fdl, csb90: 0, csb150: 0, sbo90: z, sbo150: z, comp90: z, comp150: z,
                          mod90: 0, mod150: 0, ddm: 0, sdm: 0, rfDb: -Infinity, rel90: 0, rel150: 0 };
      var Al = Math.sqrt(s.csbPwr / 100), m = s.clrMod / 100;
      return { clr: true, Ac: Al, f: fl, fieldDb: fdl, csb90: 0, csb150: Al * m, sbo90: z, sbo150: z,
               comp90: { x: 0, y: 0 }, comp150: { x: 0, y: Al * m }, mod90: 0, mod150: m, ddm: -m, sdm: m,
               rfDb: 20 * Math.log10(Math.max(Al * fl, 1e-6)), rel90: 0, rel150: m };
    }
    var pc = pat(arr, arr.csb, theta), cn = { re: pc.re / nc, im: pc.im / nc }, f = cabs(cn);
    var fieldDb = 20 * Math.log10(Math.max(f, 1e-6));
    if (!s.on) {
      return { off: true, Ac: 0, f: f, fieldDb: fieldDb, csb90: 0, csb150: 0, sbo90: z, sbo150: z, comp90: z, comp150: z,
               mod90: 0, mod150: 0, ddm: 0, sdm: 0, rfDb: -Infinity, rel90: 0, rel150: 0 };
    }
    var Ac = Math.sqrt(s.csbPwr / 100);
    var mt = s.modType || 'normal';
    var k90 = (mt === 'normal' || mt === 'csb' || mt === 'm90') ? 1 : 0, k150 = (mt === 'normal' || mt === 'csb' || mt === 'm150') ? 1 : 0;
    var sb = mt === 'csb' || mt === 'rf' ? 0 : 1;
    var m90 = k90 * (s.sdm / 100 + s.ddm) / 2, m150 = k150 * (s.sdm / 100 - s.ddm) / 2;
    // SBO sideband relative to the carrier at this angle (complex: re = in phase with the carrier)
    var ps = pat(arr, arr.sbo, theta);
    var r = cdiv(cmul(ps, polar(1, s.sboPhase + (s.quad ? -90 : 0))), cn);
    var S = sb * ks * Math.sqrt(sboEff(s) / 100);
    var sv = { x: S * r.im, y: S * r.re };
    // Below the path the SBO adds to the 150 Hz sideband and subtracts from the 90 Hz sideband
    var sbo90 = { x: -k90 * sv.x, y: -k90 * sv.y }, sbo150 = { x: k150 * sv.x, y: k150 * sv.y };
    var csb90 = Ac * m90, csb150 = Ac * m150;
    var comp90 = { x: sbo90.x, y: csb90 + sbo90.y }, comp150 = { x: sbo150.x, y: csb150 + sbo150.y };
    var mod90 = Math.abs(comp90.y) / Ac, mod150 = Math.abs(comp150.y) / Ac;
    return { Ac: Ac, f: f, fieldDb: fieldDb, csb90: csb90, csb150: csb150, sbo90: sbo90, sbo150: sbo150,
             comp90: comp90, comp150: comp150, mod90: mod90, mod150: mod150,
             ddm: mod90 - mod150, sdm: mod90 + mod150, rfDb: 20 * Math.log10(Math.max(Ac * f, 1e-6)),
             rel90: comp90.y / Ac, rel150: comp150.y / Ac };
  }

  // What the receiver detects. Capture effect: each transmitter's modulation counts in proportion
  // to its share of the received carrier power, so the stronger carrier controls the readings.
  function compute(theta) {
    if (!isCE() || state.ffcfg) { var r = txCompute(theta, tx.crs, 'crs'); r.kind = 'one'; r.vt = r; r.vtTx = tx.crs; r.w = 1; return r; }
    var a = txCompute(theta, tx.crs, 'crs'), b = txCompute(theta, tx.clr, 'clr');
    var Pa = Math.pow(a.Ac * a.f, 2), Pb = Math.pow(b.Ac * b.f, 2), w = (Pa + Pb) > 0 ? Pa / (Pa + Pb) : 1;
    function mix(k) { return w * a[k] + (1 - w) * b[k]; }
    var clr = w < 0.5;
    return { kind: clr ? 'clr' : 'crs', w: w, crs: a, clr: b, vt: clr ? b : a, vtTx: clr ? tx.clr : tx.crs,
             mod90: mix('mod90'), mod150: mix('mod150'), ddm: mix('ddm'), sdm: mix('sdm'),
             rel90: mix('rel90'), rel150: mix('rel150'), rfDb: (Pa + Pb) > 0 ? 10 * Math.log10(Pa + Pb) : -Infinity };
  }

  // PIR at the far field phasing point (ground). Includes a fixed site effect.
  function ffCompute() {
    var r = compute(FF_ANGLE), o = {}; for (var k in r) o[k] = r[k];
    var site = FF_SITE + (isCE() && state.ffcfg ? CE_FF[state.ffcfg].site : 0);   // each CE pair sees the site differently
    if (r.sdm > 0) { o.ddm = r.ddm + site; o.mod90 = r.mod90 + site / 2; o.mod150 = r.mod150 - site / 2; }
    return o;
  }
  // Facility far field phasing reference: quadrature, nominal powers, phasing optimum; limits at
  // +/- FF_TOL_DEG of SBO phase (advance / delay), as set up after the reference flight inspection.
  // Capture effect: one reference per antenna pair, limits from advancing / delaying that pair's antenna phaser.
  var FF_REF = {};
  function ffRefFor(k, pair) {
    var keepA = state.array, keepC = state.ffcfg, keepT = tx.crs, keepL = tx.clr, keepF = fault, keepH = state.dh, keepP = state.ph, keepD = state.du;
    state.array = k; state.ffcfg = pair || false; fault = null; state.dh = { L: 0, M: 0, U: 0 }; state.ph = { L: 0, M: 0, U: 0 }; state.du = { adj: true, csbLM: 0, sboMU: 0, sboLU: 0 };
    tx.crs = makeTx(); tx.crs.quad = true; tx.clr = makeTx(); tx.clr.on = false;
    var ref = ffCompute().ddm, a, b;
    if (pair) { var id = CE_FF[pair].adj; state.ph[id] = FF_TOL_DEG; a = ffCompute().ddm; state.ph[id] = -FF_TOL_DEG; b = ffCompute().ddm; }
    else { tx.crs.sboPhase = FF_TOL_DEG; a = ffCompute().ddm; tx.crs.sboPhase = -FF_TOL_DEG; b = ffCompute().ddm; }
    state.array = keepA; state.ffcfg = keepC; tx.crs = keepT; tx.clr = keepL; fault = keepF; state.dh = keepH; state.ph = keepP; state.du = keepD;
    return { ref: ref, lo: Math.min(a, b), hi: Math.max(a, b) };
  }

  // Path angle (DDM = 0, 150 below to 90 above) and the two 75 uA points
  function pathAngle() {
    var prev = compute(PATH * 0.3).ddm, step = 0.01;
    for (var t = PATH * 0.3 + step; t <= PATH * 1.7 + 1e-9; t += step) {
      var d = compute(t).ddm;
      if (prev < 0 && d >= 0) return t - step + step * (-prev) / ((d - prev) || 1);
      prev = d;
    }
    return null;
  }
  function edgeAngle(pa, sign, lvl) {   // sign +1 = upper (90) point, -1 = lower (150) point; lvl = DDM (default 75 uA)
    var prev = 0, step = 0.005, EDGE = lvl || EDGE_DDM;
    for (var k = 1; k < 600; k++) {
      var t = pa + sign * k * step; if (t <= 0.02 || t > 7) return null;
      var d = compute(t).ddm * sign;
      if (d >= EDGE) return pa + sign * ((k - 1) * step + step * (EDGE - prev) / ((d - prev) || 1));
      prev = d;
    }
    return null;
  }
  // Structure below path: the highest angle below the path where 190 uA of fly-up occurs
  function sbpAngle(pa) {
    var prev = 0, step = 0.005;
    for (var k = 1; k < 1000; k++) {
      var t = pa - k * step; if (t <= 0.02) return null;
      var d = -compute(t).ddm;
      if (d >= SBP_DDM) return pa - ((k - 1) * step + step * (SBP_DDM - prev) / ((d - prev) || 1));
      prev = d;
    }
    return null;
  }
  function geometry() {
    var pa = pathAngle(); if (pa === null) return null;
    var lo = edgeAngle(pa, -1), hi = edgeAngle(pa, 1);
    var slo = edgeAngle(pa, -1, FULL_DDM), shi = edgeAngle(pa, 1, FULL_DDM);
    return { pa: pa, lo: lo, hi: hi, width: lo !== null && hi !== null ? hi - lo : null, sbp: sbpAngle(pa),
             slo: slo, shi: shi, sector: slo !== null && shi !== null ? shi - slo : null };
  }

  // Calibrate SBO gain (commissioned width) and clearance gain (capture point) with nominal settings
  (function calibrate() {
    var keep = state.array;
    Object.keys(ARRAYS).forEach(function (k) {
      state.array = k;
      for (var i = 0; i < 6; i++) { var g = geometry(); if (g && g.width) KS[k] *= g.width / WIDTH; }
      var mx = 0;
      for (var t = 0.05; t <= CAL_MAX; t += 0.05) mx = Math.max(mx, KS[k] * cabs(pat(ARRAYS[k], ARRAYS[k].sbo, t, true)));
      var mc = 0;
      for (t = 0.05; t <= CAL_MAX; t += 0.05) mc = Math.max(mc, cabs(pat(ARRAYS[k], ARRAYS[k].csb, t, true)) / NC[k]);
      RIMS[k] = Math.max(1.1, mc * 1.08);
      SBO_DRAW[k] = (k === 'nr' ? 0.46 : 0.9) / mx;   // null reference: SBO lobes drawn inside the CSB lobes
    });
    var ce = ARRAYS.ce;
    KL = cabs(pat(ce, ce.csb, CP_NOM, true)) / cabs(pat(ce, ce.clr, CP_NOM, true));
    state.array = keep;
  })();
  ['nr', 'sbr'].forEach(function (k) { FF_REF[k] = ffRefFor(k); });
  FF_REF.ceLM = ffRefFor('ce', 'LM'); FF_REF.ceLU = ffRefFor('ce', 'LU');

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
  var LINE = 4;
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

  var pat2 = setup('patternCanvas'), vec = setup('vectorCanvas'), cdi = setup('cdiCanvas'), scp = setup('scopeCanvas');

  // ---- Radiation pattern (elevation) -------------------------------------
  var patGeom = null;
  // Capture effect: the angle where the course and clearance carriers are received equally, as radiated now
  function capturePoint() {
    if (!tx.crs.on || !tx.clr.on) return null;
    var prev = compute(0.05).w;
    for (var t = 0.06; t <= 3.0001; t += 0.01) {
      var w = compute(t).w;
      if ((prev - 0.5) * (w - 0.5) <= 0 && prev !== w) return t - 0.01 + 0.01 * (0.5 - prev) / (w - prev);
      prev = w;
    }
    return null;
  }
  function drawPattern() {
    var ctx = pat2.ctx, W = pat2.w, H = pat2.h; clear(pat2);
    var mx = 48, ox = 64, oy = H - 34, R = Math.min(W - ox - 44, oy - 40);   // polar origin just right of the mast
    patGeom = { ox: ox, oy: oy };
    function pt(theta, r) { var a = theta * EXAG * D2R; return [ox + r * Math.cos(a), oy - r * Math.sin(a)]; }
    var rim = RIMS[state.array];
    function rad(amp) { return R * Math.min(amp, rim * 1.04) / rim; }

    // ground plane
    ctx.fillStyle = '#eef1e6'; ctx.fillRect(0, oy, W, H - oy);
    ctx.strokeStyle = '#9aa38a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(W, oy); ctx.stroke();
    text(ctx, 'Ground plane', W - 12, oy + 20, { align: 'right', size: 11, color: COLORS.muted });
    var g = hasPath() ? geometry() : null, cpa = isCE() && !state.ffcfg ? capturePoint() : null;
    // elevation grid (degree numbers hidden where a path or CP label sits)
    var lblGap = 0.45 * 12 / EXAG;   // keep degree numbers clear of the path and CP labels
    for (var d = 0; d <= PAT_MAX + 1e-9; d += 0.5) {
      var major = Math.abs(d - Math.round(d)) < 1e-9;
      var p = pt(d, R + 8);
      ctx.strokeStyle = major ? '#dde3ea' : '#eef1f5'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke();
      if (major && d > 0 && d * EXAG >= 9 && !(g && Math.abs(d - g.pa) < lblGap) && !(cpa !== null && Math.abs(d - cpa) < lblGap)) { var q = pt(d, R + 22); text(ctx, d.toFixed(0) + '°', q[0], q[1], { align: 'center', base: 'middle', size: 11, color: COLORS.muted }); }
    }
    // field strength rings (linear, CSB on path = 1)
    [0.5, 1.0, 1.5].filter(function (v) { return v <= rim; }).forEach(function (v) {
      ctx.strokeStyle = v === 1 ? '#c3cad4' : '#dde3ea'; ctx.lineWidth = 1; ctx.setLineDash(v === 1 ? [] : [3, 3]);
      ctx.beginPath(); ctx.arc(ox, oy, rad(v), -PAT_MAX * EXAG * D2R, 0); ctx.stroke(); ctx.setLineDash([]);
    });
    text(ctx, 'Above path (90)', W - 12, 22, { size: 14, bold: true, align: 'right' });
    text(ctx, 'Below path (150)', W - 12, oy - 58, { size: 14, bold: true, align: 'right' });

    function lobe(fn, color, fill) {
      ctx.beginPath(); ctx.moveTo(ox, oy);
      for (var t = 0; t <= PAT_MAX + 1e-9; t += 0.02) { var c = pt(t, rad(fn(t))); ctx.lineTo(c[0], c[1]); }
      ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke();
    }
    var arr = effArr(), nc = NC[state.array];
    var c = E(tx.crs), Ac = Math.sqrt(c.csbPwr / 100);
    if (isCE() && tx.clr.on && !state.ffcfg) {
      var Al = Math.sqrt(tx.clr.csbPwr / 100);
      lobe(function (t) { return Al * KL * cabs(pat(arr, arr.clr, t)) / nc; }, COLORS.clrCsb, 'rgba(227,23,31,0.05)');
    }
    if (tx.crs.on) lobe(function (t) { return Ac * cabs(pat(arr, arr.csb, t)) / nc; }, COLORS.csb, 'rgba(26,153,64,0.07)');
    if (sboOn(tx.crs)) {
      var sg = SBO_DRAW[state.array] * KS[state.array] * Math.sqrt(sboEff(c) / 100);
      lobe(function (t) { return sg * cabs(pat(arr, arr.sbo, t)); }, COLORS.sbo, 'rgba(26,82,173,0.07)');
    }

    // path angle, 75 uA points and structure below path, from the signal as radiated now
    if (g) {
      // shaded wedges: path sector (light) and path envelope (darker)
      function wedge(a, b, fill) {
        if (a === null || b === null) return;
        ctx.beginPath(); ctx.moveTo(ox, oy);
        for (var t = a; t <= b + 1e-9; t += 0.02) { var q = pt(t, R + 4); ctx.lineTo(q[0], q[1]); }
        ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      }
      wedge(g.slo, g.shi, 'rgba(124,58,237,0.06)');
      wedge(g.lo, g.hi, 'rgba(0,122,129,0.10)');
      ctx.strokeStyle = COLORS.eoc;
      ctx.setLineDash([2, 4]); ctx.lineWidth = 1.4;
      [g.lo, g.hi].forEach(function (e) { if (e === null) return; var p = pt(e, R + 4); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
      // path sector (150 uA to 150 uA) lines
      ctx.strokeStyle = COLORS.sector; ctx.setLineDash([14, 3, 3, 3]); ctx.lineWidth = 1.4;
      [g.slo, g.shi].forEach(function (e) { if (e === null) return; var p = pt(e, R + 4); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(p[0], p[1]); ctx.stroke(); });
      ctx.strokeStyle = COLORS.eoc;
      ctx.setLineDash([8, 5]); ctx.lineWidth = 1.8;
      var pp = pt(g.pa, R + 6); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(pp[0], pp[1]); ctx.stroke();
      ctx.setLineDash([]);
      // label beyond the degree numbers, on the side of the path line away from the aircraft
      var pl = pt(g.pa, R + 30), below = state.angle >= g.pa - 0.01;
      text(ctx, 'Path ' + g.pa.toFixed(2) + '°', Math.min(pl[0], W - 66), pl[1] + (below ? 26 : -24), { size: 11, bold: true, base: 'middle', color: COLORS.eoc });
    }

    // capture point (capture effect)
    if (cpa !== null) {
      ctx.setLineDash([10, 4, 2, 4]); ctx.strokeStyle = COLORS.cp; ctx.lineWidth = 1.8;
      var cpp = pt(cpa, R + 6); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(cpp[0], cpp[1]); ctx.stroke(); ctx.setLineDash([]);
      var low = cpa * EXAG < 14;   // larger scales: the line runs low, so label it inside the plot, clear of 'Below path'
      var cl = low ? pt(cpa, R - 150) : pt(cpa, R + 30); if (low) cl[1] += 13;
      text(ctx, 'CP ' + cpa.toFixed(2) + '°', Math.min(cl[0], W - 56), cl[1], { size: 11, bold: true, base: 'middle', color: COLORS.cp });
    }

    // observation point
    var tip = pt(state.angle, R + 2);
    ctx.strokeStyle = COLORS.obs; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(tip[0], tip[1]); ctx.stroke();
    // the aircraft (flight check aircraft, faces left), nose on the line, tilted to the line's angle
    ctx.save(); ctx.translate(tip[0], tip[1]); ctx.rotate(Math.atan2(tip[1] - oy, tip[0] - ox));
    if (PLANE.complete && PLANE.naturalWidth) {
      var pw = 84, ph = pw * PLANE.naturalHeight / PLANE.naturalWidth;
      ctx.drawImage(PLANE, -4, -ph * 0.62, pw, ph);
    } else { ctx.fillStyle = COLORS.obs; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 2 * Math.PI); ctx.fill(); }
    ctx.restore();

    // far field phasing point (PIR on the ground)
    // drawn standing on the ground plane: a box (the PIR antenna) on a monopole
    var fx = W - 16;
    ctx.strokeStyle = '#1F3264'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, oy); ctx.lineTo(fx, oy - 22); ctx.stroke();
    ctx.fillStyle = '#1F3264'; ctx.fillRect(fx - 7, oy - 32, 14, 10);
    text(ctx, 'PIR', fx, oy - 37, { size: 10, bold: true, align: 'center', color: '#1F3264' });
    text(ctx, 'Far field phasing point', fx - 12, oy - 12, { size: 10, align: 'right', base: 'middle', color: '#1F3264' });

    // antenna mast (heights drawn to scale on their own axis)
    var hs = 2.2;
    ctx.strokeStyle = '#8a94a3'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx, oy); ctx.lineTo(mx, oy - 3.4 * H1 * hs); ctx.stroke();
    arr.ants.forEach(function (an, i) {
      var dummy = arr.dummy === an.id;
      var hft = an.hr * H1 + dhEff(an.id) / 12, y = oy - hft * hs;
      // antenna drawn as a chevron opening toward the runway
      ctx.strokeStyle = dummy ? '#c3cad4' : COLORS.ant; ctx.lineWidth = 3.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(mx + 8.5, y - 4); ctx.lineTo(mx + 3, y); ctx.lineTo(mx + 8.5, y + 4); ctx.stroke();
      if (dummy) text(ctx, 'dummy load', mx + 13, y, { size: 10, base: 'middle', color: COLORS.muted });
      text(ctx, hft.toFixed(1) + ' ft', mx - 6, y, { size: 10, align: 'right', base: 'middle', color: COLORS.muted });
    });
    text(ctx, 'Mast', mx, oy + 16, { align: 'center', size: 11, color: COLORS.muted });
  }

  function nearestAz(theta) {
    var best = AZ[0];
    AZ.forEach(function (a) { if (Math.abs(a - theta) < Math.abs(best - theta)) best = a; });
    return best;
  }
  function pointerAngle(ev) {
    var rect = pat2.c.getBoundingClientRect();
    var x = (ev.clientX - rect.left) * pat2.w / rect.width, y = (ev.clientY - rect.top) * pat2.h / rect.height;
    var ang = Math.atan2(patGeom.oy - y, x - patGeom.ox) / D2R / EXAG;
    return Math.max(OBS_MIN, Math.min(OBS_MAX, ang));
  }
  var dragging = false;
  pat2.c.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    dragging = true; pat2.c.classList.add('dragging');
    try { pat2.c.setPointerCapture(e.pointerId); } catch (_) {}
    setAngle(nearestAz(pointerAngle(e)));
  });
  pat2.c.addEventListener('pointermove', function (e) { if (dragging) setAngle(nearestAz(pointerAngle(e))); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    pat2.c.addEventListener(n, function () { dragging = false; pat2.c.classList.remove('dragging'); });
  });

  // ---- Phasors -------------------------------------------------------------
  function drawVectors(r) {
    var ctx = vec.ctx, W = vec.w, H = vec.h; clear(vec);
    var G = 193, CG = 0.45 * G * 0.5, baseY = 150, gap = 78;   // G sized so the longest arrows (RF 150%, SDM 100%, SBO 200%) stay below the titles   // sidebands are 40% each on the GS: carrier drawn smaller
    function baseline(x0, x1) { ctx.strokeStyle = COLORS.axis; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, baseY); ctx.lineTo(x1, baseY); ctx.stroke(); }
    function label(x, s1, s2) {
      text(ctx, s1, x, baseY + 18, { align: 'center', bold: true, size: 12 });
      if (s2) text(ctx, s2, x, baseY + 33, { align: 'center', size: 11, color: COLORS.muted });
    }
    var v = r.vt, clr = r.kind === 'clr';
    var cC = clr ? COLORS.clrCsb : COLORS.csb, cS = COLORS.sbo, cR = clr ? COLORS.clrRes : COLORS.res;
    var pre = r.kind === 'one' ? '' : (clr ? 'CLR ' : 'CRS ');
    var f = Math.pow(10, v.fieldDb * VEC_DB_SCALE / 20);
    var GS = G * 0.5;          // sideband scale (GS sidebands are twice the localizer's)
    var g1 = 165, x150 = g1 - gap, xc = g1, x90 = g1 + gap;
    baseline(g1 - gap - 50, g1 + gap + 50);
    ctx.font = '700 13px Arial, Helvetica, sans-serif';
    if (clr) text(ctx, 'CLR (150 Hz only)', g1, 22, { align: 'center', bold: true, size: 13, color: cC });
    else {
      var h1 = pre + 'CSB', h2 = pre + 'SBO';
      var wC = ctx.measureText(h1).width, wP = ctx.measureText(' + ').width, wS = ctx.measureText(h2).width, hx = g1 - (wC + wP + wS) / 2;
      text(ctx, h1, hx, 22, { bold: true, size: 13, color: cC });
      text(ctx, ' + ', hx + wC, 22, { bold: true, size: 13 });
      text(ctx, h2, hx + wC + wP, 22, { bold: true, size: 13, color: cS });
    }
    arrow(ctx, xc, baseY, xc, baseY - v.Ac * f * CG, cC);
    var showSbo = !clr && sboOn(r.vtTx);
    function sideband(x, csb, sboY, name) {
      var y1 = baseY - csb * f * GS;
      arrow(ctx, x, baseY, x, y1, cC);
      var len = sboY * f * GS;
      if (!clr && Math.abs(len) > 0.8) arrow(ctx, x + 7, y1, x + 7, y1 - len, cS);
      if (showSbo) text(ctx, name, x + 16, y1 - len / 2, { base: 'middle', size: 11, bold: true, color: cS });
    }
    sideband(x150, v.csb150, v.sbo150.y, 'SBO 150');
    sideband(x90, v.csb90, v.sbo90.y, 'SBO 90');
    function pct(x) { return v.Ac > 0 ? (x / v.Ac * 100).toFixed(1) + '%' : '—'; }
    label(x150, clr ? '150' : 'CSB 150', pct(v.csb150));
    label(xc, 'C', 'carrier');
    if (v.off) text(ctx, (clr ? 'Clearance' : 'Course') + ' transmitter off', g1, 85, { align: 'center', bold: true, size: 14, color: COLORS.muted });
    label(x90, clr ? '90' : 'CSB 90', pct(v.csb90));

    ctx.strokeStyle = '#e3e8ef'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(340, 36); ctx.lineTo(340, H - 20); ctx.stroke();

    var g2 = 480, rx150 = g2 - gap, rxc = g2, rx90 = g2 + gap;
    baseline(g2 - gap - 50, g2 + gap + 50);
    text(ctx, 'RESULTANT', g2, 22, { align: 'center', bold: true, size: 13, color: cR });
    arrow(ctx, rxc, baseY, rxc, baseY - v.Ac * f * CG, cR);
    var t150 = { x: rx150, y: baseY - r.rel150 * v.Ac * f * GS };
    var t90 = { x: rx90, y: baseY - r.rel90 * v.Ac * f * GS };
    arrow(ctx, rx150, baseY, t150.x, t150.y, cR);
    arrow(ctx, rx90, baseY, t90.x, t90.y, cR);
    label(rx150, '150', (r.mod150 * 100).toFixed(1) + '%');
    label(rxc, 'C', fmtDb(r.rfDb));
    label(rx90, '90', (r.mod90 * 100).toFixed(1) + '%');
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
    text(ctx, 'Carrier drawn at reduced scale', W - 10, baseY + 33, { align: 'right', size: 10, color: COLORS.muted });
  }

  // ---- Oscilloscope (at transmitter) -------------------------------------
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
  function setNote(n, h) { if (n.innerHTML !== h) n.innerHTML = h; }   // leave an unchanged note alone: it is a live region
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
    for (i = 0; i <= nx * 5; i++) { var tx0 = i * dx / 5; ctx.beginPath(); ctx.moveTo(tx0, H / 2 - 4); ctx.lineTo(tx0, H / 2 + 4); ctx.stroke(); }
    for (i = 0; i <= ny * 5; i++) { var ty = i * dy / 5; ctx.beginPath(); ctx.moveTo(W / 2 - 4, ty); ctx.lineTo(W / 2 + 4, ty); ctx.stroke(); }
    var D = Math.PI / 180, N = 720, CYC = 540;
    ctx.strokeStyle = '#46ff4a'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(70,255,74,.6)'; ctx.shadowBlur = 4;
    var note = el('scopeNote'), isClr = P() === tx.clr, s = E(P());
    if (scopeIn === 'sbo') {
      var on = !isClr && sboOn(tx.crs);
      var base = H - dy * 0.5, full = (H - dy * 1.5) / 1.81;
      ctx.beginPath();
      for (k = 0; k <= N; k++) {
        var th = k / N * CYC * D, v = on ? Math.abs(Math.sin(3 * th) - Math.sin(5 * th)) : 0;
        var x = k / N * W, y = base - v * full;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.stroke();
      setNote(note, isClr ? '<b>Clearance SBO:</b> none, the clearance radiates a carrier with 150 Hz only.' :
        on ? '<b>Course SBO:</b> sidebands only, 150 Hz at 180°.' : '<b>Course SBO:</b> no SBO radiated, flat trace.');
    } else {
      var mt = s.on ? (isClr ? 'm150' : s.modType) : 'rf';
      var k90 = (mt === 'normal' || mt === 'csb' || mt === 'm90') ? 1 : 0, k150 = (mt === 'normal' || mt === 'csb' || mt === 'm150') ? 1 : 0;
      var Ac = Math.sqrt(s.csbPwr / 100), ref = NOM_SDM / 200;
      var a90 = isClr ? 0 : Ac * k90 * (s.sdm / 100 + s.ddm) / 2 / ref;
      var a150 = isClr ? Ac * k150 * s.clrMod / 100 / ref : Ac * k150 * (s.sdm / 100 - s.ddm) / 2 / ref;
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
      else if (isClr) txt = '<b>Clearance:</b> 150 Hz only, no kiss.';
      else if (mt === 'rf') txt = '<b>RF Only:</b> no tones, flat trace.';
      else if (mt === 'm90' || mt === 'm150') txt = '<b>' + (mt === 'm90' ? '90' : '150') + ' Hz only:</b> one tone, no kiss.';
      else if (Math.abs(bal) < 0.0005) txt = '<b>Balanced:</b> the inner lobes just kiss.';
      else if (bal > 0) txt = '<b>Over-kissed:</b> too much 150 Hz.';
      else txt = '<b>Under-kissed:</b> too much 90 Hz.';
      setNote(note, txt);
    }
    ctx.shadowBlur = 0;
  }

  // ---- CDI ---------------------------------------------------------------
  // Generic VOR/LOC/GS head: compass card, course index, centered localizer needle,
  // horizontal glide slope needle on a vertical five-dot scale, and a GS flag window.
  function drawCDI(r) {
    var ctx = cdi.ctx, W = cdi.w, H = cdi.h; clear(cdi);
    var cx = W / 2, cy = H / 2, s = Math.min(W, H) / 220, i;
    ctx.save(); ctx.translate(cx - 110 * s, cy - 110 * s); ctx.scale(s, s);
    var c = 110;
    function rr(x, y, w, h, rad) { ctx.beginPath(); ctx.moveTo(x + rad, y); ctx.arcTo(x + w, y, x + w, y + h, rad); ctx.arcTo(x + w, y + h, x, y + h, rad); ctx.arcTo(x, y + h, x, y, rad); ctx.arcTo(x, y, x + w, y, rad); ctx.closePath(); }
    var g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#3a3f46'); g.addColorStop(1, '#1d2025');
    ctx.fillStyle = g; rr(2, 2, 216, 216, 18); ctx.fill();
    [[18, 18], [202, 18], [202, 202]].forEach(function (p) {
      ctx.fillStyle = '#0c0e11'; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = '#4a5058'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(p[0] - 3, p[1]); ctx.lineTo(p[0] + 3, p[1]); ctx.stroke();
    });
    ctx.fillStyle = '#5b6069'; ctx.beginPath(); ctx.arc(c, c, 99, 0, 2 * Math.PI); ctx.fill();
    ctx.fillStyle = '#0b0d10'; ctx.beginPath(); ctx.arc(c, c, 96, 0, 2 * Math.PI); ctx.fill();
    ctx.save(); ctx.translate(c, c);
    ctx.strokeStyle = '#f2f4f7'; ctx.lineCap = 'butt';
    for (i = 0; i < 360; i += 5) {
      var a = i * Math.PI / 180, long = i % 10 === 0, r0 = long ? 82 : 87;
      ctx.lineWidth = long ? 2 : 1.3;
      ctx.beginPath(); ctx.moveTo(Math.sin(a) * r0, -Math.cos(a) * r0); ctx.lineTo(Math.sin(a) * 94, -Math.cos(a) * 94); ctx.stroke();
    }
    var LBL = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
    ctx.fillStyle = '#f2f4f7'; ctx.font = '700 14px Arial, Helvetica, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (i = 0; i < 360; i += 30) { ctx.save(); ctx.rotate(i * Math.PI / 180); ctx.fillText(LBL[i] || String(i / 10), 0, -71); ctx.restore(); }
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(c, 49); ctx.lineTo(c - 6, 59); ctx.lineTo(c + 6, 59); ctx.closePath(); ctx.fill();
    ctx.fillRect(c - 1.5, 163, 3, 8);
    // deviation scales: localizer dots across, glide slope dots up and down
    for (i = -5; i <= 5; i++) {
      if (!i) continue;
      ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.arc(c + i * 10.5, c, 2, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(c, c + i * 10.5, 2.4, 0, 2 * Math.PI); ctx.fill();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(c, c, 4.5, 0, 2 * Math.PI); ctx.stroke();
    ctx.fillStyle = '#9fb0c4'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.fillText('GS', c + 30, c - 34);
    // GS flag window
    var flag = r.sdm < FLAG_SDM || r.rfDb < FLAG_DB;
    ctx.fillStyle = '#f2f4f7'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('GS', c + 34, c + 34); ctx.textAlign = 'center';
    ctx.save(); rr(c + 6, c + 28, 24, 12, 2); ctx.clip();
    ctx.fillStyle = flag ? '#d62728' : '#16191d'; ctx.fillRect(c + 6, c + 28, 24, 12);
    if (flag) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; for (i = -12; i < 30; i += 8) { ctx.beginPath(); ctx.moveTo(c + 6 + i, c + 40); ctx.lineTo(c + 6 + i + 12, c + 28); ctx.stroke(); } }
    ctx.restore();
    ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = 1; rr(c + 6, c + 28, 24, 12, 2); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.arc(c, c, 64, 0, 2 * Math.PI); ctx.clip();
    // localizer needle (centered, dimmed)
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c, c - 60); ctx.lineTo(c, c + 60); ctx.stroke();
    // glide slope needle: + (90 Hz, above path) moves down; stops on the 5th dot
    var defl = Math.max(-1, Math.min(1, r.ddm / FULL_DDM)), ny = c + defl * 52.5;
    ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(c - 60, ny + 1); ctx.lineTo(c + 60, ny + 1); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(c - 60, ny); ctx.lineTo(c + 60, ny); ctx.stroke();
    ctx.restore();
    var kg = ctx.createRadialGradient(20, 196, 2, 24, 196, 20); kg.addColorStop(0, '#4b5058'); kg.addColorStop(1, '#16191d');
    ctx.fillStyle = kg; ctx.beginPath(); ctx.arc(24, 196, 19, 0, 2 * Math.PI); ctx.fill();
    ctx.strokeStyle = '#5d636c'; ctx.lineWidth = 1;
    for (i = 0; i < 36; i++) { var ka = i * Math.PI / 18; ctx.beginPath(); ctx.moveTo(24 + Math.cos(ka) * 16, 196 + Math.sin(ka) * 16); ctx.lineTo(24 + Math.cos(ka) * 19, 196 + Math.sin(ka) * 19); ctx.stroke(); }
    ctx.save(); ctx.translate(24, 196); ctx.rotate(-0.6);
    ctx.fillStyle = '#e8ebef'; ctx.font = '700 9px Arial, Helvetica, sans-serif'; ctx.fillText('OBS', 0, 0);
    ctx.restore();
    ctx.restore();
  }

  // ---- Seven segment digits for the PIR LCD ------------------------------
  var SEG = { '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg', '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g' };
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
  var PIR_FCTN = [
    { id: 'ddm', lbl: 'DDM', name: 'DDM' },
    { id: 'sdm', lbl: 'SDM', name: 'SDM', unit: '%' },
    { id: 'm90', lbl: 'MOD', name: '90 Hz modulation depth', unit: '%' },
    { id: 'm150', lbl: 'MOD', name: '150 Hz modulation depth', unit: '%' },
    { id: 'lvl', lbl: 'LVL', name: 'RF level', unit: 'dB' }
  ];
  function pirField(str) {
    var dot = str.indexOf('.'), ds = str.replace('.', ''), pad = 4 - ds.length;
    if (pad < 0) { ds = ds.slice(0, 4); pad = 0; }
    var cells = [], i;
    for (i = 0; i < pad; i++) cells.push(' ');
    for (i = 0; i < ds.length; i++) cells.push(ds[i]);
    return { cells: cells, dp: dot < 0 ? -1 : pad + dot - 1 };
  }
  function pirReading(r, f) {
    var is90 = pirIs90(r.ddm);
    if (f.id === 'ddm') { var d = Math.min(9.999, Math.abs(r.ddm)).toFixed(3); return { sign: is90 ? '-' : '+', tone: is90 ? 90 : 150, cells: [d[0], d[2], d[3], d[4]], dp: 0, sr: (is90 ? '−' : '+') + d + ' DDM, ' + (is90 ? '90' : '150') + ' Hz predominates' }; }
    if (f.id === 'lvl') {
      if (!isFinite(r.rfDb)) return { sign: '', tone: 0, cells: ['-', '-', '-', '-'], dp: -1, sr: 'RF level, no signal' };
      var q = pirField(Math.min(99.9, Math.abs(r.rfDb)).toFixed(1));
      q.sign = r.rfDb < -0.05 ? '-' : (r.rfDb > 0.05 ? '+' : ''); q.tone = 0; q.sr = 'RF level ' + fmtDb(r.rfDb);
      return q;
    }
    var v = f.id === 'sdm' ? r.sdm : (f.id === 'm90' ? r.mod90 : r.mod150), pct = Math.max(0, v * 100);
    var z = pirField(pct >= 99.995 ? pct.toFixed(1) : pct.toFixed(2));
    z.sign = ''; z.tone = f.id === 'sdm' ? (is90 ? 90 : 150) : (f.id === 'm90' ? 90 : 150);
    z.sr = f.name + ' ' + pct.toFixed(2) + ' %' + (f.id === 'sdm' ? ', ' + z.tone + ' Hz predominates' : '');
    return z;
  }
  function pirSvg(rd, f) {
    var o = [], i;
    var L = ' stroke="' + PIR_INK + '" stroke-width="1.3"';
    function txt(x, y, s, size, anchor) {
      o.push('<text x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + (anchor || 'middle') + '" fill="' + PIR_INK + '">' + s + '</text>');
    }
    o.push('<rect x="1" y="1" width="478" height="106" rx="6" fill="#c7cdb9" stroke="#15171a" stroke-width="1.5"/>');
    o.push('<g font-family="Arial, Helvetica, sans-serif">');
    txt(43, 38, 'GS', 25); txt(43, 88, f.lbl, 25);
    o.push('<line x1="1" y1="52" x2="86" y2="52"' + L + '/>');
    txt(117, 17, 'MODE', 11);
    o.push('<rect x="86" y="24" width="62" height="62" fill="none"' + L + '/>');
    txt(117, 39, 'FREQ', 11);
    var tone = rd.tone === 90 ? '  90' : (rd.tone === 150 ? ' 150' : '    ');
    for (i = 0; i < 4; i++) o.push(segDigit(tone[i], 93 + i * 13, 51, 8, 22, 2.3, 0.1));
    txt(117, 101, 'FCTN', 11);
    o.push('<line x1="152" y1="1" x2="152" y2="107"' + L + '/>');
    if (f.unit) txt(472, 15, f.unit, 13, 'end');
    o.push('</g>');
    o.push('<line x1="162" y1="54" x2="182" y2="54" stroke="' + (rd.sign ? PIR_INK : PIR_GHOST) + '" stroke-width="6" stroke-linecap="round"/>');
    o.push('<line x1="172" y1="44" x2="172" y2="64" stroke="' + (rd.sign === '+' ? PIR_INK : PIR_GHOST) + '" stroke-width="6" stroke-linecap="round"/>');
    var chars = rd.cells.concat([' ']);
    for (i = 0; i < 5; i++) {
      var dx = 194 + i * 57;
      o.push(segDigit(chars[i], dx, 18, 34, 72, 6.5, 0.13));
      if (i < 4) o.push('<rect x="' + (dx + 41) + '" y="85" width="6" height="6" fill="' + (i === rd.dp ? PIR_INK : PIR_GHOST) + '"/>');
    }
    o.push('<rect x="' + (194 + 2 * 57 + 47) + '" y="42" width="5" height="5" fill="' + PIR_GHOST + '"/>');
    return o.join('');
  }

  // ---- Readouts ----------------------------------------------------------
  // ddm (internal sign, + = 90 Hz): high above the path (past twice the path angle, the larger pattern scales)
  // the tone shown is the one that actually predominates, so a reversed (false path) sense shows up
  function angleLabel(a, ddm) {
    var s = a.toFixed(2) + '°';
    if (Math.abs(a - PATH) < 1e-6) return s + ' (On path)';
    if (a > 2 * PATH && ddm !== undefined && ddm !== 0) s += ddm > 0 ? ' (Above, 90)' : ' (Above, 150)';
    else s += a < PATH ? ' (Below, 150)' : ' (Above, 90)';
    if (Math.abs(Math.abs(a - PATH) - HALF) < 1e-6) s += ' · 75 µA';
    return s;
  }
  var el = function (id) { return document.getElementById(id); };

  // ---- Monitor -----------------------------------------------------------
  function monValues() {
    var c = tx.crs, e = E(c), mt = e.on ? e.modType : 'rf';
    var k90 = (mt === 'normal' || mt === 'csb' || mt === 'm90') ? 1 : 0, k150 = (mt === 'normal' || mt === 'csb' || mt === 'm150') ? 1 : 0;
    var m90 = k90 * (e.sdm / 100 + e.ddm) / 2, m150 = k150 * (e.sdm / 100 - e.ddm) / 2;
    var bal = m150 - m90;                                   // PIR sign: + = 150 Hz
    var sb = e.on && (mt === 'normal') ? Math.sqrt(sboEff(e) / e.csbPwr) * Math.cos((e.sboPhase + (e.quad ? -90 : 0)) * D2R) : 0;
    var v = {
      aln: e.on ? bal : 0,
      sdm: (m90 + m150) * 100,
      rf: e.on ? 100 * Math.sqrt(e.csbPwr / 100) : 0,
      wid: e.on ? WIDTH_MON * sb + bal : 0
    };
    // The integral monitor samples the antennas, so it sees distribution unit and phaser changes (not heights).
    if (e.on && mt === 'normal' && !state.ffcfg && (duMoved() || state.ph.L || state.ph.M || state.ph.U)) {
      MONV = true;
      var pA = compute(PATH).ddm, wA = compute(PATH - HALF).ddm;
      var kd = state.du, kp = state.ph; state.du = { adj: kd.adj, csbLM: 0, sboMU: 0, sboLU: 0 }; state.ph = { L: 0, M: 0, U: 0 };
      var pN = compute(PATH).ddm, wN = compute(PATH - HALF).ddm;
      state.du = kd; state.ph = kp; MONV = false;
      v.aln -= pA - pN;
      v.wid -= (wA - wN) * WIDTH_MON / EDGE_DDM;
    }
    if (isCE()) {
      v.crt = !c.on ? 0 : !tx.clr.on ? Infinity : 100 * e.csbPwr / tx.clr.csbPwr;   // shown as a dash
      v.cmod = tx.clr.on ? tx.clr.clrMod : 0;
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
    var tb = el('monTable'), key = state.array + tipsOn;
    if (monBuilt !== key) {
      monBuilt = key;
      tb.innerHTML = MON.filter(function (m) { return !m.ce || isCE(); }).map(function (m) {
        var t = m.tol, f = function (x) { return x.toFixed(m.dp); };
        var lim = 'Alarm ' + f(t[0]) + ' / ' + f(t[4]) + ', prealarm ' + f(t[1]) + ' / ' + f(t[3]) + ', nominal ' + f(t[2]) + (m.unit ? ' ' + m.unit : '');
        return '<tr' + (tipsOn ? ' title="' + m.name.replace('*', '') + ': ' + lim + '"' : '') + '><th>' + m.name + '</th><td id="mv-' + m.id + '"></td><td><span class="mst" id="ms-' + m.id + '"></span></td></tr>';
      }).join('');
    }
    var v = monValues();
    MON.forEach(function (m) {
      if (m.ce && !isCE()) return;
      var x = v[m.id], st = monStatus(m, +x.toFixed(m.dp));
      el('mv-' + m.id).textContent = !isFinite(x) ? '—' : (m.sign && x > 0.0005 ? '+' : '') + (Math.abs(x) < 0.0005 && m.sign ? 0 : x).toFixed(m.dp);
      var s2 = el('ms-' + m.id); s2.className = 'mst ' + st[0]; s2.textContent = st[1];
    });
  }

  function fmtDb(d) { return isFinite(d) ? (d >= 0 ? '+' : '') + d.toFixed(1) + ' dB' : 'no signal'; }
  function txName() { return isCE() && state.edit === 'clr' ? 'Clearance' : 'Course'; }

  function sw(cls) { return '<i class="sw ' + cls + '"></i>'; }
  var legendKey = '';
  function drawLegends(r) {
    var key = state.array + r.kind + EXAG;
    if (key === legendKey) return; legendKey = key;
    var pl = '<span tabindex="0" data-tip="csb">' + sw('csb') + (isCE() ? 'CRS CSB' : 'CSB') + '</span><span tabindex="0" data-tip="sbo">' + sw('sbo') + (isCE() ? 'CRS SBO' : 'SBO') + '</span>';
    if (isCE()) pl += '<span tabindex="0" data-tip="clrcsb">' + sw('clrcsb') + 'CLR</span>';
    pl += '<span tabindex="0" data-tip="obs">' + sw('obs') + 'Observation point</span>' +
      '<span tabindex="0" data-tip="pathangle">' + sw('eoc') + 'Path angle</span>' +
      '<span tabindex="0" data-tip="envelope">' + sw('env') + 'Path envelope (75 µA)</span>' +
      '<span tabindex="0" data-tip="sector">' + sw('sector') + 'Path sector (150 µA)</span>';
    if (isCE()) pl += '<span tabindex="0" data-tip="cp">' + sw('cp') + 'CP, capture point</span>';
    pl += '<span class="muted">Drag the observation point, or use ▲ ▼ or the ↑ ↓ keys. Click the angle box to return to the path. Angles exaggerated ×' + EXAG + '; rings show field strength (CSB on path = 1); SBO drawn to a larger scale.</span>';
    el('patLegend').innerHTML = pl;
    var clr = r.kind === 'clr', pre = r.kind === 'one' ? '' : (clr ? 'CLR ' : 'CRS ');
    el('vecLegend').innerHTML =
      '<span tabindex="0" data-tip="' + (clr ? 'clrcsb' : 'csb') + '">' + sw(clr ? 'clrcsb' : 'csb') + (clr ? 'CLR' : pre + 'CSB') + '</span>' +
      (clr ? '' : '<span tabindex="0" data-tip="sbo">' + sw('sbo') + pre + 'SBO</span>') +
      '<span tabindex="0" data-tip="resultant">' + sw(clr ? 'clrres' : 'res') + 'Resultant</span>' +
      '<span class="muted">Up = in phase with the carrier. Only the in-phase (vertical) part of a sideband becomes detected modulation.' +
      (isCE() ? ' Course phasors are shown where the course carrier is stronger, clearance phasors where the clearance is.' : '') + '</span>';
  }

  function ffStatus(ff) {
    var n = el('ffNote'), key = ffKey(), ref = key && FF_REF[key], q = tx.crs.on && tx.crs.quad && tx.crs.modType === 'normal';
    function f(v) { return Math.abs(v).toFixed(3) + (Math.abs(v) < 0.0005 ? '' : (v > 0 ? '/90' : '/150')); }
    el('ffRef').innerHTML = ref ? (isCE() ? (state.ffcfg === 'LM' ? 'Lower to middle pair<br>' : 'Lower to upper pair<br>') : '') +
      'Reference <b>' + f(ref.ref) + '</b> &nbsp;limits ' + f(ref.lo) + ' to ' + f(ref.hi) : 'Choose a phasing pair to see its reference.';
    el('ffRef').hidden = !ref;   // capture effect, no pair chosen: the note below says what to do
    el('ffCfgRow').hidden = !isCE();
    el('ffCfg').value = state.ffcfg || '';
    var st = '', cls = '';
    // one line each, so the tile never changes size while adjusting
    if (isCE() && !state.ffcfg) { st = 'Phased one pair at a time: choose a pair.'; cls = 'idle'; }
    else if (!q) { st = 'Check <b>Quadrature</b> to phase.'; cls = 'idle'; }
    else if (ff.ddm >= ref.lo - 0.0005 && ff.ddm <= ref.hi + 0.0005) { st = 'Within the facility phasing reference.'; cls = 'ok'; }
    else if (isCE()) { st = 'Outside limits: adjust the ' + (state.ffcfg === 'LM' ? 'lower' : 'upper') + ' phaser.'; cls = 'bad'; }
    else { st = 'Outside limits: CSB/SBO phasing is off.'; cls = 'bad'; }
    n.innerHTML = st; n.className = 'ffnote ' + cls;
  }
  function setAntView(v) { state.antView = v; render(); }
  function render() {
    var r = compute(state.angle);
    el('angText').textContent = angleLabel(state.angle, r.ddm);
    el('angDown').disabled = state.angle <= OBS_MIN + 1e-9;
    el('angUp').disabled = state.angle >= OBS_MAX - 1e-9;
    var ff = ffCompute(), pf = PIR_FCTN[state.fctn], prd = pirReading(ff, pf);
    ffStatus(ff);
    el('ddmVal').textContent = prd.sr;
    el('pirSvg').innerHTML = pirSvg(prd, pf);
    el('pirLcd').setAttribute('aria-label', 'PIR display at the far field phasing point, GS mode, ' + pf.name + ' function');
    var p = P(), isClr = p === tx.clr;
    el('hmiBadge').hidden = !anyHMI();
    quadBox.checked = p.quad; quadRow.classList.toggle('on', p.quad); quadRow.hidden = isClr;
    el('modSel').value = p.modType; modRow.classList.toggle('on', p.modType !== 'normal'); modRow.hidden = isClr;
    el('txOnBtn').classList.toggle('on', p.on); el('txOnBtn').setAttribute('aria-checked', p.on ? 'true' : 'false');
    el('txOnTxt').textContent = p.on ? 'ON' : 'OFF'; txOnRow.classList.toggle('on', !p.on);
    el('txOnLbl').textContent = isCE() ? (isClr ? 'CLR Transmitter' : 'CRS Transmitter') : 'Transmitter';
    el('txSwitch').hidden = !isCE();
    ['crs', 'clr'].forEach(function (k) { var b = el('tx-' + k); b.setAttribute('aria-pressed', String(state.edit === k)); b.classList.toggle('on', state.edit === k); });
    el('optCsb').textContent = txName() + (isClr ? ' (CSB port)' : ' CSB'); el('optSbo').textContent = txName() + ' SBO';
    var rfTip = el('val-csbPwr').closest('.ctl').querySelector('[data-tip]');
    rfTip.setAttribute('data-tip', isClr ? 'c_clrPwr' : 'c_csbPwr');
    var ua = r.ddm * FULL_SCALE_UA / FULL_DDM;
    // shown past full scale (the needle pegs at 150 µA) so the 190 µA SBP point can be found with the observation point
    el('uaVal').textContent = Math.abs(ua).toFixed(0) + ' µA' + (Math.abs(ua) >= 0.5 ? (ua > 0 ? ' D' : ' U') : '');
    drawMonitor();
    var g = hasPath() ? geometry() : null;
    el('paVal').textContent = g ? g.pa.toFixed(2) + '°' : 'n/a';
    el('caComm').textContent = PATH.toFixed(2) + '°';
    el('cwVal').textContent = g && g.width ? g.width.toFixed(2) + '°' : 'n/a';
    el('secVal').textContent = g && g.sector ? g.sector.toFixed(2) + '°' : 'n/a';
    el('symVal').textContent = g && g.width ? ((g.hi - g.pa) / g.width * 100).toFixed(0) + '%' : 'n/a';
    el('sbpVal').textContent = g && g.sbp !== null ? g.sbp.toFixed(2) + '° (' + (g.sbp / g.pa * 100).toFixed(0) + '%)' : 'n/a';
    // Reset all: active when any transmitter setting or antenna height differs from nominal
    var nom = makeTx(), moved = state.ffcfg || duMoved() || state.dh.L || state.dh.M || state.dh.U || state.ph.L || state.ph.M || state.ph.U || ['crs', 'clr'].some(function (k) {
      return Object.keys(nom).some(function (f) { return typeof nom[f] === 'number' ? Math.abs(tx[k][f] - nom[f]) > 1e-9 : tx[k][f] !== nom[f]; });
    });
    var rb = el('resetAllBtn'); rb.disabled = !moved; rb.classList.toggle('active', !!moved);
    el('cdiNote').textContent = r.rfDb < FLAG_DB ? 'GS flag: signal too weak (a carrier null).' : r.sdm < FLAG_SDM ? 'GS flag: SDM too low for a usable signal.' : '';
    CONTROLS.forEach(function (c) {
      var row = el('val-' + c.key).closest('.ctl');
      row.hidden = c.who === 'crs' ? isClr : c.who === 'clr' ? !isClr : false;
      var v = el('val-' + c.key), mv = Math.abs(p[c.key] - c.nominal) > 1e-9;
      v.textContent = c.fmt(c.key === 'sboPwr' ? Math.round(sboEff(p) * 10) / 10 : p[c.key]);
      v.classList.toggle('off', mv);
      el('rst-' + c.key).disabled = !mv;
    });
    var ids = ARR().ants.map(function (an) { return an.id; });
    HCTL.forEach(function (h) {
      var row = el('val-h' + h.id).closest('.ctl'), v = el('val-h' + h.id), mv = state.dh[h.id] !== 0;
      row.hidden = ids.indexOf(h.id) < 0 || state.antView !== 'h';
      v.textContent = fmtIn(state.dh[h.id]); v.classList.toggle('off', mv); el('rst-h' + h.id).disabled = !mv;
    });
    if (state.array === 'nr') state.antView = 'h';
    el('antSw').hidden = state.array === 'nr';
    ['h', 'p', 'd'].forEach(function (k) { var b = el('antv-' + k), on = state.antView === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    PCTL.forEach(function (h) {
      var row = el('val-p' + h.id).closest('.ctl'), v = el('val-p' + h.id), mv = state.ph[h.id] !== 0;
      var ap = ARR().phasers || [];
      row.hidden = state.antView !== 'p' || ap.indexOf(h.id) < 0;
      v.textContent = (state.ph[h.id] > 0 ? '+' : '') + state.ph[h.id] + '°'; v.classList.toggle('off', mv); el('rst-p' + h.id).disabled = !mv;
    });
    var dl = DUCTL[state.array] || [], dv = state.antView === 'd';
    ['csbLM', 'sboMU', 'sboLU'].forEach(function (k) {
      var c = dl.filter(function (x) { return x.k === k; })[0], row = el('val-d' + k).closest('.ctl');
      row.hidden = !dv || !c;
      if (!c) return;
      var mv = Math.abs(state.du[k]) > 1e-9, ratio = Math.pow(10, (c.nom + state.du[k]) / 10) * (c.nom ? 4 / Math.pow(10, c.nom / 10) : 1);
      el('val-d' + k).textContent = (10 * Math.log10(ratio)).toFixed(1) + ' dB (' + ratio.toFixed(2) + ':1)';
      el('val-d' + k).classList.toggle('off', mv);
      row.querySelectorAll('button').forEach(function (b, i) { b.disabled = !state.du.adj || (i === 2 && !mv); });
    });
    drawPattern();
    drawLegends(r);
    drawVectors(r);
    drawCDI(r);
    drawScope();
  }

  // ---- Controls with hold-to-repeat --------------------------------------
  function round(v, step) { var p = Math.max(0, -Math.floor(Math.log10(step))) + 1; return +v.toFixed(p); }
  function bump(c, dir, mult) {
    if (c.key === 'sboPwr') {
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
    btn.addEventListener('click', function (e) { if (e.detail === 0) action(e.shiftKey ? 10 : 1); });
  }
  function ctlRow(key, name, tip) {
    var row = document.createElement('div'); row.className = 'ctl';
    row.innerHTML =
      '<span class="name"><span data-tip="' + tip + '">' + name + '</span></span>' +
      '<output class="val" id="val-' + key + '" aria-live="polite"></output>' +
      '<div class="btns">' +
      '<button type="button" aria-label="Decrease ' + name + '">▼</button>' +
      '<button type="button" aria-label="Increase ' + name + '">▲</button>' +
      '<button type="button" class="rst" id="rst-' + key + '" aria-label="Reset ' + name + ' to nominal" title="Reset ' + name + ' to nominal">↺</button>' +
      '</div>';
    return row;
  }

  var host = el('controls');
  var txOnRow = document.createElement('div'); txOnRow.className = 'sel txon';
  txOnRow.innerHTML = '<span class="txlbl"><span data-tip="txon" id="txOnLbl">Transmitter</span></span>' +
    '<button type="button" role="switch" aria-checked="true" aria-labelledby="txOnLbl" id="txOnBtn" class="txtoggle on">' +
    '<span class="knob" aria-hidden="true"></span><span class="txt" id="txOnTxt">ON</span></button>';
  host.appendChild(txOnRow);
  el('txOnBtn').addEventListener('click', function () { P().on = !P().on; render(); });
  CONTROLS.forEach(function (c) {
    var row = ctlRow(c.key, c.name, c.tip), d = c.dir || 1;
    host.appendChild(row);
    var b = row.querySelectorAll('button');
    holdButton(b[0], function (m) { bump(c, -d, m); });
    holdButton(b[1], function (m) { bump(c, d, m); });
    b[2].addEventListener('click', function () { P()[c.key] = c.nominal; render(); });
  });
  var quadRow = document.createElement('div'); quadRow.className = 'quad';
  quadRow.innerHTML = '<input type="checkbox" id="quadChk"><label for="quadChk"><span data-tip="quad">Quadrature</span> (SBO −90°)</label>';
  host.appendChild(quadRow);
  var quadBox = el('quadChk');
  quadBox.addEventListener('change', function () { P().quad = quadBox.checked; render(); });
  var modRow = document.createElement('div'); modRow.className = 'sel inline';
  modRow.innerHTML = '<label for="modSel"><span data-tip="modtype">Modulation Type</span></label>' +
    '<div class="selrow"><select id="modSel"><option value="normal">Normal</option><option value="m90">90 Hz</option>' +
    '<option value="m150">150 Hz</option><option value="csb">CSB Only</option><option value="rf">RF Only</option></select></div>';
  host.appendChild(modRow);
  el('modSel').addEventListener('change', function (e) { P().modType = e.target.value; render(); });
  // Antenna heights (shared by both transmitters)
  var antHost = el('antControls');
  var hHead = document.createElement('div'); hHead.className = 'txsw antsw'; hHead.id = 'antSw';
  hHead.setAttribute('role', 'group'); hHead.setAttribute('aria-label', 'Antenna adjustments'); hHead.hidden = true;
  hHead.innerHTML = '<button type="button" id="antv-h" aria-pressed="true">Heights</button><button type="button" id="antv-p" aria-pressed="false">Phasers</button>' +
    '<button type="button" id="antv-d" aria-pressed="false" data-tip="du">Distribution</button>';
  antHost.appendChild(hHead);
  ['h', 'p', 'd'].forEach(function (k) { el('antv-' + k).addEventListener('click', function () { setAntView(k); }); });
  [{ k: 'csbLM', name: 'CSB L:M' }, { k: 'sboMU', name: 'SBO M:U' }, { k: 'sboLU', name: 'SBO L:U' }].forEach(function (c) {
    var row = ctlRow('d' + c.k, c.name, 'du_' + c.k);
    antHost.appendChild(row);
    var b = row.querySelectorAll('button');
    function step(dir, m) { state.du[c.k] = Math.max(-DU_MAX, Math.min(DU_MAX, Math.round((state.du[c.k] + dir * 0.1 * m) * 10) / 10)); render(); }
    holdButton(b[0], function (m) { step(-1, m); });
    holdButton(b[1], function (m) { step(1, m); });
    b[2].addEventListener('click', function () { state.du[c.k] = 0; render(); });
  });
  HCTL.forEach(function (h) {
    var row = ctlRow('h' + h.id, h.name, h.tip);
    antHost.appendChild(row);
    var b = row.querySelectorAll('button');
    function step(dir, m) { state.dh[h.id] = Math.max(-H_MAX_IN, Math.min(H_MAX_IN, state.dh[h.id] + dir * m)); render(); }
    holdButton(b[0], function (m) { step(-1, m); });
    holdButton(b[1], function (m) { step(1, m); });
    b[2].addEventListener('click', function () { state.dh[h.id] = 0; render(); });
  });
  PCTL.forEach(function (h) {
    var row = ctlRow('p' + h.id, h.name, h.tip);
    antHost.appendChild(row);
    var b = row.querySelectorAll('button');
    function step(dir, m) { state.ph[h.id] = Math.max(-PH_MAX, Math.min(PH_MAX, state.ph[h.id] + dir * m)); render(); }
    holdButton(b[0], function (m) { step(-1, m); });
    holdButton(b[1], function (m) { step(1, m); });
    b[2].addEventListener('click', function () { state.ph[h.id] = 0; render(); });
  });
  if (host.lastElementChild) host.lastElementChild.classList.add('nobot');
  if (antHost.lastElementChild) antHost.lastElementChild.classList.add('nobot');
  el('resetAllBtn').addEventListener('click', function () { resetAll(); });
  // Desktop layout: the Antenna adjustments tile ends level with the Radiation Pattern tile.
  (function () {
    var cp = document.querySelector('.panel.controls'), ap = document.querySelector('.panel.antadj'), pp = document.querySelector('.panel.pattern');
    if (!cp || !pp || !ap) return;
    function sync() {
      cp.style.minHeight = '';
      if (Math.abs(cp.getBoundingClientRect().top - pp.getBoundingClientRect().top) < 2) {
        var gap = ap.getBoundingClientRect().top - cp.getBoundingClientRect().bottom;
        var h = pp.offsetHeight - ap.offsetHeight - gap;
        if (h > cp.offsetHeight) cp.style.minHeight = h + 'px';
      }
    }
    if (window.ResizeObserver) { var ro = new ResizeObserver(sync); ro.observe(pp); ro.observe(ap); }
    window.addEventListener('resize', sync);
    sync();
  })();
  ['crs', 'clr'].forEach(function (k) { el('tx-' + k).addEventListener('click', function () { state.edit = k; render(); }); });

  el('scopeSel').addEventListener('change', function (e) { scopeIn = e.target.value; render(); });
  el('angCenter').addEventListener('click', function () { setAngle(PATH); });

  function setAngle(a) { if (a !== state.angle) { state.angle = a; render(); } }
  // Pattern scale (6, 9 or 12 deg): a view setting, kept through Reset all
  function setScale(s) {
    var sc = SCALES[s]; if (!sc) return;
    patScale = s; PAT_MAX = sc.max; EXAG = sc.exag;
    OBS_MAX = Math.round((PAT_MAX - 13.2 / EXAG) / OBS_STEP) * OBS_STEP;
    buildAz();
    if (state.angle > OBS_MAX) state.angle = nearestAz(OBS_MAX);
    Object.keys(SCALES).forEach(function (k) { var b = el('scale-' + k), on = +k === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    render();
  }
  Object.keys(SCALES).forEach(function (k) { el('scale-' + k).addEventListener('click', function () { setScale(+k); }); });
  function stepAngle(dir) {
    var i = AZ.indexOf(state.angle);
    if (i < 0) i = AZ.indexOf(nearestAz(state.angle));
    setAngle(AZ[Math.max(0, Math.min(AZ.length - 1, i + dir))]);
  }
  function nextFctn() { state.fctn = (state.fctn + 1) % PIR_FCTN.length; render(); }
  el('pirFctn').addEventListener('click', nextFctn);
  el('pirLcd').addEventListener('click', nextFctn);
  holdButton(el('angDown'), function () { stepAngle(-1); });
  holdButton(el('angUp'), function () { stepAngle(1); });
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target && e.target.tagName; if (t === 'SELECT' || t === 'INPUT') return;
    if (e.target.classList && e.target.classList.contains('lesson-body')) return; // the arrows scroll the lesson text while it has the focus
    if (e.key === 'ArrowDown') { stepAngle(-1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { stepAngle(1); e.preventDefault(); }
  });

  // ---- Tooltips (hover, keyboard focus, or tap) --------------------------
  var tipEl = el('tip'), tipOwner = null;
  var TIP_ALWAYS = { hmi: true };
  var tipsOn = true;
  try { tipsOn = localStorage.getItem('gssim.tips') !== 'off'; } catch (_) {}
  function applyTips() {
    document.body.classList.toggle('notips', !tipsOn);
    var b = el('tipBtn'); b.textContent = 'Tooltips: ' + (tipsOn ? 'On' : 'Off'); b.setAttribute('aria-pressed', String(tipsOn));
  }
  el('tipBtn').addEventListener('click', function () {
    tipsOn = !tipsOn; hideTip(); applyTips(); render();
    try { localStorage.setItem('gssim.tips', tipsOn ? 'on' : 'off'); } catch (_) {}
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

  document.querySelectorAll('input[name="array"]').forEach(function (rb) {
    rb.addEventListener('change', function () { state.array = rb.value; if (!isCE()) state.edit = 'crs'; render(); });
  });

  el('ffCfg').addEventListener('change', function (e) { state.ffcfg = e.target.value || false; render(); });
  render();
  function resetAll() {
    tx.crs = makeTx(); tx.clr = makeTx(); state.angle = PATH; state.edit = 'crs'; state.fctn = 0; state.dh = { L: 0, M: 0, U: 0 }; state.ph = { L: 0, M: 0, U: 0 }; state.ffcfg = false;
    state.du = { adj: state.du.adj, csbLM: 0, sboMU: 0, sboLU: 0 };
    window.GlideSlopeSim.tx = tx; render();
  }
  // ---- Troubleshoot: random hidden faults ---------------------------------
  (function () {
    var hb = el('lessonBtn'); if (!hb) return;
    var tb = document.createElement('button'); tb.type = 'button'; tb.className = 'lessonbtn'; tb.id = 'troubleBtn';
    tb.setAttribute('aria-expanded', 'false'); tb.setAttribute('data-tip', 'trouble'); tb.setAttribute('tabindex', '0'); tb.textContent = 'Troubleshoot';
    hb.parentNode.insertBefore(tb, hb.nextSibling);
    var pnl = document.createElement('aside'); pnl.className = 'lesson trouble'; pnl.id = 'troublePanel'; pnl.hidden = true; pnl.tabIndex = -1;
    pnl.setAttribute('aria-label', 'Troubleshoot');
    pnl.innerHTML = '<div class="lesson-head"><strong class="tr-title">Troubleshoot</strong>' +
      '<button type="button" class="lesson-x" id="trClose" aria-label="End troubleshooting">✕</button></div>' +
      '<div class="lesson-body" id="trBody" tabindex="0" role="group" aria-label="Troubleshooting text" aria-live="polite"></div>' +
      '<div class="lesson-foot"><button type="button" id="trCheck">Check my fix</button>' +
      '<button type="button" id="trReveal">Reveal</button><button type="button" id="trNew">New fault</button></div>';
    document.body.appendChild(pnl);
    var body = el('trBody'), count = 0, done = false;
    function rnd(a, b) { return a + Math.random() * (b - a); }
    function sgn() { return Math.random() < 0.5 ? -1 : 1; }
    function tone(v) { return v > 0 ? '90' : '150'; }   // internal + = 90 Hz
    function make() {
      var types = ['ddm', 'height', 'lower', 'phase', 'sdm', 'sbo', 'csb'], t = types[Math.floor(Math.random() * types.length)], d, ant;
      if (t === 'ddm') d = sgn() * Math.round(rnd(12, 20)) / 1000;
      else if (t === 'height') { d = sgn() * Math.round(rnd(10, 24)); ant = 'U'; }
      else if (t === 'lower') { d = sgn() * Math.round(rnd(30, 48)); ant = 'L'; t = 'height'; }   // lower (CSB) antenna: symmetry
      else if (t === 'phase') d = sgn() * Math.round(rnd(25, 45));
      else if (t === 'sdm') d = sgn() * Math.round(rnd(6, 10));
      else if (t === 'sbo') d = Math.random() < 0.5 ? +rnd(0.55, 0.75).toFixed(2) : +rnd(1.4, 1.8).toFixed(2);
      else d = Math.random() < 0.6 ? +rnd(0.75, 0.85).toFixed(2) : +rnd(1.16, 1.2).toFixed(2);   // far enough to reach at least a prealarm
      return { type: t, d: d, ant: ant };
    }
    function describe(f) {
      var a = Math.abs(f.d);
      switch (f.type) {
        case 'ddm': return { what: 'Path angle error: the CSB modulation balance drifted ' + a.toFixed(3) + ' toward ' + tone(f.d) + ' Hz.',
          clues: 'The path angle moved ' + (f.d > 0 ? 'down' : 'up') + ' and the Path Angle monitor reads the error, while the flight check width is nearly unchanged (the Path Width monitor moves by the same amount, because it also sees the modulation balance). The scope (Course CSB) shows the lobes over- or under-kissed.',
          fix: 'Modulation Balance to ' + a.toFixed(3) + '/' + tone(-f.d) + '.' };
        case 'height': if (f.ant === 'L') return { what: 'Lower antenna ' + a + ' in ' + (f.d > 0 ? 'too high' : 'too low') + '.',
          clues: 'Flight check shows Symmetry off 50% (' + (f.d > 0 ? 'below' : 'above') + ' it) and the width a little narrow, with the path angle on the commissioned angle, while the Monitor stays Normal and far field phasing is within reference. In a null reference system the lower (CSB) antenna height sets symmetry, and the monitor samples the signals at the antennas, so it cannot see a height error. The mast drawing shows the antenna height that is actually radiating.',
          fix: 'Lower antenna height ' + (f.d > 0 ? '−' : '+') + a + ' in.' };
          return { what: 'Upper antenna ' + a + ' in ' + (f.d > 0 ? 'too high' : 'too low') + '.',
          clues: 'Flight check shows the path angle ' + (f.d > 0 ? 'low' : 'high') + ', but the Monitor stays Normal and far field phasing is within reference, and the scope shows the CSB balanced (the lobes just kiss): the monitor samples the signals at the antennas, so it cannot see a height error. Nothing in the transmitter is off. The mast drawing shows the antenna height that is actually radiating.',
          fix: 'Upper antenna height ' + (f.d > 0 ? '−' : '+') + a + ' in.' };
        case 'phase': return { what: 'SBO phase error of ' + (f.d > 0 ? '+' : '−') + a + '°.',
          clues: 'Envelope Width is wider than ' + WIDTH.toFixed(2) + '°, SBP is lower and the Path Width monitor reads low, while RF level, SDM and the path angle are normal. Far field phasing in quadrature reads outside the facility reference limits, which points to phase rather than sideband power.',
          fix: 'SBO Phase to ' + (f.d > 0 ? '−' : '+') + a + '°.' };
        case 'sdm': return { what: 'SDM drifted to ' + (NOM_SDM + f.d) + '%.',
          clues: 'SDM is off in the Monitor (and on the PIR SDM function), while the path angle is unchanged.',
          fix: 'SDM to ' + (NOM_SDM - f.d) + '% (so it radiates ' + NOM_SDM + '%).' };
        case 'sbo': return { what: 'Sideband (SBO) power ' + (f.d < 1 ? 'low' : 'high') + ': ' + Math.round(f.d * 100) + '% of nominal.',
          clues: 'Envelope Width is ' + (f.d < 1 ? 'wide' : 'narrow') + ', the Path Width monitor reads ' + (f.d < 1 ? 'low' : 'high') + ' and CDI current at the old 75 µA points is ' + (f.d < 1 ? 'low' : 'high') + ', while RF level, SDM and the path angle are normal. Far field phasing is within reference, which rules out SBO phase.',
          fix: 'Sideband Amplitude to about ' + Math.round(100 / f.d) + '%.' };
        default: return { what: 'Transmitter RF output ' + (f.d < 1 ? 'low' : 'high') + ': ' + Math.round(f.d * 100) + '% of nominal power.',
          clues: 'The RF Level monitor (and the PIR LVL function) is off, but the path angle and width hold because the SBO tracks the CSB.',
          fix: 'RF Level to about ' + Math.round(100 / f.d) + '%.' };
      }
    }
    function wrap(v) { while (v > 180) v -= 360; while (v <= -180) v += 360; return v; }
    function fixed() {
      var e = E(tx.crs);
      return e.on && e.modType === 'normal' && !e.quad && Math.abs(e.ddm) <= 0.0015 && Math.abs(wrap(e.sboPhase)) <= 5 &&
        Math.abs(e.sdm - NOM_SDM) <= 1 && Math.abs(sboEff(e) - 100) <= 4 && Math.abs(e.csbPwr - 100) <= 4 &&
        ['L', 'M', 'U'].every(function (id) { return Math.abs(dhEff(id)) <= 1; }) && ['L', 'M', 'U'].every(function (id) { return Math.abs(state.ph[id]) <= 2; }) && !duMoved();
    }
    function intro() {
      body.innerHTML = '<p class="ref">Simulation only. On a real facility, always work from your facility reference data and approved maintenance procedures.</p>' +
        '<h3>Fault ' + count + '</h3><p class="do">Faults apply to the Null reference system.</p><p>Something in the transmitter or antenna system is off nominal. The controls still show their settings, not the fault.</p>' +
        '<p>Use the Monitor, the flight check readings (CDI current, path angle, width, SBP), far field phasing with the PIR, and the oscilloscope to find it, then correct it with the controls. Start with the Monitor and the flight check readings. Press <b>Check my fix</b> when you think it is corrected.</p>';
      body.scrollTop = 0;
    }
    function start() {
      var nr = document.querySelector('input[name="array"][value="nr"]'); if (!nr.checked) nr.click();
      resetAll(); fault = make(); count++; done = false; intro(); render();
      el('trCheck').disabled = false; el('trReveal').disabled = false;
    }
    function end() { if (pnl.contains(document.activeElement)) tb.focus();   // and back again
      fault = null; done = false; pnl.hidden = true; tb.setAttribute('aria-expanded', 'false'); resetAll(); }
    function finish(win) {
      var d = describe(fault); done = true;
      body.innerHTML = (win ? '<h3 class="tr-ok">Fixed!</h3>' : '<h3>The answer</h3>') +
        '<p><b>Fault:</b> ' + d.what + '</p><p><b>Clues:</b> ' + d.clues + '</p><p><b>Fix:</b> ' + d.fix + '</p>' +
        '<p class="ref"><b>In the real world:</b> determine the root cause of the fault and correct it, rather than just adjusting around it. If you are unsure, consult 2nd level support.</p>' +
        '<p>Press <b>New fault</b> for another, or ✕ to end and reset the sim.</p>';
      body.scrollTop = 0;
      if (pnl.contains(document.activeElement)) pnl.focus({ preventScroll: true });   // the button pressed is about to switch off
      el('trCheck').disabled = true; el('trReveal').disabled = true;
    }
    tb.addEventListener('click', function () {
      if (!pnl.hidden) { end(); return; }
      var lp = el('lessonPanel'); if (lp && !lp.hidden) el('lessonClose').click();
      pnl.hidden = false; tb.setAttribute('aria-expanded', 'true'); start();
      pnl.focus({ preventScroll: true });   // the panel is last on the page: bring the keyboard to it
    });
    hb.addEventListener('click', function () { if (!pnl.hidden) end(); });
    el('trClose').addEventListener('click', end);
    el('trNew').addEventListener('click', start);
    el('trReveal').addEventListener('click', function () { if (fault && !done) finish(false); });
    el('trCheck').addEventListener('click', function () {
      if (!fault || done) return;
      if (fixed()) finish(true);
      else {
        var n = body.querySelector('.tr-no'); if (!n) { n = document.createElement('p'); n.className = 'tr-no'; body.appendChild(n); }
        n.textContent = 'Not fixed yet. Compare the path angle with the commissioned angle, the width with 0.70°, symmetry with 50% and SBP, check the Monitor, and check far field phasing.';
        body.scrollTop = body.scrollHeight;   // on a small screen the text above it fills the panel
      }
    });
  })();
  PLANE.onload = function () { render(); };
  window.GlideSlopeSim = { setAntView: setAntView, ffCompute: ffCompute, FF_REF: FF_REF, monValues: monValues, resetAll: resetAll, state: state, tx: tx, compute: compute, geometry: geometry, render: render,
    consts: { PATH: PATH, WIDTH: WIDTH, KS: KS, KL: KL, H1: H1 } };
})();
