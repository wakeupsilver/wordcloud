# Review 3: playtest of the seven holiday games

Reviewer: the playtest reviewer, 2026-12-07. I played each game by hand with Playwright (chromium + swiftshader, 1280×720), following
only the cues on screen. For each game I went through the pad check, the intro card and level 1, made mistakes on purpose,
pressed F (hint) and G (menu), tried BEND (remix) and changed its rows, and checked a 900×600 viewport. I also ran
`?motion=reduced&latch=1` once per game and ran the bot test.

**Screenshots** are in `shots/review3/<game>/` (jj = jingle-jam, tt = tree-trim-duel, rr = robo-reindeer, np = north-pole-post,
cc = cocoa-count, ml = midnight-launch, cd = chimney-drop). Files named `s*.png` are the 900×600 runs.

**Bot tests:** `node tools/test-game.cjs <id>` passes for all 7 games, and `--mode remix` passes for midnight-launch and chimney-drop.
No page errors or console errors came up in any manual run, including the reduced-motion and latch runs.

**One issue is in the kit, not in the games (it affects all 7).** The hint bubble (`HINT n OF 3`, top right) is drawn on top of the
`F HINT` / `G MENU` keycap strip, so while a hint is showing, the player can't see which key is the hint key. The fix belongs in
`stage25d.js`: move the bubble below the transport strip, about 56 px lower, or to its left. Two more kit-wide notes: the `S.notYet`
"NOT YET!" shout is a pale, see-through pink that is hard to read on light or busy backgrounds (np/05, rr/05, ml/07), and it should
get an ink outline or a solid fill. Each section below repeats these as one line so it can be forwarded on its own.

**MUST** = fix before kids play it. **SHOULD** = clearly better, do it if there is time.

---

## 1. Jingle Jam (`jingle-jam`)

**Verdict: ship after the MUST fixes. It is the most musical game in the pack.** The bells swing, the elves sing, a wrong bell still
rings, and "That was G. Find the glowing bell!" is exactly the right tone. Echo, follow-the-glow and JINGLE marks all work. In the
Bell Lab, the REC 2 BARS loop (count-in, then record, then play) works, and SPACE = DONE does not also ring the E bell. The weak spot
is layout: pins collide with bells and with each other, and at 900×600 it gets worse.

MUST
1. **The `CLICK JINGLE` pin is clipped off the right edge** of the stage (only "JINGLE" shows, cut at x≈1245). Pin it to the left of
   the shaker hoop, or under it, inside the frame. *(jj/23-wrong-L1-song.png, jj/21-L1-allbells.png)*
2. **The `→ G` pin overlaps the top-left of the blue bell, and the `SPACE E` pin sits against its left side.** At 900×600, `SPACE E`
   covers half the blue bell, and `CLICK JINGLE` covers the `→ G` pin completely. Put every bell's pin straight **under** its bell, on
   the beam, like the `↓ D` pin. That way no pin has to sit between two bells. *(jj/23-wrong-L1-song.png, jj/s4-hint.png)*

SHOULD
3. **The scene is cluttered.** It has 5 bells, 5 elves, 2 houses, a snow globe, a candy-cane hoop, a ribbon and string lights. Drop the
   two houses behind the stand, or push them far back and darken them, so the bell stand is the one hero prop. Also make the ribbon
   at the top less tall, because it covers the string lights and the top of the F-bell frame. *(jj/23-wrong-L1-song.png)*
4. **Bell Lab (remix) has 10 rail buttons in two columns plus 9 bell pins**, and the `CLICK BEND` pin sits on top of the right
   post and the `→ G` pin. Hide the bell pins in the Bell Lab, since the rail already maps them, or keep only the keycap glyph with no
   note pill. *(jj/48-loop-rec.png)*
5. Kit issue: the hint bubble covers the F/G strip (see the top of this doc). *(jj/s4-hint.png)*

---

## 2. Tree Trim Showdown (`tree-trim-duel`)

**Verdict: ship after the MUST fix. It is fun and clear.** The HI-FIVE star works as a ritual, the ornament shapes and colors are
distinct, the wrong-ornament wiggle plus "TRY RED!" reads well, and the hint ladder (walk the garland, then "THIS PART REPEATS!",
then a ghost ornament) teaches the pattern rather than just giving the answer. The P2 pad strip (W A S D, in pink) works. L4's snow
cover and its 2-second peek are good.

MUST
1. **The hint bubble covers the F / G keycap strip** (top right), which confirms the lead's note. This needs the kit fix described at
   the top of this doc. Until that lands, this game should not show the bubble over the strip. *(tt/23-hint2.png, tt/09-hint3.png)*

