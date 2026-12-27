"use strict";

const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const { createStore } = require("./lib/store");
const loopGraphMod = require("./lib/loop-graph");
const balanceMod = require("./lib/balance-model");
const styleAuditMod = require("./lib/style-audit");

const PUBLIC_DIR = path.join(__dirname, "public");
const PKG_VERSION = (() => {
  try {
    return JSON.parse(fs.readFileSync(path.join(__dirname, "package.json"), "utf8")).version || "3.0.1";
  } catch {
    return "3.0.1";
  }
})();

const MAX_JSON_BYTES = 256 * 1024;
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
};

function sendJson(res, status, data) {
  const body = Buffer.from(JSON.stringify(data));
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": body.length,
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = MAX_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const err = new Error("Payload too large");
        err.statusCode = 413;
        req.destroy(err);
        return reject(err);
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        const err = new Error("Invalid JSON body");
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function serveStaticFile(req, res, filePath) {
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR) + path.sep) && resolved !== path.resolve(PUBLIC_DIR)) {
    return sendJson(res, 403, { ok: false, error: "Forbidden" });
  }
  let st;
  try {
    st = fs.statSync(resolved);
    if (!st.isFile()) return sendJson(res, 404, { ok: false, error: "Not found" });
  } catch {
    return sendJson(res, 404, { ok: false, error: "Not found" });
  }

  const ext = path.extname(resolved).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const rangeHeader = req.headers.range;

  if (rangeHeader && /^bytes=/i.test(rangeHeader)) {
    const m = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(st.size - 1, parseInt(m[2], 10)) : st.size - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= st.size) {
        res.writeHead(416, { "Content-Range": `bytes */${st.size}` });
        return res.end();
      }
      res.writeHead(206, {
        ...SECURITY_HEADERS,
        "Content-Type": mime,
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${st.size}`,
        "Content-Length": end - start + 1,
        "Cache-Control": ext === ".mp4" || ext === ".mp3" ? "public, max-age=86400" : "no-cache",
      });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(resolved, { start, end }).pipe(res);
    }
  }

  res.writeHead(200, {
    ...SECURITY_HEADERS,
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
    "Content-Length": st.size,
    "Cache-Control": ext === ".mp4" || ext === ".mp3" ? "public, max-age=86400" : "no-cache",
  });
  if (req.method === "HEAD") return res.end();
  return fs.createReadStream(resolved).pipe(res);
}

const PLAYER_COOKIE_NAME = "bb_player_id";
const PLAYER_ID_RE = /^[a-z0-9_-]{4,48}$/i;

function parseCookieMap(cookieHeader) {
  const map = {};
  for (const part of String(cookieHeader || "").split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) { try { map[k] = decodeURIComponent(v); } catch { map[k] = v; } }
  }
  return map;
}

function resolvePlayerId(req) {
  const hdr = String((req && req.headers && req.headers["x-bb-player-id"]) || "").trim();
  if (hdr && PLAYER_ID_RE.test(hdr)) return hdr.toLowerCase();
  const ck = String(parseCookieMap(req && req.headers && req.headers.cookie)[PLAYER_COOKIE_NAME] || "").trim();
  if (ck && PLAYER_ID_RE.test(ck)) return ck.toLowerCase();
  return "default";
}

function setPlayerCookie(res, pid) {
  if (!pid || pid === "default") return;
  res.setHeader("Set-Cookie", `${PLAYER_COOKIE_NAME}=${encodeURIComponent(pid)}; Path=/; Max-Age=31536000; SameSite=Lax`);
}

function createBlinkTheEndApp(opts = {}) {
  const port = opts.port !== undefined ? opts.port : parseInt(process.env.PORT || "5400", 10) || 5400;
  const host = opts.host || process.env.HOST || "127.0.0.1";
  const dataDir = opts.dataDir || process.env.DATA_DIR || path.join(__dirname, ".data");
  const store = createStore({ dataDir });
  let cachedBalance = null;

  const server = http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url || "/", `http://${host}:${port}`);
      const p = urlObj.pathname;
      const playerId = resolvePlayerId(req);

      if (p === "/api/session" && req.method === "GET") {
        const prof = store.getProfile(playerId);
        setPlayerCookie(res, playerId);
        return sendJson(res, 200, { ok: true, playerId, playerName: prof.playerName || "Pilot", isolated: playerId !== "default" });
      }
      if (p === "/api/session" && req.method === "POST") {
        const body = await readJsonBody(req);
        const activeId = (body && typeof body.playerId === "string" && PLAYER_ID_RE.test(body.playerId.trim()))
          ? body.playerId.trim().toLowerCase()
          : playerId;
        let prof = store.getProfile(activeId);
        if (body && typeof body.playerName === "string" && body.playerName.trim()) {
          prof = store.setPlayerName(body.playerName.trim(), activeId);
        }
        setPlayerCookie(res, activeId);
        return sendJson(res, 200, { ok: true, playerId: activeId, playerName: prof.playerName || "Pilot", isolated: activeId !== "default" });
      }
      if (p === "/api/health" && req.method === "GET") {
        return sendJson(res, 200, {
          ok: true,
          app: "blink-the-end",
          title: "Blink the End",
          version: PKG_VERSION,
          ...store.getStats(playerId),
        });
      }
      if (p === "/api/progression" && req.method === "GET") {
        setPlayerCookie(res, playerId);
        return sendJson(res, 200, { ok: true, playerId, progression: store.getProgression(playerId) });
      }
      if (p === "/api/progression" && req.method === "POST") {
        setPlayerCookie(res, playerId);
        return sendJson(res, 200, { ok: true, playerId, progression: store.saveProgression(await readJsonBody(req), playerId) });
      }
      if (p === "/api/decks" && req.method === "GET") {
        return sendJson(res, 200, { ok: true, decks: store.listDecks(playerId) });
      }
      if (p === "/api/decks" && req.method === "POST") {
        return sendJson(res, 201, { ok: true, deck: store.saveDeck(await readJsonBody(req), playerId) });
      }
      if (p.startsWith("/api/decks/") && req.method === "DELETE") {
        const id = decodeURIComponent(p.slice("/api/decks/".length));
        const deleted = store.deleteDeck(id, playerId);
        return deleted ? sendJson(res, 200, { ok: true, deleted: id }) : sendJson(res, 404, { ok: false, error: "Not found" });
      }
      if (p === "/api/lore" && req.method === "GET") {
        return sendJson(res, 200, { ok: true, ...store.getLore(playerId) });
      }
      if (p === "/api/lore/unlock" && req.method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, ...store.unlockLore(body && body.relicId, playerId) });
      }
      if (p === "/api/lore/cutscene" && req.method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, 200, { ok: true, ...store.markCutsceneSeen(body && body.cutsceneId, playerId) });
      }
      if (p === "/api/scores" && req.method === "GET") {
        return sendJson(res, 200, { ok: true, scores: store.listScores(urlObj.searchParams.get("limit") || "50") });
      }
      if (p === "/api/scores" && req.method === "POST") {
        const body = await readJsonBody(req);
        return sendJson(res, 201, { ok: true, entry: store.addScore({ ...body, playerId }, playerId) });
      }
      if (p === "/api/loop-graph" && req.method === "GET") {
        let snap = null;
        try {
          const snapPath = path.join(__dirname, "lib", "last-swarm-snapshot.json");
          if (fs.existsSync(snapPath)) snap = JSON.parse(fs.readFileSync(snapPath, "utf8"));
        } catch {}
        return sendJson(res, 200, { ok: true, ...loopGraphMod.analyzeLoopGraph(snap) });
      }
      if (p === "/api/balance" && req.method === "GET") {
        if (!cachedBalance) cachedBalance = balanceMod.evaluateBalance();
        return sendJson(res, 200, cachedBalance);
      }
      if (p === "/api/style-audit" && req.method === "GET") {
        return sendJson(res, 200, styleAuditMod.runStyleAudit({ skipDeployCheck: true, skipBalanceSim: true }));
      }

      if (req.method === "GET" || req.method === "HEAD") {
        const target = p === "/" ? "index.html" : decodeURIComponent(p).replace(/^\/+/, "");
        return serveStaticFile(req, res, path.join(PUBLIC_DIR, target));
      }
      return sendJson(res, 404, { ok: false, error: "Not found" });
    } catch (err) {
      return sendJson(res, err && err.statusCode ? err.statusCode : 500, { ok: false, error: String((err && err.message) || err) });
    }
  });

  async function start() {
    await new Promise((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, host, () => {
        server.removeListener("error", reject);
        resolve();
      });
    });
    const addr = server.address();
    return { port: addr ? addr.port : port, host };
  }

  async function stop() {
    await new Promise((resolve) => server.close(resolve));
  }

  return { server, start, stop };
}

if (require.main === module) {
  const app = createBlinkTheEndApp();
  app.start().then(({ host, port }) => {
    console.log(`[blink-the-end] v${PKG_VERSION} listening on http://${host}:${port}/`);
  });
}

module.exports = { createBlinkTheEndApp };
