// hud-and-screens.js — everything the driver reads at speed: lap and
// position, the item slot, drift charge, a live minimap with every
// kart, the standings tower, countdown lights, banners, the title
// screen and the finish podium.

import { TOTAL_LAPS, ordinal, raceClock, formatTime } from "./race-director.js";
import { ITEMS } from "./items-and-hazards.js";
import { kartSpeed, driftTier } from "./kart-physics.js";

const TIER_COLORS = ["#3a4658", "#57c8ff", "#ffb340", "#c77dff"];

function panel(ctx, x, y, w, h, radius = 16) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  ctx.fillStyle = "rgba(13,20,34,0.78)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,217,138,0.45)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(ctx, value, x, y, size, color = "#ffffff", align = "left", weight = "bold") {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

export function drawHud(ctx, race, view, time) {
  const player = race.player;
  // Lap, clock and best lap, top-left.
  panel(ctx, 18, 16, 252, 96);
  const lapShown = Math.min(TOTAL_LAPS, Math.max(1, player.lap));
  text(ctx, `LAP ${lapShown}/${TOTAL_LAPS}`, 36, 44, 34, "#ffd98a");
  text(ctx, `⏱ ${formatTime(raceClock(race))}`, 36, 80, 21);
  text(ctx, `best ${formatTime(player.bestLap)}`, 158, 80, 18, "#a9c6de");
  // Position, huge, top-centre — the number that matters.
  panel(ctx, view.w / 2 - 118, 14, 236, 104);
  text(ctx, ordinal(player.position), view.w / 2 - 34, 62, 62,
    player.position === 1 ? "#ffcf3f" : "#ffffff", "center");
  text(ctx, `/ ${race.karts.length}`, view.w / 2 + 58, 74, 30, "#a9c6de", "center");
  const leader = race.standings?.[0];
  const gapText = player.position === 1
    ? "🏆 LEADING"
    : `▲ ${Math.max(1, Math.round((leader.progress - player.progress) * 0.7))}m to ${leader.name}`;
  text(ctx, gapText, view.w / 2, 102, 17, "#ffd98a", "center");
  drawMinimap(ctx, race, view);
  drawStandings(ctx, race);
  drawItemSlot(ctx, race, view, time);
  drawSpeedAndDrift(ctx, race, view);
  if (player.slipstream > 0.55 && kartSpeed(player) > 240) {
    text(ctx, "💨 SLIPSTREAM!", view.w / 2, view.h - 118, 25, "#aee9ff", "center");
  }
  drawBanners(ctx, race, view, time);
  if (race.phase === "countdown") drawCountdown(ctx, race, view);
}