SHOULD
2. **BEND does not start as "Decorate Anything".** It starts as a COPY race against Pip (RIVAL = NORMAL). A kid who presses
   ornament keys freely gets 4 "wrong" wiggles in a row (misses 4 after 6 presses). Make **RIVAL OFF (free decorating)** the default
   in remix, so BEND opens as a toy, and let kids turn the race on. *(tt/52-remix-orn.png)*
3. **The remix pin reads `SPACE LIGHTS OFF NEXT`.** That is confusing, because it sounds like an instruction. Show the current state
   instead, `SPACE LIGHTS: TWINKLE`, or just `SPACE LIGHTS`. The HUD already shows the mode. *(tt/54-bend-changed.png)*
4. Changing HOOKS, RIVAL or PATTERN in BEND restarts the round and wipes the tree each time. Apply the changes when the panel
   **closes** (on DONE), not on every ← → tick. *(tt/54-bend-changed.png)*
5. **At 900×600 the message toast** ("First, high-five! Slap the SPACE star together.") covers the P1 basket and its `←` keycap. Raise
   the toast, or put it under the garland. *(tt/s3-play.png)*

---

## 3. Robo-Reindeer (`robo-reindeer`)

**Verdict: ship after the MUST fixes. It is the strongest learning design in the pack.** The code line, the step numbers, the red bug
block, footprints after a short run, "OVER HERE!" gifts, REPEAT ×5 with a LAP counter and "SHORTEST PROGRAM!" are all excellent,
and Bolt is charming. Build-a-Board (BEND on W) works, and "Stamp a BOLT start first" is a good guard.

MUST
1. **UNDO and arrows are ignored, with no feedback, during `GOING HOME`.** After a bonk or a short run, Bolt takes about 3.5 s to
   walk home, and in that time the presses go nowhere. In my run, the kid's first UNDO was silently lost, so the program ended up
   one block longer than intended. Either accept UNDO and arrows during `returning` (they edit the program and Bolt can keep
   walking), or answer them with `S.notYet` plus the caption "Wait, Bolt is walking home!". *(rr/22-L2-bonk.png, then rr/24-L2a-solved.png:
   the program is `→ → ↑ → →` because the UNDO was dropped)*
2. **At 900×600 the board pins are covered.** The `BOLT SAYS` bubble covers the `↑ STEP` pin, and the code panel covers the `↓ STEP`
   pin. At small sizes, shrink the code panel or move the ↑ and ↓ pins beside the board's top and bottom corners.
   *(rr/s3-play.png)*

SHOULD
3. In L1 the board pins say `↑ STEP`, `← STEP`, and so on, but in L2 and later they shrink to bare keycaps. That's fine, but keep the
   pin **for the glowing / needed arrow** with its word in L2, because the rail is the only place that says what the arrows do.
4. Kit issue: the hint bubble covers the F/G strip *(rr/09-hint.png, rr/27-hint3.png)*. The "NOT YET!" shout is pale pink on a pale
   board and hard to read *(rr/05-wrong.png)*.

---

## 4. North Pole Post (`north-pole-post`)

