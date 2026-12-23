// Lantern Drift - pseudo-3D segment renderer: sunset sky over a rooftop city,
// wooden plank track with tiled roofs either side, lantern poles, water towers,
// laundry lines, item boxes, boost pads, hazards and the eight karts.
import { VIEW_W as W, VIEW_H as H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, DRAW_DIST, FOG_DENSITY, clamp, lerp, increase } from "./config.js";
import { PALETTE, findSegment } from "./track.js";

export const PLAYER_Z = CAM_H * CAM_DEPTH;

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- sky, sun, skyline ----------------------------------------------------
export function drawSky(ctx, race) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, "#2b1b4d");
  g.addColorStop(0.42, "#7a2d63");
  g.addColorStop(0.72, "#e35d3a");
  g.addColorStop(1, "#ffb35c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // low sun with a warm halo
  const sunX = W * 0.72 - (race.skyOffset * 14) % W;
  const sunY = H * 0.4;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 260);
  halo.addColorStop(0, "rgba(255,214,140,0.95)");
  halo.addColorStop(0.25, "rgba(255,160,80,0.55)");
  halo.addColorStop(1, "rgba(255,140,60,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 280, sunY - 280, 560, 560);
  ctx.fillStyle = "#ffe3a3";
  ctx.beginPath(); ctx.arc(sunX, sunY, 52, 0, Math.PI * 2); ctx.fill();
  // cloud bands
  ctx.fillStyle = "rgba(70,32,84,0.55)";
  for (let i = 0; i < 5; i++) {
    const cy = 46 + i * 52;
    const cx = ((i * 397 - race.skyOffset * (6 + i * 3)) % (W + 420) + W + 420) % (W + 420) - 210;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 190, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 120, cy + 10, 130, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawSkyline(ctx, race.skyOffset * 22, H * 0.52, "#4a2456", 0.75, 11);
  drawSkyline(ctx, race.skyOffset * 46, H * 0.565, "#33173f", 1, 23);
  // strings of paper lanterns sagging across the top corners
  drawLanternString(ctx, -30, 6, W * 0.46, 64, race.time);
  drawLanternString(ctx, W + 30, 2, W * 0.56, 58, race.time + 2);
}

function drawSkyline(ctx, offset, baseY, color, scale, seedStep) {
  ctx.fillStyle = color;
  let x = -((offset % 240) + 240) % 240 - 240;
  let i = Math.floor(offset / 240);
  while (x < W + 240) {
    const hgt = (46 + ((i * seedStep * 37) % 90)) * scale;
    const wid = 90 + ((i * seedStep * 53) % 110);
    ctx.fillRect(x, baseY - hgt, wid, hgt + 60);
    // pitched roof
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - hgt); ctx.lineTo(x + wid / 2, baseY - hgt - 26 * scale); ctx.lineTo(x + wid + 6, baseY - hgt);
    ctx.closePath(); ctx.fill();
    // lit windows
    ctx.fillStyle = "rgba(255,196,92,0.85)";
    for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 3; wx++) {
      if ((i * 7 + wy * 3 + wx * 5) % 3 === 0) ctx.fillRect(x + 14 + wx * (wid / 3.4), baseY - hgt + 16 + wy * 26 * scale, 7, 10);
    }
    ctx.fillStyle = color;
    x += wid + 26;
    i++;
  }
}

function drawLanternString(ctx, x1, y1, x2, y2, time) {
  const sag = 74;
  ctx.strokeStyle = "rgba(30,16,40,0.8)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, Math.max(y1, y2) + sag, x2, y2);
  ctx.stroke();
  const colors = ["#ff5a3c", "#ffd23f", "#ff8ac2", "#7ee0ff", "#9be15d"];
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    const px = lerp(lerp(x1, (x1 + x2) / 2, t), lerp((x1 + x2) / 2, x2, t), t);
    const py = lerp(lerp(y1, Math.max(y1, y2) + sag, t), lerp(Math.max(y1, y2) + sag, y2, t), t);
    const sway = Math.sin(time * 1.6 + i * 1.3) * 3;
    drawPaperLantern(ctx, px + sway, py + 17, 15, colors[i % colors.length]);
  }
}

