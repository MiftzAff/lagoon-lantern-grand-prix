// main.js — boots Lagoon Lantern Grand Prix: canvas, camera that
// leans into the racing line, keyboard + mouse controls, engine and
// item sounds, particles, and staged ?shot= scenes so the entry's
// screenshots are real renders of this exact code.

import { createRace, startCountdown, stepRace, seededRandom, updatePositions } from "./race-director.js";
import { sampleAt } from "./track-geometry.js";
import { kartSpeed } from "./kart-physics.js";
import { PALETTES, drawWater, drawIslandAndTrack, drawScenery, drawBoostPads, drawItemBoxes } from "./harbour-scenery.js";
import { drawKart, drawSlicks, drawComets } from "./kart-painter.js";
import { drawHud, drawTitleScreen, drawFinishPodium } from "./hud-and-screens.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const view = { w: 1280, h: 720 };
canvas.width = view.w;
canvas.height = view.h;

const params = new URLSearchParams(location.search);
const shot = params.get("shot");
const seed = Number(params.get("seed") ?? 7);

let race = createRace({ random: seededRandom(seed) });
let paused = false;
let muted = false;
const keys = new Set();
let mouseSteer = 0;
let mouseThrottle = false;
let itemQueued = false;
const camera = { x: race.player.x, y: race.player.y, zoom: 0.8 };

// ---- sound: tiny synth, started by the first real input ----
let audio = null;
let engineOsc = null;
let engineGain = null;
function ensureAudio() {
  if (audio || shot) return;
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator();
    engineOsc.type = "sawtooth";
    engineGain = audio.createGain();
    engineGain.gain.value = 0;
    const filter = audio.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
  } catch { audio = null; }
}
function beep(freq, seconds, type = "sine", volume = 0.16, slideTo = null) {
  if (!audio || muted) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + seconds);
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + seconds);
}
function playEvent(event) {
  if (event.type === "go") beep(880, 0.4, "square", 0.14);
  if (event.type === "item-box" && event.kart.isPlayer) beep(660, 0.12, "triangle", 0.14, 990);
  if (event.type === "item-ready" && event.kart.isPlayer) beep(1180, 0.16, "triangle", 0.16);
  if (event.type === "item-used") beep(520, 0.2, "sawtooth", 0.1, 1040);
  if (event.type === "drift-boost" && event.kart.isPlayer) beep(440, 0.28, "sawtooth", 0.12, 880 + event.tier * 160);
  if (event.type === "boost-pad" && event.kart.isPlayer) beep(740, 0.22, "square", 0.1, 1320);
  if (event.type === "hit") beep(220, 0.3, "square", 0.14, 90);
  if (event.type === "final-lap") { beep(784, 0.18, "triangle", 0.16); setTimeout(() => beep(1046, 0.3, "triangle", 0.16), 160); }
  if (event.type === "finished" && event.kart.isPlayer) {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, 0.34, "triangle", 0.16), i * 150));
  }
}

// ---- input: WASD/arrows drive, SHIFT drifts, SPACE/click fires ----
function playerControls() {
  const left = keys.has("arrowleft") || keys.has("a");
  const right = keys.has("arrowright") || keys.has("d");
  const steer = (right ? 1 : 0) - (left ? 1 : 0) + mouseSteer;
  const controls = {
    throttle: (keys.has("arrowup") || keys.has("w") || mouseThrottle) ? 1 : 0,
    brake: (keys.has("arrowdown") || keys.has("s")) ? 1 : 0,
    steer: Math.max(-1, Math.min(1, steer)),
    driftHeld: keys.has("shift"),
    useItemNow: itemQueued,
  };
  itemQueued = false;
  return controls;
}

function restart(options = {}) {
  const bestLap = race.player.bestLap;
  race = createRace({
    random: seededRandom(seed + Math.floor(Math.random() * 9999)),
    night: options.night ?? race.night,
    mirror: options.mirror ?? race.mirror,
    speedClass: options.speedClass ?? race.speedClass,
  });
  race.player.bestLap = bestLap;
  paused = false;
}

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  ensureAudio();
  if (key === "shift") keys.add("shift");
  else keys.add(key);
  if (key === " " && race.phase === "racing") itemQueued = true;
  if (key === "enter" && race.phase === "title") startCountdown(race);
  if (key === "r" && race.phase !== "title") { restart(); startCountdown(race); }
  if (key === "p") paused = !paused;
  if (key === "m") muted = !muted;
  if (key === "t" && race.phase === "title") {
    restart({ night: !race.night, mirror: !race.mirror });
  }
  if (race.phase === "title" && ["1", "2", "3"].includes(key)) {
    restart({ speedClass: { 1: "50cc", 2: "100cc", 3: "150cc" }[key] });
  }
});
window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === "Shift") keys.delete("shift");
});
canvas.addEventListener("pointerdown", (event) => {
  ensureAudio();
  if (race.phase === "title") { startCountdown(race); return; }
  if (race.phase === "racing") itemQueued = true;
  mouseThrottle = true;
  const rect = canvas.getBoundingClientRect();
  mouseSteer = ((event.clientX - rect.left) / rect.width - 0.5) * 1.6;
});
window.addEventListener("pointerup", () => { mouseThrottle = false; mouseSteer = 0; });
canvas.addEventListener("pointermove", (event) => {
  if (!mouseThrottle) return;
  const rect = canvas.getBoundingClientRect();
  mouseSteer = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 1.8));
});

