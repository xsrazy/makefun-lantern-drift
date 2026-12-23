// Lantern Drift - keyboard + mouse input. Keys are polled each frame; clicks are queued.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.clicks = [];
    this.pressed = new Set(); // edge-triggered this frame
    addEventListener("keydown", (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener("keyup", (e) => this.keys.delete(e.code));
    canvas.addEventListener("pointerdown", (e) => {
      const r = canvas.getBoundingClientRect();
      this.clicks.push({
        x: (e.clientX - r.left) * (canvas.width / r.width),
        y: (e.clientY - r.top) * (canvas.height / r.height),
      });
    });
  }
  down(...codes) { return codes.some(c => this.keys.has(c)); }
  hit(...codes) { return codes.some(c => this.pressed.has(c)); }
  get steer() {
    let s = 0;
    if (this.down("ArrowLeft", "KeyA")) s -= 1;
    if (this.down("ArrowRight", "KeyD")) s += 1;
    return s;
  }
  get throttle() { return this.down("ArrowUp", "KeyW"); }
  get brake() { return this.down("ArrowDown", "KeyS"); }
  get drift() { return this.down("ShiftLeft", "ShiftRight"); }
  // Call once per frame after game logic has read input.
  endFrame() { this.pressed.clear(); this.clicks.length = 0; }
  // Returns true if a queued click lands inside the rect (consumes it).
  clicked(rect) {
    const i = this.clicks.findIndex(c => c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h);
    if (i < 0) return false;
    this.clicks.splice(i, 1);
    return true;
  }
}
