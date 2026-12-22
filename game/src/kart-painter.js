// kart-painter.js — draws each kart as a little harbour racer:
// fat rear tyres, a nose cone, side pods, a helmeted driver with a
// visor stripe, a spoiler, boost flames, drift sparks and a name tag.

import { kartSpeed, driftTier } from "./kart-physics.js";

const TIER_COLORS = ["", "#57c8ff", "#ffb340", "#c77dff"];

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawWheel(ctx, x, y, steer, fat) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(steer * 0.45);
  ctx.fillStyle = "#171b22";
  roundedRect(ctx, -11, -fat / 2, 22, fat, 6);
  ctx.fill();
  ctx.fillStyle = "#39414f";
  roundedRect(ctx, -7, -fat / 2 + 3, 14, fat - 6, 4);
  ctx.fill();
  ctx.fillStyle = "#c8d2e0";
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawKart(ctx, kart, race, time) {
  const speed = kartSpeed(kart);
  const boosting = race.now < kart.boostUntil;
  const spinning = race.now < kart.spinUntil;
  ctx.save();
  ctx.translate(kart.x, kart.y);

  // Ground shadow, stretched a touch with speed.
  ctx.fillStyle = "rgba(10,16,26,0.34)";
  ctx.beginPath();
  ctx.ellipse(7, 10, 40 + speed * 0.012, 27, kart.angle, 0, Math.PI * 2);
  ctx.fill();

  // Drift sparks stream from the rear tyres, coloured by tier.
  const tier = driftTier(kart);
  if (tier > 0) {
    ctx.fillStyle = TIER_COLORS[tier];
    for (let i = 0; i < 14; i++) {
      const back = 26 + ((i * 53 + Math.floor(time * 240)) % 44);
      const side = (i % 2 ? 19 : -19) + Math.sin(i * 7.3 + time * 30) * 5;
      const px = kart.x - Math.cos(kart.angle) * back - Math.sin(kart.angle) * side;
      const py = kart.y - Math.sin(kart.angle) * back + Math.cos(kart.angle) * side;
      ctx.globalAlpha = 0.95 - back / 90;
      ctx.beginPath();
      ctx.arc(px - kart.x, py - kart.y, 3.6 - back / 34, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.rotate(kart.angle);
  // Boost flames: twin cones that flicker and lengthen with tier.
  if (boosting) {
    const flame = 44 + kart.boostTier * 16 + Math.sin(time * 46) * 9;
    for (const side of [-11, 11]) {
      const grad = ctx.createLinearGradient(-30, side, -30 - flame, side);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.35, "#7df0ff");
      grad.addColorStop(0.75, "#ff8a3d");
      grad.addColorStop(1, "rgba(255,84,112,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-28, side - 8);
      ctx.lineTo(-30 - flame, side);
      ctx.lineTo(-28, side + 8);
      ctx.closePath();
      ctx.fill();
    }
  }
  // Slipstream ribbons when tucked in a rival's wake.
  if (kart.slipstream > 0.45 && speed > 240) {
    ctx.strokeStyle = "rgba(180,240,255,0.75)";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    for (const side of [-24, 24]) {
      ctx.beginPath();
      ctx.moveTo(34, side);
      ctx.quadraticCurveTo(-6, side * 1.25, -52, side * 0.8);
      ctx.stroke();
    }
  }

  drawWheel(ctx, 24, -21, kart.steerVisual, 15);
  drawWheel(ctx, 24, 21, kart.steerVisual, 15);
  drawWheel(ctx, -22, -23, 0, 19);
  drawWheel(ctx, -22, 23, 0, 19);

  // Chassis: side pods, floor, nose cone.
  ctx.fillStyle = kart.accent;
  roundedRect(ctx, -26, -25, 30, 12, 6); ctx.fill();
  roundedRect(ctx, -26, 13, 30, 12, 6); ctx.fill();
  ctx.fillStyle = kart.color;
  roundedRect(ctx, -30, -19, 58, 38, 13); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(24, -15);
  ctx.quadraticCurveTo(52, -6, 56, 0);
  ctx.quadraticCurveTo(52, 6, 24, 15);
  ctx.closePath();
  ctx.fill();
  // Nose stripe and number roundel.
  ctx.fillStyle = kart.accent;
  ctx.fillRect(28, -4, 24, 8);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(14, 0, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20304a";
  ctx.font = "bold 16px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(String(kart.number), 14, 1);
  // Spoiler on twin struts.
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-38, -24, 9, 48);
  ctx.fillStyle = kart.color;
  roundedRect(ctx, -40, -27, 11, 54, 4); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fillRect(-40, -27, 11, 6);
  ctx.fillRect(-40, 21, 11, 6);
  // Seat, driver suit, helmet with visor and stripe.
  ctx.fillStyle = "#232a36";
  roundedRect(ctx, -24, -14, 26, 28, 8); ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.beginPath();
  ctx.arc(-8, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath();
  ctx.arc(-6, 0, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-18, -3.5, 24, 7);
  ctx.fillStyle = "#16202e";
  roundedRect(ctx, 1, -8, 9, 16, 4); ctx.fill();
  ctx.fillStyle = "rgba(160,225,255,0.85)";
  roundedRect(ctx, 3, -6, 4, 12, 2); ctx.fill();
  // Steering wheel the driver actually holds.
  ctx.strokeStyle = "#14181f";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(8, 0, 8, -1.2 + kart.steerVisual * 0.7, 1.2 + kart.steerVisual * 0.7);
  ctx.stroke();
  // Exhausts.
  ctx.fillStyle = "#9fb0c3";
  ctx.fillRect(-34, -13, 8, 6);
  ctx.fillRect(-34, 7, 8, 6);
  ctx.restore();

  // Bubble shield: a soap film that wobbles and pops when it saves you.
  if (race.now < kart.shieldUntil) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const wobble = 1 + Math.sin(time * 7 + kart.wobble) * 0.035;
    const grad = ctx.createRadialGradient(-14, -16, 6, 0, 0, 52 * wobble);
    grad.addColorStop(0, "rgba(255,255,255,0.05)");
    grad.addColorStop(0.8, "rgba(120,220,255,0.16)");
    grad.addColorStop(1, "rgba(120,220,255,0.55)");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "rgba(190,240,255,0.9)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 50 * wobble, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.beginPath();
    ctx.ellipse(-20, -24, 13, 6, -0.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Spin stars: the one-spin hit, readable from across the lagoon.
  if (spinning) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 40);
    ctx.font = "21px system-ui, sans-serif";
    ctx.textAlign = "center";
    for (let i = 0; i < 3; i++) {
      const a = time * 9 + (i / 3) * Math.PI * 2;
      ctx.fillText("⭐", Math.cos(a) * 24, Math.sin(a) * 8);
    }
    ctx.restore();
  }
  drawNameTag(ctx, kart);
}

function drawNameTag(ctx, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y - 52);
  ctx.font = kart.isPlayer
    ? "bold 17px system-ui, sans-serif"
    : "bold 14px system-ui, sans-serif";
  const label = kart.isPlayer ? "▼ YOU" : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? "rgba(255,207,63,0.94)" : "rgba(16,24,38,0.72)";
  roundedRect(ctx, -w / 2, -13, w, 24, 12);
  ctx.fill();
  ctx.fillStyle = kart.isPlayer ? "#20304a" : "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

export function drawSlicks(ctx, race, time) {
  for (const slick of race.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    const armed = race.now - slick.bornAt > 0.7;
    ctx.globalAlpha = armed ? 0.92 : 0.45;
    const grad = ctx.createRadialGradient(-8, -8, 4, 0, 0, slick.radius);
    grad.addColorStop(0, "#5b4a8a");
    grad.addColorStop(0.65, "#2a2145");
    grad.addColorStop(1, "#171126");
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const r = slick.radius * (0.82 + 0.18 * Math.sin(a * 3 + slick.x));
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r * 0.78;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(180,150,255,0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.font = "19px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🦑", 0, Math.sin(time * 4 + slick.x) * 2);
    ctx.restore();
  }
}

export function drawComets(ctx, race, time) {
  for (const comet of race.comets) {
    comet.trail.forEach((point, i) => {
      const t = i / Math.max(1, comet.trail.length);
      ctx.fillStyle = `rgba(255,${140 + Math.floor(t * 80)},60,${t * 0.55})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4 + t * 11, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.save();
    ctx.translate(comet.x, comet.y);
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 44);
    glow.addColorStop(0, "rgba(255,220,150,0.95)");
    glow.addColorStop(1, "rgba(255,140,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = "34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("☄️", 0, Math.sin(time * 18) * 2);
    ctx.restore();
  }
}
