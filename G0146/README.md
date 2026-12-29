# G0146 — Museum Escape (Level 1 & Level 2)

## Regression Test Matrix (L1 → L2)

> **Environment Note:** Automated browser execution was **unrun** in this session (`chrome_devtools` MCP server unavailable; no `python` or `npx` on `PATH`). All code-level checks below were verified by inspecting [index.html](index.html), [style.css](style.css), and [game.js](game.js).

| Stage | Test Case | Input / Condition | Status | Expected / Code-Verified Result |
| --- | --- | --- | --- | --- |
| **L1** | Start & first hint | Click **Start Mission** (or press `Enter`) | Unrun in browser | `state` becomes `"playing"`, `elapsedTime` counts up, `"Move here to recover artifact"` bobs above `Gold Mask` (static if `prefers-reduced-motion`). |
| **L1** | Keyboard & pointer | Move with `WASD`/`Arrows` and canvas click/drag | Unrun in browser | Both feed `getMoveInput()` → `movePlayer(dt)` with identical wall collision and exact sprite-bounds artifact pickup (`playerDist <= player.r + artifact.shape.r`). |
| **L1** | Boundary / near miss | Stop just outside `Gold Mask` (`dist > 26px`) or touch `EXIT` with `< 3` artifacts | Unrun in browser | No artifact credit on near miss; touching locked `EXIT` triggers `invalidCueTimer = 0.45`, crimson status pill, and `warning` audio cue. |
| **L1** | Win & Next | Recover all 3 artifacts and enter `EXIT` | Unrun in browser | `elapsedTime` freezes, `complete` audio cue plays, **Next Level** (`#next-btn`) appears. |
| **L2** | Next → L2 escalation | Click **Next Level** | Unrun in browser | `currentLevel = 2`, `32.0s` `Security Returns` countdown starts, 4 artifacts spawn, 3 active guards patrol dashed lanes. |
| **L2** | Failure cases | Collide with guard or let `timeLeft <= 0` | Unrun in browser | Guard contact → `"Spotted by Security!"`; timeout → `"Security Returned!"`; both play `warning` cue and freeze state. |
| **L1/L2** | Three restarts | Trigger **Retry** / `R` (×2 on L2) and **Play Again** (on L2 win/loss) | Unrun in browser | **Retry** / `R` resets `currentLevel` cleanly; **Play Again** restores `currentLevel = 1` (tutorial); single `requestAnimationFrame(loop)` remains active. |
