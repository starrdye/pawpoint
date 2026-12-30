// The demo page. Runs the same cat as the Mac app: the page only gives it places to be.
'use strict';
const $ = id => document.getElementById(id), DPR = clamp(devicePixelRatio || 1, 2, 2.5), CALM = matchMedia('(prefers-reduced-motion: reduce)').matches, FINE = matchMedia('(hover: hover)').matches;
// Inside the app this page is the guide: it leads on to the photo window
if (window.PAWPOINT) { document.documentElement.classList.add('app'); for (const b of document.querySelectorAll('.start')) b.onclick = () => webkit.messageHandlers.app.postMessage({ do: 'maker' }); }
langButton($('lang')); relabel();
const rand = (a, b) => a + Math.random() * (b - a), WIDE = 5.6, TALL = 4.4, FOOT = 0.98 * Math.cos(0.36);      // the drawing round each cat, in cat units: wide enough to lie down in

// Bodies take a moment to build and most ready-made cats share one, so each is built once
{ const build = buildCat, kept = {}; buildCat = shape => kept[JSON.stringify(shape)] ??= build(shape); }

// ---------- One graphics context dresses and draws every cat on the page ----------
const closet = { canvas: document.createElement('canvas'), worn: null, has: {},
  open() { this.canvas.width = Math.ceil(WIDE * 118 * DPR); this.canvas.height = Math.ceil(TALL * 118 * DPR); this.r = new CatRenderer(this.canvas); desktopLook(this.r); this.look = this.r.look; },
  /** Puts one of the ready-made cats on, by key. A shape gives it another build. */
  wear(key, shape, tag = '') {
    const id = key + tag; if (this.worn === id) return; const r = this.r;
    if (!this.has[id]) {
      const cat = PRESETS.find(p => p.key === key), gl = r.gl, base = this.has[key]; r.body = r.hair = null; r.setShape(shape || cat.shape); let coat = base && base.tex, look = base && base.look;
      if (!base) { coat = r.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, coat); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); const d = cat.make().data; r.setCoat(d); look = { ...this.look, ...cat.look, line: lineFor(d) }; }
      this.has[id] = { body: r.body, hair: r.hair, hairCount: r.hairCount, indexType: r.indexType, mesh: r.mesh, shape: r.shape, tex: coat, look };
    }
    Object.assign(r, this.has[id]); this.worn = id;
  },
  rig(key, shape, tag) { this.wear(key, shape, tag); return this.r.mesh.rig; },
  /** Draws the cat that is on, with its feet at (x, y) of a 2D canvas. u is the size of one cat unit in points. */
  draw(g, pose, yaw, hop, x, y, u) {
    const r = this.r, w = Math.round(WIDE * u * DPR), h = Math.round(TALL * u * DPR); r.canvas = { width: w, height: h }; r.scale = 1 / TALL; r.layers = u > 80 ? 10 : 6; r.furScale = u > 80 ? 0.42 : 0.62; r.outline = u > 80 ? 0.017 : 0.020; r.centre[1] = 0.98 + 0.12 - hop / 2; r.yaw = yaw; r.draw(pose);
    const foot = h / 2 + (0.98 + 0.12) * Math.cos(r.tilt) * u * DPR; g.drawImage(this.canvas, 0, this.canvas.height - h, w, h, Math.round(x * DPR - w / 2), Math.round(y * DPR - foot - hop / 2 * Math.cos(r.tilt) * u * DPR), w, h);
  } };
function fit(c, w, h) { const W = Math.round(w * DPR), H = Math.round(h * DPR); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } }

// ---------- A cat with a mind of its own, living in a box ----------
class Resident {
  constructor(canvas, key, persona, unit) { Object.assign(this, { canvas, g: canvas.getContext('2d'), key, unit, sparks: new Sparks(), brain: new Brain(new CatMotion(closet.rig(key)), 0, 0, persona) }); this.brain.unit = unit; this.brain.yaw = 0.5; }
  dress(key, shape, tag) { this.key = key; this.shape = shape; this.tag = tag; const k = new CatMotion(closet.rig(key, shape, tag)); k.style = this.brain.motion.style; this.brain.motion = k; }
  step(dt, m, box) { const n = Math.max(1, Math.ceil(dt / 0.034)); for (let i = 0; i < n; i++) { this.pose = this.brain.update(dt / n, m, box); m.scroll = m.keys = 0; } this.sparks.update(dt, this.brain); if (this.noisy) { for (const n of this.brain.noises) sound.play(n); sound.purring(this.brain.purring); } this.brain.noises.length = 0; }
  paint(ox = 0, oy = 0) { const g = this.g, b = this.brain; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); closet.wear(this.key, this.shape, this.tag); closet.draw(g, this.pose, b.drawYaw, b.hop, b.x - ox, b.y - oy, this.unit); if (this.sparks.list.length) this.sparks.draw(g, ox, oy, DPR); }
}

