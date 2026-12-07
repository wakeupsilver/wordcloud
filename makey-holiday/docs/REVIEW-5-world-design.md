# REVIEW 5: WORLD-DESIGN.md ("Makey Holiday World")

Reviewer stance: creative director plus senior game/UX reviewer. I judged the sheet against the user's own bar: "true Makey
Makey Christmas spirit", "full out awesome", "graphics similar to a Switch 3D platformer", "minimal with words", "always
clear what the main next action is", and "Christmas-ish but still cool" music. References I checked: box front and back,
`SOURCES.md` (including the makeymakey.com and gamebender.com pulls), `current-world-1/2.png`, `STYLE.md`, the
`stage25d.js` header, the `festive.js` exports, `holiday-world.js`, `play/host.css` and `fonts/`.

## Verdict: REVISE (strong concept, fix before building)

The big idea is right and better than anything so far: you are a living banana keycap running around a giant snowy Makey
Makey board. Paths are traces, mats are clip holes, current flows on the beat. Kip, the clip-in, the Banana Mountains and
the circuit-complete trace are what the brand is about, with no logo slapped on. The arrow-arm layout is quietly
brilliant: from the plaza, holding ← walks you to the ← game.

But the sheet has five problems that would make the build fail its own goals:
1. **The camera cannot see the sky.** The skyline, aurora, constellations, shooting stars and fireworks are never in
   frame during normal play.
2. **The Great Circuit Tree hides the ↑ world.**
3. **Gold is used for everything,** so the guiding "current" gets lost among the other gold things.
4. **Too many words on screen, and the fonts still mix,** because the host bar and the games are left out of the new
   type system.
5. **The music will wear people out.** Jingle Bells repeats about 30 times in 20 minutes, there are clashing ambient
   SFX, and four of the carol quotes start on the wrong beat.

The sheet also contradicts itself on CLICK, and it is 1,264 lines long. An engineer will guess, and guess
differently in different places.

---

## MUST-FIX

**M1. Camera frustum: the sky layer is invisible in play (§5.5, §3.5, §6.3, M1 accept).**
fov 32 (vertical) at a 38° pitch means the top edge of the frame looks 22° *below* the horizon. At the default framing
the top of the frame meets the ground at about Kip.z − 23. So the Banana Mountains (z −70), the aurora (z −120),
the constellations, the shooting stars and the fireworks at y 26 are all above the frame. They only show in the intro
fly-over. Near Midnight Launch (tilt 32°, span 28) the frame top cuts at y ≈ 10.5 over the tower, so the gold rocket
roof is cropped and no firework is ever seen. The M1 test ("plaza shot shows the Banana Mountains") cannot pass.
Fix (pick all four):
- **Idle crane.** After 3 s with no key, the camera eases over 1.5 s to tilt 14°, span 40, target y 6. This is the
  "beauty shot": the sky, the mountains, the aurora and the constellations. Any key returns in 0.4 s. Shooting-star
  bells already need Kip to stand still, so they now land in view.
- **Sky beats use the crane.** A constellation filling in, the Aurora Concert, the Lantern Ceremony and the finale each
  force a 2.5 s crane-up.
- **Move the Banana Mountains** to z −34…−40, rising from the void behind the back header. Size and tilt them so the
  **clips and the cables (y 4–14)** sit in the top 15 % of the frame whenever Kip.z < −6. The clips are the brand image;
  the peel tips do not need to be in frame.
- **Fireworks** burst at y 12–16. The Midnight clip-in framing uses tilt 24° with the target at the clock face.
  Re-run the frame maths for each landmark and put the result in a table: frame-top height at the landmark at its
  near and clip-in framing, which must be ≥ the landmark height + 1.

**M2. Occlusion (§3.3, §4.8, §5.5).**
- The tree (14 + 2.4 tall, at (−15, −2)) sits exactly on the camera line to the whole ↑ arm. With Kip at the ↑ mat
  (z −13) the sight line passes the tree at y ≈ 9.5, inside the foliage. So Kip, the snow steps and the ↑ mat are hidden.
