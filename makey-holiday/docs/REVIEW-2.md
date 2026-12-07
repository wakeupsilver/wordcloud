# Review 2: STYLE.md, festive.js, and GAME-DESIGN.md against the real API

Reviewer, cycle 2. I read all of `docs/STYLE.md`, `play/kit/festive.js` (1,042 → ~1,150 lines) and `play/games/festive-sampler.js`,
and looked at `shots/festive-sampler/*.png`. I ran `node tools/test-game.cjs festive-sampler` in play and `--mode remix`, plus two
throwaway Playwright probes: the BEND panel driven by real keys, and swap / store / reset on a fake stage. Both probes are deleted.
**The sampler test passes in both modes after every change.**

**Overall:** the style work is strong.
- The bezel + snow cap + winter diorama reads as one product, and it's clearly the GameBender house style (hero-finale.png is lovely).
- The palette is disciplined, and there are seven distinct bezels. Byte Orange for coding is accepted.
- The prop code is careful: merged vertex-colored meshes, instancing, glows as a single Points draw, live `reducedMotion` everywhere, flashing caps documented.
- I found one real bug, in the BEND panel. The rest of the work was API gaps that the seven games would have hit, plus doc mismatches.

---

## 1. festive.js: code review

### Bug (fixed)
**B1. SPACE = DONE on the BEND panel also fired the game's SPACE job.** Reproduced in the sampler: open BEND, press SPACE, the panel
closes *and the lights toggle*. Cause: kit key handlers run in registration order. The panel's close handler runs first, sets
`isOpen = false`, and then the game's `if (bend.isOpen) return` lets the press through. The same thing happens to CLICK on open when
the game's handler comes first.
→ New `bend.busy` getter: true while open **or** within 60 ms of a press the panel consumed (open/close). The documented rule is now
"create the panel before your handlers, gate with `bend.busy`". I switched the sampler to `busy`, and the probe now shows `litAfterClose: false`.

### Robustness (fixed, small and safe)
- **Cards vs panel.** `open()` now refuses while `S.cardOpen`, and a frame hook closes the panel if a card appears while it is open.
  Before, a level-end card could sit under an open panel.
