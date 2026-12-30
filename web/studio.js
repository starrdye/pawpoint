'use strict';
const $ = id => document.getElementById(id), app = m => webkit.messageHandlers.app.postMessage(m);
const view = $('view'), r = new CatRenderer(view); r.setShape({}); r.dense = 1.5; r.layers = 22; r.clean = 0.8; r.outline = 0.011; r.furScale = 0.8; let motion = new CatMotion(r.mesh.rig);
let photos = [], coat = null, shape = { ...DEFAULT_SHAPE }, id = null, move = 'live', speed = 0, spin = 0.45, mouse = [0, 0], painting = false, picking = false, history = [], seed = 3, pose = null, dirty = false;
const hex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join(''), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const say = (t = '') => { put($('status'), t); };
langButton($('lang')); relabel();

// ---------- Photos ----------
const base64 = f => new Promise((ok, no) => { const q = new FileReader(); q.onload = () => ok(q.result.split(',')[1]); q.onerror = () => no(new Error('That file could not be read.')); q.readAsDataURL(f); });
async function addPhotos(files) {
  const list = [...files].slice(0, 3 - photos.length); if (!list.length) return say(photos.length >= 3 ? 'Three photos is the most I can use. Remove one first.' : '');
  $('working').hidden = false; $('empty').hidden = true; say();
  if (preset) { preset = null; shape = { ...DEFAULT_SHAPE }; r.look.fur = 0.055; tag($('name'), 'placeholder', 'Mimi'); mine.clear(); reshape(); }   // photos start from a neutral body
  for (const f of list) {
    try {
      const a = await app({ do: 'analyse', photo: await base64(f) });
      let p = await CatPhoto.from(a);
      if (!p.faceOK && !photos.some(q => q.faceOK)) { $('working').hidden = true; if (await markFace(a)) p = await CatPhoto.from(a); $('working').hidden = false; }
      if (p.faceOK || Object.keys(p.joints).length > 4) photos.push(p); else say('I could not find a cat in one photo, so I left it out.');
    } catch (e) { say(e.message || String(e)); }
  }
  $('working').hidden = true; showPhotos(); measure(); generate();
}
function showPhotos(used) {
  $('photos').replaceChildren(...photos.map((p, i) => {
    const d = document.createElement('div'), im = new Image(), t = document.createElement('div'), x = document.createElement('button'); d.className = 'photo'; im.src = p.src; tag(im, 'alt', () => T('Photo {n}', { n: i + 1 }));
    const face = used?.face === i, side = used?.side === i; put(t, !used ? '' : face && side ? () => T('{a} and {b}', { a: T('Face'), b: T('Body') }) : face ? 'Face' : side ? 'Body' : 'Not needed'); put(x, 'Remove'); x.onclick = () => { photos.splice(i, 1); showPhotos(); measure(); generate(); }; d.append(im, t, x); return d;
  }));
}
/** When the face is not found automatically, the owner clicks the eyes and nose. */
function markFace(a) {
  return new Promise(async done => {
    const im = await loadImage(a.image), c = $('markview'), k = Math.min(600 / im.width, 460 / im.height), g = c.getContext('2d'), names = [['right_eye', 'Click the eye on the left of the photo.'], ['left_eye', 'Now click the eye on the right.'], ['nose', 'Now click the nose.']]; let i = 0, ok = false;
    c.width = im.width * k; c.height = im.height * k; g.drawImage(im, 0, 0, c.width, c.height); put($('ask'), () => T('I could not find the face in this photo.') + (LANG === 'zh' ? '' : ' ') + T(names[0][1]));
    c.onclick = e => { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) * c.width / b.width, y = (e.clientY - b.top) * c.height / b.height; a.joints['animal_joint_' + names[i][0]] = [x / k, y / k, 1]; g.fillStyle = '#1f7a68'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); if (++i === 3) { ok = true; $('mark').close(); } else put($('ask'), names[i][1]); };
    $('mark').onclose = () => done(ok); $('mark').showModal();
  });
}
/** Gives the cat the build seen in its photos. Anything the owner has set by hand stays as it is. */
let built = null; const mine = new Set();
function measure() {
  built = photos.length ? readBuild(photos) : null; if (!built) { put($('build'), ''); return; }
  for (const k in built.shape) if (!mine.has(k)) shape[k] = built.shape[k]; if (!mine.has('fur')) r.look.fur = built.fur; reshape(); temperament();
  const { seen, read } = built;
  put($('build'), () => { const words = describeBuild(read, seen); return seen.body ? [T('From photo {n}: {words}.', { n: seen.photo + 1, words }), !seen.legs && T('Leg length could not be read, as it shows only when a cat stands with its feet in view.'), T('Is your cat rounder or slimmer than this? Drag “Slim to bulky”.')].filter(Boolean).join(LANG === 'zh' ? '' : ' ') : T('No photo shows the whole body, so this is a guess from the head: {words}. A side photo would settle it.', { words }); });
}
function generate() {
  $('notes').replaceChildren(); if (!photos.length) { if (!coat) $('empty').hidden = false; return; }
  try {
    const q = makeCoat(photos, r.mesh.rig, { seed, pattern: $('pattern').value || undefined, side: $('pattern').value ? 'guess' : undefined, shape }); coat = q.coat; history = []; r.look = { ...r.look, eye2: null, ...q.look }; show(); showPhotos(q.used);
    $('notes').replaceChildren(...q.notes.map(n => { const l = document.createElement('li'); return put(l, n); }));
  } catch (e) { say(e.message); }
}
function show() {
  r.setCoat(coat.data); r.look.line = lineFor(coat.data); $('empty').hidden = true; $('controls').disabled = false; $('save').disabled = false; $('undo').disabled = !history.length;
  if (photos.length) preset = null; for (const b of $('presets').children) b.setAttribute('aria-pressed', b.dataset.key === preset);
  $('pattern').disabled = $('shuffle').disabled = !photos.length;        // guesses only make sense with photos
  $('eye').value = hex(r.look.eye); $('eye2').value = hex(r.look.eye2 || r.look.eye); $('nose').value = hex(r.look.nose); for (const [k] of SLIDERS) $('s_' + k).value = valueOf(k); temperament();
}
$('drop').onclick = () => $('file').click(); $('file').onchange = e => { addPhotos(e.target.files); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); }); addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); addPhotos(e.dataTransfer.files); });

