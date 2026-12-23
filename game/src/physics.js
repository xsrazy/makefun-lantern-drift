// Lantern Drift - player driving feel: acceleration, steering, centrifugal push,
// drift with a charged mini-boost, boost pads, off-road slowdown, kart contact
// and the shortcut ramp jump over the hairpin.
import { MAX_SPEED, SEG_LEN, clamp, overlap } from "./config.js";
import { findSegment } from "./track.js";

const ACCEL = MAX_SPEED / 4.6;
const BRAKE = -MAX_SPEED * 0.95;
const DECEL = -MAX_SPEED / 7;
const OFFROAD_LIMIT = MAX_SPEED * 0.34;
const CENTRIFUGAL = 0.31;

export function updatePlayer(race, input, dt) {
  const r = race.player;
  const seg = findSegment(race.track.segments, r.z);
  const speedPct = r.speed / MAX_SPEED;
  const steer = input.steer;

  // Shortcut jump: airborne over the hairpin, steering locked, landing keeps speed.
  if (r.airborne > 0) {
    r.airborne -= dt;
    r.speed = Math.max(r.speed, MAX_SPEED * 0.92);
    if (r.airborne <= 0) race.events.push({ type: "land", racer: r });
    return;
  }

  // Drift: hold Shift while steering at speed. Charge builds, release pays out.
  const wantDrift = input.drift && steer !== 0 && speedPct > 0.42 && r.spin <= 0;
  if (wantDrift && !r.drifting) {
    r.drifting = true;
    r.driftDir = steer;
    r.driftCharge = 0;
  }
  if (r.drifting) {
    if (!input.drift || r.spin > 0) {
      if (r.driftCharge > 0.55) {
        r.boost = Math.max(r.boost, 0.55 + Math.min(0.9, r.driftCharge * 0.5));
        race.events.push({ type: "driftboost", racer: r });
      }
      r.drifting = false;
      r.driftCharge = 0;
    } else {
      r.driftCharge = Math.min(1.6, r.driftCharge + dt);
      if (steer !== 0) r.driftDir = steer;
    }
  }

  // Steering: sharper while drifting, lazy at walking pace.
  const dx = dt * (1.35 + speedPct * 1.15) * (r.drifting ? 1.55 : 1);
  r.x += steer * dx * (0.35 + speedPct * 0.85);
  // The curve throws you outward; drifting fights it.
  r.x -= dx * speedPct * seg.curve * CENTRIFUGAL * (r.drifting ? 0.45 : 1);
  r.x = clamp(r.x, -2.1, 2.1);
  r.steerVisual = steer;

  // Throttle / brake / coast, with boost raising the ceiling.
  const topSpeed = r.boost > 0 ? MAX_SPEED * 1.34 : MAX_SPEED;
  if (r.spin > 0) {
    // spin timer bleeds speed in tickRacerTimers
  } else if (input.throttle) {
    r.speed += ACCEL * dt * (r.boost > 0 ? 1.7 : 1);
  } else if (input.brake) {
    r.speed += BRAKE * dt;
  } else {
    r.speed += DECEL * dt;
  }
  if (r.boost > 0 && !input.brake) r.speed += ACCEL * 0.85 * dt;

  // Off the wooden track the roof tiles rattle you slow.
  r.offroad = Math.abs(r.x) > 1;
  if (r.offroad && r.speed > OFFROAD_LIMIT) {
    r.speed += (OFFROAD_LIMIT - r.speed) * Math.min(1, dt * 2.6);
    r.shake = Math.min(1, r.shake + dt * 5);
  }
  r.speed = clamp(r.speed, 0, topSpeed);

  // Boost pads: glowing chevrons kick you forward.
  for (const pad of seg.pads) {
    if (overlap(r.x, 0.36, pad.offset, 0.55, 1.3) && race.time - (r.lastPadAt || -9) > 1.2) {
      r.lastPadAt = race.time;
      r.boost = Math.max(r.boost, 1.15);
      race.events.push({ type: "pad", racer: r });
    }
  }

  // Shortcut ramp: hit the wooden ramp on the right at speed to fly the hairpin.
  if (seg.shortcut && r.x > 0.5 && r.x < 1.25 && speedPct > 0.5) {
    const to = race.track.shortcut.to;
    const targetTotal = Math.floor(r.total / race.track.trackLength) * race.track.trackLength + to * SEG_LEN;
    r.airborne = 1.25;
    r.jumpFrom = r.total;
    r.jumpTo = Math.max(targetTotal, r.total + SEG_LEN * 40);
    r.x = 0.2;
    race.events.push({ type: "shortcut", racer: r });
  }
}

// Karts shove each other: overlap pushes both sideways and trims the faster one.
export function collideKarts(race) {
  const rs = race.racers;
  for (let i = 0; i < rs.length; i++) {
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      if (a.airborne > 0 || b.airborne > 0) continue;
      const gap = Math.abs(a.total - b.total);
      if (gap < SEG_LEN * 0.85 && overlap(a.x, 0.36, b.x, 0.36, 1.05)) {
        const push = (a.x <= b.x ? -1 : 1) * 0.045;
        a.x = clamp(a.x + push, -2, 2);
        b.x = clamp(b.x - push, -2, 2);
        const faster = a.speed > b.speed ? a : b;
        const slower = faster === a ? b : a;
        if (faster.total < slower.total) faster.speed = Math.max(slower.speed * 0.96, faster.speed - 1400);
      }
    }
  }
}
