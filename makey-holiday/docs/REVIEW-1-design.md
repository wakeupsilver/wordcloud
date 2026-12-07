# Review 1: Game Design (`docs/GAME-DESIGN.md`)

Reviewer, cycle 1. I read the design doc, RESEARCH.md, play/README.md, the stage25d header and the headers of tally-board, word-press
and switchyard. I read it four ways: a kid on foil pads, a teacher, the engineer with a few hours per module, and the Makey / GameBender
brand owner. I checked the content directly:
- **Robo-Reindeer:** every map was parsed and simulated, and BFS was run on each (a Node script). All 14 listed solutions solve, and each one is the
  shortest. The loop bodies in 4a–4d work and 4c's "→ first bonks" is true.
- **Melodies:** checked note by note against the standard tunes. Jingle Bells (51 notes, marks at 10/25/36/50), Ode to Joy, Twinkle,
  Hot Cross Buns and Auld Lang Syne (F major, 32 beats) are right. Deck the Halls is right, adapted.
- **Math:** every Cocoa order and factor list. **English:** every rhyme pool, every smudge item for a second real word, and all 30 word-kind sentences.

**Overall:** strong, specific and buildable. The set reads like the reference games (tally-board, word-press): one model, one key
per job, the world reacts. I found nothing that recreates a specific commercial game. Every melody is public domain. Category coverage is right.
The MUST-fixes were a physically impossible circuit claim, one false timing claim, two content holes and one duplicated mechanic.
I have **applied all MUST and the clearly-right SHOULD fixes in GAME-DESIGN.md** (see its "Changelog (review 1)").

| # | Game | Verdict | One-line reason |
|---|---|---|---|
| 1 | Jingle Jam | **revise → fixed** | L4 duplicated Midnight Launch and broke "no timing"; replaced with untimed Lead the Band |
| 2 | Chimney Drop | **ship** (after fixes) | Best arcade feel; L4 window too tight, ring physics underspecified |
| 3 | Tree Trim Showdown | **revise → fixed** | The "high-five closes the circuit" cannot work if both players are earthed |
| 4 | Midnight Launch | **revise → fixed** | L4 chart claim false (same-tube 455 ms gaps); judging rules missing |
| 5 | Robo-Reindeer | **ship** | Puzzles verified; tightest design in the pack |
| 6 | North Pole Post | **ship** (minor) | Content correct; weakest "cool" factor, so I added a round payoff |
| 7 | Cocoa Count Café | **revise → fixed** | L4 = L2 again; L5 "same number twice" rule had no repeated number |

---

## Cross-cutting

**MUST (applied)**
1. **BEND reopen vs CLICK's toy job (§1.1).** "Hold CLICK 1 s" fires the tap job on press first (the contract says act on first
   press). That would record a loop (Jingle Jam), empty the mug (Cocoa Lab) or stamp a tile (Robo) every time you open the panel.
   Fix: in remix only, CLICK's toy job fires on release when the hold was < 600 ms, and a ≥ 1 s hold opens the panel with no toy job.
   The doc now calls this the one exception. Toy input pauses while the panel is open.
2. **2P earthing.** Each player must be earthed to press their own keys. The doc implied one could hold EARTH and the other not.
   §1.4 now says both are earthed (foil bracelets), and the teacher card gets a safety line: Makey Makey is 5 V USB at microamps, so
   touching, holding hands and human chains are safe. Keep pads away from mains devices and drinks.
3. **Timed-judging rule (§1.5).** Midnight Launch has windows (±450 ms) wider than half the same-tube gap (789–909 ms), so windows
   overlap. The added rules:
   - A press matches the *nearest unjudged* target in its lane.
   - A stray press is a toy effect (sparkler), never a miss.
   - `slower` stretches both the windows and the tempo.
   Without these, early presses read as random "pfft"s to a kid.

**SHOULD (applied)**
4. **Pad check + 2P:** 2P is chosen *after* the pad check, so back pins were never tested. Now a short W A S D check runs when 2P is picked.
   SPACE: the first press tests it and the second continues (this was ambiguous).
5. **Flashing rule** written once in §1.5: no large-area flash; chases, bursts and glows ≤ 3 Hz. Midnight hint 3 "flashes" → steady.
6. **2P stars:** `ctx.complete` takes the better of the two players' stars (unspecified before).
7. **Self-test list (§9)** extended: Jingle note counts, Tree Trim units, Midnight same-tube ≥ 780 ms, Cocoa ★ orders.

**Nice / for the engineer**
8. **Build `play/kit/bend.js` first** (all 7 BEND panels depend on it). Budget it as half a day with the pad-check strip; give it its own test.
9. **Scope.** The heaviest modules are Jingle Jam (4 levels + 9-pad looper + duet), Midnight (beat clock + chart + 2P echo) and Robo
   (level editor). I marked the stretch goals: Jingle LOOP overdub and L5 Duet, Robo ICY. Build L1–L3 + BEND for every game before any stretch.