export function drawPaperLantern(ctx, cx, cy, r, color) {
  const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, r * 2.6);
  glow.addColorStop(0, "rgba(255,220,150,0.75)");
  glow.addColorStop(1, "rgba(255,180,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy, r * 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(cx, cy, r * 0.82, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(120,40,20,0.45)";
  ctx.lineWidth = Math.max(1, r * 0.08);
  for (const f of [-0.5, 0, 0.5]) {
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.abs(r * 0.82 * f) + r * 0.14, r, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = "#5a3418";
  ctx.fillRect(cx - r * 0.34, cy - r - 3, r * 0.68, 4);
  ctx.fillRect(cx - r * 0.34, cy + r - 1, r * 0.68, 4);
}

// ---- roadside props -------------------------------------------------------
function drawProp(ctx, kind, cx, baseY, scale, race, seg) {
  const u = scale * W / 2; // pixels per world unit at this depth
  if (kind === "lantern") {
    const hgt = 1500 * u;
    if (hgt < 4) return;
    ctx.strokeStyle = "#3a2418";
    ctx.lineWidth = Math.max(1, 46 * u);
    ctx.beginPath(); ctx.moveTo(cx, baseY); ctx.lineTo(cx, baseY - hgt); ctx.stroke();
    const sway = Math.sin(race.time * 2 + seg.index) * 60 * u;
    drawPaperLantern(ctx, cx + sway, baseY - hgt - 190 * u, Math.max(2, 215 * u),
      ["#ff5a3c", "#ffd23f", "#ff8ac2", "#7ee0ff"][seg.index % 4]);
  } else if (kind === "tower") {
    const w = 1500 * u, hgt = 2100 * u;
    if (hgt < 8) return;
    ctx.strokeStyle = "#40281c";
    ctx.lineWidth = Math.max(1, 70 * u);
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, baseY); ctx.lineTo(cx - w * 0.2, baseY - hgt * 0.62);
    ctx.moveTo(cx + w * 0.34, baseY); ctx.lineTo(cx + w * 0.2, baseY - hgt * 0.62);
    ctx.moveTo(cx - w * 0.3, baseY - hgt * 0.3); ctx.lineTo(cx + w * 0.3, baseY - hgt * 0.3);
    ctx.stroke();
    ctx.fillStyle = "#8a4a30";
    roundRect(ctx, cx - w / 2, baseY - hgt, w, hgt * 0.42, w * 0.12); ctx.fill();
    ctx.fillStyle = "#5f3018";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.58, baseY - hgt); ctx.lineTo(cx, baseY - hgt * 1.22); ctx.lineTo(cx + w * 0.58, baseY - hgt);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,220,160,0.5)";
    ctx.fillRect(cx - w / 2, baseY - hgt * 0.8, w, hgt * 0.045);
  } else if (kind === "laundry") {
    const w = 1900 * u, hgt = 1250 * u;
    if (hgt < 8) return;
    ctx.strokeStyle = "#3a2418";
    ctx.lineWidth = Math.max(1, 40 * u);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY); ctx.lineTo(cx - w / 2, baseY - hgt);
    ctx.moveTo(cx + w / 2, baseY); ctx.lineTo(cx + w / 2, baseY - hgt);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,240,210,0.85)";
    ctx.lineWidth = Math.max(1, 16 * u);
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY - hgt);
    ctx.quadraticCurveTo(cx, baseY - hgt + hgt * 0.16, cx + w / 2, baseY - hgt);
    ctx.stroke();
    const cloth = ["#ff5a3c", "#ffd23f", "#7ee0ff", "#9be15d", "#ff8ac2"];
    for (let i = 0; i < 5; i++) {
      const t = 0.12 + i * 0.19;
      const px = cx - w / 2 + w * t;
      const py = baseY - hgt + Math.sin(t * Math.PI) * hgt * 0.08;
      const flap = Math.sin(race.time * 3 + i * 1.7 + seg.index) * w * 0.02;
      ctx.fillStyle = cloth[(i + seg.index) % cloth.length];
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + w * 0.14, py + flap);
      ctx.lineTo(px + w * 0.14 + flap, py + hgt * 0.3);
      ctx.lineTo(px + flap, py + hgt * 0.3);
      ctx.closePath(); ctx.fill();
    }
  } else if (kind === "house") {
    const w = 2600 * u, hgt = 1500 * u;
    if (hgt < 8) return;
    ctx.fillStyle = "#6e3b4e";
    ctx.fillRect(cx - w / 2, baseY - hgt * 0.62, w, hgt * 0.62);
    ctx.fillStyle = "#4a2438";
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.6, baseY - hgt * 0.62); ctx.lineTo(cx, baseY - hgt); ctx.lineTo(cx + w * 0.6, baseY - hgt * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd98a";
    for (let i = 0; i < 3; i++) ctx.fillRect(cx - w * 0.36 + i * w * 0.3, baseY - hgt * 0.45, w * 0.14, hgt * 0.2);
  } else if (kind === "sign") {
    const w = 1250 * u, hgt = 1150 * u;
    if (hgt < 10) return;
    ctx.fillStyle = "#3a2418";
    ctx.fillRect(cx - 30 * u, baseY - hgt, 60 * u, hgt);
    ctx.fillStyle = "#ffd23f";
    roundRect(ctx, cx - w / 2, baseY - hgt - hgt * 0.42, w, hgt * 0.46, 60 * u); ctx.fill();
    ctx.strokeStyle = "#7a4a12"; ctx.lineWidth = Math.max(1, 26 * u); ctx.stroke();
    if (w > 56) {
      ctx.fillStyle = "#5a3418";
      ctx.font = `900 ${Math.round(hgt * 0.3)}px system-ui, sans-serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("SHORTCUT >", cx, baseY - hgt - hgt * 0.19);
    }
  } else if (kind === "ramp") {
    const w = 1150 * u, hgt = 620 * u;
    if (hgt < 6) return;
    ctx.fillStyle = "#a9743f";
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, baseY); ctx.lineTo(cx + w / 2, baseY - hgt);
    ctx.lineTo(cx + w / 2, baseY); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#6e4520";
    ctx.lineWidth = Math.max(1, 34 * u);
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + (w / 4) * i, baseY - (hgt / 4) * i);
      ctx.lineTo(cx - w / 2 + (w / 4) * i, baseY);
      ctx.stroke();
    }
    ctx.fillStyle = "#ffd23f";
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.18, baseY - hgt * 0.72); ctx.lineTo(cx + w * 0.44, baseY - hgt * 0.92);
    ctx.lineTo(cx + w * 0.4, baseY - hgt * 0.6); ctx.closePath(); ctx.fill();
  }
}

// Start/finish gate: poles, checkered banner and a row of lanterns over the road.
function drawGate(ctx, cx, baseY, roadHalfW, race) {
  const hgt = roadHalfW * 1.05;
  if (hgt < 14) return;
  ctx.fillStyle = "#40281c";
  const poleW = Math.max(2, roadHalfW * 0.045);
  ctx.fillRect(cx - roadHalfW * 1.18, baseY - hgt, poleW, hgt);
  ctx.fillRect(cx + roadHalfW * 1.18 - poleW, baseY - hgt, poleW, hgt);
  const bw = roadHalfW * 2.42, bh = hgt * 0.2;
  const bx = cx - bw / 2, by = baseY - hgt;
  const cols = 16, rows = 2;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    ctx.fillStyle = (i + j) % 2 ? "#22252d" : "#f6ead8";
    ctx.fillRect(bx + (bw / cols) * i, by + (bh / rows) * j, bw / cols + 1, bh / rows + 1);
  }
  ctx.strokeStyle = "#40281c"; ctx.lineWidth = Math.max(1, poleW * 0.4);
  ctx.strokeRect(bx, by, bw, bh);
  const colors = ["#ff5a3c", "#ffd23f", "#ff8ac2", "#7ee0ff", "#9be15d"];
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    drawPaperLantern(ctx, bx + bw * t, by + bh + hgt * 0.1 + Math.sin(t * Math.PI) * hgt * 0.05,
      Math.max(2, roadHalfW * 0.075), colors[i % colors.length]);
  }
  void race;
}

// ---- item box / banana / firecracker --------------------------------------
export function drawItemBox(ctx, cx, cy, size, time, seed) {
  const bob = Math.sin(time * 3.2 + seed) * size * 0.08;
  const spin = Math.sin(time * 2.4 + seed);
  const w = size * (0.72 + Math.abs(spin) * 0.28);
  const glow = ctx.createRadialGradient(cx, cy + bob, 2, cx, cy + bob, size * 1.15);
  glow.addColorStop(0, "rgba(255,230,150,0.8)");
  glow.addColorStop(1, "rgba(255,190,80,0)");
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(cx, cy + bob, size * 1.15, 0, Math.PI * 2); ctx.fill();
  const g = ctx.createLinearGradient(cx, cy + bob - size / 2, cx, cy + bob + size / 2);
  g.addColorStop(0, "#ffe98a"); g.addColorStop(0.55, "#ffb52e"); g.addColorStop(1, "#f07d18");
  ctx.fillStyle = g;
  roundRect(ctx, cx - w / 2, cy + bob - size / 2, w, size, size * 0.16); ctx.fill();
  ctx.strokeStyle = "#fff3d6"; ctx.lineWidth = Math.max(1.5, size * 0.06); ctx.stroke();
  ctx.fillStyle = "#7a3410";
  ctx.font = `900 ${Math.round(size * 0.72)}px system-ui, sans-serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText("?", cx, cy + bob + size * 0.04);
}

function drawBanana(ctx, cx, baseY, size) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.fillStyle = "rgba(40,20,10,0.35)";
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.55, size * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffd23f";
  ctx.lineWidth = Math.max(2, size * 0.22);
  ctx.lineCap = "round";
  for (const a of [-0.9, -0.3, 0.35, 0.95]) {
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.32);
    ctx.quadraticCurveTo(Math.sin(a) * size * 0.55, -size * 0.42, Math.sin(a) * size * 0.72, -size * 0.05);
    ctx.stroke();
  }
  ctx.fillStyle = "#8a5a12";
  ctx.beginPath(); ctx.arc(0, -size * 0.36, size * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawFirecracker(ctx, cx, cy, size, time) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.sin(time * 22) * 0.16);
  ctx.fillStyle = "#e63b2e";
  roundRect(ctx, -size * 0.32, -size * 0.62, size * 0.64, size * 1.05, size * 0.14); ctx.fill();
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(-size * 0.32, -size * 0.2, size * 0.64, size * 0.2);
  ctx.strokeStyle = "#5a3418"; ctx.lineWidth = Math.max(1.5, size * 0.07);
  ctx.beginPath(); ctx.moveTo(0, -size * 0.62); ctx.quadraticCurveTo(size * 0.2, -size * 0.9, size * 0.34, -size * 0.98); ctx.stroke();
  // spark burst
  ctx.strokeStyle = "#ffe98a"; ctx.lineWidth = Math.max(1.5, size * 0.06);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + time * 9;
    ctx.beginPath();
    ctx.moveTo(size * 0.34 + Math.cos(a) * size * 0.1, -size * 0.98 + Math.sin(a) * size * 0.1);
    ctx.lineTo(size * 0.34 + Math.cos(a) * size * 0.3, -size * 0.98 + Math.sin(a) * size * 0.3);
    ctx.stroke();
  }
  ctx.restore();
}

