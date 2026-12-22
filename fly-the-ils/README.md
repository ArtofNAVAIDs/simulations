# Fly the ILS

A just-for-fun retro cockpit game with a 32-bit and a 16-bit look. The player flies a short instrument approach from the cockpit, loses the runway in cloud halfway down, and lands by keeping two needles centered. It is a game, not a teaching simulation and not flight training.

## Files
- `index.html` page, instruction and score cards, on-screen buttons
- `style.css` look of the page and cards
- `app.js` the game: flying, scoring, sound, controls and the 16-bit look
- `look32.js` the finer 32-bit look, loaded before `app.js`

No libraries and no build step.
When a file changes, raise its `?v=` number in `index.html` so browsers fetch the new one.

Open `index.html` in any modern browser to play.

## Controls
- Arrow keys or W A S D. Down climbs and up descends, like a yoke. The "Climb key" button swaps them.
- The "Graphics" button switches between the 32-bit and 16-bit looks at any time. The choice is remembered.
- P or Esc pauses. The game also pauses when the window loses focus.
- R or the Restart button starts a new approach at any time.
- Phones and tablets get on-screen arrows.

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
- The top ten scores, last initials and settings are kept in the player's own browser (`localStorage`, keys starting `aon-fly-the-ils`).

## Tuning
All tunable numbers are at the top of `app.js`, with units.

## Testing
The browser console has a small `FlyILS` object: `newFlight()`, `step(flight, keys, seconds)`, `autopilot(flight)` and `draw(flight)`.
