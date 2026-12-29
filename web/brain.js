// Decides what the cat does: chase the pointer, sit beside it, play, doze. Distances are in cat units,
// positions in screen points with y pointing down. (x, y) is the spot on the "floor" under the cat.
'use strict';
class Brain {
  constructor(motion, x = 400, y = 400) {
    Object.assign(this, { motion, x, y, vx: 0, vy: 0, yaw: 0.5, state: 'stand', since: 0, still: 0, hop: 0, unit: 66, mode: 'follow', running: false, side: 1, stroke: 0, wiggle: 0, plan: 3, leap: null });
    this.last = null;
  }
  go(state, plan = 99) { if (this.state !== state) { this.state = state; this.since = 0; } this.plan = plan; }
  pick() {
    // Quiet time grows into grooming, stretching, loafing and finally sleep.
    const r = Math.random(), q = this.still;
    if (q > 45) return this.go('sleep', 1e9);
    if (q > 22 && r < 0.5) return this.go('loaf', 8 + 6 * Math.random());
    const [s, t] = r < 0.40 ? ['sit', 4 + 4 * Math.random()] : r < 0.60 ? ['groom', 3.6] : r < 0.70 ? ['scratch', 1.9] : r < 0.80 ? ['yawn', 1.8] : r < 0.90 ? ['stretch', 2.2] : ['alert', 2];
    this.go(s, t);
  }
  update(dt, m, bounds) {
    dt = Math.min(dt, 0.05); const u = this.unit; this.since += dt; const last = this.last || m, mv = Math.hypot(m.x - last.x, m.y - last.y); const click = m.down && !last.down; this.last = { ...m };
    const cx = this.x, cy = this.y - 0.75 * u, dx = m.x - cx, dy = m.y - cy, dist = Math.hypot(dx, dy) / u, over = Math.hypot(dx, dy + 0.1 * u) < 0.62 * u;
    this.still = mv > 0.5 ? 0 : this.still + dt;
    this.wiggle = Math.max(0, this.wiggle * Math.exp(-dt * 1.6) + (dist < 3.2 && !over ? mv / u : 0));
    this.stroke = clamp(this.stroke + (over && mv > 0.3 && mv / dt < 14 * u ? dt * 1.3 : -dt * 0.55), 0, 1.4);
    const busy = this.leap || ['crouch', 'swat'].includes(this.state);

    if (this.leap) {                                    // in the air, landing on the pointer
      const L = this.leap; L.t += dt / L.time; const k = clamp(L.t); this.x = L.x0 + (L.x1 - L.x0) * k; this.y = L.y0 + (L.y1 - L.y0) * k; this.hop = Math.sin(Math.PI * k) * L.h;
      this.vx = (L.x1 - L.x0) / L.time * 0.2; this.vy = 0; if (L.t >= 1) { this.leap = null; this.hop = 0; this.vx = 0; this.go('swat', 1.0); this.wiggle = 0; }
    } else if (this.state === 'crouch') {
      this.aim(dx, dy, dt, 8); if (this.since > this.plan) { const d = Math.min(dist, 2.6), a = Math.atan2(dy, dx); this.leap = { t: 0, time: 0.34 + d * 0.05, x0: this.x, y0: this.y, x1: this.x + Math.cos(a) * (d - 0.6) * u, y1: this.y + Math.sin(a) * (d - 0.6) * u, h: 0.5 + d * 0.1 }; this.go('leap'); }
    } else {
      const far = this.mode === 'follow' && dist > (this.running ? 1.35 : this.state === 'sleep' ? 4.5 : 2.1);
      if (far) {
        this.running = true; const want = clamp((dist - 1.0) * 5.2, 1.0, 34) * u, L = Math.hypot(dx, dy), ax = dx / L * want, ay = dy / L * want, k = 1 - Math.exp(-dt * 7.5);
        this.vx += (ax - this.vx) * k; this.vy += (ay - this.vy) * k; this.go('stand');
      } else {
        const k = Math.exp(-dt * 11); this.vx *= k; this.vy *= k;
        if (this.running && Math.hypot(this.vx, this.vy) < 0.4 * u) { this.running = false; this.go('stand', 0.7); this.side = dx >= 0 ? 1 : -1; }
        if (!this.running) {
          if (this.stroke > 0.55) this.go('happy', 1.2);
          else if (this.mode === 'follow' && this.wiggle > 4.5 && dist > 0.9 && this.state !== 'sleep') { this.wiggle = 0; this.go('crouch', 0.55 + Math.random() * 0.35); }
          else if (click && dist < 2.4 && !over) this.go('swat', 0.9);
          else if (this.state === 'sleep') { if (dist < 1.6 && mv / dt > 6 * u) this.go('stretch', 2.0); }
          else if (this.since > this.plan) { if (this.state === 'stand') this.go('sit', 3 + Math.random() * 3); else this.pick(); }
        }
      }
      this.x += this.vx * dt; this.y += this.vy * dt;
    }
    if (bounds) { this.x = clamp(this.x, bounds.x + 0.8 * u, bounds.x + bounds.w - 0.8 * u); this.y = clamp(this.y, bounds.y + 1.9 * u, bounds.y + bounds.h - 0.15 * u); }
    const sp = Math.hypot(this.vx, this.vy) / u, was = this.yaw;
    if (!this.leap && sp > 0.5) this.aim(this.vx, this.vy, dt, 11);
    else if (this.state === 'sleep') this.turn(-0.9, dt, 3);
    else if (!busy) this.turn(this.state === 'stretch' ? this.side * 1.1 : this.side * 0.5, dt, 4);
    // Look at the pointer, as if it floats a little in front of the screen
    const hy = this.y - (this.state === 'loaf' ? 0.9 : 1.45) * u, look = [wrapAngle(Math.atan2(m.x - this.x, 1.3 * u) - this.yaw), Math.atan2(m.y - hy, 2.2 * u + Math.abs(m.x - this.x) * 0.5) * 0.9 - 0.1];
    this.motion.set(this.leap ? 'leap' : this.running ? 'stand' : this.state); this.motion.hop = this.hop;
    return this.motion.update(dt, { speed: this.leap ? 0 : Math.min(sp, 8.5), look: sp > 2 ? [look[0] * 0.35, 0] : Math.abs(look[0]) > 2.3 ? [0, 0] : look, turn: clamp(wrapAngle(this.yaw - was) / Math.max(dt, 1e-3) / 8, -1, 1) });
  }
  aim(dx, dy, dt, rate) { this.turn(Math.atan2(dx, dy * 1.25), dt, rate); }
  turn(to, dt, rate) { this.yaw = wrapAngle(this.yaw + wrapAngle(to - this.yaw) * (1 - Math.exp(-dt * rate))); }
  /** How often the screen really needs redrawing: less when resting, to save battery. */
  get fps() { return this.state === 'sleep' ? 15 : this.running || this.leap || ['swat', 'scratch', 'crouch', 'groom'].includes(this.state) ? 120 : 30; }
}
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));

/** Reads a saved cat back into a renderer. */
async function wearCat(renderer, cat) {
  const im = await loadImage(cat.coat), c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); renderer.setCoat(g.getImageData(0, 0, ATLAS_W, ATLAS_H).data);
  renderer.look = { ...renderer.look, eye2: null, ...cat.look }; renderer.setShape(cat.shape);
}