// ---------- Ready-made cats ----------
let preset = null;
function usePreset(q) {
  photos = []; built = null; mine.clear(); put($('build'), ''); size = 210; auto(true); showPhotos(); $('notes').replaceChildren(); id = null; preset = q.key; shape = { ...q.shape }; r.look = { ...r.look, ...q.look }; coat = q.make(); history = [];
  $('name').value = ''; tag($('name'), 'placeholder', q.name); reshape(); show(); setPersona(q.persona); say(); listCats();
}
function showPresets() {
  // Small portraits, drawn by the real renderer
  view.width = view.height = 168; const { look, layers, dense, outline, clean } = r; r.layers = 9; r.dense = 0.8; r.clean = 1; r.outline = 0.018; r.yaw = 0.45; r.scale = 0.36;
  for (const q of PRESETS) {
    r.setShape(q.shape); const made = q.make().data; r.look = { ...look, ...q.look, line: lineFor(made) }; r.setCoat(made); const m = new CatMotion(r.mesh.rig); m.nextBlink = m.life.wait = 99; m.set('sit'); let p; for (let i = 0; i < 90; i++) p = m.update(1 / 60); r.draw(p);
    const c = document.createElement('canvas'), im = new Image(), b = document.createElement('button'); c.width = c.height = 168; c.getContext('2d').drawImage(view, 0, 0); im.src = c.toDataURL(); im.alt = ''; b.append(im, put(document.createElement('span'), q.name)); b.dataset.key = q.key; b.onclick = () => usePreset(q); $('presets').append(b);
  }
  Object.assign(r, { look, layers, dense, outline, clean }); r.setShape(shape);
}

