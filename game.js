const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const startButton = document.getElementById("start");
const healthEl = document.getElementById("health");
const ammoEl = document.getElementById("ammo");
const comboEl = document.getElementById("combo");
const scoreEl = document.getElementById("score");

const state = {
  running: false,
  keys: new Set(),
  mouse: { x: canvas.width / 2, y: canvas.height / 2, down: false },
  player: {
    x: canvas.width / 2,
    y: canvas.height / 2,
    radius: 14,
    speed: 3.2,
    health: 100,
    maxHealth: 100,
    ammo: 24,
    maxAmmo: 24,
    reloadCooldown: 0,
    dashCooldown: 0,
    invincible: 0,
  },
  bullets: [],
  enemies: [],
  particles: [],
  spawnTimer: 0,
  score: 0,
  combo: 1,
  comboTimer: 0,
};

const settings = {
  enemySpawnInterval: 70,
  enemySpeed: 1.2,
  bulletSpeed: 8,
  bulletLife: 80,
  comboDecay: 120,
};

function resetGame() {
  state.player.x = canvas.width / 2;
  state.player.y = canvas.height / 2;
  state.player.health = state.player.maxHealth;
  state.player.ammo = state.player.maxAmmo;
  state.player.reloadCooldown = 0;
  state.player.dashCooldown = 0;
  state.player.invincible = 0;
  state.bullets = [];
  state.enemies = [];
  state.particles = [];
  state.spawnTimer = 0;
  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
}

function spawnEnemy() {
  const edge = Math.floor(Math.random() * 4);
  const padding = 30;
  let x = 0;
  let y = 0;
  if (edge === 0) {
    x = Math.random() * canvas.width;
    y = -padding;
  } else if (edge === 1) {
    x = canvas.width + padding;
    y = Math.random() * canvas.height;
  } else if (edge === 2) {
    x = Math.random() * canvas.width;
    y = canvas.height + padding;
  } else {
    x = -padding;
    y = Math.random() * canvas.height;
  }
  state.enemies.push({ x, y, radius: 14, health: 2 + Math.random() * 2 });
}

function addParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 4,
      vy: (Math.random() - 0.5) * 4,
      life: 30 + Math.random() * 20,
      color,
    });
  }
}

function shoot() {
  if (state.player.reloadCooldown > 0 || state.player.ammo <= 0) {
    return;
  }
  const angle = Math.atan2(state.mouse.y - state.player.y, state.mouse.x - state.player.x);
  state.bullets.push({
    x: state.player.x + Math.cos(angle) * state.player.radius,
    y: state.player.y + Math.sin(angle) * state.player.radius,
    vx: Math.cos(angle) * settings.bulletSpeed,
    vy: Math.sin(angle) * settings.bulletSpeed,
    life: settings.bulletLife,
  });
  state.player.ammo -= 1;
  addParticles(state.player.x, state.player.y, "#ffd166", 6);
}

function reload() {
  if (state.player.reloadCooldown > 0 || state.player.ammo === state.player.maxAmmo) {
    return;
  }
  state.player.reloadCooldown = 45;
}

function dash() {
  if (state.player.dashCooldown > 0) {
    return;
  }
  state.player.dashCooldown = 90;
  state.player.invincible = 20;
  state.player.x += (state.mouse.x - state.player.x) * 0.2;
  state.player.y += (state.mouse.y - state.player.y) * 0.2;
  addParticles(state.player.x, state.player.y, "#4cc9f0", 18);
}

function updatePlayer() {
  const { player } = state;
  const direction = { x: 0, y: 0 };
  if (state.keys.has("w")) direction.y -= 1;
  if (state.keys.has("s")) direction.y += 1;
  if (state.keys.has("a")) direction.x -= 1;
  if (state.keys.has("d")) direction.x += 1;
  const length = Math.hypot(direction.x, direction.y) || 1;
  player.x += (direction.x / length) * player.speed;
  player.y += (direction.y / length) * player.speed;
  player.x = Math.max(player.radius, Math.min(canvas.width - player.radius, player.x));
  player.y = Math.max(player.radius, Math.min(canvas.height - player.radius, player.y));

  if (player.reloadCooldown > 0) {
    player.reloadCooldown -= 1;
    if (player.reloadCooldown === 0) {
      player.ammo = player.maxAmmo;
    }
  }

  if (player.dashCooldown > 0) {
    player.dashCooldown -= 1;
  }

  if (player.invincible > 0) {
    player.invincible -= 1;
  }

  if (state.mouse.down) {
    shoot();
  }
}

function updateBullets() {
  state.bullets.forEach((bullet) => {
    bullet.x += bullet.vx;
    bullet.y += bullet.vy;
    bullet.life -= 1;
  });
  state.bullets = state.bullets.filter((bullet) => bullet.life > 0);
}

function updateEnemies() {
  state.spawnTimer -= 1;
  if (state.spawnTimer <= 0) {
    spawnEnemy();
    state.spawnTimer = Math.max(
      settings.enemySpawnInterval - Math.min(30, Math.floor(state.score / 200)),
      30,
    );
  }

  state.enemies.forEach((enemy) => {
    const angle = Math.atan2(state.player.y - enemy.y, state.player.x - enemy.x);
    enemy.x += Math.cos(angle) * settings.enemySpeed;
    enemy.y += Math.sin(angle) * settings.enemySpeed;
  });
}

