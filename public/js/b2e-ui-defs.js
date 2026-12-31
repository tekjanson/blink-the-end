(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};

  // WebView 74 safe: ES5-compatible syntax only (var/function only).
  // Declarative B2E v1.3.0 milestone-gated tutorial sequences & menu screens for Blink the End.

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
            title: "Move & Jump",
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
            title: "3-Hit Blade Combo",
            body: "Chain slashes - the 3rd hit triggers a heavy finisher.",
            badge: "Combat",
            hints: {
              keyboard: "J / Z / Click",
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
            body: "Clear the room and step through the open lit doorway.",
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
            title: "Hold-to-Aim Blink",
            body: "Slash foes until they leak red, then hold BLINK, aim, and release to Execute.",
            badge: "Floor 1 Boss",
            hints: {
              keyboard: "Hold K / Shift, release",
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
              keyboard: "Press D",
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
        title: "Blink the End",
        subtitle: "Quick Command Hub",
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
                onSelect: h.onStartNew,
              },
            ],
          },
          {
            id: "hub",
            layout: "grid",
            items: [
              { id: "nav-settings", kind: "submenu", label: "Settings", description: "Audio, lighting & tips", target: "settings" },
              { id: "nav-loadouts", kind: "submenu", label: "Loadouts & Archives", description: "Deck, Tech & Lore", target: "loadouts" },
              { id: "nav-world", kind: "submenu", label: "Co-op & Cloud Saves", description: "Waymark party & Drive", target: "world" },
              { id: "replay-tut", label: "How to Play", description: "Interactive Field Briefing", onSelect: h.onReplayTutorial },
            ],
          },
        ],
      },
      settings: {
        id: "settings",
        title: "Settings",
        layout: menuMod.LAYOUTS.LIST,
        items: [
          { id: "s-vision", kind: "toggle", label: "2.75D Vision Lighting", key: "visionLighting", value: true },
          { id: "s-music", kind: "cycle", label: "Music", key: "musicLevel", options: [{ value: "on", label: "ON" }, { value: "soft", label: "Soft" }, { value: "off", label: "OFF" }], value: "on" },
          { id: "s-tips", kind: "cycle", label: "Tutorial Tips", key: "tipsMode", options: [{ value: "card", label: "Card" }, { value: "compact", label: "Bubble" }, { value: "off", label: "OFF" }], value: "card" },
          { id: "s-touch", kind: "cycle", label: "Touch Controls", key: "touchMode", options: ["auto", "on", "off"], value: "auto" },
          { id: "s-rule", kind: "cycle", label: "Run Rules", key: "runRule", options: [{ value: "roguelite", label: "Roguelite" }, { value: "retry-floor", label: "Retry Floor" }], value: "roguelite" },
          { id: "s-voices", kind: "toggle", label: "Character Voices", key: "voices", value: false },
          { id: "s-cutscenes", kind: "toggle", label: "Story Cutscenes", key: "cutscenes", value: true },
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
            ],
          },
          {
            id: "session",
            label: "Session",
            items: [
              {
                id: "l-restart",
                label: "Restart Run",
                emphasis: "danger",
                hidden: function (c) { return !c.context.isPlaying(); },
                confirm: { title: "Restart Run?", message: "Current floor progress will be lost.", confirmLabel: "Restart" },
                onSelect: h.onStartNew,
              },
              {
                id: "l-title",
                label: "Return to Title",
                emphasis: "subtle",
                hidden: function (c) { return !c.context.isPlaying(); },
                confirm: { title: "Leave Run?", message: "Return to the title screen.", confirmLabel: "Leave" },
                onSelect: h.onReturnTitle,
              },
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
