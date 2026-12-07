# MAKEY HOLIDAY WORLD: world design sheet

The walkable 3D overworld that is the arcade's front door. This sheet replaces the first pass
(`play/games/holiday-world.js`). It says what to build: positions, sizes, hex colours, timings and notes, so an engineer
does not have to guess. Read `docs/STYLE.md` (house style) and `play/README.md` (game contract) first. Where this sheet
needs something the engine does not do yet, it says so under **ENGINE** (§12).

Coordinates: three.js world units (u). `x` points right, `z` points toward the camera, `y` points up. The board top is `y = 0`.
The walker (Kip) is 1.5 u tall. Times are game seconds. Notes are MIDI numbers (60 = middle C).

---

## 0. Why the first pass reads "cheesy" (what we fix)

| symptom in `current-world-*.png` | cause | fix in this sheet |
|---|---|---|
| everything looks the same size | the tree, the houses and the walker are all 2–4 u, so nothing reads as big | scale contrast: Kip 1.5 u, landmarks 8–14 u, Banana Mountains 36–46 u (§1, §4) |
| flat, even, lilac light | one hemisphere light plus a sun, no dark areas, no rim light, no shadows | blue-hour sky, real soft shadows, warm pools of light, a cool rim, bloom, tilt-shift, fog for depth (§7.1b) |
| props in a field | no ground design: discs on a white plane | the ground IS a giant Makey Makey board: traces, pads, clip holes, red PCB cliffs (§2) |
| flat-disc "mats" | a mat is just a coloured circle | a mat is a copper **clip hole**: Kip clips his tail in and the circuit closes (§2.3) |
| generic boxes for games | landmarks are small houses with a label | seven set pieces with clear silhouettes, each with an idle show and a reaction (§4) |
| a static camera | far, fixed tilt, no lead, no zoom | a camera rig with lead, landmark framing and an intro fly-over (§5.5) |
| silence | no music bed | a swinging holiday-lounge bed at 96 BPM quoting public-domain carols; each landmark sings its own carol (§8) |
| the info bubble covers the scene | a centred bubble over the landmarks | one small GO prompt at the bottom, ribbon signs on the landmarks (§1A.6) |
| "a mix of pixelated fonts" | five families incl. a pixel font, text glyphs as key icons, words everywhere | one rounded display family + one reading family, vector keycaps, one-word labels (§1A) |

---

## 1. North star

**You are a living Makey Makey key, running around a giant Makey Makey board on Christmas Eve.** The whole hub is the
board from the box, snowed under and lit for the season. Its arrow cross is the village, its SPACE and CLICK circles are
arenas, its EARTH strip is the post road, and the copper traces are the paths. Three giant bananas stand on the skyline
like mountains, clipped with orange, red and green alligator clips. Current pulses down their cables, on the beat, into
the board, along the traces and up into whichever landmark you are walking toward. Every game is a pad. Stand in a pad's
clip hole and your tail clips in: the circuit closes, the landmark wakes up and sings, and SPACE presses you in like a
key. Big moves, few elements, everything on the beat. It should feel like a premium toy diorama that someone built by
hand, not a level editor full of clip-art.

### Five pillars

1. **One big idea, everywhere: the circuit.** Paths are traces, mats are clip holes, lamps are clips, the light is
   current. When something lights up it is because a circuit closed. A kid who walks the world learns the board.
2. **Silhouette and scale.** Every landmark can be read in black at 64 px wide (bell dome, sleigh ramp, clock tower,
   twin trees, robot dome, mailbox, mug). Three sizes: tiny (Kip, elves, gifts), big (landmarks), giant (tree, Banana
   Mountains). Nothing is mid-sized clutter.
3. **Depth and light.** Blue-hour sky, fog that turns distance lilac, warm emissive windows, cool rim light, glows
   only where there is a source. Dark is allowed in the sky. The ground stays light so the cozy look holds.
4. **Constant life, on the beat.** Something moves in every screenful: a train, skaters, elves, smoke, aurora, current
   pulses. Big periodic motion is locked to the 96 BPM bar (2.5 s), so the world feels like one song.
5. **Juice with restraint.** Every input answers within 100 ms (squash, sound, light), but celebrations are earned:
   a burst when you clip in, fireworks when a circuit is complete, the grand finale once. No screen flashes, no
   fireworks spam, no flashing over 3 Hz.

---

## 1A. Typography and UI system (first-class rules)

The user's verdict on the current UI: *"looks like a mix of different pixelated fonts"*, *"cheesy"*. Today the screen
mixes Silkscreen (pixel HUD), Bungee (blocky shouts), Fjalla One (condensed labels), Lexend (sentences) and text glyphs
(`←`, `↑`) as key icons. The overworld drops all of that for **one smooth, rounded type family, one reading family,
drawn vector key icons, and as few words as possible**. These rules are written for the overworld first; once it
ships they become the rules for the shared kit (`stage25d` bezel, rail, HUD, cards) and the 7 games (§1A.8).

### 1A.1 Fonts (two families, no more)

| role | family | weights | file | status |
|---|---|---|---|---|
| **Display**: titles, names, labels, numbers, key words, buttons, shouts | **Fredoka** (rounded, friendly, OFL 1.1) | variable 300–700; we use 500, 600, 700 | `fonts/Fredoka-var.woff2` (Latin subset, ~35 KB) + `fonts/OFL-Fredoka.txt` | **must be added**: `fonts/` has only Bungee, Bungee Shade, Fjalla One, JetBrains Mono, Lexend, Silkscreen |
| **Reading**: sentences (DIY line, hints, captions) | **Lexend** (designed for reading fluency, already used) | variable; we use 500, 600 | `fonts/Lexend-var.woff2` + `fonts/OFL-Lexend.txt` | already there |

- Not used in the overworld: Bungee, Bungee Shade, Fjalla One, Silkscreen, JetBrains Mono, and any text glyph used as an
  icon. Numbers are Fredoka 600 with `font-variant-numeric: tabular-nums` (Fredoka has no tabular figures, so counters
  set each digit in a fixed 0.62 em box).
- The box itself sets headings in chunky pixel caps and body copy in a clean rounded sans. We keep the box's rounded,
  friendly voice (Fredoka) for **all** UI text and let the pixel look survive only in three decorative icons (§2, pixel
  accents). No pixel font anywhere.
- `@font-face` with `font-display: block` for at most 300 ms, then swap; fallback stack `'Fredoka', 'Nunito',
  'Varela Round', system-ui, sans-serif` (rounded fallbacks first).

### 1A.2 Type scale (CSS px at the 1280 × 720 reference stage; scale with the stage)

| token | family / weight | size / line | case | use |
|---|---|---|---|---|
| `t-hero` | Fredoka 700 | 56 / 1.0 | Title Case | intro title, finale banner |
| `t-title` | Fredoka 700 | 34 / 1.1 | Title Case | card title, the GO prompt's game name |
| `t-shout` | Fredoka 700 | 40 / 1.0 | CAPS, ≤ 2 words | `ZOOM!`, `HIGH FIVE!` |
| `t-sign` | Fredoka 600 | 26 / 1.1 | Title Case | landmark ribbon signs |
| `t-label` | Fredoka 600 | 20 / 1.1 | CAPS, 1 word | `GO`, `WALK`, key words |
| `t-count` | Fredoka 600 | 24 / 1.0 | digits | `3/7`, bells |
| `t-text` | Lexend 500 | 20 / 1.35 | sentence case | DIY line, hints, captions (never below 18) |

Two weights carry hierarchy (700 for titles, 600 for everything else in Fredoka); size does the rest. No italics, no
letter-spaced caps above 0.02 em, never two families inside one element.

**Text style (the "logo" style, soft not hard):** white fill, a 3 px `#7d0718` stroke drawn behind the fill
(`paint-order: stroke fill`), and a soft drop shadow `0 3px 0 rgba(125, 7, 24, .55), 0 8px 18px rgba(11, 18, 64, .35)`.
Used for the hero, shouts and signs on top of the 3D scene. Text on white panels is ink `#1f1a2e`, no stroke.

### 1A.3 Shapes, surfaces, radii

The UI looks like **glossy plush toy plastic**, matching the world, not like a sticker sheet. This replaces the hard
ink-outline + hard offset shadow look of `docs/STYLE.md` in the overworld.

| token | value |
|---|---|
| panel | white `#ffffff`, radius 22, no ink border, shadow `0 10px 28px rgba(11, 18, 64, .35)`, an inner top highlight `inset 0 2px 0 rgba(255,255,255,.9)` and an inner bottom shade `inset 0 -4px 0 rgba(31, 26, 46, .08)` |
| pill | radius 999, the same shadow at half strength |
| keycap | radius 12 (small 40 × 40), 14 (wide 84 × 40); top face `#ffffff`, a 5 px lip below in `#c9cede` (it reads as a key you could press), shadow `0 4px 10px rgba(11,18,64,.3)`; pressed = lip 1 px, moved down 4 px, 80 ms |
| primary button (GO) | lime `#8ec640` → `#6fae2a` vertical gradient (the one gradient allowed), radius 18, white `t-label` text with a 2 px `#3f6e12` stroke, lip 6 px `#4f8a1a` |
| ribbon | the box's layered ribbon banner: the main ribbon orange `#ff7420` or green `#2fb457` with notched ends (clip-path), a 3 px darker fold at each end, tilted −3°, with a thinner yellow `#ffd21f` ribbon and the other colour peeking out behind it at +4° (box back, "MakeyMakey.com") |
| touch ripple | pressed keycaps and the GO button emit the box's concentric rings (orange outer, yellow inner, 2 px strokes, 0.45 s), behind the key |
| spacing | 4-px grid: 8 / 12 / 16 / 24 |
| icon stroke | 4 px at 40 px, round caps and joins, ink `#1f1a2e` on white, white on colour |

### 1A.4 Key icons (vector, drawn, never text glyphs)

One inline SVG sprite (`<symbol>` per key), drawn on a 40 × 40 grid, used everywhere a key is shown:

