// harbour-scenery.js — paints the sunset lagoon the race lives in:
// water with lantern sparkle, a sand-and-grass island, kerbed asphalt
// with a checkered start line, the plank pier shortcut, palms,
// market stalls, moored boats and the lighthouse on the point.

import { TRACK_WIDTH, sampleAt } from "./track-geometry.js";

export const PALETTES = {
  dusk: {
    waterDeep: "#155e75", waterLight: "#1b7f96", sparkle: "#ffd98a",
    sand: "#f2d492", grass: "#57a773", grassDark: "#478a5f",
    asphalt: "#3c4453", asphaltEdge: "#2c333f", kerbA: "#e84855", kerbB: "#f6f1e7",
    line: "#f6e8c8", pier: "#a9744f", pierDark: "#8a5a3b",
    trunk: "#7a5230", palm: "#2e8b57", palmLight: "#43b06f",
    roof: ["#e84855", "#f4a259", "#2a9d8f", "#e9c46a", "#bc6c25"],
    lantern: "#ffca7a", sky: "#2b2a4a",
  },
  moonlit: {
    waterDeep: "#0b2a4a", waterLight: "#123f66", sparkle: "#cfe8ff",
    sand: "#cbb98a", grass: "#2f6b4f", grassDark: "#26573f",
    asphalt: "#2e3542", asphaltEdge: "#20262f", kerbA: "#d64550", kerbB: "#e8e4d8",
    line: "#dfe9f5", pier: "#8a5f40", pierDark: "#6f4a30",
    trunk: "#5d3f24", palm: "#1f6b45", palmLight: "#2e8b57",
    roof: ["#8e3b46", "#b07a45", "#1f6f66", "#b99b4e", "#7a4a24"],
    lantern: "#ffe3a3", sky: "#0a1024",
  },
};

