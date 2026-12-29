(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("start-btn");
  const retryBtn = document.getElementById("retry-btn");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");
  const artifactsCountEl = document.getElementById("artifacts-count");
  const timerValueEl = document.getElementById("timer-value");
  const exitStatusEl = document.getElementById("exit-status");
  const pointerReadoutEl = document.getElementById("pointer-readout");

  const WIDTH = canvas.width; // 960
  const HEIGHT = canvas.height; // 540

  const keys = new Set();

  // Low-contrast architectural walls & display cases
  const walls = [
    { x: 250, y: 95, w: 34, h: 140 },
    { x: 250, y: 315, w: 34, h: 130 },
    { x: 460, y: 185, w: 150, h: 30 },
    { x: 460, y: 325, w: 150, h: 30 },
    { x: 710, y: 100, w: 34, h: 130 },
    { x: 710, y: 310, w: 34, h: 130 }
  ];

  const exitDoor = { x: WIDTH - 48, y: HEIGHT / 2 - 44, w: 34, h: 88 };

  let state = "ready"; // ready | playing | won
  let lastTimestamp = 0;

  let player = null;
  let artifacts = [];
  let hazards = [];
  let showFirstHint = true;
  let pointerTarget = null;
  let pointerDown = false;

  function getCanvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(WIDTH, ((clientX - rect.left) / rect.width) * WIDTH)),
      y: Math.max(0, Math.min(HEIGHT, ((clientY - rect.top) / rect.height) * HEIGHT))
    };
  }

  function resetGame() {
    pointerTarget = null;
    showFirstHint = true;
    player = { x: 84, y: HEIGHT / 2, r: 14, speed: 240 };

    artifacts = [
      { x: 175, y: HEIGHT / 2, r: 12, collected: false, label: "Gold Mask" },
      { x: 535, y: 110, r: 12, collected: false, label: "Jade Seal" },
      { x: 535, y: 430, r: 12, collected: false, label: "Sun Chalice" }
    ];

    // Later-stage hazards kept inactive during training
    hazards = [
      { x: 365, y: 165, r: 15, active: false, label: "GUARD (OFFLINE)" },
      { x: 660, y: 270, r: 15, active: false, label: "SENSOR (OFFLINE)" }
    ];

    updateHud();
  }

  function startGame() {
    resetGame();
    state = "playing";
    overlay.classList.add("hidden");
  }

  function updateHud() {
    const collected = artifacts.filter((a) => a.collected).length;
    artifactsCountEl.textContent = `${collected} / ${artifacts.length}`;
    timerValueEl.textContent = "TRAINING";

    const unlocked = collected === artifacts.length;
    exitStatusEl.textContent = unlocked ? "UNLOCKED" : "LOCKED";
    exitStatusEl.className = `stat-value ${unlocked ? "unlocked" : "locked"}`;
  }

  function circleRectCollide(cx, cy, cr, rect) {
    const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function movePlayer(dt) {
    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      pointerTarget = null;
      const inv = 1 / Math.hypot(dx, dy);
      dx *= inv;
      dy *= inv;
    } else if (pointerTarget) {
      const tx = pointerTarget.x - player.x;
      const ty = pointerTarget.y - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        dx = tx / dist;
        dy = ty / dist;
      } else {
        pointerTarget = null;
      }
    }

    const nextX = Math.max(player.r + 14, Math.min(WIDTH - player.r - 14, player.x + dx * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(nextX, player.y, player.r, w))) {
      player.x = nextX;
    }

    const nextY = Math.max(player.r + 14, Math.min(HEIGHT - player.r - 14, player.y + dy * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(player.x, nextY, player.r, w))) {
      player.y = nextY;
    }
  }

  function update(dt) {
    if (state !== "playing") return;

    movePlayer(dt);

    for (const artifact of artifacts) {
      if (!artifact.collected && Math.hypot(player.x - artifact.x, player.y - artifact.y) < player.r + artifact.r + 6) {
        artifact.collected = true;
        showFirstHint = false;
      }
    }

    const allCollected = artifacts.every((a) => a.collected);
    if (allCollected && circleRectCollide(player.x, player.y, player.r, exitDoor)) {
      updateHud();
      state = "won";
      overlayTitle.textContent = "Training Complete!";
      overlayDesc.textContent = "You recovered all stolen artifacts and escaped cleanly. Ready for live security!";
      startBtn.textContent = "Replay Training";
      overlay.classList.remove("hidden");
      return;
    }

    updateHud();
  }

  function drawBackground() {
    // Muted dark gallery floor
    ctx.fillStyle = "#0b111b";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Subtle marble tile grid
    ctx.strokeStyle = "rgba(147, 161, 184, 0.05)";
    ctx.lineWidth = 1;
    for (let x = 48; x < WIDTH; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 48; y < HEIGHT; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // Muted gallery border
    ctx.strokeStyle = "#1d283b";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, WIDTH - 10, HEIGHT - 10);

    // Low-contrast display walls / pedestals
    for (const wall of walls) {
      ctx.fillStyle = "#141d2c";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#223047";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();

    // Exit door (high contrast)
    const unlocked = artifacts.every((a) => a.collected);
    ctx.fillStyle = unlocked ? "rgba(61, 214, 140, 0.28)" : "rgba(242, 95, 92, 0.18)";
    ctx.fillRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);
    ctx.strokeStyle = unlocked ? "#3dd68c" : "#f25f5c";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);

    ctx.fillStyle = unlocked ? "#3dd68c" : "#f25f5c";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", exitDoor.x + exitDoor.w / 2, exitDoor.y + exitDoor.h / 2 + 4);

    // Inactive later-stage hazards (muted, dashed)
    for (const hazard of hazards) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(147, 161, 184, 0.28)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(hazard.x, hazard.y, hazard.r, 0, Math.PI * 2);
      ctx.fillStyle = "#1c2536";
      ctx.fill();
      ctx.strokeStyle = "#4b5b75";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#6c7d99";
      ctx.font = "bold 9px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(hazard.label, hazard.x, hazard.y + hazard.r + 22);
    }

    // Pointer target marker
    if (pointerTarget && state === "playing") {
      ctx.beginPath();
      ctx.arc(pointerTarget.x, pointerTarget.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(78, 168, 222, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // High-contrast stolen artifacts
    for (const artifact of artifacts) {
      if (artifact.collected) continue;
      ctx.beginPath();
      ctx.arc(artifact.x, artifact.y, artifact.r + 7, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 196, 81, 0.22)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(artifact.x, artifact.y, artifact.r, 0, Math.PI * 2);
      ctx.fillStyle = "#f5c451";
      ctx.fill();
      ctx.strokeStyle = "#fff6d6";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Short first-interaction hint (removed after first artifact is recovered)
    if (showFirstHint && state === "playing") {
      const first = artifacts[0];
      const boxW = 196;
      const boxH = 28;
      const boxX = first.x - boxW / 2;
      const boxY = first.y - 52;

      ctx.fillStyle = "rgba(20, 27, 38, 0.92)";
      ctx.strokeStyle = "#f5c451";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxW, boxH, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff6d6";
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Move here to recover artifact", first.x, boxY + 18);
    }

    // High-contrast player
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = "#4ea8de";
    ctx.fill();
    ctx.strokeStyle = "#e6f7ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0);
    lastTimestamp = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  startBtn.addEventListener("click", startGame);
  retryBtn.addEventListener("click", startGame);

  canvas.addEventListener("pointerdown", (e) => {
    pointerDown = true;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerReadoutEl.textContent = `Pointer: ${Math.round(pt.x)}, ${Math.round(pt.y)}`;
    if (state === "playing") {
      pointerTarget = pt;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerReadoutEl.textContent = `Pointer: ${Math.round(pt.x)}, ${Math.round(pt.y)}`;
    if (pointerDown && state === "playing") {
      pointerTarget = pt;
    }
  });

  window.addEventListener("pointerup", () => {
    pointerDown = false;
  });

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  resetGame();
  requestAnimationFrame(loop);
})();