- The Post Office (7 tall, at (18, 10)) and the mailbox block the SPACE mat (15, 3.2) at clip-in tilt 30°.
- The Cocoa mug is borderline for the ← arm at tilt 32°.
Fix: (a) bend the ↑ arm. The cross centre and the tree stay. The ↑ arm leaves the plaza 45° to the left and runs up the
steps at x −21, with the clock tower at (−21, 2.4, −18.5). That is a trace bend, so it is on-brand. (b) Move the Post
Office back to z 13 and the mailbox to (11, 0, 13.5), keeping them west of x 13. (c) Add an engine rule for all 3D
objects: any object between the camera and Kip or the active mat dithers to 35 % (screen-door alpha, 0.2 s), and Kip
gets a silhouette pass in ink 40 % when he is covered. Add an "occluder" flag to `F.toy` and include it in the ENGINE
list.

**M3. One guidance colour.**
The current that says "go here" is gold. So are 40 fireflies, 24 glowing bells, 8 gelt, the vias, the clip rings, the
boardwalk, the star bulbs, the topper glow and the tree lights. The next action drowns in sparkle. Fix: reserve
**white-hot cyan `#9ff6ff` with a white core** for the guidance current *only*: trace pulses toward the suggested game,
the F hint, the CLICK zip trail, and the compass arrow on the badge row. Keep gold for rewards (bells, stars, played
traces). Cut the fireflies (40 → 0; they say nothing). Bells get no ground glow until Kip is within 10 u. Add the rule
to §1 pillars.

**M4. Bloom will turn the snow to milk (§7.1, §7.1b).**
The snow is near-white (`#eef3ff`) and lit by a key light of 1.6 plus a hemisphere light of 0.9 plus the env map, with
"sparkle glints as an emissive mask". With a threshold of 0.85 the whole ground blooms. Fix: bloom works in HDR
(HalfFloat target), threshold **1.1**. Snow albedo is capped at `#e2e9f8`, so lit snow stays below 0.95. Emissives that
should glow are set to 2.0–4.0 intensity. Snow glints are not emissive; use a specular sparkle instead.
Swap **ACES for `THREE.NeutralToneMapping`** (in r170). ACES shifts the brand red toward orange and washes out the
banana yellow; Neutral keeps the box colours true. Also replace `RoomEnvironment`: an indoor softbox reflected in an
outdoor blue hour reads as a fake grey room on Kip's clearcoat. Build the PMREM from the sky-dome gradient plus two warm
emissive cards (64 px, once).

**M5. Resolve the CLICK and SPACE contradictions (§4 shared rules, §4.6, §9.2, §9.4, §9.7, §1A.6, §6.5).**
The sheet says CLICK while clipped in both "enters" and "zips to the next world". It calls the zip a tap and also a
0.6 s hold. It labels it with a `NEXT` word on the rail and also with no words. Decide, and write it once in a key
table at the top of the sheet:

| key | free | clipped in | on a secret spot |
|---|---|---|---|
| arrows | walk | walk away (unclip) | walk |
| SPACE | hop | **GO** (enter) | the spot's action |
| CLICK | zip to the next world (tap) | zip on to the next world | the spot's action |

Add an **accidental-entry guard**. Kids hold or mash the SPACE banana, and "hopping onto a hole clips in at once".
So SPACE only counts as GO if it went *down* at least 350 ms after the clip-in. Holding SPACE through the clip-in never
enters. Split the overloaded station: the train ride goes on the platform spot, and the hat rack plus the snow globe
get their own spot (−12, 0, 6). The Aurora Concert replay moves to the G menu only.

