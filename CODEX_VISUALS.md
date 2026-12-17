# Brief for Codex: visual polish of "Spin Bonk" (3D table tennis)

## Context
- Work only in `js/visuals.js` and the CSS/HUD markup in `index.html` (see PLAN.md for the contract). Three.js **r128** UMD from cdnjs, plain JS, no build step. Keep it that way: one HTML file, scripts only from cdnjs / jsdelivr / unpkg, no remote images (use procedural geometry, CanvasTexture or data: URIs).
- Style: dark arena, black table with red neon edges, camera behind the player. Clean and smooth, a little wacky. Own original look, no copies of existing games or characters.

## DO NOT CHANGE (gameplay owner is Claude)
- `js/physics.js` and `js/game.js` (ask in HANDOFF.md if you need a hook called).
- Rules/flow functions: `bounce`, `out`, `pointTo`, `nextPoint`, `setupServe`, `doHit`, `cpuHit`, `tick`, `moveCpu`, `movePlayer`, all constants (TY, HL, HW, NH, R, DT, SW...).
- State object shapes `ball`, `S`, `P`, `C`. You may READ them in `render()`.
- Controls (mouse, WASD, Shift, Alt/Space, Q/E, H).

## Tasks (visual only, in order of priority)
1. **Characters** (`makeGuy`): better low-poly goofy figures: proper arms that hold the paddle, simple hands, idle bounce, running leg animation from `p.vx/p.vz`, distinct forehand and backhand swing poses (use `p.swingT`, `p.hand`, `SW`; queued shot is `P.q`). Keep googly eyes that follow the ball. Celebrate (`p.hop`) and squash on hit (`p.sq`).
2. **Bloom / glow**: add a light bloom for neon edges, ball and trail (e.g. UnrealBloomPass from jsdelivr `three@0.128.0/examples/js/...`, matching r128). Must stay 60 fps on a mid laptop; add a fallback if loading fails.
3. **Arena**: nicer crowd (blobs with eyes, wave on points via `crowdJ`), scoreboard screen in the arena, floor reflections or a glossy floor, light beams.
4. **Ball FX**: hit spark particles on paddle contact, small dust ring on table bounce, stronger smash effect (flash + slow-mo is already there via `hitStop` and `shake`). Trail colour already shows spin (red topspin, blue backspin): keep that meaning.
5. **HUD**: nicer score board, shot label animations, a visual spin indicator next to the mode chip. Keep all text in Slovenian as it is now (shot labels like PERFECT stay English).
6. **Sound** (optional): richer procedural WebAudio sounds, no audio files.

## Hooks you may add
- Add visual-only functions in visuals.js and call them from `render(dt)`. For event hooks (hit, bounce, point) define `fxHit/fxBounce/fxPoint` and ask Claude in HANDOFF.md to wire them.

## Acceptance
- No console errors, game still plays a full match to 7 vs CPU, `node --check` passes on the script.
- 60 fps with ~3 draw calls per character, crowd stays one InstancedMesh.
- Commit to the repo with clear messages and log in HANDOFF.md.
- Note: the timing ring (`marker`) is gameplay UI: keep it readable (yellow -> green when it is time to click, white when a shot is queued).