| key | icon |
|---|---|
| ← ↑ ↓ → | a fat rounded arrow (shaft 8 wide, head 22 wide, round joins) inside the small keycap |
| arrows together | a **D-pad cross** keycap (the board's arrow cross: four rounded arms, the arm in use lights) |
| SPACE | wide keycap with the word `SPACE` in Fredoka 600 16 px (the word printed on the real board, so a kid can match it) |
| CLICK | round keycap (the board's CLICK circle) with the word `CLICK` in Fredoka 600 14 px |
| W A S D | small keycaps with the letter in Fredoka 700 18 px, green lip `#2fb457` (Player 2) |
| F | small keycap with a "?" in a speech bubble icon (hint) |
| G | small keycap with a "three dots in a row" menu icon |

Pressed keys light: the keycap top turns gold `#ffcf33` for 120 ms (or while held), in sync with the physical pad.

### 1A.5 Words: the budget

- **A label is one word.** A sentence appears only when it teaches something, and goes away once learned.
- Words that stay on screen in normal play: the world name on a sign when you are near it, `GO` when you can go,
  and the played count. That is all.
- No category kickers (`CHRISTMAS · MUSIC`), no "Make it from:" heading (the line itself stays, with a craft icon),
  no `HINT` / `MENU` words (icons), no `WALK` word after the first 20 s, no `ALL GAMES` word in the stage (an icon in
  the host bar).
- Names are Title Case on signs and cards (`Jingle Jam`); CAPS only for one-word labels and shouts.

### 1A.6 The minimal HUD: always obvious what to do next

The screen has exactly **three places**, and each has one job:

```
┌───────────────────────────────────────────────────────────────┬──────┐
│ (1) WORLD ROW  ● ● ● ● ● ● ●  3/7                    [?] [⋯]  │ RAIL │
│                                                               │ (3)  │
│                     the world (Kip, signs)                    │ ✚    │
│                                                               │      │
│          (2) GO PROMPT (only when Kip is in a clip hole)      │ SPACE│
│          ┌───────────────────────────────┐                    │      │
│          │ 🔔 Jingle Jam   ★★☆   [SPACE] GO │                  │      │
│          └───────────────────────────────┘                    │      │
└───────────────────────────────────────────────────────────────┴──────┘
```

**(1) World row** (top-left, always visible): **7 world badges** + the played count.
- Badge: a 44 px circle in the game's colour (`#e8112d`, `#f5b400`, `#1f9e5a`, `#0090b8`, `#2fa8e8`, `#ff8a1e`,
  `#7a2ee8`), white-ringed, with a white vector **silhouette icon** of its landmark (bell, clock, sleigh, mug, twin
  trees, robot head, mailbox). Order = board order (← ↑ → ↓ SPACE CLICK EARTH), with a tiny board-pad mark under each
  (an arrow, a circle, ⏚) so the row also teaches the board.
- State: **unplayed** = icon at 70 % with a soft pulse on the next suggested one (0.6 Hz scale 1 → 1.06); **played**
  = gold ring `#ffcf33` + its best stars as 3 small dots under the badge (gold / white 40 %); **here** (Kip is near or
  clipped in) = badge grows to 56 px and lifts 4 px.
- **Pointer**: the suggested badge shows a small arrow pointing toward that landmark's on-screen direction
  (rotates live), so the row is also a compass.
- **Fast travel**: CLICK (the round CLICK keycap appears next to the row while Kip is free) zips Kip along the traces
  to the next world in badge order (§9.2); the badge of the destination lights as he goes.
- The count: `3/7` in `t-count` right of the badges, with a small trophy-star icon. (It is the "PLAYED 0/7" idea the
  user liked, in the new type.)
- Extra counters appear **only when they change**: collecting a Banana Bell slides in a `🍌 5/24` pill (banana icon,
  vector) under the row for 3 s, then it tucks away; gelt the same on the terrace.
- Top-right of the stage: two icon keycaps only: `F` (hint bubble) and `G` (menu dots).

**(2) The GO prompt** (bottom-centre, only while Kip is clipped into a game's hole): the **single main action**. One
panel: the game's badge icon, its name (`t-title`), its stars, and the big `[SPACE] GO` button that breathes (scale
1 → 1.04, 0.8 Hz). Under it, one line of `t-text` in a quieter grey `#5a5670`: the DIY line with a scissors-and-foil
craft
icon (*"5 foil cupcake liners + real jingle bells"*). Keys of the game are shown as **icons only** (D-pad, SPACE,
CLICK keycaps, each with ≤ 1 word, e.g. `BELLS`, `JINGLE`) in one row, smaller (32 px keycaps). Nothing else. It slides
up 0.22 s; it never blocks walking.

**(3) The rail** (right, GameBender position) shows **only keys that do something right now**:

| situation | rail |
|---|---|
| walking (free) | **D-pad cross** keycap (one big button with 4 pressable arms; `WALK` under it only during onboarding) · **SPACE** small, ghosted (it hops) · **CLICK** round with a small "next" chevron icon (zip) |
| clipped in | D-pad (small) · **SPACE** grows into the lime **GO** button (the biggest thing on the rail) · CLICK small |
| Player 2 joined | a second, green D-pad for W A S D appears at the bottom |
| card / menu open | only the keys the card uses |

No words on the rail other than `GO` (and `WALK` while learning). The one-switch scanner visits: D-pad arms, SPACE/GO,
CLICK (zip), so a one-switch player can zip from world to world and press GO.

### 1A.7 Motion of UI

Panels slide 0.22 s with a slight overshoot (`cubic-bezier(.3, 1.4, .5, 1)`), fades 0.15 s. Nothing in the UI blinks;
pulses ≤ 0.8 Hz. Reduced motion: fades only.

### 1A.8 Later: the same system for the 7 games

After the overworld ships, port these rules to `play/kit/stage25d.js` and `play/kit/festive.js` so every game matches:
Fredoka + Lexend only (replace Bungee / Fjalla / Silkscreen classes `.s25-key`, `.s25-pill`, HUD, cards, shouts), the SVG
keycap sprite on the rail and pins, the soft panel style instead of ink borders and hard offset shadows, one-word rail
labels, and a GO-style single primary button on cards. Update `docs/STYLE.md` §2.4–2.5 at that time. Do not mix the
two systems inside the overworld meanwhile.

---

## 2. Brand translation (box, website, GameBender → world)

Sources: the retail box render and the official box **front and back** (`ref/box-front.webp`, `ref/box-back.webp`) (red/white split, PCB traces, bananas on coloured clips, banana keycap logo, ribbon
banners, white doodle line art, the board, "AN invention KIT FOR EVERYONE"), makeymakey.com (fetched: the text only, no
CSS. Headlines "An Invention Kit for Everyone", "With Makey Makey, the world is your construction kit.", "Connect the
world to your computer!", "Let's Invent!". Tone: upbeat, hands-on, everyday objects such as bananas, foil, Play-Doh,
pennies and pencils; yellow arrow icons), the GameBender spec (circuitry parallax, a banana button that lights,
"Play. Bend. Code.") and `docs/RESEARCH.md` (GameBender accents).

| motif | becomes | where |
|---|---|---|
| **The board** (arrow cross, SPACE + CLICK circles, EARTH strip) | **The world map.** The island is a 68 × 44 u Makey Makey board. As on the box, the board face is **white** (here: snow) with **red pads outlined in red**: the arrow cross arms are glossy red pads with a white arrow outline and two clip holes each, SPACE and CLICK are red rings with two stacked holes, and EARTH is a red strip with pairs of holes. The slab's sides are red. The 7 games sit on its 7 pads: ← ↑ → ↓, SPACE, CLICK, EARTH. | §3 |
| **Red / white split** | White snow on top of a **red PCB slab** (the cliffs, 3 u thick, `#e8112d`, top edge `#ff3b4f`). White silkscreen symbols on the cliffs: arrows, circles, dots, ⏚. No words: words are DOM. | board edges |
| **PCB circuit traces** (grey on white) | **Paths.** 1.6 u wide traces pressed into the snow (`#b9caf2`, edge `#9fb3e6`) with 45° bends and round via dots, as on a real PCB. **Current** (gold `#ffcf33` light pulses) runs along them. A finished game's trace stays lit gold. | all paths |
| **Plated clip holes** on each pad | **The mats.** Each game's mat is a clip hole: copper ring (outer r 2.0, inner r 1.3, `#e0a800` → `#ffcf33`), a dark well (`#3a1020`) with a glow at the bottom. Kip clips his tail in. | 7 mats |
| **Bananas on coloured alligator clips** | **Banana Mountains**: three snowy giant bananas on the skyline, each bitten by a giant clip (red `#e8112d`, orange `#ff7420`, green `#2fb457`) whose cable swoops down and plugs into the back of the board. **Banana Bells** are the collectibles. | backdrop, §6 |
| **Banana keycap logo** | (1) **Kip**, the hero, is the keycap with the banana on top, alive. (2) The **tree topper** on the Great Circuit Tree is a giant banana keycap that presses down at the finale. | §5, plaza |
| **Alligator clips** | **Clip lamps**: lamp posts with an alligator clip head biting a glowing bulb. Kip's tail ends in a red clip. | paths, Kip |
| **Orange and green ribbon banners** | **Signs.** Every landmark name is a DOM ribbon banner (alternating `#ff7420` / `#2fb457`, white Fredoka 600 in the soft logo text style (§1A.2), notched ends, tilted −3°). The intro title is a ribbon too. | §4, §9 |
| **Single-weight line-art doodles** (box front: white/dark-red on red; box back: dark red `#9c0a1f` on red: a kid dancing on water-bowl pads, a cat-selfie setup, a pencil game controller on a notepad with alligator clips, a laptop with a music note, "banana piano!" thought clouds) | (1) **Doodle constellations**: the same five scenes as white line art in the night sky; each fills in as you collect bells. (2) **Cliff doodles**: the same drawings in dark red `#9c0a1f`, 0.08 u line weight, along the red cliff faces between the silkscreen symbols, exactly the back-of-box look. Line art only, no words inside the drawings. | sky, cliffs |
| **Concentric "touch" rings** (box back: orange/yellow rings where a foot or finger touches a pad) | **The touch ripple**: every touch in the world is shown with 3 concentric rings, orange `#ff7420` outside, yellow `#ffcf33` inside, expanding 0 → 1.6 u over 0.45 s on the ground: Kip clipping in, a hop landing on a pad, an elf stamping a letter, a penguin's belly slide stop. The same motif marks a pressed keycap in the UI (a small ring ripple behind it). | ground, UI |
| **Pixel accents** (box back: a green pixel down-arrow, a green pixel space-invader, a yellow pixel diamond; pixel caps headings) | Used **as three decorative icons only, never as type**: the green pixel ↓ that bobs over a clip hole during onboarding, the green pixel invader that marks the Glitch Cave / Bend Stone secrets, the yellow pixel diamond as the sparkle on collectible toasts. All UI text stays in the one rounded family (§1A). | icons |
| **Layered ribbon** (box back: orange ribbon over yellow and green ribbons, "MakeyMakey.com") | The **title ribbon** and the world signs are layered ribbons: the main ribbon (orange or green) with a thinner yellow `#ffd21f` and the other colour peeking out behind it at a 4° offset. | §1A.3, signs |
| **Hand-script "invention" in a white thought cloud** (box front) | The finale line *"You're an inventor!"* sits in a white thought cloud with small trailing puffs (the cloud is an SVG shape; the words stay Fredoka). The same cloud shape is Kip's thought bubble. | finale, Kip |
| **Silver-white keycap with a yellow banana** (box front logo) | Kip's body and the tree topper: a silver-white keycap (top `#f4f6fb`, sides graded `#d9dce6` → `#a9b0c2`, like the logo's metallic shading), flat yellow banana `#ffd21f` with a dark outline stripe. | Kip, plaza |
| **Fat rounded white logo type, red outline** | The world title card and the big shouts (DOM, Fredoka 700 in the logo text style: white fill, `#7d0718` stroke, soft shadow; §1A.2). | UI |
| **"AN invention KIT FOR EVERYONE"** | The world's promise: each landmark's GO prompt carries its DIY line (what to build the controller from) with a craft icon, and the finale banner says *"You're an inventor!"* | cards |
| **GameBender: banana button that lights, circuitry parallax** | **The Bend Stone** (secret): a GameBender console shrine with a big banana button that lights when you stand on it. CLICK there bends the world (§6.4). The red cliffs are the circuitry parallax layer. | secret |
| **GameBender pink `#f84bf7`** | Used once: the Glitch Cave and the Bend Stone. Pink means "bend". | secret |
| **Website: everyday objects** | Props the kit uses: foil, pencils, Play-Doh, pennies. Elves carry foil-wrapped gifts, a pencil fence lines the Earth strip, the snowmen have Play-Doh noses. | props |

**Commit (brand):** board-as-world, traces-as-paths, clip-holes-as-mats, Kip-as-keycap, Banana Mountains, current on the
beat. Everything else is decoration for these six ideas.

---

## 3. World map

### 3.1 Plan (top-down, 1 char ≈ 1.6 u in x, 2.75 u in z; camera looks from the bottom of the page)

```
 z         BANANA MOUNTAINS (z −70…−78)  🍌orange clip(−30)  🍌red clip(2)         🍌green clip(34)
−24   ┌──────────────cable plug────────────────ICEFALL/cable────────────────cable plug───────────┐  back header pins
−21   │ ·  ·  ·  ·  · ║ ·  ·  [W][A][S][D][F][G] ·  ║ ~~glitch cave~~  · ·  ·  ·  ·  ·  ·  ·  · │
−18   │       ░░░░░░░░╔══CLOCK TOWER══╗░░░░          ║~~~          LANTERN TERRACE (y1.2)        │
−15   │       ░ UP HILL plateau y2.4  ░             ║ ~ river      menorah  dreidel              │
−13   │       ░     (↑) MIDNIGHT      ░  CHIMNEY    ║ ~ ice              ╲                       │
−10   │  BELL     ░░░step step░░░       ROOFTOP     ║ ~                   ╲                      │
 −8   │ BANDSTAND      ║               RUNWAY ▲   ║ ~       ╭── SPACE ──╮       ╭─ CLICK ─╮    │
 −5   │    ▲           ║                  ║        ║ ~      │ 🌲     🌲 │       │  ROBO   │    │
 −2   │ (←)JINGLE ════ ◎ GREAT CIRCUIT TREE ═══(→)═╬═RESISTOR BRIDGE═│  TREE TRIM │═══════│  DOME   │    │
  1   │                ║   (train ring r8.5)      ║ ~      │   ARENA   │       │ code grid│    │
  4   │   COCOA        ║        ⊙station          ║ RINK   ╰──(SPACE)──╯       ╰─(CLICK)─╯    │
  7   │   MUG CAFÉ    (↓)                         ║ ~~~                                       │
 10   │  ⛄⛄⛄ choir     ║                          ═╬═CANDY BRIDGE          POST OFFICE ▲      │
 13   │                ║                          ║ ~                     📮 mailbox          │
 16   │ ★Bend═════════════════ EARTH STRIP (copper boardwalk) ══════════════(EARTH)══════════════│
 20   └────────────────────────── red PCB cliff, silkscreen ⏚ → ○ ─────────────────────────────┘
      x −34                  −15                       5                 15            27       34
```

### 3.2 The board (the ground)

| element | spec |
|---|---|
| board slab | 68 × 44 u, x −34…34, z −24…20, corner radius 6, top `y = 0`, thickness 3 (bottom `y = −3`). Side faces `#e8112d` with a 0.25 u `#ff3b4f` lip on top and `#7d0718` on the bottom 0.6 u. Silkscreen symbols on the front cliff (canvas texture, white `#ffffff` at 85 %): `←  ↑  ↓  →  ○  ○  ⏚` every 6 u, plus via dots. |
| snow top | the slab top covered with snow `#eef3ff`, shade `#c9d6f5` (Standard snow material, §7.5). A 0.6 u snow overhang rolls over the cliff edge as a pillowy lip (merged half-cylinders). |
| below the board | the board floats. Beneath it a soft void with a few lilac cloud puffs at `y −12` (instanced, 6). Far under-glow `#5a3aa8`. |
| walkable bounds | x −31…31, z −20.5…17.5 (hard but springy: Kip bounces off a soft snow bank with a "pomf"). At 10 u/s, 62 u ≈ 6.2 s. Running (12.5 u/s) ≈ 5 s. |

### 3.3 Zones and coordinates

| # | zone / landmark | board pad | landmark centre (x, y, z) | mat = clip hole (x, y, z) | footprint | height | ground |
|---|---|---|---|---|---|---|---|
| P | **Plaza**: Great Circuit Tree, train ring, signpost | cross centre | tree (−15, 0, −2) | (none) | plaza disc r 6 | tree 14 + topper 2.4 | snow, trace rings |
| 1 | **Jingle Jam**: Bell Bandstand | **←** | (−26, 0, −8) | (−25, 0, −2) | r 3.6 | 9.5 | snow |
| 2 | **Midnight Launch**: Countdown Clock Tower | **↑** | (−15, 2.4, −18.5) | (−15, 2.4, −13) | 5 × 4 | 13 (+2.4) | Up Hill plateau |
| 3 | **Chimney Drop**: Rooftop Runway | **→** | (−4, 0, −9) | (−4, 0, −2) | 6 × 5 | 11 | snow |
| 4 | **Cocoa Count Café**: the Mug | **↓** | (−22.5, 0, 6.5), faces (+1, 0, +0.6) | (−15, 0, 9.5) | r 3.4 | 6.5 | snow |
| 5 | **Tree Trim Showdown**: Twin-Tree Arena | **SPACE** circle | circle (15, 0.15, −2) r 6 | (15, 0.15, 3.2) | r 6 | trees 7.5 | red pad, snow rim |
| 6 | **Robo-Reindeer**: Robo Dome workshop | **CLICK** circle | circle (27, 0.15, −2) r 5.2, dome (27, 0, −4.5) | (27, 0.15, 2.4) | r 5.2 | 6 | red pad |
| 7 | **North Pole Post**: Post Office + Giant Mailbox | **EARTH** strip | office (18, 0, 10), mailbox (13.5, 0, 11) | (16, 0.2, 15.5) | 7 × 4 | 7 (mailbox 5) | copper boardwalk |
| H | **Lantern Terrace** (Hanukkah): menorah, dreidel | top header area | menorah (15, 1.2, −16.5) | (none) | 12 × 6 terrace | menorah 5 | raised y 1.2 |
| R | **Trace River**: frozen river + rink | — | centre line x = 5 ± 1.5 (sine, period 18 u), z −22…20, width 4 | — | rink oval (5, −0.3, 4), rx 4.5, rz 3 | — | ice y −0.3 |
| B1 | **Resistor Bridge** (on the → path) | — | (5, 0, −2), length 6, width 3 | — | — | arch 0.8 | wood |
| B2 | **Candy Bridge** (on the ↓→EARTH path) | — | (5, 0, 10), length 6, width 2.6 | — | — | arch 0.6 | wood |
| T | **Train station** (on the ring) | — | (−9, 0, 4) | (−9, 0, 4.8) station spot | 3 × 1.6 | 2.6 | platform |
| S1 | **Snowman Choir** | — | (−7, 0, 12), (−5.5, 0, 12.6), (−4, 0, 12) | — | — | 2.4 / 2.8 / 2.2 | snow |
| S2 | **Bend Stone** (secret) | — | (−30, 0, 16) behind a drift at (−28, 0, 14.5) | standing spot (−30, 0, 16.6) | 2 × 1.4 | 1.6 | snow |
| S3 | **Glitch Cave** behind the icefall | — | (5, 0, −21.5) | walk-in (5, 0, −20.2) | 3 × 2 | icefall 6 | ice |

### 3.4 Paths (traces), elevation, edges

- **The cross**: four arms from the plaza disc to the four arrow mats, as on the board: each arm is a glossy red
  pad `#e8112d` (6 u wide, a raised 0.08 u solder-mask surface, snow only on its edges) with a white arrow outline
  inlaid (0.3 u line) pointing outward, and the arm's clip hole (the mat) at the arrow's tip. Arms are framed with a low snow-bank
  border (0.35 u high) on both sides.
- **Bus traces** (single 1.6 u traces with 45° bends): plaza → Resistor Bridge → SPACE mat → CLICK mat; SPACE mat →
  Lantern Terrace ramp; ↓ mat → Candy Bridge → EARTH strip → Post mat; the EARTH strip runs the full width (x −28…28,
  z 15…18) as a raised copper boardwalk (y 0.2, `#e0a800` planks with `#a87400` seams, a pencil-post fence along the front).
