# Fly the ILS: the leaderboard server

A small Cloudflare Worker with a D1 database. It keeps the ten best flights that everyone sees. The game itself is on the website and works without it: when the server can't be reached, scores are saved in the player's own browser.

It runs on Cloudflare's free plan, which can't run up a bill. If a daily limit is ever reached, the leaderboard pauses until midnight UTC.

## Files
- `worker.js` the server. It also runs `../flight.js`, the same file the game flies with
- `schema.sql` the database tables
- `wrangler.jsonc` settings, for Cloudflare's `wrangler` tool
- `address.js` gives the server its address under artofnavaids.com

## Its address
The game uses https://scores.artofnavaids.com/. The server's own address ends in `workers.dev`, and some networks block those.

- The domain's DNS has one record for it: CNAME, name `scores`, pointing to `fly-the-ils.pages.dev`.
- That is a Cloudflare Pages project, also called `fly-the-ils`. Its only file is `address.js`, uploaded as `_worker.js`. It has a service binding called `GAME` to the Worker `fly-the-ils`.

## What it stores
Three initials, the points, the date (US Central time), and a random flight number so a flight counts once. Nothing else. Cloudflare counts requests per internet address for a minute to slow down rapid entries, and that isn't stored here.

## How a score gets in
1. At the start of a flight the game picks a random flight number, which also sets the wind and the starting point. The server signs the starting time.
2. The game records which keys are held.
3. After a landing it sends the flight number, the signed time, the keys and the initials. It never sends a score.
4. The server flies the approach again from the keys and works out the points itself. It turns away flights that don't land, flights that took less time than they should, and initials on the `blocked` list.
5. If the points beat tenth place, they go on the board.

Someone determined can still write a program that flies well. Delete those entries.

## Looking after it
In the Cloudflare dashboard, open the `fly-the-ils` database under D1 and choose Console.

- See the board: `SELECT * FROM scores ORDER BY points DESC, id LIMIT 10;`
- Delete an entry: `DELETE FROM scores WHERE id = 12;` (use the number from the `id` column)
- Start over: `DELETE FROM scores;`
- Block more initials: `INSERT INTO blocked (who) VALUES ('XYZ');`

To switch the leaderboard off, take `data-leaderboard` off the `#cabinet` element in `../index.html`.

## Changing it
- After a change in `../flight.js` that alters a flight or its points, raise `VERSION` there and put this server online again. Until both match, scores are saved in the player's browser only.
- `SITES` in the settings lists the websites that may use the server.
- To try it on your own computer: `npx wrangler d1 execute fly-the-ils --local --file schema.sql`, then `npx wrangler dev --var SECRET:anything --var SITES:http://localhost:8000`. Serve the site at that address and point `data-leaderboard` at `http://localhost:8787/`.

## Setting it up on a new account
1. `npx wrangler d1 create fly-the-ils`, and put the id it prints in `wrangler.jsonc`.
2. `npx wrangler d1 execute fly-the-ils --remote --file schema.sql`, then add the initials to block.
3. `npx wrangler deploy`
4. `npx wrangler secret put SECRET` with a long random text. It signs the starting times.
5. Put the address it prints in `data-leaderboard` in `../index.html`. To use an address under artofnavaids.com instead, make the Pages project described above, add the address there under Custom domains, and then add the DNS record.
