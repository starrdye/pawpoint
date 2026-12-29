'use strict';
const $ = id => document.getElementById(id), app = m => webkit.messageHandlers.app.postMessage(m);
const view = $('view'), r = new CatRenderer(view); r.setShape({}); r.dense = 1.9; r.layers = 26; let motion = new CatMotion(r.mesh.rig);
let photos = [], coat = null, shape = { ...DEFAULT_SHAPE }, id = null, move = 'live', speed = 0, spin = 0.45, mouse = [0, 0], painting = false, picking = false, history = [], seed = 3, pose = null, dirty = false;
const hex = c => '#' + c.map(v => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join(''), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const say = (t = '') => { $('status').textContent = t; };

// ---------- Photos ----------
const base64 = f => new Promise((ok, no) => { const q = new FileReader(); q.onload = () => ok(q.result.split(',')[1]); q.onerror = () => no(new Error('That file could not be read.')); q.readAsDataURL(f); });
async function addPhotos(files) {
  const list = [...files].slice(0, 3 - photos.length); if (!list.length) return say(photos.length >= 3 ? 'Three photos is the most I can use. Remove one first.' : '');
  $('working').hidden = false; $('empty').hidden = true; say();
  if (preset) { preset = null; shape = { ...DEFAULT_SHAPE }; r.look.fur = 0.055; $('name').placeholder = 'Mimi'; reshape(); }   // photos start from a neutral body
  for (const f of list) {
    try {
      const a = await app({ do: 'analyse', photo: await base64(f) });
      let p = await CatPhoto.from(a);
      if (!p.faceOK && !photos.some(q => q.faceOK)) { $('working').hidden = true; if (await markFace(a)) p = await CatPhoto.from(a); $('working').hidden = false; }
      if (p.faceOK || Object.keys(p.joints).length > 4) photos.push(p); else say('I could not find a cat in one photo, so I left it out.');
    } catch (e) { say(e.message || String(e)); }
  }
  $('working').hidden = true; showPhotos(); generate();
}
function showPhotos(used) {
  $('photos').replaceChildren(...photos.map((p, i) => {
    const d = document.createElement('div'), im = new Image(), t = document.createElement('div'), x = document.createElement('button'); d.className = 'photo'; im.src = p.src; im.alt = 'Photo ' + (i + 1);
    t.textContent = used ? [used.face === i && 'Face', used.side === i && 'Body'].filter(Boolean).join(' and ') || 'Not needed' : ''; x.textContent = 'Remove'; x.onclick = () => { photos.splice(i, 1); showPhotos(); generate(); }; d.append(im, t, x); return d;
  }));
}
/** When the face is not found automatically, the owner clicks the eyes and nose. */
function markFace(a) {
  return new Promise(async done => {
    const im = await loadImage(a.image), c = $('markview'), k = Math.min(600 / im.width, 460 / im.height), g = c.getContext('2d'), names = [['right_eye', 'Click the eye on the left of the photo.'], ['left_eye', 'Now click the eye on the right.'], ['nose', 'Now click the nose.']]; let i = 0, ok = false;
    c.width = im.width * k; c.height = im.height * k; g.drawImage(im, 0, 0, c.width, c.height); $('ask').textContent = 'I could not find the face in this photo. ' + names[0][1];
    c.onclick = e => { const b = c.getBoundingClientRect(), x = (e.clientX - b.left) * c.width / b.width, y = (e.clientY - b.top) * c.height / b.height; a.joints['animal_joint_' + names[i][0]] = [x / k, y / k, 1]; g.fillStyle = '#1f7a68'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); if (++i === 3) { ok = true; $('mark').close(); } else $('ask').textContent = names[i][1]; };
    $('mark').onclose = () => done(ok); $('mark').showModal();
  });
}
function generate() {
  $('notes').replaceChildren(); if (!photos.length) { if (!coat) $('empty').hidden = false; return; }
  try {
    const q = makeCoat(photos, r.mesh.rig, { seed, pattern: $('pattern').value || undefined, side: $('pattern').value ? 'guess' : undefined }); coat = q.coat; history = []; r.look = { ...r.look, eye2: null, ...q.look }; show(); showPhotos(q.used);
    $('notes').replaceChildren(...q.notes.map(n => { const l = document.createElement('li'); l.textContent = n; return l; }));
  } catch (e) { say(e.message); }
}
function show() {
  r.setCoat(coat.data); $('empty').hidden = true; $('controls').disabled = false; $('save').disabled = false; $('undo').disabled = !history.length;
  if (photos.length) preset = null; for (const b of $('presets').children) b.setAttribute('aria-pressed', b.dataset.key === preset);
  $('pattern').disabled = $('shuffle').disabled = !photos.length;        // guesses only make sense with photos
  $('eye').value = hex(r.look.eye); $('eye2').value = hex(r.look.eye2 || r.look.eye); $('nose').value = hex(r.look.nose); for (const [k] of SLIDERS) $('s_' + k).value = k === 'fur' ? r.look.fur : shape[k];
}
$('drop').onclick = () => $('file').click(); $('file').onchange = e => { addPhotos(e.target.files); e.target.value = ''; };
addEventListener('dragover', e => { e.preventDefault(); $('drop').classList.add('over'); }); addEventListener('dragleave', () => $('drop').classList.remove('over'));
addEventListener('drop', e => { e.preventDefault(); $('drop').classList.remove('over'); addPhotos(e.dataTransfer.files); });

