/* SCORM 1.2 tracking for the Localizer Simulation (LMS build).
 * - Finds the LMS API (window.API) in parent frames or the opener.
 * - First launch: lesson_status goes from "not attempted" to "incomplete".
 * - Each finished guided lesson is saved in cmi.suspend_data and reported as
 *   progress (score.raw = percent of lessons finished).
 * - When every lesson is finished: lesson_status = "completed".
 * - Outside an LMS the sim still works; progress is just not saved.
 * Finished lessons come from the "lessoncomplete" event that the LMS lessons.js fires,
 * and saved progress is handed back to it with window.LessonNav.restore().
 */
(function () {
  'use strict';

  // ---------- Minimal SCORM 1.2 API wrapper ----------
  var api = null, live = false, finished = false;

  function findAPI(win) {
    var tries = 0;
    while (win && !win.API && win.parent && win.parent !== win && tries < 10) { tries++; win = win.parent; }
    return (win && win.API) || null;
  }
  function getAPI() {
    var a = null;
    try { a = findAPI(window); } catch (_) {}
    if (!a) { try { if (window.opener) a = findAPI(window.opener); } catch (_) {} }
    return a;
  }
  function get(k) { if (!live) return ''; try { return String(api.LMSGetValue(k) || ''); } catch (_) { return ''; } }
  function set(k, v) { if (!live) return false; try { return String(api.LMSSetValue(k, String(v))) === 'true'; } catch (_) { return false; } }
  function commit() { if (live) { try { api.LMSCommit(''); } catch (_) {} } }
  function finish() {
    if (!live || finished) return;
    finished = true;
    set('cmi.core.exit', 'suspend');     // keep suspend_data for the next launch
    commit();
    try { api.LMSFinish(''); } catch (_) {}
  }

  api = getAPI();
  if (api) { try { live = String(api.LMSInitialize('')) === 'true'; } catch (_) { live = false; } }

  // ---------- Lesson progress ----------
  var nav = window.LessonNav;
  var total = nav ? nav.count : 0;
  var done = [];
  for (var j = 0; j < total; j++) done.push(false);

  // suspend_data format: "v2:" + one character per lesson ("1" finished, "0" not), by position.
  // v2 = 11 lessons (Introduction ... Summary). Older "v1:" data (8 lessons, no Introduction) is ignored.
  var saved = get('cmi.suspend_data');
  if (/^v2:[01]+$/.test(saved)) saved.slice(3).split('').forEach(function (c, k) { if (k < total) done[k] = c === '1'; });

  var status = get('cmi.core.lesson_status');
  if (live && (status === '' || status === 'not attempted')) { set('cmi.core.lesson_status', 'incomplete'); status = 'incomplete'; }

  function count() { return done.filter(Boolean).length; }

  function save() {
    if (!live) return;
    var n = count();
    set('cmi.suspend_data', 'v2:' + done.map(function (d) { return d ? '1' : '0'; }).join(''));
    set('cmi.core.score.min', '0');
    set('cmi.core.score.max', '100');
    set('cmi.core.score.raw', total ? Math.round(100 * n / total) : 0);
    if (n === total) { set('cmi.core.lesson_status', 'completed'); status = 'completed'; }
    else if (status !== 'completed' && status !== 'passed') set('cmi.core.lesson_status', 'incomplete');
    commit();
  }

  // lessons.js fires "lessoncomplete" when a student finishes the last step of a lesson
  window.addEventListener('lessoncomplete', function (e) {
    var k = e.detail && e.detail.index;
    if (typeof k !== 'number' || k < 0 || k >= total || done[k]) return;
    done[k] = true;
    save();
  });

  // Restore saved progress into the lesson pane (opens at the first unfinished lesson)
  if (nav && count() > 0) nav.restore(done);
  var note = document.getElementById('saveNote');
  if (note) note.textContent = live ? 'Your progress is saved to the course.' : 'Not connected to a course: progress is not saved.';
  if (live) {
    if (count() === total && status !== 'completed' && status !== 'passed') save();
    commit();
  }

  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeunload', finish);
  window.addEventListener('unload', finish);
})();
