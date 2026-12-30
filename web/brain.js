// Decides what the cat does. Distances are in cat units, positions in screen points with y pointing down.
// (x, y) is the spot on the "floor" under the cat. It keeps its distance from the pointer, and closes in only to catch it.
'use strict';
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const pick = ([a, b]) => a + Math.random() * (b - a), oneOf = a => a[Math.floor(Math.random() * a.length)];
const weighted = bag => { const l = Object.entries(bag); let k = Math.random() * l.reduce((s, b) => s + b[1], 0); for (const [n, w] of l) if ((k -= w) <= 0) return n; return l[0][0]; };
const LASTS = { loaf: [6, 12], flop: [5, 9], sploot: [6, 11], snub: [6, 11], happy: [2.5, 4], bellyrub: [1.8, 2.4], longbelly: [2.5, 4.5], pawup: [2, 3.5], bashful: [2.5, 4], oneleg: [3, 5], hug: [2.5, 4], airknead: [4, 7], chinrest: [7, 13], nuzzle: [1.4, 2.2], lean: [1.8, 3], chinup: [1.4, 2.4], elevator: [1.2, 2] };          // actions without a fixed length
const SEATED = ['sit', 'alert', 'look', 'groom', 'scratch', 'yawn', 'meow', 'sneeze', 'tilt', 'nod', 'huff', 'sidewash', 'biscuits', 'dizzy', 'lean', 'rise', 'reachup', 'chinup'];
// Poses it can be stroked in, by how the body is held, and where it can go from each without an awkward jump
const HELD = { up: ['stand', 'nuzzle', 'elevator', 'weave', 'rub'], sit: ['sit', 'happy', 'lean', 'rise', 'reachup', 'chinup', 'biscuits', 'snub'], low: ['loaf', 'chinrest', 'sploot', 'pant'], side: ['flop', 'airknead', 'hug'], back: ['belly', 'bellyrub', 'longbelly', 'pawup', 'bashful', 'oneleg'] };
const ONWARD = { up: ['up', 'sit', 'low'], sit: ['sit', 'up', 'low', 'side'], low: ['low', 'side', 'sit'], side: ['side', 'back', 'low', 'sit'], back: ['back', 'side'] };
const LEVEL = {}; for (const k in HELD) for (const n of HELD[k]) LEVEL[n] = k; const ON_BACK = HELD.back;
class Brain {
  constructor(motion, x = 400, y = 400, who = 'easy') {
    Object.assign(this, { motion, x, y, vx: 0, vy: 0, yaw: 0.6, yawV: 0, state: 'stand', since: 0, plan: 0.8, still: 0, hop: 0, unit: 66, mode: 'follow', pace: 'natural', phase: 'rest', moving: false, tx: x + 60, ty: y, dir: 0.6, dirV: 0, v: 0, acc: 0, wait: 0, far: 0, rested: 9, face: 1, shake: 0, shakeDir: 0, leap: null, mv: [0, 0], scroll: 0, flick: 0, scrolled: 9, drag: null, typed: 9, sinceClick: 9, events: [], last: null, bounds: null,
      mind: null, goal: null, laps: [], next: null, run: 0, stam: 99, creep: false, trust: 0, rouse: 0, calm: 9, seat: 0.62, lead: 0, joins: {}, sore: 0, play: null, room: 1, itch: 0, bored: 0, crowd: 0, behind: 0, noises: [],
      body: null, zone: null, near: 0, gone: 9, guest: null, tries: 0, contact: 0, at: null, spotT: 0, rubbed: 9, petted: 0, fuss: 0, purring: 0, heart: 0, belly: null, bellyT: 0, trap: 9, moodT: 0, rolled: 9, landed: null, recent: [], pawT: 0, teased: 0, tailT: 0, feel: 0, alone: 0, shiftT: 20, patience: 99, warmth: 0, pile: 0, turnT2: 300, nap: 0, awake: 999, grip: null, tow: null, lay: null, after: null });
    this.setPersona(who);
  }
  /** Changes personality on the spot, without interrupting what the cat is doing. */
  setPersona(who, heft = this.heft || 0, energy = this.energy || 0) {
    if (!PERSONAS[who]) who = 'easy'; const fresh = who !== this.who; if (fresh || heft !== this.heft || energy !== this.energy) { Object.assign(this, { who, heft, energy }); this.P = temper(PERSONAS[who], heft, energy); this.mind = null; this.stam = pick(this.P.stamina); if (fresh) { this.trust = 0; if (this.asleep) this.wake('stretch', true); } }
    this.motion.style = { ...STYLE, ...this.P.style };
  }
  get asleep() { return ASLEEP.includes(this.state); }
  /** Seconds of quiet before it lies down, and before it sleeps. For a while after a nap it takes more. */
  get doze() { const k = 1 + 1.5 * clamp(1 - this.awake / 300); return this.P.doze.map(v => v * k); }
  go(state, plan) {
    if (this.motion.spin) { this.yaw = wrapAngle(this.yaw + this.motion.spin); this.yawV = clamp(this.motion.spinV || 0, -10, 10); this.motion.spin = 0; } this.state = state; this.since = 0; this.after = null; this.motion.restart(state, this.face);
    if (state === 'sit') this.settle(); else if (SEATED.includes(state) && this.wasFace !== this.face) { this.seat = 0.40 + Math.random() * 0.55; this.wasFace = this.face; } this.plan = plan ?? (ACTIONS[state].len ? ACTIONS[state].len / this.motion.pacing + this.motion.fadeT / 2 : LASTS[state] ? pick(LASTS[state]) : 99);
  }
  /** Finds a way to sit, never the same one twice running. */
  settle() { const M = this.motion, busy = this.typed < 2 || this.scrolled < 1, k = busy ? 0 : (M.kind + 1 + Math.floor(Math.random() * 3)) % 4; M.reseat(k); this.seat = k ? SEATS[k] : 0.45 + Math.random() * 0.4; this.wasFace = this.face; this.shiftT = pick([15, 30]); }
  /** Left in peace, it does less and less. */
  get hush() { return 1 + Math.min(this.alone / 90, 1.5); }
  noise(name) { if (this.noises.length < 4) this.noises.push(name); }
  /** How far from the pointer it likes to be. A shy cat comes closer as it learns to trust. */
  get keep() { const k = this.P.keep; return Math.max(1.5, this.room * (this.P.nervous ? k + (2.8 - k) * this.trust : k)); }
  say(kind, n = 1) { this.events.push({ kind, n }); }
  pickIdle() {
    const P = this.P, q = this.still, doze = this.doze; if (q > doze[1]) { if (!['loaf', 'flop', 'chinrest', 'sploot'].includes(this.state)) return this.go(Math.random() < 0.5 ? 'loaf' : 'chinrest', pick([2.2, 4])); this.rouse = 0; this.lay = null; this.nap = pick(P.sleeps); this.turnT2 = pick([200, 500]); return this.go(this.state === 'flop' ? 'sprawl' : oneOf(P.nap), 1e9); }      // lies down, gets drowsy, then sleeps
    if (q > doze[0] && Math.random() < 0.5) return this.go(Math.random() < 0.5 ? 'loaf' : 'flop');
    const bag = { ...P.bag }; delete bag[this.state]; delete bag[this.lastIdle]; if (this.mode !== 'follow') delete bag.zoom;
    this.perform(weighted(bag));
  }
  /** Does one of its own actions, with whatever goes with it. */
  perform(name) {
    this.lastIdle = name; if (name === 'zoom') return this.zoom(); if (name === 'catch') { if (!this.bored && this.canPlay()) return this.game(); name = 'tilt'; }
    if (name === 'meow' || name === 'hiss') this.noise(name); else if (name === 'huff') this.noise('huff'); this.go(name, name === 'sit' ? pick(this.P.idle) * this.hush : undefined);
    const extra = { meow: 'note', rub: 'heart', biscuits: 'heart', happy: 'heart', huff: 'grr', hiss: 'grr', tilt: 'what', pant: 'sweat', popcorn: 'note' }[name]; if (extra) this.say(extra);
  }
  clampSpot(x, y, k = 0.02) { const b = this.bounds, u = this.unit; return b ? [clamp(x, b.x + (0.6 + k) * u, b.x + b.w - (0.6 + k) * u), clamp(y, b.y + (1.2 + k) * u, b.y + b.h + (0.1 - k) * u)] : [x, y]; }
  /** Where the cat wants to stand: a polite distance to one side of the pointer, or a place of its own choosing. Anywhere closer than that is fine too. */
  spot(near) {
    const u = this.unit; if (this.goal && !near) return this.clampSpot(...this.goal);
    const k = (near ?? (this.drag?.on && this.drag.grab ? 0.8 : this.keep)) * u, fy = this.ty + 0.36 * u, dx = this.x - this.tx, dy = this.y - fy; if (!near && Math.hypot(dx, dy) < k) return [this.x, this.y];
    const side = dx > 0.45 * u ? 1 : dx < -0.45 * u ? -1 : -this.face, a = clamp(Math.atan2(dy, Math.abs(dx)), -0.62, 0.5), at = s => this.clampSpot(this.tx + s * Math.cos(a) * k, fy + Math.sin(a) * k), room = p => Math.hypot(p[0] - this.tx, p[1] - fy), p = at(side);
    if (room(p) < 0.72 * k) { const o = at(-side); if (room(o) > room(p) + 0.2 * u) return o; } return p;      // no room on this side of the screen, so go round
  }
  /** Is the pointer close enough, and the cat free enough, for a game? */
  canPlay() {
    const [ahead, up] = this.prey(), G = this.P.game, d = Math.hypot(ahead, up - 0.4); if (this.phase !== 'rest' || this.asleep || this.leap || this.goal || this.sore > 0 || this.drag?.on || this.rolling) return false;
    if (G.lying && !['sit', 'loaf', 'sploot'].includes(this.state)) return false; if (G.lying || this.mode !== 'follow') return Math.abs(ahead) > 0.6 && this.inReach(Math.abs(ahead), up);      // these do not get up for it
    return d > 0.7 && d < this.keep + 1.4 && this.v < 0.5;
  }
  /** The pointer from the cat's feet: across and up, in cat units. Aims for the middle of the arrow, not its tip. */
  prey() { const u = this.unit, m = this.last; return [(m.x + 0.09 * u - this.x) / u, (this.y - m.y) / u - 0.13]; }
  inReach(ahead, up) { return ahead > 0.62 && ahead < 1.46 && up > -0.3 && up < 1.45; }

