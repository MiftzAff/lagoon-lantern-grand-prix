// race-director.js — the race state machine: title, countdown grid,
// three laps with live positions, final-lap drama, and the finish
// where crossing first is the whole point.

import {
  buildTrackSamples, pierFor, surfaceAt, itemBoxPositions,
  boostPadPositions, gridSlots,
} from "./track-geometry.js";
import { makeKart, stepKart, applyHit, slipstreamBehind, bumpKarts } from "./kart-physics.js";
import {
  collectItemBoxes, rideBoostPads, stepComets, stepSlicks, useItem,
} from "./items-and-hazards.js";
import { DRIVERS, makeRivalBrain, rivalControls } from "./rival-drivers.js";

export const TOTAL_LAPS = 3;
export const SPEED_CLASSES = { "50cc": 395, "100cc": 455, "150cc": 515 };

export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function createRace(options = {}) {
  const mirror = options.mirror ?? false;
  const samples = buildTrackSamples(mirror);
  const slots = gridSlots(samples);
  // Player starts mid-grid: places are earned, not gifted.
  const order = [3, 0, 1, 2, 4, 5, 6, 7];
  const karts = order.map((driverIndex, slotIndex) => {
    const kart = makeKart(DRIVERS[driverIndex], slots[slotIndex], driverIndex === 0);
    kart.brain = driverIndex === 0 ? null : makeRivalBrain(driverIndex, options.random);
    kart.position = slotIndex + 1;
    return kart;
  });
  return {
    phase: "title", // title | countdown | racing | finished
    samples,
    pier: pierFor(mirror),
    mirror,
    night: options.night ?? false,
    speedClass: options.speedClass ?? "100cc",
    topSpeed: SPEED_CLASSES[options.speedClass ?? "100cc"],
    karts,
    player: karts.find((k) => k.isPlayer),
    itemBoxes: itemBoxPositions(samples),
    boostPads: boostPadPositions(samples),
    slicks: [],
    comets: [],
    particles: [],
    banners: [],
    now: 0,
    countdownEndsAt: 0,
    raceStartedAt: 0,
    random: options.random ?? Math.random,
    events: [],
  };
}

export function startCountdown(race) {
  race.phase = "countdown";
  race.countdownEndsAt = race.now + 3.2;
  race.banners.push({ text: "LAGOON LANTERN GRAND PRIX", sub: "3 laps · 8 karts · pier cut open", until: race.now + 3.2, kind: "title" });
}

export function updatePositions(race) {
  const ranked = [...race.karts].sort((a, b) => {
    if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
    if (a.finishedAt) return -1;
    if (b.finishedAt) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((kart, i) => { kart.position = i + 1; });
  race.standings = ranked;
  return ranked;
}

// Progress is unwrapped centreline travel: lap * samples + index,
// with a small bonus for the pier line so the cut truly pays.
function trackProgress(race, kart, near) {
  const n = race.samples.length;
  const prev = kart.sampleIndex;
  let delta = near.index - prev;
  if (delta < -n / 2) delta += n;
  if (delta > n / 2) delta -= n;
  // Ignore teleport-sized jumps from the wide fallback search.
  if (Math.abs(delta) > 130) delta = Math.sign(delta) * 6;
  kart.progress += delta;
  kart.sampleIndex = near.index;
  const lapNow = Math.floor(kart.progress / n) + 1;
  if (lapNow > kart.lap && race.phase === "racing") {
    const lapTime = race.now - kart.lapStartedAt;
    if (kart.lap >= 1 && lapTime > 8) {
      kart.bestLap = kart.bestLap ? Math.min(kart.bestLap, lapTime) : lapTime;
      kart.lastLap = lapTime;
    }
    kart.lapStartedAt = race.now;
    kart.lap = lapNow;
    if (kart.isPlayer && lapNow === TOTAL_LAPS) {
      race.banners.push({ text: "FINAL LAP!", sub: "Bring it home", until: race.now + 2.2, kind: "final" });
      race.events.push({ type: "final-lap" });
    }
    if (lapNow > TOTAL_LAPS && !kart.finishedAt) {
      kart.finishedAt = race.now;
      race.events.push({ type: "finished", kart });
      if (kart.isPlayer) {
        race.phase = "finished";
        race.banners.push({
          text: kart.position === 1 ? "🏁 YOU WIN!" : `🏁 FINISH — ${ordinal(kart.position)}`,
          sub: "Press R to race again",
          until: race.now + 999,
          kind: "finish",
        });
      }
    }
  }
}

export function ordinal(n) {
  return ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th"][n - 1] ?? `${n}th`;
}

export function stepRace(race, playerControls, dt) {
  race.now += dt;
  race.events = [];
  if (race.phase === "countdown" && race.now >= race.countdownEndsAt) {
    race.phase = "racing";
    race.raceStartedAt = race.now;
    for (const kart of race.karts) kart.lapStartedAt = race.now;
    race.banners.push({ text: "GO!", sub: "", until: race.now + 0.9, kind: "go" });
    race.events.push({ type: "go" });
  }
  const racing = race.phase === "racing" || race.phase === "finished";

  for (const kart of race.karts) {
    const surface = surfaceAt(race.samples, race.pier, kart.x, kart.y, kart.sampleIndex);
    let controls = { throttle: 0, brake: 0, steer: 0, driftHeld: false };
    if (racing && !kart.finishedAt) {
      if (kart.isPlayer) {
        controls = playerControls;
        if (playerControls.useItemNow) {
          const used = useItem(kart, race, race.now);
          if (used) race.events.push({ type: "item-used", kart, used });
        }
      } else {
        controls = rivalControls(kart, kart.brain, race, race.now);
        if (controls.useItemNow) useItem(kart, race, race.now);
      }
    } else if (kart.finishedAt) {
      controls = rivalControls(kart, kart.brain ?? makeRivalBrain(1), race, race.now);
      controls.throttle *= 0.55;
    }
    kart.slipstream = slipstreamBehind(kart, race.karts);
    const beforeBoost = kart.boostUntil;
    stepKart(kart, controls, {
      now: race.now,
      topSpeed: race.topSpeed,
      surface: surface.kind,
      slipstream: kart.slipstream,
    }, dt);
    if (kart.boostUntil > beforeBoost && kart.boostTier > 0) {
      race.events.push({ type: "drift-boost", kart, tier: kart.boostTier });
    }
    trackProgress(race, kart, surface);
  }

  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      bumpKarts(race.karts[i], race.karts[j]);
    }
  }
  if (racing) {
    for (const event of collectItemBoxes(race, race.now)) {
      race.events.push({ type: event.ready ? "item-ready" : "item-box", kart: event.kart });
    }
    for (const kart of rideBoostPads(race, race.now)) {
      race.events.push({ type: "boost-pad", kart });
    }
    const onHit = (kart, source) => {
      const result = applyHit(kart, race.now);
      race.events.push({ type: "hit", kart, result, source });
    };
    stepComets(race, race.now, dt, onHit);
    stepSlicks(race, race.now, onHit);
  }
  updatePositions(race);
  race.banners = race.banners.filter((b) => race.now < b.until);
  return race.events;
}

export function raceClock(race) {
  if (!race.raceStartedAt) return 0;
  const end = race.player.finishedAt || race.now;
  return Math.max(0, end - race.raceStartedAt);
}

export function formatTime(seconds) {
  if (!seconds) return "--:--.-";
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}