// ---------- A cat on the windowsill: sits, watches, and now and then does something ----------
const HABITS = { easy: ['groom', 'yawn', 'tilt', 'biscuits'], playful: ['tilt', 'beg', 'kick', 'tilt'], hunter: ['alert', 'groom', 'look', 'crouch'], shy: ['hide', 'look', 'tilt'], grumpy: ['huff', 'loaf', 'legwash'], clingy: ['happy', 'biscuits', 'meow'], lazy: ['loaf', 'nod', 'yawn', 'chinrest'] };
class Sitter {
  constructor(host, key, act = 'sit', unit = 40) {
    this.canvas = document.createElement('canvas'); host.append(this.canvas); this.g = this.canvas.getContext('2d'); Object.assign(this, { host, key, act, fixed: act !== 'sit', unit, until: rand(3, 16), turn: rand(-0.35, 0.35), look: [0, 0], t: 0, cat: PRESETS.find(p => p.key === key) }); this.size();
    this.motion = new CatMotion(closet.rig(key)); this.motion.style = { ...STYLE, ...PERSONAS[this.cat.persona].style }; this.motion.restart(act);
  }
  size() { const w = this.host.clientWidth || 140; this.unit = clamp(w / 2.4, 30, 62); this.host.style.setProperty('--tall', Math.round(this.unit * 2.05 + 37) + 'px'); this.host.parentElement.style.setProperty('--sit', Math.round(this.unit * 2.05 + 37) + 'px'); fit(this.canvas, WIDE * this.unit, TALL * this.unit); this.canvas.style.width = WIDE * this.unit + 'px'; this.canvas.style.height = TALL * this.unit + 'px'; this.canvas.style.bottom = 37 - (TALL / 2 - 1.1 * Math.cos(0.36)) * this.unit + 'px'; }
  do(act, secs) { this.act = act; this.motion.restart(act); this.until = secs ?? (ACTIONS[act].len ? ACTIONS[act].len + 0.4 : rand(5, 9)); }
  step(dt, to) {
    const b = this.host.getBoundingClientRect(), x = to.x - b.left - b.width / 2, y = to.y - b.top - 40, k = 1 - Math.exp(-dt * 7);
    this.look[0] += (clamp(Math.atan2(x, 230) * 1.15 - this.turn, -1.25, 1.25) - this.look[0]) * k; this.look[1] += (clamp(y / 420, -0.7, 0.5) - this.look[1]) * k;
    if (!this.fixed && !CALM && (this.until -= dt) < 0) { if (this.act === 'sit') this.do(HABITS[this.cat.persona][Math.floor(Math.random() * HABITS[this.cat.persona].length)]); else this.do('sit', rand(7, 20)); }
    this.motion.set(this.act); const pose = this.motion.update(dt, { speed: 0, look: this.look }), view = VIEWS[this.act] && this.act !== 'sit' ? VIEWS[this.act][0] - 0.3 : this.turn; this.view = (this.view ?? view) + (view - (this.view ?? view)) * (1 - Math.exp(-dt * 5));
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height); closet.wear(this.key); closet.draw(g, pose, this.view + this.motion.spin, 0, WIDE * this.unit / 2, TALL * this.unit / 2 + 1.1 * Math.cos(0.36) * this.unit, this.unit);
  }
}

