const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const survivorCountEl = document.getElementById("survivor-count");
const healthFillEl = document.getElementById("health-fill");
const winStatsEl = document.getElementById("win-stats");

const overlayStart = document.getElementById("overlay-start");
const overlayWin = document.getElementById("overlay-win");
const overlayGameOver = document.getElementById("overlay-gameover");

const btnStart = document.getElementById("btn-start");
const btnReplayWin = document.getElementById("btn-replay-win");
const btnReplayFail = document.getElementById("btn-replay-fail");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const RESCUE_RADIUS = 46;

// Small damaged building layout: outer walls, interior partitions with doorways, and rubble
const WALLS = [
  // Outer walls (with entrance gap at bottom-left)
  { x: 0, y: 0, w: WIDTH, h: 20 },
  { x: 0, y: 0, w: 20, h: HEIGHT },
  { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
  { x: 0, y: HEIGHT - 20, w: 70, h: 20 },
  { x: 150, y: HEIGHT - 20, w: WIDTH - 150, h: 20 },

  // Interior room dividers (with doorways)
  { x: 260, y: 20, w: 18, h: 170 },
  { x: 260, y: 260, w: 18, h: 130 },
  { x: 260, y: 390, w: 200, h: 18 },
  { x: 540, y: 20, w: 18, h: 220 },
  { x: 540, y: 310, w: 18, h: 120 },

  // Small rubble / damaged furniture obstacles
  { x: 110, y: 120, w: 56, h: 36, type: "rubble" },
  { x: 130, y: 310, w: 48, h: 48, type: "rubble" },
  { x: 370, y: 140, w: 64, h: 36, type: "rubble" },
  { x: 390, y: 260, w: 44, h: 44, type: "rubble" },
  { x: 640, y: 190, w: 52, h: 40, type: "rubble" },
  { x: 630, y: 410, w: 60, h: 36, type: "rubble" },
];

// Decorative floor cracks
const CRACKS = [
  { x: 90, y: 430, len: 45, angle: 0.4 },
  { x: 200, y: 200, len: 55, angle: -0.5 },
  { x: 340, y: 90, len: 40, angle: 0.8 },
  { x: 470, y: 330, len: 50, angle: -0.3 },
  { x: 660, y: 110, len: 45, angle: 0.6 },
  { x: 690, y: 340, len: 50, angle: -0.7 },
];

const keys = {};
let state = "start"; // "start" | "playing" | "win" | "gameover"
let lastTime = 0;
let elapsedTime = 0;
let spawnTimer = 0;
let shakeTimer = 0;

let player;
let survivors;
let fallingObjects;
let floatingTexts;

function resetGame() {
  player = {
    x: 110,
    y: HEIGHT - 55,
    radius: 14,
    speed: 210,
    health: 100,
    maxHealth: 100,
    invulnTimer: 0,
  };

  survivors = [
    { id: 1, x: 140, y: 80, radius: 14, rescued: false, pulse: 0 },
    { id: 2, x: 690, y: 95, radius: 14, rescued: false, pulse: 1.5 },
  ];

  fallingObjects = [];
  floatingTexts = [];
  elapsedTime = 0;
  spawnTimer = 1.2;
  shakeTimer = 0;

  updateHUD();
}

function updateHUD() {
  const rescuedCount = survivors.filter((s) => s.rescued).length;
  survivorCountEl.textContent = `${rescuedCount} / ${survivors.length}`;

  const pct = Math.max(0, (player.health / player.maxHealth) * 100);
  healthFillEl.style.width = `${pct}%`;
  healthFillEl.style.backgroundColor =
    pct > 50 ? "#22c55e" : pct > 25 ? "#f59e0b" : "#ef4444";
}

function showOverlay(target) {
  overlayStart.classList.remove("active");
  overlayWin.classList.remove("active");
  overlayGameOver.classList.remove("active");
  if (target) target.classList.add("active");
}

function startGame() {
  resetGame();
  state = "playing";
  showOverlay(null);
}

function circleRectCollide(cx, cy, cr, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < cr * cr;
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;

  if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
  if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
  if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
  if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
  }

  const nextX = player.x + dx * player.speed * dt;
  if (!WALLS.some((w) => circleRectCollide(nextX, player.y, player.radius, w))) {
    player.x = Math.max(player.radius, Math.min(WIDTH - player.radius, nextX));
  }

  const nextY = player.y + dy * player.speed * dt;
  if (!WALLS.some((w) => circleRectCollide(player.x, nextY, player.radius, w))) {
    player.y = Math.max(player.radius, Math.min(HEIGHT - player.radius, nextY));
  }
}

function spawnFallingObject() {
  // Pick a random spot inside the building that isn't inside a wall
  for (let attempt = 0; attempt < 15; attempt++) {
    const x = 45 + Math.random() * (WIDTH - 90);
    const y = 45 + Math.random() * (HEIGHT - 90);
    const radius = 16 + Math.random() * 8;
    const blocked = WALLS.some((w) => circleRectCollide(x, y, radius, w));
    if (!blocked) {
      fallingObjects.push({
        x,
        y,
        radius,
        warningTime: 1.15,
        timer: 1.15,
        impacted: false,
        fadeTimer: 0.35,
      });
      return;
    }
  }
}

