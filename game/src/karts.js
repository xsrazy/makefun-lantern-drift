// Lantern Drift - the eight racers: grid slots, per-kart state, live positions,
// lap counting and the spin-exactly-once hit rule with a short grace period.
import { RACER_STYLES, SEG_LEN, TOTAL_LAPS, clamp } from "./config.js";

// One racer. z is distance along the lap, total is race distance (laps folded in),
// x is lateral offset in road half-widths (-1..1 is on the wooden track).
export function makeRacer(index, isPlayer, playerStyleIndex) {
  const style = isPlayer ? RACER_STYLES[playerStyleIndex] : RACER_STYLES[index];
  return {
    index, isPlayer,
    name: isPlayer ? "YOU" : style.name,
    style,
    x: 0, z: 0, total: 0, speed: 0,
    lap: 1, lapStart: 0, bestLap: null, lastLap: null,
    position: index + 1, finished: false, finishTime: null,
    item: null, roulette: 0, rouletteShown: null,
    boost: 0, shield: 0, magnet: 0,
    spin: 0, spinAngle: 0, invuln: 0,
    drifting: false, driftDir: 0, driftCharge: 0,
    airborne: 0, jumpFrom: 0, jumpTo: 0,
    skill: 0.9 + ((index * 37) % 10) / 55,   // AI pace spread, deterministic
    laneSeed: index * 1.7,
    itemTimer: 2 + index,                    // AI decides when to fire its item
    offroad: false, shake: 0,
  };
}

// Staggered 2-wide grid. The player starts last so the whole field is in view,
// which is also the cover shot: seven rival karts ahead under the lantern gate.
export function placeOnGrid(racers, trackLength) {
  const order = racers.filter(r => !r.isPlayer).concat(racers.filter(r => r.isPlayer));
  order.forEach((r, slot) => {
    const row = Math.floor(slot / 2);
    r.x = r.isPlayer ? 0 : (slot % 2 === 0 ? -0.45 : 0.45);
    // Grid sits just before the start line (end of the lap), gate ahead in view.
    r.total = -(3 + row * 5 + (r.isPlayer ? 7.5 : 0)) * SEG_LEN;
    r.z = trackLength + r.total;
    r.speed = 0; r.lap = 1; r.finished = false; r.finishTime = null;
    r.item = null; r.roulette = 0; r.boost = 0; r.shield = 0; r.magnet = 0;
    r.spin = 0; r.invuln = 0; r.drifting = false; r.driftCharge = 0; r.airborne = 0;
    r.bestLap = null; r.lastLap = null; r.lapStart = 0;
    r.position = slot + 1;
  });
}

// Fold z wraps into total distance, count laps, stamp finish times.
export function advanceRacer(r, dz, trackLength, raceTime, events) {
  const prevTotal = r.total;
  r.z += dz;
  while (r.z >= trackLength) r.z -= trackLength;
  while (r.z < 0) r.z += trackLength;
  r.total += dz;
  const lapBefore = Math.floor(Math.max(0, prevTotal) / trackLength);
  const lapAfter = Math.floor(Math.max(0, r.total) / trackLength);
  if (lapAfter > lapBefore && prevTotal > 0) {
    const lapTime = raceTime - r.lapStart;
    r.lastLap = lapTime;
    if (r.bestLap == null || lapTime < r.bestLap) r.bestLap = lapTime;
    r.lapStart = raceTime;
    r.lap = Math.min(TOTAL_LAPS, lapAfter + 1);
    if (lapAfter >= TOTAL_LAPS && !r.finished) {
      r.finished = true;
      r.finishTime = raceTime;
      events.push({ type: "finish", racer: r });
    } else {
      events.push({ type: "lap", racer: r, lap: r.lap });
    }
  }
}

// Live race order: finishers by time, then everyone else by total distance.
export function updatePositions(racers) {
  const sorted = [...racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
  sorted.forEach((r, i) => { r.position = i + 1; });
  return sorted;
}

// A hit spins the kart exactly once: shield eats it, grace period ignores repeats.
export function hitRacer(r, events, source) {
  if (r.finished || r.spin > 0 || r.invuln > 0 || r.airborne > 0) return false;
  if (r.shield > 0) {
    r.shield = 0;
    r.invuln = 1.6;
    events.push({ type: "shieldpop", racer: r, source });
    return true;
  }
  r.spin = 1.15;
  r.spinAngle = 0;
  r.invuln = 2.4;
  r.boost = 0;
  r.drifting = false;
  r.driftCharge = 0;
  events.push({ type: "spin", racer: r, source });
  return true;
}

export function tickRacerTimers(r, dt) {
  r.boost = Math.max(0, r.boost - dt);
  r.shield = Math.max(0, r.shield - dt);
  r.magnet = Math.max(0, r.magnet - dt);
  r.invuln = Math.max(0, r.invuln - dt);
  if (r.spin > 0) {
    r.spin -= dt;
    r.spinAngle += dt * Math.PI * 2 / 1.15; // one full turn, then it stops
    r.speed = Math.max(0, r.speed - dt * 9000);
  }
  r.shake = clamp(r.shake - dt * 3, 0, 1);
}
