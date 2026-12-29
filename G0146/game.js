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
  const MISSION_TIME = 45.0;

  const keys = new Set();

  const walls = [
    { x: 190, y: 105, w: 36, h: 165 },
    { x: 190, y: 330, w: 36, h: 105 },
    { x: 390, y: 180, w: 180, h: 32 },
    { x: 390, y: 330, w: 180, h: 32 },
    { x: 710, y: 105, w: 36, h: 145 },
    { x: 710, y: 310, w: 36, h: 125 }
  ];

  const exitDoor = { x: WIDTH - 44, y: HEIGHT / 2 - 42, w: 32, h: 84 };

  let state = "ready"; // ready | playing | won | lost
  let timeLeft = MISSION_TIME;
  let lastTimestamp = 0;

  let player = null;
  let artifacts = [];
  let guards = [];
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
    timeLeft = MISSION_TIME;
    pointerTarget = null;
    player = { x: 68, y: HEIGHT / 2, r: 14, speed: 240 };

    artifacts = [
      { x: 115, y: 80, r: 11, collected: false, label: "Gold Mask" },
      { x: 480, y: 85, r: 11, collected: false, label: "Jade Seal" },
      { x: 480, y: 270, r: 11, collected: false, label: "Sun Chalice" },
      { x: 480, y: 455, r: 11, collected: false, label: "Star Astrolabe" },
      { x: 835, y: 95, r: 11, collected: false, label: "Royal Crown" }
    ];

    guards = [
      { x: 305, y: 100, r: 15, vy: 155, minY: 70, maxY: 470 },
      { x: 635, y: 440, r: 15, vy: -175, minY: 70, maxY: 470 },
      { x: 825, y: 270, r: 15, vy: 165, minY: 155, maxY: 465 }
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
    timerValueEl.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;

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

    const nextX = Math.max(player.r + 12, Math.min(WIDTH - player.r - 12, player.x + dx * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(nextX, player.y, player.r, w))) {
      player.x = nextX;
    }

    const nextY = Math.max(player.r + 12, Math.min(HEIGHT - player.r - 12, player.y + dy * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(player.x, nextY, player.r, w))) {
      player.y = nextY;
    }
  }

  function endGame(result, title, description) {
    state = result;
    overlayTitle.textContent = title;
    overlayDesc.textContent = description;
    startBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
  }

  function update(dt) {
    if (state !== "playing") return;

    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      endGame("lost", "Security Returned!", "Time ran out before you could escape the gallery.");
      return;
    }

    movePlayer(dt);

    for (const guard of guards) {
      guard.y += guard.vy * dt;
      if (guard.y <= guard.minY) {
        guard.y = guard.minY;
        guard.vy = Math.abs(guard.vy);
      } else if (guard.y >= guard.maxY) {
        guard.y = guard.maxY;
        guard.vy = -Math.abs(guard.vy);
      }

      const dist = Math.hypot(player.x - guard.x, player.y - guard.y);
      if (dist < player.r + guard.r - 2) {
        updateHud();
        endGame("lost", "Spotted by Security!", "A patrolling guard intercepted you in the gallery.");
        return;
      }
    }

    for (const artifact of artifacts) {
      if (!artifact.collected && Math.hypot(player.x - artifact.x, player.y - artifact.y) < player.r + artifact.r + 4) {
        artifact.collected = true;
      }
    }

    const allCollected = artifacts.every((a) => a.collected);
    if (allCollected && circleRectCollide(player.x, player.y, player.r, exitDoor)) {
      updateHud();
      endGame("won", "Escape Successful!", `You recovered all 5 artifacts with ${timeLeft.toFixed(1)}s to spare.`);
      return;
    }

    updateHud();
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);

    // Gallery floor grid
    ctx.fillStyle = "#0e1520";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.04)";
    ctx.lineWidth = 1;
    for (let x = 40; x < WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, HEIGHT);
      ctx.stroke();
    }
    for (let y = 40; y < HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(WIDTH, y);
      ctx.stroke();
    }

    // Outer gallery border
    ctx.strokeStyle = "#2b3952";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, WIDTH - 8, HEIGHT - 8);

    // Exit door
    const unlocked = artifacts.every((a) => a.collected);
    ctx.fillStyle = unlocked ? "rgba(61, 214, 140, 0.25)" : "rgba(242, 95, 92, 0.2)";
    ctx.fillRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);
    ctx.strokeStyle = unlocked ? "#3dd68c" : "#f25f5c";
    ctx.lineWidth = 2;
    ctx.strokeRect(exitDoor.x, exitDoor.y, exitDoor.w, exitDoor.h);

    ctx.fillStyle = unlocked ? "#3dd68c" : "#f25f5c";
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", exitDoor.x + exitDoor.w / 2, exitDoor.y + exitDoor.h / 2 + 4);

    // Display walls / pillars
    for (const wall of walls) {
      ctx.fillStyle = "#1f2a3d";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#394b69";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }

    // Pointer target marker
    if (pointerTarget && state === "playing") {
      ctx.beginPath();
      ctx.arc(pointerTarget.x, pointerTarget.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(78, 168, 222, 0.7)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Artifacts
    for (const artifact of artifacts) {
      if (artifact.collected) continue;
      ctx.beginPath();
      ctx.arc(artifact.x, artifact.y, artifact.r + 5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(245, 196, 81, 0.18)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(artifact.x, artifact.y, artifact.r, 0, Math.PI * 2);
      ctx.fillStyle = "#f5c451";
      ctx.fill();
      ctx.strokeStyle = "#fff1c2";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Guards
    for (const guard of guards) {
      ctx.beginPath();
      ctx.arc(guard.x, guard.y, guard.r + 12, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(242, 95, 92, 0.14)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(guard.x, guard.y, guard.r, 0, Math.PI * 2);
      ctx.fillStyle = "#f25f5c";
      ctx.fill();
      ctx.strokeStyle = "#ffd1d0";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Player
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = "#4ea8de";
    ctx.fill();
    ctx.strokeStyle = "#d9f0ff";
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