function traceSamples(ctx, samples, offset = 0) {
  ctx.beginPath();
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    const x = s.x + -Math.sin(s.angle) * offset;
    const y = s.y + Math.cos(s.angle) * offset;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeTrack(ctx, samples, width, style, dash = null) {
  traceSamples(ctx, samples);
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.setLineDash(dash ?? []);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawWater(ctx, view, palette, time) {
  const grad = ctx.createLinearGradient(view.x, view.y, view.x + view.w, view.y + view.h);
  grad.addColorStop(0, palette.waterLight);
  grad.addColorStop(1, palette.waterDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // Lantern sparkle: deterministic glints that twinkle with time.
  ctx.fillStyle = palette.sparkle;
  for (let i = 0; i < 130; i++) {
    const gx = view.x + ((i * 379.7) % view.w);
    const gy = view.y + ((i * 613.3) % view.h);
    const tw = 0.25 + 0.55 * Math.abs(Math.sin(time * 1.7 + i * 1.31));
    ctx.globalAlpha = tw * 0.5;
    ctx.beginPath();
    ctx.ellipse(gx, gy, 7 + (i % 5) * 3, 1.8, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawIslandAndTrack(ctx, race, palette) {
  const samples = race.samples;
  strokeTrack(ctx, samples, TRACK_WIDTH + 210, palette.sand);
  strokeTrack(ctx, samples, TRACK_WIDTH + 150, palette.grass);
  // Mown grass bands following the circuit.
  strokeTrack(ctx, samples, TRACK_WIDTH + 150, palette.grassDark, [90, 90]);
  strokeTrack(ctx, samples, TRACK_WIDTH + 26, palette.asphaltEdge);
  strokeTrack(ctx, samples, TRACK_WIDTH + 14, palette.kerbB);
  strokeTrack(ctx, samples, TRACK_WIDTH + 14, palette.kerbA, [44, 44]);
  strokeTrack(ctx, samples, TRACK_WIDTH, palette.asphalt);
  // Racing-line dashes.
  traceSamples(ctx, samples);
  ctx.lineWidth = 5;
  ctx.strokeStyle = palette.line;
  ctx.globalAlpha = 0.55;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  drawStartLine(ctx, race, palette);
  drawPier(ctx, race, palette);
}

function drawStartLine(ctx, race, palette) {
  const s = sampleAt(race.samples, 0);
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const half = TRACK_WIDTH / 2;
  const rows = 3;
  const cols = 12;
  const cellW = 16;
  const cellH = (half * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? "#14181f" : "#f6f1e7";
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -half + c * cellH, cellW, cellH);
    }
  }
  // Start gantry: two lantern posts and a banner over the line.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#5d3f24";
    ctx.fillRect(-6, side * (half + 26) - 6, 12, 12);
    ctx.fillStyle = palette.lantern;
    ctx.beginPath();
    ctx.arc(0, side * (half + 26), 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPier(ctx, race, palette) {
  const pier = race.pier;
  const dx = pier.x2 - pier.x1;
  const dy = pier.y2 - pier.y1;
  const len = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx);
  ctx.save();
  ctx.translate(pier.x1, pier.y1);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(6, -pier.halfWidth + 10, len, pier.halfWidth * 2);
  ctx.fillStyle = palette.pier;
  ctx.fillRect(0, -pier.halfWidth, len, pier.halfWidth * 2);
  ctx.strokeStyle = palette.pierDark;
  ctx.lineWidth = 3;
  for (let x = 0; x < len; x += 34) {
    ctx.beginPath();
    ctx.moveTo(x, -pier.halfWidth);
    ctx.lineTo(x, pier.halfWidth);
    ctx.stroke();
  }
  ctx.fillStyle = palette.pierDark;
  ctx.fillRect(0, -pier.halfWidth, len, 8);
  ctx.fillRect(0, pier.halfWidth - 8, len, 8);
  // Lanterns down both rails of the pier.
  for (let x = 30; x < len; x += 92) {
    for (const side of [-1, 1]) {
      const glow = ctx.createRadialGradient(x, side * (pier.halfWidth - 4), 2, x, side * (pier.halfWidth - 4), 34);
      glow.addColorStop(0, "rgba(255,202,122,0.85)");
      glow.addColorStop(1, "rgba(255,202,122,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, side * (pier.halfWidth - 4), 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.lantern;
      ctx.beginPath();
      ctx.arc(x, side * (pier.halfWidth - 4), 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
  // Hand-painted shortcut sign at the pier mouth.
  ctx.save();
  ctx.translate(pier.x1, pier.y1 - pier.halfWidth - 34);
  ctx.rotate(angle + 0.12);
  ctx.fillStyle = "#6f4a30";
  ctx.fillRect(-86, -20, 172, 40);
  ctx.strokeStyle = "#f2d492";
  ctx.lineWidth = 3;
  ctx.strokeRect(-86, -20, 172, 40);
  ctx.fillStyle = "#ffe9bd";
  ctx.font = "bold 25px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("⚓ PIER CUT →", 0, 1);
  ctx.restore();
}

export function drawBoostPads(ctx, race, time) {
  for (const pad of race.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    const pulse = 0.75 + 0.25 * Math.sin(time * 6);
    ctx.fillStyle = `rgba(64,224,255,${0.30 * pulse})`;
    ctx.fillRect(-46, -74, 92, 148);
    ctx.strokeStyle = "#7df0ff";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    for (const off of [-26, 8]) {
      ctx.beginPath();
      ctx.moveTo(off - 16, -52);
      ctx.lineTo(off + 18, 0);
      ctx.lineTo(off - 16, 52);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawItemBoxes(ctx, race, time) {
  for (const box of race.itemBoxes) {
    if (race.now < box.respawnAt) continue;
    const bob = Math.sin(time * 3.4 + box.x * 0.01) * 4;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(time * 1.6 + box.x * 0.005);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 46);
    glow.addColorStop(0, "rgba(255,120,200,0.55)");
    glow.addColorStop(1, "rgba(255,120,200,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, "#ff8ad8");
    grad.addColorStop(0.5, "#a06bff");
    grad.addColorStop(1, "#57c8ff");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 3;
    const r = 21;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-(time * 1.6 + box.x * 0.005));
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 27px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("?", 0, 1);
    ctx.restore();
  }
}

function drawPalm(ctx, x, y, size, palette, lean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(0,0,0,0.20)";
  ctx.beginPath();
  ctx.ellipse(10, 12, size * 0.95, size * 0.4, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.trunk;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(lean * 14, -size * 0.4, lean * 26, -size * 0.72);
  ctx.stroke();
  ctx.translate(lean * 26, -size * 0.72);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + lean;
    ctx.strokeStyle = i % 2 ? palette.palm : palette.palmLight;
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(Math.cos(a) * size * 0.7, Math.sin(a) * size * 0.45 - 8,
      Math.cos(a) * size, Math.sin(a) * size * 0.62 + 12);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a5a3b";
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawStall(ctx, x, y, angle, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(-34, -20, 76, 52);
  ctx.fillStyle = "#8a5a3b";
  ctx.fillRect(-38, -26, 76, 52);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? "#f6f1e7" : color;
    ctx.fillRect(-42 + i * 14, -32, 14, 64);
  }
  ctx.strokeStyle = "rgba(0,0,0,0.25)";
  ctx.lineWidth = 2;
  ctx.strokeRect(-42, -32, 84, 64);
  ctx.restore();
}

function drawBoat(ctx, x, y, angle, color, time) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 1.3 + x) * 3);
  ctx.rotate(angle);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath();
  ctx.ellipse(-52, 0, 46, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(58, 0);
  ctx.lineTo(18, -19);
  ctx.lineTo(-46, -15);
  ctx.lineTo(-58, 0);
  ctx.lineTo(-46, 15);
  ctx.lineTo(18, 19);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#f6f1e7";
  ctx.fillRect(-30, -11, 44, 22);
  ctx.strokeStyle = "#5d3f24";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(6, 0);
  ctx.lineTo(6, -4);
  ctx.stroke();
  ctx.fillStyle = "#ffca7a";
  ctx.beginPath();
  ctx.arc(48, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, x, y, palette, time) {
  ctx.save();
  ctx.translate(x, y);
  const beam = ctx.createRadialGradient(0, 0, 8, 0, 0, 210);
  beam.addColorStop(0, "rgba(255,227,163,0.5)");
  beam.addColorStop(1, "rgba(255,227,163,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(12, 16, 46, 20, 0.3, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? "#e84855" : "#f6f1e7";
    ctx.beginPath();
    ctx.arc(0, 0, 40 - i * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = palette.lantern;
  ctx.beginPath();
  ctx.arc(0, 0, 13 + Math.sin(time * 2.4) * 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Decorations anchor to centreline samples so the mirrored moonlit
// circuit dresses itself correctly too.
export function drawScenery(ctx, race, palette, time) {
  const samples = race.samples;
  for (let i = 0; i < samples.length; i += 24) {
    const s = samples[i];
    const side = (i / 24) % 2 ? 1 : -1;
    const off = TRACK_WIDTH / 2 + 58 + ((i * 37) % 46);
    const x = s.x + -Math.sin(s.angle) * off * side;
    const y = s.y + Math.cos(s.angle) * off * side;
    if ((i / 24) % 3 === 0) {
      drawPalm(ctx, x, y, 42 + (i % 17), palette, side);
    } else {
      // Trackside lantern on a post.
      ctx.fillStyle = "#5d3f24";
      ctx.fillRect(x - 3, y - 3, 6, 6);
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 40);
      glow.addColorStop(0, "rgba(255,202,122,0.8)");
      glow.addColorStop(1, "rgba(255,202,122,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = palette.lantern;
      ctx.beginPath();
      ctx.arc(x, y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 9; i++) {
    const s = sampleAt(samples, (0.52 + i * 0.016) * samples.length);
    const off = TRACK_WIDTH / 2 + 96;
    drawStall(ctx, s.x + Math.sin(s.angle) * off, s.y - Math.cos(s.angle) * off,
      s.angle, palette.roof[i % palette.roof.length]);
  }
  const boats = [[0.08, -330], [0.30, 360], [0.58, -380], [0.79, 340], [0.94, -320]];
  boats.forEach(([frac, off], i) => {
    const s = sampleAt(samples, frac * samples.length);
    drawBoat(ctx, s.x + -Math.sin(s.angle) * off, s.y + Math.cos(s.angle) * off,
      s.angle + 0.5, palette.roof[i % palette.roof.length], time);
  });
  const point = sampleAt(samples, 0.335 * samples.length);
  drawLighthouse(ctx, point.x + 250, point.y - 190, palette, time);
}
