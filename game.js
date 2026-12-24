const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const badgeLevelEl = document.getElementById("badge-level");
const levelTitleEl = document.getElementById("level-title");
const survivorCountEl = document.getElementById("survivor-count");
const timerValueEl = document.getElementById("timer-value");
const scoreValueEl = document.getElementById("score-value");
const healthFillEl = document.getElementById("health-fill");
const safetyBannerEl = document.getElementById("safety-banner");
const level1StatsEl = document.getElementById("level1-stats");
const winStatsEl = document.getElementById("win-stats");
const gameoverTitleEl = document.getElementById("gameover-title");
const gameoverDescEl = document.getElementById("gameover-desc");

const overlayStart = document.getElementById("overlay-start");
const overlayPause = document.getElementById("overlay-pause");
const overlayLevelComplete = document.getElementById("overlay-level-complete");
const overlayWin = document.getElementById("overlay-win");
const overlayGameOver = document.getElementById("overlay-gameover");

const btnStart = document.getElementById("btn-start");
const btnResume = document.getElementById("btn-resume");
const btnRestartPause = document.getElementById("btn-restart-pause");
const btnNextLevel = document.getElementById("btn-next-level");
const btnReplayWin = document.getElementById("btn-replay-win");
const btnReplayFail = document.getElementById("btn-replay-fail");
const btnMute = document.getElementById("btn-mute");

const WIDTH = canvas.width;
const HEIGHT = canvas.height;
const RESCUE_RADIUS = 46;

// --- Web Audio API Sound & Music ---
let audioCtx = null;
let isMuted = false;
let bgmInterval = null;

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
}

