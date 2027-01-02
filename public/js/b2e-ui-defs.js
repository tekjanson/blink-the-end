(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Declarative B2E v1.3.0 milestone-gated tutorial sequences & unified primary menu screens
  // for Blink the End (replaces legacy Pause, Settings, and More overlays).

  function buildTutorialSequences(isTouchFn) {
    function maybeTarget(selector, anchor) {
      return isTouchFn && isTouchFn() ? { selector: selector, anchor: anchor || "top" } : undefined;
    }

    return [
      {
        id: "first-run",
        title: "Field Briefing",
        steps: [
          {
            id: "move",
            title: "Move [WASD] & Jump [Space]",
            body: "Cross the courtyard to wake the exit beacon.",
            badge: "Basics",
            hints: {
              keyboard: "WASD / Arrows + Space",
              touch: "Left thumb to move, JUMP button",
              gamepad: "Left Stick + A",
            },
            target: maybeTarget("#btnTouchJump", "top"),
            objective: {
              event: "player.move",
              count: 1,
              predicate: function (p) { return Boolean(p && Number(p.dist) >= 80); },
              autoAdvanceMs: 450,
            },
            requireAction: true,
          },
          {
            id: "combo",
            title: "3-Hit Blade Combo [F]",
            body: "Chain slashes - the 3rd hit triggers a heavy finisher.",
            badge: "Combat",
            hints: {
              keyboard: "F / Click",
              touch: "Tap HIT",
              gamepad: "X / Square",
            },
            target: maybeTarget("#btnTouchHit", "top"),
            objective: { event: "combat.slash", count: 3, autoAdvanceMs: 450 },
            requireAction: true,
          },
          {
            id: "doorway",
            title: "Advance to Next Room",
            body: "Fight for loot — or sprint straight past enemies through any open lit doorway.",
            badge: "Goal",
            hints: {
              keyboard: "Walk into lit doorway",
              touch: "Move into lit doorway",
              gamepad: "Move into lit doorway",
            },
            objective: { event: "room.transition", count: 1 },
          },
        ],
      },
      {
        id: "blink-unlock",
        title: "Blink Drive Unlocked",
        steps: [
          {
            id: "blink-exec",
            title: "Hold-to-Aim Blink [Shift]",
            body: "Slash foes until they leak red, then hold BLINK, aim, and release to Execute.",
            badge: "Floor 1 Boss",
            hints: {
              keyboard: "Hold Shift / X, release",
              touch: "Hold & release BLINK",
              gamepad: "Hold RT / B, release",
            },
            target: maybeTarget("#btnTouchBlink", "top"),
            objective: { event: "combat.blink", count: 1, autoAdvanceMs: 500 },
            requireAction: true,
          },
        ],
      },
      {
        id: "glide-unlock",
        title: "Glide Harness Unlocked",
        steps: [
          {
            id: "glide-use",
            title: "Mid-Air Glide",
            body: "Jump and hold JUMP in mid-air to unfold Arthur's canvas wings.",
            badge: "Floor 2 Boss",
            hints: {
              keyboard: "Hold Space mid-air",
              touch: "Hold JUMP mid-air",
              gamepad: "Hold A mid-air",
            },
            target: maybeTarget("#btnTouchJump", "top"),
            objective: { event: "player.glide", count: 1, autoAdvanceMs: 500 },
          },
        ],
      },
      {
        id: "deck-unlock",
        title: "Wetware Deck Unlocked",
        steps: [
          {
            id: "deck-open",
            title: "Open Your Deck",
            body: "Slot maintenance cards to deploy orbiting drones and match tag fusions.",
            badge: "Floor 4 Boss",
            hints: {
              keyboard: "Press K",
              touch: "Tap Deck icon",
              gamepad: "Pause -> Deck",
            },
            objective: { event: "ui.deckOpen", count: 1, autoAdvanceMs: 400 },
          },
        ],
      },
    ];
  }

  function buildMenuScreens(h) {
    var menuMod = h.menuMod;
    return {
      root: {
        id: "root",
        title: "Paused",
        subtitle: "Blink the End",
        badge: h.versionLabel,
        layout: menuMod.LAYOUTS.HUB,
        sections: [
          {
            id: "play",
            items: [
              {
                id: "resume-saved",
                label: "Resume Saved Run",
                emphasis: "primary",
                hidden: function (c) { return c.context.isPlaying() || !c.context.hasSavedRun(); },
                onSelect: h.onResumeSaved,
              },
              {
                id: "resume-play",
                label: "Resume Game",
                emphasis: "primary",
                hidden: function (c) { return !c.context.isPlaying(); },
                onSelect: h.onResumePlay,
              },
              {
                id: "start-new",
                label: "Start New Run",
                emphasis: "secondary",
                hidden: function (c) { return c.context.isPlaying(); },
                onSelect: h.onStartNew,
              },
            ],
          },
          {
            id: "hub",
            layout: "grid",
            items: [
              { id: "nav-loadouts", kind: "submenu", label: "Loadouts & Archives", description: "Deck, Tech, Gear & Lore", target: "loadouts" },
              { id: "nav-settings", kind: "submenu", label: "Settings", description: "Audio, lighting & controls", target: "settings" },
              { id: "nav-world", kind: "submenu", label: "Co-op & Cloud Saves", description: "Online party & cloud saves", target: "world" },
              { id: "replay-tut", label: "How to Play", description: "Controls, icons & field briefing", onSelect: h.onReplayTutorial },
            ],
          },
          {
            id: "session",
            label: "Session",
            layout: "grid",
            items: [
              {
                id: "p-restart",
                label: "Restart Run",
                emphasis: "danger",
                hidden: function (c) { return !c.context.isPlaying(); },
                confirm: { title: "Restart Run?", message: "Current floor progress will be lost.", confirmLabel: "Restart" },
                onSelect: h.onStartNew,
              },
              {
                id: "p-title",
                label: "Save & Title",
                emphasis: "subtle",
                hidden: function (c) { return !c.context.isPlaying(); },
                confirm: { title: "Leave Run?", message: "Save and return to the title screen.", confirmLabel: "Leave" },
                onSelect: h.onReturnTitle,
              },
            ],
          },
        ],
      },
      settings: {
        id: "settings",
        title: "Settings",
        subtitle: "Audio, Display, Controls & Profile",
        layout: menuMod.LAYOUTS.LIST,
        sections: [
          {
            id: "display-audio",
            label: "Audio & Visuals",
            items: [
              { id: "s-vision", kind: "toggle", label: "Dynamic Lighting & Shadows", key: "visionLighting", value: true },
              { id: "s-effects", kind: "toggle", label: "Reduce Combat Effects", key: "reducedEffects", value: false },
              { id: "s-music", kind: "cycle", label: "Music", key: "musicLevel", options: [{ value: "on", label: "Normal" }, { value: "soft", label: "Soft" }, { value: "off", label: "Off" }], value: "on" },
              { id: "s-sfx", kind: "cycle", label: "Sound Effects", key: "sfxLevel", options: [{ value: "normal", label: "Normal" }, { value: "soft", label: "Soft" }, { value: "off", label: "Off" }], value: "normal" },
              { id: "s-voices", kind: "toggle", label: "Character Voices", key: "voices", value: false },
              { id: "s-cutscenes", kind: "toggle", label: "Story Cutscenes", key: "cutscenes", value: true },
            ],
          },
          {
            id: "gameplay-display",
            label: "Gameplay & Display",
            items: [
              { id: "s-tips", kind: "cycle", label: "Tutorial Tips", key: "tipsMode", options: [{ value: "compact", label: "Compact" }, { value: "card", label: "Card" }, { value: "off", label: "Off" }], value: "compact" },
              { id: "s-touch", kind: "cycle", label: "Touch Controls", key: "touchMode", options: [{ value: "auto", label: "Auto" }, { value: "on", label: "On" }, { value: "off", label: "Off" }], value: "auto" },
              { id: "s-orient", kind: "cycle", label: "Screen Orientation", key: "orientation", options: [{ value: "landscape", label: "Landscape" }, { value: "portrait", label: "Portrait" }, { value: "auto", label: "Auto" }], value: "landscape" },
              { id: "s-rule", kind: "cycle", label: "Run Rules", key: "runRule", options: [{ value: "roguelite", label: "Roguelite" }, { value: "retry-floor", label: "Retry Floor" }], value: "roguelite" },
            ],
          },
          {
            id: "experiments", label: "Run Rules · Next Run",
            items: [
              { id: "s-explore", kind: "toggle", key: "exploreBoston", label: "Boston Open Streets", description: "Explore past Steward Tower & Beacon Hill", value: true },
              { id: "s-sell", kind: "toggle", key: "merchantOnly", label: "Sell Only at Merchants", description: "Discard gives no gold elsewhere", value: true },
              { id: "s-earn", kind: "toggle", key: "earnedBlink", label: "Earn Blink Charges", description: "Kills refund a charge. Empty charges recover automatically.", value: true },
            ],
          },
          {
            id: "controls-profile",
            label: "Controls & Profile",
            items: [
              { id: "s-ctrl", label: "Keybinds & Controls", description: "Configure gamepad, keyboard & touch", onSelect: h.onOpenControls },
              { id: "s-ads", kind: "toggle", label: "Fair Intermission Ads", key: "adsEnabled", value: false },
              { id: "s-dev", kind: "toggle", label: "Dev / Tester Mode", key: "devMode", value: false },
              {
                id: "s-reset-week",
                label: "Reset This Week",
                emphasis: "danger",
                confirm: { title: "Reset Weekly Progress?", message: "Clears this week's season deck and boss unlock rank.", confirmLabel: "Reset Week" },
                onSelect: h.onResetWeek,
              },
            ],
          },
        ],
      },
      more: {
        id: "more",
        title: "More Modes & Archives",
        subtitle: "Story, Codex, Modes & Credits",
        layout: menuMod.LAYOUTS.GRID,
        sections: [
          {
            id: "story",
            label: "Story & Archives",
            layout: "grid",
            items: [
              { id: "m-lore", label: "Lore & Story", description: "24 Notes · 11 Chapters", onSelect: h.onOpenLore },
              { id: "m-codex", label: "Machine Codex", description: "Bestiary & weaknesses", onSelect: h.onOpenCodex },
              { id: "m-book", label: "Read The End of Us", description: "Companion novel reader", onSelect: h.onOpenBook },
            ],
          },
          {
            id: "modes",
            label: "Modes & Tools",
            layout: "grid",
            items: [
              { id: "m-deck", label: "Deck Builder", description: "Season & Eternal loadouts", onSelect: h.onOpenDeck },
              { id: "m-boss", label: "Boss Duel", description: "Floor 10 Steward Sanctum", emphasis: "danger", onSelect: h.onBossDuel },
              { id: "m-demo", label: "Live Demo", description: "Watch AI run", onSelect: h.onStartDemo },
              { id: "m-profiler", label: "Demo Profiler", description: "Record human play & train AI", onSelect: h.onOpenProfiler },
              { id: "m-coop", label: "Co-op Party", description: "Waymark multiplayer", onSelect: h.onOpenCoop },
              { id: "m-world", kind: "submenu", label: "Cloud Saves", description: "Drive run snapshots", target: "world" },
              { id: "m-tut", label: "How to Play", description: "Interactive briefing", onSelect: h.onReplayTutorial },
              { id: "m-credits", label: "Credits & Licenses", description: "B2E Engine attribution", onSelect: h.onOpenCredits },
            ],
          },
        ],
      },
      loadouts: {
        id: "loadouts",
        title: "Loadouts & Archives",
        layout: menuMod.LAYOUTS.GRID,
        sections: [
          {
            id: "tools",
            layout: "grid",
            items: [
              { id: "l-deck", label: "Deck", locked: function (c) { return !c.context.hasDeck(); }, lockReason: "F4 Boss", onSelect: h.onOpenDeck },
              { id: "l-tech", label: "Tech", locked: function (c) { return !c.context.hasTech(); }, lockReason: "F5 Boss", onSelect: h.onOpenTech },
              { id: "l-inv", label: "Gear / Inventory", onSelect: h.onOpenInv },
              { id: "l-codex", label: "Machine Codex", onSelect: h.onOpenCodex },
              { id: "l-lore", label: "Story & Lore", onSelect: h.onOpenLore },
              { id: "l-book", label: "Read Novel", onSelect: h.onOpenBook },
              { id: "l-graph", label: "Loop Graph", hidden: function (c) { return !c.context.isDevMode(); }, onSelect: h.onOpenGraph },
              { id: "l-profiler", label: "Demo Profiler", onSelect: h.onOpenProfiler },
            ],
          },
        ],
      },
      world: {
        id: "world",
        title: "Co-op & Cloud Saves",
        layout: menuMod.LAYOUTS.LIST,
        items: [
          { id: "w-coop", label: "Open Co-op Party Drawer", emphasis: "primary", onSelect: h.onOpenCoop },
          { id: "w-save", label: "Save Full Run Snapshot", description: "Host-only cold-storage JSON snapshot", onSelect: h.onSaveWorld },
          { id: "w-load", label: "Load Latest Run Snapshot", description: "Restore full run & Vision Room state", onSelect: h.onLoadWorld },
          {
            id: "w-info",
            kind: "info",
            label: h.getStoreInfoLabel,
          },
        ],
      },
    };
  }

  root.BlinkClient.B2eUiDefs = {
    buildTutorialSequences: buildTutorialSequences,
    buildMenuScreens: buildMenuScreens,
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