function handleCollisions() {
  let kills = 0;
  state.bullets.forEach((bullet) => {
    state.enemies.forEach((enemy) => {
      const distance = Math.hypot(bullet.x - enemy.x, bullet.y - enemy.y);
      if (distance < enemy.radius) {
        enemy.health -= 1;
        bullet.life = 0;
        addParticles(enemy.x, enemy.y, "#ff3366", 10);
        if (enemy.health <= 0) {
          kills += 1;
        }
      }
    });
  });

  state.enemies = state.enemies.filter((enemy) => enemy.health > 0);

  state.enemies.forEach((enemy) => {
    const distance = Math.hypot(state.player.x - enemy.x, state.player.y - enemy.y);
    if (distance < state.player.radius + enemy.radius) {
      if (state.player.invincible === 0) {
        state.player.health = Math.max(0, state.player.health - 15);
        state.player.invincible = 25;
        state.combo = 1;
        state.comboTimer = 0;
        addParticles(state.player.x, state.player.y, "#f94144", 20);
      }
      enemy.x += (enemy.x - state.player.x) * 0.1;
      enemy.y += (enemy.y - state.player.y) * 0.1;
    }
  });

  return kills;
}

function updateCombo() {
  state.comboTimer += 1;
  if (state.comboTimer > settings.comboDecay) {
    state.combo = 1;
  }
}

function updateParticles() {
  state.particles.forEach((particle) => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life -= 1;
  });
  state.particles = state.particles.filter((particle) => particle.life > 0);
}

function tallyScore(kills) {
  if (kills > 0) {
    state.combo = Math.min(8, state.combo + kills);
    state.comboTimer = 0;
    state.score += kills * 50 * state.combo;
  }
}

function drawArena() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "rgba(255, 51, 102, 0.2)";
  ctx.lineWidth = 2;
  for (let x = 0; x < canvas.width; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 80) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

function drawPlayer() {
  const { player } = state;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = player.invincible > 0 ? "#4cc9f0" : "#f9c74f";
  ctx.beginPath();
  ctx.arc(0, 0, player.radius, 0, Math.PI * 2);
  ctx.fill();

  const angle = Math.atan2(state.mouse.y - player.y, state.mouse.x - player.x);
  ctx.strokeStyle = "#ff3366";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(angle) * 24, Math.sin(angle) * 24);
  ctx.stroke();
  ctx.restore();
}

function drawBullets() {
  ctx.fillStyle = "#ffd166";
  state.bullets.forEach((bullet) => {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, 3, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawEnemies() {
  state.enemies.forEach((enemy) => {
    ctx.fillStyle = "#f94144";
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#f9c74f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(enemy.x, enemy.y, enemy.radius + 4, 0, Math.PI * 2 * (enemy.health / 4));
    ctx.stroke();
  });
}

function drawParticles() {
  state.particles.forEach((particle) => {
    ctx.fillStyle = particle.color;
    ctx.globalAlpha = Math.max(0, particle.life / 50);
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, 2, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function updateHud() {
  healthEl.textContent = state.player.health;
  ammoEl.textContent = state.player.reloadCooldown > 0 ? "..." : state.player.ammo;
  comboEl.textContent = `x${state.combo}`;
  scoreEl.textContent = state.score;
}

function gameLoop() {
  if (!state.running) return;

  updatePlayer();
  updateBullets();
  updateEnemies();
  const kills = handleCollisions();
  tallyScore(kills);
  updateCombo();
  updateParticles();

  drawArena();
  drawParticles();
  drawPlayer();
  drawBullets();
  drawEnemies();

  updateHud();

  if (state.player.health <= 0) {
    overlay.classList.remove("hidden");
    overlay.querySelector("h1").textContent = "Has caído";
    overlay.querySelector("p").textContent = `Puntuación final: ${state.score}. Pulsa jugar para reiniciar.`;
    state.running = false;
    return;
  }

  requestAnimationFrame(gameLoop);
}

window.addEventListener("keydown", (event) => {
  state.keys.add(event.key.toLowerCase());
  if (event.key.toLowerCase() === "r") {
    reload();
  }
  if (event.key.toLowerCase() === "shift") {
    dash();
  }
});

window.addEventListener("keyup", (event) => {
  state.keys.delete(event.key.toLowerCase());
});

canvas.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse.x = event.clientX - rect.left;
  state.mouse.y = event.clientY - rect.top;
});

canvas.addEventListener("mousedown", () => {
  state.mouse.down = true;
});

canvas.addEventListener("mouseup", () => {
  state.mouse.down = false;
});

startButton.addEventListener("click", () => {
  resetGame();
  overlay.classList.add("hidden");
  state.running = true;
  requestAnimationFrame(gameLoop);
});

overlay.addEventListener("click", () => {
  if (!state.running) {
    startButton.click();
  }
});

updateHud();
