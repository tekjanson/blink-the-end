"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { test } = require("node:test");

const { createBlinkTheEndApp } = require("../server");
const balanceMod = require("../lib/balance-model");
const loopGraphMod = require("../lib/loop-graph");
const content = require("../public/game-content");

test("standalone server serves index, health, shared-ui, and HTTP 206 MP4 cutscenes", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "blink-the-end-test-"));
  const app = createBlinkTheEndApp({ port: 0, host: "127.0.0.1", dataDir });
  const { port } = await app.start();
  try {
    const base = `http://127.0.0.1:${port}`;
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.title, "Blink the End");
    assert.equal(health.version, "3.0.2");

    const html = await (await fetch(`${base}/`)).text();
    assert.ok(html.includes("BLINK THE END"));
    assert.ok(html.includes("static-boot.js"));

    const rangeRes = await fetch(`${base}/assets/cutscenes/cutscene-intro.mp4`, {
      headers: { Range: "bytes=0-1023" },
    });
    assert.equal(rangeRes.status, 206);
    assert.equal(rangeRes.headers.get("content-type"), "video/mp4");

    const loreRes = await fetch(`${base}/api/lore/unlock`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ relicId: 1 }),
    });
    assert.equal(loreRes.status, 200);
    const loreData = await (await fetch(`${base}/api/lore`)).json();
    assert.ok(loreData.loreUnlocked.includes(1));
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("ships all 11 audited cutscenes, 11 posters, and 4 BGM tracks", () => {
  const pub = path.join(__dirname, "..", "public");
  assert.equal(content.CUTSCENES.length, 11);
  for (const cs of content.CUTSCENES) {
    const mp4 = path.join(pub, cs.videoSrc.replace(/^\.\//, ""));
    const poster = path.join(pub, (cs.posterSrc || `./assets/${cs.imageKey}.jpg`).replace(/^\.\//, ""));
    assert.ok(fs.existsSync(mp4) && fs.statSync(mp4).size > 100000, `missing mp4: ${mp4}`);
    assert.ok(fs.existsSync(poster) && fs.statSync(poster).size > 10000, `missing poster: ${poster}`);
  }
  for (const name of ["bgm-adventure.mp3", "bgm-boss.mp3", "bgm-mystery.mp3", "bgm-victory.mp3"]) {
    const f = path.join(pub, "assets", "music", name);
    assert.ok(fs.existsSync(f) && fs.statSync(f).size > 50000, `missing bgm: ${f}`);
  }
});

test("balance model and loop graph pass all deterministic checks", () => {
  const bal = balanceMod.evaluateBalance();
  assert.equal(bal.verdict, "BALANCED");
  assert.equal(bal.checks.filter((c) => !c.ok).length, 0);
  const graph = loopGraphMod.analyzeLoopGraph(null);
  assert.ok(graph.funScore >= 80, `unexpected funScore: ${graph.funScore}`);
});

test("ships the complete The End of Us novel (38 sections) in Markdown and JSON", () => {
  const mdPath = path.join(__dirname, "..", "THE-END-OF-US.md");
  const jsonPath = path.join(__dirname, "..", "public", "assets", "book", "the-end-of-us.json");
  assert.ok(fs.existsSync(mdPath));
  assert.ok(fs.existsSync(jsonPath));
  const book = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  assert.equal(book.chapters.length, 38);
  assert.ok(book.totalWords >= 45000);
});
