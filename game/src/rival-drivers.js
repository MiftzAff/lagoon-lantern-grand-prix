// rival-drivers.js — seven harbour rivals with personalities: each
// follows a racing line with its own offset, brakes for curvature,
// drifts the hairpins, uses items, and rubber-bands just enough
// that the pack stays a race instead of a parade.

import { sampleAt } from "./track-geometry.js";
import { kartSpeed } from "./kart-physics.js";

export const DRIVERS = [
  { name: "YOU", color: "#ffcf3f", accent: "#20304a", number: 7, skill: 1 },
  { name: "Momo", color: "#ff5470", accent: "#ffffff", number: 3, skill: 0.99 },
  { name: "Tika", color: "#2fd4c4", accent: "#123a3a", number: 5, skill: 0.97 },
  { name: "Bimo", color: "#57c8ff", accent: "#0d2b45", number: 9, skill: 0.96 },
  { name: "Sari", color: "#b78bff", accent: "#2c1650", number: 4, skill: 0.95 },
  { name: "Raka", color: "#ff8a3d", accent: "#4a2103", number: 8, skill: 0.94 },
  { name: "Nia", color: "#7be495", accent: "#0f3a1e", number: 6, skill: 0.93 },
  { name: "Joko", color: "#f2f2f2", accent: "#c22e4a", number: 2, skill: 0.92 },
];

// Each rival keeps a favourite lateral offset and a mistake clock.
export function makeRivalBrain(index, random = Math.random) {
  return {
    offset: [-46, 30, -18, 52, -58, 14, 40][index % 7],
    aggression: 0.75 + random() * 0.5,
    nextMistakeAt: 6 + random() * 14,
    mistakeUntil: 0,
    itemAt: 0,
    pierFan: index % 3 === 0,
  };
}

function angleDelta(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Returns the same control shape the player's keyboard produces.
export function rivalControls(kart, brain, race, now) {
  const samples = race.samples;
  const speed = kartSpeed(kart);
  const lookAhead = 26 + speed * 0.085;
  // Racing line: swing wide before a bend, clip the apex inside it.
  const ahead = sampleAt(samples, kart.sampleIndex + lookAhead);
  const apexPull = Math.max(-58, Math.min(58, -ahead.curve * 150));
  let targetOffset = brain.offset * 0.55 + apexPull;
  // Brave rivals cut across the pier when it lines up.
  if (brain.pierFan) {
    const frac = kart.sampleIndex / samples.length;
    if (frac > 0.30 && frac < 0.36) targetOffset = -86;
  }
  const target = {
    x: ahead.x + -Math.sin(ahead.angle) * targetOffset,
    y: ahead.y + Math.cos(ahead.angle) * targetOffset,
  };
  const wantAngle = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steerError = angleDelta(wantAngle, kart.angle);
  const steer = Math.max(-1, Math.min(1, steerError * 2.4));

  // Corner speed from curvature ahead; skill sets the bravery.
  const driver = DRIVERS.find((d) => d.name === kart.name) ?? DRIVERS[1];
  let cornerLimit = 1;
  for (const probe of [18, 34, 52]) {
    const curve = Math.abs(sampleAt(samples, kart.sampleIndex + probe).curve);
    cornerLimit = Math.min(cornerLimit, 1.08 - curve * 1.55);
  }
  cornerLimit = Math.max(0.42, Math.min(1, cornerLimit)) *
    (0.9 + driver.skill * 0.14);

  // Rubber band: quietly help trailers, quietly tax a runaway leader.
  const leader = race.karts[0];
  const gap = (leader?.progress ?? kart.progress) - kart.progress;
  const band = Math.max(-0.045, Math.min(0.075, gap / 2600));
  const desired = race.topSpeed * cornerLimit * (1 + band);

  // Occasional human wobble: lift off and run wide for a moment.
  if (now > brain.nextMistakeAt) {
    brain.mistakeUntil = now + 0.7;
    brain.nextMistakeAt = now + 9 + race.random() * 16;
  }
  const wobbling = now < brain.mistakeUntil;

  const throttle = speed < desired && !wobbling ? 1 : 0;
  const brake = speed > desired * 1.16 ? 1 : 0;
  const driftHeld = Math.abs(ahead.curve) > 0.34 && speed > 250 &&
    Math.abs(steer) > 0.45 && brain.aggression > 0.85;

  // Items: fire with intent, not the instant the roulette stops.
  let useItemNow = false;
  if (kart.item && now >= kart.itemRollUntil) {
    if (!brain.itemAt) brain.itemAt = now + 0.8 + race.random() * 2.4;
    if (now >= brain.itemAt) {
      useItemNow = true;
      brain.itemAt = 0;
    }
  } else {
    brain.itemAt = 0;
  }

  return { throttle, brake, steer, driftHeld, useItemNow };
}