**M6. Word budget: count it and cut it (§1A.5, §1A.6, §4.8, §7.6, §8.5, §9.1).** My count of what the sheet itself puts
on screen:
- **First 30 s:** host bar (`MAKEY HOLIDAY WORLD`, `ALL GAMES`) 5 words. Title ribbon 3, which duplicates the host
  title. 7 signs flashing in the fly-over, about 17 words. Rail `WALK` plus pin `WALK`, 2. `0/7`. Keycap words `SPACE`,
  `CLICK`, `F`, `G`. Then **the signpost pops 7 name pills at once**, because Kip spawns 4.6 u from it (its radius is
  6 u), about 17 words. The caption "Touch an arrow to walk!" and zone captions, about 7.
  **Total: about 55 words.**
- **On a mat (Jingle Jam):** host 5. Badge row `3/7`. GO prompt: name 2, `SPACE`, `GO`, key row (`5 BELLS`, `CLICK`,
  `JINGLE`, `SPACE`) about 5, DIY line 7. Up to 3 ribbon signs, about 7, and one of them duplicates the prompt name.
  Rail `GO` and `CLICK`, 2. Captions `[clip snaps in]` and `[bells jingling]`, 5.
  **Total: about 36 words.** The target is 6 or fewer.

Cuts:
- No title ribbon; the host bar already says it, and the fly-over shows no signs.
- The signpost has **no DOM labels at all**: its boards carry the badge silhouette icons, drawn in 3D.
- While clipped in, all ribbon signs hide.
- Remove the key row from the GO prompt. Each game's own intro card teaches its keys; the overworld only needs GO.
- The DIY line stays (it carries the "invention kit" message), at 8 words or fewer, with its icon.
- Captions follow the user's captions setting (off by default), never two at once, and no zone captions.
- Drop `CIRCUIT COMPLETE!` and the `NEW! …` sentence toasts in favour of an icon plus at most 2 words.
- `t-label` "1 word, CAPS" conflicts with 2–3-word game names on pills; game names only ever appear as `t-sign`.

Result on a mat: `Jingle Jam`, the DIY line, `GO`, `3/7`, about 12 words, all in one panel.

**M7. One type system on the whole screen, including the host bar and the games (§1A.1, §1A.8).**
The user decided: "use any font you want as long as everything looks nice and smooth and coherent". So use **Fredoka
(variable, OFL 1.1) as the ONLY family**: 700 for titles and shouts, 600 for labels, numbers and buttons, 500 for the
rare sentence at 20 px or larger. Fredoka 500 is clearly legible at 18–20 px for 6–11-year-olds, and dropping Lexend
removes the last place where two families meet. Keep Lexend only on the plain list fallback page if you want it.
- **Hallo Sans** (the makeymakey.com font): recommend **no**. Its self-hosting licence is unconfirmed and it is not
  OFL. Only two weights exist (regular and black, no 500/600), so the hierarchy would have to rely on size alone. It
  is also a hotlinked Shopify asset. Revisit only if JoyLabz grants a written web-embedding licence. Even then, Fredoka
  is the safer and smoother choice for kids, and the user ranked coherence above brand-font authenticity.
- **The host bar is not covered by the sheet.** `play/host.css` sets `.mmk-hud__title` and the menu in Bungee and
  Fjalla (visible in `current-world-*.png`). If the world switches to Fredoka and the bar stays Bungee, the "mix of
  fonts" complaint is still true on frame 1. Add a scoped override: on `.mmk.world-on`, the host bar uses Fredoka 600
  and swaps the `← ALL GAMES` text for a grid icon. Note that this conflicts with STYLE §2.1 "do not restyle
  `.mmk-hud`", so get it signed off.
- **The games must move at the same time.** The user will be inside a game within 30 s. If the games still use
  Bungee, Silkscreen and glyph keycaps, the cheesiness comes straight back. Moving §1A.8 into the same milestone is
  mostly CSS: the `.s25-*` classes in `stage25d.js` and the pins and cards in `festive.js` change font family, the
  keycap SVG sprite replaces `KEYCAP` glyphs, and the soft panel replaces hard ink shadows. Make it M2b, not "later".
