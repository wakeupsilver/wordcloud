# Builder brief (one engineer per game)

You build ONE Makey Makey holiday mini-game as ONE ES module: `play/games/<id>.js`, for kids 6–11 playing with foil pads.

## Read first (in this order)
1. `docs/GAME-DESIGN.md` §0–1 (shared conventions) and YOUR game's section (the spec; incl. both changelogs at the end).
2. `docs/STYLE.md` — all of it, esp. the Builder checklist at the end.
3. `play/README.md` — contract, kit API, rules.
4. `play/kit/stage25d.js` header (first ~85 lines) + `play/kit/festive.js` (the exports you'll use: FRAMES, stageLook, props, keyPin, bendPanel, padCheck, playJingle …).
5. `play/games/festive-sampler.js` — a complete, passing example wired the house way (bend gating, padCheck, bot). Start by copying its structure.
6. For more depth, the reference games in `ref/mmw-games/` (tally-board.js, word-press.js are the best GameBender-bezel examples).

## Hard rules
- Only create/edit `play/games/<id>.js` (and, if truly needed, `play/games/<id>-data.js`). Do NOT edit festive.js, kit.js, stage25d.js, host.js, docs, or other games — other engineers work in parallel. If festive.js has a bug that blocks you, work around it locally and report it.
- Input only through `kit.keys` names; F = hint, G = menu are reserved. Declare held keys in `meta.holds`. No timing windows < ~400 ms. Level 1 unfailable.
- `window.__game = { state(), level, win(), bot() }`: `bot()` must win the whole game in PLAY mode by pressing keys (kit.tap/keys.press), like a kid would.
- Text ≥ 18 px, every word is DOM (pins/cards), captions for sounds that matter, respect `kit.reducedMotion`, no flashing > 3 Hz, never touch localStorage (use ctx.store).
- Do not commit (the lead does).

## Test loop (server already on :8765; if not: `cd /home/user/wordcloud/makey-holiday && python3 -m http.server 8765 &`)
```
cd /home/user/wordcloud/makey-holiday
node tools/test-game.cjs <id>                 # bot play-through → must PASS
node tools/test-game.cjs <id> --mode remix --no-bot
node tools/test-game.cjs <id> --level 3 --no-bot
```
Screenshots land in `shots/<id>…/`. LOOK at them with the Read tool (intro, several play shots, end). Iterate until:
it PASSES, has zero console errors, looks festive, polished and readable (not programmer art), and every key's job is visible on screen (rail labels + pins).
For targeted shots of a specific moment, write a small Playwright script (require('playwright'); chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']})), drive keys with page.keyboard, and screenshot.

## Report back (≤200 words)
Pass/fail of the three test commands, line count, what is NOT done vs the spec, any festive.js/kit issues found, and the path of your best 2 screenshots.