- **Key rows** offered `click` even when CLICK is the toggle key (picking it would make a job that can't fire). They now exclude the toggleKey.
- `guard()` with zero rows did `% 0` → NaN selection. Now guarded.
- `xmasTree.ornamentAt()` with `ornaments: 0` crashed (`copy(undefined)`). Now it falls back to the trunk.
- The `stringLights.chase` doc mentioned a `force` option that doesn't exist. Doc fixed.

### API gaps the games need (added)
| addition | who needs it |
|---|---|
| `bendPanel` opts `store` (persist via `ctx.store`, restored silently), `swapKeys` (default on), `side: 'left'`, `locked` + `bend.locked`; methods `values()`, `reset()` | every BEND spec (GAME-DESIGN §1.1 promised persistence, RESET and key swap; none existed) |
| `F.padCheck(S, kit, { keys, sound, skip, idleS, nudgeS })` → `{ tested, all }`, board-layout strip, nudge caption at 8 s, auto-continue at 15 s, SPACE twice | all 7 intros (§1.2). Wired into the sampler; its bot presses each pad. See `shots/festive-sampler-remix/00-intro.png` |
| `stringLights.setLit(i, on, color)` | Jingle Jam (bulb in the bell's color), Chimney BEND |
| `firework({ gravity, life, … })` + documented `rocket: false` | Midnight Launch tube looks and the GRAVITY row |
| `xmasTree({ bare: true })` (hook spots, no balls) | Tree Trim (4 ornament shapes on 8 hooks) |

### Checked and fine
- **Leaks:** `S.destroy` traverses the scene and disposes every geometry/material. festive registers its canvas textures and wraps
  `destroy` to drop frame hooks + panel/pad-check key handlers first. `mergeParts` disposes its inputs. One caveat is now documented in STYLE: a mesh the game
  *removes* from the scene is not disposed, so hide it instead.
- **reducedMotion** is read live in every animator: snow 35 %, no rocket, star spin off, no twinkle/chase, slower smoke, no snowman
  wiggle. The panel has `transition: none` under reduced motion. The new pad nudge pulse is 0.7 Hz and off under reduced motion.
- **Flash rates:** stars ≤ 0.2 Hz, tree swell 0.33 Hz, chase 1.5 steps/s. Fireworks fade smoothly.
- **F/G:** never in `MAKEY_KEYS`, so never offered. The panel never listens to F/G.
- **sfx calls** match `shared/sfx.js` (`note(m, s, type, gain, delay)`, `sweep`, `tick`, `blip`).

### Not changed (nice-to-have)
- `winterBackdrop` places the moon and stars by unprojecting the camera *at creation*. A later aspect change could push stars below the
  hills. Re-place on resize if a game changes camera.
- Fireworks use `Math.random`, so screenshots aren't bit-stable. Use `mulberry` if visual diffing is ever added.
- Panel rows have no GameBender glitch colors. That's fine; GAME-DESIGN now says the colors are only a naming hint.

---

## 2. STYLE.md: clarity for builders

Clear and well organized. The FRAMES table matches the code exactly, and the typography, label and juice tables are directly usable.
Fixes applied:
- §1 pointed to "BEND panel (§7)", but it's §5. Fixed.
- §5 described CLICK as a toggle while GAME-DESIGN (review 1) said *hold* CLICK 1 s. I picked the implemented **tap toggle** (simpler,
  acts on press, no latch edge cases) and rewrote GAME-DESIGN to match (see §3). §5 now documents:
  - `busy` gating and the create-first order
  - `locked` during the pad check
  - card behaviour
  - swap, store, reset and side
  - a RESET row pattern
- §4: added the new prop options, a **draw-calls-per-prop table**, the "don't remove meshes" note and the pad-check call.
- §2.5: the rail label limit is ≤ 7 letters, but GAME-DESIGN needs `DESCRIBE` (8). Allowed 8 when unavoidable.
- **§7 Builder checklist** (new, 15 items): meta, holds, stage, intro/pad check, input gating, BEND, progress/complete-once, hooks +
  bot, captions, live reducedMotion, DOM text, game-time timers / no localStorage, destroy, selfTest, both test modes.

---

## 3. GAME-DESIGN.md against the real API (second pass)

### MUST (applied)
1. **§1.1 BEND** described a different panel: a dark slab, a `bend.js` / `createBend` helper that doesn't exist, hold CLICK 1 s, a
   rail that relabels to ROW↑/LESS/MORE, and glitch-colored rows. It's now rewritten to use `F.bendPanel`:
   - it maps the doc's slider/option/bool/key to festive rows
   - tap CLICK toggles, and there's a BEND rail button
   - gating with `busy`
   - `locked` during the pad check
   - `side: 'left'` for right-side action
   - swap, persist and RESET
2. **CLICK toy jobs in remix moved**, since CLICK is the toggle now:
   - Jingle LOOP → a panel row (REC 2/4 BARS, then a count-in on DONE)
   - Tree SHAKE → an action row
   - Cocoa DRINK → ↑
   - Chimney: the mouse drops via the DROP rail button
   - Robo keeps CLICK = UNDO and toggles BEND on **W**. This is the one exception; the panel auto-opens and stamping moves to SPACE.
3. **§9 stage snippet** used `FRAMES[key].dark`, which doesn't exist, so the bezel edge would have been undefined. It's now `...F.stageLook(key)`, plus
   `dressBezel` / `winterBackdrop` and the list of FRAMES keys.
4. **Chimney Drop draw budget.** The pool of 3 × 8 houses × 4 draws is 96 draws before anything else. It's now 3 × 5 with `smoke: false`
   (≈ 70 total). The BEND "each house lights its own stringLights" (+3 draws per house) became one shared string per street.
5. **Tree Trim** relied on `xmasTree.setOrnament(i, type, on)`, which doesn't exist (ornaments are colored balls only). It now uses
   `bare: true` + `ornamentAt(i)` and 4 instanced shape meshes shared by both trees (4 draws).

### SHOULD (applied)
- Midnight `firework(color, pos)` → the real signature. Tube looks (peony / willow / crackle / ring) are expressed with the
  `count/speed/life/gravity` params, and bursts use `rocket: false` (the game draws its own shell). The SHAPES row (hearts/stars/smileys,
  which festive can't make) became BURST: CLASSIC / WILLOW / CRACKLE / GIANT. GRAVITY maps to `gravity: 0.6 / 3.2 / 8`.
- Jingle Jam `setLit(i, color)` → `bulbs.setLit(i, true, color)`.
- `F.sleigh` has **no reindeer**. The doc now says to build one with `F.toy` and share it with Robo-Reindeer's Bolt.
- Robo obstacle trees were "xmasTree scale 0.35", which costs 6 draws each. Now `{ ornaments: 0, star: false, pool: false }` = 1 draw, ≤ 12.
- Melodies: `F.JINGLES` holds stings only. §9 now shows how to play the doc's `[midi, beats]` songs with `playJingle(…, beats→seconds)`.
- The Chimney DROP KEY picker offered "any key", which collides with the steering arrows. It's now restricted to SPACE/W/A/S/D.
- §1.2 points to `F.padCheck`, including the bot behaviour.

### Consistency checked, no change needed
- FRAMES keys in the pack table (`xmas1 xmas2 xmas3 newyear coding english math`) = the code. The bezel colors = the STYLE table.
- Props named in the scenes exist with those names: `winterBackdrop`, `snowfall`, `stringLights` (`setLit/setAll/chase`), `xmasTree`,
  `houseWithChimney` (`chimneyTop`, `setLit`), `gift`, `star`, `snowman`, `candyCane`. `mat2d`, `instanced` and `sprite` are stage25d.
- Holiday palette usage (berry/holly/gold/ice …) matches `F.HOLIDAY`. No red-on-green text was specified anywhere.
- Every BEND table is now buildable with `bendPanel` as implemented. The rows are arrays, ranges or key pickers, and the action rows
  (SHAKE, RESET, LOOP REC, MODE) use the "option that fires on change" pattern.

---

## 4. For cycle 3 (the builders)
- Build order: copy the sampler's skeleton (pad check → card → phase gating → `bend.busy`) and keep the Builder checklist open.
- First thing to verify in each game: `S.stats().calls` at the busiest moment. The likely risks are Chimney Drop and Tree Trim in 2P.
- Jingle Jam BEND shows 10 rail buttons (9 bells + BEND). Check that the rail fits at 1280×720. If it doesn't, drop the rail words to the note letter only.
- The hub page (`play/holiday.html`) has no owner yet. It needs the per-game DIY line and keycaps from each module's `meta`.