// ---------- Adjusting ----------
const SLIDERS = [['size', 'Size', 180, 290], ['fur', 'Fluff', 0.02, 0.15], ...[['chub', 'Slim to bulky'], ['legs', 'Leg length'], ['limbs', 'Leg thickness'], ['head', 'Head size'], ['face', 'Face width'], ['ears', 'Ear size'], ['tail', 'Tail length'], ['tailWidth', 'Tail fluff']].map(([k, l]) => { const [, a, b] = LIMITS.find(q => q[0] === k); return [k, l, a, b]; })];
let rebuild = 0, size = 210, energy = null; const valueOf = k => k === 'fur' ? r.look.fur : k === 'size' ? size : shape[k];
for (const [k, label, a, b] of SLIDERS) {
  const l = document.createElement('label'), i = document.createElement('input'); l.append(put(document.createElement('span'), label)); Object.assign(i, { type: 'range', min: a, max: b, step: k === 'size' ? 5 : 0.01, id: 's_' + k }); i.value = valueOf(k); l.append(i); $('sliders').append(l);
  i.oninput = () => { mine.add(k); if (k === 'fur') r.look.fur = +i.value; else if (k === 'size') { size = +i.value; temperament(); } else { shape[k] = +i.value; clearTimeout(rebuild); rebuild = setTimeout(reshape, 120); temperament(); } };
}
function reshape() { r.setShape(shape); const m = new CatMotion(r.mesh.rig); m.now = motion.now; m.pose = motion.pose; m.tailWidth = () => shape.tailWidth; m.style = motion.style; m.gear = motion.gear; motion = m; }
$('eye').oninput = e => { const same = !r.look.eye2; r.look.eye = rgb(e.target.value); if (same) $('eye2').value = e.target.value; }; $('eye2').oninput = e => { r.look.eye2 = rgb(e.target.value); }; $('nose').oninput = e => { r.look.nose = rgb(e.target.value); };
$('pattern').onchange = generate; $('shuffle').onclick = () => { seed = Math.floor(Math.random() * 1e4); if (!$('pattern').value) $('pattern').value = 'patches'; generate(); };
const tool = (p, c) => { painting = p; picking = c; $('paint').setAttribute('aria-pressed', p); $('pickc').setAttribute('aria-pressed', c); view.style.cursor = p || c ? 'crosshair' : 'grab'; put($('hint'), p ? 'Paint on your cat. Hold Option and drag to turn it' : c ? 'Click a colour on your cat' : 'Drag to turn your cat'); };
$('paint').onclick = () => tool(!painting, false); $('pickc').onclick = () => tool(false, !picking); $('undo').onclick = () => { coat = history.pop() || coat; r.setCoat(coat.data); $('undo').disabled = !history.length; };

let drag = null;
const at = e => { const b = view.getBoundingClientRect(), k = view.width / b.width; return [Math.round((e.clientX - b.left) * k), Math.round((e.clientY - b.top) * k)]; };
function brush(e) { const h = pose && r.pick(pose, ...at(e)); if (h) { coat.dab(h.p, h.n, +$('brush').value, rgb($('ink').value).map(v => v * 255), $('mirror').checked); dirty = true; } }
view.onpointerdown = e => {
  view.setPointerCapture(e.pointerId);
  if (coat && picking) { const h = pose && r.pick(pose, ...at(e)); if (h) { const head = h.p[1] > 1.12 && h.p[2] > 0.36; $('ink').value = hex(coat.get(head ? 'face' : h.p[0] > 0 ? 'left' : 'right', h.p).map(v => v / 255)); } return tool(true, false); }
  if (coat && painting && !e.altKey) { history.push(coat.clone()); if (history.length > 15) history.shift(); $('undo').disabled = false; drag = 'paint'; return brush(e); }
  drag = [e.clientX, spin];
};
view.onpointermove = e => { const b = view.getBoundingClientRect(); mouse = [(e.clientX - b.left) / b.width - 0.5, (e.clientY - b.top) / b.height - 0.45]; if (drag === 'paint') brush(e); else if (drag) spin = drag[1] + (e.clientX - drag[0]) * 0.011; };
view.onpointerup = view.onpointercancel = () => { drag = null; };

