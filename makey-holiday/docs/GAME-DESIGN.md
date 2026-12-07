# Holiday Pack: Game Design

Seven Makey Makey mini-games for kids aged about 6 to 11. Each one is a single ES module in `play/games/<id>.js` built on the GameBender
bezel (`play/kit/stage25d.js`) and the holiday props (`play/kit/festive.js`, see `docs/STYLE.md`). Each game follows the contract in
`play/README.md`: F = HINT and G = MENU everywhere, Level 1 is a guided warm-up that cannot be failed, levels last 30 to 90 s,
no timing window is shorter than about 400 ms, every sound has a caption, and `window.__game.bot()` wins by pressing keys.

---

## 0. The Arcade

**Pack name:** **Frosty Bender Arcade**. Alternatives: *Jingle Bender*, *Snow Day Arcade*.

**Hub page** (`play/holiday.html`, or a section of `play/index.html`):
- A 4 + 3 grid of chunky cards. Each card is filled with the game's bezel color (FRAMES key), has a small canvas-drawn thumbnail
  (the game's hero prop: bell, sleigh, tree, firework, robot reindeer, mail sack, mug), the title in Bungee, the one-line pitch, a
  category chip (CHRISTMAS / NEW YEAR / CODING / ENGLISH / MATH) and the **keycaps the game uses**, laid out the way they sit on the board.
- Below the grid is a **keys legend**: a drawing of the Makey Makey board (front: ↑ ← SPACE → ↓ CLICK, back: W A S D F G). F (HINT)
  and G (MENU) are shown as the same in every game.
- The hub works with Makey keys only. Arrows move a glowing ring across the cards, SPACE opens a game, ↓ toggles PLAY / BEND
  (`mode=remix`). Each card also shows the game's **DIY controller** idea in one line ("Make it from: 5 foil bells + a banana").
- Two pill buttons: "Test my pads" (the shared pad-check strip, below) and "2 players?" (filters to the games with a 2P mode).

### Pack table

| # | id | Title | Category | FRAMES | Keys (front) | Back pins | Holds | Core mechanic |
|---|---|---|---|---|---|---|---|---|
| 1 | `jingle-jam` | Jingle Jam | Christmas (music) | `xmas1` | ← ↓ SPACE ↑ → = 5 bells, CLICK = jingle | W A S D = 4 more bells (BEND / duet) | none | Banana-piano bell choir: echo, play along, lead the band (untimed), loop |
| 2 | `chimney-drop` | Chimney Drop | Christmas (arcade) | `xmas2` | ↑ ↓ = street, SPACE (CLICK) = drop | W S D = sleigh 2 (2P) | ← WHOA, → ZOOM | Fly over rooftops and drop gifts down chimneys |
| 3 | `tree-trim-duel` | Tree Trim Showdown | Christmas (2P pattern race) | `xmas3` | ← ↑ → ↓ = 4 ornaments, SPACE = high-five | A W D S = P2's ornaments | none | Two trees, one pattern, race to trim |
| 4 | `midnight-launch` | Midnight Launch | New Year (rhythm) | `newyear` | ← ↓ ↑ → = 4 launch tubes, SPACE (CLICK) = COUNT / BOOM | A S W D = P2 tubes (2P echo) | none | Count down from 10 to 0, then burst rising shells to Auld Lang Syne |
| 5 | `robo-reindeer` | Robo-Reindeer | Coding | `coding` | ← ↑ → ↓ = move blocks, SPACE = RUN, CLICK = UNDO | none | none | Queue a program, run it, debug it, then loop it |
| 6 | `north-pole-post` | North Pole Post | English | `english` | ← ↑ → ↓ = 4 mail sacks, SPACE (CLICK) = READ IT | none | none | Sort word-letters into sacks by rhyme, missing letter and word kind |
| 7 | `cocoa-count` | Cocoa Count Café | Math | `math` | SPACE = POUR (hold), ← → = scoop size, ↓ = SPOON OUT, ↑ (CLICK) = SERVE | none | SPACE | Hold to skip-count marshmallows into a mug |

What makes the seven different: music with no timing window, where the band follows *you* (1), steering plus held speed (2), a 2P race by board side (3), a timed rhythm
game with wide windows (4), building a program in a queue (5), sorting into categories (6) and a hold-to-count control (7).

---

## 1. Shared conventions (build these once, use them in all 7)

### 1.1 BEND mode (`ctx.mode === 'remix'`): the GameBender "Play. Bend. Code."
The menu label for remix is **BEND**. Each game ships a small creative toy and a **BEND panel** that exposes 3 to 5 variables. This is
GameBender's exposedVariables panel, driven by Makey keys only.

Build it with **`F.bendPanel(S, kit, rows, opts)`** from `play/kit/festive.js` (look and API: `docs/STYLE.md` §5). Do not write a
second panel.

- **Look:** a white card that slides in from the right (or `side: 'left'` when your action happens on the right: Chimney Drop,
  Midnight Launch), a tilted pink `BEND IT!` kicker, one row per variable, the selected row in yellow, a footer
  `↑↓ PICK · ←→ CHANGE · SPACE DONE`. The toy keeps running behind it.
- **Row kinds** (the names this doc uses → festive rows):
  `slider(min,max,step)` → `values: { min, max, step }` (stops at the ends) · `option([...])` → `values: [...]` (wraps) ·
  `bool` → `values: [false, true]` (shows ON/OFF) · `key` → `type: 'key'` (keycaps; never F, G or the toggle key).
  Use `format(v)` for display words (`format: (v) => v + ' BPM'`). GameBender glitch colors (green = movement, …) are only a
  naming hint in the tables below; the panel does not color rows.
- **Keys:** CLICK **taps** open and close it (`toggleKey: 'click'`), plus a pink `BEND` rail button on `click` so one-switch and mouse
  players can reach it. While open: ↑ ↓ pick a row, ← → change it (live, with a tick), SPACE = DONE. So in remix, **CLICK has no toy
  job** in any game (each BEND section below says where its old CLICK job went). Only exception: Robo-Reindeer keeps CLICK = UNDO, so
  its panel toggles on **W** (`toggleKey: 'w'`, rail button `W BEND`), and it opens by itself when BEND starts.
- **Gating (must):** create the panel **before** registering your own key handlers and start every gameplay handler with
  `if (bend.busy) return;`. `busy` also covers the very press that opened or closed the panel, so SPACE = DONE never also drops a
  gift / rings a bell. Create it with `locked: true` and set `bend.locked = false` after the pad check (so testing CLICK does not
  open it). A card closes the panel by itself; don't open it during cards.
- **Key-picker rows** swap on conflict by themselves (`swapKeys`, default on): give DROP the ↑ key and the key row that had ↑ takes
  DROP's old key. Only rows of `type: 'key'` take part, so list the keys a picker may offer (`values: ['space','w','a','s','d']`) when
  fixed jobs also use keys. Rail labels must follow the remap: in the row's `onChange`, update the rail word (or rebuild the rail).
- **Persistence:** pass `store: ctx.store` (saved under `'bend'`). Restored values are applied **silently**, so build the toy from
  `bend.get(id)`. **RESET**: add a last row `{ id: 'reset', label: 'RESET', values: ['—', 'RESET!'], value: '—',
  onChange: (v) => v === 'RESET!' && bend.reset() }`.
### 1.2 PAD CHECK strip (on every intro)
Use **`F.padCheck(S, kit, { keys: meta.controls, sound: (k) => …, skip })`** (festive.js; resolves `{ tested, all }`; see the
sampler). Before the intro card, the stage shows a strip of the game's keycaps laid out like the board (for back pins: `W ↑ A / ← SPACE → / S ↓ D`).
Each press lights its cap, plays that pad's own sound (a bell for Jingle Jam, a tube whoosh for Midnight Launch, etc.) and shows a ✓.
Once all of them are lit, it shouts "ALL PADS WORK!" and the intro card opens. A pad nobody has pressed for 8 s gets a soft pulse with
the caption "Is the ↓ clip on? Touch it!". The strip moves on by itself after 15 s idle, or on SPACE once at least SPACE has been
tested (the first SPACE press tests it, a second SPACE continues). Skip it on replays (`skip: ctx.store.get('padsChecked')`, set it
when `all` is true). `bot()` presses each key once while `phase === 'pads'`, which also tests the strip. The strip shows **front keys only**; when a player picks `↓ 2 PLAYERS`, a second short strip checks W A S D (in P2's
color) before the first round.

### 1.3 DIY controller line
The intro card's first line is always a craft invitation ("Make it from…"). The same text appears on the hub card.

### 1.4 2-player by board side
Where a game has a 2P mode, P1 plays the **front** (arrows / SPACE) and P2 plays the **back** pins (W A S D), and the rail shows two
color-coded columns (P1 cyan, P2 pink). **Both** players must be earthed to press anything: each wears an EARTH clip (a foil
bracelet works), or both hold the same earth wire. Teacher-card safety line: the Makey Makey runs on the computer's 5 V USB at a tiny
current, so touching pads, holding hands and human chains are safe; keep pads away from mains-powered things and cups of water. 2P is offered on the
intro card as a second key (`↓ 2 PLAYERS`) and inside BEND as a boolean.

### 1.5 Feedback grammar (all games)
- **Every press** gets a rail flash, a sound and a 3D reaction within one frame.
- **Success:** `S.burst` in the prop's colors, `kit.sfx.good()` or a musical note, `S.shout(kit.praise())` at most once per 3 s, and the
  HUD counter flashes.
- **Off:** the model reacts in-world (a bounce, a sneeze, a hiccup, a fizzle). `kit.sfx.miss()` is soft. The right key glows through
  `S.notYet(key, { right })`. Never a red X, never a buzzer.
- **Hints (F):** `kit.hint([...])`, three steps from gentlest to most direct. The 3rd step shows the answer *in the world*
  (a glowing ghost), never as text alone.
- **Stars:** each game states its own rule. The level-end card shows `[n, 3]` stars. In 2P, `ctx.complete` gets the **better** of
  the two players' stars (the level card shows both).
- **Timed judging (Midnight Launch is the only timed game):** a press in a lane is matched to the **nearest unjudged** target in that
  lane whose window contains the press. A press that matches nothing is a harmless toy effect (a sparkler), **never** a miss. A target
  is a miss only when its window closes unpressed. Under `slower`, windows × `timeScale` **and** tempo ÷ `timeScale`, so neighbouring
  windows never overlap more than at normal speed.
- **Flashing:** no full-screen or large-area flash, ever. Bursts, bulb chases and glows toggle at ≤ 3 Hz.

---

## 2. JINGLE JAM: `jingle-jam`

| | |
|---|---|
| **Pitch** | Your pads are bells. The elf choir rings a tune, you ring it back, and the whole town lights up as you play Jingle Bells. |
| **Category** | Christmas: music, call and response |
| **Age** | 6–10 |
| **Frame** | `FRAMES.xmas1` |
| **Why it's cool** | A real banana piano that plays real carols. Every pad is a bell you can *see* swing, and the string lights over the stage follow your notes. BEND turns it into a 9-pad looper laid out like the board. |

### Controls
| Key | Action | Rail label | Note |
|---|---|---|---|
| ← | Bell C4 (red) | `C BELL` | midi 60 |
| ↓ | Bell D4 (orange) | `D BELL` | 62 |
| SPACE | Bell E4 (yellow, the big center bell) | `E BELL` | 64 |
| ↑ | Bell F4 (green) | `F BELL` | 65 |
| → | Bell G4 (blue) | `G BELL` | 67 |
| CLICK | Sleigh-bell shaker (JINGLE!) | `JINGLE` | `sfx.drum('hat')` + `sfx.note(96,0.05,'square',0.05)` ×3 at 40 ms |
| W / A / S / D | (BEND and duet only) A4 69 / C5 72 / G3 55 / A3 57 | `A BELL` `HI C` `LO G` `LO A` | |

`meta.controls: ['left','down','space','up','right','click']`, `holds: []`. The middle row ← SPACE → is a C major chord (C E G), and E,
the most-used note in Jingle Bells, sits on the big SPACE pad.

### DIY controller
"Make 5 bell pads: foil cupcake liners or 5 bananas in a row. Clip ← ↓ SPACE ↑ → in that order, low to high. Tape jingle bells to a
foil strip for CLICK and shake it against your earth hand!"

### Scene
- `winterBackdrop` (dusk), `snowfall` (light).
- A wooden bell stand across the middle: 5 big bells (`S.cone` + `S.sphere` clapper, or a festive bell if one is provided) arranged in
  **board layout**: C at left, E at center front and slightly larger, G at right, D in front-center-low, F behind-center-high.
  This mirrors ← SPACE → with ↓ / ↑. Each bell has a keycap pin (`S.pin(…, { cls: 's25-key' })`) and a note-name pill.
- Behind: a row of 5 elf choir sprites (`S.sprite({ draw })`, simple drawn elves in matching colors) and a `houseWithChimney` village.
- Overhead: `stringLights` with 25 bulbs. Each correct note lights the next bulb in that bell's color (`bulbs.setLit(i, true, BELL_COLOR[note])`), and the
  end of a song runs `chase()`.
- A small **snow globe** on the left fills with snow as song progress goes up (progress meter).
- Camera: `{ fov: 24, tilt: 22, target: [0, 3, 0], fit: [26, 13], sway: 0.25 }`. Pressing a bell swings it (rotation.z tween ±25°,
  0.35 s), squashes its elf and bursts 6 snowflake particles.

### Core loop
The elf choir **rings a phrase** (bells light and play), then it's **your turn**. The bells you need glow in order. Press them in order;
there is **no timing window anywhere** in Jingle Jam. A wrong bell still rings (it's music!), the elf beside the right bell waves and that bell
pulses. The next note waits for you. When a phrase is done, its string-light bulbs chase and the choir cheers.

### Levels
| # | Name | Length | What happens | Win | Stars |
|---|---|---|---|---|---|
| 1 | **Meet the Bells** (guided, unfailable) | ~40 s | Each bell glows in turn ← ↓ SPACE ↑ → (a rising scale), then CLICK. Then "Three Snowmen" (Hot Cross Buns tune, PD): E D C, E D C. Wrong keys ring but `S.notYet` points at the glowing one. | Finish the tune | always 3 |
| 2 | **Echo Elves** | ~60 s | 8 calls from the Jingle Bells chorus. The choir rings each call, then you echo it **from memory**: the next bell glows only after 2 s with no press (×`timeScale`) or after a wrong bell. Calls: `[E,E,E]`, `[E,E,E]`, `[E,G,C,D,E]`, `[F,F,F,F]`, `[F,E,E,E,E]`, `[E,D,D,E]`, `[D,G]`, `[G,G,F,D,C]`. After each correct echo the choir sings it back **in rhythm** so you hear the song build. | All 8 calls | `kit.rate(wrong, 1, 4)` |
| 3 | **Ring the Whole Song** | 60–90 s | The full Jingle Bells chorus (51 notes, below) as "follow the glow". The next 3 notes show as ghost bells on a ribbon above the stand. Each note plays at its real length *after* you press, so a steady player hears the real song. Hit CLICK on the "JINGLE!" marks at the end of each line (4 marks); a mark waits 3 s (×`timeScale`), then the choir jingles for you (not a miss). | All notes | `kit.rate(wrong, 2, 6)` |
| 4 | **Lead the Band: Deck the Halls** | ~50 s | You are the bandleader. Follow the glow as in L3, but now an **elf band follows you**: each press plays your note, and on each note that starts a bar the band plays that bar's chord (`DECK_CHORDS` / `ODE_CHORDS`) plus a kick. The elves' bobbing and the snow-globe metronome dot match **your** tempo (rolling average of your last 4 press gaps, clamped 50–140 bpm): play fast and the band rushes, slow and it drags. Deck the Halls (adapted) ×2, then Ode to Joy as the encore. | Reach the end | `kit.rate(wrong, 2, 6)`, plus a **Steady Beat** badge (not a star) if every press gap in a song stays within ±35 % of your own average |

Optional **Level 5, Duet** (2P, shown only when 2P is on; **stretch goal, build last**): P1 plays the Jingle Bells melody on the front
pads (follow the glow, untimed). P2 rings a harmony bell on the back pins at the **first note of each bar**: when P1 reaches a bar's
first note, P2's bell glows and P1's next bell waits for it (turn-taking, no clock). Back bells: S = G3 55, D = A3 57, W = A4 69,
A = C5 72. The 16-bar line follows the chorus chords (C C C C | F C D7 G7 | C C C C | F C G7 C):
`A A A A · W A D S · A A A A · W A S A` (C5 C5 C5 C5 · A4 C5 A3 G3 · C5 C5 C5 C5 · A4 C5 G3 C5). A wrong back-pin bell still rings.

### Music (all public domain), as `[midi, beats]`
```js
const C=60, D=62, E=64, F=65, G=67, A=69, C5=72, G3=55, B3=59;
// Jingle Bells chorus (J. Pierpont, 1857). 51 notes
const JINGLE = [
  [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],                 // Jingle bells, jingle bells, jingle all the way
  [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [E,1],[D,1],[D,1],[E,1], [D,2],[G,2], // Oh what fun it is to ride…
  [E,1],[E,1],[E,2], [E,1],[E,1],[E,2], [E,1],[G,1],[C,1.5],[D,.5], [E,4],
  [F,1],[F,1],[F,1.5],[F,.5], [F,1],[E,1],[E,1],[E,.5],[E,.5], [G,1],[G,1],[F,1],[D,1], [C,4],
];
const JINGLE_MARKS = [10, 25, 36, 50];          // note indexes after which a "JINGLE!" (CLICK) cue appears
// Deck the Halls (Welsh trad.), adapted to 5 bells: the original last bar "C B3 C" becomes "C D C"
const DECK = [ [G,1.5],[F,.5],[E,1],[D,1], [C,1],[D,1],[E,1],[C,1],
               [D,.5],[E,.5],[F,.5],[D,.5],[E,1.5],[D,.5], [C,1],[D,1],[C,2] ];
const DECK_CHORDS = ['C', 'C', 'G', 'C'];        // one per 4-beat bar (bar 3 "fa-la-la-la-la" sits on G7)
// Ode to Joy / "Joyful, Joyful" (Beethoven, 1824)
const ODE = [ [E,1],[E,1],[F,1],[G,1], [G,1],[F,1],[E,1],[D,1], [C,1],[C,1],[D,1],[E,1], [E,1.5],[D,.5],[D,2],
              [E,1],[E,1],[F,1],[G,1], [G,1],[F,1],[E,1],[D,1], [C,1],[C,1],[D,1],[E,1], [D,1.5],[C,.5],[C,2] ];
const ODE_CHORDS = ['C', 'G', 'C', 'G', 'C', 'G', 'C', 'G'];   // last bar resolves to C on its final note
const CHORD = { C: [48, 55, 64], F: [53, 57, 65], G: [43, 55, 59, 65] };   // soft pad voicings (G = G7)
// Level 1 "Three Snowmen" (Hot Cross Buns, trad.)
const SNOWMEN = [ [E,1],[D,1],[C,2], [E,1],[D,1],[C,2] ];
// BEND / 9-pad only: Twinkle Twinkle (trad.). A = W pad
const TWINKLE = [ [C,1],[C,1],[G,1],[G,1],[A,1],[A,1],[G,2], [F,1],[F,1],[E,1],[E,1],[D,1],[D,1],[C,2] ];
```
Level 4 has no clock, so the 0.5-beat "fa-la-la" notes stay in: the player sets their own speed. The band's chord for a bar sounds
when the player presses that bar's first note. Bell timbre: `sfx.note(m, 0.9, 'sine', 0.22)` plus
`sfx.note(m+12, 0.4, 'triangle', 0.06)` (a bright partial). Captions: "♪ E", and "♪ JINGLE!".

### Feedback
- Good note: bell swings, bulb lights, a note-shaped particle rises, and the matching elf hops.
- Wrong note: that bell still rings (no miss sound; the music is the feedback), the singer elf beside the right bell points and waves,
  and the right bell pulses. Caption: "That was D. Find the glowing bell!"
- End of song: `stringLights.chase()`, village windows light, the snow globe shakes, and `sfx.win()`.
- Hints (F): (1) "Listen again". The choir replays the call slowly at half tempo. (2) "Watch the colors": the next bell glows
  brighter and its elf holds up a sign with the key glyph. (3) The choir rings just the next note, and its keycap bounces.

### BEND (remix): "Bell Lab"
The toy: all **9 pads** in board layout `W ↑ A / ← SPACE → / S ↓ D` ring bells; CLICK = BEND. A metronome dot pulses on the snow
globe. **Looping lives in the panel:** set LOOP to REC 2 BARS or REC 4 BARS and press SPACE (DONE): a 4-beat count-in ("1, 2, 3, 4"),
then it records your bells quantized to the beat, then plays them back forever (the row reads PLAYING). Set LOOP to OFF to stop.
Overdub is a stretch goal.
| Row | Kind | Values | Default |
|---|---|---|---|
| TEMPO | slider | 60–140 bpm, step 10 | 90 |
| SOUND | option | HANDBELL · MUSIC BOX · BANANA (wobbly sine with slide) · ROBOT (square) | HANDBELL |
| SCALE | option | MAJOR (C D E F G A C5 G3 A3) · PENTATONIC (C D E G A …: never a wrong note) · MINOR | MAJOR |
| LOOP | option | OFF · REC 2 BARS · REC 4 BARS (· PLAYING, set by the game) | OFF |
| SNOW BURST | bool (red "magic" glitch) | every ring throws snow | ON |

### bot()
L1–L4: for each target note, `await kit.keys.press(keyOf(note), 90)` and then `await kit.after(note.beats * 300)` (even spacing, so
the bot also earns Steady Beat in L4). L2: press right after the call ends (memory = the data). Press CLICK on the JINGLE marks.

### Build risk
- Bells are 5 grouped meshes. Keep the swing as a simple tween with no physics.
- Scope order: L1–L4 + the BEND 9-pad toy first; LOOP overdub and the L5 Duet are stretch goals.
- Level 4 has no clock: tempo = rolling average of press gaps; the band is just `sfx.chord` + `sfx.drum('kick')` fired on bar-start presses.
- The looper: store `[beatIndex, key]`, then replay each bar with `kit.afterExact`. Cap it at 64 events.
- The 9-pad BEND toy needs W/A/S/D rail buttons. Show them only in BEND (create the stage with a mode-specific rail).

---

## 3. CHIMNEY DROP: `chimney-drop`

| | |
|---|---|
| **Pitch** | Fly Santa's sleigh over three snowy streets and drop each gift down the right chimney, and drop as many gifts as the stockings ask for. |
| **Category** | Christmas: arcade, timing and steering |
| **Age** | 6–11 |
| **Frame** | `FRAMES.xmas2` |
| **Why it's cool** | Real flying: you steer between streets and hold a pad to brake or speed up. A glowing drop ring under the sleigh makes timing fair, and every gift plops into a chimney with a puff of soot and a window that lights up. |

### Controls
| Key | Action | Rail label | |
|---|---|---|---|
| ↑ | Fly to the street farther back | `BACK ST` | |
| ↓ | Fly to the street nearer the front | `FRONT ST` | |
| ← (hold) | Slow down | `WHOA` | hold |
| → (hold) | Speed up | `ZOOM` | hold |
| SPACE | Drop a gift | `DROP` | |
| CLICK | Drop a gift (mouse) | `DROP` | |

`meta.controls: ['up','down','left','right','space','click']`, `meta.holds: ['left','right']`. In 2P (back pins), W/S = sleigh 2's street
and D = sleigh 2's DROP.

### DIY controller
"Build a sleigh! Sit in a box, tape foil 'reins' to ← and → (hold to WHOA / ZOOM), a foil gift on SPACE to DROP, and two foil
stars on the box edges for ↑ ↓. Hold the earth wire like a whip handle."

### Scene
- Side-on, slightly high camera: `{ fov: 26, tilt: 24, target: [0, 3, 0], fit: [30, 15], sway: 0.2 }`. The **world scrolls**, not
  the camera: houses move −x and the sleigh stays at x = −6 (left third). Recycle 8 houses per street (an object pool).
- Three streets at depth z = −5 (BACK), 0 (MID) and +5 (FRONT), each a row of `houseWithChimney` props with gaps between them.
  Roof heights vary.
- **Wish houses** have a lit window plus a **stocking sign** pin on the chimney showing 1–3 stockings. Sleeping houses are dark
  with a "Zzz" pin.
- The sleigh (`F.sleigh`, no reindeer included: build 2 reindeer with `F.toy` (≈ 10 parts: box body, box head, cone antlers, sphere
  nose) and share the builder with Robo-Reindeer's Bolt) flies at y = 7 over the current street, with a contact shadow (`S.blob`) on the roofs.
- **Drop ring:** a glowing ring on the roofline of the current street at the gift's **landing point** (the gift falls straight
  down in screen space for 0.55 s while the street keeps scrolling, so the ring tests the chimney's x **0.55 s from now**). It turns
  gold when that predicted chimney x is inside the catch zone. The hit is **decided at the moment of DROP** from the ring colour; the
  gift then homes into that chimney (a later WHOA / ZOOM cannot turn a gold drop into a miss). This makes timing visible and fair.
- `winterBackdrop` night sky with moon, `snowfall`, and `star` props twinkling far back.

### Core loop
The sleigh flies at a steady speed. Wish chimneys scroll in. Move to the right street (↑ ↓, a 0.4 s glide) and press DROP when the ring
is gold. The gift falls in an arc (0.55 s) and lands in the chimney: soot puff, window flash, "THANK YOU!" pin and +1 on the HUD
**GIFTS**. Wish houses you pass are collected for a **Loop-back** lap at the end of the level, so every house gets its gift and the
level always finishes.

**Catch zone:** chimney x ± 1.0 world units. Base speed is 2.4 u/s, so the window is about 830 ms. Holding ← makes it 1.2 u/s
(≈1.7 s). Holding → makes it 3.6 u/s. Scale speed by `1 / timeScale`.

### Levels
| # | Name | Length | Content | Win | Stars |
|---|---|---|---|---|---|
| 1 | **Practice Night** (guided) | ~35 s | One street, 4 wish houses. For houses 1–3 the sleigh **stops** with the ring gold and DROP glows (a drop can't miss). ← and → are locked. House 4 teaches WHOA: ← unlocks and glows, the sleigh creeps toward the chimney and **holding ← stops it** over the chimney; if the player never holds ←, the sleigh parks there by itself after 4 s. A non-gold DROP in L1 answers with `S.notYet('space')` and no gift falls. | 4 gifts | 3 |
| 2 | **Main Street** | ~45 s | One street, 8 wish houses among 12, base speed. | all delivered (with loop-back) | `kit.rate(misses, 1, 4)` |
| 3 | **Three Streets** | ~60 s | ↑ ↓ unlocked. 10 wish houses spread over 3 streets (never two on different streets within 3 u of each other). An arrow pin at the right edge shows which street the next wish is on. | all | `kit.rate(misses, 2, 5)` |
| 4 | **Stocking Count** | ~75 s | Each wish chimney shows 1, 2 or 3 stockings, and you drop that many gifts (≥ 450 ms between drops). The sleigh automatically eases to **40 %** speed over wish chimneys (≈ 2.1 s of gold ring, room for 3 calm drops); a house whose count is not full when it leaves the ring goes to loop-back with its count kept. The window shows the count filling up ("2 of 3"). One gift too many: a kid in the window catches it and juggles (counts as a miss, but funny). | all | `kit.rate(misses, 2, 6)` |

A miss is a gift that lands off a chimney, or a wish house you pass that goes to loop-back.

### Feedback
- Hit: gift pops into the chimney, then a soot puff (`S.burst` grey/white), the window flashes warm, a stocking ticks ✓, `sfx.good()`
  and a "ho!" note `sfx.note(48,0.2,'triangle')`.
- Miss: the gift bounces on the roof, slides off and lands in a front yard where a **snowman catches it** and waves (caption "Snowman
  caught it!"). The house joins loop-back. `sfx.miss()` is soft.
- Wrong street: the ring is grey, the drop still happens and a snowman catches it. The arrow pin flashes the right street.
- Hints (F): (1) "Watch the ring under the sleigh: drop when it's gold." (2) "Hold ← WHOA to slow down." The WHOA button pulses.
  (3) Slow motion: the sleigh glides at 40 % speed past the next wish chimney, and DROP glows when the ring is gold.

### Audio
Sleigh-bell loop (`sfx.drum('hat', 0.4)` every 375 ms) while flying, quieter at WHOA. Drop = `sfx.sweep(900, 300, 0.4)`. Landing =
`sfx.drum('kick', 0.6)` + good. Captions: "[sleigh bells]", "[whoosh]", "[thump] Delivered!".

### 2P (back pins): "Twin Sleighs"
P2 flies a second sleigh (Rudolph, red-nose glow) half a screen behind on its own street choice (W / S) with D = DROP. ← / → (speed)
stay with P1 and move both sleighs (one world scroll); A is unused. The team
score is shared, and wish houses split by color (cyan stockings for P1, pink for P2) so both players stay busy.

### BEND: "Snow Night Free Flight"
The toy: endless flight over a village, with every house as a target. Gifts can stack on roofs, and each delivered house lights its
windows plus the next 4 bulbs of one long `stringLights` per street (3 strings, 9 draws total; `setLit(i, true, color)` in a cycling
color), so the town slowly lights up. CLICK = BEND (the mouse can drop with the DROP rail button). Panel `side: 'left'`.
| Row | Kind | Values | Default |
|---|---|---|---|
| SPEED | slider | 1–6 | 3 |
| CHIMNEY SIZE | option | TINY · NORMAL · HUGE | NORMAL |
| GRAVITY | option (green glitch) | FLOATY (gifts drift with umbrellas) · NORMAL · HEAVY (gifts drop fast, bounce) | NORMAL |
| SNOW | option | NONE · FLURRY · BLIZZARD | FLURRY |
| DROP KEY | key picker | SPACE · W · A · S · D (the arrows keep steering) | SPACE |

### bot()
Each frame: if the next wish house's street ≠ the current one, press ↑ or ↓. When the gift's predicted landing (`sleighX + vx·0.55`)
is within ±0.5 of the chimney, press SPACE (repeat `stockings` times, 500 ms apart). In Level 1, press SPACE when the DROP glow is on.

### Build risk
- Use an object pool for houses: **3 streets × 5**, built with `smoke: false` (smoke only on the 3 nearest wish houses, or none).
  A house costs 3 draws without smoke (4 with), so 15 houses ≈ 45 + backdrop 11 + snow/sleigh/gifts ≈ 70 (budget 100; check
  `S.stats().calls`). Scroll by moving the group, not by moving the camera.
- The gift arc is a parametric curve, not physics.
- Held speed keys: read `kit.keys.isDown('left')` each frame. That works with latch for free.

---

## 4. TREE TRIM SHOWDOWN: `tree-trim-duel`

| | |
|---|---|
| **Pitch** | Two trees, one garland pattern: race your friend (or Pip the elf) to trim your tree in the right order, then high-five to light them up. |
| **Category** | Christmas: 2-player pattern race (early algebra: copy, continue, remember) |
| **Age** | 6–10 |
| **Frame** | `FRAMES.xmas3` |
| **Why it's cool** | A real two-player Makey game: one kid on the arrows, one on the back pins, and a shared **HIGH-FIVE star pad** in the middle that you both slap to start each round. Ornaments pop on with springy squash, and at the end both trees run a light show. |

### Controls
| P1 key | P2 key | Ornament | Rail label |
|---|---|---|---|
| ← | A | Red ball (round) | `RED` |
| ↑ | W | Gold star (spiky) | `STAR` |
| → | D | Blue bell (bell shape) | `BELL` |
| ↓ | S | Green candy cane (hook) | `CANE` |
| SPACE | (shared) | **HIGH-FIVE**: both slap the shared star pad (one touch is enough) to start a round | `HI-FIVE` |

`meta.controls: ['left','up','right','down','space']` (solo vs Pip uses only these). P2 adds `w a s d`. Shapes and colors both differ,
so the game works for color-blind players. P2's keys mirror P1's on the back of the board.

### DIY controller
"Both players wear an EARTH bracelet (a foil strip around the wrist, clipped to EARTH). Make 4 paper ornaments with a foil back for
each player: Player 1 clips the arrows, Player 2 clips W A S D. Put one big foil HIGH-FIVE star between you on SPACE and slap it
together to start each round!"

### Scene
- Two `xmasTree` props, left (P1, cyan mat) and right (P2 or Pip, pink mat), each with **8 hooks** that use the tree's toggleable
  ornaments (spiral from bottom to top). The empty hook that is next pulses with a soft ring.
- Between and above the trees: the **Order Garland**, a curved rope with 8 ornament slots (3D mini ornaments, or `s25-pill` pins for
  "?" slots). This is the target pattern.
- In front: two **ornament baskets** with 4 piles each, labeled with keycap pins in the same board layout as the rail.
- Pip the elf (sprite) stands by the right tree in solo mode. Both trees have `stringLights`.
- Floor: a `mat2d` rug and a `gift` pile. Camera: `{ fov: 24, tilt: 20, target: [0, 4.5, 0], fit: [26, 14] }`.

### Core loop
Players high-five (SPACE) and the garland reveals the pattern. Each player presses ornament keys. A **right** ornament pops from the
basket onto the next hook (a 0.3 s arc, squash, chime). A **wrong** ornament flies up, the tree **wiggles** and shakes it back into
the basket (a "boing"), and the hook shows a ghost of the right one for 1 s. There's no penalty except time and a counted miss. The
first tree to fill wins the round topper `star`, and the other player keeps going until they finish (everyone completes their tree).
3 rounds per level.

### Levels (patterns as letters: R = red ball, S = gold star, B = blue bell, C = green cane)
| # | Name | Length | Patterns | Win | Stars |
|---|---|---|---|---|---|
| 1 | **Ornament Practice** (guided) | ~35 s | No race. The garland lights one ornament at a time (R, S, B, C, then R S B C) and that key glows. Wrong keys use `S.notYet`. In 2P, both players do it side by side. | finish | 3 |
| 2 | **Copy the Garland** | ~60 s | Full 8-slot pattern shown. Rounds: `RSRSRSRS`, `RRBRRBRR`, `RSBRSBRS`, `CBBCBBCB` (pick 3, random). | 3 rounds | per player: `kit.rate(misses, 1, 4)` |
| 3 | **What Comes Next?** | ~75 s | The tree already has the first 4 ornaments; the garland shows those 4 and then `? ? ? ?`. Continue the pattern. Units (repeat to 8): `RS` → RSRS·**RSRS**; `RRCC` → RRCC·**RRCC**; `RSB` → RSBR·**SBRS**; `RRB` → RRBR·**RBRR**; `CSSC` → CSSC·**CSSC**; `BCRS` → BCRS·**BCRS**. | 3 rounds | `kit.rate(misses, 1, 4)` |
| 4 | **Snow Memory** | ~75 s | The 6-slot pattern shows for 4 s (×`timeScale`), then snow covers the garland. F reveals it again for 2 s (counts as a hint, not a miss). Patterns: `RSBRSB`, `CCRCCR`, `SBBSBB`, `RCSRCS`, `BSRRSB` (mirror). | 3 rounds | `kit.rate(misses + peeks, 1, 4)` |

Level 3: store only the repeating unit (`RS`, `RRCC`, `RSB`, `RRB`, `CSSC`, `BCRS`); hook i (0–7) = `unit[i % unit.length]`. The first 4
hooks are pre-filled, and the player fills hooks 4–7.

**Pip's speed (solo):** L2 one ornament per 1.8 s, L3 2.2 s (he "thinks": a thought bubble with ?), L4 2.0 s. Pip makes one
mistake per round so kids see the wiggle. Pip always loses the first round of each level unless the player waits more than 20 s.

### Feedback
- Right: pop, chime (scale note rising with hook index: `sfx.note(60 + [0,2,4,5,7,9,11,12][i], 0.25)`), and that hook's light turns on.
- Wrong: the tree wiggle (rotation.z ±6°, 2 cycles over 0.7 s, under 3 Hz), the ornament bounces back, a soft `sfx.miss()`, and the
  caption "The tree wants a ★ star there".
- Round win: topper star drops on with `S.burst` gold, the winner's side gets a "ROUND!" shout, and the other side gets "Keep going!".
  At round end both trees run `chase()` while the HIGH-FIVE key glows: "High-five to start the next round!"
- Hints (F, per pressing player in 2P is too fiddly, so one shared ladder): (1) "Say the garland out loud: red, star, red, star…"
  (DOM highlight walks the garland). (2) "Find the part that repeats": the repeating unit gets a bracket. (3) A ghost of the next
  ornament appears on the hook and its key glows.

### Audio
Round start: `sfx.chord([60,64,67],0.4)` + say "Go!". High-five: `sfx.drum('clap')` + "Up high!". Finish: `sfx.win()`.

### BEND: "Decorate Anything"
The toy: one big tree with 16 hooks. Any ornament key adds that ornament (the board-layout basket), SPACE = **LIGHTS** (cycles
OFF / ON / CHASE / TWINKLE), and CLICK = BEND. **SHAKE** (all ornaments drop and bounce, so you start again) is a panel row.
| Row | Kind | Values | Default |
|---|---|---|---|
| HOOKS | slider | 4–16 | 8 |
| RIVAL PIP | option | OFF · SLEEPY · NORMAL · ZIPPY | NORMAL |
| PATTERN | option | COPY · NEXT · MEMORY · SURPRISE | COPY |
| BOUNCY | bool (green) | ornaments bounce on (jelly squash) | OFF |
| SHAKE TREE | option (action) | — · SHAKE! (fires on change, then back to —) | — |
| P2 RED KEY…P2 CANE KEY | key pickers (collapsed under "P2 KEYS ▸") | | A W D S |

### bot()
Read `state().pattern` and `state().filled`, then press `keyOf(pattern[filled])` every 400 ms. Press SPACE on round cards. In 2P,
alternate presses for P1 and P2.

### Build risk
- Trees: `F.xmasTree(S, { ornaments: 8, bare: true })` draws no balls but `tree.ornamentAt(i)` gives the 8 hook spots. Draw the 4
  ornament shapes yourself as **4 `S.instanced` meshes shared by both trees** (ball = sphere, star = the `F.star` shape or a cone
  pair, bell = a merged cone + sphere via `F.mergeParts`, cane = a small `F.candyCane`-style tube), so 16 ornaments cost 4 draws.
- 2P input: the kit keys map `w a s d` normally, so no special code. Just route by key.
- The trees must be readable at a glance: keep ornaments big (0.5 u) and limit them to 8.

---

## 5. MIDNIGHT LAUNCH: `midnight-launch`

| | |
|---|---|
| **Pitch** | Count down to midnight with the whole crowd, then burst rising fireworks to Auld Lang Syne. Every shell you catch paints the sky. |
| **Category** | New Year: rhythm and counting back |
| **Age** | 6–11 |
| **Frame** | `FRAMES.newyear` |
| **Why it's cool** | The countdown is something the whole class shouts together, and at zero everyone can make a **human chain** to the BOOM pad for the finale (safe: 5 V USB, tiny current). The fireworks are *in the music*: higher notes come from tubes further right. |

### Controls
| Key | Action | Rail label |
|---|---|---|
| ← | Red tube (low notes C4, D4) | `RED` |
| ↓ | Green tube (F4) | `GREEN` |
| ↑ | Gold tube (G4, A4) | `GOLD` |
| → | Blue tube (high notes C5, D5) | `BLUE` |
| SPACE | COUNT (during countdown) / BOOM (finale) | `BOOM` |
| CLICK | same as SPACE (mouse) | `BOOM` |

Tubes stand left to right in **← ↓ ↑ →** order (dance-pad order) so the screen matches a 4-pad floor mat. `meta.controls:
['left','down','up','right','space','click']`. In 2P, A S W D = P2's tubes.

### DIY controller
"Make a stomp mat: 4 foil squares on cardboard on the floor (← ↓ ↑ →, left to right) and stand on them in socks with the earth
clip on your ankle. For the finale, everyone holds hands and the last person taps BOOM."

### Scene
- Night city: `winterBackdrop` (night), a skyline of dark `S.box` buildings with lit windows, and a big **clock tower** center-back
  with a DOM digit pin (`s25-digit`) for the countdown.
- 4 launch tubes on a stage at the front (`S.cyl`, each in its color, keycap pin below). A thin glowing **guide string** rises from each
  tube to a **burst ring** (a torus) at y = 9. This makes the target zone big and obvious.
- Crowd: 8–10 simple sprites in party hats at the bottom edge that bounce on every beat and cheer.
- Fireworks: `F.firework(S, { at, colors, rocket: false, count: 40 })` at the burst ring (the game draws its own rising shell; play
  `F.playJingle(kit.sfx, 'boom')` softly or the melody note on bloom). Tube looks via params: red peony = default; green willow =
  `{ speed: 4, life: 2.6, gravity: 5 }`; gold crackle = `{ count: 70, speed: 8, life: 1 }`; blue ring = default with `colors` blue/white. Camera: `{ fov: 28, tilt: 8, target: [0, 7, 0], fit: [28, 18] }` (looking up a little).

### Core loop
1. **Countdown:** the clock shows 10 … 0, one number every 1.2 s (×`timeScale`). Tap SPACE during a number: it lights gold, a
   sparkler pops, and the crowd shouts it (`sfx.say('Nine!')`). A missed number is just said by the crowd. You can't fail.
2. **Show:** Auld Lang Syne plays (soft triangle melody). For each charted note, a **shell** rises from its tube along the guide
   string and reaches the burst ring on the note's beat. Press that tube's key while the shell is in the ring
   (**±450 ms**, the ring glows) and it **bursts** in that color, with the melody note played loud. Early or late: the shell fizzles
   (a little puff and a sheepish smiley spark, caption "pfft") — but only when its window closes unpressed; a press that matches no
   shell is a sparkler, not a fizzle (see §1.5 Timed judging).
3. **Finale:** "HAPPY NEW YEAR!" on the tower. BOOM (SPACE) launches the big one (any single touch works; a chain is a bonus, and if
   nobody presses for 8 s × `timeScale` the crowd launches it: "The crowd helped!"): 12 bursts plus the year text "2027" spelled in
   spark pins (or "HAPPY" if the year is unknown: use `new Date().getFullYear() + (month===11 ? 1 : 0)`).

### Levels
| # | Name | Length | Content | Win | Stars |
|---|---|---|---|---|---|
| 1 | **Light the Fuses** (guided) | ~40 s | Countdown 5→0 (SPACE). Then one shell per tube rises and **freezes in the ring** until you press its key (wrong key: `S.notYet`). Then 4 more in the order RED GOLD GREEN BLUE. | finish | 3 |
| 2 | **Countdown in the Park** | ~50 s | Countdown 10→0, then the Auld Lang Syne verse (line 1 only), **only the notes ≥ 1 beat**, at 72 bpm, ×2. That's 22 shells (11 per pass). | reach finale | `kit.rate(missed, 2, 6)` |
| 3 | **Rooftop Show** | ~60 s | Countdown 10→0. Full verse (lines 1 + 2), notes ≥ 1 beat, 76 bpm. Two shells never rise in the same tube less than 800 ms apart (the chart builder drops any that would). | reach finale | `kit.rate(missed, 3, 8)` |
| 4 | **Midnight!** | ~75 s | Countdown 10→0, verse ×2 at 66 bpm. The second time adds **only the 0.5-beat notes whose tube differs from both neighbours** (two per verse: the F in each "be forgot", G·F·G); the others (F after F, A before A, D before D) stay dropped because they would put two shells 455 ms apart in one tube. Shortest gap: 455 ms, different tubes only (`selfTest` asserts it). Finale with a human chain. | reach finale | `kit.rate(missed, 3, 9)` |

### Music: Auld Lang Syne (trad., Burns 1788), F major, `[midi, beats]`
```js
const C4=60, D4=62, F4=65, G4=67, A4=69, C5=72, D5=74;
const AULD = [
  [C4,1],                                                  // Should
  [F4,1.5],[F4,.5],[F4,1],[A4,1], [G4,1.5],[F4,.5],[G4,1],[A4,1],   // auld acquaintance be forgot
  [F4,1.5],[F4,.5],[A4,1],[C5,1], [D5,3],                           // and never brought to mind
  [D5,1],                                                           // Should
  [C5,1.5],[A4,.5],[A4,1],[F4,1], [G4,1.5],[F4,.5],[G4,1],[A4,1],   // auld acquaintance be forgot
  [F4,1.5],[D4,.5],[D4,1],[C4,1], [F4,3],                           // and days of auld lang syne
];
const LANE = (m) => m <= 62 ? 'left' : m === 65 ? 'down' : m <= 69 ? 'up' : 'right';
```
(Lead: check this by ear. It's the standard melody. If a note sounds off, fix the data; the chart builder takes care of the rest.)

Under the melody: a soft pad `sfx.chord` on F / C / B♭ every bar, and `sfx.drum('kick')` on beat 1 with a `hat` on beat 3 so kids can
feel the pulse. Captions: "♪ Auld Lang Syne", "Nine!", "[BOOM]", "[pfft]".

### Feedback
- Burst: firework in the tube color (shape depends on tube: red = peony ball, green = willow, gold = crackle star, blue = ring),
  melody note louder, crowd jumps, and the HUD **SHOW** counter goes up.
- Fizzle: a small grey puff, a smiley spark that shrugs and falls, `sfx.noise(0.15, {filter:800})`, and the melody note still plays
  softly (the song never breaks).
- Pressing an empty tube: a tiny sparkler fountain (fun, not a miss).
- Hints (F): (1) "Watch the shell climb the string: press when it's inside the ring." (2) Slow-mo: the next 4 shells rise at 60 %
  tempo. (3) The ring around the next shell shows its key glyph big (steady, not blinking) for the next 4 shells.
- Reduced motion: bursts become color blooms (sphere scale in, no particle spray). Never flash faster than 3 Hz.

### 2P: "Echo Show"
P1 (arrows) launches a free 4-shell show. Then P2 (A S W D) must echo it. The shells rise in P2's tubes in the same colors as ghost
outlines, and P2 presses in order with no timing. Swap roles every round. The crowd claps per matched shell. 5 rounds.

### BEND: "Sky Painter"
The toy: free launch from 4 tubes. Every shell you launch goes into a **16-step show strip** along the bottom, and SPACE = **PLAY SHOW**
(replays the strip in a loop with Auld Lang Syne). CLICK = BEND. Panel `side: 'left'`.
| Row | Kind | Values | Default |
|---|---|---|---|
| TEMPO | slider | 60–120 bpm | 76 |
| RING SIZE | option | BIG (±450) · HUGE (±600) · GIANT (±800) | BIG |
| BURST | option | CLASSIC · WILLOW · CRACKLE · GIANT (`count: 90, speed: 9`) (shaped bursts like hearts are a stretch: festive bursts are round) | CLASSIC |
| GRAVITY | option (green) | MOON (`gravity: 0.6`) · EARTH (3.2) · JUPITER (8) | EARTH |
| FINALE WORD | option | year · HAPPY · WOW · HELLO · MY CLASS | year |

### bot()
Countdown: press SPACE 300 ms after each number appears. Show: poll every 40 ms, and when `|shell.t - hitT| < 150 ms`, press its lane.
Finale: SPACE.

### Build risk
- Use a single beat clock (`kit.time`) and pre-compute each shell's `hitT`. Shells are positions on a curve over time: `y = lerp(0, 9,
  1 - (hitT - t)/riseTime)` with riseTime = 2 beats.
- Pool shells (max 12) and firework bursts.
- Keep the chart builder pure and exported (`chartOf(notes, bpm, {minBeats, keepHalfIfLaneChanges})`) for a Node self-test: every gap
  ≥ 400 ms, same-tube gaps ≥ 780 ms.

---

## 6. ROBO-REINDEER: `robo-reindeer`

| | |
|---|---|
| **Pitch** | Program Bolt the robot reindeer. Snap arrow blocks into a code line, press RUN, and watch it collect every gift, or bonk a tree and debug. |
| **Category** | Coding: sequencing, debugging, loops |
| **Age** | 6–10 |
| **Frame** | `FRAMES.coding` |
| **Why it's cool** | You build a real program with your feet or fingers (each pad is a code block), and the code line lights up step by step as Bolt runs it. You can watch your code run. Later, a REPEAT frame lets 2 blocks do the work of 10. |

### Controls
| Key | Action | Rail label |
|---|---|---|
| ↑ | Add block: step back (north, away from you) | `STEP ↑` |
| ↓ | Add block: step front (south) | `STEP ↓` |
| ← | Add block: step left | `STEP ←` |
| → | Add block: step right | `STEP →` |
| SPACE | RUN the program (while it runs: nothing; after: Bolt walks home and the program stays) | `RUN` |
| CLICK | UNDO: remove the last block | `UNDO` |

Directions are **absolute** (a compass rose N/E/S/W painted on the mat, and the camera never rotates). This suits ages 6–8.
`meta.controls: ['up','down','left','right','space','click']`.

### DIY controller
"Make a code mat: tape 4 arrow cards made of foil on the floor in a plus shape, a big green RUN pad (SPACE), and a red 'oops'
pad for UNDO (CLICK). Stand on the arrows to write your program, then jump on RUN!"

### Scene
- A 6×6 snowy **game board** (`mat2d` with a chunky grid, slightly raised tiles via `S.instanced` boxes) center stage. Trees
  (`F.xmasTree(S, { h: 2.2, ornaments: 0, star: false, pool: false })`: 1 draw each, ≤ 12 per board) are obstacles, and `gift` props (0.6 u) are the goals.
- **Bolt**: a toy robot reindeer from primitives: a box body, a box head, cone antlers, a sphere nose with a red emissive glow, and
  little cylinder legs. It hops one tile per step (0.5 s, a `hop` arc).
- **Code line**: a row of chunky block tiles (3D boxes with arrow decals, or `s25-pill--big` pins) along the front edge of the
  board, with slots (empty outlines) up to the slot limit. When RUN is pressed, the running block glows and lifts.
- When the level has a loop: the code line sits inside a bright **REPEAT ×N** bracket (a C-shaped frame with a counter pin that
  ticks 1, 2, 3 as it loops).
- A `stringLights` arch over the board lights one bulb per gift collected. Camera: `{ fov: 24, tilt: 38, target: [0, 0, 0], fit: [16, 13] }`
  (more top-down so the grid reads clearly).

### Core loop
Look at the board → press arrows to add blocks (each block pops into the next slot with a click sound and Bolt **previews** the
direction by turning his head) → RUN → Bolt executes block by block (0.5 s per step, ×`timeScale`), collecting gifts he walks over.
- **All gifts collected** at the end: Bolt does a spin, the gifts fly into a sleigh, and the puzzle is solved.
- **Bonk** (a tree or the board edge): Bolt bumps, snow plops on his antlers, the block that caused it **shakes and gets a red
  outline**, and Bolt walks back to the start. The program stays so you can fix it (UNDO back to the red block).
- **Ends short** (gifts left): Bolt shrugs, his footprints stay on the board as a trace, the gifts still left bounce "over here!",
  and the program stays.

### Puzzles
Grid notation: rows are written **top (back, y=5) to bottom (front, y=0)**, x = 0..5 left to right. `R` = Bolt start, `G` = gift,
`T` = tree, `.` = snow. Goal: walk over every G. All solutions below were checked by BFS (shortest shown; any correct program counts).

**Level 1 · First Steps (guided, unfailable).** No slot limit. Each puzzle: the needed arrow glows and other arrows answer with
`S.notYet` (they don't add blocks). RUN glows when the program is ready.
| id | Map (y5 → y0) | Shortest |
|---|---|---|
| 1a | `....../....../....../..RG../....../......` | → |
| 1b | `....../....../...G../...R../....../......` | ↑ |
| 1c | `....../....../.GR.../....../....../......` | ← |
| 1d | `....../...G../....../...R../....../......` | ↑ ↑ |

**Level 2 · Plan a Path.** Slot limit 10. ~60 s.
| id | Map | Shortest | Note |
|---|---|---|---|
| 2a | `....../....../....../R...G./....../......` | → → → → | straight line |
| 2b | `....../....G./....../....../.R..../......` | ↑ ↑ ↑ → → → | one turn (→→→↑↑↑ also fine) |
| 2c | `G...../....../....../....../....../.....R` | ↑×5 ←×5 | long, which sets up loops |
| 2d | `....../..G.../..T.../..R.../....../......` | ← ↑ ↑ → | go around a tree |
| 2e | `....../.TTT../.TGT../.T.T../...R../......` | ← ↑ ↑ | the gift is in a tree pen with one opening |

**Level 3 · Bugs and Gifts.** Slot limit 10. Two gifts, and one "fix the bug" puzzle.
| id | Map | Shortest | Note |
|---|---|---|---|
| 3a | `....../.G..G./....../....../...R../......` | ↑ ↑ ↑ → ← ← ← | two gifts: plan the order |
| 3b | `....../.TTTG./...T../.T.T../RT..../......` | ↑ ↑ ↑ ↑ → → → → ↓ | over the top of the fence |
| 3c | `....../..G.../TTT.T./....../R...../......` | ↑ → → → ↑ ↑ ← | **Fix the bug:** the program starts pre-filled as `↑ → → → ↑ ↑ →`. Run it: at the top Bolt turns the wrong way (→, away from the gift). UNDO once, press ←. |
| 3d | `G....G/.TTTT./....../.TTTT./....../R.....` | ↑×5 →×5 | 10 blocks exactly, so it barely fits! Bolt says "Phew, that's a long program…" (sets up Level 4) |

**Level 4 · Loop Lab.** The code line is inside **REPEAT ×N** (N is fixed by the puzzle and shown on the bracket). The slot limit
forces a loop. The card explains: "Your blocks run N times!"
| id | Map | Slots | Repeat | Solution body | Note |
|---|---|---|---|---|---|
| 4a | `....../....../....../....../....../RGGGGG` | 1 | ×5 | → | five gifts in a row |
| 4b | `....G./...G../..G.../.G..../R...../......` | 2 | ×4 | ↑ → (or → ↑) | staircase |
| 4c | `.....G/....GT/...GT./..GT../.GT.../RT....` | 2 | ×5 | ↑ → (only this order works: → first bonks the tree) | order matters inside loops |
| 4d | `....../....../....../....G./T.G.../R.....` | 3 | ×2 | → → ↑ | wide stairs |

If a body is too short or wrong, the bracket counter shows which lap Bolt was on when it went wrong ("Lap 2 bonk!"). Implement
`run(map, body, repeat)` as a pure function and test every row above in `selfTest()`.

### Win / stars
Each level is solved when all its puzzles are solved. Stars per level: `kit.rate(failedRuns, 1, 4)`. A **gold gear** badge (not a
star) goes on any puzzle solved with the shortest program, shown as "Shortest program!", which gives a reason to replay.

### Feedback
- Add block: `sfx.tick()` + `sfx.note(72 + dirIndex*2, 0.08)` and the block pops in. UNDO: the block flies off, with `sfx.sweep(600,300,0.12)`.
- Each step on RUN: a step blip (rising pitch per step), and the running block glows. Gift collected: `sfx.good()`, a bulb lights, `S.burst`.
- Bonk: `sfx.drum('kick',0.5)` + `sfx.miss()`, caption "[bonk] Bolt hit a tree at block 4."
- Hints (F): (1) "Trace it with your finger first. Where is the first turn?" Bolt's head points toward the nearest gift. (2) Footprint
  ghosts show the first half of a shortest path on the board. (3) The next correct block shows as a ghost in the code line and its
  key glows.

### BEND: "Build-a-Board" (a level maker for a friend)
Two phases, chosen with the panel's MODE row: **EDIT** and **CODE**. The panel toggles on **W** (rail button `W BEND`), because CLICK
stays UNDO; it opens by itself when BEND starts.
- EDIT: arrows move a glowing cursor on the board. SPACE stamps on the tile, cycling snow → tree → gift → Bolt start → snow. Set MODE
  to TRY IT and close the panel to switch to CODE.
- CODE: the normal game on your board. If solved, it's saved to `ctx.store` (keep the last 5 boards), and the card offers "PLAY A SAVED BOARD".
| Row | Kind | Values | Default |
|---|---|---|---|
| MODE | option | EDIT · TRY IT | EDIT |
| BOARD SIZE | option | 4×4 · 6×6 · 8×8 | 6×6 |
| STEP SPEED | slider | SLOW 0.8 s · 0.5 s · ZIPPY 0.25 s | 0.5 s |
| REPEAT | option | OFF · ×2 · ×3 · ×4 · ×5 | OFF |
| WRAP EDGES | bool (pink power) | walk off one side and appear on the other | OFF |
| ICY | bool (green movement; **stretch**) | Bolt slides until he hits something (a whole new puzzle type!). With WRAP on, a slide stops after one lap of the board (no endless slide). | OFF |

### bot()
For each puzzle: run BFS (or read the stored body), UNDO any prefilled wrong block (3c), then for each block
`await kit.keys.press(key, 80); await kit.after(250)`, then SPACE, then wait for `state().phase === 'solved'`. Level 1: press the glowing key.

### Build risk
- The grid logic is about 60 lines (pure: `parse`, `run`, `bfs`). Do it first and test it in Node.
- Animation is a promise chain of hops. Make RUN cancelable (if G menu or destroy happens during a run, check a `runId` token).
- The code line in DOM pins is easier than 3D text. Keep the 3D parts to the board and Bolt.

---

## 7. NORTH POLE POST: `north-pole-post`

| | |
|---|---|
| **Pitch** | Letters to the North Pole are piling up! Read each one and toss it into the right mail sack: by rhyme, by missing letter, by word kind. |
| **Category** | English: phonics (rhyme families, vowels), spelling, parts of speech |
| **Age** | 6–9 (Level 4 to 10) |
| **Frame** | `FRAMES.english` |
| **Why it's cool** | Each sack is a pad you **throw** to. Letters arc across the post office and sacks gulp them with a satisfied burp, or hiccup back the wrong ones while saying why ("Tree… light? Those don't rhyme!"). Nothing is timed; reading is the challenge. |

### Controls
| Key | Action | Rail label |
|---|---|---|
| ← | Toss to the LEFT sack | `LEFT` (relabeled live to the sack's name: e.g. `-OW`, `O`, `THING`) |
| ↑ | Toss to the BACK sack | `BACK` (e.g. `-EE`, `ACTION`) |
| → | Toss to the RIGHT sack | `RIGHT` (e.g. `-IGHT`, `DESCRIBE`) |
| ↓ | Toss to the FRONT sack | `FRONT` (e.g. `-ELL`) |
| SPACE | READ IT: say the word or sentence again | `READ IT` |
| CLICK | READ IT (mouse) | `READ IT` |

The sacks stand around the sorting gate **in the board's own layout** (left, back, right, front), so the pad you touch is where the
sack is. Rail labels change per level (≤ 8 chars, from the list below). Unused sacks in a level are asleep (Zzz, `is-off`).
`meta.controls: ['left','up','right','down','space','click']`.

### DIY controller
"Make 4 mail sacks: paper bags with a foil patch on the front, one on each arrow. A foil 'read it' button for SPACE. Write each sack's
label on a sticky note and change it every level!"

### Scene
- An elf post office: a chute at the back drops envelopes onto a short **conveyor** that ends at the **sorting gate** center stage,
  where the envelope stands up big and faces the camera (a `S.mat2d`-style plane, or a DOM `s25-pill--big` pin with the word, and a
  small drawn picture when one exists: snow, tree, bell, star…).
- 4 sacks (`S.cyl` + `S.sphere` tied top, burlap colors, each with a label pin and keycap) around the gate in board layout. Pip the
  elf (sprite) stands at the gate and throws.
- Cozy room: a `xmasTree` in the corner, `stringLights` along the ceiling (a bulb per sorted letter), and `snowfall` in the window.
- Camera: `{ fov: 24, tilt: 30, target: [0, 2, 0], fit: [22, 13] }`.

### Core loop
A letter arrives at the gate and its word is **read aloud** (`kit.sfx.say(word)`; the caption shows it too). The player picks a sack.
Pip throws it (a 0.5 s arc). **Right:** the sack gulps, wiggles and says the word with its family ("Glow, snow!"), and a bulb lights.
**Wrong:** the sack hiccups it back to the gate and *says the contrast*. The right sack's label glows. The player tries again (max 1
miss per letter, then the right sack glows hard and the other pads `notYet`). Letters wait. Nothing is timed.

### Levels and content (complete lists)
**Level 1 · Two Sacks (guided).** Sacks: ← SNOW (-ow), → TREE (-ee). The right sack glows and wrong presses `S.notYet` (no miss).
Words: `glow, bee, show, see, go, knee` ("bow" was cut: speech engines read it as /baʊ/ as often as /boʊ/). Rail labels: `-OW`, `-EE`.

**Level 2 · Rhyme Time.** 4 sacks: ← **-OW** (snow), ↑ **-EE** (tree), → **-IGHT** (night), ↓ **-ELL** (bell). 12 letters per round,
3 from each family, random order with no 3 in a row the same.
| Sack | Pool |
|---|---|
| -OW (snow) | glow, show, slow, throw, grow, blow, crow, below |
| -EE (tree) | bee, see, free, knee, three, ski, key, me |
| -IGHT (night) | light, bright, kite, white, bite, write, tight, flight |
| -ELL (bell) | shell, well, tell, smell, yell, spell, fell, sell |
Teaching moments (the sack's line when right): *ski / key / me* "different spelling, same sound!"; *kite / bite / white / write* "the
ending sounds the same even when it's spelled differently!".

**Level 3 · Smudged Letters (missing letter).** The envelope shows a word with one smudge. The 4 sacks become 4 **letters** (labels
are the letters). Each item has exactly one choice that makes a real word (checked: no alternative real words among the choices).
| Word (picture) | Shown | Choices ← ↑ → ↓ | Answer |
|---|---|---|---|
| snow | sn_w | o a i e | o |
| sled | sl_d | e a o u | e |
| star | st_r | a o u e | a |
| gift | g_ft | i a o u | i |
| elf | e_f | l r s t | l |
| cold | c_ld | o a e i | o |
| frost | fr_st | o a i e | o |
| drum | dr_m | u e i o | u |
| moon | m_on | o a e i | o |
| wish | w_sh | i e u o | i |
| tree | t_ee | r l n m | r |
| snow | _now | s b m p | s |
| mitten | mi_ten | t d s n | t |
| candy | c_ndy | a e o u | a |
Shuffle the choice order for each item; the table order is only for checking. A round has 8 items. A right letter "stamps" into the
word, and the sack reads the whole word. A wrong letter is stamped for a moment and read aloud ("sn-a-w… snaw? That's not a word!"),
then it peels off.

**Level 4 · Word Kinds.** 3 sacks: ← **THING** (noun: a person, place or thing), ↑ **ACTION** (verb: something you do), → **DESCRIBE**
(adjective: tells what it's like). ↓ sleeps. Each letter carries a short **sentence** with the word highlighted, so the context
settles any word that could be two kinds. 12 per round, 4 per kind.
| THING (noun) | ACTION (verb) | DESCRIBE (adjective) |
|---|---|---|
| The **sled** is fast. | We **sing** loudly. | The wind is **cold**. |
| My **mitten** is red. | Dad will **bake** bread. | My hat is **fuzzy**. |
| A **reindeer** can fly. | I **shiver** in the snow. | Look at the **shiny** bell. |
| This **cookie** is warm. | Let's **build** a fort. | Santa is **jolly**. |
| Santa climbs the **chimney**. | **Throw** the snowball! | The cat is **sleepy**. |
| Our **snowman** has a hat. | Puppies **wiggle**. | A **tiny** mouse peeks out. |
| The **elf** is busy. | Elves **giggle** a lot. | The star is **bright**. |
| I lost my **scarf**. | We **skate** on the pond. | Candy canes are **sticky**. |
| Light the **candle**. | Owls **hoot** at night. | The cabin is **cozy**. |
| Look at the **star**! | Snowflakes **fall** softly. | It's a **frosty** morning. |
Wrong-sack lines: THING sack holding a verb: "Can you *sing* it? Can you hold it? You can't hold *sing*. You do it!" ACTION sack
holding an adjective: "Can you *cozy*? No… it tells what the cabin is LIKE." DESCRIBE sack holding a noun: "*Sled* doesn't tell
what something is like. It IS a thing!"

### Stars
`kit.rate(misses, 1, 4)` per level (L1 always 3).

### Feedback
- Right: gulp (`sfx.drum('kick',0.4)` + `sfx.good()`), the sack wiggles, a bulb lights, and every 4th correct gets `S.shout(kit.praise())`.
- Wrong: hiccup (`sfx.sweep(300,700,0.15)`), the letter bounces back, the sack says the contrast line (captioned), and the right sack's
  label glows. No score shaming; only a small miss tally on the HUD (`TRIES`).
- Hints (F): (1) "Press READ IT and listen to the end of the word" (rhyme) / "Try each letter in your head" (smudge) / "Can you do it,
  hold it, or does it describe?" (kinds). (2) Each sack says its example word next to the current word: "Snow… glow. Tree… glow."
  (3) The right sack glows and puffs a little snow.

### BEND: "Silly Sentence Machine"
The toy: 4 sacks hold word kinds (← THING, ↑ ACTION, → DESCRIBE, ↓ PLACE). Each press pulls a random word from that sack into the
sentence frame on the big envelope: **"The [DESCRIBE] [THING] likes to [ACTION] [PLACE]."** e.g. "The fuzzy reindeer likes to giggle on the roof."
SPACE reads it aloud with the chosen voice (CLICK = BEND in remix). PLACE list: `on the roof, in a sock, at the North Pole, under the tree, on the moon, in the snow`.
| Row | Kind | Values | Default |
|---|---|---|---|
| VOICE | option | ELF (pitch 1.5) · SANTA (0.6) · ROBOT (1.0, rate 0.8) · NORMAL | NORMAL |
| PLACES | option | WINTER (the list above) · SPACE (on Mars, in a rocket, on a comet…) · HOME (in the bath, under the bed, on the sofa…) | WINTER |
| SENTENCE | option | SHORT ("The [THING] can [ACTION].") · LONG (the full frame) | LONG |
| AUTO READ | bool (red magic) | every finished sentence is read aloud | ON |
| READ KEY | key picker | any Makey key | SPACE |

### bot()
`state().answerKey` gives the right key for the current letter. Wait 400 ms, then press it. On a level card, press SPACE.

### Build risk
- Speech: `sfx.say` may be unavailable. The caption and the big envelope text carry everything, so never block on speech.
- Keep all word data in one exported `CONTENT` object and self-test it: unique answers, label lengths ≤ 8, and every word ≥ 18 px when shown.
- Round payoff (cheap, keeps it "cool"): when a round ends, the 4 full sacks hop onto Santa's sleigh outside the window and it zooms
  off with a sleigh-bell jingle and `stringLights.chase()`.
- Pictures: draw only 8 simple icons on a canvas (snow, tree, star, bell, gift, sled, moon, mitten). Otherwise show only the word.

---

## 8. COCOA COUNT CAFÉ: `cocoa-count`

| | |
|---|---|
| **Pitch** | Run a cozy cocoa café: hold the pour pad and the marshmallow machine counts by 2s, 5s or 10s. Stop at exactly what each customer ordered. |
| **Category** | Math: skip counting, tens and ones, multiplication as groups, factors |
| **Age** | 6–10 |
| **Frame** | `FRAMES.math` |
| **Why it's cool** | You **hold** a pad and *hear and see* the count go up, "5… 10… 15…", with marshmallows stacking in color-banded groups. Pour too many and the mug overflows and a reindeer slurps the spill. Same number, different scoops: you find out there are many ways to make 12. |

### Controls
| Key | Action | Rail label | |
|---|---|---|---|
| SPACE (hold) | POUR: one scoop drops right away, then one every 0.8 s while held | `POUR` | hold |
| ← | Smaller scoop (cycle down the level's sizes) | `SMALLER` | |
| → | Bigger scoop | `BIGGER` | |
| ↓ | SPOON OUT: take the last scoop back out | `SPOON` | |
| ↑ | SERVE the mug | `SERVE` | |
| CLICK | SERVE (mouse) | `SERVE` | |

`meta.controls: ['space','left','right','down','up','click']`, `meta.holds: ['space']`. With `kit.settings.easyInput`, each tap of
SPACE = exactly one scoop (no hold needed). Pour interval = 0.8 s × `timeScale`. A scoop never lands while you're not holding.

### DIY controller
"Make a pour lever: a foil-wrapped spoon (or real metal spoon!) on SPACE. Hold it while you count out loud. Foil marshmallow pads
for ← → (scoop size), a mug cut-out for ↑ SERVE and a 'spoon out' pad for ↓."

### Scene
- Cabin café counter (wood `S.box` counter, `xmasTree` and `stringLights` behind, `snowfall` in the windows).
- Center: a big **mug** (`S.cyl`, cocoa surface plane inside) with a **tick ruler** on its side (a DOM pin column of numbers 0…target
  with a ★ at the target line).
- Above: the **marshmallow machine**: a chunky box with a dial showing the current scoop size (a big Bungee number pin) and a chute.
- Marshmallows: instanced cubes (`S.instanced`, max 120). Each scoop is a cluster that drops in, and **scoops alternate between two
  colors** (white / pink) so groups are visible. They stack in rows of 10 inside the mug (a ten-frame look).
- Counter: the customer sprite (snowman, penguin, reindeer, elf: drawn sprites) with an **order bubble** (`s25-bubble`): "12, please!"
  or "4 scoops of 5!" A running **number sentence** pill under the mug: `5 + 5 + 5 = 15`.
- Camera: `{ fov: 24, tilt: 18, target: [0, 3.5, 0], fit: [20, 12] }`.

### Core loop
Read the order → choose the scoop size (← →) → hold POUR. Each scoop lands with a plop and the **skip-count is spoken and shown**
("10!") → release → SPOON OUT if over → SERVE.
- **Exact:** the customer sips, happy steam hearts rise, and the number sentence turns into its best form (`4 × 5 = 20`).
- **Too many:** foam overflows the rim, the reindeer slurps the spill, and the customer says "I wanted 12. That's 15: 3 too many!"
  The mug comes back (nothing is lost) and SPOON glows.
- **Too few:** the customer peeks in: "12 please. I see 10. Just 2 more!" The mug comes back.

### Levels and orders (complete)
| # | Name | Length | Scoops | Orders (in order) | Win | Stars |
|---|---|---|---|---|---|---|
| 1 | **First Cups** (guided, unfailable) | ~35 s | 1 (fixed) | 3, 5 | **Auto-stop** at the target (the machine clicks shut), and SERVE glows | finish | 3 |
| 2 | **Skip Along** | ~60 s | fixed per order (dial set by the customer) | by 2s: 6, 10, 14 · by 5s: 15, 25, 30 · by 10s: 40, 70 | 8 served | `kit.rate(wrongServes, 1, 4)` |
| 3 | **Tens and Ones** | ~75 s | 1 and 10 (← →) | 23, 36, 41, 18, 52, 65 | Number sentence shows `2 tens + 3 ones = 23`. **Bonus gear** for the fewest scoops (tens first). | 6 served | `kit.rate(wrongServes, 1, 4)` |
| 4 | **Groups Of** | ~75 s | **you set it**: ← → over 2, 3, 4, 5, 10 (the order names the size; the machine won't pour until the dial matches, SERVE stays dark) | "3 scoops of 2", "4 scoops of 5", "2 scoops of 10", "5 scoops of 3", "3 scoops of 4", "6 scoops of 2" | The mug shows a scoop counter ("scoop 3 of 4"). After serving: `5 + 5 + 5 + 5 = 20` becomes `4 × 5 = 20`. | 6 served | `kit.rate(wrongServes, 1, 4)` |
| 5 | **Many Ways** (factors) | ~75 s | 2, 3, 4, 5 free choice | 12, 12★, 20, 20★, 18, 15 (★ = the same customer comes back) | Any scoop that fits exactly works. With a scoop that can't hit it (12 with 5s: 10 then 15), the machine's dial wobbles after the overflow: "5s jump over 12! Try another scoop." Second customer with the **same number** asks for "a different scoop than last time!" | 6 served | `kit.rate(wrongServes, 1, 4)` |

Level 5 valid scoops: 12 → 2, 3, 4 · 20 → 2, 4, 5 · 18 → 2, 3 · 15 → 3, 5 (spares: 16 → 2, 4 · 24 → 2, 3, 4). Store `{n, sizes, notSize?}`
and check with `n % size === 0 && size !== notSize`; a ★ order sets `notSize` to the size used last time (every ★ number has ≥ 2 valid
sizes). A ★ order served with the same scoop: the customer laughs "Same as last time! Try a different scoop", and the mug comes back.

### Feedback
- Each scoop: a plop (`sfx.note(60 + k*2 (capped), 0.12, 'sine')`, rising with the count), the count is spoken (`sfx.say(String(total))`,
  interrupt on), and the ruler tick lights.
- Serve exact: `sfx.good()` + slurp (`sfx.noise(0.3,{filter:900})`), hearts `S.burst`, a customer hop, and coins drop into a tip jar (HUD **CUPS**).
- Over / under: see above. `sfx.miss()` is soft. The model shows the difference (an overflow height or an empty gap with a "2 more" bracket).
- Hints (F): (1) "Count out loud with the machine: 5, 10, 15…" (2) The ruler highlights where the scoops will land (ghost
  marshmallows at each skip-count line up to the target). (3) A big pin says how many scoops ("4 scoops!"), or for Level 3 "2 tens, then 3 ones".

### BEND: "Cocoa Lab"
The toy: free pouring into a giant mug (max set by MUG SIZE). The number sentence keeps going, and a **number line** under the counter
lights each total. ↑ = DRINK (empties the mug with a big slurp; it was SERVE in play). CLICK = BEND.
| Row | Kind | Values | Default |
|---|---|---|---|
| SCOOP SIZES | option | 1·2 · 2·5·10 · 3·4 · 6·7·8·9 · ALL | 2·5·10 |
| POUR SPEED | slider | SLOW 1.2 s · 0.8 s · FAST 0.5 s | 0.8 s |
| MUG SIZE | option | 20 · 50 · 100 | 50 |
| TOPPING | option (purple effect) | MARSHMALLOWS · SPRINKLES · SNOWFLAKES · TINY REINDEER | MARSHMALLOWS |
| AUTO-STOP | bool (blue rules) | stops at the order line | OFF |

### bot()
For each order: compute the scoop (L4: the named size; L5: smallest valid ≥ 2 that is not `notSize`; L3: tens then ones). Press ←/→ until `state().scoop` matches. Then press
SPACE `k` times with `kit.keys.press('space', 120)` and `kit.after(900)` between (a tap = one scoop because the first scoop drops on
press), then ↑ SERVE.

### Build risk
- Holding: drive the pour with `kit.every`-like logic in `onFrame`: `if (isDown('space') && t >= nextScoopT) scoop()`. The first
  scoop happens on `keys.on('space')`. This works with latch and with easyInput (tap = one scoop).
- Marshmallow stacking: instanced cubes at precomputed slots (rows of 10). Keep it to 120 max and cap orders at 100 (BEND).
- Speech overlap: `say` with interrupt so the counts don't pile up. The caption always shows the total.

---

## 9. Cross-game checklist for engineers
- `meta`: `id, title, controls, holds?, modes: ['play','remix'], pathway: 'holiday'`. Expose `window.__game = { state, level, win, bot }`.
- Stage: `createStage25d(root, kit, { ...F.stageLook(key), label, rail, transport: [{key:'f',label:'HINT'},{key:'g',label:'MENU'}], hud, camera })`,
  then `F.dressBezel(S, { kicker })` and `F.winterBackdrop(S, { frame: key })`. FRAMES keys: `xmas1 xmas2 xmas3 newyear coding english math`.
- Melodies: the games' `[midi, beats]` arrays play through `F.playJingle(kit.sfx, NOTES.map(([m, b]) => [m, b * 60 / bpm]))`
  (midi 0 = a rest). `F.JINGLES` holds only short stings (`bells` `twinkle` `open` `ho` `boom` `midnight` `off`), not the songs.
- Intro: PAD CHECK strip, then intro card (DIY line, then how to play, with keys `SPACE PLAY` and, where it applies, `↓ 2 PLAYERS`).
- Per level: level-intro card → play → `ctx.progress(i/n)` → level-done card with stars. Then `ctx.complete({ stars: min-or-avg })` once.
- Pure logic exported, plus `selfTest()` (content validity: Robo-Reindeer BFS + every listed solution, Midnight Launch chart gaps
  ≥ 400 ms overall and ≥ 780 ms in one tube, North Pole Post unique answers, Cocoa Count factor table and ★ orders, Tree Trim pattern
  units, Jingle Jam note counts: JINGLE = 51, marks at line ends).
- Every game: text ≥ 18 px, captions for sounds, `kit.reducedMotion` checked where drawing, no flashing > 3 Hz, windows × `timeScale`.
- Each game's BEND rows use `F.bendPanel` (↑↓ row, ←→ value, SPACE done, CLICK tap toggles; Robo: W). Gate with `bend.busy`.
- Full per-module list: `docs/STYLE.md` "Builder checklist".

---

## Changelog (review 1)
Full notes: `docs/REVIEW-1-design.md`.
- **§1.1 BEND:** CLICK's toy job in remix fires on release (< 600 ms); a 1 s hold opens the panel without firing it. The one
  documented exception to "act on first press". Toy input pauses while the panel is open. *(Superseded in review 2: CLICK taps toggle.)*
- **§1.2 Pad check:** front keys only; W A S D get their own short check when 2P is picked. SPACE: first press tests, second continues.
- **§1.4 / §1.5:** both 2P players must be earthed; teacher safety line (5 V USB). 2P stars = better of the two. New shared rules:
  timed judging (nearest unjudged target per lane; a stray press is a toy effect, never a miss; `slower` stretches windows and tempo)
  and flashing (no large-area flash, ≤ 3 Hz).
- **Jingle Jam:** L4 is now **Lead the Band** (untimed; the elf band follows the player's tempo). The old ±450 ms snowball lane
  duplicated Midnight Launch and contradicted "music without timing". L2 echo is from memory (the glow comes after 2 s or a wrong bell).
  L3 JINGLE marks wait 3 s and then auto-jingle. The L5 Duet harmony was rewritten to follow the real chords (C C C C | F C D7 G7 | C C C C | F C G7 C)
  and made turn-based, not "beat 1". Fixed the Deck comment ("C D C"). Added DECK/ODE chord tables. Duet and LOOP overdub are stretch goals.
- **Chimney Drop:** the ring sits at the predicted landing point, and the hit is decided at DROP. L1 house 4 is unfailable (it parks
  itself after 4 s). L4 eases to 40 % over wish chimneys (it was 70 %: 3 drops in 1.2 s was too tight). Partial counts go to loop-back.
  2P speed control stays with P1.
- **Tree Trim Showdown:** the "high-five closes the circuit" claim was physically wrong when both players are earthed. It is now a shared
  foil HIGH-FIVE star pad that both players slap. Removed the duplicated, broken L3 sentence. Wiggle is 2 cycles / 0.7 s (it was 6 Hz).
- **Midnight Launch:** L4 keeps only the 0.5-beat notes on a different tube from both neighbours (the old claim "different tubes
  only" was false: F·F, A·A and D·D were 455 ms apart in one tube). L2 is 22 shells. A stray press is a sparkler, not a fizzle. The BOOM
  finale can't block (single touch, or the crowd launches it after 8 s). Hint 3 no longer blinks. `chartOf` self-test thresholds added.
- **Robo-Reindeer:** every solution was verified by simulation and BFS (all correct and shortest). Fixed the 3c bug wording. ICY is
  marked stretch, and the ICY+WRAP endless-slide case is guarded.
- **North Pole Post:** "bow" became "go" in L1 (TTS ambiguity). Added `click` to `meta.controls`. Replaced the muddled BEND rows
  (WORD SET / SACKS / BELT) with rows that fit the Silly Sentence toy. Added a round payoff (the sleigh takes the sacks).
- **Cocoa Count:** L4 makes the player set the scoop size (before, L4 was L2 again). L5 had no repeated number for the "different scoop"
  rule; the orders are now 12, 12★, 20, 20★, 18, 15 with `notSize`.
- **§9:** the self-test list now covers the new checks.

## Changelog (review 2)
Full notes: `docs/REVIEW-2.md`. This round lines the doc up with the real `festive.js` API.
- **§1.1** now builds on `F.bendPanel`. CLICK **taps** toggle the panel, so the hold-CLICK idea is gone and remix has no toy job on CLICK.
  Robo-Reindeer toggles on W instead. Other new rules: gate with `bend.busy`, create the panel before your key handlers, create it
  `locked` until the pad check is done, and use `side: 'left'` where the action is on the right. Covers key swap, `store` and the RESET row pattern.
- **§1.2** uses the new `F.padCheck`.
- **Old CLICK jobs moved:**
  - Jingle LOOP → a panel row with count-in.
  - Tree SHAKE → a panel row.
  - Robo stamp → SPACE, plus a MODE row.
  - Cocoa DRINK → ↑.
  - Chimney: CLICK is BEND; the mouse drops with the DROP rail button.
- **API names fixed:**
  - `stringLights.setLit(i, on, color)`
  - `F.firework(S, { at, colors, rocket:false, gravity, life, speed, count })` for tube looks and the GRAVITY row. SHAPES became BURST (round bursts only).
  - `xmasTree({ bare: true })` + `ornamentAt` for Tree Trim, with 4 shared instanced ornament shapes.
  - The sleigh has no reindeer: build one with `F.toy` and share it with Bolt.
  - Robo trees: `ornaments: 0, star: false, pool: false`.
- **Draw budget:** Chimney Drop pools 3 × 5 houses with `smoke:false` (about 70 draws). Delivered houses light shared per-street strings.
- **§9:** `F.stageLook(key)` (the old `.dark` field never existed); songs play via `playJingle` with beats → seconds; points to the STYLE Builder checklist.
