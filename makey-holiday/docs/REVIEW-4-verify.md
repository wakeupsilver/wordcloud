# Review 4: checking the REVIEW-3 fixes

Reviewer: the playtest reviewer, 2026-12-07. I played each game by hand at 1280×720, and at 900×600 for jingle-jam, tree-trim-duel,
robo-reindeer, north-pole-post and cocoa-count. I did not run any bots this time. Screenshots are in `shots/review4/<game>-<width>/`
(`np2`, `ml` and `cd` were taken at 1280 only). I saw no console errors.

| Game | Item (REVIEW-3) | Fixed? | Note |
|---|---|---|---|
| all (kit) | Hint bubble covered the F/G strip | ✅ | It now sits below the strip (tt-1280/tt-hint, jj-1280/jj-hint, rr-900/rr-hint). |
| jingle-jam | M1 `CLICK JINGLE` pin clipped at the right edge | ✅ | The pin is inside the frame, under the hoop (jj-1280/jj-hint). |
| jingle-jam | M2 `→ G` / `SPACE E` pins overlapped the blue bell | ✅ | Every pin now sits under its own bell. At 900×600 the `CLICK JINGLE` pin touches the blue elf's hat, and `SONG 0%` touches the left edge (minor). |
| jingle-jam | S4 Bell Lab pin clutter | ✅ | The bell pins are hidden in remix (jj-1280/jj-remix). |
| tree-trim-duel | M1 Hint covered F/G | ✅ | Fixed by the kit change. |
| tree-trim-duel | S2 BEND should default to free decorating | ✅ | It opens as "YOUR GARLAND: DECORATE ANYTHING!" with Pip asleep, and free presses count 0 misses (tt-1280/tt-remix). |
| tree-trim-duel | S5 Toast covered the basket at 900×600 | ✅ | The toast now sits above the trees (tt-900/tt-ready). |
| robo-reindeer | M1 UNDO lost during GOING HOME | ✅ | UNDO during `returning` now removes the block: the program went from 4 blocks to 3 (rr-1280/rr-undo-home). |
| robo-reindeer | M2 ↑/↓ STEP pins covered at 900×600 | ✅ | All 4 pins are clear, and the `BOLT SAYS` bubble sits top-left (rr-900/rr-start, rr-undo-home). |
| north-pole-post | M1 L3 caption gave away the word | ✅ | The caption now reads "Listen… g _ ft". |
| north-pole-post | M2 `SPACE READ IT` overlapped the envelope | ✅ | It is now a footer button inside the envelope (np2/np-L2). |
| north-pole-post | M3 ↑ pin overlapped the back sack | ✅ | The pin now sits above the sack, but its top edge touches the frame's inner top (y≈122) (np2/np-L2). Lower it by about 10 px (minor). |
| north-pole-post | S4 "NOT YET!" shout hard to read | ⚠️ | It has the ink outline now, but in L1 it still sits behind the `→ -EE` pin over the tree, so it stays faint (north-pole-post-1280/np-L1-wrong). |
| north-pole-post | S6 READ KEY remap not shown on the rail | ✅ | The rail now reads `W READ IT`. |
| north-pole-post | S7 BEND sentence crowding the pins | ✅ | The pins are pushed out (north-pole-post-1280/np-silly). |
| cocoa-count | M1 Mug read as a brown grid | ✅ | It is now a tall glass mug with a handle, a cocoa surface and puffy marshmallows. The ten-frame is a light tray beside the mug (cocoa-count-1280/cc-L2-over). |
| cocoa-count | M2 Frame should scale to the order | ✅ | Order 6 uses a 10-frame with ★6, and L3 order 23 uses a 50 tray. |
| cocoa-count | M3 Order bubble clipped at 900×600 | ✅ | The bubble is inside the frame (cocoa-count-900/cc-L1-early). |
| cocoa-count | M4 Bubble covered the scoop pins / hint pin | ⚠️ | The bubble no longer covers anything, but in L3 the hint-3 pill "2 TENS, THEN 3 ONES" covers the top of the ten-frame tray and its 21/23 tags (cocoa-count-1280/cc-L3-hint). |
| cocoa-count | S6 SERVE early in L1 counted as wrong | ✅ | `wrong` stays 0, and the bubble says "I see 0. Hold SPACE for 3 more." |
| cocoa-count | New | ⚠️ | A second, small count pill sits under `IN THE MUG` (L2: "6" at the bottom edge). In remix it is half hidden behind the number line ("8" at the bottom center). Remove the duplicate (cocoa-count-1280/cc-L2-over, cc-remix). |
| midnight-launch | M1 Shells hard to see / no ring cue | ✅ | Shells are large discs in their tube's color, and the ring fills pink while a shell is inside it (ml/ml-inring). |
| midnight-launch | M2 `SPACE COUNT` pin covered the tubes | ✅ | The pin is on the tower under the big digit, and the tube labels are clear (ml/ml-count). |
| chimney-drop | M1 Target chimney hard to tell apart | ✅ | The `Zzz` tags are gone. Other streets are dimmed, and wish chimneys get a beacon plus a big stocking pin (cd/cd-L3b). |
| chimney-drop | M2 Drop ring invisible until gold | ✅ | The ring is now white with an ink edge (cd/cd-L3b). |
| chimney-drop | M3 `S S FRONT ST` 2P pin, clipped | ✅ | The pin shows one keycap (`W BACK ST`) and sits inside the frame. An incoming P2 stocking pin is cut at the right edge for a moment as it scrolls in (cd/cd-2p, minor). |

## Still blocking release

Nothing blocks release. Every REVIEW-3 MUST is fixed.

Polish to do if there is time:
1. **cocoa-count:** remove the duplicate count pill under `IN THE MUG`, and in remix the "8" pill hidden behind the number line.
2. **cocoa-count L3:** move the hint-3 pill above the tray or onto the mug's left side.
3. **north-pole-post L1:** place the "NOT YET!" shout above the envelope instead of behind the `→ -EE` pin.
4. **north-pole-post:** lower the ↑ sack pin about 10 px so it clears the frame top.
