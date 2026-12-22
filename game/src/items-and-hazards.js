// items-and-hazards.js — comeback items that read before they hit:
// a sunberry boost, a bubble shield, an ink slick dropped behind, and
// a comet that chases the kart ahead. Trailing racers draw stronger
// items, so last place is never a life sentence.

export const ITEMS = {
  sunberry: { label: "Sunberry Boost", glyph: "🍓", color: "#ff5470" },
  shield: { label: "Bubble Shield", glyph: "🫧", color: "#57c8ff" },
  ink: { label: "Ink Slick", glyph: "🦑", color: "#7b5cff" },
  comet: { label: "Comet Chaser", glyph: "☄️", color: "#ffb340" },
  triple: { label: "Triple Sunberry", glyph: "🍓🍓🍓", color: "#ff5470" },
};

// Weighted draw by race position: leaders defend, trailers attack.
export function drawItem(position, fieldSize, random = Math.random) {
  const t = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1);
  const table = [
    ["ink", 34 - 22 * t],
    ["shield", 30 - 12 * t],
    ["sunberry", 24 + 10 * t],
    ["comet", 4 + 26 * t],
    ["triple", 1 + 15 * t],
  ];
  let total = 0;
  for (const [, w] of table) total += Math.max(0, w);
  let roll = random() * total;
  for (const [name, w] of table) {
    roll -= Math.max(0, w);
    if (roll <= 0) return name;
  }
  return "sunberry";
}

export function useItem(kart, race, now) {
  const item = kart.item;
  if (!item || now < kart.itemRollUntil) return null;
  if (item === "sunberry" || item === "triple") {
    kart.boostUntil = Math.max(kart.boostUntil, now + 1.15);
    kart.boostTier = 2;
    // Triple sunberry keeps two charges in hand after the first bite.
    kart.boostCharges = item === "triple" ? 2 : (kart.boostCharges ?? 0);
    if (kart.boostCharges > 0 && item !== "triple") kart.boostCharges -= 1;
    kart.item = kart.boostCharges > 0 ? "sunberry" : null;
    return "boost";
  }
  if (item === "shield") {
    kart.shieldUntil = now + 9;
    kart.item = null;
    return "shield";
  }
  if (item === "ink") {
    const back = 44;
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * back,
      y: kart.y - Math.sin(kart.angle) * back,
      bornAt: now,
      owner: kart,
      radius: 30,
    });
    kart.item = null;
    return "ink";
  }
  if (item === "comet") {
    race.comets.push({
      x: kart.x + Math.cos(kart.angle) * 40,
      y: kart.y + Math.sin(kart.angle) * 40,
      angle: kart.angle,
      speed: 430,
      owner: kart,
      bornAt: now,
      trail: [],
    });
    kart.item = null;
    return "comet";
  }
  kart.item = null;
  return null;
}

// Comets home on the nearest racer ahead of their owner, turn at a
// fair rate, and fizzle after six seconds so they can be outrun.
export function stepComets(race, now, dt, onHit) {
  for (const comet of race.comets) {
    let target = null;
    let bestProgress = Infinity;
    for (const kart of race.karts) {
      if (kart === comet.owner || kart.finishedAt) continue;
      if (kart.progress > comet.owner.progress && kart.progress < bestProgress) {
        bestProgress = kart.progress;
        target = kart;
      }
    }
    if (target) {
      const want = Math.atan2(target.y - comet.y, target.x - comet.x);
      let turn = want - comet.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      comet.angle += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn));
    }
    comet.speed = Math.min(640, comet.speed + 260 * dt);
    comet.x += Math.cos(comet.angle) * comet.speed * dt;
    comet.y += Math.sin(comet.angle) * comet.speed * dt;
    comet.trail.push({ x: comet.x, y: comet.y, at: now });
    if (comet.trail.length > 26) comet.trail.shift();
    for (const kart of race.karts) {
      if (kart === comet.owner) continue;
      if (Math.hypot(kart.x - comet.x, kart.y - comet.y) < 38) {
        comet.dead = true;
        onHit(kart, comet);
        break;
      }
    }
    if (now - comet.bornAt > 6) comet.dead = true;
  }
  race.comets = race.comets.filter((c) => !c.dead);
}

// Ink slicks arm after a beat (so the dropper escapes), then spin
// the first kart through them — shield permitting — and dry up.
export function stepSlicks(race, now, onHit) {
  for (const slick of race.slicks) {
    if (now - slick.bornAt > 22) { slick.dead = true; continue; }
    if (now - slick.bornAt < 0.7) continue;
    for (const kart of race.karts) {
      if (kart === slick.owner && now - slick.bornAt < 2.2) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < slick.radius + 14) {
        slick.dead = true;
        onHit(kart, slick);
        break;
      }
    }
  }
  race.slicks = race.slicks.filter((s) => !s.dead);
}

// Driving through a glowing box starts the item roulette.
export function collectItemBoxes(race, now) {
  const events = [];
  for (const box of race.itemBoxes) {
    if (now < box.respawnAt) continue;
    for (const kart of race.karts) {
      if (kart.item || now < kart.itemRollUntil) continue;
      if (Math.hypot(kart.x - box.x, kart.y - box.y) < 42) {
        box.respawnAt = now + 6;
        kart.itemRollUntil = now + 0.85;
        kart.pendingItem = drawItem(kart.position ?? 4, race.karts.length, race.random);
        events.push({ kart, box });
        break;
      }
    }
  }
  for (const kart of race.karts) {
    if (kart.pendingItem && now >= kart.itemRollUntil) {
      kart.item = kart.pendingItem;
      kart.pendingItem = null;
      events.push({ kart, ready: true });
    }
  }
  return events;
}

export function rideBoostPads(race, now) {
  const events = [];
  for (const kart of race.karts) {
    for (const pad of race.boostPads) {
      if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 58) {
        if (now >= kart.boostUntil - 0.4) {
          kart.boostUntil = now + 0.95;
          kart.boostTier = 2;
          events.push(kart);
        }
      }
    }
  }
  return events;
}