10. **Speech.** Several games lean on `sfx.say` (Cocoa counts, North Pole words, Midnight countdown). Captions already carry everything.
    Make sure counts never queue (interrupt on) and that nonsense words ("snaw") are always captioned, since TTS mangles them.
11. **Brand.** The pack name "Frosty Bender Arcade" riffs on GameBender. That's fine for the house style, but confirm with the brand owner
    before shipping externally. Keep GameBender's glitch colors exactly as in RESEARCH.md (the doc does).

---

## 1. Jingle Jam: revise → fixed
Great hook: a banana piano that plays real carols, with the bell layout mirroring the board. The music data is correct.

**MUST**
- **L4 "On the Beat" was a ±450 ms falling-note lane.** It is the same mechanic as Midnight Launch, and it contradicts the pack
  table's "music without timing". → Replaced with **Lead the Band**: untimed follow-the-glow, and an elf band plays the bar's chord + kick
  on each bar-start press at the *player's* tempo (rolling average of the last 4 gaps). There is a "Steady Beat" badge for even playing.
  It is distinct, cooler (you lead the band) and simpler to build (no beat clock). Added `DECK_CHORDS`, `ODE_CHORDS` and `CHORD` voicings.
- **L5 Duet harmony was wrong.** The old line A·A·A·A·W·W·A·S put A4 under a C bar (bar 6) and C5 under the D7 bar (bar 7). "Beat 1 of
  each bar" also needs a clock in an untimed mode. → The line now follows the chorus chords (C C C C | F C D7 G7 | C C C C | F C G7 C):
  `A A A A · W A D S · A A A A · W A S A`. It is turn-based: P1's next note waits for P2's bell.

**SHOULD (applied)**
- L2 "echo" had the bells glowing in order, so no memory was needed. Now the glow comes after 2 s idle or after a wrong bell.
- L3 JINGLE marks had no rule if CLICK never comes. They now wait 3 s, then the choir jingles for you.
- The Deck comment said "D D C" while the data says "C D C". Fixed the comment.

**Nice**
- The BEND looper is 9 pads + CLICK = 10 inputs. That's fine for a toy, but the hub card should list it as "BEND: 9 pads".

## 2. Chimney Drop: ship
The most "arcade" game in the pack. The held WHOA / ZOOM makes good use of hold keys, and the loop-back lap is a great no-fail device.

**MUST**
- **L4 timing.** At 70 % speed the gold window is about 1.19 s, and a 3-stocking house needs 3 drops ≥ 450 ms apart: 0.9 s of perfect
  tapping on foil. → Ease to **40 %** (≈ 2.1 s). A partial count goes to loop-back with its count kept.
- **L1 contradiction.** "The sleigh is parked" vs "the last house teaches holding ←". → Houses 1–3 park. House 4 creeps in, and holding ← stops it;
  if the player never holds ←, it parks by itself after 4 s. A non-gold DROP in L1 = `notYet`, no gift. Truly unfailable now.

**SHOULD (applied)**
- The ring was "under the sleigh", but the gift falls for 0.55 s while the street scrolls. → The ring sits at the **predicted landing x**, and the hit
  is decided at DROP (then the gift homes in). Changing speed mid-fall can't steal a gold drop.
- 2P: P1's WHOA/ZOOM drives the one world scroll for both sleighs (stated; A unused).

## 3. Tree Trim Showdown: revise → fixed
A good 2P pattern game. The patterns are correct (L3 units checked: RSB→RSBR·SBRS, RRB→RRBR·RBRR, etc.). Shape + color makes it
color-blind safe. Pip losing on purpose is a nice touch.

**MUST**
- **The "high-five closes the circuit" is physically wrong here.** Both players must be earthed to press their ornaments. An earthed
  player touching SPACE triggers it alone. If one holds the SPACE wire instead of EARTH, *their own* ornament pads can't fire. → The
  HIGH-FIVE is now a shared foil star pad on SPACE that both players slap. Both wear earth bracelets, and the DIY line was rewritten.
  (The human chain in Midnight Launch is fine: there it is one earthed chain to one key.)
- **Garbled text in L3:** a duplicated sentence fragment ("repeating unit; compute them in code…"). Removed and merged.

**SHOULD (applied)**
- The wiggle was "3 cycles over 0.5 s, under 3 Hz", which is really 6 Hz. → 2 cycles over 0.7 s.