- **`font-display` cannot do "block for 300 ms".** Use `document.fonts.load('600 20px Fredoka')` and
  `Promise.race` with a 300 ms timeout before showing the UI. The tabular-nums line contradicts itself (Fredoka has
  no `tnum`); keep only the fixed 0.62 em digit boxes. The subset must include `é` (Café), `’`, `…`, `×`, `/` and the
  digits. Name the source (google/fonts repo `ofl/fredoka/Fredoka[wdth,wght].ttf`), pin the wdth axis to 100 and
  subset with `pyftsubset`.

**M8. Missing import map: the post chain cannot load as written (§7.1b, §12.4).**
`stage25d.js` imports three from `cdn.jsdelivr.net/.../build/three.module.js` by full URL. The `examples/jsm` modules
(EffectComposer, UnrealBloomPass, SMAAPass, OutputPass, RoundedBoxGeometry, RoomEnvironment) import the bare specifier
`'three'`, so they fail without an **import map** in the host page. A mismatched map would also load two copies of
THREE (broken `instanceof`). Add to ENGINE: an `<script type="importmap">` in `play/index.html` (or the world HTML)
mapping `three` and `three/addons/` to the exact same r170 URLs, and change `stage25d.js` to `import 'three'`.

---

## SHOULD

**S1. Clutter budget.** Count of what the sheet puts on a 68 × 44 board: 7 landmarks, tree, train, signpost,
16 clip lamps, 6 elves, 4 penguins, 3 reindeer, 5 bunnies, 14 envelopes, 3 snowmen, menorah, dreidel, 12 lanterns,
24 bells, 8 gelt, pins, plugs, and more. At a 34 u span that is about 40 moving or glowing things in a frame, which is
the clutter the user called cheesy. Rule: **at most 1 ambient actor group per screenful**, and empty "breathing" snow
between landmarks (at least 30 % of any frame is plain snow and trace). Cuts: bunnies → 0, elves → 3, clip lamps → 8,
lanterns lit only after the ceremony. Collectibles at 24 + 8 = 32 is a lot for a 2-minute stop; keep 24 bells, but put
**8 gelt only on the terrace side** (x > 5).

**S2. Kip reads white-on-white.** The keycap is `#f4f6fb` on snow `#eef3ff`, and his red legs and scarf vanish on the red
arms and pads. Fixes: darker graded sides (`#c3c9d8` → `#8f97ad`), a cool rim of 1.4 on him only, a contact shadow
of 45 % on every tier, and a permanent soft cyan current ring under him (r 0.9). The ring ties in with M3 and says "you".
Run the 40 px test on snow *and* on a red pad.

**S3. Glows on red pads.** The Jingle Jam game colour `#e8112d` glows in a hole that sits on a `#e8112d` pad. Clip-hole
glows should use the guidance cyan when suggested, the game colour only on a white rim ring, and gold once played.
The ribbon signs alternate orange and green while the badges use the game colour, so the same game has two colours. Put
the game-colour badge disc on the left end of each ribbon.

**S4. Palette against the live brand hexes.** The sheet is close but mixes GameBender and makeymakey.com values. Adopt
the site hexes for the brand-facing tokens:
- banana `#ffd21f` → **`#FFDD17`**
- ribbon green `#2fb457` → **`#2AB573`**
- ribbon orange `#ff7420` → **`#F16921`** for ribbons, clips and aurora (keep `#ff7420` only as the GameBender accent)
Keep `#e8112d` as the one red: it is gamebender.com's red and the kit's, and `#EC1B31` is visually the same; do not
carry both. GameBender purples are already right: the clock tower is `#5b0ecc`. Use `#480e9e`/`#340678` for its shade
instead of the invented `#3d0a8a`. Teal `#108474` would be a good, more on-brand dark for the café awning than
`#0090b8`. Two blues (Cocoa `#0090b8`, Tree Trim `#2fa8e8`) are too close at 44 px; they must differ in icon *and* be
checked under a deuteranopia filter.

