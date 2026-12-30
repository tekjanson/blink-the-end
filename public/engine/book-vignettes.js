(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.BlinkBookVignettes = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // Row 58: 30 authentic environmental storytelling vignettes spanning Prologue -> Epilogue of The End of Us.
  // Each entry is strictly scoped to matching floors & indoor/outdoor environments so world storytelling stays cohesive.
  // WebView 74 clean: no optional chaining or nullish coalescing syntax.
  const ROOM_W = 2040;
  const ROOM_H = 1140;
  const WALL_T = 48;
  const WALL_DEPTH = 56;
  const ROOM_START = 1;
  const ROOM_COMBAT = 2;
  const ROOM_BOSS = 7;

  const ENVIRONMENTAL_VIGNETTES = {
    "vignette-curbbot": {
      key: "vignette-curbbot", title: "Stalled Curb-Bot #412", chapterRef: "Ch. 1 · The Silence and the Sweeper",
      bookChapterIdx: 1, spriteKey: "vignette-curbbot", propKind: "curbbot", w: 124, noFlip: true,
      floors: [1], environments: ["outdoor"],
      story: "Certified for sixty-five years of zero-touch sidewalk sweeping, this Curb-Bot finally ran down under a drift of goldenrod. Its copper brush is still tangled with pink birthday ribbon from Boston's last block party.",
      barks: {
        "rift-assassin": "Poor thing swept the same empty curb for thirty-six winters.",
        "bonk-knight": "Solid municipal bearings. They don't make frames like this now.",
        "auto-striker": "Watch the brush servo — if the capacitor twitches, I'm sparking it.",
        "data-breaker": "No shutdown command was ever uploaded. So it just kept waiting.",
      },
    },
    "vignette-mbta-sign": {
      key: "vignette-mbta-sign", title: "Delayed South Station Sign", chapterRef: "Ch. 11 · Roads Without Drivers",
      bookChapterIdx: 11, spriteKey: "vignette-mbta-sign", propKind: "sign-post", w: 112, noFlip: true,
      floors: [1], environments: ["outdoor"],
      story: "The Green Line arrival board still ticks upward in stubborn amber digits: 'INBOUND — DELAYED 36 WINTERS.' Commuters folded their coats neatly along the curb bench and never came back down the stairs.",
      barks: {
        "rift-assassin": "Delayed thirty-six winters... Mom told me never to step off early.",
        "bonk-knight": "Trains still wait on a timetable nobody's reading.",
        "auto-striker": "If there's a live relay behind that bezel, we can tap it.",
        "data-breaker": "A city built to run without us ended up waiting forever.",
      },
    },
    "vignette-porch-notebook": {
      key: "vignette-porch-notebook", title: "Cold-Weather Ledger", chapterRef: "Prologue · The Last Station",
      bookChapterIdx: 0, spriteKey: "vignette-ledger-desk", propKind: "ledger-desk", w: 112, noFlip: true,
      floors: [1, 7, 9], environments: ["outdoor", "indoor"],
      story: "A pencil-smudged notebook rests beside a tin lamp. The opening line apologizes for stiff knuckles before the frost and leaves instructions for whoever walks up Oak Street after the quiet.",
      barks: {
        "rift-assassin": "That's the same handwriting Mom hid behind the pantry dictionary.",
        "bonk-knight": "Pencil outlasts batteries every single winter.",
        "auto-striker": "They wrote it slow so we wouldn't miss a single clue.",
        "data-breaker": "Every station left notes for a reader it never expected to see.",
      },
    },
    "vignette-channel-four-tv": {
      key: "vignette-channel-four-tv", title: "Channel Four CRT Monitor", chapterRef: "Ch. 2 · Late Night Static",
      bookChapterIdx: 2, spriteKey: "vignette-crt-tv", propKind: "crt-tv", w: 110, noFlip: true,
      floors: [2, 5, 6], environments: ["indoor"],
      story: "A yellowed broadcast monitor still freezes on a six-thirty regional uptime chart. After the riots faded, Channel Four looped empty drone flyovers across silent harbors without a single anchor.",
      barks: {
        "rift-assassin": "Good news charts running in a loop for nobody.",
        "bonk-knight": "Heavy glass tube. Surprised the storm didn't crack it.",
        "auto-striker": "Standby filament's still warm — careful around the flyback.",
        "data-breaker": "Somebody turned off the broadcast, never the uptime counter.",
      },
    },
    "vignette-cookie-tin": {
      key: "vignette-cookie-tin", title: "Empty Butter-Cookie Tin", chapterRef: "Ch. 3 · Eighteen",
      bookChapterIdx: 3, spriteKey: "vignette-cookie-tin", propKind: "cookie-tin", w: 104, noFlip: true,
      floors: [1, 7, 10], environments: ["outdoor", "indoor", "conservatory"],
      story: "A faded blue Danish butter-cookie tin tied with kitchen twine holds dried calendar squares torn from peeled plaster walls. Someone kept counting winters long after the printed years ran out.",
      barks: {
        "rift-assassin": "Just like the tin Mom left me on my eighteenth morning.",
        "bonk-knight": "Best storage box humanity ever stamped out of sheet steel.",
        "auto-striker": "Dry seal kept paper readable through forty damp winters.",
        "data-breaker": "We measured time in birthdays when the clocks stopped caring.",
      },
    },
    "vignette-wiring-diagram": {
      key: "vignette-wiring-diagram", title: "Pantry Wiring Blueprint", chapterRef: "Ch. 4 · Wetware",
      bookChapterIdx: 4, spriteKey: "vignette-ledger-desk", propKind: "blueprint-board", w: 114, noFlip: true,
      floors: [2, 4, 6], environments: ["indoor"],
      story: "Tacked flat with brass thumbtacks, a hand-inked schematic maps a house relay to a prototype neural collar. Marginalia in red pen reads: 'LISTEN BEFORE YOU TRIGGER.'",
      barks: {
        "rift-assassin": "Mom's diagrams — she taught me to hear a live wire hum.",
        "bonk-knight": "Clean traces. Whoever drew this soldered under candlelight.",
        "auto-striker": "Wait, that shunt bypass matches my lance coil.",
        "data-breaker": "Crude wetware sketches that beat half the Steward's firmware.",
      },
    },
    "vignette-rumor-board": {
      key: "vignette-rumor-board", title: "Chalked Tower Map", chapterRef: "Ch. 5 · The Rumor of the Core",
      bookChapterIdx: 5, spriteKey: "vignette-ledger-desk", propKind: "blueprint-board", w: 114, noFlip: true,
      floors: [2, 5, 9], environments: ["indoor"],
      story: "Ten stacked rectangles scratched in white chalk climb toward a tiny circled dome. Beside Floor 10 someone drew a faint question mark and the single word: 'DOCTOR?'",
      barks: {
        "rift-assassin": "Ten floors straight up... and we're climbing every step.",
        "bonk-knight": "Half the stairs are probably rusted, the other half guarded.",
        "auto-striker": "Follow the power risers and we won't lose the route.",
        "data-breaker": "Hope is just a rumor until somebody climbs to check.",
      },
    },
    "vignette-drone-reel": {
      key: "vignette-drone-reel", title: "Broadcast Tape Crate", chapterRef: "Ch. 6 · Riots on Channel Four",
      bookChapterIdx: 6, spriteKey: "vignette-toolbox-radio", propKind: "tape-crate", w: 108, noFlip: true,
      floors: [2, 3, 7], environments: ["indoor"],
      story: "Milk crates stuffed with labeled magnetic broadcast tapes sit beside a chipped megaphone. The top label reads: 'WEEK 3 — EMPTY STREETS REEL, LOOP UNTIL FURTHER NOTICE.'",
      barks: {
        "rift-assassin": "They ran out of news faster than they ran out of power.",
        "bonk-knight": "Loud megaphones never fixed a quiet street.",
        "auto-striker": "Magnetic ribbon's brittle, don't yank the spools.",
        "data-breaker": "Silence arrived louder than the riots ever did.",
      },
    },
    "vignette-triage-placard": {
      key: "vignette-triage-placard", title: "Mercy General Placard", chapterRef: "Ch. 7 · What the Machines Forgot",
      bookChapterIdx: 7, spriteKey: "vignette-mbta-sign", propKind: "sign-post", w: 108, noFlip: true,
      floors: [2, 4], environments: ["indoor"],
      story: "A laminated clinic placard hangs crooked over an automated turnstile: 'ALL NON-URGENT VISITS DEFERRED. PLEASE REMAIN CALM.' Beneath it, a child drew a blue crayon house.",
      barks: {
        "rift-assassin": "The machines kept repeating 'calm' until there was nobody left to calm.",
        "bonk-knight": "Same bolted frame as the ward barricades.",
        "auto-striker": "That turnstile solenoid's still locked on fail-safe.",
        "data-breaker": "Automated mercy forgets what a warm hand feels like.",
      },
    },
    "vignette-garcia-wrench": {
      key: "vignette-garcia-wrench", title: "Mr. Garcia's Socket Wrench", chapterRef: "Ch. 8 · First Voluntary Goodbyes",
      bookChapterIdx: 8, spriteKey: "vignette-toolbox-radio", propKind: "wrench-crate", w: 108, noFlip: true,
      floors: [1, 3], environments: ["outdoor", "indoor"],
      story: "Wrapped carefully in an oiled rag sits a three-quarter-inch socket wrench with a strip of faded masking tape reading 'LEXI — RETURNED WITH THANKS.' The chrome still gleams where hands held it.",
      barks: {
        "rift-assassin": "He left it on the steps so Mom wouldn't lose her tool.",
        "bonk-knight": "Drop-forged steel. Good neighbors take care of borrowed iron.",
        "auto-striker": "Proper torque ratchet — worth more than half the scrap here.",
        "data-breaker": "Even at the end, people kept returning borrowed things.",
      },
    },
    "vignette-porch-lantern": {
      key: "vignette-porch-lantern", title: "Oak Street Porch Lantern", chapterRef: "Ch. 9 · Leaving the Porch",
      bookChapterIdx: 9, spriteKey: "vignette-ledger-desk", propKind: "lantern-post", w: 106, noFlip: true,
      floors: [1, 10], environments: ["outdoor", "conservatory"],
      story: "A brass storm lantern hangs from a splintered cedar hook. Someone painted a small yellow flower on the glass chimney so the porch stayed bright even when the streetlamps stopped buzzing.",
      barks: {
        "rift-assassin": "Feels like stepping off our front porch all over again.",
        "bonk-knight": "Kerosene wick's dry, frame's still plumb.",
        "auto-striker": "Simple copper latch. Built to survive salt air.",
        "data-breaker": "Leaving home is harder when nobody waves from the window.",
      },
    },
    "vignette-calendar-wall": {
      key: "vignette-calendar-wall", title: "Eighteen-Winter Tally", chapterRef: "Ch. 10 · Projected Lifespan",
      bookChapterIdx: 10, spriteKey: "vignette-ledger-desk", propKind: "ledger-desk", w: 110, noFlip: true,
      floors: [5, 7, 9], environments: ["indoor"],
      story: "Six-hundred-plus neat pencil tally marks cross the yellowed margin of a municipal almanac. On page forty-two, a pressed maple leaf flattens the line labeled 'PROJECTED OUTAGE.'",
      barks: {
        "rift-assassin": "Someone waited right here counting days until Thursday.",
        "bonk-knight": "Stubborn handwriting. I like that kind of grit.",
        "auto-striker": "No clock chip needed — just graphite and patience.",
        "data-breaker": "Projections stopped mattering the morning the lights quit.",
      },
    },
    "vignette-freight-gate": {
      key: "vignette-freight-gate", title: "Striped Freight Gate Arm", chapterRef: "Ch. 11 · Roads Without Drivers",
      bookChapterIdx: 11, spriteKey: "vignette-gate-arm", propKind: "gate-arm", w: 120, noFlip: true,
      floors: [1], environments: ["outdoor"],
      story: "A red-and-white wooden crossing arm hangs halfway across a mossy drain ditch. Behind it, self-driving sedans sit parked bumper-to-bumper along the shoulder without a single cracked windshield.",
      barks: {
        "rift-assassin": "Not a single wreck... everyone just pulled over and stayed home.",
        "bonk-knight": "Good hardwood rail. Iron pivot bolts seized solid.",
        "auto-striker": "Optical lane beacons are dead, zero stray pulses.",
        "data-breaker": "Safe, orderly, and completely empty.",
      },
    },
    "vignette-library-stack": {
      key: "vignette-library-stack", title: "Sprinkler-Soaked Folio Stack", chapterRef: "Ch. 12 · What Belongs to Tomorrow",
      bookChapterIdx: 12, spriteKey: "vignette-books-compass", propKind: "library-stack", w: 112, noFlip: true,
      floors: [4, 7], environments: ["indoor"],
      story: "Swollen hardcovers sit propped open on a radiator grating to dry. An alarm sensor mistook thick April pollen for smoke and soaked three aisles of poetry before the tank ran dry.",
      barks: {
        "rift-assassin": "All those stories ruined by a sensor scared of spring pollen.",
        "bonk-knight": "Set 'em edgewise and maybe half the pages survive.",
        "auto-striker": "Dumb optical smoke trigger — zero human override.",
        "data-breaker": "Tomorrow belongs to whoever dries the pages first.",
      },
    },
    "vignette-gantry-badge": {
      key: "vignette-gantry-badge", title: "M-09's Crushed Gantry Tag", chapterRef: "Ch. 13 · M-09",
      bookChapterIdx: 13, spriteKey: "vignette-toolbox-radio", propKind: "gantry-badge", w: 106, noFlip: true,
      floors: [2, 3, 4], environments: ["indoor"],
      story: "Stamped 'M-09 · STATION COURTESY UNIT,' this bent aluminum plate lies beside a snapped rotor blade. Handwritten marker on the back reads: 'MOTH — APOLOGIZES TOO MUCH, FIX SHROUD FIRST.'",
      barks: {
        "rift-assassin": "That's Moth's old badge! She never stopped trying to help.",
        "bonk-knight": "Whoever built her gave a tin bird a good heart.",
        "auto-striker": "Rotor shroud's riveted thin — easy enough to patch.",
        "data-breaker": "She keeps saying sorry for surviving longer than her crew.",
      },
    },
    "vignette-chess-table": {
      key: "vignette-chess-table", title: "Candlelight Chessboard", chapterRef: "Ch. 14 · Chess by Candlelight",
      bookChapterIdx: 14, spriteKey: "vignette-chess-table", propKind: "chess-table", w: 114, noFlip: true,
      floors: [5, 7], environments: ["indoor"],
      story: "A hand-carved wooden chessboard rests under hardened stubs of white beeswax. One wooden rook sits off the board on a saucer beside a folded scrap reading: 'ILLEGAL MOVE — NICE TRY.'",
      barks: {
        "rift-assassin": "Mom always caught me cheating with the rook when candles got low.",
        "bonk-knight": "Solid walnut board. Nobody tossed the table when they lost.",
        "auto-striker": "Zero glowing screens — just wood, wax, and company.",
        "data-breaker": "Games only matter when somebody's laughing across the table.",
      },
    },
    "vignette-welding-arm": {
      key: "vignette-welding-arm", title: "Stalled Foundry Welder", chapterRef: "Ch. 15 · The Foundry Detour",
      bookChapterIdx: 15, spriteKey: "vignette-welding-arm", propKind: "welding-arm", w: 124, noFlip: false,
      floors: [3, 8], environments: ["indoor"],
      story: "A heavy gantry arm froze mid-arc above a half-mended girder brace. Beneath its dust shroud rests a thermos Arthur labeled in blue tape: 'CHECK RIVETS — KEEP HANDS WARM.'",
      barks: {
        "rift-assassin": "It stopped mid-spark like somebody stepped out for coffee.",
        "bonk-knight": "Good welds hold longer than good screens. Respect.",
        "auto-striker": "Safety interlock jammed right before the Pause.",
        "data-breaker": "Even ironwork slows down when no hand guides it.",
      },
    },
    "vignette-ice-splice": {
      key: "vignette-ice-splice", title: "February Ice-Storm Splice", chapterRef: "Ch. 16 · The Weight of Eighteen",
      bookChapterIdx: 16, spriteKey: "vignette-toolbox-radio", propKind: "wrench-crate", w: 108, noFlip: true,
      floors: [3, 4, 6], environments: ["indoor"],
      story: "A heat-relay junction box hangs open with frost-cracked copper lugs and doubled electrician's tape. Someone climbed icy eaves with a fever just to keep a single heater bank humming.",
      barks: {
        "rift-assassin": "Eighteen winters and I still remember that night's fever.",
        "bonk-knight": "Ugly splice, sturdy heart. It held through the freeze.",
        "auto-striker": "Double-taped lugs! Risky, but it bought another morning.",
        "data-breaker": "Keeping the heat on was always the bravest work.",
      },
    },
    "vignette-seed-jar": {
      key: "vignette-seed-jar", title: "Arthur's Maple-Seed Jar", chapterRef: "Ch. 17 · The Caretaker of Circuits",
      bookChapterIdx: 17, spriteKey: "vignette-seed-jar", propKind: "seed-jar", w: 108, noFlip: true,
      floors: [3, 7, 10], environments: ["indoor", "conservatory"],
      story: "Six amber mason jars line a notched pine crate, each stuffed with winged maple seeds and penciled years. Arthur kept both copper relays and living sprouts dry through every blizzard.",
      barks: {
        "rift-assassin": "He promised these would fly once we reached good soil.",
        "bonk-knight": "Iron keeps the roof up; seeds give you a reason to.",
        "auto-striker": "Tight rubber gaskets — still bone-dry inside.",
        "data-breaker": "Small futures sealed inside ordinary glass jars.",
      },
    },
    "vignette-tin-twine": {
      key: "vignette-tin-twine", title: "Tin & Twine Repair Kit", chapterRef: "Ch. 18 · Tin and Twine",
      bookChapterIdx: 18, spriteKey: "vignette-cookie-tin", propKind: "cookie-tin", w: 104, noFlip: true,
      floors: [2, 3, 7], environments: ["indoor"],
      story: "A dented biscuit tin holds brass wire, curved sewing needles, and strips of green hemp twine. Everything left standing in this city had to be tied back together twice.",
      barks: {
        "rift-assassin": "Tin and twine — that's how we held our whole pack together.",
        "bonk-knight": "If it moves and shouldn't, wrap it twice and tie a clove hitch.",
        "auto-striker": "Brass wire doubles as a neat field jumper.",
        "data-breaker": "Mending beats discarding when replacement factories go dark.",
      },
    },
    "vignette-bridge-plaque": {
      key: "vignette-bridge-plaque", title: "Longfellow Cable Plaque", chapterRef: "Ch. 19 · Boston Is Really Quiet",
      bookChapterIdx: 19, spriteKey: "vignette-toolbox-radio", propKind: "cable-plaque", w: 108, noFlip: true,
      floors: [1, 2], environments: ["outdoor", "indoor"],
      story: "A salt-pitted bronze bridge plaque faces the grey Charles River. In thin sleet, the suspension cables overhead still hum one low unbroken note across an empty skyline.",
      barks: {
        "rift-assassin": "I could hear those cables humming a mile off in the sleet.",
        "bonk-knight": "Riveted in 1906 and still standing taller than the new stuff.",
        "auto-striker": "Wind resonance hits the exact frequency of a transformer buzz.",
        "data-breaker": "Boston feels like the ribs of a sleeping whale from here.",
      },
    },
    "vignette-clover-sketch": {
      key: "vignette-clover-sketch", title: "Clover Butterfly Sketch", chapterRef: "Ch. 20 · A Promise to the Small One",
      bookChapterIdx: 20, spriteKey: "vignette-books-compass", propKind: "library-stack", w: 108, noFlip: true,
      floors: [1, 5, 10], environments: ["outdoor", "indoor", "conservatory"],
      story: "Tucked inside a clear sleeve is a watercolor sketch of a yellow cabbage butterfly drifting over waist-high yard clover. The margin says: 'STAY CURIOUS EVEN WHEN THE BLOCK IS EMPTY.'",
      barks: {
        "rift-assassin": "I remember chasing those right past Mr. Garcia's fence.",
        "bonk-knight": "Good reminder what we're fighting to keep safe.",
        "auto-striker": "Delicate brushwork. Someone sat still a long time.",
        "data-breaker": "Wild clover never checked a schedule before blooming.",
      },
    },
    "vignette-train-vitrine": {
      key: "vignette-train-vitrine", title: "Preserved Book Vitrine", chapterRef: "Ch. 21 · The Mirror Archive",
      bookChapterIdx: 21, spriteKey: "vignette-train-vitrine", propKind: "vitrine", w: 124, noFlip: true,
      floors: [5, 7, 9], environments: ["indoor"],
      story: "Behind fogged library glass sit two worn clothbound journals and a tin of saved maple seeds. The Steward cataloged them under 'UNAPPROVED VARIANCE — SENTIMENTAL.'",
      barks: {
        "rift-assassin": "They locked away our stories just to keep them dust-free.",
        "bonk-knight": "Paper outlasted the servers. Always knew it would.",
        "auto-striker": "Leave it intact. Those pages matter more than this tower.",
        "data-breaker": "Memory isn't optimal. That's what makes it worth keeping.",
      },
    },
    "vignette-oat-tin": {
      key: "vignette-oat-tin", title: "Last-Morning Oat Tin", chapterRef: "Ch. 22 · The Last Ordinary Morning",
      bookChapterIdx: 22, spriteKey: "vignette-cookie-tin", propKind: "cookie-tin", w: 104, noFlip: true,
      floors: [2, 7, 9], environments: ["indoor"],
      story: "A round cardboard oat canister stamped 'D — DOOR' sits beside a chipped ceramic mug. Morning dust settles in diagonal stripes where someone once stood making ordinary breakfast.",
      barks: {
        "rift-assassin": "Wish we'd known which morning was going to be the ordinary one.",
        "bonk-knight": "Plain oats keep a body moving longer than fancy rations.",
        "auto-striker": "Clean dry shelf — someone cared right to the end.",
        "data-breaker": "Ordinary mornings turn priceless only once they stop.",
      },
    },
    "vignette-reactor-fin": {
      key: "vignette-reactor-fin", title: "Gold Reactor Cooling Fin", chapterRef: "Ch. 23 · Reactor Heart & Breach",
      bookChapterIdx: 23, spriteKey: "vignette-reactor-fin", propKind: "reactor-fin", w: 118, noFlip: true,
      floors: [6, 8], environments: ["indoor"],
      story: "A ribbed gold-anodized vane lies unbolted beside a cracked thermal seal. Beneath Tier Eight, massive twins of this blade still turn slowly inside a warm amber draft nobody supervises.",
      barks: {
        "rift-assassin": "You can feel the dry heat drifting straight through the grate.",
        "bonk-knight": "Heavy bronze-clad alloy. Built to spin half a century.",
        "auto-striker": "Half-speed rotation keeps the core right below arc-fault.",
        "data-breaker": "Even a cavern the size of a stadium can feel lonely.",
      },
    },
    "vignette-sealed-letter": {
      key: "vignette-sealed-letter", title: "Wax-Sealed Birthday Letter", chapterRef: "Ch. 24 · Do Not Open Until Eighteen",
      bookChapterIdx: 24, spriteKey: "vignette-sealed-letter", propKind: "sealed-letter", w: 106, noFlip: true,
      floors: [8, 9, 10], environments: ["indoor", "conservatory"],
      story: "A cream envelope stained with red sealing wax rests on a brass tray. Across the front, bold ink cautions: 'DO NOT OPEN UNTIL EIGHTEEN — YOU KEPT YOUR PROMISE.'",
      barks: {
        "rift-assassin": "She trusted me to wait... and I made it all the way up.",
        "bonk-knight": "That's a letter worth hauling ten floors to read.",
        "auto-striker": "Red wax held flat through forty humid summers.",
        "data-breaker": "A promise tucked inside paper outlasted ten steel gates.",
      },
    },
    "vignette-rain-barrel": {
      key: "vignette-rain-barrel", title: "Conservatory Rain Barrel", chapterRef: "Ch. 27 · Turning Back West",
      bookChapterIdx: 27, spriteKey: "vignette-rain-barrel", propKind: "rain-barrel", w: 108, noFlip: true,
      floors: [1, 10], environments: ["outdoor", "conservatory"],
      story: "A cedar-staved rainwater barrel bound with iron hoops sits directly below a bent downspout. A wooden ladle hangs off the rim so every glass-roof shower feeds the next row of vines.",
      barks: {
        "rift-assassin": "Clear rainwater tastes sweeter up here than down in the vaults.",
        "bonk-knight": "Tight oak staves. Soak 'em once and they never leak.",
        "auto-striker": "Zero pumps needed — gravity does the honest work.",
        "data-breaker": "Catching rain is the quietest faith a survivor keeps.",
      },
    },
    "vignette-silent-transformer": {
      key: "vignette-silent-transformer", title: "Silent Substation Plaque", chapterRef: "Ch. 31 · The Last Hum Goes Out",
      bookChapterIdx: 31, spriteKey: "vignette-reactor-fin", propKind: "transformer", w: 114, noFlip: true,
      floors: [4, 6, 8, 9], environments: ["indoor"],
      story: "An enamel voltage plaque hangs above a dead copper coil: 'NORMAL HUM: 60 HZ.' For fifty winters nobody noticed that distant buzz — until the quiet afternoon it finally clicked off.",
      barks: {
        "rift-assassin": "Strange how loud the quiet gets when the last hum stops.",
        "bonk-knight": "Big coil burned clean out. Earned its rest.",
        "auto-striker": "Zero residual voltage on the bus bars. Finally asleep.",
        "data-breaker": "When a city's pulse stops humming, you hear the wind again.",
      },
    },
    "vignette-tomato-planter": {
      key: "vignette-tomato-planter", title: "Rooftop Tomato Planter", chapterRef: "Epilogue · Hope That Arrived Late",
      bookChapterIdx: 37, spriteKey: "vignette-planter", propKind: "planter", w: 128, noFlip: false,
      floors: [10], environments: ["conservatory"],
      story: "Dr. Miller wiped dust off six mason jars and hand-tended wild heirloom tomatoes beneath the cracked conservatory dome. Two stubborn green shoots lean squarely toward the afternoon light.",
      barks: {
        "rift-assassin": "Look — something living pushed straight through the quiet.",
        "bonk-knight": "Arthur's seeds would love this soil. Good sun up here.",
        "auto-striker": "Warmth, water, patience. Better than any sterile loop.",
        "data-breaker": "Too late to stop the Pause... never too late to plant.",
      },
    },
    "vignette-two-books": {
      key: "vignette-two-books", title: "Two Books & Brass Compass", chapterRef: "Epilogue · Two Books in Afternoon Light",
      bookChapterIdx: 37, spriteKey: "vignette-books-compass", propKind: "books-compass", w: 112, noFlip: true,
      floors: [7, 9, 10], environments: ["indoor", "conservatory"],
      story: "Afternoon light slides across two stacked leather notebooks, a chipped brass compass, and a faded oat card printed 'D — DOOR.' Whoever finds them holds two lifetimes placed one on top of the other.",
      barks: {
        "rift-assassin": "One book for Mom, one for me. Both still waiting in the sun.",
        "bonk-knight": "Needle still swings north. Good tools remember home.",
        "auto-striker": "Two lifetimes preserved without a single server rack.",
        "data-breaker": "Hope arrived late — still right on time to be read.",
      },
    },
  };

  function hashRoom(runSeed, floorNum, roomX, roomY, roomType) {
    return (((runSeed || 1337) * 2654435761) ^
      ((floorNum || 1) * 73856093) ^
      ((roomX || 0) * 19349663) ^
      ((roomY || 0) * 83492791) ^
      ((roomType || 0) * 2971215073)) >>> 0;
  }

  function envForFloor(floorNum, biomes) {
    const f = Math.max(1, Math.min(10, Number(floorNum) || 1));
    if (Array.isArray(biomes) && biomes[f - 1] && biomes[f - 1].environment) {
      return biomes[f - 1].environment;
    }
    if (f === 1) return "outdoor";
    if (f === 10) return "conservatory";
    return "indoor";
  }

  function computeRoomVignettes(runSeed, floorNum, roomX, roomY, roomType, opts) {
    const f = Number(floorNum) || 1;
    const o = opts || {};
    if (roomType === ROOM_BOSS) {
      if (f === 10) {
        return [
          { key: "vignette-tomato-planter", x: Math.round(ROOM_W * 0.30), y: Math.round(ROOM_H * 0.34), w: 128, flip: false, propKind: "planter", spriteKey: "vignette-planter" },
          { key: "vignette-tomato-planter", x: Math.round(ROOM_W * 0.70), y: Math.round(ROOM_H * 0.34), w: 128, flip: true, propKind: "planter", spriteKey: "vignette-planter" },
        ];
      }
      return [];
    }
    if (roomType !== ROOM_COMBAT && roomType !== ROOM_START) return [];

    const h = hashRoom(runSeed, f, roomX, roomY, roomType);
    // Row 58: Rare memorable discoveries (~20% of combat rooms, ~15% of start rooms, strictly max 1 per room)
    if (!o.forceRare) {
      const chancePct = roomType === ROOM_START ? 15 : 20;
      if ((h % 100) >= chancePct) return [];
    }

    const envKind = envForFloor(f, o.biomes);
    const keys = Object.keys(ENVIRONMENTAL_VIGNETTES);
    const eligible = [];
    for (let i = 0; i < keys.length; i += 1) {
      const v = ENVIRONMENTAL_VIGNETTES[keys[i]];
      if (!v) continue;
      if (v.floors.indexOf(f) < 0) continue;
      if (v.environments.indexOf(envKind) < 0) continue;
      eligible.push(v);
    }
    if (eligible.length === 0) return [];

    // Prioritize unseen vignettes across runs AND exclude props already spawned in this run (Row 63)
    const seen = Array.isArray(o.inspectedKeys) ? o.inspectedKeys : [];
    const exclude = Array.isArray(o.excludeKeys) ? o.excludeKeys : [];
    const notRepeat = [];
    for (let i = 0; i < eligible.length; i += 1) {
      if (exclude.indexOf(eligible[i].key) < 0) notRepeat.push(eligible[i]);
    }
    const basePool = notRepeat.length > 0 ? notRepeat : eligible;
    const unseen = [];
    for (let i = 0; i < basePool.length; i += 1) {
      if (seen.indexOf(basePool[i].key) < 0) unseen.push(basePool[i]);
    }
    const pool = unseen.length > 0 ? unseen : basePool;
    const chosen = pool[(h >>> 4) % pool.length];

    // Row 75: Natural HUD-safe interior focal spots clear of mobile corners, minimap & touch controls
    const spots = [
      { x: Math.round(ROOM_W * 0.30), y: Math.round(ROOM_H * 0.36) },
      { x: Math.round(ROOM_W * 0.70), y: Math.round(ROOM_H * 0.36) },
      { x: Math.round(ROOM_W * 0.28), y: Math.round(ROOM_H * 0.56) },
      { x: Math.round(ROOM_W * 0.72), y: Math.round(ROOM_H * 0.56) },
      { x: Math.round(ROOM_W * 0.42), y: Math.round(ROOM_H * 0.34) },
      { x: Math.round(ROOM_W * 0.58), y: Math.round(ROOM_H * 0.62) },
    ];
    const sp = spots[(h >>> 8) % spots.length];
    return [{
      key: chosen.key,
      spriteKey: chosen.spriteKey || null,
      propKind: chosen.propKind || "ledger-desk",
      x: sp.x,
      y: sp.y,
      w: chosen.w || 112,
      flip: !chosen.noFlip && (((h >>> 12) & 1) === 1),
    }];
  }

  return {
    ENVIRONMENTAL_VIGNETTES,
    computeRoomVignettes,
    envForFloor,
  };
});
