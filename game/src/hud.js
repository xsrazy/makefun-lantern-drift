// Lantern Drift - heads-up display and screens: lap/position/timer, item slot with
// roulette, minimap with coloured dots, speedometer, countdown lights, title menu
// with kart colour picker, pause card and the finish podium with standings.
import { VIEW_W as W, VIEW_H as H, ITEMS, RACER_STYLES, TOTAL_LAPS, MAX_SPEED, formatTime, clamp } from "./config.js";
import { roundRect, drawKart, drawPaperLantern } from "./render.js";

const INK = "#fff3d6";
const PANEL = "rgba(26,13,38,0.78)";

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = PANEL;
  roundRect(ctx, x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = "rgba(255,205,130,0.55)";
  ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, color = INK, align = "left", weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

// Item icons drawn as simple readable shapes (also used in the roulette).
export function drawItemIcon(ctx, key, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  if (key === "rocket") {
    ctx.rotate(0.5);
    ctx.fillStyle = "#f6ead8";
    ctx.beginPath(); ctx.moveTo(0, -s * 0.52); ctx.quadraticCurveTo(s * 0.3, -s * 0.1, s * 0.22, s * 0.3);
    ctx.lineTo(-s * 0.22, s * 0.3); ctx.quadraticCurveTo(-s * 0.3, -s * 0.1, 0, -s * 0.52); ctx.fill();
    ctx.fillStyle = "#e63b2e";
    ctx.beginPath(); ctx.moveTo(-s * 0.22, s * 0.3); ctx.lineTo(-s * 0.48, s * 0.52); ctx.lineTo(-s * 0.05, s * 0.42); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(s * 0.22, s * 0.3); ctx.lineTo(s * 0.48, s * 0.52); ctx.lineTo(s * 0.05, s * 0.42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#2477d6";
    ctx.beginPath(); ctx.arc(0, -s * 0.12, s * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ff9a2e";
    ctx.beginPath(); ctx.moveTo(-s * 0.14, s * 0.34); ctx.lineTo(s * 0.14, s * 0.34); ctx.lineTo(0, s * 0.68); ctx.closePath(); ctx.fill();
  } else if (key === "bubble") {
    ctx.fillStyle = "rgba(150,225,255,0.35)";
    ctx.strokeStyle = "#bdefff"; ctx.lineWidth = s * 0.07;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.44, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath(); ctx.ellipse(-s * 0.17, -s * 0.2, s * 0.15, s * 0.09, -0.7, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(s * 0.2, s * 0.22, s * 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (key === "magnet") {
    ctx.strokeStyle = "#ff4fa3"; ctx.lineWidth = s * 0.26; ctx.lineCap = "butt";
    ctx.beginPath(); ctx.arc(0, -s * 0.05, s * 0.3, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-s * 0.3, -s * 0.05); ctx.lineTo(-s * 0.3, s * 0.34); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.05); ctx.lineTo(s * 0.3, s * 0.34); ctx.stroke();
    ctx.fillStyle = "#f6ead8";
    ctx.fillRect(-s * 0.43, s * 0.2, s * 0.26, s * 0.2);
    ctx.fillRect(s * 0.17, s * 0.2, s * 0.26, s * 0.2);
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = s * 0.06;
    for (const sx of [-0.3, 0, 0.3]) {
      ctx.beginPath(); ctx.moveTo(sx * s, s * 0.48); ctx.lineTo(sx * s, s * 0.62); ctx.stroke();
    }
  } else if (key === "banana") {
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = s * 0.17; ctx.lineCap = "round";
    for (const a of [-0.95, -0.32, 0.35, 0.98]) {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.28);
      ctx.quadraticCurveTo(Math.sin(a) * s * 0.5, -s * 0.36, Math.sin(a) * s * 0.66, s * 0.18);
      ctx.stroke();
    }
    ctx.fillStyle = "#8a5a12";
    ctx.beginPath(); ctx.arc(0, -s * 0.32, s * 0.11, 0, Math.PI * 2); ctx.fill();
  } else if (key === "firecracker") {
    ctx.fillStyle = "#e63b2e";
    roundRect(ctx, -s * 0.24, -s * 0.34, s * 0.48, s * 0.78, s * 0.1); ctx.fill();
    ctx.fillStyle = "#ffd23f";
    ctx.fillRect(-s * 0.24, -s * 0.08, s * 0.48, s * 0.18);
    ctx.strokeStyle = "#ffe98a"; ctx.lineWidth = s * 0.06;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * s * 0.12, -s * 0.52 + Math.sin(a) * s * 0.12);
      ctx.lineTo(Math.cos(a) * s * 0.3, -s * 0.52 + Math.sin(a) * s * 0.3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawHud(ctx, race) {
  const p = race.player;
  // lap + times, top left
  panel(ctx, 22, 20, 268, 132);
  text(ctx, `LAP ${p.lap}/${TOTAL_LAPS}`, 42, 50, 40, "#ffd23f");
  text(ctx, `TIME  ${formatTime(race.time)}`, 42, 92, 21);
  text(ctx, `BEST  ${formatTime(p.bestLap)}`, 42, 122, 19, "#bdefff");
  // position, top right
  panel(ctx, W - 196, 20, 174, 104);
  text(ctx, "POS", W - 172, 46, 19, "#ffb3e2");
  text(ctx, `${p.position}`, W - 112, 78, 62, "#ffffff", "center", 900);
  text(ctx, "/ 8", W - 58, 92, 26, "#ffd9a8", "center");
  // item slot under position
  const ix = W - 196, iy = 138, iw = 174, ih = 96;
  panel(ctx, ix, iy, iw, ih);
  const shown = p.roulette > 0 ? p.rouletteShown : p.item;
  if (shown) {
    drawItemIcon(ctx, shown, ix + 42, iy + ih / 2, 68);
    text(ctx, ITEMS[shown].short, ix + 84, iy + 34, 20, ITEMS[shown].color);
    text(ctx, p.roulette > 0 ? "rolling..." : "SPACE = use", ix + 84, iy + 64, 15, "#d9c8ff");
  } else {
    text(ctx, "ITEM", ix + iw / 2, iy + 34, 19, "#9d8fc4", "center");
    text(ctx, "grab a ? box", ix + iw / 2, iy + 64, 17, "#cbbde8", "center");
  }
  if (p.shield > 0 || p.magnet > 0) {
    panel(ctx, ix, iy + ih + 8, iw, 38, 12);
    text(ctx, p.magnet > 0 ? "MAGNET PULL!" : "SHIELD UP", ix + iw / 2, iy + ih + 28, 18,
      p.magnet > 0 ? "#ff8ac2" : "#7ee0ff", "center");
  }
  drawMinimap(ctx, race);
  drawSpeedo(ctx, race);
  // centre message (lap calls, shortcut, item ready)
  if (race.message && race.time < race.message.until) {
    const a = clamp((race.message.until - race.time) / 0.4, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = "900 54px system-ui, sans-serif";
    const tw = ctx.measureText(race.message.text).width;
    panel(ctx, W / 2 - tw / 2 - 34, 128, tw + 68, 84, 22);
    text(ctx, race.message.text, W / 2, 172, 54, race.message.color || "#ffd23f", "center", 900);
    ctx.globalAlpha = 1;
  }
  // mute + pause hints
  text(ctx, race.audio.muted ? "M: sound off" : "M: sound on   P: pause", 26, H - 24, 16, "rgba(255,243,214,0.75)");
}

function drawMinimap(ctx, race) {
  const x = 22, y = H - 252, w = 216, h = 196;
  panel(ctx, x, y, w, h, 18);
  text(ctx, "ROOFTOP LOOP", x + w / 2, y + 22, 15, "#ffd9a8", "center");
  const pts = race.track.minimap;
  const px = (pt) => x + 22 + pt.x * (w - 44);
  const py = (pt) => y + 42 + pt.y * (h - 64);
  ctx.strokeStyle = "rgba(255,243,214,0.9)";
  ctx.lineWidth = 9; ctx.lineJoin = "round";
  ctx.beginPath();
  pts.forEach((pt, i) => i === 0 ? ctx.moveTo(px(pt), py(pt)) : ctx.lineTo(px(pt), py(pt)));
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = "#8a5a3b";
  ctx.lineWidth = 5;
  ctx.beginPath();
  pts.forEach((pt, i) => i === 0 ? ctx.moveTo(px(pt), py(pt)) : ctx.lineTo(px(pt), py(pt)));
  ctx.closePath(); ctx.stroke();
  // start tick
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(px(pts[0]) - 3, py(pts[0]) - 8, 6, 16);
  const L = race.track.trackLength;
  for (const r of [...race.racers].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0))) {
    const f = (((r.z % L) + L) % L) / L;
    const pt = pts[Math.floor(f * pts.length) % pts.length];
    ctx.fillStyle = r.style.body;
    ctx.strokeStyle = r.isPlayer ? "#ffffff" : "rgba(20,10,30,0.8)";
    ctx.lineWidth = r.isPlayer ? 3 : 1.6;
    ctx.beginPath(); ctx.arc(px(pt), py(pt), r.isPlayer ? 8 : 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
}

function drawSpeedo(ctx, race) {
  const p = race.player;
  const x = W - 238, y = H - 150, w = 216, h = 104;
  panel(ctx, x, y, w, h, 18);
  const kmh = Math.round((p.speed / MAX_SPEED) * 148);
  text(ctx, `${kmh}`, x + 86, y + 42, 54, p.boost > 0 ? "#7ee0ff" : "#ffffff", "center", 900);
  text(ctx, "km/h", x + 152, y + 56, 19, "#ffd9a8");
  // drift charge / boost bar
  const frac = p.drifting ? clamp(p.driftCharge / 1.1, 0, 1) : clamp(p.boost / 2.3, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  roundRect(ctx, x + 20, y + 76, w - 40, 13, 7); ctx.fill();
  if (frac > 0.02) {
    ctx.fillStyle = p.drifting ? (frac >= 0.5 ? "#ffd23f" : "#ff8ac2") : "#7ee0ff";
    roundRect(ctx, x + 20, y + 76, (w - 40) * frac, 13, 7); ctx.fill();
  }
  if (p.drifting || p.boost > 0 || p.offroad) {
    text(ctx, p.drifting ? "DRIFT - release for boost" : p.boost > 0 ? "BOOST!" : "OFF-ROAD - slow!",
      x + w / 2, y - 18, 19, p.offroad && !p.drifting && p.boost <= 0 ? "#ff9a7a" : "#ffd23f", "center");
  }
}

// Countdown: three red lamps then green, big number in the middle.
export function drawCountdown(ctx, race) {
  const t = race.countdown; // 3.6 -> 0
  const lit = t > 2.6 ? 1 : t > 1.6 ? 2 : t > 0.6 ? 3 : 0;
  const go = t <= 0.6;
  panel(ctx, W / 2 - 150, 82, 300, 92, 24);
  for (let i = 0; i < 3; i++) {
    const cx = W / 2 - 84 + i * 84, cy = 128;
    const on = go || i < lit;
    ctx.fillStyle = on ? (go ? "#2fae5f" : "#e63b2e") : "rgba(255,255,255,0.14)";
    ctx.beginPath(); ctx.arc(cx, cy, 31, 0, Math.PI * 2); ctx.fill();
    if (on) {
      ctx.strokeStyle = go ? "rgba(120,255,170,0.8)" : "rgba(255,140,120,0.8)";
      ctx.lineWidth = 5; ctx.stroke();
    }
  }
  text(ctx, go ? "GO!" : String(Math.max(1, Math.ceil(t - 0.6))), W / 2, 240, 88, go ? "#7dff9a" : "#ffd23f", "center", 900);
  text(ctx, "Hold W / Up to launch", W / 2, 302, 24, INK, "center");
}

// ---- title menu -------------------------------------------------------------
export const MENU_LAYOUT = {
  start: { x: W / 2 - 190, y: 548, w: 380, h: 76 },
  swatch: (i) => ({ x: W / 2 - 4 * 86 + i * 86 + 6, y: 428, w: 74, h: 74 }),
};

export function drawMenu(ctx, race) {
  ctx.fillStyle = "rgba(24,10,38,0.42)";
  ctx.fillRect(0, 0, W, H);
  // title with lantern dots
  drawPaperLantern(ctx, W / 2 - 418, 118, 30, "#ff5a3c");
  drawPaperLantern(ctx, W / 2 + 418, 118, 30, "#ffd23f");
  text(ctx, "LANTERN DRIFT", W / 2, 122, 96, "#ffd23f", "center", 900);
  text(ctx, "R O O F T O P   R U M B L E", W / 2, 182, 30, "#ffb3e2", "center", 800);
  text(ctx, "8 karts - 3 laps - sunset rooftops - items, drifts and one sneaky shortcut ramp",
    W / 2, 228, 23, INK, "center");
  panel(ctx, W / 2 - 392, 262, 784, 132, 20);
  text(ctx, "WASD / Arrows drive      SHIFT drift (release = mini-boost)      SPACE use item", W / 2, 298, 23, INK, "center");
  text(ctx, "Grab ? boxes: Paper Rocket, Soap Bubble shield, Kite Magnet, Banana Peel, Firecracker", W / 2, 338, 21, "#bdefff", "center");
  text(ctx, "Boost pads kick, roof tiles slow you down, P pauses, M mutes", W / 2, 372, 21, "#ffd9a8", "center");
  text(ctx, "Pick your kart colour:", W / 2, 414, 21, INK, "center");
  RACER_STYLES.forEach((st, i) => {
    const r = MENU_LAYOUT.swatch(i);
    const picked = race.playerStyle === i;
    ctx.fillStyle = st.body;
    roundRect(ctx, r.x, r.y, r.w, r.h, 16); ctx.fill();
    ctx.strokeStyle = picked ? "#ffffff" : "rgba(20,10,30,0.6)";
    ctx.lineWidth = picked ? 5 : 2; ctx.stroke();
    ctx.fillStyle = st.helmet;
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + 30, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, st.colorName.split(" ")[0].toUpperCase(), r.x + r.w / 2, r.y + 60, 14, "#ffffff", "center", 900);
  });
  const b = MENU_LAYOUT.start;
  const pulse = 1 + Math.sin(race.time * 4) * 0.015;
  ctx.save();
  ctx.translate(W / 2, b.y + b.h / 2); ctx.scale(pulse, pulse); ctx.translate(-W / 2, -(b.y + b.h / 2));
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, "#ff8a3c"); g.addColorStop(1, "#e63b2e");
  ctx.fillStyle = g;
  roundRect(ctx, b.x, b.y, b.w, b.h, 24); ctx.fill();
  ctx.strokeStyle = "#ffe9b8"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "START RACE", W / 2, b.y + b.h / 2 + 2, 40, "#ffffff", "center", 900);
  ctx.restore();
  text(ctx, "or press Enter", W / 2, 656, 19, "rgba(255,243,214,0.85)", "center");
}

export function drawPause(ctx, race) {
  ctx.fillStyle = "rgba(20,8,34,0.62)";
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 260, 210, 520, 300, 26);
  text(ctx, "PAUSED", W / 2, 282, 58, "#ffd23f", "center", 900);
  text(ctx, `Lap ${race.player.lap}/${TOTAL_LAPS} - Position ${race.player.position}/8 - ${formatTime(race.time)}`,
    W / 2, 342, 24, INK, "center");
  text(ctx, "P / Esc resume      R restart race      M mute", W / 2, 404, 22, "#bdefff", "center");
  text(ctx, "Shift drift, release for mini-boost. Space fires your item.", W / 2, 448, 20, "#ffd9a8", "center");
}

// ---- finish podium ----------------------------------------------------------
export const FINISH_LAYOUT = { again: { x: W / 2 - 190, y: 622, w: 380, h: 66 } };

export function drawFinish(ctx, race) {
  ctx.fillStyle = "rgba(24,10,38,0.5)";
  ctx.fillRect(0, 0, W, H);
  const p = race.player;
  const title = p.position === 1 ? "YOU WIN THE ROOFTOP CUP!" : `FINISHED ${ordinal(p.position)} OF 8`;
  text(ctx, title, W / 2, 66, 58, p.position === 1 ? "#ffd23f" : "#ffffff", "center", 900);
  text(ctx, `Your time ${formatTime(p.finishTime ?? race.time)}   -   Best lap ${formatTime(p.bestLap)}`,
    W / 2, 114, 25, "#bdefff", "center");
  // podium blocks with the top three karts
  const order = race.standings;
  const blocks = [
    { racer: order[1], x: W / 2 - 330, top: 332, label: "2" },
    { racer: order[0], x: W / 2, top: 262, label: "1" },
    { racer: order[2], x: W / 2 + 330, top: 388, label: "3" },
  ];
  for (const b of blocks) {
    if (!b.racer) continue;
    const bw = 252;
    ctx.fillStyle = b.label === "1" ? "#c9971f" : b.label === "2" ? "#8d97a8" : "#a86a3a";
    roundRect(ctx, b.x - bw / 2, b.top + 118, bw, 492 - (b.top + 118), 12); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(b.x - bw / 2, b.top + 118, bw, 14);
    text(ctx, b.label, b.x, Math.min(b.top + 196, 448), 64, "rgba(255,255,255,0.92)", "center", 900);
    drawKart(ctx, b.x, b.top + 118, 216, b.racer, race, {});
    text(ctx, b.racer.name, b.x, b.top - 88, 27, b.racer.isPlayer ? "#ffd23f" : INK, "center", 900);
  }
  // full standings strip
  panel(ctx, W / 2 - 470, 492, 940, 112, 18);
  order.forEach((r, i) => {
    const cx = W / 2 - 412 + i * 118;
    ctx.fillStyle = r.style.body;
    ctx.beginPath(); ctx.arc(cx, 532, 17, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = r.isPlayer ? "#ffffff" : "rgba(20,10,30,0.7)";
    ctx.lineWidth = r.isPlayer ? 3.5 : 1.6; ctx.stroke();
    text(ctx, `${i + 1}`, cx, 533, 19, "#ffffff", "center", 900);
    text(ctx, r.name, cx, 570, 16, r.isPlayer ? "#ffd23f" : INK, "center", 800);
  });
  const b = FINISH_LAYOUT.again;
  const g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
  g.addColorStop(0, "#ff8a3c"); g.addColorStop(1, "#e63b2e");
  ctx.fillStyle = g;
  roundRect(ctx, b.x, b.y, b.w, b.h, 22); ctx.fill();
  ctx.strokeStyle = "#ffe9b8"; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, "RACE AGAIN (R)", W / 2, b.y + b.h / 2 + 2, 32, "#ffffff", "center", 900);
}

export function ordinal(n) {
  return n + (["th", "st", "nd", "rd"][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || "th");
}
