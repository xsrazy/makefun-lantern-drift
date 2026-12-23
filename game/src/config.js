// Lantern Drift - shared constants, racer colours, item names and small math helpers.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2150;          // half-width of the wooden rooftop track
export const LANES = 3;
export const CAM_H = 1260;           // chase camera height
export const CAM_DEPTH = 0.84;       // 1 / tan(fov/2)
export const DRAW_DIST = 150;        // segments drawn ahead
export const FOG_DENSITY = 4.2;
export const MAX_SPEED = SEG_LEN * 62;
export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeIn = (a, b, t) => a + (b - a) * t * t;
export const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = pct / 2;
  return !(x1 + w1 * half < x2 - w2 * half || x1 - w1 * half > x2 + w2 * half);
};
export const increase = (start, inc, max) => {
  let r = start + inc;
  while (r >= max) r -= max;
  while (r < 0) r += max;
  return r;
};
// Deterministic seeded RNG so screenshot poses and AI moods are reproducible.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export function formatTime(t) {
  if (!isFinite(t) || t == null) return "--:--.---";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  const ms = Math.floor((t % 1) * 1000);
  return `${m}:${String(s).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

// Eight original racers: colour name, body, dark shade, helmet, scarf.
export const RACER_STYLES = [
  { name: "YOU",        colorName: "Chili Red",    body: "#e63b2e", dark: "#9e1f16", helmet: "#ffd23f", scarf: "#fff3d6" },
  { name: "KUNYIT",     colorName: "Turmeric",     body: "#f5b301", dark: "#a97a00", helmet: "#e63b2e", scarf: "#7a4a12" },
  { name: "PANDAN",     colorName: "Pandan Green", body: "#2fae5f", dark: "#176b38", helmet: "#fff3d6", scarf: "#ffd23f" },
  { name: "LAUT",       colorName: "Sea Blue",     body: "#2477d6", dark: "#144a8a", helmet: "#7ee0ff", scarf: "#ffffff" },
  { name: "TERONG",     colorName: "Eggplant",     body: "#8b3fbf", dark: "#57257c", helmet: "#ffb3e2", scarf: "#ffd23f" },
  { name: "JERUK",      colorName: "Orange",       body: "#f97316", dark: "#a34a08", helmet: "#2fae5f", scarf: "#fff3d6" },
  { name: "BERAS",      colorName: "Rice White",   body: "#f2ede2", dark: "#b8ad97", helmet: "#e63b2e", scarf: "#2477d6" },
  { name: "ARANG",      colorName: "Charcoal",     body: "#3a3f4a", dark: "#1d2027", helmet: "#f5b301", scarf: "#e63b2e" },
];

// The five pickup items. Shape + colour read before they hit you.
export const ITEMS = {
  rocket:      { label: "Paper Rocket",  short: "ROCKET",  color: "#ff5a3c", desc: "Big boost" },
  bubble:      { label: "Soap Bubble",   short: "SHIELD",  color: "#7ee0ff", desc: "Blocks one hit" },
  magnet:      { label: "Kite Magnet",   short: "MAGNET",  color: "#ff4fa3", desc: "Pull to kart ahead" },
  banana:      { label: "Banana Peel",   short: "BANANA",  color: "#ffd23f", desc: "Drop behind you" },
  firecracker: { label: "Firecracker",   short: "CRACKER", color: "#ff8a00", desc: "Shoot straight ahead" },
};
export const ITEM_KEYS = Object.keys(ITEMS);