// ---------- The visitor ----------
const m = { x: innerWidth * 0.62, y: innerHeight * 0.5, down: false, right: false, scroll: 0, keys: 0 }, hand = { still: 9, seen: false }; let lastScroll = scrollY, scrolled = 0;
addEventListener('pointermove', e => { m.x = e.clientX; m.y = e.clientY; hand.still = 0; hand.seen = true; }, { passive: true });
addEventListener('pointerdown', e => { m.x = e.clientX; m.y = e.clientY; hand.still = 0; m.up = false; if (e.button === 2) m.right = true; else m.down = true; }, { passive: true });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { m.up = true; });      // let go at the next drawing, so that a quick tap is still seen
// A click or a drag on the sleeping cat is meant for the cat, not for what it is lying on
const onSleeper = e => !!pet && !!out && pet.brain.asleep && pet.brain.under({ x: e.clientX, y: e.clientY }), keep = e => { e.preventDefault(); e.stopPropagation(); }; let kept = false;
addEventListener('mousedown', e => { if (kept = onSleeper(e)) keep(e); }, true); addEventListener('click', e => { if (kept) keep(e); kept = false; }, true);
addEventListener('touchstart', e => { if (e.touches.length === 1 && onSleeper(e.touches[0])) e.preventDefault(); }, { passive: false });
addEventListener('scroll', () => { scrolled += scrollY - lastScroll; lastScroll = scrollY; }, { passive: true }); addEventListener('keydown', e => { if (!e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat && e.key !== 'Tab') m.keys++; });
/** The pointer as seen from inside a box on the page, and whether it is in there. */
function inside(el) { const b = el.getBoundingClientRect(); return { x: m.x - b.left, y: m.y - b.top, over: hand.seen && m.x > b.left && m.x < b.right && m.y > b.top && m.y < b.bottom, w: b.width, h: b.height, box: b }; }
const seen = new Set(), watch = new IntersectionObserver(l => l.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)), { rootMargin: '80px' });

// ---------- The cat on your pointer ----------
const sound = new CatSound(); let pet = null, sitters = [], beds = [], out = null;
const unitNow = () => innerWidth < 700 ? 42 : 56, tell = t => { if ($('cue').textContent !== spoken(t)) put($('cue'), t); };
function send(sitter, who = sitter.cat.persona) {
  const b = sitter.host.getBoundingClientRect(), at = [b.left + b.width / 2, b.bottom - 40]; if (out) comeHome(false);
  if (!pet) { pet = new Resident($('cat'), sitter.key, who, unitNow()); pet.noisy = true; Object.assign(pet.brain, { x: at[0], y: at[1] }); } else { pet.dress(sitter.key); Object.assign(pet.brain, { x: at[0], y: at[1], play: null, goal: null, phase: 'rest', vx: 0, vy: 0, v: 0, glide: null }); }
  out = sitter; out.away = true; out.canvas.style.visibility = 'hidden'; for (const s of sitters) s.host.setAttribute('aria-pressed', s === out); $('cat').style.display = ''; pet.brain.go('popcorn'); pet.brain.say('puff'); setPersona(who, true); put($('home'), 'Send it home');
  tell(() => T(FINE ? '{name} is following your pointer. Pick another to swap.' : '{name} is out. Tap anywhere and it comes over.', { name: T(sitter.cat.name) }));
}
function comeHome(say = true) { if (!out) return; out.away = false; out.canvas.style.visibility = ''; out.host.setAttribute('aria-pressed', false); out.do('sit', rand(4, 9)); last = out; out = null; $('cat').style.display = 'none'; sound.purring(0); put($('home'), 'Call it back'); if (say) tell('Everyone is home. Pick a cat and it follows you.'); }
let last = null; $('home').onclick = () => out ? comeHome() : sitters.length && (last ? send(last) : send(sitters[1], 'easy'));
$('sound').onclick = e => { const on = !sound.on; sound.on = sound.purrs = on; e.target.setAttribute('aria-pressed', on); put(e.target, on ? 'Sound on' : 'Sound off'); if (on) sound.play('meow'); else sound.purring(0); };