function tryRescue() {
  if (state !== "playing") return;

  for (const s of survivors) {
    if (!s.rescued) {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (dist <= RESCUE_RADIUS) {
        s.rescued = true;
        floatingTexts.push({
          x: s.x,
          y: s.y - 20,
          text: "Rescued!",
          color: "#34d399",
          timer: 1.0,
        });
        updateHUD();

        if (survivors.every((item) => item.rescued)) {
          state = "win";
          winStatsEl.textContent = `Time: ${elapsedTime.toFixed(1)}s • Remaining Health: ${player.health}%`;
          showOverlay(overlayWin);
        }
        return;
      }
    }
  }
}

function update(dt) {
  if (state !== "playing") return;

  elapsedTime += dt;
  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (shakeTimer > 0) shakeTimer -= dt;

  movePlayer(dt);

  // Update survivor pulse
  for (const s of survivors) {
    s.pulse += dt * 4;
  }

  // Spawn falling debris periodically (gentle pace for Easy difficulty)
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnFallingObject();
    spawnTimer = 1.6 + Math.random() * 0.9;
  }

  // Update falling objects
  for (let i = fallingObjects.length - 1; i >= 0; i--) {
    const obj = fallingObjects[i];
    if (!obj.impacted) {
      obj.timer -= dt;
      if (obj.timer <= 0) {
        obj.impacted = true;
        const dist = Math.hypot(player.x - obj.x, player.y - obj.y);
        if (dist < obj.radius + player.radius - 2 && player.invulnTimer <= 0) {
          player.health = Math.max(0, player.health - 25);
          player.invulnTimer = 0.8;
          shakeTimer = 0.25;
          floatingTexts.push({
            x: player.x,
            y: player.y - 22,
            text: "-25 HP",
            color: "#f87171",
            timer: 0.9,
          });
          updateHUD();

          if (player.health <= 0) {
            state = "gameover";
            showOverlay(overlayGameOver);
          }
        }
      }
    } else {
      obj.fadeTimer -= dt;
      if (obj.fadeTimer <= 0) {
        fallingObjects.splice(i, 1);
      }
    }
  }

  // Update floating texts
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 28 * dt;
    ft.timer -= dt;
    if (ft.timer <= 0) floatingTexts.splice(i, 1);
  }
}

function draw() {
  ctx.save();
  if (shakeTimer > 0) {
    const mag = 5 * (shakeTimer / 0.25);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // Floor
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Subtle floor grid
  ctx.strokeStyle = "#263348";
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += 40) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  // Floor cracks
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  for (const c of CRACKS) {
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(
      c.x + Math.cos(c.angle) * c.len,
      c.y + Math.sin(c.angle) * c.len
    );
    ctx.stroke();
  }

  // Entrance label
  ctx.fillStyle = "#64748b";
  ctx.font = "bold 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("ENTRANCE", 110, HEIGHT - 6);

  // Walls & Rubble
  for (const w of WALLS) {
    if (w.type === "rubble") {
      ctx.fillStyle = "#475569";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    } else {
      ctx.fillStyle = "#334155";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
  }

  // Falling objects (warning shadows & debris)
  for (const obj of fallingObjects) {
    if (!obj.impacted) {
      const progress = 1 - obj.timer / obj.warningTime;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + progress * 0.25})`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ef4444";
      ctx.stroke();

      // Shrinking inner ring
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius * (1 - progress), 0, Math.PI * 2);
      ctx.strokeStyle = "#fca5a5";
      ctx.stroke();
    } else {
      const alpha = obj.fadeTimer / 0.35;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius * 0.85, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(148, 163, 184, ${alpha})`;
      ctx.fill();
    }
  }

  // Survivors
  for (const s of survivors) {
    if (s.rescued) continue;

    // Pulsing rescue ring
    const pulseR = s.radius + 6 + Math.sin(s.pulse) * 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, pulseR, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Survivor body
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#38bdf8";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#e0f2fe";
    ctx.stroke();

    // Prompt if player is nearby
    const dist = Math.hypot(player.x - s.x, player.y - s.y);
    if (dist <= RESCUE_RADIUS) {
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(s.x - 36, s.y - 38, 72, 20);
      ctx.strokeStyle = "#fbbf24";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(s.x - 36, s.y - 38, 72, 20);
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("[E] Rescue", s.x, s.y - 24);
    } else {
      ctx.fillStyle = "#bae6fd";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("HELP!", s.x, s.y - 22);
    }
  }

  // Player
  const blink =
    player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#fef3c7";
    ctx.stroke();
  }

  // Floating texts
  for (const ft of floatingTexts) {
    ctx.fillStyle = ft.color;
    ctx.font = "bold 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
  }

  ctx.restore();
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyE" && !e.repeat) {
    tryRescue();
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

btnStart.addEventListener("click", startGame);
btnReplayWin.addEventListener("click", startGame);
btnReplayFail.addEventListener("click", startGame);

resetGame();
requestAnimationFrame(loop);
