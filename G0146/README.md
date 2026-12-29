# G0146 — Museum Escape (Level 1 Training)

## Verification Log

> **Note:** Automated browser execution was not available in this session (`chrome_devtools` MCP server unavailable). Below are the recorded inputs and corresponding code-verified behaviors in [game.js](game.js).

| Scenario | Input | Expected / Code-Verified Result |
| --- | --- | --- |
| **First hint** | Click **Start Mission** (or press `Enter`), then move player to `Gold Mask` at `(175, 270)` | `"Move here to recover artifact"` hint renders above `Gold Mask` while `showFirstHint === true`; disappears immediately when `Gold Mask` reaches `state = "completed"`. |
| **Incorrect action** | Move player to `EXIT` door (`x: 912..946, y: 226..314`) with `< 3` artifacts | `exitDoor.state` remains `"idle"` (`LOCK`), win does not trigger, and on-screen status displays `"Exit locked! Recover <N> more artifact(s)"`. |
| **Restart** | Click **Retry** or press `R` | Calls `startGame()` → `resetGame()`, restoring `elapsedTime = 0`, `player` to `(84, 270)`, all 3 `artifacts` to `"idle"`, `exitDoor` to `"idle"`, and `showFirstHint = true`. |
| **Complete winning sequence** | Recover `Gold Mask` `(175, 270)`, `Jade Seal` `(535, 110)`, and `Sun Chalice` `(535, 430)`, then enter `EXIT` | `Artifacts` reaches `3 / 3`, `Exit` switches to `UNLOCKED`, entering `EXIT` sets `exitDoor.state = "completed"`, freezes `elapsedTime`, and shows `"Escape Successful!"`. |
