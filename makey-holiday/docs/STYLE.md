# Makey Holiday: style sheet

Seven holiday games, one look. Every game is a **GameBender-bezel game** built on `play/kit/stage25d.js`,
dressed with `play/kit/festive.js`. Read `play/README.md` (the contract and the rules) first. This sheet covers
how the games look, sound and map keys. Reference build: `play/games/festive-sampler.js`
(screenshots: `shots/festive-sampler/hero-finale.png`, `remix-bend.png`).

---

## 1. What already works (analysis)

Looked at: `tally-board`, `word-press` (the best stage25d games), `bridge-the-gap`, `_demo` (2D canvas), the
`ref/other` single-file apps, and the official-app research in `docs/RESEARCH.md`.

**Why the stage25d games are the strongest**
- **A toy in a console.** A thick, rounded, candy-colored bezel (`frame` + a darker `frameDark` drop edge) around a
  small 3D diorama reads as "a toy I can hold". It also hides the 16:9 maths and gives every game the same frame.
- **The key is the button.** The rail on the left holds big candy buttons, each a keycap glyph plus ONE word
  (`→ 1s`, `SPACE LIGHTS`). They light up when the real pad is touched, so a kid sees the foil pad and the screen agree.
- **Labels sit on the thing.** Tally-board puts `[SPACE] THOUSANDS` right under the pad it means; word-press pins
  `[←] PREFIX` under its drawer. No legend to read: look at the object, see its key.
- **Chunky, flat, bright.** Toon materials with a three-step ramp, rounded boxes, hard ink outlines on everything DOM
  (`#1f1a2e`, 3–6 px), hard offset shadows (`3px 3px 0 ink`), no gradients on UI. Light from the top-left.
- **Four fonts, four jobs.** Bungee shouts (titles, keycaps, shouts), Fjalla One labels (rail, pills), Silkscreen
  counters (HUD), Lexend sentences (cards, bubbles). Never mixed inside one element.
- **Every press answers.** A hop, squash, burst, shout or a gentle `notYet` boing. Nothing is ever just "wrong":
  the model reacts (tally-board's bins, word-press's printed word).
- **Cards are calm.** White card, ink border, tilted red kicker ribbon, one big primary key button that breathes.
  Cards ignore keys for 600 ms so mashing a pad never skips a card.
- **Characters with moods.** Cast sprites (Tally, Quill, Static…) billboard in 3D and change mood; speech bubbles
  carry the voice. Tally already wears a Santa hat.
- **Cheap but rich.** Repeated things are instanced (trees, hills, clouds, particles). ~40–60 draw calls.

**What the 2D / single-file games teach** (`_demo`, `frac-a-mole`, `brick-hop`, `bonkworks`)
- They are clear but flatter; the bezel games feel more like a product. Keep their habits: big targets, one job per
  key, an always-visible key legend, instant sound.

**From the official Makey Makey apps** (`docs/RESEARCH.md`)
- Pads laid out like the board (`W ↑ A / ← SPACE → / S ↓ D`), one key = one job **stated on screen**, test-your-controls
  moments, instant feedback, 2 players = front vs back of the board.
- **Remixing is a feature**: a slide-out panel of live variables and a Makey-only key picker → our BEND panel (§7).
- GameBender accents: red `#FF2A36`, orange `#FF7420`, pink `#F84BF7`, blue `#0F6DEB`, green `#00AE3C`,
  purple `#9F44FB` on dark `#222338`. Ours are the brand twins; pink `#f84bf7` is borrowed as the BEND color.

---

## 2. The "Holiday Arcade" look

Same engine, same bezel, same fonts. Holiday comes from **the bezel color, a snow cap, a winter diorama, warm glows
and bell sounds**, never from a new UI kit.

### 2.1 Bezel per game (`F.FRAMES`, pass with `F.stageLook(key)`)