// ---------- Ready-made cats ----------
let preset = null;
function usePreset(q) {
  photos = []; showPhotos(); $('notes').replaceChildren(); id = null; preset = q.key; shape = { ...q.shape }; r.look = { ...r.look, ...q.look }; coat = q.make(); history = [];
  $('name').value = ''; $('name').placeholder = q.name; reshape(); show(); say(); listCats();
}
function showPresets() {
  // Small portraits, drawn by the real renderer
  view.width = view.height = 168; const look = r.look, layers = r.layers, dense = r.dense; r.layers = 14; r.dense = 1; r.yaw = 0.45; r.scale = 0.36;
  for (const q of PRESETS) {
    r.setShape(q.shape); r.look = { ...look, ...q.look }; r.setCoat(q.make().data); const m = new CatMotion(r.mesh.rig); m.nextBlink = 99; m.set('sit'); let p; for (let i = 0; i < 90; i++) p = m.update(1 / 60); r.draw(p);
    const c = document.createElement('canvas'), im = new Image(), b = document.createElement('button'); c.width = c.height = 168; c.getContext('2d').drawImage(view, 0, 0); im.src = c.toDataURL(); im.alt = ''; b.append(im, q.name); b.dataset.key = q.key; b.onclick = () => usePreset(q); $('presets').append(b);
  }
  Object.assign(r, { look, layers, dense }); r.setShape(shape);
}

