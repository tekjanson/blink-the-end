(function (root) {
  "use strict";
  root.BlinkClient = root.BlinkClient || {};
  root.BlinkClient.attachHudLegend = function attachHudLegend(A) {
    const byId = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
    const wrap = byId("hudLegendWrap");
    const btn = byId("btnHudLegend");
    const card = byId("hudLegendCard");
    const btnClose = byId("btnHudLegendClose");
    const valHp = byId("hlValHp");
    const valBlink = byId("hlValBlink");
    const valStrip = byId("hlValStrip");
    const valBlade = byId("hlValBlade");
    const valFlow = byId("hlValFlow");

    let open = false;
    let lastKey = "";

    function updateText(force) {
      if (!open || !A.engine || !A.engine.state) return;
      const g = A.engine.state;
      const blinkUnlocked = A.engine.hasMechanic ? A.engine.hasMechanic("blink") : false;
      const hpNow = (!Number.isFinite(g.hp) || g.hp <= 0) ? 0 : Math.max(1, Math.round(g.hp));
      const hpMax = Math.round(g.maxHp || 1);
      const arm = g.armor || 0;
      const bChg = g.blinkCharges || 0;
      const bMax = g.blinkMaxCharges || 1;
      const bLvl = g.blinkLvl || 1;
      const bDmg = A.engine.getBlinkDmg ? Math.round(A.engine.getBlinkDmg()) : 0;
      const bXp = g.blinkXp || 0;
      const bXpNext = g.blinkXpNext || 16;
      const rMax = A.engine.getBlinkRechargeDur ? A.engine.getBlinkRechargeDur() : 1.6;
      const rPct = bChg >= bMax ? 100 : Math.max(0, Math.min(100, Math.round((1 - (g.blinkRechargeT || 0) / Math.max(0.01, rMax)) * 100)));
      const cLit = (g.slashComboT || 0) > 0 ? ((g.slashCombo || 0) + 1) : 0;
      const bladeDmg = A.engine.getSlashDmg ? Math.round(A.engine.getSlashDmg()) : 0;
      const flow = g.flowStacks || 0;
      const key = `${hpNow}/${hpMax}|${arm}|${blinkUnlocked ? 1 : 0}|${bChg}/${bMax}|${bLvl}|${bDmg}|${bXp}/${bXpNext}|${rPct}|${cLit}|${bladeDmg}|${flow}`;
      if (!force && key === lastKey) return;
      lastKey = key;

      if (valHp) {
        valHp.textContent = `Now ${hpNow}/${hpMax} HP, ARM ${arm}. Red bar = Health; ARM reduces incoming damage.`;
      }
      if (valBlink) {
        valBlink.textContent = blinkUnlocked
          ? `${bChg}/${bMax} ready (LV${bLvl}, ${bDmg} dmg). Hold to aim, release to Execute bleeding foes.`
          : "Locked on Floor 1 — beat Boss 1 to unlock Blink Execute dashes.";
      }
      if (valStrip) {
        valStrip.textContent = blinkUnlocked
          ? `Recharge ${rPct}% (cyan left) refills next charge; XP ${bLvl >= 5 ? "MAX" : `${bXp}/${bXpNext}`} (gold right) levels Blink.`
          : "Unlocks with Blink: cyan left = charge refill, gold right = Blink level XP.";
      }
      if (valBlade) {
        valBlade.textContent = `Combo ${cLit}/3 (${bladeDmg} dmg). 3rd orange pip = heavy finisher. READY bar = swing cooldown.`;
      }
      if (valFlow) {
        valFlow.textContent = flow > 0
          ? `FLOW x${flow} active from Blink Executes (+crit, +speed, +reach).`
          : "Inactive (0). Chain Blink Executes to build +crit, +speed & +reach.";
      }
    }

    function setOpen(next) {
      open = Boolean(next);
      if (card) card.classList.toggle("hidden", !open);
      if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) updateText(true);
    }

    function stopEv(e) {
      if (e && typeof e.stopPropagation === "function") e.stopPropagation();
    }

    if (btn) {
      btn.addEventListener("touchstart", stopEv, { passive: true });
      btn.addEventListener("pointerdown", stopEv);
      btn.addEventListener("click", (e) => {
        stopEv(e);
        if (A.audio && A.audio.unlock) A.audio.unlock();
        setOpen(!open);
      });
    }
    if (btnClose) {
      btnClose.addEventListener("touchstart", stopEv, { passive: true });
      btnClose.addEventListener("pointerdown", stopEv);
      btnClose.addEventListener("click", (e) => {
        stopEv(e);
        setOpen(false);
      });
    }
    if (typeof window !== "undefined") {
      window.addEventListener("keydown", (e) => {
        if (open && (e.key === "Escape" || e.key === "Esc")) {
          setOpen(false);
        }
      });
    }

    A.syncHudLegend = function syncHudLegend(force) {
      if (!wrap || !A.engine || !A.engine.state) return;
      const g = A.engine.state;
      const visible = g.phase === "playing" && !g.demoMode;
      wrap.classList.toggle("hidden", !visible);
      if (!visible) {
        if (open) setOpen(false);
        return;
      }
      const hasTopBar = Boolean(A.mobileTopBar && !A.mobileTopBar.classList.contains("hidden"));
      wrap.classList.toggle("bb-hud-legend-under-topbar", hasTopBar);
      if (open) updateText(Boolean(force));
    };

    A.setHudLegendOpen = setOpen;
    A.isHudLegendOpen = () => open;
  };
})(typeof globalThis !== "undefined" ? globalThis : window);