function drawMinimap(ctx, race, view) {
  const w = 252;
  const h = 168;
  const x = view.w - w - 18;
  const y = 16;
  panel(ctx, x, y, w, h);
  text(ctx, "LAGOON LANTERN", x + 16, y + 22, 15, "#ffd98a");
  const samples = race.samples;
  const sx = (px) => x + 18 + (px / 2600) * (w - 36);
  const sy = (py) => y + 38 + (py / 1450) * (h - 52);
  ctx.beginPath();
  samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(sx(s.x), sy(s.y)); else ctx.lineTo(sx(s.x), sy(s.y));
  });
  ctx.closePath();
  ctx.strokeStyle = "#f2d492";
  ctx.lineWidth = 9;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.strokeStyle = "#3c4453";
  ctx.lineWidth = 5;
  ctx.stroke();
  // Pier cut on the map, so the shortcut is findable by trying.
  ctx.strokeStyle = "#ffb340";
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(sx(race.pier.x1), sy(race.pier.y1));
  ctx.lineTo(sx(race.pier.x2), sy(race.pier.y2));
  ctx.stroke();
  ctx.setLineDash([]);
  for (const kart of race.karts) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? "#ffffff" : "rgba(0,0,0,0.5)";
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawStandings(ctx, race) {
  const x = 18;
  const y = 128;
  panel(ctx, x, y, 196, 34 + race.karts.length * 27);
  text(ctx, "STANDINGS", x + 16, y + 20, 14, "#ffd98a");
  (race.standings ?? race.karts).forEach((kart, i) => {
    const rowY = y + 48 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,207,63,0.22)";
      ctx.fillRect(x + 8, rowY - 12, 180, 24);
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(x + 24, rowY, 8, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${i + 1}. ${kart.name}`, x + 42, rowY, 17,
      kart.isPlayer ? "#ffcf3f" : "#ffffff");
    const lapNote = kart.finishedAt ? "🏁" : `L${Math.min(TOTAL_LAPS, Math.max(1, kart.lap))}`;
    text(ctx, lapNote, x + 182, rowY, 15, "#a9c6de", "right");
  });
}

function drawItemSlot(ctx, race, view, time) {
  const player = race.player;
  const x = 22;
  const y = view.h - 138;
  panel(ctx, x, y, 118, 118, 20);
  const rolling = race.now < player.itemRollUntil;
  if (rolling) {
    const glyphs = ["🍓", "🫧", "🦑", "☄️"];
    const glyph = glyphs[Math.floor(time * 14) % glyphs.length];
    text(ctx, glyph, x + 59, y + 52, 52, "#ffffff", "center");
    text(ctx, "ROLLING…", x + 59, y + 98, 14, "#ffd98a", "center");
  } else if (player.item) {
    const item = ITEMS[player.item];
    const pulse = 1 + Math.sin(time * 6) * 0.06;
    ctx.save();
    ctx.translate(x + 59, y + 50);
    ctx.scale(pulse, pulse);
    text(ctx, item.glyph, 0, 0, player.item === "triple" ? 30 : 52, "#ffffff", "center");
    ctx.restore();
    text(ctx, item.label.toUpperCase(), x + 59, y + 96, 13, item.color, "center");
    text(ctx, "SPACE / CLICK", x + 59, y + 112, 11, "#a9c6de", "center");
  } else {
    text(ctx, "?", x + 59, y + 52, 48, "rgba(255,255,255,0.35)", "center");
    text(ctx, "ITEM BOX →", x + 59, y + 98, 14, "#a9c6de", "center");
  }
}

function drawSpeedAndDrift(ctx, race, view) {
  const player = race.player;
  const kmh = Math.round(kartSpeed(player) * 0.42);
  panel(ctx, view.w - 232, view.h - 138, 210, 118, 20);
  text(ctx, String(kmh), view.w - 150, view.h - 96, 58,
    race.now < player.boostUntil ? "#7df0ff" : "#ffffff", "center");
  text(ctx, "km/h", view.w - 62, view.h - 82, 20, "#a9c6de", "center");
  text(ctx, `${race.speedClass} · ${race.night ? "Moonlit" : "Dusk"}${race.mirror ? " · mirrored" : ""}`,
    view.w - 127, view.h - 66, 15, "#ffd98a", "center");
  // Drift charge bar: fills blue, orange, violet — release to boost.
  const tier = driftTier(player);
  const charge = Math.min(1, player.driftCharge / 2.3);
  text(ctx, tier > 0 ? `DRIFT ×${tier} — RELEASE!` : "SHIFT = DRIFT",
    view.w - 127, view.h - 50, 13, tier > 0 ? TIER_COLORS[tier] : "#a9c6de", "center");
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(view.w - 212, view.h - 42, 170, 12);
  ctx.fillStyle = TIER_COLORS[tier];
  ctx.fillRect(view.w - 212, view.h - 42, 170 * charge, 12);
}

function drawBanners(ctx, race, view, time) {
  for (const banner of race.banners) {
    if (banner.kind === "title" && race.phase !== "countdown") continue;
    const cx = view.w / 2;
    const cy = view.h * 0.25;
    ctx.save();
    ctx.translate(cx, cy);
    const pop = banner.kind === "go" ? 1.25 : 1 + Math.sin(time * 5) * 0.02;
    ctx.scale(pop, pop);
    ctx.font = "900 64px system-ui, sans-serif";
    const w = Math.max(420, ctx.measureText(banner.text).width + 90);
    panel(ctx, -w / 2, -58, w, banner.sub ? 128 : 104, 24);
    text(ctx, banner.text, 0, banner.sub ? -16 : 0, 58,
      banner.kind === "go" ? "#7be495" : "#ffd98a", "center", "900");
    if (banner.sub) text(ctx, banner.sub, 0, 34, 23, "#ffffff", "center");
    ctx.restore();
  }
}

function drawCountdown(ctx, race, view) {
  const left = race.countdownEndsAt - race.now;
  const stage = left > 2.2 ? 0 : left > 1.2 ? 1 : left > 0.2 ? 2 : 3;
  const cx = view.w / 2;
  const cy = view.h * 0.80;
  panel(ctx, cx - 190, cy - 66, 380, 132, 24);
  for (let i = 0; i < 3; i++) {
    const lit = i <= stage;
    ctx.fillStyle = lit ? (stage === 3 ? "#7be495" : "#e84855") : "#39414f";
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx - 104 + i * 104, cy - 8, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (lit) {
      const glow = ctx.createRadialGradient(cx - 104 + i * 104, cy - 8, 4, cx - 104 + i * 104, cy - 8, 66);
      glow.addColorStop(0, stage === 3 ? "rgba(123,228,149,0.55)" : "rgba(232,72,85,0.55)");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx - 104 + i * 104, cy - 8, 66, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  text(ctx, stage === 3 ? "GO!" : String(3 - stage), cx, cy + 48, 30, "#ffd98a", "center", "900");
}

export function drawTitleScreen(ctx, race, view, time) {
  ctx.fillStyle = "rgba(10,14,28,0.42)";
  ctx.fillRect(0, 0, view.w, view.h);
  const cx = view.w / 2;
  panel(ctx, cx - 430, 54, 860, 470, 30);
  text(ctx, "🏮 LAGOON LANTERN 🏮", cx, 122, 54, "#ffd98a", "center", "900");
  text(ctx, "GRAND PRIX", cx, 182, 74, "#ffffff", "center", "900");
  text(ctx, "8 karts · 3 laps · drift boosts · item comebacks · one brave pier cut",
    cx, 232, 22, "#aee9ff", "center");
  const lines = [
    "🏎️  Drive      WASD / arrows      Drift      SHIFT while steering",
    "🎁  Item       SPACE or click     Pause      P        Restart  R",
    "🌇  T toggles Dusk / Moonlit mirrored circuit",
    "🏁  Class      1 = 50cc    2 = 100cc    3 = 150cc",
  ];
  lines.forEach((line, i) => text(ctx, line, cx, 282 + i * 38, 23, "#ffffff", "center"));
  const pulse = 0.72 + 0.28 * Math.sin(time * 4.5);
  ctx.globalAlpha = pulse;
  text(ctx, "▶  PRESS ENTER OR CLICK TO RACE  ◀", cx, 468, 31, "#7be495", "center", "900");
  ctx.globalAlpha = 1;
  text(ctx, `${race.speedClass} · ${race.night ? "Moonlit mirrored" : "Dusk"} · best lap ${formatTime(race.player.bestLap)}`,
    cx, 506, 19, "#ffd98a", "center");
}

export function drawFinishPodium(ctx, race, view, time) {
  const cx = view.w / 2;
  const cy = view.h * 0.56;
  panel(ctx, cx - 330, cy - 30, 660, 320, 26);
  text(ctx, "FINAL STANDINGS", cx, cy + 8, 30, "#ffd98a", "center", "900");
  (race.standings ?? []).forEach((kart, i) => {
    const rowY = cy + 52 + i * 31;
    if (kart.isPlayer) {
      ctx.fillStyle = "rgba(255,207,63,0.24)";
      ctx.fillRect(cx - 306, rowY - 14, 612, 28);
    }
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(cx - 268, rowY, 10, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, `${ordinal(i + 1)}  ${kart.name}${kart.isPlayer ? "  ← YOU" : ""}`,
      cx - 240, rowY, 22, kart.isPlayer ? "#ffcf3f" : "#ffffff");
    text(ctx, kart.isPlayer
      ? `⏱ ${formatTime(raceClock(race))} · best ${formatTime(kart.bestLap)}`
      : (kart.finishedAt ? "finished" : `lap ${Math.min(TOTAL_LAPS, kart.lap)}`),
    cx + 292, rowY, 19, "#a9c6de", "right");
  });
  if (race.player.position === 1) {
    for (let i = 0; i < 46; i++) {
      const fx = cx - 420 + ((i * 173) % 840);
      const fy = cy - 90 + ((i * 97 + Math.floor(time * 130)) % 330);
      ctx.fillStyle = ["#ff5470", "#ffcf3f", "#2fd4c4", "#57c8ff", "#b78bff"][i % 5];
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(time * 3 + i);
      ctx.fillRect(-6, -3, 12, 6);
      ctx.restore();
    }
  }
}
