// Lantern Drift - item boxes, the roulette, and the five items: Paper Rocket boost,
// Soap Bubble shield, Kite Magnet comeback, Banana Peel drop, Firecracker shot.
import { ITEM_KEYS, SEG_LEN, overlap } from "./config.js";
import { findSegment } from "./track.js";
import { hitRacer } from "./karts.js";

// Weighted by race position: leaders get defence, tail-enders get comebacks.
export function rollItem(position, rng) {
  const table = position <= 2
    ? ["banana", "banana", "bubble", "firecracker", "rocket"]
    : position <= 5
      ? ["rocket", "bubble", "firecracker", "banana", "magnet"]
      : ["rocket", "rocket", "magnet", "magnet", "firecracker", "bubble"];
  return table[Math.floor(rng() * table.length)];
}

// Drive over a floating box -> roulette spins, then the item lands in the slot.
export function checkBoxPickup(race, r) {
  if (r.item || r.roulette > 0 || r.finished) return;
  const seg = findSegment(race.track.segments, r.z);
  for (const box of seg.boxes) {
    if (box.taken) continue;
    if (overlap(r.x, 0.34, box.offset, 0.3, 1.4)) {
      box.taken = true;
      box.respawnAt = race.time + 6;
      r.roulette = 0.85;
      race.events.push({ type: "pickup", racer: r });
      return;
    }
  }
}

export function tickRoulette(race, r, dt) {
  if (r.roulette <= 0) return;
  r.roulette -= dt;
  r.rouletteShown = ITEM_KEYS[Math.floor(race.time * 14 + r.index * 3) % ITEM_KEYS.length];
  if (r.roulette <= 0) {
    r.item = rollItem(r.position, race.rng);
    r.rouletteShown = null;
    race.events.push({ type: "itemready", racer: r, item: r.item });
  }
}

// Fire the held item. Hazards and projectiles live on the race object.
export function useItem(race, r) {
  if (!r.item || r.spin > 0 || r.finished) return false;
  const item = r.item;
  r.item = null;
  const ahead = race.racers
    .filter(o => o !== r && !o.finished && o.total > r.total)
    .sort((a, b) => a.total - b.total)[0];
  switch (item) {
    case "rocket":
      r.boost = Math.max(r.boost, 2.3);
      break;
    case "bubble":
      r.shield = 9;
      break;
    case "magnet":
      r.magnet = 2.6;
      r.magnetTarget = ahead || null;
      break;
    case "banana":
      race.hazards.push({
        kind: "banana", owner: r,
        z: (r.z - SEG_LEN * 1.6 + race.track.trackLength) % race.track.trackLength,
        total: r.total - SEG_LEN * 1.6, x: r.x, born: race.time,
      });
      break;
    case "firecracker":
      race.projectiles.push({
        kind: "firecracker", owner: r, z: r.z, total: r.total + SEG_LEN, x: r.x,
        speed: 0, life: 3.2,
      });
      break;
  }
  race.events.push({ type: "useitem", racer: r, item });
  return true;
}

// Magnet pull: surge toward the kart ahead and tug it back a touch. Pure comeback.
export function tickMagnet(race, r, dt) {
  if (r.magnet <= 0) return;
  const t = r.magnetTarget;
  if (!t || t.finished || t.total <= r.total) { r.boost = Math.max(r.boost, 0.4); return; }
  const gap = t.total - r.total;
  r.x += Math.sign(t.x - r.x) * Math.min(Math.abs(t.x - r.x), dt * 1.6);
  r.boost = Math.max(r.boost, 0.35);
  if (gap < SEG_LEN * 14) t.speed = Math.max(t.speed * 0.985, t.speed - dt * 2600);
}

// Bananas wait on the roof; firecrackers fly straight and spin the first kart met.
export function tickHazards(race, dt) {
  const L = race.track.trackLength;
  race.hazards = race.hazards.filter(h => race.time - h.born < 40);
  for (const h of [...race.hazards]) {
    for (const r of race.racers) {
      if (r === h.owner && race.time - h.born < 1.2) continue;
      let dz = r.z - h.z;
      if (dz > L / 2) dz -= L; if (dz < -L / 2) dz += L;
      if (Math.abs(dz) < SEG_LEN * 0.55 && overlap(r.x, 0.34, h.x, 0.26, 1.2)) {
        if (hitRacer(r, race.events, "banana")) {
          race.hazards.splice(race.hazards.indexOf(h), 1);
        }
        break;
      }
    }
  }
  for (const p of [...race.projectiles]) {
    p.life -= dt;
    p.speed = Math.min(p.speed + dt * 26000, 21000);
    p.total += p.speed * dt;
    p.z = ((p.total % L) + L) % L;
    let dead = p.life <= 0;
    for (const r of race.racers) {
      if (r === p.owner) continue;
      const gap = r.total - p.total;
      if (gap > -SEG_LEN * 0.4 && gap < SEG_LEN * 0.9 && overlap(r.x, 0.36, p.x, 0.3, 1.25)) {
        hitRacer(r, race.events, "firecracker");
        dead = true;
        break;
      }
    }
    if (dead) race.projectiles.splice(race.projectiles.indexOf(p), 1);
  }
}