- **Vias**: a round via dot (r 0.35, ring `#e0a800`) every ~4 u along a trace and at every bend. They give rhythm to
  the paths and are the "stepping beats" for footstep ticks (§8.3).
- **Up Hill**: plateau x −23…−7, z −20…−12, top y 2.4, with pillowy snow slopes on its sides (not walkable, Kip slides
  back). Reached by **4 snow steps** on the ↑ arm, z −8…−12, each 1.0 deep, 0.6 high, 5 wide, with red-and-white candy
  stripes on the risers. Walking up adds y smoothly (no jump needed).
- **Lantern Terrace**: x 9…21, z −19…−13, y 1.2, reached by a ramp from z −9 to −13 at x 13…17.
- **River**: ice surface y −0.3. Banks slope 0.3 → −0.3 over 1 u, so Kip can step onto the ice anywhere and slide.
  Bridges keep the path dry. The river starts at the **Icefall** (a frozen waterfall 6 tall, 4 wide, at x 5, z −22,
  where the red clip's cable plugs in) and ends at the front cliff as a small frozen icicle curtain over the edge.
- **Back header**: six squat pin posts (r 0.45, h 1.1, `#c9ced8` metal with gold tips) at x −13, −10.5, −8, −5.5, −3, −0.5,
  z −21.5 (left of the river), coloured by key: W A S D (white) F G
  (yellow). The back-pin row is where Player 2's twin appears (§5.6).
- **Cable plugs**: the three Banana Mountain cables plug into the back edge at (−20, 0, −23), (5, 0, −23) (into the
  icefall) and (24, 0, −23). Each plug is a giant red/orange/green alligator clip (6 u long) biting the board edge.

### 3.5 Skyline and backdrop (back to front)

| layer | z | content |
|---|---|---|
| sky dome | r 220 | vertical gradient (§7.1) + doodle constellations + stars + aurora |
| Banana Mountains | −70…−78 | three giant upright bananas, peeled tops pointing up, snow caps: (−30, −12, −70) h 38 tilt −8°, (2, −14, −78) h 46 tilt +4°, (34, −12, −70) h 36 tilt +10°. Banana `#ffd21f`, shade `#e0a800`, tip `#6b4a1a`, snow cap `#f5f9ff` on the top 22 %. Each has a giant clip (12 u) near the top, in the box-front order left to right: orange `#ff7420`, red `#e8112d`, green `#2fb457`, with silver jaws `#c9ced8`. |
| cables | −70 → −23 | three thick cables (tube r 0.6, catenary sag 14 u) in the clip colours, down to the plugs. Current pulses run down them on the downbeat (§6.1). |
| far ridge | −45 | a lilac snowy ridge (`#8f86d8` → `#b8b0f0`) with pine silhouettes (`#3b3a8f`), instanced. Fog takes it. |
| near forest | −26…−30 and sides x ±38 | snowy pine rows behind and beside the board, lower than the landmarks (h 4–7), as a dark frame (`#0b4a2a` / `#17784a`, snowy tiers). |
| below | y −12 | lilac clouds under the floating board. |

---

## 4. The seven landmarks

Shared rules for all seven:
- **Clip hole (mat)**: copper ring outer r 2.0, inner r 1.3, height 0.12; well disc r 1.3 at y −0.05, `#3a1020`; glow
  sprite at the bottom (size 2.6) in the game colour at 35 % when idle, 100 % when clipped. Two small via dots beside it.
- **Waking radius**: within 9 u of the mat the landmark "notices" Kip: its idle show runs at full energy, its sign pops
  in, its motif joins the music (§8.2). Beyond 14 u it idles at low energy (fewer moving parts, for performance).
- **Clip-in** (Kip's centre within 1.5 u of the mat centre, and he has slowed below 3 u/s or 0.25 s have passed):
  Kip's tail clip snaps into the hole (0.18 s), a gold current pulse runs from the hole up into the landmark (0.4 s),
  the landmark plays its **reaction** (below), the GO prompt slides up (§1A.6), and the rail's SPACE becomes the lime `GO` button. Leaving the hole unclips (a soft "pop"), and the card slides out.
- **Enter (SPACE or CLICK while clipped in)**: (1) Kip squashes like a pressed key, 0.12 s, with a "thock"; (2) the
  ring blooms gold, the current pulse runs into the landmark, the landmark plays its **enter beat** (below), 0.6 s;
  (3) the camera pushes in 25 % toward the landmark's door with the world tinting to the game's bezel colour, and a
  ribbon wipe (the game's ribbon colour, a diagonal band) crosses the stage from left to right, 0.45 s; (4) the host
  navigates to the game. Total 1.2 s. Under reduced motion: no push-in, a 0.3 s cross-fade to the bezel colour.
- **Stars**: each landmark has a **marquee of 3 star bulbs** (r 0.35, gold `#ffcf33` when earned, `#5a4a7a` unlit)
  on its front. Best stars from `ctx.store`.
- **Sign**: a DOM ribbon banner pinned 1.2 u above the landmark's top point (§7.6).
- **Card lines** below: the kicker is used only in the G menu list; the GO prompt (§1A.6) shows the title, the key
  icons with their one word, and the DIY line (without the "Make it from:" heading). Banner colour alternates: 1, 3, 5, 7
  orange `#ff7420`; 2, 4, 6 green `#2fb457`.

Sizes below are in u, colours in hex. "Merge" = one `F.toy` merged mesh.

### 4.1 Jingle Jam: The Bell Bandstand (← pad)

**Silhouette**: a round bandstand with a tall onion dome in red-and-white candy stripes. Five huge golden bells hang in
a curved row under the dome. On top, a giant banana sits as a weathervane. It reads as "music box".

| part | size | colour |
|---|---|---|
| base drum (stage) | cyl r 3.6, h 0.8 | `#f5f9ff` top, `#e8112d` sides with white piano-key stripes (canvas texture: 24 keys) |
| 6 posts | cyl r 0.22, h 4.2, on a circle r 3.0 | candy stripe (white/`#e8112d` spiral) |
| onion dome | lathe, r 3.9 at the base, 3.4 tall, onion profile | stripes `#e8112d` / `#ffffff` (8 segments), snow cap `#f5f9ff` |
| finial + banana weathervane | sphere r 0.35 + banana (curved capsule, 1.6 long) | `#ffcf33`, banana `#ffd21f` |
| 5 bells | lathe bell r 0.75, h 1.1, hung at y 4.0 on an arc across the front, x offsets −2.4, −1.2, 0, 1.2, 2.4 | gold `#ffcf33`, rims in the pad colours `#ff3b4f #ff8a1e #ffcf33 #2fbf6e #2ea8ff` |
| clappers | sphere r 0.18 | `#e0a800` |
| bunting | `F.stringLights`, posts to dome | `F.BULBS` |

- **Idle**: every bar (2.5 s), the bells swing in turn (a pendulum ±14°, 0.35 s each) playing the Jingle motif
  (§8.2) quietly; the weathervane banana turns slowly (0.1 rev/s). Musical-note sprites (white line-art, 0.6 u) rise
  from each swung bell and fade over 1.2 s (instanced, 10 max).
- **Clip-in reaction**: all five bells ring a glissando (pitches 72, 76, 79, 84, 88 at 0.06 s spacing), the dome
  stripes light up bottom to top (emissive 0 → 0.4 over 0.5 s), a gold burst from the dome top.
- **Enter beat**: the centre bell swings 60° and the camera dives under it (the bell "swallows" the camera).
- **Card**: kicker `CHRISTMAS · MUSIC`, title `JINGLE JAM`, keys `[←][↓][SPACE][↑][→] 5 BELLS · [CLICK] JINGLE`,
  Make it from: *5 foil cupcake liners (or bananas!) + real jingle bells*.

### 4.2 Midnight Launch: The Countdown Clock Tower (↑ pad, on Up Hill)

**Silhouette**: the tallest thing on the board after the tree. A slim purple clock tower with a huge glowing face and
a gold rocket-cone roof, and four striped launch tubes at its feet aimed at the sky. It reads as "big moment".

| part | size | colour |
|---|---|---|
| tower body | box 3.4 × 9 × 3.4, r 0.3, slight taper (top 2.8) | `#5b0ecc`, shade `#3d0a8a`, gold trim bands `#ffcf33` at y 3, 6 |
| clock face | disc r 1.5 on the front at y 7.2, rim torus r 1.55 | face `#fff4dc` emissive 0.6, rim `#ffcf33` |
| hands | boxes 0.12 × 1.1 and 0.12 × 1.4 | `#1f1a2e`. Set to 11:59 |
| 12 hour dots | small gold spheres r 0.09 | `#ffcf33` |
| roof | cone r 2.2, h 3.2 on a gold collar | `#ffcf33`, star finial (F.star, size 0.8) |
| launch pad | box 6 × 0.4 × 3, at z +2 from the tower | `#1f1a2e` with 4 foil squares `#d9dce6` (the stomp mat from the game) |
| 4 launch tubes | cyl r 0.45, h 2.2, tilted back 10°, on the foil squares | `#e8112d`, `#ffcf33`, `#2ea8ff`, `#2fbf6e` with white spiral stripes |
| confetti banners | two pennant strings | `#ffcf33` / `#f84bf7` / `#2ee6e6` |

- **Idle**: the minute hand ticks back and forth between 11:58 and 11:59 every bar (a "tick… tock" on the backbeat). Every
  9 s one tube launches a single firework (a `F.firework` rocket to y 26 above the tower, then a bloom in the tube's
  colour; at most 1 per 9 s when far, 1 per 4.5 s inside the waking radius). Sky above Up Hill is darker (§7.4).
- **Clip-in reaction**: the hands spin forward to 12:00 (0.6 s), the face glows gold, the four tubes fire in sequence
  (0.25 s apart: ← ↑ ↓ →), four small blooms. Shout DOM pill `3… 2… 1…` above the clock.
- **Enter beat**: the clock face opens like a door (rotates 100° on its left edge) and the camera flies into the glow.
- **Card**: kicker `NEW YEAR · RHYTHM`, title `MIDNIGHT LAUNCH`, keys `[ARROWS] 4 TUBES · [SPACE] COUNT / BOOM`,
  Make it from: *a stomp mat: 4 foil squares (socks on!)*.

### 4.3 Chimney Drop: The Rooftop Runway (→ pad)

**Silhouette**: a leaning stack of three gingerbread rooftops getting taller to the back, each with a smoking chimney,
and on top a ski-jump runway with a red cardboard-box sleigh pointing at the sky. It reads as "go fast".

| part | size | colour |
|---|---|---|
| roof 1 (front) | house 4 × 3 × 3, gable roof | walls `#c97a3d`, roof `#e8112d` with white icing scallops `#ffffff`, windows `#ffd66b` emissive 0.8 |
| roof 2 | 3.6 × 5.5 × 3, offset (−0.6, 0, −2), rotated 6° | walls `#8a4b2a`, roof `#1f9e5a` + icing |
| roof 3 (back, top) | 3.2 × 8 × 3, offset (0.4, 0, −4), rotated −5° | walls `#c97a3d`, roof `#2ea8ff` + icing |
| 3 chimneys | box 0.8 × 1.4 × 0.8 | brick red `#b0303a`, snow top; smoke puffs (instanced spheres, 12) |
| ski-jump runway | a curved ramp 1.6 wide, 5 long, from roof 3's ridge (y 9) curving up to y 11 | `#f5f9ff` with string lights on both edges |
| sleigh | cardboard box 1.8 × 0.9 × 1.1 + 2 runners | `#c99a5b` cardboard with `#e8112d` paint and a foil gift `#d9dce6` |
| landing strip lights | 10 bulbs from the mat to the house | `F.BULBS` |

- **Idle**: chimney smoke puffs on the bar (one puff per chimney per bar, staggered by a beat). Every 2 bars the sleigh
  rocks back and a foil gift slides out, arcs into chimney 2 (0.8 s), and the chimney puffs a gold-tinted cloud
  ("poomf"). The landing lights chase toward the house at 1.5 steps/s.
- **Clip-in reaction**: the sleigh launches off the ramp, flies one figure-eight loop around the tower (3 s path,
  sparkle trail of 30 gold glow points), lands back on the ramp. Shout `ZOOM!`.
- **Enter beat**: the sleigh swoops down to the mat, the camera "boards" it (follows it up the ramp and off into the sky).
- **Card**: kicker `CHRISTMAS · ARCADE`, title `CHIMNEY DROP`, keys `[↑][↓] STREET · [←][→] WHOA / ZOOM · [SPACE] DROP`,
  Make it from: *a cardboard-box sleigh + a foil gift to drop*.

### 4.4 Cocoa Count Café: The Mug (↓ pad)

**Silhouette**: a building shaped like a giant cocoa mug, its handle an arched doorway, a pile of marshmallows for a
roof, and steam curling up into a heart. It reads as "warm and yummy".

| part | size | colour |
|---|---|---|
| mug body | cyl r 3.0, h 4.5, 28 seg, slightly rounded rim | `#2ea8ff` glaze with a white band of snowflake dots, inside rim `#8a4b2a` cocoa surface at y 4.2 |
| handle-door | torus half r 1.4, tube 0.45 on the side facing the mat; door inside it `#fff4dc` emissive 0.7 | `#2ea8ff` |
| windows | 3 round windows r 0.55 | `#ffd66b` emissive 0.9 |
| marshmallow roof | 9 rounded cubes 0.9 on the cocoa surface | `#fff4dc`, one `#ff5fa2` |
| awning | half-cone striped `#ffffff` / `#0090b8` over the door | |
| counter of mugs | 4 stacks in front (2, 4, 6, 8 mugs), small mugs cyl r 0.3, h 0.45 | alternating `#e8112d` `#ffcf33` `#2fbf6e` `#ffffff` |
| steam | 3 ribbons (curved planes, additive, `#ffffff` 30 %) | |

- **Idle**: marshmallows bob (±0.08 u, offset phase) on the beat; the steam ribbons drift and, once every 4 bars, curl
  into a heart shape for 1 s. A tiny elf barista hops at the door every 2 bars.
- **Clip-in reaction**: marshmallows hop into the mug two at a time, and DOM number pills pop above: `2`, `4`, `6`, `8`,
  `10` (0.3 s apart) with rising notes; the windows glow brighter; a cocoa splash burst (`#8a4b2a`, `#fff4dc`).
- **Enter beat**: the camera tips over the rim and dives into the cocoa (a brown swirl wipe instead of the ribbon wipe).
- **Card**: kicker `MATH · SKIP COUNTING`, title `COCOA COUNT CAFÉ`, keys `[SPACE] POUR (HOLD) · [←][→] SCOOP SIZE ·
  [↑] SERVE · [↓] SPOON OUT`, Make it from: *a metal spoon + foil marshmallow pads*.

### 4.5 Tree Trim Showdown: The Twin-Tree Arena (SPACE circle)

**Silhouette**: the board's big round SPACE pad, raised 0.15 u, red with a white rim, its two clip holes holding two
identical tall trees, and a giant gold star on a pole between them with two foam hands. It reads as "versus".

| part | size | colour |
|---|---|---|
| SPACE pad | disc r 6, h 0.3 | `#e8112d`, white ring r 5.5–6 `#ffffff`, outer copper ring `#e0a800`. Snow drifts on the rim only. |
| 2 trees | `F.xmasTree` bare, h 7.5, in the two clip holes at (12.3, −3.5) and (17.7, −3.5) | tree 1 pot `#e8112d` (P1, front pads), tree 2 pot `#2fb457` (P2, back pins) |
| star pole | cyl r 0.15, h 6 at (15, −4.5) + `F.star` size 1.4 | `#ffcf33` |
| foam hands | two big mitten hands (merged spheres + capsules) at y 4 either side of the pole | `#ff5fa2` (P1) and `#2ee6e6` (P2) |
| ornament crates | 2 small crates at the tree feet | `#c99a5b` |

- **Idle**: a looped "ghost race": ornaments pop onto the two trees alternately, one every half bar, colour-coded
  (red ball, gold star, blue bell, green cane, the game's 4 ornaments). When a tree has 6, both trees flash their
  lights once (a slow 0.5 s swell, not a strobe), the ornaments fall off as snow puffs, and it starts over.
- **Clip-in reaction**: the two foam hands swing in and high-five over the star (0.4 s), with a clap and a gold burst;
  shout `HIGH FIVE!`. If P2 (Pip) is in the world, a second clip hole lights at the back of the pad (15, 0.15, −8.2) and
  the card says the 2-player line.
- **Enter beat**: both trees light fully and spin once, the camera rises between them to the star.
- **Card**: kicker `CHRISTMAS · 2-PLAYER RACE`, title `TREE TRIM SHOWDOWN`, keys `[ARROWS] ORNAMENTS · [SPACE] HIGH-FIVE`,
  2P line `[W][A][S][D] Player 2 on the back pins!`, Make it from: *foil-backed paper ornaments + a high-five star*.

### 4.6 Robo-Reindeer: The Robo Dome (CLICK circle)

**Silhouette**: a round orange workshop dome with a big gear for a door and a radar dish antler on top, and in front a
4 × 3 grid of floor tiles where a boxy robot reindeer marches out little programs. It reads as "robot workshop".

| part | size | colour |
|---|---|---|
| CLICK pad | disc r 5.2, h 0.3 | `#e8112d`, white ring, copper outer ring |
| dome | half sphere r 3.2 at (27, 0, −4.5) on a 0.6 drum | `#ff8a1e`, panel seams `#9a4508` (8 meridian bands), round porthole windows `#2ee6e6` emissive 0.7 |
| gear door | gear (12 teeth, r 1.3, 0.3 thick) on the dome front | `#ffcf33`, centre bolt `#1f1a2e` |
| antenna antlers | two branching tubes + red bulb tips | `#c9ced8`, bulbs `#ff3b4f` emissive |
| code grid | 4 × 3 tiles, 1.1 u, gap 0.1, at x 25.4…28.6, z −1…1.4 | tiles `#2f3043`, lit tile `#ffcf33`; arrow glyph decals (canvas, symbols only) |
| robo-reindeer | boxy toy 1.4 × 1.3 × 0.8, cube head, stick legs, antenna antlers, red nose bulb | body `#d9dce6`, panels `#ff8a1e`, nose `#ff3b4f` |
| 3 floating arrow cards | 0.8 × 1 cards that orbit the dome | white `#ffffff`, ink arrow `#1f1a2e` |

- **Idle**: the robo-reindeer runs a 4-step program every 2 bars: the matching arrow card flips and glows, the deer
  steps one tile per beat (a little hop, servo "bzzt"), and the tile lights under it. Programs cycle
  `↑ → ↓ ←`, `↑ ↑ → →`, `→ ↓ ← ↑`. The gear door turns 30° per bar.
- **Clip-in reaction**: the deer turns to face Kip, its nose blinks twice (0.5 Hz), it does a "dance program"
  (`↑ ↓ ↑ ↓` hops + a spin), the dome portholes light in sequence. Shout `BEEP BOOP!`.
- **Enter beat**: the gear door spins open (iris), the deer trots in, the camera follows through.
- **Card**: kicker `CODING · SEQUENCES`, title `ROBO-REINDEER`, keys `[ARROWS] CODE BLOCKS · [SPACE] RUN · [CLICK] UNDO`,
  Make it from: *foil arrow cards in a plus + a green RUN pad*.
- Note: inside the CLICK pad, CLICK still means "go in" when clipped (as everywhere).

### 4.7 North Pole Post: The Post Office and the Giant Mailbox (EARTH strip)

**Silhouette**: a long low red-brick post office with a clock gable, and beside it a giant round-topped red mailbox
taller than the roof with its flag up. Envelopes fly in a loop like a flock of birds. It reads as "letters".

| part | size | colour |
|---|---|---|
| post office | 7 × 4.5 × 4, gable centre with a round window | brick `#b0303a`, trim `#ffffff`, roof `#5b0ecc` with snow, windows `#ffd66b` emissive |
| giant mailbox | rounded box 2.4 × 4 × 2.4 with half-cylinder top, on a post 1 | `#e8112d`, slot `#1f1a2e`, white star decal |
| flag | box 0.15 × 1.4 + flag 0.9 × 0.6 | `#ffcf33` |
| 4 mail sacks | lumpy spheres r 0.8 in front of the office (x 15.5…20.5, z 12.5) | burlap `#c99a5b` with foil patches `#d9dce6`, colour ties `#ff3b4f` `#ffcf33` `#2ea8ff` `#2fbf6e` |
| envelopes | 14 instanced 0.6 × 0.4 planes, folded flap | `#ffffff`, red stamp corner `#e8112d` |
| sorting chute | a slide from the office side to the sacks | `#9fe0ff` ice |

- **Idle**: the envelope flock circles the mailbox (radius 3.5, y 4–6, flapping their flaps at 1.2 Hz each, phase
  offset), and one envelope per bar dives into the slot with a "fwip" while the flag bobs. The sacks wiggle when an
  envelope lands near.
- **Clip-in reaction**: the mailbox flag snaps up, the slot opens like a mouth, and the flock streams in; letter tiles
  pop up as DOM pills over the sacks (`A`, `B`, `C`, `D`, a different set each time from `north-pole-post-data.js`)
  with each sack's colour. Shout `YOU'VE GOT MAIL!`.
- **Enter beat**: an envelope flies at the camera, opens, and its white letter paper fills the screen as the wipe.
- **Card**: kicker `ENGLISH · PHONICS`, title `NORTH POLE POST`, keys `[ARROWS] 4 MAIL SACKS · [SPACE] READ IT`,
  Make it from: *4 paper bags with foil patches + a READ button*.

### 4.8 The plaza: Great Circuit Tree, train ring, signpost

- **Great Circuit Tree** at (−15, 0, −2): `F.xmasTree` h 14 with 30 ornaments + light strings that spiral as **traces**
  (the light string path is a 45°-bent zigzag, not a smooth spiral), base gift pile (8 gifts, `F.giftPile`). Plaza disc
  r 6 of red rug `#e8112d` with a white ring and four trace stubs. **Topper**: a giant banana keycap (keycap 2.4 × 1.6 ×
  2.4, white `#f4f6fb`, sides `#c9cede`, banana on top `#ffd21f`), glowing from a gold glow sprite (size 6) behind it.
  It slowly turns (0.05 rev/s). It counts games: 7 small gold lamps around the keycap's base light as games are played.
- **The Current Express** (toy train): a ring track r 8.5 around the tree (rails `#c9ced8`, sleepers `#8a4b2a`
  instanced 54), engine + 4 flat cars carrying: a giant banana, a gift, a dreidel, a cocoa mug. Engine `#e8112d` with a
  gold boiler band and a chimney puffing. Speed 2.2 u/s (one lap ≈ 24 s), it whistles on every 4th bar's downbeat. It
  crosses the four arm traces at **level crossings** with candy-striped gates that drop 1.5 s before it arrives. If Kip
  stands on the track, the train stops 2 u before him, rings its bell and waits; it never hurts.
- **Signpost** at (−11.5, 0, 1.5): a candy-cane pole with 7 arrow boards pointing to the 7 mats, each board in the
  game's colour. DOM labels appear on the boards only when Kip is within 6 u (`t-label` pills, §1A.2).

---

## 5. The hero: Kip the Keycap

### 5.1 Who

**Kip** is the Makey Makey banana keycap, come alive: a chunky white keycap with a banana riding on the top face, two
big friendly eyes on the front, little red legs, a red knitted scarf, and a tail that is a red alligator-clip cable.
He is original, on-brand and readable at 40 px. Kip is the "you" of the arcade: the logo, walking around.

| part | size | colour | notes |
|---|---|---|---|
| keycap body | rounded box, base 1.1 × 1.1, top face 0.86 × 0.86 (tapered), h 0.8, r 0.14, top face dished 0.05 | `#f4f6fb` top, `#d9dce6` sides, `#b8bfd0` toon shade | pivot at the feet |
| banana | curved capsule (8-segment tube along an arc), length 0.75, r 0.13, lying on the top face | `#ffd21f`, ends `#6b4a1a` | wobbles with secondary motion |
| eyes | two vertical ovals 0.13 × 0.2 on the front face, with a white sparkle dot | `#1f1a2e` / `#ffffff` | blink every 3–5 s (0.12 s) |
| cheeks | 2 discs r 0.07 | `#ff8fb1` | |
| legs | 2 capsules r 0.11, h 0.32 | `#e8112d` | |
| sneakers | 2 rounded boxes 0.24 × 0.12 × 0.32 | `#ffffff`, soles `#1f1a2e` | |
| scarf | torus segment around the body's waist + 2 tails 0.5 long | `#e8112d` with `#ffffff` stripes | tails flutter on a spring |
| tail cable | 12-point rope, length 2.2, tube r 0.05 | `#e8112d` | verlet, drags on the snow |
| tail clip | alligator clip 0.45 long | jaws `#c9ced8`, boot `#e8112d` | snaps into clip holes |

Total height 1.5 (with banana). Draws: body + banana + face merged (1), legs + sneakers (1), scarf (1), tail cable
(1, a dynamic tube or a thick line strip), clip (1). Casts a real shadow (HIGH/MID) plus a soft contact blob. Keycap
material: glossy plastic (`MeshPhysicalMaterial`, clearcoat 0.6, roughness 0.35; §7.5).

### 5.2 Movement feel

| parameter | value |
|---|---|
| walk max speed | 10 u/s |
| run | after a direction has been held 1.0 s: max 12.5 u/s, scarf flies flat, a snow kick-up puff every 0.15 s |
| acceleration | 60 u/s² (0 → walk speed in ~0.17 s) |
| braking (no key) | 70 u/s² (stops in ~0.15 s), with a little 0.1 s "skid" lean back |
| diagonals | two arrows → normalised direction (no faster diagonals) |
| turning | facing yaw eases to the move direction at 16 rad/s; a 180° turn shows a quick pivot squash (scale 1.15, 0.85, 1.15 for 0.08 s) |
| step bob | a hop of 0.12 u every 0.26 s while walking (0.2 s while running), squash 0.92 on landing, legs swing ±35° |
| lean | 8° into the direction of motion at full speed, 14° when running |
| bump | hitting a solid prop: pushed out along the normal, squash 0.8, a "boing" (§8.3), two little star sparks; no damage |
| steps / slopes | y follows the ground height with a 0.08 s smoothing; the 4 snow steps give a small extra hop each |
| collision | Kip is a circle r 0.55; props have circle or box colliders listed with each landmark footprint; the river banks are walkable |

**Hop (SPACE when not clipped in; CLICK zips instead, §9.2)**: a keycap press then spring: squash to 0.7 height for 0.06 s, then up
1.1 u over 0.36 s (ease out quad up, ease in quad down), stretch 1.2 at the top, land squash 0.8, snow puff. A soft
"thock" + a rising boing (§8.3). Hopping onto a clip hole from the air clips in at once with an extra-big snap. Hops
can be chained (no cooldown other than the 0.36 s air time).

**Ice (the river and the rink)**: acceleration 14 u/s², braking 1.6 u/s² (you glide ~4 u after letting go), max
13 u/s. Kip turns his feet sideways and holds his arms… he has no arms, so his scarf tails stick out like arms. While
sliding over 6 u/s a thin ice-spray trail (white sparkles, 2 per 0.1 s). Pressing the opposite arrow on ice makes a
spin (yaw +720° over 0.6 s). A hop on ice lands with a 360° twirl and a skate "shhk".

**Footprints in snow**: instanced quads (two little sneaker ovals, 0.18 × 0.3, colour `#c9d6f5` at 70 %, y 0.01), one
every 0.45 u of travel, alternating left and right 0.16 u off the centre line, rotated to the heading. Ring buffer of
160; each fades over 14 s. Not on traces (traces get a faint gold blip under the foot instead), not on ice. The tail
clip draws a thin wiggly groove line behind him in fresh snow (a second instanced buffer, 200 dashes, fade 8 s).

### 5.3 Idle animations (no key for…)

| idle | action |
|---|---|
| 3 s | looks left and right (eyes slide), banana wobbles |
| 7 s | catches a falling snowflake on top: it lands on the banana, Kip goes cross-eyed and sneezes it off ("tchoo!", a tiny puff) |
| 12 s | **key tap dance**: presses himself down 4 times on the beat with a soft "thock" per press, the snow under him ripples |
| 20 s | lies on his back and makes a **snow angel** (keycap-shaped!); the imprint stays (a decal, 1.6 × 1.6, fades after 60 s) |
| 30 s | taps his tail clip on the ground and current sparks run along the nearest trace toward the nearest unplayed game (a gentle self-hint, same as F §9.3) |

Any key cancels an idle with a little startled hop.

### 5.4 When Kip comes back from a game

Kip pops out of the landmark's clip hole like a key springing up: from y −1 to 1.6 and back to 0 (0.5 s), a burst in
the game's colours, and his scarf spins. Then the stars fly (§6.6).

### 5.5 Camera

The world uses its own camera rig (ENGINE §12.1) instead of the stage's fixed follow.

| setting | value |
|---|---|
| projection | perspective, fov 32 |
| default | tilt (pitch down) 38°, distance so the view spans 34 u wide (`fit [34, 19]`), target y 1.2 |
| follow | target = Kip + lead; a critically damped spring, ω = 5.5 /s (settles in ~0.6 s) |
| lead | velocity × 0.28, clamped to 3.2 u (you see where you are going); on ice 0.4, clamp 4 |
| vertical framing | Kip sits at 58 % from the top (a little low, so there is more world ahead/behind than below) |
| near a landmark (within 9 u of a mat) | the target eases 35 % toward the landmark centre, the span eases to 28 u, the tilt to 32° (it looks up a bit, so the landmark is tall in frame). Blend 0.8 s. |
| clipped in | span 24 u, tilt 30°, target the mid-point of Kip and landmark top, a slow 0.6°/s orbit ±4° (off with reduced motion) |
| Up Hill | target y follows Kip's y |
| sway | a 0.15 u breathing drift (0.07 Hz) on HIGH, off with reduced motion |
| limits | target x −20…20, z −14…10 (the board edge never shows past the snow lip, except deliberately in the intro) |
| shake | `S.bump` only for the finale and fireworks over 6 u away (1–2 px) |

**Intro fly-over** (first visit per session; 5.2 s; any key skips to the end in 0.4 s):

| t (s) | camera | what happens |
|---|---|---|
| 0.0 | high and far: target (2, 18, −60), tilt 8°, span 110 u, looking at the Banana Mountains | the music bed starts with a sleigh-bell roll and a soft pad chord; aurora on |
| 0.0–1.6 | holds, slow push | the three clip cables pulse: current runs down them on beats 1, 2, 3 (orange, red, green), with a rising 3-note "zap" (§8.4) |
| 1.6–3.6 | swoops down along the red cable, over the icefall, over the board | the current reaches the board; the traces light up across the whole board from the back to the front (a wave, 1.2 s); every landmark's sign pops in briefly |
| 3.6–4.8 | settles to the plaza: target (−15, 1.2, 1), tilt 38°, span 34 | the Great Circuit Tree's banana keycap topper presses down and up ("thock") |
| 4.8–5.2 | holds | Kip springs out of the plaza's centre clip hole (the tree's base hole at (−15, 0, 4.5)), "boing", lands facing the camera, waves his scarf |

Return visits (`?from=<id>`): no fly-over. The camera starts framed on that landmark (the near-landmark framing) and Kip
pops out of its clip hole (§5.4).

### 5.6 Player 2: Pip

Any of **W A S D** pressed for the first time: **Pip** pops out of the back header pins (x −6, z −21): Kip's twin
with a green scarf (`#2fb457`) and a green clip. W A S D = up / left / down / right for Pip (the back of the board).
The camera frames both (span grows to fit both + 6 u margin, max 46 u). Pip can't enter games alone (only Kip's clip-in
opens the card), but standing on the Tree Trim Showdown back clip hole with Kip on the front one lights both and shows
`2 PLAYERS READY!`. If Pip is idle for 40 s he waves and goes back into the pins.

---

## 6. Life and magic

### 6.1 The heartbeat: current on the beat

The world runs on a **bar clock**: 96 BPM, 4/4 → 1 beat = 0.625 s, 1 bar = 2.5 s. The music engine (§8) owns it and
emits `beat(n)` and `bar(n)` events. Things on the clock:

- **Cable current**: on each bar's downbeat a current pulse (a gold glow sprite, size 3, + a bright band on the cable,
  0.5 s) runs down one Banana Mountain cable (orange, red, green, rest; 4-bar cycle), enters the board at its plug and
  then runs along the traces as a **trace pulse** (a moving gold glow, 18 u/s) toward the landmark Kip is closest to,
  ending in a small sparkle at its clip hole. Played games' traces pulse along their whole length.