// ---------- Things to try ----------
const TRICKS = [
  ['follow', 'Move away', 'It thinks for a moment, then runs after you.', b => b.phase !== 'rest' && b.v > 1.5 && (hopped += 1) > 30],
  ['click', 'Click', 'Anywhere near it. It might tap the spot, meow or swat.', b => b.sinceClick < 1.5 && (b.motion.taps.length || b.play && ['strike', 'hold'].includes(b.play.step) || ['meow', 'swat', 'kick', 'popcorn', 'rub', 'happy', 'huff', 'hiss', 'playbow', 'hide', 'yawn'].includes(b.state))],
  ['play', 'Tease it', 'Wiggle the pointer slowly, just in front of its paws. Then wait.', b => b.play && ['strike', 'hold'].includes(b.play.step)],
  ['head', 'Stroke its head', 'Small movements between the ears. Try under the chin too.', b => b.contact > 0.7 && (b.at === 'head' || b.at === 'chin') && b.petted > 1],
  ['belly', 'Rub its belly', 'It may roll over. It may also be a trap.', b => b.contact && b.at === 'belly' && (ON_BACK.includes(b.state) || b.belly === 'trap') || b.belly && b.state === 'kick'],
  ['scroll', 'Scroll', 'Slowly for paws. Fast, and it may turn into a ball.', b => b.motion.paddle > 0.7 || b.rolling || b.P.page === 'bat' && b.scrolled < 0.3 && b.motion.taps.length],
  ['type', 'Type', 'It has its own keyboard.', b => b.motion.type.on > 0.6],
  ['drag', 'Press and drag', 'Awake, it holds on. Asleep, it lets you drag it about.', b => b.motion.hold > 0.7 || !!b.tow],
  ['wait', 'Do nothing', 'Leave the pointer still for a bit. It finds something to do, or falls asleep.', b => hand.still > 6 && (b.asleep || b.phase === 'rest' && !['stand', 'sit', 'ready', 'alert'].includes(b.state))],
]; let hopped = 0; const did = new Set();
for (const [id, name, text] of TRICKS) { const li = document.createElement('li'); li.className = 'trick'; li.id = 'trick-' + id; li.innerHTML = `<h3></h3><p></p><svg class="stamp" viewBox="0 0 52 52" aria-hidden="true"><path d="M26 25c7 0 10 4 13 8 3 3 6 5 5 10-1 5-7 6-11 5-3-1-5-1-7-1s-4 0-7 1c-4 1-10 0-11-5-1-5 2-7 5-10 3-4 6-8 13-8z"/><ellipse cx="9" cy="24" rx="4.6" ry="6.6" transform="rotate(-18 9 24)"/><ellipse cx="19.500" cy="13" rx="5" ry="7.200"/><ellipse cx="32.500" cy="13" rx="5" ry="7.200"/><ellipse cx="43" cy="24" rx="4.600" ry="6.600" transform="rotate(18 43 24)"/></svg>`; put(li.children[0], name); put(li.children[1], text); if (id === 'type') { const i = document.createElement('input'); tag(i, 'placeholder', 'Write it a note'); tag(i, 'aria-label', 'Write the cat a note'); i.maxLength = 80; i.autocomplete = 'off'; li.append(i); } $('tricks').append(li); }
function notice(b) {
  for (const [id, , , test] of TRICKS) if (!did.has(id) && test(b)) {
    did.add(id); $('trick-' + id).classList.add('done'); tag($('trick-' + id), 'aria-label', () => T('{name}, done', { name: T(TRICKS.find(t => t[0] === id)[1]) })); const n = did.size, left = TRICKS.length - n;
    put($('score'), !left ? 'All nine. It likes you, as far as anyone can tell.' : () => T(n < 4 ? '{n} of 9. It has noticed you.' : '{n} of 9. {left} to go.', { n, left })); if (!left) b.zoom();
  }
}

