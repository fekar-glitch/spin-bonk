# Spin Bonk: full plan (Claude = lead, Codex = visuals)

Goal: a smooth, fun, free browser 3D table tennis game. vs CPU + online 1v1 with a friend (room code). Hosted free on GitHub Pages.

## How Claude and Codex talk (two-way)
- Shared folder: the game folder on Jay's computer (Jay gives Claude access to it). Codex works there; Claude reads/writes the same files.
- **`HANDOFF.md`** in that folder is the message board. Each entry: date, who (CLAUDE/CODEX), what changed, questions. Append only, newest at bottom.
- Questions for Jay go to Jay only if they change the game's goal (look, controls, rules). Everything else: Claude decides.

## File layout (DONE by Claude, 2026-12-17)
```
index.html      page + HUD markup + CSS             (Codex owns CSS + HUD markup; keep element ids)
js/physics.js   helpers + ball physics + solvers     (Claude only)
js/visuals.js   Three.js scene, models, render(dt)  (Codex only)
js/game.js      state, rules, CPU, input, audio, loop, net later (Claude only)
```
Plain classic scripts loaded in that order; top-level names are shared between files (no modules, no build).
Contract: game.js calls `render(dt)` every frame and reads `marker`, `reticle`, `retM`, `ballM`, `makeGuy()` from visuals.js, and sets `shake`, `hitStop`, `crowdJ` (declared in visuals.js) on events. Codex may add hooks `fxHit(k,mode,q)`, `fxBounce(x,z)`, `fxPoint(w)` in visuals.js and ask Claude in HANDOFF.md to call them from game.js. visuals.js reads game state (`ball`, `S`, `P`, `C`, `PL`, `aim`) and never changes it. Neither edits the other's files.
Codex: keep `makeGuy` returning `{g,body,arm,eyes,pupils,rotY}` or tell Claude in HANDOFF.md what changed.

## Claude: tasks in order
1. ~~Split into files~~ DONE. Smooth controls DONE (auto-move, timing ring, click queues shot, drag mouse for spin).
2. Feel pass (continuing): hit timing window, assist, CPU difficulty curves, serve variety, smooth player movement. Add a short tutorial/practice serve.
3. Online multiplayer (`net.js`): host creates room, gets 5-letter code; guest joins via PeerJS (free cloud signaling). Host is authoritative: runs physics; guest sends inputs (move, swing: hand/mode/aim/spin, serve); host sends state snapshots 30x/s + events; guest interpolates ball (and runs local physics prediction between snapshots so it stays smooth). Guest camera behind guest's own side. Disconnect / rematch handling.
4. Menu: Play vs CPU / Create room / Join room, name entry.
5. GitHub repo + GitHub Pages deploy, share link to Jay.
6. Final QA with Codex's visuals merged: full match vs CPU, online match in two browser tabs, 60 fps check.

## Codex: tasks in order (after Claude's step 1)
Follow `CODEX_VISUALS.md`, adapted to `js/visuals.js`:
1. Characters: goofy low-poly figures, run cycle, forehand/backhand swing poses, hit squash, celebration, googly eyes tracking the ball. Two color variants (host/guest).
2. Bloom/glow (r128 examples from jsdelivr) with fallback; 60 fps budget.
3. Arena: crowd with eyes and a wave on points, in-arena scoreboard, glossy floor, light beams.
4. FX: paddle sparks, table bounce ring, smash flash; keep trail color meaning (red topspin, blue backspin).
5. HUD/CSS: scoreboard, shot labels, spin indicator, menus (Play vs CPU / Create room / Join room). Text in Slovenian, shot labels in English.
6. Sounds (procedural WebAudio).
Log every finished task in HANDOFF.md.

## Definition of done (ship)
- Full match vs CPU (3 difficulties) and online match between two computers both work, no console errors.
- Smooth: 60 fps, ball never jitters for the guest, input feels instant.
- Fun check by Jay: rallies of 5+ shots happen on Medium, smashes and spin feel satisfying.
- Live link on GitHub Pages sent to Jay.