| key | game | frame | frameDark | sky (top → mid → bottom) | ground | look |
|---|---|---|---|---|---|---|
| `xmas1` | Christmas 1 · Candy Red | `#e8112d` | `#7d0718` | `#2b2f86` `#7b6fe0` `#ffc2d6` | `#f2f7ff` | dusk |
| `xmas2` | Christmas 2 · Pine Green | `#1f9e5a` | `#0b4a2a` | `#0b1240` `#24418f` `#7fa6f0` | `#e2ebfd` | night |
| `xmas3` | Christmas 3 · Frost Blue | `#2fa8e8` | `#0b4f7d` | `#56c2ff` `#c8eeff` `#fff2f7` | `#f5f9ff` | day |
| `newyear` | New Year · Midnight Gold | `#f5b400` | `#7a4d00` | `#05081f` `#18206a` `#5a3aa8` | `#c3cdf0` | night |
| `coding` | Coding · Byte Orange | `#ff8a1e` | `#9a4508` | `#3a2a8f` `#8a72e8` `#ffd2bf` | `#eef4ff` | dusk |
| `english` | English · Story Purple | `#7a2ee8` | `#3d0a8a` | `#1c0c55` `#5b2fb8` `#ff9fcb` | `#ebe7ff` | dusk |
| `math` | Math · Aqua Count | `#0090b8` | `#004761` | `#38b6e8` `#bfeaff` `#fff0dc` | `#f2fbff` | day |

