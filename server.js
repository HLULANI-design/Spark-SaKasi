"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const routes = require("./content");

const root = __dirname;
const databasePath = process.env.SKILLQUEST_DB || path.join(root, "data", "skillquest.sqlite");
fs.mkdirSync(path.dirname(databasePath), { recursive: true });
const db = new DatabaseSync(databasePath);
db.exec(`PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, state TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cheers (
    sender TEXT NOT NULL, recipient TEXT NOT NULL, day TEXT NOT NULL,
    PRIMARY KEY (sender, recipient, day)
  );`);

const MAX_HEARTS = 5;
const REGEN_MS = 20 * 60 * 1000;
const demos = [
  { id: "demo-thando", name: "Thando M.", xp: 480, streak: 7 },
  { id: "demo-lerato", name: "Lerato K.", xp: 320, streak: 5 },
  { id: "demo-sibusiso", name: "Sibusiso N.", xp: 180, streak: 3 }
];
const freshState = () => ({ route: "dev", pace: 6, hearts: MAX_HEARTS, regenAt: null, xp: 0, coins: 0, progress: { dev: [], digital: [], venture: [] }, attempts: {}, streak: 0, lastActive: null, shields: 0, goldFrame: false });
const publicRoutes = Object.fromEntries(Object.entries(routes).map(([key, route]) => [key, {
  ...route, modules: route.modules.map(({ answer, ...module }) => module)
}]));

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function dayDifference(a, b) {
  const [ay, am, ad] = a.split("-").map(Number), [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(ay, am - 1, ad) - Date.UTC(by, bm - 1, bd)) / 86400000);
}
function recordActivity(state) {
  const today = dateKey();
  if (state.lastActive === today) return false;
  const gap = state.lastActive ? dayDifference(today, state.lastActive) : 0;
  let shieldUsed = false;
  if (gap === 1) state.streak += 1;
  else if (gap === 2 && state.shields > 0) { state.shields -= 1; state.streak += 1; shieldUsed = true; }
  else state.streak = 1;
  state.lastActive = today;
  return shieldUsed;
}
function currentStreak(state) {
  if (!state.lastActive) return 0;
  const gap = dayDifference(dateKey(), state.lastActive);
  return gap <= 1 || (gap === 2 && state.shields > 0) ? state.streak : 0;
}
function regenerate(state) {
  if (state.hearts >= MAX_HEARTS || !state.regenAt || Date.now() < state.regenAt) return;
  const restored = Math.floor((Date.now() - state.regenAt) / REGEN_MS) + 1;
  state.hearts = Math.min(MAX_HEARTS, state.hearts + restored);
  state.regenAt = state.hearts === MAX_HEARTS ? null : state.regenAt + restored * REGEN_MS;
}
function getProfile(id) {
  const row = db.prepare("SELECT id, name, state FROM profiles WHERE id = ?").get(id);
  if (!row) throw new ApiError(404, "Profile not found. Choose another profile.");
  const state = JSON.parse(row.state);
  regenerate(state);
  return { id: row.id, name: row.name, state };
}
function saveProfile(profile) {
  db.prepare("UPDATE profiles SET state = ? WHERE id = ?").run(JSON.stringify(profile.state), profile.id);
}
function transaction(action) {
  db.exec("BEGIN IMMEDIATE");
  try { const result = action(); db.exec("COMMIT"); return result; }
  catch (error) { db.exec("ROLLBACK"); throw error; }
}
function board(id) {
  getProfile(id);
  const sent = new Set(db.prepare("SELECT recipient FROM cheers WHERE sender = ? AND day = ?").all(id, dateKey()).map(row => row.recipient));
  const received = new Map(db.prepare("SELECT recipient, COUNT(*) AS count FROM cheers GROUP BY recipient").all().map(row => [row.recipient, row.count]));
  const real = db.prepare("SELECT id, name, state FROM profiles").all().map(row => {
    const state = JSON.parse(row.state);
    return { id: row.id, name: row.name, xp: state.xp, streak: currentStreak(state), demo: false };
  });
  return [...real, ...demos.map(peer => ({ ...peer, demo: true }))].map(peer => ({
    ...peer, isYou: peer.id === id, cheered: sent.has(peer.id), received: received.get(peer.id) || 0
  })).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
}
function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
  res.end(JSON.stringify(data));
}
async function readJson(req) {
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers["content-type"] || "")) throw new ApiError(415, "Send JSON data.");
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 16384) throw new ApiError(413, "Request is too large.");
  }
  try {
    const data = JSON.parse(body);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Expected an object");
    return data;
  } catch { throw new ApiError(400, "Invalid JSON request."); }
}
function isKnownRoute(value) { return typeof value === "string" && Object.hasOwn(routes, value); }
function mutate(id, action) {
  return transaction(() => {
    const profile = getProfile(id);
    const result = action(profile);
    saveProfile(profile);
    return { profile, ...result };
  });
}
async function api(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/routes") return sendJson(res, 200, publicRoutes);
  if (req.method === "GET" && url.pathname === "/api/profiles") {
    return sendJson(res, 200, db.prepare("SELECT id, name FROM profiles ORDER BY name").all());
  }
  if (req.method === "POST" && url.pathname === "/api/profiles") {
    const body = await readJson(req);
    const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
    if (name.length < 2 || name.length > 30 || !/^[\p{L}\p{N} .'-]+$/u.test(name)) throw new ApiError(400, "Use 2–30 letters, numbers, spaces, apostrophes, hyphens or periods.");
    if (db.prepare("SELECT id FROM profiles WHERE name = ? COLLATE NOCASE").get(name)) throw new ApiError(409, "That profile name already exists. Choose it from the list.");
    const profile = { id: crypto.randomUUID(), name, state: freshState() };
    db.prepare("INSERT INTO profiles (id, name, state) VALUES (?, ?, ?)").run(profile.id, name, JSON.stringify(profile.state));
    return sendJson(res, 201, profile);
  }
  const match = /^\/api\/profiles\/([a-f0-9-]+)(?:\/(preferences|ticket|cheer|shop|board))?$/.exec(url.pathname);
  if (!match) throw new ApiError(404, "Endpoint not found.");
  const [, id, action] = match;
  if (req.method === "GET" && !action) {
    const profile = getProfile(id); saveProfile(profile);
    return sendJson(res, 200, profile);
  }
  if (req.method === "GET" && action === "board") return sendJson(res, 200, board(id));
  if (req.method !== "POST" || !action || action === "board") throw new ApiError(405, "Method not allowed.");
  const body = await readJson(req);
  const result = mutate(id, profile => {
    const state = profile.state;
    if (action === "preferences") {
      if (body.route !== undefined) {
        if (!isKnownRoute(body.route)) throw new ApiError(400, "Unknown route.");
        state.route = body.route;
      }
      if (body.pace !== undefined) {
        if (body.pace !== 6 && body.pace !== 12) throw new ApiError(400, "Unknown pace.");
        state.pace = body.pace;
      }
      return {};
    }
    if (action === "ticket") {
      const { route, index, answer } = body;
      if (!isKnownRoute(route) || !Number.isInteger(index) || index < 0 || index >= routes[route].modules.length) throw new ApiError(400, "Unknown ticket.");
      const module = routes[route].modules[index];
      if (!Number.isInteger(answer) || answer < 0 || answer >= module.choices.length) throw new ApiError(400, "Choose an answer.");
      if (index !== state.progress[route].length) throw new ApiError(409, "This ticket is locked or already completed.");
      if (state.hearts <= 0) throw new ApiError(409, "No Focus Hearts left. Wait for a refill or visit the Gear Shop.");
      const key = `${route}:${index}`;
      if (answer !== module.answer) {
        state.attempts[key] = (state.attempts[key] || 0) + 1;
        if (state.hearts === MAX_HEARTS) state.regenAt = Date.now() + REGEN_MS;
        state.hearts -= 1;
        return { correct: false };
      }
      const stars = Math.max(1, 3 - (state.attempts[key] || 0));
      state.progress[route].push({ stars });
      delete state.attempts[key];
      state.xp += 100; state.coins += 25;
      return { correct: true, stars, shieldUsed: recordActivity(state) };
    }
    if (action === "cheer") {
      if (typeof body.recipient !== "string" || body.recipient === id) throw new ApiError(400, "Choose another squad member.");
      if (!demos.some(peer => peer.id === body.recipient) && !db.prepare("SELECT id FROM profiles WHERE id = ?").get(body.recipient)) throw new ApiError(404, "Squad member not found.");
      if (db.prepare("SELECT 1 FROM cheers WHERE sender = ? AND recipient = ? AND day = ?").get(id, body.recipient, dateKey())) throw new ApiError(409, "You already sent this person a Big Up today.");
      db.prepare("INSERT INTO cheers (sender, recipient, day) VALUES (?, ?, ?)").run(id, body.recipient, dateKey());
      state.coins += 5;
      return {};
    }
    if (action === "shop") {
      const prices = { refill: 30, shield: 40, frame: 75 };
      if (typeof body.item !== "string" || !Object.hasOwn(prices, body.item)) throw new ApiError(400, "Unknown shop item.");
      if (state.coins < prices[body.item]) throw new ApiError(409, "Not enough Skill Coins yet.");
      if (body.item === "refill" && state.hearts === MAX_HEARTS) throw new ApiError(409, "Your Focus Hearts are already full.");
      if (body.item === "frame" && state.goldFrame) throw new ApiError(409, "You already own the Gold Frame.");
      state.coins -= prices[body.item];
      if (body.item === "refill") { state.hearts = MAX_HEARTS; state.regenAt = null; }
      if (body.item === "shield") state.shields += 1;
      if (body.item === "frame") state.goldFrame = true;
      return {};
    }
    throw new ApiError(404, "Endpoint not found.");
  });
  return sendJson(res, 200, result);
}

const staticFiles = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/assets/pretoria-taxi.jpg": ["assets/pretoria-taxi.jpg", "image/jpeg"]
};
const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || "";
    if (!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(host)) throw new ApiError(403, "Use localhost to access this local demo.");
    if (req.headers.origin && req.headers.origin !== `http://${host}`) throw new ApiError(403, "Cross-origin requests are not allowed.");
    const url = new URL(req.url, `http://${host}`);
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    const file = staticFiles[url.pathname];
    if (req.method !== "GET" || !file) throw new ApiError(404, "Page not found.");
    const data = await fs.promises.readFile(path.join(root, file[0]));
    res.writeHead(200, { "Content-Type": file[1], "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache" });
    res.end(data);
  } catch (error) {
    if (!(error instanceof ApiError)) console.error("Request failed:", error);
    if (!res.headersSent) sendJson(res, error.status || 500, { error: error.status ? error.message : "Server error. Please try again." });
    else res.end();
  }
});
const port = process.env.PORT === undefined ? 8765 : Number(process.env.PORT);
server.listen(port, "127.0.0.1", () => console.log(`SkillQuest running at http://127.0.0.1:${server.address().port}/`));
