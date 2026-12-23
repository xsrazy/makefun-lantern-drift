// Lantern Drift: Rooftop Rumble - an original 8-kart racer over sunset rooftops.
// This file owns the race state machine (menu, countdown, race, pause, finish),
// the fixed-step update loop, event sounds/messages, particles and the
// deterministic ?shot= poses used for screenshots.
import { VIEW_W, VIEW_H, SEG_LEN, MAX_SPEED, TOTAL_LAPS, RACER_STYLES, clamp, makeRng } from "./config.js";
import { buildTrack, findSegment } from "./track.js";
import { makeRacer, placeOnGrid, advanceRacer, updatePositions, tickRacerTimers } from "./karts.js";
import { checkBoxPickup, tickRoulette, useItem, tickMagnet, tickHazards } from "./items.js";
import { updateAi } from "./ai.js";
import { updatePlayer, collideKarts } from "./physics.js";
import { renderRace } from "./render.js";
import { drawHud, drawCountdown, drawMenu, drawPause, drawFinish, MENU_LAYOUT, FINISH_LAYOUT, ordinal } from "./hud.js";
import { Input } from "./input.js";
import { GameAudio } from "./audio.js";

const canvas = document.getElementById("game");
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext("2d");
const input = new Input(canvas);
const params = new URLSearchParams(location.search);
const seed = Number(params.get("seed") || 7);

const race = {
  track: buildTrack(seed),
  racers: [],
  player: null,
  playerStyle: 0,
  state: "menu", // menu | countdown | race | pause | finish
  time: 0,
  countdown: 0,
  skyOffset: 0,
  hazards: [],
  projectiles: [],
  particles: [],
  events: [],
  message: null,
  standings: [],
  rng: makeRng(seed * 977 + 13),
  audio: new GameAudio(),
  shot: params.get("shot"),
  beepStage: 0,
};

function buildField() {
  race.racers = [];
  for (let i = 0; i < 8; i++) race.racers.push(makeRacer(i, i === 0, race.playerStyle));
  // Rival styles must not duplicate the player's picked colour.
  const used = new Set([race.playerStyle]);
  let next = 0;
  for (const r of race.racers) {
    if (r.isPlayer) continue;
    while (used.has(next)) next++;
    r.style = RACER_STYLES[next];
    used.add(next);
  }
  race.player = race.racers[0];
  placeOnGrid(race.racers, race.track.trackLength);
  race.standings = updatePositions(race.racers);
}

function resetRace(toCountdown) {
  race.time = 0;
  race.hazards = [];
  race.projectiles = [];
  race.particles = [];
  race.events = [];
  race.message = null;
  race.rng = makeRng(seed * 977 + 13);
  for (const seg of race.track.segments) for (const box of seg.boxes) { box.taken = false; box.respawnAt = 0; }
  buildField();
  if (toCountdown) {
    race.state = "countdown";
    race.countdown = 3.6;
    race.beepStage = 0;
  }
}

function say(text, color = "#ffd23f", secs = 2.2) {
  race.message = { text, color, until: race.time + secs };
}

function handleEvents() {
  for (const ev of race.events) {
    const mine = ev.racer && ev.racer.isPlayer;
    switch (ev.type) {
      case "pickup": if (mine) race.audio.pickup(); break;
      case "itemready": if (mine) { race.audio.pop(); } break;
      case "useitem":
        if (ev.item === "rocket" && mine) race.audio.boost();
        if (ev.item === "firecracker") race.audio.launch();
        if (ev.item === "bubble" && mine) race.audio.pop();
        if (ev.item === "magnet" && mine) say("KITE MAGNET!", "#ff8ac2", 1.4);
        break;
      case "pad": if (mine) race.audio.boost(); break;
      case "driftboost": if (mine) race.audio.driftBoost(); break;
      case "spin":
        race.audio.spin();
        if (mine) say("SPUN OUT!", "#ff9a7a", 1.6);
        else if (ev.source === "firecracker") say(`${ev.racer.name} SPUN!`, "#7ee0ff", 1.6);
        break;
      case "shieldpop":
        race.audio.pop();
        if (mine) say("BUBBLE SAVED YOU!", "#7ee0ff", 1.8);
        break;
      case "shortcut": if (mine) say("SHORTCUT!", "#ffd23f", 1.8); break;
      case "land": if (mine) spawnDust(); break;
      case "lap":
        if (mine) say(ev.lap >= TOTAL_LAPS ? "FINAL LAP!" : `LAP ${ev.lap}`, "#ffd23f", 2.2);
        break;
      case "finish":
        if (mine) {
          race.state = "finish";
          race.standings = updatePositions(race.racers);
          race.audio.fanfare();
          spawnConfetti();
        }
        break;
    }
  }
  race.events.length = 0;
}

