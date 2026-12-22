// track-geometry.js — the Lagoon Lantern circuit as one closed spline.
// A harbour loop with a hairpin, a fast causeway, an S-bend past the
// market stalls, and a wooden pier that cuts the lagoon inlet: brave
// drivers take the pier, careful drivers take the long way round.

export const TRACK_WIDTH = 216;
export const SAMPLE_COUNT = 720;

// Control points, clockwise from the start/finish straight (south shore).
const CONTROL_POINTS = [
  [620, 1320], [1050, 1360], [1500, 1330], [1880, 1240],
  [2140, 1080], [2220, 860], [2080, 660], [1820, 600],
  [1620, 700], [1500, 900], [1280, 980], [1060, 900],
  [920, 700], [960, 470], [1180, 320], [1500, 300],
  [1820, 380], [2050, 300], [2240, 420], [2300, 180],
  [2050, 60], [1600, 40], [1100, 70], [700, 160],
  [430, 340], [330, 620], [380, 900], [470, 1150],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
      (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
      (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
      (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
      (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrackSamples(mirror = false) {
  const pts = CONTROL_POINTS.map(([x, y]) => [mirror ? 2600 - x : x, y]);
  if (mirror) pts.reverse();
  const samples = [];
  const perSegment = Math.floor(SAMPLE_COUNT / pts.length);
  for (let i = 0; i < pts.length; i++) {
    const p0 = pts[(i - 1 + pts.length) % pts.length];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % pts.length];
    const p3 = pts[(i + 2) % pts.length];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, angle: 0, curve: 0 });
    }
  }
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[(i - 3 + samples.length) % samples.length];
    const next = samples[(i + 3) % samples.length];
    samples[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
  }
  for (let i = 0; i < samples.length; i++) {
    const a = samples[i].angle;
    const b = samples[(i + 14) % samples.length].angle;
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    samples[i].curve = d;
  }
  return samples;
}

export function sampleAt(samples, index) {
  const n = samples.length;
  return samples[((Math.round(index) % n) + n) % n];
}

// Nearest centreline sample near a hint index (karts move continuously,
// so searching a window around the last index is fast and stable; the
// pier cut deliberately lands in a later window, so a wide fallback
// search runs when the window looks wrong).
export function nearestSample(samples, x, y, hint = 0) {
  const n = samples.length;
  let best = hint;
  let bestDist = Infinity;
  for (let k = -70; k <= 90; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  if (bestDist > 340 * 340) {
    for (let i = 0; i < n; i += 2) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) { bestDist = d; best = i; }
    }
  }
  const s = samples[best];
  const lateral = (x - s.x) * -Math.sin(s.angle) + (y - s.y) * Math.cos(s.angle);
  return { index: best, distance: Math.sqrt(bestDist), lateral };
}

// The pier: a plank strip across the inlet inside the eastern hairpin.
// Riding it counts as road even though it leaves the centreline.
export const PIER = { x1: 1960, y1: 1010, x2: 1730, y2: 640, halfWidth: 62 };

export function pierFor(mirror = false) {
  if (!mirror) return PIER;
  return { x1: 2600 - PIER.x1, y1: PIER.y1, x2: 2600 - PIER.x2, y2: PIER.y2, halfWidth: PIER.halfWidth };
}

export function distanceToPier(pier, x, y) {
  const dx = pier.x2 - pier.x1;
  const dy = pier.y2 - pier.y1;
  const len2 = dx * dx + dy * dy;
  let t = ((x - pier.x1) * dx + (y - pier.y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const px = pier.x1 + dx * t;
  const py = pier.y1 + dy * t;
  return Math.hypot(x - px, y - py);
}

export function surfaceAt(samples, pier, x, y, hint) {
  const near = nearestSample(samples, x, y, hint);
  if (near.distance <= TRACK_WIDTH / 2) return { kind: "road", ...near };
  if (distanceToPier(pier, x, y) <= pier.halfWidth) return { kind: "pier", ...near };
  if (near.distance <= TRACK_WIDTH / 2 + 46) return { kind: "kerb", ...near };
  return { kind: "offroad", ...near };
}

// Item-box rows and boost pads sit at fixed samples so a racing line
// can be learned: boxes on the exits, pads on the straights.
export const ITEM_BOX_ROWS = [0.06, 0.21, 0.37, 0.52, 0.68, 0.83, 0.95];
export const BOOST_PAD_SPOTS = [0.13, 0.45, 0.60, 0.90];

export function itemBoxPositions(samples) {
  const boxes = [];
  for (const frac of ITEM_BOX_ROWS) {
    const s = sampleAt(samples, frac * samples.length);
    for (const off of [-62, 0, 62]) {
      boxes.push({
        x: s.x + -Math.sin(s.angle) * off,
        y: s.y + Math.cos(s.angle) * off,
        respawnAt: 0,
      });
    }
  }
  return boxes;
}

export function boostPadPositions(samples) {
  return BOOST_PAD_SPOTS.map((frac) => {
    const s = sampleAt(samples, frac * samples.length);
    return { x: s.x, y: s.y, angle: s.angle };
  });
}

// Eight grid slots behind the start line, staggered two abreast.
export function gridSlots(samples) {
  const slots = [];
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) {
      const back = 46 + row * 74;
      const s = sampleAt(samples, -back / 6);
      const off = col === 0 ? -52 : 52;
      slots.push({
        x: s.x + -Math.sin(s.angle) * off - Math.cos(s.angle) * (row * 6),
        y: s.y + Math.cos(s.angle) * off - Math.sin(s.angle) * (row * 6),
        angle: s.angle,
      });
    }
  }
  return slots;
}
