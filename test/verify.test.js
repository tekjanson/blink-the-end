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
    assert.equal(health.version, "3.0.60");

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

    const styleRes = await (await fetch(`${base}/api/style-audit`)).json();
    assert.equal(styleRes.ok, true);
    assert.equal(styleRes.styleScore, 100);
    assert.equal(styleRes.passedCount, styleRes.totalChecks);
    assert.ok(styleRes.passedCount >= 22);
    assert.equal(styleRes.issueCount, 0);
  } finally {
    await app.stop();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
});

test("ships all 12 audited cutscenes, 5 briefing posters, and 4 BGM tracks", () => {
  const pub = path.join(__dirname, "..", "public");
  const videos = content.CUTSCENES.filter((c) => c.videoSrc);
  const briefings = content.CUTSCENES.filter((c) => c.id >= 12);
  assert.equal(videos.length, 12);
  assert.equal(briefings.length, 5);
  for (const cs of videos) {
    const mp4 = path.join(pub, cs.videoSrc.replace(/^\.\//, ""));
    const poster = path.join(pub, (cs.posterSrc || `./assets/${cs.imageKey}.jpg`).replace(/^\.\//, ""));
    assert.ok(fs.existsSync(mp4) && fs.statSync(mp4).size > 100000, `missing mp4: ${mp4}`);
    assert.ok(fs.existsSync(poster) && fs.statSync(poster).size > 10000, `missing poster: ${poster}`);
  }
  for (const bc of briefings) {
    const poster = path.join(pub, bc.posterSrc.replace(/^\.\//, ""));
    assert.ok(fs.existsSync(poster) && fs.statSync(poster).size > 10000, `missing briefing poster: ${poster}`);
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

test("v3.0.60 features: ROOM_HEAL, 4 unique hero kits, and Floors 1-10 story map", () => {
  assert.equal(content.ROOM_HEAL, 8);
  const atkStyles = new Set(content.HEROES.map((h) => h.attackKit && h.attackKit.style));
  assert.equal(atkStyles.size, 4);
  assert.ok(content.FLOOR_STORY_CUTSCENES);
  for (let f = 1; f <= 9; f += 1) {
    assert.equal(typeof content.FLOOR_STORY_CUTSCENES[f], "number");
  }
  for (const r of content.LORE_RELICS) {
    assert.ok(r.author && r.location && r.dateTag);
  }
});

test("build-in-public Android project, builder script & docs are present and secret-free", () => {
  const root = path.join(__dirname, "..");
  const required = [
    "android/app/build.gradle.kts",
    "android/app/src/main/java/tekjanson/blink_the_end/MainActivity.java",
    "scripts/build-android.sh",
    "CHANGELOG.md",
    "CONTRIBUTING.md",
    ".github/workflows/ci-and-pages.yml",
  ];
  for (const rel of required) {
    assert.ok(fs.existsSync(path.join(root, rel)), `missing build-in-public file: ${rel}`);
  }
  const gradleTxt = fs.readFileSync(path.join(root, "android/app/build.gradle.kts"), "utf8");
  assert.ok(!gradleTxt.includes("/home/"), "build.gradle.kts must not hardcode local /home/ paths");
  const javaTxt = fs.readFileSync(path.join(root, "android/app/src/main/java/tekjanson/blink_the_end/MainActivity.java"), "utf8");
  assert.ok(!javaTxt.includes("/home/"), "MainActivity.java must not hardcode local /home/ paths");
  assert.ok(!fs.existsSync(path.join(root, ".cluster")), "standalone repo must never contain .cluster/");
  for (const fn of fs.readdirSync(path.join(root, "android"))) {
    assert.ok(!/\.(jks|keystore|pass)$/.test(fn), `secret file must not exist in android/: ${fn}`);
  }
});
