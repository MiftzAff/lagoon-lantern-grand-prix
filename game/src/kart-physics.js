// kart-physics.js — arcade kart handling: grip, drift with charged
// mini-boosts, slipstream, off-road drag and the one-spin hit rule.

export const KART_RADIUS = 24;

export function makeKart(driver, slot, isPlayer) {
  return {
    name: driver.name,
    color: driver.color,
    accent: driver.accent,
    number: driver.number,
    isPlayer,
    x: slot.x,
    y: slot.y,
    angle: slot.angle,
    vx: 0,
    vy: 0,
    steerVisual: 0,
    drift: 0,          // -1 / 0 / 1 while drifting
    driftCharge: 0,    // seconds of drift banked toward a mini-boost
    boostUntil: 0,
    boostTier: 0,
    spinUntil: 0,
    shieldUntil: 0,
    item: null,
    itemRollUntil: 0,
    sampleIndex: 0,
    lap: 1,
    progress: 0,
    finishedAt: 0,
    bestLap: 0,
    lapStartedAt: 0,
    surface: "road",
    slipstream: 0,
    wobble: Math.random() * Math.PI * 2,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

const SURFACE_GRIP = { road: 1, pier: 0.92, kerb: 0.8, offroad: 0.45 };
const SURFACE_TOP = { road: 1, pier: 0.96, kerb: 0.82, offroad: 0.42 };

// controls: { throttle, brake, steer (-1..1), driftHeld }
// env: { now, topSpeed, surface, slipstream }
export function stepKart(kart, controls, env, dt) {
  const now = env.now;
  const spinning = now < kart.spinUntil;
  const boosting = now < kart.boostUntil;
  const speed = kartSpeed(kart);
  const forwardX = Math.cos(kart.angle);
  const forwardY = Math.sin(kart.angle);
  const forwardSpeed = kart.vx * forwardX + kart.vy * forwardY;

  // Steering: sharper at mid speed, calmer flat-out, reversed in reverse.
  const steerAuthority = Math.min(1, Math.abs(forwardSpeed) / 130);
  let turnRate = 2.55 * steerAuthority * (forwardSpeed < -4 ? -1 : 1);
  if (kart.drift !== 0) turnRate *= 1.28;

  if (!spinning) {
    if (controls.driftHeld && kart.drift === 0 && forwardSpeed > 215 &&
        Math.abs(controls.steer) > 0.25) {
      kart.drift = Math.sign(controls.steer);
      kart.driftCharge = 0;
    }
    if (kart.drift !== 0) {
      if (!controls.driftHeld || forwardSpeed < 120) {
        releaseDriftBoost(kart, now);
      } else {
        kart.driftCharge += dt;
        const lean = kart.drift * 0.62 + controls.steer * 0.55;
        kart.angle += lean * 2.35 * dt * steerAuthority;
      }
    } else {
      kart.angle += controls.steer * turnRate * dt;
    }
  } else {
    kart.angle += 11 * dt; // exactly one theatrical spin, then grip returns
    kart.drift = 0;
    kart.driftCharge = 0;
  }
  kart.steerVisual += (controls.steer - kart.steerVisual) * Math.min(1, dt * 12);

  const grip = SURFACE_GRIP[env.surface] ?? 1;
  const topSpeed = env.topSpeed * (SURFACE_TOP[env.surface] ?? 1) *
    (boosting ? 1.34 : 1) * (env.slipstream > 0.6 ? 1.07 : 1);

  // Engine and brake along the nose.
  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  if (!spinning && controls.throttle > 0) {
    const push = 470 * controls.throttle * grip *
      Math.max(0, 1 - forwardSpeed / (topSpeed * 1.18));
    kart.vx += fx * push * dt;
    kart.vy += fy * push * dt;
  }
  if (!spinning && controls.brake > 0) {
    if (forwardSpeed > 26) {
      kart.vx -= fx * 620 * dt;
      kart.vy -= fy * 620 * dt;
    } else if (forwardSpeed > -150) {
      kart.vx -= fx * 300 * dt;
      kart.vy -= fy * 300 * dt;
    }
  }
  if (boosting && !spinning) {
    kart.vx += fx * 560 * dt;
    kart.vy += fy * 560 * dt;
  }

  // Tyre grip: kill sideways velocity, less of it while drifting.
  const sideX = -fy;
  const sideY = fx;
  const sideSpeed = kart.vx * sideX + kart.vy * sideY;
  const lateralGrip = kart.drift !== 0 ? 2.1 : 7.5 * grip;
  const shed = sideSpeed * Math.min(1, lateralGrip * dt);
  kart.vx -= sideX * shed;
  kart.vy -= sideY * shed;

  // Drag and the soft top-speed wall.
  const drag = env.surface === "offroad" ? 1.15 : 0.34;
  const damp = Math.exp(-drag * dt);
  kart.vx *= damp;
  kart.vy *= damp;
  const newSpeed = kartSpeed(kart);
  const cap = topSpeed * 1.22;
  if (newSpeed > cap) {
    kart.vx *= cap / newSpeed;
    kart.vy *= cap / newSpeed;
  }
  if (spinning) {
    kart.vx *= Math.exp(-2.4 * dt);
    kart.vy *= Math.exp(-2.4 * dt);
  }

  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.surface = env.surface;
}

// Drift tiers read at a glance: blue sparks, orange, then violet.
export function driftTier(kart) {
  if (kart.drift === 0) return 0;
  if (kart.driftCharge > 1.9) return 3;
  if (kart.driftCharge > 1.05) return 2;
  if (kart.driftCharge > 0.45) return 1;
  return 0;
}

export function releaseDriftBoost(kart, now) {
  const tier = driftTier(kart);
  if (tier > 0) {
    kart.boostUntil = Math.max(kart.boostUntil, now + 0.45 + tier * 0.38);
    kart.boostTier = tier;
  }
  kart.drift = 0;
  kart.driftCharge = 0;
  return tier;
}

// A hit spins the kart exactly once; a bubble shield eats the hit.
export function applyHit(kart, now) {
  if (now < kart.shieldUntil) {
    kart.shieldUntil = 0;
    return "shielded";
  }
  if (now < kart.spinUntil) return "already-spinning";
  kart.spinUntil = now + 0.58; // half a second of spin at 11 rad/s ≈ 1 turn
  kart.boostUntil = 0;
  kart.vx *= 0.32;
  kart.vy *= 0.32;
  return "spun";
}

// Slipstream: tucked behind a rival, in their wake, gaining.
export function slipstreamBehind(kart, rivals) {
  let best = 0;
  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  for (const other of rivals) {
    if (other === kart) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const ahead = dx * fx + dy * fy;
    const beside = Math.abs(dx * -fy + dy * fx);
    if (ahead > 46 && ahead < 190 && beside < 44) {
      best = Math.max(best, 1 - (ahead - 46) / 144);
    }
  }
  return best;
}

// Kart-to-kart bumps: soft circles, heavier kart keeps its line.
export function bumpKarts(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = KART_RADIUS * 2 - 6;
  if (dist === 0 || dist >= minDist) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = (minDist - dist) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel < 0) {
    const impulse = -rel * 0.42;
    a.vx -= nx * impulse;
    a.vy -= ny * impulse;
    b.vx += nx * impulse;
    b.vy += ny * impulse;
  }
  return true;
}