**S5. Music fatigue (§8.1).** The Jingle Bells chorus plays in bars 1–8 and 13–16 of every 40 s loop: about 30 times
in a 20-minute classroom session. Teachers will mute it. Fixes:
- Rotate the hook carol per 160 s form cycle: Jingle Bells → Deck the Halls → Good King Wenceslas → Jingle Bells.
- After 6 minutes, use form C ("breath", no melody) on every 2nd cycle.
- Lower the bed by 3 dB after 10 minutes.
Also cap the **ambient SFX layer**. The sheet has the bandstand jingle every bar, the clock tick-tock every bar, the
envelope "fwip" every bar, the servo "bzzt" every beat, the chimney whee every 2 bars, the train whistle every 10 s, and
via ticks at about 2.5/s while walking. Rule: at most 1 landmark idle sound, the nearest within 9 u only, at 50 %;
the train whistle once per lap and only within 14 u; via ticks only on traces, at most 1 per beat, quantised to the
grid.

**S6. Carol quotes: wrong beat and wrong metre (§8.2).** Four quotes put their **pickup note on beat 1**, which shifts
every strong syllable onto beat 2. A musician hears it at once, and it sounds "off", not "cool":
- *Auld Lang Syne* (C is a pickup)
- *God Rest Ye* (D "God" is a pickup)
- *We Wish You* (C is a pickup)
- *O Christmas Tree* (C is a pickup)
Start each one with the pickup on beat 4 of bar 8 or bar 12 of the bed, then the quote's bar 1. *We Wish You* and
*O Tannenbaum* are **3/4** tunes forced into 4/4 swing. Either write a deliberate 4/4 adaptation (rhythm per syllable,
checked by playing it) or swap them for 4/4 PD carols: *Joy to the World* (Handel/Mason 1839) for Cocoa, and *Up on the
Housetop* (Hanby 1864) for Tree Trim. Dotted 0.75/0.25 rhythms clash with the 2:1 swing grid: play them straight or
swing them to 0.667/0.333. The other melodies I checked are right and public domain: Jingle Bells chorus and verse, Deck
the Halls, Good King Wenceslas, God Rest Ye pitches, and Auld Lang Syne pitches. *Ma'oz Tzur*: correctly flagged as not
transcribed. Get a real transcription before M4, or ship the original phrase and drop the PD claim for it.

**S7. GO prompt vs Kip.** The camera target clamp is z ≤ 10, but the EARTH strip and Post mat are at z 15–17.5. So Kip
sits at about 85 % screen height, under the bottom-centre GO prompt, exactly when it is up. Raise the clamp to z 15 (the
red PCB cliff edge showing is a brand win, not a bug). Add a rule that the GO prompt docks to the screen side away from
Kip when Kip's screen y > 70 %.

**S8. Underspecified for the engineer.**
- **Per-vertex emissive on merged `F.toy` meshes:** say how, either a 4th "emissive" material bucket or an
  `aEmissive` attribute with `onBeforeCompile`. As written, windows cannot glow inside a merged mesh.
- **Draw calls:** a landmark is then about 3 buckets + emissive + animated ≈ 7 draws, not 5, so 7 × 7 ≈ 50. Recount
  the total (about 130).
- **"Soft toon boost via onBeforeCompile":** give the actual chunk (`lights_fragment_end`, or wrap
  `RE_Direct`) and the formula, or drop it. The rim light and Neutral tone mapping do most of that job.
- **UnrealBloomPass is about 12 internal passes,** not 4. Budget the post chain in ms, not in draws (HIGH ≤ 4 ms at
  1080p on a mid laptop iGPU).
- **Shadow throttle:** "skip when static" is meaningless when the shadow camera follows Kip every frame. Better: bake
  landmark and tree shadows once into the board texture (render a top-down depth pass at load) and use the live
  1024² map only for Kip, the train and the actors. That gives a premium look and cheaper frames.