function spawnDust() {
  for (let i = 0; i < 22; i++) {
    race.particles.push({
      x: VIEW_W / 2 + (Math.random() - 0.5) * 300, y: VIEW_H - 40,
      vx: (Math.random() - 0.5) * 260, vy: -Math.random() * 130,
      size: 12 + Math.random() * 20, life: 0.7, maxLife: 0.7, color: "#e8c9a0", grow: true,
    });
  }
}
function spawnConfetti() {
  const colors = ["#ff5a3c", "#ffd23f", "#7ee0ff", "#9be15d", "#ff8ac2"];
  for (let i = 0; i < 150; i++) {
    race.particles.push({
      x: Math.random() * VIEW_W, y: -30 - Math.random() * 260,
      vx: (Math.random() - 0.5) * 90, vy: 130 + Math.random() * 170,
      size: 10 + Math.random() * 12, life: 4.5, maxLife: 4.5,
      color: colors[i % colors.length], rect: true, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, alpha: 0.95,
    });
  }
}
function tickParticles(dt) {
  for (const p of race.particles) {
    p.life -= dt;
    p.x += (p.vx || 0) * dt;
    p.y += (p.vy || 0) * dt;
    if (p.rect) { p.rot += (p.vr || 0) * dt; p.vx += Math.sin(race.time * 3 + p.rot) * 30 * dt; }
    else p.vy -= 60 * dt;
  }
  race.particles = race.particles.filter(p => p.life > 0 && p.y < VIEW_H + 60);
}

// Drift smoke + boost sparks behind the player's kart.
function spawnKartParticles(dt) {
  const p = race.player;
  if (p.drifting && p.speed > MAX_SPEED * 0.3 && Math.random() < dt * 55) {
    race.particles.push({
      x: VIEW_W / 2 - p.driftDir * 120 + (Math.random() - 0.5) * 90, y: VIEW_H - 52,
      vx: -p.driftDir * 130 + (Math.random() - 0.5) * 70, vy: -40 - Math.random() * 70,
      size: 16 + Math.random() * 22, life: 0.65, maxLife: 0.65,
      color: p.driftCharge > 0.55 ? "#ffd98a" : "#f2e6da", grow: true, alpha: 0.5,
    });
  }
  if (p.boost > 0 && Math.random() < dt * 40) {
    race.particles.push({
      x: VIEW_W / 2 + (Math.random() < 0.5 ? -68 : 68), y: VIEW_H - 66,
      vx: (Math.random() - 0.5) * 60, vy: 190,
      size: 7 + Math.random() * 9, life: 0.32, maxLife: 0.32, color: "#ffb52e", alpha: 0.8,
    });
  }
}