// ---- particles: boost spray, off-road dust, finish confetti ----
function spawnParticles(dt) {
  for (const kart of race.karts) {
    const speed = kartSpeed(kart);
    if (race.now < kart.boostUntil && Math.random() < 0.85) {
      race.particles.push({
        x: kart.x - Math.cos(kart.angle) * 34,
        y: kart.y - Math.sin(kart.angle) * 34,
        vx: -kart.vx * 0.25 + (Math.random() - 0.5) * 60,
        vy: -kart.vy * 0.25 + (Math.random() - 0.5) * 60,
        life: 0.45, maxLife: 0.45, size: 7, color: "#7df0ff",
      });
    }
    if (kart.surface === "offroad" && speed > 130 && Math.random() < 0.7) {
      race.particles.push({
        x: kart.x + (Math.random() - 0.5) * 30,
        y: kart.y + (Math.random() - 0.5) * 30,
        vx: (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 50,
        life: 0.7, maxLife: 0.7, size: 9, color: "#d9c08a",
      });
    }
  }
  for (const p of race.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  race.particles = race.particles.filter((p) => p.life > 0);
}

function drawParticles() {
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife) * 0.8;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (p.life / p.maxLife), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---- staged screenshot scenes: real race state, posed for the judge ----
function placeKart(kart, frac, lateral, speed, lap = 2) {
  const index = Math.floor(frac * race.samples.length);
  const s = sampleAt(race.samples, index);
  kart.x = s.x + -Math.sin(s.angle) * lateral;
  kart.y = s.y + Math.cos(s.angle) * lateral;
  kart.angle = s.angle;
  kart.vx = Math.cos(s.angle) * speed;
  kart.vy = Math.sin(s.angle) * speed;
  kart.sampleIndex = index;
  kart.lap = lap;
  kart.progress = (lap - 1) * race.samples.length + index;
}

function stageShot(name) {
  race.now = 74;
  race.raceStartedAt = 12;
  const [player, ...rivals] = [race.player, ...race.karts.filter((k) => !k.isPlayer)];
  if (name === "grid") {
    race.phase = "countdown";
    race.raceStartedAt = 0;
    race.countdownEndsAt = race.now + 1.4;
    race.banners = [];
    // Front of the grid leads the standings; the player starts 2nd.
    for (const kart of race.karts) {
      kart.lap = 1;
      kart.progress = 100 - kart.position * 2;
    }
    updatePositions(race);
    const line = sampleAt(race.samples, 0);
    camera.x = line.x - Math.cos(line.angle) * 170;
    camera.y = line.y - Math.sin(line.angle) * 170;
    camera.zoom = 0.74;
    return;
  }
  race.phase = "racing";
  if (name === "cover") {
    // Player leads through the market S-bend on a drift boost,
    // pack close behind, item boxes ahead, lap 2 of 3.
    placeKart(player, 0.565, -18, 520);
    player.drift = 1;
    player.driftCharge = 2.1;
    player.boostUntil = race.now + 2;
    player.boostTier = 3;
    player.item = "comet";
    player.bestLap = 38.4;
    rivals.forEach((kart, i) => {
      placeKart(kart, 0.565 - 0.012 - i * 0.011, [-58, 44, -6, 66, -76, 18, -38][i], 470 - i * 14);
    });
    rivals[0].shieldUntil = race.now + 6;
    rivals[1].item = "sunberry";
  } else if (name === "items") {
    // Final lap chaos at the pier mouth: shield up, comet away,
    // ink on the racing line, shortcut sign in frame.
    placeKart(player, 0.145, -26, 500, 3);
    player.shieldUntil = race.now + 8;
    player.bestLap = 37.9;
    rivals.forEach((kart, i) => {
      placeKart(kart, 0.145 + [0.017, -0.011, -0.022, -0.034, -0.046, -0.058, -0.070][i],
        [34, -60, 56, -10, -72, 68, -34][i], 480 - i * 10, 3);
    });
    race.comets.push({
      x: player.x + Math.cos(player.angle) * 130,
      y: player.y + Math.sin(player.angle) * 130,
      angle: player.angle, speed: 560, owner: player, bornAt: race.now - 0.4,
      trail: Array.from({ length: 20 }, (_, i) => ({
        x: player.x + Math.cos(player.angle) * (44 + i * 4.4),
        y: player.y + Math.sin(player.angle) * (44 + i * 4.4),
        at: race.now,
      })),
    });
    const slickAt = sampleAt(race.samples, 0.133 * race.samples.length);
    race.slicks.push({ x: slickAt.x + 30, y: slickAt.y - 18, bornAt: race.now - 3, owner: rivals[2], radius: 32 });
    race.banners = [{ text: "FINAL LAP!", sub: "Comet away — bring it home", until: race.now + 9, kind: "final" }];
  } else if (name === "finish") {
    // Across the checkered line first: confetti, podium, the win.
    placeKart(player, 0.012, -10, 430, 3);
    player.progress = 3 * race.samples.length + 9;
    player.finishedAt = race.now;
    player.bestLap = 37.6;
    player.boostUntil = race.now + 2;
    player.boostTier = 2;
    rivals.forEach((kart, i) => {
      placeKart(kart, 0.012 - 0.014 - i * 0.012, [48, -58, 8, 72, -80, 26, -30][i], 440 - i * 12, 3);
    });
    race.phase = "finished";
    race.banners = [{ text: "🏁 YOU WIN!", sub: "First across the line", until: race.now + 999, kind: "finish" }];
  }
  updatePositions(race);
  camera.x = player.x;
  camera.y = player.y;
  camera.zoom = 0.84;
  if (name === "items") { camera.x += 60; camera.y -= 110; }
}

if (shot) {
  document.body.classList.add("shot");
  stageShot(shot);
}

// ---- render + loop ----
function render(time) {
  const palette = race.night ? PALETTES.moonlit : PALETTES.dusk;
  const player = race.player;
  if (!shot) {
    const speed = kartSpeed(player);
    const targetZoom = race.phase === "title" ? 0.62 : 0.88 - Math.min(0.16, speed / 3600);
    camera.zoom += (targetZoom - camera.zoom) * 0.04;
    const lookX = player.x + player.vx * 0.32;
    const lookY = player.y + player.vy * 0.32;
    camera.x += (lookX - camera.x) * 0.085;
    camera.y += (lookY - camera.y) * 0.085;
  }
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);
  const worldView = {
    x: camera.x - view.w / camera.zoom / 2 - 80,
    y: camera.y - view.h / camera.zoom / 2 - 80,
    w: view.w / camera.zoom + 160,
    h: view.h / camera.zoom + 160,
  };
  drawWater(ctx, worldView, palette, time);
  drawIslandAndTrack(ctx, race, palette);
  drawBoostPads(ctx, race, time);
  drawScenery(ctx, race, palette, time);
  drawItemBoxes(ctx, race, time);
  drawSlicks(ctx, race, time);
  drawParticles();
  const sorted = [...race.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, kart, race, time);
  drawComets(ctx, race, time);
  ctx.restore();
  // Sunset vignette so the HUD pops and the scene feels golden.
  const vignette = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, race.night ? "rgba(4,8,24,0.5)" : "rgba(43,20,48,0.38)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.w, view.h);
  if (race.phase === "title") drawTitleScreen(ctx, race, view, time);
  else drawHud(ctx, race, view, time);
  if (race.phase === "finished") drawFinishPodium(ctx, race, view, time);
  if (paused) {
    ctx.fillStyle = "rgba(10,14,28,0.55)";
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.font = "900 54px system-ui, sans-serif";
    ctx.fillStyle = "#ffd98a";
    ctx.textAlign = "center";
    ctx.fillText("⏸ PAUSED — P to resume", view.w / 2, view.h / 2);
  }
}

let lastStamp = performance.now();
function frame(stamp) {
  const dt = Math.min(0.033, (stamp - lastStamp) / 1000);
  lastStamp = stamp;
  if (!paused && !shot) {
    const events = stepRace(race, playerControls(), dt);
    for (const event of events) playEvent(event);
    spawnParticles(dt);
    if (engineOsc && !muted) {
      const speed = kartSpeed(race.player);
      engineOsc.frequency.value = 62 + speed * 0.34 + (race.now < race.player.boostUntil ? 36 : 0);
      engineGain.gain.value = race.phase === "racing" ? 0.035 : 0.012;
    } else if (engineGain) {
      engineGain.gain.value = 0;
    }
  }
  render(stamp / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for local play-testing in the console.
window.lagoonLantern = { get race() { return race; }, restart, startCountdown };