// ---- the kart itself (rear view) ------------------------------------------
export function drawKart(ctx, cx, baseY, w, racer, race, opts = {}) {
  const h = w * 0.66;
  const tilt = opts.tilt || 0;
  ctx.save();
  // shadow stays on the roof even when the kart jumps
  ctx.fillStyle = "rgba(35,16,28,0.42)";
  ctx.beginPath();
  ctx.ellipse(cx, baseY + h * 0.02, w * (opts.airborne ? 0.34 : 0.52), h * 0.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(cx, baseY - (opts.lift || 0));
  ctx.rotate(tilt);
  if (racer.spin > 0) { // spin around the kart's centre, not its shadow
    ctx.translate(0, -h * 0.45);
    ctx.rotate(racer.spinAngle);
    ctx.translate(0, h * 0.45);
  }
  const st = racer.style;
  const bounce = Math.sin(race.time * 26 + racer.index * 2.1) * h * 0.012 * (racer.speed > 400 ? 1 : 0.3);
  ctx.translate(0, bounce);

  // boost flames
  if (racer.boost > 0) {
    for (const fx of [-0.2, 0.2]) {
      const fl = h * (0.34 + Math.sin(race.time * 42 + fx * 9) * 0.09);
      const fg = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
      fg.addColorStop(0, "#fff3b0"); fg.addColorStop(0.45, "#ff9a2e"); fg.addColorStop(1, "rgba(230,59,46,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(w * fx - w * 0.055, -h * 0.17);
      ctx.lineTo(w * fx + w * 0.055, -h * 0.17);
      ctx.lineTo(w * fx, -h * 0.17 + fl);
      ctx.closePath(); ctx.fill();
    }
  }
  // rear wheels
  ctx.fillStyle = "#1d2027";
  for (const sx of [-1, 1]) {
    roundRect(ctx, sx * w * 0.5 - w * 0.085, -h * 0.34, w * 0.17, h * 0.34, w * 0.05); ctx.fill();
    ctx.fillStyle = "#454c5c";
    roundRect(ctx, sx * w * 0.5 - w * 0.05, -h * 0.27, w * 0.1, h * 0.2, w * 0.035); ctx.fill();
    ctx.fillStyle = "#1d2027";
  }
  // body shell
  const bg = ctx.createLinearGradient(0, -h * 0.62, 0, 0);
  bg.addColorStop(0, st.body); bg.addColorStop(1, st.dark);
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(-w * 0.44, -h * 0.06);
  ctx.quadraticCurveTo(-w * 0.47, -h * 0.42, -w * 0.3, -h * 0.5);
  ctx.lineTo(w * 0.3, -h * 0.5);
  ctx.quadraticCurveTo(w * 0.47, -h * 0.42, w * 0.44, -h * 0.06);
  ctx.quadraticCurveTo(0, h * 0.04, -w * 0.44, -h * 0.06);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(30,14,20,0.55)"; ctx.lineWidth = Math.max(1, w * 0.012); ctx.stroke();
  // racing stripe + number plate
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.fillRect(-w * 0.07, -h * 0.5, w * 0.14, h * 0.42);
  ctx.fillStyle = "#fff8ea";
  roundRect(ctx, -w * 0.13, -h * 0.34, w * 0.26, h * 0.24, w * 0.04); ctx.fill();
  ctx.strokeStyle = st.dark; ctx.lineWidth = Math.max(1, w * 0.014); ctx.stroke();
  if (w > 46) {
    ctx.fillStyle = "#2b1b2e";
    ctx.font = `900 ${Math.round(h * 0.19)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(String(racer.index + 1), 0, -h * 0.21);
  }
  // exhausts
  ctx.fillStyle = "#8d97a8";
  for (const fx of [-0.2, 0.2]) { ctx.beginPath(); ctx.arc(w * fx, -h * 0.13, w * 0.045, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = "#2b2f38";
  for (const fx of [-0.2, 0.2]) { ctx.beginPath(); ctx.arc(w * fx, -h * 0.13, w * 0.026, 0, Math.PI * 2); ctx.fill(); }
  // rear wing on two struts
  ctx.fillStyle = st.dark;
  ctx.fillRect(-w * 0.3, -h * 0.72, w * 0.05, h * 0.24);
  ctx.fillRect(w * 0.25, -h * 0.72, w * 0.05, h * 0.24);
  ctx.fillStyle = st.body;
  roundRect(ctx, -w * 0.46, -h * 0.8, w * 0.92, h * 0.11, h * 0.05); ctx.fill();
  ctx.strokeStyle = "rgba(30,14,20,0.5)"; ctx.lineWidth = Math.max(1, w * 0.01); ctx.stroke();
  // seat + driver torso
  ctx.fillStyle = "#2b2f38";
  roundRect(ctx, -w * 0.19, -h * 0.72, w * 0.38, h * 0.3, w * 0.07); ctx.fill();
  ctx.fillStyle = st.dark;
  roundRect(ctx, -w * 0.155, -h * 0.86, w * 0.31, h * 0.34, w * 0.09); ctx.fill();
  // arms to the wheel
  ctx.strokeStyle = st.dark;
  ctx.lineWidth = w * 0.075; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-w * 0.14, -h * 0.78); ctx.lineTo(-w * 0.24, -h * 0.62); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.14, -h * 0.78); ctx.lineTo(w * 0.24, -h * 0.62); ctx.stroke();
  // scarf fluttering behind
  const flap = Math.sin(race.time * 9 + racer.index * 1.9) * w * 0.035;
  ctx.fillStyle = st.scarf;
  ctx.beginPath();
  ctx.moveTo(-w * 0.05, -h * 0.92);
  ctx.quadraticCurveTo(-w * 0.3, -h * 0.88 + flap, -w * 0.4, -h * 0.72 + flap * 1.6);
  ctx.quadraticCurveTo(-w * 0.22, -h * 0.7 + flap, -w * 0.02, -h * 0.8);
  ctx.closePath(); ctx.fill();
  // helmet
  const hr = w * 0.165;
  const hg = ctx.createRadialGradient(-hr * 0.35, -h * 1.02 - hr * 0.4, hr * 0.2, 0, -h * 1.02, hr * 1.25);
  hg.addColorStop(0, "#ffffff"); hg.addColorStop(0.35, st.helmet); hg.addColorStop(1, st.helmet);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, -h * 1.02, hr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(30,14,20,0.45)"; ctx.lineWidth = Math.max(1, w * 0.01); ctx.stroke();
  ctx.fillStyle = st.body;
  ctx.beginPath(); ctx.ellipse(0, -h * 1.02 - hr * 0.55, hr * 0.34, hr * 0.5, 0, Math.PI, Math.PI * 2); ctx.fill();
  // soap bubble shield
  if (racer.shield > 0) {
    const pulse = 1 + Math.sin(race.time * 5) * 0.03;
    ctx.fillStyle = "rgba(150,225,255,0.2)";
    ctx.strokeStyle = "rgba(190,240,255,0.85)";
    ctx.lineWidth = Math.max(1.5, w * 0.014);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.52, w * 0.58 * pulse, h * 0.72 * pulse, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.beginPath(); ctx.ellipse(-w * 0.24, -h * 0.86, w * 0.16, h * 0.14, -0.6, Math.PI * 0.9, Math.PI * 1.7); ctx.stroke();
  }
  ctx.restore();
  // name tag for rivals big enough to read
  if (opts.nameTag && w > 78) {
    ctx.font = "800 15px system-ui, sans-serif";
    const tw = ctx.measureText(racer.name).width + 18;
    const ty = baseY - (opts.lift || 0) - h * 1.32;
    ctx.fillStyle = "rgba(24,12,34,0.72)";
    roundRect(ctx, cx - tw / 2, ty - 12, tw, 24, 12); ctx.fill();
    ctx.fillStyle = st.body;
    ctx.beginPath(); ctx.arc(cx - tw / 2 + 13, ty, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff3d6";
    ctx.textAlign = "left"; ctx.textBaseline = "middle";
    ctx.fillText(racer.name, cx - tw / 2 + 23, ty + 1);
  }
}

// ---- main scene -----------------------------------------------------------
export function renderRace(ctx, race) {
  drawSky(ctx, race);
  const { segments, trackLength } = race.track;
  const player = race.player;
  const position = player.z;
  const baseSegment = findSegment(segments, position);
  const basePercent = (position % SEG_LEN) / SEG_LEN;
  const playerSegment = findSegment(segments, position + PLAYER_Z);
  const playerPercent = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  const cameraY = CAM_H + playerY + (player.airborne > 0 ? Math.sin((1.25 - player.airborne) / 1.25 * Math.PI) * 700 : 0);

  // Entities bucketed by segment index for the far-to-near pass.
  const bySegment = new Map();
  const addEnt = (kind, obj) => {
    const rel = obj.total - player.total;
    if (rel < -SEG_LEN * 2.5 || rel > DRAW_DIST * SEG_LEN) return;
    const idx = Math.floor((((obj.z % trackLength) + trackLength) % trackLength) / SEG_LEN) % segments.length;
    if (!bySegment.has(idx)) bySegment.set(idx, []);
    bySegment.get(idx).push({ kind, obj, percent: (((obj.z % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN });
  };
  for (const r of race.racers) if (!r.isPlayer) addEnt("kart", r);
  for (const h of race.hazards) addEnt("banana", h);
  for (const p of race.projectiles) addEnt("firecracker", p);

  let maxy = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const segment = segments[(baseSegment.index + n) % segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2) * 2.2);
    segment.clip = maxy;
    const camZ = position - (segment.looped ? trackLength : 0);
    project(segment.p1, player.x * ROAD_W - x, cameraY, camZ);
    project(segment.p2, player.x * ROAD_W - x - dx, cameraY, camZ);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAM_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxy) continue;
    drawn.push(segment);
    renderSegment(ctx, segment);
    maxy = segment.p1.screen.y;
  }

  // Sprites and karts, far to near.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const segment = drawn[n];
    const scale = segment.p1.screen.scale;
    const spriteX = segment.p1.screen.x;
    const spriteY = segment.p1.screen.y;
    for (const spr of segment.sprites) {
      const destX = spriteX + scale * spr.offset * ROAD_W * W / 2;
      drawProp(ctx, spr.kind, destX, spriteY, scale, race, segment);
    }
    if (segment.index === 9) drawGate(ctx, spriteX, spriteY, segment.p1.screen.w, race);
    for (const box of segment.boxes) {
      if (box.taken) continue;
      const destX = spriteX + scale * box.offset * ROAD_W * W / 2;
      const size = clamp(scale * 780 * W / 2, 0, 120);
      if (size > 5) drawItemBox(ctx, destX, spriteY - size * 0.95, size, race.time, segment.index + box.offset * 4);
    }
    const ents = bySegment.get(segment.index) || [];
    ents.sort((a, b) => b.percent - a.percent);
    for (const ent of ents) {
      const s = lerp(segment.p1.screen.scale, segment.p2.screen.scale, ent.percent);
      const ex = lerp(segment.p1.screen.x, segment.p2.screen.x, ent.percent) + s * ent.obj.x * ROAD_W * W / 2;
      const ey = lerp(segment.p1.screen.y, segment.p2.screen.y, ent.percent);
      if (ey > segment.clip + 4 && ent.kind !== "kart") continue;
      if (ent.kind === "kart") {
        const kw = clamp(s * 860 * W / 2, 0, 380);
        if (kw < 7) continue;
        const lift = ent.obj.airborne > 0 ? Math.sin((1.25 - ent.obj.airborne) / 1.25 * Math.PI) * kw * 0.55 : 0;
        drawKart(ctx, ex, ey, kw, ent.obj, race, {
          nameTag: true, lift, airborne: ent.obj.airborne > 0,
          tilt: ent.obj.drifting ? ent.obj.driftDir * 0.16 : 0,
        });
      } else if (ent.kind === "banana") {
        const size = clamp(s * 620 * W / 2, 0, 110);
        if (size > 5) drawBanana(ctx, ex, ey, size);
      } else if (ent.kind === "firecracker") {
        const size = clamp(s * 440 * W / 2, 0, 100);
        if (size > 5) drawFirecracker(ctx, ex, ey - size * 0.75, size, race.time);
      }
    }
    if (segment.fog > 0.03) {
      ctx.fillStyle = `rgba(238,138,84,${(segment.fog * 0.62).toFixed(3)})`;
      ctx.fillRect(0, segment.p2.screen.y, W, segment.p1.screen.y - segment.p2.screen.y);
    }
  }

  drawParticles(ctx, race);
  // The player's own kart, chase view, leaning with steering and drift.
  const speedPct = player.speed / (SEG_LEN * 62);
  const shakeX = player.shake > 0 ? (Math.random() - 0.5) * 9 * player.shake : 0;
  const lean = (player.steerVisual || 0) * 0.05 + (player.drifting ? player.driftDir * 0.21 : 0);
  const lift = player.airborne > 0 ? Math.sin((1.25 - player.airborne) / 1.25 * Math.PI) * 150 : 0;
  drawKart(ctx, W / 2 + shakeX, H - 24, 292, player, race, { tilt: lean, lift, airborne: player.airborne > 0 });
  // speed streaks while boosting
  if (player.boost > 0 && speedPct > 0.7) {
    ctx.strokeStyle = "rgba(255,240,210,0.4)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + race.time * 2;
      const r1 = 330 + (i % 3) * 60, r2 = r1 + 90;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * r2, H / 2 + Math.sin(a) * r2 * 0.62);
      ctx.stroke();
    }
  }
  void increase;
}

function renderSegment(ctx, segment) {
  const c = PALETTE[segment.color];
  const p1 = segment.p1.screen, p2 = segment.p2.screen;
  const r1 = p1.w * 1.14, r2 = p2.w * 1.14;
  // rooftop tiles either side, full width
  ctx.fillStyle = c.roof;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  // tile seams
  if (p1.y - p2.y > 7) {
    ctx.fillStyle = "rgba(90,40,30,0.35)";
    ctx.fillRect(0, p1.y - 2, W, 2);
  }
  polygon(ctx, p1.x - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - r2, p2.y, c.rumble);
  polygon(ctx, p1.x + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + r2, p2.y, c.rumble);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  // plank seams across the wooden track
  if (p1.y - p2.y > 9) {
    ctx.fillStyle = "rgba(60,34,18,0.4)";
    ctx.fillRect(p1.x - p1.w, p1.y - 2, p1.w * 2, 2);
  }
  // shortcut lane tint
  if (segment.shortcut) {
    polygon(ctx,
      p1.x + p1.w * 0.34, p1.y, p1.x + p1.w, p1.y,
      p2.x + p2.w, p2.y, p2.x + p2.w * 0.34, p2.y,
      "rgba(255,210,63,0.34)");
  }
  // boost pads: glowing chevrons painted on the planks
  for (const pad of segment.pads) {
    const w1 = p1.w * 0.3, w2 = p2.w * 0.3;
    const cx1 = p1.x + pad.offset * p1.w, cx2 = p2.x + pad.offset * p2.w;
    polygon(ctx, cx1 - w1, p1.y, cx1 + w1, p1.y, cx2 + w2, p2.y, cx2 - w2, p2.y, "rgba(80,220,255,0.75)");
    polygon(ctx, cx1 - w1 * 0.55, p1.y, cx1, p1.y - (p1.y - p2.y) * 0.55, cx1 + w1 * 0.55, p1.y,
      cx1, p1.y - (p1.y - p2.y) * 0.2, "rgba(255,255,255,0.9)");
  }
  if (c.lane) {
    const lw1 = Math.max(1, p1.w * 0.016), lw2 = Math.max(1, p2.w * 0.016);
    for (const laneX of [-1 / 3, 1 / 3]) {
      polygon(ctx,
        p1.x + laneX * p1.w - lw1, p1.y, p1.x + laneX * p1.w + lw1, p1.y,
        p2.x + laneX * p2.w + lw2, p2.y, p2.x + laneX * p2.w - lw2, p2.y, c.lane);
    }
  }
}

// Screen-space particles: drift smoke, landing dust, confetti.
export function drawParticles(ctx, race) {
  for (const p of race.particles) {
    const t = p.life / p.maxLife;
    ctx.globalAlpha = clamp(t, 0, 1) * (p.alpha ?? 0.55);
    ctx.fillStyle = p.color;
    if (p.rect) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.grow ? 1.6 - t * 0.6 : 1), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
export { roundRect };