function playTone(freq, duration, type = "sine", vol = 0.12) {
  if (isMuted || !audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playRescueSound() {
  playTone(523.25, 0.12, "triangle", 0.15);
  setTimeout(() => playTone(659.25, 0.14, "triangle", 0.15), 80);
  setTimeout(() => playTone(783.99, 0.2, "triangle", 0.15), 160);
}

function playHitSound() {
  playTone(130, 0.22, "sawtooth", 0.18);
  setTimeout(() => playTone(90, 0.25, "square", 0.14), 70);
}

function playWinSound() {
  [523, 659, 784, 1046].forEach((f, i) => {
    setTimeout(() => playTone(f, 0.22, "triangle", 0.15), i * 110);
  });
}

function startBGM() {
  if (bgmInterval) clearInterval(bgmInterval);
  const notes = [220, 261.63, 293.66, 261.63, 196, 246.94, 261.63, 220];
  let step = 0;
  bgmInterval = setInterval(() => {
    if (state === "playing" && !isMuted && audioCtx) {
      playTone(notes[step % notes.length], 0.28, "sine", 0.035);
      step++;
    }
  }, 420);
}

btnMute.addEventListener("click", () => {
  isMuted = !isMuted;
  btnMute.textContent = isMuted ? "🔇" : "🔊";
});

// --- Level Definitions ---
const LEVELS = {
  1: {
    name: "Basic Earthquake Response",
    timeLimit: null, // Unlimited
    safetyTip:
      "Safety Tip: Locate all 2 survivors with Spacebar, then head to the green SAFE ZONE!",
    playerStart: { x: 95, y: HEIGHT - 60 },
    safeZone: { x: 35, y: HEIGHT - 105, w: 120, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Interior rooms
      { x: 260, y: 20, w: 18, h: 170 },
      { x: 260, y: 260, w: 18, h: 130 },
      { x: 260, y: 390, w: 200, h: 18 },
      { x: 540, y: 20, w: 18, h: 220 },
      { x: 540, y: 310, w: 18, h: 120 },
      // Simple rubble
      { x: 120, y: 140, w: 56, h: 36, type: "rubble" },
      { x: 380, y: 150, w: 64, h: 36, type: "rubble" },
      { x: 640, y: 200, w: 52, h: 40, type: "rubble" },
    ],
    movingWalls: [],
    survivors: [
      { x: 135, y: 75 },
      { x: 690, y: 90 },
    ],
    debrisRate: 2.3,
    quakeInterval: 999,
  },
  2: {
    name: "Advanced Emergency Response",
    timeLimit: 75,
    safetyTip:
      "Warning: Shifting walls & falling debris! Rescue all 3 survivors and reach the SAFE ZONE before time runs out!",
    playerStart: { x: 80, y: HEIGHT - 60 },
    safeZone: { x: 30, y: HEIGHT - 105, w: 110, h: 75 },
    walls: [
      { x: 0, y: 0, w: WIDTH, h: 20 },
      { x: 0, y: 0, w: 20, h: HEIGHT },
      { x: WIDTH - 20, y: 0, w: 20, h: HEIGHT },
      { x: 0, y: HEIGHT - 20, w: WIDTH, h: 20 },
      // Interior structure
      { x: 220, y: 20, w: 18, h: 150 },
      { x: 220, y: 250, w: 18, h: 160 },
      { x: 420, y: 130, w: 18, h: 240 },
      { x: 420, y: 440, w: 18, h: 80 },
      { x: 600, y: 20, w: 18, h: 190 },
      { x: 600, y: 300, w: 18, h: 120 },
      // Rubble
      { x: 100, y: 180, w: 50, h: 36, type: "rubble" },
      { x: 300, y: 90, w: 56, h: 36, type: "rubble" },
      { x: 300, y: 340, w: 56, h: 36, type: "rubble" },
      { x: 500, y: 220, w: 48, h: 48, type: "rubble" },
      { x: 680, y: 160, w: 54, h: 36, type: "rubble" },
    ],
    movingWalls: [
      // Shifting stage geometry
      { x: 220, y: 170, w: 18, h: 80, axis: "y", base: 170, range: 45, speed: 1.8 },
      { x: 460, y: 370, w: 90, h: 18, axis: "x", base: 460, range: 65, speed: 2.1 },
    ],
    survivors: [
      { x: 120, y: 75 },
      { x: 330, y: 220 },
      { x: 710, y: 80 },
    ],
    debrisRate: 1.25,
    quakeInterval: 7.5,
  },
};

const CRACKS = [
  { x: 90, y: 410, len: 45, angle: 0.4 },
  { x: 200, y: 200, len: 55, angle: -0.5 },
  { x: 340, y: 90, len: 40, angle: 0.8 },
  { x: 470, y: 330, len: 50, angle: -0.3 },
  { x: 660, y: 110, len: 45, angle: 0.6 },
  { x: 690, y: 340, len: 50, angle: -0.7 },
];

const keys = {};
let state = "start"; // "start" | "playing" | "paused" | "levelcomplete" | "win" | "gameover"
let currentLevel = 1;
let score = 0;
let lastTime = 0;
let timeRemaining = null;
let spawnTimer = 0;
let quakeTimer = 0;
let shakeTimer = 0;
let moveTime = 0;

let player;
let survivors;
let walls;
let movingWalls;
let safeZone;
let fallingObjects;
let floatingTexts;

function loadLevel(lvlNum) {
  currentLevel = lvlNum;
  const cfg = LEVELS[lvlNum];

  badgeLevelEl.textContent = `LEVEL ${lvlNum}`;
  levelTitleEl.textContent = cfg.name;
  safetyBannerEl.innerHTML = cfg.safetyTip;

  player = {
    x: cfg.playerStart.x,
    y: cfg.playerStart.y,
    radius: 14,
    speed: 215,
    health: 100,
    maxHealth: 100,
    invulnTimer: 0,
    facing: "right",
    walkCycle: 0,
    isMoving: false,
  };

  walls = cfg.walls.map((w) => ({ ...w }));
  movingWalls = cfg.movingWalls.map((mw) => ({ ...mw }));
  safeZone = { ...cfg.safeZone };
  const survivorStyles = [
    { shirt: "#38bdf8", hair: "#1e293b", label: "Maya" },
    { shirt: "#a855f7", hair: "#78350f", label: "Liam" },
    { shirt: "#ec4899", hair: "#0f172a", label: "Noah" },
  ];
  survivors = cfg.survivors.map((s, idx) => {
    const style = survivorStyles[idx % survivorStyles.length];
    return {
      id: idx + 1,
      x: s.x,
      y: s.y,
      radius: 14,
      rescued: false,
      pulse: idx * 1.2,
      shirt: style.shirt,
      hair: style.hair,
      label: style.label,
    };
  });

  fallingObjects = [];
  floatingTexts = [];
  timeRemaining = cfg.timeLimit;
  spawnTimer = 1.2;
  quakeTimer = cfg.quakeInterval;
  shakeTimer = 0;
  moveTime = 0;

  updateHUD();
}

function updateHUD() {
  const rescuedCount = survivors.filter((s) => s.rescued).length;
  survivorCountEl.textContent = `${rescuedCount} / ${survivors.length}`;
  scoreValueEl.textContent = score;

  if (timeRemaining === null) {
    timerValueEl.textContent = "∞";
    timerValueEl.style.color = "#38bdf8";
  } else {
    timerValueEl.textContent = `${Math.ceil(timeRemaining)}s`;
    timerValueEl.style.color = timeRemaining <= 15 ? "#f87171" : "#fbbf24";
  }

  const pct = Math.max(0, (player.health / player.maxHealth) * 100);
  healthFillEl.style.width = `${pct}%`;
  healthFillEl.style.backgroundColor =
    pct > 50 ? "#22c55e" : pct > 25 ? "#f59e0b" : "#ef4444";
}

function showOverlay(target) {
  [
    overlayStart,
    overlayPause,
    overlayLevelComplete,
    overlayWin,
    overlayGameOver,
  ].forEach((el) => el.classList.remove("active"));
  if (target) target.classList.add("active");
}

function startGame(lvl = 1) {
  initAudio();
  startBGM();
  if (lvl === 1) score = 0;
  loadLevel(lvl);
  state = "playing";
  showOverlay(null);
}

function togglePause() {
  if (state === "playing") {
    state = "paused";
    showOverlay(overlayPause);
  } else if (state === "paused") {
    state = "playing";
    showOverlay(null);
  }
}

function circleRectCollide(cx, cy, cr, rect) {
  const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
  const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy < cr * cr;
}

function allObstacles() {
  return [...walls, ...movingWalls];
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
    player.isMoving = true;
    player.walkCycle += dt * 12;
    if (Math.abs(dx) >= Math.abs(dy)) {
      player.facing = dx > 0 ? "right" : "left";
    } else {
      player.facing = dy > 0 ? "down" : "up";
    }
  } else {
    player.isMoving = false;
    player.walkCycle = 0;
  }

  const obstacles = allObstacles();

  const nextX = player.x + dx * player.speed * dt;
  if (!obstacles.some((w) => circleRectCollide(nextX, player.y, player.radius, w))) {
    player.x = Math.max(player.radius, Math.min(WIDTH - player.radius, nextX));
  }

  const nextY = player.y + dy * player.speed * dt;
  if (!obstacles.some((w) => circleRectCollide(player.x, nextY, player.radius, w))) {
    player.y = Math.max(player.radius, Math.min(HEIGHT - player.radius, nextY));
  }
}

function spawnFallingObject() {
  const obstacles = allObstacles();
  for (let attempt = 0; attempt < 15; attempt++) {
    const x = 45 + Math.random() * (WIDTH - 90);
    const y = 45 + Math.random() * (HEIGHT - 90);
    const radius = 16 + Math.random() * 8;
    const blocked = obstacles.some((w) => circleRectCollide(x, y, radius, w));
    if (!blocked) {
      fallingObjects.push({
        x,
        y,
        radius,
        warningTime: currentLevel === 1 ? 1.25 : 0.95,
        timer: currentLevel === 1 ? 1.25 : 0.95,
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
        score += 100;
        playRescueSound();
        floatingTexts.push({
          x: s.x,
          y: s.y - 20,
          text: "+100 Rescued!",
          color: "#34d399",
          timer: 1.0,
        });
        updateHUD();
        return;
      }
    }
  }
}

function triggerGameOver(title, desc) {
  state = "gameover";
  playHitSound();
  gameoverTitleEl.textContent = title;
  gameoverDescEl.textContent = desc;
  showOverlay(overlayGameOver);
}

function update(dt) {
  if (state !== "playing") return;

  const cfg = LEVELS[currentLevel];
  moveTime += dt;

  if (timeRemaining !== null) {
    timeRemaining -= dt;
    if (timeRemaining <= 0) {
      timeRemaining = 0;
      updateHUD();
      triggerGameOver(
        "Time Expired!",
        "The countdown reached zero before you reached the Safe Zone."
      );
      return;
    }
    updateHUD();
  }

  if (player.invulnTimer > 0) player.invulnTimer -= dt;
  if (shakeTimer > 0) shakeTimer -= dt;

  // Periodic earthquake tremors in Level 2
  quakeTimer -= dt;
  if (quakeTimer <= 0) {
    shakeTimer = 0.6;
    quakeTimer = cfg.quakeInterval;
    playTone(75, 0.35, "sawtooth", 0.08);
  }

  // Update moving walls (Level 2)
  for (const mw of movingWalls) {
    const offset = Math.sin(moveTime * mw.speed) * mw.range;
    if (mw.axis === "x") mw.x = mw.base + offset;
    else mw.y = mw.base + offset;
  }

  movePlayer(dt);

  for (const s of survivors) {
    s.pulse += dt * 4;
  }

  // Check if all survivors rescued AND player reached Safe Zone
  const allRescued = survivors.every((s) => s.rescued);
  if (allRescued && circleRectCollide(player.x, player.y, player.radius, safeZone)) {
    const timeBonus = timeRemaining ? Math.ceil(timeRemaining) * 5 : 50;
    score += timeBonus;
    playWinSound();
    updateHUD();

    if (currentLevel === 1) {
      state = "levelcomplete";
      level1StatsEl.textContent = `Score: ${score} • Health: ${player.health}%`;
      showOverlay(overlayLevelComplete);
    } else {
      state = "win";
      winStatsEl.textContent = `Final Score: ${score} • Remaining Time: ${Math.ceil(timeRemaining)}s`;
      showOverlay(overlayWin);
    }
    return;
  }

  // Spawn falling debris
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnFallingObject();
    spawnTimer = cfg.debrisRate + Math.random() * 0.6;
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
          player.invulnTimer = 0.85;
          shakeTimer = 0.25;
          playHitSound();
          floatingTexts.push({
            x: player.x,
            y: player.y - 22,
            text: "-25 HP",
            color: "#f87171",
            timer: 0.9,
          });
          updateHUD();

          if (player.health <= 0) {
            triggerGameOver(
              "Injured by Debris!",
              "Watch for the red warning circles on the floor before debris drops."
            );
            return;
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
    const mag = 6 * Math.min(1, shakeTimer / 0.25);
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }

  // City Ground & Sidewalks
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Asphalt City Roads (horizontal & vertical avenues)
  ctx.fillStyle = "#0f172a";
  ctx.fillRect(20, 210, WIDTH - 40, 56);
  ctx.fillRect(340, 20, 64, HEIGHT - 40);

  // Dashed road lane markings
  ctx.strokeStyle = "#eab308";
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.moveTo(20, 238);
  ctx.lineTo(WIDTH - 20, 238);
  ctx.moveTo(372, 20);
  ctx.lineTo(372, HEIGHT - 20);
  ctx.stroke();
  ctx.setLineDash([]);

  // Subtle sidewalk/tile grid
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

  // Earthquake ground cracks (jagged fault lines)
  ctx.strokeStyle = "#020617";
  ctx.lineWidth = 2.5;
  for (const c of CRACKS) {
    const midX = c.x + Math.cos(c.angle) * (c.len * 0.5) + 4;
    const midY = c.y + Math.sin(c.angle) * (c.len * 0.5) - 4;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(midX, midY);
    ctx.lineTo(
      c.x + Math.cos(c.angle) * c.len,
      c.y + Math.sin(c.angle) * c.len
    );
    ctx.stroke();
  }

  // Safe Zone
  const allRescued = survivors.every((s) => s.rescued);
  ctx.fillStyle = allRescued
    ? "rgba(34, 197, 94, 0.28)"
    : "rgba(34, 197, 94, 0.12)";
  ctx.fillRect(safeZone.x, safeZone.y, safeZone.w, safeZone.h);
  ctx.strokeStyle = allRescued ? "#4ade80" : "#16a34a";
  ctx.lineWidth = allRescued ? 3 : 2;
  ctx.setLineDash([6, 4]);
  ctx.strokeRect(safeZone.x, safeZone.y, safeZone.w, safeZone.h);
  ctx.setLineDash([]);

  ctx.fillStyle = allRescued ? "#4ade80" : "#86efac";
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(
    "SAFE ZONE",
    safeZone.x + safeZone.w / 2,
    safeZone.y + safeZone.h / 2 + 4
  );

  // Buildings, Walls & Damaged House Rubble
  for (const w of walls) {
    if (w.type === "rubble") {
      // Damaged house / rubble block
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#ea580c";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
      // Roof/debris detail
      ctx.fillStyle = "#475569";
      ctx.fillRect(w.x + 4, w.y + 4, w.w - 8, 6);
    } else {
      ctx.fillStyle = "#334155";
      ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
  }

  // Moving Walls (Level 2)
  for (const mw of movingWalls) {
    ctx.fillStyle = "#b45309";
    ctx.fillRect(mw.x, mw.y, mw.w, mw.h);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2;
    ctx.strokeRect(mw.x, mw.y, mw.w, mw.h);
  }

  // Falling objects
  for (const obj of fallingObjects) {
    if (!obj.impacted) {
      const progress = 1 - obj.timer / obj.warningTime;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(239, 68, 68, ${0.15 + progress * 0.28})`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ef4444";
      ctx.stroke();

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

  // Survivors (Distinct 2D characters with waving animations & rescue status)
  for (const s of survivors) {
    const bob = Math.sin(s.pulse) * 2;
    const wave = Math.sin(s.pulse * 1.8) * 5;

    if (!s.rescued) {
      const pulseR = s.radius + 7 + Math.sin(s.pulse) * 4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, pulseR, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(s.x, s.y + bob);

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 10, 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fill();

    // Waving arms
    ctx.strokeStyle = "#fed7aa";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-14, s.rescued ? 4 : -6 + wave);
    ctx.moveTo(8, 0);
    ctx.lineTo(14, s.rescued ? 4 : -6 - wave);
    ctx.stroke();

    // Body (distinct shirt color)
    ctx.beginPath();
    ctx.roundRect(-8, -3, 16, 13, 4);
    ctx.fillStyle = s.rescued ? "#22c55e" : s.shirt;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#f8fafc";
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(0, -8, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#fed7aa";
    ctx.fill();

    // Hair
    ctx.beginPath();
    ctx.arc(0, -10, 7, Math.PI, 0);
    ctx.fillStyle = s.hair;
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(-3, -8, 2, 2);
    ctx.fillRect(1, -8, 2, 2);

    ctx.restore();

    // Rescue Status / Prompt
    if (s.rescued) {
      ctx.fillStyle = "#4ade80";
      ctx.font = "bold 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RESCUED ✓", s.x, s.y - 22);
    } else {
      const dist = Math.hypot(player.x - s.x, player.y - s.y);
      if (dist <= RESCUE_RADIUS) {
        ctx.fillStyle = "#0f172a";
        ctx.fillRect(s.x - 46, s.y - 40, 92, 20);
        ctx.strokeStyle = "#fbbf24";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(s.x - 46, s.y - 40, 92, 20);
        ctx.fillStyle = "#fbbf24";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("[Space] Rescue", s.x, s.y - 26);
      } else {
        ctx.fillStyle = "#bae6fd";
        ctx.font = "bold 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${s.label}: HELP!`, s.x, s.y - 22);
      }
    }
  }

  // Player (2D Rescue Worker Sprite with directional facing & walk animation)
  const blink =
    player.invulnTimer > 0 && Math.floor(player.invulnTimer * 16) % 2 === 0;
  if (!blink) {
    const bob = player.isMoving ? Math.sin(player.walkCycle) * 2 : 0;
    const step = player.isMoving ? Math.sin(player.walkCycle) * 3 : 0;

    ctx.save();
    ctx.translate(player.x, player.y + bob);

    // Shadow
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 11, 5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
    ctx.fill();

    // Boots
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(-7, 7 + step * 0.5, 5, 5);
    ctx.fillRect(2, 7 - step * 0.5, 5, 5);

    // High-vis rescue jacket
    ctx.beginPath();
    ctx.roundRect(-10, -4, 20, 14, 5);
    ctx.fillStyle = "#ea580c";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fed7aa";
    ctx.stroke();

    // Reflective vest stripe
    ctx.fillStyle = "#fde047";
    ctx.fillRect(-9, 1, 18, 3);

    // Head
    ctx.beginPath();
    ctx.arc(0, -8, 8, 0, Math.PI * 2);
    ctx.fillStyle = "#fed7aa";
    ctx.fill();

    // Hard hat / rescue helmet
    ctx.beginPath();
    ctx.arc(0, -10, 9, Math.PI, 0);
    ctx.fillStyle = "#facc15";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();

    // Directional eyes & headlamp
    ctx.fillStyle = "#0f172a";
    if (player.facing === "down") {
      ctx.fillRect(-4, -8, 2, 3);
      ctx.fillRect(2, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(-3, -15, 6, 3);
    } else if (player.facing === "up") {
      ctx.fillStyle = "#eab308";
      ctx.fillRect(-5, -13, 10, 3);
    } else if (player.facing === "left") {
      ctx.fillRect(-5, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(-8, -14, 4, 3);
    } else {
      ctx.fillRect(3, -8, 2, 3);
      ctx.fillStyle = "#e0f2fe";
      ctx.fillRect(4, -14, 4, 3);
    }

    ctx.restore();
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

  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) tryRescue();
  } else if (e.code === "KeyP" && !e.repeat) {
    togglePause();
  } else if (e.code === "KeyR" && !e.repeat) {
    if (state === "playing" || state === "paused" || state === "gameover") {
      startGame(currentLevel);
    }
  }
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

btnStart.addEventListener("click", () => startGame(1));
btnResume.addEventListener("click", togglePause);
btnRestartPause.addEventListener("click", () => startGame(currentLevel));
btnNextLevel.addEventListener("click", () => startGame(2));
btnReplayWin.addEventListener("click", () => startGame(1));
btnReplayFail.addEventListener("click", () => startGame(currentLevel));

loadLevel(1);
requestAnimationFrame(loop);
