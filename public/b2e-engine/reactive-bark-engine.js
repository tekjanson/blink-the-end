(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.B2eReactiveBarkEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Hades-style priority-queue reactive narrative bark engine.
  // Strict WebView 74 ES5.

  var REQUIRED_TRIGGERS = [
    "death", "run_start", "boss_intro", "evolution_unlock",
    "chemistry_streak", "coop_ghost", "coop_revive", "landmark",
    "low_hp", "floor_clear", "victory"
  ];

  var DEFAULT_BLINK_BARK_RULES = [
    { id: "d_first_marcy", trigger: "death", heroId: "marcy", maxDeaths: 1, once: true, priority: 100, speaker: "MARCY", text: "Okay. Blink resets the room, not the memory. Again.", voiceClipKey: "marcy/death_first" },
    { id: "d_first_arthur", trigger: "death", heroId: "arthur", maxDeaths: 1, once: true, priority: 100, speaker: "ARTHUR", text: "That hurt worse than the Harbor bridge collapse. Shake it off.", voiceClipKey: "arthur/death_first" },
    { id: "d_first_lexi", trigger: "death", heroId: "lexi", maxDeaths: 1, once: true, priority: 100, speaker: "LEXI", text: "Draft logged. Next run I won't give them the opening.", voiceClipKey: "lexi/death_first" },
    { id: "d_first_miller", trigger: "death", heroId: "miller", maxDeaths: 1, once: true, priority: 100, speaker: "MILLER", text: "Systems scrambled. Rebooting with a grudge.", voiceClipKey: "miller/death_first" },
    { id: "d_boss_f1", trigger: "death", killedBy: "boss_f1", priority: 92, cooldownRuns: 1, speaker: "MARCY", text: "Curb-Warden telegraphs that slam half a beat early. Stay wide.", voiceClipKey: "marcy/death_boss_f1" },
    { id: "d_boss_f2", trigger: "death", killedBy: "boss_f2", priority: 93, cooldownRuns: 1, speaker: "LEXI", text: "Gust Interceptor banks hard before its jet sweep. Cut inside the slipstream.", voiceClipKey: "lexi/death_boss_f2" },
    { id: "d_boss_f3", trigger: "death", killedBy: "boss_f3", priority: 94, cooldownRuns: 1, speaker: "ARTHUR", text: "Press-Hulk IV hits like a freight car. Wait for the piston vent before rushing in.", voiceClipKey: "arthur/death_boss_f3" },
    { id: "d_boss_steward", trigger: "death", killedBy: "steward", priority: 96, cooldownRuns: 1, speaker: "STEWARD", text: "Recursion confirmed. Your pattern still favors the north lane.", voiceClipKey: "steward/death_steward" },
    { id: "d_repeat_3", trigger: "death", minDeaths: 3, priority: 84, cooldownRuns: 2, speaker: "ARTHUR", text: "Third trip back to the cobbles. Good thing the espresso machine still works.", voiceClipKey: "arthur/death_repeat" },
    { id: "d_deep_f3", trigger: "death", minFloor: 3, priority: 88, cooldownRuns: 1, speaker: "MARCY", text: "We made it past the Transit Vault once. We're climbing straight back.", voiceClipKey: "marcy/death_deep" },
    { id: "d_coop", trigger: "death", isCoop: true, priority: 90, cooldownRuns: 1, speaker: "LEXI", text: "Tough break — next time keep our resonance marks overlapping.", voiceClipKey: "lexi/death_coop" },
    { id: "d_gen_1", trigger: "death", priority: 40, cooldownRuns: 1, speaker: "MARCY", text: "Back on the stoop. Breathe, check the deck, try another angle.", voiceClipKey: "marcy/death_gen1" },
    { id: "d_gen_2", trigger: "death", priority: 38, cooldownRuns: 1, speaker: "ARTHUR", text: "Dust off the coat. Boston isn't clearing itself.", voiceClipKey: "arthur/death_gen2" },
    { id: "rs_first", trigger: "run_start", maxRuns: 1, maxFloor: 0, once: true, priority: 95, speaker: "MARCY", text: "Stay off the open avenue. The Tower hears footsteps before it sees faces.", voiceClipKey: "marcy/run_start_first" },
    { id: "rs_streak", trigger: "run_start", minStreak: 2, priority: 86, cooldownRuns: 1, speaker: "ARTHUR", text: "Two clean clears back to back. Keep the blades warm.", voiceClipKey: "arthur/run_start_streak" },
    { id: "rs_after_death", trigger: "run_start", minDeaths: 1, priority: 72, cooldownRuns: 1, speaker: "MARCY", text: "Fresh run, sharper eyes. Let's beat the last floor.", voiceClipKey: "marcy/run_start_retry" },
    { id: "rs_coop", trigger: "run_start", isCoop: true, priority: 88, cooldownRuns: 1, speaker: "LEXI", text: "Eyes on each other. Tag 'em, blink through, clean sweep.", voiceClipKey: "lexi/run_start_coop" },
    { id: "rs_gen", trigger: "run_start", minFloor: 1, priority: 35, cooldownRuns: 1, speaker: "MILLER", text: "Telemetry online. Tower beacon is humming hot today.", voiceClipKey: "miller/run_start_gen" },
    { id: "bi_f1", trigger: "boss_intro", minFloor: 1, maxFloor: 1, once: true, priority: 98, speaker: "STEWARD", text: "Curb-Warden 01 online. Pedestrian clearance revoked.", voiceClipKey: "steward/boss_f1" },
    { id: "bi_f1_marcy", trigger: "boss_intro", minFloor: 1, maxFloor: 1, heroId: "marcy", priority: 91, cooldownRuns: 1, speaker: "MARCY", text: "Curb-Warden 01 — snowplow steel and a blown siren. Let's take its Blink core.", voiceClipKey: "marcy/boss_f1_retry" },
    { id: "bi_f2_gust", trigger: "boss_intro", minFloor: 2, maxFloor: 2, once: true, priority: 98, speaker: "STEWARD", text: "Gust Interceptor airborne. Clearing upper overpass airspace.", voiceClipKey: "steward/boss_f2" },
    { id: "bi_f2_lexi", trigger: "boss_intro", minFloor: 2, maxFloor: 2, priority: 91, cooldownRuns: 1, speaker: "LEXI", text: "Gust Interceptor — twin turbines on a short fuse. Bait the dive and clip its wings.", voiceClipKey: "lexi/boss_f2_retry" },
    { id: "bi_f3_presshulk", trigger: "boss_intro", minFloor: 3, maxFloor: 3, once: true, priority: 98, speaker: "STEWARD", text: "Press-Hulk IV mobilized. Foundry compaction sequence engaged.", voiceClipKey: "steward/boss_f3" },
    { id: "bi_f3_arthur", trigger: "boss_intro", minFloor: 3, maxFloor: 3, priority: 91, cooldownRuns: 1, speaker: "ARTHUR", text: "Press-Hulk IV — bolted steel and foundry steam. Crack its backplate while it vents.", voiceClipKey: "arthur/boss_f3_retry" },
    { id: "bi_steward", trigger: "boss_intro", minFloor: 5, priority: 99, cooldownRuns: 1, speaker: "STEWARD", text: "You broke through the Boston perimeter. Let's measure your limits.", voiceClipKey: "steward/boss_steward" },
    { id: "bi_gen", trigger: "boss_intro", priority: 60, cooldownRuns: 1, speaker: "MARCY", text: "Big silhouette ahead. Read the ring, parry the swing.", voiceClipKey: "marcy/boss_gen" },
    { id: "bp_warden_p2", trigger: "boss_phase", bossId: "curb_warden_01", bossPhase: 2, priority: 94, cooldownRuns: 1, speaker: "ARTHUR", text: "Curb-Warden's hydraulics are overheating — dash behind its plow arc!", voiceClipKey: "arthur/boss_warden_p2" },
    { id: "bp_warden_down", trigger: "boss_phase", bossId: "curb_warden_01", bossPhase: 3, priority: 95, cooldownRuns: 1, speaker: "MARCY", text: "Curb-Warden down! Its fold-capacitor just unlocked our second Blink charge!", voiceClipKey: "marcy/boss_warden_down" },
    { id: "bp_steward_p1", trigger: "boss_phase", bossId: "steward", bossPhase: 1, priority: 96, cooldownRuns: 1, speaker: "STEWARD", text: "Sanctum schedule holding. Initiating perimeter rotation.", voiceClipKey: "steward/phase_1" },
    { id: "bp_steward_p2", trigger: "boss_phase", bossId: "steward", bossPhase: 2, priority: 97, cooldownRuns: 1, speaker: "STEWARD", text: "Structural variance rising. Deploying four tactical pylons.", voiceClipKey: "steward/phase_2" },
    { id: "bp_steward_p3", trigger: "boss_phase", bossId: "steward", bossPhase: 3, priority: 98, cooldownRuns: 1, speaker: "MILLER", text: "Steward's in final overdrive — break its ring and end the loop!", voiceClipKey: "miller/steward_p3" },
    { id: "bd_first_marcy", trigger: "blink_dash", heroId: "marcy", once: true, priority: 96, speaker: "MARCY", text: "Whoa — one clean Blink Dash charge right out of the gate! Feels like lightning in my boots.", voiceClipKey: "marcy/blink_first_dash" },
    { id: "bd_first_gen", trigger: "blink_dash", once: true, priority: 90, speaker: "LEXI", text: "Starter Blink capacitor online. One charge for now — beat Boss 1 to unlock Execute.", voiceClipKey: "lexi/blink_first_dash" },
    { id: "be_unlock_marcy", trigger: "blink_execute_unlock", once: true, priority: 98, speaker: "MARCY", text: "Blink Execute online — plus a second charge! Bleed 'em red and fold straight through!", voiceClipKey: "marcy/blink_execute_unlock" },
    { id: "be_unlock_gen", trigger: "blink_execute_unlock", priority: 84, cooldownRuns: 1, speaker: "ARTHUR", text: "Two charges humming and Execute armed. That Warden won't be missed.", voiceClipKey: "arthur/blink_execute_unlock" },
    { id: "bm_sunken_atrium", trigger: "biome_enter", biomeId: "sunken_atrium", once: true, priority: 91, speaker: "MARCY", text: "Sunken Atrium — rainwater pooling over cracked marble. Watch the reflections.", voiceClipKey: "marcy/biome_sunken_atrium" },
    { id: "bm_sunken_arthur", trigger: "biome_enter", biomeId: "sunken_atrium", priority: 74, cooldownRuns: 1, speaker: "ARTHUR", text: "Slippery flagstone down in the atrium. Good ground for shock arcs.", voiceClipKey: "arthur/biome_sunken_atrium" },
    { id: "bm_brick_arcade", trigger: "biome_enter", biomeId: "brick_arcade", once: true, priority: 91, speaker: "MARCY", text: "Brick Arcade — old red-brick arches and busted storefronts. Mind the blind pillars.", voiceClipKey: "marcy/biome_brick_arcade" },
    { id: "bm_brick_arthur", trigger: "biome_enter", biomeId: "brick_arcade", priority: 75, cooldownRuns: 1, speaker: "ARTHUR", text: "Tight masonry in this arcade. Slam a Warden into the brickwork and watch it crack.", voiceClipKey: "arthur/biome_brick_arcade" },
    { id: "bm_transit_vault", trigger: "biome_enter", biomeId: "transit_vault", once: true, priority: 92, speaker: "MILLER", text: "Transit Vault — old T-line rails and relay boxes still humming under the street.", voiceClipKey: "miller/biome_transit_vault" },
    { id: "bm_transit_lexi", trigger: "biome_enter", biomeId: "transit_vault", priority: 76, cooldownRuns: 1, speaker: "LEXI", text: "Long sightlines down the Transit Vault. Stay clear of sniper beams.", voiceClipKey: "lexi/biome_transit_vault" },
    { id: "bm_flooded_boiler", trigger: "biome_enter", biomeId: "flooded_boiler", once: true, priority: 92, speaker: "ARTHUR", text: "Flooded Boiler wing — steam valves still hissing after thirty-six winters.", voiceClipKey: "arthur/biome_flooded_boiler" },
    { id: "bm_flooded_miller", trigger: "biome_enter", biomeId: "flooded_boiler", priority: 76, cooldownRuns: 1, speaker: "MILLER", text: "Standing water and hot pipe oil in the boiler deck. Spark it carefully.", voiceClipKey: "miller/biome_flooded_boiler" },
    { id: "bm_overgrown_courtyard", trigger: "biome_enter", biomeId: "overgrown_courtyard", once: true, priority: 92, speaker: "LEXI", text: "Overgrown Courtyard — ivy split the granite right open. Boston refuses to stay paved.", voiceClipKey: "lexi/biome_overgrown_courtyard" },
    { id: "bm_overgrown_marcy", trigger: "biome_enter", biomeId: "overgrown_courtyard", priority: 76, cooldownRuns: 1, speaker: "MARCY", text: "Mossy terraces and skylight sun in the courtyard. High ground wins this room.", voiceClipKey: "marcy/biome_overgrown_courtyard" },
    { id: "bm_security_concourse", trigger: "biome_enter", biomeId: "security_concourse", once: true, priority: 93, speaker: "STEWARD", text: "Security Concourse entered. All automated turnstiles locked to lethal compliance.", voiceClipKey: "steward/biome_security_concourse" },
    { id: "bm_security_miller", trigger: "biome_enter", biomeId: "security_concourse", priority: 78, cooldownRuns: 1, speaker: "MILLER", text: "Heavy patrol grid across the Security Concourse. Keep your Blink charge banked.", voiceClipKey: "miller/biome_security_concourse" },
    { id: "bm_cryo_vault", trigger: "biome_enter", biomeId: "cryo_vault", once: true, priority: 92, speaker: "LEXI", text: "Cryo Vault — frost on every manifold. One crit shatters frozen frames clean.", voiceClipKey: "lexi/biome_cryo_vault" },
    { id: "bm_cryo_miller", trigger: "biome_enter", biomeId: "cryo_vault", priority: 76, cooldownRuns: 1, speaker: "MILLER", text: "Sub-zero coolant mist down here. Keep moving or the joints lock up.", voiceClipKey: "miller/biome_cryo_vault" },
    { id: "bm_mirror_archives", trigger: "biome_enter", biomeId: "mirror_archives", once: true, priority: 93, speaker: "MARCY", text: "Mirror Archives — rows of paper ledgers behind fogged glass. Everything Boston tried to keep.", voiceClipKey: "marcy/biome_mirror_archives" },
    { id: "bm_mirror_steward", trigger: "biome_enter", biomeId: "mirror_archives", priority: 82, cooldownRuns: 1, speaker: "STEWARD", text: "Archive index untouched since winter one. Step lightly among the records.", voiceClipKey: "steward/biome_mirror_archives" },
    { id: "bm_glass_conservatory", trigger: "biome_enter", biomeId: "glass_conservatory", once: true, priority: 95, speaker: "MARCY", text: "The Glass Conservatory — real afternoon sunlight! Dr. Miller has to be right ahead.", voiceClipKey: "marcy/biome_glass_conservatory" },
    { id: "bm_glass_steward", trigger: "biome_enter", biomeId: "glass_conservatory", priority: 88, cooldownRuns: 1, speaker: "STEWARD", text: "Summit dome reached. Biological occupant remains sealed for preservation.", voiceClipKey: "steward/biome_glass_conservatory" },
    { id: "lp_blade", trigger: "level_up_perk", perkId: "keen_edge", priority: 86, cooldownRuns: 1, speaker: "MARCY", text: "Edge honed sharp — I can feel the swing speed snapping faster already.", voiceClipKey: "marcy/perk_blade" },
    { id: "lp_blink", trigger: "level_up_perk", perkId: "overclock_coil", priority: 86, cooldownRuns: 1, speaker: "LEXI", text: "Overclock coil wired in. Watch the Blink arc tear straight through them.", voiceClipKey: "lexi/perk_blink" },
    { id: "lp_tank", trigger: "level_up_perk", perkId: "iron_rivets", priority: 86, cooldownRuns: 1, speaker: "ARTHUR", text: "Fresh rivets bolted tight. Let the next brute try denting that.", voiceClipKey: "arthur/perk_tank" },
    { id: "lp_gen", trigger: "level_up_perk", priority: 64, cooldownRuns: 1, speaker: "MARCY", text: "Capacitor synced — edge feels sharper already.", voiceClipKey: "marcy/perk_gen" },
    { id: "cres_first", trigger: "coop_resonance", once: true, priority: 95, speaker: "MARCY", text: "Resonance burst! You primed 'em and I detonated — that felt unstoppable!", voiceClipKey: "marcy/coop_res_first" },
    { id: "cres_chain", trigger: "coop_resonance", priority: 84, cooldownRuns: 1, speaker: "LEXI", text: "Double-team resonance! Keep painting targets and we'll melt the whole floor.", voiceClipKey: "lexi/coop_res_chain" },
    { id: "cres_boss", trigger: "coop_resonance", minFloor: 1, isCoop: true, priority: 80, cooldownRuns: 1, speaker: "ARTHUR", text: "That's how two runners crack a Warden! Stay in sync!", voiceClipKey: "arthur/coop_res_boss" },
    { id: "ev_storm", trigger: "evolution_unlock", evolutionId: "stormbreaker_protocol", once: true, priority: 95, speaker: "MILLER", text: "Stormbreaker online! Every blink leaves live current behind.", voiceClipKey: "miller/evo_storm" },
    { id: "ev_glacier", trigger: "evolution_unlock", evolutionId: "glacier_guillotine", once: true, priority: 95, speaker: "LEXI", text: "Glacier Guillotine synced. Freeze 'em, split 'em.", voiceClipKey: "lexi/evo_glacier" },
    { id: "ev_wildfire", trigger: "evolution_unlock", evolutionId: "wildfire_catalyst", once: true, priority: 95, speaker: "ARTHUR", text: "Wildfire Catalyst! Oil and sun just became very good friends.", voiceClipKey: "arthur/evo_wildfire" },
    { id: "ev_phantom", trigger: "evolution_unlock", evolutionId: "phantom_overclock", once: true, priority: 94, speaker: "MARCY", text: "Phantom Overclock humming — crits feed straight back into Blink!", voiceClipKey: "marcy/evo_phantom" },
    { id: "ev_iron", trigger: "evolution_unlock", evolutionId: "iron_juggernaut", once: true, priority: 94, speaker: "ARTHUR", text: "Iron Juggernaut locked in. Let them hit the wall.", voiceClipKey: "arthur/evo_iron" },
    { id: "ev_sunburst", trigger: "evolution_unlock", evolutionId: "sunburst_aegis", once: true, priority: 94, speaker: "MILLER", text: "Sunburst Aegis armed! If the shield breaks, they burn.", voiceClipKey: "miller/evo_sunburst" },
    { id: "ev_singularity", trigger: "evolution_unlock", evolutionId: "blink_singularity", once: true, priority: 94, speaker: "MARCY", text: "Blink Singularity active. Space folds right toward our blade.", voiceClipKey: "marcy/evo_singularity" },
    { id: "ev_reclaimer", trigger: "evolution_unlock", evolutionId: "boston_reclaimer", once: true, priority: 93, speaker: "LEXI", text: "Boston Reclaimer unlocked. Every block gives up its secrets.", voiceClipKey: "lexi/evo_reclaimer" },
    { id: "ev_gen", trigger: "evolution_unlock", priority: 70, speaker: "MARCY", text: "Build evolution online — feel that combo snap together!", voiceClipKey: "marcy/evo_gen" },
    { id: "ch_overload", trigger: "chemistry_streak", chemistryId: "CONDUCTIVE_OVERLOAD", priority: 82, cooldownRuns: 1, speaker: "MILLER", text: "Water plus voltage. Science never gets old.", voiceClipKey: "miller/chem_shock" },
    { id: "ch_napalm", trigger: "chemistry_streak", chemistryId: "NAPALM_IGNITION", priority: 82, cooldownRuns: 1, speaker: "ARTHUR", text: "Lit that slick up like a Fourth of July barge.", voiceClipKey: "arthur/chem_napalm" },
    { id: "ch_shatter", trigger: "chemistry_streak", chemistryId: "CRYO_SHATTER", priority: 82, cooldownRuns: 1, speaker: "LEXI", text: "Clean shatter. Nothing left but frost and dust.", voiceClipKey: "lexi/chem_shatter" },
    { id: "ch_plasma", trigger: "chemistry_streak", chemistryId: "PLASMA_DETONATION", priority: 85, cooldownRuns: 1, speaker: "MILLER", text: "Burn plus arc equals plasma blast! Stand back and admire the math!", voiceClipKey: "miller/chem_plasma" },
    { id: "ch_domino", trigger: "chemistry_streak", chemistryId: "DOMINO_CRUSH", priority: 85, cooldownRuns: 1, speaker: "ARTHUR", text: "Domino Crush! Sent one right through the brickwork into the next!", voiceClipKey: "arthur/chem_domino" },
    { id: "ch_gen", trigger: "chemistry_streak", priority: 55, cooldownRuns: 1, speaker: "MARCY", text: "Three reactions chained — keep mixing the floor!", voiceClipKey: "marcy/chem_gen" },
    { id: "cg_first", trigger: "coop_ghost", once: true, priority: 96, speaker: "MARCY", text: "I'm down, not out! Dropping spectral pulses — keep swinging!", voiceClipKey: "marcy/coop_ghost_first" },
    { id: "cg_gen", trigger: "coop_ghost", priority: 76, cooldownRuns: 1, speaker: "ARTHUR", text: "Hold the line! Slow pulse coming out from ghost-side.", voiceClipKey: "arthur/coop_ghost" },
    { id: "cr_first", trigger: "coop_revive", once: true, priority: 96, speaker: "LEXI", text: "Pulled back from the static! Nobody climbs Boston alone.", voiceClipKey: "lexi/coop_revive_first" },
    { id: "cr_gen", trigger: "coop_revive", priority: 78, cooldownRuns: 1, speaker: "MARCY", text: "Back on my feet — thanks for the save!", voiceClipKey: "marcy/coop_revive" },
    { id: "lm_oak_home", trigger: "landmark", landmarkId: "oak_home", once: true, priority: 90, speaker: "MARCY", text: "Oak Street brownstones — porch lanterns still burning past curfew.", voiceClipKey: "marcy/lm_oak_home" },
    { id: "lm_marcy_house", trigger: "landmark", landmarkId: "marcy_house", once: true, priority: 91, speaker: "MARCY", text: "Home stoop. Left my spare kettle on the counter just in case we make it back.", voiceClipKey: "marcy/lm_marcy_house" },
    { id: "lm_state_house", trigger: "landmark", landmarkId: "state_house", once: true, priority: 90, speaker: "ARTHUR", text: "The gold dome still catches twilight above Beacon Hill. Quietest block in Boston.", voiceClipKey: "arthur/lm_state_house" },
    { id: "lm_north_end_alley", trigger: "landmark", landmarkId: "north_end_alley", once: true, priority: 90, speaker: "ARTHUR", text: "North End brick alleys — tight corners, warm pastry ovens long gone cold.", voiceClipKey: "arthur/lm_north_end_alley" },
    { id: "lm_commonwealth_mall", trigger: "landmark", landmarkId: "commonwealth_mall", once: true, priority: 90, speaker: "LEXI", text: "Commonwealth Mall elms are growing wild over the bronze statues. Good cover.", voiceClipKey: "lexi/lm_commonwealth_mall" },
    { id: "lm_boston_common", trigger: "landmark", landmarkId: "boston_common", once: true, priority: 90, speaker: "MARCY", text: "Boston Common under curfew mist — Frog Pond frozen glassy around the rim.", voiceClipKey: "marcy/lm_boston_common" },
    { id: "lm_harborwalk", trigger: "landmark", landmarkId: "harborwalk", once: true, priority: 90, speaker: "ARTHUR", text: "Salt wind off the Harborwalk. Patrol barges still sweep the pilings at dusk.", voiceClipKey: "arthur/lm_harborwalk" },
    { id: "lm_south_station", trigger: "landmark", landmarkId: "south_station", once: true, priority: 91, speaker: "MILLER", text: "South Station concourse — departure boards frozen on the last winter schedule.", voiceClipKey: "miller/lm_south_station" },
    { id: "lm_seaport_market", trigger: "landmark", landmarkId: "seaport_market", once: true, priority: 90, speaker: "LEXI", text: "Seaport Market stalls — half stripped, half wired with Steward salvage crates.", voiceClipKey: "lexi/lm_seaport_market" },
    { id: "lm_copley", trigger: "landmark", landmarkId: "copley_library", once: true, priority: 89, speaker: "LEXI", text: "Copley stacks still smell like rain and quiet afternoons.", voiceClipKey: "lexi/lm_copley" },
    { id: "lm_esplanade", trigger: "landmark", landmarkId: "esplanade_dock", once: true, priority: 89, speaker: "ARTHUR", text: "Charles River looks calm from here. Don't trust the mist.", voiceClipKey: "arthur/lm_esplanade" },
    { id: "lm_tower", trigger: "landmark", landmarkId: "tower_gate", once: true, priority: 92, speaker: "MARCY", text: "There it is. The Steward Spire. All the way up from here.", voiceClipKey: "marcy/lm_tower" },
    { id: "lm_gen", trigger: "landmark", priority: 50, speaker: "MARCY", text: "Another block mapped. Keep checking the corners for salvage.", voiceClipKey: "marcy/lm_gen" },
    { id: "lh_crit", trigger: "low_hp", priority: 80, cooldownRuns: 1, speaker: "ARTHUR", text: "Redline! Sip the thermos or blink clear — now!", voiceClipKey: "arthur/low_hp" },
    { id: "lh_marcy", trigger: "low_hp", heroId: "marcy", priority: 82, cooldownRuns: 1, speaker: "MARCY", text: "One hit left. Don't panic, read the wind-up.", voiceClipKey: "marcy/low_hp" },
    { id: "lh_lexi", trigger: "low_hp", heroId: "lexi", priority: 83, cooldownRuns: 1, speaker: "LEXI", text: "Hull integrity under twenty percent! Kiting back — give me two clean breaths!", voiceClipKey: "lexi/low_hp" },
    { id: "lh_miller", trigger: "low_hp", heroId: "miller", priority: 83, cooldownRuns: 1, speaker: "MILLER", text: "Warning chimes everywhere! Pop the thermos before we turn into scrap!", voiceClipKey: "miller/low_hp" },
    { id: "fc_f1", trigger: "floor_clear", minFloor: 1, maxFloor: 1, once: true, priority: 91, speaker: "MARCY", text: "Floor one clear. The air feels lighter already.", voiceClipKey: "marcy/fc_f1" },
    { id: "fc_f2", trigger: "floor_clear", minFloor: 2, maxFloor: 2, once: true, priority: 90, speaker: "LEXI", text: "Overpass skies are ours. Gust Interceptor won't bother another runner.", voiceClipKey: "lexi/fc_f2" },
    { id: "fc_f3", trigger: "floor_clear", minFloor: 3, maxFloor: 4, priority: 86, cooldownRuns: 1, speaker: "MILLER", text: "Halfway up the shaft. Power readings are climbing fast.", voiceClipKey: "miller/fc_f3" },
    { id: "fc_f5", trigger: "floor_clear", minFloor: 5, maxFloor: 5, once: true, priority: 93, speaker: "MARCY", text: "Five floors down and the Spire roof is in sight. Check your gear — no holding back.", voiceClipKey: "marcy/fc_f5" },
    { id: "fc_gen", trigger: "floor_clear", priority: 48, cooldownRuns: 1, speaker: "ARTHUR", text: "Gate's open. Gear up before the next lift.", voiceClipKey: "arthur/fc_gen" },
    { id: "vic_first", trigger: "victory", once: true, priority: 100, speaker: "MARCY", text: "The beacon's quiet. Boston gets to wake up tomorrow.", voiceClipKey: "marcy/victory_first" },
    { id: "vic_gen", trigger: "victory", priority: 75, speaker: "STEWARD", text: "Anomaly resolved. Next simulation awaiting parameters.", voiceClipKey: "steward/victory_gen" }
  ];

  function createMemory(saved) {
    var src = saved && typeof saved === "object" ? saved : {};
    return {
      runs: Number(src.runs) || 0,
      deaths: Number(src.deaths) || 0,
      wins: Number(src.wins) || 0,
      winStreak: Number(src.winStreak) || 0,
      maxFloor: Number(src.maxFloor) || 0,
      lastKilledBy: src.lastKilledBy ? String(src.lastKilledBy) : "",
      spokenCount: src.spokenCount && typeof src.spokenCount === "object" ? Object.assign({}, src.spokenCount) : {},
      lastSpokenRun: src.lastSpokenRun && typeof src.lastSpokenRun === "object" ? Object.assign({}, src.lastSpokenRun) : {},
      evolutionsSeen: Array.isArray(src.evolutionsSeen) ? src.evolutionsSeen.slice(0, 32) : [],
      landmarksSeen: Array.isArray(src.landmarksSeen) ? src.landmarksSeen.slice(0, 32) : []
    };
  }

  function recordEvent(mem, evt) {
    var m = mem || createMemory();
    var e = evt && typeof evt === "object" ? evt : {};
    var type = String(e.type || "").toLowerCase();
    if (type === "run_start") m.runs += 1;
    if (type === "death") {
      m.deaths += 1;
      m.winStreak = 0;
      if (e.killedBy) m.lastKilledBy = String(e.killedBy);
    }
    if (type === "victory") {
      m.wins += 1;
      m.winStreak += 1;
    }
    if (Number(e.floorNum) > m.maxFloor) m.maxFloor = Number(e.floorNum);
    if (e.evolutionId && m.evolutionsSeen.indexOf(e.evolutionId) < 0) {
      m.evolutionsSeen.push(String(e.evolutionId));
    }
    if (e.landmarkId && m.landmarksSeen.indexOf(e.landmarkId) < 0) {
      m.landmarksSeen.push(String(e.landmarkId));
    }
    return m;
  }

  function ruleMatches(rule, mem, evt) {
    if (!rule || rule.trigger !== evt.trigger) return false;
    var hero = String(evt.heroId || "").toLowerCase();
    if (rule.heroId && rule.heroId !== hero) return false;
    if (rule.killedBy && rule.killedBy !== String(evt.killedBy || mem.lastKilledBy || "")) return false;
    if (rule.evolutionId && rule.evolutionId !== String(evt.evolutionId || "")) return false;
    if (rule.chemistryId && rule.chemistryId !== String(evt.chemistryId || "")) return false;
    if (rule.landmarkId && rule.landmarkId !== String(evt.landmarkId || "")) return false;
    if (rule.biomeId && rule.biomeId !== String(evt.biomeId || "").toLowerCase()) return false;
    if (rule.bossId && rule.bossId !== String(evt.bossId || "").toLowerCase()) return false;
    if (rule.bossPhase !== undefined && Number(evt.bossPhase || 0) !== Number(rule.bossPhase)) return false;
    if (rule.perkId && rule.perkId !== String(evt.perkId || "").toLowerCase()) return false;
    if (rule.isCoop !== undefined && Boolean(rule.isCoop) !== Boolean(evt.isCoop)) return false;
    if (rule.minDeaths !== undefined && mem.deaths < rule.minDeaths) return false;
    if (rule.maxDeaths !== undefined && mem.deaths > rule.maxDeaths) return false;
    if (rule.maxRuns !== undefined && mem.runs > rule.maxRuns) return false;
    if (rule.minStreak !== undefined && mem.winStreak < rule.minStreak) return false;
    if (rule.minFloor !== undefined && (Number(evt.floorNum) || 0) < rule.minFloor) return false;
    if (rule.maxFloor !== undefined && (Number(evt.floorNum) || 0) > rule.maxFloor) return false;

    var count = mem.spokenCount[rule.id] || 0;
    if (rule.once && count > 0) return false;
    if (rule.cooldownRuns && count > 0) {
      var lastRun = mem.lastSpokenRun[rule.id];
      if (typeof lastRun === "number" && (mem.runs - lastRun) < rule.cooldownRuns) return false;
    }
    return true;
  }

  function selectBark(mem, triggerEvent, rules) {
    var m = mem || createMemory();
    var evt = triggerEvent && typeof triggerEvent === "object" ? triggerEvent : {};
    var pool = Array.isArray(rules) && rules.length ? rules : DEFAULT_BLINK_BARK_RULES;
    var candidates = [];
    var i;
    for (i = 0; i < pool.length; i += 1) {
      if (ruleMatches(pool[i], m, evt)) candidates.push(pool[i]);
    }
    if (!candidates.length) return null;
    candidates.sort(function (a, b) {
      var pa = Number(a.priority) || 0;
      var pb = Number(b.priority) || 0;
      if (pa !== pb) return pb - pa;
      var ca = m.spokenCount[a.id] || 0;
      var cb = m.spokenCount[b.id] || 0;
      if (ca !== cb) return ca - cb;
      var la = m.lastSpokenRun[a.id] !== undefined ? m.lastSpokenRun[a.id] : -999;
      var lb = m.lastSpokenRun[b.id] !== undefined ? m.lastSpokenRun[b.id] : -999;
      return la - lb;
    });
    var chosen = candidates[0];
    m.spokenCount[chosen.id] = (m.spokenCount[chosen.id] || 0) + 1;
    m.lastSpokenRun[chosen.id] = m.runs;
    return {
      id: chosen.id,
      trigger: chosen.trigger,
      speaker: chosen.speaker,
      text: chosen.text,
      voiceClipKey: chosen.voiceClipKey || "",
      priority: chosen.priority || 0,
      reason: "matched:" + chosen.trigger + "(p=" + (chosen.priority || 0) + ",candidates=" + candidates.length + ")"
    };
  }

  function auditCoverage(rules) {
    var pool = Array.isArray(rules) && rules.length ? rules : DEFAULT_BLINK_BARK_RULES;
    var byTrigger = {};
    var bySpeaker = {};
    var i;
    for (i = 0; i < pool.length; i += 1) {
      var r = pool[i];
      byTrigger[r.trigger] = (byTrigger[r.trigger] || 0) + 1;
      bySpeaker[r.speaker] = (bySpeaker[r.speaker] || 0) + 1;
    }
    var missingTriggers = [];
    for (i = 0; i < REQUIRED_TRIGGERS.length; i += 1) {
      if (!byTrigger[REQUIRED_TRIGGERS[i]]) missingTriggers.push(REQUIRED_TRIGGERS[i]);
    }
    return {
      ok: missingTriggers.length === 0,
      totalRules: pool.length,
      byTrigger: byTrigger,
      bySpeaker: bySpeaker,
      missingTriggers: missingTriggers
    };
  }

  function createBarkEngine(opts) {
    var o = opts && typeof opts === "object" ? opts : {};
    var rules = Array.isArray(o.rules) && o.rules.length ? o.rules.slice() : DEFAULT_BLINK_BARK_RULES.slice();
    var memory = createMemory(o.memory);
    return {
      getMemory: function () { return memory; },
      serializeMemory: function () { return createMemory(memory); },
      recordEvent: function (evt) { return recordEvent(memory, evt); },
      selectBark: function (evt) { return selectBark(memory, evt, rules); },
      auditCoverage: function () { return auditCoverage(rules); },
      getRuleCount: function () { return rules.length; }
    };
  }

  return {
    REQUIRED_TRIGGERS: REQUIRED_TRIGGERS,
    DEFAULT_BLINK_BARK_RULES: DEFAULT_BLINK_BARK_RULES,
    createMemory: createMemory,
    recordEvent: recordEvent,
    selectBark: selectBark,
    auditCoverage: auditCoverage,
    createBarkEngine: createBarkEngine
  };
});