// ---------- Movements ----------
const BASICS = [['live', 'Sit'], ['walk', 'Walk'], ['run', 'Run'], ['catch', 'Catch'], ['paddle', 'Scroll'], ['ball', 'Fast scroll'], ['hold', 'Drag'], ['key', 'Type'], ['happy', 'Purr'], ['sleep', 'Sleep']];
const LABELS = { look: 'Look round', groom: 'Wash face', tilt: 'Tilt head', alert: 'Listen', scratch: 'Scratch', yawn: 'Yawn', stretch: 'Stretch', sidewash: 'Wash side', legwash: 'Wash leg', meow: 'Meow', sneeze: 'Sneeze', belly: 'Belly up', flop: 'Flop over', shakeoff: 'Shake', beg: 'Beg', chasetail: 'Chase tail', biscuits: 'Knead', loaf: 'Loaf', sploot: 'Sploot', nod: 'Nod off', peek: 'Peek', hide: 'Duck down', playbow: 'Play bow', popcorn: 'Hop', kick: 'Bunny kick', swat: 'Swat', arch: 'Arch back', rub: 'Rub', huff: 'Sulk', snub: 'Turn away', hiss: 'Hiss', pant: 'Pant', crouch: 'Wiggle', stalk: 'Stalk', sprawl: 'Sprawl' };
function choose(k) { move = k; beat = 0; if (ACTIONS[k]) motion.restart(k); for (const o of document.querySelectorAll('#moves button')) o.setAttribute('aria-pressed', o.dataset.move === k); }
const moveButton = ([k, label]) => { const b = document.createElement('button'); put(b, label); b.dataset.move = k; b.setAttribute('aria-pressed', k === move); b.onclick = () => choose(k); return b; };
$('basics').append(...BASICS.map(moveButton));

// ---------- Personality ----------
let persona = 'easy';
/** Works out how lively this build is, and shows it. The owner knows better, so the slider wins once it is moved. */
function temperament() {
  const h = heft(shape, size), e = energy ?? natural(shape, size), P = temper(PERSONAS[persona], h, e); $('energy').value = e; $('auto').checked = energy === null; motion.style = { ...STYLE, ...P.style }; motion.gear = P.speed;
  const body = h > 0.9 ? 'Very heavy' : h > 0.55 ? 'Heavy' : h > 0.2 ? 'Solid' : h < -0.45 ? 'Very light' : h < -0.15 ? 'Light' : '', does = e < -0.55 ? 'soon out of breath, plays little and naps a lot' : e < -0.2 ? 'takes its time, rests more and plays less' : e > 0.55 ? 'always on the go, hardly ever rests' : e > 0.15 ? 'quick off the mark, plays more and rests less' : 'ordinary energy for its personality';
  put($('energyAbout'), () => { const t = body ? T('{body} on its feet: {does}.', { body: T(body), does: T(does) }) : T('{does}.', { does: T(does) }); return t[0].toUpperCase() + t.slice(1); });
}
const auto = on => { energy = on ? null : +$('energy').value; temperament(); };
$('energy').oninput = () => auto(false); $('auto').onchange = e => auto(e.target.checked);
for (const k in PERSONAS) { const o = new Option('', k); put(o, PERSONAS[k].name); $('persona').append(o); }
/** Shows a personality: how it carries itself, and the things it likes to do. */
function setPersona(k) {
  persona = PERSONAS[k] ? k : 'easy'; const P = PERSONAS[persona]; $('persona').value = persona; put($('about'), P.about); temperament();
  // its own habits first: the ones it does more often than an ordinary cat
  const usual = PERSONAS.easy.bag, extra = { hunter: ['stalk', 'crouch'], grumpy: ['hiss'], lazy: ['sprawl', 'pant'] }[persona] || [], score = n => P.bag[n] - (persona === 'easy' ? 0 : (usual[n] || 0) * 0.5);
  const list = [...extra, ...Object.keys(P.bag).filter(n => LABELS[n]).sort((a, b) => score(b) - score(a))].slice(0, 8); put($('own'), () => T('Left alone, {a} {name} cat likes to:', { a: /^[aeiou]/i.test(P.name) ? 'an' : 'a', name: T(P.name).toLowerCase() }));
  $('habits').replaceChildren(...list.map(n => moveButton([n, LABELS[n]]))); if (!BASICS.some(b => b[0] === move) && !list.includes(move)) choose('live');
}
$('persona').onchange = e => setPersona(e.target.value);
let turnTo = 0, shown = 0.85;
let before = 0, beat = 0, typeGap = 0.16;
function frame(t) {
  requestAnimationFrame(frame); const k = devicePixelRatio, w = Math.round(view.clientWidth * k), h = Math.round(view.clientHeight * k); if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  if (dirty) { r.setCoat(coat.data); dirty = false; } if (!coat) return;
  const P = PERSONAS[persona], act = { live: 'sit', walk: 'stand', run: 'stand', hold: 'stand', catch: ['prowl', 'aim', 'reach', 'pin', 'stand'][[0.5, 1.2, 1.6, 2.6, 9].findIndex(q => beat % 3.4 < q)], paddle: 'sit', ball: 'sit', key: 'sit', sleep: P.nap[0] }[move] || move, dt = Math.min((t - before) / 1000, 0.05), ease = 1 - Math.exp(-dt * 12);
  motion.set(act); if (motion.age > motion.length + 0.5) motion.restart(act); beat += dt;
  for (const k of ['paddle', 'ball', 'hold']) motion[k] += ((move === k ? 1 : 0) - motion[k]) * ease; if (move === 'paddle') motion.paddlePhase += dt * 8; if (move === 'ball') motion.ballAngle += dt * 5.5; else motion.ballAngle = wrapAngle(motion.ballAngle) * (1 - ease);
  if (move === 'catch') { const t = beat % 3.4, side = Math.floor(beat / 3.4) % 2 ? 'a' : 'b', to = t < 0.5 ? 0 : t < 1.2 ? 0.75 : t < 2.6 ? 1 : 0; motion.point(side, to, to === 1 ? 40 : 9, 1.18, t < 1.2 ? 0.75 : 0.42, 1.15); if (t > 1.6 && t < 2.6) motion.point(side === 'a' ? 'b' : 'a', 1, 18, 1.12, 0.38, 1.15); } else motion.letGo();
  if (move === 'key' && beat > typeGap) { motion.key(); beat = 0; typeGap = 0.09 + Math.random() * 0.16; } const still = painting || picking, yaw = wrapAngle(spin);
  pose = motion.update(still && drag === 'paint' ? 0 : (t - before) / 1000, { speed: move === 'walk' ? 1.1 : move === 'stalk' ? 1.5 : move === 'run' ? 5.5 * Math.max(0.35, motion.gear || P.speed) : move === 'hold' ? 2 : 0, look: still ? [0, 0] : [Math.abs(yaw) < 1.6 ? mouse[0] * 2 - yaw * 0.5 : 0, mouse[1] * 0.9] });
  before = t; turnTo += ((VIEWS[act] ? VIEWS[act][0] - 0.45 : ['ball', 'walk', 'run', 'hold', 'stalk', 'catch'].includes(move) ? 0.65 : 0) - turnTo) * (1 - Math.exp(-dt * 6)); r.yaw = spin + motion.spin + (still ? 0 : turnTo); const big = 0.85 * (size / 210) ** 0.6; shown += (big - shown) * (1 - Math.exp(-dt * 9)); r.scale = Math.min(0.31, 0.29 * w / h) * shown; r.draw(pose);
}
requestAnimationFrame(frame);

