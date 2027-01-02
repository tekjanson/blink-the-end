(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eDriveWorldStore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  // WebView 74 safe: ES5-compatible syntax only.
  // Optional Google Drive cold-storage JSON world/chunk snapshot persistence +
  // pluggable adapters (memory, localStorage, drive, customHttp) and
  // deterministic <=56 KiB chunk split/reassemble helpers for keepalive unloads.
  // Strictly for JSON world/chunk state — NOT for Drive skinning/content packs.

  var SCHEMA_VERSION = 1, DEFAULT_FOLDER_NAME = "B2E Engine World Snapshots";
  var DEFAULT_MAX_REVISIONS = 5, DEFAULT_MAX_PAYLOAD_BYTES = 2 * 1024 * 1024;
  var MAX_KEEPALIVE_BYTES = 56 * 1024, KEEPALIVE_MAX_BYTES = MAX_KEEPALIVE_BYTES;
  var DEFAULT_DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
  var DEFAULT_DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
  var RLE_ESC = "\u001e";

  function sanitizeId(raw, fallback) {
    var clean = String(raw || "").trim().replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
    return clean || String(fallback || "default");
  }
  function canonicalize(val) {
    if (val === null || val === undefined || typeof val !== "object") return val;
    if (Array.isArray(val)) return val.map(canonicalize);
    var keys = Object.keys(val).sort(), out = {}, i;
    for (i = 0; i < keys.length; i += 1) if (val[keys[i]] !== undefined) out[keys[i]] = canonicalize(val[keys[i]]);
    return out;
  }
  function canonicalStringify(val) { return JSON.stringify(canonicalize(val)); }
  function toHex8(num) { var h = (num >>> 0).toString(16); while (h.length < 8) h = "0" + h; return h; }
  function computeChecksum(val) {
    var str = typeof val === "string" ? val : canonicalStringify(val), h1 = 0x811c9dc5, h2 = 0x01000193, i;
    for (i = 0; i < str.length; i += 1) {
      var c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul ? Math.imul(h1, 0x01000193) : ((h1 * 0x01000193) | 0);
      h2 ^= (c + i) & 0xff; h2 = Math.imul ? Math.imul(h2, 0x85ebca6b) : ((h2 * 0x85ebca6b) | 0);
    }
    return toHex8(h1) + toHex8(h2);
  }
  function utf8ByteLength(str) {
    var s = String(str || "");
    if (typeof Buffer === "function" && typeof Buffer.byteLength === "function") return Buffer.byteLength(s, "utf8");
    if (typeof TextEncoder === "function") { try { return new TextEncoder().encode(s).length; } catch (e) {} }
    var bytes = 0, i;
    for (i = 0; i < s.length; i += 1) {
      var code = s.charCodeAt(i);
      if (code < 0x80) bytes += 1; else if (code < 0x800) bytes += 2;
      else if (code < 0xd800 || code >= 0xe000) bytes += 3; else { i += 1; bytes += 4; }
    }
    return bytes;
  }
  function buildChunkFileName(worldId, chunkId, revision) {
    var r = typeof revision === "number" && revision > 0 ? ("__r" + String(Math.floor(revision))) : "";
    return "b2e-world-" + sanitizeId(worldId, "world") + "__chunk-" + sanitizeId(chunkId, "main") + r + ".json";
  }
  function createMemoryStorage() {
    var map = new Map();
    return {
      getItem: function (k) { return map.has(k) ? map.get(k) : null; },
      setItem: function (k, v) { map.set(k, String(v)); },
      removeItem: function (k) { map.delete(k); },
    };
  }
  function rleCompress(str) {
    var out = [], i = 0, n = str.length;
    while (i < n) {
      var ch = str.charAt(i);
      if (ch === RLE_ESC) { out.push(RLE_ESC + "0;"); i += 1; continue; }
      var run = 1;
      while (i + run < n && str.charAt(i + run) === ch) run += 1;
      if (run >= 6) out.push(RLE_ESC + String(run) + ";" + ch);
      else for (var k = 0; k < run; k += 1) out.push(ch);
      i += run;
    }
    return out.join("");
  }
  function rleDecompress(str) {
    var out = [], i = 0, n = str.length;
    while (i < n) {
      var ch = str.charAt(i);
      if (ch !== RLE_ESC) { out.push(ch); i += 1; continue; }
      var semi = str.indexOf(";", i + 1);
      if (semi < 0) return null;
      var cnt = parseInt(str.slice(i + 1, semi), 10);
      if (!isFinite(cnt) || cnt < 0) return null;
      if (cnt === 0) { out.push(RLE_ESC); i = semi + 1; continue; }
      if (semi + 1 >= n) return null;
      var rep = str.charAt(semi + 1);
      for (var k = 0; k < cnt; k += 1) out.push(rep);
      i = semi + 2;
    }
    return out.join("");
  }
  function sliceUtf8ByBytes(str, startIdx, maxDataBytes) {
    var end = startIdx, bytes = 0, n = str.length;
    while (end < n) {
      var code = str.charCodeAt(end), stepChars = 1, charBytes = 1;
      if (code < 0x80) charBytes = 1; else if (code < 0x800) charBytes = 2;
      else if (code < 0xd800 || code >= 0xe000) charBytes = 3; else { stepChars = 2; charBytes = 4; }
      if (code === 0x22 || code === 0x5c) charBytes += 1;
      else if (code < 0x20) charBytes = 6;
      if (bytes + charBytes > maxDataBytes && end > startIdx) break;
      bytes += charBytes; end += stepChars;
    }
    return end;
  }
  function splitChunkPayload(payload, opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var maxBytes = typeof o.maxBytes === "number" && o.maxBytes >= 256 ? Math.floor(o.maxBytes) : MAX_KEEPALIVE_BYTES;
    var rawJson = typeof payload === "string" ? payload : canonicalStringify(payload);
    var originalBytes = utf8ByteLength(rawJson), checksum = computeChecksum(rawJson);
    var splitId = o.splitId ? sanitizeId(o.splitId, "split") : ("sp-" + checksum);
    var encoding = "raw", encoded = rawJson;
    if (o.compress !== false) {
      var comp = rleCompress(rawJson);
      if (utf8ByteLength(comp) < originalBytes) { encoded = comp; encoding = "rle1"; }
    }
    var encodedBytes = utf8ByteLength(encoded), maxDataBytes = Math.max(64, maxBytes - 220);
    var slices = [], pos = 0;
    if (encoded.length === 0) slices.push("");
    while (pos < encoded.length) {
      var nextPos = sliceUtf8ByBytes(encoded, pos, maxDataBytes);
      if (nextPos <= pos) nextPos = pos + 1;
      slices.push(encoded.slice(pos, nextPos)); pos = nextPos;
    }
    var parts = [], i;
    for (i = 0; i < slices.length; i += 1) {
      parts.push({
        schemaVersion: SCHEMA_VERSION, splitId: splitId, partIndex: i, totalParts: slices.length,
        encoding: encoding, checksum: checksum, partChecksum: computeChecksum(slices[i]), data: slices[i],
      });
    }
    return {
      ok: true, splitId: splitId, totalParts: parts.length, encoding: encoding,
      compressed: encoding === "rle1", originalBytes: originalBytes, encodedBytes: encodedBytes,
      checksum: checksum, maxBytes: maxBytes, parts: parts,
    };
  }
  function reassembleChunkPayload(parts, opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    if (!Array.isArray(parts) || !parts.length) return { ok: false, reason: "invalid-parts" };
    var first = parts[0];
    if (!first || typeof first !== "object" || !first.splitId || !first.totalParts) return { ok: false, reason: "invalid-parts" };
    var splitId = String(first.splitId), totalParts = Math.floor(Number(first.totalParts) || 0);
    var encoding = String(first.encoding || "raw"), expectedChecksum = String(first.checksum || "");
    if (totalParts < 1 || parts.length !== totalParts) return { ok: false, reason: "missing-parts" };
    var ordered = new Array(totalParts), i;
    for (i = 0; i < parts.length; i += 1) {
      var p = parts[i];
      if (!p || String(p.splitId) !== splitId || Number(p.totalParts) !== totalParts) return { ok: false, reason: "split-id-mismatch" };
      var idx = Math.floor(Number(p.partIndex));
      if (!isFinite(idx) || idx < 0 || idx >= totalParts || ordered[idx]) return { ok: false, reason: "missing-parts" };
      if (p.partChecksum && computeChecksum(String(p.data || "")) !== String(p.partChecksum)) return { ok: false, reason: "part-checksum-mismatch", partIndex: idx };
      ordered[idx] = String(p.data || "");
    }
    var joined = ordered.join(""), decoded = encoding === "rle1" ? rleDecompress(joined) : joined;
    if (decoded === null) return { ok: false, reason: "decompress-failed" };
    if (expectedChecksum && computeChecksum(decoded) !== expectedChecksum) return { ok: false, reason: "checksum-mismatch" };
    if (o.rawString) return { ok: true, splitId: splitId, totalParts: totalParts, encoding: encoding, checksum: expectedChecksum, payload: decoded };
    try { return { ok: true, splitId: splitId, totalParts: totalParts, encoding: encoding, checksum: expectedChecksum, payload: JSON.parse(decoded) }; }
    catch (e) { return { ok: false, reason: "json-parse-failed", error: String((e && e.message) || e) }; }
  }
  function escapeDriveQuery(val) { return String(val || "").replace(/\\/g, "\\\\").replace(/'/g, "\\'"); }
  function buildMultipartBody(boundary, meta, jsonBody) {
    return "--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
      JSON.stringify(meta) + "\r\n--" + boundary + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
      jsonBody + "\r\n--" + boundary + "--";
  }

  function createMemoryAdapter(opts) {
    var o = opts && typeof opts === "object" ? opts : {}, store = o.map || new Map();
    function keyOf(worldId, chunkId) { return sanitizeId(worldId, "world") + ":" + sanitizeId(chunkId, "main"); }
    return {
      name: "memory",
      isReady: function () { return Promise.resolve(true); },
      getStatusInfo: function () { return { ready: true, count: store.size }; },
      save: function (worldId, chunkId, envelope) {
        var k = keyOf(worldId, chunkId);
        store.set(k, JSON.parse(JSON.stringify(envelope)));
        return Promise.resolve({ ok: true, fileId: "mem:" + k });
      },
      load: function (worldId, chunkId) {
        var k = keyOf(worldId, chunkId);
        return store.has(k) ? Promise.resolve({ fileId: "mem:" + k, envelope: JSON.parse(JSON.stringify(store.get(k))) }) : Promise.resolve(null);
      },
    };
  }

  function createLocalStorageAdapter(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var storage = o.storage || ((root && root.localStorage) ? root.localStorage : createMemoryStorage());
    var prefix = String(o.prefix || "b2e.adapter.ls.");
    function keyOf(worldId, chunkId) { return prefix + sanitizeId(worldId, "world") + "." + sanitizeId(chunkId, "main"); }
    return {
      name: "localStorage",
      isReady: function () { return Promise.resolve(Boolean(storage)); },
      getStatusInfo: function () { return { ready: Boolean(storage), prefix: prefix }; },
      save: function (worldId, chunkId, envelope) {
        var k = keyOf(worldId, chunkId);
        try { storage.setItem(k, JSON.stringify(envelope)); return Promise.resolve({ ok: true, fileId: "ls:" + k }); }
        catch (e) { return Promise.reject(e); }
      },
      load: function (worldId, chunkId) {
        var k = keyOf(worldId, chunkId);
        try { var raw = storage.getItem(k); return raw ? Promise.resolve({ fileId: "ls:" + k, envelope: JSON.parse(raw) }) : Promise.resolve(null); }
        catch (e) { return Promise.resolve(null); }
      },
    };
  }

  function createDriveAdapter(opts) {
    var o = opts && typeof opts === "object" ? opts : {}, auth = o.auth || null;
    var folderName = String(o.folderName || DEFAULT_FOLDER_NAME), folderId = o.folderId ? String(o.folderId) : "";
    var driveApiBase = String(o.driveApiBase || (auth && auth.apiBase) || DEFAULT_DRIVE_API_BASE).replace(/\/+$/, "");
    var driveUploadBase = String(o.driveUploadBase || (auth && auth.uploadBase) || DEFAULT_DRIVE_UPLOAD_BASE).replace(/\/+$/, "");
    var fileIdByKey = {};
    function getFetch() { return typeof o.fetchImpl === "function" ? o.fetchImpl : ((root && typeof root.fetch === "function") ? root.fetch.bind(root) : null); }
    function authFetch(url, init) {
      if (auth && typeof auth.fetchAuthorized === "function") return auth.fetchAuthorized(url, init);
      var f = getFetch();
      if (!f) return Promise.reject(new Error("fetch unavailable"));
      var tokP = (auth && typeof auth.ensureToken === "function") ? auth.ensureToken() : Promise.resolve(null);
      return tokP.then(function (tok) {
        if (!tok) { var err = new Error("Drive auth token unavailable"); err.code = "AUTH_REQUIRED"; throw err; }
        var nextInit = Object.assign({}, init || {});
        nextInit.headers = Object.assign({}, nextInit.headers || {}, { Authorization: "Bearer " + tok });
        return f(url, nextInit);
      });
    }
    function isReady() {
      if (!auth) return Promise.resolve(false);
      if (typeof auth.ensureToken === "function") return auth.ensureToken().then(Boolean).catch(function () { return false; });
      return Promise.resolve(typeof auth.getCachedToken === "function" ? Boolean(auth.getCachedToken()) : false);
    }
    function ensureFolder() {
      if (folderId) return Promise.resolve(folderId);
      var q = "name = '" + escapeDriveQuery(folderName) + "' and mimeType = 'application/vnd.google-apps.folder' and trashed = false";
      var listUrl = driveApiBase + "/files?q=" + encodeURIComponent(q) + "&fields=" + encodeURIComponent("files(id,name)") + "&pageSize=5";
      return authFetch(listUrl, { method: "GET" }).then(function (r) {
        if (!r || !r.ok) throw new Error("Drive folder lookup HTTP " + String(r ? r.status : 0));
        return r.json();
      }).then(function (d) {
        if (d && Array.isArray(d.files) && d.files.length && d.files[0].id) { folderId = String(d.files[0].id); return folderId; }
        return authFetch(driveApiBase + "/files?fields=id", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: folderName, mimeType: "application/vnd.google-apps.folder", appProperties: { b2eStore: "world-snapshots" } }),
        }).then(function (cr) { if (!cr || !cr.ok) throw new Error("Drive folder create HTTP " + String(cr ? cr.status : 0)); return cr.json(); })
          .then(function (cd) { if (!cd || !cd.id) throw new Error("Drive folder create missing id"); folderId = String(cd.id); return folderId; });
      });
    }
    function findRemoteFile(worldId, cid) {
      var k = worldId + ":" + cid;
      if (fileIdByKey[k]) return Promise.resolve(fileIdByKey[k]);
      var q = "appProperties has { key='b2eWorldId' and value='" + escapeDriveQuery(worldId) + "' } and appProperties has { key='b2eChunkId' and value='" + escapeDriveQuery(cid) + "' } and trashed = false";
      var url = driveApiBase + "/files?q=" + encodeURIComponent(q) + "&fields=" + encodeURIComponent("files(id,name,appProperties,modifiedTime)") + "&pageSize=5";
      return authFetch(url, { method: "GET" }).then(function (r) {
        if (!r || !r.ok) return "";
        return r.json().then(function (d) {
          if (d && Array.isArray(d.files) && d.files.length && d.files[0].id) { fileIdByKey[k] = String(d.files[0].id); return fileIdByKey[k]; }
          return "";
        });
      }).catch(function () { return ""; });
    }
    function save(worldId, cid, envelope, ctx) {
      var existingId = (ctx && ctx.fileId) || fileIdByKey[worldId + ":" + cid] || "", jsonBody = JSON.stringify(envelope);
      var appProps = { b2eWorldId: worldId, b2eChunkId: cid, b2eRevision: String(envelope.revision), b2eChecksum: String(envelope.checksum) };
      return (existingId ? Promise.resolve(existingId) : findRemoteFile(worldId, cid)).then(function (knownId) {
        return ensureFolder().then(function (fid) {
          if (knownId) {
            var patchUrl = driveUploadBase + "/files/" + encodeURIComponent(knownId) + "?uploadType=media&fields=id,modifiedTime";
            return authFetch(patchUrl, { method: "PATCH", headers: { "Content-Type": "application/json; charset=UTF-8" }, body: jsonBody }).then(function (r) {
              if (!r || !r.ok) throw new Error("Drive patch HTTP " + String(r ? r.status : 0));
              return r.json().then(function (d) {
                var outId = (d && d.id) ? String(d.id) : knownId;
                fileIdByKey[worldId + ":" + cid] = outId;
                authFetch(driveApiBase + "/files/" + encodeURIComponent(outId), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ appProperties: appProps }) }).catch(function () {});
                return { ok: true, fileId: outId };
              });
            });
          }
          var boundary = "b2e_snap_" + String(Date.now());
          var body = buildMultipartBody(boundary, { name: buildChunkFileName(worldId, cid, 0), mimeType: "application/json", parents: [fid], appProperties: appProps }, jsonBody);
          return authFetch(driveUploadBase + "/files?uploadType=multipart&fields=id,modifiedTime", {
            method: "POST", headers: { "Content-Type": "multipart/related; boundary=" + boundary }, body: body,
          }).then(function (r) {
            if (!r || !r.ok) throw new Error("Drive create HTTP " + String(r ? r.status : 0));
            return r.json().then(function (d) { if (!d || !d.id) throw new Error("Drive create missing id"); fileIdByKey[worldId + ":" + cid] = String(d.id); return { ok: true, fileId: String(d.id) }; });
          });
        });
      });
    }
    function load(worldId, cid) {
      return findRemoteFile(worldId, cid).then(function (fid) {
        if (!fid) return null;
        return authFetch(driveApiBase + "/files/" + encodeURIComponent(fid) + "?alt=media", { method: "GET" })
          .then(function (r) { return r && r.ok ? r.json().then(function (env) { return { fileId: fid, envelope: env }; }) : null; })
          .catch(function () { return null; });
      });
    }
    function saveKeepalive(worldId, cid, bodyStr, ctx) {
      var tok = (auth && typeof auth.getCachedToken === "function") ? auth.getCachedToken() : null, f = getFetch();
      var fid = (ctx && ctx.fileId) || fileIdByKey[worldId + ":" + cid] || "";
      if (!tok || !f || !fid) return false;
      try {
        f(driveUploadBase + "/files/" + encodeURIComponent(fid) + "?uploadType=media", {
          method: "PATCH", keepalive: true, headers: { Authorization: "Bearer " + tok, "Content-Type": "application/json; charset=UTF-8" }, body: bodyStr,
        }).catch(function () {});
        return true;
      } catch (e) { return false; }
    }
    return {
      name: "drive", isReady: isReady, ensureFolder: ensureFolder, save: save, load: load, saveKeepalive: saveKeepalive,
      getStatusInfo: function () {
        var authSt = (auth && typeof auth.getStatus === "function") ? auth.getStatus() : { signedIn: false };
        return { signedIn: Boolean(authSt.signedIn), folderId: folderId, folderName: folderName };
      },
    };
  }

  function createCustomHttpAdapter(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var baseUrl = String(o.baseUrl || "").replace(/\/+$/, "");
    var baseHeaders = o.headers && typeof o.headers === "object" ? Object.assign({}, o.headers) : {};
    var buildUrl = typeof o.buildUrl === "function" ? o.buildUrl : function (worldId, chunkId) { return baseUrl + "/" + encodeURIComponent(worldId) + "/" + encodeURIComponent(chunkId); };
    function getFetch() { return typeof o.fetchImpl === "function" ? o.fetchImpl : ((root && typeof root.fetch === "function") ? root.fetch.bind(root) : null); }
    function resolveHeaders() {
      var h = Object.assign({ "Content-Type": "application/json; charset=UTF-8" }, baseHeaders);
      if (typeof o.getAuthHeader === "function") { var a = o.getAuthHeader(); if (a) h.Authorization = String(a); }
      return h;
    }
    return {
      name: String(o.name || "custom-http"),
      isReady: function () { return Promise.resolve(Boolean(baseUrl && getFetch())); },
      getStatusInfo: function () { return { ready: Boolean(baseUrl && getFetch()), baseUrl: baseUrl }; },
      save: function (worldId, chunkId, envelope) {
        var f = getFetch(); if (!f || !baseUrl) return Promise.reject(new Error("custom-http adapter not configured"));
        var url = buildUrl(worldId, chunkId);
        return f(url, { method: String(o.saveMethod || "PUT"), headers: resolveHeaders(), body: JSON.stringify(envelope) }).then(function (r) {
          if (!r || !r.ok) throw new Error("HTTP save failed " + String(r ? r.status : 0));
          return { ok: true, fileId: url };
        });
      },
      load: function (worldId, chunkId) {
        var f = getFetch(); if (!f || !baseUrl) return Promise.resolve(null);
        var url = buildUrl(worldId, chunkId);
        return f(url, { method: "GET", headers: resolveHeaders() }).then(function (r) {
          return r && r.ok ? r.json().then(function (env) { return { fileId: url, envelope: env }; }) : null;
        }).catch(function () { return null; });
      },
      saveKeepalive: function (worldId, chunkId, bodyStr) {
        var f = getFetch(); if (!f || !baseUrl) return false;
        try { f(buildUrl(worldId, chunkId), { method: String(o.saveMethod || "PUT"), keepalive: true, headers: resolveHeaders(), body: bodyStr }).catch(function () {}); return true; }
        catch (e) { return false; }
      },
    };
  }

  function createWorldStore(opts) {
    var o = opts || {}, worldId = sanitizeId(o.worldId, "default-world"), engineVersion = String(o.engineVersion || "1.4.0");
    var isHostFn = typeof o.isHost === "function" ? o.isHost : function () { return true; };
    var getPeerIdFn = typeof o.getPeerId === "function" ? o.getPeerId : function () { return "local"; };
    var maxRevisions = typeof o.maxRevisions === "number" && o.maxRevisions >= 1 ? Math.floor(o.maxRevisions) : DEFAULT_MAX_REVISIONS;
    var maxPayloadBytes = typeof o.maxPayloadBytes === "number" && o.maxPayloadBytes > 0 ? Math.floor(o.maxPayloadBytes) : DEFAULT_MAX_PAYLOAD_BYTES;
    var storage = o.storage || ((root && root.localStorage) ? root.localStorage : createMemoryStorage());
    var adapter = o.adapter || createDriveAdapter({ auth: o.auth || null, folderName: o.folderName || DEFAULT_FOLDER_NAME, folderId: o.folderId || "", driveApiBase: o.driveApiBase, driveUploadBase: o.driveUploadBase, fetchImpl: o.fetchImpl });
    var adapterName = String((adapter && adapter.name) || "adapter"), keyPrefix = "b2e.world." + worldId + ".chunk.";
    var lastError = "", fileIdByChunk = {}, dirtySet = {};

    function readLocalRecord(chunkId) {
      var cid = sanitizeId(chunkId, "main");
      try {
        var raw = storage.getItem(keyPrefix + cid);
        if (!raw) return { latest: null, revisions: [], dirtyLocal: false, fileId: "" };
        var p = JSON.parse(raw);
        return { latest: p.latest || null, revisions: Array.isArray(p.revisions) ? p.revisions : [], dirtyLocal: Boolean(p.dirtyLocal), fileId: p.fileId ? String(p.fileId) : "" };
      } catch (e) { return { latest: null, revisions: [], dirtyLocal: false, fileId: "" }; }
    }
    function writeLocalRecord(chunkId, rec) {
      var cid = sanitizeId(chunkId, "main");
      var stored = { latest: rec.latest || null, revisions: Array.isArray(rec.revisions) ? rec.revisions.slice(-maxRevisions) : [], dirtyLocal: Boolean(rec.dirtyLocal), fileId: rec.fileId ? String(rec.fileId) : "" };
      try { storage.setItem(keyPrefix + cid, JSON.stringify(stored)); }
      catch (e) { try { stored.revisions = stored.revisions.slice(-1); storage.setItem(keyPrefix + cid, JSON.stringify(stored)); } catch (e2) {} }
      if (stored.fileId) fileIdByChunk[cid] = stored.fileId;
      if (stored.dirtyLocal) dirtySet[cid] = true; else delete dirtySet[cid];
      return stored;
    }
    function verifyEnvelope(env) { return Boolean(env && typeof env === "object" && env.state !== undefined && env.checksum && computeChecksum(env.state) === String(env.checksum)); }
    function makeEnvelope(cid, parentRev, rawStateJson, checksum, reason) {
      return {
        schemaVersion: SCHEMA_VERSION, engineVersion: engineVersion, worldId: worldId, chunkId: cid,
        revision: parentRev + 1, parentRevision: parentRev, savedAt: new Date().toISOString(),
        savedByPeerId: String(getPeerIdFn() || "local"), reason: String(reason || "checkpoint"),
        checksum: checksum, state: JSON.parse(rawStateJson),
      };
    }
    function isAdapterReady() {
      if (!adapter || typeof adapter.isReady !== "function") return Promise.resolve(Boolean(adapter));
      return Promise.resolve(adapter.isReady()).then(Boolean).catch(function () { return false; });
    }
    function saveChunk(chunkId, state, saveOpts) {
      var sOpts = saveOpts || {}, cid = sanitizeId(chunkId, "main"), localOnly = Boolean(sOpts.localOnly);
      if (!localOnly && !isHostFn()) return Promise.resolve({ ok: false, skipped: true, reason: "not-host", chunkId: cid });
      var rawStateJson = "";
      try { rawStateJson = JSON.stringify(state); } catch (e) { return Promise.resolve({ ok: false, reason: "serialize-error", chunkId: cid, error: String((e && e.message) || e) }); }
      if (utf8ByteLength(rawStateJson) > maxPayloadBytes) return Promise.resolve({ ok: false, reason: "payload-too-large", chunkId: cid, maxPayloadBytes: maxPayloadBytes });
      var checksum = computeChecksum(state), rec = readLocalRecord(cid), currentRev = rec.latest ? (Number(rec.latest.revision) || 0) : 0;
      if (sOpts.expectedRevision !== undefined && sOpts.expectedRevision !== null && currentRev !== Number(sOpts.expectedRevision)) {
        return Promise.resolve({ ok: false, conflict: true, reason: "revision-conflict", chunkId: cid, expectedRevision: Number(sOpts.expectedRevision), actualRevision: currentRev });
      }
      if (!sOpts.force && rec.latest && rec.latest.checksum === checksum && (!rec.dirtyLocal || localOnly)) {
        return Promise.resolve({ ok: true, unchanged: true, source: rec.dirtyLocal ? "local-fallback" : "cached", chunkId: cid, revision: currentRev, checksum: checksum, envelope: rec.latest });
      }
      var envelope = makeEnvelope(cid, currentRev, rawStateJson, checksum, sOpts.reason || "checkpoint");
      var savedLocal = writeLocalRecord(cid, { latest: envelope, revisions: rec.revisions.concat([envelope]), dirtyLocal: !localOnly, fileId: rec.fileId || fileIdByChunk[cid] || "" });
      if (localOnly) return Promise.resolve({ ok: true, source: "local-only", chunkId: cid, revision: envelope.revision, checksum: checksum, envelope: envelope });
      return isAdapterReady().then(function (ready) {
        if (!ready || !adapter || typeof adapter.save !== "function") {
          return { ok: true, source: "local-fallback", dirtyLocal: true, chunkId: cid, revision: envelope.revision, checksum: checksum, envelope: envelope };
        }
        var knownId = savedLocal.fileId || fileIdByChunk[cid] || "";
        return Promise.resolve(adapter.save(worldId, cid, envelope, { fileId: knownId }))
          .then(function (res) {
            var newFileId = (res && res.fileId) ? String(res.fileId) : knownId;
            lastError = "";
            writeLocalRecord(cid, { latest: envelope, revisions: savedLocal.revisions, dirtyLocal: false, fileId: newFileId });
            return { ok: true, source: adapterName, dirtyLocal: false, chunkId: cid, revision: envelope.revision, checksum: checksum, fileId: newFileId, envelope: envelope };
          })
          .catch(function (err) {
            lastError = String((err && err.message) || err);
            return { ok: true, source: "local-fallback", dirtyLocal: true, chunkId: cid, revision: envelope.revision, checksum: checksum, error: lastError, envelope: envelope };
          });
      });
    }
    function saveCheckpoint(chunksMap, cpOpts) {
      var map = chunksMap || {}, keys = Object.keys(map), results = {}, chain = Promise.resolve();
      var optsCopy = Object.assign({}, cpOpts || {}, { reason: (cpOpts && cpOpts.reason) || "checkpoint" });
      keys.forEach(function (cid) { chain = chain.then(function () { return saveChunk(cid, map[cid], optsCopy).then(function (r) { results[cid] = r; }); }); });
      return chain.then(function () { return { ok: true, results: results }; });
    }
    function saveOnUnload(chunkId, state, unloadOpts) {
      var uOpts = unloadOpts || {}, cid = sanitizeId(chunkId, "main");
      if (!isHostFn()) return { ok: false, skipped: true, reason: "not-host", chunkId: cid };
      var rec = readLocalRecord(cid), currentRev = rec.latest ? (Number(rec.latest.revision) || 0) : 0, checksum = computeChecksum(state);
      var envelope = makeEnvelope(cid, currentRev, JSON.stringify(state), checksum, "unload"), fid = rec.fileId || fileIdByChunk[cid] || "";
      writeLocalRecord(cid, { latest: envelope, revisions: rec.revisions.concat([envelope]), dirtyLocal: true, fileId: fid });
      var bodyStr = JSON.stringify(envelope), payloadBytes = utf8ByteLength(bodyStr);
      var keepaliveSent = false, keepaliveSkippedReason = null, partsSent = 0;
      if (adapter && typeof adapter.saveKeepalive === "function") {
        if (payloadBytes > MAX_KEEPALIVE_BYTES) {
          if (uOpts.splitParts) {
            var split = splitChunkPayload(envelope, { maxBytes: MAX_KEEPALIVE_BYTES, compress: uOpts.compress !== false });
            for (var pi = 0; pi < split.parts.length; pi += 1) {
              if (adapter.saveKeepalive(worldId, cid + "__p" + String(pi), JSON.stringify(split.parts[pi]), { fileId: fid, partIndex: pi, totalParts: split.totalParts })) partsSent += 1;
            }
            keepaliveSent = partsSent > 0;
          } else { keepaliveSkippedReason = "payload-too-large"; }
        } else {
          keepaliveSent = Boolean(adapter.saveKeepalive(worldId, cid, bodyStr, { fileId: fid }));
          if (keepaliveSent) partsSent = 1;
        }
      }
      var res = { ok: true, source: keepaliveSent ? "local+keepalive" : "local-fallback", keepaliveSent: keepaliveSent, partsSent: partsSent, payloadBytes: payloadBytes, maxKeepaliveBytes: MAX_KEEPALIVE_BYTES, chunkId: cid, revision: envelope.revision, checksum: checksum, envelope: envelope };
      if (keepaliveSkippedReason) res.keepaliveSkippedReason = keepaliveSkippedReason;
      return res;
    }
    function attachLifecycleHooks(hookOpts) {
      var getDirtyChunks = (hookOpts && typeof hookOpts.getDirtyChunks === "function") ? hookOpts.getDirtyChunks : function () { return {}; };
      if (!root || typeof root.addEventListener !== "function") return function () {};
      function flushAll() {
        if (!isHostFn()) return;
        var chunks = getDirtyChunks() || {}, keys = Object.keys(chunks), i;
        for (i = 0; i < keys.length; i += 1) saveOnUnload(keys[i], chunks[keys[i]]);
      }
      function onVis() { if (root.document && root.document.visibilityState === "hidden") flushAll(); }
      root.addEventListener("pagehide", flushAll);
      if (root.document && typeof root.document.addEventListener === "function") root.document.addEventListener("visibilitychange", onVis);
      return function detach() {
        if (typeof root.removeEventListener === "function") root.removeEventListener("pagehide", flushAll);
        if (root.document && typeof root.document.removeEventListener === "function") root.document.removeEventListener("visibilitychange", onVis);
      };
    }
    function loadChunk(chunkId, loadOpts) {
      var lOpts = loadOpts || {}, cid = sanitizeId(chunkId, "main"), localRec = readLocalRecord(cid);
      var targetRev = lOpts.revision !== undefined && lOpts.revision !== null ? Number(lOpts.revision) : null;
      var localCandidate = localRec.latest, i;
      if (targetRev !== null) {
        localCandidate = null;
        for (i = 0; i < localRec.revisions.length; i += 1) if (Number(localRec.revisions[i].revision) === targetRev) { localCandidate = localRec.revisions[i]; break; }
      }
      if (lOpts.localOnly || targetRev !== null) {
        return Promise.resolve((localCandidate && verifyEnvelope(localCandidate))
          ? { ok: true, source: "local", chunkId: cid, revision: localCandidate.revision, envelope: localCandidate, state: localCandidate.state }
          : { ok: false, reason: localCandidate ? "checksum-mismatch" : "not-found", chunkId: cid });
      }
      return isAdapterReady().then(function (ready) {
        if (!ready || !adapter || typeof adapter.load !== "function") {
          return (localCandidate && verifyEnvelope(localCandidate))
            ? { ok: true, source: "local-fallback", chunkId: cid, revision: localCandidate.revision, envelope: localCandidate, state: localCandidate.state }
            : { ok: false, reason: localCandidate ? "checksum-mismatch" : "not-found", chunkId: cid };
        }
        return Promise.resolve(adapter.load(worldId, cid, { fileId: localRec.fileId || fileIdByChunk[cid] || "" }))
          .catch(function () { return null; })
          .then(function (remote) {
            var env = remote && (remote.envelope || remote.env) ? (remote.envelope || remote.env) : null;
            var validRemote = env && verifyEnvelope(env) ? env : null;
            var validLocal = localCandidate && verifyEnvelope(localCandidate) ? localCandidate : null;
            if (validRemote && (!validLocal || Number(validRemote.revision) >= Number(validLocal.revision))) {
              var nextRevs = localRec.revisions.slice(), exists = false, ri;
              for (ri = 0; ri < nextRevs.length; ri += 1) if (nextRevs[ri].revision === validRemote.revision) { exists = true; break; }
              if (!exists) nextRevs.push(validRemote);
              var rfid = (remote && remote.fileId) ? String(remote.fileId) : (localRec.fileId || "");
              writeLocalRecord(cid, { latest: validRemote, revisions: nextRevs, dirtyLocal: false, fileId: rfid });
              return { ok: true, source: adapterName, chunkId: cid, revision: validRemote.revision, fileId: rfid, envelope: validRemote, state: validRemote.state };
            }
            if (validLocal) return { ok: true, source: "local-fallback", chunkId: cid, revision: validLocal.revision, envelope: validLocal, state: validLocal.state };
            return { ok: false, reason: "not-found", chunkId: cid };
          });
      });
    }
    function listRevisions(chunkId) {
      return readLocalRecord(chunkId).revisions.map(function (env) {
        return { revision: env.revision, parentRevision: env.parentRevision, savedAt: env.savedAt, savedByPeerId: env.savedByPeerId, reason: env.reason, checksum: env.checksum };
      });
    }
    function rollbackChunk(chunkId, targetRevision) {
      var cid = sanitizeId(chunkId, "main"), revs = readLocalRecord(cid).revisions, target = null, i;
      for (i = 0; i < revs.length; i += 1) if (Number(revs[i].revision) === Number(targetRevision)) { target = revs[i]; break; }
      if (!target || !verifyEnvelope(target)) return Promise.resolve({ ok: false, reason: "revision-not-found", chunkId: cid, targetRevision: targetRevision });
      return saveChunk(cid, target.state, { reason: "rollback-to-r" + String(targetRevision), force: true });
    }
    function getStatus() {
      var info = (adapter && typeof adapter.getStatusInfo === "function") ? adapter.getStatusInfo() : {};
      var signedIn = Boolean(info.signedIn), ready = adapterName === "drive" ? signedIn : (info.ready !== false);
      return {
        worldId: worldId, isHost: Boolean(isHostFn()), adapter: adapterName, signedIn: signedIn,
        mode: ready ? (adapterName + "+local") : "local-fallback",
        folderId: info.folderId || "", folderName: info.folderName || String(o.folderName || DEFAULT_FOLDER_NAME),
        maxRevisions: maxRevisions, dirtyChunks: Object.keys(dirtySet), lastError: lastError,
      };
    }
    return {
      saveChunk: saveChunk, saveCheckpoint: saveCheckpoint, saveOnUnload: saveOnUnload,
      attachLifecycleHooks: attachLifecycleHooks, loadChunk: loadChunk, listRevisions: listRevisions,
      rollbackChunk: rollbackChunk, getStatus: getStatus,
      ensureFolder: function () { return (adapter && typeof adapter.ensureFolder === "function") ? adapter.ensureFolder() : Promise.resolve(""); },
    };
  }

  return {
    SCHEMA_VERSION: SCHEMA_VERSION, DEFAULT_FOLDER_NAME: DEFAULT_FOLDER_NAME,
    DEFAULT_MAX_REVISIONS: DEFAULT_MAX_REVISIONS, DEFAULT_MAX_PAYLOAD_BYTES: DEFAULT_MAX_PAYLOAD_BYTES,
    MAX_KEEPALIVE_BYTES: MAX_KEEPALIVE_BYTES, KEEPALIVE_MAX_BYTES: KEEPALIVE_MAX_BYTES,
    utf8ByteLength: utf8ByteLength, sanitizeId: sanitizeId, canonicalStringify: canonicalStringify,
    computeChecksum: computeChecksum, buildChunkFileName: buildChunkFileName,
    splitChunkPayload: splitChunkPayload, reassembleChunkPayload: reassembleChunkPayload,
    createMemoryAdapter: createMemoryAdapter, createLocalStorageAdapter: createLocalStorageAdapter,
    createDriveAdapter: createDriveAdapter, createCustomHttpAdapter: createCustomHttpAdapter,
    createWorldStore: createWorldStore,
  };
});