  update(dt, m, bounds) {
    dt = clamp(dt, 0.001, 0.05); const u = this.unit, L = this.last || m, M = this.motion; this.last = { ...m }; this.bounds = bounds; this.since += dt; this.sinceClick += dt; this.scrolled += dt; this.typed += dt; this.calm += dt; this.sore = Math.max(0, this.sore - dt);
    const dx = m.x - L.x, dy = m.y - L.y, mv = Math.hypot(dx, dy); if (mv > 0.4 && this.still > 5) this.wasStill = this.still; else if (this.still > 0.3) this.wasStill = 0;
    this.still = mv > 0.4 || m.down || m.right ? 0 : this.still + dt;
    this.alone = m.down || m.right || this.contact ? 0 : this.alone + dt;
    const f = 1 - Math.exp(-dt * 22); this.mv[0] += (dx / dt - this.mv[0]) * f; this.mv[1] += (dy / dt - this.mv[1]) * f; const pv = Math.hypot(...this.mv) / u;
    const cx = this.x, cy = this.y - 0.8 * u, off = [m.x - cx, m.y - cy], dist = Math.hypot(...off) / u, over = Math.hypot(off[0], off[1]) < 0.62 * u;
    if (this.leap) this.fly(dt);
    else {
      this.company(dt, m, pv, dist); if (this.asleep) this.sleeping(dt, m, L); else { this.awake += dt; this.grip = null; if (this.woke && this.since > this.plan) this.woke = false; } this.nerves(dt, pv, dist, off, over); this.clicks(m, L, dist); this.dragging(m, dt); this.scrolling(m, dt); this.typing(m); this.shaking(dt, dx, u); this.touching(dt, pv); this.tail(dt, m, pv, dist);
      this.tempt(dt, pv, dist); this.walk(dt, m, pv); this.rest(dt);
    }
    if (this.glide) { this.x += this.glide[0] * dt; this.y += this.glide[1] * dt; const k = Math.exp(-dt * 11); this.glide = this.glide.map(v => v * k); if (Math.hypot(...this.glide) < 2) this.glide = null; }      // comes to rest softly after a game
    [this.x, this.y] = this.clampSpot(this.x, this.y, 0);
    return this.pose(dt, m, pv);
  }
  /** Asleep. It sleeps its nap out whatever the pointer does; after that it wakes once you are about. A click on the cat wakes it at once, and pressing and pulling drags it along, still asleep. */
  sleeping(dt, m, L) {
    this.nap -= dt; const press = m.down && !L.down || m.right && !L.right, g = this.grip;
    if (this.tow) return this.towing(dt, m);
    if (press && this.under(m)) this.grip = { x: m.x, y: m.y }; else if (g) { const far = Math.hypot(m.x - g.x, m.y - g.y) > 7; if (m.down && far) return this.pickUp(g); if (!m.down && !m.right) { this.grip = null; return far ? undefined : this.wake(weighted(this.P.woken)); } return; }
    if (this.since < 0.5 || this.contact) return;
    if ((this.turnT2 -= dt) < 0) { this.turnT2 = pick([200, 500]); const r = Math.random(); if (r < 0.55) { this.lay = null; this.go(oneOf(NAPS.filter(n => n !== this.state)), 1e9); } else this.motion.stirs = { t: 0, kind: r < 0.8 ? 1 : 0 }; return; }      // turns over in its sleep
    if (this.nap > 0) return; const busy = this.still < 0.3 || this.typed < 0.5; this.rouse = Math.max(0, this.rouse + dt * (busy ? 0.6 * this.P.light : -0.15)); if (this.rouse > 1) this.wake(oneOf(['yawn', 'stretch', 'stretch', 'shakeoff']), true);
  }
  /** Is this point on the cat, give or take a finger? */
  under(m) { const b = this.outline(); return !!this.part(m) || !!b && ((m.x - (b[0] + b[2]) / 2) / (b[2] - b[0])) ** 2 + ((m.y - (b[1] + b[3]) / 2) / (b[3] - b[1])) ** 2 < 0.2; }
  /** The box round its head and body on screen, without the tail: [left, top, right, bottom]. */
  outline() {
    const p = this.body; if (!p) return null; const R = this.motion.rig, o = [1e9, 1e9, -1e9, -1e9], u = this.unit; for (const [b, q, r] of [[BONE.head, HEAD, 0.5 * R.headSize], [0, R.hips, R.girth + 0.10], [1, R.spine, R.girth + 0.08], [2, [0, 0.9, 0.34], R.girth + 0.05]]) { const [x, y] = this.place(b, q); o[0] = Math.min(o[0], x - r * u); o[1] = Math.min(o[1], y - r * u); o[2] = Math.max(o[2], x + r * u); o[3] = Math.max(o[3], y + r * u); } return o;
  }
  /** Where a point of its body is on screen. */
  place(b, q) { const B = this.body.bones, s = Math.sin(this.drawYaw), c = Math.cos(this.drawYaw), v = [0, 4, 8].map(r => B[b * 12 + r] * q[0] + B[b * 12 + r + 1] * q[1] + B[b * 12 + r + 2] * q[2] + B[b * 12 + r + 3]); return [this.x + (v[0] * c + v[2] * s) * this.unit, this.y - (v[1] * 0.936 - (v[2] * c - v[0] * s) * 0.352 + this.hop * 0.936) * this.unit]; }
  /** Gets up. Woken by a click it knows you are there, and lets you stay. */
  wake(how, rested = false) {
    if (this.state === 'sleep' && this.lay == null) this.face *= -1; /* gets up the way it is already facing */ this.grip = this.tow = this.lay = null; this.woke = true; this.awake = 0; this.rouse = 0; this.nap = 0; this.shake = this.itch = this.crowd = this.behind = this.wasStill = 0; this.owed = this.next = this.mind = null;      // what you did while it slept is forgotten
    this.go(how); this.motion.fadeT = Math.max(this.motion.fadeT, how === 'startle' ? 0 : 0.95); this.after = rested ? null : this.P.up; if (!rested) { this.guest = 'stay'; this.sinceReact = 0; } if (how === 'startle') this.say('bang'); else if (how === 'huff') { this.noise('huff'); this.say('grr'); }
  }
  /** Picks a sleeping cat up by the scruff, or by the hips if that is where your hand is. */
  pickUp(g) {
    const near = ([b, q]) => { const [x, y] = this.place(b, q); return Math.hypot(g.x - x, g.y - y); }, ends = [[2, [0, 1.12, 0.40]], [0, [0, 1.08, -0.42]]], [front, rear] = ends.map(near), back = rear < front * 0.8;
    this.grip = null; this.lay = null; this.glide = null; this.motion.side = clamp(1.7 * Math.sin(this.yaw), -1, 1); this.go(back ? 'limpback' : 'limp', 1e9); this.tow = { back, at: ends[+back], x: g.x, y: g.y, off: null, vx: 0, vy: 0, turn: 0, fast: 0 }; this.nap = Math.max(this.nap, 20); this.rouse = 0; this.contact = 0;
  }
  /** Pulls it along by the place you hold. That place stays under your hand; the rest of the cat follows round behind it like a sack. */
  towing(dt, m) {
    const q = this.tow, u = this.unit, M = this.motion, k = 1 - Math.exp(-dt * (30 + 260 * Math.hypot(m.x - q.x, m.y - q.y) / u)), x0 = q.x, y0 = q.y; if (!m.down) return this.letDown();
    q.x += (m.x - q.x) * k; q.y += (m.y - q.y) * k; const f = 1 - Math.exp(-dt * 14); q.vx += ((q.x - x0) / dt / u - q.vx) * f; q.vy += ((q.y - y0) / dt / u - q.vy) * f; const [bx, by] = this.place(...q.at), tx = this.x + q.x - bx, ty = this.y + q.y - by;
    q.off ??= [this.x - tx, this.y - ty]; const e = Math.exp(-dt * 8); q.off[0] *= e; q.off[1] *= e; this.x = tx + q.off[0]; this.y = ty + q.off[1];      // slides under your hand first, then stays there
    if (this.bounds) { const lo = this.clampSpot(-1e6, -1e6), hi = this.clampSpot(1e6, 1e6), w = 0.6 * u, soft = (v, a, b) => v > b - w ? b - w * Math.exp((b - w - v) / w) : v < a + w ? a + w * Math.exp((v - a - w) / w) : v; this.x = soft(this.x, lo[0], hi[0]); this.y = soft(this.y, lo[1], hi[1]); }      // eases up to the edge of the screen
    // The held end leads and the loose end is dragged round after it, by way of the front, where you can see it
    const speed = Math.hypot(q.vx, q.vy * 1.15), way = Math.atan2(q.vx, q.vy * 1.15) + (q.back ? Math.PI : 0), err = wrapAngle(way - this.yaw); if (Math.abs(err) < 2.3) q.turn = 0; else if (!q.turn) q.turn = Math.abs(this.yaw) > 0.05 ? -Math.sign(this.yaw) : Math.sign(err);
    const want = clamp(speed / 0.85 * (q.turn ? q.turn * 0.75 : Math.sin(err)), -6.5, 6.5); this.yawV += (want - this.yawV) * (1 - Math.exp(-dt * 11)); this.yaw = wrapAngle(this.yaw + this.yawV * dt);
    M.tow.to = clamp(-this.yawV * 0.17, -1, 1) * (q.back ? -1 : 1); M.tow.speed = smooth(0.5, 14, speed); q.fast = Math.max(q.fast * Math.exp(-dt * 3), speed);
  }
  /** Lets it down where it is. It settles on the side it was lying on and sleeps on. */
  letDown() {
    const q = this.tow, u = this.unit, v = Math.hypot(q.vx, q.vy); this.tow = null; this.motion.tow.to = 0; this.motion.tow.speed = 0; this.face = Math.sin(this.yaw) < 0 ? -1 : 1; this.lay = this.yaw; if (v > 0.6) { const s = Math.min(v, 9) / v * u; this.glide = [q.vx * s, q.vy * s]; }
    this.go('sprawl', 1e9); this.motion.fadeT = 0.8; this.motion.land(0.45); if (q.fast > 5) this.say('puff'); this.turnT2 = pick([200, 500]);
  }
  /** Shy cats bolt from a pointer that rushes at them, and slowly learn to trust one that does not. */
  nerves(dt, pv, dist, off, over) {
    const P = this.P; if (!P.nervous || this.asleep) return; const closing = -(this.mv[0] * off[0] + this.mv[1] * off[1]) / (Math.hypot(...off) * this.unit || 1);
    if (dist < 7 && pv < 6) this.trust = Math.min(1, this.trust + dt / 22);
    if (this.calm > 1.5 && dist < 4.6 && pv > 13 && closing > 6) { this.calm = 0; if (Math.random() < P.nervous) return this.flee(); }
    // Crowded but not alarmed: it backs away a few steps, still watching
    this.crowd = this.phase === 'rest' && !this.asleep && !this.guest && !over && this.trust < 0.45 && dist < this.keep * 0.6 && dist > 1.3 ? this.crowd + dt : 0; if (this.crowd > 0.5) { this.crowd = -2; this.game(false, 'back'); }
  }
  // --- The catching game ---
  /** A pointer moving gently nearby is hard to resist. How hard depends on the cat. */
  tempt(dt, pv, dist) {
    const G = this.P.game; this.bored = Math.max(0, this.bored - dt); if (this.phase !== 'rest' || this.v > 0.4 || this.bored || this.guest === 'stay' || this.motion.dodge.hold > 0) return; const near = dist < this.keep + 1.2 && dist > 0.75, slow = pv > 0.25 && pv < 10;
    this.itch = clamp(this.itch + (near ? dt * G.itch * (slow ? 1 : 0.04) : -dt * 0.3), 0, 1); if (this.itch < 1 || this.since < 0.9 || this.state === 'happy' || this.typed < 2 || this.scrolled < 1) return;
    if (this.P.nervous && this.trust < 0.3) { this.itch = 0.5; return; } this.itch = 0; if (this.canPlay()) this.game();
  }
  game(fast = false, step = 'close') {
    const G = this.P.game; this.phase = 'play'; this.moving = false; this.v = this.acc = 0; this.mind = null; this.far = this.itch = 0; this.hunt = false; if (this.prey()[0] * this.face < -0.2) this.face *= -1;
    this.play = { step: '', t: 0, v: 0, fast, left: 1 + Math.floor(Math.random() * G.tries), paw: this.face > 0 ? 'b' : 'a', wait: 0, lost: 0, over: 0, got: false, near: 0 }; { const [a, h] = this.prey(); this.turn(step === 'close' && this.inReach(a * this.face, h) ? 'aim' : step); } if (!fast && step === 'close' && Math.random() < 0.3) this.noise('chirp');
  }
  /** Next step of the game, with the body language that goes with it. */
  turn(step) {
    const q = this.play, G = this.P.game; q.step = step; q.t = 0; if (step === 'aim') q.wait = q.cross ? pick([0.26, 0.4]) : q.fast ? 0.12 : q.again ? pick([0.20, 0.45]) : pick(G.aim); if (step === 'hold') q.wait = pick(G.hold);
    if (G.lying && step !== 'back') return; const pose = { close: q.fast ? (this.state === 'sit' ? 'stand' : this.state === 'reach' ? 'reach' : 'stand') : 'prowl', aim: 'aim', strike: 'reach', hold: G.both && this.prey()[1] < 0.5 ? 'pin' : 'reach', back: 'stand' }[step]; if (step === 'aim' && (q.fast || q.again && this.state === 'reach')) return; /* between swipes only the paws move */ if (pose && pose !== this.state) this.go(pose, 99);
  }
  endGame(next) { if (this.play?.cross) this.sore = 5; this.bored = pick(this.P.game.rest) * (this.alone > 60 ? 2.1 : 1); const lying = this.P.game.lying; this.motion.letGo(); this.glide = [this.vx, this.vy]; this.play = null; this.phase = 'rest'; this.v = this.vx = this.vy = 0; this.next = next || null; if (this.guest === 'back') this.guest = 'stay';      // you followed it, so it gives in
    if (!lying || !['sit', 'loaf', 'sploot'].includes(this.state)) this.go('stand', 1.1); else { this.since = 0.2; this.plan = 1.6; } }
  playing(dt, m, pv) {
    const q = this.play, P = this.P, G = P.game, u = this.unit, M = this.motion, [across, up] = this.prey(), ahead = across * this.face, d = Math.hypot(across, up - 0.4); q.t += dt; this.lead = 0; let vx = 0, vy = 0, top = 0, ease = 12;
    q.over = !q.cross && d < 0.62 && q.step !== 'back' && q.step !== 'hold' ? q.over + dt : 0; if (m.scroll || m.keys || this.drag?.on || q.over > 0.4) return this.endGame();      // you want something else
    q.lost = q.step !== 'back' && d > this.keep + Math.max(1, P.start) ? q.lost + dt : 0; if (q.lost > 0.12) { this.endGame(); this.mind = { t: 0 }; this.rested = 9; return; }      // it got away, so the chase is on
    q.age = (q.age || 0) + dt; q.faced = (q.faced ?? 9) + dt; if (q.cross && q.age > 2.8 && ['close', 'aim'].includes(q.step)) { M.letGo(); q.end = this.who === 'grumpy' ? 'snub' : 'look'; this.turn('back'); }      // it has made its point
    if (ahead < -0.3 && q.faced > 1.3 && q.step !== 'back' && !['strike', 'hold'].includes(q.step)) { q.faced = 0; this.face *= -1; q.paw = this.face > 0 ? 'b' : 'a'; M.letGo(); if (q.step === 'aim') this.turn('close'); }
    if (q.step === 'close') {
      // One paw forward, freeze, one paw forward...
      const R = 1.24 * u, [x, y] = this.clampSpot(m.x - this.face * R, m.y + 0.50 * u), ex = x - this.x, ey = y - this.y, gap = Math.hypot(ex, ey) / u || 1e-3; vx = ex / gap / u; vy = ey / gap / u;
      top = q.fast ? Math.min(4.6, 0.8 + 6 * gap) : G.pace * (0.12 + 1.5 * smooth(-0.35, 0.6, Math.sin(q.t * 4.1 - 0.4))) * smooth(-0.05, 0.25, gap); ease = q.fast ? 14 : 9; if (this.inReach(ahead, up) && ahead < 1.36 || gap < 0.08) { if (this.inReach(ahead, up)) this.turn('aim'); else return this.endGame('tilt'); } else if (q.t > 5) return this.endGame('look');
    } else if (q.step === 'aim') {
      // A paw comes up and hovers. If the pointer twitches now, it strikes.
      M.point(q.paw, 0.8, q.again ? 22 : 8, across * 0.80, up * 0.75 + 0.28 + Math.sin(q.t * 9) * 0.025, this.yaw); if (!this.inReach(ahead, up)) { if (q.t > 0.1) { M.letGo(); if (G.lying) return this.endGame(); this.turn('close'); } } else if (q.t > q.wait || pv > 3.5 && q.t > 0.12) { q.x = m.x; q.y = m.y; q.hit = false; this.turn('strike'); }
    } else if (q.step === 'strike') {
      const slow = G.gentle && !q.fast, at = slow ? 0.45 : 0.16; if (q.t < at) { q.a = [across, up]; } M.point(q.paw, 1, slow ? 9 : 32, ...q.a, this.yaw);
      if (!q.hit && q.t >= at) { q.hit = true; q.got = Math.hypot(m.x - q.x, m.y - q.y) < 0.5 * u; this.sinceReact = 0; if (q.got && !slow) this.say('tap'); else if (q.got && P.game.fond) this.say('heart'); this.noise(slow ? 'pat' : 'swat'); q.left--; }
      if (q.t > at + 0.09) { q.again = true; if (q.got && !q.cross && Math.random() < G.holds && (q.left <= 0 || Math.random() < 0.4)) { q.x = m.x; q.y = m.y; this.turn('hold'); } else if (q.left > 0) { M.point(q.paw, 0.3, 24, ...q.a, this.yaw); if (Math.random() < 0.45) { M.letGo(); q.paw = q.paw === 'a' ? 'b' : 'a'; } this.turn('aim'); } else if (q.t > at + (slow ? 0.35 : 0.16)) { M.letGo(); q.end = q.got ? null : oneOf(['tilt', 'look']); this.turn('back'); } }
    } else if (q.step === 'hold') {
      // Got it. It keeps its paws on the pointer until you pull away or it gets bored.
      const a = [clamp(across, -1.5, 1.5), clamp(up, -0.2, 1.4)]; M.point(q.paw, 1, 26, ...a, this.yaw); if (G.both) M.point(q.paw === 'a' ? 'b' : 'a', a[1] < 0.45 ? 1 : 0, 18, a[0] - this.face * 0.05, a[1] - 0.04, this.yaw);
      if (Math.hypot(m.x - q.x, m.y - q.y) > 0.7 * u) { this.motion.perk(); M.letGo(); if (Math.random() < 0.8 && !G.lying) { q.left = Math.max(q.left, 1 + Math.floor(Math.random() * 2)); this.turn(this.inReach(ahead, up) ? 'aim' : 'close'); } else this.turn('back'); }
      else if (q.t > q.wait) { M.letGo(); if (G.both) this.say('note'); this.turn('back'); }
    } else if (q.step === 'back') {
      // Backs off to where it was, so the pointer is never left under its nose
      const dx = this.x - m.x, dy = this.y - m.y - 0.36 * u, far = Math.hypot(dx, dy) / u, want = this.keep * 0.97; if (q.t < 0.1) q.from = [this.x, this.y]; const end = q.end || (q.near || !q.again ? 'peek' : oneOf(G.after));
      if (G.lying || far >= want) return this.endGame(G.lying ? oneOf(G.after) : end); const s = Math.abs(dx) > 0.3 * u ? Math.sign(dx) : -this.face, a = clamp(Math.atan2(dy, Math.abs(dx)), -0.5, 0.5), [x, y] = this.clampSpot(m.x + s * Math.cos(a) * this.keep * u, m.y + 0.36 * u + Math.sin(a) * this.keep * u), ex = x - this.x, ey = y - this.y, gap = Math.hypot(ex, ey) / u || 1e-3;
      if (gap < 0.12 || q.t > 2.6) return this.endGame(end); if (q.t > 0.16 && q.hop === undefined) { q.hop = q.again && Math.random() < G.hop && gap > 0.5; if (q.hop) { this.leap = { t: 0, time: 0.30 + gap * 0.05, x0: this.x, y0: this.y, x1: x, y1: y, h: (0.30 + gap * 0.05) * P.spring, back: true, next: end }; this.play = null; this.bored = pick(G.rest); M.letGo(); return this.go('ready'); } }
      vx = ex / gap / u; vy = ey / gap / u; top = q.t < 0.16 ? 0 : (P.nervous ? 2.4 : 1.7) * smooth(-0.05, 0.35, gap); ease = 10;
    }
    if (vx || vy) q.way = [vx, vy]; else [vx, vy] = q.way || [0, 0];      // keeps its momentum when a step ends
    if (this.motion.ready < 0.6 && !G.lying && ['close', 'back'].includes(q.step)) q.t = Math.min(q.t, 0.1);
    q.v += (top * this.motion.ready - q.v) * (1 - Math.exp(-dt * ease)); this.v = q.v; this.vx = vx * q.v * u; this.vy = vy * q.v * u; this.x += this.vx * dt; this.y += this.vy * dt;
  }
  flee() {
    const u = this.unit, a = Math.atan2(this.y - this.ty, this.x - this.tx); let best = null, top = -9;
    for (const o of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3]) { const p = this.clampSpot(this.x + Math.cos(a + o) * 6 * u, this.y + Math.sin(a + o) * 4.5 * u), s = Math.hypot(p[0] - this.x, p[1] - this.y) / u + Math.hypot(p[0] - this.tx, p[1] - this.ty) / u * 0.8 - Math.abs(o) * 0.9; if (s > top) { top = s; best = p; } }
    this.trust *= 0.45; this.goal = best; this.laps = []; this.next = oneOf(['peek', 'peek', 'hide']); this.say('bang'); this.say('puff'); this.setOff(1.9);
  }
  /** A burst of laps round the pointer, for no reason at all. */
  zoom() {
    const u = this.unit, n = 5 + Math.floor(Math.random() * 3), way = Math.random() < 0.5 ? 1 : -1, a = Math.atan2(this.y - this.ty, this.x - this.tx);
    this.laps = Array.from({ length: n }, (_, i) => { const r = pick([4, 6.5]); return this.clampSpot(this.tx + Math.cos(a + way * (i + 1) * 1.45) * r * u, this.ty + Math.sin(a + way * (i + 1) * 1.45) * r * 0.62 * u); });
    this.goal = this.laps.shift(); this.next = oneOf(['pant', 'playbow', 'popcorn']); this.phase = 'notice'; this.turnT = 0; this.wait = 0.25; this.go('ready');
  }
  clicks(m, L, dist) {
    const press = m.down && !L.down, alt = m.right && !L.right; if (!press && !alt) return; const quick = this.sinceClick < 0.32; this.sinceClick = 0; if (this.asleep || this.state === 'startle') return; if (this.play) { this.play.fast = true; if (this.play.step === 'aim') this.play.wait = 0; else if (this.play.step === 'hold') this.play.left = 2; return; }
    if (this.zone && (this.guest === 'stay' || this.zone === 'paw' || this.zone === 'tail') && this.phase === 'rest' && !this.sore) return this.pat(this.zone);
    if (this.phase !== 'rest' || this.v > 0.5) { this.owed = quick ? 'both' : alt ? 'right' : 'left'; return; }      // finish the run first, answer on arrival
    if (dist > 4.5) return this.motion.perk();
    this.react(quick ? 'both' : alt ? 'right' : 'left');
  }
  react(side) {
    const kind = side === 'both' && this.P.click.tap > 2 ? 'tap' : this.sinceReact < 0.9 ? null : weighted(this.P.click); if (kind) this.answered = kind;
    if (kind === 'ignore') return this.motion.perk(); if (kind === 'flee') return this.flee(); if (kind === 'pounce') return this.pounce();
    if (kind === 'heart') { this.say('heart', 2); return this.perform('happy'); }
    if ((!kind || kind === 'tap' || kind === 'swat') && !this.P.game.lying && this.canPlay()) { this.game(true); this.play.left = side === 'both' ? 3 : kind === 'swat' ? 2 : 1; return; }      // it bats at the spot you clicked
    if (kind && kind !== 'tap') { this.perform(kind); return; }
    if (!['stand', 'sit', 'alert'].includes(this.state)) this.go('stand', 1.2); if (side !== 'right') this.paw = this.paw === 'left' ? 'right' : 'left';
    if (side === 'both') { this.motion.tap('left'); this.motion.tap('right'); this.motion.land(0.7); this.say('tap', 3); } else { this.motion.tap(side === 'right' ? 'right' : this.paw); this.say('tap'); }
  }
  /** Decides once per session whether the cat feels like joining in. */
  joining(what, fresh) { if (fresh || this.joins[what] === undefined) this.joins[what] = Math.random() < this.P[what]; return this.joins[what]; }
  dragging(m, dt) {
    if (m.down) { if (!this.drag) this.drag = { x: m.x, y: m.y, on: false }; else if (!this.drag.on && Math.hypot(m.x - this.drag.x, m.y - this.drag.y) > 10) { this.drag.on = true; this.drag.grab = this.joining('grab', true) && !this.asleep; if (this.drag.grab && this.state !== 'stand') this.go('stand', 1); } }
    else if (this.drag) { if (this.drag.on && this.drag.grab) { this.motion.land(1); this.say('puff'); this.go('stand', 1); } this.drag = null; }
    const M = this.motion, s = this.spot(), reach = Math.hypot(s[0] - this.x, s[1] - this.y) / this.unit, to = this.drag?.on && this.drag.grab && this.mode === 'follow' && !this.goal && reach < (M.hold > 0.5 ? 4 : 1.6) ? 1 : 0; M.hold += (to - M.hold) * (1 - Math.exp(-dt * 13));
    { const [x, up] = this.prey(), near = to && M.hold > 0.3 && this.v < 3 && x * this.face > 0.4 && x * this.face < 1.7 && up > -0.3 && up < 1.6; if (near) { M.point('a', 1, 14, x, up, this.yaw); M.point('b', 1, 14, x - this.face * 0.05, up - 0.05, this.yaw); } else if (this.hugs && !this.play) M.letGo(); this.hugs = near; }      // both paws on the pointer
  }
  scrolling(m, dt) {
    const P = this.P, M = this.motion, d = m.scroll || 0; let fresh = false; if (Math.abs(d) > 0.2) { if (this.scrolled > 0.4) { this.flick = 0; fresh = this.scrolled > 1.5; } this.scrolled = 0; }
    this.scroll += (d / dt / 1000 - this.scroll) * (1 - Math.exp(-dt * 14)); this.flick = Math.max(0, this.flick + Math.abs(d) - dt * 900);       // recent scrolling, in points
    const joins = this.joining('scroll', fresh) && !this.asleep; if (fresh) this.joins.ball = Math.random() < 0.65; if (fresh && !joins && this.phase === 'rest' && !this.asleep && !this.contact) { M.perk(); if (this.since > 1 && !this.play) { if (P.page === 'peek' && Math.random() < 0.6) this.go('peek'); else if (P.page === 'snub') { M.flick(12); if (['sit', 'stand'].includes(this.state)) this.go('snub'); } } }
    const on = joins && this.scrolled < 1.1 && this.phase === 'rest' && this.v < 0.5 && this.mode !== 'off', roll = on && P.page !== 'bat' && (this.rolling ? Math.abs(this.scroll) > 0.25 : this.flick > 900 && this.joins.ball);
    if (on && !['stand', 'sit'].includes(this.state)) this.go('sit', 3); if (on) this.since = Math.min(this.since, 0.4);
    if (this.rolling && !roll) { const w = Math.PI * 2, q = M.ballAngle / w; this.spinEnd = (this.rollV > 0 ? Math.ceil(q - 0.12) : Math.floor(q + 0.12)) * w; if (Math.abs(this.turns) > 2.8) { this.go('dizzy'); this.say('stars', 3); } else if (Math.abs(this.turns) > 1.2 && Math.random() < 0.5) this.next = 'shakeoff'; this.turns = this.flick = 0; }
    if (on && P.page === 'bat') { this.batted = (this.batted || 0) + Math.abs(d); if (this.batted > 110 && !M.taps.some(x => x.t < 0.2)) { this.batted = 0; this.paw = this.paw === 'left' ? 'right' : 'left'; M.tap(this.paw); } }      // swats at the page as it goes by
    this.rolling = roll; M.paddle += ((on && !roll && P.page !== 'bat' ? 1 : 0) - M.paddle) * (1 - Math.exp(-dt * (on ? 11 : 5))); M.ball += ((roll ? 1 : 0) - M.ball) * (1 - Math.exp(-dt * (roll ? 10 : 6)));
    M.paddlePhase += clamp(d * 0.028, -0.6, 0.6);                              // paws move exactly as far as the page does
    const spun = M.ballAngle; this.rollV = this.rollV || 0;
    if (roll) { this.rollV += (clamp(this.scroll * 11, -15, 15) - this.rollV) * (1 - Math.exp(-dt * 9)); M.ballAngle += this.rollV * dt; this.turns = (this.turns || 0) + (M.ballAngle - spun) / 6.283; }
    else if (M.ballAngle) { const left = this.spinEnd - M.ballAngle; this.rollV += (left * 49 - 14 * this.rollV) * dt; M.ballAngle += this.rollV * dt; if (Math.abs(left) < 0.01 && M.ball < 0.01) { M.ballAngle = this.spinEnd = this.rollV = 0; } }
  }
  typing(m) {
    const n = Math.min(m.keys || 0, 3); if (!n) return; if (this.typed > 4) { this.typeT = 0; this.typeFor = pick([18, 40]); } else this.typeT += Math.min(this.typed, 1); const joins = this.joining('type', this.typed > 4) && !this.asleep; this.still = this.asleep ? this.still : 0; this.typed = 0; if (!joins || this.phase !== 'rest') return; if (this.typeT > this.typeFor && !this.contact) { this.typeT = 0; this.typeFor = pick([25, 60]); this.motion.type.hold = 0; if (this.P.typed !== 'swat') this.joins.type = false; return this.perform(this.P.typed); }      // that is enough office work
    for (let i = 0; i < n; i++) this.motion.key();
    if (this.state === 'sit') this.since = Math.min(this.since, 0.5); else if (this.state === 'stand' ? this.v < 0.5 : this.since > 0.6 && !['happy', 'crouch'].includes(this.state)) this.go('sit', 2);
  }
  shaking(dt, dx, u) {
    const d = Math.abs(dx) > 2 ? Math.sign(dx) : 0; if (d && d !== this.shakeDir) { if (this.shakeDir) this.shake += Math.min(1, Math.abs(dx) / dt / (12 * u)); this.shakeDir = d; } this.shake = Math.max(0, this.shake - dt * 2.4);
    if (this.shake > 5 && !this.drag?.on && this.phase === 'rest' && !this.asleep && Math.hypot(this.tx - this.x, this.ty - this.y) < 5 * u) {
      this.shake = 0; const kind = oneOf(this.P.shake); if (kind === 'ignore') return this.motion.perk(); if (kind === 'flee') return this.flee(); if (kind === 'pounce') return this.pounce(0.8); this.perform(kind); if (kind === 'dizzy') this.say('stars', 3); this.held = 0.6;
    }
  }
  // --- Touch: the pointer is your hand ---
  /** Which part of the cat is under the pointer? Worked out from where its body is on screen right now, so it is right in every pose. */
  part(m) {
    const p = this.body; if (!p) return null; const B = p.bones, R = this.motion.rig, s = Math.sin(this.drawYaw), c = Math.cos(this.drawYaw), X = (m.x - this.x) / this.unit, Y = (this.y - m.y) / this.unit - this.hop * 0.936;
    const flat = v => [v[0] * c + v[2] * s, v[1] * 0.936 - (v[2] * c - v[0] * s) * 0.352], at = (b, q) => flat([0, 4, 8].map(r => B[b * 12 + r] * q[0] + B[b * 12 + r + 1] * q[1] + B[b * 12 + r + 2] * q[2] + B[b * 12 + r + 3]));
    const from = (a, r) => Math.hypot(X - a[0], Y - a[1]) / r, along = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = clamp(((X - a[0]) * x + (Y - a[1]) * y) / (x * x + y * y + 1e-6)); return [X - a[0] - x * t, Y - a[1] - y * t]; };
    const head = at(BONE.head, HEAD); { const side = clamp((X - head[0]) / 0.5, -1, 1); this.hand = { roll: side * c, fore: side * s, up: clamp((Y - head[1]) / 0.45, -1, 1) }; }
    if (from(at(BONE.head, [0, HEAD[1] - 0.36, HEAD[2] + 0.22]), 0.27) < 1 && from(head, 0.30) > 1) return 'chin';
    for (const [b, x] of [['earL', 1], ['earR', -1]]) if (from(at(BONE[b], [x * 0.33, 2.0, 0.82]), 0.19) < 1) { this.motion.life.to[b] = 1; this.motion.life.hold[b] = 0.25; return 'head'; }      // the ear flicks
    if (from(head, 0.52 * R.headSize) < 1) return 'head';
    const far = (b, q) => { const v = [0, 4, 8].map(r => B[b * 12 + r] * q[0] + B[b * 12 + r + 1] * q[1] + B[b * 12 + r + 2] * q[2] + B[b * 12 + r + 3]); return (v[2] * c - v[0] * s) * 0.936 + v[1] * 0.352; };      // how near the viewer
    for (let i = 0; i < 4; i++) { const b = BONE.legs + i * 3 + 2; if (from(at(b, R.legs[i][3]), 0.17) < 1) { if (far(b, R.legs[i][3]) > far(1, R.spine) - 0.12) { this.foot = i; return 'paw'; } } }      // a paw behind the body cannot be touched
    let best = 9, torso = null; const r = R.girth + 0.06 + R.spread * 0.7 * Math.abs(c), spine = [[0, R.hips], [1, R.spine], [2, [0, 0.9, 0.34]]].map(([b, q]) => at(b, q));
    for (const [i, b] of [[0, 1], [1, 2]]) { const o = along(spine[i], spine[i + 1]), d = Math.hypot(...o) / r; if (d < 1 && d < best) { best = d; const k = b * 12, v = [-B[k + 1], -B[k + 5], -B[k + 9]], f = flat(v); torso = (o[0] * f[0] + o[1] * f[1]) / r + 0.9 * (v[2] * c * 0.936 + v[1] * 0.352 - v[0] * s * 0.936) > 0.12 ? 'belly' : 'back'; } }      // is this the side its belly faces?
    if (torso) return ON_BACK.includes(this.state) ? 'belly' : torso;
    for (let i = 0; i < 4; i++) { const L = R.legs[i], b = BONE.legs + i * 3; if (Math.hypot(...along(at(b, L[0]), at(b, L[1]))) < (i > 1 ? 0.24 : 0.18)) return i > 1 ? 'back' : 'belly'; }
    for (let i = 0; i < TAIL_N; i++) if (Math.hypot(...along(at(BONE.tail + i, R.tail[i]), at(BONE.tail + i, R.tail[i + 1]))) < 0.15) return 'tail';
    return null;
  }
  /** The pointer comes right up to the cat. Usually it lets you; by chance, or if it is wary, it backs off. Decided once each time you come close. */
  company(dt, m, pv, dist) {
    if (dist > 2.8) this.zone = null; else if ((this.feel -= dt) < 0) { this.feel = this.contact || pv > 0.1 ? 0.015 : 0.09; this.zone = this.part(m); }      // looks where your hand is no more often than it can matter
    const q = this.play, z = this.zone, body = z && z !== 'tail' && z !== 'paw'; this.tries = Math.max(0, this.tries - dt / 25);
    if (q ? body && z !== 'chin' && pv > 0.3 : body || dist < 1.25) { this.gone = 0; if (pv < 14) this.near += dt; } else if (!q && ((this.gone += dt) > 1.2 || dist > 2.6)) { this.near = 0; this.guest = this.belly = null; }
    if (this.guest || this.near < (q ? 0.18 : 0.12) || this.asleep || this.goal || this.rolling || this.sore || this.drag?.on || this.landed || this.v > 0.6 && !q) return; if (q) { if (['strike', 'hold'].includes(q.step)) return; this.endGame(); this.guest = 'stay'; return; }      // your hand is on it, so the game is over
    if (this.phase !== 'rest') return; const bag = { ...this.P.touch.greet }; bag.back *= 0.35 ** this.tries; if (this.P.nervous) { bag.stay *= this.trust; bag.back *= 1 - 0.8 * this.trust; } if (this.mode !== 'follow' || this.P.game.lying) bag.back = bag.play = 0; if (!this.canPlay()) bag.play = 0;
    const how = this.guest = weighted(bag); this.itch = 0; if (how === 'back') { this.tries++; this.game(false, 'back'); this.play.end = this.P.nervous ? 'peek' : oneOf(['look', 'tilt']); return; }
    if (how === 'play') return this.game(); this.guest = 'stay'; if (how === 'huff') return this.perform('huff'); this.motion.life.to.lid = 1; this.motion.life.hold.lid = 0.5;      // a slow blink: it trusts you
  }
  /** Stroking. What it does depends on where your hand is, who it is, and how long you go on. */
  touching(dt, pv) {
    const P = this.P, T = P.touch, A = this.motion.pet.to, z = this.zone, on = z && z !== 'tail' && z !== 'paw' && (this.guest === 'stay' || this.asleep) && !this.woke && this.phase === 'rest' && this.v < 0.5 && !this.sore && pv < 14 && this.typed > 1 && this.scrolled > 0.5 && !this.drag?.on && (this.onBody = z && z !== 'tail' && z !== 'paw' ? (this.onBody || 0) + dt : 0) > (this.motion.dodge.hold > 0 ? 0.7 : 0);      // brushing past on the way to its tail is not a stroke
    this.rubbed = on && pv > 0.15 ? 0 : this.rubbed + dt; this.contact = clamp(this.contact + dt * (!on ? -2.4 : this.rubbed < 0.3 ? 3 : this.rubbed > 3 ? -0.4 : 0));      // a hand that only rests there is soon forgotten
    if (on) { this.spotT = z === this.at ? 0 : this.spotT + dt; if (this.spotT > 0.14 || !this.at) { this.at = z; this.spotT = 0; } } else if (!this.contact) this.at = null;
    const at = this.at, warm = this.contact, moving = warm > 0.3 && this.rubbed < 0.5; for (const q of ['head', 'chin', 'back', 'belly']) A[q] = at === q ? warm : 0; if (on && (at === 'head' || at === 'chin')) Object.assign(A, this.hand); else if (!warm) A.roll = A.fore = A.up = 0;
    // A hand on a paw: it draws the paw back and looks at it. Carry on gently, and a sitting cat gives you the paw after all.
    { const M = this.motion, paw = z === 'paw' && this.phase === 'rest' && !this.sore && this.v < 0.5 && pv < 14; this.pawT = paw ? this.pawT + (pv > 0.15 ? dt : 0) : Math.max(0, this.pawT - dt * 2); M.shyPaw(paw ? this.foot : M.toe.i, paw && !M.taps.length ? 1 : 0); if (this.pawT > 1.8) { this.pawT = -3; if (this.foot < 2 && ['up', 'sit'].includes(LEVEL[this.state])) { M.tap(this.foot ? 'right' : 'left'); this.say('tap'); this.noise('pat'); } else M.shyPaw(this.foot, 1, 14); } }
    this.petted = warm > 0.3 ? this.petted + dt : Math.max(0, this.petted - dt); this.fuss = Math.max(0, this.fuss + dt * (moving ? { chin: 0.35, head: 1, back: 0.9, belly: 1.2 }[at] : -0.4)); this.heart -= dt; this.purring = 0; if (!warm) { this.motion.crossTo = 0; if (!this.petted) { this.recent = []; this.pile = 0; this.warmth = 0; } return; }
    if (!this.warmth) { this.warmth = 1; this.moodT = pick([0.3, 1.0]); const L = P.pet.limit; this.patience = L[0] ? (this.gaveIn = L[0] < 5 && Math.random() < 0.09) ? pick([14, 22]) : pick(L) : L; }      // now and then even a grumpy cat gives in
    if (this.asleep) { this.purring = this.petted > 0.8 ? warm * 0.4 : 0; return; }      // it purrs in its sleep
    this.trust = Math.min(1, this.trust + dt / 8); if (this.fuss > this.patience) return this.enough(this.gaveIn ? 'huff' : undefined); this.motion.crossTo = this.patience < 50 && !this.gaveIn && this.fuss > 0.65 * this.patience ? 1 : 0;
    this.mood(dt, at, moving);
    const likes = at !== 'belly' || this.belly === 'show' || this.belly === 'trap' || this.belly === 'calm'; if (likes && this.petted > P.pet.after * 0.6 && !this.motion.crossTo) this.purring = warm * { chin: 1, head: 0.85, back: 0.6, belly: 0.75 }[at] * (this.rubbed < 3 ? 1 : 0.6);
    if (likes && moving && this.heart <= 0 && warm > 0.5) { this.say('heart'); this.heart = { head: 0.7, chin: 1.2, belly: 1, back: 2.4 }[at] * T.hearts; }
    this.bellyT = at === 'belly' && moving ? this.bellyT + dt : Math.max(0, this.bellyT - dt * 0.5);
    if (at === 'belly' && this.bellyT > 0.35 && !this.belly) this.askBelly(); else if (this.belly === 'trap' && this.bellyT > this.trap && LEVEL[this.state] !== 'sit') this.enough('kick');
  }
  /** While you stroke it, it flows from one contented pose into another. Which ones depends on where your hand is, who it is, and how its body is held now. */
  mood(dt, at, moving) {
    this.rolled += dt; const T = this.P.touch, seated = SEATED.includes(this.state), held = LEVEL[this.state], here = held || (seated ? 'sit' : null); if (this.belly === 'trap' && at === 'belly') return;
    if (!here) { if (this.since > 0.5 && this.contact > 0.4) { this.go('stand', 99); this.moodT = pick([0.3, 0.8]); } return; }
    if (held && ACTIONS[this.state].len) { if (this.since < this.plan) return; this.moodT = 0; } else if (moving) this.moodT -= dt; if (this.moodT > 0 || !moving || !held && this.since < 0.5) return;
    const bag = {}, from = T.poses[at === 'belly' && !ON_BACK.includes(this.state) && this.belly !== 'show' ? 'chin' : at]; for (const n in from) if (n !== this.state && ONWARD[here].includes(LEVEL[n]) && !(this.rolled < 8 && (LEVEL[n] === 'back') !== (here === 'back'))) { const i = this.recent.indexOf(n), low = ['low', 'side', 'back'].includes(LEVEL[n]); bag[n] = from[n] * (i < 0 ? 1 : i < 1 ? 0.05 : i < 3 ? 0.25 : 0.6) * (at !== 'belly' && !low ? 1 + 1.2 * this.pile : 1); }      // what it has not done for a while comes first, and it does not lie about for ever
    this.moodT = pick(T.linger); const n = at === 'back' && !this.recent.length && T.poses.back.elevator && ['up', 'sit', 'low'].includes(here) ? 'elevator' : Object.keys(bag).length ? weighted(bag) : null; if (!n) { this.moodT = 1.2; return; } this.recent = [n, ...this.recent].slice(0, 5); this.pile = ['low', 'side', 'back'].includes(LEVEL[n]) ? this.pile + 1 : 0; if ((LEVEL[n] === 'back') !== (here === 'back')) this.rolled = 0; this.go(n, ACTIONS[n].len ? undefined : 99);
  }
  /** A hand on its belly. Some cats roll over for more; for others it is a trap. */
  askBelly() {
    const bag = { ...this.P.touch.belly }; if (this.P.nervous) bag.show *= this.trust; if (this.mode !== 'follow' || this.P.game.lying) bag.back = 0; const how = this.belly = weighted(bag); this.bellyT = 0;
    if (how === 'show' || how === 'trap') { this.trap = pick([1.6, 3.8]); this.moodT = pick(this.P.touch.linger); if (!ON_BACK.includes(this.state)) { this.rolled = 0; this.go(how === 'trap' && Math.random() < 0.5 ? 'hug' : 'bellyrub', 99); } } else if (how === 'swat') this.enough(); else if (how === 'back') { this.contact = 0; this.guest = 'back'; this.tries++; this.game(false, 'back'); this.play.end = this.P.nervous ? 'peek' : 'look'; }
  }
  /** Enough is enough. */
  enough(how = weighted(this.P.touch.enough)) {
    this.motion.crossTo = 0; const u = this.unit, stop = () => { this.fuss = this.petted = this.contact = this.purring = this.bellyT = 0; this.belly = null; };
    if ((how === 'walk' || how === 'hop') && (this.mode !== 'follow' || this.phase !== 'rest' || this.asleep)) how = 'huff';
    if (how === 'walk') { stop(); const s = this.x > this.last.x ? 1 : -1; this.guest = 'back'; this.sore = 7; this.goal = this.clampSpot(this.x + s * pick([3.2, 4.5]) * u, this.y + pick([-1, 1]) * u); this.laps = []; this.next = 'snub'; this.phase = 'notice'; this.turnT = 0; this.wait = 0.3; return this.go('ready'); }      // gets up and leaves
    if (how === 'hop') { stop(); this.guest = 'back'; this.sore = 4; this.tries++; this.game(false, 'back'); Object.assign(this.play, { again: true, end: this.who === 'playful' ? 'playbow' : 'alert' }); return; }      // hops out of reach, ready for more
    if (how === 'swat' && ['side', 'back'].includes(LEVEL[this.state])) how = 'kick';
    if (how === 'swat' && this.phase === 'rest' && !this.asleep) { this.fuss = this.petted = this.contact = this.purring = this.bellyT = 0; this.zone = this.belly = null; this.guest = 'back'; this.sore = 0; this.game(true); Object.assign(this.play, { cross: true, left: 2, wait: 0.34 }); if (this.who === 'grumpy') this.say('grr'); return; }      // aims at the hand that annoyed it
    this.fuss = this.petted = this.contact = this.purring = this.bellyT = 0; this.sore = how === 'kick' ? 4 : 5; this.belly = null; this.perform(how); if (how !== 'hiss' && how !== 'hide') this.noise('swat'); this.say(this.who === 'grumpy' ? 'grr' : how === 'hide' ? 'bang' : 'tap', 2); this.held = 0.8; }
  /** A click while your hand is on it. */
  pat(z) {
    const M = this.motion; this.sinceReact = 0; if (z === 'tail') { M.flick(Math.random() < 0.5 ? 12 : -12); this.teased += 0.8; return; } if (z === 'paw') { if (this.foot > 1 || ['side', 'back'].includes(LEVEL[this.state]) || this.asleep) { M.shyPaw(this.foot, M.toe.to, 14); return; } M.tap(this.foot % 2 === 0 ? 'left' : 'right'); this.say('tap'); this.noise('pat'); return; }      // give me five; the other paws just twitch
    this.contact = Math.max(this.contact, 0.6); this.rubbed = 0; if (z === 'belly') { this.bellyT = 1; return; } 
    let how = weighted(this.P.touch.pat); if (LEVEL[this.state] && !['up', 'sit'].includes(LEVEL[this.state]) && !['nod', 'eye', 'ear', 'tail', 'chirp', 'blink', 'hug'].includes(how)) how = this.who === 'grumpy' ? 'ear' : 'nod';
    if (how === 'hug' && !['sit', 'side'].includes(LEVEL[this.state])) how = 'nod'; if (this.asleep && how !== 'eye') how = 'ear'; const nod = k => { M.vel.np += 1.6 * k; M.vel.qp += 0.8 * k; };
    if (how === 'nod') { this.say('heart'); this.heart = 0.5; nod(1); } else if (how === 'eye') { M.winkTo = 1; M.winkFor = 1.3; } else if (how === 'ear') { M.perk(); M.life.hold.earL = M.life.hold.earR = 0.4; } else if (how === 'tail') { M.flick(13); this.noise('pat'); }
    else if (how === 'chirp') { this.noise('chirp'); this.say('note'); nod(0.6); } else if (how === 'blink') { M.life.to.lid = 1; M.life.hold.lid = 0.7; nod(0.4); } else if (how === 'flinch') { M.vel.hy -= 2.2; M.vel.np += 3; M.vel.ear += 8; this.moodT = 0.7; }
    else if (how === 'swat') this.enough('swat'); else { this.perform(how); if (how === 'hug' || how === 'nuzzle') this.moodT = pick([2.5, 4]); }
  }
  /** The tail keeps out of reach by itself (see evade in motion.js). Tease it for long enough and the cat has something to say about it. */
  tail(dt, m, pv, dist) {
    const M = this.motion, T = this.P.touch.tail; if (this.asleep && this.zone === 'tail' && (this.tailT -= dt) < 0) { M.flick(Math.random() < 0.5 ? 7 : -7); this.tailT = pick([0.8, 1.6]); }
    M.tease = dist < 3.4 && !this.asleep && this.phase === 'rest' && this.v < 0.8 && !this.rolling && pv < 25 && this.contact < 0.2 ? { x: (m.x - this.x) / this.unit, y: (this.y - m.y) / this.unit, s: Math.sin(this.drawYaw), c: Math.cos(this.drawYaw), vx: clamp(this.mv[0] / this.unit * 0.09, -0.6, 0.6), vy: clamp(-this.mv[1] / this.unit * 0.09, -0.6, 0.6) } : null;
    this.teased = Math.max(0, this.teased + dt * (M.dodge.hold > 0 && M.tease ? (pv > 0.3 ? 1 : 0.2) : -0.35)); if (this.teased < T.limit || !M.tease || this.sore || !['stand', 'sit', 'alert', 'loaf', 'tilt', 'look', 'flop', 'sploot', 'lean', 'chinup', 'chinrest', 'nuzzle', 'elevator'].includes(this.state)) return;
    this.teased = 0; const how = weighted(T.then); if (how === 'ignore') return M.perk(); if (how === 'back') { this.guest = 'back'; this.game(false, 'back'); return; } if (how === 'turn' || how === 'swat') { if ((this.x - m.x) * this.face > 0.3 * this.unit) this.face *= -1; } if (how === 'turn') { this.go('stand', 1.8); this.next = 'tilt'; return; } if (how === 'swat') this.noise('swat'); this.perform(how);
  }
  /** Leaves in the direction it is facing, keeping any speed it already has. */
  setOff(speed = 1) {
    this.motion.type.hold = 0; this.phase = 'go'; this.hurry = speed; if (this.v < 0.25) { this.dir = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw) / 1.15); this.dirV = this.yawV; } this.run = 0; this.stam = pick(this.P.stamina); this.mind = null; this.go('stand', 1);
  }
  /**
   * The chase. The cat is never dragged by the pointer: it notices, gets up, turns, speeds up, runs along the way
   * it is facing, and slows down to stop beside the pointer. Small pointer movements only turn its head.
   */
  walk(dt, m, pv) {
    const u = this.unit, P = this.P, soft = 1 - Math.exp(-dt * 16); this.tx += (m.x - this.tx) * soft; this.ty += (m.y - this.ty) * soft; this.held = Math.max(0, (this.held || 0) - dt); this.rested += dt; this.sinceReact = (this.sinceReact ?? 9) + dt;
    const side = (this.x - this.tx) / u; this.behind = this.phase === 'rest' && !this.goal && side * this.face > 0.7 && !this.contact && this.guest !== 'stay' && this.motion.dodge.hold < 0 && ['stand', 'sit', 'alert'].includes(this.state) ? this.behind + dt * this.motion.style.heed : 0; if (this.behind > 0.9) { this.face *= -1; this.behind = 0; this.go('stand', 1.6); }      // turns round to keep an eye on you
    if (!this.goal && (this.phase === 'notice' || this.phase === 'go' || this.far > 0)) { if (side > 0.45) this.face = -1; else if (side < -0.45) this.face = 1; }
    if (this.phase === 'play') return this.playing(dt, m, pv);
    const [sx, sy] = this.spot(), ex = sx - this.x, ey = sy - this.y, gap = Math.hypot(ex, ey) / u, drag = this.drag?.on && this.drag.grab, rolling = this.v > 0.25;
    const left = this.plan - this.since, ending = left < 0.45 && this.since > 0.6 && ACTIONS[this.state].len && !drag;       // let an action that is nearly over finish
    const busy = this.asleep || this.state === 'startle' || this.state === 'hiss' || this.held > 0 || ending || this.contact > 0.15 || this.woke, may = this.goal || this.mode === 'follow' && !busy;
    const brake = { relaxed: 13, natural: 24, quick: 45 }[this.pace]; this.lead = 0;
    if (this.phase !== 'go') { this.v = Math.max(0, this.v - Math.min(brake, 9 * this.v) * dt); this.acc = 0; this.dirV *= Math.exp(-dt * 10); this.dir = wrapAngle(this.dir + this.dirV * dt); }
    if (this.phase === 'rest') {
      // Can it be bothered? Each personality takes its own time to decide.
      if (gap <= (drag ? 0.5 : P.start)) { this.mind = null; this.far = 0; } else if (may) { this.mind ??= { t: drag ? 0 : pick(P.delay) }; this.mind.t -= dt; this.far = drag || this.mind.t <= 0 ? this.far + dt : 0; } else this.far = 0;
      // Now and then a slow nudge after a quiet spell is prey, not a summons
      const away = Math.hypot(this.tx - this.x, this.ty - this.y + 0.36 * u) / u; if (this.wasStill > 5 && pv > 0.6 && pv < 9 && away > 1.1 && away < this.keep + 2.4 && !busy && !this.guest && this.mode === 'follow' && !P.nervous) { this.wasStill = 0; if (Math.random() < P.nudge) { if (Math.random() < 0.5 || !this.canPlay()) return this.pounce(); return this.game(); } }
      if (this.far && rolling) { this.creep = false; this.setOff(); }            // still on its feet: carry straight on
      else if (this.far) { this.phase = 'notice'; this.turnT = 0; if (this.typed > 0.4) this.motion.type.hold = 0; /* puts the keyboard away before it gets up */ this.creep = Math.random() < P.stalk && gap > 3.2 && !drag; this.wait = drag || this.rested < 0.7 ? 0.03 : pick(P.wait); if (this.rested > 0.7) this.go('ready'); }
    } else if (this.phase === 'notice') {
      if (!this.motion.rising) this.wait -= dt; if (!may || gap < P.start * 0.6) { this.phase = 'rest'; this.far = 0; if (this.state === 'ready') this.go('stand', 0.5); }
      else if (this.wait <= 0) { if (gap > 7 && this.rested > 0.7 && P.speed > 0.7) this.say('puff'); this.setOff(this.goal ? 1.25 : 1); }
    }
    this.moving = this.phase === 'go';
    if (this.moving) {
      const sneaking = this.creep && gap < 6.5 && pv < (this.state === 'stalk' ? 12 : 5) && !drag; if (this.state === 'stalk' && !sneaking) this.creep = false; /* once it breaks into a run, it keeps running */ if (sneaking !== (this.state === 'stalk')) this.go(sneaking ? 'stalk' : 'stand', 99); const strike = sneaking && gap < 2.5 && this.v < 3; if (strike) { this.creep = false; this.pounce(pick([0.7, 1.3])); }
      const top = sneaking ? 1.9 : { relaxed: 8, natural: 14, quick: 23 }[this.pace] * P.speed * this.hurry * clamp(Math.sqrt(63 / this.unit), 0.75, 1.3) * (1 + 0.45 * smooth(9, 20, gap)) * (drag ? 1.5 : 1), lazy = Math.min(1, 0.45 + 0.55 * P.speed), up = { relaxed: 18, natural: 34, quick: 70 }[this.pace] * lazy * Math.max(1, this.hurry), down = { relaxed: 13, natural: 24, quick: 55 }[this.pace] * lazy;
      const err = this.roundWay(wrapAngle(Math.atan2(ex, ey) - this.dir)), near = smooth(0.15, 0.7, gap), rate = 10.5; this.lead = clamp(err * near, -1.15, 1.15);
      // Turn towards the spot like a body with weight; close to the end, stop fussing about direction
      this.dirV += (clamp(err, -2, 2) * near * rate * rate - 2 * rate * this.dirV) * dt; const most = (9 - 2.5 * smooth(4, 14, this.v)) * (0.35 + 0.65 * smooth(0, 0.22, this.run + this.v * 0.1)); this.dirV = clamp(this.dirV, -most, most); this.dir = wrapAngle(this.dir + this.dirV * dt);
      // As fast as it can go and still stop in time, slower while facing the wrong way
      const facing = Math.cos(err), through = this.goal && this.laps.length, aim = Math.min(top, this.wall(down), through ? 99 : Math.sqrt(2 * down * Math.max(gap - 0.05, 0))) * (0.10 + 0.90 * smooth(-0.1, 0.92, facing)), want = Math.min(aim, 6 * gap / Math.max(Math.abs(Math.sin(err)), 0.25)) * this.motion.ready;
      this.acc += (clamp((want - this.v) * 16, -down * 1.5, up) - this.acc) * (1 - Math.exp(-dt * 26)); this.v = Math.max(0, this.v + this.acc * dt); this.run += dt;
      if (strike) this.moving = false;
      else if (through && gap < 1.3) this.goal = this.laps.shift();
      else if (!may || gap < 0.14 && this.v < 2.5 || gap < 0.45 && this.v < 0.9 && pv < 1.5) this.arrive();
      else if (this.run > this.stam && !this.goal && !drag && gap > 2.2) { this.arrive(); this.next = oneOf(P.tired); this.mind = { t: pick(P.breather) }; }      // that is far enough for now
      if (this.goal && this.run > 12) { this.goal = null; this.laps = []; }
    }
    if (this.owed && this.phase === 'rest' && this.v < 0.5 && !this.next) { const w = this.owed; this.owed = null; this.react(w); }
    this.vx = Math.sin(this.dir) * this.v * u; this.vy = Math.cos(this.dir) * this.v * u;
    if (this.bounds) { const [x0, y0] = this.clampSpot(-1e6, -1e6), [x1, y1] = this.clampSpot(1e6, 1e6), ease = (v, at, lo, hi) => v > 0 ? Math.min(v, Math.max(hi - at, 0) * 12) : Math.max(v, Math.min(lo - at, 0) * 12); this.vx = ease(this.vx, this.x, x0, x1); this.vy = ease(this.vy, this.y, y0, y1); }      // eases up to the edge of the screen instead of hitting it
    this.x += this.vx * dt; this.y += this.vy * dt;
  }
  /** Turning at speed beside the edge of the screen, it turns away from the edge, even if that is the longer way. */
  roundWay(err) {
    const b = this.bounds, u = this.unit; if (!b || Math.abs(err) < 1.3 || this.v < 3) return err; const reach = 1 + this.v * this.v / 48, long = err - Math.sign(err) * Math.PI * 2;
    const edges = [[0, b.y + b.h + 0.1 * u - this.y], [Math.PI / 2, b.x + b.w - 0.6 * u - this.x], [Math.PI, this.y - b.y - 1.2 * u], [-Math.PI / 2, this.x - b.x - 0.6 * u]], room = e => Math.min(reach, ...edges.map(([a, d]) => { const w = wrapAngle(a - this.dir), q = Math.sign(w) === Math.sign(e) ? Math.abs(w) : Math.PI * 2 - Math.abs(w); return q < Math.abs(e) ? d / u : reach; }));
    return room(long) > room(err) + 0.5 ? long : err;
  }
  /** The fastest it can go and still not run into the edge of the screen. */
  wall(down) {
    const b = this.bounds, u = this.unit; if (!b) return 99; const s = Math.sin(this.dir), c = Math.cos(this.dir), x = s > 0 ? b.x + b.w - 0.6 * u - this.x : this.x - b.x - 0.6 * u, y = c > 0 ? b.y + b.h + 0.1 * u - this.y : this.y - b.y - 1.2 * u;
    return 0.5 + Math.sqrt(2 * down * 1.2 * Math.max(0, Math.min(x / u / Math.max(Math.abs(s), 0.02), y / u / Math.max(Math.abs(c), 0.02)) - 0.05));
  }
  arrive() { if (!this.goal && Math.random() < this.P.game.eager) this.itch = 1; this.phase = 'rest'; this.far = 0; this.moving = false; this.rested = 0; this.goal = null; this.laps = []; this.creep = false; if (['stand', 'stalk'].includes(this.state)) this.go('stand', 1.5 + Math.random() * 1.4); if (this.tx < this.x - 0.45 * this.unit) this.face = -1; else if (this.tx > this.x + 0.45 * this.unit) this.face = 1; }
  /** The view moved to another display: keep the cat where it was, so it runs in from that edge. */
  shift(dx, dy) { this.x += dx; this.y += dy; this.tx += dx; this.ty += dy; if (this.goal) { this.goal = null; this.laps = []; } for (const q of [this.last, this.tow, this.grip]) if (q) { q.x += dx; q.y += dy; } }
  pounce(wiggle = 0.75) { this.phase = 'rest'; this.moving = false; this.go('crouch', wiggle); this.hunt = true; this.held = wiggle + 0.2; }
  fly(dt) {
    const q = this.leap; q.t += dt / q.time; const t = clamp(q.t), a = 0.22, k = (t < a ? t * t / (2 * a) : t < 1 - a ? t - a / 2 : 1 - a - (1 - t) ** 2 / (2 * a)) / (1 - a);      // pushes off, flies, and is caught by its paws
    this.x = q.x0 + (q.x1 - q.x0) * k; this.y = q.y0 + (q.y1 - q.y0) * k; this.hop = 4 * k * (1 - k) * q.h * 1.0;
    if (q.t >= 1) { this.leap = null; this.hop = 0; this.v = this.vx = this.vy = 0; this.phase = 'rest'; this.far = 0; this.rested = 0; this.go('land'); this.noise('pat');
      if (q.back) { this.motion.land(0.6); this.next = q.next; return; } this.tx = this.last.x; this.ty = this.last.y; const [across, up] = this.prey(); if (this.inReach(across * this.face, up)) { this.landed = [this.last.x, this.last.y]; this.held = 0.3; this.motion.land(1.1 * this.P.thump); this.say('puff', this.P.thump > 1.2 ? 2 : 1); this.say('tap'); return; } this.next = oneOf(['look', 'tilt']); this.motion.land(1.2 * this.P.thump); this.motion.tap('left'); this.motion.tap('right'); this.say('puff'); this.held = 0.35; }
  }
  rest(dt) {
    if (this.moving || this.phase !== 'rest') return;
    if (this.landed && this.since > 0.17) { const [x, y] = this.landed, [across, up] = this.prey(); this.landed = null; if (this.inReach(across * this.face, up)) { this.game(false, 'hold'); Object.assign(this.play, { again: true, got: true, x, y, left: 0 }); } else this.next = 'look'; return; }      // all four paws down first, then it holds on
    if (this.contact > 0.2 && LEVEL[this.state]) { if (!ACTIONS[this.state].len) { this.plan = this.since + 1.4; return; } if (this.since < this.plan || this.rubbed < 0.5) return; }      // stays with you while you stroke it
    if (this.next && this.v < 0.4 && this.since > 0.45) { const n = this.next; this.next = null; return this.perform(n); }
    if (this.state === 'sit' && !this.petted && (this.shiftT -= dt) < 0) this.settle();
    if (this.since < this.plan) return; if (this.after) { const n = this.after; this.after = null; return this.perform(n); }
    if (this.hunt && this.state === 'crouch') { this.hunt = false; const [ax, ay] = this.spot(1.08), d = Math.min(Math.hypot(ax - this.x, ay - this.y) / this.unit, 6), a = Math.atan2(ay - this.y, ax - this.x); this.leap = { t: 0, time: 0.40 + d * 0.045, x0: this.x, y0: this.y, x1: this.x + Math.cos(a) * d * this.unit, y1: this.y + Math.sin(a) * d * this.unit, h: (0.55 + d * 0.10) * this.P.spring }; return this.go('leap'); }
    if (this.still < 0.7 && ['stand', 'sit'].includes(this.state) && this.typed > 1) return;      // it watches while you are busy moving, and starts nothing new
    if (this.state !== 'belly' && ['side', 'back'].includes(LEVEL[this.state]) && this.state !== 'flop') return this.go('flop', pick([3, 6]));      // lies there a while afterwards
    if (['nuzzle', 'elevator', 'weave'].includes(this.state)) return this.go('stand', 1.3); if (['lean', 'chinup', 'rise', 'reachup'].includes(this.state)) return this.go('sit', pick(this.P.idle) * 0.7);
    if (this.state === 'stand') return this.go('sit', pick(this.P.idle) * 0.7);
    if (['startle', 'land', 'dizzy', 'hiss', 'shakeoff', 'arch', 'popcorn', 'rub', 'playbow', 'stretch', 'chasetail'].includes(this.state)) return this.go('stand', 1.3);
    if (this.asleep) return; if (this.typed < 3 && this.joins.type) return this.go('sit', 2);
    // Sit for a moment between performances, so they do not run into each other
    if (this.state !== 'sit' && !LASTS[this.state] && this.still < this.doze[1]) return this.go('sit', pick(this.P.idle) * 0.8 * this.hush);
    this.pickIdle();
  }
  pose(dt, m, pv) {
    const u = this.unit, sp = Math.hypot(this.vx + (this.glide?.[0] || 0), this.vy + (this.glide?.[1] || 0)) / u, before = this.yaw, F = this.face; let to = this.yaw, rate = 11;
    const views = VIEWS[this.state];
    if (this.play || this.leap?.back) { const up = this.play ? this.prey()[1] : 0.4; to = F * clamp(1.12 + (up - 0.5) * 0.25, 0.85, 1.4); rate = this.play?.fast ? 16 : 10; }      // side-on to the pointer, so the paw can reach it
    else if (this.leap) to = Math.atan2(this.leap.x1 - this.leap.x0, (this.leap.y1 - this.leap.y0) * 1.2 + 1e-3);
    else if (this.rolling || this.motion.ball > 0.3) { to = F * 1.45; rate = 14; }
    else if (this.moving || this.v > 0.25) { const y = Math.atan2(Math.sin(this.dir), Math.cos(this.dir) * 1.15); this.yawV = wrapAngle(y - this.yaw) / dt; this.yaw = y; to = null; }
    else if (this.phase === 'notice') { const [sx, sy] = this.spot(); to = Math.atan2(sx - this.x, (sy - this.y) * 1.15); this.turnT = (this.turnT || 0) + dt; rate = 2 + 5 * smooth(0.08, 0.3, this.turnT); }      // the head is already looking before the body follows
    else if (this.motion.type.on > 0.3) { to = F * 0.52; rate = 8; }
    else if (this.contact > 0.3 && this.at === 'back' && this.state === 'stand') { to = F * 1.12; rate = 3.5; }      // turns side-on, so you can run along its back
    else if (views) { to = F * views[0]; rate = views[1]; } else if (this.state !== 'crouch' && this.state !== 'land') { to = F * (SEATED.includes(this.state) ? this.seat : 0.62); rate = 5; }
    if (this.tow) to = null; else if (this.lay != null && this.asleep) to = this.lay;      // it lies as you left it
    if (to !== null) { const e = wrapAngle(to - this.yaw); if (!this.asleep && !this.leap) this.lead = clamp(e, -1.15, 1.15) * (this.phase === 'notice' ? 1 : 0.7); this.yawV += (e * rate * rate - 2 * rate * this.yawV) * dt; this.yawV = clamp(this.yawV, -16, 16); this.yaw = wrapAngle(this.yaw + this.yawV * dt); } const turned = wrapAngle(this.yaw - before);
    // The pointer floats slightly in front of the screen, so the cat can look at it
    const low = ['loaf', 'crouch', 'flop', 'sploot', 'pant', 'stalk', 'peek', 'chinrest'].includes(this.state) ? 0.95 : 1.5, dx = m.x - this.x, dy = m.y - (this.y - low * u); let ly = wrapAngle(Math.atan2(dx, 1.2 * u) - this.yaw), lp = Math.atan2(dy, 1.9 * u + Math.abs(dx) * 0.5) * 0.9 - 0.08; if (Math.abs(ly) > 2.2) ly = 0; if (sp > 2) { ly *= 0.3; lp *= 0.4; }
    if (this.motion.paddle > 0.3) { ly = -this.yaw * 0.5; lp = clamp(this.scroll * 0.5, -0.35, 0.35); }
    if (this.motion.type.on > 0.3) { const up = smooth(0.75, 0.95, Math.sin(this.motion.time * 1.3)); ly = ly * up - this.yaw * 0.25 * (1 - up); lp = lp * up + 0.16 * (1 - up); }      // eyes on the keys, with a glance up now and then
    const steps = ['stand', 'ready', 'rub', 'snub', 'arch', 'nuzzle', 'elevator', 'weave'].includes(this.state) ? Math.min(Math.abs(this.yawV) * 0.32 - 0.25, 1.4) * this.motion.ready : 0;
    if (this.tow) this.motion.side += (clamp(1.7 * Math.sin(this.yaw), -1, 1) - this.motion.side) * (1 - Math.exp(-dt * 10)); this.motion.hop = this.hop; const p = this.motion.update(dt, { speed: this.leap ? 0 : Math.max(sp, steps), look: [ly, lp], turn: clamp(this.yawV / 7, -1, 1), turned, lead: this.lead, back: this.play?.step === 'back' || !this.moving && !this.play && !!this.glide && this.motion.back, travel: sp >= steps ? 1 : sp / steps }); this.drawYaw = this.yaw + this.motion.spin; return this.body = p;
  }
  /** How often to redraw: full speed when active, less only when the cat is almost still, to save battery. */
  get fps() {
    const px = Math.max(this.motion.stir, Math.abs(this.yawV) * 0.6, Math.abs(this.motion.spinV || 0) * 0.6) * this.unit; if (this.phase !== 'rest' || this.leap || this.tow || this.grip || this.v > 0.1 || this.glide || this.rolling || this.motion.ball > 0.01 || this.motion.taps.length || this.motion.dodge.hold > 0 || ON_BACK.includes(this.state) && this.contact || px > 80) return 999;
    if (px > 45 || this.still < 1.2 && (!this.asleep || this.contact) || this.motion.fade < 1 || this.scrolled < 1 || this.typed < 1) return 60; return px > 10 ? 40 : px > 5 ? 20 : px > 2.5 ? 12 : 8;      // slower only when the steps are too small to see
  }
}

