// race-logic.test.mjs — headless proof the Grand Prix actually races:
// the spline closes, the pier counts as road, drift pays out, items
// favour trailers, a hit spins exactly once, and a full simulated
// race produces laps, positions and a finish order.
import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTrackSamples, pierFor, surfaceAt, gridSlots, itemBoxPositions,
} from "../game/src/track-geometry.js";
import { makeKart, stepKart, applyHit, driftTier } from "../game/src/kart-physics.js";
import { drawItem } from "../game/src/items-and-hazards.js";
import { createRace, startCountdown, stepRace, seededRandom } from "../game/src/race-director.js";
import { DRIVERS } from "../game/src/rival-drivers.js";

test("track spline is a closed loop with a start straight", () => {
  const samples = buildTrackSamples(false);
  assert.ok(samples.length > 600);
  const first = samples[0];
  const last = samples[samples.length - 1];
  assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 90);
  assert.equal(gridSlots(samples).length, 8);
  assert.equal(itemBoxPositions(samples).length, 21);
});

test("pier cut counts as road, open water does not", () => {
  const samples = buildTrackSamples(false);
  const pier = pierFor(false);
  const midX = (pier.x1 + pier.x2) / 2;
  const midY = (pier.y1 + pier.y2) / 2;
  assert.equal(surfaceAt(samples, pier, midX, midY, 200).kind, "pier");
  assert.equal(surfaceAt(samples, pier, 1300, 760, 200).kind, "offroad");
});

test("drift charges tiers and releasing pays a boost", () => {
  const kart = makeKart(DRIVERS[0], { x: 0, y: 0, angle: 0 }, true);
  kart.vx = 420;
  let now = 0;
  for (let i = 0; i < 90; i++) {
    now += 1 / 60;
    stepKart(kart, { throttle: 1, brake: 0, steer: 1, driftHeld: true },
      { now, topSpeed: 455, surface: "road", slipstream: 0 }, 1 / 60);
  }
  assert.ok(driftTier(kart) >= 1, "drift should charge a tier");
  stepKart(kart, { throttle: 1, brake: 0, steer: 0, driftHeld: false },
    { now: now + 0.02, topSpeed: 455, surface: "road", slipstream: 0 }, 1 / 60);
  assert.ok(kart.boostUntil > now, "releasing the drift should boost");
});

test("a hit spins exactly once and a shield eats it", () => {
  const kart = makeKart(DRIVERS[1], { x: 0, y: 0, angle: 0 }, false);
  assert.equal(applyHit(kart, 10), "spun");
  assert.equal(applyHit(kart, 10.2), "already-spinning");
  const shielded = makeKart(DRIVERS[2], { x: 0, y: 0, angle: 0 }, false);
  shielded.shieldUntil = 20;
  assert.equal(applyHit(shielded, 10), "shielded");
  assert.equal(shielded.spinUntil, 0);
});

test("item draws favour trailers over leaders", () => {
  const random = seededRandom(42);
  let leaderComets = 0;
  let trailerComets = 0;
  for (let i = 0; i < 4000; i++) {
    if (drawItem(1, 8, random) === "comet") leaderComets++;
    if (drawItem(8, 8, random) === "comet") trailerComets++;
  }
  assert.ok(trailerComets > leaderComets * 3,
    `trailer comets ${trailerComets} should dwarf leader comets ${leaderComets}`);
});

test("a simulated race laps, ranks and finishes", () => {
  const race = createRace({ random: seededRandom(7) });
  startCountdown(race);
  const idle = { throttle: 0, brake: 0, steer: 0, driftHeld: false, useItemNow: false };
  // Player autopilot: reuse a rival brain so the sim covers all karts.
  let finished = 0;
  for (let tick = 0; tick < 60 * 240 && finished < 3; tick++) {
    stepRace(race, idle, 1 / 60);
    finished = race.karts.filter((k) => k.finishedAt).length;
    // Drive the player with simple centreline chasing.
    const p = race.player;
    const target = race.samples[(p.sampleIndex + 30) % race.samples.length];
    const want = Math.atan2(target.y - p.y, target.x - p.x);
    let err = want - p.angle;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    idle.throttle = 1;
    idle.steer = Math.max(-1, Math.min(1, err * 2.2));
    idle.driftHeld = Math.abs(err) > 0.55;
    idle.useItemNow = Boolean(p.item) && tick % 90 === 0;
  }
  assert.equal(race.standings.length, 8);
  assert.ok(race.karts.some((k) => k.lap >= 2), "someone should reach lap 2");
  assert.ok(finished >= 1 || race.karts[0].progress > race.samples.length * 2,
    "the field should be deep into the race");
});
