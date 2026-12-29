(() => {
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const startBtn = document.getElementById("start-btn");
  const nextBtn = document.getElementById("next-btn");
  const retryBtn = document.getElementById("retry-btn");
  const muteBtn = document.getElementById("mute-btn");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayDesc = document.getElementById("overlay-desc");
  const levelTitleEl = document.getElementById("level-title");
  const artifactsCountEl = document.getElementById("artifacts-count");
  const timerLabelEl = document.getElementById("timer-label");
  const timerValueEl = document.getElementById("timer-value");
  const exitStatusEl = document.getElementById("exit-status");
  const pointerReadoutEl = document.getElementById("pointer-readout");

  const WIDTH = canvas.width; // 960
  const HEIGHT = canvas.height; // 540
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const keys = new Set();

  const LEVELS = {
    1: {
      title: "Museum Escape · L1",
      timeLimit: null, // untimed training
      showFirstHint: true,
      initialStatus: "Recover all 3 artifacts before security returns",
      playerStart: { x: 84, y: HEIGHT / 2 },
      walls: [
        { x: 250, y: 95, w: 34, h: 140 },
        { x: 250, y: 315, w: 34, h: 130 },
        { x: 460, y: 185, w: 150, h: 30 },
        { x: 460, y: 325, w: 150, h: 30 },
        { x: 710, y: 100, w: 34, h: 130 },
        { x: 710, y: 310, w: 34, h: 130 }
      ],
      artifacts: [
        { id: "artifact-1", label: "Gold Mask", shape: { type: "circle", r: 12 }, reset: { x: 175, y: HEIGHT / 2, state: "idle" } },
        { id: "artifact-2", label: "Jade Seal", shape: { type: "circle", r: 12 }, reset: { x: 535, y: 110, state: "idle" } },
        { id: "artifact-3", label: "Sun Chalice", shape: { type: "circle", r: 12 }, reset: { x: 535, y: 430, state: "idle" } }
      ],
      exit: { id: "exit-door", label: "EXIT", shape: { type: "rect", w: 34, h: 88 }, reset: { x: WIDTH - 48, y: HEIGHT / 2 - 44, state: "idle" } },
      hazards: [
        { id: "hazard-guard", label: "GUARD (OFFLINE)", shape: { type: "circle", r: 15 }, reset: { x: 365, y: 165, state: "idle", active: false, vy: 0, minY: 165, maxY: 165 } },
        { id: "hazard-sensor", label: "SENSOR (OFFLINE)", shape: { type: "circle", r: 15 }, reset: { x: 660, y: 270, state: "idle", active: false, vy: 0, minY: 270, maxY: 270 } }
      ]
    },
    2: {
      title: "Museum Escape · L2",
      timeLimit: 32.0, // tuned medium challenge
      playerSpeed: 245,
      showFirstHint: false,
      initialStatus: "Level 2: Avoid moving guards and escape in 32s!",
      playerStart: { x: 72, y: HEIGHT / 2 },
      walls: [
        { x: 200, y: 70, w: 32, h: 160 },
        { x: 200, y: 310, w: 32, h: 160 },
        { x: 400, y: 140, w: 160, h: 30 },
        { x: 400, y: 370, w: 160, h: 30 },
        { x: 660, y: 70, w: 32, h: 150 },
        { x: 660, y: 320, w: 32, h: 150 }
      ],
      artifacts: [
        { id: "l2-art-1", label: "Ruby Idol", shape: { type: "circle", r: 12 }, reset: { x: 130, y: 95, state: "idle" } },
        { id: "l2-art-2", label: "Obsidian Tablet", shape: { type: "circle", r: 12 }, reset: { x: 480, y: 270, state: "idle" } },
        { id: "l2-art-3", label: "Silver Scepter", shape: { type: "circle", r: 12 }, reset: { x: 480, y: 465, state: "idle" } },
        { id: "l2-art-4", label: "Royal Crown", shape: { type: "circle", r: 12 }, reset: { x: 785, y: 95, state: "idle" } }
      ],
      exit: { id: "exit-door", label: "EXIT", shape: { type: "rect", w: 34, h: 88 }, reset: { x: WIDTH - 48, y: HEIGHT / 2 - 44, state: "idle" } },
      hazards: [
        { id: "l2-guard-1", label: "GUARD", shape: { type: "circle", r: 15 }, reset: { x: 310, y: 110, state: "idle", active: true, vy: 155, minY: 75, maxY: 465 } },
        { id: "l2-guard-2", label: "GUARD", shape: { type: "circle", r: 15 }, reset: { x: 605, y: 430, state: "idle", active: true, vy: -170, minY: 75, maxY: 465 } },
        { id: "l2-guard-3", label: "GUARD", shape: { type: "circle", r: 15 }, reset: { x: 785, y: 270, state: "idle", active: true, vy: 160, minY: 165, maxY: 465 } }
      ]
    }
  };

  let currentLevel = 1;
  let state = "ready"; // ready | playing | won | lost
  let elapsedTime = 0;
  let timeLeft = 0;
  let lastTimestamp = 0;

  let player = null;
  let walls = [];
  let artifacts = [];
  let exitDoor = null;
  let hazards = [];
  let showFirstHint = true;
  let statusMessage = "";
  let animTime = 0;
  let successPulse = 0;
  let invalidCueTimer = 0;
  let pointerTarget = null;
  let pointerPos = null;
  let pointerDown = false;
  let audioCtx = null;
  let isMuted = false;

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
  }

  function playCue(type) {
    if (isMuted || !audioCtx) return;
    const now = audioCtx.currentTime;
    const notes = type === "valid"
      ? [{ f: 523.25, t: 0, d: 0.07, w: "sine" }, { f: 659.25, t: 0.06, d: 0.09, w: "sine" }]
      : type === "warning"
        ? [{ f: 220, t: 0, d: 0.08, w: "triangle" }, { f: 175, t: 0.08, d: 0.1, w: "triangle" }]
        : [{ f: 523.25, t: 0, d: 0.08, w: "sine" }, { f: 659.25, t: 0.08, d: 0.08, w: "sine" }, { f: 783.99, t: 0.16, d: 0.14, w: "sine" }];

    for (const n of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = n.w;
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.08, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d);
    }
  }

  function toggleMute() {
    ensureAudio();
    isMuted = !isMuted;
    muteBtn.textContent = isMuted ? "Sound: OFF" : "Sound: ON";
  }

  function getCanvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(WIDTH, ((clientX - rect.left) / rect.width) * WIDTH)),
      y: Math.max(0, Math.min(HEIGHT, ((clientY - rect.top) / rect.height) * HEIGHT))
    };
  }

  function resetObjectFromBlueprint(bp) {
    return {
      id: bp.id,
      label: bp.label,
      shape: { ...bp.shape },
      x: bp.reset.x,
      y: bp.reset.y,
      state: bp.reset.state,
      active: bp.reset.active ?? true,
      vy: bp.reset.vy ?? 0,
      minY: bp.reset.minY ?? bp.reset.y,
      maxY: bp.reset.maxY ?? bp.reset.y,
      reset: { ...bp.reset }
    };
  }

  function clearHeldInputs() {
    keys.clear();
    pointerDown = false;
    pointerTarget = null;
  }

  function resetGame() {
    clearHeldInputs();
    const cfg = LEVELS[currentLevel];
    elapsedTime = 0;
    timeLeft = cfg.timeLimit ?? 0;
    showFirstHint = cfg.showFirstHint;
    statusMessage = cfg.initialStatus;
    successPulse = 0;
    invalidCueTimer = 0;
    player = { x: cfg.playerStart.x, y: cfg.playerStart.y, r: 14, speed: cfg.playerSpeed ?? 240 };

    walls = cfg.walls;
    artifacts = cfg.artifacts.map(resetObjectFromBlueprint);
    exitDoor = resetObjectFromBlueprint(cfg.exit);
    hazards = cfg.hazards.map(resetObjectFromBlueprint);

    nextBtn.classList.add("hidden");
    updateHud();
  }

  function startGame() {
    ensureAudio();
    resetGame();
    state = "playing";
    overlay.classList.add("hidden");
  }

  function updateHud() {
    const cfg = LEVELS[currentLevel];
    levelTitleEl.textContent = cfg.title;

    const collected = artifacts.filter((a) => a.state === "completed").length;
    artifactsCountEl.textContent = `${collected} / ${artifacts.length}`;

    if (cfg.timeLimit !== null) {
      timerLabelEl.textContent = "Security Returns";
      timerValueEl.textContent = `${Math.max(0, timeLeft).toFixed(1)}s`;
    } else {
      timerLabelEl.textContent = "Elapsed";
      timerValueEl.textContent = `${elapsedTime.toFixed(1)}s`;
    }

    const unlocked = collected === artifacts.length;
    exitStatusEl.textContent = exitDoor.state === "completed" ? "ESCAPED" : unlocked ? "UNLOCKED" : "LOCKED";
    exitStatusEl.className = `stat-value ${unlocked ? "unlocked" : "locked"}`;
  }

  function circleRectCollide(cx, cy, cr, rect) {
    const nearestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const nearestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nearestX;
    const dy = cy - nearestY;
    return dx * dx + dy * dy < cr * cr;
  }

  function pointInCircle(px, py, cx, cy, cr) {
    return Math.hypot(px - cx, py - cy) <= cr;
  }

  function pointInRect(px, py, rect) {
    return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
  }

  function getMoveInput() {
    let dx = 0;
    let dy = 0;
    if (keys.has("ArrowUp") || keys.has("KeyW")) dy -= 1;
    if (keys.has("ArrowDown") || keys.has("KeyS")) dy += 1;
    if (keys.has("ArrowLeft") || keys.has("KeyA")) dx -= 1;
    if (keys.has("ArrowRight") || keys.has("KeyD")) dx += 1;

    if (dx !== 0 || dy !== 0) {
      pointerTarget = null;
      const inv = 1 / Math.hypot(dx, dy);
      return { dx: dx * inv, dy: dy * inv };
    }

    if (pointerTarget) {
      const tx = pointerTarget.x - player.x;
      const ty = pointerTarget.y - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist > 6) {
        return { dx: tx / dist, dy: ty / dist };
      }
      pointerTarget = null;
    }

    return { dx: 0, dy: 0 };
  }

  function movePlayer(dt) {
    const { dx, dy } = getMoveInput();
    if (dx === 0 && dy === 0) return;

    const nextX = Math.max(player.r + 14, Math.min(WIDTH - player.r - 14, player.x + dx * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(nextX, player.y, player.r, w))) {
      player.x = nextX;
    }

    const nextY = Math.max(player.r + 14, Math.min(HEIGHT - player.r - 14, player.y + dy * player.speed * dt));
    if (!walls.some((w) => circleRectCollide(player.x, nextY, player.r, w))) {
      player.y = nextY;
    }
  }

  function endGame(result, title, description) {
    state = result;
    clearHeldInputs();
    overlayTitle.textContent = title;
    overlayDesc.textContent = description;
    startBtn.textContent = result === "won" && currentLevel === 1 ? "Replay L1" : "Play Again";

    if (result === "won" && currentLevel === 1 && LEVELS[2]) {
      nextBtn.classList.remove("hidden");
    } else {
      nextBtn.classList.add("hidden");
    }

    overlay.classList.remove("hidden");
  }

  function update(dt) {
    animTime += dt;
    if (successPulse > 0) successPulse = Math.max(0, successPulse - dt * 2.2);
    if (invalidCueTimer > 0) invalidCueTimer = Math.max(0, invalidCueTimer - dt);

    if (state !== "playing") return;

    const cfg = LEVELS[currentLevel];
    if (cfg.timeLimit !== null) {
      timeLeft -= dt;
      if (timeLeft <= 0) {
        timeLeft = 0;
        updateHud();
        playCue("warning");
        endGame("lost", "Security Returned!", "Time ran out before you could escape the gallery.");
        return;
      }
    } else {
      elapsedTime += dt;
    }

    movePlayer(dt);

    // Update active moving blockers (Level 2+)
    for (const hazard of hazards) {
      if (!hazard.active) continue;
      hazard.y += hazard.vy * dt;
      if (hazard.y <= hazard.minY) {
        hazard.y = hazard.minY;
        hazard.vy = Math.abs(hazard.vy);
      } else if (hazard.y >= hazard.maxY) {
        hazard.y = hazard.maxY;
        hazard.vy = -Math.abs(hazard.vy);
      }

      const dist = Math.hypot(player.x - hazard.x, player.y - hazard.y);
      if (dist <= player.r + hazard.shape.r - 2) {
        updateHud();
        playCue("warning");
        endGame("lost", "Spotted by Security!", "A patrolling guard intercepted you in the gallery.");
        return;
      }
    }

    for (const artifact of artifacts) {
      if (artifact.state === "completed") continue;

      const playerDist = Math.hypot(player.x - artifact.x, player.y - artifact.y);
      if (playerDist <= player.r + artifact.shape.r) {
        artifact.state = "completed";
        showFirstHint = false;
        successPulse = 1;
        playCue("valid");
        const remaining = artifacts.filter((a) => a.state !== "completed").length;
        statusMessage = remaining > 0
          ? `${artifact.label} recovered! ${remaining} remaining`
          : "All artifacts recovered! Reach the EXIT!";
        continue;
      }

      const isHovered = pointerPos && pointInCircle(pointerPos.x, pointerPos.y, artifact.x, artifact.y, artifact.shape.r + 10);
      const isTargeted = pointerTarget && pointInCircle(pointerTarget.x, pointerTarget.y, artifact.x, artifact.y, artifact.shape.r + 14);
      artifact.state = isHovered || isTargeted ? "selected" : "idle";
    }

    const allCollected = artifacts.every((a) => a.state === "completed");
    const exitRect = { x: exitDoor.x, y: exitDoor.y, w: exitDoor.shape.w, h: exitDoor.shape.h };
    const touchingExit = circleRectCollide(player.x, player.y, player.r, exitRect);

    if (allCollected && touchingExit && exitDoor.state !== "completed") {
      exitDoor.state = "completed";
      statusMessage = "Escape validated!";
      updateHud();
      playCue("complete");
      const summary = cfg.timeLimit !== null
        ? `You escaped Level ${currentLevel} with ${timeLeft.toFixed(1)}s to spare.`
        : `You recovered all ${artifacts.length} artifacts in ${elapsedTime.toFixed(1)}s.`;
      endGame("won", "Escape Successful!", summary);
      return;
    }

    if (!allCollected && touchingExit) {
      const remaining = artifacts.filter((a) => a.state !== "completed").length;
      statusMessage = `Exit locked! Recover ${remaining} more artifact${remaining > 1 ? "s" : ""}`;
      if (invalidCueTimer <= 0) playCue("warning");
      invalidCueTimer = 0.45;
    }

    const exitHovered = pointerPos && pointInRect(pointerPos.x, pointerPos.y, exitRect);
    exitDoor.state = allCollected || exitHovered ? "selected" : "idle";

    updateHud();
  }

  function drawBackground() {
    ctx.fillStyle = "#0b111b";
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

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

    ctx.strokeStyle = "#1d283b";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, WIDTH - 10, HEIGHT - 10);

    for (const wall of walls) {
      ctx.fillStyle = "#141d2c";
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = "#223047";
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }
  }

  function drawExitDoor() {
    const { x, y } = exitDoor;
    const { w, h } = exitDoor.shape;

    if (exitDoor.state === "completed") {
      ctx.fillStyle = "rgba(61, 214, 140, 0.45)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#aef5d0";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("DONE", x + w / 2, y + h / 2 + 4);
      return;
    }

    if (exitDoor.state === "selected") {
      ctx.fillStyle = "rgba(61, 214, 140, 0.28)";
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = "#3dd68c";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = "#3dd68c";
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", x + w / 2, y + h / 2 + 4);
      return;
    }

    ctx.fillStyle = "rgba(242, 95, 92, 0.18)";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#f25f5c";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "#f25f5c";
    ctx.font = "bold 10px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LOCK", x + w / 2, y + h / 2 + 4);
  }

  function drawArtifact(artifact) {
    const { x, y } = artifact;
    const { r } = artifact.shape;

    if (artifact.state === "completed") {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(61, 214, 140, 0.16)";
      ctx.fill();
      ctx.strokeStyle = "#3dd68c";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = "#3dd68c";
      ctx.font = "bold 13px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("✓", x, y + 5);
      return;
    }

    if (artifact.state === "selected") {
      ctx.beginPath();
      ctx.arc(x, y, r + 10, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(x, y, r + 2, 0, Math.PI * 2);
      ctx.fillStyle = "#ffd970";
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = "#fff6d6";
      ctx.font = "600 11px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(artifact.label, x, y + r + 22);
      return;
    }

    ctx.beginPath();
    ctx.arc(x, y, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(245, 196, 81, 0.2)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = "#f5c451";
    ctx.fill();
    ctx.strokeStyle = "#fff6d6";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    drawBackground();
    drawExitDoor();

    for (const hazard of hazards) {
      const r = hazard.shape.r;
      if (hazard.active) {
        // Mark the blocker's patrol lane before/as it moves
        ctx.save();
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(hazard.x, hazard.minY);
        ctx.lineTo(hazard.x, hazard.maxY);
        ctx.strokeStyle = "rgba(242, 95, 92, 0.32)";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, r + 12, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(242, 95, 92, 0.16)";
        ctx.fill();

        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#f25f5c";
        ctx.fill();
        ctx.strokeStyle = "#ffd1d0";
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, r + 10, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(147, 161, 184, 0.28)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#1c2536";
        ctx.fill();
        ctx.strokeStyle = "#4b5b75";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = "#6c7d99";
        ctx.font = "bold 9px Segoe UI, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(hazard.label, hazard.x, hazard.y + r + 22);
      }
    }

    if (pointerTarget && state === "playing") {
      ctx.beginPath();
      ctx.arc(pointerTarget.x, pointerTarget.y, 7, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(78, 168, 222, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    for (const artifact of artifacts) {
      drawArtifact(artifact);
    }

    if (showFirstHint && state === "playing") {
      const first = artifacts[0];
      const bob = prefersReducedMotion ? 0 : Math.sin(animTime * 4) * 3;
      const boxW = 196;
      const boxH = 28;
      const boxX = first.x - boxW / 2;
      const boxY = first.y - 52 + bob;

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

    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r, 0, Math.PI * 2);
    ctx.fillStyle = "#4ea8de";
    ctx.fill();
    ctx.strokeStyle = "#e6f7ff";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    if (successPulse > 0) {
      const expand = prefersReducedMotion ? 4 : (1 - successPulse) * 18;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.r + 4 + expand, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(61, 214, 140, ${successPulse})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    if (state === "playing" && statusMessage) {
      const shakeX = invalidCueTimer > 0 && !prefersReducedMotion ? Math.sin(animTime * 45) * 4 : 0;
      ctx.fillStyle = "rgba(15, 22, 33, 0.88)";
      ctx.strokeStyle = invalidCueTimer > 0 ? "#f25f5c" : "#2b3952";
      ctx.lineWidth = invalidCueTimer > 0 ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(18 + shakeX, 16, 360, 28, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = invalidCueTimer > 0 ? "#ffd1d0" : "#eef2f8";
      ctx.font = "600 12px Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(statusMessage, 30 + shakeX, 34);
    }
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0);
    lastTimestamp = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(loop);
  }

  startBtn.addEventListener("click", () => {
    if (state === "won" || state === "lost") {
      currentLevel = 1;
    }
    startGame();
  });
  retryBtn.addEventListener("click", startGame);
  muteBtn.addEventListener("click", toggleMute);
  nextBtn.addEventListener("click", () => {
    currentLevel = 2;
    startGame();
  });

  canvas.addEventListener("pointerdown", (e) => {
    ensureAudio();
    pointerDown = true;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerPos = pt;
    pointerReadoutEl.textContent = `Pointer: ${Math.round(pt.x)}, ${Math.round(pt.y)}`;
    if (state === "playing") {
      pointerTarget = pt;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const pt = getCanvasPoint(e.clientX, e.clientY);
    pointerPos = pt;
    pointerReadoutEl.textContent = `Pointer: ${Math.round(pt.x)}, ${Math.round(pt.y)}`;
    if (pointerDown && state === "playing") {
      pointerTarget = pt;
    }
  });

  window.addEventListener("pointerup", () => {
    pointerDown = false;
  });

  window.addEventListener("keydown", (e) => {
    ensureAudio();
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    if (e.code === "KeyM") {
      toggleMute();
      return;
    }
    if (e.code === "KeyR" || (e.code === "Enter" && state !== "playing")) {
      startGame();
      return;
    }
    keys.add(e.code);
  });

  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  window.addEventListener("blur", clearHeldInputs);

  resetGame();
  requestAnimationFrame(loop);
})();
