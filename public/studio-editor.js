(function (root) {
  "use strict";

  function createStudioEditor(opts) {
    const container = opts.container;
    const content = opts.content;
    const engine = opts.engine;
    const getSavedPacks = opts.getSavedPacks;
    const savePackToServer = opts.savePackToServer;
    const deletePackFromServer = opts.deletePackFromServer;
    const onPackChanged = opts.onPackChanged || (() => {});
    const onStartMrDataTest = opts.onStartMrDataTest || (() => {});
    const onClose = opts.onClose || (() => {});
    const notify = opts.notify || (() => {});
    const sprites = opts.sprites || null;
    const uploadAssetToServer = opts.uploadAssetToServer || null;
    const ui = root.PocketUI;

    let activeTab = "cartridges";
    let draftPack = content.clone(engine.getPack());
    let selectedWeaponId = (draftPack.config.weapons[0] && draftPack.config.weapons[0].id) || "pulse-smg";
    let selectedHeroId = (draftPack.config.heroes[0] && draftPack.config.heroes[0].id) || "bonk-knight";
    let selectedAssetKey = "boss-mr-data";

    function el(tag, props, children) {
      return ui.el(tag, props, children);
    }

    function makeField(labelText, inputEl, fullWidth = false) {
      return el("div", { className: fullWidth ? "fg-field fg-full" : "fg-field" }, [
        el("label", { className: "fg-label", textContent: labelText }),
        inputEl,
      ]);
    }

    function makeNumInput(val, optsNum = {}) {
      return el("input", {
        type: "number",
        className: "fg-input",
        value: String(val),
        step: optsNum.step != null ? String(optsNum.step) : "any",
        min: optsNum.min != null ? String(optsNum.min) : undefined,
        max: optsNum.max != null ? String(optsNum.max) : undefined,
        "aria-label": optsNum.label || "Numeric value",
      });
    }

    function makeTextInput(val, label) {
      return el("input", {
        type: "text",
        className: "fg-input",
        value: String(val == null ? "" : val),
        "aria-label": label,
      });
    }

    function slugify(str) {
      return String(str || "custom-pack")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 44) || "custom-pack";
    }

    function syncDraftFromEngine() {
      draftPack = content.clone(engine.getPack());
      render();
    }

    function renderCartridgesTab(body) {
      const idIn = makeTextInput(draftPack.id, "Cartridge ID");
      const nameIn = makeTextInput(draftPack.name, "Cartridge Name");
      const descIn = makeTextInput(draftPack.description || "", "Cartridge Description");

      const saveBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-primary",
        textContent: "Save to Pocket Cloud",
        on: {
          click: async () => {
            draftPack.id = slugify(idIn.value);
            draftPack.name = nameIn.value.trim() || "Custom Cartridge";
            draftPack.description = descIn.value.trim() || "Custom Arena Forge cartridge";
            draftPack.builtin = false;
            try {
              const saved = await savePackToServer(draftPack);
              notify(`Saved cartridge "${saved.name}" to Pocket Cloud`);
              engine.applyPackLive(saved);
              onPackChanged(saved);
              render();
            } catch (err) {
              notify(`Save failed: ${err.message}`);
            }
          },
        },
      });

      const cloneBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Clone As Custom",
        on: {
          click: () => {
            draftPack = content.clone(draftPack);
            draftPack.id = slugify(`${draftPack.id}-mod-${Date.now().toString().slice(-3)}`);
            draftPack.name = `${draftPack.name} Mod`;
            draftPack.builtin = false;
            notify(`Cloned as "${draftPack.id}"`);
            render();
          },
        },
      });

      const copyBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Copy Blueprint JSON",
        on: {
          click: async () => {
            await ui.copyTextToClipboard(JSON.stringify(draftPack, null, 2));
            notify("Copied cartridge JSON blueprint");
          },
        },
      });

      const importArea = el("textarea", {
        className: "fg-textarea",
        rows: "3",
        "aria-label": "Paste cartridge JSON blueprint",
      });
      const importBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Import JSON",
        on: {
          click: () => {
            try {
              const parsed = JSON.parse(importArea.value);
              if (!parsed || typeof parsed !== "object" || !parsed.config) {
                throw new Error("Missing config object");
              }
              draftPack = content.buildPack(parsed);
              engine.applyPackLive(draftPack);
              onPackChanged(draftPack);
              notify(`Imported "${draftPack.name}"`);
              render();
            } catch (err) {
              notify(`Invalid JSON: ${err.message}`);
            }
          },
        },
      });

      const packList = el("div", { className: "fg-list" });
      const allPacks = [...content.BUILTIN_PACKS, ...(getSavedPacks() || [])];
      for (const pk of allPacks) {
        const isSaved = !pk.builtin;
        const row = el("div", { className: "fg-pack-row" }, [
          el("div", { className: "fg-pack-meta" }, [
            el("div", { className: "fg-pack-name", textContent: pk.name + (pk.builtin ? " (Built-in)" : " (Cloud)") }),
            el("div", { className: "fg-pack-desc", textContent: pk.description || pk.id }),
          ]),
          el("div", { className: "fg-pack-actions" }, [
            el("button", {
              type: "button",
              className: "pc-btn fg-btn-sm",
              textContent: "Load",
              on: {
                click: () => {
                  draftPack = content.clone(pk);
                  engine.applyPackLive(draftPack);
                  onPackChanged(draftPack);
                  notify(`Loaded "${pk.name}"`);
                  render();
                },
              },
            }),
            isSaved
              ? el("button", {
                  type: "button",
                  className: "pc-btn fg-btn-sm fg-btn-danger",
                  textContent: "Delete",
                  on: {
                    click: async () => {
                      await deletePackFromServer(pk.id);
                      notify(`Deleted "${pk.name}"`);
                      render();
                    },
                  },
                })
              : null,
          ]),
        ]);
        packList.appendChild(row);
      }

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Active Cartridge" }),
        el("div", { className: "fg-grid" }, [
          makeField("Slug ID", idIn),
          makeField("Display Name", nameIn),
          makeField("Description", descIn, true),
        ]),
        el("div", { className: "fg-actions" }, [saveBtn, cloneBtn, copyBtn]),
      ]));

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Cartridge Library" }),
        packList,
      ]));

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Import Cartridge JSON" }),
        importArea,
        el("div", { className: "fg-actions" }, [importBtn]),
      ]));
    }

    function renderRulesTab(body) {
      const r = draftPack.config.rules;
      const arenaW = makeNumInput(r.arenaWidth, { min: 900, max: 3200, step: 40, label: "Arena width" });
      const arenaH = makeNumInput(r.arenaHeight, { min: 640, max: 2400, step: 40, label: "Arena height" });
      const modeSel = el("select", { className: "fg-input", "aria-label": "Default control mode" }, [
        el("option", { value: "single", textContent: "Single-Stick (Auto-Aim)", selected: r.controlMode !== "twin" }),
        el("option", { value: "twin", textContent: "Twin-Stick (Manual Aim)", selected: r.controlMode === "twin" }),
      ]);
      const pSpd = makeNumInput(r.playerSpeed, { min: 150, max: 550, step: 10, label: "Player speed" });
      const eHp = makeNumInput(r.enemyHpScale, { min: 0.25, max: 5, step: 0.05, label: "Enemy HP scale" });
      const eSpd = makeNumInput(r.enemySpeedScale, { min: 0.4, max: 3, step: 0.05, label: "Enemy speed scale" });
      const spawnS = makeNumInput(r.spawnRateScale, { min: 0.3, max: 3.5, step: 0.1, label: "Spawn rate scale" });
      const bonkS = makeNumInput(r.bonkKnockbackScale, { min: 0.4, max: 4.5, step: 0.1, label: "Bonk knockback scale" });
      const slamD = makeNumInput(r.wallSlamDamage, { min: 5, max: 300, step: 5, label: "Wall slam damage" });
      const hitstop = makeNumInput(r.hitstopScale, { min: 0, max: 2.5, step: 0.1, label: "Hitstop scale" });
      const waveDur = makeNumInput(r.waveDurationSec, { min: 10, max: 180, step: 2, label: "Wave duration seconds" });
      const startW = makeNumInput(r.startingWave, { min: 1, max: 20, step: 1, label: "Starting wave" });
      const startS = makeNumInput(r.startingScrap, { min: 0, max: 2000, step: 10, label: "Starting scrap" });

      const applyBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-primary",
        textContent: "Apply Rules Live",
        on: {
          click: () => {
            Object.assign(r, {
              arenaWidth: Number(arenaW.value) || 1680,
              arenaHeight: Number(arenaH.value) || 1120,
              controlMode: modeSel.value,
              playerSpeed: Number(pSpd.value) || 295,
              enemyHpScale: Number(eHp.value) || 1.0,
              enemySpeedScale: Number(eSpd.value) || 1.0,
              spawnRateScale: Number(spawnS.value) || 1.0,
              bonkKnockbackScale: Number(bonkS.value) || 1.0,
              wallSlamDamage: Number(slamD.value) || 32,
              hitstopScale: Number(hitstop.value),
              waveDurationSec: Number(waveDur.value) || 28,
              startingWave: Number(startW.value) || 1,
              startingScrap: Number(startS.value) || 45,
            });
            engine.applyPackLive(draftPack);
            onPackChanged(draftPack);
            notify("Applied live physics & wave rules!");
          },
        },
      });

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Physics, Arena & Pacing" }),
        el("div", { className: "fg-grid" }, [
          makeField("Arena Width", arenaW),
          makeField("Arena Height", arenaH),
          makeField("Default Controls", modeSel, true),
          makeField("Player Speed", pSpd),
          makeField("Enemy HP Mult", eHp),
          makeField("Enemy Speed Mult", eSpd),
          makeField("Spawn Rate Mult", spawnS),
          makeField("Bonk Knockback", bonkS),
          makeField("Wall Slam Dmg", slamD),
          makeField("Hitstop Scale", hitstop),
          makeField("Wave Duration (s)", waveDur),
          makeField("Starting Wave", startW),
          makeField("Starting Scrap", startS),
        ]),
        el("div", { className: "fg-actions" }, [applyBtn]),
      ]));
    }

    function renderWeaponsTab(body) {
      const weps = draftPack.config.weapons || [];
      let w = weps.find((x) => x.id === selectedWeaponId) || weps[0];
      if (!w) return;
      selectedWeaponId = w.id;

      const sel = el("select", {
        className: "fg-input",
        "aria-label": "Select weapon to edit",
        on: {
          change: (ev) => {
            selectedWeaponId = ev.target.value;
            render();
          },
        },
      }, weps.map((item) => el("option", { value: item.id, textContent: item.name, selected: item.id === w.id })));

      const newBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-sm",
        textContent: "+ New Weapon",
        on: {
          click: () => {
            const nid = `custom-gun-${Date.now().toString().slice(-4)}`;
            weps.push({
              id: nid,
              name: "Hyper Blaster",
              type: "ranged",
              damage: 34,
              cooldown: 0.24,
              projectiles: 3,
              spread: 0.28,
              speed: 780,
              range: 620,
              pierce: 2,
              bounces: 2,
              knockback: 210,
              critChance: 0.2,
              color: "#38bdf8",
              price: 36,
              tags: ["ballistic", "tech"],
              description: "Custom forged Arena Forge weapon.",
            });
            selectedWeaponId = nid;
            render();
          },
        },
      });

      const idIn = makeTextInput(w.id, "Weapon ID");
      const nameIn = makeTextInput(w.name, "Weapon name");
      const typeSel = el("select", { className: "fg-input", "aria-label": "Weapon type" },
        ["ranged", "melee", "beam", "orbital", "launcher", "turret"].map((t) =>
          el("option", { value: t, textContent: t, selected: w.type === t })
        )
      );
      const dmgIn = makeNumInput(w.damage, { min: 1, max: 999, step: 1, label: "Damage" });
      const cdIn = makeNumInput(w.cooldown, { min: 0.05, max: 5, step: 0.02, label: "Fire cooldown" });
      const projIn = makeNumInput(w.projectiles, { min: 1, max: 18, step: 1, label: "Projectiles" });
      const spreadIn = makeNumInput(w.spread, { min: 0, max: 3.1, step: 0.05, label: "Spread radians" });
      const pierceIn = makeNumInput(w.pierce, { min: 0, max: 99, step: 1, label: "Pierce count" });
      const bounceIn = makeNumInput(w.bounces, { min: 0, max: 12, step: 1, label: "Wall bounces" });
      const rangeIn = makeNumInput(w.range, { min: 60, max: 1400, step: 20, label: "Weapon range" });
      const kbIn = makeNumInput(w.knockback, { min: 0, max: 1200, step: 15, label: "Knockback force" });
      const critIn = makeNumInput(Math.round((w.critChance || 0.1) * 100), { min: 0, max: 100, step: 2, label: "Crit percent" });
      const colorIn = el("input", { type: "color", className: "fg-input fg-color", value: w.color || "#38bdf8", "aria-label": "Weapon color" });
      const tagsIn = makeTextInput((w.tags || []).join(", "), "Weapon synergy tags");

      function readFormIntoWeapon() {
        w.id = slugify(idIn.value);
        w.name = nameIn.value.trim() || "Custom Weapon";
        w.type = typeSel.value;
        w.damage = Number(dmgIn.value) || 12;
        w.cooldown = Math.max(0.05, Number(cdIn.value) || 0.3);
        w.projectiles = Math.max(1, Math.round(Number(projIn.value) || 1));
        w.spread = Math.max(0, Number(spreadIn.value) || 0);
        w.pierce = Math.max(0, Math.round(Number(pierceIn.value) || 0));
        w.bounces = Math.max(0, Math.round(Number(bounceIn.value) || 0));
        w.range = Math.max(60, Number(rangeIn.value) || 480);
        w.knockback = Math.max(0, Number(kbIn.value) || 80);
        w.critChance = Math.max(0, Math.min(1, (Number(critIn.value) || 10) / 100));
        w.color = colorIn.value || "#38bdf8";
        w.tags = tagsIn.value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
        selectedWeaponId = w.id;
      }

      const updateBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Update in Pack",
        on: {
          click: () => {
            readFormIntoWeapon();
            engine.applyPackLive(draftPack);
            notify(`Updated "${w.name}" in cartridge`);
            render();
          },
        },
      });

      const equipBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-primary",
        textContent: "Equip Now & Test",
        on: {
          click: () => {
            readFormIntoWeapon();
            engine.applyPackLive(draftPack);
            engine.equipCustomWeapon(w, 2);
            notify(`Equipped "${w.name}" Tier II!`);
            render();
          },
        },
      });

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Weapon Forge" }),
        el("div", { className: "fg-row" }, [sel, newBtn]),
        el("div", { className: "fg-grid" }, [
          makeField("ID", idIn),
          makeField("Name", nameIn),
          makeField("Type", typeSel),
          makeField("Color", colorIn),
          makeField("Damage", dmgIn),
          makeField("Cooldown (s)", cdIn),
          makeField("Projectiles", projIn),
          makeField("Spread (rad)", spreadIn),
          makeField("Pierce", pierceIn),
          makeField("Wall Bounces", bounceIn),
          makeField("Range", rangeIn),
          makeField("Knockback", kbIn),
          makeField("Crit %", critIn),
          makeField("Synergy Tags", tagsIn),
        ]),
        el("div", { className: "fg-actions" }, [updateBtn, equipBtn]),
      ]));
    }

    function renderBossAndHeroesTab(body) {
      const heroes = draftPack.config.heroes || [];
      const h = heroes.find((x) => x.id === selectedHeroId) || heroes[0];
      const boss = (draftPack.config.enemies || []).find((e) => e.id === "mr-data");

      const hSel = el("select", {
        className: "fg-input",
        "aria-label": "Select hero to edit",
        on: {
          change: (ev) => {
            selectedHeroId = ev.target.value;
            render();
          },
        },
      }, heroes.map((item) => el("option", { value: item.id, textContent: item.name, selected: h && item.id === h.id })));

      const hHp = makeNumInput(h ? h.stats.maxHp : 110, { min: 30, max: 600, step: 5, label: "Hero max HP" });
      const hSpd = makeNumInput(h ? h.stats.speed : 300, { min: 160, max: 550, step: 5, label: "Hero speed" });
      const hBossDmg = makeNumInput(h ? Math.round((h.stats.bossDamageMult || 1) * 100) : 100, { min: 50, max: 400, step: 5, label: "Hero boss damage percent" });

      const saveHeroBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Apply Hero Tweaks",
        on: {
          click: () => {
            if (!h) return;
            h.stats.maxHp = Number(hHp.value) || 110;
            h.stats.speed = Number(hSpd.value) || 300;
            h.stats.bossDamageMult = (Number(hBossDmg.value) || 100) / 100;
            engine.applyPackLive(draftPack);
            notify(`Updated hero "${h.name}"!`);
          },
        },
      });

      const bHp = makeNumInput(boss ? boss.hp : 3400, { min: 300, max: 30000, step: 100, label: "Mr. Data base HP" });
      const bSpd = makeNumInput(boss ? boss.speed : 118, { min: 40, max: 320, step: 5, label: "Mr. Data speed" });
      const bBul = makeNumInput(boss ? boss.bulletSpeed : 295, { min: 120, max: 700, step: 10, label: "Mr. Data bullet speed" });
      const bP2 = makeNumInput(boss ? Math.round((boss.phase2Threshold || 0.65) * 100) : 65, { min: 25, max: 90, step: 5, label: "Phase 2 threshold percent" });
      const bP3 = makeNumInput(boss ? Math.round((boss.phase3Threshold || 0.30) * 100) : 30, { min: 5, max: 65, step: 5, label: "Phase 3 threshold percent" });
      const bQuip = makeTextInput(boss && boss.quips && boss.quips.spawn ? boss.quips.spawn[0] : "", "Mr. Data intro quip");

      const testBossBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-primary",
        textContent: "Test vs Mr. Data Now",
        on: {
          click: () => {
            if (boss) {
              boss.hp = Number(bHp.value) || 3400;
              boss.speed = Number(bSpd.value) || 118;
              boss.bulletSpeed = Number(bBul.value) || 295;
              boss.phase2Threshold = (Number(bP2.value) || 65) / 100;
              boss.phase3Threshold = (Number(bP3.value) || 30) / 100;
              if (!boss.quips) boss.quips = { spawn: [], phase2: [], phase3: [], defeat: [] };
              if (bQuip.value.trim()) boss.quips.spawn[0] = bQuip.value.trim();
            }
            engine.applyPackLive(draftPack);
            onStartMrDataTest(draftPack);
            notify("Launched instant boss test against Mr. Data!");
          },
        },
      });

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Hero Tuning" }),
        hSel,
        el("div", { className: "fg-grid" }, [
          makeField("Max HP", hHp),
          makeField("Speed", hSpd),
          makeField("Boss Dmg %", hBossDmg),
        ]),
        el("div", { className: "fg-actions" }, [saveHeroBtn]),
      ]));

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "MR. DATA Boss Tuning" }),
        el("div", { className: "fg-grid" }, [
          makeField("Base HP", bHp),
          makeField("Speed", bSpd),
          makeField("Bullet Speed", bBul),
          makeField("Phase 2 @ %", bP2),
          makeField("Phase 3 @ %", bP3),
          makeField("Intro Quip", bQuip, true),
        ]),
        el("div", { className: "fg-actions" }, [testBossBtn]),
      ]));
    }

    function buildAiPrompt(item) {
      if (item.key === "arena-floor") {
        return "Strictly 90-degree overhead orthographic seamless tileable sci-fi arena floor texture matching bold dark comic-ink outlines and painted metallic style. Dark brushed gunmetal plates, muted glowing copper and cyan conduits, rivets, low-mid brightness, zero text.";
      }
      if (item.key === "title-hero") {
        return "Vibrant stylized 2D indie arcade roguelite cover art, bold dark ink outlines, painted metallic and plasma shading, cyber-forge arena heroes battling a towering golden-ivory android mech overlord with three orbiting cyan holographic polyhedron cores, strictly zero text or UI.";
      }
      const orient = item.group === "weapons"
        ? " Oriented strictly horizontally pointing straight to the RIGHT (muzzle/head on right)."
        : "";
      return `Isolated single 2D game sprite for "${item.label}" matching bold dark ink outlines and painted cel shading.${orient} Completely flat uniform solid bright chroma-key green (#00FF00) background, generous empty margin, zero shadow, zero glow halo, zero text or letters.`;
    }

    function renderAssetStudioTab(body) {
      if (!sprites) {
        body.appendChild(el("p", { className: "fg-sub", textContent: "Sprite atlas unavailable." }));
        return;
      }
      const items = sprites.listManifest();
      const selected = items.find((m) => m.key === selectedAssetKey) || items[0];
      selectedAssetKey = selected.key;

      const chromaCheck = el("input", {
        type: "checkbox",
        checked: Boolean(selected.chroma),
        "aria-label": "Auto chroma-key green background",
      });
      const fileIn = el("input", {
        type: "file",
        accept: "image/png,image/jpeg,image/webp",
        className: "fg-input",
        "aria-label": "Upload replacement sprite image",
      });

      const uploadBtn = el("button", {
        type: "button",
        className: "pc-btn fg-btn-primary",
        textContent: "Upload & Swap Live",
        on: {
          click: async () => {
            const file = fileIn.files && fileIn.files[0];
            if (!file) {
              notify("Choose a PNG, JPEG, or WebP image first");
              return;
            }
            if (!uploadAssetToServer) return;
            const reader = new FileReader();
            reader.onload = async () => {
              try {
                const res = await uploadAssetToServer({
                  key: selected.key,
                  dataUrl: String(reader.result || ""),
                  chromaKey: Boolean(chromaCheck.checked),
                });
                sprites.registerCustom(selected.key, res.url);
                notify(`Swapped "${selected.label}" live!`);
                render();
              } catch (err) {
                notify(`Upload failed: ${err.message}`);
              }
            };
            reader.readAsDataURL(file);
          },
        },
      });

      const copyPromptBtn = el("button", {
        type: "button",
        className: "pc-btn",
        textContent: "Copy AI Prompt",
        on: {
          click: async () => {
            await ui.copyTextToClipboard(buildAiPrompt(selected));
            notify(`Copied Nano Banana prompt for ${selected.label}`);
          },
        },
      });

      const previewBox = el("div", { className: "fg-asset-preview" }, [
        el("img", { src: selected.url, alt: selected.label, className: "fg-asset-hero-img" }),
        el("div", { className: "fg-asset-meta" }, [
          el("strong", { textContent: selected.label }),
          el("span", { className: "fg-sub", textContent: `${selected.key} · ${selected.isCustom ? "Custom" : "Built-in"}` }),
          el("label", { className: "fg-check-row" }, [
            chromaCheck,
            el("span", { textContent: "Auto chroma-key #00FF00" }),
          ]),
          fileIn,
          el("div", { className: "fg-actions" }, [uploadBtn, copyPromptBtn]),
        ]),
      ]);

      const grid = el("div", { className: "fg-asset-grid" }, items.map((item) =>
        el("button", {
          type: "button",
          className: item.key === selected.key ? "fg-asset-card selected" : "fg-asset-card",
          on: {
            click: () => {
              selectedAssetKey = item.key;
              render();
            },
          },
        }, [
          el("img", { src: item.url, alt: item.label, className: "fg-asset-thumb" }),
          el("span", { className: "fg-asset-name", textContent: item.label }),
        ])
      ));

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: "Selected Asset Slot" }),
        previewBox,
      ]));

      body.appendChild(el("div", { className: "fg-section" }, [
        el("h3", { textContent: `All Game Sprites (${items.length})` }),
        grid,
      ]));
    }

    function render() {
      if (!container) return;
      container.textContent = "";

      const tabs = [
        { id: "cartridges", label: "Cartridges" },
        { id: "rules", label: "Rules & Physics" },
        { id: "weapons", label: "Weapon Forge" },
        { id: "boss", label: "Heroes & Mr. Data" },
        { id: "assets", label: "Asset Studio" },
      ];

      const header = el("div", { className: "fg-header" }, [
        el("div", {}, [
          el("h2", { className: "fg-title", textContent: "Game Forge Studio" }),
          el("p", { className: "fg-sub", textContent: "Live-mod rules, forge weapons, hot-swap art." }),
        ]),
        el("button", {
          type: "button",
          className: "pc-btn fg-btn-sm",
          textContent: "Close",
          "aria-label": "Close Game Forge Studio",
          on: { click: onClose },
        }),
      ]);

      const tabBar = el("div", { className: "fg-tabs" }, tabs.map((t) =>
        el("button", {
          type: "button",
          className: activeTab === t.id ? "fg-tab active" : "fg-tab",
          textContent: t.label,
          on: {
            click: () => {
              activeTab = t.id;
              render();
            },
          },
        })
      ));

      const body = el("div", { className: "fg-body" });
      if (activeTab === "cartridges") renderCartridgesTab(body);
      else if (activeTab === "rules") renderRulesTab(body);
      else if (activeTab === "weapons") renderWeaponsTab(body);
      else if (activeTab === "assets") renderAssetStudioTab(body);
      else renderBossAndHeroesTab(body);

      container.appendChild(header);
      container.appendChild(tabBar);
      container.appendChild(body);
    }

    render();

    return { render, syncDraftFromEngine, getDraftPack: () => content.clone(draftPack) };
  }

  root.ArenaForgeStudio = { createStudioEditor };
})(typeof globalThis !== "undefined" ? globalThis : this);