- **Kip's spawn:** it is at (−15, 0, 4.5) on the ↓ arm, 5 u from the Cocoa mat, so the "nearest landmark, Jingle Jam,
  10 u" line in §9.1 is wrong. Say which landmark the first pulse targets.
- **Bar-clock to audio sync:** schedule on `AudioContext.currentTime`, and make visuals read the *audio* clock with
  latency compensation (`outputLatency`), or the ±30 ms acceptance test will fail on Chromebooks.

**S9. Length.** 1,264 lines is past the point where the sheet guides; it now hides its own contradictions. Add a
one-page "Build Card" at the top: the key table, the word budget, the colour roles, the camera table and the tier table.
Move the 10 WOW moments directly under the north star.

---

## NICE

- **N1. Tilt-shift** blurs the landmarks at the top of the frame while their DOM signs stay sharp. Cap it at 1.5 px and
  start the blur above the sign line.
- **N2. Fun for the first 2 minutes is good.** The piano bridge, the snowman chord, ice spins, the train stopping for
  you, the dreidel, the snow angel and the Bend Stone are genuinely delightful toys. Add **one obvious toy within 6 u of
  the spawn** (for example, the plaza tree's gift pile bounces and jingles when bumped), so the first 10 seconds teach
  "things here react".
- **N3. Bend Stone toasts** (`BIG SNOW`, `MOON HOPS`) are 2-word labels, which is fine. Replace "What if you could change
  the rules?" (a sentence) with the GameBender banana-button light and an icon.
- **N4. Pip:** `2 PLAYERS READY!` → a "2" person icon with a high-five spark.
- **N5. LOW tier:** keep the idle crane even on LOW. The sky dome is 1 draw, and the beauty shot is the cheapest wow.
- **N6. Navigation check:** the 6-year-old, 7 worlds, 2 minutes target is achievable. Walking from the plaza to the
  farthest mat (CLICK, about 42 u) takes about 4.5 s, and CLICK zip makes every world 1 tap away. Add the M5 test
  "bot zips all 7 and enters each in ≤ 90 s" next to the M5 ≤ 30 s first-game test.
- **N7. Brand check:** the board, keycap, bananas, clips, ribbons and doodles are present without logo-plastering.
  Keep **no wordmark in 3D**. A single small ribbon "MakeyMakey.com" on the back cliff is the only text-like brand nod
  I would allow, and only if it is drawn as art rather than DOM.

---

## Scorecard (now → after the MUST fixes)

| area | now | after |
|---|---|---|
| premium look | 6/10 (bloom and ACES and gold-on-gold put it at risk) | 8.5 |
| brand truth | 9 | 9 |
| clarity and words | 4 (about 36–55 words; contradictions) | 8.5 |
| navigation and camera | 5 (occlusion, sky out of frame) | 8.5 |
| type and UI coherence | 5 (the host bar and games break it) | 9 |
| audio | 6 (fatigue, off-beat pickups) | 8.5 |
| buildability | 6 (import map, emissive merge, bloom cost) | 8 |
| overworld fun | 8.5 | 9 |

---

## Cycle 2: re-review of the revised sheet (Build Card §0B + Changelog)

### Verdict: SHIP. Start the build. The lead applies the small fixes below during M1/M2; no further design pass is needed.

### Cycle-1 MUST-FIXes: status

| # | item | status | evidence / note |
|---|---|---|---|
| M1 | sky out of frame | **resolved** | I spot-checked the camera table: fov 34, distance = span/1.087, topY formula; Jingle near-framing topY 12.3 recomputes correctly. Idle crane at 12° shows the sky 5° above the horizon. Banana Mountains moved to z −36…−40 with clips at y 5–9 (topY ≈ 8.3 at Kip.z −12, so the clips are in frame). Fireworks at y 12–15 sit inside the Midnight framing at 14°. |
| M2 | occlusion | **resolved** | Kip on the bent ↑ arm passes the tree about 2.7 u clear of the foliage. With the post office at z 13, the SPACE-mat clip-in ray clears the ridge by a small margin; the dither/silhouette rule covers the rest. **But the arm bend creates a new collision (fix F1).** |
| M3 | one guidance colour | **resolved, with the lead's choice of gold** | Gold is light-only and moving; rewards are solid banana; metal is silver; fireflies are cut. Remaining risk: Midnight's identity colour `#f5b400` sits next to guidance gold (fix F7). |
| M4 | bloom / tone / env | **resolved** | HalfFloat composer, threshold 1.1, snow capped at `#e2e9f8`, Neutral tone mapping, sky PMREM, baked landmark shadows. |
| M5 | CLICK/SPACE rules | **resolved in §0B; leftovers in the body** (F3) | The key table plus the 350 ms guard (SPACE must be up at clip-in) is exactly right. Station split done. |
| M6 | word budget | **resolved in §0B; leftovers in the body** (F2, F4) | ≤ 12 words on a mat, ≤ 6 walking, 0 in the host bar. |
| M7 | one type system | **resolved** | Fredoka only, with subset, loading race and source given; games and host bar move in M2b. The host-bar change is now approved by the lead (see F5 for the text update). |
| M8 | import map | **resolved** | Map plus `import 'three'` in stage25d plus the exact addon list. |
| S6 | carols | **resolved** | Pickups now go on beat 4 of bar 8. *Joy to the World* (Antioch) pitches are correct. The O Tannenbaum 4/4 adaptation matches the tune. Auld Lang Syne uses the pentatonic F F F A, which is correct. |

### Small fixes to apply during the build (precise)

- **F1. The ↑ arm hits the bandstand.**
  - Problem: the arm corner at (−21, 0, −8) is 6 u wide (x −24…−18). The bandstand at (−26, 0, −8) with r 3.6 spans
    x −29.6…−22.4, so they overlap by about 1.6 u. The bandstand also crowds the Up Hill slope at z −12.
  - Fix: move the Jingle Jam landmark to **(−28, 0, −6.5)**. Its mat stays at (−25, 0, −2), and the clearance to the
    arm becomes ≥ 1.4 u.
  - Then update the §3.3 row and the "(−29, −16) behind the bandstand" bell label (that spot is now on Up Hill:
    y = 2.4 + 1).
- **F2. The GO prompt still has key rows in two places.**
  - §4 shared rules, "Card lines": replace "shows the title, the key icons with their one word, and the DIY line" with
    "shows the title, stars, the DIY line (≤ 5 words) and GO".
  - §9.4: delete "key icons with ≤ 1 word each".
  - Add the seven ≤ 5-word DIY lines explicitly. The per-landmark "Make it from:" lines are 6–9 words. Proposed:
    - Jingle Jam: *Foil cupcake liners + jingle bells*
    - Midnight Launch: *Four foil squares, socks on*
    - Chimney Drop: *Cardboard-box sleigh + foil gift*
    - Cocoa Count Café: *Metal spoon + foil marshmallows*
    - Tree Trim Showdown: *Foil-backed paper ornaments*
    - Robo-Reindeer: *Foil arrow cards + RUN pad*
    - North Pole Post: *Paper bags with foil patches*
  - The per-landmark "Card" lines (kicker, keys) are for the G-menu list only. Say so once at the top of §4.
- **F3. §9.7 Holds and §9.7 Text are stale.**
  - "CLICK zip is a 0.6 s hold OR the rail `NEXT` button" → "CLICK zip is a tap (or the rail's CLICK button); the
    one-switch scanner reaches it".
  - "two families only" → "Fredoka only".
- **F4. Sign and title leftovers.**
  - §9.2 "Signs … at most 3" → "only the nearest one (§7.6)".
  - §2 ribbon row "The intro title is a ribbon too" → delete.
  - §9.6 "the header's `ALL GAMES` link" → "the host bar's grid icon".
- **F5. Host bar (now approved).**
  - Replace both "needs the lead's sign-off" notes (§0B, §12.5) with "approved by the lead (deviation from STYLE §2.1)".
  - Every icon button gets an `aria-label` and a `title` tooltip:
    - logo: "Makey Holiday World"
    - grid: "All games"
    - sound: "Sound on/off"
    - pause: "Pause"
  - Focus rings must stay visible.
- **F6. Ma'oz Tzur (lead decision).**
  - In the §8.2 Lantern Terrace row and the notes below it, delete the "transcribe bars 1–4 …" text and the "must be
    transcribed before M4" sentence.
  - The row becomes "**Lantern Terrace theme** (original phrase, ours)", with the existing stand-in phrase as the quote.
  - Do not name or caption it as *Ma'oz Tzur* anywhere.
- **F7. Midnight gold vs guidance gold.**
  - Add one line to the §0B colour roles: "Guidance is the only gold that **moves**. Played traces, rim rings and topper
    lamps are steady (≤ 25 % emissive, no pulse), so Midnight's `#f5b400` trace never reads as 'go here'."
  - The badge compass arrow keeps its white core so it stands apart from the Midnight badge.
- **F8. The idle crane must not fight the main action.**
  - No crane while Kip is clipped in (the GO prompt is up and the kid is deciding).
  - No crane before the first clip-in (onboarding, where §9.1 has Kip foot-tapping at 2 s).
  - Raise the trigger from 3 s to **5 s**. Makey Makey kids often pause with a hand on a pad, so 3 s swings the camera
    away too eagerly.
  - Shooting-star bells still work, since they fall during the crane.
- **F9. Camera state priority (unspecified).**
  - Add: `clipped-in > Midnight clip-in > near-landmark > back-of-board blend > walk`; any change blends over 0.8 s.
  - Near Midnight (Kip.z −8…−13) both the "near" state (26°) and the back blend (22°) apply today, and an engineer
    would have to guess which wins.
- **F10. The hat rack is on the train track.**
  - (−12, 0, 6) is 8.54 u from the tree, and the ring radius is 8.5.
  - Move it to **(−10.5, 0, 8.5)**: off the ring and off the ↓ arm (x −18…−12). Update §0B and §6.5.
- **F11. A collectible collision.**
  - Banana Bell (23, 17) and Gelt (23, 17) share a spot. Move the gelt to **(19.5, 17)**.
- **F12. Hook rotation plus pickups.**
  - The pickup rule only rewrites the *Jingle Bells* hook bar 8.
  - Add: "in any hook carol, the last beat of hook bar 8 is replaced by the slot quote's pickup". For example, the Deck
    hook bar 8 becomes `[65,1] [64,1] [65,1] [pickup,1]`.
  - Same for bar 16 → bar 1 if the next hook carol ever gets a pickup. None do today.
- **F13. Clock tower footprint.**
  - The tower is 5 × 4 at x −21, so it spans x −23.5…−18.5. That is inside the new plateau (x −29…−13), so it is fine.
    I am listing it only because the ASCII map still shows the tower at x −15. The §3.1 note already says the table
    wins, so nothing to change.

### NICE (optional)
- *Joy to the World* and *God Rest Ye* are sacred hymns. Instrumental only is fine for most schools, and the sheet
  already says "tunes only". If a district objects, *Jolly Old St Nicholas* (1874, PD, 4/4) is a drop-in for Cocoa.
- The bed-level fatigue guards are good. Also consider auto-ducking the bed −6 dB while a game card or the G menu
  is open longer than 20 s.

### Scorecard (cycle 2)
Premium look 8.5 · brand truth 9 · clarity and words 8.5 (9 after F2–F4) · navigation and camera 8.5 (9 after F1, F8,
F9) · type coherence 9 · audio 8.5 · buildability 8.5 · fun 9.