/** Small hand-drawn symbols: hearts, Zzz, dust, stars. Positions are in screen points. */
class Sparks {
  constructor() { this.list = []; this.z = 0; }
  add(kind, x, y, u, n = 1) {
    const R = (a, b) => a + Math.random() * (b - a);
    for (let i = 0; i < n * (kind === 'puff' ? 5 : kind === 'tap' ? 4 : 1); i++) {
      const a = kind === 'tap' ? -2.6 + i * 0.7 + R(-0.2, 0.2) : 0, s = { heart: [R(-9, 9), R(-46, -34), 1.5, 0.17], zzz: [R(6, 14), -20, 2.4, 0.17], puff: [R(-46, 46), R(-22, -4), 0.55, 0.13], tap: [Math.cos(a) * 80, Math.sin(a) * 80, 0.26, 0.10], stars: [0, 0, 1.9, 0.12], note: [R(4, 16), -34, 1.2, 0.17], bang: [0, -26, 0.8, 0.24], what: [R(8, 16), -20, 1.3, 0.19], grr: [R(16, 24), -10, 1.0, 0.17], sweat: [R(18, 26), 14, 1.1, 0.13] }[kind];
      this.list.push({ kind, x: x + (kind === 'puff' ? R(-0.3, 0.3) * u : 0), y, vx: s[0] * u / 66, vy: s[1] * u / 66, life: s[2], size: s[3] * u * R(0.85, 1.2), t: 0, i, seed: Math.random() * 6 });
    }
  }
  update(dt, brain) {
    const u = brain.unit, hx = brain.x + Math.sin(brain.drawYaw || 0) * 0.55 * u, hy = brain.y - 1.75 * u; for (const e of brain.events) { const low = e.kind === 'puff'; if (e.kind === 'tap') this.add('tap', brain.last.x, brain.last.y, u, e.n > 1 ? 2 : 1); else this.add(e.kind, low ? brain.x : hx, low ? brain.y - 0.05 * u : hy, u, e.n); } brain.events.length = 0;
    if (brain.asleep && brain.since > 1.5 && (this.z -= dt) < 0) { this.add('zzz', brain.x + 0.3 * u, brain.y - 0.8 * u, u); this.z = 1.3; }
    this.head = [hx, hy]; for (const p of this.list) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 'puff' || p.kind === 'tap') { p.vx *= Math.exp(-dt * 5); p.vy *= Math.exp(-dt * 5); } } this.list = this.list.filter(p => p.t < p.life);
  }
  draw(g, ox, oy, k) {
    for (const p of this.list) {
      const q = p.t / p.life, a = Math.min(1, q * 7) * smooth(1, 0.6, q), s = p.size * k * (0.6 + 0.4 * smooth(0, 0.2, q)); let x = (p.x - ox) * k, y = (p.y - oy) * k; g.save(); g.globalAlpha = a; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#3a2528'; g.lineWidth = Math.max(1.2 * k, s * 0.12);
      if (p.kind === 'stars') { const an = p.t * 5 + p.i * 2.09; x = (this.head[0] - ox) * k + Math.cos(an) * s * 4.6; y = (this.head[1] - oy) * k + Math.sin(an) * s * 1.4 + s * 1.2; }
      g.translate(x, y); if (p.kind === 'heart') g.rotate(Math.sin(p.t * 4 + p.seed) * 0.2); g.beginPath();
      if (p.kind === 'heart') { g.moveTo(0, s * 0.8); g.bezierCurveTo(-s * 1.5, -s * 0.2, -s * 0.7, -s * 1.2, 0, -s * 0.4); g.bezierCurveTo(s * 0.7, -s * 1.2, s * 1.5, -s * 0.2, 0, s * 0.8); g.fillStyle = '#ff6f86'; g.fill(); g.stroke(); }
      else if (p.kind === 'puff') { g.arc(0, 0, s * (0.5 + q), 0, 7); g.globalAlpha = a * 0.5; g.fillStyle = '#efe9e2'; g.fill(); g.lineWidth *= 0.6; g.stroke(); }
      else if (p.kind === 'tap') { const d = Math.hypot(p.vx, p.vy) || 1; g.moveTo(p.vx / d * s * 0.6, p.vy / d * s * 0.6); g.lineTo(p.vx / d * s * 1.8, p.vy / d * s * 1.8); g.strokeStyle = '#ff9d4d'; g.lineWidth = 2.4 * k; g.stroke(); }
      else if (p.kind === 'stars') { for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.45 : s, b = i * Math.PI / 5 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(b) * r, Math.sin(b) * r); } g.closePath(); g.fillStyle = '#ffd257'; g.fill(); g.stroke(); }
      else if (p.kind === 'grr') { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.3; g.moveTo(Math.cos(a) * s * 0.35, Math.sin(a) * s * 0.35); g.quadraticCurveTo(Math.cos(a + 0.35) * s * 0.7, Math.sin(a + 0.35) * s * 0.7, Math.cos(a + 0.2) * s * 1.25, Math.sin(a + 0.2) * s * 1.25); } g.lineWidth = s * 0.42; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = s * 0.24; g.strokeStyle = '#e8503a'; g.stroke(); }
      else if (p.kind === 'sweat') { g.moveTo(0, -s * 1.3); g.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.9, s * 0.9, 0, s * 0.9); g.bezierCurveTo(-s * 0.9, s * 0.9, -s * 0.9, -s * 0.1, 0, -s * 1.3); g.fillStyle = '#8fd0ff'; g.fill(); g.stroke(); }
      else { g.font = `800 ${s * 2}px ui-rounded, -apple-system, sans-serif`; g.textAlign = 'center'; const c = { zzz: 'z', note: '♪', bang: '!', what: '?' }[p.kind]; g.lineWidth = s * 0.45; g.strokeStyle = '#fff'; g.strokeText(c, Math.sin(p.t * 3) * s * 0.4, 0); g.fillStyle = p.kind === 'bang' ? '#e8503a' : '#4a5b86'; g.fillText(c, Math.sin(p.t * 3) * s * 0.4, 0); }
      g.restore();
    }
  }
}

/** Reads a saved cat back into a renderer. */
async function wearCat(renderer, cat) {
  const im = await loadImage(cat.coat), c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, ATLAS_W, ATLAS_H).data; renderer.setCoat(d);
  renderer.look = { ...renderer.look, eye2: null, ...cat.look, line: lineFor(d) }; renderer.setShape(cat.shape);
}
/** Dark cats get a lighter outline so they stay visible on dark windows. */
function lineFor(d) { let s = 0, n = 0; for (let i = 0; i < d.length; i += 4004) { s += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; n++; } return s / n < 75 ? [0.46, 0.43, 0.50] : [0.20, 0.14, 0.14]; }