function updateRace(dt) {
  race.time += dt;
  const p = race.player;
  if (input.hit("Space", "Enter")) useItem(race, p);
  updatePlayer(race, input, dt);
  for (const r of race.racers) if (!r.isPlayer) updateAi(race, r, dt);
  collideKarts(race);
  for (const r of race.racers) {
    tickRacerTimers(r, dt);
    tickMagnet(race, r, dt);
    checkBoxPickup(race, r);
    tickRoulette(race, r, dt);
    let dz = r.speed * dt;
    if (r.airborne > 0) {
      // Glide the shortcut: distance eases from ramp to landing over the jump.
      const t = 1 - r.airborne / 1.25;
      const target = r.jumpFrom + (r.jumpTo - r.jumpFrom) * t;
      dz = Math.max(dz, target - r.total);
    }
    advanceRacer(r, dz, race.track.trackLength, race.time, race.events);
  }
  tickHazards(race, dt);
  // Item boxes respawn.
  for (const seg of race.track.segments) {
    for (const box of seg.boxes) if (box.taken && race.time >= box.respawnAt) box.taken = false;
  }
  race.standings = updatePositions(race.racers);
  const seg = findSegment(race.track.segments, p.z);
  race.skyOffset += seg.curve * (p.speed / MAX_SPEED) * dt * 0.55;
  spawnKartParticles(dt);
  race.audio.engine(p.speed / (MAX_SPEED * 1.34), true);
}

function update(dt) {
  race.time += 0; // menu clock handled below
  if (input.hit("KeyM")) race.audio.toggleMute();
  if (race.state === "menu") {
    race.time += dt;
    race.skyOffset += dt * 0.12;
    for (let i = 0; i < 8; i++) {
      if (input.clicked(MENU_LAYOUT.swatch(i))) {
        race.playerStyle = i;
        race.audio.ensure();
        buildField();
      }
    }
    if (input.clicked(MENU_LAYOUT.start) || input.hit("Enter", "Space")) {
      race.audio.ensure();
      resetRace(true);
    }
  } else if (race.state === "countdown") {
    race.countdown -= dt;
    const stage = race.countdown > 2.6 ? 1 : race.countdown > 1.6 ? 2 : race.countdown > 0.6 ? 3 : 4;
    if (stage !== race.beepStage) {
      race.beepStage = stage;
      race.audio.beep(stage === 4);
    }
    if (race.countdown <= 0) {
      race.state = "race";
      race.time = 0;
      for (const r of race.racers) r.lapStart = 0;
      say("GO!", "#7dff9a", 1.1);
    }
  } else if (race.state === "race") {
    if (input.hit("KeyP", "Escape")) { race.state = "pause"; race.audio.engine(0, false); }
    else if (input.hit("KeyR")) resetRace(true);
    else updateRace(dt);
  } else if (race.state === "pause") {
    if (input.hit("KeyP", "Escape")) race.state = "race";
    else if (input.hit("KeyR")) resetRace(true);
  } else if (race.state === "finish") {
    race.time += dt;
    // Rivals keep cruising behind the podium; confetti keeps falling.
    for (const r of race.racers) {
      if (!r.isPlayer && !r.finished) {
        updateAi(race, r, dt);
        advanceRacer(r, r.speed * dt, race.track.trackLength, race.time, race.events);
      }
    }
    race.standings = updatePositions(race.racers);
    if (input.clicked(FINISH_LAYOUT.again) || input.hit("KeyR", "Enter")) resetRace(true);
  }
  tickParticles(dt);
  handleEvents();
  input.endFrame();
}

function draw() {
  renderRace(ctx, race);
  if (race.state === "menu") drawMenu(ctx, race);
  else if (race.state === "countdown") { drawHud(ctx, race); drawCountdown(ctx, race); }
  else if (race.state === "pause") { drawHud(ctx, race); drawPause(ctx, race); }
  else if (race.state === "finish") drawFinish(ctx, race);
  else drawHud(ctx, race);
}