// ---------- Saving ----------
function coatPicture() { const c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H; c.getContext('2d').putImageData(new ImageData(coat.data, ATLAS_W, ATLAS_H), 0, 0); return c.toDataURL('image/png'); }
$('save').onclick = async () => {
  try { const name = $('name').value.trim() || (preset && $('name').placeholder) || T('My cat'); id = await app({ do: 'save', cat: { id, name, version: 1, persona, size, energy, shape, look: r.look, coat: coatPicture() } }); say(() => T('{name} is on your desktop. Move the pointer to call it over.', { name })); listCats(); } catch (e) { say(e.message || String(e)); }
};
async function openCat(cat) { photos = []; preset = null; built = null; mine.clear(); put($('build'), ''); size = clamp(cat.size || 210, 180, 290); energy = cat.energy ?? null; showPhotos(); $('notes').replaceChildren(); id = cat.id; shape = { ...DEFAULT_SHAPE, ...cat.shape }; $('name').value = cat.name; await wearCat(r, cat); reshape(); setPersona(cat.persona); const im = await loadImage(cat.coat), c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H; const g = c.getContext('2d'); g.drawImage(im, 0, 0); coat = new Coat(); coat.data.set(g.getImageData(0, 0, ATLAS_W, ATLAS_H).data); history = []; show(); say(); }
async function listCats() {
  const l = await app({ do: 'list' }), fresh = document.createElement('button'); put(fresh, 'New cat'); fresh.onclick = () => location.reload();
  $('library').replaceChildren(...l.map(c => { const b = document.createElement('button'); b.textContent = c.name; b.setAttribute('aria-pressed', c.id === id); b.onclick = async () => { await app({ do: 'use', id: c.id }); await openCat(await app({ do: 'current' })); listCats(); }; return b; }), ...(l.length ? [fresh] : []));
}
setPersona('easy'); showPresets(); listCats();