- **Tree lights** breathe (+20 % emissive) on beats 1 and 3.
- **Clip lamps** brighten slightly on the downbeat (+15 %, 0.3 s decay).
- Landmark idle shows are scheduled on bars (listed in §4).
- With reduced motion: pulses become a steady soft glow on the traces, no breathing.

### 6.2 Ambient actors

| actor | count | where / path | motion | detail |
|---|---|---|---|---|
| Current Express | 1 train (5 parts) | plaza ring r 8.5 | 2.2 u/s, toots every 4 bars | §4.8 |
| Elves | 6 | 3 loops: post office → plaza tree (carrying envelopes/gifts), café ↔ plaza (carrying mugs), workshop ↔ arena (ornament crates) | 3 u/s along traces, hop gait; stop and wave at Kip within 2.5 u (once per 20 s each) | toy mesh 0.9 tall: green tunic `#1f9e5a`, red hat `#e8112d` with pompom, cream face `#ffe2c4`; 1 instanced mesh + 1 for carried items |
| Penguins | 4 | the rink (5, 4) | figure-eight skating at 2.5 u/s, one per 20 s does a belly slide or a spin | black `#1f1a2e` / white / orange feet `#ff8a1e`, red or green earmuffs |
| Reindeer (real ones) | 3 | grazing in the snow near the Robo Dome (31, −9), (22, −10), (33, 2) | idle head bobs, one hops every 8 s; they follow Kip's position with their heads | `#a8693a`, antlers `#e8d2a8`, one with a red nose that glows softly |
| Snow bunnies | 5 | random hops in the open snow (front-left, terrace edge) | flee from Kip at 3 u (hop away), return later | white, pink ears; 1 instanced mesh |
| Envelope flock | 14 | around the mailbox | §4.7 | |
| Smoke puffs | 24 | chimneys, train, café | rise 1 u/s, grow, fade 2.5 s | 1 instanced mesh |
| Snowfall | 260 HIGH / 120 LOW | follows the camera, volume 60 × 30 × 40 | slow fall 0.8 u/s with sway | `F.snowfall` |
| Fireflies of current | 40 | hover above traces near Kip | tiny gold specks drifting, 0.2 Hz | glow points |

