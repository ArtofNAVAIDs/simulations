/* Fly the ILS: the shared leaderboard. A Cloudflare Worker with a small D1 database.

   GET  /?flight=1a2b3c4d  a flight is starting  -> { board, ticket }
   GET  /                                        -> { board }
   POST /  { v, flight, ticket, keys, who }      -> { place, points, board } or { error }

   The game never sends a score. It sends the keys pressed, and this server flies the approach again
   with the game's own flight.js to work out the points. The ticket is a signed starting time, so a flight
   takes as long here as it does in the game. A flight counts once: sending it again changes nothing. */
import { DurableObject } from 'cloudflare:workers';
import '../flight.js';

const Flight = globalThis.FlightModel;
const SHOWN = 10;            // rows on the board
const KEPT = 50;             // rows in the database, so a deleted one has others to replace it
const SLACK = 10;            // seconds a flight may seem too short, for slow connections
const LIFE = 12 * 3600;      // seconds a ticket is good for
const BODY_MAX = 10000;      // characters. A very busy flight needs about 4,000
const CENTRAL = 6 * 3600000; // milliseconds behind UTC. Dates are US Central, so an evening flight isn't dated tomorrow
const NUMBER = /^[0-9a-f]{8}$/, KEYS = /^[0-9a-f][0-9a-z]{1,3}(,[0-9a-f][0-9a-z]{1,3})*$/, INITIALS = /^[A-Z]{3}$/;

const TOP = 'SELECT who, points, day, flight FROM scores ORDER BY points DESC, id LIMIT ' + SHOWN;
const ADD = 'INSERT OR IGNORE INTO scores (who, points, day, flight) VALUES (?, ?, ?, ?)';
const TRIM = 'DELETE FROM scores WHERE id IN (SELECT id FROM scores ORDER BY points DESC, id LIMIT -1 OFFSET ' + KEPT + ')';
const REFUSED = 'SELECT who FROM blocked WHERE who = ?';

const rows = (r) => r.results.map((e) => ({ who: e.who, points: e.points, day: e.day }));

// ---- Tickets: the starting time and a signature over it and the flight number ----
const bytes = (text) => new TextEncoder().encode(text);
async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', bytes(env.SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function ticketFor(env, flight, now) {
  const start = now.toString(36);
  return start + '.' + await sign(env, flight + '.' + start);
}
async function startOf(env, flight, ticket) { // milliseconds, or nothing if the ticket isn't one of ours
  const start = String(ticket).split('.')[0], ms = parseInt(start, 36);
  if (ticket === await ticketFor(env, flight, ms)) return ms;
}

// ---- Flying an approach again ----
// It can take longer than the 10 ms a free Worker may compute, so a Durable Object does it. That may take 30 seconds.
export class Referee extends DurableObject {
  judge(flight, keys) {
    const s = Flight.refly(flight, keys);
    return { landed: !!s.landed, secs: s.t, points: Flight.points(s) };
  }
}

// ---- A finished flight ----
async function land(request, env, now) {
  const from = request.headers.get('cf-connecting-ip') || 'local';
  if (env.LIMIT && !(await env.LIMIT.limit({ key: from })).success) return [429, { error: 'busy' }];

  let e;
  const text = await request.text();
  try { e = text.length <= BODY_MAX && JSON.parse(text); } catch { /* handled next */ }
  if (!e || typeof e.keys !== 'string' || !KEYS.test(e.keys) || !NUMBER.test(e.flight) || !INITIALS.test(e.who)) return [400, { error: 'flight' }];
  if (e.v !== Flight.VERSION) return [409, { error: 'version' }];

  const start = await startOf(env, e.flight, e.ticket), secs = (now - start) / 1000;
  if (!start || secs > LIFE) return [422, { error: 'flight' }];
  const flown = await env.REFEREE.getByName(e.flight).judge(e.flight, e.keys), points = flown.points;
  if (!flown.landed || secs < flown.secs - SLACK) return [422, { error: 'flight' }];

  const [bad, top] = await env.DB.batch([env.DB.prepare(REFUSED).bind(e.who), env.DB.prepare(TOP)]);
  if (bad.results.length) return [422, { error: 'initials' }];
  const place = (r) => r.results.findIndex((x) => x.flight === e.flight) + 1; // 0 when it isn't on the board
  const full = top.results.length >= SHOWN && points <= top.results[SHOWN - 1].points;
  if (place(top) || full || points <= 0) return [200, { place: place(top), points, board: rows(top) }];

  const day = new Date(now - CENTRAL).toISOString().slice(0, 10);
  const [, , after] = await env.DB.batch([env.DB.prepare(ADD).bind(e.who, points, day, e.flight), env.DB.prepare(TRIM), env.DB.prepare(TOP)]);
  return [200, { place: place(after), points, board: rows(after) }];
}

async function answer(request, env, origin) {
  const now = Date.now();
  if (request.method === 'POST') return origin ? land(request, env, now) : [403, { error: 'site' }];
  if (request.method !== 'GET') return [405, { error: 'method' }];
  const flight = new URL(request.url).searchParams.get('flight'), out = { board: rows(await env.DB.prepare(TOP).all()) };
  if (NUMBER.test(flight)) out.ticket = await ticketFor(env, flight, now);
  return [200, out];
}

export default {
  async fetch(request, env) {
    const site = request.headers.get('origin'), origin = env.SITES.split(' ').includes(site) ? site : null;
    let status, body;
    try { [status, body] = await answer(request, env, origin); } catch (x) { console.error(x); [status, body] = [500, { error: 'server' }]; }
    const headers = { 'content-type': 'application/json', 'cache-control': 'no-store', vary: 'origin' };
    if (origin) headers['access-control-allow-origin'] = origin;
    return new Response(JSON.stringify(body), { status, headers });
  }
};
