// Lantern Drift - rival drivers: racing line through curves, gentle rubber-banding
// so the pack stays in sight, item use, and dodging bananas they can see.
import { MAX_SPEED, SEG_LEN, clamp } from "./config.js";
import { findSegment } from "./track.js";
import { useItem } from "./items.js";

export function updateAi(race, r, dt) {
  const seg = findSegment(race.track.segments, r.z);
  const player = race.player;
  const speedPct = r.speed / MAX_SPEED;

  // Racing line: lean into the curve, wander a little per driver.
  let targetX = clamp(-seg.curve * 0.16 + Math.sin(race.time * 0.35 + r.laneSeed) * 0.34, -0.78, 0.78);
  // Swerve around a banana just ahead.
  for (const h of race.hazards) {
    const gap = h.total - r.total;
    if (gap > 0 && gap < SEG_LEN * 7 && Math.abs(h.x - r.x) < 0.4) {
      targetX = clamp(h.x + (r.x <= h.x ? -0.62 : 0.62), -0.85, 0.85);
    }
  }
  // Don't rear-end the kart in front: shift lane instead.
  for (const o of race.racers) {
    if (o === r) continue;
    const gap = o.total - r.total;
    if (gap > 0 && gap < SEG_LEN * 2.4 && Math.abs(o.x - r.x) < 0.36) {
      targetX = clamp(r.x + (r.x <= o.x ? -0.55 : 0.55), -0.85, 0.85);
    }
  }
  const steerRate = 1.5 + speedPct * 1.3;
  r.x += clamp(targetX - r.x, -steerRate * dt, steerRate * dt);
  r.x = clamp(r.x, -1.25, 1.25);
  r.drifting = Math.abs(seg.curve) >= 4 && speedPct > 0.62 && r.spin <= 0;
  r.driftDir = Math.sign(seg.curve) || 1;

  // Pace: skill, curve caution, off-road penalty, light rubber-band to the player.
  let top = MAX_SPEED * (0.8 + r.skill * 0.17);
  top *= 1 - Math.min(0.34, Math.abs(seg.curve) * 0.055);
  const gapToPlayer = player.total - r.total;
  if (gapToPlayer > SEG_LEN * 60) top *= 1.07;       // far behind: catch up a bit
  if (gapToPlayer < -SEG_LEN * 60) top *= 0.94;      // far ahead: ease off
  if (r.boost > 0) top = MAX_SPEED * 1.32;
  if (Math.abs(r.x) > 1) top = Math.min(top, MAX_SPEED * 0.42);
  if (r.spin > 0) top = 0;
  const accel = r.speed < top ? 5200 : 9000;
  r.speed += clamp(top - r.speed, -accel * dt * 2.2, accel * dt);
  r.offroad = Math.abs(r.x) > 1;

  // Use items with a human-ish delay; shield goes up right away.
  if (r.item) {
    r.itemTimer -= dt;
    if (r.item === "bubble" || r.itemTimer <= 0) {
      useItem(race, r);
      r.itemTimer = 2.5 + race.rng() * 3.5;
    }
  }
}
