# Fly the ILS

A just-for-fun retro cockpit game with a 32-bit and a 16-bit look. The player flies a short instrument approach from the cockpit, loses the runway in cloud halfway down, and lands by keeping two needles centered. It is a game, not a teaching simulation and not flight training.

## Files
- `index.html` page, instruction and score cards, on-screen buttons
- `style.css` look of the page and cards
- `flight.js` the flight itself: airplane, wind, needles and points. The leaderboard server runs this file too
- `look32.js` the finer 32-bit look
- `leaderboard.js` talks to the leaderboard server
- `tilt.js` flying by tilting a phone or tablet
- `app.js` the game: sound, controls, cards and the 16-bit look. Loaded last
- `leaderboard-server/` the server for the shared leaderboard, with its own README. The page doesn't load it

No libraries and no build step.
When a file changes, raise its `?v=` number in `index.html` so browsers fetch the new one.

Open `index.html` in any modern browser to play.

## Controls
- Arrow keys or W A S D. Down climbs and up descends, like a yoke. The "Climb key" button swaps them.
- The "Graphics" button switches between the 32-bit and 16-bit looks at any time. The choice is remembered.
- P or Esc pauses. The game also pauses when the window loses focus.
- R or the Restart button starts a new approach at any time.
- Phones and tablets get on-screen arrows.
- Phones and tablets can also be flown by tilting them. This is on trial: the "Tilt" button only shows with `?tilt` at the end of the page's address. To offer it to everyone, take that check out near the end of `app.js`.

## Tilting
- Tilt right or left to turn. Tip the top toward you to climb and away to descend. The arrows still work and win over the tilt.
- The "Tilt" button goes from Off to On, Quick (small movements), Gentle (large movements) and back to Off. The choice is remembered.
- Level for climbing is how the phone was held just before Start or Resume was tapped, so it works lying back too. Level for turning is always true level.
- Tilting presses the same keys as the arrows, in quick pulses for a small tilt. The picture shows the bank without the pulses.
- It works with the screen upright or sideways. When the screen turns, the game pauses. In full screen it keeps the screen from turning.
- iPhones ask before a page may use the motion sensor, and other phones may too. The sensor only works on a secure (https) page.

## How it works
- Both looks show the same flight through the same camera, laid out on a 480 x 300 screen.
- 16-bit: every pixel is worked out in `app.js`, then scaled up by a whole number.
- 32-bit: the view outside is drawn by the graphics card (WebGL) and the panel is drawn as smooth shapes at the screen's own resolution. All pictures are painted in code at the start, so there are no image files.
- If a computer is too slow for the 32-bit look, the outside view drops to a lower resolution, and then to the 16-bit look. Without WebGL the game opens in 16-bit.
- Speed is held at 90 knots. Power, flaps and the flare are automatic. An approach takes about 80 seconds.
- Letting go of the keys levels the wings and returns to a normal descent. Heading also eases back toward the runway to keep the game friendly.
- A light crosswind and bumps, different every flight, push the airplane off course.
- Both needles measure angles, so they get more sensitive close in. The fifth dot is full scale.
- Full scale on either needle for `FULL_SCALE_LIMIT` seconds ends the approach.
- Extras: Morse identifier at the start, middle marker lamp and tone, four path lights beside the runway, a flag on the glide path needle after passing its antenna.

## Scoring (10,000 maximum)
- In the clear: 2,000. In the clouds: 5,000. Landing: 3,000.
- A crash scores nothing.
- A player's own ten best scores, last initials and settings are kept in their browser (`localStorage`, keys starting `aon-fly-the-ils`).

## Shared leaderboard
- "High scores" shows the ten best flights by everyone, and "My scores" the ones kept in this browser.
- A landing that makes the top ten asks for initials. They are public, and the card says so. Any other landing is only saved in the browser.
- The game sends the keys that were held, never a score. The server flies the approach again and works out the points.
- The address of the server is `data-leaderboard` on the `#cabinet` element in `index.html`. Without it the game has only "My scores".
- When the server can't be reached the game says so and saves the score in the browser. It keeps the flight too, and sends it the next time the page opens or a flight starts and the server answers. Up to five flights wait, the best ones.

## Tuning
All tunable numbers are at the top of `flight.js` (the flight and the points), `app.js` (the picture and the hints) and `tilt.js` (how far to tilt), with units. After a change in `flight.js`, raise `VERSION` there and update the leaderboard server.

## Testing
On a local copy, the browser console has a small `FlyILS` object: `newFlight()`, `step(flight, keys, seconds)`, `autopilot(flight)` and `draw(flight)`.