// ---------- The big paw ----------
let model = null, part = 'head', worked = 0, told = '', drawn = 0; const FEELS = { nuzzle: 'It pushes its head up into your hand.', lean: 'It leans its whole weight on you.', rise: 'Front paws off the floor, to get closer.', reachup: 'Up on its back legs to meet your hand.', oneleg: 'One leg in the air. It has forgotten about it.', happy: 'Eyes shut. This is the spot.', rub: 'Now it is rubbing you.', biscuits: 'It makes biscuits.', chinrest: 'Chin down. It may stay here a while.', flop: 'It flops over on its side.', airknead: 'Kneading the air.', sit: 'It lets you.', stand: 'It lets you.', loaf: 'Paws tucked in, listening.', pawup: 'One paw up: don’t stop.', bashful: 'Too much. It hides its face.', chinup: 'Chin up, a little further, thank you.', sploot: 'Flat out, back legs behind it.', longbelly: 'The long stretch.', elevator: 'Stroke its back and the other end goes up.', weave: 'Once round your hand.', bellyrub: 'Belly up. You have been trusted.', hug: 'It has your hand now.', kick: 'It was a trap.', snub: 'It turns away, but stays.' };
const spotOn = (b, j, p) => { const B = b.body.bones, s = Math.sin(b.drawYaw), c = Math.cos(b.drawYaw), v = [0, 4, 8].map(e => B[j * 12 + e] * p[0] + B[j * 12 + e + 1] * p[1] + B[j * 12 + e + 2] * p[2] + B[j * 12 + e + 3]); return [b.x + (v[0] * c + v[2] * s) * b.unit, b.y - (v[1] * 0.936 - (v[2] * c - v[0] * s) * 0.352) * b.unit]; };
const WHERE = { head: b => spotOn(b, BONE.head, [0.1, HEAD[1] + 0.28, HEAD[2]]), chin: b => spotOn(b, BONE.head, [0, HEAD[1] - 0.42, HEAD[2] + 0.26]), back: b => spotOn(b, 1, [0, 1.12, -0.15]), belly: b => spotOn(b, 1, [0, 0.6, -0.02]) };
function stroke(p) { part = p; for (const b of document.querySelectorAll('.toe')) b.setAttribute('aria-pressed', b.dataset.part === p); if (model) { model.brain.recent = []; model.brain.moodT = Math.min(model.brain.moodT, 0.5); model.brain.belly = null; } }
let onToe = false; document.querySelectorAll('.toe').forEach(b => { b.onclick = () => stroke(b.dataset.part); b.onpointerenter = () => onToe = true; b.onpointerleave = () => onToe = false; });
function petting(dt) {
  const c = $('pet'), v = inside(c); if (!model) { model = new Resident(c, 'grey', 'easy', 60); const T = model.brain.P.touch; model.brain.P = { ...model.brain.P, touch: { ...T, greet: { stay: 1 }, belly: { show: 1 }, linger: [2.6, 4.6] }, pet: { ...model.brain.P.pet, limit: 999 } }; model.brain.trust = 1; model.at = [v.w * 0.7, v.h * 0.45]; model.brain.x = v.w * 0.46; model.brain.y = v.h * 0.85; stroke(part); }
  fit(c, v.w, v.h); const u = model.unit = model.brain.unit = Math.min(v.h / 4.59, v.w / 5.4), b = model.brain; b.itch = 0; b.bored = 9; b.next = null; worked += dt; v.over = v.over && !onToe && Math.hypot(v.x - b.x, v.y - b.y + 0.8 * u) < 2.4 * u;      // your own hand, once it is near the cat
  let to; if (v.over) to = [v.x, v.y]; else if (b.body) { const q = WHERE[part](b), w = worked * 5.2; to = [q[0] + Math.sin(w) * 0.19 * u, q[1] + Math.abs(Math.sin(w)) * 0.05 * u]; } else to = model.at;
  { const d = Math.hypot(to[0] - model.at[0], to[1] - model.at[1]) || 1, n = v.over ? d : Math.min(d, 6.5 * u * dt); model.at = [model.at[0] + (to[0] - model.at[0]) / d * n, model.at[1] + (to[1] - model.at[1]) / d * n]; }
  b.mode = 'stay'; model.step(dt, { x: model.at[0], y: model.at[1], down: false, right: false, scroll: 0, keys: 0 }, { x: 0, y: 0, w: v.w, h: v.h });
  { const k = 1 - Math.exp(-dt * 1.6), down = ['side', 'back'].includes(LEVEL[b.state]); b.x += (v.w * (down ? 0.44 : 0.5) - b.x) * k; b.y += (v.h * (down ? 0.78 : 0.85) - b.y) * k; } model.paint();
  if (!v.over) arrow(model.g, model.at[0], model.at[1]); const s = b.contact > 0.3 && b.since > 0.5 && FEELS[b.state]; if (s && s !== told) { told = s; put($('feel'), s); } else if (!told && !$('feel').says) put($('feel'), 'Reaching over…');
}
function arrow(g, x, y) { g.setTransform(DPR, 0, 0, DPR, x * DPR, y * DPR); g.beginPath(); [[0, 0], [0, 21], [5, 16.400], [8.700, 24.200], [12, 22.600], [8.500, 15], [15.200, 14.700]].forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.fillStyle = '#2e2138'; g.strokeStyle = '#fff'; g.lineWidth = 2; g.lineJoin = 'round'; g.fill(); g.stroke(); }