### 6.3 Sky magic

- **Ribbon Aurora**: 3 wide curtain ribbons (plane strips 160 × 14 u, 48 segments, additive, vertex-animated sine
  waves at 0.04–0.07 Hz) across the back sky at y 40–60, z −120. Colours are the box ribbons: orange `#ff7420`, green
  `#2fb457`, and a pink `#ff5fa2` thin one. Opacity 0.18–0.35, top edge fades out. It brightens to 0.5 for clear-sky weather and the finale.
- **Doodle constellations**: 5 line-art drawings (canvas textures, white strokes 6 px on transparent, 512²), on sky
  planes at r 180, y 50–90: *banana piano!* thought cloud (above the left banana), *a kid dancing on water-bowl pads* (centre),
  *laptop with a music note* (right), *cat selfie* (a cat at a water bowl on a foil pad, laptop camera; high left),
  *notepad game controller with clips* (high right): the box-back scenes. Unlit they are faint dots at 15 % opacity;
  each one fills in (strokes animate along, 2 s) after every 5th Banana Bell. Each star in them twinkles slowly (≤ 0.3 Hz).
- **Stars**: 500 points (HIGH) / 220 (LOW), slow twinkle.
- **Shooting stars**: every 25–40 s a doodle-style shooting star (a white line with a looping tail) crosses the upper
  sky in 1.2 s with a soft "shhhing" (§8.3). If Kip is standing still when it passes, a Banana Bell drops from the sky
  onto a random spot within 8 u of him (only bells not yet collected; max 3 of the 24 come this way).
- **Fireworks over Up Hill**: §4.2. New Year's countdown is the clock tower's job; the rest of the sky stays calm.
- **Weather cycle** (180 s loop): light snow 90 s → **flurry gust** 12 s (snow count ×1.6, flakes slant 25° to the
  right, a wind whoosh, banners flutter, Kip's scarf blows) → clear sky 50 s (snow 20 %, aurora brighter, more shooting
  stars) → light snow. Reduced motion: light snow only, no gusts.

### 6.4 Seasonal set: Lantern Terrace (Hanukkah) and New Year

- **Menorah** at (15, 1.2, −16.5): a 9-branch menorah 5 tall (gold `#ffcf33`, shade `#e0a800`), the shamash (centre)
  0.8 higher. Candles white with blue stripes (`#ffffff` / `#2ea8ff`). Flames are glow sprites (warm `#ffb347`, size
  0.9) with a gentle 0.4 Hz sway. At first visit only the shamash is lit.
- **Gelt**: 8 gold coins (r 0.35, `#ffcf33` with a `#e0a800` rim and a star-of-light emboss, foil gold) hidden around
  the world (§6.5). Each gelt you collect lights one candle, right to left as is customary, the shamash leaning over to
  light it (0.6 s). When all 8 are lit: the **Lantern Ceremony**: the terrace's paper lanterns (12, blue `#2ea8ff` and
  white, hung on lines) light one by one along the lines, a warm glow fills the terrace, a gentle 8-note rising motif
  plays (§8.4), and the big dreidel spins.
- **Dreidel** at (19, 1.2, −14): 2.2 tall, four faces blue `#2ea8ff` / white / gold / blue, with the four letters as
  carved shapes (geometry, not text). Idle: it slowly tilts and spins once per 8 bars. Standing next to it and pressing
  SPACE spins it (a mini secret): it lands on a random face and drops 0–3 bonus confetti; once per visit it drops a
  Banana Bell.
- **Tasteful**: no religious figures, no words on 3D objects. Christmas is the main event; Hanukkah has its own
  terrace with its own glow; New Year owns the hill and the fireworks.

### 6.5 Collectibles and what they unlock

| collectible | count | look | where | what it does |
|---|---|---|---|---|
| **Banana Bells** | 24 (an advent count) | a golden banana curled into a bell shape with a clapper, 0.7 u, floating at y 1.0, spinning 0.5 rev/s, gold glow under it | see list below | collect = chime + count; every 5 fills a sky constellation; unlocks at 6 / 12 / 18 / 24 |
| **Gelt** | 8 | §6.4 | 8 spots | lights a menorah candle; 8 = Lantern Ceremony |
| **Stars** | 21 (3 per game) | gold star bulbs on landmark marquees | earned in games | 7 games lit = Grand Circuit finale |

Banana Bell spots (y = ground + 1.0): (−29, −16) behind the bandstand · (−20.5, −19) on Up Hill's back corner ·
(−9, −19) Up Hill right edge · (−15, −8.5) on the top snow step · (−4, −15) behind the Rooftop Runway · (−4, 5.5) on
top of roof 1 (hop from a gift pile at (−2, 0, 4.5)) · (5, −10) mid-river on the ice · (5, 15) the river mouth ·
(5, −1) under the Resistor Bridge (walk on the ice beneath it) · (9.5, −8.5) between the arena and the river ·
(15, −4.5) the top of the star pole (hop from a crate at the tree foot) · (22, −11) by the grazing reindeer ·
(31, −8) behind the Robo Dome · (31, 6) the CLICK pad's far rim · (23, 17) the far end of the Earth strip ·
(13.5, 15) under the mailbox · (−28, 17) the Earth strip's west end · (−26, 11) behind the café · (−9, 13) inside
the snowman choir · (−15, 5.6) on the train ring (ride the train to grab it: it rides on the gift car) · (−9, 4.8)
the station roof · plus 3 from shooting stars (§6.3). (21 fixed + 3 sky = 24.)

Gelt spots: (−31, −3) · (−20, −14.5) Up Hill · (−1, −20) back header · (5, 8) rink centre · (11, −19) terrace corner ·
(26.5, −0.5) on the code grid · (19.5, 17) the Earth strip · (−18, 12.5) by the café.

**Unlocks** (a small DOM toast with a ribbon: `NEW! …` and the item, + a jingle):

| bells | unlock |
|---|---|
| 6 | **Kip's Santa hat** (auto-worn; a hat rack appears by the station where CLICK while standing on it cycles hats) |
| 12 | **Snow globe shake**: on the station's hat rack spot, SPACE shakes the whole world (camera wobble 0.6 s, snow ×3 swirls up and settles, a glassy "whoosh-shimmer"). Off with reduced motion (it becomes a gentle snow-up only) |
| 18 | **Antlers + party hat** for Kip, and the train gets a passenger car: SPACE at the station gives Kip a ride (one lap, the camera rides along low, 24 s; any arrow hops off) |
| 24 | **Aurora Concert**: all 5 constellations play: the full carol with every zone layer at once, 6 fireworks over Up Hill, the aurora at full strength (once; replayable from the station spot with CLICK) |

All counts persist in `ctx.store` (`world.bells` as a 24-bit list, `world.gelt`, `world.hats`).

### 6.6 Coming home from a game (the star reaction)

1. Kip springs out of the clip hole (§5.4).
2. If the game gave new stars: the stars appear as gold 3D stars over the landmark and fly one by one (0.35 s apart)
   into the landmark's marquee bulbs, each with a rising chime (79, 83, 86) and a small gold burst; then a copy of
   each flies to that game's world badge (its star dots, §1A.6).
3. First time the game is completed: **the circuit closes**: a current pulse runs from the landmark back to the plaza
   along its trace, which stays lit gold from now on; one of the 7 lamps on the tree's keycap topper lights; the
   landmark's sign gets a gold check tab. Shout `CIRCUIT COMPLETE!`.
4. A one-line bubble from Kip (DOM, ≥ 20 px): *"Nice! 4 more circuits to light."* (or *"Try another pad!"*).

### 6.7 Secrets

| secret | where | trigger | payoff |
|---|---|---|---|
| **Banana piano bridge** | Resistor Bridge (5, 0, −2) | walk across: its 8 planks are striped like a resistor's colour bands | each plank plays a note of the F major scale (65…77) under Kip's feet; walk the whole way in one go = the bridge lights rainbow and a Banana Bell pops out (once) |
| **Snowman choir** | (−7…−4, 0, 12) | bump the three snowmen left to right | they sing F, A, C (65, 69, 72) as you bump; in order = they sing the chord together + wear Santa hats + a Banana Bell |
| **Penguin pal** | the rink | skate one full lap of the rink without stopping (within 10 s) | the penguin with the red earmuffs follows Kip around the world (until the next visit), waddling behind |
| **Glitch Cave** | behind the icefall (5, 0, −20.2) | walk into the icefall | the screen gets a gentle GameBender "glitch": pink `#f84bf7` scanlines at 20 %, chromatic offset 2 px, for 4 s (no flashing; under reduced motion only a pink tint); the world shows its **PCB view**: the snow fades to 30 % and every trace on the board glows pink; a hidden Banana Bell and a pink keycap hat for Kip |
| **Bend Stone** | (−30, 0, 16) behind a drift | stand on it: the banana button on the console lights (GameBender reference) | while on it, CLICK cycles a **world bend**: `BIG SNOW` (snow ×2.5, bigger flakes) → `MOON HOPS` (hop 2.5 u, slow fall) → `TINY KIP` (Kip 0.6×, everything feels huge) → `NORMAL`. A pink ribbon toast names the bend. "What if you could change the rules?" |
| **Train trick** | the plaza | walk 3 full laps around the tree | the train plays a long whistle chord and the tree topper keycap does a quick double press; Kip gets antlers early |
| **Shooting-star wish** | anywhere | stand still under a shooting star | §6.3 |

---

## 7. Lighting and palette

### 7.1 Time of day: forever blue hour

It is always the magic 20 minutes after sunset on Christmas Eve: dark enough for glows, bright enough to read. Not
pitch night (cozy rule: the ground stays light).

| item | value |
|---|---|
| sky gradient (dome, top → horizon) | zenith `#0b1240` → 55 % `#2b2f86` → 80 % `#7b6fe0` → horizon `#ffb3c9` (a pink band 6° high behind the Banana Mountains) |
| fog | `THREE.Fog('#8a7fe0', 55, 170)`: the mountains and far ridge go lilac; the board stays clear |
| hemisphere fill | sky `#c9d4ff`, ground `#ffd6e4`, intensity 0.9 |
| key light (moon) | directional `#e6ecff` 1.6 from (−0.45, 1, 0.55) (upper left, front), **casts the shadow** (§7.1b) |
| rim light | directional `#9fe0ff` 1.1 from (0.2, 0.6, −1) (behind), no shadow: gives landmarks and Kip a crisp cool edge against the sky |
| environment | a PMREM env map from three's procedural `RoomEnvironment` (examples/jsm/environments, built once at start, 256 px), tinted by `scene.environmentIntensity = 0.35`: the soft glossy reflections on keycap plastic, ornaments, bells, ice |
| warm fill | point lights (no shadows): HIGH 3, MID 1: tree base `#ffb347` 1.6 r 14; café door `#ffb347` 1.0 r 9; the clip hole Kip is in (game colour, 1.2, r 6). LOW: emissive + glow sprites only |
| emissive | windows `#ffd66b` 0.8, clock face 0.6, portholes 0.7, bulbs 1.0, current pulses 1.5, flames 1.2: these are what blooms; nothing else emits |
| baked AO | every merged prop darkens its vertex colours by up to 18 % near the ground (y < 0.6 u, smoothstep) and in concave joins (parts tagged `ao: 0.1–0.25` in `F.toy`); the board gets an AO ring texture under each landmark (a radial dark blur, 30 %, multiplied in the snow texture) |
| contact shadows | soft blob shadows under Kip, actors and small props on every tier (they anchor things even where the shadow map is soft) |
| tone mapping | ACES Filmic, exposure 1.05, sRGB output |