**Verdict: ship after the MUST fixes.** The sacks in board layout work, the right lines ("Knee, tree!"), the wrong lines ("Tree…
glow? Those don't rhyme!"), the L3 stamp letters and the L4 sentence frames are all good. Sleeping sacks are greyed out with `—` on the
rail. The silly sentence machine in BEND is a real laugh.

MUST
1. **L3 (missing letter) gives the answer away in the caption.** When a letter arrives, `say(it.say)` captions the whole spelled
   word ("gift") while the envelope shows `g_ft`. A kid who reads can copy the letter from the caption. In L3, caption the sound
   without the spelling (for example "[reads the word]", or the smudged form `g_ft`), and keep speech for the audio. *(np/20-L3.png:
   the DOM text includes `gift`; `north-pole-post-data.js:103` sets `say: word`)*
2. **The `SPACE READ IT` pin overlaps the bottom edge of the big envelope** (confirmed in every level). Move it below the envelope
   with a gap of about 12 px, or put it inside the envelope as a footer button. *(np/05-wrong.png, np/12-L2.png, np/20-L3.png)*
3. **The `↑` back-sack pin overlaps the back sack.** In L1 the `↑ ZZZ` pin sits on the sack's top right, and in L2–L4 the `-EE` /
   `ACTION` pin covers the sack's shoulder. Pin it to the left of the back sack, or above it. *(np/05-wrong.png, np/12-L2.png)*

SHOULD
4. The **"NOT YET!" shout** in L1 is pink on a pink wall and partly behind the back sack, so it is nearly invisible. This is a kit
   issue (give the shout an ink outline), or place it above the envelope. *(np/05-wrong.png)*
5. **At 900×600** the envelope covers the front-sack area and the `↓ ZZZ` pin. Scale the envelope with the stage width.
   *(np/s3-play.png)*
6. **BEND, READ KEY = W:** the pin updates to `W READ IT` but the rail still says `SPACE READ IT`, and there is no W rail button.
   SPACE also still reads (line 730), so the remap does nothing visible. Update the rail word in `onChange`, the way STYLE §5 asks, or
   drop the row. *(np/45-key-changed.png)*
7. **BEND sentence card:** the long sentence wraps onto two lines and the envelope grows into the `THING` / `DESCRIBE` pins and the
   `SPACE READ IT` pin. Push the side pins out, or cap the envelope width. *(np/42-silly.png)*
8. Kit issue: the hint bubble covers the F/G strip. *(np/32-L4-hint3.png)*

---

## 5. Cocoa Count Café (`cocoa-count`)

**Verdict: playable and the maths is right, but the hero prop needs a visual redo (MUST).** The order bubble ("I wanted 6. That's
10: 4 too many!"), the `4 TOO MANY` / `3 MORE` pills, the number sentence `2 + 2 + 2 = 6`, the reindeer slurp, the L3 hint "2 TENS,
THEN 3 ONES" and the BEND number line are all strong. The problem is the mug.

MUST
1. **The mug reads as a dark-brown grid (a chocolate bar or a brownie tray), not as a glass mug of cocoa**, which confirms the
   lead's note. It is a flat, wide, transparent box with 80 dark cells and a tiny handle. The marshmallows are small white and pink
   tiles on the bottom row only. Change three things:
   - **Shape:** a tall, round, see-through glass mug, taller than it is wide, with a big handle on the right, a cocoa body inside
     with a lighter brown top surface, and a little steam.
   - **Marshmallows:** big, puffy, rounded cubes that **pile up from the cocoa surface**, about 2–3× the current size, still in
     white / pink groups per scoop.
   - **Ten-frame:** keep it, but draw it as a light **tray beside or behind the mug** (faint outlines, not 80 filled dark cells), or
     as faint lines on the glass. Empty cells should be near-invisible. Only filled cells and the target line should stand out.
   *(cc/22-L2-over.png, cc/05-serve-early.png, cc/42-remix-pour.png)*
2. **Scale the frame to the order.** At L2 order 6 the ruler shows `20 30 40 … 80` with `★6` squashed at the bottom, so 74 of the
   80 cells are noise. Pick the frame size as the smallest of **10 / 20 / 50 / 100** that is at least `max(order, total)`, and grow
   it live when the kid over-pours. With a 10-frame for 3 or 6, the ★ line is in the middle of the mug where a kid can see it.
   *(cc/22-L2-over.png, cc/07-pour-auto.png)*
3. **At 900×600 the order bubble is clipped off the left edge.** "3, PLEASE!" and the `BUTTONS` name tag are cut. Anchor the bubble
   inside the frame. *(cc/s3-play.png)*
4. **The order bubble covers the `← SMALLER` pin** (remix: only "LER" shows), and in L3 the hint-3 pin "2 TENS, THEN 3 ONES" covers
   the right end of the "23, PLEASE!" bubble. Keep pins and bubbles in separate zones: bubble top-left, scoop pins on either side of
   the machine dial. *(cc/42-remix-pour.png, cc/33-L3-hint3.png)*

SHOULD
5. **The `IN THE MUG` counter hides most of the customer.** The snowman and the penguin are cut in half by it. Move the counter to
   the right of the mug, under the ruler. *(cc/05-serve-early.png, cc/22-L2-over.png)*
6. **L1 SERVE before the target** counts a wrong serve (state `wrong: 1`). Stars are forced to 3 in L1, so the score doesn't change,
   but the guided level should answer SERVE before auto-stop with `S.notYet('up', { right: 'space' })` and not count it. The spec
   says SERVE glows only after auto-stop. *(cc/05-serve-early.png)*
7. Kit issue: the hint bubble covers the F/G strip. *(cc/33-L3-hint3.png)*

---

## 6. Midnight Launch (`midnight-launch`)

**Verdict: ship after the MUST fixes. It is the "really cool" one.** The night city, the clock tower, the colored guide strings and
rings, a party crowd, and the finale ("Everyone hold hands! The last one taps BOOM!" then fireworks plus "HAPPY NEW YEAR 2027!")
all land. In L1 the frozen shell with a big `←` keycap in the ring is very clear. In L2, timing is fair: I hit cleanly within about
±120 ms. A press about 700 ms early is a sparkler and the shell fizzles later, which matches §1.5. Sky Painter (BEND) with its
16-step show strip is great.

MUST
1. **In L2–L4 the rising shells are hard to see.** A shell is a small white dot climbing a thin string, over light-blue lit windows
   and the string lights. On a 1280 screen the dot is about 10 px. Make the shell 2–3× bigger and in its tube's color, with a short
   spark trail, and make the ring **fill or brighten** while a shell is inside its window. That is the "press now" cue, and right
   now it is only a faint pink tint. *(ml/30-midrise.png, ml/20-L2-show.png)*
2. **During the countdown, the `SPACE COUNT` pin covers the green and gold tubes**, and the caption ("Five!") covers the `↓ GREEN`
   label. At 900×600 it is worse: `SPACE COUNT` hides two tubes and the caption hides GREEN. Put the COUNT pin on the clock tower,
   under the big digit, and keep the tube labels clear. *(ml/04-count.png, ml/s3-play.png)*

SHOULD
3. **The countdown caption lags by one number.** The clock shows **4** while the caption still says "Five!". Clear or replace the
   caption when the next number appears, so a kid who reads along sees the number they are tapping. *(ml/04-count.png)*
4. **The level-end card for 0 of 22** says "SKY LIT!" with 1 star. That's fine, but the line "Watch the ring: press when the shell is
   inside." is grey and small. Make it the main line when the hit rate is under 25 %. *(ml/35-card.png)*
5. The "NOT YET!" shout for a wrong key in L1 is pale and sits behind the blue ring. This is a kit issue (give it an ink outline).
   *(ml/07-wrong.png)*
6. Kit issue: the hint bubble covers the F/G strip. *(ml/08-hint.png)*

---

## 7. Chimney Drop (`chimney-drop`)

**Verdict: needs a readability pass before kids play L3+ (MUST).** L1 and L2 work. The sleigh stops, the ring turns gold, `SPACE
DROP` appears, and "Wait until the ring is gold!" guards early drops. Flying feels good, and the snowman catch plus the loop-back lap
keep it unfailable. **The festive.js chimney workaround holds:** from this camera, each house shows only the game's own instanced
stack, and festive's chimney stays hidden behind the snow ridge (cd/21-crop.png). With three streets, though, a kid cannot easily
tell which chimney is the target.

MUST
1. **The target chimney is hard to pick out.** Chimneys from the back, middle and front streets interleave on screen. A wish
   chimney is marked only by a small stocking pin and a soft green glow, and floating `Zzz` tags sit in the sky with no clear owner.
   One `Zzz` sits right under the sleigh, so it reads as "the sleigh is asleep". Fix it like this:
   - **Remove the `Zzz` pins.** Dark windows already say "asleep".
   - Make wish chimneys loud: a bigger stocking pin (like the arrow pins), a warm glowing window, and a vertical beacon, plus the
     street's color.
   - **Dim the streets the sleigh is not on** (lower their saturation or opacity), so the current street pops.
   *(cd/21-L3b.png, cd/23-whoa.png, shots/chimney-drop/best-2p-three-streets.png)*
2. **The drop ring is nearly invisible until it turns gold.** It is a pale see-through cyan disc on white snow roofs. Give it an ink
   or dark outline and a visible color while it is not gold (for example a dashed white ring with an ink edge). Draw it on the
   current street's roofline only. *(cd/04-L1.png, cd/21-L3b.png; compare the gold ring in cd/08-hint.png, which reads well)*
3. **The `S S FRONT ST` pin in 2P** shows the doubled keycap on purpose (two presses to cross two streets, line 914), but it reads
   as a typo. It is also clipped at the right edge (the pin is anchored at x 13.2, which is outside the frame). Show **one keycap
   plus a "×2" badge** (`[S]×2 FRONT ST`), and anchor the pin inside the frame (x ≈ 11).
   *(shots/chimney-drop/best-2p-three-streets.png)*

SHOULD
4. **Two shouts stack on a missed drop:** "LOOP-BACK LATER" and "CAUGHT IT!" appear together over the trail, along with an `↺ LATER`
   tag and the caption. Use one shout ("CAUGHT IT!") and make the loop-back note a small tag on the house only. *(cd/24-drop.png)*
5. **The street pins disagree.** The help pin says `↑ ↓ CHANGE STREET` while the arrow pin says `✓ MID ST` or `↓ MID ST`. When the
   arrow pin is up, hide the generic help pin after the first 5 s. *(cd/21-L3b.png, cd/23-whoa.png)*
6. **In BEND (Free Flight), the town string lights hang as dark wires across the sky**, which looks like cables over the moon. Hang
   them along the rooflines, or lower and shorten the sag. *(cd/42-bend.png)*
7. The BEND panel (`side: 'left'`, which follows the spec) covers the sleigh and the ring while it's open, and leaves the `SPACE
   DROP` pin poking out ("ROP"). Hide the drop pin while the panel is open. *(cd/42-bend.png)*
8. Kit issue: the hint bubble covers the F/G strip. *(cd/08-hint.png, cd/s4-hint.png)*