// ---------- Adjusting ----------
const SLIDERS = [['fur', 'Fluff', 0.02, 0.15], ['chub', 'Roundness', 0.82, 1.3], ['legs', 'Leg length', 0.4, 1.25], ['face', 'Face width', 0.88, 1.15], ['ears', 'Ear size', 0.6, 1.35], ['tail', 'Tail length', 0.35, 1.3], ['tailWidth', 'Tail fluff', 0.75, 1.7]];
let rebuild = 0;
for (const [k, label, a, b] of SLIDERS) {
  const l = document.createElement('label'), i = document.createElement('input'); l.textContent = label; Object.assign(i, { type: 'range', min: a, max: b, step: 0.01, id: 's_' + k }); i.value = k === 'fur' ? r.look.fur : shape[k]; l.append(i); $('sliders').append(l);
  i.oninput = () => { if (k === 'fur') r.look.fur = +i.value; else { shape[k] = +i.value; clearTimeout(rebuild); rebuild = setTimeout(reshape, 120); } };
}
function reshape() { r.setShape(shape); const m = new CatMotion(r.mesh.rig); m.now = motion.now; m.pose = motion.pose; m.tailWidth = () => shape.tailWidth; motion = m; }
$('eye').oninput = e => { const same = !r.look.eye2; r.look.eye = rgb(e.target.value); if (same) $('eye2').value = e.target.value; }; $('eye2').oninput = e => { r.look.eye2 = rgb(e.target.value); }; $('nose').oninput = e => { r.look.nose = rgb(e.target.value); };
$('pattern').onchange = generate; $('shuffle').onclick = () => { seed = Math.floor(Math.random() * 1e4); if (!$('pattern').value) $('pattern').value = 'patches'; generate(); };
const tool = (p, c) => { painting = p; picking = c; $('paint').setAttribute('aria-pressed', p); $('pickc').setAttribute('aria-pressed', c); view.style.cursor = p || c ? 'crosshair' : 'grab'; $('hint').textContent = p ? 'Paint on your cat. Hold Option and drag to turn it' : c ? 'Click a colour on your cat' : 'Drag to turn your cat'; };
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
const MOVES = [['live', 'Sit'], ['walk', 'Walk'], ['run', 'Run'], ['swat', 'Swat'], ['groom', 'Wash'], ['stretch', 'Stretch'], ['loaf', 'Loaf'], ['happy', 'Purr'], ['sleep', 'Sleep']];
for (const [k, label] of MOVES) { const b = document.createElement('button'); b.textContent = label; b.setAttribute('aria-pressed', k === move); b.onclick = () => { move = k; for (const o of $('moves').children) o.setAttribute('aria-pressed', o === b); }; $('moves').append(b); }
let before = 0;
function frame(t) {
  requestAnimationFrame(frame); const k = devicePixelRatio, w = Math.round(view.clientWidth * k), h = Math.round(view.clientHeight * k); if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  if (dirty) { r.setCoat(coat.data); dirty = false; } if (!coat) return;
  motion.set({ live: 'sit', walk: 'stand', run: 'stand' }[move] || move); const still = painting || picking, yaw = wrapAngle(spin);
  pose = motion.update(still && drag === 'paint' ? 0 : (t - before) / 1000, { speed: move === 'walk' ? 1.1 : move === 'run' ? 5.5 : 0, look: still ? [0, 0] : [Math.abs(yaw) < 1.6 ? mouse[0] * 2 - yaw * 0.5 : 0, mouse[1] * 0.9] });
  before = t; r.yaw = spin; r.scale = Math.min(0.31, 0.31 * w / h * 1.05); r.draw(pose);
}
requestAnimationFrame(frame);

// ---------- Saving ----------
function coatPicture() { const c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H; c.getContext('2d').putImageData(new ImageData(coat.data, ATLAS_W, ATLAS_H), 0, 0); return c.toDataURL('image/png'); }
$('save').onclick = async () => {
  try { const name = $('name').value.trim() || (preset && $('name').placeholder) || 'My cat'; id = await app({ do: 'save', cat: { id, name, version: 1, shape, look: r.look, coat: coatPicture() } }); say(`${name} is on your desktop. Move the pointer to call it over.`); listCats(); } catch (e) { say(e.message || String(e)); }
};
async function openCat(cat) { photos = []; preset = null; showPhotos(); $('notes').replaceChildren(); id = cat.id; shape = { ...DEFAULT_SHAPE, ...cat.shape }; $('name').value = cat.name; await wearCat(r, cat); reshape(); const im = await loadImage(cat.coat), c = document.createElement('canvas'); c.width = ATLAS_W; c.height = ATLAS_H; const g = c.getContext('2d'); g.drawImage(im, 0, 0); coat = new Coat(); coat.data.set(g.getImageData(0, 0, ATLAS_W, ATLAS_H).data); history = []; show(); say(); }
async function listCats() {
  const l = await app({ do: 'list' }), fresh = document.createElement('button'); fresh.textContent = 'New cat'; fresh.onclick = () => location.reload();
  $('library').replaceChildren(...l.map(c => { const b = document.createElement('button'); b.textContent = c.name; b.setAttribute('aria-pressed', c.id === id); b.onclick = async () => { await app({ do: 'use', id: c.id }); await openCat(await app({ do: 'current' })); listCats(); }; return b; }), ...(l.length ? [fresh] : []));
}
showPresets(); listCats();
