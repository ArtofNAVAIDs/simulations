/* Fly the ILS: the shared leaderboard, from the game's side. The other side is in leaderboard-server/.
   The server's address is in index.html, on the #cabinet element. Without one there is no shared leaderboard.
   When the server can't be reached the game goes on with the scores saved in this browser. The flight waits there too,
   and is sent the next time the page opens or a flight starts, if the server answers then. */
(function () {
  'use strict';
  var url = document.getElementById('cabinet').getAttribute('data-leaderboard');
  if (!url || !window.fetch || !window.AbortController || !window.crypto) return;

  var Flight = window.FlightModel, PLACES = 10, WAIT = 8000, AGAIN = 3000; // milliseconds
  var STORE = 'aon-fly-the-ils-unsent', MOST = 5; // flights that may wait in this browser, best first
  var FRESH = 11 * 3600000; // milliseconds. The server takes a ticket for twelve hours
  var net = window.FlyBoard = { board: null }; // the ten best flights as last seen: { who, points, day }
  var now = null; // the flight being recorded

  function ask(path, options) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, WAIT);
    options.signal = stop.signal; options.credentials = 'omit';
    function done() { clearTimeout(timer); }
    var answer = fetch(url + path, options).then(function (r) { return r.json(); }).then(function (r) { if (r.board) net.board = r.board; return r; });
    answer.then(done, done);
    return answer;
  }

  // Tells the server a flight has started. It answers with a signed starting time and the board.
  function register(f, tries) {
    ask('?flight=' + f.id, {}).then(function (r) {
      if (!r.ticket) throw r;
      f.ticket = r.ticket; f.at = Date.now();
      deliverAll(); // the server answers, so try these too
    }).catch(function () { if (tries > 1 && f === now) setTimeout(function () { register(f, tries - 1); }, AGAIN); });
  }

  // The flight number is also the seed for the wind and the starting point, so the server can set up the same flight
  net.takeoff = function () {
    now = { id: ('0000000' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16)).slice(-8), tape: [], ticket: null };
    register(now, 2);
    return Flight.seeded(now.id);
  };
  net.record = function (keys) { Flight.record(now.tape, keys); };
  net.ready = function () { return !!(now && now.ticket); }; // the server knows about this flight
  net.makes = function (points) { // would this flight be on the board?
    return net.ready() && points > 0 && (net.board.length < PLACES || points > net.board[PLACES - 1].points);
  };
  net.load = function () { return ask('', {}).then(function (r) { if (!r.board) throw r; return r.board; }); };

  // ---- Sending a flight in ----------------------------------------------------
  // It is saved in this browser first and removed once the server has decided, so none gets lost on the way.
  function waiting() { try { var v = JSON.parse(localStorage.getItem(STORE)); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
  function put(id, f) { // f takes the place of the one with that number. Without f it is only removed
    var list = waiting().filter(function (e) { return e.id !== id; });
    if (f) list.push(f);
    list.sort(function (a, b) { return b.points - a.points; });
    try { localStorage.setItem(STORE, JSON.stringify(list.slice(0, MOST))); } catch (e) { /* storage blocked: it lasts until the page closes */ }
  }
  // The server only takes a flight that began long enough ago. One it never heard of gets its ticket now, and goes in after that time.
  function getTicket(f) {
    return ask('?flight=' + f.id, {}).then(function (r) { if (!r.ticket) throw r; f.ticket = r.ticket; f.at = Date.now(); f.from = f.at + f.secs * 1000; put(f.id, f); });
  }
  var going = {}; // the ones on their way
  function deliver(f) {
    function done() { delete going[f.id]; }
    if (going[f.id]) return going[f.id];
    var sent = going[f.id] = (f.ticket && Date.now() - f.at < FRESH ? Promise.resolve() : getTicket(f))
      .then(function () { return new Promise(function (go) { setTimeout(go, Math.max(0, (f.from || 0) - Date.now())); }); })
      .then(function () { return ask('', { method: 'POST', body: JSON.stringify({ v: f.v, flight: f.id, ticket: f.ticket, keys: f.keys, who: f.who }) }); })
      .then(function (r) { if (r.error === 'busy' || r.error === 'server') throw r; put(f.id); return r; });
    sent.then(done, done);
    return sent;
  }
  function deliverAll() { waiting().forEach(function (f) { deliver(f).catch(function () { /* it stays for the next time */ }); }); }
  net.enter = function (who, points) {
    var steps = now.tape.reduce(function (sum, r) { return sum + r[1]; }, 0);
    var f = { v: Flight.VERSION, id: now.id, ticket: now.ticket, at: now.at, secs: Math.ceil(steps * Flight.DT), keys: Flight.pack(now.tape), who: who, points: points };
    put(f.id, f);
    return deliver(f);
  };
  deliverAll();
})();