**Nice**
- The L4 memory of 6 items in 4 s is right at the edge for age 6. Consider showing the unit bracket during the 4 s (it's hint 2 now).

## 4. Midnight Launch: revise → fixed
The best class moment in the pack (the countdown shout + chain finale), and the tube-pitch mapping is lovely. Auld Lang Syne data is
correct (F major, pickup C4, D5 peak, 32 beats).

**MUST**
- **L4 claim "the shortest gap is 455 ms, on *different* tubes only" is false.** Of the 0.5-beat notes, F·F (bars 1 and 3), A·A
  ("auld ac-") and D·D ("days of") land in the same tube 455 ms apart, with ±450 windows overlapping completely. → Keep only the 0.5-beat
  notes whose tube differs from both neighbours: the F in each "be for-got" (G·F·G), two per verse. Self-test thresholds: all gaps ≥ 400 ms,
  same tube ≥ 780 ms (the L3 C5→D5 gap at 76 bpm is 789 ms).
- **Fizzle rule.** "Early or late: the shell fizzles" punishes eager pressing. → A shell fizzles only when its window closes unpressed. A stray
  press is a sparkler (§1.5).

**SHOULD (applied)**
- L2 count: line 1 has 11 notes ≥ 1 beat, so 22 shells (it said "about 16").
- The BOOM finale could block if a chain doesn't conduct (dry hands, 25 kids). → Any single touch works, and after 8 s the crowd launches it.

**Nice**
- The year logic is right (`+1` in December → "2027" today). The 2P Echo Show is untimed, which is good for mixed ages.

## 5. Robo-Reindeer: ship
The tightest design. All puzzles were verified by simulation and BFS. Absolute directions + top-down camera is right for 6–8. The gold gear
for the shortest program is a great replay hook, and the 3d "barely fits" → L4 loops is good pacing.

**SHOULD (applied)**
- 3c note said "Bolt passes the gift". In fact Bolt turns the wrong way at the top and never reaches it (simulated: 0/1 gifts). Reworded.
- BEND ICY + WRAP together can slide forever. → Stop after one lap. ICY marked stretch.

**Nice (not applied)**
- There's no "clear all" in PLAY. With ≤ 10 blocks UNDO is fine, but a hold-CLICK 1 s CLEAR in *play* mode (not remix) would help on the long 2c/3d programs.
- Level 4 with 1 slot (4a) is almost trivial. That's fine as the loop intro, but make sure the card explains "×5" with Bolt counting laps aloud.

## 6. North Pole Post: ship (minor)
The content is correct and well chosen:
- The rhyme pools are clean (no *how/now* traps), and the different-spelling teaching moments are excellent.
- No smudge item has a second real word among its choices (checked all 14).
- All 30 word-kind sentences force the intended part of speech.

**MUST**
- L1 word **"bow"**: TTS says /baʊ/ about half the time, which breaks the rhyme for exactly the kids who rely on audio. → Replaced with "go".

**SHOULD (applied)**
- `meta.controls` omitted `click` though CLICK = READ IT. Added.
- The BEND rows (WORD SET / SACKS / BELT) described a different toy than the Silly Sentence Machine. → Replaced with VOICE, PLACES,
  SENTENCE (short/long), AUTO READ and READ KEY (a key picker, on brand).
- "Really cool" was the weakest of the 7 (sorting). → Added a cheap round payoff: the sacks hop onto Santa's sleigh and it zooms off.

**Nice**
- `sn_w` and `_now` are both "snow". Fine, but a round of 8 should not draw both.
- Level 3 shows the vowel choices as plain letters. Adding a tiny mouth-shape icon per vowel would help 6-year-olds (stretch).

## 7. Cocoa Count Café: revise → fixed
A great embodied model: holding a pad *is* counting. The overflow-reindeer is funny, and "many ways to make 12" is real math. All
factor lists are correct (12→2,3,4; 20→2,4,5; 18→2,3; 15→3,5; 16→2,4; 24→2,3,4 within sizes 2–5).

**MUST**
- **L5 "second customer with the same number"** never happens: the list 12, 20, 18, 15, 16, 24 has no repeats. → Orders are now 12, 12★,
  20, 20★, 18, 15, with `notSize` = the size used last time (each ★ number has ≥ 2 valid sizes). The bot avoids `notSize`.

**SHOULD (applied)**
- L4 "scoops given by the order" with the dial preset was L2 again. → The player sets the dial with ← → over 2, 3, 4, 5, 10, and the machine waits
  until it matches. Now "groups of" includes choosing the group.

**Nice**
- Release timing: holding through gives one scoop per 0.8 s, so the release window is 800 ms (fair). With latch on, a tap starts and a tap stops,
  which works. Keep the "A scoop never lands while you're not holding" rule exactly as written.
- 24 by 2s (12 scoops, ~9.6 s of holding) is in the spare list only. Keep it out of L5.

---

## Not changed, for the next cycle
- STYLE.md / festive.js are not reviewed yet. Check that `xmasTree.setOrnament`, `stringLights.setLit/chase`, `sleigh`, `firework`
  and `houseWithChimney` exist with the names the doc uses.
- Hub page: confirm the arrow-ring navigation doesn't fight the kit's G menu, and that "↓ toggles PLAY / BEND" is visible on every card.
- Playtest targets for cycle 2: Chimney Drop L3 street switching on foil (0.4 s glide), Midnight L3 at 76 bpm with 6-year-olds, Cocoa L3 tens/ones.
