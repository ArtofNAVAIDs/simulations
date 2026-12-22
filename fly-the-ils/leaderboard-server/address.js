/* Fly the ILS: gives the leaderboard an address under artofnavaids.com, because some networks block workers.dev.
   It hands every request on to the server, the Worker "fly-the-ils". */
export default { fetch: (request, env) => env.GAME.fetch(request) };
