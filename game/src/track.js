// Lantern Drift - rooftop track layout: segment road, curves, hills, item boxes,
// boost pads, lantern poles, the shortcut ramp and the minimap outline.
import { SEG_LEN, RUMBLE, ROAD_W, easeIn, easeInOut, makeRng } from "./config.js";

export const PALETTE = {
  light: { road: "#8a5a3b", roof: "#c96f4a", rumble: "#f6ead8", lane: "#ffe9b8" },
  dark:  { road: "#7c4f33", roof: "#b95f3e", rumble: "#c93b2e", lane: null },
  start: { road: "#f2ede2", roof: "#c96f4a", rumble: "#22252d", lane: "#22252d" },
};

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],   // {kind, offset} roadside props
    boxes: [],     // {offset, taken, respawnAt}
    pads: [],      // {offset} boost chevrons
    shortcut: false,
    color: Math.floor(n / RUMBLE) % 2 ? "dark" : "light",
    fog: 0, clip: 0, looped: false,
  });
}

function addRoad(segments, enter, hold, leave, curve, y) {
  const startY = lastY(segments);
  const endY = startY + y * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

// Builds the full lap. Returns {segments, trackLength, shortcut:{from,to}, minimap:[{x,y}]}.
export function buildTrack(seed = 7) {
  const rng = makeRng(seed);
  const segments = [];
  addRoad(segments, 25, 25, 25, 0, 0);        // start straight under the lantern gate
  addRoad(segments, 30, 30, 30, 2, 5);       // gentle right, climbing
  addRoad(segments, 30, 30, 30, -3, -3);      // left sweeper down
  addRoad(segments, 25, 25, 25, 0, 7);       // hill crest
  addRoad(segments, 35, 35, 35, 4, -6);      // fast right
  addRoad(segments, 30, 30, 30, -2, 2);
  addRoad(segments, 40, 40, 40, -5, 0);      // the hairpin (shortcut cuts this)
  addRoad(segments, 25, 25, 25, 0, -4);
  addRoad(segments, 30, 30, 30, 3, 6);       // climb past the water towers
  addRoad(segments, 30, 30, 30, -4, -6);     // downhill left
  addRoad(segments, 20, 20, 20, 0, 0);        // run to the line
  // Close the loop: ease the height back to zero.
  const tail = segments.length;
  const y0 = lastY(segments);
  for (let n = 0; n < 30; n++) addSegment(segments, 0, easeInOut(y0, 0, (n + 1) / 30));
  void tail;

  const N = segments.length;
  const shortcutFrom = Math.floor(N * 0.52);
  const shortcutTo = Math.floor(N * 0.66);
  for (let i = shortcutFrom; i < shortcutFrom + 14; i++) segments[i % N].shortcut = true;

  // Roadside dressing + pickups, deterministic from the seed.
  for (let i = 0; i < N; i++) {
    const seg = segments[i];
    if (i % 6 === 0) seg.sprites.push({ kind: "lantern", offset: -1.55 });
    if (i % 6 === 3) seg.sprites.push({ kind: "lantern", offset: 1.55 });
    if (i % 37 === 10) seg.sprites.push({ kind: "tower", offset: rng() < 0.5 ? -2.6 : 2.6 });
    if (i % 23 === 7) seg.sprites.push({ kind: "laundry", offset: rng() < 0.5 ? -2.1 : 2.1 });
    if (i % 41 === 20) seg.sprites.push({ kind: "house", offset: rng() < 0.5 ? -3.1 : 3.1 });
    if (i % 46 === 24) { // item box row of three
      for (const off of [-0.55, 0, 0.55]) seg.boxes.push({ offset: off, taken: false, respawnAt: 0 });
    }
    if (i % 68 === 44) seg.pads.push({ offset: (Math.floor(i / 68) % 3 - 1) * 0.5 });
  }
  segments[shortcutFrom].sprites.push({ kind: "ramp", offset: 0.82 });
  segments[shortcutFrom + 2].sprites.push({ kind: "sign", offset: 1.7 });
  for (let i = 0; i < RUMBLE; i++) segments[i].color = "start";

  // Minimap outline: integrate heading from curve so the loop shape reads true.
  const minimap = [];
  let hx = 0, hy = 0, heading = -Math.PI / 2;
  for (let i = 0; i < N; i += 2) {
    heading += segments[i].curve * 0.0035;
    hx += Math.cos(heading); hy += Math.sin(heading);
    minimap.push({ x: hx, y: hy });
  }
  const xs = minimap.map(p => p.x), ys = minimap.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  for (const p of minimap) { p.x = (p.x - minX) / (maxX - minX || 1); p.y = (p.y - minY) / (maxY - minY || 1); }

  return { segments, trackLength: N * SEG_LEN, shortcut: { from: shortcutFrom, to: shortcutTo }, minimap };
}

export function findSegment(segments, z) {
  return segments[Math.floor(z / SEG_LEN) % segments.length];
}
export { ROAD_W };
