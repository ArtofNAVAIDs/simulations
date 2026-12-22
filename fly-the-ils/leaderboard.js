/* Fly the ILS: the shared leaderboard, from the game's side. The other side is in leaderboard-server/.
   The server's address is in index.html, on the #cabinet element. Without one there is no shared leaderboard,
   and when the server can't be reached the game goes on with the scores saved in this browser. */
(function () {
  'use strict';
  var url = document.getElementById('cabinet').getAttribute('data-leaderboard');
  if (!url || !window.fetch || !window.AbortController || !window.crypto) return;

  var Flight = window.FlightModel, PLACES = 10, WAIT = 8000, AGAIN = 3000; // milliseconds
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
      f.ticket = r.ticket;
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
  net.enter = function (who) {
    return ask('', { method: 'POST', body: JSON.stringify({ v: Flight.VERSION, flight: now.id, ticket: now.ticket, keys: Flight.pack(now.tape), who: who }) });
  };
})();