### 7.1b Render pipeline: the premium target within budget

Target: the polish of a premium console 3D platformer: soft rounded shapes, rich soft light, real shadows, an
ambient-occlusion feel, bloom on lights, a gentle tilt-shift (toy-diorama) depth of field, glossy and plush materials,
crisp silhouettes. All in three.js r170 from the same CDN as the kit (`three@0.170.0/examples/jsm/...`).

| technique | spec | HIGH | MID | LOW |
|---|---|---|---|---|
| **shadow map** | key light only, `PCFSoftShadowMap`; an orthographic shadow camera 44 × 44 u that follows Kip, snapped to shadow texels (no shimmer); bias −0.0004, normalBias 0.03; `radius` 3. Casters: landmarks, tree, train, Kip/Pip, actors, signpost, lamps. Receivers: board snow, plaza, pads, boardwalk, ice. Static casters skip re-render: `shadow.autoUpdate = false`, update when the camera target moved > 0.5 texel or every 2nd frame | 2048² | 1024², every 2nd frame | **off** (blob shadows only) |
| **materials** | `MeshStandardMaterial` with vertex colours for merged props (roughness 0.62 plush/painted, 0.35 plastic, 0.25 ornaments/bells, metalness 0 except bells, clips, rails, menorah 0.6 / roughness 0.3); `MeshPhysicalMaterial` for Kip's keycap (clearcoat 0.6), ice (clearcoat 1, roughness 0.08) and glass bulbs; a 2-tone "soft toon" boost via `onBeforeCompile` (terminator softened with smoothstep 0.35–0.6, so shapes read graphic but lit softly) | full | full, no clearcoat | `MeshLambertMaterial` + baked AO, no env map |
| **rounded geometry** | nothing has a hard box edge: `RoundedBoxGeometry` (examples/jsm/geometries) or the kit's `S.box(..., { r })` everywhere (r ≥ 8 % of the smallest side), lathe profiles with rounded rims, capsules for limbs, tori for rims; ≥ 24 radial segments on big round things | full | full | segments halved |
| **post chain** | `EffectComposer` (examples/jsm/postprocessing): `RenderPass` → `UnrealBloomPass` (strength 0.55, radius 0.45, threshold 0.85, at half resolution) → one custom `ShaderPass` **"finish"** (tilt-shift: a vertical 9-tap blur whose strength grows outside a 0.42-high focus band centred on Kip's screen y, max 2.5 px; vignette: offset 0.95, darkness 0.35, tinted `#1a1450`; grade: lift shadows toward `#1a1450` 6 %, saturation 1.08) → `SMAAPass` → `OutputPass` (ACES + sRGB) | all | bloom at quarter res, FXAA instead of SMAA, no tilt-shift | **no composer**: direct render, `antialias: false`, glow sprites stand in for bloom, a CSS radial-gradient vignette over the canvas |
| **procedural textures** | canvas, built once: snow sparkle (512², soft blue dots + tiny bright glints that catch bloom), PCB trace grooves + vias (2048 × 1024 board map, also the trace emissive mask for current), ice cracks (256²), cliff silkscreen (1024 × 64), banana ridges (256²), AO rings (128²) | all | snow 256² | no sparkle, board map 1024 × 512 |
| **glow sprites** | `F.glowPoints` (additive) for flames, bulbs, pulses: small on HIGH/MID (bloom does the halo), bigger on LOW | 0.6× size | 0.8× | 1.0× |
| **pixel ratio** | | ≤ 1.5 | ≤ 1.25 | 1.0 |

The kit's stage today makes toon materials and no composer. The world sets its own materials and renders through the
composer by taking over the render call (ENGINE §12). Silhouettes stay crisp without ink outlines: rim light +
bloom + fog separation do that job.

### 7.2 Brand palette in the world

| token | hex | use |
|---|---|---|
| makey red | `#e8112d` | the board slab, pads, Kip's scarf/legs, roofs |
| red light / dark | `#ff3b4f` / `#7d0718` | cliff lip / cliff base, title outline |
| white | `#ffffff` / snow `#eef3ff`, shade `#c9d6f5` | snow, keycap, stripes |
| banana | `#ffd21f`, shade `#e0a800`, tip `#6b4a1a` | bananas, Kip's banana, bells |
| copper / gold | `#e0a800` → `#ffcf33` | clip holes, vias, boardwalk, current |
| trace | `#b9caf2`, edge `#9fb3e6` | paths |
| ribbon orange | `#ff7420` | banners, aurora, orange clip |
| ribbon green | `#2fb457` | banners, aurora, green clip, Pip |
| clip silver | `#c9ced8` | clip jaws, rails, pins |
| ink | `#1f1a2e` | text on white panels, icon strokes, eyes |
| bend pink | `#f84bf7` | Glitch Cave, Bend Stone only |
| game colours | jingle `#e8112d`, chimney `#1f9e5a`, tree-trim `#2fa8e8`, midnight `#f5b400`, robo `#ff8a1e`, post `#7a2ee8`, cocoa `#0090b8` | clip-hole glow, card kicker, sign check tab (the `F.FRAMES` bezel colours) |

### 7.3 The bezel

The world's bezel is the **box red** (`F.FRAMES.xmas1`: frame `#e8112d`, frameDark `#7d0718`) with the snow cap
(`F.dressBezel`, kicker holly `#1f9e5a`). The world is the box; each game then has its own coloured bezel.

### 7.4 Colour script per zone

| zone | mood | accents | light |
|---|---|---|---|
| Plaza | warmest, the heart | red rug, gold tree light | tree point light, gold |
| Jingle Jam | candy bright | red/white stripes, gold bells | dome emissive on clip-in |
| Up Hill / Midnight | darkest sky above it: a local sky darkening (a dark navy `#05081f` gradient card behind the tower at z −40, 30 % opacity) so fireworks pop | purple, gold | clock face |
| Chimney Drop | gingerbread warm | brown, red, green, icing white | windows |
| Cocoa Café | cozy | sky blue mug, cream, cocoa | door + windows, warm point light |
| SPACE arena | sporty, saturated | red pad, pink vs cyan hands | tree lights |
| CLICK dome | techy | orange, cyan portholes, ink tiles | portholes, lit tiles |
| Earth strip / Post | storybook | brick red, purple roof, copper boardwalk | windows |
| Lantern Terrace | calm, blue-white-gold | blue lanterns, gold menorah | candle glows |
| River | cool, glassy | ice `#bfe9ff` with emissive `#3a8fd0` 0.25, white cracks pattern (trace-shaped, canvas texture) | reflected glows (a few sprites on the ice under lamps) |

### 7.5 Materials

- Everything merged: `F.toy` parts with vertex colours on the shared Standard material (§7.1b), per-part roughness via
  a second vertex attribute (or 3 material buckets: plush 0.62, plastic 0.35, glossy 0.25).
- **Snow**: Standard, roughness 0.9, colour `#eef3ff`, the sparkle texture as both map detail and a faint emissive
  mask (glints bloom), normal-free (the pillowy shapes carry it).
- **Ice**: Physical, `#bfe9ff`, clearcoat 1, roughness 0.08, emissive `#3a8fd0` 0.2, crack texture; a moving sheen
  strip (additive plane, 0.3 u/s); reflections come from the env map.
- **Keycap plastic** (Kip, the tree topper, the badges' 3D twins): Physical, clearcoat 0.6, roughness 0.35, white.
- **Plush** (scarves, elves' tunics, mail sacks, marshmallows): Standard roughness 0.8 + a sheen-like rim boost
  (`MeshPhysicalMaterial.sheen 0.5` on HIGH).
- **Metal** (bells, clips, rails, menorah, coins): Standard metalness 0.6, roughness 0.3.
- **Board cliffs**: Standard roughness 0.5 with the silkscreen texture; a glossy solder-mask look.
- **Banana Mountains**: Standard roughness 0.7, ridge texture, darker tip; fog does the rest.

### 7.6 The UI layer (DOM, in the brand)

All UI follows §1A. In the world:
- **Ribbon sign** (landmark names): `t-sign` in the logo text style on the box ribbon (§1A.3), with the game's 3 star
  dots under it. Pops in with a 0.25 s overshoot within 9 u, out at 12 u; at most 3 signs (the nearest 3).
- **World row**, **GO prompt** and **rail**: §1A.6.
- **Shouts**: `t-shout`, logo text style, ≤ 2 words, float up and fade in 0.9 s.

---

## 8. Audio design

All synthesis through `kit.sfx` (so mute works) plus a small music scheduler (ENGINE §12.3). Mix targets are
`gain` values passed to `sfx.note` etc.

### 8.1 The music bed: "Cool Yule Lounge" (public-domain carols, our own arrangement)

The user's brief: *a little more Christmas-ish, but still cool*. So the bed is a **swinging holiday jazz lounge**:
walking upright bass, brushes, a sleigh-bell shaker on the off-beats, warm brass-pad chords, vibraphone and celesta
carrying **real carol hooks** reharmonised with 7th, 9th and 13th chords. Instantly Christmas, never cheesy, never
a ringtone. Only public-domain melodies are quoted (listed below); harmonies, voicings and grooves are ours. Do not
copy any modern recording's arrangement (no Guaraldi voicings, no famous pop-carol licks): genre feel only.

- **Key** F major. **Tempo** 96 BPM (beat 0.625 s, bar 2.5 s: the world's bar clock, §6.1). **Swing**: 8ths at 2:1
  (the "and" falls at 0.667 of the beat). 4/4.
- **The loop** is 16 bars (40 s) in three parts:
  - bars 1–8 **Hook**: *Jingle Bells* chorus (J. L. Pierpont, 1857, PD), first half.
  - bars 9–12 **Quote slot**: the nearest zone's carol quote (§8.2), with its own chords; at the plaza it plays
    bars 1–4 of the hook again.
  - bars 13–16 **Turnaround**: the *Jingle Bells* chorus ending ("…one-horse open sleigh").
- **Form cycle** (≈ 160 s, then repeat): **A** (hook on vibes, brass comps) → **B** (hook on celesta an octave up,
  brass holds pads, lighter) → **A** → **C** "breath" (no hook melody; bass in half notes, pads, sleigh shaker; the
  quote slot still plays if a zone is near). Bars 1–8 and 13–16 rest the melody in C.

**Hook melody + chords** (`[midi, beats]`; bass = walking quarters, swung, played on the beat):

| bar | melody | chord | pad voicing (MIDI) | walking bass |
|---|---|---|---|---|
| 1 | `[69,1] [69,1] [69,2]` | Fmaj9 | 57 60 64 67 | 41 45 48 39 |
| 2 | `[69,1] [69,1] [69,2]` | Dm9 | 53 57 60 64 | 38 41 45 44 |
| 3 | `[69,1] [72,1] [65,1.5] [67,.5]` | Gm9 · C13 (2 + 2 beats) | 58 62 65 69 · 58 62 64 69 | 43 46 48 46 |
| 4 | `[69,4]` | Am7 · D9 | 55 60 64 67 · 54 57 60 64 | 45 48 50 44 |
| 5 | `[70,1] [70,1] [70,1.5] [70,.5]` | Gm9 | 58 62 65 69 | 43 46 50 47 |
| 6 | `[70,1] [69,1] [69,1] [69,.5] [69,.5]` | B♭maj7 | 57 62 65 69 | 46 50 48 44 |
| 7 | `[69,1] [67,1] [67,1] [69,1]` | Am7 · D9 | 55 60 64 67 · 54 57 60 64 | 45 48 38 42 |
| 8 | `[67,2] [72,2]` | G9 · C13 | 53 57 59 62 · 58 62 64 69 | 43 47 48 40 |
| 9–12 | quote slot (plaza: bars 1–4 again) | | | |
| 13 | `[70,1] [70,1] [70,1] [70,1]` | Gm9 | 58 62 65 69 | 43 46 50 47 |
| 14 | `[70,1] [69,1] [69,1] [69,.5] [69,.5]` | B♭maj7 · B♭m6 (beat 4 only, a warm minor-iv sigh; melody A becomes a passing tone) | 57 62 65 69 · 56 61 65 67 | 46 50 49 44 |
| 15 | `[72,1] [72,1] [70,1] [67,1]` | Gm9 · C13 | 58 62 65 69 · 58 62 64 69 | 43 46 48 40 |
| 16 | `[65,3] [0,1]` | F6/9 | 57 60 62 67 | 41 45 48 40 |

(Melody sanity check: bars 1–8 = "Jingle bells, jingle bells, jingle all the way. Oh what fun it is to ride in a
one-horse open sleigh, hey!"; 13–16 = "…in a one-horse open sleigh.") Walking-bass rule for any quote whose bass is
not written out: beat 1 root, beat 2 third or fifth, beat 3 fifth or octave, beat 4 a half step above or below the next
bar's root; on 2-chord bars: root, fifth, root, approach.

**Brass comping** (A loops): the **Charleston**: a stab on beat 1 (0.4 beat long) and a stab on the "and" of 2
(0.9 beat long), every bar, with the pad voicing. B loops: whole-bar pads (attack 0.4 s). C loops: pads at 70 %.
**Celesta counter-line** in B loops (1 note per beat, two octaves above the pad's top note, chord tones walking down):
bars 1–8 `81 79 76 72 | 77 76 72 69 | 77 74 76 74 | 79 76 78 74 | 77 74 72 69 | 77 76 74 72 | 76 72 74 72 | 74 71 76 74`.

**Drums**: brushes swish on 2 and 4; ride pattern "ding, ding-a ding" (beats 1, 2, 2-swung-and, 3, 4, 4-and); soft
kick on 1 and 3 in A and B loops only; a sleigh-bell **jingle cluster** on the "and" of 4 every bar.

**Instrument recipes** (all through the kit's master gain; "env" = attack / decay / sustain level / release):

| voice | oscillators and filter | env | gain |
|---|---|---|---|
| **vibraphone** (hook, A) | sine f (1.0) + sine 4f (0.12) + sine 10f (0.03, decays 3× faster); amplitude tremolo 5.5 Hz, depth 0.22 (the motor) | 0.003 / 1.6 s exp to 0 / 0 / 0.25 s at note end | 0.07 |
| **celesta / glockenspiel** (hook in B, counter-line, sparkles) | sine f (1.0) + sine 2.76f (0.3) + sine 5.40f (0.1) (bar partials) | 0.002 / 0.9 s exp / 0 / 0.2 | 0.045 |
| **warm brass pad** | per chord tone: 2 sawtooth at ±6 cents + 1 square an octave down (0.3) → lowpass, cutoff envelope 450 → 1600 Hz in 0.12 s then 1100 Hz, Q 0.8 (the "blat" bloom of a horn section) | 0.06 / 0.2 / 0.8 / 0.35 | 0.016 per oscillator (a 4-note chord ≈ 0.19 raw, ≈ 0.06 after the shared chord scaling) |
| **upright bass** | triangle f (1.0) + sine f (0.7) + sine 2f (0.15) → lowpass 900 Hz; a finger "thump": noise, bandpass 700 Hz Q 1.5, 15 ms, 0.03 | 0.004 / 0.25 to 40 % / 0.4 / 0.08; note length 0.85 beat | 0.11 |
| **sleigh-bell shaker** | noise → highpass 7000 Hz, 0.06 s on every swung off-beat ("and"); a quieter shaker tick (bandpass 5000 Hz, Q 0.7, 0.035 s, gain 0.006) on every 8th; the **jingle cluster** = 3 off-beat bursts 12 ms apart | fast | 0.018 |
| **brushes** | noise → bandpass sweeping 2200 → 1200 Hz over 0.18 s | 0.01 / 0.17 | 0.03 |
| **ride** | noise → highpass 8000 Hz, 0.09 s + sine 5200 Hz "ping" 0.06 s (0.4) | | 0.012 |
| **soft kick** | `sfx.drum('kick', 0.2)` | | |

### 8.2 Zones: each landmark quotes a carol

Each zone owns a **4-bar quote** of a public-domain carol, in or near F, reharmonised with 7ths and 9ths, and a
**zone colour layer** (an extra instrument). Within 16 u of a mat, the zone's quote takes the quote slot (bars 9–12)
and its layer fades in (full at ≤ 6 u, smoothstep, ramped per bar over 0.5 s; at most the 2 nearest layers). In the
quote slot the bass and brass follow the quote's chords. **On clip-in**, the scheduler jumps to bar 9 on the next
downbeat and plays the quote at lead volume (bed ducked to 60 %), then carries on with the turnaround: so the
landmark "sings its song" the moment you clip in, in time with everything else. (The landmark idle shows in §4 play
the first bar of their quote when they say "motif".)

| zone | carol (PD source) | quote `[midi, beats]`, bars 1–4 | chords (per bar; "·" = 2 + 2 beats) | lead voice + zone layer |
|---|---|---|---|---|
| **Jingle Jam** | *Deck the Halls* (Welsh trad.) | `[72,1.5] [70,.5] [69,1] [67,1]` · `[65,1] [67,1] [69,1] [65,1]` · `[67,.5] [69,.5] [70,.5] [67,.5] [69,1.5] [67,.5]` · `[65,1] [64,1] [65,2]` | Fmaj9 · Dm9 · Gm9 C13 · Fmaj9 | the 5 bells (`F.playJingle` bell voice, gain 0.08); layer: carillon arpeggio of the chord tones in 8ths, bell voice, 0.04 |
| **Chimney Drop** | *Jingle Bells* verse (Pierpont, PD) | `[60,1] [69,1] [67,1] [65,1]` · `[60,3] [60,.5] [60,.5]` · `[60,1] [69,1] [67,1] [65,1]` · `[62,4]` ("Dashing through the snow… one-horse open sleigh") | Fmaj9 · Fmaj9 D7♯9 · Fmaj9 B♭maj7 · Gm9 C13 | vibes; layer: a galloping sleigh shuffle (jingle cluster on every 8th, gain 0.012) + a "whee" sweep 400 → 1200 Hz every 2 bars |
| **Cocoa Count Café** | *We Wish You a Merry Christmas* (English trad.) | `[60,1] [65,1] [65,.5] [67,.5] [65,.5] [64,.5]` · `[62,1] [62,1] [62,1] [67,1]` · `[67,.5] [69,.5] [67,.5] [65,.5] [64,1] [60,.5] [60,.5]` · `[69,1] [69,.5] [70,.5] [69,.5] [67,.5] [65,.5] [62,.5]` | Fmaj9 · D9 G9 · Gm9 C13 · A7♭9 Dm9 | "café keys" (sine + sine 2f at 0.3, a soft Rhodes) playing the melody; layer: off-beat Rhodes chord stabs on 2& and 4&, 0.035 |
| **Tree Trim Showdown** | *O Christmas Tree* (German trad., *O Tannenbaum*) | `[60,1] [65,.75] [65,.25] [65,1.5] [67,.5]` · `[69,.75] [69,.25] [69,1.5] [69,.5] [67,.5] [69,.5]` · `[70,1] [64,1] [67,1] [65,1]` · `[0,2] [72,.5] [70,.5] [69,.5] [67,.5]` | F6/9 · Fmaj7 Dm9 · Gm9 C13sus · Fmaj9 D7♯9 | vibes, doubled by celesta an octave up (two players!); layer: claps on 2 and 4 (`sfx.drum('clap', 0.3)`), a tom fill (sine 180 → 90 Hz) on beat 4 of bar 4 |
| **Robo-Reindeer** | *God Rest Ye Merry, Gentlemen* (English trad.), in D minor | `[62,1] [62,1] [69,1] [69,1]` · `[67,1] [65,1] [64,1] [62,1]` · `[60,1] [62,1] [64,1] [65,1]` · `[67,1] [69,3]` | Dm9 · Gm9 A7♭9 · B♭maj7♯11 · A7♭9 | **square-wave bleeps** (square f + square 2f at 0.2, lowpass 2400 Hz, staccato 0.18 beat, each note re-struck on the swung "and" as a robot echo at 50 %), gain 0.05; layer: a 16th-note square arpeggio 2 octaves up, lowpass 2200 Hz, 0.018 |
| **North Pole Post** | *Good King Wenceslas* (*Tempus adest floridum*, Piae Cantiones 1582) | `[65,1] [65,1] [65,1] [67,1]` · `[65,1] [65,1] [60,2]` · `[62,1] [60,1] [62,1] [64,1]` · `[65,2] [65,2]` | F6/9 · Dm9 C13 · B♭maj7 C13 · Fmaj9 D7♯9 | celesta (a "letter-box" music-box feel); layer: a woodblock "postman's march" (triangle 1200 Hz, 0.03 s on every beat, 0.03) + a ding (`note(96, .3, 'sine', 0.04)`) on bar 4 |
| **Midnight Launch** | *Auld Lang Syne* (Scottish trad.) | `[60,1] [65,1.5] [65,.5] [65,1]` · `[69,1] [67,1.5] [65,.5] [67,1]` · `[69,1] [65,1.5] [65,.5] [69,1]` · `[72,1] [74,3]` | Fmaj9 · F6/9 C13 · Fmaj9 A7alt · B♭maj9 | brass lead (the pad recipe, one voice, cutoff 2000 Hz, gain 0.06) + vibes in unison; layer: a soft octave synth bass and a rising noise sweep (bandpass 400 → 4000 Hz over bars 3–4) that lands with a firework "boom" on the next downbeat |
| **Lantern Terrace** (Hanukkah) | *Ma'oz Tzur* (traditional Ashkenazi melody) | **transcribe bars 1–4 from a public-domain score** (e.g. a 19th-century printing; I could not verify the notes from memory, so do not guess); transpose so it sits in D minor / F major, 1 note per syllable as printed | Dm9 · Gm9 · B♭maj7 · A7♭9 (adjust to the melody) | **glass harmonica** (sine f + sine 2f at 0.15, attack 0.25 s, release 0.8 s, gain 0.05); layer: soft held pads only, no drums (the calm zone). Until transcribed, use this original phrase: `[62,1] [65,1] [69,1.5] [67,.5]` · `[65,1] [64,1] [62,2]` · `[69,1] [70,1] [72,1.5] [70,.5]` · `[69,4]` |

Notes on the carols: all melodies above are traditional or 19th-century or older and public domain; we use only the
tunes, re-voiced. *I Have a Little Dreidel* (published 1927) is probably public domain in the US now but not
everywhere, so it is not used. The dreidel spin uses its own original 4-note spin figure (`[74,.25] [77,.25] [81,.25] [86,.5]`, celesta).

### 8.3 Movement and world SFX

| sound | recipe | gain | when |
|---|---|---|---|
| snow step | `noise(0.06, { filter: { type: 'lowpass', freq: 1700, to: 600 } })`, alternate L/R 1700 / 1950 Hz | 0.035 | each step bob |
| trace step | snow step at 0.6× + `note(98, 0.02, 'square', 0.012)` (an electric tick) | | on traces |
| via tick | `note(91 + (i % 5) * 2, 0.04, 'sine', 0.03)` (pentatonic as you cross vias) | | each via crossed |
| ice glide | a looping noise bed, bandpass 4200 Hz, gain = 0.03 × speed/13 | ≤ 0.03 | on ice while moving |
| ice spin / land | `noise(0.25, { filter: { type: 'highpass', freq: 3000 } })` "shhk" | 0.06 | spin, hop landing on ice |
| wood step | `note(64, 0.03, 'triangle', 0.05)` + `noise(0.02, 900)` | | bridges, boardwalk, station |
| hop | "thock" `sweep(180, 60, 0.07, 'sine', 0.12)` then a boing `sweep(300, 700, 0.18, 'triangle', 0.07)` | | SPACE/CLICK hop |
| land | `noise(0.08, { filter: 1200 })` | 0.05 | |
| bump | `sweep(500, 260, 0.15, 'sine', 0.09)` "boing" | | prop bump |
| clip in | snap: `noise(0.03, { filter: { type: 'bandpass', freq: 3200, q: 2 } })` 0.12 + `note(84, 0.05, 'square', 0.04)`; then a current hum `sweep(110, 220, 0.35, 'sawtooth', 0.03)` | | clip-in |
| unclip | `sweep(700, 400, 0.08, 'triangle', 0.05)` "pop" | | leaving |
| enter | "thock" (as hop, gain 0.16) + `sweep(220, 1760, 0.6, 'triangle', 0.1)` + `chord([65, 69, 72, 77], 0.8, 'triangle', 0.14, 0.45)` | | SPACE in |
| return | `sweep(1600, 300, 0.4, 'sine', 0.08)` then the boing + that game's motif | | from a game |
| train whistle | `chord([74, 77, 81], 0.7, 'sine', 0.06)` with a 0.05 s attack, + chuff noise 0.05 s lowpass 500 on 8ths while near (≤ 10 u) | 0.04 | |
| firework | `F.playJingle(sfx, 'boom', { gain: 0.08 })` at a distance-scaled gain | | |
| shooting star | `sweep(2400, 1200, 1.0, 'sine', 0.025)` + highpass noise 1 s | | |
| wind gust | noise 3 s, bandpass 600 → 300 Hz, gain 0.04 swell | | flurry |
| snowman choir | `note(n, 0.6, 'sine', 0.08)` with a vibrato-free "ooh" (sine + 2f at 0.2) | | |

### 8.4 Stingers

| moment | notes |
|---|---|
| Banana Bell | bell voice, pitch climbs with a streak (bells within 8 s): F major pentatonic `77, 79, 81, 84, 86, 89, 91, 93` (step n), 0.25 s + sparkle highpass noise 0.15 s |
| every 5th bell (constellation) | `[84,.25] [88,.25] [91,.25] [96,1]` bell + the pad swells |
| Gelt | coin: `note(88, 0.08, 'square', 0.05)` + `note(95, 0.3, 'sine', 0.07, 0.07)` |
| Lantern Ceremony | glass harmonica `62 65 67 69 70 72 74 77` (0.3 s each), then a D-major chord `[62, 66, 69, 74]` 2 s (a warm turn) |
| unlock toast | `F.playJingle(sfx, 'open')` |
| circuit complete | `[65,.25] [69,.25] [72,.25] [77,.25] [81,1]` celesta + current hum |
| intro "zap" | per cable: `sweep(200, 800, 0.4, 'sawtooth', 0.03)` lowpassed at 1500, pitches up a 4th each (200, 267, 356 Hz starts) |
| Grand Circuit finale | the hook's bars 13–16 modulated up to G major (+2 semitones) with every zone layer, a held F→G brass swell, 6 fireworks, then `F.playJingle(sfx, 'bells')` |

### 8.5 Mix, mute, captions

| bus | level (peak gain sum) |
|---|---|
| music bed | ≈ 0.14 peak (vibes 0.07, bass 0.11, brass ≈ 0.06, drums + shaker ≈ 0.05, not all at peak together) |
| zone quote lead | ≤ 0.08 (bed ducked to 60 % while it leads) |
| zone layers | ≤ 0.05 each, ≤ 2 at once |
| movement SFX | 0.03–0.06 |
| interaction SFX | 0.08–0.16 |
| stingers | ≤ 0.16 |

- During cards, the bed ducks to 50 %. During a game transition it fades out over 0.6 s.
- Ducking under the zone quote and cards ramps over 0.3 s.
- Mute: the host's speaker button mutes `kit.sfx` (the scheduler checks `sfx.muted` each bar and skips scheduling).
- **Music toggle**: a `MUSIC ON/OFF` item in the G menu (bed + layers only; SFX stay).
- **Captions** (`kit.hud.caption`, ≥ 20 px, throttled to one per 4 s per type): `[bells jingling]` entering the Jingle
  zone, `[fireworks]`, `[train whistle]`, `[clip snaps in]`, `[coin ting: a candle is lit]`, `[the snowmen sing]`,
  `[current hums]`. Zone music changes are captioned only on first entry per visit.

---

## 9. Onboarding and UX

### 9.1 The first 10 seconds

| t | screen | sound |
|---|---|---|
| 0–5.2 s | intro fly-over (§5.5). At 0.6 s the **title** settles in at the top centre: `Makey Holiday World` (`t-hero`, logo text style) on a green ribbon. It slides out at 4.2 s. No other words; any key skips (a small skip-arrow keycap icon, bottom right) | sleigh-bell roll, pad, the 3 zaps, the topper's thock |
| 5.2 s | Kip springs out at the plaza. Pinned under him: the D-pad keycap icon with `WALK` (the only word on screen). The rail's D-pad pulses (0.8 Hz). | boing, the carol starts |
| first arrow press | the `WALK` pin fades; the trace under Kip lights a pulse toward the nearest landmark (Jingle Jam, 10 u away) and its world badge pulses with its pointer arrow | snow steps |
| first time within 9 u of a mat | the sign pops; the clip hole glows brighter with the box's green pixel ↓ icon bobbing over it (no words) | the zone quote fades in |
| first clip-in | the GO prompt slides up; the rail's SPACE becomes the lime GO button | clip snap, motif |
| after 2 s on the mat without SPACE | Kip looks at the camera and taps his foot; the SPACE keycap pin above him bounces | |

Onboarding uses icons and motion, not sentences: the `WALK` pin, the badge pointer, the hole's arrow, the GO prompt.
If a kid has not moved for 6 s, one spoken + captioned line helps (*"Touch an arrow to walk!"*). Stored:
`world.onboarded`; returning players see none of it.

### 9.2 Finding games

- **Traces**: every game is at the end of a trace from the plaza; the trace pulses toward the nearest unplayed game.
- **Signpost** at the plaza (§4.8).
- **Signs** pop up when near (§7.6); at most 3.
- **World row pointer**: the suggested world's badge carries a live arrow toward it (§1A.6); when no landmark is in
  view, a small arrow chip with that badge's icon also sits at the screen edge on the line toward it.
- **CLICK zip = fast travel** (accessibility + small kids): when not clipped in and not on a secret spot, a **tap of
  CLICK** makes Kip ride the current along the traces to the next world in badge order (← ↑ → ↓ SPACE CLICK EARTH;
  from the plaza: the next unplayed one), at 24 u/s with a gold trail, landing clipped in (GO prompt up). While
  clipped in, CLICK zips on to the next world (SPACE is the one GO). One-switch users get it from the rail's CLICK
  button. (Secret spots that use CLICK, the Bend Stone and the station hat rack, take it only while Kip stands on them.)

### 9.3 F = HINT

- 1st press: Kip's tail sparks, a bright current pulse runs from Kip along the traces to the nearest **unplayed** game
  (or the next one in board order if all played); that game's sign pops in even if far, with a bouncing arrow; the
  camera nudges 30 % toward it for 1.2 s and comes back. Caption: *"Follow the light to Cocoa Count Café!"*
- 2nd press within 6 s: the same for the next unplayed game.
- When clipped in: F reads the card aloud (`sfx.say`, captioned) and highlights the DIY line.
- In a secret spot: a gentle riddle line (*"The snowmen like to sing in order…"*).

### 9.4 The GO prompt (clipped in)

Specified in §1A.6 (2): badge icon, name, stars, key icons with ≤ 1 word each, the DIY line with a craft icon, and the
one big `[SPACE] GO`. For Tree Trim Showdown a small green W A S D keycap group with a "2" person icon is added (no
sentence). It never takes keys (it is not a modal `S.card`): arrows still walk away, SPACE goes, CLICK zips on.

### 9.5 Entering and exiting

- Enter: §4 shared rules (1.2 s, skippable by nothing: it is short). The host loads the game with `?from=holiday-world`.
- Exit: the game's `ARCADE`/menu returns to `holiday-world.html?from=<id>`: no fly-over, Kip pops out of that clip
  hole, stars fly (§6.6). Kip stands 0.2 u off-centre so he is clipped in again: the card shows with the new stars, and
  any arrow walks away.

### 9.6 G = MENU and the list fallback

G opens the stage card menu: `[↑][↓] PICK · [SPACE] GO`: the 7 games as a list (with stars), then `MUSIC ON/OFF`,
`SEE INTRO AGAIN`, `ALL GAMES (LIST)` (the existing plain list page, the same as the header's `ALL GAMES` link). The
list page is the full fallback for no-WebGL, very slow machines and screen-reader users. If WebGL fails to start, the
host goes straight to the list with a friendly line.

### 9.7 Accessibility

- **Text**: all DOM, ≥ 18 px, two families only (§1A.1–1A.2).
- **Reduced motion** (live): no fly-over (a 0.6 s fade-in to the plaza), no camera lead/sway/orbit/push-in/shake, no
  aurora waving (static), steady lights, current as steady glow, fireworks as soft blooms, no snow-globe shake, no
  glitch effect, Kip's step bob halved. Sound unchanged.
- **Flashing**: nothing above 3 Hz; light chases ≤ 1.5 steps/s; tree "flash" = 0.5 s swells; nose blinks 0.5 Hz.
- **Holds**: walking is a hold (declared, Tap-to-latch works); CLICK zip is a 0.6 s hold OR the rail `NEXT` button.
- **One-switch**: the scan rail visits CLICK (zip to the next world) and SPACE (`GO`); with those two a player can reach and enter every game.
- **Captions** for meaningful sounds (§8.5); a screen-reader live region announces *"Jingle Jam. Touch SPACE to go in."*
  on clip-in and the game list via G.
- **Colour**: lit vs unlit also changes shape (star bulbs filled/hollow, check tab on signs); no red text on green.

---

## 10. Performance plan

Target: ≥ 30 fps on a school Chromebook (LOW), 60 on a laptop (HIGH); ≤ 150 draw calls at the busiest view (HIGH),
≤ 100 on LOW. Measure with `S.stats()`.

### 10.1 Draw-call budget (HIGH)

| element | draws | how |
|---|---|---|
| sky dome (gradient shader) | 1 | |
| stars | 1 | points |
| doodle constellations | 1 | one atlas texture (1024²), 5 quads merged, per-vertex alpha for "fill" |
| aurora | 1 | 3 ribbons merged, vertex shader wave |
| Banana Mountains (bananas + clips + cables) | 3 | merged per material |
| far ridge + its pines | 2 | merged / instanced |
| near forest pines | 2 | instanced (trunks+tiers merged into 1 geometry) + snow tiers |
| board slab + cliffs + snow lip | 3 | |
| snow top + detail | 1 | |
| traces + vias + clip-hole rings | 3 | traces merged (1), vias instanced (1), rings instanced (1) |
| clip-hole wells + current pulses + fireflies + all glows | 2 | 1 instanced well mesh, 1 shared `glowPoints` (256) |
| river ice + sheen + banks | 3 | |
| bridges + boardwalk + steps + terrace | 2 | merged static props |
| plaza: tree (6) + topper (2) + gifts (2) + rug (1) | 11 | |
| train + track + sleepers + gates | 4 | train merged and moved as one group; parts instanced |
| signpost, lamps (clip lamps ×16, instanced), snow banks | 3 | |
| 7 landmarks | 7 × ~5 = 35 | static parts merged into 1 per landmark; animated parts (bells, hands, sleigh, deer, flag) are separate small meshes or one instanced mesh per landmark |
| menorah + candles + dreidel + lanterns | 4 | |
| Kip (+ Pip when present) | 5 (+5) | |
| actors: elves, carried items, penguins, reindeer, bunnies | 5 | 1 instanced mesh each |
| envelopes, smoke, music-note sprites | 3 | instanced |
| collectibles: banana bells, gelt | 2 | instanced |
| footprints + tail grooves | 2 | instanced ring buffers |
| snowfall | 1 | |
| fireworks + bursts | 2 | |
| string lights (bandstand, runway, tree) | 3 | merged bulb sets |
| post chain (HIGH) | 6 | render pass, bloom (≈4 internal passes), finish, SMAA, output: full-screen quads, fill-rate bound |
| **total (main pass)** | **~115** (+5 with Pip, + transient) | |
| shadow pass | ≤ 60 | casters only (landmarks' merged meshes, tree, train, Kip, instanced actors); not counted against the 150 but measured |

### 10.2 Strategy

- **Merge all static geometry per material** at build time (`F.toy`); each landmark = 1 static merged mesh + ≤ 4 animated.
- **Instance everything repeated**: pines, sleepers, vias, lamps, actors, envelopes, footprints, bells, smoke.
- **One glow system** (`glowPoints`, 256 slots) for every glow (bulbs, flames, windows, pulses, fireflies), one texture.
- **Distance LOD**: landmark idle shows run at full rate within 14 u, at quarter rate (bar-only events) beyond, and
  stop entirely if off-screen (frustum check on the landmark's bounding sphere).
- **Textures**: canvas-drawn, ≤ 1024², total ≤ 12 MB GPU; built once, cached.
- **One shadow-casting light**, a tight follow frustum, static-caster updates throttled (§7.1b). **One composer** with
  bloom at half res and every cheap effect fused into one `finish` pass. Both drop on LOW, where blob shadows + glow
  sprites + fog carry the look.
- **Audio**: schedule a bar ahead (lookahead 0.1 s, a timer per beat via the game clock); ≤ 24 simultaneous voices;
  drop the pad (the most expensive voice) on LOW.
- **Pixel ratio**: ≤ 1 LOW, ≤ 1.5 HIGH (kit rule).

### 10.3 LOW tier cuts

| cut | saving |
|---|---|
| no shadow map (blob shadows), no composer / bloom / tilt-shift / SMAA (CSS vignette), Lambert materials, no env map | the big GPU win: ~2× fps on a Chromebook |
| no aurora (a static gradient band on the sky dome instead) | −1 draw, vertex cost |
| far ridge pines removed, near forest at half count | −1 draw, triangles |
| no snow detail texture, no ice sheen | −1 draw |
| snowfall 120, stars 220, fireflies 0, footprints 60, tail groove off | fill rate |
| point lights 0 (emissive + glow only) | shader cost |
| actors: elves 3, penguins 2, bunnies 0 | |
| landmark idle shows only within 10 u | CPU |
| fireworks: max 1 bloom at a time, 60 % particles | |
| ~30 fps cap (kit) | |

The kit already drops to LOW by itself on a slow machine; the world also listens and rebuilds tier-dependent parts.

---

## 11. Build plan

### M1: World shell and camera
Build: the board slab, cliffs, snow, traces/vias/clip holes (all 7 + plaza hole), river + bridges + rink, Up Hill
steps, terrace ramp, Earth strip, sky dome + fog + lights, Banana Mountains + cables, forests. Kip (static model, walk,
run, ice, hop, bump, footprints), the camera rig (follow, lead, landmark framing), bounds. Placeholder landmark blocks
at the right sizes.
**Accept**: real soft shadows + bloom + tilt-shift on HIGH, clean fallback on LOW; walk the full width in ≤ 6.5 s; no stutter at the bounds; ice feels slippery but controllable (a kid can
stop on the rink within 1 s of letting go and pressing back); `S.stats().calls` ≤ 70; ≥ 45 fps HIGH on a laptop and
≥ 30 on LOW; screenshot from the plaza shows the Banana Mountains, the tree and 3 landmarks in frame.

### M2: Landmarks and the circuit
Build: the 7 set pieces with idle shows, clip-in reactions, enter beats; the plaza tree with the keycap topper, the
train, the signpost; clip-in logic (tail snap), the GO prompt, world row of badges, ribbon signs, the situational rail, fonts + SVG keycaps (§1A); enter transition;
return-from-game (`?from=`), star flight, circuit-complete trace.
**Accept**: each landmark's silhouette is recognisable in a 64 px black-filled thumbnail (do the test); the bot can walk
to each mat, see the card, press SPACE and land in the right game; returning puts Kip in the hole with stars shown;
calls ≤ 120.

### M3: Life and magic
Build: the bar clock (stubbed without audio), cable + trace pulses, actors (elves, penguins, reindeer, bunnies,
envelopes), weather cycle, aurora, doodle constellations, shooting stars, fireworks, Lantern Terrace + gelt + ceremony,
dreidel, 24 Banana Bells + unlocks, all 7 secrets, Pip.
**Accept**: in any 5 s of standing still anywhere, at least 3 different things move on screen; all 24 bells and 8 gelt
are collectable by the test bot (`window.__game.bot()` path list); unlocks persist across reloads; reduced-motion pass
shows no waving, no shakes; calls ≤ 145.

### M4: Audio
Build: the music scheduler + voices, the lounge bed (hook, comping, walking bass, drums), the 8 zone quotes and layers by distance, clip-in quote jumps, all SFX, stingers, ducking, mute,
music toggle, captions.
**Accept**: the carol loops for 5 min without drift (scheduled on the audio clock); the bar clock drives the visuals
(current pulses land on downbeats ±30 ms); no clicks/pops; peak level never clips (a gain meter in `?debug`); each
meaningful sound has a caption; mute silences everything within one frame.

### M5: Polish
Build: the intro fly-over + title, icon onboarding, F hint, CLICK zip, G menu, edge pointers, Kip's idles, the
HIGH / MID / LOW tiers (§7.1b), tuning pass on colours, bloom and timings, the Grand Circuit finale.
**Accept**: a first-time 6-year-old (or the bot standing in) reaches and enters a game in ≤ 30 s with no help; every
screenshot passes the "would this be on a box?" test; LOW tier on a Chromebook ≥ 30 fps with calls ≤ 100; no text
< 18 px; `node tools/test-game.cjs holiday-world` passes with the world shots.

### WOW moments (10)

| # | moment | trigger |
|---|---|---|
| 1 | **The plug-in**: the fly-over where current runs down three giant banana cables and lights up the whole board, wave by wave | first visit |
| 2 | **Clip-in**: Kip's tail snaps into a copper hole, current climbs into the landmark, and it wakes up singing its motif | standing in any mat |
| 3 | **The sleigh loop**: the cardboard sleigh launches off the rooftop ramp and loops the tower with a sparkle trail | clip in at Chimney Drop |
| 4 | **Midnight at the tower**: the clock hands spin to 12, four tubes fire in sequence over the darkest sky | clip in at Midnight Launch |
| 5 | **Circuit complete**: back from a game, stars fly into the marquee and a gold pulse races home along the trace, which stays lit | first completion of a game |
| 6 | **Banana piano bridge**: each resistor-stripe plank plays a note under your feet | walking over the Resistor Bridge |
| 7 | **Lantern Ceremony**: the eighth candle lights and blue lanterns light one by one across the terrace with a glass-harmonica melody | collect the 8th gelt |
| 8 | **Ride the Current Express**: Kip rides the toy train around the giant tree, camera at train height | 18 Banana Bells, SPACE at the station |
| 9 | **Glitch Cave**: walk into the icefall and the world bends into its pink PCB view | find it |
| 10 | **The Grand Circuit**: all 7 games played: the giant banana keycap on the tree presses down, current floods every trace, the three clips spark, the aurora blazes, the carol modulates up, six fireworks, banner *"You're an inventor!"* | 7th game completed (once; replay from the G menu) |

---

## 12. ENGINE: what stage25d / festive / sfx need (small, additive)

1. **Camera rig**: `S.camRig = { target: Vector3, tilt, fit: [w, h], fov, orbit }`, read every frame (today `tilt`/`fit`
   are fixed at creation and `camDist` is computed on resize). Add `S.setCamera({ tilt, fit, fov }, ms)` with easing,
   and a hook to override the camera position entirely for the fly-over and the train ride.
2. **Fog and sky dome**: `S.scene.fog` set by the world; a gradient sky dome (a sphere with a 4-stop vertex-colour
   gradient, `fog: false`, `depthWrite: false`) instead of the flat backdrop sky.
3. **Music scheduler** in `shared/sfx.js` (or a world-local module that uses the same AudioContext and master gain):
   `sfx.voice({ type, freq, detune, attack, decay, sustain, release, filter: { type, freq, q }, gain, at, dur })` for the
   pad and filtered voices; `sfx.now()` (audio time) for lookahead scheduling; `sfx.muted`. Everything stays behind the
   existing master gain so mute works.
4. **Render takeover**: `S.setRenderer(fn)` (or `S.composer`) so the world renders through its `EffectComposer`; a
   `S.tier` of `'low' | 'mid' | 'high'` (today two tiers) with the auto-downgrade stepping HIGH → MID → LOW;
   `renderer.shadowMap` enabled only when asked; Standard/Physical material helpers next to `S.mat`.
5. **UI system** (§1A): the Fredoka woff2 + OFL file in `fonts/`, the SVG keycap sprite, a configurable rail (D-pad
   cluster button, buttons that appear/disappear by situation, a GO state), the world row of badges, and a non-modal
   GO prompt panel (`S.panel`) that does not take keys.
6. **Ground height function** for the world (`heightAt(x, z)`) used by Kip, actors and collectibles (steps, terrace,
   river).

Everything else (props, glow points, bursts, shouts, pins, cards, `F.toy` merging, instancing, blob shadows, the
rail/transport/HUD, the BEND look) already exists in `play/kit/stage25d.js` and `play/kit/festive.js`.