// ---------- Personalities ----------
let actor = null, who = 'easy', queue = [], pause = 0; const WHO = {
  easy: ['silver', ['biscuits', 'groom', 'tilt', 'stretch'], 'Taps the spot, usually', 'Rolls over for more, most of the time', 'Washes, stretches, sits and thinks'],
  lazy: ['grey', ['sprawl', 'yawn', 'sploot', 'nod'], 'Ignores you, or yawns', 'Stretches out and lets you carry on', 'Is asleep in half a minute'],
  shy: ['white', ['hide', 'peek', 'look', 'bashful'], 'Runs, hides or peeks', 'Only once it trusts you', 'Keeps an eye on you'],
  playful: ['tuxedo', ['popcorn', 'playbow', 'kick', 'chasetail'], 'Swats, taps, hops or kicks', 'It’s a trap', 'Laps of the screen'],
  clingy: ['siamese', ['rub', 'biscuits', 'beg', 'meow'], 'Rubs against you, with hearts', 'Yes. Always yes', 'Complains about it'],
  grumpy: ['calico', ['huff', 'snub', 'legwash', 'hiss'], 'Sulks, hisses or swats', 'Don’t', 'Turns its back, content at last'],
  hunter: ['black', ['crouch', 'alert', 'arch', 'stalk'], 'Swats it, or pounces', 'Grabs your hand and kicks', 'Watches for the next thing that moves'] };
for (const k of ['easy', 'playful', 'hunter', 'clingy', 'shy', 'lazy', 'grumpy']) { const b = document.createElement('button'); b.type = 'button'; put(b, PERSONAS[k].name); b.dataset.who = k; b.onclick = () => setPersona(k); $('names').append(b); }
function setPersona(k, quiet) {
  who = k; const [key, acts, click, belly, idle] = WHO[k]; for (const b of $('names').children) b.setAttribute('aria-pressed', b.dataset.who === k); put($('about'), PERSONAS[k].about); put($('onclick'), click); put($('onbelly'), belly); put($('onidle'), idle);
  if (pet) pet.brain.setPersona(k); queue = [...acts]; pause = 0.25; if (actor) { actor.dress(key); actor.brain.setPersona(k); Object.assign(actor.brain, { play: null, phase: 'rest', goal: null }); actor.brain.go('stand', 0.4); actor.brain.say('puff'); }
  if (!quiet && out) tell(() => T('Your cat is {name} now.', { name: T(PERSONAS[k].name).toLowerCase() }));
}
function acting(dt) {
  const c = $('live'), v = inside(c); if (!actor) { actor = new Resident(c, WHO[who][0], who, 90); actor.brain.x = v.w * 0.42; actor.brain.y = v.h * 0.78; actor.rest = [v.w * 0.8, v.h * 0.5]; }
  fit(c, v.w, v.h); const b = actor.brain, u = actor.unit = b.unit = Math.min(94, v.w / 6); b.mode = v.over ? 'follow' : 'stay'; const p = v.over ? { x: v.x, y: v.y, down: m.down, right: m.right } : { x: v.w * (0.5 + 0.28 * Math.sin(worked * 0.23)), y: v.h * 0.45, down: false, right: false }; worked += dt; if (!v.over) { b.itch = 0; b.bored = 2; }
  if (!v.over && b.phase === 'rest' && !b.play && (['stand', 'sit', 'alert', 'ready'].includes(b.state) || !ACTIONS[b.state].len && b.since > 4.5) && (pause -= dt) < 0) { const n = queue.shift(); queue.push(n); b.perform(n); b.plan = ACTIONS[n].len ? b.plan : 5; pause = rand(1.6, 3); }
  actor.step(dt, { ...p, scroll: 0, keys: 0 }, { x: v.w * 0.06, y: v.h * 0.1, w: v.w * 0.88, h: v.h * 0.82 }); if (!v.over) { const k = 1 - Math.exp(-dt * 0.9); b.x += (v.w * 0.5 - b.x) * k; b.y += (v.h * 0.78 - b.y) * k; } actor.paint();
}