// ---- deterministic screenshot poses (?shot=grid|drift|item|finish) ---------
function setupShot(kind) {
  resetRace(false);
  const L = race.track.trackLength;
  const put = (r, total, x, speedFrac) => {
    r.total = total;
    r.z = ((total % L) + L) % L;
    r.x = x;
    r.speed = MAX_SPEED * speedFrac;
    r.lap = clamp(Math.floor(Math.max(0, total) / L) + 1, 1, TOTAL_LAPS);
  };
  if (kind === "grid") {
    race.state = "countdown";
    race.countdown = 2.2; // two lamps lit, big "2"
    race.time = 0;
  } else if (kind === "drift") {
    race.state = "race";
    race.time = 74.32;
    const base = L + 406 * SEG_LEN; // lap 2, into the fast right-hander, item boxes ahead
    put(race.player, base, -0.18, 0.86);
    race.player.drifting = true;
    race.player.driftDir = 1;
    race.player.driftCharge = 0.95;
    race.player.steerVisual = 1;
    race.player.item = "rocket";
    race.player.bestLap = 51.204;
    const offs = [[20, -0.5], [11, 0.45], [-9, 0.55], [-22, -0.45], [-38, 0.1], [-55, -0.6], [-74, 0.5]];
    race.racers.slice(1).forEach((r, i) => put(r, base + offs[i][0] * SEG_LEN, offs[i][1], 0.82));
    for (let i = 0; i < 26; i++) {
      race.particles.push({
        x: VIEW_W / 2 - 190 + (i % 7) * 30, y: VIEW_H - 66 - Math.floor(i / 7) * 20,
        vx: 0, vy: 0, size: 17 + (i % 5) * 5, life: 9, maxLife: 9,
        color: i % 3 ? "#f2e6da" : "#ffd98a", grow: true, alpha: 0.5,
      });
    }
    say("LAP 2", "#ffd23f", 99);
  } else if (kind === "item") {
    race.state = "race";
    race.time = 96.71;
    const base = L + 688 * SEG_LEN; // lap 2 straight after the hairpin
    put(race.player, base, 0.12, 0.8);
    race.player.shield = 6;
    race.player.item = "magnet";
    race.player.bestLap = 49.876;
    const offs = [[14, -0.34], [-8, 0.5], [-19, -0.5], [-34, 0.15], [-50, -0.55], [-68, 0.45], [-88, -0.1]];
    race.racers.slice(1).forEach((r, i) => put(r, base + offs[i][0] * SEG_LEN, offs[i][1], 0.8));
    const victim = race.racers[1];
    victim.spin = 0.75;
    victim.spinAngle = 2.1;
    victim.speed = MAX_SPEED * 0.3;
    race.projectiles.push({ kind: "firecracker", owner: race.player, z: victim.z - SEG_LEN * 2.2, total: victim.total - SEG_LEN * 2.2, x: -0.3, speed: 15000, life: 2 });
    race.hazards.push({ kind: "banana", owner: race.racers[2], z: (base + SEG_LEN * 16) % L, total: base + SEG_LEN * 16, x: 0.48, born: race.time - 2 });
    say("KUNYIT SPUN!", "#7ee0ff", 99);
  } else if (kind === "finish") {
    race.state = "finish";
    race.time = 158.4;
    const base = L * TOTAL_LAPS;
    put(race.player, base + SEG_LEN * 42, 0, 0.4);
    race.player.finished = true;
    race.player.finishTime = 154.218;
    race.player.bestLap = 49.876;
    const gaps = [2.4, 4.9, 7.8, 11.2, 15.6, 20.4, 26.9];
    race.racers.slice(1).forEach((r, i) => {
      put(r, base - gaps[i] * SEG_LEN * 2.2, (i % 3 - 1) * 0.45, 0.7);
      r.finished = true;
      r.finishTime = 154.218 + gaps[i];
    });
    spawnConfetti();
    for (const p of race.particles) p.y = Math.random() * VIEW_H * 0.75;
  }
  race.standings = updatePositions(race.racers);
  // Freeze the pose: render once, no update loop, so the shot is exact.
  draw();
  document.title = `Lantern Drift shot ${kind} pos ${race.player.position} lap ${race.player.lap}`;
}

resetRace(false);
if (race.shot) {
  setupShot(race.shot);
} else {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 120;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      update(STEP);
      acc -= STEP;
    }
    draw();
  }
  requestAnimationFrame(frame);
}
export { race, ordinal };