- The 7 bezels are 7 different hues so the menu reads at a glance. Math keeps the math-pathway aqua, English the
  ELA purple (word-press's bezel). Coding takes Makey orange: aqua and purple are taken, and orange is GameBender's
  "build / clones" color. (If coding must be purple, use `#9a47ff` / `#4a1499`, and keep English on `#7a2ee8`.)
- New Year is the one **gold** bezel on a midnight sky: the gold frame is the party, the navy is the night.
- Each FRAMES entry also has `look` (lighting + whether there are stars/moon) and `hills` (far snow hill tints).
- `F.dressBezel(S, { kicker })` adds the **snow cap** along the bezel top and recolors the card kicker ribbon. Use it
  in all seven. Kicker: holly `#1f9e5a` on red/blue/gold bezels, berry `#e8112d` on green/purple/orange ones.
- The host's red title bar stays red (brand). Do not restyle `.mmk-hud`.

### 2.2 Holiday accents (`F.HOLIDAY`), next to the brand tokens

| name | hex | use | brand twin |
|---|---|---|---|
| berry | `#e8112d` | Santa, ribbons, candy stripes | `--mm-red` |
| holly / pine / pineLight / pineDeep | `#1f9e5a` `#17784a` `#2fbf6e` `#0b4a2a` | trees, wreaths | (new) |
| snow / snowShade | `#f5f9ff` `#d6e3fa` | snow is a touch blue, so white cards still pop | |
| frost / ice | `#9fe0ff` `#4cc3f0` | icicles, ice, cold | near `--mm-cyan` |
| gold / goldDeep | `#ffcf33` `#e0a800` | stars, bells, coins, "lit" | `--mm-yellow` |
| cocoa / ginger / cream | `#8a4b2a` `#c97a3d` `#fff4dc` | trunks, gingerbread, cocoa | |
| candy / mint | `#ff5fa2` `#8ef0d0` | sweets, highlights | `--mm-pink` |
| ember / window | `#ff8a1e` `#ffd66b` | fire, lit windows | `--mm-orange` |
| midnight / plum | `#0b1240` `#5b0ecc` | night sky, New Year | `--path-ela` |
| bend | `#f84bf7` | the BEND (remix) panel only | GameBender pink |

Mixes: `F.BULBS` (light strings), `F.ORNAMENTS`, `F.SNOW_BURST`, `F.GOLD_BURST`, `F.XMAS_BURST` (for `S.burst` colors).
UI chrome stays brand: ink `#1f1a2e`, white cards, `--mm-lime #8ec640` for the primary/"go" button,
`--mm-yellow #ffcf33` for selection. Never put red text on green (or the reverse): put words on white or ink.

### 2.3 The winter diorama
- Start with `F.winterBackdrop(S, { frame: key })`: snow disc + drifts, far hills, low mountains with snow caps, a
  pine forest with snowy tiers, and for night/dusk a moon and slowly shimmering stars placed in the visible sky.
  It also tints the stage lights (`F.moodLight`) so glows pop at night. Add `F.snowfall(S)`.
- Camera: `F.CAMERA.winter` (tilt 9°, shows a sky band for moon/stars/fireworks) when the sky matters;
  `F.CAMERA.close` (tilt 20°) when the floor matters (a grid, bins, a path). Play area: x −14…14, z −6…6.
- Layers, back to front: sky → mountains (z ≈ −100) → hills (−50) → forest (−10…−30) → big set pieces
  (tree, cottage, sleigh at z −3…−7) → play area (z 0…6) → nothing in front of the player sprite.
- One hero prop per game (a tree, a clock tower, a sleigh), centered or at a third. Props never hide the player.
- Night is cozy, not dark: ground stays light (`#e2ebfd`), and warm light (windows, tree pool, bulbs) is the color.
- Fireworks only on night/dusk skies (additive glow washes out on a day sky).

### 2.4 Typography (the kit's classes; do not invent new fonts)
| what | font | size (logical px) | where |
|---|---|---|---|
| card title, shouts, keycaps, value pills | Bungee | title 40, shout 40–58, key 16 | `S.card`, `S.shout`, `.s25-key` |
| labels, rail words, pills | Fjalla One | 17–28 | rail `label`, `.s25-pill`, `.s25-pill--big` |
| counters | Silkscreen | label 17, value 22 | `hud:` entries |
| sentences | Lexend 500–700 | 20–24 (never < 18) | card `lines`, `.s25-bubble`, captions |

Text ≥ 18 px everywhere. Words are DOM (pins, cards), never painted into a canvas texture. ALL CAPS for labels,
keys and shouts; sentence case for sentences. Max ~8 words per card line, 2–3 lines per card.

### 2.5 Labels: rail, HUD, keycaps, cards
- **Rail button** = keycap glyph (automatic) + ONE verb or noun, ≤ 7 letters: `WALK`, `LIGHTS`, `OPEN`, `RING`,
  `PLACE`, `NEXT`. Same color for keys that share a job (all four WALK arrows pink). Order on the rail = board
  order: arrows, then SPACE, then CLICK, then W A S D.
- **HUD** = 1–3 Silkscreen counters: what you are collecting / how far (`GIFTS 1/3`, `LIGHTS ON`, `TIME 12`).
  `null` hides one. `S.hud.flash(id)` on each change.
- **Transport** = always `F HINT` and `G MENU` (plus an extra like `↓ TAKE BACK` only if the game has one).
- **Cards**: `kicker` = the game or the level (`LEVEL 2 OF 3`, `FESTIVE SAMPLER`), `title` = 2–3 words,
  `lines` say what to do with the key names in them ("Walk with the arrows and open 3 gifts."), one primary key
  (`SPACE PLAY` / `SPACE NEXT` / `SPACE DONE`). The end card shows stars `[n, 3]`.

### 2.6 Showing what each key does, on the stage
- Pin a keycap next to the object it acts on: `F.keyPin(S, 'space', 'LIGHTS', () => tree.top)` →
  `[SPACE] LIGHTS` above the tree. For a moving player: `[←][↑][↓][→] WALK` pinned under the sprite.
- One pin per key, on the object, not in a corner legend. Update its word when the action flips
  (`LIGHTS` → `LIGHTS OFF`). Hide pins the player no longer needs (after level 1) but keep the rail.
- Numbered targets get an ink pill (`s25-pill s25-pill--ink`) with the number; remove it when done.
- A key that matters right now glows on the rail: `S.rail.glow('space', true)`; a wrong key in a guided step:
  `S.notYet(key, { right: 'space' })`.

### 2.7 Juice (every press answers within 100 ms)
| moment | visual | sound |
|---|---|---|
| move / select | sprite `hop` or `squash`, rail lights by itself | `sfx.note(67+, 0.08)` (rising with position) |
| success | `S.burst(pos, { colors: F.GOLD_BURST })` + `S.shout('LIT!')` | `F.playJingle(sfx, 'twinkle' \| 'open')` |
| big success | 3–5 `F.firework` over ~2 s + `S.bump(2)` | `F.playJingle(sfx, 'bells')`, `'boom'` per bloom |
| snow/ice | `S.burst(pos, { colors: F.SNOW_BURST, up: 4 })` | `sfx.noise(0.15, { filter: 3000 })` |
| not yet | `S.notYet(key, …)` (boing, wobble, right key glows) | built in (`sfx.miss`, never a buzzer) |
| lights off | dim, no burst | `F.playJingle(sfx, 'off')` |
| New Year midnight | gold fireworks + `S.shout('HAPPY NEW YEAR!')` | `F.playJingle(sfx, 'midnight')` |

Shout words are short and positive: `LIT!`, `JINGLE!`, `A SLED!`, `HO HO HO!`, `3… 2… 1…`. Every sound that matters
also has a visual (shout, pin, glow) or a `kit.hud.caption`.

### 2.8 Motion and accessibility
- Read `S.reducedMotion` where you animate (it is live). festive.js already does: fewer, slower flakes; no rocket
  trails (a soft bloom instead); steady lights (no twinkle, no chase); slower smoke; gentle gift lid.
- **No flashing over 3 Hz.** Light chase is capped at 1.5 steps/s (each bulb ≤ 0.5 Hz). Twinkles are slow swells
  (≤ 0.35 Hz). Fireworks: at most 2 launches/s; a finale is 4–6 over ~2 s. Never strobe the whole screen.
- Nothing required faster than ~400 ms. Level 1 cannot be failed. Holds are declared (`hold: true`).
- Color is never the only cue: lit vs unlit also changes a word (`LIGHTS ON`), a counter, or a shape.
- One-switch scanning works because the rail is the input surface: keep every action on the rail.

### 2.9 Do / don't
| do | don't |
|---|---|
| one stage25d bezel per game, a FRAMES color, `dressBezel` | a new canvas UI, custom frame, image files |
| keycap + word pinned on the object | a legend paragraph in a corner |
| ≤ 6 inputs, front pads first | F or G for gameplay; W A S D required for a solo player |
| warm glows at night, light snowy ground | a pitch-black scene; red text on green |
| one hero prop, play area clear | props in front of the player or the pins |
| instanced / merged props (festive.js) | dozens of separate small meshes (draw calls) |
| slow shimmer, single blooms | blinking > 3 Hz, screen-wide flashes |
| Santa hats, gifts, snow, lights, stars, cocoa | religious imagery, scary Krampus, real brand logos |
| "Not yet, try ↑!" with the model reacting | "WRONG", buzzers, lives lost in level 1 |

---

## 3. Key mapping for Makey Makey

- **Front of the board is the game**: `↑ ↓ ← →`, `SPACE`, `CLICK`. A solo game must be fully winnable on these.
  Plan for **≤ 6 inputs**; 3–4 is better for the youngest. Fewer pads = fewer clips to wire.
- **Back header pins `W A S D`** (the jumper-wire side): use for a 2nd player (front = P1, back = P2, like the
  official Soccer and Match the Beat), or for optional extras (a bonus bell, a remix toggle). Never required solo.
- **F = HINT, G = MENU** in every game, shown on the transport strip. Never gameplay.
- **CLICK** is the earth-and-tap pad; handy as "do it" or, in remix mode, to open BEND.
- **One key, one job, stated on screen**, the same job all game long. If a key changes meaning by phase, its rail
  word and pin change with it.
- **Map space like the board.** ← is on the left of the stage, → on the right, ↑ is "back / up", ↓ is "front /
  down". Grid choices sit in board layout when there are many (`W ↑ A / ← SPACE → / S ↓ D`, the official Sampler).
- **Banana-friendly words** on cards: "Touch the → pad (your banana!) to walk right." Use `F.KEY_WORD`
  (`← LEFT`, `→ RIGHT`, `↑ UP`, `↓ DOWN`, `SPACE`, `CLICK`) in sentences; glyph-only keycaps on pins and the rail.
- Act on the first press (the kit drops auto-repeat). Taps, not holds, unless the game is about holding.
- Plan a "test your controls" beat in level 1: every pad you use does something harmless and visible.

---

## 4. Using festive.js

```js
import { createStage25d } from '../kit/stage25d.js';
import * as F from '../kit/festive.js';

const S = createStage25d(root, kit, {
  ...F.stageLook('xmas1'),                     // frame, frameDark, sky, ground
  label: 'A snowy town square with a big tree',
  rail: [{ key: 'left', label: 'WALK', color: '#ff5fa2' }, { key: 'right', label: 'WALK', color: '#ff5fa2' },
         { key: 'space', label: 'LIGHTS', color: '#e0a800' }],
  transport: [{ key: 'f', label: 'HINT' }, { key: 'g', label: 'MENU' }],
  hud: [{ id: 'gifts', label: 'GIFTS', value: '0/3' }],
  camera: F.CAMERA.winter,
});
F.dressBezel(S, { kicker: F.HOLIDAY.holly });   // snow cap + kicker color
F.winterBackdrop(S, { frame: 'xmas1' });         // ground, hills, mountains, forest, moon + stars, mood light
const snow = F.snowfall(S, { count: 160 });      // snow.setAmount(0..1)
```

Props. Each returns `{ obj, … }` (obj is a THREE.Group you can move, rotate, tween) and animates itself:

```js
const tree  = F.xmasTree(S, { at: [0, 0, -4], h: 8, ornaments: 14, lit: false });
tree.setLit(3, true); tree.setAllLit(true); tree.litCount(); tree.ornamentAt(3); tree.top;   // Vector3s for pins/bursts
const gift  = F.gift(S, { at: [-6, 0, 1], size: 1.3, color: F.HOLIDAY.ice });  gift.open(); gift.close(); gift.top;
F.giftPile(S, { at: [6, 0, -6], n: 5 });                  // any number, 2 draws
const man   = F.snowman(S, { at: [-12, 0, 2], h: 3.4 });   man.wiggle();
F.candyCane(S, { at: [14, 0, 5], h: 3.2, ry: Math.PI });
const star  = F.star(S, { at: [0, 9, -4], size: 1 });      star.setLit(false);
const house = F.houseWithChimney(S, { at: [-11, 0, -6], ry: 0.3 });   house.setLit(true); house.chimneyTop;
const sl    = F.sleigh(S, { at: [10, 0, -4], ry: -0.5 });   // sl.obj is a group: tween it across the sky
const bulbs = F.stringLights(S, { points: [[-9, 4, -4], [-5, 5, -2], [-2, 4.5, -3.6]], sag: 1.6 });
bulbs.setLit(2, false); bulbs.setAll(true); bulbs.bulbAt(2);
S.onFrame((dt, t) => bulbs.chase(t));                     // optional gentle chase (off under less motion)
await F.firework(S, { at: [0, 14, -18], colors: F.GOLD_BURST });  F.playJingle(kit.sfx, 'boom');
```

Labels and sound:

```js
const pin = F.keyPin(S, 'space', 'LIGHTS', () => tree.top);   pin.set('<span class="s25-key">SPACE</span> OFF');
F.playJingle(kit.sfx, 'bells');      // 'bells' 'twinkle' 'open' 'ho' 'boom' 'midnight' 'off', or [[midi, sec], …]
```

Build your own props the same way: `F.toy(S, parts)` merges parts into ONE vertex-colored toon mesh
(`parts = [{ g: new S.THREE.BoxGeometry(1,1,1), at:[x,y,z], rot:[x,y,z], s, color }]`; the geometries are
consumed). `F.glowPoints(S, n, { size })` gives n soft glows in one draw (`set(i, x,y,z, color, k)`, `dim(i,k)`,
`count`, `commit`). Pass `{ auto: false }` to a prop to drive its `update(dt, t)` yourself.

Budget: the sampler (everything at once + snow + fireworks) is ~50 draw calls (`S.stats()`); keep games ≤ 100.
Cleanup is automatic: festive.js wraps `S.destroy()` to also free its textures and frame hooks.

---

## 5. The BEND panel (remix mode)

Remix is a feature: in `ctx.mode === 'remix'`, kids bend the game with live variables, the GameBender way.

**Look**: a white card that slides in from the right inside the stage (ink 5 px border, 22 px radius, hard 7 px
shadow), a tilted pink `BEND IT!` kicker (`#f84bf7`, Bungee 20). One row per variable:
`LABEL (Fjalla 22) · [←] VALUE PILL [→]` with the value pill in Bungee on ink, the selected row in yellow `#ffcf33`
with ink outline and the ← → keycaps showing. Footer: `[↑][↓] PICK · [←][→] CHANGE · [SPACE] DONE`.
3–6 rows, ≤ 12-letter labels. Values: words (`LOTS`), numbers, `ON/OFF`, or keycaps for a key picker. Changes
apply live (the stage keeps running behind the panel) with a small tick sound; arrays wrap, ranges stop.

**Keys**: ↑↓ pick a row, ←→ change it, SPACE (or `closeKey`) closes, `toggleKey` (CLICK is the convention)
opens/closes. Open it from a rail button labeled `BEND` (color `#f84bf7`) so one-switch players can reach it.

```js
const bend = F.bendPanel(S, kit, [
  { id: 'snow',  label: 'SNOW',        values: ['none', 'light', 'lots'], value: 'lots', onChange: (v) => snow.setAmount({ none: 0, light: 0.35, lots: 1 }[v]) },
  { id: 'chase', label: 'LIGHT CHASE', values: [false, true], value: false },
  { id: 'speed', label: 'WALK SPEED',  values: { min: 1, max: 3, step: 1 }, value: 2 },
  { id: 'jump',  label: 'JUMP KEY',    type: 'key', value: 'space' },       // Makey keys only, no F/G
], { toggleKey: 'click', closeKey: 'space' });
// in every gameplay key handler, first:
if (bend.isOpen) return;
bend.get('speed'); bend.set('chase', true); bend.open(); bend.close();
```

A key-picker row (`type: 'key'`) is how kids swap controls: read `bend.get('jump')` inside one `kit.keys.on(F.MAKEY_KEYS, …)`
handler instead of binding a fixed key. Keep play mode simple: BEND only in remix.

---

## 6. Checklist per game
- [ ] `F.stageLook(<key>)` + `F.dressBezel` + `F.winterBackdrop` (or your own diorama in the same palette)
- [ ] rail words ≤ 7 letters, transport `F HINT`, `G MENU`; HUD 1–3 counters
- [ ] every key's job pinned on its object in level 1; level 1 unfailable; ≤ 6 inputs, front pads only for solo
- [ ] each press: motion + sound within 100 ms; success = burst + jingle; finale = fireworks (night) or burst (day)
- [ ] text ≥ 18 px, DOM only; nothing flashes > 3 Hz; `S.reducedMotion` respected; `S.stats().calls` ≤ 100
- [ ] remix: BEND panel via CLICK + `BEND` rail button
- [ ] `node tools/test-game.cjs <id>` passes and the shots look cozy