// ---------- Its build (real CC0 Fat Cat generated coat + Vision-read build!) ----------
const SAMPLE_CAT = {
  key: 'fatcat-cc0',
  shape: { ...DEFAULT_SHAPE, chub: 1.8, ears: 1.01, tailWidth: 0.86 },
  look: { fur: 0.055, eye: [0.921, 0.783, 0.520], eye2: null, nose: [0.870, 0.726, 0.730], earIn: [0.946, 0.750, 0.649], whisker: [1, 1, 1], line: [0.20, 0.14, 0.14] },
  coat: null, ready: false,
};
(function loadSampleCoat() {
  const im = new Image();
  im.onload = () => {
    const c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H;
    const cx = c.getContext('2d'); cx.drawImage(im, 0, 0, ATLAS_W, ATLAS_H);
    SAMPLE_CAT.coat = cx.getImageData(0, 0, ATLAS_W, ATLAS_H).data; SAMPLE_CAT.ready = true; shown = -1;
  };
  im.src = 'sample-coat.png';
})();
function wearSample(shape, tag) {
  if (!SAMPLE_CAT.ready) { closet.wear('grey', shape, tag); return; }
  const id = 'sample-' + tag, r = closet.r; if (closet.worn === id) return;
  if (!closet.has[id]) {
    const gl = r.gl, base = closet.has['sample-base']; r.body = r.hair = null; r.setShape(shape);
    let coat = base && base.tex, look = base && base.look;
    if (!base) {
      coat = r.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, coat);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      r.setCoat(SAMPLE_CAT.coat); look = { ...closet.look, ...SAMPLE_CAT.look };
      closet.has['sample-base'] = { tex: coat, look };
    }
    closet.has[id] = { body: r.body, hair: r.hair, hairCount: r.hairCount, indexType: r.indexType, mesh: r.mesh, shape: r.shape, tex: coat, look };
  }
  Object.assign(r, closet.has[id]); closet.worn = id;
}
const BUILDS = [['Slim', { chub: 0.8, tailWidth: 0.82 }], ['Lean', { chub: 0.92, tailWidth: 0.84 }], ['Average', { chub: 1.05, tailWidth: 0.86 }], ['Round', { chub: 1.32, face: 1.02, tailWidth: 0.88 }], ['Chonky', { chub: 1.8, ears: 1.01, tailWidth: 0.86 }]]; let shown = -1, turner = null;
function showing(dt) {
  const c = $('made'), i = +$('chonk').value, b = c.getBoundingClientRect(), u = Math.min(98, b.width / 3.7); fit(c, b.width, b.height); turner ??= { g: c.getContext('2d'), yaw: 0.4 };
  const sh = { ...DEFAULT_SHAPE, ...BUILDS[i][1] };
  if (i !== shown) { shown = i; put($('buildName'), () => T(BUILDS[i][0]).toLowerCase()); tag($('chonk'), 'aria-valuetext', BUILDS[i][0]); const old = turner.motion; wearSample(sh, i); turner.motion = new CatMotion(closet.r.mesh.rig); if (old) turner.motion.land(0.9); turner.motion.restart('stand'); }
  turner.t = (turner.t || 0) + dt * (CALM ? 0 : 0.5); turner.yaw = 0.35 + 1.75 * Math.sin(turner.t); turner.motion.set('stand'); const pose = turner.motion.update(dt, { speed: 0, look: [0, 0.05] }), g = turner.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); wearSample(sh, i); closet.draw(g, pose, turner.yaw, 0, b.width / 2, b.height * 0.86, u);
}

// ---------- The bird ----------
const bird = { at: 0, t: 0, wait: 5, x: 0, y: 0, on: false };
function flyBird(dt) { const e = $('bird'), s = e.parentElement; if (!bird.on) { if ((bird.wait -= dt) < 0) { bird.on = true; bird.t = 0; bird.h = rand(0.14, 0.34); e.style.visibility = 'visible'; } return; } bird.t += dt / 8; const w = s.clientWidth, x = -60 + bird.t * (w + 120), y = s.clientHeight * bird.h + Math.sin(bird.t * 21) * 12; e.style.transform = `translate(${x}px,${y}px)`; const b = s.getBoundingClientRect(); bird.x = b.left + x; bird.y = b.top + y; if (bird.t > 1) { bird.on = false; bird.wait = rand(12, 24); e.style.visibility = 'hidden'; } }

