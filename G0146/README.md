# G0146 — Museum Escape (Static Release)

Single-screen 2D HTML5 Canvas & vanilla JS adventure game. Recover all stolen artifacts and escape before security returns.

## Controls
- **Move:** `W` `A` `S` `D` / `Arrow Keys`, or click/drag on the canvas
- **Start / Retry:** `Enter` (on overlay) / `R` (anytime) or **Start Mission** / **Retry** buttons
- **Mute Audio:** `M` or **Sound: ON/OFF** button

## Winning Steps
1. **Level 1 (Training):** Recover all 3 artifacts (`Gold Mask`, `Jade Seal`, `Sun Chalice`) without time pressure, then enter the unlocked `EXIT` door. Click **Next Level** to advance.
2. **Level 2 (Security Alert):** Recover all 4 artifacts (`Ruby Idol`, `Obsidian Tablet`, `Silver Scepter`, `Royal Crown`) within `32.0s` while avoiding the 3 patrolling guards, then enter the unlocked `EXIT` door.

## AI Assistance & Team Changes
- Built iteratively with AI assistance: 960×540 logical canvas layout, Museum Escape scene art, interactive object state machine (`idle` / `selected` / `completed`), unified keyboard & pointer controls, Level 1 & Level 2 configs, motion feedback (`prefers-reduced-motion` aware), Web Audio cues with mute toggle, and debug pointer readout removed for release.

## Open Issues
- **Live browser verification:** Unrun in this environment (`chrome_devtools` MCP server unavailable; no `python` or `npx` on `PATH`). Open `index.html` directly in a browser via relative paths to confirm runtime behavior and DevTools Console.