// ---------- Every screen refresh ----------
let before = 0, odd = 0, cursor = '', dozing = false;
function frame(t) { requestAnimationFrame(frame); tick(t); }
function tick(t) {
  const dt = Math.min((t - before) / 1000, 0.1); before = t; if (!(dt > 0)) return; hand.still += dt; odd++;
  if (pet && out && !document.hidden) {
    const b = pet.brain, u = pet.unit = b.unit = unitNow(), W = 7 * u, H = 6.6 * u, c = $('cat'); m.scroll = scrolled; scrolled = 0; pet.step(dt, m, { x: 0, y: 0, w: innerWidth, h: innerHeight }); fit(c, W, H);
    const ox = Math.round(b.x - W / 2), oy = Math.round(b.y - H * 0.72); c.style.width = W + 'px'; c.style.height = H + 'px'; c.style.transform = `translate3d(${ox}px,${oy}px,0)`; pet.paint(ox, oy); notice(b);
    const over = b.tow ? 'grabbing' : b.asleep && onSleeper({ clientX: m.x, clientY: m.y }) ? 'grab' : ''; if (over !== cursor) document.documentElement.style.cursor = cursor = over;
    if (!b.asleep) dozing = false; else if (!dozing && b.since > 1) { dozing = true; tell(FINE ? 'It is asleep, and will be for a few minutes. Click it to wake it, or press and drag it.' : 'It is asleep, and will be for a few minutes. Tap it to wake it, or drag it.'); }
  } else { scrolled = 0; m.keys = 0; }
  if (seen.has($('sill'))) { flyBird(CALM ? 0 : dt); const to = bird.on && (hand.still > 2 || !hand.seen) ? bird : m; sitters.forEach((s, i) => { s.t += dt; if (!s.away && (odd + i) % 3 === 0) { s.step(s.t, to); s.t = 0; } }); }
  if (seen.has($('beds'))) beds.forEach((s, i) => { s.t += dt; if ((odd + i) % 3 === 0) { s.step(s.t, m); s.t = 0; } });
  if (ready) { if (seen.has($('pet'))) petting(dt); if (seen.has($('live'))) acting(dt); if (seen.has($('made'))) showing(dt); }
  if (m.up) m.down = m.right = m.up = false;
}
let ready = false; const breath = () => new Promise(r => setTimeout(r, 30));
(async () => {
  try { closet.open(); } catch { tell('These cats need WebGL 2, which this browser has switched off.'); return; }
  for (const e of [$('sill'), $('beds'), $('pet'), $('live'), $('made')]) watch.observe(e); setPersona('easy', true); requestAnimationFrame(frame);
  for (const k of ['silver', 'grey', 'black', 'white', 'tuxedo', 'calico', 'siamese', 'ginger']) {
    const p = PRESETS.find(q => q.key === k), b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.className = 'sitter'; b.setAttribute('aria-pressed', false); put(s, p.name); $('sill').append(b); const cat = new Sitter(b, k); b.append(s);
    b.onclick = () => cat.away ? comeHome() : send(cat); if (FINE) b.onmouseenter = () => { if (!cat.away && cat.act === 'sit') cat.do('tilt'); }; sitters.push(cat); await breath();
  }
  if (CALM) { tell('Pick a cat and it follows your pointer.'); put($('home'), 'Call one over'); } else { await new Promise(r => setTimeout(r, 500)); if (!out) send(sitters[1], 'easy'); /* the British grey is first out; its own lazy nature would rather nap than follow */ }
  for (const [k, act] of [['grey', 'sprawl'], ['silver', 'sit'], ['ginger', 'sleep']]) { const d = document.createElement('div'); d.className = 'sitter'; $('beds').append(d); beds.push(new Sitter(d, k, act)); beds.at(-1).fixed = true; await breath(); }
  ready = true; for (const [i, b] of BUILDS.entries()) { closet.rig('grey', { ...DEFAULT_SHAPE, ...b[1] }, i); await breath(); }
})();
addEventListener('resize', () => { for (const s of [...sitters, ...beds]) s.size(); });
